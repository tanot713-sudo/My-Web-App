// แปลงเซฟ v65 → 2 → 3 และกติกากันเซฟหาย (docs/rpg-design.md 6.3–6.4)
// rpg-save-v2.json สร้างจากโค้ดที่ขึ้นเว็บจริง (9224ab0) ในเบราว์เซอร์ · rpg-save-v2-code.js = rpg-save.js ของรุ่นนั้นทั้งไฟล์
const assert = require("assert");
const M = require("../rpg-migrate.js"), S = require("../rpg-save.js");
const FIX = require("./fixtures/rpg-save-v2.json"), OLD = require("./fixtures/rpg-save-v2-code.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function mem(init) { const m = new Map(Object.entries(init || {})); return { m, full: false, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (this.full || (this.deny && this.deny(k))) throw new Error("quota"); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; }
const SAVE = S.KEY_SAVE;
// ราคาขายของรุ่น 2 (ค่าคงที่ของรุ่นนั้น)
const sell2 = (it) => Math.max(1, Math.round((2 + it.ilvl * 1.5) * { normal: 1, magic: 3, rare: 10, unique: 40 }[it.rarity] * 0.5 + it.aff.length * it.ilvl * 0.8 + (it.rarity === "unique" ? 0 : (it.sc || 0) * 5 + (it.sk || []).filter(Boolean).length * 8)));

t("full v2 save: known answer", () => {
  const a = FIX.full, b = M.migrate(a);
  assert.strictEqual(b.v, 3);
  assert.deepStrictEqual(b.char.gold, 5321 + b2refund(a));
  assert.strictEqual(b.gear.inv.length, 40 + 8); // ของร้านอีก 8 ชิ้น (ช่องอาวุธ/เกราะมีของสวมอยู่แล้ว)
  assert.deepStrictEqual(b.gear.inv.slice(40).map((i) => i.gid + "+" + i.upg), ["wood_sword+2", "iron_sword+3", "steel_sword+4", "bone_axe+0", "crystal_blade+0", "leather+0", "chain+1", "bear_armor+5"]);
  assert.deepStrictEqual(Object.fromEntries(Object.entries(b.gear.eq).map(([k, v]) => [k, v.yant])), { weapon: "ye_leech:1", helm: "ye_might:1", body: "ye_fire:1", gloves: "ys_brutal:0", boots: "ys_wide:1", amulet: null, ring1: null, ring2: null, belt: null });
  assert.deepStrictEqual(b.gear.stones, a.gear.stones);
  assert.deepStrictEqual(b.gear.paths, { a: 0, b: 0, c: 0 });
  assert.deepStrictEqual(b.gear.school, { pick: "wall", nodes: [1, 2, 4], open: true, trial: null });
  assert.strictEqual(b.char.upgBest, 5);
  assert.deepStrictEqual(b.gear.scrolls.bag.map(({ seed, ...w }) => w), a.gear.scrolls.bag);
  assert(b.gear.scrolls.bag.every((w) => Number.isInteger(w.seed)) && new Set(b.gear.scrolls.bag.map((w) => w.seed)).size === 20);
  ["weaponId", "armorId", "ownedWeapons", "ownedArmors", "upg"].forEach((k) => assert(!(k in b.char), k));
  assert(!("yantElems" in b.gear) && !("yantSkills" in b.gear));
  const same = clone(a.char), now = clone(b.char); ["weaponId", "armorId", "ownedWeapons", "ownedArmors", "upg", "gold"].forEach((k) => delete same[k]); ["upgBest", "gold"].forEach((k) => delete now[k]);
  assert.deepStrictEqual(now, same); assert.deepStrictEqual(b.story, a.story); assert.deepStrictEqual(b.stats, a.stats);
});
function all2(a) { return [...a.gear.inv, ...Object.values(a.gear.eq)]; }
function b2refund(a) { return all2(a).reduce((s, it) => s + (it.rarity === "unique" ? 0 : 5 * (it.sc || 0) + 8 * (it.sk || []).filter(Boolean).length), 0); }

t("nothing lost: every item, affix, lock, elemental yant and sell value is kept", () => {
  const a = FIX.full, b = M.migrate(a), after = new Map([...b.gear.inv, ...Object.values(b.gear.eq)].map((i) => [i.id, i]));
  all2(a).forEach((it) => { const x = after.get(it.id); assert(x, it.id); ["base", "slot", "ilvl", "rarity", "aff", "imp", "def", "atk", "locked", "uniqueId", "name"].forEach((k) => assert.deepStrictEqual(x[k], it[k])); });
  const count = (o, p) => sum(Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(p))));
  const worn = (p) => [...after.values()].filter((i) => (i.yant || "").startsWith(p)).length;
  assert.strictEqual(count(b.gear.yants, "ye_") + worn("ye_"), sum(a.gear.yantElems) + all2(a).reduce((s, i) => s + (i.sk || []).filter(Boolean).length, 0));
  assert(count(b.gear.yants, "ys_") + worn("ys_") >= a.gear.yantSkills.bag.length);
  const v = (l) => l.reduce((s, i) => s + sell2(i), 0);
  assert(v(all2(b)) + b.char.gold >= v(all2(a)) + a.char.gold);
});
t("pure, deterministic and idempotent; input untouched", () => {
  ["full", "shop", "fresh"].forEach((k) => {
    const before = JSON.stringify(FIX[k]), one = JSON.stringify(M.migrate(FIX[k]));
    assert.strictEqual(JSON.stringify(FIX[k]), before); assert.strictEqual(JSON.stringify(M.migrate(FIX[k])), one); assert.strictEqual(JSON.stringify(M.migrate(JSON.parse(one))), one);
  });
});
t("shop gear keeps exact attack and life at every upgrade step", () => {
  const A = { wood_sword: 0, iron_sword: 4, steel_sword: 9, bone_axe: 14, fang_blade: 11, legend_blade: 18, soul_blade: 22, crystal_blade: 26 }, H = { cloth: 0, leather: 20, chain: 50, plate: 100, web_armor: 75, bear_armor: 120, legend_plate: null, soul_plate: 160, crystal_plate: 190 };
  Object.entries(A).forEach(([id, atk]) => { for (let u = 0; u <= 5; u++) assert.strictEqual(Math.round(M.shopItem(id, u).atk * (1 + 0.08 * u)), atk + 2 * u, id + u); });
  Object.entries(H).forEach(([id, hp]) => { if (hp === null) return; for (let u = 0; u <= 5; u++) assert.strictEqual(M.shopItem(id, u).imp.v, hp + 6 * u, id + u); });
  const b = M.migrate(FIX.shop); assert.strictEqual(b.gear.eq.weapon.gid, "iron_sword"); assert.strictEqual(b.gear.eq.weapon.upg, 3); assert.strictEqual(b.gear.eq.body.gid, "leather"); assert.strictEqual(b.char.gold, 212);
});
t("a brand-new v2 character wears nothing and keeps the three starter yants and two starter scrolls", () => {
  const b = M.migrate(FIX.fresh);
  assert.deepStrictEqual(b.gear.eq, {}); assert.deepStrictEqual(b.gear.yants, { "ys_brutal:0": 1, "ys_effic:0": 1, "ys_swift:0": 1 });
  assert.strictEqual(b.gear.scrolls.bag.length, 2); assert(b.gear.scrolls.bag[0].seed !== b.gear.scrolls.bag[1].seed);
});
t("G1 save (gear and story inside char, no v) still loads", () => {
  const a = clone(FIX.full), g1 = { char: { ...a.char, gear: a.gear, story: a.story }, savedAt: a.savedAt };
  const r = S.normalize(g1); assert(r.ok); assert.strictEqual(r.save.v, 3); assert.strictEqual(r.save.gear.inv.length, 48);
});

