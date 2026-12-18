import {chooseFolder, folderPermission, openFolderPreferences, supportsFolders, withFolderLock} from "./folder-access.js";
import {isFolderDesign, syncFolder} from "./folder-sync.js";

const labels = {
  title: ["Dossier des visuels", "Design folder"],
  choose: ["Choisir un dossier", "Choose folder"],
  reconnect: ["Rétablir l’accès", "Reconnect"],
  syncNow: ["Synchroniser", "Sync now"],
  disconnect: ["Dissocier le dossier", "Disconnect folder"],
  incoming: ["Importer automatiquement les nouveaux fichiers du dossier", "Automatically import new files from this folder"],
  help: ["Les visuels de la bibliothèque sont copiés dans ce dossier. Le réglage ci-dessous active aussi l’import des nouveaux fichiers du dossier. Les suppressions restent locales à chaque emplacement.", "The library copies designs to this folder. Enable the option below to import new files from the folder too. Deletions apply only where you make them."],
  fallback: ["Ce navigateur peut importer un dossier en une fois. La liaison avec un dossier est disponible dans Chrome et Edge sur ordinateur.", "This browser can import a folder in one go. Linking a folder is available in desktop Chrome and Edge."],
  local: ["Le lanceur enregistre les originaux dans sa bibliothèque sur disque. Vous pouvez aussi importer les visuels d’un dossier.", "The local launcher stores originals in its disk library. You can also import the designs in a folder."],
  folderImport: ["Importer un dossier", "Import folder"],
  noFolder: ["Aucun dossier associé.", "No folder linked."],
  linked: ["Dossier associé : {name}", "Linked folder: {name}"],
  working: ["Synchronisation en cours…", "Syncing…"],
  importing: ["Importation du dossier…", "Importing folder…"],
  imported: ["{imported} visuel(s) importé(s).", "{imported} design(s) imported."],
  complete: ["{imported} importation(s) et {exported} copie(s) vers le dossier.", "{imported} imported and {exported} copied to folder."],
  conflicts: ["{conflicts} conflit(s) de nom. Les deux fichiers ont été conservés.", "{conflicts} name conflict(s). Both files were kept."],
  failures: ["{failures} fichier(s) n’ont pas pu être lus.", "{failures} file(s) could not be read."],
  writeFailures: ["{writeFailures} fichier(s) n’ont pas pu être copiés. Réessayez la synchronisation.", "{writeFailures} file(s) could not be copied. Try syncing again."],
  access: ["Accès au dossier suspendu. Rétablissez l’accès ou choisissez le dossier de nouveau.", "Folder access is paused. Reconnect or choose the folder again."],
  error: ["La synchronisation a échoué. Vérifiez le dossier puis réessayez.", "Sync failed. Check the folder and try again."],
  settingsError: ["Le réglage du dossier n’a pas pu être enregistré.", "The folder setting could not be saved."],
};

