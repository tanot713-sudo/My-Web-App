/* rpg-path.js — หน้าต่างต้นไม้เส้นทางวิชา (SVG ลาก/ซูมได้) เปิดด้วยปุ่ม T
   ใช้ RpgCore จาก rpg-core.js ; DOM ล้วน ไม่ยุ่งกับ Phaser */
(function (root) {
  "use strict";
  const P = root.RpgCore, NS = "http://www.w3.org/2000/svg";
  const css = `
  #tree-root{position:fixed;inset:0;z-index:52;pointer-events:none;font-family:'Noto Sans Thai',system-ui,sans-serif;color:#eadcb8}
  #tree-root *{box-sizing:border-box}
  .tr-open{pointer-events:auto;position:absolute;left:214px;bottom:184px;background:linear-gradient(#2f4a2a,#14230f);border:1px solid #86efac;border-radius:6px;color:#e4ffe9;font:700 12px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .tr-open:hover{background:linear-gradient(#3c5f36,#1c3315)}
  .tr-win{display:none;pointer-events:auto;position:absolute;inset:8px;margin:auto;max-width:900px;max-height:760px;background:radial-gradient(#1a130c,#080503);border:2px solid #8a6a2a;border-radius:6px;box-shadow:0 10px 40px #000c,inset 0 0 40px #000;flex-direction:column;overflow:hidden}
  .tr-win.open{display:flex}
  .tr-h{display:flex;gap:10px;align-items:center;padding:8px 12px;border-bottom:1px solid #4a3820;flex-wrap:wrap}
  .tr-h b{font:700 17px 'Noto Sans Thai',serif;color:#f6e7bd}
  .tr-pts{font-weight:700;color:#fde68a;margin-left:auto}
  .tr-btn{background:linear-gradient(#5a4122,#2a1d10);border:1px solid #e8c874;border-radius:5px;color:#f6e7bd;font:700 11px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .tr-btn:hover{background:linear-gradient(#73532c,#3a2a14)}
  .tr-svgw{flex:1;min-height:0;position:relative;touch-action:none;cursor:grab}
  .tr-svgw svg{width:100%;height:100%;display:block}
  .tr-tip{position:absolute;pointer-events:none;background:#0b0705ee;border:1px solid #8a6a2a;border-radius:4px;padding:6px 9px;font-size:12px;line-height:1.5;max-width:230px;display:none;z-index:3}
  .tr-tip b{color:#f6e7bd;font-size:13px}.tr-tip .k{color:#fb923c}.tr-tip .m{color:#9ec5ff}.tr-tip .s{color:#8a7650;font-size:11px}
  .tr-foot{padding:5px 12px;font-size:11px;color:#8a7650;border-top:1px solid #4a3820;text-align:center}
  `;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };

  // host: { alloc(): string[], cls(): classId, level(): n, changed(), toast(m), gold(): n, spendGold(n), onToggle(open) }
  function create(host) {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div"); rootEl.id = "tree-root"; document.body.appendChild(rootEl);
    const btn = el("button", "tr-open", "🌳 เส้นทางวิชา (T)"); rootEl.appendChild(btn);
    const win = el("div", "tr-win"); rootEl.appendChild(win);
    const head = el("div", "tr-h"); win.appendChild(head);
    head.appendChild(el("b", null, "🌳 ต้นไม้เส้นทางวิชา"));
    const pts = el("span", "tr-pts"); head.appendChild(pts);
    const reset = el("button", "tr-btn", "รีเซ็ตทั้งหมด"); head.appendChild(reset);
    const close = el("button", "tr-btn", "✕"); head.appendChild(close);
    const wrap = el("div", "tr-svgw"); win.appendChild(wrap);
    const tip = el("div", "tr-tip"); wrap.appendChild(tip);
    let open = false, svg = null, vb = { x: -340, y: -340, w: 680, h: 680 }, nodeEls = {}, edgeEls = [];
    const N = P.PATH_TREE.nodes;
    const left = () => P.pathPoints(host.level()) - (host.alloc().length);
    const refundCost = () => 10 + 5 * host.level(), resetCost = () => 50 + 25 * host.level();

    function modLines(n) { return (n.mods || []).map(([s, v]) => P.fmtMod(s, v)); }
    function showTip(n, ev) {
      const cls = host.cls(), a = host.alloc(), set = P.pathSet(a, cls);
      let h = `<b>${n.kind === "key" ? "◆ " : n.kind === "major" ? "★ " : ""}${n.name}</b>`;
      if (n.kind === "key") h += `<div class="s">คีย์สโตน — ${n.desc || ""}</div>`;
      else if (n.kind === "major") h += `<div class="s">โนดสำคัญ</div>`;
      h += (n.mods || []).map(([s, v]) => `<div class="${n.kind === "key" && v < 0 ? "k" : "m"}">${P.fmtMod(s, v)}</div>`).join("");
      if (n.kind !== "start") h += `<div class="s">${set.has(n.id) ? (P.canRefund(a, n.id, cls) ? "เลือกแล้ว — คลิกขวาคืนแต้ม" : "เลือกแล้ว (ถูกโนดอื่นพึ่งพาอยู่)") : P.canAllocate(a, n.id, cls) ? "คลิกเพื่อเลือก" : "ยังเดินไปไม่ถึง"}</div>`;
      tip.innerHTML = h; tip.style.display = "block"; moveTip(ev);
    }
    function moveTip(ev) { const r = wrap.getBoundingClientRect(); let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14; if (x > r.width - 240) x -= 260; if (y > r.height - 120) y -= 130; tip.style.left = x + "px"; tip.style.top = y + "px"; }
    function paint() {
      const cls = host.cls(), a = host.alloc(), set = P.pathSet(a, cls);
      pts.textContent = `แต้มเหลือ ${left()} / ${P.pathPoints(host.level())}`;
      Object.values(N).forEach((n) => {
        const g = nodeEls[n.id]; if (!g) return;
        const on = set.has(n.id), can = !on && left() > 0 && P.canAllocate(a, n.id, cls), mine = n.kind === "start" && P.pathSet([], cls).has(n.id);
        const c = g.firstChild; c.setAttribute("fill", on ? (n.kind === "key" ? "#fb923c" : "#e8c874") : can ? "#2b3f26" : "#1a1410");
        c.setAttribute("stroke", on ? "#fff3c4" : can ? "#86efac" : n.kind === "start" ? "#555" : "#4a3820"); c.setAttribute("stroke-width", can ? 3 : 2);
        g.style.opacity = on || can || mine ? 1 : 0.7;
      });
      edgeEls.forEach(([e, u, v]) => { const both = set.has(u) && set.has(v), one = set.has(u) || set.has(v); e.setAttribute("stroke", both ? "#e8c874" : one ? "#6a5a30" : "#2a2016"); e.setAttribute("stroke-width", both ? 4 : 2); });
    }
    function build() {
      wrap.querySelectorAll("svg").forEach((s) => s.remove());
      svg = sv("svg", { viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`, preserveAspectRatio: "xMidYMid meet" }); wrap.insertBefore(svg, tip);
      nodeEls = {}; edgeEls = [];
      [290, 200, 110].forEach((r) => svg.appendChild(sv("circle", { cx: 0, cy: 0, r, fill: "none", stroke: "#1e160e", "stroke-width": 1, "stroke-dasharray": "3 6" })));
      const done = new Set();
      Object.values(N).forEach((n) => n.links.forEach((l) => { const k = [n.id, l].sort().join("|"); if (done.has(k)) return; done.add(k); const m = N[l]; const e = sv("line", { x1: n.x, y1: n.y, x2: m.x, y2: m.y, stroke: "#2a2016", "stroke-width": 2 }); svg.appendChild(e); edgeEls.push([e, n.id, l]); }));
      Object.values(N).forEach((n) => {
        const g = sv("g", { style: "cursor:pointer" }), rad = n.kind === "key" ? 17 : n.kind === "start" ? 14 : n.big ? 14 : n.kind === "major" ? 11 : 6.5;
        const shape = n.kind === "key" ? sv("rect", { x: n.x - rad, y: n.y - rad, width: rad * 2, height: rad * 2, transform: `rotate(45 ${n.x} ${n.y})` }) : sv("circle", { cx: n.x, cy: n.y, r: rad });
        g.appendChild(shape);
        if (n.kind === "start") { const t = sv("text", { x: n.x, y: n.y + 4, "text-anchor": "middle", "font-size": 12, fill: "#aaa" }); t.textContent = "🏁"; g.appendChild(t); }
        const hit = sv("circle", { cx: n.x, cy: n.y, r: Math.max(rad, 12), fill: "transparent" }); g.appendChild(hit);
        g.addEventListener("mouseenter", (ev) => showTip(n, ev)); g.addEventListener("mousemove", moveTip); g.addEventListener("mouseleave", () => (tip.style.display = "none"));
        g.addEventListener("click", (ev) => { if (moved) return; act(n, false); ev.stopPropagation(); });
        g.addEventListener("contextmenu", (ev) => { ev.preventDefault(); act(n, true); });
        let hold = null; g.addEventListener("pointerdown", () => { hold = setTimeout(() => { hold = "fired"; act(n, true); }, 650); });
        ["pointerup", "pointerleave"].forEach((e) => g.addEventListener(e, () => { if (hold && hold !== "fired") clearTimeout(hold); }));
        svg.appendChild(g); nodeEls[n.id] = g;
      });
      paint();
    }
    function act(n, refund) {
      const cls = host.cls(), a = host.alloc();
      if (n.kind === "start") return;
      if (!refund) {
        if (P.pathSet(a, cls).has(n.id)) return;
        if (left() <= 0) { host.toast("แต้มเส้นทางวิชาหมด (ได้เพิ่มเมื่อเลเวลอัป)"); return; }
        if (!P.canAllocate(a, n.id, cls)) { host.toast("ต้องเลือกโนดที่ติดกับเส้นทางของคุณก่อน"); return; }
        a.push(n.id); host.changed(); paint(); showTipAfter(n);
      } else {
        if (!P.pathSet(a, cls).has(n.id)) return;
        if (!P.canRefund(a, n.id, cls)) { host.toast("คืนแต้มไม่ได้: จะทำให้โนดอื่นขาดจากเส้นทาง"); return; }
        const cost = refundCost(); if (host.gold() < cost) { host.toast(`ทองไม่พอ (ต้องใช้ ${cost} 🪙)`); return; }
        host.spendGold(cost); a.splice(a.indexOf(n.id), 1); host.changed(); paint(); showTipAfter(n); host.toast(`คืนแต้ม -${cost} 🪙`);
      }
    }
    function showTipAfter(n) { if (tip.style.display === "block") { const r = tip.getBoundingClientRect(); showTip(n, { clientX: r.left - 14, clientY: r.top - 14 }); } }
    reset.onclick = () => {
      const a = host.alloc(); if (!a.length) return host.toast("ยังไม่ได้เลือกเส้นทางวิชา");
      const cost = resetCost(); if (host.gold() < cost) return host.toast(`ทองไม่พอ (ต้องใช้ ${cost} 🪙)`);
      if (reset.dataset.arm !== "1") { reset.dataset.arm = "1"; reset.textContent = `ยืนยัน (-${cost} 🪙)`; setTimeout(() => { reset.dataset.arm = ""; reset.textContent = "รีเซ็ตทั้งหมด"; }, 3000); return; }
      reset.dataset.arm = ""; reset.textContent = "รีเซ็ตทั้งหมด"; host.spendGold(cost); a.length = 0; host.changed(); paint();
    };
    // ลากเลื่อน + ซูม
    let drag = null, moved = false;
    wrap.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; moved = false; });
    window.addEventListener("pointermove", (e) => {
      if (!drag || !svg) return; const r = svg.getBoundingClientRect(), k = vb.w / Math.min(r.width, r.height), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (!moved) return;
      vb.x = drag.vx - dx * k; vb.y = drag.vy - dy * k; svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    });
    window.addEventListener("pointerup", () => { drag = null; setTimeout(() => (moved = false), 0); });
    wrap.addEventListener("wheel", (e) => {
      e.preventDefault(); if (!svg) return; const f = e.deltaY < 0 ? 0.88 : 1.14, nw = Math.max(240, Math.min(900, vb.w * f)), s = nw / vb.w;
      const r = svg.getBoundingClientRect(), mx = vb.x + ((e.clientX - r.left) / r.width) * vb.w, my = vb.y + ((e.clientY - r.top) / r.height) * vb.h;
      vb.x = mx - (mx - vb.x) * s; vb.y = my - (my - vb.y) * s; vb.w = nw; vb.h = nw; svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    }, { path: false });
    function toggle(v) {
      open = v == null ? !open : v; win.classList.toggle("open", open);
      if (open) { vb = { x: -340, y: -340, w: 680, h: 680 }; build(); }
      host.onToggle && host.onToggle(open);
    }
    btn.onclick = () => toggle(); close.onclick = () => toggle(false);
    root.addEventListener("keydown", (e) => {
      if (e.code === "KeyT" && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { toggle(false); e.stopPropagation(); }
    }, true);
    return { toggle, paint, isOpen: () => open };
  }
  root.RpgPath = { create };
})(window);
