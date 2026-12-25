const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
require("../rpg-sprites.js");
const S = globalThis.RpgSprites, DIR = path.join(__dirname, "../assets/rpg/sprites/mon");

test("มอนสเตอร์จาก Blender: ครบทุกท่า 8 ทิศ จุดเท้าตรง แผ่นไม่ใหญ่เกิน", () => {
  for (const [k, m] of Object.entries({ ...S.MON, ...S.BOSS })) {
    const j = JSON.parse(fs.readFileSync(path.join(DIR, k + ".json"), "utf8"));
    assert.equal(j.origin[1], m.origin, k); assert.equal(m.scale, S.HERO.scale, k);
    for (const act of ["idle", "walk", "atk", "die", ...(S.BOSS[k] ? [] : ["hit"])]) for (let d = 0; d < 8; d++) S.monFrames(k, act, d).forEach((f) => assert.ok(j.frames[f], f));
    assert.ok(fs.statSync(path.join(DIR, k + ".webp")).size <= 1024 * 1024, k + " เกิน 1 MB");
    assert.ok((j.meta.size.w * j.meta.size.h * 4) / 1048576 <= 16, k + " เกิน 16 MB ในหน่วยความจำ");
    assert.ok(!S.SHEETS["mon_" + k], k + " ยังโหลดชีทเก่าอยู่");
  }
});
test("ท่าตี: อาวุธถึงตัวพร้อมดาเมจที่ 260 ms (±40)", () => {
  for (const [k, m] of Object.entries({ ...S.MON, ...S.BOSS })) assert.ok(Math.abs((m.hitAt / m.anims.atk[1]) * 1000 - 260) <= 40, k);
});
