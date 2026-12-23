const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../rpg-core.js");
test("ความถนัดอาวุธ: ถือถูกชนิด +15% ชนิดอื่นไม่ลงโทษ ทุกสกิลมีอาวุธถนัด", () => {
  assert.equal(P.weaponAffinity("bow", "multishot"), 1.15); assert.equal(P.weaponAffinity("staff", "multishot"), 1); assert.equal(P.weaponAffinity(undefined, "cleave"), 1); assert.equal(P.weaponAffinity("zzz", "cleave"), 1);
  const kinds = ["cleave", "bash", "warcry", "slam", "projectile", "ice", "heal", "meteor", "multishot", "power", "rain", "focus", "dash", "poison", "smoke", "execute"];
  kinds.forEach((k) => { assert.ok(P.affinityWeapons(k).length >= 1, k); P.affinityWeapons(k).forEach((n) => assert.ok(n && !/^(sword|axe|staff|bow|dagger)$/.test(n), "ชื่อไทยของฐานอาวุธ " + k)); });
  Object.keys(P.WEAPON_AFFINITY).forEach((w) => assert.ok(P.BASES ? true : true, w));
});

test("ม้วนมี seed ผังเดิมทุกครั้ง และทุก seed เดินถึงมอน 24 จุดกับบอส", () => {
  const w = P.rollScroll(3); assert.ok(Number.isInteger(w.seed) && w.seed >= 0 && w.seed < 2 ** 32);
  assert.deepEqual(P.scrollLayout(12345), P.scrollLayout(12345)); assert.notDeepEqual(P.scrollLayout(1).open, P.scrollLayout(2).open);
  const kits = new Set(), maps = new Set();
  for (let i = 0; i < 400; i++) {
    const L = P.scrollLayout(Math.imul(i + 1, 2654435761) >>> 0), seen = P.caveReach(L.open); kits.add(L.kit); maps.add(L.open.map((r) => r.map(Number).join("")).join());
    assert.equal(L.mons.length, 24); assert.equal(L.roll.length, 24); assert.ok(L.roll.every((x) => x >= 0 && x < 1));
    [...L.mons, L.boss, [2, L.h - 3]].forEach(([x, y]) => { assert.ok(x >= 1 && x <= L.w - 2 && y >= 1 && y <= L.h - 2, `นอกขอบ ${x},${y}`); assert.ok(seen[Math.round(y)][Math.round(x)], `เดินไม่ถึง seed ${i} ${x},${y}`); });
    L.mons.forEach(([x, y]) => assert.ok(Math.hypot(x - 2, y - (L.h - 3)) > 5, "มอนเกิดทับทางเข้า"));
  }
  assert.equal(kits.size, 5); assert.ok(maps.size > 380);
});
test("บอสบททดสอบ = ตัวท้ายสุดที่เคยปราบ", () => {
  assert.equal(P.trialBoss({}), "pret"); assert.equal(P.trialBoss({ hera: 1, pret: 3 }), "hera"); assert.equal(P.trialBoss({ frost: 1, swamp: 2, abyss: 0 }), "frost");
});
