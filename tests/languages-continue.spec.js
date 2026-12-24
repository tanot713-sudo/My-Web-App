// @ts-check
// ภาษา "เรียนต่อ" (ROADMAP แถว 46): LangCalc.resume + หน้าแรกของหน้าภาษา (กล่องเรียนต่อ → ภาษาที่เรียนอยู่ → ภาษาอื่น)
const { test, expect } = require('@playwright/test');
const path = require('path');
const { prepare } = require('./helpers');
const R = require(path.resolve(__dirname, '..', 'lang-calc.js')).resume;

const NOW = Date.now(), DAY = 864e5;
const A = 'ทักทายและแนะนำตัว', B = 'การเดินทางและร้านอาหาร';
const ph = (n) => Array.from({ length: n }, (_, i) => ({ target: 't' + i }));
const LANGS = { 'lang-en': { phrases: { a: ph(3), b: ph(3), c: ph(3) } }, 'lang-jp': { phrases: { a: ph(3), b: ph(3) } }, 'lang-fr': { phrases: { a: ph(2) } } };
const row = (d, id) => R.overview(LANGS, d).find((o) => o.id === id);
const seedLast = (o) => ({ 'lang-practice:last': o });

test.describe('LangCalc.resume (ตรรกะล้วน)', () => {
  test('clean: ทิ้งข้อมูลซิงก์ที่ผิดรูป', () => {
    const ok = { view: 'practice', cat: 'a', idx: 2, sub: 'dictation', at: 5 };
    const bad = JSON.parse('{"__proto__":{"view":"pack","at":1},"lang-xx":{"view":"pack","at":1},"lang-jp":{"view":"evil","at":1},"lang-fr":{"view":"practice","at":1},"lang-de":{"view":"pack"},"lang-it":null,"lang-ru":{"view":"listen","sub":"<b>","at":2}}');
    expect(R.clean({ ...bad, 'lang-en': ok })).toEqual({ 'lang-en': ok, 'lang-ru': { view: 'listen', at: 2 } });
    for (const x of [null, [], 'x', 3]) expect(R.clean(x)).toEqual({});
  });
  test('put: แตะเฉพาะภาษาที่ฝึก', () => {
    const m = R.put({ 'lang-jp': { view: 'pack', at: 1 } }, 'lang-en', { view: 'practice', cat: 'a', idx: 1, sub: 'translate' }, 9);
    expect(m).toEqual({ 'lang-jp': { view: 'pack', at: 1 }, 'lang-en': { view: 'practice', cat: 'a', idx: 1, sub: 'translate', at: 9 } });
  });
  test('เรียงใช้ล่าสุด · ข้อมูลไม่มีเวลาอยู่ท้ายกลุ่มที่เริ่มแล้ว · ไม่เคยเรียนอยู่ท้ายสุด', () => {
    const ids = (d) => R.overview(LANGS, d).map((o) => o.id + (o.started ? '*' : ''));
    expect(ids({})).toEqual(['lang-en', 'lang-jp', 'lang-fr']);
    expect(ids({ last: { 'lang-fr': { view: 'pack', at: 9 } }, progress: { 'lang-jp:a': [true] } })).toEqual(['lang-fr*', 'lang-jp*', 'lang-en']);
    expect(ids({ progress: { 'lang-en:a': [true], 'lang-jp:a': [true, true] } })).toEqual(['lang-jp*', 'lang-en*', 'lang-fr']);
    expect(ids({ srs: { 'lang-jp::w::x': { lastReview: 50 } }, wrong: { k: { langId: 'lang-fr', cat: 'a', idx: 0, last: 60 } } })).toEqual(['lang-fr*', 'lang-jp*', 'lang-en']);
  });
  test('ข้อมูลเก่า: หมวดที่ทำค้าง ข้อแรกที่ยังไม่ถูก · การ์ดล้วน = โหมดของการ์ด', () => {
    expect(row({ progress: { 'lang-en:a': [true, true, true], 'lang-en:b': [true, null, true] } }, 'lang-en')).toMatchObject({ at: 0, done: 1, total: 3, pos: { view: 'practice', cat: 'b', idx: 1 } });
    expect(row({ progress: { 'lang-en:a': [true, true, true] } }, 'lang-en').pos).toMatchObject({ cat: 'b', idx: 0 });
    expect(row({ progress: { 'lang-en:a': [true], 'lang-en:c': [true] }, wrong: { k: { langId: 'lang-en', cat: 'a', idx: 2, last: 5 } } }, 'lang-en').pos).toMatchObject({ cat: 'a', idx: 1 });
    expect(row({ srs: { 'lang-en::w::the': { lastReview: 5 } } }, 'lang-en').pos.view).toBe('pack');
    expect(row({ srs: { 'lang-en::vocab-x::0': { lastReview: 5 } } }, 'lang-en').pos.view).toBe('writing');
    expect(row({ writing: [{ langId: 'lang-en', subMode: 'compose', createdAt: 5 }] }, 'lang-en').pos).toEqual({ view: 'writing', sub: 'compose' });
  });
  test('จุดที่จำไว้: อยู่ข้อเดิม · จบหมวดแล้วไปหมวดถัดไปที่ค้าง · หมวดหาย/ข้อเกิน ไม่พัง', () => {
    const at = (cat, idx, progress) => row({ last: { 'lang-en': { view: 'practice', cat, idx, at: 1 } }, progress }, 'lang-en').pos;
    const doneB = { 'lang-en:b': [true, true, true] };
    expect(at('b', 2, {})).toMatchObject({ cat: 'b', idx: 2 });
    expect(at('b', 0, doneB)).toMatchObject({ cat: 'c', idx: 0 });
    expect(at('b', 2, doneB)).toMatchObject({ cat: 'c', idx: 0 });
    expect(at('b', 1, doneB)).toMatchObject({ cat: 'b', idx: 1 });
    expect(at('c', 0, { 'lang-en:c': [true, true, true] })).toMatchObject({ cat: 'a', idx: 0 });
    expect(at('c', 0, { 'lang-en:a': [true, true, true], ...doneB, 'lang-en:c': [true, true, true] })).toMatchObject({ cat: 'c', idx: 0 });
    expect(at('ลบไปแล้ว', 1, {})).toMatchObject({ cat: 'a', idx: 0 });
    expect(at('b', 99, {})).toMatchObject({ cat: 'b', idx: 0 });
  });
});

