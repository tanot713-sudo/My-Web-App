/* codespace-pyd.js — ชุด Python ตอนที่ 2–3 ของเกม Homeward: ห้องเสบียง (dictionary, ข้อความ, ไฟล์, ดัก error), ห้องซ่อมบำรุง (csv, วันที่, รวมไฟล์, สรุป, รายงาน) · ตอบบนจอ รันด้วย Python จริงใน codespace-py-worker.js · กฎ: docs/rules/codespace.md
   compare/explain ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-py.js'));
  else root.CodeSpacePyd = factory(root, root.CodeSpacePy);
})(typeof self !== 'undefined' ? self : this, function (root, P) {
  'use strict';
  var DICT = 'stock = {"water": 12, "fish": 5}\n', FISH = ['"fish": 5', '"fish": 8'];
  var LOOP = 'for name, n in stock.items():\n    |', OPEN = 'with open("raw.txt") as f:\n    |', LINES = 'for line in f:\n    |', CSV = 'import csv\n', ROW = 'for row in csv.DictReader(f):\n    |';
  /* ข้อมูลรอบแรก (เห็นบนจอ) กับรอบที่สอง (ดาวที่ 2): files = ไฟล์ในเครื่อง, vary = [ข้อความในโค้ด, เปลี่ยนเป็น], want = {out: สิ่งที่พิมพ์, saved: ไฟล์ที่ต้องได้} · ¦ = เคอร์เซอร์เริ่ม
     [id, {files?, vary?, want}, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว] */
  var LEVELS = [
    ['y16', { vary: FISH, want: ['5', '8'] }, DICT + '¦', DICT + 'print(stock["fish"])', ['print(|)', 'stock["fish"]'], '[" "]', 1],
    ['y17', { vary: FISH, want: ["{'water': 12, 'fish': 5, 'milk': 3}", "{'water': 12, 'fish': 8, 'milk': 3}"] }, DICT + '¦\nprint(stock)', DICT + 'stock["milk"] = 3\nprint(stock)', ['stock["milk"]', ' = ', '3'], '[" "] =', 1],
    ['y18', { vary: FISH, want: ['water 12\nfish 5', 'water 12\nfish 8'] }, DICT + '¦', DICT + 'for name, n in stock.items():\n    print(name, n)', [LOOP, 'print(name, n)|'], '.items()', 2],
    ['y19', { vary: ['"  Fish "', '" MILK  "'], want: ['fish', 'milk'] }, 'line = "  Fish "\n¦', 'line = "  Fish "\nname = line.strip().lower()\nprint(name)', ['name = line|', '.strip()', '.lower()', 'print(name)|'], '.strip()', 2],
    ['y20', { vary: ['"fish,5"', '"milk,9"'], want: ['6', '10'] }, 'line = "fish,5"\n¦', 'line = "fish,5"\nparts = line.split(",")\nn = int(parts[1])\nprint(n + 1)', ['parts = line.split(",")|', 'n = int(parts[1])|', 'print(n + 1)|'], '.split()', 3],
    ['y21', { files: [{ 'stock.txt': 'water,12\nfish,5\nmilk,3\n' }, { 'stock.txt': 'fuel,40\nmilk,6\n' }], want: ['water,12\nfish,5\nmilk,3', 'fuel,40\nmilk,6'] }, 'with open("stock.txt") as f:\n    ¦', 'with open("stock.txt") as f:\n    for line in f:\n        print(line.strip())', [LINES, 'print(line.strip())|'], 'open()', 3],
    ['y22', { files: [{ 'stock.txt': 'water,12\nfuel,?\nfish,5\n' }, { 'stock.txt': 'milk,3\nfish,7\nwater,none\n' }], want: ['bad fuel\n17', 'bad water\n10'] }, 'total = 0\nwith open("stock.txt") as f:\n    for line in f:\n        name, n = line.strip().split(",")\n        try:\n            total += int(n)\n        ¦\nprint(total)', 'total = 0\nwith open("stock.txt") as f:\n    for line in f:\n        name, n = line.strip().split(",")\n        try:\n            total += int(n)\n        except ValueError:\n            print("bad", name)\nprint(total)', ['except ValueError:\n    |', 'print("bad", name)|'], 'except', 4],
    ['y23', { files: [{ 'meals.txt': 'fish\nmilk\nfish\nwater\nfish\n' }, { 'meals.txt': 'water\nwater\nfish\n' }], want: ["{'fish': 3, 'milk': 1, 'water': 1}", "{'water': 2, 'fish': 1}"] }, 'count = {}\nwith open("meals.txt") as f:\n    for line in f:\n        name = line.strip()\n        ¦\nprint(count)', 'count = {}\nwith open("meals.txt") as f:\n    for line in f:\n        name = line.strip()\n        count[name] = count.get(name, 0) + 1\nprint(count)', ['count[name] = |', 'count.get(name, 0)', ' + 1'], '.get()', 4],
    ['y24', { vary: FISH, want: [{ 'list.txt': 'water,12\nfish,5\n' }, { 'list.txt': 'water,12\nfish,8\n' }] }, DICT + 'with open("list.txt", "w") as f:\n    for name, n in stock.items():\n        ¦', DICT + 'with open("list.txt", "w") as f:\n    for name, n in stock.items():\n        f.write(f"{name},{n}\\n")', ['f.write(|)', 'f"{name},{n}\\n"'], '.write()', 5],
    ['y25', { files: [{ 'raw.txt': 'Fish,5\nwater,12\nFISH,2\n' }, { 'raw.txt': 'MILK,1\nmilk,4\nfuel,30\nMilk,2\n' }], want: [{ 'clean.txt': 'fish,7\nwater,12\n' }, { 'clean.txt': 'milk,7\nfuel,30\n' }] }, 'stock = {}\n¦', 'stock = {}\nwith open("raw.txt") as f:\n    for line in f:\n        name, n = line.strip().lower().split(",")\n        stock[name] = stock.get(name, 0) + int(n)\nwith open("clean.txt", "w") as f:\n    for name, n in stock.items():\n        f.write(f"{name},{n}\\n")', [OPEN, LINES, 'name, n = line.strip().lower().split(",")|', 'stock[name] = stock.get(name, 0) + int(n)|', 'with open("clean.txt", "w") as f:\n    |', LOOP, 'f.write(f"{name},{n}\\n")|'], 'ETL', 5],
    /* ── ตอนที่ 3 ห้องซ่อมบำรุง: ข้อมูลสมมติทั้งหมด ── */
    ['y26', { files: [{ 'jobs.csv': 'id,asset\n1,PUMP-01\n2,FAN-02\n3,LIFT-03\n' }, { 'jobs.csv': 'id,asset\n7,DOOR-04\n8,PUMP-01\n' }], want: ['PUMP-01\nFAN-02\nLIFT-03', 'DOOR-04\nPUMP-01'] }, CSV + 'with open("jobs.csv") as f:\n    ¦', CSV + 'with open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        print(row["asset"])', [ROW, 'print(row["asset"])|'], 'csv', 1],
    ['y27', { files: [{ 'jobs.csv': 'id,asset,done\n1,PUMP-01,yes\n2,FAN-02,\n3,LIFT-03,\n' }, { 'jobs.csv': 'id,asset,done\n7,DOOR-04,\n8,PUMP-01,yes\n' }], want: ['2 FAN-02\n3 LIFT-03', '7 DOOR-04'] }, CSV + 'with open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        ¦', CSV + 'with open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        if row["done"] == "":\n            print(row["id"], row["asset"])', ['if row["done"] == "":\n    |', 'print(row["id"], row["asset"])|'], 'if', 1],
    ['y28', { files: [{ 'jobs.csv': 'id,due\n1,2030-03-28\n2,2030-04-15\n3,2030-04-07\n' }, { 'jobs.csv': 'id,due\n7,2030-04-09\n8,2030-05-01\n' }], want: ['1 13\n3 3', '7 1'] }, CSV + 'from datetime import date\ntoday = date(2030, 4, 10)\nwith open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        due = date.fromisoformat(row["due"])\n        ¦', CSV + 'from datetime import date\ntoday = date(2030, 4, 10)\nwith open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        due = date.fromisoformat(row["due"])\n        late = (today - due).days\n        if late > 0:\n            print(row["id"], late)', ['late = (today - due).days|', 'if late > 0:\n    |', 'print(row["id"], late)|'], 'date', 2],
    ['y29', { files: [{ 'jan.csv': 'id,asset\n1,PUMP-01\n2,FAN-02\n', 'feb.csv': 'id,asset\n3,LIFT-03\n' }, { 'jan.csv': 'id,asset\n1,PUMP-01\n', 'feb.csv': 'id,asset\n2,FAN-02\n3,FAN-02\n4,DOOR-04\n' }], want: ['3', '4'] }, CSV + 'rows = []\n¦\nprint(len(rows))', CSV + 'rows = []\nfor name in ["jan.csv", "feb.csv"]:\n    with open(name) as f:\n        rows += list(csv.DictReader(f))\nprint(len(rows))', ['for name in ["jan.csv", "feb.csv"]:\n    |', 'with open(name) as f:\n    |', 'rows += list(csv.DictReader(f))|'], '+=', 2],
    ['y30', { files: [{ 'assets.txt': 'PUMP-01\nFAN-02\n pump-01\nLIFT-03\nFan-02\n' }, { 'assets.txt': 'door-04\nDOOR-04\nPUMP-01\n' }], want: ['PUMP-01\nFAN-02', 'DOOR-04'] }, 'seen = set()\nwith open("assets.txt") as f:\n    for line in f:\n        code = line.strip().upper()\n        ¦', 'seen = set()\nwith open("assets.txt") as f:\n    for line in f:\n        code = line.strip().upper()\n        if code in seen:\n            print(code)\n        seen.add(code)', ['if code in seen:\n    |', 'print(code)|', 'seen.add(code)|'], 'set', 3],
    ['y31', { files: [{ 'faults.txt': 'FAN-02\nPUMP-01\nFAN-02\nLIFT-03\nPUMP-01\nFAN-02\n' }, { 'faults.txt': 'DOOR-04\nLIFT-03\nDOOR-04\nLIFT-03\nLIFT-03\nFAN-02\n' }], want: ['FAN-02 3\nPUMP-01 2', 'LIFT-03 3\nDOOR-04 2'] }, 'from collections import Counter\nwith open("faults.txt") as f:\n    names = f.read().split()\n¦', 'from collections import Counter\nwith open("faults.txt") as f:\n    names = f.read().split()\ncount = Counter(names)\nfor name, n in count.most_common(2):\n    print(name, n)', ['count = Counter(names)|', 'for name, n in count.most_common(2):\n    |', 'print(name, n)|'], 'Counter', 3],
    ['y32', { files: [{ 'jobs.csv': 'asset,hours\nPUMP-01,4\nLIFT-03,12\nFAN-02,9\n' }, { 'jobs.csv': 'asset,hours\nDOOR-04,20\nPUMP-01,3\nFAN-02,100\n' }], want: ['LIFT-03 12\nFAN-02 9\nPUMP-01 4', 'FAN-02 100\nDOOR-04 20\nPUMP-01 3'] }, CSV + 'with open("jobs.csv") as f:\n    rows = list(csv.DictReader(f))\n¦\nfor r in rows:\n    print(r["asset"], r["hours"])', CSV + 'with open("jobs.csv") as f:\n    rows = list(csv.DictReader(f))\nrows.sort(key=lambda r: int(r["hours"]), reverse=True)\nfor r in rows:\n    print(r["asset"], r["hours"])', ['rows.sort(|)', 'key=lambda r: int(r["hours"])', ', reverse=True'], '.sort()', 4],
    ['y33', { vary: ['[4, 2, 6]', '[10, 5]'], want: ['MTTR 4.0\nMTBF 236.0', 'MTTR 7.5\nMTBF 352.5'] }, 'month = 720\nrepairs = [4, 2, 6]\n¦\nprint("MTTR", mttr)\nprint("MTBF", mtbf)', 'month = 720\nrepairs = [4, 2, 6]\nmttr = sum(repairs) / len(repairs)\nmtbf = (month - sum(repairs)) / len(repairs)\nprint("MTTR", mttr)\nprint("MTBF", mtbf)', ['mttr = |', 'mtbf = |', 'sum(repairs)', 'len(repairs)', ' / ', '(month - sum(repairs))'], 'MTBF', 4],
    ['y34', { vary: ['("buy", 5,', '("buy", 1,'], want: ['8', '6'] }, 'tasks = [\n    ("plan", 2, []),\n    ("buy", 5, ["plan"]),\n    ("train", 3, ["plan"]),\n    ("fix", 1, ["buy", "train"]),\n]\nend = {}\nfor name, days, needs in tasks:\n    ¦\nprint(end["fix"])', 'tasks = [\n    ("plan", 2, []),\n    ("buy", 5, ["plan"]),\n    ("train", 3, ["plan"]),\n    ("fix", 1, ["buy", "train"]),\n]\nend = {}\nfor name, days, needs in tasks:\n    start = max([end[n] for n in needs], default=0)\n    end[name] = start + days\nprint(end["fix"])', ['start = max([end[n] for n in needs], default=0)|', 'end[name] = start + days|'], 'max', 5],
    ['y35', { files: [{ 'jobs.csv': 'asset,hours\nPUMP-01,4\nfan-02,9\n pump-01,3\nFAN-02,1\nLIFT-03,8\n' }, { 'jobs.csv': 'asset,hours\ndoor-04,2\nPUMP-01,5\nDOOR-04,6\n' }], want: [{ 'report.csv': 'asset,hours\nFAN-02,10\nLIFT-03,8\nPUMP-01,7\n' }, { 'report.csv': 'asset,hours\nDOOR-04,8\nPUMP-01,5\n' }] }, CSV + 'hours = {}\n¦', CSV + 'hours = {}\nwith open("jobs.csv") as f:\n    for row in csv.DictReader(f):\n        a = row["asset"].strip().upper()\n        hours[a] = hours.get(a, 0) + int(row["hours"])\nwith open("report.csv", "w", newline="") as f:\n    out = csv.writer(f)\n    out.writerow(["asset", "hours"])\n    for a in sorted(hours, key=hours.get, reverse=True):\n        out.writerow([a, hours[a]])', ['with open("jobs.csv") as f:\n    |', ROW, 'a = row["asset"].strip().upper()|', 'hours[a] = hours.get(a, 0) + int(row["hours"])|', 'with open("report.csv", "w", newline="") as f:\n    |', 'out = csv.writer(f)|', 'out.writerow(["asset", "hours"])|', 'for a in sorted(hours, key=hours.get, reverse=True):\n    |', 'out.writerow([a, hours[a]])|'], 'report', 5]
  ].map(function (r, i) {
    var at = r[2].indexOf('¦'), d = r[1], win = { y25: 'winPyd', y35: 'winPyd2' }[r[0]] || '';
    return { id: r[0], web: true, py: true, pyd: true, part: i < 10 ? 2 : 3, kind: 'pyd', files: d.files || [{}, {}], vary: d.vary || null, want: d.want.map(function (w) { return typeof w === 'string' ? { out: w, saved: {} } : { out: '', saved: w }; }),
      starter: r[2].replace('¦', ''), solution: r[3], keys: r[4], tag: r[5], planet: r[6], par: P.count(r[3]), caret: [at, at], boss: !!win, win: win };
  });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }

  /* งานสองรอบที่ส่งให้ worker: รอบที่สองเปลี่ยนข้อมูล โค้ดเดิมต้องยังตอบถูก */
  function jobs(lv, code) { return [0, 1].map(function (i) { return { code: i && lv.vary ? String(code).replace(lv.vary[0], function () { return lv.vary[1]; }) : code, files: lv.files[i] }; }); }
  function trim(s) { return String(s).replace(/\s+$/, ''); }
  function compare(want, got) { // null = ตรง | {why, v, n, got}
    var a = trim(want.out), b = trim(got.out), f;
    for (f in want.saved) {
      if (!(f in got.saved)) return { why: 'dfile0', v: f };
      if (trim(got.saved[f]) !== trim(want.saved[f])) return !/\n/.test(trim(got.saved[f])) && got.saved[f].replace(/\n/g, '') === want.saved[f].replace(/\n/g, '') ? { why: 'dnl' } : { why: 'dsaved', v: f };
    }
    if (!a || a === b) return null;
    if (!b) return { why: 'dquiet' };
    if (b.replace(/\n+/g, '\n') === a) return { why: 'dblank' };
    var x = a.split('\n'), y = b.split('\n'), i = 0; while (x[i] === y[i]) i++;
    return i >= y.length ? { why: 'dless', v: x[i] } : i >= x.length ? { why: 'dmore', v: y[i] } : { why: 'dprint', n: x[i], got: y[i] };
  }
  /* error ของ Python → {why | key, v, line} */
  function explain(e, code) {
    var m = e.msg, k, line = e.line, out = function (why, v) { return { why: why, v: v, line: line }; };
    if (e.kind === 'KeyError') return out('dkey', m.replace(/^['"]|['"]$/g, ''));
    if (e.kind === 'FileNotFoundError') return out('dnofile', (/'([^']*)'\s*$/.exec(m) || [])[1] || '');
    if (/invalid literal for int/.test(m)) return out('dint', (/: (.*)$/.exec(m) || [])[1]);
    if (/values to unpack/.test(m)) return out('dunpack');
    if (/not writable/.test(m)) return out('dmode');
    if (e.kind === 'TypeError' && /str/.test(m) && /int|concatenate/.test(m)) return out('dtype');
    if (/expected 'except'/.test(m)) return out('dexcept');
    if (e.kind === 'AttributeError' && (k = /has no attribute '(\w+)'/.exec(m))) return out('dattr', k[1]);
    var p = P.explain(e, code); return p ? Object.assign({ why: '', key: p[0], line: line }, p[1]) : out('dother', e.kind + ': ' + m);
  }

  var GIFT = '<svg class="sq-gift sq-ships" viewBox="0 0 220 70" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<g transform="translate(' + (14 + i * 70) + ' 8)"><rect width="50" height="54" rx="12" class="f-hull"/><rect y="14" width="50" height="26" class="' + ['f-jade', 'f-gold', 'f-planet'][i] + '"/><path d="M12 27q10 -10 20 0l6 -5v10l-6 -5q-10 10 -20 0Z" class="f-white"/></g>'; }).join('') + '</svg>';
  function stage(host, lv, run) { // run(งาน) → [{out, saved, error}] | 'load' | 'loop'
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function sheet(got) { // ต้องได้อะไร ได้อะไร
      var t = lang(), w = lv.want[0], file = Object.keys(w.saved)[0], a = trim(file ? w.saved[file] : w.out).split('\n'), b = got ? trim(file ? got.saved[file] || '' : got.out).split('\n') : [], rows = [];
      for (var i = 0; i < Math.max(a.length, Math.min(b.length, 40)); i++) rows.push([a[i] == null ? '' : a[i]].concat(got ? [b[i] == null || b[i] === '' ? '—' : b[i]] : []));
      return { cols: [file ? t.dwantin.replace('{v}', file) : t.dwant].concat(got ? [t.dgot] : []), rows: rows, marks: got && rows.map(function (r) { return r[0] === r[1] ? 'good' : 'bad'; }) };
    }
    return root.CodeSpaceScreen(host, {
      pages: ['want'].concat(Object.keys(lv.files[0])), label: function (n) { return n === 'want' ? lang().dgoal : n; }, page: function (n) { return n === 'want' ? sheet() : { text: lv.files[0][n] }; }, out: TEXT, outKey: 'dresult', noneKey: 'dresult', gift: lv.id === 'y25' ? GIFT : '',
      /* → ดาว: 1 ตรงทุกบรรทัด / 2 ถูกกับข้อมูลอีกชุด / 4 ไม่เกิน par */
      check: async function (code) {
        var n = P.count(code), no = function (bad) { return { pass: false, stars: 0, commands: n, bad: bad }; }; if (!n) return no({ why: '', key: 'eEmpty' });
        var r = await run(jobs(lv, code)); if (r === 'load') return no({ why: 'dload' }); if (r === 'loop') return no({ why: '', key: 'eLong' });
        var bad = r[0].error ? explain(r[0].error, code) : compare(lv.want[0], r[0]), wide = !bad && !r[1].error && !compare(lv.want[1], r[1]);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: r[0].error && !r[0].out ? null : sheet(r[0]) };
      }
    });
  }

  var TEXT = {
    th: {
      pypart1: 'Bolt พูด Python', pypart2: 'ห้องเสบียง', winPyd: 'สมุดเสบียงเรียบร้อยแล้ว', dgoal: 'เป้าหมาย', dresult: 'ผลลัพธ์', dwant: 'ต้องพิมพ์', dwantin: 'ใน {v} ต้องมี', dgot: 'ได้', gPyd: 'ตรงทุกบรรทัด',
      y16: 'ปลาเหลือกี่ตัว', y17: 'นมมาส่ง', y18: 'ไล่ดูทุกอย่าง', y19: 'ป้ายเขียนไม่เรียบร้อย', y20: 'แยกชื่อกับจำนวน', y21: 'เปิดไฟล์เสบียง', y22: 'ตัวเลขที่อ่านไม่ออก', y23: 'Nibs กินอะไรบ่อย', y24: 'จดใส่ไฟล์', y25: 'ท่อข้อมูลเส้นแรก',
      y16b: '`stock` เก็บของเป็นคู่ คือชื่อกับจำนวน แบบนี้เรียกว่า dictionary หยิบจำนวนด้วยชื่อ เช่น `stock["water"]` พิมพ์จำนวนปลาออกมา',
      y17b: 'นมมาส่ง 3 กล่อง ใส่ลงใน `stock` ด้วย `stock["ชื่อ"] = จำนวน` ถ้ายังไม่มีชื่อนั้น Python จะเพิ่มให้ ใช้ชื่อ `milk`',
      y18b: '`stock.items()` ให้ชื่อกับจำนวนมาทีละคู่ วนด้วย `for name, n in stock.items():` แล้วพิมพ์ทั้งสองค่า',
      y19b: 'ป้ายนี้มีช่องว่างเกินและตัวใหญ่ปนตัวเล็ก `.strip()` ตัดช่องว่างหัวท้าย `.lower()` ทำเป็นตัวเล็ก ทำให้สะอาดแล้วพิมพ์',
      y20b: '`.split(",")` ตัดข้อความตรงจุลภาคเป็นรายการ จำนวนที่ได้ยังเป็นข้อความ ต้องแปลงด้วย `int()` ก่อน มีของมาเพิ่ม 1 พิมพ์จำนวนใหม่',
      y21b: 'เสบียงจริงจดไว้ใน `stock.txt` `with open(...)` เปิดไฟล์ให้และปิดเอง วนอ่านทีละบรรทัดแล้วพิมพ์ ท้ายบรรทัดมีตัวขึ้นบรรทัดใหม่ติดมา ตัดด้วย `.strip()`',
      y22b: 'บางบรรทัดไม่ใช่ตัวเลข `int()` จะพังทั้งโปรแกรม `try` ลองทำก่อน ถ้าพังให้ไปทำใน `except ValueError:` ตรงนั้นพิมพ์ `bad` กับชื่อ แล้วไปต่อ',
      y23b: 'นับว่าแต่ละอย่างถูกกินกี่ครั้ง `count.get(name, 0)` หยิบจำนวนเดิม ถ้ายังไม่เคยมีจะได้ 0 บวก 1 แล้วเก็บกลับที่ `count[name]`',
      y24b: 'เปิดไฟล์ด้วย `"w"` เพื่อเขียน จดทีละบรรทัดด้วย `f.write()` ข้อความที่ขึ้นต้นด้วย `f` ใส่ค่าใน `{ }` ได้ และ `\\n` คือขึ้นบรรทัดใหม่',
      y25b: 'รวมทุกอย่าง อ่าน `raw.txt` ทำชื่อเป็นตัวเล็ก รวมยอดของที่ชื่อเดียวกัน แล้วเขียนลง `clean.txt` งานแบบ อ่าน จัดระเบียบ เก็บ คืองานหลักของคนทำข้อมูล',
      y16h1: 'ใส่ stock["fish"] ในวงเล็บของ print', y16h2: 'print(stock["fish"])', y17h1: 'ชื่ออยู่ในวงเล็บเหลี่ยมและเครื่องหมายคำพูด', y17h2: 'stock["milk"] = 3',
      y18h1: 'พิมพ์สองค่าในคำสั่งเดียวได้ คั่นด้วยจุลภาค', y18h2: 'ใต้ for ใส่ print(name, n)', y19h1: 'ต่อคำสั่งกันได้เลย ทำจากซ้ายไปขวา', y19h2: 'name = line.strip().lower() แล้ว print(name)',
      y20h1: 'ลำดับเริ่มจาก 0 จำนวนจึงอยู่ที่ parts[1]', y20h2: 'parts = line.split(",") แล้ว n = int(parts[1]) แล้ว print(n + 1)', y21h1: 'ใช้ for line in f: ข้างใน with', y21h2: 'for line in f: แล้วย่อหน้า print(line.strip())',
      y22h1: 'except อยู่ตรงแนวกับ try', y22h2: 'except ValueError: แล้วย่อหน้า print("bad", name)', y23h1: 'จำนวนใหม่ = จำนวนเดิม + 1', y23h2: 'count[name] = count.get(name, 0) + 1',
      y24h1: 'หนึ่งบรรทัดคือชื่อ จุลภาค จำนวน แล้วขึ้นบรรทัดใหม่', y24h2: 'f.write(f"{name},{n}\\n")', y25h1: 'แบ่งเป็นสองช่วง: อ่านแล้วรวมใน stock จบแล้วย่อหน้าออก ค่อยเปิดไฟล์ใหม่มาเขียน', y25h2: 'ช่วงแรกคล้ายด่าน 23 แต่บวก int(n) ช่วงหลังเหมือนด่าน 24',
      pypart3: 'ห้องซ่อมบำรุง', winPyd2: 'กัปตันได้รายงานซ่อมบำรุงแล้ว',
      y26: 'เปิดตารางงาน', y27: 'งานที่ยังไม่เสร็จ', y28: 'เลยกำหนดกี่วัน', y29: 'รวมไฟล์หลายเดือน', y30: 'รหัสซ้ำที่เขียนไม่เหมือนกัน', y31: 'เครื่องไหนเสียบ่อย', y32: 'เรียงจากหยุดนานสุด', y33: 'ซ่อมนานแค่ไหน', y34: 'งานเสร็จวันไหน', y35: 'รายงานรายเดือน',
      y26b: 'ตารางจาก Excel มักส่งกันเป็นไฟล์ `.csv` `csv.DictReader(f)` อ่านให้ทีละแถว หยิบช่องด้วยชื่อหัวตาราง เช่น `row["id"]` พิมพ์ `asset` ของทุกแถว',
      y27b: 'ช่อง `done` ที่ว่างแปลว่างานยังไม่เสร็จ พิมพ์ `id` กับ `asset` เฉพาะแถวที่ `done` เป็น `""`',
      y28b: 'วันที่ลบกันได้ `(today - due).days` คือจำนวนวันที่เลยกำหนด ถ้าติดลบแปลว่ายังไม่ถึง พิมพ์ `id` กับจำนวนวัน เฉพาะงานที่เลยแล้ว',
      y29b: 'งานแต่ละเดือนอยู่คนละไฟล์ วนเปิดทีละไฟล์ แล้วใช้ `rows += list(...)` ต่อทุกแถวเข้าใน `rows` รายการเดียว',
      y30b: '`set()` เก็บของไม่ซ้ำ ถ้า `code` อยู่ใน `seen` แล้ว แปลว่าซ้ำ ให้พิมพ์ออกมา แล้วเพิ่มทุกรหัสด้วย `seen.add(code)`',
      y31b: '`Counter(names)` นับให้ทันทีว่าแต่ละชื่อมีกี่ครั้ง `.most_common(2)` ให้สองอันดับแรก พิมพ์ชื่อกับจำนวน',
      y32b: '`rows.sort()` เรียงแถว `key=lambda r: ...` บอกว่าดูค่าไหน ชั่วโมงในไฟล์เป็นข้อความ ต้องใช้ `int()` และ `reverse=True` คือมากไปน้อย',
      y33b: 'เดือนนี้มี 720 ชั่วโมง `repairs` คือเวลาซ่อมแต่ละครั้ง MTTR คือเวลาซ่อมเฉลี่ย MTBF คือเวลาที่เครื่องเดินได้หารด้วยจำนวนครั้งที่เสีย',
      y34b: 'แต่ละงานมีชื่อ จำนวนวัน และงานที่ต้องเสร็จก่อน งานเริ่มได้เมื่อตัวที่ช้าที่สุดเสร็จ หาได้ด้วย `max()` แล้วเก็บวันเสร็จลงใน `end`',
      y35b: 'กัปตันขอรายงาน อ่าน `jobs.csv` รวมชั่วโมงของรหัสเดียวกัน เรียงมากไปน้อย แล้วเขียน `report.csv` ด้วย `csv.writer` แถวแรกเป็นหัวตาราง',
      y26h1: 'for อยู่ใน with และ print อยู่ใน for', y26h2: 'for row in csv.DictReader(f): แล้วย่อหน้า print(row["asset"])', y27h1: 'ข้อความว่างคือเครื่องหมายคำพูดสองตัวติดกัน', y27h2: 'if row["done"] == "": แล้วย่อหน้า print(row["id"], row["asset"])',
      y28h1: 'เก็บจำนวนวันไว้ใน late ก่อน แล้วค่อยเช็กว่ามากกว่า 0', y28h2: 'late = (today - due).days แล้ว if late > 0: print(row["id"], late)', y29h1: 'for ชั้นนอก with ชั้นใน', y29h2: 'for name in ["jan.csv", "feb.csv"]: with open(name) as f: rows += list(csv.DictReader(f))',
      y30h1: 'เช็กก่อนแล้วค่อย add ถ้า add ก่อนทุกตัวจะซ้ำหมด', y30h2: 'if code in seen: print(code) แล้วย่อหน้าออก seen.add(code)', y31h1: 'most_common ให้มาทีละคู่ คือชื่อกับจำนวน', y31h2: 'count = Counter(names) แล้ว for name, n in count.most_common(2): print(name, n)',
      y32h1: 'ถ้าไม่ใช้ int() ข้อความ "9" จะมากกว่า "12"', y32h2: 'rows.sort(key=lambda r: int(r["hours"]), reverse=True)', y33h1: 'เวลาที่เครื่องเดินได้ = month - sum(repairs)', y33h2: 'mttr = sum(repairs) / len(repairs) และ mtbf = (month - sum(repairs)) / len(repairs)',
      y34h1: 'งานแรกไม่ต้องรอใคร default=0 จึงให้เริ่มวันที่ 0', y34h2: 'start = max([end[n] for n in needs], default=0) แล้ว end[name] = start + days', y35h1: 'ช่วงแรกเหมือนด่าน 25 ช่วงหลังเปิดไฟล์ใหม่ เขียนหัวตาราง แล้ววนเขียนทีละแถว', y35h2: 'for a in sorted(hours, key=hours.get, reverse=True): out.writerow([a, hours[a]])',
      wdload: 'โหลด Python ไม่ได้ ตรวจอินเทอร์เน็ตแล้วกดรันอีกครั้ง', wdkey: 'ไม่มีชื่อ {v} เก็บไว้ ลองดูตัวสะกด', wdnofile: 'ไม่มีไฟล์ {v} ในเครื่อง', wdint: 'แปลง {v} เป็นตัวเลขไม่ได้', wdunpack: 'จำนวนชื่อกับจำนวนค่าไม่เท่ากัน ลองดู .split(",") หรือ .items()', wdmode: 'ไฟล์นี้เปิดมาอ่าน ถ้าจะเขียนต้องเปิดด้วย "w"', wdtype: 'ข้อความกับตัวเลขใช้ด้วยกันตรงๆ ไม่ได้ แปลงด้วย int() ก่อน', wdexcept: 'มี try แล้วต้องมี except ตรงแนวเดียวกัน', wdattr: 'ใช้ .{v} กับค่านี้ไม่ได้ ลองดูตัวสะกด', wdother: 'Python บอกว่า {v}',
      wdquiet: 'ยังไม่มีอะไรพิมพ์ออกมา', wdblank: 'มีบรรทัดว่างเกินมา ตัดท้ายบรรทัดด้วย .strip()', wdprint: 'พิมพ์ {got} แต่ต้องเป็น {n}', wdless: 'ยังขาด {v}', wdmore: 'พิมพ์เกินมา {v}', wdfile0: 'ยังไม่มีไฟล์ {v}', wdsaved: 'ข้อความใน {v} ยังไม่ตรง', wdnl: 'ทุกอย่างติดกันเป็นบรรทัดเดียว เติม \\n ท้ายข้อความ'
    },
    en: {
      pypart1: 'Bolt speaks Python', pypart2: 'The pantry', winPyd: 'The pantry log is in order', dgoal: 'Goal', dresult: 'Result', dwant: 'Should print', dwantin: '{v} should hold', dgot: 'You got', gPyd: 'Every line matches',
      y16: 'How many fish', y17: 'Milk delivery', y18: 'Go through it all', y19: 'A messy label', y20: 'Split name and number', y21: 'Open the pantry file', y22: 'A number no one can read', y23: 'What Nibs eats most', y24: 'Write it to a file', y25: 'The first data pipeline',
      y16b: '`stock` keeps pairs of a name and a number. This is a dictionary. Use the name to get the number, like `stock["water"]`. Print how many fish there are.',
      y17b: '3 boxes of milk arrived. Put them in `stock` with `stock["name"] = number`. If the name is new, Python adds it. Use the name `milk`.',
      y18b: '`stock.items()` gives one name and number at a time. Loop with `for name, n in stock.items():` and print both.',
      y19b: 'This label has extra spaces and mixed capitals. `.strip()` cuts the spaces at both ends, and `.lower()` makes the letters small. Clean it, then print it.',
      y20b: '`.split(",")` cuts text at the comma and gives a list. The number is still text, so turn it into a number with `int()`. One more arrived. Print the new number.',
      y21b: 'The real log is in `stock.txt`. `with open(...)` opens the file and closes it for you. Print it line by line. Each line ends with a line break, so cut it off with `.strip()`.',
      y22b: 'Some lines do not hold a number, and `int()` would stop the whole program. `try` attempts it, and `except ValueError:` runs if it fails. There, print `bad` and the name, then carry on.',
      y23b: 'Count how often each food was eaten. `count.get(name, 0)` gets the old number, or 0 if there is none. Add 1 and store it back in `count[name]`.',
      y24b: 'Open a file with `"w"` to write. Add one line at a time with `f.write()`. Text that starts with `f` can hold values in `{ }`, and `\\n` starts a new line.',
      y25b: 'Put it all together. Read `raw.txt`, make the names lowercase, add up items with the same name, and write `clean.txt`. Read, tidy, store: this is the core job of people who work with data.',
      y16h1: 'Put stock["fish"] inside the brackets of print.', y16h2: 'print(stock["fish"])', y17h1: 'The name goes in square brackets and quote marks.', y17h2: 'stock["milk"] = 3',
      y18h1: 'One print can show two values with a comma between them.', y18h2: 'Under for put print(name, n)', y19h1: 'You can chain them. They run from left to right.', y19h2: 'name = line.strip().lower() then print(name)',
      y20h1: 'Counting starts at 0, so the number is parts[1].', y20h2: 'parts = line.split(",") then n = int(parts[1]) then print(n + 1)', y21h1: 'Use for line in f: inside the with.', y21h2: 'for line in f: and indent print(line.strip()) under it.',
      y22h1: 'except lines up with try.', y22h2: 'except ValueError: and indent print("bad", name) under it.', y23h1: 'New number = old number + 1', y23h2: 'count[name] = count.get(name, 0) + 1',
      y24h1: 'One line is the name, a comma, the number, then a line break.', y24h2: 'f.write(f"{name},{n}\\n")', y25h1: 'Do it in two stages: read and add up in stock, then step out of the indent and open the new file to write.', y25h2: 'The first stage is like level 23 but adds int(n). The second is like level 24.',
      pypart3: 'The maintenance bay', winPyd2: 'The captain has the maintenance report',
      y26: 'Open the job table', y27: 'Jobs not done yet', y28: 'How many days late', y29: 'Join the monthly files', y30: 'Same code, written differently', y31: 'What breaks most', y32: 'Longest stop first', y33: 'How long to fix', y34: 'When will it finish', y35: 'The monthly report',
      y26b: 'Tables from Excel are often shared as `.csv` files. `csv.DictReader(f)` reads one row at a time. Get a cell by its column name, like `row["id"]`. Print the `asset` of every row.',
      y27b: 'An empty `done` cell means the job is not finished. Print `id` and `asset` only for rows where `done` is `""`.',
      y28b: 'Dates can be subtracted. `(today - due).days` is how many days late a job is, and below 0 means it is not due yet. Print `id` and the days for late jobs only.',
      y29b: 'Each month has its own file. Open them one by one and use `rows += list(...)` to add every row to one list, `rows`.',
      y30b: '`set()` keeps things without repeats. If `code` is already in `seen`, it is a repeat, so print it. Then add every code with `seen.add(code)`.',
      y31b: '`Counter(names)` counts how many times each name appears. `.most_common(2)` gives the top two. Print each name and its count.',
      y32b: '`rows.sort()` puts rows in order. `key=lambda r: ...` says which value to look at. Hours in the file are text, so use `int()`. `reverse=True` puts the largest first.',
      y33b: 'This month has 720 hours, and `repairs` holds the length of each repair. MTTR is the average repair time. MTBF is the running time divided by the number of failures.',
      y34b: 'Each task has a name, a number of days, and the tasks that must finish first. It can start when the slowest of those is done, found with `max()`. Store its finish day in `end`.',
      y35b: 'The captain wants a report. Read `jobs.csv`, add up hours for the same code, sort from most to least, and write `report.csv` with `csv.writer`. The first row holds the column names.',
      y26h1: 'The for goes inside with, and print goes inside for.', y26h2: 'for row in csv.DictReader(f): and indent print(row["asset"]) under it.', y27h1: 'Empty text is two quote marks together.', y27h2: 'if row["done"] == "": and indent print(row["id"], row["asset"]) under it.',
      y28h1: 'Keep the days in late first, then check that it is above 0.', y28h2: 'late = (today - due).days then if late > 0: print(row["id"], late)', y29h1: 'The for is outside and the with is inside.', y29h2: 'for name in ["jan.csv", "feb.csv"]: with open(name) as f: rows += list(csv.DictReader(f))',
      y30h1: 'Check first, then add. If you add first, everything looks like a repeat.', y30h2: 'if code in seen: print(code), then step out and use seen.add(code)', y31h1: 'most_common gives pairs of a name and a count.', y31h2: 'count = Counter(names) then for name, n in count.most_common(2): print(name, n)',
      y32h1: 'Without int(), the text "9" is larger than "12".', y32h2: 'rows.sort(key=lambda r: int(r["hours"]), reverse=True)', y33h1: 'Running time = month - sum(repairs)', y33h2: 'mttr = sum(repairs) / len(repairs) and mtbf = (month - sum(repairs)) / len(repairs)',
      y34h1: 'The first task waits for nothing, so default=0 lets it start on day 0.', y34h2: 'start = max([end[n] for n in needs], default=0) then end[name] = start + days', y35h1: 'The first stage is like level 25. Then open the new file, write the column names, and loop to write each row.', y35h2: 'for a in sorted(hours, key=hours.get, reverse=True): out.writerow([a, hours[a]])',
      wdload: 'Python could not load. Check the internet connection, then press Run again.', wdkey: 'There is no {v} stored. Check the spelling.', wdnofile: 'There is no file called {v}.', wdint: '{v} cannot become a number.', wdunpack: 'The number of names and values is different. Check .split(",") or .items().', wdmode: 'This file was opened for reading. Open it with "w" to write.', wdtype: 'Text and numbers do not mix directly. Use int() first.', wdexcept: 'A try needs an except lined up with it.', wdattr: '.{v} does not work on this value. Check the spelling.', wdother: 'Python says: {v}',
      wdquiet: 'Nothing was printed.', wdblank: 'There are extra blank lines. Cut the end of each line with .strip().', wdprint: 'It printed {got}, but it should be {n}.', wdless: '{v} is missing.', wdmore: '{v} should not be there.', wdfile0: 'There is no {v} yet.', wdsaved: 'The text in {v} is not right yet.', wdnl: 'Everything is on one line. Add \\n at the end of the text.'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, jobs: jobs, compare: compare, explain: explain, stage: stage };
});
