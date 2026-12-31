// known-answer ของ law-figure-calc.js (ช่องรูปประกอบบทเรียนกฎหมาย)
const { test, expect } = require('@playwright/test');
const { exm, tool } = require('./law-ui.js');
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
  const hd = page.locator('#exqList .exgroup-hd');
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
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page.locator('#viewLessons')).toBeVisible();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await expect(page.locator('#lsText')).toContainText('ข้อความบทที่ 1');
  expect((await page.locator('#lsText').boundingBox()).y).toBeLessThan(300);
  await expect(page.locator('#lsPrev')).toBeDisabled();
  await page.click('#lsNext');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:barprep:lessonread')).nitikam)).toEqual({ 'บทที่ 1': 1 });
  await tool(page, 'lrToc');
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
  await expect(page.locator('#clLessonBody .lt-prog')).toHaveAttribute('aria-label', /2\/5/);
  await expect(page.locator('#clLessonBody .ticks > i.on')).toHaveCount(2);
  await expect(page.locator('#clLessonBody .lt-go b')).toHaveText('บทที่ 5');
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 5');
  await page.click('#lrBack');
  await expect(page.locator('#viewLessons')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/lr-on/);
  expect(errors).toEqual([]);
});

// ── ตาราง/แผนภูมิของเนื้อหาวิชา (course.figs = โครงเวกเตอร์) วาดใหม่เป็น SVG ด้วยธีม + เส้นเว้นให้เขียน
test('cleanCourse: figs รับเฉพาะโครงที่ถูกรูปแบบ (d มีแต่ M/L/C/Z ตัวเลข) ไม่งั้นทิ้งทั้งภาพ', () => {
  const L = require('../law-calc.js');
  const ok = { w: 100, h: 50, p: [['M1 1L99 1L99 49Z', 's', 'l', 0.75]], r: [[4, 20, 16, 1, 40, 'หัวตาราง']] };
  const c = L.cleanCourse({ v: 1, subject: 'x', lesson: { parts: [] }, figs: {
    t1: ok, evil: { w: 1, h: 1, p: [['M0 0"/><script>', '', '', 1]], r: [] }, badcol: { w: 1, h: 1, p: [['M0 0', 'red', '', 1]], r: [] },
    badtxt: { w: 1, h: 1, p: [], r: [[0, 0, 1, 2, 0, 'x']] }, 'Bad Key': ok } }, 'x');
  expect(Object.keys(c.figs)).toEqual(['t1']);
  expect(c.figs.t1).toEqual(ok);
});
test('หน้า: ตาราง/แผนภูมิวาดเป็น SVG ด้วยธีม (ไม่ใช่รูป) + ข้อความในภาพไม่ซ้ำ + เส้นจุด = เส้นเว้นให้เขียน', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { nitikam: { full: 'crsF0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'nitikam', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'tb-1': { w: 200, h: 60, p: [['M2 2L198 2L198 30L2 30Z', 's', 'l', 0.75], ['M2 30L198 30', '', 'k', 1]], r: [[10, 20, 16, 1, 60, 'หัวตาราง'], [10, 50, 16, 0, 60, 'แถวในตาราง']] } },
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: ['ก่อนภาพ', '@image tb-1', 'หัวตาราง', 'แถวในตาราง', '@endimage', 'หลังภาพ', '........................',
      '@image none-1', 'ข้อความภาพที่ไม่มีโครง', '@endimage'].join('\n\n') }] } };
  const files = { idx00001: idx, crsF0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-nitikam');
  await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
  const svg = page.locator('#lsText figure.lvec svg');
  await expect(svg).toHaveCount(1);
  await expect(svg.locator('text')).toHaveText(['หัวตาราง', 'แถวในตาราง']);
  await expect(svg.locator('path.f-s')).toHaveCount(1);
  expect(await page.locator('#lsText img').count()).toBe(0);
  const txt = await page.locator('#lsText').innerText();
  expect(txt.split('แถวในตาราง').length - 1).toBe(1); // ข้อความในภาพไม่แสดงซ้ำนอก SVG
  await expect(page.locator('#lsText')).toContainText('ข้อความภาพที่ไม่มีโครง'); // ไม่มีโครง = ข้อความธรรมดา
  await expect(page.locator('#lsText .write-line')).toHaveCount(1);
  expect(txt).not.toMatch(/@image|@endimage|\.{10}/);
});

// ── ลายมือปากกา (iPad) บนเส้นเว้นให้เขียน: ยึดกับเส้นที่เขียน (ไม่ใช่ย่อหน้าข้อความก่อนหน้า)
test('หน้า: เขียนด้วยปากกาบนเส้นเว้นให้เขียนเส้นที่ 2 = ยึดกับเส้นนั้น และวาดกลับที่เส้นเดิม', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { nitikam: { full: 'crsF0001' } }, subjects: [] };
  const dots = '..............................';
  const crs = { v: 1, subject: 'nitikam', kind: 'full', topics: {}, exam: [], drill: [],
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: ['จดบันทึก', dots, dots, dots, 'ท้ายบท'].join('\n\n') }] } };
  const files = { idx00001: idx, crsF0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-nitikam');
  await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
  const line = page.locator('#lsText .write-line').nth(1);
  await expect(page.locator('#lsText .write-line')).toHaveCount(3);
  await tool(page, 'lrPen');
  const b = await line.boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + 160, b.y + b.height / 2, { steps: 10 }); await page.mouse.up();
  const ink = async () => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ink') || '[]'));
  await expect.poll(async () => (await ink()).length).toBe(1);
  expect((await ink())[0]).toMatchObject({ blk: 2, bq: '…' }); // 0 = "จดบันทึก" · 1–3 = เส้นเขียน
  await page.click('#lrInkDone');
  await page.reload();
  if (!(await page.locator('#viewLessons').isVisible())) await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
  await expect(page.locator('#lsText .write-line')).toHaveCount(3);
  await expect(page.locator('#lrInk path')).toHaveCount(1);
  const b2 = await page.locator('#lsText .write-line').nth(1).boundingBox(), q = await page.locator('#lrInk path').boundingBox();
  expect(Math.abs(q.y + q.height / 2 - (b2.y + b2.height / 2))).toBeLessThan(10);
  // ล้างลายมือหน้านี้ (แถบปากกา) → ยืนยัน → หาย · เลิกทำได้
  await tool(page, 'lrPen');
  await page.click('#lrInkClear');
  await page.locator('dialog[open] .dialog-foot .btn.danger').click();
  await expect.poll(async () => (await ink()).length).toBe(0);
  await expect(page.locator('#lrInk path')).toHaveCount(0);
  await expect(page.locator('#lrInkClear')).toBeDisabled();
  await page.click('#lrInkUndo');
  await expect.poll(async () => (await ink()).length).toBe(1);
  await page.click('#lrInkDone');
  // ล้างลายมือทั้งวิชา (หน้าวิชา): ปุ่มมีเฉพาะเมื่อมีลายมือ
  await page.click('#lrBack');
  await page.click('#clMoreBtn');
  await expect(page.locator('#clInkClearAll')).toBeVisible();
  await page.click('#clInkClearAll');
  await page.locator('dialog[open] .dialog-foot .btn.danger').click();
  await expect.poll(async () => (await ink()).length).toBe(0);
  await expect(page.locator('#clInkClearAll')).toBeHidden();
});

