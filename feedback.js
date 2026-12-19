import {BUILD} from "./app-shell.js";

const LIVE_ORIGIN = "https://tzioup-lab.github.io";
const RELAY = "__FEEDBACK_RELAY__";
const ACCESS = "badge-proof-feedback-access";
const DRAFT = "badge-proof-feedback-draft";
const COPY = {
  heading: ["Signalements", "Feedback"],
  open: ["Signaler", "Feedback"],
  connect: ["Connecter", "Connect"],
  disconnect: ["Déconnecter", "Disconnect"],
  key: ["Clé d’accès aux signalements", "Feedback access key"],
  public: ["Le texte sera visible sur GitHub. Gardez les visuels et les données personnelles dans l’application.",
    "Your text will be public on GitHub. Keep artwork and personal details in the app."],
  category: ["Type", "Type"],
  bug: ["Bug", "Bug"],
  observation: ["Observation", "Observation"],
  idea: ["Suggestion", "Suggestion"],
  title: ["Titre", "Title"],
  detail: ["Qu’avez-vous observé ou que faudrait-il changer ?", "What happened or what should change?"],
  agent: ["Suite à donner", "Next step"],
  codex: ["Préparer pour Codex", "Prepare for Codex"],
  claude: ["Demander à Claude", "Ask Claude"],
  noAgent: ["Enregistrer seulement", "File only"],
  submit: ["Envoyer le signalement", "Send feedback"],
  newReport: ["Nouveau signalement", "New report"],
  reports: ["Signalement à suivre", "Track a report"],
  none: ["Aucun signalement", "No reports yet"],
  refresh: ["Actualiser", "Refresh"],
  sent: ["Signalement enregistré.", "Feedback filed."],
  requestFailed: ["Signalement enregistré. Utilisez la réponse ci-dessous pour demander à l’agent.",
    "Feedback filed. Use the reply below to request an agent."],
  replySent: ["Réponse envoyée.", "Reply sent."],
  invalid: ["Vérifiez les champs du formulaire.", "Check the form fields."],
  unauthorized: ["Cette clé d’accès a été refusée.", "This feedback key was rejected."],
  unavailable: ["Service de signalement indisponible. Réessayez.", "Feedback service unavailable. Try again."],
  github: ["GitHub ne répond pas. Réessayez.", "GitHub is unavailable. Try again."],
  changed: ["La proposition a changé ou ne peut pas être fusionnée. Actualisez et vérifiez l’aperçu.",
    "The proposal changed or cannot be merged. Refresh and review the preview."],
  baseChanged: ["La version en ligne a changé. Demandez à l’agent d’actualiser sa proposition.",
    "The live version changed. Ask the agent to update its proposal."],
  missing: ["Ce signalement n’est plus disponible.", "This report is no longer available."],
  approvalUnavailable: ["L’approbation n’est pas encore configurée.", "Release approval has not been configured."],
  filed: ["Enregistré", "Filed"],
  handoff: ["Démarrez ou reprenez une tâche Codex Cloud avec le lien du ticket.",
    "Start or resume a Codex Cloud task with the issue link."],
  queued: ["En attente de l’agent", "Waiting for agent"],
  working: ["L’agent a pris le signalement en charge", "Agent acknowledged"],
  unacknowledged: ["L’agent n’a pas encore répondu", "No agent acknowledgement yet"],
  replied: ["L’agent a répondu", "Agent replied"],
  needsAnswer: ["Une réponse est attendue", "Your input is needed"],
  checking: ["Vérifications en cours ou en attente", "Checks queued or running"],
  checksFailed: ["Vérifications échouées", "Checks failed"],
  draft: ["Aperçu prêt · proposition en brouillon", "Preview ready · draft PR"],
  preview: ["Aperçu prêt", "Preview ready"],
  publishing: ["Déploiement en cours", "Publishing"],
  published: ["Déployé", "Published"],
  publishFailed: ["Échec du déploiement", "Publish failed"],
  closed: ["Clôturé", "Closed"],
  issue: ["Ticket GitHub", "GitHub issue"],
  conversation: ["Échanges", "Conversation"],
  reply: ["Votre réponse", "Your reply"],
  sendReply: ["Envoyer la réponse", "Send reply"],
  openPreview: ["Ouvrir l’aperçu", "Open preview"],
  previewHint: ["L’aperçu utilise une bibliothèque distincte.", "The preview has a separate library."],
  approve: ["Approuver le déploiement", "Approve deployment"],
  confirm: ["Déployer la version que vous venez d’ouvrir en aperçu ?", "Deploy the version you just opened in preview?"],
  close: ["Fermer", "Close"],
};

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* The current tab still works when storage is disabled. */ }
}

