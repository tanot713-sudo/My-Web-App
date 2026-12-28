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

test('แท็บข้อมูลแบบโปรแกรมตาราง: กรอกต่อเนื่องด้วย Tab · ช่องสูตร · เมนูคอลัมน์ · ลบแถวที่เลือก · ตรึงคอลัมน์ค้างจริง', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  await page.click('#viewTabs [data-view="table"]');
  const n = MNT.length - 1, rows = page.locator('#dataTable tbody tr[data-id]'), cell = (r, c) => rows.nth(r).locator('.cell-in').nth(c);
  await expect(rows).toHaveCount(n);
  await expect(page.locator('#cellRef')).toHaveText('A1');
  // พิมพ์ → Tab → พิมพ์ต่อได้เลย (เดิมโฟกัสหลุดหลังวาดตารางใหม่)
  await cell(0, 0).click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('X1'); await page.keyboard.press('Tab');
  await expect(page.locator('#cellRef')).toHaveText('B1'); await expect(cell(0, 1)).toBeFocused();
  await expect(cell(0, 0)).toHaveValue('X1');
  await cell(1, 0).click(); await expect(page.locator('#cellRef')).toHaveText('A2');
  await page.fill('#cellBar', 'X2'); await page.locator('#cellBar').press('Enter');
  await expect(cell(1, 0)).toHaveValue('X2');
  await page.click('#undoBtn'); await expect(cell(1, 0)).not.toHaveValue('X2');
  // เมนูคอลัมน์: เรียง แล้วเลขแถวยังเป็นเลขของแถวเดิม
  const menu = async (m) => { await page.locator('.th-menu').first().click(); await page.click(`#filterPopover [data-m="${m}"]`); };
  await menu('desc'); await expect(cell(0, 0)).toHaveValue('X1'); await menu('asc'); await expect(cell(n - 1, 0)).toHaveValue('X1');
  await expect(rows.last().locator('.rn')).toHaveText('1');
  await menu('freeze');
  await page.evaluate(() => { document.querySelector('#dataTableWrap').scrollLeft = 300; });
  const x = await page.evaluate(() => { const l = (q) => document.querySelector(q).getBoundingClientRect(); return [l('#dataTable tbody .rn').right, l('#dataTable tbody .freeze-sticky').left]; });
  expect(Math.abs(x[0] - x[1])).toBeLessThan(2);
  await expect(page.locator('#delSelBtn')).toBeHidden();
  await rows.last().locator('.rowchk').check(); await page.click('#delSelBtn');
  await expect(rows).toHaveCount(n - 1);
  await page.fill('#globalSearch', 'ไม่มีคำนี้แน่'); await expect(rows).toHaveCount(0);
  await page.click('#clearFilterBtn'); await expect(rows).toHaveCount(n - 1); await expect(page.locator('#clearFilterBtn')).toBeHidden();
});

test('เซ็นรับงานจากรายละเอียดของงานที่เสร็จ แล้วขึ้นในฉบับลูกค้า · งานที่ยังไม่เสร็จไม่มีปุ่มเซ็น', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  const open = (done) => page.evaluate((v) => { const x = window.ReportView.model().rows.find((r) => r.open === !v && (!v || r.id === 'W2')), b = document.createElement('button'); b.setAttribute('data-row', x.i); document.querySelector('#rdView').appendChild(b); b.click(); }, done);
  const go = page.locator('#rvSide .dialog-foot .btn.primary');
  await open(false); await expect(page.locator('#rvSide')).toBeVisible(); await expect(go).toHaveCount(0); await page.click('#rvSide [data-x]');
  await open(true); await go.click();
  await page.fill('#rc-w', 'ผู้ดูแลอาคาร');
  const s = page.locator('dialog[open] .rc-pad svg.rc-ink'); await s.scrollIntoViewIfNeeded(); const b = await s.boundingBox();
  await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 120, b.y + 60); await page.mouse.up();
  await page.click('dialog[open] [data-ok]');
  await expect(page.locator('#rvSide .rc-ink')).toBeVisible(); // กลับมาที่รายละเอียดพร้อมลายเซ็น
  await page.click('#rvSide [data-x]'); await page.click('#viewTabs [data-view="client"]');
  await expect(page.locator('#rcView .rc-job .rc-ink')).toHaveCount(1);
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
const { rdSheet, rdLitigation } = require('./eng-fixtures.js');
const xl = (name, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows, { cellDates: true }), 'S'); return { name, mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true })) }; };
// กล่องนำเข้าขึ้น หรือรายงานขึ้นจอแล้ว — เนื้อหาของรายงานก่อนหน้าที่ยังค้างแบบซ่อนไม่นับ
const rdReady = () => { const v = document.querySelector('#rdView'); return document.querySelector('#importDlg[open]') || (v && v.offsetParent && v.children.length); };
const openSheet = async (page, name, rows) => {
  await page.setInputFiles('#fileInput', xl(name + '.xlsx', rows));
  await page.waitForFunction(rdReady);
  if (await page.locator('#importDlg[open]').count()) await page.click('#confirmHeaderBtn');
  await expect(page.locator('#rdView :is(.rv-kpi,.kp-gv)').first()).toBeVisible();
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
    await expect(page.locator('#rdView :is(.rv-kpi,.kp-gv)').first(), k).toBeVisible();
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

test('อัปเดตด้วยไฟล์ใหม่: ตัวกรอง/สูตร/แบบรายงานอยู่ต่อ ฉบับเดิมไม่หาย ไฟล์ที่หัวไม่ตรงไม่ทับ', async ({ page }) => {
  const head = ['Name', 'Team', 'Qty', 'Old'], up = (name, rows) => page.setInputFiles('#updateInput', { name, mimeType: 'application/octet-stream', buffer: book({ S: rows }) });
  await openSheet(page, 'ม.ค.', [head, ['A', 'X', 1, 'o'], ['B', 'Y', 2, 'o'], ['C', 'X', 3, 'o']]);
  await page.evaluate(() => { const s = window.TanotDashboard.getState(); s.columns.push({ key: 'f1', label: 'Double', type: 'number', formula: '[Qty]*2' }); s.dashboardFilters = { col_1: ['X'], col_0: ['A'] }; });
  // หัวไม่ตรง = ไม่แตะข้อมูล
  await up('อื่น.xlsx', [['foo', 'bar'], [1, 2]]);
  await expect(page.locator('#ome-toast, .ome-toast, [class*="toast"]').first()).toContainText('ไม่ตรงกับรายงาน');
  expect((await state(page)).rows).toBe(3);
  // คอลัมน์สลับที่ + มีแถวชื่อรายงานนำ + คอลัมน์ใหม่ + ขาดคอลัมน์ Old
  await up('ก.พ..xlsx', [['รายงานเดือน ก.พ.'], ['New', 'Qty', 'team ', 'Name'], ['n', 5, 'X', 'D'], ['n', 6, 'Y', 'E']]);
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toContainText('Old');
  await dlg.locator('[data-yes]').click();
  await expect.poll(async () => (await state(page)).rows).toBe(2);
  const s = await page.evaluate(() => { const q = window.TanotDashboard.getState(); return { file: q.fileName, f: q.dashboardFilters, col: q.columns.map((c) => c.label), r: q.rows[0], n: q.columns.find((c) => c.label === 'New').key }; });
  expect(s.file).toBe('ก.พ..xlsx');
  expect(s.f).toEqual({ col_1: ['X'] }); // 'A' ไม่มีในไฟล์ใหม่ = เอาออก
  expect(s.r).toMatchObject({ col_0: 'D', col_1: 'X', col_2: 5, f1: 10, [s.n]: 'n' });
  expect(new Set(s.col).size).toBe(5);
  const kept = await db(page, 'reports');
  expect(kept).toHaveLength(1);
  expect(kept[0].rows).toHaveLength(3);
  expect(kept[0].name).toContain('ม.ค.');
});

test('ขั้นตอนคดี: ขั้นที่อยู่ ฝ่าย ช้ากว่าแผน และกดกรองจากกราฟ', async ({ page }) => {
  const names = ['สอบข้อเท็จจริง', 'ปรับข้อกฎหมาย', 'ออกหนังสือทวงถาม', 'เขียนคำฟ้อง', 'เขียนคำให้การ', 'ฟ้องแย้ง', 'ยื่นคำฟ้อง'];
  const cols = ['เลขคดี', 'ฝ่าย', 'สถานะ', 'วันที่เปิดคดี'].concat(names.map((x, i) => (i + 1) + '. ' + x), names.map((x, i) => 'แผน ' + (i + 1))).map((l, i) => ({ key: 'c' + i, label: l, type: 'text' }));
  const D = (d) => new Date(2026, 0, d), now = new Date(2026, 1, 10), R = (a) => Object.fromEntries(a.map((v, i) => ['c' + i, v]));
  const plan = names.map(() => 5);
  const m = M.build(cols, [
    R(['1', 'โจทก์', 'เปิด', D(1), D(2), D(5), D(8), D(12), null, null, null].concat(plan)),
    R(['2', 'จำเลย', 'เปิด', D(1), D(2), null, null, null, D(20), null, null].concat(plan)),
    R(['3', 'โจทก์', 'ปิด', D(1), D(2), null, null, null, null, null, null].concat(plan))
  ], 'legal', now);
  const cur = (x) => (x.at == null ? null : x.steps[x.at].s.n);
  expect(m.rows.map(cur)).toEqual([7, 6, null]); // โจทก์ข้ามขั้น 5–6 ของจำเลย · จำเลยไม่มีขั้น 3–4
  expect(m.rows[0].late).toBe(40 - 25); // เปิดคดี 1 ม.ค. + 5 ขั้น × 5 วัน
  await openSheet(page, 'คดี', rdLitigation());
  await page.click('#rdSecs [data-sec="st"]');
  const bar = page.locator('#rdView [data-stage]').first();
  await bar.click();
  await expect(page.locator('#rdView .rv-chips')).toBeVisible();
  await expect(page.locator('#rdView [data-stage][aria-pressed="true"]')).toHaveCount(1);
  await page.click('#rdSecs [data-sec="ov"]');
  await page.locator('#rdView [data-c="watch"] [data-row]').first().click(); // วันนัดในไฟล์ผ่านไปแล้ว = "ยังไม่มีนัดถัดไป"
  await expect(page.locator('#rvSide .rv-stp [aria-current="step"]').first()).toBeVisible();
});

test('โหมดกลางคืนแบบนุ่มมีผลเฉพาะหน้านี้ ครบทุกสีเน้น', async ({ page }) => {
  const read = (url, a) => page.goto(url).then(() => page.evaluate((a) => { window.OmeTheme.set('theme', 'dark'); window.OmeTheme.set('accent', a); const c = getComputedStyle(document.documentElement); return [c.getPropertyValue('--ome-bg').trim(), document.querySelector('meta[name="theme-color"]').content]; }, a));
  for (const a of ['teal', 'blue', 'violet', 'orange', 'graphite', 'olive', 'plum']) {
    const here = await read('/report-dashboard.html', a), other = await read('/credits.html', a);
    expect(here[0], a).not.toBe(other[0]);
    expect(here[1], a).toBe(here[0]); // แถบเบราว์เซอร์สีเดียวกับพื้น
    expect(other[1], a).toBe(other[0]);
  }
});

test('ฉบับลูกค้า: เทียบเกณฑ์ · ไม่โชว์ชื่อช่าง/ค่าใช้จ่ายจนกว่าจะเลือก · รูป+ลายเซ็นรับงานอยู่ต่อ · ข้อมูลเปลี่ยนแล้วลายเซ็นท้ายเอกสารไม่ขึ้น', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  await page.click('#viewTabs [data-view="client"]');
  const doc = page.locator('#rcView'), ok = page.locator('dialog[open] [data-ok]');
  await expect(doc.locator('[data-c="open"] .rv-li')).toHaveCount(2);
  await expect(doc).not.toContainText('ช่าง ก');
  await expect(doc.locator('[data-c="res"]')).not.toContainText('ค่าใช้จ่าย');
  // เกณฑ์: เวลาเครื่องหยุดจริง 9 ชม.
  for (const [goal, cls] of [['5', 'err'], ['9', 'ok']]) {
    await page.click('[data-a="tg"]'); await page.fill('#rc-g-down', goal); await ok.click();
    await expect(doc.locator('[data-c="res"] tr', { hasText: 'เวลาเครื่องหยุด' }).locator('.pill')).toHaveClass(new RegExp(cls));
  }
  await page.click('[data-a="set"]'); await page.fill('#rc-cu', '<b>ลูกค้า</b>'); await page.check('[data-c="names"]'); await page.check('[data-c="money"]'); await page.uncheck('[data-h="trend"]'); await ok.click();
  await expect(doc.locator('.rc-cover')).toContainText('<b>ลูกค้า</b>'); // เป็นข้อความ ไม่ใช่แท็ก
  await expect(doc.locator('[data-c="res"]')).toContainText('ค่าใช้จ่าย');
  await expect(doc.locator('[data-c="ev"]')).toContainText('ช่าง ก');
  await expect(doc.locator('[data-c="trend"]')).toHaveCount(0);
  // หลักฐานของงาน
  const sign = async () => { const s = page.locator('dialog[open] .rc-pad svg.rc-ink'); await s.scrollIntoViewIfNeeded(); const b = await s.boundingBox(); await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 120, b.y + 60); await page.mouse.up(); };
  await page.click('[data-a="ev"]'); await page.click('dialog[open] [data-job="W2"]');
  await page.setInputFiles('#rc-b', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.locator('[data-ph="b"] img')).toBeVisible();
  await page.fill('#rc-w', 'ผู้ดูแลอาคาร'); await sign(); await ok.click();
  await expect(doc.locator('.rc-job img, .rc-job .rc-ink')).toHaveCount(2);
  // ลายเซ็นท้ายเอกสารผูกกับข้อมูล
  await page.click('[data-a="s:sb"]'); await sign(); await ok.click();
  await expect(doc.locator('.rc-sign .rc-ink')).toHaveCount(1);
  // แนบรูปลายเซ็น: กระดาษเทามีเงาต้องขาว หมึกอยู่ครบ ขอบว่างถูกตัด · ไฟล์เสียไม่ทับของเดิม · ล้างแล้ววาดต่อได้
  const paper = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 1200, 0); l.addColorStop(0, 'rgb(215,212,205)'); l.addColorStop(1, 'rgb(150,148,142)'); g.fillStyle = l; g.fillRect(0, 0, 1200, 900); g.strokeStyle = 'rgb(20,30,110)'; g.lineWidth = 8; g.beginPath(); g.moveTo(300, 450); g.bezierCurveTo(500, 250, 600, 650, 900, 420); g.stroke(); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
  const pad = page.locator('dialog[open] .rc-pad');
  await page.click('[data-a="s:sa"]'); await pad.locator('input').setInputFiles({ name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(paper, 'base64') });
  await expect(pad.locator('img.rc-ink')).toBeVisible();
  const px = await pad.locator('img').evaluate(async (i) => { await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let ink = 0, grey = 0; for (let k = 0; k < d.length; k += 4) { if (d[k] < 90) ink++; else if (d[k] < 250) grey++; } return { r: c.width / c.height, ink, grey }; });
  expect(px.r).toBeGreaterThan(2.5); expect(px.ink).toBeGreaterThan(1500); expect(px.grey).toBeLessThan(px.ink);
  await pad.locator('input').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  await expect(page.locator('dialog[open] .form-msg')).toContainText('JPG'); await expect(pad.locator('img.rc-ink')).toBeVisible();
  await ok.click(); await expect(doc.locator('.rc-sign img.rc-ink')).toHaveCount(1);
  await page.click('[data-a="ev"]'); await page.click('dialog[open] [data-job="W2"]'); await pad.locator('input').setInputFiles({ name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(paper, 'base64') });
  await expect(pad.locator('img.rc-ink')).toBeVisible(); await page.click('dialog[open] [data-clr]'); await sign(); await expect(pad.locator('.rc-ink path')).toHaveAttribute('d', /^M/); await ok.click();
  await page.evaluate(() => { const A = window.TanotDashboard; A.getState().rows[0][A.getState().columns.find((c) => c.label === 'Downtime').key] = 4; A.renderDashboard(); });
  await expect(doc.locator('.rc-sign .rc-ink')).toHaveCount(0);
  await expect(doc.locator('.rc-sign')).toContainText('ต้องเซ็นใหม่');
  // ไฟล์ที่ส่ง: ไม่มีปุ่ม/สคริปต์ · บันทึกไปกับรายงาน
  await page.click('#exportMenuBtn');
  await expect(page.locator('[data-export="exportXlsxBtn"]')).toHaveCount(0);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export="exportHtmlBtn"]')]);
  const html = fs.readFileSync(await dl.path(), 'utf8');
  expect(html).toContain('data-theme="light"');
  expect(html.slice(html.indexOf('<body'))).not.toMatch(/<script|<button/i);
  await expect.poll(async () => { const r = (await db(page, 'current'))[0]; return r && r.rv.client.ev.W2 && r.rv.client.ev.W2.w; }).toBe('ผู้ดูแลอาคาร');
});

test('ฉบับลูกค้า: ทุกแบบรายงานเปิดได้ ไม่ล้นจอ 390', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const k of ['project', 'legal', 'risk', 'finance', 'reading', 'safety', 'hr', 'itops', 'kpidashboard', 'organizational']) {
    await openSheet(page, k, rdSheet(k));
    await page.evaluate((v) => { window.TanotDashboard.getState().domainOverride = v; }, k);
    await page.click('#viewTabs [data-view="client"]');
    await expect(page.locator(k === 'organizational' ? '#rcView [data-c="og"]' : '#rcView [data-c="res"] tbody tr').first(), k).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), k).toBeLessThanOrEqual(0);
    expect(await page.locator('#rcView').innerText(), k).not.toMatch(/undefined|NaN|\[object/);
    await page.click('#backHomeBtn');
  }
});

/* ───── ซ่อมบำรุง: สัญญา ประกัน เสียซ้ำ ตรวจตามกฎหมาย ใบอนุญาต การเดินทาง ───── */
const MX = [['เลขที่ใบงาน', 'ประเภทงาน', 'รหัสอุปกรณ์', 'วันที่แจ้ง', 'กำหนดเสร็จ', 'เริ่มจริง', 'เสร็จจริง', 'ค่าอะไหล่', 'ค่าแรง', 'สถานะ', 'ผู้รับผิดชอบ', 'สาเหตุ', 'ชื่ออะไหล่', 'สถานที่', 'ค่าเดินทาง', 'ระยะทาง', 'การคิดเงิน', 'วันที่ติดตั้ง', 'อายุใช้งาน', 'ราคาเครื่อง', 'ประกันถึง', 'วิธีป้องกัน', 'รายการตรวจตามกฎหมาย', 'ตรวจครั้งถัดไป', 'งานเสี่ยง', 'เลขที่ใบอนุญาต', 'ใบอนุญาตหมดอายุ'],
  ['P1', 'PM', 'LIFT-1', at(9, 1), at(9, 2), at(9, 2), at(9, 2, 10), 0, 100, 'เสร็จ', 'ช่าง ก', '', '', 'ศูนย์ 1', 500, 40, '', at(1, 1), 15, 100000, at(12, 31), '', 'ตรวจลิฟต์ประจำปี', at(9, 20), '', '', null],
  ['P2', 'PM', 'PUMP-1', at(9, 1), at(9, 2), at(9, 2), at(9, 2, 12), 0, 100, 'เสร็จ', 'ช่าง ก', '', '', 'ศูนย์ 1', 0, 40, '', null, null, 10000, null, '', '', null, '', '', null],
  ['C1', 'CM', 'PUMP-1', at(9, 5), at(9, 8), at(9, 5), at(9, 6), 4000, 0, 'เสร็จ', 'ช่าง ข', 'ไฟตก', 'บอร์ด', 'ศูนย์ 2', 700, 90, 'คิดเพิ่ม', null, null, 10000, null, '', '', null, '', '', null],
  ['C2', 'CM', 'PUMP-1', at(10, 5), at(10, 8), at(10, 5), at(10, 6), 1500, 0, 'เสร็จ', 'ช่าง ข', 'ไฟตก', 'ลูกปืน', 'ศูนย์ 2', 700, 90, 'ในสัญญา', null, null, 10000, null, '', '', null, '', '', null],
  ['C3', 'CM', 'LIFT-1', at(10, 7), at(10, 9), at(10, 7), at(10, 7, 12), 900, 0, 'เสร็จ', 'ช่าง ข', 'สึก', 'สายพาน', 'ศูนย์ 2', 0, 0, 'ในสัญญา', at(1, 1), 15, 100000, at(12, 31), '', '', null, '', '', null],
  ['P3', 'PM', 'LIFT-1', at(10, 8), at(10, 20), null, null, 0, 0, 'เปิด', 'ช่าง ก', '', '', 'ศูนย์ 1', 0, 0, '', null, null, null, null, '', '', null, 'ที่สูง', '', null],
  ['P4', 'PM', 'PUMP-1', at(10, 8), at(10, 22), null, null, 0, 0, 'เปิด', 'ช่าง ก', '', '', 'ศูนย์ 1', 0, 0, '', null, null, null, null, '', '', null, 'งานไฟฟ้า', 'PTW-9', at(10, 1)]];

test('โมเดลซ่อมบำรุง: เวลาทำการ · เตือนก่อนเกิน SLA · ประกัน/ควรเปลี่ยน · เที่ยวเดินทาง · ตรวจตามกฎหมาย', () => {
  const cols = MX[0].map((l, i) => ({ key: 'c' + i, label: l })), m = M.build(cols, MX.slice(1).map((r) => Object.fromEntries(r.map((v, i) => ['c' + i, v]))), 'maintenance');
  const by = (id) => m.rows.find((x) => x.id === id);
  expect(Object.keys(M.matchRoles(cols, M.SPEC.maintenance.roles)).length).toBe(MX[0].length); // ทุกหัวคอลัมน์มีเจ้าของคนเดียว
  expect(by('C1').cost).toBe(4700); expect(by('C1').extra).toBe(true); expect(by('C2').extra).toBe(false); expect(by('P1').extra).toBeNull();
  expect(M.trips(m.rows)).toBe(3); // P1+P2 คนเดียวกัน ที่เดียวกัน วันเดียวกัน = เที่ยวเดียว
  expect(M.together(m.rows).map((g) => [g.k, g.r.length])).toEqual([['ศูนย์ 1', 2]]);
  const now = new Date(2026, 9, 10), u = Object.fromEntries(M.units(m.rows, now).map((q) => [q.k, q]));
  expect(u['LIFT-1'].claim).toBe(900); expect(u['LIFT-1'].why).toEqual([]); expect(u['PUMP-1'].why).toEqual(['cost']); // 5,500 ≥ ครึ่งของ 10,000
  expect(M.inspections(m.rows).map((q) => q.x.id)).toEqual(['P1']);
  // ศุกร์ 16:00 + 2 ชม.ทำการ = จันทร์ 09:00 (08:00–17:00 หยุดเสาร์อาทิตย์)
  const cal = { from: 8, to: 17, off: (d) => d.getDay() % 6 === 0 }, fri = new Date(2026, 9, 9, 16), mon = new Date(2026, 9, 12, 9);
  expect(M.addWork(fri, 2, cal)).toEqual(mon); expect(M.workHours(fri, mon, cal)).toBe(2); expect(M.addWork(fri, 2, null)).toEqual(new Date(2026, 9, 9, 18));
  const job = { open: true, rep: fri, pri: '', arr: 1, back2: null, fix: null }, sla = {}; sla[''] = { fix: 4 };
  const al = M.slaAlerts([job], sla, fri, null).filter((q) => q.kind === 'fix');
  if (al.length) expect(al.map((q) => [q.lv, (q.at - fri) / 36e5])).toEqual([[1, 3], [2, 3.6]]);
  else throw new Error('ไม่มีการเตือน');
});

