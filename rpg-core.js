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
    magic:  { name: CT.rarity.magic,     color: "#8888ff", maxAff: 3, mult: 3 },
    rare:   { name: CT.rarity.rare,   color: "#ffe066", maxAff: 4, mult: 10 },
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
  const AFF_MAX = 4, AFF_SIDE = 2;           // ค่าเสริมสูงสุดต่อชิ้น / ต่อฝั่ง (prefix, suffix) · ของ 5–6 ค่าจากเซฟเก่าคงไว้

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
    { id: "u_inferno", base: "sword", name: CT.unique.u_inferno, minIlvl: 12, elem: "fire", mods: [["atk", 18, 24], ["pctDmg", 25, 35], ["addFire", 8, 12], ["resFire", 20, 30], ["resCold", -20, -20]] },
    { id: "u_frost", base: "helm_es", name: CT.unique.u_frost, minIlvl: 12, mods: [["es", 40, 55], ["resCold", 30, 40], ["mana", 25, 35], ["resFire", -15, -15]] },
    { id: "u_bulwark", base: "body_ar", name: CT.unique.u_bulwark, minIlvl: 16, mods: [["armour", 90, 120], ["life", 50, 70], ["allRes", 8, 12], ["moveSpeed", -8, -8]] },
    { id: "u_gale", base: "boots_ev", name: CT.unique.u_gale, minIlvl: 14, mods: [["moveSpeed", 20, 28], ["evasion", 60, 80], ["resLightning", 25, 35]] },
    { id: "u_ring", base: "ring_ruby", name: CT.unique.u_ring, minIlvl: 10, mods: [["pctDmg", 15, 22], ["critChance", 6, 9], ["lifeOnKill", 4, 6]] },
    { id: "u_belt", base: "belt_leather", name: CT.unique.u_belt, minIlvl: 8, mods: [["life", 45, 60], ["lifeRegen", 3, 5], ["flaskCharge", 15, 25]] },
  ];

  // ---------- หินหลอม (เคอร์เรนซี) ----------
  // กติกา: docs/rpg-design.md 3.2 · ปลุก/เติม = เปิดข้อเสนอ 3 ค่าให้เลือก 1 · ถอด = ได้เศษ · ฝัง = ใส่เศษ
  const STONES = {
    awaken: { name: CT.stone.awaken.name, icon: "🔹", desc: CT.stone.awaken.desc, w: 100 },
    fill: { name: CT.stone.fill.name, icon: "🔸", desc: CT.stone.fill.desc, w: 55 },
    strip: { name: CT.stone.strip.name, icon: "❌", desc: CT.stone.strip.desc, w: 12 },
    embed: { name: CT.stone.embed.name, icon: "💠", desc: CT.stone.embed.desc, w: 8 },
  };
  const STONE_ORDER = Object.keys(STONES);
  // ราคาหินในร้าน (ทอง): ทองเป็นทางลัดซื้อของคราฟต์ แต่แพงกว่าการดรอปมาก ให้ทองมีที่ใช้ตลอดเกม
  const STONE_PRICE = { awaken: 40, fill: 120, strip: 400, embed: 600 }; // ปรับจากการจำลอง (docs 3.2 ข้อ 8)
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
  function tierLabel(idx) { return RT("c.tier", { n: 5 - idx }); }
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
      && (a.type === "prefix" ? pre < AFF_SIDE : suf < AFF_SIDE));
  }
  // สุ่มค่าเสริมหนึ่งตัวจากรายการที่ติดได้ (เทียร์ถ่วงไปทางต่ำ T1 หายากกว่า)
  function rollAffix(it, list) {
    const a = pickW(list, (x) => x.w); if (!a) return null;
    const idx = tierFor(it.ilvl), pool = []; for (let i = 0; i <= idx; i++) pool.push(i);
    const t = pickW(pool, (i) => Math.pow(0.6, idx - i));
    return { id: a.id, stat: a.stat, tier: t, v: rollValue(a, t) };
  }
  function addAffix(it) {
    if (it.aff.length >= RARITY[it.rarity].maxAff) return false;
    const a = rollAffix(it, candidateAffixes(it)); if (!a) return false;
    it.aff.push(a);
    return true;
  }
  function setRarity(it, rarity) { it.rarity = rarity; }
  function refreshName(it) {
    const base = BASE_BY_ID[it.base];
    it.icon = base.icon;
    if (it.rarity === "unique") { const u = UNIQUES.find((x) => x.id === it.uniqueId); if (u) it.name = u.name; return; }
    const pre = it.aff.find((a) => AFFIX_BY_ID[a.id].type === "prefix"), suf = it.aff.find((a) => AFFIX_BY_ID[a.id].type === "suffix");
    if (it.rarity === "magic") it.name = `${pre ? AFFIX_BY_ID[pre.id].name + " " : ""}${base.name}${suf ? " " + AFFIX_BY_ID[suf.id].name : ""}`;
    else if (it.rarity === "rare") { const h = hash(it.id), a = CT.rare.a[h % CT.rare.a.length], b = CT.rare.b[(h >>> 3) % CT.rare.b.length]; it.name = RC.lang() === "en" ? `${a} ${b} ${base.name}` : `${base.name} ${b}${a}`; } // ลำดับใน rare ห้ามสลับ: ชื่อผูกกับ id ของชิ้น
    else { const g = NAMED[it.gid]; it.name = g ? g.name : base.name; if (g) it.icon = g.icon; }
  }
  const itemName = (it) => it.name + (it.upg ? " +" + it.upg : "");
  function hash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  function rollAffixes(it, n) { for (let i = 0; i < n; i++) addAffix(it); refreshName(it); return it; }
  function makeUnique(def, ilvl) {
    const base = BASE_BY_ID[def.base];
    const it = makeItem(def.base, Math.max(ilvl, def.minIlvl), "normal");
    it.rarity = "unique"; it.name = def.name; it.uniqueId = def.id; if (def.elem) it.elem = def.elem;
    it.aff = def.mods.map(([stat, lo, hi]) => ({ id: "u:" + stat, stat, tier: 4, v: ri(lo, hi), unique: true }));
    if (base.slot === "weapon") { const i = it.aff.findIndex((a) => a.stat === "atk"); if (i >= 0) { it.atk += it.aff[i].v; it.aff.splice(i, 1); } }
    return it;
  }
  // ของที่ดรอปในเขตธาตุ: อาวุธกับเกราะตัวมีโอกาสได้ธาตุของเขต · ชิ้นที่มีธาตุประจำตัวคงเดิม
  function rollElem(it, elem) {
    if (elemName(elem) && !it.elem && ELEM_SLOTS.includes(it.slot) && rng() < BALANCE.elem.drop) it.elem = elem;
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
        if (r2 < wRare) { it.rarity = "rare"; rollAffixes(it, AFF_MAX); }
        else if (r2 < wRare + wMagic) { it.rarity = "magic"; rollAffixes(it, ri(1, 2)); }
        out.push(it);
      }
    }
    // เคอร์เรนซี
    const cCh = [0.12, 0.35, 0.8, 2.5][mk] * Math.min(2, rarBonus);
    let n = Math.floor(cCh) + (rng() < cCh - Math.floor(cCh) ? 1 : 0);
    const cur = {};
    for (let i = 0; i < n; i++) { const k = pickW(STONE_ORDER, (x) => STONES[x].w); cur[k] = (cur[k] || 0) + 1; }
    return { items: out, stones: cur, yants: rollYantDrop(o.mon || "normal", ilvl, rarBonus) };
  }

  // ---------- คราฟต์ ----------
  const fail = (key, p) => ({ ok: false, msg: RT(key, p) });
  // หินนี้ใช้กับไอเทมนี้ได้ไหม (ไม่แก้อะไร) → {ok, msg = เหตุผล}
  function stoneCheck(stone, it) {
    if (!it) return fail("c.noItem");
    if (!STONES[stone]) return fail("c.unknownStone");
    if (it.locked) return fail("c.locked");
    if (it.rarity === "unique") return fail("c.notRelic");
    if (it.offer) return fail("c.hasOffer");
    if (stone === "strip") return it.aff.length ? { ok: true } : fail("c.noAffixRemove");
    if (stone === "awaken" && it.rarity !== "normal") return fail("c.needNormal");
    if (stone === "fill" && it.rarity === "normal") return fail("c.needMagicRare");
    if (it.aff.length >= AFF_MAX) return fail("c.affixFull");
    return candidateAffixes(it).length ? { ok: true } : fail("c.noAffixAdd");
  }
  function setRarityByAff(it) { it.rarity = !it.aff.length ? "normal" : it.aff.length < AFF_MAX ? "magic" : "rare"; refreshName(it); }
  // ใช้หิน: ปลุก/เติม → it.offer (arg ไม่ใช้) · ถอด → arg = ลำดับค่าที่ถอด · ฝัง → arg = รหัสเศษ "a_life:3" · shards แก้ตรงๆ · ok = ผู้เรียกหักหิน 1 ก้อน
  function applyStone(stone, it, arg, shards) {
    const c = stoneCheck(stone, it); if (!c.ok) return c;
    if (stone === "awaken" || stone === "fill") {
      const pool = candidateAffixes(it); it.offer = [];
      while (it.offer.length < 3 && pool.length) { const a = rollAffix(it, pool); it.offer.push(a); pool.splice(pool.findIndex((x) => x.id === a.id), 1); }
      return { ok: true, offer: true, msg: STONES[stone].name };
    }
    if (stone === "strip") {
      const a = it.aff[arg]; if (!a) return fail("c.badAffix");
      const key = a.id + ":" + a.tier; if ((shards[key] || 0) >= SHARD_MAX) return fail("c.shardFull");
      it.aff.splice(arg, 1); shards[key] = (shards[key] || 0) + 1; setRarityByAff(it);
      return { ok: true, shard: key, msg: RT("c.stripped", { p1: shardName(key) }) };
    }
    const e = embedCheck(it, arg); if (!e.ok) return e;
    if (!(shards[arg] > 0)) return fail("c.noShard");
    if (!--shards[arg]) delete shards[arg];
    const d = AFFIX_BY_ID[e.id]; it.aff.push({ id: d.id, stat: d.stat, tier: e.tier, v: rollValue(d, e.tier) }); setRarityByAff(it);
    return { ok: true, msg: RT("c.embedded", { p1: shardName(d.id + ":" + e.tier) }) };
  }
  // เศษนี้ฝังลงไอเทมนี้ได้ไหม → tier ที่จะได้จริง (lowered = ลดเพราะระดับไอเทมไม่ถึง)
  function embedCheck(it, key) {
    const c = stoneCheck("embed", it), s = shardParse(key); if (!c.ok) return c;
    if (!s) return fail("c.noShard");
    if (!candidateAffixes(it).some((a) => a.id === s.id)) return fail("c.shardNoFit");
    const tier = Math.min(s.tier, tierFor(it.ilvl));
    return { ok: true, id: s.id, tier, lowered: tier < s.tier };
  }
  function takeOffer(it, i) {
    const a = it && Array.isArray(it.offer) && it.offer[i]; if (!a) return fail("c.badAffix");
    it.aff.push(a); delete it.offer; setRarityByAff(it);
    return { ok: true, msg: fmtMod(a.stat, a.v) };
  }
  const SHARD_MAX = 99;
  function shardParse(key) { const m = /^([a-z_]+):([0-4])$/.exec(String(key)); return m && AFFIX_BY_ID[m[1]] ? { id: m[1], tier: Number(m[2]) } : null; }
  function shardRange(key) { const s = shardParse(key), d = AFFIX_BY_ID[s.id], v = (x) => Math.max(1, Math.round(x * TIER_MULT[s.tier])); return [v(d.range[0]), v(d.range[1])]; }
  function shardName(key) { const s = shardParse(key); return fmtMod(AFFIX_BY_ID[s.id].stat, shardRange(key).join("–")) + " " + tierLabel(s.tier); }
  const shardPrice = (key) => 10 * (shardParse(key).tier + 1);

  // ---------- ตีบวก (docs 3.3) ----------
  const UPG_MAX = 5, UPG_MATS = [{ naga: 4 }, { pret: 5 }, { hera: 6 }, { kumbhan: 6 }, { kochasi: 5, core: 1 }];
  const upVal = (v, it) => Math.round(v * (1 + 0.08 * (it.upg || 0)));
  const canUpgrade = (it) => !!it && !!(it.atk || Object.keys(it.def || {}).length);
  function upgradeCost(lv) { return { gold: Math.round(25 * Math.pow(lv + 1, 1.5)), mats: UPG_MATS[lv] }; }

  // ---------- อุปกรณ์มีชื่อของร้าน/ช่าง (docs 3.3) ----------
  const NAMED = {
    wood_sword: { base: "sword", ilvl: 1, icon: "🗡️" }, iron_sword: { base: "sword", ilvl: 1, icon: "⚔️" }, steel_sword: { base: "sword", ilvl: 2, icon: "🔪" },
    fang_blade: { base: "sword", ilvl: 4, icon: "🗡️", imp: ["critChance", 5], craft: { gold: 150, mats: { kumbhan: 8, core: 1 } } },
    bone_axe: { base: "axe", ilvl: 4, icon: "🪓", imp: ["stunBuild", 25], craft: { gold: 220, mats: { pret: 10, core: 1 } } },
    legend_blade: { base: "sword", ilvl: 9, icon: "🏆", imp: ["pctDmg", 10] },
    soul_blade: { base: "sword", ilvl: 13, icon: "⚔️", imp: ["lifeOnKill", 6], craft: { gold: 600, mats: { soul: 12, core: 2 } } },
    crystal_blade: { base: "sword", ilvl: 16, icon: "🔷", imp: ["pctDmg", 12], craft: { gold: 900, mats: { crystal: 15, soul: 6, core: 3 } } },
    cloth: { base: "body_ar", ilvl: 1, icon: "👕" }, leather: { base: "body_ar", ilvl: 1, icon: "🥋", imp: ["life", 20] }, chain: { base: "body_ar", ilvl: 4, icon: "🛡️", imp: ["life", 50] },
    web_armor: { base: "body_ar", ilvl: 6, icon: "🕸️", imp: ["life", 75], craft: { gold: 150, mats: { hera: 10, core: 1 } } },
    plate: { base: "body_ar", ilvl: 9, icon: "🌟", imp: ["life", 100] },
    bear_armor: { base: "body_ar", ilvl: 10, icon: "🐻", imp: ["life", 120], craft: { gold: 320, mats: { kochasi: 8, core: 2 } } },
    soul_plate: { base: "body_ar", ilvl: 13, icon: "👑", imp: ["life", 160], craft: { gold: 650, mats: { soul: 12, core: 3 } } },
    crystal_plate: { base: "body_ar", ilvl: 16, icon: "💎", imp: ["life", 190], craft: { gold: 950, mats: { crystal: 15, soul: 6, core: 3 } } },
  };
  Object.keys(NAMED).forEach((id) => { NAMED[id].id = id; NAMED[id].name = CT.weapon[id] || CT.armor[id]; });
  function makeNamed(gid, level) {
    const g = NAMED[gid], it = makeItem(g.base, Math.max(g.ilvl, level || 1), "normal");
    it.gid = gid; if (g.imp) it.imp = { stat: g.imp[0], v: g.imp[1] }; refreshName(it);
    return it;
  }
  const SHOP_BASES = ["sword", "axe", "staff", "bow", "dagger", "body_ar", "body_ev", "body_es"];
  const basePrice = (id, ilvl) => (BASE_BY_ID[id].slot === "weapon" ? 25 + 12 * ilvl : 20 + 10 * ilvl);

  // ---------- รวมค่าสถานะจากของที่สวมอยู่ ----------
  function addStat(t, stat, v) {
    if (stat === "allRes") { t.resFire += v; t.resCold += v; t.resLightning += v; return; }
    t[stat] = (t[stat] || 0) + v;
  }
  function emptyStats() {
    return { life: 0, mana: 0, es: 0, armour: 0, evasion: 0, atk: 0, pctDmg: 0, atkSpeed: 0, critChance: 0, critMulti: 0,
      resFire: 0, resCold: 0, resLightning: 0, resVenom: 0, moveSpeed: 0, lifeRegen: 0, manaRegen: 0, lifeOnKill: 0, rarity: 0, flaskCharge: 0, stunBuild: 0, addFire: 0, addCold: 0, addLight: 0, ailChance: 0, lifePct: 0, armourPct: 0, evasionPct: 0, esPct: 0, dmgTaken: 0, cdr: 0 };
  }
  function itemMods(it) {
    const mods = [];
    if (it.imp) mods.push([it.imp.stat, it.imp.v]);
    it.aff.forEach((a) => mods.push([a.stat, a.v]));
    const y = it.yant && yantElemMod(it.yant, it.slot); if (y) mods.push(y);
    return mods;
  }
  function sumStats(equipped) {
    const t = emptyStats();
    Object.values(equipped || {}).forEach((it) => {
      if (!it) return;
      t.atk += upVal(it.atk || 0, it);
      Object.entries(it.def || {}).forEach(([k, v]) => (t[k] += upVal(v, it)));
      itemMods(it).forEach(([s, v]) => addStat(t, s, v));
    });
    return t;
  }
  // ค่าต้านทานที่ใช้จริง (ติดเพดาน 75%, ต่ำสุด -100)
  function effRes(stats, type) {
    const v = stats["res" + type[0].toUpperCase() + type.slice(1)] || 0;
    return Math.max(-100, Math.min(RES_CAP, v));
  }

  // ---------- ธาตุ (docs/rpg-ten-cities.md หัวข้อ 5): คูณหลังดาเมจ 5 ช่องทางเดิม ----------
  // ค่า = ธาตุตรงข้าม · โจมตีใช้ธาตุของอาวุธ รับใช้ธาตุของเกราะตัว · ไม่มีธาตุหรือไม่รู้จัก = ×1
  const ELEMENTS = { earth: "wind", water: "fire", wind: "earth", fire: "water", lightning: "rock", rock: "lightning", dark: "light", light: "dark", machine: "wood", wood: "machine" };
  const ELEM_ORDER = Object.keys(ELEMENTS), ELEM_SLOTS = ["weapon", "body"];
  const elemOpp = (e) => (ELEM_ORDER.includes(e) ? ELEMENTS[e] : null);
  const elemName = (e) => (ELEM_ORDER.includes(e) ? CT.elem[e] : "");
  function elemMul(atk, def) {
    if (!elemOpp(atk) || !elemOpp(def)) return 1;
    return atk === def ? BALANCE.elem.same : elemOpp(atk) === def ? BALANCE.elem.opp : 1;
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
  // ทองที่เสียตอนตาย (docs/rpg-design.md หัวข้อ 2) · มีเพดานตามเลเวล ไม่ให้คนรวยเสียเป็นหมื่น
  const DEATH = { gold: 0.1, cap: 300, capPerLevel: 40 };
  function deathLoss(gold, level) { return Math.min(Math.floor(gold * DEATH.gold), DEATH.cap + DEATH.capPerLevel * level); }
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

  // ================= ยันต์ (docs 3.1) =================
  // ไอเทม 5 ชิ้นมีช่องเดียว: item.yant = "ye_fire:1" (ธาตุ → ค่าของชิ้นนั้น) | "ys_echo:0" (วิชา → ทุกสกิลที่แท็กตรง) | null · กระเป๋า yants = {รหัส: จำนวน}
  const YANT_SLOTS = ["weapon", "body", "helm", "gloves", "boots"];
  const YANT_TIER_MULT = [1, 1.6, 2.4], YS_TIER_MULT = [1, 1.4, 1.8], YANT_TIER_NAME = CT.yantTier;
  const YANT_ELEM = {
    ye_fire:  { name: CT.yantElem.ye_fire,       icon: "🔥", w: 20, weapon: ["addFire", 2],     armour: ["resFire", 8] },
    ye_cold:  { name: CT.yantElem.ye_cold,  icon: "❄️", w: 20, weapon: ["addCold", 2],     armour: ["resCold", 8] },
    ye_light: { name: CT.yantElem.ye_light,   icon: "⚡", w: 20, weapon: ["addLight", 2],    armour: ["resLightning", 8] },
    ye_might: { name: CT.yantElem.ye_might,    icon: "💪", w: 16, weapon: ["pctDmg", 6],      armour: ["life", 12] },
    ye_leech: { name: CT.yantElem.ye_leech, icon: "🩸", w: 12, weapon: ["lifeOnKill", 2],  armour: ["lifeRegen", 1] },
    ye_wind:  { name: CT.yantElem.ye_wind,       icon: "🌪️", w: 14, weapon: ["atkSpeed", 4],    armour: ["moveSpeed", 4] },
  };
  const YANT_ELEM_ORDER = Object.keys(YANT_ELEM);
  function yantParse(id) { const m = /^([a-z_]+):([0-2])$/.exec(String(id == null ? "" : id)); return m && (YANT_ELEM[m[1]] || YANT_SKILL[m[1]]) ? { key: m[1], tier: Number(m[2]), def: YANT_ELEM[m[1]] || YANT_SKILL[m[1]], skill: !!YANT_SKILL[m[1]] } : null; }
  function yantName(id) { const r = yantParse(id); return r ? (RC.lang() === "en" ? YANT_TIER_NAME[r.tier] + " " + r.def.name : r.def.name + " " + YANT_TIER_NAME[r.tier]) : "?"; }
  function yantIcon(id) { const r = yantParse(id); return r ? r.def.icon : "◆"; }
  const hasYantSlot = (it) => !!it && YANT_SLOTS.includes(it.slot);
  // ค่าที่ยันต์ธาตุให้ตามสล็อตของไอเทม → [stat, ค่า] หรือ null
  function yantElemMod(id, slot) {
    const r = yantParse(id); if (!r || r.skill || !YANT_SLOTS.includes(slot)) return null;
    const d = r.def[slot === "weapon" ? "weapon" : "armour"];
    return [d[0], Math.max(1, Math.round(d[1] * YANT_TIER_MULT[r.tier]))];
  }
  const yantGive = (yants, id, n) => { yants[id] = (yants[id] || 0) + (n || 1); };
  const yantTake = (yants, id, n) => { if ((yants[id] || 0) < (n || 1)) return false; yants[id] -= n || 1; if (!yants[id]) delete yants[id]; return true; };
  // ใส่/ถอดยันต์ (id = null คือถอด) ฟรีเสมอ ของเดิมกลับเข้ากระเป๋ายันต์
  function setYant(it, id, yants) {
    if (!hasYantSlot(it)) return fail("c.noSlot");
    if (id != null && !yantParse(id)) return fail("c.badYant");
    if (id != null && !yantTake(yants, id)) return fail("c.noYant");
    if (it.yant) yantGive(yants, it.yant);
    it.yant = id || null;
    return { ok: true, msg: id ? RT("c.yantPlaced", { p1: yantName(id) }) : RT("c.yantRemoved") };
  }
  const YANT_MERGE = 3;
  function mergeYant(yants, id) {
    const r = yantParse(id); if (!r) return fail("c.badYant");
    if (r.tier >= 2) return fail("c.yantMaxed");
    if (!yantTake(yants, id, YANT_MERGE)) return fail("c.needThree");
    const up = r.key + ":" + (r.tier + 1); yantGive(yants, up);
    return { ok: true, id: up, msg: RT("c.yantMerged", { p1: yantName(up) }) };
  }
  const yantSort = (ids) => { const o = [...YANT_ELEM_ORDER, ...YANT_SKILL_ORDER], i = (id) => o.indexOf(yantParse(id).key) * 3 + yantParse(id).tier; return ids.filter(yantParse).sort((a, b) => i(a) - i(b)); };
  // ข้อความผลของยันต์เมื่ออยู่ในช่องนี้
  function yantEffect(id, slot) { const m = yantElemMod(id, slot); return m ? fmtMod(m[0], m[1]) : yantSkillDesc(id); }
  const yantBuyPrice = (id) => (yantParse(id).skill ? 200 : 150); // ฤๅษีขายเฉพาะระดับเล็ก
  const yantSellPrice = (id) => [25, 75, 225][yantParse(id).tier];
  // ยันต์วิชาที่สวมอยู่ → รหัสที่มีผล (ชนิดเดียวกันไม่ซ้อน ใช้ตัวระดับสูงสุด)
  function equippedSkillYants(eq) {
    const best = {};
    Object.values(eq || {}).forEach((it) => { const r = it && hasYantSlot(it) && yantParse(it.yant); if (r && r.skill && !(best[r.key] >= r.tier)) best[r.key] = r.tier; });
    return Object.keys(best).map((k) => k + ":" + best[k]);
  }
  // ดรอปยันต์ → {"ye_fire:0": 1} หรือ {} · เฉพาะมอนหายาก/บอส
  const YANT_DROP = { elem: { rare: 0.18, boss: 1 }, skill: { rare: 0.22, boss: 1 } };
  function rollYantDrop(mon, ilvl, rarBonus) {
    const out = {}, boss = mon === "boss", L = ilvl + (boss ? 6 : 0), tw = L < 12 ? [1, 0, 0] : L < 25 ? [0.75, 0.25, 0] : [0.5, 0.38, 0.12];
    [[YANT_DROP.elem, YANT_ELEM, YANT_ELEM_ORDER], [YANT_DROP.skill, YANT_SKILL, YANT_SKILL_ORDER]].forEach(([ch, defs, order]) => {
      const c = ch[mon] || 0; if (!c || rng() >= Math.min(1, c * Math.min(2, rarBonus || 1))) return;
      for (let n = boss && rng() < 0.5 ? 2 : 1; n > 0; n--) yantGive(out, pickW(order, (k) => defs[k].w) + ":" + pickW([0, 1, 2], (t) => tw[t]));
    });
    return out;
  }

  // ---------- ราคาขาย / ฟังก์ชันช่วย ----------
  function sellPrice(it) { return Math.max(1, Math.round((2 + it.ilvl * 1.5) * RARITY[it.rarity].mult * 0.5 + it.aff.length * it.ilvl * 0.8)); }
  // ของในกระเป๋าที่ปุ่ม "ขายรวด" ขายได้ · เว้นชิ้นที่ล็อกไว้ (keep) ตีบวกแล้ว ของมีชื่อ และชิ้นที่มีข้อเสนอค้าง · ของวิเศษต้องขายทีละชิ้นเสมอ
  const BULK_RARITY = ["normal", "magic", "rare"];
  function bulkList(inv, rarity) { return BULK_RARITY.includes(rarity) ? inv.filter((it) => it.rarity === rarity && !it.keep && !it.upg && !it.gid && !it.offer) : []; }
  function fmtMod(stat, v) {
    const t = STAT_TEXT[stat] || stat; const s = String(v).replace("-", ""); // v เป็นช่วง "3–6" ได้ (ชื่อเศษ)
    return t.replace("+#", v < 0 ? "-" + s : "+" + s).replace("#", s);
  }
  function describe(it) {
    const lines = [];
    if (it.atk) lines.push({ t: RT("c.lineAtk", { p1: upVal(it.atk, it) }), k: "base" });
    if (it.def.armour) lines.push({ t: RT("c.lineArmour", { p1: upVal(it.def.armour, it) }), k: "base" });
    if (it.def.evasion) lines.push({ t: RT("c.lineEvasion", { p1: upVal(it.def.evasion, it) }), k: "base" });
    if (it.def.es) lines.push({ t: RT("c.lineEs", { p1: upVal(it.def.es, it) }), k: "base" });
    if (elemName(it.elem)) lines.push({ t: RT("c.lineElem", { p1: elemName(it.elem) }), k: "elem", elem: it.elem });
    if (it.imp) lines.push({ t: fmtMod(it.imp.stat, it.imp.v), k: "imp" });
    it.aff.forEach((a) => lines.push({ t: fmtMod(a.stat, a.v), k: a.unique ? "unique" : "aff", tier: a.unique ? "" : tierLabel(a.tier), bad: a.v < 0 }));
    if (it.locked) lines.push({ t: RT("c.lineLocked"), k: "cor" });
    if (hasYantSlot(it)) {
      const m = yantElemMod(it.yant, it.slot), r = yantParse(it.yant);
      lines.push(!r ? { t: RT("c.lineSlot"), k: "yantslot" } : { t: `${yantIcon(it.yant)} ${yantName(it.yant)}: ${m ? fmtMod(m[0], m[1]) : yantSkillDesc(it.yant)}`, k: "yantElem" });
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
    pull: ["dmg", "spell", "area"], wave: ["dmg", "spell", "area"],
  };
  const YANT_SKILL = {
    ys_brutal:  { name: CT.yantSkill.ys_brutal.name,       icon: "💪", w: 30, need: ["dmg"], dmg: 1.3, mp: 1.25 },
    ys_swift:   { name: CT.yantSkill.ys_swift.name,         icon: "⚡", w: 28, need: ["dmg"], dmg: 0.9, cd: 0.7 },
    ys_effic:   { name: CT.yantSkill.ys_effic.name,   icon: "🔋", w: 30, mp: 0.6, dmg: 0.95 },
    ys_bleed:   { name: CT.yantSkill.ys_bleed.name,    icon: "🩸", w: 20, need: ["attack"], bleed: 0.35, dmg: 1.05 },
    ys_echo:    { name: CT.yantSkill.ys_echo.name,    icon: "🔁", w: 10, need: ["dmg"], not: ["dash"], echo: 0.6, mp: 1.4 },
    ys_leech:   { name: CT.yantSkill.ys_leech.name,      icon: "🧛", w: 12, need: ["dmg"], leech: 0.05 },
    ys_chain:   { name: CT.yantSkill.ys_chain.name,     icon: "🔗", w: 14, need: ["dmg"], chain: 0.5, dmg: 0.9, mp: 1.2 },
    ys_multi:   { name: CT.yantSkill.ys_multi.name,       icon: "🏹", w: 12, need: ["multi"], extra: 2, dmg: 0.85, mp: 1.3 },
    ys_wide:    { name: CT.yantSkill.ys_wide.name,         icon: "⭕", w: 14, need: ["area"], area: 1.35, dmg: 0.92 },
    ys_eagle:   { name: CT.yantSkill.ys_eagle.name,     icon: "🦅", w: 16, need: ["dmg"], crit: 0.12, dmg: 1.1 },
  };
  const YANT_SKILL_ORDER = Object.keys(YANT_SKILL);
  function yantSkillTags(kind) { return YANT_SKILL_TAGS[kind] || []; }
  function yantSkillFits(id, kind) {
    const g = YANT_SKILL[id]; if (!g) return false;
    const tg = yantSkillTags(kind);
    if (g.need && !g.need.some((x) => tg.includes(x))) return false;
    if (g.not && g.not.some((x) => tg.includes(x))) return false;
    return true;
  }
  // รวมผลยันต์วิชา (ids จาก equippedSkillYants ; ข้ามชนิดที่ใช้กับสกิลนี้ไม่ได้) · ระดับสูงขึ้น: ผลดีแรงขึ้น ×YS_TIER_MULT ข้อเสียเบาลงตามสัดส่วนเดียวกัน ; ระดับใหญ่ยิงเพิ่ม +1
  // ทวีคูณ: ค่าที่ "ดี" (ดาเมจ/พื้นที่ >1, พลัง/คูลดาวน์ <1) ขยายตาม sc ; ค่าที่ "เสีย" ลดลงหาร sc
  function yantSkillMul(v, sc, goodHigh) {
    const good = goodHigh ? v > 1 : v < 1;
    if (good) return goodHigh ? 1 + (v - 1) * sc : Math.max(0.25, 1 - (1 - v) * sc);
    return 1 + (v - 1) / sc;
  }
  function yantSkillAggregate(ids, kind) {
    const a = { dmg: 1, mp: 1, cd: 1, elem: null, ail: 0, bleed: 0, echo: 0, leech: 0, stun: 0, crit: 0, chain: 0, extra: 0, area: 1, heal: 0, n: 0 };
    (ids || []).forEach((id) => {
      const r = yantParse(id); if (!r || !r.skill || !yantSkillFits(r.key, kind)) return;
      const g = r.def, sc = YS_TIER_MULT[r.tier]; a.n++;
      if (g.dmg) a.dmg *= yantSkillMul(g.dmg, sc, true); if (g.mp) a.mp *= yantSkillMul(g.mp, sc, false); if (g.cd) a.cd *= yantSkillMul(g.cd, sc, false);
      if (g.elem) a.elem = g.elem; if (g.ail) a.ail += g.ail * sc; if (g.bleed) a.bleed += g.bleed * sc;
      if (g.echo) a.echo = Math.max(a.echo, Math.min(0.95, g.echo * sc)); if (g.leech) a.leech += g.leech * sc; if (g.stun) a.stun = Math.max(a.stun, Math.round(g.stun * sc)); if (g.crit) a.crit += g.crit * sc;
      if (g.chain) a.chain = Math.max(a.chain, Math.min(0.9, g.chain * sc)); if (g.extra) a.extra += g.extra + (r.tier === 2 ? 1 : 0); if (g.area) a.area *= yantSkillMul(g.area, sc, true); if (g.heal) a.heal += g.heal * sc;
    });
    return a;
  }
  // ข้อความผลของยันต์วิชาตามระดับจริง (ตัวเลขจากสูตรเดียวกับที่ใช้คำนวณ)
  function yantSkillDesc(id) {
    const r = yantParse(id), g = r.def, sc = YS_TIER_MULT[r.tier], out = [], pct = (v) => (v > 0 ? "+" : "−") + Math.abs(v) + "%", P = (v) => Math.round(v * 100);
    const add = (k, v) => out.push(RT("ys." + k, { v }));
    if (g.dmg) add("dmg", pct(P(yantSkillMul(g.dmg, sc, true) - 1))); if (g.area) add("area", pct(P(yantSkillMul(g.area, sc, true) - 1)));
    if (g.cd) add("cd", pct(P(yantSkillMul(g.cd, sc, false) - 1))); if (g.mp) add("mp", pct(P(yantSkillMul(g.mp, sc, false) - 1)));
    if (g.bleed) add("bleed", P(g.bleed * sc) + "%"); if (g.echo) add("echo", P(Math.min(0.95, g.echo * sc)) + "%"); if (g.leech) add("leech", P(g.leech * sc) + "%");
    if (g.chain) add("chain", P(Math.min(0.9, g.chain * sc)) + "%"); if (g.extra) add("extra", "+" + (g.extra + (r.tier === 2 ? 1 : 0))); if (g.crit) add("crit", "+" + P(g.crit * sc) + "%");
    return out.join(" · ");
  }


  // ================= เส้นทางวิชา (docs 3.5): 3 สาย × 8 ช่องต่ออาชีพ เปิดเรียงจาก 1 · ช่อง 8 = ยอดวิชา เปิดได้สายเดียว =================
  const APEX = {
    mountain: [["armourPct", 80], ["moveSpeed", -8]], still: [["esPct", 60], ["moveSpeed", -8]], wildfire: [["pctDmg", 35], ["lifePct", -30]],
    racing: [["cdr", 20], ["dmgTaken", 15]], blood: [["atkSpeed", 20], ["dmgTaken", 15]], shadow: [["evasionPct", 100], ["armourPct", -100]],
  };
  const ADD_ELE = (v) => [["addFire", v], ["addCold", v], ["addLight", v]];
  const PATH_LINES = ["a", "b", "c"], PATH_LEN = 8, PATH_MAX_POINTS = 16;
  // [ยอดวิชา, ช่อง 1–7] · ช่อง = [[สถานะ, ค่า], …]
  const PATH_DEF = {
    knight: {
      a: ["mountain", [["life", 20]], [["armour", 30]], [["life", 25]], [["life", 45], ["armour", 60]], [["armour", 40]], [["life", 30]], [["armour", 50]]],
      b: ["wildfire", [["atk", 3]], [["stunBuild", 12]], [["atk", 4]], [["pctDmg", 12], ["stunBuild", 25]], [["pctDmg", 4]], [["stunBuild", 15]], [["atk", 6]]],
      c: ["blood", [["allRes", 4]], [["lifeRegen", 1]], [["allRes", 5]], [["allRes", 8], ["life", 25], ["lifeRegen", 1]], [["lifeRegen", 1]], [["allRes", 6]], [["lifeRegen", 2]]],
    },
    mage: {
      a: ["still", [["mana", 15]], [["es", 15]], [["mana", 20]], [["es", 40], ["mana", 30]], [["es", 20]], [["manaRegen", 10]], [["es", 25]]],
      b: ["wildfire", [["addFire", 2]], [["addCold", 2]], [["addLight", 2]], [...ADD_ELE(5), ["ailChance", 8]], [["ailChance", 5]], [["pctDmg", 5]], [["ailChance", 6]]],
      c: ["racing", [["critChance", 3]], [["cdr", 3]], [["critMulti", 10]], [["critChance", 6], ["cdr", 6]], [["critMulti", 12]], [["cdr", 4]], [["critChance", 4]]],
    },
    archer: {
      a: ["wildfire", [["critChance", 3]], [["critMulti", 10]], [["critChance", 3]], [["critChance", 6], ["critMulti", 25]], [["critMulti", 12]], [["critChance", 4]], [["critMulti", 15]]],
      b: ["shadow", [["evasion", 25]], [["moveSpeed", 3]], [["evasion", 30]], [["moveSpeed", 8], ["evasion", 45]], [["evasion", 35]], [["moveSpeed", 3]], [["evasion", 40]]],
      c: ["blood", [["atkSpeed", 3]], [["rarity", 8]], [["atkSpeed", 4]], [["atkSpeed", 8], ["rarity", 15]], [["rarity", 8]], [["atkSpeed", 4]], [["pctDmg", 5]]],
    },
    rogue: {
      a: ["blood", [["atkSpeed", 3]], [["atk", 3]], [["atkSpeed", 4]], [["atkSpeed", 10], ["atk", 5]], [["atk", 4]], [["atkSpeed", 4]], [["pctDmg", 5]]],
      b: ["wildfire", [["critMulti", 10]], [["critChance", 2]], [["critMulti", 12]], [["critMulti", 35], ["critChance", 4]], [["critChance", 3]], [["critMulti", 12]], [["atk", 5]]],
      c: ["shadow", [["evasion", 20]], [["lifeOnKill", 2]], [["evasion", 25]], [["evasion", 45], ["lifeOnKill", 4], ["moveSpeed", 4]], [["lifeOnKill", 2]], [["evasion", 30]], [["life", 25]]],
    },
  };
  const PATHS = {};
  Object.entries(PATH_DEF).forEach(([cls, L]) => { PATHS[cls] = {}; PATH_LINES.forEach((k, i) => { const [apex, ...n] = L[k]; PATHS[cls][k] = { name: CT.path[cls][i], apex: CT.apex[apex], nodes: [...n, APEX[apex]] }; }); });
  function pathPoints(level) { return Math.min(PATH_MAX_POINTS, Math.floor((level || 1) / 2)); }
  // ค่าจากเซฟ → {a,b,c} ที่ถูกกติกาเสมอ (จำนวนช่อง 0–8, ยอดวิชาสายเดียว, ไม่เกินแต้ม)
  function pathClean(raw, level) {
    const p = { a: 0, b: 0, c: 0 }; let left = pathPoints(level);
    PATH_LINES.forEach((k) => { const top = PATH_LINES.some((x) => p[x] === PATH_LEN) ? PATH_LEN - 1 : PATH_LEN; p[k] = Math.max(0, Math.min(top, left, Math.floor(Number(raw && raw[k])) || 0)); left -= p[k]; });
    return p;
  }
  const pathUsed = (p) => PATH_LINES.reduce((s, k) => s + ((p && p[k]) || 0), 0);
  function pathCanAdd(p, line, level) {
    if (!PATH_LINES.includes(line) || p[line] >= PATH_LEN) return false;
    if (p[line] === PATH_LEN - 1 && PATH_LINES.some((k) => p[k] === PATH_LEN)) return false;
    return pathUsed(p) < pathPoints(level);
  }
  const pathResetCost = (level) => 50 * level;
  // บวกค่าเส้นทางวิชาเข้า stats แล้วคูณเปอร์เซ็นต์ของเกราะ/หลบ/ES (เลือด% ใช้ที่ effMaxHp)
  function applyPaths(t, p, cls) {
    PATH_LINES.forEach((k) => PATHS[cls][k].nodes.slice(0, (p && p[k]) || 0).forEach((n) => n.forEach(([s, v]) => addStat(t, s, v))));
    t.armour = Math.max(0, Math.round(t.armour * (1 + t.armourPct / 100))); t.evasion = Math.max(0, Math.round(t.evasion * (1 + t.evasionPct / 100)));
    t.es = Math.max(0, Math.round(t.es * (1 + t.esPct / 100)));
    t.cdr = Math.min(40, t.cdr);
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
    return { tier: T, mods, seed: Math.floor(rng() * 4294967296) };
  }
  // ---------- ผังถ้ำ (ล้วน: ผังเดิมทุกครั้งที่ seed เดิม) ----------
  function slotHash(n) { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); }
  // ทางเดินคดเคี้ยวจากทางเข้า (ซ้ายล่าง) ไปทางออก (ขวาบน) + ห้องโถง แล้วเจาะให้ทุกจุดสำคัญเดินถึงกัน
  // def: {w, h, seed, rooms:[[x,y,r]], spots:[[x,y]]} → open[y][x]
  function genCave(def) {
    const w = def.w, h = def.h, open = Array.from({ length: h }, () => Array(w).fill(false)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const carve = (cx, cy, r) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, y - cy) <= r) open[y][x] = true; };
    const line = (x0, y0, x1, y1, r) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) carve(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r); };
    let x = 1, y = h - 2;
    const tx = w - 2, ty = 1;
    carve(x, y, 2.2);
    for (let i = 1; i < 400 && (Math.abs(x - tx) > 1 || Math.abs(y - ty) > 1); i++) {
      const a = slotHash(def.seed * 17 + i), b = slotHash(def.seed * 29 + i * 3);
      if (a < 0.5) x += Math.sign(tx - x); else y += Math.sign(ty - y);
      if (b < 0.22) x += b < 0.11 ? 1 : -1; else if (b > 0.88) y += b > 0.94 ? 1 : -1;
      x = clamp(x, 1, w - 2); y = clamp(y, 1, h - 2);
      carve(x, y, 1.6 + slotHash(def.seed * 7 + i) * 1.0);
    }
    carve(tx, ty, 2.2);
    def.rooms.forEach(([rx, ry, r]) => carve(rx, ry, r));
    const spots = [...def.rooms, ...def.spots];
    spots.forEach(([sx, sy]) => { if (!caveReach(open)[Math.round(sy)][Math.round(sx)]) line(Math.round(sx), Math.round(sy), 1, h - 2, 1.3); });
    spots.forEach(([sx, sy]) => carve(sx, sy, 0.9)); // ให้จุดวางของ/มอนสเตอร์เป็นพื้นเปิดแน่นอน
    return open;
  }
  // ช่องที่เดินถึงจากทางเข้า (ซ้ายล่าง)
  function caveReach(open) {
    const h = open.length, w = open[0].length, seen = Array.from({ length: h }, () => Array(w).fill(false)), q = [[1, h - 2]]; seen[h - 2][1] = true;
    while (q.length) { const [cx, cy] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && nx < w && ny >= 0 && ny < h && open[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = true; q.push([nx, ny]); } }); }
    return seen;
  }
  // ผังของม้วนหนึ่งใบ: 6 ห้องมอน (ห้องละ 4 จุด) + ห้องบอสขวาบน · roll = ค่าสุ่ม 0–1 ต่อจุด (ชนิดมอน) · kit = ท่าบอส
  const SCROLL_W = 34, SCROLL_H = 22;
  function scrollLayout(seed) {
    let a = (seed >>> 0) || 1; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r1 = (v) => Math.round(v * 10) / 10, cells = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (!(i === 0 && j === 2) && !(i === 3 && j === 0)) cells.push([i, j]); // เว้นช่องทางเข้าและช่องบอส
    const rooms = []; for (let n = 0; n < 6; n++) { const [i, j] = cells.splice(Math.floor(r() * cells.length), 1)[0]; rooms.push([r1(4.8 + i * 8 + (r() - 0.5) * 2.4), r1(4.2 + j * 6.4 + (r() - 0.5) * 1.6), r1(3.2 + r() * 0.6)]); }
    const boss = [30, 4], mons = [];
    rooms.forEach(([x, y]) => { const t = r() * 7; for (let k = 0; k < 4; k++) mons.push([r1(x + Math.cos(t + k * 1.5708) * 1.8), r1(y + Math.sin(t + k * 1.5708) * 1.8)]); });
    const roll = mons.map(() => r()), kit = BOSS_KITS[Math.floor(r() * BOSS_KITS.length)], caveSeed = 1 + Math.floor(r() * 997);
    return { w: SCROLL_W, h: SCROLL_H, seed: caveSeed, rooms: [...rooms, [boss[0], boss[1], 3.8]], mons, boss, roll, kit, open: genCave({ w: SCROLL_W, h: SCROLL_H, seed: caveSeed, rooms: [...rooms, [boss[0], boss[1], 3.8]], spots: [...mons, boss] }) };
  }
  // รวมผลม็อดของ scroll: hp/dmg/pack/rare/boss = เปอร์เซ็นต์ ; rew = โบนัสรางวัล % (รวมค่าพื้นฐานตามเทียร์)
  // รางวัล XP/ทองของมอนสเตอร์ดินแดนไกล: ยิ่งอันตราย (HP/ดาเมจคูณ f) ยิ่งได้มากกว่า (ชดเชยความเสี่ยง)
  // ---------- สมดุล: ตัวเลขที่ปรับบ่อยรวมไว้ที่เดียว เหตุผลอยู่ใน docs/rpg-design.md 3.8 ----------
  const BALANCE = {
    xp: { k: 30, p: 1.9 },
    elem: { opp: 1.25, same: 0.75, drop: 0.35 },
    // เขตโลกนอก: tier = ช่วงขั้นมอน (ขั้นจริงมาจากระยะห่างจากจุดเกิด แล้วบีบให้อยู่ในช่วง) · mul = ตัวคูณเลือดและดาเมจ · elem = ธาตุของมอน · lv = เลเวลผู้เล่นที่ตั้งใจไว้ ใช้จำลองเท่านั้น
    zones: {
      start: { lv: [1, 10], tier: [0, 3] }, snow: { lv: [1, 10], tier: [0, 1] }, desert: { lv: [1, 10], tier: [0, 2] },
      swamp: { lv: [13, 16], tier: [1, 5], elem: "water" }, volcano: { lv: [19, 22], tier: [2, 5], elem: "fire" }, badlands: { lv: [25, 28], tier: [1, 5], elem: "rock" },
      fen: { lv: [13, 16], tier: [5, 5], mul: 1.5, elem: "water" }, dune: { lv: [16, 19], tier: [5, 5], mul: 1.5, elem: "wind" }, frost: { lv: [22, 25], tier: [5, 5], mul: 1.25, elem: "lightning" },
      abyss: { lv: [28, 31], tier: [5, 5], mul: 1.6, elem: "dark" }, wastes: { lv: [34, 37], tier: [4, 5], mul: 1.35, elem: "machine" }, deep: { lv: [37, 41], tier: [5, 5], mul: 1.5, elem: "wood" },
      plain: { lv: [10, 13], tier: [4, 4], mul: 1, elem: "earth" }, coast: { lv: [13, 16], tier: [5, 5], mul: 1.15, elem: "water" }, lavafield: { lv: [19, 22], tier: [5, 5], mul: 1.3, elem: "fire" },
      crag: { lv: [25, 28], tier: [5, 5], mul: 1.45, elem: "rock" }, dawn: { lv: [31, 34], tier: [5, 5], mul: 1.6, elem: "light" }, // ที่ดินใหม่ (rpg-land.js)
    },
    potion: { cd: 8000, life: [5, 5], mana: [7, 5] }, // ราคา = [ฐาน, ต่อเลเวล]
    // every = รอบโจมตีช่วงแรก/ครึ่งหลัง (ms) · dmg = [ฐาน, ต่อเลเวล] · r = ระยะโดนจริง (ช่อง)
    tyrant: { hp: 15000, every: [3000, 2600], dmg: [40, 4], xp: 385, gold: 305, moves: {
      slam: { r: 1.7, wind: 900, mul: 1 }, sweep: { r: 3, wind: 1100, mul: 1.2, nth: 3 }, triple: { r: 1.4, wind: 900, mul: 0.8, n: 3, gap: 450 } } },
  };
  // XP ต่อเลเวล: จบองก์ 1 ราวเลเวล 10 จบองก์ 2 ราวเลเวล 15 หลังเลเวล 20 โตตามรากที่สอง
  function xpForLevel(L) {
    const f = (l) => 20 + BALANCE.xp.k * Math.pow(l, BALANCE.xp.p);
    return Math.round(L <= 20 ? f(L) : f(20) * Math.sqrt(L / 20));
  }
  function potionPrice(kind, level) { const [base, per] = BALANCE.potion[kind]; return base + per * level; }
  // ท่าครั้งที่ n (นับจาก 1) ของ Shadow Tyrant · phase จาก bossPhase
  function tyrantMove(n, phase) { return n % BALANCE.tyrant.moves.sweep.nth === 0 ? "sweep" : phase === 2 ? "triple" : "slam"; }
  function tyrantDamage(level, move) { const { dmg: [base, per], moves } = BALANCE.tyrant; return Math.round((base + per * level) * moves[move].mul); }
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
    rain: { aggro: 0.12, xp: 0 },
    storm: { aggro: 0.2, xp: 0.1 },
    fog: { aggro: 0.35, xp: 0 },
    dust: { aggro: 0.25, xp: 0 },
    snow: { aggro: 0.08, xp: 0 },
  };
  function weatherMods(kind, i) {
    const e = WX_EFFECT[kind]; if (!e) return { aggro: 1, xp: 1 };
    const k = Math.max(0, Math.min(1, i || 0));
    return { aggro: 1 - e.aggro * k, xp: 1 + e.xp * k };
  }
  function weatherNote(kind) { return WX_EFFECT[kind] ? RT("c.wx." + kind) : ""; }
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
  // ม้วนนอกบอสท้ายแผนที่: เฉพาะมอนหายาก/บอส ; baseTier = เทียร์พื้นฐานจากเลเวลผู้เล่น/ความยากของที่ดรอป
  function rollScrollDrop(mon, luck, baseTier) {
    const ch = { rare: 0.12, boss: 0.6 }[mon] || 0;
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
        [["armour", 40]], [["life", 40]], [["allRes", 6]], [["lifePct", 10], ["armourPct", 20]],
        [["armourPct", 30], ["dmgTaken", -8]], [["stunBuild", 25]], [["atk", 8]], [["lifePct", 15], ["dmgTaken", -10], ["armourPct", 40], ["moveSpeed", -5]] ] },
      { id: "tusk", name: CT.school.tusk.name, icon: "⚔️", desc: CT.school.tusk.desc, nodes: [
        [["pctDmg", 4]], [["life", 30]], [["atk", 4]], [["atkSpeed", 10], ["pctDmg", 8]],
        [["stunBuild", 40], ["atk", 8]], [["ailChance", 10]], [["lifeOnKill", 3]], [["pctDmg", 25], ["atkSpeed", 10], ["dmgTaken", 10]] ] },
    ],
    mage: [
      { id: "agni", name: CT.school.agni.name, icon: "🔥", desc: CT.school.agni.desc, nodes: [
        [["addFire", 3]], [["mana", 30]], [["pctDmg", 4]], [["addFire", 6], ["ailChance", 12]],
        [["pctDmg", 12], ["resFire", 15]], [["critChance", 3]], [["es", 20]], [["addFire", 10], ["pctDmg", 20], ["ailChance", 15], ["lifePct", -10]] ] },
      { id: "hima", name: CT.school.hima.name, icon: "❄️", desc: CT.school.hima.desc, nodes: [
        [["addCold", 3]],
        [["mana", 30]],
        [["pctDmg", 4]],
        [["addCold", 6], ["ailChance", 12]],
        [["es", 30], ["resCold", 15]],
        [["critChance", 3]],
        [["allRes", 6]],
        [["addCold", 10], ["pctDmg", 20], ["es", 30], ["critMulti", 20]] ] },
    ],
    archer: [
      { id: "eye", name: CT.school.eye.name, icon: "🎯", desc: CT.school.eye.desc, nodes: [
        [["evasion", 30]], [["critChance", 2]], [["moveSpeed", 3]], [["critChance", 5], ["critMulti", 25]],
        [["evasionPct", 30], ["moveSpeed", 4]], [["atkSpeed", 4]], [["atk", 4]], [["critMulti", 45], ["critChance", 6], ["evasionPct", 40], ["armourPct", -50]] ] },
      { id: "venom", name: CT.school.venom.name, icon: "☠️", desc: CT.school.venom.desc, nodes: [
        [["ailChance", 6]],
        [["atkSpeed", 3]],
        [["atk", 3]],
        [["ailChance", 15], ["pctDmg", 6]],
        [["atkSpeed", 8], ["atk", 4]],
        [["lifeOnKill", 2]],
        [["moveSpeed", 3]],
        [["ailChance", 25], ["atkSpeed", 10], ["pctDmg", 20], ["lifeOnKill", 4]] ] },
    ],
    rogue: [
      { id: "reaper", name: CT.school.reaper.name, icon: "🗡️", desc: CT.school.reaper.desc, nodes: [
        [["critMulti", 8]], [["evasion", 20]], [["atkSpeed", 3]], [["critMulti", 30], ["atkSpeed", 6]],
        [["critChance", 5], ["pctDmg", 8]], [["moveSpeed", 3]], [["atk", 4]], [["critMulti", 60], ["critChance", 5], ["lifePct", -15]] ] },
      { id: "dance", name: CT.school.dance.name, icon: "🌑", desc: CT.school.dance.desc, nodes: [
        [["evasion", 25]],
        [["moveSpeed", 3]],
        [["atkSpeed", 3]],
        [["evasionPct", 25], ["moveSpeed", 4]],
        [["critChance", 5], ["atkSpeed", 6]],
        [["critChance", 2]],
        [["atk", 4]],
        [["evasionPct", 35], ["moveSpeed", 10], ["critChance", 6], ["atkSpeed", 10]] ] },
    ],
  };
  const SCHOOL_BY_ID = {}; Object.entries(SCHOOLS).forEach(([c, l]) => l.forEach((a) => { a.cls = c; a.nodes = a.nodes.map((mods, i) => [CT.school[a.id].nodes[i], mods]); SCHOOL_BY_ID[a.id] = a; }));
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
  // บททดสอบเข้าสำนัก (docs 3.6): บอสประจำไบโอมตัวท้ายสุดที่เคยปราบ
  const TRIAL_LEVEL = 20, TRIAL_ORDER = ["pret", "kumbhan", "hera", "swamp", "badlands", "volcano", "frost", "wastes", "abyss"];
  function trialBoss(kills) { return TRIAL_ORDER.filter((k) => ((kills || {})[k] || 0) > 0).pop() || TRIAL_ORDER[0]; }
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
    SKILL_HIT: { cleave: 100, bash: 80, slam: 100, projectile: 100, ice: 90, meteor: 520, multishot: 80, power: 100, rain: 180, dash: 100, execute: 100, poison: 70, warcry: 60, heal: 60, focus: 60, smoke: 60, pull: 100, wave: 100 },
    BIG: ["meteor", "rain"],    // ท่าใหญ่ ดาเมจช้ากว่า 120 ms ได้ แต่เอฟเฟกต์เริ่มทันที
    ANIM: { start: 3, hit: 5, count: 8, tail: 50 }, // เริ่มที่เฟรมง้างสุด → เฟรมปะทะตรงเวลาดาเมจ → ท่าเก็บเฟรมละ tail
    PULL: { range: 3.2, r: 2.3, ms: 180, stop: 0.45 }, // ธรณีสูบ: ระยะหาเป้า · รัศมีวง · เวลาที่ลากเข้า · หยุดห่างกลางวง
    WAVE: { range: 3.4, len: 4.2, half: 1.15, n: 3, gap: 200 }, // แผ่นดินพิโรธ: แถบยาว len กว้างข้างละ half หน้าตัว โดน n ระลอกห่างกัน gap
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
    RARITY, BULK_RARITY, bulkList, SLOTS, SLOT_ORDER, BASES, BASE_BY_ID, AFFIXES, UNIQUES, STONES, STONE_ORDER, STONE_PRICE, stonePrice, STAT_TEXT, FLASK_DEFS, MON_MODS,
    RES_CAP, BAG_SIZE, TIER_ILVL, ES_DELAY_MS, STUN_MS, CRUSH_MULT,
    setRng, makeItem, makeUnique, rollAffixes, addAffix, rollDrop, applyStone, stoneCheck, embedCheck, takeOffer, candidateAffixes, AFF_MAX, SHARD_MAX, shardParse, shardName, shardPrice, refreshName, itemName,
    UPG_MAX, upgradeCost, canUpgrade, upVal, NAMED, makeNamed, SHOP_BASES, basePrice,
    ELEMENTS, ELEM_ORDER, elemOpp, elemName, elemMul, rollElem,
    DEATH, deathLoss, sumStats, effRes, physReduction, evadeChance, mitigate, takeHit, esRecharge, emptyStats,
    newFlasks, flaskGain, flaskUse, rollMonsterRarity, monsterDamageType, stunBuildUp,
    AIL, rollAilments, freezeStep,
    PATHS, PATH_LINES, PATH_LEN, pathPoints, pathClean, pathUsed, pathCanAdd, pathResetCost, applyPaths,
    SCHOOLS, SCHOOL_BY_ID, SCHOOL_LINKS, SCHOOL_POS, SCHOOL_KIND, SCHOOL_TIERS, schoolPoints, schoolCanAlloc, schoolCanRefund, applySchool, TRIAL_LEVEL, TRIAL_ORDER, trialBoss,
    SCROLL_MODS, SCROLL_MAX_TIER, SCROLL_BAG_MAX, BOSS_KITS, scrollModText, rollScroll, genCave, caveReach, scrollLayout, scrollAggregate, rollScrollDrop, farRewardMul, BALANCE, xpForLevel, potionPrice, tyrantMove, tyrantDamage, isNightHour, nightMods, pickChestSpots, weatherMods, weatherNote, shouldFlee, bossPhase, separation, ENRAGE,
    YANT_SKILL, YANT_SKILL_ORDER, YANT_SKILL_TAGS, yantSkillTags, yantSkillFits, AFFINITY_BONUS, WEAPON_AFFINITY, weaponAffinity, affinityWeapons, yantSkillAggregate, yantSkillDesc, equippedSkillYants,
    TIER_MULT, AFFIX_BY_ID, sellPrice, fmtMod, describe, canEquip, bestSlot, tierFor, tierLabel, itemMods,
    YANT_SLOTS, YANT_ELEM, YANT_ELEM_ORDER, YANT_TIER_NAME, YANT_MERGE, yantParse, yantName, yantIcon, yantElemMod, hasYantSlot, yantSort, yantEffect, setYant, yantGive, yantTake, mergeYant, yantBuyPrice, yantSellPrice, rollYantDrop,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgCore = api;
})(typeof window !== "undefined" ? window : globalThis);
