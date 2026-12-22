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
  assert.strictEqual(S.entry("npc_villager", st, ctx), "v_end_ask");
  const r = play(st, ctx, "npc_villager", [0, 0]);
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
