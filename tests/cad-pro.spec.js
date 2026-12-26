// @ts-check
// โปรแกรมเขียนแบบ 2 มิติ (cad-pro.html + craft-app.js) — CADCraft แบบโปรแกรมเต็ม wasm ตัวจริงใน vendor/craft/cadcraft-app-*
// (build จาก tools/wasm/cadcraft-app) · DXF สร้างในเทสต์ — ห้ามใช้ไฟล์ของเจ้าของ
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor/craft/manifest.json'), 'utf8'));
const LIB = MAN.libs['cadcraft-app'];
const WASM_RE = /\/vendor\/craft\/cadcraft-app-[^/]+\/cadcraft_app_bg(\.\d+)?\.wasm$/;
const PARTS = LIB && LIB.wasm ? LIB.wasm.parts : ['cadcraft_app_bg.wasm'];
const WASM_BYTES = LIB && LIB.wasm ? LIB.wasm.bytes : LIB && LIB.files['cadcraft_app_bg.wasm'].bytes;

/* DXF R12 ASCII เล็กๆ: เส้น 2 เส้น วงกลม และข้อความไทย (TEXT + MTEXT) — UTF-8 + $DWGCODEPAGE ANSI_874 ไม่ใช้ (ข้อความเป็น \U+ ของ DXF) */
function thaiEsc(s) { return [...s].map((c) => (c.charCodeAt(0) > 127 ? '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') : c)).join(''); }
function sampleDxf() {
  const g = (code, v) => `${code}\n${v}\n`;
  let s = g(0, 'SECTION') + g(2, 'HEADER') + g(9, '$ACADVER') + g(1, 'AC1009') + g(0, 'ENDSEC');
  s += g(0, 'SECTION') + g(2, 'ENTITIES');
  s += g(0, 'LINE') + g(8, '0') + g(10, 0) + g(20, 0) + g(30, 0) + g(11, 100) + g(21, 0) + g(31, 0);
  s += g(0, 'LINE') + g(8, '0') + g(10, 100) + g(20, 0) + g(30, 0) + g(11, 100) + g(21, 60) + g(31, 0);
  s += g(0, 'CIRCLE') + g(8, '0') + g(10, 50) + g(20, 30) + g(30, 0) + g(40, 15);
  s += g(0, 'TEXT') + g(8, '0') + g(10, 5) + g(20, 70) + g(30, 0) + g(40, 6) + g(1, thaiEsc('ห้องนอน กว้าง 3.5 ม.'));
  s += g(0, 'MTEXT') + g(8, '0') + g(10, 5) + g(20, 90) + g(30, 0) + g(40, 5) + g(41, 80) + g(1, thaiEsc('แบบทดสอบ: น้ำ ผู้ใหญ่ กำแพง'));
  s += g(0, 'ENDSEC') + g(0, 'EOF');
  return Buffer.from(s, 'utf8');
}

async function setup(context, page, { wasm = 'ok' } = {}) {
  const errors = [];
  const wasmHits = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text()); });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (WASM_RE.test(u.pathname)) {
      wasmHits.push(u.pathname);
      if (wasm === '404') return route.fulfill({ status: 404, body: '' });
      if (wasm === 'bad') return route.fulfill({ status: 200, contentType: 'application/wasm', body: Buffer.from('not the wasm') });
    }
    if (u.hostname === 'localhost' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    return route.abort('internetdisconnected');
  });
  return { errors, wasmHits };
}

async function ready(page) {
  await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 150000 });
  const app = page.frame({ url: /craft-frame\.html\?id=cadcraft&host=parent&canvas=cadcraft_canvas(&webgl)?$/ }); // &webgl = เครื่องที่ WebGPU สร้าง device ไม่ได้ (craft-app.js gpuBroken)
  expect(app).toBeTruthy();
  return app;
}

