// @ts-check
// งาน Excel (excel-pro.html + craft-app.js + excel-pro.js) — โปรแกรมตาราง Table แบบ wasm ตัวจริงใน vendor/craft/table-*
// (build จาก tools/wasm/table-app) · ไฟล์ .xlsx/.csv สร้างในเทสต์ด้วยแพ็กเกจ xlsx (tests/node_modules) — ห้ามใช้ไฟล์จริงของเจ้าของ
// แอปวาดบน canvas: อ่านผลด้วยคำสั่งของแอป (gridcraft.execute 'cell.get' / docInspect / uiInspect) · คลิกเซลล์คำนวณจาก uiInspect().grid
// พิมพ์ด้วย keyboard.type {delay:20} (delay 0 ทำให้ตัวซ้ำหายแม้ในหน้าเปล่า) · ไม่ใช้บัญชี Google จริง (Drive = mock)
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const ROOT = path.resolve(__dirname, '..');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor/craft/manifest.json'), 'utf8'));
const LIB = MAN.libs.table;
const LEGACY_KEY = 'tanot:sheet:autosave';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const COL_W = 51.3; // กว้างคอลัมน์/สูงแถวที่ซูม 100% (วัดจากภาพ)
const ROW_H = 23.0;

function sampleXlsx() {
  const ws = XLSX.utils.aoa_to_sheet([['รายการ', 'จำนวน', 'ราคา', 'รวม'], ['ปากกา', 3, 12, { f: 'B2*C2' }], ['สมุด', 2, 25, { f: 'B3*C3' }], ['รวม', null, null, { f: 'SUM(D2:D3)' }]]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'ยอดขาย');
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}
const SAMPLE_CSV = Buffer.from('﻿ชื่อ,คะแนน\nสมชาย,80\nสมหญิง,95\n', 'utf8');

// งานเดิม (Luckysheet) สังเคราะห์ 2 ชีต — ชื่อไทย, สูตร, merge
const LEGACY = [
  { name: 'ยอดขาย', order: 0, config: { merge: { '0_3': { r: 0, c: 3, rs: 1, cs: 2 } }, columnlen: { 0: 120 } }, celldata: [
    { r: 0, c: 0, v: { v: 'สินค้า', m: 'สินค้า', ct: { t: 's' } } },
    { r: 1, c: 0, v: { v: 'ปากกา', m: 'ปากกา', ct: { t: 's' } } },
    { r: 1, c: 1, v: { v: 3, m: '3', ct: { t: 'n' } } },
    { r: 1, c: 2, v: { v: 12, m: '12', ct: { t: 'n' } } },
    { r: 1, c: 3, v: { v: 36, m: '36', f: '=B2*C2', ct: { t: 'n' } } },
    { r: 2, c: 1, v: { v: 4, m: '4', ct: { t: 'n' } } },
    { r: 2, c: 3, v: { v: 4, m: '4', f: '=SUM(B2:B3)', ct: { t: 'n' } } },
  ] },
  { name: 'Sheet2', order: 1, celldata: [{ r: 0, c: 0, v: { v: 'A & B', m: 'A & B', ct: { t: 's' } } }] },
];

async function setup(context, page) {
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text()); });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    external.push(u.hostname);
    return route.abort('internetdisconnected'); // ฟอนต์ Google ถูกบล็อก = ไม่นับ
  });
  return { errors, external };
}

async function boot(page, url = '/excel-pro.html') {
  await page.goto(url);
  const go = page.locator('#craGo');
  if (await go.isVisible().catch(() => false)) await go.click(); // จอแคบ: หน้า gate ถามก่อนดาวน์โหลด
  await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
  return page.frame({ url: /craft-frame\.html\?id=gridcraft/ });
}
const run = (app, id, v) => app.evaluate(([i, p]) => window.gridcraft.execute(i, p), [id, v || {}]);
const cell = (app, ref) => run(app, 'cell.get', { cell: ref });
const ui = (app) => app.evaluate(() => window.gridcraft.uiInspect());
const doc = (app) => app.evaluate(() => window.gridcraft.docInspect());