test('ซ่อมบำรุง: สัญญา ประกัน วิธีกันเสียซ้ำ ตรวจตามกฎหมาย ใบอนุญาต ค่าเดินทาง ขึ้นเฉพาะเมื่อมีข้อมูล และอยู่ต่อหลังรีโหลด', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  await openSheet(page, 'ซ่อม', MX);
  expect(await page.locator('#rdSecs [data-sec]').count()).toBeLessThanOrEqual(5);
  const cell = (t) => page.locator('#rdView .rv-kpi').filter({ hasText: t });
  await page.click('#utilityHamburgerBtn'); await page.click('[data-trigger="contractBtn"]');
  await page.fill('#rm-e', '2026-10-30'); await page.selectOption('#rm-hrs', 'biz'); await page.fill('#rm-pm', '12');
  await page.fill('#rm-from', '17:00'); await page.fill('#rm-to', '08:00'); await page.click('dialog[open] [data-ok]');
  await expect(page.locator('dialog[open] .form-msg')).not.toBeEmpty(); // เวลากลับด้าน = ไม่บันทึก
  await page.fill('#rm-from', '08:00'); await page.fill('#rm-to', '17:00'); await page.click('dialog[open] [data-ok]');
  const ct = page.locator('#rdView .card').filter({ has: page.locator('[data-a="ct"]') });
  await expect(ct).toContainText('เหลือ 20 วัน'); await expect(ct).toContainText('ทำแล้ว 2 จาก 12 ครั้ง'); await expect(ct).toContainText('4,000 บาท (1 งาน)');
  await page.click('#rdSecs [data-sec="pm"]'); await expect(cell('ค่าเดินทาง PM')).toContainText('500');
  await page.click('[data-sec="law"]'); await expect(page.locator('#rdView [data-row]').first()).toContainText('เลย 20 วัน');
  await page.click('#rdSecs [data-sec="hr"]'); await page.click('[data-sec="pt2"]');
  await expect(cell('ยังไม่มี')).toContainText('1'); await expect(cell('หมดอายุ')).toContainText('1');
  await page.locator('#rdSecs [data-sec]').last().click(); await page.click('[data-sec="tr"]'); await expect(page.locator('#rdView')).toContainText('ไปเที่ยวเดียวกันได้'); await expect(cell('ค่าเดินทาง')).toContainText('1,900');
  await page.click('#rdSecs [data-sec="cm"]'); await page.click('[data-sec="eq"]');
  await page.locator('[data-a="unit"][data-val="PUMP-1"]').last().click();
  await page.fill('#rm-x', 'ใส่ตัวกันไฟกระชาก'); await page.click('dialog[open] [data-ok]');
  await expect(page.locator('#rdView')).toContainText('ใส่ตัวกันไฟกระชาก');
  await page.click('#viewTabs [data-view="client"]');
  await expect(page.locator('#rcView')).toContainText('ใส่ตัวกันไฟกระชาก'); // วิธีป้องกันไปอยู่ในแผนแก้ของฉบับลูกค้า
  await expect(page.locator('#rcView')).toContainText('ขอบเขตสัญญา');
  await expect(page.locator('#rcView')).not.toContainText('4,000 บาท'); // ยอดที่คิดเพิ่มเป็นข้อมูลภายใน
  await page.click('#backHomeBtn'); await expect(page.locator('#resumeName')).toHaveText('ซ่อม'); await page.reload(); await page.click('#resumeBtn');
  await expect(page.locator('#reportName')).toHaveText('ซ่อม'); await page.click('#rdSecs [data-sec="ov"]'); await expect(ct).toContainText('เหลือ 20 วัน');
});

test('เตือนก่อนเกิน SLA: ส่งเฉพาะเมื่อกดเปิด · ปิดแล้วล้างชุดเตือน', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  await openSheet(page, 'ซ่อม', MNT);
  await page.evaluate(() => { window.__p = []; window.TanotPush = { enabled: () => true, setReminders: (s, i) => { window.__p.push([s, i]); return Promise.resolve(); } }; });
  await page.click('#rdSecs [data-sec="cm"]'); await page.click('[data-sec="sla"]');
  expect(await page.evaluate(() => window.__p.length)).toBe(0);
  await page.click('[data-a="slaedit"]'); const f = page.locator('[data-sla]'); for (let i = 0; i < await f.count(); i++) { await f.nth(i).fill('72'); await f.nth(i).press('Tab'); }
  await page.click('[data-a="slaedit"]');
  await page.click('[data-a="bell"]');
  const last = await page.evaluate(() => window.__p[window.__p.length - 1]);
  expect(last[0]).toBe('report-sla'); expect(last[1].length).toBeGreaterThan(0);
  for (const i of last[1]) { expect(i.due_at).toBeGreaterThan(Date.UTC(2026, 9, 10, 3)); expect(i.url).toBe('report-dashboard.html'); }
  await page.click('[data-a="bell"]');
  expect(await page.evaluate(() => window.__p[window.__p.length - 1])).toEqual(['report-sla', []]);
});

/* ───── ข้อมูลเพิ่มของซ่อมบำรุง + แดชบอร์ดโครงการ ───── */
const tbl = (T, tpl, now) => M.build(T[0].map((l, i) => ({ key: 'c' + i, label: l })), T.slice(1).map((r) => Object.fromEntries(r.map((v, i) => ['c' + i, v]))), tpl, now);
test('โมเดลซ่อมบำรุง: ค่าปรับ SLA · จุดสั่งอะไหล่ · ใบรับรองช่าง · ที่พักและเบี้ยเลี้ยง', () => {
  const T = [['เลขที่ใบงาน', 'ประเภทงาน', 'วันที่แจ้ง', 'สถานะ', 'ผู้รับผิดชอบ', 'ชื่ออะไหล่', 'ค่าเดินทาง', 'ค่าที่พัก', 'เบี้ยเลี้ยง', 'คงเหลือ', 'จุดสั่งซื้อ', 'ใบรับรองช่าง', 'ใบรับรองช่างหมดอายุ'],
    ['A', 'CM', at(9, 1), 'เสร็จ', 'ช่าง ก', 'ลูกปืน', 500, 1000, 300, 9, 4, 'ไฟฟ้า', at(6, 1)],
    ['B', 'CM', at(9, 9), 'เสร็จ', 'ช่าง ก', 'ลูกปืน', 0, 0, 0, 4, null, 'ไฟฟ้า', at(11, 1)],
    ['C', 'CM', at(9, 3), 'เสร็จ', 'ช่าง ข', 'สายพาน', null, null, null, 8, 2, '', null]];
  const m = tbl(T, 'maintenance'); expect(Object.keys(m.roles).length).toBe(T[0].length);
  expect(m.rows[0].tv).toBe(1800); expect(m.rows[0].cost).toBe(1800); expect(m.rows[2].cost).toBeNull();
  expect(M.stockOf(m.rows).map((p) => [p.k, p.n, p.min, p.low])).toEqual([['ลูกปืน', 4, 4, true], ['สายพาน', 8, 2, false]]); // ค่าล่าสุด, จุดสั่งใช้ของแถวก่อนถ้าแถวใหม่ว่าง
  expect(M.certs(m.rows).map((q) => [q.who, +q.d])).toEqual([['ช่าง ก', +at(11, 1)]]); // ต่ออายุแล้ว = นับใบล่าสุด
  const j = { open: false, rep: at(9, 1), pri: '', arr: null, back2: null, fix: 30 }, sla = { '': { fix: 4 } };
  expect([M.fine(j, sla, at(9, 9), 500, 'job'), M.fine(j, sla, at(9, 9), 500, 'hour'), M.fine(j, sla, at(9, 9), 500, 'day'), M.fine(j, sla, at(9, 9), 500, 'day', 9)]).toEqual([500, 13000, 1000, 1500]);
  expect(M.fine({ ...j, fix: 3 }, sla, at(9, 9), 500, 'job')).toBe(0);
});

const PJ = [['ประเภทรายการ', 'โครงการ', 'กิจกรรม', 'wbs', 'วันที่เริ่ม', 'กำหนดเสร็จ', 'ความคืบหน้า', 'สถานะ', 'ผู้รับผิดชอบ', 'มูลค่างาน', 'ใช้จริง', 'งานก่อนหน้า', 'ติดอยู่ที่', 'วันส่งมอบตามสัญญา', 'วันของถึง', 'จังหวัด', 'ค่าเดินทาง', 'ค่าที่พัก'],
  ['งาน', 'โครงการ ก', 'เดินท่อ', 'A1', at(9, 1), at(9, 20), 100, 'เสร็จ', 'สมชาย', 100000, 90000, '', '', at(10, 30), null, 'เชียงใหม่', null, null],
  ['งาน', 'โครงการ ก', 'ติดตั้งตู้', 'A2', at(9, 21), at(9, 30), 50, 'กำลังทำ', 'สมชาย', 100000, 80000, 'A1', 'รอของ', at(10, 30), null, 'เชียงใหม่', null, null],
  ['งาน', 'โครงการ ก', 'ทดสอบ', 'A3', at(10, 11), at(10, 30), 0, 'ยังไม่เริ่ม', 'วิภา', 100000, 0, 'A2', '', at(10, 30), null, 'เชียงใหม่', null, null],
  ['งาน', 'โครงการ ข', 'สำรวจ', 'B1', at(10, 1), at(10, 20), 60, 'กำลังทำ', 'วิภา', 50000, 20000, '', '', at(12, 1), null, 'ขอนแก่น', null, null],
  ['งวดเงิน', 'โครงการ ก', 'งวด 1', 'M1', null, at(9, 25), null, '', '', 60000, null, 'A1', '', null, null, '', null, null],
  ['งวดเงิน', 'โครงการ ก', 'งวด 2', 'M2', null, at(11, 1), null, '', '', 240000, null, 'A3', '', null, null, '', null, null],
  ['จัดซื้อ', 'โครงการ ก', 'ตู้ควบคุม', 'B9', null, at(10, 12), null, '', '', null, null, 'A2', '', null, at(10, 15), '', null, null],
  ['เอกสาร', 'โครงการ ข', 'ใบอนุญาตเข้าพื้นที่', 'D1', null, at(10, 1), null, '', '', null, null, '', '', null, null, '', null, null],
  ['งานแก้', 'โครงการ ก', 'รอยต่อท่อ', 'F1', null, at(10, 12), null, 'เปิด', '', null, null, '', '', null, null, 'เชียงใหม่', null, null],
  ['เดินทาง', 'โครงการ ก', 'เข้าไซต์', 'T1', at(9, 5), null, null, '', 'สมชาย', null, null, '', '', null, null, 'เชียงใหม่', 5000, 2000]];
test('โมเดลโครงการ: คาดวันเสร็จจากงานที่ต้องรอ · งวดเงิน · แถวชนิดอื่นไม่ปนตัวเลขงาน', () => {
  const now = at(10, 10), m = tbl(PJ, null, now); expect(m.tpl).toBe('project'); expect(Object.keys(m.roles).length).toBe(PJ[0].length);
  expect([m.rows.length, m.xt.length]).toEqual([4, 6]);
  const by = (n) => m.rows.find((x) => x.t === n), d = (x) => [x.getMonth() + 1, x.getDate()];
  expect(d(by('ติดตั้งตู้').fe)).toEqual([10, 14]); // เหลือครึ่งของ 10 วัน นับจากวันนี้
  expect(d(by('ทดสอบ').fe)).toEqual([11, 3]); // 20 วัน เริ่ม 15 ต.ค.
  expect(by('เดินท่อ').nx).toBe(2);
  const p = M.projects(m.rows); expect(p.map((q) => [q.n, q.slip, Math.round(q.act)])).toEqual([['โครงการ ก', 4, 50], ['โครงการ ข', -42, 60]]);
  expect(m.xt.filter((x) => x.kd === 'bill').map(M.billOf)).toEqual(['can', 'wait']);
  const loop = tbl([PJ[0], ['งาน', 'x', 'a', '1', at(9, 1), at(9, 5), 0, '', '', 1, 0, '2'], ['งาน', 'x', 'b', '2', at(9, 1), at(9, 5), 0, '', '', 1, 0, '1']], null, now); // รอกันเป็นวง ต้องไม่ค้าง
  expect(loop.rows.every((x) => x.fe >= now || +M.dayStart(x.fe) >= +M.dayStart(now))).toBe(true);
});

test('แดชบอร์ดโครงการ: หมวดขึ้นตามข้อมูล · สัญญาคำนวณถูกและอยู่ต่อ · ดูเพิ่มกางค้าง · แผนงานพับได้', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  await openSheet(page, 'งานสร้าง', PJ);
  const V = page.locator('#rdView'), cell = (t) => V.locator('.rv-kpi').filter({ hasText: t });
  expect(await page.locator('#rdSecs [data-sec]').count()).toBe(5);
  await expect(cell('คาดส่งช้า')).toContainText('4'); await expect(V.locator('.rv-sc svg')).toBeVisible();
  await expect(V.locator('[data-c="stuck"]')).toBeHidden(); await V.locator('.rv-more > summary').click(); await expect(V.locator('[data-c="stuck"]')).toContainText('รอของ');
  await page.click('[data-sec="gt"]'); await expect(V.locator('.rv-gx g[data-row]')).toHaveCount(3);
  await V.locator('.rv-gn .pj').nth(1).click(); await expect(V.locator('.rv-gx g[data-row]')).toHaveCount(4);
  // ชื่อเดือนไม่โดนตัดที่ขอบและไม่ทับ "วันนี้" ไม่ว่าเลื่อนไปตรงไหน
  await page.setViewportSize({ width: 390, height: 800 });
  for (const z of ['m', 'd']) {
    await page.click(`[data-a="gz"][data-val="${z}"]`);
    const bad = await V.locator('.rv-gx').evaluate(async (gx) => { const out = []; let seen = 0; for (let s = 0; s <= gx.scrollWidth - gx.clientWidth; s += 9) { gx.scrollLeft = s; gx.dispatchEvent(new Event('scroll')); const b = gx.getBoundingClientRect(), t = gx.querySelector('.tt').getBoundingClientRect(); const v = [...gx.querySelectorAll('.mo')].filter((m) => m.style.visibility !== 'hidden').map((m) => m.getBoundingClientRect()).filter((r) => r.right > b.left && r.left < b.right); seen += v.length; if (v.some((r) => r.left < b.left || r.right > b.right + 1 || (r.left < t.right && r.right > t.left && r.top < t.bottom - 4 && r.bottom > t.top + 4))) out.push(s); } return seen ? out : 'ไม่มีชื่อเดือน'; });
    expect(bad).toEqual([]);
  }
  await page.click('[data-a="gz"][data-val="m"]'); await page.setViewportSize({ width: 1280, height: 720 });
  await V.locator('.rv-gn button[data-row]').first().click(); await expect(page.locator('dialog[open]')).toContainText('เดินท่อ'); await page.keyboard.press('Escape');
  await page.click('#utilityHamburgerBtn'); await page.click('[data-trigger="contractBtn"]');
  await page.fill('#rm-ret', '150'); await page.click('dialog[open] [data-ok]'); await expect(page.locator('dialog[open] .form-msg')).not.toBeEmpty();
  await page.fill('#rm-ret', '5'); await page.fill('#rm-war', '12'); await page.fill('#rm-pen', '1000'); await page.click('dialog[open] [data-ok]');
  await page.click('[data-sec="mo"]'); await expect(cell('วางบิลได้')).toContainText('60,000');
  await expect(V).toContainText('15,000 บาท (5%)'); await expect(V).toContainText('4,000 บาท'); await expect(V).toContainText('3 พ.ย. 70');
  await page.click('#rdSecs [data-sec="ppl"]'); await page.click('[data-sec="buy"]'); await expect(V).toContainText('ช้า 3 วัน');
  await page.click('[data-sec="doc"]'); await expect(V).toContainText('เลย 9 วัน');
  await page.click('#rdSecs [data-sec="pl"]'); await page.click('[data-sec="df"]'); await expect(V).toContainText('รอยต่อท่อ');
  await page.click('[data-sec="tr"]'); await expect(cell('ค่าเดินทาง')).toContainText('7,000');
  await page.click('#backHomeBtn'); await expect(page.locator('#resumeName')).toBeVisible(); await page.reload(); await page.click('#resumeBtn'); await page.click('#rdSecs [data-sec="ov"]');
  await expect(V.locator('[data-c="stuck"]')).toBeVisible();
  await page.click('[data-sec="mo"]'); await expect(V).toContainText('15,000 บาท (5%)');
});

const LW = [['ประเภทรายการ', 'เลขคดี', 'ชื่อคดี', 'ลูกความ', 'ประเภทคดี', 'ทนายความ', 'ฝ่าย', 'ศาล', 'สถานะ', 'วันที่เปิดคดี', 'นัดศาล', 'วันครบอายุความ', 'รอใคร', 'งบคดี', 'ยอดเรียกเก็บ', 'ยอดจัดเก็บ', 'ยังไม่วางบิล', 'ชั่วโมงทำงาน', 'ค่าใช้จ่ายคดี', 'เงินทดรองคงเหลือ', 'ค่าเดินทาง', '1. รับเรื่อง', '2. ยื่นคำฟ้อง', '3. ไกล่เกลี่ย', 'แผน 1', 'แผน 2', 'แผน 3'],
  ['คดี', 'ก1', 'คดีรถ', 'ลูกความ เอ', 'แพ่ง', 'วิภา', 'โจทก์', 'ศาลแพ่ง', 'ดำเนินคดี', at(8, 1), null, at(10, 20), '', 100000, 999, null, 20000, null, null, 5000, null, at(8, 3), at(8, 20), null, 3, 10, 10],
  ['คดี', 'ก2', 'คดีบ้าน', 'ลูกความ บี', 'แพ่ง', 'อรุณ', 'โจทก์', 'ศาลเชียงใหม่', 'ดำเนินคดี', at(10, 1), at(9, 1), at(10, 25), 'ลูกความ', 50000, null, null, 10000, 4, 700, 0, null, at(10, 2), null, null, 3, 30, 10],
  ['คดี', 'ก3', 'คดีเก่า', 'ลูกความ เอ', 'แรงงาน', 'อรุณ', 'จำเลย', 'ศาลแรงงาน', 'คดีถึงที่สุด', at(2, 1), at(12, 1), null, '', null, null, null, null, null, null, null, null, at(2, 2), at(3, 1), null, 3, 10, 10],
  ['นัดศาล', 'ก1', 'สืบพยาน', '', '', '', '', '', '', null, at(10, 12), null, '', null, null, null, null, null, null, null, 900],
  ['นัดศาล', 'ก1', 'นัดพร้อม', '', '', '', '', '', '', null, at(9, 5), null, '', null, null, null, null, null, null, null, 700],
  ['กำหนดยื่น', 'ก1', 'ยื่นบัญชีพยาน', '', '', '', '', '', '', null, at(10, 7), null, '', null, null, null, null, null, null, null, null],
  ['กำหนดยื่น', 'ก1', 'ยื่นคำแถลง', '', '', '', '', '', 'ยื่นแล้ว', null, at(9, 7), null, '', null, null, null, null, null, null, null, null],
  ['บิล', 'ก1', 'INV-1', '', '', '', '', '', '', null, at(8, 31), null, '', null, 60000, 20000, null, null, null, null, null],
  ['บิล', 'ก1', 'INV-2', '', '', '', '', '', 'ชำระแล้ว', null, at(9, 30), null, '', null, 30000, null, null, null, null, null, null],
  ['บิล', 'ก9', 'INV-3', 'ลูกความ ซี', '', '', '', '', 'ค้างชำระ', null, at(10, 30), null, '', null, 5000, null, null, null, null, null, null],
  ['ชั่วโมงทำงาน', 'ก1', '', '', '', '', '', '', '', null, null, null, '', null, null, null, null, 12, null, null, null],
  ['ค่าใช้จ่าย', 'ก1', 'ค่าธรรมเนียมศาล', '', '', '', '', '', '', null, at(8, 20), null, '', null, null, null, null, null, 2000, null, null]];
test('โมเดลกฎหมาย: ผูกแถวย่อยกับคดี · นัดที่ผ่านแล้วไม่ใช่เลยกำหนด · อายุความหายเมื่อฟ้องแล้ว · ยอดเงินไม่นับซ้ำ', () => {
  const now = at(10, 10), m = tbl(LW, null, now); expect(m.tpl).toBe('legal'); expect(Object.keys(m.roles).length).toBe(21);
  expect([m.rows.length, m.xt.length]).toEqual([4, 9]); // ก9 มีแต่บิล = ยังนับเป็นคดี แต่ไม่รู้ว่าเปิดหรือปิด
  const by = (id) => m.rows.find((x) => x.id === id), a = by('ก1'), b = by('ก2');
  expect([a.open, b.open, by('ก3').open, by('ก9').open]).toEqual([true, true, false, null]);
  expect(by('ก3').dates).toHaveLength(0); // คดีจบแล้วไม่มีนัดค้าง
  expect(a.dates.map((q) => [q.k, q.x.t, q.done, !!q.late])).toEqual([['hear', 'นัดพร้อม', true, false], ['dl', 'ยื่นคำแถลง', true, false], ['dl', 'ยื่นบัญชีพยาน', false, true], ['hear', 'สืบพยาน', false, false]]);
  expect(b.dates.map((q) => [q.k, q.done])).toEqual([['hear', true], ['lim', false]]); expect(+b.due).toBe(+at(10, 25));
  expect([a.billed, a.got, a.owe, a.hours, a.exp, a.over]).toEqual([90000, 50000, 40000, 12, 2000, 110]); // บิลย่อยแทนยอด 999 ในแถวคดี
  expect(M.aging(m.xt.filter((x) => x.kd === 'bill'), now)).toEqual([5000, 0, 40000, 0, 0, 0]);
  expect(M.lawWatch(m, a).map((q) => q[0])).toEqual(['miss', 'plan', 'over', 'owe']); expect(M.lawWatch(m, b).map((q) => q[0])).toEqual(['trust']);
  expect(M.stepTimes(m, m.rows).map((q) => [q.s.n, q.n, Math.round(q.avg)])).toEqual([[1, 3, 1], [2, 2, 22]]);
});

test('ผลของนัด: งานและนัดที่จดขึ้นในคดี · ไฟล์ใหม่มีนัดเดียวกันไม่ซ้ำ · ของที่เตรียมตามไปเมื่อเลื่อนวัน', () => {
  const now = at(10, 10), by = (m, id) => m.rows.find((x) => x.id === id), run = (T, H) => { const m = tbl(T, null, now); M.lawNotes(m, H); return m; };
  const K1 = 'ก1|hear|2026-09-05|นัดพร้อม', H = { [K1]: { c: 'ก1', k: 'hear', t: 'นัดพร้อม', d: '2026-09-05', r: 'ok', o: 'ให้ยื่นพยาน', n: 'ส่งสำเนา', nd: '2026-10-20', nx: '2026-11-15T13:30', nt: 'สืบจำเลย' },
    'ก1|hear|2026-10-12|สืบพยาน': { c: 'ก1', k: 'hear', t: 'สืบพยาน', d: '2026-10-12', it: ['สัญญา'], ok: { สัญญา: 1 } } };
  let a = by(run(LW, H), 'ก1'); expect(a.dates.filter((q) => q.x.nt).map((q) => [q.k, q.x.t, q.next, q.x.priv])).toEqual([['task', 'ส่งสำเนา', true, true], ['hear', 'สืบจำเลย', true, true]]);
  expect(a.dates.find((q) => q.x.t === 'สืบพยาน').e.it).toEqual(['สัญญา']); expect([a.billed, a.owe]).toEqual([90000, 40000]);
  const T2 = LW.map((r) => (r[2] === 'สืบพยาน' ? r.map((v, i) => (i === 10 ? at(10, 28) : v)) : r)).concat([['นัดศาล', 'ก1', 'สืบพยานจำเลย', '', '', '', '', '', '', null, at(11, 15)]]);
  a = by(run(T2, H), 'ก1'); expect(a.dates.filter((q) => q.k === 'hear' && !q.done).map((q) => q.x.t)).toEqual(['สืบพยาน', 'สืบพยานจำเลย']); // นัดวันเดียวกันใช้ของไฟล์
  expect(a.dates.find((q) => q.x.t === 'สืบพยาน').e.ok).toEqual({ สัญญา: 1 }); // เลื่อนจาก 12 เป็น 28 ต.ค.
  H[K1].dn = 1; expect(by(run(LW, H), 'ก1').dates.find((q) => q.k === 'task').done).toBe(true);
  H['ก3|hear|2026-02-01|'] = { c: 'ก3', k: 'hear', t: '', d: '2026-02-01', r: 'deal', nx: '2026-12-01T09:00' }; expect(by(run(LW, H), 'ก3').dates).toHaveLength(0); // คดีจบแล้วไม่มีนัดเพิ่ม
});

