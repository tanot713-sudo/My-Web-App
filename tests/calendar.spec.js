// @ts-check
// นัดหมายบนหน้าวันนี้ (index.html + calendar-calc.js + home-calc.js) — ROADMAP แถว 15
const { test, expect } = require('@playwright/test');
const path = require('path');
const { prepare } = require('./helpers');
const { NOW, NOW_MS, seedFull, ymd } = require('./home-fixtures');

const C = require(path.join(__dirname, '..', 'calendar-calc.js'));

async function openHome(page, { data = false, events, custom, width = 1100, theme = 'light', lang } = {}) {
  const errors = await prepare(page, { theme });
  if (lang) await page.addInitScript((l) => localStorage.setItem('ome:lang', l), lang);
  if (data) await page.addInitScript(seedFull);
  if (events) await page.addInitScript((v) => localStorage.setItem('tanot:calendar:events', JSON.stringify(v)), events);
  if (custom) await page.addInitScript((v) => localStorage.setItem('tanot:reminders:custom', JSON.stringify(v)), custom);
  await page.clock.setFixedTime(NOW);
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/index.html', { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  await page.waitForSelector('#todoBody > *');
  return errors;
}

test.describe('calendar-calc.js (known-answer)', () => {
  test('makeEvent: ตรวจช่องบังคับและค่าเริ่มต้น remindMin=30', () => {
    expect(C.makeEvent({ title: '  ', date: '2026-09-30', time: '14:00' }, NOW_MS, 'e1')).toEqual({ error: 'title' });
    expect(C.makeEvent({ title: 'นัด', date: 'bad', time: '14:00' }, NOW_MS, 'e1')).toEqual({ error: 'date' });
    expect(C.makeEvent({ title: 'นัด', date: '2026-09-30', time: '' }, NOW_MS, 'e1')).toEqual({ error: 'time' });
    expect(C.makeEvent({ title: 'นัด', date: '2026-09-30', time: '14:00', endTime: '13:00' }, NOW_MS, 'e1')).toEqual({ error: 'endTime' });

    const ok = C.makeEvent({ title: 'ประชุมทีม', date: '2026-09-30', time: '14:00', endTime: '15:30', place: 'ห้อง A' }, NOW_MS, 'e1');
    expect(ok.row).toEqual({
      id: 'e1', title: 'ประชุมทีม', date: '2026-09-30', allDay: false,
      time: '14:00', endTime: '15:30', place: 'ห้อง A', remindMin: 30, createdAt: NOW_MS,
    });

    const allDay = C.makeEvent({ title: 'วันหยุด', date: '2026-10-01', allDay: true, remindMin: null }, NOW_MS, 'e2');
    expect(allDay.row).toMatchObject({ id: 'e2', allDay: true, time: '', endTime: '', remindMin: null });
  });

  test('remindAtMs & reminders: นัดปกติคำนวณจากเวลาจริง, allDay ยึด 08:00 น. เวลาไทย, กรองที่เลยเวลาออก', () => {
    const timed = { id: 'e1', title: 'หมอฟัน', date: '2026-09-30', allDay: false, time: '14:00', endTime: '', place: 'คลินิก', remindMin: 30 };
    const allDay = { id: 'e2', title: 'ส่งรายงาน', date: '2026-10-01', allDay: true, time: '', endTime: '', place: '', remindMin: 0 };
    const past = { id: 'e3', title: 'เช้า', date: '2026-09-30', allDay: false, time: '09:00', endTime: '', place: '', remindMin: 15 };
    const noRem = { id: 'e4', title: 'ไม่เตือน', date: '2026-10-02', allDay: false, time: '10:00', endTime: '', place: '', remindMin: null };

    expect(C.remindAtMs(timed)).toBe(new Date('2026-09-30T13:30:00+07:00').getTime());
    expect(C.remindAtMs(allDay)).toBe(new Date('2026-10-01T08:00:00+07:00').getTime());
    expect(C.remindAtMs(noRem)).toBeNull();

    const rem = C.reminders([timed, allDay, past, noRem], NOW_MS);
    expect(rem.map((r) => [r.id, r.due_at, r.kind, r.url])).toEqual([
      ['cal:e1', new Date('2026-09-30T13:30:00+07:00').getTime(), 'push', 'index.html#agenda'],
      ['cal:e2', new Date('2026-10-01T08:00:00+07:00').getTime(), 'push', 'index.html#agenda'],
    ]);
  });

  test('agendaItems: รวมนัด 7 วัน + คำเตือนจาก palette, เรียงตามเวลา, นัดวันนี้ที่จบแล้วติด past=true', () => {
    const events = [
      { id: 'past', title: 'ประชุมเช้า', date: ymd(0), allDay: false, time: '08:00', endTime: '09:00' },
      { id: 'soon', title: 'คุยงาน', date: ymd(0), allDay: false, time: '11:30', endTime: '' },
      { id: 'all', title: 'วันเกิดเพื่อน', date: ymd(2), allDay: true },
      { id: 'far', title: 'ไกลเกิน 7 วัน', date: ymd(8), allDay: true },
    ];
    const custom = [
      { id: 'c1', title: 'โทรหาช่าง', at: new Date('2026-09-30T15:00:00+07:00').getTime() },
      { id: 'cPast', title: 'ผ่านไปแล้ว', at: NOW_MS - 60000 },
    ];
    const items = C.agendaItems(events, custom, NOW_MS, 7);
    expect(items.map((x) => [x.id, x.source, !!x.past])).toEqual([
      ['past', 'calendar', true],
      ['soon', 'calendar', false],
      ['c1', 'reminder', false],
      ['all', 'calendar', false],
    ]);
  });

  test('todayTodos: เฉพาะวันนี้ที่ยังไม่จบ, ≤ 2 ชม. เป็น warn, อื่นๆ เป็น info', () => {
    const events = [
      { id: 'past', title: 'จบแล้ว', date: ymd(0), allDay: false, time: '08:00', endTime: '09:00' },
      { id: 'soon', title: 'อีก 1 ชม.', date: ymd(0), allDay: false, time: '11:30', endTime: '' },
      { id: 'later', title: 'บ่ายนี้', date: ymd(0), allDay: false, time: '15:00', endTime: '' },
      { id: 'all', title: 'ทั้งวันนี้', date: ymd(0), allDay: true },
      { id: 'tmr', title: 'พรุ่งนี้', date: ymd(1), allDay: false, time: '09:00' },
    ];
    const custom = [
      { id: 'c1', title: 'เตือนใกล้ถึง', at: NOW_MS + 3600000 },
    ];
    const todos = C.todayTodos(events, custom, NOW_MS);
    expect(todos.map((x) => [x.id, x.urgency])).toEqual([
      ['all', 'info'],
      ['soon', 'warn'],
      ['c1', 'warn'],
      ['later', 'info'],
    ]);
  });
});

