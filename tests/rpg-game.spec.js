// rpg-game.spec.js — ตรรกะเกมในเบราว์เซอร์ด้วย Phaser จำลอง (fixtures/rpg-phaser-mock.js): ของดรอป สถานะผิดปกติ ท่าบอส ยันต์ เส้นทางวิชา ม้วนแผนที่ สำนัก + หน้าต่าง DOM
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const MOCK = fs.readFileSync(path.join(__dirname, 'fixtures', 'rpg-phaser-mock.js'), 'utf8');

test('เกมรันครบเส้นทางหลักด้วย Phaser จำลอง', async ({ page: pg }) => {
  test.setTimeout(120000);
  const errs = []; pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await pg.route('**/vendor/phaser/**', (r) => r.fulfill({ contentType: 'text/javascript', body: MOCK }));
  await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.fulfill({ body: '' }));
  await pg.setViewportSize({ width: 900, height: 600 });
  await pg.goto('/rpg.html?debug=1');
  await pg.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await pg.waitForFunction(() => window.__ready || (window.__errs && window.__errs.length), null, { timeout: 15000 });
  for (let i = 0; i < 5; i++) await pg.evaluate(() => window.__tick());
  // กด Shift / Q / R / I ผ่าน handler ที่เกมลงทะเบียนไว้
  for (const ev of ["keydown-SHIFT", "keydown-Q", "keydown-R", "keydown-SPACE"]) { await pg.evaluate((e) => { const h = window.__kb[e]; if (h) h(); else window.__errs.push("no handler " + e); }, ev); await pg.evaluate(() => window.__tick()); }
  await pg.keyboard.press("KeyI"); await pg.evaluate(() => window.__tick());
  await pg.keyboard.press("Escape");
  const r = await pg.evaluate(() => {
    const D = window.__rpgDebug, out = {}; const ms = D.monsters(); out.monsters = ms.length; window.__yants0 = { ...D.gear().yants }; // นับยันต์เริ่มต้นก่อนฆ่าตัวแรก (มอนสเตอร์สุ่มดรอปยันต์เข้ากระเป๋า)
    const rar = {}; ms.forEach((m) => { rar[m.rar ? m.rar.rarity : "none"] = (rar[m.rar ? m.rar.rarity : "none"] || 0) + 1; }); out.rar = rar;
    const m = ms.find((x) => x.alive && !x.boss) || ms[0];
    for (let i = 0; i < 60; i++) D.gearDrop(m); window.__tick(); out.ground = D.groundLoot.length;
    D.dodgeRoll(); window.__tick();
    const hp0 = D.chars().hp; const d = D.applyPlayerDamage(10, "fire", 5, m.x, m.y); out.dmg = d; out.hpAfter = D.chars().hp - hp0;
    // ฆ่ามอนสเตอร์ผ่าน applyDamage → ต้องมีดรอป + สตั๊นทำงาน
    const g0 = D.groundLoot.length; m.hp = m.maxHp = 50; let stunned = false;
    for (let i = 0; i < 12 && m.alive; i++) { D.applyDamage({ type: "monster", ref: m }, 6, "t", false); if (m.stunUntil > Date.now()) stunned = true; }
    out.stunned = stunned; out.alive = m.alive; window.__tick();
    // ฟื้นคืนชีพมอนสเตอร์ (เส้นทาง respawn) ไม่ควร error
    return out;
  });
  const ar = await pg.evaluate(() => {
    const D = window.__rpgDebug, out = {}, real = Date.now, ms = D.monsters();
    const fresh = () => { const m = ms.find((x) => x.alive && !x.boss && !x.used); m.used = true; m.maxHp = 100; m.hp = 1000; m.rar = { ...(m.rar || {}), dtype: "phys", rarity: "normal", stunRes: 1 }; return m; };
    const hit = (m, d, e, b) => { D.ctx(e, b); D.applyDamage({ type: "monster", ref: m }, d, "t"); D.ctx(null, null); };
    let m = fresh(); hit(m, 40, "fire", 0); window.__tick(); out.ignite = !!(m.ail && m.ail.ignite);
    const hp1 = m.hp; Date.now = () => real() + 1100; window.__tick(); window.__tick(); out.igniteTick = m.hp < hp1; Date.now = real;
    m = fresh(); hit(m, 40, "cold", 0); out.chill = !!(m.ail && m.ail.chill && m.ail.chill.slow > 0.4); hit(m, 40, "cold", 0); hit(m, 40, "cold", 0);
    out.frozen = !!(m.ail && m.ail.frozenUntil > Date.now()) && m.stunUntil > Date.now(); window.__tick(); out.iceFx = !!m.iceFx;
    m.hp = 5; hit(m, 30, null, 0); window.__tick(); out.shatterDead = !m.alive && !m.iceFx;
    m = fresh(); hit(m, 40, "lightning", 0); out.shock = !!(m.ail && m.ail.shock); const h0 = m.hp; hit(m, 10, null, 0); out.shockBonus = h0 - m.hp > 10;
    m = fresh(); hit(m, 20, null, 1); out.bleed = !!(m.ail && m.ail.bleed);
    Date.now = () => real() + 200000; for (let i = 0; i < 4; i++) window.__tick(); Date.now = real; // เวลาผ่านไปมาก: ต้องไม่ error
    return out;
  });
  const pa = await pg.evaluate(() => {
    const D = window.__rpgDebug, out = {}, real = Date.now;
    D.tp(18, 13); // นอกหมู่บ้าน (ในรั้วไม่โดนดาเมจ)
    D.chars().hp = 50; // ไม่ต้องกลัวตายระหว่างเทสต์: ดาเมจสูงมากพอให้ติดสถานะ
    for (let i = 0; i < 40 && !(D.pAil().chill); i++) D.applyPlayerDamage(30, "cold", 5, 0, 0);
    out.pChill = !!D.pAil().chill;
    for (let i = 0; i < 40 && !(D.pAil().ignite); i++) D.applyPlayerDamage(30, "fire", 5, 0, 0);
    out.pIgnite = !!D.pAil().ignite;
    for (let i = 0; i < 40 && !(D.pAil().shock); i++) D.applyPlayerDamage(30, "lightning", 5, 0, 0);
    out.pShock = !!D.pAil().shock;
    for (let i = 0; i < 20 && !(D.pAil().frozenUntil > Date.now()); i++) D.applyPlayerDamage(60, "cold", 5, 0, 0);
    out.pFrozen = D.pAil().frozenUntil > Date.now();
    window.__tick();
    Date.now = () => real() + 9000; for (let i = 0; i < 3; i++) window.__tick();
    const gone = (a) => !a || Date.now() >= a.until; // หมดเวลาแล้วต้องไม่ออกฤทธิ์
    out.pClears = gone(D.pAil().chill) && gone(D.pAil().ignite) && gone(D.pAil().shock) && !(D.pAil().frozenUntil > Date.now()); Date.now = real;
    return out;
  });
  if (Object.values(pa).some((v) => v !== true)) errs.push("player ailment check failed: " + JSON.stringify(pa));
  const tg = await pg.evaluate(async () => {
    const D = window.__rpgDebug, out = {}, real = Date.now, ms = D.monsters(); let off = 20000; Date.now = () => real() + off; const wait = async () => { await new Promise((r) => setTimeout(r, 30)); off += 2000; }; // เดินเวลาข้ามช่วงอมตะของการกลิ้ง
    const mk = () => { const m = ms.find((x) => x.alive && !x.boss && !x.tg); m.tg = true; [m.x, m.y] = D.me(); m.stunUntil = 0; return m; };
    const hpNow = () => D.chars().hp;
    D.chars().hp = 9999; let m = mk(); let h0 = hpNow(); D.telegraph(m, "slam"); await wait(); out.slamHits = hpNow() < h0;
    m = mk(); h0 = hpNow(); D.dodgeRoll(); D.telegraph(m, "slam"); await wait(); out.rollDodges = hpNow() >= h0;
    m = mk(); h0 = hpNow(); m.stunUntil = Date.now() + 5000; D.telegraph(m, "slam"); await wait(); out.stunInterrupts = hpNow() >= h0;
    m = mk(); h0 = hpNow(); m.x += 8; m.y += 8; D.telegraph(m, "sweep"); await wait(); out.farSweepMisses = hpNow() >= h0;
    Date.now = real; return out;
  });
  const gm = await pg.evaluate(async () => {
    const D = window.__rpgDebug, out = {}, real = Date.now, ms = D.monsters(); let off = 50000; Date.now = () => real() + off; const wait = async () => { await new Promise((r) => setTimeout(r, 30)); off += 30000; };
    const P = window.RpgCore, C = D.chars(), G = D.gear(), eq = G.eq, bare = { ...eq }; out.starter = window.__yants0["ys_brutal:0"] === 1 && window.__yants0["ys_effic:0"] === 1 && window.__yants0["ys_swift:0"] === 1;
    const wear = (...ids) => { P.YANT_SLOTS.forEach((k) => delete eq[k]); ids.forEach((id, i) => { const k = P.YANT_SLOTS[i]; eq[k] = P.makeItem({ weapon: "sword", body: "body_ar", helm: "helm_ar" }[k] || P.BASES.find((b) => b.slot === k).id, 5, "normal"); eq[k].yant = id; }); D.recalc(); };
    const mkm = () => { const m = ms.find((x) => x.alive && !x.boss && !x.gg); m.gg = true; m.maxHp = 100000; m.hp = 100000; m.x = C.x; m.y = C.y; return m; };
    mkm(); const cost = async () => { const [mx, my] = D.me(); ms.filter((q) => q.gg).forEach((q) => { q.x = mx; q.y = my; q.alive = true; q.hp = q.maxHp; q.stunUntil = 0; }); C.hp = Math.max(C.hp, 20); C.mp = D.maxMp(); const m0 = C.mp; D.cast(0); const a1 = C.mp; await wait(); return m0 - a1; };
    wear(); const base = await cost(); out.baseCost = base > 0;
    wear("ys_brutal:0"); const c2 = await cost(); out.brutalCostsMore = c2 > base; wear("ys_effic:2"); const c3 = await cost(); out.efficCostsLess = c3 > 0 && c3 < base;
    wear("ys_leech:2", "ys_chain:2", "ys_echo:2"); C.hp = 20; await cost(); out.leech = C.hp > 20;
    wear("ys_swift:2", "ys_eagle:2", "ys_bleed:2"); await cost();
    // ยันต์ธาตุเข้าค่ารวมของตัวละคร · ถอดแล้วกลับค่าเดิม
    wear("ye_fire:0"); out.elem = D.stats().addFire > 0; wear(); out.elemOff = !D.stats().addFire;
    P.YANT_SLOTS.forEach((k) => delete eq[k]); Object.assign(eq, bare); D.recalc();
    const n0 = Object.values(G.yants).reduce((a, b) => a + b, 0); const rm = ms.find((x) => x.alive && !x.boss); rm.rar = { ...(rm.rar || {}), rarity: "rare" }; for (let i = 0; i < 200; i++) D.gearDrop(rm); out.dropsYant = Object.values(G.yants).reduce((a, b) => a + b, 0) > n0;
    Date.now = real; return out;
  });
  if (Object.values(gm).some((v) => v !== true)) errs.push("yant check failed: " + JSON.stringify(gm));
  const G = (fn, arg) => pg.evaluate(fn, arg);
  // หน้าต่างยันต์: ใส่ → ถอด → รวมไม่ได้ถ้าไม่อยู่ข้างช่าง
  await G(() => { const d = window.__rpgDebug, g = d.gear(), P = window.RpgCore; g.eq.weapon = P.makeItem("sword", 5, "normal"); g.yants["ys_brutal:0"] = 3; d.recalc(); });
  await pg.keyboard.press("KeyG"); await expect(pg.locator(".yantSkill-win.open")).toHaveCount(1); await expect(pg.locator("[data-piece]")).toHaveCount(5);
  await pg.locator('[data-yant="ys_brutal:0"]').click(); await pg.locator('[data-k="merge"]').click({ force: true }); expect(await G(() => window.__rpgDebug.gear().yants["ys_brutal:0"])).toBe(3);
  await pg.locator('[data-piece="weapon"]').click(); expect(await G(() => [window.__rpgDebug.gear().eq.weapon.yant, window.__rpgDebug.gear().yants["ys_brutal:0"]])).toEqual(["ys_brutal:0", 2]);
  await pg.locator('[data-k="off:weapon"]').click(); expect(await G(() => [window.__rpgDebug.gear().eq.weapon.yant || null, window.__rpgDebug.gear().yants["ys_brutal:0"]])).toEqual([null, 3]);
  await pg.keyboard.press("Escape"); await pg.keyboard.press("Escape"); await expect(pg.locator(".hw.open")).toHaveCount(0);
  // เส้นทางวิชา: เปิดเรียงจากซ้าย มีผลกับค่าจริง และล้างที่ฤๅษีได้แต้มคืนครบ
  const lv0 = await G(() => { const C = window.__rpgDebug.chars(), l = C.level; C.level = 12; return l; });
  const hp0 = await G(() => { window.__rpgDebug.recalc(); return JSON.stringify(window.__rpgDebug.stats()); });
  await pg.keyboard.press("KeyT"); await expect(pg.locator(".tr-win.open")).toHaveCount(1); await expect(pg.locator("[data-node]")).toHaveCount(24);
  await pg.locator('[data-node="a3"]').click(); await pg.locator('.tr-win [data-k="open"]').click({ force: true }); expect(await G(() => window.__rpgDebug.paths().a)).toBe(0);
  await pg.locator('[data-node="a1"]').click(); for (let i = 0; i < 3; i++) await pg.locator('.tr-win [data-k="open"]').click();
  expect(await G(() => window.__rpgDebug.paths())).toEqual({ a: 3, b: 0, c: 0 }); expect(await G(() => JSON.stringify(window.__rpgDebug.stats()))).not.toBe(hp0);
  await pg.keyboard.press("Escape");
  await G((l) => { const d = window.__rpgDebug, p = d.paths(); p.a = 0; d.chars().level = l; d.recalc(); }, lv0); expect(await G(() => JSON.stringify(window.__rpgDebug.stats()))).toBe(hp0);
  const wd = await pg.evaluate(() => {
    const D = window.__rpgDebug, out = {}, ms = D.monsters().filter((m) => !m.area || m.area === "world");
    out.grid = D.grid()[0] === 160 && D.grid()[1] === 120;
    out.biomes = D.biomeAt(10, 10) === "start" && D.biomeAt(100, 20) === "frost" && D.biomeAt(30, 75) === "wastes" && D.biomeAt(100, 75) === "abyss" && D.biomeAt(60, 12) === "badlands";
    const far = ms.filter((m) => m.far === true && !m.boss && m.camp == null); out.farCount = far.length === 85 && far.every((m) => ["frost", "wastes", "abyss"].includes(D.biomeAt(m.homeX, m.homeY)) && m.mapDmg > 1);
    { const cm = ms.filter((m) => m.camp != null); out.camps = cm.length === 110 && new Set(cm.map((m) => m.camp)).size === 22 && cm.filter((m) => m.campLeader).length === 22 && cm.every((m) => m.fixed); }
    out.oldCount = ms.filter((m) => !m.far && !m.boss && m.camp == null).length === 90 && ms.filter((m) => !m.far && !m.boss && m.camp == null).every((m) => !["frost", "wastes", "abyss"].includes(D.biomeAt(m.homeX, m.homeY)));
    out.farBosses = ["frost", "wastes", "abyss"].every((k) => ms.some((m) => m.boss && m.bossKey === k));
    let ok = true; for (let i = 0; i < 80; i++) { const n = D.spawnMonster(i % 2 === 0), far = !!D.pocketAt(n.x, n.y) || ["frost", "wastes", "abyss"].includes(D.biomeAt(n.x, n.y)); if (far !== (i % 2 === 0)) ok = false; } out.spawnSplit = ok;
    return out;
  });
  if (Object.values(wd).some((v) => v !== true)) errs.push("world check failed: " + JSON.stringify(wd));
  const mp = await pg.evaluate(async () => {
    const D = window.__rpgDebug, M = D.maps, P = window.RpgCore, C = D.chars(), out = {}, g = M.state(), ms = D.monsters();
    out.starter = g.bag.length === 0 || g.bag.every((w) => w.tier >= 1);
    const slots = ms.filter((m) => m.area === "mp1"); out.slots = slots.length === 25 && slots.filter((m) => m.boss).length === 1;
    const w = { tier: 6, seed: 12345, uid: 500, mods: [{ id: "hp", v: 60 }, { id: "pack", v: 40 }, { id: "dmg", v: 30 }] };
    const r = M.configure(w); const act = slots.filter((m) => m.mapActive && !m.boss), boss = slots.find((m) => m.boss);
    out.packScaled = r.active === 20 && act.length === 20 && M.alive() === 20;
    out.hpScaled = act.every((m) => m.maxHp >= 100 && m.mapDmg > 1.4) && boss.maxHp > act.reduce((s, m) => s + m.maxHp, 0) / act.length * 2 && boss.alive && boss.title.includes("6");
    // ผังมาจาก seed: ทุกตัวยืนบนพื้นที่เดินถึง ไม่ทับกำแพง · seed เดิมได้ผังเดิม
    { const L = P.scrollLayout(12345), ox = Math.min(...slots.map((m) => m.homeX)), at = act.map((m) => [m.homeX, m.homeY].join()).sort().join("|"), n0 = D.walls().length;
      out.layout = act.every((m) => D.walls().every((t) => t.area !== "mp1" || Math.hypot(t.x - m.homeX, t.y - m.homeY) > 0.9)) && ox > 0 && L.mons.length === 24;
      M.configure(w); out.sameSeed = act.map((m) => [m.homeX, m.homeY].join()).sort().join("|") === at && D.walls().length === n0; }
    out.noRespawn = slots.filter((m) => !m.mapActive).every((m) => !m.alive && m.respawnAt === Infinity);
    M.setArea("mp1"); out.status = /ระดับ 6 /.test(M.status()) && /\b(1[6-9]|20)\b/.test(M.status()); out.quant = M.quant() > 20;
    const gold0 = C.gold, bag0 = g.bag.length, ground0 = D.groundLoot.length;
    boss.hp = 1; D.applyDamage({ type: "monster", ref: boss }, 9999, "t", false); window.__tick();
    out.bossDead = !boss.alive; window.__tick(); window.__tick(); out.done = M.run().done === true && M.status().includes("🗺️");
    out.rewards = C.gold > gold0 && g.bag.length === bag0 + 1 && g.done >= 1 && g.best === 6 && D.groundLoot.length > ground0;
    const dead = act[0]; dead.rar = null; dead.hp = 1; D.applyDamage({ type: "monster", ref: dead }, 9999, "t", false); out.noWayDropInMap = g.bag.length === bag0 + 1; // มอนแรร์ในแผนที่มีโอกาสดรอปม้วนได้ จึงวัดกับมอนธรรมดา
    // เฟส G: ม็อดใหม่ + ท่าบอส
    M.setArea("world");
    const w2 = { tier: 5, seed: 999, uid: 501, mods: [{ id: "regen", v: 2 }, { id: "haste", v: 20 }, { id: "burn", v: 2 }] };
    M.configure(w2); const bs = slots.find((m) => m.boss), a2 = slots.filter((m) => m.mapActive && !m.boss);
    out.g_mods = a2.every((m) => Math.abs(m.mapSpd - 1.2) < 1e-9 && m.mapRegen === 2) && P.BOSS_KITS.includes(bs.kit) && bs.mapSpd === 1.2;
    M.setArea("mp1"); C.hp = 999;
    let thrown = null; try { D.telegraph(bs, "barrage"); D.telegraph(bs, "charge"); for (let i = 0; i < 6; i++) window.__tick(); } catch (e) { thrown = String(e && e.stack || e); }
    out.g_patterns = thrown === null; if (thrown) out.g_err = thrown;
    M.setArea("world");
    M.setArea("world"); out.statusEmpty = M.status() === "";
    // ม้วนนอกแมพ: มอนหายากของแดนชั้นในเท่านั้น
    const inner = ms.find((m) => m.alive && m.far && !m.boss), outer = ms.find((m) => m.alive && !m.far && !m.boss && m.area !== "mp1"), rare = (m) => { m.rar = { ...(m.rar || {}), rarity: "rare" }; };
    rare(inner); rare(outer); g.bag.length = 0; for (let i = 0; i < 100; i++) D.gearDrop(outer); out.outerNone = g.bag.length === 0; for (let i = 0; i < 100; i++) D.gearDrop(inner); out.innerDrops = g.bag.length > 0;
    return out;
  });
  if (Object.values(mp).some((v) => v !== true)) errs.push("map check failed: " + JSON.stringify(mp));
  await G(() => window.__rpgDebug.tp(18, 13)); await pg.keyboard.press("KeyN"); await pg.evaluate(() => window.__tick());
  await expect(pg.locator(".mp-win.open")).toHaveCount(1); await pg.locator(".mp-card").first().click(); await pg.locator(".mp-go").click({ force: true });
  expect(await G(() => window.__rpgDebug.area())).toBe("world"); await expect(pg.locator(".mp-win.open .hw-note")).not.toBeEmpty(); await pg.keyboard.press("Escape"); // ไกลจาก Map Shrine
  const as = await pg.evaluate(() => {
    const D = window.__rpgDebug, C = D.chars(), P = window.RpgCore, A = D.school(), g = D.maps.state(), out = {}, cls = C.classId, o = P.SCHOOLS[cls][0];
    D.recalc(); const h0 = D.maxHp(), a0 = D.stats().armour, pd0 = D.stats().pctDmg, before = { ...D.stats() };
    A.open = true; A.pick = o.id; A.nodes = [1, 2, 3]; D.recalc(); const s = D.stats(), sum = {};
    o.nodes.slice(0, 3).forEach((n) => n[1].forEach(([k, v]) => { if (k === "allRes") { ["resFire", "resCold", "resLightning"].forEach((r) => (sum[r] = (sum[r] || 0) + v)); } else sum[k] = (sum[k] || 0) + v; }));
    out.applied = Object.entries(sum).filter(([k]) => !/Pct$/.test(k)).every(([k, v]) => Math.abs((s[k] || 0) - (before[k] || 0) - v) < 1e-6) && Object.keys(sum).length > 0;
    A.pick = null; A.nodes = []; D.recalc(); out.reset = D.maxHp() === h0 && D.stats().armour === a0 && D.stats().pctDmg === pd0;
    g.best = 0; A.open = false; return out;
  });
  if (Object.values(as).some((v) => v !== true)) errs.push("school check failed: " + JSON.stringify(as));
  await pg.evaluate(() => { const D = window.__rpgDebug; D.maps.state().best = 6; D.chars().gold = 9999; });
  await pg.keyboard.press("KeyJ"); await pg.evaluate(() => window.__tick());
  await expect(pg.locator(".as-win.open .as-card")).toHaveCount(2);
  await pg.locator(".as-card").first().click({ force: true }); expect(await G(() => window.__rpgDebug.school().pick), "ยังไม่ผ่านบททดสอบ").toBe(null);
  await pg.keyboard.press("Escape");
  // บททดสอบ: ใช้ขวดระหว่างสู้ = ไม่ผ่าน · รอบใหม่ไม่ใช้ = ผ่าน
  const trial = await G(() => {
    const real = Date.now; Date.now = () => real() + 1e7; // พ้นเวลาล็อกท่าที่บล็อกก่อนหน้าเดินนาฬิกาไว้
    const d = window.__rpgDebug, A = d.school(), C = d.chars(), key = window.RpgCore.trialBoss(C.zoneBossKills), boss = d.monsters().find((m) => m.boss && !m.dungeon && (m.bossKey || m.kind) === key), out = [];
    const kill = (potion) => { A.trial = key; boss.alive = true; boss.trialVoid = false; boss.maxHp = 5000; boss.hp = 4000; if (potion) { C.hp = 5; d.gear().flasks.life.ch = 99; window.__kb["keydown-Q"](); } boss.hp = 1; d.applyDamage({ type: "monster", ref: boss }, 9999, "t", false); out.push(boss.alive, A.open); };
    kill(true); kill(false); out.push(A.trial); Date.now = real; return out;
  });
  expect(trial).toEqual([false, false, false, true, null]);
  await pg.keyboard.press("KeyJ"); await pg.locator(".as-card").first().click();
  const open = async (n) => { await pg.locator(`[data-node="${n}"]`).last().click(); await pg.locator('.as-win [data-k="open"]').click({ force: true }); };
  await open(1); await open(2); await open(5); // 5 ไม่ติดกับที่เปิดไว้หรือแต้มหมดก็ต้องไม่พัง
  const p2 = await G(() => window.__rpgDebug.school().nodes.slice()); if (p2.slice(0, 2).join() !== "1,2") errs.push("school chain failed " + p2);
  await G(() => { const A = window.__rpgDebug.school(); A.pick = null; A.nodes = []; window.__rpgDebug.maps.state().best = 0; window.__rpgDebug.recalc(); });
  await pg.keyboard.press("Escape");
  if (Object.values(tg).some((v) => v !== true)) errs.push("telegraph check failed: " + JSON.stringify(tg));
  if (Object.values(ar).some((v) => v !== true)) { errs.push("ailment check failed: " + JSON.stringify(ar)); }
  const rs = await pg.evaluate(() => { const D = window.__rpgDebug, real = Date.now; const off = 200000; Date.now = () => real() + off; for (let i = 0; i < 5; i++) window.__tick(); Date.now = real;
    const ms = D.monsters(); return { alive: ms.filter((m) => m.alive).length, badHp: ms.filter((m) => m.alive && (!(m.hp > 0) || m.hp > m.maxHp + 1)).length, lootLeft: D.groundLoot.length }; });
  await pg.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const saved = await pg.evaluate(() => Object.keys(localStorage));
  const gear = await pg.evaluate(() => { const v = localStorage.getItem("tanot:rpg:save"); return v && JSON.parse(v).gear; });
  expect(gear, "เซฟต้องมี gear ระดับบน").toBeTruthy();
  const all = errs.concat(await pg.evaluate(() => window.__errs));
  expect(all.slice(0, 8), "runtime errors").toEqual([]);
});

