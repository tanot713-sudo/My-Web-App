/* ══════════════════════════════════════════════════════════════════
   ตัวจัดตารางทบทวน FSRS กลาง (ROADMAP Phase 5) — ไม่มี DOM ไม่แตะ storage
   แยกออกมาจาก classroom-law.js (หน้าภาษาเคยมีสำเนาเดียวกัน) — ผลการคำนวณต้องตรงกับของเดิมทุกการ์ด
   (tests/learn.spec.js เทียบกับสำเนาต้นฉบับใน tests/fixtures/fsrs-original.js)

   โมเดล: stability (วัน) + difficulty (1–10) ต่อการ์ด, R(t,S) = (1 + t/(9·S))⁻¹, เป้าความจำ 90% ⇒ interval = stability
   สูตรอัปเดต stability/difficulty เป็นแบบย่อ ไม่ใช่พารามิเตอร์ที่ทีม FSRS optimize จากข้อมูล Anki
   ฟิลด์การ์ดที่ใช้/คืน: stability, difficulty, reps, lapses, lastReview, dueAt (ms), srsIdx

   schedule6/preview6 = FSRS-6 จริง (น้ำหนักเริ่มต้นของ open-spaced-repetition) — ใช้กับการ์ดภาษาเท่านั้น
   (languages.jsx + review.js src 'lang') เจ้าของสั่ง 2026-12-24: แหล่งอื่นคงใช้ schedule เดิม

   UMD: window.TanotFSRS ในหน้าเว็บ, require() ใน Node (tests)
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TanotFSRS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_MS = 86400000;
  var RETENTION = 0.9;
  var RATING_LABEL = { 1: 'Again (ลืมสนิท)', 2: 'Hard (จำได้ยาก)', 3: 'Good (จำได้)', 4: 'Easy (จำง่ายมาก)' };

  function retrievability(elapsedDays, stability) {
    if (!stability || stability <= 0) return 0;
    return Math.pow(1 + elapsedDays / (9 * stability), -1);
  }

  /* ค่า stability/difficulty ใหม่ของการ์ด n หลังตอบด้วย rating (1=Again 2=Hard 3=Good 4=Easy)
     now (ms) ไม่ส่ง = Date.now() — คืนเฉพาะฟิลด์ที่อัปเดต ไม่แก้ object เดิม */
  function schedule(n, rating, now) {
    if (now == null) now = Date.now();
    n = n || {};
    var difficulty = n.difficulty == null ? 5 : n.difficulty;
    var stability = n.stability;
    if (stability == null) {
      // การ์ดใหม่ (หรือการ์ดจากระบบขั้นบันไดเดิมที่ยังไม่เคยผ่าน FSRS) — ค่าเริ่มต้นตามคะแนนแรก
      var initStability = { 1: 0.5, 2: 1, 3: 3, 4: 7 };
      stability = initStability[rating];
      difficulty = 5 - (rating - 3);
    } else {
      var elapsedDays = Math.max((now - (n.lastReview || now)) / DAY_MS, 0);
      var r = retrievability(elapsedDays, stability);
      if (rating === 1) {
        // ลืม — stability หด ยิ่งการ์ดยากยิ่งหดมาก ไม่ต่ำกว่า 0.5 วัน
        stability = Math.max(stability * 0.5 * (1 - difficulty / 20), 0.5);
        difficulty += 1;
      } else {
        var ratingMul = { 2: 0.5, 3: 1, 4: 1.6 }[rating];
        // ตอบตอนใกล้ลืม (R ต่ำ) ได้ผลตอกย้ำมากกว่า, การ์ดง่ายโตเร็วกว่า
        var growth = 1 + ((11 - difficulty) / 10) * (1 - r) * ratingMul;
        stability = stability * Math.max(growth, 1.05);
        difficulty += (rating - 3) * -0.5;
      }
    }
    difficulty = Math.min(Math.max(difficulty, 1), 10);
    var intervalDays = 9 * stability * (1 / RETENTION - 1);
    return {
      stability: stability, difficulty: difficulty,
      reps: (n.reps || 0) + (rating > 1 ? 1 : 0), lapses: (n.lapses || 0) + (rating === 1 ? 1 : 0),
      lastReview: now, dueAt: now + Math.max(intervalDays, 1 / 24) * DAY_MS, srsIdx: rating === 1 ? -1 : (n.srsIdx || 0) + 1
    };
  }

  // ช่วงเวลาถึงรอบถัดไป (ms) ถ้าตอบด้วย rating — ใช้แสดงบนปุ่ม
  function preview(n, rating, now) {
    if (now == null) now = Date.now();
    return schedule(n, rating, now).dueAt - now;
  }

  /* ── FSRS-6 ──
     สมการ: github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-6 (เทสต์เทียบกับ ts-fsrs)
     stability นิยามเดียวกับสูตรเดิม (วันที่ R เหลือ 90%) การ์ดเดิมจึงคำนวณต่อได้เลย ฟิลด์ชุดเดียวกัน */
  var W6 = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
    1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  var FACTOR6 = Math.pow(0.9, -1 / W6[20]) - 1;
  var S_MIN = 0.001, S_MAX = 36500, MAX_DAYS = 365, RELEARN_MS = 10 * 60000;

  function clamp(x, lo, hi) { return Math.min(Math.max(x, lo), hi); }
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
  function initDifficulty6(rating) { return W6[4] - Math.exp((rating - 1) * W6[5]) + 1; }

  function schedule6(n, rating, now) {
    if (now == null) now = Date.now();
    n = n || {};
    var s = num(n.stability), d = num(n.difficulty), last = num(n.lastReview);
    if (s == null || s <= 0) {
      s = W6[rating - 1];
      d = clamp(initDifficulty6(rating), 1, 10);
    } else {
      s = clamp(s, S_MIN, S_MAX);
      d = d == null ? 5 : clamp(d, 1, 10);
      var days = last == null ? 0 : (now - last) / DAY_MS;
      if (days < 1) {
        // ทวนซ้ำภายในวันเดียวกัน — ตอบถูกซ้ำๆ ไม่ดันช่วงห่างให้ยาวเอง
        var inc = Math.pow(s, -W6[19]) * Math.exp(W6[17] * (rating - 3 + W6[18]));
        s = s * (rating > 1 ? Math.max(inc, 1) : inc);
      } else {
        var r = Math.pow(1 + FACTOR6 * days / s, -W6[20]);
        if (rating === 1) {
          s = Math.min(s / Math.exp(W6[17] * W6[18]),
            W6[11] * Math.pow(d, -W6[12]) * (Math.pow(s + 1, W6[13]) - 1) * Math.exp((1 - r) * W6[14]));
        } else {
          s = s * (1 + Math.exp(W6[8]) * (11 - d) * Math.pow(s, -W6[9]) * (Math.exp((1 - r) * W6[10]) - 1) *
            (rating === 2 ? W6[15] : rating === 4 ? W6[16] : 1));
        }
      }
      s = clamp(s, S_MIN, S_MAX);
      d = clamp(W6[7] * initDifficulty6(4) + (1 - W6[7]) * (d - W6[6] * (rating - 3) * (10 - d) / 9), 1, 10);
    }
    var gap = rating === 1 ? RELEARN_MS : clamp(Math.round(s), 1, MAX_DAYS) * DAY_MS; // ลืม = เจออีกครั้งในวันนี้
    return {
      stability: s, difficulty: d,
      reps: (num(n.reps) || 0) + (rating > 1 ? 1 : 0), lapses: (num(n.lapses) || 0) + (rating === 1 ? 1 : 0),
      lastReview: now, dueAt: now + gap, srsIdx: rating === 1 ? -1 : (num(n.srsIdx) || 0) + 1
    };
  }
  function preview6(n, rating, now) {
    if (now == null) now = Date.now();
    return schedule6(n, rating, now).dueAt - now;
  }

  return { schedule6: schedule6, preview6: preview6, DAY_MS: DAY_MS, RETENTION: RETENTION, RATING_LABEL: RATING_LABEL,
    retrievability: retrievability, schedule: schedule, preview: preview };
});