test.describe('โปรแกรมเขียนแบบ 2 มิติ (CADCraft ตัวจริง)', () => {
  test.setTimeout(120000);

  test('manifest: ไฟล์ตรง sha256 · ≤ 25 MiB · license + OFL ฟอนต์ไทย · glue ไม่ import ไฟล์อื่น · ไม่มีลิงก์ ArtCraft', async () => {
    expect(LIB, 'libs["cadcraft-app"]').toBeTruthy();
    for (const [f, m] of Object.entries(LIB.files)) {
      const b = fs.readFileSync(path.join(ROOT, LIB.dir, f));
      expect(crypto.createHash('sha256').update(b).digest('hex'), f).toBe(m.sha256);
      expect(b.length, f).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
    expect(Object.keys(LIB.files)).toEqual(expect.arrayContaining(['cadcraft_app.js', 'LICENSE-MIT', 'NOTICE.txt', 'THIRD-PARTY.txt', 'OFL-noto-sans-thai.txt', ...PARTS]));
    const whole = Buffer.concat(PARTS.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(whole.length).toBe(WASM_BYTES);
    if (LIB.wasm) expect(crypto.createHash('sha256').update(whole).digest('hex')).toBe(LIB.wasm.sha256);
    expect(whole.subarray(0, 4).toString('hex')).toBe('0061736d');
    expect(whole.toString('latin1')).not.toMatch(/getartcraft|discord\.gg/i);
    const glue = fs.readFileSync(path.join(ROOT, LIB.dir, 'cadcraft_app.js'), 'utf8');
    expect(glue).not.toMatch(/^\s*import\s.+from\s/m);
    // ซ่อน DWG: ตัวเลือกไฟล์รับแค่ .dxf/.pdf/.shx
    expect(whole.toString('latin1')).toContain('.dxf,.pdf,.shx');
    expect(whole.toString('latin1')).not.toMatch(/\.dxf,[.\w,]*\.dwg/);
  });

  test('คอม: แอปขึ้น · เปิด DXF ไทยได้ · ธีมสดตามเว็บ · บันทึก = ดาวน์โหลด .dxf · ไฟล์ล่าสุด · ไม่มี error · ไม่ออกเน็ต', async ({ context, page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors, wasmHits } = await setup(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    expect(wasmHits.length).toBe(PARTS.length);
    // ไม่มีแถบท้ายจอ: แอปลงไปถึงขอบล่างของหน้าต่าง สถานะอยู่บนแถบหัว
    const frame = await page.locator('#craFrame').boundingBox();
    expect(frame && frame.y + frame.height).toBeCloseTo(800, 0);
    await expect(page.locator('.cra-bar #craStatus')).toBeVisible();
    await expect(page.locator('#craOver')).toBeHidden();
    await expect(page.locator('#craOpen')).toBeEnabled();
    await expect(page.locator('#craRecent')).not.toHaveAttribute('open', ''); // ยังไม่มีไฟล์ล่าสุด = ไม่เปิดเอง
    const box = await page.frameLocator('#craFrame').locator('canvas#cadcraft_canvas').boundingBox();
    expect(box && box.width).toBeGreaterThan(1000);

    // ธีม: เริ่มตามเว็บ (สว่าง) แล้วสลับสดเป็นมืดโดยไม่โหลดใหม่
    const theme = () => app.evaluate(() => window.cadcraft.execute('ui.theme', {}));
    await expect.poll(async () => (await theme()).theme).toBe('light');
    await page.evaluate(() => window.OmeTheme.set('theme', 'dark'));
    await expect.poll(async () => (await theme()).theme).toBe('dark');
    await page.evaluate(() => window.OmeTheme.set('theme', 'light'));
    await expect.poll(async () => (await theme()).theme).toBe('light');

    // เปิด DXF จากเครื่อง → แอปมีแบบ 5 ชิ้น
    const dxf = sampleDxf();
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: dxf });
    const inspect = () => app.evaluate(() => window.cadcraft.docInspect().catch(() => null));
    await expect.poll(async () => { const d = await inspect(); return d && d.entityCount; }, { timeout: 30000 }).toBe(5);
    const doc = await inspect();
    expect(doc.counts).toEqual({ Circle: 1, Line: 2, MText: 1, Text: 1 });
    // ไฟล์ที่เปิดผ่านหน้า (ยังไม่บันทึก) ต้องอยู่ในไฟล์ล่าสุดแล้ว — ไบต์ถูกโอนเข้า iframe จึงต้องคัดลอกก่อน
    await expect.poll(() => page.evaluate(() => window.__craftApp.recent().then((l) => l.map((r) => r.name + ':' + (r.size > 0))))).toContain('plan.dxf:true');
    // ข้อความไทยผ่าน \U+ ของ DXF ถูกอ่านเป็นอักษรไทย (สระ/วรรณยุกต์ซ้อน, ำ)
    expect(doc.entities.map((e) => e.geometry.value || e.geometry.contents).filter(Boolean)).toEqual(['ห้องนอน กว้าง 3.5 ม.', 'แบบทดสอบ: น้ำ ผู้ใหญ่ กำแพง']);
    await app.evaluate(() => window.cadcraft.execute('zoom', { option: 'extents' }).catch(() => null));
    await page.locator('#craFrame').screenshot({ path: testInfo.outputPath('cad-pro-thai.png') });

    // บันทึก (qsave) = แอปส่ง cadcraft:save → ดาวน์โหลด .dxf ในเครื่อง
    const dl = page.waitForEvent('download');
    // รุ่นเว็บไม่มี DWG: ตั้งรูปแบบบันทึกเป็น dwg ไม่ได้ + ไม่มีคำสั่งเมนู ui.saveformat.dwg
    const dwg = await app.evaluate(() => window.cadcraft.execute('ui.saveformat', { format: 'dwg' }).then(() => 'ok', (e) => String(e)));
    expect(dwg).toMatch(/unknown save format/);
    const cmds = JSON.stringify(await app.evaluate(() => window.cadcraft.commands()));
    expect(cmds).not.toContain('DWG Reference');
    // บันทึกแบบผู้ใช้: คลิกในแอปแล้ว Ctrl+S (แบบที่ยังไม่เคยบันทึก = แอปใช้ชื่อเดิม plan.dxf)
    await page.locator('#craFrame').click({ position: { x: 700, y: 420 } });
    await page.keyboard.press('Control+s');
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/\.dxf$/);
    const saved = fs.readFileSync(await file.path(), 'latin1');
    expect(saved).toContain('SECTION');

    // ไฟล์ล่าสุด: โหลดหน้าใหม่ → รายการเปิดเองพร้อมไฟล์ที่เปิด · ลบได้
    await expect.poll(() => page.evaluate(() => window.__craftApp.recent().then((l) => l.map((r) => r.name)))).toContain('plan.dxf');
    await page.reload();
    await ready(page);
    await expect(page.locator('#craRecent')).toHaveAttribute('open', '');
    await expect(page.locator('#craRecentList')).toContainText('plan.dxf');
    const n = await page.locator('#craRecentList li').count();
    await page.locator('#craRecentList li').first().getByRole('button', { name: /plan\.dxf/ }).click();
    await expect(page.locator('#craRecentList li')).toHaveCount(n - 1);
    expect(errors).toEqual([]);
  });

  test('ลากไฟล์มาวางบนหน้า = เปิดไฟล์', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    await app.evaluate(() => {
      window.__opened = [];
      window.addEventListener('message', (e) => { if (e.data && e.data.type === 'cadcraft:open') window.__opened.push(e.data.name); });
    });
    const b64 = sampleDxf().toString('base64');
    await page.evaluate((b) => {
      const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'drop.dxf'));
      document.querySelector('.cra-bar').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, b64);
    await expect.poll(() => app.evaluate(() => window.__opened)).toEqual(['drop.dxf']);
  });

  test('มือถือ 390: ไม่โหลดเอง · ลิงก์หน้า CAD แบบง่าย + ปุ่มโปรแกรมเต็มบอก MB', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { wasmHits } = await setup(context, page, { wasm: '404' });
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    const mb = ((LIB.files['cadcraft_app.js'].brotli + LIB.wasm.brotli) / 1048576).toFixed(1); // ขนาดที่ดาวน์โหลดจริง (บีบอัด)
    await expect(page.locator('#craSimple')).toBeVisible();
    await expect(page.locator('#craSimple')).toHaveAttribute('href', 'cad.html');
    await expect(page.locator('#craGo')).toContainText(mb + ' MB');
    expect(wasmHits).toEqual([]);
    expect(await page.locator('#craFrame').getAttribute('src')).toBeNull();
    await page.locator('#craGo').click();
    await expect(page.locator('#craErr')).toBeVisible();
  });

  test('แท็บเล็ต 820 แนวตั้ง: บอก MB + ปุ่มเปิดต่อ (ใช้แนวตั้งได้ ไม่แนะนำหมุนจอ) · ไม่มีลิงก์หน้าแบบง่าย', async ({ context, page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    const { wasmHits } = await setup(context, page, { wasm: '404' });
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    await expect(page.locator('#craGateText')).toContainText('MB');
    await expect(page.locator('#craGateHint')).toBeHidden();
    await expect(page.locator('#craSimple')).toBeHidden();
    await expect(page.locator('#craGo')).toHaveClass(/primary/);
    expect(wasmHits).toEqual([]);
  });

  test('wasm 404 = ข้อความ th/en + ลองใหม่ + problem log', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page, { wasm: '404' });
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craErrText')).toContainText('ไม่พบไฟล์ของเครื่องมือนี้');
    await expect(page.locator('#craRetry')).toBeVisible();
    const log = await page.evaluate(() => localStorage.getItem('tanot:media:log') || '');
    expect(log).toContain('cadcraft-app/' + PARTS[0]);
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('#craErrText')).toContainText('were not found');
    await expect(page.locator('h1')).toHaveText('Plano');
  });

  test('ปุ่มเต็มจอ: แอปขยายเต็มจอ (ไม่มีแถบเมนูเว็บ) · กดซ้ำ/ออกแล้วปุ่มกลับเป็นเต็มจอ · EN', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/cad-pro.html');
    await ready(page);
    const btn = page.locator('#craFull');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveText('เต็มจอ');
    await btn.click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement && document.fullscreenElement.className)).toBe('cra-stage');
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => document.exitFullscreen());
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(btn).toHaveText('Full screen');
  });

  test('เมนูภาษาไทยตามเว็บ: เริ่มเป็นไทย · สลับสด th → en → th · คำแปลไทยอยู่ใน wasm', async ({ context, page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    const lang = () => app.evaluate(() => window.cadcraft.execute('options', {}).then((r) => r.interfaceLanguage));
    await expect.poll(lang).toBe('th');
    // รายการคำสั่งของแอปยังเป็นชื่ออังกฤษ (id ของคำสั่งไม่แปล)
    expect(JSON.stringify(await app.evaluate(() => window.cadcraft.commands()))).toContain('"line"');
    await page.locator('#craFrame').screenshot({ path: testInfo.outputPath('cad-pro-th.png') });
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect.poll(lang).toBe('en');
    await page.evaluate(() => window.OME_LANG.set('th'));
    await expect.poll(lang).toBe('th');
    expect(errors).toEqual([]);
  });

  test('th.tsv: ทุกแถวมี 3 คอลัมน์ · {ตัวแปร} และ ... ตรงต้นฉบับ · ฝังใน wasm', async () => {
    const tsv = fs.readFileSync(path.join(ROOT, 'tools/wasm/cadcraft-app/patches/0002-thai-interface.patch'), 'utf8')
      .split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
    const rows = tsv.filter((l) => /^(|menu|@plural)\t[^\t]+\t[^\t]+$/.test(l));
    expect(rows.length).toBeGreaterThan(1400);
    const ph = (s) => (s.match(/\{[^}]*\}/g) || []).sort().join();
    for (const r of rows) {
      const [, en, th] = r.split('\t');
      expect(ph(th), en).toBe(ph(en));
      expect(/(\.\.\.|…)$/.test(th), en).toBe(/(\.\.\.|…)$/.test(en));
      expect(th, en).not.toMatch(/ArtCraft|Discord/i);
    }
    const whole = Buffer.concat(PARTS.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f)))).toString('utf8');
    expect(whole).toContain('ระบุจุดแรก');
    expect(whole).toContain('จัดการคุณสมบัติเลเยอร์');
  });

  test('ปุ่มเต็มจอไม่แสดงก่อนแอปพร้อม (มือถือ/ล้ม)', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setup(context, page, { wasm: '404' });
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    await expect(page.locator('#craFull')).toBeHidden();
    await expect(page.locator('#craRecentBtn')).toBeHidden();
  });

  test('wasm ไม่ตรง sha256 = integrity', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page, { wasm: 'bad' });
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craErrText')).toContainText('เสียหายหรือไม่ครบ');
  });
});

