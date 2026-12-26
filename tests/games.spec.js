// games.spec.js — หน้ารวมเกม (games.html) + ไตเติล rpg.html: เลือกประเภท · กดไอคอนเข้าเกม · คีย์บอร์ด · reduced motion · อังกฤษไม่มีไทยหลุด · ข้อมูลจริงเท่านั้น · จอแคบ
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { ROOT, prepare } = require('./helpers');

const SAVE = { v: 2, savedAt: 1766300000000, char: { level: 999, gold: 999999999999, classId: 'archer', name: 'WWWWWWWWWWWW' }, gear: { inv: [], eq: {} }, story: { flags: {} }, stats: { playMs: 9e9 } };
const seed = (page, o) => page.addInitScript((kv) => { for (const k of Object.keys(kv)) localStorage.setItem(k, typeof kv[k] === 'string' ? kv[k] : JSON.stringify(kv[k])); }, o);
const shown = (page) => page.locator('#games > li:visible').evaluateAll((n) => n.map((x) => x.dataset.id));
const chip = (page, c) => page.locator(`#cats [data-cat="${c}"]`);
const settled = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.effect.getTiming().iterations === Infinity || a.playState === 'finished'));

test('แสดงทุกเกม เลือกประเภทแล้วเหลือเฉพาะประเภทนั้น ไม่มีหมวดว่าง', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/games.html');
  const all = await shown(page);
  expect(all).toEqual(['himavanta', 'typing', 'music', 'codespace', 'racing', 'words', 'law']);
  const cats = await page.locator('#cats .chip').evaluateAll((n) => n.map((x) => x.dataset.cat));
  expect(cats[0]).toBe('all');
  for (const c of cats.slice(1)) {
    await chip(page, c).click();
    await expect(chip(page, c)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#cats [aria-pressed="true"]')).toHaveCount(1);
    const now = await shown(page);
    expect(now.length, c).toBeGreaterThan(0);
    expect(await page.locator('#games > li:visible').evaluateAll((n) => n.every((x) => x.dataset.cat === document.querySelector('#cats [aria-pressed="true"]').dataset.cat))).toBe(true);
  }
  await chip(page, 'all').click();
  expect(await shown(page)).toEqual(all);
  expect(errors).toEqual([]);
});

test('กดไอคอนแล้วเข้าเกม · ย้อนกลับแล้วหน้ารวมใช้ต่อได้ · เกมเด่นเข้าเกมเดียวกัน', async ({ page }) => {
  await prepare(page);
  await page.goto('/games.html');
  await page.locator('[data-id="typing"] a').click();
  await expect(page).toHaveURL(/typing/);
  await page.goBack();
  await expect(page.locator('.g-leave')).toHaveCount(0);
  await page.locator('[data-id="himavanta"] a').click();
  await expect(page).toHaveURL(/rpg/);
  await expect(page.locator('#rpg-start')).toBeVisible();
  await page.locator('#rpg-start a[href="games.html"]').click();
  await page.locator('#stage-play').click();
  await expect(page).toHaveURL(/rpg/);
});

test('Ctrl+คลิก = เปิดแท็บใหม่ตามปกติ หน้ารวมไม่เปลี่ยน', async ({ page, context }) => {
  await prepare(page);
  await page.goto('/games.html');
  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('[data-id="typing"] a').click({ modifiers: ['ControlOrMeta'] })]);
  await tab.close();
  await expect(page.locator('.g-leave')).toHaveCount(0);
  expect(page.url()).toContain('games');
});

test('เกมที่ยังไม่มีเป็น "เร็วๆ นี้" กดและโฟกัสไม่ได้ · ทุกเกมมีภาพครบ', async ({ page }) => {
  await prepare(page);
  await page.goto('/games.html');
  for (const id of ['racing', 'words', 'law']) {
    const li = page.locator(`[data-id="${id}"]`);
    await expect(li).toContainText('เร็วๆ นี้');
    await expect(li.locator('a,button,[tabindex]')).toHaveCount(0);
  }
  for (const id of await shown(page)) for (const s of ['bg', 'fg']) expect(fs.existsSync(path.join(ROOT, 'assets', 'games', `${id}-${s}.webp`)), id + s).toBe(true);
});

test('คีย์บอร์ดล้วน: เลือกประเภทด้วย Space แล้ว Enter เข้าเกม', async ({ page }) => {
  await prepare(page);
  await page.goto('/games.html');
  await chip(page, 'skill').focus();
  await page.keyboard.press('Space');
  await expect(chip(page, 'skill')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'skill'), 'โฟกัสไม่หลุดหลังเลือก').toBeFocused();
  await page.keyboard.press('Tab'); // แข่งรถ
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-id="typing"] a')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/typing/);
});

