// @ts-check
// นัดหมาย (appointments.html / appt-calc.js) — ROADMAP แถว 15
const { test, expect } = require('@playwright/test');
const path = require('path');

const A = require(path.join(__dirname, '..', 'appt-calc.js'));
const H = 3600000, M = 60000;
const NOW = Date.parse('2026-12-11T10:00:00+07:00'); // ศุกร์ 11 ธ.ค. 2026 10:00 เวลาไทย
const th = (s) => Date.parse(s + '+07:00');

function row(o) { return Object.assign({ v: 1, id: 'ap-1', title: 'หมอฟัน', date: '2026-12-11', start: '', end: '', place: '', note: '', repeat: '', remind: '', createdAt: 1, updatedAt: 1 }, o); }

test.describe('appt-calc.js (known-answer)', () => {
  test('thaiYmd / atMs: วันและเวลาไทย ไม่ขึ้นกับ timezone เครื่อง', () => {
    expect(A.thaiYmd(NOW)).toBe('2026-12-11');
    expect(A.thaiYmd(th('2026-12-11T23:59:00'))).toBe('2026-12-11');
    expect(A.thaiYmd(th('2026-12-12T00:00:00'))).toBe('2026-12-12');
    expect(A.atMs('2026-12-11', '14:30')).toBe(th('2026-12-11T14:30:00'));
    expect(A.atMs('2026-12-11', '')).toBe(th('2026-12-11T00:00:00'));
    expect(A.atMs('2026-02-30', '10:00')).toBeNaN();
  });

  test('clean: ทิ้งแถวเสีย · ตัดช่องยาว · end ไม่มี start/ไม่หลัง start ถูกล้าง · ค่าแปลกเป็นค่าเริ่มต้น · id ซ้ำเอาแถวแรก', () => {
    const out = A.clean([
      row({ id: 'a', title: '  ประชุม  ', start: '09:00', end: '10:30', repeat: 'weekly', remind: '15m', place: 'x'.repeat(200) }),
      row({ id: 'b', title: '' }),
      row({ id: 'c', date: '2026-13-01' }),
      row({ id: 'd', start: '25:00' }),
      row({ id: 'e', start: '', end: '10:00', repeat: 'daily', remind: 'soon' }),
      row({ id: 'f', start: '10:00', end: '09:00' }),
      row({ id: 'a', title: 'ซ้ำ' }),
      null, 'x', { id: '__proto__', title: 't', date: '2026-12-11' }
    ]);
    expect(out.map((r) => r.id)).toEqual(['a', 'd', 'e', 'f']);
    expect(out[0]).toMatchObject({ title: 'ประชุม', start: '09:00', end: '10:30', repeat: 'weekly', remind: '15m' });
    expect(out[0].place.length).toBe(120);
    expect(out[1]).toMatchObject({ start: '', end: '' }); // เวลาเสีย = ทั้งวัน
    expect(out[2]).toMatchObject({ start: '', end: '', repeat: '', remind: '' });
    expect(out[3]).toMatchObject({ start: '10:00', end: '' });
  });

  test('make: ตรวจฟอร์ม → error หรือแถวใหม่ · แก้ไขคง createdAt', () => {
    expect(A.make({ title: ' ', date: '2026-12-12' }, NOW, 'ap-x').error).toBe('title');
    expect(A.make({ title: 'ก', date: '' }, NOW, 'ap-x').error).toBe('date');
    expect(A.make({ title: 'ก', date: '2026-12-12', start: '', end: '10:00' }, NOW, 'ap-x').error).toBe('start');
    expect(A.make({ title: 'ก', date: '2026-12-12', start: '10:00', end: '10:00' }, NOW, 'ap-x').error).toBe('end');
    const r = A.make({ title: 'ตรวจสุขภาพ', date: '2026-12-12', start: '08:30', place: 'รพ.', repeat: 'yearly', remind: '1d' }, NOW, 'ap-x').row;
    expect(r).toEqual({ v: 1, id: 'ap-x', title: 'ตรวจสุขภาพ', date: '2026-12-12', start: '08:30', end: '', place: 'รพ.', note: '', repeat: 'yearly', remind: '1d', createdAt: NOW, updatedAt: NOW });
    const e = A.make({ title: 'ตรวจ', date: '2026-12-12' }, NOW + 5, 'ap-x', r).row;
    expect(e.createdAt).toBe(NOW);
    expect(e.updatedAt).toBe(NOW + 5);
  });

  test('occurrenceDate: ซ้ำรายสัปดาห์/เดือน/ปี นับจากวันตั้งต้นทุกครั้ง (31 → วันสุดท้ายของเดือน แต่เดือนถัดไปกลับเป็น 31) · 29 ก.พ. → 28', () => {
    const m = row({ date: '2026-01-31', repeat: 'monthly' });
    expect([0, 1, 2, 3].map((k) => A.occurrenceDate(m, k))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(A.occurrenceDate(row({ date: '2026-12-29', repeat: 'weekly' }), 1)).toBe('2027-01-05');
    const y = row({ date: '2028-02-29', repeat: 'yearly' });
    expect([0, 1, 4].map((k) => A.occurrenceDate(y, k))).toEqual(['2028-02-29', '2029-02-28', '2032-02-29']);
    expect(A.occurrenceDate(row({ repeat: '' }), 1)).toBeNull();
  });

  test('nextOcc: รอบที่ยังไม่จบ · มีเวลา = จบที่ end (ไม่มี end = start) · ทั้งวัน = จบเที่ยงคืน', () => {
    expect(A.nextOcc(row({ start: '09:00' }), NOW)).toBeNull(); // 09:00 ผ่านไปแล้ว ไม่มี end
    expect(A.nextOcc(row({ start: '09:00', end: '11:00' }), NOW)).toMatchObject({ date: '2026-12-11', startMs: th('2026-12-11T09:00:00'), endMs: th('2026-12-11T11:00:00'), allDay: false });
    expect(A.nextOcc(row({}), NOW)).toMatchObject({ date: '2026-12-11', allDay: true, endMs: th('2026-12-12T00:00:00') });
    expect(A.nextOcc(row({ date: '2026-12-10' }), NOW)).toBeNull();
    // ซ้ำทุกสัปดาห์ เริ่มปีก่อน → รอบถัดไปเป็นศุกร์หน้า (วันนี้ 09:00 ผ่านไปแล้ว)
    expect(A.nextOcc(row({ date: '2025-01-03', start: '09:00', repeat: 'weekly' }), NOW).date).toBe('2026-12-18');
    expect(A.nextOcc(row({ date: '2025-01-03', start: '11:00', repeat: 'weekly' }), NOW).date).toBe('2026-12-11');
    expect(A.nextOcc(row({ date: '2024-01-31', repeat: 'monthly' }), NOW).date).toBe('2026-12-31');
    expect(A.nextOcc(row({ date: '2027-03-01', repeat: 'monthly' }), NOW).date).toBe('2027-03-01'); // ยังไม่เริ่ม
  });

  test('upcoming / past: เรียงตามเวลาเริ่ม · นัดซ้ำไม่ลงผ่านไปแล้ว · ผ่านไปแล้วใหม่สุดก่อน', () => {
    const rows = [
      row({ id: 'p1', date: '2026-12-01' }),
      row({ id: 'u2', date: '2026-12-11', start: '15:00' }),
      row({ id: 'u1', date: '2026-12-11' }),
      row({ id: 'u3', date: '2026-11-01', repeat: 'monthly' }),
      row({ id: 'p2', date: '2026-12-11', start: '08:00' })
    ];
    expect(A.upcoming(rows, NOW).map((o) => [o.row.id, o.date])).toEqual([['u1', '2026-12-11'], ['u2', '2026-12-11'], ['u3', '2027-01-01']]);
    expect(A.past(rows, NOW).map((o) => o.row.id)).toEqual(['p2', 'p1']);
  });

  test('homeTodos: นัดวันนี้ = warn, พรุ่งนี้ = info · เลยเวลาจบแล้วหาย · มะรืนไม่แสดง · เรียงตามเวลา', () => {
    const rows = [
      row({ id: 't1', start: '14:00', place: 'ออฟฟิศ' }),
      row({ id: 't0' }),
      row({ id: 'gone', start: '08:00', end: '09:00' }),
      row({ id: 'tm', date: '2026-12-12', start: '07:30' }),
      row({ id: 'far', date: '2026-12-13' }),
      row({ id: 'wk', date: '2026-12-05', repeat: 'weekly', start: '18:00' }) // เสาร์ → รอบถัดไปพรุ่งนี้ (12 ธ.ค. = เสาร์)
    ];
    const t = A.homeTodos(rows, NOW);
    expect(t.map((x) => [x.id, x.day, x.urgency])).toEqual([['t0', 'today', 'warn'], ['t1', 'today', 'warn'], ['tm', 'tomorrow', 'info'], ['wk', 'tomorrow', 'info']]);
    expect(t[1]).toMatchObject({ kind: 'appt', title: 'หมอฟัน', start: '14:00', place: 'ออฟฟิศ', allDay: false });
    expect(t[0].sort).toBeLessThan(t[1].sort);
    expect(t[2].sort).toBeLessThan(t[3].sort);
  });

  test('remindAt / reminders: ค่าเริ่มต้น (มีเวลา 1 ชม. / ทั้งวัน 08:00 วันก่อน) · ไม่เตือน · ข้ามที่เลยเวลาเตือน · ซ้ำ ≤ 8 รอบใน 400 วัน · id ตายตัว', () => {
    expect(A.remindAt(row({ start: '14:00' }), '2026-12-11')).toBe(th('2026-12-11T13:00:00'));
    expect(A.remindAt(row({ start: '14:00', remind: 'at' }), '2026-12-11')).toBe(th('2026-12-11T14:00:00'));
    expect(A.remindAt(row({ start: '14:00', remind: '15m' }), '2026-12-11')).toBe(th('2026-12-11T13:45:00'));
    expect(A.remindAt(row({ start: '14:00', remind: '1d' }), '2026-12-11')).toBe(th('2026-12-10T14:00:00'));
    expect(A.remindAt(row({}), '2026-12-11')).toBe(Date.UTC(2026, 11, 10, 1, 0));
    expect(A.remindAt(row({ remind: 'at' }), '2026-12-11')).toBe(Date.UTC(2026, 11, 11, 1, 0));
    expect(A.remindAt(row({ remind: '1h' }), '2026-12-11')).toBe(Date.UTC(2026, 11, 10, 1, 0)); // ทั้งวันไม่มี "ก่อน 1 ชม." → ค่าเริ่มต้น
    expect(A.remindAt(row({ remind: 'none', start: '14:00' }), '2026-12-11')).toBeNull();

    const items = A.reminders([
      row({ id: 'a', start: '14:00', place: 'คลินิก' }),
      row({ id: 'b', start: '10:30' }), // เตือน 09:30 เลยแล้ว
      row({ id: 'c', date: '2026-12-12' }), // เตือน 08:00 วันนี้ เลยแล้ว
      row({ id: 'n', date: '2026-12-20', remind: 'none' }),
      row({ id: 'w', date: '2026-12-04', start: '12:00', repeat: 'weekly' }), // เตือน 11:00 · รอบแรกวันนี้
      row({ id: 'y', date: '2020-03-01', repeat: 'yearly' })
    ], NOW);
    expect(items.map((x) => x.id)).toEqual(['w|2026-12-11', 'a|2026-12-11', 'w|2026-12-18', 'w|2026-12-25', 'w|2027-01-01', 'w|2027-01-08', 'w|2027-01-15', 'w|2027-01-22', 'w|2027-01-29', 'y|2027-03-01']);
    expect(items[1]).toEqual({ id: 'a|2026-12-11', title: 'หมอฟัน', body: '11 ธ.ค. 2569 14:00 · คลินิก', url: 'appointments.html', due_at: th('2026-12-11T13:00:00'), kind: 'push' });
    expect(items.every((x) => x.due_at > NOW)).toBe(true);
    // เพดาน 200 รายการ (server รับต่อ scope ต่อครั้ง) — เก็บที่ใกล้ถึงก่อน
    const many = Array.from({ length: 40 }, (_, i) => row({ id: 'm' + i, date: '2026-12-12', start: '12:00', repeat: 'weekly' }));
    expect(A.reminders(many, NOW).length).toBe(200);
  });
});

/* ── นำเข้า .ics (ics-calc.js) — ไฟล์แต่งเองในเทสต์ ── */
const ICS = require(path.join(__dirname, '..', 'ics-calc.js'));
const cal = (...ev) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//EN', ...ev.map((e) => 'BEGIN:VEVENT\r\n' + (Array.isArray(e) ? e.join('\r\n') : e) + '\r\nEND:VEVENT'), 'END:VCALENDAR', ''].join('\r\n');
const one = (lines) => ICS.parse(cal(lines), NOW);

test.describe('ics-calc.js (known-answer)', () => {
  test('เวลา: UTC (Z) → ไทย · TZID Asia/Bangkok · TZID อื่น (New_York) · floating/TZID ไม่รู้จัก = เวลาไทย · ทั้งวัน', () => {
    let r = one(['UID:a1', 'SUMMARY:UTC', 'DTSTART:20261215T020000Z', 'DTEND:20261215T033000Z']);
    expect(r.items[0].row).toMatchObject({ title: 'UTC', date: '2026-12-15', start: '09:00', end: '10:30', repeat: '' });
    r = one(['UID:a2', 'SUMMARY:BKK', 'DTSTART;TZID=Asia/Bangkok:20261215T140000', 'DTEND;TZID=Asia/Bangkok:20261215T150000']);
    expect(r.items[0].row).toMatchObject({ date: '2026-12-15', start: '14:00', end: '15:00' });
    r = one(['UID:a3', 'SUMMARY:NY', 'DTSTART;TZID=America/New_York:20261215T090000']); // EST = UTC-5 → 21:00 ไทย
    expect(r.items[0].row).toMatchObject({ date: '2026-12-15', start: '21:00', end: '' });
    r = one(['UID:a4', 'SUMMARY:NY late', 'DTSTART;TZID=America/New_York:20261215T200000']); // → 08:00 ไทยวันถัดไป
    expect(r.items[0].row).toMatchObject({ date: '2026-12-16', start: '08:00' });
    r = one(['UID:a5', 'SUMMARY:float', 'DTSTART:20261215T093000']);
    expect(r.items[0].row).toMatchObject({ date: '2026-12-15', start: '09:30' });
    r = one(['UID:a6', 'SUMMARY:win', 'DTSTART;TZID=SE Asia Standard Time:20261215T093000']);
    expect(r.items[0].row).toMatchObject({ date: '2026-12-15', start: '09:30' });
    r = one(['UID:a7', 'SUMMARY:allday', 'DTSTART;VALUE=DATE:20261215', 'DTEND;VALUE=DATE:20261216']);
    expect(r.items[0]).toMatchObject({ multi: false, row: { date: '2026-12-15', start: '', end: '' } });
  });

  test('DURATION · ข้ามวัน/หลายวัน = เก็บวันเริ่ม ตัดเวลาจบ + multi', () => {
    let r = one(['UID:d1', 'SUMMARY:dur', 'DTSTART:20261215T020000Z', 'DURATION:PT1H30M']);
    expect(r.items[0].row).toMatchObject({ start: '09:00', end: '10:30' });
    r = one(['UID:d2', 'SUMMARY:night', 'DTSTART;TZID=Asia/Bangkok:20261215T220000', 'DTEND;TZID=Asia/Bangkok:20261216T020000']);
    expect(r.items[0]).toMatchObject({ multi: true, row: { date: '2026-12-15', start: '22:00', end: '' } });
    r = one(['UID:d3', 'SUMMARY:trip', 'DTSTART;VALUE=DATE:20261220', 'DTEND;VALUE=DATE:20261223']);
    expect(r.items[0]).toMatchObject({ multi: true, row: { date: '2026-12-20', start: '' } });
    r = one(['UID:d4', 'SUMMARY:p3d', 'DTSTART;VALUE=DATE:20261220', 'DURATION:P3D']);
    expect(r.items[0].multi).toBe(true);
  });

  test('ข้อความ: unfold บรรทัด · escape · LOCATION/DESCRIPTION · VALARM ที่ซ้อนไม่ปนเข้ามา · BOM', () => {
    const txt = '\uFEFF' + cal([
      'UID:t1', 'SUMMARY:ประชุม\\, ทีม\;A', 'LOCATION:ห้อง 3\\nชั้น 2', 'DESCRIPTION:บรรทัดหนึ่ง\\n',
      ' ต่อบรรทัด\\\\x', 'DTSTART:20261215T020000Z',
      'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:เตือนปลอม\r\nTRIGGER:-PT15M\r\nEND:VALARM'
    ]);
    const r = ICS.parse(txt, NOW);
    expect(r.items).toHaveLength(1);
    expect(r.items[0].row).toMatchObject({ title: 'ประชุม, ทีม;A', place: 'ห้อง 3 ชั้น 2', remind: '' });
    expect(r.items[0].row.note).toBe('บรรทัดหนึ่ง\nต่อบรรทัด\\x');
  });

  test('ข้าม: CANCELLED · ที่จบแล้ว · ไม่มี DTSTART/ไม่มีชื่อ · ไฟล์ไม่ใช่ .ics / ใหญ่เกิน', () => {
    const r = ICS.parse(cal(
      ['UID:c1', 'SUMMARY:x', 'STATUS:CANCELLED', 'DTSTART:20261215T020000Z'],
      ['UID:c2', 'SUMMARY:past', 'DTSTART:20261201T020000Z'],
      ['UID:c3', 'SUMMARY:nodate'],
      ['UID:c4', 'DTSTART:20261215T020000Z'],
      ['UID:c5', 'SUMMARY:ok', 'DTSTART:20261215T020000Z'],
      ['UID:c6', 'SUMMARY:today later', 'DTSTART;TZID=Asia/Bangkok:20261211T150000'],
      ['UID:c7', 'SUMMARY:today gone', 'DTSTART;TZID=Asia/Bangkok:20261211T080000', 'DTEND;TZID=Asia/Bangkok:20261211T090000']
    ), NOW);
    expect(r.items.map((i) => i.row.title)).toEqual(['ok', 'today later']);
    expect(r.skipped).toMatchObject({ cancelled: 1, past: 2, invalid: 2 });
    expect(ICS.parse('hello', NOW).error).toBe('notIcs');
    expect(ICS.parse('', NOW).error).toBe('notIcs');
    expect(ICS.parse('BEGIN:VCALENDAR' + 'x'.repeat(2 * 1024 * 1024 + 1), NOW).error).toBe('size');
    expect(ICS.parse(null, NOW).error).toBe('size');
  });

  test('RRULE ธรรมดา → นัดซ้ำ 1 แถว (weekly/monthly/yearly · BYDAY/BYMONTHDAY ตรงวันเริ่ม)', () => {
    const rep = (rule, start = 'DTSTART;TZID=Asia/Bangkok:20261204T090000') => one(['UID:r-' + rule, 'SUMMARY:r', start, 'RRULE:' + rule]).items;
    expect(rep('FREQ=WEEKLY')[0].row).toMatchObject({ repeat: 'weekly', date: '2026-12-04' });
    expect(rep('FREQ=WEEKLY;BYDAY=FR')[0].row.repeat).toBe('weekly');
    expect(rep('FREQ=MONTHLY')[0].row.repeat).toBe('monthly');
    expect(rep('FREQ=MONTHLY;BYMONTHDAY=4')[0].row.repeat).toBe('monthly');
    expect(rep('FREQ=YEARLY')[0].row.repeat).toBe('yearly');
    expect(rep('FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=4')[0].row.repeat).toBe('yearly');
    expect(rep('FREQ=WEEKLY')[0].expanded).toBe(false);
    // เริ่มในอดีตไกลๆ ก็ยังเป็น 1 แถว (nextOcc หารอบถัดไปเอง)
    expect(rep('FREQ=WEEKLY', 'DTSTART;TZID=Asia/Bangkok:20200103T090000').length).toBe(1);
  });

  test('RRULE ที่ไม่ map ตรง → แตกเป็นนัดเดี่ยวตั้งแต่วันนี้ ≤ 90 วัน ≤ 30 แถว · id ตายตัวต่อวัน', () => {
    const run = (rule, extra = []) => one(['UID:x-' + rule, 'SUMMARY:x', 'DTSTART;TZID=Asia/Bangkok:20261204T090000', 'RRULE:' + rule, ...extra]).items.map((i) => i.row.date);
    expect(run('FREQ=DAILY;COUNT=10')).toEqual(['2026-12-12', '2026-12-13']); // 4–13 ธ.ค. นับ COUNT จากวันเริ่ม · 11 ธ.ค. 09:00 ผ่านแล้ว
    expect(run('FREQ=WEEKLY;INTERVAL=2').slice(0, 3)).toEqual(['2026-12-18', '2027-01-01', '2027-01-15']); // 4 ธ.ค., 18 ธ.ค. ...
    expect(run('FREQ=WEEKLY;BYDAY=MO,WE,FR').slice(0, 4)).toEqual(['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21']); // วันนี้ 09:00 ผ่านแล้ว
    expect(run('FREQ=WEEKLY;UNTIL=20261220T000000Z')).toEqual(['2026-12-18']);
    expect(run('FREQ=MONTHLY;BYDAY=2TU')).toEqual(['2026-12-08'].filter(() => false).concat(['2027-01-12', '2027-02-09', '2027-03-09']));
    expect(run('FREQ=MONTHLY;BYDAY=-1FR').slice(0, 2)).toEqual(['2026-12-25', '2027-01-29']);
    expect(run('FREQ=DAILY').length).toBe(30);
    // EXDATE ตัดรอบนั้นออก (และบังคับแตกแถวแม้ RRULE ธรรมดา)
    const ex = one(['UID:ex', 'SUMMARY:x', 'DTSTART;TZID=Asia/Bangkok:20261204T090000', 'RRULE:FREQ=WEEKLY', 'EXDATE;TZID=Asia/Bangkok:20261218T090000']).items;
    expect(ex.map((i) => i.row.date).slice(0, 3)).toEqual(['2026-12-25', '2027-01-01', '2027-01-08']);
    expect(ex.every((i) => i.expanded && i.row.repeat === '')).toBe(true);
    expect(ex[0].row.id).toMatch(/^ics-[0-9a-z]+-20261225$/);
    // ทั้งวัน
    const ad = one(['UID:ad', 'SUMMARY:x', 'DTSTART;VALUE=DATE:20261211', 'RRULE:FREQ=DAILY;COUNT=2']).items;
    expect(ad.map((i) => i.row.date)).toEqual(['2026-12-11', '2026-12-12']);
    expect(ad[0].row.start).toBe('');
  });

  test('RRULE ที่ไม่รู้จัก = ข้าม · RECURRENCE-ID: รอบที่แก้ตัดออกจากนัดซ้ำ + เป็นนัดเดี่ยวของตัวเอง', () => {
    const r = ICS.parse(cal(
      ['UID:u1', 'SUMMARY:hourly', 'DTSTART:20261215T020000Z', 'RRULE:FREQ=HOURLY'],
      ['UID:u2', 'SUMMARY:pos', 'DTSTART:20261215T020000Z', 'RRULE:FREQ=MONTHLY;BYDAY=MO;BYSETPOS=1'],
      ['UID:m', 'SUMMARY:weekly', 'DTSTART;TZID=Asia/Bangkok:20261204T090000', 'RRULE:FREQ=WEEKLY'],
      ['UID:m', 'SUMMARY:weekly moved', 'RECURRENCE-ID;TZID=Asia/Bangkok:20261218T090000', 'DTSTART;TZID=Asia/Bangkok:20261219T100000']
    ), NOW);
    expect(r.skipped.unsupported).toBe(2);
    const weekly = r.items.filter((i) => i.row.title === 'weekly').map((i) => i.row.date);
    expect(weekly.slice(0, 3)).toEqual(['2026-12-25', '2027-01-01', '2027-01-08']);
    const moved = r.items.find((i) => i.row.title === 'weekly moved');
    expect(moved.row).toMatchObject({ date: '2026-12-19', start: '10:00', repeat: '' });
    expect(new Set(r.items.map((i) => i.row.id)).size).toBe(r.items.length);
  });

  test('id ตายตัวจาก UID: นำเข้าซ้ำ = id เดิม · UID ต่างกัน = ต่างกัน · merge ไม่ทับ/ไม่ซ้ำ/เพดาน 500', () => {
    const f = cal(['UID:same@x', 'SUMMARY:a', 'DTSTART:20261215T020000Z'], ['UID:other@x', 'SUMMARY:b', 'DTSTART:20261215T020000Z']);
    const a = ICS.parse(f, NOW).items.map((i) => i.row.id), b = ICS.parse(f, NOW + 5000).items.map((i) => i.row.id);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(2);
    expect(a[0]).toMatch(/^ics-[0-9a-z]+$/);
    const rows = ICS.parse(f, NOW).items.map((i) => i.row);
    const edited = Object.assign({}, rows[0], { title: 'แก้ในเว็บ' });
    const m = ICS.merge([edited], rows);
    expect(m).toMatchObject({ added: 1, dup: 1, over: 0 });
    expect(m.list.find((r) => r.id === rows[0].id).title).toBe('แก้ในเว็บ');
    const full = Array.from({ length: 499 }, (_, i) => row({ id: 'z' + i }));
    expect(ICS.merge(full, rows)).toMatchObject({ added: 1, over: 1 });
    // ทุกแถวผ่าน ApptCalc.clean (ไม่เปลี่ยนรูป)
    expect(A.clean(rows)).toEqual(rows);
  });

  test('เพดาน 500 นัดต่อไฟล์ · ไม่มี UID ใช้เนื้อหาเป็นคีย์', () => {
    const evs = Array.from({ length: 510 }, (_, i) => ['UID:n' + i, 'SUMMARY:e' + i, 'DTSTART:20270101T020000Z']);
    const r = ICS.parse(cal(...evs), NOW);
    expect(r.items).toHaveLength(500);
    expect(r.skipped.over).toBe(10);
    const nu = (s) => one(['SUMMARY:' + s, 'DTSTART:20261215T020000Z']).items[0].row.id;
    expect(nu('a')).toBe(nu('a'));
    expect(nu('a')).not.toBe(nu('b'));
  });
});

/* ── หน้า appointments.html + หน้าแรก + ซิงก์ (sync-server ตัวจริง พอร์ต 8153) ── */
const { prepare } = require('./helpers');
const { seedFull } = require('./home-fixtures');
const SRV = 'http://localhost:8153';
const KEY = 'tanot:appts:items';

async function openPage(page, p, o = {}) {
  const { push = false, sync = false, data, theme = 'light', width = 1100, lang, at = NOW } = o;
  const errors = await prepare(page, { theme });
  const log = { posts: [] };
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/push/reminders')) log.posts.push(r.postDataJSON()); });
  await page.addInitScript(({ push, sync, lang }) => {
    if (push) window.TANOT_PUSH = { enabled: true };
    if (sync) window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
    if (lang) localStorage.setItem('ome:lang', lang);
  }, { push, sync, lang });
  if (data) await page.addInitScript((rows) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('tanot:appts:items', JSON.stringify(rows)); }, data);
  await page.clock.setFixedTime(at);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(p, { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  return { errors, log };
}
const store = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const appts = (scope) => (scope || []).filter((p) => p.scope === 'appts');

test.describe('หน้า appointments.html', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({ baseURL: SRV });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });

  test('ว่าง → เพิ่มผ่าน #new · ตรวจฟอร์ม · จัดกลุ่มตามวัน · แก้ · ลบ · เตือน scope appts ถูกเวลา', async ({ page, request }) => {
    const { errors, log } = await openPage(page, '/appointments.html#new', { push: true });
    const dlg = page.locator('#dlg');
    await expect(dlg).toBeVisible();
    expect(await page.evaluate(() => location.hash)).toBe('');
    await expect(page.locator('#fDate')).toHaveValue('2026-12-11');
    await page.click('#fSave');
    await expect(page.locator('#fMsg')).toHaveText('ใส่หัวข้อของนัด');
    await page.fill('#fTitle', 'หมอฟัน');
    await page.fill('#fStart', '14:00');
    await page.fill('#fEnd', '13:00');
    await page.click('#fSave');
    await expect(page.locator('#fMsg')).toHaveText('เวลาจบต้องหลังเวลาเริ่ม');
    await page.fill('#fEnd', '15:00');
    await page.fill('#fPlace', 'คลินิกใกล้บ้าน');
    await expect(page.locator('#fRemind option')).toHaveCount(6);
    await page.click('#fSave');
    await expect(dlg).toBeHidden();

    // นัดทั้งวันพรุ่งนี้ ซ้ำทุกเดือน — ตัวเลือกเตือนของนัดทั้งวันมี 4 อย่าง
    await page.click('#addBtn');
    await page.fill('#fTitle', 'จ่ายค่าเช่า');
    await page.fill('#fDate', '2026-12-12');
    await page.selectOption('#fRepeat', 'monthly');
    await expect(page.locator('#fRemind option')).toHaveCount(4);
    await page.click('#fSave');

    const days = page.locator('#upcoming .appt-day');
    await expect(days).toHaveCount(2);
    await expect(days.nth(0).locator('.sub-head')).toHaveText('วันนี้');
    await expect(days.nth(0)).toContainText('หมอฟัน');
    await expect(days.nth(0)).toContainText('14:00–15:00 · คลินิกใกล้บ้าน');
    await expect(days.nth(1).locator('.sub-head')).toHaveText('พรุ่งนี้');
    await expect(days.nth(1)).toContainText('ทั้งวัน · ทุกเดือน');

    const rows = await store(page);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ v: 1, title: 'หมอฟัน', date: '2026-12-11', start: '14:00', end: '15:00', remind: '', repeat: '' });
    expect(rows[0].id).toMatch(/^ap-/);
    await expect.poll(() => { const p = appts(log.posts).pop(); return p ? p.items.length : -1; }).toBe(8); // POST หลังบันทึกนัดที่สอง
    const last = appts(log.posts).pop();
    const byId = (a) => a.slice().sort((x, y) => x.id.localeCompare(y.id)); // tanot-push.js ส่งเรียงตาม id
    expect(byId(last.items)).toEqual(byId(A.reminders(rows, NOW)));
    expect(A.reminders(rows, NOW).map((i) => i.id.split('|')[1])).toEqual(['2026-12-11', '2027-01-12', '2027-02-12', '2027-03-12', '2027-04-12', '2027-05-12', '2027-06-12', '2027-07-12']); // ค่าเช่าเดือนนี้ เตือน 08:00 วันนี้ ผ่านแล้ว
    const stored = (await (await request.get(SRV + '/__push')).json()).reminders.filter((i) => i.id.startsWith('appts:'));
    expect(stored).toHaveLength(8);

    // แก้: เปลี่ยนเป็นไม่เตือน → ชุดเตือนเหลือแต่ค่าเช่า
    await days.nth(0).locator('[data-act="edit"]').click();
    await expect(page.locator('#dTitle')).toHaveText('แก้ไขนัด');
    await page.selectOption('#fRemind', 'none');
    await page.click('#fSave');
    await expect.poll(() => appts(log.posts).pop().items.length).toBe(7);
    expect((await store(page)).find((r) => r.title === 'หมอฟัน').createdAt).toBe(rows[0].createdAt);

    // ลบ
    await page.locator('.list-row', { hasText: 'จ่ายค่าเช่า' }).locator('[data-act="edit"]').click();
    await page.click('#fDel');
    const box = page.locator('dialog:has(.dialog-msg)');
    await expect(box.locator('.dialog-msg')).toContainText('จ่ายค่าเช่า');
    await box.locator('.btn.danger').click();
    await expect(page.locator('#upcoming .list-row')).toHaveCount(1);
    await expect.poll(() => appts(log.posts).pop().items.length).toBe(0);
    expect(errors).toEqual([]);
  });

  test('นัดที่ผ่านแล้วอยู่ในส่วนพับ · นัดซ้ำแสดงรอบถัดไป · EN ไม่มีไทยหลุด (ยกเว้นข้อมูลผู้ใช้)', async ({ page }) => {
    const data = [
      row({ id: 'p1', title: 'Old meeting', date: '2026-12-01', start: '09:00' }),
      row({ id: 'w1', title: 'Team sync', date: '2026-12-04', start: '09:00', repeat: 'weekly' }),
      row({ id: 't1', title: 'Dentist', date: '2026-12-11', start: '16:00', place: 'Clinic' })
    ];
    const { errors } = await openPage(page, '/appointments.html', { data, lang: 'en' });
    await expect(page.locator('#upcoming .appt-day')).toHaveCount(2);
    await expect(page.locator('#upcoming .appt-day').nth(1)).toContainText('Every week');
    await expect(page.locator('#pastBox')).toBeVisible();
    await expect(page.locator('#pastSum')).toHaveText('Past (1)');
    await page.click('#pastSum');
    await expect(page.locator('#pastList')).toContainText('Old meeting');
    await page.click('#addBtn');
    const thai = await page.evaluate(() => {
      const out = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const el = n.parentElement;
        if (!el || !el.getClientRects().length || el.closest('[data-i18n-skip]')) continue;
        if (/[\u0E00-\u0E3E\u0E40-\u0E7F]/.test(n.nodeValue) && n.nodeValue.trim() !== 'ไทย') out.push(n.nodeValue.trim()); // ชื่อภาษาในแผงตั้งค่า = ชื่อเฉพาะ
      }
      return out;
    });
    expect(thai).toEqual([]);
    await expect(page.locator('#dTitle')).toHaveText('Add appointment');
    // สลับภาษาสดตอนกล่องปิด
    await page.click('#fCancel');
    await page.evaluate(() => window.OME_LANG.set('th'));
    await expect(page.locator('#pastSum')).toHaveText('ผ่านไปแล้ว (1)');
    expect(errors).toEqual([]);
  });

  test('หน้าแรก: นัดวันนี้/พรุ่งนี้อยู่ใน "ต้องทำวันนี้" · ความสูง 390px ≤ 3,200 · ลงทะเบียนเตือนจากหน้าแรก', async ({ page }) => {
    const homeNow = Date.parse('2026-09-30T10:30:00+07:00');
    const data = [
      row({ id: 'h1', title: 'ประชุมทีม', date: '2026-09-30', start: '13:00', end: '14:00', place: 'ห้อง 3' }),
      row({ id: 'h2', title: 'ไปรษณีย์', date: '2026-10-01' }),
      row({ id: 'h3', title: 'จบแล้ว', date: '2026-09-30', start: '08:00', end: '09:00' })
    ];
    await prepare(page, {});
    const log = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/push/reminders')) log.push(r.postDataJSON()); });
    await page.addInitScript(() => { window.TANOT_PUSH = { enabled: true }; });
    await page.addInitScript(seedFull);
    await page.addInitScript((rows) => localStorage.setItem('tanot:appts:items', JSON.stringify(rows)), data);
    await page.clock.setFixedTime(homeNow);
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.goto('/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#todoBody > *');
    const toggle = page.locator('.todo-toggle');
    if (await toggle.count()) await toggle.first().click();
    const ap = page.locator('#todoBody .todo-row[data-kind="appt"]');
    await expect(ap).toHaveCount(2);
    await expect(ap.nth(0)).toHaveAttribute('data-urg', 'warn');
    await expect(ap.nth(0)).toContainText('นัด · ประชุมทีม');
    await expect(ap.nth(0)).toContainText('13:00–14:00 · ห้อง 3');
    await expect(ap.nth(0).locator('.pill')).toHaveText('วันนี้');
    await expect(ap.nth(1)).toHaveAttribute('data-urg', 'info');
    await expect(ap.nth(1).locator('.pill')).toHaveText('พรุ่งนี้');
    await expect(ap.nth(1).locator('a.btn')).toHaveAttribute('href', 'appointments.html');
    await expect.poll(() => appts(log).length).toBeGreaterThan(0);
    const byId = (a) => a.slice().sort((x, y) => x.id.localeCompare(y.id));
    expect(byId(appts(log).pop().items)).toEqual(byId(A.reminders(data, homeNow)));

    await page.setViewportSize({ width: 390, height: 900 });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#todoBody > *');
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(h).toBeLessThanOrEqual(3200);
  });
});

