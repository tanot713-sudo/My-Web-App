// @ts-check
// แผนที่ 160×120: ต่อออกตะวันออก/ใต้โดยพื้นที่เดิม 120×90 ไม่ขยับ — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');

// พิกัดจากแผนที่ 120×90 ก่อนขยาย (ปัด 2 ตำแหน่ง) ห้ามแก้ให้ผ่าน: เปลี่ยน = หีบ/ค่ายของผู้เล่นเดิมย้ายที่
const CHESTS = [[61.95,21.06],[28.61,87.48],[62.8,68.34],[88.01,25.63],[19.1,46.41],[116.44,22.19],[38.72,59.39],[43.11,22.93],[8.06,65.04],[92.12,4.96],[59.7,10.82],[116.17,54.5]];
const LEFT = [105.04, 30.83]; // ฝูงของค่ายนี้ย้ายไปเฝ้ารังที่ (110,12) หีบอยู่ที่เดิม
const CAMPS = [[11.5,42.1],[105.04,30.83],[73.58,52.17],[21.59,66.31],[78.87,71.45],[80.25,28.84]];
const BIOME_HASH = -964193126;

test('พื้นที่เดิมไม่ขยับ · ถิ่นใหม่ จุดวาร์ป และบอสเดินถึง · มอนส่วนต่อขยายอยู่ในเขต', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, [W, H] = D.grid(), r2 = (/** @type {number} */ v) => +v.toFixed(2), out = /** @type {any} */ ({});
    out.chests = D.worldChests().filter((/** @type {any} */ c) => !c.camp).map((/** @type {any} */ c) => [r2(c.gx), r2(c.gy)]);
    out.camps = D.camps().map((/** @type {any} */ c) => [r2(c.x), r2(c.y)]);
    let h = 7; for (let y = 0; y < 90; y++) for (let x = 0; x < 120; x++) { const b = D.biomeAt(x, y); for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) | 0; }
    out.hash = h;
    out.pockets = [[141, 19], [143, 66], [52, 106], [119, 89], [30, 75]].map(([x, y]) => D.pocketAt(x, y));
    const seen = new Set([18 * 1000 + 13]), q = [[18, 13]];
    while (q.length) { const [x, y] = /** @type {number[]} */ (q.pop()); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b, k = u * 1000 + v; if (u < 1 || v < 1 || u >= W - 1 || v >= H - 1 || seen.has(k) || D.solid(u, v)) continue; seen.add(k); q.push([u, v]); } }
    const at = (/** @type {number} */ x, /** @type {number} */ y) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(Math.round(x + a) * 1000 + Math.round(y + b))) return true; return false; };
    const world = D.monsters().filter((/** @type {any} */ m) => !m.area || m.area === 'world');
    out.lost = [...D.waypoints(), ...world.filter((/** @type {any} */ m) => m.boss)].filter((o) => !at(o.x, o.y)).length;
    out.wp = D.waypoints().length;
    const ext = world.filter((/** @type {any} */ m) => m.far === 'out');
    out.ext = ext.length; out.extIn = ext.every((/** @type {any} */ m) => (m.homeX >= 120 || m.homeY >= 90) && m.mapDmg > 1 && m.homeX < W && m.homeY < H);
    out.respawn = Array.from({ length: 200 }, () => D.spawnMonster('out')).every((m) => m.far === 'out' && (m.x >= 120 || m.y >= 90));
    return out;
  });
  expect(r).toEqual({ chests: [...CHESTS, LEFT], camps: CAMPS, hash: BIOME_HASH, pockets: ['deep', 'dune', 'fen', null, null], lost: 0, wp: 9, ext: 60, extIn: true, respawn: true });
  expect(errors).toEqual([]);
});

test('เซฟเดิมยืนที่ใดในแผนที่เก่าก็อยู่จุดเดิม เดินออกได้ ไม่หลุดขอบ · พื้นอบเฉพาะรอบกล้อง', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await play(page);
  // โหลดเซฟที่ยืนชิดขอบเก่า
  await page.evaluate(() => { const D = /** @type {any} */ (window).__rpgDebug; Object.assign(D.chars(), { x: 119.4, y: 89.4, waypoints: { wp_abyss: true } }); D.goArea('world', 119.4, 89.4); });
  await page.reload(); await page.getByRole('button', { name: 'เล่นต่อ', exact: true }).click(); await ready(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, me = D.me(), stuck = []; let decor = 0;
    for (const m of D.monsters()) m.nextAtk = 1e18;
    const pts = [[119.4, 89.4]]; for (let x = 2; x < 120; x += 13) for (let y = 2; y < 90; y += 11) pts.push([x + 0.4, y + 0.6]);
    for (const [x, y] of pts) {
      D.tp(x, y); D.chars().hp = 1e4; let ok = false;
      for (const k of ['S', 'D', 'W', 'A']) { T.down(k); T.run(500, 50); T.up(k); const [a, b] = D.me(); if (Math.hypot(a - x, b - y) > 0.5 && a > 0 && b > 0 && a < 160 && b < 120) { ok = true; break; } }
      if (!ok) stuck.push([x, y]); decor = Math.max(decor, D.decor());
    }
    return { near: Math.hypot(me[0] - 119.4, me[1] - 89.4) < 1.5, wp: !!D.chars().waypoints.wp_abyss, n: pts.length, stuck, decorOk: decor > 0 && decor <= 40 };
  });
  expect(r).toEqual({ near: true, wp: true, n: 81, stuck: [], decorOk: true });
  expect(errors).toEqual([]);
});

/** @param {import('@playwright/test').Page} page */
async function play(page) {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await ready(page);
  return errors;
}
/** @param {import('@playwright/test').Page} page */
async function ready(page) {
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
}
