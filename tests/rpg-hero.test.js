const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
require("../rpg-sprites.js"); require("../rpg-fx.js");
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
test("ท่าสกิล: ชีทครบทุกเฟรม เฟรมปะทะตรงเวลาดาเมจ", () => {
  const F = require("../rpg-core.js").FEEL.SKILL_HIT, KIND = { k_cleave: "cleave", k_bash: "bash", k_slam: "slam", m_fire: "projectile", m_ice: "ice", m_meteor: "meteor", a_multi: "multishot", a_power: "power", a_rain: "rain", r_dash: "dash", r_poison: "poison", r_smoke: "smoke", r_kill: "execute" }; // k_cry m_heal a_focus ไม่มีดาเมจ
  for (const [id, [ms, hit]] of Object.entries(S.SKILL_POSE)) if (KIND[id]) assert.equal(ms.slice(0, hit).reduce((a, b) => a + b, 0), F[KIND[id]], id);
  assert.equal(S.skillSheet("knight", "f_base_sword"), "f_base_sword_sk");
  assert.equal(S.skillSheet("mage", "f_base_staff"), "f_base_staff_sk"); assert.equal(S.skillSheet("mage", "f_ar_staff"), "f_ar_staff_sk");
  assert.equal(S.skillSheet("archer", "f_base_bow"), "f_base_bow_sk"); assert.equal(S.skillSheet("archer", "f_ar_bow"), "f_ar_bow_sk"); assert.equal(S.skillSheet("rogue", "f_base_dagger"), "f_base_dagger_sk"); assert.equal(S.skillSheet("rogue", "f_ar_dagger"), "f_ar_dagger_sk"); assert.equal(S.skillSheet("mage", "f_base_sword"), null); assert.equal(S.skillSheet("knight", "f_base_staff"), null);
  for (const k of S.SKILL_SHEETS) {
    const j = JSON.parse(fs.readFileSync(path.join(DIR, k + ".json"), "utf8")), size = fs.statSync(path.join(DIR, k + ".webp")).size;
    assert.ok(size < 1048576, `${k} ${size}`); assert.ok(j.meta.size.w * j.meta.size.h * 4 <= 16 * 1048576, k);
    assert.equal(j.origin[1], S.HERO.origin, k);
    for (const id of S.skillPoses(/staff/.test(k) ? "mage" : /bow/.test(k) ? "archer" : /dagger/.test(k) ? "rogue" : "knight")) for (let d = 0; d < 8; d++) S.SKILL_POSE[id][0].forEach((_, i) => assert.ok(j.frames[`${k}_${id}_${d}_${i}`], `${k}_${id}_${d}_${i}`));
  }
});
test("เงาบนพื้น: มีครบทุกเฟรมของสไปรต์ที่ใช้คู่กัน", () => {
  const read = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, "../assets/rpg/sprites", p), "utf8"));
  const pair = (sheet, look, key) => { const s = read(`shd/${key}.json`); assert.ok(s.origin, key); for (const f of Object.keys(read(sheet).frames)) if (/_(idle|walk|atk|[kmar]_\w+)_\d_\d+$/.test(f)) assert.ok(s.frames[f.replace(look, key)], `${key} ← ${f}`); };
  pair("hero/f_base_sword.json", "f_base_sword", S.heroShade("f_base_sword")); pair("hero/f_base_sword_sk.json", "f_base_sword_sk", "sword");
  pair("hero/f_base_staff.json", "f_base_staff", S.heroShade("f_base_staff")); for (const k of ["f_base_staff_sk", "f_ar_staff_sk"]) pair(`hero/${k}.json`, k, "staff");
  pair("hero/f_base_bow.json", "f_base_bow", S.heroShade("f_base_bow")); for (const k of ["f_base_bow_sk", "f_ar_bow_sk"]) pair(`hero/${k}.json`, k, "bow");
  pair("hero/f_base_dagger.json", "f_base_dagger", S.heroShade("f_base_dagger")); for (const k of ["f_base_dagger_sk", "f_ar_dagger_sk"]) pair(`hero/${k}.json`, k, "dagger");
  assert.equal(S.heroShade("f_base_axe"), null); assert.equal(S.monShade("hera2"), "hera");
  const mon = read("shd/mon.json"); for (const k of ["naga", "kumbhan", "pret", "kochasi", "hera"]) { assert.ok(mon.origins[k], k); assert.ok(mon.frames[`${k}_atk_7_2`] && mon.frames[`${k}_hit_0_0`], k); }
});
test("เอฟเฟกต์: ทุกชุดมีไฟล์ และทุกเฟรมที่เกมเรียกมีจริง", () => {
  const F = globalThis.RpgFx, all = {};
  for (const s of F.SETS) Object.assign(all, JSON.parse(fs.readFileSync(path.join(__dirname, `../assets/rpg/fx/${s}.json`), "utf8")).frames);
  for (const [n, c] of Object.entries(F.FRAMES)) for (let i = 0; i < c; i++) assert.ok(all[`${n}_${i}`], `${n}_${i}`);
  for (const n of ["crack_0", "crack_1", "scratch_0", "scratch_1", "mane_0", "mane_1", "yant_0", "glow_0", "spark_0", "grass_0", "grass_1", "rock_5", "burn_0", "burn_1", "frost_0", "frost_1", "dew_0", "dew_1", "lotus_0", "lotus_1", "lance", "spire_b", "spire_f", "shard_3", "glint_0", "petal_0", "arrow", "fall_0", "stick_0", "stick_2", "pock_0", "plume_0", "swirl_0", "swirl_1", "cloud_0", "cloud_1", "eye_0", "eye_1", "coil_0", "coil_1", "veil_0", "veil_1", "seal_0", "seal_1", "warn_0", "warn_1", "coal_0", "dent_0", "dent_1", "yak_0", "yak_1", "rent_0", "rent_1", "score_0", "score_1", "reap_0", "cliff_0", "cliff_1", "cliff_2", "cliff_3"].concat(...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => [`skid_${d}`, `tusk_${d}_0`, `tusk_${d}_1`, `tusk_${d}_2`]), [1, 2, 3].flatMap((d) => [`lion_${d}_0`, `lion_${d}_1`]), Array.from({ length: 16 }, (_, d) => [`gouge${d}_0`, `gouge${d}_1`]).flat(), [1, 2].flatMap((d) => [0, 1, 2].map((i) => `khrut_${d}_${i}`)), Array.from({ length: 16 }, (_, d) => [`rift${d}_0`, `rift${d}_1`]).flat(), [0, 1, 2].flatMap((i) => [`ph_naga_0_${i}`, `ph_naga_1_${i}`, `ph_naga_2_${i}`, `ph_yama_1_${i}`, `ph_yama_2_${i}`, ...[0, 1, 2, 6, 7].map((d) => `ph_maya_${d}_${i}`)]))) assert.ok(all[n], n);
});
test("เอฟเฟกต์บอส: ทุกแผ่นมีเฟรมของตัวเองครบ (ชื่อซ้ำกันข้ามแผ่นได้ จึงตรวจทีละแผ่น)", () => {
  const n = (k, c) => Array.from({ length: c }, (_, i) => `${k}_${i}`), own = { snow: [...n("rime", 4), "reap_0"], desert: ["wing_0", ...n("plume", 2)], north: [...n("arm", 5), ...n("hand", 4)], swamp: ["coil_0", ...n("wave", 6), ...n("jet", 6)], volcano: [...n("wave", 6), ...n("jet", 6), ...n("fury", 6)], frost: [...n("floe", 4), ...n("wave", 6), "reap_0"], wastes: ["wing_0", ...n("plume", 2)], abyss: ["maw_0", "chak_0", "reap_0"], badlands: ["yak_0", "yak_1"] };
  for (const [k, list] of Object.entries(own)) { const f = JSON.parse(fs.readFileSync(path.join(__dirname, `../assets/rpg/fx/boss_${k}.json`), "utf8")).frames; for (const x of [...list, ...(k === "badlands" ? [] : ["seal_0", "seal_1", "ring_0", "ring_1"]), "guard_0", ...[0, 1, 2, 6, 7].map((d) => "warden_" + d), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((d) => n("maul" + d, 4))]) assert.ok(f[x], `${k} ${x}`); }
  const foe = JSON.parse(fs.readFileSync(path.join(__dirname, "../assets/rpg/fx/foe.json"), "utf8")).frames; for (const x of ["quake_0", "quake_1", "score_0", "score_1", "reap_0", ...n("blade", 3), "ice_0"]) assert.ok(foe[x], x);
  const mob = JSON.parse(fs.readFileSync(path.join(__dirname, "../assets/rpg/fx/mob.json"), "utf8")).frames; for (const k of ["naga", "kumbhan", "pret", "kochasi", "hera"]) for (const x of ["p_0", "p_1", "s_0", "s_1", "u_0", "u_1", "t0_0", "t7_3"]) assert.ok(mob[`${k}_${x}`], `${k} ${x}`);
  for (const s of Object.values(globalThis.RpgFx.AREA)) assert.ok(globalThis.RpgFx.SETS.includes(s), s);
});
test("ชื่อท่าและชื่ออาชีพ: ครบสองภาษา ไม่ซ้ำกัน · เสียงประจำท่าของท่าที่มีภาพแล้วครบ", () => {
  const D = require("../rpg-content.js").DATA; require("../rpg-sfx.js");
  assert.equal(Object.keys(D.skill).length, 16 + Object.keys(require("../rpg-skills.js").CITY).length);
  for (const g of [Object.values(D.skill).map((s) => s.name), Object.values(D.cls)]) for (const l of ["th", "en"]) { const n = g.map((x) => x[l]); assert.ok(n.every(Boolean)); assert.equal(new Set(n).size, n.length, l); }
  for (const k of ["foe", ...globalThis.RpgFx.SETS.filter((x) => /^boss_/.test(x))]) for (const id of ["slam", "slam_hit", "sweep", "sweep_hit"]) assert.ok(globalThis.RpgSfx.MOVES[k + "_" + id], k + id);
  assert.ok(globalThis.RpgSfx.MOVES.mob_slam && globalThis.RpgSfx.MOVES.mob_slam_hit);
  for (const id of ["d1_slam", "d2_slam", "c1_sweep", "c2_slam", "d3_slam"]) assert.ok(globalThis.RpgSfx.MOVES[id] && globalThis.RpgSfx.MOVES[id + "_hit"], id);
  for (const id of Object.keys(globalThis.RpgSprites.SKILL_POSE)) { const m = globalThis.RpgSfx.MOVES[id]; assert.ok(m && m.v > 0 && m.t.length + m.n.length > 2, id); }
});
test("ชื่อท่าบอส: ตรงตารางที่เจ้าของอนุมัติ (docs/rpg-classes-plan.md หัวข้อ 7) ครบสองภาษา ท่าใหญ่เป็นท่าที่บอสใช้จริง", () => {
  const M = require("../rpg-content.js").DATA.bossMove, plan = fs.readFileSync(path.join(__dirname, "../docs/rpg-classes-plan.md"), "utf8").split("## 7. ")[1].split("\n## ")[0];
  assert.deepEqual(Object.keys(M.shared).sort(), ["barrage", "charge", "nova", "pools", "slam", "sweep"]); assert.equal(Object.keys(M.big).length, 14);
  const names = [...Object.values(M.shared), ...Object.values(M.big).map((b) => { assert.ok(M.shared[b.at], b.at); return b.name; })];
  for (const n of names) for (const l of ["th", "en"]) assert.ok(n[l] && plan.includes(n[l]), n[l]);
  for (const l of ["th", "en"]) assert.equal(new Set(names.map((n) => n[l])).size, names.length);
});
