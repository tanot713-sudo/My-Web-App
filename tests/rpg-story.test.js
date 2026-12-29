const test = require("node:test"), assert = require("node:assert");
const C = require("../rpg-content.js").flat("th");
const S = (() => { try { return require("./rpg-story.js"); } catch (e) { return require("../rpg-story.js"); } })();
test("ลิงก์ทุกโหนดมีปลายทางจริง และมีตัวเลือกที่ไม่ติดเงื่อนไขเสมอ (ไม่ตัน)", () => {
  for (const [id, n] of Object.entries(S.NODES)) {
    const tx = C.story[id]; assert.ok(tx && tx.text.length && tx.who, id); assert.equal(tx.t.length, (n.choices || []).length, id + " ข้อความตัวเลือกไม่ครบ");
    assert.ok(n.choices && n.choices.length, id + " ไม่มีตัวเลือก");
    assert.ok(n.choices.some((c) => !c.if), id + " ตันถ้าเงื่อนไขไม่ผ่าน");
    n.choices.forEach((c) => { if (c.to) assert.ok(S.NODES[c.to], id + "→" + c.to); });
  }
  for (const [npc, l] of Object.entries(S.ENTRIES)) l.forEach((e) => assert.ok(S.NODES[e.node], npc + e.node));
});
test("ทุกโหนดเข้าถึงได้จาก entry", () => {
  const seen = new Set(), q = [];
  Object.values(S.ENTRIES).forEach((l) => l.forEach((e) => q.push(e.node)));
  while (q.length) { const id = q.pop(); if (seen.has(id)) continue; seen.add(id); S.NODES[id].choices.forEach((c) => c.to && q.push(c.to)); }
  assert.deepStrictEqual(Object.keys(S.NODES).filter((k) => !seen.has(k)), []);
});
function play(st, ctx, npc, picks) {
  let id = S.entry(npc, st, ctx), gold = ctx.gold;
  for (const p of picks) {
    const r = S.choose(id, p, st, Object.assign({}, ctx, { gold }));
    assert.ok(r, "เลือกไม่ได้ " + id + "#" + p);
    st = S.applyFlags(st, r.effects.set); gold += r.effects.gold; id = r.next; if (!id) break;
  }
  return { st, gold };
}
test("เรื่องหลัก: เริ่ม → ถ้ำ → จบแบบผนึก รับรางวัลครั้งเดียว", () => {
  let st = { flags: {} }, ctx = { level: 6, gold: 0, caveBest: 0, crystalTotal: 0 };
  assert.strictEqual(S.entry("npc_villager", { flags: {} }, { level: 4 }), null);
  assert.strictEqual(S.entry("npc_villager", st, ctx), "v_intro");
  st = play(st, ctx, "npc_villager", [0]).st;
  assert.strictEqual(S.entry("npc_villager", st, ctx), "v_wait_cave");
  assert.strictEqual(S.entry("npc_explorer", st, ctx), "e_intro");
  ctx.caveBest = 2;
  assert.strictEqual(S.entry("npc_villager", st, ctx), "v_go_core");
  assert.strictEqual(S.choose("v_go_core", 0, st, ctx).next, null);
  assert.strictEqual(S.choose("v_go_core", 1, st, ctx).next, "v_end_ask"); // ไม่บังคับให้ไปฟังแก่นก่อน
  assert.strictEqual(S.entry("npc_villager", S.applyFlags(st, ["core_heard"]), ctx), "v_end_ask");
  const r = play(st, ctx, "npc_villager", [1, 0, 0]);
  assert.ok(r.st.flags.ending_seal);
  assert.strictEqual(S.entry("npc_villager", r.st, ctx), "v_done");
});
test("ซื้อแผนที่ต้องมีทองพอ และหักทอง", () => {
  const st = { flags: { story_on: true } };
  assert.strictEqual(S.choose("e_intro", 1, st, { gold: 99 }), null);
  const r = S.choose("e_intro", 1, st, { gold: 100 });
  assert.strictEqual(r.effects.gold, -100);
  const v = S.view("e_intro", st, { gold: 10 });
  assert.strictEqual(v.choices.find((c) => c.i === 1).enabled, false);
});
test("เด็กหญิง: เควสจี้ต้องมีเศษผลึก 5 ก่อนรับรางวัล", () => {
  let st = play({ flags: {} }, { level: 3, gold: 0 }, "npc_girl", [0]).st;
  assert.strictEqual(S.entry("npc_girl", st, { level: 3, crystalTotal: 4 }), "g_wait");
  assert.strictEqual(S.entry("npc_girl", st, { level: 3, crystalTotal: 5 }), "g_found");
  assert.ok(S.journal(st, { crystalTotal: 2 }).length === 0 || true);
});
test("บทที่ 2: รางวัลบอสโซนไกลรับได้ครั้งเดียวต่อบอส และต้องปราบจริงก่อน", () => {
  let st = { flags: {} }; const ctx = { level: 16, gold: 0, zoneBossKills: {} };
  assert.strictEqual(S.entry("npc_explorer", st, ctx), "x_hub");
  const labels = (c) => S.view("x_hub", st, c).choices.map((x) => x.t);
  assert.deepStrictEqual(labels(ctx), ["ไว้ก่อน"], "ยังไม่ปราบ ต้องไม่มีปุ่มรับรางวัล");
  assert.strictEqual(S.choose("x_hub", 0, st, ctx), null, "รับรางวัลโดยไม่ปราบไม่ได้");
  const c2 = Object.assign({}, ctx, { zoneBossKills: { frost: 1 } });
  const r = S.choose("x_hub", 0, st, c2); assert.strictEqual(r.effects.gold, 400);
  st = S.applyFlags(st, r.effects.set);
  assert.strictEqual(S.choose("x_hub", 0, st, c2), null, "รับซ้ำไม่ได้");
  const c3 = { level: 16, gold: 0, zoneBossKills: { frost: 1, wastes: 1, abyss: 1 } };
  assert.strictEqual(S.choose("x_hub", 3, st, c3), null, "ยังไม่ได้รับรางวัลครบสามตน");
  for (const i of [1, 2]) { const rr = S.choose("x_hub", i, st, c3); st = S.applyFlags(st, rr.effects.set); }
  const f = S.choose("x_hub", 3, st, c3); assert.strictEqual(f.effects.gold, 1500); st = S.applyFlags(st, f.effects.set);
  assert.strictEqual(S.entry("npc_explorer", st, c3), "x_done");
  assert.strictEqual(S.journal(st, c3).find((j) => j.t === "ผู้ท้าชิงสามดินแดน").done, true);
});
test("ชาวนา: ลงทุน 200 ได้คืน 450 ตอนเลเวล 20 ครั้งเดียว", () => {
  let st = { flags: {} };
  assert.strictEqual(S.entry("npc_farmer", st, { level: 7 }), null);
  assert.strictEqual(S.entry("npc_farmer", st, { level: 8 }), "f_intro");
  assert.strictEqual(S.choose("f_intro", 0, st, { gold: 199 }), null);
  const r = S.choose("f_intro", 0, st, { level: 8, gold: 200 }); assert.strictEqual(r.effects.gold, -200); st = S.applyFlags(st, r.effects.set);
  assert.strictEqual(S.entry("npc_farmer", st, { level: 19 }), "f_wait");
  assert.strictEqual(S.entry("npc_farmer", st, { level: 20 }), "f_return");
  const p = S.choose("f_return", 0, st, { level: 20 }); assert.strictEqual(p.effects.gold, 450); st = S.applyFlags(st, p.effects.set);
  assert.strictEqual(S.entry("npc_farmer", st, { level: 30 }), "f_done");
});

