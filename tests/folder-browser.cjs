const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function checkFolderStorage(browser, base) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      // Real handles and writers on a disposable filesystem. The native picker
      // and its permission choices still require manual desktop/PWA checks.
      window.testFolder = async name => (await navigator.storage.getDirectory()).getDirectoryHandle(name, {create: true});
      window.showDirectoryPicker = ({id}) => window.testFolder(id);
      Object.defineProperties(FileSystemDirectoryHandle.prototype, {
        queryPermission: {value: async () => sessionStorage.getItem("test-folder-paused") ? "prompt" : "granted"},
        requestPermission: {value: async () => {sessionStorage.removeItem("test-folder-paused"); return "granted";}},
      });
    });
    const page = await context.newPage();
    const ready = () => page.locator("main:not([inert])").waitFor();
    const board = () => page.evaluate(() => localStorage.getItem("badge-composer-layouts"));
    await page.goto(base);
    await ready();
    await page.locator("#files").setInputFiles(path.join(__dirname, "fixtures/high-resolution.png"));
    await ready();
    await page.locator("#zoom-number").fill("133");
    const before = await board();
    assert.ok(before.includes('"zoom":1.33'));
    await page.locator("#settings").click();
    await page.locator("#choose-library-folder").click();
    await page.waitForFunction(() => /1 copie/.test(document.querySelector("#library-folder-status").textContent));
    await page.evaluate(async () => {
      const directory = await window.testFolder("badge-proof-originals");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      for (let index = 0; index < 10; index++) {
        ctx.fillStyle = `rgb(${index * 23} 90 40)`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const file = await directory.getFileHandle(`new-${index}.png`, {create: true});
        const writer = await file.createWritable();
        await writer.write(await new Promise(resolve => canvas.toBlob(resolve)));
        await writer.close();
      }
    });
    await page.locator("#folder-sync-enabled").check();
    await page.waitForFunction(() => document.querySelectorAll("#assets .asset").length === 11);
    assert.equal(await board(), before, "folder import never changes a prepared sheet");
    await page.locator("#sync-library-folder").click();
    await page.waitForFunction(() => /0 importation/.test(document.querySelector("#library-folder-status").textContent));
    assert.equal(await page.locator("#assets .asset").count(), 11);

    await page.evaluate(() => sessionStorage.setItem("test-folder-paused", "yes"));
    await page.reload();
    await ready();
    await page.locator("#settings").click();
    await page.locator("#reconnect-library-folder").waitFor();
    assert.equal(await page.locator("#folder-sync-enabled").isChecked(), true);
    assert.equal(await board(), before);
    await page.locator("#reconnect-library-folder").click();
    await page.locator("#sync-library-folder").waitFor();

    await page.locator("#choose-backup-folder").click();
    await page.locator("#automatic-backup-enabled").check();
    await page.waitForFunction(() => /Dernière sauvegarde vérifiée/.test(document.querySelector("#automatic-backup-last").textContent));
    const archives = await page.evaluate(async () => {
      const directory = await window.testFolder("badge-proof-backups");
      const names = [];
      for await (const name of directory.keys()) names.push(name);
      return names;
    });
    assert.equal(archives.length, 1);
    assert.match(archives[0], /^badge-proof-auto-.*\.badgeproof$/);
    assert.equal(await board(), before);
    console.log("PASS: hosted Settings with a simulated picker, native persisted folder handle, ten added files, permission reconnect, untouched board and automatic archive.");
  } finally {await context.close();}
};
