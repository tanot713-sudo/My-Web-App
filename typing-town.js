/* typing-town.js — กติกาของเมืองแป้นพิมพ์ (typing.html) ไม่แตะ DOM · กฎ: docs/rules/typing.md
   ความแม่นรายตัวอักษร → ระดับตึก, เลือกคำที่มีแป้นอ่อน, เมนูที่ปลดล็อก, เหรียญและของแต่ง */
(function (root, make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make(require('./typing.js'));
  else root.TypingTown = make(root.TypingCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  var START_DISHES = 4;
  /* ลำดับ = ลำดับปลดล็อก: 4 เมนูแรกมีตั้งแต่ต้น ที่เหลือได้ทีละเมนูต่อสถานีที่ผ่านในภาษานั้น (จำนวนตรงกับบทพอดี — เทสต์ตรวจ) */
  var DISHES = {
    th: ['ผัดไทย', 'ส้มตำ', 'ไก่ย่าง', 'ข้าวผัด', 'ต้มยำ', 'ข้าวมันไก่', 'ลาบ', 'น้ำตก', 'แกงส้ม', 'ไข่เจียว', 'ไข่ดาว', 'ผัดกะเพรา', 'แกงเขียวหวาน', 'ข้าวต้ม', 'บะหมี่', 'ราดหน้า',
      'ขนมจีน', 'น้ำพริก', 'ปลาทอด', 'กุ้งเผา', 'หอยทอด', 'แกงจืด', 'ต้มข่าไก่', 'ไก่ทอด', 'ข้าวซอย', 'ไส้อั่ว', 'พะแนง', 'ห่อหมก', 'ทอดมัน', 'ปอเปี๊ยะ', 'หมูปิ้ง', 'ก๋วยเตี๋ยว', 'ยำวุ้นเส้น',
      'บัวลอย', 'กล้วยบวชชี', 'ขนมครก', 'ขนมเบื้อง', 'ลอดช่อง', 'ชาเย็น', 'กาแฟเย็น', 'โรตี', 'โจ๊ก', 'ข้าวเหนียวมะม่วง'],
    en: ['rice', 'soup', 'eggs', 'toast', 'noodles', 'salad', 'pancake', 'sandwich', 'burger', 'pizza', 'pasta', 'curry', 'steak', 'taco', 'dumpling', 'waffle', 'muffin', 'cookie', 'donut', 'yogurt',
      'omelette', 'sushi', 'ramen', 'kebab', 'lasagna', 'risotto', 'burrito', 'brownie', 'pudding', 'lemonade', 'milkshake', 'espresso', 'popcorn']
  };
  var DECOR = [{ id: 'trees', price: 60 }, { id: 'lamps', price: 120 }, { id: 'flags', price: 180 }, { id: 'fountain', price: 300 }, { id: 'balloon', price: 450 }, { id: 'wheel', price: 700 }];

  /* ── ความแม่นรายตัว: {hit, miss, at} — นับล่าสุดราว CAP ครั้ง ค่าเก่าจางลงเอง จึงเก่งขึ้นหรือพลาดซ้ำก็เห็นผลเร็ว ── */
  var CAP = 30, SEED_HIT = 3;
  function r2(n) { return Math.round(n * 100) / 100; }
  function level(rec) {
    var h = rec && +rec.hit || 0, m = rec && +rec.miss || 0;
    if (h < 1) return 0;
    var a = h / (h + 3 * m); // พลาดหนึ่งครั้งหนักเท่าถูกสามครั้ง ไฟแป้นที่พลาดจึงหรี่ลงให้เห็น
    return h >= 18 && a >= .92 ? 3 : h >= 6 && a >= .75 ? 2 : a >= .4 ? 1 : 0;
  }
  function passed(progress, trackId, i) { var p = progress[C.progressKey(trackId, i)]; return !!p && p.acc >= C.UNLOCK_MIN_ACC; }
  /* คนที่เคยเรียนก่อนมีเมือง: ตัวอักษรในบทที่ผ่านแล้วเริ่มที่บ้านหลังเล็ก — คำนวณสด ไม่เขียนลงคีย์ จึงไม่ทับค่าที่ซิงก์มาจากเครื่องอื่น */
  function seed(progress) {
    var out = {};
    C.TRACKS.forEach(function (t) { t.lessons.forEach(function (l, i) { if (passed(progress, t.id, i)) l.text.split('').forEach(function (c) { if (c !== ' ') out[c] = { hit: SEED_HIT, miss: 0, at: 0 }; }); }); });
    return out;
  }
  function record(rec, ok, now) {
    var h = (rec && +rec.hit || 0) + (ok ? 1 : 0), m = (rec && +rec.miss || 0) + (ok ? 0 : 1), f = Math.min(1, CAP / (h + m));
    return { hit: r2(h * f), miss: r2(m * f), at: now };
  }
  /* แปลงหนึ่ง = ปุ่มจริงหนึ่งปุ่ม รวมตัวชั้นปกติกับชั้น Shift ของภาษาที่ฝึก */
  function plotLevel(keys, lang, r, c) {
    var k = C.KB_ROWS[r][c], i = lang === 'th' ? 1 : 0, sum = { hit: 0, miss: 0 };
    [k[i], k[i + 2]].forEach(function (ch) { var x = Object.prototype.hasOwnProperty.call(keys, ch) && keys[ch]; if (x) { sum.hit += +x.hit || 0; sum.miss += +x.miss || 0; } });
    return level(sum);
  }
  function lit(keys, lang) { var n = 0; C.KB_ROWS.forEach(function (row, r) { row.forEach(function (_, c) { if (plotLevel(keys, lang, r, c)) n++; }); }); return n; }

  /* ── เลือกคำ ── */
  function charLevel(keys, ch) { return level(Object.prototype.hasOwnProperty.call(keys, ch) ? keys[ch] : null); }
  function weighted(list, weight, rnd) {
    var sum = 0, w = list.map(function (x) { var v = weight(x); sum += v; return v; }), at = rnd() * sum;
    for (var i = 0; i < list.length; i++) if ((at -= w[i]) < 0) return list[i];
    return list[list.length - 1];
  }
  function uniq(s) { return s.split('').filter(function (c, i, a) { return a.indexOf(c) === i; }); }
  var townPool = {};
  function townWords(lang) {
    if (!townPool[lang]) townPool[lang] = uniqWords(C.TRACKS.filter(function (t) { return !t.shift && t.lang === lang && /-(words|full|home)$/.test(t.id); }));
    return townPool[lang];
  }
  function uniqWords(tracks) {
    var seen = {}; tracks.forEach(function (t) { t.lessons.forEach(function (l) { l.text.split(/\s+/).forEach(function (w) { if (w) seen[w] = 1; }); }); });
    return Object.keys(seen);
  }
  /* เมือง: เล็งแป้นที่ระดับต่ำสุดก่อน (แถวกลาง → บน → ล่าง → ตัวเลข) แล้วหาคำสั้นที่มีแป้นนั้น · ไม่มีคำ = พิมพ์ตัวนั้นซ้ำ */
  function townWord(keys, lang, prev, rnd) {
    var i = lang === 'th' ? 1 : 0, order = [2, 1, 3, 0], all = [];
    order.forEach(function (r, rank) { C.KB_ROWS[r].forEach(function (k) { all.push({ ch: k[i], n: charLevel(keys, k[i]) * 10 + rank }); }); });
    all.sort(function (a, b) { return a.n - b.n; });
    var low = Math.floor(all[0].n / 10), pick = all.filter(function (x) { return Math.floor(x.n / 10) === low; }).slice(0, 6), target = pick[Math.floor(rnd() * pick.length)].ch;
    var list = townWords(lang).filter(function (w) { return w.indexOf(target) >= 0 && w.length <= 9 && w !== prev; });
    return list.length ? weighted(list, function (w) { return 1 / w.length; }, rnd) : target + target + target;
  }
  function dishes(progress, lang) {
    var n = START_DISHES;
    C.TRACKS.forEach(function (t) { if (t.lang === lang) t.lessons.forEach(function (_, i) { if (passed(progress, t.id, i)) n++; }); });
    return DISHES[lang].slice(0, n);
  }
  function order(keys, progress, lang, prev, rnd) { // ตลาด: เมนูที่มีแป้นไฟดับถูกสั่งบ่อยขึ้น
    var list = dishes(progress, lang).filter(function (w) { return w !== prev; });
    return weighted(list, function (w) { return 1 + 3 * uniq(w).filter(function (c) { return !charLevel(keys, c); }).length; }, rnd);
  }

  /* ── รถไฟ ── สถานีถัดไป = บทแรกที่ยังไม่ผ่านของภาษานั้น (เริ่มดูจากสายที่ค้างไว้) */
  function nextStation(progress, lang, trackId) {
    var list = C.TRACKS.filter(function (t) { return t.lang === lang; }), at = Math.max(0, list.findIndex(function (t) { return t.id === trackId; }));
    for (var k = 0; k < list.length; k++) { var t = list[(at + k) % list.length]; for (var i = 0; i < t.lessons.length; i++) if (!passed(progress, t.id, i)) return { track: t.id, i: i }; }
    return { track: list[at].id, i: 0 };
  }

  /* ── เหรียญ ── เก็บยอดที่ได้แยกตามเครื่อง (earn:<เครื่อง>) และของที่ซื้อ (own:<id>) ยอดคงเหลือคำนวณเสมอ สองเครื่องเล่นพร้อมกันจึงไม่ทับกัน */
  function tip(combo) { return 5 + Math.floor(Math.min(combo, 20) / 2); }
  function earn(town, device, n) { var o = Object.assign({}, town), k = 'earn:' + device; o[k] = (+o[k] || 0) + n; return o; }
  function balance(town) { var n = 0; Object.keys(town).forEach(function (k) { if (k.indexOf('earn:') === 0) n += +town[k] || 0; else if (k.indexOf('own:') === 0) n -= +(town[k] && town[k].price) || 0; }); return Math.max(0, n); }
  function owned(town) { return DECOR.filter(function (d) { return town['own:' + d.id]; }).map(function (d) { return d.id; }); }
  function buy(town, id, now) {
    var d = DECOR.find(function (x) { return x.id === id; });
    if (!d || town['own:' + id] || balance(town) < d.price) return null;
    var o = Object.assign({}, town); o['own:' + id] = { price: d.price, at: now }; return o;
  }

  return { DISHES: DISHES, DECOR: DECOR, START_DISHES: START_DISHES, level: level, passed: passed, seed: seed, record: record, plotLevel: plotLevel, lit: lit, townWord: townWord, dishes: dishes, order: order,
    nextStation: nextStation, tip: tip, earn: earn, balance: balance, owned: owned, buy: buy };
});
