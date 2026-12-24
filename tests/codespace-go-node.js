/* เปิด codespace-go-worker.js ใน Node (ไฟล์จริง ทั้งตัวรัน wasm) → run(โปรแกรม Go) · ใช้ใน codespace.spec.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..');
module.exports = () => {
  const box = vm.createContext({ console, performance, crypto: globalThis.crypto, TextEncoder, TextDecoder, WebAssembly, setTimeout, clearTimeout, Uint8Array, DecompressionStream, Response, Error, JSON, Object });
  Object.assign(box, { self: box, globalThis: box, importScripts: (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), box), fetch: async (f) => new Response(fs.readFileSync(path.join(ROOT, f))) });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'codespace-go-worker.js'), 'utf8'), box); return box.goRun;
};