// ── วิชาพยาน (แถว 9g6): วิชาเนื้อหาเต็มวิชาที่สองใช้ทุกส่วนของหน้าได้แบบเดียวกับวิชาทนาย (ไม่มีโค้ดผูกกับ id วิชา)
test('วิชาพยาน: การ์ดหน้าแรก · บทเรียนแบ่งกลุ่ม · แผนภูมิ SVG · สอบเขียน · ตัวบท ป.วิ.พ./ป.วิ.อ./ป.พ.พ.', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { phayan: { full: 'crsP0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'phayan', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'fl-1': { w: 200, h: 60, p: [['M2 2L98 2L98 30L2 30Z', '', 'l', 0.75], ['M98 16L150 16', '', 'k', 1]], r: [[10, 20, 16, 0, 60, 'ข้อพิพาท'], [110, 20, 16, 1, 60, 'คำฟ้อง']] } },
    write: [{ id: 'ex-1', group: 'แบบฝึกหัด', title: 'ข้อ 1 ภาระการพิสูจน์', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: 'แนวคำตอบ', answer: 'คำตอบสมมุติ' }] }],
    lesson: { groups: [{ label: 'บรรยาย', count: 1 }, { label: 'สัมมนา', count: 1 }], parts: [
      { title: 'ครั้งที่ 1: บทนำ', md: '### หัวข้อย่อย\n\nเนื้อหาครั้งที่ 1' },
      { title: 'สัมมนา 1: แผนผัง', md: ['ก่อนภาพ', '@image fl-1', 'ข้อพิพาท คำฟ้อง', '@endimage', 'หลังภาพ'].join('\n\n') }] } };
  const files = { idx00001: idx, crsP0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="phayan"]');
  await expect(card).toContainText('พยาน');
  await card.locator('.title a').click();
  await expect(page.locator('#clLessonBody .lt-go small')).toHaveText('เริ่มอ่าน');
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-phayan$/);
  await expect(page.locator('#lsTitle')).toHaveText('ครั้งที่ 1: บทนำ');
  await page.click('#lrBack');
  await expect(page.locator('#clLessonBody')).toContainText('บรรยาย');
  await expect(page.locator('#clLessonBody')).toContainText('สัมมนา');
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(1).click();
  await expect(page.locator('#lsText figure.lvec svg text')).toHaveText(['ข้อพิพาท', 'คำฟ้อง']);
  expect(await page.locator('#lsText img').count()).toBe(0);
  await page.click('#lrBack');
  await page.goto('/classroom-law.html#course-phayan/exam');
  await exm(page, 'write');
  await expect(page.locator('#clWriteCard')).toBeVisible();
  await expect(page.locator('#clWriteSel option')).toHaveText(['ข้อ 1 ภาระการพิสูจน์']);
  await expect(page.locator('#clWriteArea')).toContainText('ข้อเท็จจริงสมมุติ');
  await expect(page.locator('#clSubjTabs .tab')).toContainText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
});

