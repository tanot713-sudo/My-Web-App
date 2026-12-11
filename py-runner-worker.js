/* ══════════════════════════════════════════════════════════════════
   Tanot — py-runner-worker.js
   รันโค้ด Python ของผู้เรียนด้วย Pyodide (v0.26.4 จาก jsDelivr — รุ่นเดียวกับ run.html) ใน Web Worker แยก
   ทำไมใน Worker: โค้ดผู้เรียนมีลูปไม่รู้จบได้ — หน้าเว็บตั้ง timeout แล้ว worker.terminate() ฆ่าได้จริง (เหตุผลเดียวกับ code-runner-worker.js)
   ข้อความหน้า → worker: {type:'init'} | {type:'run', jobId, code}
   worker → หน้า: {type:'progress', loaded, total} (ไบต์ที่ดึงแล้ว ระหว่างโหลดครั้งแรก — total เป็นค่าประมาณ) · {type:'ready'} ·
                  {type:'loadError', message} · {type:'result', jobId, success, stdout, stderr}
   แต่ละรอบรันใน namespace ใหม่ (ตัวแปรไม่ค้างข้ามรอบ) · input() ได้ EOF (ไม่มีช่องกรอก)
   ══════════════════════════════════════════════════════════════════ */
'use strict';
var PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
/* ไฟล์ที่ต้องดึงตอนเริ่ม + ขนาดโดยประมาณ (ไบต์หลังแตกบีบอัด) ไว้โชว์แถบ MB — ไม่ใช่ตัวเลขแม่นยำ */
var FILES = [['pyodide.asm.wasm', 9000000], ['python_stdlib.zip', 2300000], ['pyodide.asm.js', 150000]];
var TOTAL = FILES.reduce(function (a, f) { return a + f[1]; }, 0);
var py = null, starting = null, outBuf = [], errBuf = [];

function prefetch() {
  var loaded = 0, last = 0;
  function bump(n) { loaded += n; var now = Date.now(); if (now - last > 120) { last = now; self.postMessage({ type: 'progress', loaded: Math.min(loaded, TOTAL - 1), total: TOTAL }); } }
  /* อ่านทีละส่วนเพื่อนับไบต์ — ผลคือไฟล์เข้าแคช HTTP ของเบราว์เซอร์ แล้ว loadPyodide ดึงซ้ำจากแคชทันที */
  return FILES.reduce(function (p, f) {
    return p.then(function () {
      return fetch(PYODIDE + f[0]).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (b) { bump(b.byteLength); });
        var rd = r.body.getReader();
        return (function pump() { return rd.read().then(function (x) { if (x.done) return; bump(x.value.length); return pump(); }); })();
      });
    });
  }, Promise.resolve());
}

function start() {
  if (starting) return starting;
  starting = prefetch().then(function () {
    importScripts(PYODIDE + 'pyodide.js');
    return self.loadPyodide({ indexURL: PYODIDE });
  }).then(function (p) {
    py = p;
    py.setStdout({ batched: function (s) { outBuf.push(s); } });
    py.setStderr({ batched: function (s) { errBuf.push(s); } });
    py.setStdin({ stdin: function () { return null; } });
    self.postMessage({ type: 'ready' });
  }).catch(function (e) {
    starting = null;
    self.postMessage({ type: 'loadError', message: String(e && e.message || e) });
  });
  return starting;
}

self.onmessage = function (e) {
  var m = e.data || {};
  if (m.type === 'init') { start(); return; }
  if (m.type !== 'run') return;
  start().then(function () {
    if (!py) return;
    outBuf = []; errBuf = [];
    var g = py.globals.get('dict')();
    return py.runPythonAsync(String(m.code || ''), { globals: g }).then(function () {
      g.destroy();
      self.postMessage({ type: 'result', jobId: m.jobId, success: true, stdout: outBuf.join('\n'), stderr: errBuf.join('\n') });
    }, function (err) {
      try { g.destroy(); } catch (x) {}
      self.postMessage({ type: 'result', jobId: m.jobId, success: false, stdout: outBuf.join('\n'), stderr: errBuf.join('\n') + '\n' + String(err && err.message || err) });
    });
  });
};
