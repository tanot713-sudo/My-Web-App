const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../rpg-core.js");
const mk = (base, ilvl, rar) => { const it = P.makeItem(base, ilvl, rar || "normal"); return it; };
const bases = { weapon: P.BASES ? P.BASES.find((b) => b.slot === "weapon").id : null };

test("เพดานช่องยันต์ตามสล็อต และของวิเศษ/เครื่องประดับเป็น 0", () => {
  const seen = {};
  for (let i = 0; i < 400; i++) {
    const d = P.rollDrop(30, { mon: "boss" });
    d.items.forEach((it) => {
      const max = P.yantSlotMax(it); const n = P.yantSlotCount(it);
      assert.ok(n <= max, "เกินเพดาน " + it.slot);
      assert.equal((it.sk || []).length, it.sc || 0);
      if (it.rarity === "unique") assert.ok(!it.sc);
      if (["belt", "amulet", "ring"].includes(it.slot)) assert.ok(!it.sc);
      seen[it.slot + ":" + n] = 1;
    });
  }
  assert.ok(Object.keys(seen).some((k) => /:[1-3]$/.test(k)), "ต้องมีช่องเกิดขึ้นบ้าง");
});

test("ค่ายันต์ตามสล็อตและเทียร์ และรวมใน sumStats", () => {
  assert.deepEqual(P.yantElemMod("ye_fire:0", "weapon"), ["addFire", 2]);
  assert.deepEqual(P.yantElemMod("ye_fire:0", "body"), ["resFire", 8]);
  assert.ok(P.yantElemMod("ye_fire:2", "weapon")[1] > P.yantElemMod("ye_fire:1", "weapon")[1]);
  assert.equal(P.yantElemMod("ye_fire:0", "ring1"), null);
  assert.equal(P.yantElemMod("ye_bad:0", "weapon"), null);
  assert.equal(P.yantElemParse("ye_fire:3"), null);
  const w = P.makeItem(P.BASES.find((b) => b.slot === "weapon").id, 10, "normal"); w.sc = 2; w.sk = [null, null];
  const before = P.sumStats({ weapon: w }).addFire;
  assert.ok(P.setYantElem(w, "ye_fire:1").ok);
  assert.equal(P.sumStats({ weapon: w }).addFire, before + P.yantElemMod("ye_fire:1", "weapon")[1]);
  assert.ok(P.describe(w).some((l) => l.k === "yantElem") && P.describe(w).some((l) => l.k === "yantslot"));
  assert.ok(P.sellPrice(w) >= 1);
});

test("ใส่ยันต์ เจาะช่อง ทับยันต์", () => {
  const b = P.makeItem(P.BASES.find((x) => x.slot === "body").id, 5, "normal");
  assert.equal(P.setYantElem(b, "ye_fire:0").ok, false); // ไม่มีช่อง
  assert.ok(P.carveYantSlot(b).ok); assert.ok(P.carveYantSlot(b).ok); assert.ok(P.carveYantSlot(b).ok);
  assert.equal(P.carveYantSlot(b).ok, false); assert.equal(b.sc, 3); // เพดาน 3
  assert.ok(P.carveCost(b) > 0);
  assert.ok(P.setYantElem(b, "ye_fire:0").ok); assert.ok(P.setYantElem(b, "ye_cold:2").ok); assert.ok(P.setYantElem(b, "ye_might:1").ok);
  const full = P.setYantElem(b, "ye_wind:0"); assert.equal(full.ok, false); assert.equal(full.full, true);
  assert.equal(P.weakestYantSlot(b), 0);
  const r = P.setYantElem(b, "ye_wind:0", P.weakestYantSlot(b)); assert.ok(r.ok); assert.equal(r.replaced, "ye_fire:0");
  assert.equal(b.sk[0], "ye_wind:0"); assert.equal(P.setYantElem(b, "ye_wind:0", 9).ok, false);
  const u = P.makeUnique(P.UNIQUES[0], 20); assert.equal(P.carveYantSlot(u).ok, false);
  const ring = P.makeItem(P.BASES.find((x) => x.slot === "ring").id, 5, "normal"); assert.equal(P.carveYantSlot(ring).ok, false);
});

test("ดรอปยันต์: เทียร์ตามเลเวล และบอสได้แน่นอน", () => {
  let lowT = 0, hi = {};
  for (let i = 0; i < 300; i++) { Object.keys(P.rollYantElemDrop("boss", 5, 1)).forEach((id) => { if (!id.endsWith(":0")) lowT++; }); Object.keys(P.rollYantElemDrop("boss", 40, 1)).forEach((id) => (hi[id.slice(-1)] = 1)); }
  assert.equal(Object.keys(P.rollYantElemDrop("boss", 5, 1)).length >= 1, true);
  assert.equal(lowT, 0, "ilvl ต่ำ (บอส+6 < 12) ต้องได้เทียร์เล็กเท่านั้น");
  assert.ok(hi["2"] && hi["1"] && hi["0"], "ilvl สูงควรได้ครบเทียร์");
  const d = P.rollDrop(10, { mon: "boss" }); assert.ok(d.yantElems && typeof d.yantElems === "object");
});
