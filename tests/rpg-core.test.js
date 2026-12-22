const assert = require("assert"); const P = require("../rpg-core.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
let seed = 12345; P.setRng(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296));

t("crafting state machine", () => {
  const it = P.makeItem("sword", 20, "normal");
  assert(!P.applyStone("fill", it).ok && !P.applyStone("strip", it).ok);
  assert(P.applyStone("awaken", it).ok && it.rarity === "magic" && it.aff.length === 1);
  assert(!P.applyStone("awaken", it).ok);
  assert(P.applyStone("fill", it).ok && it.aff.length === 2 && it.rarity === "magic");
  assert(P.applyStone("fill", it).ok && it.rarity === "rare" && it.aff.length === 3); // เวทเต็มแล้วขึ้นเป็นหายาก
  for (let i = 0; i < 3; i++) assert(P.applyStone("fill", it).ok);
  assert(it.aff.length === 6 && !P.applyStone("fill", it).ok);
  const before = it.aff.length; assert(P.applyStone("embed", it).ok && it.aff.length === before);
  assert(P.applyStone("strip", it).ok && it.aff.length === before - 1);
  it.locked = true; assert(!P.applyStone("embed", it).ok, "ไอเทมปิดตายหลอมไม่ได้");
});
t("affix rules over 3000 rares: ≤3 prefix, ≤3 suffix, no duplicate stat, slot-valid", () => {
  for (let i = 0; i < 3000; i++) {
    const b = P.BASES[i % P.BASES.length]; const it = P.makeItem(b.id, 1 + (i % 45), "normal");
    P.applyStone("awaken", it); while (P.applyStone("fill", it).ok);
    const pre = it.aff.filter((a) => P.AFFIXES.find((x) => x.id === a.id).type === "prefix").length;
    assert(pre <= 3 && it.aff.length - pre <= 3 && it.aff.length <= 6);
    assert(new Set(it.aff.map((a) => a.stat)).size === it.aff.length);
    it.aff.forEach((a) => assert(P.AFFIXES.find((x) => x.id === a.id).slots.includes(b.slot)));
    assert(it.aff.length >= 4);
  }
});
t("tier gating by ilvl", () => {
  for (let i = 0; i < 500; i++) { const it = P.makeItem("belt_leather", 5, "normal"); P.applyStone("awaken", it); P.applyStone("fill", it); it.aff.forEach((a) => assert(a.tier === 0)); }
  let t1 = 0; for (let i = 0; i < 500; i++) { const it = P.makeItem("belt_leather", 40, "normal"); P.applyStone("awaken", it); for (let k = 0; k < 3; k++) P.applyStone("fill", it); t1 += it.aff.filter((a) => a.tier === 4).length; }
  assert(t1 > 0);
});
t("equip/unequip returns stats exactly (rpg skill check)", () => {
  const base = P.sumStats({});
  const items = P.BASES.map((b) => { const it = P.makeItem(b.id, 30, "normal"); P.applyStone("awaken", it); P.applyStone("fill", it); return it; });
  const eq = {}; items.forEach((it) => { eq[P.bestSlot(it, eq)] = it; });
  const full = P.sumStats(eq); assert(full.life > 0 || full.armour > 0);
  Object.keys(eq).forEach((k) => delete eq[k]);
  assert.deepStrictEqual(P.sumStats(eq), base);
});
t("resist cap 75, armour/evade bounds", () => {
  const s = P.emptyStats(); s.resFire = 200; assert.strictEqual(P.effRes(s, "fire"), 75);
  s.resCold = -300; assert.strictEqual(P.effRes(s, "cold"), -100);
  assert.strictEqual(P.mitigate(100, "fire", s), 25); assert(P.mitigate(100, "cold", s) === 200);
  for (const ar of [0, 10, 1e3, 1e6]) { const r = P.physReduction(ar, 50); assert(r >= 0 && r <= 0.85); }
  for (const ev of [0, 1e6]) { const c = P.evadeChance(ev, 10); assert(c >= 0 && c <= 0.6); }
  const allRes = P.emptyStats(); const it = P.makeItem("ring_ruby", 10, "magic"); it.aff = [{ id: "s_allres", stat: "allRes", tier: 0, v: 4 }];
  const ss = P.sumStats({ ring1: it }); assert(ss.resCold === 4 && ss.resLightning === 4);
});
t("energy shield absorbs first", () => {
  const r = P.takeHit(30, 100, 50); assert(r.es === 0 && r.life === 80);
  assert(P.esRecharge(0, 40, 1000) === 10 && P.esRecharge(39, 40, 5000) === 40);
});
t("flasks charge/use", () => {
  const f = P.newFlasks(); assert(P.flaskUse(f, "life") && f.life.ch === 30);
  for (let i = 0; i < 3; i++) P.flaskUse(f, "life"); assert(!P.flaskUse(f, "life"));
  P.flaskGain(f, "life", 100, 0); assert(f.life.ch === 40);
});
t("monster rarity distribution", () => {
  const c = { normal: 0, magic: 0, rare: 0 }; for (let i = 0; i < 20000; i++) c[P.rollMonsterRarity(2).rarity]++;
  assert(c.rare > 400 && c.rare < 1100 && c.magic > 2000 && c.magic < 3800, JSON.stringify(c));
  assert(P.rollMonsterRarity(0, { boss: true }).rarity === "boss");
});
t("heavy stun builds then resets; rare resists", () => {
  const m = { maxHp: 100, stunRes: 1 }; let hits = 0; while (!P.stunBuildUp(m, 10, 0)) hits++; assert(hits >= 3 && hits <= 6, hits);
  const r = { maxHp: 100, stunRes: 3 }; let h2 = 0; while (!P.stunBuildUp(r, 10, 0)) h2++; assert(h2 > hits);
});
t("drops: unique rare, magic monsters drop more, uniques valid", () => {
  const cnt = (mon) => { let n = 0; for (let i = 0; i < 4000; i++) n += P.rollDrop(20, { mon }).items.length; return n; };
  const a = cnt("normal"), b = cnt("rare"), c = cnt("boss"); assert(a < b && b <= c, [a, b, c].join());
  for (const u of P.UNIQUES) { const it = P.makeUnique(u, 20); assert(it.rarity === "unique" && P.describe(it).length >= 3); }
  assert(P.describe(P.makeUnique(P.UNIQUES[0], 20)).some((l) => l.bad));
});
t("ailments: ignite/chill/shock/bleed + freeze build-up", () => {
  P.setRng(() => 0); // ติดแน่นอน
  const a = P.rollAilments({ phys: 20, fire: 20, cold: 30, lightning: 20 }, 100, { bleedChance: 0.5 });
  const by = (k) => a.find((x) => x.t === k);
  assert(by("ignite").dps === 4 && by("ignite").ms === 4000, "ignite 20% x 4s");
  assert(Math.abs(by("chill").slow - 0.48) < 1e-9 && by("chill").ms === 8000, "chill slow 0.3*1.6");
  assert(by("shock").mag > 0.2 && by("shock").mag <= 0.5 && by("shock").ms === 8000, "shock");
  assert(by("bleed").dps === 3 && by("bleed").ms === 5000, "bleed 15%");
  assert(by("freezeBuild").add === 30, "freeze add = cold/threshold*100");
  P.setRng(() => 0.999); // ไม่ติด
  const b = P.rollAilments({ phys: 20, fire: 5, cold: 0, lightning: 5 }, 1000, { bleedChance: 0.1 });
  assert(!b.some((x) => ["ignite", "shock", "bleed"].includes(x.t)), "weak hits do not proc");
  P.setRng(null);
  // chill ต่ำกว่าขั้นต่ำถูกทิ้ง
  assert(!P.rollAilments({ cold: 3 }, 100, {}).some((x) => x.t === "chill"));
  // freeze build-up: สะสมถึง 100 แล้วแข็ง, รีเซ็ตเมื่อไม่โดนนาน, boss ต้านทานสูงกว่า
  const m = {}; let hits = 0; while (!P.freezeStep(m, 30, 1000 + hits * 100, 1)) hits++; assert(hits === 3, "4 hits of 30");
  const m2 = {}; P.freezeStep(m2, 60, 0, 1); assert(!P.freezeStep(m2, 60, 99999, 1), "decays after idle");
  const bo = {}; let h2 = 0; while (!P.freezeStep(bo, 30, h2 * 100, 3)) h2++; assert(h2 > hits, "boss harder to freeze");
  // ไอเทมมี affix ดาเมจธาตุจริง
  const fx = P.AFFIXES.filter((x) => ["addFire", "addCold", "addLight", "ailChance"].includes(x.stat)); assert(fx.length === 4);
  assert(P.fmtMod("addFire", 5).includes("5") && P.fmtMod("addFire", 5).includes("ไฟ"));
});
t("balance table (printed)", () => {
  console.log("ilvl | weapon atk | body armour | rare drops/100 kills(normal) | rare mon drops/100");
  for (const L of [1, 5, 10, 20, 30, 40]) {
    let nm = 0, rm = 0; for (let i = 0; i < 2000; i++) { nm += P.rollDrop(L, { mon: "normal" }).items.length; rm += P.rollDrop(L, { mon: "rare" }).items.length; }
    console.log(`${String(L).padStart(4)} | ${String(P.makeItem("sword", L).atk).padStart(10)} | ${String(P.makeItem("body_ar", L).def.armour).padStart(11)} | ${(nm / 20).toFixed(1).padStart(10)} | ${(rm / 20).toFixed(1).padStart(10)}`);
  }
});
t("support yantSkills", () => {
  assert(P.YANT_SKILL_ORDER.length >= 10 && P.YANT_SKILL_ORDER.every((k) => P.YANT_SKILL[k].name && P.YANT_SKILL[k].desc));
  assert(P.yantSkillSlots(1) === 2 && P.yantSkillSlots(5) === 3 && P.yantSkillSlots(8) === 4);
  assert(P.yantSkillFits("ys_effic", "heal") && !P.yantSkillFits("ys_brutal", "heal") && !P.yantSkillFits("ys_bleed", "ice") && P.yantSkillFits("ys_bleed", "cleave") && !P.yantSkillFits("ys_echo", "dash"));
  const a = P.yantSkillAggregate(["ys_brutal", "ys_chain", "ys_bleed"], "cleave");
  assert(Math.abs(a.dmg - 1.3 * 0.9 * 1.05) < 1e-9 && a.chain === 0.5 && a.bleed === 0.35 && a.n === 3);
  const b = P.yantSkillAggregate(["ys_bleed", "ys_swift"], "ice"); assert(b.bleed === 0 && b.cd === 0.7 && b.n === 1); // ยันต์วิชาที่ใช้ไม่ได้ถูกข้าม
  const old = Math.random; let c = 0, kinds = new Set(); P.setRng(() => Math.random());
  for (let i = 0; i < 4000; i++) { const g = P.rollYantSkillDrop("normal"); if (g) { c++; kinds.add(g); } }
  assert(c > 80 && c < 250, "normal drop rate " + c); assert(kinds.size >= 8);
  for (let i = 0; i < 50; i++) assert(P.rollYantSkillDrop("boss"));
  P.setRng(null);
});
t("path tree", () => {
  const N = P.PATH_TREE.nodes, ids = Object.keys(N);
  assert(ids.length === 76);
  Object.values(N).forEach((x) => x.links.forEach((l) => assert(N[l].links.includes(x.id), "links symmetric " + x.id)));
  Object.entries(P.PATH_TREE.starts).forEach(([c, st]) => { const seen = new Set([st]), q = [st]; while (q.length) { N[q.pop()].links.forEach((l) => { if (!seen.has(l)) { seen.add(l); q.push(l); } }); } assert(seen.size === 76, c + " reaches all"); });
  Object.values(N).forEach((x) => { if (x.kind !== "start") { assert(x.mods.length > 0 && x.name); x.mods.forEach(([s]) => assert(P.STAT_TEXT[s] || s === "allRes", "text for " + s)); } });
  assert(P.pathPoints(1) === 0 && P.pathPoints(10) === 11);
  assert(P.canAllocate([], "o22", "knight") && !P.canAllocate([], "o20", "knight") && !P.canAllocate([], "o23", "knight"));
  assert(!P.canRefund(["o22", "o21"], "o22", "knight") && P.canRefund(["o22", "o21"], "o21", "knight"));
  const t = P.sumStats({}); t.armour = 100; t.evasion = 50; P.applyPaths(t, ["o22", "key1"], "knight");
  assert(t.armourPct === 80 && t.armour === 180 && t.moveSpeed === -8 + 0, JSON.stringify([t.armour, t.moveSpeed]));
  const t2 = P.sumStats({}); t2.armour = 100; P.applyPaths(t2, ["key2"], "mage"); assert(t2.armour === 0 && t2.evasionPct === 100);
});
t("scroll maps", () => {
  for (let T = 1; T <= 10; T++) { const w = P.rollScroll(T); assert(w.tier === T && w.mods.length === 1 + (T >= 3) + (T >= 7)); assert(new Set(w.mods.map((m) => m.id)).size === w.mods.length); w.mods.forEach((m) => assert(m.v > 0 && P.scrollModText(m).includes(String(m.v)))); }
  { const w = { tier: 4, mods: [{ id: "regen", v: 1.5 }, { id: "haste", v: 12 }, { id: "burn", v: 2 }] }, A = P.scrollAggregate(w); assert(A.regen === 1.5 && A.haste === 12 && A.burn === 2 && A.rew > 24, JSON.stringify(A)); w.mods.forEach((m) => assert(P.scrollModText(m).includes(String(m.v)))); }
  assert(P.rollScroll(99).tier === 10 && P.rollScroll(0).tier === 1);
  const lo = P.scrollAggregate({ tier: 1, mods: [{ id: "hp", v: 26 }] }), hi = P.scrollAggregate({ tier: 9, mods: [{ id: "hp", v: 70 }, { id: "dmg", v: 50 }, { id: "rare", v: 90 }] });
  assert(lo.hp === 26 && hi.rew > lo.rew && hi.dmg === 50, JSON.stringify([lo, hi]));
  let n1 = 0, nb = 0; for (let i = 0; i < 6000; i++) { if (P.rollScrollDrop("normal", 0, 3)) n1++; } for (let i = 0; i < 400; i++) { const w = P.rollScrollDrop("boss", 0, 3); if (w) { nb++; assert(w.tier >= 3 && w.tier <= 4); } }
  assert(n1 > 30 && n1 < 130, "normal way drops " + n1); assert(nb > 170 && nb < 310, "boss way drops " + nb);
  let r0 = 0, r1 = 0; for (let i = 0; i < 4000; i++) { if (P.rollMonsterRarity(2, {}).rarity !== "normal") r0++; if (P.rollMonsterRarity(2, { rareBonus: 0.1 }).rarity !== "normal") r1++; } assert(r1 > r0 * 1.3, "rareBonus " + r0 + "/" + r1);
});
t("school", () => {
  assert(Object.keys(P.SCHOOLS).length === 4 && Object.values(P.SCHOOLS).every((l) => l.length === 2) && Object.keys(P.SCHOOL_BY_ID).length === 8);
  Object.values(P.SCHOOL_BY_ID).forEach((a) => { assert(a.nodes.length === 8, a.id); a.nodes.forEach(([nm, mods]) => { assert(nm && mods.length); mods.forEach(([s]) => assert(P.STAT_TEXT[s] || s === "allRes", "stat " + s)); }); });
  Object.entries(P.SCHOOL_LINKS).forEach(([n, ls]) => ls.forEach((l) => assert(P.SCHOOL_LINKS[l].includes(+n))));
  assert(P.schoolPoints(0) === 0 && P.schoolPoints(1) === 0 && P.schoolPoints(2) === 2 && P.schoolPoints(5) === 4 && P.schoolPoints(9) === 8 && P.schoolPoints(10) === 8);
  const s = { pick: "wall", nodes: [] };
  assert(P.schoolCanAlloc(s, 1, "knight") && !P.schoolCanAlloc(s, 2, "knight") && !P.schoolCanAlloc(s, 1, "mage"));
  s.nodes = [1, 2, 4]; assert(P.schoolCanAlloc(s, 6, "knight") && !P.schoolCanAlloc(s, 8, "knight") && !P.schoolCanRefund(s, 2) && P.schoolCanRefund(s, 4) && !P.schoolCanRefund(s, 1));
  const t0 = P.sumStats({}); t0.armour = 100; P.applySchool(t0, { pick: "wall", nodes: [1, 3, 8] }, "knight"); P.applyPaths(t0, [], "knight");
  assert(t0.armour === Math.round((100 + 40) * 1.4) && t0.resFire === 6 && t0.dmgTaken === -10 && t0.lifePct === 15, JSON.stringify(t0));
  const t1 = P.sumStats({}); P.applySchool(t1, { pick: "wall", nodes: [1] }, "mage"); assert(t1.armour === 0); // อาชีพไม่ตรง = ไม่ทำงาน
});
t("far-zone reward scales with danger (frost<wastes<abyss, normal=1)", () => {
  assert(P.farRewardMul(1) === 1 && P.farRewardMul(undefined) === 1);
  const f = P.farRewardMul(1.25), w = P.farRewardMul(1.35), a = P.farRewardMul(1.6);
  assert(f > 1.5 && f < w && w < a && a > 2.3 && a < 2.6, [f, w, a].join());
});
t("stone shop prices: every stone priced, rarer=pricier, repeat buys rise, capped", () => {
  for (const o of P.STONE_ORDER) assert(P.stonePrice(o, 0) > 0, o);
  assert(P.stonePrice("embed", 0) > P.stonePrice("strip", 0) && P.stonePrice("strip", 0) > P.stonePrice("fill", 0) && P.stonePrice("fill", 0) > P.stonePrice("awaken", 0));
  assert(P.stonePrice("strip", 10) > P.stonePrice("strip", 0) && P.stonePrice("strip", 999) === P.stonePrice("strip", 40));
});
t("AI: flee once <20% (kumbhan/hera only), boss rage at <50%", () => {
  assert(P.shouldFlee("kumbhan", 5, 30, false, false) && P.shouldFlee("hera", 2, 16, false, false));
  assert(!P.shouldFlee("kumbhan", 5, 30, false, true) && !P.shouldFlee("kumbhan", 5, 30, true, false), "once only / not boss");
  assert(!P.shouldFlee("kochasi", 1, 55, false, false) && !P.shouldFlee("naga", 1, 15, false, false) && !P.shouldFlee("kumbhan", 0, 30, false, false) && !P.shouldFlee("kumbhan", 10, 30, false, false));
  assert(P.bossPhase(49, 100) === 2 && P.bossPhase(50, 100) === 1 && P.bossPhase(100, 100) === 1 && P.ENRAGE.spd > 1 && P.ENRAGE.atk < 1);
});
t("AI: 8 chasers converge on a target and spread into a ring (no stacking)", () => {
  const ms = [...Array(8)].map((_, i) => ({ x: 6 + (i % 2) * 0.1, y: 6 + i * 0.05 })), tx = 0, ty = 0, sp = 0.03;
  for (let step = 0; step < 900; step++) for (const m of ms) {
    const d = Math.hypot(tx - m.x, ty - m.y); let vx = ((tx - m.x) / d) * sp, vy = ((ty - m.y) / d) * sp;
    if (d <= 1.0) { vx = vy = 0; }
    const sep = P.separation(m.x, m.y, ms.filter((o) => o !== m && Math.abs(o.x - m.x) < 0.9 && Math.abs(o.y - m.y) < 0.9), 0.9); vx += sep.x * sp * 1.1; vy += sep.y * sp * 1.1;
    m.x += vx; m.y += vy;
  }
  let minGap = 9, maxD = 0; for (let i = 0; i < ms.length; i++) { maxD = Math.max(maxD, Math.hypot(ms[i].x, ms[i].y)); for (let j = i + 1; j < ms.length; j++) minGap = Math.min(minGap, Math.hypot(ms[i].x - ms[j].x, ms[i].y - ms[j].y)); }
  assert(maxD < 1.6, "all reached melee range: " + maxD); assert(minGap > 0.2, "not stacked: " + minGap);
});



