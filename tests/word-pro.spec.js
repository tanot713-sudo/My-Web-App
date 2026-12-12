// @ts-check
// โปรแกรมเอกสาร (word-pro.html + craft-app.js) — WordCraft (KhianKrub) แบบโปรแกรมเต็ม wasm ตัวจริงใน vendor/craft/wordcraft-app-*
// (build จาก tools/wasm/wordcraft-app) · .docx สร้างในเทสต์ด้วย jszip, อ่านกลับด้วย mammoth (tests/node_modules) — ห้ามใช้ไฟล์ของเจ้าของ
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const mammoth = require('mammoth');

const ROOT = path.resolve(__dirname, '..');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor/craft/manifest.json'), 'utf8'));
const LIB = MAN.libs['wordcraft-app'];
const WASM_RE = /\/vendor\/craft\/wordcraft-app-[^/]+\/wordcraft_app_bg(\.\d+)?\.wasm$/;
const PARTS = LIB && LIB.wasm ? LIB.wasm.parts : ['wordcraft_app_bg.wasm'];
const WASM_BYTES = LIB && LIB.wasm ? LIB.wasm.bytes : (LIB ? LIB.files['wordcraft_app_bg.wasm'].bytes : 0);
const THAI = 'บันทึกข้อความทดสอบ ส่วนราชการสมมุติ เลขที่ ๑๒๓/๒๕๖๙';

async function sampleDocx() {
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '</Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '</Relationships>');
  z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    + '<w:p><w:r><w:t xml:space="preserve">' + THAI + '</w:t></w:r></w:p>'
    + '<w:p><w:r><w:t>Second line</w:t></w:r></w:p>'
    + '</w:body></w:document>');
  return z.generateAsync({ type: 'nodebuffer' });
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

