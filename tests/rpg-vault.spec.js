// @ts-check
// คลังเก็บของประจำเมือง — Phaser จริง: เปิดที่ยุ้งด้วยปุ่มเดียว ย้ายของ เช่า ต่ออายุ โหลดใหม่กลางทาง และนาฬิกาเพี้ยน
const { test, expect } = require('@playwright/test');
const DAY = 86400000, SHOTS = process.env.RPG_VAULT_SHOTS; // โฟลเดอร์เก็บภาพสำหรับดูด้วยตา
/** @typedef {any} Any */

/** @param {import('@playwright/test').Page} page */
async function start(page, lang = 'th') {
  const errors = /** @type {string[]} */ ([]); page.on('pageerror', (e) => errors.push(String(e.stack))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((l) => { localStorage.setItem('ome:lang', l); const real = Date.now, w = /** @type {Any} */ (window); w.__skew = +(sessionStorage.getItem('skew') || 0); Date.now = () => real() + w.__skew; }, lang);
  await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan'); await page.locator('#rpg-start .btn.primary').click(); await ready(page);
  return errors;
}
/** @param {import('@playwright/test').Page} page */
const ready = async (page) => {
  await page.waitForFunction(() => /** @type {Any} */ (window).__updStarted && /** @type {Any} */ (window).__rpgDebug, null, { timeout: 45000 });
  await page.evaluate(() => { const D = /** @type {Any} */ (window).__rpgDebug; D.monsters().forEach((/** @type {Any} */ m) => { m.alive = false; m.respawnAt = 1e15; }); const v = D.vaults()[0]; D.tp(v.x, v.y); });
};
/** @param {import('@playwright/test').Page} page */
const reload = async (page) => { await page.reload(); await page.locator('#rpg-start .btn.primary').click(); await ready(page); };
/** @param {import('@playwright/test').Page} page @param {number} n @param {number} gold */
const fill = (page, n, gold) => page.evaluate(([n, gold]) => {
  const w = /** @type {Any} */ (window), D = w.__rpgDebug, P = w.RpgCore, G = D.gear(), kinds = ['sword', 'dagger', 'staff', 'body_ar', 'ring_ruby'];
  G.inv = Array.from({ length: n }, (_, i) => P.rollAffixes(P.makeItem(kinds[i % 5], 5 + i, ['normal', 'magic', 'rare'][i % 3]), i % 3 ? 2 : 0)); G.inv.forEach((/** @type {Any} */ it, /** @type {number} */ i) => { it.id = 'dup' + (i % 4); it.tag = i; });
  D.chars().gold = gold; w.RpgGame.flush();
}, [n, gold]);
// อ่านจากเซฟที่เขียนแล้วเท่านั้น: ทุกการกดต้องลงเซฟทันที ไม่รอรอบ 30 วินาที
/** @param {import('@playwright/test').Page} page */
const saved = (page) => page.evaluate(() => { const s = JSON.parse(/** @type {string} */ (localStorage.getItem('tanot:rpg:save'))), v = (s.gear.vault || {}).village || { items: [] }; return { bag: s.gear.inv.map((/** @type {Any} */ i) => i.tag), vault: v.items.map((/** @type {Any} */ i) => i.tag), gold: s.char.gold, xp: s.char.xp, extra: v.extra || 0, until: v.until || 0 }; });
/** @param {import('@playwright/test').Page} page @param {number} ms */
const skew = (page, ms) => page.evaluate((x) => { /** @type {Any} */ (window).__skew = x; sessionStorage.setItem('skew', String(x)); }, ms);
/** @param {import('@playwright/test').Page} page @param {string} k */
const K = (page, k) => page.locator(`.vt-win [data-k="${k}"]`);
/** @param {import('@playwright/test').Page} page @param {boolean} touch */
const open = async (page, touch) => {
  if (touch) { const b = page.locator('#t-talk'); await expect(b).toBeVisible({ timeout: 15000 }); await b.tap(); } else { await page.waitForTimeout(300); await page.keyboard.press('KeyF'); }
  await expect(page.locator('.vt-win.open')).toHaveCount(1); if (touch) await page.waitForTimeout(400); // คลิกตามหลังนิ้วยกต้องไม่โดนของ
};
const seq = (/** @type {number} */ a, /** @type {number} */ b) => Array.from({ length: b - a }, (_, i) => a + i);

for (const mode of ['touch', 'desk']) test.describe(mode, () => {
  test.use(mode === 'touch' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 760 } });
  const touch = mode === 'touch';

  test('ฝาก ถอน เต็ม เช่า และปิดกลางทาง: ของกับทองตรงทุกครั้ง · ' + mode, async ({ page }) => {
    test.setTimeout(240000);
    const errors = await start(page);
    expect((await saved(page)).vault).toEqual([]);
    await fill(page, 25, 3000); await open(page, touch);
    await K(page, 'bag:3').click(); expect(await saved(page)).toMatchObject({ bag: seq(0, 25).filter((i) => i !== 3), vault: [3] });
    await expect(page.locator('.vt-win .hw-note')).toContainText('ฝาก');
    // หน้าเว็บตายทันทีหลังกด (ไม่มี pagehide): เซฟมีของครบชิ้นเดียว
    await K(page, 'vault:0').click(); expect(await saved(page)).toMatchObject({ bag: [...seq(0, 25).filter((i) => i !== 3), 3], vault: [] });
    // กดรัวในเฟรมเดียว: คลังรับแค่ 20 ที่เหลืออยู่ในกระเป๋า ไม่หายไม่งอก
    await page.evaluate(() => { for (let i = 0; i < 40; i++) /** @type {HTMLElement} */ (document.querySelector('.vt-win [data-k="bag:0"]')).click(); });
    let s = await saved(page); expect([s.bag.length, s.vault.length]).toEqual([5, 20]); expect([...s.bag, ...s.vault].sort((a, b) => a - b)).toEqual(seq(0, 25));
    await expect(page.locator('.vt-win .hw-note')).toContainText('คลังเต็ม');
    // เช่า: กดรัวไม่หยุดจ่ายครั้งเดียว
    await page.evaluate(async () => { for (let i = 0; i < 30; i++) { /** @type {HTMLElement} */ (document.querySelector('.vt-win [data-k="rent"]')).click(); await new Promise((r) => setTimeout(r, 60)); } });
    s = await saved(page); expect([s.gold, s.extra]).toEqual([2000, 10]);
    await expect(page.locator('.vt-win h2').first()).toContainText('20/30');
    await K(page, 'bag:0').click(); expect((await saved(page)).vault.length).toBe(21);
    const was = await saved(page); await reload(page); expect(await saved(page)).toEqual(was);
    // กระเป๋าเต็ม: ถอนไม่ได้ ของอยู่ที่เดิม
    await page.evaluate(() => { const w = /** @type {Any} */ (window), G = w.__rpgDebug.gear(); while (G.inv.length < w.RpgCore.BAG_SIZE) G.inv.push(w.RpgCore.makeItem('sword', 1, 'normal')); w.RpgGame.flush(); });
    await open(page, touch); await K(page, 'vault:0').click(); await expect(page.locator('.vt-win .hw-note')).toContainText('กระเป๋าเต็ม'); expect((await saved(page)).vault).toEqual(was.vault);
    // โลกหยุดระหว่างเปิด และปิดแล้วเดินต่อได้
    await K(page, 'close').click(); await expect(page.locator('.vt-win.open')).toHaveCount(0); expect(errors).toEqual([]);
  });

  test('หมดสัญญา นาฬิกาถอยหลัง และต่ออายุ: ของครบ ไม่หักทองเอง · ' + mode, async ({ page }) => {
    test.setTimeout(240000);
    const errors = await start(page); await fill(page, 26, 5000);
    await open(page, touch); await K(page, 'rent').dblclick(); await expect.poll(async () => (await saved(page)).extra).toBe(10);
    for (let i = 0; i < 25; i++) await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.vt-win [data-k="bag:0"]')).click());
    const paid = await saved(page); expect([paid.vault.length, paid.gold]).toEqual([25, 4000]);
    await K(page, 'close').click();
    await skew(page, 60 * DAY); await reload(page); await open(page, touch);
    await expect(page.locator('.vt-win h2').first()).toContainText('25/20'); await expect(page.locator('.vt-rent')).toContainText('หมดสัญญา'); expect(await saved(page)).toEqual(paid);
    await K(page, 'bag:0').click(); await expect(page.locator('.vt-win .hw-note')).toContainText('คลังเต็ม'); expect(await saved(page)).toEqual(paid);
    await K(page, 'vault:0').click(); expect(await saved(page)).toMatchObject({ gold: 4000, vault: paid.vault.slice(1), until: paid.until });
    await K(page, 'close').click();
    // เวลาจริงกลับมา / ถอยหลังไปอีก: สัญญาเดิมยังอยู่ ไม่ยาวกว่าที่จ่าย
    for (const d of [0, -30]) { await skew(page, d * DAY); await reload(page); await open(page, touch); await expect(page.locator('.vt-win h2').first()).toContainText('24/30'); await expect(page.locator('.vt-rent')).toContainText('เหลือ 7 วัน'); await K(page, 'close').click(); }
    await skew(page, 3 * DAY); await open(page, touch); await K(page, 'renew').dblclick(); await expect.poll(async () => (await saved(page)).gold).toBe(3000);
    expect((await saved(page)).until).toBe(paid.until + 7 * DAY); await expect(K(page, 'renew')).toHaveAttribute('aria-disabled', 'true');
    expect(errors).toEqual([]);
  });
});

