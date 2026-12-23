/* codespace-py-worker.js — รันโค้ด Python ของผู้เรียนกับแผนที่เดียว (Worker ตัวเดียวใช้ต่อกันหลายแผนที่ เพราะโหลด Pyodide ครั้งแรกนาน)
   ตัวโหลด Pyodide + แถบความคืบหน้ามาจาก py-runner-worker.js (ตัวเดียวกับ coding.html)
   รับ {type:'init'} | {job, level, map, code} · ส่ง progress / ready / loadError (ของ py-runner-worker) | {job, result, error: {kind, msg, line} | null} */
'use strict';
importScripts('codespace-core.js', 'codespace-py.js', 'py-runner-worker.js');
var RUN = [
  'import sys',
  'from pyodide.ffi import to_js, JsProxy',
  'def _line():',
  '    f, n = sys._getframe(), 0',
  '    while f:',
  '        if f.f_code.co_filename == "bolt.py": n = f.f_lineno', // เฟรมนอกสุดของโค้ดผู้เรียน (เหมือนชุด JavaScript)
  '        f = f.f_back',
  '    return n',
  'class Robot:',
  '    pass',
  'def _add(name, fn):',
  '    def call(self, *a):',
  '        _at(_line())',
  '        v = fn(*[to_js(x) for x in a])',
  '        return v.to_py() if isinstance(v, JsProxy) else v',
  '    setattr(Robot, name, call)',
  'for _n in _names: _add(_n[0], getattr(_api, _n[1]))',
  'def _go(code):',
  '    try:',
  '        exec(compile(code, "bolt.py", "exec"), {"robot": Robot(), "__name__": "__main__"})',
  '    except SyntaxError as e:',
  '        return [type(e).__name__, str(e.msg), e.lineno or 0]',
  '    except BaseException as e:',
  '        t, n = e.__traceback__, 0',
  '        while t:',
  '            if t.tb_frame.f_code.co_filename == "bolt.py": n = t.tb_lineno',
  '            t = t.tb_next',
  '        return [type(e).__name__, str(e), n]',
  '_go(_code)'
].join('\n');
self.onmessage = function (e) {
  var m = e.data;
  if (m.type === 'init') { start(); return; }
  start().then(function () {
    if (!py) return;
    var line = 0, bot = CodeSpace.makeRobot(CodeSpace.maps(CodeSpacePy.level(m.level))[m.map], function () { return line; }), g = py.globals.get('dict')(), err;
    var names = py.toPy(Object.keys(bot.api).map(function (k) { return [k.replace(/[A-Z]/g, function (c) { return '_' + c.toLowerCase(); }), k]; })); // turnRight → turn_right
    g.set('_api', bot.api); g.set('_names', names); g.set('_at', function (n) { line = n; }); g.set('_code', String(m.code));
    try { var r = py.runPython(RUN, { globals: g }); if (r) { err = r.toJs(); r.destroy(); } } catch (x) { err = ['Error', String(x && x.message || x), 0]; }
    names.destroy(); g.destroy(); var out = bot.result();
    self.postMessage({ job: m.job, result: out, error: err && !out.end ? { kind: err[0], msg: err[1], line: err[2] } : null });
  });
};
