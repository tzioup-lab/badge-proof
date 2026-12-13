import {sourceID} from "./library-store.js";
import {findFile, writeNewFile} from "./folder-access.js";

const allowedName = /\.(pdf|png|jpe?g|webp)$/i;
const maxFile = 64 * 1024 * 1024;
const extensions = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "application/pdf": ".pdf"};
const nameKey = name => name.normalize("NFC").toLowerCase();

export const isFolderDesign = file => allowedName.test(file.name);

function portableName(record) {
  const cleaned = record.name.replace(allowedName, "").replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").trim().replace(/\.+$/, "");
  const base = [...(cleaned || "design")].slice(0, 48).join("");
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base) ? "_" + base : base;
}

async function inspectFolder(handle, cache) {
  const files = [];
  const names = new Set();
  const currentNames = new Set();
  let failures = 0;
  for await (const entry of handle.values()) {
    names.add(nameKey(entry.name));
    if (entry.kind !== "file" || !isFolderDesign(entry)) continue;
    currentNames.add(entry.name);
    try {
      const file = await entry.getFile();
      if (!file.size || file.size > maxFile) {failures++; continue;}
      const previous = cache.get(file.name);
      const id = previous && previous.size === file.size && previous.modified === file.lastModified
        ? previous.id : await sourceID(await file.arrayBuffer());
      cache.set(file.name, {size: file.size, modified: file.lastModified, id});
      files.push({file, id});
    } catch (error) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") throw error;
      failures++;
    }
  }
  for (const name of cache.keys()) if (!currentNames.has(name)) cache.delete(name);
  return {files, names, failures};
}

async function exportOriginal(directory, library, record, names) {
  const base = portableName(record);
  const extension = extensions[record.type];
  const originalName = base + extension;
  let name = originalName;
  if (names.has(nameKey(name)) || await findFile(directory, name)) {
    name = `${base} (${record.id.slice(0, 12)})${extension}`;
    while (names.has(nameKey(name)) || await findFile(directory, name)) {
      name = `${base} (${record.id.slice(0, 12)}-${crypto.randomUUID().slice(0, 8)})${extension}`;
    }
  }
  const original = await library.call("/api/library/" + record.id + "/source");
  if (!original.ok) throw new Error("An original is unavailable");
  const data = await original.blob();
  await writeNewFile(directory, name, data, async file => {
    if (file.size !== data.size || await sourceID(await file.arrayBuffer()) !== record.id) throw new Error("The saved original failed verification");
  });
  names.add(nameKey(name));
  return name !== originalName;
}

export async function syncFolder({handle, library, importDesign, incoming, ignored, published, cache}) {
  const response = await library.call("/api/library");
  if (!response.ok) throw new Error("The library is unavailable");
  const records = await response.json();
  const {files, names, failures} = await inspectFolder(handle, cache);
  const onDisk = new Set(files.map(item => item.id));
  const inLibrary = new Set(records.flatMap(record => [record.id, record.folderSourceId].filter(Boolean)));
  const libraryNames = new Map(records.map(record => [nameKey(record.name), record.folderSourceId || record.id]));
  const summary = {imported: 0, exported: 0, conflicts: 0, failures, writeFailures: 0};

  for (const record of records) {
    if (published.has(record.id) || published.has(record.folderSourceId)) continue;
    if (onDisk.has(record.id) || onDisk.has(record.folderSourceId)) {
      published.add(record.id);
      continue;
    }
    try {
      if (await exportOriginal(handle, library, record, names)) summary.conflicts++;
      published.add(record.id);
      summary.exported++;
    } catch (error) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") throw error;
      summary.writeFailures++;
    }
  }
  if (!incoming) return summary;
  for (const {file, id} of files) {
    if (inLibrary.has(id) || ignored.has(id)) continue;
    try {
      summary.imported += await importDesign(file, id);
      const name = nameKey(file.name);
      if (libraryNames.has(name) && libraryNames.get(name) !== id) summary.conflicts++;
      libraryNames.set(name, id);
      inLibrary.add(id);
      published.add(id);
    } catch {
      summary.failures++;
    }
  }
  return summary;
}