test('วันไปศาล บันทึกผลของนัด และหัวกระดาษฉบับลูกค้า', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  const add = { สืบพยาน: ['ห้อง 304', 'สัญญาตัวจริง, ใบแต่งทนาย', null], คดีรถ: [null, null, '02-000-0000'] };
  await openSheet(page, 'คดี', LW.map((r, i) => r.concat(Array(LW[0].length - r.length).fill(null), i ? add[r[2]] || [null, null, null] : ['ห้องพิจารณา', 'สิ่งที่ต้องเตรียม', 'เบอร์ลูกความ'])));
  const V = page.locator('#rdView'), D = page.locator('dialog.dialog-form[open]'), S = page.locator('#rvSide'); await page.click('#rdSecs [data-sec="dt"]');
  await expect(V.locator('.rl-dy')).toContainText('อีก 2 วัน'); await expect(V.locator('.rl-ct')).toHaveCount(1); await expect(V.locator('.rl-ct')).toContainText('ห้อง 304');
  await expect(V.locator('a[href^="tel:"]')).toHaveAttribute('href', 'tel:020000000'); await expect(V.locator('a[href*="maps/dir"]')).toHaveAttribute('href', new RegExp(encodeURIComponent('ศาลแพ่ง')));
  await V.getByLabel('ใบแต่งทนาย').check(); await expect(V).toContainText('พร้อม 1 จาก 2');
  await page.click('[data-a="prep"]'); await D.locator('#rm-it').fill('สัญญาตัวจริง\nใบแต่งทนาย\nพยานเอกสาร'); await D.locator('#rm-rm').fill('ห้อง 9'); await D.locator('[data-ok]').click();
  await expect(V).toContainText('พร้อม 1 จาก 3'); await expect(V.locator('.rl-ct')).toContainText('ห้อง 9');
  await V.locator('[data-a="cd"]').first().click(); await expect(V.locator('.rl-ct')).toContainText('นัดพร้อม'); await V.locator('[data-a="res"]').click();
  await D.locator('#rm-o').fill('ให้ยื่นพยาน <b>เพิ่ม</b>'); await D.locator('#rm-n').fill('ส่งสำเนา'); await D.locator('#rm-nd').fill('2026-10-20'); await D.locator('#rm-nx').fill('2026-09-01T09:00'); await D.locator('[data-ok]').click();
  await expect(D.locator('.form-msg')).toContainText('หลังนัดนี้'); await D.locator('#rm-nx').fill('2026-11-15T13:30'); await D.locator('#rm-nt').fill('สืบจำเลย'); await D.locator('[data-ok]').click();
  await expect(V.locator('.rl-ct')).toContainText('<b>เพิ่ม</b>'); await V.locator('.rl-case').click(); await expect(S).toContainText('ผลของนัดที่ผ่านมา');
  await S.locator('[data-row]').filter({ hasText: 'ส่งสำเนา' }).click(); await S.getByRole('button', { name: 'ทำแล้ว' }).click(); await expect(S.locator('h2')).toHaveText('คดีรถ'); await expect(S.locator('.rl-r')).toContainText('ทำแล้ว'); await page.keyboard.press('Escape');
  /* มุมมองที่บันทึกไว้ก่อนหน้าต้องไม่ลบสิ่งที่จดทีหลัง */
  await page.evaluate(() => { const st = window.TanotDashboard.getState(); st.savedViews = [{ name: 'เก่า', filters: {}, rv: { sec: 'ov' } }]; });
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await C.locator('[data-one]').selectOption('ลูกความ เอ');
  await expect(C).toContainText('ให้ยื่นพยาน'); await C.locator('[data-a="set"]').click(); await D.locator('#rc-nm').fill('สำนักงานตัวอย่าง'); await D.locator('#rc-ad').fill('ถนนตัวอย่าง'); await D.locator('#rc-rn').fill('รง. 1'); await D.locator('[data-ok]').click();
  for (const t of ['สำนักงานตัวอย่าง', 'รายงานความคืบหน้าคดี', 'ลูกความ เอ', 'รง. 1']) await expect(C.locator('.rc-cover')).toContainText(t);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:report:firm')).nm)).toBe('สำนักงานตัวอย่าง');
  /* เอาติ๊กออก = ผลของนัดและงานที่จดไม่ออกฉบับลูกค้า */
  await page.evaluate(() => { const st = window.TanotDashboard.getState(); Object.keys(st.rv.hr).forEach((k) => { st.rv.hr[k].show = false; st.rv.hr[k].dn = 0; }); });
  await page.click('#viewTabs [data-view="dashboard"]'); await page.click('#viewTabs [data-view="client"]'); await expect(C.locator('.rc-cover')).toBeVisible(); await expect(C).not.toContainText('ให้ยื่นพยาน'); await expect(C).not.toContainText('ส่งสำเนา');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.click('#viewTabs [data-view="dashboard"]'); await page.evaluate(() => document.querySelector('[data-trigger="bookmarksBtn"]').click()); await page.click('[data-load-view="0"]');
  expect(await page.evaluate(() => { const r = window.TanotDashboard.getState().rv; return [Object.keys(r.hr).length > 1, !!r.client]; })).toEqual([true, true]);
});

const FNH = ['วันที่', 'รายรับ', 'รายจ่าย', 'หมวด', 'บัญชี', 'รายละเอียด', 'งบ', 'กำหนดชำระ', 'สถานะการชำระ', 'คู่ค้า', 'ยอดคงเหลือ', 'ภาษีมูลค่าเพิ่ม', 'เลขที่เอกสาร'];
const fn = (d, i, e, c, a, t, o) => [d, i, e, c, a, t].concat(Object.assign(Array(7).fill(null), o));
const FN = [FNH,
  ...[7, 8, 9, 10].flatMap((mo, k) => [fn(at(mo, 1), 50000, null, 'ขายของ', 'กสิกร', 'ยอดขายหน้าร้าน', { 4: 60000 + k * 1000, 5: 3500 }), fn(at(mo, 2), null, k === 3 ? 12600 : 12000, 'ค่าเช่า', 'กสิกร', 'ค่าเช่าร้าน', { 0: 12000, 6: 'A' + k })]),
  fn(at(9, 5), null, 3000, 'ของเข้าร้าน', 'เงินสด', 'ซื้อของ', { 0: 5000, 4: 900 }), fn(at(10, 5), null, 7000, 'ของเข้าร้าน', 'เงินสด', 'ซื้อของล็อตใหญ่', { 0: 5000, 4: -100, 5: 490 }),
  fn(at(10, 6), null, 5000, 'โอนระหว่างบัญชี', 'กสิกร', 'ย้ายเงิน'),
  fn(at(10, 1), 20000, null, 'ขายของ', 'กสิกร', 'งานติดตั้ง', { 1: at(10, 5), 2: 'ยังไม่ชำระ', 3: 'ร้านเอ' }), fn(at(10, 3), null, 90000, 'ของเข้าร้าน', 'กสิกร', 'บิลสินค้า', { 1: at(10, 20), 2: 'รอจ่าย', 3: 'โรงงานบี' })];

test('รายรับรายจ่าย: รายการที่ยังไม่จ่ายและการโอนไม่ปนยอด งบต่อเดือน จ่ายประจำ และยอดบัญชี', () => {
  const now = at(10, 10), m = tbl(FN, null, now), S = (f) => M.sum(m.rows, f); expect(m.tpl).toBe('finance');
  expect([S((x) => x.inc), S((x) => x.exp), S((x) => x.wait), m.rows.filter((x) => x.mv).length]).toEqual([200000, 58600, 110000, 1]);
  expect(m.rows.filter((x) => x.wait).map((x) => [x.side, M.overdue(x, now)])).toEqual([['in', true], ['out', false]]);
  const bg = (d, own, all) => M.finBudget(m.rows, d, own, all).filter((q) => q.lim != null).map((q) => [q.k, q.v, q.lim]);
  expect(bg(at(10, 1))).toEqual([['ของเข้าร้าน', 7000, 5000], ['ค่าเช่า', 12600, 12000]]); expect(bg(at(8, 1))).toEqual([['ค่าเช่า', 12000, 12000], ['ของเข้าร้าน', 0, 5000]]);
  expect(bg(at(10, 1), { ค่าเช่า: 13000 })[1]).toEqual(['ค่าเช่า', 12600, 13000]); expect(bg(at(10, 1), null, true)).toEqual([['ค่าเช่า', 48600, 12000], ['ของเข้าร้าน', 10000, 5000]]);
  expect(M.finRegular(m, m.rows).map((q) => [q.k, q.v, q.n, q.ups])).toEqual([['ค่าเช่าร้าน', 12600, 4, 600]]);
  expect(M.finChange(m, m.rows, at(10, 1)).a.map((q) => [q.k, q.v, q.p])).toEqual([['ของเข้าร้าน', 7000, 1000], ['ค่าเช่า', 12600, 12000]]);
  expect(M.finAccounts(m.rows).map((q) => [q.k, q.v])).toEqual([['กสิกร', 63000], ['เงินสด', -100]]); expect(M.finAccounts(m.rows, at(9, 30)).map((q) => q.v)).toEqual([62000, 900]);
  /* ไม่มีสถานะ: ครบกำหนดในอนาคต = ยังไม่จ่าย ผ่านไปแล้ว = จ่ายแล้ว · มีคอลัมน์วันที่ชำระแต่ว่าง = ยังไม่จ่าย */
  const w = (h, r) => tbl([['วันที่', 'รายจ่าย', 'หมวด', 'กำหนดชำระ'].concat(h)].concat(r), 'finance', now).rows.map((x) => !!x.wait);
  expect(w([], [[at(9, 1), 5, 'ก', at(11, 1)], [at(9, 1), 5, 'ก', at(9, 9)], [at(9, 1), 5, 'ก', null]])).toEqual([true, false, false]); expect(w(['วันที่ชำระ'], [[at(9, 1), 5, 'ก', at(9, 9), null], [at(9, 1), 5, 'ก', at(9, 9), at(9, 8)]])).toEqual([true, false]);
});

test('แดชบอร์ดรายรับรายจ่าย: หมวด ตั้งงบ เลือกเดือน และฉบับลูกค้า', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บัญชีร้าน', FN);
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t });
  await expect(T.locator('.tab')).toHaveText(['ภาพรวม', 'รายจ่าย', 'งบ', 'เงินสด', 'ภาษีและเอกสาร']); await expect(kpi('รายรับ').first()).toContainText('200,000');
  await T.locator('[data-sec="ex"]').click(); await expect(kpi('จ่ายประจำต่อเดือน')).toContainText('12,600'); await expect(V).toContainText('1,000 → 7,000');
  await T.locator('[data-sec="bg"]').click(); await expect(kpi('หมวดที่เกินงบ')).toContainText('2'); await expect(V).toContainText('เกิน 2,000 จากงบ 5,000');
  await V.locator('[data-a="fm"]').filter({ hasText: 'ก.ย.' }).click(); await expect(kpi('หมวดที่เกินงบ')).toContainText('0'); await V.locator('[data-unf="@mon"]').click();
  const D = page.locator('dialog.dialog-form[open]'); await V.locator('[data-a="bg"]').click(); await D.getByLabel('ของเข้าร้าน').fill('-5'); await D.locator('[data-ok]').click(); await expect(D.locator('.form-msg')).toContainText('มากกว่า 0');
  await D.getByLabel('ของเข้าร้าน').fill('8000'); await D.locator('[data-ok]').click(); await expect(kpi('หมวดที่เกินงบ')).toContainText('1'); await expect(V).toContainText('เหลือ 1,000');
  await T.locator('[data-sec="du"]').click(); await expect(kpi('เลยกำหนด')).toContainText('1'); await expect(kpi('เหลือหลังจ่ายบิล')).toContainText('-27,100'); await V.locator('[data-sec="ca"]').click(); await expect(kpi('บัญชีที่ติดลบ')).toContainText('1');
  await T.locator('[data-sec="tx"]').click(); await expect(kpi('ภาษีขาย')).toContainText('14,000'); await expect(kpi('ไม่มีเลขเอกสาร')).toContainText('2');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('รอจ่าย 90,000 บาท'); await expect(C).toContainText('บิลสินค้า'); await expect(C).not.toContainText('62,900'); await expect(C.getByRole('heading', { name: 'เงินในบัญชี' })).toHaveCount(0);
});

const SFH = ['ประเภทรายการ', 'เลขที่เหตุการณ์', 'วันที่', 'ประเภทเหตุการณ์', 'แผนก', 'รายละเอียด', 'รายการ', 'สาเหตุ', 'จุดเกิดเหตุ', 'ผู้บาดเจ็บ', 'จำนวนวันหยุดงาน', 'การแก้ไข', 'ผู้รับผิดชอบ', 'สถานะ', 'กำหนดแก้ไข', 'วันที่ปิด', 'ผลตรวจ', 'วันหมดอายุ', 'ชั่วโมงทำงาน'];
const sfRow = (o) => SFH.map((h) => (o[h] === undefined ? null : o[h]));
const SF = [SFH,
  sfRow({ เลขที่เหตุการณ์: 'S1', วันที่: at(7, 5), ประเภทเหตุการณ์: 'บาดเจ็บหยุดงาน', แผนก: 'ผลิต', รายละเอียด: 'ลื่นล้ม', สาเหตุ: 'พื้นเปียก', จุดเกิดเหตุ: 'ลานล้าง', ผู้บาดเจ็บ: 'พนักงานลับ', จำนวนวันหยุดงาน: 4, สถานะ: 'ปิดแล้ว' }),
  sfRow({ เลขที่เหตุการณ์: 'S2', วันที่: at(8, 9), ประเภทเหตุการณ์: 'บาดเจ็บไม่หยุดงาน', แผนก: 'คลัง', รายละเอียด: 'ถลอก', สาเหตุ: 'รีบ', จุดเกิดเหตุ: 'คลัง A', สถานะ: 'เปิด' }),
  sfRow({ เลขที่เหตุการณ์: 'S3', วันที่: at(10, 1), ประเภทเหตุการณ์: 'เกือบเกิดเหตุ', แผนก: 'ผลิต', รายละเอียด: 'เกือบลื่น', สาเหตุ: 'พื้นเปียก', จุดเกิดเหตุ: 'ลานล้าง', สถานะ: 'เปิด' }),
  sfRow({ ประเภทรายการ: 'งานแก้ไข', เลขที่เหตุการณ์: 'S1', รายการ: 'ติดแผ่นกันลื่น', ผู้รับผิดชอบ: 'เอ', กำหนดแก้ไข: at(7, 20), วันที่ปิด: at(7, 18) }),
  sfRow({ ประเภทรายการ: 'งานแก้ไข', เลขที่เหตุการณ์: 'S3', รายการ: 'ทำทางระบายน้ำ', ผู้รับผิดชอบ: 'บี', กำหนดแก้ไข: at(10, 5) }),
  ...[7, 8, 9].map((k) => sfRow({ ประเภทรายการ: 'ชั่วโมงทำงาน', วันที่: at(k, 28), ชั่วโมงทำงาน: 20000 })),
  sfRow({ ประเภทรายการ: 'ตรวจความปลอดภัย', วันที่: at(9, 3), รายการ: 'ถังดับเพลิง', ผลตรวจ: 'ไม่ผ่าน' }), sfRow({ ประเภทรายการ: 'ตรวจความปลอดภัย', วันที่: at(9, 4), รายการ: 'ทางหนีไฟ', ผลตรวจ: 'ผ่าน' }),
  sfRow({ ประเภทรายการ: 'อบรม', รายการ: 'ขับรถยก', ผู้รับผิดชอบ: 'ซี', วันหมดอายุ: at(9, 30) }), sfRow({ ประเภทรายการ: 'อบรม', รายการ: 'ดับเพลิง', ผู้รับผิดชอบ: 'ดี', วันหมดอายุ: at(8, 1) }), sfRow({ ประเภทรายการ: 'อบรม', รายการ: 'ดับเพลิง', ผู้รับผิดชอบ: 'ดี', วันหมดอายุ: at(11, 1) })];

test('ความปลอดภัย: แยกชนิดแถว ระดับเหตุ งานแก้ไข อัตราต่อชั่วโมงทำงาน และใบที่ต่ออายุแล้ว', () => {
  const now = at(10, 10), m = tbl(SF, null, now); expect(m.tpl).toBe('safety');
  expect(m.rows.map((x) => [x.id, x.tier, x.acts.length, x.bare])).toEqual([['S1', 3, 1, false], ['S2', null, 0, true], ['S3', 0, 1, false]]);
  expect(m.xt.map((x) => x.kd)).toEqual(['act', 'act', 'hrs', 'hrs', 'hrs', 'chk', 'chk', 'exp', 'exp', 'exp']); expect(m.xt.filter((x) => x.kd === 'chk').map((x) => x.ok)).toEqual([false, true]);
  expect(M.safeActs(m.rows, m.xt).map((x) => [x.t, x.open])).toEqual([['ติดแผ่นกันลื่น', false], ['ทำทางระบายน้ำ', true], ['ถลอก', true]]); expect(M.safeLate(m.rows, m.xt, now).map((x) => x.t)).toEqual(['ทำทางระบายน้ำ']);
  /* 1 ครั้ง × 1,000,000 ÷ 60,000 ชั่วโมง = 16.67 · เหตุเดือน ต.ค. ไม่นับเพราะยังไม่มีชั่วโมงของเดือนนั้น */
  const r = M.safeRates(m.rows, m.xt, 1e6, now); expect([r.n, r.h, r.l, r.days, +r.lr.toFixed(2), +r.daysr.toFixed(2), r.p]).toEqual([3, 60000, 1, 4, 16.67, 66.67, null]); expect(+M.safeRates(m.rows, m.xt, 200000, now).lr.toFixed(2)).toBe(3.33);
  expect(M.safeExp(m.xt).map((x) => [x.t, +x.exp])).toEqual([['ขับรถยก', +at(9, 30)], ['ดับเพลิง', +at(11, 1)]]);
  expect(M.safeRates(m.rows, [], 1e6, now)).toBeNull();
});

test('แดชบอร์ดความปลอดภัย: หมวด รายละเอียด สลับฐาน และฉบับลูกค้าไม่มีชื่อผู้บาดเจ็บ', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'ความปลอดภัย', SF);
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t });
  await expect(T.locator('.tab')).toHaveText(['ภาพรวม', 'เหตุการณ์', 'การแก้ไข', 'สถิติ', 'ตรวจและอบรม']); await expect(kpi('เลยกำหนดแก้ไข')).toContainText('1'); await expect(kpi('ไม่มีเหตุหยุดงาน')).toContainText('97');
  await T.locator('[data-sec="in"]').click(); await expect(kpi('วันหยุดงานรวม')).toContainText('4'); await expect(kpi('เกิดซ้ำที่เดิม')).toContainText('1'); await expect(V).not.toContainText('พนักงานลับ');
  await V.locator('[data-row]').filter({ hasText: 'ลื่นล้ม' }).click(); const D = page.locator('#rvSide'); await expect(D).toContainText('พนักงานลับ'); await expect(D).toContainText('ติดแผ่นกันลื่น'); await page.keyboard.press('Escape');
  await T.locator('[data-sec="fx"]').click(); await expect(kpi('ยังไม่มีการแก้ไข')).toContainText('1'); await expect(kpi('เสร็จทันกำหนด')).toContainText('100');
  await T.locator('[data-sec="rt"]').click(); await expect(kpi('อัตราบาดเจ็บหยุดงาน')).toContainText('16.67'); await V.locator('[data-val="osha"]').click(); await expect(kpi('อัตราบาดเจ็บหยุดงาน')).toContainText('3.33');
  await T.locator('[data-sec="ck"]').click(); await expect(kpi('ไม่ผ่าน')).toContainText('1'); await V.locator('[data-sec="ex2"]').click(); await expect(kpi('หมดอายุแล้ว')).toContainText('1');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('ต้องแก้ 2 เรื่อง เลยกำหนด 1 เรื่อง'); await expect(C).toContainText('3.33'); await expect(C).toContainText('ลื่นล้ม'); await expect(C).not.toContainText('พนักงานลับ');
});

test('ความปลอดภัย: แจ้งเหตุ ปิดเรื่องพร้อมรูป ซ่อนชื่อผู้บาดเจ็บ และอัปเดตไฟล์แล้วไม่หาย', async ({ page }) => {
  const rows = SF.map((r) => r.slice()); rows[1][5] = 'นายพนักงานลับลื่นล้ม'; rows[3][5] = 'เกือบลื่น แจ้งโดย คุณสมหญิง';
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'ความปลอดภัย', rows);
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), D = page.locator('dialog.dialog-form[open]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), png = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
  await V.getByRole('button', { name: 'แจ้งเหตุ' }).click(); await D.locator('[data-ok]').click(); await expect(D.locator('.form-msg')).toContainText('เกิดอะไรขึ้น');
  await D.getByLabel('เกิดอะไรขึ้น').fill('กล่องหล่น'); await D.locator('[data-ok]').click(); await expect(D.locator('.form-msg')).toContainText('ระดับ'); await D.getByLabel('ระดับ').selectOption({ label: 'บาดเจ็บหยุดงาน' }); await D.getByLabel('ที่ไหน').fill('คลัง B');
  await D.locator('#rc-b').setInputFiles(png); await expect(D.locator('[data-ph="b"] img')).toBeVisible(); await D.locator('[data-ok]').click();
  await expect(kpi('เหตุการณ์').first()).toContainText('4'); await expect(kpi('ไม่มีเหตุหยุดงาน')).toContainText('0'); await T.locator('[data-sec="fx"]').click();
  await V.locator('[data-row]').filter({ hasText: 'กล่องหล่น' }).first().click(); const X = page.locator('#rvSide'); await expect(X.locator('.rc-ph img')).toHaveCount(1); await X.getByRole('button', { name: 'ปิดเรื่องนี้' }).click();
  await D.locator('#rc-a').setInputFiles(png); await expect(D.locator('[data-ph="a"] img')).toBeVisible(); await D.getByLabel('แก้อย่างไร').fill('ติดตาข่าย'); await D.locator('[data-ok]').click(); await expect(X.locator('.rc-ph img')).toHaveCount(2); await expect(X).toContainText('เสร็จแล้ว'); await page.keyboard.press('Escape');
  await expect(V.locator('.card').filter({ hasText: 'ที่ต้องแก้' })).not.toContainText('กล่องหล่น'); await expect(kpi('แก้เสร็จแล้ว')).toContainText('2');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C.locator('.rc-cover')).toBeVisible(); await expect(C).toContainText('ผู้บาดเจ็บลื่นล้ม'); await expect(C).not.toContainText('พนักงานลับ'); await expect(C).toContainText('ติดตาข่าย'); await expect(C.locator('.rc-job img')).toHaveCount(2);
  await expect(C.locator('.callout')).toContainText('คุณสมหญิง'); await C.locator('.callout [data-a="set"]').click(); await D.getByLabel('ชื่ออื่นที่ต้องซ่อน').fill('สมหญิง'); await D.locator('[data-ok]').click(); await expect(C).not.toContainText('สมหญิง'); await expect(C.locator('.callout')).not.toContainText('อาจยังมี');
  /* ไฟล์ใหม่ไม่มีเหตุที่แจ้งไว้: ยังอยู่พร้อมรูป · ไฟล์ใหม่มีแล้ว: ไม่ซ้ำและรูปตามไปด้วย */
  const update = async (extra) => {
    const buf = await page.evaluate(({ aoa }) => { const a = aoa.map((r) => r.map((v) => (v && v.$d ? new Date(v.$d) : v))), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a, { cellDates: true }), 'Sheet1'); return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }); }, { aoa: rows.concat(extra).map((r) => r.map((v) => (v instanceof Date ? { $d: +v } : v))) });
    await page.evaluate(() => { window.TanotDashboard.getState().fileName = 'เก่า.xlsx'; }); await page.setInputFiles('#updateInput', { name: 'ใหม่.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(buf, 'base64') });
    await page.getByRole('button', { name: 'อัปเดต', exact: true }).click(); await expect.poll(() => page.evaluate(() => window.TanotDashboard.getState().fileName)).toBe('ใหม่.xlsx');
    return page.evaluate(() => { const s = window.TanotDashboard.getState(), r = s.rows.filter((q) => q.__ev); return [s.rows.length, r.length, r.map((q) => !!q.__add), Object.keys(s.rv.client.ev).filter((k) => r.some((q) => k === 'ev|' + q.__ev)).length]; });
  };
  expect(await update([])).toEqual([SF.length, 1, [true], 1]);
  expect(await update([sfRow({ วันที่: at(10, 10), รายละเอียด: 'กล่องหล่น', ประเภทเหตุการณ์: 'บาดเจ็บหยุดงาน', สถานะ: 'เปิด' })])).toEqual([SF.length, 1, [false], 1]);
});

