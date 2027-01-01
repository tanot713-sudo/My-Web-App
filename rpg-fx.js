/* rpg-fx.js — เอฟเฟกต์ต่อสู้ของเกมจากแผ่นภาพ assets/rpg/fx/<ชุด>.webp/.json (วาดด้วย tools/rpg-models/render_fx.py 2 พิกเซลต่อหน่วยโลก)
   ชุด hit = ใช้ทุกอาชีพ โหลดตอนเริ่มเกม · ชุดประจำอาชีพโหลดพร้อมท่าสกิล (syncSkillArt ใน rpg-main.js)
   หลัก: เริ่มที่ดาบ/เท้า จบที่พื้น/ตัวมอน · รอยบนพื้นอยู่ใต้ตัวละครเสมอ (ชั้น GROUND) · ฝุ่นกับดินย้อมสีพื้นที่ยืน
   มีแต่ภาพ: ดาเมจ ระยะ และเวลาอยู่ที่ castSkill/FEEL · ท่าที่ภาพยังไม่มาคืน false ให้ผู้เรียกใช้เส้นชั่วคราวเดิม */
(function (root) {
  "use strict";
  const FRAMES = { spin_b: 8, spin_f: 8, shock: 6, hit: 5, boom: 5, dust: 6, tongue: 8, pyre: 8, ripple: 5, lotus_b: 5, lotus_f: 5, bloom: 4, star: 4, gust: 4, bolt: 4, ring: 5, gale_b: 8, gale_f: 8, splash: 4, cut: 4, sever: 5, fang: 5, venom: 4, puff: 7, wave: 6, jet: 6, fury: 6, arm: 5 };
  for (let d = 0; d < 8; d++) { FRAMES["slash" + d] = 5; FRAMES["chop" + d] = FRAMES["scoop" + d] = FRAMES["doom" + d] = FRAMES["maul" + d] = 4; }
  for (const k of ["naga", "kumbhan", "pret", "kochasi", "hera"]) for (let d = 0; d < 8; d++) FRAMES[k + "_t" + d] = 4;
  FRAMES.naga_u = 6;
  const BOSSES = ["snow", "north", "desert", "swamp", "badlands", "volcano", "frost", "wastes", "abyss"].map((k) => "boss_" + k);
  const SETS = ["hit", "foe", "mob", ...BOSSES, "knight", "mage", "archer", "rogue", "earth"], BY_CLASS = { knight: "knight", mage: "mage", archer: "archer", rogue: "rogue" };
  const DIR = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]; // เหมือน DIR_VEC ของ rpg-main.js
  const GROUND = -18850, FLASH = 99100.5, FALL = 99000, UNIT = 0.5; // บนพื้น ใต้เงาตัวละคร (-18800) และใต้ของทุกชิ้น
  // ภาพบวกแสงบนพื้นอยู่ชั้น GROUND+1…+6 ติดกันทั้งหมด: สลับกับภาพปกติทุกครั้ง = ส่งงานวาดเพิ่มหนึ่งก้อน
  // เหนือพื้น: ประกายบวกแสงอยู่ชั้น FLASH ติดกับแสงโคม (99100) · ของที่ตกจากฟ้าอยู่ชั้น FALL ก่อนแสงโคม
  const BACK = 12; // ของที่ตั้งหลังเป้าต้องยังอยู่หลังเมื่อเป้าถูกผลักถอยขึ้นไป (หน่วยความลึก)
  const FOOT = 0.7, TUSK = 1 / 1.25, LION = 1 / 1.4; // spirits.py: จุดเท้าในเฟรม กับส่วนกลับของ --zoom
  // มุมปลายดาบของท่า k_cleave เทียบกับทิศที่หัน: [ms, องศา] (วัดจากโมเดล)
  const SPIN = [[0, 148], [44, 83], [72, -21], [100, -113], [134, -199], [170, -284], [210, -420], [330, -450]];
  // ผลึกหัวคทาต่อท่า (tip_staff.py): [ms, ไปหน้า, ไปขวามือ, สูงบนจอ]
  const TIP = {
    m_heal: [[0, 14, 3, 46], [108, 10, 4, 57], [156, 5, 12, 65], [560, 5, 12, 64], [632, 8, 13, 62]],
    m_meteor: [[0, 29, 0, 16], [116, 24, 16, 50], [186, 1, 8, 63], [366, -5, 7, 63.5], [436, 20, 6, 58], [480, 41, 2, 38], [520, 41, 0, 15]],
  };
  // หัวลูกศรตอนปล่อยสาย: [ไปหน้า, ไปขวามือ, สูงบนจอ] (วัดจากโมเดล anim32) · ดวงตาพญาครุฑเทียบกับจุดกลางภาพ (garuda.py พิมพ์ให้) ต่อทิศ 1, 2
  const NOCK = { a_multi: [24.6, 0.5, 33], a_power: [21.7, 1.2, 33.6], a_rain: [13.9, -2.5, 44.2] };
  const EYES = { 1: [[-1.7, -56.1], [-9.8, -52.1]], 2: [[5.7, -55.3], [-5.7, -55.3]] };
  // phantoms.py: ดวงตาต่อทิศ ต่อเฟรม · ปากนาคตอนฉกเทียบกับจุดกลางขดต่อทิศ (ทิศ 3, 4 = พลิก 1, 0)
  const GAZE = { 1: [[10.4, -83.5], [5.1, -80.8]], 2: [[3.8, -80.5], [-3.8, -80.5]] }, MAW = [[60, -14], [43, 8], [0, 22]];
  // อาวุธ/ปาก/มือของบอสระหว่างง้าง (วัดจาก boss_*.blend ที่ภาพ 0, 1, 2): [ms, ไปหน้า, ไปขวามือ, สูงบนจอ] ตัวที่ใช้สองข้างมีสองทาง
  const HELD = (...ps) => ps.map((p) => [[0, ...p[0]], [167, ...p[1]], [333, ...p[2]], [1000, ...p[2]]]);
  const ARMS = HELD([[22, -17, 23], [18, -20, 43], [0, -21, 110]], [[16, 17, 20], [11, 20, 41], [0, 21, 110]]);
  const GRIP = {
    boss_badlands: HELD([[26, -2, 25], [0, -1, 43], [-19, 7.5, 102]]), boss_snow: HELD([[30, 45, 59], [0, 31, 81], [-37, 7, 84]]), boss_abyss: HELD([[29, -2.5, 2], [-13, -5, 22], [-41, 2, 116]]),
    boss_desert: HELD([[58, 0, 30], [49, 0, 35], [34, 0, 40]]), boss_swamp: HELD([[23, 0, 42], [17, -1, 44], [9, -1, 47]]), boss_frost: HELD([[46, 0, 45], [39, 0, 58], [22, 0, 73]]),
    boss_volcano: HELD([[29, -12, 2], [32, -13, 14], [36, -13, 31]], [[21, 12, 2], [25, 13, 11], [29, 13, 26]]), boss_north: ARMS, boss_wastes: ARMS,
  }, CHEST = HELD([[10, 0, 40], [8, 0, 46], [4, 0, 58]]);
  // มอนธรรมดา (วัดจาก <ชนิด>.blend): PREY = ปลายเขี้ยว/อาวุธตอนง้าง · MOB = far ระยะที่ฟาดถึงพื้น, c สีเศษ
  const PREY = {
    naga: HELD([[14, 0, 19], [11, 0, 20], [6, -1, 22]]), kumbhan: HELD([[19, 28, 36], [0, 19, 50], [-22, 4, 53]]), hera: HELD([[36, 0, 19], [31, 0, 22], [21, 0, 25]]),
    pret: HELD([[14, -11, 14], [11, -12, 27], [0, -13, 69]], [[10, 11, 13], [7, 13, 26], [0, 13, 69]]), kochasi: HELD([[42, -5, 34], [36, -5, 45], [22, -5, 59]], [[42, 5, 34], [36, 5, 45], [22, 5, 59]]),
  }, MOB = { naga: { far: 28, c: 0x6fb098 }, kumbhan: { far: 41, c: 0xc09068 }, pret: { far: 38, c: 0x86a894 }, kochasi: { far: 44, c: 0xe0c090 }, hera: { far: 44 } };
  // ท่าใหญ่ของบอสในปราสาทกับถ้ำยืมแผ่นของบอสโลกที่ใกล้เคียง (โหลดตอนเข้าชั้นนั้น)
  const AREA = { d1: "boss_north", d3: "boss_abyss", c1: "boss_wastes", c2: "boss_snow" }, TILE = 45.25; // รัศมีบนพื้นต่อหนึ่งช่อง (FEEL.RING ครึ่งหนึ่ง)
  const has = (sc, set) => sc.textures.exists("fx_" + set);
  function load(sc, set) { const f = root.RpgSprites.base + "fx/" + set; sc.load.atlas("fx_" + set, f + ".webp", f + ".json"); }

  // at() → ตำแหน่งเท้าผู้เล่นตอนนี้ {x, y, d: depth, body: สไปรต์ตัว, soil: สีฝุ่นของพื้น, turf: สีเศษพื้น} · lite() = เครื่องช้า ตัดเศษหินกับฝุ่น
  function create(sc, at, lite) {
    const ADD = 1; // Phaser.BlendModes.ADD
    const live = []; // ภาพที่ติดไปกับตัว
    const strips = [], fades = [];
    // เดินทุกเฟรมจาก update: ภาพเคลื่อนไหวกับการจางใช้ลูปนี้ลูปเดียว ไม่สร้าง anim/tween ต่อชิ้น · dt = ms ของเฟรม
    function tick(dt) {
      let n = 0;
      for (const s of strips) {
        if (!s.o.scene) continue;
        s.t = s.t < 0 ? 0 : s.t + dt; const i = Math.floor(s.t / s.ms);
        if (i >= s.n) { if (!s.keep) s.o.destroy(); continue; }
        if (i !== s.i) { s.i = i; s.o.setFrame(s.name + "_" + i); }
        strips[n++] = s;
      }
      strips.length = n; n = 0;
      for (const f of fades) {
        if (!f.o.scene) continue;
        f.t = f.t < 0 ? 0 : f.t + dt;
        if (f.t >= f.late) { const u = (f.t - f.late) / f.ms; if (f.a == null) f.a = f.o.alpha; if (u >= 1) { f.o.destroy(); continue; } f.o.setAlpha(f.a * (1 - u)); }
        fades[n++] = f;
      }
      fades.length = n;
    }
    const step = (dt) => { if (dt) tick(dt); if (!live.length) return; const p = at(); for (let i = live.length - 1; i >= 0; i--) { const f = live[i]; if (!f.o.scene) { live.splice(i, 1); continue; } f.o.setPosition(p.x + f.x, p.y + f.y); const d = f.d === FLASH ? FLASH : p.d + f.d; if (f.o.depth !== d) f.o.setDepth(d); } };
    const follow = (o, x, y, d) => { live.push({ o, x, y, d }); step(); return o; };
    const pic = (set, frame, x, y, k) => sc.add.image(x, y, "fx_" + set, frame).setScale(UNIT * (k || 1));
    const wait = (ms, fn) => sc.time.delayedCall(ms, fn);
    const fade = (o, ms, delay) => { fades.push({ o, ms, late: delay || 0, t: -1, a: null }); };
    const strip = (o, name, ms, keep) => { strips.push({ o, name, ms, n: FRAMES[name], i: 0, t: -1, keep }); return o; };
    // เล่นครบชุดเฟรม เฟรมละ ms แล้วหายเอง
    const play = (set, name, x, y, ms, k) => strip(pic(set, name + "_0", x, y, k), name, ms);
    const dust = (x, y, k, d, must) => { if (must || !lite()) play("hit", "dust", x, y - 6, 80, k).setTint(at().soil).setDepth(d); };
    // แสงทองตกบนพื้นรอบจุด: พื้นสว่างขึ้นทั้งที่ยังเห็นลายพื้น
    const glow = (x, y, k, a, ms, hold, tint) => { const g = pic("hit", "glow_0", x, y, k).setTint(tint || 0xffa040).setBlendMode(ADD).setDepth(GROUND + 5).setAlpha(0); sc.tweens.add({ targets: g, alpha: a, duration: 60 }); fade(g, ms, 60 + (hold || 0)); return g; };
    // รอยบนพื้น: ดินเป็นรอยค้างแล้วค่อยเลือน ถ่านในร่องดับก่อน
    function mark(name, x, y, k, hold, hot, set, gone) {
      const o = pic(set || "knight", name + "_0", x, y, k).setDepth(GROUND); fade(o, gone || 900, hold);
      const e = pic(set || "knight", name + "_1", x, y, k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(hot); fade(e, (gone || 900) * 0.69, hold * 0.3);
    }
    // เศษกระเด็นเป็นวิถีโค้งแล้วตกพื้น · list = [{o, a: มุมบนพื้น, r: ระยะ, h: สูง}]
    function fling(list, x, y, ms) {
      const p = { t: 0 };
      for (const q of list) { q.cx = Math.cos(q.a) * q.r; q.cy = Math.sin(q.a) * q.r * 0.5; }
      sc.tweens.add({ targets: p, t: 1, duration: ms,
        onUpdate: () => list.forEach((q) => { const go = 1 - (1 - p.t) ** 1.6; q.o.setPosition(x + q.cx * go, y + q.cy * go - q.h * 4 * p.t * (1 - p.t)).setAlpha(Math.min(1, (1 - p.t) * 4)); q.o.rotation = q.spin == null ? q.a : q.spin * p.t; }),
        onComplete: () => list.forEach((q) => q.o.destroy()) });
    }
    // เศษพื้นปลิว: ใบหญ้า/ดินสีเดียวกับพื้นที่ยืน ปนสะเก็ดไฟทอง · mid, arc = ทิศกับความกว้างของพัด (ไม่ใส่ = รอบตัว)
    function chips(x, y, n, r, h, ms, depth, mid, arc) {
      if (lite()) return;
      const turf = at().turf;
      fling(Array.from({ length: n }, (_, i) => {
        const gold = i % 4 === 0, u = (i + Math.random() * 0.8) / n, o = pic("hit", gold ? "spark_0" : "grass_" + (i % 2), x, y, gold ? 0.6 : 0.75).setDepth(depth);
        if (!gold) o.setTint(turf);
        return { o, a: mid == null ? u * Math.PI * 2 : mid + (u - 0.5) * arc, r: r * (0.55 + Math.random() * 0.6), h: h * (0.5 + Math.random() * 0.8), spin: (Math.random() - 0.5) * 14 };
      }), x, y, ms);
    }
    // ---------- ฝ่ายศัตรู: แดงเข้มขอบดำ ----------
    const CLAY = 0xe0a860, RED = 0xff3a26, squash = (im, x, y, a, d) => sc.add.container(x, y, [im.setPosition(0, 0).setRotation(a)]).setScale(1, 0.5).setDepth(d); // ภาพมองจากบนที่หมุนในระนาบพื้น
    const soot = (g, x, y, k, d) => play("hit", "dust", x, y - 6, 80, k).setTint(g.soil).setDepth(d);
    // ถ่านแดงรวมที่อาวุธระหว่างง้าง สะเก็ดลอยเข้าหา · who() = บอสตอนนี้ {x, y, d, dir, sx, sy: ยืด/ยุบของตัวตอนง้าง}
    function gather(set, who, ms) {
      const T = { t: 0 }, n = lite() ? 0 : 7, hot = (GRIP[set] || PREY[set] || CHEST).map((path) => ({ path, o: pic("foe", "coal_0", 0, 0).setBlendMode(ADD).setDepth(FLASH) }));
      const bits = Array.from({ length: n }, (_, i) => ({ o: pic("hit", "spark_0", 0, 0, 0.9).setTint(RED).setBlendMode(ADD).setDepth(FLASH).setAlpha(0), h: hot[i % hot.length], a: i * 2.4, at: 330 + i * 70 }));
      const put = () => {
        const w = who(), v = DIR[w.dir], u = T.t / ms;
        for (const h of hot) {
          const q = lerp(h.path, T.t), f = q[0] * w.sx, r = q[1] * w.sx; h.x = w.x + v[0] * f - v[1] * r; h.y = w.y + (v[1] * f + v[0] * r) * 0.5 - q[2] * w.sy;
          h.o.setPosition(h.x, h.y).setScale(UNIT * (hot.length > 1 ? 0.75 : 1) * (0.35 + 0.95 * u) * (1 + 0.12 * Math.sin(T.t / 28))).setAlpha(Math.min(1, u * 1.6));
        }
        for (const b of bits) { const k = (T.t - b.at) / 260; b.o.setPosition(b.h.x + Math.cos(b.a) * 44 * (1 - k), b.h.y + Math.sin(b.a) * 34 * (1 - k)).setAlpha(k > 0 && k < 1 ? k : 0); }
      };
      put(); const tw = sc.tweens.add({ targets: T, t: ms, duration: ms, onUpdate: put });
      return () => { tw.stop(); hot.forEach((h) => h.o.destroy()); bits.forEach((b) => b.o.destroy()); };
    }
    // ค่าระหว่างจุดของตาราง [ms, ...]
    function lerp(P, t) { let i = 1; while (i < P.length - 1 && P[i][0] < t) i++; const a = P[i - 1], b = P[i], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); }
    const maul = (set, w) => { if (GRIP[set]) play(set, "maul" + w.dir, w.x, w.y, 30, 2).setDepth(w.d + (DIR[w.dir][1] < 0 ? -1 : 1)); };
    const rake = (kind, w) => play("mob", kind + "_t" + w.dir, w.x, w.y, 30, 2).setDepth(w.d + (DIR[w.dir][1] < 0 ? -1 : 1));
    // ดาวเพดานลงสีค่อยๆ ปรากฏบนพื้นใต้เนื้อแดงของวงเตือน
    function omen(set, name, x, y, k, ms) { const o = pic(set, name, x, y, k).setDepth(GROUND + 0.1).setAlpha(0); sc.tweens.add({ targets: o, alpha: 0.85, duration: ms, ease: "Quad.easeIn" }); return o; }
    // ดาวเพดานหลังฟาด: เนื้อสีหลุดก่อน ร่องในดินค้างต่อ
    const inlaid = ([set, name], x, y, k, hold, gone, tint) => { fade(pic(set, name + "_0", x, y, k).setDepth(GROUND), gone, hold); fade(pic(set, name + "_1", x, y, k).setTint(tint || 0xffffff).setDepth(GROUND + 0.1), gone * 0.67, hold * 0.72); };
    // โครงของทุกท่า: ลายขึ้นในวง ถ่านรวมที่อาวุธ → ฟาดตามทางอาวุธจริงแล้ว blow(บอสตอนนี้, กลางวง, ขอบที่โดนจริง, ขนาดลายที่พอดีวง) · seal = [แผ่น, ชื่อลาย, รัศมีของลาย]
    const move = (set, seal, blow, late) => (who, to, R, ms) => {
      const rim = R * TILE * 0.9, k = rim / seal[2], w0 = who(), rune = omen(seal[0], seal[1] + "_1", to.x, to.y, k, ms), hush = gather(set, who, ms); soot(to, w0.x, w0.y + 2, 1, w0.d - 1);
      const stop = () => { hush(); rune.destroy(); };
      return { stop, strike() { stop(); const w = who(); maul(set, w); wait(late || 48, () => { inlaid(seal, to.x, to.y, k, 860, 780); blow(w, to, rim, k); }); } };
    };
    // ของที่ผุดจากพื้นทีละชิ้น ค้างแล้วจมกลับ · list = [{x, y, d, k, i: แบบ, flip, at: ms}]
    function erupt(set, name, list, hold, foot) {
      const T = { t: 0 }, end = hold + 460 + Math.max(...list.map((q) => q.at));
      for (const q of list) q.o = pic(set, name + "_" + q.i, q.x, q.y, q.k).setOrigin(0.5, foot || 0.5).setFlipX(!!q.flip).setDepth(q.d).setVisible(false);
      sc.tweens.add({ targets: T, t: end, duration: end, onUpdate: () => list.forEach((q) => {
        const u = (T.t - q.at) / 110; if (u <= 0) return;
        const e = u < 1 ? 1 - (1 - u) ** 3 * (1 - 1.6 * u) : 1, out = Math.max(0, (T.t - hold - q.at) / 260);
        q.o.setVisible(out < 1).setScale(UNIT * q.k, UNIT * q.k * Math.max(0.05, e * (1 - out * out * 0.85))).setAlpha(Math.min(1, (1 - out) * 2.2));
      }), onComplete: () => list.forEach((q) => q.o.destroy()) });
    }
    // จุดรอบกลางวงที่ระยะ r (หน่วยพื้น): ข้างหน้าเล็กลงไม่บังตัวละคร
    const spot = (to, a, r) => { const x = to.x + Math.cos(a) * r, dy = Math.sin(a) * r * 0.5; return { x, y: to.y + dy, d: to.d + dy, k: dy > 5 ? 0.7 : 0.95, flip: Math.cos(a) < 0 }; };
    const around = (n, a0, fn) => Array.from({ length: n }, (_, i) => fn(a0 + (i / n) * Math.PI * 2, i, i / n));
    const boulders = (x, y, d, n, r, h, ms, tint) => { if (!lite()) fling(Array.from({ length: n }, (_, i) => ({ o: pic("hit", "rock_" + (i % 6), x, y, 0.85).setTint(tint || 0xe08a6c).setDepth(d), a: (i / n) * Math.PI * 2 + Math.random() * 0.5, r: r * (0.6 + Math.random() * 0.5), h: h * (0.7 + Math.random() * 0.6), spin: (Math.random() - 0.5) * 9 })), x, y, ms); };
    const shock = (to, rim) => play("foe", "shock", to.x, to.y, 58, rim / 84).setDepth(GROUND + 0.2);
    // ภาพมองจากบนหมุนรอบบอสบนระนาบพื้น · turns = รอบ, size = ขนาดเริ่ม → จบ
    function whirl(set, name, to, k, a0, turns, ms, o) {
      const im = pic(set, name, 0, 0, 2 * k), T = { t: 0 }, c = squash(im, to.x, to.y, a0, GROUND + 0.4), q = o || {}, s0 = q.from || 1; if (q.tint) im.setTint(q.tint);
      sc.tweens.add({ targets: T, t: 1, duration: ms, onUpdate: () => { im.rotation = a0 + Math.PI * 2 * turns * (1 - (1 - T.t) ** 1.7); if (s0 !== 1) im.setScale(UNIT * 2 * k * (s0 + (1 - s0) * Math.min(1, T.t * 3))); c.setAlpha(Math.min(1, T.t * 9, (1 - T.t) * (q.gone || 3.2))); }, onComplete: () => c.destroy() });
      return im;
    }
    // ฝุ่นและเศษหินไล่ตามหัวคลื่นรอบขอบวง
    const chase = (to, rim, a0, ms, tint) => around(lite() ? 3 : 8, a0, (a, i, q) => { const p = spot(to, a, rim * 0.84); wait(ms * (1 - (1 - q) ** 0.6), () => { soot(to, p.x, p.y + 3, 0.95, p.d); boulders(p.x, p.y, p.d + 1, 2, 24, 30, 460, tint); }); });
    // ขนปีกปลิวออกจากกลางวง
    const plumes = (set, to, n, r, h, tint) => { if (!lite()) fling(Array.from({ length: n }, (_, i) => { const o = pic(set, "plume_" + (i % 2), to.x, to.y, 0.9).setDepth(to.d + 2); if (tint) o.setTint(tint); return { o, a: (i + Math.random()) / n * Math.PI * 2, r: r * (0.6 + Math.random() * 0.4), h: h * (0.5 + Math.random()), spin: (Math.random() - 0.5) * 8 }; }), to.x, to.y - 10, 820); };
    // ผลึก/มือ/อาวุธผุดในวงทุบ: ชิ้นใหญ่กลางวงค่อนไปหลัง ที่เหลือล้อม
    function grove(set, name, kinds, to, rim, n, tint) {
      const m = lite() ? Math.ceil(n / 2) : n, list = [{ x: to.x - 4, y: to.y - 12, d: to.d - 12, k: 1.15, i: 0, at: 0 }, ...around(m, 0.5, (a, i) => ({ ...spot(to, a, rim * (i % 2 ? 0.72 : 0.56)), i: (i * 2 + 1) % kinds, at: 30 + 22 * i }))];
      erupt(set, name, list, 520); if (tint) list.forEach((q) => q.o.setTint(tint));
      if (!lite()) for (const q of list) if (q.i % 2) wait(q.at + 30, () => soot(to, q.x, q.y + 3, 0.9, q.d + 1));
    }
    // ร่างหินทวารบาลของบอส: องค์ใหญ่ผุดหลังวงเยื้องไปฝั่งตรงข้ามตัวบอส ไม่บังทั้งบอสและผู้เล่น
    function guard(set, w, to, rim, tint) {
      const s = to.x < w.x ? -1 : 1, x = to.x + s * rim * 0.78, y = to.y - rim * 0.26, q = { x, y, d: to.d - rim * 0.26, k: 1.5, i: 0, flip: s > 0, at: 0 };
      erupt(set, "guard", [q], 760, FOOT); if (tint) q.o.setTint(tint); soot(to, x - 22, y + 2, 1.3, q.d + 1); soot(to, x + 22, y + 2, 1.3, q.d + 1);
    }
    // องค์เล็กล้อมขอบวง หันหน้าออก ผุดไล่ตามหัวคลื่น (ทิศ 3 4 5 = พลิก 1 0 7)
    function wardens(set, to, rim, a0, n, ms, tint) {
      const list = around(lite() ? 4 : n, a0, (a, i, q) => { const d = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8, flip = d > 2 && d < 6, p = spot(to, a, rim * 0.8); return { ...p, k: p.k * 1.7, i: flip ? (12 - d) % 8 : d, flip, at: ms * (1 - (1 - q) ** 0.6) }; });
      erupt(set, "warden", list, 640, FOOT); if (tint) list.forEach((q) => q.o.setTint(tint));
    }
    // แขนควันพุ่งออกแปดทิศแล้วลากกลับ
    function reach(to, k, n, off, tint) {
      const T = { t: 0 }, list = around(n, off, (a) => { const im = pic("boss_north", "arm_0", 0, 0, 2 * k); if (tint) im.setTint(tint); return { im, c: squash(im, to.x, to.y, a, GROUND + 0.6) }; });
      sc.tweens.add({ targets: T, t: 760, duration: 760, onUpdate: () => { const t = T.t, i = t < 180 ? Math.floor(t / 45) : t < 360 ? 4 : Math.max(0, 4 - Math.floor((t - 360) / 85)); for (const q of list) { q.im.setFrame("arm_" + i); q.c.setAlpha(Math.min(1, (760 - t) / 170)); } }, onComplete: () => list.forEach((q) => q.c.destroy()) });
    }
    const RIME = 0x9fd4ee, FIRE = 0xff7a2a, FOE = {
      // ท่ากลางของบอสทุกตัวที่ไม่มีท่าของตัวเอง
      foe: {
        slam: move("foe", ["foe", "quake", 80], (w, to, rim) => { glow(to.x, to.y, 1.5, 0.3, 420, 60, RED); shock(to, rim); soot(to, to.x, to.y + 4, 1.3, to.d + 1); around(lite() ? 0 : 4, 0.6, (a, i) => { const p = spot(to, a, rim * 0.7); wait(40 + 16 * i, () => soot(to, p.x, p.y + 3, 1, p.d)); }); boulders(to.x, to.y, to.d + 2, 8, rim, 46, 700); }),
        // กวาดล้างไพรี: คลื่นคมแดงดำวิ่งครบรอบตัว ครูดพื้นเป็นร่องวน
        sweep: reaping("foe"),
        hit: jab("foe", 60),
      },
      boss_badlands: {
        // ยักษาผ่าผา: หน้ายักษ์คุขึ้นในวง กระบองจามลง ผาแยกจากบอสผ่านกลางวง แผ่นผาผุดสองข้างรอยแยก
        slam: move("boss_badlands", ["boss_badlands", "yak", 81.45], (w, to, rim) => {
          const { cx, cy, far } = aimed(w, to, w.dir), a = Math.atan2(cy, cx), end = far + rim - 4, from = Math.max(26, end - 180), ln = end - from, mx = w.x + cx * (from + ln / 2), my = w.y + cy * (from + ln / 2) * 0.5;
          for (const [n, d, hot, gone, late] of [["rent_0", 0.3, 1, 700, 950], ["rent_1", 3, 1, 620, 380]]) { const o = squash(pic("boss_badlands", n, 0, 0, 1).setScale(UNIT * ln / 176, UNIT), mx, my, a, GROUND + d).setAlpha(hot); if (d === 3) o.list[0].setBlendMode(ADD); fade(o, gone, late); }
          glow(to.x, to.y, 1.5, 0.15, 420, 60, RED); shock(to, rim);
          const n = lite() ? 4 : 8, list = [];
          for (let i = 0; i < n; i++) {
            const s = i % 2 ? 1 : -1, u = (i + 0.6) / n, along = from + 14 + (ln - 30) * u, off = s * (24 + 18 * Math.sin(u * Math.PI) + (i * 5) % 7), x = w.x + cx * along - cy * off, dy = (cy * along + cx * off) * 0.5, y = w.y + dy;
            list.push({ x, y, d: to.d + y - to.y, k: y > to.y + 5 ? 0.72 : 0.95 + 0.12 * (i % 3), i: (i * 3) % 4, flip: -cy * s < 0, at: 24 * i });
          }
          erupt("boss_badlands", "cliff", list, 560); guard("boss_badlands", w, to, rim);
          if (!lite()) for (const q of [list[1], list[4], list[7]]) wait(q.at + 30, () => soot(to, q.x, q.y + 3, 1, q.d + 1));
          boulders(to.x, to.y, to.d + 2, 7, rim, 46, 700);
        }),
        sweep: reaping("boss_badlands", (w, to, rim) => wardens("boss_badlands", to, rim, w.dir * Math.PI / 4 + 0.3, 5, 300)), hit: jab("boss_badlands", 66),
      },
      boss_snow: {
        slam: move("boss_snow", ["boss_snow", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.5, 0.17, 460, 60, RIME); shock(to, rim); grove("boss_snow", "rime", 4, to, rim, 6); guard("boss_snow", w, to, rim); boulders(to.x, to.y, to.d + 2, 7, rim, 46, 700, RIME); }),
        // กระบองล้างทัพ: คลื่นคมน้ำแข็งนำ ผลึกผุดไล่ตามหัวกระบองรอบตัว
        sweep: move("boss_snow", ["boss_snow", "ring", 122], (w, to, rim, k) => {
          const a0 = w.dir * Math.PI / 4, n = lite() ? 6 : 12; glow(to.x, to.y, 2.3, 0.2, 480, 60, RIME); whirl("boss_snow", "reap_0", to, k, a0, 1.15, 420); chase(to, rim, a0, 300, RIME); shock(to, rim);
          erupt("boss_snow", "rime", around(n, a0 + 0.2, (a, i, q) => ({ ...spot(to, a, rim * (i % 2 ? 0.62 : 0.86)), i: i % 4, at: 320 * (1 - (1 - q) ** 0.6) })), 460); wardens("boss_snow", to, rim * 0.72, a0 + 0.5, 4, 320);
        }),
        hit: jab("boss_snow", 66, (p) => erupt("boss_snow", "rime", [{ ...p, k: 0.62, i: 2, at: 0 }], 200)),
      },
      boss_desert: {
        slam: move("boss_desert", ["boss_desert", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.5, 0.15, 420, 60, FIRE); shock(to, rim); soot(to, to.x, to.y + 4, 1.4, to.d + 1); plumes("boss_desert", to, 9, rim, 52); guard("boss_desert", w, to, rim); boulders(to.x, to.y, to.d + 2, 5, rim, 38, 640, 0xe8b070); }),
        // ปีกทองกวาดฟ้า: ปีกสองข้างกวาดรอบตัว ทรายฟุ้งตาม
        sweep: move("boss_desert", ["boss_desert", "ring", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; glow(to.x, to.y, 2.3, 0.2, 480, 60, FIRE); for (const s of [0, Math.PI]) { whirl("boss_desert", "wing_0", to, k, a0 + s, 0.72, 520, { from: 0.55 }); chase(to, rim, a0 + s, 340, 0xe8b070); } shock(to, rim); plumes("boss_desert", to, 12, rim, 60); wardens("boss_desert", to, rim, a0 + 0.4, 5, 340); }),
        hit: jab("boss_desert", 72),
      },
      boss_north: {
        slam: move("boss_north", ["boss_north", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.4, 0.15, 460, 60, 0x4fd0a8); shock(to, rim); grove("boss_north", "hand", 4, to, rim, 6); guard("boss_north", w, to, rim); }),
        // กรยาวคว้าวิญญาณ: แขนควันแปดแขนพุ่งออกแล้วลากกลับ ดวงวิญญาณถูกดูดเข้าหาตัว
        sweep: move("boss_north", ["boss_north", "ring", 122], (w, to, rim, k) => {
          glow(to.x, to.y, 2.2, 0.17, 520, 160, 0x4fd0a8); reach(to, k, 8, Math.PI / 8); wait(120, () => { shock(to, rim); chase(to, rim, 0, 10, 0x8fb8a8); }); wardens("boss_north", to, rim, Math.PI / 4, 4, 120);
          if (!lite()) wait(340, () => around(8, 0.4, (a) => { const o = pic("hit", "spark_0", to.x + Math.cos(a) * rim * 0.9, to.y + Math.sin(a) * rim * 0.45 - 8, 1.6).setTint(0x7cf0c8).setBlendMode(ADD).setDepth(FLASH); sc.tweens.add({ targets: o, x: to.x, y: to.y - 50, alpha: 0.2, duration: 340, ease: "Quad.easeIn", onComplete: () => o.destroy() }); }));
        }),
        hit: jab("boss_north", 62),
      },
      boss_swamp: {
        slam: move("boss_swamp", ["boss_swamp", "seal", 80], (w, to, rim, k) => { glow(to.x, to.y, 1.4, 0.16, 460, 60, 0x3fc0a8); guard("boss_swamp", w, to, rim); fountain(to, rim, 6); boulders(to.x, to.y, to.d + 2, 5, rim, 40, 640, 0x78c8b8); play("boss_swamp", "wave", to.x, to.y, 58, 2 * k * 80 / 122).setDepth(GROUND + 0.4); }),
        // ขนดหางนาคราช: หางมีเกล็ดฟาดรอบตัว คลื่นน้ำวิ่งออก
        sweep: move("boss_swamp", ["boss_swamp", "ring", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; glow(to.x, to.y, 2.2, 0.17, 520, 60, 0x3fc0a8); play("boss_swamp", "wave", to.x, to.y, 70, 2 * k).setDepth(GROUND + 0.3); whirl("boss_swamp", "coil_0", to, k, a0, 1.1, 640, { gone: 5 }); chase(to, rim, a0, 420, 0x78c8b8); wardens("boss_swamp", to, rim, a0 + 0.3, 5, 430); around(lite() ? 4 : 9, a0, (a, i, q) => { const p = spot(to, a, rim * 0.78); wait(430 * (1 - (1 - q) ** 0.6), () => play("boss_swamp", "jet", p.x, p.y, 62, p.k * 1.1).setDepth(p.d)); }); }),
        hit: jab("boss_swamp", 46, (p) => play("boss_swamp", "jet", p.x, p.y, 50, 0.7).setDepth(p.d + 1)),
      },
      boss_volcano: {
        // ราชสีห์ตะปบเพลิง: รอยเล็บสี่เส้นไหม้ เปลวกนกลุกกลางวงแล้วไล่รอบขอบ
        slam: move("boss_volcano", ["boss_volcano", "seal", 80], (w, to, rim, k) => {
          glow(to.x, to.y, 1.9, 0.25, 700, 160, FIRE); shock(to, rim); play("boss_volcano", "wave", to.x, to.y, 58, 2 * k * 80 / 122).setDepth(GROUND + 0.4);
          play("boss_volcano", "fury", to.x, to.y - 10, 92, 1.2).setDepth(to.d - 10); guard("boss_volcano", w, to, rim); around(lite() ? 4 : 8, 0.4, (a, i) => { const p = spot(to, a, rim * 0.74); wait(50 + 26 * i, () => play("boss_volcano", "jet", p.x, p.y, 84, p.k * 1.05).setDepth(p.d)); });
          boulders(to.x, to.y, to.d + 2, 8, rim, 56, 760, 0xd8805c); chips(to.x, to.y, 8, rim, 60, 760, FLASH);
        }),
        sweep: move("boss_volcano", ["boss_volcano", "ring", 122], (w, to, rim, k) => { glow(to.x, to.y, 2.3, 0.2, 560, 60, FIRE); shock(to, rim); play("boss_volcano", "wave", to.x, to.y, 66, 2 * k).setDepth(GROUND + 0.4); wait(130, () => play("boss_volcano", "wave", to.x, to.y, 60, 1.6 * k).setDepth(GROUND + 0.4)); around(lite() ? 4 : 8, 0.2, (a) => { const p = spot(to, a, rim * 0.82); wait(230, () => play("boss_volcano", "jet", p.x, p.y, 62, p.k * 0.8).setDepth(p.d)); }); chase(to, rim, 0, 10, 0xd8805c); wardens("boss_volcano", to, rim, 0.4, 5, 160); }),
        hit: jab("boss_volcano", 46, (p) => play("boss_volcano", "jet", p.x, p.y, 50, 0.66).setDepth(p.d + 1)),
      },
      boss_frost: {
        slam: move("boss_frost", ["boss_frost", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.5, 0.17, 460, 60, RIME); shock(to, rim); grove("boss_frost", "floe", 4, to, rim, 6); guard("boss_frost", w, to, rim); boulders(to.x, to.y, to.d + 2, 6, rim, 42, 680, RIME); }),
        // หางมกรพลิกสมุทร: ครีบหางฟาดนำ คลื่นยกตัววิ่งออกสองชั้น แล้วแข็งเป็นครีบน้ำแข็งรอบขอบ
        sweep: move("boss_frost", ["boss_frost", "ring", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; glow(to.x, to.y, 2.3, 0.2, 560, 60, 0x4fb8e8); whirl("boss_frost", "reap_0", to, k, a0, 1.1, 440); play("boss_frost", "wave", to.x, to.y, 64, 2 * k).setDepth(GROUND + 0.3); wait(150, () => play("boss_frost", "wave", to.x, to.y, 62, 1.7 * k).setDepth(GROUND + 0.3)); chase(to, rim, a0, 320, RIME); wardens("boss_frost", to, rim, a0 + 0.55, 5, 380); erupt("boss_frost", "floe", around(lite() ? 5 : 11, a0 + 0.3, (a, i, q) => { const p = spot(to, a, rim * 0.84); return { ...p, k: p.k * 0.95, flip: Math.sin(a) > 0, i: i % 4, at: 60 + 330 * (1 - (1 - q) ** 0.6) }; }), 420); }),
        hit: jab("boss_frost", 56, (p) => erupt("boss_frost", "floe", [{ ...p, k: 0.7, i: 3, at: 0 }], 200)),
      },
      boss_wastes: {
        slam: move("boss_wastes", ["boss_wastes", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.4, 0.14, 420, 60, 0xb098e8); shock(to, rim); soot(to, to.x, to.y + 4, 1.4, to.d + 1); plumes("boss_wastes", to, 9, rim, 56); guard("boss_wastes", w, to, rim); boulders(to.x, to.y, to.d + 2, 6, rim, 42, 660); }),
        // ปีกอสูรพัดกัลป์: ปีกใหญ่สามปีกหมุนเป็นลมหมุน
        sweep: gale("boss_wastes", "boss_wastes"), hit: jab("boss_wastes", 62),
      },
      boss_abyss: {
        slam: move("boss_abyss", ["boss_abyss", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.5, 0.17, 520, 160, 0x96386e); shock(to, rim); whirl("boss_abyss", "chak_0", to, 0.58 * rim / 36, 0, 3.2, 560, { from: 0.4 }).parentContainer.setDepth(GROUND + 0.7); guard("boss_abyss", w, to, rim); boulders(to.x, to.y, to.d + 2, 6, rim, 42, 660, 0x9a80c8); if (!lite()) for (let i = 0; i < 5; i++) wait(60 * i, () => { const p = spot(to, i * 2.5, rim * 0.6); play("hit", "hit", p.x, p.y, 34, 0.5).setBlendMode(ADD).setDepth(FLASH); }); }),
        // บาดาลกลืนภพ: พื้นเปิดเป็นวังวนดำ ร่างเงาฟันออกสี่ทิศ จักรวิ่งรอบขอบ
        sweep: move("boss_abyss", ["boss_abyss", "ring", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; engulf(to, rim, k); whirl("boss_abyss", "reap_0", to, k, a0, 1.3, 480); orbit(to, rim * 0.8, a0, 3, 560); wardens("boss_abyss", to, rim * 0.74, a0 + Math.PI / 4, 4, 200); chase(to, rim, a0, 340, 0x9a80c8); }),
        hit: jab("boss_abyss", 84),
      },
      // สุสานทวงชีพ: มือผุดจากหลุมสองวง
      d1: { slam: move("d1", ["boss_north", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.7, 0.21, 620, 120, 0x4fd0a8); shock(to, rim); reach(to, rim / 122, 6, 0.3); grove("boss_north", "hand", 4, to, rim, 9); guard("boss_north", w, to, rim); boulders(to.x, to.y, to.d + 2, 7, rim, 46, 700, 0x9aa8a0); }) },
      // คลังศาสตราถล่ม: ศาสตราปักลงรอบวงจากข้างบน
      d2: { slam: move("d2", ["foe", "quake", 80], (w, to, rim) => { glow(to.x, to.y, 1.6, 0.18, 480, 60, RED); shock(to, rim); rain(to, rim, lite() ? 5 : 10); boulders(to.x, to.y, to.d + 2, 8, rim, 50, 720, 0x9a8f96); }) },
      c1: { sweep: gale("c1", "boss_wastes", 0x9ff0ff) },
      c2: { slam: move("c2", ["boss_snow", "seal", 80], (w, to, rim) => { glow(to.x, to.y, 1.9, 0.22, 620, 120, 0xc08cff); shock(to, rim); grove("boss_snow", "rime", 4, to, rim, 9, 0xe0b0ff); guard("boss_snow", w, to, rim, 0xe0b0ff); boulders(to.x, to.y, to.d + 2, 9, rim, 56, 760, 0xc8a0f0); }) },
      // เงาทรราชครอบโลก: วังวนเงาครอบทั้งวง
      d3: { slam: move("d3", ["boss_abyss", "seal", 80], (w, to, rim) => { engulf(to, rim, rim / 122); shock(to, rim); guard("boss_abyss", w, to, rim); orbit(to, rim * 0.78, 0, 3, 520); boulders(to.x, to.y, to.d + 2, 7, rim, 50, 720, 0x9a80c8); }) },
    };
    function reaping(set, extra) { return move(set, ["foe", "score", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; glow(to.x, to.y, 2.2, 0.36, 420, 60, RED); whirl("foe", "reap_0", to, k, a0, 1.15, 400); chase(to, rim, a0, 300); shock(to, rim); if (extra) extra(w, to, rim); }); }
    // น้ำพุ่งในวง
    function fountain(to, rim, n) { play("boss_swamp", "jet", to.x, to.y - 4, 66, 1.5).setDepth(to.d - 6); around(lite() ? 3 : n, 0.5, (a, i) => { const p = spot(to, a, rim * 0.66); wait(30 + 24 * i, () => play("boss_swamp", "jet", p.x, p.y, 62, p.k).setDepth(p.d)); }); }
    function gale(key, set, tint) { return move(key, [set, "ring", 122], (w, to, rim, k) => { const a0 = w.dir * Math.PI / 4; glow(to.x, to.y, 2.3, 0.18, 520, 60, tint || 0xa070c8); for (let i = 0; i < 3; i++) whirl(set, "wing_0", to, k, a0 + i * Math.PI * 2 / 3, 1.05, 600, { from: 0.5, tint }); chase(to, rim, a0, 380, tint); shock(to, rim); plumes(set, to, 14, rim, 64, tint); wardens(set, to, rim, a0 + 0.5, 5, 380, tint); }); }
    // วังวนดำหมุนดูดเข้า เศษแสงไหลเข้ากลาง
    function engulf(to, rim, k) { glow(to.x, to.y, 2.2, 0.36, 620, 200, 0x96386e); whirl("boss_abyss", "maw_0", to, k, 0, -0.9, 860, { from: 0.35, gone: 2.6 }).parentContainer.setDepth(GROUND + 0.25); if (!lite()) around(9, 0, (a, i) => wait(i * 30, () => { const o = pic("hit", "spark_0", to.x + Math.cos(a) * rim, to.y + Math.sin(a) * rim * 0.5, 1.3).setTint(0xe89a80).setBlendMode(ADD).setDepth(FLASH); sc.tweens.add({ targets: o, x: to.x, y: to.y, alpha: 0, duration: 420, ease: "Quad.easeIn", onComplete: () => o.destroy() }); })); }
    // จักรวิ่งวนรอบขอบ เอียงตามพื้น ลอยเหนือพื้นเล็กน้อย
    function orbit(to, r, a0, n, ms) { const T = { t: 0 }, list = around(n, a0, (a) => ({ a, c: squash(pic("boss_abyss", "chak_0", 0, 0, 0.9), to.x, to.y, 0, to.d) })); sc.tweens.add({ targets: T, t: 1, duration: ms, onUpdate: () => list.forEach((q) => { const p = spot(to, q.a + T.t * 5, r); q.c.setPosition(p.x, p.y - 14).setDepth(p.d).setAlpha(Math.min(1, T.t * 8, (1 - T.t) * 4)); q.c.list[0].rotation = T.t * 26; }), onComplete: () => list.forEach((q) => q.c.destroy()) }); }
    // ศาสตราตกปักพื้นรอบวง ค้างแล้วจาง
    function rain(to, rim, n) { around(n, 0.3, (a, i) => { const p = spot(to, a, rim * (i % 2 ? 0.46 : 0.8)), o = pic("foe", "blade_" + (i % 3), p.x, p.y - 190, p.k * 1.35).setFlipX(p.flip).setDepth(p.d).setAlpha(0); sc.tweens.add({ targets: o, y: p.y, alpha: 1, delay: i * 26, duration: 110, ease: "Quad.easeIn", onComplete: () => { soot(to, p.x, p.y + 3, 0.7, p.d + 1); mark("dent", p.x, p.y, 0.5, 260, 0.9, "foe", 420); fade(o, 300, 560); } }); }); }
    // ตีธรรมดา: อาวุธถึงพื้นหน้าเท้าที่ ~0.26 วิ · far = ระยะที่อาวุธลงจริง
    function jab(set, far, extra) {
      return (who) => {
        wait(200, () => { const w = who(); if (w) maul(set, w); });
        wait(258, () => {
          const w = who(); if (!w) return;
          const v = DIR[w.dir], p = { x: w.x + v[0] * far, y: w.y + v[1] * far * 0.5, d: w.d + v[1] * far * 0.5 };
          mark("dent", p.x, p.y, 0.9, 260, 0.8, "foe", 420); soot(w, p.x, p.y + 3, 0.8, p.d + 1); boulders(p.x, p.y, p.d + 2, 3, 26, 18, 380); if (extra) extra(p);
        });
      };
    }
    const spirit = (name, k) => pic("knight", name, 0, 0, k).setOrigin(0.5, FOOT);

    // ---------- ฤๅษี ----------
    // ตำแหน่งผลึกหัวคทา ณ เวลา ms ของท่า เทียบกับเท้า
    function tipAt(id, dir, t) {
      const P = TIP[id], v = DIR[dir]; let i = 1; while (i < P.length - 1 && P[i][0] < t) i++;
      const a = P[i - 1], b = P[i], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), m = (j) => a[j] + (b[j] - a[j]) * u, f = m(1), r = m(2);
      return { x: v[0] * f - v[1] * r, y: (v[1] * f + v[0] * r) * 0.5 - m(3) };
    }
    // แสงวาบเกาะผลึกหัวคทาไปตลอดท่า
    function gleam(id, dir, ms, tint, k) {
      const o = pic("mage", "glint_0", 0, 0).setTint(tint).setBlendMode(ADD), f = { o, x: 0, y: 0, d: 2 }, p = { t: 0 }; live.push(f);
      const put = () => { const q = tipAt(id, dir, p.t), u = p.t / ms; f.x = q.x; f.y = q.y; o.setScale(UNIT * k * (0.35 + 0.65 * u) * (1 + 0.14 * Math.sin(p.t / 26))).setAlpha(Math.min(1, u * 3, (1 - u) * 6)); };
      put(); step(); sc.tweens.add({ targets: p, t: ms, duration: ms, onUpdate: put, onComplete: () => o.destroy() });
    }
    // กองไฟบนพื้น: ฐานอยู่ที่ (x, y) ความลึกตามจุดที่ไฟยืน
    const fire = (name, x, y, ms, k, d) => play("mage", name, x, y, ms, k).setDepth(d).setFlipX(Math.random() < 0.5);

    // ---------- พรานไพร ----------
    const JADE = 0x7dffb0;
    const nock = (id, dir) => { const p = at(), v = DIR[dir], n = NOCK[id]; return { x: p.x + v[0] * n[0] - v[1] * n[1], y: p.y + (v[1] * n[0] + v[0] * n[1]) * 0.5 - n[2] }; };
    const ring = (x, y, a, k, d) => play("archer", "ring", x, y, 38, k).setRotation(a).setDepth(d);
    // ลูกศรตกหนึ่งดอก: พุ่งเฉียงจากฝั่งผู้ยิง ปักคาพื้นพร้อมหลุมกับเงา (เก็บใน stuck ให้ผู้เรียกลบพร้อมกัน) · side = 1 มาจากซ้าย -1 มาจากขวา
    function drop(x, y, d, side, i, stuck) {
      const ux = 0.48 * side, L = 230, o = pic("archer", "fall_0", x - ux * L, y - 0.88 * L, 0.9).setOrigin(0.97, 0.5).setRotation(Math.atan2(0.88, ux)).setDepth(FALL);
      sc.tweens.add({ targets: o, x, y, duration: 120, onComplete: () => {
        o.destroy();
        stuck.push(pic("archer", "pock_0", x, y, 0.9).setDepth(GROUND + 0.2), pic("archer", "stick_" + (i % 3), x, y, 0.95).setFlipX(side < 0).setDepth(d));
        play("archer", "splash", x, y, 44, 0.95).setDepth(d + 1);
      } });
    }

    // ---------- จารชน ----------
    const LILAC = 0x9a7dff;
    // ร่างเงาของจารชน (ภาพ ph_maya จาก phantoms.py) หันทิศ d · pose 0 = แทง 1 = ร่ายรำ 2 = ย่อตัวก่อนพุ่ง · ทิศ 3 4 5 = พลิกทิศ 1 0 7
    function twin(x, y, depth, alpha, d, pose) {
      const flip = d > 2 && d < 6;
      return pic("rogue", `ph_maya_${flip ? (12 - d) % 8 : d}_${pose}`, x, y, 1).setFlipX(flip).setAlpha(alpha).setDepth(depth);
    }
    const toward = (x, y) => ((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 8) + 8) % 8;
    // ที่ยืนของร่างเงาสองร่างรอบเป้า: เลือกคู่ที่บังตัวผู้เล่น (ยืนฝั่ง -c) และเป้าน้อยที่สุด
    function flank(cx, cy, R) {
      const hide = (x, y, ox, oy, w) => Math.max(0, w - Math.abs(x - ox)) * Math.max(0, 54 - Math.abs(y - oy)) * (y > oy ? 1 : 0.35);
      const spots = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, x = Math.cos(a), y = Math.sin(a); return { x, y, bad: 6 * hide(x * R * 0.75, y * R * 0.375, -cx * 34, -cy * 17, 74) + hide(x * R, y * R / 2, 0, 0, 44) }; });
      let best = null;
      for (const p of spots) for (const q of spots) { const dot = p.x * q.x + p.y * q.y, v = p.bad + q.bad + 300 * Math.max(0, dot + 0.6) + 2 * hide(p.x * R, p.y * R / 2, q.x * R, q.y * R / 2, 60); if (!best || v < best.v - 1) best = { v, two: [p, q] }; }
      return best.two;
    }
    // ทางเงาบนพื้น: ร่องคมกริชกับคราบเงาจาก (x0, y0) ยาว len ไปทิศ (cx, cy) บนระนาบพื้น ไล่ออกตามเวลา ms
    function rift(x0, y0, cx, cy, from, len, ms, k, hold) {
      const turn = ((Math.round(Math.atan2(cy, cx) / (Math.PI / 16)) % 16) + 16) % 16, n = Math.max(1, Math.round((len - from) / (60 * k))), cut = [], hot = [];
      for (let i = 0; i <= n; i++) {
        const m = from + (len - from) * i / n, x = x0 + cx * m, y = y0 + cy * m * 0.5;
        const a = pic("rogue", `rift${turn}_0`, x, y, k).setDepth(GROUND).setAlpha(0), b = pic("rogue", `rift${turn}_1`, x, y, k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(0);
        cut.push(a); hot.push(b); wait(ms * i / n, () => { a.setAlpha(1); b.setAlpha(1); });
      }
      for (const [l, dur, late] of [[cut, 520, hold], [hot, 360, hold * 0.35]]) sc.tweens.add({ targets: l, alpha: 0, duration: dur, delay: ms + late, onComplete: () => l.forEach((o) => o.destroy()) });
    }
    const aimed = (p, to, dir) => { const v = DIR[dir], dx = to.x - p.x, dy = (to.y - p.y) * 2, far = Math.hypot(dx, dy); return far > 8 ? { cx: dx / far, cy: dy / far, far } : { cx: v[0], cy: v[1], far: 8 }; };

    return {
      step, has: (set) => has(sc, set),
      // อัคนีผลาญภพ: หัวคทาตักไฟจากพื้นหลังตัว ไฟกนกลุกไล่ไปตามพื้นถึงเป้าแล้วโหมรอบตัวมอน · to = {x, y: จุดบนพื้นใต้เป้า, d: ความลึกของเป้า}
      blaze(dir, to, hit) {
        if (!has(sc, "mage")) return false;
        const p = at(), v = DIR[dir], dx = to.x - p.x, dy = to.y - p.y, far = Math.hypot(dx, dy * 2), n = Math.min(lite() ? 2 : 4, Math.max(1, Math.round(far / 34)));
        follow(play("mage", "scoop" + dir, 0, 0, 34), 0, 0, v[1] < 0 ? -1 : 1);
        dust(p.x - v[0] * 20 - v[1] * 14, p.y - v[1] * 10 + v[0] * 7 + 2, 0.7, p.d - 1);
        for (let i = 0; i < n; i++) {
          const u = (i + 0.75) / (n + 0.6), x = p.x + dx * u, y = p.y + dy * u;
          wait(34 + (hit - 44) * i / n, () => { fire("tongue", x, y, 46, 0.62 + 0.13 * i, p.d + (to.d - p.d) * u + 0.5); glow(x, y, 0.4, 0.34, 420, 60, 0xff7a28); });
        }
        wait(hit, () => {
          mark("burn", to.x, to.y, 1.1, 720, 0.95, "mage"); glow(to.x, to.y, 1.35, 0.46, 560, 160, 0xff7a28);
          fire("pyre", to.x, to.y - 5, 60, 0.95, to.d - BACK);
          for (const [x, y, k, late] of [[-21, 5, 0.6, 0], [20, 6, 0.66, 30], [2, 11, 0.42, 60]]) wait(late, () => fire("tongue", to.x + x, to.y + y, 54, k, to.d + 1));
          chips(to.x, to.y, 7, 46, 30, 620, to.d + 2);
          wait(300, () => dust(to.x, to.y - 20, 1, to.d + 1));
        });
        return true;
      },
      // หอกเหมันต์: หอกยอดปราสาทพุ่งจากหัวคทา พื้นใต้ทางหอกขึ้นน้ำแข็ง ปักแล้วปราสาทผลึกผุดล้อมเป้า ก่อนแตกเป็นเศษ
      lance(dir, to, hit) {
        if (!has(sc, "mage")) return false;
        const p = at(), v = DIR[dir], x0 = p.x + v[0] * 20 - v[1] * 8, y0 = p.y + v[1] * 10 + v[0] * 4 - 42, x1 = to.x, y1 = to.y - 14, a = Math.atan2(y1 - y0, x1 - x0), cold = 0x86cfff;
        const o = pic("mage", "lance", x0, y0, 0.34).setRotation(a).setDepth(Math.max(p.d, to.d) + 2).setAlpha(0.7);
        sc.tweens.add({ targets: o, x: x1 - Math.cos(a) * 20, y: y1 - Math.sin(a) * 20, alpha: 1, scale: UNIT * 0.8, duration: hit, ease: "Quad.easeIn", onComplete: () => o.destroy() });
        dust(p.x, p.y + 2, 0.6, p.d - 1);
        const frost = (x, y, k, hold) => { const f = pic("mage", "frost_0", x, y, k * 0.7).setDepth(GROUND).setAlpha(0.3); sc.tweens.add({ targets: f, scale: UNIT * k, alpha: 1, duration: 110, ease: "Quad.easeOut" }); fade(f, 800, 120 + hold); };
        for (let i = 1; i < 3; i++) wait(hit * (0.3 + i * 0.25), () => frost(p.x + (to.x - p.x) * i / 3, p.y + (to.y - p.y) * i / 3, 0.36, 260));
        wait(hit, () => {
          frost(to.x, to.y, 1.12, 820); glow(to.x, to.y, 1.3, 0.4, 620, 200, cold);
          const e = pic("mage", "frost_1", to.x, to.y, 1.12).setDepth(GROUND + 1).setBlendMode(ADD); fade(e, 700, 120);
          const flash = pic("mage", "glint_0", to.x, y1, 1.15).setTint(0xc8ecff).setBlendMode(ADD).setDepth(FLASH); fade(flash, 200);
          const wall = [["spire_b", -BACK], ["spire_f", BACK * 0.6]].map(([n, d], i) => { const s = pic("mage", n, to.x, to.y).setDepth(to.d + d); s.scaleY = UNIT * 0.1; sc.tweens.add({ targets: s, scaleY: UNIT, duration: 150 + 40 * i, ease: "Back.easeOut" }); return s; });
          const mist = (k, d) => { if (!lite()) play("hit", "dust", to.x, to.y - 4, 90, k).setTint(0xd6efff).setDepth(d); };
          mist(1.1, to.d + 2);
          wait(860, () => {
            wall.forEach((s) => fade(s, 150)); mist(1.3, to.d - 0.5);
            if (lite()) return;
            fling(Array.from({ length: 11 }, (_, i) => ({ o: pic("mage", "shard_" + (i % 4), to.x, to.y, 0.9).setDepth(to.d + 2), a: (i / 11) * Math.PI * 2 + Math.random() * 0.4, r: 26 + Math.random() * 34, h: 18 + Math.random() * 24, spin: (Math.random() - 0.5) * 10 })), to.x, to.y - 6, 520);
          });
        });
        return true;
      },
      // ประกายทิพย์: ชูคทา น้ำทิพย์หยดลงพื้นเป็นระลอก บัวหยกแย้มรอบเท้า กลีบบัวลอยขึ้น
      grace(dir) {
        if (!has(sc, "mage")) return false;
        const p = at(), x = p.x, y = p.y, jade = 0x9cf0a4;
        gleam("m_heal", dir, 640, 0xfff0b0, 0.8); glow(x, y, 1.7, 0.36, 620, 480, jade);
        play("mage", "ripple", x, y, 80, 1).setDepth(GROUND);
        mark("dew", x, y, 1, 760, 0.85, "mage");
        const half = ["lotus_b", "lotus_f"].map((n, i) => { const s = pic("mage", n + "_0", x, y).setDepth(p.d + (i ? 2 : -2)).setAlpha(0); sc.tweens.add({ targets: s, alpha: 0.94, duration: 90 }); return s; });
        for (let k = 1; k < 5; k++) wait(40 + k * 62, () => half.forEach((s, i) => s.scene && s.setFrame((i ? "lotus_f_" : "lotus_b_") + k)));
        half.forEach((s) => fade(s, 320, 760));
        wait(170, () => {
          const q = tipAt("m_heal", dir, 200);
          for (let i = 0; i < (lite() ? 2 : 6); i++) wait(i * 55, () => {
            const a = i * 2.4, r = 12 + i * 4, o = pic("hit", "spark_0", x + q.x, y + q.y, 1).setTint(i % 2 ? jade : 0xffffff).setBlendMode(ADD).setDepth(p.d + 3);
            sc.tweens.add({ targets: o, x: x + Math.cos(a) * r, duration: 240 }); sc.tweens.add({ targets: o, y: y + Math.sin(a) * r * 0.5, duration: 240, ease: "Quad.easeIn", onComplete: () => o.destroy() });
          });
        });
        wait(420, () => play("mage", "ripple", x, y, 84, 1.15).setDepth(GROUND));
        if (!lite()) for (let i = 0; i < 9; i++) wait(200 + i * 45, () => {
          const a0 = i * 2.1, o = pic("mage", "petal_0", x, y, 0.75).setTint([0xffd9e6, 0xfff1c4, 0xc9ffd2][i % 3]).setDepth(p.d + (Math.sin(a0) > 0 ? 3 : -1)), t = { u: 0 };
          sc.tweens.add({ targets: t, u: 1, duration: 760, onUpdate: () => { const a = a0 + t.u * 2.6, r = 36 - 16 * t.u; o.setPosition(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5 - 4 - 58 * t.u).setAlpha(Math.min(1, t.u * 6, (1 - t.u) * 2.4)); o.rotation = a * 1.4; }, onComplete: () => o.destroy() });
        });
        return true;
      },
      // ดาราดับโลกา: เรียกดาวด้วยคทา ลายบัวเรืองขึ้นบนพื้นที่ดาวจะตก เงาดาวเข้มขึ้น ตกแล้วบัวหินไฟบานจากหลุม · k = รัศมีเทียบกับ 2 ช่อง
      star(dir, to, hit, k) {
        if (!has(sc, "mage")) return false;
        const v = DIR[dir], p = at(), S = { t: 0 };
        dust(p.x, p.y + 2, 0.9, p.d - 1, true); gleam("m_meteor", dir, hit - 40, 0xffe09a, 1.15);
        const omen = pic("mage", "lotus_1", to.x, to.y, 1.1 * k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(0), shade = pic("hit", "glow_0", to.x, to.y, 0.3).setTint(0x120808).setDepth(GROUND).setAlpha(0);
        const o = sc.add.sprite(to.x + 90, to.y - 346, "fx_mage", "star_0").setScale(UNIT * 0.8).setDepth(FALL);
        sc.tweens.add({ targets: S, t: 1, duration: hit,
          onUpdate: () => {
            const u = S.t * S.t * S.t, b = UNIT * k;
            o.setPosition(to.x + 90 * (1 - u), to.y - 6 - 340 * (1 - u)).setScale(UNIT * (0.8 + 0.35 * u)); const n = "star_" + (Math.floor(S.t * 11) % 4); if (o.frame.name !== n) o.setFrame(n);
            omen.setAlpha(Math.min(0.5, S.t * 0.6) * (0.85 + 0.15 * Math.sin(S.t * 24))); shade.setAlpha(0.62 * u + 0.12 * S.t).setScale(b * (0.5 + 0.7 * u));
          },
          onComplete: () => { o.destroy(); shade.destroy(); omen.destroy(); } });
        wait(hit - 72, () => follow(play("mage", "doom" + dir, 0, 0, 30), 0, 0, v[1] < 0 ? -1 : 1));
        wait(hit, () => {
          const x = to.x, y = to.y, b = pic("mage", "bloom_0", x, y, 0.95 * k).setDepth(GROUND + 0.5);
          mark("lotus", x, y, 1.1 * k, 1250, 1, "mage"); glow(x, y, 2.6 * k, 0.5, 900, 160, 0xff8a30);
          for (let i = 1; i < 4; i++) wait(i * 66, () => b.setFrame("bloom_" + i)); fade(b, 700, 1000);
          play("mage", "shock", x, y, 58, 1.5 * k).setDepth(GROUND);
          play("hit", "boom", x, y - 8, 44, 1.15).setBlendMode(ADD).setDepth(FLASH);
          fire("pyre", x, y - 4, 66, 1.2, to.d - BACK); dust(x, y + 4, 1.5, to.d + 1, true);
          const ring = lite() ? 3 : 7;
          for (let i = 0; i < ring; i++) { const a = (i / ring) * Math.PI * 2 + 0.4, r = 66 * k; wait(50 + 22 * (i % 4), () => fire("tongue", x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, 56, 0.55 + 0.2 * (i % 2), to.d + Math.sin(a) * r * 0.5)); }
          if (lite()) return;
          for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.9; wait(60 + 20 * i, () => dust(x + Math.cos(a) * 78 * k, y + Math.sin(a) * 39 * k, 1.1, to.d + Math.sin(a) * 39 * k)); }
          fling(Array.from({ length: 8 }, (_, i) => ({ o: pic("hit", "rock_" + (i % 6), x, y, 0.85).setDepth(to.d + 2), a: (i / 8) * Math.PI * 2 + Math.random() * 0.4, r: (52 + Math.random() * 46) * k, h: 30 + Math.random() * 32, spin: (Math.random() - 0.5) * 9 })), x, y, 700);
          chips(x, y, 8, 84 * k, 36, 760, to.d + 2);
        });
        return true;
      },
      // ศรวายุกระหน่ำ: ลูกศรหนึ่งดอกต่อเป้า ลมบิดเป็นเกลียวตามทางศร ถึงเป้าแล้วกลายเป็นลมหมุนกวาดพื้น · leave = ms ที่ปล่อยสาย hit = ms ที่ถึงเป้า
      volley(dir, to, leave, hit, i) {
        if (!has(sc, "archer")) return false;
        if (!i) { const p = at(); dust(p.x, p.y + 2, 0.6, p.d - 1, true); }
        wait(leave, () => {
          const n = nock("a_multi", dir), p0 = at(), gx = to.x - p0.x, gy = (to.y - p0.y) * 2, far = Math.hypot(gx, gy) || 1, y1 = to.y - 17;
          if ((gx * DIR[dir][0] + gy * DIR[dir][1]) / far < 0.5) { n.x = p0.x + gx / far * 17; n.y = p0.y + gy / far * 8.5 - 31; } // เป้าข้างหลัง: ศรอ้อมออกข้างตัวฝั่งเป้า ไม่พุ่งทะลุตัวผู้ยิง
          const dx = to.x - n.x, dy = y1 - n.y, a = Math.atan2(dy, dx), len = Math.hypot(dx, dy), top = Math.max(at().d, to.d) + 2, p = { t: 0 };
          const ar = pic("archer", "arrow", n.x, n.y, 0.8).setRotation(a).setDepth(top + 1), g = pic("archer", "gust_0", n.x, n.y).setOrigin(0.98, 0.5).setRotation(a).setDepth(top);
          const put = () => { const u = Math.min(1, p.t); ar.setPosition(n.x + dx * p.t, n.y + dy * p.t); g.setPosition(n.x + dx * u, n.y + dy * u).setScale(UNIT * Math.max(0.12, (len * u) / 116), UNIT * 0.85); };
          put(); if (!i) ring(n.x, n.y, a, 0.42, top);
          sc.tweens.add({ targets: p, t: 1, duration: Math.max(1, hit - leave), onUpdate: put, onComplete: () => { p.t = 1; put(); sc.tweens.add({ targets: ar, x: ar.x + Math.cos(a) * 16, y: ar.y + Math.sin(a) * 16, alpha: 0, duration: 90, onComplete: () => ar.destroy() }); } });
          strip(g, "gust", 52, true); fade(g, 90, 170);
        });
        wait(hit, () => {
          mark("swirl", to.x, to.y, 0.95, 380, 0.95, "archer", 560); if (!i) glow(to.x, to.y, 0.75, 0.32, 320, 60, JADE);
          play("archer", "gale_b", to.x, to.y, 52, 0.8).setDepth(to.d - BACK); play("archer", "gale_f", to.x, to.y, 52, 0.8).setDepth(to.d + BACK * 0.6);
          if (!i) { chips(to.x, to.y, 4, 34, 26, 460, to.d + 2); dust(to.x, to.y + 3, 0.8, to.d + 1); }
        });
        return true;
      },
      // ศรทะลวงเวหา: แสงรวมที่หัวศร แล้วศรใหญ่หมุนคว้านลมทะลุเป้าไปข้างหลัง พื้นใต้ทางศรถูกไถเป็นร่องตรงแนวจริง
      pierce(dir, to, hit) {
        if (!has(sc, "archer")) return false;
        const p = at(), leave = hit - 40, n = nock("a_power", dir), gx = to.x - p.x, gy = (to.y - p.y) * 2, far = Math.hypot(gx, gy) || 1, cx = gx / far, cy = gy / far;
        const y1 = to.y - 17, dx = to.x - n.x, dy = y1 - n.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, a = Math.atan2(dy, dx), top = Math.max(p.d, to.d) + 2, over = 86;
        dust(p.x - cx * 8, p.y - cy * 4 + 2, 0.9, p.d - 1, true);
        const g = pic("archer", "glint_0", n.x, n.y, 0.4).setTint(0xfff0b0).setBlendMode(ADD).setDepth(FLASH); sc.tweens.add({ targets: g, scale: UNIT * 1.15, duration: leave }); fade(g, 130, leave);
        wait(leave, () => {
          const b = sc.add.sprite(n.x, n.y, "fx_archer", "bolt_0").setOrigin(0.82, 0.5).setRotation(a).setDepth(top + 1), q = { t: 0 };
          ring(n.x, n.y, a, 0.62, top);
          const put = (m) => { b.setPosition(n.x + ux * m, n.y + uy * m).setScale(UNIT * 0.8 * Math.min(1, 0.4 + m / 130)); const f = "bolt_" + (Math.floor(q.t * 9) % 4); if (b.frame.name !== f) b.setFrame(f); };
          put(8); sc.tweens.add({ targets: q, t: 1, duration: hit - leave, onUpdate: () => put(len * q.t), onComplete: () => {
            q.t = 0; sc.tweens.add({ targets: q, t: 1, duration: 170, ease: "Quad.easeOut", onUpdate: () => { put(len + over * q.t); b.setAlpha(Math.min(1, (1 - q.t) * 2)); }, onComplete: () => b.destroy() });
          } });
        });
        const turn = ((Math.round(Math.atan2(cy, cx) / (Math.PI / 16)) % 16) + 16) % 16, end = far + 62;
        wait(leave + 14, () => { // ร่องทั้งแนวใช้ทวีนร่วมกันชุดเดียว
          const cut = [], hot = [];
          for (let m = 34; m < end; m += 37) { const x = p.x + cx * m, y = p.y + cy * m * 0.5; cut.push(pic("archer", `gouge${turn}_0`, x, y, 0.95).setDepth(GROUND)); hot.push(pic("archer", `gouge${turn}_1`, x, y, 0.95).setDepth(GROUND + 1).setBlendMode(ADD)); }
          for (const [l, ms, late] of [[cut, 500, 480], [hot, 340, 130]]) sc.tweens.add({ targets: l, alpha: 0, duration: ms, delay: late, onComplete: () => l.forEach((o) => o.destroy()) });
        });
        wait(hit, () => {
          ring(to.x, y1, a, 1, to.d + 2); glow(to.x, to.y, 0.95, 0.42, 320, 30, JADE);
          chips(to.x + ux * 10, to.y, 4, 72, 26, 560, to.d + 2, Math.atan2(cy, cx), 1.3); dust(to.x + cx * 24, to.y + cy * 12 + 3, 1.1, to.d + 1, true);
          if (!lite()) fling(Array.from({ length: 3 }, (_, i) => ({ o: pic("hit", "rock_" + (i + 1), to.x, to.y, 0.7).setDepth(to.d + 2), a: Math.atan2(cy, cx) + (i - 1) * 0.4, r: 54 + Math.random() * 36, h: 14 + Math.random() * 20, spin: (Math.random() - 0.5) * 9 })), to.x, to.y, 520);
        });
        wait(hit + 55, () => ring(to.x + ux * 44, y1 + uy * 44, a, 0.7, to.d + 2));
        return true;
      },
      // พิรุณพันศร: ศรนำขึ้นฟ้า ลายเมฆฝนเรืองขึ้นบนพื้นที่ศรจะตก ห่าศรสามระลอกปักคาพื้น · k = รัศมีเทียบกับ 2 ช่อง gap = ห่างต่อระลอก
      rain(dir, to, hit, k, gap) {
        if (!has(sc, "archer")) return false;
        const p = at(), leave = 70, side = to.x >= p.x ? 1 : -1, all = gap * 2 + 700;
        dust(p.x, p.y + 2, 0.8, p.d - 1, true);
        wait(leave, () => {
          const n = nock("a_rain", dir), v = DIR[dir], ux = v[0] * 0.42, uy = v[1] * 0.12 - 0.92, a = Math.atan2(uy, ux);
          ring(n.x, n.y, a, 0.5, p.d + 2);
          const o = pic("archer", "fall_0", n.x, n.y).setOrigin(0.8, 0.5).setRotation(a).setDepth(FALL); sc.tweens.add({ targets: o, x: n.x + ux * 420, y: n.y + uy * 420, duration: 190, onComplete: () => o.destroy() });
        });
        const omen = pic("archer", "cloud_1", to.x, to.y, 0.9 * k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(0);
        sc.tweens.add({ targets: omen, alpha: 0.7, scale: UNIT * 1.1 * k, duration: hit, onComplete: () => omen.destroy() });
        wait(hit, () => { mark("cloud", to.x, to.y, 1.1 * k, all, 1, "archer"); glow(to.x, to.y, 1.8 * k, 0.34, 500, gap * 2, JADE); });
        const n = lite() ? 3 : 7, stuck = [];
        wait(hit + all, () => sc.tweens.add({ targets: stuck, alpha: 0, duration: 300, onComplete: () => stuck.forEach((o) => o.destroy()) }));
        for (let w = 0; w < 3; w++) {
          wait(hit + w * gap, () => { play("archer", "shock", to.x, to.y, 56, (0.9 + 0.25 * w) * k).setDepth(GROUND + 0.1); chips(to.x, to.y, 4, 60 * k, 20, 480, to.d + 2); dust(to.x + (w - 1) * 34 * k, to.y + 6, 0.9, to.d + 1); });
          for (let i = 0; i < n; i++) {
            const j = w + i * 3, q = j * 2.4 + 0.5, m = i ? 82 * k * Math.sqrt((j + 0.6) / (n * 3)) : 9 + 7 * w, x = to.x + Math.cos(q) * m, dy = Math.sin(q) * m * 0.5, t = hit + w * gap + (i ? i * 17 - 30 : 0);
            wait(Math.max(0, t - 120), () => drop(x, to.y + dy, to.d + dy, side, j, stuck));
          }
        }
        return true;
      },
      // เนตรครุฑ: พญาครุฑร่างทองผุดจากพื้นหลังตัว ชูปีกแล้วกางออก เนตรมรกตวาบ เนตรครุฑสลักบนพื้นรอบเท้า ขนทองร่วงลงพื้น
      garuda(dir) {
        if (!has(sc, "archer")) return false;
        const p = at(), v = DIR[dir], face = v[0] > 0.1 ? 1 : v[0] < -0.1 ? 3 : 2, d = face === 2 ? 2 : 1, K = 1.2, flip = face === 3 ? -1 : 1, bx = -v[0] * 12, by = -15; // หันหน้าเข้ากล้องเสมอ จึงเห็นดวงตา
        const f = { o: pic("archer", `khrut_${d}_0`, 0, 0, K).setFlipX(flip < 0).setAlpha(0), x: bx, y: by + 34, d: -3 }; live.push(f); step();
        dust(p.x - 26, p.y - 8, 1, p.d - 2, true); dust(p.x + 26, p.y - 8, 0.9, p.d - 2);
        sc.tweens.add({ targets: f, y: by, duration: 210, ease: "Back.easeOut" }); sc.tweens.add({ targets: f.o, alpha: 0.96, duration: 120 });
        const spark = (ms, k, hold) => wait(ms, () => EYES[d].forEach(([x, y]) => {
          const g = follow(pic("archer", "glint_0", 0, 0, k * 0.3).setTint(JADE).setBlendMode(ADD), bx + x * K * flip, by + y * K, FLASH); sc.tweens.add({ targets: g, scale: UNIT * k, duration: 90, ease: "Quad.easeOut" }); fade(g, 300, 90 + hold);
        }));
        wait(100, () => f.o.scene && f.o.setFrame(`khrut_${d}_1`));
        wait(120, () => { const q = at(); mark("eye", q.x, q.y, 1.02, 680, 1, "archer", 520); });
        wait(270, () => {
          if (f.o.scene) f.o.setFrame(`khrut_${d}_2`);
          const q = at(); play("archer", "shock", q.x, q.y, 52, 1.25).setDepth(GROUND + 0.1); chips(q.x, q.y, 5, 78, 18, 560, q.d + 1);
          dust(q.x - 62, q.y - 4, 0.9, q.d - 2);
          const T = { ms: 0 }, plume = Array.from({ length: lite() ? 3 : 6 }, (_, i) => { const s = i % 2 ? 1 : -1; return { o: pic("archer", "plume_0", 0, 0, 0.8 + 0.12 * (i % 3)).setDepth(q.d + (i % 2 ? 3 : -2)).setAlpha(0), s, x: q.x + s * (22 + i * 8), y: q.y - 104 + (i % 4) * 14, down: 104 - (i % 4) * 14 + ((i * 7) % 5 - 2) * 8, ms: 760 + i * 46 }; });
          sc.tweens.add({ targets: T, ms: 1100, duration: 1100, onUpdate: () => plume.forEach((f, i) => { const u = Math.min(1, T.ms / f.ms), w = u * 7 + i; f.o.setPosition(f.x + f.s * 26 * u + Math.sin(w) * 9, f.y + f.down * u).setAlpha(Math.min(1, u * 8, (1 - u) * 5)); f.o.rotation = Math.cos(w) * 0.7 + (f.s < 0 ? Math.PI : 0); }), onComplete: () => plume.forEach((f) => f.o.destroy()) });
        });
        spark(330, 0.8, 0); spark(400, 0.36, 260);
        wait(720, () => { sc.tweens.add({ targets: f, y: by - 6, duration: 320 }); fade(f.o, 320); const q = at(); dust(q.x, q.y - 14, 1.2, q.d - 2); });
        return true;
      },
      // เงาพิฆาต: เงาถูกทิ้งไว้ที่เดิม ทางเงากรีดพื้นไปถึงเป้า ร่างเงาสองร่างโผล่ขนาบเป้าฝั่งที่ไม่บังตัวผู้เล่น แล้วแทงเข้าหากัน (hit = ms ที่แทงถึง)
      shade(dir, to, hit) {
        if (!has(sc, "rogue")) return false;
        const p = at(), { cx, cy, far } = aimed(p, to, dir);
        fade(twin(p.x, p.y, p.d - 1, 0.9, dir, 2), 460, 90); dust(p.x, p.y + 2, 0.8, p.d - 1, true);
        rift(p.x, p.y, cx, cy, 26, far + 30, hit * 0.8, 0.95, 300);
        wait(hit - 30, () => flank(cx, cy, 62).forEach((s, i) => {
          const late = i * 55, face = toward(-s.x, -s.y), o = twin(to.x + s.x * 62, to.y + s.y * 31, to.d + s.y * 31, 0, face, 0);
          sc.tweens.add({ targets: o, alpha: 0.95, duration: 45, delay: late });
          sc.tweens.add({ targets: o, x: to.x + s.x * 46, y: to.y + s.y * 23, duration: 110, delay: 40 + late, ease: "Quad.easeOut" });
          fade(o, 260, 200 + late);
          wait(45 + late, () => play("rogue", "cut", to.x + s.x * 12, to.y + s.y * 6 - 20, 42, 0.78).setRotation(Math.atan2(-s.y * 0.5, -s.x) + (i ? -0.35 : 0.35)).setAlpha(0.85).setDepth(Math.min(to.d, p.d + to.y - p.y - cy * 15) - 1));
        }));
        wait(hit, () => {
          glow(to.x, to.y, 0.8, 0.42, 280, 20, LILAC);
          chips(to.x + cx * 8, to.y + cy * 4, 3, 46, 20, 420, to.d + 2, Math.atan2(cy, cx), 2.4); dust(to.x + cx * 16, to.y + cy * 8 + 3, 0.9, to.d + 1, true);
        });
        return true;
      },
      // เขี้ยวนาคา: ขดนาคเรืองขึ้นบนพื้น พญานาคร่างเงาผุดด้านข้างเป้าแล้วฉกลงมาพร้อมกริช เขี้ยวคู่จมลงตัว พิษม่วงแตก
      naga(dir, to, hit) {
        if (!has(sc, "rogue")) return false;
        const p = at(), v = DIR[dir], face = v[0] === 0 ? (to.x > p.x ? 4 : 0) : v[1] === 0 ? 2 : v[0] * v[1] > 0 ? 3 : 1; // ตั้งฉากกับทางแทง ฝั่งบนของจอ หันหน้าเข้ากล้องเสมอ
        const flip = face > 2, d = flip ? 4 - face : face, K = 1.15, x = to.x - MAW[d][0] * K * (flip ? -1 : 1), y = to.y - 20 - MAW[d][1] * K;
        dust(p.x + v[0] * 6, p.y + v[1] * 3 + 2, 0.7, p.d - 1, true);
        const o = pic("rogue", `ph_naga_${d}_0`, x, y + 26, K).setFlipX(flip).setAlpha(0).setDepth(to.d + 2);
        dust(x, y + 6, 1, to.d + 3, true);
        sc.tweens.add({ targets: o, alpha: 0.95, y, duration: hit, ease: "Quad.easeOut" });
        const omen = pic("rogue", "coil_1", to.x, to.y, 0.7).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(0); sc.tweens.add({ targets: omen, alpha: 0.9, scale: UNIT, duration: hit, onComplete: () => omen.destroy() });
        wait(hit, () => {
          if (o.scene) o.setFrame(`ph_naga_${d}_1`);
          mark("coil", to.x, to.y, 1, 560, 1, "rogue", 700); glow(to.x, to.y, 0.95, 0.42, 380, 60, 0xb060ff);
          play("rogue", "fang", to.x, to.y - 24, 70, 0.88).setDepth(to.d + 30);
          chips(to.x, to.y, 3, 48, 18, 420, to.d + 2); dust(to.x, to.y + 4, 0.8, to.d + 1);
        });
        wait(hit + 170, () => o.scene && o.setFrame(`ph_naga_${d}_2`));
        wait(hit + 290, () => { if (!o.scene) return; o.setFrame(`ph_naga_${d}_0`); sc.tweens.add({ targets: o, y: y + 30, duration: 300, ease: "Quad.easeIn" }); fade(o, 300); });
        return true;
      },
      // พิษกัดซ้ำ: ไอพิษม้วนขึ้นจากตัวเป้า
      venom(x, y) { if (!has(sc, "rogue")) return false; play("rogue", "venom", x, y - 6, 80, 0.8).setDepth(FLASH - 1); return true; },
      // มายาเลือนเงา: เมฆควันลายไทยกลิ้งจากเท้าเลียดพื้นไปถึงขอบระยะ ลายเมฆสลักรอบตัว ร่างมายาสี่ร่างก้าวออกแล้วจางหาย
      mist(dir) {
        if (!has(sc, "rogue")) return false;
        const p = at(), RX = 88, n = lite() ? 6 : 9, T = { t: 0 }, roll = [];
        dust(p.x, p.y + 2, 1, p.d - 1, true);
        mark("veil", p.x, p.y, 0.96, 620, 0.85, "rogue"); play("rogue", "shock", p.x, p.y, 62, 1.2).setDepth(GROUND + 0.1);
        // เมฆวนออกจากเท้าเป็นวง หัวม้วนนำหน้าเสมอ
        for (let i = 0; i < n; i++) {
          const a = (i + 0.5) / n * Math.PI * 2, r = i % 2 ? 0.66 : 1;
          roll.push({ o: play("rogue", "puff", p.x, p.y, 100 + (i % 3) * 8, 0.6 + 0.07 * (i % 3)).setFlipX(Math.cos(a) * 0.6 - Math.sin(a) < 0).setAlpha(0.92), a, r: RX * r });
        }
        const put = () => { const u = 1 - (1 - T.t) ** 2.4, w = 1.1 * u - 0.75; roll.forEach((q) => { if (!q.o.scene) return; const y = Math.sin(q.a + w) * q.r * u * 0.5; q.o.setPosition(p.x + Math.cos(q.a + w) * q.r * u, p.y + y + 4).setDepth(p.d + y - 6); }); };
        put(); sc.tweens.add({ targets: T, t: 1, duration: 680, onUpdate: put });
        glow(p.x, p.y, 1.7, 0.3, 420, 60, LILAC);
        // สี่ร่างแยกซ้ายขวา ไม่ทับตัวจริง
        const four = [[52, -30, 0], [84, 15, 1], [-84, 15, 3], [-52, -30, 4]].map(([x, y, d]) => ({ o: twin(p.x, p.y, p.d + y, 0, d, 1), x, y })), S = { t: 0 };
        sc.tweens.add({ targets: S, t: 1, duration: 820, delay: 70, onUpdate: () => {
          const u = 1 - (1 - S.t) ** 2.4; four.forEach((q) => q.o.setPosition(p.x + q.x * u, p.y + q.y * u).setAlpha(Math.min(0.95, S.t * 5, (1 - S.t) * 2.2)));
        }, onComplete: () => four.forEach((q) => q.o.destroy()) });
        return true;
      },
      // พญายมพิพากษา: ตราประทับยุบลงใต้เป้า รอยฟันเดียวผ่าทั้งตัวและพื้น พญายมร่างเงาผุดหลังเป้ากระแทกคทาตัดสิน (hit = ms ที่คมถึง)
      verdict(dir, to, hit) {
        if (!has(sc, "rogue")) return false;
        const p = at(), v = DIR[dir], { cx, cy, far } = aimed(p, to, dir);
        fade(twin(p.x, p.y, p.d - 1, 0.9, dir, 2), 460, 90); dust(p.x, p.y + 2, 0.9, p.d - 1, true);
        rift(p.x, p.y, cx, cy, 26, Math.max(30, far - 34), hit * 0.7, 0.9, 260);
        // ตราเรืองหดลงมาประทับพื้น
        const omen = pic("rogue", "seal_1", to.x, to.y, 1.5).setDepth(GROUND + 2).setBlendMode(ADD).setAlpha(0); sc.tweens.add({ targets: omen, alpha: 1, scale: UNIT * 1.05, duration: hit, ease: "Quad.easeIn", onComplete: () => omen.destroy() });
        // รอยฟันเอียงตามทางพุ่ง เกือบนอนเสมอจึงอ่านออกทุกทิศ แผลบนพื้นอยู่แนวเดียวกัน
        const slant = v[0] === 0 ? -0.26 : v[1] === 0 ? -0.3 * v[0] : Math.atan2(v[1] * 0.35, v[0]), gx = Math.cos(slant), gy = Math.sin(slant) * 2, gl = Math.hypot(gx, gy);
        // ยอดชฎาต้องอยู่ใต้กรอบเลือดด้านบน: มีที่ว่างก็ใหญ่ขึ้น ที่ไม่พอย่อลง ยังไม่พอก็ลงมายืนข้างเป้า
        const TALL = 116, top = p.roof + Math.max(0, to.y - p.y) * 0.45, room = to.y - 24 - top, K = Math.max(0.84, Math.min(1.1, room / TALL)), low = Math.max(0, Math.min(90, TALL * K - room));
        const side = low ? Math.sign(gx * gy) * Math.min(1, low / 12) * 74 : 0, // ฝั่งที่รอยฟันลาดลง คมจึงไม่พาดหน้า
          face = side ? (side > 0 ? 3 : 1) : v[0] > 0.1 ? 3 : v[0] < -0.1 ? 1 : 2, d = face === 2 ? 2 : 1, flip = face === 3, yx = to.x + side, yy = to.y - 24 + low, back = low ? to.d + yy - to.y - 2 : Math.min(to.d, p.d + (to.y - p.y), p.d) - BACK;
        const o = pic("rogue", `ph_yama_${d}_0`, yx, yy + 44, K).setFlipX(flip).setAlpha(0).setDepth(back);
        sc.tweens.add({ targets: o, alpha: 0.96, y: yy, duration: hit + 20, ease: "Quad.easeOut" });
        dust(yx, yy + 2, 1.4, back - 1, true);
        const spark = (ms, k, hold) => wait(ms, () => GAZE[d].forEach(([x, y]) => { const g = pic("rogue", "glint_0", yx + x * K * (flip ? -1 : 1), yy + y * K, k).setTint(0xffd890).setBlendMode(ADD).setDepth(FLASH); fade(g, hold, hold); })); // ประกายเล็กที่ตาเท่านั้น หน้ากับชฎาต้องเห็นชัด
        spark(hit + 30, 0.09, 60);
        wait(Math.max(0, hit - 20), () => play("rogue", "sever", to.x, to.y - 22, 62, 1).setRotation(slant).setDepth(to.d + 40));
        wait(hit, () => {
          mark("seal", to.x, to.y, 1.05, 760, 1, "rogue", 760); glow(to.x, to.y, 1.8, 0.42, 420, 60, LILAC);
          rift(to.x - gx / gl * 66, to.y - gy / gl * 33, gx / gl, gy / gl, 0, 132, 50, 1.05, 620);
          play("rogue", "shock", to.x, to.y, 56, 1.3).setDepth(GROUND + 0.1); dust(to.x, to.y + 5, 1.2, to.d + 1, true);
          chips(to.x, to.y, 4, 74, 26, 560, to.d + 2);
          if (!lite()) fling(Array.from({ length: 4 }, (_, i) => ({ o: pic("hit", "rock_" + i, to.x, to.y, 0.72).setDepth(to.d + 2), a: i / 4 * Math.PI * 2 + 0.3, r: 54 + Math.random() * 34, h: 22 + Math.random() * 24, spin: (Math.random() - 0.5) * 9 })), to.x, to.y, 600);
        });
        // พญายมกระแทกคทา แล้วยืนมองก่อนจมกลับลงพื้น
        wait(hit + 130, () => {
          if (o.scene) o.setFrame(`ph_yama_${d}_1`);
          dust(yx + (flip ? -46 : d === 1 ? 46 : 0), yy + 16, 1, back + 1);
        });
        wait(hit + 330, () => { if (o.scene) o.setFrame(`ph_yama_${d}_2`); }); wait(hit + 420, () => { if (o.scene) o.setFrame(`ph_yama_${d}_0`); }); spark(hit + 440, 0.1, 120);
        wait(hit + 620, () => { sc.tweens.add({ targets: o, y: yy + 26, duration: 340, ease: "Quad.easeIn" }); fade(o, 340); });
        return true;
      },
      // ฟันธรรมดา: แสงตามทางดาบจริงของท่า ปลายดาบกวาดผ่านพื้นหน้าเท้า
      slash(dir) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir];
        follow(play("knight", "slash" + dir, 0, 0, 26), 0, 0, v[1] < 0 ? -1 : 1);
        wait(70, () => { const q = at(); chips(q.x + v[0] * 26, q.y + v[1] * 13, 4, 24, 9, 330, q.d + 1, Math.atan2(v[1], v[0]) - 0.6, 1.4); });
        return true;
      },
      // จักรพยัคฆ์: แสงดาบหมุนรอบตัวตามดาบ ลมดาบข่วนพื้นเป็นรอยเล็บเสือ · k = รัศมีเทียบกับระดับ 1
      whirl(dir, k) {
        if (!has(sc, "knight")) return false;
        const p = at(), T = { t: 0 }, b = follow(pic("knight", "spin_b_0", 0, 0), 0, 0, -1), f = follow(pic("knight", "spin_f_0", 0, 0), 0, 0, 1);
        const put = () => {
          let i = 1; while (i < SPIN.length - 1 && SPIN[i][0] < T.t) i++;
          const [t0, a0] = SPIN[i - 1], [t1, a1] = SPIN[i], a = dir * 45 + a0 + (a1 - a0) * (T.t - t0) / (t1 - t0), n = ((Math.round(a / 45) % 8) + 8) % 8, al = Math.min(1, T.t / 60, (330 - T.t) / 130);
          if (n !== T.n) { T.n = n; b.setFrame("spin_b_" + n); f.setFrame("spin_f_" + n); } b.setAlpha(al); f.setAlpha(al);
        };
        put(); sc.tweens.add({ targets: T, t: 330, duration: 330, onUpdate: put, onComplete: () => { b.destroy(); f.destroy(); } });
        dust(p.x, p.y + 2, 0.6, p.d - 1);
        wait(90, () => {
          const q = at(); mark("scratch", q.x, q.y, k, 520, 0.8);
          play("knight", "shock", q.x, q.y, 48, 0.86 * k).setDepth(GROUND);
          chips(q.x, q.y, 7, 74 * k, 13, 480, q.d + 1);
          for (let i = 0; i < 3; i++) { const a = -0.4 - i * 2.09; wait(i * 18, () => dust(q.x + Math.cos(a) * 54 * k, q.y + Math.sin(a) * 27 * k + 3, 0.66, q.d + Math.sin(a) * 27 * k)); }
        });
        return true;
      },
      // คชสารทลายทัพ: ช้างศึกร่างทองก่อตัวจากฝุ่นตรงไหล่ วิ่งบนพื้นนำหน้าไปชนเป้า พื้นถูกครูดเป็นทาง (hit = ms ที่ปะทะ)
      shield(dir, hit) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir], p0 = at(), f = { o: spirit(`tusk_${dir}_0`, TUSK), x: 0, y: 0, d: 0 }, p = { t: 0 };
        live.push(f);
        const put = () => { const r = -8 + 26 * p.t; f.x = v[0] * r; f.y = v[1] * r * 0.5; f.d = v[1] < 0 ? -1 : 1; f.o.setAlpha(Math.min(0.92, 0.35 + p.t * 1.2)); };
        put(); step(); dust(p0.x - v[0] * 12, p0.y - v[1] * 6 + 2, 0.8, p0.d - 1, true);
        sc.tweens.add({ targets: p, t: 1, duration: hit, ease: "Quad.easeIn", onUpdate: put });
        wait(hit, () => {
          const q = at(), x = q.x + v[0] * 40, y = q.y + v[1] * 20, a = Math.atan2(v[1], v[0]);
          if (f.o.scene) f.o.setFrame(`tusk_${dir}_1`);
          const o = pic("knight", "skid_" + dir, q.x, q.y).setDepth(GROUND); fade(o, 900, 650);
          glow(x, y, 0.9, 0.42, 380);
          dust(x - v[1] * 14, y + v[0] * 7 + 3, 0.9, q.d + v[1] * 20 + 1, true); dust(x + v[1] * 14, y - v[0] * 7 + 3, 0.8, q.d + v[1] * 20 - 1);
          chips(x, y, 6, 40, 16, 460, q.d + 2, a, 2.2);
        });
        wait(hit + 90, () => f.o.scene && f.o.setFrame(`tusk_${dir}_2`));
        wait(hit + 170, () => { sc.tweens.add({ targets: f, x: f.x + v[0] * 10, y: f.y + v[1] * 5, duration: 240 }); fade(f.o, 240); const q = at(); dust(q.x + v[0] * 22, q.y + v[1] * 11 - 8, 1, q.d + 1); });
        return true;
      },
      // สีหนาทก้องภพ: ราชสีห์ร่างทองยืนบนพื้นหลังตัวแล้วคำราม พื้นยกเป็นคลื่น หญ้าลู่เป็นแผงคอรอบเท้า
      roar(dir) {
        if (!has(sc, "knight")) return false;
        const p = at(), v = DIR[dir], d = v[0] > 0.1 ? 1 : v[0] < -0.1 ? 3 : 2; // หันหน้าเข้ากล้องเสมอ จึงเห็นหน้าราชสีห์
        dust(p.x - 20, p.y - 10, 0.9, p.d - 3); glow(p.x, p.y, 1.1, 0.34, 520, 380);
        const cat = follow(spirit(`lion_${d}_0`, LION * 1.4).setAlpha(0), -v[0] * 14, -19, -2);
        sc.tweens.add({ targets: cat, alpha: 0.9, duration: 140 });
        wait(150, () => {
          if (cat.scene) cat.setFrame(`lion_${d}_1`);
          const q = at(); mark("mane", q.x, q.y, 1, 560, 0.75); chips(q.x, q.y, 6, 70, 14, 620, q.d + 1);
          play("knight", "shock", q.x, q.y, 62, 1.25).setDepth(GROUND);
          for (let i = 0; i < 3; i++) { const a = (i + 0.25) / 3 * Math.PI * 2; wait(60, () => dust(q.x + Math.cos(a) * 46, q.y + Math.sin(a) * 23 + 3, 0.7, q.d + Math.sin(a) * 23)); }
        });
        wait(290, () => { const q = at(); play("knight", "shock", q.x, q.y, 62, 1).setDepth(GROUND); });
        fade(cat, 280, 520); wait(560, () => { const q = at(); dust(q.x - 8, q.y - 18, 1.2, q.d - 1); });
        return true;
      },
      // พสุธากัมปนาท: ดาบจามลงพื้น ลายบัวกับเปลวกนกแยกออกจากจุดที่ดาบลง ดินปูด ถ่านแดงคุในรอย หินกระเด็น · k = รัศมีเทียบกับ 2.6 ช่อง
      quake(dir, hit, k) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir], p = at();
        dust(p.x, p.y + 2, 0.9, p.d - 1, true); // ภาพตอบรับทันทีที่กด จึงไม่ตัดบนเครื่องช้า
        wait(Math.max(0, hit - 56), () => follow(play("knight", "chop" + dir, 0, 0, 26), 0, 0, v[1] < 0 ? -1 : 1));
        wait(hit, () => {
          const q = at(), x = q.x + v[0] * 30, y = q.y + v[1] * 15; // ปลายดาบแตะพื้นตรงนี้
          mark("crack", x, y, 1.15 * k, 950, 0.8); glow(x, y, 2.1 * k, 0.36, 700, 60);
          play("knight", "shock", x, y, 56, 1.3 * k).setDepth(GROUND);
          play("hit", "boom", x, y - 5, 36, 0.6).setBlendMode(ADD).setDepth(FLASH);
          dust(x, y + 4, 1.3, q.d + v[1] * 15 + 1, true);
          if (lite()) return;
          for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; wait(40 + 14 * (i % 3), () => dust(x + Math.cos(a) * 56 * k, y + Math.sin(a) * 28 * k + 3, 1, q.d + v[1] * 15 + Math.sin(a) * 28 * k)); }
          fling(Array.from({ length: 7 }, (_, i) => ({ o: pic("hit", "rock_" + (i % 6), x, y, 0.75).setDepth(q.d + 2), a: (i / 7) * Math.PI * 2 + Math.random() * 0.4, r: (46 + Math.random() * 40) * k, h: 24 + Math.random() * 26, spin: (Math.random() - 0.5) * 9 })), x, y, 620);
          chips(x, y, 5, 66 * k, 26, 640, q.d + 2);
        });
        return true;
      },
      // ธรณีสูบ: วังวนดินลายกนกหดเข้ากลาง แท่งดินผุดล้อมวงเอนเข้าหาหลุม ฝุ่นไหลเข้า · R = รัศมีที่โดนเป็นช่อง
      maw(to, hit, R) {
        if (!has(sc, "earth")) return false;
        const p = at(), rim = R * TILE, k = rim / 79, g = { soil: p.soil };
        dust(p.x, p.y + 2, 0.9, p.d - 1, true);
        const o = pic("earth", "maw_1", to.x, to.y, k * 1.35).setDepth(GROUND + 0.1).setAlpha(0); sc.tweens.add({ targets: o, alpha: 0.9, scale: UNIT * k, duration: hit, ease: "Quad.easeIn", onComplete: () => o.destroy() });
        around(lite() ? 3 : 6, 0.3, (a) => { const q = spot(to, a, rim), d = pic("hit", "dust_1", q.x, q.y, 0.8).setTint(g.soil).setDepth(q.d); sc.tweens.add({ targets: d, x: to.x, y: to.y, alpha: 0.2, duration: hit + 150, ease: "Quad.easeIn", onComplete: () => d.destroy() }); });
        wait(hit, () => {
          inlaid(["earth", "maw"], to.x, to.y, k, 620, 620); glow(to.x, to.y, 1.5 * k, 0.4, 480, 80, CLAY);
          erupt("earth", "clod", around(lite() ? 5 : 9, 0.2, (a, i) => { const q = spot(to, a, rim * 0.86); return { ...q, flip: Math.cos(a) > 0, k: q.k * 0.8, i: Math.sin(a) > 0.3 ? 3 : i % 3, at: 10 * (i % 4) }; }), 420, 0.5);
          dust(to.x, to.y + 4, 1.3, to.d + 1, true); chips(to.x, to.y, 5, 40, 34, 560, to.d + 2); boulders(to.x, to.y, to.d + 2, 4, rim * 0.6, 34, 560, CLAY);
        });
        return true;
      },
      // แผ่นดินพิโรธ: กำแพงดินผุดไล่จากหน้าเท้าออกไปเป็นระลอก ระลอกหลังสูงกว่าระลอกหน้า · (cx, cy) = ทิศบนพื้น len, half = ความยาวกับครึ่งความกว้างของแถบที่โดนเป็นช่อง
      surge(cx, cy, len, half, hit, n, gap) {
        if (!has(sc, "earth")) return false;
        const p = at(), steps = lite() ? 3 : 4, wide = half * TILE * 0.72;
        const on = (s, side) => { const r = (0.85 + (len - 1.25) * s / (steps - 1)) * TILE, x = p.x + cx * r - cy * side * wide, dy = (cy * r + cx * side * wide) * 0.5; return { x, y: p.y + dy, d: p.d + dy }; };
        dust(p.x, p.y + 2, 1, p.d - 1, true);
        for (let w = 0; w < n; w++) {
          const list = [], last = w === n - 1, t0 = Math.max(0, hit + w * gap - 30);
          for (let s = 0; s < steps; s++) for (const side of w % 2 ? [-0.5, 0.5] : [-1, 0, 1]) list.push({ ...on(s, side), k: 0.62 + 0.2 * w, i: (s + w + (side > 0 ? 1 : 0)) % (last ? 2 : 4), flip: cx < 0, at: s * 42 });
          wait(t0, () => erupt("earth", "clod", list, last ? 420 : 90, 0.5));
          for (let s = 0; s < steps; s++) wait(t0 + s * 42, () => {
            const q = on(s, 0); if (w !== 1) inlaid(["earth", "crest"], q.x, q.y, (half * TILE * 0.8) / 46, last ? 560 : 60, last ? 620 : 260);
            dust(q.x, q.y + 4, 1 + 0.15 * w, q.d + 2, s === 0); if (last) { chips(q.x, q.y, 3, 50, 30, 560, q.d + 2, Math.atan2(cy, cx), 2); boulders(q.x, q.y, q.d + 2, 2, 46, 40, 580, CLAY); }
          });
          wait(t0 + 30, () => { const q = on(1, 0); glow(q.x, q.y, 1.7, 0.3, 360, 40, CLAY); });
        }
        return true;
      },
      // วงเตือนของศัตรู: ขอบ = ระยะโดนจริง (0.9 ของ R ช่อง) เนื้อแดงแผ่จนเต็มพอดีจังหวะฟาด · ขอบจางอีกชั้นอยู่บนสุดให้อ่านออกแม้มีของบัง
      warn(x, y, R, ms) {
        if (!has(sc, "foe")) return null;
        const k = R * TILE * 0.9 / 80, a = [["warn_1", GROUND + 0.5, 0.05], ["warn_0", GROUND + 0.6, k], ["warn_0", 99990, k]].map(([n, d, s]) => pic("foe", n, x, y, s).setDepth(d));
        a[2].setAlpha(0.45); sc.tweens.add({ targets: a[0], scale: UNIT * k, duration: ms });
        return { stop: () => a.forEach((o) => o.destroy()) };
      },
      // ท่าของบอส: คืน {strike, stop, id: ชื่อเสียง} · key = ภาพของบอสโลก หรือชั้นปราสาท/ถ้ำ · แผ่นของตัวเองยังไม่มา = ท่ากลาง · to = {x, y, d, soil}
      boss(key, move, who, to, R, ms) {
        if (!has(sc, "foe")) return null;
        const set = AREA[key] || (key in GRIP ? key : "foe"), own = has(sc, set) && FOE[key] && FOE[key][move], m = own || FOE.foe[move]; if (!m) return null;
        const art = m(who, to, R, ms); if (art) art.id = (own ? key : "foe") + "_" + move; return art || true;
      },
      // ตีปกติของมอนธรรมดา: ทางเขี้ยว/อาวุธจริงแล้วรอยประจำชนิดบนพื้นหน้าเท้า เล็กและจางเร็วเพราะมีหลายตัวในจอ · tint = สีของเหรา
      mob(kind, who, tint) {
        const q = MOB[kind]; if (!q || !has(sc, "mob")) return;
        wait(200, () => { const w = who(); if (w) rake(kind, w); });
        wait(258, () => {
          const w = who(); if (!w) return; const v = DIR[w.dir], x = w.x + v[0] * q.far, dy = v[1] * q.far * 0.5, y = w.y + dy;
          inlaid(["mob", kind + "_p"], x, y, 0.9, 240, 380, tint); if (!lite()) soot(w, x, y + 3, 0.6, w.d + dy + 1); boulders(x, y, w.d + dy + 2, 2, 22, 16, 340, tint || q.c);
        });
      },
      // ทุบวงของตัวแรร์: ลายประจำชนิดในวงเตือน แล้วของประจำชนิดผุดรอบวง · hue = สีธาตุของดาเมจ
      mobSlam(kind, who, to, R, ms, hue, tint) {
        const q = MOB[kind]; if (!q || !has(sc, "mob") || !has(sc, "foe")) return null;
        const rim = R * TILE * 0.9, k = rim / 80, seal = ["mob", kind + "_s"], ring = this.warn(to.x, to.y, R, ms), rune = omen("mob", kind + "_s_1", to.x, to.y, k, ms), hush = gather(kind, who, ms);
        if (tint) rune.setTint(tint);
        const stop = () => { ring.stop(); hush(); rune.destroy(); };
        return { stop, strike() {
          stop(); rake(kind, who());
          wait(48, () => {
            inlaid(seal, to.x, to.y, k, 620, 620, tint); glow(to.x, to.y, 1.1, 0.3, 380, 40, hue); shock(to, rim); soot(to, to.x, to.y + 4, 1, to.d + 1); boulders(to.x, to.y, to.d + 2, 5, rim, 34, 560, tint || q.c);
            const list = around(lite() ? 3 : 5, 0.35, (a, i) => { const p = spot(to, a, rim * 0.68); return { ...p, y: p.y + 3, k: p.k * 1.25, i: i % 2, at: 18 * i }; });
            if (kind === "naga") return list.forEach((p) => wait(p.at, () => play("mob", "naga_u", p.x, p.y - 12, 62, p.k * 1.5).setDepth(p.d)));
            erupt("mob", kind + "_u", list, 380, kind === "pret" ? 0.53 : 0.8); if (tint) list.forEach((p) => p.o.setTint(tint));
          });
        } };
      },
      // ระเบิดเล็กของบอสแมพและพื้นไหม้: วงเตือนเดียวกับทุกตัว · tint = สีธาตุ
      blast(x, y, d, R, ms, tint, soil) {
        const ring = this.warn(x, y, R, ms); if (!ring) return null;
        return { stop: ring.stop, strike() {
          const k = R * TILE * 0.9 / 80; ring.stop(); inlaid(["foe", "quake"], x, y, k, 300, 420); glow(x, y, 1.5 * k, 0.4, 320, 40, tint); play("foe", "shock", x, y, 46, k).setDepth(GROUND + 0.2);
          play("hit", "hit", x, y - 6, 34, 0.8).setTint(tint).setBlendMode(ADD).setDepth(FLASH); soot({ soil }, x, y + 3, 1, d + 1); boulders(x, y, d + 2, 3, 34, 30, 480);
        } };
      },
      // ทางพุ่งชน: แคปซูลที่โดนจริง (รัศมี r ช่อง) เนื้อแดงไหลจากบอสไปสุดทาง
      lane(p, q, d, r, ms, soil) {
        if (!has(sc, "foe")) return null;
        const w = r * TILE, dx = q.x - p.x, dy = (q.y - p.y) * 2, ln = Math.hypot(dx, dy), a = Math.atan2(dy, dx), shape = (g, fn, L) => g[fn](-w, -w, L + 2 * w, 2 * w, w), T = { t: 0 };
        const edge = sc.add.graphics(), fill = sc.add.graphics(), box = [[edge, 0.6], [fill, 0.5]].map(([g, z]) => squash(g, p.x, p.y, a, GROUND + z)), over = squash(sc.add.graphics(), p.x, p.y, a, 99990).setAlpha(0.45);
        for (const g of [edge, over.list[0]]) { g.lineStyle(6, 0x0e0205, 0.88); shape(g, "strokeRoundedRect", ln); g.lineStyle(3, 0xf0402c, 1); shape(g, "strokeRoundedRect", ln); }
        const tw = sc.tweens.add({ targets: T, t: 1, duration: ms, onUpdate: () => { fill.clear().fillStyle(0xb41418, 0.42); shape(fill, "fillRoundedRect", ln * T.t); } });
        const stop = () => { tw.stop(); [...box, over].forEach((c) => c.destroy()); };
        return { stop, strike() {
          stop(); const n = lite() ? 3 : 7;
          for (let i = 0; i <= n; i++) { const u = i / n, x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u; wait(170 * u, () => { soot({ soil }, x, y + 3, 1.1, d + y - p.y); mark("dent", x, y, 1.1, 300, 0.9, "foe", 460); boulders(x, y, d + y - p.y + 1, 2, 40, 28, 460); }); }
          wait(170, () => { play("foe", "shock", q.x, q.y, 54, 1).setDepth(GROUND + 0.2); glow(q.x, q.y, 1.4, 0.36, 380, 40, RED); });
        } };
      },
      // โดนตี: ประกายร้อนทรงประจำยามที่ตัวเป้า + ฝุ่นใต้เท้าเป้า (x, y = กลางตัว foot = ระยะลงไปถึงพื้น)
      hit(x, y, big, foot) {
        if (!has(sc, "hit")) return false;
        play("hit", big ? "boom" : "hit", x, y, 34, big ? 0.74 : 0.6).setRotation((Math.random() - 0.5) * 0.5).setBlendMode(ADD).setDepth(FLASH);
        if (foot && big) dust(x, y + foot + 2, 0.6, GROUND + 3);
        return true;
      },
      // วงยันต์ใต้เท้าระหว่างพลังโจมตีเพิ่ม: แสงฉายบนพื้น (หมุนด้วย .turn)
      yant() {
        if (!has(sc, "hit")) return null;
        const im = pic("hit", "yant_0", 0, 0, 0.95).setTint(0xffa050).setBlendMode(ADD), c = sc.add.container(0, 0, [im]).setScale(1, 0.5);
        c.turn = (a) => { im.rotation = a; };
        return c;
      },
    };
  }
  // ผลึกน้ำแข็งเกาะขาตอนถูกแช่แข็ง จุดเท้าอยู่กลางภาพ
  const ice = (sc, x, y, k) => has(sc, "foe") ? sc.add.image(x, y, "fx_foe", "ice_0").setScale(UNIT * k) : null;
  root.RpgFx = { ice, SETS, AREA, BY_CLASS, FRAMES, load, create };
})(typeof window !== "undefined" ? window : globalThis);