test('หน้าต่างกระเป๋า/หลอมของ (DOM ล้วน) ใช้หิน ใส่แหวน ขายของ', async ({ page: pg }) => {
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  await pg.setViewportSize({ width: 1000, height: 700 });
  await pg.goto('/tests/fixtures/rpg-ui-stub.html');
  await pg.waitForFunction(() => window.ui);
  await pg.keyboard.press('KeyI'); await expect(pg.locator('.rpg-win.open')).toHaveCount(1);
  const K = (k) => pg.locator(`.rpg-win [data-k="${k}"]`), ev = (f) => pg.evaluate(f);
  await pg.locator('.rpg-cell').nth(0).dblclick();
  expect(await ev(() => !!gear.eq.weapon)).toBe(true);
  // ปลุก: เสนอ 3 ค่า ข้อเสนอเก็บในตัวไอเทม หินอื่นใช้ไม่ได้จนกว่าจะเลือก
  await K('stone:awaken').click(); expect(await ev(() => [gear.eq.weapon.offer.length, gear.eq.weapon.aff.length, gear.stones.awaken])).toEqual([3, 0, 4]);
  await pg.keyboard.press('Escape'); await pg.keyboard.press('KeyI'); await pg.locator('[data-slot="weapon"]').click(); await expect(pg.locator('.rpg-pick .hw-row')).toHaveCount(3);
  await K('stone:fill').click({ force: true }); expect(await ev(() => gear.stones.fill)).toBe(3); await expect(pg.locator('.rpg-win .hw-note')).toContainText('⚠️');
  const want = await ev(() => gear.eq.weapon.offer[1].id); await K('offer:1').click(); expect(await ev(() => [gear.eq.weapon.aff.map((a) => a.id), gear.eq.weapon.offer || null])).toEqual([[want], null]);
  await K('stone:fill').click(); await K('offer:0').click(); expect(await ev(() => gear.eq.weapon.aff.length)).toBe(2);
  // แยก → ได้เศษ → ฝังกลับ
  await K('stone:strip').click(); await K('strip:0').click(); expect(await ev(() => [gear.eq.weapon.aff.length, Object.values(gear.shards)])).toEqual([1, [1]]);
  await K('stone:embed').click(); await pg.locator('[data-k^="embed:"]').click(); expect(await ev(() => [gear.eq.weapon.aff.length, Object.keys(gear.shards).length, gear.stones.embed || 0])).toEqual([2, 0, 0]);
  for (let k = 0; k < 2; k++) { const ri = await ev(() => gear.inv.findIndex((i) => i.slot === 'ring')); await pg.locator('.rpg-cell').nth(ri).dblclick(); }
  expect(await ev(() => !!(gear.eq.ring1 && gear.eq.ring2))).toBe(true);
  const g0 = await pg.evaluate(() => getGold()); const ni = await pg.evaluate(() => gear.inv.findIndex((i) => i && i.rarity === 'normal'));
  await pg.locator('.rpg-cell').nth(ni).click(); await K('sell').click();
  expect(await pg.evaluate(() => getGold())).toBeGreaterThan(g0);
  await expect(pg.locator('.rpg-stats')).toContainText('ต้านไฟ');
  await pg.keyboard.press('Escape'); await expect(pg.locator('.rpg-win.open')).toHaveCount(0);
  // Ctrl/⌘ + ปุ่มลัด ไม่เปิดหน้าต่างเกม
  await pg.keyboard.press('Control+KeyI'); await expect(pg.locator('.rpg-win.open')).toHaveCount(0);
  expect(errs).toEqual([]);
});
