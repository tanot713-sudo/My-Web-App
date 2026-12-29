const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const N = require("../rpg-novel.js"), S = require("../rpg-save.js");
const hero = (o) => Object.assign({ level: 1, questClaimed: [], zoneBossKills: {}, gear: { eq: {} }, story: { flags: {} } }, o);
const ALL = ["q1_hunt", "q8_forest", "q6_snow", "q7_desert"], over = (...f) => hero({ level: 6, caveBest: 2, questClaimed: ALL, story: { flags: Object.fromEntries(["story_on", ...f].map((k) => [k, true])) } });
const ids = (c) => N.open(c, "th").map((h) => h.id).join("");
const SEAL = /กลิ้งหินมาปิด/, USE = /แสงสีฟ้าวิ่งอยู่ใต้ผิวหนัง/;

test("ไทยตรงกับ docs/rpg-novel.md บทนำถึงบทที่ 6 ทุกตัวอักษร", () => {
  const md = fs.readFileSync(path.join(__dirname, "../docs/rpg-novel.md"), "utf8").replace(/\r/g, "");
  const want = md.slice(md.indexOf("## บทนำ"), md.indexOf("# องก์ 2")).replace("# องก์ 1 — The Waking Core\n\n", "").replace(/---\n\n/g, "").trim();
  const mark = { seal: "**ถ้าเจ้าผนึก:** ", use: "**ถ้าเจ้าใช้:** " };
  const got = N.CHAPTERS.map((h) => [`## ${h.id === "0" ? "บทนำ — " : h.id + ". "}${h.title.th}`, ...h.text.map((p) => (p.when ? mark[p.when] : "") + p.th)].join("\n\n")).join("\n\n");
  assert.equal(got, want);
});
test("อังกฤษมีครบทุกชื่อบทและทุกย่อหน้า ไม่มีไทยปน · จำนวนที่แสดงเท่ากับไทย", () => {
  for (const p of N.CHAPTERS.flatMap((h) => [h.title, ...h.text])) { assert.ok(p.en && p.en.trim(), p.th); assert.ok(!/[ก-๙]/.test(p.en), p.en); }
  for (const f of ["ending_seal", "ending_use"]) {
    const en = N.open(over(f), "en"), th = N.open(over(f), "th");
    assert.deepStrictEqual(en.map((h) => h.text.length), th.map((h) => h.text.length));
    const last = en[6].text.join(); assert.deepStrictEqual([/rolled the stones/.test(last), /Blue light runs/.test(last)], [f === "ending_seal", f === "ending_use"]);
  }
});
test("เซฟใหม่เห็นแค่บทนำ · บทเปิดเมื่อเควสต์หลักของบทนั้นจบ ไม่ใช่แค่ทำครบ", () => {
  assert.equal(ids(hero()), "0");
  assert.equal(ids(hero({ questNagaKills: 3 })), "0");
  assert.equal(ids(hero({ questClaimed: ["q1_hunt"] })), "01");
  assert.equal(ids(hero({ questClaimed: ["q1_hunt", "q6_snow"] })), "013");
  assert.equal(ids(over()), "01234", "ถึงก้นถ้ำแต่ยังไม่ได้ฟังแก่น"); assert.equal(ids(over("core_heard")), "012345");
});
test("บทที่ 6: ผนึกไม่เห็นทางใช้ ใช้ไม่เห็นทางผนึก ทั้งคู่มีย่อหน้าปิดท้าย", () => {
  const last = (f) => { const c = over(f); assert.equal(ids(c), "0123456"); return N.open(c, "th").pop().text; };
  const a = last("ending_seal"), b = last("ending_use");
  assert.deepStrictEqual([a.length, SEAL.test(a), USE.test(a), b.length, SEAL.test(b), USE.test(b)], [4, true, false, 4, false, true]);
  for (const t of [a, b]) { assert.equal(t[3], "มันมืดอยู่เจ็ดคืน"); assert.ok(!t.join().includes("**")); }
});
test("อ่านแล้ว: จุดแจ้งหายจนกว่าจะมีบทใหม่ · เก็บในตัวละคร ผ่านรูปเซฟเดิมได้ · ค่าเพี้ยนไม่พัง", () => {
  const c = hero(); assert.ok(N.hasNew(c));
  c.novelRead = N.markRead(c, "0"); assert.equal(N.hasNew(c), false); assert.deepStrictEqual(N.markRead(c, "0"), ["0"]);
  c.questClaimed = ["q1_hunt"]; assert.ok(N.hasNew(c));
  const back = S.normalize(S.fromRuntime(c, {})); assert.ok(back.ok); assert.deepStrictEqual(S.toRuntime(back.save).novelRead, ["0"]);
  for (const bad of [null, "0", { 0: 1 }]) assert.ok(N.hasNew(hero({ novelRead: bad })));
});
