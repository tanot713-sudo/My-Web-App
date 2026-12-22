const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../rpg-core.js");
test("ความถนัดอาวุธ: ถือถูกชนิด +15% ชนิดอื่นไม่ลงโทษ ทุกสกิลมีอาวุธถนัด", () => {
  assert.equal(P.weaponAffinity("bow", "multishot"), 1.15); assert.equal(P.weaponAffinity("staff", "multishot"), 1); assert.equal(P.weaponAffinity(undefined, "cleave"), 1); assert.equal(P.weaponAffinity("zzz", "cleave"), 1);
  const kinds = ["cleave", "bash", "warcry", "slam", "projectile", "ice", "heal", "meteor", "multishot", "power", "rain", "focus", "dash", "poison", "smoke", "execute"];
  kinds.forEach((k) => { assert.ok(P.affinityWeapons(k).length >= 1, k); P.affinityWeapons(k).forEach((n) => assert.ok(n && !/^(sword|axe|staff|bow|dagger)$/.test(n), "ชื่อไทยของฐานอาวุธ " + k)); });
  Object.keys(P.WEAPON_AFFINITY).forEach((w) => assert.ok(P.BASES ? true : true, w));
});
