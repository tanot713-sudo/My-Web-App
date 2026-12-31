// ฝึกสอบเขียน (ห้องเรียนกฎหมาย): LawCalc.cleanCourse รับ write + การ์ดในหน้า + ร่างคำตอบใน tanot:law:writedraft
// ข้อความทั้งหมดแต่งขึ้นสำหรับเทสต์ (เนื้อหาจริงอยู่ใน R2 เท่านั้น)
const { test, expect } = require('@playwright/test');
const { exm } = require('./law-ui.js');
const L = require('../law-calc.js');
const F = require('../law-form.js');

const BASE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, exam: [], drill: [], lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'ข้อความ' }] } };
const WRITE = [
  { id: 'ex-one', group: 'กลุ่มหนึ่ง', title: 'โจทย์หนึ่ง', facts: 'ข้อเท็จจริงสมมุติ\nบรรทัดสอง', tasks: [{ title: 'ร่างคำฟ้อง', points: 10, form: 'crim', answer: 'แนวคำตอบสมมุติ ก' }, { title: 'ร่างคำขอ', answer: 'แนวคำตอบสมมุติ ข' }] },
  { id: 'ex-two', group: 'กลุ่มสอง', title: 'โจทย์สอง', facts: 'ข้อเท็จจริงที่สอง', tasks: [{ title: 'ร่างคำร้อง', answer: 'แนวคำตอบสมมุติ ค' }] }
];

test('cleanCourse: write ผ่านครบไม่ตัดข้อความ + ทิ้งรายการผิดรูปแบบ', () => {
  const long = 'ก'.repeat(20000);
  const c = L.cleanCourse(Object.assign({}, BASE, { write: [
    WRITE[0],
    { id: 'Bad ID', title: 'x', facts: 'y', tasks: [{ title: 'a', answer: 'b' }] },
    { id: 'ex-one', title: 'ซ้ำ', facts: 'y', tasks: [{ title: 'a', answer: 'b' }] },
    { id: 'no-task', title: 'x', facts: 'y', tasks: [{ title: '', answer: 'b' }] },
    { id: 'long', title: 'ยาว', facts: long, tasks: [{ title: 't', points: -3, form: 'Bad<x>', answer: long, evil: 1 }] },
    null
  ] }), 'nitikam');
  expect(c.write.map((w) => w.id)).toEqual(['ex-one', 'long']);
  expect(c.write[0]).toEqual(WRITE[0]);
  expect(c.write[1]).toEqual({ id: 'long', group: '', title: 'ยาว', facts: long, tasks: [{ title: 't', answer: long }] });
  expect(L.cleanCourse(BASE, 'nitikam').write).toEqual([]);
});

async function open(page, write) {
  const files = { idx00001: { v: 1, at: '2026-11-29T00:00:00Z', courses: { nitikam: { summary: 'crs00001' } }, subjects: [] }, crs00001: Object.assign({}, BASE, write ? { write } : {}) };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; if (!localStorage.getItem('ome:lang')) localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-nitikam/exam');
  await page.waitForSelector('#clSubjTabs .tab.on'); await page.waitForFunction(() => document.querySelector('#clLessonBody [data-lopen]'));
}

test('หน้า: ไม่มี write = ไม่มีการ์ดสอบเขียน', async ({ page }) => {
  await open(page, null);
  await expect(page.locator('#clWriteCard')).toBeHidden();
});

