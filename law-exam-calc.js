/* ══════════════════════════════════════════════════════════════════
   โหมดสอบของห้องเรียนกฎหมาย — ตรรกะล้วน (ไม่มี DOM ไม่แตะ storage)
   · นับถอยหลัง: วันสอบที่ผู้ใช้กรอก (tanot:barprep:examdates {<สนาม>: {examDate:'YYYY-MM-DD'}})
   · แผนวันนี้: การ์ดถึงกำหนด → มาตราที่ยังอ่อน (ประวัติ FSRS จริง + มาตราสำคัญ) → มาตราสำคัญที่ยังไม่ท่อง → บทที่อ่านค้าง
     จำนวนต่อวัน = (ที่เหลือ + ที่ทำไปแล้ววันนี้) ÷ วันที่เหลือก่อนสอบ − ที่ทำไปแล้ววันนี้
   · จับเวลาทำข้อสอบเต็มชุด: tanot:law:mock (sync list) แถวละครั้ง
     {id, sid, title, q:[คีย์โจทย์], idx, limit, used, runAt|null, at, doneAt|null, end:''|'submit'|'timeout'}
     เวลาเดินตามนาฬิกาจริง (runAt = เวลาที่เริ่ม/ทำต่อล่าสุด) จึงปิดหน้าแล้วกลับมาได้โดยไม่ต้องบันทึกทุกวินาที · หยุดพัก = runAt null
     คำตอบอยู่แยกใน tanot:law:mockans (sync map '<id>|<คีย์โจทย์>' → ข้อความ) — เวลา/สถานะที่ซิงก์ชนกันจึงไม่ทับคำตอบของอีกเครื่อง
     คีย์โจทย์: 'e|<แฮชข้อความโจทย์>' (ข้อสอบ) · 'w|<id โจทย์เขียน>|<ข้อ>' (สอบเขียน) — ไม่เก็บข้อความโจทย์
   UMD: window.LawExam ในหน้าเว็บ, require() ใน Node (tests)
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LawExam = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY = 86400000, MIN = 60000;
  var NO_DATE_DAYS = 30;                 // ยังไม่ตั้งวันสอบ = คิดเหมือนเหลือ 30 วัน
  var REVIEW_MIN = 30, WEAK_MIN = 3, WEAK_MAX = 8, READ_MAX = 5, READ_ROWS = 2;
  var LIMIT_MIN = 1, LIMIT_MAX = 600;    // นาที
  var REF_RE = /^[a-z]+:\S+$/;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function dayStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

  /* ── นับถอยหลัง ── */
  // จำนวนวันปฏิทิน (เวลาท้องถิ่น) จากวันนี้ถึงวันสอบ · วันที่ผิด/ว่าง = null
  function daysLeft(date, now) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof date === 'string' ? date : '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return Math.round((d.getTime() - dayStart(now)) / DAY);
  }
  // keys = ทุกสนาม · always = สนามที่แสดงเสมอแม้ยังไม่ตั้งวัน → ใกล้สุดก่อน, แล้วที่ยังไม่ตั้ง, แล้วที่ผ่านไปแล้ว
  function countdown(dates, keys, always, now) {
    dates = isObj(dates) ? dates : {};
    var rank = function (r) { return r.days == null ? 1 : r.days >= 0 ? 0 : 2; };
    return keys.map(function (k, i) {
      var date = isObj(dates[k]) ? dates[k].examDate : '', days = daysLeft(date, now);
      return { key: k, date: days == null ? '' : date, days: days, i: i };
    }).filter(function (r) { return always.indexOf(r.key) >= 0 || (r.days != null && r.days >= 0); })
      .sort(function (a, b) { return rank(a) - rank(b) || (rank(a) === 0 ? a.days - b.days : 0) || a.i - b.i; })
      .map(function (r) { return { key: r.key, date: r.date, days: r.days }; });
  }
  function nearest(rows) { return rows.length && rows[0].days != null && rows[0].days >= 0 ? rows[0] : null; }

  /* ── แผนวันนี้ ── */
  // เหลืออีกกี่ชิ้นของวันนี้: วันก่อนสอบ days วัน (วันสอบวันนี้/พรุ่งนี้ = ทำให้หมด)
  function perDay(total, done, days, min, max) {
    if (!(total > 0)) return 0;
    var target = Math.ceil((total + done) / Math.max(1, days == null ? NO_DATE_DAYS : days));
    target = Math.min(max, Math.max(min, target));
    return Math.max(0, Math.min(total, target - done));
  }
  // tanot:law:imp: sid → {'<code>:<มาตรา>': 1|2} หลายวิชา → ค่าสูงสุดต่อมาตรา
  function mergeImp(m) {
    var o = {};
    if (isObj(m)) Object.keys(m).forEach(function (sid) {
      if (isObj(m[sid])) Object.keys(m[sid]).forEach(function (k) {
        var v = m[sid][k];
        if (REF_RE.test(k) && (v === 1 || v === 2)) o[k] = Math.max(o[k] || 0, v);
      });
    });
    return o;
  }
  // โอกาสจำได้ตอนนี้ — สูตรเดียวกับ fsrs.js
  function recall(c, now) { return c.stability > 0 ? 1 / (1 + Math.max(0, now - c.lastReview) / DAY / (9 * c.stability)) : 0; }
  // การ์ดอ่อน = เคยทบทวนแล้ว และ (โอกาสจำได้ < 80% หรือเคยลืม/ยาก ที่ยังจำได้ไม่ถึง 3 สัปดาห์)
  function isWeak(c, now) {
    return num(c.lastReview) && (recall(c, now) < 0.8 || ((c.lapses > 0 || c.difficulty >= 6) && !(c.stability >= 21)));
  }
  // การ์ดมาตรา (kind 'st') → [{ref, score}] อ่อนสุดก่อน (คะแนนของมาตรา = การ์ดที่แย่ที่สุด + น้ำหนักมาตราสำคัญ)
  function weakRefs(cards, imp, now) {
    var by = {};
    cards.forEach(function (c) {
      if (c.kind !== 'st' || !isWeak(c, now)) return;
      var s = (1 - recall(c, now)) + (c.difficulty || 5) / 10 + Math.min(c.lapses || 0, 5) / 5 + (imp[c.ref] || 0) / 2;
      if (!(by[c.ref] >= s)) by[c.ref] = s;
    });
    return Object.keys(by).map(function (r) { return { ref: r, score: by[r] }; })
      .sort(function (a, b) { return b.score - a.score || (a.ref < b.ref ? -1 : 1); });
  }
  /* o = {now, days (null = ยังไม่ตั้ง), due, reviewedToday, cards (การ์ดมาตราที่ clean แล้ว), stars, imp (จาก mergeImp),
          newPerDay, reading:[{sid, label, at, left (จำนวนหัวข้อที่ยังไม่อ่าน | null)}]}
     คืน [{t:'review', n, total} | {t:'weak'|'learn', refs, total} | {t:'read', sid, label, n|null, total|null}] ตามลำดับที่ควรทำ */
  function plan(o) {
    var out = [], today = dayStart(o.now), have = {}, seen = {}, made = {};
    var n = perDay(o.due, o.reviewedToday || 0, o.days, REVIEW_MIN, Infinity);
    if (n) out.push({ t: 'review', n: n, total: o.due });
    o.cards.forEach(function (c) {
      if (c.kind !== 'st') return;
      have[c.ref] = 1;
      if (c.lastReview >= today) seen[c.ref] = 1;
      if (c.createdAt >= today) made[c.ref] = 1;
    });
    // ทบทวนไปแล้ววันนี้ = ไม่ขึ้นซ้ำวันเดียวกัน แต่นับเป็นงานที่ทำแล้ว
    var weakAll = weakRefs(o.cards, o.imp, o.now), weak = weakAll.filter(function (w) { return !seen[w.ref]; });
    n = perDay(weak.length, weakAll.length - weak.length, o.days, WEAK_MIN, WEAK_MAX);
    if (n) out.push({ t: 'weak', refs: weak.slice(0, n).map(function (w) { return w.ref; }), total: weak.length });
    var fresh = Object.keys(o.imp).filter(function (k) { return !have[k] && !(o.stars && o.stars[k]); });
    var part = function (k) { return k.split(':'); };
    fresh.sort(function (a, b) {
      var x = part(a), y = part(b);
      return o.imp[b] - o.imp[a] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0) || parseInt(x[1], 10) - parseInt(y[1], 10) || (a < b ? -1 : 1);
    });
    n = perDay(fresh.length, Object.keys(made).filter(function (k) { return o.imp[k]; }).length, o.days, 1, o.newPerDay);
    if (n) out.push({ t: 'learn', refs: fresh.slice(0, n), total: fresh.length });
    o.reading.filter(function (r) { return r.left == null || r.left > 0; }).sort(function (a, b) { return b.at - a.at; }).slice(0, READ_ROWS)
      .forEach(function (r) { out.push({ t: 'read', sid: r.sid, label: r.label, n: r.left == null ? null : perDay(r.left, 0, o.days, 1, READ_MAX), total: r.left }); });
    return out;
  }

  /* ── จับเวลาทำข้อสอบเต็มชุด ── */
  function minutes(v, dflt) { var n = Math.round(Number(v)); return isFinite(n) && n > 0 ? Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, n)) : dflt; }
  function begin(o, now) {
    return { id: 'mx-' + now.toString(36) + '-' + o.rnd, sid: o.sid, title: o.title, q: o.q.slice(), ans: {}, idx: 0,
      limit: minutes(o.minutes, 60) * MIN, used: 0, runAt: now, at: now, doneAt: null, end: '' };
  }
  // แถวจาก storage/เครื่องอื่น → รูปที่ใช้ได้ หรือ null (ไม่ตัดข้อความคำตอบ)
  function clean(a) {
    if (!isObj(a) || !/^mx-[a-z0-9]+-[a-z0-9]+$/.test(a.id) || typeof a.sid !== 'string' || !Array.isArray(a.q) || !num(a.limit) || a.limit <= 0 || !num(a.at)) return null;
    var q = a.q.filter(function (k) { return typeof k === 'string' && /^[ew]\|/.test(k); }), ans = {};
    if (!q.length) return null;
    if (isObj(a.ans)) q.forEach(function (k) { if (typeof a.ans[k] === 'string' && a.ans[k]) ans[k] = a.ans[k]; });
    var done = num(a.doneAt);
    return { id: a.id, sid: a.sid, title: typeof a.title === 'string' ? a.title : '', q: q, ans: ans,
      idx: num(a.idx) ? Math.max(0, Math.min(q.length - 1, Math.floor(a.idx))) : 0, limit: a.limit,
      used: num(a.used) ? Math.max(0, Math.min(a.limit, a.used)) : 0, runAt: !done && num(a.runAt) ? a.runAt : null, at: a.at,
      doneAt: done ? a.doneAt : null, end: done ? (a.end === 'timeout' ? 'timeout' : 'submit') : '' };
  }
  function ansKey(id, k) { return id + '|' + k; }
  // แถวทั้งหมด + คำตอบจาก map → ใหม่สุดก่อน
  function cleanAll(list, ans) {
    ans = isObj(ans) ? ans : {};
    return (Array.isArray(list) ? list : []).map(function (r) {
      var a = clean(r);
      if (a) a.q.forEach(function (k) { var v = ans[ansKey(a.id, k)]; if (typeof v === 'string' && v) a.ans[k] = v; });
      return a;
    }).filter(Boolean).sort(function (a, b) { return b.at - a.at; });
  }
  // แถวที่เก็บ (ไม่มีคำตอบ)
  function row(a) { var o = Object.assign({}, a); delete o.ans; delete o.ink; return o; }
  // เวลาที่ชุดนี้จะหมด (ms) · หยุดพัก/จบแล้ว = null
  function endsAt(a) { return a.runAt == null ? null : a.runAt + a.limit - a.used; }
  function used(a, now) { return Math.min(a.limit, a.used + (a.runAt == null ? 0 : Math.max(0, now - a.runAt))); }
  function left(a, now) { return a.limit - used(a, now); }
  function expired(a, now) { return a.doneAt == null && left(a, now) <= 0; }
  function pause(a, now) { return a.doneAt != null || a.runAt == null ? a : Object.assign({}, a, { used: used(a, now), runAt: null }); }
  function resume(a, now) { return a.doneAt != null || a.runAt != null ? a : Object.assign({}, a, { runAt: now }); }
  // ส่ง หรือหมดเวลา (หมดระหว่างปิดหน้า = เวลาที่หมดจริง ไม่ใช่เวลาที่เปิดกลับมา)
  function finish(a, now) {
    if (a.doneAt != null) return a;
    var out = expired(a, now);
    return Object.assign({}, a, { used: used(a, now), runAt: null, doneAt: out && a.runAt != null ? endsAt(a) : now, end: out ? 'timeout' : 'submit' });
  }
  // a.ink = {คีย์โจทย์: true} ข้อที่เขียนด้วยปากกา (หน้าเว็บใส่ให้ ไม่เก็บในแถว)
  function unanswered(a) { return a.q.filter(function (k) { return !(a.ans[k] || '').trim() && !(a.ink && a.ink[k]); }).length; }
  // 'H:MM:SS' · up = ปัดขึ้น (เวลาที่เหลือ)
  function clock(ms, up) {
    var s = Math.max(0, up ? Math.ceil(ms / 1000) : Math.floor(ms / 1000)), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return Math.floor(s / 3600) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
  }

  return {
    dayStart: dayStart, daysLeft: daysLeft, countdown: countdown, nearest: nearest, perDay: perDay, mergeImp: mergeImp, weakRefs: weakRefs, plan: plan,
    minutes: minutes, begin: begin, clean: clean, cleanAll: cleanAll, ansKey: ansKey, row: row, endsAt: endsAt, used: used, left: left, expired: expired, pause: pause, resume: resume,
    finish: finish, unanswered: unanswered, clock: clock
  };
});
