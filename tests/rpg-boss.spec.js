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

test('บอสทุกตัว: วงเตือนตรงระยะโดน จังหวะเดิม ภาพประจำท่ามาตอนฟาดและคืนหมด (โลก ปราสาท ถ้ำ แมพ)', async ({ page }) => {
  test.setTimeout(150000);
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
    const T = /** @type {any} */ (window).T, D = T.D; T.target(null); T.pics = [];
    const step = T.step; T.step = (/** @type {number} */ ms) => { D.chars().hp = 1e4; step(ms); }; // บอสระดับสูงตีตัวเลเวลต่ำตายในทีเดียว
    const add = T.scene.add, image = add.image, sprite = add.sprite, seen = (/** @type {any} */ o, /** @type {any} */ k) => { if (/^fx_(foe|boss_)/.test(k)) T.pics.push(o); return o; };
    add.image = function (/** @type {any[]} */ ...a) { return seen(image.apply(this, a), a[2]); }; add.sprite = function (/** @type {any[]} */ ...a) { return seen(sprite.apply(this, a), a[2]); };
    const text = add.text; T.hurt = 0; add.text = function (/** @type {any[]} */ ...a) { if (/^-\d/.test(a[2])) T.hurt++; return text.apply(this, a); };
    T.live = (/** @type {RegExp} */ re) => T.pics.filter((/** @type {any} */ o) => o.scene && (re.test(o.frame.name) || re.test(o.texture.key)));
    T.stand = (/** @type {any} */ B, /** @type {number} */ dist) => {
      for (const m of D.monsters()) if (m !== B) Object.assign(m, { alive: false, respawnAt: 1e18 });
      const put = () => { if (B) Object.assign(B, { alive: true, hp: 1e6, maxHp: 1e6, x: B.homeX, y: B.homeY, nextAtk: 1e18, stunUntil: 0, telegraphing: false }); D.tp(B ? B.homeX + dist : 312.6, B ? B.homeY : 66); D.chars().hp = 1e4; };
      put(); T.run(3000, 50); put(); T.run(100); put(); T.hurt = 0;
    };
    T.strike = (/** @type {any} */ B, /** @type {string} */ p, /** @type {number} */ R, /** @type {string} */ sheet) => {
      T.stand(B, 0.7); T.pics.length = 0; const t0 = T.now(); D.telegraph(B, p); T.step(16);
      const e = T.live(/^warn_0/), q = D.iso(B.homeX + (p === 'sweep' ? 0 : 0.7), B.homeY), o = /** @type {any} */ ({ rings: e.length, edge: e.length && e[0].scaleX * 160 / (R * 0.9 * 45.2548), off: e.length && Math.hypot(e[0].x - q.x, e[0].y - q.y), early: T.live(/^maul/).length });
      T.until(() => T.hurt, 3000, 8); o.hitAt = T.now() - t0; T.run(160); o.art = T.live(new RegExp('^fx_' + sheet + '$')).length; o.left = T.live(/^warn/).length; T.run(3000, 25); o.after = T.live(/./).length; return o;
    };
  });
  const boss = (/** @type {string} */ k) => k.length === 2 ? `m.boss && m.area === '${k}'` : `m.art === 'boss_${k}'`;
  /** @type {[string, string, string[]][]} */ const all = [...['snow', 'desert', 'north', 'swamp', 'volcano', 'frost', 'wastes', 'abyss'].map((k) => /** @type {[string, string, string[]]} */ ([k, 'boss_' + k, ['slam', 'sweep']])),
    ['d1', 'boss_north', ['slam']], ['d1', 'foe', ['sweep']], ['d2', 'foe', ['slam', 'sweep']], ['c1', 'boss_wastes', ['sweep']], ['c2', 'boss_snow', ['slam']]];
  for (const [k, sheet, moves] of all) {
    await page.evaluate(([k, f]) => { const T = /** @type {any} */ (window).T; if (k.length === 2) T.D.maps.setArea(k); T.B = T.D.monsters().find(new Function('m', 'return ' + f)); T.stand(T.B, 0.7); }, [k, boss(k)]);
    await page.waitForFunction((s) => { const T = /** @type {any} */ (window).T; T.step(16); return T.scene.textures.exists('fx_' + s) && (T.B.area || !T.B.art || T.B.artOn); }, sheet);
    for (const p of moves) {
      const o = await page.evaluate(([p, R, s]) => { const T = /** @type {any} */ (window).T; return T.strike(T.B, p, R, s); }, /** @type {[string, number, string]} */ ([p, p === 'sweep' ? 3 : 2, sheet])), id = k + ' ' + p + ' ';
      expect(o.rings, id).toBe(2); expect(o.edge, id + 'ขอบวง').toBeCloseTo(1, 2); expect(o.off, id + 'กลางวง').toBeLessThan(1); expect(o.early, id + 'ยังไม่ฟาด').toBe(0);
      expect(o.hitAt, id + 'จังหวะ').toBeGreaterThanOrEqual(1000); expect(o.hitAt, id).toBeLessThan(1050);
      expect(o.art, id + 'ภาพประจำท่า').toBeGreaterThan(0); expect([o.left, o.after], id + 'ภาพคืนหมด').toEqual([0, 0]);
    }
  }
  // Tyrant King (d3) ออกท่าเอง 0.9 วิ โดนที่ 1.7 ช่อง · บอสแมพ: วงระเบิดและทางพุ่งเท่าระยะโดน
  const r = await page.evaluate(async () => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}); T.stand(null, 0); D.maps.setArea('d3'); T.stand(null, 0); T.pics.length = 0;
    const q = D.iso(312.6, 66), feet = () => T.live(/^warn_0/).find((/** @type {any} */ o) => Math.hypot(o.x - q.x, o.y - q.y) < 1); // ท่าใต้เท้า (คลื่นรอบตัวบอสอยู่ใน rpg-balance.spec.js)
    T.until(() => { const e = feet(); if (!e) D.tp(312.6, 66); return e; }, 10000, 16); const e = feet(), t0 = T.now(); T.hurt = 0;
    out.king = [e.scaleX * 160 / (1.7 * 45.2548), Math.hypot(e.x - q.x, e.y - q.y)]; T.until(() => T.hurt, 2000, 8); out.kingAt = T.now() - t0;
    D.maps.configure({ tier: 6, seed: 12345, uid: 500, mods: [] }); D.maps.setArea('mp1'); const B = D.monsters().find((/** @type {any} */ m) => m.boss && m.area === 'mp1');
    T.stand(B, 0.7); T.pics.length = 0; T.hurt = 0; let t1 = T.now(); D.telegraph(B, 'barrage'); T.step(16); T.step(16); const b = T.live(/^warn_0/)[0]; out.blast = b.scaleX * 160 / (1.25 * 0.9 * 45.2548); T.until(() => T.hurt, 2000, 8); out.blastAt = T.now() - t1;
    const near = (/** @type {number} */ side) => { T.stand(B, 2); const x = B.homeX - 2; D.tp(x, B.homeY); T.hurt = 0; D.telegraph(B, 'charge'); T.run(500); D.tp(x, B.homeY + side); T.run(900); return T.hurt > 0; };
    out.lane = [near(1.05), near(1.3)]; T.stand(B, 0.7); T.run(3000, 25); out.after = T.live(/./).length; return out;
  });
  expect(r.king[0]).toBeCloseTo(1, 2); expect(r.king[1]).toBeLessThan(1); expect(r.kingAt).toBeGreaterThan(860); expect(r.kingAt).toBeLessThan(940);
  expect(r.blast).toBeCloseTo(1, 2); expect(r.blastAt).toBeGreaterThanOrEqual(900); expect(r.blastAt).toBeLessThan(960);
  expect(r.lane).toEqual([true, false]); expect(r.after).toBe(0);
  expect(errors).toEqual([]);
});