test.describe('โปรแกรมเอกสาร (WordCraft ตัวจริง)', () => {
  test.setTimeout(240000);

  test('manifest: ไฟล์ตรง sha256 · ≤ 25 MiB · license + ฟอนต์ไทยแยกไฟล์ · ไม่มีชื่อแบรนด์ในแอป', async () => {
    expect(LIB, 'libs["wordcraft-app"]').toBeTruthy();
    for (const [f, m] of Object.entries(LIB.files)) {
      const b = fs.readFileSync(path.join(ROOT, LIB.dir, f));
      expect(crypto.createHash('sha256').update(b).digest('hex'), f).toBe(m.sha256);
      expect(b.length, f).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
    expect(Object.keys(LIB.files)).toEqual(expect.arrayContaining([
      'wordcraft_app.js', 'LICENSE-MIT', 'NOTICE.txt', 'ATTRIBUTION.md', 'THIRD-PARTY.txt', 'OFL-noto-sans-thai.txt', 'OFL-sarabun.txt', ...PARTS,
    ]));
    // ฟอนต์เอกสารที่โหลดแยก: Sarabun ก่อน (หน้าจอไทยของแอปหา family "Sarabun") และทุกไฟล์อยู่ใน files
    expect(LIB.docFonts.files[0]).toMatch(/^Sarabun-/);
    for (const f of LIB.docFonts.files) expect(LIB.files[f], f).toBeTruthy();
    const whole = Buffer.concat(PARTS.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(whole.length).toBe(WASM_BYTES);
    expect(whole.subarray(0, 4).toString('hex')).toBe('0061736d');
    const glue = fs.readFileSync(path.join(ROOT, LIB.dir, 'wordcraft_app.js'), 'utf8');
    expect(glue).not.toMatch(/^\s*import\s.+from\s/m);
    // ชื่อแบรนด์ของ fork/ต้นทางต้องไม่อยู่ในข้อความของแอป (ยกเว้นรหัสข้อมูลในไฟล์ docx ที่ build.sh อนุญาต)
    // ยกเว้นรหัสข้อมูลในไฟล์ docx + คำธรรมดา "artcraft" ในพจนานุกรมตรวจคำสะกด (บรรทัดเดียวทั้งคำ) — ชุดเดียวกับ brand-check.mjs
    const strip = (s) => s.replace(/KrubOffice\.(CaptionListLabels|TurnHeadersOnLandscapePages)|KhianKrubClip1|\nartcraft\n/g, '\n');
    const text = strip(whole.toString('latin1') + glue);
    expect(text).not.toMatch(/khiankrub|kruboffice|khitkrub|phutkrub|artcraft|discord\.gg|chanonss/i);
    expect(whole.toString('utf8')).not.toMatch(/เขียนครับ|คิดครับ|พูดครับ/);
  });

  test('คอม: แอปขึ้น · ภาษา/ธีมตามเว็บ · เปิด .docx ไทย · Ctrl+S ได้ .docx ที่มีข้อความเดิม', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors, wasmHits } = await setup(context, page);
    await page.goto('/word-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    expect(wasmHits.length).toBe(PARTS.length);
    await expect(page.locator('#craOver')).toBeHidden();
    await expect(page.locator('#craOpen')).toBeEnabled();
    const box = await page.frameLocator('#craFrame').locator('canvas#wordcraft_canvas').boundingBox();
    expect(box && box.width).toBeGreaterThan(1000);
    expect(box && box.height).toBeGreaterThan(500);
    const variety = async () => {
      const shot = await page.locator('#craFrame').screenshot();
      const uniq = new Set();
      for (let i = 0; i < shot.length; i += 997) uniq.add(shot[i]);
      return uniq.size;
    };
    await expect.poll(variety, { timeout: 30000 }).toBeGreaterThan(8);

    const app = page.frame({ url: /craft-frame\.html\?id=wordcraft&host=parent/ });
    expect(app).toBeTruthy();
    // ค่าที่แอปบันทึกเองอยู่ที่คีย์ wordcraft.ui (prefsKey) — ภาษาไทย ธีมสว่างตามเว็บ
    const prefs = await app.evaluate(() => JSON.parse(localStorage.getItem('wordcraft.ui') || '{}'));
    expect(prefs.language).toBe('th');
    expect(String(prefs.theme).toLowerCase()).toBe('light');
    // ฟอนต์ไทยที่โหลดแยกถูกส่งให้แอปก่อนเริ่ม
    expect(await app.evaluate(() => (window.__craftDocFonts || []).length)).toBe(LIB.docFonts.files.length);

    await app.evaluate(() => {
      window.__opened = [];
      window.addEventListener('message', (e) => { if (e.data && e.data.type === 'wordcraft:open') window.__opened.push(e.data.name + ':' + e.data.bytes.byteLength); });
    });
    const docx = await sampleDocx();
    await page.locator('#craFile').setInputFiles({ name: 'ทดสอบ.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx });
    await expect.poll(() => app.evaluate(() => window.__opened)).toEqual(['ทดสอบ.docx:' + docx.length]);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__craftApp.state())).toBe('ready');

    // bridge คำสั่ง (patch 0004): อ่านข้อความทั้งเอกสาร + แทรกข้อความที่เคอร์เซอร์ — ตัวที่แผงเสียง/AI ของหน้าใช้
    const docText = await page.evaluate(() => window.__craftApp.command('document.text'));
    expect(docText.text).toContain(THAI);
    await page.evaluate(() => window.__craftApp.command('edit.paste', 'ถอดเสียงทดสอบ '));
    expect((await page.evaluate(() => window.__craftApp.command('document.text'))).text).toContain('ถอดเสียงทดสอบ');
    // คำสั่งนอกรายการที่ runner ยอมรับ = ไม่ตอบ (หมดเวลา) ไม่รัน
    await page.evaluate(() => { window.__badCmd = window.__craftApp.command('file.new').then(() => 'ran', (e) => e.code); });
    // ไม่มีแถบท้ายจอ: แอปยาวถึงขอบล่างของหน้าต่าง
    const stage = await page.locator('.cra-stage').boundingBox();
    expect(Math.abs(stage.y + stage.height - 800)).toBeLessThan(2);
    // ปุ่มเสียงในริบบอนของแอป (patch 0005) ส่ง wordcraft:tool — ออฟไลน์ (ไม่ใช่ pages.dev) สรุปประชุมใช้ไม่ได้ = บอกในแถบหัว
    await page.frameLocator('#craFrame').locator('body').evaluate(() => parent.postMessage({ type: 'wordcraft:tool', id: 'summary' }, location.origin));
    await expect(page.locator('#wpStatus')).toHaveClass(/err/);
    // ข้อความจากหน้าต่างอื่น (ไม่ใช่ iframe ของแอป) ถูกเมิน
    await page.evaluate(() => { document.getElementById('wpStatus').className = 'status'; window.postMessage({ type: 'wordcraft:tool', id: 'summary' }, location.origin); });
    await page.waitForTimeout(300);
    await expect(page.locator('#wpStatus')).not.toHaveClass(/err/);

    /* เครื่องมือเสียงกับแอปจริง: ตัวถอดเสียง/ตัวพูดเป็นตัวหลอก */
    const tool = (id) => page.frameLocator('#craFrame').locator('body').evaluate((_, t) => parent.postMessage({ type: 'wordcraft:tool', id: t }, location.origin), id);
    // อ่านจบเอง → ปุ่มหยุดหาย + เครื่องมืออื่นใช้ต่อได้ (เดิมค้างที่ "กำลังอ่าน")
    await page.evaluate(() => { window.TanotSpeak = { speak: (t, say, end) => { window.__spoke = t; window.__end = end; }, stop: () => {} }; });
    await tool('speak');
    await expect(page.locator('#wpCancel')).toHaveText('หยุดอ่าน');
    expect(await page.evaluate(() => window.__spoke)).toContain(THAI);
    await page.evaluate(() => window.__end());
    await expect(page.locator('#wpCancel')).toBeHidden();
    // ประชุมยาว (> 200,000 ไบต์ต่อครั้งที่แอปรับ) เข้าเอกสารครบทุกบรรทัดตามลำดับ
    const lines = Array.from({ length: 900 }, (_, i) => `บรรทัดที่ ${i} ` + 'ประชุมสมมุติเรื่องงบประมาณ '.repeat(4).trim());
    await page.evaluate((text) => {
      window.TanotMedia.decode16k = async () => ({});
      window.TanotMedia.transcribeLocalDetailed = async () => ({ text: 'x', segments: [] });
      window.AsrCalc.render = () => text;
    }, lines.join('\n'));
    expect(Buffer.byteLength(lines.join('\n'))).toBeGreaterThan(200000);
    const audio = { name: 'a.wav', mimeType: 'audio/wav', buffer: Buffer.from('x') };
    // แทรกไม่สำเร็จ → ข้อความไม่หาย กด "แทรกอีกครั้ง" ได้
    await page.evaluate(() => { const a = window.__craftApp; window.__cmd = a.command; a.command = () => Promise.reject(Object.assign(new Error('x'), { code: 'timeout' })); });
    await page.locator('#wpAudio').setInputFiles(audio);
    await expect(page.locator('#wpCancel')).toHaveText('แทรกอีกครั้ง');
    expect(await page.evaluate(() => localStorage.getItem('tanot:media:log') || '')).not.toContain('ประชุมสมมุติ');
    await page.evaluate(() => { window.__craftApp.command = window.__cmd; });
    await page.locator('#wpCancel').click();
    await expect(page.locator('#wpStatus')).toHaveText('แทรกข้อความลงเอกสารแล้ว', { timeout: 60000 });
    await expect(page.locator('#wpCancel')).toBeHidden();
    const after = (await page.evaluate(() => window.__craftApp.command('document.text'))).text;
    expect(after.split(/\n+/).filter((l) => l.includes('บรรทัดที่')).map((l) => l.slice(l.indexOf('บรรทัดที่')).slice(0, lines[899].length).trim().split(' ')[1])).toEqual(lines.map((_, i) => String(i)));

    await page.locator('#craFrame').click({ position: { x: 640, y: 400 } });
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/\.docx$/);
    const saved = fs.readFileSync(await file.path());
    expect(saved.subarray(0, 2).toString('latin1')).toBe('PK');
    const { value } = await mammoth.extractRawText({ buffer: saved });
    expect(value).toContain(THAI);
    expect(value).toContain('Second line');
    expect(value).toContain('ถอดเสียงทดสอบ');
    expect(await page.evaluate(() => window.__badCmd)).toBe('timeout');
    expect(errors).toEqual([]);
  });

  test('มือถือ 390: ไม่โหลดแอปเอง · แสดงขนาด MB + ปุ่มเปิดต่อ → เริ่มโหลด', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { wasmHits } = await setup(context, page, { wasm: '404' });
    await page.goto('/word-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    const fonts = LIB.docFonts.files.reduce((s, f) => s + LIB.files[f].bytes, 0);
    const mb = ((LIB.files['wordcraft_app.js'].bytes + WASM_BYTES + fonts) / 1048576).toFixed(1);
    await expect(page.locator('#craGateText')).toContainText(mb + ' MB');
    expect(wasmHits).toEqual([]);
    expect(await page.locator('#craFrame').getAttribute('src')).toBeNull();
    await page.locator('#craGo').click();
    await expect(page.locator('#craErr')).toBeVisible();
    expect(wasmHits.length).toBeGreaterThan(0);
  });

  test('wasm 404 = ข้อความ th/en + ปุ่มลองใหม่ + problem log · หน้า EN', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(context, page, { wasm: '404' });
    await page.goto('/word-pro.html');
    await expect(page.locator('#craErrText')).toContainText('ไม่พบไฟล์ของเครื่องมือนี้');
    await expect(page.locator('#craRetry')).toBeVisible();
    const log = await page.evaluate(() => localStorage.getItem('tanot:media:log') || '');
    expect(log).toContain('wordcraft-app/wordcraft_app_bg');
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('#craErrText')).toContainText('were not found');
    await expect(page.locator('h1')).toHaveText('Word');
    await expect(page.locator('#craRetry')).toContainText('Try again');
  });

  test('wasm ไม่ตรง sha256 = integrity (ไม่รันไฟล์ที่ผิด)', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { wasmHits } = await setup(context, page, { wasm: 'bad' });
    await page.goto('/word-pro.html');
    await expect(page.locator('#craErrText')).toContainText('เสียหายหรือไม่ครบ');
    expect(wasmHits).toEqual([wasmHits[0], wasmHits[0]]);
  });
});
