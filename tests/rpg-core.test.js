const assert = require("assert"); const P = require("../rpg-core.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
let seed = 12345; P.setRng(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296));

const craft = (it, n) => { P.applyStone("awaken", it); P.takeOffer(it, 0); while (it.aff.length < n && P.applyStone("fill", it).ok) P.takeOffer(it, 0); return it; };
const kind = (a) => P.AFFIX_BY_ID[a.id].type;
t("stones: awaken → fill ×3 = rare with 4, strip gives a shard, embed uses it", () => {
  const it = P.makeItem("sword", 20, "normal"), sh = {};
  assert(!P.applyStone("fill", it).ok && !P.applyStone("strip", it, 0, sh).ok);
  assert(P.applyStone("awaken", it).ok && it.offer.length === 3 && it.rarity === "normal" && it.aff.length === 0);
  ["awaken", "fill", "strip", "embed"].forEach((k) => assert(!P.stoneCheck(k, it).ok, "ข้อเสนอค้างอยู่ใช้หินอื่นไม่ได้: " + k));
  assert(!P.takeOffer(it, 3).ok); const want = it.offer[2]; assert(P.takeOffer(it, 2).ok);
  assert.deepStrictEqual(it.aff, [want]); assert(it.rarity === "magic" && !("offer" in it) && !P.applyStone("awaken", it).ok);
  for (let n = 2; n <= 4; n++) { assert(P.applyStone("fill", it).ok && P.takeOffer(it, 0).ok); assert.strictEqual(it.rarity, n === 4 ? "rare" : "magic"); }
  assert(!P.applyStone("fill", it).ok);
  const gone = it.aff[1], key = gone.id + ":" + gone.tier; assert(P.applyStone("strip", it, 1, sh).ok);
  assert.deepStrictEqual(sh, { [key]: 1 }); assert(it.rarity === "magic" && it.aff.length === 3);
  assert(P.applyStone("embed", it, key, sh).ok); assert.deepStrictEqual(sh, {}); assert(it.rarity === "rare" && it.aff[3].id === gone.id && it.aff[3].tier === gone.tier);
  assert(!P.applyStone("embed", it, key, sh).ok);
  for (let k = 0; k < 4; k++) P.applyStone("strip", it, 0, sh); assert(it.rarity === "normal" && it.aff.length === 0);
  sh["a_atk:0"] = 1; assert(P.applyStone("embed", it, "a_atk:0", sh).ok && it.rarity === "magic", "ฝังลงของธรรมดาได้");
  it.locked = true; ["fill", "strip", "embed"].forEach((k) => assert(!P.stoneCheck(k, it).ok, "ปิดตาย"));
  assert(!P.stoneCheck("strip", P.makeUnique(P.UNIQUES[0], 20)).ok);
});
t("offers over 3000 items: 3 distinct, legal, within tier; ≤2 prefix ≤2 suffix", () => {
  for (let i = 0; i < 3000; i++) {
    const b = P.BASES[i % P.BASES.length], it = P.makeItem(b.id, 1 + (i % 45), "normal"); let stone = "awaken";
    while (P.applyStone(stone, it).ok) {
      const o = it.offer; assert(o.length === 3 && new Set(o.map((a) => a.id)).size === 3, b.id + o.length);
      o.forEach((a) => { const d = P.AFFIX_BY_ID[a.id]; assert(d.slots.includes(b.slot) && a.tier <= P.tierFor(it.ilvl) && !it.aff.some((x) => x.stat === a.stat)); assert(a.v >= Math.round(d.range[0] * P.TIER_MULT[a.tier]) && a.v <= Math.round(d.range[1] * P.TIER_MULT[a.tier])); });
      P.takeOffer(it, i % 3); stone = "fill";
    }
    assert.strictEqual(it.aff.length, 4); assert.strictEqual(it.aff.filter((a) => kind(a) === "prefix").length, 2);
  }
});
t("offer survives a save round trip and cannot be rerolled", () => {
  const it = P.makeItem("ring_ruby", 30, "normal"); P.applyStone("awaken", it);
  const back = JSON.parse(JSON.stringify(it)); assert.deepStrictEqual(back.offer, it.offer); assert(!P.applyStone("awaken", back).ok);
});
t("old 5–6 affix items: untouched, no fill/embed until under 4", () => {
  const it = P.makeItem("sword", 30, "normal"), ids = ["a_atk", "a_pct", "a_mana", "s_fire", "s_cold", "s_crit"]; it.rarity = "rare";
  it.aff = ids.map((id) => ({ id, stat: P.AFFIX_BY_ID[id].stat, tier: 1, v: 5 })); const sh = { "s_light:0": 1 };
  assert(!P.stoneCheck("fill", it).ok && !P.embedCheck(it, "s_light:0").ok); assert.strictEqual(P.itemMods(it).length, 6);
  P.applyStone("strip", it, 0, sh); P.applyStone("strip", it, 0, sh); assert(it.rarity === "rare" && !P.stoneCheck("fill", it).ok);
  P.applyStone("strip", it, 0, sh); assert.strictEqual(it.aff.length, 3); assert(P.applyStone("fill", it).ok && it.offer.every((a) => kind(a) === "prefix"), "ฝั่งหลังเต็ม 2 แล้ว (มี 3)");
});
t("embed: tier drops to what the item supports, full shards block strip, wrong slot refused", () => {
  const it = P.makeItem("belt_leather", 5, "normal"), sh = { "a_life:4": 1, "a_atk:0": 1 };
  assert.deepStrictEqual(P.embedCheck(it, "a_life:4"), { ok: true, id: "a_life", tier: 0, lowered: true }); assert(!P.embedCheck(it, "a_atk:0").ok && !P.embedCheck(it, "x:1").ok);
  P.applyStone("embed", it, "a_life:4", sh); assert(it.aff[0].tier === 0 && it.aff[0].v <= 14);
  sh["a_life:0"] = 99; assert(!P.applyStone("strip", it, 0, sh).ok && it.aff.length === 1 && sh["a_life:0"] === 99);
  assert(P.shardPrice("a_life:4") === 50 && P.shardName("a_life:4").includes("ขั้น 1"));
});
t("tier gating by ilvl", () => {
  for (let i = 0; i < 500; i++) craft(P.makeItem("belt_leather", 5, "normal"), 4).aff.forEach((a) => assert(a.tier === 0));
  let t1 = 0; for (let i = 0; i < 500; i++) t1 += craft(P.makeItem("belt_leather", 40, "normal"), 4).aff.filter((a) => a.tier === 4).length;
  assert(t1 > 0);
});
t("upgrade: +8% per step to base values only, cost table, never on jewellery", () => {
  const w = P.makeItem("sword", 10, "normal"), b = P.makeItem("body_es", 10, "normal"), w0 = w.atk, e0 = b.def.es;
  for (let u = 0; u <= 5; u++) { w.upg = b.upg = u; const s = P.sumStats({ weapon: w, body: b }); assert.strictEqual(s.atk, Math.round(w0 * (1 + 0.08 * u))); assert.strictEqual(s.es, Math.round(e0 * (1 + 0.08 * u))); }
  assert(P.itemName(w).endsWith(" +5") && P.describe(w)[0].t.includes(String(Math.round(w0 * 1.4))));
  assert.deepStrictEqual([0, 1, 2, 3, 4].map((l) => P.upgradeCost(l).gold), [25, 71, 130, 200, 280]); assert.deepStrictEqual(P.upgradeCost(4).mats, { kochasi: 5, core: 1 });
  assert(P.canUpgrade(w) && P.canUpgrade(P.makeUnique(P.UNIQUES[1], 20)) && !P.canUpgrade(P.makeItem("ring_ruby", 10)) && !P.canUpgrade(P.makeItem("belt_chain", 10)));
});
t("named shop gear matches the frozen migration table", () => {
  const M = require("../rpg-migrate.js"); assert.deepStrictEqual(Object.keys(P.NAMED).sort(), Object.keys(M.SHOP).sort());
  Object.keys(P.NAMED).forEach((id) => { const a = P.makeNamed(id, 1), b = M.shopItem(id, 0); assert(a.name && a.base === b.base && a.slot === b.slot && a.ilvl === b.ilvl && a.gid === id, id); if (b.def.armour) assert.strictEqual(a.def.armour, b.def.armour, id); const imp = b.imp && b.imp.v ? b.imp : null; if (id !== "cloth") assert.deepStrictEqual(a.imp, imp, id); P.refreshName(b); assert.strictEqual(b.name, a.name); });
});
t("equip/unequip returns stats exactly (rpg skill check)", () => {
  const base = P.sumStats({});
  const items = P.BASES.map((b) => { return craft(P.makeItem(b.id, 30, "normal"), 2); });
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
t("paths: 4 classes × 3 lines × 8, one apex, points, clean, apply", () => {
  Object.entries(P.PATHS).forEach(([cls, L]) => P.PATH_LINES.forEach((k) => {
    assert(L[k].nodes.length === 8 && L[k].name && L[k].apex, cls + k); L[k].nodes.forEach((n) => n.forEach(([s, v]) => assert(P.STAT_TEXT[s] && v, s)));
    assert(L[k].nodes[7].some(([s, v]) => (s === "dmgTaken" ? v > 0 : v < 0)), "ยอดวิชาต้องมีข้อเสีย");
  }));
  assert.deepStrictEqual([1, 2, 24, 32, 99].map(P.pathPoints), [0, 1, 12, 16, 16]);
  const p = { a: 0, b: 0, c: 0 }; assert(!P.pathCanAdd(p, "a", 1) && P.pathCanAdd(p, "a", 2) && !P.pathCanAdd(p, "x", 99));
  p.a = 8; assert(P.pathCanAdd(p, "b", 40)); p.b = 7; assert(!P.pathCanAdd(p, "b", 40) && P.pathCanAdd(p, "c", 40)); p.c = 1; assert(!P.pathCanAdd(p, "c", 40), "แต้มหมด 16");
  assert.deepStrictEqual(P.pathClean({ a: 9, b: 8, c: "z" }, 40), { a: 8, b: 7, c: 0 }); assert.deepStrictEqual(P.pathClean(null, 40), { a: 0, b: 0, c: 0 }); assert.deepStrictEqual(P.pathClean({ a: 5 }, 4), { a: 2, b: 0, c: 0 });
  const t = P.sumStats({}); t.armour = 100; P.applyPaths(t, { a: 8, b: 0, c: 0 }, "knight"); assert.deepStrictEqual([t.life, t.armour, t.moveSpeed], [120, Math.round(280 * 1.8), -8]);
  const m = P.sumStats({}); P.applyPaths(m, { a: 0, b: 0, c: 8 }, "mage"); assert.deepStrictEqual([m.cdr, m.dmgTaken, m.critChance, m.critMulti], [33, 15, 13, 22]);
  assert.strictEqual(P.pathResetCost(10), 500);
});
t("scroll maps", () => {
  for (let T = 1; T <= 10; T++) { const w = P.rollScroll(T); assert(w.tier === T && w.mods.length === 1 + (T >= 3) + (T >= 7)); assert(new Set(w.mods.map((m) => m.id)).size === w.mods.length); w.mods.forEach((m) => assert(m.v > 0 && P.scrollModText(m).includes(String(m.v)))); }
  { const w = { tier: 4, mods: [{ id: "regen", v: 1.5 }, { id: "haste", v: 12 }, { id: "burn", v: 2 }] }, A = P.scrollAggregate(w); assert(A.regen === 1.5 && A.haste === 12 && A.burn === 2 && A.rew > 24, JSON.stringify(A)); w.mods.forEach((m) => assert(P.scrollModText(m).includes(String(m.v)))); }
  assert(P.rollScroll(99).tier === 10 && P.rollScroll(0).tier === 1);
  const lo = P.scrollAggregate({ tier: 1, mods: [{ id: "hp", v: 26 }] }), hi = P.scrollAggregate({ tier: 9, mods: [{ id: "hp", v: 70 }, { id: "dmg", v: 50 }, { id: "rare", v: 90 }] });
  assert(lo.hp === 26 && hi.rew > lo.rew && hi.dmg === 50, JSON.stringify([lo, hi]));
  let n1 = 0, nb = 0; for (let i = 0; i < 6000; i++) { assert(!P.rollScrollDrop("normal", 0, 3) && !P.rollScrollDrop("magic", 0, 3)); if (P.rollScrollDrop("rare", 0, 3)) n1++; } for (let i = 0; i < 400; i++) { const w = P.rollScrollDrop("boss", 0, 3); if (w) { nb++; assert(w.tier >= 3 && w.tier <= 4); } }
  assert(n1 > 600 && n1 < 850, "rare way drops " + n1); assert(nb > 170 && nb < 310, "boss way drops " + nb);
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
  const t0 = P.sumStats({}); t0.armour = 100; P.applySchool(t0, { pick: "wall", nodes: [1, 3, 8] }, "knight"); P.applyPaths(t0, null, "knight");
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
const near = (got, want, n, name) => { const p = want / 1, sd = Math.sqrt(p * (1 - p) / n); assert(Math.abs(got - p) < 5 * sd + 1e-9, `${name}: ได้ ${got.toFixed(4)} ควรได้ ${p.toFixed(4)}`); };
t("จำลอง 10,000 ครั้ง: ชนิดและเทียร์ของค่าที่เสนอตรงน้ำหนัก", () => {
  for (const [base, ilvl] of [["sword", 40], ["body_ar", 20], ["ring_ruby", 10]]) {
    const N = 10000, ids = {}, tiers = {}, list = P.candidateAffixes(P.makeItem(base, ilvl, "normal")), W = list.reduce((s, a) => s + a.w, 0);
    for (let i = 0; i < N; i++) { const it = P.makeItem(base, ilvl, "normal"); P.applyStone("awaken", it); const o = it.offer[0]; ids[o.id] = (ids[o.id] || 0) + 1; tiers[o.tier] = (tiers[o.tier] || 0) + 1; }
    list.forEach((a) => near((ids[a.id] || 0) / N, a.w / W, N, base + " " + a.id));
    const top = P.tierFor(ilvl), T = Array.from({ length: top + 1 }, (_, i) => Math.pow(0.6, top - i)), S = T.reduce((x, y) => x + y, 0);
    T.forEach((w, i) => near((tiers[i] || 0) / N, w / S, N, base + " เทียร์ " + i));
  }
});
t("จำลอง 10,000 ครั้ง: หินที่ตกตรงน้ำหนัก 100/55/12/8", () => {
  const c = {}; let n = 0; for (let i = 0; i < 10000; i++) { const d = P.rollDrop(20, { mon: "boss" }); for (const k in d.stones) { c[k] = (c[k] || 0) + d.stones[k]; n += d.stones[k]; } }
  assert(n > 24000 && n < 26000, n); [["awaken", 100], ["fill", 55], ["strip", 12], ["embed", 8]].forEach(([k, w]) => near(c[k] / n, w / 175, n, k));
});
t("จำลอง 10,000 ครั้ง: ร้านหินไม่ทำให้ของตกไร้ค่า และซื้อมาขายต่อไม่กำไร", () => {
  const N = 10000, L = 12, c = {}; let gold = 0; // เลเวล 12 เจอมอนขั้น 2 · ทองต่อตัวเฉลี่ยของ 4 ชนิดที่พบบ่อย · บอส 1 ใน 60
  for (let i = 0; i < N; i++) {
    const boss = i % 60 === 59, d = P.rollDrop(L + 2, { mon: boss ? "boss" : P.rollMonsterRarity(2).rarity });
    gold += [9, 18, 13, 10][i % 4] * (boss ? 5 : 1); d.items.forEach((it) => { gold += P.sellPrice(it); }); for (const k in d.stones) c[k] = (c[k] || 0) + d.stones[k];
  }
  P.STONE_ORDER.forEach((k) => { const r = gold / P.STONE_PRICE[k] / c[k]; assert(r > 2 && r < 7, `${k}: ทองทั้งหมดซื้อได้ ${r.toFixed(1)} เท่าของที่ตก`); });
  for (let lv = 1; lv <= 60; lv++) for (const b of ["sword", "body_ar"]) {
    const it = P.makeItem(b, lv, "rare"); while (it.aff.length < 4) it.aff.push({}); // ราคาขายดูแค่ระดับ จำนวนค่า และ ilvl
    assert(P.sellPrice(it) < P.basePrice(b, lv) + P.STONE_PRICE.awaken + 3 * P.STONE_PRICE.fill, b + " " + lv);
  }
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



t("xpForLevel: เส้นโค้งเรียบ ไม่ถอย เลเวลตรงกับองก์ในเรื่อง เลเวลสูงไม่ต้องฆ่าเยอะเกิน", () => {
  let prev = 0;
  for (let L = 1; L <= 60; L++) { const x = P.xpForLevel(L); assert.ok(Number.isInteger(x) && x > prev, "ต้องเพิ่มขึ้นทุกเลเวล L" + L); prev = x; }
  const total = (to) => { let n = 0; for (let L = 1; L < to; L++) n += P.xpForLevel(L); return n; }; // XP รวมก่อนถึงเลเวล
  assert.deepStrictEqual([10, 15, 20].map(total), [7245, 24393, 57341]);
  const avgKillXp = 90; // มอนสเตอร์ดินแดนไกลโดยเฉลี่ย
  assert.ok(P.xpForLevel(30) / avgKillXp <= 125, "เลเวล 30 ≤ 125 ตัว");
  assert.ok(P.xpForLevel(50) / avgKillXp <= 160, "เลเวล 50 ≤ 160 ตัว");
});
t("ราคายาตามเลเวล: เลเวล 1 เท่าราคาเดิม", () => {
  assert.deepStrictEqual([1, 10, 20].map((L) => P.potionPrice("life", L)), [10, 55, 105]);
  assert.deepStrictEqual([1, 10, 20].map((L) => P.potionPrice("mana", L)), [12, 57, 107]);
});
t("Shadow Tyrant: ครั้งที่ 3 เป็นคลื่นรอบตัว ครึ่งหลังเป็นวงซ้อน ดาเมจตามเลเวลและท่า", () => {
  const seq = (phase) => [1, 2, 3, 4, 5, 6].map((n) => P.tyrantMove(n, phase)).join(" ");
  assert.strictEqual(seq(1), "slam slam sweep slam slam sweep"); assert.strictEqual(seq(2), "triple triple sweep triple triple sweep");
  assert.deepStrictEqual(["slam", "sweep", "triple"].map((m) => P.tyrantDamage(14, m)), [96, 115, 77]);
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
t("ธาตุ: ครบ 100 คู่ · คู่ตรงข้ามสองทิศ · ไม่มีธาตุหรือไม่รู้จัก = 1", () => {
  const PAIRS = [["earth", "wind"], ["water", "fire"], ["lightning", "rock"], ["dark", "light"], ["machine", "wood"]], ALL = PAIRS.flat();
  assert.deepEqual([...P.ELEM_ORDER].sort(), [...ALL].sort());
  let pairs = 0; const seen = { 1.25: 0, 0.75: 0, 1: 0 };
  ALL.forEach((a) => ALL.forEach((d) => { const want = a === d ? 0.75 : PAIRS.some((p) => p.includes(a) && p.includes(d)) ? 1.25 : 1; assert.equal(P.elemMul(a, d), want, a + " → " + d); pairs++; seen[want]++; }));
  assert.equal(pairs, 100); assert.deepEqual(seen, { 1.25: 10, 0.75: 10, 1: 80 });
  ALL.forEach((e) => { assert.equal(P.elemOpp(P.elemOpp(e)), e); [null, undefined, "", "phys", "constructor"].forEach((x) => { assert.equal(P.elemMul(e, x), 1); assert.equal(P.elemMul(x, e), 1); assert.equal(P.elemMul(x, x), 1); }); });
  const C = require("../rpg-content.js"); for (const l of ["th", "en"]) { const names = ALL.map((e) => C.flat(l).elem[e]); assert.equal(new Set(names).size, 10); names.forEach((s) => assert.ok(l === "th" ? !/[A-Za-z]/.test(s) : /^[A-Z][a-z]+$/.test(s), s)); }
});
t("ธาตุของไอเทม: ดรอปราว 35% เฉพาะอาวุธกับเกราะตัว · ของเดิมไม่ถูกทับ · ธาตุไม่ทำให้ตัวสุ่มเดินเมื่อเขตไม่มีธาตุ", () => {
  let hit = 0; for (let i = 0; i < 4000; i++) if (P.rollElem(P.makeItem(i % 2 ? "sword" : "body_ar", 10), "water").elem) hit++;
  assert.ok(hit / 4000 > 0.32 && hit / 4000 < 0.38, "ได้ " + hit / 4000);
  P.BASES.filter((b) => b.slot !== "weapon" && b.slot !== "body").forEach((b) => { for (let i = 0; i < 20; i++) assert.ok(!("elem" in P.rollElem(P.makeItem(b.id, 10), "fire"))); });
  const u = P.makeUnique(P.UNIQUES.find((x) => x.id === "u_inferno"), 20); assert.equal(u.elem, "fire"); for (let i = 0; i < 20; i++) assert.equal(P.rollElem(u, "water").elem, "fire");
  P.UNIQUES.filter((x) => x.id !== "u_inferno").forEach((x) => assert.ok(!P.makeUnique(x, 30).elem));
  P.setRng(() => { throw new Error("ห้ามสุ่ม"); }); [undefined, null, "", "phys"].forEach((e) => assert.ok(!P.rollElem({ slot: "weapon" }, e).elem)); P.setRng(Math.random);
  const line = (e) => P.describe({ ...P.makeItem("sword", 5), elem: e }).filter((l) => l.k === "elem").map((l) => l.t); assert.deepEqual(line("rock"), ["ธาตุหินผา"]); assert.deepEqual(line(undefined), []); assert.deepEqual(line("unknown"), []);
});
t("ตารางเขต: เขตแรกไม่มีธาตุ · ตัวคูณของแดนไกลเท่าเดิม", () => {
  const Z = P.BALANCE.zones, mul = {}, elem = {}; for (const k in Z) { if (Z[k].mul) mul[k] = Z[k].mul; if (Z[k].elem) elem[k] = Z[k].elem; assert.ok(Z[k].lv[0] < Z[k].lv[1] && Z[k].tier[0] <= Z[k].tier[1] && Z[k].tier[1] <= 5, k); }
  assert.deepEqual(mul, { fen: 1.5, dune: 1.5, frost: 1.25, abyss: 1.6, wastes: 1.35, deep: 1.5, plain: 1, coast: 1.15, lavafield: 1.3, crag: 1.45, dawn: 1.6 });
  assert.deepEqual(elem, { swamp: "water", fen: "water", volcano: "fire", badlands: "rock", dune: "wind", frost: "lightning", abyss: "dark", wastes: "machine", deep: "wood", plain: "earth", coast: "water", lavafield: "fire", crag: "rock", dawn: "light" });
});
console.log(n + " tests passed");
