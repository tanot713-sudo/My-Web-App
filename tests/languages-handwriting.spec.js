// @ts-check
// ฝึกเขียน: เขียนด้วยมือ → ข้อความ ตามภาษาที่เรียน (HandInput ใน languages.jsx, LangCalc.hand, TanotFileReader.readHandwriting)
// ตัวอ่านเป็นตัวหลอก (Tesseract / Worker ของ PaddleOCR / /api/ocr) — ความแม่นจริงวัดนอก CI (docs/rules/ocr.md)
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { prepare } = require('./helpers');
const ROOT = path.join(__dirname, '..');
const { hand } = require('../lang-calc.js');
const PC = require('../ocr-paddle-calc.js');

const TESS = { 'lang-en': 'eng', 'lang-de': 'deu', 'lang-fr': 'fra', 'lang-it': 'ita', 'lang-es': 'spa', 'lang-pt': 'por', 'lang-my': 'msa', 'lang-vn': 'vie' };
const PADDLE = { 'lang-cn': 'cjk', 'lang-yue': 'cjk', 'lang-jp': 'cjk', 'lang-kr': 'korean' };
const NONE = ['lang-ru', 'lang-ar', 'lang-in', 'lang-mm', 'lang-kh', 'lang-la'];

const k = (page, name) => page.locator(`[data-k="${name}"]`);
const status = (page) => k(page, 'ocrStatus');
const menu = (page) => k(page, 'modeMenu').evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
const sub = async (page, key) => { await menu(page); await k(page, 'sub-' + key).click(); };
const writeMode = (page) => page.getByRole('button', { name: 'เขียนด้วยมือ', exact: true }).click();

// ตัวอ่านหลอก: จดภาษา/กรอบ/สีของภาพที่ได้รับ · window.__reply = ข้อความ | [ต่อบรรทัด] | {error} · __gate = รอปล่อย
function stubs() {
  const w = /** @type {any} */ (window);
  w.__calls = []; w.__reply = 'hello';
  const shade = (d) => { let lo = 255, sum = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] < lo) lo = d[i]; sum += d[i]; } return { ink: lo, mean: Math.round(sum / (d.length / 4)) }; };
  const next = () => { const r = w.__reply; return Array.isArray(r) ? r.shift() || '' : r; };
  const gate = () => w.__gate || Promise.resolve();
  w.Tesseract = { createWorker: (lang) => Promise.resolve({
    setParameters: (p) => { w.__psm = p.tessedit_pageseg_mode; return Promise.resolve(); },
    recognize: (cv) => { w.__calls.push({ engine: 'tesseract', lang, psm: w.__psm, ...shade(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data) });
      return gate().then(() => { const t = next(); if (t && t.error) throw new Error(t.error); return { data: { text: t + '\n' } }; }); },
    terminate: () => Promise.resolve()
  }) };
  const Real = w.Worker;
  w.Worker = function (url, o) {
    if (!/ocr-paddle-worker/.test(String(url))) return new Real(url, o);
    const self = this;
    this.terminate = () => {};
    this.postMessage = (m) => {
      w.__calls.push({ engine: 'paddle', rec: m.rec, boxes: m.boxes, plan: m.plan, ...shade(m.img.data) });
      if (w.__progress) self.onmessage({ data: { type: 'progress', id: m.id, stage: 'download', loaded: 1, total: 4 } });
      gate().then(() => {
        const items = [];
        for (const b of m.boxes) { const t = next(); if (t && t.error) return self.onmessage({ data: { type: 'error', id: m.id, stage: 'load', code: t.error, message: 'x' } }); if (t) items.push({ text: t, score: 1, poly: [[b.x, b.y]] }); }
        self.onmessage({ data: { type: 'result', id: m.id, items: items.reverse(), text: '', ms: {}, size: [], boxes: m.boxes.length, device: 'wasm' } });
      });
    };
  };
}

