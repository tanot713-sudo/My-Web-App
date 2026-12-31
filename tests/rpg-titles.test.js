const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const T = require("../rpg-titles.js"), S = require("../rpg-save.js"), C = require("../rpg-content.js"), P = require("../rpg-core.js");
const hero = (o) => Object.assign({ level: 1, gold: 0, zoneBossKills: {}, waypoints: {}, gear: { eq: {}, inv: [], stones: {}, scrolls: { best: 0 }, school: { pick: null, open: false } }, story: { flags: {} } }, o);
const flags = (...f) => ({ story: { flags: Object.fromEntries(f.map((k) => [k, true])) } }), kills = (k, n) => ({ zoneBossKills: { [k]: n } });
const gear = (g) => ({ gear: { ...hero().gear, ...g } }), best = (n) => gear({ scrolls: { best: n } });
const WARDENS = ["pret", "kumbhan", "hera", "swamp", "badlands", "volcano", "frost", "wastes", "abyss"];
const nine = (skip) => ({ zoneBossKills: Object.fromEntries(WARDENS.filter((k) => k !== skip).map((k) => [k, 1])) });
const ways = (n) => ({ waypoints: Object.fromEntries(T.WAYMARKS.slice(0, n).map((k) => [k, true])) });
// ให้ของแบบเดียวกับเกม: ทองและหินเข้าตัวละครทันที
const giver = (c) => (g) => { if (g.gold) c.gold += g.gold; else c.gear.stones[g.stone] = (c.gear.stones[g.stone] || 0) + g.n; return true; };
const claim = (c, give) => { const r = T.award(c, give || giver(c)); if (r.got.length) c.titles = r.titles; return r.got; };

// ข้อ → [ยังไม่ถึง, ถึงพอดี] · null = เกมยังนับไม่ได้
const CASES = {
  1: [flags("ending_use"), flags("ending_seal")], 2: [flags("ending_seal"), flags("ending_use")], 3: null, 4: null, 5: [flags("x_frost", "x_wastes", "x_abyss"), flags("arc2_done")], 6: null, 7: null, 8: null,
  9: [kills("kumbhan", 9), kills("kumbhan", 10)], 10: [kills("swamp", 9), kills("swamp", 10)], 11: [kills("badlands", 9), kills("badlands", 10)], 12: [kills("volcano", 9), kills("volcano", 10)],
  13: [nine("abyss"), nine()], 14: [{ questBossKills: 9 }, { questBossKills: 10 }], 15: [{ counts: { echo: 3 } }, { counts: { echo: 4 } }], 16: [ways(8), ways(9)], 17: [{ caveBest: 1 }, { caveBest: 2 }],
  18: [{ counts: { chest: 29 } }, { counts: { chest: 30 } }], 19: [{ counts: { camp: 11 } }, { counts: { camp: 12 } }], 20: [{ counts: { night: 199 } }, { counts: { night: 200 } }],
  21: [{ crystalTotal: 99 }, { crystalTotal: 100 }], 22: [{ soulTotal: 59 }, { soulTotal: 60 }], 23: [{ matTotal: 499 }, { matTotal: 500 }], 24: [{ upgBest: 4 }, { upgBest: 5 }],
  25: [gear({ inv: [{ rarity: "rare" }] }), gear({ inv: [{ rarity: "unique" }] })], 26: [{ rangeBest: 139 }, { rangeBest: 140 }],
  27: [gear({ school: { trial: "pret", open: false } }), gear({ school: { open: true } })], 28: [best(2), best(3)], 29: [best(6), best(7)], 30: [best(9), best(10)],
};

