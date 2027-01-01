// @ts-check
// แผนที่ 220×170: ต่อออกตะวันออก/ใต้สองรอบ พื้นที่เดิม 120×90 และ 160×120 ไม่ขยับ — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');

// พิกัดจากแผนที่ 120×90 ก่อนขยาย (ปัด 2 ตำแหน่ง) ห้ามแก้ให้ผ่าน: เปลี่ยน = หีบ/ค่ายของผู้เล่นเดิมย้ายที่
const CHESTS = [[61.95,21.06],[28.61,87.48],[62.8,68.34],[88.01,25.63],[19.1,46.41],[116.44,22.19],[38.72,59.39],[43.11,22.93],[8.06,65.04],[92.12,4.96],[59.7,10.82],[116.17,54.5]];
const LEFT = [105.04, 30.83]; // ฝูงของค่ายนี้ย้ายไปเฝ้ารังที่ (110,12) หีบอยู่ที่เดิม
const CAMPS = [[11.5,42.1],[105.04,30.83],[73.58,52.17],[21.59,66.31],[78.87,71.45],[80.25,28.84]];
const BIOME_HASH = -964193126;
// ไบโอม + เขต ทุกช่อง และจุดชนห่างขอบ 5 ช่อง ของแผนที่ 160×120 ก่อนขยายรอบสอง (2027-01-01) ห้ามแก้ให้ผ่านเช่นกัน
const OLD_HASH = [-249313869, 1402771791];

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
    out.ext = ext.length; out.extIn = ext.every((/** @type {any} */ m) => (m.homeX >= 120 || m.homeY >= 90) && m.mapDmg > 1 && m.homeX < 160 && m.homeY < 120);
    let h1 = 7, h2 = 7; for (let y = 0; y < 120; y++) for (let x = 0; x < 160; x++) { const t = D.biomeAt(x, y) + (D.pocketAt(x, y) || '-'); for (let i = 0; i < t.length; i++) h1 = (h1 * 31 + t.charCodeAt(i)) | 0; if (x < 155 && y < 115) h2 = (h2 * 31 + (D.solid(x, y) ? 1 : 2)) | 0; }
    out.old = [h1, h2];
    out.respawn = Array.from({ length: 200 }, () => D.spawnMonster('out')).every((m) => m.far === 'out' && (m.x >= 120 || m.y >= 90));
    return out;
  });
  expect(r).toEqual({ chests: [...CHESTS, LEFT], camps: CAMPS, hash: BIOME_HASH, old: OLD_HASH, pockets: ['deep', 'dune', 'fen', null, null], lost: 0, wp: 14, ext: 60, extIn: true, respawn: true });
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
    for (let i = 3; i < 160; i += 12) { if (!D.solid(i, 118.4)) pts.push([i, 118.4]); if (i < 120 && !D.solid(158.4, i)) pts.push([158.4, i]); } // ขอบใต้/ตะวันออกของแผนที่ 160×120
    for (const [x, y] of pts) {
      D.tp(x, y); D.chars().hp = 1e4; let ok = false;
      for (const k of ['S', 'D', 'W', 'A']) { T.down(k); T.run(500, 50); T.up(k); const [a, b] = D.me(); if (Math.hypot(a - x, b - y) > 0.5 && a > 0 && b > 0 && a < 220 && b < 170) { ok = true; break; } }
      if (!ok) stuck.push([x, y]); decor = Math.max(decor, D.decor());
    }
    return { near: Math.hypot(me[0] - 119.4, me[1] - 89.4) < 1.5, wp: !!D.chars().waypoints.wp_abyss, n: pts.length >= 81 + 10, stuck, decorOk: decor > 0 && decor <= 40 };
  });
  expect(r).toEqual({ near: true, wp: true, n: true, stuck: [], decorOk: true });
  expect(errors).toEqual([]);
});

