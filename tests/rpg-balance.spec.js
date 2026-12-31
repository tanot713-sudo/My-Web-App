// @ts-check
// สมดุล (P.BALANCE): มอนเกิดใหม่ในขั้นเดิม คูลดาวน์และราคายา Shadow Tyrant และเซฟเดิม — Phaser จริง เดินเฟรมเองด้วย fixtures/rpg-driver.js
const { test, expect } = require('@playwright/test');
const path = require('path');

test.use({ viewport: { width: 1100, height: 760 } });

/** @type {string[]} */
let errors = [];
/** @param {import('@playwright/test').Page} page @param {string} button */
async function play(page, button) {
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: button }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
}
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await play(page, 'สร้างและเริ่มเล่น');
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
});
test.afterEach(() => { expect(errors).toEqual([]); });

test('มอนที่ตายเกิดใหม่ในขั้นเดิม: ล่ามอนง่าย 200 ตัวแล้วจำนวนแต่ละขั้นยังเท่าเดิม', async ({ page }) => {
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).T.D, wild = D.monsters().filter((/** @type {any} */ m) => !m.boss && !m.fixed);
    const count = () => { const n = [0, 0, 0, 0, 0, 0]; wild.forEach((/** @type {any} */ m) => n[m.tier]++); return n; };
    const before = count(), far = wild.filter((/** @type {any} */ m) => m.far).length; let killed = 0;
    for (let i = 0; killed < 200 && i < 5000; i++) { const m = wild[i % wild.length]; if (m.tier > 2) continue; m.alive = false; D.respawn(m); killed++; }
    return { before, after: count(), killed, alive: wild.every((/** @type {any} */ m) => m.alive && m.hp === m.maxHp), far: [far, wild.filter((/** @type {any} */ m) => m.far).length] };
  });
  expect(r.killed).toBe(200); expect(r.before[0] + r.before[1] + r.before[2]).toBeGreaterThan(20);
  expect(r.after).toEqual(r.before); expect(r.alive).toBe(true); expect(r.far[1]).toBe(r.far[0]);
});

test('ยา: กดรัวฟื้นครั้งเดียว ครบเวลาใช้ได้อีก · ขวดกับยาใช้เวลาร่วมกัน เลือดกับมานาแยกกัน · เปิดหน้าต่างเวลาหยุด', async ({ page }) => {
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}), C = () => D.chars(), cd = /** @type {any} */ (window).RpgCore.BALANCE.potion.cd;
    const key = (/** @type {number} */ c) => { for (const k of ['keydown', 'keyup']) window.dispatchEvent(/** @type {any} */ (new KeyboardEvent(k, /** @type {any} */ ({ keyCode: c, bubbles: true, cancelable: true })))); T.step(); }, Q = 81, R = 82;
    T.reset(); const F = D.gear().flasks; // เริ่มจากไม่มีคูลดาวน์
    const set = (/** @type {number} */ ch, /** @type {number} */ pots) => { F.life.ch = F.mana.ch = ch; C().potions = C().mpotions = pots; };
    const hurt = () => { C().hp = 5; C().mp = 0; };
    const left = () => [F.life.ch, C().potions, F.mana.ch, C().mpotions];
    // เต็มอยู่ / ไม่มียา = ไม่เริ่มนับ
    set(0, 0); hurt(); key(Q); key(R); out.none = D.potionLeft(); set(40, 5); C().hp = D.maxHp(); C().mp = D.maxMp(); key(Q); key(R); out.full = [D.potionLeft(), left()];
    // กด 6 ครั้งใน 6 เฟรม
    hurt(); for (let i = 0; i < 6; i++) { key(Q); C().hp = 5; } out.spam = left(); out.wait = D.potionLeft().life;
    key(R); out.mana = [left(), C().mp > 0]; // เลือดติดคูลดาวน์ มานายังใช้ได้
    // ขวดหมด ยาเม็ดก็ต้องรอเวลาเดียวกัน
    F.life.ch = 0; T.run(cd - 300, 50); C().hp = 5; key(Q); out.early = [C().potions, D.potionLeft().life > 0];
    T.run(400, 50); C().hp = 5; key(Q); out.again = [C().potions, C().hp > 5];
    // เปิดหน้าต่าง = เวลายาหยุด
    const a = D.potionLeft().life; D.panels.shop(); T.step(16); T.run(20000, 100); D.panels.close(); T.step(16); out.held = a - D.potionLeft().life;
    return out;
  });
  expect(r.none).toEqual({ life: 0, mana: 0 }); expect(r.full).toEqual([{ life: 0, mana: 0 }, [40, 5, 40, 5]]);
  expect(r.spam).toEqual([30, 5, 40, 5]); expect(r.wait).toBeGreaterThan(7800); expect(r.wait).toBeLessThanOrEqual(8000);
  expect(r.mana).toEqual([[30, 5, 30, 5], true]);
  expect(r.early).toEqual([5, true]); expect(r.again).toEqual([4, true]);
  expect(r.held).toBeGreaterThanOrEqual(0); expect(r.held).toBeLessThan(60);
});