test('reduced motion: ไม่มีแอนิเมชันค้าง ไม่มีภาพขยาย กดแล้วเข้าเกมทันที (หน้ารวม + ไตเติล)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await prepare(page);
  await page.goto('/games.html');
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length);
  expect(await running()).toBe(0);
  await chip(page, 'skill').click();
  expect(await running()).toBe(0);
  await page.evaluate(() => { window.__launch = 0; new MutationObserver((m) => { if (m.some((x) => [...x.addedNodes].some((n) => n.classList && n.classList.contains('g-leave')))) sessionStorage.setItem('launch', '1'); }).observe(document.body, { childList: true }); });
  await page.locator('[data-id="typing"] a').click();
  await expect(page).toHaveURL(/typing/);
  expect(await page.evaluate(() => sessionStorage.getItem('launch'))).toBeNull();
  await page.goto('/rpg.html');
  expect(await running()).toBe(0);
});

test('ไม่มีข้อมูล = ไม่มีตัวเลข · มีข้อมูล = เลเวล/ความเร็วพิมพ์จริง · ข้อมูลเสียไม่พัง', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/games.html');
  await expect(page.locator('main')).not.toContainText(/\d/);
  await expect(page.locator('#stage-play')).toHaveText('เล่น');
  await seed(page, { 'tanot:rpg:save': SAVE, 'tanot:typing:sprint': { en: { wpm: 41.6 }, th: { wpm: 30 } } });
  await page.reload();
  await expect(page.locator('#stage-play')).toHaveText('เล่นต่อ');
  await expect(page.locator('[data-id="himavanta"]')).toContainText('เลเวล 999 · WWWWWWWWWWWW');
  await expect(page.locator('[data-id="typing"]')).toContainText('42 คำ/นาที');
  await seed(page, { 'tanot:rpg:save': '{เสีย', 'tanot:typing:sprint': '[]' });
  await page.reload();
  await expect(page.locator('#stage-play')).toHaveText('เล่น');
  expect(errors).toEqual([]);
});

const THAI = /[\u0E01-\u0E3E\u0E40-\u0E5B]/;
test('ภาษาอังกฤษไม่มีไทยหลุด และสลับสดได้', async ({ page }) => {
  await prepare(page);
  await seed(page, { 'ome:lang': 'en' });
  await page.goto('/games.html');
  await expect(page.locator('#stage-play')).toHaveText('Play');
  const dump = () => page.locator('main').evaluate((m) => m.innerText + [...m.querySelectorAll('[aria-label],[alt],[title]')].map((e) => ['aria-label', 'alt', 'title'].map((a) => e.getAttribute(a) || '').join(' ')).join(' ') + document.title);
  expect(await dump()).not.toMatch(THAI);
  await page.evaluate(() => window.OME_LANG.set('th'));
  await expect(page.locator('#stage-play')).toHaveText('เล่น');
  expect(await dump()).toMatch(THAI);
});

test('ไตเติล: เลือกอาชีพด้วยลูกศร · ชื่อ/ทองยาวสุดไม่ล้นทุกขนาดจอ · ทุกปุ่มเลื่อนถึง', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/rpg.html');
  await expect(page.locator('.rt-pick')).toHaveCount(4);
  await page.locator('.rt-pick').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.rt-pick[aria-pressed="true"]')).toHaveText('Rishi');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.rt-pick[aria-pressed="true"]')).toBeFocused();
  await expect(page.locator('.rt-pick[aria-pressed="true"]')).toHaveText('Shadowblade');
  const fits = async (label) => {
    const bad = await page.evaluate(() => [...document.querySelectorAll('main a, main button, main input:not([type=file]), main h2, main .kv > *, #games .gt-name, .rt-pick b')].filter((e) => { if (!e.offsetParent) return false; const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((e) => e.outerHTML.slice(0, 90)));
    expect(bad, label).toEqual([]);
    for (const b of await page.locator('#rpg-start button:visible, #rpg-start a:visible').all()) { await b.scrollIntoViewIfNeeded(); await expect(b).toBeInViewport({ ratio: .95 }); }
  };
  const sizes = [[360, 640], [390, 844], [844, 390], [667, 375], [760, 1000], [1100, 800]];
  for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await settled(page); await fits('ใหม่ ' + width); }
  await seed(page, { 'tanot:rpg:save': SAVE });
  await page.reload();
  await page.locator('#rpg-saves').click();
  for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await settled(page); await fits('มีเซฟ ' + width); }
  await page.goto('/games.html');
  for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await settled(page); await fits('หน้ารวม ' + width); }
  expect(errors).toEqual([]);
});
