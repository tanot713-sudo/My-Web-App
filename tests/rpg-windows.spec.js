// @ts-check
// rpg-windows.spec.js — หน้าต่างและแผงของด่าน G5 กับ Phaser จริง: กดเล่นครบทุกระบบ ปุ่มจอสัมผัส ≥ 44px ไม่ล้นแนวนอน กดในหน้าต่างไม่ทะลุแคนวาส ไม่มี error
const { test, expect } = require('@playwright/test');
const lang = 'th';
for (const mode of ['touch', 'desk']) test.describe(mode === 'touch' ? 'จอสัมผัส 844×390' : 'จอคอม 1100×760', () => {
  test.use(mode === 'touch' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 760 } });
  // แบ่งสองช่วง: รวมกันแล้วเครื่อง CI (วาดด้วย CPU) ใช้เกือบเต็ม 8 นาที
  for (const part of ['หินหลอม ยันต์ เส้นทางวิชา', 'ตีบวก สร้างของ ฤๅษี บททดสอบสำนัก ม้วนแผนที่ 2 รอบ']) test('เล่นครบทุกระบบ: ' + part, async ({ page }) => {
    test.setTimeout(900000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.stack)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.addInitScript((l) => localStorage.setItem('ome:lang', l), lang);
    await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
    await page.getByRole('button', { name: lang === 'th' ? 'สร้างและเริ่มเล่น' : 'Create and play' }).click();
    await page.waitForFunction(() => window.__updStarted && window.__rpgDebug, null, { timeout: 45000 });
    const ev = (f, a) => page.evaluate(f, a);
    const tap = async (sel) => { await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: 'center' })); return tap0(sel); };
    const tap0 = (sel) => (mode === 'touch' ? page.locator(sel).first().tap({ force: true }) : page.locator(sel).first().click({ force: true }));
    const small = async (w) => { if (mode !== 'touch') return; const b = await page.locator('.hw.open button:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.k || e.className, Math.round(r.width), Math.round(r.height)]; }).filter((x) => x[1] < 44 || x[2] < 44)); if (b.length) errors.push(w + ' small ' + JSON.stringify(b)); };
    const wide = async (w) => { const o = await page.locator('.hw.open').evaluate((e) => [e, ...e.querySelectorAll('.rk-body, .rk-scroll')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => [x.className, x.scrollWidth, x.clientWidth])); if (o.length) errors.push(w + ' overflow ' + JSON.stringify(o)); };
    const win = async (key, sel) => { if (mode === 'touch') { await page.locator('#t-menu').tap(); await page.locator(`#t-sheet [data-k="${sel}"]`).tap(); } else await page.keyboard.press(key); await expect(page.locator('.hw.open')).toHaveCount(1); };
    const close = async () => { await tap('.hw.open [data-k="close"]'); await expect(page.locator('.hw.open')).toHaveCount(0); expect(await ev(() => window.__rpgDebug.bigMap()), 'กดปิดหน้าต่างไม่ทะลุไปเปิดแผนที่ใหญ่').toBe(false); };
    const btn = async (re) => { // ปุ่มในแผง (DOM ทั้งสองโหมด)
      const b = page.locator('#t-panel button:not(:disabled)').filter({ hasText: re }).first(); return mode === 'touch' ? b.tap() : b.click();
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
    if (part.startsWith('หินหลอม')) {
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
    expect(errors).toEqual([]); return;
    }
    await close();
    await win('KeyT', 'path'); await tap('[data-node="a1"]'); await tap('.tr-win [data-k="open"]'); await expect.poll(() => ev(() => window.__rpgDebug.paths())).toEqual({ a: 1, b: 0, c: 0 }); await close(); // มีแต้มให้ฤๅษีล้าง
    // --- แผงช่าง ร้าน ฤๅษี ค่ายฝึก
    await panel('smith'); await panel('forge'); await btn(/^\+1$/); await expect.poll(() => ev(() => window.__rpgDebug.chars().upgBest)).toBe(1);
    await panel('craft'); await btn(lang === 'th' ? /^สร้าง$/ : /^Craft$/); await panel('shop'); await btn(/^💰 \d+$/); await panel('close');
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

// ด่าน G4: ป้ายในฉากไม่ทับกัน และข้อความผิดพลาดเด้งเป็นสีแดง
for (const mode of ['touch', 'desk']) test.describe('G4 ' + (mode === 'touch' ? 'จอสัมผัส 844×390' : 'จอคอม 1100×760'), () => {
  test.use(mode === 'touch' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 760 } });
  test('ป้ายของตก ป้ายหมู่บ้าน ปุ่มคุย และข้อความเต็มกระเป๋า', async ({ page }) => {
    test.setTimeout(300000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.stack)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
    await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
    await page.waitForFunction(() => window.__updStarted && window.__rpgDebug, null, { timeout: 45000 });
    const ev = (f, a) => page.evaluate(f, a);
    const frames = async () => { const f = await ev(() => window.__rpgDebug.scene().game.loop.frame); await page.waitForFunction((n) => window.__rpgDebug.scene().game.loop.frame > n + 2, f, { timeout: 45000 }); };
    // ข้อความในฉากที่ตรงกับคำ (รวมของนอกจอที่ถูกพักไว้) → กรอบบนจอ
    const texts = (re, all) => ev(([s, all]) => { const D = window.__rpgDebug, r = new RegExp(s); return D.scene().children.list.concat(D.parked()).filter((o) => o.type === 'Text' && o.visible && (all || o.alpha > 0) && r.test(o.text)).map((o) => { const b = o.getBounds(); return { t: o.text, x: b.x, y: b.y, w: b.width, h: b.height, color: o.style.color }; }); }, [re.source, !!all]);
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    await ev(() => { const D = window.__rpgDebug; D.monsters().forEach((m) => { m.alive = false; m.respawnAt = 1e15; m.gfx.setVisible(false); }); });

    // ป้ายชื่อในหมู่บ้าน: ฤๅษี ร้านค้า ศิลาแผนที่ ไม่ทับกัน
    await ev(() => window.__rpgDebug.tp(5.6, 24.4)); await frames();
    const [shop, rishi, altar] = await Promise.all([texts(/^ร้านค้า$/, true), texts(/^มุนี · ฤๅษี$/, true), texts(/^ศิลาแผนที่$/, true)]);
    expect([shop.length, rishi.length, altar.length]).toEqual([1, 1, 1]);
    expect(hit(shop[0], rishi[0]) || hit(shop[0], altar[0]) || hit(rishi[0], altar[0])).toBe(false);
    const mid = (o) => [o.x + o.w / 2, o.y + o.h / 2], [sx, sy] = mid(shop[0]), [rx, ry] = mid(rishi[0]); // กึ่งกลางป้าย = จุดวาง ไม่ขึ้นกับความกว้างฟอนต์ของเครื่อง
    expect(Math.hypot(sx - rx, sy - ry), 'ฤๅษีต้องยืนห่างร้านค้า').toBeGreaterThan(80);

    // ต้นไม้/อาคารที่อยู่หน้าตัวละครตรงศิลาแผนที่ต้องจางลง (กรอบภาพคลุมตัวและวาดทับ) · ภาพจาก assets/rpg/env ชื่ออยู่ที่เฟรม ไม่ใช่ texture
    await ev(() => { // ยืนหลังต้นใหญ่ต้นแรกที่เดินไปถึงได้
      const D = window.__rpgDebug, o = D.iso(0, 0), t = D.scene().children.list.concat(D.parked()).filter((i) => i.type === 'Image' && i.frame.name === 'tree_large')
        .map((i) => { const a = (i.x - o.x) / 32, b = (i.y - o.y) / 16; return [(a + b) / 2 - 1.4, (b - a) / 2 - 1.4]; }).find(([x, y]) => x > 2 && y > 2 && x < 158 && y < 118 && !D.solid(x, y)); // ต้นเดียวกับก่อนขยายแผนที่
      D.tp(t[0], t[1]);
    }); await frames();
    const covering = () => ev(() => { const D = window.__rpgDebug, [gx, gy] = D.me(), p = D.iso(gx, gy), px = p.x, py = p.y - 8, depth = (gx + gy) * 10;
      return D.scene().children.list.concat(D.parked()).filter((o) => o.type === 'Image' && o.visible && [o.texture.key, o.frame.name].some((k) => /^(tree_|house|home|blacksmith|stables|barracks|archery)/.test(k)) && o.depth > depth && o.getBounds().contains(px, py)).map((o) => o.alpha); });
    expect((await covering()).length).toBeGreaterThan(0);
    await expect.poll(async () => Math.max(...(await covering())), { timeout: 45000 }).toBeLessThan(0.6);
    // ศิลาแผนที่ไม่มีภาพ ป้ายชื่อจึงห้ามถูกต้นไม้/อาคารบัง
    expect(await ev(() => { const D = window.__rpgDebug, all = D.scene().children.list.concat(D.parked()), t = all.find((o) => o.type === 'Text' && o.text === 'ศิลาแผนที่'), b = t.getBounds();
      return all.filter((o) => o.type === 'Image' && o.visible && o.depth > t.depth && [o.texture.key, o.frame.name].some((k) => /^(tree_|house|home|blacksmith|stables|barracks|archery)/.test(k)) && o.getBounds().contains(b.centerX, b.centerY)).map((o) => o.texture.key); })).toEqual([]);

    // ปุ่มคุยของจอคอมไม่ทับแถบกลิ้ง
    if (mode === 'desk') {
      await ev(() => window.__rpgDebug.tp(3.9, 25.6)); await frames();
      const prompt = (await texts(/^\[F\] /))[0];
      const side = await page.locator('.rpg-side').boundingBox(), canvas = await page.locator('canvas').first().boundingBox();
      expect(hit({ x: prompt.x + canvas.x, y: prompt.y + canvas.y, w: prompt.w, h: prompt.h }, { x: side.x, y: side.y, w: side.width, h: side.height })).toBe(false);
    }

    // ของตกกองเดียวกัน: ป้ายไม่ซ้อนกัน
    await ev(() => { const D = window.__rpgDebug, P = window.RpgCore; let s = 11; P.setRng(() => { s = (s * 16807) % 2147483647; return s / 2147483647; }); D.chars().level = 30; D.tp(14, 16); for (let i = 0; i < 4; i++) D.gearDrop({ x: 17, y: 17, tier: 3, boss: true, area: 'world' }); });
    await frames();
    const labels = await ev(() => window.__rpgDebug.groundLoot.map((g) => { const b = g.t.getBounds(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }));
    expect(labels.length).toBeGreaterThan(6);
    expect(labels.flatMap((a, i) => labels.slice(i + 1).filter((b) => hit(a, b))).length).toBe(0);

    // เซฟที่มีของเกินช่อง: ถอดไม่ได้ เก็บไม่ได้ ของไม่หาย และข้อความเด้งเป็นสีแดงพร้อมจำนวน
    // อ่านข้อความเด้งในจังหวะเดียวกับที่สั่ง (ข้อความจางเองตามเวลา เครื่องช้าอ่านไม่ทัน)
    const before = await ev(() => { const D = window.__rpgDebug, P = window.RpgCore, G = D.gear(); G.inv.length = 0; for (let i = 0; i < 48; i++) G.inv.push(P.makeItem('sword', 10, 'normal')); const g = D.groundLoot.find((x) => x.pay.item); const ground = D.groundLoot.length, ok = D.pickupGround(g); const t = D.scene().children.list.find((o) => o.type === 'Text' && /48\/40/.test(o.text) && o.alpha > 0); return { ground, ok, color: t && t.style.color }; });
    expect(before.ok).toBe(false);
    expect(before.color).toBe('#fecaca');
    expect(await ev(() => [window.__rpgDebug.gear().inv.length, window.__rpgDebug.groundLoot.length])).toEqual([48, before.ground]);
    const far = await ev(() => { const D = window.__rpgDebug, s = D.scene(); D.tp(30, 30); D.panels.forgeMenu(); const box = (o) => { const b = o.getBounds(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }; return { toast: box(s.children.list.find((o) => o.type === 'Text' && /ร้านตีเหล็ก/.test(o.text) && o.alpha > 0)), map: (() => { const r = document.querySelector('.h-map').getBoundingClientRect(), g = document.querySelector('#game-container').getBoundingClientRect(); return { x: r.x - g.x, y: r.y - g.y, w: r.width, h: r.height }; })() }; });
    expect(far.map.w).toBeGreaterThan(80);
    expect(hit(far.toast, far.map), 'ข้อความเด้งไม่ทับแผนที่เล็ก').toBe(false);

    // บทพูดยาว (นักสำรวจ): ข้อความอยู่ในกรอบเหนือปุ่มปิด
    if (mode === 'desk') {
      await ev(() => window.__rpgDebug.panels.say('นักสำรวจ', window.RpgContent.flat(window.RpgContent.lang()).npc.explorer.lines.concat('ถ้าอยากได้ทักษะเพิ่ม ต้องเก็บเลเวลก่อน')));
      await frames();
      const say = page.locator('#t-say'), lines = await ev(() => window.RpgContent.flat(window.RpgContent.lang()).npc.explorer.lines); let n = 0;
      for (;; n++) { // ทุกบรรทัดอ่านได้เต็ม อยู่ในกล่อง ในจอ ไม่ชนปุ่มปิด
        const r = await say.evaluate((e) => { const box = (x) => x.getBoundingClientRect(), p = box(e.querySelector('p')), w = e.querySelector('.t-say'), c = box(e.querySelector('header button')), b = box(e.querySelector('.t-box')); return { text: e.querySelector('p').textContent, over: w.scrollHeight - w.clientHeight, top: p.top - c.bottom, bottom: b.bottom - p.bottom, left: b.left, right: innerWidth - b.right, low: innerHeight - b.bottom, high: c.top }; });
        expect(r.over).toBeLessThanOrEqual(1); expect(r.text.length).toBeGreaterThan(0); for (const k of ['bottom', 'left', 'right', 'low', 'high']) expect(r[k], k).toBeGreaterThanOrEqual(0); expect(r.top, 'top').toBeGreaterThanOrEqual(-8);
        if (n < lines.length) expect(r.text).toBe(lines[n]); else break;
        await say.locator('[data-k=next]').click();
      }
      expect(n + 1).toBeGreaterThan(5); await say.locator('[data-k=next]').click(); await expect(say).toBeHidden();
      await ev(() => window.__rpgDebug.panels.say('นักสำรวจ', ['ทดสอบ'])); await expect(say).toBeVisible();
      await page.keyboard.press('Escape'); await expect(say).toBeHidden();
    }
    expect(errors).toEqual([]);
  });
});

test('ปิดหน้าระหว่างท่าล้ม (เซฟค้าง HP 0) เปิดใหม่ต้องฟื้น ไม่เดินด้วยเลือด 0', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  const ready = () => page.waitForFunction(() => window.__updStarted && window.__rpgDebug, null, { timeout: 45000 });
  await ready();
  await page.evaluate(() => { const D = window.__rpgDebug; D.tp(18, 13); D.chars().hp = 1; for (let i = 0; i < 60 && D.chars().hp > 0; i++) D.applyPlayerDamage(99999, 'phys', 99, 0, 0); });
  expect(await page.evaluate(() => window.__rpgDebug.chars().hp)).toBe(0);
  await page.reload();
  await page.getByRole('button', { name: 'เล่นต่อ' }).click();
  await ready();
  expect(await page.evaluate(() => window.__rpgDebug.chars().hp)).toBeGreaterThan(0);
});

test('กระเป๋าเกิน 40 ช่อง (เซฟที่แปลงมา) ขาย ถอด สวม เก็บของ และโหลดใหม่ ของไม่หาย', async ({ page }) => {
  test.setTimeout(300000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.stack));
  await page.goto('/rpg.html?debug=1'); await page.locator('#rpg-name').fill('Tan');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  const ready = () => page.waitForFunction(() => window.__updStarted && window.__rpgDebug, null, { timeout: 45000 });
  await ready();
  const ev = (f, a) => page.evaluate(f, a);
  const ids = () => ev(() => { const g = window.__rpgDebug.gear(); return g.inv.concat(Object.values(g.eq)).map((i) => i.id).sort(); });
  const size = () => ev(() => window.__rpgDebug.gear().inv.length);
  await ev(() => { const D = window.__rpgDebug, P = window.RpgCore, G = D.gear(); D.monsters().forEach((m) => { m.alive = false; m.respawnAt = 1e15; }); G.inv.length = 0; for (let i = 0; i < 48; i++) G.inv.push(P.makeItem('sword', 1, 'normal')); G.eq.weapon = P.makeItem('sword', 1, 'normal'); });
  const all = await ids();
  await page.keyboard.press('KeyI');
  await expect(page.locator('[data-k="bag:47"]')).toBeVisible();
  await expect(page.locator('.rpg-win')).toContainText('48/40');
  await page.locator('[data-k="eq:weapon"]').click(); await page.locator('[data-k="unequip"]').click();
  expect(await size()).toBe(48);
  await page.locator('[data-k="bag:0"]').dblclick(); // สลับกับของที่สวม
  expect(await size()).toBe(48); expect(await ids()).toEqual(all);
  const gold = await ev(() => window.__rpgDebug.chars().gold);
  await page.locator('[data-k="bag:0"]').click(); await page.locator('[data-k="sell"]').click();
  expect(await size()).toBe(47);
  expect(await ev(() => window.__rpgDebug.chars().gold)).toBeGreaterThan(gold);
  await page.keyboard.press('Escape');
  // เก็บของตอนเกินช่อง: ของยังอยู่บนพื้น · พอเหลือ 39 จึงเก็บได้
  const drop = await ev(() => { const D = window.__rpgDebug, P = window.RpgCore; let s = 7; P.setRng(() => { s = (s * 16807) % 2147483647; return s / 2147483647; }); const [x, y] = D.me(); for (let i = 0; i < 6 && !D.groundLoot.some((g) => g.pay.item); i++) D.gearDrop({ x: x + 6, y: y + 6, tier: 3, boss: true, area: 'world' }); window.__g = D.groundLoot.find((g) => g.pay.item); return { ok: D.pickupGround(window.__g), id: window.__g.pay.item.id }; });
  expect(drop.ok).toBe(false); expect(await size()).toBe(47);
  expect(await ev(() => window.__rpgDebug.groundLoot.includes(window.__g))).toBe(true);
  await ev(() => window.__rpgDebug.gear().inv.splice(39));
  expect(await ev(() => window.__rpgDebug.pickupGround(window.__g))).toBe(true);
  expect(await size()).toBe(40); expect(await ids()).toContain(drop.id);
  // ของเกินช่องต้องรอดการโหลดใหม่ (ensureGear ไม่ตัดทิ้ง)
  await ev(() => { const D = window.__rpgDebug, P = window.RpgCore; for (let i = 0; i < 8; i++) D.gear().inv.push(P.makeItem('sword', 1, 'normal')); });
  await page.keyboard.press('KeyI'); await page.locator('[data-k="bag:47"]').click(); await page.locator('[data-k="sell"]').click(); // การขายบันทึกเซฟ
  const before = await ids();
  await page.reload(); await page.getByRole('button', { name: 'เล่นต่อ' }).click(); await ready();
  expect(await size()).toBe(47); expect(await ids()).toEqual(before);
  // ของบนพื้นที่เก็บแล้วต้องไม่ทิ้ง tween วนไม่จบไว้ (เล่นนานแล้วค้างสะสม)
  expect(await ev(async () => { const D = window.__rpgDebug, [x, y] = D.me(); D.gear().inv.length = 0; for (let i = 0; i < 4; i++) D.gearDrop({ x: x + 6, y: y + 6, tier: 3, boss: true, area: 'world' }); D.groundLoot.slice().forEach((q) => D.pickupGround(q));
    const f = D.scene().game.loop.frame; while (D.scene().game.loop.frame < f + 5) await new Promise((r) => setTimeout(r, 100));
    return D.scene().tweens.getTweens().filter((t) => t.targets.some((o) => o.type && !o.scene)).map((t) => { const o = t.targets[0]; return o.type + ":" + ((o.texture && o.texture.key) || "") + ":" + t.data.map((d) => d.key).join(); }); })).toEqual([]);
  expect(errors).toEqual([]);
});
