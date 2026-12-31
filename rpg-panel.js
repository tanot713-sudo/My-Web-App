/* rpg-panel.js — แผงของเกม (ร้าน ช่าง เควสต์ ทักษะ บริการของ NPC) และเมนู ≡ / Esc เป็น DOM ชุดเดียวทั้งจอสัมผัสและจอคอม
   ไม่รู้กติกาเกม: rpg-main.js ส่งแถวมา ที่นี่จัดหน้าตาและรับการกด */
(function (root) {
  "use strict";
  const S = root.RpgSkin, { el, rich, plain } = S;
  const CSS = `
  #t-panel,#t-sheet{z-index:1}:is(#t-panel,#t-sheet)[hidden]{display:none}
  #t-panel .t-body{display:flex;flex-direction:column;gap:7px;padding:3px 3px 6px}
  #t-panel .t-body>*{flex:none}
  .t-line{display:flex;align-items:center;gap:12px;min-height:56px;padding:6px 12px;background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line),inset 0 0 12px #000c;border-radius:3px;text-align:left;color:inherit;font:inherit}
  .t-line .ic{flex:none;display:grid;place-items:center;width:44px;height:44px;font-size:30px;line-height:1}.t-line .ic .rk-x{font-size:28px}
  .t-line .t-txt{flex:1;min-width:0;overflow-wrap:anywhere}
  .t-txt .n{display:block;white-space:normal;font-size:14px;line-height:21px;color:#fff3cf}.t-txt small{display:block;font-size:12px;line-height:18px;color:var(--rk-dim)}.t-txt small.st{color:var(--rk-blue)}
  .t-line.dim .t-txt .n{color:var(--rk-dim)}.t-line.dim .ic{opacity:.55}.t-line.ok .n,.t-txt small.ok{color:var(--rk-good)}
  .t-pip{color:#ffd77a;letter-spacing:1px;margin-left:8px;font-size:12px;white-space:nowrap}
  .t-txt .rk-bar{width:220px;max-width:100%;height:6px;margin-top:4px}
  .t-chips{flex:none;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 14px;max-width:48%;font-size:14px;line-height:26px;color:#fff3cf;font-variant-numeric:tabular-nums}
  .t-chips span{display:flex;align-items:center;gap:5px;white-space:nowrap}.t-chips .bad{color:var(--rk-bad)}.t-chips .xp{color:var(--rk-blue)}
  .t-line>button{flex:none;min-width:92px;min-height:44px}
  #t-panel .t-sec{margin:5px 2px -1px;font:400 15px/22px var(--rk-disp);color:var(--rk-gold)}
  .t-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .t-grid .t-line{gap:10px;padding:6px 10px}
  button.t-line{border:0;width:100%;cursor:pointer;touch-action:manipulation}button.t-line:disabled{cursor:default}button.t-line:disabled:not(.live)>*{opacity:.5}
  button.t-line:not(:disabled):active{transform:translateY(1px)}
  @media(hover:hover) and (pointer:fine){button.t-line:not(:disabled):hover{background:linear-gradient(#2b1b11,#1a100a)}}
  .t-tabs{display:flex;flex-wrap:wrap;gap:8px}.t-tabs button{min-height:44px}
  .t-mid{display:flex;justify-content:center;gap:10px;padding-top:3px}.t-mid button{min-height:44px;min-width:150px}
  .t-q{text-align:center;color:var(--rk-dim)}
  /* เมนู: สามหมวด หมวดละสามแถว */
  #t-grid{height:100%;display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr) minmax(0,2fr);gap:0 22px}
  #t-grid section{display:flex;flex-direction:column;min-width:0}
  #t-grid h3{margin:0 0 6px;padding-bottom:4px;border-bottom:1px solid;border-image:linear-gradient(90deg,#c88f4c,#0000) 1;font:400 16px/22px var(--rk-disp);color:var(--rk-gold)}
  #t-grid section>div{flex:1;display:grid;grid-template-columns:repeat(var(--c,2),minmax(0,1fr));grid-auto-rows:minmax(80px,1fr);align-items:center}
  #t-grid button{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;min-height:76px;padding:2px;border:0;background:none;color:#fff3cf;font:600 13.500px/18px var(--rk-font);text-align:center;cursor:pointer;touch-action:manipulation}
  #t-grid button[data-k=exit]{grid-column:1/-1}
  #t-grid button.no .rk-med>i{filter:grayscale(1) brightness(.6)}
  #t-grid button:active .rk-med{transform:scale(.94)}#t-grid .rk-badge{position:absolute;top:-3px;right:auto;left:calc(50% + 14px)}
  @media(max-height:380px){#t-grid .rk-med{--d:44px!important}#t-grid section>div{grid-auto-rows:minmax(70px,1fr)}#t-grid button{min-height:68px;gap:3px;line-height:17px}}
  @media(hover:hover) and (pointer:fine){#t-grid button:hover .rk-med>i{filter:brightness(1.25)}}`;
  document.head.appendChild(el("style", "", CSS));

  // รูปหน้าแถว: ชื่อภาพ · โหนด · หรืออีโมจิที่ไม่มีภาพในชุด
  const pic = (art, size) => { const i = el("span", "ic", art.nodeType ? art : art[0] === "@" ? S.med(art, "red", 40) : /^[in]-|^sc-/.test(art) ? S.med(art, "", size || 44) : /^[a-z]/.test(art) ? S.img(art, size || 42) : rich(art)); i.setAttribute("aria-hidden", "true"); return i; };
  function button(label, run, o) {
    o = o || {}; const b = el("button", "rk-btn" + (o.pri ? " pri" : ""), rich(label)); b.type = "button"; b.disabled = !!o.off;
    if (o.on != null) b.setAttribute("aria-pressed", String(o.on)); if (o.k) b.dataset.k = o.k; b.addEventListener("click", run); return b;
  }
  // r: {art, name, pips, sub, stat, bar:[ได้, ต้องการ], chips:[[ภาพ|null, ข้อความ, cls]], btn:{label, run, pri, off}, cls}
  function row(r) {
    const n = el("span", "n", rich(r.name)); if (r.pips) n.append(el("span", "t-pip", r.pips));
    const txt = el("div", "t-txt", n), line = el("div", "t-line " + (r.cls || ""), r.art ? [pic(r.art), txt] : txt);
    if (r.sub) txt.append(el("small", "", rich(r.sub))); if (r.stat) txt.append(el("small", "st" + (r.ok ? " ok" : ""), rich(r.stat)));
    if (r.bar) { const i = el("i", "rk-xp"); i.style.setProperty("--f", Math.min(1, r.bar[0] / r.bar[1])); txt.append(el("span", "rk-bar flat", i)); }
    if (r.chips && r.chips.length) line.append(el("div", "t-chips", r.chips.map(([art, t, cls]) => el("span", cls || "", art ? [S.img(art, 26), t] : t))));
    if (r.btn) line.append(button(r.btn.label, r.btn.run, r.btn));
    return line;
  }
  // บริการของ NPC: ทั้งแถวเป็นปุ่ม · อีโมจินำหน้าชื่อกลายเป็นภาพหน้าแถว
  function service(it) {
    const label = String(it.label), at = label.length - plain(label).length, art = it.art || (at ? S.pic(label.slice(0, at)) : null), txt = el("span", "t-txt", el("span", "n", rich(plain(label))));
    if (it.sub) txt.append(el("small", "st", rich(it.sub)));
    const b = el("button", "t-line" + (it.live ? " live" : ""), art ? [pic(art), txt] : txt); b.type = "button"; b.disabled = it.can === false; b.addEventListener("click", it.onTap); return b;
  }
  const grid = (kids) => el("div", "t-grid", kids), sec = (t) => el("h3", "t-sec", plain(t)), mid = (kids) => el("div", "t-mid", kids), quote = (t) => el("div", "t-q", rich(t));
  const tabs = (list) => el("div", "t-tabs", list.map((t) => button(t.label, t.run, { on: t.on })));

  // o: {close: ป้ายปุ่มปิด, menu: ชื่อเมนู, onClose()}
  function create(o) {
    const layer = el("div", "hw-root"); layer.id = "rpg-panels"; document.body.appendChild(layer);
    const mk = (id, title) => {
      const f = S.frame("", title, o.close, () => o.onClose()); f.win.id = id; f.win.hidden = true; f.win.tabIndex = -1; layer.appendChild(f.win);
      f.win.addEventListener("click", (e) => { if (e.target === f.win) o.onClose(); });
      ["mousedown", "touchstart"].forEach((t) => f.win.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); // กดในแผงต้องไม่ทะลุไปโดนฉาก
      f.win.addEventListener("keydown", (e) => { if ([" ", "Enter", "Tab"].includes(e.key)) e.stopPropagation(); }); // ปุ่มลัดของเกมยังปิด/สลับแผงได้
      return f;
    };
    const P = mk("t-panel", ""), M = mk("t-sheet", o.menu); P.body.classList.add("t-body"); P.note.classList.add("t-note");
    let title = null, timer = null;
    function hide() { P.win.hidden = M.win.hidden = true; P.body.textContent = ""; title = null; }
    function show(f) { f.win.hidden = false; if (!f.win.contains(document.activeElement)) f.win.focus({ preventScroll: true }); }
    return {
      hide, isOpen: () => !P.win.hidden || !M.win.hidden,
      // แผงเดิมวาดซ้ำ = อยู่ตำแหน่งเลื่อนเดิม · d: {side, narrow}
      open(name, nodes, d) {
        d = d || {}; const same = title === name; M.win.hidden = true; P.setTitle(name); title = name;
        const draw = () => { P.body.replaceChildren(...nodes.filter(Boolean)); P.side.replaceChildren(d.side != null ? rich(d.side) : ""); P.win.classList.toggle("narrow", !!d.narrow); };
        if (same) S.keepScroll(P.win, draw); else { draw(); P.note.textContent = ""; }
        show(P); if (!same) P.body.scrollTop = 0;
      },
      // groups: [{title, cols, items:[{id, art, tone, label, badge, off, run}]}]
      menu(groups) {
        hide();
        const g = el("div", "", groups.map((G) => {
          const box = el("div", "", G.items.map((it) => {
            const b = el("button", it.off ? "no" : "", [S.med(it.art, it.tone, 52), el("span", "", plain(it.label).replace(/\s*\([A-Z]\)$/, ""))]); b.type = "button"; b.dataset.k = it.id;
            if (it.badge) b.append(el("b", "t-badge rk-badge", String(it.badge)));
            b.addEventListener("click", () => { hide(); it.run(); }); return b;
          })); box.style.setProperty("--c", G.cols || 2);
          return el("section", "", [el("h3", "", G.title), box]);
        })); g.id = "t-grid"; M.body.replaceChildren(g); show(M);
      },
      note(msg) { if (P.win.hidden) return; P.note.replaceChildren(rich(msg)); clearTimeout(timer); timer = setTimeout(() => { P.note.textContent = ""; }, 3200); },
    };
  }
  root.RpgPanel = { create, row, service, grid, sec, mid, quote, tabs, button };
})(window);
