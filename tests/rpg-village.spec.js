// @ts-check
// หมู่บ้านในรั้ว: เดินถึงทุกประตู มอนเข้าไม่ได้ ผู้เล่นข้างในไม่โดนดาเมจ — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');

test('เดินถึงทุกอาคาร ประตูรั้ว และย่านอาชีพ · รั้วกันคนนอกประตู · เซฟเก่าที่ยืนในตัวอาคารเดินออกได้', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, V = D.village(), N = 4;
    const [hx, hy] = [3.5, 23.5], seen = new Set([hx * N + ',' + hy * N]), q = [[hx * N, hy * N]];
    while (q.length) {
      const [a, b] = /** @type {number[]} */ (q.pop());
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = a + dx, y = b + dy, k = x + ',' + y;
        if (x < 0 || y < 0 || x > 24 * N || y > 40 * N || seen.has(k) || D.solid(x / N, y / N)) continue;
        seen.add(k); q.push([x, y]);
      }
    }
    const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d) => [...seen].some((k) => { const [a, b] = k.split(',').map(Number); return Math.hypot(a / N - x, b / N - y) <= d; });
    const spots = D.worldSpots().filter((/** @type {any} */ s) => s.x < 16 && s.y < 36);
    const far = spots.filter((/** @type {any} */ s) => !at(s.x, s.y, s.r - 0.6));
    const outs = V.gates.map((/** @type {any} */ g) => g.ax === 'x' ? at(g.x, g.y - 1, 0.3) : at(g.x + 1, g.y, 0.3));
    // ประตูปิดหมด = ออกนอกรั้วไม่ได้เลย
    const inside = [...seen].filter((k) => { const [a, b] = k.split(',').map(Number); return D.inVillage(a / N, b / N); }).length / (N * N);
    let leaks = 0;
    for (let t = 1; t < V.x1; t += 0.1) for (const y of [V.y0, V.y1]) if (!D.solid(t, y) && !V.gates.some((/** @type {any} */ g) => g.ax === 'x' && g.y === y && Math.abs(g.x - t) < 0.85)) leaks++;
    for (let t = V.y0; t < V.y1; t += 0.1) if (!D.solid(V.x1, t) && !V.gates.some((/** @type {any} */ g) => g.ax === 'y' && Math.abs(g.y - t) < 0.85)) leaks++;
    // ยืนกลางอาคารใหม่/บนแนวรั้ว/กลางบ่อ แล้วเดินออก
    const stuck = [[1.8, 18.6], [6.6, 19.2], [9.7, 19.5], [12.5, 20.2], [8.6, 22.1], [12.4, 23.6], [7.2, 29.1], [12.2, 27.4], [3, 33], [8, 13], [14, 24]].filter(([x, y]) => {
      for (const k of ['S', 'D', 'W', 'A']) {
        D.tp(x, y); T.down(k); const out = T.until(() => { const [a, b] = D.me(); return !D.solid(a, b); }, 4000, 40) < Infinity; T.up(k); T.run(400, 40);
        if (out) return false;
      }
      return true;
    });
    return { n: spots.length, far, outs, inside, leaks, stuck };
  });
  expect(r.n).toBeGreaterThan(11);
  expect(r).toMatchObject({ far: [], outs: [true, true, true], leaks: 0, stuck: [] });
  expect(r.inside, 'พื้นที่เดินได้ในรั้ว (ช่อง)').toBeGreaterThan(170);
  expect(errors).toEqual([]);
});

test('มอนไม่เกิด ไม่เดิน ไม่กระเด็นเข้าหมู่บ้าน · ข้างในไม่โดนดาเมจ มอนเลิกไล่และเลือดเต็ม', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, out = /** @type {any} */ ({});
    const world = D.monsters().filter((/** @type {any} */ m) => !m.area || m.area === 'world'), inIt = () => world.filter((/** @type {any} */ m) => D.inVillage(m.x, m.y)).length;
    out.start = inIt();
    out.spawn = Array.from({ length: 1500 }, () => D.spawnMonster(false)).filter((m) => D.inVillage(m.x, m.y)).length;
    // ฝูงรุมหน้าประตูทุกบาน ผู้เล่นยืนล่อข้างนอกแล้วถอยเข้าใน
    const gang = world.filter((/** @type {any} */ m) => m.alive).slice(0, 12); let max = 0;
    const put = (/** @type {number} */ x, /** @type {number} */ y) => gang.forEach((/** @type {any} */ m, /** @type {number} */ i) => { m.x = m.homeX = m.patrolOX = m.patrolTX = x + (i % 4) * 0.3; m.y = m.homeY = m.patrolOY = m.patrolTY = y + Math.floor(i / 4) * 0.3; m.engaged = false; m.atkUntil = 0; });
    const hold = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ms) => { for (let t = 0; t < ms; t += 40) { D.chars().hp = Math.max(D.chars().hp, 20); D.tp(x, y); T.step(40); max = Math.max(max, inIt()); } };
    for (const [x, y, ix, iy, mx, my] of [[14.4, 17, 13.4, 17, 15.5, 16.5], [14.4, 31, 13.4, 31, 15.5, 30.5], [4, 12.6, 4, 13.8, 3.6, 10.8]]) { put(mx, my); hold(x, y, 2500); hold(ix, iy, 2500); }
    put(7, 24); T.step(40); out.pushed = inIt(); out.max = max; // วางกลางหมู่บ้านตรงๆ = ถูกดันออกทันที
    // ท่าหนักข้ามรั้ว: ข้างในไม่เสียเลือด ข้างนอกยังเสีย
    const m = gang[0], hit = (/** @type {number} */ x) => { m.alive = true; m.hp = m.maxHp / 2; m.x = 14.75; m.y = 17; m.telegraphing = false; D.chars().hp = D.maxHp(); D.tp(x, 17); T.step(40); D.telegraph(m); for (let t = 0; t < 2600; t += 40) { m.x = 14.75; m.y = 17; D.tp(x, 17); T.step(40); } return D.chars().hp - D.maxHp(); };
    gang.slice(1).forEach((/** @type {any} */ o) => { o.x = o.homeX = 30; o.y = o.homeY = 8; });
    out.inside = hit(13.95); T.run(3000, 40); out.healed = m.hp === m.maxHp && !m.engaged;
    out.outside = hit(14.3) < 0;
    return out;
  });
  expect(r).toEqual({ start: 0, spawn: 0, pushed: 0, max: 0, inside: 0, healed: true, outside: true });
  expect(errors).toEqual([]);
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
