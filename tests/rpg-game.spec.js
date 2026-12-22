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
    const D = window.__rpgDebug, out = {}; const ms = D.monsters(); out.monsters = ms.length;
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
    const mk = () => { const m = ms.find((x) => x.alive && !x.boss && !x.tg); m.tg = true; m.x = D.chars().x; m.y = D.chars().y; m.stunUntil = 0; return m; };
    const hpNow = () => D.chars().hp;
    D.chars().hp = 9999; let m = mk(); let h0 = hpNow(); D.telegraph(m, "slam"); await wait(); out.slamHits = hpNow() < h0;
    m = mk(); h0 = hpNow(); D.dodgeRoll(); D.telegraph(m, "slam"); await wait(); out.rollDodges = hpNow() >= h0;
    m = mk(); h0 = hpNow(); m.stunUntil = Date.now() + 5000; D.telegraph(m, "slam"); await wait(); out.stunInterrupts = hpNow() >= h0;
    m = mk(); h0 = hpNow(); m.x += 8; m.y += 8; D.telegraph(m, "sweep"); await wait(); out.farSweepMisses = hpNow() >= h0;
    Date.now = real; return out;
  });
  const gm = await pg.evaluate(async () => {
    const D = window.__rpgDebug, out = {}, real = Date.now, ms = D.monsters(); let off = 50000; Date.now = () => real() + off; const wait = async () => { await new Promise((r) => setTimeout(r, 30)); off += 30000; };
    const g = D.yantSkills(), C = D.chars(); out.starter = g.bag.length >= 3;
    const def = D.skillList()[0], mkm = () => { const m = ms.find((x) => x.alive && !x.boss && !x.gg); m.gg = true; m.maxHp = 100000; m.hp = 100000; m.x = C.x; m.y = C.y; return m; };
    mkm(); const cost = async () => { const [mx, my] = D.me(); ms.filter((q) => q.gg).forEach((q) => { q.x = mx; q.y = my; q.alive = true; q.hp = q.maxHp; q.stunUntil = 0; }); C.hp = Math.max(C.hp, 20); C.mp = D.maxMp(); const m0 = C.mp; D.cast(0); const a1 = C.mp; await wait(); return m0 - a1; };
    const base = await cost(); out.baseCost = base > 0;
    const uid = (id) => g.bag.find((x) => x.id === id).uid;
    g.sock[def.id] = [uid("ys_brutal"), null]; { const e0 = D.skillYantIds(def)[0]; out.ids = (e0 && e0.id) === "ys_brutal" && e0.lv === 1; }
    const c2 = await cost(); out.brutalCost = c2 > base * 1.15 && c2 <= Math.ceil(base * 1.25) + 1;
    g.bag.push({ id: "ys_echo", uid: 99 }); g.sock[def.id] = [uid("ys_effic"), 99]; const c3 = await cost(); out.echoOnceCharged = c3 > 0 && c3 < base * 1.2;
    g.bag.push({ id: "ys_leech", uid: 98 }, { id: "ys_chain", uid: 97 }, { id: "ys_eagle", uid: 96 }, { id: "ys_bleed", uid: 95 }); g.sock[def.id] = [98, 97]; C.hp = 10; const m = ms.find((x) => x.gg); m.x = C.x; m.y = C.y; await cost(); out.leech = C.hp > 10;
    g.sock[def.id] = [uid("ys_swift"), 96]; await cost(); g.sock[def.id] = [95, 99]; await cost();
    g.sock[def.id] = [uid("ys_brutal"), uid("ys_brutal")]; D.skillYantIds(def);
    for (let i = 0; i < 2000 && g.bag.length <= 8; i++) D.gearDrop(ms.find((x) => x.alive)); out.dropsYantSkill = g.bag.length > 8;
    Date.now = real; return out;
  });
  if (Object.values(gm).some((v) => v !== true)) errs.push("yantSkill check failed: " + JSON.stringify(gm));
  await pg.keyboard.press("KeyG"); await pg.evaluate(() => window.__tick());
  const gw = { open: await pg.locator(".yantSkill-win.open").count() === 1, socks: await pg.locator(".yantSkill-sock").count(), cells: await pg.locator(".yantSkill-cell").count() };
  if (!gw.open || gw.socks < 8 || gw.cells < 3) errs.push("yantSkill ui failed");
  await pg.locator(".yantSkill-cell").first().click(); await pg.locator(".yantSkill-sock:not(.lock)").first().click();
  await pg.keyboard.press("Escape");
  const ps = await pg.evaluate(() => {
    const D = window.__rpgDebug, C = D.chars(), out = {}, a = D.paths(), P = window.RpgCore; a.length = 0;
    D.recalc(); const h0 = D.maxHp(), st = P.PATH_TREE.starts[C.classId];
    const nb = P.PATH_TREE.nodes[st].links.find((l) => P.PATH_TREE.nodes[l].kind === "small" && P.PATH_TREE.nodes[l].mods[0][0] === "life") || P.PATH_TREE.nodes[st].links[0];
    a.push(nb); D.recalc(); out.applied = JSON.stringify(P.PATH_TREE.nodes[nb].mods) !== "[]";
    a.length = 0; a.push("key0"); D.recalc(); out.glassLowersHp = D.maxHp() < h0; out.glassDmg = D.stats().pctDmg >= 35; a.length = 0; D.recalc(); out.reset = D.maxHp() === h0;
    return out;
  });
  if (Object.values(ps).some((v) => v !== true)) errs.push("path check failed: " + JSON.stringify(ps));
  await pg.keyboard.press("KeyT"); await pg.evaluate(() => window.__tick());
  const tw = { open: await pg.locator(".tr-win.open").count() === 1, nodes: await pg.locator(".tr-svgw svg g").count() };
  if (!tw.open || tw.nodes !== 76) errs.push("tree ui failed");
  const tc = await pg.evaluate(() => {
    const D = window.__rpgDebug, C = D.chars(), P = window.RpgCore, a = D.paths(); C.level = Math.max(C.level, 6); a.length = 0;
    const order = Object.keys(P.PATH_TREE.nodes), gs = document.querySelectorAll(".tr-svgw svg g"), st = P.PATH_TREE.starts[C.classId], nb = P.PATH_TREE.nodes[st].links[0], far = order.find((id) => P.PATH_TREE.nodes[id].kind === "small" && !P.PATH_TREE.nodes[st].links.includes(id));
    const click = (id, ctx) => gs[order.indexOf(id)].dispatchEvent(ctx ? new MouseEvent("contextmenu", { bubbles: true, cancelable: true }) : new MouseEvent("click", { bubbles: true }));
    const out = {}; click(far); out.farRejected = a.length === 0; click(nb); out.nearAdded = a.length === 1 && a[0] === nb;
    const gold0 = C.gold; C.gold = 999; click(nb, true); out.refunded = a.length === 0 && C.gold < 999; C.gold = gold0; return out;
  });
  if (Object.values(tc).some((v) => v !== true)) errs.push("tree click failed: " + JSON.stringify(tc));
  await pg.keyboard.press("Escape");
  const wd = await pg.evaluate(() => {
    const D = window.__rpgDebug, out = {}, ms = D.monsters().filter((m) => !m.area || m.area === "world");
    out.grid = D.grid()[0] === 120 && D.grid()[1] === 90;
    out.biomes = D.biomeAt(10, 10) === "start" && D.biomeAt(100, 20) === "frost" && D.biomeAt(30, 75) === "wastes" && D.biomeAt(100, 75) === "abyss" && D.biomeAt(60, 12) === "badlands";
    const far = ms.filter((m) => m.far && !m.boss && m.camp == null); out.farCount = far.length === 85 && far.every((m) => ["frost", "wastes", "abyss"].includes(D.biomeAt(m.homeX, m.homeY)) && m.mapDmg > 1);
    { const cm = ms.filter((m) => m.camp != null); out.camps = cm.length === 30 && new Set(cm.map((m) => m.camp)).size === 6 && cm.filter((m) => m.campLeader).length === 6 && cm.every((m) => m.fixed); }
    out.oldCount = ms.filter((m) => !m.far && !m.boss && m.camp == null).length === 90 && ms.filter((m) => !m.far && !m.boss && m.camp == null).every((m) => !["frost", "wastes", "abyss"].includes(D.biomeAt(m.homeX, m.homeY)));
    out.farBosses = ["frost", "wastes", "abyss"].every((k) => ms.some((m) => m.boss && m.bossKey === k));
    let ok = true; for (let i = 0; i < 80; i++) { const n = D.spawnMonster(i % 2 === 0), far = ["frost", "wastes", "abyss"].includes(D.biomeAt(n.x, n.y)); if (far !== (i % 2 === 0)) ok = false; } out.spawnSplit = ok;
    return out;
  });
  if (Object.values(wd).some((v) => v !== true)) errs.push("world check failed: " + JSON.stringify(wd));
  const mp = await pg.evaluate(async () => {
    const D = window.__rpgDebug, M = D.maps, P = window.RpgCore, C = D.chars(), out = {}, g = M.state(), ms = D.monsters();
    out.starter = g.bag.length >= 2 && g.bag[0].tier === 1;
    const slots = ms.filter((m) => m.area === "mp1"); out.slots = slots.length === 25 && slots.filter((m) => m.boss).length === 1;
    const w = { tier: 6, uid: 500, mods: [{ id: "hp", v: 60 }, { id: "pack", v: 40 }, { id: "dmg", v: 30 }] };
    const r = M.configure(w); const act = slots.filter((m) => m.mapActive && !m.boss), boss = slots.find((m) => m.boss);
    out.packScaled = r.active === 20 && act.length === 20 && M.alive() === 20;
    out.hpScaled = act.every((m) => m.maxHp >= 100 && m.mapDmg > 1.4) && boss.maxHp > act.reduce((s, m) => s + m.maxHp, 0) / act.length * 2 && boss.alive && boss.title.includes("6");
    out.noRespawn = slots.filter((m) => !m.mapActive).every((m) => !m.alive && m.respawnAt === Infinity);
    M.setArea("mp1"); out.status = M.status().includes("เทียร์ 6") && /\b(1[6-9]|20)\b/.test(M.status()); out.quant = M.quant() > 20;
    const gold0 = C.gold, bag0 = g.bag.length, ground0 = D.groundLoot.length;
    boss.hp = 1; D.applyDamage({ type: "monster", ref: boss }, 9999, "t", false); window.__tick();
    out.bossDead = !boss.alive; window.__tick(); window.__tick(); out.done = M.run().done === true && M.status().includes("สำเร็จ");
    out.rewards = C.gold > gold0 && g.bag.length === bag0 + 1 && g.done >= 1 && g.best === 6 && D.groundLoot.length > ground0;
    const dead = act[0]; dead.hp = 1; D.applyDamage({ type: "monster", ref: dead }, 9999, "t", false); out.noWayDropInMap = g.bag.length === bag0 + 1;
    // เฟส G: ม็อดใหม่ + ท่าบอส
    M.setArea("world");
    const w2 = { tier: 5, uid: 501, mods: [{ id: "regen", v: 2 }, { id: "haste", v: 20 }, { id: "burn", v: 2 }] };
    M.configure(w2); const bs = slots.find((m) => m.boss), a2 = slots.filter((m) => m.mapActive && !m.boss);
    out.g_mods = a2.every((m) => Math.abs(m.mapSpd - 1.2) < 1e-9 && m.mapRegen === 2) && P.BOSS_KITS.includes(bs.kit) && bs.mapSpd === 1.2;
    M.setArea("mp1"); C.hp = 999;
    let thrown = null; try { D.telegraph(bs, "barrage"); D.telegraph(bs, "charge"); for (let i = 0; i < 6; i++) window.__tick(); } catch (e) { thrown = String(e && e.stack || e); }
    out.g_patterns = thrown === null; if (thrown) out.g_err = thrown;
    M.setArea("world");
    M.setArea("world"); out.statusEmpty = M.status() === "";
    // ดรอป scroll นอกแมพ: ฆ่ามอนสเตอร์บอสซ้ำ ๆ ต้องมี scroll ตก
    const wm = ms.find((m) => m.alive && !m.map); const b1 = g.bag.length; wm.boss = true; for (let i = 0; i < 40; i++) D.gearDrop(wm); wm.boss = false; out.worldDrops = g.bag.length > b1;
    return out;
  });
  if (Object.values(mp).some((v) => v !== true)) errs.push("map check failed: " + JSON.stringify(mp));
  await pg.keyboard.press("KeyN"); await pg.evaluate(() => window.__tick());
  const mw = { open: await pg.locator(".mp-win.open").count() === 1, cards: await pg.locator(".mp-card").count() }; if (!mw.open || mw.cards < 2) errs.push("map ui failed");
  await pg.locator(".mp-card").first().click(); await pg.keyboard.press("Escape");
  const as = await pg.evaluate(() => {
    const D = window.__rpgDebug, C = D.chars(), P = window.RpgCore, A = D.school(), g = D.maps.state(), out = {}, cls = C.classId, o = P.SCHOOLS[cls][0];
    D.recalc(); const h0 = D.maxHp(), a0 = D.stats().armour, pd0 = D.stats().pctDmg, before = { ...D.stats() };
    A.pick = o.id; A.nodes = [1, 2, 3]; D.recalc(); const s = D.stats(), sum = {};
    o.nodes.slice(0, 3).forEach((n) => n[1].forEach(([k, v]) => { if (k === "allRes") { ["resFire", "resCold", "resLightning"].forEach((r) => (sum[r] = (sum[r] || 0) + v)); } else sum[k] = (sum[k] || 0) + v; }));
    out.applied = Object.entries(sum).filter(([k]) => !/Pct$/.test(k)).every(([k, v]) => Math.abs((s[k] || 0) - (before[k] || 0) - v) < 1e-6) && Object.keys(sum).length > 0;
    A.pick = null; A.nodes = []; D.recalc(); out.reset = D.maxHp() === h0 && D.stats().armour === a0 && D.stats().pctDmg === pd0;
    g.best = 0; return out;
  });
  if (Object.values(as).some((v) => v !== true)) errs.push("school check failed: " + JSON.stringify(as));
  const au = await pg.evaluate(async () => { const D = window.__rpgDebug; D.maps.state().best = 6; D.chars().gold = 9999; return true; });
  await pg.keyboard.press("KeyJ"); await pg.evaluate(() => window.__tick());
  const aw = { open: await pg.locator(".as-win.open").count() === 1, cards: await pg.locator(".as-card").count() }; if (!aw.open || aw.cards !== 2) errs.push("school ui failed");
  await pg.locator(".as-card").first().click(); await pg.locator(".as-node").first().click();
  const picked = await pg.evaluate(() => { const A = window.__rpgDebug.school(); return { pick: !!A.pick, n: A.nodes.slice() }; });
  if (!picked.pick || picked.n.join() !== "1") errs.push("school click failed " + JSON.stringify(picked));
  await pg.locator(".as-node").nth(1).click(); await pg.locator(".as-node").nth(3).click();
  const p2 = await pg.evaluate(() => window.__rpgDebug.school().nodes.slice()); if (p2.join() !== "1,2,4") errs.push("school chain failed " + p2);
  await pg.evaluate(() => { const A = window.__rpgDebug.school(); A.pick = null; A.nodes = []; window.__rpgDebug.maps.state().best = 0; window.__rpgDebug.recalc(); });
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
  await pg.locator('.rpg-cell').nth(0).dblclick();
  expect(await pg.evaluate(() => !!gear.eq.weapon)).toBe(true);
  // หินปลุกกับอาวุธที่สวมอยู่ แล้วหินยังถูกเลือกอยู่: คลิกไอเทมในกระเป๋าต่อได้เลย
  await pg.locator('.rpg-stone').nth(0).click(); await pg.locator('.rpg-slot', { hasText: 'อาวุธ' }).click();
  expect(await pg.evaluate(() => gear.eq.weapon.rarity)).toBe('magic');
  const idx = await pg.evaluate(() => gear.inv.findIndex((i) => i && i.rarity === 'normal'));
  await pg.locator('.rpg-cell').nth(idx).click();
  expect(await pg.evaluate((i) => gear.inv[i].rarity, idx)).toBe('magic');
  const before = await pg.evaluate(() => gear.stones.awaken);
  await pg.locator('.rpg-cell').nth(idx).click();
  expect(await pg.evaluate(() => gear.stones.awaken)).toBe(before);
  expect((await pg.evaluate(() => toasts)).some((t) => t.includes('⚠️'))).toBe(true);
  await pg.keyboard.press('Escape');
  for (let k = 0; k < 2; k++) { const ri = await pg.evaluate(() => gear.inv.findIndex((i) => i.slot === 'ring')); await pg.locator('.rpg-cell').nth(ri).dblclick(); }
  expect(await pg.evaluate(() => !!(gear.eq.ring1 && gear.eq.ring2))).toBe(true);
  const g0 = await pg.evaluate(() => getGold()); const ni = await pg.evaluate(() => gear.inv.findIndex((i) => i && i.rarity === 'normal'));
  await pg.locator('.rpg-cell').nth(ni).click(); await pg.locator('button', { hasText: 'ขาย' }).click();
  expect(await pg.evaluate(() => getGold())).toBeGreaterThan(g0);
  await expect(pg.locator('.rpg-stats')).toContainText('ต้านไฟ');
  await pg.keyboard.press('Escape'); await expect(pg.locator('.rpg-win.open')).toHaveCount(0);
  // Ctrl/⌘ + ปุ่มลัด ไม่เปิดหน้าต่างเกม
  await pg.keyboard.press('Control+KeyI'); await expect(pg.locator('.rpg-win.open')).toHaveCount(0);
  expect(errs).toEqual([]);
});
