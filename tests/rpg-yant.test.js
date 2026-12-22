const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../rpg-core.js");
const KINDS = Object.keys(P.YANT_SKILL_TAGS);
test("ยันต์วิชาทุกตัวใส่ได้อย่างน้อยหนึ่งสกิล และข้อความครบ", () => {
  for (const id of P.YANT_SKILL_ORDER) {
    assert.ok(KINDS.some((k) => P.yantSkillFits(id, k)), id + " ไม่มีสกิลใช้ได้");
    assert.ok(P.YANT_SKILL[id].name && P.YANT_SKILL[id].desc && P.YANT_SKILL[id].icon && P.YANT_SKILL[id].w > 0);
  }
  assert.ok(P.YANT_SKILL_ORDER.length === 10);
});
test("ยันต์วิชาใหม่ใช้ได้เฉพาะสกิลที่เหมาะ", () => {
  assert.ok(P.yantSkillFits("ys_multi", "multishot")); assert.ok(!P.yantSkillFits("ys_multi", "cleave")); assert.ok(!P.yantSkillFits("ys_multi", "power"));
  assert.ok(P.yantSkillFits("ys_wide", "slam")); assert.ok(!P.yantSkillFits("ys_wide", "bash")); assert.ok(P.yantSkillFits("ys_wide", "rain"));
  assert.ok(P.yantSkillFits("ys_chain", "ice")); assert.ok(!P.yantSkillFits("ys_chain", "heal"));
});
test("รวมผลยันต์วิชา: ค่าใหม่ถูกต้องและอยู่ในขอบเขต", () => {
  const a = P.yantSkillAggregate(["ys_chain", "ys_multi", "ys_wide"], "multishot");
  assert.equal(a.chain, 0.5); assert.equal(a.extra, 2); assert.equal(a.heal, 0); assert.equal(a.area, 1); // wide ใช้กับ multishot ไม่ได้
  const w = P.yantSkillAggregate(["ys_wide", "ys_wide"], "slam"); assert.ok(Math.abs(w.area - 1.35 * 1.35) < 1e-9);
  const empty = P.yantSkillAggregate([], "slam"); assert.deepEqual([empty.chain, empty.extra, empty.area, empty.heal], [0, 0, 1, 0]);
  // ใส่ 4 ช่องแบบดาเมจแรงสุด ต้องไม่เกิน 4 เท่า และไม่ติดลบ
  for (const k of KINDS) {
    const fits = P.YANT_SKILL_ORDER.filter((id) => P.yantSkillFits(id, k));
    for (let i = 0; i < 40; i++) {
      const pick = Array.from({ length: 4 }, () => fits[Math.floor(Math.random() * fits.length)]);
      const g = P.yantSkillAggregate(pick, k);
      assert.ok(g.dmg > 0 && g.dmg <= 4 && g.mp > 0 && g.cd > 0 && g.cd < 4 && g.extra <= 8 && g.heal <= 0.16 && g.area > 0 && g.area < 4, k + pick);
    }
  }
});
test("ดรอปยันต์วิชาใหม่ได้จริง", () => {
  const seen = new Set(); for (let i = 0; i < 6000; i++) { const g = P.rollYantSkillDrop("boss", 0); if (g) seen.add(g); }
  for (const id of ["ys_chain", "ys_multi", "ys_wide"]) assert.ok(seen.has(id), id);
});
test("ระดับยันต์วิชา: เก่าไม่มี lv = ระดับ 1 และผลแรงขึ้นตามระดับ", () => {
  const a0 = P.yantSkillAggregate(["ys_brutal"], "cleave"), a1 = P.yantSkillAggregate([{ id: "ys_brutal" }], "cleave"), a1b = P.yantSkillAggregate([{ id: "ys_brutal", lv: 1 }], "cleave");
  assert.deepEqual(a0, a1); assert.deepEqual(a0, a1b);
  let prevDmg = 0, prevMpPen = 9;
  for (let lv = 1; lv <= 5; lv++) { const a = P.yantSkillAggregate([{ id: "ys_brutal", lv }], "cleave"); assert.ok(a.dmg > prevDmg, "ดาเมจเพิ่มตามระดับ"); assert.ok(a.mp < prevMpPen, "ข้อเสียพลังเบาลง"); prevDmg = a.dmg; prevMpPen = a.mp; }
  assert.ok(Math.abs(P.yantSkillAggregate([{ id: "ys_brutal", lv: 5 }], "cleave").dmg - 1.54) < 1e-9);
  assert.ok(Math.abs(P.yantSkillAggregate([{ id: "ys_swift", lv: 5 }], "cleave").cd - (1 - 0.3 * 1.8)) < 1e-9);
  assert.ok(P.yantSkillAggregate([{ id: "ys_swift", lv: 5 }], "cleave").dmg > 0.9, "ข้อเสียดาเมจเบาลง");
  assert.equal(P.yantSkillAggregate([{ id: "ys_multi", lv: 5 }], "multishot").extra, 3);
  assert.ok(P.yantSkillAggregate([{ id: "ys_chain", lv: 5 }], "ice").chain <= 0.9);
  assert.equal(P.yantSkillClampLv(undefined), 1); assert.equal(P.yantSkillClampLv(99), 1); assert.equal(P.yantSkillClampLv("3"), 3);
});
test("รวมยันต์วิชา: อัประดับ กินชิ้นซ้ำ ปฏิเสธเคสผิด", () => {
  const bag = [{ id: "ys_brutal", uid: 1 }, { id: "ys_brutal", uid: 2, lv: 3 }, { id: "ys_swift", uid: 3 }];
  assert.equal(P.mergeYantSkills(bag, 1, 3).ok, false); assert.equal(P.mergeYantSkills(bag, 1, 1).ok, false); assert.equal(P.mergeYantSkills(bag, 1, 99).ok, false);
  const r = P.mergeYantSkills(bag, 1, 2); assert.ok(r.ok); assert.equal(bag.length, 2); assert.equal(bag.find((x) => x.uid === 1).lv, 2);
  const top = [{ id: "ys_brutal", uid: 1, lv: 5 }, { id: "ys_brutal", uid: 2 }]; assert.equal(P.mergeYantSkills(top, 1, 2).ok, false); assert.equal(top.length, 2);
  assert.ok(P.yantSkillSellPrice(5) > P.yantSkillSellPrice(1));
});
test("รวมสูงสุด 4 ช่องระดับ 5 ยังไม่ทะลุเพดาน", () => {
  for (const k of KINDS) {
    const fits = P.YANT_SKILL_ORDER.filter((id) => P.yantSkillFits(id, k));
    for (let i = 0; i < 40; i++) {
      const sh = fits.slice().sort(() => Math.random() - 0.5).slice(0, 4).map((id) => ({ id, lv: 1 + Math.floor(Math.random() * 5) }));
      const g = P.yantSkillAggregate(sh, k);
      assert.ok(g.dmg > 0 && g.dmg < 8 && g.mp > 0 && g.cd >= 0.25 * 0.25 && g.cd < 4 && g.chain <= 0.9 && g.echo <= 0.95 && g.area > 0 && g.area < 6, k + JSON.stringify(sh));
    }
  }
});
