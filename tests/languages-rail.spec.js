// @ts-check
// ภาษา "สายรถไฟ" (ROADMAP 49j): LangCalc.rail + หน้าแรก + การ์ดคำเต็มจอ
const { test, expect } = require('@playwright/test');
const path = require('path');
const { prepare } = require('./helpers');
const R = require(path.resolve(__dirname, '..', 'lang-calc.js')).rail;
const NOW = Date.now(), DAY = 864e5;
const items = (g, n) => Array.from({ length: n }, (_, i) => ({ key: `lang-en::${g}::${i}`, word: 'w' + i }));

test('LangCalc.rail: แบ่งสถานี ≤ 12 คำ ครบไม่ซ้ำ · ชื่อหมวด/HSK', () => {
  const all = items('vocab-อาหาร', 25).concat(items('hsk1', 12), items('vocab-บ้าน', 1));
  const st = R.stations(all);
  expect(st.map((s) => [s.name, s.part, s.parts, s.items.length])).toEqual([['อาหาร', 1, 3, 8], ['อาหาร', 2, 3, 9], ['อาหาร', 3, 3, 8], ['HSK 1', 1, 1, 12], ['บ้าน', 1, 1, 1]]);
  expect(st.flatMap((s) => s.items)).toEqual(all);
  expect(R.stations([])).toEqual([]);
});
test('LangCalc.rail: สถานีปัจจุบัน/ถึงกำหนด/คำใหม่ · ผ่านหมด = -1 · เพดานทวน', () => {
  const st = R.stations(items('vocab-a', 12).concat(items('vocab-b', 3)));
  const srs = Object.fromEntries(st[0].items.map((it, i) => [it.key, { lastReview: 1, dueAt: i < 2 ? NOW - i * DAY - 1 : NOW + DAY }]));
  srs['lang-en::vocab-b::1'] = { lastReview: 1, dueAt: NOW + DAY };
  const v = R.status(st, srs, NOW);
  expect([v.cur, v.done]).toEqual([1, [true, false]]);
  expect(v.due.map((x) => x.key)).toEqual(['lang-en::vocab-a::1', 'lang-en::vocab-a::0']);
  expect(v.fresh.map((x) => x.key)).toEqual(['lang-en::vocab-b::0', 'lang-en::vocab-b::2']);
  expect(R.pick(st[0], srs, NOW)).toHaveLength(2);
  const many = R.stations(items('vocab-c', 40));
  const late = Object.fromEntries(many.flatMap((s) => s.items).map((it) => [it.key, { lastReview: 1, dueAt: 1 }]));
  expect(R.status(many, late, NOW)).toMatchObject({ cur: -1, fresh: [] });
  expect(R.status(many, late, NOW).due).toHaveLength(R.DUE_MAX);
  expect(R.pick(st[0], Object.fromEntries(st[0].items.map((it) => [it.key, { lastReview: 1, dueAt: NOW + DAY }])), NOW)).toHaveLength(12);
});
test('LangCalc.rail.gap: หน่วยของช่วงห่าง', () => {
  expect([6e5, 3 * 36e5, DAY, 59 * DAY, 365 * DAY].map(R.gap)).toEqual([['{n} นาที', { n: 10 }], ['{n} ชม.', { n: 3 }], ['{n} วัน', { n: 1 }], ['{n} วัน', { n: 59 }], ['{n} เดือน', { n: 12 }]]);
});

const k = (page, name, rest = '') => page.locator(`[data-k="${name}"]${rest}`);
async function open(page, seed = {}, lang = 'th') {
  const errors = await prepare(page);
  await page.addInitScript(([s, l]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', l);
    Object.keys(s).forEach((x) => localStorage.setItem(x, JSON.stringify(s[x])));
  }, [seed, lang]);
  await page.goto('/languages.html');
  await expect(k(page, 'rail')).toBeVisible();
  return errors;
}
const srs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lang-practice:srs') || '{}'));

