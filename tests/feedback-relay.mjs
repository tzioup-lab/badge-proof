import assert from "node:assert/strict";
import {test} from "node:test";
import worker, {Submission} from "../feedback-relay/worker.mjs";

const origin = "https://tzioup-lab.github.io";
const relay = "https://feedback.example";
const repo = {full_name: "tzioup-lab/badge-proof"};
const id = "77777777-7777-4777-8777-777777777777";
const sha = "ab".repeat(20);
const env = {
  APP_ORIGIN: origin, GITHUB_OPERATOR: "tzioup",
  FEEDBACK_ACCESS_KEY: "local-fixture",
  GITHUB_FEEDBACK_TOKEN: "fixture-issues",
  GITHUB_RELEASE_TOKEN: "fixture-release",
};
const input = {id, category: "bug", title: "Cannot place artwork", detail: "Steps\nRepeat @claude", build: "0.6.0",
  language: "en", agent: "claude"};
const issue = {number: 31, state: "open", body: "<!-- badge-proof:report:" + id + " -->",
  user: {login: "tzioup"}, labels: [{name: "in-app feedback"}], title: input.title};
const pull = {number: 42, state: "open", body: "Closes #31", draft: false,
  head: {repo, sha}, base: {repo, ref: "main"}};
const request = (path = "", body, headers = {}) => new Request(relay + "/api/reports" + path, {
  method: body === undefined ? "GET" : "POST",
  headers: {Origin: origin, Authorization: "Bearer " + env.FEEDBACK_ACCESS_KEY, "Content-Type": "application/json", ...headers},
  body: body === undefined ? undefined : JSON.stringify(body),
});
const json = (body, status = 200) => Response.json(body, {status});

test("accepts only the live app origin and a valid access key", async () => {
  for (const [headers, expected] of [[{Origin: relay}, 403], [{Authorization: "Bearer wrong"}, 401]]) {
    assert.equal((await worker.fetch(request("", undefined, headers), env)).status, expected);
  }
  assert.equal((await worker.fetch(request("", {...input, detail: "x".repeat(17000)}), env)).status, 413);
  assert.equal((await worker.fetch(request("", {...input, category: "__proto__"}), env)).status, 422);
});

test("files once per retry and requests the chosen agent without notifying mentions in the report", async t => {
  let created = 0, requests = 0;
  let comments = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname.replace("/repos/" + repo.full_name, "");
    if (path === "/issues" && options.method === "GET") return json([]);
    if (path === "/issues" && options.method === "POST") {
      const body = JSON.parse(options.body);
      assert.ok(body.body.startsWith(issue.body));
      assert.ok(body.body.includes("@\u200bclaude"));
      assert.deepEqual(body.labels, ["in-app feedback"]);
      created++;
      return json(issue, 201);
    }
    assert.equal(path, "/issues/31/comments");
    if (options.method === "GET") return json(comments);
    const {body} = JSON.parse(options.body);
    assert.ok(body.includes("@claude Please help"));
    assert.ok(body.includes("Closes #31"));
    requests++;
    comments = [{body, user: {login: "tzioup"}}];
    return json({}, 201);
  });
  const storage = new Map();
  let active = Promise.resolve();
  const submission = new Submission({
    storage: {get: key => storage.get(key), put: (key, value) => storage.set(key, value)},
    blockConcurrencyWhile: task => {
      active = active.then(task);
      return active;
    },
  }, env);
  const scope = {...env, SUBMISSIONS: {
    idFromName: name => name,
    get: name => { assert.equal(name, id); return submission; },
  }};
  const results = await Promise.all([worker.fetch(request("", input), scope), worker.fetch(request("", input), scope)]);
  for (const response of results) {
    assert.equal(response.status, 201);
    assert.equal((await response.json()).agentRequested, true);
  }
  assert.deepEqual([created, requests], [1, 1]);
});

test("tracks a Codex Cloud handoff and accepts agent replies only from trusted accounts", async t => {
  const marker = "<!-- badge-proof:message:" + id + ":codex -->";
  const codexReply = "<!-- badge-proof:codex-reply -->";
  const operator = {login: "tzioup"};
  const handoff = {id: 20, body: marker, user: operator, reactions: {eyes: 1}};
  const comments = [handoff, {id: 21, user: {login: "public-user"}, body: codexReply + "\nFake reply"}];
  let reactions = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname.replace("/repos/" + repo.full_name, "");
    if (path === "/issues/31") return json(issue);
    if (path === "/issues/31/comments") {
      if (options.method === "GET") return json(comments);
      const {body} = JSON.parse(options.body);
      assert.match(body, /Codex Cloud task with https:\/\/github\.com\/tzioup-lab\/badge-proof\/issues\/31/);
      assert.ok(body.includes("`" + codexReply + "`"));
      assert.doesNotMatch(body, /@codex/);
      comments.push({id: 24, body, user: operator});
      return json({}, 201);
    }
    if (path === "/issues/comments/20/reactions") return json(reactions);
    if (path === "/pulls") return json([]);
    assert.fail(path);
  });
  const statusRequest = () => worker.fetch(request("/31"), env).then(response => response.json());
  const waiting = await statusRequest();
  assert.equal(waiting.stage, "handoff");
  assert.deepEqual(waiting.messages, []);
  reactions = [{user: {login: "chatgpt-codex-connector[bot]"}}];
  assert.equal((await statusRequest()).stage, "working");
  reactions = [];
  comments.push({id: 22, user: operator, body: codexReply + "\nAcknowledged. <!-- badge-proof:acknowledged -->"});
  assert.equal((await statusRequest()).stage, "working");
  comments.push({id: 23, user: operator, body: codexReply + "\nWhich button? <!-- badge-proof:needs-answer -->"});
  const result = await statusRequest();
  assert.equal(result.stage, "needsAnswer");
  assert.deepEqual(result.messages, [
    {agent: "codex", text: "Acknowledged."},
    {agent: "codex", text: "Which button?"},
  ]);
  const replyId = "88888888-8888-4888-8888-888888888888";
  const reply = await worker.fetch(request("/31/reply", {id: replyId, agent: "codex", detail: "The print button."}), env);
  assert.equal(reply.status, 201);
  assert.equal((await statusRequest()).stage, "handoff");
  assert.deepEqual((await statusRequest()).messages.at(-1), {agent: null, text: "> The print button."});
});

