// @ts-check
// โปรแกรมเอกสาร (word-pro.html + craft-app.js) — WordCraft แบบโปรแกรมเต็ม wasm ตัวจริงใน vendor/craft/wordcraft-app-*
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

// styles.xml ที่มีแค่ Normal (ไม่มี Heading/สไตล์ตาราง)
async function normalOnly(buf) {
  const z = await JSZip.loadAsync(buf);
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + W + '>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>');
  z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('[Content_Types].xml', (await z.file('[Content_Types].xml').async('string')).replace('</Types>',
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'));
  return z.generateAsync({ type: 'nodebuffer' });
}

// รูป BMP สุ่ม (บีบไม่ลง) ~6 MB ในเอกสาร
async function sampleBigDocx() {
  const z = await JSZip.loadAsync(await sampleDocx());
  const w = 1500, h = 1400, bmp = Buffer.alloc(54 + w * h * 3);
  bmp.write('BM'); bmp.writeUInt32LE(bmp.length, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(w, 18); bmp.writeInt32LE(h, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28);
  crypto.randomFillSync(bmp, 54);
  z.file('word/media/image1.bmp', bmp);
  z.file('[Content_Types].xml', (await z.file('[Content_Types].xml').async('string')).replace('<Default Ext', '<Default Extension="bmp" ContentType="image/bmp"/><Default Ext'));
  z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.bmp"/></Relationships>');
  const pic = '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="2857500" cy="2667000"/><wp:docPr id="1" name="p"/>'
    + '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
    + '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="p"/><pic:cNvPicPr/></pic:nvPicPr>'
    + '<pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId9"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
    + '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2857500" cy="2667000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'
    + '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p></w:body>';
  z.file('word/document.xml', (await z.file('word/document.xml').async('string')).replace('</w:body>', pic));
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

  test('manifest: ไฟล์ตรง sha256 · ≤ 25 MiB · license · ไม่มีชื่อแบรนด์ในแอป', async () => {
    expect(LIB, 'libs["wordcraft-app"]').toBeTruthy();
    for (const [f, m] of Object.entries(LIB.files)) {
      const b = fs.readFileSync(path.join(ROOT, LIB.dir, f));
      expect(crypto.createHash('sha256').update(b).digest('hex'), f).toBe(m.sha256);
      expect(b.length, f).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
    expect(Object.keys(LIB.files)).toEqual(expect.arrayContaining([
      'wordcraft_app.js', 'LICENSE-MIT', 'NOTICE.txt', 'ATTRIBUTION.md', 'THIRD-PARTY.txt', 'OFL-noto-sans-thai.txt', ...PARTS,
    ]));
    const whole = Buffer.concat(PARTS.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(whole.length).toBe(WASM_BYTES);
    expect(whole.subarray(0, 4).toString('hex')).toBe('0061736d');
    const glue = fs.readFileSync(path.join(ROOT, LIB.dir, 'wordcraft_app.js'), 'utf8');
    expect(glue).not.toMatch(/^\s*import\s.+from\s/m);
    // ชื่อแบรนด์ของต้นทางต้องไม่อยู่ในข้อความของแอป — ยกเว้นคำธรรมดา "artcraft" ในพจนานุกรมตรวจคำสะกด (บรรทัดเดียวทั้งคำ) + รหัสธีม craft.artcraft — ชุดเดียวกับ brand-check.mjs
    const text = (whole.toString('latin1') + glue).replace(/\nartcraft\n|craft\.artcraft|artcraft(?=\{\s*"schema")/g, '\n');
    expect(text).not.toMatch(/khiankrub|kruboffice|artcraft|tanotpdf|discord\.gg|chanonss/i);
    expect(whole.toString('utf8')).not.toContain('เขียนครับ');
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
    // ภาษาเมนูและธีมของแอปตามเว็บ ทั้งตอนเริ่มและตอนสลับ
    const ui = () => app.evaluate(async () => [(await window.wordcraft.execute('ui.language', {})).effective, (await window.wordcraft.execute('ui.theme', {})).theme]);
    await expect.poll(ui).toEqual(['th', 'light']);
    await page.evaluate(() => { window.OME_LANG.set('en'); window.OmeTheme.set('theme', 'dark'); });
    await expect.poll(ui).toEqual(['en', 'dark']);
    await page.evaluate(() => { window.OME_LANG.set('th'); window.OmeTheme.set('theme', 'light'); });
    await expect.poll(ui).toEqual(['th', 'light']);

    // แม่แบบราชการ + ตรายาง: แทรกสองดวงติดกันได้ทั้งคู่ · ไม่เหลือชื่อโปรแกรมต้นทางในเอกสาร
    const run = (id, v) => app.evaluate(([i, p]) => window.wordcraft.execute(i, p), [id, v || {}]);
    await run('file.new', { template: 'memo' });
    expect((await run('document.text')).text).toContain('ส่วนราชการ');
    const a = await run('insert.stamp', { id: 'receive', unit: 'หน่วยงานสมมุติ' });
    const b = await run('insert.stamp', { id: 'assign' });
    expect(a.story).not.toBe(b.story);
    expect((await run('insert.stamp')).stamps.length).toBeGreaterThanOrEqual(10);
    await run('ui.backstage', { value: false });

    await app.evaluate(() => {
      window.__opened = [];
      window.addEventListener('message', (e) => { if (e.data && e.data.type === 'wordcraft:open') window.__opened.push(e.data.name + ':' + e.data.bytes.byteLength); });
    });
    const docx = await normalOnly(await sampleDocx());
    await page.locator('#craFile').setInputFiles({ name: 'ทดสอบ.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx });
    await expect.poll(() => app.evaluate(() => window.__opened)).toEqual(['ทดสอบ.docx:' + docx.length]);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__craftApp.state())).toBe('ready');

    // คำสั่งจากหน้า: อ่านข้อความทั้งเอกสาร + แทรกข้อความที่เคอร์เซอร์ — ตัวที่แผงเสียง/AI ของหน้าใช้
    const docText = await page.evaluate(() => window.__craftApp.command('document.text'));
    expect(docText.text).toContain(THAI);
    await page.evaluate(() => window.__craftApp.command('edit.paste', 'ถอดเสียงทดสอบ '));
    expect((await page.evaluate(() => window.__craftApp.command('document.text'))).text).toContain('ถอดเสียงทดสอบ');
    expect(await page.evaluate(() => window.__craftApp.command('no.such').then(() => 'ran', (e) => e.code))).toBe('failed');
    // ไม่มีแถบท้ายจอ: แอปยาวถึงขอบล่างของหน้าต่าง
    const stage = await page.locator('.cra-stage').boundingBox();
    expect(Math.abs(stage.y + stage.height - 800)).toBeLessThan(2);
    // ปุ่มเสียงในริบบอนของแอป ส่ง wordcraft:tool — ออฟไลน์ (ไม่ใช่ pages.dev) สรุปประชุมใช้ไม่ได้ = บอกในแถบหัว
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

    // styles.xml ของไฟล์มีแค่ Normal (Word เขียนสไตล์ลงไฟล์เฉพาะที่ใช้แล้ว — ไฟล์ที่ไม่เคยมีหัวเรื่อง/PDF ที่แปลงมา):
    // หัวเรื่อง 1-3 + แทรกสเปรดชีต เติมสไตล์มาตรฐานให้เอง (เดิมขึ้น "no style Heading1" / "no table style GridTable1Light" — แพตช์ 0003)
    for (const n of [1, 2, 3]) await run('para.heading' + n);
    await run('para.style', { style: 'Normal' });
    await run('insert.spreadsheet', { csv: 'ตารางก,ตารางข\n1,2' });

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
    expect(value).toContain('ตารางก');
    const styles = await (await JSZip.loadAsync(saved)).file('word/styles.xml').async('string');
    for (const id of ['Heading1', 'Heading2', 'Heading3', 'GridTable1Light']) expect(styles).toContain('w:styleId="' + id + '"');
    expect(errors).toEqual([]);
  });

  // Google ปลอม: ลงชื่อเข้าใช้ + Drive API v3 (multipart / resumable / PATCH / alt=media) · files = ไฟล์ใน Drive
  async function fakeDrive(context) {
    const files = {}; const calls = []; let n = 0; let pending = null;
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Location' };
    await context.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({
      contentType: 'text/javascript',
      body: 'window.google={accounts:{oauth2:{initTokenClient:(o)=>({requestAccessToken(){parent.__oauth=[o.client_id,o.scope];setTimeout(()=>o.callback({access_token:"tok",expires_in:3600}),20)}})}}};',
    }));
    await context.route('https://www.googleapis.com/**', async (r) => {
      const q = r.request(); const u = new URL(q.url()); const body = q.postDataBuffer() || Buffer.alloc(0);
      const json = (o, h) => r.fulfill({ headers: { ...cors, ...h }, contentType: 'application/json', body: JSON.stringify(o) });
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const type = u.searchParams.get('uploadType');
      calls.push(q.method() + (type ? ' ' + type : ''));
      if (q.method() !== 'PUT') expect(q.headers().authorization).toBe('Bearer tok');
      const last = u.pathname.split('/').pop();
      const add = (name, bytes) => { const id = 'driveFile' + (++n); files[id] = { name, v: 1, bytes }; return json({ id }); };
      if (q.method() === 'POST' && type === 'multipart') return add(/"name":"([^"]+)"/.exec(body.toString('utf8'))[1], body.subarray(body.indexOf('PK\x03\x04')));
      if (q.method() === 'POST' && type === 'resumable') { pending = JSON.parse(body.toString('utf8')).name; return json({}, { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=x' }); }
      if (q.method() === 'PUT') return add(pending, body);
      if (last === 'files') return json({ files: Object.entries(files).map(([id, f]) => ({ id, name: f.name })) });
      const f = files[last];
      if (q.method() === 'PATCH') { f.bytes = body; f.v += 1; return json({ version: String(f.v) }); }
      if (u.searchParams.get('alt') === 'media') return r.fulfill({ headers: cors, body: f.bytes });
      return json({ version: String(f.v) });
    });
    return { files, calls };
  }

  test('Google Drive (จำลอง): บันทึกเป็น → ตั้งชื่อ → Ctrl+S ทับไฟล์เดิม → เปิดกลับ · ถูกแก้จากที่อื่น = ไม่ทับ · ไฟล์ > 5 MB', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const { files, calls } = await fakeDrive(context);
    const external = [];
    page.on('request', (r) => { if (/google/.test(new URL(r.url()).hostname) && !/^fonts\./.test(new URL(r.url()).hostname)) external.push(r.url()); });
    await page.goto('/word-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    const docText = () => page.evaluate(() => window.__craftApp.command('document.text').then((v) => v.text));
    const dirty = () => page.evaluate(() => window.__craftApp.isDirty());
    // แอปวาดบน canvas → กดตามพิกัดที่จอ 1280×800 (ดูภาพหน้าจอเมื่อหน้าตาของแอปเปลี่ยน)
    const click = async (x, y, ms = 1200) => { await page.mouse.move(x, y); await page.waitForTimeout(200); await page.mouse.click(x, y); await page.waitForTimeout(ms); };
    const FILE = [28, 150]; const OPEN = [78, 256]; const SAVE = [78, 412]; const BACK = [12, 147];
    const open = async (name, buffer) => {
      await page.locator('#craFile').setInputFiles({ name, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer });
      await page.waitForTimeout(2500);
    };

    await open('ต้นฉบับ.docx', await sampleDocx());
    await click(...FILE); await click(...SAVE);
    expect(external, 'ไม่ติดต่อ Google ก่อนกดเชื่อมต่อ').toEqual([]);
    await click(318, 300, 1500); // เชื่อมต่อ Google Drive
    const oauth = await page.evaluate(() => window.__oauth);
    expect(oauth[0]).toBe(/CLIENT_ID\s*=\s*'([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'drive-backup.js'), 'utf8'))[1]);
    expect(oauth[1]).toBe('https://www.googleapis.com/auth/drive.file');
    await click(430, 278, 400); // ช่องชื่อเอกสาร
    await page.keyboard.press('Control+a'); await page.keyboard.type('Plan A'); await page.waitForTimeout(500);
    await click(350, 308, 0); // บันทึกสำเนาใหม่
    await expect.poll(() => Object.values(files).map((f) => f.name)).toEqual(['Plan A.docx']);
    const first = Object.values(files)[0];
    expect((await mammoth.extractRawText({ buffer: first.bytes })).value).toContain(THAI);
    await expect.poll(dirty).toBe(false);

    // ผูกกับไฟล์ใน Drive แล้ว: Ctrl+S เขียนทับไฟล์เดิม ไม่ดาวน์โหลด ไม่สร้างไฟล์ใหม่
    await click(...BACK); await click(600, 500, 500);
    await page.evaluate(() => window.__craftApp.command('edit.paste', 'แก้ครั้งที่สอง '));
    await expect.poll(dirty).toBe(true);
    await page.keyboard.press('Control+s');
    await expect.poll(() => first.v).toBe(2);
    expect((await mammoth.extractRawText({ buffer: first.bytes })).value).toContain('แก้ครั้งที่สอง');
    await expect.poll(dirty).toBe(false);

    // อีกเครื่องแก้ไฟล์ไปแล้ว → ไม่เขียนทับ และเอกสารยังนับว่ายังไม่บันทึก
    first.v = 9;
    await page.evaluate(() => window.__craftApp.command('edit.paste', 'ห้ามทับ '));
    await page.waitForTimeout(500); await page.keyboard.press('Control+s'); await page.waitForTimeout(2500);
    expect(first.v).toBe(9);
    expect((await mammoth.extractRawText({ buffer: first.bytes })).value).not.toContain('ห้ามทับ');
    expect(await dirty()).toBe(true);

    first.v = 2; // กลับเป็นรุ่นที่แอปรู้จัก → บันทึกได้ (ไม่งั้นแอปถามก่อนเปิดไฟล์ใหม่)
    await page.keyboard.press('Control+s');
    await expect.poll(dirty).toBe(false);

    // ไฟล์ใหญ่กว่า 5 MB ไปทาง resumable
    const big = await sampleBigDocx();
    await open('big.docx', big);
    await click(...FILE); await click(...SAVE); await click(350, 308, 0);
    await expect.poll(() => Object.values(files).map((f) => f.name), { timeout: 60000 }).toEqual(['Plan A.docx', 'big.docx']);
    expect(calls).toContain('POST resumable');
    expect(Object.values(files)[1].bytes.length).toBeGreaterThan(5 * 1024 * 1024);

    // เปิดกลับจาก Drive
    await expect.poll(dirty).toBe(false);
    await click(...OPEN); await click(330, 248, 2000);
    await click(300, 278, 2500); // แถวแรก = Plan A (ตามลำดับที่ Drive ตอบ)
    await expect.poll(docText).toContain('แก้ครั้งที่สอง');
    expect(errors).toEqual([]);
    // ไม่เก็บ token และไม่มีชื่อไฟล์ใน problem log
    const store = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    expect(store).not.toContain('"tok"');
    expect(await page.evaluate(() => localStorage.getItem('tanot:media:log') || '')).not.toContain('Plan A');
  });

  test('มือถือ 390: ไม่โหลดแอปเอง · แสดงขนาด MB + ปุ่มเปิดต่อ → เริ่มโหลด', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { wasmHits } = await setup(context, page, { wasm: '404' });
    await page.goto('/word-pro.html');
    await expect(page.locator('#craGate')).toBeVisible();
    // ป้ายบอกขนาดที่ดาวน์โหลดจริง (หลังบีบอัด) ไม่ใช่ขนาดไฟล์ดิบ
    const mb = Math.ceil((LIB.files['wordcraft_app.js'].brotli + LIB.wasm.brotli) / 1048576);
    await expect(page.locator('#craGateText')).toContainText(mb + ' MB');
    expect(wasmHits).toEqual([]);
    expect(await page.locator('#craFrame').getAttribute('src')).toBeNull();
    await page.locator('#craGo').click();
    await expect(page.locator('#craErr')).toBeVisible();
    expect(wasmHits.length).toBeGreaterThan(0);
  });

  test('จอสัมผัส iPhone: แตะ = คลิกเดียว + พิมพ์ได้ · ปัด = เลื่อน · กดค้างลาก = เลือกข้อความ · ถ่างนิ้ว = ซูม · เต็มจอไม่ใช้ Fullscreen API', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 393, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    // iPhone ไม่มี Fullscreen API ให้หน้าเว็บ
    await page.addInitScript(() => { for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(document, k, { get: () => false }); });
    const { errors } = await setup(context, page);
    await page.goto('/word-pro.html');
    await page.locator('#craGo').tap();
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    // แถบหัวแถวเดียว ไม่ล้น · แอปถึงขอบล่าง
    const bar = await page.locator('.cra-bar').boundingBox();
    expect(bar.height).toBeLessThan(60);
    const stage = await page.locator('.cra-stage').boundingBox();
    // หน้า app บนจอสัมผัส: แถบเมนูล่างแทนแถบบน ทั้งแอปอยู่สูงขึ้นเท่าแถบ (UP)
    const tabbar = await page.locator('.ome-tabbar').boundingBox(), UP = 700 - tabbar.y;
    expect(Math.abs(stage.y + stage.height - tabbar.y)).toBeLessThan(2);
    const app = page.frame({ url: /craft-frame/ });
    const run = (id, v) => app.evaluate(([i, p]) => window.wordcraft.execute(i, p), [id, v || {}]);
    await run('file.new', { template: 'memo' });
    await run('ui.backstage', { value: false });
    await page.waitForTimeout(1500);

    const cdp = await context.newCDPSession(page);
    const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([px, py], id) => ({ x: px, y: py - UP, id })) });
    const drag = async (from, to, hold) => {
      await fire('touchStart', from); if (hold) await page.waitForTimeout(hold);
      for (let i = 1; i <= 10; i++) { await fire('touchMove', from.map(([fx, fy], k) => [fx + (to[k][0] - fx) * i / 10, fy + (to[k][1] - fy) * i / 10])); await page.waitForTimeout(16); }
      await fire('touchEnd', []); await page.waitForTimeout(900);
    };
    const tap = async (px, py) => { await fire('touchStart', [[px, py]]); await page.waitForTimeout(50); await fire('touchEnd', []); await page.waitForTimeout(900); };
    const view = () => page.screenshot({ clip: { x: 40, y: 250 - UP, width: 320, height: 380 } });

    // แถบปุ่มแถวเดียวล่างจอ: ^ กางริบบอนเต็มค้างไว้ (คลิกซ้อน = เปิดแล้วปิดทันที) → แตะซ้ำปิด
    const under = () => page.screenshot({ clip: { x: 0, y: 540 - UP, width: 393, height: 100 } });
    const closed = await under();
    await tap(370, 674);
    expect((await under()).equals(closed)).toBe(false);
    await tap(370, 674);
    expect((await under()).equals(closed)).toBe(true);

    await tap(250, 330);
    expect(await app.evaluate(() => document.activeElement.tagName)).toBe('INPUT'); // ช่องรับข้อความได้ focus = แป้นพิมพ์ขึ้น
    await page.keyboard.insertText('ทดสอบแตะ');
    await expect.poll(async () => (await run('document.text')).text).toContain('ทดสอบแตะ');
    const text = (await run('document.text')).text;

    await drag([[120, 300]], [[290, 300]], 520);
    const s = await run('document.selection');
    expect(s.anchor).not.toEqual(s.focus);
    // ตัวหนาในแถบ: แตะครั้งเดียวมีผล และช่องรับข้อความไม่เสีย focus เลย (iOS จะหุบแป้นพิมพ์)
    await app.evaluate(() => { window.__out = 0; document.addEventListener('focusout', () => { window.__out++; }, true); });
    await tap(26, 674);
    expect((await run('document.selection')).format.bold).toBe(true);
    expect(await app.evaluate(() => window.__out)).toBe(0);

    await tap(200, 600);
    const top = await view();
    await drag([[200, 600]], [[200, 420]]);
    expect((await view()).equals(top)).toBe(false);
    const c = await run('document.selection');
    expect(c.anchor).toEqual(c.focus); // ปัดแล้วไม่กลายเป็นเลือกข้อความ

    // ตั้ง 40% ก่อน แล้วถ่างนิ้วเกือบ 3 เท่า (view.zoom ไม่ใส่ค่า = เปิดกล่องซูมและคืนค่าปัจจุบัน)
    await run('view.zoom', { value: 40 });
    await page.waitForTimeout(500);
    await drag([[160, 480], [240, 480]], [[90, 480], [310, 480]]);
    expect((await run('view.zoom')).zoom).toBeGreaterThan(0.6);
    expect((await run('document.text')).text).toBe(text);

    // แท็บตาราง 2 แท็บมีแถบปุ่มแถวเดียวของตัวเอง — ไม่กางริบบอนเต็มทับครึ่งจอเหมือนแท็บที่ไม่มีแถบ
    // (วัดที่ขอบซ้ายนอกกระดาษเหนือแถบ: ไม่มีเคอร์เซอร์กะพริบ · ริบบอนเต็ม/แถบสูงเกินจะทับตรงนั้น)
    await tap(330, 305); // ปิดกล่องซูมที่ view.zoom (ไม่ใส่ค่า) เปิดค้างไว้
    await run('insert.table', { rows: 3, cols: 3 });
    await page.waitForTimeout(1200);
    const edge = () => page.screenshot({ clip: { x: 0, y: 540 - UP, width: 10, height: 108 } });
    const home = await edge();
    for (const tab of ['Table Design', 'Table Layout']) {
      await run('ui.tab', { tab });
      await page.waitForTimeout(900);
      expect((await edge()).equals(home), tab).toBe(true);
    }
    // ปุ่มแรกของเค้าโครงตาราง = เมนูเลือก → เลือกตาราง
    await tap(26, 674);
    await tap(60, 630); // เลือกตาราง
    const all = await run('document.selection');
    expect(all.anchor).not.toEqual(all.focus);
    await run('ui.tab', { tab: 'Table Design' });
    await page.waitForTimeout(600);
    await tap(26, 674); // เมนูกริดสไตล์ตารางเปิดเหนือแถบ (ทับขอบซ้าย)
    expect((await edge()).equals(home)).toBe(false);
    await tap(26, 674);
    await run('ui.tab', { tab: 'Home' });

    await page.locator('#craFull').tap();
    await expect(page.locator('.ome-tabbar')).toBeHidden();
    await expect(page.locator('#craFull')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#craFull').tap();
    await expect(page.locator('.ome-tabbar')).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });

  test('พูดเป็นข้อความสด: คำขึ้นที่เคอร์เซอร์ (ยังไม่ลงเอกสาร) → จบประโยคแทรกครั้งเดียว · ฟังต่อเอง · กดหยุดไม่ทิ้งคำท้าย · ใช้ไม่ได้ = อัดแล้วถอด', async ({ context, page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.addInitScript(() => {
      window.__runs = 0;
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        constructor() { window.__sr = this; window.__runs++; }
        start() { if (window.__deny) setTimeout(() => { this.onerror({ error: 'not-allowed' }); this.onend(); }, 20); }
        stop() { setTimeout(() => this.onend(), 20); }
        abort() { this.stop(); }
        emit(list) { this.onresult({ results: list.map(([t, f]) => { const r = [{ transcript: t, confidence: 0.9 }]; r.isFinal = !!f; return r; }) }); }
      };
    });
    const { errors } = await setup(context, page);
    await page.goto('/word-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    const app = page.frame({ url: /craft-frame/ });
    const run = (id, v) => app.evaluate(([i, p]) => window.wordcraft.execute(i, p), [id, v || {}]);
    const text = async () => (await run('document.text')).text.trim();
    const tool = () => app.evaluate(() => parent.postMessage({ type: 'wordcraft:tool', id: 'dictate' }, location.origin));
    const emit = (list) => page.evaluate((l) => window.__sr.emit(l), list);
    // ยังไม่มีเอกสาร = บอก ไม่เปิดไมค์ค้าง
    await tool();
    await expect(page.locator('#wpStatus')).toHaveText('เปิดหรือสร้างเอกสารก่อน');
    await run('file.new');
    await run('ui.backstage', { value: false });
    await page.waitForTimeout(1200);

    await tool();
    await expect(page.locator('#wpCancel')).toHaveText('หยุดฟัง');
    await page.waitForTimeout(700);
    const shot = () => page.screenshot({ clip: { x: 60, y: 250, width: 900, height: 450 } });
    const before = await shot();
    await emit([['ปิดสวิตช์']]);
    await page.waitForTimeout(600);
    expect((await shot()).equals(before)).toBe(false); // เห็นคำที่กำลังพูด
    expect(await text()).toBe('');
    await emit([['ปิดสวิตช์ไฮดรอลิก', 1]]);
    await expect.poll(text).toBe('ปิดสวิตช์ไฮดรอลิก');
    await emit([['ปิดสวิตช์ไฮดรอลิก', 1], ['แล้วรอ']]);
    await page.evaluate(() => window.__sr.onend()); // เบราว์เซอร์หยุดเองเมื่อเงียบ
    await expect.poll(text).toBe('ปิดสวิตช์ไฮดรอลิก แล้วรอ');
    await expect.poll(() => page.evaluate(() => window.__runs)).toBe(3);
    await emit([['คำท้าย']]);
    await tool();
    await expect.poll(text).toBe('ปิดสวิตช์ไฮดรอลิก แล้วรอ คำท้าย');
    await expect(page.locator('#wpCancel')).toBeHidden();
    await run('edit.undo');
    expect(await text()).toBe('ปิดสวิตช์ไฮดรอลิก แล้วรอ'); // เลิกทำทีละประโยค

    // ตัวฟังสดใช้ไม่ได้ → อัดแล้วถอด
    await page.evaluate(() => {
      window.__deny = true;
      navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {}, addEventListener() {} }] });
      window.MediaRecorder = class extends EventTarget { start() {} stop() { const e = new Event('dataavailable'); e.data = new Blob(['x']); this.dispatchEvent(e); this.dispatchEvent(new Event('stop')); } };
      window.TanotMedia.decode16k = async () => ({});
      window.TanotMedia.transcribeLocalDetailed = async () => ({ text: 'จากการอัด', segments: [] });
    });
    await tool();
    await page.waitForTimeout(500);
    await expect(page.locator('#wpCancel')).toHaveText('หยุดฟัง');
    await tool();
    await expect.poll(text).toContain('จากการอัด');
    expect(await page.evaluate(() => localStorage.getItem('tanot:media:log') || '')).not.toMatch(/สวิตช์|คำท้าย/);
    expect(errors).toEqual([]);
  });

  test('อัดประชุม (เสียงสังเคราะห์): ข้อความขึ้นสด · ไม่ปิดเองเมื่อเงียบ · ตัวจับเวลา + Wake Lock · หยุด = ดาวน์โหลดไฟล์เสียง / ถอดใหม่ทั้งก้อน → สรุปข้อความนั้น · ไม่มีตัวฟังสด = อัดแล้วถอดทีละช่วง', async ({ context, page }) => {
    // ปุ่มอยู่ในริบบอน (ตรวจทาน › เสียงพูด + แถบมือถือ) ของ wasm รุ่นนี้
    const wasm = Buffer.concat(PARTS.map((f) => fs.readFileSync(path.join(ROOT, LIB.dir, f))));
    expect(wasm.includes(Buffer.from('ui.host.record'))).toBe(true);
    expect(wasm.includes(Buffer.from('อัด\\nประชุม')) || wasm.includes(Buffer.from('อัด\nประชุม'))).toBe(true);

    await page.setViewportSize({ width: 1100, height: 800 });
    await page.addInitScript(() => {
      window.TANOT_WORD_VOICE = { idleMs: 800, partMin: 300, partMax: 900 };
      window.__wake = 0;
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__wake++; return { release() { window.__wakeOff = true; } }; } } });
      // ไมค์ = เสียงสังเคราะห์ 440 Hz (MediaRecorder / decode16k ตัวจริงของเบราว์เซอร์)
      navigator.mediaDevices.getUserMedia = async () => {
        const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination();
        o.frequency.value = 440; g.gain.value = 0.3; o.connect(g).connect(d); o.start(); ac.resume();
        window.__stream = d.stream; window.__mics = (window.__mics || 0) + 1;
        return d.stream;
      };
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        constructor() { window.__sr = this; }
        start() {}
        stop() { setTimeout(() => this.onend(), 20); }
        abort() { this.stop(); }
        emit(list) { this.onresult({ results: list.map(([t, f]) => { const r = [{ transcript: t, confidence: 0.9 }]; r.isFinal = !!f; return r; }) }); }
      };
    });
    const { errors } = await setup(context, page);
    await page.goto('/word-pro.html');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    const app = page.frame({ url: /craft-frame/ });
    const run = (id, v) => app.evaluate(([i, p]) => window.wordcraft.execute(i, p), [id, v || {}]);
    const text = async () => (await run('document.text')).text.trim();
    const tool = () => app.evaluate(() => parent.postMessage({ type: 'wordcraft:tool', id: 'record' }, location.origin));
    await tool();
    await expect(page.locator('#wpStatus')).toHaveText('เปิดหรือสร้างเอกสารก่อน');
    expect(await page.evaluate(() => window.__mics || 0)).toBe(0);
    await run('file.new');
    await run('ui.backstage', { value: false });
    await page.waitForTimeout(1200);

    await tool();
    await expect(page.locator('#wpCancel')).toHaveText('หยุดอัด');
    await expect(page.locator('#wpStatus')).toHaveText(/^กำลังอัดประชุม 0:\d\d$/);
    await page.evaluate(() => window.__sr.emit([['เปิดประชุมวาระที่หนึ่ง', 1]]));
    await expect.poll(text).toBe('เปิดประชุมวาระที่หนึ่ง');
    await page.waitForTimeout(2600); // เงียบเกิน idleMs ของพูดเป็นข้อความ — อัดประชุมต้องฟังต่อ
    await expect(page.locator('#wpCancel')).toHaveText('หยุดอัด');
    await expect(page.locator('#wpStatus')).toHaveText(/^กำลังอัดประชุม 0:(0[2-9]|[1-5]\d)$/);
    await page.evaluate(() => window.__sr.emit([['เปิดประชุมวาระที่หนึ่ง', 1], ['คำท้าย']]));
    expect(await page.evaluate(() => window.__wake)).toBeGreaterThan(0);
    await page.locator('#wpCancel').click(); // ปุ่มหยุดท้ายแถบหัว (หรือกดปุ่มในริบบอนซ้ำ)
    await expect(page.locator('#wpRec')).toBeVisible();
    await expect.poll(text).toBe('เปิดประชุมวาระที่หนึ่ง คำท้าย'); // คำที่ยังไม่ยืนยันไม่ถูกทิ้ง
    await expect(page.locator('#wpRecInfo')).toHaveText(/^อัดไว้ 0:(0[3-9]|[1-5]\d) · \d+(\.\d)? MB$/);
    await expect(page.locator('#wpRecAsr')).toBeVisible();
    await expect(page.locator('#wpRecSum')).toBeHidden();
    expect(await page.evaluate(() => window.__stream.getTracks().every((t) => t.readyState === 'ended'))).toBe(true);
    expect(await page.evaluate(() => window.__wakeOff)).toBe(true);
    expect(await page.evaluate(() => window.__mics)).toBe(1); // ไมค์ตัวเดียวทั้งพิมพ์สดและเก็บเสียง

    // ดาวน์โหลด = ไฟล์เสียงทั้งประชุม เปิดได้จริง
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#wpRecSave').click()]);
    expect(dl.suggestedFilename()).toMatch(/^ประชุม-\d{4}-\d\d-\d\d-\d{4}\.(webm|ogg|m4a)$/);
    const audio = fs.readFileSync(await dl.path());
    const secs = await page.evaluate(async (b64) => {
      const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return (await window.TanotMedia.decode16k(u.buffer)).duration;
    }, audio.toString('base64'));
    expect(secs).toBeGreaterThan(2.5);

    // ถอดใหม่จากไฟล์ทั้งก้อน (decode16k ตัวจริง) → แทรกที่เคอร์เซอร์ → สรุปเฉพาะข้อความนั้น
    await page.evaluate(() => {
      window.TanotMedia.transcribeLocalDetailed = async (o) => { window.__dur = o.dec.duration; return { text: 'ข้อความจากไฟล์ทั้งก้อน', segments: [] }; };
    });
    await page.locator('#wpRecAsr').click();
    await expect.poll(text).toContain('ข้อความจากไฟล์ทั้งก้อน');
    expect(await page.evaluate(() => window.__dur)).toBeGreaterThan(2.5);
    await expect(page.locator('#wpRec')).toBeVisible();
    await expect(page.locator('#wpRecSum')).toBeVisible();
    await expect(page.locator('#wpRecAsr')).toBeHidden();
    await page.evaluate(() => {
      window.AiClient.available = () => true;
      window.TanotMeeting.cloud = async (t) => { window.__sumIn = t; return 'สรุปสั้น'; };
    });
    await page.locator('#wpRecSum').click();
    await expect.poll(text).toContain('สรุปการประชุม');
    await expect.poll(text).toContain('สรุปสั้น');
    expect(await page.evaluate(() => window.__sumIn)).toBe('ข้อความจากไฟล์ทั้งก้อน');
    await expect(page.locator('#wpRec')).toBeHidden();
    await expect(page.locator('#wpRecBtn')).toBeVisible(); // เปิดกล่องกลับได้
    await page.locator('#wpRecBtn').click();
    await expect(page.locator('#wpRec')).toBeVisible();
    await page.locator('#wpRecClose').click();

    // EN
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('#wpRecBtn')).toHaveText('Meeting audio');
    await page.evaluate(() => window.OME_LANG.set('th'));

    // ไม่มีตัวฟังสด → อัดแล้วถอดทีละช่วงจากไมค์ตัวเดียวกัน · ไม่ปิดเอง
    await page.evaluate(() => {
      let k = 0;
      window.AiClient.available = () => false;
      window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
      window.TanotMedia.transcribeLocalDetailed = async () => ({ text: 'ช่วง' + (++k), segments: [] });
    });
    await tool();
    await expect(page.locator('#wpCancel')).toHaveText('หยุดอัด');
    await expect.poll(text, { timeout: 15000 }).toContain('ช่วง2');
    await tool(); // กดปุ่มในริบบอนซ้ำ = หยุด
    await expect(page.locator('#wpRec')).toBeVisible();
    await expect(page.locator('#wpRecAsr')).toBeVisible();
    expect(await page.evaluate(() => window.__stream.getTracks().every((t) => t.readyState === 'ended'))).toBe(true);
    expect(await page.evaluate(() => window.__mics)).toBe(2);
    expect(await page.evaluate(() => localStorage.getItem('tanot:media:log') || '')).not.toMatch(/ประชุม|ช่วง|ก้อน/);
    expect(errors).toEqual([]);
  });

  for (const [name, size, ua] of [
    ['iPhone', { width: 393, height: 700 }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'],
    // iPad แนวตั้งตอนแป้นพิมพ์เปิด — จอใหญ่กว่านี้เครื่อง CI (ไม่มีการ์ดจอ) วาดช้ากว่า ~0.3 วิ/ภาพ แอปจึงไม่นับเป็นดับเบิลคลิก
    ['iPad', { width: 768, height: 600 }, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'],
  ]) {
    test(name + ': ปุ่มลบของแป้นพิมพ์ iOS (keyCode 0/229/8) ลบได้ทั้งทีละตัวและส่วนที่ลากเลือก · ตัวฟังสดค้าง = อัดแล้วถอดทีละช่วงต่อเอง', async ({ browser }) => {
      const context = await browser.newContext({ viewport: size, userAgent: ua, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      const page = await context.newPage();
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); // iPad บอกตัวเองว่าเป็น Macintosh
        if (/Macintosh/.test(navigator.userAgent)) Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
        window.TANOT_WORD_VOICE = { hungMs: 900, partMin: 100, partMax: 700 };
        window.__runs = 0;
        // ตัวฟังของ iOS ที่ค้าง: ได้ 2 คำแล้วไม่ส่ง event ใดอีก แม้สั่งหยุด
        window.SpeechRecognition = window.webkitSpeechRecognition = class {
          constructor() { window.__sr = this; window.__runs++; }
          start() { if (window.__runs === 1) setTimeout(() => { const r = [{ transcript: 'สอง คำ', confidence: 0.9 }]; r.isFinal = false; this.onresult({ results: [r] }); }, 100); }
          stop() {}
          abort() {}
        };
      });
      const { errors } = await setup(context, page);
      await page.goto('/word-pro.html');
      await page.waitForTimeout(800);
      if (await page.locator('#craGo').isVisible()) await page.locator('#craGo').tap();
      await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
      const app = page.frame({ url: /craft-frame/ });
      const run = (id, v) => app.evaluate(([i, p]) => window.wordcraft.execute(i, p), [id, v || {}]);
      const text = async () => (await run('document.text')).text.trim();
      const sel = async () => (await run('document.selection')).text;
      await run('file.new');
      await run('ui.backstage', { value: false });
      await run('edit.paste', { text: 'การประชุมคณะกรรมการ ครั้งที่หนึ่ง วันนี้ '.repeat(30) + 'จบ' }); // ข้อความมีอยู่แล้ว = ช่องรับข้อความว่าง (iOS ไม่มีอะไรให้ลบ)
      await page.waitForTimeout(1500);

      const cdp = await context.newCDPSession(page);
      const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([px, py], id) => ({ x: px, y: py, id })) });
      const back = async (code) => {
        const named = code === 8;
        const k = { key: named ? 'Backspace' : 'Unidentified', code: named ? 'Backspace' : '', windowsVirtualKeyCode: code };
        await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k, commands: ['deleteBackward'] });
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
        await page.waitForTimeout(400);
      };
      const held = () => expect.poll(async () => (await sel()).trim().length, { message: 'กดค้าง = เลือกคำ', timeout: 15000 }).toBeGreaterThan(0); // เครื่อง CI วาดช้า — รอผลแทนนับเวลา
      const [x, y] = name === 'iPad' ? [500, 420] : [200, 290];
      await fire('touchStart', [[x, y]]); await page.waitForTimeout(50); await fire('touchEnd', []);
      await page.waitForTimeout(900);
      expect(await app.evaluate(() => document.activeElement.tagName)).toBe('INPUT');
      let n = (await text()).length;
      for (const code of [0, 229, 8, 0]) { n--; await back(code); await expect.poll(async () => (await text()).length, { message: 'keyCode ' + code }).toBe(n); } // ครั้งละ 1 ตัว ไม่เบิ้ล
      await page.keyboard.insertText('ไทย'); // พิมพ์ต่อได้ ไม่มีตัวอักษรหลอกหลุดเข้าเอกสาร
      await expect.poll(text).toContain('ไทย');
      expect(await text()).not.toMatch(/\u200B/);
      expect((await text()).length).toBe(n + 3);

      // กดค้างเฉยๆ = คำใต้นิ้วเป็นแถบสีทันที (แบบมือถือทั่วไป) แล้วกดลบได้
      await fire('touchStart', [[x, y]]); await held(); await fire('touchEnd', []); await page.waitForTimeout(900);
      const word = await sel();
      expect(word.trim().length).toBeGreaterThan(0);
      expect(word.trim()).not.toMatch(/\s/);
      n = (await text()).length;
      await back(0);
      await expect.poll(async () => (await text()).length).toBe(n - word.length);
      await page.keyboard.insertText('ไทย');

      await fire('touchStart', [[x, y]]); await held();
      // ลากช้าแบบนิ้วจริง (~1 วิ เกิน 300 ms ของ hold()) ข้ามหลายคำ — เคยได้ mouseleave กลางทางแล้วการเลือกหยุด
      for (let i = 1; i <= 24; i++) { await fire('touchMove', [[x - i * 7, y]]); await page.waitForTimeout(45); }
      await fire('touchEnd', []); await page.waitForTimeout(900);
      const picked = await sel();
      expect(picked.length).toBeGreaterThan(12);
      n = (await text()).length;
      await back(0);
      await expect.poll(async () => (await text()).length).toBe(n - picked.length);

      // เสียง: ค้าง → เริ่มรอบใหม่ → ยังค้าง → อัดทีละช่วง ข้อความขึ้นเรื่อยๆ โดยไม่ต้องกดหยุด
      await page.evaluate(() => {
        let k = 0;
        window.AiClient.available = () => true;
        navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() { window.__micOff = true; }, addEventListener() {} }] });
        window.MediaRecorder = class extends EventTarget {
          start() { this.state = 'recording'; }
          stop() { this.state = 'inactive'; const e = new Event('dataavailable'); e.data = new Blob(['x']); setTimeout(() => { this.dispatchEvent(e); this.dispatchEvent(new Event('stop')); }, 5); }
        };
        window.TanotMedia.decode16k = async () => ({});
        window.TanotAsrCloud.transcribe = async () => ({ text: 'ช่วงที่' + (++k), segments: [] });
      });
      const tool = () => app.evaluate(() => parent.postMessage({ type: 'wordcraft:tool', id: 'dictate' }, location.origin));
      await tool();
      await expect.poll(text, { timeout: 15000 }).toContain('สอง คำ ช่วงที่1 ช่วงที่2 ช่วงที่3');
      expect(await page.evaluate(() => window.__runs)).toBe(2);
      await expect(page.locator('#wpCancel')).toHaveText('หยุดฟัง');
      await tool();
      await expect(page.locator('#wpCancel')).toBeHidden();
      expect(await page.evaluate(() => window.__micOff)).toBe(true);
      expect(await page.evaluate(() => localStorage.getItem('tanot:media:log') || '')).not.toMatch(/ช่วงที่|สอง คำ/);
      expect(errors).toEqual([]);
      await context.close();
    });
  }

  // ร่างกฎหมาย 7 แบบ (ย้ายจาก legal.html) อยู่ในแกลเลอรีแม่แบบของแอป หมวด "กฎหมาย" (patches/0004) — ค้นในช่องค้นหาแม่แบบแล้วกดการ์ดจริง
  const LEGAL_IDS = ['plaint', 'answer', 'petition', 'statement', 'counterclaim', 'prayer', 'police-report'];
  const norm = (t) => t.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const docText = (page) => page.evaluate(() => window.__craftApp.command('document.text').then((d) => d.text, () => ''));
  async function pickTemplate(page, query) {
    // หน้า "ใหม่" ของแอป 1280×800: ช่องค้นหาแม่แบบ (340,193) · ผลแรกของหมวดกฎหมาย (318,350)
    await page.mouse.click(340, 193);
    await page.keyboard.press('Control+A');
    await page.keyboard.type(query);
    await page.waitForTimeout(600);
    await page.mouse.click(318, 350);
  }

  test('แม่แบบกฎหมาย 7 แบบในแกลเลอรีของแอป: ลิงก์เก่า #legal เปิดหน้าแม่แบบ · กดการ์ดแล้วข้อความครบทุกบรรทัด + checklist · ไม่มีแบบร่างเดิม = ไม่มีปุ่ม', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    await page.goto('/word-pro.html#legal');
    expect(await page.evaluate(() => location.hash)).toBe('');
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    await expect(page.locator('#wpLegalBtn')).toBeHidden();
    const app = page.frame({ url: /craft-frame/ });
    await expect.poll(() => app.evaluate(async () => { const u = (await window.wordcraft.uiInspect()).ui; return u.backstage && u.backstagePage; })).toBe('new');
    if (process.env.LEGAL_SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: path.join(process.env.LEGAL_SHOTS, 'gallery.png') }); }

    // ไฟล์ .docx ของแม่แบบสร้างจาก TanotWordLegal.toDocx (ต้นฉบับเดียวกัน) — อ่านกลับด้วย mammoth: ครบทุกย่อหน้า + checklist (กฎ: เนื้อหากฎหมายห้ามย่อ)
    const built = await page.evaluate(async (list) => {
      const L = window.TanotWordLegal, out = {};
      for (const id of list) {
        const t = L.TEMPLATES[id];
        const bytes = await L.toDocx(t.html, t.checklist.map((x) => ({ text: x, done: false })), t.title);
        out[id] = { b64: btoa(String.fromCharCode.apply(null, bytes)), paras: L.paragraphs(t.html).map((p) => p.runs.map((r) => r.t || '').join('')), checklist: t.checklist, title: t.title };
      }
      return out;
    }, LEGAL_IDS);
    for (const id of LEGAL_IDS) {
      const raw = norm((await mammoth.extractRawText({ buffer: Buffer.from(built[id].b64, 'base64') })).value);
      for (const p of built[id].paras.map(norm).filter(Boolean)) expect(raw, id).toContain(p);
      for (const c of built[id].checklist) expect(raw, id).toContain('☐ ' + c);
      expect(built[id].paras.join('').length).toBeGreaterThan(200);
    }

    // กดการ์ดในแกลเลอรีของแอป: เอกสารใหม่มีข้อความแม่แบบครบทุกย่อหน้า + หัว checklist + ทุกข้อ
    for (const id of LEGAL_IDS) {
      if (id !== LEGAL_IDS[0]) await page.evaluate(() => window.__craftApp.command('ui.backstage', { value: true, page: 'new' }));
      await pickTemplate(page, built[id].title);
      const want = built[id].paras.map(norm).filter(Boolean)
        .concat(['เอกสาร/สิ่งที่ควรเตรียมสำหรับ' + built[id].title], built[id].checklist.map((c) => '☐ ' + norm(c)));
      await expect.poll(async () => { const r = norm(await docText(page)); return want.filter((p) => !r.includes(p)); }, { timeout: 30000, message: id }).toEqual([]);
      if (process.env.LEGAL_SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: path.join(process.env.LEGAL_SHOTS, id + '.png') }); }
    }

    // EN: ชื่อแม่แบบในแกลเลอรีเป็นอังกฤษ (ค้นด้วยชื่ออังกฤษเจอ)
    await page.evaluate(() => window.OME_LANG.set('en'));
    await page.evaluate(() => window.__craftApp.command('ui.backstage', { value: true, page: 'new' }));
    await pickTemplate(page, 'Police report');
    await expect.poll(async () => norm(await docText(page)), { timeout: 30000 }).toContain(norm(built['police-report'].paras.filter((p) => norm(p))[0]));
    expect(errors).toEqual([]);
  });

  test('แบบร่างกฎหมายเดิม (legal:drafts): ปุ่มโผล่เฉพาะเมื่อมีแบบร่าง · เปิดเข้าแอปได้ (รูป/จัดกลาง/ข้อที่ติ๊ก) · คีย์เดิมไม่ถูกแก้', async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { errors } = await setup(context, page);
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const drafts = { d1: { type: 'answer', name: 'คำให้การคดีเช่า (ทดสอบ)', html: '<p style="text-align:center"><strong>คำให้การสมมุติ</strong></p><p>ย่อหน้าที่สองของแบบร่าง<br>บรรทัดถัดไป</p><p><img src="' + png + '"></p>', updatedAt: Date.UTC(2026, 9, 1) } };
    const checked = { answer: [true, false] };
    await context.addInitScript(([d, c]) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('legal:drafts', JSON.stringify(d)); localStorage.setItem('legal:checked', JSON.stringify(c)); sessionStorage.setItem('seeded', '1'); }
    }, [drafts, checked]);
    await page.goto('/word-pro.html');
    const btn = page.locator('#wpLegalBtn'), dlg = page.locator('#wpLegal');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveText('แบบร่างกฎหมายเดิม');
    await btn.click();
    await expect(dlg).toBeVisible();
    await expect(page.locator('#wpLegalSaved > .list-row')).toHaveCount(1);
    await expect(page.locator('#wpLegalSaved > .list-row .title')).toHaveText(drafts.d1.name);

    const draftDocx = await page.evaluate(async (d) => { const b = await window.TanotWordLegal.toDocx(d.html, [{ text: 'ก', done: true }], 'x'); return btoa(String.fromCharCode.apply(null, b)); }, drafts.d1);
    const zip = await JSZip.loadAsync(Buffer.from(draftDocx, 'base64'));
    expect(Object.keys(zip.files)).toContain('word/media/image1.png');
    expect(await zip.file('word/document.xml').async('string')).toContain('<w:jc w:val="center"/>');
    expect((await mammoth.extractRawText({ buffer: Buffer.from(draftDocx, 'base64') })).value).toContain('☑ ก');

    await page.locator('#wpLegalSaved > .list-row button').click();
    await expect(dlg).toBeHidden();
    await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 200000 });
    await expect.poll(() => docText(page), { timeout: 30000 }).toContain('ย่อหน้าที่สองของแบบร่าง');
    expect(await page.evaluate(() => [localStorage.getItem('legal:drafts'), localStorage.getItem('legal:checked')])).toEqual([JSON.stringify(drafts), JSON.stringify(checked)]);

    // EN: ป้ายปุ่ม/หัวกล่องเป็นอังกฤษ ชื่อแบบร่างของผู้ใช้คงเดิม
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(btn).toHaveText('Saved legal drafts');
    await btn.click();
    await expect(page.locator('#wpLegalTitle')).toHaveText('Saved legal drafts');
    await expect(page.locator('#wpLegalSaved > .list-row .title')).toHaveText(drafts.d1.name);
    await expect(page.locator('#wpLegalSaved > .list-row button')).toHaveAttribute('aria-label', 'Open ' + drafts.d1.name);
    expect(errors).toEqual([]);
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