// เครื่องช้า: เธรดหลักค้างครั้งละ 400 ms ตลอดการกดรัว นิ้วอยู่จุดเดิมแม้ปุ่มใต้นิ้วเปลี่ยน · เคยจ่ายสองครั้งเพราะตัวกันนับเวลาที่เครื่องค้างเป็นเวลาหยุดกด
for (const [name, extra, days, k, at, cost, after, next] of /** @type {[string, number, number, string, number, number, number, number][]} */ ([
  ['เช่าครั้งแรก นิ้วอยู่ฝั่งปุ่มต่ออายุ', 0, 0, 'rent', 0.2, 1000, 10, 2000], ['เช่าครั้งแรก นิ้วอยู่ฝั่งปุ่มเพิ่มช่อง', 0, 0, 'rent', 0.8, 1000, 10, 2000],
  ['เพิ่มช่อง', 10, 7, 'rent', 0.5, 2000, 20, 3000], ['ต่ออายุ', 10, 2, 'renew', 0.5, 1000, 10, 2572], ['เช่าขนาดเดิมหลังหมดสัญญา', 20, -1, 'renew', 0.5, 3000, 20, 3000]])) test('เครื่องช้า กดรัวจ่ายครั้งเดียว · ' + name, async ({ page }) => {
  test.setTimeout(180000); await page.setViewportSize({ width: 844, height: 390 });
  const errors = await start(page); await fill(page, 3, 20000);
  await page.evaluate(([extra, days]) => { const w = /** @type {Any} */ (window), t = Date.now(); if (extra) w.__rpgDebug.gear().vault = { village: { items: [], extra, until: t + days * 864e5, at: t } }; w.__rpgDebug.vault('village'); }, [extra, days]);
  await page.evaluate(async ([k, at]) => {
    const r = /** @type {Any} */ (document.querySelector(`.vt-win [data-k="${k}"]`)).getBoundingClientRect(), x = r.left + r.width * Number(at), y = r.top + r.height / 2;
    const hog = setInterval(() => { const t = performance.now(); while (performance.now() - t < 400); }, 0);
    for (let i = 0; i < 16; i++) { /** @type {Any} */ (document.elementFromPoint(x, y)).click(); await new Promise((f) => setTimeout(f, 60)); }
    clearInterval(hog);
  }, [k, at]);
  let s = await saved(page); expect([s.gold, s.extra]).toEqual([20000 - cost, after]);
  // หยุดกดแล้วตั้งใจจ่ายอีกครั้งได้ และยังต้องกดยืนยันสองครั้ง
  await K(page, 'rent').click(); expect((await saved(page)).gold).toBe(20000 - cost);
  // เครื่องช้ามาก สองคลิกแยกกันห่างเกินเวลายืนยัน (4.5 วิ) คลิกที่สองจะแค่เริ่มยืนยันใหม่ จึงกดคู่: ยืนยันค้างอยู่ = คลิกแรกจ่าย คลิกหลังโดนพักปุ่ม · หมดเวลาแล้ว = คลิกหลังจ่าย
  await K(page, 'rent').dblclick();
  await expect.poll(async () => (await saved(page)).extra).toBe(after + 10);
  const paid = 20000 - cost - (await saved(page)).gold; expect(next - paid).toBeGreaterThanOrEqual(0); expect(next - paid).toBeLessThanOrEqual(1); // จ่ายครั้งเดียว · ราคาคิดตามเวลาที่เหลือ เครื่องช้าเกิน 2 นาทีถูกลงได้ 1 ทอง
  expect(errors).toEqual([]);
});

