// ช่องสกิลและสกิลเมือง (rpg-skills.js): เซฟเดิมได้ท่าเดิม สลับ/ถอด/เรียน รหัสไม่รู้จักไม่หาย — ของแท้ ไม่ใช้เบราว์เซอร์ · รัน: node tests/rpg-skills.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const K = require("../rpg-skills.js"), P = require("../rpg-core.js"), S = require("../rpg-save.js"), C = require("../rpg-content.js"), FIX = require("./fixtures/rpg-save-elem.json");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const KN = ["k_cleave", "k_bash", "k_cry", "k_slam"], MA = ["m_fire", "m_ice", "m_heal", "m_meteor"], all = { passive: ["earth_guard"], skill: ["earth_pull"], ult: ["earth_wave"] };
const use = (c, own) => { const v = K.view(c, own || KN); return [...v.s, v.ult]; };

t("ไม่มี slots/learn หรือค่าเพี้ยน = สกิลอาชีพเรียงเดิม ช่องติดตั้งว่าง", () => {
  for (const c of [{}, { slots: null, learn: null }, { slots: [], learn: "x" }, { slots: { s: "a", ult: 4, passive: {} }, learn: { skill: {} } }, { slots: { s: [null, {}, "toString"], ult: "__proto__", passive: ["constructor"] }, learn: { skill: ["toString", "constructor"] } }])
    { assert.deepStrictEqual(use(c), KN); assert.deepStrictEqual(K.view(c, KN).passive, [null, null]); assert.deepStrictEqual(K.mods(c, KN), []); }
});
t("สกิลที่ยังไม่เรียนใส่ไม่ได้ และมีในช่องก็ไม่ทำงาน", () => {
  assert.deepStrictEqual(use({ slots: { s: ["earth_pull", "k_bash", "k_cry"], ult: "earth_wave", passive: ["earth_guard"] } }), KN);
  assert.strictEqual(K.equip({}, KN, "skill", 0, "earth_pull"), null); assert.strictEqual(K.equip({ learn: all }, KN, "skill", 3, "earth_pull"), null);
  assert.strictEqual(K.equip({ learn: all }, KN, "skill", 0, "earth_wave"), null); assert.strictEqual(K.equip({ learn: all }, KN, "ult", 0, "earth_pull"), null);
  assert.strictEqual(K.equip({ learn: all }, KN, "skill", 0, null), null); assert.strictEqual(K.equip({ learn: all }, KN, "bad", 0, "earth_pull"), null);
});
t("ใส่แทน สลับที่ ไม่ซ้ำช่อง ใส่ของเดิมคืนได้", () => {
  const c = { learn: all }; c.slots = K.equip(c, KN, "skill", 1, "earth_pull"); assert.deepStrictEqual(use(c), ["k_cleave", "earth_pull", "k_cry", "k_slam"]);
  c.slots = K.equip(c, KN, "skill", 0, "earth_pull"); assert.deepStrictEqual(use(c), ["earth_pull", "k_cleave", "k_cry", "k_slam"]);
  c.slots = K.equip(c, KN, "skill", 0, "k_bash"); assert.deepStrictEqual(use(c), ["k_bash", "k_cleave", "k_cry", "k_slam"]);
  c.slots = K.equip(c, KN, "ult", 0, "earth_wave"); assert.strictEqual(use(c)[3], "earth_wave"); c.slots = K.equip(c, KN, "ult", 0, "k_slam"); assert.strictEqual(use(c)[3], "k_slam");
  c.slots = K.equip(c, KN, "passive", 1, "earth_guard"); assert.deepStrictEqual(K.view(c, KN).passive, [null, "earth_guard"]); assert.deepStrictEqual(K.mods(c, KN), [{ armourPct: 15 }]);
  c.slots = K.equip(c, KN, "passive", 1, null); assert.deepStrictEqual(K.view(c, KN).passive, [null, null]);
});
t("เรียน: ได้ครั้งเดียว สกิลติดตั้งลงช่องว่างเอง ท่าต่อสู้ไม่แย่งปุ่ม ไม่แก้ของเดิม", () => {
  const c = {}; let r = K.learn(c, KN, "earth_guard"); assert.deepStrictEqual(c, {}); Object.assign(c, r); assert.deepStrictEqual(K.view(c, KN).passive, ["earth_guard", null]);
  r = K.learn(c, KN, "earth_pull"); Object.assign(c, r); assert.deepStrictEqual(use(c), KN); assert.deepStrictEqual(K.learned(c, "skill"), ["earth_pull"]);
  assert.strictEqual(K.learn(c, KN, "earth_pull"), null); assert.strictEqual(K.learn(c, KN, "nope"), null); assert.strictEqual(K.learn(c, KN, "__proto__"), null);
});
t("เปลี่ยนอาชีพ: สกิลเมืองอยู่ช่องเดิม ช่องที่เหลือเป็นของอาชีพใหม่", () => {
  const c = { learn: all }; c.slots = K.equip(c, KN, "skill", 1, "earth_pull"); assert.deepStrictEqual(use(c, MA), ["m_fire", "earth_pull", "m_heal", "m_meteor"]);
});
t("รหัสจากเกมรุ่นใหม่กว่า: ไม่พัง ไม่ใช้ และยังอยู่ในเซฟหลังเรียน/สลับช่องอื่น", () => {
  const c = { learn: { passive: ["x_p"], skill: ["x_s", "earth_pull"], ult: ["x_u"], more: 1 }, slots: { s: ["x_s", "k_bash", "k_cry"], ult: "x_u", fuse: "x_f", passive: ["x_p"] } };
  assert.deepStrictEqual(use(c), KN); const s = K.equip(c, KN, "skill", 2, "earth_pull");
  assert.deepStrictEqual(s, { s: ["x_s", "k_bash", "earth_pull"], ult: "x_u", fuse: "x_f", passive: ["x_p"] }); assert.deepStrictEqual(use({ ...c, slots: s }), ["k_cleave", "k_bash", "earth_pull", "k_slam"]);
  const L = K.learn(c, KN, "earth_guard"); assert.deepStrictEqual([L.learn.passive, L.learn.skill, L.learn.ult, L.learn.more], [["x_p", "earth_guard"], ["x_s", "earth_pull"], ["x_u"], 1]);
});
t("เซฟเดิมสี่แบบ: อ่าน-เขียนแล้ว slots/learn อยู่ครบทุกตัวอักษร รุ่นเซฟไม่เปลี่ยน", () => {
  for (const [k, save] of Object.entries(FIX.saves)) {
    const a = S.normalize(JSON.parse(JSON.stringify(save))); assert(a.ok, k); assert(!("slots" in a.save.char) && !("learn" in a.save.char), k + " ไม่เติมช่องเอง");
    const add = { learn: { ...all, skill: ["earth_pull", "x_s"] }, slots: { s: ["earth_pull", "x_s", "k_cry"], ult: "earth_wave", fuse: null, passive: ["earth_guard", null] } };
    const b = S.normalize(JSON.parse(JSON.stringify({ ...save, char: { ...save.char, ...add } }))); assert(b.ok, k);
    assert.deepStrictEqual([b.save.v, b.save.char.learn, b.save.char.slots], [3, add.learn, add.slots]); assert.deepStrictEqual(S.fromRuntime ? S.toRuntime(b.save).slots : add.slots, add.slots);
  }
});
t("สกิลทุกตัวมีชื่อสองภาษา ไอคอน เวลาดาเมจ และเข้ากับยันต์ได้ · อัลติอยู่ในช่วงค่าตั้งต้นของแผน", () => {
  for (const d of Object.values(K.CITY)) {
    assert(C.DATA.skill[d.id].name.th && C.DATA.skill[d.id].name.en && C.DATA.skill[d.id].desc.en, d.id); assert(fs.existsSync(path.join(__dirname, `../assets/rpg/ui/i-${d.id}.webp`)), d.id); assert(P.ELEMENTS[d.elem]);
    if (!d.kind) continue;
    assert(P.FEEL.SKILL_HIT[d.kind] <= 120 && P.yantSkillFits("ys_brutal", d.kind) && P.yantSkillFits("ys_wide", d.kind), d.id);
    assert(d.type === "ult" ? d.cd >= 14000 && d.cd <= 18000 && d.mult >= 4 && d.mult <= 5.5 : d.cd >= 6000 && d.cd <= 9000 && d.mult >= 2 && d.mult <= 3.2, d.id);
  }
});
console.log(n + " ผ่าน");
