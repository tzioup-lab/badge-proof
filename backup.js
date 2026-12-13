import {base64Bytes, sourceID, sourceType, validateFramings} from "./library-store.js";
import {writeArchive, readArchive} from "./archive.js";

const invalid = () => Object.assign(new Error("invalidBackup"), {code: "invalidBackup"});
export async function makeBackup(library, preferences, expectedIds = []) {
  return (await prepareBackup(library, preferences, expectedIds)).archive;
}

export async function prepareBackup(library, preferences, expectedIds, previous = null) {
  let records, originals;
  if (library.snapshot) {
    ({records, originals} = await library.snapshot());
  } else {
    const response = await library.call("/api/library");
    if (!response.ok) throw invalid();
    records = await response.json();
  }
  const savedIds = new Set(records.map(record => record.id));
  const placedIds = Object.values(preferences.layouts || {}).flat().filter(Boolean).map(item => item.assetId);
  if ([...expectedIds, ...placedIds].some(id => !savedIds.has(id))) throw Object.assign(new Error("libraryMissing"), {code:"libraryMissing"});
  if (originals && records.some(record => !originals.has(record.id))) throw Object.assign(new Error("libraryMissing"), {code:"libraryMissing"});
  const designs = records.map(record => ({id: record.id, name: record.name, type: record.type,
    sizes: record.sizes || [], framings: record.framings || {}}));
  const signature = await sourceID(new TextEncoder().encode(JSON.stringify({designs, preferences})));
  if (signature === previous) return {signature, archive: null};
  const entries = [];
  for (const record of records) {
    let blob;
    if (originals) blob = originals.get(record.id);
    else {
      const original = await library.call("/api/library/" + record.id + "/source");
      if (original.ok) blob = await original.blob();
    }
    if (!blob) throw invalid();
    entries.push({name: "originals/" + record.id, blob});
  }
  const description = new Blob([JSON.stringify({format: "badge-proof-backup", version: 2,
    created: new Date().toISOString(), designs, preferences})], {type: "application/json"});
  if (designs.length > 10000 || description.size > 10 * 1024 * 1024) throw Object.assign(new Error("backupTooLarge"), {code: "backupTooLarge"});
  entries.unshift({name: "badge-proof.json", blob: description});
  return {signature, archive: await writeArchive(entries)};
}

export function cleanPreferences(preferences, ids) {
  if (!preferences || !["25", "32", "58"].includes(preferences.size) || !["fr", "en"].includes(preferences.language)) throw invalid();
  const layouts = {};
  const quantities = {};
  for (const size of ["25", "32", "58"]) {
    const layout = preferences.layouts?.[size] || [];
    if (!Array.isArray(layout) || layout.length > 100000) throw invalid();
    layouts[size] = layout.map(item => {
      if (item === null) return null;
      if (!item || !ids.has(item.assetId)) throw invalid();
      const crop = validateFramings({[size]: item})[size];
      return {assetId: item.assetId, ...crop};
    });
    quantities[size] = {};
    for (const [id, count] of Object.entries(preferences.quantities?.[size] || {})) {
      if (!ids.has(id) || !Number.isInteger(count) || count < 0 || count > 999) throw invalid();
      quantities[size][id] = count;
    }
  }
  return {size: preferences.size, language: preferences.language, layouts, quantities};
}

export async function readBackup(file, inspect) {
  if (!file.size) throw invalid();
  let backup;
  let archive;
  try {
    if (new Uint8Array(await file.slice(0, 2).arrayBuffer()).every((value, index) => value === [80, 75][index])) {
      archive = await readArchive(file);
      backup = JSON.parse(new TextDecoder().decode((await archive.read("badge-proof.json")).bytes));
    } else {
      if (file.size > 512 * 1024 * 1024) throw invalid();
      backup = JSON.parse(await file.text());
    }
  } catch {throw invalid();}
  if (backup.format !== "badge-proof-backup" || backup.version !== (archive ? 2 : 1) || !Array.isArray(backup.designs) || backup.designs.length > 10000 ||
      archive && archive.count !== backup.designs.length + 1) throw invalid();
  const records = [];
  const ids = new Set();
  for (const entry of backup.designs) {
    const original = archive ? await archive.read("originals/" + entry.id) : {bytes: base64Bytes(entry.original)};
    const bytes = original.bytes;
    if (!bytes.length || bytes.length > 64 * 1024 * 1024 || await sourceID(bytes) !== entry.id || ids.has(entry.id)) throw invalid();
    const type = sourceType(bytes);
    if (type !== entry.type || typeof entry.name !== "string" || !entry.name.length || entry.name.length > 240 ||
        !Array.isArray(entry.sizes) || entry.sizes.some(size => !["25", "32", "58"].includes(size))) throw invalid();
    ids.add(entry.id);
    // Reinspect the original; cached resolution claims from an imported file
    // are not trusted. Thumbnails are rebuilt rather than included in backups.
    const framings = validateFramings(entry.framings);
    if (inspect) {
      const {info, preview} = await inspect(new File([bytes], entry.name, {type}));
      records.push({id: entry.id, name: entry.name, type, size: bytes.length, sizes: entry.sizes, framings, info, preview,
        source: original.blob ? original.blob.slice(0, original.blob.size, type) : new Blob([bytes], {type})});
    }
  }
  const preferences = cleanPreferences(backup.preferences, ids);
  if (inspect) return {records, preferences};
  return {signature: await sourceID(new TextEncoder().encode(JSON.stringify({designs: backup.designs, preferences: backup.preferences})))};
}
