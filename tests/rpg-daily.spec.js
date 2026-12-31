// @ts-check
// ป้ายรายวัน 4 แบบ และ Echo of the Week ในเกมจริง — Phaser จริง เดินเฟรมเองด้วย fixtures/rpg-driver.js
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
    const w = /** @type {any} */ (window), T = w.T, D = T.D, Q = w.RpgQuests; D.recalc(); D.chars().level = 4; D.chars().gold = 0;
    const texts = () => T.scene.children.list.concat(D.parked()).filter((/** @type {any} */ o) => o.type === 'Text' && o.visible);
    const X = w.X = {
      set: (/** @type {string[]} */ kinds) => { D.chars().bounty = { day: Q.dayOf(Date.now()), kinds, prog: {}, claimed: [] }; return Q.dailyList(D.chars().bounty, D.chars().level); },
      prog: () => ({ ...D.chars().bounty.prog }),
      kill: (/** @type {any} */ m) => { m.alive = true; m.hp = 1; D.applyDamage({ type: 'monster', ref: m }, 9, 't', false); },
      wild: (/** @type {string} */ kind) => D.monsters().find((/** @type {any} */ m) => !m.boss && !m.dungeon && m.camp == null && m.kind === kind && !m.fixed),
      // แผงป้าย: กดปุ่มที่ข้อความตรง → ข้อความ หรือ null
      press: (/** @type {string} */ re) => { const t = texts().find((/** @type {any} */ o) => o.depth >= 300000 && new RegExp(re).test(o.text)); if (!t) return null; const hit = T.scene.children.list.find((/** @type {any} */ o) => o.input && o.input.enabled && o.type !== 'Text' && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2); if (hit) hit.emit('pointerdown', {}); return hit ? t.text : null; },
      board: () => { D.panels.bounty(); return texts().filter((/** @type {any} */ o) => o.depth >= 300000).map((/** @type {any} */ o) => o.text); },
      close: () => { D.panels.close(); T.run(100); },
      hud: () => { T.run(700, 50); return texts().map((/** @type {any} */ o) => o.text).filter((/** @type {string} */ s) => /^(📋|👑 Echo)/.test(s)); },
      boss: (/** @type {string} */ k) => D.monsters().find((/** @type {any} */ m) => m.boss && !m.dungeon && (m.bossKey || m.kind) === k),
    };
    X.close();
  });
});
test.afterEach(() => { expect(errors).toEqual([]); });

test('เก็บ สำรวจ หลอม: นับจากการเล่นจริง รับรางวัลได้ใบละครั้ง ครบ 3 ใบได้ Infusion Stone 1 ก้อน', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), T = w.T, D = T.D, X = w.X, C = D.chars, out = /** @type {any} */ ({}), G = D.gear();
    const L = X.set(['gather', 'scout', 'refine']); out.need = L.map((/** @type {any} */ x) => x.n);
    X.kill(X.wild(L[0].kind)); out.kill = X.prog(); // Math.random = 0.5 → ได้วัตถุดิบ 1 ชิ้น
    for (let i = 0; i < 12; i++) X.kill(X.wild(L[0].kind)); out.gather = X.prog()[0];
    D.openChest(D.worldChests().findIndex((/** @type {any} */ c) => !c.camp)); out.chest = X.prog()[1];
    const n = D.nests()[0]; n.mons.forEach(X.kill); out.pack = X.prog()[1]; D.applyDamage({ type: 'nest', ref: n }, 1e6, 't', true); out.camp = X.prog()[1]; // ล้มฝูงอย่างเดียวยังไม่นับ ต้องพังรังด้วย
    // หินหลอม 3 ก้อนผ่านหน้าต่างกระเป๋า
    G.inv.length = 0; for (let i = 0; i < 3; i++) G.inv.push(w.RpgCore.makeItem('sword', 3, 'normal')); G.stones = { awaken: 3 };
    const click = (/** @type {string} */ k) => /** @type {any} */ (document.querySelector(`.rpg-win [data-k="${k}"]`)).click();
    window.dispatchEvent(new KeyboardEvent('keydown', /** @type {any} */ ({ code: 'KeyI', key: 'i', bubbles: true }))); out.refine = [];
    for (let i = 0; i < 3; i++) { click('bag:' + i); click('stone:awaken'); out.refine.push(X.prog()[2]); } click('close');
    // รับรางวัล: วัตถุดิบจากรางวัลไม่นับเป็นการเก็บ
    const mats = () => Object.values(C().materials).reduce((/** @type {any} */ a, /** @type {any} */ b) => a + b, 0), m0 = mats(); C().gold = 0; out.claims = [];
    X.board(); for (let i = 0; i < 3; i++) { out.claims.push(!!X.press('รับรางวัล$')); out.stone = out.stone || []; out.stone.push(G.stones.fill || 0); } out.again = X.press('รับรางวัล$'); X.close();
    out.gold = C().gold; out.want = L.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.gold, 0); out.mats = mats() - m0; out.wantMats = L.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.mat, 0); out.claimed = C().bounty.claimed.slice().sort();
    return out;
  });
  expect(r.kill).toEqual({ 0: 1 }); expect(r.gather).toBe(r.need[0]); expect([r.chest, r.pack, r.camp]).toEqual([1, 1, 2]); expect(r.refine).toEqual([1, 2, 3]);
  expect(r.claims).toEqual([true, true, true]); expect(r.stone).toEqual([0, 0, 1]); expect(r.again).toBe(null);
  expect(r.gold).toBeGreaterThanOrEqual(r.want); expect(r.mats).toBe(r.wantMats); expect(r.claimed).toEqual([0, 1, 2]);
});

