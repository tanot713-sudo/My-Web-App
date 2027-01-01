// @ts-check
// ป้ายในฉากไม่แย่งสายตาจากโมเดล: ชื่อขึ้นเมื่อเข้าใกล้ แถบเลือดเฉพาะตัวที่เจ็บ ข้อความอากาศรอสู้จบ คำพูดบอสไม่เข้าใต้แผนที่เล็ก
const { test, expect } = require('@playwright/test');
const SAVE = { v: 3, savedAt: 1, char: { classId: 'knight', name: 'Tan', level: 7, xp: 9, gold: 1000, skillInit: true, skillLv: {}, skillPoints: 0, x: 5.6, y: 24.4, questClaimed: ['q1_hunt'] }, gear: { v: 3, eq: {}, inv: [], stones: {}, yants: {}, shards: {}, paths: {}, school: { pick: null, nodes: [], open: false, trial: null }, scrolls: { uid: 1, done: 0, best: 0, bag: [] } }, story: { flags: { story_on: true, core_heard: true } }, stats: {} };
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

const NAMES = { th: { altar: 'ศิลาแผนที่', rare: ['หนังหิน', 'อสนี', 'ฟื้นกาย'] }, en: { altar: 'Map Shrine', rare: ['Rockhide', 'Thunderous', 'Renewing'] } };
for (const lang of /** @type {('th'|'en')[]} */ (['th', 'en'])) test(lang + ' ชื่อขึ้นเมื่อเข้าใกล้ · แถบเลือดเฉพาะตัวที่เจ็บ · ชื่อมอนแรร์พอดีช่อง · คำพูดบอสหลบแผนที่เล็ก', async ({ page }) => {
  test.setTimeout(120000);
  /** @type {string[]} */ const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const N = NAMES[lang];
  await page.addInitScript(([d, l]) => { localStorage.setItem('tanot:rpg:save', d); localStorage.setItem('ome:lang', l); }, [JSON.stringify(SAVE), lang]);
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: /^(เล่นต่อ|Continue)$/ }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  const ev = (/** @type {any} */ f, /** @type {any} */ a) => page.evaluate(f, a);
  const alpha = () => ev((/** @type {string} */ altar) => { const D = /** @type {any} */ (window).__rpgDebug; return D.scene().children.list.concat(D.parked()).find((/** @type {any} */ o) => o.type === 'Text' && o.text === altar).alpha; }, N.altar);
  await ev((/** @type {string} */ altar) => { const D = /** @type {any} */ (window).__rpgDebug, o = D.scene().children.list.concat(D.parked()).find((/** @type {any} */ q) => q.type === 'Text' && q.text === altar), z = D.iso(0, 0), a = (o.x - z.x) / 32, b = (o.y - 8 - z.y) / 16; /** @type {any} */ (window).ALTAR = [(a + b) / 2, (b - a) / 2]; D.tp(/** @type {any} */ (window).ALTAR[0] + 1, /** @type {any} */ (window).ALTAR[1] + 1); }, N.altar);
  await expect.poll(alpha, { timeout: 30000 }).toBeGreaterThan(0.8);
  await ev(() => { const [x, y] = /** @type {any} */ (window).ALTAR; /** @type {any} */ (window).__rpgDebug.tp(x + 5, y + 5); });
  await expect.poll(alpha, { timeout: 30000 }).toBe(0);

  // มอนแรร์: เต็มเลือด = ไม่มีแถบเหนือหัว · โดนตี = มี · ชื่อเต็มอยู่ที่แถบเป้าและไม่ชนกรอบข้างๆ
  const rare = await ev((/** @type {string[]} */ names) => {
    const D = /** @type {any} */ (window).__rpgDebug, all = D.monsters(), m = all.find((/** @type {any} */ q) => q.alive && !q.boss && (!q.area || q.area === 'world') && all.every((/** @type {any} */ o) => !o.boss || Math.hypot(o.x - q.x, o.y - q.y) > 14));
    all.forEach((/** @type {any} */ o) => { if (o !== m && !o.boss) { o.alive = false; o.respawnAt = 1e15; o.gfx.setVisible(false); } }); // เหลือตัวเดียวให้เล็ง
    m.rar = { ...m.rar, rarity: 'rare', names, regen: 0 }; Object.assign(m, { hp: 9000, maxHp: 9000, stunBar: 0, stunUntil: Date.now() + 1e6 }); D.chars().hp = 50; D.tp(m.x - 1, m.y + 0.6); /** @type {any} */ (window).M = m; return m.bar.visible;
  }, N.rare);
  expect(rare).toBe(false);
  const bar = () => ev(() => /** @type {any} */ (window).M.bar.visible);
  await expect(page.locator('.h-tgt .n.rare').first()).toContainText(N.rare[0], { timeout: 30000 }); expect(await bar()).toBe(false);
  const kind = await ev((/** @type {string} */ l) => { const w = /** @type {any} */ (window); return w.RpgContent.flat(l).monster[w.M.kind]; }, lang);
  expect(((await page.locator('.h-tgt .n.rare').first().textContent()) || '').startsWith(kind)).toBe(true); // ชนิดมอนขึ้นก่อน ชื่อยาวจึงตัดที่คุณสมบัติ
  const fit = await ev(() => { const r = (/** @type {Element} */ e) => e.getBoundingClientRect(), kids = [...(/** @type {Element} */ (document.querySelector('.h-tgt .n.rare'))).children].map(r), map = r(/** @type {Element} */ (document.querySelector('.h-map'))); return { left: kids[0].left, right: kids[kids.length - 1].right, map: map.left }; });
  expect(fit.left).toBeGreaterThan(240); expect(fit.right).toBeLessThan(fit.map);
  if (process.env.LANG_SHOT) await page.screenshot({ path: `${process.env.LANG_SHOT}/${lang}-rare.png` });
  await ev(() => { const w = /** @type {any} */ (window); w.__rpgDebug.applyDamage({ type: 'monster', ref: w.M }, 50, 't'); });
  await expect.poll(bar, { timeout: 30000 }).toBe(true);

  // บอสอยู่ใต้แผนที่เล็กมุมขวา: คำพูดต้องไม่เข้าไปอยู่ใต้แผนที่
  const said = await ev(async () => {
    const D = /** @type {any} */ (window).__rpgDebug, s = D.scene(), m = D.monsters().find((/** @type {any} */ q) => q.boss && !q.dungeon && !q.bossKey && !q.map && q.kind === 'kumbhan');
    m.spoke = false; m.engaged = false; D.chars().hp = 50; D.tp(m.x - 1.5, m.y + 3.2);
    for (let i = 0; i < 600; i++) { await new Promise((r) => requestAnimationFrame(r)); D.chars().hp = 50; if (m.sayText && m.sayText.alpha > 0.9) break; }
    if (!m.sayText) return null;
    const c = s.cameras.main, b = m.sayText.getBounds(), k = s.game.canvas.clientWidth / c.worldView.width, r = /** @type {Element} */ (document.querySelector('.h-map')).getBoundingClientRect(), g = s.game.canvas.getBoundingClientRect();
    const t = { l: g.left + (b.x - c.worldView.x) * k, r: g.left + (b.right - c.worldView.x) * k, t: g.top + (b.y - c.worldView.y) * k };
    return { over: t.r > r.left && t.t < r.bottom, t, map: [r.left, r.bottom] };
  });
  expect(said).not.toBeNull(); expect(said.over, JSON.stringify(said)).toBe(false);
  expect(errors).toEqual([]);
});
