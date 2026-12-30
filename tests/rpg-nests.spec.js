// @ts-check
// รังมอน 22 แห่ง: ที่ตั้ง ตื่นทั้งฝูง เกิดใหม่ทีละตัว พังรัง หีบ รังกลับมา — Phaser จริง เดินเฟรมเองด้วย fixtures/rpg-driver.js
const { test, expect } = require('@playwright/test');
const path = require('path');

test('รังทุกแห่งเดินถึง อยู่นอกหมู่บ้าน ไม่จมน้ำ/ภูเขา · ฝูงชนิดเดียวกัน หัวหน้าแรร์', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, [W, H] = D.grid(), ns = D.nests(), bad = /** @type {any[]} */ ([]);
    const seen = new Set([18 * 1000 + 13]), q = [[18, 13]];
    while (q.length) { const [x, y] = /** @type {number[]} */ (q.pop()); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b, k = u * 1000 + v; if (u < 1 || v < 1 || u >= W - 1 || v >= H - 1 || seen.has(k) || D.solid(u, v)) continue; seen.add(k); q.push([u, v]); } }
    const at = (/** @type {number} */ x, /** @type {number} */ y) => [0, 1].some((a) => [0, 1].some((b) => seen.has((Math.floor(x) + a) * 1000 + Math.floor(y) + b)));
    const others = D.worldChests().filter((/** @type {any} */ c) => !c.camp), wps = D.waypoints(), bosses = D.monsters().filter((/** @type {any} */ m) => m.boss && (!m.area || m.area === 'world'));
    const far = (/** @type {any} */ n, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d) => Math.hypot(n.cx - x, n.cy - y) >= d;
    ns.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
      const e = [];
      if (![[1.2, 1.2], [1.2, 0], [0, 1.2]].some(([a, b]) => at(n.cx + a, n.cy + b))) e.push('หีบ');
      n.mons.forEach((/** @type {any} */ m, /** @type {number} */ k) => { if (!at(m.homeX, m.homeY)) e.push('มอน' + k); });
      if (D.inVillage(n.cx, n.cy, 6)) e.push('หมู่บ้าน');
      if (D.elev && D.elev(n.x, n.y) > 0.3) e.push('ภูเขา');
      if (!others.every((/** @type {any} */ c) => far(n, c.gx, c.gy, 3.5))) e.push('หีบป่า');
      if (!wps.every((/** @type {any} */ w) => far(n, w.x, w.y, 6))) e.push('จุดวาร์ป');
      if (!bosses.every((/** @type {any} */ b) => far(n, b.homeX, b.homeY, 5))) e.push('บอส');
      if (e.length) bad.push([i, n.kind, e.join(' ')]);
    });
    return {
      n: ns.length, bad, chests: ns.every((/** @type {any} */ n) => n.chest && n.chest.camp === n),
      pack: ns.every((/** @type {any} */ n) => n.mons.length === 5 && n.mons.every((/** @type {any} */ m) => m.kind === n.kind) && n.mons.filter((/** @type {any} */ m) => m.campLeader && m.rar.rarity === 'rare').length === 1),
      art: ns.every((/** @type {any} */ n) => n.img.frame.name === 'nest_' + n.kind),
    };
  });
  expect(r).toEqual({ n: 22, bad: [], chests: true, pack: true, art: true });
  expect(errors).toEqual([]);
});

