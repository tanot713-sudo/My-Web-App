/* codespace-make-core.js — "สร้างของใช้จริงทีละขั้น" ของ Homeward: ขั้นเรียน, ประกอบโปรแกรม, ตัวรันแยกกรอบ, ตัวตรวจ, การ์ดบนหน้าฐาน
   โค้ดผู้เรียนรันใน Worker ที่สร้างจาก <iframe sandbox="allow-scripts"> (origin ว่าง + CSP ปิดเน็ต) จึงแตะข้อมูลอื่นของเว็บไม่ได้ และลูปไม่จบไม่ทำให้หน้าค้าง
   หน้าเว็บรับกลับมาเป็นข้อความล้วนแล้ววาดเอง · กฎ: docs/rules/codespace.md */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(null); else root.CodeSpaceMake = make(root); })(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var WORKS = 'tanot:codespace:works', ID = 'examdays', DATA = 'examdays:data', RUN_MS = 2000, DAY = 864e5, MAX_STORE = 60000;
  function q(s) { return JSON.stringify(String(s)); }
  function iso(t) { var d = new Date(t), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  /* ── ขั้นเรียน ── start = โค้ดตั้งต้น (| = เคอร์เซอร์) · fill = คำตอบที่แทน | · pre/post/end = โค้ดที่ Bolt ต่อให้ (ดูได้จากปุ่มโค้ด)
     c = {name, date, lang} จากที่ผู้เรียนเขียนไว้ */
  function dayLine(c) { return 'day.textContent = exam.toLocaleDateString(' + (c.lang === 'en' ? '"en-GB"' : '"th-TH"') + ', {\n  dateStyle: "long"\n});'; }
  var W = { th: { name: 'สอบปลายภาค', unit: 'วัน', ms: 'มิลลิวินาที', today: 'วันนี้', past: 'สอบแล้ว' }, en: { name: 'Final exam', unit: 'days', ms: 'milliseconds', today: 'Today', past: 'Done' } };
  function w(c) { return W[c.lang === 'en' ? 'en' : 'th']; }
  var STEPS = [
    { start: function () { return 'title.textContent = "|";'; }, fill: function (c) { return w(c).name; }, keys: [] },
    { start: function () { return 'const exam = new Date("|T00:00");'; }, fill: function (c) { return c.date; }, post: dayLine, keys: [] },
    { start: function () { return 'const now = new Date();\nconst gap = |;\ncount.textContent = gap;'; }, fill: function () { return 'exam - now'; }, post: function (c) { return 'unit.textContent = ' + q(w(c).ms) + ';'; }, keys: ['exam', 'now', ' - '] },
    { start: function (c) { return 'const DAY = 24 * 60 * 60 * 1000;\nconst days = |;\ncount.textContent = days;\nunit.textContent = ' + q(w(c).unit) + ';'; }, fill: function () { return 'Math.ceil(gap / DAY)'; }, keys: ['Math.ceil(|)', 'gap', ' / ', 'DAY'] },
    { start: function () { return 'if (days === 0) {\n  count.textContent = "|";\n  unit.textContent = "";\n}'; }, times: true,
      fill: function (c) { return w(c).today + '";\n  unit.textContent = "";\n} else if (days < 0) {\n  count.textContent = "' + w(c).past; }, keys: [{ label: 'else if', tail: ' else if (days < 0) {\n  count.textContent = "|";\n  unit.textContent = "";\n}' }] },
    { pre: function (c) { return 'const saved = localStorage.getItem("exam") || ' + q(c.date) + ';\nconst exam = new Date(saved + "T00:00");\n' + dayLine(c) + '\npicker.value = saved;'; },
      start: function () { return 'picker.onchange = function () {\n  |\n  location.reload();\n};'; }, fill: function () { return 'localStorage.setItem("exam", picker.value);'; }, keys: ['localStorage.setItem("|", );', '"exam"', 'picker.value'] },
    { pre: function (c) { return 'const exams = JSON.parse(localStorage.getItem("exams")) || [\n  { name: ' + q(c.name) + ', date: ' + q(c.first || c.date) + ' }\n];\nfunction save() {\n  localStorage.setItem("exams", JSON.stringify(exams));\n  location.reload();\n}\nlist.onremove = function (i) {\n  exams.splice(i, 1);\n  save();\n};'; },
      start: function () { return 'form.onsubmit = function () {\n  |\n  save();\n};'; }, fill: function () { return 'exams.push({\n    name: form.subject.value,\n    date: form.date.value\n  });'; },
      post: function (c) { return 'title.textContent = exams[0].name;\nconst exam = new Date(exams[0].date + "T00:00");\n' + dayLine(c); },
      end: function () { return 'exams.slice(1).forEach(function (e) {\n  const left = new Date(e.date + "T00:00") - now;\n  list.add(e.name, Math.ceil(left / DAY));\n});'; },
      keys: ['exams.push({ | });', 'name: ', 'form.subject.value', ', ', 'date: ', 'form.date.value'] },
    { start: function () { return 'exams.sort(function (a, b) {\n  return |;\n});'; }, fill: function () { return 'new Date(a.date) - new Date(b.date)'; },
      post: function () { return 'const today = new Date();\ntoday.setHours(0, 0, 0, 0);\nwhile (exams.length > 1 && new Date(exams[0].date + "T00:00") < today) {\n  exams.shift();\n}'; }, keys: ['new Date(|)', 'a.date', 'b.date', ' - '] }
  ];
  function starter(i, c) { return STEPS[i].start(c).replace('|', ''); }
  function solution(i, c) { return STEPS[i].start(c).replace('|', function () { return STEPS[i].fill(c); }); }

  /* โปรแกรมเต็มถึงขั้น n (นับจาก 1): ขั้น 6 แทนขั้น 2 · ขั้น 7 แทนขั้น 1 กับ 6 → [{step, own, text}] */
  function parts(codes, n, c) {
    var out = [], put = function (i, k) { var s = STEPS[i]; if (k === 'code') out.push({ step: i, own: true, text: String(codes[i] || '') }); else if (s[k]) out.push({ step: i, own: false, text: s[k](c) }); };
    var all = function (i) { put(i, 'pre'); put(i, 'code'); put(i, 'post'); };
    if (n > 6) { put(6, 'pre'); put(6, 'code'); if (n > 7) all(7); put(6, 'post'); } else { all(0); if (n > 1) all(n > 5 ? 5 : 1); }
    for (var i = 2; i < Math.min(n, 5); i++) all(i);
    if (n > 6) put(6, 'end');
    return out;
  }
  function program(list) { return list.map(function (p) { return p.text; }).join('\n'); }
  function place(list, line) { // บรรทัดของโปรแกรม → {step, line ในช่องโค้ดของขั้นนั้น} · โค้ดของ Bolt = line 0
    var at = 1; for (var i = 0; i < list.length; i++) { var n = list[i].text.split('\n').length; if (line < at + n) return { step: list[i].step, line: list[i].own ? line - at + 1 : 0 }; at += n; } return { step: -1, line: 0 };
  }

  /* ── ตัวรัน ── */
  // บรรทัดแรกของ Worker: ของบนจอที่โค้ดผู้เรียนใช้ได้ (ชื่อและวิธีใช้เหมือน DOM จริง) แล้วโค้ดผู้เรียนเริ่มบรรทัดที่ 2
  function boot(cfg) {
    var post = self.postMessage.bind(self), store = cfg.store, again = false, rows = [], Real = Date;
    function part(more) { var o = { textContent: '', value: '', addEventListener: function (t, f) { o['on' + t] = f; } }; for (var k in more) o[k] = more[k]; return o; }
    var e = { title: part(), count: part(), unit: part(), day: part(), picker: part(), form: part({ subject: part(), date: part() }), list: part({ add: function (n, d) { rows.push([String(n), String(d)]); } }) };
    var has = function (k) { return Object.prototype.hasOwnProperty.call(store, k); };
    e.localStorage = { getItem: function (k) { return has(k) ? store[k] : null; }, setItem: function (k, v) { store[String(k)] = String(v); }, removeItem: function (k) { delete store[k]; }, clear: function () { store = {}; } };
    e.location = { reload: function () { again = true; } };
    e.Date = cfg.now == null ? Real : class extends Real { constructor() { if (arguments.length) super(...arguments); else super(cfg.now); } static now() { return cfg.now; } };
    function tell(vars) {
      var t = function (o) { return String(o.textContent); };
      post({ state: { title: t(e.title), count: t(e.count), unit: t(e.unit), day: t(e.day), date: String(e.picker.value), picker: typeof e.picker.onchange === 'function', form: typeof e.form.onsubmit === 'function', remove: typeof e.list.onremove === 'function', rows: rows }, store: store, again: again, vars: vars });
    }
    self.onmessage = function (m) {
      var d = m.data, ev = { preventDefault: function () {} };
      if (d.type === 'pick') { e.picker.value = d.date; ev.target = e.picker; if (e.picker.onchange) e.picker.onchange(ev); }
      if (d.type === 'add') { e.form.subject.value = d.name; e.form.date.value = d.date; ev.target = e.form; if (e.form.onsubmit) e.form.onsubmit(ev); }
      if (d.type === 'remove' && e.list.onremove) e.list.onremove(d.i);
      tell();
    };
    e.out = tell; return e;
  }
  var NAMES = 'title,count,unit,day,picker,form,list,localStorage,location,Date';
  // kit = ของบนจอของงานแต่ละชิ้น {boot, names, vars, clean, max} · ไม่ใส่ = ตัวนับวันสอบ (ชิ้นอื่น: codespace-make-cards.js) · ในตัว boot ห้ามมีคอมเมนต์ // (ถูกรวมเป็นบรรทัดเดียว)
  var EXAM = { boot: boot, names: NAMES, vars: 'exam:typeof exam==="undefined"?null:+exam,gap:typeof gap==="undefined"?null:+gap,days:typeof days==="undefined"?null:+days', clean: clean };
  function source(code, cfg, kit) {
    kit = kit || EXAM; var NAMES = kit.names;
    return 'const __E=(' + kit.boot.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(cfg).replace(/\u2028|\u2029/g, ' ') + ');(function(' + NAMES + ',__out){{\n' + code +
      '\n;__out({' + kit.vars + '});}})(' + NAMES.split(',').concat('out').map(function (n) { return '__E.' + n; }).join(',') + ');';
  }
  var GUARD = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";
  var HOST = 'var W={};onmessage=function(e){if(e.source!==parent)return;var d=e.data,w=W[d.id];if(d.stop){if(w)w.terminate();delete W[d.id];return}if(d.code==null){if(w)w.postMessage(d.event);return}' +
    'function back(m){m.id=d.id;parent.postMessage(m,"*")}try{var u=URL.createObjectURL(new Blob([d.code],{type:"text/javascript"}));w=W[d.id]=new Worker(u)}catch(x){back({dead:1});return}' +
    'w.onmessage=function(m){URL.revokeObjectURL(u);back({ok:m.data})};w.onerror=function(m){m.preventDefault();back({error:{msg:String(m.message||""),line:m.lineno||0}})}}';
  var frame = null, seq = 0, waits = {};
  function open() {
    if (frame) return frame;
    var f = root.document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = 'sandbox'; f.className = 'mk-frame';
    f.style.cssText = 'position:fixed;width:1px;height:1px;border:0;opacity:0;pointer-events:none;left:0;top:0';
    f.srcdoc = '<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="' + GUARD + '"><script>' + HOST + '<\/script>';
    root.addEventListener('message', function (e) { if (e.source !== f.contentWindow || !e.data) return; var got = waits[e.data.id]; if (got) got(e.data); });
    frame = new Promise(function (ok) { f.onload = function () { ok(f.contentWindow); }; }); root.document.body.append(f); return frame;
  }
  function text(v) { return String(v == null ? '' : v).slice(0, 200); }
  function clean(m) { // สิ่งที่กลับมาจาก Worker เชื่อไม่ได้: ตัดความยาวและชนิดก่อนวาด/เก็บ
    var s = m.state || {}, st = {}, size = 0, v = m.vars || {}, num = function (x) { return typeof x === 'number' ? x : null; };
    Object.keys(m.store || {}).forEach(function (k) { var x = String(m.store[k]); size += k.length + x.length; if (size <= MAX_STORE) st[k] = x; });
    return { state: { title: text(s.title), count: text(s.count), unit: text(s.unit), day: text(s.day), date: text(s.date), picker: !!s.picker, form: !!s.form, remove: !!s.remove, rows: (Array.isArray(s.rows) ? s.rows : []).slice(0, 200).map(function (r) { return [text(r && r[0]), text(r && r[1])]; }) },
      store: size <= MAX_STORE ? st : null, again: !!m.again, vars: { exam: num(v.exam), gap: num(v.gap), days: num(v.days) } };
  }
  /* start(โค้ด, {now, store}) → {first: ผลแรก, send(event): ผลหลังเหตุการณ์, stop()} · ผล = clean() หรือ {error: {msg, line}} (msg 'loop' / 'worker') */
  function start(code, cfg, kit) {
    kit = kit || EXAM; var id = ++seq, dead = false, win = null;
    function ask(m) {
      return open().then(function (f) {
        win = f; if (dead) return { error: { msg: 'worker', line: 0 } };
        return new Promise(function (ok) {
          var t = setTimeout(function () { stop(); ok({ error: { msg: 'loop', line: 0 } }); }, RUN_MS);
          waits[id] = function (d) { clearTimeout(t); delete waits[id]; if (d.ok) ok(kit.clean(d.ok)); else { stop(); ok({ error: d.dead ? { msg: 'worker', line: 0 } : { msg: text(d.error && d.error.msg), line: Math.max(0, (d.error && d.error.line | 0) - 1) } }); } };
          m.id = id; f.postMessage(m, '*');
        });
      });
    }
    function stop() { dead = true; delete waits[id]; if (win) win.postMessage({ id: id, stop: 1 }, '*'); }
    return { first: ask({ code: source(code, { now: cfg.now == null ? null : cfg.now, store: cfg.store || {}, seed: cfg.seed }, kit) }), send: function (ev) { return ask({ event: ev }); }, stop: stop };
  }
  async function once(code, cfg, ev) { // รันจบในครั้งเดียว · มีเหตุการณ์แล้วสั่ง reload = รันใหม่ด้วยข้อมูลที่เก็บไว้
    var s = start(code, cfg), r = await s.first; if (r.error || !ev) { s.stop(); return r; }
    var a = await s.send(ev); s.stop(); if (a.error || !a.again) return a;
    var b = await once(code, { now: cfg.now, store: a.store }); b.kept = a.store; return b;
  }

  /* ── ตรวจ ── → null = ผ่าน · {why, line} */
  function num(s) { return /^\s*-?\d[\d,]*\s*$/.test(s) ? Number(s.replace(/,/g, '')) : NaN; }
  async function check(codes, i, c, real, run) {
    run = run || once; var list = parts(codes, i + 1, c), code = program(list), why = function (k, v) { return Object.assign({ why: k, line: 0 }, v); };
    function bad(r) { var p = place(list, r.error.line); return why(r.error.msg === 'loop' ? 'loop' : r.error.msg === 'worker' ? 'worker' : 'error', { msg: r.error.msg, line: p.step === i ? p.line : 0 }); }
    async function at(now, store, ev) { return run(code, { now: now, store: store || {} }, ev); }
    var r = await at(real), s, x; if (r.error) return bad(r); s = r.state; var exam = r.vars.exam;
    if (i === 0) return s.title.trim() ? null : why('title');
    if (i === 1) {
      if (exam == null || isNaN(exam)) return why('date'); var y = new Date(exam).getFullYear();
      if (y > new Date(real).getFullYear() + 100) return why('year'); if (new Date(exam).getHours() || new Date(exam).getMinutes()) return why('midnight');
      return exam > real ? null : why('future');
    }
    var near = exam - 10.4 * DAY;
    if (i === 2) {
      for (x of [near, exam - 3 * DAY]) { r = await at(x); if (r.error) return bad(r); if (r.vars.gap === x - exam) return why('swap'); if (r.vars.gap !== exam - x) return why('gap'); if (num(r.state.count) !== exam - x) return why('count'); }
      return null;
    }
    if (i === 3) {
      for (x of [10.4, 2.1]) {
        r = await at(exam - x * DAY); if (r.error) return bad(r); var d = r.vars.days; if (d === Math.floor(x)) return why('floor');
        if (d !== Math.ceil(x)) return why(d != null && d % 1 ? 'round' : 'days'); if (num(r.state.count) !== d) return why('count'); if (!r.state.unit.trim()) return why('unit');
      } return null;
    }
    if (i === 4) {
      r = await at(exam + DAY * .4); if (r.error) return bad(r); var t = r.state.count.trim(); if (!t || !isNaN(num(t))) return why('today'); if (r.state.unit.trim()) return why('blank');
      r = await at(exam + DAY * 2.4); if (r.error) return bad(r); if (!r.state.count.trim() || !isNaN(num(r.state.count)) || r.state.count.trim() === t) return why('past'); if (r.state.unit.trim()) return why('blank');
      r = await at(exam - DAY * 3.5); if (r.error) return bad(r); return num(r.state.count) === 4 && r.state.unit.trim() ? null : why('normal');
    }
    var pick = iso(exam + 20 * DAY);
    if (i === 5) {
      r = await at(near, {}, { type: 'pick', date: pick }); if (r.error) return bad(r); var kept = r.kept || r.store || {};
      if (kept.exam == null) return why('save'); if (kept.exam !== pick) return why('saveWrong'); return r.kept ? null : why('reload');
    }
    if (i === 6) {
      r = await at(near, {}, { type: 'add', name: 'Bolt 101', date: pick }); if (r.error) return bad(r);
      if (!r.kept) return why('reload'); if (r.state.rows.length !== 1) return why('push'); return r.state.rows[0][0] === 'Bolt 101' && num(r.state.rows[0][1]) === Math.ceil((new Date(pick + 'T00:00') - near) / DAY) ? null : why('pushWrong');
    }
    var set = [30, 5, 12, 100, 60].map(function (n) { return { name: 'n' + n, date: iso(exam + n * DAY) }; }); r = await at(exam, { exams: JSON.stringify(set) }); if (r.error) return bad(r);
    var got = [r.state.title].concat(r.state.rows.map(function (o) { return o[0]; })).join(); return got === 'n5,n12,n30,n60,n100' ? null : why(got === 'n100,n60,n30,n12,n5' ? 'reverse' : 'order');
  }

  /* ── ที่เก็บ ── works = {examdays: {step: ขั้นที่ผ่านแล้ว, code: [..], name, date, at}, 'examdays:data': {store, at}} */
  function all() { try { var o = JSON.parse(root.localStorage.getItem(WORKS)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function put(k, v) { var o = all(); o[k] = Object.assign({}, v, { at: Date.now() }); try { root.localStorage.setItem(WORKS, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function lang() { return root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'; }
  function load() {
    var o = all(), a = o[ID] || {}, d = o[DATA] || {}, code = Array.isArray(a.code) ? a.code.map(String).slice(0, STEPS.length) : [];
    return { step: Math.max(0, Math.min(STEPS.length, code.length, a.step | 0)), code: code, name: typeof a.name === 'string' && a.name ? a.name : W[lang()].name, date: /^\d{4}-\d\d-\d\d$/.test(a.date) ? a.date : iso(Date.now() + 60 * DAY), store: d.store && typeof d.store === 'object' ? d.store : {} };
  }
  // first = วันที่เลือกไว้ในขั้น 6 กลายเป็นวิชาแรกของรายการในขั้น 7
  function ctx(p) { var f = p.store && p.store.exam; return { name: p.name, date: p.date, first: /^\d{4}-\d\d-\d\d$/.test(f) ? f : p.date, lang: lang() }; }
  function save(p) { return put(ID, { step: p.step, code: p.code, name: p.name, date: p.date }); }
  function keep(store) { return !store || put(DATA, { store: store }); }

  var T = root && root.OME_I18N ? root.OME_I18N.scope('csmakecard', { th: { build: 'สร้างของใช้จริง', works: 'ผลงานของฉัน', examdays: 'ตัวนับวันสอบ', flashcards: 'แฟลชการ์ดโค้ด' }, en: { build: 'Build something real', works: 'My creations', examdays: 'Exam countdown', flashcards: 'Flashcards' } }) : null;
  // ค่าที่โชว์บนการ์ดผลงาน [เลขใหญ่, บรรทัดรอง]
  function brief(p) { return once(program(parts(p.code, STEPS.length, ctx(p))), { store: p.store }).then(function (o) { return o.error ? null : [o.state.count, o.state.title]; }); }
  function card(tab) { // หน้าฐาน: ยังไม่จบ = ขั้นที่ถึง (เฉพาะแท็บ JavaScript จนกว่าจะเริ่ม) · จบแล้ว = ค่าจริงจากโค้ดของผู้เรียน
    var doc = root.document, box = doc.createDocumentFragment(), made = [], todo = [];
    var el = function (t, c, x) { var n = doc.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    [root.CodeSpaceMake, root.CodeSpaceCards].forEach(function (M) {
      if (!M) return; var p = M.load(), all = M.STEPS.length, done = p.step === all; if (!p.step && tab !== 'js') return;
      var a = el('a', 'cs-sub' + (done ? ' cs-mine' : '')), r = el('div'); a.href = 'codespace-make.html#' + M.ID; a.id = 'cs-make' + (M.ID === ID ? '' : '-' + M.ID); a.append(r);
      if (done) {
        var n = el('strong'), s = el('small'), nm = el('b', null, T(M.ID)); n.setAttribute('data-i18n-skip', ''); s.setAttribute('data-i18n-skip', ''); nm.append(s); r.append(n, nm);
        M.brief(p).then(function (v) { if (v) { n.textContent = v[0]; s.textContent = v[1]; } });
      } else { r.append(el('b', null, T(M.ID)), el('span', null, p.step + '/' + all)); var t = el('span', 'tr'), f = el('i'); f.style.width = p.step / all * 100 + '%'; t.append(f); a.append(t); }
      (done ? made : todo).push(a);
    });
    [['works', made], ['build', todo]].forEach(function (g) { if (g[1].length) { box.append(el('h2', null, T(g[0]))); box.append.apply(box, g[1]); } }); return box;
  }
  return { WORKS: WORKS, ID: ID, STEPS: STEPS, starter: starter, solution: solution, parts: parts, program: program, source: source, start: start, once: once, check: check, load: load, save: save, keep: keep, ctx: ctx, iso: iso, card: card, brief: brief, all: all, put: put, place: place, lang: lang,
    gone: function (i, step) { return step > 5 && i === 1 || step > 6 && (i === 0 || i === 5); } }; // ขั้นที่ถูกแทนไปแล้วไม่อยู่ในโปรแกรม
});