// ── วิ.อาญา (แถว 9g7): วิชาเนื้อหาเต็มวิชาที่สาม — การ์ดหน้าแรก, บทเรียน 5 กลุ่ม, แผนภูมิ SVG, ย่อหน้าเลขฎีกาตัวหนา, สอบเขียนหลายข้อย่อย, ตัวบท ป.วิ.อ./ป.อ./พระธรรมนูญ
test('วิ.อาญา: การ์ดหน้าแรก · บทเรียนแบ่งกลุ่ม · แผนภูมิ SVG · สอบเขียน (ก)(ข) · ตัวบท ป.วิ.อ./ป.อ./พระธรรมนูญ', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { viaya: { full: 'crsV0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'viaya', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'fv-1': { w: 200, h: 60, p: [['M2 2L98 2L98 30L2 30Z', '', 'l', 0.75], ['M98 16L150 16', '', 'k', 1]], r: [[10, 20, 16, 0, 60, 'สอบสวน'], [110, 20, 16, 1, 60, 'ฟ้อง']] } },
    write: [
      { id: 'nb-1', group: 'ข้อสอบเนติบัณฑิต', title: 'สมัยสมมุติ อำนาจสอบสวน', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: '(ก)', answer: 'คำตอบ ก' }, { title: '(ข)', answer: 'คำตอบ ข' }] },
      { id: 'ex-1', group: 'ตัวอย่างข้อสอบในเอกสารประกอบ', title: 'ข้อ 1 การถอนฟ้อง', facts: 'โจทย์ที่สอง', tasks: [{ title: 'ธงคำตอบ', answer: 'ธงสมมุติ' }] }],
    lesson: { groups: [{ label: 'ภาค 1-2', count: 1 }, { label: 'ภาค 3-4', count: 1 }, { label: 'สรุป', count: 1 }], parts: [
      { title: 'ภาค 1-2 ครั้งที่ 1: การสอบสวน', md: '### หัวข้อย่อย\n\n**คำพิพากษาฎีกาที่ ๑/๒๕๖๘** ข้อความสมมุติ' },
      { title: 'ภาค 3-4 ครั้งที่ 1: แผนผัง', md: ['ก่อนภาพ', '@image fv-1', 'สอบสวน ฟ้อง', '@endimage', 'หลังภาพ'].join('\n\n') },
      { title: 'สรุป วิ.อาญา: ทบทวน', md: 'เนื้อหาสรุป' }] } };
  const files = { idx00001: idx, crsV0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="viaya"]');
  await expect(card).toContainText('วิ.อาญา');
  await card.locator('.title a').click();
  await expect(page.locator('#clLessonBody .lt-go small')).toHaveText('เริ่มอ่าน');
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-viaya$/);
  await expect(page.locator('#lsTitle')).toHaveText('ภาค 1-2 ครั้งที่ 1: การสอบสวน');
  await expect(page.locator('#lsText strong').first()).toHaveText('คำพิพากษาฎีกาที่ ๑/๒๕๖๘');
  await page.click('#lrBack');
  for (const g of ['ภาค 1-2', 'ภาค 3-4', 'สรุป']) await expect(page.locator('#clLessonBody')).toContainText(g);
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(1).click();
  await expect(page.locator('#lsText figure.lvec svg text')).toHaveText(['สอบสวน', 'ฟ้อง']);
  expect(await page.locator('#lsText img').count()).toBe(0);
  await page.click('#lrBack');
  await page.goto('/classroom-law.html#course-viaya/exam');
  await exm(page, 'write');
  await expect(page.locator('#clWriteCard')).toBeVisible();
  await expect(page.locator('#clWriteSel option')).toHaveText(['สมัยสมมุติ อำนาจสอบสวน', 'ข้อ 1 การถอนฟ้อง']);
  await expect(page.locator('#clWriteArea')).toContainText('ข้อเท็จจริงสมมุติ');
  await expect(page.locator('#clSubjTabs .tab')).toContainText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
});

// ── ภาษาอังกฤษกฎหมาย (แถว 9g11): วิชาเนื้อหาเต็ม ไม่มีชุดตัวบท · คู่คำศัพท์ (course.cards) → ปุ่มสร้าง flashcard เดิมในสมุดโน้ต · สอบเขียน
test('cleanCourse: cards รับเฉพาะคู่ q/a ที่เป็นข้อความ ไม่ยาวเกิน · ไม่มี = []', () => {
  const L = require('../law-calc.js');
  const c = L.cleanCourse({ v: 1, subject: 'english', lesson: { parts: [] }, cards: [
    { q: 'Sovereignty', a: 'อำนาจอธิปไตย' }, { q: '', a: 'x' }, { q: 'x' }, { q: 1, a: 'y' }, null, { q: 'y'.repeat(301), a: 'z' }, { q: 'Treaty', a: 'สนธิสัญญา', extra: 1 }] }, 'english');
  expect(c.cards).toEqual([{ q: 'Sovereignty', a: 'อำนาจอธิปไตย' }, { q: 'Treaty', a: 'สนธิสัญญา' }]);
  expect(L.cleanCourse({ v: 1, subject: 'x', lesson: { parts: [] } }, 'x').cards).toEqual([]);
});

test('ภาษาอังกฤษกฎหมาย: การ์ดหน้าแรก · บทเรียนแบ่งกลุ่ม · ไม่มีแท็บตัวบท · คู่คำศัพท์เป็น flashcard · สอบเขียน', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { english: { full: 'crsE0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'english', kind: 'full', topics: {}, exam: [], drill: [], figs: {},
    cards: [{ q: 'Sovereignty', a: 'อำนาจอธิปไตย' }, { q: 'Treaty', a: 'สนธิสัญญา' }],
    write: [{ id: 'nb76', group: 'ข้อสอบเนติบัณฑิต', title: 'สมัยสมมุติ', facts: '1. use of force', tasks: [{ title: 'ส่วนที่ 1', answer: '1. use of force การใช้กำลัง' }] }],
    lesson: { groups: [{ label: 'ภาคปกติ ครั้งที่ 1', count: 1 }, { label: 'ภาคค่ำ ครั้งที่ 1', count: 1 }], parts: [
      { title: 'มหาชน ครั้งที่ 1: Sovereignty', md: '### SOVEREIGNTY · THAI DEFINITION\n\nSupreme, independent authority, free from outside control\n\n⁠# ความหมาย Collocation' },
      { title: 'อาญา ภาคค่ำ ครั้งที่ 1: Why English for Lawyers?', md: 'เนื้อหาภาคค่ำ' }] } };
  const files = { idx00001: idx, crsE0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="english"]');
  await expect(card).toContainText('ภาษาอังกฤษกฎหมาย');
  await card.locator('.title a').click();
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-english$/);
  await expect(page.locator('#lsTitle')).toHaveText('มหาชน ครั้งที่ 1: Sovereignty');
  await expect(page.locator('#lsText h4')).toHaveText(['SOVEREIGNTY · THAI DEFINITION']); // "# ความหมาย" ไม่เป็นหัวข้อ
  await expect(page.locator('#lsText p').last()).toContainText('# ความหมาย Collocation');
  await page.click('#lrBack');
  for (const g of ['ภาคปกติ ครั้งที่ 1', 'ภาคค่ำ ครั้งที่ 1']) await expect(page.locator('#clLessonBody')).toContainText(g);
  await expect(page.locator('#clSubjTabs .tab')).toHaveText(['บทเรียน', 'ข้อสอบ', 'โน้ต']); // ไม่มีชุดตัวบท = ไม่มีแท็บตัวบท
  await page.goto('/classroom-law.html#course-english/exam');
  await expect(page.locator('#clWriteSel option')).toHaveText(['สมัยสมมุติ']);
  await page.goto('/classroom-law.html#course-english/notes');
  await page.click('#clNoteNew');
  await page.click('#bpAutoFlash');
  await expect(page.locator('#bpAutoFlashStatus')).toContainText('สร้างการ์ดใหม่ 2 ใบ');
  await expect(page.locator('#bpNoteList')).toContainText('Sovereignty');
  expect(await page.evaluate(() => window.__barprep.idbGetAllNotes().then((a) => a.map((n) => n.a)))).toContain('อำนาจอธิปไตย');
  await page.click('#bpAutoFlash');
  await expect(page.locator('#bpAutoFlashStatus')).toContainText('ไม่มีคำใหม่');
});