// ───── v65 ─────
const V65 = () => ({ level: 22, xp: 5, xpToNext: 900, hp: 100, maxHp: 260, gold: 1000, potions: 3, x: 1, y: 2, classId: "mage", name: "Old", questSlimeKills: 7, questSlimeDone: true, questGoblinKills: 4, questClaimed: ["q1_hunt", "q2_goblin"],
  story: { flags: { a: true } }, materials: { slime: 5, werebear: 2, core: 1 }, zoneBossKills: { goblin: 2, frost: 1 }, weaponId: "bone_axe", armorId: "cloth", ownedWeapons: ["bone_axe"], ownedArmors: [], upg: { bone_axe: 1 }, waypoints: { wp_swamp: true },
  poe: { inv: [{ id: "a1", base: "sword", slot: "weapon", ilvl: 10, rarity: "rare", name: "เก่า", icon: "x", aff: [{ id: "s_chaos", stat: "resChaos", tier: 1, v: 9 }], imp: null, def: {}, atk: 12, sc: 2, sk: ["fire:0", null], cor: true }], eq: {},
    cur: { transmute: 2, augment: 1, regal: 1, exalt: 2, alchemy: 1, annul: 1, chaos: 3, divine: 1 }, runes: { "cold:1": 2 }, flasks: { life: { ch: 9 }, mana: { ch: 8 } },
    gems: { bag: [{ id: "s_echo", uid: 1, lv: 3 }, { id: "s_haste", uid: 2, lv: 5 }, { id: "s_cold", uid: 3 }], sock: {}, uid: 4, init: true }, asc: { pick: "cryomancer", nodes: [1, 2] }, passives: ["x"],
    ways: { bag: Array.from({ length: 22 }, (_, i) => ({ tier: 1 + (i % 10), mods: [], uid: i })), uid: 22, init: true, done: 3, best: 4 }, atlas: { pts: 1, rank: { hunter: 2 } } } });
