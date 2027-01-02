// @ts-check
// โปรแกรมแก้ไข PDF (pdf-pro.html + craft-app.js) — PdfCraft แบบโปรแกรมเต็ม wasm ตัวจริงใน vendor/craft/pdfcraft-app-*
// (build จาก tools/wasm/pdfcraft-app) · PDF สร้างในเทสต์ด้วย pdf-lib ใน tests/node_modules — ห้ามใช้ไฟล์ของเจ้าของ
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PDFDocument, PDFName, PDFDict, StandardFonts, rgb } = require('pdf-lib');

const ROOT = path.resolve(__dirname, '..');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor/craft/manifest.json'), 'utf8'));
const LIB = MAN.libs['pdfcraft-app'];
const WASM_RE = /\/vendor\/craft\/pdfcraft-app-[^/]+\/pdfcraft_app_bg\.\d+\.wasm$/;

// ส่วนของแอปที่เทียบภาพ นับจากมุมบนซ้ายของ iframe: แถบเมนู (ใต้แถบแท็บ) · พื้นที่ใต้แถบเมนู (หน้าเอกสาร + แผงข้าง)
const MENU = { x: 0, y: 40, w: 760, h: 44 };
const BODY = { x: 280, y: 90, w: 940, h: 500 };

async function samplePdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage([400, 500]);
  p.drawText('Tanot test page', { x: 40, y: 440, size: 20, font });
  return Buffer.from(await doc.save());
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
    return route.abort('internetdisconnected'); // ไม่มีการออกเน็ตจากหน้านี้ (ฟอนต์ Google ถูกบล็อก = ไม่นับ)
  });
  return { errors, wasmHits };
}

