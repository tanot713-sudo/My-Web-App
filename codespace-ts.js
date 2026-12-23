/* codespace-ts.js — ชุด TypeScript ของเกม Homeward: ด่านตรวจของ · ตัวตรวจจริงของ TypeScript ใน vendor/typescript · กฎ: docs/rules/codespace.md
   inspect/compare ไม่แตะ DOM (ใช้ใน codespace-ts-worker.js และเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'));
  else root.CodeSpaceTs = factory(root, root.CodeSpace);
})(typeof self !== 'undefined' ? self : this, function (root, C) {
  'use strict';
  /* ของที่ผ่านด่านตรวจ = โค้ดหนึ่งบรรทัด: ['โค้ด', 1 ต้องผ่าน / 0 ต้องกัก, ค่าที่ต้องได้ตอนรัน (ไม่บังคับ)]
     [id, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, ของบนจอ, ของอีกชุด (ดาวที่ 2), คำที่สอน, สีดาว, จุดเคอร์เซอร์: ข้อความที่อยู่ก่อนหน้า] */
  var CRATE = 'type Crate = {\n  name: string;\n  kg: number;\n', LEVELS = [
    ['t1', 'let fuel: ;', 'let fuel: number;', ['number'], [['fuel = 80', 1], ["fuel = 'full'", 0]], [['fuel = 0.5', 1], ['fuel = true', 0]], 'number', 1, 'fuel: '],
    ['t2', 'let ship: ;\nlet open: ;', 'let ship: string;\nlet open: boolean;', ['string', 'boolean'], [["ship = 'Vega'", 1], ['ship = 7', 0], ['open = true', 1], ["open = 'yes'", 0]], [["ship = ''", 1], ['open = 1', 0]], 'string', 1, 'ship: '],
    ['t3', 'function load(kg) {\n  return kg * 2;\n}', 'function load(kg: number) {\n  return kg * 2;\n}', [': number'], [['load(5)', 1, 10], ["load('5')", 0]], [['load(0)', 1, 0], ['load(true)', 0]], 'kg: number', 2, '(kg'],
    ['t4', 'function label(id: number): string {\n  return id;\n}', "function label(id: number): string {\n  return 'Box ' + id;\n}", ["'Box ' + "], [['label(4)', 1, 'Box 4'], ['label(4) * 2', 0]], [['label(12)', 1, 'Box 12'], ["label('4')", 0]], ': string', 2, 'return '],
    ['t5', 'let bag: = [];', 'let bag: string[] = [];', ['string[] '], [["bag.push('water')", 1], ['bag.push(5)', 0]], [["bag = ['map', 'rope']", 1], ["bag = 'map'", 0]], 'string[]', 3, 'bag: '],
    ['t6', 'type Crate = {\n  \n};', 'type Crate = {\n  name: string;\n  kg: number;\n};', ['name: string;|', 'kg: number;|'], [["{ name: 'seeds', kg: 4 }", 1], ["{ name: 'seeds' }", 0], ["{ name: 'seeds', kg: '4' }", 0]], [["{ name: 'tent', kg: 20 }", 1], ['{ name: 5, kg: 20 }', 0], ["{ name: 'tent', kg: 20, wet: true }", 0]], 'type', 3],
    ['t7', CRATE + '  \n};', CRATE + '  note?: string;\n};', ['note?: string;|'], [["{ name: 'glass', kg: 2 }", 1], ["{ name: 'glass', kg: 2, note: 'careful' }", 1], ["{ name: 'glass', kg: 2, note: 5 }", 0]], [["{ name: 'egg', kg: 1, note: '' }", 1], ["{ kg: 1, note: 'x' }", 0], ['{ name: 5, kg: 1 }', 0]], '?', 4],
    ['t8', 'let light: ;', "let light: 'red' | 'green';", ["'red'", ' | ', "'green'"], [["light = 'red'", 1], ["light = 'green'", 1], ["light = 'blue'", 0]], [["light = ''", 0], ["light = 'Red'", 0]], 'A | B', 4, 'light: '],
    ['t9', 'function weigh(kg: number | string) {\n  \n  return kg * 2;\n}', "function weigh(kg: number | string) {\n  if (typeof kg === 'string') {\n    return Number(kg) * 2;\n  }\n  return kg * 2;\n}", ["if (typeof kg === 'string') {\n  |\n}", 'return Number(kg) * 2;|'], [['weigh(6)', 1, 12], ["weigh('6')", 1, 12], ['weigh(true)', 0]], [['weigh(0)', 1, 0], ["weigh('15')", 1, 30]], 'typeof', 5, 'string) {\n  '],
    ['t10', CRATE + '  \n};\nfunction check(box) {\n  \n}', CRATE + "  light: 'red' | 'green';\n};\nfunction check(box: Crate): boolean {\n  return box.light === 'green';\n}", ["light: 'red' | 'green';|", ': Crate', ': boolean', "return box.light === 'green';|"],
      [["check({ name: 'fuel', kg: 9, light: 'green' })", 1, true], ["check({ name: 'fuel', kg: 9, light: 'red' })", 1, false], ["check({ name: 'fuel', kg: 9, light: 'pink' })", 0], ["check('fuel')", 0]], [["check({ name: 'map', kg: 1, light: 'green' })", 1, true], ["check({ name: 'map', light: 'red' })", 0], ["check({ name: 5, kg: 1, light: 'red' })", 0]], 'check', 5]
  ].map(function (r, i, all) { var at = r[8] ? r[1].indexOf(r[8]) + r[8].length : -1; return { id: r[0], web: true, ts: true, kind: 'ts', starter: r[1], solution: r[2], keys: r[3], crates: r[4], more: r[5], tag: r[6], planet: r[7], par: C.countCommands(r[2]), caret: at < 0 ? null : [at, at], boss: i === all.length - 1 }; });

  function line(lv, c, i) { return c[0][0] === '{' ? 'const c' + i + ': Crate = ' + c[0] : c[0]; } // ด่าน type: ของเป็นออบเจ็กต์ ต้องประกาศตัวแปรรับ
  var OPT = { strict: true, noLib: true, noEmit: false, target: 7, module: 0, types: [], lib: [] }, libFile = null;
  /* → {error: {why, line, ...}} โค้ดผู้เรียนผิดเอง | {stops: [ถูกกักไหม], values: [ค่าตอนรัน]} */
  function inspect(ts, lib, lv, code, crates) {
    libFile = libFile || ts.createSourceFile('lib.d.ts', lib, 7);
    var own = ts.createSourceFile('main.ts', code, 7, true), text, at = [], src, host, prog, ds, bad = null, stops, values = [], js;
    if (own.parseDiagnostics.length) return { error: explain(ts, own.parseDiagnostics[0], own) };
    text = code + '\nexport {};\n'; crates.forEach(function (c, i) { var a = text.length; text += '{ ' + line(lv, c, i) + '; }\n'; at.push([a, text.length]); });
    src = ts.createSourceFile('main.ts', text, 7, true);
    host = { getSourceFile: function (n) { return n === 'main.ts' ? src : n === 'lib.d.ts' ? libFile : undefined; }, getDefaultLibFileName: function () { return 'lib.d.ts'; }, writeFile: function () {}, getCurrentDirectory: function () { return ''; }, getCanonicalFileName: function (f) { return f; }, useCaseSensitiveFileNames: function () { return true; }, getNewLine: function () { return '\n'; }, fileExists: function (f) { return f === 'main.ts' || f === 'lib.d.ts'; }, readFile: function () { return undefined; } };
    prog = ts.createProgram(['lib.d.ts', 'main.ts'], OPT, host); ds = prog.getSemanticDiagnostics(src); stops = crates.map(function () { return false; });
    ds.forEach(function (d) { if (d.start < code.length + 1) bad = bad || d; else at.forEach(function (r, i) { if (d.start >= r[0] && d.start < r[1]) stops[i] = true; }); });
    if (bad) return { error: explain(ts, bad, src) };
    js = ts.transpileModule(code, { compilerOptions: { target: 7, module: 1 } }).outputText;
    crates.forEach(function (c) { if (c.length < 3) { values.push(undefined); return; } try { values.push(new Function('exports', js + '\nreturn (' + c[0] + ');')({})); } catch (e) { values.push(String(e.message)); } });
    return { stops: stops, values: values };
  }
  function explain(ts, d, src) {
    var m = ts.flattenDiagnosticMessageText(d.messageText, '\n').split('\n')[0], q = (m.match(/'([^']*)'/g) || []).map(function (x) { return x.slice(1, -1); }), ln = src.getLineAndCharacterOfPosition(d.start).line + 1, c = d.code;
    if (c === 1110) return { why: 'ttype', line: ln }; if (c < 2000) return { why: 'tsyntax', line: ln };
    if (c === 2322 || c === 2345) return { why: 'tassign', line: ln, got: q[0], n: q[1] };
    if (c === 7006 || c === 7005 || c === 7034 || c === 7031) return { why: 'tany', line: ln, v: q[0] };
    if (c === 2304 || c === 2552 || c === 2318) return { why: 'tname', line: ln, v: q[0] };
    if (c === 2339 || c === 2551) return { why: 'tprop', line: ln, v: q[0] };
    if (c === 2362 || c === 2363 || c === 2365) return { why: 'tmath', line: ln };
    if (c === 2355 || c === 2366 || c === 7030) return { why: 'treturn', line: ln };
    return { why: 'tother', line: ln, v: m };
  }
  function good(c, r, i) { return r.stops[i] === !c[1] && (c.length < 3 || r.values[i] === c[2]); }
  function compare(crates, r) { // ของชิ้นแรกที่ตรวจพลาด → {why, v, n, got} | null
    for (var i = 0; i < crates.length; i++) if (!good(crates[i], r, i)) return crates[i][1] ? r.stops[i] ? { why: 'tstop', v: crates[i][0] } : { why: 'tvalue', v: crates[i][0], n: JSON.stringify(crates[i][2]), got: JSON.stringify(r.values[i]) || 'undefined' } : { why: 'tleak', v: crates[i][0] };
    return null;
  }

  /* Worker ตัวเดียวใช้ซ้ำ (โหลดตัวตรวจ ~3.6 MB ครั้งเดียว) · โค้ดวนไม่หยุด = ปิดแล้วเปิดใหม่ */
  var w = null, seq = 0, jobs = {}, MS = 5000, LOAD = 60000;
  function stop(why) { if (w) w.terminate(); w = null; Object.keys(jobs).forEach(function (k) { jobs[k].end({ error: { why: why } }); }); }
  function ask(id, code) { // ทุกคำขอมีเลขรอบ: คำตอบของรอบอุ่นเครื่องหรือด่านก่อนหน้าไม่ปนกับรอบที่กดรัน
    return new Promise(function (ok) {
      var n = ++seq, t; function arm(ms, why) { clearTimeout(t); t = setTimeout(function () { stop(why); }, ms); }
      if (!w) {
        try { w = new Worker('codespace-ts-worker.js'); } catch (e) { ok({ error: { why: 'tload' } }); return; }
        w.onmessage = function (e) { var j = jobs[e.data.n]; if (!j) return; if (e.data.ready) j.arm(MS, 'tslow'); else j.end(e.data); };
        w.onerror = function (e) { e.preventDefault(); stop('tload'); };
      }
      jobs[n] = { arm: arm, end: function (r) { clearTimeout(t); delete jobs[n]; ok(r); } };
      arm(LOAD, 'tload'); w.postMessage({ n: n, level: id, code: code });
    });
  }
  var STAMP = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="f-jade"/><circle cx="60" cy="60" r="43" class="f-dark"/><path d="M38 61L54 77L84 44" class="ts-ok"/></svg>';
  function stage(host, lv) {
    function sheet(r) {
      var t = TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'];
      function say(stopped, c, v) { return stopped ? t.tno : c.length > 2 ? JSON.stringify(v) || 'undefined' : t.tyes; } // มีค่าที่ต้องได้ = โชว์ค่านั้นแทนคำว่าผ่าน
      return { cols: [t.tcrate, t.tneed].concat(r ? [t.tgot] : []), rows: lv.crates.map(function (c, i) { return [c[0], say(!c[1], c, c[2])].concat(r ? [say(r.stops[i], c, r.values[i])] : []); }), marks: r && lv.crates.map(function (c, i) { return good(c, r, i) ? 'good' : 'bad'; }) };
    }
    ask(lv.id, null); // อุ่นตัวตรวจไว้ก่อนกดรัน
    return root.CodeSpaceScreen(host, {
      pages: ['gate'], label: function () { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].tcrate; }, page: function () { return sheet(); }, out: TEXT, outKey: 'tresult', gift: lv.boss ? STAMP : '',
      /* ดาว: 1 ตรวจของบนจอถูกทุกชิ้น · 2 ถูกกับของอีกชุด · 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'tempty' } };
        var r = await ask(lv.id, code); if (r.error) return { pass: false, stars: 0, commands: n, bad: r.error };
        var k = lv.crates.length, a = { stops: r.stops.slice(0, k), values: r.values.slice(0, k) }, b = { stops: r.stops.slice(k), values: r.values.slice(k) }, bad = compare(lv.crates, a);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (compare(lv.more, b) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: sheet(a) };
      }
    });
  }

  var TEXT = {
    th: {
      setts: 'TypeScript', tresult: 'ผลตรวจ', tcrate: 'ของ', tneed: 'ต้อง', tgot: 'ได้', tyes: 'ผ่าน', tno: 'กัก', gCrates: 'ตรวจถูกทุกชิ้น', winTs: 'ด่านตรวจของเปิดแล้ว',
      t1: 'รับแค่ตัวเลข', t2: 'ชื่อกับประตู', t3: 'ชั่งของก่อนโหลด', t4: 'ป้ายติดกล่อง', t5: 'กระเป๋าใส่ข้อความ', t6: 'แบบฟอร์มกล่อง', t7: 'หมายเหตุไม่บังคับ', t8: 'ไฟสองสี', t9: 'เลขหรือข้อความ', t10: 'เปิดด่านตรวจ',
      t1b: 'TypeScript คือ JavaScript ที่มีด่านตรวจ ของผิดชนิดถูกกักก่อนยานออก บอกชนิดของ `fuel` ว่าเป็น `number` ด่านจะรับแค่ตัวเลข',
      t2b: 'ข้อความคือ `string` ส่วนจริงหรือเท็จคือ `boolean` บอกชนิดให้ `ship` ที่เก็บชื่อยาน และ `open` ที่เก็บว่าประตูเปิดไหม',
      t3b: 'ฟังก์ชันก็ตรวจของที่รับเข้ามาได้ ใส่ชนิดให้ `kg` ในวงเล็บ ข้อความจะได้หลุดเข้าไปคูณไม่ได้',
      t4b: '`: string` หลังวงเล็บคือสัญญาว่าจะส่งข้อความกลับ แต่ตอนนี้ส่งตัวเลข แก้ให้ได้ป้ายแบบ `Box 4`',
      t5b: 'กระเป๋าใบนี้ใส่ได้เฉพาะข้อความ ลิสต์ของข้อความเขียนว่า `string[]`',
      t6b: '`type` คือแบบฟอร์มของกล่อง ทุกกล่องต้องมี `name` เป็นข้อความ และ `kg` เป็นตัวเลข ขาดหรือผิดชนิดจะถูกกัก',
      t7b: 'บางกล่องมีหมายเหตุ บางกล่องไม่มี ใส่ `?` หลังชื่อช่องแปลว่าไม่มีก็ได้ เพิ่ม `note` แบบไม่บังคับ',
      t8b: 'ไฟหน้าด่านมีแค่ `red` กับ `green` ใช้ `|` แปลว่าหรือ บอกให้ `light` เป็นได้แค่สองคำนี้',
      t9b: 'น้ำหนักบางทีมาเป็นข้อความ เช็กด้วย `typeof` ก่อน ถ้าเป็นข้อความให้แปลงด้วย `Number(kg)` แล้วค่อยคูณ',
      t10b: 'เพิ่มไฟ `light` ในแบบฟอร์ม บอกว่า `check` รับ `Crate` และส่ง `boolean` กลับ ให้ผ่านเฉพาะกล่องที่ไฟเขียว',
      t1h1: 'ชนิดอยู่หลังเครื่องหมาย :', t1h2: 'let fuel: number;', t2h1: 'ship เป็นข้อความ ส่วน open เป็นจริงหรือเท็จ', t2h2: 'let ship: string; แล้ว let open: boolean;', t3h1: 'ใส่ : number ต่อจาก kg', t3h2: 'function load(kg: number) {',
      t4h1: 'ข้อความบวกตัวเลขได้ข้อความ', t4h2: "return 'Box ' + id;", t5h1: 'วงเล็บเหลี่ยมอยู่หลังชนิด', t5h2: 'let bag: string[] = [];', t6h1: 'ช่องละบรรทัด ชื่อ แล้ว : แล้วชนิด', t6h2: 'name: string; แล้ว kg: number;',
      t7h1: '? อยู่ติดชื่อ ก่อนเครื่องหมาย :', t7h2: 'note?: string;', t8h1: 'แต่ละคำอยู่ในเครื่องหมายคำพูด คั่นด้วย |', t8h2: "let light: 'red' | 'green';", t9h1: 'ใน if บรรทัดนั้น TypeScript รู้แล้วว่า kg เป็นข้อความ', t9h2: "if (typeof kg === 'string') { return Number(kg) * 2; }",
      t10h1: 'รวมด่าน 3, 4, 6 และ 8 เข้าด้วยกัน', t10h2: "light: 'red' | 'green'; แล้ว check(box: Crate): boolean แล้ว return box.light === 'green';",
      wtempty: 'ยังไม่มีโค้ด', wtload: 'โหลดตัวตรวจไม่ได้ เช็กเน็ตแล้วลองใหม่', wtslow: 'โค้ดวนไม่หยุด', wttype: 'ยังไม่ได้บอกชนิด', wtsyntax: 'เขียนไม่ครบ ลองดูวงเล็บ ปีกกา และเครื่องหมายคำพูด', wtassign: 'ต้องเป็น {n} แต่ได้ {got}', wtany: 'ยังไม่ได้บอกชนิดของ {v}', wtname: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wtprop: 'ไม่มีช่องชื่อ {v}', wtmath: 'คูณหรือลบได้เฉพาะตัวเลข', wtreturn: 'บางทางยังไม่ได้ส่งค่ากลับ', wtother: 'TypeScript บอกว่า {v}',
      wtstop: 'ด่านกัก {v} ทั้งที่ต้องผ่าน', wtleak: '{v} หลุดผ่านด่านไป', wtvalue: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setts: 'TypeScript', tresult: 'Result', tcrate: 'Item', tneed: 'Should', tgot: 'Did', tyes: 'pass', tno: 'stop', gCrates: 'Every item checked right', winTs: 'The checkpoint is open',
      t1: 'Numbers only', t2: 'A name and a door', t3: 'Weigh before loading', t4: 'Box labels', t5: 'A bag for text', t6: 'The crate form', t7: 'An optional note', t8: 'Two lights', t9: 'Number or text', t10: 'Open the checkpoint',
      t1b: 'TypeScript is JavaScript with a checkpoint. The wrong kind of item is stopped before launch. Say that `fuel` is a `number`, so only numbers get in.',
      t2b: 'Text is `string`. True or false is `boolean`. Give a type to `ship`, which holds a name, and to `open`, which says whether the door is open.',
      t3b: 'A function can check what it is given, too. Add a type to `kg` in the parentheses so text cannot slip in.',
      t4b: '`: string` after the parentheses is a promise to return text, but this returns a number. Fix it to make labels like `Box 4`.',
      t5b: 'This bag holds only text. A list of text is written `string[]`.',
      t6b: '`type` is a form for crates. Every crate needs a `name` that is text and a `kg` that is a number. Anything missing or wrong is stopped.',
      t7b: 'Some crates have a note and some do not. A `?` after the name means it can be left out. Add an optional `note`.',
      t8b: 'The checkpoint light is only `red` or `green`. `|` means or. Let `light` be only those two words.',
      t9b: 'A weight sometimes arrives as text. Check with `typeof` first. If it is text, turn it into a number with `Number(kg)` before you multiply.',
      t10b: 'Add `light` to the form. Say that `check` takes a `Crate` and returns a `boolean`. Only crates with a green light may pass.',
      t1h1: 'The type goes after the : sign.', t1h2: 'let fuel: number;', t2h1: 'ship is text. open is true or false.', t2h2: 'let ship: string; then let open: boolean;', t3h1: 'Put : number right after kg.', t3h2: 'function load(kg: number) {',
      t4h1: 'Text plus a number makes text.', t4h2: "return 'Box ' + id;", t5h1: 'The square brackets go after the type.', t5h2: 'let bag: string[] = [];', t6h1: 'One line for each part: name, then :, then type.', t6h2: 'name: string; then kg: number;',
      t7h1: 'The ? touches the name, before the : sign.', t7h2: 'note?: string;', t8h1: 'Each word has quote marks, with | between them.', t8h2: "let light: 'red' | 'green';", t9h1: 'Inside the if, TypeScript already knows kg is text.', t9h2: "if (typeof kg === 'string') { return Number(kg) * 2; }",
      t10h1: 'Put levels 3, 4, 6 and 8 together.', t10h2: "light: 'red' | 'green'; then check(box: Crate): boolean then return box.light === 'green';",
      wtempty: 'There is no code yet.', wtload: 'The checker did not load. Check your connection and try again.', wtslow: 'The code never stops.', wttype: 'The type is missing.', wtsyntax: 'Something is missing. Check the brackets, braces and quote marks.', wtassign: 'It should be {n}, but it is {got}.', wtany: '{v} has no type yet.', wtname: '{v} is not known. Check the spelling.', wtprop: 'There is no part called {v}.', wtmath: 'Only numbers can be multiplied or subtracted.', wtreturn: 'One path does not return a value.', wtother: 'TypeScript says: {v}',
      wtstop: '{v} was stopped, but it should pass.', wtleak: '{v} got through the checkpoint.', wtvalue: '{v} should give {n}. It gave {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, inspect: inspect, compare: compare, stage: stage };
});