test('ปุ่มขวดบอกจำนวนครั้งที่เหลือ (ขวด 4 + พก 1) และวินาทีที่เหลือ · ร้านขายตามราคาของเลเวล ทองไม่พอซื้อไม่ได้', async ({ page }) => {
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}), C = () => D.chars();
    const nums = () => [...document.querySelectorAll('.rpg-flask')].map((e) => [e.querySelector('.num'), e.querySelector('.c')].map((x) => x && x.textContent).join('|')), low = () => [...document.querySelectorAll('.rpg-flask')].map((e) => e.classList.contains('ready'));
    T.reset(); D.gear().flasks.life.ch = 40; T.run(200); out.idle = [nums()[0], low()[0]];
    C().hp = 5; for (const k of ['keydown', 'keyup']) window.dispatchEvent(/** @type {any} */ (new KeyboardEvent(k, /** @type {any} */ ({ keyCode: 81, bubbles: true })))); T.run(200); out.cool = [nums()[0], low()[0]];
    T.run(8000, 50); out.back = [nums()[0], low()[0]];
    const buy = (/** @type {number} */ level, /** @type {number} */ gold) => {
      C().level = level; C().gold = gold; C().potions = C().mpotions = 0; D.panels.shop();
      const press = (/** @type {string} */ re) => { const t = T.scene.children.list.concat(D.parked()).find((/** @type {any} */ o) => o.type === 'Text' && o.visible && new RegExp(re).test(o.text)); if (!t) return null; const hit = T.scene.children.list.find((/** @type {any} */ o) => o.input && o.input.enabled && o.type !== 'Text' && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2); (hit || t).emit('pointerdown', {}); return t.text; };
      const P = /** @type {any} */ (window).RpgCore, row = [press(`^${P.potionPrice('life', level)}💰$`), press(`^${P.potionPrice('mana', level)}💰$`), C().potions, C().mpotions, C().gold]; D.panels.close(); return row;
    };
    out.l1 = buy(1, 22); out.l10 = buy(10, 112); out.poor = buy(20, 104); return out;
  });
  expect([r.idle, r.cool, r.back]).toEqual([['5|', true], ['4|8s', false], ['4|', true]]);
  expect(r.l1).toEqual(['10💰', '12💰', 1, 1, 0]); expect(r.l10).toEqual(['55💰', '57💰', 1, 1, 0]); expect(r.poor).toEqual(['105💰', '107💰', 0, 0, 104]);
});

