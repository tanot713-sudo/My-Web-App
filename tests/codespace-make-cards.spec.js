// codespace-make-cards.spec.js — แฟลชการ์ดคำสั่งโค้ด: เฉลยผ่านทุกขั้น · จุดพลาดได้เหตุผลตรง · เพิ่ม ท่อง ลบ แล้วข้อมูลอยู่ครบ
const { test, expect } = require('@playwright/test');
const M = require('../codespace-make-cards.js');
const { prepare } = require('./helpers');
const WORKS = 'tanot:codespace:works', N = M.STEPS.length, TH = { lang: 'th' };
const answers = (n, c = TH) => Array.from({ length: n }, (_, i) => M.solution(i, c));
const deck = (n, known = []) => Array.from({ length: n }, (_, k) => ({ q: 'ข้อ ' + k, a: 'ตอบ ' + k, ...(known.includes(k) ? { known: true } : {}) }));
const work = (n, cards) => ({ flashcards: { step: n, code: answers(n), at: 1 }, ...(cards ? { 'flashcards:data': { store: { cards: JSON.stringify(cards) }, at: 1 } } : {}) });
async function open(page, works, hash = '#flashcards') {
  const errors = await prepare(page);
  await page.addInitScript(([k, v]) => { if (window.origin !== 'null' && !sessionStorage.seeded) { sessionStorage.seeded = 1; if (v) localStorage.setItem(k, JSON.stringify(v)); } }, [WORKS, works || null]);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/codespace-make.html' + hash); return errors;
}
const check = (page, codes, i, c = TH) => page.evaluate(([a, b, x]) => /** @type {any} */ (window).CodeSpaceCards.check(a, b, x), [codes, i, c]);
const saved = (page) => page.evaluate((k) => { const o = JSON.parse(localStorage.getItem(k) || '{}'); return JSON.parse(o['flashcards:data'].store.cards); }, WORKS);
const act = (page, k) => page.locator(`.mk-act [data-act="${k}"]`), front = (page) => page.locator('.mk-card .q'), left = (page) => page.locator('.deck .left');

test('ทุกขั้น: เฉลยผ่านทั้งไทยและอังกฤษ · โค้ดตั้งต้นไม่ผ่านเอง · กดปุ่มใส่โค้ดแล้วได้เฉลย', async ({ page }) => {
  const errors = await open(page);
  for (const lang of ['th', 'en']) for (let i = 0; i < N; i++) {
    const a = answers(i + 1, { lang }); expect(await check(page, a, i, { lang }), lang + (i + 1)).toBeNull();
    a[i] = M.starter(i, { lang }); expect(await check(page, a, i, { lang }), 'ตั้งต้น ' + (i + 1)).not.toBeNull();
  }
  expect(errors).toEqual([]);
});

test('จุดที่พลาดบ่อยได้เหตุผลตรงจุด', async ({ page }) => {
  await open(page); const s = (i, a, b) => { const x = M.solution(i, TH); expect(x).toContain(a); return x.replace(a, b); };
  for (const [i, code, why] of [
    [0, s(0, 'cards[i]', 'cards[0]'), 'index'], [0, s(0, '.q', '.a'), 'side'], [0, s(0, '.q', ''), 'object'], [0, 'front.textContent = "const";', 'front'], [0, s(0, 'cards', 'card'), 'error'],
    [1, s(1, '.a;', '.q;'), 'side2'], [1, s(1, 'cards[i]', 'cards[0]'), 'index'], [1, M.starter(1, TH), 'back'], [1, 'back.textContent = cards[i].a;\nshow = function () { back.textContent = cards[i].a; };', 'early'],
    [2, s(2, '===', '='), 'assign'], [2, s(2, 'cards.length', 'cards.length - 1'), 'short'], [2, s(2, 'cards.length', '99'), 'end'],
    [3, s(3, 'Math.floor(Math.random() * (n + 1))', 'n'), 'same'], [3, s(3, 'Math.floor(Math.random() * (n + 1))', 'Math.random() * (n + 1)'), 'lost'], [3, s(3, '(n + 1)', 'n'), 'fair'],
    [4, s(4, 'cards[i].known = true', 'cards[i].known == true'), 'known'], [4, s(4, 'cards[i].known = true;', 'cards.forEach(function (c) { c.known = true; });'), 'many'], [4, s(4, 'save();', ''), 'keep'],
    [5, s(5, '!c.known', 'c.known'), 'swap'], [5, s(5, '!c.known', 'c.known === false'), 'none'], [5, s(5, '!c.known', 'true'), 'every'],
    [6, s(6, 'cards[i].known', 'false'), 'skip'], [6, s(6, 'cards[i].known', '!cards[i].known'), 'skip'], [6, s(6, 'cards[i].known', 'cards[i]'), 'loop'],
    [7, s(7, 'c.q === form.q.value', 'false'), 'dup'], [7, s(7, 'c.q === form.q.value', 'true'), 'block'], [7, s(7, '===', '='), 'equal'],
  ]) { const a = answers(i + 1); a[i] = code; expect((await check(page, a, i))?.why, code).toBe(why); }
  const a = answers(3); a[2] = M.solution(2, TH).replace('cards.length', 'card.length'); expect(await check(page, a, 2)).toMatchObject({ why: 'error', line: 3 });
  const used = await page.evaluate(() => { const C = /** @type {any} */ (window).CodeSpaceCards, src = String(C.check); return [...src.matchAll(/'([a-z]+2?)'/g)].map((m) => m[1]).filter((k) => !('e' + k in C.text)); });
  expect(used.filter((k) => !['loop', 'worker', 'error', 'next', 'flip', 'yes', 'again', 'add', 'object'].includes(k))).toEqual([]);
});