// พิกัดบนหน้าของเซลล์ (col,row เริ่มที่ 0) จากสี่เหลี่ยมกริดที่แอปรายงาน + ตำแหน่ง iframe
async function cellPoint(page, app, c, r) {
  const g = (await ui(app)).grid;
  const f = await page.locator('#craFrame').boundingBox();
  return { x: f.x + g[0] + COL_W * (c + 0.5), y: f.y + g[1] + ROW_H * (r + 0.5) };
}
async function clickCell(page, app, c, r, touch = false) {
  const p = await cellPoint(page, app, c, r);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else { await page.mouse.move(p.x, p.y); await page.waitForTimeout(150); await page.mouse.click(p.x, p.y); }
  const want = String.fromCharCode(65 + c) + (r + 1);
  await expect.poll(async () => (await doc(app)).activeCell, { timeout: 8000 }).toBe(want);
}
async function typeIn(page, text) {
  await page.keyboard.type(text, { delay: 20 });
  await page.keyboard.press('Enter');
}

test.describe('งาน Excel (Table ตัวจริง)', () => {
  test.setTimeout(240000);

  test('manifest: ไฟล์ตรง sha256 ≤ 25 MiB · wasm ขึ้นต้น \\0asm · ไม่มีชื่อแบรนด์/พาธเครื่องในไฟล์ของแอป', async () => {
    expect(LIB, 'libs.table').toBeTruthy();
    const crypto = require('crypto');
    for (const [f, m] of Object.entries(LIB.files)) {
      const b = fs.readFileSync(path.join(ROOT, LIB.dir, f));
      expect(crypto.createHash('sha256').update(b).digest('hex'), f).toBe(m.sha256);
      expect(b.length, f).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
    expect(LIB.dir).toMatch(/table-32d0ebf-4$/);
    const parts = LIB.wasm && LIB.wasm.parts ? LIB.wasm.parts : ['table-web_bg.wasm'];
    const whole = Buffer.concat(parts.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(whole.subarray(0, 4).toString('hex')).toBe('0061736d');
    const glue = fs.readFileSync(path.join(ROOT, LIB.dir, 'table-web.js'), 'utf8');
    expect(glue).not.toMatch(/^\s*import\s.+from\s/m);
    // ชื่อแบรนด์ของต้นทาง + พาธเครื่อง build ต้องไม่อยู่ในไฟล์ที่ส่งให้ผู้ใช้ — ชุดเดียวกับ tools/wasm/table-app/brand-check.mjs (มีข้อยกเว้นเครดิตใน About)
    const { spawnSync } = require('child_process');
    const files = [...parts, 'table-web.js'].map((f) => path.join(ROOT, LIB.dir, f));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/wasm/table-app/brand-check.mjs'), ...files], { encoding: 'utf8' });
    expect(r.stderr + r.stdout).toContain('brand-check: ผ่าน');
    expect(r.status).toBe(0);
  });

  test('คอม: ขึ้นได้ ไม่มี error · iframe ส่ง fonts= · ไม่ออกเน็ต · ไทย/อังกฤษและสว่าง/มืดตามเว็บ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors, external } = await setup(context, page);
    const app = await boot(page);
    expect(app).toBeTruthy();
    const src = await page.locator('#craFrame').getAttribute('src');
    expect(src).toMatch(/fonts=\/vendor\/craft\/table-32d0ebf-4\//);
    expect(src).toContain('canvas=table_canvas');
    await expect(page.locator('#craOver')).toBeHidden();
    await expect(page.locator('#craOpen')).toBeEnabled();
    await expect(page.locator('#craPdf')).toBeEnabled();
    const box = await page.frameLocator('#craFrame').locator('canvas#table_canvas').boundingBox();
    expect(box && box.width).toBeGreaterThan(1000);
    expect(box && box.height).toBeGreaterThan(500);
    // ภาพไม่ว่างเปล่า (มีหลายสีบนจอ)
    await expect.poll(async () => {
      const shot = await page.locator('#craFrame').screenshot();
      const uniq = new Set();
      for (let i = 0; i < shot.length; i += 997) uniq.add(shot[i]);
      return uniq.size;
    }, { timeout: 30000 }).toBeGreaterThan(8);

    const lang = async () => { const u = (await ui(app)).ui; return [u.language, u.dark]; };
    await expect.poll(lang).toEqual(['th', false]);
    await expect(page.locator('h1')).toHaveText('งาน Excel');
    await page.evaluate(() => { window.OME_LANG.set('en'); window.OmeTheme.set('theme', 'dark'); });
    await expect.poll(lang).toEqual(['en', true]);
    await expect(page.locator('h1')).toHaveText('Excel');
    await expect(page.locator('#craPdf')).toContainText('Export PDF');
    await page.evaluate(() => { window.OME_LANG.set('th'); window.OmeTheme.set('theme', 'light'); });
    await expect.poll(lang).toEqual(['th', false]);
    expect(external.filter((h) => !/^fonts\./.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('เปิด .xlsx และ .csv จากปุ่ม "เปิดไฟล์" · ไทยครบ สูตรคำนวณ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const app = await boot(page);
    await expect(page.locator('#craOpen')).toBeEnabled();
    const chooser = page.waitForEvent('filechooser');
    await page.locator('#craOpen').click();
    await (await chooser).setFiles({ name: 'ยอดขาย.xlsx', mimeType: XLSX_MIME, buffer: sampleXlsx() });
    await expect.poll(async () => (await doc(app)).sheets[0].name, { timeout: 30000 }).toBe('ยอดขาย');
    expect((await cell(app, 'A2')).value).toBe('ปากกา');
    const d2 = await cell(app, 'D2');
    expect(d2.formula).toMatch(/B2\*C2/);
    expect(Number(d2.value)).toBe(36);
    expect(Number((await cell(app, 'D4')).value)).toBe(86);
    await expect(page.locator('#craRecentBtn')).toBeVisible();

    const chooser2 = page.waitForEvent('filechooser');
    await page.locator('#craOpen').click();
    await (await chooser2).setFiles({ name: 'คะแนน.csv', mimeType: 'text/csv', buffer: SAMPLE_CSV });
    await expect.poll(async () => (await cell(app, 'A2')).value, { timeout: 30000 }).toBe('สมชาย');
    expect(Number((await cell(app, 'B3')).value)).toBe(95);
    expect((await cell(app, 'A1')).value).toBe('ชื่อ');
    expect(errors).toEqual([]);
  });

  test('คลิกเลือกเซลล์ พิมพ์ค่าและสูตร Enter ได้ผลถูก · Ctrl+S ได้ .xlsx (PK) ที่อ่านกลับได้', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const app = await boot(page);
    await clickCell(page, app, 1, 1); // B2
    await typeIn(page, '6');
    await expect.poll(async () => (await doc(app)).activeCell).toBe('B3'); // Enter เลื่อนลงหนึ่งแถว
    await typeIn(page, '7');
    await clickCell(page, app, 2, 1); // C2
    await typeIn(page, '=B2*2+B3');
    await expect.poll(async () => Number((await cell(app, 'C2')).value)).toBe(19);
    expect((await cell(app, 'C2')).formula).toMatch(/B2\*2\+B3/);
    await clickCell(page, app, 0, 3); // A4 ข้อความไทย
    await typeIn(page, 'ทดสอบ');
    await expect.poll(async () => (await cell(app, 'A4')).value).toBe('ทดสอบ');
    // แก้ B2 แล้ว C2 คำนวณใหม่
    await clickCell(page, app, 1, 1);
    await typeIn(page, '10');
    await expect.poll(async () => Number((await cell(app, 'C2')).value)).toBe(27);
    await expect.poll(() => page.evaluate(() => window.__craftApp.isDirty())).toBe(true);

    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/\.xlsx$/);
    const saved = fs.readFileSync(await file.path());
    expect(saved.subarray(0, 2).toString('latin1')).toBe('PK');
    const wb = XLSX.read(saved, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    expect(ws.B2.v).toBe(10);
    expect(ws.C2.f.replace(/\s/g, '')).toBe('B2*2+B3');
    expect(ws.C2.v).toBe(27);
    expect(ws.A4.v).toBe('ทดสอบ');
    await expect.poll(() => page.evaluate(() => window.__craftApp.isDirty())).toBe(false);
    expect(errors).toEqual([]);
  });

  test('กู้งานอัตโนมัติ: แก้แล้วรีโหลด → ถามกู้คืน → ค่าที่แก้อยู่ครบ · บันทึกแล้วสำเนาหาย · กดทิ้งแล้วหาย', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    let app = await boot(page);
    await page.locator('#craFile').setInputFiles({ name: 'ยอดขาย.xlsx', mimeType: XLSX_MIME, buffer: sampleXlsx() });
    await expect.poll(async () => (await cell(app, 'A2')).value, { timeout: 30000 }).toBe('ปากกา');
    await run(app, 'cell.set', { cell: 'B3', input: '99' });
    await expect.poll(() => page.evaluate(() => window.__craftApp.isDirty())).toBe(true);
    await page.evaluate(() => window.__craftApp.autosaveNow());
    const row = await page.evaluate(async () => { const r = await window.__craftApp.autosaved(); return r && { name: r.name, head: String.fromCharCode.apply(null, new Uint8Array(r.bytes).subarray(0, 2)), n: r.bytes.byteLength }; });
    expect(row && row.head).toBe('PK');
    expect(row.n).toBeGreaterThan(1000);
    // รายการไฟล์ล่าสุดไม่ปนสำเนา
    expect(await page.evaluate(async () => (await window.__craftApp.recent()).map((x) => x.name))).toEqual(['ยอดขาย.xlsx']);

    await page.evaluate(() => { window.onbeforeunload = null; });
    page.on('dialog', (d) => d.accept().catch(() => {}));
    app = await boot(page);
    await expect(page.locator('#craRestore')).toHaveAttribute('open', '');
    await expect(page.locator('#craRestoreName')).toContainText('ยอดขาย');
    await page.locator('#craRestoreYes').click();
    await expect.poll(async () => Number((await cell(app, 'B3')).value), { timeout: 30000 }).toBe(99);
    expect(Number((await cell(app, 'D3')).value)).toBe(2475); // 99*25 คำนวณใหม่
    expect(await page.evaluate(() => window.__craftApp.isDirty())).toBe(true); // กู้แล้วยังถือว่าไม่บันทึก
    expect(await page.evaluate(async () => !!(await window.__craftApp.autosaved()))).toBe(true);

    // Ctrl+S = สำเนาหาย
    const fb = await page.locator('#craFrame').boundingBox();
    await page.mouse.click(fb.x + fb.width - 200, fb.y + fb.height - 200); // โฟกัสแอป (ไม่สนว่าเซลล์ไหน)
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    await dl;
    await expect.poll(() => page.evaluate(async () => !!(await window.__craftApp.autosaved()))).toBe(false);

    // กดทิ้ง: สร้างสำเนาใหม่ แล้วรีโหลดและทิ้ง
    await run(app, 'cell.set', { cell: 'B3', input: '5' });
    await page.evaluate(() => window.__craftApp.autosaveNow());
    expect(await page.evaluate(async () => !!(await window.__craftApp.autosaved()))).toBe(true);
    await page.evaluate(() => { window.onbeforeunload = null; });
    app = await boot(page);
    await expect(page.locator('#craRestore')).toHaveAttribute('open', '');
    await page.locator('#craRestoreNo').click();
    await expect(page.locator('#craRestore')).not.toHaveAttribute('open', '');
    await expect.poll(() => page.evaluate(async () => !!(await window.__craftApp.autosaved()))).toBe(false);
  });

  test('ส่งออก PDF: ได้ %PDF ชื่อ .pdf · ไทยไม่เป็นกล่อง (ฝังฟอนต์ Sarabun)', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const app = await boot(page);
    await run(app, 'cell.set', { cell: 'A1', input: 'ทดสอบส่งออก' });
    await run(app, 'cell.set', { cell: 'B1', input: '๑๒๓' });
    const dl = page.waitForEvent('download');
    await page.locator('#craPdf').click();
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/\.pdf$/);
    const bytes = fs.readFileSync(await file.path());
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(bytes.toString('latin1')).toMatch(/Sarabun/);
    expect(bytes.length).toBeGreaterThan(5000);
    await expect(page.locator('#craPdf')).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test('เปิดงานเดิม: ปุ่มซ่อนเมื่อไม่มีข้อมูล · มีข้อมูล → ชื่อชีต/ค่า/สูตรครบ · คีย์เดิมไม่เปลี่ยนแม้แต่ไบต์', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    // ไม่มีข้อมูลเดิม และชีตเริ่มต้นที่ว่าง → ไม่แสดง
    await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { try { localStorage.removeItem('tanot:sheet:autosave'); } catch (e) {} } });
    await page.goto('/excel-pro.html');
    await expect(page.locator('#epLegacy')).toBeHidden();
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify([{ name: 'Sheet1', order: 0, celldata: [] }])), LEGACY_KEY);
    await page.reload();
    await expect(page.locator('#epLegacy')).toBeHidden();

    const json = JSON.stringify(LEGACY);
    await page.evaluate(([k, v]) => { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k, v); }, [LEGACY_KEY, json]);
    const app = await boot(page);
    await expect(page.locator('#epLegacy')).toBeVisible();
    // แปลงเป็น .xlsx ที่อ่านได้ (ก่อนเปิดเข้าแอป)
    const info = await page.evaluate(() => { const b = window.__excelPro.toXlsx(window.__excelPro.readLegacy()); return Array.from(b); });
    const wb = XLSX.read(Buffer.from(info), { type: 'buffer' });
    expect(wb.SheetNames).toEqual(['ยอดขาย', 'Sheet2']);
    expect(wb.Sheets['ยอดขาย'].D2.f).toBe('B2*C2');
    expect(wb.Sheets['ยอดขาย']['!merges'].map((m) => XLSX.utils.encode_range(m))).toEqual(['D1:E1']);
    expect(wb.Sheets.Sheet2.A1.v).toBe('A & B');

    await page.locator('#epLegacy').click();
    await expect.poll(async () => (await doc(app)).sheets.map((s) => s.name), { timeout: 30000 }).toEqual(['ยอดขาย', 'Sheet2']);
    expect((await cell(app, 'A1')).value).toBe('สินค้า');
    const d2 = await cell(app, 'D2');
    expect(d2.formula).toMatch(/B2\*C2/);
    expect(Number(d2.value)).toBe(36);
    const d3 = await cell(app, 'D3');
    expect(d3.formula).toMatch(/SUM\(B2:B3\)/);
    expect(Number(d3.value)).toBe(7);
    expect(await page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY)).toBe(json); // ไม่เปลี่ยนแม้แต่ไบต์
    expect(await page.evaluate(() => localStorage.length && Object.keys(localStorage).filter((k) => /sheet/.test(k)))).toEqual([LEGACY_KEY]);
    await page.waitForTimeout(500);
    expect(await page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY)).toBe(json);
  });

  // Google ปลอม: ลงชื่อเข้าใช้ + Drive API v3 · files = ไฟล์ใน Drive · ไม่ใช้บัญชีจริง
  async function fakeDrive(context, seedName, seedBytes) {
    const files = { driveSeed: { name: seedName, v: 1, bytes: seedBytes } }; const calls = []; let n = 0; const oauth = [];
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Location' };
    await context.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({
      contentType: 'text/javascript',
      body: 'window.google={accounts:{oauth2:{initTokenClient:(o)=>({requestAccessToken(){window.__oauth=[o.client_id,o.scope];setTimeout(()=>o.callback({access_token:"tok",expires_in:3600}),20)}})}}};',
    }));
    await context.route('https://www.googleapis.com/**', async (r) => {
      const q = r.request(); const u = new URL(q.url()); const body = q.postDataBuffer() || Buffer.alloc(0);
      const json = (o, h) => r.fulfill({ headers: { ...cors, ...h }, contentType: 'application/json', body: JSON.stringify(o) });
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const type = u.searchParams.get('uploadType');
      calls.push(q.method() + (type ? ' ' + type : '') + (u.searchParams.get('alt') ? ' ' + u.searchParams.get('alt') : ''));
      if (q.method() !== 'PUT') expect(q.headers().authorization).toBe('Bearer tok');
      const last = u.pathname.split('/').pop();
      if (q.method() === 'POST' && type === 'multipart') {
        const id = 'driveFile' + (++n);
        files[id] = { name: /"name":"([^"]+)"/.exec(body.toString('utf8'))[1], v: 1, bytes: body.subarray(body.indexOf('PK\x03\x04')) };
        return json({ id });
      }
      if (last === 'files') return json({ files: Object.entries(files).map(([id, f]) => ({ id, name: f.name, modifiedTime: '2026-12-01T00:00:00Z', size: String(f.bytes.length) })) });
      const f = files[last];
      if (!f) return r.fulfill({ status: 404, headers: cors, body: '{}' });
      if (q.method() === 'PATCH') { f.bytes = body; f.v += 1; return json({ version: String(f.v) }); }
      if (u.searchParams.get('alt') === 'media') return r.fulfill({ headers: cors, body: f.bytes });
      return json({ version: String(f.v), name: f.name });
    });
    return { files, calls, oauth };
  }

  test('Google Drive (จำลอง): เชื่อมต่อ → เห็นรายการ → เปิด → แก้ → Ctrl+S ทับไฟล์เดิม · ไม่ใช้บัญชีจริง', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const buf = sampleXlsx();
    const drive = await fakeDrive(context, 'จาก Drive.xlsx', buf);
    const app = await boot(page);
    const click = async (x, y, ms = 1200) => { await page.mouse.move(x, y); await page.waitForTimeout(200); await page.mouse.click(x, y); await page.waitForTimeout(ms); };
    await click(41, 159); // ไฟล์
    await click(60, 254); // เปิด
    await click(699, 396, 2500); // เชื่อมต่อ Google Drive
    const oauth = await app.evaluate(() => window.__oauth);
    expect(oauth[0]).toMatch(/\.apps\.googleusercontent\.com$/);
    expect(oauth[1]).toContain('drive.file');
    await click(723, 372, 2500); // เลือกไฟล์จาก Google Drive…
    expect(drive.calls.some((c) => c.startsWith('GET'))).toBe(true); // ขอรายการไฟล์
    if (process.env.EXCEL_PRO_SHOTS) await page.screenshot({ path: path.join(process.env.EXCEL_PRO_SHOTS, 'excel-pro-drive-list.png') });
    await click(679, 429, 3000); // แถวแรกของรายการ
    await expect.poll(async () => (await cell(app, 'A2')).value, { timeout: 20000 }).toBe('ปากกา');
    expect(drive.calls).toContain('GET media');
    await run(app, 'cell.set', { cell: 'B2', input: '50' });
    const fb = await page.locator('#craFrame').boundingBox();
    await page.mouse.click(fb.x + fb.width - 200, fb.y + fb.height - 200); // โฟกัสแอป
    await page.keyboard.press('Control+s');
    await expect.poll(() => drive.calls.filter((c) => c === 'PATCH media').length, { timeout: 20000 }).toBe(1);
    expect(drive.files.driveSeed.bytes.subarray(0, 2).toString('latin1')).toBe('PK');
    const ws = XLSX.read(drive.files.driveSeed.bytes, { type: 'buffer' }).Sheets['ยอดขาย'];
    expect(ws.B2.v).toBe(50);
    expect(errors.filter((e) => !/googleapis|gsi/.test(e))).toEqual([]);
  });
});