test.describe('นำเข้า .ics ในหน้า', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({ baseURL: SRV });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });
  const file = cal(
    ['UID:p1@t', 'SUMMARY:ตรวจสุขภาพ', 'LOCATION:รพ.ทดสอบ', 'DTSTART;TZID=Asia/Bangkok:20261215T090000', 'DTEND;TZID=Asia/Bangkok:20261215T100000'],
    ['UID:p2@t', 'SUMMARY:Standup', 'DTSTART;TZID=Asia/Bangkok:20261204T093000', 'RRULE:FREQ=WEEKLY;BYDAY=FR'],
    ['UID:p3@t', 'SUMMARY:Trip', 'DTSTART;VALUE=DATE:20261220', 'DTEND;VALUE=DATE:20261223'],
    ['UID:p4@t', 'SUMMARY:ยกเลิก', 'STATUS:CANCELLED', 'DTSTART:20261215T020000Z'],
    ['UID:p5@t', 'SUMMARY:เก่า', 'DTSTART:20261101T020000Z']
  );
  const buf = (t) => ({ name: 'cal.ics', mimeType: 'text/calendar', buffer: Buffer.from(t, 'utf8') });

  test('เลือกไฟล์ → ตัวอย่างติ๊กเลือก → นำเข้า → เตือน scope appts · นำเข้าซ้ำ = มีอยู่แล้ว ไม่ซ้ำ ไม่ทับที่แก้', async ({ page }) => {
    const { errors, log } = await openPage(page, '/appointments.html', { push: true });
    await page.setInputFiles('#icsFile', buf(file));
    const dlg = page.locator('#icsDlg');
    await expect(dlg).toBeVisible();
    await expect(page.locator('#icsSum')).toContainText('พบ 3 นัด · ใหม่ 3 · มีอยู่แล้ว 0');
    await expect(page.locator('#icsSum')).toContainText('ข้าม 2 (ยกเลิก 1 · ผ่านไปแล้ว 1');
    await expect(page.locator('#icsList .ics-row')).toHaveCount(3);
    await expect(page.locator('#icsList')).toContainText('ข้ามวัน');
    await expect(page.locator('#icsGo')).toHaveText('นำเข้า 3 นัด');
    await page.locator('#icsList .ics-row', { hasText: 'Trip' }).locator('input').uncheck();
    await expect(page.locator('#icsGo')).toHaveText('นำเข้า 2 นัด');
    await page.click('#icsGo');
    await expect(dlg).toBeHidden();
    const rows = await store(page);
    expect(rows.map((r) => r.title).sort()).toEqual(['Standup', 'ตรวจสุขภาพ']);
    expect(rows.find((r) => r.title === 'Standup')).toMatchObject({ repeat: 'weekly', date: '2026-12-04', start: '09:30', remind: '' });
    await expect(page.locator('#upcoming')).toContainText('ตรวจสุขภาพ');
    await expect.poll(() => { const p = appts(log.posts).pop(); return p ? p.items.length : -1; }).toBeGreaterThan(1);

    // แก้ในเว็บ แล้วนำเข้าไฟล์เดิมอีกรอบ → ทุกแถวที่เคยนำเข้า = มีอยู่แล้ว (ไม่ทับ ไม่ซ้ำ)
    await page.locator('.list-row', { hasText: 'ตรวจสุขภาพ' }).locator('[data-act="edit"]').click();
    await page.fill('#fTitle', 'ตรวจสุขภาพ (แก้เอง)');
    await page.click('#fSave');
    await page.setInputFiles('#icsFile', buf(file));
    await expect(page.locator('#icsSum')).toContainText('ใหม่ 1 · มีอยู่แล้ว 2');
    await expect(page.locator('#icsGo')).toHaveText('นำเข้า 1 นัด');
    await page.click('#icsGo');
    const after = await store(page);
    expect(after).toHaveLength(3);
    expect(after.find((r) => r.title.startsWith('ตรวจสุขภาพ')).title).toBe('ตรวจสุขภาพ (แก้เอง)');
    expect(errors).toEqual([]);
  });

  test('ไฟล์ที่ไม่ใช่ .ics = ข้อความ ไม่เปิดตัวอย่าง · ไม่มีนัดที่นำเข้าได้ = ปุ่มนำเข้าปิด · EN · มือถือ 390 ไม่ล้น', async ({ page }) => {
    const { errors } = await openPage(page, '/appointments.html', { lang: 'en', width: 390 });
    await page.setInputFiles('#icsFile', { name: 'x.ics', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.locator('.toast, [role=status]').filter({ hasText: 'not a .ics file' }).first()).toBeVisible();
    await expect(page.locator('#icsDlg')).toBeHidden();
    await page.setInputFiles('#icsFile', buf(cal(['UID:z', 'SUMMARY:gone', 'DTSTART:20200101T020000Z'])));
    await expect(page.locator('#icsDlg')).toBeVisible();
    await expect(page.locator('#icsSum')).toContainText('Nothing in this file can be imported');
    await expect(page.locator('#icsGo')).toBeDisabled();
    await page.click('#icsCancel');
    await page.setInputFiles('#icsFile', buf(file));
    await expect(page.locator('#icsGo')).toHaveText('Import 3');
    const m = await page.evaluate(() => {
      const d = document.getElementById('icsDlg'), r = d.getBoundingClientRect();
      return { over: document.documentElement.scrollWidth > innerWidth, fit: r.left >= 0 && r.right <= innerWidth + 1,
        small: [...d.querySelectorAll('button,input,label.ics-row')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 40 && e.tagName !== 'INPUT').length };
    });
    expect(m).toEqual({ over: false, fit: true, small: 0 });
    expect(errors).toEqual([]);
  });
});