test.describe('โปรแกรมแก้ไข PDF (PdfCraft ตัวจริง)', () => {
  test.setTimeout(180000);

  test('manifest: ไฟล์ของแอปตรง sha256 · ไม่มีไฟล์ใดเกิน 25 MiB · มี license ฟอนต์ไทย', async () => {
    expect(LIB, 'libs["pdfcraft-app"]').toBeTruthy();
    for (const [f, m] of Object.entries(LIB.files)) {
      const b = fs.readFileSync(path.join(ROOT, LIB.dir, f));
      expect(crypto.createHash('sha256').update(b).digest('hex'), f).toBe(m.sha256);
      expect(b.length, f).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
    expect(Object.keys(LIB.files)).toEqual(expect.arrayContaining(['pdfcraft_app.js', 'LICENSE-MIT', 'THIRD-PARTY.txt', 'OFL-noto-sans-thai.txt', ...LIB.wasm.parts]));
    // ส่วนของ wasm ต่อกันตามลำดับ = wasm ทั้งก้อนตาม manifest และขึ้นต้นด้วย magic ของ WebAssembly
    const whole = Buffer.concat(LIB.wasm.parts.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(whole.length).toBe(LIB.wasm.bytes);
    expect(crypto.createHash('sha256').update(whole).digest('hex')).toBe(LIB.wasm.sha256);
    expect(whole.subarray(0, 4).toString('hex')).toBe('0061736d');
    // glue ต้องไม่ import ไฟล์อื่น (craft-loader.esm import จาก Blob URL)
    const glue = fs.readFileSync(path.join(ROOT, LIB.dir, 'pdfcraft_app.js'), 'utf8');
    expect(glue).not.toMatch(/^\s*import\s.+from\s/m);
  });

  test('คอม: แอปขึ้นบน canvas (ready) · เปิดไฟล์จากเครื่องได้ · ไม่มี error · ไม่ออกเน็ต', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors, wasmHits } = await setup(context, page);
    await page.goto('/pdf-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 150000 });
    expect(wasmHits.length).toBe(LIB.wasm.parts.length);
    // ไม่มีแถบท้ายจอ: แอปลงไปถึงขอบล่างของหน้าต่าง สถานะอยู่บนแถบหัว
    const frame = await page.locator('#craFrame').boundingBox();
    expect(frame && frame.y + frame.height).toBeCloseTo(800, 0);
    await expect(page.locator('.cra-bar #craStatus')).toBeVisible();
    await expect(page.locator('#craOver')).toBeHidden();
    await expect(page.locator('#craOpen')).toBeEnabled();
    const box = await page.frameLocator('#craFrame').locator('canvas#pdfcraft').boundingBox();
    expect(box && box.width).toBeGreaterThan(1000);
    expect(box && box.height).toBeGreaterThan(500);
    // แอปวาดจริง: ภาพของ canvas ไม่ใช่สีเดียวทั้งผืน
    const variety = async () => {
      const shot = await page.locator('#craFrame').screenshot();
      const uniq = new Set();
      for (let i = 0; i < shot.length; i += 997) uniq.add(shot[i]);
      return uniq.size;
    };
    await expect.poll(variety, { timeout: 30000 }).toBeGreaterThan(8);

    // เปิดไฟล์ = ส่ง pdfcraft:open ให้แอป (ดักที่ canvas) แล้วแอปยังทำงานอยู่
    const app = page.frame({ url: /craft-frame\.html\?id=pdfcraft&host=parent(&webgl)?$/ });
    expect(app).toBeTruthy();
    // ภาษาเมนู/ธีมของแอปตามเว็บ (ome:lang ค่าเริ่มต้น th, ธีมสว่าง) — ใส่ในค่าที่แอปบันทึกเองก่อนเริ่ม
    const prefs = await app.evaluate(() => JSON.parse(localStorage.getItem('pdfcraft') || '{}'));
    expect(prefs.language).toBe('th');
    expect(prefs.theme).toBe('Light');
    await app.evaluate(() => {
      window.__opened = [];
      window.addEventListener('message', (e) => { if (e.data && e.data.type === 'pdfcraft:open') window.__opened.push(e.data.name + ':' + e.data.bytes.byteLength); });
    });
    const pdf = await samplePdf();
    await page.locator('#craFile').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: pdf });
    await expect.poll(() => app.evaluate(() => window.__opened)).toEqual(['sample.pdf:' + pdf.length]);
    expect(await page.evaluate(() => window.__craftApp.state())).toBe('ready');
    // บันทึก (Ctrl+S ในแอป) = แอปส่ง pdfcraft:save ให้หน้า → ดาวน์โหลดเป็นไฟล์ PDF ในเครื่อง
    await expect(page.frameLocator('#craFrame').locator('canvas#pdfcraft')).toBeVisible();
    await page.locator('#craFrame').click({ position: { x: 700, y: 400 } });
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file = await dl;
    expect(file.suggestedFilename()).toBe('sample.pdf');
    const saved = fs.readFileSync(await file.path());
    expect(saved.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(errors).toEqual([]);
  });

  // แอปวาดบน canvas ล้วน (ไม่มี DOM ให้อ่าน) → เทียบภาพของส่วนหนึ่งใน iframe · รอจนภาพนิ่ง 2 ครั้งติดและไม่ใช่ภาพ not
  const shot = (page, r) => page.locator('#craFrame').boundingBox()
    .then((b) => page.screenshot({ clip: { x: b.x + r.x, y: b.y + r.y, width: r.w, height: r.h } })).then((b) => b.toString('base64'));
  async function settled(page, r, not) {
    let last = '';
    await expect.poll(async () => {
      const now = await shot(page, r), ok = now === last && now !== not && now.length > 2500; // สั้นกว่านี้ = ยังเป็นพื้นเปล่า
      last = now;
      return ok;
    }, { timeout: 15000, intervals: [400] }).toBe(true);
    return last;
  }
  const setLang = (page, l) => page.evaluate((v) => window.OME_LANG.set(v), l);

  test('สลับภาษาในเว็บ = เมนูในแอปเปลี่ยนทันที · หน้า/iframe ไม่โหลดใหม่ · งานที่แก้ค้างยังอยู่', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    await page.goto('/pdf-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 150000 });
    const app = page.frame({ url: /craft-frame\.html\?id=pdfcraft/ });
    await page.evaluate(() => { window.__same = 1; });
    await app.evaluate(() => {
      window.__same = 1;
      window.__dirty = null;
      window.parent.addEventListener('message', (e) => { if (e.data && e.data.type === 'pdfcraft:dirty') window.__dirty = e.data.dirty; });
    });
    const home = await settled(page, BODY);
    await page.locator('#craFile').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: await samplePdf() });
    const opened = await settled(page, BODY, home);
    // แก้โดยไม่บันทึก: เพิ่มบุ๊กมาร์ก (Ctrl+B) แล้วพิมพ์ชื่อ
    await page.locator('#craFrame').click({ position: { x: 700, y: 400 } });
    await page.keyboard.press('Control+b');
    await expect.poll(() => shot(page, BODY), { timeout: 15000 }).not.toBe(opened); // แผงบุ๊กมาร์กเปิด ช่องชื่อรับการพิมพ์
    await page.keyboard.type('KeepMe');
    await page.keyboard.press('Enter');
    await expect.poll(() => app.evaluate(() => window.__dirty)).toBe(true);
    await page.mouse.move(2, 2); // เมาส์อยู่นอกแอป: เมนูต้องวาดใหม่เองโดยไม่ต้องขยับเมาส์

    const th = await settled(page, MENU);
    await setLang(page, 'en');
    const en = await settled(page, MENU, th);
    await setLang(page, 'th');
    expect(await settled(page, MENU, en)).toBe(th);
    await setLang(page, 'en');
    expect(await settled(page, MENU, th)).toBe(en);
    await setLang(page, 'th');
    await settled(page, MENU, en);

    expect(await page.evaluate(() => window.__same)).toBe(1);
    expect(await app.evaluate(() => [window.__same, window.__dirty])).toEqual([1, true]);
    // บันทึกหลังสลับ: ไฟล์เดิม และการแก้ที่ค้างอยู่ติดไปด้วย
    await page.locator('#craFrame').click({ position: { x: 700, y: 400 } });
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file = await dl;
    expect(file.suggestedFilename()).toBe('sample.pdf');
    const out = await PDFDocument.load(fs.readFileSync(await file.path()));
    expect(out.getPageCount()).toBe(1);
    const outlines = out.catalog.lookup(PDFName.of('Outlines'), PDFDict);
    expect(outlines.lookup(PDFName.of('First'), PDFDict).lookup(PDFName.of('Title')).decodeText()).toContain('KeepMe');
    // คำสั่ง/ภาษาที่ไม่รู้จัก = ปฏิเสธ ไม่ล้ม
    const refused = await app.evaluate(() => Promise.all([['ui.language', { value: 'xx' }], ['ui.language', undefined], ['file.close', {}]]
      .map((a) => window.pdfcraft.execute(a[0], a[1]).then(() => 'ok', () => 'refused'))));
    expect(refused).toEqual(['refused', 'refused', 'refused']);
    expect(errors).toEqual([]);
  });

  test('สลับภาษาระหว่างแอปยังโหลดไม่เสร็จ = ขึ้นมาเป็นภาษาล่าสุด', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/pdf-pro.html');
    // แอปได้ภาษาเริ่มต้น (th) ไปแล้วแต่ยังไม่ ready → สลับตอนนั้นพอดี
    const readyAtSwitch = await page.evaluate(() => new Promise((done) => {
      (function wait() {
        if (!/"language":"th"/.test(localStorage.getItem('pdfcraft') || '')) return setTimeout(wait, 5);
        window.OME_LANG.set('en');
        done(window.__craftApp.isReady());
      })();
    }));
    expect(readyAtSwitch).toBe(false);
    await page.waitForFunction(() => window.__craftApp.isReady(), null, { timeout: 150000 });
    const first = await settled(page, MENU);
    await setLang(page, 'th');
    await settled(page, MENU, first); // ไทยต้องต่างจากที่ขึ้นมา = ขึ้นมาไม่ใช่ไทย
    await setLang(page, 'en');
    await expect.poll(() => shot(page, MENU), { timeout: 15000 }).toBe(first);
  });

  /* ── OCR + อ่านออกเสียง (pdf-pro-tools.js) — แอปตัวจริง · ตัวอ่านภาพ (โมเดลจากเน็ต) และเสียงเป็นตัวแทน ── */
  const TH = ['ผู้รับจ้างต้องส่งมอบงานที่กำหนด', 'ค่าน้ำมันเชื้อเพลิง (Diesel) 1,250 บาท'];
  async function stubEngines(page) {
    await page.waitForFunction(() => window.TanotSpeak);
    await page.evaluate((lines) => {
      window.__ocr = [];
      window.TanotFileReader = {
        fixThaiOcr: (t) => t, errorText: (e) => String(e),
        paddleRun: async (cv, info) => {
          const d = cv.getContext('2d').getImageData(5, 5, 1, 1).data;
          window.__ocr.push([cv.width, cv.height, info.source, d[3]]);
          const w = cv.width, h = cv.height, box = (y) => [[w * 0.1, h * y], [w * 0.8, h * y], [w * 0.8, h * (y + 0.03)], [w * 0.1, h * (y + 0.03)]];
          return { size: [w, h], items: lines.map((t, i) => ({ text: t, score: 1, poly: box(0.1 + i * 0.3) })) };
        }
      };
      window.__said = []; window.__stops = 0;
      window.TanotSpeak = {
        unlock() {}, stop() { window.__stops++; },
        speak(parts, say, end, onPart) { window.__said.push(parts); window.__end = end; window.__part = onPart; onPart(0); }
      };
    }, TH);
  }
  const yellow = async (page) => page.evaluate(async (b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 210 && d[i + 2] < 190) n++;
    return n;
  }, (await page.locator('#craFrame').screenshot()).toString('base64'));
  async function blankPdf(n) {
    const doc = await PDFDocument.create();
    for (let i = 0; i < n; i++) doc.addPage([595, 842]);
    return Buffer.from(await doc.save());
  }

  test('OCR + อ่านออกเสียง: หน้าสแกน → OCR แล้วอ่าน ข้อความไทยไม่แตกคำ · แถบเหลืองตามเสียง · ปุ่มหยุด · เมนูในแอปเปิดเครื่องมือเดียวกัน', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    await page.goto('/pdf-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 150000 });
    await stubEngines(page);
    const run = page.locator('#ppRun'), text = page.locator('#ppRunText');
    await page.locator('#ppSpeak').click();
    await expect(text).toHaveText('เปิดไฟล์ PDF ก่อน');
    await page.locator('#craFile').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: await blankPdf(1) });
    await expect.poll(() => page.evaluate(() => window.__craftApp.command('ocr.begin').then((r) => r.pages, () => 0)), { timeout: 15000 }).toBe(1);
    await settled(page, BODY);
    expect(await yellow(page)).toBeLessThan(50); // ขอบไอคอนสีส้มในแผงข้าง
    await page.locator('#ppSpeak').click();
    await expect(text).toHaveText('หน้านี้เป็นภาพสแกน');
    await page.locator('#ppRunGo').click();
    await expect.poll(() => page.evaluate(() => window.__said.length), { timeout: 20000 }).toBe(1);
    expect(await page.evaluate(() => window.__ocr)).toEqual([[expect.any(Number), 2000, 'pdf', 255]]);
    expect(await page.evaluate(() => window.__said[0].join('').trim())).toBe(TH.join('\n'));
    await expect(text).toHaveText('กำลังอ่านออกเสียง…');
    await expect(page.locator('#ppRunStop')).toHaveText('หยุด');
    await expect.poll(() => yellow(page), { timeout: 15000 }).toBeGreaterThan(500); // แถบเหลืองบนหน้าเปล่า (ข้อความ OCR มองไม่เห็น)
    await page.locator('#ppRunStop').click();
    await expect(run).toBeHidden();
    expect(await page.evaluate(() => window.__stops)).toBe(1);
    await expect.poll(() => yellow(page), { timeout: 15000 }).toBeLessThan(50);
    // อ่านจบเอง
    await page.locator('#ppSpeak').click();
    await expect.poll(() => page.evaluate(() => window.__said.length)).toBe(2);
    await page.evaluate(() => window.__end());
    await expect(text).toHaveText('อ่านจบแล้ว');
    // OCR ซ้ำหน้าที่มีข้อความแล้ว = ไม่ใส่ซ้ำ
    await page.locator('#ppOcr').click();
    await expect(text).toHaveText('ไม่พบตัวหนังสือใหม่', { timeout: 20000 });
    // คำสั่งจากเมนูในแอป = ส่ง pdfcraft:tool
    const app = page.frame({ url: /craft-frame\.html\?id=pdfcraft/ });
    await app.evaluate(() => window.parent.postMessage({ type: 'pdfcraft:tool', id: 'speak' }, location.origin));
    await expect.poll(() => page.evaluate(() => window.__said.length)).toBe(3);
    expect(errors).toEqual([]);
  });

  test('OCR หลายหน้า: เลือกหน้านี้/ทุกหน้าสแกน · ข้ามหน้าที่มีข้อความ · เลิกทำครั้งเดียว', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page);
    await page.goto('/pdf-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 150000 });
    await stubEngines(page);
    const doc = await PDFDocument.load(await blankPdf(3));
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.getPage(1).drawText('This page already has plenty of text', { x: 60, y: 500, size: 14, font });
    await page.locator('#craFile').setInputFiles({ name: 'mix.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
    const ask = () => page.evaluate(() => window.__craftApp.command('document.text', { first: 0, count: 9 }).then((r) => r, () => null));
    await expect.poll(async () => (await ask())?.scans, { timeout: 15000 }).toEqual([0, 2]);
    await page.locator('#ppOcr').click();
    await expect(page.locator('#ppOcrPage')).toHaveText('หน้านี้ (หน้า 1)');
    await page.locator('#ppOcrScans').click();
    await expect(page.locator('#ppRunText')).toHaveText(/^อ่านได้ \d+ คำ จาก 2 หน้า$/, { timeout: 30000 });
    expect((await ask()).scans).toEqual([]);
    await page.locator('#craFrame').click({ position: { x: 700, y: 400 } });
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await ask()).scans).toEqual([0, 2]);
  });

  test('ตัดข้อความเป็นชิ้นพูด: จบประโยค/บรรทัด · ตัวย่อและเลขข้อไม่ตัด · ตำแหน่งตรงกับข้อความเดิม · คำยาวตัดที่ขอบคำ', async ({ context, page }) => {
    await setup(context, page, { wasm: '404' });
    await page.goto('/pdf-pro.html');
    const r = await page.evaluate(() => {
      const t = 'ข้อ 1. ดร. สมชาย มาแล้ว! ต่อไป\nบรรทัดสอง', long = 'ประเทศไทยมีอากาศร้อน'.repeat(20);
      const P = window.TanotPdfTools.pieces;
      return { a: P(t).map((p) => p.text), same: P(t).every((p) => t.slice(p.start, p.end) === p.text.trim()), long: P(long).map((p) => p.text), whole: P(long).map((p) => p.text).join('') === long };
    });
    expect(r.a).toEqual(['ข้อ 1. ดร. สมชาย มาแล้ว!', 'ต่อไป\n', 'บรรทัดสอง']);
    expect(r.same && r.whole).toBe(true);
    expect(Math.max(...r.long.map((x) => x.length))).toBeLessThanOrEqual(110);
  });

  test('มือถือ 390: ไม่โหลดแอปเอง · แสดงสถานะ + ขนาด MB + ปุ่มเปิดต่อ → เริ่มโหลด', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { wasmHits } = await setup(context, page, { wasm: '404' });
    await page.goto('/pdf-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    const mb = (packed) => String(Math.ceil((packed ? LIB.files['pdfcraft_app.js'].brotli + LIB.wasm.brotli : LIB.files['pdfcraft_app.js'].bytes + LIB.wasm.bytes) / 1048576));
    await expect(page.locator('#craGateText')).toHaveText(new RegExp('(^|\\D)(' + mb(true) + '|' + mb(false) + ') MB'));
    expect(wasmHits).toEqual([]);
    expect(await page.locator('#craFrame').getAttribute('src')).toBeNull(); // ยังไม่โหลดกรอบของแอปด้วย
    await page.locator('#craGo').click();
    await expect(page.locator('#craErr')).toBeVisible();
    expect(wasmHits.length).toBeGreaterThan(0);
  });

  /* ── จอสัมผัส (มือถือ/iPad) — แอปเป็น canvas จึงวัดจากภาพ: หน้า PDF ในเทสต์เป็นสีแดงล้วน ── */
  async function redPdf() {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 3; i++) {
      const p = doc.addPage([595, 842]);
      p.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: rgb(1, 0, 0) });
      p.drawText('bottom line of page', { x: 60, y: 60, size: 20, font });
    }
    return Buffer.from(await doc.save());
  }
  // กรอบของสีแดงในจอ (พิกัด CSS) + จำนวนจุด — แผงที่เปิดทับทำให้สีมืดลงจึงไม่นับ
  async function red(page) {
    const png = (await page.screenshot()).toString('base64');
    return page.evaluate(async (b64) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, k = im.width / innerWidth;
      let l = 1e9, r = -1, t = 1e9, b = -1, n = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i] > 235 && d[i + 1] < 25 && d[i + 2] < 25) { n++; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      }
      // ท้ายหน้าแรกที่เห็น (ช่องว่างก่อนหน้าถัดไป) — ใช้วัดการเลื่อน: ขอบบนอยู่ใต้เงาของแถบเครื่องมือ วัดไม่ได้
      const col = Math.min(l + Math.round(8 * k), c.width - 1), isRed = (y) => { const i = (y * c.width + col) * 4; return d[i] > 235 && d[i + 1] < 25 && d[i + 2] < 25; };
      let end = t;
      while (end <= b && isRed(end)) end++;
      return { end: end / k, left: l / k, right: r / k, top: t / k, bottom: b / k, width: (r - l + 1) / k, n: n / k / k };
    }, png);
  }
  async function touchApp(browser, { width, height, lang = 'th', theme = 'light' }) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, acceptDownloads: true });
    await context.addInitScript(([l, t]) => { localStorage.setItem('ome:lang', l); localStorage.setItem('ome:theme', t); }, [lang, theme]);
    const page = await context.newPage();
    const { errors } = await setup(context, page);
    await page.goto('/pdf-pro.html');
    await page.waitForFunction(() => window.__craftApp); // จอกว้างเริ่มเอง จอแคบมีปุ่ม
    if (await page.locator('#craGate').isVisible()) await page.locator('#craGo').tap();
    await page.waitForFunction(() => window.__craftApp.isReady(), null, { timeout: 150000 });
    await page.locator('#craFile').setInputFiles({ name: 'red.pdf', mimeType: 'application/pdf', buffer: await redPdf() });
    await expect.poll(async () => (await red(page)).n, { timeout: 30000 }).toBeGreaterThan(5000);
    const cdp = await context.newCDPSession(page);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: touchPoints.map((p, i) => ({ ...p, id: i + 1 })) });
    const frame = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    // ลากนิ้ว (นิ้วเดียวหรือหลายนิ้ว) จากจุดชุดแรกไปจุดชุดหลัง
    const move = async (from, to) => {
      await send('touchStart', from);
      for (let i = 1; i <= 10; i++) {
        await send('touchMove', from.map((p, k) => ({ x: p.x + (to[k].x - p.x) * i / 10, y: p.y + (to[k].y - p.y) * i / 10 })));
        await frame();
      }
      await send('touchEnd', []);
    };
    const box = async () => /** @type {{x:number,y:number,width:number,height:number}} */ (await page.locator('#craFrame').boundingBox());
    // ปุ่มในแอป: นับจากขอบขวา/ซ้ายและบน/ล่างของ iframe
    const tap = async (x, y) => { const b = await box(); await page.touchscreen.tap(x < 0 ? b.x + b.width + x : b.x + x, y < 0 ? b.y + b.height + y : b.y + y); };
    return { context, page, errors, move, tap, box };
  }
  const WRENCH = [-75, 21], DRAW = [151, -20], EDIT = [192, -20];

  for (const v of [{ width: 390, height: 844 }, { width: 360, height: 740, lang: 'en', theme: 'dark' }]) {
    test(`มือถือ ${v.width} (${v.lang || 'th'}): เอกสารเต็มความกว้าง · แผงปิดไว้ก่อน เปิด/ปิดได้ · เลื่อนนิ้วเดียว · ซูมสองนิ้ว`, async ({ browser }) => {
      const { context, page, errors, move, tap } = await touchApp(browser, v);
      const start = await red(page);
      expect(start.width).toBeGreaterThan(v.width * 0.9);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(v.width);

      // ทันทีหลังเปิดไฟล์ ยังไม่ได้แตะแอปเลย
      await move([{ x: 180, y: 500 }], [{ x: 180, y: 300 }]);
      await expect.poll(async () => (await red(page)).end).toBeLessThan(start.end - 100);
      const mid = v.width / 2, pair = (d) => [{ x: mid - d, y: 400 }, { x: mid + d, y: 400 }];
      await move(pair(120), pair(60)); // หุบ = เล็กลงครึ่งหนึ่ง แล้วถ่างกลับ
      await expect.poll(async () => (await red(page)).width).toBeLessThan(start.width * 0.7);
      const small = await red(page);
      await move(pair(60), pair(100));
      await expect.poll(async () => (await red(page)).width).toBeGreaterThan(small.width * 1.4);

      const zoomed = await red(page);
      await tap(...WRENCH);
      await expect.poll(async () => (await red(page)).n).toBeLessThan(zoomed.n * 0.3);
      await tap(-12, 300); // แตะเอกสารข้างแผง
      await expect.poll(async () => Math.round((await red(page)).width)).toBe(Math.round(zoomed.width));
      expect(errors).toEqual([]);
      await context.close();
    });
  }

  test('มือถือ 390: วาดด้วยนิ้วลงไฟล์ · แตะแก้ข้อความแล้วแป้นพิมพ์ขึ้น จุดพิมพ์ไม่ถูกบัง', async ({ browser }) => {
    const { context, page, move, tap, errors } = await touchApp(browser, { width: 390, height: 844 });
    const start = await red(page);
    await tap(...DRAW);
    await move([{ x: 100, y: 300 }], [{ x: 250, y: 420 }]);
    await expect(page.locator('#craStatus')).toHaveText('ยังไม่บันทึก');
    expect(Math.abs((await red(page)).end - start.end)).toBeLessThan(2); // วาด = หน้าไม่เลื่อน

    // หน้า 1 จบเหนือแถบล่าง ข้อความบรรทัดล่างสุดของหน้าอยู่ ~60pt จากขอบล่าง
    const k = start.width / 595;
    await tap(...EDIT);
    await page.touchscreen.tap(start.left + 100 * k, start.top + (842 - 66) * k);
    await page.setViewportSize({ width: 390, height: 500 });
    await expect.poll(async () => (await red(page)).end, { timeout: 10000 }).toBeLessThan(450); // เหนือแป้นพิมพ์และแถบล่าง
    await page.keyboard.type('OK');

    const dl = page.waitForEvent('download');
    await tap(-31, 21);
    const out = await PDFDocument.load(fs.readFileSync(await (await dl).path()));
    const annots = out.getPage(0).node.Annots();
    const kinds = annots ? annots.asArray().map((a) => String(out.context.lookup(a, PDFDict).get(PDFName.of('Subtype')))) : [];
    expect(kinds).toContain('/Ink');
    expect(errors).toEqual([]);
    await context.close();
  });

  test('iPad แนวตั้ง 820: แผงปิดไว้ก่อน เอกสารกว้างกว่า 3/4 ของจอ · แนวนอน 1180 แผงยังอยู่ข้างเอกสาร', async ({ browser }) => {
    const { context, page, tap, errors } = await touchApp(browser, { width: 820, height: 1180 });
    const start = await red(page);
    expect(start.width).toBeGreaterThan(820 * 0.75);
    await tap(163, 62); // แท็บ "เครื่องมือทั้งหมด"
    await expect.poll(async () => (await red(page)).n).toBeLessThan(start.n * 0.3);
    await tap(500, 600);
    await expect.poll(async () => Math.round((await red(page)).width)).toBe(Math.round(start.width));
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect.poll(async () => (await red(page)).left, { timeout: 10000 }).toBeGreaterThan(250);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('wasm 404 = ข้อความ th/en + ปุ่มลองใหม่ + problem log (ชื่อไฟล์ของเราเท่านั้น)', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page, { wasm: '404' });
    await page.goto('/pdf-pro.html');
    await expect(page.locator('#craErrText')).toContainText('ไม่พบไฟล์ของเครื่องมือนี้');
    await expect(page.locator('#craRetry')).toBeVisible();
    const log = await page.evaluate(() => localStorage.getItem('tanot:media:log') || '');
    expect(log).toContain('pdfcraft-app/pdfcraft_app_bg.1.wasm');
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('#craErrText')).toContainText('were not found');
    await expect(page.locator('h1')).toHaveText('PDF editor');
    await expect(page.locator('#craRetry')).toContainText('Try again');
  });

  test('wasm ไม่ตรง sha256 = integrity (ไม่รันไฟล์ที่ผิด)', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { wasmHits } = await setup(context, page, { wasm: 'bad' });
    await page.goto('/pdf-pro.html');
    await expect(page.locator('#craErrText')).toContainText('เสียหายหรือไม่ครบ');
    expect(wasmHits).toEqual([wasmHits[0], wasmHits[0]]); // ส่วนแรกลองใหม่แบบ cache:'reload' 1 ครั้งแล้วหยุด ไม่โหลดส่วนถัดไป
  });
});
