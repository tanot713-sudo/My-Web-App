// @ts-check
// ขายรวดตามระดับ + ล็อกกันขายในหน้าต่างกระเป๋า — Phaser จริง ทั้งจอสัมผัสและจอคอม
const { test, expect } = require('@playwright/test');
for (const mode of ['touch', 'desk']) test.describe(mode === 'touch' ? 'จอสัมผัส 844×390' : 'จอคอม 1100×760', () => {
  test.use(mode === 'touch' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 760 } });
  test('ขายรวดตามระดับ: กดสองครั้ง ทองครบ ยันต์กลับกระเป๋า · ชิ้นที่ล็อกขายไม่ได้และรอดการโหลดใหม่ · ' + mode, async ({ page }) => {
    test.setTimeout(180000);
    const errors = /** @type {string[]} */ ([]); page.on('pageerror', (e) => errors.push(String(e.stack))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
    await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
    const ready = () => page.waitForFunction(() => /** @type {any} */ (window).__updStarted && /** @type {any} */ (window).__rpgDebug, null, { timeout: 45000 });
    await ready();
    const ev = (/** @type {any} */ f, /** @type {any} */ a) => page.evaluate(f, a), K = (/** @type {string} */ k) => page.locator(`.rpg-win [data-k="${k}"]`);
    const open = async () => { if (mode === 'touch') { await page.locator('#t-menu').tap(); await page.locator('#t-sheet [data-k="bag"]').tap(); } else await page.keyboard.press('KeyI'); await expect(page.locator('.rpg-win.open')).toHaveCount(1); };
    const want = await ev(() => {
      const w = /** @type {any} */ (window), D = w.__rpgDebug, P = w.RpgCore, G = D.gear(); D.monsters().forEach((/** @type {any} */ m) => { m.alive = false; m.respawnAt = 1e15; });
      let s = 7; P.setRng(() => { s = (s * 16807) % 2147483647; return s / 2147483647; });
      const magic = (/** @type {string} */ b) => P.rollAffixes(P.makeItem(b, 8, 'magic'), 2);
      G.inv.length = 0; G.inv.push(P.makeItem('sword', 8, 'normal'), magic('dagger'), P.makeItem('staff', 8, 'normal'), magic('body_ar'), P.makeUnique(P.UNIQUES[0], 20), P.rollAffixes(P.makeItem('ring_ruby', 8, 'rare'), 4));
      G.inv[2].upg = 1; G.inv[3].yant = 'ye_fire:0'; G.yants = {}; D.chars().gold = 100;
      return { magic: P.sellPrice(G.inv[1]) + P.sellPrice(G.inv[3]), ids: G.inv.map((/** @type {any} */ i) => i.id) };
    });
    const state = () => ev(() => { const D = /** @type {any} */ (window).__rpgDebug, G = D.gear(); return { ids: G.inv.map((/** @type {any} */ i) => i.id), gold: D.chars().gold, yants: G.yants }; });
    await open();
    await expect(K('bulk:normal')).toContainText('1'); await expect(K('bulk:magic')).toContainText('2'); await expect(K('bulk:unique')).toHaveCount(0);
    // กดครั้งเดียวยังไม่ขาย
    const label = String(await K('bulk:magic').textContent());
    await K('bulk:magic').click(); expect((await state()).ids).toEqual(want.ids);
    await expect(K('bulk:magic')).toHaveText(label, { timeout: 15000 }); // คำยืนยันหมดอายุเองใน 4.5 วินาที
    await K('bulk:magic').dblclick(); // กดสองครั้งติดกัน: คลิกแยกบนเครื่องช้าห่างกันเกิน 4.5 วินาทีได้
    expect(await state()).toEqual({ ids: [0, 2, 4, 5].map((i) => want.ids[i]), gold: 100 + want.magic, yants: { 'ye_fire:0': 1 } });
    await expect(K('bulk:magic')).toHaveCount(0);
    // ล็อก: ขายเดี่ยวไม่ได้ ไม่นับในปุ่มขายรวด มีเครื่องหมายบนช่อง
    await K('bag:0').click(); await K('keep').click();
    await expect(K('bulk:normal')).toHaveCount(0); await expect(K('bag:0')).toContainText('⭐');
    await K('sell').click({ force: true }); expect((await state()).ids.length).toBe(4); await expect(page.locator('.rpg-win .hw-note')).toContainText('⚠️');
    // สวมแล้วถอด และโหลดใหม่ ยังล็อกอยู่
    await K('equip').click(); await expect(K('eq:weapon')).toContainText('⭐'); await K('unequip').click();
    await K('close').click(); await ev(() => /** @type {any} */ (window).RpgGame.flush());
    const kept = () => ev((/** @type {string} */ id) => { const g = /** @type {any} */ (window).__rpgDebug.gear(); return !!g.inv.concat(Object.values(g.eq)).find((/** @type {any} */ i) => i.id === id).keep; }, want.ids[0]);
    expect(await kept()).toBe(true);
    const saved = await ev(() => JSON.parse(/** @type {string} */ (localStorage.getItem('tanot:rpg:save'))).gear.inv.filter((/** @type {any} */ i) => i.keep).length); expect(saved).toBe(1);
    // เลิกล็อก = ขายได้
    await open(); const at = (await state()).ids.indexOf(want.ids[0]); await K('bag:' + at).click(); await K('keep').click(); await expect(K('bulk:normal')).toHaveCount(1);
    await K('sell').click(); expect((await state()).ids).not.toContain(want.ids[0]);
    // ปุ่มไม่ล้นจอและใหญ่พอ
    const box = await page.locator('.rpg-win').evaluate((e) => [e, ...e.querySelectorAll('.rk-body, .rk-scroll')].map((x) => x.scrollWidth - x.clientWidth)); expect(Math.max(...box)).toBeLessThanOrEqual(1);
    if (mode === 'touch') { const small = await page.locator('.rpg-win button:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }).filter((x) => x < 44)); expect(small).toEqual([]); }
    expect(errors).toEqual([]);
  });
});
