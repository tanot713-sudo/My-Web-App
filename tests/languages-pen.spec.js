// @ts-check
// ช่องเขียนตัวอักษรของหน้าภาษา: ปากกา iPad + ฝ่ามือ, ยกเลิกการแตะ, จุดเล็ก, โน้ตลายมือไม่หาย
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pen } = require('../lang-calc.js');
const SAMPLE = require('./lang-strokes-sample.json');
const LIB = fs.readFileSync(require.resolve('hanzi-writer/dist/hanzi-writer.min.js'), 'utf8');
// 2 ขีดตั้ง (ระบบพิกัด 1024 ของ hanzi-writer แกน y ชี้ขึ้น)
const CHAR = { strokes: ['M 280 700 L 320 700 L 320 100 L 280 100 Z', 'M 680 700 L 720 700 L 720 100 L 680 100 Z'], medians: [[[300, 700], [300, 400], [300, 100]], [[700, 700], [700, 400], [700, 100]]] };

test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });

async function open(page, lang) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.route(/^https?:\/\/(?!localhost)/, (r) => {
    const u = r.request().url();
    if (/hanzi-writer@/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: LIB });
    if (/hanzi-writer-data/.test(u)) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(CHAR) });
    return r.abort();
  });
  await page.route('**/lang-strokes.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.LANG_STROKES=' + JSON.stringify(SAMPLE) }));
  await page.addInitScript(() => {
    Element.prototype.setPointerCapture = function () {}; // pointer จำลองไม่มีตัวจริงให้จับ
    // เล่นเส้น: รายการ [ชนิด, id, เหตุการณ์, x, y] พิกัด 0–1 ของช่อง → pointer + touch event แบบที่ iPad ส่ง
    window.playPen = (sel, steps) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), on = {};
      const at = (x, y) => { const cx = r.left + x * r.width, cy = r.top + y * r.height; return { clientX: cx, clientY: cy, t: el.querySelector('svg') || el }; };
      for (const [type, id, ev, x, y] of steps) {
        const p = at(x, y), touch = new Touch({ identifier: id, target: p.t, clientX: p.clientX, clientY: p.clientY });
        p.t.dispatchEvent(new PointerEvent('pointer' + ev, { bubbles: true, cancelable: true, pointerId: id, pointerType: type, isPrimary: true, clientX: p.clientX, clientY: p.clientY }));
        if (ev === 'up' || ev === 'cancel') delete on[id]; else on[id] = touch;
        p.t.dispatchEvent(new TouchEvent({ down: 'touchstart', move: 'touchmove', up: 'touchend', cancel: 'touchcancel' }[ev],
          { bubbles: true, cancelable: true, touches: Object.values(on), changedTouches: [touch] }));
      }
    };
  });
  await page.goto('/languages.html');
  const tab = page.locator('[data-k="railLang"]').filter({ hasText: lang });
  await expect(page.locator('[data-k="rail"]')).toBeVisible();
  if (await tab.count()) await tab.click(); else await page.locator('[data-k="railMore"]').selectOption({ label: lang });
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await page.locator('[data-k="tab-writing"]').click();
  return errs;
}
const line = (type, id, pts, palm) => {
  const out = [[type, id, 'down', ...pts[0]]];
  for (let i = 1; i < pts.length; i++) for (let k = 1; k <= 8; k++) {
    out.push([type, id, 'move', pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / 8, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / 8]);
    if (palm && i === 1 && k === 3) out.push(['touch', 90, 'down', 0.9, 0.95], ['touch', 90, 'move', 0.92, 0.94]);
    if (palm && i === 1 && k === 5) out.push(['touch', 90, 'up', 0.92, 0.94]);
  }
  out.push([type, id, 'up', ...pts[pts.length - 1]]);
  return out;
};
const strokesOf = async (_page, ch) => pen.strokesFor(ch, ch === 'Ä' ? 'lang-de' : 'lang-en', SAMPLE).strokes.map((s) => s.points.map((p) => [p[0] / 100, p[1] / 100]));

test('อังกฤษ: ฝ่ามือแตะระหว่างปากกาลาก เส้นยังผ่านครบทุกขีด', async ({ page }) => {
  const errs = await open(page, 'อังกฤษ');
  await page.locator('[data-k="reveal"]').click();
  const pad = page.locator('[data-k="stroke-pad"]').first();
  await expect(pad).toBeVisible();
  const ss = await strokesOf(page, 'A');
  for (let i = 0; i < ss.length; i++) {
    await page.evaluate(([s]) => window.playPen('[data-k="stroke-pad"]', s), [line('pen', 5, ss[i], true)]);
    await expect(pad.locator('[data-k="done"]')).toHaveCount(i + 1);
  }
  await expect(page.getByText('ถูกทุกขีดเลย!')).toBeVisible();
  expect(errs).toEqual([]);
});

