import {timingSafeEqual} from "node:crypto";

const REPO = "tzioup-lab/badge-proof";
const LABEL = "in-app feedback";
const AGENTS = new Map([
  ["codex", "chatgpt-codex-connector[bot]"],
  ["claude", "claude[bot]"],
]);
const CATEGORIES = {bug: "Bug", observation: "Observation", idea: "Idea"};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHA = /^[0-9a-f]{40}$/;
const CHECKS = "check.yml";
const CODEX_REPLY = "<!-- badge-proof:codex-reply -->";
const ACKNOWLEDGED = "<!-- badge-proof:acknowledged -->";
const NEEDS_ANSWER = "<!-- badge-proof:needs-answer -->";
const encoder = new TextEncoder();
const json = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control": "no-store"}});
const text = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : "";
const number = value => Number.isSafeInteger(value) && value > 0;
const issueUrl = id => "https://github.com/" + REPO + "/issues/" + id;

class RelayError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
const fail = (status, code) => { throw new RelayError(status, code); };

async function input(request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) fail(415, "invalid");
  const reader = request.body?.getReader();
  if (!reader) fail(422, "invalid");
  const decoder = new TextDecoder();
  let length = 0, body = "";
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 16000) { await reader.cancel(); fail(413, "invalid"); }
    body += decoder.decode(value, {stream: true});
  }
  let value;
  try { value = JSON.parse(body + decoder.decode()); } catch { fail(422, "invalid"); }
  if (!value || Array.isArray(value) || typeof value !== "object") fail(422, "invalid");
  return value;
}

