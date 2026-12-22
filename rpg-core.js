/* rpg-core.js — ตรรกะล้วน ๆ (ไม่แตะ Phaser/DOM) สำหรับระบบแนว  2
   ไอเทมสุ่มแอฟฟิกซ์ · หินหลอมคราฟต์ · ค่าสถานะ/ต้านทาน · แฟลสก์ · มอนสเตอร์ magic/rare · สตั๊น
   ใช้ได้ทั้งในเบราว์เซอร์ (window.RpgCore) และ node (require) เพื่อเทสต์ */
(function (root) {
  "use strict";
  const RC = typeof require === "function" ? require("./rpg-content.js") : root.RpgContent;
  const RT = (typeof require === "function" ? require("./rpg-text.js") : root.RpgText).T;
  const CT = RC.flat(RC.lang());

  // ---------- ค่าคงที่ ----------
  const RARITY = {
    normal: { name: CT.rarity.normal, color: "#c8c8c8", maxAff: 0, mult: 1 },
    magic:  { name: CT.rarity.magic,     color: "#8888ff", maxAff: 2, mult: 3 },
    rare:   { name: CT.rarity.rare,   color: "#ffe066", maxAff: 6, mult: 10 },
    unique: { name: CT.rarity.unique,   color: "#e07b39", maxAff: 6, mult: 40 },
  };
  const SLOTS = {
    weapon: { name: CT.slot.weapon, icon: "⚔️" }, helm: { name: CT.slot.helm, icon: "⛑️" }, body: { name: CT.slot.body, icon: "🥋" },
    gloves: { name: CT.slot.gloves, icon: "🧤" }, boots: { name: CT.slot.boots, icon: "👢" }, amulet: { name: CT.slot.amulet, icon: "📿" },
    ring1: { name: CT.slot.ring1, icon: "💍" }, ring2: { name: CT.slot.ring2, icon: "💍" }, belt: { name: CT.slot.belt, icon: "🎗️" },
  };
  const SLOT_ORDER = ["helm", "amulet", "weapon", "body", "belt", "ring1", "ring2", "gloves", "boots"];
  const RES_CAP = 75;
  const TIER_ILVL = [1, 8, 16, 26, 38];      // T5..T1 เริ่มดรอปที่ ilvl นี้
  const TIER_MULT = [1, 1.7, 2.6, 3.7, 5];   // คูณช่วงค่าของแอฟฟิกซ์
  const BAG_SIZE = 40;

  // ชื่อสถานะ (ใช้แสดงผล)
  const STAT_TEXT = CT.stat;

  // ---------- เบสไอเทม ----------
  // atk/ar/ev/es = ค่าพื้นฐานที่ ilvl 1 ; implicit = [สถานะ, ต่ำ, สูง]
  const BASES = [
    { id: "sword", slot: "weapon", name: CT.base.sword, icon: "🗡️", atk: 8 },
    { id: "axe", slot: "weapon", name: CT.base.axe, icon: "🪓", atk: 10, implicit: ["stunBuild", 15, 25] },
    { id: "staff", slot: "weapon", name: CT.base.staff, icon: "🪄", atk: 7, implicit: ["pctDmg", 8, 14] },
    { id: "bow", slot: "weapon", name: CT.base.bow, icon: "🏹", atk: 8, implicit: ["critChance", 4, 8] },
    { id: "dagger", slot: "weapon", name: CT.base.dagger, icon: "🔪", atk: 6, implicit: ["atkSpeed", 6, 10] },
    { id: "helm_ar", slot: "helm", name: CT.base.helm_ar, icon: "⛑️", ar: 14 },
    { id: "helm_ev", slot: "helm", name: CT.base.helm_ev, icon: "🎩", ev: 14 },
    { id: "helm_es", slot: "helm", name: CT.base.helm_es, icon: "👒", es: 9 },
    { id: "body_ar", slot: "body", name: CT.base.body_ar, icon: "🛡️", ar: 32 },
    { id: "body_ev", slot: "body", name: CT.base.body_ev, icon: "🥋", ev: 32 },
    { id: "body_es", slot: "body", name: CT.base.body_es, icon: "👘", es: 20 },
    { id: "gloves_ar", slot: "gloves", name: CT.base.gloves_ar, icon: "🧤", ar: 10 },
    { id: "gloves_ev", slot: "gloves", name: CT.base.gloves_ev, icon: "🧤", ev: 10 },
    { id: "boots_ev", slot: "boots", name: CT.base.boots_ev, icon: "👢", ev: 10, implicit: ["moveSpeed", 8, 12] },
    { id: "boots_ar", slot: "boots", name: CT.base.boots_ar, icon: "🥾", ar: 10, implicit: ["moveSpeed", 6, 10] },
    { id: "amulet_jade", slot: "amulet", name: CT.base.amulet_jade, icon: "📿", implicit: ["evasion", 12, 20] },
    { id: "amulet_lapis", slot: "amulet", name: CT.base.amulet_lapis, icon: "📿", implicit: ["mana", 12, 20] },
    { id: "amulet_amber", slot: "amulet", name: CT.base.amulet_amber, icon: "📿", implicit: ["pctDmg", 6, 10] },
    { id: "ring_ruby", slot: "ring", name: CT.base.ring_ruby, icon: "💍", implicit: ["resFire", 8, 14] },
    { id: "ring_sapphire", slot: "ring", name: CT.base.ring_sapphire, icon: "💍", implicit: ["resCold", 8, 14] },
    { id: "ring_topaz", slot: "ring", name: CT.base.ring_topaz, icon: "💍", implicit: ["resLightning", 8, 14] },
    { id: "belt_leather", slot: "belt", name: CT.base.belt_leather, icon: "🎗️", implicit: ["life", 12, 20] },
    { id: "belt_chain", slot: "belt", name: CT.base.belt_chain, icon: "🎗️", implicit: ["armour", 12, 22] },
  ];
  const BASE_BY_ID = Object.fromEntries(BASES.map((b) => [b.id, b]));

  // ---------- แอฟฟิกซ์ ----------
  // slots: รายชื่อสล็อตที่ติดได้ ; range = ช่วงค่าที่ T5 (คูณ TIER_MULT ตามเทียร์) ; w = น้ำหนักสุ่ม
  const ALL = ["weapon", "helm", "body", "gloves", "boots", "amulet", "ring", "belt"];
  const AFFIXES = [
    // prefix
    { id: "a_atk", type: "prefix", stat: "atk", slots: ["weapon"], range: [3, 5], w: 100, name: CT.affix.a_atk },
    { id: "a_pct", type: "prefix", stat: "pctDmg", slots: ["weapon", "amulet", "ring"], range: [6, 10], w: 80, name: CT.affix.a_pct },
    { id: "a_life", type: "prefix", stat: "life", slots: ["helm", "body", "gloves", "boots", "belt", "ring", "amulet"], range: [8, 14], w: 100, name: CT.affix.a_life },
    { id: "a_ar", type: "prefix", stat: "armour", slots: ["helm", "body", "gloves", "boots", "belt"], range: [8, 14], w: 80, name: CT.affix.a_ar },
    { id: "a_ev", type: "prefix", stat: "evasion", slots: ["helm", "body", "gloves", "boots", "amulet"], range: [8, 14], w: 80, name: CT.affix.a_ev },
    { id: "a_es", type: "prefix", stat: "es", slots: ["helm", "body", "gloves", "boots", "amulet", "belt"], range: [5, 9], w: 70, name: CT.affix.a_es },
    { id: "a_mana", type: "prefix", stat: "mana", slots: ["weapon", "helm", "amulet", "ring", "belt"], range: [8, 14], w: 60, name: CT.affix.a_mana },
    { id: "a_addfire", type: "prefix", stat: "addFire", slots: ["weapon", "gloves", "ring", "amulet"], range: [2, 4], w: 55, name: CT.affix.a_addfire },
    { id: "a_addcold", type: "prefix", stat: "addCold", slots: ["weapon", "gloves", "ring", "amulet"], range: [2, 4], w: 55, name: CT.affix.a_addcold },
    { id: "a_addlight", type: "prefix", stat: "addLight", slots: ["weapon", "gloves", "ring", "amulet"], range: [1, 5], w: 55, name: CT.affix.a_addlight },
    { id: "a_critm", type: "prefix", stat: "critMulti", slots: ["weapon", "amulet"], range: [8, 14], w: 40, name: CT.affix.a_critm },
    // suffix
    { id: "s_fire", type: "suffix", stat: "resFire", slots: ALL, range: [6, 10], w: 100, name: CT.affix.s_fire },
    { id: "s_cold", type: "suffix", stat: "resCold", slots: ALL, range: [6, 10], w: 100, name: CT.affix.s_cold },
    { id: "s_light", type: "suffix", stat: "resLightning", slots: ALL, range: [6, 10], w: 100, name: CT.affix.s_light },
    { id: "s_venomres", type: "suffix", stat: "resVenom", slots: ALL, range: [4, 7], w: 40, name: CT.affix.s_venomres },
    { id: "s_allres", type: "suffix", stat: "allRes", slots: ["amulet", "ring", "belt"], range: [3, 5], w: 25, name: CT.affix.s_allres },
    { id: "s_aspd", type: "suffix", stat: "atkSpeed", slots: ["weapon", "gloves", "ring"], range: [3, 5], w: 70, name: CT.affix.s_aspd },
    { id: "s_crit", type: "suffix", stat: "critChance", slots: ["weapon", "helm", "amulet", "ring"], range: [2, 4], w: 60, name: CT.affix.s_crit },
    { id: "s_move", type: "suffix", stat: "moveSpeed", slots: ["boots"], range: [4, 6], w: 100, name: CT.affix.s_move },
    { id: "s_regen", type: "suffix", stat: "lifeRegen", slots: ["body", "belt", "ring", "amulet", "helm"], range: [1, 2], w: 50, name: CT.affix.s_regen },
    { id: "s_mregen", type: "suffix", stat: "manaRegen", slots: ["helm", "amulet", "ring", "gloves"], range: [6, 10], w: 50, name: CT.affix.s_mregen },
    { id: "s_lok", type: "suffix", stat: "lifeOnKill", slots: ["weapon", "gloves", "ring"], range: [2, 4], w: 50, name: CT.affix.s_lok },
    { id: "s_rar", type: "suffix", stat: "rarity", slots: ["helm", "ring", "amulet", "gloves", "boots"], range: [5, 9], w: 40, name: CT.affix.s_rar },
    { id: "s_flask", type: "suffix", stat: "flaskCharge", slots: ["belt", "gloves", "boots"], range: [8, 12], w: 40, name: CT.affix.s_flask },
    { id: "s_ailch", type: "suffix", stat: "ailChance", slots: ["weapon", "gloves", "ring", "amulet"], range: [6, 10], w: 45, name: CT.affix.s_ailch },
    { id: "s_stun", type: "suffix", stat: "stunBuild", slots: ["weapon", "gloves"], range: [8, 14], w: 40, name: CT.affix.s_stun },
  ];
  const AFFIX_BY_ID = Object.fromEntries(AFFIXES.map((a) => [a.id, a]));

  // ---------- ของวิเศษ (ทำมือ) ----------
  const UNIQUES = [
    { id: "u_inferno", base: "sword", name: CT.unique.u_inferno, minIlvl: 12, mods: [["atk", 18, 24], ["pctDmg", 25, 35], ["addFire", 8, 12], ["resFire", 20, 30], ["resCold", -20, -20]] },
    { id: "u_frost", base: "helm_es", name: CT.unique.u_frost, minIlvl: 12, mods: [["es", 40, 55], ["resCold", 30, 40], ["mana", 25, 35], ["resFire", -15, -15]] },
    { id: "u_bulwark", base: "body_ar", name: CT.unique.u_bulwark, minIlvl: 16, mods: [["armour", 90, 120], ["life", 50, 70], ["allRes", 8, 12], ["moveSpeed", -8, -8]] },
    { id: "u_gale", base: "boots_ev", name: CT.unique.u_gale, minIlvl: 14, mods: [["moveSpeed", 20, 28], ["evasion", 60, 80], ["resLightning", 25, 35]] },
    { id: "u_ring", base: "ring_ruby", name: CT.unique.u_ring, minIlvl: 10, mods: [["pctDmg", 15, 22], ["critChance", 6, 9], ["lifeOnKill", 4, 6]] },
    { id: "u_belt", base: "belt_leather", name: CT.unique.u_belt, minIlvl: 8, mods: [["life", 45, 60], ["lifeRegen", 3, 5], ["flaskCharge", 15, 25]] },
  ];

  // ---------- หินหลอม (เคอร์เรนซี) ----------
  // G1: ผลของหินยังเป็นกติกาสุ่มล้วนแบบเดิม — กติกา "เลือก 1 ใน 3" + เศษ ทำใน G5 ตาม docs/rpg-design.md 3.2
  const STONES = {
    awaken: { name: CT.stone.awaken.name, icon: "🔹", desc: CT.stone.awaken.desc, w: 100 },
    fill: { name: CT.stone.fill.name, icon: "🔸", desc: CT.stone.fill.desc, w: 55 },
    strip: { name: CT.stone.strip.name, icon: "❌", desc: CT.stone.strip.desc, w: 12 },
    embed: { name: CT.stone.embed.name, icon: "💠", desc: CT.stone.embed.desc, w: 8 },
  };
  const STONE_ORDER = Object.keys(STONES);
  // ราคาหินในร้าน (ทอง): ทองเป็นทางลัดซื้อของคราฟต์ แต่แพงกว่าการดรอปมาก ให้ทองมีที่ใช้ตลอดเกม
  const STONE_PRICE = { awaken: 15, fill: 40, strip: 400, embed: 600 };
  function stonePrice(o, bought) { return Math.round((STONE_PRICE[o] || 999) * (1 + 0.03 * Math.min(40, bought || 0))); } // ซื้อซ้ำแพงขึ้นทีละ 3% (รีเซ็ตเมื่อรีเฟรชหน้า)

  // ---------- ตัวสุ่ม (ฉีด rng เพื่อเทสต์ได้) ----------
  let rng = Math.random;
  function setRng(fn) { rng = fn || Math.random; }
  function ri(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pickW(list, wf) {
    let t = 0; list.forEach((x) => (t += wf(x)));
    if (t <= 0) return null;
    let r = rng() * t;
    for (const x of list) { if ((r -= wf(x)) < 0) return x; }
    return list[list.length - 1];
  }
  let uidN = 0;
  function newId() { return "i" + Date.now().toString(36) + (uidN++).toString(36) + Math.floor(rng() * 1296).toString(36); }

  // ---------- สร้างไอเทม ----------
  function baseSlotKey(slot) { return slot === "ring1" || slot === "ring2" ? "ring" : slot; }
  function tierFor(ilvl) { let t = 0; TIER_ILVL.forEach((v, i) => { if (ilvl >= v) t = i; }); return t; } // ดัชนี 0..4 (4 = T1)
  function tierLabel(idx) { return "T" + (5 - idx); }
  function rollValue(aff, idx) {
    const lo = Math.max(1, Math.round(aff.range[0] * TIER_MULT[idx])), hi = Math.max(lo, Math.round(aff.range[1] * TIER_MULT[idx]));
    return ri(lo, hi);
  }
  function baseValue(base, key, ilvl) {
    if (key === "atk") return Math.round(base.atk * (1 + 0.15 * (ilvl - 1)));
    return Math.round(base[key] * (1 + 0.12 * (ilvl - 1)));
  }
  function makeItem(baseId, ilvl, rarity) {
    const base = BASE_BY_ID[baseId];
    const it = { id: newId(), base: baseId, slot: base.slot, name: base.name, icon: base.icon, ilvl, rarity: "normal", aff: [], imp: null, def: {}, atk: 0 };
    ["atk"].forEach((k) => { if (base[k]) it.atk = baseValue(base, k, ilvl); });
    if (base.ar) it.def.armour = baseValue(base, "ar", ilvl);
    if (base.ev) it.def.evasion = baseValue(base, "ev", ilvl);
    if (base.es) it.def.es = baseValue(base, "es", ilvl);
    if (base.implicit) { const [stat, lo, hi] = base.implicit; it.imp = { stat, v: ri(lo, hi) }; }
    if (rarity && rarity !== "normal") setRarity(it, rarity);
    refreshName(it);
    return it;
  }
  function affCount(it, type) { return it.aff.filter((a) => AFFIX_BY_ID[a.id].type === type).length; }
  function candidateAffixes(it, forceType) {
    const key = baseSlotKey(it.slot), used = new Set(it.aff.map((a) => a.id)), usedStat = new Set(it.aff.map((a) => a.stat));
    const pre = affCount(it, "prefix"), suf = affCount(it, "suffix");
    return AFFIXES.filter((a) => a.slots.includes(key) && !used.has(a.id) && !usedStat.has(a.stat)
      && (!forceType || a.type === forceType)
      && (a.type === "prefix" ? pre < 3 : suf < 3));
  }
  function addAffix(it) {
    const max = RARITY[it.rarity].maxAff;
    if (it.aff.length >= max) return false;
    const a = pickW(candidateAffixes(it), (x) => x.w);
    if (!a) return false;
    const idx = Math.min(tierFor(it.ilvl), 4);
    // เทียร์สุ่มถ่วงน้ำหนักเอียงไปทางต่ำ (T1 หายากกว่า)
    const pool = []; for (let i = 0; i <= idx; i++) pool.push(i);
    const t = pickW(pool, (i) => Math.pow(0.6, idx - i));
    it.aff.push({ id: a.id, stat: a.stat, tier: t, v: rollValue(a, t) });
    return true;
  }
  function setRarity(it, rarity) { it.rarity = rarity; }
  function refreshName(it) {
    const base = BASE_BY_ID[it.base];
    if (it.rarity === "unique") return;
    const pre = it.aff.find((a) => AFFIX_BY_ID[a.id].type === "prefix"), suf = it.aff.find((a) => AFFIX_BY_ID[a.id].type === "suffix");
    if (it.rarity === "magic") it.name = `${pre ? AFFIX_BY_ID[pre.id].name + " " : ""}${base.name}${suf ? " " + AFFIX_BY_ID[suf.id].name : ""}`;
    else if (it.rarity === "rare") it.name = `${RARE_A[hash(it.id) % RARE_A.length]}${RARE_B[(hash(it.id) >>> 3) % RARE_B.length]} ${base.name}`;
    else it.name = base.name;
  }
  const RARE_A = ["เงา", "โลหิต", "พายุ", "ซาก", "ทมิฬ", "อัคคี", "เหมันต์", "วิญญาณ", "เถ้า", "จันทรา"];
  const RARE_B = ["กาล", "คำราม", "ทัณฑ์", "ปราณ", "เขี้ยว", "ฟ้าผ่า", "กระซิบ", "พิโรธ", "นิรันดร์", "อาฆาต"];
  function hash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  function rollAffixes(it, n) { for (let i = 0; i < n; i++) addAffix(it); refreshName(it); return it; }
  function makeUnique(def, ilvl) {
    const base = BASE_BY_ID[def.base];
    const it = makeItem(def.base, Math.max(ilvl, def.minIlvl), "normal");
    it.rarity = "unique"; it.name = def.name; it.uniqueId = def.id;
    it.aff = def.mods.map(([stat, lo, hi]) => ({ id: "u:" + stat, stat, tier: 4, v: ri(lo, hi), unique: true }));
    if (base.slot === "weapon") { const i = it.aff.findIndex((a) => a.stat === "atk"); if (i >= 0) { it.atk += it.aff[i].v; it.aff.splice(i, 1); } }
    return it;
  }
  // สุ่มดรอปจากมอนสเตอร์ ; mrar = 'normal'|'magic'|'rare'|boss → ปรับโอกาส
  function rollDrop(ilvl, o) {
    o = o || {};
    const rarBonus = 1 + (o.rarity || 0) / 100;
    const mk = { normal: 0, magic: 1, rare: 2, boss: 3 }[o.mon || "normal"];
    // โอกาสที่ "มีไอเทมดรอป"
    const chance = [0.10, 0.45, 0.9, 1][mk] * Math.min(2, rarBonus);
    const out = [];
    if (rng() < chance) {
      const wUniq = [0.002, 0.01, 0.03, 0.12][mk] * rarBonus;
      const wRare = [0.06, 0.25, 0.55, 0.7][mk] * rarBonus;
      const wMagic = [0.30, 0.45, 0.30, 0.2][mk];
      const r = rng();
      const cand = BASES.filter((b) => true);
      if (r < wUniq && UNIQUES.some((u) => u.minIlvl <= ilvl + 2)) {
        const u = pickW(UNIQUES.filter((x) => x.minIlvl <= ilvl + 2), () => 1);
        out.push(makeUnique(u, ilvl));
      } else {
        const b = pickW(cand, (x) => (x.slot === "weapon" ? 1.2 : 1));
        const it = makeItem(b.id, ilvl, "normal");
        const r2 = rng();
        if (r2 < wRare) { it.rarity = "rare"; rollAffixes(it, ri(3, ilvl >= 16 ? 5 : 4)); }
        else if (r2 < wRare + wMagic) { it.rarity = "magic"; rollAffixes(it, ri(1, 2)); }
        rollYantSlots(it);
        out.push(it);
      }
    }
    // เคอร์เรนซี
    const cCh = [0.12, 0.35, 0.8, 2.5][mk] * Math.min(2, rarBonus);
    let n = Math.floor(cCh) + (rng() < cCh - Math.floor(cCh) ? 1 : 0);
    const cur = {};
    for (let i = 0; i < n; i++) { const k = pickW(STONE_ORDER, (x) => STONES[x].w); cur[k] = (cur[k] || 0) + 1; }
    return { items: out, stones: cur, yantElems: rollYantElemDrop(o.mon || "normal", ilvl, rarBonus) };
  }

  // ---------- คราฟต์ ----------
  // คืน {ok, msg}; แก้ไอเทมตรง ๆ
  function applyStone(stone, it) {
    if (!it) return { ok: false, msg: RT("c.noItem") };
    if (it.locked) return { ok: false, msg: RT("c.locked") };
    if (it.rarity === "unique") return { ok: false, msg: RT("c.notRelic") };
    const R = it.rarity;
    const fail = (m) => ({ ok: false, msg: m });
    switch (stone) {
      case "awaken": if (R !== "normal") return fail(RT("c.needNormal")); it.rarity = "magic"; addAffix(it); break;
      case "fill":
        if (R === "normal") return fail(RT("c.needMagicRare"));
        if (R === "magic" && it.aff.length >= 2) { it.rarity = "rare"; }
        else if (R === "rare" && it.aff.length >= 6) return fail(RT("c.affixFull"));
        if (!addAffix(it)) return fail(RT("c.noAffixAdd"));
        break;
      case "strip": if (R === "normal" || !it.aff.length) return fail(RT("c.noAffixRemove"));
        it.aff.splice(Math.floor(rng() * it.aff.length), 1); break;
      case "embed": if (!it.aff.length) return fail(RT("c.noAffix"));
        it.aff.forEach((a) => { const d = AFFIX_BY_ID[a.id]; a.v = rollValue(d, a.tier); });
        if (it.imp) { const b = BASE_BY_ID[it.base]; it.imp.v = ri(b.implicit[1], b.implicit[2]); } break;
      default: return fail(RT("c.unknownStone"));
    }
    refreshName(it);
    return { ok: true, msg: STONES[stone].name + RT("c.success") };
  }


  // ---------- รวมค่าสถานะจากของที่สวมอยู่ ----------
  function addStat(t, stat, v) {
    if (stat === "allRes") { t.resFire += v; t.resCold += v; t.resLightning += v; return; }
    t[stat] = (t[stat] || 0) + v;
  }
  function emptyStats() {
    return { life: 0, mana: 0, es: 0, armour: 0, evasion: 0, atk: 0, pctDmg: 0, atkSpeed: 0, critChance: 0, critMulti: 0,
      resFire: 0, resCold: 0, resLightning: 0, resVenom: 0, moveSpeed: 0, lifeRegen: 0, manaRegen: 0, lifeOnKill: 0, rarity: 0, flaskCharge: 0, stunBuild: 0, addFire: 0, addCold: 0, addLight: 0, ailChance: 0, lifePct: 0, armourPct: 0, evasionPct: 0, esPct: 0, dmgTaken: 0 };
  }
  function itemMods(it) {
    const mods = [];
    if (it.imp) mods.push([it.imp.stat, it.imp.v]);
    it.aff.forEach((a) => mods.push([a.stat, a.v]));
    yantSlotMods(it).forEach((m) => mods.push(m));
    return mods;
  }
  function sumStats(equipped) {
    const t = emptyStats();
    Object.values(equipped || {}).forEach((it) => {
      if (!it) return;
      t.atk += it.atk || 0;
      Object.entries(it.def || {}).forEach(([k, v]) => (t[k] += v));
      itemMods(it).forEach(([s, v]) => addStat(t, s, v));
    });
    return t;
  }
  // ค่าต้านทานที่ใช้จริง (ติดเพดาน 75%, ต่ำสุด -100)
  function effRes(stats, type) {
    const v = stats["res" + type[0].toUpperCase() + type.slice(1)] || 0;
    return Math.max(-100, Math.min(RES_CAP, v));
  }

  // ---------- สูตรรับดาเมจ ----------
  // armour ลดดาเมจกายภาพ: ar/(ar + 10*dmg) สูงสุด 85%, resist ลดดาเมจธาตุ, evasion เป็นโอกาสหลบ
  function physReduction(armour, dmg) { return Math.min(0.85, armour / (armour + 10 * Math.max(1, dmg))); }
  function evadeChance(evasion, monLevel) { return Math.min(0.6, evasion / (evasion + 60 + 25 * monLevel)); }
  // dmgType: 'phys'|'fire'|'cold'|'lightning'|'venom'
  function mitigate(dmg, dmgType, stats) {
    if (dmgType === "phys") return Math.max(1, Math.round(dmg * (1 - physReduction(stats.armour, dmg))));
    return Math.max(1, Math.round(dmg * (1 - effRes(stats, dmgType) / 100)));
  }
  // ES รับดาเมจก่อนเลือด → คืน {es, life} ที่เหลือ
  function takeHit(es, life, dmg) {
    const a = Math.min(es, dmg);
    return { es: es - a, life: life - (dmg - a), absorbed: a };
  }
  const ES_DELAY_MS = 3000;
  function esRecharge(es, esMax, dtMs) { return Math.min(esMax, es + esMax * 0.25 * (dtMs / 1000)); } // ฟื้น 25%/วิ หลังหน่วง

  // ---------- แฟลสก์ ----------
  const FLASK_DEFS = {
    life: { name: CT.flask.life, icon: "🧪", color: "#e11d48", max: 40, cost: 10, heal: 0.4, instant: false },
    mana: { name: CT.flask.mana, icon: "💙", color: "#2563eb", max: 40, cost: 10, heal: 0.45 },
  };
  function newFlasks() { return { life: { ch: FLASK_DEFS.life.max }, mana: { ch: FLASK_DEFS.mana.max } }; }
  function flaskGain(f, kind, amount, bonusPct) {
    const d = FLASK_DEFS[kind]; f[kind].ch = Math.min(d.max, f[kind].ch + amount * (1 + (bonusPct || 0) / 100));
  }
  function flaskUse(f, kind) { const d = FLASK_DEFS[kind]; if (f[kind].ch < d.cost) return false; f[kind].ch -= d.cost; return true; }

  // ---------- มอนสเตอร์ magic/rare ----------
  const MON_MODS = [
    { id: "swift", name: CT.monMod.swift, hp: 1, spd: 1.35, dmg: 1 },
    { id: "tough", name: CT.monMod.tough, hp: 1.7, spd: 1, dmg: 1 },
    { id: "brutal", name: CT.monMod.brutal, hp: 1, spd: 1, dmg: 1.45 },
    { id: "fiery", name: CT.monMod.fiery, hp: 1, spd: 1, dmg: 1.15, dtype: "fire" },
    { id: "frosty", name: CT.monMod.frosty, hp: 1, spd: 1, dmg: 1.15, dtype: "cold" },
    { id: "storm", name: CT.monMod.storm, hp: 1, spd: 1, dmg: 1.15, dtype: "lightning" },
    { id: "toxic", name: CT.monMod.toxic, hp: 1, spd: 1, dmg: 1.1, dtype: "venom" },
    { id: "regen", name: CT.monMod.regen, hp: 1.2, spd: 1, dmg: 1, regen: 0.02 },
    { id: "heavy", name: CT.monMod.heavy, hp: 1.3, spd: 0.9, dmg: 1, stunRes: 2 },
  ];
  function rollMonsterRarity(tier, o) {
    o = o || {};
    if (o.boss) return { rarity: "boss", mods: [], hpMul: 1, spd: 1, dmg: 1, dtype: null, stunRes: 3, regen: 0 };
    const rareCh = 0.03 + 0.005 * tier + (o.rareBonus || 0), magicCh = 0.12 + 0.01 * tier + (o.rareBonus || 0) * 2, r = rng();
    let n = 0, rarity = "normal";
    if (r < rareCh) { rarity = "rare"; n = ri(2, 3); } else if (r < rareCh + magicCh) { rarity = "magic"; n = 1; }
    const pool = MON_MODS.slice(), mods = [];
    for (let i = 0; i < n; i++) { const k = Math.floor(rng() * pool.length); mods.push(pool.splice(k, 1)[0]); }
    const base = { rarity, mods: mods.map((m) => m.id), hpMul: rarity === "rare" ? 2.2 : rarity === "magic" ? 1.5 : 1, spd: 1, dmg: rarity === "rare" ? 1.25 : 1, dtype: null, stunRes: rarity === "rare" ? 1.5 : 1, regen: 0 };
    mods.forEach((m) => { base.hpMul *= m.hp; base.spd *= m.spd; base.dmg *= m.dmg; base.stunRes *= (m.stunRes || 1); base.regen += m.regen || 0; if (m.dtype) base.dtype = m.dtype; });
    base.names = mods.map((m) => m.name);
    return base;
  }
  // ธาตุโจมตีตามไบโอม/ชนิดมอนสเตอร์
  function monsterDamageType(biome, kind) {
    if (biome === "volcano" || biome === "desert") return kind === "hera" ? "venom" : "fire";
    if (biome === "snow") return "cold";
    if (biome === "frost") return "cold";
    if (biome === "wastes") return kind === "hera" ? "venom" : "phys";
    if (biome === "abyss") return kind === "kochasi" ? "fire" : "venom";
    if (biome === "swamp") return "venom";
    if (biome === "badlands") return kind === "kumbhan" ? "lightning" : "phys";
    return "phys";
  }

  // ---------- สตั๊น (Heavy Stun) ----------
  // สะสมจากสัดส่วนดาเมจต่อเลือดสูงสุด ; ครบ 100 → สตั๊นหนัก + โดนโจมตีแรงขึ้น (Crushing Blow) ระหว่างสตั๊น
  const STUN_MS = 2500, CRUSH_MULT = 1.5;
  function stunBuildUp(m, dmg, stunBuildPct) {
    const res = m.stunRes || 1;
    const add = (dmg / Math.max(1, m.maxHp)) * 100 * 2.2 * (1 + (stunBuildPct || 0) / 100) / res;
    m.stunBar = (m.stunBar || 0) + add;
    if (m.stunBar >= 100) { m.stunBar = 0; return true; }
    return false;
  }

  // ================= ช่องยันต์และยันต์ =================
  // ไอเทมเก็บ sc (จำนวนช่อง) และ sk (อาเรย์รหัสยันต์/null ยาว sc) ; ไอเทมเก่าที่ไม่มีฟิลด์นี้ = 0 ช่อง
  const YANT_SLOT_MAX = { weapon: 3, body: 3, helm: 2, gloves: 2, boots: 2 };   // เข็มขัด/สร้อยคอ/แหวน/ของวิเศษ = 0
  const YANT_TIER_MULT = [1, 1.6, 2.4], YANT_TIER_NAME = CT.yantTier;
  const YANT_ELEM = {
    ye_fire:  { name: CT.yantElem.ye_fire,       icon: "🔥", w: 20, weapon: ["addFire", 2],     armour: ["resFire", 8] },
    ye_cold:  { name: CT.yantElem.ye_cold,  icon: "❄️", w: 20, weapon: ["addCold", 2],     armour: ["resCold", 8] },
    ye_light: { name: CT.yantElem.ye_light,   icon: "⚡", w: 20, weapon: ["addLight", 2],    armour: ["resLightning", 8] },
    ye_might: { name: CT.yantElem.ye_might,    icon: "💪", w: 16, weapon: ["pctDmg", 6],      armour: ["life", 12] },
    ye_leech: { name: CT.yantElem.ye_leech, icon: "🩸", w: 12, weapon: ["lifeOnKill", 2],  armour: ["lifeRegen", 1] },
    ye_wind:  { name: CT.yantElem.ye_wind,       icon: "🌪️", w: 14, weapon: ["atkSpeed", 4],    armour: ["moveSpeed", 4] },
  };
  const YANT_ELEM_ORDER = Object.keys(YANT_ELEM);
  function yantElemParse(id) { const m = /^([a-z_]+):([0-2])$/.exec(String(id == null ? "" : id)); return m && YANT_ELEM[m[1]] ? { key: m[1], tier: Number(m[2]) } : null; }
  function yantElemName(id) { const r = yantElemParse(id); return r ? `${YANT_ELEM[r.key].name} ${YANT_TIER_NAME[r.tier]}` : "?"; }
  function yantElemIcon(id) { const r = yantElemParse(id); return r ? YANT_ELEM[r.key].icon : "◆"; }
  // ค่าที่ยันต์ให้ตามสล็อตของไอเทม → [stat, ค่า] หรือ null
  function yantElemMod(id, slot) {
    const r = yantElemParse(id); const k = baseSlotKey(slot); if (!r || !YANT_SLOT_MAX[k]) return null;
    const def = YANT_ELEM[r.key][k === "weapon" ? "weapon" : "armour"];
    return [def[0], Math.max(1, Math.round(def[1] * YANT_TIER_MULT[r.tier]))];
  }
  function yantSlotMax(it) { return !it || it.rarity === "unique" ? 0 : (YANT_SLOT_MAX[baseSlotKey(it.slot)] || 0); }
  function yantSlotCount(it) { return Math.max(0, Math.min(yantSlotMax(it), Math.floor(Number(it && it.sc) || 0))); }
  function yantSlotMods(it) {
    const out = [], n = yantSlotCount(it);
    for (let i = 0; i < n; i++) { const m = it.sk && it.sk[i] ? yantElemMod(it.sk[i], it.slot) : null; if (m) out.push(m); }
    return out;
  }
  // สุ่มจำนวนช่องตอนดรอป (ไอเทมของวิเศษ/สล็อตที่ไม่มีช่องยันต์ = 0)
  function rollYantSlots(it) {
    const max = yantSlotMax(it); it.sc = 0; it.sk = [];
    if (!max) return it;
    let n = ri(0, 2); if (it.rarity === "rare" && rng() < 0.35) n += 1;
    it.sc = Math.min(max, n); it.sk = new Array(it.sc).fill(null);
    return it;
  }
  function carveCost(it) { return Math.round((80 + (it.ilvl || 1) * 12) * (1 + yantSlotCount(it) * 1.2)); }
  function carveYantSlot(it) {
    if (!it) return { ok: false, msg: RT("c.noItem") };
    const max = yantSlotMax(it); if (!max) return { ok: false, msg: RT("c.noCarve") };
    const n = yantSlotCount(it); if (n >= max) return { ok: false, msg: RT("c.slotsFull") };
    const sk = Array.isArray(it.sk) ? it.sk.slice(0, n) : []; while (sk.length < n) sk.push(null);
    sk.push(null); it.sc = n + 1; it.sk = sk;
    return { ok: true, msg: RT("c.carved") };
  }
  // ใส่ยันต์: ไม่ระบุ idx = ช่องว่างช่องแรก ; ช่องเต็มต้องระบุ idx (ทับ = ยันต์เดิมถูกทำลาย)
  function setYantElem(it, yantElemId, idx) {
        if (!yantElemParse(yantElemId)) return { ok: false, msg: RT("c.badYant") };
    const n = yantSlotCount(it); if (!n) return { ok: false, msg: RT("c.noSlot") };
    const sk = Array.isArray(it.sk) ? it.sk.slice(0, n) : []; while (sk.length < n) sk.push(null);
    let i = idx;
    if (i == null) { i = sk.findIndex((x) => !x); if (i < 0) return { ok: false, full: true, msg: RT("c.slotFull") }; }
    if (!Number.isInteger(i) || i < 0 || i >= n) return { ok: false, msg: RT("c.badSlot") };
    const old = sk[i] || null; sk[i] = yantElemId; it.sk = sk;
    return { ok: true, replaced: old, msg: old ? RT("c.yantReplaced", { p1: yantElemName(yantElemId), p2: yantElemName(old) }) : RT("c.yantPlaced", { p1: yantElemName(yantElemId) }) };
  }
  // ช่องที่ควรทับเมื่อเต็ม: ยันต์เทียร์ต่ำสุด
  function weakestYantSlot(it) {
    let best = -1, bt = 9; const n = yantSlotCount(it);
    for (let i = 0; i < n; i++) { const r = yantElemParse(it.sk && it.sk[i]); const t = r ? r.tier : -1; if (t < bt) { bt = t; best = i; } }
    return best;
  }
  // ดรอปยันต์ (mon = normal|magic|rare|boss) → {"fire:0": 1} หรือ {}
  function rollYantElemDrop(mon, ilvl, rarBonus) {
    const chance = { normal: 0.03, magic: 0.07, rare: 0.18, boss: 1 }[mon] || 0.03;
    const out = {}; let n = rng() < Math.min(1, chance * Math.min(2, rarBonus || 1)) ? 1 : 0;
    if (n && mon === "boss" && rng() < 0.5) n = 2;
    const L = ilvl + (mon === "boss" ? 6 : 0), tw = L < 12 ? [1, 0, 0] : L < 25 ? [0.75, 0.25, 0] : [0.5, 0.38, 0.12];
    for (let i = 0; i < n; i++) {
      const key = pickW(YANT_ELEM_ORDER, (k) => YANT_ELEM[k].w), tier = pickW([0, 1, 2], (t) => tw[t] + 1e-9);
      const id = key + ":" + tier; out[id] = (out[id] || 0) + 1;
    }
    return out;
  }

  // ---------- ราคาขาย / ฟังก์ชันช่วย ----------
  function sellPrice(it) { return Math.max(1, Math.round((2 + it.ilvl * 1.5) * RARITY[it.rarity].mult * 0.5 + it.aff.length * it.ilvl * 0.8 + yantSlotCount(it) * 5 + yantSlotMods(it).length * 8)); }
  function fmtMod(stat, v) {
    const t = STAT_TEXT[stat] || stat; const s = String(Math.abs(v));
    return t.replace("+#", v < 0 ? "-" + s : "+" + s).replace("#", s);
  }
  function describe(it) {
    const lines = [];
    if (it.atk) lines.push({ t: RT("c.lineAtk", { p1: it.atk }), k: "base" });
    if (it.def.armour) lines.push({ t: RT("c.lineArmour", { p1: it.def.armour }), k: "base" });
    if (it.def.evasion) lines.push({ t: RT("c.lineEvasion", { p1: it.def.evasion }), k: "base" });
    if (it.def.es) lines.push({ t: RT("c.lineEs", { p1: it.def.es }), k: "base" });
    if (it.imp) lines.push({ t: fmtMod(it.imp.stat, it.imp.v), k: "imp" });
    it.aff.forEach((a) => lines.push({ t: fmtMod(a.stat, a.v), k: a.unique ? "unique" : "aff", tier: a.unique ? "" : tierLabel(a.tier), bad: a.v < 0 }));
    if (it.locked) lines.push({ t: RT("c.lineLocked"), k: "cor" });
    for (let i = 0; i < yantSlotCount(it); i++) {
      const id = it.sk && it.sk[i], m = id ? yantElemMod(id, it.slot) : null;
      lines.push(m ? { t: `${yantElemIcon(id)} ${yantElemName(id)}: ${fmtMod(m[0], m[1])}`, k: "yantElem" } : { t: RT("c.lineSlot"), k: "yantslot" });
    }
    return lines;
  }
  function canEquip(it, slot) {
    if (!it) return false;
    if (it.slot === "ring") return slot === "ring1" || slot === "ring2";
    return it.slot === slot;
  }
  // ใส่ของลงช่อง (ถ้ามีของเดิมคืนมา) ; ring จะหาช่องว่างให้เอง
  function bestSlot(it, eq) {
    if (it.slot === "ring") return !eq.ring1 ? "ring1" : !eq.ring2 ? "ring2" : "ring1";
    return it.slot;
  }

  // ---------- ailments (อ้างอิงกลไก  ปรับสเกลให้เข้ากับเกมนี้) ----------
  // ค่าต้านทาน ailment (threshold) = เลือดสูงสุดของเป้าหมาย (ผู้เล่น = ครึ่งหนึ่ง) ; ฮิตแรงเทียบ threshold ยิ่งติดง่าย/แรง
  const AIL = { IGNITE_MS: 4000, IGNITE_PCT: 0.2, CHILL_MS: 8000, CHILL_MAX: 0.5, CHILL_MIN: 0.1, SHOCK_MS: 8000, SHOCK_BASE: 0.2, SHOCK_MAX: 0.5,
    BLEED_MS: 5000, BLEED_PCT: 0.15, FREEZE_MS: 4000, FREEZE_DECAY_MS: 4000, P_CHILL_MS: 2000, P_SHOCK_MS: 4000, P_FREEZE_MS: 1000 };
  // parts = {phys,fire,cold,lightning} หลังหักต้านทาน ; thr = threshold ; o = {ailChance(%), bleedChance(0-1), player, durMul}
  // คืน [{t:'ignite',dps,ms} | {t:'chill',slow,ms} | {t:'freezeBuild',add} | {t:'shock',mag,ms} | {t:'bleed',dps,ms}]
  function rollAilments(parts, thr, o) {
    o = o || {}; const out = [], T = Math.max(1, thr), bonus = (o.ailChance || 0) / 100, dm = o.durMul || 1;
    const chance = (d) => Math.min(1, 0.1 + (d / T) * 2.5 + bonus);
    if (parts.fire > 0 && rng() < chance(parts.fire)) out.push({ t: "ignite", dps: Math.max(1, Math.round(parts.fire * AIL.IGNITE_PCT)), ms: AIL.IGNITE_MS * dm });
    if (parts.cold > 0) {
      const slow = Math.min(AIL.CHILL_MAX, (parts.cold / T) * 1.6);
      if (slow >= AIL.CHILL_MIN) out.push({ t: "chill", slow, ms: (o.player ? AIL.P_CHILL_MS : AIL.CHILL_MS) * dm });
      out.push({ t: "freezeBuild", add: ((parts.cold / T) * 100) * (1 + bonus), direct: !!o.player && parts.cold / T >= 0.5 });
    }
    if (parts.lightning > 0 && rng() < chance(parts.lightning))
      out.push({ t: "shock", mag: Math.min(AIL.SHOCK_MAX, AIL.SHOCK_BASE + (parts.lightning / T) * 0.5), ms: (o.player ? AIL.P_SHOCK_MS : AIL.SHOCK_MS) * dm });
    if (parts.phys > 0 && o.bleedChance > 0 && rng() < Math.min(1, o.bleedChance + bonus))
      out.push({ t: "bleed", dps: Math.max(1, Math.round(parts.phys * AIL.BLEED_PCT)), ms: AIL.BLEED_MS * dm });
    return out;
  }
  // build-up แข็ง: เก็บใน obj.frz = {v, at} ; ถึง 100 -> แข็ง ; ไม่โดนนาน ๆ แถบลดลง ; boss ต้านทานสูงกว่า (res)
  function freezeStep(obj, add, nowMs, res) {
    const f = obj.frz || (obj.frz = { v: 0, at: nowMs });
    if (nowMs - f.at > AIL.FREEZE_DECAY_MS) f.v = 0;
    f.v += add / Math.max(1, res || 1); f.at = nowMs;
    if (f.v >= 100) { f.v = 0; return true; }
    return false;
  }


  // ================= สกิลยันต์วิชา (Support YantSkills) ตามแนว  =================
  // need = แท็กของสกิลที่ต้องมีอย่างน้อย 1 ตัว ; not = แท็กต้องห้าม ; อื่น ๆ = ตัวคูณ/ค่าที่สะสมรวมกัน
  const YANT_SKILL_TAGS = {
    cleave: ["dmg", "attack", "melee", "area"], bash: ["dmg", "attack", "melee"], warcry: ["buff"], slam: ["dmg", "attack", "melee", "area"],
    projectile: ["dmg", "spell", "projectile"], ice: ["dmg", "spell", "projectile"], heal: ["buff"], meteor: ["dmg", "spell", "area"],
    multishot: ["dmg", "attack", "projectile", "multi"], power: ["dmg", "attack", "projectile"], rain: ["dmg", "attack", "projectile", "area"], focus: ["buff"],
    dash: ["dmg", "attack", "melee", "dash"], execute: ["dmg", "attack", "melee", "dash"], poison: ["dmg", "attack", "melee"], smoke: ["dmg", "area"],
  };
  const YANT_SKILL = {
    ys_brutal:  { name: CT.yantSkill.ys_brutal.name,       icon: "💪", w: 30, need: ["dmg"], dmg: 1.3, mp: 1.25, desc: CT.yantSkill.ys_brutal.desc },
    ys_swift:   { name: CT.yantSkill.ys_swift.name,         icon: "⚡", w: 28, need: ["dmg"], dmg: 0.9, cd: 0.7, desc: CT.yantSkill.ys_swift.desc },
    ys_effic:   { name: CT.yantSkill.ys_effic.name,   icon: "🔋", w: 30, mp: 0.6, dmg: 0.95, desc: CT.yantSkill.ys_effic.desc },
    ys_bleed:   { name: CT.yantSkill.ys_bleed.name,    icon: "🩸", w: 20, need: ["attack"], bleed: 0.35, dmg: 1.05, desc: CT.yantSkill.ys_bleed.desc },
    ys_echo:    { name: CT.yantSkill.ys_echo.name,    icon: "🔁", w: 10, need: ["dmg"], not: ["dash"], echo: 0.6, mp: 1.4, desc: CT.yantSkill.ys_echo.desc },
    ys_leech:   { name: CT.yantSkill.ys_leech.name,      icon: "🧛", w: 12, need: ["dmg"], leech: 0.05, desc: CT.yantSkill.ys_leech.desc },
    ys_chain:   { name: CT.yantSkill.ys_chain.name,     icon: "🔗", w: 14, need: ["dmg"], chain: 0.5, dmg: 0.9, mp: 1.2, desc: CT.yantSkill.ys_chain.desc },
    ys_multi:   { name: CT.yantSkill.ys_multi.name,       icon: "🏹", w: 12, need: ["multi"], extra: 2, dmg: 0.85, mp: 1.3, desc: CT.yantSkill.ys_multi.desc },
    ys_wide:    { name: CT.yantSkill.ys_wide.name,         icon: "⭕", w: 14, need: ["area"], area: 1.35, dmg: 0.92, desc: CT.yantSkill.ys_wide.desc },
    ys_eagle:   { name: CT.yantSkill.ys_eagle.name,     icon: "🦅", w: 16, need: ["dmg"], crit: 0.12, dmg: 1.1, desc: CT.yantSkill.ys_eagle.desc },
  };
  const YANT_SKILL_ORDER = Object.keys(YANT_SKILL);
  const YANT_SKILL_BASE_SLOTS = 2;
  function yantSkillTags(kind) { return YANT_SKILL_TAGS[kind] || []; }
  function yantSkillFits(id, kind) {
    const g = YANT_SKILL[id]; if (!g) return false;
    const tg = yantSkillTags(kind);
    if (g.need && !g.need.some((x) => tg.includes(x))) return false;
    if (g.not && g.not.some((x) => tg.includes(x))) return false;
    return true;
  }
  // ช่องยันต์วิชาของสกิล: 2 ช่อง + 1 ที่เลเวลสกิล 5 + 1 ที่เลเวล 8
  function yantSkillSlots(skillLv) { return YANT_SKILL_BASE_SLOTS + (skillLv >= 5 ? 1 : 0) + (skillLv >= 8 ? 1 : 0); }
  // รวมผลยันต์วิชาที่ใส่ไว้ (ids = รายการ id ที่ใส่อยู่ ; ข้ามอันที่ใช้กับสกิลนี้ไม่ได้)
  // ระดับยันต์วิชา 1–5: ผลดีแรงขึ้น ×(1+0.2·(lv-1)) (lv5 = ×1.8) ส่วนข้อเสียเบาลงตามสัดส่วนเดียวกัน ; lv5 ยิงเพิ่ม +1
  const YANT_SKILL_MAX_LV = 5;
  function yantSkillClampLv(v) { v = Math.floor(Number(v)); return v >= 1 && v <= YANT_SKILL_MAX_LV ? v : 1; }
  function yantSkillScale(lv) { return 1 + 0.2 * (yantSkillClampLv(lv) - 1); }
  // ทวีคูณ: ค่าที่ "ดี" (ดาเมจ/พื้นที่ >1, พลัง/คูลดาวน์ <1) ขยายตาม sc ; ค่าที่ "เสีย" ลดลงหาร sc
  function yantSkillMul(v, sc, goodHigh) {
    const good = goodHigh ? v > 1 : v < 1;
    if (good) return goodHigh ? 1 + (v - 1) * sc : Math.max(0.25, 1 - (1 - v) * sc);
    return 1 + (v - 1) / sc;
  }
  // ids: รายการ id (สตริง) หรือ {id, lv}
  function yantSkillAggregate(ids, kind) {
    const a = { dmg: 1, mp: 1, cd: 1, elem: null, ail: 0, bleed: 0, echo: 0, leech: 0, stun: 0, crit: 0, chain: 0, extra: 0, area: 1, heal: 0, n: 0 };
    (ids || []).forEach((ent) => {
      const id = ent && typeof ent === "object" ? ent.id : ent;
      if (!id || !yantSkillFits(id, kind)) return;
      const g = YANT_SKILL[id], lv = ent && typeof ent === "object" ? yantSkillClampLv(ent.lv) : 1, sc = yantSkillScale(lv); a.n++;
      if (g.dmg) a.dmg *= yantSkillMul(g.dmg, sc, true); if (g.mp) a.mp *= yantSkillMul(g.mp, sc, false); if (g.cd) a.cd *= yantSkillMul(g.cd, sc, false);
      if (g.elem) a.elem = g.elem; if (g.ail) a.ail += g.ail * sc; if (g.bleed) a.bleed += g.bleed * sc;
      if (g.echo) a.echo = Math.max(a.echo, Math.min(0.95, g.echo * sc)); if (g.leech) a.leech += g.leech * sc; if (g.stun) a.stun = Math.max(a.stun, Math.round(g.stun * sc)); if (g.crit) a.crit += g.crit * sc;
      if (g.chain) a.chain = Math.max(a.chain, Math.min(0.9, g.chain * sc)); if (g.extra) a.extra += g.extra + (lv >= YANT_SKILL_MAX_LV ? 1 : 0); if (g.area) a.area *= yantSkillMul(g.area, sc, true); if (g.heal) a.heal += g.heal * sc;
    });
    return a;
  }
  // รวมยันต์วิชา: ยันต์วิชาชนิดเดียวกัน 2 ชิ้น → ตัวเป้าหมาย +1 ระดับ (กินอีกชิ้น) ; คืน {ok, msg}
  function mergeYantSkills(bag, targetUid, srcUid) {
    const t = bag.find((x) => x.uid === targetUid), s = bag.find((x) => x.uid === srcUid);
    if (!t || !s || t.uid === s.uid) return { ok: false, msg: RT("c.badSkillYant") };
    if (t.id !== s.id) return { ok: false, msg: RT("c.needSameYant") };
    if (yantSkillClampLv(t.lv) >= YANT_SKILL_MAX_LV) return { ok: false, msg: RT("c.yantMaxed") };
    t.lv = yantSkillClampLv(t.lv) + 1; bag.splice(bag.indexOf(s), 1);
    return { ok: true, lv: t.lv, msg: RT("c.yantUp", { p1: YANT_SKILL[t.id].name, p2: t.lv }) };
  }
  function yantSkillSellPrice(lv) { return 20 + 25 * (yantSkillClampLv(lv) - 1); }
  // ดรอป: คืน id ยันต์วิชา หรือ null  (mon = normal|magic|rare|boss)
  function rollYantSkillDrop(mon, luck) {
    const chance = { normal: 0.035, magic: 0.09, rare: 0.22, boss: 1 }[mon] || 0.035;
    if (rng() >= Math.min(1, chance * (1 + (luck || 0) / 100))) return null;
    const tot = YANT_SKILL_ORDER.reduce((s, k) => s + YANT_SKILL[k].w, 0); let r = rng() * tot;
    for (const k of YANT_SKILL_ORDER) { r -= YANT_SKILL[k].w; if (r <= 0) return k; }
    return YANT_SKILL_ORDER[0];
  }


  // ================= ต้นไม้เส้นทางวิชา (ตามแนว : ต้นไม้ร่วมกัน เริ่มจากจุดของอาชีพ เดินเส้นทางไปเก็บโนด) =================
  // 3 วงแหวน + 4 คีย์สโตน: วงนอก 36 โนด / วงกลาง 24 / วงใน 12 / คีย์สโตน 4 ; จุดเริ่มของแต่ละอาชีพอยู่บนวงนอก
  const PATH_START_ANGLE = { knight: 230, mage: 320, archer: 50, rogue: 140 };
  const PATH_POOL = {
    knight: { small: [["life", 10, "ร่างกายแกร่ง"], ["armour", 16, "ผิวหนาเหล็ก"], ["atk", 2, "กำลังแขน"], ["stunBuild", 8, "พลังทุบ"], ["resFire", 4, "ทนไฟ"]],
      major: [["กำแพงมีชีวิต", [["life", 30], ["armour", 40]]], ["นักรบเลือดเดือด", [["pctDmg", 8], ["life", 15]]], ["ผู้ทุบบด", [["stunBuild", 25], ["atk", 6]]], ["ร่างเหล็กไหล", [["resFire", 10], ["resCold", 10], ["resLightning", 10]]]] },
    mage: { small: [["mana", 10, "บ่อมานา"], ["es", 8, "เกราะเวท"], ["pctDmg", 2, "จิตแรงกล้า"], ["ailChance", 3, "พลังธาตุ"], ["addFire", 1, "ประกายไฟ"]],
      major: [["ปราชญ์ธาตุ", [["addFire", 3], ["addCold", 3], ["addLight", 3]]], ["บ่อพลังไร้ก้น", [["mana", 40], ["pctDmg", 5]]], ["เกราะศาสตร์", [["es", 30], ["resCold", 8]]], ["ผู้ชำนาญอาการ", [["ailChance", 12]]]] },
    archer: { small: [["evasion", 16, "ก้าวพริ้ว"], ["critChance", 2, "สายตาเฉียบ"], ["moveSpeed", 2, "เท้าเบา"], ["atkSpeed", 2, "มือไว"], ["addLight", 1, "ประกายฟ้า"]],
      major: [["สายตาเหยี่ยว", [["critChance", 6], ["critMulti", 20]]], ["เท้าลม", [["moveSpeed", 8], ["evasion", 30]]], ["ห่าธนู", [["atkSpeed", 8], ["pctDmg", 6]]], ["นักล่าป่า", [["rarity", 12], ["life", 20]]]] },
    rogue: { small: [["atkSpeed", 2, "ข้อมือพลิ้ว"], ["critMulti", 6, "แทงจุดตาย"], ["evasion", 12, "ย่องเงียบ"], ["lifeOnKill", 1, "เลือดสด"], ["atk", 2, "คมมีด"]],
      major: [["ปลิดชีพเงียบ", [["critMulti", 30]]], ["คมเฉียบ", [["atkSpeed", 10], ["atk", 3]]], ["เงาลวง", [["evasion", 40], ["moveSpeed", 4]]], ["นักล่าชีวิต", [["lifeOnKill", 4], ["life", 15]]]] },
  };
  const PATH_MID = [["จิตใจมั่นคง", [["life", 25], ["mana", 15]]], ["ผู้เก็บขวด", [["flaskCharge", 15], ["life", 10]]], ["ทนทานธาตุ", [["resFire", 8], ["resCold", 8], ["resLightning", 8]]], ["โชคนักล่า", [["rarity", 14]]],
    ["ฝีเท้าเร็ว", [["moveSpeed", 5], ["evasion", 15]]], ["ผิวหนังหนา", [["armour", 35], ["life", 10]]], ["ความแม่นยำ", [["critChance", 4], ["pctDmg", 4]]], ["พลังสำรอง", [["es", 18], ["mana", 15]]]];
  const PATH_INNER = [["ไฟแห่งการทำลายล้าง", [["addFire", 5], ["ailChance", 8]]], ["น้ำแข็งนิรันดร์", [["addCold", 5], ["ailChance", 8]]], ["พายุผ่าฟ้า", [["addLight", 5], ["ailChance", 8]]], ["พลังดิบ", [["pctDmg", 12]]],
    ["นักรบผู้ไม่ล้ม", [["life", 50], ["resFire", 6], ["resCold", 6], ["resLightning", 6]]], ["จังหวะสังหาร", [["atkSpeed", 10], ["critChance", 4]]], ["ผู้รอดชีวิต", [["life", 35], ["armour", 50], ["evasion", 40]]], ["ฤๅษีลึกลับ", [["mana", 40], ["es", 30]]],
    ["พลังทุบทำลาย", [["stunBuild", 30], ["atk", 8]]], ["เงาแห่งความตาย", [["critMulti", 35], ["lifeOnKill", 3]]], ["ขุมทรัพย์", [["rarity", 20], ["flaskCharge", 15]]], ["ร่างกายสมบูรณ์", [["life", 40], ["lifeRegen", 2]]]];
  const PATH_APEX = [
    { name: "ปืนใหญ่กระจก", desc: "พลังทำลายแลกกับความอ่อนแอ", mods: [["pctDmg", 35], ["lifePct", -30]] },
    { name: "ปราการเหล็กกล้า", desc: "เกราะแน่นหนาแต่ช้าลง", mods: [["armourPct", 80], ["moveSpeed", -8]] },
    { name: "ร่างไร้เงา", desc: "หลบหลีกสุดขีด ทิ้งเกราะ", mods: [["evasionPct", 100], ["armourPct", -100]] },
    { name: "กระหายเลือด", desc: "โจมตีไวขึ้นแต่เจ็บหนักขึ้น", mods: [["atkSpeed", 20], ["dmgTaken", 15]] },
  ];
  function buildPathTree() {
    const nodes = {}, add = (n) => { n.links = []; nodes[n.id] = n; return n; };
    const link = (a, b) => { if (!nodes[a] || !nodes[b] || nodes[a].links.includes(b)) return; nodes[a].links.push(b); nodes[b].links.push(a); };
    const pos = (ang, r) => ({ x: Math.round(Math.cos((ang * Math.PI) / 180) * r), y: Math.round(Math.sin((ang * Math.PI) / 180) * r) });
    const dist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
    const nearest = (ang) => Object.keys(PATH_START_ANGLE).sort((a, b) => dist(ang, PATH_START_ANGLE[a]) - dist(ang, PATH_START_ANGLE[b]))[0];
    const startOf = {}; Object.entries(PATH_START_ANGLE).forEach(([c, a]) => (startOf[c] = "o" + a / 10));
    const nc = {}; // ตัวนับโนดสำคัญต่ออาชีพ
    for (let i = 0; i < 36; i++) {
      const ang = i * 10, cls = nearest(ang), pool = PATH_POOL[cls], id = "o" + i, st = Object.values(startOf).includes(id);
      if (st) add({ id, ...pos(ang, 290), kind: "start", cls: Object.keys(startOf).find((c) => startOf[c] === id), name: "จุดเริ่มต้น: " + cls, mods: [] });
      else if (ang % 30 === 0) { const k = (nc[cls] = (nc[cls] || 0)), nt = pool.major[k % pool.major.length]; nc[cls]++; add({ id, ...pos(ang, 290), kind: "major", name: nt[0], mods: nt[1] }); }
      else { const s = pool.small[i % pool.small.length]; add({ id, ...pos(ang, 290), kind: "small", name: s[2], mods: [[s[0], s[1]]] }); }
    }
    for (let j = 0; j < 24; j++) {
      const ang = j * 15, id = "m" + j, cls = nearest(ang), pool = PATH_POOL[cls];
      if (ang % 30 === 0) { const nt = PATH_MID[(ang / 30) % PATH_MID.length]; add({ id, ...pos(ang, 200), kind: "major", name: nt[0], mods: nt[1] }); }
      else { const s = pool.small[(j * 2 + 1) % pool.small.length]; add({ id, ...pos(ang, 200), kind: "small", name: s[2], mods: [[s[0], Math.round(s[1] * 1.4 * 10) / 10]] }); }
    }
    for (let k = 0; k < 12; k++) { const nt = PATH_INNER[k]; add({ id: "n" + k, ...pos(k * 30, 110), kind: "major", name: nt[0], mods: nt[1], big: true }); }
    PATH_APEX.forEach((kk, i) => add({ id: "key" + i, ...pos(45 + 90 * i, 50), kind: "key", name: kk.name, desc: kk.desc, mods: kk.mods }));
    for (let i = 0; i < 36; i++) link("o" + i, "o" + ((i + 1) % 36));
    for (let j = 0; j < 24; j++) link("m" + j, "m" + ((j + 1) % 24));
    for (let k = 0; k < 12; k++) { link("n" + k, "n" + ((k + 1) % 12)); link("o" + k * 3, "m" + k * 2); link("m" + k * 2, "n" + k); }
    for (let i = 0; i < 4; i++) { const a = 45 + 90 * i; link("key" + i, "n" + (((a - 15) / 30) % 12)); link("key" + i, "n" + (((a + 15) / 30) % 12)); }
    return { nodes, starts: startOf };
  }
  const PATH_TREE = buildPathTree();
  function pathPoints(level) { const L = Math.max(1, level || 1); return Math.max(0, L - 1) + Math.floor(L / 5); }
  // alloc = รายการ id ที่เลือกไว้ (ไม่รวมจุดเริ่ม) ; จุดเริ่มของอาชีพนับว่าเลือกอยู่เสมอ
  function pathSet(alloc, cls) { const s = new Set((alloc || []).filter((id) => PATH_TREE.nodes[id] && PATH_TREE.nodes[id].kind !== "start")); s.add(PATH_TREE.starts[cls] || PATH_TREE.starts.knight); return s; }
  function canAllocate(alloc, id, cls) {
    const n = PATH_TREE.nodes[id], s = pathSet(alloc, cls);
    return !!n && n.kind !== "start" && !s.has(id) && n.links.some((l) => s.has(l));
  }
  function connectedFromStart(s, cls) {
    const st = PATH_TREE.starts[cls], seen = new Set([st]), q = [st];
    while (q.length) { const c = q.pop(); PATH_TREE.nodes[c].links.forEach((l) => { if (s.has(l) && !seen.has(l)) { seen.add(l); q.push(l); } }); }
    return seen.size === s.size;
  }
  function canRefund(alloc, id, cls) {
    const s = pathSet(alloc, cls); if (!s.has(id) || PATH_TREE.nodes[id].kind === "start") return false;
    s.delete(id); return connectedFromStart(s, cls);
  }
  // บวกค่าเส้นทางวิชาเข้า stats แล้วคูณเปอร์เซ็นต์ของเกราะ/หลบ/ES (เลือด% ใช้ที่ effMaxHp)
  function applyPaths(t, alloc, cls) {
    pathSet(alloc, cls).forEach((id) => PATH_TREE.nodes[id].mods.forEach(([s, v]) => addStat(t, s, v)));
    t.armour = Math.max(0, Math.round(t.armour * (1 + t.armourPct / 100))); t.evasion = Math.max(0, Math.round(t.evasion * (1 + t.evasionPct / 100)));
    t.es = Math.max(0, Math.round(t.es * (1 + t.esPct / 100)));
    return t;
  }


  // ================= Map Scroll (เอนด์เกมตามแนว : เปิดแมพที่แท่น, ม็อดเพิ่มความยากและรางวัล) =================
  const SCROLL_MAX_TIER = 10, SCROLL_BAG_MAX = 20;
  const BOSS_KITS = ["slam", "barrage", "charge", "nova", "pools"];
  const SCROLL_MODS = {
    hp:   { icon: "❤️", txt: CT.scrollMod.hp, base: 20, per: 6, rew: 0.5 },
    dmg:  { icon: "⚔️", txt: CT.scrollMod.dmg, base: 10, per: 4, rew: 0.8 },
    pack: { icon: "👥", txt: CT.scrollMod.pack, base: 15, per: 3, rew: 0.6 },
    rare: { icon: "✨", txt: CT.scrollMod.rare, base: 25, per: 8, rew: 0.5 },
    boss: { icon: "👑", txt: CT.scrollMod.boss, base: 30, per: 8, rew: 0.4 },
    regen: { icon: "💚", txt: CT.scrollMod.regen, base: 0.4, per: 0.15, rew: 14, dec: 1 },
    haste: { icon: "💨", txt: CT.scrollMod.haste, base: 8, per: 2.5, rew: 0.9 },
    burn:  { icon: "🔥", txt: CT.scrollMod.burn, base: 1, per: 0.4, rew: 8, dec: 1 },
  };
  const SCROLL_MOD_IDS = Object.keys(SCROLL_MODS);
  function scrollModText(m) { return SCROLL_MODS[m.id].icon + " " + SCROLL_MODS[m.id].txt.replace("#", m.v); }
  function rollScroll(tier) {
    const T = Math.max(1, Math.min(SCROLL_MAX_TIER, tier | 0 || 1)), n = 1 + (T >= 3 ? 1 : 0) + (T >= 7 ? 1 : 0), pool = SCROLL_MOD_IDS.slice(), mods = [];
    for (let i = 0; i < n; i++) { const id = pool.splice(Math.floor(rng() * pool.length), 1)[0], d = SCROLL_MODS[id]; { const raw = (d.base + d.per * T) * (0.85 + rng() * 0.3); mods.push({ id, v: d.dec ? Math.round(raw * 10) / 10 : Math.round(raw) }); } }
    return { tier: T, mods };
  }
  // รวมผลม็อดของ scroll: hp/dmg/pack/rare/boss = เปอร์เซ็นต์ ; rew = โบนัสรางวัล % (รวมค่าพื้นฐานตามเทียร์)
  // รางวัล XP/ทองของมอนสเตอร์ดินแดนไกล: ยิ่งอันตราย (HP/ดาเมจคูณ f) ยิ่งได้มากกว่า (ชดเชยความเสี่ยง)
  // XP ต่อเลเวล: เร็วช่วงต้น เส้นโค้งเรียบช่วงกลาง และชะลอการโตหลังเลเวล 20 (ยกกำลัง 0.8) ไม่ให้เลเวลสูงต้องฆ่าเป็นร้อยตัว
  function xpForLevel(L) {
    if (L <= 8) return Math.floor(20 * Math.pow(1.35, L - 1));
    const base = (l) => { const a = (10 + 0.8 * l) * (8 + 2.2 * l), f = Math.min(1, 0.5 + (l - 9) * 0.0714); return Math.round(a * f); };
    if (L <= 20) return base(L);
    return Math.round(base(20) * Math.pow(L / 20, 0.8));
  }
  // กลางคืน (18:30–06:00): มอนสเตอร์ในโลกเปิดมองเห็นไกลขึ้น 15% แต่ได้ XP +25%
  function isNightHour(h) { return !(h >= 6 && h < 18.5); }
  function nightMods(h) { return isNightHour(h) ? { xp: 1.25, aggro: 1.15 } : { xp: 1, aggro: 1 }; }
  // เลือกจุดวางหีบในโลกเปิดแบบกำหนดได้ (seed เดียวกัน = ตำแหน่งเดิม) ok(x,y) ตรวจว่าที่นั้นวางได้ไหม คืนค่า [{x,y}] ห่างกันอย่างน้อย minGap
  function pickChestSpots(n, w, h, ok, seed, minGap) {
    let s = (seed >>> 0) || 1; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const out = []; let tries = 0;
    while (out.length < n && tries++ < 6000) {
      const x = 2 + rnd() * (w - 4), y = 2 + rnd() * (h - 4);
      if (!ok(x, y)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (minGap || 8))) continue;
      out.push({ x, y });
    }
    return out;
  }
  // อากาศมีผลต่อการเล่น: ฝน/พายุ/หมอก/พายุทราย ลดระยะที่มอนสเตอร์มองเห็นผู้เล่น (ตามความเข้ม i 0..1) พายุฟ้าคะนองให้ XP +10%
  const WX_EFFECT = {
    rain: { aggro: 0.12, xp: 0, note: "🌧️ ฝนตก — มอนสเตอร์มองเห็นได้สั้นลงเล็กน้อย" },
    storm: { aggro: 0.2, xp: 0.1, note: "⛈️ พายุ — มอนสเตอร์มองเห็นได้สั้นลง แต่ได้ XP +10%" },
    fog: { aggro: 0.35, xp: 0, note: "🌫️ หมอกลง — มอนสเตอร์มองเห็นได้สั้นลงมาก ย่องผ่านได้ง่าย" },
    dust: { aggro: 0.25, xp: 0, note: "🌪️ พายุทราย — มอนสเตอร์มองเห็นได้สั้นลง" },
    snow: { aggro: 0.08, xp: 0, note: "❄️ หิมะตก — มอนสเตอร์มองเห็นได้สั้นลงเล็กน้อย" },
  };
  function weatherMods(kind, i) {
    const e = WX_EFFECT[kind]; if (!e) return { aggro: 1, xp: 1 };
    const k = Math.max(0, Math.min(1, i || 0));
    return { aggro: 1 - e.aggro * k, xp: 1 + e.xp * k };
  }
  function weatherNote(kind) { return WX_EFFECT[kind] ? WX_EFFECT[kind].note : ""; }
  function farRewardMul(f) { return f > 1 ? 1 + (f - 1) * 2.4 : 1; }
  // ---- AI มอนสเตอร์ (ฟังก์ชันล้วน ทดสอบได้) ----
  const FLEERS = { kumbhan: 1, hera: 1 }, ENRAGE = { spd: 1.25, atk: 0.7, tele: 0.7 };
  function shouldFlee(kind, hp, maxHp, boss, fled) { return !boss && !fled && !!FLEERS[kind] && maxHp > 0 && hp > 0 && hp / maxHp < 0.2; } // กุมภัณฑ์/เหราหนีครั้งเดียวตอนเลือดเหลือ <20%
  function bossPhase(hp, maxHp) { return maxHp > 0 && hp < maxHp * 0.5 ? 2 : 1; } // ครึ่งหลังของบอส = โกรธเกรี้ยว
  function separation(x, y, others, r) { // แรงผลักไม่ให้มอนสเตอร์ทับกัน (ให้ล้อมผู้เล่นเป็นวง)
    let sx = 0, sy = 0;
    for (const o of others) { const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy); if (d > 1e-4 && d < r) { const w = (r - d) / r; sx += (dx / d) * w; sy += (dy / d) * w; } }
    return { x: sx, y: sy };
  }
  function scrollAggregate(w) {
    const a = { hp: 0, dmg: 0, pack: 0, rare: 0, boss: 0, regen: 0, haste: 0, burn: 0, rew: 0 };
    ((w && w.mods) || []).forEach((m) => { if (SCROLL_MODS[m.id]) { a[m.id] += m.v; a.rew += m.v * SCROLL_MODS[m.id].rew; } });
    a.rew = Math.round(a.rew + (w ? w.tier * 6 : 0)); return a;
  }
  // ดรอป scroll: ตามประเภทมอนสเตอร์ ; baseTier = เทียร์พื้นฐานจากเลเวลผู้เล่น/ความยากของที่ดรอป
  function rollScrollDrop(mon, luck, baseTier) {
    const ch = { normal: 0.012, magic: 0.04, rare: 0.12, boss: 0.6 }[mon] || 0.012;
    if (rng() >= Math.min(1, ch * (1 + (luck || 0) / 100))) return null;
    return rollScroll(Math.max(1, Math.min(SCROLL_MAX_TIER, (baseTier || 1) + (rng() < 0.2 ? 1 : 0))));
  }


  // ================= ความถนัดอาวุธ: สกิลแต่ละแบบถนัดอาวุธบางชนิด ถือชนิดนั้นแล้วสกิลแรงขึ้น (ไม่ลงโทษอาวุธอื่น) =================
  const AFFINITY_BONUS = 1.15;
  const WEAPON_AFFINITY = {
    sword:  ["cleave", "bash", "slam", "dash"],
    axe:    ["cleave", "slam", "bash", "warcry"],
    staff:  ["projectile", "ice", "meteor", "heal"],
    bow:    ["multishot", "power", "rain", "focus"],
    dagger: ["dash", "poison", "execute", "smoke"],
  };
  function weaponAffinity(weaponBase, kind) { return (WEAPON_AFFINITY[weaponBase] || []).includes(kind) ? AFFINITY_BONUS : 1; }
  function affinityWeapons(kind) { return Object.keys(WEAPON_AFFINITY).filter((w) => WEAPON_AFFINITY[w].includes(kind)).map((w) => (BASE_BY_ID[w] || { name: w }).name); }

  // ================= สำนัก (ซับคลาส): 2 สายต่ออาชีพ, 8 แต้มจากการผ่านแมพเทียร์ 2/4/6/8 (ครั้งละ 2 แต้ม) =================
  // โครงโนด (ทุกสายเหมือนกัน): 1 → 2,3 ; 2 → 4 ; 3 → 5 ; 4 → 6 ; 5 → 7 ; 6,7 → 8 (โนดสุดท้ายต้องเดินมาจาก 6 หรือ 7)
  const SCHOOL_LINKS = { 1: [2, 3], 2: [1, 4], 3: [1, 5], 4: [2, 6], 5: [3, 7], 6: [4, 8], 7: [5, 8], 8: [6, 7] };
  const SCHOOL_POS = { 1: [0, 120], 2: [-75, 60], 3: [75, 60], 4: [-75, 0], 5: [75, 0], 6: [-75, -60], 7: [75, -60], 8: [0, -125] };
  const SCHOOL_KIND = { 1: "small", 2: "small", 3: "small", 4: "major", 5: "major", 6: "small", 7: "small", 8: "key" };
  const SCHOOL_TIERS = [2, 4, 6, 8];
  const SCHOOLS = {
    knight: [
      { id: "wall", name: CT.school.wall.name, icon: "🛡️", desc: CT.school.wall.desc, nodes: [
        ["ผิวเหล็ก", [["armour", 40]]], ["ร่างยักษ์", [["life", 40]]], ["ทนทาน", [["allRes", 6]]], ["ไม่ยอมล้ม", [["lifePct", 10], ["armourPct", 20]]],
        ["กำแพงเดินได้", [["armourPct", 30], ["dmgTaken", -8]]], ["ผู้ทุบ", [["stunBuild", 25]]], ["แรงสะท้อน", [["atk", 8]]], ["จักรพรรดิเหล็ก", [["lifePct", 15], ["dmgTaken", -10], ["armourPct", 40], ["moveSpeed", -5]]] ] },
      { id: "tusk", name: CT.school.tusk.name, icon: "⚔️", desc: CT.school.tusk.desc, nodes: [
        ["ไฟสงคราม", [["pctDmg", 4]]], ["เลือดนักรบ", [["life", 30]]], ["คมอาวุธ", [["atk", 4]]], ["คลั่งศึก", [["atkSpeed", 10], ["pctDmg", 8]]],
        ["พลังทุบ", [["stunBuild", 40], ["atk", 8]]], ["ชำนาญบาดแผล", [["ailChance", 10]]], ["กระหายชัย", [["lifeOnKill", 3]]], ["ราชาสงคราม", [["pctDmg", 25], ["atkSpeed", 10], ["dmgTaken", 10]]] ] },
    ],
    mage: [
      { id: "agni", name: CT.school.agni.name, icon: "🔥", desc: CT.school.agni.desc, nodes: [
        ["ประกายไฟ", [["addFire", 3]]], ["บ่อมานา", [["mana", 30]]], ["จิตร้อนแรง", [["pctDmg", 4]]], ["เปลวลุกโชน", [["addFire", 6], ["ailChance", 12]]],
        ["หัวใจลาวา", [["pctDmg", 12], ["resFire", 15]]], ["ตาเหยี่ยวเพลิง", [["critChance", 3]]], ["เกราะร้อน", [["es", 20]]], ["ราชันเพลิง", [["addFire", 10], ["pctDmg", 20], ["ailChance", 15], ["lifePct", -10]]] ] },
      { id: "hima", name: CT.school.hima.name, icon: "❄️", desc: CT.school.hima.desc, nodes: [
        ["ประกายเหมันต์", [["addCold", 3]]],
        ["บ่อมานา", [["mana", 30]]],
        ["จิตเยือกเย็น", [["pctDmg", 4]]],
        ["ลมหนาว", [["addCold", 6], ["ailChance", 12]]],
        ["เกราะน้ำแข็ง", [["es", 30], ["resCold", 15]]],
        ["ตาเหมันต์", [["critChance", 3]]],
        ["ผิวเยือกแข็ง", [["allRes", 6]]],
        ["ราชันเหมันต์", [["addCold", 10], ["pctDmg", 20], ["es", 30], ["critMulti", 20]]] ] },
    ],
    archer: [
      { id: "eye", name: CT.school.eye.name, icon: "🎯", desc: CT.school.eye.desc, nodes: [
        ["ก้าวพริ้ว", [["evasion", 30]]], ["สายตาเฉียบ", [["critChance", 2]]], ["เท้าเบา", [["moveSpeed", 3]]], ["ยิงจุดตาย", [["critChance", 5], ["critMulti", 25]]],
        ["ร่างล่องหน", [["evasionPct", 30], ["moveSpeed", 4]]], ["มือไว", [["atkSpeed", 4]]], ["ลูกธนูคม", [["atk", 4]]], ["ราชาแห่งสายตา", [["critMulti", 45], ["critChance", 6], ["evasionPct", 40], ["armourPct", -50]]] ] },
      { id: "venom", name: CT.school.venom.name, icon: "☠️", desc: CT.school.venom.desc, nodes: [
        ["ยาพิษอ่อน", [["ailChance", 6]]],
        ["มือไว", [["atkSpeed", 3]]],
        ["ลูกธนูคม", [["atk", 3]]],
        ["พิษแผ่ซ่าน", [["ailChance", 15], ["pctDmg", 6]]],
        ["ยิงรัว", [["atkSpeed", 8], ["atk", 4]]],
        ["ฟื้นจากพิษ", [["lifeOnKill", 2]]],
        ["เท้าเบา", [["moveSpeed", 3]]],
        ["ราชันพิษ", [["ailChance", 25], ["atkSpeed", 10], ["pctDmg", 20], ["lifeOnKill", 4]]] ] },
    ],
    rogue: [
      { id: "reaper", name: CT.school.reaper.name, icon: "🗡️", desc: CT.school.reaper.desc, nodes: [
        ["แทงจุดตาย", [["critMulti", 8]]], ["ย่องเงียบ", [["evasion", 20]]], ["ข้อมือพลิ้ว", [["atkSpeed", 3]]], ["ปลิดชีพ", [["critMulti", 30], ["atkSpeed", 6]]],
        ["คมเฉียบ", [["critChance", 5], ["pctDmg", 8]]], ["เท้าไร้เสียง", [["moveSpeed", 3]]], ["ใบมีดคม", [["atk", 4]]], ["ราชันนักฆ่า", [["critMulti", 60], ["critChance", 5], ["lifePct", -15]]] ] },
      { id: "dance", name: CT.school.dance.name, icon: "🌑", desc: CT.school.dance.desc, nodes: [
        ["ก้าวเงา", [["evasion", 25]]],
        ["เท้าเบา", [["moveSpeed", 3]]],
        ["ข้อมือพลิ้ว", [["atkSpeed", 3]]],
        ["ร่ายรำ", [["evasionPct", 25], ["moveSpeed", 4]]],
        ["แทงสายฟ้า", [["critChance", 5], ["atkSpeed", 6]]],
        ["ตาเฉียบ", [["critChance", 2]]],
        ["ใบมีดเงา", [["atk", 4]]],
        ["ราชาแห่งการรำดาบ", [["evasionPct", 35], ["moveSpeed", 10], ["critChance", 6], ["atkSpeed", 10]]] ] },
    ],
  };
  const SCHOOL_BY_ID = {}; Object.entries(SCHOOLS).forEach(([c, l]) => l.forEach((a) => { a.cls = c; SCHOOL_BY_ID[a.id] = a; }));
  function schoolPoints(bestTier) { return 2 * SCHOOL_TIERS.filter((x) => x <= (bestTier || 0)).length; }
  // state = { pick: id|null, nodes: [1..8] } ; โนด 1 เลือกได้เลย ที่เหลือต้องติดกับโนดที่เลือกแล้ว
  function schoolCanAlloc(state, n, cls) {
    const a = state && SCHOOL_BY_ID[state.pick]; if (!a || a.cls !== cls || !SCHOOL_LINKS[n] || (state.nodes || []).includes(n)) return false;
    return n === 1 || SCHOOL_LINKS[n].some((l) => state.nodes.includes(l));
  }
  function schoolCanRefund(state, n) {
    const ns = (state.nodes || []).filter((x) => x !== n); if (!(state.nodes || []).includes(n)) return false;
    if (!ns.length) return true; if (!ns.includes(1)) return false;
    const seen = new Set([1]), q = [1]; while (q.length) { const c = q.pop(); SCHOOL_LINKS[c].forEach((l) => { if (ns.includes(l) && !seen.has(l)) { seen.add(l); q.push(l); } }); }
    return seen.size === ns.length;
  }
  function applySchool(t, state, cls) {
    const a = state && SCHOOL_BY_ID[state.pick]; if (!a || a.cls !== cls) return t;
    (state.nodes || []).forEach((n) => { const d = a.nodes[n - 1]; if (d) d[1].forEach(([s, v]) => addStat(t, s, v)); });
    return t;
  }

  // ---------- ความรู้สึกตอนกด (G3b) — ปรับที่ตารางนี้ที่เดียว ----------
  // เวลาเป็น ms · ระยะเป็นช่องกริด (px = พิกเซลโลก) · ท่าใน G7 ต้องทำตามเวลานี้: ง้าง 1–2 เฟรม → ดาเมจ → ท่าเก็บที่ตัดได้
  const FEEL = {
    BUFFER_MS: 140,  // กดก่อนพร้อมได้นานสุดเท่านี้ (ยาวกว่า 150 ตัวละครจะทำท่าเองหลังปล่อยปุ่ม)
    HOLD_MS: 120,    // กดปุ่มโจมตีค้างบนจอสัมผัส: ตีซ้ำทุกเท่านี้
    WALK: { speed: 2.4, up: 18, down: 22, dtMax: 100 }, // speed = px ต่อ 1/60 วิ · up/down = ค่าเวลา (tau) ออกตัว/หยุด: ถึง 90% ใน 2.3 tau
    PUSH_MS: 51,     // แรงผลักตอนโดนตีจางลง (tau)
    ROLL: { px: 96, ms: 220, lock: 140, invuln: 380, cd: 900 }, // lock = ช่วงที่ทำอย่างอื่นไม่ได้ ต้องไม่เกิน BUFFER_MS
    ATK_CD: { knight: 460, mage: 460, archer: 460, rogue: 340 },
    ATK_HIT: { knight: 60, mage: 65, archer: 60, rogue: 40 },   // กด → ดาเมจ
    ATK_RANGE: { knight: 1.3, mage: 2.4, archer: 2.6, rogue: 1.3 },
    SKILL_HIT: { cleave: 100, bash: 80, slam: 100, projectile: 100, ice: 90, meteor: 520, multishot: 80, power: 100, rain: 180, dash: 100, execute: 100, poison: 70, warcry: 60, heal: 60, focus: 60, smoke: 60 },
    BIG: ["meteor", "rain"],    // ท่าใหญ่ ดาเมจช้ากว่า 120 ms ได้ แต่เอฟเฟกต์เริ่มทันที
    ANIM: { start: 3, hit: 5, count: 8, tail: 50 }, // เริ่มที่เฟรมง้างสุด → เฟรมปะทะตรงเวลาดาเมจ → ท่าเก็บเฟรมละ tail
    DASH: { ms: 80, back: 380, backMs: 220, air: 1.6 }, // สกิลพุ่งแทง: ถึงเป้าใน ms → อีก back ถอยกลับ (ขยับเองก่อน = ไม่ถอย)
    LUNGE: { range: 0.9, stop: 1.0, ms: 50 },       // เป้าเกินระยะไม่เกิน range → พุ่งไปหยุดห่างเป้า stop
    AIR: { dist: 2.2, r: 0.9 },                     // ยิง/ร่ายไม่มีเป้า: ไปข้างหน้า dist โดนตัวที่อยู่ในรัศมี r ของปลายทาง
    HITSTOP: { hit: 40, crit: 60, kill: 70 },       // ค้างเฉพาะมอนที่โดน
    RING: 90.5,      // กว้างของวงเตือนต่อรัศมี 1 ช่อง (√2 × TILE_W) = เท่าวงที่โดนจริง
  };
  // ความเร็ว v วิ่งเข้าหา target ในเวลา dt (tau = ค่าเวลา) → {v ใหม่, d ระยะที่ได้} · คิดแบบสูตรปิด ผลจึงไม่ขึ้นกับ FPS
  function walkStep(v, target, dt, tau) {
    const k = Math.exp(-dt / tau), F = 1000 / 60;
    return { v: target + (v - target) * k, d: (target * dt + (v - target) * tau * (1 - k)) / F };
  }

  const api = {
    FEEL, walkStep,
    RARITY, SLOTS, SLOT_ORDER, BASES, BASE_BY_ID, AFFIXES, UNIQUES, STONES, STONE_ORDER, STONE_PRICE, stonePrice, STAT_TEXT, FLASK_DEFS, MON_MODS,
    RES_CAP, BAG_SIZE, TIER_ILVL, ES_DELAY_MS, STUN_MS, CRUSH_MULT,
    setRng, makeItem, makeUnique, rollAffixes, addAffix, rollDrop, applyStone, refreshName,
    sumStats, effRes, physReduction, evadeChance, mitigate, takeHit, esRecharge, emptyStats,
    newFlasks, flaskGain, flaskUse, rollMonsterRarity, monsterDamageType, stunBuildUp,
    AIL, rollAilments, freezeStep,
    PATH_TREE, PATH_START_ANGLE, pathPoints, pathSet, canAllocate, canRefund, applyPaths,
    SCHOOLS, SCHOOL_BY_ID, SCHOOL_LINKS, SCHOOL_POS, SCHOOL_KIND, SCHOOL_TIERS, schoolPoints, schoolCanAlloc, schoolCanRefund, applySchool,
    SCROLL_MODS, SCROLL_MAX_TIER, SCROLL_BAG_MAX, BOSS_KITS, scrollModText, rollScroll, scrollAggregate, rollScrollDrop, farRewardMul, xpForLevel, isNightHour, nightMods, pickChestSpots, weatherMods, weatherNote, shouldFlee, bossPhase, separation, ENRAGE,
    YANT_SKILL, YANT_SKILL_ORDER, YANT_SKILL_TAGS, yantSkillTags, yantSkillFits, AFFINITY_BONUS, WEAPON_AFFINITY, weaponAffinity, affinityWeapons, yantSkillSlots, yantSkillAggregate, YANT_SKILL_MAX_LV, yantSkillClampLv, yantSkillScale, mergeYantSkills, yantSkillSellPrice, rollYantSkillDrop,
    TIER_MULT, AFFIX_BY_ID, sellPrice, fmtMod, describe, canEquip, bestSlot, tierFor, tierLabel, itemMods,
    YANT_SLOT_MAX, YANT_ELEM, YANT_ELEM_ORDER, YANT_TIER_NAME, yantElemParse, yantElemName, yantElemIcon, yantElemMod, yantSlotMax, yantSlotCount, yantSlotMods, rollYantSlots, carveCost, carveYantSlot, setYantElem, weakestYantSlot, rollYantElemDrop,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgCore = api;
})(typeof window !== "undefined" ? window : globalThis);
