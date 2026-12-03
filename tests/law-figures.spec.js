// known-answer ของ law-figure-calc.js (ช่องรูปประกอบบทเรียนกฎหมาย)
const { test, expect } = require('@playwright/test');
const F = require('../law-figure-calc.js');

test('split: แยกบรรทัด @image ออกจากข้อความ markdown', () => {
  const md = '## หัวข้อ\nข้อความ\n@image void-chart | ผังโมฆะ/โมฆียะ\n- ข้อ 1\n@image flow';
  expect(F.split(md)).toEqual([
    { type: 'md', text: '## หัวข้อ\nข้อความ' },
    { type: 'img', key: 'void-chart', caption: 'ผังโมฆะ/โมฆียะ' },
    { type: 'md', text: '- ข้อ 1' },
    { type: 'img', key: 'flow', caption: '' }
  ]);
});
test('split: key ผิดรูปแบบ/ไม่มี key = เป็นข้อความธรรมดา, ไม่มี @image = ก้อนเดียว', () => {
  expect(F.split('a\n@image\nb')).toEqual([{ type: 'md', text: 'a\n@image\nb' }]);
  expect(F.split('@image Bad Key!')).toEqual([{ type: 'md', text: '@image Bad Key!' }]);
  expect(F.split('')).toEqual([]);
});
test('strip: ตัดบรรทัด @image ออก (TTS/ค้นหา/ไฮไลต์)', () => {
  expect(F.strip('a\n@image k | x\nb')).toBe('a\nb');
  expect(F.strip('a\n@image k\nในภาพ\n@endimage\nb')).toBe('a\nในภาพ\nb'); // ข้อความในภาพยังอ่าน/ค้นได้
});
test('split: ข้อความในภาพ (@image … @endimage) = alt · ไม่มี @endimage = ข้อความธรรมดาเหมือนเดิม', () => {
  expect(F.split('ก\n@image t1 | ตาราง\nแถว 1\nแถว 2\n@endimage\nข')).toEqual([
    { type: 'md', text: 'ก' },
    { type: 'img', key: 't1', caption: 'ตาราง', alt: 'แถว 1\nแถว 2' },
    { type: 'md', text: 'ข' }
  ]);
  expect(F.split('@image t1\nx\n@image t2\ny')).toEqual([
    { type: 'img', key: 't1', caption: '' }, { type: 'md', text: 'x' }, { type: 'img', key: 't2', caption: '' }, { type: 'md', text: 'y' }]);
});
test('keys: รายการ key ตามลำดับ ไม่ซ้ำ', () => {
  expect(F.keys('@image a\n@image b | x\n@image a')).toEqual(['a', 'b']);
});
test('mapKey/clean: คีย์ต่อวิชา + ล้างข้อมูลที่ซิงก์มา', () => {
  expect(F.mapKey('nitikam', 'void-chart')).toBe('nitikam|void-chart');
  expect(F.clean({ id: 'abc123', name: 'x.png', mime: 'image/png', evil: 1 })).toEqual({ id: 'abc123', name: 'x.png', mime: 'image/png' });
  expect(F.clean({ id: '../x', mime: 'image/png' })).toBe(null);
  expect(F.clean({ id: 'abc', mime: 'text/html' })).toBe(null);
  expect(F.clean(null)).toBe(null);
});
test('fileUrl', () => { expect(F.fileUrl('a b')).toBe('/api/files?id=a%20b'); });

// ── หน้า classroom-law: ช่องรูปประกอบ (ไม่มีรูป = ไม่แสดง, เลือกรูป → ผูก → แสดง, เอาออก)
// เนื้อหานิติกรรมอยู่ใน R2 ns law แล้ว (แถว 9h) → ชุดวิชาจำลองผ่าน /api/files: ดัชนี → ชุดวิชา (บทที่ 5 มีบรรทัด @image) · อย่างอื่น = รูป
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const INDEX = { v: 1, at: '2026-11-29T00:00:00Z', courses: { nitikam: { summary: 'crs00001' } }, subjects: [] };
const COURSE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, exam: [], drill: [],
  lesson: { groups: [], parts: [1, 2, 3, 4, 5].map((n) => ({ title: 'บทที่ ' + n, md: 'ข้อความบทที่ ' + n + (n === 5 ? '\n@image void-vs-voidable | ผังโมฆะ/โมฆียะ\nท้ายบท' : '') })) } };