// จอแคบ/สัมผัส: ริบบอนหุบ · แตะเลือกเซลล์ได้ที่ DPR สูง (craft-frame แก้ devicePixelContentBoxSize ของจอจำลอง)
for (const vp of [{ w: 390, h: 844, dpr: 3 }, { w: 768, h: 1024, dpr: 2 }]) {
  test.describe('จอ ' + vp.w, () => {
    test.setTimeout(240000);
    test.use({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.dpr, hasTouch: true, isMobile: true });
    test('ริบบอนหุบ · แตะเลือกเซลล์ · พิมพ์สูตรได้ · แถบหัวไม่ล้น', async ({ context, page }) => {
      const { errors } = await setup(context, page);
      const app = await boot(page);
      await expect.poll(async () => (await ui(app)).ui.ribbonCollapsed, { timeout: 15000 }).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const grid = (await ui(app)).grid;
      expect(grid[3]).toBeGreaterThan(vp.h * 0.5); // ตารางได้พื้นที่เกินครึ่งจอ
      await clickCell(page, app, 2, 3, true); // C4 ด้วยการแตะ
      await page.keyboard.type('=4*5', { delay: 20 });
      await page.keyboard.press('Enter');
      await expect.poll(async () => Number((await cell(app, 'C4')).value), { timeout: 8000 }).toBe(20);
      if (vp.w <= 700) {
        const bar = await page.locator('.cra-bar').boundingBox();
        expect(bar.width).toBeLessThanOrEqual(vp.w + 1);
        for (const id of ['#craOpen', '#craPdf']) { const b = await page.locator(id).boundingBox(); expect(b.x + b.width).toBeLessThanOrEqual(vp.w + 1); expect(b.width).toBeGreaterThanOrEqual(40); }
      }
      expect(errors).toEqual([]);
    });
  });
}

