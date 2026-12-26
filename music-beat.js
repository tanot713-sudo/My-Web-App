/* music-beat.js — ตรรกะของด่านกลองชุด (music.html) ไม่แตะ DOM · กฎ: docs/rules/music.md
   ห้อง = 8 ช่อง (เขบ็ตหนึ่งชั้น, 4/4) · K กระเดื่อง S สแนร์ H ไฮแฮต 1 ทอมเล็ก 2 ทอมกลาง F ฟลอร์ทอม C แครช R ไรด์ · ตัวติดกัน = ตีพร้อมกัน · . = เว้น
   แบบจังหวะเป็นแบบฝึกพื้นฐานทั่วไป ไม่ได้มาจากเพลงใด */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicBeat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DRUM = { K: 'kick', S: 'snare', H: 'hihat', 1: 'tom1', 2: 'tom2', F: 'floor', C: 'crash', R: 'ride', i: 'ching', a: 'chap', T: 'ting', M: 'thum', J: 'jo', Y: 'ja' }; // ตัวหลัง = จังหวะไทย (music-thai.js)
  var STEP = { kick: 1, floor: 3, snare: 5, tom2: 6, tom1: 7, ride: 8, hihat: 9, crash: 10, ching: 0, chap: 0, jo: 0, ja: 0, ting: 0, thum: 0 }; // ขั้นบนบรรทัด: 0 = เส้นล่างสุด
  var LEAD = 4, WIN = .12, SHARP = .045, SLOW = .75; // นับเข้า 4 จังหวะ · รับ ±120 ms · "ตรง" ±45 ms · เล่นตามช้าลงเหลือ 75%
  var ROCK = 'HK H HS H HK H HS H', PUSH = 'HK H HS H HK HK HS H', FILL = '1 1 2 2 F F S S', RIDE = 'RK R RS R RK RK RS R';
  function rep(b, n) { var o = []; while (n--) o.push(b); return o; }
  // id ห้ามเปลี่ยน (เป็นคีย์ของความคืบหน้าใน tanot:music:play)
  var STAGES = [
    { id: 'd01', th: 'กระเดื่อง', en: 'Kick', bpm: 72, bars: rep('K . K . K . K .', 4) },
    { id: 'd02', th: 'กระเดื่องกับสแนร์', en: 'Kick and snare', bpm: 76, bars: rep('K . S . K . S .', 4) },
    { id: 'd03', th: 'ไฮแฮต', en: 'Hi-hat', bpm: 80, bars: rep('H . H . H . H .', 2).concat(rep('H H H H H H H H', 2)) },
    { id: 'd04', th: 'มือพร้อมเท้า', en: 'Hand and foot', bpm: 76, bars: rep('HK . H . HK . H .', 2).concat(rep('HK H H H HK H H H', 2)) },
    { id: 'd05', th: 'ร็อก', en: 'Rock', bpm: 80, bars: rep('HK . HS . HK . HS .', 2).concat(rep(ROCK, 2)), song: true },
    { id: 'd06', th: 'กระเดื่องซ้อน', en: 'Double kick', bpm: 80, bars: rep(PUSH, 4) },
    { id: 'd07', th: 'ดิสโก้', en: 'Disco', bpm: 96, bars: rep('K H KS H K H KS H', 4), song: true },
    { id: 'd08', th: 'ส่งกลอง', en: 'Fill', bpm: 80, bars: [ROCK, FILL, 'CK H HS H HK H HS H', FILL] },
    { id: 'd09', th: 'ไรด์', en: 'Ride', bpm: 88, bars: rep(RIDE, 4) },
    { id: 'd10', th: 'รวมทุกจังหวะ', en: 'All together', bpm: 92, bars: [ROCK, PUSH, ROCK, FILL, 'CK R RS R RK RK RS R', RIDE, RIDE, FILL], song: true }
  ];
  /** → [{d, t}] t = จังหวะที่ (0 = จังหวะแรกหลังนับเข้า) */
  function parse(bars) {
    var out = [];
    bars.forEach(function (b, i) { b.split(' ').forEach(function (c, k) { if (c !== '.') c.split('').forEach(function (x) { out.push({ d: DRUM[x], t: i * 4 + k / 2 }); }); }); });
    return out;
  }
  function used(bars) { var on = {}; parse(bars).forEach(function (e) { on[e.d] = 1; }); return Object.keys(STEP).filter(function (d) { return on[d]; }); }
  /** list = เหตุการณ์ที่แปลงมาแล้ว (คอร์ด: music-chord.js) · รอบเล่น: got[i] = null รอ · 'ok' · 'miss' */
  function run(bars, bpm, list) { var ev = list || parse(bars); return { bars: bars, ev: ev, spb: 60 / bpm, got: ev.map(function () { return null; }), off: [], extra: 0 }; }
  /** ตีกลอง d ที่วินาที sec ของเพลง · คืน {i, off} หรือ null (ตีเกิน/นอกช่วง) */
  function hit(r, d, sec) {
    var best = -1, off = 0;
    r.ev.forEach(function (e, i) { var q = sec - e.t * r.spb; if (e.d === d && r.got[i] === null && Math.abs(q) <= WIN && (best < 0 || Math.abs(q) < Math.abs(off))) { best = i; off = q; } });
    if (best < 0) { if (sec > -WIN) r.extra++; return null; }
    r.got[best] = 'ok'; r.off.push(off); return { i: best, off: off };
  }
  /** โน้ตที่เลยเวลาแล้วยังไม่ได้ตี = พลาด */
  function sweep(r, sec) { var n = 0; r.ev.forEach(function (e, i) { if (r.got[i] === null && sec - e.t * r.spb > WIN) { r.got[i] = 'miss'; n++; } }); return n; }
  function feel(off) { return Math.abs(off) <= SHARP ? 'sharp' : off < 0 ? 'early' : 'late'; }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; }
  /** ตีเกินหักจากที่ตีถูก กันรัวมั่ว · lean = นิสัยเร็ว/ช้าทั้งรอบ */
  function score(r) {
    var ok = r.got.filter(function (g) { return g === 'ok'; }).length, total = r.ev.length, good = Math.max(0, ok - r.extra), m = median(r.off);
    return { good: good, total: total, pass: total > 0 && good / total >= .8, lean: Math.abs(m) < .025 ? '' : m < 0 ? 'early' : 'late' };
  }
  function missedBars(r) { return r.bars.filter(function (b, i) { return r.ev.some(function (e, k) { return r.got[k] !== 'ok' && Math.floor(e.t / 4) === i; }); }); }
  /** วัดเสียงช้าจากการแตะตามเสียง: เวลาแตะ (วินาที) เทียบเสียงที่เริ่ม from ทุก gap วินาที · แตะน้อย/ไม่นิ่ง = null */
  function lag(taps, from, gap) {
    var o = taps.map(function (t) { var q = (t - from) % gap; if (q < 0) q += gap; return q > gap - .15 ? q - gap : q; }), m = median(o);
    if (o.length < 6 || median(o.map(function (q) { return Math.abs(q - m); })) > .04) return null;
    return Math.max(0, Math.round(m * 1000) / 1000);
  }
  return { DRUM: DRUM, STEP: STEP, LEAD: LEAD, WIN: WIN, SHARP: SHARP, SLOW: SLOW, STAGES: STAGES, parse: parse, used: used, run: run, hit: hit, sweep: sweep, feel: feel, score: score, missedBars: missedBars, lag: lag };
});
