/* codespace-sql.js — ชุด SQL ของเกม Homeward: คดีแบตหาย สืบจากสมุดบันทึกของยาน · กฎ: docs/rules/codespace.md
   ข้อมูล/ตัวเทียบผลไม่แตะ DOM (ใช้ใน codespace-sql-worker.js และเทสต์ด้วย) · stage() = จอสมุดบันทึกในฉาก */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceSql = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var COLS = { crew: ['id', 'name', 'job', 'height'], cargo: ['id', 'item', 'room', 'weight'], doors: ['id', 'crew_id', 'room', 'hour'] };
  /* สมุดเล่มจริง + สมุดเล่มอื่น (ดาวที่ 2: คำสั่งเดียวต้องตอบถูกเมื่อข้อมูลเปลี่ยน) */
  var BOOKS = [{
    crew: [[1, 'Mira', 'captain', 172], [2, 'Otto', 'engineer', 181], [3, 'Suda', 'medic', 158], [4, 'Ken', 'engineer', 165], [5, 'Lin', 'botanist', 169], [6, 'Tao', 'pilot', 175], [7, 'Nibs', 'cat', 25]],
    cargo: [[1, 'water', 'lab', 60], [2, 'battery', 'sleep', 45], [3, 'blanket', 'sleep', 3], [4, 'seeds', 'garden', 12], [5, 'mattress', 'sleep', 40], [6, 'drill', 'power', 55], [7, 'fish', 'kitchen', 8]],
    doors: [[1, 2, 'power', 9], [2, 5, 'garden', 10], [3, 7, 'power', 23], [4, 3, 'lab', 11], [5, 4, 'power', 14], [6, 2, 'power', 16], [7, 7, 'kitchen', 18], [8, 1, 'power', 20], [9, 7, 'sleep', 22]]
  }, {
    crew: [[1, 'Ada', 'engineer', 170], [2, 'Bo', 'pilot', 160], [3, 'Cy', 'engineer', 190], [4, 'Dee', 'cat', 30]],
    cargo: [[1, 'pillow', 'sleep', 2], [2, 'robot', 'sleep', 70], [3, 'battery', 'power', 45], [4, 'bed', 'sleep', 41]],
    doors: [[1, 3, 'power', 21], [2, 1, 'power', 5], [3, 2, 'lab', 23], [4, 3, 'sleep', 8], [5, 4, 'power', 12], [6, 3, 'garden', 6]]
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
      ['SELECT ', 'crew.name ', 'FROM ', 'doors ', 'JOIN ', 'crew ', 'ON ', 'crew.id ', '= ', 'doors.crew_id ', 'WHERE ', 'doors.room ', "'power' ", 'ORDER BY ', 'doors.hour ', 'DESC ', 'LIMIT ', '1'], 'Nibs?', 5, true]
  ].map(function (r, i, all) { return { id: r[0], web: true, sql: true, kind: 'sql', tables: r[1], starter: r[2], solution: r[3], keys: r[4], tag: r[5], planet: r[6], ordered: !!r[7], par: count(r[3]), boss: i === all.length - 1 }; });

  function bare(s) { return String(s).replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/g, function (x) { return x.replace(/[^\n]/g, ' '); }); } // ตัดคอมเมนต์กับข้อความในเครื่องหมายคำพูด เลขบรรทัดไม่เลื่อน
  function count(code) { return (bare(code).match(/\b(select|from|where|and|or|join|on|order\s+by|group\s+by|having|limit|union|with|distinct)\b/gi) || []).length; }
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
  function explain(msg, code) { // ข้อความของ SQLite → {why, v, line}
    var k, lines = String(code).trimEnd().split('\n').length;
    if ((k = /no such table: (\S+)/.exec(msg))) return { why: 'qtable', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /no such column: (\S+)/.exec(msg))) return { why: 'qnocol', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /no such function: (\S+)/.exec(msg))) return { why: 'qfunc', v: k[1], line: lineOf(code, k[1]) };
    if ((k = /ambiguous column name: (\S+)/.exec(msg))) return { why: 'qboth', v: k[1], line: lineOf(code, k[1]) };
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

  var CAT = '<svg class="sq-cat" viewBox="0 0 150 74" aria-hidden="true"><rect x="8" y="42" width="134" height="30" rx="8" class="f-gold-lo"/><rect x="8" y="42" width="134" height="22" rx="8" class="f-gold"/><rect x="140" y="50" width="8" height="12" rx="3" class="f-hull-lo"/><path d="M80 44l-9 12h8l-4 12 13-15h-8l5-9Z" class="f-dark"/>' +
    '<path d="M34 44Q30 12 72 12T122 44Z" class="f-hull"/><path d="M120 42Q138 40 130 24" fill="none" class="s-hull" stroke-width="8" stroke-linecap="round"/><path d="M70 13q6 8 0 16M88 14q6 8 1 16" fill="none" class="s-gold" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="30" r="17" class="f-hull"/><path d="M27 23l2-16 11 9ZM45 15l11-9 1 17Z" class="f-hull"/><path d="M31 31q4 4 8 0M46 31q4 4 8 0" fill="none" class="s-dark" stroke-width="2.4" stroke-linecap="round"/><circle cx="42.5" cy="36" r="2" class="f-err"/></svg>';
  var ROOM = '<svg class="cw-sky" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 0H800V600H0Z" class="f-tile-lo"/><path d="M0 0H800V470H0Z" class="f-ground-lo"/><g class="f-ground"><path d="M0 0H86V470H0ZM714 0H800V470H714Z"/><path d="M0 442H800V470H0Z"/></g>' +
    '<rect x="112" y="24" width="576" height="150" rx="75" class="f-hull-lo"/><rect x="124" y="36" width="552" height="126" rx="63" class="f-dark"/><g class="f-white tw">' + [[180, 80], [236, 128], [300, 60], [372, 110], [452, 66], [640, 90]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (1.6 + i % 3) + '"/>'; }).join('') + '</g><circle cx="556" cy="104" r="34" class="f-planet"/><path d="M556 70a34 34 0 0 1 0 68a48 48 0 0 0 0 -68Z" class="f-planet-lo"/>' +
    '<g class="f-gold"><circle cx="42" cy="210" r="6"/><circle cx="42" cy="236" r="6"/></g><g class="f-jade"><circle cx="42" cy="262" r="6"/><circle cx="758" cy="210" r="6"/><circle cx="758" cy="236" r="6"/></g></svg>';

  function stage(host, lv) {
    var doc = root.document, code = '', dead = false, api, now = lv.tables[0], res = null;
    var T = function (k) { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'][k]; };
    function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    var sky = doc.createElement('template'), box = el('div', 'sq-box'), tabs = el('div', 'sq-tabs'), view = el('div', 'sq-view'), bolt = el('img');
    sky.innerHTML = ROOM; box.setAttribute('data-i18n-skip', ''); tabs.setAttribute('role', 'group'); view.tabIndex = 0; view.setAttribute('role', 'region');
    bolt.alt = ''; bolt.width = bolt.height = 88; bolt.draggable = false; bolt.addEventListener('click', function () { if (api.onTap) api.onTap(); });
    function face(m) { bolt.src = 'assets/games/bolt-' + (m === 'sad' || m === 'angry' ? m : 'happy') + '.webp'; bolt.className = 'cw-bolt ' + m; }
    function draw(fresh) { // แท็บ = หน้าสมุดแต่ละหน้า + ผลล่าสุด
      var names = lv.tables.concat(res ? ['='] : []);
      tabs.replaceChildren.apply(tabs, names.map(function (n) { var b = el('button', n === '=' ? 'out' : '', n === '=' ? T('qresult') : n); b.type = 'button'; b.setAttribute('aria-pressed', String(n === now)); b.addEventListener('click', function () { now = n; draw(); }); return b; }));
      var d = now === '=' ? res : { cols: COLS[now], rows: BOOKS[0][now] }, t = el('table'), h = el('tr'), th = el('thead'), tb = el('tbody'); view.setAttribute('aria-label', now === '=' ? T('qresult') : now);
      d.cols.forEach(function (c) { var x = el('th', null, c); x.scope = 'col'; h.append(x); }); th.append(h);
      d.rows.forEach(function (r, i) { var tr = el('tr', fresh ? 'in' : ''); tr.style.setProperty('--i', Math.min(i, 12)); r.forEach(function (v) { tr.append(el('td', typeof v === 'number' ? 'n' : '', v == null ? 'NULL' : String(v))); }); tb.append(tr); });
      t.append(th, tb); view.replaceChildren(t); if (!d.rows.length) view.append(el('p', null, T('qzero'))); view.scrollTop = 0;
    }
    face('calm'); draw(); box.append(tabs, view); host.replaceChildren(sky.content.firstChild, box, bolt);
    api = {
      onTap: null, ready: Promise.resolve(), mood: face,
      show: function (text) { code = text; host.classList.remove('solved'); if (res) { res = null; if (now === '=') now = lv.tables[0]; draw(); } },
      /* → {pass, stars: 1 ผลตรง / 2 ตรงกับสมุดเล่มอื่นด้วย / 4 ไม่เกิน par, commands, bad} */
      check: async function () {
        var text = code, n = count(text); if (!bare(text).trim()) return { pass: false, stars: 0, commands: 0, bad: { why: 'qempty' } };
        var r = await ask(lv.id, text); if (dead) return null;
        if (r.error) return { pass: false, stars: 0, commands: n, bad: r.error === 'load' ? { why: 'qload' } : r.error === 'slow' ? { why: 'qslow' } : explain(r.error, text) };
        var bad = diff(r.want[0], r.main, lv.ordered), wide = !bad && !diff(r.want[1], r.alt, lv.ordered);
        if (r.main && r.main.cols.length) { res = r.main; now = '='; draw(true); }
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0) };
      },
      win: function () { face('happy'); bolt.classList.add('hop'); host.classList.add('solved'); if (lv.boss && !box.querySelector('.sq-cat')) { var c = doc.createElement('template'); c.innerHTML = CAT; box.append(c.content.firstChild); } },
      close: function () { dead = true; host.classList.remove('solved'); }
    };
    return api;
  }

  var TEXT = {
    th: {
      setsql: 'SQL', qresult: 'ผลลัพธ์', qzero: 'ไม่มีแถวที่ตรง', gAnswer: 'ได้คำตอบ', gWide: 'ใช้กับสมุดเล่มอื่นได้', winSql: 'เจอแล้ว แมวนอนกอดแบต',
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
      wqempty: 'ยังไม่มีคำสั่ง', wqload: 'เปิดสมุดไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', wqslow: 'คำสั่งนี้ทำงานนานเกินไป',
      wqtable: 'ไม่มีหน้า {v} ในสมุด ดูชื่อหน้าที่แท็บบนจอ', wqnocol: 'ไม่มีคอลัมน์ {v} ดูตัวสะกดที่หัวตาราง ถ้าเป็นข้อความให้ใส่ใน \' \'', wqfunc: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wqboth: '{v} มีอยู่ทั้งสองหน้า ใส่ชื่อหน้าไว้ข้างหน้า เช่น crew.{v}', wqquote: 'เครื่องหมายคำพูดไม่ครบคู่', wqend: 'คำสั่งยังเขียนไม่จบ', wqnear: 'อ่านไม่ออกตรง {v} ลองดูคำก่อนหน้าด้วย', wqother: 'SQLite บอกว่า {v}',
      wqnone: 'คำสั่งนี้ไม่ได้ขอดูข้อมูล เริ่มด้วย SELECT', wqcols: 'คำตอบต้องมี {n} คอลัมน์ ตอนนี้มี {got}', wqcol: 'ยังขาดคอลัมน์ {v}', wqswap: 'เรียงคอลัมน์เป็น {v}', wqmany: 'ได้ {got} แถว มากไป คำตอบมี {n} แถว', wqfew: 'ได้ {got} แถว คำตอบมี {n} แถว', wqorder: 'แถวถูกแล้ว แต่ลำดับยังไม่ใช่', wqvalue: 'จำนวนแถวถูก แต่ข้อมูลข้างในยังไม่ใช่'
    },
    en: {
      setsql: 'SQL', qresult: 'Result', qzero: 'No matching rows', gAnswer: 'Find the answer', gWide: 'Works on another log', winSql: 'Found it. The cat is asleep on the battery',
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
      wqempty: 'There is no query yet.', wqload: 'The log could not open. Check the internet and try again.', wqslow: 'This query takes too long.',
      wqtable: 'The log has no page called {v}. The page names are on the tabs.', wqnocol: 'There is no column {v}. Check the spelling in the table header. If it is text, put it inside \' \'.', wqfunc: '{v} is not a known function. Check the spelling.', wqboth: 'Both pages have {v}. Put the page name in front, such as crew.{v}.', wqquote: 'A quote mark is missing its pair.', wqend: 'The query is not finished yet.', wqnear: 'Something is wrong near {v}. Check the word before it too.', wqother: 'SQLite says: {v}',
      wqnone: 'This query does not ask for any data. Start with SELECT.', wqcols: 'The answer needs {n} columns. You have {got}.', wqcol: 'The column {v} is missing.', wqswap: 'Put the columns in this order: {v}.', wqmany: 'You got {got} rows, which is too many. The answer has {n}.', wqfew: 'You got {got} rows. The answer has {n}.', wqorder: 'The rows are right but the order is not.', wqvalue: 'The number of rows is right but the data is not.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, BOOKS: BOOKS, COLS: COLS, TEXT: TEXT, level: level, count: count, diff: diff, explain: explain, stage: stage };
});
