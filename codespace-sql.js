/* codespace-sql.js — ชุด SQL ของเกม Homeward: คดีแบตหาย สืบจากสมุดบันทึกของยาน · กฎ: docs/rules/codespace.md
   ข้อมูล/ตัวเทียบผลไม่แตะ DOM (ใช้ใน codespace-sql-worker.js และเทสต์ด้วย) · stage() = จอสมุดบันทึกในฉาก */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceSql = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var COLS = { crew: ['id', 'name', 'job', 'height'], cargo: ['id', 'item', 'room', 'weight'], doors: ['id', 'crew_id', 'room', 'hour'], meals: ['id', 'food', 'crew_id'], report: ['name', 'times'], trips: ['id', 'planet', 'month', 'crates'] };
  /* สมุดเล่มจริง + สมุดเล่มอื่น (ดาวที่ 2: คำสั่งเดียวต้องตอบถูกเมื่อข้อมูลเปลี่ยน) */
  var BOOKS = [{
    crew: [[1, 'Mira', 'captain', 172], [2, 'Otto', 'engineer', 181], [3, 'Suda', 'medic', 158], [4, 'Ken', 'engineer', 165], [5, 'Lin', 'botanist', 169], [6, 'Tao', 'pilot', 175], [7, 'Nibs', 'cat', 25]],
    cargo: [[1, 'water', 'lab', 60], [2, 'battery', 'sleep', 45], [3, 'blanket', 'sleep', 3], [4, 'seeds', 'garden', 12], [5, 'mattress', 'sleep', 40], [6, 'drill', 'power', 55], [7, 'fish', 'kitchen', 8]],
    doors: [[1, 2, 'power', 9], [2, 5, 'garden', 10], [3, 7, 'power', 23], [4, 3, 'lab', 11], [5, 4, 'power', 14], [6, 2, 'power', 16], [7, 7, 'kitchen', 18], [8, 1, 'power', 20], [9, 7, 'sleep', 22]],
    meals: [[1, 'soup', 1], [2, 'rice', 2], [3, 'tuna', null], [4, 'bread', 5], [5, 'milk', null]], report: [], trips: [[1, 'Mars', 1, 40], [2, 'Moon', 1, 25], [3, 'Mars', 2, 60], [4, 'Venus', 2, 10], [5, 'Moon', 3, 35], [6, 'Mars', 3, 20], [7, 'Moon', 4, 80]]
  }, {
    crew: [[1, 'Ada', 'engineer', 170], [2, 'Bo', 'pilot', 160], [3, 'Cy', 'engineer', 190], [4, 'Dee', 'cat', 30]],
    cargo: [[1, 'pillow', 'sleep', 2], [2, 'robot', 'sleep', 70], [3, 'battery', 'lab', 45], [4, 'bed', 'sleep', 41], [5, 'fish', 'kitchen', 9]],
    doors: [[1, 3, 'power', 21], [2, 1, 'power', 5], [3, 2, 'lab', 23], [4, 3, 'sleep', 8], [5, 4, 'power', 12], [6, 3, 'garden', 6]],
    meals: [[1, 'egg', 2], [2, 'shrimp', null], [3, 'corn', 3]], report: [], trips: [[1, 'Io', 1, 70], [2, 'Venus', 2, 15], [3, 'Io', 2, 5], [4, 'Venus', 3, 90], [5, 'Mars', 4, 30]]
  }];
  var JOIN = 'SELECT crew.name, doors.room\nFROM doors\nJOIN crew ON crew.id = doors.crew_id';
  /* [id, หน้าสมุด, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว, ต้องเรียงลำดับ] */
  var LEVELS = [
    ['q1', ['crew'], '', 'SELECT * FROM crew', ['SELECT ', '* ', 'FROM ', 'crew '], 'SELECT', 1],
    ['q2', ['crew'], 'SELECT * FROM crew', 'SELECT name, job FROM crew', ['name', 'job', ', '], 'name, job', 1],
    ['q3', ['crew'], 'SELECT name FROM crew\n', "SELECT name FROM crew\nWHERE job = 'engineer'", ['WHERE ', 'job ', '= ', "'engineer'"], 'WHERE', 2],
    ['q4', ['cargo'], "SELECT item FROM cargo\nWHERE room = 'sleep'\n", "SELECT item FROM cargo\nWHERE room = 'sleep'\nAND weight > 40", ['AND ', 'weight ', '> ', '40'], 'AND', 2],
    ['q5', ['doors'], "SELECT * FROM doors\nWHERE room = 'power'\n", "SELECT * FROM doors\nWHERE room = 'power'\nORDER BY hour", ['ORDER BY ', 'hour '], 'ORDER BY', 3, true],
    ['q6', ['doors'], "SELECT crew_id FROM doors\nWHERE room = 'power'\nORDER BY hour\n", "SELECT crew_id FROM doors\nWHERE room = 'power'\nORDER BY hour DESC\nLIMIT 1", [' DESC', 'LIMIT ', '1'], 'LIMIT', 3, true],
    ['q7', ['doors'], "SELECT  FROM doors\nWHERE room = 'power'", "SELECT COUNT(*) FROM doors\nWHERE room = 'power'", ['COUNT(*)'], 'COUNT', 4],
    ['q8', ['doors'], 'SELECT crew_id, COUNT(*)\nFROM doors\n', 'SELECT crew_id, COUNT(*)\nFROM doors\nGROUP BY crew_id', ['GROUP BY ', 'crew_id '], 'GROUP BY', 4],
    ['q9', ['doors', 'crew'], 'SELECT crew.name, doors.room\nFROM doors\nJOIN crew ON ', JOIN, ['crew.id ', '= ', 'doors.crew_id '], 'JOIN', 5],
    ['q10', ['doors', 'crew'], '', "SELECT crew.name\nFROM doors\nJOIN crew ON crew.id = doors.crew_id\nWHERE doors.room = 'power'\nORDER BY doors.hour DESC\nLIMIT 1",
      ['SELECT ', 'crew.name ', 'FROM ', 'doors ', 'JOIN ', 'crew ', 'ON ', 'crew.id ', '= ', 'doors.crew_id ', 'WHERE ', 'doors.room ', "'power' ", 'ORDER BY ', 'doors.hour ', 'DESC ', 'LIMIT ', '1'], 'Nibs?', 5, true],
    /* ตอนที่ 2 แก้สมุด: ช่องที่ 9 = ตารางที่ตรวจหลังรัน (visits = ตรวจโครงตาราง) ช่องที่ 10 = ตำแหน่งเคอร์เซอร์ */
    ['q11', ['cargo'], 'INSERT INTO cargo\n', "INSERT INTO cargo\nVALUES (8, 'cat bed', 'sleep', 4)", ['VALUES ', '(8, ', "'cat bed', ", "'sleep', ", '4)'], 'INSERT', 2, false, 'cargo'],
    ['q12', ['cargo'], "UPDATE cargo\nSET room = 'power'\n", "UPDATE cargo\nSET room = 'power'\nWHERE item = 'battery'", ['WHERE ', 'item ', '= ', "'battery'"], 'UPDATE', 2, false, 'cargo'],
    ['q13', ['cargo'], '', "DELETE FROM cargo\nWHERE item = 'fish'", ['DELETE ', 'FROM ', 'cargo ', 'WHERE ', 'item ', '= ', "'fish'"], 'DELETE', 2, false, 'cargo'],
    ['q14', ['meals'], 'SELECT food FROM meals\n', 'SELECT food FROM meals\nWHERE crew_id IS NULL', ['WHERE ', 'crew_id ', 'IS NULL'], 'IS NULL', 3],
    ['q15', ['crew', 'meals'], 'SELECT crew.name, meals.food\nFROM crew\nJOIN meals ON meals.crew_id = crew.id', 'SELECT crew.name, meals.food\nFROM crew\nLEFT JOIN meals ON meals.crew_id = crew.id', ['LEFT '], 'LEFT JOIN', 3, false, '', 39],
    ['q16', ['doors'], 'SELECT crew_id, COUNT(*)\nFROM doors\nGROUP BY crew_id\n', 'SELECT crew_id, COUNT(*)\nFROM doors\nGROUP BY crew_id\nHAVING COUNT(*) > 1', ['HAVING ', 'COUNT(*) ', '> ', '1'], 'HAVING', 4],
    ['q17', ['doors'], 'CREATE TABLE visits (\n  id INTEGER PRIMARY KEY,\n  \n)', 'CREATE TABLE visits (\n  id INTEGER PRIMARY KEY,\n  name TEXT,\n  hour INTEGER\n)', ['name ', 'TEXT', ', ', 'hour ', 'INTEGER'], 'CREATE', 4, false, 'visits', 50],
    ['q18', ['doors', 'crew', 'report'], '', "INSERT INTO report\nSELECT crew.name, COUNT(*)\nFROM doors\nJOIN crew ON crew.id = doors.crew_id\nWHERE doors.room = 'power'\nGROUP BY crew.name",
      ['INSERT INTO ', 'report ', 'SELECT ', 'crew.name', ', ', 'COUNT(*) ', 'FROM ', 'doors ', 'JOIN ', 'crew ', 'ON ', 'crew.id ', '= ', 'doors.crew_id ', 'WHERE ', 'doors.room ', "'power' ", 'GROUP BY '], 'report', 5, false, 'report'],
    /* ตอนที่ 3 วิเคราะห์เที่ยวบิน */
    ['q19', ['trips'], 'SELECT  FROM trips', 'SELECT DISTINCT planet FROM trips', ['DISTINCT ', 'planet'], 'DISTINCT', 1, false, '', 7],
    ['q20', ['trips'], 'SELECT planet, SUM(crates)\nFROM trips\nGROUP BY planet\n', 'SELECT planet, SUM(crates)\nFROM trips\nGROUP BY planet\nORDER BY SUM(crates) DESC', ['ORDER BY ', 'SUM(crates) ', 'DESC'], 'SUM', 1, true],
    ['q21', ['trips'], 'SELECT planet, \nFROM trips\nGROUP BY planet', 'SELECT planet, ROUND(AVG(crates), 1)\nFROM trips\nGROUP BY planet', ['ROUND(', 'AVG(crates)', ', ', '1)'], 'AVG', 2, false, '', 15],
    ['q22', ['trips'], 'SELECT id, \nFROM trips', "SELECT id, CASE WHEN crates >= 40 THEN 'big' ELSE 'small' END AS size\nFROM trips", ['CASE ', 'WHEN ', 'crates >= 40 ', "THEN 'big' ", "ELSE 'small' ", 'END ', 'AS size'], 'CASE', 2, false, '', 11],
    ['q23', ['trips'], 'SELECT id, crates\nFROM trips\nWHERE crates > ', 'SELECT id, crates\nFROM trips\nWHERE crates > (SELECT AVG(crates) FROM trips)', ['(', 'SELECT ', 'AVG(crates) ', 'FROM ', 'trips', ')'], '( SELECT )', 3],
    ['q24', ['trips'], 'WITH totals AS (\n  SELECT planet, SUM(crates) AS total\n  FROM trips\n  GROUP BY planet\n)\n', 'WITH totals AS (\n  SELECT planet, SUM(crates) AS total\n  FROM trips\n  GROUP BY planet\n)\nSELECT planet FROM totals WHERE total > 100', ['SELECT ', 'planet ', 'FROM ', 'totals ', 'WHERE ', 'total ', '> ', '100'], 'WITH', 3],
    ['q25', ['trips'], 'SELECT id, crates, \nFROM trips', 'SELECT id, crates, SUM(crates) OVER (ORDER BY id) AS so_far\nFROM trips', ['SUM(crates) ', 'OVER ', '(ORDER BY id) ', 'AS so_far'], 'OVER', 4, false, '', 19],
    ['q26', ['trips'], 'SELECT id, crates - \nFROM trips', 'SELECT id, crates - LAG(crates) OVER (ORDER BY id) AS change\nFROM trips', ['LAG(crates) ', 'OVER ', '(ORDER BY id) ', 'AS change'], 'LAG', 4, false, '', 20],
    ['q27', ['trips'], 'SELECT planet, crates, \nFROM trips', 'SELECT planet, crates, RANK() OVER (PARTITION BY planet ORDER BY crates DESC) AS place\nFROM trips', ['RANK() ', 'OVER (', 'PARTITION BY planet ', 'ORDER BY crates ', 'DESC', ') ', 'AS place'], 'RANK', 5, false, '', 23],
    ['q28', ['trips'], '', 'WITH ranked AS (\nSELECT planet, crates, RANK() OVER (PARTITION BY planet ORDER BY crates DESC) AS place\nFROM trips\n)\nSELECT planet, crates\nFROM ranked\nWHERE place = 1', ['WITH ranked AS (', 'SELECT ', 'planet, crates', ', RANK() ', 'OVER (', 'PARTITION BY planet ', 'ORDER BY crates ', 'DESC', ')', ' AS place', 'FROM ', 'trips', ')', 'SELECT ', 'planet, crates', 'FROM ', 'ranked', 'WHERE ', 'place = 1'], 'top 1', 5]
  ].map(function (r, i, all) { return { id: r[0], web: true, sql: true, kind: 'sql', tables: r[1], starter: r[2], solution: r[3], keys: r[4].filter(function (k, n, a) { return a.indexOf(k) === n; }), type: r[4], tag: r[5], planet: r[6], ordered: !!r[7], after: r[8] || '', part: i < 10 ? 1 : i < 18 ? 2 : 3, caret: r[0] === 'q7' ? [7, 7] : r[9] ? [r[9], r[9]] : null, par: count(r[3]), boss: i === 9 || i === 17 || i === all.length - 1, win: i > 17 ? 'winSql3' : i > 9 ? 'winSql2' : '' }; });

  function bare(s) { return String(s).replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/g, function (x) { return x.replace(/[^\n]/g, ' '); }); } // ตัดคอมเมนต์กับข้อความในเครื่องหมายคำพูด เลขบรรทัดไม่เลื่อน
  function count(code) { return (bare(code).match(/\b(select|from|where|and|or|join|on|order\s+by|group\s+by|having|limit|union|with|distinct|insert|values|update|set|delete|create)\b/gi) || []).length; }
  function lineOf(code, word) { // บรรทัดแรกที่มีคำนี้
    var i = word ? String(code).toLowerCase().indexOf(String(word).toLowerCase()) : -1; return i < 0 ? 0 : code.slice(0, i).split('\n').length;
  }

  /* เทียบผลกับเฉลย → null = ตรง | {why, v, n, got} */
  function diff(want, got, ordered) {
    if (!got || !got.cols.length) return { why: 'qnone' };
    function key(rows) { return rows.map(function (r) { return JSON.stringify(r); }); }
    var a = key(want.rows), b = key(got.rows), low = function (c) { return String(c).toLowerCase(); };
    if (a.join() === b.join()) return null;
    if (want.cols.length !== got.cols.length) return { why: 'qcols', n: want.cols.length, got: got.cols.length };
    var miss = want.cols.filter(function (c) { return !/\(/.test(c) && got.cols.map(low).indexOf(low(c)) < 0; })[0];
    if (miss) return { why: 'qcol', v: miss };
    if (want.cols.map(low).join() !== got.cols.map(low).join() && !/\(/.test(want.cols.join())) return { why: 'qswap', v: want.cols.join(', ') };
    if (a.length !== b.length) return { why: b.length > a.length ? 'qmany' : 'qfew', n: a.length, got: b.length };
    if (a.slice().sort().join() === b.slice().sort().join()) return ordered ? { why: 'qorder' } : null;
    return { why: 'qvalue' };
  }
  /* ด่านที่แก้สมุด: เทียบตารางก่อน/หลังรัน → null = ตรง | {why, n, got} · schema = แถวของโครงตาราง [ชื่อ, ชนิด, เป็นคีย์] */
  function change(before, want, got) {
    function keys(t) { return t.rows.map(function (r) { return JSON.stringify(r); }).sort(); }
    function lost(a, b) { b = b.slice(); return a.filter(function (x) { var i = b.indexOf(x); if (i >= 0) b.splice(i, 1); return i < 0; }).length; } // กี่แถวเดิมที่หายหรือถูกแก้
    var o = keys(before), w = keys(want), g = keys(got); if (w.join() === g.join()) return null;
    if (o.join() === g.join()) return { why: 'qsame' };
    var n = lost(o, w), m = lost(o, g); if (m > n) return { why: n ? 'qtoo' : 'qhurt', n: n, got: m };
    if (g.length !== w.length) return { why: g.length > w.length ? 'qmany' : 'qfew', n: w.length, got: g.length };
    return { why: 'qwrong' };
  }
  function schema(want, got) {
    if (!got.rows.length) return { why: 'qnomake' };
    var by = {}, bad = null, up = function (r) { return String(r[1]).toUpperCase(); }; got.rows.forEach(function (r) { by[String(r[0]).toLowerCase()] = r; });
    want.rows.some(function (r) { var g = by[r[0]]; bad = !g ? { why: 'qcol', v: r[0] } : up(g) !== up(r) ? { why: 'qtype', v: r[0], n: r[1] } : !g[2] !== !r[2] ? { why: 'qpk', v: r[0] } : null; return bad; });
    return bad || (got.rows.length > want.rows.length ? { why: 'qcols', n: want.rows.length, got: got.rows.length } : null);
  }
  function judge(lv, before, want, got) { return lv.after === 'visits' ? schema(want, got) : lv.after ? change(before, want, got) : diff(want, got, lv.ordered); }
  function explain(msg, code) { // ข้อความของ SQLite → {why, v, line}
    var k, lines = String(code).trimEnd().split('\n').length;
    if ((k = /no such table: (\S+)/.exec(msg))) return { why: 'qtable', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /no such column: (\S+)/.exec(msg))) return { why: 'qnocol', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /no such function: (\S+)/.exec(msg))) return { why: 'qfunc', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /ambiguous column name: (\S+)/.exec(msg))) return { why: 'qboth', v: k[1], line: lineOf(code, k[1]) };
    if (/misuse of aggregate/.test(msg)) return { why: 'qagg', line: lineOf(code, 'where') };
    if ((k = /has (\d+) columns but (\d+) values/.exec(msg))) return { why: 'qvals', n: +k[1], got: +k[2], line: lineOf(code, 'values') || lineOf(code, 'select') };
    if (/UNIQUE constraint/.test(msg)) return { why: 'qdup', line: 0 };
    if (/unrecognized token/.test(msg)) return { why: 'qquote', line: lineOf(code, "'") || lineOf(code, '"') };
    if (/incomplete input/.test(msg)) return { why: 'qend', line: lines };
    if ((k = /near "([^"]+)": syntax error/.exec(msg))) return { why: 'qnear', v: k[1], line: lineOf(code, k[1]) };
    return { why: 'qother', v: msg, line: 0 };
  }

  /* ── ตัวรัน: SQLite ใน Worker (คำสั่งที่วนไม่จบถูกปิดได้จริง) ── */
  var worker = null, MS = 4000;
  function ask(id, code) { // → {main, alt, want: [ผล, ผล], error} | {error: 'load'|'slow'}
    return new Promise(function (ok) {
      var w; try { w = worker = worker || new Worker('codespace-sql-worker.js'); } catch (e) { ok({ error: 'load' }); return; }
      function end(r, kill) { clearTimeout(t); w.onmessage = w.onerror = null; if (kill) { w.terminate(); if (worker === w) worker = null; } ok(r); }
      var t = setTimeout(function () { end({ error: 'load' }, true); }, 20000);
      w.onmessage = function (e) { if (e.data.type === 'ready') { clearTimeout(t); t = setTimeout(function () { end({ error: 'slow' }, true); }, MS); } else end(e.data, e.data.error === 'load'); };
      w.onerror = function (e) { e.preventDefault(); end({ error: 'load' }, true); };
      w.postMessage({ level: id, code: code });
    });
  }

  var CAT = '<svg class="sq-gift sq-cat" viewBox="0 0 150 74" aria-hidden="true"><rect x="8" y="42" width="134" height="30" rx="8" class="f-gold-lo"/><rect x="8" y="42" width="134" height="22" rx="8" class="f-gold"/><rect x="140" y="50" width="8" height="12" rx="3" class="f-hull-lo"/><path d="M80 44l-9 12h8l-4 12 13-15h-8l5-9Z" class="f-dark"/>' +
    '<path d="M34 44Q30 12 72 12T122 44Z" class="f-hull"/><path d="M120 42Q138 40 130 24" fill="none" class="s-hull" stroke-width="8" stroke-linecap="round"/><path d="M70 13q6 8 0 16M88 14q6 8 1 16" fill="none" class="s-gold" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="30" r="17" class="f-hull"/><path d="M27 23l2-16 11 9ZM45 15l11-9 1 17Z" class="f-hull"/><path d="M31 31q4 4 8 0M46 31q4 4 8 0" fill="none" class="s-dark" stroke-width="2.4" stroke-linecap="round"/><circle cx="42.5" cy="36" r="2" class="f-err"/></svg>';
  function stage(host, lv) {
    return root.CodeSpaceScreen(host, {
      pages: lv.tables, page: function (n) { return { cols: COLS[n], rows: BOOKS[0][n] }; }, out: TEXT, outKey: 'qresult', noneKey: 'qzero', gift: lv.boss && lv.part < 3 ? CAT : '',
      /* → {pass, stars: 1 ผลตรง / 2 ตรงกับสมุดเล่มอื่นด้วย / 4 ไม่เกิน par, commands, bad, show: ตารางผล} */
      check: async function (text) {
        var n = count(text); if (!bare(text).trim()) return { pass: false, stars: 0, commands: 0, bad: { why: 'qempty' } };
        var r = await ask(lv.id, text);
        if (r.error) return { pass: false, stars: 0, commands: n, bad: r.error === 'load' ? { why: 'qload' } : r.error === 'slow' ? { why: 'qslow' } : explain(r.error, text) };
        var bad = judge(lv, r.before[0], r.want[0], r.main), wide = !bad && !judge(lv, r.before[1], r.want[1], r.alt);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: r.main && r.main.cols.length ? r.main : null };
      }
    });
  }

  var TEXT = {
    th: {
      setsql: 'SQL', qresult: 'ผลลัพธ์', sqlpart1: 'คดีแบตหาย', sqlpart2: 'แก้สมุดของยาน', winSql2: 'รายงานถึงมือกัปตันแล้ว', qzero: 'ไม่มีข้อมูล', gAnswer: 'ได้คำตอบ', gWide: 'ใช้กับสมุดเล่มอื่นได้', winSql: 'เจอแล้ว แมวนอนกอดแบต',
      q1: 'เปิดสมุดลูกเรือ', q2: 'เอาแค่ที่อยากรู้', q3: 'ใครถือกุญแจ', q4: 'ของหนักในห้องนอน', q5: 'ไล่ตามเวลา', q6: 'คนสุดท้าย', q7: 'เปิดกี่ครั้ง', q8: 'ใครเดินบ่อย', q9: 'รหัสนี้คือใคร', q10: 'ปิดคดีแบตหาย',
      q1b: 'เช้านี้แบตหลักหายไป เบาะแสอยู่ในสมุดของยาน เริ่มจากดูลูกเรือทุกคน `SELECT *` แปลว่าเอาทุกคอลัมน์ `FROM crew` แปลว่าจากหน้า crew',
      q2b: 'สมุดมีข้อมูลเยอะเกินไป เปลี่ยน `*` เป็นชื่อคอลัมน์ที่อยากได้ คั่นด้วยจุลภาค ตอนนี้ขอแค่ `name` กับ `job`',
      q3b: 'กุญแจห้องแบตอยู่กับช่างเท่านั้น หาชื่อคนที่ `job` เป็น `\'engineer\'` ด้วย `WHERE` ข้อความต้องอยู่ในเครื่องหมาย `\' \'`',
      q4b: 'ช่างบอกว่าแบตหนักเกิน 40 กิโล ลองหาของในห้อง sleep ที่หนักกว่า 40 เพิ่มเงื่อนไขที่สองด้วย `AND`',
      q5b: 'แบตไปอยู่ในห้องนอนได้ยังไง ดูบันทึกประตูห้อง power แล้วเรียงตามเวลา `hour` จากเช้าไปดึกด้วย `ORDER BY`',
      q6b: 'คนที่เข้าห้อง power เป็นคนสุดท้ายน่าสงสัยที่สุด เรียงจากดึกไปเช้าด้วย `DESC` แล้วเอาแค่แถวเดียวด้วย `LIMIT 1`',
      q7b: 'กัปตันถามว่าประตูห้อง power เปิดไปกี่ครั้ง ไม่ต้องนั่งนับเอง ให้ `COUNT(*)` นับแถวให้',
      q8b: 'ใครเดินไปมาบ่อยที่สุด นับแยกทีละคนด้วย `GROUP BY` แถวที่ `crew_id` เหมือนกันจะรวมเป็นกลุ่มเดียว',
      q9b: 'บันทึกประตูมีแต่รหัส ชื่ออยู่ในสมุดลูกเรือ ต่อสองหน้าด้วย `JOIN` โดยบอกหลัง `ON` ว่า `crew.id` ตรงกับ `doors.crew_id`',
      q10b: 'ปิดคดีด้วยคำสั่งเดียว ขอชื่อคนสุดท้ายที่เข้าห้อง power ใช้ทุกอย่างที่เรียนมา',
      q11: 'ที่นอนแมว', q12: 'แบตกลับบ้าน', q13: 'ปลาหายไปไหน', q14: 'จานไม่มีเจ้าของ', q15: 'ใครยังไม่ได้กิน', q16: 'ขาประจำ', q17: 'สมุดเล่มใหม่', q18: 'รายงานถึงกัปตัน',
      q11b: 'Nibs ได้ที่นอนใหม่ จดลงหน้า cargo ด้วย `INSERT INTO` แล้วใส่ค่าหลัง `VALUES` ตามลำดับคอลัมน์ รหัส 8 ชื่อ `\'cat bed\'` ห้อง `\'sleep\'` หนัก 4',
      q12b: 'แบตกลับห้อง power แล้ว แต่คำสั่งนี้จะย้ายของทุกชิ้น เติม `WHERE` ให้แก้เฉพาะแถวที่ `item` เป็น `\'battery\'`',
      q13b: 'ปลาในครัวโดน Nibs กินไปแล้ว ลบแถวนั้นออกด้วย `DELETE FROM` อย่าลืม `WHERE` ไม่อย่างนั้นจะหายทั้งหน้า',
      q14b: 'มีจานที่ไม่มีใครจดชื่อ ช่องว่างแบบนี้เรียกว่า `NULL` หาอาหารที่ `crew_id` ว่าง โดยใช้ `IS NULL` เพราะเครื่องหมาย `=` ใช้กับ `NULL` ไม่ได้',
      q15b: 'กัปตันอยากเห็นลูกเรือทุกคน รวมคนที่ยังไม่ได้กิน แต่ `JOIN` ทิ้งคนที่ไม่มีคู่ เติม `LEFT` ข้างหน้าเพื่อเก็บทุกคนจากหน้าแรกไว้',
      q16b: 'ใครผ่านประตูมากกว่า 1 ครั้ง `WHERE` กรองทีละแถวก่อนจัดกลุ่ม ส่วน `HAVING` กรองกลุ่มหลังนับเสร็จ',
      q17b: 'สร้างหน้าใหม่ชื่อ visits ไว้จดแขก บอกชื่อคอลัมน์กับชนิดข้อมูล ข้อความคือ `TEXT` ตัวเลขคือ `INTEGER` เติม `name` กับ `hour` ให้ครบ',
      q18b: 'ทำรายงานให้กัปตัน นับว่าแต่ละคนเข้าห้อง power กี่ครั้ง แล้วเก็บลงหน้า report ในคำสั่งเดียว ต่อ `INSERT INTO report` ด้วย `SELECT` ได้เลย ไม่ต้องใช้ `VALUES`',
      q11h1: 'ค่าสี่ตัวอยู่ในวงเล็บเดียว คั่นด้วยจุลภาค', q11h2: "บรรทัดที่สอง: VALUES (8, 'cat bed', 'sleep', 4)",
      q12h1: 'WHERE ใช้เหมือนตอนค้นหา', q12h2: "บรรทัดที่สาม: WHERE item = 'battery'",
      q13h1: 'DELETE FROM ชื่อหน้า แล้วตามด้วย WHERE', q13h2: "DELETE FROM cargo แล้วขึ้นบรรทัดใหม่ WHERE item = 'fish'",
      q14h1: 'WHERE คอลัมน์ IS NULL', q14h2: 'บรรทัดที่สอง: WHERE crew_id IS NULL',
      q15h1: 'แก้แค่คำหน้า JOIN', q15h2: 'บรรทัดที่สาม: LEFT JOIN meals ON meals.crew_id = crew.id',
      q16h1: 'HAVING อยู่หลัง GROUP BY', q16h2: 'บรรทัดสุดท้าย: HAVING COUNT(*) > 1',
      q17h1: 'แต่ละคอลัมน์คือชื่อ เว้นวรรค แล้วชนิด คั่นด้วยจุลภาค ตัวสุดท้ายไม่ต้องมีจุลภาค', q17h2: 'ในที่ว่าง: name TEXT, hour INTEGER',
      q18h1: 'เขียน SELECT ให้ได้ชื่อกับจำนวนก่อน แล้วค่อยใส่ INSERT INTO report ไว้บนสุด', q18h2: "ต่อสองหน้า กรอง doors.room = 'power' แล้ว GROUP BY crew.name",
      q1h1: 'เขียนสี่คำต่อกันในบรรทัดเดียว เว้นวรรคระหว่างคำ', q1h2: 'SELECT * FROM crew',
      q2h1: 'แก้เฉพาะระหว่าง SELECT กับ FROM', q2h2: 'SELECT name, job FROM crew',
      q3h1: 'ต่อท้ายด้วย WHERE คอลัมน์ = ค่า', q3h2: "บรรทัดที่สอง: WHERE job = 'engineer'",
      q4h1: 'AND ตามด้วยเงื่อนไขอีกข้อ มากกว่าใช้ >', q4h2: 'บรรทัดที่สาม: AND weight > 40',
      q5h1: 'ORDER BY ตามด้วยคอลัมน์ที่ใช้เรียง', q5h2: 'บรรทัดที่สาม: ORDER BY hour',
      q6h1: 'DESC ต่อท้าย hour ส่วน LIMIT อยู่บรรทัดสุดท้าย', q6h2: 'ORDER BY hour DESC แล้วขึ้นบรรทัดใหม่ LIMIT 1',
      q7h1: 'ใส่ COUNT(*) ในที่ว่างหลัง SELECT', q7h2: 'SELECT COUNT(*) FROM doors',
      q8h1: 'จัดกลุ่มตามคอลัมน์ที่บอกว่าเป็นใคร', q8h2: 'บรรทัดที่สาม: GROUP BY crew_id',
      q9h1: 'รหัสสองหน้าต้องเท่ากัน', q9h2: 'ON crew.id = doors.crew_id',
      q10h1: 'ลำดับคือ SELECT, FROM, JOIN, WHERE, ORDER BY, LIMIT', q10h2: "ต่อสองหน้าเหมือนด่าน 9 กรอง doors.room = 'power' แล้วเรียง doors.hour DESC เอาแถวเดียว",
      sqlpart3: 'วิเคราะห์เที่ยวบิน', winSql3: 'รู้แล้วว่าแต่ละดาวขนได้มากสุดเท่าไร',
      q19: 'ไปดาวไหนมาบ้าง', q20: 'ดาวไหนขนเยอะสุด', q21: 'ปกติขนกี่ลัง', q22: 'เที่ยวใหญ่ เที่ยวเล็ก', q23: 'มากกว่าค่าเฉลี่ย', q24: 'ตั้งชื่อให้ผลลัพธ์', q25: 'ยอดสะสม', q26: 'เทียบกับเที่ยวก่อน', q27: 'อันดับในแต่ละดาว', q28: 'เที่ยวที่ดีที่สุด',
      q19b: 'หน้า trips จดทุกเที่ยวที่ยานขนลัง ชื่อดาวเลยซ้ำกันหลายแถว `DISTINCT` ตัดแถวที่ซ้ำออก ขอชื่อดาวที่เคยไปดาวละครั้งเดียว',
      q20b: '`SUM(crates)` บวกลังของแต่ละกลุ่มให้แล้ว เหลือเรียงจากมากไปน้อย ดาวที่ขนเยอะสุดจะได้อยู่บนสุด',
      q21b: '`AVG()` หาค่าเฉลี่ย แต่ทศนิยมยาวอ่านยาก ครอบด้วย `ROUND(ค่า, 1)` ให้เหลือทศนิยมตำแหน่งเดียว',
      q22b: '`CASE` แบ่งแถวเป็นกลุ่ม: `WHEN` เงื่อนไข `THEN` ค่า `ELSE` ค่าที่เหลือ แล้วปิดด้วย `END` ลังตั้งแต่ 40 ขึ้นไปคือ `\'big\'` นอกนั้น `\'small\'` ตั้งชื่อคอลัมน์ด้วย `AS size`',
      q23b: 'เที่ยวไหนขนมากกว่าค่าเฉลี่ย ใส่คำสั่ง `SELECT` อีกตัวในวงเล็บ ข้างในจะทำงานก่อน แล้วส่งตัวเลขออกมาให้เทียบ',
      q24b: '`WITH` เก็บผลลัพธ์ไว้ในชื่อ `totals` แล้วใช้ต่อเหมือนเป็นหน้าหนึ่งในสมุด ขอชื่อดาวที่ `total` มากกว่า 100',
      q25b: 'ขนไปแล้วกี่ลังนับถึงแต่ละเที่ยว `OVER (ORDER BY id)` ทำให้ `SUM` บวกสะสมทีละแถวโดยไม่ยุบแถว ตั้งชื่อว่า `so_far`',
      q26b: '`LAG(crates)` คือค่าของแถวก่อนหน้า เอามาลบก็รู้ว่าเพิ่มหรือลดกี่ลัง ตั้งชื่อว่า `change` เที่ยวแรกไม่มีแถวก่อนหน้า จึงได้ `NULL`',
      q27b: '`RANK()` ใส่ลำดับที่ ส่วน `PARTITION BY planet` ให้เริ่มนับใหม่ทุกดาว เรียงลังจากมากไปน้อย ตั้งชื่อว่า `place`',
      q28b: 'กัปตันขอเที่ยวที่ขนเยอะสุดของแต่ละดาว จัดอันดับไว้ใน `WITH ranked` แล้วเลือกเฉพาะที่ 1 ขอ `planet` กับ `crates`',
      q19h1: 'ใส่ DISTINCT หลัง SELECT', q19h2: 'SELECT DISTINCT planet FROM trips', q20h1: 'เรียงด้วยผลรวมตัวเดิม', q20h2: 'บรรทัดสุดท้าย: ORDER BY SUM(crates) DESC', q21h1: 'AVG อยู่ในวงเล็บของ ROUND', q21h2: 'ROUND(AVG(crates), 1)', q22h1: 'ลำดับคือ CASE WHEN THEN ELSE END', q22h2: "CASE WHEN crates >= 40 THEN 'big' ELSE 'small' END AS size", q23h1: 'ข้างในวงเล็บหาแค่ค่าเฉลี่ยของ crates', q23h2: '(SELECT AVG(crates) FROM trips)',
      q24h1: 'ใช้ totals หลัง FROM', q24h2: 'SELECT planet FROM totals WHERE total > 100', q25h1: 'OVER อยู่ต่อจาก SUM(crates)', q25h2: 'SUM(crates) OVER (ORDER BY id) AS so_far', q26h1: 'ใช้ OVER เหมือนด่านที่แล้ว', q26h2: 'LAG(crates) OVER (ORDER BY id) AS change', q27h1: 'ในวงเล็บของ OVER ใส่ PARTITION BY ก่อน ORDER BY', q27h2: 'RANK() OVER (PARTITION BY planet ORDER BY crates DESC) AS place', q28h1: 'ข้างใน WITH คือคำสั่งของด่านที่แล้ว', q28h2: 'ปิดวงเล็บแล้วต่อด้วย SELECT planet, crates FROM ranked WHERE place = 1',
      wqempty: 'ยังไม่มีคำสั่ง', wqload: 'เปิดสมุดไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', wqslow: 'คำสั่งนี้ทำงานนานเกินไป',
      wqtable: 'ไม่มีหน้า {v} ในสมุด ดูชื่อหน้าที่แท็บบนจอ', wqnocol: 'ไม่มีคอลัมน์ {v} ดูตัวสะกดที่หัวตาราง ถ้าเป็นข้อความให้ใส่ใน \' \'', wqfunc: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wqboth: '{v} มีอยู่ทั้งสองหน้า ใส่ชื่อหน้าไว้ข้างหน้า เช่น crew.{v}', wqquote: 'เครื่องหมายคำพูดไม่ครบคู่', wqend: 'คำสั่งยังเขียนไม่จบ', wqnear: 'อ่านไม่ออกตรง {v} ลองดูคำก่อนหน้าด้วย', wqother: 'SQLite บอกว่า {v}',
      wqnone: 'คำสั่งนี้ไม่ได้ขอดูข้อมูล เริ่มด้วย SELECT', wqcols: 'คำตอบต้องมี {n} คอลัมน์ ตอนนี้มี {got}', wqcol: 'ยังขาดคอลัมน์ {v}', wqswap: 'เรียงคอลัมน์เป็น {v}', wqmany: 'ได้ {got} แถว มากไป คำตอบมี {n} แถว', wqfew: 'ได้ {got} แถว คำตอบมี {n} แถว', wqorder: 'แถวถูกแล้ว แต่ลำดับยังไม่ใช่', wqvalue: 'จำนวนแถวถูก แต่ข้อมูลข้างในยังไม่ใช่',
      wqsame: 'ข้อมูลในสมุดยังไม่เปลี่ยน', wqtoo: 'โดนไป {got} แถว ต้องเป็น {n} แถว เช็กเงื่อนไขหลัง WHERE', wqhurt: 'ข้อมูลเดิมหายหรือเปลี่ยนไป {got} แถว งานนี้แค่เพิ่มของใหม่', wqwrong: 'ยังไม่ตรงโจทย์ ดูค่าในแถวที่เปลี่ยนอีกที', wqnomake: 'ยังไม่มีหน้า visits', wqtype: 'คอลัมน์ {v} ต้องเป็นชนิด {n}', wqpk: 'ตรวจ PRIMARY KEY อีกที ต้องอยู่ที่ id ที่เดียว', wqagg: 'COUNT ใช้ใน WHERE ไม่ได้ กรองกลุ่มด้วย HAVING หลัง GROUP BY', wqvals: 'หน้านี้มี {n} คอลัมน์ แต่ใส่มา {got} ค่า', wqdup: 'รหัสนี้มีคนใช้แล้ว'
    },
    en: {
      setsql: 'SQL', qresult: 'Result', sqlpart1: 'The missing battery', sqlpart2: 'Fix the log', winSql2: 'The captain has the report', qzero: 'No rows', gAnswer: 'Find the answer', gWide: 'Works on another log', winSql: 'Found it. The cat is asleep on the battery',
      q1: 'Open the crew log', q2: 'Only what you need', q3: 'Who has the key?', q4: 'Heavy in the bedroom', q5: 'Follow the clock', q6: 'The last one in', q7: 'How many times?', q8: 'Who walks the most?', q9: 'Who is this number?', q10: 'Close the case',
      q1b: 'The main battery is gone this morning, and the clues are in the ship log. Start with the whole crew. `SELECT *` means every column, and `FROM crew` means from the crew page.',
      q2b: 'That is too much to read. Replace `*` with the columns you want, separated by commas. Ask for only `name` and `job`.',
      q3b: 'Only engineers have a key to the battery room. Use `WHERE` to find the names where `job` is `\'engineer\'`. Text goes inside `\' \'`.',
      q4b: 'The battery weighs more than 40 kilos. Find what is in the sleep room and heavier than 40. Add the second condition with `AND`.',
      q5b: 'How did the battery get to the sleep room? Look at the door log for the power room and sort it by `hour`, from early to late, with `ORDER BY`.',
      q6b: 'The last one into the power room is the main suspect. Sort from late to early with `DESC`, then keep one row with `LIMIT 1`.',
      q7b: 'The captain asks how many times the power room door opened. You do not have to count by hand. `COUNT(*)` counts the rows.',
      q8b: 'Who moves around the most? Count each one separately with `GROUP BY`. Rows with the same `crew_id` become one group.',
      q9b: 'The door log only has numbers. The names are in the crew log. Put the two pages together with `JOIN`, and say after `ON` that `crew.id` equals `doors.crew_id`.',
      q10b: 'Close the case with one query. Ask for the name of the last one into the power room, using everything so far.',
      q11: 'A bed for the cat', q12: 'The battery goes home', q13: 'Where is the fish?', q14: 'Nobody signed for it', q15: 'Who has not eaten?', q16: 'The regulars', q17: 'A new page', q18: 'Report to the captain',
      q11b: 'Nibs has a new bed. Write it on the cargo page with `INSERT INTO`. After `VALUES`, give the values in column order: number 8, `\'cat bed\'`, room `\'sleep\'`, weight 4.',
      q12b: 'The battery is back in the power room, but this command would move everything. Add `WHERE` so only the row where `item` is `\'battery\'` changes.',
      q13b: 'Nibs ate the fish in the kitchen. Remove that row with `DELETE FROM`. Remember `WHERE`, or the whole page is gone.',
      q14b: 'Some plates have no name. An empty box like this is called `NULL`. Find the food where `crew_id` is empty with `IS NULL`, because `=` does not work with `NULL`.',
      q15b: 'The captain wants to see the whole crew, even those who have not eaten. `JOIN` drops anyone without a match. Put `LEFT` in front to keep everyone from the first page.',
      q16b: 'Who used a door more than once? `WHERE` filters rows before they are grouped. `HAVING` filters the groups after counting.',
      q17b: 'Make a new page called visits for guests. Give each column a name and a type. `TEXT` is for words and `INTEGER` is for whole numbers. Add `name` and `hour`.',
      q18b: 'Write the report for the captain. Count how many times each one entered the power room and store it on the report page in one command. `INSERT INTO report` can be followed by a `SELECT` instead of `VALUES`.',
      q11h1: 'All four values go in one pair of brackets, separated by commas.', q11h2: "Line two: VALUES (8, 'cat bed', 'sleep', 4)",
      q12h1: 'WHERE works the same way as in a search.', q12h2: "Line three: WHERE item = 'battery'",
      q13h1: 'DELETE FROM the page, then WHERE.', q13h2: "DELETE FROM cargo, then on a new line WHERE item = 'fish'",
      q14h1: 'WHERE column IS NULL', q14h2: 'Line two: WHERE crew_id IS NULL',
      q15h1: 'Only the word before JOIN changes.', q15h2: 'Line three: LEFT JOIN meals ON meals.crew_id = crew.id',
      q16h1: 'HAVING goes after GROUP BY.', q16h2: 'Last line: HAVING COUNT(*) > 1',
      q17h1: 'Each column is a name, a space, then a type. Separate them with commas, but not after the last one.', q17h2: 'In the gap: name TEXT, hour INTEGER',
      q18h1: 'First write the SELECT that gives names and counts. Then put INSERT INTO report above it.', q18h2: "Join the two pages, keep doors.room = 'power', then GROUP BY crew.name.",
      q1h1: 'Write four words on one line with spaces between them.', q1h2: 'SELECT * FROM crew',
      q2h1: 'Change only the part between SELECT and FROM.', q2h2: 'SELECT name, job FROM crew',
      q3h1: 'Add WHERE column = value at the end.', q3h2: "Line two: WHERE job = 'engineer'",
      q4h1: 'AND is followed by one more condition. Use > for more than.', q4h2: 'Line three: AND weight > 40',
      q5h1: 'ORDER BY is followed by the column to sort by.', q5h2: 'Line three: ORDER BY hour',
      q6h1: 'DESC goes after hour, and LIMIT goes on the last line.', q6h2: 'ORDER BY hour DESC, then LIMIT 1 on a new line.',
      q7h1: 'Put COUNT(*) in the gap after SELECT.', q7h2: 'SELECT COUNT(*) FROM doors',
      q8h1: 'Group by the column that says who it was.', q8h2: 'Line three: GROUP BY crew_id',
      q9h1: 'The numbers on the two pages must be equal.', q9h2: 'ON crew.id = doors.crew_id',
      q10h1: 'The order is SELECT, FROM, JOIN, WHERE, ORDER BY, LIMIT.', q10h2: "Join the pages as in level 9, keep doors.room = 'power', sort by doors.hour DESC and take one row.",
      sqlpart3: 'Read the trips', winSql3: 'Now we know the best trip for each planet',
      q19: 'Where did we go', q20: 'Busiest planet', q21: 'A usual load', q22: 'Big or small', q23: 'Above average', q24: 'Name a result', q25: 'Total so far', q26: 'Up or down', q27: 'Rank by planet', q28: 'The best trips',
      q19b: 'The trips page lists every trip that carried crates, so planet names repeat. `DISTINCT` removes repeated rows. Get each planet only once.',
      q20b: '`SUM(crates)` already adds the crates in each group. Now sort from most to least, so the busiest planet is on top.',
      q21b: '`AVG()` finds the average, but many decimals are hard to read. Put it inside `ROUND(value, 1)` to keep one decimal.',
      q22b: '`CASE` puts rows into groups: `WHEN` a test, `THEN` a value, `ELSE` the other value, and `END` to close. 40 crates or more is `\'big\'`, the rest are `\'small\'`. Name the column with `AS size`.',
      q23b: 'Which trips carried more than the average? Put another `SELECT` inside brackets. It runs first and gives a number to compare with.',
      q24b: '`WITH` keeps a result under the name `totals`. You can then use it like a page in the log. Get the planets where `total` is more than 100.',
      q25b: 'How many crates have we moved up to each trip? `OVER (ORDER BY id)` makes `SUM` add row by row and keeps every row. Name it `so_far`.',
      q26b: '`LAG(crates)` is the value from the row before. Subtract it to see how much changed. Name it `change`. The first trip has no row before it, so it gives `NULL`.',
      q27b: '`RANK()` gives each row a place. `PARTITION BY planet` starts again for every planet. Sort the crates from most to least and name it `place`.',
      q28b: 'The captain wants the biggest trip for each planet. Rank them inside `WITH ranked`, then keep only place 1. Get `planet` and `crates`.',
      q19h1: 'Put DISTINCT after SELECT.', q19h2: 'SELECT DISTINCT planet FROM trips', q20h1: 'Sort by the same sum.', q20h2: 'The last line: ORDER BY SUM(crates) DESC', q21h1: 'AVG goes inside the brackets of ROUND.', q21h2: 'ROUND(AVG(crates), 1)', q22h1: 'The order is CASE WHEN THEN ELSE END.', q22h2: "CASE WHEN crates >= 40 THEN 'big' ELSE 'small' END AS size", q23h1: 'Inside the brackets, find only the average of crates.', q23h2: '(SELECT AVG(crates) FROM trips)',
      q24h1: 'Use totals after FROM.', q24h2: 'SELECT planet FROM totals WHERE total > 100', q25h1: 'OVER comes right after SUM(crates).', q25h2: 'SUM(crates) OVER (ORDER BY id) AS so_far', q26h1: 'Use OVER the same way as the last level.', q26h2: 'LAG(crates) OVER (ORDER BY id) AS change', q27h1: 'Inside OVER, PARTITION BY comes before ORDER BY.', q27h2: 'RANK() OVER (PARTITION BY planet ORDER BY crates DESC) AS place', q28h1: 'Inside WITH is the query from the last level.', q28h2: 'Close the bracket, then SELECT planet, crates FROM ranked WHERE place = 1',
      wqempty: 'There is no query yet.', wqload: 'The log could not open. Check the internet and try again.', wqslow: 'This query takes too long.',
      wqtable: 'The log has no page called {v}. The page names are on the tabs.', wqnocol: 'There is no column {v}. Check the spelling in the table header. If it is text, put it inside \' \'.', wqfunc: '{v} is not a known function. Check the spelling.', wqboth: 'Both pages have {v}. Put the page name in front, such as crew.{v}.', wqquote: 'A quote mark is missing its pair.', wqend: 'The query is not finished yet.', wqnear: 'Something is wrong near {v}. Check the word before it too.', wqother: 'SQLite says: {v}',
      wqnone: 'This query does not ask for any data. Start with SELECT.', wqcols: 'The answer needs {n} columns. You have {got}.', wqcol: 'The column {v} is missing.', wqswap: 'Put the columns in this order: {v}.', wqmany: 'You got {got} rows, which is too many. The answer has {n}.', wqfew: 'You got {got} rows. The answer has {n}.', wqorder: 'The rows are right but the order is not.', wqvalue: 'The number of rows is right but the data is not.',
      wqsame: 'Nothing in the log has changed yet.', wqtoo: 'That changed {got} rows. It should be {n}. Check the condition after WHERE.', wqhurt: '{got} old rows were lost or changed. This job only adds something new.', wqwrong: 'Not what was asked yet. Check the values in the row you changed.', wqnomake: 'There is no visits page yet.', wqtype: 'The column {v} must be {n}.', wqpk: 'Check PRIMARY KEY. It belongs only on id.', wqagg: 'COUNT cannot be used in WHERE. Filter groups with HAVING after GROUP BY.', wqvals: 'This page has {n} columns, but you gave {got} values.', wqdup: 'That number is already taken.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, BOOKS: BOOKS, COLS: COLS, TEXT: TEXT, level: level, count: count, diff: diff, change: change, schema: schema, explain: explain, stage: stage };
});