test('อังกฤษ: ฝ่ามือลงก่อนปากกา และ pointerup ที่หายไป ไม่ทำให้ช่องค้าง', async ({ page }) => {
  await open(page, 'อังกฤษ');
  await page.locator('[data-k="reveal"]').click();
  const pad = page.locator('[data-k="stroke-pad"]').first();
  const ss = await strokesOf(page, 'A');
  await page.evaluate(([s]) => window.playPen('[data-k="stroke-pad"]', s), [[['touch', 90, 'down', 0.9, 0.9], ['touch', 90, 'move', 0.8, 0.9], ...line('pen', 5, ss[0])]]);
  await expect(pad.locator('[data-k="done"]')).toHaveCount(1);
  await page.evaluate(([s]) => window.playPen('[data-k="stroke-pad"]', s), [[['pen', 6, 'down', 0.1, 0.1], ['pen', 6, 'move', 0.12, 0.1], ...line('pen', 7, ss[1])]]);
  await expect(pad.locator('[data-k="done"]')).toHaveCount(2);
});

test('เยอรมัน: จุดของ Ä แตะครั้งเดียวก็ผ่าน', async ({ page }) => {
  await open(page, 'เยอรมัน');
  const pad = page.locator('[data-k="stroke-pad"]').first();
  for (let i = 0; i < 40; i++) {
    await page.locator('[data-k="reveal"]').click();
    if (await page.locator('[data-i18n-skip]', { hasText: /^Ä\s*ä?$/ }).count() || await page.getByText(/^Ä\s*ä?$/).count()) break;
    await page.getByRole('button', { name: /^ง่าย/ }).first().click();
  }
  const ss = await strokesOf(page, 'Ä');
  for (let i = 0; i < ss.length; i++) {
    const st = i < 3 ? line('touch', 5, ss[i]) : [['touch', 5, 'down', ...ss[i][0]], ['touch', 5, 'up', ...ss[i][0]]];
    await page.evaluate(([s]) => window.playPen('[data-k="stroke-pad"]', s), [st]);
    await expect(pad.locator('[data-k="done"]')).toHaveCount(i + 1);
  }
});

test('จีน: ฝ่ามือยกขึ้นกลางเส้น และการแตะที่ถูกยกเลิก ไม่ทำให้ขีดหาย', async ({ page }) => {
  const errs = await open(page, 'จีนกลาง');
  await page.locator('[data-k="reveal"]').click();
  await page.getByRole('button', { name: /ลองเขียน/ }).first().click();
  const box = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.border-gray-100')].find((x) => x.querySelector('svg') && x.style.width === x.style.height);
    el.id = 'hz'; return true;
  });
  expect(box).toBe(true);
  await page.waitForTimeout(500);
  const v = (x) => [[x, 0.2], [x, 0.5], [x, 0.85]];
  // นิ้วถูกระบบยกเลิกกลางคัน แล้วเริ่มเส้นใหม่
  await page.evaluate(([s]) => window.playPen('#hz', s), [[['touch', 3, 'down', 0.5, 0.1], ['touch', 3, 'move', 0.5, 0.2], ['touch', 3, 'cancel', 0.5, 0.2]]]);
  await page.evaluate(([s]) => window.playPen('#hz', s), [line('pen', 5, v(0.32), true)]);
  await expect(page.getByText('ถูกต้อง (ขีดที่ 1)')).toBeVisible();
  await page.evaluate(([s]) => window.playPen('#hz', s), [line('pen', 6, v(0.67))]);
  await expect(page.getByText('ถูกทุกขีดเลย')).toBeVisible();
  expect(errs).toEqual([]);
});

test('โน้ตลายมือ: เขียนแล้วออกทันที ลายมือยังอยู่', async ({ page }) => {
  await open(page, 'อังกฤษ');
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await page.locator('[data-k="tab-practice"], [data-k="tab-phrases"]').first().click();
  await page.locator('[data-k="noteFold"] > summary').click();
  await page.getByRole('button', { name: 'เขียนด้วยมือ' }).click();
  const pad = page.locator('canvas').first();
  await pad.scrollIntoViewIfNeeded();
  await page.evaluate(([s]) => window.playPen('canvas', s), [line('pen', 5, [[0.2, 0.2], [0.8, 0.8]])]);
  const saved = () => page.evaluate(() => Object.keys(localStorage).some((k) => /"drawing":"data:image\/png/.test(localStorage.getItem(k) || '')));
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await page.locator('[data-k="tab-writing"]').click(); // ก่อนครบเวลาบันทึก
  await expect.poll(saved).toBe(true);
});
