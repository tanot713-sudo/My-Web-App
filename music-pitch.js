/* music-pitch.js — ฟังระดับเสียงจากไมค์ของ music.html ไม่แตะ DOM/ไมค์: หาความถี่ เทียบกับโน้ต จับจังหวะที่เริ่มโน้ตใหม่ · กฎ: docs/rules/music.md
   detect = normalized square difference (McLeod & Wyvill 2005 "A Smarter Way to Find Pitch"): ยอดแรกที่สูงเกิน 88% ของยอดสูงสุด = คาบของเสียง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicPitch = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LOW = 38, HIGH = 1700, QUIET = .008, CLEAR = .86;
  /** คลื่นเสียง d ที่อัตรา sr → {hz, vol} · hz = 0 คือเงียบหรือไม่เป็นโน้ต */
  function detect(d, sr) {
    var n = d.length, half = n >> 1, e = 0, i, k; for (i = 0; i < n; i++) e += d[i] * d[i];
    var vol = Math.sqrt(e / n); if (vol < QUIET) return { hz: 0, vol: vol };
    var hi = Math.min(half, Math.ceil(sr / LOW)), lo = Math.max(2, Math.floor(sr / HIGH)), q = new Float32Array(hi + 2), W = n - hi - 2, m0 = 0, mk = 0;
    for (i = 0; i < W; i++) m0 += d[i] * d[i]; mk = m0; q[0] = 1;
    for (k = 1; k < hi + 2; k++) { mk += d[W + k - 1] * d[W + k - 1] - d[k - 1] * d[k - 1]; var s = 0; for (i = 0; i < W; i++) s += d[i] * d[i + k]; q[k] = 2 * s / (m0 + mk || 1); }
    var top = 0, peaks = []; k = 1; while (k < hi && q[k] > 0) k++; // ข้ามยอดที่ 0
    while (k <= hi) { while (k <= hi && q[k] <= 0) k++; var b = -1; while (k <= hi && q[k] > 0) { if (k >= lo && q[k] >= q[k - 1] && q[k] >= q[k + 1] && (b < 0 || q[k] > q[b])) b = k; k++; } if (b > 0) { peaks.push(b); top = Math.max(top, q[b]); } }
    if (top < CLEAR) return { hz: 0, vol: vol };
    for (i = 0; i < peaks.length; i++) { b = peaks[i]; if (q[b] >= top * .88) { var y0 = q[b - 1], y1 = q[b], y2 = q[b + 1], c = y0 - 2 * y1 + y2; return { hz: sr / (b + (c ? .5 * (y0 - y2) / c : 0)), vol: vol }; } }
    return { hz: 0, vol: vol };
  }
  function midi(hz) { return 69 + 12 * Math.log2(hz / 440); }
  /** เสียง hz ใกล้ตัวไหนใน list ([เลขโน้ต]) ที่สุด → {i, cents} · any = ไม่สนช่วงคู่แปด (เครื่องจริงสูงหรือต่ำกว่าในเกมได้) */
  function near(hz, list, any) {
    var p = midi(hz), best = { i: -1, cents: 1e9 }; list.forEach(function (m, i) { var c = (p - m) * 100; if (any) c = ((c + 600) % 1200 + 1200) % 1200 - 600; if (Math.abs(c) < Math.abs(best.cents)) best = { i: i, cents: c }; }); return best;
  }
  /** ตัวจับโน้ต: feed({hz, vol, t}, list, want) → ตำแหน่งใน list เมื่อเริ่มโน้ตใหม่ (−1 = ยังไม่มี)
      เสียงนิ่งสองภาพติดกัน = ตัวที่รออยู่ (want) · ห้าภาพ = ตัวอื่น กันเสียงแทรกนับเป็นผิด · ตัวเดิมซ้ำต้องมีหัวเสียงใหม่ (เงียบลงแล้วดังขึ้น) */
  function ear() {
    var run = -1, n = 0, last = null, low = 1, off = 0, at = -1e9;
    return function (f, list, want) {
      if (!f.hz) { n = 0; run = -1; if (f.vol < QUIET && ++off > 1) { last = null; low = 1; } else low = Math.min(low, f.vol); return -1; }
      off = 0; if (f.t - at < 160) low = f.vol; /* หัวเสียงยังดังขึ้นไม่สุด */ else if (f.vol > low * 1.7 && f.vol > QUIET * 2) { last = null; low = f.vol; } low = Math.min(low, f.vol);
      var q = near(f.hz, list, true), i = Math.abs(q.cents) <= 45 ? q.i : -1; if (i >= 0 && want >= 0 && Math.abs(near(f.hz, [list[want]], true).cents) <= 45) i = want;
      if (i < 0) { n = 0; run = -1; return -1; } if (i !== run) { run = i; n = 0; } n++;
      if (n < (i === want ? 2 : 5) || (last !== null && Math.abs(near(f.hz, [last], true).cents) <= 45)) return -1; last = list[i]; /* จำเป็นเสียง ไม่ใช่ลำดับ: list เปลี่ยนเมื่อโน้ตที่รอเปลี่ยน */ at = f.t; low = f.vol; return i;
    };
  }
  return { detect: detect, near: near, midi: midi, ear: ear, QUIET: QUIET };
});
