// @ts-check
// ฝึกเขียน: คิวตรึงต่อรอบของ "ฟังแล้วเขียน"/"แต่งจากคำที่ทวน" + ประวัติงานเขียน (docs/languages-writing-plan.md งาน B)
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');

const k = (page, name, rest = '') => page.locator(`[data-k="${name}"]${rest}`);
const menu = (page) => page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
const sub = async (page, key) => { await menu(page); await k(page, 'sub-' + key).click(); };
const stored = (page, key) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), key);

async function open(page, { seed, lang = 'th' } = {}) {
  const errors = await prepare(page);
  await page.addInitScript(([s, l]) => {
    // ดักเสียงอ่าน: มีเสียงอังกฤษในเครื่องเสมอ และจดข้อความที่สั่งให้พูด
    window.__said = [];
    window.speechSynthesis.getVoices = () => [{ lang: 'en-US', name: 'test', localService: true }];
    window.speechSynthesis.speak = (u) => { window.__said.push(u.text); };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', l);
    Object.keys(s || {}).forEach((x) => localStorage.setItem(x, JSON.stringify(s[x])));
  }, [seed, lang]);
  await page.goto('/languages.html#lang-en');
  await menu(page);
  await k(page, 'tab-writing').click();
  return errors;
}

const heard = async (page) => {
  await page.evaluate(() => { window.__said = []; });
  await page.locator('.lp-hear').click();
  await expect.poll(() => page.evaluate(() => window.__said.length)).toBeGreaterThan(0);
  return page.evaluate(() => window.__said[window.__said.length - 1]);
};
const answer = (page) => page.locator('.lp-stage strong');

// การ์ดที่ให้คะแนนแล้ว (มี lastReview) เรียงตามคีย์
const rated = async (page) => Object.entries((await stored(page, 'lang-practice:srs')) || {}).filter(([, v]) => v.lastReview);

