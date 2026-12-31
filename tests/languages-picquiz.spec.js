// @ts-check
// ภาพ → คำ / คำ → ภาพ แบบเลือก 1 ใน 4 (ROADMAP 49j): LangCalc.pics.picQuiz + หน้าเล่นใน PackGame
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { prepare } = require('./helpers');
const LC = require('../lang-calc.js');
const P = LC.pics;
const ROOT = path.resolve(__dirname, '..');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'lang-packs', 'index.json'), 'utf8')).packs;
const pack = (lang) => LC.prepare(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'lang-packs', INDEX[lang].file))).toString()), lang);
const ALL = Object.fromEntries(P.CONCEPTS.map((c) => [c, { id: 'pic-' + c.padEnd(8, '_'), status: 'ok' }]));
const alike = (a, b) => P.ALIKE.some((g) => g.includes(a) && g.includes(b));

test('ชื่อไทยครบทุกภาพไม่ซ้ำ · ALIKE ใช้ชื่อภาพที่มีจริงเท่านั้น', () => {
  const thai = P.CONCEPTS.map(P.thai);
  expect(thai.filter((t) => !/^[\u0E00-\u0E7F]+$/.test(t))).toEqual([]);
  expect(new Set(thai).size).toBe(P.CONCEPTS.length);
  expect([P.thai('apple'), P.thai('umbrella'), P.thai('tent'), P.thai('passport'), P.thai('nope')]).toEqual(['แอปเปิล', 'ร่ม', 'เต็นท์', 'หนังสือเดินทาง', '']);
  expect(P.ALIKE.flat().filter((c) => !P.CONCEPTS.includes(c))).toEqual([]);
});

test('picQuiz: ชุดคำจริงทุกภาษา 4 ตัวเลือกไม่ซ้ำ ไม่มีภาพคล้ายกัน คำตอบชี้ถูกตัว', () => {
  for (const lang of Object.keys(INDEX)) {
    const prep = pack(lang);
    const n = P.withPics(prep.words, ALL, lang).length;
    expect(n, lang).toBeGreaterThan(20);
    const at = new Set();
    for (let seed = 0; seed < 40; seed++) {
      const q = P.picQuiz(prep, {}, ALL, { seed });
      expect(q.options, lang).toHaveLength(4);
      expect(q.options[q.correct].item).toBe(q.item);
      expect(new Set(q.options.map((o) => o.item.t)).size, lang).toBe(4);
      const ids = q.options.map((o) => P.conceptOf(o.item, lang));
      ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(alike(a, b), `${lang} ${a}/${b}`).toBe(false)));
      at.add(q.correct);
    }
    expect(at.size, lang).toBe(4); // คำตอบไม่อยู่ตำแหน่งเดิมตลอด
  }
});

test('picQuiz: ภาพน้อยกว่า 4 = ไม่มีข้อ · มีแต่ภาพคล้ายกัน = ยอมใช้ · คำที่ตอบแล้วไม่ถูกถามซ้ำ', () => {
  const prep = pack('lang-en');
  const only = (list) => Object.fromEntries(list.map((c) => [c, ALL[c]]));
  expect(P.picQuiz(prep, {}, only(['dog', 'cat', 'apple']), { seed: 1 })).toBeNull();
  expect(P.picQuiz(prep, {}, only(['sea', 'lake', 'river', 'beach']), { seed: 1 }).options).toHaveLength(4);
  expect(P.picQuiz(prep, {}, {}, { seed: 1 })).toBeNull();
  const first = P.picQuiz(prep, {}, ALL, { seed: 1 }).item;
  const srs = { [first.key]: { lastReview: Date.now(), dueAt: Date.now() + 864e5 } };
  expect(P.picQuiz(prep, srs, ALL, { seed: 1 }).item.key).not.toBe(first.key);
});

const k = (page, name) => page.locator(`[data-k="${name}"]`);
async function open(page, mode, o = {}) {
  const errors = await prepare(page);
  await page.addInitScript((map) => {
    /** @type {any} */ (window).TANOT_FILES = { enabled: true };
    if (!localStorage.getItem('tanot:lang:pics')) localStorage.setItem('tanot:lang:pics', JSON.stringify(map));
  }, o.map || ALL);
  await page.route('**/api/files**', (r) => (o.fail ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ status: 200, contentType: 'image/png', body: PNG })));
  await page.goto(`/languages.html#${o.lang || 'lang-en'}`);
  await page.click('[data-k="src-pack"]');
  await expect(page.locator('[data-k="packCard"], [data-k="gameCard"]').first()).toBeVisible();
  await k(page, 'modeMenu').evaluateAll((ds) => ds.forEach((d) => { /** @type {any} */ (d).open = true; }));
  await k(page, 'pmode-' + mode).click();
  return errors;
}
const srs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lang-practice:srs') || '{}'));
const EN = pack('lang-en');
const concept = async (loc) => /id=pic-([a-z-]+?)_*&/.exec((await loc.getAttribute('src')) || '')[1];
const wordOf = (c) => EN.words.find((w) => P.conceptOf(w, 'lang-en') === c);

