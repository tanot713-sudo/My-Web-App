// นำเสนอรายงาน (report-dashboard.html): หน้ารวม → เปิดไฟล์ → รายงาน → กลับหน้ารวม โดยข้อมูลเดิมไม่หาย
const { test, expect } = require('@playwright/test');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

// CDN → แพ็กเกจใน tests/node_modules (chart.js ไม่มีไฟล์ .min.js ในแพ็กเกจ)
const routeCdn = (page) => page.route('https://cdn.jsdelivr.net/npm/**', (route) => {
  let f = path.join(__dirname, 'node_modules', new URL(route.request().url()).pathname.slice(5).replace(/^([^/@]+)@[^/]+/, '$1'));
  if (!fs.existsSync(f)) f = f.replace(/\.min\.js$/, '.js');
  return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : route.abort();
});

const book = (sheets) => {
  const wb = XLSX.utils.book_new();
  Object.keys(sheets).forEach((n) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheets[n]), n));
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
};
const upload = (page, name, sheets) => page.setInputFiles('#fileInput', { name, mimeType: 'application/octet-stream', buffer: book(sheets) });
const simple = (v) => [['รายงานประจำเดือน'], ['Name', 'Team', 'Qty'], ['A', 'X', v], ['B', 'Y', 2]];
const state = (page) => page.evaluate(() => { const s = window.TanotDashboard.getState(); return { file: s.fileName, rows: s.rows.length, cols: s.columns.map((c) => c.label), domain: s.domainOverride, report: s.reportName, freeze: s.freezeCols, layouts: (s.savedLayouts || []).length }; });
const names = (page) => page.locator('#reportsList .title').allTextContents();
const db = (page, store, rec) => page.evaluate(([store, rec]) => new Promise((ok, no) => {
  const r = indexedDB.open('tanot-report-dashboard', 2);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('current', { keyPath: 'id' }); d.createObjectStore('reports', { keyPath: 'id', autoIncrement: true }); };
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result, tx = d.transaction(store, rec ? 'readwrite' : 'readonly'), q = rec ? tx.objectStore(store).put(rec) : tx.objectStore(store).getAll(); tx.oncomplete = () => { d.close(); ok(q.result); }; };
}), [store, rec]);

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await routeCdn(page);
  await page.goto('/report-dashboard.html');
  await expect(page.locator('#pickBtn')).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('ไฟล์ที่เดาโครงสร้างไม่ได้: กล่องเดียวเลือกชีต หัวตาราง แบบรายงาน', async ({ page }) => {
  await upload(page, 'พนักงาน.xlsx', { 'ม.ค.': simple(1), 'ก.พ.': simple(3) });
  await expect(page.locator('#importDlg')).toBeVisible();
  await expect(page.locator('#sheetModeCombine')).toHaveClass(/\bon\b/); // หัวเหมือนกันทุกชีต = รวม
  await expect(page.locator('#headerPreviewTable tr.on')).toHaveAttribute('data-row', '1'); // ข้ามแถวชื่อรายงาน
  await page.selectOption('#importTplSel', 'hr');
  await page.click('#confirmHeaderBtn');
  await expect(page.locator('#dashboardView')).toBeVisible();
  await expect(page.locator('#importDlg')).toBeHidden();
  await expect(page.locator('#reportName')).toHaveText('พนักงาน');
  expect(await state(page)).toMatchObject({ rows: 4, domain: 'hr' });
  // แบบรายงานที่เลือกอยู่ต่อหลังบันทึกและเปิดใหม่
  await page.click('#saveReportBtn');
  await page.fill('#whiteTextPromptInput', 'รายงาน ก');
  await page.click('[data-wapply]');
  await expect(page.locator('#saveReportBtn')).toBeHidden();
  await page.click('#backHomeBtn');
  await page.reload();
  await expect(page.locator('#resumeCard')).toBeHidden(); // บันทึกแล้ว ไม่ขึ้นซ้ำเป็นงานค้าง
  await page.click('#reportsList .open-report');
  await expect(page.locator('#reportName')).toHaveText('รายงาน ก');
  expect(await state(page)).toMatchObject({ rows: 4, domain: 'hr' });
});

