// @ts-check
// การ์ตูนบทฟัง (ROADMAP 49j): COMICS ใน languages.jsx ตรงกับบทของทุกภาษา + หน้าเล่นทีละประโยค → คำถาม
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { prepare } = require('./helpers');
const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'languages.jsx'), 'utf8');
const lit = (name) => new Function('return ' + SRC.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n {8}\\]);`))[1])();
const COMICS = lit('COMICS');

test('COMICS: ครบทุกประโยคของทุกภาษา ไฟล์ภาพครบ ใช้ทุกช่อง', () => {
  const sets = [...new Set([...SRC.matchAll(/const (LISTENING_PASSAGES\w*) =/g)].map((m) => m[1]))];
  expect(sets.length).toBe(18);
  // รูปแบบคนพูดต้องเหมือนกันทุกภาษา เพราะหางลูกโป่งชี้ตัวละครเดียวกัน
  const speakers = lit('LISTENING_PASSAGES_EN').map((p) => p.lines.map((l) => l.speaker).join(''));
  sets.forEach((s) => {
    const list = lit(s);
    expect(list.map((p) => p.lines.length), s).toEqual(COMICS.map((c) => c.at.length));
    expect(list.map((p) => p.lines.map((l) => l.speaker).join('')), s).toEqual(speakers);
  });
  const files = COMICS.flatMap((c) => [1, 2, 3].map((n) => `${c.id}-${n}.webp`)).sort();
  expect(fs.readdirSync(path.join(ROOT, 'images', 'comic')).filter((f) => f.endsWith('.webp')).sort()).toEqual(files);
  COMICS.forEach((c) => expect([...new Set(c.at.map((a) => a[0]))].sort(), c.id).toEqual([1, 2, 3]));
});

const k = (page, name) => page.locator(`[data-k="${name}"]`);
async function open(page, lang) {
  const errors = await prepare(page);
  await page.goto('/languages.html');
  const tab = page.locator(`[data-k="railLang"][data-lang="${lang}"]`);
  await expect(k(page, 'rail')).toBeVisible();
  if (await tab.count()) await tab.click(); else await k(page, 'railMore').selectOption(lang);
  await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('[data-k="tab-listen"]')).click());
  await expect(k(page, 'story')).toHaveCount(6);
  return errors;
}

test('เล่นทีละประโยค: ภาพตรงประโยค · แปลปิดเมื่อไปต่อ · ย้อนได้ · จบแล้วทำคำถามและกลับรายการ', async ({ page }) => {
  const errors = await open(page, 'lang-en');
  const plans = lit('LISTENING_PASSAGES_EN')[2];
  await k(page, 'story').nth(2).click();
  for (let i = 0; i < plans.lines.length; i++) {
    await expect(k(page, 'comicText')).toHaveText(plans.lines[i].target);
    await expect(k(page, 'comicPic')).toHaveAttribute('src', `./images/comic/plans-${COMICS[2].at[i][0]}.webp`);
    await expect.poll(() => k(page, 'comicPic').evaluate((x) => /** @type {HTMLImageElement} */ (x).naturalWidth)).toBe(793);
    await expect(page.locator('#lpProgress .lp-count')).toHaveText(`${i + 1}/${plans.lines.length}`);
    await expect(k(page, 'comicThai')).toHaveCount(0);
    if (i === 1) {
      await k(page, 'comicPrev').click();
      await expect(k(page, 'comicText')).toHaveText(plans.lines[0].target);
      await k(page, 'comicNext').click();
    }
    await k(page, 'comicThaiBtn').click();
    await expect(k(page, 'comicThai')).toHaveText(plans.lines[i].thai);
    await k(page, 'comicNext').click();
  }
  await expect(k(page, 'storyQuiz')).toBeVisible();
  await expect(page.locator('#lpProgress .lp-count')).toHaveCount(0);
  for (const q of plans.questions) await page.getByRole('button', { name: q.correct, exact: true }).click();
  await page.getByRole('button', { name: 'ตรวจคำตอบ' }).click();
  await expect(page.getByText('ถูก 2/2 ข้อ')).toBeVisible();
  await k(page, 'comicAgain').click();
  await expect(k(page, 'comicText')).toHaveText(plans.lines[0].target);
  await k(page, 'comicPrev').click();
  await expect(k(page, 'story')).toHaveCount(6);
  expect(errors).toEqual([]);
});

for (const [lang, w, h] of /** @type {[string, number, number][]} */ ([['lang-en', 375, 667], ['lang-de', 390, 740], ['lang-ar', 390, 740]])) {
  test(`${lang} ${w}×${h}: ทุกประโยคเห็นภาพและปุ่มต่อไปในจอเดียว ไม่ล้นแนวนอน`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const errors = await open(page, lang);
    for (let s = 0; s < 6; s++) {
      await k(page, 'story').nth(s).click();
      for (let i = 0; i < COMICS[s].at.length; i++) {
        await expect(k(page, 'comicNext')).toBeInViewport({ ratio: 1 });
        await expect(k(page, 'comicPic')).toBeInViewport({ ratio: 0.85 }); // ขอบซ้าย/ขวาของภาพถูกตัดเข้ากรอบ
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await k(page, 'comicNext').click();
      }
      await k(page, 'comicAgain').click();
      await k(page, 'comicPrev').click();
    }
    expect(errors).toEqual([]);
  });
}