/* ── ส่งแบบข้ามหน้า cad.html ↔ cad-pro.html (craft-xfer.js: IndexedDB ชั่วคราวในเครื่อง ไม่ออกเน็ต) ── */
test.describe('ส่งแบบข้ามหน้า cad ↔ โปรแกรมเต็ม', () => {
  test.setTimeout(150000);

  /* cad.html ต้องการ jsPDF จาก jsDelivr → คืน JS ว่างแทนการบล็อก (เหมือน cad-dxf.spec.js) */
  async function setupBoth(context, page, opts) {
    const r = await setup(context, page, opts);
    await context.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
    return r;
  }
  const SEED = {
    entities: [
      { id: 'a1', type: 'line', layer: '0', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } },
      { id: 'a2', type: 'circle', layer: '0', center: { x: 50, y: 30 }, radius: 15 },
      { id: 'a3', type: 'text', layer: '0', p: { x: 5, y: 70 }, text: 'ห้องนอน กว้าง 3.5 ม.', height: 6 }
    ]
  };
  const seedDraft = (page) => page.addInitScript((d) => { if (!localStorage.getItem('tanot:cad:autosave')) localStorage.setItem('tanot:cad:autosave', JSON.stringify(d)); }, SEED);
  /* แถว xfer ใน IndexedDB (ไม่มี = null) — อ่านตรงๆ ไม่ผ่าน take() เพราะ take() ลบทิ้ง */
  const peekXfer = (page) => page.evaluate(() => new Promise((resolve) => {
    const rq = indexedDB.open('tanot-craft-recent', 1);
    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains('files')) rq.result.createObjectStore('files', { keyPath: 'id' }); };
    rq.onsuccess = () => {
      const g = rq.result.transaction('files').objectStore('files').get('xfer|handoff');
      g.onsuccess = () => { rq.result.close(); resolve(g.result ? { name: g.result.name, size: g.result.size } : null); };
    };
  }));
  const texts = (d) => d.entities.map((e) => e.geometry.value || e.geometry.contents).filter(Boolean);

  test('cad.html → โปรแกรมเต็ม: ปุ่มส่งแบบ (เส้น/วงกลม/ข้อความไทย) · อ่านแล้วลบ · พารามิเตอร์หาย · เข้าไฟล์ล่าสุด · ไม่ออกเน็ต', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors, wasmHits } = await setupBoth(context, page);
    await seedDraft(page);
    await page.goto('/cad.html');
    await expect(page.locator('#statCount')).toHaveText('3');
    expect(wasmHits).toEqual([]); // cad.html เองไม่โหลดโปรแกรมเต็ม
    await page.locator('#fileMenuBtn').click();
    await page.locator('#openProBtn').click();
    await page.waitForURL(/cad-pro\.html\?from=cad/);
    const app = await ready(page);
    await expect.poll(async () => { const d = await app.evaluate(() => window.cadcraft.docInspect().catch(() => null)); return d && d.entityCount; }, { timeout: 30000 }).toBe(3);
    const d = await app.evaluate(() => window.cadcraft.docInspect());
    expect(d.counts).toEqual({ Circle: 1, Line: 1, Text: 1 });
    expect(texts(d)).toEqual(['ห้องนอน กว้าง 3.5 ม.']);
    await expect.poll(() => page.url()).not.toContain('from=');
    expect(await peekXfer(page)).toBeNull(); // อ่านแล้วลบ
    await expect.poll(() => page.evaluate(() => window.__craftApp.recent().then((l) => l.map((r) => r.name)))).toContainEqual(expect.stringMatching(/^tanot-cad-.*\.dxf$/));
    // แถว xfer ไม่ปนในรายการไฟล์ล่าสุดของแอป
    expect(await page.evaluate(() => window.__craftApp.recent().then((l) => l.some((r) => r.id === 'xfer|handoff')))).toBe(false);
    expect(errors).toEqual([]);
  });

  test('โปรแกรมเต็ม → cad.html: ปุ่มส่งแบบที่เปิดอยู่ → importDXF เดิม (ต่อท้าย · ข้อความไทยครบ) · พารามิเตอร์หาย · ไม่ทิ้งแถว', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setupBoth(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    await expect(page.locator('#craSend')).toBeVisible();
    await expect(page.locator('#craSend')).toContainText('ส่งไปแก้ในหน้า CAD');
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => { const d = await app.evaluate(() => window.cadcraft.docInspect().catch(() => null)); return d && d.entityCount; }, { timeout: 30000 }).toBe(5);
    const before = await app.evaluate(() => window.cadcraft.docInspect().then((d) => ({ dirty: d.dirty, title: d.title })));
    await page.locator('#craSend').click();
    await page.waitForURL(/cad\.html\?import=pro/);
    const dlg = page.locator('dialog.dialog[open]');
    await expect(dlg).toBeVisible({ timeout: 30000 });
    expect(await dlg.locator('.dialog-msg').textContent()).toContain('นำเข้า 5 เอนทิตี้');
    await dlg.locator('.btn.primary').click();
    await expect(page.locator('#statCount')).toHaveText('5');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:cad:autosave') || '{"entities":[]}'));
    await expect.poll(async () => (await saved()).entities.length).toBe(5);
    expect((await saved()).entities.filter((e) => e.type === 'text').map((e) => e.text).sort()).toEqual(['ห้องนอน กว้าง 3.5 ม.', 'แบบทดสอบ: น้ำ ผู้ใหญ่ กำแพง'].sort());
    expect(page.url()).not.toContain('import=');
    expect(await peekXfer(page)).toBeNull();
    // แอปไม่ถูกแตะ: ส่งออกไม่เปลี่ยนชื่อ/สถานะเอกสาร → กลับไปหน้าโปรแกรมเต็มแล้วแบบอยู่ในไฟล์ล่าสุด
    expect(before.title).toBe('plan.dxf');
    await page.goto('/cad-pro.html');
    await ready(page);
    await expect(page.locator('#craRecent')).toHaveAttribute('open', '');
    await expect(page.locator('#craRecentList')).toContainText('plan.dxf');
    expect(errors).toEqual([]);
  });

  test('ไม่มีแบบให้ส่ง: cad.html = ข้อความ (อยู่หน้าเดิม) · โปรแกรมเต็ม = toast (ปุ่มกดใหม่ได้)', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setupBoth(context, page);
    await page.goto('/cad.html');
    await page.locator('#fileMenuBtn').click();
    await page.locator('#openProBtn').click();
    const dlg = page.locator('dialog.dialog[open]');
    await expect(dlg.locator('.dialog-msg')).toContainText('ยังไม่มีเอนทิตี้ให้ส่งออก');
    await dlg.locator('.btn.primary').click();
    expect(page.url()).toMatch(/\/cad\.html(#.*)?$/);
    expect(await peekXfer(page)).toBeNull();

    await page.goto('/cad-pro.html');
    await ready(page);
    await page.locator('#craSend').click();
    await expect(page.locator('.toast-region .toast, [role=status].toast').filter({ hasText: 'ยังไม่มีแบบให้ส่ง' })).toBeVisible();
    await expect(page.locator('#craSend')).toBeEnabled();
    expect(page.url()).toMatch(/\/cad-pro\.html$/);
    expect(await peekXfer(page)).toBeNull();
  });

  test('ไฟล์ใหญ่เกินเพดาน = ข้อความ ไม่พังเงียบ · put/take: เกินเพดาน = size, อ่านแล้วลบ, เก่า > 10 นาที = ทิ้งไม่ส่งต่อ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setupBoth(context, page);
    await seedDraft(page);
    await page.goto('/cad.html');
    const r = await page.evaluate(async () => {
      const X = window.TanotCraftXfer, out = {};
      out.max = X.MAX_BYTES;
      out.big = await X.put('big.dxf', new ArrayBuffer(X.MAX_BYTES + 1)).then(() => 'ok', (e) => e.code);
      await X.put('a.dxf', new Uint8Array([1, 2, 3]));
      const f = await X.take();
      out.take = f && [f.name, Array.from(new Uint8Array(f.bytes))];
      out.again = await X.take();
      // แถวที่เก่ากว่า 10 นาที: take() ลบแล้วคืน null
      await X.put('old.dxf', new Uint8Array([9]));
      await new Promise((res) => {
        const rq = indexedDB.open('tanot-craft-recent', 1);
        rq.onsuccess = () => { const st = rq.result.transaction('files', 'readwrite').objectStore('files'); const g = st.get('xfer|handoff'); g.onsuccess = () => { g.result.at = Date.now() - 11 * 60 * 1000; st.put(g.result); }; rq.result.transaction('files').oncomplete = res; setTimeout(() => { rq.result.close(); res(); }, 200); };
      });
      out.stale = await X.take();
      out.afterStale = await X.take();
      return out;
    });
    expect(r.max).toBe(15 * 1048576);
    expect(r.big).toBe('size');
    expect(r.take).toEqual(['a.dxf', [1, 2, 3]]);
    expect(r.again).toBeNull();
    expect(r.stale).toBeNull();
    expect(r.afterStale).toBeNull();
    // UI: put ล้มเพราะขนาด → ข้อความบอกเพดาน
    await page.evaluate(() => { window.TanotCraftXfer.put = () => Promise.reject(Object.assign(new Error('x'), { code: 'size' })); });
    await page.locator('#fileMenuBtn').click();
    await page.locator('#openProBtn').click();
    const dlg = page.locator('dialog.dialog[open]');
    await expect(dlg.locator('.dialog-msg')).toContainText('ใหญ่เกิน 15 MB');
    await dlg.locator('.btn.primary').click();
    expect(page.url()).toMatch(/\/cad\.html(#.*)?$/);

    await page.goto('/cad-pro.html');
    await ready(page);
    await page.evaluate(() => { window.TanotCraftXfer.put = () => Promise.reject(Object.assign(new Error('x'), { code: 'size' })); });
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    const app = page.frame({ url: /craft-frame/ });
    await expect.poll(async () => { const d = await app.evaluate(() => window.cadcraft.docInspect().catch(() => null)); return d && d.entityCount; }, { timeout: 30000 }).toBe(5);
    await page.locator('#craSend').click();
    await expect(page.locator('.toast').filter({ hasText: 'ใหญ่เกิน 15 MB' })).toBeVisible();
    expect(page.url()).toMatch(/\/cad-pro\.html$/);
  });

  test('มือถือ 390: ส่งต่อไม่ทำให้โหลดโปรแกรมเอง · ปุ่มส่งซ่อน · แถวรอจนกดเปิดต่อ แล้วเปิดแบบที่ส่งมา', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { wasmHits } = await setupBoth(context, page);
    await seedDraft(page);
    await page.goto('/cad.html');
    await page.locator('#fileMenuBtn').click();
    await page.locator('#openProBtn').click();
    await page.waitForURL(/cad-pro\.html\?from=cad/);
    await expect(page.locator('#craGate')).toBeVisible();
    await expect(page.locator('#craSend')).toBeHidden();
    await page.waitForTimeout(800);
    expect(wasmHits).toEqual([]);
    expect(await page.locator('#craFrame').getAttribute('src')).toBeNull();
    expect(await peekXfer(page)).not.toBeNull(); // ยังไม่ถูกอ่าน — อยู่รอจนแอปพร้อม
    await page.locator('#craGo').click();
    const app = await ready(page);
    await expect.poll(async () => { const d = await app.evaluate(() => window.cadcraft.docInspect().catch(() => null)); return d && d.entityCount; }, { timeout: 30000 }).toBe(3);
    expect(await peekXfer(page)).toBeNull();
    expect(wasmHits.length).toBe(PARTS.length);
  });

  test('ภาษาอังกฤษ: ปุ่ม/ข้อความทั้งสองหน้าเป็นอังกฤษ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setupBoth(context, page);
    await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
    await page.goto('/cad.html');
    await page.locator('#fileMenuBtn').click();
    await expect(page.locator('#openProBtn')).toHaveText('Open in full app');
    await page.locator('#openProBtn').click();
    const dlg = page.locator('dialog.dialog[open]');
    await expect(dlg.locator('.dialog-msg')).toContainText('Nothing to export yet');
    await dlg.locator('.btn.primary').click();
    await page.goto('/cad-pro.html');
    await ready(page);
    await expect(page.locator('#craSend')).toContainText('Send to the CAD page');
    await page.locator('#craSend').click();
    await expect(page.locator('.toast').filter({ hasText: 'Nothing to send yet' })).toBeVisible();
  });

  test('cad.html?import=pro ที่ไม่มีของค้าง: ไม่ทำอะไร · พารามิเตอร์หาย · cad.html ปกติไม่แตะแถว', async ({ context, page }) => {
    await setupBoth(context, page);
    await seedDraft(page);
    await page.goto('/cad.html?import=pro');
    await expect(page.locator('#statCount')).toHaveText('3');
    await expect.poll(() => page.url()).not.toContain('import=');
    await expect(page.locator('dialog.dialog[open]')).toHaveCount(0);
    await page.evaluate(() => window.TanotCraftXfer.put('keep.dxf', new Uint8Array([1])));
    await page.goto('/cad.html'); // ไม่มี ?import=pro = ไม่อ่าน ไม่ลบ
    await page.waitForTimeout(500);
    expect(await peekXfer(page)).toMatchObject({ name: 'keep.dxf' });
  });
});