test('เข้าใกล้ตื่นทั้งฝูง · ลูกฝูงเกิดใหม่ทีละตัวทุก 12 วิ · ตีรังด้วยปุ่มโจมตีได้ · พังแล้วหยุดเกิด หีบเปิดได้หลังล้มฝูง · 5 นาทีรังกลับ · ไม่ลงเซฟ', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, out = /** @type {any} */ ({}), n = D.nests()[1], c = D.chars();
    const alive = () => n.mons.filter((/** @type {any} */ m) => m.alive).length, kill = (/** @type {any} */ m) => D.applyDamage({ type: 'monster', ref: m }, 1e7, 'x', true);
    const stay = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ms) => { for (let t = 0; t < ms; t += 100) { D.tp(x, y); c.hp = 1e4; T.step(100); } };
    const keys = () => Object.keys(c).sort().join();
    for (const m of D.monsters()) if (!m.nest) { m.alive = false; m.respawnAt = 1e18; m.gfx.setVisible(false); }
    out.hero0 = keys();
    // นอกระยะยังหลับ → เข้าใกล้ตื่นครบ
    stay(n.cx + 9, n.cy + 9, 600); out.asleep = n.mons.filter((/** @type {any} */ m) => m.engaged).length;
    stay(n.cx + 2.6, n.cy + 2.6, 900); out.awake = n.mons.filter((/** @type {any} */ m) => m.engaged).length;
    // ล้มลูกฝูง 2 ตัว: เกิดกลับทีละตัว
    kill(n.mons[0]); kill(n.mons[1]); const at = /** @type {number[]} */ ([]);
    for (let t = 0, was = alive(); t < 27000; t += 100) { D.tp(n.cx + 9, n.cy + 9); c.hp = 1e4; T.step(100); if (alive() > was) { at.push(Math.round(t / 1000)); was = alive(); } }
    out.born = at;
    // หีบยังล็อก
    const gold = c.gold; n.chest.opened = false; D.openChest(D.worldChests().indexOf(n.chest)); out.locked = c.gold === gold && !n.chest.opened;
    // ปุ่มโจมตีโดนรังจริง
    n.mons.forEach(kill); const hp = n.hp; T.hero('knight'); D.tp(n.x + 1.15, n.y); T.step(50);
    T.tap('SPACE'); T.run(700); out.hit = n.hp < hp && n.alive;
    // เดินไกลแล้วรังฟื้นเลือด
    stay(n.cx + 16, n.cy + 1, 600); out.healed = n.hp === n.maxHp;
    n.mons.forEach((/** @type {any} */ m) => { if (m.alive) kill(m); });
    D.applyDamage({ type: 'nest', ref: n }, 1e7, 'x', true);
    out.ruin = !n.alive && n.img.frame.name === 'nest_ruin'; const t0 = T.now();
    stay(n.cx + 9, n.cy + 9, 40000); out.stopped = alive();
    // หีบ: เปิดได้ครั้งเดียว วัตถุดิบชนิดเดียวกับฝูง
    const g1 = c.gold, m1 = Object.assign({}, c.materials), ci = D.worldChests().indexOf(n.chest); D.openChest(ci); const g2 = c.gold; D.openChest(ci);
    out.opened = g2 > g1 && c.gold === g2; out.mats = Object.keys(c.materials).filter((k) => (c.materials[k] || 0) > (m1[k] || 0));
    // 5 นาทีหลังพัง
    while (T.now() - t0 < 298000) { D.tp(n.cx + 20, n.cy + 2); c.hp = 1e4; T.step(1000); } out.before = n.alive;
    while (T.now() - t0 < 303000) { D.tp(n.cx + 20, n.cy + 2); c.hp = 1e4; T.step(250); }
    out.back = [n.alive, n.hp === n.maxHp, alive(), n.chest.opened, n.img.frame.name];
    out.camp = [(c.counts || {}).camp]; D.applyDamage({ type: 'nest', ref: n }, 1e7, 'x', true); n.mons.forEach((/** @type {any} */ m) => { if (m.alive) kill(m); }); out.camp.push(c.counts.camp); // ฉายาล้างค่าย: รอบละครั้ง รังกลับมาแล้วนับใหม่
    out.hero0 = out.hero0 === keys(); out.nestSaved = /nest/i.test(JSON.stringify(c));
    return out;
  });
  expect(r).toEqual({ hero0: true, asleep: 0, awake: 5, born: [12, 24], locked: true, hit: true, healed: true, ruin: true, stopped: 0, opened: true, mats: ['kumbhan'], before: false, back: [true, true, 5, false, 'nest_kumbhan'], camp: [1, 2], nestSaved: false });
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