const HRH = ['ประเภทรายการ', 'รหัสพนักงาน', 'ชื่อพนักงาน', 'แผนก', 'ตำแหน่ง', 'วันที่เริ่มงาน', 'วันที่ลาออก', 'เหตุผลที่ลาออก', 'สถานะ', 'ประเภทการจ้าง', 'วันครบทดลองงาน', 'วันสิ้นสุดสัญญา', 'หลักสูตร', 'ประเภทการลา', 'วันที่เริ่มลา', 'วันที่สิ้นสุดลา', 'จำนวนวันลา', 'วันหมดอายุ', 'อัตราที่อนุมัติ', 'จำนวนผู้สมัคร', 'วันที่เปิดรับ', 'วันที่ต้องการ'];
const hrRow = (o) => HRH.map((h) => (o[h] === undefined ? null : o[h])), hrAt = (y, mo, d) => new Date(Date.UTC(y, mo - 1, d, 9));
const HR = (D) => [HRH,
  hrRow({ รหัสพนักงาน: 'E1', ชื่อพนักงาน: 'สมลับหนึ่ง', แผนก: 'ผลิต', ตำแหน่ง: 'ช่าง', วันที่เริ่มงาน: D(2024, 1, 5), สถานะ: 'ทำงานอยู่', ประเภทการจ้าง: 'ประจำ' }),
  hrRow({ รหัสพนักงาน: 'E2', ชื่อพนักงาน: 'สมลับสอง', แผนก: 'ผลิต', ตำแหน่ง: 'ช่าง', วันที่เริ่มงาน: D(2024, 3, 1), วันที่ลาออก: D(2026, 9, 30), เหตุผลที่ลาออก: 'ได้งานใหม่', สถานะ: 'ลาออก', วันสิ้นสุดสัญญา: D(2026, 10, 20) }),
  hrRow({ รหัสพนักงาน: 'E3', ชื่อพนักงาน: 'สมลับสาม', แผนก: 'ขาย', ตำแหน่ง: 'พนักงานขาย', วันที่เริ่มงาน: D(2026, 7, 1), สถานะ: 'ทดลองงาน', วันครบทดลองงาน: D(2026, 10, 28) }),
  hrRow({ รหัสพนักงาน: 'E4', ชื่อพนักงาน: 'สมลับสี่', แผนก: 'ขาย', ตำแหน่ง: 'พนักงานขาย', วันที่เริ่มงาน: D(2025, 1, 6), สถานะ: 'ทำงานอยู่', วันสิ้นสุดสัญญา: D(2026, 12, 31), วันครบทดลองงาน: D(2025, 5, 5) }),
  hrRow({ ประเภทรายการ: 'ใบลา', รหัสพนักงาน: 'E1', ประเภทการลา: 'ลาพักร้อน', วันที่เริ่มลา: D(2026, 10, 8), วันที่สิ้นสุดลา: D(2026, 10, 13), สถานะ: 'อนุมัติแล้ว' }),
  hrRow({ ประเภทรายการ: 'ใบลา', รหัสพนักงาน: 'E4', ประเภทการลา: 'ลากิจ', วันที่เริ่มลา: D(2026, 10, 20), จำนวนวันลา: 1, สถานะ: 'รออนุมัติ' }),
  hrRow({ ประเภทรายการ: 'ใบลา', รหัสพนักงาน: 'E4', ประเภทการลา: 'ลากิจ', วันที่เริ่มลา: D(2026, 10, 9), จำนวนวันลา: 2, สถานะ: 'ไม่อนุมัติ' }),
  hrRow({ ประเภทรายการ: 'อบรม', รหัสพนักงาน: 'E1', หลักสูตร: 'ดับเพลิง', สถานะ: 'ผ่าน', วันหมดอายุ: D(2026, 9, 1) }),
  hrRow({ ประเภทรายการ: 'อบรม', รหัสพนักงาน: 'E1', หลักสูตร: 'ดับเพลิง', สถานะ: 'ผ่าน', วันหมดอายุ: D(2026, 11, 1) }),
  hrRow({ ประเภทรายการ: 'อบรม', รหัสพนักงาน: 'E3', หลักสูตร: 'ดับเพลิง', สถานะ: 'ยังไม่ผ่าน' }),
  hrRow({ ประเภทรายการ: 'ใบอนุญาต', รหัสพนักงาน: 'E2', หลักสูตร: 'ขับรถยก', วันหมดอายุ: D(2026, 10, 1) }),
  hrRow({ ประเภทรายการ: 'อัตรากำลัง', แผนก: 'ผลิต', อัตราที่อนุมัติ: 3 }), hrRow({ ประเภทรายการ: 'อัตรากำลัง', แผนก: 'ขาย', อัตราที่อนุมัติ: 2 }),
  hrRow({ ประเภทรายการ: 'ตำแหน่งว่าง', ตำแหน่ง: 'ช่างไฟฟ้า', แผนก: 'ผลิต', วันที่เปิดรับ: D(2026, 9, 10), วันที่ต้องการ: D(2026, 10, 1), จำนวนผู้สมัคร: 0, สถานะ: 'เปิดรับ' })];

test('บุคคล: แยกชนิดแถว อัตราลาออก วันครบกำหนด อัตรากำลัง และวันลา', () => {
  const N = (y, mo, d) => new Date(y, mo - 1, d), now = N(2026, 10, 10), m = tbl(HR(N), null, now); expect(m.tpl).toBe('hr');
  expect(m.rows.map((x) => x.id)).toEqual(['E1', 'E2', 'E3', 'E4']); expect(m.kpis.map((k) => k.id)).toEqual(['head', 'hire', 'exit']); expect(M.value(m, m.kpis[0], m.rows, null)).toBe(3);
  /* ใบที่ไม่อนุมัติไม่นับ · ไม่กรอกจำนวนวัน: 8–13 ต.ค. เว้นเสาร์อาทิตย์ = 4 วัน */
  expect(m.xt.filter((x) => x.kd === 'lv').map((x) => [x.t, x.days, x.wait])).toEqual([['สมลับหนึ่ง', 4, false], ['สมลับสี่', 1, true]]);
  /* 10 ต.ค. 68 มี 3 คน (E1 E2 E4) คงที่ถึง มิ.ย. 9 จุด · E3 เข้า ก.ค. = 4 คน 3 จุด · E2 ออก ก.ย. เหลือ 3 → (27+12+3)/13 */
  const t = M.hrTurn(m.rows, now); expect([t.n, +t.avg.toFixed(3), +t.r.toFixed(2), t.early]).toEqual([1, 3.231, 30.95, 0]);
  expect(M.hrTurn(m.rows.filter((x) => !x.end), now)).toBeNull(); expect(M.hrTurn(m.rows.filter((x) => x.id === 'E3'), now)).toBeNull();
  /* คนที่ออกแล้ว ใบเก่าที่ต่ออายุแล้ว และทดลองงานที่ผ่านไปแล้วไม่ขึ้น */
  expect(M.hrDue(m.rows, m.xt, now).map((q) => [q.k, q.x.t, +q.d])).toEqual([['prob', 'สมลับสาม', +N(2026, 10, 28)], ['exp', 'สมลับหนึ่ง', +N(2026, 11, 1)], ['cend', 'สมลับสี่', +N(2026, 12, 31)]]);
  expect(M.hrGap(m.rows, m.xt, now).map((q) => [q.k, q.n, q.v, q.z])).toEqual([['ผลิต', 3, 1, -2], ['ขาย', 2, 2, 0]]);
  expect(['ผ่าน', 'Done', 'ไม่ผ่าน', 'ยังไม่อบรม', 'Not passed', 'Pending'].map(M.trained)).toEqual([true, true, false, false, false, false]);
});

test('แดชบอร์ดบุคคล: หมวด รายละเอียด และฉบับลูกค้าไม่มีชื่อพนักงานจนกว่าจะติ๊ก', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บุคคล', HR(hrAt));
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), D = page.locator('#rvSide'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t });
  await expect(T.locator('.tab')).toHaveText(['ภาพรวม', 'กำลังคน', 'วันลา', 'อบรม', 'ครบกำหนด']); await expect(kpi('พนักงาน')).toContainText('3'); await expect(kpi('อบรมครบ')).toHaveCount(0);
  const todo = V.locator('.card').filter({ hasText: 'ต้องทำก่อน' }); await expect(todo.locator('[data-row]')).toHaveCount(4); await expect(todo).toContainText('หาช่างไฟฟ้า');
  await T.locator('[data-sec="hmv"]').click(); await expect(kpi('อัตราลาออก')).toContainText('31'); await V.locator('[data-sec="hjb"]').click(); await expect(kpi('ขาดจากอัตรา')).toContainText('2'); await expect(kpi('ยังไม่มีผู้สมัคร')).toContainText('1');
  await T.locator('[data-sec="hlv"]').click(); await expect(kpi('ลาวันนี้')).toContainText('1'); await expect(kpi('รออนุมัติ')).toContainText('1');
  await V.locator('[data-row]').filter({ hasText: 'สมลับหนึ่ง' }).first().click(); await D.locator('[data-row]').filter({ hasText: 'สมลับหนึ่ง' }).click(); await expect(D).toContainText('อายุงาน'); await expect(D).toContainText('ลาพักร้อน'); await page.keyboard.press('Escape');
  await T.locator('[data-sec="htr"]').click(); await expect(kpi('อบรมครบ')).toContainText('67'); await T.locator('[data-sec="hdl"]').click(); await expect(kpi('เลยกำหนด')).toContainText('0'); await expect(kpi('ใน 30 วัน')).toContainText('2');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('อัตราที่อนุมัติเทียบคนจริง'); await expect(C).toContainText('ครบทดลองงาน'); await expect(C).not.toContainText('สมลับ'); await expect(C).not.toContainText('ได้งานใหม่');
  await page.evaluate(() => { document.querySelector('#rcView [data-a="set"]').click(); }); const F = page.locator('dialog.dialog-form[open]'); await F.getByLabel('แสดงชื่อพนักงาน').check(); await F.locator('[data-ok]').click(); await expect(C).toContainText('สมลับสาม');
});

test('บุคคล: วันหยุดบริษัท ผลที่กดในเว็บ และยึดไฟล์เมื่อไฟล์เปลี่ยน', () => {
  const N = (y, mo, d) => new Date(y, mo - 1, d), now = N(2026, 10, 10), FX = { '10-13': ['x', 'x'], '12-5': ['x', 'x'] }, LN = { '2026-3-3': ['x', 'x'] };
  const run = (W, H, T) => { const m = tbl(T || HR(N), null, now); M.hrWeb(m, W, M.hrOff(H, FX, LN)); return m; }, lv = (m) => m.xt.filter((x) => x.kd === 'lv').map((x) => [x.days, x.wait, !!x.no]), due = (m) => M.hrDue(m.rows, m.xt, now).map((q) => [q.k, M.isoDay(q.d)]);
  /* 8–13 ต.ค. เว้นเสาร์อาทิตย์และ 13 ต.ค. = 3 วัน · จำนวนวันที่กรอกมาไม่ถูกแก้ */
  expect(lv(run())).toEqual([[3, false, false], [1, true, false]]); expect(lv(run({}, { no: { '10-13': 1 } }))[0][0]).toBe(4); expect(lv(run({}, { sat: 1, add: { '2026-10-9': 'x', '2026-10-12': 'x' } }))[0][0]).toBe(3);
  /* 5 ธ.ค. 69 เป็นวันเสาร์: ชดเชยจันทร์ 7 · ทำงานวันเสาร์หรือบริษัทไม่หยุดวันนั้น = ไม่มีชดเชย */
  const off = (H, d) => M.hrOff(H, FX, LN)(d); expect([off({}, N(2026, 12, 7)), off({ sat: 1 }, N(2026, 12, 7)), off({ no: { '12-5': 1 } }, N(2026, 12, 7)), off({}, N(2026, 3, 3)), off({ no: { '2026-3-3': 1 } }, N(2026, 3, 3))]).toEqual([true, false, false, true, false]);
  const b = run(), E = (id) => b.rows.find((x) => x.id === id), w = b.xt.find((x) => x.wait), c = b.xt.find((x) => x.exp && x.of && x.of.id === 'E1' && x.exp > now), k = (x, t) => M.hrKey(x, t);
  expect(lv(run({ lv: { [k(w, 'lv')]: { s: 'ok' } } }))[1]).toEqual([1, false, false]); expect(lv(run({ lv: { [k(w, 'lv')]: { s: 'no' } } }))[1]).toEqual([1, false, true]);
  const W = { due: { [k(E('E3'), 'prob')]: [{ d: '2026-10-10', r: 'pass', fr: '2026-10-28' }], [k(E('E4'), 'cend')]: [{ d: '2026-10-10', r: 'ext', nx: '2027-12-31', fr: '2026-12-31' }], [k(c, 'exp')]: [{ d: '2026-10-10', r: 'no', fr: '2026-11-01' }] } };
  expect(due(run())).toEqual([['prob', '2026-10-28'], ['exp', '2026-11-01'], ['cend', '2026-12-31']]); expect(due(run(W))).toEqual([['cend', '2027-12-31']]);
  /* ไฟล์ใหม่เลื่อนวันครบทดลองงานเอง: ผลเดิมไม่ทับไฟล์ แต่ประวัติยังอยู่ */
  const T2 = HR(N); T2[3][HRH.indexOf('วันครบทดลองงาน')] = N(2026, 11, 30); const m2 = run(W, {}, T2); expect(due(m2)).toContainEqual(['prob', '2026-11-30']); expect(m2.rows.find((x) => x.id === 'E3').hist).toHaveLength(1);
  const m3 = run({ due: { [k(E('E3'), 'prob')]: [{ d: '2026-10-10', r: 'no', nx: '2026-10-09', fr: '2026-10-28' }] } }); expect(M.value(m3, m3.kpis[0], m3.rows, null)).toBe(2); expect(due(m3).map((q) => q[0])).not.toContain('prob');
});

test('แดชบอร์ดบุคคล: อนุมัติใบลา บันทึกผลครบกำหนด วันหยุดบริษัท และข้อมูลส่วนตัวปิดไว้', async ({ page }) => {
  const rows = HR(hrAt).map((r, i) => r.concat(i ? (i === 3 ? [45678, '1-1111-<b>'] : [null, null]) : ['เงินเดือน', 'เลขบัตรประชาชน']));
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บุคคล', rows);
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), D = page.locator('#rvSide'), F = page.locator('dialog.dialog-form[open]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), btn = (o, n) => o.getByRole('button', { name: n, exact: true });
  await T.locator('[data-sec="hlv"]').click(); await expect(V.locator('[data-row]').filter({ hasText: 'ลาพักร้อน' }).first()).toBeVisible(); await expect(kpi('ลาไปแล้ว')).toContainText('3');
  await btn(V, 'วันหยุดบริษัท').click(); await F.locator('summary').click(); await F.locator('[data-hk="10-13"]').uncheck(); await expect(F.locator('[data-hc]')).toContainText(/หยุด (\d+) จาก/); await F.getByLabel('วันที่').fill('2026-10-12'); await F.getByLabel('ชื่อวันหยุด').fill('วันก่อตั้ง'); await btn(F, 'เพิ่มวันหยุด').click(); await expect(F.locator('.file-row')).toContainText('วันก่อตั้ง'); await btn(F, 'บันทึก').click();
  expect(await page.evaluate(() => window.TanotDashboard.getState().rv.hd)).toEqual({ no: { '10-13': 1 }, add: { '2026-10-12': 'วันก่อตั้ง' }, sat: 0 });
  const wait = V.locator('.rv-la'); await expect(wait).toHaveCount(1); await wait.locator('[data-row]').click(); await btn(D, 'ไม่อนุมัติ').click(); await F.getByLabel('เหตุผล').fill('คนไม่พอ'); await btn(F, 'บันทึก').click(); await expect(D).toContainText('คนไม่พอ'); await expect(kpi('รออนุมัติ')).toContainText('0');
  await btn(D, 'กลับเป็นรออนุมัติ').click(); await page.keyboard.press('Escape'); await V.getByRole('button', { name: 'อนุมัติใบลาของ สมลับสี่' }).click(); await expect(kpi('รออนุมัติ')).toContainText('0');
  await V.locator('.rv-more summary').click(); await V.locator('.rv-more [data-row]').filter({ hasText: 'สมลับสี่' }).click(); await btn(D, 'กลับเป็นรออนุมัติ').click(); await btn(D, 'อนุมัติ').click(); await expect(D).toContainText('อนุมัติแล้ว'); await page.keyboard.press('Escape'); await expect(kpi('รออนุมัติ')).toContainText('0');
  await T.locator('[data-sec="hdl"]').click(); await V.locator('[data-row]').filter({ hasText: 'ครบทดลองงาน' }).click();
  await expect(D).not.toContainText('45,678'); await expect(D).not.toContainText('1-1111'); await D.locator('.rv-raw summary').click(); await D.getByRole('button', { name: 'แสดงเลขบัตรประชาชน' }).click(); await expect(D).toContainText('1-1111-<b>'); await expect(D).not.toContainText('45,678');
  await btn(D, 'ผลทดลองงาน').click(); await F.getByLabel('ผล', { exact: true }).selectOption('ext'); await btn(F, 'บันทึก').click(); await expect(F.locator('.form-msg')).toContainText('ใส่วันครบกำหนดใหม่'); await F.getByLabel('ครบกำหนดใหม่').fill('2026-10-01'); await btn(F, 'บันทึก').click(); await expect(F.locator('.form-msg')).toContainText('ต้องอยู่หลัง');
  await F.getByLabel('ครบกำหนดใหม่').fill('2026-12-15'); await btn(F, 'บันทึก').click(); await expect(D).toContainText('ขยายเวลาทดลองงาน'); await btn(D, 'ผลทดลองงาน').click(); await F.getByLabel('ผล', { exact: true }).selectOption('pass'); await expect(F.locator('[data-nx]')).toBeHidden(); await btn(F, 'บันทึก').click(); await expect(D).toContainText('ผ่านทดลองงาน'); await page.keyboard.press('Escape');
  await expect(V).not.toContainText('ครบทดลองงาน');
  /* อัปเดตด้วยไฟล์เดิม: ผลที่กดไว้ยังอยู่ */
  const buf = await page.evaluate((a) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a, { cellDates: true }), 'Sheet1'); return XLSX.write(wb, { type: 'base64', bookType: 'xlsx', cellDates: true }); }, rows);
  await page.evaluate(() => { window.TanotDashboard.getState().fileName = 'เก่า.xlsx'; }); await page.setInputFiles('#updateInput', { name: 'ใหม่.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(buf, 'base64') }); await btn(page, 'อัปเดต').click(); await expect.poll(() => page.evaluate(() => window.TanotDashboard.getState().fileName)).toBe('ใหม่.xlsx');
  await expect(V).not.toContainText('ครบทดลองงาน'); await T.locator('[data-sec="hlv"]').click(); await expect(kpi('รออนุมัติ')).toContainText('0');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('วันลาตามประเภท'); for (const t of ['สมลับ', '45,678', '1-1111', 'คนไม่พอ']) await expect(C).not.toContainText(t);
});

test('แดชบอร์ดบุคคล: ต้องทำก่อนขึ้นก่อน เข้าใหม่ 12 เดือน ค้นหาพนักงาน และฉบับผู้บริหาร', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บุคคล', HR(hrAt));
  const V = page.locator('#rdView'), D = page.locator('#rvSide'), F = page.locator('dialog.dialog-form[open]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), tab = page.locator('#viewTabs [data-view="client"]');
  await expect(V.locator('.rv-grid .card').first()).toContainText('ต้องทำก่อน'); await expect(tab).toHaveText('ฉบับผู้บริหาร');
  /* 12 เดือนถึง ต.ค. 69: เข้า E3 คนเดียว · "ทั้งหมด" ก็ต้องไม่กลายเป็น 4 คน */
  await expect(kpi('เข้าใหม่')).toContainText('1'); await page.evaluate(() => { window.TanotDashboard.getState().rv.per = 'all'; }); await kpi('ลาออก').click(); await expect(kpi('เข้าใหม่ 12 เดือน')).toContainText('1'); await expect(kpi('พนักงาน')).toContainText('3');
  await page.getByRole('button', { name: 'ค้นหาพนักงาน' }).click(); const q = F.getByRole('searchbox'); await expect(F.locator('[data-row]')).toHaveCount(4); await q.fill('e4'); await expect(F.locator('[data-row]')).toHaveCount(1); await q.fill('ช่าง ผลิต'); await expect(F.locator('[data-row]')).toHaveCount(2); await expect(F.locator('[data-row]').last()).toContainText('ออกแล้ว'); await q.fill('ไม่มีคนนี้'); await expect(F).toContainText('ไม่พบพนักงาน');
  await q.fill('สมลับสาม'); await F.locator('[data-row]').click(); await expect(F).toHaveCount(0); await expect(D.locator('.rv-kv').first()).toContainText('อายุงาน'); await expect(D.locator('.rv-raw')).not.toHaveAttribute('open', ''); await page.keyboard.press('Escape');
  await tab.click(); const C = page.locator('#rcView'); await expect(C).toContainText('มากที่สุดคือผลิต 2 คน'); await expect(C).not.toContainText('ลูกค้า'); await expect(C.getByRole('button', { name: 'ยอดเรียกเก็บงวดนี้' })).toHaveCount(0); await expect(C.locator('[data-c="trend"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await openSheet(page, 'ซ่อม', MNT); await page.click('#viewTabs [data-view="dashboard"]'); await expect(tab).toHaveText('ฉบับลูกค้า');
});

test('แดชบอร์ดบุคคล: เพิ่มใบลาแล้วไม่หายหลังอัปเดตไฟล์ ปฏิทินวันลา ตารางทักษะ และไฟล์ตัวอย่าง', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บุคคล', HR(hrAt));
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), F = page.locator('dialog.dialog-form[open]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), ok = F.locator('[data-ok]'), msg = F.locator('.form-msg'), dayB = (d) => V.locator('.rv-mo [data-val="' + d + '"]');
  await T.locator('[data-sec="hlv"]').click(); await V.getByRole('button', { name: 'เพิ่มใบลา' }).click(); await ok.click(); await expect(msg).toContainText('เลือกพนักงาน');
  await expect(F.getByLabel('พนักงาน').locator('option')).toHaveCount(4); await F.getByLabel('พนักงาน').selectOption({ label: 'สมลับหนึ่ง · ผลิต' }); await F.getByLabel('วันที่เริ่มลา').fill('2026-10-12'); await expect(F.getByLabel('วันสุดท้ายที่ลา')).toHaveValue('2026-10-12'); await ok.click(); await expect(msg).toContainText('มีใบลาช่วงนี้อยู่แล้ว');
  await F.getByLabel('วันที่เริ่มลา').fill('2026-10-17'); await F.getByLabel('วันสุดท้ายที่ลา').fill('2026-10-18'); await ok.click(); await expect(msg).toContainText('วันหยุดทั้งหมด');
  await F.getByLabel('ประเภทการลา').selectOption('ลากิจ'); await F.getByLabel('วันที่เริ่มลา').fill('2026-10-20'); await F.getByLabel('วันสุดท้ายที่ลา').fill('2026-10-21'); await ok.click(); await expect(F).toHaveCount(0); await expect(kpi('รออนุมัติ')).toContainText('2');
  /* 20 ต.ค.: ใบเดิมของ E4 + ใบใหม่ของ E1 · เสาร์ไม่นับ */
  await expect(dayB('2026-10-20')).toHaveText('202'); await expect(dayB('2026-10-21')).toHaveText('211'); await expect(dayB('2026-10-10')).toHaveText('10'); await expect(dayB('2026-10-20')).toHaveAttribute('aria-pressed', 'true'); await expect(V.locator('.rv-lx [data-row]')).toHaveCount(2);
  await dayB('2026-10-21').click(); await expect(V.locator('.rv-lx [data-row]')).toHaveCount(1); await V.getByRole('button', { name: 'เดือนถัดไป' }).click(); await expect(V.locator('.rv-pmn b')).toContainText('พฤศจิกายน');
  await V.getByRole('button', { name: 'อนุมัติใบลาของ สมลับหนึ่ง' }).first().click(); await expect(kpi('รออนุมัติ')).toContainText('1');
  const update = async (extra) => {
    const buf = await page.evaluate(({ aoa }) => { const a = aoa.map((r) => r.map((v) => (v && v.$d ? new Date(v.$d) : v))), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a, { cellDates: true }), 'Sheet1'); return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }); }, { aoa: HR(hrAt).concat(extra).map((r) => r.map((v) => (v instanceof Date ? { $d: +v } : v))) });
    await page.evaluate(() => { window.TanotDashboard.getState().fileName = 'เก่า.xlsx'; }); await page.setInputFiles('#updateInput', { name: 'ใหม่.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(buf, 'base64') });
    await page.getByRole('button', { name: 'อัปเดต', exact: true }).click(); await expect.poll(() => page.evaluate(() => window.TanotDashboard.getState().fileName)).toBe('ใหม่.xlsx');
    return page.evaluate(() => { const s = window.TanotDashboard.getState(); return [s.rows.length, s.rows.filter((q) => q.__add).length]; });
  };
  const n = HR(hrAt).length; expect(await update([])).toEqual([n, 1]); await expect(kpi('รออนุมัติ')).toContainText('1');
  expect(await update([hrRow({ ประเภทรายการ: 'ใบลา', รหัสพนักงาน: 'E1', ประเภทการลา: 'ลากิจ', วันที่เริ่มลา: hrAt(2026, 10, 20), วันที่สิ้นสุดลา: hrAt(2026, 10, 21), สถานะ: 'รออนุมัติ' })])).toEqual([n, 0]);
  /* E1 ดับเพลิง 2 ใบ: หมด 1 ก.ย. และ 1 พ.ย. ใช้ใบหลัง */
  await T.locator('[data-sec="htr"]').click(); await expect(V.locator('.rv-sk tbody tr').filter({ hasText: 'สมลับหนึ่ง' }).getByRole('img')).toHaveAccessibleName(/ถึง 1 พ\.ย\./);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  /* ไฟล์ตัวอย่างเปิดกลับแล้วขึ้นครบ 5 หมวด วันที่ไม่เลื่อน ทั้งไทยและอังกฤษ */
  for (const en of [false, true]) {
    await openSheet(page, 'ตัวอย่าง', (await page.evaluate((e) => window.ReportHr.sample(e).map((r) => r.map((v) => (v instanceof Date ? { $d: +v } : v))), en)).map((r) => r.map((v) => (v && v.$d ? new Date(v.$d) : v)))); await page.click('#viewTabs [data-view="dashboard"]');
    await expect(T.locator('button')).toHaveCount(5); await expect(kpi('พนักงาน').first()).toContainText('4');
  }
  await page.goto('/report-dashboard.html'); await page.locator('#templateDlTitle').click(); const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.template-dl-btn').filter({ hasText: 'บุคคล' }).click()]);
  const back = await page.evaluate((b) => { const ws = XLSX.read(b, { type: 'base64' }).Sheets['บุคคล']; return [ws.A1.v, ws.U12.w]; }, require('fs').readFileSync(await dl.path()).toString('base64')); expect(back[0]).toBe('ประเภทรายการ'); expect(back[1]).toBe('20/09/2026');
});

