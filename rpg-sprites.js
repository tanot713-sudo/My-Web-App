/* rpg-sprites.js — โหลดสไปรต์ของเกม + วาดภาพชั่วคราวสีเรียบ (อาคาร ต้นไม้ ภูเขา แคคตัส น้ำ ถนน หญ้า) ด้วย canvas
   สไปรต์ตัวละคร/มอน/NPC มาจากไฟล์ assets/rpg/sprites/<kind>.webp (+ .json) ที่ tools/rpg-models/render-sprites.mjs เรนเดอร์ไว้
   ชุดภาพที่ Blender เรนเดอร์ใน G7 วางทับชื่อไฟล์เดิมได้โดยไม่แก้ไฟล์นี้ */
(function (root) {
  "use strict";
  const PAL = (root.RpgPalette || {}).PALETTE || {};
  const FRAME = 128;
  const SHEETS = {
    npcs: "npcs",
  };
  // มอนสเตอร์จาก Blender (tools/rpg-models/monsters.py → render_sprites.py): แผ่น sprites/mon/<ชนิด> 64px/เมตรเท่าตัวผู้เล่น
  // anims = ท่า: [จำนวนเฟรม, เฟรม/วินาที, วน] · hitAt = เฟรมของ atk ที่อาวุธถึงตัว (ตรงกับดาเมจ 260 ms) · shadow = ความกว้างเงาใต้ตัว
  const MON = {
    kumbhan: { origin: 0.6949, scale: 0.472, barY: 52, shadow: 38, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 14, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    naga: { origin: 0.6299, scale: 0.472, barY: 38, shadow: 30, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 11, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    pret: { origin: 0.7057, scale: 0.472, barY: 66, shadow: 34, hitAt: 4, anims: { idle: [6, 5, true], walk: [8, 9, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    kochasi: { origin: 0.6839, scale: 0.472, barY: 58, shadow: 44, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 10, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    hera0: { origin: 0.6083, scale: 0.472, barY: 38, shadow: 38, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    hera1: { origin: 0.6083, scale: 0.472, barY: 38, shadow: 38, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
    hera2: { origin: 0.6083, scale: 0.472, barY: 38, shadow: 38, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9], hit: [3, 12] } },
  };
  // บอสโลกที่มีรูปร่างของตัวเอง (tools/rpg-models/bosses.py) ปั้นขนาดเท่ามอนธรรมดา เกมขยาย 1.6 เท่า · โหลดเมื่อเดินเข้าใกล้ (syncBossArt) ไม่มีท่าโดนตี
  const BOSS = {
    boss_snow: { origin: 0.6732, scale: 0.472, barY: 60, shadow: 40, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9] } },
    boss_north: { origin: 0.7206, scale: 0.472, barY: 72, shadow: 36, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 9, true], atk: [10, 15], die: [7, 9] } },
    boss_desert: { origin: 0.5753, scale: 0.472, barY: 44, shadow: 42, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9] } },
    boss_swamp: { origin: 0.6353, scale: 0.472, barY: 50, shadow: 34, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 11, true], atk: [10, 15], die: [7, 9] } },
    boss_badlands: { origin: 0.7332, scale: 0.472, barY: 72, shadow: 40, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 11, true], atk: [10, 15], die: [7, 9] } },
    boss_volcano: { origin: 0.7021, scale: 0.472, barY: 51, shadow: 44, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9] } },
    boss_frost: { origin: 0.6819, scale: 0.472, barY: 48, shadow: 40, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 13, true], atk: [10, 15], die: [7, 9] } },
    boss_wastes: { origin: 0.7338, scale: 0.472, barY: 64, shadow: 32, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 10, true], atk: [10, 15], die: [7, 9] } },
    boss_abyss: { origin: 0.6894, scale: 0.472, barY: 63, shadow: 36, hitAt: 4, anims: { idle: [6, 6, true], walk: [8, 11, true], atk: [10, 15], die: [7, 9] } },
  };
  const monArt = (k) => MON[k] || BOSS[k];
  function loadBoss(scene, k) { const f = api.base + "sprites/mon/" + k; scene.load.atlas("mon_" + k, f + ".webp", f + ".json"); }
  const monFrames = (kind, act, d) => Array.from({ length: monArt(kind).anims[act][0] }, (_, i) => `${kind}_${act}_${d}_${i}`);

  // ตัวผู้เล่น: ชีทแยกตามชุด × อาวุธ (f_<ชุด>_<อาวุธ>, tools/rpg-models/render_sprites.py) โหลดเฉพาะชุดที่สวมอยู่
  const HERO = { origin: 0.7425, scale: 0.472, frames: { idle: 6, walk: 8, atk: 8 }, weapon: { knight: "sword", mage: "staff", archer: "bow", rogue: "dagger" } };
  const WEAPONS = ["sword", "axe", "staff", "bow", "dagger"], BODIES = ["ar", "ev", "es"];
  // ของที่สวม → ชื่อชีท · มือเปล่าถืออาวุธประจำอาชีพ · หมวกใช้แบบเข้าชุดกับเสื้อ (ไม่มีเสื้อ = ชุดพื้น ไม่มีหมวก)
  function heroLook(classId, eq) {
    const e = eq || {}, w = e.weapon && e.weapon.base, b = String((e.body && e.body.base) || "").replace("body_", "");
    return "f_" + (BODIES.includes(b) ? b + (e.helm ? "h" : "") : "base") + "_" + (WEAPONS.includes(w) ? w : HERO.weapon[classId] || "sword");
  }
  // ชื่อเฟรมของท่า idle/walk/atk ทิศ d (ธนูกับคทามีท่าโจมตีของตัวเอง)
  function heroFrames(look, act, d) {
    const w = look.split("_")[2], name = act === "atk" && (w === "bow" || w === "staff") ? "atk_" + w : act;
    return Array.from({ length: HERO.frames[act] }, (_, i) => `${look}_${name}_${d}_${i}`);
  }
  function loadHero(scene, look) { scene.load.atlas(look, api.base + "sprites/hero/" + look + ".webp", api.base + "sprites/hero/" + look + ".json"); }

  // ท่าสกิลของตัวผู้เล่น: [ms ของแต่ละเฟรม, เฟรมปะทะ] ตรงกับ SKILLS ใน tools/rpg-models/skills.py · ผลรวมก่อนเฟรมปะทะ = FEEL.SKILL_HIT (ท่าบัฟไม่มีดาเมจ ง้างได้นานกว่า)
  // ชีทแยก <look>_sk โหลดตามหลังชุดที่สวม · ชุด/อาวุธที่ยังไม่มีชีทใช้ท่าโจมตีธรรมดา
  const SKILL_POSE = {
    k_cleave: [[44, 28, 28, 34, 36, 40, 50, 64, 64, 58, 56, 54], 3],
    k_bash: [[42, 38, 76, 64, 60, 56, 56, 54, 54], 2],
    k_cry: [[56, 56, 44, 60, 100, 100, 100, 70, 60, 56, 54], 3],
    k_slam: [[44, 28, 28, 90, 110, 90, 64, 60, 56, 54, 54], 3],
    m_fire: [[44, 28, 28, 72, 76, 66, 60, 56, 54, 54], 3],
    m_ice: [[38, 26, 26, 84, 80, 66, 60, 56, 54, 54], 3],
    m_heal: [[56, 52, 48, 64, 110, 120, 110, 72, 60, 56, 54], 3],
    m_meteor: [[56, 60, 70, 90, 90, 70, 44, 40, 100, 120, 100, 70, 60, 56, 54], 8],
    a_multi: [[30, 24, 26, 24, 26, 24, 56, 90, 100, 70, 60, 56, 54], 3],
    a_power: [[32, 28, 40, 76, 90, 80, 64, 60, 56, 54], 3],
    a_rain: [[36, 34, 50, 60, 90, 110, 120, 110, 110, 70, 60, 56, 54], 4],
    a_focus: [[56, 56, 48, 64, 110, 120, 120, 90, 64, 60, 56, 54], 3],
    r_dash: [[44, 28, 28, 80, 90, 110, 60, 70, 90, 56, 54], 3],
    r_poison: [[42, 28, 70, 90, 100, 100, 80, 64, 56, 54], 2],
    r_smoke: [[60, 44, 44, 56, 110, 130, 130, 90, 60, 56, 54], 1],
    r_kill: [[44, 28, 28, 80, 100, 100, 60, 70, 90, 56, 54], 3],
  };
  const SKILL_SHEETS = ["f_base_sword_sk", "f_ar_sword_sk", "f_base_staff_sk", "f_ar_staff_sk", "f_base_bow_sk", "f_ar_bow_sk", "f_base_dagger_sk", "f_ar_dagger_sk"], POSE_CLASS = { knight: "k_", mage: "m_", archer: "a_", rogue: "r_" };
  const skillSheet = (classId, look) => (POSE_CLASS[classId] && look.endsWith("_" + HERO.weapon[classId]) && SKILL_SHEETS.includes(look + "_sk") ? look + "_sk" : null);
  const skillPoses = (classId) => Object.keys(SKILL_POSE).filter((id) => id.startsWith(POSE_CLASS[classId]));

  // ของในฉากที่เรนเดอร์จาก Blender (tools/rpg-models/render_props.py) ต่อไบโอม: แผ่น <ชุด>.webp/.json + พื้นต่อลาย <ชุด>_<ลาย>.webp
  // 64px/เมตรเท่าตัวผู้เล่น จึงวาดที่ HERO.scale เสมอ · ชื่อเฟรมลงท้าย _s = เงาบนพื้น (ครึ่งความละเอียด)
  const ENV = { start: { grass: "env_start_grass", dirt: "env_start_dirt" }, snow: { base: "env_snow_base" }, desert: { base: "env_desert_base" }, swamp: { base: "env_swamp_base", water: "env_swamp_water" }, badlands: { base: "env_badlands_base" }, volcano: { base: "env_volcano_base", lava: "env_volcano_lava" }, way: {}, town: {} }; // way = คบไฟปากช่องเขา + ผลึก (ทุกไบโอม) · town = ร้าน กระดานเควสต์ แท่นแผนที่ ปากถ้ำ หีบ ธงค่าย ของประดับหมู่บ้าน
  const SHADOW = 0.4;
  function loadEnv(scene, set) {
    const p = api.base + "env/" + set;
    scene.load.atlas("env_" + set, p + ".webp", p + ".json");
    Object.entries(ENV[set]).forEach(([k, key]) => scene.load.image(key, p + "_" + k + ".webp"));
  }
  const hasProp = (scene, set, name) => scene.textures.exists("env_" + set) && scene.textures.get("env_" + set).has(name);
  // วางของที่จุดโคน (x, y) · แผ่นภาพโหลดไม่ขึ้น = null ให้ผู้เรียกใช้ภาพชั่วคราวเดิม
  function prop(scene, set, name, x, y, k, flip) {
    if (!hasProp(scene, set, name)) return null;
    const o = scene.textures.get("env_" + set).customData.origin[name], half = name.endsWith("_s") ? 2 : 1;
    return scene.add.image(x, y, "env_" + set, name).setOrigin(flip ? 1 - o[0] : o[0], o[1]).setScale(HERO.scale * half * (k || 1)).setFlipX(!!flip);
  }
  function propShadow(scene, set, name, x, y, k) { const s = prop(scene, set, name + "_s", x, y, k); return s && s.setAlpha(SHADOW).setDepth(-18900); }

  // เงาบนพื้นของตัวละคร (sprites/shd/, render_sprites.py --shadow): เงาทอดจากโมเดลจริงทุกเฟรม แดดทิศเดียวกับเงาของในฉาก เข้มตรงที่เท้าแตะพื้น
  // ครึ่งความละเอียดของชีทตัว · คีย์ = อาวุธ (ตัวผู้เล่น ทุกชุดใช้ร่วมกัน) หรือชนิดมอน · ตัวที่ไม่มีชีทใช้วงรีเดิม
  const SHADES = ["sword", "staff", "bow", "dagger"], MON_SHADES = ["naga", "kumbhan", "pret", "kochasi", "hera"], BODY_SHADOW = 0.74, POSE = /_(idle|walk|atk|die|hit|k_|m_|a_|r_)/;
  const shadeMemo = {};
  const heroShade = (look) => { const w = look.split("_")[2]; return SHADES.includes(w) ? w : null; };
  const monShade = (kind) => { const k = kind.replace(/\d$/, ""); return MON_SHADES.includes(k) ? k : null; };
  const shadeSheet = (key) => "shd_" + (MON_SHADES.includes(key) ? "mon" : key); // มอนทุกชนิดอยู่แผ่นเดียว
  function loadShade(scene, key) { const f = api.base + "sprites/shd/" + key; scene.load.atlas("shd_" + key, f + ".webp", f + ".json"); }
  const hasShade = (scene, key) => !!key && scene.textures.exists(shadeSheet(key));
  // เงาที่เปลี่ยนเฟรมตามสไปรต์เอง (ตำแหน่งผู้เรียกขยับให้)
  function shade(scene, key, sp) {
    const T = scene.textures.get(shadeSheet(key)), C = T.customData, s = scene.add.image(0, 0, T.key).setOrigin(0.5, (C.origins ? C.origins[key] : C.origin)[1]).setScale(sp.scaleX * 2, sp.scaleY * 2).setAlpha(BODY_SHADOW).setDepth(-18800);
    const memo = shadeMemo[key] || (shadeMemo[key] = {}); // ชื่อเฟรมตัว → ชื่อเฟรมเงา · cameraFilter = ถูกถอดเพราะอยู่นอกจอ (cullWorld)
    const sync = () => { if (s.cameraFilter) return; const n = sp.frame.name; let f = memo[n]; if (f === undefined) { const at = String(n).search(POSE), g = key + String(n).slice(at); f = memo[n] = at >= 0 && T.has(g) ? g : ""; } if (f && f !== s.frame.name) s.setFrame(f, false, false); };
    sp.on("animationstart", sync).on("animationupdate", sync); s.once("destroy", () => sp.off("animationstart", sync).off("animationupdate", sync));
    sync(); return s; // ห้ามแปะฟิลด์เพิ่มบนวัตถุภาพ: รูปทรงวัตถุต่างกันทำให้ลูปวาด/คัดของนอกจอช้าทั้งฉาก (วัดแล้ว ~10%)
  }

  const ITEMS = ["loot_sack", "loot_chest", "loot_chest_u", "loot_beam", "stone_awaken", "stone_fill", "stone_strip", "stone_embed"];

  function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
  function poly(g, pts, fill, stroke) {
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
  }
  // กล่องไอโซเมตริก: หลังคาเป็นสี่เหลี่ยมขนมเปียกปูนด้านบน + ผนังซ้าย/ขวา (ตึกสูง = tall)
  function box(w, h, left, right, roof, line) {
    const [c, g] = canvas(w, h), t = h * 0.42;
    poly(g, [[0, t / 2], [w / 2, t], [w / 2, h], [0, h - t / 2]], left, line);
    poly(g, [[w / 2, t], [w, t / 2], [w, h - t / 2], [w / 2, h]], right, line);
    poly(g, [[w / 2, 0], [w, t / 2], [w / 2, t], [0, t / 2]], roof, line);
    return c;
  }
  function tree(w, h, dead) {
    const [c, g] = canvas(w, h);
    g.fillStyle = PAL.treeTrunk; g.fillRect(w * 0.44, h * 0.55, w * 0.12, h * 0.45);
    if (dead) { g.strokeStyle = PAL.treeDead; g.lineWidth = Math.max(2, w * 0.07); g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.2); g.moveTo(w / 2, h * 0.55); g.lineTo(w * 0.2, h * 0.3); g.moveTo(w / 2, h * 0.42); g.lineTo(w * 0.8, h * 0.2); g.stroke(); return c; }
    g.fillStyle = PAL.treeLeafDark; g.beginPath(); g.ellipse(w / 2, h * 0.4, w * 0.5, h * 0.4, 0, 0, 7); g.fill();
    g.fillStyle = PAL.treeLeaf; g.beginPath(); g.ellipse(w * 0.46, h * 0.36, w * 0.4, h * 0.32, 0, 0, 7); g.fill();
    return c;
  }
  function mountain(w, h) {
    const [c, g] = canvas(w, h);
    poly(g, [[0, h], [w * 0.42, 0], [w, h]], PAL.mountain);
    poly(g, [[w * 0.42, 0], [w, h], [w * 0.55, h]], PAL.mountainLight);
    poly(g, [[w * 0.42, 0], [w * 0.5, h * 0.22], [w * 0.36, h * 0.2]], PAL.mountainSnow);
    return c;
  }
  function cactus(w, h) {
    const [c, g] = canvas(w, h); g.fillStyle = PAL.cactus;
    const r = Math.max(2, w * 0.12);
    g.beginPath(); g.roundRect(w * 0.38, 0, w * 0.24, h, r); g.fill();
    g.beginPath(); g.roundRect(w * 0.08, h * 0.38, w * 0.22, h * 0.14, r); g.fill(); g.beginPath(); g.roundRect(w * 0.08, h * 0.2, w * 0.14, h * 0.32, r); g.fill();
    g.beginPath(); g.roundRect(w * 0.7, h * 0.5, w * 0.22, h * 0.14, r); g.fill(); g.beginPath(); g.roundRect(w * 0.78, h * 0.3, w * 0.14, h * 0.34, r); g.fill();
    return c;
  }
  // กระเบื้อง 82x82: ข้าวหลามตัดอยู่ครึ่งล่าง (กว้าง 82 สูง 41)
  function tile(color, edge) {
    const [c, g] = canvas(82, 82); poly(g, [[0, 61.5], [41, 41], [82, 61.5], [41, 82]], color, edge); return c;
  }
  function grassPatch() {
    const [c, g] = canvas(384, 192); poly(g, [[0, 96], [192, 0], [384, 96], [192, 192]], PAL.grassPatch); return c;
  }

  const BUILDINGS = { house1: [100, 79, "wall"], home1: [110, 87, "wall"], home5: [100, 80, "wall"], blacksmith: [110, 93, "wall"], barracks: [170, 134, "stone"], archery: [160, 116, "wall"], stables: [150, 118, "wall"], watchtower1: [202, 150, "stone"], watchtower2: [202, 150, "stone"], castle: [240, 202, "stone"] };
  const TREES = { tree_small: [49, 55], tree_medium: [61, 75], tree_large: [64, 85], tree_round: [64, 60], tree_dead: [56, 80] };
  const MOUNTAINS = [[130, 68], [155, 127], [180, 184], [130, 94], [155, 151], [180, 194], [130, 144], [155, 149]];
  const CACTI = [[24, 30], [23, 35], [46, 40], [28, 45], [29, 50], [43, 55]];

  function placeholders(scene) {
    const T = scene.textures, add = (key, cv) => { if (!T.exists(key)) T.addCanvas(key, cv); };
    Object.entries(TREES).forEach(([k, [w, h]]) => add(k, tree(w, h, k === "tree_dead")));
    Object.entries(BUILDINGS).forEach(([k, [w, h, kind]]) => add(k, kind === "stone" ? box(w, h, PAL.stoneLeft, PAL.stoneRight, PAL.stoneRoof, "#00000033") : box(w, h, PAL.wallLeft, PAL.wallRight, PAL.roof, "#00000033")));
    MOUNTAINS.forEach(([w, h], i) => add("mtn_" + i, mountain(w, h)));
    CACTI.forEach(([w, h], i) => add("cactus_" + i, cactus(w, h)));
    ["mid", "w", "e", "s", "n"].forEach((s) => add("water_" + s, tile(PAL.waterTile, PAL.waterEdge)));
    add("road_h", tile(PAL.road, null));
    add("grass_patch", grassPatch());
  }

  // วางคิวโหลดสไปรต์ + ไอเทมตกพื้น แล้วสร้าง placeholder ทันที (canvas ไม่ต้องรอโหลด)
  function preload(scene) {
    const base = api.base;
    Object.entries(SHEETS).forEach(([key, file]) => scene.load.spritesheet(key, base + "sprites/" + file + ".webp", { frameWidth: FRAME, frameHeight: FRAME }));
    Object.keys(MON).forEach((k) => scene.load.atlas("mon_" + k, base + "sprites/mon/" + k + ".webp", base + "sprites/mon/" + k + ".json"));
    loadShade(scene, "mon");
    ITEMS.forEach((key) => scene.load.image(key, base + "items/" + key + ".webp"));
    Object.keys(ENV).forEach((set) => loadEnv(scene, set));
    placeholders(scene);
  }

  const api = { base: "assets/rpg/", FRAME, SHEETS, ITEMS, MON, BOSS, monArt, loadBoss, monFrames, HERO, heroLook, heroFrames, loadHero, SKILL_POSE, SKILL_SHEETS, skillSheet, skillPoses, ENV, hasProp, prop, propShadow, heroShade, monShade, loadShade, hasShade, shade, preload, placeholders };
  root.RpgSprites = api;
})(typeof window !== "undefined" ? window : globalThis);