t("v65 save: known answer through 2 to 3", () => {
  const src = V65(), b = M.migrate(src), g = b.gear;
  assert.deepStrictEqual(g.stones, { awaken: 3, fill: 10, strip: 4, embed: 5 });
  // 1000 + regal 50 + exalt 480×2 + annul 300 + divine 600 + ม้วนระดับ 1 เกินสองใบ (50×2) + แต้มเดิม 3×200 + ช่องที่ยุบ 5×2 + 8
  assert.strictEqual(b.char.gold, 1000 + 50 + 960 + 300 + 600 + 100 + 600 + 18);
  assert.strictEqual(g.inv[0].locked, true); assert.strictEqual(g.inv[0].yant, "ye_fire:0"); assert.deepStrictEqual(g.inv[0].aff[0], { id: "s_venomres", stat: "resVenom", tier: 1, v: 9 });
  assert.deepStrictEqual(g.yants, { "ye_cold:1": 2, "ye_might:2": 1, "ye_cold:0": 1, "ys_echo:1": 1 });
  assert.deepStrictEqual(g.school, { pick: "hima", nodes: [], open: true, trial: null });
  assert.strictEqual(g.scrolls.bag.length, 20); assert.strictEqual(b.stats.scrollBest, 4);
  assert.deepStrictEqual(b.char.materials, { naga: 5, kochasi: 2, core: 1 }); assert.deepStrictEqual(b.char.zoneBossKills, { kumbhan: 2, frost: 1 });
  assert.strictEqual(b.char.questNagaKills, 7); assert.strictEqual(b.char.questKumbhanKills, 4); assert.deepStrictEqual(b.char.questClaimed, ["q1_hunt", "q2_kumbhan"]);
  assert.strictEqual(g.eq.weapon.gid, "bone_axe"); assert.deepStrictEqual(b.story, { flags: { a: true } });
  assert(!/poe|goblin|slime|chaos/i.test(JSON.stringify(b)));
  const r = S.parseImport(JSON.stringify(src)); assert(r.ok); assert.strictEqual(r.save.char.level, 22);
});
t("bad imports stay rejected", () => {
  [["{\"v\":9,\"char\":{}}", "newer"], ["{\"v\":1,\"char\":{}}", "version"], ["{\"hello\":1}", "format"], ["{\"level\":3}", "format"], ["[]", "format"]].forEach(([x, e]) => assert.strictEqual(S.parseImport(x).error, e, x));
});

