// rpg-quests.js — เควสต์ทั้ง 20 ข้อ (ตัวนับ + รางวัล) และเส้นเควสต์หลักองก์ 1 (pure, ไม่พึ่ง Phaser/DOM)
// char = ตัวละครในเซฟ · ข้อความอยู่ที่ rpg-content.js (quest) และ rpg-text.js (q.*)
(function (root) {
  "use strict";
  const S = typeof require === "function" ? require("./rpg-story.js") : root.RpgStory;
  const num = (k) => (c) => c[k] || 0, boss = (k) => (c) => (c.zoneBossKills || {})[k] || 0;
  const bosses = (c) => Object.values(c.zoneBossKills || {}).reduce((a, b) => a + b, 0);
  const geared = (c) => { const e = (c.gear || {}).eq || {}; return e.weapon && e.body ? 1 : 0; };
  // [รหัสในเซฟ, ต้องครบ, ตัวนับ, XP, ทอง] — รหัสและรางวัลห้ามเปลี่ยน (อยู่ในเซฟของผู้เล่นแล้ว)
  const CHAIN = [
    ["q1_hunt", 3, num("questNagaKills"), 50, 50],
    ["q2_kumbhan", 1, num("questKumbhanKills"), 80, 60],
    ["q3_level", 5, num("level"), 0, 100],
    ["q4_boss", 1, bosses, 150, 150],
    ["q5_gear", 1, geared, 100, 100],
    ["q6_snow", 1, boss("kumbhan"), 220, 160],
    ["q7_desert", 1, boss("hera"), 260, 180],
    ["q8_forest", 1, boss("pret"), 240, 170],
    ["q9_collect", 30, num("matTotal"), 150, 200],
    ["q10_forge", 3, num("upgBest"), 300, 250],
    ["q11_castle", 3, num("dungeonBest"), 400, 300],
    ["q12_soul", 10, num("soulTotal"), 450, 350],
    ["q13_cave", 2, num("caveBest"), 500, 400],
    ["q14_crystal", 15, num("crystalTotal"), 550, 450],
    ["q15_swamp", 1, boss("swamp"), 700, 500],
    ["q16_badlands", 1, boss("badlands"), 850, 600],
    ["q17_volcano", 1, boss("volcano"), 1100, 800],
    ["q18_frost", 1, boss("frost"), 1400, 1000],
    ["q19_wastes", 1, boss("wastes"), 1700, 1200],
    ["q20_abyss", 1, boss("abyss"), 2200, 1600],
  ].map(([id, need, count, xp, gold]) => ({ id, need, xp, gold, progress: (c) => Math.min(count(c), need), done: (c) => count(c) >= need }));
  const BY_ID = {}; CHAIN.forEach((q) => { BY_ID[q.id] = q; });

  const claimed = (c, id) => (c.questClaimed || []).includes(id);
  // สถานะของทุกข้อ ส่งเข้า RpgStory เป็น ctx.quests
  function questMap(c) {
    const out = {}; CHAIN.forEach((q) => { out[q.id] = { done: q.done(c), claimed: claimed(c, q.id) }; });
    return out;
  }

  // จุดหมายบนแผนที่โลก (ช่อง)
  const AT = { khem: { x: 4.6, y: 22.4 }, thong: { x: 1.6, y: 23.2 }, barracks: { x: 9.5, y: 23.5 }, tavern: { x: 4.2, y: 14.5 },
    pret: { x: 14, y: 4 }, kumbhan: { x: 14, y: 21 }, hera: { x: 29, y: 19 }, cave: { x: 1.5, y: 9.3 } };
  const MAIN = [
    { id: "M01", quest: "q1_hunt", go: null, report: AT.khem },
    { id: "M02", quest: "q8_forest", go: AT.pret, report: AT.thong },
    { id: "M03", quest: "q6_snow", go: AT.kumbhan, report: AT.barracks },
    { id: "M04", quest: "q7_desert", go: AT.hera, report: AT.tavern },
    { id: "M05", quest: "q13_cave", go: AT.cave, report: null },
    { id: "M06", quest: null, go: AT.khem, report: null },
  ];
  // สถานะทีละข้อ: locked | go | core | report | done (core = ถึงชั้น 2 แล้วแต่ยังไม่ได้ฟังแก่นผลึก ไม่บังคับ) · target = จุดหมาย (null = ไม่มีจุดเดียว) · n/need = ความคืบหน้า
  function mainRow(m, c) {
    const st = c.story || { flags: {} }, flags = st.flags || {}, q = m.quest && BY_ID[m.quest], end = S.ending(st), deep = BY_ID.q13_cave.done(c);
    let state;
    if (m.id === "M06") state = end ? "done" : flags.story_on && deep ? "go" : "locked";
    else if (m.id === "M05") state = deep ? (flags.story_on && !flags.core_heard && !end ? "core" : "done") : flags.story_on ? "go" : "locked"; // ไม่มี NPC รับรายงาน รับรางวัลในสมุด
    else if (claimed(c, q.id)) state = "done";
    else if (q.done(c)) state = "report";
    else state = m.id === "M01" || claimed(c, "q1_hunt") ? "go" : "locked";
    let target = state === "go" || state === "core" ? m.go : state === "report" ? m.report : null;
    if (m.id === "M05" && state === "locked" && (c.level || 1) >= 5) target = AT.khem;
    return { id: m.id, quest: m.quest, state, target, n: q ? q.progress(c) : 0, need: q ? q.need : 0 };
  }
  function mainList(c) { return MAIN.map((m) => mainRow(m, c)); }
  // ข้อที่ควรทำต่อ: เรื่องที่รอรายงานมาก่อน แล้วไล่ตามลำดับ · จบครบ = { id: "end", state: "done" }
  function mainState(c) {
    const L = mainList(c), first = L[0], end = L[5], cave = L[4];
    if (first.state !== "done") return first;
    const pick = L.find((r) => r.state === "report") || L.find((r) => r.state === "core") || (end.state === "go" ? end : null) || L.find((r) => r.state === "go" && r.id !== "M05");
    if (pick) return pick;
    if (end.state === "done") return { id: "end", quest: null, state: "done", target: null, n: 0, need: 0 };
    // ลงถ้ำมาแล้วแต่ยังไม่เคยคุยเรื่องผลึก: ยังต้องไปหา Khem ก่อน
    return cave.state === "done" ? { ...cave, state: "locked", target: (c.level || 1) >= 5 ? AT.khem : null } : cave;
  }

  const api = { CHAIN, MAIN, questMap, claimed, mainList, mainState };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgQuests = api;
})(typeof window !== "undefined" ? window : globalThis);
