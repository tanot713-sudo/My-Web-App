/* rpg-migrate.js — แปลงเซฟเกม Himavanta ทีละรุ่น: v65 (ไม่มี v) → 2 → 3 · docs/rpg-design.md 6.3–6.4 · UMD ไม่แตะ DOM/storage
   กติกา: ฟังก์ชันล้วน — ห้ามใช้เวลาปัจจุบัน/การสุ่ม (แปลงซ้ำต้องได้ผลเดิม) · ตารางในไฟล์นี้คือค่าตอนที่รุ่นนั้นขึ้นเว็บ
   ห้ามอ้าง rpg-core.js (กติกาที่ปรับภายหลังต้องไม่เปลี่ยนผลการแปลง และหน้าไตเติลไม่ได้โหลดเกม)
   รหัสของต้นฉบับ v65 อยู่ในไฟล์นี้ที่เดียว (ข้อยกเว้นของรายการ grep ในหัวข้อ 5) */
(function (root) {
  "use strict";
  const VERSION = 3;
  const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const arr = (a) => (Array.isArray(a) ? a : []);
  const obj = (o) => (isObj(o) ? o : {});
  const int = (n, d) => (Number.isFinite(Number(n)) ? Math.max(0, Math.floor(Number(n))) : d || 0);
  const bump = (m, id, n) => { if (n > 0) m[id] = (m[id] || 0) + n; };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }

  /* ───────── v65 → 2 ───────── */
  const V65 = {
    mon: { slime: "naga", goblin: "kumbhan", zombie: "pret", spider: "hera", werebear: "kochasi" },
    // เงินตราเดิม → [หินที่ได้, ทองส่วนต่าง = ราคาร้านเดิม − ราคาหินใหม่ (ถ้าเป็นบวก)]
    cur: { transmute: [{ awaken: 1 }, 0], augment: [{ fill: 1 }, 0], regal: [{ fill: 1 }, 50], exalt: [{ fill: 3 }, 480], alchemy: [{ awaken: 1, fill: 2 }, 0],
      annul: [{ strip: 1 }, 300], chaos: [{ strip: 1, embed: 1 }, 0], divine: [{ embed: 2 }, 600] },
    school: { juggernaut: "wall", warbringer: "tusk", paladin: "wall", pyromancer: "agni", cryomancer: "hima", stormweaver: "agni", deadeye: "eye", venomshot: "venom",
      pathfinder: "eye", assassin: "reaper", shadowdancer: "dance", bloodhunter: "reaper" },
    skillYant: ["brutal", "swift", "effic", "bleed", "echo", "leech", "chain", "multi", "wide", "eagle"],
    elem: ["fire", "cold", "light", "might", "leech", "wind"],
    quest: { q2_goblin: "q2_kumbhan" },
    ATLAS_GOLD: 200, SCROLL_GOLD: 50, SCROLL_MAX: 20,
  };
  function isV65(doc) { return isObj(doc) && doc.v == null && !("char" in doc) && typeof doc.level === "number" && (isObj(doc.poe) || "questSlimeKills" in doc); }
  const renameKeys = (o, map) => { const out = {}; Object.keys(obj(o)).forEach((k) => bump(out, map[k] || k, int(o[k]))); return out; };
  function itemFrom65(it) {
    if (!isObj(it)) return null;
    if (it.cor || it.corrupted) it.locked = true;
    delete it.cor; delete it.corrupted; delete it.name; delete it.icon; // ชื่อสร้างใหม่ตอนโหลดเกม
    it.aff = arr(it.aff).filter(isObj);
    it.aff.concat(isObj(it.imp) ? [it.imp] : []).forEach((a) => { if (a.stat === "resChaos") { a.stat = "resVenom"; if (a.id) a.id = a.id === "s_chaos" ? "s_venomres" : "u:resVenom"; } });
    if (Array.isArray(it.sk)) it.sk = it.sk.map((r) => (r ? "ye_" + r : null));
    return it;
  }
  function from65(src) {
    const c = clone(src), q = obj(c.poe), story = isObj(c.story) ? c.story : { flags: {} };
    delete c.poe; delete c.story;
    let gold = int(c.gold);
    [["questSlimeKills", "questNagaKills"], ["questSlimeDone", "questNagaDone"], ["questGoblinKills", "questKumbhanKills"]].forEach(([a, b]) => { if (a in c) { c[b] = c[a]; delete c[a]; } });
    c.materials = renameKeys(c.materials, V65.mon); c.zoneBossKills = renameKeys(c.zoneBossKills, V65.mon);
    c.questClaimed = arr(c.questClaimed).map((id) => V65.quest[id] || id);

    const stones = {};
    Object.entries(obj(q.cur)).forEach(([k, n]) => { const r = V65.cur[k]; if (!r) return; Object.entries(r[0]).forEach(([s, m]) => bump(stones, s, m * int(n))); gold += r[1] * int(n); });
    const yantElems = {};
    Object.entries(obj(q.runes)).forEach(([id, n]) => { if (V65.elem.includes(id.split(":")[0])) bump(yantElems, "ye_" + id, int(n)); });
    const gems = obj(q.gems), bag = [];
    arr(gems.bag).filter(isObj).forEach((g) => {
      const kind = String(g.id).replace(/^s_/, ""), lv = Math.min(5, Math.max(1, int(g.lv, 1)));
      if (V65.skillYant.includes(kind)) bag.push({ id: "ys_" + kind, uid: g.uid, lv });
      else bump(yantElems, "ye_" + (["fire", "cold", "light"].includes(kind) ? kind : "might") + ":" + (lv >= 5 ? 2 : lv >= 3 ? 1 : 0), 1); // ชนิดที่ถูกตัด
    });
    const w = obj(q.ways); let scrolls = null;
    if (Array.isArray(w.bag)) {
      const all = w.bag.filter((x) => isObj(x) && x.tier && Array.isArray(x.mods)).sort((a, b) => b.tier - a.tier);
      all.splice(V65.SCROLL_MAX).forEach((x) => { gold += V65.SCROLL_GOLD * int(x.tier); });
      scrolls = { bag: all, uid: int(w.uid, 1) || 1, init: true, done: int(w.done), best: int(w.best) };
    }
    const atlas = obj(q.atlas);
    gold += V65.ATLAS_GOLD * (int(atlas.pts) + Object.values(obj(atlas.rank)).reduce((a, n) => a + int(n), 0));
    const eq = {}; Object.entries(obj(q.eq)).forEach(([k, it]) => { const i = itemFrom65(it); if (i) eq[k] = i; });
    const gear = { v: 1, inv: arr(q.inv).map(itemFrom65).filter(Boolean), eq, stones, yantElems,
      yantSkills: { bag, sock: obj(gems.sock), uid: int(gems.uid, 1) || 1, init: true },
      school: { pick: V65.school[obj(q.asc).pick] || null, nodes: [] }, paths: [] };
    if (isObj(q.flasks)) gear.flasks = q.flasks;
    if (scrolls) gear.scrolls = scrolls;
    c.gold = gold;
    return { v: 2, savedAt: int(src.savedAt || src.updatedAt), char: c, gear, story, stats: { scrollBest: int(w.best) } };
  }

  /* ───────── 2 → 3 (G5) ───────── */
  // ของร้านรุ่น 2: ฐานของรุ่น 3 + ค่าพื้นฐานตอน G5 · a = พลังโจมตีเดิม · hp = เลือดเดิม · up = ต่อขั้นตีบวกเดิม 2 / 6
  const SHOP = {
    wood_sword: { base: "sword", ilvl: 1, a: 0 }, iron_sword: { base: "sword", ilvl: 1, a: 4 }, steel_sword: { base: "sword", ilvl: 2, a: 9 },
    fang_blade: { base: "sword", ilvl: 4, a: 11, imp: ["critChance", 5] }, bone_axe: { base: "axe", ilvl: 4, a: 14, imp: ["stunBuild", 25] },
    legend_blade: { base: "sword", ilvl: 9, a: 18, imp: ["pctDmg", 10] }, soul_blade: { base: "sword", ilvl: 13, a: 22, imp: ["lifeOnKill", 6] },
    crystal_blade: { base: "sword", ilvl: 16, a: 26, imp: ["pctDmg", 12] },
    cloth: { ilvl: 1, hp: 0, ar: 32 }, leather: { ilvl: 1, hp: 20, ar: 32 }, chain: { ilvl: 4, hp: 50, ar: 44 }, web_armor: { ilvl: 6, hp: 75, ar: 51 }, plate: { ilvl: 9, hp: 100, ar: 63 },
    bear_armor: { ilvl: 10, hp: 120, ar: 67 }, soul_plate: { ilvl: 13, hp: 160, ar: 78 }, crystal_plate: { ilvl: 16, hp: 190, ar: 90 },
  };
  const upMul = (u) => 1 + 0.08 * u;
  function shopItem(id, upg) {
    const d = SHOP[id], u = Math.min(5, int(upg)), weapon = d.a != null;
    const it = { id: "shop_" + id, gid: id, base: weapon ? d.base : "body_ar", slot: weapon ? "weapon" : "body", ilvl: d.ilvl, rarity: "normal", aff: [], imp: null, def: {}, atk: 0, upg: u, yant: null };
    if (weapon) {
      const want = d.a + 2 * u; it.atk = Math.round(want / upMul(u) * 100) / 100; // ทศนิยม 2 ตำแหน่ง: ค่าหลังตีบวกปัดแล้วเท่าของเดิมพอดีทุกชิ้น-ทุกขั้น
      if (d.imp) it.imp = { stat: d.imp[0], v: d.imp[1] };
    } else { it.def.armour = d.ar; it.imp = { stat: "life", v: d.hp + 6 * u }; }
    return it;
  }
  const YANT_SLOTS = ["weapon", "body", "helm", "gloves", "boots"];
  // ระดับยันต์วิชาเดิม 1–5 → จำนวนตามระดับใหม่ [เล็ก, กลาง, ใหญ่]
  const YS_LV = [null, [1, 0, 0], [2, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]];
  const topTier = (lv) => (lv >= 5 ? 2 : lv >= 3 ? 1 : 0);
  const clampLv = (v) => { v = Math.floor(Number(v)); return v >= 1 && v <= 5 ? v : 1; };
  const SLOT_CAP = { weapon: 3, body: 3, helm: 2, gloves: 2, boots: 2 };

  function to3(doc) {
    const c = doc.char, g = obj(doc.gear), had = isObj(doc.gear);
    const yants = {}; let refund = 0;
    const fixItem = (it) => {
      if (!isObj(it)) return null;
      if (!Array.isArray(it.aff)) it.aff = [];
      if (!isObj(it.def)) it.def = {};
      const cap = it.rarity === "unique" ? 0 : SLOT_CAP[it.slot] || 0, n = Math.min(cap, int(it.sc)), sk = arr(it.sk).slice(0, n).filter((x) => typeof x === "string" && /^ye_[a-z]+:[0-2]$/.test(x));
      refund += 5 * n + 8 * sk.length;
      it.upg = int(it.upg); it.yant = sk.shift() || null; sk.forEach((id) => bump(yants, id, 1));
      delete it.sc; delete it.sk;
      return it;
    };
    const inv = arr(g.inv).map(fixItem).filter(Boolean), eq = {};
    Object.entries(obj(g.eq)).forEach(([k, it]) => { const i = fixItem(it); if (i) eq[k] = i; });

    // อุปกรณ์ร้าน → ไอเทมฐาน
    const upg = obj(c.upg), owned = new Set([...arr(c.ownedWeapons), ...arr(c.ownedArmors), c.weaponId, c.armorId]);
    Object.keys(SHOP).forEach((id) => {
      const starter = id === "wood_sword" || id === "cloth";
      if (starter ? !int(upg[id]) : !owned.has(id)) return;
      const it = shopItem(id, upg[id]), worn = id === (it.slot === "weapon" ? c.weaponId || "wood_sword" : c.armorId || "cloth");
      if (worn && !eq[it.slot]) eq[it.slot] = it; else inv.push(it);
    });
    c.upgBest = Math.max(int(c.upgBest), 0, ...Object.values(upg).map((n) => int(n)));
    ["weaponId", "armorId", "ownedWeapons", "ownedArmors", "upg"].forEach((k) => delete c[k]);
    c.gold = int(c.gold) + refund;

    // ยันต์
    Object.entries(obj(g.yantElems)).forEach(([id, n]) => bump(yants, id, int(n)));
    const ys = obj(g.yantSkills), bag = arr(ys.bag).filter((x) => isObj(x) && typeof x.id === "string");
    if (had && !ys.init) ["ys_brutal", "ys_effic", "ys_swift"].forEach((id) => bag.push({ id, uid: "s" + id })); // ชุดเริ่มต้นที่รุ่น 2 แจกตอนเปิดเกม
    bag.forEach((x) => YS_LV[clampLv(x.lv)].forEach((n, t) => bump(yants, x.id + ":" + t, n)));
    const best = {}; // ชนิดที่เคยเสียบในสกิล → ระดับสูงสุดที่เสียบ
    Object.values(obj(ys.sock)).forEach((l) => arr(l).forEach((uid) => { const x = uid != null && bag.find((b) => b.uid === uid); if (x) best[x.id] = Math.max(best[x.id] || 0, topTier(clampLv(x.lv))); }));
    const free = YANT_SLOTS.filter((s) => eq[s] && !eq[s].yant);
    Object.keys(best).forEach((id) => { const key = id + ":" + best[id]; if (!free.length || !yants[key]) return; eq[free.shift()].yant = key; if (!--yants[key]) delete yants[key]; });

    // ม้วนแผนที่ + สำนัก + เส้นทางวิชา
    const w = obj(g.scrolls), sc = { bag: arr(w.bag).filter((x) => isObj(x) && x.tier && Array.isArray(x.mods)), uid: int(w.uid, 1) || 1, init: true, done: int(w.done), best: int(w.best) };
    if (had && !w.init) for (let i = 0; i < 2; i++) sc.bag.push({ tier: 1, mods: [{ id: i ? "pack" : "hp", v: i ? 18 : 26 }], uid: sc.uid++ }); // ม้วนเริ่มต้นที่รุ่น 2 แจกตอนเปิดหน้าต่าง
    sc.bag.forEach((x) => { if (x.seed == null) x.seed = hash(JSON.stringify([x.uid, x.tier, x.mods])); });
    const s = obj(g.school);
    const school = { pick: s.pick || null, nodes: arr(s.nodes), open: !!s.pick || int(c.level) >= 20, trial: null };

    if (had) {
      const keep = Object.assign({}, g); ["yantElems", "yantSkills"].forEach((k) => delete keep[k]);
      doc.gear = Object.assign(keep, { v: 3, inv, eq, stones: obj(g.stones), yants, shards: obj(g.shards), paths: { a: 0, b: 0, c: 0 }, school, scrolls: sc });
    } else if (inv.length || Object.keys(eq).length) doc.gear = { v: 3, inv, eq, stones: {}, yants, shards: {}, paths: { a: 0, b: 0, c: 0 }, school, scrolls: sc };
    doc.v = 3;
    return doc;
  }

  // คืนเอกสารรุ่นปัจจุบัน (ไม่แตะของเดิม) · โยน Error ถ้าแปลงไม่สำเร็จ — ผู้เรียกห้ามเขียนทับของเดิม
  function migrate(doc) {
    let d = isV65(doc) ? from65(doc) : clone(doc);
    if (d.v === 2) d = to3(d);
    if (d.v !== VERSION) throw new Error("version " + d.v);
    return d;
  }
  const api = { VERSION, migrate, isV65, SHOP, shopItem };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgMigrate = api;
})(typeof window !== "undefined" ? window : globalThis);
