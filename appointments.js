/* ══════════════════════════════════════════════════════════════════
   Tanot — นัดหมาย (appointments.html) · ส่วนแสดงผล
   ตรรกะ (รอบซ้ำ/นัดที่ยังไม่ถึง/เวลาเตือน) อยู่ใน appt-calc.js (window.ApptCalc) — ไฟล์นี้อ่าน/เขียน storage + วาดหน้า
   ข้อมูล: localStorage['tanot:appts:items'] (sync list idField id — รูปแบบอธิบายที่หัว appt-calc.js)
   เตือน: TanotPush.setReminders('appts', ApptCalc.reminders(...)) ชุดเต็มทุกครั้งที่วาดหน้า
   #new = เปิดฟอร์มเพิ่มนัด (คำสั่ง "เพิ่มนัด" ของ palette)
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  window.TANOT_NO_RELOAD_BAR = true; // วาดใหม่เองเมื่อ TanotData.onChange — ไม่รีเซ็ตฟอร์มที่เปิดอยู่
  window.OME_PAGE_LIVE_LANG = true;

  var A = window.ApptCalc, ICS = window.IcsCalc, TD = window.TanotData, I18N = window.OME_I18N;
  var KEY = 'tanot:appts:items';
  var T = I18N ? I18N.scope('appt', {
    th: {
      title: 'นัดหมาย | Tanot', h1: 'นัดหมาย', add: 'เพิ่มนัด', addTitle: 'เพิ่มนัด', editTitle: 'แก้ไขนัด',
      fTitle: 'หัวข้อ', fDate: 'วันที่', fStart: 'เวลาเริ่ม', fEnd: 'เวลาจบ', fPlace: 'สถานที่', fRepeat: 'ซ้ำ', fRemind: 'เตือน', fNote: 'โน้ต',
      del: 'ลบ', cancel: 'ยกเลิก', save: 'บันทึก', edit: 'แก้ไข',
      'rp.': 'ไม่ซ้ำ', 'rp.weekly': 'ทุกสัปดาห์', 'rp.monthly': 'ทุกเดือน', 'rp.yearly': 'ทุกปี',
      'rm.': 'ค่าเริ่มต้น', 'rm.none': 'ไม่เตือน', 'rm.at': 'ตรงเวลา', 'rm.15m': 'ก่อน 15 นาที', 'rm.1h': 'ก่อน 1 ชั่วโมง', 'rm.1d': 'ก่อน 1 วัน',
      'rmAllDay.': 'ค่าเริ่มต้น (08:00 วันก่อน)', 'rmAllDay.at': '08:00 วันนั้น', 'rmAllDay.1d': '08:00 วันก่อน',
      'rmTimed.': 'ค่าเริ่มต้น (ก่อน 1 ชั่วโมง)',
      today: 'วันนี้', tomorrow: 'พรุ่งนี้', allDay: 'ทั้งวัน', empty: 'ยังไม่มีนัดที่จะถึง', past: 'ผ่านไปแล้ว ({n})',
      errTitle: 'ใส่หัวข้อของนัด', errDate: 'เลือกวันที่', errStart: 'ใส่เวลาเริ่มก่อนเวลาจบ', errEnd: 'เวลาจบต้องหลังเวลาเริ่ม',
      saved: 'บันทึกนัดแล้ว', deleted: 'ลบนัดแล้ว', confirmDel: 'ลบนัด "{t}"?', delOk: 'ลบนัด',
      icsBtn: 'นำเข้า .ics', icsTitle: 'นำเข้านัดจากไฟล์ .ics', icsAll: 'เลือกทั้งหมด', icsGo: 'นำเข้า {n} นัด',
      icsSum: 'พบ {n} นัด · ใหม่ {fresh} · มีอยู่แล้ว {dup}', icsSkip: 'ข้าม {n} (ยกเลิก {cancelled} · ผ่านไปแล้ว {past} · ไม่รองรับ {unsupported} · อ่านไม่ได้ {invalid} · เกินเพดาน {over})',
      icsDup: 'มีอยู่แล้ว', icsMulti: 'ข้ามวัน — เก็บเฉพาะวันเริ่ม', icsExp: 'รอบของนัดซ้ำ',
      icsNone: 'ไม่มีนัดที่นำเข้าได้ในไฟล์นี้', icsNotIcs: 'ไม่ใช่ไฟล์ .ics', icsSize: 'ไฟล์ใหญ่เกิน 2 MB หรืออ่านไม่ได้', icsRead: 'อ่านไฟล์ไม่สำเร็จ',
      icsDone: 'นำเข้า {n} นัดแล้ว', icsOver: 'นำเข้า {n} นัด — เต็มเพดาน 500 นัด ข้าม {over}'
    },
    en: {
      title: 'Appointments | Tanot', h1: 'Appointments', add: 'Add appointment', addTitle: 'Add appointment', editTitle: 'Edit appointment',
      fTitle: 'Title', fDate: 'Date', fStart: 'Start time', fEnd: 'End time', fPlace: 'Place', fRepeat: 'Repeat', fRemind: 'Reminder', fNote: 'Note',
      del: 'Delete', cancel: 'Cancel', save: 'Save', edit: 'Edit',
      'rp.': 'Does not repeat', 'rp.weekly': 'Every week', 'rp.monthly': 'Every month', 'rp.yearly': 'Every year',
      'rm.': 'Default', 'rm.none': 'No reminder', 'rm.at': 'At start time', 'rm.15m': '15 minutes before', 'rm.1h': '1 hour before', 'rm.1d': '1 day before',
      'rmAllDay.': 'Default (08:00 the day before)', 'rmAllDay.at': '08:00 on the day', 'rmAllDay.1d': '08:00 the day before',
      'rmTimed.': 'Default (1 hour before)',
      today: 'Today', tomorrow: 'Tomorrow', allDay: 'All day', empty: 'No upcoming appointments', past: 'Past ({n})',
      errTitle: 'Enter a title', errDate: 'Pick a date', errStart: 'Enter a start time before the end time', errEnd: 'The end time must be after the start time',
      saved: 'Appointment saved', deleted: 'Appointment deleted', confirmDel: 'Delete "{t}"?', delOk: 'Delete appointment',
      icsBtn: 'Import .ics', icsTitle: 'Import appointments from a .ics file', icsAll: 'Select all', icsGo: 'Import {n}',
      icsSum: '{n} found · {fresh} new · {dup} already here', icsSkip: 'Skipped {n} (cancelled {cancelled} · past {past} · unsupported {unsupported} · unreadable {invalid} · over the limit {over})',
      icsDup: 'Already here', icsMulti: 'Multi-day — only the start day is kept', icsExp: 'Occurrence of a repeating event',
      icsNone: 'Nothing in this file can be imported', icsNotIcs: 'This is not a .ics file', icsSize: 'The file is over 2 MB or unreadable', icsRead: 'Could not read the file',
      icsDone: 'Imported {n}', icsOver: 'Imported {n} — the 500 limit is full, skipped {over}'
    }
  }) : function (k) { return k; };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }
  function newId() { return 'ap-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* ── storage: อ่านสดทุกครั้ง · เขียน getItem → แก้ → setItem (tanot-data รู้ว่าหน้านี้เห็นแถวของอีกเครื่องแล้ว ลบแล้วไม่ถูก merge กลับ) ── */
  function load() {
    var v = TD && TD.read ? TD.read(KEY, []) : null;
    if (v == null) { try { v = JSON.parse(localStorage.getItem(KEY)); } catch (e) { v = null; } }
    return A.clean(v);
  }
  function mutate(fn) {
    var cur = null;
    try { cur = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    localStorage.setItem(KEY, JSON.stringify(fn(Array.isArray(cur) ? cur : [])));
  }

  /* ── ข้อความวันที่/เวลา ── */
  function dayLabel(ymd, now) {
    var today = A.thaiYmd(now);
    if (ymd === today) return T('today');
    if (ymd === A.addDays(today, 1)) return T('tomorrow');
    var d = new Date(A.atMs(ymd, '12:00'));
    var opt = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' };
    if (ymd.slice(0, 4) !== today.slice(0, 4)) opt.year = 'numeric';
    return I18N ? I18N.date(d, opt) : ymd;
  }
  function timeText(r) { return r.start ? r.start + (r.end ? '–' + r.end : '') : T('allDay'); }
  function rowHtml(o, withDate, now) {
    var r = o.row;
    var meta = ['<span class="when">' + esc(timeText(r)) + '</span>'];
    if (withDate) meta.push('<span class="when">' + esc(dayLabel(o.date, now)) + '</span>');
    if (r.place) meta.push('<span data-i18n-skip>' + esc(r.place) + '</span>');
    if (r.repeat) meta.push('<span class="when">' + esc(T('rp.' + r.repeat)) + '</span>');
    return '<div class="list-row" data-id="' + esc(r.id) + '"><span class="lead">' + icon(r.start ? 'clock' : 'calendar') + '</span>' +
      '<div class="grow"><div class="title" data-i18n-skip>' + esc(r.title) + '</div>' +
      '<div class="meta">' + meta.join(' · ') + '</div></div>' +
      '<div class="end"><button class="btn sm icon" type="button" data-act="edit" aria-label="' + esc(T('edit')) + '">' + icon('pencil') + '</button></div></div>';
  }

  function render() {
    var rows = load(), now = Date.now();
    if (window.TanotPush) window.TanotPush.setReminders('appts', A.reminders(rows, now));
    var up = A.upcoming(rows, now);
    if (!up.length) {
      $('upcoming').innerHTML = '<div class="empty compact">' + icon('calendar') + '<p>' + esc(T('empty')) + '</p>' +
        '<button class="btn" type="button" data-act="add">' + icon('plus') + esc(T('add')) + '</button></div>';
    } else {
      var html = '', cur = null;
      up.forEach(function (o) {
        if (o.date !== cur) {
          if (cur !== null) html += '</div></div>';
          cur = o.date;
          html += '<div class="appt-day" data-date="' + o.date + '"><h2 class="sub-head">' + esc(dayLabel(o.date, now)) + '</h2><div class="list plain">';
        }
        html += rowHtml(o, false, now);
      });
      $('upcoming').innerHTML = html + '</div></div>';
    }
    var past = A.past(rows, now);
    $('pastBox').hidden = !past.length;
    $('pastSum').textContent = T('past', { n: past.length });
    $('pastList').innerHTML = past.map(function (o) { return rowHtml(o, true, now); }).join('');
  }

  /* ── ฟอร์ม ── */
  var dlg = $('dlg'), editing = null;
  function fillSelect(sel, values, prefix, value) {
    sel.innerHTML = values.map(function (v) { return '<option value="' + v + '">' + esc(T(prefix + v)) + '</option>'; }).join('');
    sel.value = values.indexOf(value) >= 0 ? value : '';
  }
  function fillRemind(value) {
    var allDay = !$('fStart').value;
    var vals = allDay ? ['', 'none', 'at', '1d'] : ['', 'none', 'at', '15m', '1h', '1d'];
    var cur = value != null ? value : $('fRemind').value;
    var sel = $('fRemind');
    sel.innerHTML = vals.map(function (v) {
      var key = v === '' ? (allDay ? 'rmAllDay.' : 'rmTimed.') : (allDay && v !== 'none' ? 'rmAllDay.' + v : 'rm.' + v);
      return '<option value="' + v + '">' + esc(T(key)) + '</option>';
    }).join('');
    sel.value = vals.indexOf(cur) >= 0 ? cur : '';
  }
  function setErr(msg, field) {
    $('fMsg').textContent = msg || '';
    ['fTitle', 'fDate', 'fStart', 'fEnd'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
    if (field) { $(field).setAttribute('aria-invalid', 'true'); $(field).focus(); }
  }
  function open(rec) {
    editing = rec || null;
    var r = rec || { title: '', date: A.thaiYmd(Date.now()), start: '', end: '', place: '', note: '', repeat: '', remind: '' };
    $('dTitle').textContent = T(rec ? 'editTitle' : 'addTitle');
    $('fTitle').value = r.title; $('fDate').value = r.date; $('fStart').value = r.start; $('fEnd').value = r.end;
    $('fPlace').value = r.place; $('fNote').value = r.note;
    fillSelect($('fRepeat'), A.REPEATS, 'rp.', r.repeat);
    fillRemind(r.remind);
    $('fDel').hidden = !rec;
    setErr('');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    $('fTitle').focus();
  }
  function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  $('fStart').addEventListener('change', function () { fillRemind(null); });
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = { title: $('fTitle').value, date: $('fDate').value, start: $('fStart').value, end: $('fEnd').value,
      place: $('fPlace').value, note: $('fNote').value, repeat: $('fRepeat').value, remind: $('fRemind').value };
    var res = A.make(form, Date.now(), editing ? editing.id : newId(), editing);
    if (res.error) {
      var map = { title: ['errTitle', 'fTitle'], date: ['errDate', 'fDate'], start: ['errStart', 'fStart'], end: ['errEnd', 'fEnd'] }[res.error];
      setErr(T(map[0]), map[1]);
      return;
    }
    mutate(function (list) {
      var i = list.findIndex(function (x) { return x && x.id === res.row.id; });
      if (i === -1) list.push(res.row); else list[i] = res.row;
      return list;
    });
    close();
    render();
    if (window.tanotToast) window.tanotToast(T('saved'), 'ok');
  });
  $('fCancel').addEventListener('click', close);
  dlg.addEventListener('close', function () { editing = null; });
  $('fDel').addEventListener('click', function () {
    var rec = editing;
    if (!rec) return;
    var go = window.tanotConfirm ? window.tanotConfirm(T('confirmDel', { t: rec.title }), { danger: true, okLabel: T('delOk') }) : Promise.resolve(true);
    go.then(function (ok) {
      if (!ok) return;
      mutate(function (list) { return list.filter(function (x) { return !x || x.id !== rec.id; }); });
      close();
      render();
      if (window.tanotToast) window.tanotToast(T('deleted'), 'ok');
    });
  });

  /* ── ปุ่มในหน้า ── */
  $('addBtn').addEventListener('click', function () { open(null); });
  document.querySelector('.appt-page').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.getAttribute('data-act') === 'add') { open(null); return; }
    var row = b.closest('[data-id]');
    var rec = row && load().filter(function (x) { return x.id === row.getAttribute('data-id'); })[0];
    if (rec) open(rec);
  });

  /* ── นำเข้า .ics (ตรรกะใน ics-calc.js · ไฟล์อ่านในเบราว์เซอร์เท่านั้น ไม่ส่งออกนอกเครื่อง) ── */
  var icsDlg = $('icsDlg'), icsState = null;
  function icsRender() {
    var st = icsState, now = Date.now();
    var fresh = st.items.filter(function (x) { return !x.dup; });
    var sk = st.skipped, skipN = sk.cancelled + sk.past + sk.unsupported + sk.invalid + sk.over;
    var sum = T('icsSum', { n: st.items.length, fresh: fresh.length, dup: st.items.length - fresh.length });
    if (skipN) sum += ' · ' + T('icsSkip', { n: skipN, cancelled: sk.cancelled, past: sk.past, unsupported: sk.unsupported, invalid: sk.invalid, over: sk.over });
    $('icsSum').textContent = st.items.length ? sum : T('icsNone') + (skipN ? ' · ' + T('icsSkip', { n: skipN, cancelled: sk.cancelled, past: sk.past, unsupported: sk.unsupported, invalid: sk.invalid, over: sk.over }) : '');
    $('icsList').innerHTML = st.items.map(function (x, i) {
      var r = x.row, tags = [];
      if (x.dup) tags.push(T('icsDup'));
      if (x.multi) tags.push(T('icsMulti'));
      if (r.repeat) tags.push(T('rp.' + r.repeat));
      return '<label class="ics-row"><input type="checkbox" data-i="' + i + '"' + (x.on ? ' checked' : '') + (x.dup ? ' disabled' : '') + '>' +
        '<span class="grow"><span class="title" data-i18n-skip>' + esc(r.title) + '</span>' +
        '<span class="meta" style="display:block"><span class="when">' + esc(dayLabel(r.date, now)) + ' ' + esc(timeText(r)) + '</span>' +
        (r.place ? ' · <span data-i18n-skip>' + esc(r.place) + '</span>' : '') + (tags.length ? ' · ' + esc(tags.join(' · ')) : '') + '</span></span></label>';
    }).join('');
    $('icsAllRow').hidden = !fresh.length;
    var n = st.items.filter(function (x) { return x.on; }).length;
    $('icsAll').checked = fresh.length > 0 && n === fresh.length;
    $('icsGo').textContent = T('icsGo', { n: n });
    $('icsGo').disabled = !n;
  }
  function icsOpen(res) {
    var existing = {};
    load().forEach(function (r) { existing[r.id] = 1; });
    icsState = { skipped: res.skipped, items: res.items.map(function (x) { var dup = !!existing[x.row.id]; return { row: x.row, multi: x.multi, dup: dup, on: !dup }; })
      .sort(function (a, b) { return (a.row.date + a.row.start).localeCompare(b.row.date + b.row.start); }) };
    icsRender();
    if (typeof icsDlg.showModal === 'function') icsDlg.showModal(); else icsDlg.setAttribute('open', '');
  }
  $('icsBtn').addEventListener('click', function () { $('icsFile').click(); });
  $('icsFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    this.value = '';
    if (!f || !ICS) return;
    if (f.size > ICS.MAX_BYTES) { if (window.tanotToast) window.tanotToast(T('icsSize'), 'err'); return; }
    f.text().then(function (txt) {
      var res = ICS.parse(txt, Date.now());
      if (res.error) { if (window.tanotToast) window.tanotToast(T(res.error === 'size' ? 'icsSize' : 'icsNotIcs'), 'err'); return; }
      icsOpen(res);
    }, function () { if (window.tanotToast) window.tanotToast(T('icsRead'), 'err'); });
  });
  $('icsList').addEventListener('change', function (e) {
    var i = e.target.getAttribute('data-i');
    if (i == null || !icsState) return;
    icsState.items[+i].on = e.target.checked;
    icsRender();
  });
  $('icsAll').addEventListener('change', function () {
    var on = this.checked;
    icsState.items.forEach(function (x) { if (!x.dup) x.on = on; });
    icsRender();
  });
  $('icsCancel').addEventListener('click', function () { if (icsDlg.close) icsDlg.close(); else icsDlg.removeAttribute('open'); });
  icsDlg.addEventListener('close', function () { icsState = null; });
  $('icsForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!icsState) return;
    var picked = icsState.items.filter(function (x) { return x.on; }).map(function (x) { return x.row; });
    var out = null;
    mutate(function (list) { out = ICS.merge(list, picked); return out.list; });
    if (icsDlg.close) icsDlg.close(); else icsDlg.removeAttribute('open');
    render();
    if (window.tanotToast && out) window.tanotToast(out.over ? T('icsOver', { n: out.added, over: out.over }) : T('icsDone', { n: out.added }), 'ok');
  });

  render();
  if (location.hash === '#new') {
    history.replaceState(null, '', location.pathname + location.search);
    open(null);
  }
  window.addEventListener('hashchange', function () { // palette "เพิ่มนัด" ขณะอยู่หน้านี้
    if (location.hash !== '#new') return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!dlg.open) open(null);
  });
  if (window.OME_LANG) window.OME_LANG.onChange(function () { if (!dlg.open && !icsDlg.open) render(); });
  if (TD && TD.onChange) TD.onChange(function (keys) { if ((!keys || keys.indexOf(KEY) !== -1) && !dlg.open && !icsDlg.open) render(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !dlg.open && !icsDlg.open) render(); });
  setInterval(function () { if (!dlg.open && !icsDlg.open && document.visibilityState === 'visible') render(); }, 60000); // นัดที่จบแล้วย้ายไป "ผ่านไปแล้ว"
})();