/* "เปิดงานเดิม" (แบบ 2 มิติของ cad.html) + กู้งานที่ยังไม่บันทึก */
test.describe('Plano: งานเดิมและการกู้งาน', () => {
  test.setTimeout(150000);
  const { SAVED } = require('./cad-legacy-sample.js');
  const KEY = 'tanot:cad:autosave';
  const doc = (app) => app.evaluate(() => window.cadcraft.docInspect().catch(() => null));

  test('ไม่มีงานเดิม = ไม่มีปุ่ม · มีงาน = เปิดได้ครบทุกชนิด คีย์เดิมไม่เปลี่ยนแม้ไบต์เดียว', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    await page.goto('/cad-pro.html');
    await expect(page.locator('#cpLegacy')).toBeHidden();
    const raw = JSON.stringify(SAVED);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, raw]);
    await page.goto('/cad-pro.html');
    await expect(page.locator('#cpLegacy')).toBeVisible();
    const app = await ready(page);
    await page.locator('#cpLegacy').click();
    await expect.poll(async () => { const d = await doc(app); return d && d.entityCount; }, { timeout: 30000 }).toBeGreaterThan(20);
    const d = await doc(app);
    expect(d.title).toMatch(/^งานเดิม [\d-]+ [\d.]+\.dxf$/);
    expect(await page.evaluate(() => window.__craftApp.recent())).toEqual([]); // ไม่ใช่ไฟล์ของผู้ใช้จนกว่าจะบันทึก
    expect(d.counts).toMatchObject({ Arc: 1, 'Block Reference': 2, Circle: 2, Dimension: 5, Hatch: 1, Leader: 4, Spline: 2 });
    expect(d.layers.map((l) => [l.name, l.on])).toEqual(expect.arrayContaining([['ผนัง', true], ['ซ่อนไว้', false]]));
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe(raw);
    expect(errors).toEqual([]);
  });

  test('งานที่ยังไม่บันทึก: เก็บสำเนา → เปิดหน้าใหม่แล้วกู้ได้ · เปิดไฟล์อื่นสำเนาไม่หาย · ทิ้ง = ไม่ถามอีก', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.goto('/cad-pro.html');
    let app = await ready(page);
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => { const d = await doc(app); return d && d.entityCount; }, { timeout: 30000 }).toBe(5);
    await app.evaluate(() => window.cadcraft.execute('line', { points: [[0, 0], [10, 10]] }));
    await expect.poll(async () => (await doc(app)).dirty).toBe(true);
    const rows = () => page.evaluate(() => window.__craftApp.autosavedRows().then((l) => l.map((r) => r.name)));
    await expect.poll(async () => { await page.evaluate(() => window.__craftApp.autosaveNow()); return rows(); }, { timeout: 30000 }).toEqual(['plan.dxf']);
    await page.locator('#craFile').setInputFiles({ name: 'other.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => (await doc(app)).title, { timeout: 30000 }).toBe('other.dxf');
    expect(await rows()).toEqual(['plan.dxf']);

    await page.goto('/cad-pro.html');
    app = await ready(page);
    await expect(page.locator('#craRestore')).toHaveAttribute('open', '');
    await expect(page.locator('#craRestoreName')).toHaveText('plan.dxf');
    await page.locator('#craRestoreYes').click();
    await expect.poll(async () => { const d = await doc(app); return d && d.entityCount; }, { timeout: 30000 }).toBe(6);
    expect(await rows()).toEqual(['plan.dxf']); // ยังไม่บันทึก = สำเนายังอยู่

    await page.goto('/cad-pro.html');
    await ready(page);
    await page.locator('#craRestoreNo').click();
    await expect.poll(rows).toEqual([]);
  });

  /* เครื่อง CI วาดด้วย CPU: หลังบันทึกแอปวาดภาพย่อเต็มจอ การถามสถานะ + อ่านสำเนา "ครั้งเดียว" จึงใช้ 4.6–5 วิ (วัดบน runner 2026-12-25 ค่าถูกตั้งแต่ครั้งแรก)
     ค่าเริ่มต้น 5 วิของ expect.poll หมดก่อนได้คำตอบแรก — ทุก poll ที่ถามแอปในเทสต์นี้ใช้เวลาเดียวกัน */
  const SLOW = { timeout: 30000 };
  for (const edit of [false, true]) test('กู้สองแบบแล้วบันทึกแบบเดียว: สำเนาอีกแบบยังอยู่และยังเตือน จนบันทึกครบ' + (edit ? ' (แก้ต่อก่อนบันทึก)' : ''), async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.goto('/cad-pro.html');
    let app = await ready(page);
    const rows = () => page.evaluate(() => window.__craftApp.autosavedRows().then((l) => l.map((r) => r.name).sort()));
    const dirty = () => page.evaluate(() => window.__craftApp.isDirty());
    const save = async () => {
      const dl = page.waitForEvent('download');
      await page.locator('#craFrame').click({ position: { x: 600, y: 330 } });
      await page.keyboard.press('Control+s');
      return (await dl).suggestedFilename();
    };
    for (const n of ['a.dxf', 'b.dxf']) {
      await page.locator('#craFile').setInputFiles({ name: n, mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
      await expect.poll(async () => (await doc(app))?.title, SLOW).toBe(n);
      await app.evaluate(() => window.cadcraft.execute('line', { points: [[0, 0], [10, 10]] }));
      await expect.poll(async () => { await page.evaluate(() => window.__craftApp.autosaveNow()); return (await rows()).includes(n); }, SLOW).toBe(true);
    }
    await page.goto('/cad-pro.html');
    app = await ready(page);
    await page.locator('#craRestoreYes').click();
    await expect.poll(async () => { const d = await doc(app); return d && [d.title, d.entityCount]; }, SLOW).toEqual(['a.dxf', 6]);
    if (edit) {
      await app.evaluate(() => window.cadcraft.execute('line', { points: [[0, 0], [20, 10]] }));
      await expect.poll(async () => (await doc(app)).dirty, SLOW).toBe(true);
    }
    expect(await save()).toBe('a.dxf');
    await expect.poll(async () => [(await doc(app)).dirty, await rows()], SLOW).toEqual([false, ['b.dxf']]);
    expect(await dirty()).toBe(true);

    await app.evaluate(() => window.cadcraft.execute('document.next'));
    await expect.poll(async () => (await doc(app)).title, SLOW).toBe('b.dxf');
    expect(await save()).toBe('b.dxf');
    await expect.poll(async () => [await dirty(), await rows()], SLOW).toEqual([false, []]);
  });
});

