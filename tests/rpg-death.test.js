// ทองที่เสียตอนตาย (RpgCore.deathLoss): 10% ตาม docs/rpg-design.md หัวข้อ 2 มีเพดานตามเลเวล
const assert = require("assert"); const P = require("../rpg-core.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
t("เสีย 10% ปัดลง ไม่ติดลบ", () => {
  assert.strictEqual(P.deathLoss(1000, 5), 100); assert.strictEqual(P.deathLoss(19, 1), 1); assert.strictEqual(P.deathLoss(9, 1), 0); assert.strictEqual(P.deathLoss(0, 1), 0);
});
t("เพดานคงเดิม 300 + 40 × เลเวล", () => { assert.strictEqual(P.deathLoss(1e6, 10), 700); assert.strictEqual(P.deathLoss(7000, 10), 700); });
console.log(n + " tests passed");