// iPhone (จอ < 600pt ในแอป): แถบปุ่มแถวเดียวล่างจอแทนริบบอน/แถบสถานะ (แพตช์ 140-web-phone) แบบงาน Word
test.describe('จอสัมผัส iPhone', () => {
  test.setTimeout(240000);
  test('แถบปุ่มแถวเดียวล่างจอ ไม่มีริบบอนเต็ม · ^ กาง/หุบแตะเดียว · แตะเลือกเซลล์ + พิมพ์ · ตัวหนาจากแถบ · แตะเซลล์ซ้ำ/ช่องสูตร = แป้นพิมพ์ขึ้น · ปัด = เลื่อน · เต็มจอไม่ใช้ Fullscreen API', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 393, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    // iPhone ไม่มี Fullscreen API ให้หน้าเว็บ
    await page.addInitScript(() => { for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(document, k, { get: () => false }); });
    // iOS เปิดแป้นพิมพ์เฉพาะเมื่อช่องรับข้อความได้ focus ในตัวรับ touchend เอง (ไม่ใช่เฟรมถัดไปของแอป):
    // จด focus ของ INPUT ที่เกิดก่อน requestAnimationFrame แรกหลัง touchend (ผูกก่อน craft-touch.js)
    await page.addInitScript(() => {
      let inTap = false;
      window.__keysInTap = 0;
      addEventListener('touchend', () => { inTap = true; requestAnimationFrame(() => { inTap = false; }); }, true);
      addEventListener('focusin', (e) => { if (inTap && e.target.tagName === 'INPUT') window.__keysInTap++; }, true);
    });
    const { errors } = await setup(context, page);
    const app = await boot(page);
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const f = await page.locator('#craFrame').boundingBox();
    expect(Math.abs(f.y + f.height - 700)).toBeLessThan(2); // แอปถึงขอบล่าง
    const barY = f.y + f.height - 26; // กลางแถบล่าง (สูง 52)
    const g0 = (await ui(app)).grid;
    // ไม่มีริบบอนเต็มด้านบน: ตารางเริ่มใต้แถบชื่อ + แถบสูตรเท่านั้น และกินพื้นที่เกือบทั้งจอ
    expect(g0[1]).toBeLessThan(110);
    expect(g0[3]).toBeGreaterThan(f.height * 0.6);
    const tap = async (x, y) => { await page.touchscreen.tap(x, y); await page.waitForTimeout(700); };

    // ^ (ปุ่มขวาสุด) กางการ์ดริบบอนเหนือแถบ — ตารางเตี้ยลง · แตะซ้ำหุบคืนเท่าเดิม
    await tap(f.x + f.width - 25, barY);
    await expect.poll(async () => (await ui(app)).grid[3], { timeout: 5000 }).toBeLessThan(g0[3] - 60);
    await tap(f.x + f.width - 25, barY);
    await expect.poll(async () => (await ui(app)).grid[3], { timeout: 5000 }).toBe(g0[3]);

    await clickCell(page, app, 2, 3, true); // C4 ด้วยการแตะ
    await page.keyboard.type('=4*5', { delay: 20 });
    await page.keyboard.press('Enter');
    await expect.poll(async () => Number((await cell(app, 'C4')).value), { timeout: 8000 }).toBe(20);
    await page.waitForTimeout(800); // แตะทันทีหลัง Enter = นับเป็นแตะซ้อน
    await clickCell(page, app, 2, 3, true);
    await tap(f.x + 4 + 21, barY); // ปุ่มแรกของแท็บหน้าแรก = ตัวหนา
    await expect.poll(async () => !!(await cell(app, 'C4')).style.font.bold, { timeout: 5000 }).toBe(true);

    // แตะเซลล์ที่เลือกอยู่อีกครั้ง = แก้เซลล์ + แป้นพิมพ์ขึ้นในการแตะนั้น · แตะช่องสูตร = พิมพ์ในช่องสูตร
    const zones = async () => (await ui(app)).keyZones;
    const keys0 = await app.evaluate(() => window.__keysInTap);
    const at = (z) => [f.x + z[0] + Math.min(20, z[2] / 2), f.y + z[1] + z[3] / 2];
    const zc = (await zones()).at(-1); // เซลล์ที่เลือกอยู่ = C4
    await tap(...at(zc));
    await expect.poll(async () => !!(await ui(app)).editor, { timeout: 5000 }).toBe(true);
    expect(await app.evaluate(() => window.__keysInTap)).toBeGreaterThan(keys0);
    expect(await app.evaluate(() => document.activeElement.tagName)).toBe('INPUT');
    await page.keyboard.type('7', { delay: 20 });
    await page.keyboard.press('Enter');
    await expect.poll(async () => Number((await cell(app, 'C4')).value), { timeout: 8000 }).toBe(228); // แก้ต่อท้ายสูตรเดิม =4*5 → =4*57
    await page.waitForTimeout(800);
    await clickCell(page, app, 2, 3, true);
    const keys1 = await app.evaluate(() => window.__keysInTap);
    const zf = (await zones())[1]; // ช่องสูตร (ลำดับ: ช่องชื่อ, ช่องสูตร, เซลล์)
    expect(zf[1]).toBeLessThan(g0[1]);
    await tap(...at(zf));
    expect(await app.evaluate(() => window.__keysInTap)).toBeGreaterThan(keys1);
    await page.keyboard.press('End');
    await page.keyboard.type('5', { delay: 20 });
    await page.keyboard.press('Enter');
    await expect.poll(async () => Number((await cell(app, 'C4')).value), { timeout: 8000 }).toBe(2300); // =4*57 → =4*575
    await page.waitForTimeout(800);
    await clickCell(page, app, 2, 3, true);

    // ปัดขึ้นบนตาราง = เลื่อน (ไม่กลายเป็นลากเลือก)
    const s0 = (await ui(app)).scroll[1];
    const cdp = await context.newCDPSession(page);
    const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([px, py], id) => ({ x: px, y: py, id })) });
    await fire('touchStart', [[200, 520]]);
    for (let i = 1; i <= 10; i++) { await fire('touchMove', [[200, 520 - 25 * i]]); await page.waitForTimeout(16); }
    await fire('touchEnd', []);
    await expect.poll(async () => (await ui(app)).scroll[1], { timeout: 5000 }).toBeGreaterThan(s0 + 50);
    expect((await doc(app)).activeCell).toBe('C4');

    await page.locator('#craFull').tap();
    await expect(page.locator('.ome-nav')).toBeHidden();
    await expect(page.locator('#craFull')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#craFull').tap();
    await expect(page.locator('.ome-nav')).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });
});
