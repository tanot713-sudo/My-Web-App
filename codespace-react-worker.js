/* codespace-react-worker.js — รัน React ตัวจริงใน Worker บน DOM จำลอง (codespace-react-dom.js) · รับ {n, level, code} (ตรวจ) | {n, live: 'want'|'got', level, code} (เปิดจอที่กดได้) | {n, tap: 'want'|'got', i, type, value} · ตอบกลับพร้อม n เดิม */
'use strict';
importScripts('vendor/typescript/typescript.min.js', 'codespace-core.js', 'codespace-react-dom.js', 'codespace-react.js');
var open = CodeSpaceReactDom.make(self), rooms = {};
importScripts('vendor/react/react.production.min.js', 'vendor/react/react-dom.production.min.js');
self.onmessage = function (e) {
  var m = e.data, K = CodeSpaceReact, r;
  self.postMessage({ n: m.n, ready: true });
  if (m.tap) { r = rooms[m.tap]; if (r) r.act(m.i, m.type, m.value); self.postMessage({ n: m.n, kids: r && !r.error ? r.look() : null }); return; }
  if (m.live) { if (rooms[m.live]) rooms[m.live].close(); r = rooms[m.live] = K.room(self, open, m.code); self.postMessage({ n: m.n, kids: r.error ? null : r.look() }); return; }
  self.postMessage(Object.assign({ n: m.n }, K.judge(self, open, K.level(m.level), m.code)));
};
