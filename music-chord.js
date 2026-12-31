/* music-chord.js — ตรรกะของด่านกีตาร์และอูคูเลเล่ (music.html) ไม่แตะ DOM · กฎ: docs/rules/music.md
   ห้อง = 8 ช่อง (เขบ็ตหนึ่งชั้น, 4/4) · D ปาดลง U ปาดขึ้น . เว้น · "Am|" หน้าช่อง = เปลี่ยนเป็นคอร์ดนั้น (ทุกห้องต้องขึ้นต้นด้วยคอร์ด เพราะซ้อมทีละห้องได้)
   รูปคอร์ดเป็นรูปมาตรฐานของการตั้งสาย EADGBE และ GCEA (เทสต์คำนวณว่าเสียงตรงคอร์ด) · ลำดับคอร์ดของด่านฝึกเป็นแบบฝึกทั่วไป ไม่ได้มาจากเพลงใด
   ด่านเพลง: ทำนองจาก music-core.js (หมดลิขสิทธิ์) คอร์ดเรียบเรียงเองจากโน้ตในทำนอง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicChord = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var x = -1;
  /* open = เสียงสายเปล่า (MIDI) ซ้ายไปขวาตามที่เห็นบนจอ · ch = เฟรตที่กดต่อสาย (-1 = ไม่ดีด) */
  var KITS = {
    guitar: { open: [40, 45, 50, 55, 59, 64], ch: { C: [x, 3, 2, 0, 1, 0], G: [3, 2, 0, 0, 0, 3], Am: [x, 0, 2, 2, 1, 0], F: [1, 3, 3, 2, 1, 1], Em: [0, 2, 2, 0, 0, 0], D: [x, x, 0, 2, 3, 2], Dm: [x, x, 0, 2, 3, 1], G7: [3, 2, 0, 0, 0, 1] } },
    uke: { open: [67, 60, 64, 69], ch: { C: [0, 0, 0, 3], G: [0, 2, 3, 2], Am: [2, 0, 0, 0], F: [2, 0, 1, 0], Em: [0, 4, 3, 2], D: [2, 2, 2, 0], Dm: [2, 2, 1, 0], G7: [0, 2, 1, 2] } }
  };
  var DOWN = 'D . D . D . D .', HALF = 'D . . . D . . .', UPS = 'D . D U D . D U', ISLE = 'D . D U . U D U'; // ISLE = ลง ลง-ขึ้น (เว้น) ขึ้น-ลง-ขึ้น
  function bar(c, p) { return c + '|' + p; }
  function each(cs, p, n) { var o = []; cs.split(' ').forEach(function (c) { for (var i = 0; i < (n || 1); i++) o.push(bar(c, p)); }); return o; }
  function halves(s) { return s.split(' ').map(function (q) { var c = q.split('/'); return c[0] + '|D . . . ' + (c[1] ? c[1] + '|' : '') + 'D . . .'; }); }
  function mary(five) { return halves('C C G C C C ' + five + ' C'); }
  function ode(five) { return halves('C ' + five + ' C C/' + five + ' C ' + five + ' C ' + five + '/C'); }
  function star(five) { var a = 'C F/C F/C ' + five + '/C', b = 'C/F C/' + five; return halves(a + ' ' + b + ' ' + b + ' ' + a); }
  // id ห้ามเปลี่ยน (เป็นคีย์ของความคืบหน้าใน tanot:music:play) · tune = ด่านเปียโนที่เล่นทำนองคลอ
  var GUITAR = [
    { id: 'c01', th: 'ปาดลง', en: 'Down strums', bpm: 72, bars: each('Em', DOWN, 4) },
    { id: 'c02', th: 'เปลี่ยนคอร์ดแรก', en: 'First change', bpm: 72, bars: each('Em Am', DOWN, 2).concat(each('Em Am', DOWN)) },
    { id: 'c03', th: 'คอร์ด C', en: 'C chord', bpm: 76, bars: each('C Am C Am', DOWN) },
    { id: 'c04', th: 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb', bpm: 84, bars: mary('G'), tune: 's03', song: true },
    { id: 'c05', th: 'ปาดขึ้น', en: 'Up strums', bpm: 72, bars: each('G', UPS, 2).concat(each('C G', UPS)) },
    { id: 'c06', th: 'คอร์ด D', en: 'D chord', bpm: 76, bars: each('G D Em C', DOWN) },
    { id: 'c07', th: 'Ode to Joy', en: 'Ode to Joy', bpm: 92, bars: ode('G'), tune: 's05', song: true },
    { id: 'c08', th: 'คอร์ด F', en: 'F chord', bpm: 72, bars: each('C F G C', UPS) },
    { id: 'c09', th: 'เว้นแล้วขึ้น', en: 'Skip, then up', bpm: 80, bars: each('C Am F G', ISLE) },
    { id: 'c10', th: 'Twinkle Twinkle', en: 'Twinkle Twinkle', bpm: 88, bars: star('G'), tune: 's07', song: true }
  ];
  var UKE = [
    { id: 'u01', th: 'ปาดลง', en: 'Down strums', bpm: 76, bars: each('C', DOWN, 4) },
    { id: 'u02', th: 'เปลี่ยนคอร์ดแรก', en: 'First change', bpm: 76, bars: each('C Am', DOWN, 2) },
    { id: 'u03', th: 'คอร์ด F', en: 'F chord', bpm: 76, bars: each('C F Am F', DOWN) },
    { id: 'u04', th: 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb', bpm: 88, bars: mary('G7'), tune: 's03', song: true },
    { id: 'u05', th: 'ปาดขึ้น', en: 'Up strums', bpm: 76, bars: each('C Am F C', UPS) },
    { id: 'u06', th: 'สี่คอร์ด', en: 'Four chords', bpm: 80, bars: each('C Am F G7', DOWN) },
    { id: 'u07', th: 'Ode to Joy', en: 'Ode to Joy', bpm: 96, bars: ode('G7'), tune: 's05', song: true },
    { id: 'u08', th: 'คอร์ด G กับ Em', en: 'G and Em', bpm: 76, bars: each('G Em C G', UPS) },
    { id: 'u09', th: 'เว้นแล้วขึ้น', en: 'Skip, then up', bpm: 84, bars: each('C Am F G7', ISLE) },
    { id: 'u10', th: 'Twinkle Twinkle', en: 'Twinkle Twinkle', bpm: 92, bars: star('G7'), tune: 's07', song: true }
  ];
  /** → [{d: 'Am/d', c: 'Am', dir: 'd'|'u', t}] · d ใช้ตัดสินใน music-beat.js: ต้องตรงทั้งคอร์ดและทิศ */
  function parse(bars) {
    var out = [];
    bars.forEach(function (b, i) { var c = ''; b.split(' ').forEach(function (q, k) { var s = q.split('|'), m = s[s.length - 1]; if (s.length > 1) c = s[0]; if (m !== '.') out.push({ d: c + '/' + m.toLowerCase(), c: c, dir: m.toLowerCase(), t: i * 4 + k / 2 }); }); });
    return out;
  }
  function used(bars) { var o = []; parse(bars).forEach(function (e) { if (o.indexOf(e.c) < 0) o.push(e.c); }); return o; }
  /** เสียงของคอร์ดเรียงตามสาย (null = ไม่ดีด) */
  function notes(kit, c) { var k = KITS[kit]; return k.ch[c].map(function (f, i) { return f < 0 ? null : k.open[i] + f; }); }
  return { KITS: KITS, STAGES: { guitar: GUITAR, uke: UKE }, parse: parse, used: used, notes: notes };
});
