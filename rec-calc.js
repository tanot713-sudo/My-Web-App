/* ══════════════════════════════════════════════════════════════════
   rec-calc.js — ตรรกะล้วนของการอัดเสียง/คลังเสียง/เครื่องเล่น (UMD, window.RecCalc, ไม่มี DOM/storage; require() ได้ใน test)
   ใช้โดย rec-page.js และ text-to-speech.js · เวลาเป็นวินาทีทั้งหมด · ความดัง (peaks) เป็น 0–1
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RecCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PEAKS = 320;          // จำนวนแท่งที่เก็บต่อไฟล์
  var LINE_SEC = 12;        // ช่วงคำพูดสั้นๆ รวมเป็นบรรทัดเดียวจนยาวเท่านี้
  var LINE_GAP = 1.5;       // เงียบเกินเท่านี้ = ขึ้นบรรทัดใหม่
  var MARK_NEAR = 1.5;      // กดปักจุดซ้ำในระยะนี้ = เอาจุดเดิมออก

  /* 71 → 1:11 · 3661 → 1:01:01 */
  function fmt(sec) {
    sec = Math.max(0, Math.floor(+sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ชนิดไฟล์ที่ MediaRecorder ของเบราว์เซอร์นี้อัดได้ (Safari = mp4, ที่เหลือ = webm/opus) · '' = ให้เบราว์เซอร์เลือก */
  var MIMES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
  function pickMime(supported) {
    for (var i = 0; i < MIMES.length; i++) if (supported(MIMES[i])) return MIMES[i];
    return '';
  }
  function extOf(type, name) {
    var m = /\.([a-z0-9]{2,5})$/i.exec(name || '');
    if (m) return m[1].toLowerCase();
    type = String(type || '');
    if (/mp4|m4a|aac/.test(type)) return 'm4a';
    if (/ogg/.test(type)) return 'ogg';
    if (/wav/.test(type)) return 'wav';
    if (/mpeg|mp3/.test(type)) return 'mp3';
    return 'webm';
  }
  function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim() || 'audio'; }

  /* นาฬิกาอัด: ไม่นับช่วงพัก · now() = มิลลิวินาที */
  function createClock(now) {
    var acc = 0, from = null;
    return {
      start: function () { if (from === null) from = now(); },
      pause: function () { if (from !== null) { acc += now() - from; from = null; } },
      running: function () { return from !== null; },
      sec: function () { return (acc + (from !== null ? now() - from : 0)) / 1000; }
    };
  }

  /* ย่อรายการความดังเหลือ n แท่ง (ค่าสูงสุดของแต่ละช่วง) — สั้นกว่า n คืนตามเดิม */
  function reducePeaks(list, n) {
    n = n || PEAKS;
    if (!list || list.length <= n) return (list || []).slice();
    var out = [], step = list.length / n;
    for (var i = 0; i < n; i++) {
      var a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)), m = 0;
      for (var j = a; j < b; j++) if (list[j] > m) m = list[j];
      out.push(m);
    }
    return out;
  }
  /* ความดังจากตัวอย่างเสียง: length + segment(a, b) → Float32Array (รูปเดียวกับ TanotMedia.decode16k) — อ่านทีละช่วง ไม่สำเนาทั้งไฟล์ */
  function peaksOf(dec, n) {
    n = Math.min(n || PEAKS, dec.length);
    var out = [], step = dec.length / n;
    for (var i = 0; i < n; i++) {
      var w = dec.segment(Math.floor(i * step), Math.max(Math.floor(i * step) + 1, Math.floor((i + 1) * step))), m = 0;
      for (var j = 0; j < w.length; j += 4) { var v = w[j] < 0 ? -w[j] : w[j]; if (v > m) m = v; }
      out.push(Math.round(Math.min(1, m) * 1000) / 1000);
    }
    return out;
  }

  /* แท่งคลื่นเสียง → path ของ SVG (viewBox กว้าง = จำนวนแท่ง, สูง 100) เฉพาะแท่ง [from, to) · ขยายให้แท่งดังสุดเต็มความสูง */
  function wavePath(peaks, from, to) {
    var max = 0.05, d = '';
    peaks.forEach(function (v) { if (v > max) max = v; });
    for (var i = Math.max(0, from || 0), e = to == null ? peaks.length : Math.min(to, peaks.length); i < e; i++) {
      var h = Math.max(2, peaks[i] / max * 96);
      d += 'M' + (i + 0.18).toFixed(2) + ' ' + (50 - h / 2).toFixed(1) + 'h.64v' + h.toFixed(1) + 'h-.64z';
    }
    return d;
  }

  /* ช่วงคำพูดของการถอดเสียง → กลุ่มละบรรทัด · segs = ช่วงเดิมที่อยู่ในบรรทัดนั้น */
  function group(segs) {
    var out = [], cur = null;
    (segs || []).forEach(function (s) {
      var t = String(s.text || '').trim();
      if (!t) return;
      if (!cur || s.start - cur.end >= LINE_GAP || cur.end - cur.start >= LINE_SEC) { cur = { start: +s.start || 0, end: +s.end || 0, text: t, segs: [s] }; out.push(cur); }
      else { cur.text += ' ' + t; cur.end = Math.max(cur.end, +s.end || 0); cur.segs.push(s); }
    });
    return out;
  }
  /* บรรทัดที่กดเล่นได้ [{start, end, text}] */
  function lines(segs) { return group(segs).map(function (g) { return { start: g.start, end: g.end, text: g.text }; }); }
  /* ข้อความที่แก้รายบรรทัด (texts เรียงตาม lines(segs)) → ช่วงคำพูดชุดใหม่ · บรรทัดที่ไม่ได้แก้คงช่วงเดิม (เวลาละเอียดเดิม) · บรรทัดว่าง = เอาออก */
  function applyEdits(segs, texts) {
    var out = [];
    group(segs).forEach(function (g, i) {
      var t = String(texts[i] == null ? g.text : texts[i]).replace(/\s+/g, ' ').trim();
      if (t === g.text.replace(/\s+/g, ' ')) out = out.concat(g.segs);
      else if (t) out.push(Object.assign({}, g.segs[0], { start: g.start, end: g.end, text: t }));
    });
    return out;
  }
  /* ค้นในบรรทัด ไม่สนตัวพิมพ์เล็กใหญ่ → [{line, a, b}] */
  function find(list, q) {
    var out = [];
    q = String(q || '').trim();
    if (!q) return out;
    var re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    list.forEach(function (l, i) { var m; re.lastIndex = 0; while ((m = re.exec(l.text))) out.push({ line: i, a: m.index, b: m.index + m[0].length }); });
    return out;
  }

  /* ── ซับไตเติล (.srt) ── */
  var CUE_CHARS = 80, ROW_CHARS = 42, CUE_MIN = 0.5;
  function words(t) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(t), function (x) { return x.segment; });
    return t.match(/\S+\s*/g) || [];
  }
  /* แบ่งข้อความเป็นชิ้นไม่เกิน max ตัวอักษร ตัดที่ขอบคำ (คำเดียวยาวเกิน = ตัดกลางคำ) */
  function wrap(t, max) {
    var out = [], cur = '';
    words(t).forEach(function (w) {
      if (cur && (cur + w).trimEnd().length > max) { out.push(cur.trim()); cur = ''; }
      cur += w;
      while (cur.trimEnd().length > max) { out.push(cur.slice(0, max)); cur = cur.slice(max); }
    });
    if (cur.trim()) out.push(cur.trim());
    return out.filter(Boolean);
  }
  function srtTime(sec) {
    var ms = Math.max(0, Math.round(sec * 1000));
    function p(n, w) { return String(n).padStart(w, '0'); }
    return p(Math.floor(ms / 3600000), 2) + ':' + p(Math.floor(ms / 60000) % 60, 2) + ':' + p(Math.floor(ms / 1000) % 60, 2) + ',' + p(ms % 1000, 3);
  }
  /* ช่วงคำพูด → .srt · ช่วงยาวแบ่งเป็นหลายจอโดยเฉลี่ยเวลาตามจำนวนตัวอักษร · ไม่ซ้อนเวลากับช่วงถัดไป */
  function srt(segs) {
    var list = (segs || []).filter(function (s) { return String(s.text || '').trim(); }), out = [];
    list.forEach(function (s, i) {
      var a = +s.start || 0, b = Math.max(+s.end || 0, a + CUE_MIN), nx = list[i + 1];
      if (nx && nx.start > a) b = Math.min(b, nx.start);
      var cues = wrap(String(s.text).replace(/\s+/g, ' ').trim(), CUE_CHARS), total = cues.reduce(function (n, c) { return n + c.length; }, 0), at = 0;
      cues.forEach(function (c) {
        var t0 = a + (b - a) * at / total; at += c.length;
        out.push((out.length + 1) + '\r\n' + srtTime(t0) + ' --> ' + srtTime(a + (b - a) * at / total) + '\r\n' + wrap(c, ROW_CHARS).join('\r\n') + '\r\n');
      });
    });
    return out.join('\r\n');
  }
  /* บรรทัดที่กำลังพูดอยู่ ณ เวลา pos (−1 = ยังไม่ถึงบรรทัดแรก) */
  function activeLine(list, pos) {
    var lo = 0, hi = list.length - 1, r = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (list[m].start <= pos + 0.05) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  }

  function markNear(marks, pos) {
    for (var i = 0; i < (marks || []).length; i++) if (Math.abs(marks[i] - pos) <= MARK_NEAR) return i;
    return -1;
  }
  /* ปักจุด / เอาจุดใกล้ๆ ออก → รายการใหม่เรียงตามเวลา */
  function toggleMark(marks, pos) {
    var out = (marks || []).slice(), i = markNear(out, pos);
    if (i >= 0) out.splice(i, 1);
    else { out.push(Math.round(pos * 10) / 10); out.sort(function (a, b) { return a - b; }); }
    return out;
  }

  return { PEAKS: PEAKS, fmt: fmt, pickMime: pickMime, extOf: extOf, safeName: safeName, createClock: createClock, reducePeaks: reducePeaks,
    peaksOf: peaksOf, wavePath: wavePath, lines: lines, applyEdits: applyEdits, find: find, srt: srt, activeLine: activeLine, markNear: markNear, toggleMark: toggleMark };
});