async function open(page, langId, mode = 'dictation', { url = '', theme = 'light' } = {}) {
  const errors = await prepare(page, { theme });
  await page.addInitScript(stubs);
  await page.goto(url + '/languages.html#' + langId);
  await menu(page);
  await k(page, 'tab-writing').click();
  await sub(page, mode);
  await writeMode(page);
  await expect(k(page, 'pad')).toBeVisible();
  return errors;
}
async function draw(page, rows = 1) {
  const pad = k(page, 'pad');
  await pad.scrollIntoViewIfNeeded();
  const b = /** @type {any} */ (await pad.boundingBox());
  for (let r = 0; r < rows; r++) {
    const y = b.y + b.height * (r + 0.5) / rows;
    await page.mouse.move(b.x + 40, y - 15); await page.mouse.down();
    await page.mouse.move(b.x + 80, y + 15, { steps: 4 }); await page.mouse.move(b.x + 120, y - 15, { steps: 4 });
    await page.mouse.up();
  }
}
const calls = (page) => page.evaluate(() => /** @type {any} */ (window).__calls);
const reply = (page, v) => page.evaluate((x) => { /** @type {any} */ (window).__reply = x; }, v);

test('ตารางตัวอ่านครบ 18 ภาษา · ทุก rec มีโมเดล + dict ที่ล็อกเวอร์ชันและ sha256', () => {
  expect(Object.keys(hand.READERS).sort()).toEqual([...Object.keys(TESS), ...Object.keys(PADDLE), ...NONE].sort());
  for (const [l, d] of Object.entries(TESS)) expect(hand.readerOf(l)).toEqual({ engine: 'tesseract', data: d });
  for (const [l, rec] of Object.entries(PADDLE)) {
    expect(hand.readerOf(l)).toEqual({ engine: 'paddle', rec });
    for (const key of ['rec:' + rec, 'dict:' + rec]) {
      const m = PC.modelOf(key);
      expect(PC.modelUrl(m)).toMatch(/^https:\/\/cdn\.jsdelivr\.net\/npm\/(@[\w-]+\/)?[\w-]+@\d+\.\d+\.\d+\//);
      expect(m.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  }
  for (const l of [...NONE, 'lang-xx', 'constructor']) expect(hand.readerOf(l)).toBeNull();
});

test('แยกบรรทัด: ว่าง · จุด/วรรณยุกต์รวมกับบรรทัดของมัน · สองบรรทัด · ต่อข้อความจีนไม่เว้นวรรค', () => {
  const W = 200, H = 120;
  const img = (rects) => { const d = new Uint8ClampedArray(W * H * 4).fill(255); rects.forEach(([x, y, w, h]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) d.fill(30, (j * W + i) * 4, (j * W + i) * 4 + 3); }); return d; };
  expect(hand.lines(img([]), W, H)).toEqual([]);
  // จุดของ i เหนือตัวอักษร = บรรทัดเดียว ครอบทั้งคู่
  const one = hand.lines(img([[50, 20, 4, 4], [48, 32, 60, 30]]), W, H);
  expect(one).toHaveLength(1);
  expect(one[0]).toEqual({ x: 43, y: 15, width: 70, height: 52 });
  const two = hand.lines(img([[10, 10, 100, 30], [20, 48, 5, 4], [10, 70, 100, 30]]), W, H);
  expect(two).toHaveLength(2);
  expect(two[0].y).toBeLessThan(two[1].y);
  expect(two[0].y + two[0].height).toBeGreaterThan(52); // เศษเตี้ยไปอยู่กับบรรทัดที่ใกล้กว่า
  expect(hand.join('lang-cn', ['我想', '点这个。', ''])).toBe('我想点这个。');
  expect(hand.join('lang-jp', ['Wi-Fi は', 'ありますか'])).toBe('Wi-Fi はありますか');
  expect(hand.join('lang-kr', ['안녕', '하세요'])).toBe('안녕 하세요');
  expect(hand.join('lang-en', [' how  are ', 'you'])).toBe('how are you');
});

for (const l of [...Object.keys(TESS), ...Object.keys(PADDLE)]) {
  test(`${l}: กดแปลงแล้วส่งให้ตัวอ่านของภาษานั้น ภาพเป็นเส้นเข้มพื้นขาว`, async ({ page }) => {
    const errors = await open(page, l, 'dictation', { theme: l === 'lang-en' || l === 'lang-cn' ? 'dark' : 'light' });
    await reply(page, 'XYZ');
    await draw(page);
    await k(page, 'runOcr').click();
    await expect(k(page, 'dictInput')).toHaveValue('XYZ');
    await expect(status(page)).toHaveText('แปลงเป็นข้อความแล้ว — ตรวจทานความถูกต้องก่อนกดตรวจคำตอบ');
    const got = await calls(page);
    expect(got).toHaveLength(1);
    if (TESS[l]) expect(got[0]).toMatchObject({ engine: 'tesseract', lang: TESS[l], psm: '7' });
    else { expect(got[0]).toMatchObject({ engine: 'paddle', rec: PADDLE[l], plan: 'no' }); expect(got[0].boxes).toHaveLength(1); }
    expect(got[0].ink).toBeLessThan(60);
    expect(got[0].mean).toBeGreaterThan(150);
    await k(page, 'dictInput').fill('XY');
    await expect(status(page)).toHaveText('');
    expect(errors).toEqual([]);
  });
}

test('ภาษาที่ยังอ่านไม่ได้จริง: เขียนได้ แต่ไม่มีปุ่มแปลง (และไม่มีปุ่มเสียเงินนอก pages.dev)', async ({ page }) => {
  for (const l of NONE) {
    await open(page, l);
    await draw(page);
    await expect(k(page, 'runOcr')).toHaveCount(0);
    await expect(k(page, 'visionOcr')).toHaveCount(0);
  }
});

for (const [mode, box] of [['compose', '.lp-stage textarea'], ['srsCompose', '.lp-stage textarea'], ['dictation', '[data-k="dictInput"]'], ['translate', '.lp-stage textarea']]) {
  test(`${mode}: สองบรรทัดต่อเป็นข้อความเดียว · แปลงครั้งที่สองต่อท้ายของเดิม`, async ({ page }) => {
    const errors = await open(page, 'lang-cn', mode);
    await reply(page, ['我想', '点这个']);
    await draw(page, 2);
    await k(page, 'runOcr').click();
    await expect(page.locator(box)).toHaveValue('我想点这个');
    await writeMode(page);
    await expect(page.locator('.lp-stage')).toContainText('ข้อความล่าสุด: "我想点这个"');
    await reply(page, '好');
    await draw(page);
    await k(page, 'runOcr').click();
    await expect(page.locator(box)).toHaveValue('我想点这个好');
    expect(errors).toEqual([]);
  });
}

test('กระดานว่าง = ไม่เรียกตัวอ่าน · ผลว่าง · error · ลองใหม่ได้', async ({ page }) => {
  await open(page, 'lang-de');
  await k(page, 'runOcr').click();
  await expect(status(page)).toHaveText('อ่านลายมือไม่ออก ลองเขียนให้ชัดขึ้นแล้วลองใหม่');
  expect(await calls(page)).toEqual([]);
  await reply(page, '  ');
  await draw(page);
  await k(page, 'runOcr').click();
  await expect.poll(async () => (await calls(page)).length).toBe(1);
  await expect(status(page)).toHaveText('อ่านลายมือไม่ออก ลองเขียนให้ชัดขึ้นแล้วลองใหม่');
  await expect(k(page, 'pad')).toBeVisible();
  await reply(page, { error: 'boom' });
  await k(page, 'runOcr').click();
  await expect(status(page)).toHaveText('แปลงไม่สำเร็จ: boom');
  await expect(k(page, 'runOcr')).toBeEnabled();
  await reply(page, 'eins');
  await k(page, 'runOcr').click();
  await expect(k(page, 'dictInput')).toHaveValue('eins');
});

test('PaddleOCR: บอก % ระหว่างโหลด · โหลดไม่ได้ = ข้อความชัดเจน ไม่สลับไป Tesseract', async ({ page }) => {
  await open(page, 'lang-jp');
  await page.evaluate(() => { const w = /** @type {any} */ (window); w.__progress = true; w.__reply = { error: 'network' }; w.__gate = new Promise((r) => { w.__open = r; }); });
  await draw(page);
  await k(page, 'runOcr').click();
  await expect(status(page)).toHaveText('กำลังโหลดตัวอ่าน 25%');
  await expect(k(page, 'runOcr')).toBeDisabled();
  await page.evaluate(() => /** @type {any} */ (window).__open());
  await expect(status(page)).toContainText('โหลดโมเดลไม่สำเร็จ');
  expect((await calls(page)).map((c) => c.engine)).toEqual(['paddle']);
});

test('ขึ้นข้อใหม่ระหว่างอ่าน: ผลของข้อเก่าไม่ไปโผล่ในข้อใหม่', async ({ page }) => {
  await open(page, 'lang-en', 'translate');
  await page.evaluate(() => { const w = /** @type {any} */ (window); w.__reply = 'old'; w.__gate = new Promise((r) => { w.__open = r; }); });
  await draw(page);
  await k(page, 'runOcr').click();
  await expect.poll(async () => (await calls(page)).length).toBe(1);
  await k(page, 'skip').click();
  await page.evaluate(() => /** @type {any} */ (window).__open());
  await page.waitForTimeout(200);
  await expect(page.locator('.lp-stage textarea')).toHaveValue('');
});

test('recognizeText ของผู้เรียกเดิม: ไม่ระบุภาษา = eng+tha worker เดียว ไม่ถูกแทนด้วยภาษาอื่น', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(stubs);
  await page.goto('/languages.html');
  const langs = await page.evaluate(async () => {
    const w = /** @type {any} */ (window), R = w.TanotFileReader, made = [], real = w.Tesseract.createWorker;
    w.Tesseract.createWorker = (l, ...a) => { made.push([l, ...a]); return real(l); };
    const c = document.createElement('canvas'); c.width = c.height = 10;
    await R.recognizeText(c, { psm: '3' }); await R.recognizeText(c, { lang: 'deu' }); await R.recognizeText(c); await R.recognizeText(c, { lang: 'fra' }); await R.recognizeText(c, { lang: 'fra' });
    return { made, used: w.__calls.map((x) => x.lang + x.psm) };
  });
  expect(langs.made).toEqual([['eng+tha', 1], ['deu', 1], ['fra', 1]]);
  expect(langs.used).toEqual(['eng+tha3', 'deu3', 'eng+tha3', 'fra3', 'fra3']);
});

test('Claude Vision: มีเฉพาะ pages.dev · ไม่เรียกเอง · ผ่านรหัสทุกครั้ง · ยกเลิก = ไม่มีคำขอ', async ({ page }) => {
  const HOST = 'https://hand-test.pages.dev', sent = [];
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
  await prepare(page);
  await page.route(HOST + '/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/api/ocr') { sent.push({ pin: r.request().headers()['x-ocr-pin'], body: r.request().postDataJSON() }); return r.fulfill({ json: { text: 'नमस्ते\nदुनिया' } }); }
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 503, json: { error: 'off' } });
    const f = path.join(ROOT, u.pathname);
    return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(stubs);
  await page.goto(HOST + '/languages.html#lang-in');
  await menu(page);
  await k(page, 'tab-writing').click();
  await sub(page, 'dictation');
  await writeMode(page);
  await expect(k(page, 'runOcr')).toHaveCount(0);
  await k(page, 'visionOcr').click(); // กระดานว่าง
  await expect(status(page)).toHaveText('อ่านลายมือไม่ออก ลองเขียนให้ชัดขึ้นแล้วลองใหม่');
  await expect(page.locator('dialog[data-ocrv]')).toHaveCount(0);
  await draw(page);
  await k(page, 'visionOcr').click();
  await page.locator('dialog[data-ocrv] [data-k="cancel"]').click();
  await expect(status(page)).toHaveText('');
  expect(sent).toEqual([]);
  await k(page, 'visionOcr').click();
  await page.locator('dialog[data-ocrv] input').fill('0000');
  await page.locator('dialog[data-ocrv] [data-k="send"]').click();
  await expect(k(page, 'dictInput')).toHaveValue('नमस्ते दुनिया');
  expect(sent).toHaveLength(1);
  expect(sent[0].pin).toBe('0000');
  expect(sent[0].body.prompt).toBeUndefined(); // ใช้ prompt ถอดข้อความเดิมของเซิร์ฟเวอร์
  // ภาษาที่มีตัวอ่านฟรี: ปุ่มฟรีไม่เรียก Claude แม้ล้ม
  await page.goto(HOST + '/languages.html#lang-en'); await page.reload();
  await menu(page); await k(page, 'tab-writing').click(); await sub(page, 'dictation'); await writeMode(page);
  await reply(page, { error: 'boom' });
  await draw(page);
  await k(page, 'runOcr').click();
  await expect(status(page)).toHaveText('แปลงไม่สำเร็จ: boom');
  expect(sent).toHaveLength(1);
});