test('ภาพ → คำ: ตอบถูก/ผิดลงการ์ดเดิม · ตอบแล้วเหลือตัวที่เลือกกับตัวที่ถูก · กดซ้ำไม่เปลี่ยนผล', async ({ page }) => {
  const errors = await open(page, 'picword');
  await expect(k(page, 'quizOpt')).toHaveCount(4);
  await expect(k(page, 'quizWord')).toHaveCount(0);
  const a = wordOf(await concept(k(page, 'quizPic').locator('img')));
  await k(page, 'quizOpt').filter({ hasText: new RegExp(`^${a.t}$`) }).click();
  await expect(k(page, 'gameResult')).toHaveAttribute('data-r', 'correct');
  await expect(k(page, 'quizWord')).toHaveText(a.t);
  await expect(k(page, 'quizOpt')).toHaveCount(1);
  await k(page, 'gameNext').click();

  await expect(k(page, 'quizOpt')).toHaveCount(4);
  const b = wordOf(await concept(k(page, 'quizPic').locator('img')));
  expect(b.key).not.toBe(a.key);
  await k(page, 'quizOpt').filter({ hasNotText: new RegExp(`^${b.t}$`) }).first().click();
  await expect(k(page, 'gameResult')).toHaveAttribute('data-r', 'wrong');
  await expect(k(page, 'quizOpt')).toHaveCount(2);
  await expect(k(page, 'quizThai')).toHaveText(P.thai(P.conceptOf(b, 'lang-en')));
  const before = await srs(page);
  await k(page, 'quizOpt').filter({ hasText: b.t }).first().click({ force: true });
  await expect(k(page, 'gameResult')).toHaveAttribute('data-r', 'wrong');
  expect(await srs(page)).toEqual(before);
  expect(before[a.key].dueAt).toBeGreaterThan(before[b.key].dueAt); // ถูก = เว้นนานกว่าผิด
  expect(errors).toEqual([]);
});

test('คำ → ภาพ: เลือกด้วยแป้น 1–4 · ชื่อปุ่มไม่เฉลย · ปุ่มข้อต่อไปได้โฟกัส', async ({ page }) => {
  const errors = await open(page, 'picpick');
  await expect(k(page, 'quizOpt')).toHaveCount(4);
  const word = await k(page, 'quizWord').textContent();
  const ids = [];
  for (let i = 0; i < 4; i++) {
    await expect(k(page, 'quizOpt').nth(i)).toHaveAttribute('aria-label', `ภาพที่ ${i + 1}`);
    ids.push(await concept(k(page, 'quizOpt').nth(i).locator('img')));
  }
  await page.keyboard.press(String(ids.findIndex((c) => wordOf(c).t === word) + 1));
  await expect(k(page, 'gameResult')).toHaveAttribute('data-r', 'correct');
  await expect(k(page, 'gameNext')).toBeFocused();
  expect(errors).toEqual([]);
});

test('ภาพโหลดไม่ได้ = บอกและข้ามได้ ไม่ให้คะแนน', async ({ page }) => {
  await open(page, 'picword', { fail: true });
  await expect(k(page, 'quizBroken')).toBeVisible();
  await expect(k(page, 'quizOpt')).toHaveCount(0);
  await k(page, 'gameNext').click();
  expect(Object.keys(await srs(page))).toEqual([]);
});

test('ภาพไม่ถึง 4 = การ์ดเปิดดูแบบเดิม (คำท้ายระดับก็ถูกถาม) ไม่มีปุ่มคำ → ภาพ', async ({ page }) => {
  const last = P.withPics(EN.words.filter((w) => w.lv === 1), ALL, 'lang-en').slice(-3).map((h) => h.concept); // หน้าเปิดที่ระดับ A1
  await open(page, 'picword', { map: Object.fromEntries(last.map((c) => [c, ALL[c]])) });
  await expect(k(page, 'packPic')).toBeVisible();
  await expect(k(page, 'pmode-picpick')).toHaveCount(0);
});

for (const mode of ['picword', 'picpick']) {
  test(`${mode} 375×667: คำถามและตัวเลือกครบในจอเดียว`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await open(page, mode);
    for (let i = 0; i < 4; i++) await expect(k(page, 'quizOpt').nth(i)).toBeInViewport({ ratio: 1 });
    await k(page, 'quizOpt').first().click();
    await expect(k(page, 'gameNext')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('picpick 375×667: ทุกคำที่มีภาพทุกภาษา ตัวเลือกครบในจอ (ไม่พึ่งคำที่สุ่มได้)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page, 'picpick');
  await expect(k(page, 'quizOpt')).toHaveCount(4);
  const words = Object.keys(INDEX).flatMap((l) => P.withPics(pack(l).words, ALL, l).map((h) => (h.item || h).t));
  expect(words.length).toBeGreaterThan(200);
  expect(words.every((t) => typeof t === 'string' && t)).toBe(true);
  const over = await page.evaluate((ws) => {
    const w = /** @type {HTMLElement} */ (document.querySelector('[data-k="quizWord"]'));
    const last = [...document.querySelectorAll('[data-k="quizOpt"]')].pop();
    return ws.filter((t) => {
      w.textContent = t;
      return last.getBoundingClientRect().bottom > innerHeight || document.documentElement.scrollWidth > innerWidth;
    });
  }, words);
  expect(over).toEqual([]);
});
