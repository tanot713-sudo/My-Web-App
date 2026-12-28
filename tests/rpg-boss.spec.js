// @ts-check
// ท่าของบอสที่มีภาพเฉพาะตัว (C2): ชื่อท่า วงเตือน = ระยะโดนจริง ดาเมจ/จังหวะเท่าเดิม ท่าที่ถูกขัดไม่มีภาพฟาด — เดินเฟรมเองด้วย fixtures/rpg-driver.js
const { test, expect } = require('@playwright/test');
const path = require('path');

test('Red Cliff Yaksha: ชื่อท่า วงเตือน จังหวะ และการขัดท่า', async ({ page }) => {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
  await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, B = D.monsters().find((/** @type {any} */ m) => m.art === 'boss_badlands');
    T.target(null); T.B = B; T.pics = []; // จดภาพเอฟเฟกต์ทุกชิ้นที่ถูกสร้าง: เดินเฟรมแบบไม่วาด กล้องไม่ตามตัว เกมจึงถอดของนอกจอออกจากรายการวาด
    const add = T.scene.add, image = add.image; add.image = function (/** @type {any[]} */ ...a) { const o = image.apply(this, a); if (/^fx_/.test(a[2])) T.pics.push(o); return o; };
    const text = add.text; T.hurt = 0; add.text = function (/** @type {any[]} */ ...a) { if (/^-\d/.test(a[2])) T.hurt++; return text.apply(this, a); }; // เลขดาเมจที่เด้ง = โดนจริง
    T.fresh = (/** @type {number} */ dist) => { // บอสยืนนิ่งข้างผู้เล่น ไม่ตีเอง
      T.run(4000, 50);
      Object.assign(B, { alive: true, hp: 1e6, maxHp: 1e6, x: B.homeX, y: B.homeY, nextAtk: 1e18, stunUntil: 0, telegraphing: false, stunRes: 0 });
      D.tp(B.homeX + dist, B.homeY); T.run(300); Object.assign(B, { x: B.homeX, y: B.homeY }); D.tp(B.homeX + dist, B.homeY); D.chars().hp = 1e4; T.hurt = 0;
    };
    T.fresh(0.9);
  });
  await page.waitForFunction(() => { const T = /** @type {any} */ (window).T; T.step(16); return T.B.artOn && T.scene.textures.exists('fx_boss_badlands'); });
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, B = T.B, S = T.scene, out = /** @type {any} */ ({});
    const imgs = (/** @type {RegExp} */ re) => T.pics.filter((/** @type {any} */ o) => o.scene && re.test(o.frame.name));
    const name = () => { let f = ''; const walk = (/** @type {any[]} */ l) => l.forEach((o) => { if (o.list) walk(o.list); else if (o.type === 'Text' && o.visible && o.alpha > 0.3 && /^(ยักษาผ่าผา|กวาดล้างไพรี)$/.test(o.text)) f = o.text; }); walk(S.children.list); return f; };
    for (const [p, R] of /** @type {[string, number][]} */ ([['slam', 2], ['sweep', 3]])) {
      T.fresh(0.9); const t0 = T.now(); D.telegraph(B, p); T.step(16);
      const e = imgs(/^warn_0/), o = /** @type {any} */ ({ name: name(), rings: e.length, edge: e[0].scaleX * 160 / (R * 0.9 * 45.2548), art: 0 });
      const c = p === 'sweep' ? [B.homeX, B.homeY] : [B.homeX + 0.9, B.homeY]; const q = D.iso(c[0], c[1]); o.centre = [e[0].x - q.x, e[0].y - q.y];
      T.until(() => T.hurt, 3000, 8); o.hitAt = T.now() - t0;
      T.run(120); o.art = imgs(/^(yak|score)_0/).length; o.left = imgs(/^warn/).length; T.run(3000); o.after = imgs(/^(yak|rent|cliff|score|reap|maul|coal|warn)/).length;
      out[p] = o;
    }
    // ระยะที่เห็น = ระยะที่โดน: ในขอบโดน นอกขอบไม่โดน
    const at = (/** @type {number} */ d) => { T.fresh(d); D.telegraph(B, 'sweep'); T.run(1300); return T.hurt > 0; };
    out.inside = at(2.6); out.outside = at(2.8);
    // มึนคลุมจังหวะฟาด: ชื่อหายทันที ไม่มีภาพฟาด ไม่โดน · มึนสั้น: ท่ายังออก · ตาย: ชื่อหาย
    T.fresh(0.9); D.telegraph(B, 'slam'); T.run(150); out.before = name(); B.stunUntil = T.now() + 5000; T.step(16); T.step(16); out.stunName = name(); T.run(1000); out.stunArt = imgs(/^(yak|rent|cliff|maul|warn|coal)/).length; out.stunHurt = T.hurt > 0;
    T.fresh(0.9); D.telegraph(B, 'slam'); T.run(150); B.stunUntil = T.now() + 200; T.step(16); T.step(16); out.shortName = name(); T.run(1000); out.shortHurt = T.hurt > 0;
    T.fresh(0.9); D.telegraph(B, 'slam'); T.run(150); B.alive = false; T.step(16); T.step(16); out.deadName = name(); T.run(1200); out.deadArt = imgs(/^(yak|rent|cliff|maul|warn|coal)/).length;
    return out;
  });
  for (const [p, n] of [['slam', 'ยักษาผ่าผา'], ['sweep', 'กวาดล้างไพรี']]) {
    const o = r[p]; expect(o.name).toBe(n); expect(o.rings).toBe(2);
    expect(o.edge, p + ' ขอบวง = ระยะโดนจริง').toBeCloseTo(1, 2);
    expect(Math.hypot(o.centre[0], o.centre[1]), p + ' กลางวง').toBeLessThan(1);
    expect(o.hitAt, p + ' จังหวะเดิม 1 วินาที').toBeGreaterThanOrEqual(1000); expect(o.hitAt).toBeLessThan(1050);
    expect(o.art).toBeGreaterThan(0); expect(o.left).toBe(0); expect(o.after, p + ' ภาพคืนหมด').toBe(0);
  }
  expect([r.inside, r.outside]).toEqual([true, false]);
  expect([r.before, r.stunName, r.stunArt, r.stunHurt]).toEqual(['ยักษาผ่าผา', '', 0, false]);
  expect([r.shortName, r.shortHurt]).toEqual(['ยักษาผ่าผา', true]);
  expect([r.deadName, r.deadArt]).toEqual(['', 0]);
  expect(errors).toEqual([]);
});
