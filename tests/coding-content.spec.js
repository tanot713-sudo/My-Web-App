// @ts-check
// แทร็กเสริมของหน้า coding ที่เก็บใน R2 แทน repo: functions/api/content.js (allowlist id) +
// cleanExtra/ตัวโหลดใน coding.js (ตรวจข้อมูล, จำใน localStorage 'tanot:coding:extra', ออฟไลน์ใช้ของที่จำไว้)
// ข้อมูลในเทสต์แต่งขึ้นเอง ไม่ใช่เนื้อหาจริง
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

/* ตัวโหลดของ Playwright อ่าน .js ใต้ repo เป็น CommonJS จึงตัด "export" ออกแล้วรัน (แบบเดียวกับ hf.spec.js) */
function loadContentFn() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'functions', 'api', 'content.js'), 'utf8');
  expect(src).toMatch(/export async function onRequestGet\b/);
  return new Function(src.replace(/^export /gm, '') + '\nreturn { onRequestGet };')();
}
/* iframe ที่รันโค้ดผู้ใช้เป็น sandbox (ไม่มี allow-same-origin) — error ของมันไม่ใช่ของตัวโหลด (ดู helpers.js KNOWN_NOISE) */
const pageErrors = (page) => { const out = []; page.on('pageerror', (e) => { if (!/sandboxed/.test(String(e))) out.push(String(e)); }); return out; };

const SAMPLE = {
  v: 1,
  source: { name: 'Sample Book', url: 'https://example.com/book', license: 'CC BY-NC' },
  js: [{
    id: 'js-extra-test', kind: 'js', label: 'แทร็กทดสอบ', labelEn: 'Test Track',
    concept: { explain: 'อธิบาย', example: 'console.log(1);' },
    exercises: [{ title: 'ข้อหนึ่ง', instructions: 'พิมพ์ 2', hints: ['a', 'b', 'c'], starter: 'console.log(1);', solution: 'console.log(2);',
      tests: [{ type: 'log-includes', expected: '2', label: 'ต้องพิมพ์ 2' }] }],
  }],
  html: [],
};

test.describe('functions/api/content.js', () => {
  /** @type {any} */ let mod;
  test.beforeAll(() => { mod = loadContentFn(); });
  const req = (q) => ({ request: new Request('https://x.pages.dev/api/content' + q) });
  const files = { get: async (k) => (k === 'content/coding-extra.json' ? { body: '{"v":1}' } : null) };

  test('allowlist: id ที่ไม่รู้จัก = 404 ไม่แตะ R2', async () => {
    let touched = false;
    const r = await mod.onRequestGet({ ...req('?id=../secret'), env: { FILES: { get: async () => { touched = true; return null; } } } });
    expect(r.status).toBe(404);
    expect(touched).toBe(false);
    expect((await mod.onRequestGet({ ...req('?id=__proto__'), env: { FILES: files } })).status).toBe(404);
  });
  test('ไม่มี binding = 503 · ยังไม่อัปโหลด = 404 missing · มีไฟล์ = 200 json', async () => {
    expect((await mod.onRequestGet({ ...req('?id=coding-extra'), env: {} })).status).toBe(503);
    const miss = await mod.onRequestGet({ ...req('?id=coding-extra'), env: { FILES: { get: async () => null } } });
    expect(miss.status).toBe(404);
    expect((await miss.json()).code).toBe('missing');
    const ok = await mod.onRequestGet({ ...req('?id=coding-extra'), env: { FILES: files } });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toContain('application/json');
    expect(ok.headers.get('cache-control')).toContain('private');
    expect(await ok.text()).toBe('{"v":1}');
  });
});

test.describe('coding.js cleanExtra', () => {
  const C = require('../coding.js');
  test('ข้อมูลถูกต้องผ่าน + ติด source ให้ทุกแทร็ก', () => {
    const out = C.cleanExtra(SAMPLE);
    expect(out.js.map((t) => t.id)).toEqual(['js-extra-test']);
    expect(out.js[0].source).toEqual(SAMPLE.source);
  });
  test('ทิ้งแทร็กผิดรูป / id ซ้ำของเดิม / url ไม่ใช่ https / v ผิด', () => {
    const bad = JSON.parse(JSON.stringify(SAMPLE));
    bad.js.push({ ...bad.js[0], id: 'js-variables' });          // ชนแทร็กเดิม
    bad.js.push({ ...bad.js[0], id: 'Bad Id' });                // รูปแบบ id
    bad.js.push({ ...bad.js[0], id: 'js-x2', kind: 'html' });   // kind ไม่ตรงกลุ่ม
    bad.js.push({ ...bad.js[0], id: 'js-x3', exercises: [] });  // ไม่มีข้อ
    expect(C.cleanExtra(bad).js.map((t) => t.id)).toEqual(['js-extra-test']);
    expect(C.cleanExtra({ ...SAMPLE, source: { ...SAMPLE.source, url: 'http://example.com' } })).toBeNull();
    expect(C.cleanExtra({ ...SAMPLE, v: 2 })).toBeNull();
    expect(C.cleanExtra(null)).toBeNull();
  });
  test('ไม่มีเนื้อหาแทร็กเสริมฝังใน repo', () => {
    const ids = C.TRACKS.map((t) => t.id);
    for (const id of ['js-operators', 'js-types', 'html-lists-tables', 'css-transitions']) expect(ids).not.toContain(id);
  });
});

test.describe('หน้า coding โหลดแทร็กเสริม', () => {
  const menuHas = (page, text) => page.evaluate((t) => {
    document.getElementById('trackMenuBtn').click();
    return document.getElementById('trackMenuPanel').textContent.includes(t);
  }, text);

  test('โหลดจาก /api/content → แสดงในเมนู → ออฟไลน์ยังมีจากที่จำไว้', async ({ page }) => {
    const errors = pageErrors(page);
    await page.addInitScript(() => { window.TANOT_CONTENT = { enabled: true }; });
    let calls = 0;
    await page.route('**/api/content**', (r) => { calls++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SAMPLE) }); });
    await page.goto('/coding.html');
    await expect.poll(() => menuHas(page, 'แทร็กทดสอบ')).toBe(true);
    expect(calls).toBe(1);
    const stored = await page.evaluate(() => localStorage.getItem('tanot:coding:extra'));
    expect(JSON.parse(stored).js[0].id).toBe('js-extra-test');

    await page.unroute('**/api/content**');
    await page.route('**/api/content**', (r) => r.abort());
    await page.reload();
    expect(await menuHas(page, 'แทร็กทดสอบ')).toBe(true);
    expect(errors).toEqual([]);
  });

  test('นอก pages.dev ไม่เรียก /api/content · ข้อมูลเสียไม่พัง', async ({ page }) => {
    const errors = pageErrors(page);
    let calls = 0;
    await page.route('**/api/content**', (r) => { calls++; return r.abort(); });
    await page.goto('/coding.html');
    expect(await menuHas(page, 'แทร็กทดสอบ')).toBe(false);
    expect(calls).toBe(0);

    await page.addInitScript(() => { window.TANOT_CONTENT = { enabled: true }; localStorage.setItem('tanot:coding:extra', '{oops'); });
    await page.unroute('**/api/content**');
    await page.route('**/api/content**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"v":1,"js":[{"id":"x"}]}' }));
    await page.reload();
    expect(await menuHas(page, 'แทร็กทดสอบ')).toBe(false);
    expect(errors).toEqual([]);
  });
});
