// @ts-check
// องก์ 1 ในเกมจริง (G6 PR 3): เดินถึงก้นถ้ำ คำพูดบอส จุดเริ่ม แก่นผลึก — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');

/** @param {import('@playwright/test').Page} page */
async function play(page) {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  return errors;
}
/** เทสต์ที่ตรวจเนื้อเรื่อง ทอง ธง และปุ่ม ข้ามเฉพาะการระบายพิกเซล: CI ไม่มี GPU เครื่องที่ช้ากว่าปกติใช้เวลาวาดเกือบสองเท่าจนชนเพดานเวลา · เกมยังเดินทุกเฟรม และภาพจริงตรวจในเทสต์อื่น @param {import('@playwright/test').Page} page */
const noDraw = (page) => page.addInitScript(() => { for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) for (const k of ['drawElements', 'drawArrays']) /** @type {any} */ (C.prototype)[k] = () => {}; });
/** ตัวขับเวลา: เดินเฟรมเอง @param {import('@playwright/test').Page} page */
async function drive(page) {
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
}

test('ถ้ำชั้น 2 และปราสาทชั้น 2 ไม่มีกำแพงล่องหนจากภูเขาโลกนอก · ภูเขาโลกนอกยังกัน', async ({ page }) => {
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug;
    // เดินทีละ 1/4 ช่องจากจุดเข้า → ทุกจุดที่ถึงได้ (พิกัดในห้อง)
    const walk = (/** @type {number} */ ox, /** @type {number} */ oy, /** @type {number} */ w, /** @type {number} */ h, /** @type {number[]} */ from) => {
      const N = 4, seen = new Set([from[0] * N + ',' + from[1] * N]), q = [[from[0] * N, from[1] * N]];
      while (q.length) {
        const [x, y] = /** @type {number[]} */ (q.pop());
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = x + dx, b = y + dy, k = a + ',' + b;
          if (a < 0 || b < 0 || a > (w - 1) * N || b > (h - 1) * N || seen.has(k) || D.solid(ox + a / N, oy + b / N)) continue;
          seen.add(k); q.push([a, b]);
        }
      }
      return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => [...seen].some((k) => { const [a, b] = k.split(',').map(Number); return Math.hypot(a / N - x, b / N - y) <= r; });
    };
    const c2 = walk(420, 40, 24, 16, [2, 13]), d2 = walk(300, 30, 22, 14, [2, 2]);
    const walls = D.walls();
    let mountain = 0; for (let x = 0; x < 120; x++) for (let y = 0; y < 90; y++) if (D.solid(x, y) && !walls.some((/** @type {any} */ t) => Math.hypot(t.x - x, t.y - y) < t.r)) mountain++;
    return { core: c2(21.5, 1, 1), chest: c2(12, 3, 1), row12: d2(6, 12, 0.1), row13: d2(6, 13, 0.1), mountain };
  });
  expect(r).toMatchObject({ core: true, chest: true, row12: true, row13: true });
  expect(r.mountain).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});