// ───── กันเซฟหาย ─────
t("loading a v2 save stores the untouched original, and it survives play, new characters and imports", () => {
  const raw = JSON.stringify(FIX.full), s = mem({ [SAVE]: raw });
  const r = S.load(s); assert.strictEqual(r.save.v, 3); assert.strictEqual(s.getItem(SAVE), raw, "โหลดอย่างเดียวไม่เขียนทับ");
  assert.deepStrictEqual(S.readBackup(s).pre.map((e) => e.save), [FIX.full]);
  assert(S.write(s, r.save).ok); for (let i = 0; i < 6; i++) { S.load(s); assert(S.startNew(s, S.fromRuntime({ level: i + 1, gold: i }, {})).ok); }
  assert.deepStrictEqual(S.readBackup(s).pre.map((e) => e.save), [FIX.full], "ไม่ซ้ำ ไม่ถูกไล่ออก");
  const back = S.normalize(S.readBackup(s).pre[0].save); assert.strictEqual(JSON.stringify(back.save), JSON.stringify(r.save));
  assert(S.applyImport(s, back.save).ok); assert.strictEqual(S.load(s).save.char.gold, r.save.char.gold);
});
t("the first original is never evicted; later ones keep the two newest", () => {
  const s = mem(); for (let i = 1; i <= 5; i++) { const d = clone(FIX.shop); d.char.gold = i; s.setItem(SAVE, JSON.stringify(d)); S.load(s); }
  assert.deepStrictEqual(S.readBackup(s).pre.map((e) => e.save.char.gold), [1, 4, 5]);
});
t("write refuses to replace an old save whose original cannot be stored", () => {
  const raw = JSON.stringify(FIX.shop), s = mem({ [SAVE]: raw }); s.deny = (k) => k === S.KEY_BACKUP;
  const r = S.load(s); assert.strictEqual(S.write(s, r.save).error, "backup"); assert.strictEqual(s.getItem(SAVE), raw);
  s.deny = null; assert(S.write(s, r.save).ok); assert.deepStrictEqual(S.readBackup(s).pre[0].save, FIX.shop);
});
t("a conversion that throws leaves the old save alone on every path", () => {
  const raw = JSON.stringify(FIX.full), s = mem({ [SAVE]: raw }), real = M.migrate;
  M.migrate = (d) => { if (d.v !== 3) throw new Error("boom"); return real(d); };
  try {
    const r = S.load(s); assert.deepStrictEqual([r.save, r.recovered, r.error], [null, false, "migrate"]);
    const fresh = S.fromRuntime({ level: 1, gold: 1 }, {});
    [S.write(s, fresh), S.startNew(s, fresh), S.applyImport(s, fresh)].forEach((w) => assert.strictEqual(w.error, "migrate"));
    assert.strictEqual(s.getItem(SAVE), raw);
  } finally { M.migrate = real; }
  assert(S.load(s).save);
});
t("released v2 code cannot overwrite a v3 save on any path", () => {
  const s = mem({ [SAVE]: JSON.stringify(FIX.full) }); assert(S.write(s, S.load(s).save).ok);
  const raw = s.getItem(SAVE), bk = s.getItem(S.KEY_BACKUP), l = OLD.load(s);
  assert.deepStrictEqual([l.save, l.error], [null, "newer"]);
  const mine = clone(FIX.shop);
  [OLD.write(s, mine), OLD.startNew(s, mine), OLD.applyImport(s, mine)].forEach((w) => assert.strictEqual(w.ok, false));
  assert.strictEqual(s.getItem(SAVE), raw); assert.strictEqual(s.getItem(S.KEY_BACKUP), bk);
});
console.log(n + " tests passed");