test('ใบล่าและแถบเควสต์: ล่าตรงชนิดเท่านั้น แถบบอกแบบของใบที่ค้าง · วัตถุดิบจากรางวัลไม่ดันใบเก็บ', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), D = w.T.D, X = w.X, out = /** @type {any} */ ({}), L = X.set(['hunt', 'gather', 'scout']);
    X.kill(X.wild(L[1].kind)); out.other = X.prog()[0] || 0; for (let i = 0; i < L[0].n + 2; i++) X.kill(X.wild(L[0].kind)); out.hunt = X.prog()[0] === L[0].n; out.hud = X.hud();
    const g = X.prog()[1]; D.chars().bounty.prog = { ...X.prog() }; X.board(); X.press('รับรางวัล$'); X.close(); out.same = X.prog()[1] === g; out.next = X.hud(); return out;
  });
  expect(r.other).toBe(0); expect(r.hunt).toBe(true); expect(r.hud[0]).toMatch(/^📋 ล่า /); expect(r.same).toBe(true); expect(r.next[0]).toMatch(/^📋 เก็บ /);
});

test('Echo of the Week: รับแล้วบอสเลือด ×1.5 ดาเมจ ×1.2 จนกว่าจะปราบ · รางวัลครั้งเดียว · หลังจากนั้นปกติ', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), T = w.T, D = T.D, X = w.X, C = D.chars, G = D.gear(), out = /** @type {any} */ ({}); X.set(['hunt', 'gather', 'scout']);
    const b = X.boss('pret'), hp = b.maxHp, raw = D.monRaw(b); b.hp = b.maxHp / 2;
    X.board(); out.saved = { ...C().weekly }; out.take = X.press('^👑 Echo of the Week'); out.up = [b.maxHp / hp, b.hp / b.maxHp, D.monRaw(b) / raw]; out.twice = X.press('^👑 Echo of the Week'); X.close();
    out.hud = X.hud().length; D.respawn(b); out.respawn = [b.maxHp / hp, b.hp === b.maxHp];
    G.stones = {}; G.yants = {}; C().gold = 0; C().level = 4; C().counts = { chest: 3 };
    const other = X.boss('kumbhan'); X.kill(other); out.other = [G.stones.strip || 0, C().weekly.done];
    G.stones = {}; const g0 = C().gold, lv = C().level; X.kill(b); out.done = [C().weekly.taken, C().weekly.done, G.stones.strip >= 1, C().counts, C().gold - g0 >= 60 * lv];
    out.yant = Object.keys(G.yants).filter((k) => /^ye_[a-z]+:1$/.test(k)).length; out.back = [b.maxHp / hp, D.monRaw(b) / D.monRaw({ ...b, echo: 0 })];
    D.respawn(b); const s = G.stones.strip; w.RpgCore.setRng(() => 0.99); C().counts = { echo: 1 }; X.kill(b); out.again = C().counts.echo;
    // ฉายา Echo Listener: ครั้งที่ 3 ยังไม่ได้ ครั้งที่ 4 ได้พร้อม Severing Stone 1 ครั้งเดียว
    C().titles = []; C().counts = { echo: 3 }; D.titles.check(); out.t3 = C().titles.includes('echo_listener');
    C().weekly = { ...C().weekly, taken: true, done: false }; D.echo(); D.respawn(b); X.kill(b); const s4 = G.stones.strip || 0; D.titles.check(); D.titles.check();
    out.t4 = [C().counts.echo, C().titles.filter((/** @type {string} */ t) => t === 'echo_listener').length, (G.stones.strip || 0) - s4];
    X.board(); out.row = X.press('^👑 Echo of the Week'); X.close();
    return out;
  });
  expect(r.saved).toMatchObject({ boss: 'pret', taken: false, done: false }); expect(r.take).toContain('Pret Lord');
  expect(r.up[0]).toBeCloseTo(1.5, 1); expect(r.up[1]).toBeCloseTo(0.5, 1); expect(r.up[2]).toBeGreaterThan(1.1); expect(r.up[2]).toBeLessThan(1.3); expect(r.twice).toBe(null);
  expect(r.respawn[0]).toBeCloseTo(1.5, 1); expect(r.respawn[1]).toBe(true); expect(r.other[1]).toBe(false);
  expect(r.done).toMatchObject([true, true, true, { chest: 3, echo: 1 }, true]); /* กลางคืนมีตัวนับ night เพิ่ม */ expect(r.yant).toBeGreaterThanOrEqual(1); expect(r.back).toEqual([1, 1]); expect(r.again).toBe(1); expect(r.t3).toBe(false); expect(r.t4).toEqual([4, 1, 1]); expect(r.row).toBe(null);
});

