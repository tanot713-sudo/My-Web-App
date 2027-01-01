// @ts-check
// กดรัวหรือกดค้างบนปุ่มที่ขายของ/จ่ายทอง ต้องเกิดผลครั้งเดียวต่อการกดหนึ่งชุด ทั้งเครื่องปกติและเครื่องที่เธรดหลักค้างครั้งละ 400 ms · คลังเก็บของอยู่ใน rpg-vault.spec.js
const { test, expect } = require('@playwright/test');
test.describe.configure({ timeout: 120000 }); // เครื่อง CI วาดเกมไม่ถึง 2 fps
/** @typedef {any} Any */
/** @param {import('@playwright/test').Page} page */
async function start(page) {
  const errors = /** @type {string[]} */ ([]); page.on('pageerror', (e) => errors.push(String(e.stack))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan'); await page.locator('#rpg-start .btn.primary').click();
  await page.waitForFunction(() => /** @type {Any} */ (window).__updStarted && /** @type {Any} */ (window).__rpgDebug, null, { timeout: 45000 });
  await page.evaluate(() => {
    const w = /** @type {Any} */ (window), D = w.__rpgDebug, P = w.RpgCore, G = D.gear(), c = D.chars(); D.monsters().forEach((/** @type {Any} */ m) => { m.alive = false; m.respawnAt = 1e15; });
    c.level = 40; c.gold = 100000; D.maps.state().best = 8;
    G.inv = ['normal', 'normal', 'magic', 'magic', 'rare', 'rare', 'rare'].map((r) => P.makeItem('sword', 20, r)); G.inv.push(P.makeUnique(P.UNIQUES[0], 20), Object.assign(P.makeItem('staff', 20, 'normal'), { keep: true })); G.eq.weapon = P.makeItem('staff', 20, 'normal');
    G.school = { pick: P.SCHOOLS[c.classId][0].id, nodes: [1, 2], open: true, trial: null };
  });
  await page.waitForFunction(() => (/** @type {Any} */ (window).__rpgDebug.chars().titles || []).includes('dry_flask')); // ของขวัญฉายาตอนสำนักเปิด +200 ทอง ต้องเข้าก่อนเริ่มวัด
  return errors;
}
const state = (/** @type {import('@playwright/test').Page} */ page) => page.evaluate(() => {
  const D = /** @type {Any} */ (window).__rpgDebug, P = /** @type {Any} */ (window).RpgCore, G = D.gear(), n = (/** @type {string} */ r) => G.inv.filter((/** @type {Any} */ i) => i.rarity === r).length;
  return { inv: ['normal', 'magic', 'rare', 'unique'].map(n), worth: ['normal', 'magic'].map((r) => P.bulkList(G.inv, r).reduce((/** @type {number} */ s, /** @type {Any} */ i) => s + P.sellPrice(i), 0)), worn: !!G.eq.weapon, gold: D.chars().gold, level: D.chars().level, pick: G.school.pick, nodes: G.school.nodes.length };
});
const K = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ k) => page.locator(`.hw.open [data-k="${k}"]`);
/** กด 16 ครั้งที่จุดเดิม (ปุ่มใต้นิ้วเปลี่ยนได้) หรือกดปุ่ม Enter ค้าง @param {import('@playwright/test').Page} page @param {string} k @param {string} how */
async function mash(page, k, how) {
  await expect(K(page, k)).toBeVisible();
  if (how === 'กดค้าง') { await K(page, k).focus(); for (let i = 0; i < 30; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(35); } return page.keyboard.up('Enter'); }
  await K(page, k).scrollIntoViewIfNeeded();
  await page.evaluate(async ([k, slow]) => {
    const r = /** @type {Any} */ (document.querySelector(`.hw.open [data-k="${k}"]`)).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hog = slow ? setInterval(() => { const t = performance.now(); while (performance.now() - t < 400); }, 0) : 0;
    for (let i = 0; i < 16; i++) { /** @type {Any} */ (document.elementFromPoint(x, y)).click(); await new Promise((f) => setTimeout(f, 60)); }
    clearInterval(hog);
  }, /** @type {[string, boolean]} */ ([k, how === 'เครื่องช้า']));
}
const open = (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ sel) => page.evaluate((q) => /** @type {Any} */ (document.querySelector(q)).click(), sel);

for (const how of ['ปกติ', 'เครื่องช้า', 'กดค้าง']) test.describe(how, () => {
  test.setTimeout(150000);
  test('ขายยกชุด: ชุดละระดับเดียว ระดับถัดไปต้องหยุดแล้วยืนยันใหม่ · ' + how, async ({ page }) => {
    const errors = await start(page), was = await state(page); await open(page, '.rpg-open'); await mash(page, 'bulk:normal', how);
    let gold = was.gold + was.worth[0]; expect(await state(page)).toMatchObject({ inv: [1, 2, 3, 1], gold, worn: true });
    await expect(K(page, 'bulk:magic')).toBeEnabled();
    // กดสองครั้งในหน้าเดียวกัน: คำยืนยันหมดอายุใน 4.5 วิ เครื่อง CI ที่ช้ากดผ่าน Playwright ไม่ทัน · ครั้งแรกต้องยังไม่ขาย
    const asked = await K(page, 'bulk:magic').evaluate((b) => { const D = /** @type {Any} */ (window).__rpgDebug, el = /** @type {Any} */ (b); el.click(); const r = [D.gear().inv.length, D.chars().gold]; el.click(); return r; }); expect(asked).toEqual([1 + 2 + 3 + 1, gold]);
    gold += was.worth[1]; await expect.poll(() => state(page)).toMatchObject({ inv: [1, 0, 3, 1], gold, worn: true }); expect(errors).toEqual([]);
  });
  test('ขายทีละชิ้น: หนึ่งชิ้นต่อการเลือก · ' + how, async ({ page }) => {
    const errors = await start(page); await open(page, '.rpg-open'); await K(page, 'bag:4').click(); await mash(page, 'sell', how);
    expect((await state(page)).inv).toEqual([2 + 1, 2, 2, 1]); expect(errors).toEqual([]);
  });
  test('เปลี่ยนสำนัก: จ่ายครั้งเดียว ไม่เลือกสำนักใหม่ให้เอง · ' + how, async ({ page }) => {
    const errors = await start(page), was = await state(page); await open(page, '.as-open'); await mash(page, 'switch', how);
    expect(await state(page)).toMatchObject({ gold: was.gold - 200 - 50 * was.level, pick: null, nodes: 0 });
    await K(page, 'school:' + was.pick).click(); await expect.poll(async () => (await state(page)).pick).toBe(was.pick); expect(errors).toEqual([]);
  });
  test('คืนโนดสำนัก: จ่ายครั้งเดียว · ' + how, async ({ page }) => {
    const errors = await start(page), was = await state(page); await open(page, '.as-open'); await K(page, 'node:2').click(); await mash(page, 'refund', how);
    expect((await state(page)).gold).toBe(was.gold - 10 - 5 * was.level); expect(errors).toEqual([]);
  });
});