test('ยกเลิกกล่องเปิดไฟล์: กลับหน้ารวม เปิดไฟล์เดิมซ้ำได้', async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await upload(page, 'a.xlsx', { S: simple(1) });
    await expect(page.locator('#sheetCard')).toBeHidden(); // ชีตเดียวไม่ต้องถาม
    if (i) await page.keyboard.press('Escape'); else await page.click('#importCancelBtn');
    await expect(page.locator('#importDlg')).toBeHidden();
    await expect(page.locator('#pickBtn')).toBeVisible();
  }
  expect((await state(page)).rows).toBe(0);
});

test('ชีตว่างเลือกแล้วบอกในกล่อง และสร้างแดชบอร์ดไม่ได้', async ({ page }) => {
  await upload(page, 'b.xlsx', { ข้อมูล: simple(1), ว่าง: [] });
  await expect(page.locator('#sheetModeSingle')).toHaveClass(/\bon\b/);
  await page.click('#sheetChips [data-sheet="ว่าง"]');
  await expect(page.locator('#importMsg')).not.toBeEmpty();
  await expect(page.locator('#confirmHeaderBtn')).toBeDisabled();
  await page.click('#sheetChips [data-sheet="ข้อมูล"]');
  await expect(page.locator('#importMsg')).toBeEmpty();
  await page.click('#confirmHeaderBtn');
  await expect(page.locator('#dashboardView')).toBeVisible();
});

test('งานที่ยังไม่ได้บันทึก: กลับหน้ารวม/รีโหลดแล้วยังอยู่ เปิดไฟล์อื่นทับก็ไม่หาย', async ({ page }) => {
  await upload(page, 'one.xlsx', { S: simple(1) });
  await page.click('#confirmHeaderBtn');
  await page.click('#backHomeBtn'); // ทันที ก่อน autosave ครบเวลา
  await expect(page.locator('#resumeName')).toHaveText('one');
  await page.reload();
  await expect(page.locator('#resumeName')).toHaveText('one');
  await upload(page, 'two.xlsx', { S: simple(9) });
  await page.click('#confirmHeaderBtn');
  await expect(page.locator('#reportName')).toHaveText('two');
  await page.click('#backHomeBtn');
  await expect(page.locator('#resumeName')).toHaveText('two');
  expect(await names(page)).toEqual(['one']);
  // เปิดรายงานอื่นขณะมีงานค้าง → งานค้างเข้ารายการ
  await page.click('#reportsList .open-report');
  await expect(page.locator('#reportName')).toHaveText('one');
  await page.click('#backHomeBtn');
  await expect(page.locator('#reportsList .title')).toHaveCount(2);
  expect((await names(page)).sort()).toEqual(['one', 'two']);
  await expect(page.locator('#resumeCard')).toBeHidden();
});

test('ลบงานค้างต้องยืนยันก่อน', async ({ page }) => {
  await upload(page, 'one.xlsx', { S: simple(1) });
  await page.click('#confirmHeaderBtn');
  await page.click('#backHomeBtn');
  await page.click('#discardBtn');
  await page.click('[data-no]');
  await expect(page.locator('#resumeCard')).toBeVisible();
  await page.click('#discardBtn');
  await page.click('[data-yes]');
  await expect(page.locator('#reportsCard')).toBeHidden();
  expect(await db(page, 'current')).toEqual([]);
});

test('รายงานที่บันทึกจากรุ่นก่อนเปิดได้ครบ', async ({ page }) => {
  const old = { name: 'รายงานเก่า', fileName: 'old.xlsx', sheetName: 'S', columns: [{ key: 'col_0', label: 'Name', type: 'text' }, { key: 'col_1', label: 'Qty', type: 'number' }],
    rows: [{ __id: 1, col_0: 'A', col_1: 5 }, { __id: 2, col_0: 'B', col_1: 7 }], nextRowId: 3, freezeFirstCol: true, savedAt: Date.now() - 86400000 * 3 };
  const id = await db(page, 'reports', old);
  // งานล่าสุดของรุ่นก่อนผูกกับรายงานนี้ และเป็นที่เดียวที่เก็บเลย์เอาต์
  await db(page, 'current', { ...old, id: 'current', reportId: id, reportName: old.name, savedLayouts: [{ name: 'L1', widgets: [] }] });
  await page.reload();
  await expect(page.locator('#reportsList .title')).toHaveText('รายงานเก่า');
  await expect(page.locator('#resumeCard')).toBeHidden();
  await page.click('#reportsList .open-report');
  await expect(page.locator('#dashboardView')).toBeVisible();
  expect(await state(page)).toMatchObject({ file: 'old.xlsx', rows: 2, cols: ['Name', 'Qty'], report: 'รายงานเก่า', freeze: 1, layouts: 1, domain: null });
  await page.click('#backHomeBtn');
  await expect(page.locator('#reportsList .title')).toHaveText('รายงานเก่า');
  expect((await db(page, 'reports'))[0].rows).toHaveLength(2);
});

