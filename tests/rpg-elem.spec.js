// @ts-check
// ธาตุสิบธาตุ (T1): เซฟเดิม 4 แบบผลต่อสู้เท่าโค้ดก่อนมีธาตุ · ตี/รับคูณตามธาตุ ไม่คูณซ้ำ · ตัวเลขลอย ไอคอนบน HUD และของดรอป — Phaser จริง เดินเฟรมเอง
const { test, expect } = require('@playwright/test');
const path = require('path');
const FIX = require('./fixtures/rpg-save-elem.json');
const file = (/** @type {string} */ f) => path.join(__dirname, 'fixtures', f);

/** @type {string[]} */
let errors = [];
/** @param {import('@playwright/test').Page} page @param {any} save @param {string} [lang] */
async function open(page, save, lang) {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([d, l]) => { localStorage.setItem('ome:lang', l); localStorage.setItem('tanot:rpg:save', d); }, [JSON.stringify(save), lang || 'th']);
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: /^(เล่นต่อ|Continue)$/ }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: file('rpg-elem-probe.js') });
  await page.addScriptTag({ path: file('rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready, null, { timeout: 45000 });
}
test.afterEach(() => { expect(errors).toEqual([]); });

test.describe('จอคอม', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  for (const k of Object.keys(FIX.saves)) test('เซฟเดิม ' + k + ': ของ ทอง เควสต์ ปุ่มสกิล ดาเมจที่ตีและรับ เท่าโค้ดก่อนมีธาตุ', async ({ page }) => {
    test.setTimeout(90000);
    await open(page, FIX.saves[k]);
    const got = await page.evaluate(() => { const w = /** @type {any} */ (window), r = w.probe(); for (const z in w.RpgLand.ZONES) { delete r.deal[z]; delete r.raw[z]; } return r; }); // เขตที่เพิ่มทีหลัง (TM) ไม่มีในค่าที่วัดไว้ ตัดออก เขตเดิมต้องเท่าเดิมทุกตัว
    expect(got).toEqual(FIX.expect[k]);
  });

  test('ตีและรับตามธาตุ · ช่องทางที่ลดครึ่งแล้วไม่ลดซ้ำ · ไหม้ไม่คูณซ้ำ · ตัวเลขลอยมีลูกศร · เซฟแล้วธาตุยังอยู่ · เกิดใหม่ธาตุเดิม', async ({ page }) => {
    await open(page, FIX.saves.fresh);
    const r = await page.evaluate(() => {
      const w = /** @type {any} */ (window), T = w.T, D = T.D, P = w.RpgCore, c = D.chars(), G = c.gear, out = /** @type {any} */ ({});
      const world = D.monsters().filter((/** @type {any} */ m) => !m.area), of = (/** @type {string} */ e) => world.find((/** @type {any} */ m) => m.elem === e && !m.boss), boss = (/** @type {string} */ k) => world.find((/** @type {any} */ m) => m.bossKey === k);
      out.bosses = Object.fromEntries(['swamp', 'badlands', 'volcano', 'frost', 'wastes', 'abyss'].map((k) => [k, boss(k).elem]));
      out.plain = D.monsters().filter((/** @type {any} */ m) => m.area || ['start', 'snow', 'desert'].includes(D.pocketAt(m.homeX, m.homeY) || D.biomeAt(m.homeX, m.homeY))).every((/** @type {any} */ m) => !m.elem);
      const S = D.scene(), texts = /** @type {any[]} */ ([]), real = S.add.text; S.add.text = (/** @type {any[]} */ ...a) => { texts.push([a[2], a[3] && a[3].color]); return real.apply(S.add, a); };
      const last = () => texts.filter((t) => /^-?\d/.test(t[0])).pop();
      G.eq = { weapon: P.makeItem('sword', 1, 'normal'), body: P.makeItem('body_ev', 1, 'normal') }; G.eq.body.def = {}; D.recalc(); T.run(300);
      const hit = (/** @type {any} */ m, /** @type {any} */ elem, /** @type {any} */ ch) => { G.eq.weapon.elem = elem; m.alive = true; m.rar = { ...m.rar, dtype: null, dmg: 1, regen: 0 }; m.hp = m.maxHp = 1e6; m.ail = null; m.stunBar = 0; m.stunUntil = 0; D.ctx(ch, 0); D.applyDamage({ type: 'monster', ref: m }, 100, 't'); D.ctx(null, null); return [1e6 - m.hp, last()]; };
      const fire = of('fire'); out.water = hit(fire, 'water', null); out.same = hit(fire, 'fire', null); out.other = hit(fire, 'wind', null); out.none = hit(fire, undefined, null);
      const own = P.monsterDamageType('volcano', fire.kind), vol = world.find((/** @type {any} */ m) => m.elem === 'fire' && m.kind === 'kochasi'); out.own = own; out.half = hit(vol, 'fire', 'fire')[0]; out.halfUp = hit(vol, 'water', 'fire')[0]; out.nestElem = D.nests().some((/** @type {any} */ n) => 'elem' in n);
      // ไหม้ที่ติดจากฮิตที่คูณธาตุแล้ว: แต่ละครั้งเท่าดาเมจที่เก็บไว้พอดี
      hit(of('fire'), 'water', null); fire.ail = { bleed: { until: T.now() + 5000, dps: 40, next: T.now() } }; fire.isMoving = false; fire.stunUntil = T.now() + 1e6; fire.stunBar = 0; fire.crushUntil = 0; D.tp(fire.x - 1.3, fire.y); G.eq.weapon.elem = 'water'; texts.length = 0; const h0 = fire.hp; T.run(60); out.dot = [h0 - fire.hp, last()];
      // รับ: เกราะธาตุเดียวกับมอนเจ็บน้อยลง ตรงข้ามเจ็บขึ้น · ผ่านท่าทุบจริง
      const take = (/** @type {any} */ body) => { G.eq.body.elem = body; c.hp = c.maxHp = 1e5; T.m = fire; fire.ail = null; fire.alive = true; fire.hp = fire.maxHp = 1e6; fire.stunUntil = 0; fire.nextAtk = 1e18; fire.boss = false; T.run(2500, 50); D.tp(fire.x - 1, fire.y); c.hp = 1e5; texts.length = 0; D.telegraph(fire, 'slam'); T.run(1000); return [1e5 - c.hp, last()]; };
      for (const m of D.monsters()) if (m !== fire) { m.alive = false; m.respawnAt = 1e18; }
      out.tNone = take(undefined); out.tSame = take('fire'); out.tOpp = take('water');
      // ดรอป: เขตน้ำได้น้ำ เขตแรกไม่ได้
      P.setRng(() => 0.2); const drop = (/** @type {any} */ m) => { const n = D.groundLoot.length; m.rar = { ...m.rar, rarity: 'rare' }; D.gearDrop(m); return D.groundLoot.slice(n).filter((/** @type {any} */ g) => g.pay.item).map((/** @type {any} */ g) => [g.pay.item.slot, g.pay.item.elem]); };
      out.drop = [drop(of('water')), drop(world.find((/** @type {any} */ m) => !m.elem && !m.boss))];
      const wild = world.filter((/** @type {any} */ m) => m.sid != null).slice(0, 120); wild.forEach((/** @type {any} */ m) => { m.alive = false; D.respawn(m); });
      out.back = wild.every((/** @type {any} */ m) => m.elem === P.BALANCE.zones[D.pocketAt(m.homeX, m.homeY) || D.biomeAt(m.homeX, m.homeY)].elem);
      G.eq.weapon.elem = 'dark'; window.dispatchEvent(new Event('pagehide')); out.saved = JSON.parse(localStorage.getItem('tanot:rpg:save') || '{}').gear.eq.weapon.elem;
      return out;
    });
    expect(r.bosses).toEqual({ swamp: 'water', badlands: 'rock', volcano: 'fire', frost: 'light', wastes: 'machine', abyss: 'dark' }); expect(r.plain).toBe(true); expect(r.nestElem).toBe(false);
    expect(r.water).toEqual([125, ['-125▲', '#ffe27a']]); expect(r.same).toEqual([75, ['-75▼', '#aab2bd']]);
    expect(r.other).toEqual([100, ['-100', '#fbbf24']]); expect(r.none).toEqual(r.other);
    expect([r.half, r.halfUp]).toEqual([50, 63]); // ไฟใส่มอนไฟ: ครึ่งเดียว ไม่ใช่ 38 · อาวุธน้ำยังได้เปรียบ
    expect(r.dot[0]).toBe(40); expect(r.dot[1][0]).toBe('-40');
    expect(r.tNone[0]).toBeGreaterThan(20); expect(Math.abs(r.tSame[0] - r.tNone[0] * 0.75)).toBeLessThanOrEqual(1); expect(Math.abs(r.tOpp[0] - r.tNone[0] * 1.25)).toBeLessThanOrEqual(1);
    expect(r.tNone[1][0]).toMatch(/^-\d+$/); expect(r.tSame[1]).toEqual(['-' + r.tSame[0] + '▲', '#ffe27a']); expect(r.tOpp[1]).toEqual(['-' + r.tOpp[0] + '▼', '#aab2bd']);
    expect(r.drop[0].length).toBeGreaterThan(0); for (const [slot, e] of r.drop[0]) expect(e).toBe(slot === 'weapon' || slot === 'body' ? 'water' : undefined); for (const [, e] of r.drop[1]) expect(e).toBeUndefined();
    expect(r.back).toBe(true); expect(r.saved).toBe('dark');
  });
});

test.describe('มือถือแนวนอน', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  for (const [lang, want, line] of [['th', 'ธาตุไฟ', 'ธาตุน้ำ'], ['en', 'Fire element', 'Water element']]) test(lang + ': ไอคอนธาตุข้างชื่อเป้าไม่ทับปุ่มใด · มอนไร้ธาตุไม่มีไอคอน · กระเป๋าบอกธาตุของชิ้น', async ({ page }) => {
    await open(page, FIX.saves.all, lang);
    const shot = async (/** @type {string} */ n) => { if (process.env.LANG_SHOT) await page.screenshot({ path: `${process.env.LANG_SHOT}/elem-${lang}-${n}.png` }); };
    const aim = (/** @type {string} */ e) => page.evaluate((el) => {
      const T = /** @type {any} */ (window).T, D = T.D, m = D.monsters().find((/** @type {any} */ q) => !q.area && !q.boss && (q.elem || '') === el); D.tp(m.homeX, m.homeY); T.m = m; T.target(1.2, 0); m.rar = { ...m.rar, rarity: 'rare', names: ['', '', ''].map(() => /** @type {any} */ (window).RpgCore.MON_MODS[1].name) }; D.chars().gear.eq.weapon.elem = 'water'; T.run(200); D.applyDamage({ type: 'monster', ref: m }, 100, 't'); T.run(160);
    }, e);
    await aim('fire');
    const ico = page.locator('.h-tgt .n > i').first(); await expect(ico).toHaveAttribute('aria-label', want); await expect(ico.locator('svg')).toHaveAttribute('data-elem', 'fire');
    const hit = await page.evaluate(() => {
      const r = (/** @type {Element} */ e) => e.getBoundingClientRect(), i = r(/** @type {Element} */ (document.querySelector('.h-tgt .n > i'))), row = [...(/** @type {Element} */ (document.querySelector('.h-tgt .n'))).children].map(r), map = r(/** @type {Element} */ (document.querySelector('.h-map')));
      const over = [...document.querySelectorAll('button,[role="button"]')].filter((b) => { const q = r(b); return q.width && q.left < i.right && q.right > i.left && q.top < i.bottom && q.bottom > i.top; }).map((b) => b.className);
      return { w: i.width, h: i.height, over, left: row[0].left, right: row[row.length - 1].right, map: map.left };
    });
    expect(hit.w).toBeGreaterThanOrEqual(14); expect(hit.h).toBeGreaterThanOrEqual(14); expect(hit.over).toEqual([]); expect(hit.left).toBeGreaterThan(240); expect(hit.right).toBeLessThan(hit.map);
    await shot('hud'); await aim(''); await expect(ico).toHaveCount(0);
    await page.evaluate(() => { const w = /** @type {any} */ (window); w.__rpgDebug.gear().eq.weapon.elem = 'water'; });
    await page.locator('#t-menu').tap(); await page.locator('#t-sheet [data-k="bag"]').tap(); await expect(page.locator('.rpg-win.open')).toHaveCount(1);
    await page.locator('.rpg-win [data-k="eq:weapon"]').click();
    const mods = page.locator('.rpg-win .mods .elem'); await expect(mods).toHaveText(line); await expect(mods.locator('svg')).toHaveAttribute('data-elem', 'water'); await shot('bag');
    await page.locator('.rpg-win [data-k="eq:body"]').click(); await expect(mods).toHaveCount(0);
  });
});