test('จอคอม: ใช้คีย์บอร์ดล้วน · Esc ปิด', async ({ page }) => {
  test.setTimeout(180000); await page.setViewportSize({ width: 1100, height: 760 });
  const errors = await start(page); await fill(page, 6, 0); await open(page, false);
  await page.keyboard.press('ArrowDown'); await expect(K(page, 'vault:0')).toBeFocused();
  await page.keyboard.press('ArrowRight'); await expect(K(page, 'vault:1')).toBeFocused();
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await expect(page.locator('.vt-win [data-k^="bag:"]:focus')).toHaveCount(1); // สุดแถว = ข้ามไปกระเป๋า
  await K(page, 'bag:2').focus(); await page.keyboard.press('Enter'); expect((await saved(page)).vault).toEqual([2]); await expect(K(page, 'bag:2')).toBeFocused();
  await K(page, 'rent').focus(); await page.keyboard.press('Enter'); await expect(page.locator('.vt-win .hw-note')).toContainText('ทองไม่พอ'); expect((await saved(page)).gold).toBe(0);
  await page.keyboard.press('Escape'); await expect(page.locator('.vt-win.open')).toHaveCount(0); expect(errors).toEqual([]);
});

test('จุดเปิดคลังเดินถึงได้ ไม่ทับจุดกดอื่นในหมู่บ้าน', async ({ page }) => {
  test.setTimeout(120000); await start(page);
  const r = await page.evaluate(() => { const D = /** @type {Any} */ (window).__rpgDebug, v = D.vaults()[0]; return { solid: D.solid(v.x, v.y), near: D.worldSpots().filter((/** @type {Any} */ s) => !(s.x === v.x && s.y === v.y) && Math.hypot(s.x - v.x, s.y - v.y) < s.r + v.r).length }; });
  expect(r).toEqual({ solid: false, near: 0 });
});

