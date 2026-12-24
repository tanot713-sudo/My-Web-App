// codespace-make.spec.js — สร้างตัวนับวันสอบทีละขั้น: เฉลยผ่าน · จุดพลาดได้เหตุผลตรง · โค้ดผู้เรียนออกนอกกรอบไม่ได้ · ใช้งานจริงแล้วข้อมูลอยู่ครบ
const { test, expect } = require('@playwright/test');
const M = require('../codespace-make-core.js');
const { prepare } = require('./helpers');
const WORKS = 'tanot:codespace:works', N = M.STEPS.length, DAY = 864e5;
const day = (n) => new Date(Date.now() + 7 * 36e5 + n * DAY).toISOString().slice(0, 10); // วันของกรุงเทพฯ เหมือนเบราว์เซอร์ (timezoneId) · ห้ามตั้ง process.env.TZ: รั่วไปทุก spec
const ctx = (lang = 'th') => ({ name: 'สอบปลายภาค', date: day(60), lang });
const answers = (n, c = ctx()) => Array.from({ length: n }, (_, i) => M.solution(i, c));
const work = (n, store) => ({ examdays: { step: n, code: answers(n), name: 'สอบปลายภาค', date: day(60), at: 1 }, ...(store ? { 'examdays:data': { store, at: 1 } } : {}) });
async function open(page, hash = '#examdays', works, theme) {
  const errors = await prepare(page, theme ? { theme } : {});
  await page.addInitScript(([k, v]) => { if (window.origin !== 'null' && !sessionStorage.seeded) { sessionStorage.seeded = 1; if (v) localStorage.setItem(k, JSON.stringify(v)); } }, [WORKS, works || null]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/codespace-make.html' + hash);
  return errors;
}
const check = (page, codes, i, c = ctx()) => page.evaluate(([a, b, x]) => /** @type {any} */ (window).CodeSpaceMake.check(a, b, x, Date.now()), [codes, i, c]);
const once = (page, code, cfg = {}) => page.evaluate(([a, b]) => /** @type {any} */ (window).CodeSpaceMake.once(a, b), [code, cfg]);
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), WORKS);
const tool = (page) => page.locator('.mk-tool');

test('ทุกขั้น: เฉลยผ่านทั้งไทยและอังกฤษ · โค้ดตั้งต้นไม่ผ่านเอง', async ({ page }) => {
  const errors = await open(page);
  for (const lang of ['th', 'en']) for (let i = 0; i < N; i++) {
    const c = ctx(lang), a = answers(i + 1, c); expect(await check(page, a, i, c), lang + (i + 1)).toBeNull();
    a[i] = M.starter(i, c); expect(await check(page, a, i, c), 'ตั้งต้น ' + (i + 1)).not.toBeNull();
  }
  expect(errors).toEqual([]);
});

test('จุดที่พลาดบ่อยได้เหตุผลตรงจุด', async ({ page }) => {
  await open(page);
  const s = (i) => M.solution(i, ctx()), y = String(+day(60).slice(0, 4) + 543) + day(60).slice(4);
  for (const [i, code, why] of [
    [0, 'title.textContent = "  ";', 'title'], [0, 'titel.textContent = "x";', 'error'],
    [1, `const exam = new Date("${y}T00:00");`, 'year'], [1, 'const exam = new Date("2027-2-31T00:00");', 'date'], [1, `const exam = new Date("${day(-3)}T00:00");`, 'future'], [1, `const exam = new Date("${day(60)}T07:00");`, 'midnight'],
    [2, s(2).replace('exam - now', 'now - exam'), 'swap'], [2, s(2).replace('count.textContent = gap;', ''), 'count'], [2, s(2).replace('exam - now', '5'), 'gap'],
    [3, s(3).replace('ceil', 'floor'), 'floor'], [3, s(3).replace(/Math.ceil\((.*?)\)/, '$1'), 'round'], [3, s(3).replace(/Math.ceil\((.*?)\)/, '60'), 'days'],
    [4, s(4).split(' else')[0], 'past'], [4, s(4).replace('"วันนี้"', '"0"'), 'today'], [4, s(4).replace('days === 0', 'days > 0'), 'today'],
    [5, s(5).replace('"exam"', '"examm"'), 'save'], [5, s(5).replace(', picker.value', ', "2020-01-01"'), 'saveWrong'], [5, s(5).replace('location.reload();', ''), 'reload'],
    [6, s(6).replace('name:', 'nam:'), 'pushWrong'], [6, M.starter(6, ctx()), 'push'],
    [7, s(7).replace(/a\.date(.*)b\.date/, 'b.date$1a.date'), 'reverse'], [7, 'exams.length;', 'order'], [7, 'while (true) {}', 'loop'],
  ]) { const a = answers(i + 1); a[i] = code; expect((await check(page, a, i))?.why, code).toBe(why); }
  const a = answers(3); a[2] = 'const now = new Date();\nconst gap = exam - noww;\ncount.textContent = gap;'; expect(await check(page, a, 2)).toMatchObject({ why: 'error', line: 2 });
});