test('ที่ดินใหม่ 5 เขต: เมือง ถ้ำ ปราสาท ศิลาเดินถึง · เดินลงทะเล กำแพงน้ำ และหน้าผาไม่ได้ · มอนกับหีบไม่อยู่ในน้ำ', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, L = /** @type {any} */ (window).RpgLand, T = /** @type {any} */ (window).T, [W, H] = D.grid(), N = W * 2, out = /** @type {any} */ ({});
    // เดินแบบครึ่งช่องจากหมู่บ้าน
    const seen = new Uint8Array(N * H * 2), q = [[30, 40]]; seen[40 * N + 30] = 1;
    while (q.length) { const [i, j] = /** @type {number[]} */ (q.pop()); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 1 || v < 1 || u >= N || v >= H * 2 || seen[v * N + u] || D.solid(u / 2, v / 2)) continue; seen[v * N + u] = 1; q.push([u, v]); } }
    const at = (/** @type {number} */ x, /** @type {number} */ y) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (seen[(Math.round(y * 2) + b) * N + Math.round(x * 2) + a]) return true; return false; };
    // เมืองเดิมบนแผนที่เก่าตามตารางเมืองในแผน + เมืองใหม่จาก RpgLand
    const old = [[145, 62], [132, 68], [149, 77], [83, 15], [76, 35], [104, 4], [96, 58], [75, 57], [117, 78], [10, 76], [4, 96], [30, 57], [147, 18]];
    out.far = [...old, ...L.CITIES.flatMap((/** @type {any} */ c) => [c.city, c.cave, c.castle]), ...L.WAYPOINTS.map((/** @type {any} */ w) => [w.x, w.y])].filter(([x, y]) => !at(x, y));
    // กรอบเมืองโล่ง: ไม่มีต้นไม้ หิน หรือแอ่งขวางข้างใน (กำแพงน้ำ/ขอบลานของเมืองเองไม่นับ)
    out.blocked = L.CITIES.map((/** @type {any} */ c) => { let n = 0; for (let y = c.box[1] + 1; y < c.box[3]; y++) for (let x = c.box[0] + 1; x < c.box[2]; x++) if (D.solid(x, y) && !L.wallAt(x, y)) n++; return n; });
    out.zones = L.CITIES.every((/** @type {any} */ c) => D.pocketAt(...c.city) === c.zone);
    const wet = (/** @type {number} */ x, /** @type {number} */ y) => L.wallAt(x, y);
    const mons = D.monsters().filter((/** @type {any} */ m) => !m.area || m.area === 'world'), land = mons.filter((/** @type {any} */ m) => typeof m.far === 'string' && m.far !== 'out');
    out.land = land.length; out.inZone = land.every((/** @type {any} */ m) => L.ZONES[m.far] && !wet(m.homeX, m.homeY));
    out.wet = mons.filter((/** @type {any} */ m) => wet(m.homeX, m.homeY)).length + D.worldChests().filter((/** @type {any} */ c) => wet(c.gx, c.gy)).length;
    // บาดาล: มอนอยู่บนพื้นทะเล · รังสองแห่ง ถ้ำ และปราสาทอยู่ใต้ทะเลนอกตัวเมือง
    out.deep = land.filter((/** @type {any} */ m) => L.seabedAt(m.homeX, m.homeY) && !m.nest).length; out.reef = L.reefPlan().length > 100 && L.reefPlan().every((/** @type {any} */ o) => L.seabedAt(o[1], o[2]));
    { const c = L.CITIES[1]; out.split = [L.NESTS.filter((/** @type {any} */ n) => L.seabedAt(n[1], n[2])).length === 2, L.seabedAt(...c.cave), L.seabedAt(...c.castle)]; }
    for (const k in L.ZONES) for (let i = 0; i < 30; i++) { const m = D.spawnMonster(k); if (m.far !== k || D.pocketAt(m.x, m.y) !== k || wet(m.x, m.y)) out.wet++; }
    // หลังสุ่มข้างบนเท่านั้น: เกิดใหม่แล้วตัวสุ่มของเกมกลายเป็นค่าคงที่ของ rpg-driver
    { const m = land.find((/** @type {any} */ q) => q.deep); for (let i = 0; i < 5; i++) { D.respawn(m); if (!L.seabedAt(m.homeX, m.homeY)) out.deep = -1; } }
    // เดินจริง: หาด → ทะเล, ท่าไม้ → บันได → เมืองบาดาล, ลานบาดาล → กำแพงน้ำ, ลาน Sila → หน้าผา
    for (const m of D.monsters()) m.nextAtk = 1e18;
    const walk = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string[]} */ keys, /** @type {number} */ ms) => { D.tp(x, y); D.chars().hp = 1e4; keys.forEach((k) => T.down(k)); T.run(ms, 50); keys.forEach((k) => T.up(k)); return D.me(); };
    const end = [walk(20, 163, ['S', 'A'], 4000), walk(65, 149, ['W'], 6000), walk(65, 149, ['A'], 6000), walk(196, 96, ['S'], 6000)];
    out.stop = end.map(([x, y]) => !L.wallAt(x, y)); out.sila = L.platDist(end[3][0], end[3][1]) < 0.6;
    return out;
  });
  expect(r).toEqual({ far: [], blocked: [0, 0, 0, 0, 0], zones: true, land: 96, deep: 16, reef: true, split: [true, true, true], inZone: true, wet: 0, stop: [true, true, true, true], sila: true });
  expect(errors).toEqual([]);
});

test('พื้นอบรอบกล้อง: วาร์ปแล้วเห็นพื้นทันที ชิ้นที่ค้างไว้มีจำนวนจำกัด · มินิแมปไม่เกิน 144×108', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, T = /** @type {any} */ (window).T, s = D.scene(), tiles = () => s.children.list.filter((/** @type {any} */ o) => o.texture && /^groundPx_/.test(o.texture.key));
    const gaps = []; let most = 0;
    for (const [x, y] of [[12, 22], [140, 68], [196, 96], [65, 149], [118, 146], [192, 28], [3, 168], [218, 2], [30, 30]]) {
      D.tp(x, y); const c = s.cameras.main, p = D.iso(x, y); c.centerOn(p.x, p.y); T.run(100, 50);
      const v = c.worldView, on = tiles().filter((/** @type {any} */ o) => o.visible);
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const X = v.x + (v.width * i) / 4, Y = v.y + (v.height * j) / 4; if (X >= 0 && Y >= 0 && X < c.getBounds().width && Y < c.getBounds().height && !on.some((/** @type {any} */ o) => X >= o.x && X <= o.x + 514 && Y >= o.y && Y <= o.y + 514)) gaps.push([x, y, i, j]); }
      most = Math.max(most, tiles().length);
    }
    const m = s.textures.get('mini_world').getSourceImage();
    return { gaps, few: most <= 60, mini: m.width <= 144 && m.height <= 108 };
  });
  expect(r).toEqual({ gaps: [], few: true, mini: true });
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