async function open(page, withFiles) {
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    if (u.searchParams.get('id') === 'idx00001') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INDEX) });
    if (u.searchParams.get('id') === 'crs00001') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(COURSE) });
    return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
  });
  await page.addInitScript((w) => {
    if (w) window.TANOT_FILES = { enabled: true };
    localStorage.setItem('ome:lang', 'th');
    localStorage.setItem('tanot:images:items', JSON.stringify([
      { id: 'img1', name: 'a.png', mime: 'image/png', createdAt: 2, prompt: 'x' },
      { id: 'img2', name: 'b.png', mime: 'image/png', createdAt: 1, prompt: 'y' }]));
  }, withFiles);
  await page.goto('/classroom-law.html#course-nitikam');
  if (withFiles) await page.waitForSelector('#clLessonBody [data-lopen]');
}
test('หน้า: ไม่มีที่เก็บไฟล์ (ไม่ใช่ pages.dev) = ไม่มีเนื้อหา ไม่มีช่อง/ปุ่ม/ข้อความรูปเลย', async ({ page }) => {
  await open(page, false);
  await expect(page.locator('#clLessonBody [role=status]')).toBeVisible();
  expect(await page.locator('[data-lopen]').count()).toBe(0);
  expect(await page.locator('.lfig, .lfig-slot, [data-figpick]').count()).toBe(0);
  expect(await page.locator('#clLessonBody').innerText()).not.toContain('@image');
});
test('หน้า: ยังไม่ผูก = ไม่มีรูป ไม่มีข้อความ @image', async ({ page }) => {
  await open(page, true);
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(4).click();
  await expect(page.locator('#viewLessons')).toBeVisible();
  expect(await page.locator('figure.lfig').count()).toBe(0);
  expect(await page.locator('#lsText').innerText()).not.toContain('@image');
});
test('หน้า: เลือกรูป → แสดงในบทเรียน + เก็บเฉพาะ ref + เอารูปออกได้', async ({ page }) => {
  await open(page, true);
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(4).click();
  const btn = page.locator('[data-figpick="void-vs-voidable"]');
  await expect(btn).toBeVisible();
  await btn.click();
  await page.locator('.lfig-th').first().click();
  await expect(page.locator('figure.lfig img')).toHaveCount(1);
  await expect(page.locator('figure.lfig img')).toHaveAttribute('src', '/api/files?id=img1');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:figures')));
  expect(stored).toEqual({ 'nitikam|void-vs-voidable': { id: 'img1', name: 'a.png', mime: 'image/png' } });
  await page.locator('[data-figdel]').click();
  await expect(page.locator('figure.lfig')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:figures')))).toEqual({});
});
test('หน้า: ผูกรูปไว้แล้ว เปิดหน้าใหม่ = เห็นรูป', async ({ page }) => {
  await open(page, true);
  await page.evaluate(() => localStorage.setItem('tanot:law:figures', JSON.stringify({ 'nitikam|void-vs-voidable': { id: 'img2', mime: 'image/png' } })));
  await page.reload(); await page.waitForSelector('#clLessonBody [data-lopen]');
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(4).click();
  await expect(page.locator('figure.lfig img')).toHaveAttribute('src', '/api/files?id=img2');
});
test('หน้า: วิชาที่ลบเนื้อหาแล้ว (ป.พ.พ.) ยังเปิดได้ มีข้อความไม่มีเนื้อหา + เครื่องมือโน้ตยังอยู่', async ({ page }) => {
  await open(page, false);
  await page.goto('/classroom-law.html#subject-civil');
  await expect(page.locator('#clLessonBody')).toContainText('ยังไม่มีเนื้อหาสรุป');
  await expect(page.locator('#bpNoteSubj')).toHaveValue('ป.พ.พ.');
});

// ── ชื่อหัวข้อข้อสอบมาจาก topics ของชุดวิชานั้นเอง (หลายวิชาไม่ปนกัน) · ไม่มีชื่อ = "หัวข้อ n"
test('หน้า: ชื่อหัวข้อข้อสอบแยกตามวิชา', async ({ page }) => {
  const idx = { v: 1, at: '2026-11-29T00:00:00Z', courses: { nitikam: { summary: 'crsN0001' }, vipaeng: { summary: 'crsV0001' } }, subjects: [] };
  const mk = (sid, label) => ({ v: 1, subject: sid, kind: 'summary', topics: { 1: label }, drill: [],
    exam: [{ topic: 1, q: 'คำถามทดสอบ ' + sid, a: 'คำตอบ' }, { topic: 2, q: 'คำถามสอง ' + sid, a: 'คำตอบ' }],
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'ข้อความ' }] } });
  const files = { idx00001: idx, crsN0001: mk('nitikam', 'หัวข้อทดสอบหนึ่ง'), crsV0001: mk('vipaeng', 'หัวข้อทดสอบสอง') };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-vipaeng');
  const hd = page.locator('#clExamBody .exgroup-hd');
  await expect(hd.first()).toHaveText('หัวข้อทดสอบสอง');
  await expect(hd.nth(1)).toHaveText('หัวข้อ 2');
  await page.goto('/classroom-law.html#course-nitikam');
  await expect(hd.first()).toHaveText('หัวข้อทดสอบหนึ่ง');
});

