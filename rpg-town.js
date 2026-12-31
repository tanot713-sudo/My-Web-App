/* rpg-town.js — ชีวิตของสิ่งปลูกสร้าง: ควัน ประกายไฟ แสงเตา ระลอกน้ำ ปลาผุด ไฟหน้าต่างกลางคืน ผ้าและสมุนไพรไหวลม
   ภาพอย่างเดียว ไม่แตะกติกา ระยะชน ดาเมจ หรือเซฟ · ทุกค่าคิดจากเวลาที่ส่งเข้า step() ลูปเดียว ไม่มีการสุ่มหรือตัวจับเวลาเอง โลกหยุดจึงหยุดตาม
   ลายวาดด้วยโค้ดตอนเริ่มเกม ไม่มีไฟล์ภาพเพิ่ม · จุดวางเป็นพิกเซลในกรอบภาพของชิ้นนั้น (assets/rpg/env/) เรนเดอร์ชิ้นไหนใหม่ต้องวัดใหม่ */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.RpgTown = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const WARM = 0xff9a40, FIRE = 0xff6c1a; // แสงอยู่ชั้นเดียวกับอาคาร: ของที่ยืนบังหน้าอยู่ต้องบังแสงด้วย (เตาโรงตีเหล็กอยู่หลังหลังคาบ่อน้ำ)
  // smoke: ปากควัน · fire: กองไฟ + รัศมีแสง · lit: หน้าต่างและโคมที่ติดกลางคืน [x, y, รัศมี] · water: ผิวน้ำ [x, y, rx, ry] · sway: กรอบผ้า [x0, y0, x1, y1]
  const SPOTS = {
    blacksmith: { smoke: { at: [142, 312], rise: 84, size: 42, life: 4.6, drift: 20, a: 0.72 }, fire: { at: [142, 326], r: 24 }, lit: [[96, 236, 15], [188, 282, 15]] },
    kiln: { smoke: { at: [117, 10], rise: 78, size: 58, life: 5, drift: 24, a: 0.95 }, fire: { at: [96, 145], r: 22 } },
    house1: { lit: [[123, 257, 19], [208, 288, 14], [230, 278, 12], [294, 248, 14], [311, 236, 12]] },
    house2: { lit: [[75, 228, 12], [92, 234, 14], [157, 268, 12], [178, 278, 14]] },
    home1: { lit: [[90, 249, 12], [105, 256, 14], [170, 288, 12], [202, 301, 15]] },
    home5: { lit: [[113, 240, 19], [194, 261, 14], [273, 227, 14]] },
    barracks: { lit: [[128, 296, 21], [230, 314, 16], [352, 257, 17]] },
    sala: { lit: [[208, 306, 46]] }, // ศาลาไม่มีหน้าต่าง: แสงอุ่นบนเสื่อใต้หลังคา
    well: { water: [90, 148, 27, 9] },
    pond: { water: [226, 118, 132, 60], fish: true },
    war_banner: { sway: [3, 53, 55, 128], reach: 6 },
    drying_rack: { sway: [43, 6, 123, 76], reach: 5 },
  };
  const TAU = Math.PI * 2, RING = 0.34, N = 16, SWAY_S = 2.6;
  const clamp = (v) => Math.max(0, Math.min(1, v)), frac = (v) => v - Math.floor(v), hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);

  // ความสว่างไฟหน้าต่าง: เริ่มติด 17:48 เต็ม 19:12 · เริ่มดับ 4:48 หมด 6:12
  const lampK = (h) => Math.max(clamp((h - 17.8) / 1.4), clamp((6.2 - h) / 1.4));
  // ก้อนควันที่ i จาก n: ลอยขึ้น โตขึ้น เอนตามลม จางทั้งตอนเกิดและตอนหาย
  function puff(t, i, n, o) {
    const u = t / o.life + i / n, c = Math.floor(u), p = u - c, w = hash(c * n + i);
    return { x: p * p * o.drift + (w - 0.5) * 7 * p, y: -p * o.rise, s: o.size * (0.3 + 0.7 * Math.sqrt(p)), a: o.a * Math.min(1, p / 0.16) * Math.pow(1 - p, 0.9), rot: (w - 0.5) * 3 + p * 0.8 };
  }
  // ประกายไฟ: ดีดขึ้นแล้วตก บางรอบไม่มี
  function spark(t, i, n) {
    const u = t / 0.95 + i / n, c = Math.floor(u), p = u - c, w = hash(c * 7 + i * 3.3);
    return { x: (w - 0.5) * 34 * p, y: -(24 + 14 * hash(c + i * 5)) * (p * 1.5 - p * p * 0.8), a: hash(c * 3 + i) > 0.4 ? (1 - p) * Math.min(1, p / 0.08) : 0 };
  }
  // วงน้ำที่ i จาก n: พิกัดเป็นสัดส่วนของผิวน้ำ (รัศมี 1) ทั้งวงไม่ล้นขอบ
  function ring(t, i, n, seed) {
    const u = t / 3.1 + i / n, c = Math.floor(u), p = u - c, a = hash(c * 5 + i * 11 + seed) * TAU, d = Math.sqrt(hash(c * 9 + i * 2 + seed)) * (1 - RING);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.12 + 0.88 * p, a: Math.min(1, p / 0.1) * (1 - p) };
  }
  // ปลา: ทุก 7–11 วินาทีกระโดดหนึ่งครั้ง (0.9 วินาที) · since = เวลาหลังพ้นน้ำ ใช้กับวงน้ำตอนขึ้นและตอนลง
  function fish(t, seed) {
    const gap = 7 + 4 * hash(seed), u = t / gap + hash(seed + 1), c = Math.floor(u), since = (u - c) * gap - 1, p = since / 0.9, a = hash(c + seed * 3) * TAU, d = hash(c * 2 + seed) * 0.42, dir = hash(c * 4 + seed) > 0.5 ? 1 : -1, up = p >= 0 && p <= 1;
    return { up, x: Math.cos(a) * d, y: Math.sin(a) * d, dir, p, h: up ? Math.sin(p * Math.PI) : 0, since };
  }
  // การเอียงของผ้า −1…1 · v = ระยะจากราว (0) ถึงชาย (1)
  const bend = (v, ph) => Math.pow(v, 1.3) * (0.8 * Math.sin(ph - v * 1.7) + 0.2 * Math.sin(2 * ph + v * 2.3));

  function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function radial(c, x, y, r, stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([k, a]) => g.addColorStop(k, `rgba(255,255,255,${a})`)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  // แผ่นลายรวม: แสง ควัน วงน้ำ ปลา ประกาย
  function drawFx(scene) {
    const cv = canvas(320, 128), c = cv.getContext("2d");
    radial(c, 48, 48, 48, [[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]);
    [[136, 54, 27, 0.85], [158, 42, 25, 0.8], [152, 66, 25, 0.75], [124, 38, 19, 0.7], [168, 58, 19, 0.65]].forEach(([x, y, r, a]) => radial(c, x, y, r, [[0, a], [0.5, a * 0.62], [1, 0]]));
    c.save(); c.translate(256, 32); c.scale(1, 0.5);
    for (const [r, w, a] of [[24, 7, 0.25], [24, 3.5, 0.85], [14, 3, 0.35]]) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    c.restore();
    // ปลาทองตัวเล็ก หันขวา
    c.save(); c.translate(256, 92); const g = c.createLinearGradient(0, -13, 0, 13); g.addColorStop(0, "#d9561c"); g.addColorStop(0.55, "#f7a03c"); g.addColorStop(1, "#ffe9c4"); c.fillStyle = g;
    c.beginPath(); c.moveTo(34, 0); c.quadraticCurveTo(12, -17, -16, -3); c.quadraticCurveTo(-28, -14, -36, -13); c.quadraticCurveTo(-28, 0, -36, 13); c.quadraticCurveTo(-28, 12, -16, 4); c.quadraticCurveTo(12, 15, 34, 0); c.fill();
    c.fillStyle = "#c4430f"; c.beginPath(); c.moveTo(12, -11); c.quadraticCurveTo(-4, -20, -10, -8); c.fill(); c.fillStyle = "#24140a"; c.beginPath(); c.arc(23, -3, 2.4, 0, TAU); c.fill(); c.restore();
    radial(c, 16, 112, 12, [[0, 1], [0.35, 0.9], [1, 0]]);
    const tx = scene.textures.addCanvas("town_fx", cv);
    [["glow", 0, 0, 96, 96], ["puff", 98, 14, 92, 80], ["ring", 226, 16, 60, 32], ["fish", 216, 70, 80, 44], ["spark", 2, 98, 28, 28]].forEach(([n, ...f]) => tx.add(n, 0, ...f));
  }
  // ภาพผ้าไหว N จังหวะจากภาพจริงในแผ่น: เลื่อนเฉพาะพิกเซลผ้าทีละแถว เสาอยู่กับที่ · คืนชื่อเทกซ์เจอร์
  function swaySheet(scene, name, frame) {
    const key = "town_sway_" + name; if (scene.textures.exists(key)) return key;
    const { sway: [x0, y0, x1, y1], reach } = SPOTS[name], w = frame.cutWidth, h = frame.cutHeight, cols = 8, W = x1 - x0, H = y1 - y0, M = reach + 1;
    const src = canvas(w, h), s = src.getContext("2d", { willReadFrequently: true }); s.drawImage(frame.source.image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
    const bx = Math.max(0, x0 - M), bw = Math.min(w, x1 + M) - bx, box = s.getImageData(bx, y0, bw, H), D = box.data, still = new Uint8ClampedArray(D), cloth = new Uint8ClampedArray(D.length);
    const rail = name === "drying_rack" ? (x) => Math.max(0, 7 + (x - x0) * 0.47 - y0) : () => 0, foot = name === "drying_rack" ? (x) => 35 + (x - x0) * 0.46 - y0 : () => H; // ราวบนและราวล่างของลานตากเอียง
    for (let y = 0; y < H; y++) for (let x = 0; x < bw; x++) {
      const i = (y * bw + x) * 4, gx = x + bx, r = D[i], g = D[i + 1];
      const isCloth = gx >= x0 && gx < x1 && y > rail(gx) && y < foot(gx) && (name !== "war_banner" || y + y0 < 97 || r > g * 3.2);
      if (!isCloth) continue;
      cloth.set(D.subarray(i, i + 4), i); still[i + 3] = 0;
    }
    if (name === "war_banner") for (let y = 0; y < H; y++) for (let x = 25; x < 34; x++) { // เสาหลังธง: ต่อจากท่อนที่เห็นใต้ชายธง
      const i = (y * bw + x - bx) * 4, p = s.getImageData(x, 132, 1, 1).data; if (!still[i + 3]) still.set(p, i);
    }
    const cv = canvas(w * cols, h * Math.ceil(N / cols)), c = cv.getContext("2d"), out = c.createImageData(bw, H), O = out.data;
    for (let k = 0; k < N; k++) {
      const X = (k % cols) * w, Y = Math.floor(k / cols) * h; c.drawImage(src, X, Y);
      for (let y = 0; y < H; y++) for (let x = 0; x < bw; x++) {
        const i = (y * bw + x) * 4, gx = x + bx, top = rail(gx), v = clamp((y - top) / (foot(gx) - top)), sx = x - reach * bend(v, (k / N) * TAU + (name === "drying_rack" ? gx * 0.045 : 0)), a = Math.floor(sx), q = sx - a;
        const at = (n) => (n < 0 || n >= bw ? -1 : (y * bw + n) * 4), A = at(a), B = at(a + 1), wa = A < 0 ? 0 : (cloth[A + 3] / 255) * (1 - q), wb = B < 0 ? 0 : (cloth[B + 3] / 255) * q, ca = wa + wb, sa = (still[i + 3] / 255) * (1 - ca), al = ca + sa;
        O[i + 3] = al * 255; for (let j = 0; j < 3; j++) O[i + j] = al ? ((A < 0 ? 0 : cloth[A + j] * wa) + (B < 0 ? 0 : cloth[B + j] * wb) + still[i + j] * sa) / al : 0;
      }
      c.putImageData(out, X + bx, Y + y0);
    }
    const tx = scene.textures.addCanvas(key, cv); for (let k = 0; k < N; k++) tx.add(k, 0, (k % cols) * w, Math.floor(k / cols) * h, w, h);
    return key;
  }

  // calm = ผู้ใช้ขอลดการเคลื่อนไหว: เหลือแค่แสงนิ่ง
  function create(scene, opt) {
    const calm = !!(opt && opt.calm), sites = []; let T = 0;
    if (!scene.textures.exists("town_fx")) drawFx(scene);
    const pic = (box, frame, add, tint) => { const o = scene.make.image({ key: "town_fx", frame, add: false }); if (add) o.setBlendMode("ADD"); if (tint) o.setTint(tint); box.add(o); return o; };
    const many = (n, f) => Array.from({ length: n }, f);
    // ลงทะเบียนภาพที่วางแล้ว (เรียกหลังตั้งความลึก) · ภาพชั่วคราวหรือชิ้นที่ไม่มีจุดขยับ = ไม่ทำอะไร
    function add(img, name) {
      const d = SPOTS[name]; if (!img || !d || !img.texture || img.texture.key.indexOf("env_") !== 0) return img;
      const f = img.frame, k = img.scaleX, seed = sites.length + 1, pos = ([x, y]) => [(x - img.originX * f.realWidth) * k, (y - img.originY * f.realHeight) * k], box = !!(d.fire || d.lit || (!calm && (d.smoke || d.water)));
      const s = { name, img, d, k, seed, pos, body: box ? scene.add.container(img.x, img.y).setDepth(img.depth + 0.02) : null, lamps: [], puffs: [], sparks: [], rings: [], fish: null, splash: [], hearth: null, lite: false, sway: "", at: -1, r: 130 };
      (d.lit || []).forEach((l) => { const [x, y] = pos(l); s.lamps.push(pic(s.body, "glow", true, WARM).setPosition(x, y).setScale((l[2] * 2.6) / 96)); });
      if (d.fire) { const [x, y] = pos(d.fire.at); s.hearth = pic(s.body, "glow", true, FIRE).setPosition(x, y); }
      if (!calm) {
        if (d.smoke) s.puffs = many(6, () => pic(s.body, "puff", false, 0xe6e1da));
        if (d.fire) s.sparks = many(5, () => pic(s.body, "spark", true, 0xffc06a).setScale(0.12));
        if (d.water) { s.r = 60; s.rings = many(d.fish ? 3 : 1, () => pic(s.body, "ring", false, 0xd6f6fa)); }
        if (d.fish) { s.splash = many(2, () => pic(s.body, "ring", false, 0xffffff)); s.fish = pic(s.body, "fish").setScale(0.21); }
      }
      if (!calm && d.sway) { try { s.sway = swaySheet(scene, name, f); } catch (e) { s.sway = ""; } s.r = 60; } // ทำแผ่นไม่ได้ = ภาพนิ่งเดิม
      sites.push(s); draw(s, 12, false);
      return img;
    }
    function draw(s, hour, lite) {
      const { d, img } = s, t = T + s.seed * 3.7, night = lampK(hour), wob = calm ? 0 : Math.sin(t * 9.1) * 0.5 + Math.sin(t * 5.3 + 1) * 0.3 + Math.sin(t * 15.7) * 0.2;
      if (!s.body) return;
      s.body.setAlpha(img.alpha); // อาคารจางเพราะบังตัวผู้เล่น ควันกับแสงจางตาม
      if (lite !== s.lite) { s.lite = lite; [...s.puffs, ...s.sparks, ...s.rings, ...s.splash].concat(s.fish || []).forEach((o) => o.setVisible(!lite)); }
      s.lamps.forEach((o, i) => o.setAlpha((d.lit[i][2] > 40 ? 0.4 : 0.75) * night * (calm ? 1 : 1 + 0.05 * Math.sin(t * 1.7 + i * 2))));
      if (s.hearth) s.hearth.setAlpha(0.45 + 0.25 * night + 0.1 * wob).setScale(((d.fire.r * 2.6) / 96) * (1 + 0.35 * night + 0.05 * wob));
      if (lite || calm) return;
      if (d.fire) { const [x, y] = s.pos(d.fire.at); s.sparks.forEach((o, i) => { const p = spark(t, i, 5); o.setPosition(x + p.x, y + p.y).setAlpha(p.a); }); }
      if (d.smoke) { const [x, y] = s.pos(d.smoke.at); s.puffs.forEach((o, i) => { const p = puff(t, i, 6, d.smoke); o.setPosition(x + p.x, y + p.y).setScale(p.s / 80).setAlpha(p.a).setRotation(p.rot); }); }
      if (!d.water) return;
      const [x, y] = s.pos(d.water), rx = d.water[2] * s.k, ry = d.water[3] * s.k, put = (o, u, v, size, a) => o.setPosition(x + u * rx, y + v * ry).setScale((size * RING * rx) / 24, (size * RING * ry) / 12).setAlpha(a);
      s.rings.forEach((o, i) => { const p = ring(t, i, s.rings.length, s.seed); if (d.fish) put(o, p.x, p.y, p.s, p.a * 0.55); else put(o, 0, 0, p.s * 2.6, p.a * 0.7); });
      if (!d.fish) return;
      const f = fish(t, s.seed), fx = f.x * rx, fy = f.y * ry, go = (q) => f.dir * (q - 0.5) * 17;
      s.fish.setVisible(f.up); if (f.up) s.fish.setPosition(x + fx + go(f.p), y + fy - f.h * 12).setFlipX(f.dir < 0).setRotation(f.dir * (f.p - 0.5) * 1.9).setAlpha(Math.min(1, f.h * 6));
      s.splash.forEach((o, i) => { const q = (f.since - i * 0.9) / 1.3; put(o, (fx + go(i)) / rx, f.y, 0.15 + clamp(q) * 0.85, q > 0 && q < 1 ? (1 - q) * 0.9 : 0); });
    }
    // ms = เวลาของเฟรม (ไม่ส่งเมื่อโลกหยุด) · hour = เวลาในเกม · v = กรอบกล้อง · lite = เครื่องช้า ตัดควัน น้ำ ประกาย และการไหว
    function step(ms, hour, v, lite) {
      T += ms / 1000;
      for (const s of sites) {
        const { img } = s, on = img.x > v.x - s.r && img.x < v.right + s.r && img.y > v.y - s.r && img.y < v.bottom + s.r + 60;
        if (s.body && s.body.visible !== on) s.body.setVisible(on);
        if (!on) continue;
        draw(s, hour, lite);
        if (s.sway && !lite) { const k = Math.floor(frac(T / SWAY_S + hash(s.seed)) * N); if (k !== s.at) { s.at = k; if (img.texture.key !== s.sway) img.setTexture(s.sway, k); else img.setFrame(k, false, false); } }
      }
    }
    return { add, step, sites, calm };
  }
  return { SPOTS, RING, N, lampK, puff, spark, ring, fish, bend, create };
});