/* แม่แบบ + บล็อกไทย (assets/cad/*.dxf) */
test.describe('Plano: แม่แบบและบล็อกไทย', () => {
  test.setTimeout(150000);
  const NAMES = ['ความหยาบผิว', 'ตารางรายการแบบ', 'ประตูบานคู่', 'ประตูบานเดี่ยว', 'ผิวตัดเนื้อ', 'ผิวห้ามตัดเนื้อ', 'สวิตช์ไฟ', 'หน้าต่าง', 'อ่างล้างหน้า', 'อ่างอาบน้ำ', 'เต้ารับไฟฟ้า', 'โคมไฟเพดาน', 'โถสุขภัณฑ์'].sort();
  const SHEETS = [['a4-landscape', 297, 210], ['a4-portrait', 210, 297], ['a3-landscape', 420, 297], ['a1-landscape', 841, 594]];
  const doc = (app) => app.evaluate(() => window.cadcraft.docInspect().catch(() => null));
  const run = (app, id, args) => app.evaluate(([i, a]) => window.cadcraft.execute(i, a), [id, args || {}]);
  const pick = async (page, app, tpl) => {
    const before = (await doc(app))?.title;
    await page.locator('#cpTpl').click();
    await page.locator(`#cpTemplates [data-tpl="${tpl}"]`).click();
    await expect(page.locator('#cpTemplates')).toBeHidden();
    await expect.poll(async () => { const d = await doc(app); return !!d && d.title !== before && /^แบบใหม่ /.test(d.title); }, { timeout: 30000 }).toBe(true);
    return doc(app);
  };

  test('แต่ละแม่แบบ: 13 บล็อก · กระดาษและสเกล 1:50 · แก้ช่องในตารางรายการแบบได้ · PDF ขนาดถูกและฝังฟอนต์ไทย', async ({ context, page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const hits = [];
    page.on('request', (r) => { if (/assets\/cad\//.test(r.url())) hits.push(path.basename(r.url())); });
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    expect(hits).toEqual([]); // โหลดเมื่อเลือกเท่านั้น
    for (const [tpl, w, h] of SHEETS) {
      const d = await pick(page, app, tpl);
      expect(hits.pop(), tpl).toBe(`template-${tpl}.dxf`);
      expect(d.title).not.toContain('template');
      expect(d.path, 'ไม่มีไฟล์ผูกอยู่').toBeNull();
      expect([...d.blocks].sort(), tpl).toEqual(NAMES);
      expect(d.layouts).toHaveLength(1);
      await run(app, 'layout.set', { name: d.layouts[0] });
      const sheet = await doc(app);
      const vp = sheet.entities.find((e) => e.type === 'Viewport').geometry;
      expect(vp.viewHeight / vp.height, tpl).toBeCloseTo(50, 6);
      const table = sheet.entities.find((e) => e.geometry.block === 'ตารางรายการแบบ');
      expect(await run(app, 'attedit', { handle: table.handle, values: { ชื่อโครงการ: 'บ้านพักอาศัย ชั้นที่ ๒ น้ำ' } })).toMatchObject({ changed: 1 });
      const after = (await doc(app)).entities.find((e) => e.handle === table.handle);
      expect(after.geometry.attribs.find((a) => a.tag === 'ชื่อโครงการ').text.value).toBe('บ้านพักอาศัย ชั้นที่ ๒ น้ำ');
      const pdf = Buffer.from((await run(app, 'plot', { layout: d.layouts[0] })).data, 'base64');
      fs.writeFileSync(testInfo.outputPath(tpl + '.pdf'), pdf);
      const box = /MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf.toString('latin1'));
      expect(Math.abs(box[1] * 25.4 / 72 - w), tpl).toBeLessThan(0.5);
      expect(Math.abs(box[2] * 25.4 / 72 - h), tpl).toBeLessThan(0.5);
      expect(pdf.toString('latin1')).toContain('NotoSansThai');
      if (tpl === 'a4-landscape') { await run(app, 'zoom', { window: [[100, 8], [290, 48]] }).catch(() => {}); await page.locator('#craFrame').screenshot({ path: testInfo.outputPath('title-block.png') }); }
    }
    expect(await page.evaluate(() => window.__craftApp.recent())).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('แบบที่แก้ค้างไม่หายเมื่อเริ่มแม่แบบ · บันทึก = ชื่อแบบใหม่ ไม่ใช่ชื่อแม่แบบ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => (await doc(app))?.entityCount, { timeout: 30000 }).toBe(5);
    await run(app, 'line', { points: [[0, 0], [10, 10]] });
    await expect.poll(() => page.evaluate(() => window.__craftApp.isDirty())).toBe(true);
    const d = await pick(page, app, 'a4-portrait');
    expect(await page.evaluate(() => window.__craftApp.autosavedRows().then((l) => l.map((r) => r.name)))).toEqual(['plan.dxf']); // สำเนาก่อนถูกบัง
    const dl = page.waitForEvent('download');
    await page.locator('#craFrame').click({ position: { x: 600, y: 330 } });
    await page.keyboard.press('Control+s');
    expect((await dl).suggestedFilename()).toBe(d.title);
    await run(app, 'close', {}); // แบบเดิมยังอยู่ในแท็บของมัน พร้อมเส้นที่เพิ่ม
    await expect.poll(async () => { const x = await doc(app); return x && [x.title, x.entityCount, x.dirty]; }).toEqual(['plan.dxf', 6, true]);
  });

  test('เพิ่มบล็อกไทยในแบบที่เปิดอยู่: ได้นิยาม 13 ตัว ไม่มีชิ้นเพิ่มในแบบ · เลิกทำครั้งเดียว · ไม่มีแบบ = ข้อความ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    const add = async () => { await page.locator('#cpTpl').click(); await page.locator('#cpBlocks').click(); };
    await add();
    await expect(page.locator('.toast').filter({ hasText: 'ยังไม่มีแบบที่เปิดอยู่' })).toBeVisible();
    await page.locator('#cpTplClose').click();
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => (await doc(app))?.entityCount, { timeout: 30000 }).toBe(5);
    await add();
    await expect(page.locator('.toast').filter({ hasText: 'เพิ่มบล็อกไทยแล้ว' })).toBeVisible({ timeout: 30000 }); // แอปทำ import + ลบชิ้น — เครื่อง CI ที่ช้าเกิน 5 วิ
    let d = await doc(app);
    expect([...d.blocks].sort()).toEqual(NAMES);
    expect(d.entityCount).toBe(5);
    await run(app, 'insert', { name: 'ประตูบานเดี่ยว', at: [0, 0] });
    expect((await doc(app)).counts['Block Reference']).toBe(1);
    await run(app, 'undo', { count: 2 });
    d = await doc(app);
    expect([d.entityCount, d.blocks]).toEqual([5, []]);
  });

  test('โหลดแม่แบบไม่ได้ (หรือได้หน้าเข้าสู่ระบบแทน) = ข้อความ ไม่เปิดอะไร · อังกฤษครบ', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
    await context.route('**/assets/cad/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Sign in</title>' }));
    await page.goto('/cad-pro.html');
    const app = await ready(page);
    await page.locator('#cpTpl').click();
    expect(await page.locator('#cpTemplates').innerText()).not.toMatch(/[\u0E00-\u0E7F]/);
    await page.locator('[data-tpl="a3-landscape"]').click();
    await expect(page.locator('.toast').filter({ hasText: "Couldn't load the template" })).toBeVisible();
    expect(await doc(app)).toBeNull();
  });
});

