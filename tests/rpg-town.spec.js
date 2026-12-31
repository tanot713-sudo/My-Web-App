// @ts-check
// สิ่งปลูกสร้างขยับได้: ควัน น้ำ ผ้า ไฟกลางคืน · หยุดพร้อมโลก ไม่ขยับนอกจอ และเคารพการลดการเคลื่อนไหว — Phaser จริง เดินเฟรมเอง
const { test, expect } = require('@playwright/test');
const path = require('path');

test('ควัน น้ำ ผ้า ขยับเมื่ออยู่ในจอ หยุดเมื่อเปิดหน้าต่างหรืออยู่นอกจอ', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, sites = D.town.sites, of = (/** @type {string} */ n) => sites.filter((/** @type {any} */ s) => s.name === n);
    const pose = (/** @type {any} */ s) => JSON.stringify([...s.puffs, ...s.rings].map((o) => [o.x, o.y, o.alpha]).concat([[s.img.frame.name]]));
    // เฟรมละ 20 ms: ช้ากว่านี้เกมเข้าโหมดเครื่องช้าแล้วตัดควันกับน้ำ
    const go = (/** @type {number} */ x, /** @type {number} */ y) => { D.tp(x, y); T.run(400, 20); T.scene.cameras.main.preRender(); T.run(400, 20); }; // เดินเฟรมเองไม่วาดภาพ กรอบกล้องจึงต้องสั่งคำนวณ
    const moves = (/** @type {any} */ s) => { const a = pose(s); T.run(800, 20); return pose(s) !== a; };
    const out = /** @type {any} */ ({ names: [...new Set(sites.map((/** @type {any} */ s) => s.name))].sort(), walls: D.walls().length });
    go(4.4, 28); out.kiln = moves(of('kiln')[0]); out.rack = moves(of('drying_rack')[0]); out.farHidden = !of('pond')[0].body.visible && !moves(of('pond')[0]);
    D.panels.quest(); T.run(100, 20); out.stopped = !moves(of('kiln')[0]) && !moves(of('drying_rack')[0]); D.panels.close(); T.run(100, 20); out.again = moves(of('kiln')[0]);
    go(7.4, 21); out.smith = moves(of('blacksmith')[0]); out.well = moves(of('well')[0]);
    out.wallsAfter = D.walls().length;
    return out;
  });
  expect(r.names).toEqual(['barracks', 'blacksmith', 'drying_rack', 'home1', 'home5', 'house1', 'house2', 'kiln', 'pond', 'sala', 'well']); // war_banner ไม่มีในโลกแล้ว: ค่ายเดิมกลายเป็นรังมอน
  expect(r).toMatchObject({ kiln: true, rack: true, farHidden: true, stopped: true, again: true, smith: true, well: true });
  expect(r.wallsAfter).toBe(r.walls);
  expect(errors).toEqual([]);
});

test('ไฟหน้าต่างติดกลางคืน ดับกลางวัน และจางตามอาคาร · เครื่องช้าตัดควันแต่เหลือไฟ', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, W = D.town, by = (/** @type {string} */ n) => W.sites.find((/** @type {any} */ s) => s.name === n), all = { x: -1e5, y: -1e5, right: 1e5, bottom: 1e5 };
    const lamp = () => Math.max(...by('house1').lamps.map((/** @type {any} */ o) => o.alpha)), out = /** @type {any} */ ({});
    D.tp(4.4, 24); T.run(200, 20);
    W.step(16, 12, all, false); out.noon = lamp(); W.step(16, 0, all, false); out.night = lamp();
    by('house1').img.setAlpha(0.2); W.step(16, 0, all, false); out.faded = by('house1').body.alpha; by('house1').img.setAlpha(1);
    W.step(16, 0, all, true); out.slow = [by('kiln').puffs[0].visible, lamp() > 0]; W.step(16, 0, all, false); out.back = by('kiln').puffs[0].visible;
    return out;
  });
  expect(r.noon).toBe(0); expect(r.night).toBeGreaterThan(0.4); expect(r.faded).toBeLessThan(0.25);
  expect(r.slow).toEqual([false, true]); expect(r.back).toBe(true);
  expect(errors).toEqual([]);
});

test('ขอลดการเคลื่อนไหว = ไม่มีควัน น้ำ ปลา ผ้าไหว เหลือแค่แสงนิ่ง', async ({ page }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const W = /** @type {any} */ (window).__rpgDebug.town, all = { x: -1e5, y: -1e5, right: 1e5, bottom: 1e5 }, look = () => JSON.stringify(W.sites.map((/** @type {any} */ s) => [s.lamps.map((/** @type {any} */ o) => o.alpha), s.hearth && [s.hearth.alpha, s.hearth.scaleX], s.img.frame.name]));
    W.step(16, 0, all, false); const a = look(); W.step(700, 0, all, false);
    return { calm: W.calm, moving: W.sites.filter((/** @type {any} */ s) => s.puffs.length || s.rings.length || s.fish || s.sparks.length || s.sway).length, same: look() === a };
  });
  expect(r).toEqual({ calm: true, moving: 0, same: true });
  expect(errors).toEqual([]);
});

test('ผู้เล่นจริง (ไม่มี ?debug=1): สร้างตัวแล้วเกมเริ่มเดินได้ ไม่มี error', async ({ page }) => {
  test.setTimeout(90000);
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 }).catch(() => {});
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => [/** @type {any} */ (window).__updStarted === true, '__rpgDebug' in window])).toEqual([true, false]);
});

/** @param {import('@playwright/test').Page} page */
async function play(page) {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
  return errors;
}