test('มอนธรรมดา 5 ชนิด: ตีปกติกับทุบวงของตัวแรร์มีภาพประจำชนิด จังหวะและระยะเดิม ภาพคืนหมด', async ({ page }) => {
  test.setTimeout(150000);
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
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}); T.target(null);
    /** @type {any[]} */ const pics = []; let hurt = 0; const add = T.scene.add, image = add.image, text = add.text;
    add.image = function (/** @type {any[]} */ ...a) { const o = image.apply(this, a); if (/^fx_/.test(a[2])) pics.push(o); return o; };
    add.text = function (/** @type {any[]} */ ...a) { if (/^-\d/.test(a[2])) hurt++; return text.apply(this, a); };
    for (const k of ['naga', 'kumbhan', 'pret', 'kochasi', 'hera']) {
      const m = D.monsters().find((/** @type {any} */ q) => q.kind === k && !q.boss), seen = (/** @type {string} */ x) => pics.filter((o) => o.frame && o.frame.name.startsWith(k + '_' + x)).length;
      const fresh = (/** @type {number} */ d) => { m.nextAtk = 1e18; T.run(1500, 50); for (const o of D.monsters()) if (o !== m) { o.alive = false; o.respawnAt = 1e18; } Object.assign(m, { alive: true, hp: 1e6, maxHp: 1e6, x: m.homeX, y: m.homeY, nextAtk: 1e18, atkUntil: 0, stunUntil: 0, ail: null, telegraphing: false, fleeUntil: 0 }); m.rar = Object.assign({}, m.rar, { rarity: 'normal' }); D.tp(m.x + d, m.y); D.chars().hp = 1e4; pics.length = 0; hurt = 0; };
      const o = /** @type {any} */ ({});
      fresh(0.9); let t0 = T.now(); m.nextAtk = 0; T.until(() => hurt, 1500, 8); o.hit = T.now() - t0; m.nextAtk = 1e18; T.run(120); o.print = seen('p_0'); o.trail = seen('t');
      T.run(2000, 40); o.left = pics.filter((q) => q.scene && /_[ptsu]\d?_/.test(q.frame.name)).length;
      fresh(0.9); t0 = T.now(); D.telegraph(m); T.step(16); const w = pics.find((q) => /^warn_0/.test(q.frame.name)); o.edge = w.scaleX * 160 / (1.5 * 0.9 * 45.2548);
      T.until(() => hurt, 1500, 8); o.slam = T.now() - t0; T.run(200); o.seal = seen('s_0'); o.up = seen('u'); T.run(2500, 40); o.after = pics.filter((q) => q.scene && /(_[ptsu]\d?_|^warn|^coal)/.test(q.frame.name)).length;
      fresh(0.9); D.telegraph(m); T.run(150); D.tp(m.homeX + 0.9 + 1.5, m.homeY); T.run(900); o.out = hurt; // เดินออกจากวงแล้วไม่โดน
      fresh(0.9); D.telegraph(m); T.run(150); m.stunUntil = T.now() + 5000; T.run(1000); o.stun = seen('u') + seen('s_0') + hurt; // ถูกขัดท่า = ไม่มีภาพฟาด
      out[k] = o;
    }
    return out;
  });
  for (const [k, o] of Object.entries(r)) {
    expect(o.hit, k).toBeGreaterThanOrEqual(260); expect(o.hit, k).toBeLessThan(310);
    expect(o.slam, k).toBeGreaterThanOrEqual(850); expect(o.slam, k).toBeLessThan(900);
    expect(o.edge, k + ' ขอบวง = ระยะโดนจริง').toBeCloseTo(1, 2);
    for (const x of ['print', 'trail', 'seal', 'up']) expect(o[x], `${k} ${x}`).toBeGreaterThan(0);
    expect([o.left, o.after, o.out, o.stun], k + ' ภาพคืนหมด/หนีพ้น/ถูกขัด').toEqual([0, 0, 0, 0]);
  }
  expect(errors).toEqual([]);
});

