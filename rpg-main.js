/* rpg-main.js — ฉาก Phaser ของเกม Himavanta (rpg.html โหลดเมื่อกดเล่น) · ตรรกะล้วนอยู่ rpg-core.js · ข้อความ UI อยู่ rpg-text.js */
(async function () {
  window.__dbg = window.__dbg || ((m) => console.debug("[rpg] " + m));
  const C = RpgContent.flat(RpgContent.lang());
  // ================= เสียงประกอบ (สังเคราะห์เองด้วย Web Audio API ไม่พึ่งไฟล์ภายนอก) =================
  const SETTINGS_KEY = "tanot:rpg:settings"; // ค่าตั้งเฉพาะเครื่อง (local)
  function readSettings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; } }
  function loadPref(k, d) { const s = readSettings(); return k in s ? s[k] : d; }
  function savePref(k, v) { try { const s = readSettings(); s[k] = v; localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* ไม่มีที่เก็บก็ข้าม */ } }
  let musicOn = loadPref("music", true), sfxOn = loadPref("sfx", true);
  let shakeOn = loadPref("shake", !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  function playNoise(dur, vol, type, freq, q, delay) {
    if (!audioCtx || !sfxOn) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = audioCtx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(audioCtx.destination); src.start(t0);
  }
  function playTone(freq, duration, type, vol, delay) {
    if (!audioCtx || !sfxOn) return;
    delay = delay || 0; vol = vol == null ? 0.2 : vol;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + duration + 0.02);
  }
  const sfx = {
    // เสียงเหวี่ยง/ยิงตอนกด (ก่อนรู้ว่าโดนไหม)
    swing: (cls) => {
      if (cls === "archer") { playTone(300, 0.07, "triangle", 0.14); playNoise(0.07, 0.07, "highpass", 2600, 0.7); }
      else if (cls === "mage") playTone(620, 0.1, "sine", 0.12);
      else playNoise(cls === "rogue" ? 0.07 : 0.11, 0.16, "bandpass", cls === "rogue" ? 2400 : 1300, 0.9);
    },
    hit: () => playTone(220, 0.08, "square", 0.14),
    bossHit: () => playTone(110, 0.1, "square", 0.18),
    kill: () => { playTone(523, 0.08, "triangle", 0.16); playTone(784, 0.12, "triangle", 0.14, 0.07); },
    bossDown: () => [523, 659, 784, 1046, 1318].forEach((f, i) => playTone(f, 0.18, "triangle", 0.18, i * 0.08)),
    skillCast: () => { playTone(440, 0.05, "sawtooth", 0.13); playTone(660, 0.09, "sawtooth", 0.11, 0.05); },
    // เสียงประจำท่า (rpg-sfx.js) · ท่าที่ยังไม่มีของตัวเองใช้เสียงร่ายรวม
    skill: (id) => { if (!audioCtx || !sfxOn) return; if (!RpgSfx.play(audioCtx, id)) sfx.skillCast(); },
    levelUp: () => [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.15, "triangle", 0.18, i * 0.09)),
    buy: () => { playTone(880, 0.06, "square", 0.1); playTone(1200, 0.08, "square", 0.09, 0.05); },
    quest: () => { playTone(659, 0.12, "triangle", 0.16); playTone(880, 0.16, "triangle", 0.14, 0.1); },
    potion: () => { playTone(600, 0.06, "sine", 0.12); playTone(900, 0.1, "sine", 0.1, 0.06); },
    lowHp: () => playTone(150, 0.2, "sawtooth", 0.13),
    open: () => playTone(340, 0.05, "sine", 0.08),
    step: (terrain) => {
      const r = Math.random();
      if (terrain === "sand") playNoise(0.1, 0.05, "bandpass", 1500 + r * 500, 0.8);
      else if (terrain === "snow") { playNoise(0.06, 0.06, "highpass", 2800, 0.7); playNoise(0.05, 0.05, "highpass", 3400, 0.7, 0.045); playTone(160 + r * 40, 0.04, "sine", 0.02); }
      else if (terrain === "water") { playNoise(0.14, 0.07, "bandpass", 700 + r * 300, 1.2); playTone(260 + r * 80, 0.09, "sine", 0.05); }
      else if (terrain === "wood") { playTone(150 + r * 40, 0.045, "square", 0.035); playNoise(0.04, 0.03, "lowpass", 700, 1); }
      else if (terrain === "stone") { playTone(210 + r * 30, 0.04, "square", 0.04); playNoise(0.03, 0.04, "highpass", 1800, 1); }
      else { playNoise(0.07, 0.045, "lowpass", 900 + r * 300, 0.8); playTone(75 + r * 25, 0.04, "triangle", 0.03); }
    },
    crit: () => { playTone(880, 0.07, "square", 0.1); playTone(1320, 0.09, "square", 0.08, 0.05); },
    close: () => playTone(220, 0.05, "sine", 0.08),
    deny: () => playTone(140, 0.12, "square", 0.1),
    chest: () => { playTone(392, 0.07, "triangle", 0.13); playTone(523, 0.07, "triangle", 0.13, 0.07); playTone(659, 0.07, "triangle", 0.13, 0.14); playTone(784, 0.18, "triangle", 0.15, 0.21); playNoise(0.12, 0.05, "highpass", 3500, 0.7, 0.2); },
    chat: () => { playTone(1040, 0.05, "sine", 0.07); playTone(1560, 0.07, "sine", 0.06, 0.05); },
    thunder: () => { playNoise(0.9, 0.16, "lowpass", 260, 0.8); playNoise(0.5, 0.1, "lowpass", 140, 0.8, 0.25); playTone(55, 0.6, "sawtooth", 0.08, 0.1); },
  };

  // ================= ข้อมูลถาวร (เซฟตัวละครในเครื่อง) =================
  // ตัวแปรที่ callback อาจเรียกก่อนโค้ดส่วนล่างรัน — ต้องประกาศไว้บนสุด (กัน TDZ)
  let uiReady = false;
  let mtnReg = null, lastOccT = 0;
  const S = window.RpgSave; // เซฟ: rpg-save.js (tanot:rpg:save + สำเนา tanot:rpg:backup)
  const P = window.RpgCore, RT = window.RpgText.T, FEEL = P.FEEL;
  let gearStats = P.emptyStats();
  function cleanName(t) { return String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>&"'\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 12); }

  // ================= รูปร่างตัวละคร / คลาส / สกิล =================
  const CLASSES = {
    knight: { emoji: "🛡️", name: C.cls.knight, color: 0x38bdf8 },
    mage:   { emoji: "🧙", name: C.cls.mage, color: 0xa855f7 },
    archer: { emoji: "🏹", name: C.cls.archer, color: 0x22c55e },
    rogue:  { emoji: "🗡️", name: C.cls.rogue,   color: 0xef4444 },
  };
  function classOf(id) { return CLASSES[id] || CLASSES.knight; }

  const SKILLS = {
    knight: { name: C.skill.k_cleave.name,   icon: "💥", cooldown: 4000, mult: 1.8, type: "cleave", radius: 1.6 },
    mage:   { name: C.skill.m_fire.name,     icon: "🔥", cooldown: 5000, mult: 3.4, type: "projectile" },
    archer: { name: C.skill.a_multi.name,    icon: "🏹", cooldown: 3500, mult: 1.8, type: "multishot", targets: 2 },
    rogue:  { name: C.skill.r_dash.name, icon: "🗡️", cooldown: 3000, mult: 3.2, type: "dash" },
  };
  function skillOf(id) { return SKILLS[id] || SKILLS.knight; }

  // ================= ต้นไม้ทักษะ (4 ทักษะ/อาชีพ, เลเวลละ 1 แต้ม, อัปได้สูงสุด Lv.5) =================
  const MAX_SKILL_LV = 8;
  const SKILL_TREE = {
    knight: [
      { id: "k_cleave", name: C.skill.k_cleave.name, icon: "💥", kind: "cleave", req: 1, cd: 4000, mult: 1.8, perLv: 0.3, desc: C.skill.k_cleave.desc },
      { id: "k_bash", name: C.skill.k_bash.name, icon: "🛡️", kind: "bash", req: 3, cd: 5000, mult: 1.5, perLv: 0.25, desc: C.skill.k_bash.desc },
      { id: "k_cry", name: C.skill.k_cry.name, icon: "📣", kind: "warcry", req: 5, cd: 14000, mult: 0.3, perLv: 0.06, desc: C.skill.k_cry.desc },
      { id: "k_slam", name: C.skill.k_slam.name, icon: "🌋", kind: "slam", req: 8, cd: 12000, mult: 3.0, perLv: 0.5, desc: C.skill.k_slam.desc },
    ],
    mage: [
      { id: "m_fire", name: C.skill.m_fire.name, icon: "🔥", kind: "projectile", req: 1, cd: 5000, mult: 3.4, perLv: 0.5, desc: C.skill.m_fire.desc },
      { id: "m_ice", name: C.skill.m_ice.name, icon: "❄️", kind: "ice", req: 3, cd: 4500, mult: 2.0, perLv: 0.3, desc: C.skill.m_ice.desc },
      { id: "m_heal", name: C.skill.m_heal.name, icon: "💚", kind: "heal", req: 5, cd: 15000, mult: 0.2, perLv: 0.05, desc: C.skill.m_heal.desc },
      { id: "m_meteor", name: C.skill.m_meteor.name, icon: "☄️", kind: "meteor", req: 8, cd: 14000, mult: 4.0, perLv: 0.7, desc: C.skill.m_meteor.desc },
    ],
    archer: [
      { id: "a_multi", name: C.skill.a_multi.name, icon: "🏹", kind: "multishot", req: 1, cd: 3500, mult: 1.8, perLv: 0.25, desc: C.skill.a_multi.desc },
      { id: "a_power", name: C.skill.a_power.name, icon: "🎯", kind: "power", req: 3, cd: 6000, mult: 3.2, perLv: 0.5, desc: C.skill.a_power.desc },
      { id: "a_rain", name: C.skill.a_rain.name, icon: "🌧️", kind: "rain", req: 5, cd: 11000, mult: 2.2, perLv: 0.35, desc: C.skill.a_rain.desc },
      { id: "a_focus", name: C.skill.a_focus.name, icon: "👁️", kind: "focus", req: 8, cd: 16000, mult: 0.45, perLv: 0.07, desc: C.skill.a_focus.desc },
    ],
    rogue: [
      { id: "r_dash", name: C.skill.r_dash.name, icon: "🗡️", kind: "dash", req: 1, cd: 3000, mult: 3.2, perLv: 0.5, desc: C.skill.r_dash.desc },
      { id: "r_poison", name: C.skill.r_poison.name, icon: "☠️", kind: "poison", req: 3, cd: 6000, mult: 1.2, perLv: 0.2, desc: C.skill.r_poison.desc },
      { id: "r_smoke", name: C.skill.r_smoke.name, icon: "💨", kind: "smoke", req: 5, cd: 13000, mult: 0.6, perLv: 0.1, desc: C.skill.r_smoke.desc },
      { id: "r_kill", name: C.skill.r_kill.name, icon: "💀", kind: "execute", req: 8, cd: 12000, mult: 5.0, perLv: 0.8, desc: C.skill.r_kill.desc },
    ],
  };
  function skillList() { return SKILL_TREE[myChar.classId] || SKILL_TREE.knight; }
  function skillLevel(def) { const st = (myChar.skillLv || {})[def.id] || 0; return def.req === 1 ? Math.max(1, st) : st; }
  function skillMult(def, lv) { return def.mult + def.perLv * (lv - 1); }
  // ---- มานา: กลุ่มพลังแตกต่างตามอาชีพ, ค่าใช้ต่อสกิลเพิ่มตามเลเวลสกิล (+10%/เลเวล) และคูณตามอาชีพ ----
  const CLASS_MANA = {
    knight: { base: 50, per: 5, regen: 0.018, mul: 0.9, name: C.mana.knight },
    mage:   { base: 80, per: 10, regen: 0.03, mul: 1.0, name: C.mana.mage },
    archer: { base: 60, per: 6, regen: 0.022, mul: 1.0, name: C.mana.archer },
    rogue:  { base: 55, per: 5, regen: 0.02, mul: 0.9, name: C.mana.rogue },
  };
  const SKILL_MP = { k_cleave: 12, k_bash: 10, k_cry: 22, k_slam: 32, m_fire: 18, m_ice: 14, m_heal: 24, m_meteor: 42,
    a_multi: 14, a_power: 16, a_rain: 28, a_focus: 22, r_dash: 12, r_poison: 12, r_smoke: 22, r_kill: 32 };
  function manaCfg() { return CLASS_MANA[myChar.classId] || CLASS_MANA.knight; }
  function effMaxMp() { const c = manaCfg(); return c.base + c.per * (myChar.level - 1) + gearStats.mana; }
  function skillMp(def, lv) { return Math.max(1, Math.round((SKILL_MP[def.id] || 15) * (1 + 0.1 * (lv - 1)) * manaCfg().mul)); }
  function gainMp(n) { const cap = effMaxMp(); if (myChar.mp < cap) saveChar({ mp: Math.min(cap, myChar.mp + n) }); }
  function skillCd(def, lv) { return Math.round(def.cd * (1 - 0.05 * (lv - 1)) * (1 - gearStats.cdr / 100)); }
  const skillCdMap = {};
  let atkBuff = { mul: 1, until: 0 };
  let buffRing = null;
  function playerPower() { const b = (4 + myChar.level * 2 + effAtk()) * foodAtkMul() * (1 + gearStats.pctDmg / 100); return Date.now() < atkBuff.until ? Math.round(b * atkBuff.mul) : Math.round(b); }

  // ================= พลังโจมตี / เลือดสูงสุด (มาจากไอเทมที่สวมทั้งหมด) =================
  function effAtk() { return gearStats.atk; }
  function maxHpWith(base) { return Math.max(10, Math.round((base + gearStats.life) * (1 + (gearStats.lifePct || 0) / 100))); }
  function effMaxHp() { return maxHpWith(myChar.maxHp); }
  // ================= วัตถุดิบ (ดรอปจากมอนสเตอร์ ใช้ตีบวก/คราฟต์/ขาย) =================
  const MATERIALS = {
    naga: { icon: "💧", name: C.material.naga, price: 2 }, kumbhan: { icon: "🦷", name: C.material.kumbhan, price: 4 },
    pret: { icon: "🦴", name: C.material.pret, price: 3 }, hera: { icon: "🕸️", name: C.material.hera, price: 3 },
    kochasi: { icon: "🐾", name: C.material.kochasi, price: 8 }, soul: { icon: "💀", name: C.material.soul, price: 12 }, crystal: { icon: "💠", name: C.material.crystal, price: 15 }, core: { icon: "💎", name: C.material.core, price: 40 },
  };
  function matCount(id) { return (myChar.materials || {})[id] || 0; }

  // ================= สายเควส (5 ด่านต่อเนื่อง) =================
  const QUEST_CHAIN = RpgQuests.CHAIN.map((q) => ({ ...q, title: C.quest[q.id].title, desc: C.quest[q.id].desc })); // ตัวนับ/รางวัลอยู่ใน rpg-quests.js
  const INNER_QUESTS = ["q18_frost", "q19_wastes", "q20_abyss"]; // ข้อแรกที่รับรางวัลแถมม้วนระดับ 1
  function questClaimed(c, id) { return (c.questClaimed || []).includes(id); }

  // ================= ตัวละครของเรา (เซฟในเครื่อง) =================
  const defaultChar = {
    level: 1, xp: 0, xpToNext: 20,
    hp: 50, maxHp: 50,
    gold: 20,
    potions: 1,
    x: 400, y: 300,
    questNagaKills: 0, questNagaDone: false,
    questKumbhanKills: 0, questBossKills: 0, questClaimed: [], story: { flags: {} },
    classId: "knight", name: "",
    materials: {}, matTotal: 0, upgBest: 0, zoneBossKills: {}, dungeonBest: 0, soulTotal: 0,
    buffs: {}, bounty: { day: 0, prog: {}, claimed: [] }, rangeBest: 0, caveBest: 0, crystalTotal: 0,
    mp: 50, mpotions: 2, waypoints: {},
    skillPoints: 0, skillLv: {}, skillInit: false,
    titles: [], title: null, counts: {}, // ฉายา (rpg-titles.js)
    gear: null,
  };
  let myChar = { ...defaultChar };
  let saveTimer = null, saveFrozen = false, remoteOpen = false, playFrom = Date.now();
  let stats = { playMs: 0, kills: 0, bosses: 0, scrollBest: 0 };
  const SAVE_EVERY_MS = 30000; // เขียนแต่ละครั้งเข้าคิวซิงก์ — ไม่เขียนทุกเหตุการณ์ (docs/rpg-design.md 6.2)
  function flushSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (saveFrozen) return;
    const now = Date.now(); stats.playMs += document.hidden ? 0 : now - playFrom; playFrom = now;
    stats.bosses = Object.values(myChar.zoneBossKills || {}).reduce((a, b) => a + b, 0);
    stats.scrollBest = (myChar.gear && myChar.gear.scrolls && myChar.gear.scrolls.best) || 0;
    const r = S.write(null, S.fromRuntime(myChar, stats));
    if (!r.ok) { console.warn("save failed:", r.error); if (window.tanotToast) window.tanotToast(RT("st.saveFail"), "err"); }
    else if (r.big) console.warn("save is over " + S.WARN_BYTES + " bytes: " + r.bytes);
  }
  // เหตุผลที่หยุดเกมอยู่ (สลับแอป/จอแนวตั้ง/รอผู้เล่นเลือกเซฟ) — เดินต่อเมื่อไม่เหลือเหตุผล
  const pauses = new Set();
  function setPause(why, stop) {
    if (stop) pauses.add(why); else pauses.delete(why);
    try { if (scene) { if (pauses.size) scene.scene.pause(); else scene.scene.resume(); } } catch (e) { /* ฉากยังไม่พร้อม */ }
    try { if (audioCtx) { if (pauses.has("hidden") || pauses.has("portrait")) audioCtx.suspend(); else audioCtx.resume(); } } catch (e) { /* ข้าม */ }
  }
  // มีเซฟใหม่จากเครื่องอื่นระหว่างเล่น: หยุดเขียนจนผู้เล่นเลือก — ปิดกล่อง/Esc = โหลดของใหม่ (ไม่ทับเงียบ)
  async function remoteSave() {
    if (remoteOpen) return;
    remoteOpen = true; saveFrozen = true;
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    setPause("remote", true);
    const keep = window.tanotConfirm ? await window.tanotConfirm(RT("st.remoteSave"), { okLabel: RT("st.remoteKeep"), cancelLabel: RT("st.remoteLoad") }) : false;
    if (!keep) { window.location.reload(); return; }
    saveFrozen = false; remoteOpen = false; setPause("remote", false); flushSave();
  }
  window.RpgGame = { flush: flushSave, remoteSave };
  function saveChar(patch) {
    Object.assign(myChar, patch);
    // เปลี่ยนเกราะ/ตีบวกจนเลือดสูงสุดลดลง ต้องตัดเลือดปัจจุบันไม่ให้เกินเพดาน
    const capNow = effMaxHp();
    if (myChar.hp > capNow) myChar.hp = capNow;
    const mpCapNow = effMaxMp();
    if (!(myChar.mp >= 0) || myChar.mp > mpCapNow) myChar.mp = mpCapNow;
    renderHud();
    if (!saveTimer) saveTimer = setTimeout(flushSave, SAVE_EVERY_MS);
  }
  try { window.addEventListener("pagehide", flushSave); document.addEventListener("visibilitychange", () => { if (document.hidden) { const t = Date.now(); stats.playMs += t - playFrom; playFrom = t; flushSave(); } else playFrom = Date.now(); setPause("hidden", document.hidden); }); } catch (e) { /* ไม่มี window ก็ข้าม */ }
  {
    const loaded = S.load();
    if (loaded.save) { myChar = { ...defaultChar, ...S.toRuntime(loaded.save) }; stats = { ...stats, ...loaded.save.stats }; }
    myChar.xpToNext = xpForLevel(myChar.level);
    if (!myChar.skillInit) { myChar.skillPoints = Math.max(0, myChar.level - 1); myChar.skillLv = {}; myChar.skillInit = true; }
  }


  // =================  layer: ไอเทมสุ่ม · หินหลอม · แฟลสก์ · กลิ้งหลบ · ต้านทาน · สตั๊น =================
  // (ตรรกะอยู่ใน rpg-core.js, UI อยู่ใน rpg-ui.js — ส่วนนี้เป็นตัวต่อเข้ากับเกม)
  let pAil = {}, pAilIce = null, esNow = 0, lastHurtAt = 0, lastEsTick = 0, lastGearHud = 0, gearOpen = false;
  let rollUntil = 0, rollReadyAt = 0;
  const ROLL_CD = FEEL.ROLL.cd;
  const DTYPE_COLOR = { phys: "#f87171", fire: "#fb923c", cold: "#7dd3fc", lightning: "#fde047", venom: "#c084fc" };
  const groundLoot = [];
  let gearUi = null, lastBagFullToast = 0;

  function ensureGear() {
    const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), counts = (v, ok) => { const o = obj(v); Object.keys(o).forEach((id) => { if (!ok(id) || !(o[id] > 0)) delete o[id]; }); return o; };
    if (!myChar.gear || typeof myChar.gear !== "object") myChar.gear = { v: 3, stones: { awaken: 4, fill: 1 }, yants: { "ys_brutal:0": 1, "ys_effic:0": 1, "ys_swift:0": 1 } };
    const q = myChar.gear;
    q.eq = obj(q.eq); q.inv = (Array.isArray(q.inv) ? q.inv : []).filter((it) => it && P.BASE_BY_ID[it.base]); q.flasks = q.flasks || P.newFlasks();
    [...q.inv, ...Object.values(q.eq)].forEach(P.refreshName); // ชื่อของตามภาษาที่เล่นอยู่
    q.stones = counts(q.stones, (id) => P.STONES[id]); q.yants = counts(q.yants, P.yantParse); q.shards = counts(q.shards, P.shardParse);
    q.paths = P.pathClean(q.paths, myChar.level);
    const s = q.school = { pick: null, nodes: [], open: false, trial: null, ...obj(q.school) };
    s.nodes = Array.isArray(s.nodes) ? s.nodes.filter((n) => n >= 1 && n <= 8) : []; if (!P.SCHOOL_BY_ID[s.pick]) { s.pick = null; s.nodes = []; }
    if (s.pick) s.open = true;
    if (s.open || !P.TRIAL_ORDER.includes(s.trial)) s.trial = null;
    const g = q.scrolls = { uid: 1, done: 0, best: 0, ...obj(q.scrolls), init: true };
    g.bag = (Array.isArray(g.bag) ? g.bag : []).filter((w) => w && w.tier && Array.isArray(w.mods));
    recalcGear();
    esNow = gearStats.es;
  }
  // ---- ม้วนแผนที่ ----
  let mapRun = null, mapsUi = null;
  function scrollsState() { return myChar.gear.scrolls; }
  function giveScroll(w) {
    const g = scrollsState(); if (g.bag.length >= P.SCROLL_BAG_MAX) { toast(RT("m.scrollBagFull"), true); return false; }
    w.uid = g.uid++; g.bag.push(w); return true;
  }
  function mapQuant() { return mapRun && currentArea.id === "mp1" ? P.scrollAggregate(mapRun.way).rew : 0; }
  function scrollDrop(m) {
    // ในแมพ: บอสให้ม้วนที่ mapComplete แล้ว · นอกแมพ: เฉพาะแดนชั้นใน
    if (m.area === "mp1" ? m.boss : !(m.inWorld && isFar(m.homeX, m.homeY))) return;
    const g = scrollsState(), mon = m.boss ? "boss" : (m.rar ? m.rar.rarity : "normal");
    const base = Math.min(Math.max(2, g.best + 2), 1 + Math.floor(myChar.level / 5) + (m.tier >= 3 ? 1 : 0) + (m.boss ? 1 : 0));
    const w = P.rollScrollDrop(mon, gearStats.rarity, base); if (!w) return;
    if (!giveScroll(w)) return;
    const pp = toIso(m.x, m.y); floatDamage(pp.x, pp.y - 70, `🗺️ Map Scroll T${w.tier}`, "#d8b4fe", false); toast(RT("m.scrollGot", { p1: w.tier }));
  }
  const MAP_KINDS = (T) => { const k = ["naga", "kumbhan"]; if (T >= 3) k.push("hera", "pret"); if (T >= 5) k.push("kochasi"); return k; };
  function hideMon(m) { [m.gfx, m.shd, m.bar, m.sbar, m.ring, m.nameTag].forEach((o) => o && o.setVisible && o.setVisible(false)); }
  function configureMap(way) {
    const T = way.tier, A = P.scrollAggregate(way), L = P.scrollLayout(way.seed), tier = Math.max(1, Math.min(5, 2 + Math.floor(T / 3)));
    const slots = monsters.filter((m) => m.area === "mp1"), reg = slots.filter((m) => !m.boss), boss = slots.find((m) => m.boss), kinds = MAP_KINDS(T);
    const active = Math.min(reg.length, Math.round(14 * (1 + A.pack / 100)));
    const dmgMul = 1 + A.dmg / 100 + 0.05 * (T - 1);
    buildMapArea(L);
    reg.forEach((m, i) => {
      if (i >= active) { m.mapActive = false; m.alive = false; m.respawnAt = Infinity; hideMon(m); return; }
      const at = (i % 6) * 4 + Math.floor(i / 6), kind = kinds[Math.floor(L.roll[at] * kinds.length)], cfg = MONSTER_TYPES[kind]; // กระจายให้ครบทุกห้อง
      m.homeX = MAP_DEF.ox + L.mons[at][0]; m.homeY = MAP_DEF.oy + L.mons[at][1]; m.kind = kind; m.tier = tier; m.variant = Math.min(2, tier - 1); m.mapActive = true; m.baseMaxHp = null;
      m.maxHp = Math.round((cfg.hpBase + tier * cfg.hpPerTier) * 1.3 * (1 + 0.2 * (T - 1)) * (1 + A.hp / 100));
      m.mapDmg = dmgMul; m.mapSpd = 1 + A.haste / 100; m.mapRegen = A.regen; m.mapRare = 0.03 + 0.008 * T + (A.rare / 100) * 0.12; m.respawnAt = 0;
      respawnMonster(m);
    });
    if (boss) {
      const bk = T >= 5 ? "kochasi" : T >= 3 ? "pret" : "kumbhan", bc = MONSTER_TYPES[bk];
      boss.kind = bk; boss.tier = Math.min(5, tier + 1); boss.variant = 0; boss.baseMaxHp = null; boss.mapActive = true;
      boss.maxHp = Math.round((bc.hpBase + boss.tier * bc.hpPerTier) * 10 * (1 + 0.2 * (T - 1)) * (1 + A.boss / 100));
      boss.kit = L.kit; boss.title = RT("m.bossTitle", { p1: { slam: RT("m.kit.slam"), barrage: RT("m.kit.barrage"), charge: RT("m.kit.charge"), nova: RT("m.kit.nova"), pools: RT("m.kit.pools") }[boss.kit], T }); boss.mapSpd = 1 + A.haste / 100; boss.mapRegen = A.regen; boss.mapDmg = dmgMul; boss.respawnAt = 0; respawnMonster(boss);
    }
    return { active, boss: !!boss };
  }
  function mapBlocked() { return transitioning || playerDead || currentArea.id !== "world" || Math.hypot(myX - MAP_DEVICE.x, myY - MAP_DEVICE.y) > 3 ? RT("sc.far") : ""; }
  function startMap(uid) {
    const no = mapBlocked(); if (no) { toast("⚠️ " + no); return false; }
    const g = scrollsState(), w = g.bag.find((x) => x.uid === uid); if (!w) return false;
    g.bag = g.bag.filter((x) => x.uid !== uid); mapRun = { way: w, done: false };
    configureMap(w); saveChar({ gear: myChar.gear });
    enterArea("mp1", MAP_DEF.ox + 2, MAP_DEF.oy + MAP_DEF.h - 3); return true;
  }
  function mapAlive() { return monsters.filter((m) => m.area === "mp1" && m.mapActive && m.alive && !m.boss).length; }
  function mapStatusText() {
    if (!mapRun || currentArea.id !== "mp1") return "";
    const boss = monsters.find((m) => m.area === "mp1" && m.boss);
    return mapRun.done ? RT("m.mapDone", { p1: mapRun.way.tier }) : RT("m.mapStatus", { p1: mapRun.way.tier, p2: mapAlive(), p3: boss && boss.alive ? RT("m.bossAlive") : RT("m.bossDead") });
  }
  function mapOnKill(m) { if (mapRun && m.area === "mp1" && m.boss && !mapRun.done) { mapRun.done = true; mapComplete(); } }
  function mapComplete() {
    const w = mapRun.way, A = P.scrollAggregate(w), g = scrollsState();
    const ilvl = Math.max(1, myChar.level + w.tier * 2), n = 2 + Math.floor(w.tier / 2);
    let k = 0;
    for (let i = 0; i < n; i++) { const d = P.rollDrop(ilvl, { mon: "rare", rarity: gearStats.rarity + A.rew }); d.items.forEach((it) => addGround(myX, myY, "mp1", { item: it }, k++)); Object.entries(d.stones).forEach(([stone, c]) => addGround(myX, myY, "mp1", { stone, n: c }, k++)); grantYants(d.yants); }
    const gold = Math.round(40 * w.tier * (1 + A.rew / 100)); saveChar({ gold: myChar.gold + gold });
    const nt = Math.min(P.SCROLL_MAX_TIER, w.tier + (Math.random() < 0.35 ? 1 : 0)), nw = P.rollScroll(nt), got = giveScroll(nw);
    g.done++; g.best = Math.max(g.best, w.tier);
    sfx.levelUp(); shakeCam(300, 0.012);
    toast(RT("m.mapClear", { gold, p2: got ? RT("m.mapClearScroll", { p1: nw.tier }) : "" }));
    saveChar({ gear: myChar.gear });
  }
  let wornYants = []; // ยันต์วิชาที่สวมอยู่ (มีผลกับทุกสกิลที่แท็กตรง)
  function recalcGear() {
    const g = myChar.gear; gearStats = P.sumStats(g.eq); wornYants = P.equippedSkillYants(g.eq);
    P.applySchool(gearStats, g.school, myChar.classId); P.applyPaths(gearStats, g.paths, myChar.classId);
    if (esNow > gearStats.es) esNow = gearStats.es;
  }
  function gearChanged() { recalcGear(); saveChar({ gear: myChar.gear }); syncHero(); if (gearUi && gearUi.isOpen()) gearUi.render(); }
  function gearDerived() {
    return { maxHp: effMaxHp(), power: playerPower(), crit: Math.round((0.12 + gearStats.critChance / 100) * 100), evade: Math.round(P.evadeChance(gearStats.evasion, myChar.level) * 100) };
  }
  let yantUi = null, treeUi = null, schoolUi = null, novelUi = null, titlesUi = null;
  // จัด HUD ฝั่ง DOM: ปุ่มเมนู 5 ปุ่มย่อเป็นแถบไอคอนเดียว, ขวดอยู่เหนือแช็ต, ป้ายสถานะแมพไม่ชนแถบบอส
  function tidyGearHud() {
    try {
      const st = document.createElement("style");
      st.textContent = `.rpg-open,.yantSkill-open,.tr-open,.mp-open,.as-open{bottom:174px!important;width:32px!important;height:32px!important;padding:0!important;font-size:0!important;border-radius:8px!important;display:flex!important;align-items:center;justify-content:center;opacity:.92}
      .rpg-open::before,.yantSkill-open::before,.tr-open::before,.mp-open::before,.as-open::before{font-size:17px;line-height:1}
      .rpg-open{left:10px!important}.yantSkill-open{left:46px!important}.tr-open{left:82px!important}.mp-open{left:118px!important}.as-open{left:154px!important}
      .rpg-open::before{content:"🎒"}.yantSkill-open::before{content:"💎"}.tr-open::before{content:"🌳"}.mp-open::before{content:"🗺️"}.as-open::before{content:"👑"}
      .rpg-open:hover,.yantSkill-open:hover,.tr-open:hover,.mp-open:hover,.as-open:hover{opacity:1;transform:translateY(-1px)}
      .rpg-hud{display:contents!important}.rpg-flask{position:absolute!important}.rpg-flask svg{width:100%!important;height:100%!important;display:block}.rpg-flask .key{top:30%!important;font-size:11px!important}.rpg-side{position:absolute!important}.rpg-status{bottom:210px!important}.mp-stat{top:56px!important;font-size:11px!important;padding:2px 10px!important}`;
      document.head.appendChild(st);
      [[".rpg-open", RT("m.open.items")], [".yantSkill-open", RT("m.open.yantSkill")], [".tr-open", RT("m.open.path")], [".mp-open", RT("sc.open")], [".as-open", RT("m.open.school")]].forEach(([q, t]) => { const b = document.querySelector(q); if (b) { b.title = t; b.setAttribute("aria-label", t); } });
    } catch (e) { /* ไม่กระทบเกม */ }
  }
  function initGearUi() {
    const base = {
      gear: () => myChar.gear, cls: () => myChar.classId, level: () => myChar.level, changed: gearChanged, toast: (m) => toast(m), gold: () => myChar.gold,
      addGold: (n) => { saveChar({ gold: myChar.gold + n }); sfx.buy(); }, spendGold: (n) => { saveChar({ gold: myChar.gold - n }); sfx.buy(); },
      onToggle: (o) => { gearOpen = o; if (!o) flushSave(); if (o) sfx.open(); else sfx.close(); },
    };
    treeUi = RpgPath.create({ ...base, paths: () => myChar.gear.paths });
    schoolUi = RpgSchool.create({ ...base, best: () => scrollsState().best, state: () => myChar.gear.school, bossName: zoneBossName });
    novelUi = RpgNovel.create({ char: () => myChar, read: (ids) => saveChar({ novelRead: ids }), onToggle: base.onToggle });
    titlesUi = RpgTitles.create({ char: () => myChar, wear: (id) => { saveChar({ title: id }); sfx.quest(); }, onToggle: base.onToggle });
    mapsUi = RpgScroll.create({ ...base, state: scrollsState, start: startMap, blocked: mapBlocked });
    yantUi = RpgYant.create({ ...base, skills: skillList, canMerge: nearForge, atShop: nearRishi });
    gearUi = RpgUi.create({ ...base, state: base.gear, stats: () => gearStats, derived: gearDerived, useFlask: (k) => (k === "life" ? usePotion() : useManaPotion()), stoneUsed: () => dailyStep("refine") });
    tidyGearHud(); placeGearDom();
  }

  // ---- ฉายา: ตรวจทุกครึ่งวินาที (รอบแรกหลังโหลด = เซฟเดิมได้ของย้อนหลังทันที) ----
  let lastTitleCheck = 0;
  function titleGift(g) {
    if (g.gold) { saveChar({ gold: myChar.gold + g.gold }); return true; }
    const s = myChar.gear.stones; s[g.stone] = (s[g.stone] || 0) + g.n; gearChanged(); return true;
  }
  function checkTitles(first) {
    const r = RpgTitles.award(myChar, titleGift); if (!r.got.length) return;
    saveChar({ titles: r.titles }); flushSave(); sfx.quest(); titlesUi.render();
    const g = r.got.length === 1 && RpgTitles.giftText(RpgTitles.LIST.find((t) => t.id === r.got[0]).gift);
    const say = () => toast(r.got.length > 1 ? RT("tl.gotMany", { n: r.got.length }) : RT("tl.got", { t: RpgTitles.name(r.got[0]) }) + (g ? ` · ${g}` : ""));
    if (first) scene.time.delayedCall(2500, say); else say(); // ตอนเข้าเกม ข้อความสภาพอากาศขึ้นพร้อมกันแล้วทับ
  }
  // ป้ายเหนือหัว: ฉายาอยู่บรรทัดบน เลเวลอยู่ตำแหน่งเดิม
  function syncLabel() {
    const t = RpgTitles.name(RpgTitles.worn(myChar)), txt = `${t ? t + "\n" : ""}Lv.${myChar.level}`; if (myLabel.text === txt) return;
    myLabel.setText(txt).setAlign("center").setOrigin(0.5, t ? 0.75 : 0.5).setColor(t ? "#ffe9a8" : "#ffffff").setStroke("#000000", t ? 3 : 0);
  }

  // ---- ยันต์เข้ากระเป๋าโดยตรง (ไม่ตกพื้น) ----
  function grantYants(yants) {
    const ids = Object.keys(yants || {}); if (!ids.length) return;
    ids.forEach((id) => { P.yantGive(myChar.gear.yants, id, yants[id]); toast(RT("m.gotElemYant", { p1: P.yantIcon(id), p2: P.yantName(id), n: yants[id] })); });
    sfx.potion(); gearChanged();
  }
  // ---- ไอเทมตกพื้น ----
  function addGround(gx, gy, area, pay, idx) {
    const ang = Math.random() * Math.PI * 2, r = 0.35 + Math.random() * 0.5 + (idx || 0) * 0.18;
    const x = gx + Math.cos(ang) * r, y = gy + Math.sin(ang) * r;
    const p = toIso(x, y), it = pay.item;
    const col = it ? P.RARITY[it.rarity].color : (pay.stone === "strip" || pay.stone === "embed" ? "#ffffff" : "#fde68a");
    const strong = it ? it.rarity !== "normal" : true;
    const label = it ? `${it.icon} ${it.name}` : `${P.STONES[pay.stone].icon} ${P.STONES[pay.stone].name}${pay.n > 1 ? " ×" + pay.n : ""}`;
    // สไปรต์ของตกพื้น (ถุง/หีบ/หินหลอม) + ป้ายชื่อ + ลำแสงสำหรับของดี
    const key = it ? (it.rarity === "unique" ? "loot_chest_u" : it.rarity === "rare" ? "loot_chest" : "loot_sack") : "stone_" + pay.stone;
    const wDisp = it ? (it.rarity === "unique" || it.rarity === "rare" ? 30 : 22) : 16;
    const spr = scene.add.image(p.x, p.y + 2, key).setOrigin(0.5, 0.88).setDepth(isoDepth(x, y) + 3).setInteractive({ useHandCursor: true });
    spr.setScale(wDisp / spr.width);
    let lshd = null;
    if (area === "world") { if (key === "loot_sack") spr.setTint(worldTint(x, y, 0.45)); lshd = scene.add.ellipse(p.x + 3, p.y + 3, wDisp * 0.85, wDisp * 0.3, worldShadowColor(x, y), 0.4).setDepth(-18800); }
    const sh = spr.displayHeight;
    scene.tweens.add({ targets: spr, y: { from: p.y - 34, to: p.y + 2 }, duration: 380, ease: "Bounce.easeOut" });
    const t = scene.add.text(p.x, p.y - sh * 0.9 - 6, label, { fontSize: strong ? "12px" : "10px", color: col, backgroundColor: "#000000b8", padding: { x: 4, y: 2 }, fontStyle: strong ? "bold" : "normal" })
      .setOrigin(0.5).setDepth(90000 + isoDepth(x, y)).setInteractive({ useHandCursor: true });
    let beam = null;
    if ((it && (it.rarity === "rare" || it.rarity === "unique")) || (pay.stone && ["strip", "embed"].includes(pay.stone))) {
      beam = scene.add.image(p.x, p.y + 2, "loot_beam").setOrigin(0.5, 1).setDisplaySize(18, 110).setTint(Phaser.Display.Color.HexStringToColor(col).color).setBlendMode(Phaser.BlendModes.ADD).setDepth(isoDepth(x, y) + 2);
      scene.tweens.add({ targets: beam, alpha: 0.35, duration: 800, yoyo: true, repeat: -1 });
    }
    for (let pass = 0; pass < groundLoot.length; pass++) { // ของตกกองเดียวกัน: ดันป้ายขึ้นจนไม่ทับใคร
      const hit = groundLoot.find((o) => o.area === area && Math.abs(o.t.x - t.x) < (o.t.width + t.width) / 2 && Math.abs(o.t.y - t.y) < (o.t.height + t.height) / 2);
      if (!hit) break;
      t.y = hit.t.y - (hit.t.height + t.height) / 2 - 1;
    }
    const g = { x, y, area, pay, t, spr, beam, lshd, born: Date.now(), nextTry: 0 };
    const onTap = () => { if (area !== currentArea.id) return; if (Math.hypot(myX - g.x, myY - g.y) < 2.6) pickupGround(g); else toast(RT("m.walkCloser"), true); };
    t.on("pointerdown", onTap); spr.on("pointerdown", onTap);
    groundLoot.push(g);
    if (it && (it.rarity === "unique" || it.gid)) { sfx.levelUp(); toast(RT("m.relicGot", { p1: it.name })); }
  }
  function bagFullText() { return `${RT("m.bagFull")} ${myChar.gear.inv.length}/${P.BAG_SIZE}`; }
  function removeGround(g) { scene.tweens.killTweensOf([g.spr, g.beam].filter(Boolean)); g.t.destroy(); g.spr.destroy(); if (g.lshd) g.lshd.destroy(); if (g.beam) g.beam.destroy(); const i = groundLoot.indexOf(g); if (i >= 0) groundLoot.splice(i, 1); }
  function pickupGround(g) {
    const q = myChar.gear, pay = g.pay;
    if (pay.item) {
      if (q.inv.length >= P.BAG_SIZE) { if (Date.now() - lastBagFullToast > 2500) { lastBagFullToast = Date.now(); toast(bagFullText(), true); sfx.deny(); } return false; }
      q.inv.push(pay.item);
    } else { q.stones[pay.stone] = (q.stones[pay.stone] || 0) + pay.n; }
    removeGround(g); sfx.potion(); gearChanged();
    const mp = myIsoPos(); floatDamage(mp.x, mp.y - 44, pay.item ? pay.item.icon : P.STONES[pay.stone].icon, "#ffffff");
    return true;
  }
  function updateGroundLoot(nowMs) {
    for (let i = groundLoot.length - 1; i >= 0; i--) {
      const g = groundLoot[i];
      if (nowMs - g.born > 180000) { removeGround(g); continue; }
      const vis = g.area === currentArea.id && !playerDead;
      g.t.setVisible(vis); g.spr.setVisible(vis); if (g.beam) g.beam.setVisible(vis);
      if (!vis || nowMs < g.nextTry) continue;
      const auto = g.pay.stone || g.pay.item.rarity !== "normal" || g.pay.item.gid;   // ฟิลเตอร์: ของธรรมดาต้องแตะเก็บเอง
      if (auto && Math.hypot(myX - g.x, myY - g.y) < 1.1) { if (!pickupGround(g)) g.nextTry = nowMs + 1500; }
    }
  }
  function gearDrop(m) {
    const q = myChar.gear, isMagicPlus = m.rar && (m.rar.rarity === "magic" || m.rar.rarity === "rare");
    const ilvl = Math.max(1, myChar.level + m.tier + (m.boss ? 3 : 0) + (m.dungeon ? 1 : 0));
    const mon = m.boss ? "boss" : (m.rar ? m.rar.rarity : "normal");
    const d = P.rollDrop(ilvl, { mon, rarity: gearStats.rarity + mapQuant() });
    const area = m.area || "world";
    let k = 0;
    d.items.forEach((it) => addGround(m.x, m.y, area, { item: it }, k++));
    Object.entries(d.stones).forEach(([stone, n]) => addGround(m.x, m.y, area, { stone, n }, k++));
    grantYants(d.yants);
    const bonus = m.boss ? 4 : isMagicPlus ? 2 : 1;
    P.flaskGain(q.flasks, "life", 6 * bonus, gearStats.flaskCharge); P.flaskGain(q.flasks, "mana", 4 * bonus, gearStats.flaskCharge);
    if (gearStats.lifeOnKill > 0 && myChar.hp > 0) saveChar({ hp: Math.min(effMaxHp(), myChar.hp + gearStats.lifeOnKill) });
    scrollDrop(m); mapOnKill(m); trialKill(m);
    saveChar({ gear: q });
  }

  // ---- รับดาเมจ: หลบ → ต้านทาน/เกราะ → ES → เลือด ----
  const playerSafe = () => currentArea.id === "world" && inVillage(myX, myY); // ในหมู่บ้านไม่โดนดาเมจจากมอน
  function applyPlayerDamage(raw, dtype, monLevel, fromGx, fromGy) {
    if (playerSafe()) return 0;
    const mp = myIsoPos();
    if (Math.random() < P.evadeChance(gearStats.evasion, monLevel)) { floatDamage(mp.x, mp.y - 30, RT("m.dodge"), "#a7f3d0"); return 0; }
    const dmg = Math.max(1, Math.round(P.mitigate(raw, dtype, gearStats) * dmgTakenMul()));
    const r = P.takeHit(esNow, myChar.hp, dmg);
    esNow = r.es; lastHurtAt = Date.now();
    saveChar({ hp: Math.max(0, r.life) });
    floatDamage(mp.x, mp.y - 30, `-${dmg}`, r.absorbed >= dmg ? "#38bdf8" : (DTYPE_COLOR[dtype] || "#f87171"));
    if (dtype === "fire" || dtype === "cold" || dtype === "lightning") applyPlayerAilments(dtype, dmg);
    return dmg;
  }
  // ---- ailments บนผู้เล่น: ค่าต้านทาน = ครึ่งหนึ่งของเลือดสูงสุด, ต้านทานธาตุลดดาเมจจึงลดโอกาสติดด้วย ----
  function pAilActive(k, now) { const a = pAil[k]; return a && (now || Date.now()) < a.until ? a : null; }
  function pChillMul() { const c = pAilActive("chill"); return c ? 1 - c.slow * 0.6 : 1; }
  function applyPlayerAilments(dtype, dmg) {
    const now = Date.now(), mp = myIsoPos(), parts = { phys: 0, fire: 0, cold: 0, lightning: 0 }; parts[dtype] = dmg;
    P.rollAilments(parts, effMaxHp() * 0.5, { player: true }).forEach((a) => {
      if (a.t === "ignite" && (!pAilActive("ignite", now) || a.dps >= pAil.ignite.dps)) { const was = !!pAilActive("ignite", now); pAil.ignite = { until: now + a.ms, dps: a.dps, next: was ? pAil.ignite.next : now + 1000 }; if (!was) floatDamage(mp.x, mp.y - 50, RT("m.ail.ignite"), "#fb923c"); }
      else if (a.t === "chill" && (!pAilActive("chill", now) || a.slow >= pAil.chill.slow)) { const was = !!pAilActive("chill", now); pAil.chill = { until: now + a.ms, slow: a.slow }; if (!was) floatDamage(mp.x, mp.y - 50, RT("m.ail.chill"), "#7dd3fc"); }
      else if (a.t === "shock" && (!pAilActive("shock", now) || a.mag >= pAil.shock.mag)) { const was = !!pAilActive("shock", now); pAil.shock = { until: now + a.ms, mag: a.mag }; if (!was) floatDamage(mp.x, mp.y - 50, RT("m.ail.shock"), "#fde047"); }
      else if (a.t === "freezeBuild" && now >= (pAil.frozenUntil || 0)) {
        if (a.direct || P.freezeStep(pAil, a.add, now, 1.5)) { pAil.frozenUntil = now + P.AIL.P_FREEZE_MS; pAil.frz = null; velX = 0; velY = 0; floatDamage(mp.x, mp.y - 50, RT("m.ail.freeze"), "#bae6fd", true); }
      }
    });
  }
  function playerAilmentStep(now) {
    if (playerDead) { pAil = {}; if (pAilIce) { pAilIce.destroy(); pAilIce = null; } return; }
    const mp = myIsoPos();
    if (pAil.ignite) {
      if (now >= pAil.ignite.until) pAil.ignite = null;
      else if (now >= pAil.ignite.next) {
        pAil.ignite.next += 1000;
        const r = P.takeHit(esNow, myChar.hp, Math.max(1, Math.round(pAil.ignite.dps * dmgTakenMul())));
        esNow = r.es; lastHurtAt = now; saveChar({ hp: Math.max(0, r.life) });
        floatDamage(mp.x, mp.y - 30, "-" + pAil.ignite.dps, "#fb923c");
        if (myChar.hp <= 0) { playerDie(); return; }
      }
    }
    const frozen = now < (pAil.frozenUntil || 0);
    if (frozen && !pAilIce) pAilIce = RpgFx.ice(scene, mp.x, mp.y, 1);
    if (pAilIce) { if (frozen) pAilIce.setPosition(mp.x, mp.y).setDepth(isoDepth(myX, myY) + 2); else { pAilIce.destroy(); pAilIce = null; } }
  }
  function playerStatusList(now) {
    const out = [], add = (k, i, ms) => { if (ms > 0) out.push({ i, s: Math.ceil(ms / 1000) }); };
    if (pAil.ignite && now < pAil.ignite.until) add("ignite", "🔥", pAil.ignite.until - now);
    if (pAil.chill && now < pAil.chill.until) add("chill", "❄️", pAil.chill.until - now);
    if (pAil.shock && now < pAil.shock.until) add("shock", "⚡", pAil.shock.until - now);
    if (now < (pAil.frozenUntil || 0)) add("frz", "🧊", pAil.frozenUntil - now);
    return out;
  }
  function monsterDType(m) {
    if (m.rar && m.rar.dtype) return m.rar.dtype;
    if (m.area && m.area !== "world") return m.cave ? "cold" : "phys";
    return P.monsterDamageType(biomeAt(Math.floor(m.homeX), Math.floor(m.homeY)), m.kind);
  }

  // ---- กลิ้งหลบ (Shift) ----
  // ตัดได้ทุกท่าทุกเวลา ไปทางที่กำลังกดเดิน (ไม่กด = ทางที่หัน) · ดาเมจที่ปล่อยไปแล้วยังโดน
  function dodgeRoll() {
    if (uiLocked()) return;
    const R = FEEL.ROLL, now = Date.now(), wait = Math.max(rollReadyAt, pAil.frozenUntil || 0) - now;
    if (wait > 0) { pressAhead(wait, dodgeRoll); return; }
    queued = null; endRecovery(true);
    rollReadyAt = now + ROLL_CD; rollUntil = now + R.lock; invulnUntil = Math.max(invulnUntil, now + R.invuln);
    const inp = moveInput(); if (inp.on) myDir = compassFromScreen(inp.x, inp.y);
    const v = inp.on ? [inp.x, inp.y] : DIR_VEC[myDir] || DIR_VEC[2], len = Math.hypot(v[0], v[1]) || 1;
    const sx = (v[0] / len) * R.px, sy = (v[1] / len) * R.px * 0.8;
    const to = clearPath((sx / (TILE_W / 2) + sy / (TILE_H / 2)) / 2, (sy / (TILE_H / 2) - sx / (TILE_W / 2)) / 2);
    velX = 0; velY = 0;
    dashTo(to.x, to.y, R.ms, R.lock);
    const runKey = `${myChar.classId}_run_${myDir}`;
    if (myBody.isReal && scene.anims.exists(runKey)) { myBody.spriteRef.play(runKey); myBody.spriteRef.anims.timeScale = 2; }
    ghostTrail(); scene.time.delayedCall(70, ghostTrail); scene.time.delayedCall(140, ghostTrail);
    const ip = myIsoPos(); dustPuff(ip.x, ip.y + 3, terrainAt(myX, myY));
    scene.tweens.add({ targets: myBody, scaleY: 0.78, duration: 120, yoyo: true });
    playNoise(0.14, 0.09, "bandpass", 1200, 0.8);
  }

  // ---- มอนสเตอร์ magic / rare ----
  function applyMonsterRarity(m) {
    const r = P.rollMonsterRarity(m.tier, { boss: !!m.boss, rareBonus: (m.mapRare || 0) + (m.campLeader ? 5 : 0) }); // หัวหน้าค่ายเป็นแรร์เสมอ
    m.rar = r;
    if (m.baseMaxHp == null) m.baseMaxHp = m.maxHp;
    if (!m.boss) { m.maxHp = Math.round(m.baseMaxHp * r.hpMul); m.hp = m.maxHp; }
    m.stunRes = r.stunRes; m.stunBar = 0; m.crushUntil = 0;
  }
  function decorateRarityMonster(sc, m, p) {
    const r = m.rar;
    m.sbar = sc.add.rectangle(p.x, p.y - m.barY0 + 6, m.barW0, 2, 0xfacc15).setDepth(isoDepth(m.x, m.y) + 1).setOrigin(0.5);
    m.sbar.width = 0.01;
    if (!r || (r.rarity !== "magic" && r.rarity !== "rare")) return;
    const col = r.rarity === "rare" ? 0xffe066 : 0x8888ff, css = r.rarity === "rare" ? "#ffe066" : "#aab4ff";
    m.bar.setFillStyle(col);
    m.ring = sc.add.ellipse(p.x, p.y, 40, 16, col, 0.22).setStrokeStyle(2, col, 0.85).setDepth(isoDepth(m.x, m.y) - 1);
    m.nameTag = sc.add.text(p.x, p.y - m.barY0 - 12, `${r.names.join(" ")} ${MONSTER_TYPES[m.kind].name}`, { fontSize: "11px", color: css, fontStyle: "bold", stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5).setDepth(isoDepth(m.x, m.y) + 2);
    if (r.rarity === "rare") m.gfx.setScale(m.baseScale * 1.15);
  }
  // ================= ailments บนมอนสเตอร์ (ตามกลไก ) =================
  // ธาตุ/โอกาสเลือดออกของสกิล: elem = แปลงดาเมจทั้งฮิตเป็นธาตุนั้น ; bleed = โอกาสทำให้เลือดออก
  const SKILL_CTX = {
    k_cleave: { bleed: 0.25 }, k_bash: { bleed: 0.2 }, k_slam: { bleed: 0.4 }, r_dash: { bleed: 0.3 }, a_power: { bleed: 0.3 },
    m_fire: { elem: "fire" }, m_ice: { elem: "cold" }, m_meteor: { elem: "fire" },
  };
  const ELEM_CSS = { fire: "#fb923c", cold: "#7dd3fc", lightning: "#fde047", phys: "#fbbf24" };
  let curElem = null, curBleed = null, curDot = false, curHitColor = null, curAilBonus = 0, curCritBonus = 0;
  function safeApplyBase(t, d, l, q) { return safeApply(t, d, l, q); }
  function monAilActive(m, k, now) { const a = m.ail && m.ail[k]; return a && now < (a.until || 0) ? a : null; }
  function chillMul(m, now) { const c = monAilActive(m, "chill", now); return c ? 1 - c.slow : 1; }
  function monThreshold(m) { return Math.max(1, m.maxHp * (m.boss ? 0.5 : 1)); }
  function monFreezeRes(m) { return m.boss ? 3 : m.rar && m.rar.rarity === "rare" ? 2 : m.rar && m.rar.rarity === "magic" ? 1.3 : 1; }
  // คำนวณดาเมจจริงของฮิต: แยกกายภาพ/ธาตุ, ต้านทานธาตุของมอนสเตอร์, ช็อตเพิ่มดาเมจ แล้วสุ่มสถานะผิดปกติ
  function gearHit(m, dmg) {
    const now = Date.now(), parts = { phys: 0, fire: 0, cold: 0, lightning: 0 };
    if (curElem) parts[curElem] = dmg; else parts.phys = dmg;
    if (!curDot) { parts.fire += gearStats.addFire; parts.cold += gearStats.addCold; parts.lightning += gearStats.addLight; }
    const own = monsterDType(m); // มอนสเตอร์ต้านทานธาตุของตัวเองครึ่งหนึ่ง
    if (own === "fire" || own === "cold" || own === "lightning") parts[own] = Math.round(parts[own] * 0.5);
    const sh = monAilActive(m, "shock", now);
    const mul = sh ? 1 + sh.mag : 1;
    let total = 0, top = "phys", topV = -1;
    for (const k of ["phys", "fire", "cold", "lightning"]) { parts[k] = Math.round(parts[k] * mul); total += parts[k]; if (parts[k] > topV) { topV = parts[k]; top = k; } }
    curHitColor = ELEM_CSS[top];
    if (curDot) return Math.max(1, total);
    const cls = myChar.classId, bc = curBleed != null ? curBleed : (cls === "knight" || cls === "rogue" ? 0.08 : 0);
    const res = P.rollAilments(parts, monThreshold(m), { ailChance: gearStats.ailChance + curAilBonus * 100, bleedChance: bc });
    res.forEach((a) => applyMonAilment(m, a, now));
    return Math.max(1, total);
  }
  function ailFloat(m, text, color) { const p = toIso(m.x, m.y); floatDamage(p.x, p.y - 44, text, color, false); }
  function applyMonAilment(m, a, now) {
    const al = m.ail || (m.ail = {});
    if (a.t === "ignite") { if (!monAilActive(m, "ignite", now) || a.dps >= al.ignite.dps) { const was = !!monAilActive(m, "ignite", now); al.ignite = { until: now + a.ms, dps: a.dps, next: (was ? al.ignite.next : now + 1000) }; if (!was) ailFloat(m, RT("m.ail.ignite"), "#fb923c"); } }
    else if (a.t === "chill") { if (!monAilActive(m, "chill", now) || a.slow >= al.chill.slow) { const was = !!monAilActive(m, "chill", now); al.chill = { until: now + a.ms, slow: a.slow }; if (!was) ailFloat(m, RT("m.ail.chill"), "#7dd3fc"); } }
    else if (a.t === "shock") { if (!monAilActive(m, "shock", now) || a.mag >= al.shock.mag) { const was = !!monAilActive(m, "shock", now); al.shock = { until: now + a.ms, mag: a.mag }; if (!was) ailFloat(m, RT("m.ail.shock"), "#fde047"); } }
    else if (a.t === "bleed") { if (!monAilActive(m, "bleed", now) || a.dps >= al.bleed.dps) { const was = !!monAilActive(m, "bleed", now); al.bleed = { until: now + a.ms, dps: a.dps, next: (was ? al.bleed.next : now + 1000) }; if (!was) ailFloat(m, RT("m.ail.bleed"), "#f87171"); } }
    else if (a.t === "freezeBuild") {
      if (now < (al.frozenUntil || 0) || owns(m, "cold")) return;
      if (P.freezeStep(m, a.add, now, monFreezeRes(m))) {
        const ms = P.AIL.FREEZE_MS * (m.boss ? 0.4 : 1);
        al.frozenUntil = now + ms; m.stunUntil = Math.max(m.stunUntil || 0, al.frozenUntil);
        ailFloat(m, RT("m.ail.freeze"), "#bae6fd"); shakeCam(110, 0.005);
      }
    }
  }
  function owns(m, el) { return monsterDType(m) === el; } // มอนสเตอร์ธาตุเย็นไม่ติดแข็ง
  function dotHit(m, dmg, elem) {
    if (!m.alive) return;
    const pe = curElem, pd = curDot; curElem = elem; curDot = true;
    try { applyDamage({ type: "monster", ref: m }, dmg, "", true); } finally { curElem = pe; curDot = pd; }
  }
  // ทุกเฟรม: ดาเมจต่อเนื่อง หมดเวลา สี ไอคอน ก้อนน้ำแข็ง
  function monsterAilmentStep(m, now, p, stunned) {
    const a = m.ail; if (!a) return;
    if (a.ignite) { if (now >= a.ignite.until) a.ignite = null; else if (now >= a.ignite.next) { a.ignite.next += 1000; dotHit(m, a.ignite.dps, "fire"); } }
    if (!m.alive) return;
    if (a.bleed) { if (now >= a.bleed.until) a.bleed = null; else if (now >= a.bleed.next) { a.bleed.next += 1000; dotHit(m, a.bleed.dps * (m.isMoving ? 2 : 1), "phys"); } }
    if (!m.alive) return;
    if (a.chill && now >= a.chill.until) a.chill = null;
    if (a.shock && now >= a.shock.until) a.shock = null;
    const frozen = now < (a.frozenUntil || 0);
    if (!frozen && a.frozenUntil) { a.frozenUntil = 0; }
    if (frozen && !m.iceFx) m.iceFx = RpgFx.ice(scene, p.x, p.y, m.boss ? 1.5 : 0.9);
    if (m.iceFx) { if (frozen) m.iceFx.setPosition(p.x, p.y).setDepth(isoDepth(m.x, m.y) + 1); else { m.iceFx.destroy(); m.iceFx = null; } }
    // สีตัว (ตอนไม่ได้สตั๊น/แข็ง เพราะสีสตั๊นใช้ของเดิม)
    const tintCol = a.shock ? (Math.floor(now / 140) % 2 ? 0xfff08a : 0xffffff) : a.ignite ? 0xffa060 : a.bleed ? 0xff9a9a : a.chill ? 0x9bd8ff : null;
    if (!stunned && !frozen) {
      if (tintCol != null) { m.gfx.setTint(tintCol); m.ailTinted = true; }
      else if (m.ailTinted) { monTint(m); m.ailTinted = false; }
    }
    if (a.chill && m.gfx.anims) m.gfx.anims.timeScale = 1 - a.chill.slow * 0.8; else if (m.gfx.anims && m.gfx.anims.timeScale !== 1 && !stunned) m.gfx.anims.timeScale = 1;
    if (a.ignite && now % 400 < 30) trailDot(p.x + (Math.random() - 0.5) * 14, p.y - 20 - Math.random() * 14, 0xfb923c, 3);
    const icons = (a.ignite ? "🔥" : "") + (a.chill ? "❄️" : "") + (frozen ? "🧊" : "") + (a.shock ? "⚡" : "") + (a.bleed ? "🩸" : "");
    if (icons) {
      if (!m.ailTxt) m.ailTxt = scene.add.text(p.x, p.y, icons, { fontSize: "11px", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5);
      if (m.ailTxt.text !== icons) m.ailTxt.setText(icons);
      m.ailTxt.setPosition(p.x, p.y - m.barY0 - (m.nameTag ? 26 : 12)).setDepth(isoDepth(m.x, m.y) + 3).setVisible(true);
    } else if (m.ailTxt) m.ailTxt.setVisible(false);
  }
  function gearKillFx(m) {
    const now = Date.now(), p = toIso(m.x, m.y);
    if (m.ail && now < (m.ail.frozenUntil || 0) && !m.boss) { // แข็งแล้วตาย = แตกกระจาย
      for (let i = 0; i < 10; i++) trailDot(p.x + (Math.random() - 0.5) * 30, p.y - 10 - Math.random() * 30, 0xbae6fd, 5);
      floatDamage(p.x, p.y - 50, RT("m.ail.shatter"), "#bae6fd", true);
    }
    gearResetAil(m);
  }
  function gearResetAil(m) {
    m.ail = null; m.frz = null; m.ailTinted = false; m.isMoving = false;
    if (m.iceFx) { m.iceFx.destroy(); m.iceFx = null; }
    if (m.ailTxt) { m.ailTxt.destroy(); m.ailTxt = null; }
  }

  function monsterStunStep(m, dmg) {
    if (!m.alive || curDot) return dmg;
    const now = Date.now();
    if (now < (m.crushUntil || 0)) { dmg = Math.round(dmg * P.CRUSH_MULT); }
    if (now >= (m.stunUntil || 0) && P.stunBuildUp(m, dmg, gearStats.stunBuild)) {
      m.stunUntil = now + P.STUN_MS * (m.boss ? 0.5 : 1); m.crushUntil = m.stunUntil;
      const p = toIso(m.x, m.y); floatDamage(p.x, p.y - 40, RT("m.ail.stun"), "#fde047", true); shakeCam(140, 0.007);
    }
    return dmg;
  }

  window.__rpgDebug = { village: () => ({ ...VILLAGE, gates: GATES }), inVillage: (x, y, pad) => inVillage(x, y, pad), worldSpots: () => interactables.filter((i) => i.area === "world").map((i) => ({ x: i.x, y: i.y, r: i.r })), iso: (x, y) => toIso(x, y), bigMap: () => hud.big, moving: () => transitioning, biomeAt: (x, y) => biomeAt(x, y), pocketAt: (x, y) => pocketAt(x, y), nests: () => nests, decor: () => decorTiles.filter((t) => t.img).length, waypoints: () => WAYPOINTS, grid: () => [GRID_W, GRID_H], spawnMonster: (f) => spawnMonster(f), school: () => myChar.gear.school, maps: { state: () => scrollsState(), configure: (w) => { mapRun = { way: w, done: false }; return configureMap(w); }, alive: () => mapAlive(), run: () => mapRun, status: mapStatusText, setArea: (id) => { currentArea = AREAS[id]; }, quant: mapQuant }, warp: (x, y) => { myX = x; myY = y; }, parked: () => parked.concat(still.o), me: () => [myX, myY], paths: () => myChar.gear.paths, maxHp: () => effMaxHp(), recalc: () => recalcGear(), syncHero: () => syncHero(), maxMp: () => effMaxMp(), gear: () => myChar.gear, area: () => currentArea.id, titles: { check: () => checkTitles(), open: (v) => titlesUi.toggle(v !== false), label: () => myLabel }, hour: (h) => { gameHourNow = h; }, panels: { menu: () => openMenuUI(), quest: (p) => openQuestUI(p), smith: () => openSmithNpc(), forgeMenu: () => openForgeMenu(), say: (who, lines) => openDialogueUI(who, lines), forge: () => openForgeUI(), craft: (p) => openCraftUI(p), shop: () => openShopUI(), cook: () => openCookNpc(), trainer: () => openTrainerNpc(), rishi: () => openRishiNpc(), close: () => closePanelUI() }, cast: (i, e) => castSkill(i, e), skillList: () => skillList(), gearDrop, applyPlayerDamage, dodgeRoll, pickupGround, groundLoot, monsters: () => monsters, applyDamage: (...a) => applyDamage(...a), stats: () => gearStats, esNow: () => esNow, safe: () => Date.now() < invulnUntil, walls: () => treePositions, shake: (v) => setShakeOn(v), chars: () => myChar, telegraph: (m, p) => monsterTelegraph(m, p), pAil: () => pAil, ctx: (e, b) => { curElem = e; curBleed = b; } }; // สำหรับเทสต์/ดีบัก
  window.__rpgDebug.reach = () => { const seen = new Set(), q = [[Math.round(WORLD_CENTER.x), Math.round(WORLD_CENTER.y)]]; const key = (x, y) => x * 1000 + y; seen.add(key(q[0][0], q[0][1])); while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 1 || ny < 1 || nx >= GRID_W - 1 || ny >= GRID_H - 1 || seen.has(key(nx, ny))) continue; if (elevAt(nx, ny) > 0.56 || poolAt(nx, ny)) continue; seen.add(key(nx, ny)); q.push([nx, ny]); } } return worldChests.map((c) => seen.has(key(Math.round(c.gx), Math.round(c.gy)))); }; window.__rpgDebug.tp = (x, y) => { myX = x; myY = y; }; window.__rpgDebug.solid = (x, y) => collidesWithTree(x, y); window.__rpgDebug.goArea = (id, x, y) => enterArea(id, x, y); window.__rpgDebug.core = { sync: () => syncCore(), art: () => coreArt }; window.__rpgDebug.die = () => playerDie(); window.__rpgDebug.worldChests = () => worldChests; window.__rpgDebug.camps = () => worldCamps; window.__rpgDebug.cast = castSkill;  window.__rpgDebug.scene = () => scene; window.__rpgDebug.affinity = (b, k) => P.weaponAffinity(b, k); window.__rpgDebug.telegraph = (m, p) => monsterTelegraph(m, p); window.__rpgDebug.startMap = (tier) => { const g = scrollsState(), w = P.rollScroll(tier); w.uid = g.uid++; g.bag.push(w); myX = MAP_DEVICE.x; myY = MAP_DEVICE.y - 0.8; return startMap(w.uid); }; window.__rpgDebug.mapComplete = () => { mapRun = mapRun || { way: { tier: 3, mods: [] }, done: true }; mapComplete(); }; window.__rpgDebug.ail = applyPlayerAilments; window.__rpgDebug.pAil = () => pAil;  window.__rpgDebug.gearStats = () => gearStats; window.__rpgDebug.skills = () => skillList().map((d) => ({ id: d.id, kind: d.kind })); window.__rpgDebug.areas = () => Object.keys(AREAS); window.__rpgDebug.enter = (id) => { const A = AREAS[id]; if (!A) return false; const ox = A.ox != null ? A.ox + 2 : 10, oy = A.oy != null ? A.oy + Math.max(2, (A.h || 6) - 3) : 10; enterArea(id, ox, oy); return true; }; window.__rpgDebug.areaId = () => currentArea.id; window.__rpgDebug.openChest = (i) => openWorldChest(worldChests[i]); window.__rpgDebug.openQuest = (p) => openQuestUI(p); window.__rpgDebug.talk = (k, n) => openStoryDialogue(k, n);
  Object.assign(window.__rpgDebug, { respawn: (m) => respawnMonster(m), echo: () => syncEcho(), monRaw: (m) => monRawDmg(m) }); window.__rpgDebug.panels.bounty = () => openBountyUI();
  if (!/[?&]debug=1\b/.test(location.search)) delete window.__rpgDebug; // ตะขอสำหรับเทสต์/ดีบัก เปิดเฉพาะ ?debug=1
  ensureGear();
  // ปิดหน้าระหว่างท่าล้ม = เซฟค้าง HP 0 และไม่มีใครเรียกฟื้น (ทองหักไปแล้วตอนตาย)
  if (myChar.hp <= 0) saveChar({ hp: Math.max(1, Math.ceil(effMaxHp() * 0.5)), mp: effMaxMp() });
  initGearUi();
  flushSave();

  // ================= บอสท้ายปราสาท (เลือดอยู่ในหน่วยความจำ ฟื้นตามเวลา) =================
  const TYRANT = P.BALANCE.tyrant, bossDefault = { hp: TYRANT.hp, maxHp: TYRANT.hp, alive: true, respawnAt: 0 };
  let bossState = { ...bossDefault };
  function saveBoss(patch) { bossState = { ...bossState, ...patch }; renderBossBar(); }
  setInterval(() => {
    if (!bossState.alive && bossState.respawnAt && Date.now() > bossState.respawnAt) { bossTurn = 0; saveBoss({ hp: bossDefault.maxHp, maxHp: bossDefault.maxHp, alive: true, respawnAt: 0 }); }
  }, 1000);


  function xpForLevel(L) { return P.xpForLevel(L); } // สูตรอยู่ใน rpg-core.js (มีเทสต์)
  function gainReward(xp, gold, extraMsg) {
    xp = Math.round(xp * (1 + xpBonus()));
    let newXp = myChar.xp + xp, newLevel = myChar.level, newXpToNext = myChar.xpToNext, newMaxHp = myChar.maxHp;
    let leveledUp = false;
    while (newXp >= newXpToNext) {
      newXp -= newXpToNext; newLevel += 1;
      newXpToNext = xpForLevel(newLevel);
      newMaxHp += 10; leveledUp = true;
    }
    const gainedPts = newLevel - myChar.level;
    saveChar({
      xp: newXp, level: newLevel, xpToNext: newXpToNext,
      gold: Math.round(myChar.gold + gold), maxHp: newMaxHp,
      hp: leveledUp ? maxHpWith(newMaxHp) : myChar.hp,
      skillPoints: (myChar.skillPoints || 0) + gainedPts,
      mp: leveledUp ? manaCfg().base + manaCfg().per * (newLevel - 1) : myChar.mp,
    });
    if (extraMsg) toast(extraMsg);
    if (leveledUp) { zoomPunch(0.04, 420); toast(RT("m.levelUp", { newLevel, gainedPts })); sfx.levelUp(); flushSave(); }
  }

  // ================= Phaser / โลกเกม (มุมมอง Isometric, open world) =================
  // โลกเปิด 72x52 (ใหญ่กว่าเดิม 4 เท่า): ดินแดนเริ่มต้นเดิมอยู่มุมซ้ายบน (0-36 x 0-26) แล้วขยายออกไปทางตะวันออก/ใต้/ตะวันออกเฉียงใต้
  const GRID_W = 160, GRID_H = 120, OLD_W = 72, OLD_H = 52; // ขยายออกตะวันออก/ใต้เท่านั้น พิกัดเดิมจึงคงที่: 72x52 → 120x90 → 160x120
  const MID_W = 120, MID_H = 90; // กรอบสุ่มของหีบ ค่าย และมอนชุดเดิม ห้ามเปลี่ยน (เปลี่ยนแล้วหีบกับค่ายย้ายที่)
  const TILE_W = 64, TILE_H = 32;
  const ISO_OX = 40 + (GRID_H - 1) * (TILE_W / 2);
  const ISO_OY = 60;
  const TEX_W = ISO_OX + (GRID_W - 1) * (TILE_W / 2) + 40;
  const TEX_H = ISO_OY + (GRID_W + GRID_H - 2) * (TILE_H / 2) + 40;
  const HOME = { x: 3.6, y: 23.6 }; // จุดเริ่มของตัวละครใหม่ จุดเกิดใหม่ (เมื่อไม่มีศิลาล่าสุด) และปลายทาง "หมู่บ้าน" (ข้าง Khem)
  const WORLD_CENTER = { x: 18, y: 13 }; // จุดศูนย์กลางดินแดนเริ่มต้น: ยิ่งไกลจากจุดนี้ มอนสเตอร์ยิ่งแรง
  const TIER_COLORS = [0x22c55e, 0xeab308, 0xf97316, 0xdc2626, 0xa855f7, 0x7f1d1d];

  function toIso(gx, gy) {
    return { x: ISO_OX + (gx - gy) * (TILE_W / 2), y: ISO_OY + (gx + gy) * (TILE_H / 2) };
  }
  function isoDepth(gx, gy) { return (gx + gy) * 10; }

  // โซน Golden Sands มุมขวาล่างของแมพ (ขอบไม่เรียบเล็กน้อยด้วยคลื่น sin)
  const DESERT = { x: 29, y: 19, r: 6.5 };
  // หมู่บ้าน: เขตปลอดภัยในรั้ว (ทิศตะวันตกเป็นภูเขาขอบแมพ) · y ตั้งแต่ 28 ลงไป = ย่านอาชีพ (แปลงปลูก บ่อปลา โรงช่าง เตาเผา ลานตาก)
  const VILLAGE = { x0: 0, x1: 14, y0: 13, y1: 35 };
  const GATES = [{ x: 4, y: 13, ax: "x" }, { x: 14, y: 17, ax: "y" }, { x: 14, y: 31, ax: "y" }]; // กว้าง 2 ช่อง ทอดตามแกน ax
  const inVillage = (x, y, pad) => x < VILLAGE.x1 + (pad || 0) && y > VILLAGE.y0 - (pad || 0) && y < VILLAGE.y1 + (pad || 0);
  const PLOTS = [[8.2, 33.2], [11.8, 33.2]]; // แปลงว่าง (ครึ่งกว้าง 1.3 × 0.9) เดินเหยียบได้
  const FENCE_W = 0.24;
  function fenceAt(x, y) { // แนวรั้วที่เดินผ่านไม่ได้ เว้นช่องประตู
    if (!inVillage(x, y, FENCE_W) || inVillage(x, y, -FENCE_W)) return false;
    return !GATES.some((g) => Math.abs(g.ax === "x" ? x - g.x : y - g.y) < 0.8 && Math.abs(g.ax === "x" ? y - g.y : x - g.x) <= FENCE_W);
  }
  const KEEP_OUT = 0.7; // มอนเข้าใกล้รั้วได้แค่นี้
  function pushOut(m) { // ผลักมอนที่ล้ำเขต (ถูกตีกระเด็น ถูกดูด ฯลฯ) ออกไปนอกรั้วด้านที่ใกล้สุด
    if ((m.area && m.area !== "world") || !inVillage(m.x, m.y, KEEP_OUT)) return;
    const n = m.y - VILLAGE.y0, e = VILLAGE.x1 - m.x, b = VILLAGE.y1 - m.y, k = Math.min(n, e, b);
    if (k === e) m.x = VILLAGE.x1 + KEEP_OUT; else m.y = k === n ? VILLAGE.y0 - KEEP_OUT : VILLAGE.y1 + KEEP_OUT;
  }
  const POND = { x0: 9, y0: 9, w: 4, h: 3 };
  function pondTileKey(gx, gy) {
    if (gx < POND.x0 || gx >= POND.x0 + POND.w || gy < POND.y0 || gy >= POND.y0 + POND.h) return null;
    if (gy === POND.y0) return "water_n";
    if (gy === POND.y0 + POND.h - 1) return "water_s";
    if (gx === POND.x0) return "water_w";
    if (gx === POND.x0 + POND.w - 1) return "water_e";
    return "water_mid";
  }
  function isDesert(gx, gy) {
    return pocketAt(gx, gy) === "dune" || Math.hypot(gx - DESERT.x, gy - DESERT.y) + Math.sin(gx * 1.7 + gy * 2.3) * 0.6 + (vnoise(gx * 0.33, gy * 0.33, 31) - 0.5) * 3.6 < DESERT.r;
  }
  // ================= ไบโอม (ภูมิภาค) ของโลกเปิด =================
  // start/desert/snow = ดินแดนเริ่มต้น (มุมซ้ายบน) | badlands = Red Cliffs (ตะวันออก) | swamp = Naga Marsh (ใต้) | volcano = Fire Mount (ตะวันออกเฉียงใต้)
  const FAR_BIOMES = { frost: 1, wastes: 1, abyss: 1 };
  // ถิ่นในส่วนต่อขยาย: พื้น ต้นไม้ อากาศ และเสียงใช้ของไบโอมใน bio ส่วนชื่อ มอน และความแรงเป็นของตัวเอง
  const POCKETS = { deep: { x: 141, y: 19, r: 17, k: 1, bio: "start", icon: "🌲" }, dune: { x: 143, y: 66, r: 15, k: 1, bio: "desert", icon: "🏜️" }, fen: { x: 52, y: 106, r: 14, k: 1.7, bio: "swamp", icon: "🐊" } };
  function pocketAt(gx, gy) {
    if (gx < MID_W + 2 && gy < MID_H + 2) return null; // พื้นที่เดิมห้ามเปลี่ยน
    const w = Math.sin(gx * 0.7 + gy * 0.3) * 1.3 + Math.cos(gy * 0.8 - gx * 0.2) * 1.2;
    for (const id in POCKETS) { const p = POCKETS[id]; if (Math.hypot((gx - p.x) / p.k, gy - p.y) + w < p.r) return id; }
    return null;
  }
  const isFar = (gx, gy) => !!FAR_BIOMES[biomeAt(gx, gy)] || !!pocketAt(gx, gy);
  function biomeAt(gx, gy) {
    if (inVillage(gx, gy, 0.5)) return "start";
    const pk = pocketAt(gx, gy); if (pk) return POCKETS[pk].bio;
    const ex = OLD_W + Math.sin(gy * 0.4) * 1.6 + (vnoise(gy * 0.13, gx * 0.05, 21) - 0.5) * 5, ey = OLD_H + Math.sin(gx * 0.35) * 1.6 + (vnoise(gx * 0.13, gy * 0.05, 22) - 0.5) * 5;
    if (gx >= ex || gy >= ey) {
      if (gx >= ex && gy < 44 + (vnoise(gx * 0.1, gy * 0.1, 23) - 0.5) * 12) return "frost";
      if (gx >= ex || gx >= 64 + (vnoise(gy * 0.1, gx * 0.1, 24) - 0.5) * 12) return "abyss";
      return "wastes";
    }
    if (isDesert(gx, gy)) return "desert";
    if (isSnow(gx, gy)) return "snow";
    const bx = 36 + Math.sin(gy * 0.55) * 2.2, by = 26 + Math.sin(gx * 0.45) * 2.2; // ขอบเขตคดเคี้ยวให้เป็นธรรมชาติ
    if (gx < bx && gy < by) return "start";
    if (gx >= bx && gy < by) return "badlands";
    if (gx < bx && gy >= by) return "swamp";
    return "volcano";
  }
  // ศิลาเดินทาง (ปลดล็อกด้วยการไปถึง) และตำแหน่งบอสประจำภูมิภาคใหม่ — ใช้กันไม่ให้มีหลุมโคลน/ลาวาทับ
  const WAYPOINTS = [
    { id: "wp_swamp", name: C.waypoint.wp_swamp, x: 17, y: 30 },
    { id: "wp_badlands", name: C.waypoint.wp_badlands, x: 40, y: 11 },
    { id: "wp_volcano", name: C.waypoint.wp_volcano, x: 42, y: 32 },
    { id: "wp_frost", name: C.waypoint.wp_frost, x: 94, y: 20 },
    { id: "wp_wastes", name: C.waypoint.wp_wastes, x: 30, y: 72 },
    { id: "wp_abyss", name: C.waypoint.wp_abyss, x: 92, y: 68 },
    { id: "wp_deep", name: C.biome.deep, x: 132, y: 30 },
    { id: "wp_dune", name: C.biome.dune, x: 134, y: 62 },
    { id: "wp_fen", name: C.biome.fen, x: 52, y: 98 },
  ];
  const NEW_BOSS_SPOTS = [[18, 40], [54, 12], [54, 40], [104, 30], [28, 80], [100, 74]];
  // หลุมโคลน (หนองบึง) / ลาวา (ภูเขาไฟ): สิ่งกีดขวางที่เดินผ่านไม่ได้ กระจายตามฟังก์ชันคงที่
  function poolAt(gx, gy) {
    const b = biomeAt(gx, gy);
    if (b !== "swamp" && b !== "volcano") return null;
    if (gx < 2 || gy < 2 || gx > GRID_W - 3 || gy > GRID_H - 3 || elevAt(gx, gy) > 0.1) return null;
    for (const w of WAYPOINTS) if (Math.hypot(gx - w.x, gy - w.y) < 4.5) return null;
    for (const [bx, by] of NEW_BOSS_SPOTS) if (Math.hypot(gx - bx, gy - by) < 5) return null;
    const v = Math.sin(gx * 0.5 + 1.3) * Math.cos(gy * 0.43 + 0.7) + 0.5 * Math.sin(gx * 0.21 + gy * 0.27);
    return v > 0.95 ? (b === "swamp" ? "bog" : "lava") : null;
  }
  // Snow Peaks มุมล่างกลางแมพ
  const SNOW = { x: 19, y: 21.5, r: 5 };
  function isSnow(gx, gy) {
    return !inVillage(gx, gy, 0.5) && Math.hypot(gx - SNOW.x, gy - SNOW.y) + Math.cos(gx * 2.1 + gy * 1.4) * 0.6 + (vnoise(gx * 0.33, gy * 0.33, 32) - 0.5) * 3.2 < SNOW.r;
  }
  // <<GROUND>>
  // ================= พื้นผิวภูมิประเทศ: สีผสมต่อเนื่องตามสัญญาณรบกวน, รอยต่อไบโอมไล่สี, ทางเดินดิน =================
  function h2(x, y, s) { const q = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return q - Math.floor(q); }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s) { return vnoise(x * 0.11, y * 0.11, s) * 0.5 + vnoise(x * 0.33, y * 0.33, s + 3) * 0.3 + vnoise(x * 0.9, y * 0.9, s + 7) * 0.2; }
  // [กลาง, สว่าง, เข้ม] ต่อไบโอม
  const GPAL = { start: [0x2b6a35, 0x4d8b3b, 0x1f5229], desert: [0xd2bd85, 0xe3d19c, 0xb8a36b], snow: [0xe3eef8, 0xf8fcff, 0xc3d6e8], badlands: [0xb35d2d, 0xcb7c45, 0x86401d],
    swamp: [0x2c4a3a, 0x40613f, 0x1b3227], volcano: [0x2c2b31, 0x403d46, 0x19181c], frost: [0xc1d3e4, 0xe1ecf6, 0x9db5cd], wastes: [0x4a4258, 0x60586d, 0x322c3e], abyss: [0x1d1032, 0x331b57, 0x110820] };
  function mixc(c1, c2, t) {
    const r = ((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t, g = ((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t, b = (c1 & 255) * (1 - t) + (c2 & 255) * t;
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  }
  function shadec(c, k) { const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); }
  const GACC = { start: 0x6e5b33, desert: 0xc9ad6c, snow: 0xb2d2ee, badlands: 0x6e3318, swamp: 0x2b5c6b, volcano: 0x5e2c1b, frost: 0x7db3df, wastes: 0x2a2433, abyss: 0x7a35c8 };
  function rawGround(gx, gy) {
    const b = biomeAt(gx, gy), p = GPAL[b] || GPAL.start, n = fbm(gx, gy, 1);
    let c = n < 0.45 ? mixc(p[2], p[0], n / 0.45) : mixc(p[0], p[1], Math.min(1, (n - 0.45) / 0.3));
    if (b === "badlands") c = shadec(c, 0.93 + (Math.sin((gx * 0.5 + gy * 0.9) * 1.3 + n * 4) * 0.5 + 0.5) * 0.14); // ชั้นหินทับถม
    else if (b === "desert") c = shadec(c, 0.96 + (Math.sin((gx + gy * 0.6) * 1.1 + n * 5) * 0.5 + 0.5) * 0.08); // สันทราย
    const m = fbm(gx + 40, gy - 17, 2), t = Math.max(0, Math.min(1, (m - 0.6) / 0.14));
    if (t > 0) c = mixc(c, GACC[b] || GACC.start, t * 0.8);
    const e = elevAt(gx, gy);
    if (e > 0.08) { // ภูเขา: ดินเชิงเขา → หินกรวด → หินแกร่ง → ยอดหิมะ (ภูเขาไฟ/ห้วงเหว/ซากปรักเป็นหินดำ)
      const dark = b === "volcano" || b === "abyss" || b === "wastes", rock = mixc(dark ? 0x4a4249 : 0x7a7064, dark ? 0x2b2630 : 0x4d4741, Math.min(1, (e - 0.08) / 0.5) * (0.7 + 0.3 * n));
      c = mixc(c, rock, Math.min(1, (e - 0.08) / 0.22) * 0.94);
      if (e > 0.78 && !dark) c = mixc(c, 0xe6edf4, sstep(0.78, 0.95, e) * (0.3 + 0.35 * n));
      else if (e > 0.6 && b === "abyss") c = mixc(c, 0x5b2a9a, sstep(0.6, 0.8, e) * 0.5);
    }
    return c;
  }
  const _gcache = new Int32Array(GRID_W * GRID_H).fill(-1);
  function groundColor(gx, gy) {
    const ix = gy * GRID_W + gx; if (gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H && _gcache[ix] >= 0) return _gcache[ix];
    const b0 = biomeAt(gx, gy); let c;
    if ([[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]].every(([dx, dy]) => biomeAt(gx + dx, gy + dy) === b0)) c = rawGround(gx, gy);
    else { let r = 0, g = 0, bl = 0, W = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const w = 1 / (1 + dx * dx + dy * dy), q = rawGround(gx + dx, gy + dy); r += ((q >> 16) & 255) * w; g += ((q >> 8) & 255) * w; bl += (q & 255) * w; W += w; } c = (Math.round(r / W) << 16) | (Math.round(g / W) << 8) | Math.round(bl / W); }
    c = shadec(c, 1 + (h2(gx, gy, 5) - 0.5) * 0.07);
    if (gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H) _gcache[ix] = c; return c;
  }
  // ทางเดินดินเชื่อมจุดสำคัญ (ตกแต่งเฉย ๆ เดินผ่านได้ปกติ ต้นไม้/กระบองเพชรจะไม่ขึ้นทับ)
  const TRAILS = [
    [[3, 22], [4.4, 20], [4.4, 15], [4, 12], [3, 4]], [[3, 22], [10, 23], [10, 31], [14, 31], [17, 30], [18, 40], [24, 55], [30, 72]], [[4.4, 17], [14, 17], [17, 15], [24, 12], [24.5, 9.5]], [[10, 31], [4, 30.8]],
    [[24.5, 9.5], [32, 10], [40, 11], [54, 12], [70, 16], [94, 20]], [[24, 12], [30, 22], [42, 32], [54, 40], [70, 56], [92, 68]],
    [[94, 20], [114, 25], [132, 30], [141, 20]], [[92, 68], [112, 64], [134, 62], [143, 68]], [[30, 72], [37, 88], [46, 96], [52, 98], [54, 107]], [[132, 30], [130, 46], [134, 62]],
  ];
  function trailDist(gx, gy) {
    const wx = gx + Math.sin(gy * 0.6 + gx * 0.2) * 0.4, wy = gy + Math.cos(gx * 0.55) * 0.4;
    let best = 99;
    for (const pl of TRAILS) for (let i = 0; i + 1 < pl.length; i++) {
      const [ax, ay] = pl[i], [bx, by] = pl[i + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((wx - ax) * vx + (wy - ay) * vy) / L2)), d = Math.hypot(wx - (ax + vx * t), wy - (ay + vy * t));
      if (d < best) best = d;
    }
    return best;
  }
  function trailStr(gx, gy) {
    if (gx >= POND.x0 - 1 && gx <= POND.x0 + POND.w && gy >= POND.y0 - 1 && gy <= POND.y0 + POND.h) return 0;
    const best = trailDist(gx, gy);
    if (best > 1.05) return 0;
    return (best < 0.5 ? 1 : 1 - (best - 0.5) / 0.55) * (0.78 + 0.22 * h2(gx, gy, 9));
  }
  // ================= เทือกเขา: แนวสันเขา + ความสูง (ช่องเขาเปิดตรงทางเดิน/จุดสำคัญ) =================
  const RANGES = [
    [[38, 0], [37, 9], [38, 17], [35, 26]],
    [[0, 46], [14, 48], [26, 50], [40, 52], [52, 54], [62, 50]],
    [[72, 46], [80, 40], [90, 42], [104, 46], [119, 44]],
    [[44, 60], [50, 70], [46, 82], [52, 90]],
    [[132, 46], [142, 44], [152, 46], [160, 43]], [[84, 102], [92, 108], [96, 120]], [[124, 88], [136, 92], [150, 90], [160, 94]],
  ];
  const MTN_KEEP = [[32, 3], [24.5, 9], [3, 22], [1.5, 9.3], [18, 40], [54, 12], [54, 40], [104, 30], [28, 80], [100, 74]];
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function elevRaw(gx, gy, noMask) {
    const wx = gx + (vnoise(gx * 0.2, gy * 0.2, 41) - 0.5) * 5, wy = gy + (vnoise(gx * 0.2 + 9, gy * 0.2, 42) - 0.5) * 5;
    let best = 99;
    for (const pl of RANGES) for (let i = 0; i + 1 < pl.length; i++) {
      const [ax, ay] = pl[i], [bx, by] = pl[i + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((wx - ax) * vx + (wy - ay) * vy) / L2)), d = Math.hypot(wx - (ax + vx * t), wy - (ay + vy * t));
      if (d < best) best = d;
    }
    const W = 4.6 + (vnoise(gx * 0.15, gy * 0.15, 43) - 0.5) * 3; if (best >= W) return 0;
    let h = 1 - best / W; h = h * h * (3 - 2 * h);
    let e = h * (0.6 + 0.75 * (1 - Math.abs(2 * fbm(gx, gy, 44) - 1)));
    if (!noMask) e *= sstep(1.8, 4.6, trailDist(gx, gy));
    for (const [kx, ky] of MTN_KEEP) e *= sstep(3, 8, Math.hypot(gx - kx, gy - ky));
    return Math.min(1, e);
  }
  let _el = null;
  function elevGrid() { if (!_el) { _el = new Float32Array(GRID_W * GRID_H); for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) _el[y * GRID_W + x] = elevRaw(x, y); } return _el; }
  function elevAt(gx, gy) {
    const E = elevGrid(), x = Math.max(0, Math.min(GRID_W - 1.001, gx)), y = Math.max(0, Math.min(GRID_H - 1.001, gy)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * GRID_W + x0;
    return E[i] * (1 - fx) * (1 - fy) + E[i + 1] * fx * (1 - fy) + E[i + GRID_W] * (1 - fx) * fy + E[i + GRID_W + 1] * fx * fy;
  }

  // ---- ช่องเขา: จุดที่ทางเดินตัดผ่านสันเขา (ถ้าไม่มีทางเดินตรงนั้นจะเป็นภูเขาทึบ) ----
  let _ps = null;
  function mountainPasses() {
    if (_ps) return _ps; _ps = [];
    for (const pl of TRAILS) {
      let run = [];
      const flush = () => {
        if (run.length >= 3) {
          const a = run[0], b = run[run.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L >= 1.2) {
            const cx = run.reduce((u, q) => u + q[0], 0) / run.length, cy = run.reduce((u, q) => u + q[1], 0) / run.length, tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = -ty, ny = tx, fl = [];
            for (const sg of [-1, 1]) { let d = 1.2; while (d < 9 && elevAt(cx + nx * sg * d, cy + ny * sg * d) < 0.3) d += 0.4; fl.push(Math.min(d, 5.5)); }
            if (!_ps.some((q) => Math.hypot(q.cx - cx, q.cy - cy) < 5)) _ps.push({ cx, cy, tx, ty, nx, ny, a, b, len: L, fl });
          }
        }
        run = [];
      };
      for (let i = 0; i + 1 < pl.length; i++) {
        const [ax, ay] = pl[i], [bx, by] = pl[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.4);
        for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; if (elevRaw(x, y, true) > 0.3) run.push([x, y]); else flush(); }
      }
      flush();
    }
    return _ps;
  }
  // ---- ต้นไม้: ขึ้นเป็นดงตามสนามนอยส์ (ดงหนาแน่น + ทุ่งโล่ง) แล้วย้อมสีตามพื้น ----
  const MTN_SC = 1.45; // ภูเขาสูงเด่นกว่าต้นไม้และคนชัดเจน
  const TREE_KEYS = ["tree_small", "tree_medium", "tree_large", "tree_round", "tree_dead"], TREE_WTS = [0.28, 0.28, 0.16, 0.22, 0.06];
  function groundTint(gx, gy, bio) { // สีย้อมจากพื้น (ทำให้สว่างสุดช่อง = ไม่ทำให้ต้นไม้มืดลง แค่เอียงโทน)
    let c = mixc(0xffffff, groundColor(Math.round(gx), Math.round(gy)), 0.5);
    if (bio === "frost") return shadec(0xa9cbe8, 0.9 + h2(gx, gy, 21) * 0.1); else if (bio === "swamp") c = mixc(c, 0xa9b98a, 0.4); else if (bio === "wastes") c = mixc(c, 0xb2a6c8, 0.45);
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, m = Math.max(r, g, b) || 1, v = 0.9 + h2(gx, gy, 21) * 0.1, f = (255 / m) * v;
    return (Math.round(r * f) << 16) | (Math.round(g * f) << 8) | Math.round(b * f);
  }
  // ล้างเงาเทาซีดที่ฝังมากับภาพต้นไม้ (ใช้เงาของเราที่ย้อมตามพื้นแทน)
  function cleanTreeCanvas(img) {
    const w = img.width, h = img.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0); const id = cx.getImageData(0, 0, w, h), d = id.data;
    for (let y = Math.floor(h * 0.6); y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, r = d[o], g = d[o + 1], b = d[o + 2];
      if (d[o + 3] < 215 && Math.max(r, g, b) - Math.min(r, g, b) < 7 && r > 45 && r < 125) d[o + 3] = 0;
    }
    cx.putImageData(id, 0, 0); return cv;
  }
  // แพตช์หญ้าขอบนุ่ม: จางหายที่ขอบข้าวหลามตัด ไม่เห็นเป็นกล่อง
  function softPatchCanvas(img, tint) {
    const w = img.width, h = img.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0); const id = cx.getImageData(0, 0, w, h), d = id.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, q = Math.abs(x / w - 0.5) * 2 + Math.abs(y / h - 0.5) * 2; // 0 กลาง → 1 ขอบข้าวหลามตัด
      d[o + 3] *= 1 - sstep(0.45, 0.95, q);
    }
    cx.putImageData(id, 0, 0); return cv;
  }
  let _tp = null;
  function treePlan() {
    if (_tp) return _tp; _tp = [];
    const LM = [[3, 22], [3, 3], [32, 3]];
    for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
      const seed = Math.sin(gx * 91.345 + gy * 47.853) * 12543.789, rnd = seed - Math.floor(seed);
      const dens = (0.008 + 0.15 * sstep(0.5, 0.72, fbm(gx + 7, gy - 3, 5))) * (pocketAt(gx, gy) === "deep" ? 1.6 : 1);
      if (rnd >= dens) continue;
      if (inVillage(gx + 0.5, gy + 0.5, 0.6) || onNest(gx + 0.5, gy + 0.5)) continue; // ในหมู่บ้านวางเองด้านล่าง
      const bio = biomeAt(gx, gy);
      if (LM.some((q) => Math.hypot(gx - q[0], gy - q[1]) < 2.8) || bio === "desert" || bio === "snow" || bio === "badlands" || bio === "volcano" || bio === "abyss" || (gx >= POND.x0 - 1 && gx <= POND.x0 + POND.w && gy >= POND.y0 - 1 && gy <= POND.y0 + POND.h) || poolAt(gx, gy) || trailStr(gx, gy) > 0.2 || elevAt(gx, gy) > 0.14) continue;
      const pick = (rnd / dens) % 1; let acc = 0, key = TREE_KEYS[0];
      for (let i = 0; i < TREE_KEYS.length; i++) { acc += TREE_WTS[i]; if (pick < acc) { key = TREE_KEYS[i]; break; } }
      if (bio === "swamp" || bio === "wastes") key = "tree_dead";
      _tp.push({ gx, gy, key, bio, tint: groundTint(gx + 0.5, gy + 0.5, bio) });
    }
    for (const [gx, gy, key] of [[8, 13, "tree_small"], [5, 19, "tree_small"], [5, 33, "tree_round"]]) _tp.push({ gx, gy, key, bio: "start", tint: groundTint(gx + 0.5, gy + 0.5, "start") });
    return _tp;
  }
  const TRAIL_COL = { start: 0x8d7248, desert: 0xb39a62, snow: 0xb7c2cd, badlands: 0x8a4f2a, swamp: 0x4c4a33, volcano: 0x4a4348, frost: 0xa6b6c7, wastes: 0x6a6074, abyss: 0x40305e };
  function drawTrailTile(g, gx, gy, x, y) {
    if (poolAt(gx, gy)) return;
    const s = trailStr(gx, gy); if (s < 0.08) return;
    const k = 1.06, col = TRAIL_COL[biomeAt(gx, gy)] || 0x8d7248;
    g.fillStyle(shadec(col, 0.92 + h2(gx, gy, 12) * 0.16), s * 0.9);
    g.beginPath(); g.moveTo(x, y - (TILE_H / 2) * k); g.lineTo(x + (TILE_W / 2) * k, y); g.lineTo(x, y + (TILE_H / 2) * k); g.lineTo(x - (TILE_W / 2) * k, y); g.closePath(); g.fillPath();
    if (s > 0.5 && h2(gx, gy, 13) < 0.45) { g.fillStyle(shadec(col, 0.65), 0.55); g.fillEllipse(x + (h2(gx, gy, 14) - 0.5) * 22, y + (h2(gx, gy, 15) - 0.5) * 8, 4, 2); }
  }
  function drawGroundTile(g, gx, gy, x, y) {
    const bio = biomeAt(gx, gy), pool = poolAt(gx, gy);
    const diamond = (k) => { g.beginPath(); g.moveTo(x, y - (TILE_H / 2) * k); g.lineTo(x + (TILE_W / 2) * k, y); g.lineTo(x, y + (TILE_H / 2) * k); g.lineTo(x - (TILE_W / 2) * k, y); g.closePath(); };
    const base = groundColor(gx, gy);
    if (pool) { g.fillStyle(base, 1); diamond(1.06); g.fillPath(); } // พื้นปกติวาดแบบพิกเซลต่อเนื่องในชั้นแยก (bakeGroundChunk)
    if (pool === "lava") { // แอ่งลาวาโค้งมน: เรืองรอบนอก + เนื้อลาวา + แกนร้อน
      g.fillStyle(0xff7a18, 0.07); g.fillEllipse(x, y, TILE_W * 1.8, TILE_H * 1.8); g.fillStyle(0xea580c, 1); g.fillEllipse(x, y, TILE_W * 1.12, TILE_H * 1.12); return;
    }
    if (pool === "bog") { // แอ่งน้ำหนองโค้งมน: ขอบโคลน + น้ำ + ประกายผิวน้ำ
      g.fillStyle(0x23352a, 0.18); g.fillEllipse(x, y, TILE_W * 1.45, TILE_H * 1.45); g.fillStyle(0x1f5565, 1); g.fillEllipse(x, y, TILE_W * 1.12, TILE_H * 1.12); return;
    }
    if (envOn && GROUND_SETS[bio] && elevAt(gx, gy) <= 0.14) return; // หญ้า หิน ดอกไม้ของทุ่งป่าเป็นภาพจาก Blender (placeDecor)
    x += (h2(gx, gy, 81) - 0.5) * TILE_W * 0.5; y += (h2(gx, gy, 82) - 0.5) * TILE_H * 0.5; // สุ่มขยับของประดับ ไม่ให้เรียงเป็นตาราง
      const seed = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const rnd = seed - Math.floor(seed);
      const elv = elevAt(gx, gy);
      if (elv > 0.14) { // เนินหินกรวด: ก้อนหินเรียงเงา (ภูเขาจริงวางเป็นสไปรต์ซ้อนทับ)
        if (rnd < 0.55) {
          const dk = bio === "volcano" || bio === "abyss" || bio === "wastes", n = 1 + Math.floor(rnd * 4);
          for (let i = 0; i < n; i++) {
            const bx = x + (h2(gx, gy, 90 + i) - 0.5) * 34, by = y + (h2(gx, gy, 95 + i) - 0.5) * 14, sz = 5 + h2(gx, gy, 99 + i) * 8;
            g.fillStyle(0x000000, 0.25); g.fillEllipse(bx + 2, by + 2, sz * 1.3, sz * 0.55);
            g.fillStyle(dk ? 0x3a343e : 0x5d564e, 1); g.fillEllipse(bx, by, sz * 1.2, sz * 0.7);
            g.fillStyle(dk ? 0x5a5160 : 0x8d8579, 0.9); g.fillEllipse(bx - sz * 0.15, by - sz * 0.12, sz * 0.7, sz * 0.38);
          }
        }
        return;
      }
      if (bio === "desert") {
        if (rnd < 0.2) { g.fillStyle(0xb8a46d, 0.8); g.fillEllipse(x + (rnd - 0.1) * 60, y, 5, 3); }
      } else if (bio === "snow") {
        if (rnd < 0.18) {
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(x - 3, y - 1, 1.4); g.fillCircle(x + 3, y, 1.4); g.fillCircle(x, y + 3, 1.4);
        } else if (rnd < 0.24) {
          g.lineStyle(1, 0x8fb3d9, 0.6);
          g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.strokePath();
          g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.strokePath();
        }
      } else if (bio === "badlands") {
        if (rnd < 0.14) { g.lineStyle(1.3, 0x7a3a18, 0.7); g.beginPath(); g.moveTo(x - 9, y - 1); g.lineTo(x + 7, y + 3); g.strokePath(); }
        else if (rnd < 0.22) { g.fillStyle(0x8c4a22, 0.9); g.fillEllipse(x + (rnd - 0.18) * 40, y, 8, 4); }
        else if (rnd < 0.27) { g.fillStyle(0xd9a66a, 0.45); g.fillEllipse(x, y, 16, 7); }
      } else if (bio === "swamp") {
        if (rnd < 0.14) { g.fillStyle(0x1f3f4a, 0.9); g.fillEllipse(x, y, 14, 7); g.fillStyle(0x4f8a9a, 0.7); g.fillEllipse(x - 2, y - 1, 5, 2); }
        else if (rnd < 0.24) { g.lineStyle(1.2, 0x4d7c4a, 0.85); g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x - 5, y - 5); g.strokePath(); g.beginPath(); g.moveTo(x + 3, y + 4); g.lineTo(x + 4, y - 5); g.strokePath(); }
        else if (rnd < 0.31) { g.fillStyle(0x5b8c3a, 0.55); g.fillCircle(x + (rnd - 0.27) * 50, y, 3.5); }
      } else if (bio === "volcano") {
        if (rnd < 0.14) { g.lineStyle(1.1, 0xf97316, 0.5); g.beginPath(); g.moveTo(x - 6, y - 1); g.lineTo(x - 1, y + 2); g.lineTo(x + 3, y - 1); g.lineTo(x + 7, y + 1); g.strokePath(); g.lineStyle(3, 0xf97316, 0.1); g.strokePath(); }
        else if (rnd < 0.24) { g.fillStyle(0xfb923c, 0.9); g.fillCircle(x + (rnd - 0.19) * 60, y, 1.2); }
        else if (rnd < 0.3) { g.fillStyle(0x3b3b42, 0.8); g.fillEllipse(x, y, 13, 6); }
      } else if (bio === "frost") {
        if (rnd < 0.16) { g.fillStyle(0xffffff, 0.9); g.fillCircle(x - 3, y - 1, 1.3); g.fillCircle(x + 3, y + 1, 1.3); }
        else if (rnd < 0.26) { g.lineStyle(1, 0x7fb2dd, 0.32); g.beginPath(); g.moveTo(x - 7, y + 1); g.lineTo(x - 1, y - 2); g.lineTo(x + 6, y + 2); g.strokePath(); }
      } else if (bio === "wastes") {
        if (rnd < 0.15) { g.fillStyle(0x6b6478, 1); g.fillEllipse(x, y, 11, 6); g.fillStyle(0x8c8599, 1); g.fillEllipse(x - 2, y - 1, 5, 2.5); }
        else if (rnd < 0.25) { g.lineStyle(1.2, 0x2a2434, 0.5); g.beginPath(); g.moveTo(x - 8, y - 2); g.lineTo(x, y + 1); g.lineTo(x + 7, y - 1); g.strokePath(); }
      } else if (bio === "abyss") {
        if (rnd < 0.13) { g.fillStyle(0xc084fc, 0.85); g.fillCircle(x + (rnd - 0.065) * 70, y, 1.3); }
        else if (rnd < 0.2) { const mx = x + (rnd - 0.16) * 120; g.fillStyle(0x9d4edd, 0.16); g.fillCircle(mx, y, 7); g.fillStyle(0xd8b4fe, 0.75); g.fillCircle(mx, y, 1.5); }
      } else if (rnd < 0.16) {
        g.lineStyle(1.2, shadec(mixc(base, 0x6fcf6a, 0.25), 1.3), 0.75);
        g.beginPath(); g.moveTo(x - 6, y + 4); g.lineTo(x - 7, y - 4); g.strokePath();
        g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x - 1, y - 5); g.strokePath();
        g.beginPath(); g.moveTo(x + 6, y + 4); g.lineTo(x + 5, y - 4); g.strokePath();
      } else if (rnd < 0.24) {
        const rc = mixc(0x7d786c, base, 0.22); g.fillStyle(rc, 1); g.lineStyle(1, shadec(rc, 0.55), 1);
        g.fillEllipse(x, y, 12, 7); g.strokeEllipse(x, y, 12, 7);
        g.fillStyle(shadec(rc, 1.28), 1); g.fillEllipse(x - 2, y - 2, 5, 3);
      } else if (rnd < 0.30) {
        const petal = [0xf472b6, 0xfacc15, 0xf87171, 0xa78bfa][Math.floor(rnd * 400) % 4];
        g.fillStyle(petal, 0.78);
        g.fillCircle(x - 3, y, 2); g.fillCircle(x + 3, y, 2);
        g.fillCircle(x, y - 3, 2); g.fillCircle(x, y + 3, 2);
        g.fillStyle(0xfde047, 1); g.fillCircle(x, y, 1.6);
      }
  }
  // ---- ทุ่งป่ากว้างที่เรนเดอร์จาก Blender: พื้นหญ้า/ดิน (rpg-ground.js) + หญ้า หิน ดอกไม้ พุ่มไม้ ----
  let envOn = false, envGround = null;
  // พื้นของแต่ละไบโอม: ลายพื้น + ลายทางเดิน (ทางเดินใช้ดินผืนเดียวกันทุกถิ่น) · หญ้าปูรองใต้หิมะกับทรายที่ขอบ รอยต่อจึงไม่มีช่องโหว่
  const GROUND_SETS = { start: RpgSprites.ENV.start, snow: { grass: RpgSprites.ENV.snow.base, dirt: RpgSprites.ENV.start.dirt }, desert: { grass: RpgSprites.ENV.desert.base, dirt: RpgSprites.ENV.start.dirt },
    swamp: { grass: RpgSprites.ENV.swamp.base, dirt: RpgSprites.ENV.start.dirt }, badlands: { grass: RpgSprites.ENV.badlands.base, dirt: RpgSprites.ENV.start.dirt }, volcano: { grass: RpgSprites.ENV.volcano.base, dirt: RpgSprites.ENV.start.dirt },
    bog: { grass: RpgSprites.ENV.swamp.water, dirt: RpgSprites.ENV.start.dirt }, lava: { grass: RpgSprites.ENV.volcano.lava, dirt: RpgSprites.ENV.start.dirt } }; // bog/lava = แอ่งของหนองกับภูเขาไฟ (poolAt) ปูทับสุดท้าย
  const _bw = {};
  function biomeWeight(key, list) { // น้ำหนักของไบโอมใน list ต่อช่อง เบลอขอบให้ไล่เข้าหาไบโอมข้างเคียง
    if (_bw[key]) return _bw[key]; const raw = new Float32Array(GRID_W * GRID_H), bw = _bw[key] = new Float32Array(GRID_W * GRID_H);
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) raw[y * GRID_W + x] = (key === "bog" || key === "lava" ? poolAt(x, y) === key : list.includes(biomeAt(x, y))) ? 1 : 0;
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GRID_W || Y >= GRID_H) continue; s += raw[Y * GRID_W + X]; n++; }
      bw[y * GRID_W + x] = s / n;
    }
    return bw;
  }
  function groundSample(wx, wy, o) {
    const D = groundPixelData(), X = (wx - ISO_OX) / (TILE_W / 2), Y = (wy - ISO_OY) / (TILE_H / 2), gx = (X + Y) / 2, gy = (Y - X) / 2;
    o.w.start = o.w.snow = o.w.desert = o.w.swamp = o.w.bog = o.w.badlands = o.w.volcano = o.w.lava = 0; o.dirt = 0; o.r = o.g = o.b = 1;
    if (gx < -0.5 || gy < -0.5 || gx > GRID_W - 0.5 || gy > GRID_H - 0.5) return;
    const at = (A, W, H, x, y) => { x = Math.max(0, Math.min(W - 1.001, x)); y = Math.max(0, Math.min(H - 1.001, y)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * W + x0; return A[i] * (1 - fx) * (1 - fy) + A[i + 1] * fx * (1 - fy) + A[i + W] * (1 - fx) * fy + A[i + W + 1] * fx * fy; };
    const dry = at(biomeWeight("land", ["start", "snow", "desert"]), GRID_W, GRID_H, gx, gy), wet = at(biomeWeight("swamp", ["swamp"]), GRID_W, GRID_H, gx, gy), red = at(biomeWeight("badlands", ["badlands"]), GRID_W, GRID_H, gx, gy), ash = at(biomeWeight("volcano", ["volcano"]), GRID_W, GRID_H, gx, gy), bw = dry + Math.min(dry, wet); if (dry + wet + red + ash < 0.02) return;
    const n1 = vnoise(gx * 0.8, gy * 0.8, 61), n2 = vnoise(gx * 3.1, gy * 3.1, 62), n3 = vnoise(gx * 0.28, gy * 0.28, 63), ev = at(D.E, GRID_W, GRID_H, gx, gy);
    const flat = 1 - sstep(0.06, 0.2, ev), n4 = vnoise(gx * 1.3, gy * 1.3, 64), over = (b) => sstep(0.4, 0.62, at(biomeWeight(b, [b]), GRID_W, GRID_H, gx, gy) + (n2 - 0.5) * 0.3 + (n4 - 0.5) * 0.4);
    o.w.snow = over("snow") * flat; o.w.desert = over("desert") * flat; o.w.swamp = wet > 0.02 ? over("swamp") * flat : 0;
    const pool = wet > 0.02 ? at(biomeWeight("bog", []), GRID_W, GRID_H, gx, gy) + (n2 - 0.5) * 0.12 + (n4 - 0.5) * 0.14 : 0; o.w.bog = sstep(0.2, 0.27, pool) * flat;
    if (red > 0.02) o.w.badlands = over("badlands") * flat;
    if (ash > 0.02) o.w.volcano = over("volcano") * flat;
    const melt = ash > 0.02 ? at(biomeWeight("lava", []), GRID_W, GRID_H, gx, gy) + (n2 - 0.5) * 0.12 + (n4 - 0.5) * 0.14 : 0; o.w.lava = sstep(0.2, 0.27, melt) * flat;
    o.w.start = o.w.snow > 0.99 || o.w.desert > 0.99 || o.w.swamp > 0.99 ? 0 : sstep(0.3, 0.75, bw + (n2 - 0.5) * 0.45) * flat;
    const ts = at(D.TS, D.TW, D.TH, gx * 2, gy * 2), t = sstep(0.3, 0.62, ts + (n2 - 0.5) * 0.5);
    o.dirt = ts > 0.02 ? t * (1 - o.w.bog) * (1 - o.w.lava) * (1 - 0.45 * o.w.volcano) : 0; // ทางบนลานเถ้า: ดินบางๆ ทับหินไหม้
    const gr = 1 - Math.max(o.w.snow, o.w.desert * 0.6, o.w.badlands * 0.7, o.w.volcano * 0.6), k = (1 - 0.05 * gr + (n1 - 0.5) * 0.12 * gr + (n3 - 0.5) * 0.34 * gr) * (1 - at(D.AO, GRID_W, GRID_H, gx, gy) * 0.2 * (1 - t)) * (1 - 0.13 * 4 * t * (1 - t)) * (1 - 0.42 * sstep(0.05, 0.2, pool + melt) * (1 - sstep(0.26, 0.5, pool + melt))), sd = at(D.SD, D.TW, D.TH, gx * 2, gy * 2);
    const tr = o.dirt * o.w.badlands, ta = o.dirt * o.w.volcano; // ทางเดินใช้ดินผืนเดียว ย้อมให้เข้าถิ่น: ผาแดงอมส้ม ลานเถ้าหม่นเย็น
    o.r = (1 - ta * 0.5) * Math.max(0, Math.min(1, k * (1 + (n3 - 0.5) * 0.3 * gr) * (1 - sd * 0.5))); o.g = (1 - tr * 0.17) * (1 - ta * 0.42) * Math.max(0, Math.min(1, k * (1 - sd * 0.45))); o.b = (1 - tr * 0.2) * (1 - ta * 0.16) * Math.max(0, Math.min(1, k * (1 - (n3 - 0.5) * 0.25 * gr) * (1 - sd * 0.3)));
  }
  // ของประดับไม่มีระยะชน (เดินผ่านได้ จึงใช้ชิ้นเตี้ย): จุดเดิมของหญ้า/หิน/ดอกไม้ + พุ่มไม้และหินก้อนใหญ่ชิดหลังโคนต้นที่ชนอยู่แล้ว
  function placeDecor(sc) {
    const put = (name, gx, gy, k, flip, shade, set) => { const p = toIso(gx, gy), o = RpgSprites.prop(sc, set || "start", name, p.x, p.y, k, flip); if (!o) return; o.setDepth(isoDepth(gx, gy) - 0.5); if (shade) RpgSprites.propShadow(sc, set || "start", name, p.x, p.y, k); };
    const near = (x, y) => treePositions.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + 0.35);
    for (let gy = 1; gy < GRID_H - 1; gy++) for (let gx = 1; gx < GRID_W - 1; gx++) {
      const bio = biomeAt(gx, gy); if (!GROUND_SETS[bio] || elevAt(gx, gy) > 0.14) continue;
      const x = gx + (h2(gx, gy, 81) - 0.5) * 0.8, y = gy + (h2(gx, gy, 82) - 0.5) * 0.8, pond = ((x - POND.x0 - POND.w / 2 + 0.5) / 3.1) ** 2 + ((y - POND.y0 - POND.h / 2 + 0.5) / 3.1) ** 2 < 1;
      if (pond || near(x, y) || fenceAt(x, y) || PLOTS.some(([a, b]) => Math.abs(a - x) < 1.6 && Math.abs(b - y) < 1.2)) continue;
      const seed = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453, rnd = seed - Math.floor(seed), tr = trailStr(x, y), q = h2(gx, gy, 83), flip = h2(gx, gy, 84) < 0.5, k = 0.85 + q * 0.35;
      if (bio === "swamp") { // หนอง: บัวในแอ่ง หญ้า เฟิน ขอนไม้บนเลน
        if (poolAt(gx, gy)) { if (rnd < 0.3) put("lily", x, y, k * 0.9, flip, false, "swamp"); continue; }
        if (tr > 0.35) continue;
        if (rnd < 0.16) put(q < 0.5 ? "grass_a" : "grass_b", x, y, k, flip); else if (rnd < 0.21) put("fern", x, y, k, flip); else if (rnd < 0.24) put("rock_b", x, y, k * 0.85, flip, true); else if (rnd < 0.252) put("swamp_log", x, y, k * 0.8, flip, true, "swamp");
        continue;
      }
      if (bio === "volcano") { // ลานเถ้า: ว่านเพลิงขึ้นเป็นหย่อม หินดำ
        if (tr > 0.35 || poolAt(gx, gy)) continue;
        if (rnd < (vnoise(gx * 0.3, gy * 0.3, 86) > 0.58 ? 0.13 : 0.02)) put("fire_lily", x, y, k, flip, false, "volcano"); else if (rnd > 0.95) put("ash_rock", x, y, k * 0.7, flip, true, "volcano");
        continue;
      }
      if (bio !== "start") { // ของประดับหิมะ/ทราย/ผาแดง: หญ้าแห้งกับหิน บางกว่าทุ่งป่า
        const [grass, rock] = bio === "snow" ? ["snow_grass", "snow_rock"] : bio === "badlands" ? ["red_grass", "red_rock"] : ["dry_grass", "sand_rock"];
        if (tr > 0.35) continue;
        if (rnd < 0.13) put(grass, x, y, k, flip, false, bio); else if (rnd < 0.18) put(rock, x, y, k * 0.7, flip, true, bio);
        continue;
      }
      if (tr > 0.35) { if (rnd < 0.1) put("rock_b", x, y, 0.45 + q * 0.25, flip); continue; }
      if (tr > 0.02 && rnd < 0.7) put(q < 0.5 ? "grass_a" : "grass_b", x, y, k, flip); // ริมทางหญ้าขึ้นรก
      else if (rnd < 0.26) put(q < 0.55 ? "grass_a" : "grass_b", x, y, k, flip);
      else if (rnd < 0.32) put("rock_b", x, y, k * 0.85, flip, true);
      else if (rnd < 0.41) { const f = "flower_" + "abc"[Math.floor(h2(gx >> 2, gy >> 2, 85) * 3)]; put(f, x, y, k, flip); put(f, x + 0.32, y - 0.2 + q * 0.3, k * 0.85, !flip); } // ดอกชนิดเดียวกันขึ้นเป็นหย่อม
      else if (rnd < 0.45) put("fern", x, y, k, flip);
    }
    for (const t of treePlan()) {
      if (t.bio !== "start") continue;
      const q = h2(t.gx, t.gy, 91), x = t.gx + 0.5, y = t.gy + 0.5, side = h2(t.gx, t.gy, 92) < 0.5 ? 1 : -1;
      if (q < 0.2) put(q < 0.1 ? "rock_a" : "rock_c", x - 0.3 + side * 0.22, y - 0.3 - side * 0.22, 0.85, side < 0, true);
      else if (q < 0.55) put(q < 0.42 ? "bush_a" : "bush_b", x + side * 0.5, y - side * 0.5, 0.8 + q * 0.4, side < 0, true);
      else if (q < 0.7) put("fern", x + 0.35 * side, y + 0.35, 1, side < 0);
    }
  }
  // ---- พื้นแบบพิกเซลต่อเนื่อง: ไล่สีลื่นข้ามช่อง + เม็ดละเอียด + ทางเดินขอบขาด (แทนกระเบื้องสีเรียบ) ----
  let _gp = null;
  function groundPixelData() {
    if (_gp) return _gp;
    const n = GRID_W * GRID_H, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) { const c = groundColor(gx, gy), i = gy * GRID_W + gx; R[i] = (c >> 16) & 255; G[i] = (c >> 8) & 255; B[i] = c & 255; }
    const TW = GRID_W * 2, TH = GRID_H * 2, TS = new Float32Array(TW * TH), TR = new Float32Array(TW * TH), TG = new Float32Array(TW * TH), TB = new Float32Array(TW * TH);
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const gx = i / 2, gy = j / 2, k = j * TW + i, st = trailStr(gx, gy);
      TS[k] = poolAt(Math.round(gx), Math.round(gy)) ? 0 : st;
      const c = TRAIL_COL[biomeAt(Math.round(gx), Math.round(gy))] || 0x8d7248; TR[k] = (c >> 16) & 255; TG[k] = (c >> 8) & 255; TB[k] = c & 255;
    }
    for (const ps of mountainPasses()) { // ช่องเขา: ทางเดินกว้างและสว่างขึ้นให้เห็นเป็นทางเข้า
      const ax = ps.a[0] - ps.tx * 1.2, ay = ps.a[1] - ps.ty * 1.2, bx = ps.b[0] + ps.tx * 1.2, by = ps.b[1] + ps.ty * 1.2, vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
      for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
        const gx = i / 2, gy = j / 2; if (Math.abs(gx - ps.cx) > 9 || Math.abs(gy - ps.cy) > 9) continue;
        const t = Math.max(0, Math.min(1, ((gx - ax) * vx + (gy - ay) * vy) / L2)), d = Math.hypot(gx - (ax + vx * t), gy - (ay + vy * t)), k = j * TW + i;
        if (!poolAt(Math.round(gx), Math.round(gy))) TS[k] = Math.max(TS[k], 0.98 * sstep(2.0, 0.7, d));
      }
    }
    const NT = new Float32Array(65536); for (let i = 0; i < 65536; i++) NT[i] = h2(i & 255, i >> 8, 77);
    // เงาเนินเขา (แสงมาจากซ้ายบนของจอ): ลาดที่หันเข้าหาแสงสว่าง ลาดที่หันหนีมืด
    const E = elevGrid(), SH = new Float32Array(GRID_W * GRID_H);
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(GRID_W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(GRID_H - 1, y + 1);
      const dx = E[y * GRID_W + xp] - E[y * GRID_W + xm], dy = E[yp * GRID_W + x] - E[ym * GRID_W + x];
      SH[y * GRID_W + x] = Math.max(-0.5, Math.min(0.5, -(dx * 0.85 + dy * 0.3) * 3.2));
    }
    // ความชัน (หน้าผา) + เงาที่ภูเขาทอดลงพื้น (แสงจากซ้ายบนของจอ → เงาทอดไปทางขวาล่าง)
    const SL = new Float32Array(GRID_W * GRID_H);
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(GRID_W - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(GRID_H - 1, y + 1);
      SL[y * GRID_W + x] = Math.hypot(E[y * GRID_W + xp] - E[y * GRID_W + xm], E[yp * GRID_W + x] - E[ym * GRID_W + x]);
    }
    const SD = new Float32Array(TW * TH), MH = 7.5, TA = 1.0;
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const gx = i / 2, gy = j / 2, own = elevAt(gx, gy) * MH; let m = -9;
      for (let t = 0.5; t <= 7.5; t += 0.5) { const q = elevAt(gx - t, gy - t * 0.3) * MH - t * TA; if (q > m) m = q; }
      SD[j * TW + i] = Math.max(0, Math.min(1, (m - own) / 1.3));
    }
    // ร่มเงาใต้ดงไม้: ปูมืดอ่อนๆ รอบโคนต้น ให้ดงกลืนกับพื้น
    const AO = new Float32Array(GRID_W * GRID_H);
    for (const t of treePlan()) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = t.gx + dx, y = t.gy + dy; if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) continue;
      AO[y * GRID_W + x] = Math.min(1, AO[y * GRID_W + x] + Math.max(0, 1 - Math.hypot(dx - 0.2, dy - 0.2) / 2.3) * 0.55);
    }
    _gp = { R, G, B, TS, TR, TG, TB, NT, TW, TH, E, SH, SL, SD, AO }; return _gp;
  }
  // วาดพื้นของชิ้น (ox,oy,tw,th) ลง ctx ที่ความละเอียด 1/S ; ctx เป็น Canvas 2D (ใช้ทั้งในเกมและตอนทดสอบเรนเดอร์)
  function bakeGroundChunk(ctx, ox, oy, tw, th, S) {
    const D = groundPixelData(), w = Math.ceil(tw / S), h = Math.ceil(th / S), img = ctx.createImageData(w, h), d = img.data, hx = TILE_W / 2, hy = TILE_H / 2, NT = D.NT;
    const nt = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = NT[((yi & 255) << 8) | (xi & 255)], b = NT[((yi & 255) << 8) | ((xi + 1) & 255)], c = NT[(((yi + 1) & 255) << 8) | (xi & 255)], e = NT[(((yi + 1) & 255) << 8) | ((xi + 1) & 255)]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy; };
    const bil = (A, W, Hh, x, y) => { const x0 = Math.min(W - 2, Math.max(0, Math.floor(x))), y0 = Math.min(Hh - 2, Math.max(0, Math.floor(y))), fx = Math.min(1, Math.max(0, x - x0)), fy = Math.min(1, Math.max(0, y - y0)), i = y0 * W + x0; return A[i] * (1 - fx) * (1 - fy) + A[i + 1] * fx * (1 - fy) + A[i + W] * (1 - fx) * fy + A[i + W + 1] * fx * fy; };
    for (let py = 0; py < h; py++) {
      const Y = (oy + py * S - ISO_OY) / hy;
      for (let px = 0; px < w; px++) {
        const X = (ox + px * S - ISO_OX) / hx, gx = (X + Y) / 2, gy = (Y - X) / 2, o = (py * w + px) * 4;
        if (gx < -0.5 || gy < -0.5 || gx > GRID_W - 0.5 || gy > GRID_H - 0.5) continue;
        let r = bil(D.R, GRID_W, GRID_H, gx, gy), g = bil(D.G, GRID_W, GRID_H, gx, gy), b = bil(D.B, GRID_W, GRID_H, gx, gy);
        const n1 = nt(gx * 2.3, gy * 2.3), n2 = nt(gx * 7.1 + 31, gy * 7.1 + 17), n3 = nt(gx * 19 + 5, gy * 19 + 9), el = elevAt(gx, gy);
        let k = 1 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.09;
        if (el > 0.04) { // แสงเงาจากทิศตะวันตกเฉียงเหนือ ให้เห็นความนูนของเขา + รอยแตกหิน
          const wgt = sstep(0.08, 0.4, el), relief = (elevAt(gx - 0.7, gy - 0.7) - elevAt(gx + 0.7, gy + 0.7)) * 0.6;
          k *= 1 + Math.max(-0.28, Math.min(0.3, relief)) * wgt + ((n3 - 0.5) * 0.3 + (n2 - 0.5) * 0.3) * wgt;
          const cr = Math.abs(nt(gx * 5.3 + 7, gy * 11.7 + 3) * 2 - 1); if (cr < 0.05) k *= 0.85 + cr * 3;
          k = Math.max(0.6, Math.min(1.35, k));
        }
        const ts = bil(D.TS, D.TW, D.TH, gx * 2, gy * 2), ev = bil(D.E, GRID_W, GRID_H, gx, gy);
        let kk = k;
        if (ev > 0.03) { // ภูเขา: เงาเนิน + ริ้วชั้นหินแตกร้าว (ridged noise)
          const m = sstep(0.03, 0.3, ev), rid = 1 - Math.abs(2 * nt(gx * 5.2 + 11, gy * 3.1 + 5) - 1), rid2 = 1 - Math.abs(2 * nt(gx * 13 + 3, gy * 9 + 21) - 1);
          kk = Math.min(1.2, k * (1 + bil(D.SH, GRID_W, GRID_H, gx, gy) * 0.8 * m + (rid - 0.55) * 0.34 * m + (rid2 - 0.55) * 0.18 * m));
        }
        const sl = bil(D.SL, GRID_W, GRID_H, gx, gy);
        if (sl > 0.09 && ev > 0.03) { // หน้าผา: ชันมาก = หินโผล่ เทา-น้ำตาล มืดลง ไม่มีหญ้า
          const w = sstep(0.09, 0.34, sl) * sstep(0.03, 0.2, ev), rk = 0.55 + n2 * 0.5;
          r = r * (1 - 0.5 * w) + 122 * rk * 0.5 * w; g = g * (1 - 0.5 * w) + 114 * rk * 0.5 * w; b = b * (1 - 0.5 * w) + 104 * rk * 0.5 * w; kk *= 1 - 0.14 * w;
        }
        const ao = bil(D.AO, GRID_W, GRID_H, gx, gy); if (ao > 0.01) { kk *= 1 - ao * 0.2; g *= 1 + ao * 0.03; }
        const sd = bil(D.SD, D.TW, D.TH, gx * 2, gy * 2); let sr = 1, sg = 1, sb = 1;
        if (sd > 0.01) { sr = 1 - sd * 0.58; sg = 1 - sd * 0.53; sb = 1 - sd * 0.36; } // เงาภูเขา: เย็นและมืด
        if (ts > 0.02) {
          const t = Math.max(0, Math.min(1, ((ts + (n2 - 0.5) * 0.5) - 0.3) / 0.4)), e = t * t * (3 - 2 * t) * 0.92;
          if (e > 0) { const tk = 0.88 + n3 * 0.24; r = r * (1 - e) + bil(D.TR, D.TW, D.TH, gx * 2, gy * 2) * tk * e; g = g * (1 - e) + bil(D.TG, D.TW, D.TH, gx * 2, gy * 2) * tk * e; b = b * (1 - e) + bil(D.TB, D.TW, D.TH, gx * 2, gy * 2) * tk * e; }
        }
        d[o] = Math.max(0, Math.min(255, r * kk * sr)); d[o + 1] = Math.max(0, Math.min(255, g * kk * sg)); d[o + 2] = Math.max(0, Math.min(255, b * kk * sb)); d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  // ---- ภูเขาตามภูมิภาค: ย้อมสไปรต์ภูเขาเดิมให้เข้ากับไบโอม (หินเทา / น้ำแข็ง / เถ้าดำ / ม่วงห้วงเหว) ----
  const MTN_MODE = { start: "moss", desert: "sand", swamp: "moss", badlands: "sand", snow: "ice", frost: "ice", wastes: "ash", abyss: "void" };
  const MTN_RAMP = { rock: [0x2b2723, 0x6b6258, 0xa89e90, true], ice: [0x39506b, 0x8fb0cf, 0xe3f0fb, true], ash: [0x1d1a22, 0x4a4552, 0x7d7788, false], void: [0x120a22, 0x4b2a86, 0xa66cf0, false], moss: [0x22221b, 0x5a5846, 0x9a9880, false], sand: [0x34261a, 0x86694a, 0xd2b27c, false] };
  function recolorMtn(img, mode) {
    const w = img.width, h = img.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0); const id = cx.getImageData(0, 0, w, h), d = id.data, [c0, c1, c2, snow] = MTN_RAMP[mode];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4; if (d[o + 3] < 8) continue;
      const r = d[o], g = d[o + 1], b = d[o + 2], yy = y / h;
      let lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      if (r > g * 1.4 && r > b * 2.2 && yy > 0.5) lum *= 0.4; // ตัดแสงลาวาส้มที่โคนเขา
      lum = Math.min(1, Math.pow(lum, 0.85) * 1.35);
      let c = lum < 0.5 ? mixc(c0, c1, lum / 0.5) : mixc(c1, c2, (lum - 0.5) / 0.5);
      if (snow) c = mixc(c, 0xf2f6fa, sstep(0.52, 0.2, yy) * sstep(0.3, 0.55, lum) * 0.9);
      if (mode === "moss") c = mixc(c, 0x4c6234, sstep(0.62, 0.95, yy) * 0.38 * (1 - sstep(0.45, 0.75, lum))); // ตีนเขาขึ้นตะไคร่/หญ้า
      if (mode === "sand") c = mixc(c, 0xc9a86a, sstep(0.5, 0.95, yy) * 0.45); // ตีนเขาฝุ่นทราย
      if (yy > 0.88) d[o + 3] = Math.round(d[o + 3] * (1 - sstep(0.88, 1, yy) * 0.9)); // ขอบล่างจางกลืนพื้น ไม่เป็นเส้นแข็ง
      d[o] = (c >> 16) & 255; d[o + 1] = (c >> 8) & 255; d[o + 2] = c & 255;
    }
    cx.putImageData(id, 0, 0); return cv;
  }
  function buildMtnVariants(sc) {
    try {
      for (let i = 0; i < 8; i++) {
        if (!sc.textures.exists("mtn_" + i)) continue;
        const src = sc.textures.get("mtn_" + i).getSourceImage();
        for (const m of Object.keys(MTN_RAMP)) { const key = "mtn_" + m + "_" + i; if (!sc.textures.exists(key)) sc.textures.addCanvas(key, recolorMtn(src, m)); }
      }
    } catch (e) { console.warn("mountain recolor failed", e); __dbg("mountain recolor failed: " + e); }
  }
  function mtnKey(sc, gx, gy, idx) { const m = MTN_MODE[biomeAt(Math.round(gx), Math.round(gy))], k = m ? "mtn_" + m + "_" + idx : null; return k && sc.textures.exists(k) ? k : "mtn_" + idx; }
  // ภูเขาหนึ่งลูก: ถิ่นที่มีภาพจาก Blender ใช้ภาพนั้นในความกว้างเท่าภาพชั่วคราวเดิม (การชนไม่ขึ้นกับภาพ)
  const BIO_MTN = { badlands: ["mtn_red_a", "mtn_red_b"], volcano: ["mtn_fire_b", "mtn_fire_a"] }; // ถิ่นที่มีภูเขาของตัวเอง
  const MTN_ART = { moss: ["mtn_a", "mtn_b", "mtn_c"], sand: ["mtn_dry"], ice: ["mtn_snow"], rock: ["mtn_dry"] };
  function addMountain(sc, p, gx, gy, idx, k, flip) {
    const key = mtnKey(sc, gx, gy, idx), bio = biomeAt(Math.round(gx), Math.round(gy)), own = BIO_MTN[bio], list = own || MTN_ART[MTN_MODE[bio] || "rock"], src = sc.textures.get(key).getSourceImage();
    const low = src.height < src.width * 0.75, name = own ? own[idx % 5 === 1 ? 1 : 0] : list && (list.length > 1 ? list[low ? 2 : idx % 2] : list[0]), art = name && RpgSprites.prop(sc, own ? bio : name === "mtn_snow" ? "snow" : "start", name, p.x, p.y + TILE_H / 4, 1, flip == null ? idx % 3 === 0 : flip);
    if (!art) return sc.add.image(p.x, p.y + TILE_H / 2, key).setOrigin(0.5, 0.92).setScale(k).setFlipX(!!flip);
    art.isMtn = true;
    return art.setScale(((src.width * k) / art.width) * (name === "mtn_fire_a" ? 1.3 : 1)); // กรวยไฟต้องเด่นกว่าผารอบข้าง
  }
  // ---- มอนสเตอร์/ไอเทม: ย้อมโทนตามพื้นที่ยืน + เงาใต้ตัว (เฉพาะโลกภายนอก) ----
  function worldTint(x, y, k) { const bio = biomeAt(Math.round(x), Math.round(y)); return mixc(0xffffff, groundTint(x, y, bio), k == null ? 0.5 : k); }
  function worldShadowColor(x, y) { return shadec(groundColor(Math.round(x), Math.round(y)), 0.3); }
  // <<END GROUND>>
  function preload() {
    // hera0–2 = ชนิดเดียวสามสี ค่าภาพเท่ากัน
    Object.entries(RpgSprites.MON).forEach(([k, { origin, scale, barY, shadow }]) => Object.assign(MONSTER_TYPES[k.replace(/\d$/, "")], { origin, scale, barY, shadow }));
    // รายงานไฟล์ที่โหลดไม่ขึ้น (กันสี่เหลี่ยมดำ "texture หาย" โดยไม่รู้สาเหตุ)
    const failed = [];
    this.load.on("loaderror", (f) => { failed.push(f.key + " → " + f.src); console.error("[asset] failed to load:", f.key, f.src); });
    this.load.on("complete", () => { window.__dbg("load complete, failed " + failed.length + " files"); });
    RpgSprites.preload(this); RpgSprites.loadHero(this, wantedLook()); RpgFx.load(this, "hit"); RpgFx.load(this, "foe"); RpgFx.load(this, "mob");
  }


  // ความคมของแคนวาส (พิกเซลจริงต่อ CSS px): จอสัมผัสที่ความหนาแน่นสูงวาด 2 เท่า ไม่เกิน RES_PIXELS (iPad) · เครื่องช้าถอยเป็น 1 เอง (fxBudget)
  // ทุกอย่างในเกมยังคิดเป็น CSS px: กล้องโลกคูณ RES ใน viewZoom กล้อง HUD ซูม RES · อ่านขนาดจอผ่าน screenW/screenH เท่านั้น
  const RES_PIXELS = 2.6e6;
  const stageBox = () => { const el = document.getElementById("game-container"); return [Math.max(1, el.clientWidth || window.innerWidth), Math.max(1, el.clientHeight || window.innerHeight)]; };
  const wantRes = () => { const [w, h] = stageBox(); return window.RpgTouch && window.RpgTouch.on ? Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(RES_PIXELS / (w * h)))) : 1; };
  let RES = wantRes();
  const HIDPI = RES > 1;
  const screenW = () => scene.scale.width / RES, screenH = () => scene.scale.height / RES;
  function fitStage(res) { // ขนาดจอเปลี่ยน (หมุนจอ แถบเบราว์เซอร์) หรือเปลี่ยนความคม
    const [w, h] = stageBox(), sm = scene.scale;
    RES = res || Math.min(RES, wantRes());
    if (uiCam) uiCam.setZoom(RES);
    setViewMode(viewMode, true);
    sm.zoom = 1 / RES; sm.resize(Math.round(w * RES), Math.round(h * RES));
    sm.canvas.style.width = w + "px"; sm.canvas.style.height = h + "px"; sm.refresh();
  }
  if (HIDPI) { // ตัวหนังสือวาดที่ความละเอียดเดียวกับแคนวาส
    const F = Phaser.GameObjects.GameObjectFactory.prototype, text = F.text;
    if (!F.__hidpi) { F.__hidpi = true; F.text = function (x, y, str, style) { return text.call(this, x, y, str, Object.assign({ resolution: 2 }, style)); }; }
  }
  const config = {
    type: Phaser.AUTO,
    parent: "game-container",
    backgroundColor: "#17120c",
    scale: HIDPI ? { mode: Phaser.Scale.NONE, width: Math.round(stageBox()[0] * RES), height: Math.round(stageBox()[1] * RES), zoom: 1 / RES } : { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
    scene: { preload, create, update },
    // จอสัมผัส: ไม่ให้ Phaser รับนิ้วที่แตะปุ่ม/แผ่น DOM (ไม่งั้นทะลุไปโดนของบนแคนวาสข้างใต้)
    input: { windowEvents: !(window.RpgTouch && window.RpgTouch.on) },
    // delta = เวลาจริงของเฟรม: ค่าเริ่มต้นของ Phaser กด delta ไว้ที่ 16.7 ms อยู่ 120 เฟรมหลังโฟกัส/กลับจากพัก (เครื่อง 30 FPS ดาเมจและการเดินช้าลงครึ่งหนึ่ง)
    fps: { smoothStep: false },
  };
  new Phaser.Game(config);

  let scene, cursors, keys, myBody, myLabel;
  const savedSpot = typeof myChar.x === "number" && typeof myChar.y === "number" && myChar.x >= 0 && myChar.x <= GRID_W && myChar.y >= 0 && myChar.y <= GRID_H;
  let myX = savedSpot ? myChar.x : HOME.x, myY = savedSpot ? myChar.y : HOME.y;
  let skillCooldownUntil = 0;

  const QUEST_GIVER = { x: 3, y: 3, range: 1.5 };
  // ================= พื้นที่ (area): โลกภายนอก + ดันเจี้ยนปราสาท 3 ชั้น (วางไว้ไกลๆ นอกแผนที่หลัก) =================
  const OLD_BOSS = { x: 32, y: 3 }; // ตำแหน่งเดิมของบอส ใช้อ้างอิงผังโลกภายนอก (ปราสาท/หอคอย)
  const CASTLE_ANCHOR = { x: 24.48, y: 8.32 };
  const DOOR_POS = { x: CASTLE_ANCHOR.x - 0.66, y: CASTLE_ANCHOR.y + 1.16 };
  const WORLD_AREA = { id: "world", name: C.area.world, b: { x0: 0.5, y0: 0.5, x1: GRID_W - 0.5, y1: GRID_H - 0.5 } };
  const DUNGEON_DEFS = [
    { id: "d1", name: C.area.d1, floor: 1, ox: 300, oy: 0, w: 22, h: 14, tint: 0xa79dc8, theme: "crypt",
      feats: [{ t: "box", x: 2, y: 3, w: 4, h: 5, open: [[5, 5]] }, { t: "box", x: 16, y: 3, w: 4, h: 5, open: [[16, 5]] },
        ...[[2, 1], [7, 1], [12, 1], [17, 1], [2, 9], [7, 9], [12, 9], [17, 9], [10, 5], [11, 5]].map(([x, y]) => ({ t: "pillar", x, y }))],
      chests: [{ x: 3, y: 5 }, { x: 18, y: 5 }, { x: 10, y: 12 }],
      mons: [["pret", 8, 4], ["pret", 13, 4], ["pret", 8, 8], ["pret", 14, 9], ["hera", 6, 11, 1], ["hera", 15, 11, 1], ["hera", 11, 2, 1]],
      boss: ["pret", 10, 7, "👑 " + C.boss.d1] },
    { id: "d2", name: C.area.d2, floor: 2, ox: 300, oy: 30, w: 22, h: 14, tint: 0x9aa8c8, theme: "armory",
      feats: [...[4, 9, 14, 18].flatMap((x) => [3, 7, 11].map((y) => ({ t: "pillar", x, y })))],
      chests: [{ x: 2, y: 1 }, { x: 19, y: 12 }, { x: 10, y: 1 }],
      mons: [["kochasi", 6, 5], ["kochasi", 15, 5], ["kochasi", 10, 10], ["pret", 3, 6], ["pret", 18, 8], ["pret", 8, 12], ["hera", 12, 3, 2]],
      boss: ["kochasi", 11, 6, "👑 " + C.boss.d2] },
    { id: "d3", name: C.area.d3, floor: 3, ox: 300, oy: 60, w: 22, h: 14, tint: 0xb89aa8, theme: "throne",
      feats: [...[3, 7, 14, 18].flatMap((x) => [4, 10].map((y) => ({ t: "pillar", x, y })))],
      chests: [{ x: 11, y: 0 }],
      mons: [["pret", 5, 6], ["pret", 17, 6], ["pret", 8, 11], ["pret", 14, 11], ["kochasi", 6, 8], ["kochasi", 16, 8]],
      boss: null },
  ];
  DUNGEON_DEFS.forEach((d) => { d.b = { x0: d.ox, y0: d.oy, x1: d.ox + d.w - 1, y1: d.oy + d.h - 1 }; });
  const AREAS = { world: WORLD_AREA };
  DUNGEON_DEFS.forEach((d) => { AREAS[d.id] = d; });
  // ห้องภายในอาคารในหมู่บ้าน (พื้นที่ย่อย 10x8 วางไว้ไกลนอกแผนที่) — furn: [ชนิด, x, y], npc: [ภาพ, ชื่อ, x, y]
  const INTERIOR_DEFS = [
    { id: "in_smith", name: C.area.in_smith, ox: 360, oy: 0, w: 10, h: 8, theme: "wood", tint: 0xffe3c0, music: "town",
      world: { dx: 6.5, dy: 20.9, emoji: "🔨" },
      furn: [["forge", 8, 1], ["anvil", 2, 2], ["barrel", 1, 1], ["barrel", 1, 2], ["counter", 3, 3], ["counter", 4, 3], ["counter", 5, 3], ["counter", 6, 3], ["barrel", 9, 4]],
      npc: ["npc_smith", RT("m.npc.smith"), 4.5, 2, "smith"] },
    { id: "in_tavern", name: C.area.in_tavern, ox: 360, oy: 30, w: 10, h: 8, theme: "wood", tint: 0xffdcb0, music: "town",
      world: { dx: 7, dy: 16.4, emoji: "🍲" },
      furn: [["stove", 8, 1], ["barrel", 1, 1], ["barrel", 9, 3], ["counter", 2, 2], ["counter", 3, 2], ["counter", 4, 2], ["counter", 5, 2], ["table", 2, 5], ["table", 6, 5], ["table", 8, 4]],
      npc: ["npc_cook", RT("m.npc.cook"), 3.5, 1, "cook"] },
    { id: "in_rest", name: C.area.in_rest, ox: 360, oy: 60, w: 10, h: 8, theme: "wood", tint: 0xffe6cc, music: "town",
      world: { dx: 3.7, dy: 15, emoji: "🛏️" },
      furn: [["bed", 2, 1], ["bed", 5, 1], ["bed", 8, 1], ["table", 8, 5], ["barrel", 1, 4]],
      npc: ["npc_innlady", RT("m.npc.innlady"), 5, 4, "rest"] },
    { id: "in_barracks", name: C.area.in_barracks, ox: 360, oy: 90, w: 10, h: 8, theme: "wood", tint: 0xf0dcc8, music: "town",
      world: { dx: 9.3, dy: 29.3, emoji: "⚔️" },
      furn: [["board", 2, 1], ["barrel", 9, 1], ["barrel", 9, 2]],
      npc: ["npc_trainer", RT("m.npc.trainer"), 4, 4, "trainer"], dummy: [7, 3] },
    { id: "in_stable", name: C.area.in_stable, ox: 360, oy: 120, w: 10, h: 8, theme: "wood", tint: 0xfce2b8, music: "town",
      world: { dx: 3.8, dy: 18.6, emoji: "🐴" },
      furn: [["hay", 1, 1], ["hay", 2, 1], ["hay", 8, 1], ["hay", 9, 1], ["hay", 9, 2], ["table", 6, 5], ["barrel", 1, 4]],
      npc: ["npc_stable", RT("m.npc.stable"), 5, 3, "stable"] },
    { id: "in_range", name: C.area.in_range, ox: 360, oy: 150, w: 10, h: 8, theme: "wood", tint: 0xf4e6c8, music: "town",
      world: { dx: 10.6, dy: 24.9, emoji: "🏹" },
      furn: [["target", 2, 1], ["target", 4, 1], ["target", 6, 1], ["target", 8, 1], ["barrel", 1, 5], ["barrel", 9, 5]],
      npc: ["npc_master", RT("m.npc.master"), 5, 5, "range"] },
  ];
  INTERIOR_DEFS.forEach((d) => { d.b = { x0: d.ox, y0: d.oy, x1: d.ox + d.w - 1, y1: d.oy + d.h - 1 }; d.interior = true; AREAS[d.id] = d; });
  // ถ้ำผลึก 2 ชั้น: ทางเข้าซ่อนในแนวภูเขาด้านตะวันตก ผังถ้ำสร้างจากเมล็ดตายตัว (ทุกผู้เล่นเห็นผังเดียวกัน)
  const CAVE_ENTRANCE = { x: 1.5, y: 9.3 };
  const CAVE_DEFS = [
    { id: "c1", name: C.area.c1, caveFloor: 1, ox: 420, oy: 0, w: 24, h: 16, theme: "cave", tint: 0x9fbcf0, seed: 11, hpMul: 1.5,
      rooms: [[6, 8, 3.5], [12, 4, 3.2], [18, 10, 3.6]],
      chests: [{ x: 7, y: 7 }, { x: 12, y: 4 }],
      mons: [["hera", 5, 8, 1], ["hera", 8, 9, 1], ["hera", 6, 6, 1], ["naga", 13, 4], ["naga", 11, 5], ["hera", 17, 11, 1], ["kochasi", 17, 9]],
      boss: ["hera", 19, 10, "👑 " + C.boss.c1, 2] },
    { id: "c2", name: C.area.c2, caveFloor: 2, ox: 420, oy: 40, w: 24, h: 16, theme: "cave", tint: 0x8aa6e8, seed: 23, hpMul: 1.5,
      rooms: [[6, 10, 3.5], [12, 7, 3.8], [18, 11, 3.5], [12, 3.5, 4.2]],
      chests: [{ x: 4, y: 9 }, { x: 19, y: 12 }, { x: 12, y: 3 }],
      mons: [["kochasi", 6, 10], ["kochasi", 8, 11], ["kochasi", 18, 11], ["hera", 12, 8, 2], ["hera", 14, 7, 2], ["pret", 5, 9], ["pret", 19, 12]],
      boss: ["kochasi", 12, 4.5, "👑 " + C.boss.c2] },
  ];
  CAVE_DEFS.forEach((d) => { d.b = { x0: d.ox, y0: d.oy, x1: d.ox + d.w - 1, y1: d.oy + d.h - 1 }; d.cave = true; AREAS[d.id] = d; });
  // ม้วนแผนที่: พื้นที่ถ้ำ 1 แห่งที่สร้างผังกับมอนใหม่จาก seed ทุกครั้งที่เปิดม้วน (มอน 24 + บอส 1)
  const MAP_DEF = { id: "mp1", name: "Map Scroll", isMap: true, ox: 500, oy: 80, w: 34, h: 22, theme: "cave", tint: 0xc4a0e8, seed: 77, hpMul: 1.3, rooms: [], chests: [],
    mons: Array.from({ length: 24 }, () => ["naga", 30, 4]), // ตำแหน่ง/ชนิดจริงมาจาก scrollLayout ตอนเปิดม้วน
    boss: ["pret", 30, 4, "👑 " + C.boss.mp1, 0] };
  MAP_DEF.b = { x0: MAP_DEF.ox, y0: MAP_DEF.oy, x1: MAP_DEF.ox + MAP_DEF.w - 1, y1: MAP_DEF.oy + MAP_DEF.h - 1 }; MAP_DEF.cave = true; AREAS[MAP_DEF.id] = MAP_DEF;
  let currentArea = WORLD_AREA;
  function areaBounds(id) { return (AREAS[id] || WORLD_AREA).b; }
  const BOSS_POS = { x: DUNGEON_DEFS[2].ox + 11, y: DUNGEON_DEFS[2].oy + 4, range: 1.9 };
  const SHOP_POS = { x: 3, y: 22, range: 1.5 };
  const MAP_DEVICE = { x: SHOP_POS.x + 2.6, y: SHOP_POS.y + 1.4 }, RISHI = { x: SHOP_POS.x + 0.8, y: SHOP_POS.y + 3.5 };

  // ---------- ตัวละครรูปคนแบบมีรายละเอียดตามคลาส (Graphics -> texture, ไม่พึ่งภาพภายนอก) ----------
  const charTextureCache = new Set();
  function buildCharTexture(sc, classId) {
    const key = "char_" + classId;
    if (charTextureCache.has(key)) return key;
    const c = classOf(classId);
    const W = 42, H = 58;
    const midX = W / 2;
    const g = sc.add.graphics();

    g.fillStyle(0x1f2937, 1);
    g.fillRoundedRect(midX - 8, H - 16, 6, 16, 2);
    g.fillRoundedRect(midX + 2, H - 16, 6, 16, 2);

    g.lineStyle(1.5, 0x00000055, 1);
    g.fillStyle(c.color, 1);
    if (classId === "mage") {
      g.beginPath();
      g.moveTo(midX - 7, H - 38); g.lineTo(midX + 7, H - 38);
      g.lineTo(midX + 12, H - 16); g.lineTo(midX - 12, H - 16);
      g.closePath(); g.fillPath(); g.strokePath();
    } else {
      g.fillRoundedRect(midX - 9, H - 38, 18, 22, 4);
      g.strokeRoundedRect(midX - 9, H - 38, 18, 22, 4);
    }
    if (classId === "knight") { g.fillStyle(0x475569, 1); g.fillRect(midX - 9, H - 30, 18, 3); }

    g.fillStyle(c.color, 1);
    g.fillRoundedRect(midX - 13, H - 36, 5, 16, 2);
    g.fillRoundedRect(midX + 8, H - 36, 5, 16, 2);

    g.fillStyle(0xffd9a8, 1);
    g.lineStyle(1.5, 0x00000044, 1);
    g.fillCircle(midX, H - 46, 8);
    g.strokeCircle(midX, H - 46, 8);
    g.fillStyle(0x1f2937, 1);
    g.fillCircle(midX - 3, H - 47, 1.1);
    g.fillCircle(midX + 3, H - 47, 1.1);
    g.lineStyle(1, 0x00000033, 1);
    g.beginPath(); g.arc(midX, H - 44, 2.2, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160), false); g.strokePath();

    if (classId === "knight") {
      g.beginPath(); g.fillStyle(0x94a3b8, 1);
      g.slice(midX, H - 46, 9.5, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(340), false);
      g.fillPath();
      g.fillStyle(0xdc2626, 1);
      g.fillTriangle(midX - 2, H - 60, midX + 2, H - 60, midX, H - 53);
      g.fillStyle(0xcbd5e1, 1);
      g.fillRoundedRect(midX - 20, H - 34, 7, 13, 2);
      g.lineStyle(1, 0x64748b, 1); g.strokeRoundedRect(midX - 20, H - 34, 7, 13, 2);
      g.lineStyle(2, 0xcbd5e1, 1);
      g.beginPath(); g.moveTo(midX + 14, H - 14); g.lineTo(midX + 19, H - 40); g.strokePath();
    } else if (classId === "mage") {
      g.fillStyle(c.color, 1);
      g.fillTriangle(midX - 9, H - 52, midX + 9, H - 52, midX, H - 67);
      g.fillEllipse(midX, H - 52, 21, 5);
      g.lineStyle(2, 0x92400e, 1);
      g.beginPath(); g.moveTo(midX + 13, H - 14); g.lineTo(midX + 17, H - 59); g.strokePath();
      g.fillStyle(0xfde047, 1);
      g.fillCircle(midX + 17, H - 61, 3.2);
    } else if (classId === "archer") {
      g.beginPath(); g.fillStyle(0x14532d, 1);
      g.slice(midX, H - 46, 9.5, Phaser.Math.DegToRad(190), Phaser.Math.DegToRad(350), false);
      g.fillPath();
      g.lineStyle(2, 0x92400e, 1);
      g.beginPath(); g.arc(midX - 15, H - 30, 10, Phaser.Math.DegToRad(-70), Phaser.Math.DegToRad(70), false); g.strokePath();
      g.lineStyle(1, 0xd6d3d1, 1);
      g.beginPath(); g.moveTo(midX - 15, H - 40); g.lineTo(midX - 15, H - 20); g.strokePath();
    } else if (classId === "rogue") {
      g.fillStyle(0x111827, 0.9);
      g.fillTriangle(midX - 9, H - 36, midX + 9, H - 36, midX, H - 6);
      g.beginPath(); g.fillStyle(0x1f2937, 1);
      g.slice(midX, H - 46, 9.5, Phaser.Math.DegToRad(190), Phaser.Math.DegToRad(350), false);
      g.fillPath();
      g.lineStyle(2, 0xcbd5e1, 1);
      g.beginPath(); g.moveTo(midX - 15, H - 24); g.lineTo(midX - 9, H - 32); g.strokePath();
      g.beginPath(); g.moveTo(midX + 9, H - 32); g.lineTo(midX + 15, H - 24); g.strokePath();
    }

    g.setScale(2);
    g.generateTexture(key, W * 2, H * 2);
    g.destroy();
    charTextureCache.add(key);
    return key;
  }

  // ================= ตัวละคร 8 ทิศ =================
  // ดัชนีทิศบนจอ: 0=E 1=SE 2=S 3=SW 4=W 5=NW 6=N 7=NE  (แปลงเป็นแถวของแต่ละชีท)
    const DIR_VEC = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
  function compassFromScreen(vx, vy) { return ((Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) % 8) + 8) % 8; }
  function screenVecFromGrid(dx, dy) { return { x: (dx - dy) * (TILE_W / 2), y: (dx + dy) * (TILE_H / 2) }; }
  function dirIsLeft(d) { return d === 3 || d === 4 || d === 5; }
  let myDir = 2;
  const SIZE_BOOST = 1.0; // ขยายตัวละคร/มอนสเตอร์ให้สมสัดส่วนกับต้นไม้และอาคาร
  // ---- ตัวผู้เล่น: ภาพเปลี่ยนตามชุด/หมวก/อาวุธที่สวม ----
  let heroLoading = null, fx = null; // fx = เอฟเฟกต์จากแผ่นภาพ (rpg-fx.js)
  const wantedLook = () => RpgSprites.heroLook(myChar.classId, myChar.gear && myChar.gear.eq);
  function makeHero(sc) {
    const sprite = sc.add.sprite(0, 0, buildCharTexture(sc, myChar.classId)).setOrigin(0.5, 1).setScale(0.5);
    const container = sc.add.container(0, 0, [sc.add.ellipse(0, 2, 22, 8, 0x000000, 0.22), sprite]);
    Object.assign(container, { spriteRef: sprite, isReal: false, classId: myChar.classId, look: null, dir: 2, attackUntil: 0 });
    return container;
  }
  function applyLook(look) {
    const sp = myBody.spriteRef, old = myBody.look, cls = myChar.classId, H = RpgSprites.HERO;
    sp.stop();
    for (let d = 0; d < 8; d++) for (const [state, act, rate, rep] of [["idle", "idle", 5, -1], ["run", "walk", 16, -1], ["atk", "atk", 16, 0]]) {
      const key = `${cls}_${state}_${d}`;
      if (scene.anims.exists(key)) scene.anims.remove(key);
      scene.anims.create({ key, frames: RpgSprites.heroFrames(look, act, d).map((frame) => ({ key: look, frame })), frameRate: rate, repeat: rep });
    }
    Object.assign(myBody, { look, classId: cls, isReal: true, attackUntil: 0 });
    sp.setTexture(look, RpgSprites.heroFrames(look, "idle", myBody.dir)[0]).setOrigin(0.5, H.origin).setScale(H.scale * SIZE_BOOST); sp.y = 0;
    // คืนหน่วยความจำของชุดเก่า หลังเงาวิ่ง (ghostTrail) ที่ยังใช้ภาพเดิมหายหมดแล้ว
    if (old && old !== look) scene.time.delayedCall(1500, () => { if (myBody.look !== old && heroLoading !== old) for (const k of [old, old + "_sk"]) if (scene.textures.exists(k)) scene.textures.remove(k); });
    syncSkillArt();
  }
  // ท่าสกิล + เอฟเฟกต์ประจำอาชีพ โหลดตามหลังชุดที่สวม · ระหว่างรอ/โหลดไม่ขึ้น = ท่าโจมตีธรรมดากับเส้นแสงชั่วคราว
  const skillTried = {};
  function syncSkillArt() {
    const cls = myChar.classId, sheet = RpgSprites.skillSheet(cls, myBody.look), set = RpgFx.BY_CLASS[cls], T = scene.textures, need = [];
    for (const id of RpgSprites.skillPoses(cls)) for (let d = 0; d < 8; d++) {
      const key = `${cls}_atk_${id}_${d}`, ms = RpgSprites.SKILL_POSE[id][0];
      if (scene.anims.exists(key)) scene.anims.remove(key);
      if (sheet && T.exists(sheet)) scene.anims.create({ key, frameRate: 1000, frames: ms.map((t, i) => ({ key: sheet, frame: `${sheet}_${id}_${d}_${i}`, duration: t - 1 })) }); // Phaser บวก 1 ms ของ frameRate ให้ทุกเฟรม
    }
    if (sheet && !T.exists(sheet)) need.push([sheet, () => RpgSprites.loadHero(scene, sheet)]);
    if (set && !T.exists("fx_" + set)) need.push(["fx_" + set, () => RpgFx.load(scene, set)]);
    const shk = myBody.isReal && RpgSprites.heroShade(myBody.look);
    if (shk && !RpgSprites.hasShade(scene, shk)) need.push(["shd_" + shk, () => RpgSprites.loadShade(scene, shk)]);
    if (myBody.shd) { myBody.shd.destroy(); myBody.shd = null; }
    if (RpgSprites.hasShade(scene, shk)) myBody.shd = RpgSprites.shade(scene, shk, myBody.spriteRef).setPosition(myBody.x, myBody.y).setVisible(!playerDead);
    myBody.list[0].setVisible(!myBody.shd || playerDead); // วงรีใช้เฉพาะตอนไม่มีเงาจริง
    const go = need.filter(([k]) => !(skillTried[k] > Date.now()));
    if (!go.length) return;
    go.forEach(([k, load]) => { skillTried[k] = Date.now() + 20000; load(); }); // โหลดไม่ขึ้น = ลองใหม่ตอนเปลี่ยนชุดครั้งหน้า
    scene.load.once("complete", () => { if (myBody.isReal) syncSkillArt(); });
    scene.load.start();
  }
  // ให้ภาพตรงกับของที่สวม: ชุดที่ยังไม่มีในเครื่องโหลดก่อนแล้วค่อยสลับ (โหลดไม่ขึ้น = คงภาพเดิม)
  function syncHero() {
    if (!scene || !myBody) return;
    const look = wantedLook();
    if (myBody.look === look && myBody.classId === myChar.classId) return;
    if (scene.textures.exists(look)) { applyLook(look); return; }
    if (heroLoading) return; // โหลดเสร็จแล้วเรียกซ้ำเอง
    heroLoading = look;
    scene.load.once("complete", () => { heroLoading = null; if (scene.textures.exists(look) || wantedLook() !== look) syncHero(); });
    RpgSprites.loadHero(scene, look); scene.load.start();
  }
  // เลือกท่า (ยืน/วิ่ง) ตามทิศ; ถ้ากำลังโจมตีอยู่ไม่แทรก; rate = ปรับความเร็วท่าวิ่งให้ตรงกับความเร็วจริง
  function updateCharAnim(container, moving, d, rate) {
    if (!container.isReal) return;
    container.dir = d;
    const sp = container.spriteRef;
    if (Date.now() < (container.attackUntil || 0)) return;
    const key = `${container.classId}_${moving ? "run" : "idle"}_${d}`;
    if (!sp.scene.anims.exists(key)) return;
    if (!(sp.anims.currentAnim && sp.anims.currentAnim.key === key && sp.anims.isPlaying)) sp.play(key);
    sp.anims.timeScale = moving ? (rate || 1) : 1;
  }
  function placeAt(container, label, gx, gy) {
    const p = toIso(gx, gy);
    container.setPosition(p.x, p.y);
    container.setDepth(isoDepth(gx, gy)); if (container.shd) container.shd.setPosition(p.x + container.spriteRef.x, p.y + container.spriteRef.y);
    if (label) { label.setPosition(p.x, p.y - (container.isReal ? 55 : 40) * SIZE_BOOST); label.setDepth(isoDepth(gx, gy) + 1); }
  }
  function myIsoPos() { return toIso(myX, myY); }

  // ---------- มอนสเตอร์: ยากขึ้นตามระยะจากจุดกลางแมพ ----------
  let monsters = [];
  let fireflies = [];
  let waterSparkles = [];
  let dustMotes = [];
  let mistBlobs = [];
  let fallingLeaves = [];
  let skyColor = { r: 0x0b, g: 0x12, b: 0x20 };
  const treePositions = [], treeFade = [];
  function collidesWithTree(px, py) {
    if (fenceAt(px, py)) return true;
    if (px < GRID_W && py < GRID_H && elevAt(px, py) > 0.56) return true; // ยอดเขาเดินทะลุไม่ได้ (ใช้ช่องเขา) · เฉพาะโลกนอก: elevAt ตัดพิกัดเข้าขอบแผนที่ ห้องในถ้ำ/ปราสาทจะเจอภูเขาผิดๆ
    for (let i = 0; i < treePositions.length; i++) {
      const t = treePositions[i];
      const dx = px - t.x, dy = py - t.y;
      if (dx * dx + dy * dy < t.r * t.r) return true;
    }
    return false;
  }
  function tierAt(gx, gy) {
    const dist = Phaser.Math.Distance.Between(gx, gy, WORLD_CENTER.x, WORLD_CENTER.y);
    return Math.min(5, Math.floor(dist / 8.5));
  }
  // ================= ตารางชนิดมอนสเตอร์ =================
  // mobile: เดินสุ่มรอบจุดเกิดไหม | hpBase/hpPerTier: สูตรเลือด | counterMul: ความแรงตีสวน
  const MONSTER_TYPES = {
    naga:    { mobile: false, scale: 0.55, origin: 0.88, barY: 40, aggro: 2.4, chaseSpeed: 0.016,
                hpBase: 15, hpPerTier: 12, xpBase: 8, xpPerTier: 6, goldBase: 3, goldPerTier: 3, counterMul: 3, barW: 22,
                name: C.monster.naga, burst: 0x4ade80, respawnMs: 6000, killIcon: "⚔️" },
    kumbhan:   { mobile: true, speed: 0.018, radius: 2.4, scale: 0.6, origin: 0.7, barY: 44, aggro: 3.2, chaseSpeed: 0.026,
                hpBase: 30, hpPerTier: 18, xpBase: 12, xpPerTier: 7, goldBase: 8, goldPerTier: 5, counterMul: 4, barW: 26,
                name: C.monster.kumbhan, burst: 0x84cc16, respawnMs: 9000, killIcon: "🪓" },
    pret:   { mobile: true, speed: 0.010, radius: 2.0, scale: 0.7, origin: 0.75, barY: 50, aggro: 3.0, chaseSpeed: 0.014,
                hpBase: 24, hpPerTier: 16, xpBase: 9, xpPerTier: 6, goldBase: 5, goldPerTier: 4, counterMul: 3.5, barW: 26,
                name: C.monster.pret, burst: 0x6b7280, respawnMs: 8000, killIcon: "🧟" },
    hera:   { mobile: true, speed: 0.026, radius: 1.8, scale: 0.4, origin: 0.8, barY: 34, aggro: 3.4, chaseSpeed: 0.034,
                hpBase: 16, hpPerTier: 13, xpBase: 8, xpPerTier: 5, goldBase: 4, goldPerTier: 3, counterMul: 3, barW: 22,
                name: C.monster.hera, burst: 0x6b21a8, respawnMs: 5000, killIcon: "🐉" },
    kochasi: { mobile: true, speed: 0.014, radius: 2.8, scale: 0.92, origin: 0.78, barY: 100, aggro: 3.6, chaseSpeed: 0.02,
                hpBase: 55, hpPerTier: 26, xpBase: 22, xpPerTier: 11, goldBase: 16, goldPerTier: 9, counterMul: 4.5, barW: 30,
                name: C.monster.kochasi, burst: 0x92400e, respawnMs: 14000, killIcon: "🦁" },
  };
  function monAnimKey(m, state) { return `m_${monsterComboKey(m)}_${state}_${m.dir == null ? 2 : m.dir}`; }
  function setMonAnim(m, state) {
    if (!m.gfx || !m.gfx.scene) return;
    const key = monAnimKey(m, state);
    if (!scene.anims.exists(key)) return;
    const a = m.gfx.anims;
    if (a.currentAnim && a.currentAnim.key === key && a.isPlaying) return;
    m.gfx.play(key);
  }
  function faceMonster(m, dxg, dyg) {
    const sv = screenVecFromGrid(dxg, dyg);
    m.dir = compassFromScreen(sv.x, sv.y);
  }
  function monsterTexKey(m) {
    return "mon_" + monsterComboKey(m);
  }
  // ตัวสุ่มแบบมีเมล็ด: ผู้เล่นทุกคนได้มอนสเตอร์ชุดเริ่มต้นและตำแหน่งเกิดใหม่เหมือนกัน (ใช้ซิงก์การตายข้ามเครื่อง)
  function seededRng(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let rnd = Math.random;
  function pickForestKind(tier) {
    const r = rnd();
    if (tier <= 1) return "naga";
    if (tier === 2) return r < 0.72 ? "naga" : "pret";
    return r < 0.45 ? "naga" : r < 0.82 ? "pret" : "kochasi"; // tier 3: มีโอกาสเจอ Kochasi
  }

  const FAR_MUL = { frost: 1.25, wastes: 1.35, abyss: 1.6, deep: 1.5, dune: 1.5, fen: 1.5 }; // ดินแดนไกล: เลือดและดาเมจมอนสเตอร์สูงกว่า
  function spawnMonster(far, at) { // far: false = แดนใน · true = ถิ่นไกลเดิม · "out" = ส่วนต่อขยาย
    let x, y;
    const startBias = !far && !at && rnd() < 0.34; // เกิดในดินแดนเริ่มต้นราว 1/3 เพื่อให้ผู้เล่นใหม่ไม่เจอแต่ของแรง
    if (at) { x = at.x; y = at.y; } // ตำแหน่งกำหนดเอง (ค่ายมอนสเตอร์)
    else do {
      x = startBias ? 2 + rnd() * 32 : 2 + rnd() * ((far === "out" ? GRID_W : far ? MID_W : OLD_W) - 4);
      y = startBias ? 2 + rnd() * 22 : 2 + rnd() * ((far === "out" ? GRID_H : far ? MID_H : OLD_H) - 4);
    } while (Phaser.Math.Distance.Between(x, y, OLD_BOSS.x, OLD_BOSS.y) < 2.5 || poolAt(Math.floor(x + 0.5), Math.floor(y + 0.5)) || isFar(x, y) !== !!far || (far === "out" && x < MID_W && y < MID_H) || elevAt(x, y) > 0.3 || inVillage(x, y, KEEP_OUT)
      || (!far && (Phaser.Math.Distance.Between(x, y, WORLD_CENTER.x, WORLD_CENTER.y) < 6.5 || Phaser.Math.Distance.Between(x, y, SHOP_POS.x, SHOP_POS.y) < 6))); // โซนปลอดภัยรอบจุดเกิดและร้านค้า
    const tier = tierAt(x, y);
    const bio = biomeAt(x, y), spv = tier <= 1 ? 0 : tier === 2 ? 1 : 2;
    const pickW = (list) => { let r = rnd(); for (const [k, w] of list) { if ((r -= w) < 0) return k; } return list[0][0]; };
    let kind, variant = 0;
    if (bio === "snow") kind = "kumbhan";
    else if (bio === "desert") { kind = "hera"; variant = spv; }
    else if (bio === "swamp") { kind = pickW([["naga", 0.4], ["pret", 0.4], ["hera", 0.2]]); variant = spv; }
    else if (bio === "badlands") { kind = pickW([["kumbhan", 0.4], ["kochasi", 0.25], ["pret", 0.2], ["hera", 0.15]]); variant = spv; }
    else if (bio === "volcano") { kind = pickW([["kochasi", 0.45], ["hera", 0.3], ["pret", 0.25]]); variant = spv; }
    else if (bio === "frost") { kind = pickW([["kumbhan", 0.35], ["kochasi", 0.3], ["pret", 0.2], ["hera", 0.15]]); variant = 2; }
    else if (bio === "wastes") { kind = pickW([["pret", 0.45], ["hera", 0.25], ["kochasi", 0.15], ["naga", 0.15]]); variant = spv; }
    else if (bio === "abyss") { kind = pickW([["hera", 0.35], ["kochasi", 0.3], ["pret", 0.25], ["kumbhan", 0.1]]); variant = 1; }
    else kind = pickForestKind(tier);
    if (at && at.kind) kind = at.kind;
    const cfg = MONSTER_TYPES[kind], fmul = FAR_MUL[pocketAt(x, y) || bio];
    const hp = Math.round((cfg.hpBase + tier * cfg.hpPerTier) * (fmul || 1));
    return {
      x, y, homeX: x, homeY: y, hp, maxHp: hp, tier, kind, variant, alive: true, gfx: null, bar: null, respawnAt: 0, far: far || false, mapDmg: fmul,
      patrolOX: x, patrolOY: y, patrolTX: x, patrolTY: y, nextAtk: 0,
    };
  }
  for (let i = 0; i < 175; i++) { rnd = seededRng(8800 + i * 31); const m = spawnMonster(i >= 90); m.sid = i; m.rc = 0; monsters.push(m); }
  for (let i = 175; i < 235; i++) { rnd = seededRng(8800 + i * 31); const m = spawnMonster("out"); m.sid = i; m.rc = 0; monsters.push(m); }
  rnd = Math.random;

  // บอสประจำโซน: เอามอนสเตอร์ของโซนนั้นมาขยายใหญ่ขึ้น เลือดเยอะ รางวัลสูง
  function makeZoneBoss(kind, x, y, tier, variant, title) {
    const cfg = MONSTER_TYPES[kind];
    const hp = Math.round((cfg.hpBase + tier * cfg.hpPerTier) * 6);
    return {
      x, y, homeX: x, homeY: y, hp, maxHp: hp, tier, kind, variant: variant || 0, alive: true, gfx: null, bar: null,
      respawnAt: 0, patrolOX: x, patrolOY: y, patrolTX: x, patrolTY: y, nextAtk: 0, boss: true, title,
    };
  }
  monsters.push(makeZoneBoss("kumbhan", SNOW.x, SNOW.y, 2, 0, "👑 " + C.boss.snow));
  monsters.push(makeZoneBoss("hera", DESERT.x, DESERT.y, 3, 2, "👑 " + C.boss.desert));
  monsters.push(makeZoneBoss("pret", 14, 4, 2, 0, "👑 " + C.boss.north));
  // บอสประจำภูมิภาคใหม่ (นับเควสแยกด้วย bossKey)
  [["naga", 18, 40, 3, "👑 " + C.boss.swamp, "swamp"], ["kumbhan", 54, 12, 4, "👑 " + C.boss.badlands, "badlands"], ["kochasi", 54, 40, 5, "👑 " + C.boss.volcano, "volcano"]]
    .forEach(([kind, x, y, tier, title, key]) => { const b = makeZoneBoss(kind, x, y, tier, 0, title); b.bossKey = key; monsters.push(b); });
  // บอสประจำดินแดนไกล (โลกใหญ่): เลือด/ดาเมจสูงกว่าบอสเดิม
  [["kochasi", 104, 30, 5, "👑 " + C.boss.frost, "frost", 1.3, 1.25], ["pret", 28, 80, 5, "👑 " + C.boss.wastes, "wastes", 1.5, 1.35], ["hera", 100, 74, 5, "👑 " + C.boss.abyss, "abyss", 1.8, 1.6]]
    .forEach(([kind, x, y, tier, title, key, hpm, dmm]) => { const b = makeZoneBoss(kind, x, y, tier, kind === "hera" ? 2 : 0, title); b.bossKey = key; b.maxHp = b.hp = Math.round(b.hp * hpm); b.mapDmg = dmm; monsters.push(b); });

  // ---- รังมอน: ลูกฝูง 4 + หัวหน้าแรร์ 1 ชนิดเดียวกัน เฝ้าหีบหน้ารัง · รังยังอยู่ = ลูกฝูงเกิดใหม่ทีละตัว · สถานะอยู่ในหน่วยความจำ ไม่ลงเซฟ ----
  const worldCamps = []; // จุดหีบของค่ายเดิม 6 จุด ห้ามขยับ (เลือกหีบป่าโดยเว้นรอบจุดนี้)
  {
    const okCamp = (x, y) => [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => !poolAt(Math.floor(x + dx + 0.5), Math.floor(y + dy + 0.5)) && elevAt(x + dx, y + dy) < 0.25)
      && Math.hypot(x - WORLD_CENTER.x, y - WORLD_CENTER.y) > 18 && Math.hypot(x - SHOP_POS.x, y - SHOP_POS.y) > 14 && Phaser.Math.Distance.Between(x, y, OLD_BOSS.x, OLD_BOSS.y) > 10;
    P.pickChestSpots(6, MID_W, MID_H, okCamp, 77011, 18).forEach((c) => worldCamps.push({ x: c.x, y: c.y }));
  }
  const NEST = { back: 1.3, r: 1, reach: 0.6, wake: 4.5, chase: 9, hpMul: 4, bornMs: 12000, backMs: 300000 }; // ช่อง / มิลลิวินาที
  // [ชนิด, x, y] = จุดหีบ ตัวรังอยู่เยื้องไปทางเหนือ · จุดที่ทับค่ายเดิมใช้พิกัดค่ายเดิม
  const nests = [
    ["naga", 27, 9], ["kumbhan", 23, 17], ["hera", 32, 23], ["naga", 11.5, 42.1], ["pret", 30, 38], ["kumbhan", 48, 19], ["kochasi", 64, 8], ["kochasi", 62, 32], ["hera", 44, 42],
    ["kumbhan", 80.3, 28.8], ["kochasi", 110, 12], ["pret", 21.6, 66.3], ["hera", 14, 86], ["hera", 73.6, 52.2], ["kochasi", 78.9, 71.5], ["pret", 112, 58],
    ["naga", 136, 12], ["kochasi", 148, 28], ["hera", 142, 72], ["naga", 38, 106], ["pret", 66, 108], ["kochasi", 112, 106],
  ].map(([kind, x, y], ni) => {
    const old = worldCamps.find((c) => Math.hypot(c.x - x, c.y - y) < 1); if (old) { x = old.x; y = old.y; }
    const n = { kind, cx: x, cy: y, x: x - NEST.back, y: y - NEST.back, tier: tierAt(x, y), mons: [], alive: true, backAt: 0, nextBorn: 0, hitAt: 0 };
    for (let k = 0; k < 5; k++) {
      const rr = k === 4 ? 1.1 : 2.4, spots = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6].flatMap((t) => [0, 1.2].map((far) => { const a = [-1.2, -0.15, 1.7, 2.75, Math.PI / 4][k] + t; return { x: x + Math.cos(a) * (rr + far), y: y + Math.sin(a) * (rr + far), kind }; })); // ล้อมหีบ เว้นฝั่งตัวรัง · k=4 หัวหน้ายืนหน้าหีบ
      const m = spawnMonster(isFar(x, y), spots.find((q) => [0, 1].every((a) => [0, 1].every((b) => !poolAt(Math.floor(q.x) + a, Math.floor(q.y) + b))) && elevAt(q.x, q.y) < 0.4) || spots[0]);
      m.fixed = true; m.camp = ni; m.nest = n; if (k === 4) m.campLeader = true;
      monsters.push(m); n.mons.push(m);
    }
    const cfg = MONSTER_TYPES[kind];
    n.maxHp = n.hp = Math.round((cfg.hpBase + n.tier * cfg.hpPerTier) * (FAR_MUL[pocketAt(x, y) || biomeAt(x, y)] || 1) * NEST.hpMul);
    treePositions.push({ x: n.x, y: n.y, r: NEST.r });
    return n;
  });
  function onNest(x, y) { return nests.some((n) => Math.hypot(n.cx - x, n.cy - y) < 2.8 || Math.hypot(n.x - x, n.y - y) < 2.4); }

  // ---- ภาพของบอสโลก (RpgSprites.BOSS): โหลดเมื่อเดินเข้าใกล้ คืนหน่วยความจำเมื่ออยู่ไกล ระหว่างนั้นใช้ภาพมอนธรรมดาของชนิดนั้น ----
  const BOSS_NEAR = 18, BOSS_FAR = 30; // ช่อง
  [["snow", SNOW], ["desert", DESERT], ["north", { x: 14, y: 4 }], ["swamp"], ["badlands"], ["volcano"], ["frost"], ["wastes"], ["abyss"]].forEach(([key, at]) => {
    const b = monsters.find((m) => m.boss && (at ? !m.bossKey && m.homeX === at.x && m.homeY === at.y : m.bossKey === key));
    if (b && RpgSprites.BOSS["boss_" + key]) b.art = "boss_" + key;
  });
  const worldBosses = monsters.filter((m) => m.art);
  let bossArtAt = 0;
  function monCfg(m) { return m.artOn ? Object.assign({}, MONSTER_TYPES[m.kind], RpgSprites.BOSS[m.art]) : MONSTER_TYPES[m.kind]; }
  function setBossArt(m, on) {
    if (!!m.artOn === on) return;
    m.artOn = on; const cfg = monCfg(m);
    m.baseScale = cfg.scale * 1.6 * SIZE_BOOST; m.barY0 = cfg.barY * SIZE_BOOST * 1.55;
    if (!m.gfx || !m.gfx.scene) return;
    m.gfx.stop().setTexture(monsterTexKey(m), RpgSprites.monFrames(monsterComboKey(m), m.alive ? "idle" : "die", m.dir == null ? 2 : m.dir).slice(m.alive ? 0 : -1)[0]).setOrigin(0.5, cfg.origin).setScale(m.baseScale);
    if (m.shd) { m.shd.destroy(); m.shd = monShadow(scene, m, cfg, toIso(m.x, m.y)); if (m.shd) m.shd.setVisible(m.gfx.visible); }
    if (m.alive) setMonAnim(m, "idle");
  }
  // แผ่นท่าใหญ่ของบอสในปราสาทกับถ้ำ: อยู่เฉพาะตอนอยู่ชั้นนั้น
  let areaFx = "", areaFxTry = 0;
  function syncAreaFx(now) {
    const set = RpgFx.AREA[currentArea.id] || "";
    if (areaFx && areaFx !== set) { if (scene.textures.exists("fx_" + areaFx) && !worldBosses.some((m) => m.artOn && m.art === areaFx)) scene.textures.remove("fx_" + areaFx); areaFx = ""; areaFxTry = 0; }
    if (!set || areaFx || now < areaFxTry) return;
    if (scene.textures.exists("fx_" + set)) { areaFx = set; return; }
    areaFxTry = now + 20000; RpgFx.load(scene, set); scene.load.once("complete", () => { areaFxTry = 0; }); scene.load.start();
  }
  function syncBossArt(now) {
    if (now < bossArtAt) return; bossArtAt = now + 400; syncAreaFx(now);
    for (const m of worldBosses) {
      const key = "mon_" + m.art, d = currentArea.id === "world" ? Math.hypot(m.x - myX, m.y - myY) : Infinity, busy = m.telegraphing || now < (m.animLock || 0) && m.alive;
      if (d < BOSS_NEAR && !m.artOn && !m.artLoading) {
        if (scene.textures.exists(key)) { if (!busy) { makeMonAnims(scene, m.art); setBossArt(m, true); } continue; }
        if (m.artTry > now) continue;
        m.artLoading = true; m.artTry = now + 20000; // โหลดไม่ขึ้น = ลองใหม่ใน 20 วินาที
        scene.load.once("complete", () => { m.artLoading = false; });
        RpgSprites.loadBoss(scene, m.art); if (RpgFx.SETS.includes(m.art) && !scene.textures.exists("fx_" + m.art)) RpgFx.load(scene, m.art); scene.load.start();
      } else if (d > BOSS_FAR && m.artOn && now > (m.atkUntil || 0) + 3000) { // ภาพของท่าสุดท้ายจบก่อนจึงคืนหน่วยความจำ
        setBossArt(m, false);
        for (let dir = 0; dir < 8; dir++) for (const st of ["idle", "walk", "atk", "die", "wind"]) scene.anims.remove(`m_${m.art}_${st}_${dir}`);
        scene.textures.remove(key); if (m.art !== areaFx && scene.textures.exists("fx_" + m.art)) scene.textures.remove("fx_" + m.art); // ชั้นปราสาท/ถ้ำที่ยืมแผ่นนี้อยู่คืนเอง
      }
    }
  }

  // มอนสเตอร์ในปราสาท: ระดับ 3 เลือดเพิ่ม 30% เกิดใหม่ที่เดิมทุก 45 วินาที (บอสห้อง 90 วินาที)
  function makeDungeonMonster(def, kind, rx, ry, sv) {
    const cfg = MONSTER_TYPES[kind], tier = 3;
    const hp = Math.round((cfg.hpBase + tier * cfg.hpPerTier) * (def.hpMul || 1.3));
    const x = def.ox + rx, y = def.oy + ry;
    return { x, y, homeX: x, homeY: y, hp, maxHp: hp, tier, kind, variant: sv || 0, alive: true, gfx: null, bar: null, respawnAt: 0,
      patrolOX: x, patrolOY: y, patrolTX: x, patrolTY: y, nextAtk: 0, area: def.id, fixed: true, dungeon: true, cave: !!def.caveFloor };
  }
  [...DUNGEON_DEFS, ...CAVE_DEFS, MAP_DEF].forEach((def) => {
    def.mons.forEach(([kind, rx, ry, sv]) => monsters.push(makeDungeonMonster(def, kind, rx, ry, sv)));
    if (def.boss) {
      const [kind, rx, ry, title, bsv] = def.boss;
      const b = makeZoneBoss(kind, def.ox + rx, def.oy + ry, 3, bsv || 0, title);
      b.area = def.id; b.fixed = true; b.dungeon = true; b.cave = !!def.caveFloor;
      monsters.push(b);
    }
  });

  monsters.forEach((m) => { if (m.area === "mp1") m.map = true; });

  // NPC ทุกคน: เรนเดอร์จากโมเดลชุดเดียวกับผู้เล่น 8 ทิศ หายใจเบาๆ (เงาวาดรวมในเฟรม) และหันหน้าเข้าหาผู้เล่น
  const npcSprites = [];
  const NPC_SIGHT = 7, NPC_HIT = new Phaser.Geom.Rectangle(72, 52, 96, 140); // ระยะที่หันตามผู้เล่น (ช่อง) · จุดกดเฉพาะตัว ไม่รวมที่ว่างในเฟรม
  function npcPose(sc, key, d) { // ท่ายืนทิศ d (0=ขวา 2=ลง 4=ซ้าย 6=ขึ้น)
    const k = `${key}_${d}`;
    if (!sc.anims.exists(k)) sc.anims.create({ key: k, frames: Array.from({ length: 4 }, (_, i) => ({ key: "npc", frame: `${key}_idle_${d}_${i}` })), frameRate: 3, repeat: -1 });
    return k;
  }
  function makeNpcSprite(sc, key, x, y, depth, area) {
    const real = sc.textures.get("npc").has(key + "_idle_2_0"); // ชีทโหลดไม่ขึ้น = ไม่มีภาพ แต่ยังคุยได้
    const spr = sc.add.sprite(x, y, "npc", real ? key + "_idle_2_0" : undefined).setOrigin(0.5, RpgSprites.HERO.origin).setScale(RpgSprites.HERO.scale).setDepth(depth).setVisible(real);
    if (real) spr.play({ key: npcPose(sc, key, 2), startFrame: npcSprites.length % 4 });
    const mark = sc.add.text(x, y - (area === "world" ? 58 : 72), "!", { fontSize: "20px", color: "#ffd23f", fontStyle: "bold", stroke: "#000000", strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(90000).setVisible(false);
    spr.setInteractive({ hitArea: NPC_HIT, hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    npcSprites.push({ spr, area, key, mark, d: real ? 2 : -1 });
    return spr;
  }
  let lastMarks = 0;
  function updateNpcMarks(nowMs) { // "!" เหนือหัว NPC ที่มีเรื่องใหม่
    if (nowMs - lastMarks < 400) return;
    lastMarks = nowMs; const st = storyState(), ctx = storyCtx();
    for (const n of npcSprites) n.mark.setVisible(n.area === currentArea.id && window.RpgStory.hasNews(n.key, st, ctx));
  }
  function updateNpcFacing() {
    const p = toIso(myX, myY);
    for (const n of npcSprites) {
      if (n.area !== currentArea.id || n.d < 0) continue;
      const vx = p.x - n.spr.x, vy = (p.y - n.spr.y) * 2, d = Math.hypot(vx, vy) < NPC_SIGHT * TILE_W / 2 ? compassFromScreen(vx, vy / 2) : 2;
      if (d !== n.d) { n.d = d; n.spr.play({ key: npcPose(n.spr.scene, n.key, d), startFrame: n.spr.anims.currentFrame ? n.spr.anims.currentFrame.index - 1 : 0 }); }
    }
  }

  // เงา: วาดจากโมเดลจริงถ้ามีชีท ไม่มี = วงรี · m.shdReal = เงาจากโมเดล (วางตรงจุดเท้า) วงรีเยื้อง 4,1
  function monShadow(sc, m, cfg, p) {
    const key = RpgSprites.monShade(monsterComboKey(m)); m.shdReal = RpgSprites.hasShade(sc, key);
    if (m.shdReal) return RpgSprites.shade(sc, key, m.gfx).setPosition(p.x, p.y);
    if (!m.inWorld) return null;
    const w = cfg.shadow ? cfg.shadow * m.baseScale / cfg.scale : 0;
    return sc.add.ellipse(p.x + 4, p.y + 1, Math.max(18, w || m.gfx.displayWidth * 0.55), Math.max(7, w ? w * 0.36 : m.gfx.displayWidth * 0.2), worldShadowColor(m.x, m.y), 0.36).setDepth(-18800);
  }
  // ช่วงขารับแสงสะท้อนจากพื้นที่ยืน (ไล่จากบนลงล่างของภาพ)
  // สีฝุ่นกับสีเศษหญ้า/ดินของพื้นตรงนั้น (เอฟเฟกต์ใช้ให้เป็นเนื้อเดียวกับพื้น)
  function groundDust(x, y) { const c = currentArea.id === "world" ? groundColor(Math.round(x), Math.round(y)) : 0x8a7a64; return { soil: mixc(mixc(c, 0xc8a878, 0.55), 0xffffff, 0.42), turf: mixc(c, 0xfff2b0, 0.3) }; }
  function footTint(x, y) { return shadec(worldTint(x, y, 0.6), 0.74); }
  function monTint(m) { if (m.baseTint == null) m.gfx.clearTint(); else m.gfx.setTint(m.baseTint, m.baseTint, m.footTint, m.footTint); }
  function heroTint() {
    const sp = myBody.spriteRef; if (heroTint.hurt > Date.now()) return;
    if (currentArea.id !== "world") { sp.clearTint(); return; }
    const cell = Math.round(myX) + "," + Math.round(myY);
    if (cell !== heroTint.cell) { heroTint.cell = cell; heroTint.top = worldTint(myX, myY, 0.12); heroTint.low = footTint(myX, myY); }
    sp.setTint(heroTint.top, heroTint.top, heroTint.low, heroTint.low);
  }
  function spawnMonsterGfx(sc, m) {
    const p = toIso(m.x, m.y);
    const cfg = monCfg(m);
    const key = monsterTexKey(m);
    const big = m.boss ? 1.6 : 1;
    m.baseScale = cfg.scale * big * SIZE_BOOST; m.barY0 = cfg.barY * SIZE_BOOST * (m.boss ? 1.55 : 1); m.barW0 = cfg.barW * (m.boss ? 1.7 : 1);
    applyMonsterRarity(m);
    m.nap = false; m.gfx = sc.add.sprite(p.x, p.y, key, 0).setOrigin(0.5, cfg.origin).setScale(m.baseScale).setDepth(isoDepth(m.x, m.y));
    if (m.dir == null) m.dir = 2;
    m.inWorld = m.area == null || m.area === "world";
    if (m.inWorld) {
      m.baseTint = worldTint(m.x, m.y, cfg.shadow ? 0.2 : 0.5); m.footTint = footTint(m.x, m.y); monTint(m);
    }
    m.shd = monShadow(sc, m, cfg, p);
    setMonAnim(m, "idle");
    m.bar = sc.add.rectangle(p.x, p.y - m.barY0, m.barW0, m.boss ? 6 : 4, m.boss ? 0xfacc15 : TIER_COLORS[m.tier]).setDepth(isoDepth(m.x, m.y) + 1);
    if (m.boss) {
      m.ring = sc.add.ellipse(p.x, p.y, 58, 22, 0xfacc15, 0.28).setStrokeStyle(2, 0xfacc15, 0.9).setDepth(isoDepth(m.x, m.y) - 1);
      sc.tweens.add({ targets: m.ring, scaleX: 1.2, scaleY: 1.2, alpha: 0.12, duration: 900, yoyo: true, repeat: -1 });
      m.nameTag = sc.add.text(p.x, p.y - m.barY0 - 12, m.title, { fontSize: "12px", color: "#fde68a", fontStyle: "bold", stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5).setDepth(isoDepth(m.x, m.y) + 2);
    }
    decorateRarityMonster(sc, m, p);
  }
  function respawnMonster(m) {
    if (m.echo) { m.maxHp = m.echo; m.echo = 0; }
    if (m.boss || m.fixed) {
      m.x = m.homeX; m.y = m.homeY; m.hp = m.maxHp; m.alive = true;
      m.patrolOX = m.homeX; m.patrolOY = m.homeY; m.patrolTX = m.homeX; m.patrolTY = m.homeY;
    } else {
      if (m.sid != null) { m.rc = (m.rc || 0) + 1; rnd = seededRng(m.sid * 7919 + m.rc * 104729 + 99); }
      if (m.tier0 == null) m.tier0 = m.tier; // เกิดใหม่ในขั้นเดิม ไม่งั้นมอนง่ายหมดโลกเมื่อเลเวลขึ้นช้า
      let fresh = spawnMonster(m.far); for (let i = 0; i < 60 && fresh.tier !== m.tier0; i++) fresh = spawnMonster(m.far);
      rnd = Math.random;
      m.x = fresh.x; m.y = fresh.y; m.homeX = fresh.x; m.homeY = fresh.y; m.hp = fresh.maxHp; m.maxHp = fresh.maxHp; m.tier = fresh.tier;
      m.kind = fresh.kind; m.variant = fresh.variant; m.mapDmg = fresh.mapDmg; m.alive = true;
      m.patrolOX = fresh.x; m.patrolOY = fresh.y; m.patrolTX = fresh.x; m.patrolTY = fresh.y;
    }
    m.nextAtk = 0; m.animLock = 0; m.atkUntil = 0; m.stunUntil = 0; m.wasStunned = false; m.telegraphing = false; m.fled = false; m.fleeUntil = 0; m.engaged = false; m.spoke = false; m.alertUntil = 0; m.enraged = false; m.trialVoid = false; gearResetAil(m);
    if (m.baseMaxHp) { if (m.boss || m.fixed) m.maxHp = m.baseMaxHp; m.baseMaxHp = null; }
    if (m.sbar) { m.sbar.destroy(); m.sbar = null; }
    // สร้างกราฟิกใหม่เสมอ (ง่ายและปลอดภัยกว่าพยายามใช้ร่วมกันข้ามชนิด เพราะแต่ละชนิดขนาด/origin ไม่เท่ากัน)
    m.gfx.destroy(); m.bar.destroy(); if (m.shd) { m.shd.destroy(); m.shd = null; }
    if (m.ring) { scene.tweens.killTweensOf(m.ring); m.ring.destroy(); m.ring = null; }
    if (m.nameTag) { m.nameTag.destroy(); m.nameTag = null; }
    spawnMonsterGfx(scene, m); if (m.boss) syncEcho();
  }

  // ================= ดันเจี้ยนปราสาท: ระบบพื้นที่ / พอร์ทัล / หีบ / กำแพง =================
  let transitioning = false;
  function uiLocked() { return pauses.size > 0 || playerDead || transitioning || !!rg || worldStopped(); }
  // หน้าต่างใดเปิดอยู่ = โลกหยุด (แผงอยู่ในฉากเดียวกับเกม จึงใช้ scene.pause() ไม่ได้ ปุ่มในแผงจะกดไม่ติด)
  function worldStopped() { return gearOpen || sheetOpen || !!(uiPanelDim && uiPanelDim.visible) || !!(touchUi && hud.big); }
  function actLockUntil() { return Math.max(rollUntil, pAil.frozenUntil || 0); } // กลิ้ง/ถูกแช่แข็ง: ล็อกตามเวลา ปุ่มที่กดช่วงท้ายถูกจำไว้
  function controlsLocked() { return uiLocked() || Date.now() < actLockUntil(); }
  // ---- จำปุ่มล่วงหน้า: เก็บคำสั่งเดียว อันใหม่ทับอันเก่า ทำงานในเฟรมแรกที่พร้อม (update) ----
  let queued = null;
  function pressAhead(wait, run) {
    if (wait > FEEL.BUFFER_MS) return false;
    queued = { at: Date.now() + wait, run };
    return true;
  }
  // ทิศที่กำลังกดเดินบนจอ (ยาว 1) ไม่สนว่าล็อกอยู่ไหม
  function moveInput() {
    let x = 0, y = 0;
    if (cursors.left.isDown || keys.A.isDown) x -= 1;
    if (cursors.right.isDown || keys.D.isDown) x += 1;
    if (cursors.up.isDown || keys.W.isDown) y -= 1;
    if (cursors.down.isDown || keys.S.isDown) y += 1;
    if (touchUi) { const j = touchUi.vector(); if (j.x || j.y) { x = j.x; y = j.y; } }
    const l = Math.hypot(x, y);
    return l ? { on: true, x: x / l, y: y / l } : { on: false, x: 0, y: 0 };
  }
  const areaWalls = {};
  const interactables = [];
  function nearestInteractable() {
    let best = null, bd = 1e9;
    for (const it of interactables) {
      if (it.area !== currentArea.id) continue;
      if (it.disabled && it.disabled()) continue;
      const d = Math.hypot(myX - it.x, myY - it.y);
      if (d < it.r && d < bd) { best = it; bd = d; }
    }
    return best;
  }
  function talkLabel(name) { return RT("m.talkTo", { name: name.split(" · ")[0] }); } // ชื่ออย่างเดียว ป้ายจะได้ไม่ล้นจอ
  function interact() {
    if (controlsLocked()) return;
    const it = nearestInteractable();
    if (it) { sfx.open(); it.action(); }
  }
  function applyAreaCamera() {
    const cam = scene.cameras.main;
    if (currentArea.id === "world") cam.setBounds(0, 0, TEX_W, TEX_H);
    else cam.setBounds(currentArea.cam.x, currentArea.cam.y, currentArea.cam.w, currentArea.cam.h);
  }
  // เปลี่ยนพื้นที่: จอดำ -> ย้ายตัว -> จอสว่าง
  function enterArea(areaId, x, y) {
    if (transitioning || playerDead) return;
    transitioning = true;
    scene.tweens.add({ targets: uiFade, alpha: 1, duration: 240, onComplete: () => {
      currentArea = AREAS[areaId]; if (areaId !== "mp1") mapRun = null; myX = x; myY = y; velX = 0; velY = 0; camOffX = 0; camOffY = 0;
      applyAreaCamera();
      const p = toIso(x, y);
      scene.cameras.main.centerOn(p.x, p.y - 20);
      if (currentArea.floor && currentArea.floor > (myChar.dungeonBest || 0)) saveChar({ dungeonBest: currentArea.floor });
      if (currentArea.caveFloor && currentArea.caveFloor > (myChar.caveBest || 0)) saveChar({ caveBest: currentArea.caveFloor });
      toast(areaId === "world" ? RT("m.backToWorld") : currentArea.isMap ? RT("m.enterMap", { p1: currentArea.name, p2: mapRun ? mapRun.way.tier : "?" }) : currentArea.caveFloor ? RT("m.enterCave", { p1: currentArea.name, p2: currentArea.caveFloor }) : currentArea.floor ? RT("m.enterKeep", { p1: currentArea.name, p2: currentArea.floor }) : `🏠 ${currentArea.name}`);
      flushSave();
      scene.tweens.add({ targets: uiFade, alpha: 0, duration: 320, onComplete: () => {
        transitioning = false;
        // ถึงถ้ำชั้น 2 ครั้งแรก: ได้ยินเสียง · ตั้งธงตั้งแต่บทเปิด ปิดหน้าต่างเองก็ไม่เล่นซ้ำ
        if (areaId === "c2" && !uiLocked() && openStoryDialogue("cave_deep")) saveChar({ story: window.RpgStory.applyFlags(storyState(), ["core_near"]) });
      } });
    } });
  }

  function makeBoxTexture(sc, key, o) {
    const hw = o.hw, hh = o.hh, H = o.H, W = hw * 2 + 2, T = hh * 2 + H + 2, cx = hw + 1, cyT = 1 + hh;
    if (sc.textures.exists(key)) return;
    const g = sc.add.graphics();
    g.fillStyle(o.left, 1); g.beginPath(); g.moveTo(cx - hw, cyT); g.lineTo(cx, cyT + hh); g.lineTo(cx, cyT + hh + H); g.lineTo(cx - hw, cyT + H); g.closePath(); g.fillPath();
    g.fillStyle(o.right, 1); g.beginPath(); g.moveTo(cx + hw, cyT); g.lineTo(cx, cyT + hh); g.lineTo(cx, cyT + hh + H); g.lineTo(cx + hw, cyT + H); g.closePath(); g.fillPath();
    g.fillStyle(o.top, 1); g.beginPath(); g.moveTo(cx, cyT - hh); g.lineTo(cx + hw, cyT); g.lineTo(cx, cyT + hh); g.lineTo(cx - hw, cyT); g.closePath(); g.fillPath();
    g.lineStyle(1, o.line, 0.85);
    const rows = Math.max(2, Math.round(H / 11));
    for (let k = 1; k < rows; k++) { const y = cyT + (H * k) / rows; g.lineBetween(cx - hw, y, cx, y + hh); g.lineBetween(cx + hw, y, cx, y + hh); }
    g.lineStyle(1.5, o.edge, 1);
    g.beginPath(); g.moveTo(cx, cyT - hh); g.lineTo(cx + hw, cyT); g.lineTo(cx, cyT + hh); g.lineTo(cx - hw, cyT); g.closePath(); g.strokePath();
    g.lineBetween(cx, cyT + hh, cx, cyT + hh + H); g.lineBetween(cx - hw, cyT, cx - hw, cyT + H); g.lineBetween(cx + hw, cyT, cx + hw, cyT + H);
    g.generateTexture(key, W, T); g.destroy();
  }
  function buildDungeonTextures(sc) {
    makeBoxTexture(sc, "dg_wall", { hw: 32, hh: 16, H: 34, top: 0x6a6f85, left: 0x484c63, right: 0x353850, line: 0x2a2d40, edge: 0x1f2133 });
    makeBoxTexture(sc, "dg_pillar", { hw: 14, hh: 7, H: 54, top: 0x8a8da4, left: 0x5a5d78, right: 0x41435d, line: 0x32344a, edge: 0x23253a });
    if (!sc.textures.exists("dg_chest")) {
      const g = sc.add.graphics();
      g.fillStyle(0x7c4a21, 1); g.fillRoundedRect(2, 12, 28, 15, 3);
      g.fillStyle(0x8f5a2b, 1); g.fillRoundedRect(2, 4, 28, 11, 5);
      g.fillStyle(0xfacc15, 1); g.fillRect(2, 15, 28, 3); g.fillRect(14, 4, 4, 23);
      g.fillStyle(0xfde047, 1); g.fillRect(13, 16, 6, 6);
      g.lineStyle(1.5, 0x3b2410, 1); g.strokeRoundedRect(2, 4, 28, 23, 4);
      g.generateTexture("dg_chest", 32, 29); g.destroy();
    }
  }
  const DG_WALL_ORIGIN = { dg_wall: [0.5, 51 / 68], dg_pillar: [0.5, 62 / 70] };

  function bakeAreaFloor(sc, def) {
    const x0 = def.ox - 1, x1 = def.ox + def.w, y0 = def.oy - 1, y1 = def.oy + def.h;
    const pTL = toIso(x0, y0), pBR = toIso(x1, y1), pL = toIso(x0, y1), pR = toIso(x1, y0);
    const minX = pL.x - 36, maxX = pR.x + 36, minY = pTL.y - 90, maxY = pBR.y + 40;
    const W = Math.ceil(maxX - minX), H = Math.ceil(maxY - minY);
    def.cam = { x: minX, y: minY, w: W, h: H };
    const key = "floor_" + def.id;
    if (!sc.textures.exists(key)) {
      const g = sc.add.graphics();
      const rnd = (a, b) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
      const colors = { crypt: [0x3a3b4c, 0x34354a, 0x23243a], armory: [0x4a4034, 0x42392f, 0x2d261e], throne: [0x3b2f4a, 0x35294a, 0x241a34], wood: [0x8a6234, 0x805a2f, 0x4a3318], cave: [0x2a3350, 0x252d48, 0x161c33] }[def.theme];
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const p = toIso(gx, gy), qx = p.x - minX, qy = p.y - minY;
          const rx = gx - def.ox, ry = gy - def.oy;
          let col = ((gx + gy) & 1) ? colors[0] : colors[1];
          if (def.theme === "throne" && ry <= 5 && rx >= 7 && rx <= 15 && ry >= 0) col = 0x5a4a78;
          const isRock = !!def.open && rx >= 0 && rx < def.w && ry >= 0 && ry < def.h && !def.open[ry][rx];
          if (isRock) col = 0x0b0f1f;
          g.fillStyle(col, 1); g.lineStyle(1, colors[2], 1);
          g.beginPath(); g.moveTo(qx, qy - 16); g.lineTo(qx + 32, qy); g.lineTo(qx, qy + 16); g.lineTo(qx - 32, qy); g.closePath(); g.fillPath(); g.strokePath();
          if (isRock) continue;
          const carpet = (def.theme === "armory" && rx >= 9 && rx <= 12) || (def.theme === "throne" && rx >= 10 && rx <= 12);
          if (carpet && ry >= 0 && ry < def.h) {
            g.fillStyle(def.theme === "throne" ? 0x8b1a1a : 0x7f1d1d, 0.88);
            g.beginPath(); g.moveTo(qx, qy - 15); g.lineTo(qx + 30, qy); g.lineTo(qx, qy + 15); g.lineTo(qx - 30, qy); g.closePath(); g.fillPath();
            g.lineStyle(1, 0xfacc15, 0.35); g.strokePath();
          }
          const r = rnd(gx, gy);
          if (def.theme === "cave") {
            if (r < 0.1) {
              const gxp = qx + (r - 0.05) * 160, gyp = qy + (r - 0.05) * 40;
              g.fillStyle(r < 0.05 ? 0x7dd3fc : 0xa78bfa, 0.75);
              g.beginPath(); g.moveTo(gxp, gyp - 5); g.lineTo(gxp + 3, gyp); g.lineTo(gxp, gyp + 5); g.lineTo(gxp - 3, gyp); g.closePath(); g.fillPath();
            }
          } else if (def.theme === "crypt") {
            if (r < 0.07) { g.fillStyle(0x5b1f2a, 0.45); g.fillEllipse(qx + (r - 0.03) * 200, qy, 18, 8); }
            else if (r < 0.12) { g.lineStyle(2, 0xcbd5e1, 0.6); g.lineBetween(qx - 7, qy - 2, qx + 5, qy + 3); g.lineBetween(qx - 5, qy + 3, qx + 7, qy - 3); }
            else if (r < 0.17) { g.lineStyle(1, 0x15162a, 0.9); g.lineBetween(qx - 10, qy - 4, qx + 2, qy + 2); g.lineBetween(qx + 2, qy + 2, qx + 9, qy - 1); }
          } else if (r < 0.06) {
            g.lineStyle(1, 0x15162a, 0.7); g.lineBetween(qx - 9, qy - 3, qx + 4, qy + 3);
          }
          if (gx < def.ox || gx >= def.ox + def.w || gy < def.oy || gy >= def.oy + def.h) { g.fillStyle(0x000000, 0.35); g.beginPath(); g.moveTo(qx, qy - 16); g.lineTo(qx + 32, qy); g.lineTo(qx, qy + 16); g.lineTo(qx - 32, qy); g.closePath(); g.fillPath(); }
        }
      }
      g.generateTexture(key, W, H); g.destroy();
    }
    return sc.add.image(minX, minY, key).setOrigin(0, 0).setDepth(-20000);
  }
  // แสงเรืองขอบนุ่ม (ไล่เฉดวงกลม) แทนแผ่นวงกลมทึบที่เห็นขอบแข็ง
  function softGlow(sc, x, y, r, color, a, loA, mul, dur) {
    if (!sc.textures.exists("glow_soft")) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 96; const c = cv.getContext("2d"), g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.5)"); g.addColorStop(0.65, "rgba(255,255,255,0.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.fillRect(0, 0, 96, 96); sc.textures.addCanvas("glow_soft", cv);
    }
    const base = (r * 2.6) / 96, im = sc.add.image(x, y, "glow_soft").setScale(base).setTint(color).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD).setDepth(99100);
    sc.tweens.add({ targets: im, alpha: loA, scale: base * mul, duration: dur, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    return im;
  }
  function addTorchGlow(sc, x, y) {
    softGlow(sc, x, y, 26, 0xffb347, 0.6, 0.28, 1.25, 600 + Math.random() * 400);
    const core = sc.add.circle(x, y, 5, 0xffe9a8, 0.95).setDepth(99101);
    sc.tweens.add({ targets: core, alpha: 0.5, duration: 280 + Math.random() * 250, yoyo: true, repeat: -1 });
  }
  // เสาคบไฟ (Blender): เสา + เปลวไฟไหว + แสงนุ่ม · คืน false ถ้าไม่มีภาพ
  function torchPost(sc, p, depth) {
    const post = RpgSprites.prop(sc, "way", "torch", p.x, p.y), fy = p.y - 39; if (!post) return false; // ปากกระถางสูง 1.5 ม.
    post.setDepth(depth); RpgSprites.propShadow(sc, "way", "torch", p.x, p.y);
    const fire = RpgSprites.prop(sc, "way", "flame", p.x, fy).setDepth(depth + 0.01), s = fire.scaleX;
    sc.tweens.add({ targets: fire, scaleY: s * 1.22, scaleX: s * 0.9, duration: 170 + Math.random() * 120, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    softGlow(sc, p.x, fy - 6, 20, 0xffa040, 0.42, 0.22, 1.25, 600 + Math.random() * 400);
    return true;
  }
  function makeMarker(sc, pos, color, emoji, label) {
    const p = toIso(pos.x, pos.y), depth = isoDepth(pos.x, pos.y);
    const glow = sc.add.ellipse(p.x, p.y, 70, 28, color, 0.22).setStrokeStyle(2, color, 0.9).setDepth(depth - 1);
    sc.tweens.add({ targets: glow, scaleX: 1.25, scaleY: 1.25, alpha: 0.1, duration: 1000, yoyo: true, repeat: -1 });
    const icon = sc.add.text(p.x, p.y - 16, emoji, { fontSize: "24px" }).setOrigin(0.5).setDepth(depth + 2);
    sc.tweens.add({ targets: icon, y: p.y - 22, duration: 800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    sc.add.text(p.x, p.y + 18, label, { fontSize: "11px", color: "#e2e8f0", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(depth + 2);
    return icon;
  }
  // ทางเข้า/พอร์ทัล: ไม่วาดวงกลมหรือไอคอนบนฉาก (ฉากสะอาด) แค่เดินเข้าใกล้แล้วจะมีป้าย [F] ขึ้นให้กดเข้า (แตะป้ายได้บนมือถือ)
  // จุดทางเข้ายังเห็นเป็นสี่เหลี่ยมสีส้มบนมินิแมป
  function addPortal(sc, areaId, pos, emoji, label, color, action) {
    interactables.push({ area: areaId, x: pos.x, y: pos.y, r: 2.2, label, action, portal: true });
  }
  let town = null; // การขยับของสิ่งปลูกสร้าง (rpg-town.js) · ภาพอย่างเดียว
  const alive = (o, name) => (town ? town.add(o, name) : o);
  // ของในหมู่บ้านและทั่วแมพ (ชุด town) วางพร้อมเงา · ไม่มีระยะชนของตัวเอง
  function townProp(sc, name, gx, gy, flip) {
    const p = toIso(gx, gy), o = RpgSprites.prop(sc, "town", name, p.x, p.y, 1, flip);
    if (o && !flip) RpgSprites.propShadow(sc, "town", name, p.x, p.y);
    return o && alive(o.setDepth(isoDepth(gx, gy)), name);
  }
  // หีบ: ภาพปั้นเปิดฝาได้ · แผ่นภาพโหลดไม่ขึ้น = หีบวาดด้วยโค้ดเดิม เปิดแล้วหม่นลง
  function chestSprite(sc, gx, gy) {
    const p = toIso(gx, gy), art = RpgSprites.prop(sc, "town", "chest", p.x, p.y);
    if (art) art.shade = RpgSprites.propShadow(sc, "town", "chest", p.x, p.y);
    return (art || sc.add.image(p.x, p.y + 8, "dg_chest").setOrigin(0.5, 1)).setDepth(isoDepth(gx, gy));
  }
  function chestLid(spr, open) {
    if (!spr || !spr.scene) return;
    if (!RpgSprites.hasProp(spr.scene, "town", "chest_open") || spr.texture.key !== "env_town") { if (open) spr.setTint(0x666666); else spr.clearTint(); return; }
    const name = open ? "chest_open" : "chest", o = spr.texture.customData.origin;
    spr.setFrame(name).setOrigin(...o[name]);
    if (spr.shade) spr.shade.setFrame(name + "_s").setOrigin(...o[name + "_s"]);
  }
  function openChest(ch) {
    if (ch.opened && Date.now() < ch.reopenAt) return;
    ch.opened = true; ch.reopenAt = Date.now() + 300000;
    try { sfx.chest(); } catch (e) { /* ข้าม */ }
    chestLid(ch.spr, true);
    const f = ch.floor, p = toIso(ch.gx, ch.gy);
    const gold = Math.round((50 + Math.random() * 60) * f);
    const pool = ["naga", "kumbhan", "pret", "hera", "kochasi"];
    const add = { soul: 1 + Math.floor(Math.random() * 2) + (f - 1) };
    if (ch.cave) { add.crystal = 2 + Math.floor(Math.random() * 3) + (f - 1) * 2; add.soul = 1; }
    for (let i = 0; i < 2; i++) { const id = pool[Math.floor(Math.random() * pool.length)]; add[id] = (add[id] || 0) + 2 + Math.floor(Math.random() * 3); }
    const pot = Math.random() < 0.3 ? 1 : 0;
    saveChar({ gold: myChar.gold + gold, potions: myChar.potions + pot });
    addMaterials(add);
    burst(p.x, p.y - 10, 0xfde047); ringEffect(p.x, p.y, 0xfde047); sfx.levelUp();
    const txt = Object.entries(add).map(([id, n]) => `${MATERIALS[id].icon}${n}`).join(" ");
    toast(RT("m.chestGot", { gold, txt, p3: pot ? " 🧪1" : "" }));
    floatDamage(p.x, p.y - 30, `+${gold}💰`, "#fde047");
    scene.time.delayedCall(300000, () => { chestLid(ch.spr, false); });
  }

  // ---- หีบสมบัตินอกเส้นทางในโลกเปิด: เหตุผลให้ไปสำรวจ (ยิ่งไกลศูนย์กลาง ยิ่งดี) เปิดซ้ำได้ทุก 5 นาที ----
  const worldChests = [];
  function buildWorldChests(sc) {
    const ok = (x, y) => !inVillage(x, y, 1) && !poolAt(Math.floor(x + 0.5), Math.floor(y + 0.5)) && elevAt(x, y) < 0.25 && !collidesWithTree(x, y)
      && Math.hypot(x - WORLD_CENTER.x, y - WORLD_CENTER.y) > 12 && Math.hypot(x - SHOP_POS.x, y - SHOP_POS.y) > 10;
    const nearCamp = (x, y) => worldCamps.some((cp) => Math.hypot(cp.x - x, cp.y - y) < 7);
    const spots = P.pickChestSpots(12, MID_W, MID_H, (x, y) => ok(x, y) && !nearCamp(x, y), 20261209, 9);
    worldCamps.forEach((cp) => { if (!nests.some((n) => n.cx === cp.x && n.cy === cp.y)) spots.push({ x: cp.x, y: cp.y }); }); // ค่ายที่ฝูงย้ายไปแล้ว เหลือหีบ
    nests.forEach((n) => spots.push({ x: n.cx, y: n.cy, camp: n }));
    spots.forEach((c) => {
      const tier = tierAt(c.x, c.y), far = isFar(c.x, c.y);
      const p = toIso(c.x, c.y);
      const spr = chestSprite(sc, c.x, c.y);
      const glow = sc.add.circle(p.x, p.y - 8, 16, 0xfde047, 0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(isoDepth(c.x, c.y) - 1);
      if (!c.camp) sc.tweens.add({ targets: glow, alpha: 0.05, duration: 1200, yoyo: true, repeat: -1 }); // หีบรังไม่กะพริบ: tween ทั่วโลกคิดทุกเฟรม
      treePositions.push({ x: c.x, y: c.y, r: 0.4 });
      const ch = { spr, glow, gx: c.x, gy: c.y, tier, far, opened: false, reopenAt: 0, camp: c.camp || null };
      if (c.camp) {
        glow.setFillStyle(0xef4444, 0.22);
        c.camp.chest = ch; buildNest(sc, c.camp);
      }
      worldChests.push(ch);
      interactables.push({ area: "world", x: c.x, y: c.y, r: 1.6, k: "chest", label: RT("m.chestOpen"), disabled: () => ch.opened && Date.now() < ch.reopenAt, action: () => openWorldChest(ch) });
    });
  }
  function openWorldChest(ch) {
    if (ch.opened && Date.now() < ch.reopenAt) return;
    if (ch.camp && ch.camp.alive) { toast(RT("m.nestFirst"), true); return; }
    if (ch.camp) { const left = ch.camp.mons.filter((m) => m.alive).length; if (left > 0) { toast(RT("m.campFirst", { left }), true); return; } }
    ch.opened = true; ch.reopenAt = ch.camp ? Infinity : Date.now() + 300000; // หีบรังปิดใหม่ตอนรังกลับมา
    chestLid(ch.spr, true); ch.glow.setVisible(false);
    const p = toIso(ch.gx, ch.gy), f = Math.max(1, ch.tier * 0.8) * (ch.far ? 1.4 : 1) * (ch.camp ? 2 : 1);
    const gold = Math.round((60 + Math.random() * 70) * f);
    const pool = ch.camp ? [ch.camp.kind] : ["naga", "kumbhan", "pret", "hera", "kochasi"], add = {};
    for (let i = 0; i < 2; i++) { const id = pool[Math.floor(Math.random() * pool.length)]; add[id] = (add[id] || 0) + 2 + Math.floor(Math.random() * 3); }
    saveChar({ gold: myChar.gold + gold, potions: myChar.potions + (Math.random() < 0.3 ? 1 : 0) });
    if (!ch.camp) saveChar({ counts: RpgTitles.bump(myChar, "chest") });
    addMaterials(add);
    const ilvl = Math.max(1, myChar.level + ch.tier + (ch.far ? 2 : 0) + (ch.camp ? 2 : 0));
    const d = P.rollDrop(ilvl, { mon: ch.camp || ch.far || ch.tier >= 4 ? "boss" : "rare", rarity: gearStats.rarity });
    let k = 0;
    d.items.forEach((it) => addGround(ch.gx, ch.gy, "world", { item: it }, k++));
    Object.entries(d.stones).forEach(([stone, n]) => addGround(ch.gx, ch.gy, "world", { stone, n }, k++));
    grantYants(d.yants);
    burst(p.x, p.y - 10, 0xfde047); ringEffect(p.x, p.y, 0xfde047); sfx.levelUp();
    if (!ch.camp) dailyStep("scout");
    toast(`🎁 ${ch.camp ? RT("m.chestCamp") : RT("m.chestWild")}: 💰${gold} ${Object.entries(add).map(([id, n]) => `${MATERIALS[id].icon}${n}`).join(" ")}${d.items.length ? RT("m.plusItem") : ""}`);
    floatDamage(p.x, p.y - 30, `+${gold}💰`, "#fde047");
    if (!ch.camp) scene.time.delayedCall(300000, () => { if (ch.spr && ch.spr.scene) { chestLid(ch.spr, false); ch.glow.setVisible(true); } });
  }

  // ---- รังมอน: ภาพ โดนตี พัง กลับมา ----
  function nestName(n) { return RT("m.campLabel", { p1: MONSTER_TYPES[n.kind].name }); }
  function nestFrame(n, name) {
    if (n.img.texture.key !== "env_nest") { n.img.setAlpha(n.alive ? 1 : 0.4); return; }
    const o = n.img.texture.customData.origin;
    n.img.setFrame(name).setOrigin(...o[name]); if (n.shade) n.shade.setFrame(name + "_s").setOrigin(...o[name + "_s"]);
    n.fade.hw = n.img.displayWidth / TILE_W; n.fade.h = n.img.displayHeight * n.img.originY;
  }
  function buildNest(sc, n) {
    const p = toIso(n.x, n.y), art = "nest_" + n.kind, dep = isoDepth(n.x, n.y);
    n.img = (RpgSprites.prop(sc, "nest", art, p.x, p.y) || sc.add.text(p.x, p.y, "🪺", { fontSize: "44px" }).setOrigin(0.5, 0.8)).setDepth(dep);
    n.shade = RpgSprites.propShadow(sc, "nest", art, p.x, p.y);
    n.tint = worldTint(n.cx, n.cy, 0.3); n.img.setTint(n.tint);
    n.fade = { img: n.img, x: n.x, y: n.y, a: 1 }; treeFade.push(n.fade); nestFrame(n, art);
    const top = p.y - n.img.displayHeight * n.img.originY;
    n.bar = sc.add.rectangle(p.x, top - 4, 60, 5, TIER_COLORS[n.tier]).setDepth(dep + 2).setVisible(false);
    sc.add.text(p.x, top - 10, nestName(n), { fontSize: "10px", color: "#fca5a5", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(dep + 2);
  }
  function nestHit(n, dmg, label, quiet) {
    if (!n.alive) return;
    const p = toIso(n.x, n.y), crit = !quiet && Math.random() < 0.12 + gearStats.critChance / 100 + curCritBonus;
    if (crit) dmg = Math.round(dmg * (1.6 + gearStats.critMulti / 100));
    dmg = Math.max(1, Math.round(dmg + gearStats.addFire + gearStats.addCold + gearStats.addLight)); // รังไม่ติดสถานะ ไม่มึน
    n.hp -= dmg; n.hitAt = Date.now();
    floatDamage(p.x, p.y - 30, crit ? `${dmg}!` : `-${dmg}`, crit ? "#fb923c" : "#fbbf24", crit);
    if (!quiet) {
      flashFlicker(n.img); scene.time.delayedCall(95, () => { if (n.img.scene) n.img.setTint(n.tint); });
      if (!fx.hit(p.x, p.y - 22, crit, 22)) slashEffect(p.x, p.y - 4, 0xfff3b0, dirIsLeft(myDir));
      shakeCam(90, 0.004);
    }
    if (n.hp > 0) { n.bar.setVisible(true); n.bar.width = 60 * (n.hp / n.maxHp); if (!quiet) { sfx.hit(); hitNote(label, dmg); } return; }
    n.alive = false; n.hp = 0; n.backAt = Date.now() + NEST.backMs; n.nextBorn = 0; n.bar.setVisible(false); nestFrame(n, "nest_ruin");
    n.mons.forEach((m) => { if (!m.alive) m.respawnAt = Infinity; }); // พังแล้วมอนหยุดเกิด
    const c = MONSTER_TYPES[n.kind].burst;
    burst(p.x, p.y, c); burst(p.x, p.y - 20, 0xb98550); ringEffect(p.x, p.y + 6, c); shakeCam(260, 0.012); sfx.kill();
    toast(RT("m.nestDown", { p1: nestName(n) }));
    nestCleared(n);
  }
  // ฉายา "ล้างค่าย": รังพังและล้มครบฝูง (ลำดับไหนก็ได้) นับรอบละครั้ง นับใหม่ได้เมื่อรังกลับมา
  function nestCleared(n) {
    if (n.cleared || n.alive || n.mons.some((m) => m.alive)) return;
    n.cleared = true; saveChar({ counts: RpgTitles.bump(myChar, "camp") }); dailyStep("scout", null, 2); // ใบสำรวจ: รัง 1 แห่ง = หีบป่า 2 ใบ
  }
  function nestBack(n) {
    n.alive = true; n.cleared = false; n.hp = n.maxHp; n.nextBorn = 0; nestFrame(n, "nest_" + n.kind);
    n.mons.forEach((m) => { if (!m.alive) m.respawnAt = 0; });
    const ch = n.chest; ch.opened = false; ch.reopenAt = 0; chestLid(ch.spr, false); ch.glow.setVisible(true).setFillStyle(0xef4444, 0.22);
  }
  let nestAt = 0;
  function nestStep(now, safe) {
    if (now < nestAt) return; nestAt = now + 250;
    for (const n of nests) {
      if (!n.alive) {
        if (now >= n.backAt) nestBack(n);
        else if (!n.chest.opened && !n.mons.some((m) => m.alive)) n.chest.glow.setFillStyle(0xfde047, 0.18);
        continue;
      }
      const dead = n.mons.find((m) => !m.alive && !m.campLeader && m.respawnAt === Infinity);
      if (!dead) n.nextBorn = 0;
      else if (!n.nextBorn) n.nextBorn = now + NEST.bornMs;
      else if (now >= n.nextBorn) { n.nextBorn += NEST.bornMs; dead.respawnAt = 0; }
      const d = Math.hypot(myX - n.cx, myY - n.cy);
      if (!safe && !playerDead && (d < NEST.wake || now - n.hitAt < 1500)) n.mons.forEach((m) => { if (m.alive) m.alertUntil = now + 6000; }); // เข้าใกล้หรือตีรัง = ตื่นทั้งฝูง
      if (n.hp < n.maxHp && (safe || d > 14)) { n.hp = n.maxHp; n.bar.setVisible(false); }
    }
  }

  function buildDungeons(sc) {
    buildDungeonTextures(sc);
    DUNGEON_DEFS.forEach((def, di) => {
      bakeAreaFloor(sc, def);
      areaWalls[def.id] = [];
      const addWall = (gx, gy, kind, collide) => {
        const p = toIso(gx, gy), key = kind === "pillar" ? "dg_pillar" : "dg_wall";
        const img = sc.add.image(p.x, p.y, key).setOrigin(DG_WALL_ORIGIN[key][0], DG_WALL_ORIGIN[key][1]).setDepth(isoDepth(gx, gy));
        areaWalls[def.id].push({ img, x: gx, y: gy, depth: isoDepth(gx, gy) });
        if (collide) treePositions.push({ x: gx, y: gy, r: kind === "pillar" ? 0.5 : 0.62 });
      };
      // วงแหวนกำแพงรอบห้อง (ผู้เล่นเดินออกนอกขอบไม่ได้อยู่แล้ว จึงไม่ต้องชน)
      for (let gx = def.ox - 1; gx <= def.ox + def.w; gx++) for (let gy = def.oy - 1; gy <= def.oy + def.h; gy++) {
        if (gx === def.ox - 1 || gx === def.ox + def.w || gy === def.oy - 1 || gy === def.oy + def.h) addWall(gx, gy, "wall", false);
      }
      // กำแพง/เสาภายใน
      def.feats.forEach((f) => {
        if (f.t === "pillar") addWall(def.ox + f.x, def.oy + f.y, "pillar", true);
        else if (f.t === "box") {
          for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.h; y++) {
            const edge = x === f.x || x === f.x + f.w - 1 || y === f.y || y === f.y + f.h - 1;
            if (edge && !(f.open || []).some(([ox, oy]) => ox === x && oy === y)) addWall(def.ox + x, def.oy + y, "wall", true);
          }
        }
      });
      // คบเพลิงตามกำแพงเหนือและตะวันตก
      for (let k = 2; k < def.w; k += 4) { const p = toIso(def.ox + k, def.oy - 1); addTorchGlow(sc, p.x, p.y - 22); }
      for (let k = 3; k < def.h; k += 4) { const p = toIso(def.ox - 1, def.oy + k); addTorchGlow(sc, p.x, p.y - 22); }
      // พอร์ทัล
      const down = { x: def.ox + 1, y: def.oy + 13 }, up = { x: def.ox + 20, y: def.oy + 0 };
      const prev = DUNGEON_DEFS[di - 1], next = DUNGEON_DEFS[di + 1];
      if (def.floor === 1) addPortal(sc, def.id, down, "🚪", RT("m.exitKeep"), 0xfb923c, () => enterArea("world", DOOR_POS.x + 0.9, DOOR_POS.y + 1.4));
      else addPortal(sc, def.id, down, "⬇️", RT("m.floorDown", { p1: def.floor - 1 }), 0x60a5fa, () => enterArea(prev.id, prev.ox + 19, prev.oy + 1));
      if (next) addPortal(sc, def.id, up, "⬆️", RT("m.floorUp", { p1: def.floor + 1 }), 0xa78bfa, () => enterArea(next.id, next.ox + 2, next.oy + 12));
      // หีบสมบัติ
      (def.chests || []).forEach((c) => {
        const gx = def.ox + c.x, gy = def.oy + c.y, spr = chestSprite(sc, gx, gy);
        const ch = { spr, gx, gy, floor: def.floor, opened: false, reopenAt: 0, cave: false };
        interactables.push({ area: def.id, x: gx, y: gy, r: 1.5, k: "chest", label: RT("m.chestOpen"), disabled: () => ch.opened && Date.now() < ch.reopenAt, action: () => openChest(ch) });
        treePositions.push({ x: gx, y: gy, r: 0.4 });
      });
    });
    // ประตูปราสาทในโลกภายนอก
    const d1 = DUNGEON_DEFS[0];
    addPortal(sc, "world", DOOR_POS, "🚪", RT("m.enterKeepPortal"), 0xfb923c, () => {
      if (myChar.level < 8) toast(RT("m.warnKeep"));
      enterArea("d1", d1.ox + 2, d1.oy + 12);
    });
  }
  // กำแพงที่บังตัวละครให้โปร่งใสชั่วคราว
  function updateWallFade() {
    const list = areaWalls[currentArea.id];
    if (!list) return;
    const pd = isoDepth(myX, myY);
    for (const w of list) {
      const d = Math.hypot(myX - w.x, myY - w.y);
      const a = (w.depth > pd && d < 2.8) ? 0.38 : 1;
      if (w.img.alpha !== a) w.img.setAlpha(a);
    }
  }
  // บอสห้องบัลลังก์: ตีพื้นที่เป็นวง เตือนก่อน 0.9 วินาที ต้องวิ่งหนี
  let bossNextAtk = 0, bossTurn = 0;
  function updateBossAttack(nowMs) {
    if (currentArea.id !== "d3" || !bossState.alive || controlsLocked()) return;
    if (Math.hypot(myX - BOSS_POS.x, myY - BOSS_POS.y) > 6.5 || nowMs < bossNextAtk) return;
    const phase = P.bossPhase(bossState.hp, bossState.maxHp), id = P.tyrantMove(++bossTurn, phase), mv = TYRANT.moves[id];
    bossNextAtk = nowMs + TYRANT.every[phase - 1];
    callMove(id === "sweep" ? C.bossMove.shared.sweep : C.bossMove.big.d3.name, { get alive() { return bossState.alive; } });
    for (let i = 0; i < (mv.n || 1); i++) if (i) scene.time.delayedCall(i * mv.gap, () => tyrantStrike(id, mv)); else tyrantStrike(id, mv);
  }
  // วงหนึ่งวงของ Shadow Tyrant: sweep รอบตัวบอส ท่าอื่นใต้เท้าผู้เล่นตอนเริ่มง้าง · บอสตายหรือออกจากห้องแล้วไม่โดน
  function tyrantStrike(id, mv) {
    const live = () => bossState.alive && !playerDead && currentArea.id === "d3";
    if (!live()) return;
    const at = id === "sweep" ? BOSS_POS : { x: myX, y: myY }, tx = at.x, ty = at.y, tp = toIso(tx, ty);
    const R = mv.r / 0.9, bp = toIso(BOSS_POS.x, BOSS_POS.y), who = () => ({ ...bp, d: isoDepth(BOSS_POS.x, BOSS_POS.y), dir: 2, sx: 1, sy: 1 });
    const warn = fx.warn(tp.x, tp.y, R, mv.wind), art = fx.boss("d3", id === "sweep" ? "sweep" : "slam", who, { ...tp, d: isoDepth(tx, ty), soil: groundDust(tx, ty).soil }, R, mv.wind); if (art) sfx.skill(art.id);
    scene.time.delayedCall(mv.wind, () => {
      const on = live(); if (warn) warn.stop(); if (art) { if (on) { art.strike(); sfx.skill(art.id + "_hit"); } else art.stop(); }
      if (!on) return; shakeCam(200, 0.008);
      if (controlsLocked() || Date.now() < invulnUntil) return;
      if (Math.hypot(myX - tx, myY - ty) < mv.r) hurtPlayer(P.tyrantDamage(myChar.level, id), BOSS_POS.x, BOSS_POS.y);
    });
  }
  if (window.__rpgDebug) Object.assign(window.__rpgDebug, { respawn: (m) => respawnMonster(m), potionLeft: () => potionLeft(Date.now()), boss: () => bossState, bossPos: () => BOSS_POS });
  function hurtPlayer(dmg, fromGx, fromGy) {
    if (!applyPlayerDamage(dmg, "venom", myChar.level + 4, fromGx, fromGy)) return;
    flashPlayerHurt(); shakeCam(130, 0.008); sfx.hit(); lastCombatAt = Date.now();
    const rv = screenVecFromGrid(myX - fromGx, myY - fromGy), rl = Math.hypot(rv.x, rv.y) || 1;
    velX += (rv.x / rl) * 6; velY += (rv.y / rl) * 5;
    if (myChar.hp <= 0) playerDie(); else if (myChar.hp <= 3) { toast(RT("m.lowHp")); sfx.lowHp(); }
  }

  // ================= เพลงประกอบ (สังเคราะห์สด ไม่ใช้ไฟล์เสียง) =================
  let musicMaster = null, musicBus = null, musicNext = 0, musicMood = "", musicStep = 0, musicDeg = 4, gameHourNow = 12, lastNightFlag = null;
  const MOODS = {
    day:    { bpm: 88, root: 261.63, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]], lead: "triangle", leadVol: 0.07, dens: 0.55, bass: true, pad: "sine" },
    dusk:   { bpm: 72, root: 220, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: "triangle", leadVol: 0.065, dens: 0.45, bass: true, pad: "sine" },
    night:  { bpm: 58, root: 196, scale: [0, 3, 5, 7, 10], chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], lead: "sine", leadVol: 0.07, dens: 0.34, bass: true, pad: "sine" },
    snow:   { bpm: 64, root: 329.63, scale: [0, 2, 7, 9, 12], chords: [[0, 7, 12], [2, 9, 14], [-3, 4, 9], [0, 5, 12]], lead: "sine", leadVol: 0.075, dens: 0.3, pad: "triangle", lead12: 24 },
    desert: { bpm: 78, root: 220, scale: [0, 1, 4, 5, 7, 8, 10], chords: [[0, 7, 12], [0, 5, 12], [1, 8, 13], [0, 7, 12]], lead: "triangle", leadVol: 0.07, dens: 0.5, drone: true, pad: "triangle" },
    dungeon:{ bpm: 50, root: 110, scale: [0, 1, 3, 5, 7, 8], chords: [[0, 7, 12], [0, 6, 12], [1, 8, 13], [-2, 5, 10]], lead: "sine", leadVol: 0.07, dens: 0.22, drone: true, pad: "sawtooth", padVol: 0.02, lead12: 12 },
    town:   { bpm: 96, root: 293.66, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [7, 11, 14], [5, 9, 12], [0, 4, 7]], lead: "triangle", leadVol: 0.07, dens: 0.6, bass: true, pad: "sine" },
    cave:   { bpm: 54, root: 174.61, scale: [0, 2, 7, 9, 12], chords: [[0, 7, 12], [2, 9, 14], [-2, 5, 10], [0, 5, 12]], lead: "sine", leadVol: 0.08, dens: 0.38, drone: true, pad: "triangle", padVol: 0.03, lead12: 24 },
    boss:   { bpm: 112, root: 98, scale: [0, 1, 3, 5, 6, 8], chords: [[0, 6, 12], [1, 7, 13], [0, 5, 11], [-1, 6, 12]], lead: "sawtooth", leadVol: 0.05, dens: 0.6, drums: true, bass: true, pad: "sawtooth", padVol: 0.025, lead12: 12 },
  };
  function ensureMusicGraph() {
    if (!audioCtx || musicMaster) return;
    musicMaster = audioCtx.createGain(); musicMaster.gain.value = musicOn ? 0.55 : 0;
    musicBus = audioCtx.createGain();
    const delay = audioCtx.createDelay(1.0); delay.delayTime.value = 0.34;
    const fb = audioCtx.createGain(); fb.gain.value = 0.3;
    const wet = audioCtx.createGain(); wet.gain.value = 0.32;
    musicBus.connect(musicMaster); musicBus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(musicMaster);
    musicMaster.connect(audioCtx.destination);
  }
  function mNote(freq, t, dur, type, vol, atk) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (atk || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function mNoise(t, dur, vol, type, freq) {
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = audioCtx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(musicBus); src.start(t);
  }
  function scheduleMusicStep(m, i, t, sd) {
    const fq = (semi) => m.root * Math.pow(2, semi / 12);
    const chord = m.chords[Math.floor(i / 16) % m.chords.length];
    if (i % 16 === 0) chord.forEach((c) => mNote(fq(c - 12), t, sd * 16, m.pad || "sine", m.padVol || 0.04, sd * 5));
    if (m.bass && i % 8 === 0) mNote(fq(chord[0] - 24), t, sd * 7, "triangle", 0.075, 0.03);
    if (m.drone && i % 32 === 0) { mNote(fq(-12), t, sd * 32, "sine", 0.06, sd * 8); mNote(fq(-5), t, sd * 32, "sine", 0.04, sd * 8); }
    if (m.drums) {
      if (i % 4 === 0) { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.25); }
      if (i % 8 === 4) mNoise(t, 0.14, 0.1, "bandpass", 1800);
    }
    if (Math.random() < m.dens) {
      musicDeg = Phaser.Math.Clamp(musicDeg + [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)], 0, m.scale.length * 2 - 1);
      const oct = Math.floor(musicDeg / m.scale.length), semi = m.scale[musicDeg % m.scale.length] + 12 * oct;
      mNote(fq(semi + (m.lead12 || 12)), t, sd * (1.5 + Math.random() * 2.5), m.lead, m.leadVol, 0.008);
    }
  }
  function chooseMood() {
    if (currentArea.id === "d3" && bossState.alive) return "boss";
    if (currentArea.interior) return "town";
    if (currentArea.cave) return "cave";
    if (currentArea.id !== "world") return "dungeon";
    if (isSnow(myX, myY)) return "snow";
    if (isDesert(myX, myY)) return "desert";
    const bioM = biomeAt(myX, myY);
    if (bioM === "badlands") return "desert";
    if (bioM === "swamp") return "night";
    if (bioM === "volcano" || bioM === "abyss") return "dungeon";
    if (bioM === "frost") return "snow";
    if (bioM === "wastes") return "night";
    const h = gameHourNow;
    return h >= 7 && h < 17 ? "day" : (h >= 17 && h < 20) || (h >= 5 && h < 7) ? "dusk" : "night";
  }
  function updateMusic() {
    if (!audioCtx || audioCtx.state !== "running") return;
    ensureMusicGraph();
    const want = chooseMood();
    if (!musicMood) { musicMood = want; musicStep = 0; }
    if (musicNext < audioCtx.currentTime) musicNext = audioCtx.currentTime + 0.05;
    while (musicNext < audioCtx.currentTime + 0.35) {
      if (want !== musicMood && musicStep % 16 === 0) { musicMood = want; musicStep = 0; }
      const m = MOODS[musicMood], sd = 60 / m.bpm / 2;
      if (musicOn) scheduleMusicStep(m, musicStep, musicNext, sd);
      musicNext += sd; musicStep++;
    }
  }
  function setMusicOn(v) {
    musicOn = v; savePref("music", v);
    if (musicMaster) musicMaster.gain.setTargetAtTime(v ? 0.55 : 0, audioCtx.currentTime, 0.15);
    if (uiMusicBtn) uiMusicBtn.setAlpha(v ? 1 : 0.35);
  }
  function setShakeOn(v) { shakeOn = v; savePref("shake", v); }
  function toggleShake() { setShakeOn(!shakeOn); toast(shakeOn ? RT("m.shakeOn") : RT("m.shakeOff")); }
  function setSfxOn(v) { sfxOn = v; savePref("sfx", v); if (uiSfxBtn) uiSfxBtn.setAlpha(v ? 1 : 0.35); }

  // ================= สภาพอากาศ (ฝน/พายุ/หมอก/หิมะ/พายุทราย) ทุกคนเห็นเหมือนกันตามนาฬิกา =================
  let wxKind = "none", wxI = 0, wxGfx = null, wxParts = null, wxFlash = 0, wxNextBolt = 0, wxSnd = null;
  const WX_EMOJI = { rain: "🌧️", storm: "⛈️", fog: "🌫️", snow: "❄️", dust: "🌪️" };
  function slotHash(n) { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); }
  function desiredWeather() {
    if (currentArea.id !== "world") return { kind: "none", i: 0 };
    if (isSnow(myX, myY)) return { kind: "snow", i: 1 };
    const slot = Math.floor(Date.now() / 150000); // เปลี่ยนทุก 2.5 นาที
    if (isDesert(myX, myY)) return { kind: "dust", i: slotHash(slot + 7) < 0.25 ? 1 : 0.35 };
    const bioW = biomeAt(myX, myY);
    if (bioW === "swamp") return { kind: "fog", i: 0.6 };
    if (bioW === "volcano") return { kind: "dust", i: 0.4 };
    if (bioW === "frost") return { kind: "snow", i: 0.8 };
    if (bioW === "abyss" || bioW === "wastes") return { kind: "fog", i: 0.5 };
    if (bioW === "badlands") return { kind: "dust", i: slotHash(slot + 3) < 0.3 ? 0.8 : 0.15 };
    const h = slotHash(slot);
    if (h < 0.5) return { kind: "none", i: 0 };
    if (h < 0.72) return { kind: "rain", i: 0.8 };
    if (h < 0.88) return { kind: "fog", i: 0.8 };
    return { kind: "storm", i: 1 };
  }
  function wxAdjustTint(c) {
    const f = (wxKind === "rain" || wxKind === "storm") ? 1 - 0.2 * wxI : wxKind === "fog" ? 1 - 0.06 * wxI : 1;
    return (Math.round(((c >> 16) & 255) * f) << 16) | (Math.round(((c >> 8) & 255) * f) << 8) | Math.round((c & 255) * f);
  }
  function ensureWeatherSound() {
    if (wxSnd || !audioCtx) return;
    const len = audioCtx.sampleRate * 2, buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = audioCtx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 3000; filter.Q.value = 0.4;
    const gain = audioCtx.createGain(); gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination); src.start();
    wxSnd = { filter, gain };
  }
  // หมอกนุ่ม: อบวงไล่โปร่งเป็นภาพครั้งเดียว (เดิมวาดวงรีซ้อน 72 วงทุกเฟรม)
  let wxFog = null;
  function fogBlobs() {
    if (wxFog) return wxFog;
    if (!scene.textures.exists("fog_blob")) {
      const t = scene.textures.createCanvas("fog_blob", 128, 128), c = t.getContext(), g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, "rgba(232,238,245,1)"); g.addColorStop(0.55, "rgba(232,238,245,.6)"); g.addColorStop(1, "rgba(232,238,245,0)");
      c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.refresh();
    }
    wxFog = Array.from({ length: 8 }, () => scene.add.image(0, 0, "fog_blob").setScrollFactor(0).setDepth(99201));
    return wxFog;
  }

  function updateWeather(nowMs) {
    const d = desiredWeather();
    if (d.kind !== wxKind) { wxI -= 0.025; if (wxI <= 0.01) { wxI = 0; wxKind = d.kind; if (uiReady && currentArea.id === "world" && wxKind !== "none") { toast(P.weatherNote(wxKind)); if (wxKind === "storm") { try { sfx.thunder(); } catch (e) { /* ข้าม */ } } } } }
    else wxI += (d.i - wxI) * 0.03;
    if (!wxGfx) {
      wxGfx = scene.add.graphics().setScrollFactor(0).setDepth(99200);
      wxParts = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8, ph: Math.random() * 6.28 }));
    }
    wxGfx.clear();
    if (wxFog && (wxKind !== "fog" || wxI < 0.02)) wxFog.forEach((b) => b.setVisible(false));
    // เสียงบรรยากาศ
    if (audioCtx) {
      ensureWeatherSound();
      if (wxSnd) {
        const k = wxKind;
        wxSnd.filter.type = k === "rain" || k === "storm" ? "bandpass" : "lowpass";
        wxSnd.filter.frequency.value = k === "rain" || k === "storm" ? 3200 : k === "dust" ? 700 : 450;
        const vol = !sfxOn || k === "none" || k === "fog" ? 0 : (k === "storm" ? 0.1 : k === "rain" ? 0.07 : k === "dust" ? 0.05 : 0.03) * wxI;
        wxSnd.gain.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.4);
      }
    }
    if (wxKind === "none" || wxI < 0.02) return;
    const w = screenW(), h = screenH(), t = nowMs / 1000;
    if (wxKind === "rain" || wxKind === "storm") {
      const storm = wxKind === "storm", n = Math.floor((lowFx ? 80 : 190) * wxI);
      wxGfx.fillStyle(0x1e293b, 0.14 * wxI); wxGfx.fillRect(0, 0, w, h);
      wxGfx.lineStyle(1.4, 0xbcd0ff, 0.5);
      for (let k = 0; k < n; k++) {
        const p = wxParts[k], vy = (16 + p.s * 10) * (storm ? 1.25 : 1), vx = storm ? -7 : -3.5;
        p.y += vy / h; p.x += vx / w; if (p.y > 1) { p.y -= 1; p.x = Math.random(); } if (p.x < 0) p.x += 1;
        const x = p.x * w, y = p.y * h;
        wxGfx.lineBetween(x, y, x + vx * 0.9, y + vy * 0.9);
      }
      if (storm) {
        if (nowMs > wxNextBolt) {
          wxNextBolt = nowMs + 7000 + Math.random() * 12000; wxFlash = 1;
          scene.time.delayedCall(350 + Math.random() * 900, () => { playNoise(1.5, 0.28, "lowpass", 220, 1); playTone(55, 1.2, "sine", 0.18); });
        }
        if (wxFlash > 0.02) { wxGfx.fillStyle(0xffffff, wxFlash * 0.55); wxGfx.fillRect(0, 0, w, h); wxFlash *= 0.86; }
      }
    } else if (wxKind === "snow") {
      const n = Math.floor((lowFx ? 60 : 150) * wxI);
      wxGfx.fillStyle(0xe2e8f0, 0.07 * wxI); wxGfx.fillRect(0, 0, w, h);
      wxGfx.fillStyle(0xffffff, 0.88);
      for (let k = 0; k < n; k++) {
        const p = wxParts[k];
        p.y += (1.2 + p.s * 1.6) / h; p.x += (Math.sin(t * 1.2 + p.ph) * 0.5 - 0.25) / w; if (p.y > 1) { p.y -= 1; p.x = Math.random(); } if (p.x < 0) p.x += 1; if (p.x > 1) p.x -= 1;
        const r = 1 + p.s * 1.4; wxGfx.fillRect(p.x * w - r, p.y * h - r, r * 2, r * 2); // สี่เหลี่ยมเล็ก วาดถูกกว่าวงกลมมาก
      }
    } else if (wxKind === "dust") {
      const n = Math.floor(45 * wxI);
      wxGfx.fillStyle(0xc9a35a, 0.14 * wxI); wxGfx.fillRect(0, 0, w, h);
      wxGfx.lineStyle(1, 0xe7c982, 0.16);
      for (let k = 0; k < n; k++) {
        const p = wxParts[k], vx = 14 + p.s * 14;
        p.x += vx / w; p.y += 0.6 / h; if (p.x > 1) { p.x -= 1; p.y = Math.random(); } if (p.y > 1) p.y -= 1;
        const x = p.x * w, y = p.y * h;
        wxGfx.lineBetween(x, y, x - vx * 0.7, y - 0.5);
      }
    } else if (wxKind === "fog") {
      wxGfx.fillStyle(0xdbe4ee, 0.07 * wxI); wxGfx.fillRect(0, 0, w, h);
      fogBlobs().forEach((b, k) => {
        const p = wxParts[k], x = ((p.x * (w + 800) + t * (6 + p.s * 8)) % (w + 800)) - 400;
        b.setVisible(!lowFx || k < 4).setPosition(x, p.y * h).setDisplaySize(560 * p.s, 170 + p.s * 90).setAlpha(0.16 * wxI);
      });
    }
  }

  // ================= อาคารที่เข้าได้: บัฟอาหาร / ภารกิจซ้ำ / หุ่นซ้อม / เดินทางด่วน / มินิเกม =================
  const BUFF_DEFS = {
    stew:  { icon: "🍖", name: RT("m.buff.stew"), desc: "ATK +20%" },
    soup:  { icon: "🍲", name: RT("m.buff.soup"), desc: RT("m.buff.soupDesc") },
    bread: { icon: "🥖", name: RT("m.buff.bread"), desc: "XP +25%" },
    ale:   { icon: "🍺", name: RT("m.buff.ale"), desc: RT("m.buff.aleDesc") },
    rest:  { icon: "😴", name: RT("m.buff.rest"), desc: RT("m.buff.restDesc") },
  };
  function buffActive(id) { return ((myChar.buffs || {})[id] || 0) > Date.now(); }
  function addBuff(id, ms) { saveChar({ buffs: { ...(myChar.buffs || {}), [id]: Date.now() + ms } }); }
  function foodAtkMul() { return buffActive("stew") ? 1.2 : 1; }
  function xpBonus() { return (buffActive("bread") ? 0.25 : 0) + (buffActive("rest") ? 0.15 : 0); }
  function dmgTakenMul() { const sh = pAilActive("shock"); return (buffActive("ale") ? 0.8 : 1) * (sh ? 1 + sh.mag : 1) * (1 + (gearStats.dmgTaken || 0) / 100); }
  function regenPct() { return (buffActive("soup") ? 0.015 : 0) + (buffActive("rest") ? 0.01 : 0); }
  let lastRegen = 0, lastBuffText = "", uiBuffText = null, lastCombatAt = 0;
  function updateBuffs(nowMs) {
    if (nowMs - lastRegen >= 1000) {
      lastRegen = nowMs;
      const rp = regenPct(), cap = effMaxHp();
      const flatRegen = gearStats.lifeRegen || 0;
      if ((rp > 0 || flatRegen > 0) && !playerDead && myChar.hp > 0 && myChar.hp < cap) saveChar({ hp: Math.min(cap, myChar.hp + (rp > 0 ? Math.max(1, Math.round(cap * rp)) : 0) + flatRegen) });
      // ฟื้นมานาเอง: ตามอาชีพ เร็วขึ้น 2 เท่าเมื่อไม่ได้สู้มา 5 วินาที
      const mcap = effMaxMp();
      if (!playerDead && myChar.mp < mcap) saveChar({ mp: Math.min(mcap, myChar.mp + Math.max(1, Math.round(mcap * manaCfg().regen * (nowMs - lastCombatAt > 5000 ? 2 : 1) * (1 + gearStats.manaRegen / 100)))) });
      if (uiReady && uiBuffText) {
        const txt = Object.keys(BUFF_DEFS).filter(buffActive).map((id) => RT("m.minShort", { p1: BUFF_DEFS[id].icon, p2: Math.ceil(((myChar.buffs[id] || 0) - nowMs) / 60000) })).join("  ");
        if (txt !== lastBuffText) { lastBuffText = txt; uiBuffText.setText(txt); }
      }
    }
  }

  // ---- ภารกิจล่ารางวัลซ้ำได้ทุกวัน (ป้ายในค่ายทหาร) ----
  // 4 แบบ กติกาอยู่ใน rpg-quests.js · ตัดวัน 07:00 เวลาไทย
  function bountyState() { return RpgQuests.dailyState(myChar, RpgQuests.dayOf(Date.now())); }
  function bountyList(bs) { return RpgQuests.dailyList(bs, myChar.level); }
  function dailyStep(type, kind, n) { const b = RpgQuests.dailyStep(bountyState(), type, kind, n || 1); if (b) saveChar({ bounty: b }); }
  function bountyName(b) { return RT("m.daily." + b.type, { p1: MONSTER_TYPES[b.kind].name, p2: MATERIALS[b.kind].name, n: b.n }); }
  // ---- Echo of the Week: บอสประจำสัปดาห์ รับที่ป้ายเดียวกัน ----
  function weeklyState() { return RpgQuests.weeklyState(myChar, RpgQuests.weekOf(Date.now())); }
  // m.echo = เลือดสูงสุดเดิมของบอสที่กำลังถูกเสริม (0 = ปกติ) · เรียกหลังเปลี่ยน char.weekly และหลังบอสเกิดใหม่
  function syncEcho() {
    const w = weeklyState(), on = w.taken && !w.done ? zoneBossOf(w.boss) : null;
    monsters.forEach((m) => {
      if (m === on ? m.echo : !m.echo) return;
      const k = m.hp / m.maxHp, base = m.echo || m.maxHp; m.echo = m === on ? base : 0;
      m.maxHp = m.echo ? Math.round(base * RpgQuests.ECHO.hp) : base; m.hp = m.hp > 0 ? Math.max(1, Math.round(m.maxHp * k)) : 0;
    });
  }
  function echoDmg(m) { return m.echo ? RpgQuests.ECHO.dmg : 1; }
  // ปราบได้ = รับรางวัลทันที · ใช้ใบที่บันทึกไว้ ข้ามเวลาตัดสัปดาห์ระหว่างสู้ก็ยังได้
  function echoKill(m) {
    const w = myChar.weekly; if (!m.echo || !w || w.done) return;
    const n = myChar.counts || {}, yant = P.YANT_ELEM_ORDER[Math.floor(Math.random() * P.YANT_ELEM_ORDER.length)] + ":1", s = myChar.gear.stones;
    saveChar({ weekly: { ...w, done: true }, counts: { ...n, echo: (n.echo || 0) + 1 } }); syncEcho();
    s.strip = (s.strip || 0) + 1; const gold = RpgQuests.ECHO.goldPerLevel * myChar.level; grantYants({ [yant]: 1 });
    gainReward(0, gold, RT("m.echo.done", { p1: zoneBossName(w.boss), p2: gold })); sfx.quest(); flushSave();
  }
  function echoItem() {
    const w = weeklyState(); if (myChar.weekly !== w) { saveChar({ weekly: w }); syncEcho(); } // ขึ้นสัปดาห์ใหม่ = บอสของใบเก่ากลับเป็นปกติ
    const name = RT("m.echo.name", { p1: zoneBossName(w.boss) });
    return { label: w.done ? "✅ " + name : w.taken ? RT("m.echo.on", { p1: name }) : name, can: !w.taken && !w.done, primary: true,
      sub: RT("m.echo.sub", { p1: RpgQuests.ECHO.hp, p2: RpgQuests.ECHO.dmg, p3: RpgQuests.ECHO.goldPerLevel * myChar.level, p4: P.STONES.strip.name }),
      onTap: () => { saveChar({ weekly: { ...w, taken: true } }); syncEcho(); sfx.quest(); openBountyUI(); } };
  }

  // ---- แผงบริการมาตรฐาน: ปุ่มเรียงแนวตั้ง ----
  function openServicePanel(title, header, items) {
    const rowH = 48;
    const { px, py, panelW, panelH } = openPanelBase(title, 120 + items.length * rowH + (header ? 44 : 0));
    let y = py - panelH / 2 + 46;
    if (header) {
      const t = scene.add.text(px, y, header, { fontSize: "11px", color: "#e8c874", wordWrap: { width: panelW - 30 }, align: "center" }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(300001);
      uiPanelContentObjs.push(t); y += t.height + 12;
    }
    items.forEach((it) => {
      const btn = makeTextButton(scene, it.label, () => { if (it.can !== false) it.onTap(); }, { primary: !!it.primary && it.can !== false });
      drawButton(btn, px, y + 14, panelW - 36, 34);
      if (it.can === false) { btn.hit.disableInteractive(); btn.bg.setAlpha(0.5); btn.text.setAlpha(0.55); }
      uiPanelContentObjs.push(btn.bg, btn.text, btn.hit);
      if (it.sub) { const st = scene.add.text(px, y + 37, it.sub, { fontSize: "9px", color: "#8fb3d9" }).setOrigin(0.5).setScrollFactor(0).setDepth(300001); uiPanelContentObjs.push(st); }
      y += rowH;
    });
  }
  function buyFood(id, cost, ms, name) {
    if (myChar.gold < cost) { toast(RT("m.noGold"), true); sfx.deny(); return; }
    saveChar({ gold: myChar.gold - cost });
    addBuff(id, ms); sfx.buy();
    toast(RT("m.buffToast", { p1: BUFF_DEFS[id].icon, name, p3: BUFF_DEFS[id].desc, p4: Math.round(ms / 60000) }));
    openCookNpc();
  }
  // แถว "คุย" บนสุดของแผงร้าน เมื่อ NPC คนนั้นมีบทให้คุย
  function talkRow(key, name) { return window.RpgStory.entry(key, storyState(), storyCtx()) ? [{ label: "💬 " + talkLabel(name), onTap: () => openStoryDialogue(key), primary: true }] : []; }
  function openSmithNpc() {
    openServicePanel(RT("m.smith.title"), RT("m.smith.quote"), [
      ...talkRow("npc_smith", RT("m.npc.smith")),
      { label: RT("m.smith.shop"), onTap: () => openShopUI(), primary: true },
      { label: RT("m.smith.forge"), onTap: () => openForgeUI(), primary: true },
      { label: RT("m.smith.craft"), onTap: () => openCraftUI(), primary: true },
      { label: RT("m.smith.yants"), onTap: () => { closePanelUI(); yantUi.toggle(true); }, primary: true },
    ]);
  }
  function openCookNpc() {
    const foods = [["stew", RT("m.food.stew"), 60, 10, RT("m.food.stewName")], ["soup", RT("m.food.soup"), 40, 8, RT("m.food.soupName")],
      ["bread", RT("m.food.bread"), 50, 10, RT("m.buff.bread")], ["ale", RT("m.food.ale"), 35, 8, RT("m.buff.ale")]];
    const items = foods.map(([id, label, cost, min, name]) => ({
      label: `${label}  💰${cost}`, sub: buffActive(id) ? RT("m.food.active", { p1: Math.ceil(((myChar.buffs[id] || 0) - Date.now()) / 60000) }) : RT("m.food.lasts", { min }),
      can: myChar.gold >= cost, onTap: () => buyFood(id, cost, min * 60000, name),
    }));
    items.push({ label: RT("m.food.quick"), can: myChar.gold >= 15 && myChar.hp < effMaxHp(), onTap: () => { saveChar({ gold: myChar.gold - 15 }); healPlayer(Math.round(effMaxHp() * 0.3)); sfx.potion(); openCookNpc(); } });
    items.push({ label: RT("m.cook.rumors"), onTap: () => openDialogueUI(RT("m.npc.cook"), [
      RT("m.cook.rumor1"),
      C.npc.explorer.keep.replace("{name}", C.boss.d3),
      RT("m.cook.rumor2"),
    ]) });
    openServicePanel(RT("m.inn.cookTitle"), RT("m.goldLine", { p1: myChar.gold }), [...talkRow("npc_cook", RT("m.npc.cook")), ...items]);
  }
  function restAtInn() {
    const cost = 30;
    if (myChar.gold < cost) { toast(RT("m.need30"), true); sfx.deny(); return; }
    closePanelUI(); saveChar({ gold: myChar.gold - cost }); transitioning = true;
    scene.tweens.add({ targets: uiFade, alpha: 1, duration: 700, onComplete: () => {
      const zz = scene.add.text(screenW() / 2, screenH() / 2, "😴  Zzz...", { fontSize: "36px", color: "#e2e8f0" }).setOrigin(0.5).setScrollFactor(0).setDepth(250001);
      scene.time.delayedCall(1600, () => {
        zz.destroy(); saveChar({ hp: effMaxHp(), mp: effMaxMp() }); addBuff("rest", 15 * 60000); sfx.potion();
        toast(RT("m.rested"));
        scene.tweens.add({ targets: uiFade, alpha: 0, duration: 600, onComplete: () => { transitioning = false; } });
      });
    } });
  }
  function openRestNpc() {
    openServicePanel(RT("m.inn.title"), RT("m.inn.quote"), [
      { label: RT("m.inn.rent"), sub: RT("m.inn.rentSub"), can: myChar.gold >= 30, onTap: restAtInn, primary: true },
    ]);
  }
  function respecCost() { return 150 + 25 * myChar.level; }
  function openBountyUI() {
    const bs = bountyState(), list = bountyList(bs), all = P.STONES.fill.name;
    const items = list.map((b) => {
      const prog = Math.min(b.n, bs.prog[b.i] || 0), claimed = bs.claimed.includes(b.i), done = prog >= b.n, name = bountyName(b);
      return {
        label: claimed ? RT("m.bounty.claimed", { p1: name }) : RT("m.bounty.row", { p1: name, prog, p3: b.n, p5: done ? RT("m.bounty.claimTail") : "" }),
        sub: RT("m.bounty.reward", { p1: b.gold, p2: b.xp, p3: MATERIALS[b.kind].icon, p4: b.mat }),
        can: done && !claimed, primary: true,
        onTap: () => {
          const st = bountyState();
          if (st.day !== bs.day || st.claimed.includes(b.i)) return openBountyUI();
          const got = [...st.claimed, b.i]; saveChar({ bounty: { ...st, claimed: got } });
          addMaterials({ [b.kind]: b.mat }, true); sfx.quest();
          gainReward(b.xp, b.gold, RT("m.bounty.claimToast", { p1: name, p2: b.gold, p3: b.xp }));
          if (st.kinds && got.length === list.length) { const s = myChar.gear.stones; s.fill = (s.fill || 0) + 1; gearChanged(); toast(RT("m.bounty.allDone", { p1: all })); }
          openBountyUI();
        },
      };
    });
    items.push(echoItem());
    items.push({ label: RT("m.back"), onTap: () => openTrainerNpc() });
    openServicePanel(RT("m.bounty.title"), bs.kinds ? RT("m.bounty.all", { p1: all }) : "", items);
  }
  // ---- บททดสอบสำนัก: ปราบบอสเป้าหมายโดยไม่ใช้ขวดหรือยาตั้งแต่บอสเริ่มเสียเลือด ----
  const zoneBossOf = (key) => monsters.find((m) => m.boss && !m.dungeon && (m.bossKey || m.kind) === key);
  function zoneBossName(key) { const m = zoneBossOf(key); return m ? m.title.replace("👑 ", "") : key; }
  function trialPotion() {
    const m = zoneBossOf(myChar.gear.school.trial);
    if (m && m.alive && m.hp < m.maxHp && !m.trialVoid) { m.trialVoid = true; toast("⚠️ " + RT("m.trial.void")); }
  }
  function trialKill(m) {
    const s = myChar.gear.school; if (!s.trial || m !== zoneBossOf(s.trial) || m.trialVoid) return;
    s.trial = null; s.open = true; sfx.quest(); toast(RT("m.trial.pass"));
  }
  function trialItem() {
    const s = myChar.gear.school, low = myChar.level < P.TRIAL_LEVEL, key = s.trial || P.trialBoss(myChar.zoneBossKills);
    return { label: RT("m.trial.take"), sub: low ? RT("s.needLevel", { p1: P.TRIAL_LEVEL }) : RT("s.trialOn", { p1: zoneBossName(key) }), can: !low && !s.trial, primary: true,
      onTap: () => { s.trial = key; saveChar({ gear: myChar.gear }); sfx.quest(); toast("📜 " + RT("s.trialOn", { p1: zoneBossName(key) })); openTrainerNpc(); } };
  }
  // ---- ฤๅษีข้าง Map Shrine: ร้านยันต์ + ล้างเส้นทางวิชา ----
  function nearRishi() { return currentArea.id === "world" && Math.hypot(myX - RISHI.x, myY - RISHI.y) < 3; }
  function openRishiNpc() {
    const cost = P.pathResetCost(myChar.level), used = P.pathUsed(myChar.gear.paths);
    openServicePanel(RT("m.rishi.title"), RT("m.goldLine", { p1: myChar.gold.toLocaleString() }), [
      { label: RT("m.rishi.yants"), onTap: () => { closePanelUI(); yantUi.openShop(); }, primary: true },
      { label: RT("m.rishi.paths"), onTap: () => { closePanelUI(); treeUi.toggle(true); }, primary: true },
      { label: RT("m.rishi.reset", { p1: cost }), sub: RT("m.rishi.resetSub", { p1: used }), can: used > 0 && myChar.gold >= cost, onTap: () => {
        if (myChar.gold < cost) return;
        myChar.gear.paths = P.pathClean(null, 0); saveChar({ gold: myChar.gold - cost }); gearChanged(); sfx.levelUp(); toast(RT("m.rishi.resetDone", { p1: used })); openRishiNpc();
      } },
    ]);
  }
  function openTrainerNpc() {
    const hasSkills = Object.keys(myChar.skillLv || {}).length > 0;
    openServicePanel(RT("m.camp.title"), "", [
      ...talkRow("npc_trainer", RT("m.npc.trainer")),
      ...(myChar.gear.school.open ? [] : [trialItem()]),
      { label: RT("m.camp.bounty"), onTap: () => openBountyUI(), primary: true },
      { label: RT("m.camp.respec", { p1: respecCost() }), sub: RT("m.camp.respecSub"), can: hasSkills && myChar.gold >= respecCost(),
        onTap: () => {
          saveChar({ gold: myChar.gold - respecCost(), skillLv: {}, skillPoints: Math.max(0, myChar.level - 1) });
          sfx.levelUp(); toast(RT("m.camp.respecDone", { p1: Math.max(0, myChar.level - 1) })); openTrainerNpc();
        } },
    ]);
  }
  const TRAVEL_SPOTS = [
    { icon: "🏡", name: C.place.village, x: HOME.x, y: HOME.y }, { icon: "❄️", name: C.biome.snow, x: 17.5, y: 16.6 }, { icon: "🏜️", name: C.biome.desert, x: 29, y: 14.5 },
    { icon: "🌲", name: C.place.north, x: 14, y: 7.5 }, { icon: "🏰", name: C.place.castle, x: DOOR_POS.x + 0.9, y: DOOR_POS.y + 1.4 },
  ];
  function openStableNpc() {
    openServicePanel(RT("m.stable.title"), RT("m.stable.quote"),
      travelDestinations().map((sp) => ({ label: RT("m.stable.go", { p1: sp.icon, p2: sp.name }), can: myChar.gold >= 20, primary: true,
        onTap: () => { saveChar({ gold: myChar.gold - 20 }); closePanelUI(); sfx.open(); enterArea("world", sp.x, sp.y); } })));
  }
  function openRangeNpc() {
    openServicePanel(RT("m.range.title"), RT("m.range.best", { p1: myChar.rangeBest || 0 }), [
      { label: RT("m.range.play"), can: myChar.gold >= 20, onTap: startRange, primary: true },
      { label: RT("m.talk"), onTap: () => openDialogueUI(RT("m.npc.master"), [RT("m.master.line1"), RT("m.master.line2")]) },
    ]);
  }

  // ---- มินิเกมยิงเป้า ----
  let rg = null;
  function startRange() {
    if (myChar.gold < 20) { toast(RT("m.need20"), true); sfx.deny(); return; }
    saveChar({ gold: myChar.gold - 20 }); closePanelUI(); sfx.skillCast();
    rg = { end: Date.now() + 25000, score: 0, hits: 0, nextSpawn: 0, targets: [],
      hud: scene.add.text(0, 0, "", { fontSize: "18px", color: "#fde68a", fontStyle: "bold", stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(260000) };
    toast(RT("m.range.start"));
  }
  function spawnRangeTarget() {
    const w = screenW(), h = screenH(), r = Phaser.Math.Between(26, 38);
    const x = Phaser.Math.Between(r + 10, Math.max(r + 11, w - r - 10)), y = Phaser.Math.Between(100 + r, Math.max(101 + r, h - 140 - r));
    const cont = scene.add.container(x, y).setScrollFactor(0).setDepth(260000);
    const c1 = scene.add.circle(0, 0, r, 0xdc2626).setStrokeStyle(2, 0x7f1d1d), c2 = scene.add.circle(0, 0, r * 0.66, 0xf8fafc), c3 = scene.add.circle(0, 0, r * 0.33, 0xdc2626);
    cont.add([c1, c2, c3]);
    c1.setInteractive({ useHandCursor: true });
    const t = { cont, r, born: Date.now(), life: 1500, done: false };
    c1.on("pointerdown", (ptr) => hitRangeTarget(t, ptr));
    rg.targets.push(t);
    cont.setScale(0.2); scene.tweens.add({ targets: cont, scale: 1, duration: 150, ease: "Back.easeOut" });
  }
  function hitRangeTarget(t, ptr) {
    if (!rg || t.done) return;
    t.done = true;
    const d = Math.hypot(ptr.x / RES - t.cont.x, ptr.y / RES - t.cont.y) / t.r, pts = d < 0.25 ? 10 : d < 0.55 ? 6 : 3;
    rg.score += pts; rg.hits++; sfx.hit();
    const fx = scene.add.text(t.cont.x, t.cont.y, `+${pts}`, { fontSize: "26px", color: pts === 10 ? "#fde047" : "#ffffff", fontStyle: "bold", stroke: "#000000", strokeThickness: 5 }).setOrigin(0.5).setScrollFactor(0).setDepth(260001);
    scene.tweens.add({ targets: fx, y: fx.y - 40, alpha: 0, duration: 600, onComplete: () => fx.destroy() });
    scene.tweens.add({ targets: t.cont, scale: 0, duration: 120, onComplete: () => t.cont.destroy() });
  }
  function finishRange() {
    const sc2 = rg.score;
    rg.hud.destroy(); rg.targets.forEach((t) => { if (t.cont && t.cont.scene) t.cont.destroy(); });
    rg = null;
    const best = Math.max(myChar.rangeBest || 0, sc2);
    saveChar({ rangeBest: best });
    if (sc2 >= 80) saveChar({ potions: myChar.potions + 1 });
    if (sc2 >= 140) addMaterials({ soul: 3 });
    sfx.quest();
    gainReward(sc2, sc2 * 2, RT("m.range.done", { sc2, p2: sc2 >= best && sc2 > 0 ? RT("m.range.newBest") : "", p3: sc2 * 2, p4: sc2 >= 80 ? " 🧪1" : "", p5: sc2 >= 140 ? " 💀3" : "" }));
  }
  function updateRange(nowMs) {
    if (!rg) return;
    const left = Math.max(0, (rg.end - nowMs) / 1000);
    rg.hud.setText(RT("m.range.hud", { p1: rg.score, p2: left.toFixed(1) })).setPosition(screenW() / 2, 76);
    rg.targets = rg.targets.filter((t) => {
      if (!t.done && nowMs - t.born > t.life) { t.done = true; scene.tweens.add({ targets: t.cont, scale: 0, alpha: 0, duration: 150, onComplete: () => t.cont.destroy() }); }
      return !(t.done && (!t.cont || !t.cont.scene));
    });
    if (left > 0 && nowMs > rg.nextSpawn) { spawnRangeTarget(); rg.nextSpawn = nowMs + Math.max(380, 800 - (25 - left) * 14); }
    if (left <= 0) finishRange();
  }

  // ---- หุ่นซ้อม ----
  const trainingDummies = [];
  function dummyHit(dm, dmg) {
    const now = Date.now();
    dm.hits.push([now, dmg]); dm.total += dmg;
    dm.hits = dm.hits.filter((h) => now - h[0] < 5000);
    const dps = Math.round(dm.hits.reduce((a, h) => a + h[1], 0) / 5);
    const p = toIso(dm.x, dm.y);
    floatDamage(p.x, p.y - 44, `-${dmg}`, "#fb923c");
    scene.tweens.add({ targets: dm.spr, angle: 8, duration: 70, yoyo: true });
    flashFlicker(dm.spr);
    dm.txt.setText(RT("m.dummy.total", { p1: dm.total, dps }));
    sfx.hit();
  }

  // ---- สร้างห้องภายในอาคารทั้งหมด ----
  const FURN = {
    table:   { hw: 26, hh: 13, H: 16, c: [0xb98550, 0x8a6035, 0x6b4824], r: 0.5 },
    counter: { hw: 30, hh: 15, H: 22, c: [0xc99a62, 0x93673a, 0x6f4d29], r: 0.55 },
    bed:     { hw: 28, hh: 14, H: 12, c: [0xb54a4a, 0x7d3434, 0x5f2727], r: 0.55 },
    anvil:   { hw: 14, hh: 7, H: 16, c: [0x6b7280, 0x4b5563, 0x374151], r: 0.4 },
    forge:   { hw: 24, hh: 12, H: 34, c: [0x3f3f46, 0x57534e, 0x44403c], r: 0.7, glow: 0xff6a1a },
    barrel:  { hw: 12, hh: 6, H: 24, c: [0x9c6b3a, 0x7a5028, 0x5f3c1c], r: 0.4 },
    stove:   { hw: 22, hh: 11, H: 28, c: [0x44403c, 0x78716c, 0x57534e], r: 0.65, glow: 0xffa43a },
    board:   { hw: 24, hh: 10, H: 40, c: [0x8a6035, 0x6b4824, 0x5a3c1d], r: 0.6 },
    hay:     { hw: 20, hh: 10, H: 18, c: [0xe3c15e, 0xc9a53f, 0xa8872c], r: 0.5 },
    target:  { hw: 10, hh: 5, H: 44, c: [0xb98550, 0xdc2626, 0xf8fafc], r: 0.4 },
  };
  function buildInteriors(sc) {
    makeBoxTexture(sc, "iw_wall", { hw: 32, hh: 16, H: 34, top: 0xa8794a, left: 0x7b5632, right: 0x5e4125, line: 0x4a331c, edge: 0x35230f });
    Object.entries(FURN).forEach(([k, f]) => makeBoxTexture(sc, "f_" + k, { hw: f.hw, hh: f.hh, H: f.H, top: f.c[0], left: f.c[1], right: f.c[2], line: 0x3a2a14, edge: 0x2a1c0c }));
    if (!sc.textures.exists("f_dummy")) {
      const g = sc.add.graphics();
      g.fillStyle(0x6b4824, 1); g.fillRect(16, 28, 6, 30); g.fillRect(4, 24, 30, 6);
      g.fillStyle(0xd4b37a, 1); g.fillCircle(19, 14, 11); g.lineStyle(1.5, 0x7a5a2c, 1); g.strokeCircle(19, 14, 11);
      g.fillStyle(0xdc2626, 1); g.fillCircle(19, 14, 6); g.fillStyle(0xf8fafc, 1); g.fillCircle(19, 14, 3);
      g.generateTexture("f_dummy", 38, 60); g.destroy();
    }
    const NPC_H = 34;
    const handlers = { smith: openSmithNpc, cook: openCookNpc, rest: openRestNpc, trainer: openTrainerNpc, stable: openStableNpc, range: openRangeNpc };
    INTERIOR_DEFS.forEach((def) => {
      bakeAreaFloor(sc, def);
      areaWalls[def.id] = [];
      const wallAt = (gx, gy) => {
        const p = toIso(gx, gy);
        const img = sc.add.image(p.x, p.y, "iw_wall").setOrigin(0.5, 51 / 68).setDepth(isoDepth(gx, gy));
        areaWalls[def.id].push({ img, x: gx, y: gy, depth: isoDepth(gx, gy) });
      };
      for (let gx = def.ox - 1; gx <= def.ox + def.w; gx++) for (let gy = def.oy - 1; gy <= def.oy + def.h; gy++) {
        if (gx === def.ox - 1 || gx === def.ox + def.w || gy === def.oy - 1 || gy === def.oy + def.h) wallAt(gx, gy);
      }
      for (let k = 2; k < def.w; k += 4) { const p = toIso(def.ox + k, def.oy - 1); addTorchGlow(sc, p.x, p.y - 22); }
      // เฟอร์นิเจอร์
      def.furn.forEach(([kind, rx, ry]) => {
        const f = FURN[kind], gx = def.ox + rx, gy = def.oy + ry, p = toIso(gx, gy);
        const img = sc.add.image(p.x, p.y, "f_" + kind).setOrigin(0.5, (1 + f.hh + f.H) / (2 * f.hh + f.H + 2)).setDepth(isoDepth(gx, gy));
        areaWalls[def.id].push({ img, x: gx, y: gy, depth: isoDepth(gx, gy) });
        treePositions.push({ x: gx, y: gy, r: f.r });
        if (f.glow) softGlow(sc, p.x, p.y - f.H - 2, 15, f.glow, 0.7, 0.3, 1.3, 450 + Math.random() * 300);
        if (kind === "board") {
          interactables.push({ area: def.id, x: gx, y: gy + 1, r: 1.8, label: RT("m.bounty.view"), action: () => openBountyUI() });
        }
      });
      // หุ่นซ้อม
      if (def.dummy) {
        const gx = def.ox + def.dummy[0], gy = def.oy + def.dummy[1], p = toIso(gx, gy);
        const spr = sc.add.image(p.x, p.y + 8, "f_dummy").setOrigin(0.5, 1).setDepth(isoDepth(gx, gy));
        const txt = sc.add.text(p.x, p.y - 62, RT("m.dummy.label"), { fontSize: "11px", color: "#fde68a", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(99990);
        trainingDummies.push({ x: gx, y: gy, area: def.id, spr, txt, total: 0, hits: [] });
        treePositions.push({ x: gx, y: gy, r: 0.4 });
      }
      // NPC ประจำร้าน
      const [img, name, nx, ny, kind] = def.npc;
      const gx = def.ox + nx, gy = def.oy + ny, p = toIso(gx, gy);
      const npc = makeNpcSprite(sc, img, p.x, p.y, isoDepth(gx, gy), def.id);
      sc.add.text(p.x, p.y - 58, name, { fontSize: "10px", color: "#fde68a", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(isoDepth(gx, gy) + 1);
      treePositions.push({ x: gx, y: gy, r: 0.45 });
      interactables.push({ area: def.id, x: gx, y: gy, r: 2.1, k: "talk", label: talkLabel(name), action: handlers[kind] });
      npc.on("pointerdown", () => { if (Math.hypot(myX - gx, myY - gy) < 2.8) interact(); else toast(RT("m.walkCloser"), true); });
      // ประตูออก + ประตูทางเข้าในโลกภายนอก
      const worldDoor = { x: def.world.dx, y: def.world.dy };
      addPortal(sc, def.id, { x: def.ox + 1, y: def.oy + def.h - 1 }, "🚪", RT("m.exitBuilding"), 0xfb923c, () => enterArea("world", worldDoor.x + 0.7, worldDoor.y + 0.9));
      addPortal(sc, "world", worldDoor, def.world.emoji, RT("m.enterPlace", { p1: def.name }), 0xfbbf24, () => enterArea(def.id, def.ox + 2, def.oy + def.h - 2));
    });
  }

  // ================= ถ้ำผลึก =================
  // ผลึกหลายเหลี่ยม: เหลี่ยมมืด/กลาง/สว่าง + ฐานหินฝังดิน สีตามไบโอม (ไม่ใช่ฟ้า-ม่วงพาสเทลเหมือนเดิม)
  const CRYSTAL_PAL = {
    start: [0x0f4f66, 0x2f95b5, 0x9fe6f7, 0x7dd3fc], desert: [0x7a4a12, 0xd08a2a, 0xffe29a, 0xfbbf24], snow: [0x3b6a99, 0x86bde8, 0xeaf7ff, 0xbae6fd], badlands: [0x7a2c0c, 0xe0782a, 0xffd89a, 0xfb923c],
    swamp: [0x14543a, 0x35b27a, 0xc2ffd6, 0x6ee7b7], volcano: [0x6b1f08, 0xe4571a, 0xffcf8a, 0xf97316], frost: [0x3b6a99, 0x86bde8, 0xeaf7ff, 0xbae6fd], wastes: [0x3d3060, 0x7e68b4, 0xd0c0f5, 0xa78bfa], abyss: [0x2a1066, 0x8b4be0, 0xe6bfff, 0xc084fc],
  };
  function crystalKey(bio) { return "cv_crystal_" + (CRYSTAL_PAL[bio] ? bio : "start"); }
  function makeCrystalTexture(sc) {
    if (sc.textures.exists("cv_crystal")) return;
    const hex = (c) => "#" + c.toString(16).padStart(6, "0");
    const draw = (pal) => {
      const cv = document.createElement("canvas"); cv.width = 48; cv.height = 56; const x = cv.getContext("2d"), [dk, md, lt] = pal;
      x.fillStyle = "rgba(0,0,0,0.32)"; x.beginPath(); x.ellipse(26, 52, 21, 5, 0, 0, 7); x.fill();
      x.fillStyle = "#4a443c"; x.beginPath(); x.ellipse(24, 50, 19, 6, 0, 0, 7); x.fill(); x.fillStyle = "#6e665a"; x.beginPath(); x.ellipse(21, 48.5, 14, 4, 0, 0, 7); x.fill();
      const shard = (cx, base, w, h, lean) => { // แท่งหกเหลี่ยม: หน้าซ้ายมืด หน้าขวาสว่าง ปลายแหลมสว่างสุด
        const tx = cx + lean, ty = base - h, hw = w / 2, sh = h * 0.22;
        x.fillStyle = hex(dk); x.beginPath(); x.moveTo(cx - hw, base); x.lineTo(cx - hw, ty + sh); x.lineTo(tx, ty); x.lineTo(cx, ty + sh * 1.3); x.lineTo(cx, base); x.closePath(); x.fill();
        x.fillStyle = hex(md); x.beginPath(); x.moveTo(cx, base); x.lineTo(cx, ty + sh * 1.3); x.lineTo(tx, ty); x.lineTo(cx + hw, ty + sh); x.lineTo(cx + hw, base); x.closePath(); x.fill();
        x.fillStyle = hex(lt); x.globalAlpha = 0.9; x.beginPath(); x.moveTo(tx, ty); x.lineTo(cx + hw, ty + sh); x.lineTo(cx, ty + sh * 1.3); x.closePath(); x.fill(); x.globalAlpha = 1;
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - hw + 0.6, base - 2); x.lineTo(cx - hw + 0.6, ty + sh); x.lineTo(tx, ty + 0.5); x.stroke();
        x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 0.7; x.beginPath(); x.moveTo(cx, base); x.lineTo(cx, ty + sh * 1.3); x.stroke();
      };
      shard(11, 50, 8, 22, -1); shard(37, 50, 8, 26, 1); shard(30, 51, 9, 34, 1); shard(19, 51, 11, 44, 0); shard(26, 52, 7, 24, -1);
      x.fillStyle = "#5b5449"; x.beginPath(); x.ellipse(13, 51, 6, 2.6, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(36, 51, 7, 3, 0, 0, 7); x.fill();
      return cv;
    };
    for (const [bio, pal] of Object.entries(CRYSTAL_PAL)) { const k = "cv_crystal_" + bio; if (!sc.textures.exists(k)) sc.textures.addCanvas(k, draw(pal)); }
    sc.textures.addCanvas("cv_crystal", draw(CRYSTAL_PAL.start)); // ชื่อเดิม (ถ้ามีที่อื่นอ้าง)
  }
  function addGlow(sc, x, y, color, rad, dur) {
    return softGlow(sc, x, y, rad || 22, color, 0.5, 0.2, 1.25, dur || 900 + Math.random() * 700);
  }
  const crystalArt = (sc, p, bio, k, flip) => RpgSprites.prop(sc, "way", "crystal_" + (bio === "frost" ? "snow" : CRYSTAL_PAL[bio] ? bio : "start"), p.x, p.y, k, flip);
  function addCrystal(sc, gx, gy, area, bio, dur) {
    const p = toIso(gx, gy), pal = CRYSTAL_PAL[bio] || CRYSTAL_PAL.start, flip = ((gx * 7 + gy * 3) | 0) % 2 === 0, art = crystalArt(sc, p, bio, 0.62, flip);
    if (art) { treePositions.push({ x: gx, y: gy, r: 0.5, area }); art.setDepth(isoDepth(gx, gy)); return [art, addGlow(sc, p.x, p.y - 16, pal[3], 18, dur)]; }
    const img = sc.add.image(p.x, p.y + 6, crystalKey(bio)).setOrigin(0.5, 0.96).setDepth(isoDepth(gx, gy)).setFlipX(flip);
    treePositions.push({ x: gx, y: gy, r: 0.5, area });
    return [img, addGlow(sc, p.x, p.y - 16, pal[3], 18, dur)];
  }
  // พื้น กำแพง ผลึกของถ้ำ 1 แห่ง · spots = จุดสำคัญที่ห้ามมีผลึกทับ · คืนภาพทุกชิ้นที่สร้าง (แมพของม้วนลบทิ้งแล้วสร้างใหม่)
  function buildCaveArea(sc, def, spots) {
    const objs = [bakeAreaFloor(sc, def)];
    areaWalls[def.id] = [];
    const wallAt = (gx, gy, collide) => {
      const p = toIso(gx, gy), img = sc.add.image(p.x, p.y, "cv_wall").setOrigin(0.5, 51 / 68).setDepth(isoDepth(gx, gy));
      areaWalls[def.id].push({ img, x: gx, y: gy, depth: isoDepth(gx, gy) }); objs.push(img);
      if (collide) treePositions.push({ x: gx, y: gy, r: 0.74, area: def.id });
    };
    for (let gx = def.ox - 1; gx <= def.ox + def.w; gx++) for (let gy = def.oy - 1; gy <= def.oy + def.h; gy++) {
      if (gx === def.ox - 1 || gx === def.ox + def.w || gy === def.oy - 1 || gy === def.oy + def.h) wallAt(gx, gy, false);
    }
    const isOpen = (x, y) => x >= 0 && x < def.w && y >= 0 && y < def.h && def.open[y][x];
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      if (def.open[y][x]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (isOpen(x + dx, y + dy)) { near = true; break; }
      if (near) wallAt(def.ox + x, def.oy + y, true);
    }
    // กลุ่มผลึกบนพื้น (เป็นสิ่งกีดขวาง) หลีกเลี่ยงจุดสำคัญ
    const keep = [[1, def.h - 2], [def.w - 2, 1], ...spots];
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      if (!def.open[y][x] || keep.some(([kx, ky]) => Math.hypot(kx - x, ky - y) < 2.4)) continue;
      if (slotHash(def.seed * 131 + x * 17 + y * 7) < 0.045) objs.push(...addCrystal(sc, def.ox + x, def.oy + y, def.id));
    }
    return objs;
  }
  // แก่นผลึกที่ก้นถ้ำชั้น 2: ผลึก 3 ก้อนซ้อนกัน แสงเต้นรอบละ 4 วินาที ปากถ้ำในโลกนอกเต้นจังหวะเดียวกัน
  // ผนึก = หินปิด ไม่มีแสง · ใช้ = ผลึกมืด ไม่มีแสง
  const CORE_BEAT = 2000, CORE_POS = { x: 21.5, y: 1 }, coreArt = { crystals: [], stones: [], glows: [] };
  function buildCore(sc, def) {
    const gx = def.ox + CORE_POS.x, gy = def.oy + CORE_POS.y, bio = "start", color = CRYSTAL_PAL[bio][3];
    [[-0.35, 0.25, 1.1, true], [0.4, -0.2, 1.2, false], [0, 0, 1.6, false]].forEach(([dx, dy, k, flip]) => {
      const p = toIso(gx + dx, gy + dy);
      const art = crystalArt(sc, p, bio, k, flip) || sc.add.image(p.x, p.y + 6, crystalKey(bio)).setOrigin(0.5, 0.96).setScale(k).setFlipX(flip);
      coreArt.crystals.push(art.setDepth(isoDepth(gx + dx, gy + dy)));
    });
    [["rock_c", -0.5, 0.1, 1.1], ["rock_c", 0.2, -0.5, 1.1], ["rock_c", 0, 0, 1.5], ["rock_a", -0.2, 0.7, 1.1], ["rock_a", 0.7, -0.1, 1.1], ["rock_b", 0.5, 0.6, 1.2]].forEach(([name, dx, dy, k], i) => {
      const p = toIso(gx + dx, gy + dy);
      const art = RpgSprites.prop(sc, "start", name, p.x, p.y, k, i % 2 === 1) || sc.add.image(p.x, p.y, "cv_wall").setOrigin(0.5, 51 / 68).setScale(0.6);
      coreArt.stones.push(art.setTint(def.tint).setDepth(isoDepth(gx + dx, gy + dy) + 0.1));
    });
    const p = toIso(gx, gy);
    coreArt.glows.push(softGlow(sc, p.x, p.y - 46, 58, color, 0.75, 0.2, 1.2, CORE_BEAT));
    treePositions.push({ x: gx, y: gy, r: 0.7, area: def.id });
    interactables.push({ area: def.id, x: gx, y: gy, r: 2.2, k: "talk", label: RT("m.coreListen"), action: () => openStoryDialogue("cave_core") });
  }
  function syncCore() {
    const end = window.RpgStory.ending(storyState());
    coreArt.glows.forEach((o) => o.setVisible(!end));
    coreArt.stones.forEach((o) => o.setVisible(end === "seal"));
    coreArt.crystals.forEach((o) => { if (end === "use") o.setTint(0x2b3350); else o.clearTint(); o.setVisible(end !== "seal"); });
  }
  // ผังของม้วนที่เปิด: ลบของแมพก่อนหน้าแล้วสร้างใหม่ทั้งพื้นที่
  let mapObjs = [];
  function buildMapArea(L) {
    const def = MAP_DEF, sc = scene;
    groundLoot.filter((g) => g.area === def.id).forEach(removeGround); // ของที่ทิ้งไว้ในแผนที่ก่อนหน้า (ผังเปลี่ยนแล้ว)
    mapObjs.forEach((o) => { sc.tweens.killTweensOf(o); o.destroy(); });
    for (let i = treePositions.length - 1; i >= 0; i--) if (treePositions[i].area === def.id) treePositions.splice(i, 1);
    if (hud.miniArea === def.id) { hud.miniImg.setTexture(hud.mini.world.key); hud.miniArea = null; }
    ["mini_", "floor_"].forEach((k) => { if (sc.textures.exists(k + def.id)) sc.textures.remove(k + def.id); });
    def.open = L.open; def.seed = L.seed;
    mapObjs = buildCaveArea(sc, def, [...L.mons, L.boss]);
    bakeCaveMini(sc, def);
  }
  function buildCaves(sc) {
    makeBoxTexture(sc, "cv_wall", { hw: 32, hh: 16, H: 34, top: 0x4a5578, left: 0x333c5a, right: 0x252c45, line: 0x1b2136, edge: 0x121729 });
    makeCrystalTexture(sc);
    [...CAVE_DEFS, MAP_DEF].forEach((def, di) => {
      if (!def.isMap) { // แมพของม้วนสร้างตอนเปิด (buildMapArea)
        const spots = [...def.chests.map((c) => [c.x, c.y]), ...def.mons.map((m) => [m[1], m[2]]), [def.boss[1], def.boss[2]]];
        def.open = P.genCave({ ...def, spots }); buildCaveArea(sc, def, spots);
      }
      // พอร์ทัล
      const down = { x: def.ox + 1, y: def.oy + def.h - 2 }, up = { x: def.ox + def.w - 2, y: def.oy + 1 };
      const next = CAVE_DEFS[di + 1], prev = CAVE_DEFS[di - 1];
      if (def.isMap) addPortal(sc, def.id, down, "🚪", RT("m.exitMap"), 0xc4a0e8, () => enterArea("world", MAP_DEVICE.x + 1.0, MAP_DEVICE.y + 0.8));
      else if (di === 0) addPortal(sc, def.id, down, "🚪", RT("m.exitCave"), 0x38bdf8, () => enterArea("world", CAVE_ENTRANCE.x + 1.0, CAVE_ENTRANCE.y + 0.8));
      else addPortal(sc, def.id, down, "⬆️", RT("m.backUp"), 0x60a5fa, () => enterArea(prev.id, prev.ox + prev.w - 3, prev.oy + 2));
      if (next && !def.isMap) addPortal(sc, def.id, up, "⬇️", RT("m.goDeeper"), 0xa78bfa, () => enterArea(next.id, next.ox + 2, next.oy + next.h - 3));
      (def.chests || []).forEach((c) => {
        const gx = def.ox + c.x, gy = def.oy + c.y, spr = chestSprite(sc, gx, gy);
        const ch = { spr, gx, gy, floor: def.caveFloor, opened: false, reopenAt: 0, cave: true };
        interactables.push({ area: def.id, x: gx, y: gy, r: 1.5, k: "chest", label: RT("m.chestCrystal"), disabled: () => ch.opened && Date.now() < ch.reopenAt, action: () => openChest(ch) });
        treePositions.push({ x: gx, y: gy, r: 0.4 });
      });
      if (def.id === "c2") buildCore(sc, def);
    });
    // ทางเข้าถ้ำในโลกภายนอก: รอยแยกเรืองแสงข้างแนวภูเขาด้านตะวันตก
    const mouthBio = biomeAt(Math.round(CAVE_ENTRANCE.x), Math.round(CAVE_ENTRANCE.y));
    [[-0.5, -1.1], [0.9, -1.4], [-0.6, 1.0]].forEach(([dx, dy]) => coreArt.glows.push(addCrystal(sc, CAVE_ENTRANCE.x + dx, CAVE_ENTRANCE.y + dy, "world", mouthBio, CORE_BEAT)[1]));
    syncCore();
    addPortal(sc, "world", MAP_DEVICE, "🗺️", RT("m.mapAltar"), 0xc4a0e8, () => { if (mapsUi) mapsUi.toggle(true); });
    const c1 = CAVE_DEFS[0];
    addPortal(sc, "world", CAVE_ENTRANCE, "🕳️", RT("m.enterCaves"), 0x38bdf8, () => {
      if (myChar.level < 10) toast(RT("m.warnCave"));
      enterArea("c1", c1.ox + 2, c1.oy + c1.h - 3);
    });
  }

  // ================= โลกเปิด: ศิลาเดินทาง / หลุมโคลน-ลาวา / ก้อนหินยักษ์ =================
  function travelDestinations() {
    return [...TRAVEL_SPOTS.map((sp) => ({ ...sp })),
      ...WAYPOINTS.filter((w) => (myChar.waypoints || {})[w.id]).map((w) => ({ icon: "🔷", name: w.name, x: w.x + 1.3, y: w.y + 0.9, wpId: w.id }))];
  }
  function openWaypointUI(wp) {
    if (!(myChar.waypoints || {})[wp.id]) {
      saveChar({ waypoints: { ...(myChar.waypoints || {}), [wp.id]: true } });
      sfx.levelUp(); toast(RT("m.wpUnlock", { p1: wp.name }));
    }
    const items = travelDestinations().filter((d) => d.wpId !== wp.id).map((d) => ({
      label: RT("m.wp.go", { p1: d.icon, p2: d.name }), can: myChar.gold >= 10, primary: true,
      onTap: () => { saveChar({ gold: myChar.gold - 10 }); closePanelUI(); sfx.open(); enterArea("world", d.x, d.y); },
    }));
    openServicePanel(RT("m.wp.title"), wp.name, items);
  }
  function buildWorldExtras(sc) {
    makeCrystalTexture(sc);
    WAYPOINTS.forEach((wp) => {
      const p = toIso(wp.x, wp.y);
      const wbio = biomeAt(Math.round(wp.x), Math.round(wp.y));
      const art = crystalArt(sc, p, wbio, 1); if (art) RpgSprites.propShadow(sc, "way", art.frame.name, p.x, p.y);
      (art || sc.add.image(p.x, p.y + 6, crystalKey(wbio)).setOrigin(0.5, 0.96).setScale(1.5)).setDepth(isoDepth(wp.x, wp.y));
      addGlow(sc, p.x, p.y - 32, (CRYSTAL_PAL[wbio] || CRYSTAL_PAL.start)[3], 30);
      sc.add.text(p.x, p.y - 86, RT("m.wp.label", { p1: wp.name }), { fontSize: "10px", color: "#bae6fd", align: "center", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(isoDepth(wp.x, wp.y) + 2);
      treePositions.push({ x: wp.x, y: wp.y, r: 0.7 });
      addPortal(sc, "world", { x: wp.x, y: wp.y }, "", RT("m.wp.use"), 0x7dd3fc, () => openWaypointUI(wp));
    });
    for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
      const pl = poolAt(gx, gy);
      if (!pl) continue;
      treePositions.push({ x: gx, y: gy, r: 0.72 });
      if (pl === "lava") { const lp = toIso(gx, gy); addGlow(sc, lp.x, lp.y - 4, 0xf97316, 20); }
    }
    buildMtnVariants(sc);
    if (sc.textures.exists("mtn_0")) { // เทือกเขา: สไปรต์ภูเขาเรียงตามความสูง (ยอดสูง = ลูกใหญ่หนาแน่น, ไหล่เขา = ลูกเล็กห่าง) ; การชนใช้ค่าความสูงโดยตรง
      for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
        const e = elevAt(gx, gy); if (e < 0.3) continue;
        const hh = slotHash(gx * 5.3 + gy * 2.9 + 3);
        if (hh >= (e > 0.5 ? 0.42 : 0.16)) continue;
        const ox = (slotHash(gx * 1.7 + gy * 9.1) - 0.5) * 0.8, oy = (slotHash(gx * 8.3 + gy * 1.3) - 0.5) * 0.8, p = toIso(gx + ox, gy + oy), idx = Math.floor(slotHash(gx + gy * 3.7) * 8) % 8;
        addMountain(sc, p, gx, gy, idx, (e > 0.5 ? 0.6 + 0.3 * e : 0.36 + 0.4 * e) * MTN_SC).setDepth(isoDepth(gx + ox, gy + oy));
      }
    }
    if (sc.textures.exists("mtn_0")) {
      for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
        const bio = biomeAt(gx, gy);
        if (bio !== "badlands" && bio !== "volcano" && bio !== "abyss" && bio !== "wastes") continue;
        if (slotHash(gx * 3.7 + gy * 11.3 + 9) >= 0.011 || poolAt(gx, gy) || trailStr(gx, gy) > 0.2) continue;
        if (gx < 3 || gy < 3 || gx > GRID_W - 4 || gy > GRID_H - 4) continue;
        if (WAYPOINTS.some((w) => Math.hypot(gx - w.x, gy - w.y) < 5) || NEW_BOSS_SPOTS.some(([bx, by]) => Math.hypot(gx - bx, gy - by) < 5)) continue;
        const p = toIso(gx, gy), idx = Math.floor(slotHash(gx + gy * 7.1) * 8) % 8;
        addMountain(sc, p, gx, gy, idx, 0.62 * MTN_SC).setDepth(isoDepth(gx, gy));
        treePositions.push({ x: gx, y: gy, r: 0.95 });
      }
    }
    buildPasses(sc);
  }
  // ช่องเขา: หน้าผาสองข้างทาง + คบไฟ/เสาปากช่อง + ป้าย ให้เห็นเป็นทางเข้าชัดเจน
  function buildPasses(sc) {
    if (!sc.textures.exists("mtn_0")) return;
    for (const ps of mountainPasses()) {
      const rim = (a, b, sc2, idx) => {
        const gx = ps.cx + ps.tx * a + ps.nx * b, gy = ps.cy + ps.ty * a + ps.ny * b, p = toIso(gx, gy);
        addMountain(sc, p, gx, gy, idx, sc2, idx % 2 === 0).setDepth(isoDepth(gx, gy));
        return [gx, gy];
      };
      [-1, 1].forEach((sg, si) => {
        const d = ps.fl[si] + 1.1, h = Math.floor(slotHash(ps.cx * 3.1 + ps.cy + si) * 8) % 8;
        const c = rim(0, sg * d, 1.45, h); treePositions.push({ x: c[0], y: c[1], r: 1.2 });
        rim(ps.len * 0.5 + 0.4, sg * (d + 0.5), 1.1, (h + 3) % 8); rim(-ps.len * 0.5 - 0.4, sg * (d + 0.5), 1.1, (h + 5) % 8);
      });
      // เสา+คบไฟที่ปากช่องทั้งสองด้าน
      for (const [ex, ey, dir] of [[ps.a[0], ps.a[1], -1], [ps.b[0], ps.b[1], 1]]) for (const sg of [-1, 1]) {
        const gx = ex + ps.tx * dir * 0.9 + ps.nx * sg * 1.5, gy = ey + ps.ty * dir * 0.9 + ps.ny * sg * 1.5, p = toIso(gx, gy), dep = isoDepth(gx, gy);
        if (torchPost(sc, p, dep)) continue;
        sc.add.ellipse(p.x + 4, p.y, 16, 6, 0x000000, 0.3).setDepth(dep - 1);
        sc.add.rectangle(p.x, p.y - 12, 5, 24, 0x4a3b2c).setDepth(dep);
        sc.add.rectangle(p.x, p.y - 25, 9, 4, 0x2c241c).setDepth(dep + 1);
        softGlow(sc, p.x, p.y - 30, 16, 0xffb347, 0.6, 0.25, 1.3, 600 + Math.random() * 400); const core = sc.add.circle(p.x, p.y - 29, 4, 0xffe9a8, 0.95).setDepth(99101);
        sc.tweens.add({ targets: core, alpha: 0.55, duration: 280 + Math.random() * 250, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      const lp = toIso(ps.cx, ps.cy);
      sc.add.text(lp.x, lp.y - 54, RT("m.pass"), { fontSize: "11px", color: "#fde68a", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(isoDepth(ps.cx, ps.cy) + 5).setAlpha(0.85);
    }
  }

  function makeMonAnims(sc, name) {
    const ms = RpgSprites.monArt(name); if (!sc.textures.exists("mon_" + name)) return;
    for (let d = 0; d < 8; d++) {
      const mk = (state, frames, rate, rep) => { const key = `m_${name}_${state}_${d}`; if (!sc.anims.exists(key)) sc.anims.create({ key, frames: frames.map((frame) => ({ key: "mon_" + name, frame })), frameRate: rate, repeat: rep }); };
      for (const [state, [, rate, loop]] of Object.entries(ms.anims)) mk(state, RpgSprites.monFrames(name, state, d), rate, loop ? -1 : 0);
      mk("wind", RpgSprites.monFrames(name, "atk", d).slice(0, ms.hitAt - 1), 6, 0); // ง้างค้างระหว่างวงเตือน
    }
  }
  // ================= สร้างฉาก =================
  function create() {
    leanShapes();
    window.__createStarted = true; window.__dbg("create started");
    scene = this;
    // ----- แอนิเมชัน 8 ทิศของมอนสเตอร์ (ยืน/เดิน/โจมตี/ตาย) -----
    Object.keys(RpgSprites.MON).forEach((name) => makeMonAnims(this, name));
    this.input.once("pointerdown", ensureAudio);
    {
      // RpgKeys.accept (rpg-input.js): ไม่กลืน Ctrl/⌘/Alt และไม่รับตอนพิมพ์ในช่องกรอก/กล่องของ shell
      const kbm = this.game.input.keyboard, cv = this.game.canvas;
      window.addEventListener("keydown", (e) => { kbm.enabled = window.RpgKeys.accept(e); }, true);
      window.addEventListener("keyup", () => { kbm.enabled = true; }, true);
      cv.tabIndex = 0; cv.setAttribute("aria-label", "Himavanta");
      cv.addEventListener("pointerdown", () => cv.focus({ preventScroll: true }));
      cv.focus({ preventScroll: true });
    }
    cursors = this.input.keyboard.createCursorKeys();
    keys = this.input.keyboard.addKeys("W,A,S,D,SPACE,E");
    this.input.keyboard.on("keydown-SPACE", () => { ensureAudio(); doAttack(); });
    this.input.keyboard.on("keydown-E", () => { ensureAudio(); castSkill(0); });
    this.input.keyboard.on("keydown-F", () => { ensureAudio(); interact(); });
    this.input.keyboard.on("keydown-SHIFT", () => { ensureAudio(); dodgeRoll(); });
    // ปุ่มลัดแบบเกมออนไลน์: เปิด/ปิดหน้าต่างด้วยปุ่มเดิมซ้ำ
    const togglePanel = (fn, id) => () => {
      ensureAudio();
      if (uiPanelDim.visible) { closePanelUI(); if (hud.panelId === id) return; }
      if (controlsLocked()) return;
      sfx.open(); fn(); hud.panelId = id;
    };
    this.input.keyboard.on("keydown-B", togglePanel(() => openInventoryUI(), "bag"));
    this.input.keyboard.on("keydown-K", togglePanel(() => openSkillsUI(), "skills"));
    this.input.keyboard.on("keydown-L", togglePanel(() => openQuestUI(), "quest"));
    this.input.keyboard.on("keydown-C", togglePanel(() => openAppearanceUI(), "char"));
    this.input.keyboard.on("keydown-P", togglePanel(() => openShopUI(), "shop"));
    this.input.keyboard.on("keydown-M", () => { ensureAudio(); toggleBigMap(); });
    this.input.keyboard.on("keydown-Q", () => { ensureAudio(); usePotion(); });
    this.input.keyboard.on("keydown-R", () => { ensureAudio(); useManaPotion(); });
    this.input.keyboard.on("keydown-ESC", () => { if (hud.big) toggleBigMap(false); else if (uiPanelDim.visible) closePanelUI(); else { ensureAudio(); if (!controlsLocked()) { sfx.open(); openMenuUI(); } } });
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => this.input.keyboard.on("keydown-" + k, (e) => { ensureAudio(); castSkill(i, false, !!(e && e.repeat)); }));

    envOn = RpgSprites.hasProp(this, "start", "tree_large");
    // พื้น: ชั้นพิกเซลต่อเนื่อง (ครึ่งความละเอียด ขยายกลับด้วยฟิลเตอร์เรียบ) + ชั้นของประดับ/แอ่งลาวา อบเป็นภาพชิ้นละ 1024px
    const CH = 1024, PS = 2;
    for (let cy = 0; cy * CH < TEX_H; cy++) {
      for (let cx = 0; cx * CH < TEX_W; cx++) {
        const pkey = `groundPx_${cx}_${cy}`, ox = cx * CH, oy = cy * CH;
        const tw = Math.min(CH, Math.ceil(TEX_W - ox)), th = Math.min(CH, Math.ceil(TEX_H - oy));
        try {
          // กว้าง/สูงเกินชิ้นไป 1 พิกเซล: ไม่เป็นเลขยกกำลังสอง Phaser จึงไม่ตั้ง REPEAT (ขอบซ้ายไม่ดูดสีฝั่งขวามาเป็นเส้นตั้งกลางจอ) และทับรอยต่อด้วยข้อมูลเดียวกัน
          if (!this.textures.exists(pkey)) { const ct = this.textures.createCanvas(pkey, Math.ceil(tw / PS) + 1, Math.ceil(th / PS) + 1); bakeGroundChunk(ct.getContext(), ox, oy, tw + PS, th + PS, PS); ct.refresh(); }
          this.add.image(ox, oy, pkey).setOrigin(0, 0).setScale(PS).setDepth(-20001);
        } catch (e) { console.warn("pixel ground failed", e); __dbg("pixel ground failed: " + e); }
      }
    }
    // แพตช์หญ้าจริงคลุมพื้นเขียว (บล็อก 6x6 กระเบื้อง เว้นโซน Golden Sands)
    if (this.textures.exists("grass_patch") && !this.textures.exists("grass_soft")) { try { this.textures.addCanvas("grass_soft", softPatchCanvas(this.textures.get("grass_patch").getSourceImage())); } catch (e) { __dbg("grass_soft failed: " + e); } }
    for (const k of TREE_KEYS) if (this.textures.exists(k) && !this.textures.exists(k + "_c")) { try { this.textures.addCanvas(k + "_c", cleanTreeCanvas(this.textures.get(k).getSourceImage())); } catch (e) { __dbg("tree clean failed: " + e); } }
    if (envOn) { try { envGround = RpgGround.create(this, GROUND_SETS, groundSample, { w: TEX_W, h: TEX_H }); } catch (e) { __dbg("env ground failed: " + e); } }
    if (this.textures.exists("grass_patch") && !envGround) {
      const N = 6;
      for (let by = 0; by + N <= GRID_H; by += N) {
        for (let bx = 0; bx + N <= GRID_W; bx += N) {
          const cx = bx + (N - 1) / 2, cy = by + (N - 1) / 2;
          if (biomeAt(cx, cy) !== "start") continue;
          if (Math.hypot(cx - DESERT.x, cy - DESERT.y) < DESERT.r + 2.5) continue;
          if (Math.hypot(cx - SNOW.x, cy - SNOW.y) < SNOW.r + 2.5) continue;
          const gp = toIso(cx, cy);
          this.add.image(gp.x, gp.y, this.textures.exists("grass_soft") ? "grass_soft" : "grass_patch").setDisplaySize(N * TILE_W * 1.25, N * TILE_H * 1.25).setAlpha(0.5).setDepth(-19000).setTint(groundTint(cx, cy, "start"));
        }
      }
    }

    try { town = RpgTown.create(this, { calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches }); } catch (e) { __dbg("town failed: " + e); }
    if (window.__rpgDebug) window.__rpgDebug.town = town;
    // บ่อน้ำ: วาดเป็นวงรีนุ่ม ๆ หลายชั้น (แทนกระเบื้องไดมอนด์ที่ขอบหยัก)
    {
      const pc = toIso(POND.x0 + POND.w / 2 - 0.5, POND.y0 + POND.h / 2 - 0.5);
      const pw = POND.w * TILE_W * 0.62, ph = POND.h * TILE_H * 0.78, art = RpgSprites.prop(this, "start", "pond", pc.x, pc.y);
      if (art) alive(art.setDepth(-18000), "pond");
      const pg = this.add.graphics().setDepth(-18000);
      const layers = [[1.0, 0x2c4a3a, 0.9], [0.92, 0x23606a, 0.95], [0.78, 0x1d6f7c, 0.95], [0.6, 0x2a8a96, 0.8], [0.38, 0x5fb3bd, 0.35]];
      if (art) pg.destroy(); else for (const [f, col, al] of layers) { pg.fillStyle(col, al); pg.fillEllipse(pc.x, pc.y, pw * f, ph * f); }
      if (!art) pg.lineStyle(2, 0xa7d9df, 0.35).strokeEllipse(pc.x - pw * 0.08, pc.y - ph * 0.06, pw * 0.4, ph * 0.28);
    }

    // ของสูงที่บังตัวผู้เล่นได้ จางลงเหมือนอาคาร
    const tall = (name, gx, gy, flip) => { const o = townProp(this, name, gx, gy, flip); if (o) treeFade.push({ img: o, x: gx, y: gy, a: 1, hw: o.displayWidth / TILE_W + 0.4, h: o.displayHeight * o.originY }); return o; };
    function landmark(pos, color, emoji, textLabel, art) {
      const p = toIso(pos.x, pos.y);
      if (art) return this.add.text(p.x, p.y + 16, textLabel, { fontSize: "11px", color: "#e2e8f0", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5).setDepth(isoDepth(pos.x, pos.y) + 2);
      const glow = this.add.ellipse(p.x, p.y, 60, 26, color, 0.18).setDepth(isoDepth(pos.x, pos.y) - 2);
      this.tweens.add({ targets: glow, scaleX: 1.35, scaleY: 1.35, alpha: 0.05, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.add.ellipse(p.x, p.y, 60, 26, color, 0.3).setStrokeStyle(2, color).setDepth(isoDepth(pos.x, pos.y) - 1);
      const icon = this.add.text(p.x, p.y - 14, emoji, { fontSize: "22px" }).setOrigin(0.5).setDepth(isoDepth(pos.x, pos.y) + 2);
      this.tweens.add({ targets: icon, y: p.y - 18, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.add.text(p.x, p.y + 16, textLabel, { fontSize: "11px", color: "#e2e8f0" }).setOrigin(0.5).setDepth(isoDepth(pos.x, pos.y) + 2);
      return icon;
    }
    // ปราสาทเป็นฉากหลังของบอส — เว้นระยะห่างจากขอบแมพเยอะๆ ไม่ให้ภาพล้นออกไปนอกพื้นดินรูปข้าวหลามตัด
    const castleAnchorX = CASTLE_ANCHOR.x, castleAnchorY = CASTLE_ANCHOR.y;
    const castleP = toIso(castleAnchorX, castleAnchorY);
    RpgSprites.propShadow(this, "start", "castle", castleP.x, castleP.y);
    (RpgSprites.prop(this, "start", "castle", castleP.x, castleP.y) || this.add.image(castleP.x, castleP.y + TILE_H / 2, "castle").setOrigin(0.5, 1)).setDepth(isoDepth(castleAnchorX, castleAnchorY) - 3);

    // วางอาคารทั่วไป (ยึดโคนอาคารกับกริด มีระยะชนกันเดินทะลุไม่ได้เหมือนต้นไม้)
    treeFade.length = 0;
    function placeBuilding(key, gx, gy, collisionR, onClick) {
      if (!this.textures.exists(key)) { if (tall(key, gx, gy)) treePositions.push({ x: gx, y: gy, r: collisionR * 1.15 }); return; }
      const p = toIso(gx, gy), name = key.replace(/^(watchtower)\d$/, "$1");
      const BLD_K = 1.3; // อาคารสูงราว 3 เท่าของคน (เดิมเตี้ยพอๆ กับตัวละคร)
      RpgSprites.propShadow(this, "start", name, p.x, p.y);
      const bimg = (RpgSprites.prop(this, "start", name, p.x, p.y) || this.add.image(p.x, p.y + TILE_H / 2, key).setOrigin(0.5, 1).setScale(BLD_K)).setDepth(isoDepth(gx, gy)); alive(bimg, name);
      if (onClick) { bimg.setInteractive({ useHandCursor: true }); bimg.on("pointerdown", onClick); }
      if (collisionR) treePositions.push({ x: gx, y: gy, r: collisionR * 1.15 });
      treeFade.push({ img: bimg, x: gx, y: gy, a: 1, hw: bimg.displayWidth / TILE_W + 0.4, h: bimg.displayHeight * bimg.originY });
    }
    // ผังหมู่บ้าน: ถนนเหนือ-ใต้ x≈4.4 · ถนนประตูตะวันออก y≈17 · ลานกลางรอบบ่อน้ำ · ถนนใต้ x≈10 ไปย่านอาชีพ
    [["house1", 1.8, 14.9, 1.1], ["home1", 7.2, 14.6, 1.2], ["house2", 10.6, 14.6, 1.1], ["granary", 13, 14.6, 0.75], ["stables", 1.8, 18.6, 1.5],
      ["blacksmith", 6.6, 19.2, 1.2], ["sala", 9.7, 19.5, 1.25], ["chedi", 12.5, 20.2, 1.05], ["well", 8.6, 22.1, 0.55], ["archery", 12.4, 23.6, 1.6],
      ["barracks", 7.2, 29.1, 1.6], ["home5", 1.9, 26.4, 1.1], ["workshop", 12.2, 27.4, 1.35], ["kiln", 2.6, 29, 0.75]].forEach((b) => placeBuilding.call(this, ...b));
    // หอสังเกตการณ์ขนาบทางเข้าโซนบอส (ไม้ระดับ 1 กับหินระดับ 2 แสดงการอัปเกรด)
    placeBuilding.call(this, "watchtower1", OLD_BOSS.x - 5, 1, 1.0);
    placeBuilding.call(this, "watchtower2", OLD_BOSS.x - 5, 6, 1.0);

    landmark.call(this, SHOP_POS, 0x22c55e, "🛒", RT("m.shopLabel"), tall("shop_stall", SHOP_POS.x - 1, SHOP_POS.y - 0.4));
    landmark.call(this, QUEST_GIVER, 0xfacc15, "❗", RT("m.questLabel"), tall("quest_board", QUEST_GIVER.x, QUEST_GIVER.y));
    const altar = { x: MAP_DEVICE.x - 0.5, y: MAP_DEVICE.y + 0.8 }; townProp(this, "map_shrine", altar.x, altar.y); // เยื้องจากจุดกด ไม่ให้บัง Khem
    tall("cave_mouth", CAVE_ENTRANCE.x - 0.6, CAVE_ENTRANCE.y - 0.4);
    // ของในหมู่บ้าน: [ชื่อ, x, y, รัศมีชน] · แปลงว่างเดินเหยียบได้
    const low = (n, x, y, cr) => { for (const [dx, k] of cr || []) treePositions.push({ x: x + dx, y, r: k }); return townProp(this, n, x, y); };
    [["jars", 3.2, 27.2, [[0, 0.3]]], ["cart", 5.4, 26.6, [[0, 0.5]]], ["garden", 7.6, 25.5, [[-0.8, 0.5], [0, 0.55], [0.8, 0.5]]], ["drying_rack", 4.8, 29, [[-0.4, 0.3], [0.4, 0.3]]]].forEach((a) => low(...a));
    PLOTS.forEach(([x, y]) => { const o = low("plot", x, y); if (o) o.setDepth(-17990); });
    { const c = { x: 3, y: 33 }, w = toIso(c.x, c.y), o = RpgSprites.prop(this, "start", "pond", w.x, w.y, 0.8); if (o) { alive(o.setDepth(-17995), "pond"); low("pier", c.x, c.y - 1.2); } treePositions.push({ x: c.x, y: c.y, r: 1.25 }); }
    [["spirit_house", 5.4, 14.6], ["lantern", 5.4, 16], ["lantern", 12.6, 16], ["lantern", 11.2, 21.9], ["lantern", 9, 23.9], ["lantern", 9, 31.2], ["lantern", 12.9, 32.4]].forEach(([n, x, y]) => {
      const o = tall(n, x, y); treePositions.push({ x, y, r: 0.22 }); if (o && n === "lantern") softGlow(this, o.x + 13, o.y - 48, 16, 0xffb347, 0.5, 0.3, 1.15, 1300);
    });
    // รั้วรอบหมู่บ้าน ช่วงละ 1 ช่อง เว้นช่องประตู (ชนด้วย fenceAt)
    const gateGap = (x, y) => GATES.some((g) => Math.hypot(g.x - x, g.y - y) < 1);
    for (let x = VILLAGE.x0 + 0.5; x < VILLAGE.x1; x++) for (const y of [VILLAGE.y0, VILLAGE.y1]) if (!gateGap(x, y)) townProp(this, "fence_x", x, y);
    for (let y = VILLAGE.y0 + 0.5; y < VILLAGE.y1; y++) if (!gateGap(VILLAGE.x1, y)) townProp(this, "fence_y", VILLAGE.x1, y);
    GATES.forEach((g) => tall("gate_" + g.ax, g.x, g.y));
    this.bossIcon = landmark.call(this, BOSS_POS, 0xa855f7, "👹", C.boss.d3);

    // คบเพลิงแสงอุ่นกระพริบ ให้ความรู้สึกเป็นจุดพักปลอดภัย
    function torch(pos, offX, offY) {
      const p = toIso(pos.x + offX, pos.y + offY); if (torchPost(this, p, isoDepth(pos.x + offX, pos.y + offY))) return;
      softGlow(this, p.x, p.y - 20, 22, 0xffb347, 0.65, 0.3, 1.25, 650 + Math.random() * 300);
      const core = this.add.circle(p.x, p.y - 20, 6, 0xffe9a8, 0.9).setDepth(99101);
      this.tweens.add({ targets: core, alpha: 0.5, duration: 300 + Math.random() * 250, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    torch.call(this, castleAnchorX ? { x: castleAnchorX, y: castleAnchorY } : BOSS_POS, -1.6, 0.8);
    torch.call(this, castleAnchorX ? { x: castleAnchorX, y: castleAnchorY } : BOSS_POS, 1.6, 0.8);
    torch.call(this, SHOP_POS, -2.1, 0.7);

    // กระจายต้นไม้จริงทั่วแมพ (ตำแหน่งสุ่มแบบคงที่ อิงพิกัดกริด จะได้ไม่เปลี่ยนทุกครั้งที่โหลด) พร้อมระยะชนไว้กันเดินทะลุ
    const treeCollisionR = { tree_small: 0.26, tree_medium: 0.34, tree_large: 0.4, tree_round: 0.32, tree_dead: 0.24 };
    const TREE_K = 1.4; // ต้นไม้สูงราว 2.5–3 เท่าของคน (เดิมเตี้ยกว่าอาคารและแทบเท่าตัวละคร)
    const TREE_SC = { tree_small: 1.3 * TREE_K, tree_medium: 1.4 * TREE_K, tree_large: 1.4 * TREE_K, tree_round: 1.5 * TREE_K, tree_dead: 1.4 * TREE_K }; // ต้นไม้สูง ~2–3 เท่าของคน
    for (const tp of treePlan()) {
      // โคนต้นวางที่มุมล่างของกระเบื้อง = พิกัดกริด (gx+0.5, gy+0.5)
      const tx = tp.gx + 0.5, ty = tp.gy + 0.5, p = toIso(tx, ty), gcol = groundColor(tp.gx, tp.gy), tsc = TREE_SC[tp.key] || 1.4, big = (tp.key === "tree_large" ? 1.25 : tp.key === "tree_dead" ? 0.8 : 1) * tsc * 0.75;
      // เงาใต้ต้น: วงรีนุ่มสีเข้มจากพื้น ทอดไปทางขวาล่าง (แสงมาจากซ้ายบน)
      const k = 0.88 + h2(tp.gx, tp.gy, 71) * 0.24, art = RpgSprites.prop(this, "start", tp.key, p.x, p.y, k);
      if (!art || !RpgSprites.propShadow(this, "start", tp.key, p.x, p.y, k)) this.add.ellipse(p.x + 7 * big, p.y - 1, 34 * big, 12 * big, shadec(gcol, 0.32), 0.38).setDepth(-18900);
      const timg = (art || this.add.image(p.x, p.y, this.textures.exists(tp.key + "_c") ? tp.key + "_c" : tp.key).setOrigin(0.5, 1).setScale(tsc)).setDepth(isoDepth(tx, ty)).setAngle(art ? -0.7 : -1.3).setTint(art && tp.bio === "start" ? mixc(0xffffff, tp.tint, 0.25) : tp.tint);
      this.tweens.add({ targets: timg, angle: art ? 0.7 : 1.3, duration: 2200 + Math.random() * 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut", delay: Math.random() * 2000 });
      treePositions.push({ x: tx, y: ty, r: treeCollisionR[tp.key] });
      treeFade.push({ img: timg, x: tx, y: ty, a: 1 });
    }

    // แคคตัสในโซน Golden Sands (ชนได้เหมือนต้นไม้)
    if (this.textures.exists("cactus_0")) {
      const cactusR = [0.16, 0.16, 0.24, 0.18, 0.18, 0.24];
      for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
          const bioC = biomeAt(gx, gy);
          if (bioC !== "desert" && bioC !== "badlands") continue;
          const seed = Math.sin(gx * 53.117 + gy * 29.771) * 9713.31;
          const rnd = seed - Math.floor(seed);
          const lim = bioC === "badlands" ? 0.07 : 0.16;
          if (rnd >= lim || poolAt(gx, gy) || trailStr(gx, gy) > 0.2 || onNest(gx + 0.5, gy + 0.5)) continue;
          const k = Math.floor((rnd / lim) * 6) % 6;
          const cx = gx + 0.5, cy = gy + 0.5, cp = toIso(cx, cy);
          const cset = bioC, cname = bioC === "badlands" ? ["hoodoo", "adenium_a", "thorn", "adenium_b", "thorn", "hoodoo"][k] : "cactus_" + "abc"[k % 3], ck = 0.8 + h2(gx, gy, 23) * 0.35, cart = RpgSprites.prop(this, cset, cname, cp.x, cp.y, ck, h2(gx, gy, 24) < 0.5);
          if (cart) { RpgSprites.propShadow(this, cset, cname, cp.x, cp.y, ck); cart.setDepth(isoDepth(cx, cy)); treePositions.push({ x: cx, y: cy, r: cactusR[k] }); continue; }
          this.add.ellipse(cp.x + 6, cp.y - 1, 24, 9, shadec(groundColor(gx, gy), 0.35), 0.35).setDepth(-18900);
          this.add.image(cp.x, cp.y, "cactus_" + k).setOrigin(0.5, 1).setScale(0.7).setDepth(isoDepth(cx, cy)).setTint(groundTint(cx, cy, bioC));
          treePositions.push({ x: cx, y: cy, r: cactusR[k] });
        }
      }
    }

    // วัตถุประจำโซน: ให้แต่ละไบโอมแยกจากกันได้ด้วยภาพ (หนองบึง=ต้นกก, หิมะ=สนหิมะ, ภูเขาไฟ=หินลาวา, น้ำแข็ง=หินน้ำแข็ง, ซากปรัก=กระดูก, ห้วงเหว=เสาผลึกม่วง)
    {
      const mk = (key, w, h, draw) => { if (this.textures.exists(key)) return; const g = this.make.graphics({ x: 0, y: 0, add: false }); draw(g, w, h); g.generateTexture(key, w, h); g.destroy(); };
      const tri = (g, x1, y1, x2, y2, x3, y3, c, a) => { g.fillStyle(c, a == null ? 1 : a); g.fillTriangle(x1, y1, x2, y2, x3, y3); };
      mk("prop_reed", 30, 34, (g) => { [[6, 8, 0x6b7a3a], [12, 2, 0x7d8b45], [18, 6, 0x6b7a3a], [24, 10, 0x59662f]].forEach(([x, top, c]) => { g.fillStyle(c, 1); g.fillRect(x - 1, top + 6, 2, 28 - top); g.fillStyle(0x4a3a22, 1); g.fillEllipse(x, top + 4, 4, 9); }); });
      mk("prop_snowpine", 34, 44, (g) => { g.fillStyle(0x5b4630, 1); g.fillRect(15, 36, 4, 8); tri(g, 17, 2, 4, 18, 30, 18, 0x2f5d46); tri(g, 17, 10, 2, 28, 32, 28, 0x2a523e); tri(g, 17, 18, 0, 38, 34, 38, 0x244a37); tri(g, 17, 2, 11, 10, 23, 10, 0xe8f1f5); tri(g, 17, 12, 8, 20, 26, 20, 0xe8f1f5, 0.9); tri(g, 17, 22, 5, 31, 29, 31, 0xe8f1f5, 0.85); });
      mk("prop_lavarock", 34, 26, (g) => { g.fillStyle(0x2b2528, 1); g.fillTriangle(2, 25, 10, 6, 18, 25); g.fillStyle(0x3a3033, 1); g.fillTriangle(12, 25, 22, 2, 32, 25); g.fillStyle(0x201b1d, 1); g.fillTriangle(8, 25, 15, 12, 24, 25); g.fillStyle(0xf97316, 0.9); g.fillRect(16, 14, 2, 10); g.fillRect(24, 12, 2, 8); g.fillStyle(0xfacc15, 0.8); g.fillRect(16, 18, 2, 3); });
      mk("prop_ice", 30, 40, (g) => { tri(g, 15, 1, 6, 38, 24, 38, 0xbfe3f5, 0.95); tri(g, 15, 1, 15, 38, 24, 38, 0x8ec7e8, 0.95); tri(g, 5, 14, 0, 38, 11, 38, 0xa5d4ee, 0.9); tri(g, 25, 20, 20, 38, 30, 38, 0x9fd0ea, 0.9); g.fillStyle(0xffffff, 0.7); g.fillTriangle(14, 6, 12, 16, 15, 14); });
      mk("prop_bones", 34, 22, (g) => { g.fillStyle(0xd8d0bb, 1); g.fillEllipse(17, 10, 24, 8); g.lineStyle(2, 0xd8d0bb, 1); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(7 + i * 6, 10); g.lineTo(5 + i * 6, 2); g.strokePath(); } g.fillStyle(0xe8e2d0, 1); g.fillCircle(30, 12, 4); g.fillStyle(0x3b3544, 1); g.fillRect(28, 11, 2, 2); g.fillRect(31, 11, 2, 2); g.fillStyle(0xc8bfa6, 1); g.fillRect(2, 16, 14, 3); });
      mk("prop_spire", 30, 50, (g) => { tri(g, 15, 1, 5, 48, 25, 48, 0x4c2f7a); tri(g, 15, 1, 15, 48, 25, 48, 0x3a2360); tri(g, 4, 20, 0, 48, 10, 48, 0x5b3a92); g.fillStyle(0xc084fc, 0.85); g.fillRect(14, 12, 2, 18); g.fillStyle(0xe9d5ff, 0.7); g.fillRect(14, 18, 2, 4); });
      const PROPS = { swamp: ["prop_reed", 0.10, 0.2, 0], snow: ["prop_snowpine", 0.09, 0.3, 1], volcano: ["prop_lavarock", 0.07, 0.34, 1], frost: ["prop_ice", 0.07, 0.3, 1], wastes: ["prop_bones", 0.05, 0.2, 0], abyss: ["prop_spire", 0.07, 0.3, 1] };
      for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
        const bioP = biomeAt(gx, gy), def = PROPS[bioP]; if (!def) continue;
        const sd = Math.sin(gx * 71.913 + gy * 33.157) * 8317.41, rr = sd - Math.floor(sd);
        if (rr >= def[1] || poolAt(gx, gy) || trailStr(gx, gy) > 0.15 || elevAt(gx, gy) > 0.3 || onNest(gx + 0.5, gy + 0.5)) continue;
        const cx = gx + 0.5, cy = gy + 0.5;
        if (Math.hypot(cx - WORLD_CENTER.x, cy - WORLD_CENTER.y) < 5 || Math.hypot(cx - SHOP_POS.x, cy - SHOP_POS.y) < 4) continue;
        if (treePositions.some((t) => Math.abs(t.x - cx) < 0.9 && Math.abs(t.y - cy) < 0.9)) continue; // ไม่ซ้อนต้นไม้/แคคตัส
        const pp = toIso(cx, cy), sc = 0.75 + h2(gx, gy, 21) * 0.5;
        if (def[3]) treePositions.push({ x: cx, y: cy, r: def[2] * 0.6 });
        const pname = h2(gx, gy, 22) < 0.55 ? "pine_a" : "pine_b", pine = bioP === "snow" && RpgSprites.prop(this, "snow", pname, pp.x, pp.y, 0.72 + sc * 0.32, h2(gx, gy, 24) < 0.5);
        if (pine) { RpgSprites.propShadow(this, "snow", pname, pp.x, pp.y, 0.72 + sc * 0.32); pine.setDepth(isoDepth(cx, cy)); treeFade.push({ img: pine, x: cx, y: cy, a: 1 }); continue; }
        const rname = h2(gx, gy, 22) < 0.55 ? "reed_a" : "reed_b", reed = bioP === "swamp" && RpgSprites.prop(this, "swamp", rname, pp.x, pp.y, 0.85 + sc * 0.3, h2(gx, gy, 24) < 0.5);
        if (reed) { RpgSprites.propShadow(this, "swamp", rname, pp.x, pp.y, 0.85 + sc * 0.3); reed.setDepth(isoDepth(cx, cy)); continue; }
        const fk = h2(gx, gy, 22), fname = fk < 0.4 ? "ember_rock" : fk < 0.75 ? "basalt_a" : "burnt_tree", fire = bioP === "volcano" && RpgSprites.prop(this, "volcano", fname, pp.x, pp.y, 0.8 + sc * 0.3, h2(gx, gy, 24) < 0.5);
        if (fire) { RpgSprites.propShadow(this, "volcano", fname, pp.x, pp.y, 0.8 + sc * 0.3); fire.setDepth(isoDepth(cx, cy)); if (fname === "burnt_tree") treeFade.push({ img: fire, x: cx, y: cy, a: 1 }); continue; }
        this.add.ellipse(pp.x + 5, pp.y - 1, 24 * sc, 8 * sc, shadec(groundColor(gx, gy), 0.35), 0.32).setDepth(-18900);
        this.add.image(pp.x, pp.y, def[0]).setOrigin(0.5, 1).setScale(sc).setDepth(isoDepth(cx, cy)).setTint(groundTint(cx, cy, bioP));
      }
    }

    if (envOn) placeDecor(this); // หลังต้นไม้ แคคตัส และต้นสน เพื่อไม่ให้ทับโคน

    // แนวภูเขาล้อมขอบแมพ ให้ความรู้สึกเป็นขอบโลกธรรมชาติ แทนที่จะตัดจบเฉยๆ
    if (this.textures.exists("mtn_0")) {
      const mtnEdge = (gx, gy, seedBase) => {
        const seed = Math.sin(gx * 17.13 + gy * 5.71 + seedBase) * 7321.19;
        const idx = Math.floor((seed - Math.floor(seed)) * 8) % 8;
        const p = toIso(gx, gy);
        addMountain(this, p, gx, gy, idx, 1).setDepth(isoDepth(gx, gy));
        treePositions.push({ x: gx, y: gy, r: 1.3 });
      };
      for (let gx = 0; gx < GRID_W; gx += 3.2) { mtnEdge(gx, -0.3, 1); mtnEdge(gx, GRID_H - 0.7, 2); }
      for (let gy = 0; gy < GRID_H; gy += 3.2) { mtnEdge(-0.3, gy, 3); mtnEdge(GRID_W - 0.7, gy, 4); }
    }

    // ถนนสายเล็กๆ หน้าร้านค้า (ตกแต่งเฉยๆ เดินผ่านได้ปกติ)
    if (!envOn && this.textures.exists("road_h")) {
      for (let i = 0; i < 6; i++) {
        const gx = SHOP_POS.x + 1 + i, gy = SHOP_POS.y - 1 - i;
        if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) continue;
        const rp = toIso(gx, gy);
        this.add.image(rp.x, rp.y + TILE_H / 2, "road_h").setOrigin(0.5, 1).setDisplaySize(TILE_W + 1, TILE_W + 1).setDepth(isoDepth(gx, gy) - 5);
      }
    }

    // NPC คุยได้จริง — กดที่ตัว NPC เพื่อเปิดบทสนทนา
    function placeNpc(key, name, lines, gx, gy) {
      const p = toIso(gx, gy);
      const img = makeNpcSprite(this, key, p.x, p.y, isoDepth(gx, gy), "world");
      const talk = () => { if (!openStoryDialogue(key)) openDialogueUI(name, typeof lines === "function" ? lines() : lines); };
      img.on("pointerdown", () => { if (worldStopped()) return; sfx.open(); talk(); });
      interactables.push({ area: "world", x: gx, y: gy, r: 1.7, k: "talk", label: talkLabel(name), action: talk });
    }
    const N = C.npc, nTxt = (t, n) => t.replace("{n}", n);
    const bossStatus = () => monsters.filter((m) => m.boss).map((m) => `${m.title} ${m.alive ? N.girl.alive : N.girl.dead}`);
    placeNpc.call(this, "npc_villager", N.villager.name, () => (myChar.level < 5 ? N.villager.low : N.villager.high), SHOP_POS.x + 1.6, SHOP_POS.y + 0.4);
    placeNpc.call(this, "npc_farmer", N.farmer.name, () => [...N.farmer.lines, nTxt(N.farmer.total, myChar.matTotal || 0)], SHOP_POS.x - 1.4, SHOP_POS.y + 1.2);
    placeNpc.call(this, "npc_girl", N.girl.name, () => [N.girl.hear, ...bossStatus()], QUEST_GIVER.x + 1.8, QUEST_GIVER.y + 0.6);
    placeNpc.call(this, "npc_explorer", N.explorer.name, () => [...N.explorer.lines, myChar.level >= 8 ? N.explorer.ready : N.explorer.notYet], QUEST_GIVER.x - 1.2, QUEST_GIVER.y + 1.8);


    {
      const a = toIso(altar.x, altar.y);
      this.add.text(a.x, a.y + 8, RT("m.mapAltar"), { fontSize: "10px", color: "#c4a0e8", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(90000);
      const p = toIso(RISHI.x, RISHI.y), depth = isoDepth(RISHI.x, RISHI.y), img = makeNpcSprite(this, "npc_rishi", p.x, p.y, depth, "world");
      this.add.text(p.x, p.y - 62, RT("m.npc.rishi"), { fontSize: "10px", color: "#fde68a", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setDepth(depth + 1);
      treePositions.push({ x: RISHI.x, y: RISHI.y, r: 0.45 });
      interactables.push({ area: "world", x: RISHI.x, y: RISHI.y, r: 1.7, k: "talk", label: talkLabel(RT("m.npc.rishi")), action: openRishiNpc });
      img.on("pointerdown", () => { if (controlsLocked()) return; if (nearRishi()) { sfx.open(); openRishiNpc(); } else toast(RT("m.walkCloser"), true); });
    }
    monsters.forEach((m) => spawnMonsterGfx(this, m));

    for (let i = 0; i < 50; i++) {
      const gx = 1 + Math.random() * (GRID_W - 2), gy = 1 + Math.random() * (GRID_H - 2);
      const p = toIso(gx, gy);
      const dot = this.add.circle(p.x, p.y - 40, 2, 0xfde68a, 0.8).setDepth(99998);
      fireflies.push({ dot, baseX: p.x, baseY: p.y - 40, phase: Math.random() * Math.PI * 2 });
    }

    // ระยิบระยับผิวน้ำในบ่อ
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()), c = toIso(POND.x0 + POND.w / 2 - 0.5, POND.y0 + POND.h / 2 - 0.5);
      const p = { x: c.x + Math.cos(a) * d * 70, y: c.y + Math.sin(a) * d * 30 };
      const spark = this.add.circle(p.x, p.y, 1.6, 0xffffff, 0.9).setDepth(-17999);
      waterSparkles.push({ spark, phase: Math.random() * Math.PI * 2 });
    }

    // ฝุ่นลอยใน Golden Sands
    for (let i = 0; i < 44; i++) {
      let gx, gy; const z = i < 14 ? DESERT : POCKETS.dune; // 14 จุดในทะเลทรายแรก ที่เหลือในเนินทราย
      do { gx = z.x + (Math.random() - 0.5) * 2.6 * z.r; gy = z.y + (Math.random() - 0.5) * 2.6 * z.r; } while (!isDesert(gx, gy));
      const p = toIso(gx, gy);
      const dot = this.add.circle(p.x, p.y - 10, 1.4, 0xd8c48c, 0.55).setDepth(isoDepth(gx, gy) + 5);
      dustMotes.push({ dot, baseX: p.x, baseY: p.y - 10, phase: Math.random() * Math.PI * 2, driftX: 10 + Math.random() * 14 });
    }

    // หมอกบางๆ ริมบ่อน้ำ (วงรีเรียบ ใช้กับบ่อแบบวาดเท่านั้น)
    for (let i = 0; i < (envOn ? 0 : 3); i++) {
      const gx = POND.x0 + Math.random() * POND.w, gy = POND.y0 + Math.random() * POND.h;
      const p = toIso(gx, gy);
      const blob = this.add.ellipse(p.x, p.y - 4, 60, 18, 0xffffff, 0.12).setDepth(-17998);
      mistBlobs.push({ blob, baseX: p.x, phase: Math.random() * Math.PI * 2 });
    }

    // ใบไม้ร่วงกระจายในเขตป่า (เว้น Golden Sands/บ่อน้ำ)
    for (let i = 0; i < 18; i++) {
      let gx, gy;
      do { gx = 2 + Math.random() * (GRID_W - 4); gy = 2 + Math.random() * (GRID_H - 4); }
      while (isDesert(gx, gy) || biomeAt(gx, gy) === "badlands" || biomeAt(gx, gy) === "volcano" || (gx > POND.x0 - 2 && gx < POND.x0 + POND.w + 2 && gy > POND.y0 - 2 && gy < POND.y0 + POND.h + 2));
      const p = toIso(gx, gy);
      const leaf = this.add.ellipse(p.x, p.y - 60, 4, 6, 0x84cc16, 0.85).setDepth(99997);
      fallingLeaves.push({ leaf, baseX: p.x, topY: p.y - 60, bottomY: p.y, phase: Math.random() * Math.PI * 2, speed: 0.15 + Math.random() * 0.15 });
    }

    myBody = makeHero(this); fx = RpgFx.create(this, () => { const p = myIsoPos(); return { x: p.x, y: p.y, d: isoDepth(myX, myY), get roof() { return hudRoof(); }, get soil() { return groundDust(myX, myY).soil; }, get turf() { return groundDust(myX, myY).turf; } }; }, () => lowFx); syncHero();
    myLabel = this.add.text(0, 0, `Lv.${myChar.level}`, { fontSize: "12px", color: "#ffffff" }).setOrigin(0.5);
    placeAt(myBody, myLabel, myX, myY);

    this.cameras.main.setBounds(0, 0, TEX_W, TEX_H);
    setupViewCameras(this);
    this.cameras.main.startFollow(myBody, true, 0.09, 0.09);

    buildDungeons(this);
    buildWorldChests(this); syncEcho();
    buildInteriors(this);
    buildCaves(this);
    buildWorldExtras(this);
    buildUI(this);
    initTouch();
  }

  // ================= เอฟเฟกต์การต่อสู้ =================
  function floatDamage(sx, sy, text, color, big) {
    const t = scene.add.text(sx, sy - 24, text, { fontSize: big ? "34px" : "24px", color, fontStyle: "bold", stroke: "#000000", strokeThickness: big ? 7 : 5 }).setOrigin(0.5).setDepth(99999).setScale(0.4);
    scene.tweens.add({ targets: t, scale: 1.25, duration: 110, ease: "Back.easeOut" });
    scene.tweens.add({ targets: t, y: sy - 78, alpha: 0, duration: 900, delay: 120, ease: "Cubic.easeOut", onComplete: () => t.destroy() });
  }
  // คำพูดบอสเจ้าถิ่นลอยเหนือหลอดเลือด ตามตัวไปด้วย ทีละประโยค (คนละช่องกับชื่อท่า callMove)
  function bossSay(m, line) {
    const L = !m.dungeon && !m.map && !m.bossKey && C.bossSay[m.kind]; if (!L || !L[line]) return false;
    if (m.sayText) m.sayText.destroy();
    const t = m.sayText = scene.add.text(0, 0, L[line], { fontSize: "17px", color: "#fff4d6", fontStyle: "bold", align: "center", stroke: "#000000", strokeThickness: 5, wordWrap: { width: 236, useAdvancedWrap: true } }).setOrigin(0.5, 1).setDepth(99998).setAlpha(0);
    const place = () => { // สูงเกิน = เลื่อนลงใต้ช่องชื่อท่า (ตอนล้ม = ใต้ข้อความเด้ง) ให้อยู่ระหว่างแถบเควสต์กับมินิแมพ
      const p = toIso(m.x, m.y), c = scene.cameras.main, k = RES / c.zoom, top = line === "start" ? hudRoof() + 30 * hud.U * k : c.worldView.y + (uiToastText.y + 18 * hud.U) * k, y = p.y - m.barY0 - 32, low = y - t.height < top, half = t.width / 2;
      t.setPosition(low ? Phaser.Math.Clamp(p.x, c.worldView.x + hud.tgtGeom.fx * k + half, c.worldView.x + (hud.mapX - 10) * k - half) : p.x, low ? top + t.height : y);
    };
    place();
    pushLog(L[line]);
    scene.tweens.add({ targets: t, alpha: 1, duration: 180, hold: 2300 + L[line].length * 14, yoyo: true, onUpdate: place, onComplete: () => { t.destroy(); if (m.sayText === t) m.sayText = null; } });
    return true;
  }
  // หลังนับยอดแล้ว: ล้มครั้งแรก = ต่อด้วยบรรทัดเศษผลึก
  function bossLastWords(m) {
    if (bossSay(m, "end") && myChar.zoneBossKills[m.kind] === 1) scene.time.delayedCall(2600, () => { if (!m.alive) bossSay(m, "first"); });
  }
  // วาบขาวตอนโดนตี (สไปรต์) หรือกะพริบ (ข้อความ/รูปทรง)
  function flashFlicker(obj) {
    if (!obj) return;
    if (obj.setTintFill) {
      obj.setTintFill(0xffffff);
      scene.time.delayedCall(90, () => { if (obj.scene) obj.clearTint(); });
    } else {
      scene.tweens.add({ targets: obj, alpha: 0.25, duration: 60, yoyo: true, repeat: 1 });
    }
  }
  // ================= วัฏจักรกลางวัน-กลางคืน (ทุกผู้เล่นเห็นเวลาเดียวกันจากนาฬิกาจริง) =================
  const DAY_MS = 300000; // 1 วันในเกม = 5 นาทีจริง
  // กลางคืนสว่างพอเล่นได้ (โทนฟ้าอ่อน) และช่วงมืดสั้นลง: ตั้งแต่ ~21:30 ถึง ~4:30 เท่านั้น
  const DAY_KEYS = [[0, 0xb4c0e6], [4.5, 0xbcc7e8], [6.5, 0xffd2b0], [8, 0xfff6ea], [10, 0xffffff], [16.5, 0xffffff],
    [18, 0xffeacf], [19.5, 0xffc09a], [21, 0xc8c6ea], [22.5, 0xb4c0e6], [24, 0xb4c0e6]];
  function dayTint(hour) {
    for (let i = 0; i < DAY_KEYS.length - 1; i++) {
      const [h0, c0] = DAY_KEYS[i], [h1, c1] = DAY_KEYS[i + 1];
      if (hour >= h0 && hour <= h1) {
        const k = (hour - h0) / (h1 - h0 || 1);
        const ch = (c, sh) => (c >> sh) & 255, mix = (a, b) => Math.round(a + (b - a) * k);
        return (mix(ch(c0, 16), ch(c1, 16)) << 16) | (mix(ch(c0, 8), ch(c1, 8)) << 8) | mix(ch(c0, 0), ch(c1, 0));
      }
    }
    return 0xffffff;
  }
  let playerLight = null;
  // hit-stop: ค้างเฉพาะมอนตัวที่โดน (ผู้เล่น ลูกศร และเอฟเฟกต์เดินต่อ จึงไม่หน่วงการรับปุ่ม)
  function hitStop(m, ms) {
    const until = Date.now() + ms;
    if (!m.gfx || !m.gfx.anims || until <= (m.holdUntil || 0)) return;
    m.holdUntil = until; m.gfx.anims.pause();
    const g = m.gfx;
    scene.time.delayedCall(ms, () => { if (m.holdUntil === until && g.scene) g.anims.resume(); });
  }
  let zoomTween = null, viewMode = 3, viewZoom = 1.25, uiCam = null;
  const VIEW_ZOOM = { 1: 1.9, 3: 1.25 }; // มุมมอง 1 = ใกล้ตัว · มุมมอง 3 = ไกล เห็นภาพรวม
  // ซูมกล้องเข้ากระแทกแล้วคืนตัว (ใช้กับสกิลใหญ่/ฆ่าบอส/เลเวลอัป)
  // Phaser แตกโค้ง/วงกลมทุกอันเป็น 100 จุด (วงรี 64) แล้ว triangulate ใหม่ทุกเฟรม — แตกตามขนาดจริงแทน
  function leanShapes() {
    try {
      const G = Phaser.GameObjects.Graphics.prototype;
      if (G.__lean) return;
      G.__lean = true;
      const TAU = Math.PI * 2, ellipse = G.fillEllipse;
      G.fillEllipse = function (x, y, w, h, smooth) { return ellipse.call(this, x, y, w, h, smooth || 20); };
      G.arc = function (x, y, r, a0, a1, ccw) { // กติกามุมเดียวกับ renderer ของ Phaser
        let d = a1 - a0;
        if (ccw) d = d < -TAU ? -TAU : d > 0 ? (d % TAU) - TAU : d;
        else d = d > TAU ? TAU : d < 0 ? TAU + (d % TAU) : d;
        const n = Math.max(Math.ceil(Math.abs(d) * 1.9), Math.min(32, Math.ceil(Math.abs(d) * r / 5)));
        for (let i = 0; i <= n; i++) { const a = a0 + (d * i) / (n || 1); this.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        return this;
      };
      for (const [cls, key, val] of [[Phaser.GameObjects.Arc, "_iterations", 1 / 20], [Phaser.GameObjects.Ellipse, "_smoothness", 20]]) {
        const P2 = cls.prototype, update = P2.updateData;
        P2.updateData = function () { this[key] = val; return update.call(this); };
      }
      // setColor/setFontSize วาดตัวหนังสือใหม่ทุกครั้งแม้ค่าเดิม — HUD เรียกทุกเฟรม
      const TP = Phaser.GameObjects.Text.prototype, color = TP.setColor, size = TP.setFontSize;
      TP.setColor = function (c) { return this.style.color === c ? this : color.call(this, c); };
      TP.setFontSize = function (v) { return this.style.fontSize === (typeof v === "number" ? v + "px" : v) ? this : size.call(this, v); };
    } catch (e) { window.__dbg("lean shapes failed: " + e); }
  }
  // แยกกล้อง: กล้องหลัก (ซูมได้) วาดเฉพาะของในโลก · กล้อง UI (ซูม 1 คงที่) วาดเฉพาะ HUD (scrollFactor 0)
  // ของในฉากมีหลายพันชิ้น: ข้ามชิ้นที่ถูก cull แบบไม่เรียกฟังก์ชัน และ sort เฉพาะตอนลำดับความลึกเปลี่ยนจริง
  function leanDisplayList(sc) {
    try {
      sc.cameras.getVisibleChildren = function (list, cam) {
        const bit = cam.id, hudOnly = cam.__hudOnly, out = [];
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          if (o.cameraFilter & bit || (hudOnly && o.scrollFactorX !== 0)) continue;
          if (o.willRender(cam)) out.push(o);
        }
        return out;
      };
      const dl = sc.children;
      dl.depthSort = function () { // เกือบเรียงอยู่แล้วทุกเฟรม: insertion sort (stable) ถูกกว่า sort ใหม่ทั้งก้อน
        if (!this.sortChildrenFlag) return;
        const l = this.list;
        // ความลึกเท่ากันเรียงตาม __seq (ลำดับสร้าง จาก cullWorld) ของที่เอากลับเข้า list จึงไม่สลับชั้นกันเอง
        for (let i = 1, moved = 0; i < l.length; i++) {
          const o = l[i];
          let j = i - 1;
          if (!above(l[j], o)) continue;
          do { l[j + 1] = l[j]; j--; } while (j >= 0 && above(l[j], o));
          l[j + 1] = o;
          if ((moved += i - j) > 40000) { l.sort((a, b) => a._depth - b._depth || a.__seq - b.__seq || 0); break; } // ลำดับพังทั้งฉาก (สร้างโลก/ย้ายพื้นที่)
        }
        this.sortChildrenFlag = false;
      };
    } catch (e) { window.__dbg("lean display list failed: " + e); }
  }
  const above = (a, b) => a._depth > b._depth || (a._depth === b._depth && a.__seq > b.__seq);
  // ---- ปุ่มสัมผัส (rpg-touch.js) ----
  let touchUi = null, nearLabel = null, sheetOpen = false, lastTouchUi = 0;
  const clickDom = (q) => { const b = document.querySelector(q); if (b) b.click(); };
  function initTouch() {
    if (!(window.RpgTouch && window.RpgTouch.on)) return;
    touchUi = window.RpgTouch.create({
      t: RT,
      attack: (repeat) => { ensureAudio(); doAttack(repeat); },
      holdMs: FEEL.HOLD_MS,
      skill: (i) => { ensureAudio(); castSkill(i); },
      skillTip: (i) => { const d = skillList()[i]; if (!d) return; const lv = skillLevel(d); toast(`${d.icon} ${d.name} · Lv ${lv || d.req}${lv ? " · 💙" + skillMp(d, lv) : " 🔒"} · ${d.desc}`); },
      potion: (kind) => { ensureAudio(); if (kind === "life") usePotion(); else useManaPotion(); },
      roll: () => { ensureAudio(); dodgeRoll(); },
      talk: () => { ensureAudio(); interact(); },
      menu: () => {
        const panel = (id, fn) => () => { if (controlsLocked()) return; sfx.open(); fn(); hud.panelId = id; };
        return [
          { id: "bag", icon: "🎒", label: RT("m.hud.bag"), run: () => clickDom(".rpg-open") },
          { id: "skills", icon: "🌟", label: RT("m.hud.skills"), badge: pointsToSpend(), run: panel("skills", () => openSkillsUI()) },
          { id: "path", icon: "🌳", label: RT("m.open.path"), run: () => clickDom(".tr-open") },
          { id: "school", icon: "👑", label: RT("m.open.school"), run: () => clickDom(".as-open") },
          { id: "yant", icon: "💎", label: RT("m.open.yantSkill"), run: () => clickDom(".yantSkill-open") },
          { id: "scroll", icon: "🗺️", label: RT("sc.open"), run: () => clickDom(".mp-open") },
          { id: "quest", icon: "📜", label: RT("m.questLabel"), run: panel("quest", () => openQuestUI()) },
          { id: "map", icon: "🧭", label: RT("t.bigMap"), run: () => toggleBigMap(true) },
          { id: "items", icon: "🧺", label: RT("t.items"), run: panel("bag", () => openInventoryUI()) },
          { id: "shop", icon: "🛒", label: RT("m.shopLabel"), run: panel("shop", () => openShopUI()) },
          { id: "forge", icon: "⚒️", label: RT("m.forge.title"), run: panel("forge", openForgeMenu) },
          { id: "char", icon: "🎭", label: RT("m.hud.char"), run: panel("char", () => openAppearanceUI()) },
          { id: "title", icon: "🏅", label: RT("tl.title"), run: () => titlesUi.toggle(true) },
          { id: "view", icon: "👁️", label: `${RT("t.view")} ${viewMode === 1 ? 3 : 1}`, run: () => setViewMode(viewMode === 1 ? 3 : 1) },
          { id: "music", icon: musicOn ? "🎵" : "🔇", label: RT("t.music"), run: () => { ensureAudio(); setMusicOn(!musicOn); toast(musicOn ? RT("m.musicOn") : RT("m.musicOff")); } },
          { id: "sfx", icon: sfxOn ? "🔊" : "🔇", label: RT("t.sfx"), run: () => { ensureAudio(); setSfxOn(!sfxOn); toast(sfxOn ? RT("m.sfxOn") : RT("m.sfxOff")); } },
          { id: "shake", icon: shakeOn ? "📳" : "📴", label: RT("t.shake"), run: toggleShake },
          { id: "exit", icon: "🚪", label: RT("st.exit"), run: () => window.RpgStart.exit() },
        ];
      },
      sheet: (open) => { sheetOpen = open; },
      portrait: (p) => setPause("portrait", p),
    });
    if (uiReady) layoutUI(scene);
  }
  // ขวดเติม (ชาร์จครบหนึ่งครั้งเท่านั้น) + ยาในกระเป๋า = จำนวนครั้งที่กดได้จริง ตามลำดับใน usePotion/useManaPotion
  const potionUses = (kind, carried) => { const f = myChar.gear && myChar.gear.flasks; return (f ? Math.floor(f[kind].ch / P.FLASK_DEFS[kind].cost) : 0) + (carried || 0); };
  // แต้มสกิลที่ค้าง: นับเฉพาะเมื่อมีท่าให้เรียน/อัปได้ตอนนี้
  const pointsToSpend = () => (skillList().some((d) => myChar.level >= d.req && skillLevel(d) < MAX_SKILL_LV) ? myChar.skillPoints || 0 : 0);
  function touchStep(nowMs) {
    if (!touchUi || !uiReady || nowMs - lastTouchUi < 80) return;
    lastTouchUi = nowMs;
    const list = skillList(), wait = potionLeft(nowMs), potCd = (k) => Math.round(Math.min(1, wait[k] / P.BALANCE.potion.cd) * 20) / 20;
    const off = playerDead || transitioning || gearOpen || sheetOpen || hud.big || uiPanelDim.visible;
    touchUi.update({
      off: off && !sheetOpen,
      skills: [0, 1, 2, 3].map((i) => {
        const d = list[i], lv = d ? skillLevel(d) : 0;
        if (!lv) return { icon: "🔒", note: d ? `Lv${d.req}` : "", cd: 0, dim: true };
        const left = Math.max(0, (skillCdMap[d.id] || 0) - nowMs), total = skillCd(d, lv);
        return { icon: d.icon, note: left > 0 ? String(Math.ceil(left / 1000)) : "", cd: total ? Math.round((left / total) * 20) / 20 : 0, dim: myChar.mp < skillMp(d, lv) };
      }),
      life: potionUses("life", myChar.potions), mana: potionUses("mana", myChar.mpotions), points: pointsToSpend(), lifeCd: potCd("life"), manaCd: potCd("mana"),
      roll: Math.round(Math.max(0, Math.min(1, (rollReadyAt - nowMs) / ROLL_CD)) * 20) / 20,
      talk: nearLabel && !controlsLocked() ? nearLabel : null,
    });
  }
  function setupViewCameras(sc) {
    leanDisplayList(sc);
    try {
      const GO = Phaser.GameObjects.GameObject;
      if (GO && GO.prototype && !GO.prototype.__camSplit) {
        const orig = GO.prototype.willRender;
        GO.prototype.willRender = function (camera, ...rest) {
          if (camera && (this.cameraFilter & camera.id)) return false; // ของนอกจอ (cullWorld)
          if (camera && (camera.__hudOnly || camera.__worldOnly)) {
            let o = this; while (o.parentContainer) o = o.parentContainer;
            const hud = o.scrollFactorX === 0;
            if (camera.__hudOnly ? !hud : hud) return false;
          }
          return orig.call(this, camera, ...rest);
        };
        GO.prototype.__camSplit = true;
      }
      if (sc.cameras.add && !uiCam) {
        uiCam = sc.cameras.add(0, 0, sc.scale.width, sc.scale.height); uiCam.setOrigin(0, 0).setZoom(RES); uiCam.__hudOnly = true; sc.cameras.main.__worldOnly = true;
        sc.scale.on("resize", (gs) => { try { uiCam.setSize(gs.width, gs.height); } catch (e) { /* ข้าม */ } });
      }
    } catch (e) { window.__dbg("separate UI camera failed: " + e); uiCam = null; }
    const saved = +loadPref("view", 3) || 3;
    setViewMode(saved === 1 ? 1 : 3, true);
    if (HIDPI) { fitStage(); new ResizeObserver(() => { if (scene.sys && scene.sys.isActive()) fitStage(); }).observe(document.getElementById("game-container")); }
    try { // ปุ่มมุมมอง
      if (!document.getElementById("view-btns")) {
        const st = document.createElement("style");
        st.textContent = `#view-btns{position:fixed;left:calc(196px + env(safe-area-inset-left,0px));bottom:calc(174px + env(safe-area-inset-bottom,0px));z-index:45;display:flex;gap:4px}
        #view-btns button{width:32px;height:32px;border-radius:8px;border:1px solid #a98b4a;background:#1c160ccc;color:#f1e2bd;font:700 15px/1 system-ui,sans-serif;cursor:pointer;opacity:.85}
        #view-btns button.on{background:#8a6a24;color:#fff;opacity:1;box-shadow:0 0 0 1px #fde68a inset}#view-btns button:hover{opacity:1}`;
        document.head.appendChild(st);
        const box = document.createElement("div"); box.id = "view-btns";
        [[1, RT("m.view1")], [3, RT("m.view3")]].forEach(([m, tip]) => {
          const b = document.createElement("button"); b.textContent = String(m); b.title = tip; b.dataset.v = m; b.onclick = () => setViewMode(m); box.appendChild(b);
        });
        document.body.appendChild(box);
      }
    } catch (e) { /* ไม่กระทบเกม */ }
    sc.input.keyboard.on("keydown-V", () => setViewMode(viewMode === 1 ? 3 : 1));
  }
  function setViewMode(m, instant) {
    viewMode = m; viewZoom = (VIEW_ZOOM[m] || 1.25) * RES;
    savePref("view", m);
    document.querySelectorAll("#view-btns button[data-v],#hud-view button").forEach((b) => b.classList.toggle("on", +b.dataset.v === m));
    if (!scene) return;
    const cam = scene.cameras.main;
    if (zoomTween) { zoomTween.stop(); zoomTween = null; }
    if (instant) cam.setZoom(viewZoom); else scene.tweens.add({ targets: cam, zoom: viewZoom, duration: 380, ease: "Sine.easeInOut" });
  }
  function zoomPunch(amount, ms) {
    if (!scene || !shakeOn) return;
    const cam = scene.cameras.main;
    if (zoomTween) { zoomTween.stop(); cam.setZoom(viewZoom); }
    zoomTween = scene.tweens.add({ targets: cam, zoom: viewZoom * (1 + amount), duration: (ms || 320) * 0.35, yoyo: true, ease: "Quad.easeOut",
      onComplete: () => { cam.setZoom(viewZoom); zoomTween = null; } });
  }
  function shakeCam(ms, power) {
    if (!scene || !shakeOn || !scene.cameras.main) return;
    scene.cameras.main.shake(ms, power);
    if (power >= 0.01) zoomPunch(Math.min(0.09, power * 5), ms * 1.3);
  }
  // เส้นฟันรูปโค้ง ณ ตำแหน่งเป้าหมาย
  function slashEffect(sx, sy, color, flip) {
    const g = scene.add.graphics().setDepth(99998);
    g.lineStyle(6, color, 0.95);
    g.beginPath();
    g.arc(0, 0, 30, flip ? Math.PI * 0.25 : Math.PI * 0.75, flip ? Math.PI * 1.1 : Math.PI * 1.65, false);
    g.strokePath();
    g.lineStyle(2, 0xffffff, 0.9);
    g.beginPath();
    g.arc(0, 0, 28, flip ? Math.PI * 0.3 : Math.PI * 0.8, flip ? Math.PI * 1.05 : Math.PI * 1.6, false);
    g.strokePath();
    g.setPosition(sx, sy - 22).setAngle(flip ? -25 : 25).setScale(0.6);
    scene.tweens.add({ targets: g, scale: 1.35, alpha: 0, angle: flip ? 20 : -20, duration: 260, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
  }
  // ผลักมอนสเตอร์ถอยหลังจากผู้เล่นเมื่อโดนตี
  // เดินมอนสเตอร์ 1 ก้าว: ไม่ทะลุภูเขา/หน้าผา (เฉพาะโลกภายนอก) ลื่นไถลตามแกนเมื่อชน
  function monsterBlockedAt(m, x, y) { return (m.area == null || m.area === "world") && (elevAt(x, y) > 0.5 || inVillage(x, y, KEEP_OUT)); }
  let frameK = 1; // เวลาของเฟรมนี้เทียบกับ 1/60 วิ (ความเร็วมอนเขียนเป็นต่อเฟรมที่ 60 FPS)
  function monsterStep(m, vx, vy) {
    vx *= frameK; vy *= frameK;
    if (!monsterBlockedAt(m, m.x + vx, m.y + vy)) { m.x += vx; m.y += vy; return; }
    if (!monsterBlockedAt(m, m.x + vx, m.y)) m.x += vx; else if (!monsterBlockedAt(m, m.x, m.y + vy)) m.y += vy;
  }
  function knockbackMonster(m, dist) {
    let dx = m.x - myX, dy = m.y - myY;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const startX = m.x, startY = m.y;
    const kb = areaBounds(m.area || "world");
    const endX = Phaser.Math.Clamp(startX + dx * dist, kb.x0, kb.x1), endY = Phaser.Math.Clamp(startY + dy * dist, kb.y0, kb.y1);
    const proxy = { t: 0 };
    scene.tweens.add({
      targets: proxy, t: 1, duration: 140, ease: "Quad.easeOut", delay: Math.max(0, (m.holdUntil || 0) - Date.now()), // ค้างก่อนแล้วค่อยกระเด็น
      onUpdate: () => {
        if (!m.alive || !m.gfx || !m.gfx.scene) return;
        m.x = startX + (endX - startX) * proxy.t; m.y = startY + (endY - startY) * proxy.t;
        const p = toIso(m.x, m.y), cfgK = MONSTER_TYPES[m.kind];
        m.gfx.setPosition(p.x, p.y).setDepth(isoDepth(m.x, m.y));
        m.bar.setPosition(p.x, p.y - m.barY0).setDepth(isoDepth(m.x, m.y) + 1); if (m.shd) m.shd.setPosition(m.shdReal ? p.x : p.x + 4, m.shdReal ? p.y : p.y + 1);
        if (m.ring) m.ring.setPosition(p.x, p.y);
        if (m.nameTag) m.nameTag.setPosition(p.x, p.y - m.barY0 - 12);
      },
    });
    m.patrolOX = endX; m.patrolOY = endY;
  }
  function burst(sx, sy, color) {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const dot = scene.add.circle(sx, sy - 14, 2.5, color).setDepth(99999);
      scene.tweens.add({ targets: dot, x: sx + Math.cos(ang) * 26, y: sy - 14 + Math.sin(ang) * 26, alpha: 0, duration: 450, ease: "Cubic.easeOut", onComplete: () => dot.destroy() });
    }
  }
  // ก้าวพุ่งสั้นๆ ไปตามทิศที่หัน (ให้ท่าโจมตีมีน้ำหนัก)
  let lungeTw = null;
  function lungeStep(d, px) {
    const v = DIR_VEC[d], sp = myBody.spriteRef;
    if (lungeTw) { lungeTw.stop(); sp.x = 0; sp.y = 0; } // ท่าใหม่ตัดท่าเก่ากลางคัน: ไม่ให้ตัวเยื้องค้าง
    lungeTw = scene.tweens.add({ targets: sp, x: v[0] * px, y: v[1] * px * 0.55, duration: 60, yoyo: true, ease: "Quad.easeOut", onComplete: () => { lungeTw = null; } });
  }
  // ท่าโจมตีตามทิศ (ทุกอาชีพ): เริ่มที่เฟรมง้างสุด เฟรมปะทะตรงกับเวลาดาเมจ แล้วเป็นท่าเก็บที่เดิน/สกิล/กลิ้งตัดได้
  // skill = ใช้ท่าของสกิลนั้น (เวลาต่อเฟรมอยู่ใน RpgSprites.SKILL_POSE) ถ้าชีทมาแล้ว
  function playAttackAnim(hitMs, skill) {
    const cls = myChar.classId, key = `${cls}_atk_${myDir}`, sp = myBody.spriteRef, A = FEEL.ANIM, pose = `${cls}_atk_${skill}_${myDir}`;
    if (skill && myBody.isReal && scene.anims.exists(pose)) {
      if (lungeTw) { lungeTw.stop(); lungeTw = null; sp.x = 0; sp.y = 0; }
      const now = Date.now(); myBody.hitAt = now + Math.min(hitMs, 100); myBody.attackUntil = now + RpgSprites.SKILL_POSE[skill][0].reduce((a, b) => a + b, 0);
      myBody.tailScale = 1; sp.anims.timeScale = 1; sp.play(pose);
      return;
    }
    lungeStep(myDir, 6);
    if (!myBody.isReal || !scene.anims.exists(key)) return;
    const wind = Math.min(hitMs, 100), rate = ((A.hit - A.start) * 1000) / wind;
    myBody.hitAt = Date.now() + wind; myBody.attackUntil = myBody.hitAt + (A.count - A.hit) * A.tail;
    myBody.tailScale = 1000 / A.tail / rate;
    sp.anims.timeScale = 1;
    sp.play({ key, startFrame: A.start, frameRate: rate });
  }

  function nearestTargets(maxCount, radius) {
    radius = radius || 1.3;
    const list = [];
    for (const m of monsters) {
      if (!m.alive || Math.abs(m.x - myX) >= radius || Math.abs(m.y - myY) >= radius) continue;
      const d = Phaser.Math.Distance.Between(myX, myY, m.x, m.y);
      if (d < radius) list.push({ type: "monster", ref: m, d });
    }
    trainingDummies.forEach((dm) => { if (dm.area !== currentArea.id) return; const d = Math.hypot(myX - dm.x, myY - dm.y); if (d < radius) list.push({ type: "dummy", ref: dm, d }); });
    for (const n of nests) { if (!n.alive || Math.abs(myX - n.x) > radius + 1) continue; const s = Math.hypot(myX - n.x, myY - n.y), d = Math.max(0.05, s - NEST.reach); if (d < radius) list.push({ type: "nest", ref: n, d, s }); } // d ถึงขอบรัง · s ถึงกลางรัง: มอนที่ประชิดได้ก่อน
    const dBoss = Phaser.Math.Distance.Between(myX, myY, BOSS_POS.x, BOSS_POS.y);
    if (bossState.alive && dBoss < Math.max(radius, BOSS_POS.range)) list.push({ type: "boss", d: dBoss });
    list.sort((a, b) => (a.s || a.d) - (b.s || b.d));
    return list.slice(0, maxCount);
  }
  function nearestTarget() { return nearestTargets(1, 1.3)[0] || null; }
  function targetGridPos(t) { return t.type === "boss" ? { x: BOSS_POS.x, y: BOSS_POS.y } : { x: t.ref.x, y: t.ref.y }; }
  function ringEffect(sx, sy, color) {
    const ring = scene.add.circle(sx, sy - 10, 6, color, 0).setStrokeStyle(3, color, 0.9).setDepth(99999);
    scene.tweens.add({ targets: ring, radius: 46, alpha: 0, duration: 400, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
  }
  // ย้ายตัวผู้เล่นเร็วๆ (กลิ้ง/พุ่ง) · ครบ hold ms แล้วการเดินตัดได้
  let dashTw = null, dashHold = 0, backTimer = null;
  function stopDash() { if (dashTw) { dashTw.stop(); dashTw = null; } }
  function dashTo(gx, gy, duration, hold) {
    stopDash(); dashHold = Date.now() + hold;
    const obj = { x: myX, y: myY };
    dashTw = scene.tweens.add({
      targets: obj, x: gx, y: gy, duration, ease: "Cubic.easeOut",
      onUpdate: () => { myX = obj.x; myY = obj.y; },
      onComplete: () => { dashTw = null; },
    });
  }
  // จบท่าเก็บ/การถอยกลับของท่าก่อนหน้า ให้ท่าใหม่เริ่มได้ทันที (force = ตัดแม้กำลังพุ่ง)
  function endRecovery(force) {
    if (backTimer) { backTimer.remove(); backTimer = null; }
    if (force || Date.now() >= dashHold) stopDash();
    myBody.attackUntil = 0;
  }
  // จุดไกลสุดตามเส้นตรงที่ไปได้โดยไม่ทะลุกำแพง/ต้นไม้/ขอบพื้นที่
  function clearPath(dx, dy) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.15)), b = currentArea.b, to = { x: myX, y: myY };
    for (let i = 1; i <= n; i++) {
      const x = Phaser.Math.Clamp(myX + (dx * i) / n, b.x0, b.x1), y = Phaser.Math.Clamp(myY + (dy * i) / n, b.y0, b.y1);
      if (collidesWithTree(x, y)) break;
      to.x = x; to.y = y;
    }
    return to;
  }
  // หาเป้าแล้วหันไปหาทันที · melee: เป้าเกินระยะนิดเดียว → พุ่งเข้าไป (ไม่พุ่งถ้ากำลังเดินหนี) · null = ไม่มีเป้าที่ตีถึง
  function acquire(range, melee) {
    const L = FEEL.LUNGE, t = nearestTargets(1, melee ? range + L.range : range)[0];
    if (!t) return null;
    if (t.type === "boss" || t.d < range) { faceTarget(t); return t; }
    const gp = targetGridPos(t), sv = screenVecFromGrid(gp.x - myX, gp.y - myY), inp = moveInput();
    if (inp.x * sv.x + inp.y * sv.y < 0) return null;
    faceTarget(t);
    const k = (t.d - L.stop) / t.d, to = clearPath((gp.x - myX) * k, (gp.y - myY) * k);
    dashTo(to.x, to.y, L.ms, L.ms);
    return Math.hypot(gp.x - to.x, gp.y - to.y) < range ? t : null;
  }
  // จุดที่ยิง/ร่ายไป: ที่เป้า หรือข้างหน้าเมื่อไม่มีเป้า · hit() = ตัวที่โดนจริงตอนไปถึง (อาจเป็น null)
  function aim(t) {
    if (t) return { gp: targetGridPos(t), to: targetIsoPos(t), hit: () => t };
    const v = DIR_VEC[myDir], dx = v[0] / TILE_W + v[1] / TILE_H, dy = v[1] / TILE_H - v[0] / TILE_W, l = Math.hypot(dx, dy) || 1;
    const gp = { x: myX + (dx / l) * FEEL.AIR.dist, y: myY + (dy / l) * FEEL.AIR.dist }, p = toIso(gp.x, gp.y);
    return { gp, to: { x: p.x, y: p.y - 18 }, hit: () => targetsWithin(gp.x, gp.y, FEEL.AIR.r)[0] || null };
  }

  // ---------- แอนิเมชันต่อสู้ของมอนสเตอร์ ----------
  // ท่าเซตอนโดนตี (ภาพอย่างเดียว ไม่ขัดการโจมตี) · บอสไม่เซ
  function monsterHitAnim(m) {
    const a = m.gfx && m.gfx.anims, key = monAnimKey(m, "hit"), now = Date.now();
    if (!a || m.boss || m.telegraphing || now < (m.atkUntil || 0) || !scene.anims.exists(key) || (a.isPlaying && a.currentAnim && a.currentAnim.key.includes("_atk_"))) return;
    m.animLock = now + scene.anims.get(key).duration; m.gfx.play(key);
  }
  function monsterWindAnim(m, ms) {
    const key = monAnimKey(m, "wind"); if (!m.gfx || !m.gfx.scene || !scene.anims.exists(key)) return;
    faceMonster(m, myX - m.x, myY - m.y); m.animLock = Date.now() + ms; m.gfx.play(key);
  }
  // struck = ง้างมาแล้วระหว่างวงเตือน เริ่มที่จังหวะฟาดเลย
  function monsterAttackAnim(m, struck) {
    const gfx = m.gfx; if (!gfx || !gfx.scene) return;
    if (scene.textures.exists("mon_" + monsterComboKey(m))) {
      faceMonster(m, myX - m.x, myY - m.y);
      const key = monAnimKey(m, "atk");
      if (scene.anims.exists(key)) {
        const art = RpgSprites.monArt(monsterComboKey(m)), startFrame = struck && art ? art.hitAt - 1 : 0, an = scene.anims.get(key);
        m.animLock = Date.now() + an.duration * (1 - startFrame / an.frames.length) + 60;
        gfx.anims.timeScale = 1;
        gfx.play({ key, startFrame });
      }
    } else { // ภาพโหลดไม่ขึ้น
      scene.tweens.add({ targets: gfx, scaleX: gfx.scaleX * 1.3, scaleY: gfx.scaleY * 0.78, duration: 100, yoyo: true, ease: "Quad.easeOut" });
    }
  }
  function monsterComboKey(m) { return m.artOn ? m.art : m.kind === "hera" ? ["hera0", "hera1", "hera2"][m.variant || 0] : m.kind; }
  function monsterDeathAnim(m) {
    const gfx = m.gfx; if (!gfx || !gfx.scene) return;
    gfx.setAlpha(1); monTint(m); if (gfx.anims) gfx.anims.resume();
    const key = monAnimKey(m, "die");
    if (key && scene.anims.exists(key)) {
      m.animLock = Date.now() + 99999;
      gfx.anims.timeScale = 1;
      gfx.play(key);
      gfx.once("animationcomplete", () => { if (gfx.scene) { scene.tweens.add({ targets: gfx, alpha: 0.12, duration: 800 }); if (m.shd && m.shdReal) scene.tweens.add({ targets: m.shd, alpha: 0, duration: 800 }); } });
    } else {
      scene.tweens.add({ targets: gfx, angle: gfx.flipX ? -90 : 90, alpha: 0.12, duration: 500, ease: "Quad.easeIn" });
    }
  }
  function flashPlayerHurt() {
    const sp = myBody && myBody.spriteRef; if (!sp) return;
    sp.setTint(0xff5555); heroTint.hurt = Date.now() + 150;
    scene.time.delayedCall(160, () => { if (sp.scene) { heroTint.hurt = 0; heroTint(); } });
  }

  // มอนสเตอร์ไล่มาโจมตีเราเอง (ไม่ฆ่า: เลือดไม่ต่ำกว่า 1)
  // ================= ระบบตายของผู้เล่น =================
  let playerDead = false, invulnUntil = 0;
  // จุดฟื้น = ศิลาเดินทางล่าสุดที่ปลดแล้ว (char.lastWp จาก riseStep) หรือหมู่บ้าน · ตายซ้ำที่ศิลาเดิมโดยยังไม่ได้ล้มมอนเลย = กลับหมู่บ้าน กันวนตาย
  let riseId = null, riseKills = 0;
  function riseSpot() {
    const wp = WAYPOINTS.find((w) => w.id === myChar.lastWp && (myChar.waypoints || {})[w.id]);
    if (!wp || (riseId === wp.id && riseKills === stats.kills)) return { id: null, x: HOME.x, y: HOME.y, name: C.place.village };
    return { id: wp.id, x: wp.x + 1.3, y: wp.y + 0.9, name: wp.name };
  }
  function riseStep() {
    if (currentArea.id !== "world" || playerDead) return;
    const near = inVillage(myX, myY) ? null : WAYPOINTS.find((w) => Math.hypot(myX - w.x, myY - w.y) < 3), id = near && near.id;
    if (near === undefined || (near && !(myChar.waypoints || {})[id]) || (myChar.lastWp || null) === id) return;
    saveChar({ lastWp: id });
  }
  function playerDie() {
    if (playerDead) return;
    playerDead = true; velX = 0; velY = 0;
    const lost = P.deathLoss(myChar.gold, myChar.level), rise = riseSpot(); riseId = rise.id; riseKills = stats.kills;
    saveChar({ gold: myChar.gold - lost, hp: 0 });
    sfx.lowHp(); shakeCam(260, 0.012);
    toast(RT("m.died", { lost, p1: rise.name }));
    const sp = myBody.spriteRef;
    sp.stop(); myBody.attackUntil = Date.now() + 5000; if (myBody.shd) { myBody.shd.setVisible(false); myBody.list[0].setVisible(true); }
    scene.tweens.add({ targets: sp, angle: dirIsLeft(myDir) ? -90 : 90, y: 7, alpha: 0.55, duration: 480, ease: "Quad.easeIn" });
    scene.time.delayedCall(2800, () => respawnPlayer(rise));
  }
  function respawnPlayer(rise) {
    const sp = myBody.spriteRef;
    playerDead = false; invulnUntil = Date.now() + 3500;
    // ตายในดันเจี้ยน/ถ้ำ/อาคาร: ต้องกลับมาที่โลกภายนอกจริงๆ (ไม่งั้นขอบเขตพื้นที่จะดึงตัวไปติดในห้อง)
    if (currentArea.id !== "world") { currentArea = WORLD_AREA; mapRun = null; applyAreaCamera(); }
    transitioning = false;
    myX = rise.x; myY = rise.y; velX = 0; velY = 0;
    { const rp = toIso(myX, myY); scene.cameras.main.centerOn(rp.x, rp.y - 20); }
    sp.setAngle(0); sp.y = 0; sp.setAlpha(1); myBody.attackUntil = 0; if (myBody.shd) { myBody.shd.setVisible(true); myBody.list[0].setVisible(false); }
    esNow = gearStats.es;
    saveChar({ hp: Math.max(1, Math.ceil(effMaxHp() * 0.5)), mp: effMaxMp() });
    toast(RT("m.revived", { p1: rise.name }));
    scene.tweens.add({ targets: sp, alpha: 0.35, duration: 160, yoyo: true, repeat: 10, onComplete: () => sp.setAlpha(1) });
  }

  // ---- ท่าโจมตีหนักที่มีสัญญาณเตือน (rare / บอส): วงบนพื้นเติมเต็มก่อนปล่อย ต้องเดินหนีหรือกลิ้งหลบ ----
  // slam = ทุบตรงตำแหน่งที่เรายืนตอนเริ่มง้าง ; sweep (บอส) = คลื่นรอบตัวบอส ต้องถอยออกหรือกลิ้งผ่าน
  function monRawDmg(m) {
    const cfg = MONSTER_TYPES[m.kind];
    return Math.max(1, Math.round((m.tier + 1) * cfg.counterMul * (m.boss ? 1.6 : 1) * 0.85 * (1 + 0.06 * (myChar.level - 1)) * (m.dungeon ? 1.15 : 1) * (m.rar ? m.rar.dmg : 1) * (m.mapDmg || 1) * echoDmg(m)));
  }
  // วงระเบิดบนพื้น: เตือนแล้วเติมเต็มก่อนปล่อย (ใช้กับท่าบอสแมพและพื้นไหม้)
  function groundBlast(cx, cy, R, wind, col, raw, dtype, lvl, srcX, srcY, delay) {
    scene.time.delayedCall(delay || 0, () => {
      if (currentArea.id !== "mp1") return;
      const cp = toIso(cx, cy), art = fx.blast(cp.x, cp.y, isoDepth(cx, cy), R, wind, col, groundDust(cx, cy).soil);
      scene.time.delayedCall(wind, () => {
        if (currentArea.id !== "mp1") { if (art) art.stop(); return; }
        if (art) art.strike();
        if (playerDead || Math.hypot(myX - cx, myY - cy) > R * 0.9) return;
        if (Date.now() < invulnUntil) { const ip = myIsoPos(); floatDamage(ip.x, ip.y - 40, RT("m.evaded"), "#a7f3d0", true); return; }
        const hit = applyPlayerDamage(raw, dtype, lvl, srcX, srcY);
        if (!hit) return;
        flashPlayerHurt(); shakeCam(120, 0.007); sfx.hit();
        if (myChar.hp <= 0) playerDie();
      });
    });
  }
  // ท่าบอสแมพ: barrage = ระเบิดหลายจุดรอบตัวเรา ; charge = พุ่งชนเป็นแนวยาวแล้วไปหยุดปลายทาง
  function mapBossPattern(m, pattern, dtype) {
    const col = { fire: 0xfb923c, cold: 0x7dd3fc, lightning: 0xfde047, venom: 0xc084fc }[dtype] || 0xef4444, lvl = myChar.level + m.tier, raw = monRawDmg(m);
    const mp0 = toIso(m.x, m.y), now0 = Date.now();
    m.telegraphing = true; m.nextAtk = now0 + 2600; m.strikeAt = pattern === "charge" ? now0 + 1100 : 0; // ท่าหว่านวงขัดไม่ได้
    callMove(bossMoveName(m, pattern), m);
    if (pattern === "nova") {  // สองวงซ้อน: วงในแล้ววงนอก ยืนช่องว่างระหว่างจุดระเบิดเพื่อหลบ
      m.atkUntil = now0 + 2200; const bR = (r, n, off, d0) => { for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2; groundBlast(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, 1.25, 1000, col, Math.round(raw * 1.2), dtype, lvl, m.x, m.y, d0); } };
      bR(2.6, 8, 0, 0); bR(5.0, 12, Math.PI / 12, 700); scene.time.delayedCall(2000, () => { m.telegraphing = false; }); return;
    }
    if (pattern === "pools") {  // บ่อพิษหว่านรอบตัวผู้เล่นทีละลูก ต้องเดินหลบไม่หยุด
      m.atkUntil = now0 + 2600; for (let i = 0; i < 7; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 2.6; groundBlast(myX + Math.cos(a) * r, myY + Math.sin(a) * r, 1.5, 1100, 0xa3e635, Math.round(raw * 1.1), "venom", lvl, m.x, m.y, i * 330); }
      scene.time.delayedCall(2500, () => { m.telegraphing = false; }); return;
    }
    if (pattern === "barrage") {
      m.atkUntil = now0 + 1800;
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 1.2 + Math.random() * 1.6;
        groundBlast(myX + Math.cos(a) * r, myY + Math.sin(a) * r, 1.25, 900, col, Math.round(raw * 1.3), dtype, lvl, m.x, m.y, i * 260);
      }
      scene.time.delayedCall(1700, () => { m.telegraphing = false; });
      return;
    }
    const b = areaBounds(m.area || "world"), dx = myX - m.x, dy = myY - m.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, span = Math.min(9, len + 3);
    const ex = Phaser.Math.Clamp(m.x + ux * span, b.x0, b.x1), ey = Phaser.Math.Clamp(m.y + uy * span, b.y0, b.y1), sx = m.x, sy = m.y;
    const WIND = 1100; m.atkUntil = now0 + WIND + 500;
    const lane = fx.lane(toIso(sx, sy), toIso(ex, ey), isoDepth(sx, sy), 1.15, WIND, groundDust(sx, sy).soil); // ทางที่เห็น = ทางที่โดนจริง
    scene.time.delayedCall(WIND, () => {
      if (lane) lane.stop(); m.telegraphing = false;
      if (!m.alive || currentArea.id !== "mp1") return;
      if (Date.now() < (m.stunUntil || 0)) { floatDamage(mp0.x, mp0.y - 30, RT("m.interrupted"), "#fde047", true); return; }
      monsterAttackAnim(m);
      const pHit = (() => { const vx = ex - sx, vy = ey - sy, L2 = vx * vx + vy * vy || 1, t = Phaser.Math.Clamp(((myX - sx) * vx + (myY - sy) * vy) / L2, 0, 1); return Math.hypot(myX - (sx + vx * t), myY - (sy + vy * t)) < 1.15; })();
      scene.tweens.add({ targets: { v: 0 }, v: 1, duration: 180, onUpdate: (tw) => { const k = tw.getValue(); m.x = sx + (ex - sx) * k; m.y = sy + (ey - sy) * k; }, onComplete: () => { m.x = ex; m.y = ey; } });
      if (lane) lane.strike(); shakeCam(220, 0.011);
      if (playerDead || !pHit) return;
      if (Date.now() < invulnUntil) { const ip = myIsoPos(); floatDamage(ip.x, ip.y - 40, RT("m.evaded"), "#a7f3d0", true); return; }
      const hit = applyPlayerDamage(Math.round(raw * 2.1), dtype, lvl, sx, sy);
      if (!hit) return;
      flashPlayerHurt(); sfx.hit(); if (myChar.hp <= 0) playerDie();
    });
  }
  let nextBurn = 0;
  function mapBurnStep(now) {
    if (!mapRun || mapRun.done || currentArea.id !== "mp1" || playerDead) return;
    const A = P.scrollAggregate(mapRun.way); if (!(A.burn > 0) || now < nextBurn) return;
    nextBurn = now + 3200;
    const raw = Math.max(2, Math.round((4 + myChar.level * 1.2) * (0.6 + 0.35 * A.burn)));
    groundBlast(myX, myY, 1.3, 1100, 0xfb923c, raw, "fire", myChar.level + mapRun.way.tier, myX, myY, 0);
  }
  // บอสในสายตาของเอฟเฟกต์: เท้า ความลึก ทิศที่หัน และการยืด/ยุบของตัวตอนง้าง
  const HERA_TINT = [0xb9a0dc, 0xe6b060, 0x9ccbe8], mobTint = (m) => m.kind === "hera" ? HERA_TINT[m.variant || 0] : 0; // ครีบของเหรา: ป่าและหนอง ทราย หิมะ
  function bossPos(m) { const p = toIso(m.x, m.y), g = m.gfx && m.gfx.scene ? m.gfx : null; return { x: p.x, y: p.y, d: isoDepth(m.x, m.y), dir: m.dir == null ? 2 : m.dir, sx: g ? g.scaleX / m.baseScale : 1, sy: g ? g.scaleY / m.baseScale : 1, soil: groundDust(m.x, m.y).soil }; }
  // ท่าใหญ่ประจำบอสใช้ชื่อของตัวเอง ท่าอื่นใช้ชื่อกลาง
  function bossMoveName(m, pattern) { const big = C.bossMove.big[m.art ? m.art.slice(5) : m.area]; return big && big.at === pattern ? big.name : C.bossMove.shared[pattern]; }
  function monsterTelegraph(m, forcePattern) {
    const dtype = monsterDType(m), boss = !!m.boss;
    const rr = Math.random(), pattern = forcePattern || (boss && m.kit === "barrage" && rr < 0.6 ? "barrage" : boss && m.kit === "charge" && rr < 0.6 ? "charge" : boss && m.kit === "nova" && rr < 0.6 ? "nova" : boss && m.kit === "pools" && rr < 0.6 ? "pools" : boss && rr < 0.4 ? "sweep" : "slam");
    if (pattern === "barrage" || pattern === "charge" || pattern === "nova" || pattern === "pools") return mapBossPattern(m, pattern, dtype);
    const R = pattern === "sweep" ? 3.0 : boss ? 2.0 : 1.5, WIND = boss ? 1000 : 850;
    const cx = pattern === "sweep" ? m.x : myX, cy = pattern === "sweep" ? m.y : myY, cp = toIso(cx, cy);
    const col = { fire: 0xfb923c, cold: 0x7dd3fc, lightning: 0xfde047, venom: 0xc084fc }[dtype] || 0xef4444;
    const W = R * FEEL.RING, H = W / 2; // วงที่เห็น = วงจริง (โดนที่ 0.9 ของวง)
    m.telegraphing = true; m.strikeAt = Date.now() + WIND; m.atkUntil = Date.now() + WIND + 300; m.nextAtk = Date.now() + WIND + 1800;
    monsterWindAnim(m, WIND);
    const spot = { ...cp, d: isoDepth(cx, cy), soil: groundDust(cx, cy).soil }, who = () => bossPos(m), snd = boss ? "" : "mob_slam";
    const art = boss ? fx.boss(m.art || m.area, pattern, who, spot, R, WIND) : fx.mobSlam(m.kind, who, spot, R, WIND, col, mobTint(m)), rings = art && boss ? [fx.warn(cp.x, cp.y, R, WIND)] : [];
    if (art) sfx.skill(snd || art.id);
    else {
      const ring = scene.add.ellipse(cp.x, cp.y + 8, W, H, col, 0.12).setStrokeStyle(3, col, 0.95).setDepth(99990);
      const fill = scene.add.ellipse(cp.x, cp.y + 8, W, H, col, 0.38).setDepth(99991).setScale(0.05);
      scene.tweens.add({ targets: fill, scaleX: 1, scaleY: 1, duration: WIND, ease: "Linear" });
      rings.push({ stop() { ring.destroy(); fill.destroy(); } });
    }
    const mp0 = toIso(m.x, m.y);
    if (boss) callMove(bossMoveName(m, pattern), m); else if (!art) floatDamage(mp0.x, mp0.y - m.barY0 - 10, "⚠️", "#f87171", true);
    scene.tweens.add({ targets: m.gfx, scaleX: m.baseScale * 1.12, scaleY: m.baseScale * 0.84, duration: WIND * 0.9, ease: "Sine.easeIn" });
    scene.time.delayedCall(WIND, () => {
      rings.forEach((r) => r.stop()); m.telegraphing = false;
      if (m.gfx && m.gfx.scene) scene.tweens.add({ targets: m.gfx, scaleX: m.baseScale, scaleY: m.baseScale, duration: 120 });
      if (!m.alive) { if (art) art.stop(); return; }
      if (Date.now() < (m.stunUntil || 0)) { if (art) art.stop(); floatDamage(mp0.x, mp0.y - 30, RT("m.interrupted"), "#fde047", true); return; } // สตั๊น/แข็ง ขัดท่าได้
      monsterAttackAnim(m, true);
      if (art) { art.strike(); sfx.skill((snd || art.id) + "_hit"); } else { ringEffect(cp.x, cp.y + 8, col); burst(cp.x, cp.y, col); }
      shakeCam(190, 0.01);
      if (playerDead) return;
      if (Math.hypot(myX - cx, myY - cy) > R * 0.9) return; // หนีพ้นวงทัน
      if (Date.now() < invulnUntil) { const ip = myIsoPos(); floatDamage(ip.x, ip.y - 40, RT("m.evaded"), "#a7f3d0", true); return; }
      const hit = applyPlayerDamage(Math.round(monRawDmg(m) * (boss ? 1.9 : 2.2)), dtype, myChar.level + m.tier, m.x, m.y);
      if (!hit) return;
      flashPlayerHurt(); shakeCam(150, 0.009); sfx.hit();
      const rv = screenVecFromGrid(myX - cx, myY - cy), rl = Math.hypot(rv.x, rv.y) || 1;
      velX += (rv.x / rl) * 7; velY += (rv.y / rl) * 5;
      if (myChar.hp <= 0) playerDie(); else if (myChar.hp <= 3) { toast(RT("m.lowHp")); sfx.lowHp(); }
    });
  }

  function monsterHitsPlayer(m) {
    monsterAttackAnim(m);
    const at = () => m.alive && bossPos(m); if (m.boss) fx.boss(m.art || m.area, "hit", at); else fx.mob(m.kind, at, mobTint(m));
    const cfg = MONSTER_TYPES[m.kind];
    // เตือนก่อนโจมตี: เครื่องหมาย ! + ตัวย่อรวบแรง
    const w0 = toIso(m.x, m.y);
    const warn = scene.add.text(w0.x, w0.y - m.barY0 - 26, "!", { fontSize: "22px", color: "#f87171", fontStyle: "bold", stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5).setDepth(99999);
    scene.tweens.add({ targets: warn, y: warn.y - 8, alpha: 0, duration: 280, onComplete: () => warn.destroy() });
    scene.tweens.add({ targets: m.gfx, scaleX: m.baseScale * 1.1, scaleY: m.baseScale * 0.92, duration: 130, yoyo: true });
    scene.time.delayedCall(260, () => {
      if (!m.alive || playerDead || Date.now() < invulnUntil) return;
      if (Math.hypot(myX - m.x, myY - m.y) > 1.5) return; // เราหนีออกไปทันก่อนโดน
      const raw = Math.max(1, Math.round((m.tier + 1) * cfg.counterMul * (m.boss ? 1.6 : 1) * 0.85 * (1 + 0.06 * (myChar.level - 1)) * (m.dungeon ? 1.15 : 1) * (m.rar ? m.rar.dmg : 1) * (m.mapDmg || 1) * echoDmg(m)));
      const hitDmg = applyPlayerDamage(raw, monsterDType(m), myChar.level + m.tier, m.x, m.y);
      if (!hitDmg) return;
      flashPlayerHurt(); shakeCam(110, 0.006); sfx.hit();
      // ถูกตีแล้วเซถอยหลัง (ใช้แรงส่งของระบบเดินนุ่มๆ)
      const rv = screenVecFromGrid(myX - m.x, myY - m.y), rl = Math.hypot(rv.x, rv.y) || 1;
      velX += (rv.x / rl) * 5; velY += (rv.y / rl) * 4;
      if (myChar.hp <= 0) { playerDie(); return; }
      if (myChar.hp <= 3) { toast(RT("m.lowHp")); sfx.lowHp(); }
    });
  }

  function addMaterials(add, gift) { // gift = ของรางวัล ไม่นับในใบเก็บวัตถุดิบ
    const mats = { ...(myChar.materials || {}) }; let total = 0;
    Object.entries(add).forEach(([id, n]) => { mats[id] = (mats[id] || 0) + n; total += n; });
    saveChar({ materials: mats, matTotal: (myChar.matTotal || 0) + total, soulTotal: (myChar.soulTotal || 0) + (add.soul || 0), crystalTotal: (myChar.crystalTotal || 0) + (add.crystal || 0) });
    if (!gift) Object.entries(add).forEach(([id, n]) => dailyStep("gather", id, n));
  }
  // ดรอปวัตถุดิบตามชนิดมอนสเตอร์ (บอสโซนดรอปแน่นอน + แก่นบอส)
  function dropLoot(m, p) {
    const id = m.kind;
    const add = {};
    if (m.boss) { add[id] = 2 + Math.floor(Math.random() * 2); add.core = 1; if (m.dungeon) add.soul = 3 + Math.floor(Math.random() * 3); if (m.cave) { add.crystal = 4 + Math.floor(Math.random() * 3); add.soul = 1 + Math.floor(Math.random() * 2); } }
    else { const n = (Math.random() < 0.6 ? 1 : 0) + (m.tier >= 2 && Math.random() < 0.3 ? 1 : 0); if (n) add[id] = n; }
    if (m.cave && !m.boss) { if (Math.random() < 0.5) add.crystal = 1 + (Math.random() < 0.3 ? 1 : 0); }
    else if (m.dungeon && !m.boss && Math.random() < 0.38) add.soul = 1 + (Math.random() < 0.2 ? 1 : 0);
    if (Object.keys(add).length) {
      addMaterials(add);
      let i = 0;
      Object.entries(add).forEach(([mid, n]) => { scene.time.delayedCall(260 + i * 240, () => floatDamage(p.x, p.y - 36, `+${n} ${MATERIALS[mid].icon}`, "#fde68a")); i++; });
    }
    if (!m.boss && Math.random() < 0.06) { saveChar({ potions: myChar.potions + 1 }); scene.time.delayedCall(700, () => floatDamage(p.x, p.y - 36, "+1 🧪", "#86efac")); }
  }

  function applyDamage(target, dmg, label, quiet) {
    lastHitTarget = target; lastHitAt = Date.now(); if (!quiet) lastCombatAt = Date.now();
    if (target.type === "dummy") { dummyHit(target.ref, dmg); return; }
    if (target.type === "nest") { nestHit(target.ref, dmg, label, quiet); return; }
    if (target.type === "monster") {
      const m = target.ref;
      let crit = false;
      if (!quiet && Math.random() < 0.12 + gearStats.critChance / 100 + curCritBonus) { crit = true; dmg = Math.round(dmg * (1.6 + gearStats.critMulti / 100)); }
      dmg = gearHit(m, dmg);
      dmg = monsterStunStep(m, dmg);
      // ดันเจี้ยน/ถ้ำ/บอสโซน: ยิ่งเลเวลสูงยิ่งเหนียวขึ้น (เลเวล 10 ขึ้นไป +6%/เลเวล) ให้ยังท้าทายเมื่อตัวละครแข็งแกร่ง
      if (m.dungeon || m.boss) dmg = Math.max(1, Math.round(dmg / (1 + 0.06 * Math.max(0, myChar.level - 10))));
      m.hp -= dmg;
      const p = toIso(m.x, m.y);
      floatDamage(p.x, p.y - 8, crit ? `${dmg}!` : `-${dmg}`, crit ? "#fb923c" : (curHitColor || "#fbbf24"), crit);
      if (crit) { shakeCam(150, 0.008); sfx.crit(); }
      if (!quiet) {
        if (m.hp > 0) monsterHitAnim(m);
        hitStop(m, crit ? FEEL.HITSTOP.crit : FEEL.HITSTOP.hit);
        flashFlicker(m.gfx);
        if (!fx.hit(p.x, p.y - 22, crit, 22)) slashEffect(p.x, p.y - 4, 0xfff3b0, dirIsLeft(myDir));
        shakeCam(90, 0.004);
        if (m.hp > 0) {
          knockbackMonster(m, m.boss ? 0.12 : 0.35);
          scene.tweens.add({ targets: m.gfx, scaleX: m.baseScale * 1.14, scaleY: m.baseScale * 0.88, duration: 70, yoyo: true });
        }
      }
      const cfgM = MONSTER_TYPES[m.kind];
      if (m.hp <= 0) {
        gearKillFx(m);
        m.alive = false; monsterDeathAnim(m); if (m.shd && !m.shdReal) m.shd.setVisible(false); m.bar.setVisible(false); if (m.sbar) m.sbar.setVisible(false); if (m.ring) m.ring.setVisible(false); if (m.nameTag) m.nameTag.setVisible(false);
        m.respawnAt = m.map || (m.nest && !(m.campLeader && m.nest.alive)) ? Infinity : Date.now() + (m.dungeon ? (m.boss ? 90000 : 45000) : m.boss ? 60000 : m.nest ? NEST.backMs : cfgM.respawnMs); // มอนรัง: nestStep ปล่อยเกิดทีละตัว · หัวหน้ากลับพร้อมรอบรัง
        burst(p.x, p.y, cfgM.burst); ringEffect(p.x, p.y + 6, cfgM.burst);
        hitStop(m, FEEL.HITSTOP.kill);
        shakeCam(180, 0.009);
        sfx.kill();
        const patch = { questNagaKills: myChar.questNagaKills + 1 };
        if (m.kind === "kumbhan") patch.questKumbhanKills = (myChar.questKumbhanKills || 0) + 1;
        // กลางคืนนับเฉพาะโลกนอก · ค่าย = nestCleared
        if (!m.dungeon && !m.cave && !m.map && currentArea.id === "world" && P.isNightHour(gameHourNow)) patch.counts = RpgTitles.bump(myChar, "night");
        saveChar(patch);
        if (m.nest) nestCleared(m.nest);
        const mulR = (m.boss ? 5 : m.cave ? 1.8 : m.dungeon ? 1.5 : 1) * (m.far && !m.map ? P.farRewardMul(m.mapDmg) : 1);
        const nightXp = (!m.dungeon && !m.cave && !m.map && currentArea.id === "world") ? P.nightMods(gameHourNow).xp * P.weatherMods(wxKind, wxI).xp : 1;
        const xpR = (cfgM.xpBase + m.tier * cfgM.xpPerTier) * mulR * nightXp;
        const goldR = Math.round((cfgM.goldBase + m.tier * cfgM.goldPerTier) * mulR);
        if (m.boss) { saveChar({ potions: myChar.potions + 2, zoneBossKills: m.dungeon ? (myChar.zoneBossKills || {}) : { ...(myChar.zoneBossKills || {}), [m.bossKey || m.kind]: ((myChar.zoneBossKills || {})[m.bossKey || m.kind] || 0) + 1 } }); shakeCam(300, 0.012); sfx.bossDown(); bossLastWords(m); }
        stats.kills++;
        gainReward(xpR, goldR, m.boss ? RT("m.bossSlain", { p1: m.title.replace("👑 ", "") }) : RT("m.monSlain", { p1: cfgM.killIcon, p2: cfgM.name, p3: m.tier + 1 }));
        dropLoot(m, p);
        gearDrop(m);
        dailyStep("hunt", m.kind); echoKill(m);
      } else if (!quiet) {
        sfx.hit();
        hitNote(label, dmg);
      }
    } else if (target.type === "boss") {
      dmg = Math.max(1, Math.round(dmg / (1 + 0.06 * Math.max(0, myChar.level - 10))));
      const newHp = Math.max(0, bossState.hp - dmg);
      const p = toIso(BOSS_POS.x, BOSS_POS.y);
      floatDamage(p.x, p.y - 14, `-${dmg}`, "#f87171");
      flashFlicker(scene.bossIcon);
      slashEffect(p.x, p.y - 10, 0xe9d5ff, dirIsLeft(myDir));
      shakeCam(110, 0.006);
      if (newHp <= 0) {
        saveBoss({ hp: 0, alive: false, respawnAt: Date.now() + 30000 });
        burst(p.x, p.y - 14, 0xa855f7);
        sfx.bossDown();
        saveChar({ questBossKills: (myChar.questBossKills || 0) + 1 });
        addMaterials({ core: 2, soul: 4 }); toast("👑 " + C.ui.bossWin.replace("{name}", C.boss.d3));
        gainReward(TYRANT.xp, TYRANT.gold, RT("m.bossAssist"));
        if (Math.random() < 0.25) addGround(BOSS_POS.x, BOSS_POS.y + 1, "d3", { item: P.makeNamed(Math.random() < 0.5 ? "legend_blade" : "plate", myChar.level) }, 0);
      } else {
        saveBoss({ hp: newHp });
        sfx.bossHit();
        hitNote(label, dmg);
      }
    }
  }

  // ================= เอฟเฟกต์อาวุธ / ลูกศร / เวทมนตร์ =================
  function chestPos() { const p = myIsoPos(); return { x: p.x, y: p.y - 26 }; }
  function targetIsoPos(t) { const gp = targetGridPos(t); const p = toIso(gp.x, gp.y); return { x: p.x, y: p.y - 18 }; }
  function faceTarget(t) { const gp = targetGridPos(t), sv = screenVecFromGrid(gp.x - myX, gp.y - myY); myDir = compassFromScreen(sv.x, sv.y); }
  function safeApply(target, dmg, label, quiet) {
    if (target.type === "monster" && !target.ref.alive) return;
    if (target.type === "boss" && !bossState.alive) return;
    applyDamage(target, dmg, label, quiet);
  }
  function trailDot(x, y, color, r) {
    const d = scene.add.circle(x, y, r, color, 0.85).setDepth(99997);
    scene.tweens.add({ targets: d, alpha: 0, scale: 0.2, duration: 240, onComplete: () => d.destroy() });
  }
  function sparkAt(x, y, color) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, d = scene.add.circle(x, y, 2.2, color).setDepth(99998);
      scene.tweens.add({ targets: d, x: x + Math.cos(a) * 18, y: y + Math.sin(a) * 18, alpha: 0, duration: 260, onComplete: () => d.destroy() });
    }
  }
  // ฟาดดาบ: เส้นโค้งกวาดตามมุมจริง มีหางจาง + ใบดาบสว่างปลายเส้น
  function swordSwing(cx, cy, o) {
    o = o || {};
    const radius = o.radius || 44, start = o.start == null ? -85 : o.start, sweep = o.sweep == null ? 170 : o.sweep;
    const color = o.color || 0xfff3b0, flip = !!o.flip, dur = o.dur || 240, width = o.width || 9;
    const g = scene.add.graphics().setDepth(99998).setPosition(cx, cy);
    const proxy = { a: 0 }, at = myIsoPos(), ox = cx - at.x, oy = cy - at.y; // เส้นฟันติดไปกับตัวตอนพุ่ง/เดิน
    const A = (d) => Phaser.Math.DegToRad(flip ? 180 - d : d);
    const draw = () => {
      const me = myIsoPos();
      g.clear(); g.setPosition(me.x + ox, me.y + oy);
      const tail = Math.max(0, proxy.a - 0.5);
      for (let i = 0; i < 3; i++) {
        const t0 = tail + (proxy.a - tail) * (i / 3);
        g.lineStyle(width * (0.45 + i * 0.35), i === 2 ? 0xffffff : color, 0.25 + i * 0.35);
        g.beginPath();
        g.arc(0, 0, radius, A(start + sweep * t0), A(start + sweep * proxy.a), flip !== sweep < 0);
        g.strokePath();
      }
      const tip = A(start + sweep * proxy.a);
      g.lineStyle(5, 0xe5e7eb, 1);
      g.lineBetween(Math.cos(tip) * radius * 0.3, Math.sin(tip) * radius * 0.3, Math.cos(tip) * radius * 1.05, Math.sin(tip) * radius * 1.05);
      g.fillStyle(0xffffff, 1); g.fillCircle(Math.cos(tip) * radius * 1.05, Math.sin(tip) * radius * 1.05, 3);
    };
    scene.tweens.add({ targets: proxy, a: 1, duration: dur, ease: "Cubic.easeOut", onUpdate: draw,
      onComplete: () => scene.tweens.add({ targets: g, alpha: 0, duration: 150, onComplete: () => g.destroy() }) });
  }
  // เส้นแสงตามทางที่ยิง (ลูกเร็วมากจนตามองตัวลูกไม่ทัน)
  function streak(from, to, color, w) {
    const g = scene.add.graphics().setDepth(99997);
    g.lineStyle(w, color, 0.55); g.lineBetween(from.x, from.y, to.x, to.y);
    g.lineStyle(w * 0.35, 0xffffff, 0.8); g.lineBetween(from.x, from.y, to.x, to.y);
    scene.tweens.add({ targets: g, alpha: 0, duration: 200, ease: "Quad.easeOut", onComplete: () => g.destroy() });
  }
  // opts.ms = เวลาบิน (ถึงเป้า = ดาเมจ)
  function fireArrow(from, to, onHit, opts) {
    const go = () => {
      streak(from, to, opts.color || 0xfef3c7, opts.big ? 7 : 3);
      const g = scene.add.graphics().setDepth(99999);
      g.lineStyle(3, 0x92613a, 1); g.lineBetween(-18, 0, 6, 0);
      g.fillStyle(0xe5e7eb, 1); g.fillTriangle(11, 0, 3, -4.5, 3, 4.5);
      g.lineStyle(2, 0xf8fafc, 1); g.lineBetween(-18, 0, -23, -4); g.lineBetween(-18, 0, -23, 4); g.lineBetween(-15, 0, -20, -4); g.lineBetween(-15, 0, -20, 4);
      g.setPosition(from.x, from.y).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
      if (opts.big) g.setScale(1.9);
      scene.tweens.add({ targets: g, x: to.x, y: to.y, duration: opts.ms, ease: "Linear" });
      scene.time.delayedCall(opts.ms, () => { g.destroy(); sparkAt(to.x, to.y, opts.color || 0xfef3c7); onHit(); });
    };
    if (opts.delay) scene.time.delayedCall(opts.delay, go); else go();
  }
  function magicCircle(x, y, color) {
    const g = scene.add.graphics().setDepth(isoDepth(myX, myY) - 1).setPosition(x, y + 4);
    g.lineStyle(3, color, 0.95); g.strokeEllipse(0, 0, 76, 30);
    g.lineStyle(2, 0xffffff, 0.8); g.strokeEllipse(0, 0, 50, 20);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.lineBetween(Math.cos(a) * 25, Math.sin(a) * 10, Math.cos(a) * 38, Math.sin(a) * 15); }
    g.setScale(0.4, 0.4).setAlpha(0.95);
    scene.tweens.add({ targets: g, scaleX: 1.15, scaleY: 1.15, alpha: 0, duration: 650, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * 30;
      const d = scene.add.circle(x + Math.cos(a) * rr, y + 4 + Math.sin(a) * rr * 0.4, 2.2, color, 0.95).setDepth(99996);
      scene.tweens.add({ targets: d, y: d.y - 34 - Math.random() * 18, alpha: 0, duration: 600 + Math.random() * 300, onComplete: () => d.destroy() });
    }
  }
  function fireMagic(from, to, o, onHit) {
    const color = o.color || 0xc4b5fd, size = o.size || 7;
    const glow = scene.add.circle(from.x, from.y, size * 2.2, color, 0.3).setDepth(99998);
    const core = scene.add.circle(from.x, from.y, size, 0xffffff, 1).setDepth(99999).setStrokeStyle(2, color);
    streak(from, to, color, size);
    scene.tweens.add({ targets: [glow, core], x: to.x, y: to.y, duration: o.ms, ease: "Sine.easeIn" });
    scene.time.delayedCall(o.ms, () => { glow.destroy(); core.destroy(); burst(to.x, to.y + 14, color); ringEffect(to.x, to.y + 14, color); if (o.shake) shakeCam(o.shake, 0.008); onHit(); });
  }
  // ขอบล่างของกรอบเลือดเป้า/บอสด้านบนจอ เป็นตำแหน่งในโลกเกม: เอฟเฟกต์ตัวสูงใช้หลบ
  function hudRoof() {
    const c = scene.cameras.main, g = hud.tgtGeom, b = uiBossBg && uiBossBg.visible && bossBarGeom ? bossBarGeom.y + (g ? g.fh * 0.36 : 0) : 0;
    return c.worldView.y + Math.max(g ? g.fy + g.fh : 0, b) * RES / c.zoom + 12;
  }
  // เงาตามตัวตอนพุ่ง: แดง = กลิ้งหลบ · ม่วงคราม = ท่าจารชน
  const shadeTrail = () => ghostTrail(0x5b45d6);
  function ghostTrail(tint) {
    const sp = myBody.spriteRef;
    const gh = scene.add.sprite(myBody.x, myBody.y, sp.texture.key, sp.frame.name).setOrigin(sp.originX, sp.originY).setScale(sp.scaleX, sp.scaleY).setFlipX(sp.flipX).setDepth(myBody.depth - 1).setTint(tint || 0x991b1b).setAlpha(0.55);
    scene.tweens.add({ targets: gh, alpha: 0, duration: 260, onComplete: () => gh.destroy() });
  }

  let attackReadyAt = 0;
  // quiet = ตีซ้ำจากการกดค้าง/ปุ่มที่จำไว้ (ไม่จำต่อ ไม่ลบปุ่มอื่นที่จำไว้)
  function doAttack(quiet) {
    if (uiLocked()) return;
    const now = Date.now(), wait = Math.max(attackReadyAt, actLockUntil()) - now;
    if (wait > 0) { if (!quiet) pressAhead(wait, () => doAttack(true)); return; }
    if (!quiet) queued = null;
    endRecovery();
    const cls = myChar.classId, melee = cls === "knight" || cls === "rogue", range = FEEL.ATK_RANGE[cls], ms = FEEL.ATK_HIT[cls];
    const target = acquire(range, melee);
    // คูลดาวน์โจมตีธรรมดา (กันกดค้าง/กดรัวจนดาเมจเกินจริง)
    attackReadyAt = now + FEEL.ATK_CD[cls] / (1 + gearStats.atkSpeed / 100) / pChillMul();
    if (target) { gainMp(2); lastCombatAt = now; } // ฟันลมไม่ได้มานา
    const dmg = playerPower(), from = chestPos(), flip = dirIsLeft(myDir);
    const cx = from.x + (flip ? -6 : 6), cy = from.y + 4;
    playAttackAnim(ms); sfx.swing(cls);
    if (melee) {
      if (cls === "rogue") {
        swordSwing(cx, cy, { radius: 34, start: -70, sweep: 140, flip, color: 0xfca5a5, dur: 110, width: 7 });
        scene.time.delayedCall(70, () => swordSwing(cx, cy, { radius: 34, start: 70, sweep: -140, flip, color: 0xfca5a5, dur: 110, width: 7 }));
      } else if (!fx.slash(myDir)) swordSwing(cx, cy, { radius: 48, start: -95, sweep: 190, flip, color: 0xfff3b0, dur: 140, width: 10 });
      scene.time.delayedCall(ms, () => { const t = target || nearestTargets(1, range)[0]; if (t) safeApply(t, dmg, RT("m.hit.slash")); });
      return;
    }
    const a = aim(target), land = (label) => () => { const t = a.hit(); if (t) safeApply(t, dmg, label); };
    if (cls === "archer") fireArrow(from, a.to, land(RT("m.hit.shoot")), { ms });
    else {
      const mp = myIsoPos();
      magicCircle(mp.x, mp.y, 0xa78bfa);
      fireMagic(from, a.to, { color: 0xc4b5fd, size: 7, ms }, land(RT("m.hit.spell")));
    }
  }
  // ---------- ตัวช่วยทักษะ ----------
  function targetsWithin(gx, gy, r) {
    const list = [];
    monsters.forEach((m) => { if (m.alive && Math.hypot(m.x - gx, m.y - gy) < r) list.push({ type: "monster", ref: m }); });
    nests.forEach((n) => { if (n.alive && Math.hypot(n.x - gx, n.y - gy) - NEST.reach < r) list.push({ type: "nest", ref: n }); });
    if (bossState.alive && Math.hypot(BOSS_POS.x - gx, BOSS_POS.y - gy) < r) list.push({ type: "boss" });
    return list;
  }
  function stunTarget(t, ms) {
    if (t.type !== "monster") return;
    const m = t.ref; if (!m.alive) return;
    m.stunUntil = Date.now() + ms * (m.boss ? 0.5 : 1);
    const p = toIso(m.x, m.y);
    floatDamage(p.x, p.y - 36, "💫", "#93c5fd");
  }
  // ซ่อนแถบเลือด/ป้ายชื่อของมอนสเตอร์ที่ถูกภูเขาบัง (ตัวมอนถูกภูเขาทับแต่แถบเลือดลอยอยู่)
  function occlusionStep(now) {
    if (now - lastOccT < 250) return; lastOccT = now;
    if (!mtnReg) { mtnReg = []; scene.children.list.concat(parked, still.o).forEach((o) => { const k = o.texture && o.texture.key; if (k && (o.isMtn || k.indexOf("mtn_") === 0) && o.displayWidth) mtnReg.push({ x0: o.x - o.displayWidth * 0.3, x1: o.x + o.displayWidth * 0.3, y0: o.y - o.displayHeight * 0.88 + o.displayHeight * 0.2, y1: o.y, d: o.depth }); }); }
    for (const m of monsters) {
      if (!m.alive || !m.gfx || !m.bar || (m.inWorld && Math.abs(m.x - myX) + Math.abs(m.y - myY) > 45)) continue; // ไกลเกินจอ (ครึ่งจอกว้างสุด ~28 ช่อง)
      let occ = false;
      if (m.inWorld && currentArea.id === "world") {
        const d = m.gfx.depth, px = m.gfx.x, py = m.gfx.y - 16;
        for (let i = 0; i < mtnReg.length; i++) { const r = mtnReg[i]; if (r.d > d && px > r.x0 && px < r.x1 && py > r.y0 && py < r.y1) { occ = true; break; } }
      }
      if (occ === !!m.occ) continue;
      m.occ = occ; const a = occ ? 0 : 1;
      [m.bar, m.sbar, m.nameTag, m.ring].forEach((o) => o && o.setAlpha && o.setAlpha(a));
    }
  }
  function healPlayer(amount) {
    const cap = effMaxHp();
    saveChar({ hp: Math.min(cap, myChar.hp + amount) });
    const mp = myIsoPos();
    floatDamage(mp.x, mp.y - 30, `+${amount}`, "#4ade80");
  }
  function giveAtkBuff(mulBonus, ms) {
    atkBuff = { mul: 1 + mulBonus, until: Date.now() + ms };
    if (buffRing) buffRing.destroy();
    buffRing = fx.yant() || scene.add.ellipse(0, 0, 54, 20, 0xfacc15, 0.35).setStrokeStyle(2, 0xfde047, 0.95);
    scene.time.delayedCall(Math.max(0, callUntil - Date.now()), () => toast(RT("m.warcry", { p1: Math.round(mulBonus * 100), p2: Math.round(ms / 1000) }))); // ต่อจากชื่อท่า ไม่ทับกัน
  }
  function smokePuff(x, y) {
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 40;
      const c = scene.add.circle(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.2, 8 + Math.random() * 8, 0xcbd5e1, 0.65).setDepth(99997);
      scene.tweens.add({ targets: c, x: x + Math.cos(a) * (r + 30), y: c.y - 14, scale: 2.2, alpha: 0, duration: 800 + Math.random() * 400, onComplete: () => c.destroy() });
    }
  }
  function fallingArrow(x, y, delay, ms) {
    scene.time.delayedCall(delay, () => {
      const g = scene.add.graphics().setDepth(99999);
      g.lineStyle(3, 0x92613a, 1); g.lineBetween(-16, 0, 4, 0); g.fillStyle(0xe5e7eb, 1); g.fillTriangle(9, 0, 3, -4, 3, 4);
      g.setPosition(x + 40, y - 230).setRotation(Math.atan2(230, -40));
      scene.tweens.add({ targets: g, x, y, duration: ms, ease: "Quad.easeIn", onComplete: () => { g.destroy(); sparkAt(x, y, 0xfef3c7); } });
    });
  }

  // quiet = คีย์บอร์ดส่งซ้ำตอนกดค้าง (ไม่จำ ไม่เตือน)
  const floor = (a) => { const p = toIso(a.gp.x, a.gp.y); return { x: p.x, y: p.y, d: isoDepth(a.gp.x, a.gp.y) }; }; // จุดบนพื้นใต้เป้า (ให้ fx)
  function castSkill(idx, echo, quiet) {
    if (!echo && uiLocked()) return;
    const def = skillList()[idx];
    if (!def) return;
    const lv = skillLevel(def);
    const deny = (msg) => { if (!quiet) { toast(msg, true); sfx.deny(); } };
    if (lv <= 0) { deny(RT("m.skillLocked", { p1: def.name })); return; }
    if (!echo) {
      const now = Date.now(), cdLeft = (skillCdMap[def.id] || 0) - now, wait = Math.max(cdLeft, actLockUntil() - now);
      if (wait > 0) { if (!quiet && !pressAhead(wait, () => castSkill(idx)) && cdLeft > 0) deny(RT("m.skillCooldown")); return; }
    }
    const yantSkill = P.yantSkillAggregate(wornYants, def.kind);
    const mpCost = Math.max(1, Math.round(skillMp(def, lv) * yantSkill.mp));
    if (!echo && myChar.mp < mpCost) { deny(RT("m.noMana", { p1: manaCfg().name, mpCost })); return; }
    if (!echo) { queued = null; endRecovery(); }
    const mult = skillMult(def, lv), baseDmg = playerPower(), wAff = P.weaponAffinity(myChar.gear && myChar.gear.eq && myChar.gear.eq.weapon && myChar.gear.eq.weapon.base, def.kind);
    const dmgOf = (k) => Math.round(baseDmg * mult * yantSkill.dmg * wAff * (echo ? yantSkill.echo : 1) * (k || 1));
    const label = `${def.icon} ${def.name}!`;
    const from = chestPos();
    const startCd = () => { if (echo) return; if (yantSkill.heal && !playerDead) healPlayer(Math.max(1, Math.round(effMaxHp() * yantSkill.heal))); if (yantSkill.echo) scene.time.delayedCall(450, () => { if (!playerDead) castSkill(idx, true); }); skillCdMap[def.id] = Date.now() + Math.round(skillCd(def, lv) * yantSkill.cd); saveChar({ mp: Math.max(0, myChar.mp - mpCost) }); lastCombatAt = Date.now(); sfx.skill(def.id); callMove(def.name); };
    const mp = myIsoPos(), ms = FEEL.SKILL_HIT[def.kind]; // กด → ดาเมจ · ไม่มีเป้า = ออกท่าไปข้างหน้า (ยกเว้น echo)
    // สกิลนี้มีธาตุ/โอกาสเลือดออก: ครอบ safeApply ให้ทุกฮิตของสกิลพกบริบทไปด้วย
    const sctx = SKILL_CTX[def.id] || {};
    let inChain = false;
    const safeApply = (t, d, l, q) => {
      const pe = curElem, pb = curBleed, pa = curAilBonus, pc = curCritBonus;
      curElem = yantSkill.elem || sctx.elem || null; curBleed = (sctx.bleed || 0) + yantSkill.bleed; curAilBonus = yantSkill.ail; curCritBonus = yantSkill.crit;
      try { safeApplyBase(t, d, l, q); } finally { curElem = pe; curBleed = pb; curAilBonus = pa; curCritBonus = pc; }
      if (yantSkill.leech && d > 1 && !playerDead) healPlayer(Math.min(Math.round(effMaxHp() * 0.08), Math.max(1, Math.round(d * yantSkill.leech))));
      if (yantSkill.stun && t.type === "monster" && t.ref.alive) stunTarget(t, yantSkill.stun);
      if (yantSkill.chain && !inChain && d > 1) {
        inChain = true;
        try {
          const gp = targetGridPos(t);
          const o = targetsWithin(gp.x, gp.y, 2.4).find((x) => !(x.type === t.type && x.ref === t.ref));
          if (o) { const a = toIso(gp.x, gp.y), b = targetIsoPos(o); trailDot(a.x, a.y, 0x93c5fd, 10); trailDot(b.x, b.y, 0x93c5fd, 10); safeApply(o, Math.max(1, Math.round(d * yantSkill.chain)), RT("m.chainEcho")); }
        } catch (e) { /* ข้าม */ } finally { inChain = false; }
      }
    };

    switch (def.kind) {
      case "cleave": {
        const R = (1.6 + 0.1 * (lv - 1)) * yantSkill.area, targets = nearestTargets(8, R);
        if (!targets.length) { if (echo) return; acquire(R, true); }
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.whirl(myDir, R / 1.6)) ringEffect(mp.x, mp.y, 0x93c5fd);
        shakeCam(160, 0.007);
        scene.time.delayedCall(ms, () => (targets.length ? targets : nearestTargets(8, R)).forEach((t) => safeApply(t, dmgOf(), label)));
        break;
      }
      case "bash": {
        const t = acquire(1.5, !echo);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.shield(myDir, ms)) ringEffect(mp.x, mp.y, 0xfde68a);
        scene.time.delayedCall(ms, () => {
          const h = t || nearestTargets(1, 1.5)[0]; if (!h) return;
          safeApply(h, dmgOf(), label); stunTarget(h, 1200 + 300 * lv);
          if (h.type === "monster" && h.ref.alive) knockbackMonster(h.ref, 0.6);
        });
        break;
      }
      case "warcry": {
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.roar(myDir)) ringEffect(mp.x, mp.y, 0xfacc15);
        shakeCam(160, 0.006);
        zoomPunch(0.045, 380);
        giveAtkBuff(mult, 8000 + 1000 * lv);
        healPlayer(Math.round(effMaxHp() * (0.06 + 0.02 * lv)));
        break;
      }
      case "slam": {
        const near = () => targetsWithin(myX, myY, 2.6 * yantSkill.area), targets = near();
        if (!targets.length && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        if (fx.quake(myDir, ms, yantSkill.area)) scene.time.delayedCall(ms, () => shakeCam(280, 0.012)); else { ringEffect(mp.x, mp.y + 8, 0xf97316); shakeCam(280, 0.012); }
        scene.time.delayedCall(ms, () => (targets.length ? targets : near()).forEach((t) => { safeApply(t, dmgOf(), label); stunTarget(t, 1000 + 250 * lv); }));
        break;
      }
      case "projectile": {
        const t = acquire(2.8), a = aim(t);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const land = () => { const h = a.hit(); if (h) safeApply(h, dmgOf(), label); };
        if (fx.blaze(myDir, floor(a), ms)) scene.time.delayedCall(ms, () => { shakeCam(200, 0.008); land(); });
        else { magicCircle(mp.x, mp.y, 0xfb923c); fireMagic(from, a.to, { color: 0xfb923c, size: 12, shake: 200, ms }, land); }
        break;
      }
      case "ice": {
        const t = acquire(3.0), a = aim(t);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const land = () => { const h = a.hit(); if (h) { safeApply(h, dmgOf(), label); stunTarget(h, 1500 + 300 * lv); } };
        if (fx.lance(myDir, floor(a), ms)) scene.time.delayedCall(ms, () => { shakeCam(120, 0.008); land(); });
        else { magicCircle(mp.x, mp.y, 0x7dd3fc); fireMagic(from, a.to, { color: 0x7dd3fc, size: 9, shake: 120, ms }, land); }
        break;
      }
      case "heal": {
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.grace(myDir)) { magicCircle(mp.x, mp.y, 0x4ade80); scene.time.delayedCall(200, () => magicCircle(mp.x, mp.y, 0xbbf7d0)); }
        sfx.potion();
        healPlayer(Math.round(effMaxHp() * mult));
        break;
      }
      case "meteor": {
        const t = acquire(3.2), gp = aim(t).gp, to = toIso(gp.x, gp.y);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const land = () => { shakeCam(320, 0.014); targetsWithin(gp.x, gp.y, 2.0 * yantSkill.area).forEach((tt) => safeApply(tt, dmgOf(), label)); };
        if (fx.star(myDir, floor({ gp }), ms, yantSkill.area)) { scene.time.delayedCall(ms, land); break; }
        magicCircle(mp.x, mp.y, 0xef4444);
        const warn = scene.add.ellipse(to.x, to.y + 12, 120, 46, 0xef4444, 0.25).setStrokeStyle(3, 0xef4444, 0.9).setDepth(99990);
        scene.tweens.add({ targets: warn, scaleX: 0.7, scaleY: 0.7, alpha: 0.5, duration: ms, ease: "Sine.easeIn" });
        const met = scene.add.circle(to.x + 90, to.y - 330, 16, 0xfb923c, 1).setStrokeStyle(4, 0xfde047).setDepth(99999);
        const glow = scene.add.circle(met.x, met.y, 30, 0xef4444, 0.35).setDepth(99998);
        let last = 0;
        scene.tweens.add({ targets: [met, glow], x: to.x, y: to.y + 10, duration: ms, ease: "Cubic.easeIn",
          onUpdate: () => { const n = performance.now(); if (n - last > 20) { last = n; trailDot(met.x, met.y, 0xfb923c, 9); } } });
        scene.time.delayedCall(ms, () => {
          met.destroy(); glow.destroy(); warn.destroy();
          burst(to.x, to.y + 10, 0xfb923c); burst(to.x, to.y, 0xfde047);
          ringEffect(to.x, to.y + 14, 0xef4444); ringEffect(to.x, to.y + 14, 0xfb923c);
          land();
        });
        break;
      }
      case "multishot": {
        const targets = nearestTargets(2 + Math.floor((lv - 1) / 2) + yantSkill.extra, 2.6);
        if (!targets.length && echo) return;
        if (targets.length) faceTarget(targets[0]);
        startCd(); playAttackAnim(ms, def.id);
        (targets.length ? targets : [null]).forEach((t, i) => {
          const a = aim(t), land = () => { const h = a.hit(); if (h) safeApply(h, dmgOf(), label); };
          if (fx.volley(myDir, floor(a), 30 + i * 50, ms + i * 50, i)) scene.time.delayedCall(ms + i * 50, land); else fireArrow(from, a.to, land, { ms, delay: i * 50 });
        });
        break;
      }
      case "power": {
        const t = acquire(3.2), a = aim(t);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const land = () => { const h = a.hit(); if (!h) return; shakeCam(120, 0.007); safeApply(h, dmgOf(), label); if (h.type === "monster" && h.ref.alive) knockbackMonster(h.ref, 0.7); };
        if (fx.pierce(myDir, floor(a), ms)) scene.time.delayedCall(ms, land); else fireArrow(from, a.to, land, { ms, big: true, color: 0xfde047 });
        break;
      }
      case "rain": {
        const t = acquire(3.4), gp = aim(t).gp, to = toIso(gp.x, gp.y);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const real = fx.rain(myDir, floor({ gp }), ms, yantSkill.area, 280);
        if (!real) {
          const ring = scene.add.ellipse(to.x, to.y + 12, 130, 50, 0x38bdf8, 0.18).setStrokeStyle(2, 0x38bdf8, 0.8).setDepth(99990);
          scene.tweens.add({ targets: ring, alpha: 0, duration: 1000, onComplete: () => ring.destroy() });
        }
        for (let v = 0; v < 3; v++) {
          const base = v * 280;
          if (!real) for (let i = 0; i < 7; i++) fallingArrow(to.x + (Math.random() - 0.5) * 100, to.y + 12 + (Math.random() - 0.5) * 36, base + i * 20, ms - 30);
          scene.time.delayedCall(base + ms, () => { shakeCam(70, 0.003); targetsWithin(gp.x, gp.y, 2.0 * yantSkill.area).forEach((tt) => safeApply(tt, dmgOf(1 / 2.2), label, v < 2)); });
        }
        break;
      }
      case "focus": {
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.garuda(myDir)) { magicCircle(mp.x, mp.y, 0xfde047); ringEffect(mp.x, mp.y, 0xfde047); }
        giveAtkBuff(mult, 6000 + 1000 * lv);
        break;
      }
      case "dash":
      case "execute": {
        const t = acquire(def.kind === "dash" ? 2.4 : 3.2), D = FEEL.DASH, gp = aim(t).gp;
        if (!t && echo) return;
        startCd();
        const origX = myX, origY = myY, area = currentArea, d = Math.hypot(gp.x - myX, gp.y - myY) || 1;
        const k = t ? (d - 0.7) / d : D.air / d, to = clearPath((gp.x - myX) * k, (gp.y - myY) * k);
        for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 26, shadeTrail);
        const spot = floor({ gp: t ? gp : to });
        dashTo(to.x, to.y, D.ms, D.ms); playAttackAnim(ms, def.id);
        const fl = dirIsLeft(myDir), slash = (start) => { const f = chestPos(); swordSwing(f.x, f.y + 4, { radius: 40, start, sweep: start < 0 ? 140 : -140, flip: fl, color: 0xfca5a5, dur: 120, width: 9 }); };
        if (!(def.kind === "execute" ? fx.verdict(myDir, spot, ms) : fx.shade(myDir, spot, ms))) { slash(-70); scene.time.delayedCall(70, () => slash(70)); }
        if (def.kind === "execute") shakeCam(240, 0.01);
        scene.time.delayedCall(ms, () => {
          const h = t || nearestTargets(1, 1.5)[0]; if (!h) return;
          const ratio = h.type === "monster" || h.type === "nest" ? h.ref.hp / h.ref.maxHp : h.type === "boss" ? bossState.hp / bossState.maxHp : 1;
          const kx = def.kind === "execute" && ratio < 0.35 ? 1.8 : 1;
          safeApply(h, dmgOf(kx), kx > 1 ? RT("m.execute") : label);
        });
        // แทงแล้วถอยกลับที่เดิม · เดิน/กลิ้ง/ออกท่าใหม่ก่อน = อยู่ตรงนั้นเลย
        if (t) backTimer = scene.time.delayedCall(D.back, () => { backTimer = null; if (uiLocked() || currentArea !== area) return; for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 45, shadeTrail); dashTo(origX, origY, D.backMs, 0); });
        break;
      }
      case "poison": {
        const t = acquire(1.5, !echo);
        if (!t && echo) return;
        startCd(); playAttackAnim(ms, def.id);
        const fl = dirIsLeft(myDir), real = fx.naga(myDir, floor(aim(t)), ms);
        if (!real) swordSwing(from.x + (fl ? -6 : 6), from.y + 4, { radius: 36, start: -70, sweep: 140, flip: fl, color: 0x86efac, dur: 120, width: 8 });
        const tick = Math.max(1, Math.round(baseDmg * (0.35 + 0.05 * lv) * yantSkill.dmg));
        scene.time.delayedCall(ms, () => {
          const h = t || nearestTargets(1, 1.5)[0]; if (!h) return;
          safeApply(h, dmgOf(), label);
          for (let i = 1; i <= 5; i++) scene.time.delayedCall(180 + i * 650, () => {
            if (h.type === "monster" && !h.ref.alive) return;
            const tp = targetIsoPos(h); if (!real || !fx.venom(tp.x, tp.y)) trailDot(tp.x, tp.y, 0x4ade80, 6);
            safeApply(h, tick, "☠️", true);
          });
        });
        break;
      }
      case "smoke": {
        startCd(); playAttackAnim(ms, def.id);
        if (!fx.mist(myDir)) { smokePuff(mp.x, mp.y - 8); scene.time.delayedCall(120, () => smokePuff(mp.x, mp.y - 8)); ringEffect(mp.x, mp.y, 0xcbd5e1); }
        targetsWithin(myX, myY, 2.2).forEach((tt) => { stunTarget(tt, 2500 + 400 * lv); safeApply(tt, dmgOf(), label, true); });
        break;
      }
    }
  }
  // คูลดาวน์ยา: ขวดกับยาเม็ดใช้ร่วมกัน เลือดกับมานาแยกกัน เริ่มนับเฉพาะตอนฟื้นได้จริง
  const potionReadyAt = { life: 0, mana: 0 };
  function potionLeft(nowMs) { return { life: Math.max(0, potionReadyAt.life - nowMs), mana: Math.max(0, potionReadyAt.mana - nowMs) }; }
  function potionWaiting(kind) {
    const left = potionLeft(Date.now())[kind]; if (!left) return false;
    toast(RT("m.potionWait", { s: Math.ceil(left / 1000) }), true); sfx.deny(); return true;
  }
  function potionStart(kind) { trialPotion(); potionReadyAt[kind] = Date.now() + P.BALANCE.potion.cd; }
  function usePotion() {
    if (controlsLocked() || potionWaiting("life")) return;
    const fq = myChar.gear.flasks;
    if (fq.life.ch >= P.FLASK_DEFS.life.cost) {
      const capF = effMaxHp();
      if (myChar.hp >= capF) { toast(RT("m.hpFull"), true); sfx.deny(); return; }
      potionStart("life"); P.flaskUse(fq, "life");
      const healF = Math.max(30, Math.round(capF * P.FLASK_DEFS.life.heal));
      saveChar({ hp: Math.min(capF, myChar.hp + healF), gear: myChar.gear }); sfx.potion(); toast(RT("m.flaskLife", { healF }));
      return;
    }
    if (myChar.potions <= 0) { toast(RT("m.noPotion"), true); sfx.deny(); return; }
    const cap = effMaxHp();
    if (myChar.hp >= cap) { toast(RT("m.hpFull"), true); sfx.deny(); return; }
    potionStart("life");
    const heal = Math.max(30, Math.round(cap * 0.35));
    saveChar({ hp: Math.min(cap, myChar.hp + heal), potions: myChar.potions - 1 });
    sfx.potion();
    toast(RT("m.potionUsed", { heal }));
  }

  function useManaPotion() {
    if (controlsLocked() || potionWaiting("mana")) return;
    const fqm = myChar.gear.flasks;
    if (fqm.mana.ch >= P.FLASK_DEFS.mana.cost) {
      const capM = effMaxMp();
      if (myChar.mp >= capM) { toast(RT("m.resFull", { p1: manaCfg().name }), true); sfx.deny(); return; }
      potionStart("mana"); P.flaskUse(fqm, "mana");
      const gainF = Math.max(25, Math.round(capM * P.FLASK_DEFS.mana.heal));
      saveChar({ mp: Math.min(capM, myChar.mp + gainF), gear: myChar.gear }); sfx.potion(); toast(RT("m.flaskMana", { gainF }));
      return;
    }
    if ((myChar.mpotions || 0) <= 0) { toast(RT("m.noManaPotion"), true); sfx.deny(); return; }
    const cap = effMaxMp();
    if (myChar.mp >= cap) { toast(RT("m.resFull", { p1: manaCfg().name }), true); sfx.deny(); return; }
    potionStart("mana");
    const gain = Math.max(25, Math.round(cap * 0.4));
    saveChar({ mp: Math.min(cap, myChar.mp + gain), mpotions: myChar.mpotions - 1 });
    sfx.potion();
    toast(RT("m.manaPotionUsed", { gain }));
  }
  let lastPromptZone = null;
  function checkNearbyPrompts() {
    const near = (p) => Phaser.Math.Distance.Between(myX, myY, p.x, p.y) < p.range;
    let zone = null;
    if (near(SHOP_POS)) zone = "shop";
    else if (near(QUEST_GIVER)) zone = "quest";
    lastPromptZone = zone;
  }

  // ================= Update loop =================
  // walkX/Y = ความเร็วที่ผู้เล่นสั่ง · velX/Y = แรงผลักจากภายนอก (โดนตี) — px บนจอ ต่อ 1/60 วิ
  let walkX = 0, walkY = 0;
  let lastPosSave = 0, velX = 0, velY = 0, lastDust = 0, lastStep = 0, camOffX = 0, camOffY = 0;
  // ชนิดพื้นที่ยืนอยู่ (ใช้กำหนดเสียงเท้าและฝุ่น)
  function terrainAt(gx, gy) {
    if (currentArea.interior) return "wood";
    if (currentArea.id !== "world") return "stone";
    if (gx >= POND.x0 && gx < POND.x0 + POND.w && gy >= POND.y0 && gy < POND.y0 + POND.h) return "water";
    const bioS = biomeAt(gx, gy);
    if (bioS === "desert" || bioS === "badlands") return "sand";
    if (bioS === "swamp") return "water";
    if (bioS === "volcano" || bioS === "wastes" || bioS === "abyss") return "stone";
    if (bioS === "frost") return "snow";
    if (isSnow(gx, gy)) return "snow";
    for (let i = 0; i < 6; i++) if (Math.hypot(gx - (SHOP_POS.x + 1 + i), gy - (SHOP_POS.y - 1 - i)) < 0.8) return "stone";
    return "grass";
  }
  function dustPuff(x, y, terrain) {
    if (terrain === "wood") return;
    const col = { sand: 0xd8c48c, snow: 0xf1f5f9, grass: 0x86a86a, stone: 0xb8b8b8, water: 0x93c5fd }[terrain] || 0xd6c9a0;
    if (terrain === "water") {
      const e = scene.add.ellipse(x, y + 2, 10, 4, col, 0).setStrokeStyle(2, col, 0.85).setDepth(isoDepth(myX, myY) - 1);
      scene.tweens.add({ targets: e, scaleX: 3.4, scaleY: 3.4, alpha: 0, duration: 560, onComplete: () => e.destroy() });
      return;
    }
    const r = terrain === "sand" ? 4.5 : terrain === "snow" ? 3.8 : 2.6;
    const c = scene.add.circle(x + (Math.random() - 0.5) * 6, y, r, col, terrain === "grass" ? 0.35 : 0.55).setDepth(isoDepth(myX, myY) - 1);
    scene.tweens.add({ targets: c, scale: 2.6, y: y - 7, alpha: 0, duration: 420, onComplete: () => c.destroy() });
  }
  function dustPuffOld(x, y) {
    const c = scene.add.circle(x + (Math.random() - 0.5) * 6, y, 3, 0xd6c9a0, 0.5).setDepth(isoDepth(myX, myY) - 1);
    scene.tweens.add({ targets: c, scale: 2.6, y: y - 7, alpha: 0, duration: 420, onComplete: () => c.destroy() });
  }
  // ---- ของนอกจอ: ถอดออกจาก display list ไว้ชั่วคราว + พักแอนิเมชันวน ----
  // โลกมีของหลายพันชิ้น ถ้าอยู่ใน list Phaser จะไล่และเรียงทั้งหมดทุกเฟรม · ไม่ destroy ไม่แตะ visible (เกมเปิด/ปิดเอง)
  // บิตของกล้องหลักใน cameraFilter = "อยู่นอกจอ" · โค้ดที่ต้องหาของทุกชิ้นในโลกต้องรวม parked ด้วย
  let cullTick = 0, cullX = 0, cullY = 0, cullSeq = 0;
  const parked = [];
  // ของที่ถอดแล้วไม่เคยขยับ (เกือบทั้งหมด): จำกรอบไว้ในตารางตัวเลข รอบถัดไปเทียบกับจอโดยไม่ต้องแตะวัตถุ
  // (ค่าอยู่นอกวัตถุเสมอ: เพิ่มฟิลด์บน Image ของ Phaser ทำให้ตัววาดช้าลงทั้งฉาก)
  const still = { o: [], box: new Float64Array(6 * 1024), turn: 0, roam: new WeakSet() };
  function park(o) {
    if (still.roam.has(o)) { parked.push(o); return; } // เคยขยับ: ตรวจตัวจริงทุกรอบ
    const i = still.o.push(o) - 1; if (i * 6 >= still.box.length) { const b = new Float64Array(still.box.length * 2); b.set(still.box); still.box = b; }
    still.box.set([o.x + o.__w * (1 - o.originX), o.x - o.__w * o.originX, o.y + o.__h * (1 - o.originY), o.y - o.__h * o.originY, o.x, o.y], i * 6);
  }
  // เครื่องช้า (เฉลี่ยต่ำกว่า ~45 FPS) → ตัด particle/เงา ค้างไว้จนออกจากเกม
  let lowFx = false, fxWarm = 0, slowSum = 0, slowN = 0;
  function fxBudget(delta) {
    if (lowFx || !(delta < 200) || ++fxWarm < 120) return;
    slowSum += delta;
    if (++slowN < 90) return;
    if (slowSum / slowN > 22) {
      if (RES > 1) { fitStage(1); slowSum = slowN = fxWarm = 0; return; } // ลดความคมก่อน ยังช้าอยู่ค่อยตัดเอฟเฟกต์
      lowFx = true;
      for (const o of [...fireflies.map((f) => f.dot), ...waterSparkles.map((w) => w.spark), ...dustMotes.map((d) => d.dot), ...fallingLeaves.map((l) => l.leaf), ...mistBlobs.map((m) => m.blob)]) o.__fx = true;
    }
    slowSum = slowN = 0;
  }
  // ชั้นของประดับบนพื้น: อบเฉพาะรอบกล้อง ไกลแล้วคืนหน่วยความจำ จึงไม่โตตามโลก · ชิ้น 500 px (ไม่ใช่เลขยกกำลังสอง) เล็กพอไม่ให้เฟรมสะดุดตอนอบ
  const decorTiles = [], DT = 500;
  for (let oy = 0; oy < TEX_H; oy += DT) for (let ox = 0; ox < TEX_W; ox += DT) decorTiles.push({ key: `groundTex_${ox}_${oy}`, ox, oy, tw: DT, th: DT, img: null, none: false });
  function stepDecor(v) {
    let spare = 1; // ชิ้นที่ยังไม่เห็นอบล่วงหน้ารอบละชิ้น
    for (const t of decorTiles) {
      const gap = Math.max(t.ox - v.right, v.x - t.ox - t.tw, t.oy - v.bottom, v.y - t.oy - t.th);
      if (t.img) { if (gap > 700) { t.img.destroy(); scene.textures.remove(t.key); t.img = null; } continue; }
      if (t.none || gap > 300 || (gap > 0 && spare-- <= 0)) continue;
      const g = scene.make.graphics({ add: false }); let any = false;
      const hx = TILE_W / 2, hy = TILE_H / 2, a0 = (t.ox - 40 - ISO_OX) / hx, a1 = (t.ox + t.tw + 40 - ISO_OX) / hx, b0 = (t.oy - 24 - ISO_OY) / hy, b1 = (t.oy + t.th + 24 - ISO_OY) / hy;
      for (let gy = 0; gy < GRID_H; gy++) for (let gx = Math.max(0, Math.ceil(Math.max(a0 + gy, b0 - gy))), x1 = Math.min(GRID_W - 1, a1 + gy, b1 - gy); gx <= x1; gx++) {
        const p = toIso(gx, gy); any = true; drawGroundTile(g, gx, gy, p.x - t.ox, p.y - t.oy);
      }
      if (any) { g.generateTexture(t.key, t.tw, t.th); t.img = scene.add.image(t.ox, t.oy, t.key).setOrigin(0, 0).setDepth(-20000); } else t.none = true;
      g.destroy();
    }
  }
  // มอนหลับไกลจอ: หยุดเดินภาพด้วย ไม่งั้นค่าใช้จ่ายต่อเฟรมโตตามจำนวนมอนทั้งโลก
  function napMon(m, on) { m.nap = on; if (on) m.gfx.removeFromUpdateList(); else m.gfx.addToUpdateList(); }
  function cullWorld() {
    const cam = scene.cameras.main, v = cam.worldView;
    if (!v.width) return;
    if (envGround) envGround.step(v);
    if (++cullTick % 8 && Math.abs(v.centerX - cullX) < 24 && Math.abs(v.centerY - cullY) < 24) return;
    cullX = v.centerX; cullY = v.centerY;
    stepDecor(v);
    const M = 40, x0 = v.x - M, x1 = v.right + M, y0 = v.y - M, y1 = v.bottom + M, bit = cam.id;
    // กรอบภาพจริงจากจุด origin (ของสูงยึดโคน จึงไม่ถูกนับว่าอยู่ในจอทั้งที่โคนพ้นขอบบนไปแล้ว)
    const off = (o, w, h) => o.scrollFactorX === 1 && w > 0 && !o.__keep // HUD และ Graphics/Container (ไม่รู้ขนาด) วาดตามเดิม
      && ((lowFx && (o.__fx || (o.type === "Ellipse" && o.fillColor === 0))) // particle + เงา
        || o.x + w * (1 - o.originX) < x0 || o.x - w * o.originX > x1 || o.y + h * (1 - o.originY) < y0 || o.y - h * o.originY > y1);
    const list = scene.children.list, back = [];
    let n = 0;
    for (const o of parked) { // ขนาดจำไว้ตอนถอด: ของที่ถอดมีหลายพันชิ้น อ่าน displayWidth ใหม่ทุกรอบแพง
      if (!o.scene) continue; // ถูก destroy ไปแล้ว
      if (off(o, o.__w, o.__h)) parked[n++] = o; else back.push(o);
    }
    parked.length = n;
    n = 0;
    { // เทียบกรอบที่จำไว้ทุกชิ้น · หนึ่งในสี่ต่อรอบตรวจว่าขยับหรือถูกลบไปหรือยัง
      const so = still.o, bx = still.box, turn = still.turn = (still.turn + 1) % 4;
      for (let i = 0; i < so.length; i++) {
        const k = i * 6, out = bx[k] < x0 || bx[k + 1] > x1 || bx[k + 2] < y0 || bx[k + 3] > y1;
        if (!out || i % 4 === turn) {
          const o = so[i];
          if (!o.scene) continue;
          if (o.x !== bx[k + 4] || o.y !== bx[k + 5]) { still.roam.add(o); if (off(o, o.__w, o.__h)) parked.push(o); else back.push(o); continue; }
          if (!out && !off(o, o.__w, o.__h)) { back.push(o); continue; }
        }
        if (n !== i) { so[n] = so[i]; bx.copyWithin(n * 6, k, k + 6); }
        n++;
      }
      so.length = n; n = 0;
    }
    for (const o of list) {
      if (o.__seq === undefined) o.__seq = ++cullSeq;
      const w = o.scrollFactorX === 1 ? Math.abs(o.displayWidth) || 0 : 0, h = w && (Math.abs(o.displayHeight) || 0);
      if (off(o, w, h)) { o.__w = w; o.__h = h; o.cameraFilter |= bit; park(o); } else list[n++] = o;
    }
    list.length = n;
    for (const o of back) { o.cameraFilter &= ~bit; list.push(o); }
    if (back.length) scene.children.queueDepthSort();
    for (const t of scene.tweens.getTweens()) {
      if (!t.isInfinite) continue;
      if (t.targets.every((o) => o.cameraFilter & bit)) { if (!t.paused) t.pause(); } else if (t.paused) t.resume();
    }
  }
  // เลื่อนตัวตามพิกเซลบนจอ แบ่งก้าวสั้นๆ (เฟรมยาวไม่ทะลุของ) และไถลไปตามแกนเมื่อชน
  function moveBy(px, py) {
    const dx = (px / (TILE_W / 2) + py / (TILE_H / 2)) / 2, dy = (py / (TILE_H / 2) - px / (TILE_W / 2)) / 2, n = Math.ceil(Math.hypot(dx, dy) / 0.12);
    for (let i = 0; i < n; i++) {
      const tryX = Phaser.Math.Clamp(myX + dx / n, currentArea.b.x0, currentArea.b.x1);
      const tryY = Phaser.Math.Clamp(myY + dy / n, currentArea.b.y0, currentArea.b.y1);
      if (collidesWithTree(myX, myY) || !collidesWithTree(tryX, tryY)) { myX = tryX; myY = tryY; }
      else if (!collidesWithTree(tryX, myY)) myX = tryX; // ไถลไปตามแกน X ข้างต้นไม้
      else if (!collidesWithTree(myX, tryY)) myY = tryY; // ไถลไปตามแกน Y ข้างต้นไม้
      else break;
    }
  }
  // ---- หยุดโลก: tween/ท่า/ตัวตั้งเวลาหยุดที่ Phaser ส่วนเวลาที่เทียบกับ Date.now() เลื่อนตามเวลาที่หยุดทุกเฟรม ----
  // เวลาใหม่ของการต่อสู้ที่เทียบกับ Date.now() ต้องเพิ่มในนี้ (อาหาร/หีบ/ใบล่าใช้เวลาจริง ไม่เลื่อน)
  const MON_CLOCKS = ["respawnAt", "nextAtk", "atkUntil", "strikeAt", "animLock", "stunUntil", "crushUntil", "alertUntil", "fleeUntil", "waitUntil", "nextLook", "lastRegen"];
  function shiftKeys(o, keys, d) { if (o) for (const k of keys) if (o[k] > 0) o[k] += d; }
  function shiftAil(a, d) { if (!a) return; for (const k of ["ignite", "bleed", "chill", "shock"]) shiftKeys(a[k], ["until", "next"], d); shiftKeys(a, ["frozenUntil"], d); shiftKeys(a.frz, ["at"], d); }
  function shiftClocks(d) {
    rollUntil += d; rollReadyAt += d; invulnUntil += d; attackReadyAt += d; callUntil += d; bossNextAtk += d; nextBurn += d;
    lastHurtAt += d; lastEsTick += d; lastRegen += d; lastCombatAt += d; atkBuff.until += d;
    shiftKeys(skillCdMap, Object.keys(skillCdMap), d); shiftKeys(myBody, ["hitAt", "attackUntil"], d); shiftKeys(bossState, ["respawnAt"], d); shiftKeys(potionReadyAt, ["life", "mana"], d); shiftAil(pAil, d);
    for (const g of groundLoot) shiftKeys(g, ["born", "nextTry"], d);
    for (const n of nests) shiftKeys(n, ["backAt", "nextBorn", "hitAt"], d);
    for (const m of monsters) { shiftKeys(m, MON_CLOCKS, d); shiftAil(m.ail, d); shiftKeys(m.frz, ["at"], d); }
  }
  let stoppedAt = 0, heldTweens = [];
  function stopWorld() {
    const now = Date.now();
    if (!worldStopped()) {
      if (!stoppedAt) return false;
      shiftClocks(now - stoppedAt); stoppedAt = 0;
      scene.time.paused = false; scene.anims.resumeAll();
      heldTweens.forEach((t) => { if (t.paused && !t.isDestroyed()) t.resume(); }); heldTweens = [];
      return false;
    }
    if (!stoppedAt) { queued = null; velX = velY = walkX = walkY = 0; scene.time.paused = true; scene.anims.pauseAll(); } else shiftClocks(now - stoppedAt);
    stoppedAt = now;
    for (const t of scene.tweens.getTweens()) { // tween ของ HUD เดินต่อ
      if (t.paused || t.isInfinite || t.targets.every((o) => o.scrollFactorX === 0)) continue;
      t.pause(); heldTweens.push(t);
    }
    return true;
  }
  function update(time, delta) {
    if (!window.__updStarted) { window.__updStarted = true; window.__dbg("update running"); }
    fxBudget(delta);
    cullWorld();
    touchStep(Date.now());
    if (stopWorld()) { if (uiPromptText) uiPromptText.setVisible(false); updateMusic(); updateHud(Date.now()); return; }
    const dt = Math.min(FEEL.WALK.dtMax, delta > 0 ? delta : 1000 / 60), nowAct = Date.now();
    frameK = (dt * 60) / 1000;
    if (queued && nowAct >= queued.at) { const q = queued; queued = null; if (nowAct - q.at <= FEEL.BUFFER_MS + (delta || 0)) q.run(); } // เก่ากว่าเฟรมที่เพิ่งผ่าน = เกมถูกหยุดคั่นไว้ ทิ้ง
    // ---- เดิน: ออกตัว/หยุดเกือบทันที เปลี่ยนทิศทันที ระยะไม่ขึ้นกับ FPS (ค่าอยู่ใน FEEL.WALK) ----
    const inp = controlsLocked() ? { on: false, x: 0, y: 0 } : moveInput(), ix = inp.x, iy = inp.y;
    const MAX_V = FEEL.WALK.speed * (1 + Math.max(-0.5, gearStats.moveSpeed / 100)) * pChillMul(); // ทุกทิศเร็วเท่ากัน รวมทั้งเดินเฉียง
    if (nowAct >= (myBody.hitAt || 0) && !playerDead) { // หลังดาเมจออก: เดินตัดท่าเก็บ/การถอยกลับได้
      if (inp.on) endRecovery();
      else if (nowAct < (myBody.attackUntil || 0)) myBody.spriteRef.anims.timeScale = myBody.tailScale;
    }
    if (currentArea.id === "world") { // ต้นไม้ที่บังตัวละคร: จางลงให้เห็นตัวเรา
      const hs = myX + myY, hd = myX - myY;
      for (const t of treeFade) { // hw/h = ครึ่งกว้าง (ช่อง) และความสูง (พิกเซล) ของอาคาร: หลังคาสอบขึ้น ยิ่งสูงยิ่งแคบ
        const ds = t.x + t.y - hs, want = ds > 0 && ds < 7.5 && Math.abs(t.x - t.y - hd) < (t.hw ? t.hw * Math.min(1, (t.h - ds * 16) / (t.h * 0.7)) : 2.2) ? (envOn ? 0.2 : 0.38) : 1; // พุ่มจริงใหญ่กว่าภาพชั่วคราว ซ้อนกันหลายต้นแล้วบังตัวมากกว่า
        if (Math.abs(t.a - want) > 0.01) { t.a += (want - t.a) * 0.2; t.img.setAlpha(t.a); }
      }
    }
    if (inp.on) { const v = Math.min(MAX_V, Math.hypot(walkX, walkY / 0.8)); walkX = ix * v; walkY = iy * 0.8 * v; myDir = compassFromScreen(ix, iy); }
    const tau = inp.on ? FEEL.WALK.up : FEEL.WALK.down;
    const sx = P.walkStep(walkX, ix * MAX_V, dt, tau), sy = P.walkStep(walkY, iy * MAX_V * 0.8, dt, tau), kx = P.walkStep(velX, 0, dt, FEEL.PUSH_MS), ky = P.walkStep(velY, 0, dt, FEEL.PUSH_MS);
    walkX = sx.v; walkY = sy.v; velX = kx.v; velY = ky.v;
    moveBy(sx.d + kx.d, sy.d + ky.d);
    const spdNow = Math.hypot(walkX, walkY / 0.8);
    const moved = spdNow > 0.3;
    if (!moved && !inp.on) { walkX = 0; walkY = 0; }
    if (Math.hypot(velX, velY) < 0.3) { velX = 0; velY = 0; }
    // กล้องมองนำไปทางที่เดินเล็กน้อย แล้วคืนตัวนุ่มๆ ตอนหยุด
    const camK = 1 - Math.exp(-dt / 270);
    camOffX += (-walkX * 16 - camOffX) * camK; camOffY += (-walkY * 16 - camOffY) * camK;
    scene.cameras.main.setFollowOffset(camOffX, camOffY);
    placeAt(myBody, myLabel, myX, myY); heroTint(); fx.step(delta); callStep();
    syncLabel();
    if (!controlsLocked()) updateCharAnim(myBody, moved, myDir, Phaser.Math.Clamp(spdNow / MAX_V, 0.55, 1.2));
    if (!myBody.isReal) myBody.spriteRef.y = -(moved ? Math.abs(Math.sin(performance.now() / 110)) * 3 : 0);
    // ผู้เล่นคนอื่น: อัปเดตท่ายืน/วิ่งทุกเฟรม (presence มาไม่ถี่พอให้พึ่งอย่างเดียว)
    // ฝุ่นฟุ้งใต้เท้าตอนวิ่ง
    const nowDust = Date.now();
    if (moved && spdNow > 1.5 && nowDust - lastStep > 280) { lastStep = nowDust; sfx.step(terrainAt(myX, myY)); }
    if (moved && spdNow > 1.5 && nowDust - lastDust > 150) { lastDust = nowDust; const ip = myIsoPos(); dustPuff(ip.x, ip.y + 3, terrainAt(myX, myY)); }

    const now = Date.now();
    { // : ES ฟื้นเอง, อัปเดต HUD แฟลสก์, เก็บของตกพื้น
      const dtEs = lastEsTick ? now - lastEsTick : 0; lastEsTick = now;
      if (gearStats.es > 0 && !playerDead && now - lastHurtAt > P.ES_DELAY_MS && esNow < gearStats.es) esNow = P.esRecharge(esNow, gearStats.es, dtEs);
      if (now - lastTitleCheck > 500) { const first = !lastTitleCheck; lastTitleCheck = now; checkTitles(first); }
      updateGroundLoot(now); playerAilmentStep(now); mapBurnStep(now); occlusionStep(now);
      if (gearUi && now - lastGearHud > 100) {
        lastGearHud = now; const fq = myChar.gear.flasks;
        if (mapsUi) mapsUi.setStatus(mapStatusText());
        gearUi.updateHud({ flaskLife: fq.life.ch, flaskMana: fq.mana.ch, es: esNow, esMax: gearStats.es, dodgeFrac: Math.max(0, Math.min(1, 1 - (rollReadyAt - now) / ROLL_CD)), status: playerStatusList(now), wait: potionLeft(now) });
      }
    }
    if (moved && now - lastPosSave > 4000 && currentArea.id === "world") { lastPosSave = now; saveChar({ x: myX, y: myY }); }
    riseStep();

    const nowMs = Date.now();
    syncBossArt(Date.now()); const safe = playerSafe(), camId = scene.cameras.main.id; nestStep(nowMs, safe);
    monsters.forEach((m) => {
      if (m.nap && m.alive && !m.engaged && !m.ail && m.hp >= m.maxHp && Math.abs(m.x - myX) + Math.abs(m.y - myY) > 20 && (m.gfx.cameraFilter & camId)) return; // หลับอยู่ไกล: ไม่ต้องคิดต่อ
      if (!m.alive) { if (m.nap) napMon(m, false); if (nowMs > m.respawnAt) respawnMonster(m); return; }
      const dP = Math.hypot(myX - m.x, myY - m.y);
      if (dP > 14 && m.engaged) m.engaged = false; // หนีพ้นแล้ว (ชนิดที่ไม่เดินเล่นไม่มีใครล้างค่านี้ให้ จะไม่ได้หลับอีกเลย)
      // มอนนอกจอที่ยังไม่เกี่ยวกับการต่อสู้ไม่ต้องคิดทุกเฟรม
      if (!m.engaged && dP > 14 && m.hp >= m.maxHp && !m.ail && (m.gfx.cameraFilter & scene.cameras.main.id)) { if (!m.nap) napMon(m, true); return; }
      if (m.nap) napMon(m, false);
      const cfg = MONSTER_TYPES[m.kind];
      const aggro = safe ? 0 : (cfg.aggro || 0) * (m.boss ? 1.3 : 1) * (!m.dungeon && !m.cave && !m.map && currentArea.id === "world" ? P.nightMods(gameHourNow).aggro * P.weatherMods(wxKind, wxI).aggro : 1);
      const leash = Math.hypot(m.x - m.homeX, m.y - m.homeY) < (m.boss ? 9 : 6.5);
      const stunned = nowMs < (m.stunUntil || 0);
      if (stunned) { m.gfx.setTint(0x93c5fd); if (m.gfx.anims && m.gfx.anims.isPlaying) m.gfx.anims.pause(); }
      else if (m.wasStunned) { monTint(m); if (m.gfx.anims) m.gfx.anims.resume(); }
      m.wasStunned = stunned;
      const held = nowMs < (m.holdUntil || 0); // hit-stop
      const busy = stunned || held || nowMs < (m.atkUntil || 0);
      const regen = safe && !m.dungeon ? 25 : m.area === "mp1" ? m.mapRegen : 0; // ผู้เล่นหลบเข้าหมู่บ้าน = มอนเลิกไล่และฟื้นเลือด (ยิงจากในรั้วไม่ได้เปรียบ)
      if (regen && m.hp < m.maxHp) { const dtR = m.lastRegen ? Math.min(500, nowMs - m.lastRegen) : 0; m.hp = Math.min(m.maxHp, m.hp + m.maxHp * (regen / 100) * (dtR / 1000)); }
      m.lastRegen = nowMs;
      let moving = false;
      const alerted = nowMs < (m.alertUntil || 0) && dP < (m.nest ? NEST.chase : aggro * 2); // เพื่อนในฝูงโดนกวน → ตามมาช่วยจากไกลขึ้น
      if (m.boss && !m.enraged && P.bossPhase(m.hp, m.maxHp) === 2) { // บอสครึ่งหลัง: โกรธเกรี้ยว เร็วขึ้น โจมตีถี่ขึ้น
        m.enraged = true; toast(RT("m.enraged", { p1: (m.title || RT("m.boss")).replace("👑 ", "") })); shakeCam(260, 0.012);
        if (m.ring) m.ring.setFillStyle(0xef4444, 0.3).setStrokeStyle(2, 0xef4444, 0.95);
      }
      if (!m.fleeUntil && P.shouldFlee(m.kind, m.hp, m.maxHp, !!m.boss, m.fled)) { m.fled = true; m.fleeUntil = nowMs + 2600; const pf = toIso(m.x, m.y); floatDamage(pf.x, pf.y - 30, "💨", "#e5e7eb", false); }
      if (nowMs < (m.fleeUntil || 0) && !playerDead) { // หนีผู้เล่นชั่วครู่ (ไม่โจมตี)
        if (!busy && dP > 0.01) { const sp = cfg.chaseSpeed * 1.3 * (m.mapSpd || 1) * chillMul(m, nowMs); monsterStep(m, ((m.x - myX) / dP) * sp, ((m.y - myY) / dP) * sp); moving = true; faceMonster(m, m.x - myX, m.y - myY); }
      } else if (aggro && (dP < aggro || alerted) && leash && !playerDead) {
        // ไล่ล่าผู้เล่น
        if (m.boss && !m.spoke) { m.spoke = true; bossSay(m, "start"); }
        if (!m.engaged) { m.engaged = true; if (!m.boss) monsters.forEach((o) => { if (o !== m && o.alive && !o.boss && o.area === m.area && Math.hypot(o.x - m.x, o.y - m.y) < 3.5) o.alertUntil = nowMs + 6000; }); }
        faceMonster(m, myX - m.x, myY - m.y);
        const rage = m.enraged ? P.ENRAGE : null;
        if (dP > 1.0) {
          if (!busy) {
            const sp = cfg.chaseSpeed * (m.rar ? m.rar.spd : 1) * (m.mapSpd || 1) * (rage ? rage.spd : 1) * chillMul(m, nowMs);
            let vx = ((myX - m.x) / dP) * sp, vy = ((myY - m.y) / dP) * sp;
            if (!m.boss) { // กระจายตัวล้อมผู้เล่น ไม่ซ้อนทับกัน
              const near = []; for (const o of monsters) if (o !== m && o.alive && o.area === m.area && Math.abs(o.x - m.x) < 0.9 && Math.abs(o.y - m.y) < 0.9) near.push(o);
              if (near.length) { const sep = P.separation(m.x, m.y, near, 0.9); vx += sep.x * sp * 1.1; vy += sep.y * sp * 1.1; }
            }
            monsterStep(m, vx, vy); moving = true;
          }
        } else if (nowMs > m.nextAtk && !busy) {
          m.nextAtk = nowMs + (m.boss ? 1500 : 2100) * (rage ? rage.atk : 1) / chillMul(m, nowMs);
          if (!m.telegraphing && (m.boss || (m.rar && m.rar.rarity === "rare")) && Math.random() < (m.boss ? (rage ? rage.tele : 0.45) : 0.3)) { monsterTelegraph(m); }
          else { m.atkUntil = nowMs + 550; monsterHitsPlayer(m); }
        }
      } else if (cfg.mobile && !stunned && !held) {
        m.engaged = false;
        const dtx = m.patrolTX - m.x, dty = m.patrolTY - m.y;
        const d = Math.hypot(dtx, dty);
        if (nowMs < (m.waitUntil || 0)) {
          // พักยืนนิ่ง หันมองซ้ายขวาไปมา
          if (nowMs > (m.nextLook || 0)) { m.nextLook = nowMs + 1100 + Math.random() * 2200; m.dir = ((m.dir == null ? 2 : m.dir) + (Math.random() < 0.5 ? 1 : 7)) % 8; }
        } else if (d < 0.08) {
          m.waitUntil = nowMs + 900 + Math.random() * 2600;
          const ang = Math.random() * Math.PI * 2, rad = Math.random() * cfg.radius;
          const pb = areaBounds(m.area || "world");
          m.patrolTX = Phaser.Math.Clamp(m.patrolOX + Math.cos(ang) * rad, pb.x0, pb.x1);
          m.patrolTY = Phaser.Math.Clamp(m.patrolOY + Math.sin(ang) * rad, pb.y0, pb.y1);
        } else {
          monsterStep(m, (dtx / d) * cfg.speed * chillMul(m, nowMs), (dty / d) * cfg.speed * chillMul(m, nowMs)); moving = true;
          faceMonster(m, dtx, dty);
        }
      }
      m.isMoving = moving; pushOut(m);
      const p = toIso(m.x, m.y);
      m.gfx.setPosition(p.x, p.y).setDepth(isoDepth(m.x, m.y));
      if (m.ail) { monsterAilmentStep(m, nowMs, p, stunned); if (!m.alive) return; }
      m.bar.setPosition(p.x, p.y - m.barY0).setDepth(isoDepth(m.x, m.y) + 1); if (m.shd) m.shd.setPosition(m.shdReal ? p.x : p.x + 4, m.shdReal ? p.y : p.y + 1);
      if (m.ring) m.ring.setPosition(p.x, p.y).setDepth(isoDepth(m.x, m.y) - 1);
      if (m.nameTag) m.nameTag.setPosition(p.x, p.y - m.barY0 - 12).setDepth(isoDepth(m.x, m.y) + 2);
      // มอนสเตอร์จากชีท: เลือกท่ายืน/เดินตามสถานะและทิศ (ไม่แทรกตอนกำลังโจมตี/ตาย/มึน)
      if (!stunned && !held && nowMs >= (m.animLock || 0)) setMonAnim(m, moving ? "walk" : "idle");
      m.bar.width = m.barW0 * (m.hp / m.maxHp);
      if (m.rar && m.rar.regen && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + ((m.maxHp * m.rar.regen) / 60) * frameK);
      if (m.sbar) { m.sbar.setPosition(p.x, p.y - m.barY0 + 6).setDepth(isoDepth(m.x, m.y) + 1); m.sbar.width = Math.max(0.01, m.barW0 * Math.min(1, (m.stunBar || 0) / 100)); m.sbar.setVisible(m.alive); }
    });

    const t = performance.now() / 1000;
    // เวลาในเกม: เริ่มต้นเช้า ~6 โมงเมื่อ DAY_MS เริ่มรอบ
    const gameHour = (((Date.now() % DAY_MS) / DAY_MS) * 24 + 6) % 24;
    const tint = currentArea.id === "world" ? dayTint(gameHour) : currentArea.tint;
    if (uiReady) {
      uiDark.setFillStyle(wxAdjustTint(tint), 1);
      const hh = Math.floor(gameHour), mm = Math.floor((gameHour - hh) * 60);
      const isDay = gameHour >= 6 && gameHour < 18.5;
      const clk = `${isDay ? "☀️" : "🌙"} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}${wxKind !== "none" && wxI > 0.3 ? " " + WX_EMOJI[wxKind] : ""}`;
      if (uiClockText.text !== clk) uiClockText.setText(clk);
    }
    const avg = (((tint >> 16) & 255) + ((tint >> 8) & 255) + (tint & 255)) / 765;
    const nightK = currentArea.id === "world" ? Phaser.Math.Clamp((0.92 - avg) / 0.4, 0, 1) : 0.9;
    // แสงรอบตัวผู้เล่นตอนกลางคืน ช่วยให้มองเห็นรอบตัวได้ชัดขึ้น
    gameHourNow = gameHour;
    if (uiReady && currentArea.id === "world") {
      const nf = P.isNightHour(gameHour);
      if (lastNightFlag === null) lastNightFlag = nf;
      else if (nf !== lastNightFlag) { lastNightFlag = nf; toast(nf ? RT("m.night") : RT("m.day")); }
    }
    updateWeather(nowMs);
    updateMusic();
    if (!playerLight) playerLight = scene.add.circle(0, 0, 120, 0xffe9b0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(99050);
    { const ip = myIsoPos(); playerLight.setPosition(ip.x, ip.y - 20).setAlpha(0.28 * nightK); }
    fireflies.forEach((f) => {
      f.dot.x = f.baseX + Math.sin(t * 0.5 + f.phase) * 14;
      f.dot.y = f.baseY + Math.cos(t * 0.7 + f.phase) * 10;
      f.dot.alpha = (0.25 + 0.75 * nightK) * (0.45 + 0.5 * Math.sin(t * 2 + f.phase));
    });
    waterSparkles.forEach((s) => { s.spark.alpha = Math.max(0, Math.sin(t * 3 + s.phase)) * 0.9; });
    if (town) town.step(dt, gameHour, scene.cameras.main.worldView, lowFx);
    mistBlobs.forEach((m) => { m.blob.x = m.baseX + Math.sin(t * 0.15 + m.phase) * 30; });
    dustMotes.forEach((d) => {
      d.dot.x = d.baseX + Math.sin(t * 0.2 + d.phase) * d.driftX;
      d.dot.y = d.baseY + Math.sin(t * 0.35 + d.phase) * 6;
      d.dot.alpha = 0.3 + 0.3 * Math.sin(t * 1.3 + d.phase);
    });
    fallingLeaves.forEach((lf) => {
      const cycle = ((t * lf.speed + lf.phase) % 1);
      lf.leaf.y = lf.topY + cycle * (lf.bottomY - lf.topY);
      lf.leaf.x = lf.baseX + Math.sin(cycle * Math.PI * 4) * 10;
      lf.leaf.rotation = cycle * Math.PI * 3;
      lf.leaf.alpha = 0.85 * (1 - cycle * 0.4);
    });

    // สีท้องฟ้าไล่ตามโซนที่ยืนอยู่ (Golden Sands อุ่น / ป่าเย็น) แบบค่อยๆ เปลี่ยน (lerp เอง ไม่พึ่ง API ที่ไม่ชัวร์)
    const desertHere = isDesert(myX, myY);
    const snowHere = !desertHere && isSnow(myX, myY);
    const targetSky = currentArea.id !== "world" ? { r: 0, g: 0, b: 0 } : desertHere ? { r: 0x3a, g: 0x2a, b: 0x12 } : snowHere ? { r: 0x1b, g: 0x28, b: 0x3a } : { r: 0x0b, g: 0x12, b: 0x20 };
    skyColor.r += (targetSky.r - skyColor.r) * 0.02;
    skyColor.g += (targetSky.g - skyColor.g) * 0.02;
    skyColor.b += (targetSky.b - skyColor.b) * 0.02;
    scene.cameras.main.setBackgroundColor(Phaser.Display.Color.GetColor(skyColor.r | 0, skyColor.g | 0, skyColor.b | 0));

    updateHud(nowMs);
    if (buffRing) {
      if (Date.now() >= atkBuff.until) { buffRing.destroy(); buffRing = null; }
      else { const bp = myIsoPos(); buffRing.setPosition(bp.x, bp.y + (buffRing.turn ? 1 : 4)).setDepth(buffRing.turn ? -18844 : isoDepth(myX, myY) - 1).setAlpha((buffRing.turn ? 0.7 : 0.3) + 0.2 * Math.sin(nowMs / (buffRing.turn ? 260 : 120))); if (buffRing.turn) buffRing.turn(nowMs / 1400); }
    }

    updateWallFade();
    updateNpcFacing(); updateNpcMarks(nowMs);
    updateBossAttack(nowMs);
    updateBuffs(nowMs);
    updateRange(nowMs);
    if (uiReady && uiPromptText) {
      const it = controlsLocked() || uiPanelDim.visible ? null : nearestInteractable();
      if (touchUi) nearLabel = it ? it.label : null;
      else if (it) { const tx = `[F] ${it.label}`; if (uiPromptText.text !== tx) uiPromptText.setText(tx); uiPromptText.setVisible(true); }
      else uiPromptText.setVisible(false);
    }
    checkNearbyPrompts();
  }

  // ================= UI ทั้งหมดอยู่ในแคนวาสเกม — จัดวางแบบ HUD ของเกม ARPG =================
  // มุมซ้ายบน: เฟรมผู้เล่น+บัฟ+เฟรมเป้าหมาย | มุมขวาบน: มินิแมป+เควส | กลางล่าง: แถบสกิล | ซ้ายล่าง: แชท/บันทึกระบบ
  // ขวาล่าง: เมนูย่อ+ทอง | ล่างสุด: แถบ XP | กลางบน: บอส | ข้อความสำคัญลอยกลางจอส่วนบน
  let uiBossBg, uiBossTitle, uiBossFillBg, uiBossFill, uiBossText, bossBarGeom;
  let uiToastText, uiCallText, uiDark, uiClockText, uiFade, uiPromptText, uiMusicBtn, uiSfxBtn;
  let hotbarSlots = {};
  let uiPanelDim, uiPanelBg, uiPanelTitle, uiPanelClose;
  let uiPanelContentObjs = [];
  const hud = { U: 1, w: 0, h: 0, pad: 10, mini: {}, big: false, lastMiniDraw: 0, lastQuestDraw: 0, lastBuffDraw: 0, miniArea: "", logDirty: true };
  const logLines = [];

  function drawBarBg(g, x, y, w, hgt) {
    g.clear(); g.fillStyle(0x150d05, 1); g.lineStyle(2, 0x8a6a2f, 1);
    g.fillRoundedRect(x, y, w, hgt, 7); g.strokeRoundedRect(x, y, w, hgt, 7);
  }
  function makeTextButton(sc, label, onTap, opts) {
    opts = opts || {};
    const bg = sc.add.graphics().setScrollFactor(0).setDepth(300000);
    const text = sc.add.text(0, 0, label, { fontSize: "12px", color: opts.primary ? "#251a05" : "#f1e2bd", fontStyle: opts.primary ? "bold" : "normal" }).setOrigin(0.5).setScrollFactor(0).setDepth(300001);
    const hit = sc.add.rectangle(0, 0, 10, 10, 0x000000, 0.001).setScrollFactor(0).setDepth(300002).setInteractive({ useHandCursor: true });
    hit.on("pointerdown", onTap);
    const btn = { bg, text, hit, primary: !!opts.primary, tap: () => onTap() };
    hit.__btn = btn; text.__inButton = true; // ใช้ตอนทำแผงเป็นแผ่นบนจอสัมผัส
    return btn;
  }
  function drawButton(btn, x, y, w, h) {
    btn.bg.clear();
    btn.bg.fillStyle(btn.primary ? 0xe8c874 : 0x2a1d10, 1);
    btn.bg.lineStyle(2, btn.primary ? 0xffe9a8 : 0x8a6a2f, 1);
    btn.bg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    btn.bg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    btn.text.setPosition(x, y);
    btn.hit.setPosition(x, y).setSize(w, h);
  }

  // ---------- บันทึกระบบ/แชทซ้ายล่าง ----------
  function logColor(m) {
    if (/💀|⚠️|ไม่พอ|ถูกโค่น|not enough|defeated|-\d+ HP/.test(m)) return "#fca5a5";
    if (/💰|✨|XP|🎁|🏆|📜|🎉|✦/.test(m)) return "#fde68a";
    if (/🧪|💚|ฟื้น|🍖|🍲|🥖|🍺|😴|restor|recover/.test(m)) return "#86efac";
    if (/🏰|🌳|🏠|💎|🕳️|🚪/.test(m)) return "#93c5fd";
    return "#e5e7eb";
  }
  function pushLog(msg) {
    logLines.push({ text: msg, color: logColor(msg), t: Date.now() });
    if (logLines.length > 80) logLines.shift();
    hud.logDirty = true;
  }
  function renderLog() {
    if (!uiReady || !hud.logTexts) return;
    const n = hud.logTexts.length, maxChars = Math.max(18, Math.floor((hud.chatW - 14) / (5.4 * hud.U)));
    for (let i = 0; i < n; i++) {
      const L = logLines[logLines.length - n + i], t = hud.logTexts[i];
      if (!L) { t.setText(""); continue; }
      const txt = L.text.length > maxChars ? L.text.slice(0, maxChars - 1) + "…" : L.text;
      t.setText(txt).setColor(L.color);
    }
    hud.logDirty = false;
  }
  // ชื่อท่าขึ้นแวบเดียวใต้หลอดเลือดเป้า (นอกตัวละครและวงเตือน) ทีละชื่อ · by = มอน/บอสที่ออกท่า: ได้ก่อนชื่อท่าผู้เล่น และหายเมื่อตัวนั้นตาย
  let callUntil = 0, callBy = null;
  function callMove(name, by) {
    const now = Date.now(), o = uiCallText;
    if (!uiReady || (!by && callBy && now < callUntil)) return;
    callBy = by || null; callUntil = now + 760;
    scene.tweens.killTweensOf(o); scene.tweens.killTweensOf(uiToastText); uiToastText.setAlpha(0);
    o.setText(name).setColor(by ? "#fecaca" : "#ffe9a8").setAlpha(1).setScale(0.8);
    scene.tweens.add({ targets: o, scale: 1, duration: 110, ease: "Back.easeOut" });
    scene.tweens.add({ targets: o, alpha: 0, delay: 560, duration: 200 });
  }
  // ท่าที่กำลังง้างจะไม่ออกแล้ว: ตาย หรือมึนยาวเลยจังหวะฟาด (มึนสั้นกว่านั้นท่ายังออกตามเดิม)
  const moveOff = (m) => !m.alive || !!m.strikeAt && (m.stunUntil || 0) > m.strikeAt;
  function callStep() {
    if (!callBy || !moveOff(callBy)) return;
    callBy = null; callUntil = 0; scene.tweens.killTweensOf(uiCallText); uiCallText.setAlpha(0);
  }
  // ดาเมจของท่าที่ชื่อกำลังขึ้นอยู่: ลงบันทึกอย่างเดียว ไม่เด้งซ้ำ
  function hitNote(label, dmg) { const msg = `${label} -${dmg} HP`; if (Date.now() < callUntil) pushLog(msg); else toast(msg); }
  // bad = ข้อผิดพลาด (สีแดง) · ข้อความที่ขึ้นต้นด้วย ⚠️ ถือว่าใช่ · ที่เหลือเด้งเฉพาะเรื่องสำคัญ (อีโมจิ) ส่วนจอสัมผัสเด้งทุกอัน
  function toast(msg, bad) {
    if (!uiReady) return;
    pushLog(msg);
    if (touchUi && uiPanelDim.visible) touchUi.note(msg); // แผ่นบังแคนวาสอยู่
    RpgWin.note(msg);
    const isErr = !!bad || msg.startsWith("⚠️");
    const important = !isErr && /🎉|🏆|💀|🏥|📜|🏰|🌳|🏠|💎|🎁|🌟|👑|✦|😴/.test(msg);
    if (!important && !isErr && !touchUi) return; // จอสัมผัสไม่มีกล่องบันทึก — ข้อความทุกอันต้องเด้ง
    uiToastText.setText(msg).setColor(isErr ? "#fecaca" : "#ffffff").setAlpha(1);
    scene.tweens.killTweensOf(uiToastText);
    scene.tweens.add({ targets: uiToastText, alpha: 0, delay: isErr ? 1100 : 1900, duration: 400 });
  }

  // ---------- มินิแมป ----------
  function bakeMini(sc, id, w, h, cell, drawFn, ox) {
    const g = sc.add.graphics();
    drawFn(g, cell);
    if (!sc.textures.exists("mini_" + id)) g.generateTexture("mini_" + id, w * cell, h * cell);
    g.destroy();
    hud.mini[id] = { key: "mini_" + id, w, h, cell, ox: ox || 0, oy: 0 };
  }
  function bakeCaveMini(sc, def) {
    bakeMini(sc, def.id, def.w, def.h, Math.floor(150 / def.w), (g, c) => {
      for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) { g.fillStyle(def.open[y][x] ? 0x34406a : 0x0b0f1f, 1); g.fillRect(x * c, y * c, c, c); }
    }, def.ox);
  }
  function bakeMinimaps(sc) {
    const bake = bakeMini.bind(null, sc);
    bake("world", GRID_W, GRID_H, 0.9, // 144×108 เท่าเดิม กรอบมินิแมปจึงไม่ขยับ
      (g, c) => {
      const colors = { start: 0x2f7a46, desert: 0xd8c48c, snow: 0xdfe9f3, badlands: 0xb8602f, swamp: 0x2c4a3a, volcano: 0x2a2a2f, frost: 0xb6c9dc, wastes: 0x4a4258, abyss: 0x2a1250 };
      for (let gx = 0; gx < GRID_W; gx++) for (let gy = 0; gy < GRID_H; gy++) {
        let col = colors[biomeAt(gx, gy)];
        const pl = poolAt(gx, gy);
        if (pl) col = pl === "lava" ? 0xea580c : 0x1d6f86;
        if (gx >= POND.x0 && gx < POND.x0 + POND.w && gy >= POND.y0 && gy < POND.y0 + POND.h) col = 0x3b82f6;
        if (gx === 0 || gy === 0 || gx === GRID_W - 1 || gy === GRID_H - 1) col = 0x4a3a2a;
        { const ev = elevAt(gx, gy); if (ev > 0.3) col = ev > 0.62 ? 0xe8eef4 : 0x6d665c; }
        g.fillStyle(col, 1); g.fillRect(gx * c, gy * c, c, c);
      }
      g.fillStyle(0x8a8a96, 1); g.fillRect(Math.round((CASTLE_ANCHOR.x - 1.5) * c), Math.round((CASTLE_ANCHOR.y - 2) * c), 3 * c + 1, 2 * c + 1);
      g.fillStyle(0x8b5a2b, 1);
      [[2, 14], [5, 13], [2, 18], [7, 15], [7, 19], [8, 22], [5, 21]].forEach(([bx, by]) => g.fillRect(bx * c - 1, by * c - 1, c + 2, c + 1));
    });
    DUNGEON_DEFS.forEach((def) => bake(def.id, def.w, def.h, Math.floor(150 / def.w), (g, c) => {
      g.fillStyle(0x3a3b4c, 1); g.fillRect(0, 0, def.w * c, def.h * c);
      g.fillStyle(0x15151f, 1);
      def.feats.forEach((f) => {
        if (f.t === "pillar") g.fillRect(f.x * c, f.y * c, c, c);
        else for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.h; y++) { const edge = x === f.x || x === f.x + f.w - 1 || y === f.y || y === f.y + f.h - 1; if (edge && !(f.open || []).some(([ox, oy]) => ox === x && oy === y)) g.fillRect(x * c, y * c, c, c); }
      });
    }, def.ox));
    CAVE_DEFS.forEach((def) => bakeCaveMini(sc, def));
    INTERIOR_DEFS.forEach((def) => bake(def.id, def.w, def.h, Math.floor(130 / def.w), (g, c) => {
      g.fillStyle(0x8a6234, 1); g.fillRect(0, 0, def.w * c, def.h * c);
      g.fillStyle(0x4a3318, 1); def.furn.forEach(([k, x, y]) => g.fillRect(x * c, y * c, c, c));
    }, def.ox));
  }
  function zoneLabel() {
    if (currentArea.id !== "world") return (currentArea.interior ? "🏠 " : currentArea.cave ? "💎 " : "🏰 ") + currentArea.name;
    const pk = pocketAt(myX, myY); if (pk) return POCKETS[pk].icon + " " + C.biome[pk];
    const bioZ = biomeAt(myX, myY);
    if (bioZ === "snow") return "❄️ " + C.biome.snow;
    if (bioZ === "desert") return "🏜️ " + C.biome.desert;
    if (bioZ === "badlands") return "🟥 " + C.biome.badlands;
    if (bioZ === "swamp") return "🐊 " + C.biome.swamp;
    if (bioZ === "volcano") return "🌋 " + C.biome.volcano;
    if (bioZ === "frost") return "🧊 " + C.biome.frost;
    if (bioZ === "wastes") return "🏚️ " + C.biome.wastes;
    if (bioZ === "abyss") return "🌑 " + C.biome.abyss;
    if (inVillage(myX, myY)) return "🏘️ " + C.place.village;
    if (Math.hypot(myX - (POND.x0 + 2), myY - (POND.y0 + 1.5)) < 5) return "💧 " + C.place.pond;
    if (Math.hypot(myX - CASTLE_ANCHOR.x, myY - CASTLE_ANCHOR.y) < 6) return RT("m.zone.ruinedKeep");
    return RT("m.zone.wilds");
  }
  // แปลงพิกัดกริดเป็นพิกเซลบนมินิแมป (รองรับโหมดแผนที่ใหญ่)
  function miniTransform() {
    const info = hud.mini[currentArea.id] || hud.mini.world;
    const U = hud.U;
    if (hud.big) {
      const s = Math.min((hud.w * 0.8) / (info.w * info.cell), (hud.h * 0.72) / (info.h * info.cell));
      const dw = info.w * info.cell * s, dh = info.h * info.cell * s;
      return { info, s, x: hud.w / 2 - dw / 2, y: hud.h / 2 - dh / 2, dw, dh };
    }
    return { info, s: U, x: hud.mapX, y: hud.mapY, dw: info.w * info.cell * U, dh: info.h * info.cell * U };
  }
  function applyMinimapArea() {
    const info = hud.mini[currentArea.id] || hud.mini.world;
    hud.miniArea = currentArea.id;
    hud.miniImg.setTexture(info.key);
    layoutUI(scene);
  }
  function updateMinimap(nowMs) {
    if (!uiReady || !hud.miniDots) return;
    if (hud.miniArea !== currentArea.id) applyMinimapArea();
    if (nowMs - hud.lastMiniDraw < 100) return;
    hud.lastMiniDraw = nowMs;
    const T = miniTransform(), c = T.info.cell * T.s, ox = currentArea.ox || 0;
    hud.miniImg.setPosition(T.x, T.y).setDisplaySize(T.dw, T.dh).setDepth(hud.big ? 260100 : 200001);
    const g = hud.miniDots; g.clear(); g.setDepth(hud.big ? 260102 : 200003);
    const px = (gx) => T.x + (gx - ox + 0.5) * c, py = (gy) => T.y + (gy - (currentArea.oy || 0) + 0.5) * c;
    const inside = (x, y) => x >= T.x - 2 && x <= T.x + T.dw + 2 && y >= T.y - 2 && y <= T.y + T.dh + 2;
    interactables.forEach((it) => {
      if (it.area !== currentArea.id || (it.disabled && it.disabled())) return;
      const x = px(it.x), y = py(it.y); if (!inside(x, y)) return;
      const isChest = it.k === "chest";
      g.fillStyle(isChest ? 0xb45309 : it.k === "talk" ? 0x34d399 : 0xfb923c, 1);
      g.fillRect(x - 2.5 * T.s, y - 2.5 * T.s, 5 * T.s, 5 * T.s);
    });
    if (currentArea.id === "world") {
      g.fillStyle(0x22c55e, 1); g.fillCircle(px(SHOP_POS.x), py(SHOP_POS.y), 3 * T.s);
      g.fillStyle(0xfacc15, 1); g.fillCircle(px(QUEST_GIVER.x), py(QUEST_GIVER.y), 3 * T.s);
    }
    const reach = hud.big ? 999 : 15;
    monsters.forEach((m) => {
      if (!m.alive || (m.area || "world") !== currentArea.id || Math.hypot(m.x - myX, m.y - myY) > reach) return;
      const x = px(m.x), y = py(m.y); if (!inside(x, y)) return;
      // มอนธรรมดาเป็นสี่เหลี่ยมจุดเล็ก: แคนวาส Graphics คำนวณรูปใหม่ทุกเฟรม วงกลมหลายร้อยจุดกินเฟรม
      if (!m.boss) { g.fillStyle(0xef4444, 1); g.fillRect(x - 1.8 * T.s, y - 1.8 * T.s, 3.6 * T.s, 3.6 * T.s); }
      else { g.fillStyle(0xfacc15, 1); g.fillCircle(x, y, 3.6 * T.s); g.lineStyle(1, 0x000000, 1); g.strokeCircle(x, y, 3.6 * T.s); }
    });
    if (currentArea.id === "d3" && bossState.alive) { g.fillStyle(0xa855f7, 1); g.fillCircle(px(BOSS_POS.x), py(BOSS_POS.y), 4.2 * T.s); g.lineStyle(1, 0xffffff, 1); g.strokeCircle(px(BOSS_POS.x), py(BOSS_POS.y), 4.2 * T.s); }
    const goal = currentArea.id === "world" && RpgQuests.mainState(myChar).target; // จุดหมายของเควสต์หลัก
    if (goal) {
      const gx = px(goal.x), gy = py(goal.y), r = 4.4 * T.s;
      g.lineStyle(2, 0xffd23f, 0.9); g.strokeCircle(gx, gy, r + (2.5 + 1.5 * Math.sin(nowMs / 260)) * T.s);
      g.fillStyle(0x000000, 1); g.fillCircle(gx, gy, r); g.fillStyle(0xffd23f, 1); g.fillCircle(gx, gy, r * 0.76);
    }
    const mx = px(myX), my = py(myY), v = DIR_VEC[myDir];
    g.fillStyle(0xffffff, 1); g.fillCircle(mx, my, 3.8 * T.s);
    g.fillStyle(0xfbbf24, 1); g.fillCircle(mx, my, 2.6 * T.s);
    g.fillStyle(0xffffff, 1); g.fillTriangle(mx + v[0] * 7 * T.s, my + v[1] * 7 * T.s, mx + v[1] * 2.6 * T.s + v[0] * 3 * T.s, my - v[0] * 2.6 * T.s + v[1] * 3 * T.s, mx - v[1] * 2.6 * T.s + v[0] * 3 * T.s, my + v[0] * 2.6 * T.s + v[1] * 3 * T.s);
    hud.zoneText.setText(zoneLabel());
  }
  function toggleBigMap(force) {
    hud.big = force == null ? !hud.big : force;
    hud.bigDim.setVisible(hud.big);
    hud.miniFrame.setVisible(!hud.big);
    hud.lastMiniDraw = 0;
    sfx.open();
  }

  // ---------- เป้าหมาย (เฟรมเป้าหมายข้างเฟรมผู้เล่น) ----------
  let lastHitTarget = null, lastHitAt = 0;
  function nowStunned(m) { return Date.now() < (m.stunUntil || 0); }
  function currentTargetInfo() {
    const now = Date.now();
    let t = null;
    if (lastHitTarget && now - lastHitAt < 6000) {
      const x = lastHitTarget;
      if (x.type === "monster" && x.ref.alive && (x.ref.area || "world") === currentArea.id && Math.hypot(x.ref.x - myX, x.ref.y - myY) < 12) t = x;
      else if (x.type === "boss" && bossState.alive && currentArea.id === "d3") t = x;
      else if (x.type === "dummy" && x.ref.area === currentArea.id) t = x;
      else if (x.type === "nest" && x.ref.alive && Math.hypot(x.ref.x - myX, x.ref.y - myY) < 12) t = x;
    }
    if (!t) t = nearestTargets(1, 4.5)[0] || null;
    if (!t) return null;
    if (t.type === "monster") {
      const m = t.ref, cfg = MONSTER_TYPES[m.kind];
      return { name: m.boss ? m.title : cfg.name, sub: RT("m.monSub", { p1: cfg.killIcon, p2: m.tier + 1, p3: m.dungeon ? RT("m.dungeonTag") : "", p4: nowStunned(m) ? RT("m.stunTag") : "" }), hp: m.hp, max: m.maxHp, color: m.boss ? 0xfacc15 : TIER_COLORS[m.tier], boss: !!m.boss };
    }
    if (t.type === "nest") return { name: nestName(t.ref), sub: RT("m.monSub", { p1: "🪺", p2: t.ref.tier + 1, p3: "", p4: "" }), hp: t.ref.hp, max: t.ref.maxHp, color: TIER_COLORS[t.ref.tier], boss: false };
    if (t.type === "boss") return { name: "👑 " + C.boss.d3, sub: C.ui.bossSub, hp: bossState.hp, max: bossState.maxHp, color: 0xa855f7, boss: true };
    return { name: RT("m.dummy.name"), sub: RT("m.dummy.sub", { p1: t.ref.total }), hp: 1, max: 1, color: 0x9ca3af, boss: false };
  }
  function updateTargetFrame() {
    const info = currentTargetInfo();
    const show = !!info;
    hud.tgtObjs.forEach((o) => o.setVisible(show));
    if (!info) return;
    hud.tgtName.setText(info.name).setColor(info.boss ? "#fde68a" : "#ffffff");
    hud.tgtSub.setText(info.sub);
    const frac = Math.max(0, Math.min(1, info.hp / info.max));
    hud.tgtFill.setFillStyle(info.color).setSize(Math.max(0, hud.tgtGeom.w * frac), hud.tgtGeom.h);
    hud.tgtHp.setText(info.max > 1 ? `${Math.max(0, Math.round(info.hp))}/${info.max}` : "");
    hud.tgtBg.clear(); hud.tgtBg.fillStyle(0x150d05, 0.92); hud.tgtBg.lineStyle(2, info.boss ? 0xfacc15 : 0x8a6a2f, 1);
    hud.tgtBg.fillRoundedRect(hud.tgtGeom.fx, hud.tgtGeom.fy, hud.tgtGeom.fw, hud.tgtGeom.fh, 8); hud.tgtBg.strokeRoundedRect(hud.tgtGeom.fx, hud.tgtGeom.fy, hud.tgtGeom.fw, hud.tgtGeom.fh, 8);
  }

  // ---------- ตัวช่วยสร้าง/จัดวาง ----------
  function hudText(sc, size, color, opts) {
    return sc.add.text(0, 0, "", Object.assign({ fontSize: size + "px", color }, opts || {})).setScrollFactor(0).setDepth(200002);
  }
  function makeSlot(sc, key, icon, keyLabel, onTap) {
    const D = 200000;
    const bg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    const iconT = sc.add.text(0, 0, icon, { fontSize: "22px" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    const cd = sc.add.graphics().setScrollFactor(0).setDepth(D + 2);
    const cdText = sc.add.text(0, 0, "", { fontSize: "14px", color: "#ffffff", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 3);
    const keyT = sc.add.text(0, 0, keyLabel, { fontSize: "9px", color: "#e8c874", fontStyle: "bold", stroke: "#000000", strokeThickness: 2 }).setOrigin(0, 0).setScrollFactor(0).setDepth(D + 3);
    const numT = sc.add.text(0, 0, "", { fontSize: "10px", color: "#ffffff", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(1, 1).setScrollFactor(0).setDepth(D + 3);
    const costT = sc.add.text(0, 0, "", { fontSize: "9px", color: "#7dd3fc", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(0, 1).setScrollFactor(0).setDepth(D + 3);
    const hit = sc.add.rectangle(0, 0, 50, 50, 0x000000, 0.001).setScrollFactor(0).setDepth(D + 4).setInteractive({ useHandCursor: true });
    hit.on("pointerdown", () => onTap());
    return { bg, icon: iconT, cd, cdText, keyT, numT, costT, hit, key };
  }
  function drawSlot(slot, cx, cy, S, accent) {
    slot.cx = cx; slot.cy = cy; slot.S = S;
    slot.bg.clear();
    slot.bg.fillStyle(0x1c1206, 0.95); slot.bg.lineStyle(2, accent ? 0xff8a5b : 0x8a6a2f, 1);
    slot.bg.fillRoundedRect(cx - S / 2, cy - S / 2, S, S, 9); slot.bg.strokeRoundedRect(cx - S / 2, cy - S / 2, S, S, 9);
    slot.icon.setPosition(cx, cy + 1).setFontSize(Math.round(S * 0.46));
    slot.keyT.setPosition(cx - S / 2 + 4, cy - S / 2 + 2);
    slot.numT.setPosition(cx + S / 2 - 3, cy + S / 2 - 2);
    slot.costT.setPosition(cx - S / 2 + 3, cy + S / 2 - 2).setFontSize(Math.max(7, Math.round(S * 0.18)));
    slot.cdText.setPosition(cx, cy);
    slot.hit.setPosition(cx, cy).setSize(S, S);
  }
  function drawSlotCooldown(slot, remain, total) {
    slot.cd.clear();
    if (remain > 0 && total > 0) {
      const f = Math.min(1, remain / total), S = slot.S;
      slot.cd.fillStyle(0x000000, 0.62); slot.cd.fillRoundedRect(slot.cx - S / 2 + 2, slot.cy - S / 2 + 2, S - 4, (S - 4) * f, 6);
      slot.cdText.setText(remain >= 1000 ? Math.ceil(remain / 1000) + "" : (remain / 1000).toFixed(1));
    } else slot.cdText.setText("");
  }

  function buildUI(sc) {
    const D = 200000;
    hud.portrait = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.emoji = sc.add.text(0, 0, "🛡️", { fontSize: "26px" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    hud.lvBg = sc.add.graphics().setScrollFactor(0).setDepth(D + 1);
    hud.lvText = sc.add.text(0, 0, "1", { fontSize: "11px", color: "#1c1206", fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.nameText = hudText(sc, 12, "#ffe9a8", { fontStyle: "bold", stroke: "#000000", strokeThickness: 3 });
    hud.hpBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.hpFill = sc.add.rectangle(0, 0, 10, 10, 0xe05252).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    hud.hpText = sc.add.text(0, 0, "", { fontSize: "10px", color: "#ffffff", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.mpBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.mpFill = sc.add.rectangle(0, 0, 10, 8, 0x3b82f6).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    hud.mpText = sc.add.text(0, 0, "", { fontSize: "9px", color: "#ffffff", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.xpBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.xpMini = sc.add.rectangle(0, 0, 10, 4, 0x7dd3fc).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    hud.gaugeG = sc.add.graphics().setScrollFactor(0).setDepth(D);
    const gaugeTxt = () => sc.add.text(0, 0, "", { fontSize: "13px", color: "#ffffff", fontStyle: "bold", stroke: "#000000", strokeThickness: 3, align: "center" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.lifeGaugeT = gaugeTxt(); hud.manaGaugeT = gaugeTxt();
    const potTxt = () => sc.add.text(0, 0, "", { fontSize: "10px", color: "#fde68a", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 2);
    hud.potL = potTxt(); hud.potR = potTxt();
    hud.questBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.buffIcons = Array.from({ length: 8 }, (_, i) => {
      const bg = sc.add.graphics().setScrollFactor(0).setDepth(D);
      const ic = sc.add.text(0, 0, "", { fontSize: "16px" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
      const tm = sc.add.text(0, 0, "", { fontSize: "8px", color: "#fde68a", stroke: "#000000", strokeThickness: 2 }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 2);
      const hit = sc.add.rectangle(0, 0, 24, 24, 0x000000, 0.001).setScrollFactor(0).setDepth(D + 3).setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => { if (hud.buffInfo && hud.buffInfo[i]) toast(hud.buffInfo[i]); });
      return { bg, ic, tm, hit };
    });
    hud.tgtBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.tgtName = hudText(sc, 12, "#ffffff", { fontStyle: "bold", stroke: "#000000", strokeThickness: 3 });
    hud.tgtSub = hudText(sc, 9, "#b79a68");
    hud.tgtFill = sc.add.rectangle(0, 0, 10, 8, 0xef4444).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    hud.tgtHp = sc.add.text(0, 0, "", { fontSize: "9px", color: "#ffffff", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.tgtObjs = [hud.tgtBg, hud.tgtName, hud.tgtSub, hud.tgtFill, hud.tgtHp];
    hud.tgtObjs.forEach((o) => o.setVisible(false));
    bakeMinimaps(sc);
    hud.miniFrame = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.miniImg = sc.add.image(0, 0, "mini_world").setOrigin(0, 0).setScrollFactor(0).setDepth(D + 1).setInteractive({ useHandCursor: true });
    hud.miniImg.on("pointerdown", () => toggleBigMap());
    hud.miniDots = sc.add.graphics().setScrollFactor(0).setDepth(D + 3);
    hud.zoneText = sc.add.text(0, 0, "", { fontSize: "12px", color: "#ffe9a8", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(1, 0).setScrollFactor(0).setDepth(D + 2);
    hud.bigDim = sc.add.rectangle(0, 0, 10, 10, 0x000000, 0.7).setScrollFactor(0).setDepth(260090).setVisible(false).setInteractive();
    hud.bigDim.on("pointerdown", () => toggleBigMap(false));
    uiClockText = sc.add.text(0, 0, "", { fontSize: "11px", color: "#f1e2bd", stroke: "#000000", strokeThickness: 3 }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D + 1);
    uiMusicBtn = sc.add.text(0, 0, "🎵", { fontSize: "15px" }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(D + 1).setInteractive({ useHandCursor: true }).setAlpha(musicOn ? 1 : 0.35);
    uiMusicBtn.on("pointerdown", () => { ensureAudio(); setMusicOn(!musicOn); toast(musicOn ? RT("m.musicOn") : RT("m.musicOff")); });
    uiSfxBtn = sc.add.text(0, 0, "🔊", { fontSize: "15px" }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(D + 1).setInteractive({ useHandCursor: true }).setAlpha(sfxOn ? 1 : 0.35);
    uiSfxBtn.on("pointerdown", () => { ensureAudio(); setSfxOn(!sfxOn); toast(sfxOn ? RT("m.sfxOn") : RT("m.sfxOff")); });
    uiBuffText = { setText() {} };
    hud.questHead = sc.add.text(0, 0, RT("m.hud.quests"), { fontSize: "12px", color: "#ffe9a8", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(1, 0).setScrollFactor(0).setDepth(D + 1).setInteractive({ useHandCursor: true });
    hud.questHead.on("pointerdown", () => { sfx.open(); openQuestUI(); });
    hud.questLines = Array.from({ length: 4 }, () => sc.add.text(0, 0, "", { fontSize: "10px", color: "#e5e7eb", stroke: "#000000", strokeThickness: 3, align: "right" }).setOrigin(1, 0).setScrollFactor(0).setDepth(D + 1));
    hotbarSlots = {};
    [["attack", "⚔️", "SPC", () => doAttack()], ["skill0", "💥", "1", () => castSkill(0)], ["skill1", "🔒", "2", () => castSkill(1)],
      ["skill2", "🔒", "3", () => castSkill(2)], ["skill3", "🔒", "4", () => castSkill(3)], ["potion", "🧪", "Q", () => usePotion()], ["mpotion", "💙", "R", () => useManaPotion()]]
      .forEach(([k, ic, kl, fn]) => { hotbarSlots[k] = makeSlot(sc, k, ic, kl, fn); });
    hud.goldText = sc.add.text(0, 0, "", { fontSize: "12px", color: "#fde68a", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(1, 1).setScrollFactor(0).setDepth(D + 1);
    hud.tip = sc.add.text(0, 0, "", { fontSize: "11px", color: "#ffffff", backgroundColor: "#000000dd", padding: { x: 6, y: 3 } }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 40).setVisible(false);
    hud.micro = [["🎒", "B", RT("m.hud.bag"), () => openInventoryUI()], ["🌟", "K", RT("m.hud.skills"), () => openSkillsUI()], ["📜", "L", RT("m.questLabel"), () => openQuestUI()],
      ["🎭", "C", RT("m.hud.char"), () => openAppearanceUI()], ["🛒", "P", RT("m.shopLabel"), () => openShopUI()], ["☰", "Esc", RT("m.hud.menu"), () => openMenuUI()]].map(([ic, kl, tip, fn]) => {
      const bg = sc.add.graphics().setScrollFactor(0).setDepth(D);
      const it = sc.add.text(0, 0, ic, { fontSize: "16px" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
      const kt = sc.add.text(0, 0, kl, { fontSize: "8px", color: "#e8c874", stroke: "#000000", strokeThickness: 2 }).setOrigin(1, 1).setScrollFactor(0).setDepth(D + 2);
      const badge = sc.add.text(0, 0, "", { fontSize: "9px", color: "#ffffff", backgroundColor: "#dc2626", padding: { x: 3, y: 1 }, fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 3).setVisible(false);
      const hit = sc.add.rectangle(0, 0, 30, 30, 0x000000, 0.001).setScrollFactor(0).setDepth(D + 4).setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => { sfx.open(); fn(); });
      hit.on("pointerover", () => { hud.tip.setText(tip).setPosition(hit.x, hit.y - 22 * hud.U).setVisible(true); });
      hit.on("pointerout", () => hud.tip.setVisible(false));
      return { bg, it, kt, badge, hit };
    });
    hud.xpBarBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.xpBarFill = sc.add.rectangle(0, 0, 10, 6, 0x38bdf8).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    hud.xpBarText = sc.add.text(0, 0, "", { fontSize: "8px", color: "#ffffff", stroke: "#000000", strokeThickness: 2 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    hud.chatBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    hud.logTexts = Array.from({ length: 5 }, () => sc.add.text(0, 0, "", { fontSize: "10px", color: "#e5e7eb", stroke: "#000000", strokeThickness: 3 }).setOrigin(0, 0).setScrollFactor(0).setDepth(D + 1));
    uiBossBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    uiBossTitle = sc.add.text(0, 0, "👹 " + C.ui.bossBar, { fontSize: "12px", color: "#ffe9a8", fontStyle: "bold", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    uiBossFillBg = sc.add.graphics().setScrollFactor(0).setDepth(D);
    uiBossFill = sc.add.rectangle(0, 0, 10, 8, 0xa855f7).setScrollFactor(0).setDepth(D + 1).setOrigin(0, 0.5);
    uiBossText = sc.add.text(0, 0, "-/-", { fontSize: "10px", color: "#fff", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    uiToastText = sc.add.text(0, 0, "", { fontSize: "15px", color: "#fff", backgroundColor: "#000000bb", padding: { x: 14, y: 6 }, fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 50).setAlpha(0);
    uiCallText = sc.add.text(0, 0, "", { fontFamily: getComputedStyle(document.body).fontFamily, fontSize: "24px", color: "#ffe9a8", fontStyle: "bold", stroke: "#3b1206", strokeThickness: 6, padding: { x: 8, y: 8 } }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 49).setAlpha(0);
    uiDark = sc.add.rectangle(0, 0, 10, 10, 0xffffff, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(99000).setBlendMode(Phaser.BlendModes.MULTIPLY);
    uiFade = sc.add.rectangle(0, 0, 10, 10, 0x000000, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(250000).setAlpha(0);
    uiPromptText = sc.add.text(0, 0, "", { fontSize: "14px", color: "#fde68a", backgroundColor: "#000000cc", padding: { x: 12, y: 6 }, fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 60).setVisible(false).setInteractive({ useHandCursor: true });
    uiPromptText.on("pointerdown", () => interact());

    uiPanelDim = sc.add.rectangle(0, 0, 10, 10, 0x000000, 0.6).setScrollFactor(0).setDepth(D + 10).setInteractive();
    uiPanelDim.on("pointerdown", () => closePanelUI());
    uiPanelBg = sc.add.graphics().setScrollFactor(0).setDepth(D + 11);
    uiPanelTitle = sc.add.text(0, 0, "", { fontSize: "15px", color: "#ffe9a8", fontStyle: "bold" }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(D + 12);
    uiPanelClose = makeTextButton(sc, RT("m.close"), () => closePanelUI());
    [uiPanelDim, uiPanelBg, uiPanelTitle, uiPanelClose.bg, uiPanelClose.text, uiPanelClose.hit].forEach((o) => o.setVisible(false));

    hud.miniArea = "world";
    layoutUI(sc);
    sc.scale.on("resize", () => layoutUI(sc));
    uiReady = true;
    renderHud(); renderBossBar(); renderLog();
  }

  function layoutUI(sc) {
    const w = screenW(), h = screenH();
    const U = Math.max(0.72, Math.min(1, Math.min(w / 960, h / 640))), pad = Math.round(10 * U);
    hud.U = U; hud.w = w; hud.h = h; hud.pad = pad;
    const touch = !!touchUi, F = touch ? 1 : U; // จอสัมผัส: กรอบเลือด/มานามุมซ้ายบนขนาดเต็ม (ไม่มีลูกแก้วด้านล่าง)
    const pr = 27 * F, pcx = pad + pr, pcy = pad + pr;
    hud.portrait.clear(); hud.portrait.fillStyle(0x1c1206, 1); hud.portrait.lineStyle(3, 0xe8c874, 1);
    hud.portrait.fillCircle(pcx, pcy, pr); hud.portrait.strokeCircle(pcx, pcy, pr);
    hud.emoji.setPosition(pcx, pcy).setFontSize(Math.round(26 * F));
    hud.lvBg.clear(); hud.lvBg.fillStyle(0x1c1206, 1); hud.lvBg.lineStyle(2, 0xe8c874, 1);
    hud.lvBg.fillCircle(pcx + pr * 0.72, pcy + pr * 0.72, 10 * F); hud.lvBg.strokeCircle(pcx + pr * 0.72, pcy + pr * 0.72, 10 * F);
    hud.lvText.setPosition(pcx + pr * 0.72, pcy + pr * 0.72).setFontSize(Math.round(11 * F)).setColor("#ffe9a8");
    const bx = pcx + pr + 8 * F, bw = 180 * F;
    hud.nameText.setPosition(bx, pad).setFontSize(Math.round(12 * F));
    const hy = pad + 19 * F, hh = 16 * F;
    drawBarBg(hud.hpBg, bx, hy, bw, hh);
    hud.hpGeom = { x: bx + 2, y: hy + hh / 2, w: bw - 4, h: hh - 6 };
    hud.hpFill.setPosition(hud.hpGeom.x, hud.hpGeom.y).setSize(hud.hpGeom.w, hud.hpGeom.h);
    hud.hpText.setPosition(bx + bw / 2, hy + hh / 2).setFontSize(Math.round(10 * F));
    const mpY = hy + hh + 2 * F, mph = 11 * F;
    drawBarBg(hud.mpBg, bx, mpY, bw, mph);
    hud.mpGeom = { x: bx + 2, y: mpY + mph / 2, w: bw - 4, h: mph - 5 };
    hud.mpFill.setPosition(hud.mpGeom.x, hud.mpGeom.y).setSize(hud.mpGeom.w, hud.mpGeom.h);
    hud.mpText.setPosition(bx + bw / 2, mpY + mph / 2).setFontSize(Math.max(7, Math.round(8 * F)));
    const xy = mpY + mph + 3 * F;
    hud.xpBg.clear(); hud.xpBg.fillStyle(0x150d05, 1); hud.xpBg.fillRoundedRect(bx, xy, bw, 6 * F, 3);
    hud.xpGeom = { x: bx + 1, y: xy + 3 * F, w: bw - 2 };
    hud.xpMini.setPosition(hud.xpGeom.x, hud.xpGeom.y).setSize(hud.xpGeom.w, 4 * F);
    [hud.portrait, hud.emoji, hud.lvBg, hud.lvText, hud.nameText, hud.hpBg, hud.hpFill, hud.hpText, hud.mpBg, hud.mpFill, hud.mpText, hud.xpBg, hud.xpMini].forEach((o) => o.setVisible(touch));
    hud.frameRight = pad;
    hud.buffY = touch ? pad + 84 : pad + 4 * U; hud.buffSize = 26 * U;

    const info = hud.mini[currentArea.id] || hud.mini.world;
    const dw = info.w * info.cell * U, dh = info.h * info.cell * U;
    hud.mapX = w - pad - dw - 6 - (touch ? 52 : 0); hud.mapY = pad + 20 * U; hud.mapW = dw; hud.mapH = dh;
    hud.miniFrame.clear(); hud.miniFrame.fillStyle(0x150d05, 0.9); hud.miniFrame.lineStyle(2, 0xe8c874, 1);
    hud.miniFrame.fillRoundedRect(hud.mapX - 6, hud.mapY - 6, dw + 12, dh + 12, 8); hud.miniFrame.strokeRoundedRect(hud.mapX - 6, hud.mapY - 6, dw + 12, dh + 12, 8);
    hud.miniImg.setTexture(info.key).setPosition(hud.mapX, hud.mapY).setDisplaySize(dw, dh);
    hud.zoneText.setPosition(hud.mapX + dw + 6, pad).setFontSize(Math.round(12 * U));
    hud.bigDim.setPosition(w / 2, h / 2).setSize(w, h);
    const cy2 = hud.mapY + dh + 16 * U;
    uiClockText.setPosition(hud.mapX - 6, cy2).setFontSize(Math.round(11 * U));
    uiSfxBtn.setPosition(w - pad, cy2).setFontSize(Math.round(15 * U));
    uiMusicBtn.setPosition(w - pad - 24 * U, cy2).setFontSize(Math.round(15 * U));
    hud.questY = cy2 + 16 * U;
    const qw = 200 * U; hud.questW = qw - 16 * U; const qh = (24 + 3 * 13) * U;
    hud.questBg.clear(); hud.questBg.fillStyle(0x0b0703, 0.5); hud.questBg.lineStyle(1, 0x8a6a2f, 0.7);
    hud.questBg.fillRoundedRect(w - pad - qw, hud.questY - 5 * U, qw, qh, 7); hud.questBg.strokeRoundedRect(w - pad - qw, hud.questY - 5 * U, qw, qh, 7);
    hud.questHead.setPosition(w - pad - 8 * U, hud.questY).setFontSize(Math.round(12 * U));
    hud.questLines.forEach((t, i) => t.setPosition(w - pad - 8 * U, hud.questY + (18 + i * 13) * U).setFontSize(Math.round(10 * U)));

    const tw = 190 * U, th = 46 * U;
    const tx = Math.round(w / 2 - tw / 2), ty = pad;
    hud.tgtGeom = { fx: tx, fy: ty, fw: tw, fh: th, x: tx + 8 * U, y: ty + 33 * U, w: tw - 16 * U, h: 9 * U };
    hud.tgtName.setPosition(tx + 8 * U, ty + 4 * U).setFontSize(Math.round(12 * U));
    hud.tgtSub.setPosition(tx + 8 * U, ty + 19 * U).setFontSize(Math.round(9 * U));
    hud.tgtFill.setPosition(hud.tgtGeom.x, hud.tgtGeom.y);
    hud.tgtHp.setPosition(tx + tw / 2, hud.tgtGeom.y).setFontSize(Math.round(9 * U));

    const xh = 9 * U;
    hud.xpBarBg.clear(); hud.xpBarBg.fillStyle(0x0b0703, 0.95); hud.xpBarBg.fillRect(0, h - xh, w, xh); hud.xpBarBg.lineStyle(1, 0x8a6a2f, 1); hud.xpBarBg.strokeRect(0, h - xh, w, xh);
    hud.xpBarGeom = { x: 1, y: h - xh / 2, w: w - 2, h: xh - 3 };
    hud.xpBarFill.setPosition(1, h - xh / 2).setSize(w - 2, xh - 3);
    hud.xpBarText.setPosition(w / 2, h - xh / 2).setFontSize(Math.max(7, Math.round(8 * U)));

    const order = ["attack", "skill0", "skill1", "skill2", "skill3"];
    ["potion", "mpotion"].forEach((k) => Object.values(hotbarSlots[k]).forEach((o) => { if (o && o.setVisible) { o.setVisible(false); if (o.input) o.disableInteractive(); } }));
    const gap = 6 * U, R0 = 38 * U, FWMAX = 44 * U;
    const S = Math.max(34, Math.min(54 * U, (w - 2 * (pad + 2 * R0 + 10 * U + FWMAX + 8 * U) - gap * 4) / 5));
    const totalW = order.length * S + (order.length - 1) * gap;
    const sy = h - xh - 8 * U - S / 2;
    let sx = w / 2 - totalW / 2 + S / 2;
    order.forEach((k) => { drawSlot(hotbarSlots[k], sx, sy, S, k === "attack"); sx += S + gap; });
    hud.barLeft = w / 2 - totalW / 2; hud.barRight = w / 2 + totalW / 2; hud.barTop = sy - S / 2;
    {
      const fw = Math.round(Math.min(S * 0.9, FWMAX)), fh = Math.round(fw * 1.36), fBottom = Math.max(xh + 2 * U, xh + 8 * U + (S - fh) / 2);
      const fLx = hud.barLeft - 8 * U - fw, fRx = hud.barRight + 8 * U, oy = h - xh - 4 * U - R0;
      hud.gauge = { lx: fLx - 10 * U - R0, rx: fRx + fw + 10 * U + R0, y: oy, R: R0, fw, fh, fLx, fRx, fBottom, sideW: Math.round(150 * U), sideBottom: Math.round(h - hud.barTop + 6 * U) };
      hud.leftEdge = hud.gauge.lx - R0; hud.rightEdge = hud.gauge.rx + R0; hud.gaugeTop = oy - R0;
      const ptY = h - fBottom - fh - 2 * U;
      hud.potL.setPosition(fLx + fw / 2, ptY).setFontSize(Math.round(10 * U)); hud.potR.setPosition(fRx + fw / 2, ptY).setFontSize(Math.round(10 * U));
    }

    const ms = 30 * U, mg = 4 * U, mcount = hud.micro.length;
    const microW = mcount * ms + (mcount - 1) * mg;
    const mx0 = w - pad - microW;
    // จอแคบ: เมนูย่อชนกับแถบสกิล → ยกเมนูย่อขึ้นไปอยู่แถวเหนือแถบสกิลด้านขวา
    hud.microStacked = hud.rightEdge + 10 * U > mx0 - 144 * U;
    const my = hud.microStacked ? Math.min(hud.barTop, hud.gaugeTop) - 6 * U - ms / 2 : h - xh - 8 * U - ms / 2;
    hud.micro.forEach((b, i) => {
      const cx = mx0 + ms / 2 + i * (ms + mg);
      b.bg.clear(); b.bg.fillStyle(0x1c1206, 0.95); b.bg.lineStyle(2, 0x8a6a2f, 1);
      b.bg.fillRoundedRect(cx - ms / 2, my - ms / 2, ms, ms, 7); b.bg.strokeRoundedRect(cx - ms / 2, my - ms / 2, ms, ms, 7);
      b.it.setPosition(cx, my).setFontSize(Math.round(16 * U));
      b.kt.setPosition(cx + ms / 2 - 2, my + ms / 2 - 1).setFontSize(Math.max(6, Math.round(8 * U)));
      b.badge.setPosition(cx + ms / 2 - 3, my - ms / 2 + 3);
      b.hit.setPosition(cx, my).setSize(ms, ms);
    });
    hud.goldText.setPosition(w - pad, my - ms / 2 - 6 * U).setFontSize(Math.round(12 * U));
    hud.microLeft = mx0; hud.moreBtn = { right: w - mx0 + 6 * U, bottom: h - (my + ms / 2), size: ms, viewRight: w - mx0 + 6 * U + 36 * U };

    const lineH = 13 * U, rows = hud.logTexts.length;
    let cw = Math.min(300 * U, hud.leftEdge - pad * 2 - 10 * U), cx0 = pad, cbottom = h - xh - 6 * U;
    if (cw < 190) { cw = Math.min(280 * U, hud.microStacked ? Math.max(120, mx0 - pad * 2) : w - pad * 2); cbottom = Math.min(hud.barTop, hud.gaugeTop) - 8 * U; }
    const ch = rows * lineH + 10 * U;
    hud.chatW = cw; hud.chatX = cx0; hud.chatY = cbottom - ch;
    hud.chatBg.clear(); hud.chatBg.fillStyle(0x000000, 0.22); hud.chatBg.lineStyle(1, 0x8a6a2f, 0.45);
    hud.chatBg.fillRoundedRect(cx0, hud.chatY, cw, ch, 6); hud.chatBg.strokeRoundedRect(cx0, hud.chatY, cw, ch, 6);
    hud.logTexts.forEach((t, i) => t.setPosition(cx0 + 7 * U, hud.chatY + 5 * U + i * lineH).setFontSize(Math.round(10 * U)));
    hud.logDirty = true;

    const bossW = Math.max(180, Math.min(300 * U, w - 40)), bossX = w / 2 - bossW / 2;
    const bossY = pad + th + 6 * U;
    uiBossBg.clear(); uiBossBg.fillStyle(0x2a1d10, 0.93); uiBossBg.lineStyle(2, 0xfacc15, 1);
    uiBossBg.fillRoundedRect(bossX, bossY, bossW, 42 * U, 10); uiBossBg.strokeRoundedRect(bossX, bossY, bossW, 42 * U, 10);
    uiBossTitle.setPosition(w / 2, bossY + 11 * U).setFontSize(Math.round(12 * U));
    bossBarGeom = { x: bossX + 12, y: bossY + 29 * U, w: bossW - 24 };
    drawBarBg(uiBossFillBg, bossX + 10, bossY + 22 * U, bossW - 20, 13 * U);
    uiBossFill.setPosition(bossBarGeom.x, bossBarGeom.y).setSize(bossBarGeom.w, 8 * U);
    uiBossText.setPosition(w / 2, bossY + 29 * U);
    hud.bossObjs = [uiBossBg, uiBossTitle, uiBossFillBg, uiBossFill, uiBossText];
    uiToastText.setPosition(w / 2, Math.max(bossY + 62 * U, h * 0.2)).setWordWrapWidth(Math.max(200, 2 * (hud.mapX - 14 - w / 2) - 28));
    uiCallText.setPosition(w / 2, hud.tgtGeom.fy + hud.tgtGeom.fh + 15 * U).setFontSize(Math.round(24 * U));
    uiPromptText.setPosition(w / 2, hud.barTop - 6 * U - 76);
    uiFade.setSize(w, h); uiDark.setSize(w, h);

    if (touch) {
      // ปุ่มบนแคนวาสถูกแทนด้วยปุ่ม DOM (rpg-touch.js) — ซ่อนไว้ ไม่โชว์ป้ายคีย์บอร์ด
      [...Object.values(hotbarSlots).flatMap((sl) => Object.values(sl)), ...hud.micro.flatMap((m) => Object.values(m)),
        hud.gaugeG, hud.lifeGaugeT, hud.manaGaugeT, hud.potL, hud.potR, hud.questBg, hud.questHead, ...hud.questLines,
        hud.chatBg, ...hud.logTexts, uiSfxBtn, uiMusicBtn, hud.xpBarBg, hud.xpBarFill, hud.xpBarText]
        .forEach((o) => { if (o && o.setVisible) o.setVisible(false); });
      hud.goldText.setPosition(hud.mapX + dw + 6, cy2 + 26);
      hud.questW = hud.tgtGeom.fx - pad - 8; // เควสต์หลักบรรทัดเดียวใต้กรอบเลือด
      hud.questLines[0].setOrigin(0, 0).setPosition(pad, pad + 62).setFontSize(13).setVisible(true);
      uiPromptText.setVisible(false);
    }
    if (uiPanelDim.visible) closePanelUI();
    renderHud(); renderBossBar(); renderLog(); placeGearDom();
  }

  function renderHud() {
    if (!uiReady) return;
    const cap = effMaxHp(), U = hud.U;
    hud.emoji.setText(classOf(myChar.classId).emoji);
    hud.lvText.setText(`${myChar.level}`);
    hud.nameText.setText(`${classOf(myChar.classId).name}  Lv.${myChar.level}`);
    hud.hpText.setText(`${myChar.hp} / ${cap}`);
    const hf = Math.max(0, Math.min(1, myChar.hp / cap));
    hud.hpFill.setFillStyle(hf < 0.25 ? 0xdc2626 : 0xe05252).setSize(Math.max(0, hud.hpGeom.w * hf), hud.hpGeom.h);
    const mcap = effMaxMp(), mf = Math.max(0, Math.min(1, myChar.mp / mcap));
    hud.mpText.setText(`${manaCfg().name} ${myChar.mp} / ${mcap}`);
    hud.mpFill.setSize(Math.max(0, hud.mpGeom.w * mf), hud.mpGeom.h);
    const xf = Math.max(0, Math.min(1, myChar.xp / myChar.xpToNext));
    hud.xpMini.setSize(Math.max(0, hud.xpGeom.w * xf), 4 * U);
    hud.xpBarFill.setSize(Math.max(0, hud.xpBarGeom.w * xf), hud.xpBarGeom.h);
    hud.xpBarText.setText(`Lv.${myChar.level}   ${myChar.xp} / ${myChar.xpToNext}  (${Math.floor(xf * 100)}%)`);
    hud.goldText.setText(`💰 ${myChar.gold.toLocaleString()}`);
    const pts = myChar.skillPoints || 0;
    hud.micro[1].badge.setText(`${pts}`).setVisible(pts > 0 && !touchUi);
    if (hud.gauge) {
      const o = hud.gauge, g = hud.gaugeG; g.clear();
      drawGauge(g, o.lx, o.y, o.R, hf, hf < 0.25 ? 0xb91c1c : 0x9f1414, 0xff6b6b);
      drawGauge(g, o.rx, o.y, o.R, mf, 0x1e3a8a, 0x7cb5ff);
      const fs = Math.max(9, Math.round(o.R * 0.3));
      hud.lifeGaugeT.setPosition(o.lx, o.y + o.R * 0.1).setFontSize(fs).setText(`${myChar.hp}\n/ ${cap}`);
      hud.manaGaugeT.setPosition(o.rx, o.y + o.R * 0.1).setFontSize(fs).setText(`${myChar.mp}\n/ ${mcap}`);
    }
  }
  // หินหลอมเลือด/มานาแบบเกม ARPG: กรอบทอง ของเหลวโค้งตามวงกลม มีเงาสะท้อน
  function drawGauge(g, cx, cy, r, f, c1, c2) {
    g.fillStyle(0x090504, 1); g.fillCircle(cx, cy, r + 7);
    g.lineStyle(3, 0x8a6a2f, 1); g.strokeCircle(cx, cy, r + 5);
    g.lineStyle(1, 0xe8c874, 0.7); g.strokeCircle(cx, cy, r + 7.5);
    g.fillStyle(0x120808, 1); g.fillCircle(cx, cy, r);
    f = Math.max(0, Math.min(1, f));
    if (f > 0.005) {
      const arc = (dy1, dy2) => {
        const a1 = Math.asin(Math.max(-1, Math.min(1, dy1 / r))), a2 = Math.asin(Math.max(-1, Math.min(1, dy2 / r))), pts = [];
        for (let i = 0; i <= 16; i++) { const a = a1 + (a2 - a1) * i / 16; pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
        for (let i = 16; i >= 0; i--) { const a = Math.PI - (a1 + (a2 - a1) * i / 16); pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
        return pts;
      };
      const lvl = -r + 2 * r * (1 - f), dyTop = Math.max(-r, Math.min(r, lvl));
      g.fillStyle(c1, 1); g.fillPoints(arc(dyTop, r), true);
      const band = Math.min(r, dyTop + (r - dyTop) * 0.4);
      g.fillStyle(c2, 0.45); g.fillPoints(arc(dyTop, band), true);
      const hw = Math.sqrt(Math.max(0, r * r - dyTop * dyTop));
      g.lineStyle(2, 0xffffff, 0.35); g.lineBetween(cx - hw, cy + dyTop, cx + hw, cy + dyTop);
    }
    g.lineStyle(Math.max(3, r * 0.16), 0x000000, 0.3); g.strokeCircle(cx, cy, r * 0.93);
    g.fillStyle(0xffffff, 0.14); g.fillEllipse(cx - r * 0.28, cy - r * 0.5, r * 0.85, r * 0.4);
  }
  // วางปุ่ม/ขวด DOM ให้ตรงกับเลย์เอาต์ของ HUD และรวมปุ่มเมนูเล็กๆ ไว้ในปุ่ม "⋯" ปุ่มเดียว
  function gatherMenuDom() {
    let box = document.getElementById("hud-more");
    if (!box) {
      const st = document.createElement("style");
      st.textContent = `#hud-more{position:fixed;z-index:45}
      #hud-more-btn{width:30px;height:30px;padding:0;border-radius:7px;border:2px solid #8a6a2f;background:#1c1206f2;color:#e8c874;font:700 16px/1 system-ui,sans-serif;cursor:pointer}
      #hud-more-btn:hover,#hud-more.open #hud-more-btn{border-color:#e8c874;background:#2a1d10}
      #hud-more-pop{display:none;position:absolute;right:0;bottom:calc(100% + 8px);width:214px;flex-wrap:wrap;gap:4px;padding:8px;background:#150d05f2;border:2px solid #8a6a2f;border-radius:10px;box-shadow:0 6px 18px #000a}
      #hud-more.open #hud-more-pop{display:flex}
      #hud-more-pop #view-btns{position:static!important;display:contents!important}
      #hud-more-pop #view-btns button[data-v]{display:none!important}
      #hud-view{position:fixed;z-index:45;display:flex;align-items:center;height:30px;border:2px solid #8a6a2f;border-radius:8px;overflow:hidden;background:#1c1206f2}
      #hud-view span{padding:0 6px 0 7px;font-size:13px;line-height:1;opacity:.9}
      #hud-view button{width:28px;height:100%;border:0;border-left:1px solid #8a6a2f;background:transparent;color:#d9c79a;font:700 13px/1 system-ui,sans-serif;cursor:pointer;padding:0}
      #hud-view button.on{background:#8a6a24;color:#fff}#hud-view button:hover{color:#fff}
      #hud-more-pop>button,#hud-more-pop #view-btns button{position:static!important;left:auto!important;bottom:auto!important;top:auto!important;margin:0!important;width:38px!important;height:38px!important;opacity:.95}`;
      document.head.appendChild(st);
      box = document.createElement("div"); box.id = "hud-more";
      const btn = document.createElement("button"); btn.id = "hud-more-btn"; btn.textContent = "⋯"; btn.title = RT("m.moreTitle");
      const pop = document.createElement("div"); pop.id = "hud-more-pop";
      btn.onclick = (e) => { e.stopPropagation(); box.classList.toggle("open"); sfx.open(); };
      pop.addEventListener("click", () => setTimeout(() => box.classList.remove("open"), 60));
      document.addEventListener("click", (e) => { if (!box.contains(e.target)) box.classList.remove("open"); });
      box.append(btn, pop); document.body.appendChild(box);
    }
    if (!document.getElementById("hud-view")) {
      const vb = document.createElement("div"); vb.id = "hud-view"; vb.title = RT("m.viewTitle");
      const eye = document.createElement("span"); eye.textContent = "👁"; vb.appendChild(eye);
      [[1, RT("m.view1")], [3, RT("m.view3")]].forEach(([m, tip]) => {
        const b = document.createElement("button"); b.textContent = String(m); b.title = tip; b.dataset.v = m; b.classList.toggle("on", viewMode === m);
        b.onclick = () => { sfx.open(); setViewMode(m); }; vb.appendChild(b);
      });
      document.body.appendChild(vb);
    }
    const pop = box.querySelector("#hud-more-pop");
    document.querySelectorAll(".rpg-open,.yantSkill-open,.tr-open,.mp-open,.as-open,#view-btns").forEach((e) => { if (e.parentNode !== pop) pop.appendChild(e); });
  }
  function placeGearDom() {
    try {
      const o = hud.gauge; if (!o) return;
      const set = (el, st) => { if (el) Object.keys(st).forEach((k) => el.style.setProperty(k, st[k], "important")); };
      const px = (n) => Math.round(n) + "px";
      const root = document.querySelector(".rpg-hud");
      if (root) {
        const fls = root.querySelectorAll(".rpg-flask");
        [[fls[0], o.fLx], [fls[1], o.fRx]].forEach(([f, x]) => set(f, { left: px(x), bottom: px(o.fBottom), width: px(o.fw), height: px(o.fh) }));
        set(root.querySelector(".rpg-side"), { left: px(hud.w / 2 - o.sideW / 2), bottom: px(o.sideBottom), width: px(o.sideW) });
      }
      gatherMenuDom();
      const mb = document.getElementById("hud-more");
      if (mb && hud.moreBtn) set(mb, { right: px(hud.moreBtn.right), bottom: px(hud.moreBtn.bottom) });
      const vw = document.getElementById("hud-view");
      if (vw && hud.moreBtn) set(vw, { right: px(hud.moreBtn.viewRight), bottom: px(hud.moreBtn.bottom + (hud.moreBtn.size - 30) / 2) });
    } catch (e) { /* ไม่กระทบเกม */ }
  }
  setTimeout(placeGearDom, 1500); setTimeout(placeGearDom, 5000);
  function renderBossBar() {
    if (!uiReady) return;
    uiBossTitle.setText(bossState.alive ? "👑 " + C.boss.d3 : "💀 " + C.boss.d3 + " — " + C.ui.bossDead);
    uiBossText.setText(`${bossState.hp}/${bossState.maxHp}`);
    uiBossFill.setSize(Math.max(0, bossBarGeom.w * (bossState.hp / bossState.maxHp)), 8 * hud.U);
  }

  function updateHud(nowMs) {
    if (!uiReady) return;
    const list = skillList();
    for (let i = 0; i < 4; i++) {
      const slot = hotbarSlots["skill" + i], def = list[i];
      const lv = skillLevel(def), remain = Math.max(0, (skillCdMap[def.id] || 0) - nowMs);
      const ic = lv > 0 ? def.icon : "🔒";
      if (slot.icon.text !== ic) slot.icon.setText(ic);
      slot.icon.setAlpha(lv <= 0 ? 0.4 : 1);
      slot.numT.setText(lv > 0 ? `${lv}` : `Lv${def.req}`).setColor(lv > 0 ? "#fde68a" : "#fca5a5");
      const cost = lv > 0 ? skillMp(def, lv) : 0, enough = myChar.mp >= cost;
      slot.costT.setText(lv > 0 ? `💙${cost}` : "").setColor(enough ? "#7dd3fc" : "#fca5a5");
      if (lv > 0) slot.icon.setAlpha(enough ? 1 : 0.5);
      drawSlotCooldown(slot, remain, lv > 0 ? skillCd(def, lv) : 0);
    }
    const at = hotbarSlots.attack; drawSlotCooldown(at, Math.max(0, attackReadyAt - nowMs), 460); at.cdText.setText("");
    const wait = potionLeft(nowMs); drawSlotCooldown(hotbarSlots.potion, wait.life, P.BALANCE.potion.cd); drawSlotCooldown(hotbarSlots.mpotion, wait.mana, P.BALANCE.potion.cd);
    const mpt = hotbarSlots.mpotion; mpt.numT.setText(`${myChar.mpotions || 0}`).setColor((myChar.mpotions || 0) > 0 ? "#ffffff" : "#fca5a5"); mpt.icon.setAlpha((myChar.mpotions || 0) > 0 ? 1 : 0.4);
    const pt = hotbarSlots.potion; pt.numT.setText(`${myChar.potions}`).setColor(myChar.potions > 0 ? "#ffffff" : "#fca5a5"); pt.icon.setAlpha(myChar.potions > 0 ? 1 : 0.4);
    const showBoss = currentArea.id === "d3" && Math.hypot(myX - BOSS_POS.x, myY - BOSS_POS.y) < 14;
    hud.bossObjs.forEach((o) => o.setVisible(showBoss));
    if (showBoss) renderBossBar();
    hud.potL.setText(`x${myChar.potions}`).setColor(myChar.potions > 0 ? "#fde68a" : "#fca5a5");
    hud.potR.setText(`x${myChar.mpotions || 0}`).setColor((myChar.mpotions || 0) > 0 ? "#fde68a" : "#fca5a5");
    updateTargetFrame();
    updateMinimap(nowMs);
    if (hud.logDirty) renderLog();
    if (nowMs - hud.lastBuffDraw > 250) {
      hud.lastBuffDraw = nowMs;
      const items = [];
      Object.keys(BUFF_DEFS).forEach((id) => { if (buffActive(id)) items.push({ icon: BUFF_DEFS[id].icon, ms: (myChar.buffs[id] || 0) - Date.now(), tip: `${BUFF_DEFS[id].icon} ${BUFF_DEFS[id].name}: ${BUFF_DEFS[id].desc}` }); });
      if (Date.now() < atkBuff.until) items.push({ icon: "⚡", ms: atkBuff.until - Date.now(), tip: RT("m.buff.atk", { p1: Math.round((atkBuff.mul - 1) * 100) }) });
      hud.buffInfo = items.map((b) => b.tip);
      const bs = hud.buffSize, U = hud.U;
      hud.buffIcons.forEach((b, i) => {
        const it = items[i];
        b.bg.clear(); b.ic.setVisible(!!it); b.tm.setVisible(!!it); b.hit.setVisible(!!it);
        if (!it) return;
        const cx = hud.pad + bs / 2 + i * (bs + 4 * U), cy = hud.buffY + bs / 2;
        b.bg.fillStyle(0x1c1206, 0.95); b.bg.lineStyle(2, 0xe8c874, 1); b.bg.fillRoundedRect(cx - bs / 2, cy - bs / 2, bs, bs, 6); b.bg.strokeRoundedRect(cx - bs / 2, cy - bs / 2, bs, bs, 6);
        b.ic.setPosition(cx, cy - 2).setText(it.icon).setFontSize(Math.round(16 * U));
        b.tm.setPosition(cx, cy + bs / 2 + 9 * U).setText(it.ms >= 60000 ? Math.ceil(it.ms / 60000) + RT("m.min") : Math.ceil(it.ms / 1000) + RT("m.sec")).setFontSize(Math.round(8 * U));
        b.hit.setPosition(cx, cy).setSize(bs, bs);
      });
    }
    if (nowMs - hud.lastQuestDraw > 500) {
      hud.lastQuestDraw = nowMs;
      const lines = [];
      const cur = RpgQuests.mainState(myChar);
      lines.push({ t: "✦ " + mainText(cur), c: cur.state === "report" || cur.state === "done" ? "#86efac" : "#fde68a" });
      QUEST_CHAIN.filter((q) => q.id !== cur.quest && !questClaimed(myChar, q.id)).slice(0, 1).forEach((q) => {
        const done = q.done(myChar);
        lines.push({ t: `${done ? "✅" : "▫️"} ${q.title} ${q.progress(myChar)}/${q.need}`, c: done ? "#86efac" : "#e5e7eb" });
      });
      const bs = bountyState();
      const open = bountyList(bs).find((b) => !bs.claimed.includes(b.i));
      if (open) { const pr = Math.min(open.n, bs.prog[open.i] || 0); lines.push({ t: RT("m.hud.daily", { p1: bountyName(open), pr, p3: open.n }), c: pr >= open.n ? "#86efac" : "#93c5fd" }); }
      const wk = weeklyState(); if (wk.taken && !wk.done) lines.push({ t: RT("m.echo.name", { p1: zoneBossName(wk.boss) }), c: "#d8b4fe" });
      if (!lines.length) lines.push({ t: RT("m.hud.allQuests"), c: "#fde68a" });
      hud.questLines.forEach((t, i) => { const L = lines[i]; t.setText(L ? L.t : "").setColor(L ? L.c : "#ffffff").setScale(1); if (t.width > hud.questW) t.setScale(hud.questW / t.width); });
    }
  }

  function clearPanelContent() { uiPanelContentObjs.forEach((o) => o.destroy()); uiPanelContentObjs = []; }
  function closePanelUI() {
    if (uiPanelDim.visible) sfx.close();
    uiPanelDim.setVisible(false); uiPanelBg.setVisible(false); uiPanelTitle.setVisible(false);
    if (touchUi) touchUi.hidePanel();
    uiPanelClose.bg.setVisible(false); uiPanelClose.text.setVisible(false); uiPanelClose.hit.setVisible(false);
    clearPanelContent();
    flushSave();
  }
  // จอสัมผัส: แผงบนแคนวาสสูงเกินจอและตัวเล็ก — ทำสำเนาเป็นแผ่น DOM เต็มจอที่เลื่อนได้
  function mirrorPanel(width) {
    if (!touchUi || !uiPanelDim.visible) return;
    const items = [];
    uiPanelContentObjs.forEach((o) => {
      const b = o.__btn;
      if (b) items.push({ top: o.y - o.height / 2, h: o.height, w: o.width, label: b.text.text, primary: b.primary, off: !(o.input && o.input.enabled), tap: b.tap });
      else if (o.type === "Text" && !o.__inButton) items.push({ top: o.y - o.height * o.originY, h: o.height, label: o.text, color: o.style.color, bold: /bold/.test(o.style.fontStyle), size: parseInt(o.style.fontSize, 10), center: o.originX === 0.5 });
    });
    touchUi.showPanel(uiPanelTitle.text, items, width, () => closePanelUI());
  }
  function openPanelBase(title, wantedH, wantedW) {
    clearPanelContent();
    const w = screenW(), h = screenH();
    uiPanelDim.setPosition(w / 2, h / 2).setSize(w, h).setVisible(true);
    const panelW = Math.min(wantedW || 340, w - 40), panelH = Math.min(wantedH || 280, h - 40);
    const px = w / 2, py = h / 2;
    uiPanelBg.clear();
    uiPanelBg.fillStyle(0x2a1d10, 0.97); uiPanelBg.lineStyle(3, 0xe8c874, 1);
    uiPanelBg.fillRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 14);
    uiPanelBg.strokeRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 14);
    uiPanelBg.setVisible(true);
    uiPanelTitle.setText(title).setPosition(px, py - panelH / 2 + 14).setVisible(true);
    drawButton(uiPanelClose, px, py + panelH / 2 - 24, 70, 30);
    [uiPanelClose.bg, uiPanelClose.text, uiPanelClose.hit].forEach((o) => o.setVisible(true));
    if (touchUi) queueMicrotask(() => mirrorPanel(panelW)); // หลังผู้เรียกใส่เนื้อหาครบ
    return { px, py, panelW, panelH };
  }

  function shopSectionLabel(px, panelW, y, text) {
    const t = scene.add.text(px - panelW / 2 + 16, y, text, { fontSize: "10px", color: "#e8c874", fontStyle: "bold" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
    uiPanelContentObjs.push(t);
  }
  // ของใหม่: ช่องว่างอยู่ = สวมให้เลย ไม่งั้นเข้ากระเป๋า
  function giveItem(it) {
    const q = myChar.gear, slot = P.bestSlot(it, q.eq);
    if (!q.eq[slot]) q.eq[slot] = it; else if (q.inv.length < P.BAG_SIZE) q.inv.push(it); else { toast(bagFullText(), true); sfx.deny(); return false; }
    return true;
  }
  function shopItemRow(px, panelW, y, it) {
    const price = P.basePrice(it.base, it.ilvl);
    const label = scene.add.text(px - panelW / 2 + 16, y, `${it.icon} ${it.name} · ${P.describe(it)[0].t}`, { fontSize: "11px", color: "#f1e2bd" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
    const btn = makeTextButton(scene, `${price}💰`, () => {
      if (myChar.gold < price) { toast(RT("m.shop.noGold"), true); sfx.deny(); return; }
      if (!giveItem(it)) return;
      saveChar({ gold: myChar.gold - price }); gearChanged(); sfx.buy(); toast(RT("m.shop.bought", { p1: it.name })); openShopUI();
    });
    drawButton(btn, px + panelW / 2 - 46, y, 78, 24);
    uiPanelContentObjs.push(label, btn.bg, btn.text, btn.hit);
  }

  function openShopUI() {
    const { px, py, panelW, panelH } = openPanelBase(RT("m.shop.title"), 495);
    const hpPrice = P.potionPrice("life", myChar.level), mpPrice = P.potionPrice("mana", myChar.level);
    let y = py - panelH / 2 + 46;
    shopSectionLabel(px, panelW, y, RT("m.shop.potions")); y += 18;
    const potionLabel = scene.add.text(px - panelW / 2 + 16, y, RT("m.shop.hpPotion"), { fontSize: "11px", color: "#f1e2bd" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
    const buyBtn = makeTextButton(scene, `${hpPrice}💰`, () => {
      if (myChar.gold < hpPrice) { toast(RT("m.shop.noGold"), true); sfx.deny(); return; }
      saveChar({ gold: myChar.gold - hpPrice, potions: myChar.potions + 1 });
      sfx.buy();
      toast(RT("m.shop.hpBought"));
      openShopUI();
    }, { primary: true });
    drawButton(buyBtn, px + panelW / 2 - 46, y, 78, 24);
    uiPanelContentObjs.push(potionLabel, buyBtn.bg, buyBtn.text, buyBtn.hit);
    y += 30;
    const mLabel = scene.add.text(px - panelW / 2 + 16, y, RT("m.shop.mpPotion"), { fontSize: "11px", color: "#f1e2bd" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
    const mBuy = makeTextButton(scene, `${mpPrice}💰`, () => {
      if (myChar.gold < mpPrice) { toast(RT("m.shop.noGold"), true); sfx.deny(); return; }
      saveChar({ gold: myChar.gold - mpPrice, mpotions: (myChar.mpotions || 0) + 1 });
      sfx.buy(); toast(RT("m.shop.mpBought")); openShopUI();
    }, { primary: true });
    drawButton(mBuy, px + panelW / 2 - 46, y, 78, 24);
    uiPanelContentObjs.push(mLabel, mBuy.bg, mBuy.text, mBuy.hit);
    y += 32;

    const stock = P.SHOP_BASES.map((id) => P.makeItem(id, myChar.level, "normal")); // ที่เห็น = ชิ้นที่ได้
    [["m.shop.weapon", true], ["m.shop.armor", false]].forEach(([k, weapon]) => {
      shopSectionLabel(px, panelW, y, RT(k)); y += 18;
      stock.filter((it) => (it.slot === "weapon") === weapon).forEach((it) => { shopItemRow(px, panelW, y, it); y += 30; });
    });

    const goldLine = scene.add.text(px, y + 4, RT("m.shop.gold", { p1: myChar.gold }), { fontSize: "11px", color: "#b79a68" }).setOrigin(0.5).setScrollFactor(0).setDepth(300001);
    uiPanelContentObjs.push(goldLine);
  }

  function questRewardText(q) {
    const parts = [];
    if (q.xp) parts.push(`+${q.xp} XP`);
    if (q.gold) parts.push(`+${q.gold} Gold`);
    return parts.join(" ");
  }
  // ทางเดียวที่จ่ายรางวัลเควสต์ (สมุดเควสต์และบทสนทนาเรียกตัวนี้) · false = ยังไม่ครบหรือรับไปแล้ว
  function claimQuest(id) {
    const q = QUEST_CHAIN.find((o) => o.id === id);
    if (!q || !q.done(myChar) || questClaimed(myChar, id)) return false;
    saveChar({ questClaimed: [...(myChar.questClaimed || []), id] });
    sfx.quest();
    if (INNER_QUESTS.includes(id) && INNER_QUESTS.filter((k) => questClaimed(myChar, k)).length === 1 && giveScroll(P.rollScroll(1))) toast(RT("m.scrollGot", { p1: 1 }));
    gainReward(q.xp, q.gold, RT("m.quest.done", { p1: q.title, p2: questRewardText(q) }));
    return true;
  }
  // ข้อความเป้าหมายของเควสต์หลัก (r = แถวจาก RpgQuests)
  function mainText(r) {
    if (r.id === "end") return RT("q.end");
    const st = r.state === "report" || r.state === "core" ? r.state : r.state === "locked" && r.id === "M05" ? "locked" : "go";
    return RT(`q.${r.id}.${st}`, { n: r.n });
  }
  function questRows(page) {
    const PER = 5, rowOf = (q, no) => ({ q, no, title: q.title, desc: `${q.desc}  (${q.progress(myChar)}/${q.need})`, dim: false });
    if (page > 0) { const side = QUEST_CHAIN.filter((q) => !RpgQuests.MAIN.some((m) => m.quest === q.id)); return side.slice((page - 1) * PER, page * PER).map((q, i) => rowOf(q, (page - 1) * PER + i + 1)); }
    return RpgQuests.mainList(myChar).map((r, i) => {
      const q = r.quest && QUEST_CHAIN.find((o) => o.id === r.quest), over = r.state === "done";
      if (!q) return { q: null, no: i + 1, title: RT("q.M06.title"), desc: over ? RT("q.end") : mainText(r), dim: r.state === "locked", over };
      return { ...rowOf(q, i + 1), desc: over ? q.desc : r.id === "M01" || r.state === "report" || r.state === "core" || (r.id === "M05" && r.state === "locked") ? mainText(r) : `${mainText(r)}  (${r.n}/${r.need})`, dim: r.state === "locked" };
    });
  }
  function openQuestUI(page) {
    page = page || 0;
    const questPages = 1 + Math.ceil((QUEST_CHAIN.length - RpgQuests.MAIN.filter((m) => m.quest).length) / 5); // หน้าแรก = เควสต์หลักองก์ 1
    const journalAll = window.RpgStory ? window.RpgStory.journal(storyState(), storyCtx()) : [];
    const pages = questPages + 1, onJournalPage = page >= questPages; // หน้าสุดท้าย = เรื่องราว (แยกหน้า กันล้นจอ)
    const dot = window.RpgNovel.hasNew(myChar) ? " ●" : ""; // มีบทนิยายที่ยังไม่ได้อ่าน
    const slice = onJournalPage ? [] : questRows(page);
    const journal = onJournalPage ? journalAll : [];
    // คำอธิบายยาวต้องตัดบรรทัดก่อนถึงปุ่ม แล้วเผื่อความสูงแถวตามจำนวนบรรทัดจริง
    const descWrap = Math.min(340, screenW() - 40) - 118;
    const descStyle = { fontSize: "10px", color: "#b79a68", wordWrap: { width: descWrap, useAdvancedWrap: true } };
    const descHeights = slice.map((r) => { const t = scene.add.text(-999, -999, r.desc, descStyle); const hh = t.height; t.destroy(); return hh; });
    const rowHs = descHeights.map((hh, i) => Math.max(slice[i].q ? 56 : 40, 32 + hh + (slice[i].q ? 14 : 0)));
    const { px, py, panelW, panelH } = openPanelBase(`${onJournalPage ? RT("m.quest.story") : page ? RT("m.quest.chain") : RT("q.main")} (${page + 1}/${pages})`, 150 + rowHs.reduce((a, b) => a + b, 0) + journal.length * 58 + (onJournalPage ? 44 : 0));
    let y = py - panelH / 2 + 46;
    slice.forEach((r, i) => {
      const q = r.q, claimed = q ? questClaimed(myChar, q.id) : r.over, done = q ? q.done(myChar) : false;
      const title = scene.add.text(px - panelW / 2 + 16, y, `${r.no}. ${r.title}`, { fontSize: "12px", color: claimed ? "#4ade80" : r.dim ? "#a89878" : "#f1e2bd", fontStyle: "bold" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
      const desc = scene.add.text(px - panelW / 2 + 16, y + 9, r.desc, descStyle).setOrigin(0, 0).setScrollFactor(0).setDepth(300001);
      uiPanelContentObjs.push(title, desc);
      if (q) uiPanelContentObjs.push(scene.add.text(px - panelW / 2 + 16, y + 9 + descHeights[i] + 8, claimed ? RT("m.quest.claimedTag") : RT("m.quest.reward", { p1: questRewardText(q) }), { fontSize: "10px", color: claimed ? "#4ade80" : "#8fb3d9" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001));
      if (q && !claimed) {
        const btn = makeTextButton(scene, done ? RT("m.quest.claim") : RT("m.quest.notYet"), () => { if (claimQuest(q.id)) openQuestUI(page); }, { primary: done });
        drawButton(btn, px + panelW / 2 - 56, y + 10, 96, 26);
        if (!done) { btn.hit.disableInteractive(); btn.bg.setAlpha(0.5); btn.text.setAlpha(0.5); }
        uiPanelContentObjs.push(btn.bg, btn.text, btn.hit);
      }
      y += rowHs[i];
    });
    if (!onJournalPage && page === questPages - 1 && QUEST_CHAIN.every((q) => questClaimed(myChar, q.id))) {
      const t = scene.add.text(px, y + 4, RT("m.quest.all"), { fontSize: "11px", color: "#ffe9a8", fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(300001);
      uiPanelContentObjs.push(t);
    }
    if (onJournalPage) {
      const b = makeTextButton(scene, RT("n.read") + dot, () => { closePanelUI(); novelUi.toggle(true); }, { primary: !!dot });
      drawButton(b, px, y + 14, 220, 34); uiPanelContentObjs.push(b.bg, b.text, b.hit); y += 44;
    }
    journal.forEach((j) => {
      const t = scene.add.text(px - panelW / 2 + 16, y + 6, `📖 ${j.t}${j.done ? " ✅" : ""}\n   ${j.d}`, { fontSize: "10px", color: j.done ? "#4ade80" : "#ffe9a8", wordWrap: { width: panelW - 32 } }).setOrigin(0, 0).setScrollFactor(0).setDepth(300001);
      uiPanelContentObjs.push(t); y += 58;
    });
    const navY = py + panelH / 2 - 24;
    if (!page) { const b0 = makeTextButton(scene, RT("m.quest.story") + dot, () => openQuestUI(questPages)); drawButton(b0, px - 105, navY, 100, 30); uiPanelContentObjs.push(b0.bg, b0.text, b0.hit); }
    if (page > 0) { const b1 = makeTextButton(scene, RT("m.prev"), () => openQuestUI(page - 1)); drawButton(b1, px - 105, navY, 88, 30); uiPanelContentObjs.push(b1.bg, b1.text, b1.hit); }
    if (page < pages - 1) { const b2 = makeTextButton(scene, RT("m.next"), () => openQuestUI(page + 1)); drawButton(b2, px + 105, navY, 88, 30); uiPanelContentObjs.push(b2.bg, b2.text, b2.hit); }
  }

  // ================= ช่างตีเหล็ก: ตีบวก + คราฟต์ =================
  function matsText(mats) { return Object.entries(mats).map(([id, n]) => `${MATERIALS[id].icon}${matCount(id)}/${n}`).join(" "); }
  function canAfford(cost) { return myChar.gold >= cost.gold && Object.entries(cost.mats).every(([id, n]) => matCount(id) >= n); }
  function paidPatch(cost) {
    const m = { ...(myChar.materials || {}) };
    Object.entries(cost.mats).forEach(([id, n]) => { m[id] = (m[id] || 0) - n; });
    return { gold: myChar.gold - cost.gold, materials: m };
  }
  function nearForge() { return currentArea.id === "in_smith" || (currentArea.id === "world" && Math.hypot(myX - 7, myY - 15) < 8); }
  function openForgeMenu() { if (nearForge()) openSmithNpc(); else { toast("⚠️ " + RT("m.forge.far")); sfx.deny(); } }
  // แผงแถวของช่าง: แถว = {name, sub, cost?, btn, run} · ไม่มี cost = ทำอะไรกับแถวนี้ไม่ได้
  function openSmithRows(title, rows, nav) {
    const { px, py, panelW, panelH } = openPanelBase(title, 116 + rows.length * 56 + (nav ? 10 : 0)), x0 = px - panelW / 2 + 14;
    let y = py - panelH / 2 + 44;
    const line = (txt, dy, color, size) => { const t = scene.add.text(x0, y + dy, txt, { fontSize: size || "10px", color: color || "#b79a68" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001); uiPanelContentObjs.push(t); };
    line(RT("m.goldLine", { p1: myChar.gold.toLocaleString() }), 0, "#e8c874"); y += 24;
    rows.forEach((r) => {
      line(r.name, 0, "#f1e2bd", "12px");
      line(r.sub, 16, "#8fb3d9");
      if (r.cost) {
        const can = canAfford(r.cost); line(`💰${r.cost.gold}  ${matsText(r.cost.mats)}`, 31, can ? null : "#d08a8a");
        const b = makeTextButton(scene, r.btn, () => { if (canAfford(r.cost)) r.run(); }, { primary: can });
        drawButton(b, px + panelW / 2 - 48, y + 12, 80, 28);
        if (!can) { b.hit.disableInteractive(); b.bg.setAlpha(0.5); b.text.setAlpha(0.6); }
        uiPanelContentObjs.push(b.bg, b.text, b.hit);
      }
      y += 56;
    });
    (nav || []).forEach(([label, dx, run]) => { const b = makeTextButton(scene, label, run); drawButton(b, px + dx, py + panelH / 2 - 24, 88, 28); uiPanelContentObjs.push(b.bg, b.text, b.hit); });
  }
  // ตีบวกชิ้นที่สวมอยู่ (อาวุธ + เกราะ 4 ชิ้น)
  function openForgeUI() {
    const eq = myChar.gear.eq;
    openSmithRows(RT("m.smith.forge"), P.YANT_SLOTS.map((k) => {
      const it = eq[k]; if (!it) return { name: P.SLOTS[k].name, sub: RT("u.empty") };
      const lv = it.upg || 0, name = `${it.icon} ${P.itemName(it)}`; if (!P.canUpgrade(it)) return { name, sub: "" };
      if (lv >= P.UPG_MAX) return { name, sub: `${P.describe(it)[0].t} · ${RT("m.forge.maxed")}` };
      const cost = P.upgradeCost(lv);
      return { name, sub: P.describe({ ...it, upg: lv + 1 })[0].t, cost, btn: `+${lv + 1}`, run: () => {
        if (eq[k] !== it || (it.upg || 0) !== lv) return; // กันกดซ้ำ
        it.upg = lv + 1; saveChar({ ...paidPatch(cost), upgBest: Math.max(myChar.upgBest || 0, it.upg) }); gearChanged();
        sfx.levelUp(); zoomPunch(0.03, 300); toast(RT("m.forge.upOk", { p1: it.name, p2: it.upg })); openForgeUI();
      } };
    }));
  }
  function openCraftUI(page) {
    page = page || 0;
    const PER = 4, ids = Object.keys(P.NAMED).filter((id) => P.NAMED[id].craft), pages = Math.ceil(ids.length / PER);
    const rows = ids.slice(page * PER, page * PER + PER).map((id) => {
      const it = P.makeNamed(id, myChar.level), cost = P.NAMED[id].craft;
      return { name: `${it.icon} ${it.name}`, sub: P.describe(it).filter((l) => l.k === "base" || l.k === "imp").map((l) => l.t).join(" · "), cost, btn: RT("m.forge.craftBtn"), run: () => {
        if (!giveItem(it)) return;
        saveChar(paidPatch(cost)); gearChanged(); sfx.buy(); zoomPunch(0.03, 300); toast(RT("m.forge.craftOk", { p1: it.name })); openCraftUI(page);
      } };
    });
    openSmithRows(RT("m.smith.craft"), rows, [page > 0 && [RT("m.prev"), -105, () => openCraftUI(page - 1)], page < pages - 1 && [RT("m.next"), 105, () => openCraftUI(page + 1)]].filter(Boolean));
  }

  // ================= กระเป๋า =================
  function openInventoryUI() {
    const ids = Object.keys(MATERIALS);
    const { px, py, panelW, panelH } = openPanelBase(RT("m.bag.title"), 106 + ids.length * 22 + 80);
    const x0 = px - panelW / 2 + 16;
    let y = py - panelH / 2 + 46;
    const add = (txt, color, size) => { const t = scene.add.text(x0, y, txt, { fontSize: size || "12px", color: color || "#f1e2bd" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001); uiPanelContentObjs.push(t); y += 22; };
    add(RT("m.bag.summary", { p1: myChar.gold, p2: myChar.potions, p3: myChar.mpotions || 0 }));
    y += 4;
    add(RT("m.bag.materials"), "#e8c874", "11px");
    let sellSum = 0;
    ids.forEach((id) => {
      const n = matCount(id), mt = MATERIALS[id];
      if (id !== "core") sellSum += n * mt.price;
      add(RT("m.bag.matRow", { p1: mt.icon, p2: mt.name, n, p4: mt.price, p5: id === "core" ? RT("m.bag.keepCraft") : "" }), n > 0 ? "#f1e2bd" : "#7a6a4a", "11px");
    });
    const btn = makeTextButton(scene, sellSum > 0 ? RT("m.bag.sellAll", { sellSum }) : RT("m.bag.nothing"), () => {
      if (sellSum <= 0) return;
      const keep = { core: matCount("core") };
      saveChar({ gold: myChar.gold + sellSum, materials: keep });
      sfx.buy(); toast(RT("m.bag.sold", { sellSum })); openInventoryUI();
    }, { primary: sellSum > 0 });
    drawButton(btn, px, y + 18, 230, 30);
    if (sellSum <= 0) { btn.hit.disableInteractive(); btn.bg.setAlpha(0.5); btn.text.setAlpha(0.6); }
    uiPanelContentObjs.push(btn.bg, btn.text, btn.hit);
  }

  // วัดข้อความก่อนเปิดแผง กรอบจึงสูงพอจริง (บรรทัดยาวตัดหลายแถว) · สูงเกินจอ = กางกรอบให้กว้างขึ้น
  function openTextPanel(title, lines, gap, belowH) {
    const maxH = screenH() - 40;
    let panelW, texts, need;
    for (const wide of [340, 600]) {
      if (texts) texts.forEach((t) => t.destroy());
      panelW = Math.min(wide, screenW() - 40);
      texts = lines.map((line) => scene.add.text(0, 0, line, { fontSize: "12px", color: "#f1e2bd", wordWrap: { width: panelW - 40 }, align: "center" }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(300001));
      need = 50 + texts.reduce((sum, t) => sum + t.height + gap, 0) + belowH;
      if (need <= maxH) break;
    }
    const p = openPanelBase(title, Math.max(200, need), panelW);
    let y = p.py - p.panelH / 2 + 50;
    texts.forEach((t) => { t.setPosition(p.px, y); uiPanelContentObjs.push(t); y += t.height + gap; });
    return { ...p, y };
  }
  function openDialogueUI(name, lines) { openTextPanel("💬 " + name, lines, 14, 46); }

  // ===== บทสนทนาเนื้อเรื่องแบบมีตัวเลือก (ตรรกะใน rpg-story.js) =====
  function storyCtx() { return { level: myChar.level, gold: myChar.gold, caveBest: myChar.caveBest || 0, crystalTotal: myChar.crystalTotal || 0, zoneBossKills: myChar.zoneBossKills || {}, quests: RpgQuests.questMap(myChar) }; }
  function storyState() { return myChar.story && myChar.story.flags ? myChar.story : { flags: {} }; }
  function openStoryDialogue(npcKey, nodeId) {
    const S = window.RpgStory; if (!S) return false;
    const id = nodeId || S.entry(npcKey, storyState(), storyCtx());
    if (!id) return false;
    const v = S.view(id, storyState(), storyCtx()); if (!v) return false;
    const panel = openTextPanel("💬 " + v.who, v.text, 12, 52 + v.choices.length * 38), { px, panelW } = panel;
    let y = panel.y;
    y += 6;
    v.choices.forEach((c) => {
      const btn = makeTextButton(scene, c.t, () => {
        const r = S.choose(id, c.i, storyState(), storyCtx());
        if (!r) { toast(RT("m.shop.noGold"), true); return; }
        sfx.quest();
        const e = r.effects, st = S.applyFlags(storyState(), e.set);
        saveChar({ story: st }); syncCore();
        if (e.gold < 0) saveChar({ gold: myChar.gold + e.gold });
        if (e.xp || e.gold > 0) gainReward(e.xp, Math.max(0, e.gold), `📖 ${e.xp ? "+" + e.xp + " XP " : ""}${e.gold > 0 ? "+" + e.gold + " Gold" : ""}`);
        else if (e.gold < 0) toast(RT("m.pay", { p1: -e.gold }));
        if (e.claim) claimQuest(e.claim);
        if (r.next) openStoryDialogue(npcKey, r.next); else closePanelUI();
      }, { primary: c.enabled });
      drawButton(btn, px, y + 14, panelW - 40, 30);
      if (!c.enabled) { btn.hit.disableInteractive(); btn.bg.setAlpha(0.5); btn.text.setAlpha(0.5); }
      uiPanelContentObjs.push(btn.bg, btn.text, btn.hit); y += 38;
    });
    return true;
  }

  function openMenuUI() {
    const { px, py, panelH } = openPanelBase(RT("m.menu.title"), 512);
    const pts = myChar.skillPoints || 0;
    const items = [
      [RT("m.bag.title"), () => openInventoryUI()],
      [pts > 0 ? RT("m.menu.skillsPts", { pts }) : RT("m.menu.skills"), () => openSkillsUI()],
      [RT("m.menu.quests"), () => openQuestUI()],
      [RT("m.shop.title"), () => openShopUI()],
      [RT("m.forge.title"), openForgeMenu],
      [RT("m.menu.char"), () => openAppearanceUI()],
      ["🏅 " + RT("tl.title"), () => { closePanelUI(); titlesUi.toggle(true); }],
      [(shakeOn ? "📳 " : "📴 ") + RT("t.shake"), () => { toggleShake(); openMenuUI(); }],
      [RT("st.exit"), () => window.RpgStart.exit()],
    ];
    let y = py - panelH / 2 + 66;
    items.forEach(([label, fn], i) => {
      const btn = makeTextButton(scene, label, () => { sfx.open(); fn(); }, { primary: i === 1 && pts > 0 });
      drawButton(btn, px, y, 220, 38);
      uiPanelContentObjs.push(btn.bg, btn.text, btn.hit);
      y += 46;
    });
  }

  function openSkillsUI() {
    const list = skillList();
    const rowH = 68;
    const { px, py, panelW, panelH } = openPanelBase(RT("m.skills.title") + classOf(myChar.classId).name, 120 + list.length * rowH);
    const pts = myChar.skillPoints || 0;
    let y = py - panelH / 2 + 46;
    const head = scene.add.text(px, y, RT("m.skills.points", { pts }), { fontSize: "11px", color: pts > 0 ? "#fde047" : "#b79a68", fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(300001);
    uiPanelContentObjs.push(head);
    y += 28;
    list.forEach((def, i) => {
      const lv = skillLevel(def), maxed = lv >= MAX_SKILL_LV, locked = myChar.level < def.req;
      const pips = "●".repeat(lv) + "○".repeat(MAX_SKILL_LV - lv);
      const x0 = px - panelW / 2 + 14;
      const t1 = scene.add.text(x0, y, `${i + 1}. ${def.icon} ${def.name}  ${pips}`, { fontSize: "12px", color: lv > 0 ? "#f1e2bd" : "#8a7a58", fontStyle: "bold" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
      const t2 = scene.add.text(x0, y + 15, def.desc, { fontSize: "10px", color: "#b79a68", wordWrap: { width: panelW - 120 } }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
      const stat = lv > 0 ? RT("m.skills.stat", { p1: skillMult(def, lv).toFixed(1), p2: (skillCd(def, lv) / 1000).toFixed(1), p3: skillMp(def, lv), p4: P.affinityWeapons(def.kind).join("/") }) : RT("m.skills.req", { p1: def.req, p2: skillMp(def, 1) });
      const t3 = scene.add.text(x0, y + 29, stat, { fontSize: "9px", color: "#8fb3d9" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
      uiPanelContentObjs.push(t1, t2, t3);
      const label = maxed ? "MAX" : locked ? `Lv.${def.req}` : lv === 0 ? RT("m.skills.learn") : RT("m.skills.up");
      const can = !maxed && !locked && pts > 0;
      const btn = makeTextButton(scene, label, () => {
        if (!can || skillLevel(def) !== lv || (myChar.skillPoints || 0) < 1) return;
        saveChar({ skillPoints: (myChar.skillPoints || 0) - 1, skillLv: { ...(myChar.skillLv || {}), [def.id]: lv + 1 } });
        sfx.levelUp(); toast(`✦ ${def.name} Lv.${lv + 1}`);
        openSkillsUI();
      }, { primary: can });
      drawButton(btn, px + panelW / 2 - 50, y + 12, 84, 28);
      if (!can) { btn.hit.disableInteractive(); btn.bg.setAlpha(0.5); btn.text.setAlpha(0.6); }
      uiPanelContentObjs.push(btn.bg, btn.text, btn.hit);
      y += rowH;
    });
  }

  function openAppearanceUI() {
    const { px, py, panelW } = openPanelBase(RT("m.char.title"));
    let y = py - 90;
    Object.entries(CLASSES).forEach(([id, c]) => {
      const isCurrent = id === myChar.classId;
      const label = scene.add.text(px - panelW / 2 + 16, y, `${c.emoji} ${c.name}`, { fontSize: "12px", color: "#f1e2bd" }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(300001);
      const btn = makeTextButton(scene, isCurrent ? RT("m.char.current") : RT("m.char.pick"), () => {
        if (isCurrent) return;
        saveChar({ classId: id }); gearChanged();
        toast(RT("m.char.changed", { p1: c.name }));
        openAppearanceUI();
      }, { primary: isCurrent });
      drawButton(btn, px + panelW / 2 - 46, y, 74, 26);
      uiPanelContentObjs.push(label, btn.bg, btn.text, btn.hit);
      y += 38;
    });
  }
})();
