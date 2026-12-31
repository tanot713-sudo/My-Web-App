// @ts-check
// ฉายาในเกมจริง (G6 PR 5): เซฟเดิมได้ย้อนหลังครั้งเดียว ตัวนับใหม่ ป้ายเหนือหัว หน้าไตเติล — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');
const SHOT = process.env.TITLE_SHOT;

const GEAR = { v: 3, eq: {}, inv: [], stones: { awaken: 4 }, yants: {}, shards: {}, paths: {}, school: { pick: null, nodes: [], open: false, trial: null }, scrolls: { uid: 1, done: 0, best: 0, bag: [] } };
/** เซฟรุ่น 3 แบบที่ main เขียนก่อนมีฉายา @param {any} char @param {any} flags @param {any} [gear] */
const save = (char, flags, gear) => ({ v: 3, savedAt: 1, char: { classId: 'knight', name: 'Tan', level: 7, xp: 9, gold: 1000, skillInit: true, skillLv: {}, skillPoints: 0, x: 400, y: 300, questClaimed: ['q1_hunt'], ...char }, gear: { ...GEAR, ...gear }, story: { flags }, stats: {} });
const SEALED = save({ caveBest: 2, upgBest: 5, matTotal: 500 }, { story_on: true, core_heard: true, ending_seal: true });

/** @param {import('@playwright/test').Page} page @param {any} doc @param {string} [lang] */
async function open(page, doc, lang) {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([d, l]) => { if (l) localStorage.setItem('ome:lang', l); if (!sessionStorage.seeded) { sessionStorage.seeded = '1'; localStorage.setItem('tanot:rpg:save', d); } }, [JSON.stringify(doc), lang || '']);
  await page.goto('/rpg.html?debug=1');
  return errors;
}
/** @param {import('@playwright/test').Page} page */
async function play(page) {
  await page.getByRole('button', { name: /^(เล่นต่อ|Continue)$/ }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
}
const hero = (/** @type {import('@playwright/test').Page} */ page) => page.evaluate(() => { const c = /** @type {any} */ (window).__rpgDebug.chars(); return { titles: c.titles, title: c.title, gold: c.gold, awaken: c.gear.stones.awaken, xp: c.xp, counts: c.counts, flags: c.story.flags, claimed: c.questClaimed }; });
const stored = (/** @type {import('@playwright/test').Page} */ page) => page.evaluate(() => JSON.parse(/** @type {string} */ (localStorage.getItem('tanot:rpg:save'))));

test('เซฟที่ผนึกแล้วได้ Core Sealer ทันที ของขวัญครั้งเดียว · โหลดซ้ำไม่เพิ่ม · สวมแล้วขึ้นเหนือหัวและหน้าไตเติล', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await open(page, SEALED);
  await expect(page.locator('.rt-worn')).toHaveCount(0);
  await play(page);
  const want = ['core_sealer', 'below_mountain', 'heavy_bag', 'hammer_friend'];
  await expect.poll(async () => (await hero(page)).titles).toEqual(want);
  const a = await hero(page); expect(a).toMatchObject({ title: null, gold: 1200, awaken: 6, xp: 9, flags: SEALED.story.flags, claimed: ['q1_hunt'] });
  expect((await stored(page)).char.titles).toEqual(want); // เขียนลงเซฟพร้อมของขวัญทันที
  expect((await stored(page)).char.gold).toBe(1200);
  await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).__rpgDebug.scene().children.list.some((/** @type {any} */ o) => o.type === 'Text' && o.alpha === 1 && o.text === '🏆 ได้ฉายาใหม่ 4 อัน'))).toBe(true); // ไม่ถูกข้อความสภาพอากาศทับ
  const label = () => page.evaluate(() => { const D = /** @type {any} */ (window).__rpgDebug, o = D.titles.label(), b = o.getBounds(); return { text: o.text, bottom: Math.round(b.bottom - o.y) }; });
  const bare = await label(); expect(bare.text).toBe('Lv.7');
  // เมนู Esc → ฉายา → สวม
  await page.keyboard.press('Escape');
  const at = await page.evaluate(() => { const sc = /** @type {any} */ (window).__rpgDebug.scene(), t = sc.children.list.find((/** @type {any} */ o) => o.type === 'Text' && o.visible && o.depth >= 300000 && o.text === '🏅 ฉายา'), c = sc.game.canvas.getBoundingClientRect(), k = c.width / sc.scale.width; return [c.left + t.x * k, c.top + t.y * k]; });
  if (SHOT) await page.screenshot({ path: path.join(SHOT, 'desk-menu.png') });
  await page.mouse.click(at[0], at[1]);
  const win = page.locator('.tl-win.open'); await expect(win.locator('.hw-row')).toHaveCount(30); await expect(win.locator('.hw-side')).toHaveText('4/30');
  await expect(win.locator('.hw-row button')).toHaveCount(4);
  await win.locator('[data-id="core_sealer"] button').click(); await expect(win.locator('[data-id="core_sealer"] button')).toHaveText('ถอด');
  if (SHOT) await page.screenshot({ path: path.join(SHOT, 'desk-win.png') });
  await win.locator('[data-id="below_mountain"] button').click(); await expect(win.locator('.hw-row.on')).toHaveCount(1); // สวมได้ครั้งละ 1
  await win.locator('[data-id="below_mountain"] button').click(); expect((await hero(page)).title).toBe(null);
  await win.locator('[data-id="core_sealer"] button').click(); await page.keyboard.press('Escape'); await expect(win).toHaveCount(0);
  await expect.poll(async () => (await label()).text).toBe('Core Sealer\nLv.7');
  expect(Math.abs((await label()).bottom - bare.bottom)).toBeLessThanOrEqual(3); // บรรทัดเลเวลไม่เลื่อนลงทับตัว
  if (SHOT) await page.screenshot({ path: path.join(SHOT, 'desk-head.png') });
  for (let i = 0; i < 2; i++) {
    await page.reload(); await expect(page.locator('.rt-worn')).toHaveText('Core Sealer');
    if (SHOT && !i) await page.screenshot({ path: path.join(SHOT, 'desk-title.png') });
    await play(page); await page.waitForTimeout(1500);
    expect(await hero(page)).toMatchObject({ titles: want, title: 'core_sealer', gold: 1200, awaken: 6, xp: 9 });
  }
  expect(errors).toEqual([]);
});