test('แดชบอร์ดบุคคล: ตั้งเป้า สิทธิวันลา และรายการงานรับคนใหม่กับคนออก', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'บุคคล', HR(hrAt));
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), D = page.locator('#rvSide'), F = page.locator('dialog.dialog-form[open]'), ok = F.locator('[data-ok]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), rv = () => page.evaluate(() => { const r = window.TanotDashboard.getState().rv; return { le: r.le, hc: r.hc, tg: (r.client || {}).tg }; });
  await T.locator('[data-sec="hmv"],[data-sec="staff"]').click(); await V.getByRole('button', { name: 'ตั้งเป้า' }).click(); await F.getByLabel(/อัตราลาออก/).fill('120'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('0 ถึง 100');
  await F.getByLabel(/อัตราลาออก/).fill('10'); await F.getByLabel(/อบรมครบ/).fill('95'); await ok.click(); await expect(kpi('อัตราลาออก')).toContainText('เป้าไม่เกิน 10%'); expect((await rv()).tg).toEqual({ turn: 10, train: 95 });
  /* E2 ออก 30 ก.ย. อยู่ในช่วง 60 วัน · E3 เข้า 1 ก.ค. เกินแล้ว */
  const ck = V.locator('.card').filter({ hasText: 'รับคนใหม่และคนออก' }); await expect(ck.locator('[data-row]')).toHaveCount(1); await ck.locator('[data-row]').click(); await D.getByLabel('คืนอุปกรณ์').check(); await page.keyboard.press('Escape'); await expect(ck).toContainText('ทำแล้ว 1 จาก 5');
  expect((await rv()).hc.dn).toEqual({ 'ck|E2|out': { คืนอุปกรณ์: '2026-10-10' } });
  await ck.getByRole('button', { name: 'แก้รายการ' }).click(); await F.getByLabel('คนออก').fill('คืนอุปกรณ์\nคืนกุญแจ'); await ok.click(); await expect(ck).toContainText('ทำแล้ว 1 จาก 2'); await ck.locator('[data-row]').click(); await D.getByLabel('คืนกุญแจ').check(); await page.keyboard.press('Escape'); await expect(ck).toHaveCount(0);
  /* E4 ลากิจ: ใบ 20 ต.ค. รออนุมัติ 1 วัน สิทธิ 0 วัน = เกิน 1 · ใบที่ไม่อนุมัติไม่นับ · E1 พักร้อน 8–13 ต.ค. หักเสาร์อาทิตย์และ 13 ต.ค. = 3 */
  await T.locator('[data-sec="hlv"]').click(); await V.locator('.rv-more summary').click(); await expect(V.locator('.rv-more')).toContainText('ยังไม่ได้ตั้งสิทธิวันลา'); await V.getByRole('button', { name: 'ตั้งสิทธิ' }).click(); await F.getByLabel(/ลากิจ/).fill('0'); await F.getByLabel(/ลาพักร้อน/).fill('6'); await ok.click();
  await expect(V.locator('.rv-la')).toContainText('เกินสิทธิ 1 วัน'); const row = V.locator('.rv-sk tbody tr').filter({ hasText: 'สมลับหนึ่ง' }); await expect(row.locator('td span[title*="ใช้ 3 จาก 6"]')).toHaveText('3');
  await V.getByRole('button', { name: 'อนุมัติใบลาของ สมลับสี่' }).click(); await expect(V.locator('.rv-sk tbody tr').filter({ hasText: 'สมลับสี่' }).locator('.er')).toHaveText('-1'); await row.locator('[data-row]').click(); await expect(D.locator('.rv-kv').first()).toContainText('3 จาก 6 วัน'); await page.keyboard.press('Escape');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C.locator('.rc-res')).toContainText('≤ 10 %'); await expect(C.locator('.rc-res')).toContainText('≥ 95 %'); await expect(C).not.toContainText('สมลับ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

const ITH = ['เลขที่แจ้ง', 'หัวข้อ', 'ระบบ', 'ประเภทปัญหา', 'ความสำคัญ', 'สถานะ', 'วันที่แจ้ง', 'วันที่ปิด', 'ผู้รับผิดชอบ'];
/* ตอนนี้ = 10 ต.ค. 2026 10:00 · T4 เกินเวลา 1 ชม. (สูง 8 ชม.) · T5 ด่วนมากเหลือ 1 ชม. ไม่มีคนรับ · T6 ต่ำยังไม่เร่ง */
const IT = (d) => [ITH, ['T1', 'เน็ตหลุดชั้น 1', 'อินเทอร์เน็ต', 'เชื่อมต่อไม่ได้', 'สูง', 'ปิดแล้ว', d(9, 20, 9), d(9, 20, 12), 'ลับเอ'], ['T2', 'เน็ตหลุดชั้น 2', 'อินเทอร์เน็ต', 'เชื่อมต่อไม่ได้', 'สูง', 'ปิดแล้ว', d(9, 25, 9), d(9, 25, 19), 'ลับเอ'], ['T3', 'พิมพ์ไม่ออก', 'เครื่องพิมพ์', 'พิมพ์ไม่ออก', 'ต่ำ', 'ปิดแล้ว', d(8, 3, 14), d(8, 4, 14), 'ลับบี'],
  ['T4', 'เน็ตหลุดคลัง', 'อินเทอร์เน็ต', 'เชื่อมต่อไม่ได้', 'สูง', 'เปิด', d(10, 10, 1), null, 'ลับบี'], ['T5', 'บัญชีเข้าไม่ได้', 'ระบบบัญชี', 'เข้าใช้ไม่ได้', 'ด่วนมาก', 'เปิด', d(10, 10, 7), null, null], ['T6', 'หมึกจาง', 'เครื่องพิมพ์', 'หมึกจาง', 'ต่ำ', 'เปิด', d(10, 9, 9), null, 'ลับเอ']];
const itAt = (m, d, h) => new Date(2026, m - 1, d, h);

test('งานไอที: ลำดับความเร่ง รับและปิดงานในเว็บ และยึดไฟล์เมื่อไฟล์เปลี่ยน', () => {
  expect(['P1', 'ด่วนมาก', 'High', 'ด่วน', 'P3', 'ปกติ', 'Low', 'ไม่ด่วน', ''].map(M.itRank)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
  const now = itAt(10, 10, 10), mk = (r) => tbl(r, null, now), by = (m, id) => m.rows.find((x) => x.id === id); let m = mk(IT(itAt)); expect(m.tpl).toBe('itops'); expect(m.kpis.map((k) => [k.id, M.value(m, k, m.rows, null)])).toEqual([['open', 3], ['jobs', 6], ['crit', 1], ['done', 3]]);
  const W = { T4: { w: 'ซี', f: 'ลับบี', c: itAt(10, 10, 9).toISOString() }, T5: { w: 'ดี', f: '' }, T1: { c: itAt(10, 10, 9).toISOString() } }; M.itWeb(m, W);
  expect([by(m, 'T4').open, by(m, 'T4').fix, by(m, 'T4').who, by(m, 'T5').who, by(m, 'T5').open]).toEqual([false, 8, 'ซี', 'ดี', true]); expect(by(m, 'T1').fix).toBe(3); // ไฟล์ปิดแล้ว ยึดเวลาในไฟล์
  const r = IT(itAt); r[4][8] = 'อี'; m = mk(r); M.itWeb(m, W); expect(by(m, 'T4').who).toBe('อี');
  /* เวลาปิดก่อนเวลาที่แจ้ง = ไม่ใช้ · ไม่มีเลขที่แจ้ง ผูกด้วยหัวข้อและเวลา ไม่ใช่เลขแถว */
  m = mk(IT(itAt)); M.itWeb(m, { T4: { c: itAt(10, 9, 1).toISOString() } }); expect(by(m, 'T4').open).toBe(true);
  const q = IT(itAt).map((x, i) => (i ? [null].concat(x.slice(1)) : x)), k = M.itKey(mk(q).rows[3]); q.splice(1, 1); expect(M.itKey(mk(q).rows[2])).toBe(k);
});

test('แดชบอร์ดงานไอที: ตั้งเวลาแก้ แจ้ง รับ ปิดงาน ไม่หายหลังอัปเดตไฟล์ และฉบับผู้บริหารไม่มีชื่อ', async ({ page }) => {
  const u = (m, d, h) => new Date(Date.UTC(2026, m - 1, d, h)), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: u(10, 10, 3) }); await openSheet(page, 'งานไอที', IT(u));
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), D = page.locator('#rvSide'), F = page.locator('dialog.dialog-form[open]'), ok = F.locator('[data-ok]'), kpi = (t) => V.locator('.rv-kpi').filter({ hasText: t }), card = (t) => V.locator('.card').filter({ has: page.locator('h2,h3', { hasText: t }) }), iw = () => page.evaluate(() => window.TanotDashboard.getState().rv.iw);
  await expect(T.locator('[data-sec]')).toHaveText(['ภาพรวม', 'งานค้าง', 'เวลาแก้', 'ระบบที่มีปัญหา']); await expect(V.locator('.rv-li').first()).toContainText('บัญชีเข้าไม่ได้'); await expect(V).not.toContainText('เกิน 1 ชม.'); // ยังไม่ตั้งเวลา ไม่ตัดสินว่าเกิน
  await T.locator('[data-sec="ft"]').click(); await expect(kpi('แก้ทันเวลา')).toHaveCount(0); await V.getByRole('button', { name: 'ตั้งเวลา' }).click(); await F.getByLabel('ด่วนมาก').fill('-1'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('มากกว่า 0');
  await F.getByLabel('ด่วนมาก').fill('4'); await F.getByLabel('สูง').fill('8'); await F.getByLabel('ต่ำ').fill('72'); await F.getByLabel(/เป้าแก้ทันเวลา/).fill('90'); await ok.click();
  await expect(kpi('แก้ทันเวลา')).toContainText('67'); await expect(kpi('แก้ทันเวลา')).toContainText('เป้า 90%'); await expect(V.locator('.ri-t tbody tr').nth(1)).toContainText('1 จาก 2');
  await T.locator('[data-sec="tk"]').click(); await expect(kpi('เกินเวลาแล้ว')).toContainText('1'); const row = (t) => V.locator('.rv-li').filter({ hasText: t }); await expect(V.locator('.rv-li').first()).toContainText('เน็ตหลุดคลัง'); await expect(row('เน็ตหลุดคลัง')).toContainText('เกิน 1 ชม.'); await expect(row('บัญชีเข้าไม่ได้')).toContainText('ยังไม่มีคนรับ');
  /* เตือน: T5 ครบ 11:00 เหลือจุด 90% (10:36) · T6 ครบ 12 ต.ค. 09:00 จุด 75% และ 90% · T4 เกินแล้วไม่เตือน */
  await page.evaluate(() => { window.__p = []; window.TanotPush = { enabled: () => true, setReminders: (k, i) => { window.__p.push([k, i]); return Promise.resolve(); } }; window.TanotDashboard.rerender && window.TanotDashboard.rerender(); });
  await T.locator('[data-sec="ov"]').click(); await T.locator('[data-sec="tk"]').click(); await V.locator('[data-a="bell"]').click(); const al = () => page.evaluate(() => { const r = window.__p[window.__p.length - 1]; return [r[0], r[1].map((i) => i.id)]; });
  expect(await al()).toEqual(['report-it', ['T5|2', 'T6|1', 'T6|2']]); await V.locator('[data-a="bell"]').click(); expect(await al()).toEqual(['report-it', []]);
  await T.locator('[data-sec="sy"]').click(); await expect(kpi('เสียซ้ำใน 30 วัน')).toContainText('1'); await V.locator('[data-a="itrep"]').click(); await expect(F.locator('[data-row]')).toHaveCount(3); await page.keyboard.press('Escape');
  /* แจ้งใหม่ รับงาน ปิดงาน เปิดใหม่ */
  await T.locator('[data-sec="tk"]').click(); await V.getByRole('button', { name: 'แจ้งปัญหา' }).click(); await F.getByLabel('เรื่องอะไร').fill('จอดับ'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('เลือกความสำคัญ'); await F.getByLabel('ความสำคัญ').selectOption('สูง'); await ok.click(); await expect(row('จอดับ')).toContainText('เหลือ 8 ชม.');
  await row('บัญชีเข้าไม่ได้').click(); await D.getByRole('button', { name: 'รับงาน' }).click(); await F.getByLabel('ผู้รับผิดชอบ').fill('ลับซี'); await ok.click(); await expect(D).toContainText('ลับซี');
  await D.getByRole('button', { name: 'ปิดงาน' }).click(); await F.getByLabel('แก้อย่างไร').fill('รีเซ็ตรหัส'); await ok.click(); await expect(D.getByRole('button', { name: 'เปิดงานใหม่' })).toBeVisible(); await expect(D).toContainText('รีเซ็ตรหัส'); await page.keyboard.press('Escape'); await expect(row('บัญชีเข้าไม่ได้')).toHaveCount(0);
  await row('จอดับ').click(); await D.getByRole('button', { name: 'ปิดงาน' }).click(); await ok.click(); await D.getByRole('button', { name: 'เปิดงานใหม่' }).click(); await expect(D.getByRole('button', { name: 'ปิดงาน' })).toBeVisible(); await page.keyboard.press('Escape'); expect(Object.keys(await iw())).toEqual(['T5']);
  await page.evaluate(() => { window.TanotDashboard.getState().fileName = 'เก่า.xlsx'; }); await page.setInputFiles('#updateInput', xl('ใหม่.xlsx', IT(u))); await page.getByRole('button', { name: 'อัปเดต', exact: true }).click(); await expect.poll(() => page.evaluate(() => window.TanotDashboard.getState().fileName)).toBe('ใหม่.xlsx'); await T.locator('[data-sec="tk"]').click(); await expect(row('จอดับ')).toHaveCount(1); await expect(row('บัญชีเข้าไม่ได้')).toHaveCount(0); await expect(row('เน็ตหลุดคลัง')).toHaveCount(1);
  await expect(page.locator('#viewTabs [data-view="client"]')).toHaveText('ฉบับผู้บริหาร'); await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('เรื่องที่ต้องเร่ง'); await expect(C).toContainText('แจ้งเข้ามา 7 เรื่อง'); await expect(C).not.toContainText('ลับ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const en of [false, true]) {
    await openSheet(page, 'ตัวอย่าง', (await page.evaluate((e) => window.ReportIt.sample(e).map((r) => r.map((v) => (v instanceof Date ? { $d: +v } : v))), en)).map((r) => r.map((v) => (v && v.$d ? new Date(v.$d) : v)))); await page.click('#viewTabs [data-view="dashboard"]');
    await expect(T.locator('button')).toHaveCount(4); await expect(kpi('ยังไม่ปิด').first()).toContainText('2'); await T.locator('[data-sec="sy"]').click(); await expect(V.locator('[data-a="itrep"]')).toHaveCount(1); await expect(V.locator('.ri-hm')).toHaveCount(1); await T.locator('[data-sec="ov"]').click();
  }
  await page.goto('/report-dashboard.html'); await page.locator('#templateDlTitle').click(); const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.template-dl-btn').filter({ hasText: 'IT' }).click()]);
  expect(await page.evaluate((b) => { const s = XLSX.read(b, { type: 'base64' }).Sheets['งานไอที']; return [s.A1.v, s.F2.w]; }, require('fs').readFileSync(await dl.path()).toString('base64'))).toEqual(['เลขที่แจ้ง', '16/09/2026 09:00']); expect(errs).toEqual([]);
});

const KPH = ['ตัวชี้วัด', 'หมวด', 'เดือน', 'เป้าหมาย', 'ผลจริง', 'หน่วย', 'น้ำหนัก', 'ทิศทาง', 'ความถี่', 'ผู้รับผิดชอบ', 'วิธีคิดผลทั้งปี'];
/* ตอนนี้ = 10 ต.ค. 2026 · ส.ค.–ก.ย. · ขาย 40% ส.ค. 110 ก.ย. 80 · ร้องเรียน 40% (น้อยยิ่งดี) 8→16 · งบ 10% รายไตรมาส มีผล ก.ย. */
const KP = (mo) => [KPH, ['ขาย', 'การเงิน', mo(8), 100, 110, 'บาท', 40, 'มาก', 'รายเดือน', 'ลับเอ', 'บวก'], ['ขาย', 'การเงิน', mo(9), 100, 80, 'บาท', 40, 'มาก', 'รายเดือน', 'ลับเอ', 'บวก'], ['ร้องเรียน', 'ลูกค้า', mo(8), 8, 8, 'เรื่อง', 40, 'น้อยยิ่งดี', 'รายเดือน', 'ลับบี', null], ['ร้องเรียน', 'ลูกค้า', mo(9), 8, 16, 'เรื่อง', 40, 'น้อยยิ่งดี', 'รายเดือน', 'ลับบี', null], ['งบ', 'การเงิน', mo(9), 50, 50, '%', 10, 'มาก', 'รายไตรมาส', 'ลับเอ', 'เฉลี่ย']];
const thMo = (k) => ({ 8: 'ส.ค. 69', 9: 'ก.ย. 69', 10: 'ต.ค. 69' }[k]);

test('ตัวชี้วัด: อ่านเดือน นับเฉพาะเดือนล่าสุด ผลทั้งปี และผลในไฟล์ชนะผลที่ใส่ในเว็บ', () => {
  const now = new Date(2026, 9, 10), mm = (v, y) => { const k = M.kpMonth(v, y || '', now); return k == null ? null : [Math.floor(k / 12), (k % 12) + 1].join('-'); };
  expect(['พ.ย. 69', 'พฤศจิกายน 2569', '2026-11', '11/2569', 'Nov 26', 'กย 69', 'ก.พ.69', 'มิ.ย. 2569', 'ไตรมาส 3 2569', 'Q1 2026', 'พ.ย.', 'ก.ย.', 'รวม'].map((v) => mm(v))).toEqual(['2026-11', '2026-11', '2026-11', '2026-11', '2026-11', '2026-9', '2026-2', '2026-6', '2026-9', '2026-3', '2025-11', '2026-9', null]);
  expect([mm('ต.ค.', '2569'), mm(3, '2026'), mm(new Date(2026, 1, 5)), mm(M.snap(new Date(2026, 7, 31, 23, 59, 56)))]).toEqual(['2026-10', '2026-3', '2026-2', '2026-9']);
  const m = tbl(KP(thMo), null, now), val = () => m.kpis.map((k) => M.value(m, k, m.rows, null)), Y = 2026 * 12; expect(m.tpl).toBe('kpidashboard'); expect(m.kpDated).toBe(true);
  /* ก.ย.: ขาย 80 ร้องเรียน 50 งบ 100 → (40×80 + 40×50 + 10×100) / 90 */
  M.kpSet(m, null); expect(val().map((v) => +v.toFixed(2))).toEqual([68.89, 1, 0, 2]); M.kpSet(m, { at: 'm' + (Y + 7) }); expect(val()).toEqual([100, 2, 0, 0]);
  /* ทั้งปี: ขาย 190/200 = 95 งบ 100 · ร้องเรียนยังไม่เลือกวิธี ไม่นับ · เลือกบวก = 16/24 */
  M.kpSet(m, { at: 'y2026' }); expect(+val()[0].toFixed(2)).toBe(96); expect(val().slice(1)).toEqual([1, 1, 0]); M.kpSet(m, { at: 'y2026', a: { ร้องเรียน: 'sum' } }); expect(+val()[0].toFixed(2)).toBe(82.96);
  const q = M.kpList(m.rows).A[0], y = M.kpYear(q, 2026, Y + 8, 'sum'); expect([y.act, y.tg, y.full, y.est, y.left, y.need]).toEqual([190, 200, 1200, true, 10, 1010]);
  const w = KP(thMo); w[0] = w[0].concat('เป้าทั้งปี'); w[1] = w[1].concat(1000); const z = M.kpList(tbl(w, null, now).rows).A[0]; expect(M.kpYear(z, 2026, Y + 8, 'sum')).toMatchObject({ full: 1000, est: false, need: 810 });
  /* เป้าเป็นศูนย์และน้อยยิ่งดี: ไม่มีเลย = ครบ มีหนึ่ง = 0 ไม่ใช่ Infinity */
  const o = tbl([KPH, ['อุบัติเหตุ', '', thMo(8), 0, 0, '', 1, 'น้อย'], ['อุบัติเหตุ', '', thMo(9), 0, 1, '', 1, 'น้อย']], 'kpidashboard', now); expect(o.rows.map((x) => x.r)).toEqual([100, 0]);
  /* ชื่อเดียวกันสองคนในเดือนเดียว = คนละตัว */
  expect(M.kpList(tbl([KPH, ['ขาย', 'ก', thMo(9), 1, 1, '', 1, '', '', 'เอ'], ['ขาย', 'ก', thMo(9), 1, 1, '', 1, '', '', 'บี']], 'kpidashboard', now).rows).A.length).toBe(2);
  /* ผลที่ใส่ในเว็บแพ้ผลในไฟล์ ไม่ว่าแถวไหนมาก่อน */
  m.rows[0].raw.__add = ['x']; m.rows.push(Object.assign({}, m.rows[0], { act: 5, raw: {} })); expect(M.kpList(m.rows).A[0].h[Y + 7].act).toBe(5); m.rows.reverse(); expect(M.kpList(m.rows).A.find((a) => a.t === 'ขาย').h[Y + 7].act).toBe(5);
});

/* รายงานที่บันทึกก่อนแก้: ทุกวันที่ช้าไป 4 วินาที เที่ยงคืนกลายเป็นวันก่อน */
const midnight = (rows) => rows.map((r) => r.map((v) => (v instanceof Date ? new Date(v.getFullYear(), v.getMonth(), v.getDate()) : v)));
const slow = (rows) => { const cols = rows[0].map((label, i) => ({ key: 'c' + i, label, type: rows.slice(1).some((r) => r[i] instanceof Date) ? 'date' : 'text' })); return { columns: cols, rows: midnight(rows).slice(1).map((r, n) => Object.assign({ __id: n + 1 }, ...cols.map((c, i) => ({ [c.key]: r[i] instanceof Date ? new Date(+r[i] - 4000) : r[i] === undefined ? null : r[i] })))) }; };
test('วันที่ช้าไป 4 วินาที: แก้เฉพาะช่องที่ช้า และสิ่งที่กดไว้ในเว็บตามวันใหม่ไป', () => {
  const d = new Date(2026, 8, 1); expect(+M.snap(new Date(+d - 4000))).toBe(+d); for (const v of [d, new Date(+d + 6e4 * 95), new Date(+d + 30000), 'x', null, 5]) expect(M.snap(v)).toBe(v);
  const now = new Date(2026, 9, 10, 10), run = (rows, rv) => { const q = slow(rows), n = M.fixDates(q.columns, q.rows, rv, '', now); expect(n).toBeGreaterThan(0); expect(M.fixDates(q.columns, q.rows, rv, '', now)).toBe(0); return M.build(q.columns, q.rows, '', now); };
  const old = (rows) => { const q = slow(rows); return M.build(q.columns, q.rows, '', now); };
  /* ความปลอดภัย: ปิดเรื่องพร้อมหลักฐาน */
  let k = M.safeKey(old(SF).xt.find((x) => x.t === 'ติดแผ่นกันลื่น')), rv = { client: { ev: { [k]: { c: 1, n: 'จด' }, 'ev|z': { c: 2 } }, p: { [M.build(slow(SF).columns, slow(SF).rows, '', now).last.toISOString().slice(0, 7)]: { sum: 'a' } } } }; let m = run(SF, rv);
  expect(rv.client.ev).toEqual({ [M.safeKey(m.xt.find((x) => x.t === 'ติดแผ่นกันลื่น'))]: { c: 1, n: 'จด' }, 'ev|z': { c: 2 } });
  /* บุคคล: ใบลาที่อนุมัติ และผลทดลองงาน */
  const H = HR(hrAt), lv = (q) => q.xt.find((x) => x.kd === 'lv' && x.wait), e3 = (q) => q.rows.find((x) => x.id === 'E3'); const o = old(H); rv = { hw: { lv: { [M.hrKey(lv(o), 'lv')]: { s: 'ok' } }, due: { [M.hrKey(e3(o), 'prob')]: [{ d: '2026-10-09', r: 'pass', fr: '2026-10-27' }] } } };
  m = run(H, rv); expect(Object.keys(rv.hw.lv)).toEqual([M.hrKey(lv(m), 'lv')]); expect(Object.values(rv.hw.due)[0][0].fr).toBe('2026-10-28'); const w = lv(m); M.hrWeb(m, rv.hw, () => false); expect([w.wait, e3(m).prob]).toEqual([false, null]);
  /* กฎหมาย: ผลของนัด และนัดต่อที่ผูกไว้ */
  const lo = old(LW); M.lawNotes(lo, {}); const q0 = lo.rows[0].dates.find((q) => q.x.t === 'สืบพยาน'); rv = { hr: { [q0.nk]: { c: M.lawId(q0.c), k: q0.k, t: 'สืบพยาน', d: '2026-10-11', r: 'เลื่อน' }, [q0.nk + '|>t']: { c: M.lawId(q0.c), dn: 1 } } };
  m = run(LW, rv); M.lawNotes(m, {}); const q1 = m.rows[0].dates.find((q) => q.x.t === 'สืบพยาน'); expect(q1.nk).not.toBe(q0.nk); expect(Object.keys(rv.hr)).toEqual([q1.nk, q1.nk + '|>t']); expect(rv.hr[q1.nk]).toMatchObject({ d: '2026-10-12', r: 'เลื่อน' });
  /* ความเสี่ยง: วันทบทวนครั้งหน้าที่ตั้งในเว็บยังใช้ เพราะ fr ตามวันใหม่ในไฟล์ */
  const RV = RK.map((r, i) => (i === 1 ? r.map((v, j) => (RKH[j] === 'วันทบทวน' ? at(10, 1) : v)) : r)); expect(RKH).toContain('วันทบทวน'); rv = { rr: { R1: [{ d: '2026-10-09', nx: '2026-12-01', fr: '2026-09-30' }] } };
  m = run(RV, rv); expect(rv.rr.R1[0].fr).toBe('2026-10-01'); M.riskReviews(m, rv.rr); expect(m.rows.find((x) => x.id === 'R1').review.getMonth()).toBe(11);
  /* งานไอทีที่ไม่มีเลขที่แจ้ง */
  const T = IT(itAt).map((r, i) => (i ? [null].concat(r.slice(1)) : r)); rv = { iw: { [M.itKey(old(T).rows[3])]: { w: 'ซี' } } }; m = run(T, rv); expect(Object.keys(rv.iw)).toEqual([M.itKey(m.rows[3])]);
  /* ชื่อใหม่มีของอยู่แล้ว = เก็บทั้งสอง */
  const a = M.itKey(old(T).rows[3]), b = M.itKey(m.rows[3]); rv = { iw: { [a]: { w: 'เก่า' }, [b]: { w: 'ใหม่' } } }; run(T, rv); expect(rv.iw).toEqual({ [a]: { w: 'เก่า' }, [b]: { w: 'ใหม่' } });
});
test('วันที่ช้าไป 4 วินาที: ไฟล์ใหม่อ่านตรงวัน และเปิดรายงานเก่าแล้วสิ่งที่ปิดไว้ยังอยู่', async ({ page }) => {
  await page.addInitScript(() => { const o = Date.prototype.getTimezoneOffset; Date.prototype.getTimezoneOffset = function () { return Math.trunc(o.call(this)); }; }); await page.reload();
  const dates = () => page.evaluate(() => window.TanotDashboard.getState().rows.flatMap((r) => Object.values(r).filter((v) => v instanceof Date).map((v) => [v.getHours(), v.getMinutes(), v.getSeconds()].join(':'))));
  await openSheet(page, 'ใหม่', midnight(SF)); expect([...new Set(await dates())]).toEqual(['0:0:0']); await page.click('#backHomeBtn');
  const q = slow(SF), off = (7 * 60 + new Date(2026, 8, 1).getTimezoneOffset()) * 6e4; q.rows.forEach((r) => Object.keys(r).forEach((c) => { if (r[c] instanceof Date) r[c] = new Date(+r[c] - off); })); // เที่ยงคืนของเบราว์เซอร์ (ไทย) ไม่ใช่ของ Node
  const k = await page.evaluate((z) => window.ReportModel.safeKey(window.ReportModel.build(z.columns, z.rows, '').xt.find((x) => x.t === 'ทำทางระบายน้ำ')), q);
  await db(page, 'reports', { name: 'เก่า', fileName: 'a.xlsx', sheetName: 'S', ...q, nextRowId: 99, savedAt: Date.now(), rv: { client: { ev: { [k]: { c: '2026-10-06', n: 'ปิดแล้ว' } } } } }); await page.reload();
  await page.locator('#reportsList .open-report').first().click(); await expect(page.locator('#rdView .rv-kpi').first()).toBeVisible(); expect([...new Set(await dates())]).toEqual(['0:0:0']);
  expect(await page.evaluate(() => { const s = window.TanotDashboard.getState(), m = window.ReportModel.build(s.columns, s.rows, s.domainOverride || ''), x = m.xt.find((q) => q.t === 'ทำทางระบายน้ำ'); window.ReportModel.safeClose(m, s.rv.client.ev); return [x.open, x.due.getDate()]; })).toEqual([false, 5]);
});

const LK = (d) => [['วันที่', 'รายการ', 'หมวดหมู่', 'รายรับ', 'รายจ่าย'], ...[[7, 4e6], [8, 5e6], [9, 6e6]].flatMap(([m, v]) => [[d(m, 5), 'ขาย', 'ขายสินค้า', v, null], [d(m, 9), 'ซ่อมให้', 'บริการ', 7e5, null], [d(m, 20), 'ซื้อของ', 'ค่าของ', null, v / 2]]), [d(10, 6), 'ขาย', 'ขายสินค้า', 15e5, null]];
test('โมเดลดึงผลตัวชี้วัด: จับคู่จากผลเดิม แปลงหน่วย แยกหมวด เดือนยังไม่จบ และไม่เดาเมื่อไม่มีหลักฐาน', () => {
  const now = new Date(2026, 9, 10, 9), d = (m, x) => new Date(2026, m - 1, x, 9), k = (m) => 2026 * 12 + m - 1, m = tbl(LK(d), 'finance', now), q = (o) => Object.assign({ t: 'ยอดขาย', unit: 'ล้านบาท', step: 1, h: { [k(7)]: { act: 4 }, [k(8)]: { act: 5 }, [k(9)]: { act: 6.1 } } }, o), f = (z) => { const o = M.srcFind(z, m)[0]; return [o.s.id, o.dim && o.v, o.sure, o.n, o.of]; };
  expect(f(q())).toEqual(['inc', 'ขายสินค้า', true, 2, 3]); expect(M.srcFind(q({ unit: 'เรื่อง' }), m).some((o) => o.s.id === 'inc')).toBe(false);
  expect(f(q({ h: { [k(7)]: { act: 0 }, [k(8)]: { act: 0 } } }))[2]).toBe(false); expect(f(q({ h: { [k(9)]: { act: 6 } } }))[2]).toBe(false); // ศูนย์ทุกเดือน / ตรงเดือนเดียว = ไม่เสนอ
  expect(M.srcSame(q({ h: { [k(7)]: { act: 4 } } }), 4.3, 4)).toBe(true); expect(M.srcRound(1.456)).toBe(1.46); // ไฟล์ใช้เลขเต็ม: เทียบแบบปัด แต่ค่าที่ดึงมาไม่ถูกปัดเป็นเลขเต็ม
  const inc = M.srcList(m).find((s) => s.id === 'inc'), v = (c, st, dim, x) => { const z = M.srcVal(m, inc, c, st, dim, x); return z && [z.v, z.to && z.to.getDate()]; };
  expect(v(k(9), 1)).toEqual([67e5, null]); expect(v(k(10), 1)).toEqual([15e5, 6]); expect(v(k(9), 3, 'cat', 'ขายสินค้า')).toEqual([15e6, null]); expect(v(k(11), 1)).toBe(null); expect(v(k(6), 1)).toBe(null); expect(v(k(8), 3)).toBe(null);
  expect([['บาท', 'ล้านบาท'], ['บาท', 'พันบาท'], ['ชม.', 'นาที'], ['ชม.', 'วัน'], ['ครั้ง', 'เรื่อง'], ['บาท', '%'], ['บาท', '']].map((z) => M.srcUnit(...z))).toEqual([1e-6, 1e-3, 60, 1 / 24, 1, null, 1]);
  const mt = M.build(MNT[0].map((l, i) => ({ key: 'c' + i, label: l })), MNT.slice(1).map((r) => Object.fromEntries(r.map((x, i) => ['c' + i, x]))), 'maintenance', now), op = M.srcList(mt).find((s) => s.id === 'open'); expect(op.now).toBe(true); expect(M.srcVal(mt, op, k(7), 1)).toBe(null); expect(M.srcVal(mt, op, k(10), 1).now).toBe(now);
});
test('ตัวชี้วัด: ดึงผลจากรายงานอื่น บอกวันที่เมื่อเดือนยังไม่จบ รายงานเปลี่ยนแล้วถามก่อน และรายงานหายแล้วผลยังอยู่', async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); const F = page.locator('dialog.dialog-form[open]'), ok = F.locator('[data-ok]'), V = page.locator('#rdView'), row = (t) => V.locator('.rv-li[data-val="' + t + '"]');
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  const save = async (n) => { await page.click('#saveReportBtn'); const d = page.locator('dialog[open]'); await d.locator('input').fill(n); await d.locator('.btn.primary').click(); await expect(page.locator('#saveReportBtn')).toBeHidden(); };
  await openSheet(page, 'เงิน', LK((m, d) => at(m, d))); await save('รายรับร้าน'); await page.reload();
  const K = [KPH.slice(0, 8)], add = (t, c, u, g, w, tg, V) => V.forEach((v, i) => K.push([t, c, ['ก.ค. 69', 'ส.ค. 69', 'ก.ย. 69'][i], tg, v, u, w, g])); add('ยอดขาย', 'เงิน', 'ล้านบาท', 'มากยิ่งดี', 60, 5, [4, 5, 6]); add('ร้องเรียน', 'ลูกค้า', 'เรื่อง', 'น้อยยิ่งดี', 40, 8, [7, 8, 9]);
  await openSheet(page, 'ชี้วัด', K); await save('ชี้วัดร้าน'); await page.click('#rdSecs [data-sec="kl"]');
  /* จับคู่ให้ ผู้ใช้กดยืนยัน · สิ่งที่พิมพ์ค้างไว้ไม่หาย */
  await V.locator('.kp-bar [data-a="kpin"]').click(); await expect(F.locator('[data-mo]')).toHaveText('ต.ค. 69'); await F.getByLabel('ร้องเรียน').fill('3'); await F.locator('[data-auto]').click(); const g = F.locator('[data-g]'); await expect(g).toHaveCount(1); await expect(g).toHaveAttribute('aria-pressed', 'true'); await expect(g).toContainText('รายรับร้าน · รายรับ ขายสินค้า'); await ok.click();
  await expect(F.getByLabel('ยอดขาย')).toHaveValue('1.5'); await expect(F.locator('.kp-e').filter({ hasText: 'ยอดขาย' })).toContainText('รายรับร้าน · ถึง 6 ต.ค.'); await expect(F.getByLabel('ร้องเรียน')).toHaveValue('3');
  await F.locator('[data-mv="-1"]').click(); await expect(F.locator('[data-mo]')).toHaveText('ก.ย. 69'); await expect(F).toContainText('ครบแล้ว'); await F.locator('[data-mv="1"]').click(); await expect(F.getByLabel('ร้องเรียน')).toHaveValue('3'); await expect(F.locator('[data-mv="1"]')).toBeDisabled(); await ok.click();
  await expect(row('ยอดขาย').locator('.kp-v')).toHaveText('1.5'); await expect(row('ยอดขาย')).toContainText('ถึง 6 ต.ค.'); await expect(row('ร้องเรียน').locator('.kp-v')).toHaveText('3'); await expect(row('ร้องเรียน')).not.toContainText('ถึง'); await expect(row('ยอดขาย').locator('.kp-v')).toHaveClass('kp-v '); // ยังไม่ครบเดือน ไม่ตัดสินสี
  /* เลือกตัวเลขและหมวดเอง แล้วยกเลิก = ของเดิมอยู่ */
  await row('ยอดขาย').click(); await F.getByLabel('สาเหตุ').fill('รอของ'); await F.locator('[data-src]').click(); await expect(F.locator('[data-o][aria-pressed="true"]')).toContainText('ตรงกับผลเดิม 3 จาก 3 เดือน'); await F.locator('summary').click(); await F.locator('[data-dim="cat"]').filter({ hasText: 'บริการ' }).click(); await expect(F.locator('.kp-cmp .bad').first()).toHaveText('0.7'); await F.locator('[data-x]').first().click(); await expect(F.getByLabel('สาเหตุ')).toHaveValue('รอของ'); await expect(F.locator('[data-src]')).toContainText('รายรับ · ขายสินค้า'); await page.keyboard.press('Escape');
  await page.click('#viewTabs [data-view="client"]'); await expect(page.locator('#rcView')).toContainText('ผลยังไม่ครบเดือน 1 ตัว');
  /* รายงานต้นทางเปลี่ยน: ไม่แก้ผลเอง ถามก่อน */
  const src = (del) => page.evaluate((del) => new Promise((done) => { const r = indexedDB.open('tanot-report-dashboard'); r.onsuccess = () => { const s = r.result.transaction('reports', 'readwrite').objectStore('reports'), a = s.getAll(); a.onsuccess = () => { const x = a.result.find((z) => z.name === 'รายรับร้าน'), inc = x.columns.find((c) => c.label === 'รายรับ').key; if (del) s.delete(x.id); else { x.rows.forEach((w) => { if (w[inc] === 15e5) w[inc] = 21e5; }); s.put(x); } s.transaction.oncomplete = () => { r.result.close(); done(); }; }; }; }), del);
  const again = async () => { await page.reload(); await page.locator('#reportsList .open-report').filter({ hasText: 'ชี้วัดร้าน' }).first().click(); await page.click('#viewTabs [data-view="dashboard"]'); await page.click('#rdSecs [data-sec="kl"]'); };
  await expect.poll(() => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('tanot-report-dashboard'); r.onsuccess = () => { const a = r.result.transaction('reports').objectStore('reports').getAll(); a.onsuccess = () => { r.result.close(); ok(a.result.some((z) => z.rv && z.rv.kp && z.rv.kp.g)); }; }; }))).toBe(true);
  await src(false); await again(); const al = V.locator('.kp-al .rv-li').filter({ hasText: 'ในรายงาน' }); await expect(al).toContainText('ในรายงาน 2.1'); await expect(row('ยอดขาย').locator('.kp-v')).toHaveText('1.5'); await al.locator('[data-a="kpuse"]').click(); await expect(row('ยอดขาย').locator('.kp-v')).toHaveText('2.1'); await expect(al).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('tanot-report-dashboard'); r.onsuccess = () => { const a = r.result.transaction('reports').objectStore('reports').getAll(); a.onsuccess = () => { r.result.close(); ok(a.result.some((z) => z.rv && z.rv.kp && JSON.stringify(z.rv.kp.g || '').includes('2.1'))); }; }; }))).toBe(true);
  await src(true); await again(); await expect(row('ยอดขาย').locator('.kp-v')).toHaveText('2.1'); await row('ยอดขาย').click(); await expect(F.locator('[data-src]')).toContainText('รายรับร้าน'); expect(errs).toEqual([]);
});