test('เรียนครบทุกขั้นบน iPhone: ของที่สร้างกดได้จริงระหว่างทาง', async ({ page }) => {
  test.setTimeout(90000); await page.setViewportSize({ width: 390, height: 844 }); const errors = await open(page), go = page.locator('#mk-go'), code = page.locator('#mk-code');
  for (let i = 0; i < N; i++) {
    await expect(code).toHaveValue(M.starter(i, TH)); await code.fill(M.solution(i, TH)); await go.click(); await expect(go, 'ขั้น ' + (i + 1)).toHaveText(i === N - 1 ? 'เปิดใช้' : 'ขั้นต่อไป');
    if (i === 0) await expect(front(page)).toHaveText('const');
    if (i === 1) { await page.click('.mk-card'); await expect(page.locator('.mk-card .a')).toHaveText(M.DECK.th[0].a); }
    if (i === 2) { await act(page, 'next').click(); await expect(front(page)).toHaveText('array.length'); }
    if (i === 5) { await expect(left(page)).toHaveText('เหลือ 3 ใบ'); await act(page, 'flip').click(); await act(page, 'yes').click(); await expect(left(page)).toHaveText('เหลือ 2 ใบ'); }
    await go.click();
  }
  await expect(page.locator('.mk-sheet')).toHaveCount(0); await expect(left(page)).toHaveText('เหลือ 2 ใบ'); expect(errors).toEqual([]);
});

test('ใช้จริง: เพิ่มการ์ดต่อกันได้ · ไม่ซ้ำ · ข้อความยาวไม่ถูกตัด · ท่องจนครบ เริ่มใหม่ ลบ · โหลดใหม่ยังอยู่ · ขึ้นผลงานของฉัน', async ({ page }) => {
  test.setTimeout(60000); await page.setViewportSize({ width: 390, height: 844 }); const errors = await open(page, work(N)); await page.click('#mk-add');
  const msg = page.locator('.form-msg'), q = page.locator('[name=front]'), a = page.locator('[name=back]'), put = page.locator('dialog [type=submit]'), long = 'ก'.repeat(5000);
  await expect(q).toBeFocused(); await put.click(); await expect(msg).toHaveText('ใส่ทั้งสองด้าน'); await q.fill('const'); await a.fill('x'); await put.click(); await expect(msg).toHaveText('มีการ์ดนี้อยู่แล้ว');
  await q.fill('<b>map()</b>'); await a.fill('แปลงทีละตัว'); await put.click(); await expect(page.locator('.mk-added')).toHaveText('เพิ่ม <b>map()</b> แล้ว'); await expect(q).toBeFocused();
  await q.fill('ยาว'); await a.fill(long); await put.click(); await expect(page.locator('.mk-added')).toContainText('ยาว'); expect((await saved(page)).at(-1).a).toBe(long);
  await page.locator('dialog .btn', { hasText: 'ปิด' }).last().click(); await expect(left(page)).toHaveText('เหลือ 5 ใบ');
  await act(page, 'flip').click(); const q0 = await front(page).textContent(); await act(page, 'no').click(); await expect(left(page)).toHaveText('เหลือ 5 ใบ'); await expect(front(page)).not.toHaveText(q0 || '');
  const seen = []; for (let k = 5; k > 0; k--) { seen.push(await front(page).textContent()); await act(page, 'flip').click(); await act(page, 'yes').click(); if (k > 1) await expect(left(page)).toHaveText(`เหลือ ${k - 1} ใบ`); }
  expect(new Set(seen).size).toBe(5); await expect(front(page)).toHaveText('จำได้ครบแล้ว'); await page.reload(); await expect(front(page)).toHaveText('จำได้ครบแล้ว');
  await act(page, 'again').click(); await expect(left(page)).toHaveText('เหลือ 5 ใบ'); await page.click('#mk-list'); await page.getByRole('button', { name: 'ลบ <b>map()</b>' }).click(); await page.locator('dialog[open] .btn.danger').click(); await expect(page.locator('.mk-cards li')).toHaveCount(4);
  expect(await saved(page)).toHaveLength(4); await page.goto('/codespace.html#js'); await expect(page.locator('#cs-make-flashcards strong')).toHaveText('4'); await expect(page.locator('#cs-make')).toContainText('0/8'); await page.click('#cs-make-flashcards'); await expect(left(page)).toHaveText('เหลือ 4 ใบ'); expect(errors).toEqual([]);
});

