import {prepareBackup, readBackup} from "./backup.js";
import {chooseFolder, findFile, folderPermission, openFolderPreferences, supportsFolders, withFolderLock, writeNewFile} from "./folder-access.js";

const keep = 5;
const interval = 60_000;
const archiveName = /^badge-proof-auto-[\dTZ-]+-[\da-f-]{36}\.badgeproof$/;

export async function saveVerifiedBackup(handle, prepared, date = new Date()) {
  const stamp = date.toISOString().replaceAll(/[:.]/g, "-");
  const name = "badge-proof-auto-" + stamp + "-" + crypto.randomUUID() + ".badgeproof";
  const file = await writeNewFile(handle, name, prepared.archive, async written => {
    if (written.size !== prepared.archive.size || (await readBackup(written)).signature !== prepared.signature) {
      throw new Error("The backup failed verification");
    }
  });
  return {name, size: file.size, modified: file.lastModified, saved: date.getTime(), signature: prepared.signature};
}

export async function rotateBackups(handle, snapshots) {
  const pending = [];
  const excess = Math.max(0, snapshots.length - keep);
  for (const snapshot of snapshots.slice(0, excess)) {
    if (!archiveName.test(snapshot.name)) continue;
    try {
      const current = await findFile(handle, snapshot.name);
      const file = await current?.getFile();
      if (file?.size === snapshot.size && file.lastModified === snapshot.modified) await handle.removeEntry(snapshot.name);
    } catch {pending.push(snapshot);}
  }
  return {snapshots: [...pending, ...snapshots.slice(excess)], warning: pending.length > 0};
}

const labels = {
  title: ["Sauvegardes automatiques", "Automatic backups"],
  help: ["Enregistre après vos modifications, lorsque Badge Proof est ouvert et que le dossier est accessible. Les cinq dernières sauvegardes vérifiées sont conservées.", "Saves after changes while Badge Proof is open and the folder is accessible. Keeps the five most recent verified backups."],
  fallback: ["La sauvegarde automatique vers un dossier est disponible dans Chrome et Edge sur ordinateur avec le site. La sauvegarde manuelle reste disponible ci-dessus.", "Automatic folder backups are available on the site in desktop Chrome and Edge. You can still back up manually above."],
  choose: ["Choisir le dossier de sauvegarde", "Choose backup folder"],
  enabled: ["Sauvegarder automatiquement", "Back up automatically"],
  now: ["Sauvegarder maintenant", "Back up now"],
  reconnect: ["Rétablir l’accès", "Reconnect"],
  folder: ["Dossier : {name}", "Folder: {name}"],
  none: ["Aucune sauvegarde automatique vérifiée pour le moment.", "No verified automatic backup yet."],
  latest: ["Dernière sauvegarde vérifiée : {date}", "Last verified backup: {date}"],
  working: ["Sauvegarde en cours…", "Backing up…"],
  pause: ["Accès au dossier suspendu. Rétablissez l’accès pour reprendre les sauvegardes.", "Folder access is paused. Reconnect to resume backups."],
  failed: ["La sauvegarde a échoué. Les sauvegardes précédentes sont conservées.", "Backup failed. Previous backups are still available."],
  retention: ["La sauvegarde a été vérifiée. Le dossier contient encore des sauvegardes plus anciennes.", "Backup verified. Older backups could not be removed."],
};

