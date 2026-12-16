/* ══════════════════════════════════════════════════════════════════
   Tanot — นัดหมาย: ตรรกะล้วน (ไม่มี DOM/storage) · UMD — window.ApptCalc ในหน้า, require() ใน tests/appointments.spec.js
   appointments.js / index.js ("ต้องทำวันนี้") ใช้ไฟล์นี้ร่วมกัน — ห้ามมีสูตรรอบซ้ำ/เวลาเตือนของตัวเองที่อื่น

   นัด (localStorage['tanot:appts:items'] = array, sync mode 'list' idField 'id'):
     { v:1, id:'ap-<base36>', title (≤120), date 'YYYY-MM-DD' (วันเริ่ม เวลาไทย), start 'HH:MM'|'' (ว่าง = ทั้งวัน),
       end 'HH:MM'|'' (ต้องหลัง start), place (≤120), note (≤1000), repeat ''|'weekly'|'monthly'|'yearly',
       remind ''|'none'|'at'|'15m'|'1h'|'1d' (ว่าง = ค่าเริ่มต้น: มีเวลา 1h · ทั้งวัน 08:00 วันก่อน), createdAt, updatedAt }
   รอบซ้ำนับจากวันตั้งต้นทุกครั้ง: วันที่ 31 ที่ไม่มีในเดือนนั้น = วันสุดท้ายของเดือน (เดือนถัดไปกลับเป็น 31) · 29 ก.พ. ปีที่ไม่มี = 28
   เวลาทั้งหมดเป็นเวลาไทย (UTC+7) ด้วย Date.UTC — ไม่ขึ้นกับ timezone เครื่อง
   การเตือน: scope 'appts' ส่งทีละรอบ (kind 'push', ไม่ใช้ repeat ของ server — วันสิ้นเดือน/เตือนวันก่อนจะเลื่อน)
     ≤ 8 รอบต่อนัด ภายใน 400 วัน รวมไม่เกิน 200 รายการ (เพดานของ /api/push/reminders) — ผู้เรียกส่งชุดเต็มใหม่ทุกครั้งที่วาดหน้า
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ApptCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TZ = 7 * 3600000, DAY = 86400000, MIN = 60000;
  var REPEATS = ['', 'weekly', 'monthly', 'yearly'];
  var REMINDS = ['', 'none', 'at', '15m', '1h', '1d'];
  var LEAD_MIN = { at: 0, '15m': 15, '1h': 60, '1d': 1440 };
  var MAX_ROWS = 500, MAX_OCC = 8, HORIZON_DAYS = 400, MAX_REMINDERS = 200;
  var TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function str(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }
  function line(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function parts(ymd) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y: y, m: mo, d: d } : null;
  }
  function validTime(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }
  function ymdOf(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  /** วันที่ไทย 'YYYY-MM-DD' ของเวลา ms */
  function thaiYmd(ms) { var d = new Date(ms + TZ); return ymdOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  /** ms ของวันที่ + 'HH:MM' เวลาไทย ('' = 00:00) · วันที่ไม่มีจริง = NaN */
  function atMs(ymd, hm) {
    var p = parts(ymd);
    if (!p) return NaN;
    var t = validTime(hm) ? hm.split(':') : ['0', '0'];
    return Date.UTC(p.y, p.m - 1, p.d, +t[0], +t[1]) - TZ;
  }
  function addDays(ymd, n) { return thaiYmd(atMs(ymd, '') + n * DAY); }

  /* ── ล้างข้อมูล (ข้อมูลที่ซิงก์มาจากเครื่องอื่นผ่านตรงนี้ก่อนใช้ทุกครั้ง) ── */
  function cleanRow(r) {
    if (!r || typeof r !== 'object') return null;
    var id = line(r.id, 60), title = line(r.title, 120);
    if (!id || id === '__proto__' || !title || !parts(r.date)) return null;
    var start = validTime(r.start) ? r.start : '';
    var end = start && validTime(r.end) && r.end > start ? r.end : '';
    return {
      v: 1, id: id, title: title, date: r.date, start: start, end: end,
      place: line(r.place, 120), note: str(r.note, 1000),
      repeat: REPEATS.indexOf(r.repeat) > 0 ? r.repeat : '',
      remind: REMINDS.indexOf(r.remind) > 0 ? r.remind : '',
      createdAt: Number(r.createdAt) > 0 ? Math.round(r.createdAt) : 0,
      updatedAt: Number(r.updatedAt) > 0 ? Math.round(r.updatedAt) : 0
    };
  }
  function clean(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (r) {
      var c = cleanRow(r);
      if (!c || seen[c.id]) return;
      seen[c.id] = 1;
      out.push(c);
    });
    return out.slice(0, MAX_ROWS);
  }

  /** ฟอร์ม → { row } หรือ { error: 'title'|'date'|'start'|'end' } · existing = แถวเดิม (แก้ไข) */
  function make(form, now, id, existing) {
    var f = form || {};
    if (!line(f.title, 120)) return { error: 'title' };
    if (!parts(f.date)) return { error: 'date' };
    var start = String(f.start || ''), end = String(f.end || '');
    if (start && !validTime(start)) return { error: 'start' };
    if (end && !start) return { error: 'start' };
    if (end && (!validTime(end) || end <= start)) return { error: 'end' };
    var row = cleanRow({
      id: id, title: f.title, date: f.date, start: start, end: end, place: f.place, note: f.note,
      repeat: f.repeat, remind: f.remind, createdAt: existing && existing.createdAt > 0 ? existing.createdAt : now, updatedAt: now
    });
    return row ? { row: row } : { error: 'title' };
  }

  /* ── รอบซ้ำ ── */
  /** วันที่ของรอบที่ k (0 = วันตั้งต้น) · ไม่ซ้ำแล้ว k > 0 = null */
  function occurrenceDate(r, k) {
    var p = parts(r && r.date);
    if (!p || k < 0) return null;
    if (!k) return r.date;
    if (r.repeat === 'weekly') return addDays(r.date, 7 * k);
    if (r.repeat === 'monthly' || r.repeat === 'yearly') {
      var months = (p.m - 1) + (r.repeat === 'monthly' ? k : 12 * k);
      var y = p.y + Math.floor(months / 12), m = months % 12 + 1;
      return ymdOf(y, m, Math.min(p.d, lastDay(y, m)));
    }
    return null;
  }
  function occAt(r, date) {
    var allDay = !r.start;
    var startMs = atMs(date, r.start);
    var endMs = allDay ? atMs(addDays(date, 1), '') : atMs(date, r.end || r.start);
    return { row: r, date: date, startMs: startMs, endMs: endMs, allDay: allDay };
  }
  /** รอบโดยประมาณก่อนถึงวันนี้ (ไม่ต้องวนตั้งแต่ปีที่เริ่ม) */
  function guessK(r, todayYmd) {
    var p = parts(r.date), t = parts(todayYmd);
    if (!p || !t || todayYmd <= r.date) return 0;
    if (r.repeat === 'weekly') return Math.max(0, Math.floor((atMs(todayYmd, '') - atMs(r.date, '')) / DAY / 7) - 1);
    var months = (t.y - p.y) * 12 + (t.m - p.m);
    if (r.repeat === 'monthly') return Math.max(0, months - 1);
    if (r.repeat === 'yearly') return Math.max(0, Math.floor(months / 12) - 1);
    return 0;
  }
  /** รอบแรกที่ยังไม่จบ ณ now → { row, date, startMs, endMs, allDay, k (ลำดับรอบ) } หรือ null */
  function nextOcc(r, now) {
    if (!r || !parts(r.date)) return null;
    for (var k = guessK(r, thaiYmd(now)), i = 0; i < 60; k++, i++) {
      var d = occurrenceDate(r, k);
      if (!d) return null;
      var o = occAt(r, d);
      if (o.endMs > now) { o.k = k; return o; }
    }
    return null;
  }
  function upcoming(rows, now) {
    var out = [];
    clean(rows).forEach(function (r) { var o = nextOcc(r, now); if (o) out.push(o); });
    return out.sort(function (a, b) { return a.startMs - b.startMs || a.endMs - b.endMs; });
  }
  /** นัดไม่ซ้ำที่จบแล้ว ใหม่สุดก่อน (นัดซ้ำมีรอบถัดไปเสมอ จึงไม่อยู่ที่นี่) */
  function past(rows, now) {
    var out = [];
    clean(rows).forEach(function (r) {
      if (r.repeat) return;
      var o = occAt(r, r.date);
      if (o.endMs <= now) out.push(o);
    });
    return out.sort(function (a, b) { return b.startMs - a.startMs; });
  }

  /* ── หน้าวันนี้ ("ต้องทำวันนี้") ── */
  function homeTodos(rows, now) {
    var today = thaiYmd(now), tomorrow = addDays(today, 1), out = [];
    upcoming(rows, now).forEach(function (o) {
      var day = o.date === today ? 'today' : o.date === tomorrow ? 'tomorrow' : '';
      if (!day) return;
      var frac = o.allDay ? 0 : (o.startMs - atMs(o.date, '')) / DAY;
      out.push({
        kind: 'appt', id: o.row.id, title: o.row.title, place: o.row.place, date: o.date, start: o.row.start, end: o.row.end,
        allDay: o.allDay, day: day, urgency: day === 'today' ? 'warn' : 'info', sort: (day === 'today' ? 0 : 1) + frac
      });
    });
    return out;
  }

  /* ── การเตือน ── */
  function remindOf(r) {
    var v = r && r.remind;
    if (v === 'none') return 'none';
    if (!r.start) return v === 'at' || v === '1d' ? v : '1d';
    return LEAD_MIN.hasOwnProperty(v) ? v : '1h';
  }
  /** เวลาเตือนของรอบวันที่ date · ไม่เตือน = null · ทั้งวัน = 08:00 ไทยของวันนั้น/วันก่อน */
  function remindAt(r, date) {
    var k = remindOf(r);
    if (k === 'none') return null;
    if (!r.start) { var p = parts(date); return Date.UTC(p.y, p.m - 1, p.d - (k === '1d' ? 1 : 0), 1, 0); }
    return atMs(date, r.start) - LEAD_MIN[k] * MIN;
  }
  function thDate(ymd) { var p = parts(ymd); return p.d + ' ' + TH_MONTHS[p.m - 1] + ' ' + (p.y + 543); }
  /** รายการ TanotPush.setReminders('appts', …) — ชุดเต็ม เรียงตามเวลาเตือน */
  function reminders(rows, now) {
    var out = [], limit = now + HORIZON_DAYS * DAY;
    clean(rows).forEach(function (r) {
      var first = nextOcc(r, now);
      if (!first || remindOf(r) === 'none') return;
      for (var k = first.k, n = 0; n < MAX_OCC; k++) {
        var d = occurrenceDate(r, k);
        if (!d || atMs(d, '') > limit) break;
        n++;
        var due = remindAt(r, d);
        if (due == null || due <= now) continue;
        var when = thDate(d) + (r.start ? ' ' + r.start + (r.end ? '–' + r.end : '') : '');
        out.push({ id: r.id + '|' + d, title: r.title, body: [when, r.place].filter(Boolean).join(' · '), url: 'appointments.html', due_at: due, kind: 'push' });
        if (!r.repeat) break;
      }
    });
    return out.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, MAX_REMINDERS);
  }

  return {
    REPEATS: REPEATS, REMINDS: REMINDS,
    thaiYmd: thaiYmd, atMs: atMs, addDays: addDays, validTime: validTime,
    clean: clean, make: make, occurrenceDate: occurrenceDate, nextOcc: nextOcc, upcoming: upcoming, past: past,
    homeTodos: homeTodos, remindOf: remindOf, remindAt: remindAt, reminders: reminders
  };
});
