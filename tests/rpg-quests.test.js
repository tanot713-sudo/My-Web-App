const test = require("node:test"), assert = require("node:assert");
const Q = require("../rpg-quests.js"), S = require("../rpg-story.js"), C = require("../rpg-content.js").flat("th");
const hero = (o) => Object.assign({ level: 1, questClaimed: [], zoneBossKills: {}, gear: { eq: {} }, story: { flags: {} } }, o);
const ctxOf = (c) => ({ level: c.level, gold: c.gold || 0, caveBest: c.caveBest || 0, crystalTotal: c.crystalTotal || 0, zoneBossKills: c.zoneBossKills, quests: Q.questMap(c) });
const M4 = ["q1_hunt", "q8_forest", "q6_snow", "q7_desert"], ALL_BOSS = { pret: 1, kumbhan: 1, hera: 1 };

test("20 ข้อเดิม รหัส จำนวน และรางวัลเท่าเดิมทุกตัว", () => {
  assert.deepStrictEqual(Q.CHAIN.map((q) => [q.id, q.need, q.xp, q.gold].join()), [
    "q1_hunt,3,50,50", "q2_kumbhan,1,80,60", "q3_level,5,0,100", "q4_boss,1,150,150", "q5_gear,1,100,100", "q6_snow,1,220,160", "q7_desert,1,260,180",
    "q8_forest,1,240,170", "q9_collect,30,150,200", "q10_forge,3,300,250", "q11_castle,3,400,300", "q12_soul,10,450,350", "q13_cave,2,500,400", "q14_crystal,15,550,450",
    "q15_swamp,1,700,500", "q16_badlands,1,850,600", "q17_volcano,1,1100,800", "q18_frost,1,1400,1000", "q19_wastes,1,1700,1200", "q20_abyss,1,2200,1600"]);
  Q.CHAIN.forEach((q) => { assert.ok(C.quest[q.id].title && C.quest[q.id].desc, q.id); assert.equal(q.done(hero()), false, q.id); assert.equal(q.progress(hero({ level: 0 })), 0, q.id); });
});
test("questMap แยก ทำครบ กับ รับแล้ว", () => {
  const m = Q.questMap(hero({ questNagaKills: 9, questClaimed: ["q9_collect"] }));
  assert.equal(Object.keys(m).length, 20);
  assert.deepStrictEqual([m.q1_hunt, m.q9_collect, m.q8_forest], [{ done: true, claimed: false }, { done: false, claimed: true }, { done: false, claimed: false }]);
});
test("ตัวใหม่เดินตามแถบนำทางได้จนจบองก์ 1 และจุดที่บอกให้ไปมีบทรับรายงานจริง", () => {
  const c = hero(), at = () => { const r = Q.mainState(c); return r.id + " " + r.state; };
  const NPC = { M01: "npc_villager", M02: "npc_farmer", M03: "npc_trainer", M04: "npc_cook" }, KILL = { M02: "pret", M03: "kumbhan", M04: "hera" };
  const report = () => { // คุยกับ NPC ของข้อนั้น ตัวเลือกแรกต้องจ่ายข้อนั้น
    const r = Q.mainState(c), node = S.entry(NPC[r.id], c.story, ctxOf(c)), pick = S.choose(node, 0, c.story, ctxOf(c));
    assert.ok(r.target, r.id); assert.equal(pick.effects.claim, r.quest); c.questClaimed.push(r.quest);
  };
  assert.equal(at(), "M01 go"); c.questNagaKills = 3; assert.equal(at(), "M01 report"); report();
  for (const id of ["M02", "M03", "M04"]) { assert.equal(at(), id + " go"); assert.ok(Q.mainState(c).target); c.zoneBossKills[KILL[id]] = 1; assert.equal(at(), id + " report"); report(); }
  assert.equal(at(), "M05 locked"); assert.equal(Q.mainState(c).target, null);
  c.level = 5; assert.equal(at(), "M05 locked"); assert.ok(Q.mainState(c).target, "เลเวลถึงแล้วชี้ไปหา Khem");
  c.story = S.applyFlags(c.story, S.choose(S.entry("npc_villager", c.story, ctxOf(c)), 0, c.story, ctxOf(c)).effects.set);
  assert.equal(at(), "M05 go"); c.caveBest = 2; assert.equal(at(), "M05 core"); assert.ok(Q.mainState(c).target);
  assert.equal(Q.mainList(c)[5].state, "go", "ยังไม่ได้ฟังแก่นก็เลือกชะตาได้"); assert.equal(S.entry("npc_villager", c.story, ctxOf(c)), "v_go_core");
  c.story = S.applyFlags(c.story, ["core_heard"]); assert.equal(at(), "M06 go"); assert.equal(S.entry("npc_villager", c.story, ctxOf(c)), "v_end_ask");
  c.story = S.applyFlags(c.story, ["ending_seal"]); assert.equal(at(), "end done");
});
test("M02–M04 ทำลำดับไหนก็ได้ · M05 เปิดคู่กันได้ · เรื่องที่รอรายงานขึ้นก่อน", () => {
  const c = hero({ level: 6, questNagaKills: 3, questClaimed: ["q1_hunt"], story: { flags: { story_on: true } }, zoneBossKills: { hera: 1 } });
  assert.deepStrictEqual(Q.mainList(c).map((r) => r.state), ["done", "go", "go", "report", "go", "locked"]);
  assert.equal(Q.mainState(c).id, "M04");
  c.caveBest = 2; c.questClaimed.push("q7_desert"); assert.equal(Q.mainState(c).state, "core");
  c.story.flags.core_heard = true; assert.equal(Q.mainState(c).id, "M06");
});
test("เซฟแบบต่างๆ มีข้อให้ทำต่อเสมอจนกว่าจะจบองก์ 1", () => {
  const seen = new Set();
  for (const lv of [1, 5, 20]) for (const kills of [0, 3]) for (const bosses of [{}, { pret: 1 }, ALL_BOSS]) for (const n of [0, 1, 2, 4]) for (const cave of [0, 1, 2]) for (const flags of [{}, { story_on: true }, { story_on: true, ending_use: true }]) {
    const c = hero({ level: lv, questNagaKills: kills, zoneBossKills: bosses, questClaimed: M4.slice(0, n), caveBest: cave, story: { flags } });
    const r = Q.mainState(c); seen.add(r.id + " " + r.state);
    assert.ok(r && r.id && /^(go|core|report|locked|done)$/.test(r.state));
    const over = !!flags.ending_use && M4.every((q) => c.questClaimed.includes(q));
    assert.equal(r.id === "end", over, JSON.stringify(c));
    if (r.state === "report") assert.ok(Q.questMap(c)[r.quest].done && !c.questClaimed.includes(r.quest));
  }
  assert.ok(seen.size >= 10, [...seen].join());
});
test("ชาวนาที่จ่ายปันผลไปแล้ว ยังรับรายงาน Pret Lord ได้ (แถบนำทางส่งไปหา)", () => {
  const c = hero({ level: 24, questNagaKills: 3, questClaimed: ["q1_hunt"], zoneBossKills: { pret: 1 }, story: { flags: { f_invest: true, f_paid: true } } });
  assert.equal(Q.mainState(c).id, "M02"); assert.equal(S.entry("npc_farmer", c.story, ctxOf(c)), "t_pret_done");
});
test("เครื่องหมาย ! ขึ้นเฉพาะ NPC ที่มีเรื่องใหม่", () => {
  const news = (n, c) => S.hasNews(n, c.story, ctxOf(c));
  assert.equal(news("npc_villager", hero()), true);
  assert.equal(news("npc_villager", hero({ story: { flags: { a1_hello: true } } })), false);
  assert.equal(news("npc_villager", hero({ questNagaKills: 3 })), true);
  assert.equal(news("npc_cook", hero()), false); assert.equal(news("npc_innlady", hero()), false);
  assert.equal(news("npc_villager", hero({ level: 6, story: { flags: { story_on: true } }, questClaimed: ["q1_hunt"], questNagaKills: 3 })), false, "รอไปถ้ำ = ไม่มีเรื่องใหม่");
});
test("จุดหมายของแถบนำทางตรงกับประตูอาคารและบอสในแผนที่จริง", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "rpg-main.js"), "utf8");
  const xy = (re) => { const m = src.match(re); assert.ok(m, String(re)); return { x: +m[1], y: +m[2] }; };
  const door = (id) => xy(new RegExp(`id: "${id}"[\\s\\S]*?world: \\{ dx: ([\\d.]+), dy: ([\\d.]+)`)), zone = (n) => xy(new RegExp(`const ${n} = \\{ x: ([\\d.]+), y: ([\\d.]+)`));
  const to = (claimed, kills) => Q.mainState(hero({ questClaimed: claimed, zoneBossKills: kills })).target;
  assert.deepStrictEqual(to(M4.slice(0, 1), {}), xy(/makeZoneBoss\("pret", ([\d.]+), ([\d.]+)/));
  assert.deepStrictEqual(to(M4.slice(0, 2), { pret: 1 }), zone("SNOW"));
  assert.deepStrictEqual(to(M4.slice(0, 2), { pret: 1, kumbhan: 1 }), door("in_barracks"));
  assert.deepStrictEqual(to(M4.slice(0, 3), { pret: 1, kumbhan: 1 }), zone("DESERT"));
  assert.deepStrictEqual(to(M4.slice(0, 3), ALL_BOSS), door("in_tavern"));
});
