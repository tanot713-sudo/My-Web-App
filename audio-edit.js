/* ══════════════════════════════════════════════════════════════════
   audio-edit.js — แต่งเสียงพูด: ลดเสียงรบกวน ตัดหัวท้าย ตัดช่วงเงียบ (UMD, self.TanotAudioEdit, ไม่มี DOM — require() ได้ใน test)
   ใช้ใน audio-edit-worker.js (คำนวณ) และ rec-page.js (ย้ายเวลาของข้อความ/จุดปักด้วย remap)

   • denoise: หาสเปกตรัมของเสียงรบกวนจากเฟรมที่เบาที่สุด 10% แล้วกดทุกความถี่ที่ใกล้ระดับนั้นลง (ไม่เกิน −18 dB ไม่ตัดเหลือศูนย์ เสียงจึงไม่กระตุก)
     ไม่มีช่วงที่เบากว่าเสียงพูดชัดเจน (< 10 dB — เช่นเพลงต่อเนื่อง) = แยกไม่ออก ไม่แตะ คืน false
   • ช่วงเงียบ: เกณฑ์ปรับตามไฟล์ (ระหว่างระดับพื้นกับระดับเสียงพูด) · เงียบ ≥ 1 วิ เหลือไว้ข้างละ 0.2 วิ กันกินหางเสียง
   • keep = [[a, b], …] ช่วงที่เก็บไว้ (วินาทีของไฟล์เดิม)
   ══════════════════════════════════════════════════════════════════ */