const pendingAgentStage = agent => agent === "codex" ? "handoff" : "queued";

export function startFeedback({getLanguage, getVersion}) {
  if (location.origin !== LIVE_ORIGIN || !RELAY.startsWith("https://")) return;
  const $ = id => document.getElementById(id);
  const dialog = $("app-feedback");
  const opener = $("feedback");
  const connectForm = $("feedback-connect");
  const composer = $("feedback-compose");
  const reportForm = $("feedback-report");
  const replyForm = $("feedback-reply");
  const reportSelect = $("feedback-reports");
  const notice = $("feedback-notice");
  const preview = $("feedback-preview");
  const approveButton = $("feedback-approve");
  const t = key => (COPY[key] ?? COPY.unavailable)[getLanguage() === "en" ? 1 : 0];
  let access = stored(ACCESS);
  let draft;
  try { draft = JSON.parse(stored(DRAFT)); } catch {}
  for (const field of ["category", "title", "detail", "agent"]) {
    if (typeof draft?.[field] === "string") reportForm.elements[field].value = draft[field];
  }
  let draftId = draft?.id;
  let replyId, previousReply;
  let reports = [], current, selected, status = "", interval;
  let refreshing = false, pending = false;
  let openedPreview;

  function setStatus(key) {
    status = key;
    notice.textContent = key ? t(key) : "";
  }

  function renderLanguage() {
    opener.textContent = t("open");
    for (const node of dialog.querySelectorAll("[data-feedback-text]")) {
      node.textContent = t(node.dataset.feedbackText);
    }
    $("feedback-state").textContent = current ? t(current.stage) : "";
    if (!reports.length) reportSelect.replaceChildren(new Option(t("none"), ""));
    setStatus(status);
  }

  function renderSession() {
    connectForm.hidden = Boolean(access);
    $("feedback-connected").hidden = !access;
    $("feedback-refresh").disabled = pending;
    $("feedback-disconnect").disabled = pending;
    reportSelect.disabled = pending || reports.length === 0;
    connectForm.querySelector("button").disabled = pending;
    reportForm.querySelector("button").disabled = pending;
    replyForm.querySelector("button").disabled = pending;
    approveButton.disabled = pending || !current?.pull?.canApprove || openedPreview !== current?.pull?.sha;
  }

  async function request(path = "", body, key = access) {
    const response = await fetch(RELAY + "/api/reports" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {"Authorization": "Bearer " + key, "Content-Type": "application/json"},
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(20000),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }

  function showReport(report) {
    if (report?.number !== current?.number) {
      openedPreview = undefined;
      replyForm.reset();
      previousReply = undefined;
    }
    current = report;
    $("feedback-tracking").hidden = !report;
    if (!report) { renderSession(); return; }
    $("feedback-state").textContent = t(report.stage);
    $("feedback-issue").href = report.url;
    const conversation = $("feedback-messages");
    conversation.replaceChildren(...report.messages.map(message => {
      const row = document.createElement("li");
      const author = document.createElement("strong");
      author.textContent = message.agent === "codex" ? "Codex" : message.agent === "claude" ? "Claude" : t("reply");
      const body = document.createElement("p");
      body.textContent = message.text;
      row.append(author, body);
      return row;
    }));
    $("feedback-conversation").hidden = !report.messages.length;
    if (report.stage === "needsAnswer") $("feedback-conversation").open = true;
    replyForm.hidden = report.closed || ["publishing", "published"].includes(report.stage);
    if (report.agent && !replyForm.elements.detail.value) replyForm.elements.agent.value = report.agent;
    $("feedback-release").hidden = !report.pull?.preview;
    if (report.pull?.preview) preview.href = report.pull.preview;
    approveButton.hidden = !report.pull?.canApprove;
    renderSession();
  }

  function list(result) {
    reports = result.reports;
    selected = reports.some(report => report.number === selected) ? selected : reports[0]?.number;
    reportSelect.replaceChildren(...reports.map(report => new Option("#" + report.number + " · " + report.title, report.number)));
    if (selected) reportSelect.value = selected;
    else reportSelect.append(new Option(t("none"), ""));
    renderSession();
  }

  async function loadReport() {
    const id = selected;
    const result = id ? await request("/" + id) : undefined;
    if (selected === id && access) showReport(result);
  }

  function disconnect() {
    access = null;
    save(ACCESS, null);
    list({reports: []});
    showReport();
    renderSession();
  }

  async function refresh() {
    if (!access || pending || refreshing || !dialog.open) return;
    refreshing = true;
    const key = access;
    try {
      const result = await request();
      if (key !== access || pending) return;
      list(result);
      await loadReport();
      if (["github", "unavailable"].includes(status)) setStatus("");
    } catch (error) {
      if (key !== access) return;
      if (error.message === "unauthorized") disconnect();
      setStatus(error.message);
    } finally { refreshing = false; }
  }

  async function action(run) {
    if (pending) return;
    pending = true;
    renderSession();
    setStatus("");
    try { await run(); }
    catch (error) {
      if (error.message === "unauthorized") disconnect();
      setStatus(error.message);
    } finally {
      pending = false;
      renderSession();
    }
  }

  const draftValues = () => Object.fromEntries(new FormData(reportForm));
  reportForm.oninput = () => save(DRAFT, JSON.stringify({...draftValues(), id: draftId}));
  reportForm.onsubmit = event => {
    event.preventDefault();
    action(async () => {
      draftId ??= crypto.randomUUID();
      const fields = draftValues();
      save(DRAFT, JSON.stringify({...fields, id: draftId}));
      const result = await request("", {...fields, id: draftId, agent: fields.agent || null,
        language: getLanguage(), build: BUILD.startsWith("__") ? getVersion() : BUILD});
      draftId = undefined;
      reportForm.reset();
      save(DRAFT, null);
      selected = result.number;
      composer.open = false;
      list({reports: [result, ...reports.filter(report => report.number !== result.number)]});
      const agent = result.agentRequested ? fields.agent : null;
      showReport({...result, agent, stage: agent ? pendingAgentStage(agent) : "filed", messages: []});
      setStatus(fields.agent && !result.agentRequested ? "requestFailed" : "sent");
    });
  };

  connectForm.onsubmit = event => {
    event.preventDefault();
    action(async () => {
      const key = connectForm.elements.key.value.trim();
      const result = await request("", undefined, key);
      access = key;
      save(ACCESS, access);
      connectForm.reset();
      list(result);
      composer.open = !reports.length || Boolean(reportForm.elements.title.value || reportForm.elements.detail.value);
    }).then(refresh);
  };

  replyForm.onsubmit = event => {
    event.preventDefault();
    const id = current?.number;
    action(async () => {
      const reply = Object.fromEntries(new FormData(replyForm));
      const key = id + "\n" + reply.agent + "\n" + reply.detail;
      if (key !== previousReply) replyId = crypto.randomUUID();
      previousReply = key;
      await request("/" + id + "/reply", {...reply, id: replyId});
      replyForm.elements.detail.value = "";
      showReport({...current, agent: reply.agent, stage: pendingAgentStage(reply.agent)});
      setStatus("replySent");
    }).then(refresh);
  };

  opener.onclick = () => {
    dialog.showModal();
    if (!reports.length || reportForm.elements.title.value || reportForm.elements.detail.value) composer.open = true;
    refresh();
    interval = setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  };
  dialog.addEventListener("close", () => { clearInterval(interval); opener.focus(); });
  $("feedback-close").onclick = () => dialog.close();
  $("feedback-refresh").onclick = refresh;
  $("feedback-disconnect").onclick = () => { if (!pending) { disconnect(); setStatus(""); } };
  reportSelect.onchange = () => {
    selected = Number(reportSelect.value) || undefined;
    showReport();
    refresh();
  };
  preview.onclick = () => {
    openedPreview = current.pull.sha;
    renderSession();
  };
  approveButton.onclick = () => {
    const report = current;
    if (!report?.pull?.canApprove || openedPreview !== report.pull.sha || !window.confirm(t("confirm"))) return;
    action(async () => {
      await request("/" + report.number + "/approve", {pull: report.pull.number, sha: report.pull.sha});
      showReport({...report, stage: "publishing", pull: null});
    }).then(refresh);
  };
  window.addEventListener("online", refresh);
  opener.hidden = false;
  renderSession();
  renderLanguage();
  return {render: renderLanguage};
}