// ── โหมดอ่าน (แถว 9g2 S1): การ์ดสรุปแสดงชื่อหัวข้อจริง → อ่านเต็มจอ · ถัดไป = อ่านแล้ว · สารบัญติ๊ก · กลับ/ปุ่มย้อนกลับปิด · อ่านต่อ
test('หน้า: บทสรุปวิชา → โหมดอ่านเต็มจอ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, true);
  await expect(page.locator('#clLessonBody .lt-list .lt-t')).toHaveText(['บทที่ 1', 'บทที่ 2', 'บทที่ 3', 'บทที่ 4', 'บทที่ 5']);
  await expect(page.locator('.lchip')).toHaveCount(0);
  await page.locator('.lt-resume [data-lopen]').click();
  await expect(page.locator('#viewLessons')).toBeVisible();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await expect(page.locator('#lsText')).toContainText('ข้อความบทที่ 1');
  expect((await page.locator('#lsText').boundingBox()).y).toBeLessThan(300);
  await expect(page.locator('#lsPrev')).toBeDisabled();
  await page.click('#lsNext');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:barprep:lessonread')).nitikam)).toEqual({ 'บทที่ 1': 1 });
  await page.click('#lrToc');
  await expect(page.locator('[data-crs="0"] .sr-only')).toHaveText('อ่านแล้ว');
  await expect(page.locator('[data-crs="1"]')).toHaveAttribute('aria-current', 'true');
  await page.click('[data-crs="4"]');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 5');
  await expect(page.locator('#lsText')).not.toContainText('@image');
  await page.check('#lrRead');
  await page.click('#lrNoteBtn');
  await page.fill('#lrNote', 'โน้ตสมมุติ');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:barprep:lessonnote')).nitikam)).toEqual({ 'บทที่ 5': 'โน้ตสมมุติ' });
  await page.goBack(); // ปุ่มย้อนกลับของเบราว์เซอร์ปิดโหมดอ่าน ไม่ออกจากหน้าวิชา
  await expect(page.locator('#viewLessons')).toBeHidden();
  await expect(page).toHaveURL(/#course-nitikam$/);
  await expect(page.locator('#clLessonBody .lprog-txt')).toContainText('2/5');
  await expect(page.locator('.lt-resume .mini')).toHaveText('บทที่ 5');
  await page.locator('.lt-resume [data-lopen]').click();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 5');
  await page.click('#lrBack');
  await expect(page.locator('#viewLessons')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/lr-on/);
  expect(errors).toEqual([]);
});

// ── ภาพตาราง/แผนภูมิที่มากับเนื้อหาวิชา (course.figs → ไฟล์ข้อความ data URI ใน R2 ns law) + เส้นเว้นให้เขียน
test('หน้า: ภาพจากเนื้อหาวิชาแสดงเอง + ข้อความในภาพพับไว้ + เส้นจุด = เส้นเว้นให้เขียน', async ({ page }) => {
  const DATA = 'data:image/png;base64,' + PNG.toString('base64');
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { nitikam: { full: 'crsF0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'nitikam', kind: 'full', topics: {}, exam: [], drill: [], figs: { 'tb-1': 'figT0001', bad: '../x' },
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'ก่อนภาพ\n\n@image tb-1\n\nแถวในตาราง\n\n@endimage\n\nหลังภาพ\n\n........................\n\n@image none-1\n\nข้อความภาพที่ไม่มีไฟล์\n\n@endimage' }] } };
  const files = { idx00001: idx, crsF0001: JSON.stringify(crs), figT0001: DATA };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'text/plain', body: typeof f === 'string' ? f : JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-nitikam');
  await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
  const img = page.locator('#lsText figure.lfig-doc img');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('src', DATA);
  await expect(page.locator('#lsText details.lfig-txt summary')).toHaveText('ข้อความในภาพ');
  await expect(page.locator('#lsText details.lfig-txt')).not.toHaveAttribute('open', '');
  await expect(page.locator('#lsText details.lfig-txt')).toContainText('แถวในตาราง');
  await expect(page.locator('#lsText')).toContainText('ข้อความภาพที่ไม่มีไฟล์'); // ไม่มีไฟล์ภาพ = ข้อความธรรมดา
  await expect(page.locator('#lsText .write-line')).toHaveCount(1);
  expect(await page.locator('#lsText').innerText()).not.toMatch(/@image|@endimage|\.{10}/);
});