// ── ว่าความ (แถว 9g12): ชุดวิชาที่มีแต่โจทย์ร่างเอกสาร (write) จัดกลุ่มตามประเภทร่าง — ไม่มีแท็บบทเรียน เปิดที่แท็บข้อสอบ · ใช้ฝึกสอบเขียนเดิม (ร่างซิงก์ + แนวคำตอบ)
test('ว่าความ: ไม่มีบทเรียน → เปิดที่แท็บข้อสอบ · โจทย์จัดกลุ่มตามประเภทร่าง · ร่างคำตอบบันทึกได้', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { wakwam: { full: 'crsW0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'wakwam', kind: 'full', topics: {}, exam: [], drill: [], figs: {}, lesson: { groups: [], parts: [] },
    write: [
      { id: 'tanai-demand-loan', group: 'ร่างหนังสือ-สัญญา', title: '[วิชาทนาย] หนังสือทวงถามสมมุติ', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: 'ร่างหนังสือ', answer: 'แนวสมมุติ', form: 'letter' }] },
      { id: 'tanai-crim-1', group: 'ร่างคำฟ้อง', title: '[วิชาทนาย] คำฟ้องสมมุติ', facts: 'ข้อเท็จจริงคำฟ้อง', tasks: [{ title: 'ร่างคำฟ้อง', answer: 'แนวคำฟ้อง', form: 'crim' }] }] };
  const files = { idx00001: idx, crsW0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="wakwam"]');
  await expect(card).toContainText('ว่าความ');
  await card.locator('.title a').click();
  await expect(page).toHaveURL(/#course-wakwam$/);
  await expect(page.locator('#clSubjTabs .tab')).toHaveText(['ข้อสอบ', 'โน้ต']);
  await exm(page, 'write');
  await expect(page.locator('#clWriteCard')).toBeVisible();
  await expect(page.locator('#clWriteSel optgroup')).toHaveCount(2);
  expect(await page.locator('#clWriteSel optgroup').evaluateAll((g) => g.map((x) => x.label))).toEqual(['ร่างหนังสือ-สัญญา', 'ร่างคำฟ้อง']);
  await page.selectOption('#clWriteSel', 'tanai-crim-1');
  await expect(page.locator('#clWriteArea')).toContainText('ข้อเท็จจริงคำฟ้อง');
  await page.fill('#clWriteArea textarea', 'ร่างของฉัน');
  await expect.poll(() => page.evaluate(() => (TanotData.read('tanot:law:writedraft', {}) || {})['wakwam|tanai-crim-1|0'])).toBe('ร่างของฉัน');
});

