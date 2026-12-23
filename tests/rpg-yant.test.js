const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../rpg-core.js");
const KINDS = Object.keys(P.YANT_SKILL_TAGS);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);

test("ยันต์ 16 ชนิด 3 ระดับ มีชื่อและผล และยันต์วิชาทุกตัวใช้ได้กับบางสกิล", () => {
  const all = [...P.YANT_ELEM_ORDER, ...P.YANT_SKILL_ORDER]; assert.equal(P.YANT_ELEM_ORDER.length, 6); assert.equal(P.YANT_SKILL_ORDER.length, 10);
  all.forEach((k) => [0, 1, 2].forEach((t) => { const r = P.yantParse(k + ":" + t); assert.ok(r && r.def.w > 0 && P.yantName(k + ":" + t).includes(r.def.name)); if (r.skill) assert.ok(P.yantSkillDesc(k + ":" + t).length > 5); }));
  P.YANT_SKILL_ORDER.forEach((id) => assert.ok(KINDS.some((k) => P.yantSkillFits(id, k)), id));
  ["ye_fire:3", "ye_bad:0", "ye_fire", "", null].forEach((x) => assert.equal(P.yantParse(x), null));
});
test("ค่ายันต์ธาตุตามชิ้นและระดับ", () => {
  assert.deepEqual([0, 1, 2].map((t) => P.yantElemMod("ye_fire:" + t, "weapon")), [["addFire", 2], ["addFire", 3], ["addFire", 5]]);
  assert.deepEqual([0, 1, 2].map((t) => P.yantElemMod("ye_fire:" + t, "body")), [["resFire", 8], ["resFire", 13], ["resFire", 19]]);
  assert.equal(P.yantElemMod("ye_fire:0", "ring"), null); assert.equal(P.yantElemMod("ys_echo:0", "weapon"), null);
});
test("ใส่ เปลี่ยน ถอด ยันต์ฟรีและไม่หาย · 5 ชิ้นเท่านั้น · ของวิเศษใส่ได้", () => {
  const w = P.makeItem("sword", 10, "normal"), bag = { "ye_fire:1": 1, "ys_echo:0": 1 }, base = P.sumStats({ weapon: w }).addFire;
  assert.ok(P.describe(w).some((l) => l.k === "yantslot")); assert.ok(P.setYant(w, "ye_fire:1", bag).ok); assert.deepEqual(bag, { "ys_echo:0": 1 });
  assert.equal(P.sumStats({ weapon: w }).addFire, base + 3); assert.ok(P.describe(w).some((l) => l.k === "yantElem"));
  assert.ok(P.setYant(w, "ys_echo:0", bag).ok); assert.deepEqual(bag, { "ye_fire:1": 1 }); assert.equal(P.setYant(w, "ye_wind:0", bag).ok, false); assert.equal(w.yant, "ys_echo:0");
  assert.ok(P.setYant(w, null, bag).ok); assert.deepEqual(bag, { "ye_fire:1": 1, "ys_echo:0": 1 }); assert.equal(w.yant, null);
  ["ring_ruby", "amulet_jade", "belt_leather"].forEach((b) => assert.equal(P.setYant(P.makeItem(b, 5), "ye_fire:1", bag).ok, false)); assert.equal(bag["ye_fire:1"], 1);
  assert.ok(P.setYant(P.makeUnique(P.UNIQUES[0], 20), "ye_fire:1", bag).ok);
});
test("รวม 3 → 1 ระดับถัดไป", () => {
  const bag = { "ye_fire:0": 7, "ys_echo:2": 3 }; assert.ok(P.mergeYant(bag, "ye_fire:0").ok); assert.ok(P.mergeYant(bag, "ye_fire:0").ok);
  assert.equal(P.mergeYant(bag, "ye_fire:0").ok, false); assert.equal(P.mergeYant(bag, "ys_echo:2").ok, false); assert.deepEqual(bag, { "ye_fire:0": 1, "ye_fire:1": 2, "ys_echo:2": 3 });
  assert.ok(3 * P.yantSellPrice("ye_fire:0") <= P.yantSellPrice("ye_fire:1") && P.yantSellPrice("ye_fire:0") < P.yantBuyPrice("ye_fire:0"));
});
test("ยันต์วิชามีผลกับทุกสกิลที่แท็กตรง ชนิดซ้ำนับตัวสูงสุดตัวเดียว", () => {
  const it = (s, y) => ({ slot: s, yant: y }), eq = { weapon: it("weapon", "ys_brutal:0"), body: it("body", "ys_brutal:2"), helm: it("helm", "ys_chain:1"), gloves: it("gloves", "ye_fire:0"), boots: it("boots", null), belt: it("belt", "ys_echo:0") };
  assert.deepEqual(P.equippedSkillYants(eq).sort(), ["ys_brutal:2", "ys_chain:1"]); assert.deepEqual(P.equippedSkillYants({}), []);
  ["cleave", "bash", "slam", "meteor"].forEach((k) => assert.equal(P.yantSkillAggregate(["ys_brutal:2", "ys_chain:1"], k).n, 2, k)); assert.equal(P.yantSkillAggregate(["ys_brutal:2"], "heal").n, 0);
  assert.deepEqual(P.yantSkillAggregate([], "slam"), { dmg: 1, mp: 1, cd: 1, elem: null, ail: 0, bleed: 0, echo: 0, leech: 0, stun: 0, crit: 0, chain: 0, extra: 0, area: 1, heal: 0, n: 0 });
});
test("แท็ก: ใช้ได้เฉพาะสกิลที่เหมาะ", () => {
  assert.ok(P.yantSkillFits("ys_multi", "multishot") && !P.yantSkillFits("ys_multi", "cleave") && !P.yantSkillFits("ys_multi", "power"));
  assert.ok(P.yantSkillFits("ys_wide", "slam") && !P.yantSkillFits("ys_wide", "bash") && P.yantSkillFits("ys_wide", "rain"));
  assert.ok(P.yantSkillFits("ys_effic", "heal") && !P.yantSkillFits("ys_brutal", "heal") && !P.yantSkillFits("ys_bleed", "ice") && !P.yantSkillFits("ys_echo", "dash"));
});
test("ระดับ: ผลดี ×1/×1.4/×1.8 ข้อเสียเบาลง", () => {
  const g = (id, k) => P.yantSkillAggregate([id], k);
  near(g("ys_brutal:0", "cleave").dmg, 1.3); near(g("ys_brutal:1", "cleave").dmg, 1.42); near(g("ys_brutal:2", "cleave").dmg, 1.54);
  near(g("ys_swift:2", "cleave").cd, 1 - 0.3 * 1.8); assert.ok(g("ys_swift:2", "cleave").dmg > g("ys_swift:0", "cleave").dmg);
  assert.deepEqual([0, 1, 2].map((t) => g("ys_multi:" + t, "multishot").extra), [2, 2, 3]); assert.ok(g("ys_chain:2", "ice").chain <= 0.9 && g("ys_echo:2", "ice").echo <= 0.95);
});
test("ห้าชิ้นระดับใหญ่ต่างชนิดยังอยู่ในขอบเขตทุกสกิล", () => {
  for (const k of KINDS) { const f = P.YANT_SKILL_ORDER.filter((id) => P.yantSkillFits(id, k)).map((id) => id + ":2"); const g = P.yantSkillAggregate(f, k); assert.ok(g.dmg > 0 && g.dmg < 2.5 && g.cd >= 0.4 && g.mp > 0 && g.area < 2, k + JSON.stringify(g)); }
});
test("ดรอปยันต์เฉพาะมอนหายาก/บอส ระดับตามเลเวล", () => {
  for (let i = 0; i < 500; i++) ["normal", "magic"].forEach((m) => assert.deepEqual(P.rollYantDrop(m, 40, 2), {}));
  const seen = new Set(), low = new Set(); for (let i = 0; i < 3000; i++) { Object.keys(P.rollYantDrop("boss", 40, 1)).forEach((k) => seen.add(k)); Object.keys(P.rollYantDrop("boss", 5, 1)).forEach((k) => low.add(k.slice(-1))); }
  assert.equal(seen.size, 48); assert.deepEqual([...low], ["0"]); assert.ok(typeof P.rollDrop(10, { mon: "boss" }).yants === "object");
});
