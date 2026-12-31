/* rpg-map.js — แผนที่ใหญ่ 2 ระยะ (ใกล้ = กล้องเกมถอยออก ลากดูได้ · ไกล = ภาพนิ่งทั้งโลก) และมินิแมปของโลก หมุดทุกอันวาดสด
   ภาพทั้งโลก assets/rpg/ui/world.webp ถ่ายด้วย tools/rpg-models/world_map.mjs · ไม่ยุ่งกับ Phaser: rpg-main.js เป็นคนขยับกล้อง */
(function (root) {
  "use strict";
  const S = root.RpgSkin, { el } = S, SKY = "#0a121e";
  document.head.appendChild(el("style", "", `
  .rk-map[hidden]{display:none}.rk-map{z-index:52;background:none}
  .rk-map>.rk-f,body.rpg-touch .rk-map>.rk-f{zoom:1;inset:calc(24px + env(safe-area-inset-top,0px)) max(6px,env(safe-area-inset-right,0px)) max(5px,calc(env(safe-area-inset-bottom,0px) - 8px)) max(6px,env(safe-area-inset-left,0px));width:auto;height:auto;padding:9px 10px 10px}
  .rk-map>.rk-f::before{background:none;z-index:1}.rk-map .rk-h{display:contents}.rk-map .rk-close{right:-4px}
  .rk-map .rk-body{position:relative;overflow:hidden;padding:0}.rk-map.far .rk-body{background:${SKY}}
  .rk-map canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}.rk-map:not(.far) canvas{cursor:grab}
  .rk-zoom{position:absolute;z-index:2;right:10px;bottom:12px;display:grid;gap:8px}.rk-zoom .rk-btn{width:48px;min-height:44px;padding:0;font-size:16px}
  body.rk-map-open :is(#rpg-hud,#rpg-touch,#rpg-exit){visibility:hidden!important}body.rk-map-open #rpg-hud *{visibility:hidden!important}`));

  const pics = {}, pic = (n) => pics[n] || (pics[n] = S.img(n)), ready = (i) => i.complete && i.naturalWidth > 0;
  let disp = null; const font = (px) => { disp = disp || getComputedStyle(document.documentElement).getPropertyValue("--rk-disp"); return `400 ${px}px ${disp}`; };
  const PIN = { quest: ["g-u_quest", 26], boss: ["g-u_boss", 28], chest: ["g-u_chest", 19] }, DOT = { talk: "#3fbf6a", spot: "#fb923c", mon: "#e0402c" };

  // หมุดหนึ่งอัน: ภาพยึดปลายล่างที่จุด · จุดกลมขอบดำ
  function pin(g, p, x, y, k, small) {
    const d = PIN[p.k];
    if (d && !small) { const i = pic(d[0]), s = d[1] * k; if (ready(i)) g.drawImage(i, x - s / 2, y - s * 0.8, s, s); return; }
    g.beginPath(); g.arc(x, y, (small ? (d ? 3.4 : 2.4) : 3) * k, 0, 7); g.fillStyle = p.k === "boss" || p.k === "quest" ? "#ffd23f" : p.k === "chest" ? "#c98f45" : DOT[p.k]; g.fill(); g.lineWidth = k; g.strokeStyle = "#000"; g.stroke();
  }
  // ตัวเรา: ลูกศรขาวขอบแดงตามทิศที่หัน (v = ทิศบนจอ)
  function arrow(g, x, y, v, r) {
    const a = Math.atan2(v[1], v[0]), P = (t, m) => [x + Math.cos(a + t) * r * m, y + Math.sin(a + t) * r * m];
    g.beginPath(); [P(0, 1), P(2.5, 1), P(Math.PI, 0.35), P(-2.5, 1)].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath();
    g.lineJoin = "round"; g.lineWidth = r * 0.42; g.strokeStyle = "#7d150c"; g.stroke(); g.fillStyle = "#fff"; g.fill();
  }

  // o: {t, size:[กว้าง,สูงของโลกเป็น px ฉาก], iso(gx,gy), inWorld(), labels(), pins(far), me() → {x,y,v}, view() → {x,y,k} มุมซ้ายบนของจอในฉาก + px จอต่อ px ฉาก, pan(dx,dy), near(on), onClose()}
  function create(o) {
    const { win, body } = S.frame("rk-map", o.t("m.mapTitle"), o.t("m.close"), () => o.onClose()), cv = document.createElement("canvas"), g = cv.getContext("2d"), world = pic("world");
    const zoomBtn = (k, art, label, far) => { const b = el("button", "rk-btn", S.svg(art)); b.type = "button"; b.dataset.k = k; b.setAttribute("aria-label", o.t(label)); b.addEventListener("click", () => setFar(far)); return b; };
    const plus = zoomBtn("in", "plus", "m.zoomIn", false), minus = zoomBtn("out", "minus", "m.zoomOut", true);
    win.hidden = true; win.tabIndex = -1; body.classList.remove("rk-scroll"); body.append(cv, el("div", "rk-zoom", [plus, minus])); document.body.appendChild(win);
    win.addEventListener("click", (e) => { if (e.target === win) o.onClose(); });
    ["mousedown", "touchstart"].forEach((t) => win.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    let far = false, D = 1, off = { x: 0, y: 0 };
    function setFar(v) { far = v && o.inWorld(); win.classList.toggle("far", far); plus.disabled = !far; minus.disabled = far || !o.inWorld(); o.near(!far); draw(performance.now()); }
    function fit() { D = Math.min(3, root.devicePixelRatio || 1); const r = body.getBoundingClientRect(), s = document.getElementById("game-container").getBoundingClientRect(); off = { x: r.left - s.left, y: r.top - s.top }; cv.width = Math.round(r.width * D); cv.height = Math.round(r.height * D); }

    // ลาก = เลื่อนกล้อง · สองนิ้วหุบ/กาง หรือล้อเมาส์ = สลับระยะ
    const fingers = new Map(); let span = 0; const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) span = gap(); });
    cv.addEventListener("pointermove", (e) => {
      const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (fingers.size === 1) { if (!far) o.pan(dx, dy); } else if (span) { const q = gap() / span; if (q > 1.2 && far) { span = 0; setFar(false); } else if (q < 0.83 && !far) { span = 0; setFar(true); } }
    });
    ["pointerup", "pointercancel"].forEach((t) => cv.addEventListener(t, (e) => fingers.delete(e.pointerId)));
    cv.addEventListener("wheel", (e) => { e.preventDefault(); if (e.deltaY > 0 !== far) setFar(e.deltaY > 0); }, { passive: false });

    function draw(now) {
      if (win.hidden) return;
      const W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
      let P;
      if (far) {
        const k = Math.min(W / o.size[0], H / o.size[1]), x0 = (W - o.size[0] * k) / 2, y0 = (H - o.size[1] * k) / 2; g.imageSmoothingQuality = "high";
        if (ready(world)) g.drawImage(world, x0, y0, o.size[0] * k, o.size[1] * k);
        P = (gx, gy) => { const p = o.iso(gx, gy); return [x0 + p.x * k, y0 + p.y * k]; };
      } else { const v = o.view(); P = (gx, gy) => { const p = o.iso(gx, gy); return [((p.x - v.x) * v.k - off.x) * D, ((p.y - v.y) * v.k - off.y) * D]; }; }
      const seen = (x, y) => x > -20 * D && x < W + 20 * D && y > -10 * D && y < H + 30 * D;
      const marks = []; o.pins(far).forEach((p) => { const [x, y] = P(p.x, p.y); if (!seen(x, y)) return; pin(g, p, x, y, D); if (p.k === "boss" || p.k === "quest") marks.push([x, y]); });
      // ชื่อเขต: สำคัญก่อน ชนหมุด = ไปอยู่ใต้หมุด · ชนชื่ออื่น = เลื่อนหนึ่งบรรทัด ยังชนอยู่จึงไม่วาด
      const taken = []; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      o.labels().forEach((l) => {
        let [x, y] = P(l.x, l.y); if (!seen(x, y)) return;
        const px = (far ? 14 : 17) * D; g.font = font(px); const w = g.measureText(l.t).width / 2 + 4 * D, hit = marks.find((m) => Math.abs(m[0] - x) < w + 12 * D && y > m[1] - 24 * D - px * 0.6 && y < m[1] + 7 * D + px * 0.6);
        if (hit) y = hit[1] + 8 * D + px * 0.7;
        const box = (q) => [x - w, q - px * 0.8, x + w, q + px * 0.8], free = (b) => !taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
        const at = [y, y + px * 1.7, y - px * 1.7].find((q) => free(box(q))); if (at == null) return; y = at; taken.push(box(y));
        g.lineWidth = 3.5 * D; g.strokeStyle = "#2a1207e0"; g.strokeText(l.t, x, y); g.fillStyle = "#fff0c4"; g.fillText(l.t, x, y);
      });
      const m = o.me(), [x, y] = P(m.x, m.y), r = (13 + Math.sin(now / 260)) * D;
      g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, 7); g.lineWidth = 2.2 * D; g.strokeStyle = "#ffd23f"; g.stroke(); arrow(g, x, y - (far ? 16 : 40) * D, m.v, 8 * D);
    }
    return {
      draw, near: () => !win.hidden && !far, fit() { if (!win.hidden) { fit(); setFar(far); } },
      toggle(on) { win.hidden = !on; document.body.classList.toggle("rk-map-open", on); fingers.clear(); if (on) { fit(); setFar(far); win.focus({ preventScroll: true }); } },
      // มินิแมปของโลก: ครอปภาพทั้งโลกรอบตัวเรา · false = ภาพยังไม่มา (ผู้เรียกวาดแบบเดิม)
      mini(c, pins) {
        if (!ready(world)) return false;
        const q = c.getContext("2d"), W = c.width, H = c.height, k = W / 1080, m = o.me(), at = o.iso(m.x, m.y), kx = world.naturalWidth / o.size[0], u = W / 125; // กว้าง 1080 px ฉาก
        const cx = Math.max(W / 2 / k, Math.min(o.size[0] - W / 2 / k, at.x)), cy = Math.max(H / 2 / k, Math.min(o.size[1] - H / 2 / k, at.y)), x0 = cx - W / 2 / k, y0 = cy - H / 2 / k;
        q.fillStyle = SKY; q.fillRect(0, 0, W, H); q.imageSmoothingQuality = "high"; q.drawImage(world, x0 * kx, y0 * kx, (W / k) * kx, (H / k) * kx, 0, 0, W, H);
        pins.forEach((p) => { const s = o.iso(p.x, p.y), x = (s.x - x0) * k, y = (s.y - y0) * k; if (x > -5 && x < W + 5 && y > -5 && y < H + 5) pin(q, p, x, y, u, true); });
        arrow(q, (at.x - x0) * k, (at.y - y0) * k, m.v, 5.5 * u); return true;
      },
    };
  }
  root.RpgMap = { create };
})(window);