test('คำพูดบอสลอยเหนือตัว ไม่ใช้ช่องชื่อท่า · บรรทัดเศษผลึกขึ้นครั้งแรกครั้งเดียว · ภาพคืนหมด', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page); await drive(page);
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}); T.target(null);
    const said = /** @type {any[]} */ ([]), add = T.scene.add, text = add.text;
    add.text = function (/** @type {any[]} */ ...a) { const o = text.apply(this, a); if (/อีกแล้วหรือ|เจ้าเคยฆ่า|ข้านับผิด|หันกลับไปมอง|เศษผลึก/.test(a[2])) said.push(o); return o; };
    const words = () => said.map((o) => o.text.replace(/\n/g, ''));
    const boss = (/** @type {string} */ k) => D.monsters().find((/** @type {any} */ m) => m.boss && !m.dungeon && !m.bossKey && m.kind === k);
    const view = T.scene.cameras.main.worldView; // ตัวขับเวลาไม่วาด กล้องไม่ตาม: ตั้งกรอบที่กล้องเห็นเอง
    const fight = (/** @type {string} */ k, /** @type {number} */ drop) => {
      const m = boss(k); said.length = 0; D.tp(m.homeX + 0.9, m.homeY);
      Object.assign(m, { x: m.homeX, y: m.homeY, alive: true, engaged: false, spoke: false, respawnAt: 1e18, stunUntil: 0, nextAtk: 1e18, hp: 5, maxHp: 5, ail: null }); D.chars().hp = 1e4;
      const p = D.iso(m.homeX, m.homeY); view.x = p.x - view.width / 2; view.y = p.y - drop;
      const ok = () => { const b = said[said.length - 1].getBounds(); return drop > 200 ? b.bottom < m.bar.y && Math.abs(b.centerX - m.gfx.x) < 1 : b.y > view.y + 60 && b.x > view.x && b.right < view.right; };
      T.run(300); const start = words(); let above = !said[0] || ok();
      D.applyDamage({ type: 'monster', ref: m }, 50, 't'); T.run(300); above = above && ok();
      T.run(6000, 40); m.respawnAt = 1e18; const o = { start, all: words(), above, left: said.filter((q) => q.scene).length }; return o;
    };
    for (const k of ['pret', 'kumbhan', 'hera']) out[k] = [fight(k, 400), fight(k, 90)];
    return out;
  });
  const shard = 'เศษผลึกเต้นจังหวะเดียวกับแสงบนเขา', ask = 'เจ้าเคยฆ่าข้าหรือยัง';
  const text = (/** @type {any} */ x) => [x.start, x.all];
  expect(r.pret.map(text)).toEqual([[[], ['อีกแล้วหรือ']], [[], ['อีกแล้วหรือ']]]);
  expect(r.kumbhan.map(text)).toEqual([[[ask], [ask, 'งั้นข้านับผิด เริ่มใหม่ก็ได้', shard]], [[ask], [ask, 'งั้นข้านับผิด เริ่มใหม่ก็ได้']]]);
  expect(r.hera.map(text)).toEqual([[[], ['(มันหันกลับไปมองหลุม)', shard]], [[], ['(มันหันกลับไปมองหลุม)']]]);
  for (const [k, l] of Object.entries(r)) for (const x of l) expect([x.above, x.left], k).toEqual([true, 0]);
  expect(errors).toEqual([]);
});