test('กระเป๋าไอเทมเต็มก็ได้หินครบ และของในกระเป๋าไม่หาย', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await open(page, save({ upgBest: 5 }, {}));
  await page.addScriptTag({ url: '/rpg-core.js' });
  const size = await page.evaluate(() => { const P = /** @type {any} */ (window).RpgCore, d = JSON.parse(/** @type {string} */ (localStorage.getItem('tanot:rpg:save'))); d.gear.inv = Array.from({ length: P.BAG_SIZE }, () => P.makeItem('sword', 1, 'normal')); localStorage.setItem('tanot:rpg:save', JSON.stringify(d)); return P.BAG_SIZE; });
  await play(page); await expect.poll(async () => (await hero(page)).titles).toEqual(['hammer_friend']);
  expect((await hero(page)).awaken).toBe(6); expect(await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.gear().inv.length)).toBe(size);
  expect(errors).toEqual([]);
});

test('ตัวนับใหม่เริ่มจาก 0: หีบนอกเส้นทาง ค่าย และมอนกลางคืน นับถูกที่และไม่นับซ้ำ', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await open(page, save({}, {})); await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug, c = D.chars(), out = /** @type {any} */ ({ start: c.counts }), n = () => ({ chest: 0, camp: 0, night: 0, ...c.counts });
    D.scene().scene.pause(); c.hp = 1e6;
    const kill = (/** @type {any} */ m) => { m.hp = 1; m.alive = true; D.applyDamage({ type: 'monster', ref: m }, 1e6, 't'); return !m.alive; };
    const ms = D.monsters(), wild = ms.find((/** @type {any} */ m) => m.camp == null && !m.boss && !m.dungeon && !m.map), inside = ms.find((/** @type {any} */ m) => m.dungeon && !m.boss);
    D.hour(12); kill(wild); out.day = n(); D.hour(22); kill(wild); out.night = n(); kill(inside); out.cave = n(); D.hour(12);
    const ch = D.worldChests(), i = ch.findIndex((/** @type {any} */ x) => !x.camp), j = ch.findIndex((/** @type {any} */ x) => x.camp);
    D.openChest(i); D.openChest(i); out.chest = n();
    // ค่าย = รังมอน: ต้องทั้งพังรังและล้มครบฝูง ลำดับไหนก็ได้ รอบละครั้ง
    const cp = ch[j].camp, smash = (/** @type {any} */ x) => D.applyDamage({ type: 'nest', ref: x }, 1e9, 't', true);
    cp.mons.forEach(kill); out.packOnly = n(); smash(cp); out.nestLast = n(); kill(cp.mons[0]); out.campAgain = n();
    D.openChest(j); out.campChest = n();
    const last = D.nests()[21]; smash(last); last.mons.slice(0, 4).forEach(kill); out.pack4 = n(); kill(last.mons[4]); out.packLast = n();
    return out;
  });
  const z = { chest: 0, camp: 0, night: 0 };
  expect(r).toEqual({ start: {}, day: z, night: { ...z, night: 1 }, cave: { ...z, night: 1 }, chest: { chest: 1, camp: 0, night: 1 }, packOnly: { chest: 1, camp: 0, night: 1 }, nestLast: { chest: 1, camp: 1, night: 1 }, campAgain: { chest: 1, camp: 1, night: 1 }, campChest: { chest: 1, camp: 1, night: 1 }, pack4: { chest: 1, camp: 1, night: 1 }, packLast: { chest: 1, camp: 2, night: 1 } });
  // ถึงเป้าแล้วได้ฉายา และตัวนับอยู่ในเซฟ
  await page.evaluate(() => { const D = /** @type {any} */ (window).__rpgDebug; Object.assign(D.chars().counts, { chest: 30, camp: 12, night: 200 }); D.titles.check(); });
  expect((await hero(page)).titles).toEqual(['lid_lifter', 'campfire_killer', 'night_walker']); expect((await stored(page)).char.counts).toEqual({ chest: 30, camp: 12, night: 200 });
  expect(errors).toEqual([]);
});

