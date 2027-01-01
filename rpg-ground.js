/* rpg-ground.js — พื้นละเอียดของโลกภายนอก: ปูลายที่เรนเดอร์จาก Blender (assets/rpg/env/<ไบโอม>_grass|dirt.webp) ทับพื้นสีที่อบไว้
   ทำทีละชิ้นรอบกล้องแล้วเวียนใช้ภาพเดิม โลกกว้างเท่าไรก็ใช้หน่วยความจำเท่าเดิม · ไบโอมที่ยังไม่มีลาย = โปร่งใส เห็นพื้นเดิม */
(function (root) {
  "use strict";
  const SIZE = 512, S = 1.5, W = SIZE * S + 1, STEP = 6, M = Math.ceil(W / STEP) + 1; // SIZE = หน่วยโลกต่อชิ้น · S = พิกเซลต่อหน่วยโลก · STEP = ความหยาบของหน้ากาก
  const AHEAD = 96; // เตรียมชิ้นล่วงหน้าก่อนเข้าจอ (หน่วยโลก)

  function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  // sets = {ไบโอม: {grass, dirt}} (ชื่อเทกซ์เจอร์) · sample(โลก x, โลก y, out) เติม out.dirt 0–1, out.r/g/b 0–1 (ตัวคูณสี), out.w = {ไบโอม: 0–1}
  function create(scene, sets, sample, bounds) { // bounds = {w, h ของโลก, x0 = จุดเริ่มตารางชิ้น: โลกโตไปทางใต้แล้วทุกอย่างเลื่อนขวาเท่านี้ ลายของที่เดิมจึงไม่ขยับ}
    const X0 = bounds.x0 || 0;
    const names = Object.keys(sets).filter((b) => scene.textures.exists(sets[b].grass) && scene.textures.exists(sets[b].dirt));
    if (!names.length) return null;
    const src = (k) => scene.textures.get(k).getSourceImage();
    const live = new Map(), free = [], empty = new Set(), tmp = canvas(W, W), tc = tmp.getContext("2d"), out = { dirt: 0, r: 1, g: 1, b: 1, w: {} };
    const mk = () => { const c = canvas(M, M), x = c.getContext("2d"); return { c, x, d: x.createImageData(M, M) }; };
    const dirt = mk(), tint = mk(), mask = {}, pat = {};
    names.forEach((b) => { mask[b] = mk(); pat[b] = { grass: tc.createPattern(src(sets[b].grass), "repeat"), dirt: tc.createPattern(src(sets[b].dirt), "repeat") }; });
    let made = 0;

    function bake(cx, cy) {
      const ox = X0 + cx * SIZE, oy = cy * SIZE, sum = {};
      for (let j = 0, o = 0; j < M; j++) for (let i = 0; i < M; i++, o += 4) {
        sample(ox + ((i - 0.5) * STEP) / S, oy + ((j - 0.5) * STEP) / S, out);
        dirt.d.data[o + 3] = out.dirt * 255;
        tint.d.data[o] = out.r * 255; tint.d.data[o + 1] = out.g * 255; tint.d.data[o + 2] = out.b * 255; tint.d.data[o + 3] = 255;
        for (const b of names) { const v = out.w[b] || 0; mask[b].d.data[o + 3] = v * 255; if (v > 0.01) sum[b] = 1; }
      }
      const use = names.filter((b) => sum[b]);
      if (!use.length) return null;
      dirt.x.putImageData(dirt.d, 0, 0); tint.x.putImageData(tint.d, 0, 0);
      const slot = free.pop() || newSlot(), g = slot.tex.getContext();
      const lay = (c, m) => c.drawImage(m.c, -STEP / 2, -STEP / 2, M * STEP, M * STEP);
      const tile = (c, p) => { const dx = (((cx * SIZE * S) % 512) + 512) % 512, dy = (((oy * S) % 512) + 512) % 512; c.save(); c.translate(-dx, -dy); c.fillStyle = p; c.fillRect(dx, dy, W, W); c.restore(); };
      g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, W);
      for (const b of use) {
        mask[b].x.putImageData(mask[b].d, 0, 0);
        const layer = use.length > 1 ? mix() : g; // ชิ้นที่มีหลายไบโอม: ทำทีละชั้นแล้วซ้อน
        layer.globalCompositeOperation = "source-over"; tile(layer, pat[b].grass);
        tc.globalCompositeOperation = "source-over"; tc.clearRect(0, 0, W, W); tile(tc, pat[b].dirt);
        tc.globalCompositeOperation = "destination-in"; lay(tc, dirt);
        layer.drawImage(tmp, 0, 0);
        layer.globalCompositeOperation = "multiply"; lay(layer, tint);
        layer.globalCompositeOperation = "destination-in"; lay(layer, mask[b]);
        if (layer !== g) g.drawImage(layer.canvas, 0, 0);
      }
      slot.tex.refresh();
      slot.img.setPosition(ox, oy).setVisible(true);
      return slot;
    }
    let mixC = null;
    function mix() { mixC = mixC || canvas(W, W).getContext("2d"); mixC.globalCompositeOperation = "source-over"; mixC.clearRect(0, 0, W, W); return mixC; }
    function newSlot() {
      const key = "envGround_" + made++, tex = scene.textures.createCanvas(key, W, W);
      const img = scene.add.image(0, 0, key).setOrigin(0, 0).setScale(1 / S).setDepth(-19990);
      img.__keep = true; // ตัวเองจัดการการมองเห็น ไม่ให้ cullWorld ถอด
      return { tex, img };
    }

    // เรียกทุกเฟรม: ชิ้นที่อยู่ในจอทำทันที ชิ้นที่กำลังจะเข้าจอทำเฟรมละชิ้น · เก็บชิ้นที่ไกลเข้าคลัง
    function step(view) {
      const a = view.x - AHEAD, b = view.right + AHEAD, c = view.y - AHEAD, d = view.bottom + AHEAD;
      for (const [k, s] of live) if (s.x > b + SIZE / 2 || s.x + SIZE < a - SIZE / 2 || s.y > d + SIZE / 2 || s.y + SIZE < c - SIZE / 2) { s.img.setVisible(false); free.push(s); live.delete(k); }
      const x0 = Math.max(Math.floor(-X0 / SIZE), Math.floor((a - X0) / SIZE)), x1 = Math.min(Math.floor((bounds.w - X0) / SIZE), Math.floor((b - X0) / SIZE)), y0 = Math.max(0, Math.floor(c / SIZE)), y1 = Math.min(Math.floor(bounds.h / SIZE), Math.floor(d / SIZE));
      const want = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = x + "_" + y;
        if (!live.has(k) && !empty.has(k)) want.push([Math.hypot(X0 + (x + 0.5) * SIZE - view.centerX, (y + 0.5) * SIZE - view.centerY), x, y, k]);
      }
      if (!want.length) return;
      want.sort((p, q) => p[0] - q[0]);
      const seen = ([, x, y]) => X0 + x * SIZE < view.right && X0 + (x + 1) * SIZE > view.x && y * SIZE < view.bottom && (y + 1) * SIZE > view.y, now = want.filter(seen);
      for (const [, x, y, k] of now.length ? now : want.slice(0, 1)) {
        const s = bake(x, y);
        if (s) { s.x = X0 + x * SIZE; s.y = y * SIZE; live.set(k, s); } else empty.add(k);
      }
    }
    return { step, stats: () => ({ live: live.size, made }) };
  }
  // พื้นสีใต้สุด: อบชิ้น 512 หน่วยรอบกล้องที่ครึ่งความละเอียด · bake(พิกเซล, กว้าง, ox, oy, ps, แถวเริ่ม, แถวจบ)
  // ชิ้นที่ยังไม่เข้าจอแบ่งทำทีละแถบตามงบเวลา จึงไม่สะดุดตอนเดิน · วาร์ปไปที่ใหม่ = ทำชิ้นที่เห็นให้จบทันที
  function createBase(scene, bake, bounds) {
    const PS = 2, N = SIZE / PS + 1, BAND = 8, BUDGET = 1.5, NEAR = 260, KEEP = 900, live = new Map(), free = []; // N = 257 ไม่ใช่เลขยกกำลังสอง Phaser จึงไม่ตั้ง REPEAT (ไม่มีเส้นรอยต่อ)
    let made = 0, worst = 0;
    function begin(x, y, k) {
      const s = free.pop() || (() => { const key = "groundPx_" + made++, tex = scene.textures.createCanvas(key, N, N), img = scene.add.image(0, 0, key).setOrigin(0, 0).setScale(PS).setDepth(-20001); img.__keep = true; return { tex, img, px: tex.getContext().createImageData(N, N) }; })();
      s.x = x * SIZE; s.y = y * SIZE; s.row = 0; s.img.setVisible(false); s.px.data.fill(0); live.set(k, s); return s;
    }
    function run(s, rows) {
      const to = Math.min(N, s.row + rows); bake(s.px.data, N, s.x, s.y, PS, s.row, to); s.row = to;
      if (s.row >= N) { s.tex.getContext().putImageData(s.px, 0, 0); s.tex.refresh(); s.img.setPosition(s.x, s.y).setVisible(true); }
    }
    function step(v) {
      const gap = (s) => Math.max(s.x - v.right, v.x - s.x - SIZE, s.y - v.bottom, v.y - s.y - SIZE);
      for (const [k, s] of live) if (gap(s) > KEEP) { s.img.setVisible(false); free.push(s); live.delete(k); }
      const todo = [];
      for (let y = Math.max(0, Math.floor((v.y - NEAR) / SIZE)); y <= Math.min(Math.floor(bounds.h / SIZE), Math.floor((v.bottom + NEAR) / SIZE)); y++)
        for (let x = Math.max(0, Math.floor((v.x - NEAR) / SIZE)); x <= Math.min(Math.floor(bounds.w / SIZE), Math.floor((v.right + NEAR) / SIZE)); x++) {
          const k = x + "_" + y, s = live.get(k); if (s && s.row >= N) continue;
          const d = gap(s || { x: x * SIZE, y: y * SIZE }); if (d < 48) run(s || begin(x, y, k), N); else if (d < NEAR) todo.push([d, x, y, k, s]);
        }
      if (!todo.length) return;
      todo.sort((p, q) => (q[4] ? 1 : 0) - (p[4] ? 1 : 0) || p[0] - q[0]); // ทำชิ้นที่ค้างให้จบก่อน
      const t0 = performance.now(), [, x, y, k, old] = todo[0], s = old || begin(x, y, k);
      do run(s, BAND); while (s.row < N && performance.now() - t0 < BUDGET);
      worst = Math.max(worst, performance.now() - t0);
    }
    return { step, stats: () => ({ live: live.size, made, worst }) };
  }
  root.RpgGround = { create, createBase, SIZE, S };
})(typeof window !== "undefined" ? window : globalThis);