// ── วิ.แพ่ง (แถว 9g8): เปลี่ยนจากฉบับสรุปเป็นเนื้อหาเต็ม id เดิม — กลุ่มตามขอบเขตสอบ, แผนภูมิ SVG, สอบเขียน (ธงคำตอบ), ตัวบท ป.วิ.พ./พระธรรมนูญ/ป.พ.พ.
//   ตำแหน่งอ่านค้างของฉบับสรุปเดิม (ชื่อหัวข้อที่ไม่มีแล้ว + เลขหัวข้อในเครื่อง) ต้องไม่พาไปหัวข้ออื่นของชุดใหม่ → เริ่มหัวข้อแรก
test('วิ.แพ่ง: เนื้อหาเต็มแทนฉบับสรุป · กลุ่มตามขอบเขตสอบ · แผนภูมิ SVG · สอบเขียน · ตำแหน่งอ่านเดิมไม่ชี้ผิด', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-04T00:00:00Z', courses: { vipaeng: { full: 'crsP0002' } }, subjects: [] };
  const crs = { v: 1, subject: 'vipaeng', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'fp-1': { w: 200, h: 60, p: [['M2 2L98 2L98 30L2 30Z', '', 'l', 0.75]], r: [[10, 20, 16, 0, 60, 'เขตศาล']] } },
    write: [{ id: 'vp-1', group: 'โจทย์พร้อมธงคำตอบ', title: 'เขตอำนาจศาลสมมุติ', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: 'ธงคำตอบ', answer: 'ธงสมมุติ' }] }],
    lesson: { groups: [{ label: 'ภาค 1 ลักษณะ 1–4 บททั่วไป (มาตรา 1–83 อัฏฐ)', count: 2 }, { label: 'พระธรรมนูญศาลยุติธรรม และวิธีพิจารณาคดีเยาวชนและครอบครัว', count: 1 }], parts: [
      { title: 'เนติ ภาค 1 ครั้งที่ 1: ๑. เขตอำนาจศาล', md: 'มาตรา ๔ ข้อความสมมุติ' },
      { title: 'ภาคบัณฑิต 2569: เขตอำนาจศาล: มาตรา 4 ตรี', md: ['ก่อนภาพ', '@image fp-1', 'เขตศาล', '@endimage', 'หลังภาพ'].join('\n\n') },
      { title: 'ภาคบัณฑิต 2569: พระธรรมนูญศาลยุติธรรม: ส่วนที่ 1', md: 'ระบบศาล' }] } };
  const files = { idx00001: idx, crsP0002: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => {
    window.TANOT_FILES = { enabled: true };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', 'th');
    // ฉบับสรุปเดิม: อ่านค้างที่ "หัวข้อ 3" (ไม่มีในชุดใหม่) และเลขหัวข้อในเครื่อง = 2
    localStorage.setItem('tanot:law:pos', JSON.stringify({ vipaeng: { part: 'หัวข้อ 3: คู่ความ (ฉบับสรุปเดิม)', frac: 0.4, label: 'หัวข้อ 3', at: Date.now() - 1000 } }));
    localStorage.setItem('tanot:law:ui', JSON.stringify({ course: { vipaeng: 2 } }));
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="vipaeng"]');
  await expect(card).toContainText('วิ.แพ่ง');
  await card.locator('.title a').click();
  await expect(page.locator('#clLessonBody .lt-go small')).toHaveText('เริ่มอ่าน');
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-vipaeng$/);
  await expect(page.locator('#lsTitle')).toHaveText('เนติ ภาค 1 ครั้งที่ 1: ๑. เขตอำนาจศาล');
  await page.click('#lrBack');
  for (const g of ['ภาค 1 ลักษณะ 1–4 บททั่วไป (มาตรา 1–83 อัฏฐ)', 'พระธรรมนูญศาลยุติธรรม']) await expect(page.locator('#clLessonBody')).toContainText(g);
  await expect(page.locator('#clLessonKind')).toHaveCount(0);
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(1).click();
  await expect(page.locator('#lsText figure.lvec svg text')).toHaveText(['เขตศาล']);
  await page.click('#lrBack');
  await page.goto('/classroom-law.html#course-vipaeng/exam');
  await expect(page.locator('#clWriteSel option')).toHaveText(['เขตอำนาจศาลสมมุติ']);
  await expect(page.locator('#clWriteArea')).toContainText('ข้อเท็จจริงสมมุติ');
  await expect(page.locator('#clSubjTabs .tab')).toContainText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
  await page.locator('#clSubjTabs .tab[data-tab="statutes"]').click();
  await expect(page.locator('#stPack')).toHaveValue('pvp');
  expect(await page.locator('#stPack option').evaluateAll((o) => o.map((x) => x.value))).toEqual(expect.arrayContaining(['pvp', 'court', 'ppk']));
  expect(errors).toEqual([]);
});

// ── ล้มละลาย (แถว 9g9): วิชาใหม่เนื้อหาเต็ม — การ์ดหน้าแรก, กลุ่ม คดีล้มละลาย / ชุดที่ 1–10, แผนภูมิ SVG, สอบเขียนข้อย่อย (๑)(๒), แท็บตัวบทเปิดที่ พ.ร.บ.ล้มละลาย
test('ล้มละลาย: การ์ดหน้าแรก · บทเรียนแบ่งกลุ่ม · แผนภูมิ SVG · สอบเขียน · แท็บตัวบท', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-05T00:00:00Z', courses: { lomlalai: { full: 'crsL0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'lomlalai', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'fl-1': { w: 200, h: 60, p: [['M2 2L98 2L98 30L2 30Z', '', 'l', 0.75]], r: [[10, 20, 16, 0, 60, 'พิทักษ์ทรัพย์']] } },
    write: [{ id: 'lm-s68-1', group: 'ข้อสอบเนติบัณฑิต', title: 'ข้อสอบ สมัยที่ ๖๘ (ครั้งที่ 2)', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: '(๑)', answer: 'ธง ๑' }, { title: '(๒)', answer: 'ธง ๒' }] }],
    lesson: { groups: [{ label: 'คดีล้มละลาย (มาตรา 1–90, 91–181)', count: 1 }, { label: 'ชุดที่ 1–10', count: 1 }], parts: [
      { title: 'ครั้งที่ 1: ขั้นตอนการดำเนินคดีล้มละลาย', md: ['ก่อนภาพ', '@image fl-1', 'พิทักษ์ทรัพย์', '@endimage', 'หลังภาพ'].join('\n\n') },
      { title: 'ชุดที่ 1 กรณีลูกหนี้ไม่สามารถชำระหนี้ได้', md: 'หนี้สินล้นพ้นตัว' }] } };
  const files = { idx00001: idx, crsL0001: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="lomlalai"]');
  await expect(card).toContainText('ล้มละลาย');
  await card.locator('.title a').click();
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-lomlalai$/);
  await expect(page.locator('#lsText figure.lvec svg text')).toHaveText(['พิทักษ์ทรัพย์']);
  await page.click('#lrBack');
  for (const g of ['คดีล้มละลาย (มาตรา 1–90, 91–181)', 'ชุดที่ 1–10']) await expect(page.locator('#clLessonBody')).toContainText(g);
  await page.goto('/classroom-law.html#course-lomlalai/exam');
  await expect(page.locator('#clWriteSel option')).toHaveText(['ข้อสอบ สมัยที่ ๖๘ (ครั้งที่ 2)']);
  await expect(page.locator('#clSubjTabs .tab')).toHaveText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
  await page.locator('#clSubjTabs .tab[data-tab="statutes"]').click();
  await expect(page.locator('#stPack')).toHaveValue('bankrupt');
  expect(errors).toEqual([]);
});

