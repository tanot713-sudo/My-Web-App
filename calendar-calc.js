/* ══════════════════════════════════════════════════════════════════
   calendar-calc.js — ตรรกะล้วนของนัดหมายบนหน้าวันนี้ (ไม่มี DOM/storage) · UMD — window.CalCalc, require() ได้ใน tests/calendar.spec.js
   ROADMAP แถว 15

   ข้อมูลต้นทาง (sync list idField: 'id'):
     tanot:calendar:events  [{ id, title, date (YYYY-MM-DD), allDay, time (HH:MM), endTime (HH:MM), place, remindMin (null|0|15|30|60|1440), createdAt }]
   อ่านร่วม (อ่านอย่างเดียว):
     tanot:reminders:custom [{ id, title, at (ms), createdAt }]
   แจ้งเตือน Web Push:
     TanotPush.setReminders('calendar', CalCalc.reminders(events, nowMs))
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var REMIND_OPTIONS = [null, 0, 15, 30, 60, 1440];
  var DEFAULT_REMIND_MIN = 30;
  var ALLDAY_HOUR = 8; // เวลาฐานของนัดทั้งวัน = 08:00 น. เวลาไทย (UTC+7)
  var ICT_OFFSET_MS = 7 * 3600000;
  var SOON_MS = 2 * 3600000; // ≤ 2 ชม. ใน "ต้องทำวันนี้" = warn

  function str(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function validYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3], dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === mo && dt.getUTCDate() === d;
  }
  function validHm(s) {
    var m = /^(\d{2}):(\d{2})$/.exec(String(s || ''));
    return !!m && +m[1] >= 0 && +m[1] <= 23 && +m[2] >= 0 && +m[2] <= 59;
  }
  function ictYmd(ms) {
    var d = new Date(Number(ms) + ICT_OFFSET_MS);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function ictHm(ms) {
    var d = new Date(Number(ms) + ICT_OFFSET_MS);
    return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  }
  function ictStartMs(ymd, hm) {
    var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
    var tm = /^(\d{2}):(\d{2})$/.exec(hm || '00:00');
    if (!dm || !tm) return NaN;
    return Date.UTC(+dm[1], +dm[2] - 1, +dm[3], +tm[1] - 7, +tm[2], 0, 0);
  }
  function addDaysYmd(ymd, n) {
    var ms = ictStartMs(ymd, '00:00');
    return isFinite(ms) ? ictYmd(ms + n * 86400000) : '';
  }
  function normRemind(v) {
    if (v === undefined) return DEFAULT_REMIND_MIN;
    if (v === null || v === '' || v === false) return null;
    var n = Number(v);
    return REMIND_OPTIONS.indexOf(n) >= 0 ? n : DEFAULT_REMIND_MIN;
  }

  function cleanEvent(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = str(raw.id, 64), title = str(raw.title, 120), date = String(raw.date || '').trim();
    if (!id || !title || !validYmd(date)) return null;
    var allDay = !!raw.allDay;
    var time = allDay ? '' : (validHm(raw.time) ? String(raw.time) : '');
    if (!allDay && !time) return null;
    var endTime = (!allDay && validHm(raw.endTime) && String(raw.endTime) > time) ? String(raw.endTime) : '';
    var place = str(raw.place, 120);
    var remindMin = normRemind(raw.remindMin);
    var createdAt = Number(raw.createdAt) > 0 ? Math.round(Number(raw.createdAt)) : 0;
    return {
      id: id, title: title, date: date, allDay: allDay,
      time: time, endTime: endTime, place: place, remindMin: remindMin, createdAt: createdAt
    };
  }

  function makeEvent(input, nowMs, id) {
    var inp = input || {};
    var title = str(inp.title, 120);
    if (!title) return { error: 'title' };
    var date = String(inp.date || '').trim();
    if (!validYmd(date)) return { error: 'date' };
    var allDay = !!inp.allDay;
    var time = allDay ? '' : String(inp.time || '').trim();
    if (!allDay && !validHm(time)) return { error: 'time' };
    var endTime = allDay ? '' : String(inp.endTime || '').trim();
    if (endTime && (!validHm(endTime) || endTime <= time)) return { error: 'endTime' };
    var row = cleanEvent({
      id: id, title: title, date: date, allDay: allDay,
      time: time, endTime: endTime, place: inp.place,
      remindMin: inp.remindMin, createdAt: inp.createdAt > 0 ? inp.createdAt : nowMs
    });
    return { row: row };
  }

  function eventWindow(ev) {
    if (!ev) return null;
    if (ev.allDay) {
      var s = ictStartMs(ev.date, '00:00');
      return { startMs: s, endMs: s + 86400000 - 1 };
    }
    var startMs = ictStartMs(ev.date, ev.time);
    var endMs = ev.endTime ? ictStartMs(ev.date, ev.endTime) : startMs + 3600000;
    return { startMs: startMs, endMs: endMs };
  }

  function remindAtMs(ev) {
    if (!ev || ev.remindMin == null) return null;
    var baseMs = ev.allDay ? ictStartMs(ev.date, pad2(ALLDAY_HOUR) + ':00') : ictStartMs(ev.date, ev.time);
    return isFinite(baseMs) ? baseMs - ev.remindMin * 60000 : null;
  }

  function reminders(events, nowMs) {
    var out = [], seen = {};
    (Array.isArray(events) ? events : []).forEach(function (raw) {
      var ev = cleanEvent(raw);
      if (!ev || seen[ev.id]) return;
      seen[ev.id] = 1;
      var due = remindAtMs(ev);
      if (due == null || !(due > nowMs)) return;
      var when = ev.allDay ? ev.date : ev.date + ' ' + ev.time;
      out.push({
        id: 'cal:' + ev.id,
        title: ev.title,
        body: ev.place ? when + ' · ' + ev.place : when,
        due_at: due,
        kind: 'push',
        url: 'index.html#agenda'
      });
    });
    return out;
  }

  /** รายการสำหรับกล่อง "นัดหมาย" (วันนี้ + daysAhead วัน) รวมคำเตือนจาก tanot:reminders:custom */
  function agendaItems(events, customReminders, nowMs, daysAhead) {
    var today = ictYmd(nowMs), maxDate = addDaysYmd(today, daysAhead == null ? 7 : daysAhead);
    var out = [], seen = {};
    (Array.isArray(events) ? events : []).forEach(function (raw) {
      var ev = cleanEvent(raw);
      if (!ev || seen[ev.id] || ev.date < today || ev.date > maxDate) return;
      seen[ev.id] = 1;
      var win = eventWindow(ev);
      var past = ev.date === today && !ev.allDay && nowMs > win.endMs;
      out.push({
        id: ev.id, source: 'calendar', title: ev.title, date: ev.date, allDay: ev.allDay,
        time: ev.time, endTime: ev.endTime, place: ev.place, remindMin: ev.remindMin,
        startMs: win.startMs, endMs: win.endMs, past: past, raw: ev
      });
    });
    (Array.isArray(customReminders) ? customReminders : []).forEach(function (r) {
      var at = Number(r && r.at), title = str(r && r.title, 120), id = str(r && r.id, 64);
      if (!id || !title || !isFinite(at) || at < nowMs) return;
      var d = ictYmd(at);
      if (d < today || d > maxDate) return;
      out.push({
        id: id, source: 'reminder', title: title, date: d, allDay: false,
        time: ictHm(at), endTime: '', place: '', remindMin: 0,
        startMs: at, endMs: at, past: false
      });
    });
    return out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return a.startMs - b.startMs;
    });
  }

  /** รายการสำหรับ "ต้องทำวันนี้" — เฉพาะวันนี้ที่ยังไม่จบ (≤ 2 ชม. = warn, อื่นๆ = info) */
  function todayTodos(events, customReminders, nowMs) {
    var today = ictYmd(nowMs), dayStart = ictStartMs(today, '00:00'), out = [];
    agendaItems(events, customReminders, nowMs, 0).forEach(function (item) {
      if (item.date !== today || item.past) return;
      var urg = !item.allDay && (item.startMs - nowMs <= SOON_MS) ? 'warn' : 'info';
      var sort = item.allDay ? 0 : (item.startMs - dayStart) / 86400000;
      out.push({
        id: item.id, source: item.source, title: item.title, allDay: item.allDay,
        time: item.time, endTime: item.endTime, place: item.place,
        startMs: item.startMs, urgency: urg, sort: sort
      });
    });
    return out;
  }

  return {
    REMIND_OPTIONS: REMIND_OPTIONS,
    DEFAULT_REMIND_MIN: DEFAULT_REMIND_MIN,
    ictYmd: ictYmd,
    ictHm: ictHm,
    ictStartMs: ictStartMs,
    addDaysYmd: addDaysYmd,
    cleanEvent: cleanEvent,
    makeEvent: makeEvent,
    eventWindow: eventWindow,
    remindAtMs: remindAtMs,
    reminders: reminders,
    agendaItems: agendaItems,
    todayTodos: todayTodos
  };
});
