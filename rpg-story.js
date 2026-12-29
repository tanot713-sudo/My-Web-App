// rpg-story.js — เนื้อเรื่อง "เงาแห่งแก่นผลึก" + เครื่องมือบทสนทนาแบบกราฟ (pure, ไม่พึ่ง Phaser/DOM)
// state = { flags: {name:true} }, ctx = { level, gold, caveBest, crystalTotal, zoneBossKills, quests }
(function (root) {
  "use strict";
  const RC = typeof require === "function" ? require("./rpg-content.js") : root.RpgContent;
  const CT = RC.flat(RC.lang());

  // เงื่อนไข: ทุกคีย์ต้องเป็นจริงพร้อมกัน
  function check(cond, st, ctx) {
    if (!cond) return true;
    const f = (st && st.flags) || {};
    if (cond.flag && !cond.flag.every((k) => f[k])) return false;
    if (cond.noflag && cond.noflag.some((k) => f[k])) return false;
    if (cond.lvl != null && (ctx.level || 1) < cond.lvl) return false;
    if (cond.gold != null && (ctx.gold || 0) < cond.gold) return false;
    if (cond.cave != null && (ctx.caveBest || 0) < cond.cave) return false;
    if (cond.crystal != null && (ctx.crystalTotal || 0) < cond.crystal) return false;
    if (cond.boss && !cond.boss.every((k) => ((ctx.zoneBossKills || {})[k] || 0) >= 1)) return false; // ปราบบอสโซนนั้นแล้ว
    // สถานะเควสต์จาก ctx.quests = { id: { done, claimed } } — ไม่มีข้อมูลของรหัสนั้น = ไม่ผ่านทุกแบบ
    const quest = (ids, ok) => ids.every((k) => { const v = (ctx.quests || {})[k]; return !!v && ok(v); });
    if (cond.done && !quest(cond.done, (v) => v.done)) return false;
    if (cond.undone && !quest(cond.undone, (v) => !v.done)) return false;
    if (cond.unclaimed && !quest(cond.unclaimed, (v) => !v.claimed)) return false;
    return true;
  }

  // ----- เนื้อเรื่อง: ปัญหาผลึกในภูเขาตะวันตก (ชาวบ้าน → นักสำรวจ → เด็กหญิง → จบด้วยการเลือก) -----
  // node: { who, text:[...], choices:[{t, to, if, set:[flags], gold, xp, potions, cost, claim}] }  ไม่มี choices = จบบทสนทนา
  // โครงเงื่อนไข/ผลลัพธ์ของแต่ละโหนด — ข้อความ (who, text, t) อยู่ใน rpg-content.js หัวข้อ story
  const NODES = {
    v_intro: {"choices":[{"to":"v_tell","set":["story_on"]},{"to":"v_wait","if":{"lvl":1}},{"to":"v_no"}]},
    v_tell: {"choices":[{"to":null}]},
    v_wait: {"choices":[{"to":null}]},
    v_no: {"choices":[{"to":null}]},
    v_wait_cave: {"choices":[{"to":null}]},
    v_end_ask: {"choices":[{"to":"n_seal","set":["ending_seal"],"gold":300,"xp":400},{"to":"n_use","set":["ending_use"],"gold":150,"xp":900},{"to":null}]},
    v_seal: {"choices":[{"to":"v_night_seal"}]},
    v_use: {"choices":[{"to":"v_night_use"}]},
    v_done: {"choices":[{"to":null}]},
    e_intro: {"choices":[{"to":"e_tip","set":["explorer_tip"]},{"to":"e_map","if":{"gold":100},"cost":100,"set":["explorer_map"]},{"to":null}]},
    e_tip: {"choices":[{"to":"e_two"}]},
    e_map: {"choices":[{"to":"e_two","xp":150}]},
    e_after: {"choices":[{"to":null}]},
    e_done: {"choices":[{"to":null,"set":["explorer_done"]}]},
    g_intro: {"choices":[{"to":"g_accept","set":["girl_quest"]},{"to":"g_gold","if":{"gold":50},"cost":50,"set":["girl_gold"]},{"to":null}]},
    g_accept: {"choices":[{"to":null}]},
    g_gold: {"choices":[{"to":null,"xp":40}]},
    g_wait: {"choices":[{"to":null}]},
    g_found: {"choices":[{"to":"g_listen","set":["girl_done"],"gold":120,"xp":200}]},
    g_done: {"choices":[{"to":null}]},
    x_hub: {"choices":[{"to":"x_frost","if":{"boss":["frost"],"noflag":["x_frost"]},"set":["x_frost"],"gold":400,"xp":1500},{"to":"x_wastes","if":{"boss":["wastes"],"noflag":["x_wastes"]},"set":["x_wastes"],"gold":500,"xp":1800},{"to":"x_abyss","if":{"boss":["abyss"],"noflag":["x_abyss"]},"set":["x_abyss"],"gold":700,"xp":2500},{"to":"x_final","if":{"flag":["x_frost","x_wastes","x_abyss"],"noflag":["arc2_done"]},"set":["arc2_done"],"gold":1500,"xp":5000},{"to":null}]},
    x_frost: {"choices":[{"to":"x_hub"}]},
    x_wastes: {"choices":[{"to":"x_hub"}]},
    x_abyss: {"choices":[{"to":"x_hub"}]},
    x_final: {"choices":[{"to":"x_done"}]},
    x_done: {"choices":[{"to":null}]},
    f_intro: {"choices":[{"to":"f_yes","if":{"gold":200},"cost":200,"set":["f_invest"]},{"to":null}]},
    f_yes: {"choices":[{"to":null}]},
    f_wait: {"choices":[{"to":null}]},
    f_return: {"choices":[{"to":"f_done","set":["f_paid"],"gold":450,"xp":300}]},
    f_done: {"choices":[{"to":null}]},
    // องก์ 1 (docs/rpg-act1-a.json) — claim = รหัสเควสต์ที่เกมต้องจ่ายรางวัลให้
    k_hello: {"choices":[{"to":null,"set":["a1_hello"]},{"to":"k_light"}]},
    k_light: {"choices":[{"to":null,"set":["a1_hello"]}]},
    k_m01: {"choices":[{"to":"k_again","claim":"q1_hunt"},{"to":"k_rest","claim":"q1_hunt"}]},
    k_again: {"choices":[{"to":null}]},
    k_rest: {"choices":[{"to":null}]},
    n_seal: {"choices":[{"to":"v_seal"}]},
    n_use: {"choices":[{"to":"v_use"}]},
    v_night_seal: {"choices":[{"to":"a1_end"}]},
    v_night_use: {"choices":[{"to":"a1_end"}]},
    a1_end: {"choices":[{"to":null,"set":["a1_end"]}]},
    t_pret: {"choices":[{"to":null,"set":["a1_thong"]},{"to":null}]},
    t_pret_done: {"choices":[{"to":"t_again","claim":"q8_forest"},{"to":"t_scarf","claim":"q8_forest"}]},
    t_again: {"choices":[{"to":null}]},
    t_scarf: {"choices":[{"to":null}]},
    kr_kumb: {"choices":[{"to":null,"set":["a1_kumb"]},{"to":null}]},
    kr_kumb_done: {"choices":[{"to":null,"claim":"q2_kumbhan"}]},
    kr_snow: {"choices":[{"to":null,"set":["a1_krai"]},{"to":null}]},
    kr_snow_done: {"choices":[{"to":"kr_count","claim":"q6_snow"},{"to":"kr_shard","claim":"q6_snow"}]},
    kr_count: {"choices":[{"to":null}]},
    kr_shard: {"choices":[{"to":null}]},
    p_hera: {"choices":[{"to":null,"set":["a1_prik"]},{"to":null}]},
    p_hera_done: {"choices":[{"to":"p_soup","claim":"q7_desert"},{"to":"p_soup","claim":"q7_desert"}]},
    p_soup: {"choices":[{"to":null}]},
    e_two: {"choices":[{"to":"e_who"},{"to":null}]},
    e_who: {"choices":[{"to":null}]},
    e_shards: {"choices":[{"to":null,"claim":"q14_crystal"}]},
    fa_ask: {"choices":[{"to":null,"set":["a1_fai"]},{"to":null,"set":["a1_fai"]}]},
    fa_boss: {"choices":[{"to":null,"claim":"q4_boss"}]},
    g_listen: {"choices":[{"to":null},{"to":null}]},
    l_gear: {"choices":[{"to":null,"set":["a1_lek"]}]},
    l_gear_done: {"choices":[{"to":null,"claim":"q5_gear"}]},
    l_forge: {"choices":[{"to":null,"set":["a1_forge"]}]},
    l_forge_done: {"choices":[{"to":null,"claim":"q10_forge"}]},
    t_mat: {"choices":[{"to":null,"claim":"q9_collect"}]},
    // ก้อน C (docs/rpg-act1-c.json) — แก่นผลึกที่ก้นถ้ำชั้น 2
    v_go_core: {"choices":[{"to":null},{"to":"v_end_ask"}]},
    c_arrive: {"choices":[{"to":null,"set":["core_near"]}]},
    c_core: {"choices":[{"to":"c_touch"},{"to":null,"set":["core_heard"]}]},
    c_touch: {"choices":[{"to":null,"set":["core_heard"]}]},
    c_again: {"choices":[{"to":null}]},
    c_sealed: {"choices":[{"to":null}]},
    c_used: {"choices":[{"to":null}]},
  };

  // เลือกโหนดเริ่มต้นตาม NPC และสถานะ (ลำดับก่อนมีสิทธิ์ก่อน) — null = ไม่มีเรื่องราว ให้ใช้บทพูดทั่วไป
  const ENTRIES = {
    npc_villager: [
      { node: "k_m01", if: { done: ["q1_hunt"], unclaimed: ["q1_hunt"] } },
      { node: "v_done", if: { flag: ["ending_seal"] } },
      { node: "v_done", if: { flag: ["ending_use"] } },
      { node: "v_go_core", if: { flag: ["story_on"], cave: 2, noflag: ["core_heard"] } },
      { node: "v_end_ask", if: { flag: ["story_on"], cave: 2 } },
      { node: "v_wait_cave", if: { flag: ["story_on"] } },
      { node: "v_intro", if: { lvl: 5 } },
      { node: "k_hello", if: { undone: ["q1_hunt"], noflag: ["a1_hello"] } },
    ],
    npc_explorer: [
      { node: "e_shards", if: { done: ["q14_crystal"], unclaimed: ["q14_crystal"] } },
      { node: "e_done", if: { flag: ["story_on"], cave: 2, noflag: ["explorer_done"] } },
      { node: "e_after", if: { flag: ["explorer_tip"], noflag: ["explorer_done"] } },
      { node: "e_after", if: { flag: ["explorer_map"], noflag: ["explorer_done"] } },
      { node: "e_intro", if: { flag: ["story_on"], noflag: ["explorer_tip", "explorer_map", "explorer_done"] } },
      { node: "x_done", if: { flag: ["arc2_done"] } },
      { node: "x_hub", if: { lvl: 15 } },
    ],
    npc_farmer: [
      { node: "f_return", if: { flag: ["f_invest"], lvl: 20, noflag: ["f_paid"] } },
      { node: "t_pret_done", if: { done: ["q8_forest"], unclaimed: ["q8_forest"] } },
      { node: "t_mat", if: { done: ["q9_collect"], unclaimed: ["q9_collect"] } },
      { node: "t_pret", if: { done: ["q1_hunt"], undone: ["q8_forest"], noflag: ["a1_thong"] } },
      { node: "f_done", if: { flag: ["f_paid"] } },
      { node: "f_wait", if: { flag: ["f_invest"], noflag: ["f_paid"] } },
      { node: "f_intro", if: { lvl: 8 } },
    ],
    npc_girl: [
      { node: "fa_boss", if: { done: ["q4_boss"], unclaimed: ["q4_boss"] } },
      { node: "g_done", if: { flag: ["girl_done"] } },
      { node: "g_done", if: { flag: ["girl_gold"] } },
      { node: "g_found", if: { flag: ["girl_quest"], crystal: 5, noflag: ["girl_done"] } },
      { node: "g_wait", if: { flag: ["girl_quest"], noflag: ["girl_done"] } },
      { node: "g_intro", if: { lvl: 3 } },
      { node: "fa_ask", if: { undone: ["q4_boss"], noflag: ["a1_fai"] } },
    ],
    npc_trainer: [
      { node: "kr_snow_done", if: { done: ["q6_snow"], unclaimed: ["q6_snow"] } },
      { node: "kr_kumb_done", if: { done: ["q2_kumbhan"], unclaimed: ["q2_kumbhan"] } },
      { node: "kr_kumb", if: { done: ["q1_hunt"], undone: ["q2_kumbhan"], noflag: ["a1_kumb"] } },
      { node: "kr_snow", if: { done: ["q1_hunt", "q2_kumbhan"], undone: ["q6_snow"], noflag: ["a1_krai"] } },
    ],
    npc_cook: [
      { node: "p_hera_done", if: { done: ["q7_desert"], unclaimed: ["q7_desert"] } },
      { node: "p_hera", if: { done: ["q1_hunt"], undone: ["q7_desert"], noflag: ["a1_prik"] } },
    ],
    npc_smith: [
      { node: "l_gear_done", if: { done: ["q5_gear"], unclaimed: ["q5_gear"] } },
      { node: "l_forge_done", if: { done: ["q10_forge"], unclaimed: ["q10_forge"] } },
      { node: "l_gear", if: { undone: ["q5_gear"], noflag: ["a1_lek"] } },
      { node: "l_forge", if: { done: ["q5_gear"], undone: ["q10_forge"], noflag: ["a1_forge"] } },
    ],
    cave_deep: [
      { node: "c_arrive", if: { noflag: ["core_near", "core_heard", "ending_seal", "ending_use"] } },
    ],
    cave_core: [
      { node: "c_sealed", if: { flag: ["ending_seal"] } },
      { node: "c_used", if: { flag: ["ending_use"] } },
      { node: "c_again", if: { flag: ["core_heard"] } },
      { node: "c_core" },
    ],
  };

  function entry(npc, st, ctx) {
    const list = ENTRIES[npc]; if (!list) return null;
    for (const e of list) if (check(e.if, st, ctx)) return e.node;
    return null;
  }

  // NPC มีเรื่องใหม่ = บทที่จะเปิดมีตัวเลือกที่มองเห็นและเปลี่ยนเรื่อง (ตั้งธงหรือจ่ายเควสต์)
  function hasNews(npc, st, ctx) {
    const id = entry(npc, st, ctx); if (!id) return false;
    return view(id, st, ctx).choices.some((c) => { const o = NODES[id].choices[c.i]; return !!(o.set || o.claim); });
  }

  // มุมมองโหนด: ตัวเลือกที่ไม่ผ่านเงื่อนไขจะถูกซ่อน (ยกเว้นที่ติด "ทอง" จะโชว์เป็นปิดใช้งาน)
  function view(id, st, ctx) {
    const n = NODES[id]; if (!n) return null;
    const choices = (n.choices || []).map((c, i) => {
      const ok = check(c.if, st, ctx);
      const lockedByGold = !ok && c.if && Object.keys(c.if).length === 1 && c.if.gold != null;
      return { i, t: CT.story[id].t[i], enabled: ok, show: ok || lockedByGold };
    }).filter((c) => c.show);
    return { who: CT.story[id].who, text: CT.story[id].text, choices };
  }

  // เลือกตัวเลือก → คืน {next, effects:{set,gold,xp,claim}} ให้ host นำไปใช้ (ไม่แก้ state ตรงนี้ เพื่อให้เทสต์ง่าย)
  function choose(id, idx, st, ctx) {
    const n = NODES[id]; const c = n && n.choices && n.choices[idx];
    if (!c || !check(c.if, st, ctx)) return null;
    return { next: c.to || null, effects: { set: c.set || [], gold: (c.gold || 0) - (c.cost || 0), xp: c.xp || 0, claim: c.claim || null } };
  }

  function applyFlags(st, flags) {
    const f = Object.assign({}, st && st.flags);
    (flags || []).forEach((k) => { f[k] = true; });
    return { flags: f };
  }

  // ทางเลือกตอนจบองก์ 1: "seal" | "use" | null (มีสองธง = ผนึก ตามลำดับใน ENTRIES)
  function ending(st) {
    const f = (st && st.flags) || {};
    return f.ending_seal ? "seal" : f.ending_use ? "use" : null;
  }

  // รายการเป้าหมายเรื่องราว (แสดงในเมนูเควส)
  function journal(st, ctx) {
    const f = (st && st.flags) || {}; const out = [], J = CT.journal, fill = (s, n) => s.replace("{n}", n);
    if (f.story_on) {
      out.push({ t: J.main.t, d: f.ending_seal ? J.main.sealed : f.ending_use ? J.main.used : (ctx.caveBest || 0) >= 2 ? J.main.report : J.main.go, done: !!(f.ending_seal || f.ending_use) });
      if (f.girl_quest || f.girl_gold || f.girl_done) out.push({ t: J.girl.t, d: f.girl_done ? J.girl.done : f.girl_gold ? J.girl.gold : fill(J.girl.collect, Math.min(ctx.crystalTotal || 0, 5)), done: !!(f.girl_done || f.girl_gold) });
    }
    if ((ctx.level || 1) >= 15 || f.x_frost || f.x_wastes || f.x_abyss || f.arc2_done) {
      const n = ["x_frost", "x_wastes", "x_abyss"].filter((k) => f[k]).length;
      out.push({ t: J.arc2.t, d: f.arc2_done ? J.arc2.done : fill(J.arc2.go, n), done: !!f.arc2_done });
    }
    if (f.f_invest) out.push({ t: J.farmer.t, d: f.f_paid ? J.farmer.paid : J.farmer.wait, done: !!f.f_paid });
    return out;
  }

  const api = { NODES, ENTRIES, check, entry, hasNews, view, choose, applyFlags, ending, journal };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgStory = api;
})(typeof window !== "undefined" ? window : globalThis);
