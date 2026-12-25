// @ts-check
// rpg-windows.spec.js — หน้าต่างและแผงของด่าน G5 กับ Phaser จริง: กดเล่นครบทุกระบบ ปุ่มจอสัมผัส ≥ 44px ไม่ล้นแนวนอน กดในหน้าต่างไม่ทะลุแคนวาส ไม่มี error
const { test, expect } = require('@playwright/test');
const lang = 'th';
for (const mode of ['touch', 'desk']) test.describe(mode === 'touch' ? 'จอสัมผัส 844×390' : 'จอคอม 1100×760', () => {
  test.use(mode === 'touch' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 760 } });
  test('เล่นครบทุกระบบ: หินหลอม ยันต์ ตีบวก สร้างของ เส้นทางวิชา ฤๅษี บททดสอบสำนัก ม้วนแผนที่ 2 รอบ', async ({ page }) => {
    test.setTimeout(480000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.stack)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.addInitScript((l) => localStorage.setItem('ome:lang', l), lang);
    await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
    await page.getByRole('button', { name: lang === 'th' ? 'สร้างและเริ่มเล่น' : 'Create and play' }).click();
    await page.waitForFunction(() => window.__updStarted && window.__rpgDebug, null, { timeout: 45000 });
    const ev = (f, a) => page.evaluate(f, a);
    const tap = async (sel) => { await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: 'center' })); return tap0(sel); };
    const tap0 = (sel) => (mode === 'touch' ? page.locator(sel).first().tap({ force: true }) : page.locator(sel).first().click({ force: true }));
    const small = async (w) => { if (mode !== 'touch') return; const b = await page.locator('.hw.open button:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.k || e.className, Math.round(r.width), Math.round(r.height)]; }).filter((x) => x[1] < 44 || x[2] < 44)); if (b.length) errors.push(w + ' small ' + JSON.stringify(b)); };
    const wide = async (w) => { const o = await page.locator('.hw.open').evaluate((e) => [e.scrollWidth, e.clientWidth]); if (o[0] > o[1] + 1) errors.push(w + ' overflow ' + o); };
    const win = async (key, sel) => { if (mode === 'touch') { await page.locator('#t-menu').tap(); await page.locator(`#t-sheet [data-k="${sel}"]`).tap(); } else await page.keyboard.press(key); await expect(page.locator('.hw.open')).toHaveCount(1); };
    const close = async () => { await tap('.hw.open [data-k="close"]'); await expect(page.locator('.hw.open')).toHaveCount(0); expect(await ev(() => window.__rpgDebug.bigMap()), 'กดปิดหน้าต่างไม่ทะลุไปเปิดแผนที่ใหญ่').toBe(false); };
    const btn = async (re) => { // ปุ่มในแผง: จอสัมผัส = DOM · จอคอม = แคนวาส
      if (mode === 'touch') return page.locator('#t-panel button').filter({ hasText: re }).first().tap();
      const f = await ev(() => window.__rpgDebug.scene().game.loop.frame); await page.waitForFunction((n) => window.__rpgDebug.scene().game.loop.frame > n + 1, f); // Phaser รับคลิกของปุ่มใหม่ในเฟรมถัดไป
      const p = await ev((s) => { const r = new RegExp(s), sc = window.__rpgDebug.scene(), t = sc.children.list.find((o) => o.type === 'Text' && o.visible && o.depth >= 300000 && r.test(o.text)); const c = sc.game.canvas.getBoundingClientRect(), k = c.width / sc.scale.width; const b = t && t.getCenter(); return t && [c.x + b.x * k, c.y + b.y * k]; }, re.source);
      if (!p) throw new Error('no button ' + re); await page.mouse.click(p[0], p[1]);
    };
    const arrived = (id) => page.waitForFunction((a) => window.__rpgDebug.area() === a && !window.__rpgDebug.moving(), id, { timeout: 45000 });
    const panel = (k, a) => ev(([k, a]) => window.__rpgDebug.panels[k](a), [k, a]);
    // --- เตรียม
    await ev(() => {
      const D = window.__rpgDebug, P = window.RpgCore, C = D.chars(), G = D.gear(); let s = 7; P.setRng(() => { s = (s * 16807) % 2147483647; return s / 2147483647; });
      C.level = 26; C.gold = 60000; C.hp = 1; D.monsters().forEach((m) => { if (!m.boss && Math.hypot(m.x - D.me()[0], m.y - D.me()[1]) < 9) { m.alive = false; m.respawnAt = 1e15; m.gfx.setVisible(false); } });
      for (const b of ['body_ar', 'helm_ar', 'gloves_ev', 'boots_ar', 'staff', 'ring_ruby', 'amulet_lapis']) G.inv.push(P.makeItem(b, 22, 'rare'));
      G.inv.push(P.makeItem('sword', 24, 'normal'), P.makeItem('dagger', 20, 'magic'), P.makeUnique(P.UNIQUES[0], 24), P.makeNamed('crystal_blade', 24));
      Object.assign(G.stones, { awaken: 6, fill: 9, strip: 4, embed: 3 }); Object.assign(G.yants, { 'ye_fire:0': 4, 'ye_cold:1': 1, 'ys_leech:2': 1, 'ys_chain:1': 2 });
      Object.assign(C.materials, { kumbhan: 40, pret: 40, soul: 40, crystal: 40, core: 20, naga: 40 }); C.hp = D.maxHp(); D.recalc();
    });
    // --- กระเป๋า + หิน
    await win('KeyI', 'bag');
    for (const [slot, base] of [['body', 'body_ar'], ['helm', 'helm_ar'], ['weapon', 'crystal_blade']]) { const i = await ev((b) => window.__rpgDebug.gear().inv.findIndex((x) => x.base === b || x.gid === b), base); await tap(`[data-k="bag:${i}"]`); await tap('[data-k="equip"]'); }
    const si = await ev(() => window.__rpgDebug.gear().inv.findIndex((x) => x.base === 'sword' && x.rarity === 'normal')); await tap(`[data-k="bag:${si}"]`);
    await tap('[data-k="stone:awaken"]'); await small('offer'); await wide('offer'); await tap('[data-k="offer:0"]');
    for (let i = 0; i < 2; i++) { await tap('[data-k="stone:fill"]'); await tap('[data-k="offer:1"]'); }
    await tap('[data-k="stone:strip"]'); await tap('[data-k="strip:0"]'); await tap('[data-k="stone:embed"]'); await tap('[data-k^="embed:"]');
    await tap('[data-k="stone:strip"]'); await tap('[data-k="strip:0"]');
    expect(await ev((i) => window.__rpgDebug.gear().inv[i].aff.length, si)).toBe(2);
    await tap('[data-k="yant"]'); await tap('[data-k^="put:"]');
    await tap('[data-k="tab:shards"]'); await tap('[data-k="tab:shop"]'); await tap('[data-k="buy:strip"]'); await small('stoneshop'); await wide('bag'); await close();
    // --- ยันต์
    await win('KeyG', 'yant'); await tap('[data-yant="ys_chain:1"]'); await small('yant'); await wide('yant'); await tap('[data-piece="weapon"]'); await expect.poll(() => ev(() => window.__rpgDebug.gear().eq.weapon.yant)).toBe('ys_chain:1'); await close();
    // --- เส้นทางวิชา
    await win('KeyT', 'path'); await tap('[data-node="a1"]'); for (let i = 0; i < 8; i++) await tap('.tr-win [data-k="open"]'); await tap('[data-node="b1"]'); await tap('.tr-win [data-k="open"]'); await small('paths'); await wide('paths');
    await expect.poll(() => ev(() => window.__rpgDebug.paths())).toEqual({ a: 8, b: 1, c: 0 }); await close();
    // --- แผงช่าง ร้าน ฤๅษี ค่ายฝึก
    await panel('smith'); await panel('forge'); await btn(/^\+1$/); await expect.poll(() => ev(() => window.__rpgDebug.chars().upgBest)).toBe(1);
    await panel('craft', 0); await btn(lang === 'th' ? /^สร้าง$/ : /^Craft$/); await panel('craft', 1); await panel('shop'); await btn(/^\d+💰$/); await panel('close');
    await ev(() => { const D = window.__rpgDebug; D.tp(5.6, 24.4); });
    await panel('rishi'); await btn(lang === 'th' ? /ซื้อขายยันต์/ : /Yant shop/); await expect(page.locator('.yantSkill-win.open')).toHaveCount(1); await small('yantshop'); await tap('[data-k="buy:ye_fire:0"]'); await close();
    await panel('rishi'); await btn(lang === 'th' ? /ล้างเส้นทาง/ : /Reset paths/); await expect.poll(() => ev(() => window.__rpgDebug.paths())).toEqual({ a: 0, b: 0, c: 0 }); await panel('close');
    await panel('trainer'); await btn(lang === 'th' ? /บททดสอบสำนัก/ : /School trial/); await panel('close');
    await win('KeyJ', 'school'); await close();
    await ev(() => { const D = window.__rpgDebug, k = D.school().trial, b = D.monsters().find((m) => m.boss && !m.dungeon && (m.bossKey || m.kind) === k); b.hp = 1; D.applyDamage({ type: 'monster', ref: b }, 9999, 't', false); });
    expect(await ev(() => window.__rpgDebug.school().open)).toBe(true); await ev(() => { window.__rpgDebug.maps.state().best = 6; });
    await win('KeyJ', 'school'); await small('schoolpick'); await tap('.as-card'); await tap('[data-node="1"]'); await tap('.as-win [data-k="open"]'); await tap('[data-node="2"]'); await tap('.as-win [data-k="open"]'); await small('school'); await wide('school'); await close();
    // --- ม้วนแผนที่ 2 รอบ
    await ev(() => { const D = window.__rpgDebug, P = window.RpgCore, g = D.maps.state(); [1, 4, 6, 10].forEach((t) => { const w = P.rollScroll(t); w.uid = g.uid++; g.bag.push(w); }); });
    for (let r = 0; r < 2; r++) {
      await ev(() => window.__rpgDebug.tp(5.6, 24.4));
      await win('KeyN', 'scroll'); await tap('.mp-card >> nth=' + r); await small('scrolls'); await wide('scrolls'); await tap('.mp-go');
      await arrived('mp1');
      await ev(() => { const D = window.__rpgDebug; window.RpgCore; const b = D.monsters().find((m) => m.area === 'mp1' && m.boss); D.chars().hp = D.maxHp(); D.monsters().filter((m) => m.area === 'mp1' && !m.boss && m.alive).forEach((m) => { m.hp = 1; D.applyDamage({ type: 'monster', ref: m }, 9999, 't', false); }); b.hp = 1; D.applyDamage({ type: 'monster', ref: b }, 9999, 't', false); D.warp(b.x - 1.5, b.y + 1.5); });
      await page.waitForFunction(() => window.__rpgDebug.maps.run().done, null, { timeout: 30000 });
      await ev(() => window.__rpgDebug.enter('world')); await arrived('world');
    }
    expect(errors).toEqual([]);
  });
});
