/* rpg-school.js — หน้าต่าง สำนัก (ซับคลาส) เปิดด้วยปุ่ม V
   แต้มได้จากการผ่านMap Scroll เทียร์ 2/4/6/8 (ครั้งละ 2 แต้ม รวม 8) ; ใช้ RpgCore จาก rpg-core.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, NS = "http://www.w3.org/2000/svg";
  const css = `
  #school-root{position:fixed;inset:0;z-index:54;pointer-events:none;font-family:'Noto Sans Thai',system-ui,sans-serif;color:#eadcb8}
  #school-root *{box-sizing:border-box}
  .as-open{pointer-events:auto;position:absolute;left:418px;bottom:184px;background:linear-gradient(#6a4a1c,#2a1b08);border:1px solid #fcd34d;border-radius:6px;color:#fff3cf;font:700 12px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .as-open:hover{background:linear-gradient(#855c24,#3a260c)}
  .as-win{display:none;pointer-events:auto;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;
    background:radial-gradient(#201608,#0a0703);border:2px solid #b8892e;border-radius:6px;box-shadow:0 10px 40px #000c,inset 0 0 30px #000;padding:12px 14px}
  .as-win.open{display:block}
  .as-h{display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
  .as-h b{font:700 18px 'Noto Sans Thai',serif;color:#fff3cf}
  .as-pts{margin-left:auto;font-weight:700;color:#fde68a}
  .as-btn{background:linear-gradient(#5a4122,#2a1d10);border:1px solid #e8c874;border-radius:5px;color:#f6e7bd;font:700 11px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .as-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  @media(max-width:520px){.as-pick{grid-template-columns:1fr}}
  .as-card{border:1px solid #6a5028;background:#00000066;border-radius:6px;padding:10px;cursor:pointer;text-align:center}
  .as-card:hover{border-color:#fcd34d;box-shadow:0 0 10px #fcd34d55}
  .as-card .i{font-size:34px}.as-card .n{font-weight:700;font-size:15px;color:#fff3cf}.as-card .d{font-size:11px;color:#a89060;margin-top:3px}
  .as-stage{position:relative;width:300px;height:330px;margin:0 auto}
  .as-stage svg{position:absolute;inset:0}
  .as-node{position:absolute;border-radius:50%;border:2px solid #4a3820;background:#1a1410;cursor:pointer;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;font-size:12px;color:#c9b98a}
  .as-node.key{border-radius:6px;transform:translate(-50%,-50%) rotate(45deg)}
  .as-node.on{background:#e8c874;border-color:#fff3c4;color:#2a1b08}
  .as-node.can{border-color:#86efac;background:#2b3f26;box-shadow:0 0 8px #86efac88}
  .as-info{margin-top:8px;border:1px solid #5a4326;background:#0b0705;border-radius:4px;padding:8px 10px;min-height:68px;font-size:12px;line-height:1.5}
  .as-info b{color:#fff3cf;font-size:14px}.as-info .m{color:#9ec5ff}.as-info .k{color:#fb923c}.as-info .s{color:#8a7650;font-size:11px}
  `;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // host: { cls(), level(), best(), state(): {pick,nodes}, changed(), toast(m), gold(), spendGold(n), onToggle(open) }
  function create(host) {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div"); rootEl.id = "school-root"; document.body.appendChild(rootEl);
    const btn = el("button", "as-open", "🔱 สายอาชีพ (V)"); rootEl.appendChild(btn);
    const win = el("div", "as-win"); rootEl.appendChild(win);
    let open = false, infoNode = null;
    const left = () => P.schoolPoints(host.best()) - host.state().nodes.length;
    const refundCost = () => 10 + 5 * host.level(), switchCost = () => 200 + 50 * host.level();

    function info(box, a, n) {
      const d = a.nodes[n - 1], kind = P.SCHOOL_KIND[n], s = host.state(), on = s.nodes.includes(n);
      box.innerHTML = "";
      box.appendChild(el("b", null, `${kind === "key" ? "◆ " : kind === "major" ? "★ " : ""}${d[0]}`));
      d[1].forEach(([k, v]) => box.appendChild(el("div", (kind === "key" && (v < 0 || (k === "dmgTaken" && v > 0) || (k === "armourPct" && v < 0))) ? "k" : "m", P.fmtMod(k, v))));
      box.appendChild(el("div", "s", on ? (P.schoolCanRefund(s, n) ? "เลือกแล้ว — คลิกขวา/กดค้างคืนแต้ม (เสียทอง)" : "เลือกแล้ว (มีโนดอื่นพึ่งพา)") : P.schoolCanAlloc(s, n, host.cls()) ? "คลิกเพื่อเลือก" : "ยังเดินไปไม่ถึง"));
    }
    function render() {
      const s = host.state(), cls = host.cls(); win.innerHTML = "";
      const h = el("div", "as-h"); h.appendChild(el("b", null, "🔱 สำนัก")); const pts = el("span", "as-pts", `แต้มเหลือ ${left()} / ${P.schoolPoints(host.best())}`); h.appendChild(pts);
      const x = el("button", "as-btn", "✕"); x.onclick = () => toggle(false); h.appendChild(x); win.appendChild(h);
      const a = P.SCHOOL_BY_ID[s.pick];
      if (!a || a.cls !== cls) {
        win.appendChild(el("div", "as-info", `ปลดล็อกแต้มโดยผ่านMap Scroll เทียร์ ${P.SCHOOL_TIERS.join(" / ")} (ครั้งละ 2 แต้ม) · เลือกสายอาชีพของคุณด้านล่าง`));
        const g = el("div", "as-pick"); g.style.marginTop = "10px"; win.appendChild(g);
        (P.SCHOOLS[cls] || []).forEach((o) => {
          const c = el("div", "as-card"); c.appendChild(el("div", "i", o.icon)); c.appendChild(el("div", "n", o.name)); c.appendChild(el("div", "d", o.desc));
          c.onclick = () => { s.pick = o.id; s.nodes = []; host.changed(); render(); };
          g.appendChild(c);
        });
        return;
      }
      const sub = el("div", "as-h"); sub.appendChild(el("span", null, `${a.icon} ${a.name} — ${a.desc}`));
      const sw = el("button", "as-btn", "เปลี่ยนสาย"); sw.style.marginLeft = "auto";
      sw.onclick = () => { const c = switchCost(); if (sw.dataset.arm !== "1") { sw.dataset.arm = "1"; sw.textContent = `ยืนยัน (-${c} 🪙)`; setTimeout(() => render(), 3000); return; } if (host.gold() < c) return host.toast(`ทองไม่พอ (ต้องใช้ ${c} 🪙)`); host.spendGold(c); s.pick = null; s.nodes = []; host.changed(); render(); };
      sub.appendChild(sw); win.appendChild(sub);
      const stage = el("div", "as-stage"); win.appendChild(stage);
      const ox = 150, oy = 165, svg = document.createElementNS(NS, "svg"); svg.setAttribute("width", 300); svg.setAttribute("height", 330); stage.appendChild(svg);
      const pos = (n) => [ox + P.SCHOOL_POS[n][0], oy - (P.SCHOOL_POS[n][1] - 0) + 0];
      for (let n = 1; n <= 8; n++) P.SCHOOL_LINKS[n].forEach((m) => { if (m < n) return; const [x1, y1] = pos(n), [x2, y2] = pos(m), l = document.createElementNS(NS, "line"); const both = s.nodes.includes(n) && s.nodes.includes(m);
        l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2); l.setAttribute("stroke", both ? "#e8c874" : "#3a2c18"); l.setAttribute("stroke-width", both ? 4 : 2); svg.appendChild(l); });
      const box = el("div", "as-info", "ชี้ที่โนดเพื่อดูรายละเอียด"); 
      for (let n = 1; n <= 8; n++) {
        const kind = P.SCHOOL_KIND[n], sz = kind === "key" ? 30 : kind === "major" ? 28 : 20, [px, py] = pos(n), on = s.nodes.includes(n), can = !on && left() > 0 && P.schoolCanAlloc(s, n, cls);
        const d = el("div", "as-node " + (kind === "key" ? "key " : "") + (on ? "on " : "") + (can ? "can" : "")); d.style.width = d.style.height = sz + "px"; d.style.left = px + "px"; d.style.top = py + "px";
        d.textContent = kind === "key" ? "" : kind === "major" ? "★" : "";
        d.onmouseenter = () => info(box, a, n); d.onclick = () => {
          if (on) return info(box, a, n); if (left() <= 0) return host.toast("แต้ม สำนัก หมด (ผ่านแมพเทียร์สูงขึ้นเพื่อรับเพิ่ม)");
          if (!P.schoolCanAlloc(s, n, cls)) return host.toast("ต้องเลือกโนดที่ติดกับเส้นทางของคุณก่อน");
          s.nodes.push(n); host.changed(); render(); };
        const refund = () => { if (!on) return; if (!P.schoolCanRefund(s, n)) return host.toast("คืนแต้มไม่ได้: โนดอื่นพึ่งพาอยู่"); const c = refundCost(); if (host.gold() < c) return host.toast(`ทองไม่พอ (ต้องใช้ ${c} 🪙)`); host.spendGold(c); s.nodes.splice(s.nodes.indexOf(n), 1); host.changed(); render(); };
        d.oncontextmenu = (e) => { e.preventDefault(); refund(); };
        let hold = null; d.onpointerdown = () => { hold = setTimeout(() => { hold = null; refund(); }, 650); }; d.onpointerup = d.onpointerleave = () => { if (hold) clearTimeout(hold); };
        stage.appendChild(d);
      }
      win.appendChild(box);
    }
    function toggle(v) { open = v == null ? !open : v; win.classList.toggle("open", open); if (open) render(); host.onToggle && host.onToggle(open); }
    btn.onclick = () => toggle();
    root.addEventListener("keydown", (e) => {
      if (e.code === "KeyV" && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { toggle(false); e.stopPropagation(); }
    }, true);
    return { toggle, render, isOpen: () => open };
  }
  root.RpgSchool = { create };
})(window);
