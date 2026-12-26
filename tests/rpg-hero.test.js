const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
require("../rpg-sprites.js");
const S = globalThis.RpgSprites, DIR = path.join(__dirname, "../assets/rpg/sprites/hero");
const look = (cls, w, b, h) => S.heroLook(cls, { weapon: w && { base: w }, body: b && { base: b }, helm: h && { base: h } });

test("ภาพตัวผู้เล่นตามของที่สวม", () => {
  assert.equal(S.heroLook("mage", null), "f_base_staff");
  assert.deepEqual(["knight", "archer", "rogue", "x"].map((c) => look(c)), ["f_base_sword", "f_base_bow", "f_base_dagger", "f_base_sword"]);
  assert.equal(look("knight", "axe", "body_es"), "f_es_axe");
  assert.equal(look("knight", "bow", "body_ar", "helm_ev"), "f_arh_bow");
  assert.equal(look("rogue", "zzz", "body_zzz", "helm_ar"), "f_base_dagger");
});
test("ทุกชุด × อาวุธมีชีท ครบทุกเฟรม ใช้จุดเท้าเดียวกัน", () => {
  for (const b of [null, "body_ar", "body_ev", "body_es"]) for (const h of [null, "helm_ar"]) for (const w of ["sword", "axe", "staff", "bow", "dagger"]) {
    const k = look("knight", w, b, h), j = JSON.parse(fs.readFileSync(path.join(DIR, k + ".json"), "utf8"));
    assert.ok(fs.existsSync(path.join(DIR, k + ".webp")), k);
    assert.equal(j.origin[1], S.HERO.origin, k);
    for (let d = 0; d < 8; d++) for (const a of ["idle", "walk", "atk"]) S.heroFrames(k, a, d).forEach((f) => assert.ok(j.frames[f], f));
  }
});
