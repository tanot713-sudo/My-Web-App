// รายวันและ Echo of the Week (docs/rpg-story.md หัวข้อ 4 และ 6)
const test = require("node:test"), assert = require("node:assert");
const Q = require("../rpg-quests.js");
const at = (iso) => Date.parse(iso + "+07:00"), DAY = Q.dayOf(at("2026-12-30T12:00:00"));

test("ตัดวัน 07:00 เวลาไทย · ตัดสัปดาห์วันจันทร์ 07:00", () => {
  assert.equal(Q.dayOf(at("2026-12-30T06:59:59")) + 1, Q.dayOf(at("2026-12-30T07:00:00")));
  assert.equal(Q.weekOf(at("2027-01-04T06:59:59")) + 1, Q.weekOf(at("2027-01-04T07:00:00"))); // จันทร์
  assert.equal(Q.weekOf(at("2027-01-04T07:00:00")), Q.weekOf(at("2027-01-11T06:59:59")));
});
test("วันละ 3 ใบไม่ซ้ำแบบ จาก 4 แบบ · ทุกแบบออกจริงในหนึ่งเดือน · จำนวนอยู่ในช่วง", () => {
  const seen = new Set();
  for (let d = DAY; d < DAY + 30; d++) {
    const b = Q.dailyState({}, d), L = Q.dailyList(b, 5); assert.equal(L.length, 3); assert.equal(new Set(L.map((x) => x.type)).size, 3);
    assert.deepStrictEqual(b.kinds, L.map((x) => x.type)); assert.deepStrictEqual(Q.dailyState({}, d), b, "วันเดียวกันได้ชุดเดิม");
    L.forEach((x) => { seen.add(x.type); const [lo, hi] = { hunt: [8, 15], gather: [6, 10], scout: [2, 2], refine: [3, 3] }[x.type]; assert.ok(x.n >= lo && x.n <= hi, x.type + x.n); });
    const h = L.find((x) => x.type === "hunt"), g = L.find((x) => x.type === "gather"); if (h && g) assert.notEqual(h.kind, g.kind);
  }
  assert.deepStrictEqual([...seen].sort(), ["gather", "hunt", "refine", "scout"]);
});
test("รางวัล: ล่าใช้สูตรเดิม · เก็บ = ล่า 10 · สำรวจ = ล่า 12 · หลอม = ล่า 8", () => {
  const pay = (n, lv) => [n * (8 + 2 * lv), n * (6 + 3 * lv), Math.floor(n / 4)];
  for (let d = DAY; d < DAY + 8; d++) Q.dailyList(Q.dailyState({}, d), 7).forEach((x) => assert.deepStrictEqual([x.gold, x.xp, x.mat], pay({ hunt: x.n, gather: 10, scout: 12, refine: 8 }[x.type], 7), x.type));
});
test("ความคืบหน้า: นับเฉพาะใบที่ตรง ไม่เกินจำนวน ใบที่รับแล้วไม่ขยับ ของเดิมไม่ถูกแก้", () => {
  const b = { day: DAY, kinds: ["hunt", "scout", "refine"], prog: {}, claimed: [] }, kind = Q.dailyList(b, 1)[0].kind, other = Q.BOUNTY_KINDS.find((k) => k !== kind);
  assert.equal(Q.dailyStep(b, "hunt", other, 1), null); assert.equal(Q.dailyStep(b, "gather", kind, 3), null);
  const one = Q.dailyStep(b, "hunt", kind, 1); assert.deepStrictEqual(one.prog, { 0: 1 }); assert.deepStrictEqual(b.prog, {});
  assert.deepStrictEqual(Q.dailyStep(one, "scout", null, 1).prog, { 0: 1, 1: 1 }); // หีบ 1 ใบ
  const camp = Q.dailyStep(Q.dailyStep(one, "scout", null, 1), "scout", null, 2); assert.equal(camp.prog[1], 2); assert.equal(Q.dailyStep(camp, "scout", null, 2), null);
  assert.equal(Q.dailyStep({ ...b, claimed: [2] }, "refine", null, 1), null);
});
test("เซฟที่ทำใบรายวันค้างตอนอัปเดต: ชุดล่าเดิม 3 ใบอยู่จนหมดวัน แล้วจึงใช้แบบใหม่", () => {
  const old = { day: DAY, prog: { 0: 4 }, claimed: [2] };
  assert.strictEqual(Q.dailyState({ bounty: old }, DAY), old);
  const L = Q.dailyList(old, 3), h = (n) => { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
  assert.deepStrictEqual(L.map((x) => [x.type, x.kind, x.n]), [0, 1, 2].map((i) => ["hunt", Q.BOUNTY_KINDS[Math.floor(h(DAY * 7 + i * 13) * 5)], 8 + Math.floor(h(DAY * 3 + i + 11) * 8)]));
  assert.deepStrictEqual(Q.dailyStep(old, "hunt", L[0].kind, 1).prog[0], 5);
  assert.ok(Array.isArray(Q.dailyState({ bounty: old }, DAY + 1).kinds)); assert.deepStrictEqual(Q.dailyState({ bounty: old }, DAY + 1).prog, {});
});
test("ค่าในเซฟเพี้ยน (ไม่มี prog/claimed แบบที่ไม่รู้จัก) = เริ่มชุดใหม่ของวัน ไม่พัง", () => {
  [null, 5, { day: DAY }, { day: DAY, prog: {}, claimed: [], kinds: ["hunt", "x", "scout"] }, { day: DAY, prog: {}, claimed: [], kinds: [] }].forEach((bounty) => assert.deepStrictEqual(Q.dailyState({ bounty }, DAY), Q.dailyState({}, DAY)));
});
test("Echo of the Week: วนเฉพาะเจ้าถิ่นที่เคยปราบ ไม่เคยเลย = Pret Lord · จำบอสไว้ตั้งแต่ครั้งแรกที่ดู", () => {
  const w = 2900; assert.equal(Q.weeklyState({ zoneBossKills: {} }, w).boss, "pret"); assert.equal(Q.weeklyState({}, w).boss, "pret");
  const c = { zoneBossKills: { swamp: 2, hera: 1, dummy: 9 } }, got = [0, 1, 2, 3].map((i) => Q.weeklyState(c, w + i).boss);
  assert.deepStrictEqual([...new Set(got)].sort(), ["hera", "swamp"]); assert.equal(got[0], got[2]); assert.notEqual(got[0], got[1]);
  const first = Q.weeklyState(c, w); assert.deepStrictEqual(first, { week: w, boss: got[0], taken: false, done: false });
  c.weekly = first; c.zoneBossKills = { frost: 1, abyss: 1, wastes: 1 }; assert.strictEqual(Q.weeklyState(c, w), first); assert.equal(Q.weeklyState(c, w + 1).week, w + 1);
  assert.equal(Q.weeklyState({ weekly: { week: w, boss: "gone" } }, w).boss, "pret");
});