// ── ขอบเขตสอบ + มาตราสำคัญ (แถว 9g10): LawCalc.cleanScope / secOrd / inSecRange / scopeImportant / scopeMatch (known-answer)
test('ขอบเขตสอบ: cleanScope ทิ้งรายการผิดรูป · ลำดับเลขมาตรา · มาตราสำคัญ · จับคู่หัวข้อกับข้อ', () => {
  const L = require('../law-calc.js');
  expect(L.cleanScope(null)).toBe(null);
  expect(L.cleanScope({ v: 1, items: [{ no: '', t: 'x' }] })).toBe(null);
  const sc = L.cleanScope({ v: 1, src: 'เอกสาร', items: [
    { no: '1', t: 'ข้อหนึ่ง', d: ['ขอบเขต'], r: [{ c: 'pvp', a: '1', b: '83อัฏฐ' }, { c: 'PVP', a: '1', b: '2' }],
      k: [{ c: 'pvp', n: '4ทวิ', h: 1 }, { c: 'pvp', n: '1', l: '1(3)' }, { c: 'pvp', n: 'abc' }, { c: '<x>', n: '5' }] },
    { no: '2', t: 'ข้อสอง', d: [], r: [{ c: 'pvp', a: '131', b: '169/3' }], k: [], s: 'lomlalai' },
    { no: '3', t: 'ศาลยุติธรรม', d: [], r: [{ c: 'court', a: '1', b: '999' }], k: [{ c: 'court', n: '25', h: 1 }], tp: [{ t: 'หัวข้อย่อย', k: [{ c: 'court', n: '8' }], x: 'ข้อ 1ภาค2/71' }] },
    { no: '4', t: 'ข้อย่อย', d: [], r: [{ c: 'pvp', a: '52', b: '60' }], k: [] }] });
  expect(sc.items.map((i) => i.no)).toEqual(['1', '2', '3', '4']);
  expect(sc.items[0].r).toEqual([{ c: 'pvp', a: '1', b: '83อัฏฐ' }]);
  expect(sc.items[0].k).toEqual([{ c: 'pvp', n: '4ทวิ', h: 1 }, { c: 'pvp', n: '1', l: '1(3)' }]);
  expect(sc.items[1].s).toBe('lomlalai');
  expect(sc.items[2].tp).toEqual([{ t: 'หัวข้อย่อย', k: [{ c: 'court', n: '8' }], x: 'ข้อ 1ภาค2/71' }]);
  expect(L.secOrd('172ทวิ/1')).toEqual([172, 0, 2, 1]);
  expect([L.inSecRange('83อัฏฐ', '1', '83อัฏฐ'), L.inSecRange('84', '1', '83อัฏฐ'), L.inSecRange('169/3', '131', '169/3'), L.inSecRange('170', '131', '169/3')]).toEqual([true, false, true, false]);
  expect(L.scopeImportant([sc])).toEqual({ 'pvp:4ทวิ': 2, 'pvp:1': 1, 'court:25': 2 });
  const parts = [
    { title: 'ก', md: 'มาตรา ๔ มาตรา 5 ม.10 มาตรา 140' },            // ข้อ 1 (3 ครั้งในช่วง 1–83 อัฏฐ)
    { title: 'ข', md: 'มาตรา 144 มาตรา 145 มาตรา 148' },             // ข้อ 2 มีบทเรียนในวิชาอื่น (s) → ไม่จับ
    { title: 'พระธรรมนูญ ศาลยุติธรรม ส่วนที่ 1', md: 'มาตรา 25 มาตรา 26 มาตรา 27' }, // ช่วงทั้งฉบับ → จับจากชื่อหัวข้อ ("ศาลยุติธรรม")
    { title: 'ง', md: 'มาตรา 55 มาตรา 56 มาตรา 57 มาตรา 4' },          // ข้อ 1 อ้าง 4 · ข้อ 4 อ้าง 3 (≥ 60%) → ช่วงแคบกว่าชนะ
    { title: 'จ', md: 'มาตรา 4' }];                                    // อ้างน้อยกว่า 3 → ไม่จับ
  expect(L.scopeMatch(parts, sc.items)).toEqual([[0], [], [2], [3]]);
});