test('ฟังแล้วเขียน: ตอบถูก/ผิดต่อกันหลายข้อ เฉลยตรงกับคำที่ได้ยิน ไม่ข้ามคำ ไม่ใช่ตัวอักษรเดี่ยว', async ({ page }) => {
  const errors = await open(page);
  await sub(page, 'dictation');
  const input = k(page, 'dictInput');
  const words = [];
  for (let n = 0; n < 4; n++) {
    const word = await heard(page);
    expect(word).not.toMatch(/^[A-Z][a-z]$/);
    words.push(word);
    const right = n % 2 === 0;
    await input.fill(right ? word : 'zzzzqqq');
    await k(page, 'dictCheck').click();
    await expect(answer(page)).toHaveText(word);
    expect(await heard(page)).toBe(word); // ฟังซ้ำหลังเฉลย = คำเดิม
    await expect(k(page, 'dictCheck')).toHaveCount(0); // ตรวจซ้ำข้อเดิมไม่ได้
    await k(page, 'dictNext').click();
    await expect(input).toHaveValue('');
  }
  expect(new Set(words).size).toBe(4);
  const cards = await rated(page);
  expect(cards).toHaveLength(4);
  expect(cards.filter(([key]) => key.includes('::script::'))).toEqual([]);
  // ไม่ข้ามคำ: การ์ดที่ให้คะแนนคือ 4 ข้อแรกของคิว (ลำดับ idx ต่อกัน)
  expect(cards.map(([key]) => +key.split('::')[2]).sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  for (const a of ['autocapitalize', 'autocorrect']) await expect(input).toHaveAttribute(a, 'off');
  await expect(input).toHaveAttribute('spellcheck', 'false');
  expect(errors).toEqual([]);
});

// เหลือคำถึงกำหนดแค่ 2 คำ → จบคิวแล้วดึงคิวใหม่
test('ฟังแล้วเขียน: หมดคิวแล้วดึงคิวใหม่ — ไม่เหลือคำถึงกำหนดจึงบอกว่าไม่มีคำ', async ({ page }) => {
  await open(page);
  await sub(page, 'dictation');
  const word = await heard(page);
  await k(page, 'dictInput').fill(word);
  await k(page, 'dictCheck').click();
  const key = (await rated(page))[0][0];
  const [, cat] = key.split('::');
  // ทำให้ทุกคำ (ยกเว้น 2 คำแรกของหมวดนั้น) ยังไม่ถึงกำหนด
  await page.evaluate((c) => {
    const far = 4e12, m = {};
    const vocab = JSON.parse(document.getElementById('vocab-data').textContent)['lang-en'];
    Object.keys(vocab).forEach((name) => vocab[name].forEach((_, i) => { m[`lang-en::vocab-${name}::${i}`] = { dueAt: far }; }));
    delete m[`lang-en::${c}::0`]; delete m[`lang-en::${c}::1`];
    localStorage.setItem('lang-practice:srs', JSON.stringify(m));
  }, cat);
  await page.reload();
  await menu(page);
  await k(page, 'tab-writing').click();
  await sub(page, 'dictation');
  const seen = [];
  for (let n = 0; n < 2; n++) {
    seen.push(await heard(page));
    await k(page, 'dictInput').fill(seen[n]);
    await k(page, 'dictCheck').click();
    await expect(answer(page)).toHaveText(seen[n]);
    await k(page, 'dictNext').click();
  }
  expect(new Set(seen).size).toBe(2);
  await expect(page.getByText('ยังไม่มีคำศัพท์ให้ทวนตอนนี้')).toBeVisible();
});

const chips = (page) => page.locator('.lp-stage .badge').allTextContents();
const xp = async (page) => (await stored(page, 'lang-practice:xp')) || 0;

test('แต่งจากคำที่ทวน: ตรวจแล้วคำบนจอไม่เปลี่ยน · ตรวจซ้ำไม่ได้ XP/คะแนนการ์ดซ้ำ · เอาคำชุดใหม่', async ({ page }) => {
  const errors = await open(page);
  await sub(page, 'srsCompose');
  const before = await chips(page);
  expect(before).toHaveLength(5);
  const word = (c) => c.replace(/ \(.*$/s, '').trim();
  expect(before.map(word).filter((w) => /^[A-Z][a-z]$/.test(w))).toEqual([]);
  const box = page.locator('.lp-stage textarea');
  await box.fill(`${word(before[0])} and ${word(before[1])}`);
  await k(page, 'checkUsage').click();
  await expect(page.locator('.lp-stage .badge.ok')).toHaveCount(2);
  expect(await chips(page)).toEqual(before);
  await expect(page.getByText('ใช้คำครบ 2/5 คำ')).toBeVisible();
  await expect.poll(() => xp(page)).toBe(10);
  const srs = await stored(page, 'lang-practice:srs');
  await k(page, 'checkUsage').click();
  expect(await xp(page)).toBe(10);
  expect(await stored(page, 'lang-practice:srs')).toEqual(srs);
  // เติมคำที่สามแล้วตรวจอีกครั้ง — ได้เฉพาะคำที่เพิ่ม
  await box.fill(`${word(before[0])} ${word(before[1])} ${word(before[2])}`);
  await k(page, 'checkUsage').click();
  await expect.poll(() => xp(page)).toBe(15);
  expect(await rated(page)).toHaveLength(3);
  for (const [key, v] of await rated(page)) if (srs[key]) expect(v).toEqual(srs[key]);

  await k(page, 'newWords').click();
  const next = await chips(page);
  expect(next).toHaveLength(5);
  expect(next.filter((c) => before.includes(c))).toEqual([]);
  await expect(box).toHaveValue('');
  await expect(page.getByText(/ใช้คำครบ \d/)).toHaveCount(0);
  await box.fill(word(next[0]));
  await k(page, 'checkUsage').click();
  await expect.poll(() => xp(page)).toBe(20);
  expect(await chips(page)).toEqual(next);
  expect(errors).toEqual([]);
});

test('งานเขียนที่ผ่านมา: ไม่มีงานของภาษานี้ = ไม่ขึ้นในเมนู', async ({ page }) => {
  const errors = await open(page, { seed: { 'lang-practice:writing': [{ id: 'x', createdAt: 1, langId: 'lang-jp', userText: 'a' }] } });
  await menu(page);
  await expect(k(page, 'sub-compose')).toBeVisible();
  await expect(k(page, 'sub-history')).toHaveCount(0);
  expect(errors).toEqual([]);
});

const WRITING = [
  { id: 'a', createdAt: 1790000000000, langId: 'lang-en', subMode: 'compose', prompt: '', userText: 'Older sentence', feedback: 'คำแนะนำเก่า', grade: null, xpAwarded: 15 },
  { id: 'b', createdAt: 1790100000000, langId: 'lang-en', subMode: 'translate', prompt: 'ประโยคไทยต้นฉบับ: สวัสดี\nคำแปลอ้างอิง: Hello\nคำแปลของผู้เรียน: Helo', userText: 'Helo', feedback: 'ผลการตรวจ: ยังไม่ถูกต้อง', grade: 'wrong', xpAwarded: 0 },
  { id: 'c', createdAt: 1790200000000, langId: 'lang-jp', subMode: 'compose', userText: 'ภาษาอื่น', feedback: 'x' },
  // ข้อมูลเก่าที่ฟิลด์ขาด
  { id: 'd', langId: 'lang-en' },
  { id: 'e', createdAt: 1790050000000, langId: 'lang-en', userText: 'No mode here' },
  null,
];

test('งานเขียนที่ผ่านมา: เฉพาะภาษานี้ ล่าสุดก่อน กดดูข้อความกับผลตรวจ · ฟิลด์ขาดไม่พัง · ไม่แก้ข้อมูลเดิม', async ({ page }) => {
  const errors = await open(page, { seed: { 'lang-practice:writing': WRITING } });
  await sub(page, 'history');
  const items = k(page, 'history-item');
  await expect(items).toHaveCount(4);
  await expect(items.nth(0)).toContainText('แปลไทย→ภาษา');
  await expect(items.nth(1)).toContainText('No mode here');
  await expect(items.nth(2)).toContainText('Older sentence');
  await expect(page.getByText('ภาษาอื่น', { exact: true })).toHaveCount(0);
  await expect(k(page, 'history-feedback').nth(0)).toBeHidden();
  await items.nth(0).locator('summary').click();
  await expect(items.nth(0).locator('[data-k="history-text"]')).toHaveText('Helo');
  await expect(items.nth(0).locator('[data-k="history-feedback"]')).toHaveText('ผลการตรวจ: ยังไม่ถูกต้อง');
  await expect(items.nth(0)).toContainText('สวัสดี');
  await expect(items.nth(0)).toContainText('ยังไม่ถูกต้อง');
  await items.nth(3).locator('summary').click();
  await expect(items.nth(3).locator('[data-k="history-feedback"]')).toHaveCount(0);
  expect((await stored(page, 'lang-practice:writing')).filter(Boolean).map((r) => r.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(errors).toEqual([]);
});

test('งานเขียนที่ผ่านมา: อังกฤษ + กลับมาที่โหมดนี้จาก "เรียนต่อ" ได้', async ({ page }) => {
  await open(page, { seed: { 'lang-practice:writing': WRITING.slice(0, 2) }, lang: 'en' });
  await sub(page, 'history');
  await expect(k(page, 'sub-history')).toHaveText('Past writing');
  await expect.poll(async () => ((await stored(page, 'lang-practice:last')) || {})['lang-en']?.sub).toBe('history');
  await page.goto('/languages.html');
  await k(page, 'continue').click();
  await expect(k(page, 'history-item')).toHaveCount(2);
});