test('แดชบอร์ดตัวชี้วัด: ช่วงสี ใส่ผล แผนแก้ เลือกงวด ไม่หายหลังอัปเดตไฟล์ และฉบับผู้บริหารไม่มีชื่อ', async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); /* Chromium รุ่นก่อนๆ ปัดเขตเวลาเป็นนาทีเต็ม ทำให้ SheetJS อ่านวันที่ช้าไป 4 วินาที — บังคับให้เทสต์เจอทุกเครื่อง */
  await page.addInitScript(() => { const o = Date.prototype.getTimezoneOffset; Date.prototype.getTimezoneOffset = function () { return Math.trunc(o.call(this)); }; });
  await page.setViewportSize({ width: 390, height: 800 }); await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'ตัวชี้วัด', KP(thMo));
  const V = page.locator('#rdView'), T = page.locator('#rdSecs'), F = page.locator('dialog.dialog-form[open]'), ok = F.locator('[data-ok]'), card = (t) => V.locator('.card').filter({ has: page.locator('h2,h3', { hasText: t }) }), at = V.locator('[data-kpat]'), row = (t) => V.locator('.rv-li[data-val="' + t + '"]');
  await expect(T.locator('[data-sec]')).toHaveText(['ภาพรวม', 'ตัวชี้วัด', 'แนวโน้ม', 'หมวดและผู้ดูแล']); await expect(at.locator('option:checked')).toHaveText('ก.ย. 69'); await expect(V.locator('.kp-gv')).toContainText('68.9%'); await expect(V.locator('.kp-gv .pill')).toHaveCount(0); await expect(V.locator('.kp-g .z')).toHaveCount(1); // ยังไม่ตั้งช่วงสี ไม่ตัดสิน
  await expect(V.locator('.kp-al')).toContainText('น้ำหนักรวมได้ 90%'); await expect(card('ดึงคะแนนลง').locator('.rv-li').first()).toContainText('ร้องเรียน');
  await card('คะแนนรวม ก.ย.').locator('[data-a="kpset"]').click(); await F.getByLabel('สีเหลืองตั้งแต่').fill('90'); await F.getByLabel('สีเขียวตั้งแต่').fill('80'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('ต้องมากกว่าสีเหลือง'); await F.getByLabel('สีเหลืองตั้งแต่').fill('60'); await ok.click(); await expect(V.locator('.kp-gv .pill')).toHaveText('เฝ้าดู'); await expect(V.locator('.kp-g .z')).toHaveCount(3);
  /* แผนแก้ + เตือนวันก่อนครบกำหนด 9:00 */
  await page.evaluate(() => { window.__p = []; window.TanotPush = { enabled: () => true, setReminders: (k, i) => { window.__p.push([k, i]); return Promise.resolve(); } }; });
  await card('แผนแก้').locator('.rv-li').filter({ hasText: 'ร้องเรียน' }).click(); await F.getByLabel('สาเหตุ').fill('ของช้า'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('ใส่แผนแก้'); await F.getByLabel('แผนแก้').fill('เพิ่มคนส่ง'); await F.getByLabel('เสร็จภายใน').fill('2026-10-20'); await ok.click(); await expect(card('แผนแก้')).toContainText('อีก 10 วัน');
  await V.locator('[data-a="bell"]').click(); const al = () => page.evaluate(() => { const r = window.__p[window.__p.length - 1]; return [r[0], r[1].map((i) => [i.id, i.due_at])]; }); expect(await al()).toEqual(['report-kpi', [['kp|ร้องเรียน', Date.UTC(2026, 9, 19, 2)]]]); await V.locator('[data-a="bell"]').click(); expect(await al()).toEqual(['report-kpi', []]);
  /* ใส่ผล ต.ค. (งบเป็นรายไตรมาส ไม่ถาม) */
  await V.locator('.kp-bar [data-a="kpin"]').click(); await expect(F.locator('[data-f] input')).toHaveCount(2); const sale = F.getByLabel('ขาย'); await expect(F.locator('.kp-e').filter({ hasText: 'ขาย' })).toContainText('เป้า 100'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('อย่างน้อยหนึ่งตัว'); await sale.fill('เยอะ'); await ok.click(); await expect(F.locator('.form-msg')).toContainText('ตัวเลข'); await sale.fill('1,20'); await ok.click();
  await expect(at.locator('option:checked')).toHaveText('ต.ค. 69'); await expect(V.locator('.kp-al')).toContainText('ใส่ผลแล้ว 1 จาก 2 ตัว'); await expect(V.locator('.kp-gv .pill')).toHaveCount(0); await expect(V.locator('.kp-gv')).toContainText('คิดจาก');
  await V.locator('.kp-al [data-a^="kpin"]').click(); await expect(F.getByLabel('ขาย')).toHaveValue('120'); await F.getByLabel('ขาย').fill('130'); await F.getByLabel('ร้องเรียน').fill('4'); await ok.click(); await expect(V.locator('.kp-al')).not.toContainText('ใส่ผลแล้ว'); expect(await page.evaluate(() => window.TanotDashboard.getState().rows.length)).toBe(7);
  /* แนวโน้ม ย้อนหลัง ทั้งปี */
  await T.locator('[data-sec="kt"]').click(); await expect(V.locator('.kp-hm tbody tr').first().locator('td')).toHaveText(['110', '80', '130']); await at.selectOption({ label: 'ก.ย. 69' }); await expect(card('แย่ลงจากงวดก่อน')).toContainText('ร้องเรียน'); await T.locator('[data-sec="kv"]').click(); await expect(V.locator('.kp-gv')).toContainText('68.9%');
  await at.selectOption({ label: 'ทั้งปี 2569' }); await expect(V.locator('.kp-al')).toContainText('อีก 1 ตัวยังไม่ได้เลือกวิธีคิดผลทั้งปี'); await V.locator('.kp-al [data-a="kpset"]').click(); await F.getByLabel('ร้องเรียน').selectOption('sum'); await ok.click(); await expect(V.locator('.kp-al')).not.toContainText('ยังไม่ได้เลือก'); await T.locator('[data-sec="kl"]').click(); await row('ขาย').click(); await expect(F).toContainText('320 / 300 บาท'); await expect(F).toContainText('ต้องทำอีก'); await expect(F).toContainText('เหลือ 9 งวด'); await page.keyboard.press('Escape');
  /* ไฟล์ใหม่มีผล ต.ค. ของขายแล้ว = ใช้ของไฟล์ · ของร้องเรียนที่ใส่ในเว็บยังอยู่ · แผนแก้และช่วงสียังอยู่ */
  const n = KP(thMo).concat([['ขาย', 'การเงิน', thMo(10), 100, 90, 'บาท', 40, 'มาก', 'รายเดือน', 'ลับเอ', 'บวก']]); await page.evaluate(() => { window.TanotDashboard.getState().fileName = 'เก่า.xlsx'; }); await page.setInputFiles('#updateInput', xl('ใหม่.xlsx', n)); await page.getByRole('button', { name: 'อัปเดต', exact: true }).click(); await expect.poll(() => page.evaluate(() => window.TanotDashboard.getState().fileName)).toBe('ใหม่.xlsx');
  await at.selectOption({ label: 'ต.ค. 69' }); await T.locator('[data-sec="kl"]').click(); await expect(row('ขาย').locator('.kp-v')).toHaveText('90'); await expect(row('ร้องเรียน').locator('.kp-v')).toHaveText('4'); await at.selectOption({ label: 'ก.ย. 69' }); await T.locator('[data-sec="kv"]').click(); await expect(card('แผนแก้')).toContainText('เพิ่มคนส่ง'); await expect(V.locator('.kp-gv .pill')).toHaveText('เฝ้าดู');
  await row('ร้องเรียน').first().click(); await F.getByLabel('แก้เสร็จแล้ว').check(); await ok.click(); await expect(card('แผนแก้')).not.toContainText('เพิ่มคนส่ง'); await row('ร้องเรียน').first().click(); await expect(F).toContainText('แผนที่ทำเสร็จแล้ว'); await page.keyboard.press('Escape');
  await expect(page.locator('#viewTabs [data-view="client"]')).toHaveText('ฉบับผู้บริหาร'); await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C).toContainText('คะแนนรวม ก.ย. 69 68.9%'); await expect(C).toContainText('ตัวที่ต่ำกว่าเป้า'); await expect(C).not.toContainText('ลับ'); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  /* ไฟล์แบบเดิมไม่มีเดือน: ไม่มีแนวโน้ม ไม่มีตัวเลือกงวด */
  await openSheet(page, 'ครั้งเดียว', [['KPI Name', 'Weight', 'Target', 'Actual', 'Direction'], ['A', 60, 10, 10, 'Higher'], ['B', 40, 10, 5, 'Higher']]); await page.click('#viewTabs [data-view="dashboard"]'); await expect(V.locator('.kp-gv')).toContainText('80%'); await expect(at).toHaveCount(0); await expect(T.locator('[data-sec="kt"]')).toHaveCount(0);
  for (const en of [false, true]) { await openSheet(page, 'ตัวอย่าง', (await page.evaluate((e) => window.ReportKpi.sample(e).map((r) => r.map((v) => (v instanceof Date ? { $d: +v } : v))), en)).map((r) => r.map((v) => (v && v.$d ? new Date(v.$d + 324e5) : v)))); await page.click('#viewTabs [data-view="dashboard"]'); await expect(T.locator('button')).toHaveCount(4); await expect(V.locator('.kp-al')).toHaveCount(0); await expect(at.locator('option:checked')).toHaveText('ก.ย. 69'); }
  await page.goto('/report-dashboard.html'); await page.locator('#templateDlTitle').click(); const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.template-dl-btn').filter({ hasText: 'KPI' }).click()]); expect(await page.evaluate((b) => { const s = XLSX.read(b, { type: 'base64' }).Sheets['ตัวชี้วัด']; return [s.B1.v, s.C2.w]; }, require('fs').readFileSync(await dl.path()).toString('base64'))).toEqual(['หมวด', '01/06/2026']);
  /* วันที่ 1 เวลา 00:00 ในไฟล์จริงต้องไม่หล่นไปเดือนก่อน */
  await page.setInputFiles('#fileInput', { name: 'แม่แบบ.xlsx', mimeType: 'application/octet-stream', buffer: require('fs').readFileSync(await dl.path()) }); await page.waitForFunction(rdReady); if (await page.locator('#importDlg[open]').count()) await page.click('#confirmHeaderBtn'); await expect(at.locator('option:checked')).toHaveText('ก.ย. 69'); await expect(at.locator('optgroup').nth(1).locator('option')).toHaveText(['ก.ย. 69', 'ส.ค. 69', 'ก.ค. 69', 'มิ.ย. 69']); expect(errs).toEqual([]);
});