(function (g, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (g) g.TanotAudioEdit = api;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null), function () {
  'use strict';
  var FRAME = 0.02, MIN_SILENCE = 1, PAD = 0.2, FADE = 0.008;
  var FLOOR = 0.125, OVER = 2.5, RELEASE = 0.6, MIN_SPREAD_DB = 10;

  /* FFT ขนาด n (กำลังสอง) ใน-place */
  function fft(n) {
    var cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint16Array(n), bits = Math.log2(n);
    for (var i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    for (i = 0; i < n; i++) { var r = 0; for (var b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; }
    return function (re, im) {
      var i, t;
      for (i = 0; i < n; i++) { var j = rev[i]; if (j > i) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (var size = 2; size <= n; size *= 2) {
        var half = size / 2, step = n / size;
        for (i = 0; i < n; i += size) for (var k = 0, w = 0; k < half; k++, w += step) {
          var a = i + k, c = a + half, xr = re[c] * cos[w] + im[c] * sin[w], xi = im[c] * cos[w] - re[c] * sin[w];
          re[c] = re[a] - xr; im[c] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    };
  }

  /* ระดับเสียงต่อเฟรม 20 ms (dBFS, ต่ำสุด −100) */
  function levels(x, rate) {
    var f = Math.max(1, Math.round(rate * FRAME)), out = new Float32Array(Math.ceil(x.length / f));
    for (var i = 0; i < out.length; i++) {
      var a = i * f, b = Math.min(x.length, a + f), s = 0;
      for (var j = a; j < b; j++) s += x[j] * x[j];
      out[i] = Math.max(-100, 10 * Math.log10(s / (b - a) + 1e-12));
    }
    return out;
  }
  function pct(sorted, p) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : -100; }

  /* ลดเสียงรบกวนใน-place → true ถ้าทำจริง · onProgress(0–1) */
  function denoise(x, rate, onProgress) {
    var n = rate > 24000 ? 1024 : 512, hop = n / 4, bins = n / 2 + 1, i, k;
    var lv = levels(x, rate), f = Math.round(rate * FRAME), used = [];
    for (i = 0; i < lv.length; i++) if (lv[i] > -90 && i * f + n <= x.length) used.push(i); // เงียบสนิท (เสียงที่ถูกเติม/พัก) ไม่ใช่ตัวอย่างของเสียงรบกวน
    used.sort(function (a, b) { return lv[a] - lv[b]; });
    if (used.length < 20) return false;
    var quiet = used.slice(0, Math.max(5, Math.floor(used.length * 0.1)));
    if (lv[used[Math.floor(used.length * 0.95)]] - lv[quiet[quiet.length >> 1]] < MIN_SPREAD_DB) return false;

    var run = fft(n), win = new Float64Array(n), re = new Float64Array(n), im = new Float64Array(n), noise = new Float64Array(bins);
    for (i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
    var every = Math.max(1, Math.floor(quiet.length / 400)), cnt = 0;
    for (var q = 0; q < quiet.length; q += every) {
      for (i = 0; i < n; i++) { re[i] = x[quiet[q] * f + i] * win[i]; im[i] = 0; }
      run(re, im); cnt++;
      for (k = 0; k < bins; k++) noise[k] += re[k] * re[k] + im[k] * im[k];
    }
    for (k = 0; k < bins; k++) noise[k] = noise[k] / cnt + 1e-12;

    var acc = new Float64Array(n), gain = new Float64Array(bins), prev = new Float64Array(bins).fill(FLOOR), next = 0;
    for (var p = hop - n; p < x.length; p += hop) {
      for (i = 0; i < n; i++) { var s = p + i; re[i] = s >= 0 && s < x.length ? x[s] * win[i] : 0; im[i] = 0; }
      run(re, im);
      for (k = 0; k < bins; k++) gain[k] = Math.max(FLOOR, 1 - OVER * noise[k] / (re[k] * re[k] + im[k] * im[k] + 1e-12));
      for (k = 0; k < bins; k++) {                      // เกลี่ยข้ามความถี่ข้างเคียง + ปล่อยลงช้าๆ → ไม่มีเสียงวิ้งๆ จากจุดที่โดดเดี่ยว
        var v = (gain[Math.max(0, k - 1)] + gain[k] * 2 + gain[Math.min(bins - 1, k + 1)]) / 4;
        v = Math.max(v, prev[k] * RELEASE); prev[k] = v;
        re[k] *= v; im[k] *= v;
        if (k && k < n / 2) { re[n - k] = re[k]; im[n - k] = -im[k]; }
      }
      for (i = 0; i < n; i++) im[i] = -im[i];           // IFFT = conj(FFT(conj))
      run(re, im);
      for (i = 0; i < n; i++) acc[i] += re[i] * win[i] / n / 1.5; // ผลรวม Hann² ที่เหลื่อม 75% = 1.5
      for (i = 0; i < hop; i++) { var o = p + i; if (o >= 0 && o < x.length) x[o] = acc[i]; } // เฟรมถัดไปเริ่มหลังช่วงนี้ — เขียนทับได้
      acc.copyWithin(0, hop); acc.fill(0, n - hop);
      if (onProgress && p > next) { next = p + rate * 20; onProgress(Math.max(0, p / x.length)); }
    }
    return true;
  }

  /* ช่วงที่เก็บไว้หลังตัดความเงียบ ภายใน [from, to] วินาที */
  function keepSpeech(x, rate, from, to) {
    var lv = levels(x, rate), a = Math.floor(from / FRAME), b = Math.min(lv.length, Math.ceil(to / FRAME)), part = lv.slice(a, b);
    var sorted = Float32Array.from(part).sort(), lo = pct(sorted, 0.1), hi = pct(sorted, 0.95);
    if (hi - lo < MIN_SPREAD_DB) return [[from, to]];
    var thr = Math.min(Math.max(lo, -70) + (hi - Math.max(lo, -70)) * 0.3, hi - MIN_SPREAD_DB), out = [], start = from, quiet = -1;
    for (var i = 0; i <= part.length; i++) {
      if (i < part.length && part[i] < thr) { if (quiet < 0) quiet = i; continue; }
      if (quiet >= 0) {
        var qa = from + quiet * FRAME, qb = i < part.length ? from + i * FRAME : to;
        if (qb - qa >= MIN_SILENCE) {
          if (quiet > 0) out.push([start, qa + PAD]);
          start = i < part.length ? qb - PAD : -1;
        }
        quiet = -1;
      }
    }
    if (start >= 0 && to - start > FRAME) out.push([start, to]);
    return out.length ? out : [[from, to]];
  }

  /* ต่อช่วงที่เก็บ · ลาดเสียงสั้นๆ ที่รอยต่อกันเสียงคลิก */
  function join(x, rate, keep) {
    var parts = keep.map(function (k) { return [Math.max(0, Math.round(k[0] * rate)), Math.min(x.length, Math.round(k[1] * rate))]; });
    var out = new Float32Array(parts.reduce(function (n, p) { return n + Math.max(0, p[1] - p[0]); }, 0)), o = 0, fade = Math.round(rate * FADE);
    parts.forEach(function (p) {
      var len = p[1] - p[0];
      if (len <= 0) return;
      out.set(x.subarray(p[0], p[1]), o);
      for (var i = 0, n = Math.min(fade, len >> 1); i < n; i++) {
        if (p[0] > 0) out[o + i] *= i / n;
        if (p[1] < x.length) out[o + len - 1 - i] *= i / n;
      }
      o += len;
    });
    return out;
  }

  /* opts {from, to, silence, noise} → {samples, keep, denoised} · แก้ samples ที่ส่งมา */
  function process(x, rate, opts, onProgress) {
    var from = Math.max(0, opts.from || 0), to = Math.min(x.length / rate, opts.to == null ? Infinity : opts.to);
    var done = opts.noise ? denoise(x, rate, onProgress) : false;
    var keep = opts.silence ? keepSpeech(x, rate, from, to) : [[from, to]];
    return { samples: join(x, rate, keep), keep: keep, denoised: done };
  }

  /* เวลาในไฟล์เดิม → เวลาในไฟล์ใหม่ (อยู่ในช่วงที่ตัด = รอยต่อ) */
  function mapTime(keep, t) {
    var sum = 0;
    for (var i = 0; i < keep.length; i++) { if (t <= keep[i][0]) break; sum += Math.min(t, keep[i][1]) - keep[i][0]; }
    return Math.round(sum * 1000) / 1000;
  }
  /* ข้อความและจุดปักของไฟล์เดิม → ของไฟล์ใหม่ · ช่วงคำพูดที่หัวท้ายถูกตัดเกินครึ่ง = เอาออก */
  function remap(keep, segs, marks) {
    var a = keep[0][0], b = keep[keep.length - 1][1];
    return {
      segs: (segs || []).filter(function (s) { var len = s.end - s.start; return len > 0 ? Math.min(s.end, b) - Math.max(s.start, a) >= len / 2 : s.start >= a && s.start <= b; })
        .map(function (s) { return Object.assign({}, s, { start: mapTime(keep, s.start), end: mapTime(keep, s.end) }); }),
      marks: (marks || []).filter(function (m) { return m >= a && m <= b; }).map(function (m) { return mapTime(keep, m); })
    };
  }

  return { process: process, denoise: denoise, keepSpeech: keepSpeech, join: join, mapTime: mapTime, remap: remap, levels: levels };
});
