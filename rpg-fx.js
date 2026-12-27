/* rpg-fx.js — เอฟเฟกต์ต่อสู้ของเกมจากแผ่นภาพ assets/rpg/fx/<ชุด>.webp/.json (วาดด้วย tools/rpg-models/render_fx.py 2 พิกเซลต่อหน่วยโลก)
   ชุด hit = ใช้ทุกอาชีพ โหลดตอนเริ่มเกม · ชุดประจำอาชีพโหลดพร้อมท่าสกิล (syncSkillArt ใน rpg-main.js)
   หลัก: เริ่มที่ดาบ/เท้า จบที่พื้น/ตัวมอน · รอยบนพื้นอยู่ใต้ตัวละครเสมอ (ชั้น GROUND) · ฝุ่นกับดินย้อมสีพื้นที่ยืน
   มีแต่ภาพ: ดาเมจ ระยะ และเวลาอยู่ที่ castSkill/FEEL · ท่าที่ภาพยังไม่มาคืน false ให้ผู้เรียกใช้เส้นชั่วคราวเดิม */
(function (root) {
  "use strict";
  const FRAMES = { spin_b: 8, spin_f: 8, shock: 6, hit: 5, boom: 5, dust: 6, tongue: 8, pyre: 8, ripple: 5, lotus_b: 5, lotus_f: 5, bloom: 4, star: 4, gust: 4, bolt: 4, ring: 5, gale_b: 8, gale_f: 8, splash: 4, cut: 4, sever: 5, fang: 5, venom: 4, puff: 7 };
  for (let d = 0; d < 8; d++) { FRAMES["slash" + d] = 5; FRAMES["chop" + d] = FRAMES["scoop" + d] = FRAMES["doom" + d] = 4; }
  const SETS = ["hit", "knight", "mage", "archer", "rogue"], BY_CLASS = { knight: "knight", mage: "mage", archer: "archer", rogue: "rogue" };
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
  const GAZE = { 1: [[2.2, -86.9], [-4.1, -85.2]], 2: [[3.8, -85.7], [-3.5, -86.8]] }, MAW = [[60, -14], [43, 8], [0, 22]];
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
    // ร่างเงาของผู้เล่น: ใช้เฟรมของตัวจริง หันทิศ d เฟรมที่ i ของท่า (ไม่ใส่ = เฟรมตอนนี้) เงาทึบม่วงครามไล่เข้มลงเท้า · fine = ทับลายเสื้อผ้าจางๆ (สองชั้น ใช้กับท่าที่ร่างอยู่นาน)
    function twin(x, y, depth, alpha, d, i, fine) {
      const b = at().body, T = b.texture; let n = b.frame.name; if (d != null) { const w = String(n).replace(/_\d_\d+$/, `_${d}_${i}`); if (T.has(w)) n = w; }
      const put = (o) => o.setOrigin(b.originX, b.originY).setScale(b.scaleX, b.scaleY), base = put(sc.add.image(x, y, T.key, n)).setTintFill(0x9a88f4, 0x9a88f4, 0x22107a, 0x22107a);
      return (fine ? sc.add.container(x, y, [base.setPosition(0, 0), put(sc.make.image({ key: T.key, frame: n, add: false })).setTint(0xc4b8ff).setAlpha(0.42)]) : base).setAlpha(alpha).setDepth(depth);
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
      // เงาพิฆาต: เงาถูกทิ้งไว้ที่เดิม ทางเงากรีดพื้นไปถึงเป้า ร่างเงาสองร่างโผล่ข้างเป้าแล้วฟันสวนกัน (hit = ms ที่แทงถึง)
      shade(dir, to, hit) {
        if (!has(sc, "rogue")) return false;
        const p = at(), { cx, cy, far } = aimed(p, to, dir), sx = -cy, sy = cx;
        fade(twin(p.x, p.y, p.d - 1, 0.8), 460, 90); dust(p.x, p.y + 2, 0.8, p.d - 1, true);
        rift(p.x, p.y, cx, cy, 26, far + 30, hit * 0.8, 0.95, 300);
        wait(hit - 30, () => [1, -1].forEach((s) => {
          const R = 46, x0 = to.x + sx * R * s, y0 = to.y + sy * R * 0.5 * s, face = ((Math.round(Math.atan2(-sy * s, -sx * s) / (Math.PI / 4)) % 8) + 8) % 8;
          const o = twin(x0, y0, to.d + sy * R * 0.5 * s, 0, face, 3), q = { t: 0 }, late = s > 0 ? 0 : 55;
          sc.tweens.add({ targets: o, alpha: 0.88, duration: 45, delay: late });
          sc.tweens.add({ targets: q, t: 1, duration: 130, delay: 45 + late, ease: "Quad.easeInOut", onUpdate: () => { const m = R * (1 - 2 * q.t) * s; const z = to.d + (sy * m < 0 ? -1 : 1) * 14; o.setPosition(to.x + sx * m, to.y + sy * m * 0.5); if (o.depth !== z) o.setDepth(z); } }); // จัดชั้นใหม่เฉพาะตอนข้ามเป้า
          fade(o, 230, 190 + late);
          wait(45 + late, () => play("rogue", "cut", to.x, to.y - 22, 42, 1.05).setRotation(Math.atan2(-sy * s * 0.5, -sx * s) + (s > 0 ? 0.35 : -0.35)).setDepth(to.d + 30));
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
        const p = at(), RX = 84, n = lite() ? 6 : 10, T = { t: 0 }, roll = [];
        dust(p.x, p.y + 2, 1, p.d - 1, true);
        mark("veil", p.x, p.y, 0.96, 620, 0.85, "rogue"); play("rogue", "shock", p.x, p.y, 62, 1.2).setDepth(GROUND + 0.1);
        for (let i = 0; i < n; i++) {
          const a = (i + 0.5) / n * Math.PI * 2, r = i % 2 ? 0.72 : 1, x = Math.cos(a) * RX * r, y = Math.sin(a) * RX * 0.5 * r;
          roll.push({ o: play("rogue", "puff", p.x, p.y, 92 + (i % 3) * 10, 0.62 + 0.1 * (i % 3)).setFlipX(x < 0).setAlpha(0.86), x, y });
        }
        const put = () => { const u = 1 - (1 - T.t) ** 2.4; roll.forEach((q) => { if (q.o.scene) q.o.setPosition(p.x + q.x * u, p.y + q.y * u + 4).setDepth(p.d + q.y * u - 6); }); };
        put(); sc.tweens.add({ targets: T, t: 1, duration: 640, onUpdate: put });
        glow(p.x, p.y, 1.7, 0.3, 420, 60, LILAC);
        const four = [1, 3, 5, 7].map((k) => { const d = (dir + k) % 8, v = DIR[d]; return { o: twin(p.x, p.y, p.d - 1, 0, d, 4, true), v }; }), S = { t: 0 };
        sc.tweens.add({ targets: S, t: 1, duration: 760, delay: 70, onUpdate: () => {
          const u = 1 - (1 - S.t) ** 2; four.forEach((q) => { const m = 66 * u; q.o.setPosition(p.x + q.v[0] * m, p.y + q.v[1] * m * 0.5).setDepth(p.d + q.v[1] * m * 0.5).setAlpha(Math.min(0.85, S.t * 6, (1 - S.t) * 1.9)); });
        }, onComplete: () => four.forEach((q) => q.o.destroy()) });
        return true;
      },
      // พญายมพิพากษา: ตราประทับยุบลงใต้เป้า รอยฟันเดียวผ่าทั้งตัวและพื้น พญายมร่างเงาผุดหลังเป้ากระแทกคทาตัดสิน (hit = ms ที่คมถึง)
      verdict(dir, to, hit) {
        if (!has(sc, "rogue")) return false;
        const p = at(), v = DIR[dir], { cx, cy, far } = aimed(p, to, dir), face = v[0] > 0.1 ? 3 : v[0] < -0.1 ? 1 : 2, d = face === 2 ? 2 : 1, flip = face === 3, K = 1;
        fade(twin(p.x, p.y, p.d - 1, 0.8), 460, 90); dust(p.x, p.y + 2, 0.9, p.d - 1, true);
        rift(p.x, p.y, cx, cy, 26, Math.max(30, far - 34), hit * 0.7, 0.9, 260);
        // ตราเรืองหดลงมาประทับพื้น
        const omen = pic("rogue", "seal_1", to.x, to.y, 1.5).setDepth(GROUND + 2).setBlendMode(ADD).setAlpha(0); sc.tweens.add({ targets: omen, alpha: 1, scale: UNIT * 1.05, duration: hit, ease: "Quad.easeIn", onComplete: () => omen.destroy() });
        const back = Math.min(to.d, p.d + (to.y - p.y)) - BACK, yx = to.x, yy = to.y - 24, o = pic("rogue", `ph_yama_${d}_0`, yx, yy + 44, K).setFlipX(flip).setAlpha(0).setDepth(Math.min(back, p.d - BACK));
        sc.tweens.add({ targets: o, alpha: 0.96, y: yy, duration: hit + 20, ease: "Back.easeOut" });
        dust(yx, yy + 2, 1.4, back - 1, true);
        const spark = (ms, k, hold) => wait(ms, () => GAZE[d].forEach(([x, y]) => { const g = pic("rogue", "glint_0", yx + x * K * (flip ? -1 : 1), yy + y * K, k).setTint(0xffd890).setBlendMode(ADD).setDepth(FLASH); fade(g, hold, hold); }));
        spark(hit + 10, 0.55, 58);
        // รอยฟันเอียงตามทางพุ่ง เกือบนอนเสมอจึงอ่านออกทุกทิศ แผลบนพื้นอยู่แนวเดียวกัน
        const slant = v[0] === 0 ? -0.26 : v[1] === 0 ? -0.3 * v[0] : Math.atan2(v[1] * 0.35, v[0]), gx = Math.cos(slant), gy = Math.sin(slant) * 2, gl = Math.hypot(gx, gy);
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
        wait(hit + 330, () => { if (o.scene) o.setFrame(`ph_yama_${d}_2`); }); spark(hit + 350, 0.42, 160);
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
  root.RpgFx = { SETS, BY_CLASS, FRAMES, load, create };
})(typeof window !== "undefined" ? window : globalThis);