test('เซฟเดิมที่ปลดศิลา 6 แห่ง: ศิลาอยู่ครบ แสดง 6/9 · 8 แห่งยังไม่ได้ Waymark Runner ครบ 9 จึงได้', async ({ page }) => {
  test.setTimeout(90000);
  const six = { wp_swamp: true, wp_badlands: true, wp_volcano: true, wp_frost: true, wp_wastes: true, wp_abyss: true };
  const errors = await open(page, save({ waypoints: six }, {})); await play(page);
  const add = (/** @type {string[]} */ ids) => page.evaluate((l) => { const D = /** @type {any} */ (window).__rpgDebug, c = D.chars(); l.forEach((k) => { c.waypoints[k] = true; }); D.titles.check(); return { ways: Object.keys(c.waypoints).length, titles: c.titles, gold: c.gold }; }, ids);
  expect(await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.chars().waypoints)).toEqual(six);
  expect(await add([])).toEqual({ ways: 6, titles: [], gold: 1000 });
  await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.titles.open()); const row = page.locator('.tl-win.open [data-id="waymark_runner"]');
  await expect(row.locator('.e')).toHaveText('6/9'); await expect(row).toContainText('ปลดศิลาเดินทางครบ 9');
  expect(await add(['wp_deep', 'wp_dune'])).toEqual({ ways: 8, titles: [], gold: 1000 });
  expect(await add(['wp_fen'])).toEqual({ ways: 9, titles: ['waymark_runner'], gold: 1200 });
  expect(Object.keys((await stored(page)).char.waypoints)).toHaveLength(9);
  expect(errors).toEqual([]);
});

