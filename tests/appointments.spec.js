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