test('หน้า: เลือกโจทย์ เขียนร่าง → เก็บใน tanot:law:writedraft, เปิดใหม่ยังอยู่, ลบหมด = ลบคีย์ย่อย', async ({ page }) => {
  await open(page, WRITE);
  await exm(page, 'write');
  const card = page.locator('#clWriteCard');
  await expect(card).toBeVisible();
  await expect(page.locator('#clWriteSel optgroup')).toHaveCount(2);
  await expect(card.locator('.wr-facts')).toHaveText('ข้อเท็จจริงสมมุติ\nบรรทัดสอง');
  await expect(card.locator('.wr-task')).toHaveCount(2);
  await expect(card.locator('.wr-task').first()).toContainText('10 คะแนน');
  const ans = card.locator('.wr-ans').first();
  await expect(ans).toBeHidden();
  await card.locator('details.disclosure summary').first().click();
  await expect(ans).toHaveText('แนวคำตอบสมมุติ ก');

  await card.locator('textarea').nth(1).fill('ร่างของฉัน');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:writedraft') || '{}'))).toEqual({ 'nitikam|ex-one|1': 'ร่างของฉัน' });

  await page.locator('#clWriteSel').selectOption('ex-two');
  await expect(card.locator('.wr-facts')).toHaveText('ข้อเท็จจริงที่สอง');
  await expect(card.locator('textarea')).toHaveCount(1);
  await expect(card.locator('textarea')).toHaveValue('');

  await page.reload(); await page.waitForSelector('#clWriteCard textarea');
  await expect(card.locator('textarea').nth(1)).toHaveValue('ร่างของฉัน');
  await card.locator('textarea').nth(1).fill('');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:writedraft') || '{}'))).toEqual({});
});

test('หน้า: ภาษาอังกฤษ — หัวการ์ด/ป้ายเป็นอังกฤษ ข้อความโจทย์คงเดิม', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
  await open(page, WRITE);
  await exm(page, 'write');
  const card = page.locator('#clWriteCard');
  await expect(page.locator('#clFxT')).toHaveText('Writing');
  await expect(card.locator('.wr-task').first()).toContainText('10 points');
  await expect(card.locator('details.disclosure summary').first()).toHaveText('Model answer');
});

test('LawForm: ทุกแบบฟอร์มสร้างหน้า A4 ครบ + คำฟ้องมีหน้าคำขอท้าย + รหัสแปลกเป็นกระดาษเปล่า + escape', () => {
  expect(F.IDS).toEqual(['crim', 'civil', 'motion', 'request', 'statement', 'answer', 'letter', 'blank']);
  const pages = (id) => (F.html({ forms: [{ form: id }] }).match(/<section class="pg/g) || []).length;
  expect(F.IDS.map(pages)).toEqual([3, 3, 2, 2, 2, 2, 2, 2]);
  const crim = F.html({ forms: [{ form: 'crim' }] });
  expect(crim).toContain('คำขอท้ายคำฟ้องอาญา');
  expect(crim).toContain('ความอาญา');
  expect(crim).not.toContain('จำนวนทุนทรัพย์');
  const civil = F.html({ forms: [{ form: 'civil' }] });
  expect(civil).toContain('จำนวนทุนทรัพย์');
  expect(civil).toContain('>คำขอท้ายคำฟ้อง<');
  expect(F.html({ forms: [{ form: 'letter' }] })).toContain('ขอแสดงความนับถือ');
  expect(F.norm('Bad<x>')).toBe('blank');
  expect(F.norm('__proto__')).toBe('blank');
  const x = F.html({ title: '<b>t', facts: 'a<script>x</script>', tasks: ['<em>'], forms: [{ form: 'motion', caption: '<u>' }] });
  expect(x).not.toMatch(/<b>t|<script>x|<em>|<u>/);
  expect(x).toContain('&lt;script&gt;x');
  expect(F.label('motion', 'en')).toBe('Motion');
});

test('หน้า: ปุ่มพิมพ์โจทย์/ข้อ/แบบฟอร์มเปล่า เปิดเอกสารที่มีแบบฟอร์มตรงชนิด', async ({ page }) => {
  await open(page, WRITE);
  await exm(page, 'write');
  await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }; });
  const read = () => page.evaluate(async () => { const u = window.__opened.pop(); return (await fetch(u)).text(); });
  await page.locator('[data-wprint="all"]').click();
  let h = await read();
  expect(h).toContain('ข้อเท็จจริงสมมุติ');
  expect(h).toContain('คำขอท้ายคำฟ้องอาญา');
  expect((h.match(/<section class="pg/g) || []).length).toBe(1 + 3 + 2);
  await page.locator('[data-wprint="1"]').click();
  h = await read();
  expect(h).not.toContain('ข้อเท็จจริงสมมุติ');
  expect((h.match(/<section class="pg/g) || []).length).toBe(2);
  await page.locator('#clFormSel').selectOption('civil');
  await page.locator('#clFormPrint').click();
  h = await read();
  expect(h).toContain('จำนวนทุนทรัพย์');
});