test('เปิดหน้าต่างระหว่างง้าง: จังหวะฟาดกับเอฟเฟกต์หยุดนิ่ง ปิดแล้วเดินต่อจนฟาดครบเวลาเดิม (บอสและตัวแรร์)', async ({ page }) => {
  test.setTimeout(150000);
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
    const T = /** @type {any} */ (window).T, D = T.D; T.target(null); T.pics = []; T.hurt = 0;
    const add = T.scene.add, image = add.image, text = add.text;
    add.image = function (/** @type {any[]} */ ...a) { const o = image.apply(this, a); if (/^fx_/.test(a[2])) T.pics.push(o); return o; };
    add.text = function (/** @type {any[]} */ ...a) { if (/^-\d/.test(a[2])) T.hurt++; return text.apply(this, a); };
    T.fresh = (/** @type {any} */ m) => {
      m.nextAtk = 1e18; T.run(3000, 50); for (const o of D.monsters()) if (o !== m) { o.alive = false; o.respawnAt = 1e18; }
      Object.assign(m, { alive: true, hp: 1e6, maxHp: 1e6, x: m.homeX, y: m.homeY, nextAtk: 1e18, atkUntil: 0, stunUntil: 0, stunRes: 0, telegraphing: false }); D.tp(m.x + 0.9, m.y); T.run(300);
      Object.assign(m, { x: m.homeX, y: m.homeY }); D.tp(m.x + 0.9, m.y); D.chars().hp = 1e4; T.pics.length = 0; T.hurt = 0;
    };
    T.B = D.monsters().find((/** @type {any} */ m) => m.art === 'boss_badlands'); T.M = D.monsters().find((/** @type {any} */ m) => m.kind === 'naga' && !m.boss);
    T.fresh(T.B);
  });
  await page.waitForFunction(() => { const T = /** @type {any} */ (window).T; T.step(16); return T.B.artOn && T.scene.textures.exists('fx_boss_badlands'); });
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({});
    const live = () => T.pics.filter((/** @type {any} */ o) => o.scene), snap = () => JSON.stringify(live().map((/** @type {any} */ o) => [o.frame.name, o.x, o.y, o.alpha, o.scaleX, o.scaleY, o.rotation]));
    const wins = /** @type {any} */ ({ panel: [() => D.panels.shop(), () => D.panels.close()], bag: [() => /** @type {any} */ (document.querySelector('.rpg-open')).click(), () => /** @type {any} */ (document.querySelector('.hw.open [data-k="close"]')).click()] });
    for (const [id, m, p, win, wind] of /** @type {any[]} */ ([['boss slam', T.B, 'slam', 'panel', 1000], ['boss sweep', T.B, 'sweep', 'bag', 1000], ['rare slam', T.M, 'slam', 'panel', 850]])) {
      T.fresh(m); const t0 = T.now(); D.telegraph(m, p); m.nextAtk = 1e18; T.run(400); // ไม่ให้ตีปกติครั้งถัดไปมาปนกับการนับ
      const o = /** @type {any} */ ({ wind }); wins[win][0](); T.step(16); o.pics = live().length; const a = snap(), t1 = T.now(), left = m.strikeAt - t1;
      T.run(5000); o.still = snap() === a; o.hurtHeld = T.hurt; o.tele = m.telegraphing; o.clock = Math.round(m.strikeAt - T.now() - left); const held = T.now() - t1;
      wins[win][1](); T.run(100); o.moves = snap() !== a; T.until(() => T.hurt, 2000, 8); o.hitAt = T.now() - t0 - held;
      T.run(3000); o.hits = T.hurt; o.after = live().filter((/** @type {any} */ q) => /^(warn|yak|rent|cliff|score|reap|maul|coal)|_[ptsu]\d?_/.test(q.frame.name)).length;
      out[id] = o;
    }
    return out;
  });
  for (const [k, o] of Object.entries(r)) {
    expect(o.pics, k + ' มีวงเตือนอยู่').toBeGreaterThan(0);
    expect([o.still, o.hurtHeld, o.tele], k + ' ระหว่างเปิดหน้าต่าง').toEqual([true, 0, true]);
    expect(Math.abs(o.clock), k + ' เวลาฟาดเลื่อนตาม').toBeLessThanOrEqual(1);
    expect(o.moves, k + ' ปิดแล้วเอฟเฟกต์เดินต่อ').toBe(true);
    expect(o.hitAt, k + ' ง้างครบเวลาเดิม').toBeGreaterThanOrEqual(o.wind - 20); expect(o.hitAt, k).toBeLessThan(o.wind + 80);
    expect([o.hits, o.after], k + ' ฟาดครั้งเดียว ภาพคืนหมด').toEqual([1, 0]);
  }
  expect(errors).toEqual([]);
});
