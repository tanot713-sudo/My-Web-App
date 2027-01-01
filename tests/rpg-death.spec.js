// @ts-check
// ตายแล้วฟื้น: เสียทอง 10% ฟื้นที่ศิลาเดินทางล่าสุด หรือหมู่บ้าน — Phaser จริง เดินเฟรมเองด้วย fixtures/rpg-driver.js
const { test, expect } = require('@playwright/test');
const path = require('path');
test.use({ viewport: { width: 1100, height: 760 } });
/** @type {string[]} */
let errors = [];
test.beforeEach(async ({ page }) => {
  errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1'); await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
  await page.evaluate(() => {
    const w = /** @type {any} */ (window), T = w.T, D = T.D;
    w.X = {
      calm: () => D.monsters().forEach((/** @type {any} */ m) => { m.alive = false; m.respawnAt = 1e18; m.gfx.setVisible(false); }),
      at: () => D.me().map((/** @type {number} */ v) => Math.round(v * 10) / 10),
      go: (/** @type {number} */ x, /** @type {number} */ y) => { D.tp(x, y); T.run(300); },
      // ตายแล้วรอจนฟื้น → ms ที่ใช้
      die: () => { T.run(4000, 50); D.chars().hp = 1; D.die(); return T.until(() => D.chars().hp > 0, 5000); },
    };
    w.X.calm();
  });
});
test.afterEach(() => { expect(errors).toEqual([]); });
const HOME = [3.6, 23.6], SWAMP = [18.3, 30.9], RED = [41.3, 11.9]; // ศิลา + (1.3, 0.9)

test('เสียทอง 10% ฟื้นใน 3 วินาทีที่ศิลาล่าสุดที่ปลดแล้ว · ศิลาที่ยังไม่ปลดไม่นับ · เข้าหมู่บ้านแล้วฟื้นที่หมู่บ้าน', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), D = w.T.D, X = w.X, C = D.chars, out = /** @type {any} */ ({});
    X.go(17, 31.5); X.go(25, 25); C().gold = 1000; out.ms = X.die(); out.locked = [X.at(), C().gold]; // เดินผ่านศิลาที่ยังไม่ปลด
    C().waypoints = { wp_swamp: true, wp_badlands: true };
    X.go(17, 31.5); X.go(25, 25); X.die(); out.swamp = X.at(); out.hp = [C().hp, D.maxHp()]; out.gold = C().gold;
    X.go(40, 12.3); X.go(30, 8); X.die(); out.red = X.at();
    X.go(5, 24); X.go(14, 12); X.die(); out.village = X.at();
    return out;
  });
  expect(r.ms).toBeLessThanOrEqual(3000);
  expect(r.locked).toEqual([HOME, 900]); expect(r.swamp).toEqual(SWAMP); expect(r.gold).toBe(810); expect(r.hp[0]).toBe(Math.ceil(r.hp[1] / 2));
  expect(r.red).toEqual(RED); expect(r.village).toEqual(HOME);
});

test('ตายซ้ำที่ศิลาโดยยังไม่ได้ล้มมอนเลย = กลับหมู่บ้าน · ล้มมอนได้แล้วฟื้นที่ศิลาต่อ', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), T = w.T, D = T.D, X = w.X, out = [];
    D.chars().waypoints = { wp_swamp: true }; X.go(17, 31.5); X.die(); out.push(X.at());
    const m = D.monsters().find((/** @type {any} */ q) => !q.boss && !q.dungeon); m.alive = true; m.hp = 1; D.applyDamage({ type: 'monster', ref: m }, 99, 't', false); X.calm();
    X.die(); out.push(X.at()); X.die(); out.push(X.at()); return out;
  });
  expect(r).toEqual([SWAMP, SWAMP, HOME]);
});

test('ศิลาทั้ง 14 แห่ง: จุดฟื้นยืนได้ ไม่จมน้ำ และอยู่นอกระยะที่ฝูงรังมอนตื่น', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), D = w.T.D, X = w.X, wps = D.waypoints(), out = /** @type {any} */ ({ n: wps.length, bad: [] });
    D.chars().waypoints = Object.fromEntries(wps.map((/** @type {any} */ p) => [p.id, true]));
    for (const p of wps) {
      X.go(p.x, p.y + 1.5); w.T.scene.tweens.killAll(); D.chars().lastWp === p.id || out.bad.push(p.id + ' ไม่จำ');
      const x = p.x + 1.3, y = p.y + 0.9;
      if (D.solid(Math.round(x), Math.round(y)) || D.walls().some((/** @type {any} */ t) => Math.hypot(t.x - x, t.y - y) < (t.r || 0))) out.bad.push(p.id + ' ชน');
      if (D.nests().some((/** @type {any} */ n) => Math.hypot(n.cx - x, n.cy - y) < 4.5)) out.bad.push(p.id + ' รัง');
    }
    X.go(134, 63.5); X.die(); out.dune = X.at(); return out;
  });
  expect(r).toEqual({ n: 14, bad: [], dune: [135.3, 62.9] });
});

test('ตายในปราสาทฟื้นที่ศิลาในโลกนอก · จุดฟื้นอยู่ในเซฟ · รหัสศิลาที่ไม่รู้จัก = หมู่บ้าน', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), T = w.T, D = T.D, X = w.X, out = /** @type {any} */ ({});
    D.chars().waypoints = { wp_swamp: true }; X.go(17, 31.5); D.enter('d1'); T.run(1500); out.area = D.areaId(); X.calm(); X.die(); out.back = [D.areaId(), X.at()];
    w.RpgGame.flush(); out.saved = JSON.parse(/** @type {string} */ (localStorage.getItem('tanot:rpg:save'))).char.lastWp;
    X.go(25, 25); D.chars().lastWp = 'wp_gone'; X.die(); out.gone = X.at(); return out;
  });
  expect(r).toEqual({ area: 'd1', back: ['world', SWAMP], saved: 'wp_swamp', gone: HOME });
});