const RKH = ['ประเภทรายการ', 'รหัสความเสี่ยง', 'ความเสี่ยง', 'รายการ', 'ประเภทความเสี่ยง', 'ความรุนแรง', 'โอกาสเกิด', 'ความรุนแรงหลังมีมาตรการ', 'โอกาสหลังมีมาตรการ', 'มาตรการ', 'ผู้รับผิดชอบ', 'สถานะ', 'วันที่พบ', 'วันทบทวน', 'กำหนดเสร็จ', 'ความคืบหน้า', 'งบมาตรการ', 'มูลค่าความเสียหาย', 'ค่าปัจจุบัน', 'ค่าเฝ้าระวัง', 'ค่าที่รับได้'];
const rkRow = (o) => RKH.map((h) => (o[h] === undefined ? null : o[h]));
const RK = [RKH,
  rkRow({ รหัสความเสี่ยง: 'R1', ความเสี่ยง: 'ของส่งช้า', ประเภทความเสี่ยง: 'จัดซื้อ', ความรุนแรง: 5, โอกาสเกิด: 4, ความรุนแรงหลังมีมาตรการ: 5, โอกาสหลังมีมาตรการ: 3, มาตรการ: 'หาผู้ขายสำรอง', ผู้รับผิดชอบ: 'เอ', สถานะ: 'เปิด', วันที่พบ: at(6, 1), วันทบทวน: at(10, 1) }),
  rkRow({ รหัสความเสี่ยง: 'R2', ความเสี่ยง: 'ระบบล่ม', ประเภทความเสี่ยง: 'ไอที', ความรุนแรง: 4, โอกาสเกิด: 3, ความรุนแรงหลังมีมาตรการ: 4, โอกาสหลังมีมาตรการ: 1, มาตรการ: 'สำรองข้อมูล', ผู้รับผิดชอบ: 'บี', สถานะ: 'เปิด', วันที่พบ: at(7, 1), วันทบทวน: at(10, 25) }),
  rkRow({ รหัสความเสี่ยง: 'R3', ความเสี่ยง: 'คนลาออก', ประเภทความเสี่ยง: 'บุคคล', ความรุนแรง: 4, โอกาสเกิด: 4, มาตรการ: 'ยังไม่มี', สถานะ: 'เปิด', วันที่พบ: at(8, 1) }),
  rkRow({ รหัสความเสี่ยง: 'R4', ความเสี่ยง: 'เรื่องที่ปิดแล้ว', ประเภทความเสี่ยง: 'บุคคล', ความรุนแรง: 5, โอกาสเกิด: 5, มาตรการ: 'ทำแล้ว', สถานะ: 'ปิดแล้ว', วันที่พบ: at(5, 1) }),
  rkRow({ ประเภทรายการ: 'มาตรการ', รหัสความเสี่ยง: 'R1', รายการ: 'เซ็นสัญญาสำรอง', กำหนดเสร็จ: at(10, 5), ความคืบหน้า: 60, งบมาตรการ: 40000 }),
  rkRow({ ประเภทรายการ: 'มาตรการ', รหัสความเสี่ยง: 'R2', รายการ: 'ทดสอบกู้ข้อมูล', กำหนดเสร็จ: at(9, 1), ความคืบหน้า: 100, งบมาตรการ: 10000 }),
  rkRow({ ประเภทรายการ: 'สัญญาณเตือน', รหัสความเสี่ยง: 'R1', รายการ: 'ส่งช้า', วันที่พบ: at(10, 2), ค่าปัจจุบัน: 14, ค่าเฝ้าระวัง: 5, ค่าที่รับได้: 10 }),
  rkRow({ ประเภทรายการ: 'สัญญาณเตือน', รหัสความเสี่ยง: 'R1', รายการ: 'ส่งช้า', วันที่พบ: at(9, 2), ค่าปัจจุบัน: 8, ค่าเฝ้าระวัง: 5, ค่าที่รับได้: 10 }),
  rkRow({ ประเภทรายการ: 'สัญญาณเตือน', รหัสความเสี่ยง: 'R2', รายการ: 'สำรองสำเร็จ', วันที่พบ: at(10, 2), ค่าปัจจุบัน: 96, ค่าเฝ้าระวัง: 97, ค่าที่รับได้: 95 }),
  rkRow({ ประเภทรายการ: 'เหตุที่เกิด', ความเสี่ยง: 'ของส่งช้า', รายการ: 'ของขาด', วันที่พบ: at(8, 20), มูลค่าความเสียหาย: 180000 })];

test('ความเสี่ยง: แถวย่อย คะแนนก่อนหลัง สัญญาณเตือน และเหตุผลที่ต้องดู', () => {
  const now = at(10, 10), m = tbl(RK, null, now), by = (id) => m.rows.find((x) => x.id === id);
  expect(m.tpl).toBe('risk'); expect([m.rows.length, m.xt.length]).toEqual([4, 6]); expect(by('R1').evs).toHaveLength(1); // เหตุไม่มีรหัส ผูกด้วยชื่อ
  expect(m.kpis.map((k) => [k.id, M.value(m, k, m.rows, null)])).toEqual([['open', 3], ['high', 2], ['noplan', 1], ['score', 16]]);
  expect(m.rows.map((x) => [x.score, x.rs, x.bare])).toEqual([[20, 15, false], [12, 4, false], [16, null, true], [25, null, false]]);
  expect(M.riskKris(m.xt).map((q) => [q.x.t, q.x.v, q.p, q.dn, q.s])).toEqual([['ส่งช้า', 14, 8, false, 2], ['สำรองสำเร็จ', 96, null, true, 1]]);
  expect(M.riskWatch(m, by('R1')).map((q) => q[0])).toEqual(['kri', 'late', 'rev', 'still']); expect(M.riskWatch(m, by('R3'))).toEqual([['bare', 2, 0]]); expect(M.riskWatch(m, by('R4'))).toEqual([]);
  M.riskLevels(m, { hi: 20, md: 10 }); expect(M.value(m, m.kpis[1], m.rows, null)).toBe(1);
  /* ช่องคงเหลือที่ไม่เกิน 5 ทั้งคอลัมน์ แปลความไม่ได้ ห้ามเทียบ */
  const T = (a) => tbl([['ความเสี่ยง', 'ความรุนแรง', 'โอกาสเกิด', 'Residual']].concat(a), 'risk', now).rows.map((x) => x.rs);
  expect(T([['a', 5, 4, 3], ['b', 4, 4, 2]])).toEqual([null, null]); expect(T([['a', 5, 4, 12], ['b', 4, 4, 2]])).toEqual([12, 2]);
});

test('ทบทวนความเสี่ยง: ใช้คะแนนที่จดจนกว่าไฟล์จะเปลี่ยน และเทียบกับครั้งก่อน', () => {
  const now = at(10, 10), run = (T, H) => { const m = tbl(T, null, now); M.riskReviews(m, H); return m; }, one = (m, id) => m.rows.find((x) => x.id === id), b = run(RK);
  const e = (id, o) => Object.assign({ f: one(b, id).fk, fr: one(b, id).fr }, o);
  const H = { R1: [e('R1', { d: '2026-09-01', a: 1, s: 4, l: 3, z: 12, p: 15 }), e('R1', { d: '2026-10-09', a: 1, s: 5, l: 4, z: 20, p: 12, nx: '2026-12-01' })], R3: [e('R3', { d: '2026-10-09', a: 0, s: 4, l: 2, z: 8, p: 16 })], R2: [e('R2', { d: '2026-10-09', a: 1, p: 4 })] };
  const m = run(RK, H), r = one(m, 'R1'); expect([r.score, r.rs, r.dz, r.pts.map((q) => q.z)]).toEqual([20, 20, 8, [15, 12, 20]]); expect(r.review.getMonth()).toBe(11); expect(M.riskWatch(m, r).map((q) => q[0])).toEqual(['kri', 'late', 'up', 'still']);
  expect([one(m, 'R3').score, one(m, 'R3').rs, one(m, 'R3').dz]).toEqual([8, null, -8]); expect([one(m, 'R2').rs, one(m, 'R2').dz, one(m, 'R2').review]).toEqual([4, null, null]); // ทบทวนแล้วคะแนนเท่าเดิม ไม่ตั้งวันหน้า
  const T2 = RK.map((q) => (q[1] === 'R1' && !q[0] ? q.map((v, i) => (i === 8 ? 1 : v)) : q)), z = one(run(T2, H), 'R1'); expect([z.rs, z.dz, z.pts.length]).toEqual([5, -15, 4]); // ไฟล์ใหม่มีคะแนนใหม่ = ใช้ไฟล์
});

test('ปุ่มทบทวนแล้ว: บันทึก ตรวจวันที่ ประวัติ แก้ และลบ', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'ความเสี่ยง', RK);
  const V = page.locator('#rdView'), D = page.locator('dialog.dialog-form[open]'), S = page.locator('#rvSide'), ok = () => D.locator('[data-ok]').click(), btn = () => S.getByRole('button', { name: 'ทบทวนแล้ว' }).click();
  await page.click('[data-sec="kr"]'); await page.click('[data-sec="rw"]'); await V.locator('[data-row]').filter({ hasText: 'ของส่งช้า' }).first().click(); await btn();
  await expect(D.locator('#rm-s')).toHaveValue('5'); await D.locator('#rm-l').selectOption(''); await ok(); await expect(D.locator('.form-msg')).toContainText('ให้ครบ'); await D.locator('#rm-l').selectOption('4');
  await D.locator('#rm-nx').fill('2026-10-01'); await ok(); await expect(D.locator('.form-msg')).toContainText('ครั้งหน้า'); await D.locator('#rm-nx').fill('2027-01-10'); await D.locator('#rm-n').fill('ผู้ขาย <b>ปิด</b>'); await ok();
  await expect(S).toContainText('15 → 20'); await expect(S).toContainText('ผู้ขาย <b>ปิด</b>'); await expect(S).toContainText('10 ม.ค. 70'); await page.keyboard.press('Escape');
  await expect(V).toContainText('เพิ่ม 5'); await expect(V.locator('.rv-kpi').filter({ hasText: 'เลยวันทบทวน' })).toContainText('0');
  /* จดวันเดิมซ้ำ = แก้ ไม่เพิ่มแถว และยังเทียบกับคะแนนก่อนทบทวน */
  await V.locator('[data-row]').filter({ hasText: 'ของส่งช้า' }).first().click(); await btn(); await expect(D.locator('#rm-n')).toHaveValue('ผู้ขาย <b>ปิด</b>'); await D.locator('#rm-l').selectOption('2'); await ok(); await expect(S.locator('.rl-r')).toHaveCount(1); await expect(S).toContainText('15 → 10');
  await btn(); await D.locator('[data-rmr]').click(); await page.locator('dialog[open]').last().getByRole('button', { name: 'ลบ', exact: true }).click(); await expect(S.locator('.rl-r')).toHaveCount(0); await expect(S.locator('.pill').nth(1)).toHaveText('15');
  expect(await page.evaluate(() => Object.keys(window.TanotDashboard.getState().rv.rr))).toEqual([]);
});

test('แดชบอร์ดความเสี่ยง: หมวด ตาราง เกณฑ์ และฉบับลูกค้า', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) }); await openSheet(page, 'ความเสี่ยง', RK);
  const V = page.locator('#rdView'), cell = (t) => V.locator('.rv-kpi').filter({ hasText: t }), D = page.locator('dialog.dialog-form[open]'), S = page.locator('#rvSide'), go = (s) => page.click(`[data-sec="${s}"]`);
  await expect(page.locator('#rdSecs [data-sec]')).toHaveCount(4); await expect(V).toContainText('สัญญาณเตือนเกินที่รับได้');
  await page.click('[data-cell="5-4"]'); await expect(cell('ความเสี่ยงที่เปิดอยู่')).toContainText('1'); await page.click('[data-a="mx"][data-val="after"]'); await expect(cell('ความเสี่ยงที่เปิดอยู่')).toContainText('3');
  await page.click('[data-cell="4-1"]'); await expect(cell('ความเสี่ยงที่เปิดอยู่')).toContainText('1'); await page.click('[data-cell="4-1"]');
  await page.click('[data-a="rk"]'); await D.locator('#rm-hi').fill('5'); await D.locator('[data-ok]').click(); await expect(D.locator('.form-msg')).not.toBeEmpty(); await D.locator('#rm-hi').fill('20'); await D.locator('[data-ok]').click(); await expect(cell('ระดับสูง')).toContainText('1');
  await go('ac'); await expect(cell('เลยกำหนด')).toContainText('1'); await expect(cell('ทำเสร็จแล้ว')).toContainText('จาก 2'); await expect(cell('งบมาตรการ')).toContainText('50,000');
  await V.locator('[data-row]').filter({ hasText: 'เซ็นสัญญาสำรอง' }).click(); await S.locator('[data-row]').filter({ hasText: 'ของส่งช้า' }).click(); await expect(S.locator('h2')).toHaveText('ของส่งช้า'); await expect(S).toContainText('ของขาด'); await page.keyboard.press('Escape');
  await go('rs'); await expect(V).toContainText('20 → 15'); await go('kr'); await expect(cell('เกินที่รับได้')).toContainText('1'); await go('ev'); await expect(cell('ความเสียหายรวม')).toContainText('180,000'); await go('rw'); await expect(cell('เลยวันทบทวน')).toContainText('1');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); for (const t of ['รายงานความเสี่ยง', 'ข้อมูล ณ วันที่', 'หาผู้ขายสำรอง', 'ของขาด']) await expect(C).toContainText(t); await expect(C).not.toContainText('180,000'); await expect(C).not.toContainText('เรื่องที่ปิดแล้ว');
  await C.locator('[data-a="set"]').click(); await D.locator('[data-c="money"]').check(); await D.locator('[data-ok]').click(); await expect(C).toContainText('180,000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('แดชบอร์ดกฎหมาย: หมวด ปฏิทิน เงิน รายละเอียดคดี เตือน และฉบับลูกค้าที่ไม่ปนลูกความ', async ({ page }) => {
  await page.clock.install({ time: new Date(Date.UTC(2026, 9, 10, 3)) });
  await openSheet(page, 'คดี', LW);
  const V = page.locator('#rdView'), cell = (t) => V.locator('.rv-kpi').filter({ hasText: t });
  await expect(page.locator('#rdSecs [data-sec]')).toHaveCount(5);
  await expect(cell('ค้างรับ')).toContainText('45,000'); await expect(cell('ต้องทำใน 7 วัน')).toContainText('2');
  await expect(V.locator('[data-c="watch"]')).toContainText('เลยกำหนดมา 3 วัน');
  await V.locator('[data-c="watch"] [data-row]').first().click();
  const D = page.locator('#rvSide'); await expect(D).toContainText('INV-1'); await D.locator('[data-row]').filter({ hasText: 'สืบพยาน' }).click(); // ไปที่นัด แล้วกลับมาที่คดี
  await expect(D.locator('h2')).toHaveText('สืบพยาน'); await D.locator('[data-row]').click(); await expect(D.locator('h2')).toHaveText('คดีรถ'); await page.keyboard.press('Escape');
  await page.evaluate(() => { window.__p = []; window.TanotPush = { enabled: () => true, setReminders: (s, i) => { window.__p.push([s, i]); return Promise.resolve(); } }; });
  await page.click('#rdSecs [data-sec="dt"]'); await page.click('[data-a="dv"][data-val="cal"]'); await expect(cell('เลยกำหนด')).toContainText('1');
  await page.click('[data-a="ld"][data-val="2026-10-12"]'); await expect(V.locator('.rv-li').filter({ hasText: 'สืบพยาน' })).toBeVisible(); await expect(V.locator('.rv-li').filter({ hasText: 'ยื่นบัญชีพยาน' })).toHaveCount(0);
  await page.click('[data-a="lm"] >> nth=0'); await expect(V.locator('[data-a="ld"][data-val="2026-09-05"]')).toBeVisible();
  expect(await page.evaluate(() => window.__p.length)).toBe(0);
  await page.click('[data-a="bell"]');
  const last = await page.evaluate(() => window.__p[window.__p.length - 1]); expect(last[0]).toBe('report-law');
  expect(last[1].map((i) => [i.title, new Date(i.due_at).getDate()])).toEqual([['พรุ่งนี้: สืบพยาน', 11], ['อีก 7 วัน: ครบอายุความ', 18], ['พรุ่งนี้: ครบอายุความ', 24]]);
  await page.click('[data-a="bell"]'); expect(await page.evaluate(() => window.__p[window.__p.length - 1])).toEqual(['report-law', []]);
  await page.click('#rdSecs [data-sec="lmo"]'); await expect(cell('ค้างรับ')).toContainText('เลยกำหนด 40,000'); await expect(V).toContainText('เลย 31–60 วัน'); await expect(V).toContainText('110%');
  await page.click('#rdSecs [data-sec="lpp"]'); await page.click('[data-sec="tr"]'); await expect(cell('ค่าเดินทาง')).toContainText('700'); await expect(V).toContainText('900 บาท');
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView');
  await expect(C).toContainText('มีข้อมูลลูกความ 3 ราย'); await expect(C).not.toContainText('45,000');
  await C.locator('[data-one]').selectOption('ลูกความ เอ'); await expect(C.locator('.rc-one')).not.toHaveClass(/bad/);
  await expect(C).toContainText('สืบพยาน'); await expect(C).not.toContainText('คดีบ้าน');
});

test('แท็บกำหนดเอง: กล่องแรกขึ้นทันที · ทำซ้ำครั้งเดียว · สลับแท็บแล้วกล่องอยู่ · บันทึกแบบและเรียกกลับ', async ({ page }) => {
  await openSheet(page, 'ซ่อม', MNT);
  await page.click('#viewTabs [data-view="custom"]');
  const n = () => page.evaluate(() => [window.TanotDashboard.getState().customWidgets.length, document.querySelectorAll('#customGrid .grid-stack-item').length]);
  await expect(page.locator('#cuBar')).toBeHidden();
  await page.click('[data-ce="add"]');
  await page.click('.add-widget-pick [data-type="kpi"]');
  await expect(page.locator('#customGrid .grid-stack-item')).toHaveCount(1);
  await expect(page.locator('#cuBar')).toBeVisible();
  await page.click('#customMoreBtn');
  await page.click('.sh-menu [data-m="copy"]');
  await expect.poll(n).toEqual([2, 2]);
  await page.click('#viewTabs [data-view="table"]');
  await page.click('#viewTabs [data-view="custom"]');
  await expect.poll(n).toEqual([2, 2]);
  await page.click('#customMoreBtn');
  await page.click('.sh-menu [data-m="save"]');
  await page.fill('#whiteTextPromptInput', 'A');
  await page.click('[data-wapply]');
  await page.click('#customGrid .grid-stack-item >> nth=0 >> .w-del');
  await page.click('#customGrid .grid-stack-item >> nth=0 >> .w-del');
  await expect(page.locator('#cuBar')).toBeHidden();
  await page.click('[data-ce="saved"]');
  await page.click('.cu-saved [data-load="0"]');
  await expect.poll(n).toEqual([2, 2]);
  // จอแคบเรียงตามลำดับของจอใหญ่ และหมุนจอไปกลับแล้วตำแหน่งเดิมไม่เปลี่ยน
  const pos = () => page.evaluate(() => JSON.stringify(window.TanotDashboard.getState().customWidgets.map((w) => [w.x, w.y, w.w, w.h])));
  const before = await pos();
  await page.setViewportSize({ width: 360, height: 780 });
  await expect.poll(() => page.evaluate(() => { const g = document.querySelector('#customGrid'), W = window.TanotDashboard.getState().customWidgets.slice().sort((a, b) => a.y - b.y || a.x - b.x).map((w) => w.id);
    return [...g.querySelectorAll('.grid-stack-item')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => e.getAttribute('gs-id')).join() === W.join() && new Set([...g.querySelectorAll('.grid-stack-item')].map((e) => e.getBoundingClientRect().left)).size === 1; })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 1100, height: 780 });
  await expect.poll(n).toEqual([2, 2]);
  expect(await pos()).toBe(before);
});