test('กดรัวไม่มีอะไรหาย · สลับหน้าต่างแล้วใบที่เปิดอยู่ยังเปิดอยู่ · โค้ดแก้พังระหว่างพิมพ์ยังท่องใบเดิมได้', async ({ page }) => {
  await open(page, work(N, deck(6))); await expect(left(page)).toHaveText('เหลือ 6 ใบ');
  await act(page, 'flip').click(); await expect(page.locator('.mk-card.open')).toBeVisible(); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(300); await expect(page.locator('.mk-card.open')).toBeVisible();
  await page.evaluate(() => { const b = /** @type {any} */ (document.querySelector('[data-act="yes"]')); b.click(); b.click(); }); await expect(left(page)).toHaveText('เหลือ 4 ใบ'); expect((await saved(page)).filter((c) => c.known)).toHaveLength(2);
  await page.evaluate(() => { location.hash = 'flashcards/6'; }); await expect(page.locator('#mk-code')).toBeVisible(); await expect(front(page)).toBeVisible(); await page.fill('#mk-code', 'return cards.filter('); await page.waitForTimeout(600); await act(page, 'flip').click(); await expect(page.locator('.mk-card.open')).toBeVisible();
});

test('ตรวจผ่านหรือพิมพ์แล้วแก้กลับ: รอบท่องไม่เริ่มใหม่ ใบที่เปิดอยู่ไม่ปิดเอง', async ({ page }) => {
  await open(page, work(N, deck(4)), '#flashcards/6'); const code = page.locator('#mk-code'); await expect(left(page)).toHaveText('เหลือ 4 ใบ'); await act(page, 'flip').click(); await expect(page.locator('.mk-card.open')).toBeVisible();
  await page.click('#mk-go'); await expect(page.locator('#mk-go')).toHaveText('เปิดใช้'); await page.waitForTimeout(500); await expect(page.locator('.mk-card.open')).toBeVisible();
  await code.fill(M.solution(5, TH) + '('); await code.fill(M.solution(5, TH)); await page.waitForTimeout(700); await expect(page.locator('.mk-card.open')).toBeVisible();
  await code.fill(M.solution(5, TH).replace('!c.known', 'true')); await expect(page.locator('.mk-card.open')).toHaveCount(0);
});

test('อังกฤษครบ · จอแคบ แนวนอน และคำตอบยาวมาก ปุ่มยังอยู่บนจอ', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ome:lang', 'en'); } catch (e) { /* กรอบ sandbox */ } }); await open(page, work(5)); await page.evaluate(() => /** @type {any} */ (window).OME_LANG.set('en'));
  await expect(page.locator('#mk-say')).toContainText('filter'); expect(await page.locator('#mk').innerText()).not.toMatch(/[ก-๙]/);
  for (const [w, h] of [[360, 640], [844, 390], [1100, 800]]) { await page.setViewportSize({ width: w, height: h }); await expect.poll(async () => { const b = await page.locator('#mk-go').boundingBox(); return b ? b.y + b.height : 1e9; }, { message: w + '' }).toBeLessThanOrEqual(h); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); }
  await page.evaluate(([k, v]) => { localStorage.setItem(k, v); }, [WORKS, JSON.stringify(work(N, [{ q: 'long', a: 'x '.repeat(3000) }]))]); await page.reload(); await expect(front(page)).toHaveText('long');
  for (const [w, h] of [[360, 640], [844, 390]]) { await page.setViewportSize({ width: w, height: h }); if (await act(page, 'flip').count()) await act(page, 'flip').click(); await expect.poll(async () => { const b = await act(page, 'yes').boundingBox(); return b ? b.y + b.height : 1e9; }, { message: w + '' }).toBeLessThanOrEqual(h); }
});
