/* codespace-make-cards.js — "สร้างของใช้จริง" ชิ้นที่สอง: แฟลชการ์ดคำสั่งโค้ด (codespace-make.html#flashcards) · ตัวรันแยกกรอบและที่เก็บมาจาก codespace-make-core.js
   กฎ: docs/rules/codespace.md */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(null, require('./codespace-make-core.js')); else root.CodeSpaceCards = make(root, root.CodeSpaceMake); })(typeof self !== 'undefined' ? self : this, function (root, C) {
  'use strict';
  var ID = 'flashcards', DATA = 'flashcards:data', q = function (s) { return JSON.stringify(String(s)); };
  var DECK = {
    th: [{ q: 'const', a: 'ตั้งชื่อให้ค่า แล้วใส่ค่าใหม่ทับไม่ได้' }, { q: 'array.length', a: 'จำนวนของในรายการ' }, { q: '===', a: 'จริงเมื่อสองข้างเป็นค่าและชนิดเดียวกัน' }],
    en: [{ q: 'const', a: 'Names a value that cannot be reassigned' }, { q: 'array.length', a: 'How many items are in the list' }, { q: '===', a: 'True when both sides are the same value and type' }]
  };

  /* ── ขั้นเรียน ── รูปแบบเดียวกับ codespace-make-core.js · n = ขั้นที่ประกอบถึง (โค้ดของ Bolt งอกตามขั้น) */
  function head(c, n) {
    var deck = '[\n' + (c.deck || DECK[c.lang === 'en' ? 'en' : 'th']).map(function (k) { return '  { q: ' + q(k.q) + ', a: ' + q(k.a) + ' }'; }).join(',\n') + '\n];';
    return 'const cards = ' + (n > 4 ? 'JSON.parse(localStorage.getItem("cards")) || ' : '') + deck + '\nlet i = ' + (c.at || 0) + ';' +
      (n > 4 ? '\nfunction save() {\n  localStorage.setItem("cards", JSON.stringify(cards));\n}' : '') +
      '\nfunction show() {\n' + (n > 6 ? '  skip();\n' : '') + '  back.textContent = "";' + (n > 5 ? '\n  count.textContent = left().length;' : '');
  }
  function say(s) { return function () { return s; }; }
  var STEPS = [
    { pre: head, start: say('front.textContent = |;'), fill: say('cards[i].q'), post: say('}'), keys: ['cards', '[i]', '.q'] },
    { start: say('flip.onclick = function () {\n  |\n};'), fill: say('back.textContent = cards[i].a;'), keys: ['back.textContent = |;', 'cards[i]', '.a'] },
    { start: say('next.onclick = function () {\n  i = i + 1;\n  if (|) {\n    i = 0;\n  }\n  show();\n};'), fill: say('i === cards.length'), keys: ['i', ' === ', 'cards.length'] },
    { start: say('for (let n = cards.length - 1; n > 0; n--) {\n  const k = |;\n  const card = cards[n];\n  cards[n] = cards[k];\n  cards[k] = card;\n}'), fill: say('Math.floor(Math.random() * (n + 1))'), keys: ['Math.floor(|)', 'Math.random()', ' * ', '(n + 1)'] },
    { start: say('yes.onclick = function () {\n  |\n  save();\n  next.onclick();\n};'), fill: say('cards[i].known = true;'), post: say('no.onclick = function () {\n  cards[i].known = false;\n  save();\n  next.onclick();\n};'), keys: ['cards[i]', '.known', ' = ', 'true'] },
    { pre: say('function left() {'), start: say('return cards.filter(function (c) {\n  return |;\n});'), fill: say('!c.known'), post: say('}'), keys: ['c.known', '!'] },
    { start: say('function skip() {\n  if (left().length === 0) return;\n  while (|) {\n    i = (i + 1) % cards.length;\n  }\n}'), fill: say('cards[i].known'), post: say('again.onclick = function () {\n  cards.forEach(function (c) {\n    c.known = false;\n  });\n  save();\n  show();\n};'), keys: ['cards[i]', '.known'] },
    { start: say('form.onsubmit = function () {\n  const same = cards.some(function (c) {\n    return |;\n  });\n  if (same) return;\n  cards.push({ q: form.q.value, a: form.a.value });\n  save();\n  show();\n};'), fill: say('c.q === form.q.value'), post: say('list.onremove = function (k) {\n  cards.splice(k, 1);\n  i = 0;\n  save();\n  show();\n};'), keys: ['c.q', ' === ', 'form.q.value'] }
  ];
  function starter(i, c) { return STEPS[i].start(c).replace('|', ''); }
  function solution(i, c) { return STEPS[i].start(c).replace('|', function () { return STEPS[i].fill(c); }); }
  function parts(codes, n, c) { // โปรแกรมเต็มถึงขั้น n → [{step, own, text}] · show() เรียกท้ายสุดหลังทุกอย่างพร้อม
    var out = []; for (var i = 0; i < n; i++) { var s = STEPS[i]; if (s.pre) out.push({ step: i, own: false, text: s.pre(c, n) }); out.push({ step: i, own: true, text: String(codes[i] || '') }); if (s.post) out.push({ step: i, own: false, text: s.post(c, n) }); }
    out.push({ step: 0, own: false, text: 'show();' }); return out;
  }

  /* ── ของบนจอใน Worker ── */
  function boot(cfg) {
    var post = self.postMessage.bind(self), store = cfg.store, seed = cfg.seed;
    function part(more) { var o = { textContent: '', value: '', addEventListener: function (t, f) { o['on' + t] = f; } }; for (var k in more) o[k] = more[k]; return o; }
    var e = { front: part(), back: part(), count: part(), flip: part(), next: part(), yes: part(), no: part(), again: part(), list: part(), form: part({ q: part(), a: part() }) }, look = null;
    var has = function (k) { return Object.prototype.hasOwnProperty.call(store, k); };
    e.localStorage = { getItem: function (k) { return has(k) ? store[k] : null; }, setItem: function (k, v) { store[String(k)] = String(v); }, removeItem: function (k) { delete store[k]; }, clear: function () { store = {}; } };
    if (seed != null) { seed = (seed + 1) * 2654435761 >>> 0; Math.random = function () { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
    function tell() {
      var t = function (o) { return String(o.textContent); }, on = {}, cs = look();
      ['flip', 'next', 'yes', 'no', 'again'].forEach(function (k) { on[k] = typeof e[k].onclick === 'function'; }); on.add = typeof e.form.onsubmit === 'function'; on.remove = typeof e.list.onremove === 'function';
      post({ state: { front: t(e.front), back: t(e.back), count: t(e.count), on: on, cards: Array.isArray(cs) ? cs.map(function (c) { return c ? [String(c.q), !!c.known] : null; }) : [] }, store: store });
    }
    self.onmessage = function (m) {
      var d = m.data, ev = { preventDefault: function () {} };
      if (d.type === 'click' && e[d.on] && e[d.on].onclick) e[d.on].onclick(ev);
      if (d.type === 'add') { e.form.q.value = d.q; e.form.a.value = d.a; if (e.form.onsubmit) e.form.onsubmit(ev); }
      if (d.type === 'remove' && e.list.onremove) e.list.onremove(d.i);
      tell();
    };
    e.out = function (v) { look = v.look; tell(); }; return e;
  }
  var KEYS = ['flip', 'next', 'yes', 'no', 'again', 'add', 'remove'], MAX = 300000;
  function clean(m) { // สิ่งที่กลับมาจาก Worker เชื่อไม่ได้ · ด้านหลังการ์ดรับได้ยาวกว่าช่องกรอก (5,000)
    var s = m.state || {}, on = {}, st = {}, size = 0, cut = function (v, n) { return String(v == null ? '' : v).slice(0, n); }; KEYS.forEach(function (k) { on[k] = !!(s.on && s.on[k]); });
    Object.keys(m.store || {}).forEach(function (k) { var x = String(m.store[k]); size += k.length + x.length; if (size <= MAX) st[k] = x; });
    return { state: { front: cut(s.front, 300), back: cut(s.back, 20000), count: cut(s.count, 20), on: on, cards: (Array.isArray(s.cards) ? s.cards : []).slice(0, 5000).map(function (c) { return Array.isArray(c) ? [cut(c[0], 300), !!c[1]] : null; }) }, store: size <= MAX ? st : null };
  }
  var KIT = { boot: boot, names: 'front,back,count,flip,next,yes,no,again,list,form,localStorage', vars: 'look:function(){return typeof cards==="undefined"?null:cards}', clean: clean };
  function start(code, cfg) { return C.start(code, cfg, KIT); }
  async function play(code, cfg, evs) { // รันแล้วกดตามลำดับ → {all: ผลทุกจังหวะ, error}
    var s = start(code, cfg), r = await s.first, all = [r]; for (var k = 0; !r.error && k < (evs || []).length; k++) all.push(r = await s.send(typeof evs[k] === 'string' ? { type: 'click', on: evs[k] } : evs[k]));
    s.stop(); return { all: all, error: r.error };
  }
  async function once(code, cfg) { return (await play(code, cfg)).all[0]; }

  /* ── ตรวจ ── ใช้ชุดการ์ดทดสอบ คำตอบที่พิมพ์ตายตัวจึงไม่ผ่าน → null = ผ่าน · {why, line} */
  async function check(codes, i, c) {
    var D = [0, 1, 2, 3, 4].map(function (k) { return { q: 'Q' + k, a: 'A' + k }; }), at = i < 2 ? 2 : 0, list = parts(codes, i + 1, { lang: c.lang, deck: D, at: at }), code = C.program(list), why = function (k, v) { return Object.assign({ why: k, line: 0 }, v); };
    function bad(e) { var p = C.place(list, e.line); return why(e.msg === 'loop' ? 'loop' : e.msg === 'worker' ? 'worker' : 'error', { msg: e.msg, line: p.step === i && p.line ? p.line : 0 }); }
    var known = function (ks) { return { cards: JSON.stringify(D.map(function (d, k) { return ks.indexOf(k) < 0 ? d : { q: d.q, a: d.a, known: true }; })) }; };
    var fronts = function (o) { return o.all.map(function (r) { return r.state && r.state.front; }); }, o, s, f, k;
    if (i === 0) {
      o = await play(code, {}); if (o.error) return bad(o.error); f = o.all[0].state.front;
      return f === 'Q2' ? null : why(/^Q\d$/.test(f) ? 'index' : /^A\d$/.test(f) ? 'side' : /object/.test(f) ? 'object' : 'front');
    }
    if (i === 1) {
      o = await play(code, {}, ['flip']); if (o.error) return bad(o.error); if (o.all[0].state.back) return why('early'); s = o.all[1].state;
      return s.back === 'A2' ? null : why(/^A\d$/.test(s.back) ? 'index' : /^Q\d$/.test(s.back) ? 'side2' : /object/.test(s.back) ? 'object' : 'back');
    }
    if (i === 2) {
      o = await play(code, {}, ['next', 'next', 'next', 'next', 'next', 'next']); f = fronts(o);
      if (o.error) return o.error.msg !== 'loop' && o.all.length === 6 ? why('end') : bad(o.error); f = f.join('');
      return f === 'Q0Q1Q2Q3Q4Q0Q1' ? null : why(f === 'Q0Q0Q0Q0Q0Q0Q0' ? 'assign' : f === 'Q0Q1Q2Q3Q0Q1Q2' ? 'short' : 'wrap');
    }
    if (i === 3) {
      var first = {}, orders = {};
      for (k = 0; k < 16; k++) {
        o = await play(code, { seed: k }); if (o.error && /undefined|null/.test(o.error.msg) && !/not defined/.test(o.error.msg)) return why('lost'); if (o.error) return bad(o.error);
        var got = o.all[0].state.cards.map(function (x) { return x && x[0]; }); if (got.slice().sort().join() !== 'Q0,Q1,Q2,Q3,Q4') return why('lost'); first[got[0]] = 1; orders[got.join()] = 1;
      }
      return Object.keys(orders).length < 2 ? why('same') : Object.keys(first).length < 5 ? why('fair') : null;
    }
    if (i === 4) {
      o = await play(code, { seed: 3 }, ['yes']); if (o.error) return bad(o.error); f = fronts(o); s = []; try { s = JSON.parse(o.all[1].store.cards); } catch (e) { return why('keep'); }
      var on = s.filter(function (x) { return x && x.known === true; }); if (on.length > 1) return why('many'); if (!on.length) return why('known'); return on[0].q === f[0] && f[1] !== f[0] ? null : why('which');
    }
    if (i === 5) {
      o = await play(code, { seed: 3, store: known([1, 3]) }); if (o.error) return bad(o.error); f = o.all[0].state.count;
      if (f === '3') { o = await play(code, { seed: 3, store: known([0, 1, 2]) }); return o.error ? bad(o.error) : o.all[0].state.count === '2' ? null : why('left'); }
      return why(f === '2' ? 'swap' : f === '0' ? 'none' : f === '5' ? 'every' : 'left');
    }
    if (i === 6) {
      for (k = 0; k < 3; k++) {
        o = await play(code, { seed: k, store: known([0, 2, 3]) }, ['next', 'next', 'next', 'next']); if (o.error) return bad(o.error);
        f = fronts(o); if (f.some(function (x) { return /^Q[023]$/.test(x); })) return why('skip'); if (f[0] === f[1]) return why('stuck');
      }
      o = await play(code, { seed: 1, store: known([0, 1, 2, 3, 4]) }, ['again']); if (o.error) return bad(o.error); return o.all[0].state.count === '0' && o.all[1].state.count === '5' ? null : why('left');
    }
    o = await play(code, { seed: 3 }, [{ type: 'add', q: 'Q9', a: 'A9' }, { type: 'add', q: 'Q9', a: 'A9' }]); if (o.error) return bad(o.error);
    var names = function (n) { return o.all[n].state.cards.map(function (x) { return x && x[0]; }).sort().join(); };
    if (names(1) !== 'Q0,Q1,Q2,Q3,Q4,Q9') return why(names(1) === 'Q0,Q1,Q2,Q3,Q4' ? 'block' : 'equal'); return names(2) === names(1) ? null : why('dup');
  }

  /* ── ที่เก็บ ── works = {flashcards: {step, code: [..], at}, 'flashcards:data': {store: {cards}, at}} */
  function ctx() { return { lang: C.lang() }; }
  function load() { var o = C.all(), a = o[ID] || {}, d = o[DATA] || {}, code = Array.isArray(a.code) ? a.code.map(String).slice(0, STEPS.length) : []; return { step: Math.max(0, Math.min(STEPS.length, code.length, a.step | 0)), code: code, store: d.store && typeof d.store === 'object' ? d.store : {} }; }
  function save(p) { return C.put(ID, { step: p.step, code: p.code }); }
  function keep(store) { return !store || C.put(DATA, { store: store }); }
  function brief(p) { return once(C.program(parts(p.code, STEPS.length, ctx())), { store: p.store }).then(function (o) { return o.error ? null : [o.state.count, o.state.count === '0' ? T('done') : T('todo')]; }); }

  var TEXT = {
    th: {
      name: 'แฟลชการ์ดโค้ด', add: 'เพิ่มการ์ด', put: 'เพิ่ม', cards: 'การ์ดทั้งหมด', left: 'เหลือ {n} ใบ', todo: 'ใบที่ยังไม่แม่น', done: 'จำได้ครบแล้ว', flip: 'ดูคำตอบ', nextc: 'ใบต่อไป', yes: 'จำได้', no: 'ยังไม่ได้', again: 'ท่องใหม่ทั้งหมด', front: 'ด้านหน้า', back: 'ด้านหลัง', known: 'จำได้แล้ว',
      needOwn: 'ใส่ทั้งสองด้าน', has: 'มีการ์ดนี้อยู่แล้ว', added: 'เพิ่ม {v} แล้ว',
      s1: 'ด้านหน้าการ์ด', s2: 'พลิกดูคำตอบ', s3: 'ใบต่อไป', s4: 'สลับลำดับ', s5: 'จำใบที่แม่นแล้ว', s6: 'เหลืออีกกี่ใบ', s7: 'ข้ามใบที่จำได้', s8: 'เพิ่มการ์ด',
      b1: 'มาทำการ์ดท่องคำสั่งกัน การ์ดอยู่ในรายการ `cards` ใบที่กำลังดูคือ `cards[i]` เอาคำถาม `.q` ของใบนั้นขึ้นจอ', b2: 'พอกดดูคำตอบ ให้ใส่ `.a` ของใบเดิมลงใน `back.textContent`', b3: '`i` เพิ่มทีละ 1 จนเลยใบสุดท้าย เติมเงื่อนไขว่าเลยเมื่อไร แล้วจะวนกลับไปใบแรก', b4: 'ท่องเรียงเดิมทุกครั้งจะจำแต่ลำดับ สุ่มเลข `k` ตั้งแต่ 0 ถึง `n` ให้ Bolt สลับใบ',
      b5: 'พอกดจำได้ ให้จดไว้ที่ใบนั้นว่า `known` เป็น `true`', b6: '`filter` เก็บเฉพาะใบที่ `return` เป็นจริง เลือกใบที่ยังไม่ `known`', b7: '`while` ทำซ้ำตราบที่เงื่อนไขยังจริง ถ้าใบนี้จำได้แล้วให้เลื่อนต่อไป', b8: 'ก่อนเพิ่มการ์ด เช็กว่ามีใบไหนที่ `q` ตรงกับ `form.q.value` อยู่แล้วหรือยัง',
      h11: 'เริ่มจากใบที่ `i` แล้วต่อด้วยจุดกับชื่อช่อง', h12: '`front.textContent = cards[i].q;`', h21: 'หน้าตาเหมือนขั้นที่แล้ว เปลี่ยน `front` เป็น `back` และ `.q` เป็น `.a`', h22: '`back.textContent = cards[i].a;`', h31: 'มี 3 ใบ เลขใบคือ 0, 1, 2 พอ `i` เป็น 3 คือเลยแล้ว', h32: '`if (i === cards.length)`', h41: '`Math.random()` ได้ทศนิยมตั้งแต่ 0 แต่ไม่ถึง 1 คูณแล้วปัดลงด้วย `Math.floor()`', h42: '`const k = Math.floor(Math.random() * (n + 1));`',
      h51: 'ใช้ `=` ตัวเดียวเพื่อใส่ค่า', h52: '`cards[i].known = true;`', h61: 'เครื่องหมาย `!` แปลว่า ไม่', h62: '`return !c.known;`', h71: 'เงื่อนไขคือใบนี้ `known` อยู่หรือเปล่า', h72: '`while (cards[i].known)`', h81: 'เทียบสองค่าด้วย `===`', h82: '`return c.q === form.q.value;`',
      d1: 'การ์ดใบแรกขึ้นจอแล้ว', d2: 'กดดูคำตอบบนจอได้เลย', d3: 'ไล่ดูได้ครบทุกใบแล้ว', d4: 'เปิดใหม่ครั้งหน้าลำดับจะไม่ซ้ำเดิม', d5: 'จำได้แล้ว ปิดหน้าไปก็ยังอยู่', d6: 'รู้แล้วว่าเหลืออีกกี่ใบ', d7: 'ท่องเฉพาะใบที่ยังไม่แม่นได้แล้ว', d8: 'เสร็จแล้ว เจอคำสั่งไหนอยากจำ กดเพิ่มการ์ดได้เลย',
      eindex: 'ได้ใบอื่นมา ใช้ `cards[i]` คือใบที่กำลังดู', eside: 'นี่คือคำตอบ ด้านหน้าต้องเป็น `.q`', eside2: 'นี่คือคำถาม ด้านหลังต้องเป็น `.a`', eobject: 'ได้มาทั้งใบ บอกด้วยว่าจะเอาช่องไหน `.q` หรือ `.a`', efront: 'ด้านหน้ายังไม่ใช่คำถามของใบนี้', eback: 'กดแล้วคำตอบยังไม่ขึ้น', eearly: 'คำตอบขึ้นก่อนกด ย้ายเข้าไปในปีกกาของ `flip.onclick`',
      eend: 'เลยใบสุดท้ายแล้วยังไม่วนกลับ เลขใบเริ่มที่ 0 ใบสุดท้ายจึงเป็น `cards.length - 1`', eassign: 'อยู่ที่ใบแรกตลอด เทียบค่าใช้ `===` ถ้าใช้ `=` ตัวเดียวคือใส่ค่า', eshort: 'วนกลับเร็วไป ใบสุดท้ายไม่เคยขึ้น', ewrap: 'ลำดับยังไม่ครบทุกใบ วนกลับเมื่อ `i` เท่ากับ `cards.length`', elost: 'การ์ดหาย เพราะ `k` ไม่ใช่เลขเต็มที่มีอยู่จริง ปัดลงด้วย `Math.floor()`', esame: 'ลำดับออกมาเหมือนเดิมทุกครั้ง ใช้ `Math.random()`', efair: 'บางใบไม่มีโอกาสขึ้นก่อนเลย คูณด้วย `(n + 1)`',
      ekeep: 'ยังไม่ได้เก็บ อย่าลบ `save();`', emany: 'จดลงหลายใบ เอาแค่ `cards[i]`', eknown: 'ใบนั้นยังไม่มี `known` เป็น `true`', ewhich: 'จดผิดใบ ต้องเป็นใบที่กำลังดู', eswap: 'นับใบที่จำได้มาแทน ใส่ `!` ข้างหน้า', enone: 'ใบใหม่ยังไม่มี `known` เลยไม่เท่ากับ `false` ใช้ `!c.known`', eevery: 'นับทุกใบ เงื่อนไขต้องดูที่ `c.known`', eleft: 'จำนวนที่เหลือยังไม่ตรง', eskip: 'ใบที่จำได้แล้วยังขึ้นมาอีก', estuck: 'กดแล้วอยู่ใบเดิมทั้งที่ยังเหลือใบอื่น',
      eblock: 'การ์ดใหม่เพิ่มไม่ได้ เงื่อนไขเป็นจริงทั้งที่ยังไม่มีใบนี้', eequal: 'ชื่อการ์ดเดิมถูกเปลี่ยน เทียบค่าใช้ `===` ไม่ใช่ `=`', edup: 'เพิ่มใบเดิมซ้ำได้ เทียบ `c.q` กับ `form.q.value`'
    },
    en: {
      name: 'Flashcards', add: 'Add a card', put: 'Add', cards: 'All cards', left: '{n} left', todo: 'still to learn', done: 'All learned', flip: 'Show answer', nextc: 'Next card', yes: 'Got it', no: 'Not yet', again: 'Start over', front: 'Front', back: 'Back', known: 'Learned',
      needOwn: 'Fill in both sides', has: 'You already have this card', added: 'Added {v}',
      s1: 'Front of the card', s2: 'Show the answer', s3: 'Next card', s4: 'Shuffle', s5: 'Remember what I know', s6: 'How many are left', s7: 'Skip what I know', s8: 'Add a card',
      b1: 'Let’s make flashcards. They live in the list `cards`, and the one on screen is `cards[i]`. Show its question, `.q`', b2: 'When the button is tapped, put the same card’s `.a` into `back.textContent`', b3: '`i` goes up by 1 until it passes the last card. Write when that happens, so it goes back to the first', b4: 'In the same order every time, you only learn the order. Pick a random `k` from 0 to `n` and Bolt swaps the cards',
      b5: 'When you tap Got it, note on that card that `known` is `true`', b6: '`filter` keeps the cards where `return` is true. Keep the ones not `known` yet', b7: '`while` repeats as long as its condition is true. If this card is already known, move on', b8: 'Before adding, check whether some card already has a `q` equal to `form.q.value`',
      h11: 'Start with card `i`, then a dot and the field name', h12: '`front.textContent = cards[i].q;`', h21: 'Like the last step, with `back` for `front` and `.a` for `.q`', h22: '`back.textContent = cards[i].a;`', h31: 'With 3 cards the numbers are 0, 1, 2. When `i` is 3 you are past the end', h32: '`if (i === cards.length)`', h41: '`Math.random()` gives a decimal from 0 up to, but not including, 1. Multiply, then round down with `Math.floor()`', h42: '`const k = Math.floor(Math.random() * (n + 1));`',
      h51: 'A single `=` stores a value', h52: '`cards[i].known = true;`', h61: 'The `!` sign means not', h62: '`return !c.known;`', h71: 'The condition is whether this card is `known`', h72: '`while (cards[i].known)`', h81: 'Compare two values with `===`', h82: '`return c.q === form.q.value;`',
      d1: 'Your first card is on screen', d2: 'Tap Show answer on screen', d3: 'You can go through every card', d4: 'Next time the order will be different', d5: 'Saved. It stays after you close the page', d6: 'Now you know how many are left', d7: 'Now you only see the cards you have not learned', d8: 'Done. Add any command you want to remember',
      eindex: 'That is another card. `cards[i]` is the one on screen', eside: 'That is the answer. The front needs `.q`', eside2: 'That is the question. The back needs `.a`', eobject: 'That is the whole card. Say which field: `.q` or `.a`', efront: 'The front is not this card’s question yet', eback: 'The answer does not show after tapping', eearly: 'The answer shows before tapping. Move it inside the braces of `flip.onclick`',
      eend: 'It went past the last card. Numbers start at 0, so the last one is `cards.length - 1`', eassign: 'It stays on the first card. Compare with `===`; a single `=` stores a value', eshort: 'It goes back too early, so the last card never shows', ewrap: 'Not every card shows. Go back when `i` equals `cards.length`', elost: 'A card went missing because `k` is not a whole number that exists. Round down with `Math.floor()`', esame: 'The order is the same every time. Use `Math.random()`', efair: 'Some cards can never come first. Multiply by `(n + 1)`',
      ekeep: 'It is not stored. Keep `save();`', emany: 'Several cards were marked. Only mark `cards[i]`', eknown: 'That card does not have `known` set to `true` yet', ewhich: 'The wrong card was marked. Mark the one on screen', eswap: 'That counts the known ones. Put `!` in front', enone: 'New cards have no `known` yet, so it is not equal to `false`. Use `!c.known`', eevery: 'That counts every card. The condition should look at `c.known`', eleft: 'The number left is not right yet', eskip: 'Cards you know still show up', estuck: 'It stays on the same card while others are left',
      eblock: 'New cards cannot be added. The condition is true when the card is not there', eequal: 'The old cards were renamed. Compare with `===`, not `=`', edup: 'The same card can be added twice. Compare `c.q` with `form.q.value`'
    }
  };
  var T = root && root.OME_I18N ? root.OME_I18N.scope('csmakecards', TEXT) : null;

  /* ── หน้าจอ ── รอบท่องอยู่ใน Worker ตัวเดียวจนกว่าโค้ดจะเปลี่ยน (ลำดับที่สลับและใบที่เปิดอยู่จึงไม่หาย) */
  var live = null, turn = 0, line = Promise.resolve(), last = null, code = '', held = ''; // code/held = โปรแกรมกับข้อมูลที่ live ใช้อยู่
  async function run(ui) {
    T = ui.T; var me = ++turn, S = ui.state(), P = ui.work(), cfg = { store: P.store }, text = C.program(ui.list()), was = JSON.stringify(P.store), s, r;
    if (live && text === code && was === held) { draw(ui, last); return; } // โค้ดและการ์ดเหมือนเดิม = ท่องรอบเดิมต่อ ใบที่เปิดอยู่ไม่ปิดเอง
    s = start(text, cfg); r = await s.first; if (me !== turn) { s.stop(); return; }
    if (r.error) { // พิมพ์ค้างอยู่ = คงการ์ดเดิมที่ยังกดได้ไว้ · ยังไม่มีอะไรบนจอ = โชว์ของที่ทำได้ถึงขั้นก่อน
      if (ui.box().firstChild) return; s = null; text = '';
      if (S && S.i) { s = start(C.program(parts(P.code, S.i, ctx())), cfg); r = await s.first; if (me !== turn) { s.stop(); return; } }
      if (!s || r.error) { draw(ui, null); if (!S) ui.box().append(ui.el('p', 'd', T('broken'))); return; }
    }
    if (live) live.stop(); live = s; code = text; held = was; draw(ui, r.state);
  }
  function act(ui, ev) {
    return line = line.then(async function () {
      var s = live; if (!s) return; var r = await s.send(ev); if (s !== live) return;
      if (r.error) { live = null; ui.box().replaceChildren(); return run(ui); }
      if (!r.store || !ui.store(r.store)) { root.tanotToast(T('full'), 'err'); live = null; s.stop(); return run(ui); } held = JSON.stringify(ui.work().store); draw(ui, r.state);
    });
  }
  function draw(ui, s) {
    var box = ui.box(), S = ui.state(), el = ui.el, on = s ? s.on : {}, had = box.contains(document.activeElement), done = on.again && s.count === '0', card = el('div', 'mk-card'), acts = el('div', 'mk-act'), kids = [];
    var b = function (k, label, main) { var x = ui.btn(main && !S ? 'primary' : '', T(label), function () { act(ui, { type: 'click', on: k }); }); x.dataset.act = k; acts.append(x); }; last = s;
    box.className = 'mk-tool deck'; box.setAttribute('data-i18n-skip', ''); card.setAttribute('aria-live', 'polite');
    kids.push(el('p', 'left', s && s.count && !done ? T('left', { n: s.count }) : ''));
    if (done) card.append(el('p', 'q', T('done'))); else if (s && s.front) card.append(el('p', 'q', s.front)); else card.append(el('i', 'slot'));
    if (s && s.back && !done) { card.classList.add('open'); card.append(el('p', 'a', s.back)); }
    if (done) b('again', 'again', 1); else if (on.flip && !s.back) { b('flip', 'flip', 1); card.classList.add('tap'); card.addEventListener('click', function () { act(ui, { type: 'click', on: 'flip' }); }); if (on.next && !on.yes) b('next', 'nextc'); }
    else if (on.yes && s.back) { b('no', 'no'); b('yes', 'yes'); } else if (on.next) b('next', 'nextc');
    kids.push(card); if (acts.firstChild) kids.push(acts);
    if (on.add) { var more = el('div', 'mk-more'), a = ui.btn('ghost', T('add'), function () { add(ui); }), l = ui.btn('ghost', T('cards'), function () { all(ui); }); a.id = 'mk-add'; l.id = 'mk-list'; more.append(a, l); kids.push(more); }
    box.replaceChildren.apply(box, kids); if (had && acts.firstChild) acts.lastChild.focus({ preventScroll: true });
  }
  function all(ui) {
    var d = ui.dialog('mk-cards', T('cards')), ul = ui.el('ul', 'mk-rows'); ul.setAttribute('data-i18n-skip', ''); d.append(ul);
    (function paint() {
      ul.replaceChildren.apply(ul, last.cards.map(function (c, k) {
        var li = ui.el('li'); li.append(ui.el('span', null, c[0])); if (c[1]) { var i = ui.icon('check'); i.setAttribute('aria-hidden', 'false'); i.setAttribute('role', 'img'); i.setAttribute('aria-label', T('known')); li.append(i); }
        if (last.cards.length > 1) { var x = ui.ibtn('trash-2', T('del', { v: c[0] }), async function () { if (await root.tanotConfirmDelete(c[0])) { await act(ui, { type: 'remove', i: k }); paint(); } }); x.classList.add('ghost'); li.append(x); } return li;
      }));
    })(); d.showModal();
  }
  function add(ui) { // เพิ่มแล้วกล่องอยู่ต่อเพื่อใส่ใบถัดไป
    var el = ui.el, d = ui.dialog('dialog-form', T('add')), f = el('form'), fb = el('div', 'dialog-body'), foot = el('div', 'dialog-foot'), msg = el('p', 'form-msg'), told = el('p', 'mk-added'), ok = ui.btn('primary', T('put'));
    var field = function (k, tag, cls) { var w = el('label', 'field', T(k)), n = el(tag, cls); n.name = k; w.append(n); fb.append(w); return n; };
    var front = field('front', 'input', 'input'), back = field('back', 'textarea', 'textarea');
    front.autocomplete = 'off'; front.maxLength = 200; front.setAttribute('autocapitalize', 'none'); back.maxLength = 5000; back.rows = 3; ok.type = 'submit'; f.noValidate = true; msg.setAttribute('role', 'alert'); told.setAttribute('role', 'status'); told.setAttribute('data-i18n-skip', '');
    fb.append(msg, told); foot.append(ui.btn('', T('close'), function () { d.close(); }), ok); f.append(fb, foot); d.append(f);
    f.addEventListener('input', function () { msg.textContent = told.textContent = ''; });
    f.addEventListener('submit', async function (e) {
      e.preventDefault(); if (ok.disabled) return; var c = { q: front.value.trim(), a: back.value.trim() }, n = last.cards.length; msg.textContent = told.textContent = '';
      if (!c.q || !c.a) { msg.textContent = T('needOwn'); (c.q ? back : front).focus(); return; }
      ok.disabled = true; await act(ui, { type: 'add', q: c.q, a: c.a }); ok.disabled = false; front.focus(); if (last.cards.length === n) { msg.textContent = T('has'); return; }
      told.textContent = T('added', { v: c.q }); front.value = back.value = '';
    });
    d.showModal(); front.focus();
  }
  return { WORKS: C.WORKS, ID: ID, STEPS: STEPS, DECK: DECK, starter: starter, solution: solution, parts: parts, program: C.program, start: start, once: once, play: play, check: check, load: load, save: save, keep: keep, ctx: ctx, iso: C.iso, brief: brief, text: TEXT.th, T: T, view: { run: run } };
});
