export const supportsFolders = () => typeof window.showDirectoryPicker === "function";

export function withFolderLock(task) {
  return navigator.locks ? navigator.locks.request("badge-proof-folders", task) : task();
}

export function chooseFolder(kind) {
  return window.showDirectoryPicker({id: "badge-proof-" + kind, mode: "readwrite"});
}

export async function folderPermission(handle, prompt = false) {
  const options = {mode: "readwrite"};
  const permission = prompt ? await handle.requestPermission(options) : await handle.queryPermission(options);
  if (permission !== "granted") throw Object.assign(new Error("Folder access is paused"), {name: "NotAllowedError"});
}

export function openFolderPreferences() {
  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open("badge-proof-folders", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("preferences");
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Folder settings are unavailable"));
  });
  const run = async (mode, task) => {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("preferences", mode);
      const result = task(transaction.objectStore("preferences"));
      transaction.oncomplete = () => resolve(result.result);
      transaction.onabort = () => reject(transaction.error);
    });
  };
  return {
    get: key => run("readonly", store => store.get(key)),
    put: (key, value) => run("readwrite", store => store.put(value, key)),
  };
}

export async function findFile(directory, name) {
  try {return await directory.getFileHandle(name);} catch (error) {
    if (error.name !== "NotFoundError") throw error;
    return null;
  }
}

export async function writeNewFile(directory, name, data, verify = null) {
  if (await findFile(directory, name)) throw Object.assign(new Error("The file already exists"), {name: "InvalidModificationError"});
  const handle = await directory.getFileHandle(name, {create: true});
  // Creating a handle can return a file that appeared after the first check.
  if ((await handle.getFile()).size) throw Object.assign(new Error("The file already exists"), {name: "InvalidModificationError"});
  let writer, written;
  try {
    writer = await handle.createWritable();
    await writer.write(data);
    await writer.close();
    written = await handle.getFile();
    if (verify) await verify(written);
    return written;
  } catch (error) {
    await writer?.abort().catch(() => {});
    // Clean up this failed save only while the entry is still the file we wrote.
    try {
      const current = await findFile(directory, name);
      if (current && await current.isSameEntry(handle)) {
        const file = await current.getFile();
        if (!file.size || written && file.size === written.size && file.lastModified === written.lastModified) await directory.removeEntry(name);
      }
    } catch {}
    throw error;
  }
}