test('จบสถานีแรก: ลืม = เจอซ้ำท้ายรอบ · คะแนนลงการ์ดเดิม · ได้แสตมป์ แล้วไปสถานีถัดไป · โหลดใหม่ยังอยู่', async ({ page }) => {
  const errors = await open(page);
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-en');
  await expect(k(page, 'railCount')).toHaveText('ทวน 0 · ใหม่ 10');
  await expect(page.locator('main .btn.primary:visible')).toHaveCount(1);
  await k(page, 'railGo').click();
  await expect(k(page, 'railWord')).toHaveText('one');
  await expect(k(page, 'railThai')).toHaveCount(0);
  await k(page, 'railShow').click();
  await expect(k(page, 'railThai')).toHaveText('หนึ่ง');
  await expect(k(page, 'railRate1')).toContainText('10 นาที');
  await k(page, 'railRate1').click();
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Space'); await page.keyboard.press('3'); }
  await expect(k(page, 'railWord')).toHaveText('one');
  await k(page, 'railShow').click();
  await k(page, 'railRate3').click();
  await expect(k(page, 'railDone')).toContainText('คำศัพท์พื้นฐาน');
  const s = await srs(page);
  expect(Object.keys(s)).toHaveLength(10);
  expect(s['lang-en::vocab-คำศัพท์พื้นฐาน::0'].lapses).toBe(1);
  await k(page, 'railNext').click();
  await expect(k(page, 'railWord')).toBeVisible();
  await k(page, 'railClose').click();
  await expect(k(page, 'railStudy')).toHaveCount(0);
  await page.reload();
  await expect(k(page, 'railNow')).toContainText('สถานี 2/');
  await expect(k(page, 'railStop', '.done')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('Esc ปิดกลางคัน คำที่ให้คะแนนแล้วไม่หาย · สลับภาษา สีเปลี่ยน · ครบ 18 ภาษาเปิดได้', async ({ page }) => {
  const errors = await open(page);
  await k(page, 'railGo').click();
  await k(page, 'railShow').click();
  await k(page, 'railRate4').click();
  await page.keyboard.press('Escape');
  await expect(k(page, 'railStudy')).toHaveCount(0);
  await expect(k(page, 'railCount')).toHaveText('ทวน 0 · ใหม่ 9');
  await k(page, 'railLang', '[data-lang="lang-jp"]').click();
  await expect(k(page, 'rail')).toHaveAttribute('data-line', 'mint');
  await k(page, 'railGo').click();
  await k(page, 'railShow').click();
  await expect(page.locator('.lp-read')).toHaveText('いち');
  await k(page, 'railClose').click();
  const ids = await k(page, 'railMore').locator('option:not([disabled])').evaluateAll((o) => o.map((x) => x.value));
  expect(ids).toHaveLength(15);
  for (const id of ids) {
    const opt = await k(page, 'railMore').locator(`option[value="${id}"]`).count();
    if (opt) await k(page, 'railMore').selectOption(id); else await k(page, 'railLang', `[data-lang="${id}"]`).click();
    await expect(k(page, 'rail')).toHaveAttribute('data-lang', id);
    await expect(k(page, 'railGo')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

for (const w of [390, 768, 1100]) for (const theme of ['light', 'dark']) test(`จอ ${w} ${theme}: ไม่ล้น เป้ากดพอ ตัวหนังสืออ่านออก`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 844 });
  await page.addInitScript((t) => localStorage.setItem('ome:theme', t), theme);
  await open(page, {}, 'en');
  const text = await k(page, 'rail').evaluate((e) => { const c = /** @type {Element} */ (e.cloneNode(true)); c.querySelectorAll('[data-i18n-skip]').forEach((x) => x.remove()); return c.textContent; });
  expect(text).not.toMatch(/[ก-๙]/);
  await expect(k(page, 'railGo')).toBeInViewport({ ratio: 1 });
  const fits = () => page.evaluate(() => {
    const root = document.querySelector('.lp-study') || document.querySelector('.lp-rail');
    const small = [...root.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 40).length;
    return [document.documentElement.scrollWidth <= innerWidth, root.scrollWidth <= root.clientWidth, small];
  });
  expect(await fits()).toEqual([true, true, 0]);
  await k(page, 'railGo').click();
  await k(page, 'railShow').click();
  await expect(k(page, 'railRate4')).toBeInViewport({ ratio: 1 });
  expect(await fits()).toEqual([true, true, 0]);
});

test('หน้าเรียน: เต็มจอไม่มีแถบเว็บ เมนูโหมดเปิด-เลือก-ปิดเอง ปิดกลับหน้าเส้นทาง', async ({ page }) => {
  await page.goto('/languages.html#lang-en');
  await page.locator('[data-k="answer"]').waitFor();
  await expect(page.locator('.ome-nav')).toBeHidden();
  const menu = page.locator('[data-k="modeMenu"]');
  await menu.locator('summary').click();
  await page.locator('[data-k="mode-flashcard"]').click();
  await expect(page.locator('[data-k="flashcard"]')).toBeVisible();
  await expect(menu).not.toHaveAttribute('open');
  await menu.locator('summary').click();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open');
  await menu.locator('summary').click();
  await page.locator('[data-k="modeMenu"] [data-k="tab-listen"]').click();
  await menu.locator('summary').click();
  await expect(page.locator('#lpModes [data-k="lsub-listening"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-k="tab-stream"]').click();
  await expect(page.locator('.ome-nav')).toBeVisible();
  await expect(page.locator('[data-k="tab-writing"]')).toBeVisible();
});

test('พื้นหลังตอนเรียนจางกว่าหน้าเส้นทาง ทั้งหน้าฝึกและการ์ดคำ', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ome:theme', 'light'));
  await page.goto('/languages.html');
  const bg = (q) => page.evaluate((x) => getComputedStyle(document.querySelector(x)).backgroundColor, q);
  await page.locator('[data-k="railLang"][data-lang="lang-jp"]').click();
  expect(await bg('.lp-app')).toBe('rgb(223, 243, 234)');
  await expect(page.locator('[data-k="railGo"]')).toHaveCSS('color', 'rgb(15, 110, 102)');
  await page.locator('[data-k="railGo"]').click();
  expect(await bg('[data-k="railStudy"]')).toBe('rgb(234, 247, 241)');
  await page.keyboard.press('Escape');
  await page.locator('[data-k="tab-practice"]').click();
  expect(await bg('.lp-app')).toBe('rgb(234, 247, 241)');
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', /EAF7F1/i);
});

test('เมนูโหมด: ปุ่มขึ้นชื่อโหมดที่เปิดอยู่ (ไทย/อังกฤษ) · เครื่องมือแยกกลุ่มท้ายฟัง-พูด · แถบบนไม่ล้นจอ 320', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/languages.html#lang-en');
  const menu = page.locator('[data-k="modeMenu"]'), title = menu.locator('summary');
  const go = async (key) => { await title.click(); await page.locator(`[data-k="modeMenu"] [data-k="${key}"]`).click(); };
  const shown = () => title.evaluate((e) => /** @type {HTMLElement} */ (e).innerText.trim());
  await expect.poll(shown).toBe('พิมพ์คำแปล');
  await go('mode-dictation');
  await expect.poll(shown).toBe('ฟังแล้วพิมพ์');
  await go('tab-writing');
  await expect.poll(shown).toBe('ฝึกเขียนตัวอักษร');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('[data-k="tab-stream"]')).toBeInViewport({ ratio: 1 });
  await expect(title).toBeInViewport({ ratio: 1 });
  await go('tab-exam');
  await expect.poll(shown).toBe('ข้อสอบ');
  await go('tab-listen');
  await expect.poll(shown).toBe('ฟังเรื่องสั้น');
  const order = await page.locator('#lpModes > *').evaluateAll((es) => es.map((e) => /** @type {HTMLElement} */ (e).dataset.k.replace('lsub-', '')));
  expect(order.slice(0, 8)).toEqual(['listening', 'reading', 'shadowing', 'roleplay', 'numbers', 'tools', 'reader', 'subs']);
  await go('lsub-subs');
  await expect.poll(shown).toBe('ซับไตเติล');
  await page.evaluate(() => localStorage.setItem('ome:lang', 'en'));
  await page.reload();
  await go('tab-listen');
  await expect(page.locator('[data-k="lsub-tools"]')).toHaveText('Tools');
});