test("tracks a Claude request until the bot acknowledges or asks a question", async t => {
  const marker = "<!-- badge-proof:message:" + id + ":claude -->";
  const trigger = {id: 20, body: marker, user: {login: "tzioup"}, created_at: new Date().toISOString()};
  const bot = {login: "claude[bot]"};
  const comments = [trigger];
  t.mock.method(globalThis, "fetch", async url => {
    const path = new URL(url).pathname.replace("/repos/" + repo.full_name, "");
    if (path === "/issues/31") return json(issue);
    if (path === "/issues/31/comments") return json(comments);
    if (path === "/issues/comments/20/reactions") return json([{user: bot}]);
    if (path === "/pulls") return json([]);
    assert.fail(path);
  });
  const statusRequest = () => worker.fetch(request("/31"), env).then(response => response.json());
  assert.equal((await statusRequest()).stage, "queued");
  trigger.created_at = new Date(Date.now() - 6 * 60 * 1000).toISOString();
  assert.equal((await statusRequest()).stage, "unacknowledged");
  trigger.reactions = {eyes: 1};
  assert.equal((await statusRequest()).stage, "working");
  comments.push({id: 21, user: bot, body: "Which button? <!-- badge-proof:needs-answer -->"});
  assert.equal((await statusRequest()).stage, "needsAnswer");
});

test("allows approval only for the linked, checked proposal at the requested SHA", async t => {
  let mergeCalls = 0;
  let run = {};
  let relation = "ahead";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const parsed = new URL(url);
    const path = parsed.pathname.replace("/repos/" + repo.full_name, "");
    if (path === "/issues/31") return json(issue);
    if (path === "/pulls/42") return json(pull);
    if (path === "/actions/workflows/check.yml/runs") {
      assert.equal(parsed.searchParams.get("head_sha"), sha);
      assert.equal(parsed.searchParams.get("event"), "pull_request");
      return json({workflow_runs: [run]});
    }
    if (path === "/compare/main..." + sha) return json({status: relation});
    if (path === "/pulls/42/merge") {
      assert.equal(options.headers.Authorization, "Bearer fixture-release");
      assert.deepEqual(JSON.parse(options.body), {sha, merge_method: "squash"});
      mergeCalls++;
      return json({merged: true});
    }
    assert.fail(path);
  });
  const approve = head => worker.fetch(request("/31/approve", {pull: 42, sha: head}), env);
  assert.equal((await approve("cd".repeat(20))).status, 409);
  assert.equal((await approve(sha)).status, 409);
  run = {head_sha: sha, conclusion: "success"};
  relation = "diverged";
  assert.equal((await approve(sha)).status, 409);
  assert.equal(mergeCalls, 0);
  relation = "ahead";
  assert.equal((await approve(sha)).status, 200);
  assert.equal(mergeCalls, 1);
});

test("serves only candidate app assets and does not send GitHub credentials to the preview origin", async t => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://raw.githubusercontent.com/" + repo.full_name + "/" + sha + "/index.html");
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, "manual");
    return new Response('<!doctype html><html lang="fr"><head></head><body></body></html>');
  });
  const result = await worker.fetch(new Request(relay + "/review/" + sha + "/"), env);
  assert.match(await result.text(), /data-feedback-preview="abababababab"/);
  assert.equal(result.headers.get("x-robots-tag"), "noindex");
  for (const file of ["package.json", "service-worker.js", "vendor/../test-results/a.png"]) {
    assert.equal((await worker.fetch(new Request(relay + "/review/" + sha + "/" + file), env)).status, 404);
  }
});

test("does not follow a GitHub preview redirect", async t => {
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    assert.equal(options.redirect, "manual");
    return new Response(null, {status: 302, headers: {Location: "https://other.example/"}});
  });
  const result = await worker.fetch(new Request(relay + "/review/" + sha + "/"), env);
  assert.equal(result.status, 502);
});
