/* codespace-java.js — ชุด Java ของเกม Homeward: โรงประกอบหุ่นยนต์ · รันด้วย codespace-java-run.js (ในเบราว์เซอร์ ไม่ใช้เน็ต) · กฎ: docs/rules/codespace.md
   build/inspect/compare ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'), require('./codespace-java-run.js'));
  else root.CodeSpaceJava = factory(root, root.CodeSpace, root.CodeSpaceJavaRun);
})(typeof self !== 'undefined' ? self : this, function (root, C, J) {
  'use strict';
  /* [id, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, การเรียกบนจอ [ที่โชว์, คำตอบ, โค้ดจริงถ้าไม่เหมือนที่โชว์], การเรียกอีกชุด (ดาวที่ 2), คำที่สอน, สีดาว, จุดเคอร์เซอร์: ข้อความที่อยู่ก่อนหน้า, ข้อความที่เลือกไว้ให้พิมพ์ทับ]
     ด่านแรกผู้เล่นเขียน main เอง · ด่าน 2-6 เป็นเมธอดเดี่ยว (build ครอบคลาสให้) · ด่าน 7 ขึ้นไปเป็นคลาสเต็ม */
  var LEVELS = [
    ['j1', 'class Main {\n  public static void main(String[] args) {\n    \n  }\n}', 'class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello crew");\n  }\n}', ['System.out.println("|");', 'Hello crew'], [['println', 'Hello crew']], [], 'println', 1, 'args) {\n    '],
    ['j2', 'static int power() {\n  \n  return battery;\n}', 'static int power() {\n  int battery = 100;\n  return battery;\n}', ['int ', 'battery', ' = 100;'], [['power()', '100']], [], 'int', 1, 'power() {\n  '],
    ['j3', 'static int twice(int n) {\n  \n}', 'static int twice(int n) {\n  return n * 2;\n}', ['return |;', 'n * 2'], [['twice(4)', '8'], ['twice(0)', '0']], [['twice(21)', '42'], ['twice(-3)', '-6']], 'return', 2, 'int n) {\n  '],
    ['j4', 'static String mood(int power) {\n  if () {\n    return "sleep";\n  }\n  return "go";\n}', 'static String mood(int power) {\n  if (power < 20) {\n    return "sleep";\n  }\n  return "go";\n}', ['power', ' < ', '20'], [['mood(5)', 'sleep'], ['mood(80)', 'go'], ['mood(20)', 'go']], [['mood(19)', 'sleep'], ['mood(0)', 'sleep']], 'if', 2, 'if ('],
    ['j5', 'static int total(int[] bolts) {\n  int sum = 0;\n  \n  return sum;\n}', 'static int total(int[] bolts) {\n  int sum = 0;\n  for (int i = 0; i < bolts.length; i++) {\n    sum += bolts[i];\n  }\n  return sum;\n}', ['for (int i = 0; i < bolts.length; i++) {\n  |\n}', 'sum += bolts[i];|'], [['total({5, 3, 2})', '10', 'total(new int[] {5, 3, 2})'], ['total({7})', '7', 'total(new int[] {7})']], [['', '0', 'total(new int[] {})'], ['', '1', 'total(new int[] {4, -4, 1})']], 'for', 3, 'sum = 0;\n  '],
    ['j6', 'static boolean same(String a, String b) {\n  return a == b;\n}', 'static boolean same(String a, String b) {\n  return a.equals(b);\n}', ['.equals(b)'], [['same("Bolt", typed("Bolt"))', 'true'], ['same("Bolt", typed("Nut"))', 'false']], [['', 'false', 'same("Bolt", typed("bolt"))']], 'equals', 3, 'return a', ' == b'],
    ['j7', 'class Robot {\n  String name = "Bolt";\n  \n}', 'class Robot {\n  String name = "Bolt";\n  int power = 100;\n}', ['int ', 'power', ' = 100;'], [['new Robot().name', 'Bolt'], ['new Robot().power', '100']], [], 'class', 4, '"Bolt";\n  '],
    ['j8', 'class Robot {\n  String name;\n  Robot(String name) {\n    \n  }\n}', 'class Robot {\n  String name;\n  Robot(String name) {\n    this.name = name;\n  }\n}', ['this.name', ' = ', 'name;'], [['new Robot("Bolt").name', 'Bolt'], ['new Robot("Nut").name', 'Nut']], [], 'this', 4, 'name) {\n    '],
    ['j9', 'class Robot {\n  String job() { return "walk"; }\n}\nclass Flyer  {\n  \n}', 'class Robot {\n  String job() { return "walk"; }\n}\nclass Flyer extends Robot {\n  String job() { return "fly"; }\n}', ['extends Robot', 'String job() { return "fly"; }|'], [['new Robot().job()', 'walk'], ['new Flyer().job()', 'fly'], ['send(new Flyer())', 'fly']], [], 'extends', 5, 'class Flyer '],
    ['j10', 'import java.util.ArrayList;\nclass Team {\n  static int ready(ArrayList<Robot> team) {\n    int count = 0;\n    \n    return count;\n  }\n}\nclass Robot {\n  int power;\n}', 'import java.util.ArrayList;\nclass Team {\n  static int ready(ArrayList<Robot> team) {\n    int count = 0;\n    for (Robot r : team) {\n      if (r.power >= 50) {\n        count++;\n      }\n    }\n    return count;\n  }\n}\nclass Robot {\n  int power;\n}', ['for (Robot r : team) {\n  |\n}', 'if (r.power >= 50) {\n  |\n}', 'count++;|'],
      [['ready([80, 20, 60])', '2', 'Team.ready(team(80, 20, 60))'], ['ready([50, 10, 5])', '1', 'Team.ready(team(50, 10, 5))']], [['', '0', 'Team.ready(team(49, 0, 1))'], ['', '3', 'Team.ready(team(90, 90, 51))']], 'ArrayList', 5, 'count = 0;\n    ']
  ].map(function (r, i, all) { var at = r[1].indexOf(r[8]) + r[8].length; return { id: r[0], web: true, java: true, kind: 'java', starter: r[1], solution: r[2], keys: r[3], calls: r[4], more: r[5], tag: r[6], planet: r[7], par: C.countCommands(r[2]), caret: [at, at + (r[9] || '').length], boss: i === all.length - 1 }; });

  /* โค้ดตรวจต่อท้ายโค้ดผู้เล่น (เลขบรรทัดของผู้เล่นไม่เลื่อน) เป็น Java ปกติ จึงคอมไพล์ด้วย javac จริงได้ตอนเทียบ */
  var MARK = '@@', HELP = {
    j6: 'static String typed(String s) { return new String(s); }', j9: 'static String send(Robot r) { return r.job(); }',
    j10: 'static ArrayList<Robot> team(int a, int b, int c) { ArrayList<Robot> t = new ArrayList<>(); t.add(robot(a)); t.add(robot(b)); t.add(robot(c)); return t; } static Robot robot(int p) { Robot r = new Robot(); r.power = p; return r; }'
  };
  function build(lv, code) {
    if (lv.id === 'j1') return code; var solo = /^static /.test(lv.starter), tail = (HELP[lv.id] || '') + ' public static void main(String[] args) {' + lv.calls.concat(lv.more).map(function (c) { return ' System.out.println("' + MARK + '" + ' + (c[2] || c[0]) + ');'; }).join('') + ' } }\n';
    return solo ? 'class Check { ' + code + '\n' + tail : code + '\nclass Check { ' + tail;
  }
  /* → {got: [คำตอบ], error} · error.line เกินโค้ดผู้เล่น = 0 */
  function inspect(lv, code) {
    var r = J.run(build(lv, code)), out = r.out.split('\n').filter(Boolean), e = r.error, got = lv.id === 'j1' ? [out.join('\n')] : out.filter(function (l) { return l.indexOf(MARK) === 0; }).map(function (l) { return l.slice(MARK.length); });
    if (e) { e = Object.assign({}, e); if (e.line > String(code).split('\n').length) e.line = 0; if (e.why === 'jcrash') e.why = 'jcrash' + e.v; }
    return { got: got, error: e };
  }
  function compare(calls, got) { for (var i = 0; i < calls.length; i++) if (got[i] !== calls[i][1]) return got[i] == null || got[i] === '' ? { why: 'jquiet' } : { why: 'jwrong', v: calls[i][0] || calls[i][2], n: calls[i][1], got: got[i] }; return null; }

  var BOT = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><rect x="57" y="8" width="6" height="22" class="f-dark"/><circle cx="60" cy="10" r="8" class="f-gold"/><rect x="18" y="26" width="84" height="60" rx="24" class="f-gold"/><rect x="29" y="38" width="62" height="34" rx="17" class="f-dark"/><circle cx="46" cy="55" r="7" class="f-jade"/><circle cx="74" cy="55" r="7" class="f-jade"/><rect x="34" y="90" width="52" height="24" rx="10" class="f-gold"/></svg>';
  function stage(host, lv) {
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function sheet(got) { var t = lang(); return { cols: [t.jcallh, t.jneed].concat(got ? [t.jgot] : []), rows: lv.calls.map(function (c, i) { return c.slice(0, 2).concat(got ? [got[i] || '—'] : []); }), marks: got && lv.calls.map(function (c, i) { return got[i] === c[1] ? 'good' : 'bad'; }) }; }
    return root.CodeSpaceScreen(host, {
      pages: ['robots'], label: function () { return lang().jcallh; }, page: function () { return sheet(); }, out: TEXT, outKey: 'jresult', gift: lv.boss ? BOT : '',
      /* ดาว: 1 ได้ค่าถูกทุกแถว · 2 ถูกกับค่าอีกชุด (ด่านที่ไม่มีอีกชุดได้พร้อมดาวแรก) · 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'jempty' } };
        var r = inspect(lv, code), k = lv.calls.length, bad = compare(lv.calls, r.got); if (r.error && (bad || r.got.length < k)) bad = r.error; // พังเฉพาะค่าชุดที่สอง = ผ่านแต่ไม่ได้ดาวที่ 2
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (r.error || compare(lv.more, r.got.slice(k)) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.got.length ? sheet(r.got) : null };
      }
    });
  }

  var TEXT = {
    th: {
      setjava: 'Java', jresult: 'ผลลัพธ์', jcallh: 'เรียก', jneed: 'ต้องได้', jgot: 'ได้', gRobots: 'ค่าถูกทุกแถว', winJava: 'ทีมหุ่นยนต์พร้อมแล้ว',
      j1: 'ทักลูกเรือ', j2: 'ชาร์จเต็ม', j3: 'แรงสองเท่า', j4: 'ง่วงหรือไป', j5: 'นับนอต', j6: 'ชื่อเดียวกันไหม', j7: 'แบบหุ่นยนต์', j8: 'ตั้งชื่อให้หุ่น', j9: 'หุ่นบินได้', j10: 'รวมทีม',
      j1b: 'โปรแกรม Java อยู่ใน `class` และเริ่มที่ `main` ให้พิมพ์ `Hello crew` ด้วย `System.out.println` จบบรรทัดด้วย `;`',
      j2b: 'ก่อนใช้ตัวแปรต้องบอกชนิดก่อน `int` คือเลขจำนวนเต็ม สร้าง `battery` ให้เป็น 100',
      j3b: '`int` หน้าชื่อ `twice` คือสัญญาว่าจะส่งตัวเลขกลับ ใช้ `return` ส่ง `n` คูณ 2',
      j4b: 'หุ่นที่มี `power` น้อยกว่า 20 ต้องไปนอน เติมเงื่อนไขในวงเล็บของ `if`',
      j5b: '`bolts` คือกล่องนอตหลายกล่อง กล่องแรกคือ `bolts[0]` ใช้ `for` ไล่ทีละกล่อง แล้วบวกเข้า `sum`',
      j6b: '`==` ถามว่าเป็นของชิ้นเดียวกันไหม ชื่อที่พิมพ์เข้ามาเป็นคนละชิ้น แม้สะกดเหมือนกัน เทียบตัวอักษรให้ใช้ `.equals`',
      j7b: '`class` คือแบบแปลน ส่วน `new` คือสร้างหุ่นจากแบบนั้น เพิ่ม `power` เป็น 100 ลงในแบบ',
      j8b: 'โค้ดในนี้ทำงานตอนสร้างหุ่น `name` คือชื่อที่ส่งมา ส่วน `this.name` คือชื่อของหุ่นตัวนี้ เก็บชื่อไว้ให้หุ่น',
      j9b: '`extends` คือสร้างแบบใหม่จากแบบเดิม ให้ `Flyer` ต่อจาก `Robot` แล้วเขียน `job` ใหม่ให้ตอบ `fly`',
      j10b: '`ArrayList` คือรายชื่อที่ยาวเท่าไรก็ได้ ไล่ดูหุ่นทีละตัวใน `team` แล้วนับตัวที่มี `power` อย่างน้อย 50',
      j1h1: 'ข้อความอยู่ในเครื่องหมายคำพูดคู่', j1h2: 'System.out.println("Hello crew");', j2h1: 'ชนิด แล้วชื่อ แล้ว = ค่า', j2h2: 'int battery = 100;', j3h1: 'คูณใช้ *', j3h2: 'return n * 2;', j4h1: 'น้อยกว่าใช้ <', j4h2: 'if (power < 20) {',
      j5h1: 'เริ่มที่ 0 และหยุดก่อนถึง bolts.length', j5h2: 'for (int i = 0; i < bolts.length; i++) { sum += bolts[i]; }', j6h1: 'เอา == ออก แล้วถาม a ว่าเท่ากับ b ไหม', j6h2: 'return a.equals(b);', j7h1: 'เขียนแบบเดียวกับบรรทัดของ name', j7h2: 'int power = 100;',
      j8h1: 'ของหุ่นอยู่ซ้าย ค่าที่ส่งมาอยู่ขวา', j8h2: 'this.name = name;', j9h1: 'extends อยู่หลังชื่อ Flyer ส่วน job เขียนแบบเดียวกับของ Robot', j9h2: 'class Flyer extends Robot { แล้ว String job() { return "fly"; }', j10h1: 'มี if อยู่ใน for อย่างน้อยใช้ >=', j10h2: 'for (Robot r : team) { if (r.power >= 50) { count++; } }',
      wjempty: 'ยังไม่มีโค้ด', wjsyntax: 'เขียนไม่ครบ ลองดูวงเล็บและปีกกา', wjsemi: 'ขาด ; ท้ายบรรทัด', wjbrace: 'ปีกกาปิดไม่ครบ', wjstring: 'ข้อความยังไม่มีเครื่องหมาย " ปิดท้าย', wjquote: 'ข้อความต้องใช้เครื่องหมาย " ไม่ใช่ \'', wjstmt: 'บรรทัดนี้คิดค่าแล้วไม่ได้เอาไปใช้', wjclass: 'โค้ด Java ต้องอยู่ใน class', wjret: 'หน้า {v} ต้องบอกชนิดที่ส่งกลับ', wjprim: 'ใน ArrayList ใช้ {v} ไม่ได้ ให้ใช้ Integer, Double หรือ Boolean', wjbig: '{v} ใหญ่เกินไปสำหรับ int',
      wjlater: 'เกมนี้ยังรัน {v} ไม่ได้ ลองเขียนแบบอื่น', wjname: 'ไม่รู้จัก {v} ลองดูตัวสะกดและตัวพิมพ์ใหญ่เล็ก', wjnomethod: '{got} ไม่มี {v}', wjimport: 'ต้อง import {v} ก่อน', wjtype: 'ต้องเป็น {n} แต่ได้ {got}', wjlossy: 'ต้องเป็น int แต่ได้ double ทศนิยมจะหาย', wjop: 'ใช้ {v} กับ {n} และ {got} ไม่ได้', wjargs: '{v} ต้องรับ {n} ค่า ตอนนี้ส่ง {got}', wjtwice: 'มี {v} ซ้ำสองอัน', wjfinal: '{v} เปลี่ยนค่าไม่ได้', wjprivate: '{v} เป็น private ใช้จากนอกคลาสไม่ได้', wjstatic: '{v} ต้องเรียกผ่านวัตถุที่สร้างด้วย new',
      wjvoid: 'คำสั่งนี้ไม่ส่งค่ากลับ เอาไปใช้ต่อไม่ได้', wjreturn: 'ยังไม่ได้ return {n}', wjnoret: 'void ส่งค่ากลับไม่ได้', wjunset: '{v} ยังไม่มีค่า', wjunreach: 'บรรทัดนี้ไม่มีทางได้ทำงาน', wjindex: '{got} ใช้ [ ] ไม่ได้', wjeach: 'วนใน {got} ไม่ได้', wjover: 'ไม่มี {v} ในแบบเดิมให้เขียนทับ', wjsuper: 'ต้องเรียก super(...) ส่งค่าให้ {v}', wjmain: 'ไม่พบ main', wjslow: 'โค้ดวนไม่หยุด',
      wjcrashindex: 'มี {n} ช่อง แต่ขอช่องที่ {got} ช่องแรกคือ 0', wjcrashnull: 'ตรงนี้ยังเป็น null ไม่มีของให้ใช้', wjcrashzero: 'หารด้วย 0 ไม่ได้', wjcrashchange: 'เพิ่มหรือลบรายชื่อระหว่างที่กำลังวนไม่ได้', wjquiet: 'ยังไม่มีอะไรออกมา', wjwrong: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setjava: 'Java', jresult: 'Result', jcallh: 'Call', jneed: 'Should be', jgot: 'You got', gRobots: 'Every row is right', winJava: 'The robot team is ready',
      j1: 'Greet the crew', j2: 'Fully charged', j3: 'Double power', j4: 'Sleep or go', j5: 'Count the bolts', j6: 'Same name?', j7: 'Robot blueprint', j8: 'Name your robot', j9: 'A robot that flies', j10: 'Build the team',
      j1b: 'A Java program lives in a `class` and starts at `main`. Print `Hello crew` with `System.out.println`, and end the line with `;`.',
      j2b: 'Say the type before you use a variable. `int` is a whole number. Make `battery` and set it to 100.',
      j3b: 'The `int` before `twice` is a promise to give back a number. Use `return` to send `n` times 2.',
      j4b: 'A robot with `power` below 20 must sleep. Fill in the condition inside the `if` parentheses.',
      j5b: '`bolts` is a row of boxes. The first one is `bolts[0]`. Use `for` to visit each box and add it to `sum`.',
      j6b: '`==` asks if two things are the very same object. A typed name is a different object, even with the same letters. Compare letters with `.equals`.',
      j7b: 'A `class` is a blueprint, and `new` builds a robot from it. Add `power`, set to 100, to the blueprint.',
      j8b: 'This code runs when a robot is built. `name` is the name passed in, and `this.name` belongs to this robot. Save the name.',
      j9b: '`extends` makes a new blueprint from an old one. Let `Flyer` extend `Robot`, then write its own `job` that answers `fly`.',
      j10b: 'An `ArrayList` is a list of any length. Visit each robot in `team` and count those with `power` of at least 50.',
      j1h1: 'Text goes in double quote marks.', j1h2: 'System.out.println("Hello crew");', j2h1: 'Type, then name, then = value.', j2h2: 'int battery = 100;', j3h1: 'Multiply with *.', j3h2: 'return n * 2;', j4h1: 'Less than is <.', j4h2: 'if (power < 20) {',
      j5h1: 'Start at 0 and stop before bolts.length.', j5h2: 'for (int i = 0; i < bolts.length; i++) { sum += bolts[i]; }', j6h1: 'Take out == and ask a if it equals b.', j6h2: 'return a.equals(b);', j7h1: 'Write it like the name line.', j7h2: 'int power = 100;',
      j8h1: "The robot's own field goes on the left.", j8h2: 'this.name = name;', j9h1: 'extends goes after Flyer. Write job like the one in Robot.', j9h2: 'class Flyer extends Robot { then String job() { return "fly"; }', j10h1: 'Put an if inside a for. At least is >=.', j10h2: 'for (Robot r : team) { if (r.power >= 50) { count++; } }',
      wjempty: 'There is no code yet.', wjsyntax: 'Something is missing. Check the parentheses and braces.', wjsemi: 'A ; is missing at the end of the line.', wjbrace: 'A closing brace is missing.', wjstring: 'The text has no closing " mark.', wjquote: 'Text needs " marks, not \'.', wjstmt: 'This line works out a value but never uses it.', wjclass: 'Java code must be inside a class.', wjret: 'Say what type {v} returns, before its name.', wjprim: 'An ArrayList cannot hold {v}. Use Integer, Double or Boolean.', wjbig: '{v} is too big for an int.',
      wjlater: 'This game cannot run {v} yet. Try another way.', wjname: '{v} is not known. Check the spelling and capital letters.', wjnomethod: '{got} has no {v}.', wjimport: 'Import {v} first.', wjtype: 'It should be {n}, but it is {got}.', wjlossy: 'It should be int, but it is double. The decimals would be lost.', wjop: '{v} does not work with {n} and {got}.', wjargs: '{v} takes {n} values. You sent {got}.', wjtwice: 'There are two of {v}.', wjfinal: '{v} cannot change.', wjprivate: '{v} is private, so other classes cannot use it.', wjstatic: '{v} needs an object made with new.',
      wjvoid: 'This gives back no value to use.', wjreturn: 'It never returns {n}.', wjnoret: 'A void method cannot return a value.', wjunset: '{v} has no value yet.', wjunreach: 'This line can never run.', wjindex: '{got} does not work with [ ].', wjeach: 'You cannot loop over {got}.', wjover: 'There is no {v} in the old blueprint to replace.', wjsuper: 'Call super(...) to pass values to {v}.', wjmain: 'There is no main.', wjslow: 'The code never stops.',
      wjcrashindex: 'There are {n} boxes, but you asked for box {got}. The first box is 0.', wjcrashnull: 'This is still null, so there is nothing to use.', wjcrashzero: 'You cannot divide by 0.', wjcrashchange: 'You cannot add or remove items while looping over the list.', wjquiet: 'Nothing came out yet.', wjwrong: '{v} should be {n}. It is {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, build: build, inspect: inspect, compare: compare, stage: stage };
});
