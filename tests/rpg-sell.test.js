// ขายรวดตามระดับและล็อกของ (RpgCore.bulkList): ชิ้นที่ผู้เล่นลงทุนไปแล้วหรือล็อกไว้ต้องไม่หลุดเข้ารายการขาย
const assert = require("assert"); const P = require("../rpg-core.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
let seed = 7; P.setRng(() => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });

t("เลือกเฉพาะระดับที่สั่ง เรียงตามกระเป๋า ไม่แก้กระเป๋าเดิม", () => {
  const inv = [P.makeItem("sword", 5, "normal"), P.rollAffixes(P.makeItem("dagger", 5, "magic"), 2), P.makeItem("staff", 5, "normal"), P.rollAffixes(P.makeItem("body_ar", 5, "rare"), 4)], was = JSON.stringify(inv);
  assert.deepStrictEqual(P.bulkList(inv, "normal"), [inv[0], inv[2]]);
  assert.deepStrictEqual(P.bulkList(inv, "magic"), [inv[1]]);
  assert.deepStrictEqual(P.bulkList(inv, "rare"), [inv[3]]);
  assert.strictEqual(JSON.stringify(inv), was);
});
t("ชิ้นที่ล็อก ตีบวก ของมีชื่อ และมีข้อเสนอค้าง ไม่อยู่ในรายการ", () => {
  const keep = P.makeItem("sword", 5, "normal"), upg = P.makeItem("sword", 5, "normal"), named = P.makeNamed("legend_blade", 5), offer = P.makeItem("sword", 5, "normal"), plain = P.makeItem("sword", 5, "normal");
  keep.keep = true; upg.upg = 1; assert(P.applyStone("awaken", offer).ok);
  assert.deepStrictEqual(P.bulkList([keep, upg, named, offer, plain], "normal"), [plain]);
});
t("ของวิเศษและระดับที่ไม่รู้จักขายรวดไม่ได้", () => {
  const u = P.makeUnique(P.UNIQUES[0], 20);
  assert.deepStrictEqual(P.bulkList([u], "unique"), []); assert.deepStrictEqual(P.bulkList([u], undefined), []);
});
t("ปิดตาย (locked) ไม่ใช่ล็อกกันขาย: ขายรวดได้ตามเดิม", () => {
  const it = P.makeItem("sword", 5, "normal"); it.locked = true; assert.deepStrictEqual(P.bulkList([it], "normal"), [it]);
});
console.log(n + " tests passed");