test.describe('ซิงก์ 2 เครื่อง (นัดหมาย)', () => {
  test.use({ baseURL: SRV });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });
  test('เพิ่มคนละเครื่องรวมกันได้ · ลบข้ามเครื่อง · หน้าวาดใหม่เอง', async ({ browser }) => {
    const mk = async () => {
      const ctx = await browser.newContext({ baseURL: SRV });
      const page = await ctx.newPage();
      const o = await openPage(page, '/appointments.html', { sync: true });
      return { ctx, page, errors: o.errors };
    };
    const D1 = await mk(), D2 = await mk();
    const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
    const add = async (p, title, date) => { await p.click('#addBtn'); await p.fill('#fTitle', title); await p.fill('#fDate', date); await p.click('#fSave'); await expect(p.locator('#dlg')).toBeHidden(); };
    await add(D1.page, 'นัดเครื่องหนึ่ง', '2026-12-15');
    await add(D2.page, 'นัดเครื่องสอง', '2026-12-16');
    for (let i = 0; i < 2; i++) { await sync(D1.page); await sync(D2.page); }
    for (const d of [D1, D2]) {
      expect((await store(d.page)).map((r) => r.title).sort()).toEqual(['นัดเครื่องสอง', 'นัดเครื่องหนึ่ง']);
      await expect(d.page.locator('#upcoming .list-row')).toHaveCount(2);
    }
    await D1.page.clock.setFixedTime(new Date(NOW + 60000));
    await D1.page.locator('.list-row', { hasText: 'นัดเครื่องสอง' }).locator('[data-act="edit"]').click();
    await D1.page.click('#fDel');
    await D1.page.locator('dialog:has(.dialog-msg) .btn.danger').click();
    for (let i = 0; i < 2; i++) { await sync(D1.page); await sync(D2.page); }
    expect((await store(D2.page)).map((r) => r.title)).toEqual(['นัดเครื่องหนึ่ง']);
    await expect(D2.page.locator('#upcoming .list-row')).toHaveCount(1);
    for (const d of [D1, D2]) expect(d.errors).toEqual([]);
    await D1.ctx.close(); await D2.ctx.close();
  });
});
