const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname;
    if (name === '/') {res.end('<!doctype html><title>Storage recovery regression</title>'); return;}
    const file = path.join(root, name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {res.writeHead(404); res.end(); return;}
    res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true, executablePath:process.env.BADGE_PROOF_EXECUTABLE, channel:process.env.BADGE_PROOF_BROWSER || undefined});
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port);
    const result = await page.evaluate(async () => {
      const handles = [];
      const open = indexedDB.open.bind(indexedDB);
      indexedDB.open = (...args) => {
        const request = open(...args);
        request.addEventListener('success', () => handles.push(request.result));
        return request;
      };
      const {openLibrary} = await import('/library-store.js');
      const library = await openLibrary();
      const bytes = Uint8Array.from([137,80,78,71,13,10,26,10]);
      const record = await (await library.call('/api/library', {method:'POST', body:bytes,
        headers:{'X-File-Name':'recovery.png'}, initial:{width:1,height:1,preview:new Blob([bytes])}})).json();
      const read = async () => Array.from(new Uint8Array(await (await library.call('/api/library/' + record.id + '/source')).arrayBuffer()));
      handles.at(-1).close();
      const afterClose = await read();
      // Repeated closures must use a fresh connection, without changing bytes.
      handles.at(-1).close();
      const afterSecondClose = await read();
      await library.call('/api/library/' + record.id, {method:'PATCH', body:JSON.stringify({framing:{size:'58',zoom:1.24690594,x:0,y:0}})});
      const saved = await (await library.call('/api/library')).json();
      handles.at(-1).close();
      await new Promise((resolve,reject) => {const request=indexedDB.deleteDatabase('badge-proof-library'); request.onsuccess=resolve; request.onerror=()=>reject(request.error);});
      let deletionError;
      try {await read();} catch (error) {deletionError=error.code;}
      const {makeBackup} = await import('/backup.js');
      let backupError;
      try {await makeBackup({call:async()=>new Response('[]')}, {layouts:{'58':[{assetId:record.id}]}});} catch (error) {backupError=error.code;}
      await library.restore([{...record,source:new Blob([bytes]),preview:new Blob([bytes])}]);
      const afterRestore=await read();
      return {afterClose, afterSecondClose, expected:Array.from(bytes), framing:saved[0].framings['58'],deletionError,backupError,afterRestore};
    });
    assert.deepEqual(result.afterClose, result.expected);
    assert.deepEqual(result.afterSecondClose, result.expected);
    assert.equal(result.framing.zoom, 1.24690594);
    assert.equal(result.deletionError, 'libraryMissing');
    assert.equal(result.backupError, 'libraryMissing');
    assert.deepEqual(result.afterRestore, result.expected);
    console.log('PASS: closed library connections reopen; source bytes and framing survive repeated closures; deleted library is detected and incomplete backup rejected.');
  } finally {await browser?.close(); await new Promise(resolve => server.close(resolve));}
})().catch(error => {console.error(error); process.exitCode = 1;});
