/* codespace-go-worker.js — รัน Go ของผู้เรียนด้วย vendor/gorun (WebAssembly, ไม่ใช้เน็ตหลังโหลด) · รับ {n, src} (src = null: แค่โหลด) → {n, ready} แล้ว {n, out, kind, msg, line} · กฎ: docs/rules/codespace.md */
'use strict';
importScripts('vendor/gorun/wasm_exec.js');
var mod = fetch('vendor/gorun/gorun.wasm.gz').then(function (r) { if (!r.ok) throw new Error('load'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'Content-Type': 'application/wasm' } }).arrayBuffer(); }).then(function (b) { return WebAssembly.compile(b); });
mod.catch(function () {});
self.goRun = async function (src) { // โปรแกรมใหม่ทุกครั้ง · ทุก goroutine รอกันหมดและไม่มีนาฬิกาปลุก = deadlock
  var go = new Go(), res = null, over = false, out = '', err = '', dec = new TextDecoder(); self.goSrc = src; self.goOut = function (s) { out += s; }; self.goDone = function (s) { res = JSON.parse(s); };
  self.fs.writeSync = function (fd, b) { err += dec.decode(b); return b.length; }; // goroutine ที่พังล้มทั้งโปรแกรม ข้อความอยู่ใน stderr go.exit = function () {};
  var i = await WebAssembly.instantiate(await mod, go.importObject);
  go.run(i).then(function () { over = true; }, function () { over = true; });
  for (var idle = 0; !res && !over && idle < 5;) { await new Promise(function (ok) { setTimeout(ok, 10); }); idle = go._scheduledTimeouts.size ? 0 : idle + 1; }
  return Object.assign({ out: out }, res || (over ? { kind: 'panic', msg: (/^panic: (.*)/m.exec(err) || ['', ''])[1] } : { kind: 'dead' }));
};
self.onmessage = async function (e) {
  var n = e.data.n; try { await mod; } catch (x) { self.postMessage({ n: n, kind: 'load' }); return; }
  self.postMessage({ n: n, ready: true }); if (e.data.src != null) self.postMessage(Object.assign({ n: n }, await self.goRun(e.data.src)));
};