test.describe('Plano บนจอสัมผัส', () => {
  test.setTimeout(120000);
  const doc = (app) => app.evaluate(() => window.cadcraft.docInspect().catch(() => null));
  const run = (app, cmd, args) => app.evaluate(([c, a]) => window.cadcraft.execute(c, a), [cmd, args]);

  async function touchCad(browser, width, height) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const { errors } = await setup(context, page);
    await page.goto('/cad-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    await page.locator('#craGo').tap();
    const app = await ready(page);
    await page.locator('#craFile').setInputFiles({ name: 'plan.dxf', mimeType: 'image/vnd.dxf', buffer: sampleDxf() });
    await expect.poll(async () => (await doc(app))?.entityCount, { timeout: 30000 }).toBe(5);
    const ui = () => app.evaluate(() => window.cadcraft.uiInspect());
    await expect.poll(async () => (await ui()).ui.showPalettes).toBe(false);
    await run(app, 'view.set', { center: [50, 40], height: 200 });
    const view = () => run(app, 'view.get', {});
    const f = /** @type {{x:number,y:number}} */ (await page.locator('#craFrame').boundingBox());
    const cdp = await context.newCDPSession(page);
    // ใส่เวลาของนิ้วเอง (วินาที) เหมือนจอจริง — CDP รอหน้าตอบก่อนส่งตัวถัดไป เครื่องช้าจึงได้เวลาเพี้ยนเป็นกดค้าง
    const send = (type, pts, at) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: at, touchPoints: pts.map((p, i) => ({ x: p[0] + f.x, y: p[1] + f.y, id: i + 1 })) });
    const frame = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const drag = async (from, to, { hold = false } = {}) => {
      const t = Date.now() / 1000 + (hold ? 0.45 : 0);
      await send('touchStart', from, Date.now() / 1000);
      if (hold) await page.waitForTimeout(450); // กดค้าง = ท่าที่นับด้วยเวลา (HOLD_MS 380)
      for (let i = 1; i <= 10; i++) { await send('touchMove', from.map((p, k) => [p[0] + (to[k][0] - p[0]) * i / 10, p[1] + (to[k][1] - p[1]) * i / 10]), t + i * 0.016); await frame(); }
      await send('touchEnd', [], t + 0.18);
    };
    const hold = async (p) => { const t = Date.now() / 1000; await send('touchStart', [p], t); await page.waitForTimeout(450); await send('touchEnd', [], t + 0.45); };
    const tap = async (p) => { const t = Date.now() / 1000; await send('touchStart', [p], t); await send('touchEnd', [], t + 0.06); };
    // พิกเซลใน iframe ของจุดในแบบ
    const at = async (x, y) => {
      const v = await view(), r = (await ui()).canvasRect, k = v.viewportPx[1] / v.height;
      return [r[0] + r[2] / 2 + (x - v.center[0]) * k, r[1] + r[3] / 2 - (y - v.center[1]) * k];
    };
    return { context, page, app, errors, ui, view, drag, hold, tap, at };
  }

  for (const [w, h] of [[390, 844], [820, 1180]]) {
    test(`${w}: ปัดนิ้วเดียว = เลื่อนแบบตามนิ้ว · ถ่างสองนิ้ว = ซูม · ปัดบนเมนูแบบไม่ขยับ`, async ({ browser }) => {
      const { context, page, errors, view, drag, tap } = await touchCad(browser, w, h);
      const v0 = await view(), k = v0.height / v0.viewportPx[1], X = w > 700 ? 300 : 0; // จอกว้างกว่า 700 มีแผงเครื่องมือด้านซ้าย
      await drag([[150 + X, 350]], [[230 + X, 450]]);
      await expect.poll(async () => (await view()).center[0]).toBeCloseTo(50 - 80 * k, 1);
      expect((await view()).center[1]).toBeCloseTo(40 + 100 * k, 1);
      expect((await view()).height).toBeCloseTo(200, 3);
      const mid = await view();
      await drag([[140 + X, 400], [240 + X, 400]], [[90 + X, 400], [290 + X, 400]]);
      await expect.poll(async () => (await view()).height).toBeCloseTo(100, 0);
      await drag([[90 + X, 400], [290 + X, 400]], [[140 + X, 400], [240 + X, 400]]);
      await expect.poll(async () => (await view()).height).toBeCloseTo(200, 0);
      expect(Math.abs((await view()).center[0] - mid.center[0])).toBeLessThan(2);

      const still = await view();
      await tap([268, 45]); // เมนู "วาด"
      await page.waitForTimeout(400); // เมนูวาดบน canvas ไม่มีสถานะให้รอ
      await drag([[w > 700 ? 340 : 200, 400]], [[w > 700 ? 340 : 200, 250]]);
      await page.waitForTimeout(300);
      expect(await view()).toEqual(still);
      expect(errors).toEqual([]);
      await context.close();
    });
  }

  test('390: เขียนเส้นด้วยการแตะ · เลื่อนระหว่างเขียนได้ · กดค้าง = จบคำสั่ง · กดค้างแล้วลาก = กรอบเลือก · แตะใกล้เส้น = เลือก', async ({ browser }) => {
    const { context, page, app, errors, ui, drag, hold, tap, at } = await touchCad(browser, 390, 844);
    await page.locator('#cpTools').tap();
    await expect.poll(async () => (await ui()).ui.showToolsets).toBe(true);
    await tap([28, 204]); // เครื่องมือเส้นตรง
    await expect.poll(async () => (await ui()).session.running).toBe('line');
    await expect.poll(async () => (await ui()).ui.showToolsets).toBe(false); // แผงหลบให้เห็นแบบ
    await tap([100, 450]);
    await expect.poll(async () => (await ui()).session.prompt).toContain('Undo');
    await drag([[200, 300]], [[200, 340]]);
    expect((await ui()).session.running).toBe('line');
    await tap([250, 520]);
    await expect.poll(async () => (await doc(app)).entityCount).toBe(6);
    await hold([300, 600]);
    await expect.poll(async () => (await ui()).session.running).toBe(null);
    expect((await doc(app)).entityCount).toBe(6);

    await run(app, 'view.set', { center: [50, 40], height: 200 });
    const c = await at(100, 30); // เส้นตั้ง x=100
    await tap([c[0] + 7, c[1]]); // คลาดไป 7 พิกเซล
    await expect.poll(async () => (await ui()).session.selection.length).toBe(1);
    await app.evaluate(() => window.cadcraft.request('ui.key', { key: 'Escape' }));
    await expect.poll(async () => (await ui()).session.selection.length).toBe(0);
    await drag([await at(30, 50)], [await at(70, 10)], { hold: true }); // ครอบวงกลม
    await expect.poll(async () => (await ui()).session.selection.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('390: เครื่องวาดช้า (เฟรมนานกว่าเวลากดค้าง): ปัดเร็วยังเป็นการเลื่อน แตะยังเป็นการแตะ ไม่กลายเป็นกดค้าง', async ({ browser }) => {
    const { context, app, errors, ui, view, drag, tap } = await touchCad(browser, 390, 844);
    await run(app, 'ui.toggle.toolsets', {});
    await expect.poll(async () => (await ui()).ui.showToolsets).toBe(true);
    await tap([28, 204]);
    await expect.poll(async () => (await ui()).session.running).toBe('line');
    await expect.poll(async () => (await ui()).ui.showToolsets).toBe(false);
    await tap([100, 450]);
    await expect.poll(async () => (await ui()).session.prompt).toContain('Undo');
    // ทุกเฟรมวาดนาน 450 ms: เบราว์เซอร์ส่งการขยับนิ้วพร้อมเฟรม ตัวจับเวลากดค้าง (380) จึงครบก่อนได้อ่าน
    await app.evaluate(() => { (function slow() { const t = performance.now(); while (performance.now() - t < 450); requestAnimationFrame(slow); })(); });
    const v0 = await view();
    await drag([[200, 300]], [[200, 400]]);
    await expect.poll(async () => (await view()).center[1], { timeout: 15000 }).toBeCloseTo(v0.center[1] + 100 * v0.height / v0.viewportPx[1], 1);
    expect((await doc(app)).entityCount).toBe(5);
    await tap([250, 520]);
    await expect.poll(async () => (await doc(app)).entityCount, { timeout: 15000 }).toBe(6);
    expect((await ui()).session.running).toBe('line');
    expect(errors).toEqual([]);
    await context.close();
  });

  test('แถบหัวมือถือแถวเดียวไม่ล้น · หมุน/ขยายจอแล้วแผงกลับมา · ค่าแผงที่บันทึกไว้ไม่ถูกจอแคบเปลี่ยน', async ({ browser }) => {
    const { context, page, app, errors, ui } = await touchCad(browser, 360, 740);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect((await page.locator('.cra-bar').boundingBox())?.height).toBeLessThan(56);
    expect((await ui()).ui.showToolsets).toBe(false);
    await expect(page.locator('#craStatus')).toHaveText('พร้อมใช้');
    const saved = await app.evaluate(() => {
      localStorage.setItem('cadcraft.test', '{"showPalettes":false,"showToolsets":false,"x":1}');
      const v = JSON.parse(localStorage.getItem('cadcraft.test') || '{}');
      localStorage.removeItem('cadcraft.test');
      return v;
    });
    expect(saved).toEqual({ showPalettes: true, showToolsets: true, x: 1 });
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect.poll(async () => { const u = (await ui()).ui; return [u.showPalettes, u.showToolsets, u.showViewcube]; }).toEqual([true, true, true]);
    expect(errors).toEqual([]);
    await context.close();
  });
});
