/* rpg-fx.js — เอฟเฟกต์ต่อสู้ของเกมจากแผ่นภาพ assets/rpg/fx/<ชุด>.webp/.json (วาดด้วย tools/rpg-models/render_fx.py 2 พิกเซลต่อหน่วยโลก)
   ชุด hit = ใช้ทุกอาชีพ โหลดตอนเริ่มเกม · ชุดประจำอาชีพโหลดพร้อมท่าสกิล (syncSkillArt ใน rpg-main.js)
   หลัก: เริ่มที่ดาบ/เท้า จบที่พื้น/ตัวมอน · รอยบนพื้นอยู่ใต้ตัวละครเสมอ (ชั้น GROUND) · ฝุ่นกับดินย้อมสีพื้นที่ยืน
   มีแต่ภาพ: ดาเมจ ระยะ และเวลาอยู่ที่ castSkill/FEEL · ท่าที่ภาพยังไม่มาคืน false ให้ผู้เรียกใช้เส้นชั่วคราวเดิม */
(function (root) {
  "use strict";
  const FRAMES = { spin_b: 8, spin_f: 8, shock: 6, hit: 5, boom: 5, dust: 6, tongue: 8, pyre: 8, ripple: 5, lotus_b: 5, lotus_f: 5, bloom: 4, star: 4 };
  for (let d = 0; d < 8; d++) { FRAMES["slash" + d] = 5; FRAMES["chop" + d] = FRAMES["scoop" + d] = FRAMES["doom" + d] = 4; }
  const SETS = ["hit", "knight", "mage"], BY_CLASS = { knight: "knight", mage: "mage" };
  const DIR = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]; // เหมือน DIR_VEC ของ rpg-main.js
  const GROUND = -18850, UNIT = 0.5; // บนพื้น ใต้เงาตัวละคร (-18800) และใต้ของทุกชิ้น
  // ภาพบวกแสงบนพื้นอยู่ชั้น GROUND+1…+6 ติดกันทั้งหมด: สลับกับภาพปกติทุกครั้ง = ส่งงานวาดเพิ่มหนึ่งก้อน
  const BACK = 12; // ของที่ตั้งหลังเป้าต้องยังอยู่หลังเมื่อเป้าถูกผลักถอยขึ้นไป (หน่วยความลึก)
  const FOOT = 0.7, TUSK = 1 / 1.25, LION = 1 / 1.4; // spirits.py: จุดเท้าในเฟรม กับส่วนกลับของ --zoom
  // มุมปลายดาบของท่า k_cleave เทียบกับทิศที่หัน: [ms, องศา] (วัดจากโมเดล)
  const SPIN = [[0, 148], [44, 83], [72, -21], [100, -113], [134, -199], [170, -284], [210, -420], [330, -450]];
  // ผลึกหัวคทาต่อท่า (tip_staff.py): [ms, ไปหน้า, ไปขวามือ, สูงบนจอ]
  const TIP = {
    m_heal: [[0, 14, 3, 46], [108, 10, 4, 57], [156, 5, 12, 65], [560, 5, 12, 64], [632, 8, 13, 62]],
    m_meteor: [[0, 29, 0, 16], [116, 24, 16, 50], [186, 1, 8, 63], [366, -5, 7, 63.5], [436, 20, 6, 58], [480, 41, 2, 38], [520, 41, 0, 15]],
  };
  const has = (sc, set) => sc.textures.exists("fx_" + set);
  function load(sc, set) { const f = root.RpgSprites.base + "fx/" + set; sc.load.atlas("fx_" + set, f + ".webp", f + ".json"); }

  // at() → ตำแหน่งเท้าผู้เล่นตอนนี้ {x, y, d: depth, soil: สีฝุ่นของพื้น, turf: สีเศษพื้น} · lite() = เครื่องช้า ตัดเศษหินกับฝุ่น
  function create(sc, at, lite) {
    const ADD = 1; // Phaser.BlendModes.ADD
    const live = []; // ภาพที่ติดไปกับตัว
    const step = () => { if (!live.length) return; const p = at(); for (let i = live.length - 1; i >= 0; i--) { const f = live[i]; if (!f.o.scene) { live.splice(i, 1); continue; } f.o.setPosition(p.x + f.x, p.y + f.y); if (f.o.depth !== p.d + f.d) f.o.setDepth(p.d + f.d); } };
    const follow = (o, x, y, d) => { live.push({ o, x, y, d }); step(); return o; };
    const pic = (set, frame, x, y, k) => sc.add.image(x, y, "fx_" + set, frame).setScale(UNIT * (k || 1));
    const wait = (ms, fn) => sc.time.delayedCall(ms, fn);
    const fade = (o, ms, delay) => sc.tweens.add({ targets: o, alpha: 0, duration: ms, delay: delay || 0, onComplete: () => o.destroy() });
    // เล่นครบชุดเฟรม เฟรมละ ms แล้วหายเอง
    function play(set, name, x, y, ms, k) {
      const key = "fx_" + set + "_" + name, s = sc.add.sprite(x, y, "fx_" + set, name + "_0").setScale(UNIT * (k || 1));
      if (!sc.anims.exists(key)) sc.anims.create({ key, frames: Array.from({ length: FRAMES[name] }, (_, i) => ({ key: "fx_" + set, frame: `${name}_${i}` })), frameRate: 20 });
      s.play({ key, frameRate: 1000 / ms }); s.once("animationcomplete", () => s.destroy());
      return s;
    }
    const dust = (x, y, k, d, must) => { if (must || !lite()) play("hit", "dust", x, y - 6, 80, k).setTint(at().soil).setDepth(d); };
    // แสงทองตกบนพื้นรอบจุด: พื้นสว่างขึ้นทั้งที่ยังเห็นลายพื้น
    const glow = (x, y, k, a, ms, hold, tint) => { const g = pic("hit", "glow_0", x, y, k).setTint(tint || 0xffa040).setBlendMode(ADD).setDepth(GROUND + 5).setAlpha(0); sc.tweens.add({ targets: g, alpha: a, duration: 60 }); fade(g, ms, 60 + (hold || 0)); return g; };
    // รอยบนพื้น: ดินเป็นรอยค้างแล้วค่อยเลือน ถ่านในร่องดับก่อน
    function mark(name, x, y, k, hold, hot, set) {
      const o = pic(set || "knight", name + "_0", x, y, k).setDepth(GROUND); fade(o, 900, hold);
      const e = pic(set || "knight", name + "_1", x, y, k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(hot); fade(e, 620, hold * 0.3);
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
          const flash = pic("mage", "glint_0", to.x, y1, 1.15).setTint(0xc8ecff).setBlendMode(ADD).setDepth(99998); fade(flash, 200);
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
        const o = sc.add.sprite(to.x + 90, to.y - 346, "fx_mage", "star_0").setScale(UNIT * 0.8).setDepth(99997);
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
          play("hit", "boom", x, y - 8, 44, 1.15).setBlendMode(ADD).setDepth(99998);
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
          play("hit", "boom", x, y - 5, 36, 0.6).setBlendMode(ADD).setDepth(99998);
          dust(x, y + 4, 1.3, q.d + v[1] * 15 + 1, true);
          if (lite()) return;
          for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; wait(40 + 14 * (i % 3), () => dust(x + Math.cos(a) * 56 * k, y + Math.sin(a) * 28 * k + 3, 1, q.d + v[1] * 15 + Math.sin(a) * 28 * k)); }
          fling(Array.from({ length: 7 }, (_, i) => ({ o: pic("hit", "rock_" + (i % 6), x, y, 0.75).setDepth(q.d + 2), a: (i / 7) * Math.PI * 2 + Math.random() * 0.4, r: (46 + Math.random() * 40) * k, h: 24 + Math.random() * 26, spin: (Math.random() - 0.5) * 9 })), x, y, 620);
          chips(x, y, 5, 66 * k, 26, 640, q.d + 2);
        });
        return true;
      },
      // โดนตี: ประกายร้อนทรงประจำยามที่ตัวเป้า + ฝุ่นใต้เท้าเป้า (x, y = กลางตัว foot = ระยะลงไปถึงพื้น)
      hit(x, y, big, foot) {
        if (!has(sc, "hit")) return false;
        play("hit", big ? "boom" : "hit", x, y, 34, big ? 0.74 : 0.6).setRotation((Math.random() - 0.5) * 0.5).setBlendMode(ADD).setDepth(99998);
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
  root.RpgFx = { SETS, BY_CLASS, FRAMES, load, create };
})(typeof window !== "undefined" ? window : globalThis);