t("xpForLevel: เส้นโค้งเรียบ ไม่ถอย เลเวลสูงไม่ต้องฆ่าเยอะเกิน", () => {
  let prev = 0;
  for (let L = 1; L <= 60; L++) { const x = P.xpForLevel(L); assert.ok(x > prev, "ต้องเพิ่มขึ้นทุกเลเวล L" + L); prev = x; }
  const avgKillXp = 47; // มอนสเตอร์ป่าเทียร์ 5 โดยเฉลี่ย
  assert.ok(P.xpForLevel(30) / avgKillXp <= 40, "เลเวล 30 ≤ 40 ตัว");
  assert.ok(P.xpForLevel(50) / avgKillXp <= 65, "เลเวล 50 ≤ 65 ตัว");
  assert.equal(P.xpForLevel(8), Math.floor(20 * Math.pow(1.35, 7)), "ช่วงต้นไม่เปลี่ยน");
});

t("กลางคืน: 18:30–06:00 ได้ XP +25% และมอนมองไกลขึ้น", () => {
  assert.equal(P.nightMods(12).xp, 1); assert.equal(P.nightMods(6).xp, 1); assert.equal(P.nightMods(18.4).xp, 1);
  assert.equal(P.nightMods(18.5).xp, 1.25); assert.equal(P.nightMods(23).aggro, 1.15); assert.equal(P.nightMods(2).xp, 1.25); assert.equal(P.nightMods(5.9).xp, 1.25);
});
t("จุดวางหีบ: ได้ครบ ห่างกัน ซ้ำเดิมเมื่อ seed เดิม ไม่ลงที่ห้าม", () => {
  const ok = (x, y) => !(x > 40 && x < 60);
  const a = P.pickChestSpots(12, 120, 90, ok, 7, 9), b = P.pickChestSpots(12, 120, 90, ok, 7, 9);
  assert.equal(a.length, 12); assert.deepStrictEqual(a, b);
  a.forEach((p, i) => { assert.ok(ok(p.x, p.y)); a.forEach((q, j) => { if (i < j) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 9); }); });
  assert.notDeepEqual(a, P.pickChestSpots(12, 120, 90, ok, 8, 9));
  assert.equal(P.pickChestSpots(3, 120, 90, () => false, 1, 9).length, 0, "ไม่มีที่วางได้ ต้องไม่ค้าง");
});