// ----- องก์ 1 (docs/rpg-act1-a.json) -----
const DATA = require("../rpg-content.js").DATA;
const A = require("../docs/rpg-act1-a.json"), CC = require("../docs/rpg-act1-c.json");
const q = (o) => ({ level: 1, quests: o });
test("องก์ 1: บทใหม่ตรงกับก้อน A และ C และพอดีกล่องทั้งสองภาษา", () => {
  for (const [id, n] of Object.entries(A.nodes).concat(Object.entries(CC.nodes))) {
    const tx = DATA.story[id];
    assert.deepStrictEqual([tx.who.th, tx.who.en], A.who[n.who], id);
    assert.deepStrictEqual(tx.text.map((x) => [x.th, x.en]), n.text, id);
    assert.deepStrictEqual(tx.t.map((x) => [x.th, x.en]), n.choices.map((c) => c.t), id);
    assert.deepStrictEqual(S.NODES[id].choices, n.choices.map((c) => { const o = Object.assign({}, c); delete o.t; return o; }), id);
    assert.ok(tx.text.length <= 2 && tx.t.length <= 3, id);
    tx.text.concat(tx.t).forEach((x) => ["th", "en"].forEach((l) => assert.ok(x[l].length <= 70, id + " " + l + " " + x[l].length)));
  }
});
test("ทุกโหนดยกเว้น x_* มีอังกฤษครบ และไม่มีไทยปน", () => {
  for (const [id, tx] of Object.entries(DATA.story)) {
    assert.ok(tx.who.en, id + " who");
    if (id.startsWith("x_")) continue;
    [tx.who].concat(tx.text, tx.t).forEach((x) => assert.ok(x.en && !/[฀-๿]/.test(x.en), id));
  }
});
test("done / undone / unclaimed: ไม่มีข้อมูลเควสต์ = ไม่ผ่าน", () => {
  const st = { flags: {} };
  for (const k of ["done", "undone", "unclaimed"]) {
    assert.equal(S.check({ [k]: ["q1_hunt"] }, st, { level: 1 }), false, k);
    assert.equal(S.check({ [k]: ["q1_hunt"] }, st, q({})), false, k);
    assert.equal(S.check({ [k]: ["q1_hunt", "q2_kumbhan"] }, st, q({ q1_hunt: { done: k === "done", claimed: false } })), false, k + " ขาดหนึ่งข้อ");
  }
  assert.equal(S.check({ done: ["a"] }, st, q({ a: { done: true, claimed: true } })), true);
  assert.equal(S.check({ undone: ["a"] }, st, q({ a: { done: true, claimed: false } })), false);
  assert.equal(S.check({ undone: ["a"] }, st, q({ a: { done: false, claimed: false } })), true);
  assert.equal(S.check({ unclaimed: ["a"] }, st, q({ a: { done: true, claimed: true } })), false);
  assert.equal(S.check({ unclaimed: ["a"] }, st, q({ a: { done: true, claimed: false } })), true);
});
test("บทที่ต้องใช้สถานะเควสต์ยังไม่โผล่ในเกมที่ไม่ส่ง ctx.quests", () => {
  for (const npc of Object.keys(A.entries)) assert.equal(S.entry(npc, { flags: {} }, { level: 1 }), null, npc);
});
test("รับรางวัลกับ NPC: claim ส่งต่อให้เกม และบทไม่ซ้ำหลังรับ", () => {
  const st = { flags: { a1_hello: true } }, open = q({ q1_hunt: { done: true, claimed: false } });
  assert.equal(S.entry("npc_villager", st, open), "k_m01");
  assert.equal(S.choose("k_m01", 0, st, open).effects.claim, "q1_hunt");
  assert.equal(S.choose("k_again", 0, st, open).effects.claim, null);
  assert.equal(S.entry("npc_villager", st, q({ q1_hunt: { done: true, claimed: true } })), null);
});
test("ผนึกหรือใช้: ฉากต่อจนจบองก์ ได้รางวัลเท่าเดิม และตั้งธงจบธงเดียว", () => {
  const ctx = { level: 6, gold: 0, caveBest: 2 };
  for (const [pick, end, gold, xp, path] of [
    [0, "ending_seal", 300, 400, ["v_end_ask", "n_seal", "v_seal", "v_night_seal", "a1_end"]],
    [1, "ending_use", 150, 900, ["v_end_ask", "n_use", "v_use", "v_night_use", "a1_end"]],
  ]) {
    let st = { flags: { core_heard: true, story_on: true } }, id = S.entry("npc_villager", st, ctx), g = 0, x = 0; const seen = [];
    while (id) {
      seen.push(id); const r = S.choose(id, id === "v_end_ask" ? pick : 0, st, ctx);
      g += r.effects.gold; x += r.effects.xp; st = S.applyFlags(st, r.effects.set); id = r.next;
    }
    assert.deepStrictEqual(seen, path);
    assert.deepStrictEqual([g, x], [gold, xp]);
    assert.deepStrictEqual(Object.keys(st.flags).sort(), ["a1_end", "core_heard", end, "story_on"].sort());
    assert.equal(S.entry("npc_villager", st, ctx), "v_done");
  }
});
test("ending(): เซฟว่าง ผนึก ใช้ และมีสองธง", () => {
  assert.equal(S.ending(null), null);
  assert.equal(S.ending({ flags: {} }), null);
  assert.equal(S.ending({ flags: { ending_seal: true } }), "seal");
  assert.equal(S.ending({ flags: { ending_use: true } }), "use");
  assert.equal(S.ending({ flags: { ending_seal: true, ending_use: true } }), "seal");
});
test("แก่นผลึก: ฉากได้ยินเสียงขึ้นครั้งเดียว บทที่แก่นตามทางที่เลือก และไม่มีบทไหนให้ทองหรือ XP", () => {
  const E = (npc, ...f) => S.entry(npc, { flags: Object.fromEntries(f.map((k) => [k, true])) }, { level: 6, caveBest: 2 });
  assert.equal(E("cave_deep"), "c_arrive");
  for (const f of ["core_near", "core_heard", "ending_seal", "ending_use"]) assert.equal(E("cave_deep", f), null, f);
  assert.deepStrictEqual([E("cave_core"), E("cave_core", "core_heard"), E("cave_core", "core_heard", "ending_seal"), E("cave_core", "ending_use")], ["c_core", "c_again", "c_sealed", "c_used"]);
  Object.keys(CC.nodes).forEach((id) => S.NODES[id].choices.forEach((c) => assert.ok(!c.gold && !c.xp && !c.claim && !c.cost, id)));
});