export function startAutomaticBackups({library, getLanguage, capture, canRun}) {
  const section = document.querySelector("#automatic-backup-settings");
  if (!section) return;
  section.innerHTML = `
    <h3 data-backup-label="title"></h3>
    <p id="automatic-backup-help" class="hint"></p>
    <p id="automatic-backup-folder" class="hint" hidden></p>
    <label id="automatic-backup-enable-label" class="check-label" hidden>
      <input id="automatic-backup-enabled" type="checkbox"><span data-backup-label="enabled"></span>
    </label>
    <div class="help-actions">
      <button id="choose-backup-folder" type="button" class="secondary command" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-folder"/></svg><span data-backup-label="choose"></span></button>
      <button id="reconnect-backup-folder" type="button" class="secondary command" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-link"/></svg><span data-backup-label="reconnect"></span></button>
      <button id="automatic-backup-now" type="button" class="secondary command" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-backup"/></svg><span data-backup-label="now"></span></button>
    </div>
    <p id="automatic-backup-last" class="hint" hidden></p>
    <p id="automatic-backup-status" class="hint" role="status"></p>`;
  const $ = id => section.querySelector("#" + id);
  const choose = $("choose-backup-folder");
  const reconnect = $("reconnect-backup-folder");
  const now = $("automatic-backup-now");
  const enable = $("automatic-backup-enabled");
  const available = !library.local && supportsFolders();
  const preferences = available ? openFolderPreferences() : null;
  let settings, timer;
  let revision = 0;
  let savedRevision = -1;
  let working = false;
  let paused = false;
  let status = "";
  const text = (key, values = {}) => labels[key][getLanguage() === "fr" ? 0 : 1].replace(/\{(\w+)\}/g, (_, field) => values[field]);

  function render() {
    const handle = settings?.handle;
    const set = (node, value) => {if (node.textContent !== value) node.textContent = value;};
    for (const node of section.querySelectorAll("[data-backup-label]")) set(node, text(node.dataset.backupLabel));
    set($("automatic-backup-help"), text(available ? "help" : "fallback"));
    choose.hidden = !available;
    reconnect.hidden = !handle || !paused;
    now.hidden = !handle || paused;
    $("automatic-backup-enable-label").hidden = !handle;
    $("automatic-backup-folder").hidden = !handle;
    if (handle) set($("automatic-backup-folder"), text("folder", {name: handle.name}));
    $("automatic-backup-last").hidden = !handle;
    const saved = settings?.snapshots.at(-1)?.saved;
    const locale = getLanguage() === "fr" ? "fr-FR" : "en-GB";
    set($("automatic-backup-last"), saved ? text("latest", {date: new Date(saved).toLocaleString(locale)}) : text("none"));
    set($("automatic-backup-status"), status ? text(status) : "");
    for (const control of [choose, reconnect, now, enable]) control.disabled = working;
    now.disabled = working || !canRun();
    if (!working) enable.checked = !!settings?.enabled;
  }

  async function setSettings(next) {
    await preferences.put("backups", next);
    settings = next;
  }

  async function action(task) {
    if (working) return;
    working = true;
    render();
    try {await task();} catch (error) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") {paused = !!settings; status = "pause";}
      else if (error.name !== "AbortError") status = "failed";
    } finally {working = false; render();}
  }

  function queue(delay = 2500) {
    if (!settings?.enabled || revision === savedRevision) return;
    clearTimeout(timer);
    timer = setTimeout(() => {void run();}, delay);
  }

  async function run(manual = false) {
    if (!settings?.handle || !manual && (!settings.enabled || revision === savedRevision || document.visibilityState !== "visible")) return;
    if (!canRun()) {queue(); return;}
    let remaining = 0;
    await action(() => withFolderLock(async () => {
      settings = await preferences.get("backups");
      if (!settings?.handle || !manual && !settings.enabled) return;
      const last = settings.snapshots.at(-1);
      remaining = manual || !last ? 0 : last.saved + interval - Date.now();
      if (remaining > 0) return;
      await folderPermission(settings.handle);
      paused = false;
      status = "working";
      render();
      const current = revision;
      const {preferences: state, expectedIds} = capture();
      const prepared = await prepareBackup(library, state, expectedIds, manual ? null : last?.signature);
      if (prepared.archive) {
        const saved = await saveVerifiedBackup(settings.handle, prepared);
        const snapshots = [...settings.snapshots, saved];
        await setSettings({...settings, snapshots});
        const rotation = await rotateBackups(settings.handle, snapshots);
        await setSettings({...settings, snapshots: rotation.snapshots});
        status = rotation.warning ? "retention" : "";
      } else status = "";
      savedRevision = current;
    }));
    if (remaining > 0) queue(remaining);
    else if (!status || status === "retention") queue();
  }

  choose.onclick = () => action(async () => {
    const handle = await chooseFolder("backups");
    await folderPermission(handle);
    await withFolderLock(async () => {
      const previous = await preferences.get("backups");
      const same = previous?.handle && await handle.isSameEntry(previous.handle);
      await setSettings(same ? {...previous, handle} : {handle, enabled: false, snapshots: []});
    });
    paused = false;
    status = "";
    revision++;
    queue();
  });
  reconnect.onclick = () => action(async () => {
    await folderPermission(settings.handle, true);
    paused = false;
    status = "";
    revision++;
    queue();
  });
  enable.onchange = () => {
    const enabled = enable.checked;
    return action(async () => {
      await withFolderLock(async () => {
        const current = await preferences.get("backups");
        if (current?.handle && settings?.handle && await current.handle.isSameEntry(settings.handle)) {
          await setSettings({...current, enabled});
        } else settings = current;
      });
      if (settings?.enabled) {revision++; queue();} else clearTimeout(timer);
    });
  };
  now.onclick = () => run(true);
  if (preferences) {
    preferences.get("backups").then(saved => {settings = saved; render(); queue();}, () => {status = "failed"; render();});
    window.addEventListener("focus", () => queue());
    document.addEventListener("visibilitychange", () => queue());
    setInterval(() => {if (status === "pause" || status === "failed") queue();}, interval);
  }
  render();
  return {render, isWorking: () => working, changed() {revision++; queue();}};
}
