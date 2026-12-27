/* music-song.js — ตรรกะของหน้าแต่งเพลง (music.html#make) ไม่แตะ DOM · กฎ: docs/rules/music.md
   เพลง = {id, name, kind, bpm, at, notes: [[m, d]…]} · m = เลขโน้ต (เปียโน มาริมบา) หรือเสียงที่ (เครื่องไทย) · 0 = เว้น
   d เครื่องสากล = จังหวะ (.5 1 2) · เครื่องไทย = จำนวนช่อง (1 2 4) ตัวโน้ตอยู่ช่องสุดท้าย เช่น 4 = ---ด */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./music-thai.js'));
  else root.MusicSong = factory(root.MusicThai);
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var MAX = 400, WEST = { piano: [60, 84], marimba: [60, 84] }, KINDS = ['piano', 'marimba', 'ranat', 'khong', 'khim', 'jakhe', 'pong'];
  function thai(kind) { return !WEST[kind]; }
  function lens(kind) { return thai(kind) ? [1, 2, 4] : [.5, 1, 2]; }
  function fits(kind, m) { return thai(kind) ? H.has(kind, m) : m >= WEST[kind][0] && m <= WEST[kind][1]; }
  function blank(kind) { return { id: '', name: '', kind: kind, bpm: thai(kind) ? 120 : 90, at: 0, notes: [] }; }
  function good(s) { return !!s && typeof s.id === 'string' && KINDS.indexOf(s.kind) >= 0 && Array.isArray(s.notes); }
  /** สำเนาที่ใช้ได้แน่: โน้ตที่เครื่องนี้ไม่มีหรือความยาวผิดถูกข้าม */
  function open(s) {
    var b = blank(s.kind); b.id = s.id; b.name = String(s.name || ''); b.at = +s.at || 0; b.bpm = Math.max(40, Math.min(200, +s.bpm || b.bpm));
    b.notes = s.notes.filter(function (n) { return Array.isArray(n) && (n[0] === 0 || fits(s.kind, n[0])) && lens(s.kind).indexOf(n[1]) >= 0; }).slice(0, MAX); return b;
  }
  /** แตะเครื่อง: sel = ตัวที่เลือกอยู่ (−1 = ต่อท้าย) · เลือกอยู่ = เปลี่ยนเสียงตัวนั้น · คืน false ถ้าเต็ม */
  function put(s, sel, m, d) { if (sel >= 0 && s.notes[sel]) { s.notes[sel][0] = m; return true; } if (s.notes.length >= MAX) return false; s.notes.push([m, d]); return true; }
  /** ลบตัวที่เลือก หรือตัวท้าย · คืนตัวที่เลือกถัดไป */
  function del(s, sel) { if (sel < 0) { s.notes.pop(); return -1; } s.notes.splice(sel, 1); return Math.min(sel, s.notes.length - 1); }
  var STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  /** วางโน้ตบนกระดาษ: at = เวลาเริ่ม (ไทย = ช่องที่ตี) · สากลตัดตัวที่ยาวเกินห้องให้พอดีห้อง · s = ขั้นบนบรรทัด · x = '#' 'n' (คืนเสียงเดิมในห้องเดียวกัน) '' */
  function layout(s) {
    var at = 0, bar = -1, sharp = {};
    return s.notes.map(function (n) {
      var m = n[0], d = n[1], q;
      if (thai(s.kind)) { at += d; return { m: m, d: d, at: at - 1 }; }
      if (Math.floor(at / 4) !== bar) { bar = Math.floor(at / 4); sharp = {}; } d = Math.min(d, 4 - at % 4); q = { m: m, d: d, at: at, s: 0, x: '' }; at += d;
      if (m) { var p = m % 12, k = q.s = 7 * Math.floor((m - 60) / 12) + STEP[p] - 2; if (BLACK[p]) { if (!sharp[k]) q.x = '#'; sharp[k] = true; } else if (sharp[k]) { q.x = 'n'; sharp[k] = false; } }
      return q;
    });
  }
  /** วินาทีต่อหนึ่งหน่วย (สากล = จังหวะ · ไทย = ครึ่งจังหวะ) */
  function unit(s) { return (thai(s.kind) ? 30 : 60) / s.bpm; }
  /** → {ev: [{kind, id, t, end, vol, pan, i}], len} วินาที · pitch(m) = ความถี่ของเครื่องไทย · band = มีวงคลอ · i = ลำดับโน้ต (วงคลอไม่มี) */
  function score(s, pitch, band) {
    var u = unit(s), t = thai(s.kind), notes = layout(s), ev = [], last = notes[notes.length - 1], total = last ? Math.ceil((last.at + (t ? 1 : last.d)) / 4) * 4 : 0, k;
    notes.forEach(function (n, i) { ev.push({ kind: s.kind, id: n.m ? pitch(n.m) : 0, m: n.m, t: n.at * u, end: s.kind === 'piano' ? (n.at + n.d * .95) * u : s.kind === 'jakhe' && notes[i + 1] ? notes[i + 1].at * u : 0, vol: .9, pan: 0, i: i }); });
    if (band) for (k = 0; k < total; k++) (t ? H.band({}, k, 99) : [k % 2 ? 'snare' : 'kick', 'hihat']).forEach(function (d) { ev.push({ kind: 'drum', id: d, t: k * u, end: 0, vol: t ? .42 : d === 'kick' ? .5 : .32, pan: 0, i: -1 }); });
    return { ev: ev, len: total * u };
  }
  /** Float32 โมโน → ไฟล์ WAV 16 บิต */
  function wav(data, rate) {
    var n = data.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), str = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) { var x = Math.max(-1, Math.min(1, data[i])); v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true); } return b;
  }
  /** เขียนเพลงลงรายการเดิม: แทนที่ตัวที่ id ตรงกัน ไม่แตะรายการอื่น (รวมตัวที่อ่านไม่ออก) */
  function save(list, s) { var o = (Array.isArray(list) ? list : []).slice(), i = o.findIndex(function (q) { return q && q.id === s.id; }), one = { id: s.id, name: s.name, kind: s.kind, bpm: s.bpm, at: s.at, notes: s.notes }; if (i < 0) o.push(one); else o[i] = one; return o; }
  return { MAX: MAX, KINDS: KINDS, thai: thai, lens: lens, fits: fits, blank: blank, good: good, open: open, put: put, del: del, layout: layout, unit: unit, score: score, wav: wav, save: save };
});