test('เมนูส่งออก: ดาวน์โหลด CSV จากแท็บข้อมูลได้', async ({ page }) => {
  await upload(page, 'one.xlsx', { S: simple(1) });
  await page.click('#confirmHeaderBtn');
  await page.click('#exportMenuBtn');
  await expect(page.locator('[data-export="exportPdfBtn"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#viewTabs [data-view="table"]');
  await page.click('#exportMenuBtn');
  await expect(page.locator('[data-export]')).toHaveCount(2);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export="exportCsvBtn"]')]);
  expect(dl.suggestedFilename()).toMatch(/^one.*\.csv$/);
});

/* ───── แดชบอร์ด ───── */
const M = require('../report-dashboard.model.js');
const { rdSheet } = require('./eng-fixtures.js');
const xl = (name, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows, { cellDates: true }), 'S'); return { name, mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true })) }; };
const openSheet = async (page, name, rows) => {
  await page.setInputFiles('#fileInput', xl(name + '.xlsx', rows));
  await page.waitForFunction(() => document.querySelector('#importDlg[open]') || document.querySelector('#rdView').children.length);
  if (await page.locator('#importDlg[open]').count()) await page.click('#confirmHeaderBtn');
  await expect(page.locator('#rdView .rv-kpi').first()).toBeVisible();
};
const at = (m, d, h) => new Date(Date.UTC(2026, m - 1, d, h || 9));
const MNT = [['เลขที่ใบงาน', 'ประเภทงาน', 'รหัสอุปกรณ์', 'ประเภทอุปกรณ์', 'ความเร่งด่วน', 'วันที่แจ้ง', 'กำหนดเสร็จ', 'เริ่มจริง', 'เสร็จจริง', 'Downtime', 'ค่าอะไหล่', 'สถานะ', 'ผู้รับผิดชอบ', 'จังหวัด', 'สถานที่', 'อาคาร', 'ชั้น', 'ห้อง'],
  ['W1', 'PM', 'LIFT-01', 'ลิฟต์', 'ปกติ', at(9, 1), at(9, 5), at(9, 2, 8), at(9, 2, 10), 0, 100, 'เสร็จ', 'ช่าง ก', 'กรุงเทพมหานคร', 'ศูนย์ 1', 'อาคาร A', '1', '101'],
  ['W2', 'CM', 'PUMP-01', 'ปั๊มน้ำ', 'ด่วน', at(10, 1), at(10, 3), at(10, 1, 8), at(10, 1, 12), 6, 900, 'เสร็จ', 'ช่าง ข', 'กรุงเทพมหานคร', 'ศูนย์ 1', 'อาคาร A', '2', '201'],
  ['W3', 'CM', 'PUMP-01', 'ปั๊มน้ำ', 'ด่วน', at(10, 9), at(10, 11), at(10, 9), null, 3, 0, 'รออะไหล่', 'ช่าง ข', 'กรุงเทพมหานคร', 'ศูนย์ 1', 'อาคาร A', '2', '201'],
  ['W4', 'CM', 'AC-01', 'แอร์', 'ปกติ', at(11, 1), at(11, 3), at(11, 2), null, 0, 0, 'กำลังทำ', 'ช่าง ก', 'เชียงใหม่', 'ศูนย์ 2', 'อาคาร B', '1', '11']];