for (const lang of ['th', 'en']) test.describe('จอ iPhone 844×390 ' + lang, () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test('เปิดจากเมนู เลื่อนถึงท้าย ไม่ล้น ปุ่มกดได้ · ฉายายาวที่สุดไม่ล้นหน้าไตเติล', async ({ page }) => {
    test.setTimeout(120000);
    const errors = await open(page, save({ caveBest: 2, upgBest: 5, matTotal: 700, counts: { chest: 7, camp: 3, night: 150 }, titles: ['three_lands'], title: 'three_lands' }, { ending_use: true, arc2_done: true }), lang);
    const card = page.locator('#rpg-start .card'); await expect(card.locator('.rt-worn')).toHaveText('Challenger of Three Lands');
    if (SHOT) { await page.waitForTimeout(1800); await page.screenshot({ path: path.join(SHOT, `touch-title-${lang}.png`) }); }
    const fit = () => card.evaluate((e) => { const b = e.getBoundingClientRect(), t = /** @type {Element} */ (e.querySelector('.rt-worn')); return { in: b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth, cut: t.scrollWidth - t.clientWidth }; });
    await expect.poll(fit).toEqual({ in: true, cut: 0 }); // การ์ดเลื่อนเข้าฉากก่อน
    await play(page); await expect.poll(async () => (await hero(page)).titles.length).toBe(5);
    if (SHOT) await page.screenshot({ path: path.join(SHOT, `touch-head-${lang}.png`) });
    await page.locator('#t-menu').tap(); if (SHOT) await page.screenshot({ path: path.join(SHOT, `touch-menu-${lang}.png`) });
    await page.locator('#t-sheet [data-k="title"]').tap();
    const win = page.locator('.tl-win.open'); await expect(win.locator('.hw-row')).toHaveCount(30);
    await expect(win.locator('[data-id="night_walker"] .e')).toHaveText('150/200');
    if (SHOT) await page.screenshot({ path: path.join(SHOT, `touch-win-${lang}.png`) });
    const m = await win.evaluate((e) => {
      const thai = /[ก-๙]/.test(e.innerText + e.getAttribute('aria-label')), btn = [...e.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
      const font = Math.min(...[...e.querySelectorAll('.hw-row *, .hw-sec')].map((x) => parseFloat(getComputedStyle(x).fontSize)));
      const s = /** @type {HTMLElement} */ (e.querySelector('.hw-body')); s.scrollTop = 1e6; const last = /** @type {Element} */ (e.querySelector('[data-id="second_footprint"]')).getBoundingClientRect();
      return { thai, wide: Math.max(e.scrollWidth - e.clientWidth, s.scrollWidth - s.clientWidth), cut: [...e.querySelectorAll('.g, small, button')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').length, btn: Math.min(...btn.map((r) => Math.min(r.width, r.height))), font, last: last.bottom <= Math.min(innerHeight, s.getBoundingClientRect().bottom) };
    });
    expect(m).toMatchObject({ thai: lang === 'th', cut: 0, last: true }); expect(m.wide).toBeLessThanOrEqual(0); expect(m.btn).toBeGreaterThanOrEqual(44); expect(m.font).toBeGreaterThanOrEqual(13);
    if (SHOT) await page.screenshot({ path: path.join(SHOT, `touch-end-${lang}.png`) });
    await win.locator('[data-id="core_bearer"] button').tap(); expect((await hero(page)).title).toBe('core_bearer');
    await win.locator('[data-k=close]').tap(); await expect(win).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
