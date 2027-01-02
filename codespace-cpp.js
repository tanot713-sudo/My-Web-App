/* codespace-cpp.js — ชุด C++ ของเกม Homeward: สถานีเติมเชื้อเพลิง · รันด้วย codespace-cpp-run.js (ในเบราว์เซอร์ ไม่ใช้เน็ต) · กฎ: docs/rules/codespace.md
   build/inspect/compare ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'), require('./codespace-cpp-run.js'));
  else root.CodeSpaceCpp = factory(root, root.CodeSpace, root.CodeSpaceCppRun);
})(typeof self !== 'undefined' ? self : this, function (root, C, J) {
  'use strict';
  var SHIP = 'struct Ship {\n  string name;\n  int fuel;\n};\n';
  /* [id, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, การเรียกบนจอ [ที่โชว์, คำตอบ, โค้ดจริงถ้าไม่เหมือนที่โชว์], การเรียกอีกชุด (ดาวที่ 2), คำที่สอน, สีดาว, จุดเคอร์เซอร์: ข้อความที่อยู่ก่อนหน้า, ข้อความที่เลือกไว้ให้พิมพ์ทับ]
     ด่านแรกผู้เล่นเห็นโปรแกรมเต็ม · ด่านต่อไปเขียนฟังก์ชันหรือ struct (build ใส่ #include กับ main ให้) */
  var LEVELS = [
    ['c1', '#include <iostream>\nusing namespace std;\n\nint main() {\n  \n}', '#include <iostream>\nusing namespace std;\n\nint main() {\n  cout << "Hello crew" << endl;\n}', ['cout << "|" << endl;', 'Hello crew'], [['cout', 'Hello crew']], [], 'cout', 1, 'main() {\n  '],
    ['c2', 'int fuel() {\n  \n  return tank;\n}', 'int fuel() {\n  int tank = 100;\n  return tank;\n}', ['int ', 'tank', ' = 100;'], [['fuel()', '100']], [], 'int', 1, 'fuel() {\n  '],
    ['c3', 'double half(int n) {\n  return n / 2;\n}', 'double half(int n) {\n  return n / 2.0;\n}', ['2.0'], [['half(7)', '3.5'], ['half(4)', '2']], [['half(1)', '0.5'], ['half(-3)', '-1.5']], 'double', 2, 'n / ', '2'],
    ['c4', 'string light(int fuel) {\n  if () {\n    return "red";\n  }\n  return "green";\n}', 'string light(int fuel) {\n  if (fuel < 20) {\n    return "red";\n  }\n  return "green";\n}', ['fuel', ' < ', '20'], [['light(5)', 'red'], ['light(80)', 'green'], ['light(20)', 'green']], [['light(19)', 'red'], ['light(0)', 'red']], 'if', 2, 'if ('],
    ['c5', 'int pump(int n) {\n  int sum = 0;\n  \n  return sum;\n}', 'int pump(int n) {\n  int sum = 0;\n  for (int i = 1; i <= n; i++) {\n    sum += i;\n  }\n  return sum;\n}', ['for (int i = 1; i <= n; i++) {\n  |\n}', 'sum += i;|'], [['pump(3)', '6'], ['pump(1)', '1']], [['pump(10)', '55'], ['pump(0)', '0']], 'for', 3, 'sum = 0;\n  '],
    ['c6', 'int total(vector<int> tanks) {\n  int sum = 0;\n  \n  return sum;\n}', 'int total(vector<int> tanks) {\n  int sum = 0;\n  for (int t : tanks) {\n    sum += t;\n  }\n  return sum;\n}', ['for (int t : tanks) {\n  |\n}', 'sum += t;|'], [['total({5, 3, 2})', '10'], ['total({7})', '7']], [['total({})', '0', 'total(vector<int>{})'], ['total({4, -4, 1})', '1']], 'vector', 3, 'sum = 0;\n  '],
    ['c7', 'void fill(int tank) {\n  tank = 100;\n}', 'void fill(int& tank) {\n  tank = 100;\n}', ['int&'], [['tank = 30, fill(tank)', '100', 'after(30)'], ['tank = 0, fill(tank)', '100', 'after(0)']], [], '&', 4, 'fill(', 'int'],
    ['c8', 'void fill(int* tank) {\n  \n}', 'void fill(int* tank) {\n  if (tank != nullptr) {\n    *tank = 100;\n  }\n}', ['if (tank != nullptr) {\n  |\n}', '*tank = 100;|'], [['tank = 30, fill(&tank)', '100', 'after(30)'], ['fill(nullptr)', 'ok', 'none()']], [], '*', 4, 'tank) {\n  '],
    ['c9', 'struct Ship {\n  string name;\n  \n};', 'struct Ship {\n  string name;\n  int fuel;\n};', ['int ', 'fuel', ';'], [['Ship{"Nut", 30}.name', 'Nut'], ['Ship{"Nut", 30}.fuel', '30']], [], 'struct', 5, 'name;\n  '],
    ['c10', SHIP + '\nint refuel(vector<Ship>& dock) {\n  int count = 0;\n  \n  return count;\n}', SHIP + '\nint refuel(vector<Ship>& dock) {\n  int count = 0;\n  for (Ship& s : dock) {\n    if (s.fuel < 50) {\n      s.fuel = 100;\n      count++;\n    }\n  }\n  return count;\n}', ['for (Ship& s : dock) {\n  |\n}', 'if (s.fuel < 50) {\n  |\n}', 's.fuel = 100;|', 'count++;|'],
      [['dock = 20, 80, 40, refuel(dock)', '2', 'refueled(20, 80, 40)'], ['dock', '100, 80, 100', 'docked(20, 80, 40)']], [['', '0', 'refueled(50, 90, 60)'], ['', '100, 100, 50', 'docked(0, 49, 50)']], 'Ship&', 5, 'count = 0;\n  ']
  ].map(function (r, i, all) { var at = r[1].indexOf(r[8]) + r[8].length; return { id: r[0], web: true, cpp: true, kind: 'cpp', starter: r[1], solution: r[2], keys: r[3], calls: r[4], more: r[5], tag: r[6], planet: r[7], par: C.countCommands(r[2]), caret: [at, at + (r[9] || '').length], boss: i === all.length - 1 }; });

  /* ครอบโค้ดผู้เล่นเป็นโปรแกรมเต็มที่ g++ จริงคอมไพล์ได้ (เทสต์ใช้เทียบ) · PRE ดันเลขบรรทัดลง inspect หักคืนให้ */
  var MARK = '@@', PRE = '#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n', AFTER = 'int after(int tank) { ', HELP = {
    c7: AFTER + 'fill(tank); return tank; }', c8: AFTER + 'fill(&tank); return tank; } string none() { fill(nullptr); return "ok"; }',
    c10: 'vector<Ship> three(int a, int b, int c) { return {{"Nut", a}, {"Bolt", b}, {"Gear", c}}; } int refueled(int a, int b, int c) { vector<Ship> d = three(a, b, c); return refuel(d); } string docked(int a, int b, int c) { vector<Ship> d = three(a, b, c); refuel(d); return to_string(d[0].fuel) + ", " + to_string(d[1].fuel) + ", " + to_string(d[2].fuel); }'
  };
  function build(lv, code) {
    if (lv.id === 'c1') return code;
    return PRE + code + '\n' + (HELP[lv.id] || '') + ' int main() {' + lv.calls.concat(lv.more).map(function (c) { return ' cout << "' + MARK + '" << ' + (c[2] || c[0]) + ' << endl;'; }).join('') + ' }\n';
  }
  /* → {got: [คำตอบ], error} · error.line อยู่นอกโค้ดผู้เล่น = 0 */
  function inspect(lv, code) {
    var r = J.run(build(lv, code)), out = r.out.split('\n').filter(Boolean), e = r.error, one = lv.id === 'c1', got = one ? [out.join('\n')] : out.filter(function (l) { return l.indexOf(MARK) === 0; }).map(function (l) { return l.slice(MARK.length); });
    if (e) { e = Object.assign({}, e); if (!one) e.line -= 4; if (e.line < 0 || e.line > String(code).split('\n').length) e.line = 0; if (lv.id === 'c9' && !e.line && e.why === 'cargs') e = { why: 'cnomember', v: 'fuel', got: 'Ship', line: 0 }; } // ยังไม่ได้เพิ่ม fuel = พังที่โค้ดตรวจ ผู้เล่นมองไม่เห็น
    return { got: got, error: e };
  }
  function compare(calls, got) { for (var i = 0; i < calls.length; i++) if (got[i] !== calls[i][1]) return got[i] == null || got[i] === '' ? { why: 'cquiet' } : { why: 'cwrong', v: calls[i][0] || calls[i][2], n: calls[i][1], got: got[i] }; return null; }

  var TANK = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><rect x="30" y="16" width="60" height="90" rx="28" class="f-hull"/><rect x="30" y="48" width="60" height="12" class="f-gold"/><rect x="50" y="6" width="20" height="14" rx="5" class="f-dark"/><rect x="52" y="68" width="16" height="28" rx="8" class="f-dark"/><rect x="55" y="74" width="10" height="19" rx="5" class="f-jade"/><path d="M36 102L24 114H44ZM84 102L96 114H76Z" class="f-gold"/></svg>';
  function stage(host, lv) {
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function sheet(got) { var t = lang(); return { cols: [t.ccallh, t.cneed].concat(got ? [t.cgot] : []), rows: lv.calls.map(function (c, i) { return c.slice(0, 2).concat(got ? [got[i] || '—'] : []); }), marks: got && lv.calls.map(function (c, i) { return got[i] === c[1] ? 'good' : 'bad'; }) }; }
    return root.CodeSpaceScreen(host, {
      pages: ['tanks'], label: function () { return lang().ccallh; }, page: function () { return sheet(); }, out: TEXT, outKey: 'cresult', gift: lv.boss ? TANK : '',
      /* ดาว: 1 ได้ค่าถูกทุกแถว · 2 ถูกกับค่าอีกชุด (ด่านที่ไม่มีอีกชุดได้พร้อมดาวแรก) · 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'cempty' } };
        var r = inspect(lv, code), k = lv.calls.length, bad = compare(lv.calls, r.got); if (r.error && (bad || r.got.length < k)) bad = r.error; // พังเฉพาะค่าชุดที่สอง = ผ่านแต่ไม่ได้ดาวที่ 2
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (r.error || compare(lv.more, r.got.slice(k)) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.got.length ? sheet(r.got) : null };
      }
    });
  }

  var TEXT = {
    th: {
      setcpp: 'C++', cresult: 'ผลลัพธ์', ccallh: 'เรียก', cneed: 'ต้องได้', cgot: 'ได้', gTanks: 'ค่าถูกทุกแถว', winCpp: 'สถานีเติมเชื้อเพลิงพร้อมแล้ว',
      c1: 'เปิดสถานี', c2: 'ถังแรก', c3: 'แบ่งครึ่ง', c4: 'ไฟเตือน', c5: 'ปั๊มทีละรอบ', c6: 'รวมทุกถัง', c7: 'ถังจริงหรือสำเนา', c8: 'ที่อยู่ของถัง', c9: 'ใบข้อมูลยาน', c10: 'เติมทั้งลาน',
      c1b: 'โปรแกรม C++ เริ่มที่ `main` ให้พิมพ์ `Hello crew` ด้วย `cout` เครื่องหมาย `<<` คือส่งของออกจอ และ `endl` คือขึ้นบรรทัดใหม่',
      c2b: 'ก่อนใช้ตัวแปรต้องบอกชนิดก่อน `int` คือเลขจำนวนเต็ม สร้าง `tank` ให้เป็น 100',
      c3b: 'เลขจำนวนเต็มหารกันจะทิ้งทศนิยม `7 / 2` จึงได้ 3 เปลี่ยน `2` ให้เป็นเลขทศนิยม',
      c4b: 'ถังที่มี `fuel` น้อยกว่า 20 ต้องขึ้นไฟแดง เติมเงื่อนไขในวงเล็บของ `if`',
      c5b: 'รอบที่ 1 ปั๊ม 1 ลิตร รอบที่ 2 ปั๊ม 2 ลิตร ไปจนถึงรอบที่ `n` ใช้ `for` บวกทุกรอบเข้า `sum`',
      c6b: '`vector<int>` คือแถวของเลขที่ยาวเท่าไรก็ได้ `for (int t : tanks)` หยิบมาทีละถัง บวกทุกถังเข้า `sum`',
      c7b: '`fill` ได้แค่สำเนาของถัง เติมไปถังจริงก็ไม่เต็ม ใส่ `&` หลัง `int` เพื่อให้ `tank` คือถังใบจริง',
      c8b: '`int*` เก็บที่อยู่ของถัง ส่วน `*tank` คือถังที่อยู่ตรงนั้น เติมให้เป็น 100 แต่ถ้าที่อยู่เป็น `nullptr` แปลว่าไม่มีถัง ต้องไม่แตะ',
      c9b: '`struct` รวมข้อมูลหลายอย่างไว้เป็นชิ้นเดียว เพิ่ม `fuel` ที่เป็นเลขจำนวนเต็มลงในใบของยาน',
      c10b: 'ไล่ดูยานทีละลำใน `dock` ลำที่ `fuel` น้อยกว่า 50 ให้เติมเป็น 100 แล้วนับไว้ ใช้ `Ship&` เพื่อแก้ยานลำจริง',
      c1h1: 'ข้อความอยู่ในเครื่องหมายคำพูดคู่', c1h2: 'cout << "Hello crew" << endl;', c2h1: 'ชนิด แล้วชื่อ แล้ว = ค่า', c2h2: 'int tank = 100;', c3h1: 'เติม .0 ท้ายเลข จะกลายเป็นเลขทศนิยม', c3h2: 'return n / 2.0;', c4h1: 'น้อยกว่าใช้ <', c4h2: 'if (fuel < 20) {',
      c5h1: 'เริ่มที่ 1 และทำจนถึง n จึงใช้ <=', c5h2: 'for (int i = 1; i <= n; i++) { sum += i; }', c6h1: 'ในลูป t คือเชื้อเพลิงของถังใบนั้น', c6h2: 'for (int t : tanks) { sum += t; }', c7h1: 'แก้แค่ในวงเล็บของ fill', c7h2: 'void fill(int& tank) {',
      c8h1: 'ถามก่อนว่า tank ไม่ใช่ nullptr แล้วค่อยเติม', c8h2: 'if (tank != nullptr) { *tank = 100; }', c9h1: 'เขียนแบบเดียวกับบรรทัดของ name', c9h2: 'int fuel;', c10h1: 'มี if อยู่ใน for ใน if มีสองคำสั่ง', c10h2: 'for (Ship& s : dock) { if (s.fuel < 50) { s.fuel = 100; count++; } }',
      wcempty: 'ยังไม่มีโค้ด', wcsyntax: 'เขียนไม่ครบ ลองดูวงเล็บและปีกกา', wcsemi: 'ขาด ; ท้ายบรรทัด', wcbrace: 'ปีกกาปิดไม่ครบ', wcstring: 'ข้อความยังไม่มีเครื่องหมาย " ปิดท้าย', wcquote: 'เครื่องหมาย \' ใช้กับอักษรตัวเดียว ข้อความใช้ "', wcret: 'หน้า {v} ต้องบอกชนิดที่ส่งกลับ',
      wclater: 'เกมนี้ยังรัน {v} ไม่ได้ ลองเขียนแบบอื่น', wcname: 'ไม่รู้จัก {v} ลองดูตัวสะกดและตัวพิมพ์ใหญ่เล็ก', wcvar: 'หน้า {v} ต้องบอกชนิดก่อน เช่น int {v}', wcimport: 'ต้องมี #include {v} ก่อน', wcstd: '{v} อยู่ใน std ให้เขียน std::{v} หรือใส่ using namespace std;', wctype: 'ต้องเป็น {n} แต่ได้ {got}', wcop: 'ใช้ {v} กับ {n} และ {got} ไม่ได้', wcargs: '{v} ต้องรับ {n} ค่า ตอนนี้ส่ง {got}', wctwice: 'มี {v} ซ้ำสองอัน',
      wcconst: '{v} เป็น const เปลี่ยนค่าไม่ได้', wcprivate: '{v} เป็น private ใช้จากข้างนอกไม่ได้', wcvoid: 'คำสั่งนี้ไม่ส่งค่ากลับ เอาไปใช้ต่อไม่ได้', wcreturn: '{v} จบแล้วแต่ยังไม่ได้ return {n}', wcreturnv: 'return ต้องส่ง {n} กลับไปด้วย', wcnoret: 'void ส่งค่ากลับไม่ได้', wcunset: '{v} ยังไม่มีค่า', wcnoinit: '{v} เป็น const ต้องใส่ค่าตั้งแต่แรก', wcindex: '{got} ใช้ [ ] ไม่ได้', wceach: 'วนใน {got} ไม่ได้',
      wcarrow: '{v} เป็นที่อยู่ ใช้ -> แทนจุด', wcdot: '{v} ไม่ใช่ที่อยู่ ใช้จุดแทน ->', wcstar: '{v} เป็น {got} ไม่ใช่ที่อยู่ ใส่ * ข้างหน้าไม่ได้', wcnomember: '{got} ไม่มี {v}', wcnotfn: '{v} ไม่ใช่ฟังก์ชัน', wccall: '{v} เป็นฟังก์ชัน ต้องมี ( ) ต่อท้าย', wcprint: 'cout พิมพ์ {got} ทั้งก้อนไม่ได้', wcprintp: 'ตรงนี้คือที่อยู่ ใส่ * ข้างหน้าเพื่อดูค่า', wcstream: 'cout ใช้ << ไม่ใช่ >>', wcref: 'ตรงนี้ต้องเป็นตัวแปร ไม่ใช่ค่าเฉยๆ', wcrefinit: '{v} ต้องบอกว่าเป็นตัวแปรไหนตั้งแต่แรก', wcassign: 'ฝั่งซ้ายต้องเป็นตัวแปร', wcauto: 'auto ต้องมีค่าให้ดู', wcnarrow: 'ใน { } ใส่ทศนิยมให้ {n} ไม่ได้',
      wcmain: 'ไม่พบ main', wcslow: 'โค้ดวนไม่หยุด', wccrashindex: 'มี {n} ช่อง แต่ขอช่องที่ {got} ช่องแรกคือ 0', wccrashnull: 'ที่อยู่นี้เป็น nullptr ไม่มีของให้ใช้', wccrashzero: 'หารด้วย 0 ไม่ได้', wccrashchange: 'เพิ่มหรือลบของระหว่างที่กำลังวนไม่ได้', wcquiet: 'ยังไม่มีอะไรออกมา', wcwrong: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setcpp: 'C++', cresult: 'Result', ccallh: 'Call', cneed: 'Should be', cgot: 'You got', gTanks: 'Every row is right', winCpp: 'The fuel station is ready',
      c1: 'Open the station', c2: 'The first tank', c3: 'Split in half', c4: 'Warning light', c5: 'Pump by rounds', c6: 'Add up the tanks', c7: 'Real tank or copy', c8: 'Where the tank is', c9: 'Ship card', c10: 'Fill the whole dock',
      c1b: 'A C++ program starts at `main`. Print `Hello crew` with `cout`. The `<<` sends things to the screen, and `endl` starts a new line.',
      c2b: 'Say the type before you use a variable. `int` is a whole number. Make `tank` and set it to 100.',
      c3b: 'Dividing whole numbers drops the decimals, so `7 / 2` gives 3. Turn the `2` into a decimal number.',
      c4b: 'A tank with `fuel` below 20 needs a red light. Fill in the condition inside the `if` parentheses.',
      c5b: 'Round 1 pumps 1 litre, round 2 pumps 2, and so on up to round `n`. Use `for` to add every round to `sum`.',
      c6b: 'A `vector<int>` is a row of numbers of any length. `for (int t : tanks)` picks one tank at a time. Add each one to `sum`.',
      c7b: '`fill` only gets a copy, so the real tank stays empty. Put `&` after `int` to make `tank` the real one.',
      c8b: 'An `int*` holds the address of a tank, and `*tank` is the tank at that address. Set it to 100. If the address is `nullptr`, there is no tank, so leave it alone.',
      c9b: 'A `struct` keeps several facts together. Add `fuel`, a whole number, to the ship card.',
      c10b: 'Visit each ship in `dock`. If its `fuel` is below 50, set it to 100 and count it. Use `Ship&` to change the real ship.',
      c1h1: 'Text goes in double quote marks.', c1h2: 'cout << "Hello crew" << endl;', c2h1: 'Type, then name, then = value.', c2h2: 'int tank = 100;', c3h1: 'Add .0 to make a decimal number.', c3h2: 'return n / 2.0;', c4h1: 'Less than is <.', c4h2: 'if (fuel < 20) {',
      c5h1: 'Start at 1 and include n, so use <=.', c5h2: 'for (int i = 1; i <= n; i++) { sum += i; }', c6h1: 'Inside the loop, t is the fuel in that tank.', c6h2: 'for (int t : tanks) { sum += t; }', c7h1: 'Only change the part inside the fill parentheses.', c7h2: 'void fill(int& tank) {',
      c8h1: 'First ask if tank is not nullptr, then fill it.', c8h2: 'if (tank != nullptr) { *tank = 100; }', c9h1: 'Write it like the name line.', c9h2: 'int fuel;', c10h1: 'Put an if inside a for. The if holds two commands.', c10h2: 'for (Ship& s : dock) { if (s.fuel < 50) { s.fuel = 100; count++; } }',
      wcempty: 'There is no code yet.', wcsyntax: 'Something is missing. Check the parentheses and braces.', wcsemi: 'A ; is missing at the end of the line.', wcbrace: 'A closing brace is missing.', wcstring: 'The text has no closing " mark.', wcquote: 'The \' mark is for one letter. Text needs ".', wcret: 'Say what type {v} returns, before its name.',
      wclater: 'This game cannot run {v} yet. Try another way.', wcname: '{v} is not known. Check the spelling and capital letters.', wcvar: 'Say the type of {v} first, like int {v}.', wcimport: 'Add #include {v} first.', wcstd: '{v} lives in std. Write std::{v}, or add using namespace std;', wctype: 'It should be {n}, but it is {got}.', wcop: '{v} does not work with {n} and {got}.', wcargs: '{v} takes {n} values. You sent {got}.', wctwice: 'There are two of {v}.',
      wcconst: '{v} is const, so it cannot change.', wcprivate: '{v} is private, so code outside cannot use it.', wcvoid: 'This gives back no value to use.', wcreturn: '{v} ended without returning {n}.', wcreturnv: 'This return needs to send back {n}.', wcnoret: 'A void function cannot return a value.', wcunset: '{v} has no value yet.', wcnoinit: '{v} is const, so it needs a value right away.', wcindex: '{got} does not work with [ ].', wceach: 'You cannot loop over {got}.',
      wcarrow: '{v} is an address. Use -> instead of a dot.', wcdot: '{v} is not an address. Use a dot instead of ->.', wcstar: '{v} is {got}, not an address, so * does not work here.', wcnomember: '{got} has no {v}.', wcnotfn: '{v} is not a function.', wccall: '{v} is a function. It needs ( ) after it.', wcprint: 'cout cannot print a whole {got}.', wcprintp: 'This is an address. Put * in front to see the value.', wcstream: 'cout uses <<, not >>.', wcref: 'This needs a variable, not just a value.', wcrefinit: '{v} must say which variable it is right away.', wcassign: 'The left side must be a variable.', wcauto: 'auto needs a value to look at.', wcnarrow: 'Inside { }, a decimal cannot go into {n}.',
      wcmain: 'There is no main.', wcslow: 'The code never stops.', wccrashindex: 'There are {n} slots, but you asked for slot {got}. The first slot is 0.', wccrashnull: 'This address is nullptr, so there is nothing to use.', wccrashzero: 'You cannot divide by 0.', wccrashchange: 'You cannot add or remove items while looping over them.', wcquiet: 'Nothing came out yet.', wcwrong: '{v} should be {n}. It is {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, build: build, inspect: inspect, compare: compare, stage: stage };
});