function showText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function startStorageSettings({library, getLanguage, importDesign, onImported, canRun}) {
  const section = document.querySelector("#folder-settings");
  if (!section) return;
  section.innerHTML = `
    <h3 data-folder-label="title"></h3>
    <p id="folder-help" class="hint"></p>
    <p id="linked-folder" class="hint" hidden></p>
    <label id="folder-sync-label" class="check-label" hidden>
      <input id="folder-sync-enabled" type="checkbox"><span data-folder-label="incoming"></span>
    </label>
    <div class="help-actions">
      <button id="choose-library-folder" class="secondary command" type="button"><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-folder"/></svg><span data-folder-label="choose"></span></button>
      <button id="reconnect-library-folder" class="secondary command" type="button" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-link"/></svg><span data-folder-label="reconnect"></span></button>
      <button id="sync-library-folder" class="secondary command" type="button" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-refresh"/></svg><span data-folder-label="syncNow"></span></button>
      <button id="disconnect-library-folder" class="text-button command" type="button" hidden><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-close"/></svg><span data-folder-label="disconnect"></span></button>
      <label id="import-library-folder-label" class="file-button command"><svg class="command-icon" aria-hidden="true" focusable="false"><use href="#icon-upload"/></svg><span data-folder-label="folderImport"></span><input id="import-library-folder" type="file" webkitdirectory multiple></label>
    </div>
    <p id="library-folder-status" class="hint" role="status"></p>`;
  const $ = id => section.querySelector("#" + id);
  const pick = $("choose-library-folder");
  const reconnect = $("reconnect-library-folder");
  const sync = $("sync-library-folder");
  const disconnect = $("disconnect-library-folder");
  const incoming = $("folder-sync-enabled");
  const folderInput = $("import-library-folder");
  const available = !library.local && supportsFolders();
  const preferences = available ? openFolderPreferences() : null;
  const cache = new Map();
  let settings, timer;
  let running = false;
  let message = null;
  let paused = false;
  const text = (key, values = {}) => labels[key][getLanguage() === "fr" ? 0 : 1]
    .replace(/\{(\w+)\}/g, (_, field) => values[field]);

  function render() {
    const handle = settings?.handle;
    for (const node of section.querySelectorAll("[data-folder-label]")) showText(node, text(node.dataset.folderLabel));
    showText($("folder-help"), text(library.local ? "local" : available ? "help" : "fallback"));
    $("linked-folder").hidden = !available;
    showText($("linked-folder"), handle ? text("linked", {name: handle.name}) : text("noFolder"));
    $("folder-sync-label").hidden = !handle;
    pick.hidden = !available;
    reconnect.hidden = !handle || !paused;
    sync.hidden = !handle || paused;
    disconnect.hidden = !handle;
    for (const control of [pick, reconnect, sync, disconnect, incoming, folderInput]) control.disabled = running;
    if (!running) incoming.checked = !!settings?.incoming;
    showText($("library-folder-status"), message ? message.map(([key, values]) => text(key, values)).join(" ") : "");
  }

  async function setSettings(next) {
    await preferences.put("originals", next);
    settings = next;
  }

  async function action(task) {
    if (running) return;
    running = true;
    render();
    try {await task();} catch (error) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") {
        paused = !!settings;
        message = [["access"]];
      } else if (error.name !== "AbortError") message = [["error"]];
    } finally {
      running = false;
      render();
    }
  }

  function addReport(key, result) {
    message = [[key, result]];
    for (const key of ["conflicts", "failures", "writeFailures"]) if (result[key]) message.push([key, result]);
  }

  async function reconcile(automatic = false) {
    if (!settings?.handle || automatic && (!canRun() || document.visibilityState !== "visible")) return;
    if (!automatic) cache.clear();
    return action(async () => {
      const report = await withFolderLock(async () => {
        const latest = await preferences.get("originals");
        if (!latest?.handle || !await latest.handle.isSameEntry(settings.handle)) cache.clear();
        settings = latest;
        if (!settings?.handle) return null;
        await folderPermission(settings.handle);
        paused = false;
        if (!automatic) {message = [["working"]]; render();}
        const published = new Set(settings.published);
        const report = await syncFolder({handle: settings.handle, library, importDesign, incoming: settings.incoming,
          ignored: new Set(settings.ignored), published, cache});
        if (published.size !== (settings.published?.length || 0)) await setSettings({...settings, published: [...published]});
        return report;
      });
      if (!report) {cache.clear(); message = null; return;}
      if (Object.values(report).some(Boolean) || !automatic || message?.[0][0] === "access") addReport("complete", report);
      if (report.imported) onImported();
    });
  }

  function schedule() {
    if (!settings?.handle) {
      preferences?.get("originals").then(next => {if (next) {settings = next; render(); schedule();}}, () => {});
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => {void reconcile(true);}, 800);
  }

  pick.onclick = async () => {
    let connected = false;
    await action(async () => {
      const handle = await chooseFolder("originals");
      await folderPermission(handle);
      await withFolderLock(async () => {
        const previous = await preferences.get("originals");
        const same = previous?.handle && await handle.isSameEntry(previous.handle);
        await setSettings(same ? {...previous, handle} : {handle, incoming: false, ignored: []});
      });
      paused = false;
      connected = true;
    });
    if (connected) await reconcile();
  };
  reconnect.onclick = async () => {
    let connected = false;
    await action(async () => {
      await folderPermission(settings.handle, true);
      paused = false;
      connected = true;
    });
    if (connected) await reconcile();
  };
  disconnect.onclick = () => action(async () => {
    await withFolderLock(async () => {
      const current = await preferences.get("originals");
      if (current?.handle && settings?.handle && await current.handle.isSameEntry(settings.handle)) await setSettings(null);
      else settings = current;
    });
    cache.clear();
    message = null;
    paused = false;
  });
  incoming.onchange = async () => {
    const enabled = incoming.checked;
    await action(() => withFolderLock(async () => {
      const current = await preferences.get("originals");
      if (current?.handle && settings?.handle && await current.handle.isSameEntry(settings.handle)) {
        await setSettings({...current, incoming: enabled});
      } else settings = current;
    }));
    if (settings?.incoming) await reconcile();
  };
  sync.onclick = () => reconcile();
  folderInput.onchange = async () => {
    const files = [...folderInput.files].filter(isFolderDesign);
    folderInput.value = "";
    await action(async () => {
      message = [["importing"]]; render();
      const result = {imported: 0, failures: 0};
      for (const file of files) {
        try {result.imported += await importDesign(file);} catch {result.failures++;}
      }
      addReport("imported", result);
      if (result.imported) {onImported(); schedule();}
    });
  };

  if (preferences) {
    preferences.get("originals").then(saved => {settings = saved; render(); schedule();}, () => {message = [["settingsError"]]; render();});
    window.addEventListener("focus", schedule);
    document.addEventListener("visibilitychange", schedule);
    setInterval(() => {void reconcile(true);}, 30_000);
  }
  render();

  return {
    render,
    schedule,
    isWorking: () => running,
    async ignoreDeleted(id, folderSourceId) {
      if (!preferences) return;
      try {
        await withFolderLock(async () => {
          const current = await preferences.get("originals");
          if (!current) return;
          await setSettings({...current, ignored: [...new Set([...current.ignored, id, folderSourceId].filter(Boolean))]});
        });
      } catch {message = [["settingsError"]]; render();}
    },
  };
}