// ── หน้า: แท็บขอบเขตสอบ (มีเมื่อวิชามี scope) → ไปมาตราในแท็บตัวบท · ป้ายมาตราสำคัญ + ตัวกรอง · tanot:law:imp ให้ review.html
test('ขอบเขตสอบ: แท็บแสดงเมื่อมีข้อมูล · ปุ่มมาตราไปแท็บตัวบท · ป้าย/ตัวกรองมาตราสำคัญ · ไม่มีข้อมูล = ไม่มีแท็บ', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-05T00:00:00Z', courses: { vipaeng: { full: 'crsP0003' }, viaya: { full: 'crsA0003' } }, subjects: [] };
  const lesson = { groups: [], parts: [{ title: 'หัวข้อเขตอำนาจศาล', md: 'มาตรา ๔ มาตรา ๔ ทวิ มาตรา ๕ มาตรา ๗' }, { title: 'หัวข้ออื่น', md: 'ข้อความ' }] };
  const files = { idx00001: idx,
    crsP0003: { v: 1, subject: 'vipaeng', kind: 'full', topics: {}, exam: [], drill: [], lesson,
      scope: { v: 1, items: [{ no: '1', t: 'เขตอำนาจศาล', d: ['ขอบเขต : ป.วิ.พ. ภาค 1'], r: [{ c: 'pvp', a: '1', b: '83อัฏฐ' }],
        k: [{ c: 'pvp', n: '4ทวิ', h: 1 }, { c: 'pvp', n: '3' }] },
        { no: '9', t: 'ฟื้นฟูกิจการ', d: [], r: [{ c: 'bankrupt', a: '90/1', b: '90/128' }], s: 'lomlalai', k: [{ c: 'bankrupt', n: '90/42ตรี', h: 1 }] }] } },
    crsA0003: { v: 1, subject: 'viaya', kind: 'full', topics: {}, exam: [], drill: [], lesson } };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html#course-vipaeng/scope');
  await expect(page.locator('#clSubjTabs .tab')).toHaveText(['บทเรียน', 'ขอบเขตสอบ', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
  const item = page.locator('#clScopeBody .sc-item');
  await expect(item).toHaveCount(2);
  // เปิดแท็บตัวบทครั้งแรกจากมาตราของชุดอื่น (พ.ร.บ.ล้มละลาย — ไม่ใช่ชุดแรกของวิชา) → ต้องเปิดชุดนั้น
  await expect(item.nth(1).locator('.row .btn')).toHaveText(['ตัวบท พ.ร.บ.ล้มละลาย ม.90/1–90/128', 'บทเรียนวิชาล้มละลาย']);
  await item.nth(1).locator('[data-scst="bankrupt|90/42ตรี"]').click();
  await expect(page).toHaveURL(/#course-vipaeng\/statutes$/);
  await expect(page.locator('#stPack')).toHaveValue('bankrupt');
  await expect(page.locator('#stList .st-sec.hit')).toHaveAttribute('data-n', '90/42ตรี');
  await page.goto('/classroom-law.html#course-vipaeng/scope');
  await expect(item.first()).toContainText('เขตอำนาจศาล');
  await expect(item.first().locator('.meter-row .name')).toHaveText('อ่านแล้ว 0/1');
  await expect(item.first().locator('.chip')).toHaveText(['4ทวิ ออกบ่อย', '3']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:imp')).vipaeng)).toEqual({ 'pvp:4ทวิ': 2, 'pvp:3': 1, 'bankrupt:90/42ตรี': 2 });
  await item.first().locator('[data-scst="pvp|4ทวิ"]').click();
  await expect(page).toHaveURL(/#course-vipaeng\/statutes$/);
  await expect(page.locator('#stPack')).toHaveValue('pvp');
  await expect(page.locator('#stList .st-sec.hit')).toHaveAttribute('data-n', '4ทวิ');
  await expect(page.locator('#stList .st-sec[data-n="4ทวิ"] .badge[data-imp="2"]')).toHaveText('ออกบ่อย');
  await page.click('#stImpOnly');
  await expect(page.locator('#stList .st-sec')).toHaveCount(2);
  await page.goto('/classroom-law.html#course-viaya');
  await expect(page.locator('#clSubjTabs .tab')).toHaveText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
  expect(errors).toEqual([]);
});

// ── ภาพประกอบบทเรียน (แถว 9g13): "@image img-…" + course.pics → รูปจาก R2 · ไม่มีข้อมูลภาพ = ไม่แสดงอะไร · ไฟล์หาย = ซ่อน
test('cleanCourse: pics รับเฉพาะคีย์ img-… ที่มี id ถูกรูปแบบ · ไม่มี = ไม่มีช่อง pics', () => {
  const L = require('../law-calc.js');
  const base = { v: 1, subject: 'vipaeng', kind: 'full', topics: {}, exam: [], drill: [], lesson: { groups: [], parts: [{ title: 'ก', md: 'x' }] } };
  const c = L.cleanCourse(Object.assign({}, base, { pics: {
    'img-vp-01': { id: 'picA0001', alt: 'คำอธิบาย', cap: 'คำบรรยาย', w: 1280, h: 960 },
    'img-noid': { alt: 'x' }, 'bad key': { id: 'picB0001' }, 'img-big': { id: 'picC0001', w: 99999, h: -1 } } }), 'vipaeng');
  expect(c.pics).toEqual({ 'img-vp-01': { id: 'picA0001', alt: 'คำอธิบาย', cap: 'คำบรรยาย', w: 1280, h: 960 }, 'img-big': { id: 'picC0001', alt: '', cap: '', w: 0, h: 0 } });
  expect(L.cleanCourse(base, 'vipaeng').pics).toBeUndefined();
});

const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function picCourse(page, pics) {
  const idx = { v: 1, at: '2026-12-05T00:00:00Z', courses: { nitikam: { full: 'crsP0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'nitikam', kind: 'full', topics: {}, exam: [], drill: [], pics,
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: ['ก่อนภาพ', '@image img-a | คำบรรยายภาพ A', 'หลังภาพ'].join('\n\n') }] } };
  const files = { idx00001: idx, crsP0001: crs };
  await page.route('**/api/files**', (r) => {
    const id = new URL(r.request().url()).searchParams;
    if (id.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[id.get('id')];
    if (f) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) });
    if (id.get('id') === 'picOK001') return r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    return r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; localStorage.setItem('ome:lang', 'th'); });
  await page.goto('/classroom-law.html#course-nitikam');
  await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
  await expect(page.locator('#lsText')).toContainText('หลังภาพ');
}

test('ภาพประกอบ: มีรูป = alt + คำบรรยาย + lazy + พอดีจอ 375px · กดดูเต็มใน dialog · Export PDF ไม่มีบรรทัด @image', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await picCourse(page, { 'img-a': { id: 'picOK001', alt: 'แผนภาพลำดับคดี', cap: 'คำบรรยายภาพ A', w: 1280, h: 960 } });
  const img = page.locator('#lsText figure.lpic img');
  await expect(img).toHaveAttribute('alt', 'แผนภาพลำดับคดี');
  await expect(img).toHaveAttribute('loading', 'lazy');
  await expect(img).toHaveAttribute('src', '/api/files?id=picOK001');
  await expect(page.locator('#lsText figure.lpic figcaption')).toHaveText('คำบรรยายภาพ A');
  const box = await img.boundingBox();
  expect(box.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(await page.locator('#lsText').innerText()).not.toMatch(/@image|img-a/);
  await page.locator('#lsText [data-picview]').click();
  const dlg = page.locator('dialog.lpic-dlg');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('img')).toHaveAttribute('alt', 'แผนภาพลำดับคดี');
  await dlg.locator('[data-x]').click();
  await expect(dlg).toHaveCount(0);
});

test('ภาพประกอบ: ไม่มีข้อมูลภาพ = ไม่มี figure/กรอบว่าง/ปุ่มเลือกรูป · ไฟล์หาย (404) = ซ่อนทั้งภาพ', async ({ page, browser }) => {
  await picCourse(page, {});
  await expect(page.locator('#lsText figure')).toHaveCount(0);
  await expect(page.locator('#lsText button')).toHaveCount(0);
  expect(await page.locator('#lsText').innerText()).not.toMatch(/@image|img-a/);
  const p2 = await browser.newPage();
  await picCourse(p2, { 'img-a': { id: 'picGONE1', alt: 'หาย', cap: 'คำบรรยายภาพ A', w: 10, h: 10 } });
  await expect(p2.locator('#lsText figure.lpic')).toBeHidden();
  await expect(p2.locator('#lsText')).not.toContainText('คำบรรยายภาพ A', { useInnerText: true });
  await p2.close();
});