test("30 อัน ลำดับ ชื่อ และของขวัญตรงกับตารางใน docs/rpg-story.md หัวข้อ 5", () => {
  const md = fs.readFileSync(path.join(__dirname, "../docs/rpg-story.md"), "utf8"), part = md.slice(md.indexOf("## 5. ฉายา"), md.indexOf("## 6. "));
  const rows = [...part.matchAll(/^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|/gm)].map((m) => [+m[1], m[2], m[3], m[5]]);
  const STONE = { awaken: "Awakening Stone", fill: "Infusion Stone", strip: "Severing Stone", embed: "Binding Stone" };
  assert.equal(rows.length, 30);
  assert.deepStrictEqual(T.LIST.map((t, i) => [i + 1, C.DATA.title[t.id].name.en, T.name(t.id), !t.gift ? "—" : t.gift.gold ? `${t.gift.gold} ทอง` : `${STONE[t.gift.stone]} ${t.gift.n}`]), rows);
  T.LIST.forEach((t) => { if (t.gift && t.gift.stone) assert.ok(P.STONES[t.gift.stone], t.id); const h = C.DATA.title[t.id].how; assert.ok(h.th && h.en && !/[ก-๙]/.test(h.en), t.id); });
  assert.equal(new Set(T.LIST.map((t) => t.id)).size, 30); assert.equal(Object.keys(C.DATA.title).length, 30);
});
test("เงื่อนไขครบทั้ง 30 ข้อ: ก่อนถึงหนึ่งขั้นยังไม่ได้ ถึงพอดีได้ข้อนั้น และข้อที่เกมยังนับไม่ได้ไม่ปลดเลย", () => {
  assert.equal(Object.keys(CASES).length, 30);
  const everything = Object.assign(hero(), ...Object.values(CASES).filter(Boolean).map((c) => c[1]), flags("ending_seal", "ending_use", "arc2_done"));
  T.LIST.forEach((t, i) => {
    const c = CASES[i + 1]; assert.equal(t.done(hero()), false, t.id); assert.equal(t.open, !!c, t.id);
    if (!c) { assert.equal(t.done(everything), false, t.id); assert.equal(t.progress(everything), 0); return; }
    assert.deepStrictEqual([t.done(hero(c[0])), t.done(hero(c[1]))], [false, true], t.id);
    assert.equal(t.progress(hero(c[1])), t.need, t.id); assert.ok(t.progress(hero(c[0])) < t.need, t.id);
  });
  assert.ok(T.LIST[24].done(hero(gear({ eq: { weapon: { rarity: "unique" } } }))), "Relic ที่สวมอยู่ก็นับ");
  assert.ok(T.LIST[26].done(hero(gear({ school: { pick: "wall" } }))), "เลือกสำนักแล้ว = ผ่านบททดสอบ");
});
test("เซฟที่ผนึกแล้วได้ Core Sealer ไม่ได้ Core Bearer · ทางใช้กลับกัน", () => {
  assert.deepStrictEqual(claim(hero(flags("story_on", "ending_seal"))), ["core_sealer"]);
  assert.deepStrictEqual(claim(hero(flags("story_on", "ending_use"))), ["core_bearer"]);
});
test("ของขวัญทุกข้อได้ครั้งเดียว โหลดซ้ำกี่รอบก็ไม่เพิ่ม", () => {
  T.LIST.forEach((t, i) => {
    if (!CASES[i + 1]) return;
    let c = JSON.parse(JSON.stringify(hero(CASES[i + 1][1]))); assert.ok(claim(c).includes(t.id), t.id);
    const gold = c.gold, stones = JSON.stringify(c.gear.stones); if (t.gift) assert.ok(gold || stones !== "{}", t.id);
    for (let k = 0; k < 3; k++) { c = S.toRuntime(S.normalize(S.fromRuntime(c, {})).save); assert.deepStrictEqual(claim(c), []); assert.deepStrictEqual([c.gold, JSON.stringify(c.gear.stones)], [gold, stones], t.id); }
  });
});
test("ให้ของไม่สำเร็จ (กระเป๋าเต็ม) = ยังไม่บันทึกฉายา ได้ครบเมื่อมีที่ว่าง · ข้อที่ไม่มีของขวัญไม่ติด", () => {
  const c = hero({ upgBest: 5, caveBest: 2, matTotal: 500 }), give = giver(c);
  assert.deepStrictEqual(claim(c, (g) => (g.stone ? false : give(g))), ["below_mountain", "heavy_bag"]);
  assert.deepStrictEqual([c.gold, c.gear.stones], [200, {}]); assert.ok(!c.titles.includes("hammer_friend"));
  assert.deepStrictEqual(claim(c, () => false), []); assert.equal(c.titles.length, 2);
  assert.deepStrictEqual(claim(c), ["hammer_friend"]); assert.deepStrictEqual([c.gold, c.gear.stones], [200, { awaken: 2 }]); assert.deepStrictEqual(claim(c), []);
});
test("ตัวนับใหม่เริ่มจาก 0 และไม่ทับตัวนับอื่น", () => {
  const c = hero(); assert.deepStrictEqual(T.bump(c, "chest"), { chest: 1 });
  c.counts = { chest: 4, weekly: 2, night: "x" }; assert.deepStrictEqual(T.bump(c, "chest"), { chest: 5, weekly: 2, night: "x" }); assert.equal(T.bump(c, "night").night, 1); assert.equal(c.counts.chest, 4);
});
test("Waymark Runner: นับศิลาทุกแห่งที่มีในเกม · เซฟเดิมที่ปลดครบ 6 โหลดได้ ศิลาอยู่ครบ ยังไม่ได้ฉายาจนครบ 9", () => {
  const main = fs.readFileSync(path.join(__dirname, "../rpg-main.js"), "utf8");
  assert.deepStrictEqual([...main.matchAll(/\{ id: "(wp_\w+)", name:/g)].map((m) => m[1]).sort(), [...T.WAYMARKS].sort());
  const t = T.LIST.find((x) => x.id === "waymark_runner"), old = ["wp_swamp", "wp_badlands", "wp_volcano", "wp_frost", "wp_wastes", "wp_abyss"], six = Object.fromEntries(old.map((k) => [k, true]));
  const c = S.toRuntime(S.normalize(S.fromRuntime(hero({ gold: 50, waypoints: six }), {})).save);
  assert.deepStrictEqual(c.waypoints, six); assert.deepStrictEqual(claim(c), []); assert.deepStrictEqual([t.progress(c), t.need, c.gold], [6, 9, 50]);
  c.waypoints.wp_deep = c.waypoints.wp_dune = true; assert.deepStrictEqual(claim(c), []);
  c.waypoints.wp_fen = true; assert.deepStrictEqual(claim(c), ["waymark_runner"]); assert.equal(c.gold, 250); assert.deepStrictEqual(claim(c), []);
});
test("ค่าเพี้ยนไม่พัง · รหัสจากรุ่นใหม่กว่าไม่ถูกทิ้ง · สวมได้เฉพาะที่มี", () => {
  for (const bad of [null, "x", 3, []]) { const c = { titles: bad, counts: bad, gear: bad, story: bad, zoneBossKills: bad, waypoints: bad }; assert.deepStrictEqual(T.award(c, () => true), { got: [], titles: Array.isArray(bad) ? bad : [] }); assert.equal(T.worn(c), null); }
  const c = hero({ titles: ["future_one"], title: "future_one", caveBest: 2 }); assert.equal(T.worn(c), null); claim(c); assert.deepStrictEqual(c.titles, ["future_one", "below_mountain"]);
  c.title = "core_sealer"; assert.equal(T.worn(c), null); c.title = "below_mountain"; assert.equal(T.worn(c), "below_mountain"); assert.equal(T.name(T.worn(c)), "ใต้ขุนเขา");
});
test("ใหม่ → เก่า → ใหม่: ฉายา ที่สวม และตัวนับไม่หาย ทอง XP ธง และเควสต์ที่รับแล้วเท่าเดิม", () => {
  // โค้ดเก่า: แปะเซฟลงบนค่าเริ่มต้นที่ไม่มีฟิลด์ฉายา แล้วเขียนกลับด้วย rpg-save.js ตัวเดิม
  const old = (save) => { const c = { level: 1, gold: 20, questClaimed: [], story: { flags: {} }, ...S.toRuntime(S.normalize(JSON.parse(JSON.stringify(save))).save) }; c.gold += 7; return S.normalize(S.fromRuntime(c, save.stats)).save; };
  const Q4 = ["q1_hunt", "q8_forest", "q6_snow", "q7_desert"];
  for (const o of [{}, { level: 4, xp: 33, gold: 310, questClaimed: Q4.slice(0, 2), ...kills("pret", 1), counts: { night: 12 } }, { level: 7, xp: 90, gold: 900, questClaimed: Q4, caveBest: 2, ...flags("story_on", "core_heard", "ending_seal") },
    { level: 24, xp: 5, gold: 9000, questClaimed: Q4.concat("q20_abyss"), upgBest: 6, matTotal: 900, crystalTotal: 200, ...nine(), ...flags("ending_use", "arc2_done") }]) {
    const c = hero({ questClaimed: [], ...o }); claim(c); c.title = (c.titles || [])[0] || null;
    const back = S.toRuntime(old(S.normalize(S.fromRuntime(c, {})).save)); back.gold -= 7;
    for (const k of ["titles", "title", "counts", "gold", "xp", "level", "questClaimed", "story", "gear"]) assert.deepStrictEqual(back[k], c[k], k);
    assert.deepStrictEqual(claim(back), []);
  }
});
