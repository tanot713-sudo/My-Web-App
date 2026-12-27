/* rpg-fx.js — เอฟเฟกต์ต่อสู้ของเกมจากแผ่นภาพ assets/rpg/fx/<ชุด>.webp/.json (วาดด้วย tools/rpg-models/render_fx.py 2 พิกเซลต่อหน่วยโลก)
   ชุด hit = ใช้ทุกอาชีพ โหลดตอนเริ่มเกม · ชุดประจำอาชีพโหลดพร้อมท่าสกิล (syncSkillArt ใน rpg-main.js)
   หลัก: เริ่มที่ดาบ/เท้า จบที่พื้น/ตัวมอน · รอยบนพื้นอยู่ใต้ตัวละครเสมอ (ชั้น GROUND) · ฝุ่นกับดินย้อมสีพื้นที่ยืน
   มีแต่ภาพ: ดาเมจ ระยะ และเวลาอยู่ที่ castSkill/FEEL · ท่าที่ภาพยังไม่มาคืน false ให้ผู้เรียกใช้เส้นชั่วคราวเดิม */
(function (root) {
  "use strict";
  const FRAMES = { spin_b: 8, spin_f: 8, shock: 6, hit: 5, boom: 5, dust: 6 };
  for (let d = 0; d < 8; d++) { FRAMES["slash" + d] = 5; FRAMES["chop" + d] = 4; }
  const SETS = ["hit", "knight"], BY_CLASS = { knight: "knight" };
  const DIR = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]; // เหมือน DIR_VEC ของ rpg-main.js
  const GROUND = -18850, UNIT = 0.5; // บนพื้น ใต้เงาตัวละคร (-18800) และใต้ของทุกชิ้น
  // ภาพบวกแสงบนพื้นอยู่ชั้น GROUND+1…+6 ติดกันทั้งหมด: สลับกับภาพปกติทุกครั้ง = ส่งงานวาดเพิ่มหนึ่งก้อน
  const FOOT = 0.7, TUSK = 1 / 1.25, LION = 1 / 1.4; // spirits.py: จุดเท้าในเฟรม กับส่วนกลับของ --zoom
  // มุมปลายดาบของท่า k_cleave เทียบกับทิศที่หัน: [ms, องศา] (วัดจากโมเดล)
  const SPIN = [[0, 148], [44, 83], [72, -21], [100, -113], [134, -199], [170, -284], [210, -420], [330, -450]];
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
      const key = "fx_" + name, s = sc.add.sprite(x, y, "fx_" + set, name + "_0").setScale(UNIT * (k || 1));
      if (!sc.anims.exists(key)) sc.anims.create({ key, frames: Array.from({ length: FRAMES[name] }, (_, i) => ({ key: "fx_" + set, frame: `${name}_${i}` })), frameRate: 20 });
      s.play({ key, frameRate: 1000 / ms }); s.once("animationcomplete", () => s.destroy());
      return s;
    }
    const dust = (x, y, k, d, must) => { if (must || !lite()) play("hit", "dust", x, y - 6, 80, k).setTint(at().soil).setDepth(d); };
    // แสงทองตกบนพื้นรอบจุด: พื้นสว่างขึ้นทั้งที่ยังเห็นลายพื้น
    const glow = (x, y, k, a, ms, hold) => { const g = pic("hit", "glow_0", x, y, k).setTint(0xffa040).setBlendMode(ADD).setDepth(GROUND + 5).setAlpha(0); sc.tweens.add({ targets: g, alpha: a, duration: 60 }); fade(g, ms, 60 + (hold || 0)); return g; };
    // รอยบนพื้น: ดินเป็นรอยค้างแล้วค่อยเลือน ถ่านในร่องดับก่อน
    function mark(name, x, y, k, hold, hot) {
      const o = pic("knight", name + "_0", x, y, k).setDepth(GROUND); fade(o, 900, hold);
      const e = pic("knight", name + "_1", x, y, k).setDepth(GROUND + 1).setBlendMode(ADD).setAlpha(hot); fade(e, 620, hold * 0.3);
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

    return {
      step, has: (set) => has(sc, set),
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