async function open(page, seed = {}, { lang = 'th' } = {}) {
  const errors = await prepare(page);
  await page.addInitScript(([s, l]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', l);
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, [seed, lang]);
  await page.goto('/languages.html');
  await expect(k(page, 'rail')).toBeVisible();
  return errors;
}
const k = (page, name, rest = '') => page.locator(`[data-k="${name}"]${rest}`);
// เลือกภาษาบนเส้นทาง (แท็บ 3 ภาษา หรือช่อง "ภาษาอื่น")
const pick = async (page, id) => {
  const tab = k(page, 'railLang', `[data-lang="${id}"]`);
  if (await tab.count()) await tab.click(); else await k(page, 'railMore').selectOption(id);
};
const langs = (page) => k(page, 'railLang').evaluateAll((els) => els.map((e) => e.dataset.lang));
const phrase = (page, langId, cat, idx) => page.evaluate(([l, c, i]) => JSON.parse(document.getElementById('lang-data').textContent)[l].phrases[c][i], [langId, cat, idx]);

test('ไม่เคยเรียน: เลือกได้ครบ 18 ภาษา ไม่มี "ทำค้างไว้" · แค่เปิดภาษาดูไม่นับว่าเรียน', async ({ page }) => {
  const errors = await open(page);
  await expect(k(page, 'continue')).toHaveCount(0);
  expect(await langs(page)).toEqual(['lang-en', 'lang-cn', 'lang-jp']);
  await expect(k(page, 'railMore').locator('option:not([disabled])')).toHaveCount(15);
  await pick(page, 'lang-fr');
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'tab-practice').click();
  await expect(k(page, 'answer')).toBeVisible();
  await k(page, 'tab-stream').click();
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-fr');
  await expect(k(page, 'continue')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('lang-practice:last'))).toBe(null);
  expect(errors).toEqual([]);
});

