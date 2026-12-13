const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {spawnSync} = require("node:child_process");

const publishedCommit = "c71ba40c4c2989e3a8e9959ecb3e725925765a8f";
const publishedBuild = "0.4.0-eeb7f74c5cdc";

function buildPublishedRelease(root, temp, build) {
  const source = fs.mkdtempSync(path.join(temp, "v040-source-"));
  const archive = spawnSync("git", ["archive", "--format=tar", publishedCommit], {
    cwd: root, maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(archive.status, 0, `Fetch the history containing the published v0.4.0 commit. ${archive.error || archive.stderr}`);
  const extracted = spawnSync("tar", ["-xf", "-", "-C", source], {input: archive.stdout});
  assert.equal(extracted.status, 0, String(extracted.error || extracted.stderr));
  const site = path.join(temp, "published-v040");
  build(site, source);
  assert.equal(fs.readFileSync(path.join(site, ".badge-proof-build"), "utf8"), publishedBuild);
  return site;
}

async function checkPublishedUpgrade(browser, base, {ready, backup, temp, setOffline, useCandidate}) {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}, acceptDownloads: true});
  try {
    const page = await context.newPage();
    await page.goto(base);
    await ready(page);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await page.locator("#app-version").innerText(), "v0.4.0");
    await page.locator("#language").selectOption("en");
    await page.locator("#preset").selectOption("58");
    const source = path.join(__dirname, "fixtures/high-resolution.png");
    await page.locator("#files").setInputFiles(source);
    await ready(page);
    await page.locator("#zoom-number").fill("141.25");
    await page.locator("#x-number").fill("3.5");
    await page.locator("#y-number").fill("-4");
    await page.locator("#fill-background").check();
    await page.locator("#background-colour").fill("#224466");
    await page.locator("#edit-design").click();
    await ready(page);
    await page.locator("#editor-save-framing").click();
    await ready(page);
    await page.locator("#close-editor").click();
    await page.locator("#add-page").click();
    await page.locator(".asset").click();
    await page.locator("[data-quantity]").fill("3");

    const baseline = await backup(page, path.join(temp, "before-v040-update.badgeproof"), true);
    const [design] = baseline.designs;
    assert.equal(design.original, fs.readFileSync(source).toString("base64"));
    assert.deepEqual(design.framings["58"], {zoom: 1.4125, x: 3.5, y: -4, background: "#224466"});
    assert.equal(baseline.preferences.quantities["58"][design.id], 3);
    assert.equal(baseline.preferences.layouts["58"].length, 12);
    assert.equal(baseline.preferences.layouts["58"].filter(Boolean).length, 2);

    useCandidate();
    await page.locator("#help").click();
    await page.locator("#check-updates").click();
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    await page.locator("#close-help").click();
    await page.locator("#apply-update").click();
    await page.locator("#settings").waitFor();
    await ready(page);
    assert.equal(await page.locator("#page-count").innerText(), "Page 1 / 2");

    await setOffline(context, true);
    await page.reload();
    await ready(page);
    const updated = await backup(page, path.join(temp, "after-v040-update.badgeproof"));
    assert.deepEqual(updated.designs, baseline.designs, "offline upgrade preserves original bytes and saved framing");
    assert.deepEqual(updated.preferences, baseline.preferences, "offline upgrade preserves language, quantities, board and placement fills");
    console.log("PASS: published v0.4.0 upgrades to the candidate with artwork, framing, quantity queue and prepared board available offline.");
  } finally {
    await setOffline(context, false);
    await context.close();
  }
}

module.exports = {buildPublishedRelease, checkPublishedUpgrade};