test('Shadow Tyrant: ลำดับท่าสองช่วง รอบโจมตี วงที่เห็น = ระยะโดน หลบได้ และรางวัล', async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}), C = () => D.chars(), B = /** @type {any} */ (window).RpgCore.BALANCE.tyrant, S = T.scene;
    T.target(null); const at = [D.bossPos().x + 1.6, D.bossPos().y], step = T.step, rings = /** @type {any[]} */ ([]), hits = /** @type {any[]} */ ([]);
    T.step = (/** @type {number} */ ms) => { C().hp = 1e6; step(ms); }; // เลเวล 14 ไม่มีของ ตายในสองสามที
    const add = S.add, image = add.image, text = add.text; let seen = 0;
    add.image = function (/** @type {any[]} */ ...a) { const o = image.apply(this, a); if (/^fx_foe/.test(a[2]) && /^warn_0/.test(a[3] || o.frame.name) && seen++ % 2 === 0) rings.push({ t: T.now(), x: a[0], y: a[1], o }); return o; }; // วงเตือน 1 วงใช้ภาพขอบ 2 ชั้น
    add.text = function (/** @type {any[]} */ ...a) { if (/^-\d/.test(a[2])) hits.push(T.now()); return text.apply(this, a); };
    const enter = () => { D.maps.setArea('d3'); D.tp(at[0], at[1]); C().level = 14; C().xpToNext = 1e9; };
    const size = (/** @type {any} */ g) => +(g.o.scaleX * 160 / 45.2548).toFixed(2); // รัศมีที่เห็น (ช่อง)
    const watch = (/** @type {number} */ ms) => { rings.length = hits.length = 0; for (let t = 0; t < ms; t += 16) { T.step(16); if (rings.length && rings[rings.length - 1].r == null) rings[rings.length - 1].r = size(rings[rings.length - 1]); } return rings.map((g) => ({ t: g.t, r: g.r, x: g.x, y: g.y })); };
    enter(); out.hp = [D.boss().hp, D.boss().maxHp];
    const gaps = (/** @type {any[]} */ l) => l.slice(1).map((g, i) => Math.round(g.t - l[i].t));
    const one = watch(12500); out.one = one.map((g) => g.r); out.gap1 = gaps(one); out.wait = hits.slice(0, 3).map((h, i) => Math.round(h - one[i].t));
    const c = D.iso(D.bossPos().x, D.bossPos().y), sw = one.find((g) => g.r === 3), sl = one[0], me = D.iso(at[0], at[1]); out.centre = [Math.hypot(sw.x - c.x, sw.y - c.y) < 1, Math.hypot(sl.x - me.x, sl.y - me.y) < 1];
    // เดินพ้นวง / กลิ้ง = ไม่โดน
    const next = () => { rings.length = 0; T.until(() => rings.length, 6000, 16); T.step(16); hits.length = 0; }; const dist = (/** @type {number} */ d) => { D.tp(at[0], at[1]); next(); const s = size(rings[0]); const p = s === 3 ? D.bossPos() : { x: at[0], y: at[1] }; D.tp(p.x + s + d, p.y); T.run(1200, 16); const h = hits.length; D.tp(at[0], at[1]); return h; };
    out.edge = [dist(-0.1), dist(0.1), dist(0.1), dist(-0.1)];
    // ครึ่งหลัง: ใกล้ครึ่งยังเป็นช่วงแรก ต่ำกว่าครึ่งเป็นช่วงสอง
    const drop = (/** @type {number} */ to) => { while (D.boss().hp > to) D.applyDamage({ type: 'boss' }, Math.max(1, Math.ceil((D.boss().hp - to) * 1.24)), 't', true); };
    drop(B.hp * 0.4); T.run(4000, 16); D.tp(at[0], at[1]); let two = watch(14000);
    const i3 = two.findIndex((g) => g.r === 3); two = two.slice(i3); out.two = two.slice(0, 8).map((g) => g.r); out.gap2 = gaps(two).slice(0, 7);
    // ท่าค้างอยู่: ออกจากห้อง หรือบอสตาย = ไม่โดน
    next(); D.maps.setArea('world'); T.run(3000, 16); out.left = hits.length; enter();
    next(); const xp = C().xp, gold = C().gold, kills = C().questBossKills || 0; D.boss().hp = 1; D.applyDamage({ type: 'boss' }, 99, 't', true); hits.length = 0; T.run(3000, 16); out.dead = hits.length;
    out.reward = [C().xp - xp, C().gold - gold, (C().questBossKills || 0) - kills, D.boss().alive]; out.respawn = Math.round((D.boss().respawnAt - T.now()) / 1000); return out;
  });
  expect(r.hp).toEqual([15000, 15000]);
  expect(r.one).toEqual([1.7, 1.7, 3, 1.7, 1.7]); for (const g of r.gap1) expect(Math.abs(g - 3000)).toBeLessThan(40);
  expect(r.wait[0]).toBeGreaterThan(880); expect(r.wait[0]).toBeLessThan(940); expect(r.wait[2]).toBeGreaterThan(1080); expect(r.wait[2]).toBeLessThan(1140);
  expect(r.centre).toEqual([true, true]); expect(r.edge[0]).toBe(1); expect(r.edge[1]).toBe(0); expect(r.edge[2]).toBe(0); expect(r.edge[3]).toBe(1);
  expect(r.two).toEqual([3, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 3]);
  [2600, 450, 450, 1700, 450, 450, 1700].forEach((ms, i) => expect(Math.abs(r.gap2[i] - ms), 'ช่องไฟที่ ' + i).toBeLessThan(40));
  expect(r.left).toBe(0); expect(r.dead).toBe(0); expect(r.reward).toEqual([385, 305, 1, false]); expect(r.respawn).toBe(27);
});

test('เซฟเดิมเลเวล 10 / 14 / 20: เลเวล XP ทองอยู่ครบ หลอด XP ใช้สูตรใหม่', async ({ page }) => {
  for (const [level, need] of [[10, 2403], [14, 4536], [20, 8914]]) {
    const made = await page.evaluate((level) => { const c = /** @type {any} */ (window).__rpgDebug.chars(); Object.assign(c, { level, xp: 123, gold: 456 }); window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('tanot:rpg:save') || '{}').char.level; }, level);
    expect(made).toBe(level); await play(page, 'เล่นต่อ');
    expect(await page.evaluate(() => { const c = /** @type {any} */ (window).__rpgDebug.chars(); return [c.level, c.xp, c.gold, c.xpToNext]; })).toEqual([level, 123, 456, need]);
  }
});
