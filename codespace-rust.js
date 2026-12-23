/* codespace-rust.js — ชุด Rust ของเกม Homeward: ห้องเครื่อง · คอมไพล์และรันที่ Rust Playground (ต้องมีเน็ต เหมือนแทร็ก Rust ของ coding.js) · กฎ: docs/rules/codespace.md
   build/read/compare ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'));
  else root.CodeSpaceRust = factory(root, root.CodeSpace);
})(typeof self !== 'undefined' ? self : this, function (root, C) {
  'use strict';
  /* [id, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, การเรียกบนจอ [โค้ด, คำตอบ], การเรียกอีกชุด (ดาวที่ 2), คำที่สอน, สีดาว, จุดเคอร์เซอร์: ข้อความที่อยู่ก่อนหน้า] · ด่านแรกผู้เล่นเขียน main เอง */
  var LEVELS = [
    ['r1', 'fn main() {\n    \n}', 'fn main() {\n    println!("Engine on");\n}', ['println!("|");', 'Engine on'], [['println!', 'Engine on']], [], 'println!', 1, 'main() {\n    '],
    ['r2', 'fn fill() -> i32 {\n    let fuel = 3;\n    fuel = fuel + 5;\n    fuel\n}', 'fn fill() -> i32 {\n    let mut fuel = 3;\n    fuel = fuel + 5;\n    fuel\n}', ['mut '], [['fill()', '8']], [], 'mut', 1, 'let '],
    ['r3', 'fn double(n: i32) -> i32 {\n    \n}', 'fn double(n: i32) -> i32 {\n    n * 2\n}', ['n * 2'], [['double(4)', '8'], ['double(0)', '0']], [['double(21)', '42'], ['double(-3)', '-6']], 'fn', 2, 'i32 {\n    '],
    ['r4', 'fn speed(heat: i32) -> i32 {\n    if  {\n        0\n    } else {\n        5\n    }\n}', 'fn speed(heat: i32) -> i32 {\n    if heat > 90 {\n        0\n    } else {\n        5\n    }\n}', ['heat', ' > ', '90'], [['speed(95)', '0'], ['speed(40)', '5'], ['speed(90)', '5']], [['speed(91)', '0'], ['speed(0)', '5']], 'if', 2, 'if '],
    ['r5', 'fn count(n: i32) -> i32 {\n    let mut sum = 0;\n    \n    sum\n}', 'fn count(n: i32) -> i32 {\n    let mut sum = 0;\n    for i in 1..=n {\n        sum += i;\n    }\n    sum\n}', ['for i in 1..=n {\n    |\n}', 'sum += i;|'], [['count(3)', '6'], ['count(1)', '1']], [['count(10)', '55'], ['count(0)', '0']], 'for', 3, 'sum = 0;\n    '],
    ['r6', 'fn pack() -> String {\n    let part = String::from("gear");\n    let spare = part;\n    format!("{} {}", part, spare)\n}', 'fn pack() -> String {\n    let part = String::from("gear");\n    let spare = part.clone();\n    format!("{} {}", part, spare)\n}', ['.clone()'], [['pack()', 'gear gear']], [], 'clone', 3, 'spare = part'],
    ['r7', 'fn weigh(part: String) -> usize {\n    part.len()\n}\nfn twice() -> usize {\n    let part = String::from("gear");\n    weigh(&part) + weigh(&part)\n}', 'fn weigh(part: &String) -> usize {\n    part.len()\n}\nfn twice() -> usize {\n    let part = String::from("gear");\n    weigh(&part) + weigh(&part)\n}', ['&'], [['twice()', '8']], [['weigh(&String::from("belt pump"))', '9']], '&', 4, 'part: '],
    ['r8', 'enum Light {\n    Red,\n    Green,\n}\nfn start(light: Light) -> bool {\n    match light {\n        Light::Red => false,\n        \n    }\n}', 'enum Light {\n    Red,\n    Green,\n}\nfn start(light: Light) -> bool {\n    match light {\n        Light::Red => false,\n        Light::Green => true,\n    }\n}', ['Light::Green => |,', 'true'], [['start(Light::Red)', 'false'], ['start(Light::Green)', 'true']], [], 'match', 4, 'false,\n        '],
    ['r9', 'fn next(mut tanks: Vec<i32>) -> i32 {\n    match tanks.pop() {\n        \n    }\n}', 'fn next(mut tanks: Vec<i32>) -> i32 {\n    match tanks.pop() {\n        Some(n) => n,\n        None => 0,\n    }\n}', ['Some(n) => n,|', 'None => 0,|'], [['next(vec![5, 7])', '7'], ['next(vec![])', '0']], [['next(vec![-2])', '-2']], 'Option', 5, 'pop() {\n        '],
    ['r10', 'struct Engine {\n    heat: i32,\n    \n}\nfn ready(e: ) -> bool {\n    \n}', 'struct Engine {\n    heat: i32,\n    parts: i32,\n}\nfn ready(e: &Engine) -> bool {\n    e.heat < 90 && e.parts >= 2\n}', ['parts: i32,|', '&Engine', 'e.heat < 90', ' && ', 'e.parts >= 2'],
      [['ready(&Engine { heat: 40, parts: 2 })', 'true'], ['ready(&Engine { heat: 95, parts: 2 })', 'false'], ['ready(&Engine { heat: 40, parts: 1 })', 'false']], [['ready(&Engine { heat: 89, parts: 5 })', 'true'], ['ready(&Engine { heat: 90, parts: 2 })', 'false']], 'struct', 5, 'heat: i32,\n    ']
  ].map(function (r, i, all) { var at = r[1].indexOf(r[8]) + r[8].length; return { id: r[0], web: true, rs: true, kind: 'rs', starter: r[1], solution: r[2], keys: r[3], calls: r[4], more: r[5], tag: r[6], planet: r[7], par: C.countCommands(r[2]), caret: [at, at], boss: i === all.length - 1 }; });

  var MARK = '@@';
  function build(lv, code) { // ต่อ main ท้ายโค้ดผู้เล่น เลขบรรทัดของผู้เล่นจึงไม่เลื่อน
    return lv.id === 'r1' ? code : code + '\nfn main() {\n' + lv.calls.concat(lv.more).map(function (c) { return '    println!("' + MARK + '{}", ' + c[0] + ');\n'; }).join('') + '}\n';
  }
  /* ผลจาก Playground → {got: [คำตอบ]} | {error: {why, v, line}} */
  function read(lv, code, r) {
    var out = String(r.stdout || '').split('\n').filter(Boolean), got = lv.id === 'r1' ? [out.join('\n')] : out.filter(function (l) { return l.indexOf(MARK) === 0; }).map(function (l) { return l.slice(MARK.length); });
    return r.success ? { got: got } : { got: got, error: explain(String(r.stderr || ''), code) };
  }
  function explain(err, code) {
    var p = /panicked at [^\n]*?:(\d+):\d+:\n?([^\n]*)/.exec(err), m = /^error(?:\[(E\d+)\])?: ([^\n]*)(?:\n\s*--> [^\n:]*:(\d+))?/m.exec(err), max = String(code).split('\n').length, ln, c, q, all;
    if (!m) return p ? { why: 'rpanic', v: p[2], line: +p[1] <= max ? +p[1] : 0 } : { why: 'rslow' };
    ln = +m[3] <= max ? +m[3] : 0; c = m[1]; q = (/`([^`]+)`/.exec(m[2]) || [])[1]; all = err.slice(m.index);
    if (c === 'E0384') return { why: 'rmut', v: q, line: ln }; if (c === 'E0382') return { why: 'rmoved', v: q, line: ln };
    if (c === 'E0308') { var t = /expected `([^`]+)`, found (?:`([^`]+)`|(\w+))/.exec(all); if (t) t[2] = t[2] || t[3]; if (t && t[2] === '&' + t[1]) return { why: 'rborrow', n: t[1], line: ln }; return t && t[2] === '()' ? { why: 'rnone', n: t[1], line: ln } : { why: 'rtype', n: t ? t[1] : '?', got: t ? t[2] : '?', line: ln }; }
    if (c === 'E0004') return { why: 'rmatch', v: (/patterns? `([^`]+)`/.exec(m[2]) || [0, q])[1], line: ln }; if (c === 'E0428') return { why: 'rtwice', v: (/name `([^`]+)`/.exec(m[2]) || [0, q])[1], line: 0 };
    if (/^E04(25|12|33|32)$/.test(c)) return { why: 'rname', v: (/(?:`([^`]+)`)(?! in)/.exec(m[2]) || [0, q])[1], line: ln }; if (/^E0(599|609|560)$/.test(c)) return { why: 'rcall', v: q, line: ln };
    if (/found macro/.test(m[2])) return { why: 'rbang', v: (/macro `([^`]+)`/.exec(m[2]) || [0, q])[1], line: ln };
    if (!c && /cannot find macro/.test(m[2])) return { why: 'rname', v: q, line: ln }; if (!c) return { why: 'rsyntax', line: ln };
    return { why: 'rother', v: m[2], line: ln };
  }
  function compare(calls, got) { for (var i = 0; i < calls.length; i++) if (got[i] !== calls[i][1]) return got[i] == null || got[i] === '' ? { why: 'rquiet' } : { why: 'rwrong', v: calls[i][0], n: calls[i][1], got: got[i] }; return null; }

  var URL = 'https://play.rust-lang.org/execute', MS = 25000, seen = {}; // โค้ดเดิมไม่ยิงซ้ำ (บริการฟรี)
  async function ask(src) {
    if (seen[src]) return seen[src]; var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, MS), r, d;
    try {
      r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'stable', mode: 'debug', edition: '2021', crateType: 'bin', tests: false, backtrace: false, code: src }), signal: ctl.signal });
      if (r.status === 429 || r.status === 503) return { fail: 'rbusy' }; d = await r.json(); if (!r.ok || typeof d.success !== 'boolean') return { fail: 'rload' }; return (seen[src] = d);
    } catch (e) { return { fail: e.name === 'AbortError' ? 'rbusy' : 'rload' }; } finally { clearTimeout(t); }
  }
  var GEAR = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><g class="f-gold">' + [0, 45, 90, 135].map(function (a) { return '<rect x="49" y="4" width="22" height="112" rx="6" transform="rotate(' + a + ' 60 60)"/>'; }).join('') + '<circle cx="60" cy="60" r="42"/></g><circle cx="60" cy="60" r="26" class="f-dark"/><circle cx="60" cy="60" r="13" class="f-jade"/></svg>';
  function stage(host, lv) {
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function sheet(got) { var t = lang(); return { cols: [t.rcallh, t.rneed].concat(got ? [t.rgot] : []), rows: lv.calls.map(function (c, i) { return c.concat(got ? [got[i] || '—'] : []); }), marks: got && lv.calls.map(function (c, i) { return got[i] === c[1] ? 'good' : 'bad'; }) }; }
    return root.CodeSpaceScreen(host, {
      pages: ['engine'], label: function () { return lang().rcallh; }, page: function () { return sheet(); }, out: TEXT, outKey: 'rresult', gift: lv.boss ? GEAR : '',
      /* ดาว: 1 ได้ค่าถูกทุกแถว · 2 ถูกกับค่าอีกชุด (ด่านที่ไม่มีอีกชุดได้พร้อมดาวแรก) · 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'rempty' } };
        var raw = await ask(build(lv, code)); if (raw.fail) return { pass: false, stars: 0, commands: n, bad: { why: raw.fail } };
        var r = read(lv, code, raw), k = lv.calls.length, bad = r.error || compare(lv.calls, r.got);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (compare(lv.more, r.got.slice(k)) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.got.length ? sheet(r.got) : null };
      }
    });
  }

  var TEXT = {
    th: {
      setrs: 'Rust', rresult: 'ผลลัพธ์', rcallh: 'เรียก', rneed: 'ต้องได้', rgot: 'ได้', gEngine: 'ค่าถูกทุกแถว', winRs: 'เครื่องยนต์เดินแล้ว',
      r1: 'ติดเครื่อง', r2: 'เติมถัง', r3: 'เร่งสองเท่า', r4: 'ร้อนเกินไป', r5: 'นับลูกสูบ', r6: 'อะไหล่มีเจ้าของเดียว', r7: 'ยืมแล้วคืน', r8: 'ไฟสตาร์ต', r9: 'ถังอาจว่าง', r10: 'พร้อมออกเดินทาง',
      r1b: 'Rust ใช้สร้างเครื่องที่ห้ามพัง โปรแกรมเริ่มที่ `main` ให้เครื่องพิมพ์ `Engine on` ด้วย `println!` จบบรรทัดด้วย `;`',
      r2b: 'ใน Rust ค่าที่สร้างด้วย `let` เปลี่ยนไม่ได้ ถ้าจะเติมน้ำมันเพิ่ม ต้องบอกก่อนว่าเปลี่ยนได้ ใส่ `mut` หลัง `let`',
      r3b: '`-> i32` คือสัญญาว่าจะส่งตัวเลขกลับ บรรทัดสุดท้ายที่ไม่มี `;` คือค่าที่ส่งกลับ ส่ง `n` คูณ 2',
      r4b: 'ถ้า `heat` มากกว่า 90 ต้องหยุดเครื่อง เติมเงื่อนไขหลัง `if` ใน Rust ไม่ต้องใส่วงเล็บ',
      r5b: '`1..=n` คือเลขตั้งแต่ 1 ถึง `n` ใช้ `for` วนทีละเลข แล้วบวกเข้า `sum`',
      r6b: 'ใน Rust ของหนึ่งชิ้นมีเจ้าของคนเดียว พอให้ `spare` ไปแล้ว `part` ก็ไม่เหลือ อยากได้สองชิ้นต้องทำสำเนาด้วย `.clone()`',
      r7b: 'ชั่งน้ำหนักไม่ต้องเอาของไปเลย แค่ยืมก็พอ `&` แปลว่ายืม บอกให้ `weigh` รับ `part` แบบยืม',
      r8b: '`match` บังคับให้ตอบครบทุกกรณี ลืมข้อเดียวเครื่องไม่ยอมเดิน เพิ่มกรณีไฟ `Green` ให้ได้ `true`',
      r9b: '`pop()` หยิบถังใบท้าย ได้ `Some(n)` ถ้ามีถัง และได้ `None` ถ้าไม่เหลือ ตอบทั้งสองแบบ ถ้าไม่เหลือให้เป็น 0',
      r10b: 'เพิ่ม `parts` เป็นตัวเลขใน `Engine` ให้ `ready` ยืม `Engine` มาดู แล้วตอบว่าพร้อมเมื่อ `heat` ต่ำกว่า 90 และมี `parts` อย่างน้อย 2',
      r1h1: 'println! มีเครื่องหมายตกใจ ข้อความอยู่ในเครื่องหมายคำพูด', r1h2: 'println!("Engine on");', r2h1: 'แก้แค่บรรทัดแรกในปีกกา', r2h2: 'let mut fuel = 3;', r3h1: 'อย่าใส่ ; ท้ายบรรทัด', r3h2: 'n * 2',
      r4h1: 'เทียบ heat กับ 90', r4h2: 'if heat > 90 {', r5h1: 'บวกสะสมใช้ +=', r5h2: 'for i in 1..=n { sum += i; }', r6h1: 'ต่อท้าย part ในบรรทัดของ spare', r6h2: 'let spare = part.clone();',
      r7h1: '& อยู่หน้าชนิด', r7h2: 'fn weigh(part: &String) -> usize {', r8h1: 'เขียนแบบเดียวกับบรรทัดของ Red', r8h2: 'Light::Green => true,', r9h1: 'สองบรรทัด ลงท้ายด้วย ,', r9h2: 'Some(n) => n, แล้ว None => 0,',
      r10h1: 'และ ใช้ && ส่วนอย่างน้อยใช้ >=', r10h2: 'parts: i32, แล้ว e: &Engine แล้ว e.heat < 90 && e.parts >= 2',
      wrempty: 'ยังไม่มีโค้ด', wrload: 'ชุดนี้ต้องต่อเน็ต เช็กเน็ตแล้วลองใหม่', wrbusy: 'Rust Playground ไม่ว่าง รอสักครู่แล้วลองใหม่', wrslow: 'โค้ดหยุดกลางทางหรือวนไม่หยุด', wrsyntax: 'เขียนไม่ครบ ลองดูวงเล็บ ปีกกา และ ;', wrmut: '{v} เปลี่ยนค่าไม่ได้ ต้องสร้างด้วย let mut', wrmoved: '{v} ถูกยกให้คนอื่นไปแล้ว', wrnone: 'ต้องส่ง {n} กลับ แต่ไม่ได้ส่งอะไร ดูว่าบรรทัดสุดท้ายมี ; ไหม', wrtype: 'ต้องเป็น {n} แต่ได้ {got}', wrborrow: 'ตรงนี้ให้ยืม แต่ฟังก์ชันขอรับ {n} ไปเลย', wrmatch: 'ยังไม่ได้ตอบกรณี {v}', wrtwice: 'มี {v} ซ้ำสองอัน', wrname: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wrcall: 'ไม่มี {v} ลองดูตัวสะกด', wrpanic: 'เครื่องหยุดกะทันหัน: {v}', wrbang: '{v} ต้องมี ! ต่อท้าย', wrother: 'Rust บอกว่า {v}',
      wrquiet: 'ยังไม่มีอะไรออกมา', wrwrong: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setrs: 'Rust', rresult: 'Result', rcallh: 'Call', rneed: 'Should be', rgot: 'You got', gEngine: 'Every row is right', winRs: 'The engine is running',
      r1: 'Start the engine', r2: 'Fill the tank', r3: 'Double speed', r4: 'Too hot', r5: 'Count the pistons', r6: 'One owner per part', r7: 'Borrow and return', r8: 'The start light', r9: 'A tank may be empty', r10: 'Ready to leave',
      r1b: 'Rust builds machines that must not break. A program starts at `main`. Make it print `Engine on` with `println!`, and end the line with `;`.',
      r2b: 'In Rust, a value made with `let` cannot change. To add fuel, first say that it can. Put `mut` after `let`.',
      r3b: '`-> i32` is a promise to return a number. A last line with no `;` is the value returned. Return `n` times 2.',
      r4b: 'When `heat` is more than 90, the engine must stop. Fill in the condition after `if`. Rust needs no parentheses there.',
      r5b: '`1..=n` means every number from 1 to `n`. Use `for` to go through them and add each one to `sum`.',
      r6b: 'In Rust, each thing has one owner. Once `spare` has it, `part` is empty. To have two, make a copy with `.clone()`.',
      r7b: 'You do not need to keep a part to weigh it. Borrowing is enough, and `&` means borrow. Let `weigh` borrow `part`.',
      r8b: '`match` makes you answer every case. Miss one and the engine will not start. Add the `Green` case and make it `true`.',
      r9b: '`pop()` takes the last tank. It gives `Some(n)` when there is one and `None` when there is not. Answer both, with 0 for none.',
      r10b: 'Add `parts`, a number, to `Engine`. Let `ready` borrow an `Engine`. It is ready when `heat` is under 90 and there are at least 2 `parts`.',
      r1h1: 'println! has an exclamation mark, and the text goes in quote marks.', r1h2: 'println!("Engine on");', r2h1: 'Change only the first line inside the braces.', r2h2: 'let mut fuel = 3;', r3h1: 'Leave out the ; at the end.', r3h2: 'n * 2',
      r4h1: 'Compare heat with 90.', r4h2: 'if heat > 90 {', r5h1: 'Use += to add to a total.', r5h2: 'for i in 1..=n { sum += i; }', r6h1: 'Add it after part on the spare line.', r6h2: 'let spare = part.clone();',
      r7h1: 'The & goes before the type.', r7h2: 'fn weigh(part: &String) -> usize {', r8h1: 'Write it like the Red line.', r8h2: 'Light::Green => true,', r9h1: 'Two lines, each ending with a comma.', r9h2: 'Some(n) => n, then None => 0,',
      r10h1: 'Use && for and. Use >= for at least.', r10h2: 'parts: i32, then e: &Engine then e.heat < 90 && e.parts >= 2',
      wrempty: 'There is no code yet.', wrload: 'This set needs the internet. Check your connection and try again.', wrbusy: 'Rust Playground is busy. Wait a moment and try again.', wrslow: 'The code stopped partway or never ends.', wrsyntax: 'Something is missing. Check the brackets, braces and ; marks.', wrmut: '{v} cannot change. Make it with let mut.', wrmoved: '{v} was already given away.', wrnone: 'It should return {n}, but it returns nothing. Check for a ; on the last line.', wrtype: 'It should be {n}, but it is {got}.', wrborrow: 'This lends the value, but the function wants to keep the {n}.', wrmatch: 'The case {v} has no answer yet.', wrtwice: 'There are two of {v}.', wrname: '{v} is not known. Check the spelling.', wrcall: 'There is no {v}. Check the spelling.', wrpanic: 'The engine stopped: {v}', wrbang: '{v} needs a ! after it.', wrother: 'Rust says: {v}',
      wrquiet: 'Nothing came out yet.', wrwrong: '{v} should be {n}. It is {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, build: build, read: read, compare: compare, stage: stage };
});
