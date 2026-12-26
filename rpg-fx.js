/* rpg-fx.js — เอฟเฟกต์ต่อสู้ของเกมจากแผ่นภาพ assets/rpg/fx/<ชุด>.webp/.json (วาดด้วย tools/rpg-models/render_fx.py 2 พิกเซลต่อหน่วยโลก)
   ชุด hit = ใช้ทุกอาชีพ โหลดตอนเริ่มเกม · ชุดประจำอาชีพโหลดพร้อมท่าสกิล (syncSkillArt ใน rpg-main.js)
   มีแต่ภาพ: ดาเมจ ระยะ และเวลาอยู่ที่ castSkill/FEEL · ท่าที่ภาพยังไม่มาคืน false ให้ผู้เรียกใช้เส้นชั่วคราวเดิม */
(function (root) {
  "use strict";
  const FRAMES = { whirl_b: 9, whirl_f: 9, slash: 6, cry: 6, quake: 6, aura_b: 8, aura_f: 8, hit: 5, boom: 5, dust: 6 };
  const SETS = ["hit", "knight"], BY_CLASS = { knight: "knight" };
  const DIR = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]; // เหมือน DIR_VEC ของ rpg-main.js
  const GROUND = -18700, UNIT = 0.5; // เหนือเงาบนพื้น ใต้ของทุกชิ้น
  const has = (sc, set) => sc.textures.exists("fx_" + set);
  function load(sc, set) { const f = root.RpgSprites.base + "fx/" + set; sc.load.atlas("fx_" + set, f + ".webp", f + ".json"); }

  // at() → ตำแหน่งเท้าผู้เล่นตอนนี้ {x, y, d: depth} · lite() = เครื่องช้า ตัดเศษหินกับฝุ่น
  function create(sc, at, lite) {
    const live = []; // ภาพที่ติดไปกับตัว
    const step = () => { const p = at(); for (let i = live.length - 1; i >= 0; i--) { const f = live[i]; if (f.o.scene) f.o.setPosition(p.x + f.x, p.y + f.y).setDepth(p.d + f.d); else live.splice(i, 1); } };
    const follow = (o, x, y, d) => { live.push({ o, x, y, d }); step(); return o; };
    const pic = (set, frame, x, y, k) => sc.add.image(x, y, "fx_" + set, frame).setScale(UNIT * (k || 1));
    const wait = (ms, fn) => sc.time.delayedCall(ms, fn);
    const fade = (o, ms, delay) => sc.tweens.add({ targets: o, alpha: 0, duration: ms, delay: delay || 0, onComplete: () => o.destroy() });
    // เล่นครบชุดเฟรม เฟรมละ ms แล้วหายเอง (loop = วนจนกว่าจะสั่ง fade)
    function play(set, name, x, y, ms, k, loop) {
      const key = "fx_" + name, s = sc.add.sprite(x, y, "fx_" + set, name + "_0").setScale(UNIT * (k || 1));
      if (!sc.anims.exists(key)) sc.anims.create({ key, frames: Array.from({ length: FRAMES[name] }, (_, i) => ({ key: "fx_" + set, frame: `${name}_${i}` })), frameRate: 20 });
      s.play({ key, frameRate: 1000 / ms, repeat: loop ? -1 : 0 });
      if (!loop) s.once("animationcomplete", () => s.destroy());
      return s;
    }
    const dust = (x, y, k, d, must) => { if (must || !lite()) play("hit", "dust", x, y - 6, 75, k).setDepth(d); };
    // เศษกระเด็นเป็นวิถีโค้งแล้วตกพื้น · list = [{o, a: มุมบนพื้น, r: ระยะ, h: สูง}]
    function fling(list, x, y, ms) {
      const p = { t: 0 };
      sc.tweens.add({ targets: p, t: 1, duration: ms,
        onUpdate: () => list.forEach((q) => { const go = 1 - (1 - p.t) ** 1.6; q.o.setPosition(x + Math.cos(q.a) * q.r * go, y + Math.sin(q.a) * q.r * 0.5 * go - q.h * 4 * p.t * (1 - p.t)).setAlpha(Math.min(1, (1 - p.t) * 4)); q.o.rotation = q.spin == null ? q.a : q.spin * p.t; }),
        onComplete: () => list.forEach((q) => q.o.destroy()) });
    }
    const leaves = (x, y, n, r, ms, depth) => { if (lite()) return; fling(Array.from({ length: n }, (_, i) => ({ o: pic("hit", i % 3 ? "spark_1" : "spark_0", x, y, 1.1).setDepth(depth), a: ((i + Math.random() * 0.7) / n) * Math.PI * 2, r: r * (0.7 + Math.random() * 0.5), h: 10 + Math.random() * 14 })), x, y, ms); };

    return {
      step, has: (set) => has(sc, set),
      // ฟันธรรมดา: เสี้ยวกวาดไปทางที่หัน
      slash(dir) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir], back = v[1] < 0;
        follow(play("knight", "slash", 0, 0, 27).setRotation(Math.atan2(v[1], v[0])).setFlipY(v[0] < 0), v[0] * 3, -24 + v[1] * 3, back ? -1 : 1);
        return true;
      },
      // จักรพยัคฆ์: รอยกรงเล็บสามเส้นหมุนรอบตัว · k = รัศมีเทียบกับระดับ 1
      whirl(k) {
        if (!has(sc, "knight")) return false;
        const p = at();
        follow(play("knight", "whirl_b", 0, 0, 25, k), 0, -17, -1); follow(play("knight", "whirl_f", 0, 0, 25, k), 0, -17, 1);
        wait(40, () => { follow(play("knight", "whirl_b", 0, 0, 23, 0.62 * k), 0, -22, -1); follow(play("knight", "whirl_f", 0, 0, 23, 0.62 * k), 0, -22, 1); }); // รอยใบดาบชั้นใน
        wait(110, () => { const q = at(); leaves(q.x, q.y - 14, 9, 66 * k, 420, q.d + 2); });
        wait(190, () => { const q = at(); dust(q.x - 16, q.y + 3, 0.9, q.d + 1); dust(q.x + 18, q.y, 0.8, q.d + 1); });
        dust(p.x, p.y + 2, 0.7, p.d - 1);
        return true;
      },
      // คชสารทลายทัพ: โล่แสงหน้าช้างศึกก่อตัวหน้าตัวแล้วดันไปข้างหน้า แตกตอนปะทะ (hit ms)
      shield(dir, hit) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir], d = v[1] < 0 ? -1 : 1, wide = [0.74, 0.88, 1, 0.88][dir % 4], f = { o: pic("knight", "crest_0", 0, 0), x: 0, y: 0, d }, p = { t: 0 };
        live.push(f);
        const put = () => { const r = 12 + 22 * p.t, k = UNIT * (0.56 + 0.4 * p.t); f.x = v[0] * r; f.y = v[1] * r * 0.5 - 22; f.o.setScale(k * wide, k); };
        put(); step();
        sc.tweens.add({ targets: p, t: 1, duration: hit, ease: "Quad.easeIn", onUpdate: put });
        wait(hit * 0.4, () => f.o.setFrame("crest_1"));
        wait(hit, () => { const q = at(); dust(q.x - v[0] * 10, q.y + 3, 0.9, q.d - 1); leaves(q.x + v[0] * 34, q.y + v[1] * 17 - 22, 7, 34, 380, q.d + 2); });
        wait(hit + 170, () => { f.o.setFrame("crest_2"); fade(f.o, 190); }); // ค้างให้เห็นหน้าช้าง
        wait(hit + 250, () => f.o.scene && f.o.setFrame("crest_3"));
        return true;
      },
      // สีหนาทก้องภพ: หน้าสิงห์แสงขึ้นเหนือหลังแล้วอ้าปากคำราม + วงคลื่นบนพื้นสองลูก + เปลวกนกรอบตัว
      roar() {
        if (!has(sc, "knight")) return false;
        const p = at(), wave = (k) => { const q = at(); play("knight", "cry", q.x, q.y + 2, 62, k).setDepth(GROUND); };
        dust(p.x, p.y + 2, 0.8, p.d - 1);
        for (const [n, d] of [["aura_b", -1], ["aura_f", 1]]) {
          const o = follow(play("knight", n, 0, 0, 65, 1.1, true).setAlpha(0), 0, -42, d);
          sc.tweens.add({ targets: o, alpha: d < 0 ? 0.95 : 0.8, duration: 130 }); fade(o, 320, 620);
        }
        const face = follow(pic("knight", "lion_0", 0, 0, 0.6).setAlpha(0), 0, -66, -2);
        sc.tweens.add({ targets: face, alpha: 0.9, scale: UNIT * 0.95, duration: 150, ease: "Back.easeOut" });
        wait(150, () => face.scene && face.setFrame("lion_1")); fade(face, 260, 520);
        wait(150, () => { wave(1.25); const q = at(); leaves(q.x, q.y - 20, 8, 46, 620, q.d + 2); }); wait(290, () => wave(0.95));
        return true;
      },
      // พสุธากัมปนาท: พื้นแยก ไฟในรอย คลื่น หินกระเด็น · k = รัศมีเทียบกับ 2.6 ช่อง
      quake(dir, hit, k) {
        if (!has(sc, "knight")) return false;
        const v = DIR[dir], p = at();
        dust(p.x, p.y + 2, 0.9, p.d - 1, true); // ภาพตอบรับทันทีที่กด จึงไม่ตัดบนเครื่องช้า
        wait(hit, () => {
          const q = at(), x = q.x + v[0] * 14, y = q.y + v[1] * 7 + 2;
          const dark = pic("knight", "crack_0", x, y, 1.2 * k).setDepth(GROUND), hot = pic("knight", "crack_1", x, y, 1.2 * k).setDepth(GROUND + 1);
          fade(dark, 700, 900); fade(hot, 620, 160);
          play("knight", "quake", x, y, 60, 1.72 * k).setDepth(GROUND + 2);
          play("hit", "boom", x + v[0] * 14, y + v[1] * 7 - 6, 42, 0.8).setDepth(q.d + 1);
          if (lite()) return;
          for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; dust(x + Math.cos(a) * 44 * k, y + Math.sin(a) * 22 * k, 0.8, q.d + (Math.sin(a) > 0 ? 1 : -1)); }
          fling(Array.from({ length: 9 }, (_, i) => ({ o: pic("hit", "rock_" + (i % 6), x, y, 1.1).setDepth(q.d + 2), a: (i / 9) * Math.PI * 2 + Math.random() * 0.4, r: (52 + Math.random() * 40) * k, h: 26 + Math.random() * 26, spin: (Math.random() - 0.5) * 9 })), x, y, 620);
        });
        return true;
      },
      // โดนตี: ดอกประจำยามบานที่ตัวเป้า ตั้งตรงเสมอ
      hit(x, y, big) {
        if (!has(sc, "hit")) return false;
        play("hit", big ? "boom" : "hit", x, y, 38, big ? 0.8 : 0.66).setRotation((Math.random() - 0.5) * 0.5).setDepth(99998);
        return true;
      },
      // วงยันต์ใต้เท้าระหว่างพลังโจมตีเพิ่ม (นอนบนพื้น หมุนด้วย .turn)
      yant() {
        if (!has(sc, "hit")) return null;
        const im = pic("hit", "yant_0", 0, 0, 0.95), c = sc.add.container(0, 0, [im]).setScale(1, 0.5);
        c.turn = (a) => { im.rotation = a; };
        return c;
      },
    };
  }
  root.RpgFx = { SETS, BY_CLASS, FRAMES, load, create };
})(typeof window !== "undefined" ? window : globalThis);