function authenticated(request, env) {
  const given = encoder.encode(request.headers.get("Authorization") ?? "");
  const expected = encoder.encode("Bearer " + env.FEEDBACK_ACCESS_KEY);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function github(env, path, method = "GET", data, token = env.GITHUB_FEEDBACK_TOKEN) {
  const response = await fetch("https://api.github.com/repos/" + REPO + path, {
    method,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      "User-Agent": "Badge-Proof-Feedback",
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) fail(404, "missing");
  if ([405, 409, 422].includes(response.status)) fail(409, "changed");
  if (!response.ok) fail(502, "github");
  return response.status === 204 ? null : response.json();
}

function reportList(env, limit = 30) {
  return github(env, "/issues?state=all&sort=created&direction=desc&labels=" + encodeURIComponent(LABEL) + "&per_page=" + limit);
}
const isReport = (issue, env) => !issue.pull_request && issue.user?.login === env.GITHUB_OPERATOR &&
  issue.labels?.some(label => label.name === LABEL) && /^<!-- badge-proof:report:[a-f0-9-]+ -->/m.test(issue.body ?? "");
const project = issue => ({number: issue.number, title: issue.title, url: issueUrl(issue.number), closed: issue.state === "closed"});
const quoted = value => value.replaceAll("@", "@\u200b").split(/\r?\n/).map(line => "> " + line).join("\n");
const requestMarker = id => "<!-- badge-proof:report:" + id + " -->";
const messageMarker = (id, agent) => "<!-- badge-proof:message:" + id + ":" + agent + " -->";

function validatedReport(body) {
  const title = text(body.title, 150), detail = text(body.detail, 4000), build = text(body.build, 48);
  if (!title || !detail || !UUID.test(body.id) || !Object.hasOwn(CATEGORIES, body.category) ||
      !["fr", "en"].includes(body.language) || !/^[0-9.]+(?:-[a-f0-9]{12})?$/.test(build) ||
      ![null, "codex", "claude"].includes(body.agent)) fail(422, "invalid");
  return {id: body.id, category: body.category, title, detail, build, language: body.language, agent: body.agent};
}

async function issueComments(env, id) {
  return github(env, "/issues/" + id + "/comments?per_page=100&direction=desc&sort=created");
}

async function askAgent(env, issue, {id, agent, detail}, comments) {
  const marker = messageMarker(id, agent);
  if (comments.some(comment => comment.user?.login === env.GITHUB_OPERATOR && comment.body?.startsWith(marker))) return;
  const instructions = agent === "codex" ? [
    "Start or resume a Codex Cloud task with " + issueUrl(issue) + " and ask Codex to follow this request.",
    "Codex, read the report and the maintainer’s replies. Acknowledge the report on this issue before working. " +
      "Start each issue reply with `" + CODEX_REPLY + "`. Include `" + ACKNOWLEDGED + "` in the acknowledgement.",
  ] : ["@claude Please help with this Badge Proof report. Use the report and the maintainer’s replies for context."];
  await github(env, "/issues/" + issue + "/comments", "POST", {
    body: [
      marker,
      ...instructions,
      "If a decision is needed, ask one focused question in this issue and include the marker `" +
        NEEDS_ANSWER + "` in your reply. Wait for the answer in that case.",
      "If the report only asks for a reply, stop after posting it. Otherwise, when the change is clear, implement it " +
        "on a branch in this repository and open or update a pull request against main. Use `Closes #" + issue +
        "` in the PR body, run the relevant checks and leave the merge to the maintainer.",
      detail ? "Maintainer’s reply:\n\n" + quoted(detail) : "",
    ].filter(Boolean).join("\n\n"),
  });
}

// A report ID has a single writer, including when a browser retries after a timeout.
export class Submission {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch(request) {
    const report = await request.json();
    return this.state.blockConcurrencyWhile(async () => {
      const env = this.env;
      let issue = await this.state.storage.get("issue");
      if (!issue) {
        const marker = requestMarker(report.id);
        issue = (await reportList(env, 100)).find(item => isReport(item, env) && item.body.startsWith(marker));
        if (!issue) {
          issue = await github(env, "/issues", "POST", {
            title: report.title.replaceAll("@", "@\u200b"),
            labels: [LABEL],
            body: marker + "\n\n**" + CATEGORIES[report.category] + "** · Badge Proof " + report.build +
              " · " + report.language.toUpperCase() + "\n\n" + quoted(report.detail),
          });
        }
        await this.state.storage.put("issue", project(issue));
      }
      let agentRequested = false;
      if (report.agent) {
        try {
          await askAgent(env, issue.number, {id: report.id, agent: report.agent}, await issueComments(env, issue.number));
          agentRequested = true;
        } catch { return json({...project(issue), agentRequested, issueFiled: true}, 201); }
      }
      return json({...project(issue), agentRequested, issueFiled: true}, 201);
    });
  }
}

function linked(pull, issue) {
  return pull.base?.repo?.full_name === REPO && pull.base.ref === "main" &&
    pull.head?.repo?.full_name === REPO && SHA.test(pull.head.sha) &&
    new RegExp("\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\\s+#" + issue + "\\b", "i").test(pull.body ?? "");
}

async function latestRun(env, workflow, sha, event) {
  const result = await github(env, "/actions/workflows/" + workflow + "/runs?head_sha=" + sha +
    (event ? "&event=" + event : "") + "&per_page=10");
  return result.workflow_runs?.find(run => run.head_sha === sha);
}

async function stageForPull(env, pull) {
  if (pull.merged_at) {
    const run = await latestRun(env, "pages.yml", pull.merge_commit_sha);
    if (run?.conclusion === "success") return "published";
    const mainChecks = await latestRun(env, CHECKS, pull.merge_commit_sha, "push");
    if (run?.conclusion && run.conclusion !== "skipped" ||
        mainChecks?.conclusion && mainChecks.conclusion !== "success") return "publishFailed";
    return "publishing";
  }
  const run = await latestRun(env, CHECKS, pull.head.sha, "pull_request");
  if (!run?.conclusion) return "checking";
  if (run.conclusion !== "success") return "checksFailed";
  return pull.draft ? "draft" : "preview";
}

function commentingAgent(comment, env) {
  const login = comment.user?.login;
  if (login === env.GITHUB_OPERATOR && comment.body?.startsWith(CODEX_REPLY)) return "codex";
  return [...AGENTS].find(([, allowed]) => allowed === login)?.[0];
}

async function detail(env, issue, origin) {
  const [comments, pulls] = await Promise.all([
    issueComments(env, issue.number),
    github(env, "/pulls?state=all&base=main&sort=updated&direction=desc&per_page=100"),
  ]);
  const chronological = comments.sort((left, right) => left.id - right.id);
  const request = chronological.findLast(comment => comment.user?.login === env.GITHUB_OPERATOR &&
    /^<!-- badge-proof:message:[a-f0-9-]+:(codex|claude) -->/.test(comment.body ?? ""));
  const agent = request?.body.match(/^<!-- badge-proof:message:[a-f0-9-]+:(codex|claude) -->/)?.[1] ?? null;
  const agentLogin = AGENTS.get(agent);
  const response = agent && chronological.findLast(comment => comment.id > request.id &&
    commentingAgent(comment, env) === agent);
  const recorded = pulls.filter(pull => linked(pull, issue.number));
  const pull = recorded.find(candidate => candidate.state === "open") ?? recorded.find(candidate => candidate.merged_at);
  let stage = issue.state === "closed" ? "closed" : "filed";
  if (pull) stage = await stageForPull(env, pull);
  else if (stage !== "closed" && response) {
    if (response.body.includes(NEEDS_ANSWER)) stage = "needsAnswer";
    else stage = response.body.includes(ACKNOWLEDGED) ? "working" : "replied";
  } else if (stage !== "closed" && request) {
    const reactions = request.reactions?.eyes
      ? await github(env, "/issues/comments/" + request.id + "/reactions?content=eyes") : [];
    const acknowledged = reactions.some(reaction => reaction.user?.login === agentLogin);
    if (acknowledged) stage = "working";
    else if (agent === "codex") stage = "handoff";
    else stage = Date.now() - Date.parse(request.created_at) > 5 * 60 * 1000 ? "unacknowledged" : "queued";
  }
  const messages = chronological.map(comment => {
    const provider = commentingAgent(comment, env) ?? null;
    const maintainerReply = comment.user?.login === env.GITHUB_OPERATOR &&
      comment.body?.startsWith("<!-- badge-proof:message:");
    let body;
    if (provider) body = comment.body;
    else if (maintainerReply) body = comment.body.split("\n\nMaintainer’s reply:\n\n")[1];
    return {agent: provider, text: (body ?? "").replace(/<!--[\s\S]*?-->/g, "").trim().slice(0, 2600)};
  }).filter(message => message.text).slice(-12);
  const ready = stage === "preview" || stage === "draft";
  return {...project(issue), agent, stage, messages, pull: pull ? {
    number: pull.number,
    url: "https://github.com/" + REPO + "/pull/" + pull.number,
    sha: pull.head.sha,
    preview: ready ? origin + "/review/" + pull.head.sha + "/" : null,
    canApprove: stage === "preview" && Boolean(env.GITHUB_RELEASE_TOKEN),
  } : null};
}

async function approve(env, issue, body) {
  if (!env.GITHUB_RELEASE_TOKEN) fail(503, "approvalUnavailable");
  if (!number(body.pull) || !SHA.test(body.sha)) fail(422, "invalid");
  const pull = await github(env, "/pulls/" + body.pull);
  if (!linked(pull, issue) || pull.head.sha !== body.sha) fail(409, "changed");
  if (pull.merged_at) return json({merged: true});
  if (pull.state !== "open" || pull.draft || await stageForPull(env, pull) !== "preview") fail(409, "changed");
  const comparison = await github(env, "/compare/main..." + body.sha);
  if (comparison.status !== "ahead") fail(409, "baseChanged");
  const result = await github(env, "/pulls/" + pull.number + "/merge", "PUT",
    {sha: body.sha, merge_method: "squash"}, env.GITHUB_RELEASE_TOKEN);
  if (!result.merged) fail(409, "changed");
  return json({merged: true});
}

async function api(request, env, url) {
  if (!env.GITHUB_FEEDBACK_TOKEN || !env.FEEDBACK_ACCESS_KEY) fail(503, "unavailable");
  if (!authenticated(request, env)) fail(401, "unauthorized");
  const route = /^\/api\/reports(?:\/([1-9]\d*)(?:\/(reply|approve))?)?$/.exec(url.pathname);
  if (!route) fail(404, "missing");
  const [, id, action] = route;
  if (!id && request.method === "GET") return json({reports: (await reportList(env)).filter(issue => isReport(issue, env)).map(project)});
  if (!id && request.method === "POST") {
    const report = validatedReport(await input(request));
    return env.SUBMISSIONS.get(env.SUBMISSIONS.idFromName(report.id)).fetch(new Request(url, {
      method: "POST", body: JSON.stringify(report),
    }));
  }
  const issue = await github(env, "/issues/" + id);
  if (!isReport(issue, env)) fail(404, "missing");
  if (!action && request.method === "GET") return json(await detail(env, issue, url.origin));
  if (request.method !== "POST") fail(405, "invalid");
  const body = await input(request);
  if (action === "approve") return approve(env, issue.number, body);
  if (action === "reply" && issue.state === "open" && UUID.test(body.id) && AGENTS.has(body.agent)) {
    const message = text(body.detail, 3000);
    if (!message) fail(422, "invalid");
    await askAgent(env, issue.number, {...body, detail: message}, await issueComments(env, issue.number));
    return json({agentRequested: true}, 201);
  }
  fail(422, "invalid");
}

const assetTypes = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8", png: "image/png", webmanifest: "application/manifest+json",
};

async function review(request, url) {
  const match = /^\/review\/([a-f0-9]{40})\/(.*)$/.exec(url.pathname);
  if (!match || request.method !== "GET") return new Response(null, {status: 404});
  const [, sha, path] = match;
  const filename = path || "index.html";
  if (filename === "service-worker.js" ||
      !/^(?:index\.html|[a-z][a-z0-9-]*\.(?:js|css|webmanifest)|vendor\/[a-z0-9.-]+\.m?js|icons\/icon-(?:192|512)\.png)$/.test(filename)) {
    return new Response(null, {status: 404});
  }
  const asset = await fetch("https://raw.githubusercontent.com/" + REPO + "/" + sha + "/" + filename, {
    redirect: "manual", signal: AbortSignal.timeout(8000),
  });
  if (!asset.ok) return new Response(null, {status: asset.status === 404 ? 404 : 502});
  const body = filename === "index.html"
    ? (await asset.text()).replace(/<html\b/, '<html data-feedback-preview="' + sha.slice(0, 12) + '"') : asset.body;
  return new Response(body, {
    headers: {
      "Content-Type": assetTypes[filename.split(".").at(-1)],
      "Cache-Control": "public, max-age=3600, immutable",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/review/")) {
      try { return await review(request, url); } catch { return new Response(null, {status: 502}); }
    }
    if (request.headers.get("Origin") !== env.APP_ORIGIN) return new Response(null, {status: 403});
    const cors = {
      "Access-Control-Allow-Origin": env.APP_ORIGIN,
      "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    let response;
    try { response = await api(request, env, url); }
    catch (error) {
      response = error instanceof RelayError ? json({error: error.message}, error.status) : json({error: "github"}, 502);
    }
    return new Response(response.body, {
      status: response.status, headers: {...Object.fromEntries(response.headers), ...cors},
    });
  },
};