test.describe('จอ iPhone แนวนอน', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const SLOW = { timeout: 30000 };
  /** @param {import('@playwright/test').Page} page @param {(a: any) => any} fn @param {any} [arg] */
  const ev = (page, fn, arg) => page.evaluate(fn, arg);
  const state = (/** @type {any} */ page) => ev(page, () => { const D = /** @type {any} */ (window).__rpgDebug; return { at: D.me().map((/** @type {number} */ v) => +v.toFixed(1)), area: D.areaId(), moving: D.moving() }; });
  const goArea = async (/** @type {any} */ page, /** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y) => {
    await ev(page, ([a, b, c]) => /** @type {any} */ (window).__rpgDebug.goArea(a, b, c), [id, x, y]);
    await expect.poll(async () => { const s = await state(page); return s.area + s.moving; }, SLOW).toBe(id + 'false');
  };
  // มอนสเตอร์ธรรมดาไม่รบกวน (บอสยังอยู่ให้ปราบ)
  const calm = (/** @type {any} */ page) => ev(page, () => { for (const m of /** @type {any} */ (window).__rpgDebug.monsters()) { m.nextAtk = 1e18; if (!m.boss) { m.alive = false; m.respawnAt = 1e18; m.gfx.setVisible(false); } } });

  test('จุดเริ่มอยู่ข้าง Khem ไม่มีต้นไม้บัง · ตายในโลกและในถ้ำกลับมาจุดเดียวกัน · เซฟเดิมอยู่ที่เดิม', async ({ page }) => {
    test.setTimeout(120000);
    const errors = await play(page);
    const HOME = { at: [3.6, 23.6], area: 'world', moving: false };
    expect(await state(page)).toEqual(HOME);
    expect(await ev(page, () => { const D = /** @type {any} */ (window).__rpgDebug; return D.solid(3.6, 23.6); })).toBe(false);
    await expect(page.locator('#t-talk')).toHaveText('คุยกับ Khem', SLOW);
    const hide = await ev(page, () => { // ภาพต้นไม้/อาคารที่อยู่หน้าและทับตัว Khem กับตัวเรา
      const D = /** @type {any} */ (window).__rpgDebug, all = D.scene().children.list.concat(D.parked());
      return [[4.6, 22.4], [3.6, 23.6]].map(([x, y]) => { const p = D.iso(x, y); return all.filter((/** @type {any} */ o) => o.type === 'Image' && o.visible && o.alpha > 0.5 && o.depth > (x + y) * 10 + 3 && o.depth < 90000 && /^(tree_|house|bld|hut)/.test(o.frame.name) && o.getBounds().contains(p.x, p.y - 20)).map((/** @type {any} */ o) => o.frame.name); });
    });
    expect(hide).toEqual([[], []]);
    await calm(page);
    for (const [id, x, y] of /** @type {[string, number, number][]} */ ([['world', 14, 16.5], ['c1', 422, 13]])) {
      await goArea(page, id, x, y); await ev(page, () => /** @type {any} */ (window).__rpgDebug.die());
      await expect.poll(() => state(page), SLOW).toEqual(HOME);
    }
    await ev(page, () => Object.assign(/** @type {any} */ (window).__rpgDebug.chars(), { x: 20, y: 15 })); await goArea(page, 'world', 20, 15); await page.reload();
    await page.locator('.btn.primary').last().tap();
    await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
    expect((await state(page)).at).toEqual([20, 15]);
    expect(errors).toEqual([]);
  });

  for (const [pick, flag, look, line] of /** @type {[number, string, any, string][]} */ ([
    [0, 'ending_seal', { crystals: false, stones: true, glow: false, dark: false }, 'หินปิดอยู่ครบทุกก้อน'],
    [1, 'ending_use', { crystals: true, stones: false, glow: false, dark: true }, 'แก่นมืดแล้ว'],
  ])) test('เล่น M01–M06 รวดเดียว: ' + flag + ' แก่นผลึกเปลี่ยนตามทางที่เลือก', async ({ page }) => {
    test.setTimeout(150000);
    await noDraw(page); const errors = await play(page); await calm(page);
    const panel = page.locator('#t-panel'), answers = panel.locator('.t-body button');
    const core = () => ev(page, () => {
      const a = /** @type {any} */ (window).__rpgDebug.core.art(), vis = (/** @type {any[]} */ l) => l.every((o) => o.visible);
      return { crystals: vis(a.crystals), stones: vis(a.stones), glow: a.glows.some((/** @type {any} */ o) => o.visible), dark: a.crystals[0].tintTopLeft !== 0xffffff };
    });
    const hero = () => ev(page, () => { const c = /** @type {any} */ (window).__rpgDebug.chars(); return { gold: c.gold, claimed: c.questClaimed.join(), flags: Object.keys(c.story ? c.story.flags : {}).sort() }; });
    const main = () => ev(page, () => { const w = /** @type {any} */ (window), r = w.RpgQuests.mainState(w.__rpgDebug.chars()); return r.id + ' ' + r.state; });
    const talk = async (/** @type {string} */ npc, /** @type {number[]} */ picks) => {
      await ev(page, (n) => { /** @type {any} */ (window).__rpgDebug.talk(n); }, npc);
      for (const p of picks) { await expect(panel).toBeVisible(); await answers.nth(p).tap(); }
      await expect(panel).toBeHidden();
    };
    const kill = (/** @type {string} */ kind) => ev(page, (k) => {
      const D = /** @type {any} */ (window).__rpgDebug, m = D.monsters().find((/** @type {any} */ q) => q.boss && !q.dungeon && !q.bossKey && q.kind === k);
      m.alive = true; m.hp = 1; D.applyDamage({ type: 'monster', ref: m }, 50, 't'); m.respawnAt = 1e18;
    }, kind);
    expect(await core()).toEqual({ crystals: true, stones: false, glow: true, dark: false });
    await talk('npc_villager', [0]);
    await ev(page, () => { const c = /** @type {any} */ (window).__rpgDebug.chars(); c.questNagaKills = 3; c.level = 6; });
    await talk('npc_villager', [0, 0]);
    for (const [id, kind, npc] of [['M02', 'pret', 'npc_farmer'], ['M03', 'kumbhan', 'npc_trainer'], ['M04', 'hera', 'npc_cook']]) {
      expect(await main()).toBe(id + ' go'); await kill(kind); expect(await main()).toBe(id + ' report');
      await talk(npc, [0, 0]);
    }
    expect((await hero()).claimed).toBe('q1_hunt,q8_forest,q6_snow,q7_desert');
    await talk('npc_villager', [0, 0]); expect(await main()).toBe('M05 go');
    // ถึงชั้น 2 ครั้งแรก: ได้ยินเสียง ปิดหน้าต่างเองก็ไม่เล่นซ้ำ
    await goArea(page, 'c2', 422, 53); await expect(panel).toContainText('ไม่ใช่น้ำ เป็นเสียงคน', SLOW);
    await panel.locator('header button').tap(); await expect(panel).toBeHidden();
    expect(await main()).toBe('M05 core'); expect((await hero()).flags).toContain('core_near');
    await expect.poll(() => ev(page, () => { const D = /** @type {any} */ (window).__rpgDebug, t = D.scene().children.list.find((/** @type {any} */ o) => o.type === 'Text' && o.visible && /^✦/.test(o.text)); return t && t.text; }), SLOW).toBe('✦ ตามเสียงไปที่สุดถ้ำชั้น 2');
    await goArea(page, 'world', 3.6, 23.6); await talk('npc_villager', [0]); // ยัง จะกลับไปดู
    // แตะแก่น → เล่าให้ Khem → เลือก
    await goArea(page, 'c2', 440, 41.6); await expect(page.locator('#t-talk')).toHaveText('ฟังเสียงในแก่น', SLOW); await expect(panel).toBeHidden();
    await page.locator('#t-talk').tap(); await expect(panel).toContainText('แก่นผลึก'); await answers.nth(0).tap(); await answers.nth(0).tap(); await expect(panel).toBeHidden();
    expect((await hero()).flags).toContain('core_heard'); expect(await main()).toBe('M06 go');
    const before = (await hero()).gold;
    await goArea(page, 'world', 3.6, 23.6); await talk('npc_villager', [pick, 0, 0, 0, 0]);
    expect((await hero()).gold - before).toBe(pick ? 150 : 300);
    expect(await main()).toBe('end done'); expect(await core()).toEqual(look);
    await goArea(page, 'c2', 440, 41.6); await expect(page.locator('#t-talk')).toHaveText('ฟังเสียงในแก่น', SLOW);
    await page.locator('#t-talk').tap(); await expect(panel).toContainText(line); await answers.first().tap(); await expect(panel).toBeHidden();
    // เซฟที่เลือกไปก่อนมีฉากนี้ (ไม่มี core_near) ไม่ได้ยินเสียงซ้ำ และไม่มีธงใหม่
    await ev(page, (f) => { /** @type {any} */ (window).__rpgDebug.chars().story = { flags: { story_on: true, [f]: true } }; }, flag);
    await goArea(page, 'c2', 422, 53); await expect(panel).toBeHidden(); expect((await hero()).flags).toEqual([flag, 'story_on']);
    expect(errors).toEqual([]);
  });
});

