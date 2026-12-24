/* codespace-py-worker.js — รันโค้ด Python ของผู้เรียนกับแผนที่เดียว (Worker ตัวเดียวใช้ต่อกันหลายแผนที่ เพราะโหลด Pyodide ครั้งแรกนาน)
   ตัวโหลด Pyodide + แถบความคืบหน้ามาจาก py-runner-worker.js (ตัวเดียวกับ coding.html)
   รับ {type:'init'} | {job, level, map, code} | {job, runs: [{code, files}]} (ห้องเสบียง: อ่านเขียนไฟล์จริงใน /tmp/bolt → {job, runs: [{out, saved, error}]}) · ส่ง progress / ready / loadError (ของ py-runner-worker) | {job, result, error: {kind, msg, line} | null} */
'use strict';
importScripts('codespace-core.js', 'codespace-py.js', 'py-runner-worker.js');
var RUN = [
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
  '_go(_code, {"robot": Robot()})'
], GO = [
  'import sys',
  'def _go(code, env):',
  '    try:',
  '        exec(compile(code, "bolt.py", "exec"), {**env, "__name__": "__main__"})',
  '    except SyntaxError as e:',
  '        return [type(e).__name__, str(e.msg), e.lineno or 0]',
  '    except BaseException as e:',
  '        t, n = e.__traceback__, 0',
  '        while t:',
  '            if t.tb_frame.f_code.co_filename == "bolt.py": n = t.tb_lineno',
  '            t = t.tb_next',
  '        return [type(e).__name__, str(e), n]'
], DISK = [
  'import importlib, io, os, shutil',
  'if "/tmp/bolt" not in sys.path: sys.path.append("/tmp/bolt")', // ชุด AI: import brain จากไฟล์ของด่าน
  'def _run(code, files):',
  '    os.chdir("/"); shutil.rmtree("/tmp/bolt", ignore_errors=True); os.makedirs("/tmp/bolt"); os.chdir("/tmp/bolt")',
  '    for k, v in files.items():',
  '        with open(k, "w") as f: f.write(v)',
  '    [sys.modules.pop(m) for m, v in list(sys.modules.items()) if str(getattr(v, "__file__", "") or "").startswith("/tmp/bolt")]; importlib.invalidate_caches()',
  '    keep, sys.stdout = sys.stdout, io.StringIO()',
  '    try: err = _go(code, {})',
  '    finally: out, sys.stdout = sys.stdout.getvalue(), keep',
  '    import gc; gc.collect()', // ไฟล์ที่เปิดแล้วไม่ปิดยังไม่ถูกเขียนลงดิสก์
  '    saved = {}',
  '    for k in os.listdir("."):',
  '        if os.path.isfile(k):',
  '            with open(k, errors="replace") as f: v = f.read()',
  '            if files.get(k) != v: saved[k] = v',
  '    return {"out": out, "saved": saved, "error": err and {"kind": err[0], "msg": err[1], "line": err[2]}}',
  'import json',
  'json.dumps([_run(r["code"], r["files"]) for r in json.loads(_runs)])'
];
self.onmessage = function (e) {
  var m = e.data;
  if (m.type === 'init') { start(); return; }
  start().then(function () {
    if (!py) return;
    if (m.runs) { var d = py.globals.get('dict')(); d.set('_runs', JSON.stringify(m.runs)); var done = py.runPython(GO.concat(DISK).join('\n'), { globals: d }); d.destroy(); self.postMessage({ job: m.job, runs: JSON.parse(done) }); return; }
    var line = 0, bot = CodeSpace.makeRobot(CodeSpace.maps(CodeSpacePy.level(m.level))[m.map], function () { return line; }), g = py.globals.get('dict')(), err;
    var names = py.toPy(Object.keys(bot.api).map(function (k) { return [k.replace(/[A-Z]/g, function (c) { return '_' + c.toLowerCase(); }), k]; })); // turnRight → turn_right
    g.set('_api', bot.api); g.set('_names', names); g.set('_at', function (n) { line = n; }); g.set('_code', String(m.code));
    try { var r = py.runPython(GO.concat(RUN).join('\n'), { globals: g }); if (r) { err = r.toJs(); r.destroy(); } } catch (x) { err = ['Error', String(x && x.message || x), 0]; }
    names.destroy(); g.destroy(); var out = bot.result();
    self.postMessage({ job: m.job, result: out, error: err && !out.end ? { kind: err[0], msg: err[1], line: err[2] } : null });
  });
};
