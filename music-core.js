/* music-core.js — ตรรกะของเกมเปียโน (music.html) ไม่แตะ DOM · กฎ: docs/rules/music.md
   โน้ต: c d e f g a b C (โดกลาง–โดสูง) ตามด้วยจำนวนจังหวะ เช่น e2 = มี 2 จังหวะ · ทุกเพลงเป็น 4/4
   ทำนอง: Mary Had a Little Lamb (Lowell Mason 1831) · Ode to Joy (Beethoven 1824) · Twinkle (Ah ! vous dirai-je, maman ค.ศ. 1761) หมดลิขสิทธิ์แล้วทั้งหมด
   สองมือ: r = มือขวา · l = มือซ้าย (ต่ำกว่ามือขวาหนึ่งช่วงคู่แปด c–b = 48–59 กุญแจฟา) · - = หยุด · แนวมือซ้ายเรียบเรียงเอง
   มาริมบา: เพิ่ม D E F G (เสียงสูง) และ # b (เช่น f# = ฟาชาร์ป bb = ทีแฟลต) · Au clair de la lune (เพลงพื้นบ้านฝรั่งเศส ศตวรรษที่ 18) · Frère Jacques (เพลงพื้นบ้านฝรั่งเศส ศตวรรษที่ 18) · Jingle Bells (James Lord Pierpont 1857) หมดลิขสิทธิ์แล้ว
   ไวโอลิน: สาย ซ เร ลา มี (55 62 69 76) เพลงเดิมย้ายไปคีย์เร/ซอลให้อยู่ในตำแหน่งนิ้วแรก · โน้ตตั้งแต่ 2 จังหวะต้องสีค้าง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PITCH = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72, D: 74, E: 76, F: 77, G: 79 };
  var STEP = { c: -2, d: -1, e: 0, f: 1, g: 2, a: 3, b: 4, C: 5, D: 6, E: 7, F: 8, G: 9 }; // ขั้นบนบรรทัด: 0 = เส้นล่างสุด (มี)
  var ORDER = ['c', 'd', 'e', 'f', 'g', 'a', 'b', 'C'];
  var PASS = 0.8, WARM_LEN = 8, QUICK_SEC = 60, XP_STAGE = 20, XP_QUICK = 10;
  var MARY = 'e d c d e e e2 d d d2 e g g2 e d c d e e e e d d e d c4';
  var ODE = 'e e f g g f e d c c d e e1.5 d.5 d2 e e f g g f e d c c d e d1.5 c.5 c2';
  var STAR = 'c c g g a a g2 f f e e d d c2 g g f f e e d2 g g f f e e d2 c c g g a a g2 f f e e d d c2';
  // id ห้ามเปลี่ยน (เป็นคีย์ของความคืบหน้า) · song = โน้ตตัวใหญ่ในหน้าแรก
  var STAGES = [
    { id: 's01', th: 'โด เร', en: 'Do and Re', tune: 'c c d d c d c2 d d c c d d c2' },
    { id: 's02', th: 'เพิ่มมี', en: 'Add Mi', tune: 'c d e e d d c2 e d c d e e e2' },
    { id: 's03', th: 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb', tune: MARY, song: true },
    { id: 's04', th: 'เพิ่มฟา', en: 'Add Fa', tune: 'e f g2 g f e2 f f e e d d c2' },
    { id: 's05', th: 'Ode to Joy', en: 'Ode to Joy', tune: ODE, song: true },
    { id: 's06', th: 'เพิ่มลา', en: 'Add La', tune: 'g a g2 g a g2 a g f e d d c2' },
    { id: 's07', th: 'Twinkle Twinkle', en: 'Twinkle Twinkle', tune: STAR, song: true },
    { id: 's08', th: 'ไล่เสียงถึงโดสูง', en: 'Up to high Do', tune: 'c d e f g a b C C b a g f e d c' },
    { id: 's09', th: 'กระโดดข้ามโน้ต', en: 'Leaps', tune: 'c e g C g e c2 d f a C a f d2' },
    { id: 's10', th: 'สามเพลงต่อกัน', en: 'Three songs in a row', tune: MARY + ' ' + ODE + ' ' + STAR, song: true }
  ];
  /* เปียโนสองมือ: มือขวา c–a มือซ้าย c–g (13 คีย์ขาว พอดีจอมือถือ) */
  var TWO = [
    { id: 'h01', th: 'มือซ้าย โด เร มี', en: 'Left hand: Do Re Mi', r: '-4 -4 -4 -4', l: 'c c d d c d c2 d d e e d d c2' },
    { id: 'h02', th: 'มือซ้ายถึงซอล', en: 'Left hand up to Sol', r: '-4 -4 -4 -4', l: 'c d e f g2 g2 g f e d c4' },
    { id: 'h03', th: 'สลับมือ', en: 'Taking turns', r: 'c d e2 -4 e d c2 -4', l: '-4 c d e2 -4 e d c2' },
    { id: 'h04', th: 'สองมือพร้อมกัน', en: 'Hands together', r: 'c d e d c2 e2 d e f e d2 c2', l: 'c d e d c2 e2 d e f e d2 c2' },
    { id: 'h05', th: 'มือซ้ายกดค้าง', en: 'Left hand holds', r: 'c d e f g2 e2 f e d c d2 c2', l: 'c4 c4 g4 g2 c2' },
    { id: 'h06', th: 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb', r: MARY, l: 'c4 c4 g4 c4 c4 c4 g4 c4', song: true },
    { id: 'h07', th: 'สวนทางกัน', en: 'Opposite ways', r: 'c d e f g2 g2 g f e d c4', l: 'g f e d c2 c2 c d e f c4' },
    { id: 'h08', th: 'Ode to Joy', en: 'Ode to Joy', r: ODE, l: 'c4 g4 c4 c2 g2 c4 g4 c4 g2 c2', song: true },
    { id: 'h09', th: 'มือซ้ายเดิน', en: 'Moving left hand', r: 'e2 g2 f2 d2 e2 g2 d2 c2', l: 'c g e g d g f g c g e g f g e c' },
    { id: 'h10', th: 'Twinkle Twinkle', en: 'Twinkle Twinkle', r: STAR, l: 'c4 f2 c2 f2 c2 g2 c2 c2 f2 c2 g2 c2 f2 c2 g2 c4 f2 c2 f2 c2 g2 c2', song: true }
  ];
  var MOON = 'C C C D E2 D2 C E D D C4', BELL = 'E E E2 E E E2 E G C1.5 D.5 E4 F F F1.5 F.5 F E E E.5 E.5 ';
  var MARIMBA = [
    { id: 'm01', th: 'เร มี เสียงสูง', en: 'High Re and Mi', tune: 'C C D D C D C2 D D E E D D C2' },
    { id: 'm02', th: 'ฟา ซอล เสียงสูง', en: 'High Fa and Sol', tune: 'C D E F G2 G2 G F E D C4' },
    { id: 'm03', th: 'Au clair de la lune', en: 'Au clair de la lune', tune: MOON + ' ' + MOON + ' D D D D a2 a2 D C b a g4 ' + MOON, song: true },
    { id: 'm04', th: 'กระโดดคู่แปด', en: 'Octave leaps', tune: 'c C c C d D e E f F g G g2 C2' },
    { id: 'm05', th: 'ฟาชาร์ป', en: 'Fa sharp', tune: 'd e f# g a2 f#2 g f# e f# d4' },
    { id: 'm06', th: 'Ode to Joy คีย์เร', en: 'Ode to Joy in D', tune: 'f# f# g a a g f# e d d e f# f#1.5 e.5 e2 f# f# g a a g f# e d d e f# e1.5 d.5 d2', song: true },
    { id: 'm07', th: 'ทีแฟลต', en: 'Ti flat', tune: 'f g a bb C2 a2 bb a g a f4' },
    { id: 'm08', th: 'Frère Jacques', en: 'Frère Jacques', tune: 'f g a f f g a f a bb C2 a bb C2 C.5 D.5 C.5 bb.5 a f C.5 D.5 C.5 bb.5 a f f c f2 f c f2', song: true },
    { id: 'm09', th: 'เขบ็ต', en: 'Eighth notes', tune: 'c.5 d.5 e.5 f.5 g2 g.5 a.5 b.5 C.5 D2 E.5 D.5 C.5 b.5 C2 g.5 f.5 e.5 d.5 c2' },
    { id: 'm10', th: 'Jingle Bells', en: 'Jingle Bells', tune: BELL + 'E D D E D2 G2 ' + BELL + 'G G F D C4', song: true }
  ];
  var STAR_D = 'd d a a b b a2 g g f# f# e e d2 a a g g f# f# e2 a a g g f# f# e2 d d a a b b a2 g g f# f# e e d2', BELL_G = 'b b b2 b b b2 b D g1.5 a.5 b4 C C C1.5 C.5 C b b b.5 b.5 ';
  var VIOLIN = [
    { id: 'v01', th: 'สายเร กับสายลา', en: 'Open D and A', tune: 'd2 d2 a2 a2 d d a a d2 a2' },
    { id: 'v02', th: 'เร มี ฟาชาร์ป', en: 'Re Mi Fa sharp', tune: 'd e f#2 f# e d2 d e f# e d4' },
    { id: 'v03', th: 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb', tune: 'f# e d e f# f# f#2 e e e2 f# a a2 f# e d e f# f# f# f# e e f# e d4', song: true },
    { id: 'v04', th: 'ถึงสายลา', en: 'Up to the A string', tune: 'd e f# g a2 a2 a g f# e d4' },
    { id: 'v05', th: 'Ode to Joy', en: 'Ode to Joy', tune: MARIMBA[5].tune, song: true },
    { id: 'v06', th: 'ที โดชาร์ป เร', en: 'Ti Do sharp Re', tune: 'a b C#2 D2 C#2 a b C# D D C# b a' },
    { id: 'v07', th: 'Twinkle Twinkle', en: 'Twinkle Twinkle', tune: STAR_D, song: true },
    { id: 'v08', th: 'โดธรรมดา นิ้วกลางชิด', en: 'Do natural, close second finger', tune: 'g a b C D2 D2 D C b a g4' },
    { id: 'v09', th: 'Frère Jacques', en: 'Frère Jacques', tune: 'g a b g g a b g b C D2 b C D2 D.5 E.5 D.5 C.5 b g D.5 E.5 D.5 C.5 b g g d g2 g d g2', song: true },
    { id: 'v10', th: 'Jingle Bells', en: 'Jingle Bells', tune: BELL_G + 'b a a b a2 D2 ' + BELL_G + 'D D C a g4', song: true }
  ];
  /** โน้ตหนึ่งตัว {p, d} · มี # b = x และ m (เลขโน้ต) ด้วย */
  function parse(tune) { return tune.split(' ').map(function (q) { var k = /^(.)([#b]?)([\d.]*)$/.exec(q), n = { p: k[1], d: +k[3] || 1 }; if (k[2]) { n.x = k[2]; n.m = PITCH[n.p] + (n.x === '#' ? 1 : -1); } return n; }); }
  /** สองมือ → [{at, d, m, low, R, L}] หนึ่งตัวต่อจังหวะที่มีการกด · m = มือขวา low = มือซ้ายที่กดพร้อมกัน (มือเดียว = m) · R/L = {p, d, m} (m = 0 คือหยุด) */
  function duet(s) {
    var on = {}; [['R', s.r, 0], ['L', s.l, 12]].forEach(function (h) { var at = 0; parse(h[1]).forEach(function (n) { (on[at] = on[at] || {})[h[0]] = { p: n.p, d: n.d, m: n.p === '-' ? 0 : PITCH[n.p] - h[2] }; at += n.d; }); on.end = at; });
    var ts = Object.keys(on).filter(function (k) { return k !== 'end'; }).map(Number).sort(function (a, b) { return a - b; });
    return ts.map(function (t, i) { var e = on[t], r = e.R && e.R.m, l = e.L && e.L.m; e.at = t; e.d = (i + 1 < ts.length ? ts[i + 1] : on.end) - t; e.m = r || l; if (r && l) e.low = l; return e; });
  }
  /** แบ่งเป็นห้อง 4 จังหวะ → [{from, to}] (to ไม่รวม) */
  function bars(notes) {
    var out = [], from = 0, beat = 0;
    notes.forEach(function (n, i) { beat += n.d; if (beat >= 4 - 1e-9) { out.push({ from: from, to: i + 1 }); from = i + 1; beat = 0; } });
    if (from < notes.length) out.push({ from: from, to: notes.length });
    return out;
  }
  /** ห้องที่มีโน้ตพลาด เป็นชุดโน้ตพร้อมซ้อม */
  function missedBars(notes, bad) {
    return bars(notes).filter(function (b) { return bad.some(function (i) { return i >= b.from && i < b.to; }); }).map(function (b) { return notes.slice(b.from, b.to); });
  }
  /** รอบเล่นหนึ่งรอบ: กดผิด = ไม่เลื่อน · โน้ตที่กดผิดก่อนถูก = พลาด (คิดคะแนนจากการกดครั้งแรก) */
  function run(notes) { return { notes: notes, cur: 0, miss: 0, bad: [] }; }
  function press(r, midi) {
    var n = r.notes[r.cur]; if (!n) return 'over';
    if ((n.m || PITCH[n.p]) !== midi) { r.miss++; if (r.bad.indexOf(r.cur) < 0) r.bad.push(r.cur); return 'wrong'; }
    r.cur++; r.miss = 0; return r.cur === r.notes.length ? 'done' : 'ok';
  }
  function score(r) { var t = r.notes.length, g = t - r.bad.length; return { good: g, total: t, pass: t > 0 && g / t >= PASS }; }

  /* ── ความคืบหน้า (tanot:music:play) ── */
  var obj = function (v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  var num = function (v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; };
  /* list = ชุดด่าน (ไม่ส่ง = เปียโน · กลอง = MusicBeat.STAGES) */
  function passed(play, i, list) { var r = obj(play)[(list || STAGES)[i].id]; return !!(r && r.pass === true); }
  function unlocked(play, i, list) { return i === 0 || passed(play, i, list) || passed(play, i - 1, list); }
  function passedCount(play) { return STAGES.filter(function (s, i) { return passed(play, i); }).length; }
  function nextStage(play, list) { list = list || STAGES; for (var i = 0; i < list.length; i++) if (!passed(play, i, list)) return i; return list.length - 1; }
  /** เก็บผลที่ดีที่สุด · คืน {play, first} */
  function saveStage(play, i, sc, now, list) {
    play = Object.assign({}, obj(play)); var id = (list || STAGES)[i].id, old = obj(play[id]), first = sc.pass && old.pass !== true;
    var better = !old.total || sc.good / sc.total >= num(old.good) / old.total;
    if (better || first) play[id] = { good: better ? sc.good : old.good, total: better ? sc.total : old.total, pass: old.pass === true || sc.pass, at: now };
    return { play: play, first: first };
  }
  function saveQuick(play, n, day, now) {
    play = Object.assign({}, obj(play)); var old = obj(play.quick), first = n > 0 && old.day !== day, best = num(old.n);
    play.quick = { n: Math.max(best, n), day: n > 0 ? day : old.day || '', at: now };
    return { play: play, first: first, record: n > best, best: Math.max(best, n) };
  }

  /* ── ฝึกหู: ฟังวลีสั้นแล้วเล่นตาม 10 รอบ โน้ตแรกบอกให้ ── */
  var EAR = [2, 2, 2, 3, 3, 3, 3, 4, 4, 4];
  /** วลีจาก pool (เรียงต่ำไปสูง): รอบแรกๆ ใช้ 3 เสียงแรก ต่อไปครบ · ไม่ซ้ำตัวติดกัน ห่างไม่เกิน 3 ขั้น · first = ขึ้นต้นด้วยตัวนี้เสมอ (คอร์ดหลัก) */
  function phrase(pool, i, rnd, first) {
    var n = i < 3 ? Math.min(3, pool.length) : pool.length, at = first === undefined ? Math.floor(rnd() * n) : first, out = [pool[at]];
    while (out.length < EAR[i]) { var o = []; for (var k = 0; k < n; k++) if (k !== at && Math.abs(k - at) <= 3) o.push(k); at = o[Math.floor(rnd() * o.length)]; out.push(pool[at]); }
    return out;
  }
  function saveEar(play, n, day, now) { var q = saveQuick({ quick: obj(play).ear }, n, day, now); return { play: Object.assign({}, obj(play), { ear: q.play.quick }), first: q.first, record: q.record, best: q.best }; }

  /* ── ความจำรายโน้ต (tanot:music:notes) {c:{hit,miss,at}} ── */
  function addNote(stats, p, ok, now) {
    stats = Object.assign({}, obj(stats)); var o = obj(stats[p]);
    stats[p] = { hit: num(o.hit) + (ok ? 1 : 0), miss: num(o.miss) + (ok ? 0 : 1), at: now }; return stats;
  }
  /** โน้ตที่เรียนแล้ว = โน้ตในด่านที่ผ่าน (อย่างน้อย โด เร) */
  function learned(play) {
    var on = { c: 1, d: 1 }; STAGES.forEach(function (s, i) { if (passed(play, i)) parse(s.tune).forEach(function (n) { on[n.p] = 1; }); });
    return ORDER.filter(function (p) { return on[p]; });
  }
  /** น้ำหนักสุ่ม: ยิ่งพลาดบ่อยยิ่งออกบ่อย (1–5 เท่า) */
  function weight(o) { o = obj(o); var h = num(o.hit), m = num(o.miss); return 1 + 4 * (h + m ? m / (h + m + 2) : 0); }
  function pick(pool, stats, last, rnd) {
    var list = pool.length > 1 ? pool.filter(function (p) { return p !== last; }) : pool, w = list.map(function (p) { return weight(obj(stats)[p]); }), sum = w.reduce(function (a, b) { return a + b; }, 0), x = rnd() * sum;
    for (var i = 0; i < list.length; i++) { x -= w[i]; if (x < 0) return list[i]; }
    return list[list.length - 1];
  }
  /** โน้ตที่ควรวอร์มก่อนเข้าด่าน: พลาด ≥ 2 ครั้งและเกิน 1 ใน 6 */
  function weak(play, stats) { stats = obj(stats); return learned(play).filter(function (p) { var o = obj(stats[p]), m = num(o.miss); return m >= 2 && m / (num(o.hit) + m) > 1 / 6; }); }
  /** วอร์มอัป 8 โน้ต: สลับโน้ตที่อ่อนกับโน้ตที่เรียนแล้ว · ไม่มีโน้ตอ่อน = ไม่ต้องวอร์ม */
  function warmup(play, stats, rnd) {
    var w = weak(play, stats), all = learned(play), out = [], last = ''; if (!w.length) return [];
    for (var i = 0; i < WARM_LEN; i++) { last = pick(i % 2 && all.length > 1 ? all : w, stats, last, rnd); out.push({ p: last, d: 1 }); }
    return out;
  }
  return { PITCH: PITCH, STEP: STEP, ORDER: ORDER, PASS: PASS, QUICK_SEC: QUICK_SEC, XP_STAGE: XP_STAGE, XP_QUICK: XP_QUICK, STAGES: STAGES, TWO: TWO, MARIMBA: MARIMBA, VIOLIN: VIOLIN,
    parse: parse, duet: duet, bars: bars, missedBars: missedBars, run: run, press: press, score: score, passed: passed, unlocked: unlocked, passedCount: passedCount, nextStage: nextStage,
    saveStage: saveStage, saveQuick: saveQuick, EAR: EAR, phrase: phrase, saveEar: saveEar, addNote: addNote, learned: learned, weight: weight, pick: pick, weak: weak, warmup: warmup };
});
