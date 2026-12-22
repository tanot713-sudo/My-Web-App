// rpg-story.js — เนื้อเรื่อง "เงาแห่งแก่นผลึก" + เครื่องมือบทสนทนาแบบกราฟ (pure, ไม่พึ่ง Phaser/DOM)
// state = { flags: {name:true} }, ctx = { level, gold, caveBest, crystalTotal, zoneBossKills }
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
    return true;
  }

  // ----- เนื้อเรื่อง: ปัญหาผลึกในภูเขาตะวันตก (ชาวบ้าน → นักสำรวจ → เด็กหญิง → จบด้วยการเลือก) -----
  // node: { who, text:[...], choices:[{t, to, if, set:[flags], gold, xp, potions, cost}] }  ไม่มี choices = จบบทสนทนา
  // โครงเงื่อนไข/ผลลัพธ์ของแต่ละโหนด — ข้อความ (who, text, t) อยู่ใน rpg-content.js หัวข้อ story
  const NODES = {
    v_intro: {"choices":[{"to":"v_tell","set":["story_on"]},{"to":"v_wait","if":{"lvl":1}},{"to":"v_no"}]},
    v_tell: {"choices":[{"to":null}]},
    v_wait: {"choices":[{"to":null}]},
    v_no: {"choices":[{"to":null}]},
    v_wait_cave: {"choices":[{"to":null}]},
    v_end_ask: {"choices":[{"to":"v_seal","set":["ending_seal"],"gold":300,"xp":400},{"to":"v_use","set":["ending_use"],"gold":150,"xp":900},{"to":null}]},
    v_seal: {"choices":[{"to":null}]},
    v_use: {"choices":[{"to":null}]},
    v_done: {"choices":[{"to":null}]},
    e_intro: {"choices":[{"to":"e_tip","set":["explorer_tip"]},{"to":"e_map","if":{"gold":100},"cost":100,"set":["explorer_map"]},{"to":null}]},
    e_tip: {"choices":[{"to":null}]},
    e_map: {"choices":[{"to":null,"xp":150}]},
    e_after: {"choices":[{"to":null}]},
    e_done: {"choices":[{"to":null,"set":["explorer_done"]}]},
    g_intro: {"choices":[{"to":"g_accept","set":["girl_quest"]},{"to":"g_gold","if":{"gold":50},"cost":50,"set":["girl_gold"]},{"to":null}]},
    g_accept: {"choices":[{"to":null}]},
    g_gold: {"choices":[{"to":null,"xp":40}]},
    g_wait: {"choices":[{"to":null}]},
    g_found: {"choices":[{"to":null,"set":["girl_done"],"gold":120,"xp":200}]},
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
  };

  // เลือกโหนดเริ่มต้นตาม NPC และสถานะ (ลำดับก่อนมีสิทธิ์ก่อน) — null = ไม่มีเรื่องราว ให้ใช้บทพูดทั่วไป
  const ENTRIES = {
    npc_villager: [
      { node: "v_done", if: { flag: ["ending_seal"] } },
      { node: "v_done", if: { flag: ["ending_use"] } },
      { node: "v_end_ask", if: { flag: ["story_on"], cave: 2 } },
      { node: "v_wait_cave", if: { flag: ["story_on"] } },
      { node: "v_intro", if: { lvl: 5 } },
    ],
    npc_explorer: [
      { node: "e_done", if: { flag: ["story_on"], cave: 2, noflag: ["explorer_done"] } },
      { node: "e_after", if: { flag: ["explorer_tip"], noflag: ["explorer_done"] } },
      { node: "e_after", if: { flag: ["explorer_map"], noflag: ["explorer_done"] } },
      { node: "e_intro", if: { flag: ["story_on"], noflag: ["explorer_tip", "explorer_map", "explorer_done"] } },
      { node: "x_done", if: { flag: ["arc2_done"] } },
      { node: "x_hub", if: { lvl: 15 } },
    ],
    npc_farmer: [
      { node: "f_done", if: { flag: ["f_paid"] } },
      { node: "f_return", if: { flag: ["f_invest"], lvl: 20, noflag: ["f_paid"] } },
      { node: "f_wait", if: { flag: ["f_invest"], noflag: ["f_paid"] } },
      { node: "f_intro", if: { lvl: 8 } },
    ],
    npc_girl: [
      { node: "g_done", if: { flag: ["girl_done"] } },
      { node: "g_done", if: { flag: ["girl_gold"] } },
      { node: "g_found", if: { flag: ["girl_quest"], crystal: 5, noflag: ["girl_done"] } },
      { node: "g_wait", if: { flag: ["girl_quest"], noflag: ["girl_done"] } },
      { node: "g_intro", if: { lvl: 3 } },
    ],
  };

  function entry(npc, st, ctx) {
    const list = ENTRIES[npc]; if (!list) return null;
    for (const e of list) if (check(e.if, st, ctx)) return e.node;
    return null;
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

  // เลือกตัวเลือก → คืน {next, effects:{set,gold,xp,cost}} ให้ host นำไปใช้ (ไม่แก้ state ตรงนี้ เพื่อให้เทสต์ง่าย)
  function choose(id, idx, st, ctx) {
    const n = NODES[id]; const c = n && n.choices && n.choices[idx];
    if (!c || !check(c.if, st, ctx)) return null;
    return { next: c.to || null, effects: { set: c.set || [], gold: (c.gold || 0) - (c.cost || 0), xp: c.xp || 0 } };
  }

  function applyFlags(st, flags) {
    const f = Object.assign({}, st && st.flags);
    (flags || []).forEach((k) => { f[k] = true; });
    return { flags: f };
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

  const api = { NODES, ENTRIES, check, entry, view, choose, applyFlags, journal };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgStory = api;
})(typeof window !== "undefined" ? window : globalThis);