test.describe('index.html — นัดหมายบนหน้าวันนี้', () => {
  test('การ์ดว่าง → เพิ่มนัด → แสดงในการ์ดและต้องทำวันนี้ → แก้ไข → ลบ', async ({ page }) => {
    const errs = await openHome(page, { data: false });
    await expect(page.locator('#boxAgenda')).toBeVisible();
    await expect(page.locator('#agendaBody .empty')).toBeVisible();

    // เปิดกล่องเพิ่มนัดจากปุ่มในการ์ด
    await page.locator('#qaAgenda').click();
    await expect(page.locator('#calDialog')).toBeVisible();
    await page.locator('#calTitle').fill('พบลูกค้า');
    await page.locator('#calDate').fill('2026-09-30');
    await page.locator('#calTime').fill('11:30');
    await page.locator('#calPlace').fill('สีลม');
    await page.locator('#calSave').click();

    await expect(page.locator('#calDialog')).toBeHidden();
    await expect(page.locator('#agendaBody')).toContainText('พบลูกค้า');
    await expect(page.locator('#agendaBody')).toContainText('11:30');
    await expect(page.locator('#agendaBody')).toContainText('สีลม');

    // โผล่ใน "ต้องทำวันนี้" ด้วยระดับ warn (ห่าง 1 ชม. ≤ 2 ชม.)
    const calTodo = page.locator('#todoBody .todo-row[data-kind="cal"]');
    await expect(calTodo).toHaveCount(1);
    await expect(calTodo).toContainText('พบลูกค้า');
    await expect(calTodo.locator('.pill')).toHaveClass(/warn/);

    // กดที่แถวเพื่อแก้ไข
    await page.locator('#agendaBody .agenda-row').first().click();
    await expect(page.locator('#calDialog')).toBeVisible();
    await page.locator('#calTitle').fill('พบลูกค้า (อัปเดต)');
    await page.locator('#calSave').click();
    await expect(page.locator('#agendaBody')).toContainText('พบลูกค้า (อัปเดต)');

    // ลบนัด
    await page.locator('#agendaBody .agenda-row').first().click();
    await page.locator('#calDelete').click();
    await page.locator('dialog.dialog:not(#calDialog) .btn.danger').click();
    await expect(page.locator('#agendaBody .empty')).toBeVisible();
    await expect(page.locator('#todoBody .todo-row[data-kind="cal"]')).toHaveCount(0);
    expect(errs).toEqual([]);
  });

  test('สลับภาษาไทย ↔ อังกฤษสด + จัดหน้าแรกย้าย/ซ่อนการ์ดนัดหมายได้', async ({ page }) => {
    const events = [
      { id: 'e1', title: 'Team Sync', date: ymd(0), allDay: false, time: '14:00', endTime: '15:00', place: 'Room 2', remindMin: 30, createdAt: NOW_MS },
    ];
    await openHome(page, { events, lang: 'en' });
    await expect(page.locator('#hAgenda')).toHaveText('Agenda');
    await expect(page.locator('#agendaBody')).toContainText('Team Sync');
    await expect(page.locator('#agendaBody')).toContainText('Today');

    // เปิดจัดหน้าแรก ซ่อน agenda
    await page.locator('#qaLayout').click();
    await page.locator('#layoutRows input[data-box="agenda"]').uncheck();
    await page.locator('#layoutDone').click();
    await expect(page.locator('#boxAgenda')).toBeHidden();
  });
});