test('ตัวเลขจากสูตร: คำนวณจริงไม่ใช่จำนวนแถว · แปลไทย · สูตรผิดบันทึกไม่ได้ · ยกเลิกไม่เปลี่ยน · เปลี่ยนชื่อแล้วกล่องตาม', async ({ page }) => {
  await openSheet(page, 'x', [['Project', 'Actual Progress', 'SPI', 'Budget', 'Cost'], ['A', 0.2, 0.8, 100, 50], ['B', 0.6, 1.2, 100, 40], ['C', 0.7, 1, 200, 10]]);
  await page.click('#viewTabs [data-view="custom"]');
  const add = async (v) => { await page.click('[data-ce="add"], #addWidgetBtn >> visible=true'); await page.click('[data-special="measure"]'); await page.click(`input[name="measure-choice"][value="${v}"]`); await page.click('[data-yes]'); };
  const box = (n) => page.locator('#customGrid .grid-stack-item').filter({ has: page.locator('.wt-label', { hasText: new RegExp(`^${n}$`) }) }).locator('.wt-val');
  await add('SPI'); await expect(box('SPI')).toHaveText('1');
  await add('Actual Progress'); await expect(box('ความคืบหน้าจริง')).toHaveText('50%');
  await add('Total Rows'); await expect(box('จำนวนแถว')).toHaveText('3');
  const studio = async () => { await page.click('#customMoreBtn'); await page.click('.sh-menu [data-m="bi"]'); await page.click('[data-bit="measures"]'); };
  const row = (i) => page.locator('.bi-measure-row').nth(i);
  await studio();
  await expect(page.locator('.bi-studio-tabs .tab')).toHaveText(['คอลัมน์', 'สูตร', 'กราฟ', 'ตรวจ']);
  expect(await page.locator('#dashboardMappingModal').innerText()).not.toMatch(/Measure|Model|Quality|Cancel|Save|Number|Percent/);
  await page.click('#biAddM'); await page.fill('.bi-measure-row:last-child .bm-expr', 'SUM([Nope])'); await page.click('.bi-save');
  await expect(page.locator('#biMsg')).toContainText('Nope');
  await page.fill('.bi-measure-row:last-child .bm-expr', 'SUM([Cost]) / SUM([Budget])'); await page.fill('.bi-measure-row:last-child .bm-name', 'ใช้เงิน'); await page.locator('.bi-measure-row:last-child .bm-format').selectOption('percent');
  await page.click('[data-bit="model"]'); await page.click('[data-bit="measures"]'); // เปลี่ยนแท็บแล้วค่าที่พิมพ์ยังอยู่
  await page.click('.bi-save'); await expect(page.locator('#dashboardMappingModal')).toBeHidden();
  await add('ใช้เงิน'); await expect(box('ใช้เงิน')).toHaveText('25%');
  const spi = await page.evaluate(() => window.TanotDashboard.getState().bi.measures.findIndex((m) => m.name === 'SPI'));
  await studio(); await row(spi).locator('.bm-name').fill('ทิ้ง'); await page.click('.bi-cancel'); await expect(box('SPI')).toHaveText('1');
  await studio(); await row(spi).locator('.bm-name').fill('ดัชนี'); await page.click('.bi-save'); await expect(box('ดัชนี')).toHaveText('1');
  // แก้สี/ชื่อกล่องแล้วยังเป็นสูตร ไม่กลายเป็นจำนวนแถว
  await page.locator('#customGrid .grid-stack-item').filter({ hasText: 'ดัชนี' }).locator('.w-edit').click(); await page.click('#filterPopover .fp-apply'); await expect(box('ดัชนี')).toHaveText('1');
});

/* ───── ผังองค์กร ───── */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const ORG = [['รหัสพนักงาน', 'ชื่อ', 'ตำแหน่ง', 'แผนก', 'วันที่เริ่มงาน', 'รหัสหัวหน้า', 'เบอร์โทร', 'สถานะ'],
  ['A1', 'สว่าง ใจดี', 'ผู้จัดการทั่วไป', 'บริหาร', '2015-01-05', '', '081-000-0001', 'ทำงานอยู่'], ['A2', 'คน ข', 'ผู้จัดการผลิต', 'ผลิต', '2018-02-01', 'A1', '081-000-0002', 'ทำงานอยู่'],
  ['A3', 'คน ค', 'ผู้จัดการขาย', 'ขาย', '2019-02-01', 'A1', '', 'ทำงานอยู่'], ['A4', 'คน ง', 'พนักงานผลิต', 'ผลิต', '2020-02-01', 'A2', '', 'ทำงานอยู่'], ['A5', 'คน จ', 'พนักงานผลิต', 'ผลิต', '2021-02-01', 'A2', '', 'ทำงานอยู่'],
  ['A6', '', 'พนักงานขาย', 'ขาย', '', 'A3', '', 'ว่าง'], ['A7', 'คน ช', 'ช่างไฟฟ้า', 'ผลิต', '2022-02-01', 'Z9', '', 'ทำงานอยู่']];

test('ผังองค์กร (โมเดล): ผูกด้วยรหัสหรือชื่อ วงวนไม่ค้าง ลาออก ตำแหน่งว่าง คนทำแทน และจับคู่ชื่อไฟล์รูป', async ({ page }) => {
  const r = await page.evaluate(() => {
    const M = window.ReportModel, C = ['Employee ID', 'Full Name', 'Position', 'Manager ID', 'Manager Name', 'Status'].map((l) => ({ key: l, label: l }));
    const mk = (a) => M.build(C, a.map((q) => Object.fromEntries(C.map((c, i) => [c.key, q[i]]))), 'organizational', new Date(2026, 5, 1));
    const m = mk([['1', 'Boss', 'CEO', '', '', ''], ['2', 'Ann', 'Head', '', 'Boss', ''], ['3', 'Bob', 'Staff', '2', '', ''], ['4', 'Cat', 'Staff', '5', '', ''], ['5', 'Dan', 'Lead', '4', '', ''],
      ['6', 'Eve', 'Head', '1', '', 'ลาออก'], ['7', 'Fay', 'Staff', '6', '', ''], ['8', 'Gus', 'Staff', '2', '', 'Resigned'], ['9', 'Hal', 'Night', '', '', ''], ['10', 'Ivy', 'Staff', '99', '', '']]);
    const up = Object.fromEntries(m.rows.map((x) => [x.t, x.up ? x.up.t : null])), P = [['1', 'E01', 'นาย มานะ ใจดี', 'เอก'], ['2', 'E1', 'มานี ใจดี', ''], ['3', '', 'สมชาย ก', ''], ['4', '', 'สมชาย ข', '']];
    return { up, lv: m.rows.map((x) => x.lv), vac: m.rows.filter((x) => x.vac).map((x) => x.t), bad: m.bad.map((q) => q[0].t + ':' + q[1]).sort(), head: M.value(m, m.kpis[0], m.rows), top: m.top[0].t,
      solo: M.orgSolo(m, m.rows, {}).map((x) => x.t), solo2: M.orgSolo(m, m.rows, { 1: '2', 2: '99' }).map((x) => x.t),
      f: ['E01.jpg', 'มานะ_ใจดี.png', 'IMG E1 new.jpeg', 'เอก.jpg', 'สมชาย.jpg', 'IMG_0001.jpg', 'รูปมานี ใจดี (2).jpg'].map((n) => M.orgMatch(n, P)) };
  });
  expect(r.up).toMatchObject({ Ann: 'Boss', Bob: 'Ann', Fay: 'Eve', Eve: 'Boss' }); expect(r.up).not.toHaveProperty('Gus');
  expect([r.up.Cat, r.up.Dan].filter((v) => v === null)).toHaveLength(1);
  expect(r.vac).toEqual(['Eve']); expect(r.head).toBe(8); expect(r.top).toBe('Boss'); expect(Math.max(...r.lv)).toBe(3);
  expect(r.bad).toEqual(['Cat:loop', 'Eve:gone', 'Hal:none', 'Ivy:miss']);
  expect(r.solo).toEqual(['Boss', 'Ann', 'Dan', 'Hal'].filter((n) => n !== 'Eve')); expect(r.solo2).toEqual(['Ann', 'Dan', 'Hal']); // คนแทนที่ไม่มีในไฟล์แล้ว = ยังไม่มี
  expect(r.f).toEqual(['1', '1', '2', '1', null, null, '2']);
});

test('ผังองค์กร: เลือกคนทำแทน แนบรูปทีละคนและหลายรูป · ค้นหา', async ({ page }) => {
  await openSheet(page, 'ผัง', ORG); const V = page.locator('#rdView'); await page.click('#rdSecs [data-sec="og"]');
  await expect(V.locator('.og-w .og-r')).toContainText('สว่าง ใจดี'); await expect(V.locator('.og-w .og-k')).toHaveCount(2); await expect(V.locator('.og-w .vac')).toHaveCount(1);
  await expect(V.locator('.og-bad')).toContainText('1 คน'); await V.locator('.og-bad summary').click(); await expect(V.locator('.og-bad')).toContainText('Z9');
  await V.locator('.og-w .og-n', { hasText: 'คน ข' }).click(); const D = page.locator('#rvSide'); await expect(D.locator('.og-ch li')).toHaveCount(2); await expect(D.locator('a[href="tel:0810000002"]')).toBeVisible();
  await D.locator('.btn.primary').click(); await page.setInputFiles('#rc-p', { name: 'x.png', mimeType: 'image/png', buffer: PNG }); await expect(page.locator('[data-ph="p"] img')).toBeVisible();
  await page.selectOption('#rc-dep', 'A4'); await page.click('dialog [data-ok]'); await expect(D).toContainText('คน ง'); await expect(D.locator('.og-a.xl img')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(V.locator('.og-w .og-n', { hasText: 'คน ข' }).locator('img')).toHaveCount(1);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), V.locator('[data-a="ogph"]').click()]);
  await fc.setFiles(['A3.png', 'IMG_1.png'].map((name) => ({ name, mimeType: 'image/png', buffer: PNG })));
  await expect(page.locator('.og-pk')).toHaveCount(2); await expect(page.locator('#rc-w1')).toHaveValue('A3');
  await page.selectOption('#rc-w0', 'A3'); await page.click('dialog [data-ok]'); await expect(page.locator('.dialog-form .form-msg').last()).toContainText('คน ค');
  await page.selectOption('#rc-w0', 'A5'); await page.click('dialog [data-ok]'); await expect(V.locator('.og-w img')).toHaveCount(3);
  await page.click('#rdSecs [data-sec="os"]'); await expect(V).toContainText('แทนโดย คน ง');
  await page.click('#rdSecs [data-sec="og"]'); await V.locator('[data-a="ogq"]').click(); await page.fill('#ogFind', '0810000002'); await expect(V.locator('.og-pr:visible')).toHaveCount(1); await page.fill('#ogFind', 'ไม่มี'); await expect(page.locator('#ogNone')).toBeVisible();
  // ผูกด้วยรหัสพนักงาน ไม่ใช่เลขแถว
  expect(await page.evaluate(() => Object.keys(window.TanotDashboard.getState().rv.og.ph).sort())).toEqual(['A2', 'A3', 'A5']);
});

test('ผังองค์กรฉบับลูกค้า: ไฟล์ HTML มีรูปฝัง ไม่มีข้อมูลส่วนตัว และลูกค้าใส่รูปเองแล้วบันทึกเป็นไฟล์ใหม่ได้', async ({ page }) => {
  await openSheet(page, 'ผัง', ORG);
  await page.evaluate((u) => { window.TanotDashboard.getState().rv.og = { ph: { A2: u }, dep: { A2: 'A4' } }; }, 'data:image/png;base64,' + PNG.toString('base64'));
  await page.click('#viewTabs [data-view="client"]'); const C = page.locator('#rcView'); await expect(C.locator('.og-n')).toHaveCount(5); await expect(C.locator('.og-a img')).toHaveCount(1);
  const save = async (p, go) => { const [dl] = await Promise.all([p.waitForEvent('download'), go()]); return fs.readFileSync(await dl.path(), 'utf8'); };
  await page.click('#exportMenuBtn'); const html = await save(page, () => page.click('[data-export="exportHtmlBtn"]')), body = html.slice(html.indexOf('<main'));
  expect(body).toContain('data:image/'); expect(body).not.toMatch(/081|A2"|2018|ว่าง<|แทน|rc-ed/);
  const q = await page.context().newPage(), er = []; q.on('pageerror', (e) => er.push(e.message)); q.on('dialog', (d) => d.accept()); await q.setViewportSize({ width: 390, height: 800 });
  const put = async (h) => { await q.route('**/client.html', (r) => r.fulfill({ contentType: 'text/html', body: h })); await q.goto('/client.html'); };
  await put(html); const sv = q.locator('.og-ed .btn.primary'); await expect(sv).toBeDisabled(); expect(await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const pick = async (go, names) => { const [fc] = await Promise.all([q.waitForEvent('filechooser'), go()]); await fc.setFiles(names.map((name) => ({ name, mimeType: 'image/png', buffer: PNG }))); };
  await pick(() => q.locator('.og-n', { hasText: 'คน ง' }).click(), ['a.png']); await expect(q.locator('.og-n', { hasText: 'คน ง' }).locator('img')).toHaveCount(1);
  await pick(() => q.locator('.og-ed .btn').first().click(), ['คน จ.png', 'IMG_9.png']); await expect(q.locator('.og-n', { hasText: 'คน จ' }).locator('img')).toHaveCount(1);
  await expect(q.locator('.og-ms')).toContainText('แตะคนที่เป็นเจ้าของรูปนี้'); await q.locator('.og-n', { hasText: 'คน ค' }).click(); await expect(q.locator('.og-n img')).toHaveCount(4);
  const h2 = await save(q, () => sv.click()); await q.unroute('**/client.html'); await put(h2);
  await expect(q.locator('.og-n img')).toHaveCount(4); await expect(q.locator('.og-ed')).toHaveCount(1); expect(er).toEqual([]); await q.close();
  // ปิดรูปหรือชื่อ = ไม่ติดไปในไฟล์
  await page.click('#rcView [data-a="set"]'); await page.uncheck('[data-c="pho"]'); await page.click('dialog [data-ok]'); await expect(C.locator('.og-a img')).toHaveCount(0); await expect(C).toContainText('คน ข');
  await page.click('#rcView [data-a="set"]'); await page.uncheck('[data-c="names"]'); await page.click('dialog [data-ok]'); await expect(C).not.toContainText('คน ข'); await expect(C).toContainText('ผู้จัดการผลิต');
});

test('หน้าต่างกรอกไม่มีกล่อง: ทุกแบบรายงานใช้แบบเดียวกัน วันที่ว่างบอกว่าแตะได้ ข้อความยาวไม่โดนตัด และค่าที่โค้ดเติมให้มองเห็น', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 }); const F = page.locator('dialog.dialog-form[open]'), box = () => F.locator(':is(.input,.select,.textarea):visible').evaluateAll((a) => a.filter((i) => !/, 0\)$/.test(getComputedStyle(i).borderTopColor)).map((i) => i.id)), clear = (l) => l.evaluate((i) => getComputedStyle(i).color === 'rgba(0, 0, 0, 0)');
  for (const [t, a] of [['hr', 'lvadd'], ['safety', 'new'], ['itops', 'new'], ['finance', 'bg']]) {
    await page.goto('/report-dashboard.html'); await openSheet(page, t, rdSheet(t)); const b = page.locator('#rdView [data-a="' + a + '"]').first(); if (!await b.count()) await page.click('#rdSecs [data-sec="bg"]'); await b.click();
    await expect(F).toHaveClass(/kp-d/); expect(await box()).toEqual([]); expect(await F.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
    if (t === 'hr') { const A = F.locator('#rc-a'), B = F.locator('#rc-b'); await B.fill(''); await A.blur(); await B.blur(); await expect.poll(() => clear(B)).toBe(true); await A.fill('2030-01-05'); await A.blur(); await expect(B).toHaveValue('2030-01-05'); expect(await clear(B)).toBe(false); }
    if (t === 'safety') { const W = F.locator('#rc-area'); await expect(W).toHaveAttribute('placeholder', 'แตะเพื่อใส่'); await W.fill('โกดังสองฝั่งตะวันออกใกล้ประตูหมายเลขสิบสอง'); await W.blur(); await expect(F.locator('.field.long')).toHaveCount(1); const x = F.locator('#rc-t'), h = async () => (await x.boundingBox()).height, h0 = await h(); await x.fill('ก\nข\nค\nง'); expect(await h()).toBeGreaterThan(h0 + 40); }
    await page.keyboard.press('Escape');
  }
});

test('ปีงบประมาณ: ต.ค.–ก.ย. ทั้งช่วงเวลา งบทั้งปี และตัวชี้วัด · ปีปฏิทินให้ผลเหมือนเดิม', () => {
  const fy = (T, tpl, now, y0) => M.build(T[0].map((l, i) => ({ key: 'c' + i, label: l })), T.slice(1).map((r) => Object.fromEntries(r.map((v, i) => ['c' + i, v]))), tpl, now, y0);
  const now = new Date(2027, 2, 24, 10), F = [['วันที่', 'รายการ', 'หมวดหมู่', 'รายจ่าย', 'งบประมาณ']]; for (let k = 0; k < 18; k++) { F.push([new Date(2025, 9 + k, 8), 'ก', 'วัสดุ', 100, 200]); F.push([new Date(2025, 9 + k, 28), 'ก', 'วัสดุ', 10, 200]); }
  F.pop(); const m = fy(F, 'finance', now, 3), iso = (r) => r && r.map(M.isoDay), ex = m.kpis.find((k) => k.id === 'exp'), v = (r) => M.value(m, ex, m.rows, r);
  expect([iso(M.range(m, 'y2027')), iso(M.range(m, 'y2027', 1)), iso(M.range(m, 'y2027.1')), iso(M.range(m, 'y2026')), M.range(m, 'y2026', 1)]).toEqual([['2026-10-01', '2027-03-31'], ['2025-10-01', '2026-03-24'], ['2026-10-01', '2026-12-31'], ['2025-10-01', '2026-09-30'], null]);
  /* เดือนนี้ยังไม่จบ: ปีก่อนนับถึงวันเดียวกัน จึงไม่รวมรายการวันที่ 28 มี.ค. */
  expect([v(M.range(m, 'y2027')), v(M.range(m, 'y2027', 1))]).toEqual([650, 650]); expect(['y2028', 'y2025', 'y2027.3', 'y2027.2', 'all', 6].map((p) => M.perOk(m, p))).toEqual([false, false, false, true, true, true]);
  const z = M.finYear(m, m.rows, 2027); expect([z.v, z.l, z.q.map((q) => [q.v, q.l])]).toEqual([650, 2400, [[330, 600], [320, 600], [0, 600], [0, 600]]]); expect(M.finYear(m, m.rows, 2025)).toBeNull();
  const c = fy(F, 'finance', now); expect([iso(M.range(c, 'y2027')), iso(M.range(c, 6)), M.finYear(c, c.rows, 2025)]).toEqual([['2027-01-01', '2027-03-31'], ['2026-10-01', '2027-03-31'], null]);
  /* ตัวชี้วัด: ไตรมาส 1 ของปีงบ 2570 = ต.ค.–ธ.ค. 2569 */
  const mm = (s, y, y0, f) => { const k = M.kpMonth(s, y || '', now, y0, f); return Math.floor(k / 12) + '-' + ((k % 12) + 1); };
  expect([mm('ไตรมาส 1 2570', '', 3), mm('ไตรมาส 2/2570', '', 3), mm('Q4', '2569', 3), mm('ไตรมาส 1', '', 3), mm('ไตรมาส 1 2570'), mm('ต.ค.', '2570', 3, true), mm('ก.ย.', '2570', 3, true), mm('ต.ค.', '2570', 3), mm('ต.ค. 69', '2570', 3, true)]).toEqual(['2026-12', '2027-3', '2026-9', '2026-12', '2027-3', '2026-10', '2027-9', '2027-10', '2026-10']);
  const K = [['ตัวชี้วัด', 'เดือน', 'เป้าหมาย', 'ผลจริง', 'วิธีคิดผลทั้งปี']]; [['ส.ค. 69', 5], ['ก.ย. 69', 7], ['ต.ค. 69', 10], ['พ.ย. 69', 20], ['ม.ค. 70', 30]].forEach((q) => K.push(['ขาย', q[0], 20, q[1], 'บวก']));
  const k = fy(K, 'kpidashboard', now, 3); M.kpSet(k, { at: 'y2027' }); expect([k.ctx.kp.y, k.ctx.kp.c]).toEqual([2027, 2027 * 12]); expect(M.kpNow(k.rows, k.ctx)[0].x).toMatchObject({ act: 60, tg: 60, left: 9 });
  const k0 = fy(K, 'kpidashboard', now); M.kpSet(k0, { at: 'y2026' }); expect(M.kpNow(k0.rows, k0.ctx)[0].x).toMatchObject({ act: 42, left: 8 });
  /* ผลปีละครั้งถึงรอบ ก.ย. ของปีงบ · ธ.ค. ของปีปฏิทิน */
  expect([M.kpTurn({ step: 12 }, 8, 3), M.kpTurn({ step: 12 }, 11, 3), M.kpTurn({ step: 12 }, 11), M.kpTurn({ step: 6 }, 2, 3), M.kpTurn({ step: 3 }, 2, 3)]).toEqual([true, false, true, true, true]);
});

test('ปีงบประมาณ: ตั้งที่ตัวกรองครั้งเดียว ใช้กับแดชบอร์ด ฉบับลูกค้า แผน PM และวันลา แล้วกลับเป็นปีปฏิทินได้เหมือนเดิม', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); await page.clock.install({ time: new Date(2027, 2, 24, 10) });
  const D = (k, d) => new Date(2025, 9 + k, d, 9), F = [['วันที่', 'รายการ', 'หมวดหมู่', 'รายรับ', 'รายจ่าย', 'งบประมาณ']]; for (let k = 0; k < 18; k++) F.push([D(k, 3), 'งวด', 'งวด', 900, null, null], [D(k, 8), 'ของ', 'วัสดุ', null, k < 12 ? 100 : 250, 200]);
  const V = page.locator('#rdView'), P = page.locator('#filterPopover'), year = async (n) => { await page.click('#rdFilterBtn'); await P.locator('[data-fy="' + n + '"]').click(); }, go = async (t, R) => { await page.goto('/report-dashboard.html'); await openSheet(page, t, R); };
  await go('finance', F); const before = await V.innerText(); await expect(V).not.toContainText('ปีงบ'); await year(3); await expect(V).toContainText('ช่วงเดียวกันปีงบก่อน');
  const B = V.locator('.card', { hasText: 'งบปี 2570' }); await expect(B).toContainText('ใช้ไป 1,500 จาก 2,400 บาท'); await expect(B).toContainText('63%'); await expect(B).toContainText('เกิน 150 จากงบ 600'); await expect(B).not.toContainText('ไตรมาส 3');
  await page.click('#rdFilterBtn'); expect(await P.locator('select').evaluateAll((a) => a.every((s) => /, 0\)$/.test(getComputedStyle(s).borderTopColor) && !/, 0\)$/.test(getComputedStyle(s).borderBottomColor)))).toBe(true); await P.locator('[data-per]').selectOption('y2026.4'); await expect(V.locator('.rv-kpi', { hasText: 'รายจ่าย' })).toContainText('300');
  await page.click('#viewTabs [data-view="client"]'); await expect(page.locator('#rcView')).toContainText('ไตรมาส 4 ปีงบ 2569'); await page.click('#viewTabs [data-view="dashboard"]'); await year(0); expect(await V.innerText()).toBe(before);
  await go('maintenance', [['เลขที่งาน', 'วันที่แจ้ง', 'เครื่องจักร', 'ประเภทงาน', 'สถานะ', 'กำหนดเสร็จ'], ['P1', D(12, 1), 'ลิฟต์', 'PM', 'เสร็จ', D(12, 5)], ['P2', D(17, 1), 'ลิฟต์', 'PM', 'รอดำเนินการ', D(18, 5)]]); await page.click('#rdSecs [data-sec="pm"]'); await year(3);
  const cal = V.locator('.rv-cal'); await expect(V.locator('.rv-pmn')).toContainText('ปีงบ 2570'); expect((await cal.locator('thead th').allInnerTexts()).slice(1).map((s) => s.trim())).toEqual(['ต.ค.', 'พ.ย.', 'ธ.ค.', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.']);
  expect((await cal.locator('tbody td').allInnerTexts()).map((s) => s.trim()).join('')).toBe('11'); await cal.locator('thead button').first().click(); await expect(V.locator('.rv-pmn')).toContainText('ต.ค. 69'); await V.locator('.rv-pmh .segmented button').first().click(); await expect(V.locator('.rv-pmn')).toContainText('ปีงบ 2570');
  const lv = (d, n) => hrRow({ ประเภทรายการ: 'ใบลา', รหัสพนักงาน: 'E1', ประเภทการลา: 'ลาป่วย', วันที่เริ่มลา: d, จำนวนวันลา: n, สถานะ: 'อนุมัติแล้ว' });
  await go('hr', [HRH, hrRow({ ประเภทรายการ: 'พนักงาน', รหัสพนักงาน: 'E1', ชื่อพนักงาน: 'คน ก', วันที่เริ่มงาน: D(-30, 1), สถานะ: 'ทำงาน' }), hrRow({ ประเภทรายการ: 'พนักงาน', รหัสพนักงาน: 'E2', ชื่อพนักงาน: 'คน ข', วันที่เริ่มงาน: D(-20, 1), สถานะ: 'ทำงาน' }), lv(D(13, 3), 2), lv(D(16, 2), 1)]);
  const left = async () => { await page.evaluate(() => { TanotDashboard.getState().rv.le = { ลาป่วย: 30 }; ReportView.kit.changed(); }); await page.click('#rdSecs [data-sec="hlv"]'); return V.locator('.card', { hasText: 'วันลาคงเหลือตามสิทธิ' }); };
  await expect(await left()).toContainText('29'); await year(3); await expect(await left()).toContainText('ปีงบ 2570'); await expect(await left()).toContainText('27'); expect(errs).toEqual([]);
});