test('โมเดล: เดาแบบรายงานจากหัวตาราง · สถานะเปิด/ปิด · SLA · ช่วงเดือน', () => {
  const cols = (a) => a.map((l, i) => ({ key: 'c' + i, label: l }));
  expect(M.detect(cols(MNT[0]))).toBe('maintenance');
  for (const k of ['maintenance', 'risk', 'finance', 'safety', 'hr', 'itops', 'kpidashboard']) expect(M.detect(cols(rdSheet(k)[0])), k).toBe(k);
  expect(M.detect(cols(['Name', 'Qty']))).toBeNull();
  expect(['เปิด', 'ยังไม่เสร็จ', 'Open'].map((s) => M.openOf(s, null, false))).toEqual([true, true, true]);
  expect(['ปิด', 'เสร็จ', 'Closed'].map((s) => M.openOf(s, null, false))).toEqual([false, false, false]);
  expect(M.openOf('ยกเลิก', null, false)).toBe('x');
  expect(M.openOf('', null, false)).toBeNull(); // ไฟล์ไม่บอก = ไม่รู้ ไม่เดา
  expect(M.slaOf({ open: true, rep: new Date() }, {}, new Date())).toEqual([]); // ไม่ตั้งเกณฑ์ = ไม่มีผล
  expect(M.range({ dated: true, first: new Date(2026, 0, 5), last: new Date(2026, 11, 9) }, 6, 0)[0]).toEqual(new Date(2026, 6, 1));
});

test('ซ่อมบำรุง: หมวดไม่เกิน 5 · ตัวเลขตรงแถว · แตะแถวเห็นรายละเอียด · เจาะพื้นที่ถึงห้อง', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  const kpi = page.locator('#rdView .rv-kpi');
  await expect(kpi.filter({ hasText: 'งานค้าง' })).toContainText('2');
  await expect(kpi.filter({ hasText: 'เวลาเครื่องหยุด' })).toContainText('9');
  expect(await page.locator('#rdSecs [data-sec]').count()).toBeLessThanOrEqual(5);
  await page.locator('#rdView [data-row]').first().click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#rdSecs [data-sec="pl"]');
  // ระดับที่มีทางเดียวหน้าเว็บข้ามให้เอง (ภาค → จังหวัด → จุด → อาคาร) → กดแถวแรกจนเห็นรายชื่อชั้น
  const li = (q) => page.locator('#rvPlace .rv-li' + q);
  for (let i = 0; i < 4 && !(await li('[data-go="floor"]').count()); i++) await li('[data-go]').first().click();
  await li('[data-go="floor"][data-val="2"]').click();
  await expect(page.locator('#rvPlace .rv-is')).toBeVisible();
  await expect(page.locator('#rvPlace .rv-li[data-u]')).toHaveCount(1);
  await expect(page.locator('#rvPlace .rv-li[data-u]')).toContainText('PUMP-01');
});

test('ไม่มีข้อมูล = ไม่ขึ้นหมวด: ไฟล์ซ่อมที่ไม่มีพื้นที่/ผู้รับผิดชอบ/อะไหล่', async ({ page }) => {
  await openSheet(page, 'สั้น', MNT.map((r) => r.slice(0, 9).concat(r[11])));
  await expect(page.locator('#rdSecs [data-sec="ov"]')).toBeVisible();
  await expect(page.locator('#rdSecs [data-sec="pl"]')).toHaveCount(0);
  await expect(page.locator('#rdView')).not.toContainText('ค่าใช้จ่าย');
});

test('ทุกแบบรายงานเปิดได้ และไม่ล้นจอ 390', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const k of ['project', 'legal', 'risk', 'finance', 'reading', 'safety', 'hr', 'itops', 'kpidashboard', 'organizational']) {
    await openSheet(page, k, rdSheet(k));
    await page.evaluate((v) => { const A = window.TanotDashboard; A.getState().domainOverride = v; A.renderDashboard(); }, k);
    await expect(page.locator('#rdView .rv-kpi').first(), k).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), k).toBeLessThanOrEqual(0);
    await page.click('#backHomeBtn');
  }
});

test('ส่งออกหน้าเดียวจบ (HTML) ไม่มีปุ่มค้าง และนำเข้าแดชบอร์ดไปแท็บกำหนดเอง', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  await page.click('#exportMenuBtn');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export="exportHtmlBtn"]')]);
  const html = fs.readFileSync(await dl.path(), 'utf8');
  expect(html).toContain('งานค้าง');
  expect(html).not.toMatch(/<script/i);
  await page.click('#viewTabs [data-view="custom"]');
  await page.evaluate(() => document.getElementById('loadTemplateBtn').click());
  await page.click('#biDoImport');
  expect(await page.evaluate(() => window.TanotDashboard.getState().customWidgets.length)).toBeGreaterThan(4);
});
