const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const {chromium} = require("playwright");

(async () => {
  const root = path.join(__dirname, "..");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "badge-proof-feedback-"));
  const app = "https://tzioup-lab.github.io";
  const relay = "https://feedback.example";
  const sha = "ab".repeat(20);
  const review = relay + "/review/" + sha + "/";
  const python = process.env.BADGE_PROOF_PYTHON || (process.platform === "win32" ? "python" : "python3");
  const build = spawnSync(python, [path.join(root, "build_site.py"), directory + "/dist"], {
    encoding: "utf8", env: {...process.env, FEEDBACK_RELAY_URL: relay},
  });
  assert.equal(build.status, 0, build.stderr);
  const browser = await chromium.launch({channel: process.env.BADGE_PROOF_BROWSER || undefined});
  try {
    const context = await browser.newContext({serviceWorkers: "block", viewport: {width: 860, height: 900}});
    const file = (route, filename) => route.fulfill({path: path.join(directory, "dist", filename || "index.html")});
    await context.route(app + "/**", route => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith("/badge-proof/")) return route.fulfill({status: 404});
      return file(route, url.pathname.slice("/badge-proof/".length));
    });
    let reports = [], stage = "handoff", sent, posted, approved, attempts = 0;
    const report = {number: 31, title: "Unable to place design", url: "https://github.com/tzioup-lab/badge-proof/issues/31"};
    await context.route(relay + "/**", route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.pathname.startsWith("/review/")) {
        const name = url.pathname.slice(new URL(review).pathname.length);
        if (name) return file(route, name);
        const html = fs.readFileSync(path.join(directory, "dist", "index.html"), "utf8");
        return route.fulfill({contentType: "text/html", body: html.replace("<html", '<html data-feedback-preview="abababababab"')});
      }
      const headers = {"Access-Control-Allow-Origin": app, "Access-Control-Allow-Headers": "authorization,content-type",
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS"};
      if (req.method() === "OPTIONS") return route.fulfill({status: 204, headers});
      const json = (body, status = 200) => route.fulfill({json: body, status, headers});
      assert.equal(req.headers().authorization, "Bearer fixture-key");
      switch (req.method() + " " + url.pathname) {
        case "GET /api/reports": return json({reports});
        case "POST /api/reports":
          sent = req.postDataJSON();
          if (!attempts++) return json({error: "github"}, 502);
          reports = [report];
          return json({...report, agentRequested: true}, 201);
        case "GET /api/reports/31":
          return json({...report, stage, agent: "codex",
            messages: stage === "needsAnswer" ? [{agent: "codex", text: "Which button do you mean?"}] : [],
            pull: stage === "preview" ? {number: 42, sha, preview: review, canApprove: true} : null});
        case "POST /api/reports/31/reply":
          posted = req.postDataJSON();
          stage = "preview";
          return json({agentRequested: true}, 201);
        case "POST /api/reports/31/approve":
          approved = req.postDataJSON();
          stage = "publishing";
          return json({merged: true});
        default: return json({}, 404);
      }
    });
    const page = await context.newPage();
    await page.goto(app + "/badge-proof/");
    await page.locator("main:not([inert])").waitFor();
    await page.getByRole("button", {name: "Signaler", exact: true}).click();
    await page.getByLabel("Clé d’accès aux signalements").fill("fixture-key");
    await page.getByRole("button", {name: "Connecter", exact: true}).click();
    await page.getByLabel("Titre", {exact: true}).fill(report.title);
    await page.locator("#feedback-report textarea").fill("Synthetic steps to reproduce.");
    await page.getByRole("button", {name: "Envoyer le signalement"}).click();
    await page.getByText("GitHub ne répond pas. Réessayez.").waitFor();
    assert.equal(await page.getByLabel("Titre", {exact: true}).inputValue(), report.title);
    const first = sent;
    await page.getByRole("button", {name: "Envoyer le signalement"}).click();
    await page.getByText("Démarrez ou reprenez une tâche Codex Cloud avec le lien du ticket.", {exact: true}).waitFor();
    assert.equal(await page.getByRole("link", {name: "Ticket GitHub"}).getAttribute("href"), report.url);
    assert.deepEqual(sent, first);
    assert.deepEqual({agent: sent.agent, detail: sent.detail, language: sent.language},
      {agent: "codex", detail: "Synthetic steps to reproduce.", language: "fr"});
    await page.locator("#feedback-close").click();
    await page.locator("#settings").click();
    await page.locator("#language").selectOption("en");
    await page.locator("#close-settings").click();
    await page.getByRole("button", {name: "Feedback", exact: true}).click();
    await page.getByText("Start or resume a Codex Cloud task with the issue link.", {exact: true}).waitFor();
    stage = "working";
    await page.getByRole("button", {name: "Refresh"}).click();
    await page.getByText("Agent acknowledged", {exact: true}).waitFor();
    stage = "needsAnswer";
    await page.getByRole("button", {name: "Refresh"}).click();
    await page.getByText("Which button do you mean?").waitFor();
    await page.getByLabel("Your reply", {exact: true}).fill("The synthetic button.");
    await page.getByRole("button", {name: "Send reply"}).click();
    await page.getByText("Preview ready", {exact: true}).waitFor();
    assert.equal(posted.detail, "The synthetic button.");
    assert.equal(await page.getByRole("button", {name: "Approve deployment"}).isDisabled(), true);
    const popup = page.waitForEvent("popup");
    await page.getByRole("link", {name: "Open preview"}).click();
    const candidate = await popup;
    await candidate.getByText("Version d’essai · abababababab", {exact: true}).waitFor();
    assert.equal(await candidate.getByRole("button", {name: "Signaler", exact: true}).isVisible(), false);
    await candidate.close();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name: "Approve deployment"}).click();
    await page.getByText("Publishing", {exact: true}).waitFor();
    assert.deepEqual(approved, {pull: 42, sha});
    console.log("PASS: bilingual Codex handoff, retry, acknowledgement, clarification, isolated preview and approval.");
  } finally {
    await browser.close();
    fs.rmSync(directory, {recursive: true, force: true});
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
