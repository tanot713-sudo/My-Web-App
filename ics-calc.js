/* ══════════════════════════════════════════════════════════════════
   Tanot — นำเข้า .ics → นัดหมาย: ตรรกะล้วน (ไม่มี DOM/storage) · UMD — window.IcsCalc ในหน้า, require() ใน tests/appointments.spec.js
   ใช้ ApptCalc (appt-calc.js) ตรวจทุกแถวก่อนส่งออก · appointments.js ใช้ parse() + merge() เท่านั้น ไม่มีกฎ ics ของตัวเอง
   ไฟล์อ่านในเบราว์เซอร์เท่านั้น — ไม่มีการส่งเนื้อหาออกนอกเครื่อง

   กฎที่เจ้าของตัดสิน (ROADMAP แถว 15b):
   • RRULE ธรรมดา (WEEKLY/MONTHLY/YEARLY ไม่มี COUNT/UNTIL/INTERVAL>1/EXDATE/ข้อยกเว้นของรอบ, BYDAY/BYMONTHDAY ที่ตรงกับวันเริ่มต้น) → นัดซ้ำ 1 แถว
     อย่างอื่น (DAILY, INTERVAL>1, BYDAY หลายวัน/ลำดับที่ n, COUNT, UNTIL, EXDATE, มีรอบที่ถูกแก้) → แตกเป็นนัดเดี่ยวตั้งแต่วันนี้ภายใน 90 วัน ≤ 30 แถวต่อ VEVENT
     FREQ รายชั่วโมง/นาที/วินาที, BYSETPOS ฯลฯ ที่ไม่รู้จัก = ข้าม (นับใน skipped.unsupported)
   • นัดที่จบแล้วไม่นำเข้า · STATUS:CANCELLED ข้าม · ไฟล์ ≤ 2 MB · ≤ 500 นัดต่อครั้ง
   • เวลา: ...Z และ TZID (IANA ผ่าน Intl) → เวลาไทย · TZID ที่ไม่รู้จัก/เวลา floating = เวลาไทย · นัดข้ามวัน = เก็บวันเริ่ม ตัดเวลาจบ (multi: true)
   • id ตายตัวจาก UID (+RECURRENCE-ID / วันที่ของรอบที่แตก) → นำเข้าซ้ำ = แถวเดิม · remind ว่าง (ค่าเริ่มต้นของเว็บ ไม่อ่าน VALARM)
   shortcut: กฎซ้ำคิดบนวันที่ไทยของวันเริ่ม และรอบที่แตกใช้เวลาไทยเดิมของวันเริ่ม (โซนที่มี DST/ต่างวันกับไทยเวลาจะเพี้ยนได้) — อัปเกรดเมื่อมีไฟล์จริงที่เพี้ยน
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./appt-calc.js'));
  else root.IcsCalc = factory(root.ApptCalc);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';

  var TZ = 7 * 3600000, DAY = 86400000;
  var MAX_BYTES = 2 * 1024 * 1024, MAX_ITEMS = 500, MAX_ROWS = 500, MAX_PER_EVENT = 30, WINDOW_DAYS = 90, MAX_SCAN_DAYS = 20000;
  var WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymdOf(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function dnOf(ymd) { var p = ymd.split('-'); return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY); }
  function ymdFromDn(dn) { var d = new Date(dn * DAY); return ymdOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }

  /** แฮช 53 บิต (cyrb53) → base36 · ใช้ทำ id ตายตัวจาก UID */
  function hash(s) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  /* ── อ่านบรรทัด ── */
  function splitOutside(s, ch) { // แยกที่ ch นอกเครื่องหมายคำพูด
    var out = [], cur = '', q = false;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === '"') q = !q;
      if (c === ch && !q) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  }
  function parseLine(raw) {
    var q = false, at = -1;
    for (var i = 0; i < raw.length; i++) {
      if (raw[i] === '"') q = !q;
      else if (raw[i] === ':' && !q) { at = i; break; }
    }
    if (at < 1) return null;
    var head = splitOutside(raw.slice(0, at), ';'), params = {};
    for (var k = 1; k < head.length; k++) {
      var eq = head[k].indexOf('=');
      if (eq > 0) params[head[k].slice(0, eq).toUpperCase()] = head[k].slice(eq + 1).replace(/^"|"$/g, '');
    }
    return { name: head[0].toUpperCase(), params: params, value: raw.slice(at + 1) };
  }
  function unescapeText(s) {
    return String(s).replace(/\\([nN,;\\])/g, function (_, c) { return c === 'n' || c === 'N' ? '\n' : c; });
  }
  /** → [{ props: {NAME: [{params,value}]} }] ของ VEVENT (ชั้นนอกสุด — VALARM ฯลฯ ที่ซ้อนข้างในไม่ปนเข้ามา) */
  function readEvents(text) {
    var lines = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    var events = [], cur = null, depth = 0;
    lines.forEach(function (raw) {
      var p = parseLine(raw);
      if (!p) return;
      if (p.name === 'BEGIN') {
        if (cur) depth++;
        else if (p.value.toUpperCase() === 'VEVENT') { cur = { props: {} }; depth = 0; }
      } else if (p.name === 'END') {
        if (!cur) return;
        if (depth > 0) depth--; else { events.push(cur); cur = null; }
      } else if (cur && depth === 0) {
        (cur.props[p.name] = cur.props[p.name] || []).push(p);
      }
    });
    return events;
  }

  /* ── เวลา ── */
  var fmtCache = {};
  function offsetMs(zone, ms) {
    var f = fmtCache[zone] = fmtCache[zone] || new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
    });
    var o = {};
    f.formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = +p.value; });
    return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - Math.floor(ms / 1000) * 1000;
  }
  function localToUtc(zone, y, m, d, h, mi, s) {
    var guess = Date.UTC(y, m - 1, d, h, mi, s);
    if (!zone) return guess - TZ;
    try {
      var u = guess - offsetMs(zone, guess);
      return guess - offsetMs(zone, u);
    } catch (e) { return guess - TZ; } // TZID ที่ไม่รู้จัก = เวลาไทย
  }
  /** ค่า DATE / DATE-TIME → { allDay, ymd, ms (ทันที UTC) } หรือ null */
  function parseWhen(p) {
    if (!p) return null;
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i.exec(String(p.value).trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
    if (m[4] == null || String(p.params.VALUE || '').toUpperCase() === 'DATE') return { allDay: true, ymd: ymdOf(y, mo, d), ms: NaN };
    var h = +m[4], mi = +m[5], s = +(m[6] || 0);
    if (h > 23 || mi > 59 || s > 60) return null;
    var ms = m[7] ? Date.UTC(y, mo - 1, d, h, mi, s) : localToUtc(p.params.TZID, y, mo, d, h, mi, s);
    return { allDay: false, ymd: null, ms: ms };
  }
  function thai(ms) {
    var d = new Date(ms + TZ);
    return { ymd: ymdOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), hm: pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) };
  }
  function parseDuration(v) {
    var m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(String(v).trim());
    if (!m) return null;
    var ms = ((+m[2] || 0) * 7 + (+m[3] || 0)) * DAY + (+m[4] || 0) * 3600000 + (+m[5] || 0) * 60000 + (+m[6] || 0) * 1000;
    return m[1] === '-' ? -ms : ms;
  }
  /** เวลาของนัด: { date, start, end, allDay, multi, startMs, endMs } (เวลาไทย) หรือ null */
  function timing(props) {
    var s = parseWhen((props.DTSTART || [])[0]);
    if (!s) return null;
    var e = parseWhen((props.DTEND || [])[0]), dur = props.DURATION ? parseDuration(props.DURATION[0].value) : null;
    if (s.allDay) {
      var days = 1;
      if (e && e.allDay) days = dnOf(e.ymd) - dnOf(s.ymd);
      else if (dur != null) days = Math.round(dur / DAY);
      return { date: s.ymd, start: '', end: '', allDay: true, multi: days > 1, startMs: A.atMs(s.ymd, ''), endMs: A.atMs(s.ymd, '') + Math.max(1, days) * DAY };
    }
    var st = thai(s.ms), endMs = e && !e.allDay ? e.ms : dur != null ? s.ms + dur : null;
    var en = endMs != null && endMs > s.ms ? thai(endMs) : null;
    var multi = !!en && en.ymd !== st.ymd;
    return { date: st.ymd, start: st.hm, end: en && !multi ? en.hm : '', allDay: false, multi: multi, startMs: s.ms, endMs: en ? endMs : s.ms };
  }

  /* ── RRULE ── */
  function parseRule(v, startYmd) {
    var o = { freq: '', interval: 1, count: 0, until: '', byday: [], bymonthday: [], bymonth: [] };
    var ok = true;
    String(v).split(';').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 1) return;
      var k = kv.slice(0, i).toUpperCase(), val = kv.slice(i + 1);
      if (k === 'FREQ') o.freq = val.toUpperCase();
      else if (k === 'INTERVAL') o.interval = Math.max(1, parseInt(val, 10) || 1);
      else if (k === 'COUNT') o.count = Math.max(0, parseInt(val, 10) || 0);
      else if (k === 'UNTIL') {
        var w = parseWhen({ value: val, params: {} });
        o.until = !w ? '' : w.allDay ? w.ymd : thai(w.ms).ymd;
      } else if (k === 'BYDAY') {
        val.split(',').forEach(function (t) {
          var m = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(t.trim());
          if (m) o.byday.push({ n: m[1] ? parseInt(m[1], 10) : 0, wd: WD[m[2].toUpperCase()] }); else ok = false;
        });
      } else if (k === 'BYMONTHDAY') o.bymonthday = val.split(',').map(Number).filter(function (n) { return n && Math.abs(n) <= 31; });
      else if (k === 'BYMONTH') o.bymonth = val.split(',').map(Number).filter(function (n) { return n >= 1 && n <= 12; });
      else if (k !== 'WKST') ok = false; // BYSETPOS ฯลฯ
    });
    if (['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].indexOf(o.freq) < 0) ok = false;
    o.ok = ok;
    return o;
  }
  function wdOf(dn) { return new Date(dn * DAY).getUTCDay(); }
  function simple(r, startYmd) {
    if (r.count || r.until || r.interval !== 1 || r.freq === 'DAILY') return false;
    var p = startYmd.split('-').map(Number), wd = wdOf(dnOf(startYmd));
    if (r.freq === 'WEEKLY') return !r.bymonthday.length && !r.bymonth.length && (!r.byday.length || (r.byday.length === 1 && !r.byday[0].n && r.byday[0].wd === wd));
    if (r.byday.length) return false;
    if (r.freq === 'MONTHLY') return !r.bymonth.length && (!r.bymonthday.length || (r.bymonthday.length === 1 && r.bymonthday[0] === p[2]));
    return (!r.bymonth.length || (r.bymonth.length === 1 && r.bymonth[0] === p[1])) && (!r.bymonthday.length || (r.bymonthday.length === 1 && r.bymonthday[0] === p[2]));
  }
  function dayMatches(r, dn, dn0, y0, m0, d0) {
    var dt = new Date(dn * DAY), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate(), wd = dt.getUTCDay(), ld = lastDay(y, m);
    if (r.bymonth.length && r.bymonth.indexOf(m) < 0) return false;
    function nth(b) {
      if (b.wd !== wd) return false;
      if (!b.n) return true;
      return b.n > 0 ? Math.ceil(d / 7) === b.n : Math.ceil((ld - d + 1) / 7) === -b.n;
    }
    function monthDay(v) { return v > 0 ? d === v : d === ld + 1 + v; }
    function inMonthRule() {
      if (r.bymonthday.length) return r.bymonthday.some(monthDay);
      if (r.byday.length) return r.byday.some(nth);
      return d === d0;
    }
    if (r.freq === 'DAILY') {
      if ((dn - dn0) % r.interval) return false;
      if (r.bymonthday.length && !r.bymonthday.some(monthDay)) return false;
      if (r.byday.length && !r.byday.some(function (b) { return b.wd === wd; })) return false;
      return true;
    }
    if (r.freq === 'WEEKLY') {
      var ws0 = dn0 - ((wdOf(dn0) + 6) % 7); // สัปดาห์เริ่มวันจันทร์ shortcut: ไม่อ่าน WKST
      if (Math.floor((dn - ws0) / 7) % r.interval) return false;
      return r.byday.length ? r.byday.some(function (b) { return b.wd === wd; }) : wd === wdOf(dn0);
    }
    if (r.freq === 'MONTHLY') return ((y - y0) * 12 + (m - m0)) % r.interval === 0 && inMonthRule();
    if (((y - y0)) % r.interval) return false;
    return (r.bymonth.length || m === m0) && inMonthRule();
  }
  /** วันที่ (เวลาไทย) ของรอบที่ยังไม่จบ ภายใน 90 วัน ≤ 30 รอบ */
  function expand(r, t, excluded, now) {
    var today = A.thaiYmd(now), dn0 = dnOf(t.date), from = Math.max(dn0, dnOf(today)), to = from + WINDOW_DAYS;
    var p = t.date.split('-').map(Number), out = [], seen = 0, durMs = t.endMs - t.startMs;
    var untilDn = r.until ? dnOf(r.until) : Infinity;
    for (var dn = dn0, i = 0; dn <= to && dn <= untilDn && i < MAX_SCAN_DAYS && out.length < MAX_PER_EVENT; dn++, i++) {
      if (!dayMatches(r, dn, dn0, p[0], p[1], p[2])) continue;
      seen++;
      if (r.count && seen > r.count) break;
      var date = ymdFromDn(dn);
      if (excluded[date]) continue;
      var startMs = t.allDay ? A.atMs(date, '') : A.atMs(date, t.start);
      if (t.allDay ? startMs + DAY <= now : startMs + durMs <= now) continue;
      out.push(date);
    }
    return out;
  }

  /* ── ประกอบ ── */
  function one(ev, now) {
    var f = function (k) { return ev.props[k] ? unescapeText(ev.props[k][0].value) : ''; };
    return { title: f('SUMMARY'), place: f('LOCATION'), note: f('DESCRIPTION') };
  }
  function mkRow(id, text, t, date, repeat, now) {
    var r = A.clean([{ v: 1, id: id, title: text.title, date: date, start: t.start, end: t.end, place: text.place, note: text.note, repeat: repeat, remind: '', createdAt: now, updatedAt: now }])[0];
    return r || null;
  }
  /**
   * parse(text, now) → { error: 'size'|'notIcs'|'' , items: [{ row, multi, expanded }],
   *   skipped: { cancelled, past, invalid, unsupported, over } }
   */
  function parse(text, now) {
    var res = { error: '', items: [], skipped: { cancelled: 0, past: 0, invalid: 0, unsupported: 0, over: 0 } };
    if (typeof text !== 'string' || text.length > MAX_BYTES) { res.error = 'size'; return res; }
    if (!/BEGIN:VCALENDAR/i.test(text)) { res.error = 'notIcs'; return res; }
    var events = readEvents(text), sk = res.skipped, seen = {};
    // ข้อยกเว้นของรอบ: UID → { 'YYYY-MM-DD': true } จาก RECURRENCE-ID ของ VEVENT ที่แก้เฉพาะรอบ
    var overrides = {};
    events.forEach(function (ev) {
      var rid = ev.props['RECURRENCE-ID'], uid = ev.props.UID && ev.props.UID[0].value;
      if (!rid || !uid) return;
      var w = parseWhen(rid[0]);
      if (w) (overrides[uid] = overrides[uid] || {})[w.allDay ? w.ymd : thai(w.ms).ymd] = true;
    });
    function push(item) {
      if (seen[item.row.id]) return;
      if (res.items.length >= MAX_ITEMS) { sk.over++; return; }
      seen[item.row.id] = 1;
      res.items.push(item);
    }
    events.forEach(function (ev) {
      var status = ev.props.STATUS && ev.props.STATUS[0].value.trim().toUpperCase();
      if (status === 'CANCELLED') { sk.cancelled++; return; }
      var t = timing(ev.props), uid = ev.props.UID ? ev.props.UID[0].value : '';
      if (!t) { sk.invalid++; return; }
      var text = one(ev), rid = ev.props['RECURRENCE-ID'];
      if (!uid) uid = text.title + '|' + t.date + '|' + t.start; // ไม่มี UID: ใช้เนื้อหาเป็นคีย์ตายตัว
      var base = 'ics-' + hash(uid);
      var rrule = ev.props.RRULE && !rid ? parseRule(ev.props.RRULE[0].value, t.date) : null;
      if (!rrule) {
        var id = rid ? base + '-' + hash(rid[0].value + (rid[0].params.TZID || '')) : base;
        if (t.endMs <= now) { sk.past++; return; }
        var row = mkRow(id, text, t, t.date, '', now);
        if (!row) { sk.invalid++; return; }
        push({ row: row, multi: t.multi, expanded: false });
        return;
      }
      if (!rrule.ok) { sk.unsupported++; return; }
      var excluded = {}, own = overrides[uid] || {};
      Object.keys(own).forEach(function (k) { excluded[k] = true; });
      (ev.props.EXDATE || []).forEach(function (p) {
        String(p.value).split(',').forEach(function (v) {
          var w = parseWhen({ value: v, params: p.params });
          if (w) excluded[w.allDay ? w.ymd : thai(w.ms).ymd] = true;
        });
      });
      if (simple(rrule, t.date) && !Object.keys(excluded).length) {
        var rep = { WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[rrule.freq];
        var rr = mkRow(base, text, t, t.date, rep, now);
        if (!rr) { sk.invalid++; return; }
        push({ row: rr, multi: t.multi, expanded: false });
        return;
      }
      var dates = expand(rrule, t, excluded, now);
      if (!dates.length) { sk.past++; return; }
      dates.forEach(function (date) {
        var row = mkRow(base + '-' + date.replace(/-/g, ''), text, t, date, '', now);
        if (row) push({ row: row, multi: t.multi, expanded: true }); else sk.invalid++;
      });
    });
    return res;
  }

  /** merge(existing, rows) → { list, added, dup, over } · แถวที่มี id อยู่แล้วไม่ทับ · รวมไม่เกิน 500 แถว */
  function merge(existing, rows) {
    var list = (Array.isArray(existing) ? existing : []).slice(), ids = {}, out = { list: list, added: 0, dup: 0, over: 0 };
    list.forEach(function (r) { if (r && r.id) ids[r.id] = 1; });
    (rows || []).forEach(function (r) {
      if (ids[r.id]) { out.dup++; return; }
      if (list.length >= MAX_ROWS) { out.over++; return; }
      ids[r.id] = 1; list.push(r); out.added++;
    });
    return out;
  }

  return { parse: parse, merge: merge, hash: hash, MAX_BYTES: MAX_BYTES, MAX_ITEMS: MAX_ITEMS };
});