test('โค้ดผู้เรียนออกนอกกรอบไม่ได้: ข้อมูลของเว็บ เน็ต และหน้าเว็บ', async ({ page }) => {
  await open(page, '#examdays', work(2)); await page.evaluate(() => localStorage.setItem('tanot:secret', 'ความลับ'));
  const hits = []; page.on('request', (r) => { if (/leak/.test(r.url())) hits.push(r.url()); });
  const url = page.url().replace(/codespace.*/, '');
  const r = await once(page, 'title.textContent = String(localStorage.getItem("tanot:secret"));\nunit.textContent = typeof document + typeof parent + self.origin;');
  expect(r.state).toMatchObject({ title: 'null', unit: 'undefinedundefinednull' });
  for (const code of [`fetch("${url}leak1").catch(function(){})`, `try { importScripts("${url}leak2") } catch (e) {}`, `try { new WebSocket("ws://localhost:1/leak3") } catch (e) {}`, `new Worker("${url}leak4")`, 'try { indexedDB.open("tanot").onerror = function () {} } catch (e) { title.textContent = "blocked"; }']) await once(page, code);
  await page.waitForTimeout(300); expect(hits).toEqual([]);
  expect((await once(page, 'indexedDB.open("x");')).error).toBeTruthy();
  expect(await page.locator('iframe.mk-frame').getAttribute('sandbox')).toBe('allow-scripts');
  await once(page, 'localStorage.setItem("tanot:secret", "x"); title.textContent = "<img src=x onerror=alert(1)>"'); expect(await page.evaluate(() => localStorage.getItem('tanot:secret'))).toBe('ความลับ');
  expect((await once(page, 'localStorage.setItem("a", "x".repeat(99999))')).store).toBeNull();
});

test('เรียนครบทุกขั้นบน iPhone แล้วใช้จริง: เพิ่ม ลบ โหลดใหม่ยังอยู่ และขึ้นผลงานของฉันที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); await page.setViewportSize({ width: 390, height: 844 });
  const errors = await open(page), go = page.locator('#mk-go'), code = page.locator('#mk-code');
  await expect(page.locator('.mk-sheet')).toHaveClass(/idle/); await page.keyboard.press('Tab');
  for (let i = 0; i < N; i++) {
    await expect(code).toHaveValue(M.starter(i, ctx())); await code.fill(M.solution(i, ctx())); await go.click();
    await expect(go, 'ขั้น ' + (i + 1)).toHaveText(i === N - 1 ? 'เปิดใช้' : 'ขั้นต่อไป');
    if (i === 5) { await page.fill('#mk-date', day(7)); await expect(tool(page).locator('.n')).toHaveText('7'); }
    if (i === 6) { await page.click('#mk-add'); await page.fill('[name=subject]', 'ภาษาอังกฤษ'); await page.fill('[name=date]', day(3)); await page.click('dialog [type=submit]'); await expect(page.locator('.mk-rows li')).toContainText('ภาษาอังกฤษ'); }
    await go.click();
  }
  await expect(page.locator('.mk-sheet')).toHaveCount(0); await expect(tool(page).locator('h1')).toHaveText('ภาษาอังกฤษ'); await expect(tool(page).locator('.n')).toHaveText('3');
  await expect(page.locator('.mk-rows li')).toHaveText(['สอบปลายภาค7วัน']); // วันที่เลือกในขั้น 6 ตามมาเป็นวิชาแรก
  await page.click('#mk-add'); await page.click('dialog [type=submit]'); await expect(page.locator('.form-msg')).toHaveText('ใส่ชื่อวิชาและวันสอบ');
  await page.fill('[name=subject]', '<b>อาญา</b>'); await page.fill('[name=date]', day(0)); await page.click('dialog [type=submit]');
  await expect(tool(page).locator('h1')).toHaveText('<b>อาญา</b>'); await expect(tool(page).locator('.n')).toHaveText('วันนี้'); await expect(page.locator('.mk-rows li')).toHaveCount(2);
  await page.reload(); await expect(page.locator('.mk-rows li')).toHaveCount(2);
  await page.getByRole('button', { name: 'ลบ <b>อาญา</b>' }).click(); await page.locator('dialog[open] .btn.danger').click(); await expect(tool(page).locator('h1')).toHaveText('ภาษาอังกฤษ');
  await page.goto('/codespace.html#js'); await expect(page.locator('#cs-make')).toContainText('ภาษาอังกฤษ'); await expect(page.locator('#cs-make strong')).toHaveText('3');
  await page.click('#cs-make'); await expect(tool(page).locator('.n')).toHaveText('3'); expect(errors).toEqual([]);
});