// ── นิติกรรมสัญญา (แถว 9g14): เปลี่ยนจากฉบับสรุปเป็นเนื้อหาเต็ม id เดิม — กลุ่มตามเค้าโครงการบรรยาย, แผนภูมิ SVG, สอบเขียน (แนวคำตอบ), ตัวบท ป.พ.พ.
//   ไม่มีบรรทัดชื่อเต็มใต้ชื่อวิชา · ตำแหน่งอ่านค้างของฉบับสรุปเดิม (ชื่อหัวข้อที่ไม่มีแล้ว + เลขหัวข้อในเครื่อง) ไม่พาไปหัวข้ออื่นของชุดใหม่ → เริ่มหัวข้อแรก
test('นิติกรรมสัญญา: เนื้อหาเต็มแทนฉบับสรุป · กลุ่มตามเค้าโครง · แผนภูมิ SVG · สอบเขียน · ตำแหน่งอ่านเดิมไม่ชี้ผิด', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-05T00:00:00Z', courses: { nitikam: { summary: 'crsN0001', full: 'crsN0002' } }, subjects: [] };
  const old = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, exam: [], drill: [], lesson: { groups: [], parts: [{ title: 'หัวข้อ 1: ฉบับสรุปเดิม', md: 'ข้อความสรุปเดิม' }] } };
  const crs = { v: 1, subject: 'nitikam', kind: 'full', topics: {}, exam: [], drill: [],
    figs: { 'nk-1': { w: 200, h: 60, p: [['M2 2L98 2L98 30L2 30Z', '', 'l', 0.75]], r: [[10, 20, 16, 0, 60, 'นิติกรรม']] } },
    write: [{ id: 'nk-1', group: 'โจทย์พร้อมแนวคำตอบ', title: 'คำมั่นสมมุติ', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: 'แนวทางการตอบ', answer: 'แนวตอบสมมุติ' }] }],
    lesson: { groups: [{ label: 'ภาคนิติกรรม (การแสดงเจตนา นิติกรรม โมฆะ โมฆียะ เงื่อนไข ระยะเวลา คำมั่น)', count: 2 }, { label: 'การเขียนตอบข้อสอบและแนวทางการตอบ', count: 1 }], parts: [
      { title: 'เอกสารบรรยาย No.1: 1.2 ลักษณะ องค์ประกอบ และวิธีการแสดงเจตนา', md: '### 1.2.1 ลักษณะของการแสดงเจตนา\n\n• ข้อความสมมุติ' },
      { title: 'เอกสารบรรยาย No.2: 2.3.2 เป็นการกระทำที่ชอบด้วยกฎหมาย', md: ['ก่อนภาพ', '@image nk-1', 'นิติกรรม', '@endimage', 'หลังภาพ'].join('\n\n') },
      { title: 'แนวทางการตอบข้อสอบแก้ตัว', md: 'ข้อ 1 นักศึกษาควรอธิบายสมมุติ' }] } };
  const files = { idx00001: idx, crsN0001: old, crsN0002: crs };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => {
    window.TANOT_FILES = { enabled: true };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', 'th');
    // ฉบับสรุปเดิม: อ่านค้างที่หัวข้อที่ไม่มีในชุดใหม่ และเลขหัวข้อในเครื่อง = 2
    localStorage.setItem('tanot:law:pos', JSON.stringify({ nitikam: { part: 'หัวข้อ 3: สำคัญผิด (ฉบับสรุปเดิม)', frac: 0.4, label: 'หัวข้อ 3', at: Date.now() - 1000 } }));
    localStorage.setItem('tanot:law:ui', JSON.stringify({ course: { nitikam: 2 } }));
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html');
  const card = page.locator('.cl-subj[data-sid="nitikam"]');
  await expect(card).toContainText('นิติกรรมสัญญา');
  await expect(card).not.toContainText('(น.101)');
  await card.locator('.title a').click();
  await expect(page.locator('#clLessonBody .lt-go small')).toHaveText('เริ่มอ่าน');
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page).toHaveURL(/#course-nitikam$/);
  await expect(page.locator('#lsTitle')).toHaveText('เอกสารบรรยาย No.1: 1.2 ลักษณะ องค์ประกอบ และวิธีการแสดงเจตนา');
  await expect(page.locator('#lsText h4')).toHaveText(['1.2.1 ลักษณะของการแสดงเจตนา']);
  await page.click('#lrBack');
  for (const g of ['ภาคนิติกรรม', 'การเขียนตอบข้อสอบและแนวทางการตอบ']) await expect(page.locator('#clLessonBody')).toContainText(g);
  await expect(page.locator('#clLessonBody')).not.toContainText('ฉบับสรุปเดิม');
  await expect(page.locator('#clLessonKind')).toHaveCount(0);
  await page.locator('#clLessonBody .lt-list [data-lopen]').nth(1).click();
  await expect(page.locator('#lsText figure.lvec svg text')).toHaveText(['นิติกรรม']);
  await page.click('#lrBack');
  await page.goto('/classroom-law.html#course-nitikam/exam');
  await expect(page.locator('#clWriteSel option')).toHaveText(['คำมั่นสมมุติ']);
  await expect(page.locator('#clWriteArea')).toContainText('ข้อเท็จจริงสมมุติ');
  await expect(page.locator('#clSubjTabs .tab')).toContainText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
  await page.locator('#clSubjTabs .tab[data-tab="statutes"]').click();
  await expect(page.locator('#stPack')).toHaveValue('ppk');
  expect(errors).toEqual([]);
});