// นิยายในหน้าเรื่องราว (G6 PR 4)
for (const [mode, use] of /** @type {[string, any][]} */ ([
  ['จอ iPhone 844×390', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['จอคอม 1100×760', { viewport: { width: 1100, height: 760 } }],
])) test.describe('นิยาย ' + mode, () => {
  test.use(use);
  const touch = !!use.hasTouch;
  // ทางจบละข้อ: เครื่อง CI ช่วงช้าเล่นสองทางในข้อเดียวไม่ทันเวลา
  for (const [flag, has, not] of [['ending_seal', 'กลิ้งหินมาปิด', 'แสงสีฟ้าวิ่ง'], ['ending_use', 'แสงสีฟ้าวิ่ง', 'กลิ้งหินมาปิด']]) test(flag + ': เซฟใหม่เห็นแค่บทนำ จุดแจ้งหายเมื่ออ่าน · จบองก์แล้วบทที่ 6 มีแต่ทางที่เลือก · เลื่อนและพลิกบทได้', async ({ page }) => {
    test.setTimeout(150000);
    const errors = await play(page), win = page.locator('.nv-win.open');
    const press = async (/** @type {string} */ re) => { // ปุ่มในแผง: จอสัมผัส = DOM · จอคอม = แคนวาส
      if (touch) { await page.locator('#t-panel button').filter({ hasText: new RegExp(re) }).first().tap(); return; }
      const p = await page.evaluate(async (s) => {
        const sc = /** @type {any} */ (window).__rpgDebug.scene(), loop = sc.game.loop, f = loop.frame;
        while (loop.frame < f + 3) await new Promise((r) => setTimeout(r, 20));
        const t = sc.children.list.find((/** @type {any} */ o) => o.type === 'Text' && o.visible && o.depth >= 300000 && new RegExp(s).test(o.text)), c = sc.game.canvas.getBoundingClientRect(), k = c.width / sc.scale.width;
        return t && [c.left + t.x * k, c.top + t.y * k];
      }, re);
      if (!p) throw new Error('no button ' + re);
      await page.mouse.click(p[0], p[1]);
    };
    const tap = (/** @type {string} */ k) => { const b = win.locator(`[data-k="${k}"]`); return touch ? b.tap() : b.click(); };
    const quest = () => page.evaluate(() => /** @type {any} */ (window).__rpgDebug.panels.quest());
    const enter = async (/** @type {string} */ dot) => { await quest(); await press('เรื่องราว' + dot); await press('อ่านนิยาย' + dot); await expect(win).toBeVisible(); };
    const rows = () => win.locator('.hw-row').allTextContents();

    await expect(win).toHaveCount(0); // ไม่เด้งเอง
    await enter(' ●$');
    expect(await rows()).toEqual(['บทนำ — คืนที่น้ำมา']); await expect(win.locator('.nv-dot')).toHaveCount(1);
    await tap('ch:0'); await expect(win).toContainText('เขากั้นมันไว้'); await expect(win.locator('[data-k=prev],[data-k=next]')).toHaveCount(0);
    await tap('list'); await expect(win.locator('.nv-dot')).toHaveCount(0); await tap('close'); await expect(win).toHaveCount(0);

    await page.evaluate((f) => {
      const c = /** @type {any} */ (window).__rpgDebug.chars();
      Object.assign(c, { level: 6, caveBest: 2, novelRead: ['0'], questClaimed: ['q1_hunt', 'q8_forest', 'q6_snow', 'q7_desert'], story: { flags: { story_on: true, [f]: true } } });
    }, flag);
    await expect(win).toHaveCount(0); await enter(' ●$');
    expect((await rows()).length).toBe(7); await expect(win.locator('.nv-dot')).toHaveCount(6);
    await tap('ch:5'); await expect(win.locator('h2')).toHaveText('5. ข้างในมีชีวิต');
    const m = await win.evaluate((e) => {
      e.scrollTop = 1e6; const scrolled = e.scrollTop, box = e.getBoundingClientRect(), foot = /** @type {Element} */ (e.querySelector('.nv-foot')).getBoundingClientRect();
      const last = /** @type {Element} */ (e.querySelector('.nv-text p:last-child')).getBoundingClientRect();
      const all = [...e.querySelectorAll('.nv-text *, button')], b = [...e.querySelectorAll('button')].map((x) => x.getBoundingClientRect());
      return { scrolled, scroll: getComputedStyle(e).overflowY, wide: e.scrollWidth - e.clientWidth, font: Math.min(...all.map((x) => parseFloat(getComputedStyle(x).fontSize))), btn: Math.min(...b.map((r) => Math.min(r.width, r.height))), gap: Math.abs(box.bottom - foot.bottom), clear: foot.top - last.bottom };
    });
    expect(m.scroll).toBe('auto'); expect(m.wide).toBeLessThanOrEqual(0); expect(m.font).toBeGreaterThanOrEqual(15); expect(m.gap).toBeLessThan(4); expect(m.clear).toBeGreaterThanOrEqual(0);
    if (touch) { expect(m.scrolled).toBeGreaterThan(100); expect(m.btn).toBeGreaterThanOrEqual(44); }
    await tap('next'); await expect(win.locator('h2')).toHaveText('6. ผนึกหรือใช้'); expect(await win.evaluate((e) => e.scrollTop)).toBe(0);
    await expect(win).toContainText(has); await expect(win).not.toContainText(not); await expect(win).toContainText('มันมืดอยู่เจ็ดคืน'); await expect(win.locator('[data-k=next]')).toHaveCount(0);
    if (process.env.NOVEL_SHOT) await page.screenshot({ path: path.join(process.env.NOVEL_SHOT, `${touch ? 'touch' : 'desk'}-${flag}.png`) });
    await tap('prev'); await expect(win.locator('h2')).toHaveText('5. ข้างในมีชีวิต');
    await tap('list'); await expect(win.locator('.nv-dot')).toHaveCount(4);
    if (process.env.NOVEL_SHOT) await page.screenshot({ path: path.join(process.env.NOVEL_SHOT, `${touch ? 'touch' : 'desk'}-list.png`) });
    await page.keyboard.press('Escape'); await expect(win).toHaveCount(0);
    expect(await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.chars().novelRead)).toEqual(['0', '5', '6']);
    await quest(); if (process.env.NOVEL_SHOT) await page.screenshot({ path: path.join(process.env.NOVEL_SHOT, `${touch ? 'touch' : 'desk'}-quest.png`) });
    await press('เรื่องราว'); if (process.env.NOVEL_SHOT) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(process.env.NOVEL_SHOT, `${touch ? 'touch' : 'desk'}-story.png`) }); }
    expect(errors).toEqual([]);
  });
});