test('โหลดเซฟที่รับ Echo ค้างไว้: สัปดาห์เดิมบอสยังแรงขึ้น · ขึ้นสัปดาห์ใหม่กลับเป็นปกติและรับใบใหม่ได้', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), D = w.T.D, X = w.X, C = D.chars, Q = w.RpgQuests, wk = Q.weekOf(Date.now()), b = X.boss('pret'), hp = b.maxHp, out = /** @type {any} */ ({});
    C().weekly = { week: wk, boss: 'pret', taken: true, done: false }; D.echo(); out.on = b.maxHp / hp;
    C().weekly = { week: wk - 1, boss: 'pret', taken: true, done: false }; D.echo(); out.off = b.maxHp / hp;
    X.board(); out.fresh = [C().weekly.week === wk, C().weekly.taken, !!X.press('^👑 Echo of the Week')]; X.close(); return out;
  });
  expect(r.on).toBeCloseTo(1.5, 1); expect(r.off).toBe(1); expect(r.fresh).toEqual([true, false, true]);
});

test('ขึ้นสัปดาห์ใหม่ขณะบอสยังแรงขึ้นค้างอยู่: เปิดป้ายแล้วบอสกลับเป็นปกติ ปราบโดยไม่รับใบ = ไม่ได้รางวัลสัปดาห์ใหม่', async ({ page }) => {
  const r = await page.evaluate(() => {
    const w = /** @type {any} */ (window), D = w.T.D, X = w.X, C = D.chars, G = D.gear(), wk = w.RpgQuests.weekOf(Date.now()), b = X.boss('pret'), hp = b.maxHp, out = /** @type {any} */ ({});
    C().weekly = { week: wk, boss: 'pret', taken: true, done: false }; D.echo(); out.on = b.maxHp / hp;
    C().weekly = { week: wk - 1, boss: 'pret', taken: true, done: false }; X.board(); X.close(); out.off = b.maxHp / hp; // เวลาข้ามสัปดาห์ระหว่างเล่น แล้วเปิดป้าย
    G.stones = {}; C().counts = {}; X.kill(b); out.paid = [C().counts.echo || 0, C().weekly.week === wk, C().weekly.taken, C().weekly.done]; return out;
  });
  expect(r.on).toBeCloseTo(1.5, 1); expect(r.off).toBe(1); expect(r.paid).toEqual([0, true, false, false]);
});