t("G3b walkStep: ระยะและความเร็วไม่ขึ้นกับ FPS", () => {
  const go = (fps, ms) => { let v = 0, x = 0; for (let i = 0; i < Math.round(ms * fps / 1000); i++) { const r = P.walkStep(v, 2.4, 1000 / fps, P.FEEL.WALK.up); v = r.v; x += r.d; } return { v, x }; };
  const a = [30, 60, 120].map((f) => go(f, 1000).x); assert(Math.max(...a) / Math.min(...a) - 1 < 0.001, a.join());
  assert(Math.abs(a[1] - 2.4 * 60) < 4);
  assert(go(100, 60).v >= 2.4 * 0.9, "ถึง 90% ใน 60 ms");
  assert(P.walkStep(2.4, 0, 80, P.FEEL.WALK.down).v < 0.12, "หยุดใน 80 ms");
});
t("G3b FEEL: ตัวเลขอยู่ในกรอบที่เจ้าของสั่ง", () => {
  const F = P.FEEL;
  assert(F.BUFFER_MS >= 120 && F.BUFFER_MS <= 150 && F.ROLL.lock <= F.BUFFER_MS);
  Object.values(F.ATK_HIT).forEach((v) => assert(v <= 80)); assert(F.ROLL.invuln >= F.ROLL.ms);
  Object.entries(F.SKILL_HIT).forEach(([k, v]) => assert(v <= (F.BIG.includes(k) ? 600 : 120), k));
  Object.values(F.HITSTOP).forEach((v) => assert(v >= 40 && v <= 70));
});
t("อากาศ: ลดระยะมองเห็นตามความเข้ม พายุให้ XP เพิ่ม ไม่ติดลบ", () => {
  assert.deepStrictEqual(P.weatherMods("none", 1), { aggro: 1, xp: 1 });
  assert.equal(P.weatherMods("fog", 0).aggro, 1);
  assert.ok(Math.abs(P.weatherMods("fog", 1).aggro - 0.65) < 1e-9);
  assert.ok(Math.abs(P.weatherMods("storm", 1).xp - 1.1) < 1e-9);
  assert.ok(P.weatherMods("fog", 5).aggro >= 0.65 && P.weatherMods("fog", -3).aggro === 1, "ความเข้มถูกบีบเข้าช่วง 0–1");
  ["rain", "storm", "fog", "dust", "snow"].forEach((k) => assert.ok(P.weatherNote(k).length > 5));
  assert.equal(P.weatherNote("none"), "");
});
console.log(n + " tests passed");