test.describe('นิยายภาษาอังกฤษ จอ iPhone 844×390', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  for (const [flag, has, not] of [['ending_seal', 'rolled the stones', 'Blue light runs'], ['ending_use', 'Blue light runs', 'rolled the stones']]) test(flag + ': ทุกบทไม่มีไทยหลุด ไม่ล้นจอ เลื่อนถึงท้าย · บทที่ 6 มีแต่ทางที่เลือก', async ({ page }) => {
    test.setTimeout(120000);
    /** @type {string[]} */ const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
    await page.goto('/rpg.html?debug=1'); await page.getByRole('button', { name: 'Create and play' }).click();
    await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
    const win = page.locator('.nv-win.open'), panel = page.locator('#t-panel');
    await page.evaluate((f) => {
      const D = /** @type {any} */ (window).__rpgDebug;
      Object.assign(D.chars(), { level: 6, caveBest: 2, novelRead: [], questClaimed: ['q1_hunt', 'q8_forest', 'q6_snow', 'q7_desert'], story: { flags: { story_on: true, [f]: true } } }); D.panels.quest();
    }, flag);
    await panel.locator('button').filter({ hasText: 'Story ●' }).tap(); await panel.locator('button').filter({ hasText: 'Read the novel ●' }).tap();
    const check = async (/** @type {string} */ at) => {
      const m = await win.evaluate((e) => {
        e.scrollTop = 1e6; const f = e.querySelector('.nv-foot'), p = e.querySelector('.nv-text p:last-child');
        const cut = [...e.querySelectorAll('button, .g, h2, p')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').length;
        return { thai: /[ก-๙]/.test(e.innerText + e.getAttribute('aria-label')), wide: e.scrollWidth - e.clientWidth, cut, clear: f && p ? f.getBoundingClientRect().top - p.getBoundingClientRect().bottom : 0 };
      });
      expect(m, at).toMatchObject({ thai: false, cut: 0 }); expect(m.wide, at).toBeLessThanOrEqual(0); expect(m.clear, at).toBeGreaterThanOrEqual(0);
    };
    await expect(win.locator('.hw-row')).toHaveCount(7); await check('สารบัญ'); await win.locator('[data-k="ch:0"]').tap();
    for (let i = 0; i <= 6; i++) {
      await expect(win.locator('h2')).toHaveText(i ? new RegExp('^' + i + '\\. ') : /^Prologue — /); await check('บท ' + i);
      if (process.env.NOVEL_SHOT) { await win.evaluate((e) => { e.scrollTop = 0; }); await page.screenshot({ path: path.join(process.env.NOVEL_SHOT, `en-${flag}-${i}.png`) }); }
      if (i < 6) await win.locator('[data-k=next]').tap();
    }
    await expect(win).toContainText(has); await expect(win).not.toContainText(not); await expect(win).toContainText('It stays dark for seven nights.');
    await win.locator('[data-k=close]').tap(); await expect(win).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
