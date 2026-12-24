/* codespace-qa.js — ชุดเทสต์ของเกม Homeward: จับบั๊ก (assert, ขอบ, กลุ่ม, raises, ตาราง) และเทสต์ทั้งยาน (fixture, Mock, API, หน้าเว็บ, รายงานบั๊ก) · กฎ: docs/rules/codespace.md
   ผู้เล่นเขียนเทสต์ ตัวตรวจเอาไปรันกับโปรแกรมที่ถูก 1 รุ่น แล้วกับรุ่นที่มีบั๊กทีละรุ่น: ต้องผ่านรุ่นที่ถูก และล้มกับทุกรุ่นที่มีบั๊ก (ตัวสุดท้าย = บั๊กซ่อน ได้ดาว 2)
   pytest กับ playwright เป็นตัวจำลองไฟล์เดียว ชื่อคำสั่งและผลตรงกับตัวจริง · judge/explain ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-py.js'), require('./codespace-pyd.js'));
  else root.CodeSpaceQa = factory(root, root.CodeSpacePy, root.CodeSpacePyd);
})(typeof self !== 'undefined' ? self : this, function (root, P, D) {
  'use strict';
  var PYTEST = [
    'import ast, inspect, json, sys',
    'class Failed(Exception): pass',
    'class _Raises:',
    '    def __init__(self, kind): self.kind = kind',
    '    def __enter__(self): return self',
    '    def __exit__(self, kind, e, tb):',
    '        self.value = e',
    '        if kind is None: raise Failed(f"DID NOT RAISE {self.kind}")',
    '        return issubclass(kind, self.kind)',
    'def raises(kind): return _Raises(kind)',
    'def fixture(fn=None, scope="function"):',
    '    def wrap(f):',
    '        f._fix = scope',
    '        return f',
    '    return wrap(fn) if callable(fn) else wrap',
    'class mark:',
    '    @staticmethod',
    '    def parametrize(names, rows):',
    '        keys = [n.strip() for n in names.split(",")] if isinstance(names, str) else list(names)',
    '        def wrap(f):',
    '            f._rows = [dict(zip(keys, r if len(keys) > 1 else [r])) for r in rows]',
    '            return f',
    '        return wrap',
    'def _why(e, src):',
    '    t, hit = e.__traceback__, None',
    '    while t:',
    '        if t.tb_frame.f_code.co_filename == "bolt.py": hit = t',
    '        t = t.tb_next',
    '    line, msg = hit.tb_lineno if hit else 0, str(e)',
    '    if isinstance(e, AssertionError) and hit and not msg:',
    '        for n in ast.walk(ast.parse(src)):',
    '            if isinstance(n, ast.Assert) and n.lineno <= line <= n.end_lineno:',
    '                see = lambda x: repr(eval(compile(ast.Expression(x), "see", "eval"), hit.tb_frame.f_globals, hit.tb_frame.f_locals))',
    '                try: msg = f"{see(n.test.left)} != {see(n.test.comparators[0])}" if isinstance(n.test, ast.Compare) and isinstance(n.test.ops[0], ast.Eq) else ast.unparse(n.test)',
    '                except Exception: msg = ast.unparse(n.test)',
    '    return {"kind": type(e).__name__, "msg": msg, "line": line}',
    'def _main():',
    '    with open("test_ship.py") as f: src = f.read()',
    '    env = {"__name__": "test_ship"}',
    '    exec(compile(src, "bolt.py", "exec"), env)',
    '    fixes = {k: v for k, v in env.items() if hasattr(v, "_fix")}',
    '    if "playwright.sync_api" in sys.modules: fixes["page"] = sys.modules["playwright.sync_api"]._page',
    '    kept, done = {}, []',
    '    def need(name, here):',
    '        if name in here: return here[name]',
    '        if name in kept: return kept[name]',
    '        if name not in fixes: raise LookupError(f"fixture \'{name}\' not found")',
    '        f = fixes[name]',
    '        v = f(**{k: need(k, here) for k in inspect.signature(f).parameters})',
    '        if inspect.isgenerator(v): v = next(v)',
    '        (here if f._fix == "function" else kept)[name] = v',
    '        return v',
    '    for name, f in list(env.items()):',
    '        if not name.startswith("test") or not callable(f): continue',
    '        for row in getattr(f, "_rows", [{}]):',
    '            here, bad = dict(row), None',
    '            try: f(**{k: need(k, here) for k in inspect.signature(f).parameters})',
    '            except Exception as e: bad = _why(e, src)',
    '            done.append({"name": name, "bad": bad})',
    '    with open("pytest.json", "w") as f: json.dump(done, f)'
  ].join('\n') + '\n';
  /* หน้าเว็บจำลอง: site.py บอกช่องกรอกกับปุ่ม · expect รอได้ 5 วินาที is_visible ดูทันที เหมือนตัวจริง */
  var WRIGHT = [
    'import sys, time',
    '__path__ = []',
    'sys.modules["playwright.sync_api"] = sys.modules[__name__]',
    'import site_page',
    'class TimeoutError(Exception): pass',
    'class Page:',
    '    def __init__(self): self.skip, self.form, self.says = 0, None, []',
    '    def goto(self, url): self.form, self.says = {k: "" for k in site_page.FIELDS}, []',
    '    def now(self): return time.monotonic() + self.skip',
    '    def show(self, text, after=0): self.says.append((self.now() + after, text))',
    '    def wait_for_timeout(self, ms): self.skip += ms / 1000',
    '    def get_by_label(self, name): return Locator(self, "label", name)',
    '    def get_by_role(self, role, name=""): return Locator(self, role, name)',
    '    def get_by_text(self, text): return Locator(self, "text", text)',
    'class Locator:',
    '    def __init__(self, page, by, name): self.page, self.by, self.name = page, by, name',
    '    def _find(self):',
    '        p, n = self.page, self.name.lower()',
    '        if p.form is None: return None',
    '        if self.by == "text": return next((t for at, t in p.says if at <= p.now() and n in t.lower()), None)',
    '        return next((k for k in (site_page.FIELDS if self.by in ("label", "textbox") else site_page.buttons(p) if self.by == "button" else []) if n in k.lower()), None)',
    '    def _need(self, what):',
    '        k = self._find()',
    '        if k is None: raise TimeoutError(f"Locator.{what}: Timeout 30000ms exceeded. waiting for {self.name}")',
    '        return k',
    '    def fill(self, text): self.page.form[self._need("fill")] = text',
    '    def click(self): site_page.buttons(self.page)[self._need("click")]()',
    '    def is_visible(self): return self._find() is not None',
    'class expect:',
    '    def __init__(self, it): self.it = it',
    '    def _wait(self, want):',
    '        p = self.it.page',
    '        for i in range(51):',
    '            if self.it.is_visible() == want: return',
    '            p.skip += .1',
    '        raise AssertionError(f"Locator expected to {\'be visible\' if want else \'be hidden\'}: {self.it.name}")',
    '    def to_be_visible(self): self._wait(True)',
    '    def to_be_hidden(self): self._wait(False)',
    'def _page(): return Page()',
    '_page._fix = "function"'
  ].join('\n') + '\n';

  var FUEL = 'def add_fuel(tank, n):\n    return min(tank + n, 100)\n', CARGO = 'class Cargo:\n    def __init__(self, items):\n        self.items = list(items)\n    def add(self, name):\n        self.items.append(name)\n    def drop(self, name):\n        self.items.remove(name)\n    def count(self):\n        return len(self.items)\n';
  var API = 'class Reply:\n    def __init__(self, status_code, data):\n        self.status_code = status_code\n        self.data = data\n    def json(self):\n        return self.data\nclass Client:\n    def get(self, url):\n        if url == "/crew/1":\n            return Reply(200, {"id": 1, "name": "Mia"})\n        return Reply(404, {"detail": "Not Found"})\nclient = Client()\n';
  var PRICE = 'def price(n):\n    total = n * 10\n    if total >= 30:\n        return total\n    return total + 5\n';
  /* [id, {ไฟล์: โปรแกรมที่ถูก}, [[หา, แทนด้วย] ต่อบั๊ก · ตัวสุดท้าย = บั๊กซ่อน], โค้ดตั้งต้น (¦ = เคอร์เซอร์, ¦…¦ = เลือกไว้), เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว, หน้าจอถ้าไม่ใช่โค้ดของโปรแกรม] */
  var LEVELS = [
    ['z1', { 'ship.py': 'def add_fuel(tank, n):\n    return tank + n\n' }, [['tank + n', 'tank'], ['tank + n', 'tank + n + 1']], 'from ship import add_fuel\n\ndef test_add():\n    ¦', 'from ship import add_fuel\n\ndef test_add():\n    assert add_fuel(20, 10) == 30', ['assert |', 'add_fuel(20, 10)', ' == 30', ' == 20'], 'assert', 1],
    ['z2', { 'ship.py': FUEL }, [['min(tank + n, 100)', 'tank + n'], ['100', '99']], 'from ship import add_fuel\n\ndef test_add():\n    assert add_fuel(20, 10) == 30\n\n¦', 'from ship import add_fuel\n\ndef test_add():\n    assert add_fuel(20, 10) == 30\n\ndef test_full():\n    assert add_fuel(95, 10) == 100', ['def test_full():\n    |', 'assert |', 'add_fuel(95, 10)', ' == 100', ' == 105'], 'def test_', 1],
    ['z3', { 'ship.py': 'def can_open(pressure):\n    return pressure >= 50\n' }, [['>= 50', '> 50'], ['>= 50', '>= 49'], ['>= 50', '== 50']], 'from ship import can_open\n\ndef test_door():\n    assert can_open(80)\n    assert not can_open(10)\n    ¦', 'from ship import can_open\n\ndef test_door():\n    assert can_open(80)\n    assert not can_open(10)\n    assert can_open(50)\n    assert not can_open(49)', ['assert |', 'assert not |', 'can_open(50)', 'can_open(49)'], '50 / 49', 2],
    ['z4', { 'ship.py': 'def fare(age):\n    if age < 12:\n        return 0\n    if age < 60:\n        return 10\n    return 5\n' }, [['return 0', 'return 10'], ['return 5', 'return 10'], ['< 12', '<= 12']], 'from ship import fare\n\ndef test_fare():\n    assert fare(30) == 10\n    ¦', 'from ship import fare\n\ndef test_fare():\n    assert fare(30) == 10\n    assert fare(5) == 0\n    assert fare(70) == 5\n    assert fare(12) == 10', ['assert |', 'fare(5)', 'fare(70)', 'fare(12)', ' == 0', ' == 5', ' == 10'], 'groups', 2],
    ['z5', { 'ship.py': 'def load(n):\n    if n < 0:\n        raise ValueError("no negative crates")\n    return n\n' }, [['    if n < 0:\n        raise ValueError("no negative crates")\n', ''], ['n < 0', 'n <= 0']], 'import pytest\nfrom ship import load\n\ndef test_load():\n    assert load(0) == 0\n    ¦', 'import pytest\nfrom ship import load\n\ndef test_load():\n    assert load(0) == 0\n    with pytest.raises(ValueError):\n        load(-5)', ['with pytest.raises(|):', 'ValueError', 'load(-5)|', 'load(5)|'], 'raises', 3],
    ['z6', { 'ship.py': 'def grade(score):\n    if score >= 80:\n        return "A"\n    if score >= 50:\n        return "B"\n    return "C"\n' }, [['>= 80', '>= 79'], ['>= 50', '> 50'], ['>= 50', '>= 49']], 'import pytest\nfrom ship import grade\n\n@pytest.mark.parametrize("score, want", [\n    (80, "A"),\n    ¦\n])\ndef test_grade(score, want):\n    assert grade(score) == want', 'import pytest\nfrom ship import grade\n\n@pytest.mark.parametrize("score, want", [\n    (80, "A"),\n    (79, "B"),\n    (50, "B"),\n    (49, "C"),\n])\ndef test_grade(score, want):\n    assert grade(score) == want', ['(79, "B"),|', '(50, "B"),|', '(49, "C"),|', '(50, "C"),|'], 'parametrize', 3],
    ['z7', { 'ship.py': 'def dock(speed, door):\n    if door != "open":\n        return "wait"\n    if speed > 5:\n        return "slow down"\n    return "dock"\n' }, [['speed > 5', 'speed >= 5'], ['    if door != "open":\n        return "wait"\n', ''], ['speed > 5', 'speed > 50'], ['    if door != "open":\n        return "wait"\n    if speed > 5:\n        return "slow down"\n', '    if speed > 5:\n        return "slow down"\n    if door != "open":\n        return "wait"\n']], 'from ship import dock\n\n¦', 'from ship import dock\n\ndef test_dock():\n    assert dock(5, "open") == "dock"\n    assert dock(6, "open") == "slow down"\n    assert dock(2, "shut") == "wait"\n    assert dock(9, "shut") == "wait"', ['def test_dock():\n    |', 'assert |', 'dock(5, "open")', 'dock(6, "open")', 'dock(2, "shut")', 'dock(9, "shut")', ' == "dock"', ' == "slow down"', ' == "wait"'], 'dock', 4],
    /* ── ตอนที่ 2 เทสต์ทั้งยาน ── */
    ['z8', { 'ship.py': CARGO }, [['self.items.append(name)', 'pass'], ['self.items.remove(name)', 'pass'], ['self.items.append(name)', 'self.items += [name, name]']], 'import pytest\nfrom ship import Cargo\n\n¦\n\ndef test_add(cargo):\n    cargo.add("milk")\n    assert cargo.count() == 3\n\ndef test_drop(cargo):\n    cargo.drop("fish")\n    assert cargo.count() == 1', 'import pytest\nfrom ship import Cargo\n\n@pytest.fixture\ndef cargo():\n    return Cargo(["fish", "map"])\n\ndef test_add(cargo):\n    cargo.add("milk")\n    assert cargo.count() == 3\n\ndef test_drop(cargo):\n    cargo.drop("fish")\n    assert cargo.count() == 1', ['@pytest.fixture|', 'def cargo():\n    |', 'return |', 'Cargo(["fish", "map"])'], 'fixture', 1],
    ['z9', { 'ship.py': CARGO }, [['self.items.remove(name)', 'pass'], ['self.items.append(name)', 'self.items += [name, name]']], 'import pytest\nfrom ship import Cargo\n\n@pytest.fixture(scope="¦module¦")\ndef cargo():\n    return Cargo(["fish"])\n\ndef test_add(cargo):\n    cargo.add("milk")\n    assert cargo.count() == 2\n\ndef test_drop(cargo):\n    cargo.drop("fish")\n    assert cargo.count() == 0', 'import pytest\nfrom ship import Cargo\n\n@pytest.fixture(scope="function")\ndef cargo():\n    return Cargo(["fish"])\n\ndef test_add(cargo):\n    cargo.add("milk")\n    assert cargo.count() == 2\n\ndef test_drop(cargo):\n    cargo.drop("fish")\n    assert cargo.count() == 0', ['function', 'module'], 'scope', 1],
    ['z10', { 'ship.py': 'def alarm(heat, radio):\n    if heat > 90:\n        radio.send("HOT")\n' }, [['radio.send("HOT")', 'pass'], ['radio.send("HOT")', 'radio.send("HOT")\n        radio.send("HOT")'], ['"HOT"', '"OK"']], 'from unittest.mock import Mock\nfrom ship import alarm\n\ndef test_cool():\n    radio = Mock()\n    alarm(20, radio)\n    radio.send.assert_not_called()\n\ndef test_hot():\n    ¦', 'from unittest.mock import Mock\nfrom ship import alarm\n\ndef test_cool():\n    radio = Mock()\n    alarm(20, radio)\n    radio.send.assert_not_called()\n\ndef test_hot():\n    radio = Mock()\n    alarm(95, radio)\n    radio.send.assert_called_once_with("HOT")', ['radio = Mock()|', 'alarm(95, radio)|', 'radio.send.assert_called_once_with(|)', '"HOT"'], 'Mock', 2],
    ['z11', { 'api.py': API }, [['"name": "Mia"', '"name": None'], ['Reply(404, {"detail": "Not Found"})', 'Reply(200, {})'], ['"id": 1', '"id": 7']], 'from api import client\n\ndef test_crew():\n    r = client.get("/crew/1")\n    ¦', 'from api import client\n\ndef test_crew():\n    r = client.get("/crew/1")\n    assert r.status_code == 200\n    assert r.json() == {"id": 1, "name": "Mia"}\n    r = client.get("/crew/99")\n    assert r.status_code == 404', ['assert |', 'r.status_code', 'r.json()', 'r = client.get("/crew/99")|', ' == 200', ' == 404', ' == {"id": 1, "name": "Mia"}'], 'API', 2, 'GET /crew/1\n→ 200\n{"id": 1, "name": "Mia"}\n\nGET /crew/99\n→ 404\n{"detail": "Not Found"}'],
    ['z12', { 'site_page.py': 'FIELDS = ["Name"]\ndef buttons(page):\n    return {"Log in": lambda: page.show("Hello, " + page.form["Name"])}\n' }, [['page.show("Hello, " + page.form["Name"])', 'None'], [' + page.form["Name"]', ''], ['FIELDS = ["Name"]\n', 'FIELDS = []\n']], 'from playwright.sync_api import Page, expect\n\ndef test_login(page: Page):\n    page.goto("/login")\n    ¦', 'from playwright.sync_api import Page, expect\n\ndef test_login(page: Page):\n    page.goto("/login")\n    page.get_by_label("Name").fill("Mia")\n    page.get_by_role("button", name="Log in").click()\n    expect(page.get_by_text("Hello, Mia")).to_be_visible()', ['page.get_by_label("Name").fill("Mia")|', 'page.get_by_role("button", name="Log in").click()|', 'expect(|).to_be_visible()', 'page.get_by_text("Hello, Mia")'], 'Playwright', 3, { url: '/login', field: 'Name', button: 'Log in' }],
    ['z13', { 'site_page.py': 'FIELDS = []\ndef buttons(page):\n    return {"Scan": lambda: page.show("3 ships", after=2)}\n' }, [['page.show("3 ships", after=2)', 'None'], ['3 ships', '0 ships']], 'from playwright.sync_api import Page, expect\n\ndef test_radar(page: Page):\n    page.goto("/radar")\n    page.get_by_role("button", name="Scan").click()\n    ¦assert page.get_by_text("3 ships").is_visible()¦', 'from playwright.sync_api import Page, expect\n\ndef test_radar(page: Page):\n    page.goto("/radar")\n    page.get_by_role("button", name="Scan").click()\n    expect(page.get_by_text("3 ships")).to_be_visible()', ['expect(page.get_by_text("3 ships"))', '.to_be_visible()', '.is_visible()'], 'expect', 3, { url: '/radar', button: 'Scan', wait: '3 ships' }],
    ['z14', { 'ship.py': PRICE }, [['>= 30', '> 30'], ['>= 30', '>= 0'], ['>= 30', '== 30']], 'from ship import price\n\n¦', 'from ship import price\n\ndef test_delivery():\n    assert price(3) == 30\n    assert price(2) == 25\n    assert price(4) == 40', ['def test_delivery():\n    |', 'assert |', 'price(3)', 'price(2)', 'price(4)', ' == 30', ' == 35', ' == 25', ' == 40'], 'bug.txt', 4, 'Bought: 3 crates, 10 each\nShould pay: 30\n(free delivery from 30)\nPaid: 35']
  ].map(function (r, i, all) {
    var at = r[3].indexOf('¦'), to = r[3].lastIndexOf('¦'), name = Object.keys(r[1])[0], good = r[1][name], show = {}, win = i === 6 ? 'winQa' : i === all.length - 1 ? 'winQa2' : '';
    if (r[8]) show[r[0] === 'z14' ? 'bug.txt' : r[8].url || 'API'] = r[8]; if (!r[8]) show[name] = good; if (r[0] === 'z14') show[name] = good.replace('>=', '>'); // ด่านรายงานบั๊ก: เห็นโปรแกรมรุ่นที่ยังพังอยู่
    return { id: r[0], web: true, py: true, pyd: true, qa: true, part: i < 7 ? 1 : 2, kind: 'pyd', show: show,
      builds: [good].concat(r[2].map(function (b) { return good.replace(b[0], function () { return b[1]; }); })).map(function (src) { var f = { 'pytest.py': PYTEST }; f[name] = src; if (name === 'site_page.py') f['playwright.py'] = WRIGHT; return f; }), // [รุ่นที่ถูก, บั๊ก 1…, บั๊กซ่อน]
      starter: r[3].replace(/¦/g, ''), solution: r[4], keys: r[5], tag: r[6], planet: r[7], par: P.count(r[4]), caret: [at, to > at ? to - 1 : at], boss: !!win, win: win };
  });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  function jobs(lv, code) { return lv.builds.map(function (f) { return { code: 'import pytest\npytest._main()', files: Object.assign({ 'test_ship.py': String(code) }, f) }; }); }
  function read(r) { try { return JSON.parse(r.saved['pytest.json']); } catch (e) { return []; } }
  function fell(r) { return !!r.error || read(r).some(function (t) { return t.bad; }); }
  /* → {bad: null | {why, v, n, got, line}, caught: [จับบั๊กตัวไหนได้], wide: จับบั๊กซ่อนได้} */
  function judge(lv, runs, code) {
    var ts = read(runs[0]), f = ts.filter(function (t) { return t.bad; })[0], caught = runs.slice(1).map(fell), last = caught.length - 1, bad = null, m;
    if (runs[0].error) bad = explain(runs[0].error, code);
    else if (!ts.length) bad = { why: 'znone' };
    else if (f) { m = explain(f.bad, code, true); bad = m || { why: f.bad.msg ? 'zgood' : 'zgood0', v: f.name, got: f.bad.msg, line: f.bad.line }; }
    if (bad) return { bad: bad, caught: null, wide: false };
    var miss = caught.slice(0, last).filter(function (c) { return !c; }).length;
    return { bad: miss ? { why: 'zmiss', n: miss } : null, caught: caught, wide: caught[last] };
  }
  function explain(e, code, soft) { // soft = ล้มในเทสต์: assert ที่ไม่ตรงคืน null ให้บอกค่าที่ได้แทน
    var m, out = function (why, v) { return { why: why, v: v, line: e.line }; };
    if ((m = /^fixture '(\w+)' not found/.exec(e.msg))) return { why: 'zfix', v: m[1] };
    if (e.kind === 'Failed') return out('znor', (/'(\w+)'/.exec(e.msg) || [])[1]);
    if (e.kind === 'TimeoutError') return out('zfind', (/waiting for (.*)$/.exec(e.msg) || [])[1]);
    if (/^Locator expected/.test(e.msg)) return out('zsee', (/: (.*)$/.exec(e.msg) || [])[1]);
    if ((m = /cannot import name '(\w+)'/.exec(e.msg))) return out('zimp', m[1]);
    if (soft && e.kind === 'AssertionError') return null;
    return D.explain(e, code);
  }

  var BUG = '<path d="M20 18L12 8M44 18L52 8M12 34H2M12 46L3 53M52 34H62M52 46L61 53" class="ft" fill="none" stroke-width="4" stroke-linecap="round"/><ellipse cx="32" cy="38" rx="21" ry="20" class="bd"/><path d="M32 20V58" class="ft" stroke-width="3"/><circle cx="32" cy="17" r="12" class="f-dark"/><circle cx="27" cy="15" r="3.4" class="f-white"/><circle cx="37" cy="15" r="3.4" class="f-white"/>';
  function stage(host, lv, run) { // run(งาน) → [{out, saved, error}] | 'load' | 'loop'
    var doc = root.document; function T(k) { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'][k]; }
    function svg(inner, box, cls) { var t = doc.createElement('template'); t.innerHTML = '<svg viewBox="' + box + '" class="' + cls + '" aria-hidden="true">' + inner + '</svg>'; return t.content.firstChild; }
    function jars(caught) { // ผล: บั๊กที่จับได้อยู่ในโหล บอกว่ามันทำอะไรพัง · ที่หลุดยังเดินอยู่ · บั๊กซ่อนโผล่เมื่อผ่านแล้ว
      var ul = doc.createElement('ul'), all = caught.slice(0, -1).every(Boolean); ul.className = 'bz';
      caught.forEach(function (c, i) {
        if (i === caught.length - 1 && !all) return; var li = doc.createElement('li'), s = doc.createElement('span'); li.className = c ? 'ok' : 'out'; li.style.setProperty('--i', i);
        s.textContent = c ? T(lv.id + 'm' + (i + 1)) : T(i === caught.length - 1 ? 'qahid' : 'qaout'); li.append(svg(BUG + (c ? '<rect x="-7" y="-4" width="78" height="72" rx="16" class="jar"/><rect x="4" y="-13" width="56" height="10" rx="4" class="f-gold"/>' : ''), '-10 -16 84 88', 'bug'), s); ul.append(li);
      }); return ul;
    }
    function site(u) { // หน้าเว็บที่กำลังเทสต์
      var t = function (x, y, s, a) { return '<text x="' + x + '" y="' + y + '"' + (a || '') + '>' + s + '</text>'; }, y = u.field ? 104 : 62;
      return svg('<rect x="20" y="6" width="300" height="168" rx="12" class="wn"/><path d="M20 34H320" class="gr"/>' + ['f-err', 'f-gold', 'f-jade'].map(function (c, i) { return '<circle cx="' + (36 + i * 14) + '" cy="20" r="4" class="' + c + '"/>'; }).join('') + t(170, 25, u.url, ' text-anchor="middle"') +
        (u.field ? t(60, 66, u.field) + '<rect x="110" y="48" width="170" height="28" rx="6" class="wn"/>' : '') + '<rect x="110" y="' + y + '" width="120" height="32" rx="8" class="f-gold"/>' + t(170, y + 21, u.button, ' text-anchor="middle" class="bt"') + (u.wait ? '<circle cx="170" cy="122" r="9" class="spin"/>' + t(170, 156, u.wait, ' text-anchor="middle"') : ''), '0 0 340 180', 'pl');
    }
    return root.CodeSpaceScreen(host, {
      pages: Object.keys(lv.show), label: function (n) { return n; }, page: function (n) { var v = lv.show[n]; return v.url ? { node: site(v) } : { text: v }; }, out: TEXT, outKey: 'qares', noneKey: 'qares', gift: '',
      check: async function (code) {
        var n = P.count(code), no = function (bad) { return { pass: false, stars: 0, commands: n, bad: bad }; }; if (!n) return no({ why: '', key: 'eEmpty' });
        var r = await run(jobs(lv, code)); if (r === 'load') return no({ why: 'dload' }); if (r === 'loop') return no({ why: '', key: 'eLong' });
        var j = judge(lv, r, code); return { pass: !j.bad, commands: n, bad: j.bad, stars: j.bad ? 0 : 1 | (j.wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: j.caught ? { get node() { return jars(j.caught); } } : null };
      }
    });
  }

  var TEXT = {
    th: {
      setqa: 'เทสต์', qapart1: 'จับบั๊ก', qapart2: 'เทสต์ทั้งยาน', gQa: 'จับบั๊กได้ครบ', gHid: 'จับบั๊กซ่อนได้ด้วย', winQa: 'จับบั๊กเป็นแล้ว', winQa2: 'ยานลำนี้มีคนเฝ้าให้แล้ว', qares: 'ผลเทสต์', qaout: 'หลุดไปได้', qahid: 'บั๊กซ่อนหลุด',
      z1: 'เทสต์แรก', z2: 'ถังเต็มแล้ว', z3: 'ตรงขอบพอดี', z4: 'กลุ่มละหนึ่งคน', z5: 'ต้อง error ถึงจะถูก', z6: 'ตารางเทสต์', z7: 'เทียบท่า', z8: 'เตรียมของครั้งเดียว', z9: 'เทสต์ที่กวนกัน', z10: 'วิทยุปลอม', z11: 'เทสต์ API', z12: 'กดแทนคน', z13: 'รอให้ขึ้นก่อน', z14: 'จากรายงานบั๊ก',
      z1b: 'เทสต์คือโค้ดที่เช็กโค้ดอื่น `assert` แปลว่าต้องเป็นจริง ถ้าไม่จริงเทสต์จะล้ม เช็กว่าถังมี 20 เติม 10 แล้วได้ 30 เกมจะเอาเทสต์ไปลองกับโปรแกรมที่มีบั๊กด้วย',
      z2b: 'ถังจุได้ 100 เท่านั้น แต่เทสต์ที่มีไม่ได้เช็กเรื่องนี้ เขียนเทสต์ใหม่ชื่อ `test_full` เติมถังที่มี 95 อีก 10 แล้วต้องได้ 100',
      z3b: 'ประตูเปิดได้เมื่อความดันตั้งแต่ 50 ขึ้นไป บั๊กชอบอยู่ตรงขอบของกติกา เช็กเลขที่ขอบพอดี และเลขก่อนถึงขอบ',
      z4b: 'อายุต่ำกว่า 12 ขึ้นยานฟรี อายุ 60 ขึ้นไปจ่าย 5 ที่เหลือจ่าย 10 ไม่ต้องลองทุกอายุ เลือกตัวแทนกลุ่มละคน แล้วเพิ่มคนที่อยู่ตรงขอบ',
      z5b: 'จำนวนลังติดลบไม่ได้ โปรแกรมที่ดีต้องหยุดด้วย `ValueError` ใช้ `with pytest.raises(ValueError):` แล้วเรียก `load(-5)` ข้างใน',
      z6b: 'เช็กหลายค่าไม่ต้องเขียนเทสต์หลายอัน `parametrize` รันเทสต์เดิมกับทุกแถวในตาราง 80 ขึ้นไปได้ A, 50 ขึ้นไปได้ B, ที่เหลือได้ C เติมแถวตรงขอบ',
      z7b: 'ประตูไม่เปิดให้ตอบ `wait` เร็วเกิน 5 ให้ตอบ `slow down` นอกนั้นตอบ `dock` ถ้าผิดทั้งสองอย่างต้อง `wait` ก่อน เขียนเทสต์เองทั้งหมด มีบั๊กสามตัว และซ่อนอีกหนึ่ง',
      z8b: 'สองเทสต์นี้ต้องใช้ห้องเก็บของที่มี `fish` กับ `map` เขียน `fixture` ชื่อ `cargo` ให้คืนของชุดนี้ แล้ว pytest จะส่งให้ทุกเทสต์ที่ขอ',
      z9b: '`test_drop` ล้มทั้งที่โปรแกรมถูก เพราะ `scope="module"` ทำให้ใช้ห้องเดียวกัน นมจากเทสต์แรกจึงค้างอยู่ เปลี่ยนให้ทุกเทสต์ได้ห้องใหม่ด้วย `"function"`',
      z10b: 'ถ้าใช้วิทยุจริง ทุกครั้งที่เทสต์ โลกจะตกใจ `Mock()` คือของปลอมที่จำว่าถูกเรียกยังไง ความร้อน 95 ต้องส่ง `"HOT"` หนึ่งครั้งพอดี',
      z11b: 'แอปคุยกันผ่าน API บนจอคือคำตอบที่ตกลงกันไว้ ลูกเรือ 1 ต้องได้รหัส 200 กับข้อมูลที่ครบ ลูกเรือ 99 ไม่มีจริง ต้องได้ 404',
      z12b: 'Playwright เปิดหน้าเว็บแล้วกดแทนเรา หาช่องจากป้ายชื่อ หาปุ่มจากคำบนปุ่ม เหมือนที่คนมองเห็น กรอก `Mia` กด `Log in` แล้วต้องเห็น `Hello, Mia`',
      z13b: 'เรดาร์ใช้เวลา 2 วินาที แต่ `is_visible()` ดูทันทีเลยไม่เจอ `expect(...).to_be_visible()` จะรอจนข้อความขึ้น เปลี่ยนบรรทัดสุดท้าย',
      z14b: 'ลูกค้าแจ้งบั๊กเข้ามา อ่าน `bug.txt` แล้วเขียนเทสต์ที่ล้มกับโปรแกรมตอนนี้และผ่านเมื่อแก้แล้ว ค่าส่งปกติ 5 เช็กจำนวนใกล้เคียงด้วย เผื่อคนแก้แก้เกิน',
      z1h1: 'เขียน assert ตามด้วยสิ่งที่ต้องเป็นจริง', z1h2: 'assert add_fuel(20, 10) == 30', z2h1: 'เริ่มด้วย def test_full(): แล้วใส่ assert ข้างใน', z2h2: 'assert add_fuel(95, 10) == 100', z3h1: 'ขอบคือ 50 เลขก่อนถึงขอบคือ 49', z3h2: 'assert can_open(50) แล้ว assert not can_open(49)', z4h1: 'เด็กหนึ่งคน คนแก่หนึ่งคน แล้วลองอายุ 12 พอดี', z4h2: 'fare(5) == 0, fare(70) == 5, fare(12) == 10',
      z5h1: 'บรรทัดที่ต้อง error อยู่ใน with', z5h2: 'with pytest.raises(ValueError): แล้ว load(-5)', z6h1: 'ขอบมีสองที่: 80 กับ 50', z6h2: '(79, "B"), (50, "B"), (49, "C"),', z7h1: 'เร็ว 5 ยังเทียบท่าได้ เร็ว 6 ไม่ได้ แล้วลองตอนประตูปิด', z7h2: 'เพิ่ม assert dock(9, "shut") == "wait" เพื่อจับตัวที่ซ่อน', z8h1: 'บรรทัด @pytest.fixture อยู่เหนือ def cargo():', z8h2: 'return Cargo(["fish", "map"])', z9h1: 'เปลี่ยนแค่คำในเครื่องหมายคำพูดหลัง scope=', z9h2: '@pytest.fixture(scope="function")',
      z10h1: 'ทำเหมือน test_cool แต่ร้อน 95', z10h2: 'radio.send.assert_called_once_with("HOT")', z11h1: 'รหัสอยู่ใน r.status_code ข้อมูลอยู่ใน r.json()', z11h2: 'assert r.json() == {"id": 1, "name": "Mia"}', z12h1: 'สามขั้น: กรอก กด แล้วเช็กข้อความ', z12h2: 'expect(page.get_by_text("Hello, Mia")).to_be_visible()', z13h1: 'เอา assert ออก แล้วครอบด้วย expect()', z13h2: 'expect(page.get_by_text("3 ships")).to_be_visible()', z14h1: 'ซื้อ 3 ลังต้องจ่าย 30 แล้วลอง 2 ลังกับ 4 ลัง', z14h2: 'price(3) == 30, price(2) == 25, price(4) == 40',
      z1m1: 'ลืมเติม', z1m2: 'เติมเกิน 1', z2m1: 'ล้นถัง', z2m2: 'เต็มแค่ 99', z3m1: '50 แล้วไม่เปิด', z3m2: '49 ก็เปิด', z3m3: 'เปิดแค่ตอน 50', z4m1: 'เก็บเงินเด็ก', z4m2: 'คนแก่จ่ายเต็ม', z4m3: 'อายุ 12 ขึ้นฟรี', z5m1: 'รับลังติดลบ', z5m2: '0 ลังก็ error', z6m1: '79 ได้ A', z6m2: '50 ได้ C', z6m3: '49 ได้ B', z7m1: 'เร็ว 5 ไม่ให้เทียบ', z7m2: 'ไม่ดูประตู', z7m3: 'ไม่ดูความเร็ว', z7m4: 'เช็กสลับลำดับ',
      z8m1: 'เพิ่มแล้วหาย', z8m2: 'เอาออกไม่ได้', z8m3: 'เพิ่มซ้ำสองชิ้น', z9m1: 'เอาออกไม่ได้', z9m2: 'เพิ่มซ้ำสองชิ้น', z10m1: 'ไม่เตือน', z10m2: 'เตือนซ้ำ', z10m3: 'ส่งผิดคำ', z11m1: 'ชื่อหาย', z11m2: 'ไม่มีก็ตอบ 200', z11m3: 'รหัสลูกเรือผิด', z12m1: 'ปุ่มกดไม่ติด', z12m2: 'ทักไม่บอกชื่อ', z12m3: 'ช่องไม่มีป้าย', z13m1: 'สแกนไม่ทำงาน', z13m2: 'นับยานผิด', z14m1: 'บั๊กที่แจ้งมา', z14m2: 'ส่งฟรีทุกคน', z14m3: 'ฟรีแค่ 30 พอดี',
      wznone: 'ยังไม่มีเทสต์ ชื่อฟังก์ชันต้องขึ้นต้นด้วย test_', wzgood: '{v} ล้มกับโปรแกรมที่ถูก: {got}', wzgood0: '{v} ล้มกับโปรแกรมที่ถูก', wzmiss: 'เทสต์ผ่านหมด แต่บั๊ก {n} ตัวหลุดไปได้ ลองค่าที่จะทำให้มันพลาด', wzfix: 'ยังไม่มี fixture ชื่อ {v}', wznor: 'ตรงนี้ไม่ได้เกิด {v}', wzfind: 'หา {v} บนหน้าเว็บไม่เจอ', wzsee: 'รอแล้วไม่เห็น {v}', wzimp: 'โปรแกรมไม่มี {v}'
    },
    en: {
      setqa: 'Testing', qapart1: 'Catch the bugs', qapart2: 'Test the whole ship', gQa: 'Catch every bug', gHid: 'Catch the hidden bug too', winQa: 'You can catch bugs', winQa2: 'This ship is well guarded', qares: 'Test results', qaout: 'Got away', qahid: 'The hidden bug got away',
      z1: 'The first test', z2: 'The tank is full', z3: 'Right at the edge', z4: 'One from each group', z5: 'It must fail', z6: 'A table of tests', z7: 'Docking', z8: 'Set up once', z9: 'Tests that collide', z10: 'A fake radio', z11: 'Test an API', z12: 'Click like a person', z13: 'Wait for it', z14: 'From a bug report',
      z1b: 'A test is code that checks other code. `assert` means this must be true, and if it is not, the test fails. Check that a tank with 20 plus 10 gives 30. The game will also try your test on programs with bugs.',
      z2b: 'The tank holds only 100, but no test checks that. Write a new test called `test_full`: put 10 more into a tank with 95 and expect 100.',
      z3b: 'The door opens when the pressure is 50 or more. Bugs like the edges of a rule. Check the number right at the edge, and the one just before it.',
      z4b: 'Under 12 flies free, 60 and over pays 5, everyone else pays 10. You do not need every age. Pick one person from each group, then add someone right at an edge.',
      z5b: 'You cannot load fewer than 0 crates. A good program stops with a `ValueError`. Use `with pytest.raises(ValueError):` and call `load(-5)` inside it.',
      z6b: 'To check many values you do not need many tests. `parametrize` runs one test for every row in the table. 80 and up is A, 50 and up is B, the rest is C. Add rows at the edges.',
      z7b: 'If the door is not open, say `wait`. If the speed is over 5, say `slow down`. If all is well, say `dock`. When both are wrong, `wait` comes first. Write the whole test. There are three bugs, and one more is hiding.',
      z8b: 'Both tests need a cargo room with `fish` and `map`. Write a `fixture` called `cargo` that returns it, and pytest will give it to every test that asks.',
      z9b: '`test_drop` fails even though the program is right. `scope="module"` makes both tests share one room, so the milk from the first test is still there. Use `"function"` to give each test a new room.',
      z10b: 'With a real radio, every test would scare Earth. `Mock()` is a fake that remembers how it was called. At heat 95 it must send `"HOT"` exactly once.',
      z11b: 'Apps talk to each other through an API. The screen shows the agreed replies. Crew 1 must give code 200 and the full data. Crew 99 does not exist, so it must give 404.',
      z12b: 'Playwright opens a web page and clicks for you. Find the box by its label and the button by its words, the way a person does. Fill in `Mia`, click `Log in`, then expect to see `Hello, Mia`.',
      z13b: 'The radar needs 2 seconds, but `is_visible()` looks at once and finds nothing. `expect(...).to_be_visible()` waits for the text. Change the last line.',
      z14b: 'A customer sent a bug report. Read `bug.txt`, then write a test that fails on the program now and passes when it is fixed. Delivery is normally 5. Check nearby amounts too, in case the fix goes too far.',
      z1h1: 'Write assert, then the thing that must be true.', z1h2: 'assert add_fuel(20, 10) == 30', z2h1: 'Start with def test_full(): and put an assert inside.', z2h2: 'assert add_fuel(95, 10) == 100', z3h1: 'The edge is 50. The number just before it is 49.', z3h2: 'assert can_open(50) then assert not can_open(49)', z4h1: 'One child, one older person, then someone who is exactly 12.', z4h2: 'fare(5) == 0, fare(70) == 5, fare(12) == 10',
      z5h1: 'The line that must fail goes inside with.', z5h2: 'with pytest.raises(ValueError): then load(-5)', z6h1: 'There are two edges: 80 and 50.', z6h2: '(79, "B"), (50, "B"), (49, "C"),', z7h1: 'Speed 5 may dock and speed 6 may not. Then try with the door shut.', z7h2: 'Add assert dock(9, "shut") == "wait" to catch the hidden one.', z8h1: 'The line @pytest.fixture goes above def cargo():', z8h2: 'return Cargo(["fish", "map"])', z9h1: 'Change only the word in quote marks after scope=', z9h2: '@pytest.fixture(scope="function")',
      z10h1: 'Do the same as test_cool, but with heat 95.', z10h2: 'radio.send.assert_called_once_with("HOT")', z11h1: 'The code is in r.status_code and the data is in r.json().', z11h2: 'assert r.json() == {"id": 1, "name": "Mia"}', z12h1: 'Three steps: fill, click, then check the text.', z12h2: 'expect(page.get_by_text("Hello, Mia")).to_be_visible()', z13h1: 'Take out assert and wrap it in expect().', z13h2: 'expect(page.get_by_text("3 ships")).to_be_visible()', z14h1: '3 crates must cost 30. Then try 2 crates and 4 crates.', z14h2: 'price(3) == 30, price(2) == 25, price(4) == 40',
      z1m1: 'Never adds', z1m2: 'Adds 1 too many', z2m1: 'Overflows', z2m2: 'Full at 99', z3m1: 'Shut at 50', z3m2: 'Opens at 49', z3m3: 'Opens only at 50', z4m1: 'Charges children', z4m2: 'Full price at 60', z4m3: 'Free at 12', z5m1: 'Takes minus crates', z5m2: 'Fails on 0', z6m1: '79 gets A', z6m2: '50 gets C', z6m3: '49 gets B', z7m1: 'Refuses speed 5', z7m2: 'Ignores the door', z7m3: 'Ignores speed', z7m4: 'Wrong order',
      z8m1: 'Add does nothing', z8m2: 'Drop does nothing', z8m3: 'Adds two', z9m1: 'Drop does nothing', z9m2: 'Adds two', z10m1: 'No warning', z10m2: 'Warns twice', z10m3: 'Wrong word', z11m1: 'No name', z11m2: 'Says 200 for nobody', z11m3: 'Wrong crew id', z12m1: 'Dead button', z12m2: 'Forgets the name', z12m3: 'Box has no label', z13m1: 'Scan does nothing', z13m2: 'Wrong count', z14m1: 'The reported bug', z14m2: 'Free for everyone', z14m3: 'Free only at 30',
      wznone: 'There is no test yet. The name must start with test_', wzgood: '{v} fails on the correct program: {got}', wzgood0: '{v} fails on the correct program.', wzmiss: 'Your tests pass, but bugs got away: {n}. Try a value that makes them go wrong.', wzfix: 'There is no fixture called {v}.', wznor: 'No {v} happened here.', wzfind: 'Could not find {v} on the page.', wzsee: 'Waited, but {v} never showed.', wzimp: 'The program has no {v}.'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, PYTEST: PYTEST, level: level, jobs: jobs, judge: judge, explain: explain, count: P.count, stage: stage };
});
