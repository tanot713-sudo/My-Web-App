/* codespace-ts-worker.js — ตรวจและรันโค้ด TypeScript ของผู้เรียน · รับ {n, level, code} (code = null: แค่โหลดตัวตรวจ) · ตอบกลับพร้อม n เดิม: ส่ง {ready: true} เมื่อเริ่มตรวจ (หน้าเว็บเริ่มจับเวลา) แล้วส่งผลของ inspect */
'use strict';
importScripts('codespace-core.js', 'codespace-ts.js', 'vendor/typescript/typescript.min.js');
var lib = fetch('vendor/typescript/lib.d.ts').then(function (r) { if (!r.ok) throw new Error('lib'); return r.text(); });
self.onmessage = async function (e) {
  var lv = CodeSpaceTs.level(e.data.level), text; try { text = await lib; } catch (x) { self.postMessage({ n: e.data.n, error: { why: 'tload' } }); return; }
  self.postMessage({ n: e.data.n, ready: true }); self.postMessage(Object.assign({ n: e.data.n }, CodeSpaceTs.inspect(ts, text, lv, e.data.code == null ? lv.solution : e.data.code, lv.crates.concat(lv.more))));
};