test('หลายภาษา: เปิดมาที่ภาษาล่าสุด แท็บเรียงตามใช้ล่าสุด · ที่ค้างเป็นของภาษาที่เลือก', async ({ page }) => {
  const errors = await open(page, {
    ...seedLast({ 'lang-en': { view: 'pack', at: NOW - 3 * DAY }, 'lang-jp': { view: 'practice', cat: A, idx: 2, sub: 'translate', at: NOW - 1000 }, 'lang-fr': { view: 'exam', at: NOW - DAY } }),
    'lang-practice:progress': { ['lang-de:' + A]: [true] },
    'lang-practice:srs': { 'lang-en::w::the': { dueAt: NOW - DAY, lastReview: NOW - 2 * DAY }, 'lang-jp::w::x': { dueAt: NOW - DAY }, 'lang-jp::w::y': { dueAt: NOW + DAY } },
  });
  expect(await langs(page)).toEqual(['lang-jp', 'lang-fr', 'lang-en']);
  await expect(k(page, 'continueAt')).toContainText(A);
  await expect(k(page, 'continueAt')).toContainText('ข้อ 3/');
  await pick(page, 'lang-fr');
  await expect(k(page, 'continueAt')).toHaveText('ข้อสอบ');
  await pick(page, 'lang-jp');
  await expect(page.locator('main .btn.primary')).toHaveCount(1);
  await expect(k(page, 'continueReview')).toContainText('2');
  await expect(k(page, 'continueReview')).toHaveAttribute('href', 'review.html#lang');
  await k(page, 'continue').click();
  await expect(page.getByText((await phrase(page, 'lang-jp', A, 2)).thai, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('คำที่เคยตอบผิด: เฉพาะภาษาที่เลือก กดแล้วไปข้อนั้น', async ({ page }) => {
  const errors = await open(page, { 'lang-practice:wrong': { a: { langId: 'lang-en', cat: A, idx: 1, count: 3, last: NOW }, b: { langId: 'lang-jp', cat: A, idx: 0, count: 1, last: NOW - DAY } } });
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-en');
  await k(page, 'wrongList').locator('summary').click();
  await expect(k(page, 'wrongRow')).toHaveCount(1);
  await k(page, 'wrongRow').click();
  await expect(page.getByText((await phrase(page, 'lang-en', A, 1)).thai, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('ภาษาเดียว: ตอบ → ข้อต่อไป → เปิดหน้าใหม่ กดเรียนต่อ กลับไปหมวด/ข้อ/โหมดเดิม', async ({ page }) => {
  const errors = await open(page);
  await pick(page, 'lang-en');
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'tab-practice').click();
  await k(page, 'catFold').locator('summary').click();
  await k(page, 'category').filter({ hasText: B }).click();
  await expect(k(page, 'catFold')).not.toHaveAttribute('open'); // เลือกแล้วพับ เห็นโจทย์ทันที
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'mode-dictation').click();
  await k(page, 'answer').fill((await phrase(page, 'lang-en', B, 0)).target);
  await k(page, 'check').click();
  await k(page, 'next').click();
  await page.reload();
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-en');
  await expect(k(page, 'continueReview')).toHaveCount(0);
  await k(page, 'continue').click();
  await expect(k(page, 'category', '[aria-pressed="true"]')).toContainText(B);
  await expect(k(page, 'mode-dictation')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'mode-translate').click();
  await k(page, 'answer').fill((await phrase(page, 'lang-en', B, 1)).target);
  await k(page, 'check').click();
  await expect(page.locator('.text-ok-ink').first()).toBeVisible(); // คำตอบของข้อที่ 2 ถูก = อยู่ข้อที่ 2 จริง
  expect(errors).toEqual([]);
});

test('ข้อมูลเก่าที่ไม่มีเวลา: กล่องเรียนต่อชี้หมวดที่ทำค้าง · คีย์เดิมไม่เปลี่ยน', async ({ page }) => {
  const old = { ['lang-kr:' + A]: [true, true, null, true] };
  const errors = await open(page, { 'lang-practice:progress': old });
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-kr');
  await expect(k(page, 'continueAt')).toContainText('ข้อ 3/');
  await k(page, 'continue').click();
  await expect(page.getByText((await phrase(page, 'lang-kr', A, 2)).thai, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lang-practice:progress') || 'null'))).toEqual(old);
  expect(errors).toEqual([]);
});

for (const [name, pos, check] of /** @type {any[]} */ ([
  ['ฟังแล้วเขียน', { view: 'writing', sub: 'dictation' }, (p) => expect(k(p, 'sub-dictation')).toHaveAttribute('aria-pressed', 'true')],
  ['ตัวเลข-วันที่', { view: 'listen', sub: 'numbers' }, (p) => expect(k(p, 'lsub-numbers')).toHaveAttribute('aria-pressed', 'true')],
  ['โหมดย่อยที่ไม่รู้จัก', { view: 'listen', sub: 'toString' }, (p) => expect(k(p, 'lsub-listening')).toHaveAttribute('aria-pressed', 'true')],
  ['คำที่ใช้บ่อย', { view: 'pack', sub: 'translate' }, (p) => expect(k(p, 'src-pack')).toHaveAttribute('aria-pressed', 'true')],
  ['ข้อสอบ', { view: 'exam' }, (p) => expect(k(p, 'tab-exam')).toHaveAttribute('aria-current', 'true')],
])) test('กลับไปโหมดเดิม: ' + name, async ({ page }) => {
  const errors = await open(page, seedLast({ 'lang-de': { ...pos, at: NOW } }));
  await k(page, 'continue').click();
  await check(page);
  expect(errors).toEqual([]);
});

test('ฝึกในโหมดฟัง-พูดแล้วกลับหน้าแรก: จำโหมดย่อยที่เลือก · แค่เปิดแท็บไม่ทับจุดเดิม', async ({ page }) => {
  const errors = await open(page, seedLast({ 'lang-de': { view: 'writing', sub: 'compose', at: NOW - DAY } }));
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'tab-listen').click();
  await k(page, 'tab-stream').click();
  await expect(k(page, 'continueAt')).toHaveText('แต่งประโยคอิสระ');
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'tab-listen').click();
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'lsub-reading').click();
  await k(page, 'tab-stream').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lang-practice:last') || '{}')['lang-de'])).toMatchObject({ view: 'listen', sub: 'reading' });
  await expect(k(page, 'continueAt')).toHaveText('อ่านเรื่องยาว');
  expect(errors).toEqual([]);
});

test('อังกฤษ: ไม่มีข้อความไทยค้างในส่วนใหม่ (นอกจากชื่อหมวดเนื้อหา)', async ({ page }) => {
  await open(page, { ...seedLast({ 'lang-jp': { view: 'practice', cat: A, idx: 0, at: NOW }, 'lang-en': { view: 'writing', sub: 'srsCompose', at: NOW - 1 } }), 'lang-practice:srs': { 'lang-en::w::the': { dueAt: NOW - DAY } } }, { lang: 'en' });
  await expect(k(page, 'continue')).toContainText('Unfinished');
  await expect(k(page, 'continueReview')).toHaveText('Review 1');
  const left = await page.locator('.lp-more, .lp-rail').evaluateAll((els) => els.map((e) => {
    const c = /** @type {Element} */ (e.cloneNode(true)); c.querySelectorAll('[data-i18n-skip]').forEach((x) => x.remove()); return c.textContent;
  }).join(' '));
  expect(left).not.toMatch(/[ก-๙]/);
});

test.describe('จอสัมผัส 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('ปุ่มเรียนต่ออยู่ในจอแรก · ไม่ล้นแนวนอน', async ({ page }) => {
    await open(page, seedLast({ 'lang-jp': { view: 'practice', cat: A, idx: 0, at: NOW } }));
    await expect(page.locator('.ome-tabbar')).toBeVisible();
    await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-jp');
    await expect(k(page, 'railGo')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});
test('ไม่มีแถบภาษาซ้ายและแถบเมนูเดิม · สีทั้งหน้าตามภาษา ทุกโหมด', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('aside, [data-k="menu"]')).toHaveCount(0);
  const bar = () => page.evaluate(() => ['.ome-nav', '.lp-app'].map((q) => getComputedStyle(document.querySelector(q)).backgroundColor));
  const en = await bar();
  expect(en[0]).toBe(en[1]);
  await pick(page, 'lang-jp');
  expect((await bar())[0]).not.toBe(en[0]);
  for (const m of ['practice', 'writing', 'exam', 'listen']) {
    await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await k(page, 'tab-' + m).click();
    await expect(k(page, 'tab-' + m)).toHaveAttribute('aria-current', 'true');
    const c = await bar();
    expect(c[0]).toBe(c[1]);
  }
  await k(page, 'tab-stream').click();
  await expect(k(page, 'rail')).toHaveAttribute('data-lang', 'lang-jp');
  expect(errors).toEqual([]);
});