test('พลาด → เหตุผลและคำใบ้ · เฉลยไม่ได้ XP · ร่างอยู่ต่อหลังโหลดใหม่ · ดูวันสอบล่วงหน้าได้', async ({ page }) => {
  await open(page, '#examdays', work(4)); const say = page.locator('#mk-say'), hint = page.locator('#mk-hint');
  await page.click('#mk-go'); await expect(say).toContainText('วันนี้'); await expect(page.locator('#mk-talk')).toHaveClass(/bad/);
  await hint.click(); await hint.click(); await expect(page.locator('#mk-hints li')).toHaveCount(2); await expect(hint).toHaveText('ดูเฉลย'); await hint.click();
  await page.getByRole('button', { name: 'หลังสอบ', exact: true }).click(); await expect(tool(page).locator('.n')).toHaveText('สอบแล้ว'); await page.getByRole('button', { name: 'วันสอบ', exact: true }).click(); await expect(tool(page).locator('.n')).toHaveText('วันนี้');
  await page.click('#mk-go'); await expect(page.locator('#mk-go')).toHaveText('ขั้นต่อไป'); expect(await page.evaluate(() => JSON.stringify(localStorage).includes('tanot:learn:xp'))).toBe(false);
  await page.click('#mk-go'); await page.fill('#mk-code', '// ค้างไว้'); await page.reload(); await expect(page.locator('#mk-code')).toHaveValue('// ค้างไว้'); await page.click('#mk-reset'); await expect(page.locator('#mk-code')).toHaveValue(M.starter(5, ctx()));
  await page.goto('/codespace.html#js'); await expect(page.locator('#cs-make')).toContainText('5/8');
});

test('โค้ดทั้งหมด: แก้ขั้นเดิมได้ · แก้แล้วขั้นหลังพัง = ไม่บันทึก', async ({ page }) => {
  await open(page, '#examdays', work(N, { exams: JSON.stringify([{ name: 'แพ่ง', date: day(9) }]) })); await expect(tool(page).locator('.n')).toHaveText('9');
  await page.click('#mk-all'); await expect(page.locator('.mk-code h3')).toHaveCount(5); await page.getByRole('button', { name: 'แก้ นับเป็นวัน' }).click();
  await page.fill('#mk-code', M.solution(3, ctx()).replace(/DAY/g, 'D')); await page.click('#mk-go'); await expect(page.locator('#mk-say')).toContainText('ขั้น 8'); expect((await saved(page)).examdays.code[3]).toBe(M.solution(3, ctx()));
  await page.fill('#mk-code', M.solution(3, ctx()).replace('"วัน"', '"วันสุดท้าย"')); await page.click('#mk-go'); await expect(page.locator('#mk-go')).toHaveText('เปิดใช้'); await page.click('#mk-go'); await expect(tool(page)).toContainText('วันสุดท้าย');
});

test('อังกฤษครบ · ไม่ล้นจอที่ 360 และแนวนอน', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ome:lang', 'en'); } catch (e) { /* กรอบ sandbox */ } });
  await open(page, '#examdays', work(3)); await page.evaluate(() => /** @type {any} */ (window).OME_LANG.set('en')); await expect(page.locator('#mk-say')).toContainText('milliseconds');
  expect(await page.locator('.mk-sheet').innerText()).not.toMatch(/[ก-๙]/);
  for (const [w, h] of [[360, 640], [844, 390], [1100, 800]]) { await page.setViewportSize({ width: w, height: h }); await expect.poll(async () => { const b = await page.locator('#mk-go').boundingBox(); return b ? b.y + b.height : 1e9; }, { message: w + '' }).toBeLessThanOrEqual(h); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); }
});

test('กดเพิ่มวิชาติดกันระหว่างที่โค้ดกำลังรันใหม่: ไม่มีวิชาไหนหาย', async ({ page }) => {
  await open(page, '#examdays', work(N)); await expect(page.locator('#mk-add')).toBeVisible();
  for (const [i, n] of ['ก', 'ข', 'ค'].entries()) { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.click('#mk-add'); await page.fill('[name=subject]', n); await page.fill('[name=date]', day(i + 2)); await page.click('dialog [type=submit]'); }
  await expect(page.locator('.mk-rows li')).toHaveCount(3); await expect(tool(page).locator('h1')).toHaveText('ก'); expect(JSON.parse((await saved(page))['examdays:data'].store.exams)).toHaveLength(4);
});

test('จบขั้นสุดท้ายจากหน้าที่เปิดด้วยลิงก์ของหน้าฐาน: กดเปิดใช้แล้วเข้าหน้าใช้งาน · ปุ่มขั้นต่อไปเปลี่ยนขั้นทันที', async ({ page }) => {
  await open(page, '#examdays', work(N - 2)); const go = page.locator('#mk-go'), code = page.locator('#mk-code');
  await code.fill(M.solution(N - 2, ctx())); await go.click(); await expect(go).toHaveText('ขั้นต่อไป');
  expect(await page.evaluate(() => { document.getElementById('mk-go').click(); return /** @type {any} */ (document.getElementById('mk-code')).value; })).toBe(M.starter(N - 1, ctx()));
  await page.goto('about:blank'); await page.goto('/codespace-make.html#examdays'); await code.fill(M.solution(N - 1, ctx())); await go.click(); await expect(go).toHaveText('เปิดใช้'); await go.click();
  await expect(page.locator('#mk-add')).toBeVisible(); await page.goBack(); await expect(page.locator('#mk-add')).toBeVisible();
});