for (const lang of ['th', 'en']) for (const [w, h] of [[844, 390], [667, 375], [1100, 760]]) test(`หน้าต่างพอดีจอ ${w}×${h} ${lang}`, async ({ browser }) => {
  test.setTimeout(180000);
  const touch = w < 1000, ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }), page = await ctx.newPage();
  const errors = await start(page, lang), shot = async (/** @type {string} */ n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}-${w}x${h}-${lang}.png` }); };
  const fits = async () => {
    expect(await page.locator('.vt-win').evaluate((e) => Math.max(...[e, ...e.querySelectorAll('.rk-body, .rk-scroll, .hw-btn')].map((x) => x.scrollWidth - x.clientWidth)))).toBeLessThanOrEqual(1);
    if (touch) expect(await page.locator('.vt-win button:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }).filter((x) => x < 44))).toEqual([]);
    // ปุ่มเช่าเห็นครบโดยไม่ต้องเลื่อน
    expect(await page.locator('.vt-rent').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    const text = await page.locator('.vt-win').evaluate((e) => /** @type {HTMLElement} */ (e).innerText + [...e.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')).join(' ')); if (lang === 'en') expect(text).not.toMatch(/[฀-๿]/);
  };
  await fill(page, 32, 25000); await page.waitForTimeout(1200); await shot('near'); await open(page, touch); await fits(); await shot('new');
  await K(page, 'rent').dblclick(); for (let i = 0; i < 24; i++) await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.vt-win [data-k="bag:0"]')).click());
  await page.waitForTimeout(4600); await fits(); await shot('active'); await K(page, 'rent').click(); await fits(); await shot('ask');
  await K(page, 'close').click(); await skew(page, 30 * DAY); await open(page, touch); await fits(); await shot('ended');
  expect(errors).toEqual([]); await ctx.close();
});
