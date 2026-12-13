const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const missing = () => Object.assign(new Error("Missing file"), {name: "NotFoundError"});

class TestFolder {
  constructor() {
    this.files = new Map();
    this.failWrite = false;
    this.allowed = true;
  }

  put(name, value) {
    this.files.set(name, new File([value], name));
  }

  async *values() {
    for (const name of this.files.keys()) yield this.getFileHandle(name);
  }

  async getFileHandle(name, {create = false} = {}) {
    if (!this.files.has(name)) {
      if (!create) throw missing();
      this.put(name, "");
    }
    return {
      kind: "file", name,
      getFile: async () => this.files.get(name),
      isSameEntry: async other => other.name === name,
      createWritable: async () => {
        let data;
        return {
          write: async value => {
            if (this.failWrite) throw new Error("Disk write interrupted");
            data = value;
          },
          close: async () => {this.put(name, data);},
          abort: async () => {},
        };
      },
    };
  }

  async queryPermission() {return this.allowed ? "granted" : "prompt";}
  async requestPermission() {this.allowed = true; return "granted";}
  async removeEntry(name) {this.files.delete(name);}
}

(async () => {
  const {syncFolder} = await import("../folder-sync.js");
  const {folderPermission, writeNewFile} = await import("../folder-access.js");
  const {sourceID} = await import("../library-store.js");
  const folder = new TestFolder();
  const cache = new Map();
  const published = new Set();
  const ignored = new Set();
  const records = new Map();
  const encoder = new TextEncoder();
  const originals = new Map();
  const save = async (name, bytes) => {
    const id = await sourceID(bytes);
    records.set(id, {id, name, type: "image/png"});
    originals.set(id, bytes);
    return id;
  };
  const library = {call: async route => route === "/api/library"
    ? new Response(JSON.stringify([...records.values()]))
    : new Response(originals.get(route.split("/")[3]))};
  let importCount = 0;
  const importDesign = async (file, id) => {
    assert.equal(await save(file.name, await file.arrayBuffer()), id);
    importCount++;
    return 1;
  };
  const sync = (incoming = true) => syncFolder({handle: folder, library, importDesign, incoming, ignored, cache, published});

  const original = encoder.encode("app original");
  const first = await save("design.png", original);
  folder.put("design.png", "external collision");
  for (let index = 1; index < 10; index++) folder.put(`design-${index}.png`, `external ${index}`);
  folder.put("duplicate.png", "external 1");
  folder.put("unrelated.txt", "ignore this");
  assert.deepEqual(await sync(false), {imported: 0, exported: 1, conflicts: 1, failures: 0, writeFailures: 0});
  assert.equal(await folder.files.get("design.png").text(), "external collision");
  assert.equal(await folder.files.get(`design (${first.slice(0, 12)}).png`).text(), "app original");
  assert.deepEqual(await sync(), {imported: 10, exported: 0, conflicts: 1, failures: 0, writeFailures: 0});
  assert.equal(importCount, 10);
  assert.equal(records.size, 11);
  assert.equal((await sync()).imported, 0, "repeat scanning must be idempotent");

  await folder.removeEntry(`design (${first.slice(0, 12)}).png`);
  assert.equal((await sync()).exported, 0, "external deletion should not remove the design or republish the file");
  assert.ok(records.has(first));
  const removed = await sourceID(encoder.encode("external 1"));
  records.delete(removed);
  ignored.add(removed);
  assert.equal((await sync()).imported, 0, "app deletion does not delete or silently reimport an external original");
  assert.ok(folder.files.has("design-1.png"));
  folder.put("design-1.png", "a replacement with different bytes");
  assert.equal((await sync()).imported, 1, "a replacement with different bytes is a new library design");

  folder.allowed = false;
  await assert.rejects(() => folderPermission(folder), {name: "NotAllowedError"});
  await folderPermission(folder, true);
  await folderPermission(folder);
  const retry = await save("retry.png", encoder.encode("app addition"));
  folder.failWrite = true;
  assert.equal((await sync()).writeFailures, 1);
  assert.equal(published.has(retry), false);
  assert.equal(folder.files.has("retry.png"), false, "interrupted writes leave no empty originals");
  folder.failWrite = false;
  assert.equal((await sync()).exported, 1);
  assert.equal(await folder.files.get("retry.png").text(), "app addition");
  await assert.rejects(() => writeNewFile(folder, "retry.png", "unsafe overwrite"), {name: "InvalidModificationError"});
  assert.equal(await folder.files.get("retry.png").text(), "app addition");
  console.log("PASS: folder opt-in, ten external files, deduplication, conflicts, non-propagating deletion, permission recovery and interrupted writes.");

  const {prepareBackup, readBackup} = await import("../backup.js");
  const {saveVerifiedBackup, rotateBackups} = await import("../automatic-backup.js");
  const destination = new TestFolder();
  const png = fs.readFileSync(path.join(__dirname, "fixtures/high-resolution.png"));
  const id = await sourceID(png);
  const framing = {zoom: 0.8, x: -0.5, y: 3, background: "#112233"};
  const preferences = {size: "58", language: "fr", layouts: {"58": [{assetId: id, ...framing}]}, quantities: {"58": {[id]: 2}}};
  const snapshot = {
    records: [{id, name: "original.png", type: "image/png", sizes: ["58"], framings: {"58": framing}}],
    originals: new Map([[id, new Blob([png], {type: "image/png"})]]),
  };
  const coherentLibrary = {
    snapshot: async () => snapshot,
    call: async () => assert.fail("a browser backup should read originals and metadata from a single snapshot"),
  };
  const prepared = await prepareBackup(coherentLibrary, preferences, [id]);
  assert.equal((await prepareBackup(coherentLibrary, preferences, [id], prepared.signature)).archive, null);
  await assert.rejects(() => prepareBackup(coherentLibrary, preferences, ["missing"]), {code: "libraryMissing"});
  const restore = async file => readBackup(file, async original => {
    assert.equal(await sourceID(await original.arrayBuffer()), id);
    return {preview: new Blob([png]), info: {width: 100, height: 100}};
  });
  const backups = [];
  destination.put("older-manual.badgeproof", "user copy");
  for (let index = 0; index < 6; index++) {
    backups.push(await saveVerifiedBackup(destination, prepared, new Date(1748932200000 + index * 1000)));
  }
  const rotation = await rotateBackups(destination, backups);
  assert.equal(rotation.snapshots.length, 5);
  assert.ok(!destination.files.has(backups[0].name));
  assert.equal(await destination.files.get("older-manual.badgeproof").text(), "user copy");
  const latest = rotation.snapshots.at(-1);
  const recovered = await restore(destination.files.get(latest.name));
  assert.equal(await sourceID(await recovered.records[0].source.arrayBuffer()), id);
  assert.deepEqual(recovered.records[0].framings["58"], framing);
  assert.deepEqual(recovered.preferences.layouts["58"], preferences.layouts["58"]);
  assert.deepEqual(recovered.preferences.quantities["58"], preferences.quantities["58"]);

  destination.failWrite = true;
  await assert.rejects(() => saveVerifiedBackup(destination, prepared), /interrupted/);
  destination.failWrite = false;
  await assert.rejects(() => saveVerifiedBackup(destination, {...prepared, signature: "wrong"}), /verification/);
  assert.equal(destination.files.size, 6, "failed or unverified saves leave old verified and manual backups intact");
  for (const item of rotation.snapshots) assert.ok(await restore(destination.files.get(item.name)));
  console.log("PASS: coherent snapshots, original bytes/framing/fill/sheets/quantities recovery, bounded retention and preservation on write/verification failure.");
})().catch(error => {console.error(error); process.exitCode = 1;});
