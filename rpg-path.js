/* rpg-path.js — หน้าต่างเส้นทางวิชา (ปุ่ม T): 3 สาย × 8 ช่อง เปิดเรียงจากซ้าย
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .tr-win .rk-body{display:flex;flex-direction:column;overflow:hidden}
  .tr-lines{flex:1;min-height:0;padding:2px}
  .tr-line{display:grid;grid-template-columns:86px minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}.tr-line .hw-sec{margin:0;font-size:14px;line-height:1.4;text-align:center}
  .tr-nodes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.6fr) repeat(3,minmax(0,1fr)) minmax(0,1.6fr);gap:6px}
  .hw button.tr-node{min-height:62px;min-width:0;padding:4px 3px;border:0;border-radius:3px;background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px #5f4022;font-size:12px;line-height:1.4;font-weight:500;color:var(--rk-dim);overflow-wrap:anywhere}
  .hw button.tr-node b{display:block;font-weight:700;color:var(--rk-gold)}
  .hw button.tr-node.big{box-shadow:0 0 0 2px #8a5c2d}
  .hw button.tr-node.on{background:linear-gradient(#a06a2c,#5a3413);box-shadow:0 0 0 1.5px #ffd98a;color:#fff3cf}.hw button.tr-node.on b{color:#ffe9b0}
  .hw button.tr-node.next{box-shadow:0 0 0 1.5px #7fd65a,0 0 8px #7fd65a66;color:#e9ffdf}
  .hw button.tr-node[aria-pressed=true]{outline:2px solid #fff3cf;outline-offset:1px}
  @media(max-width:760px){.tr-line{grid-template-columns:minmax(0,1fr)}.tr-line .hw-sec{text-align:left}}
  @media(max-width:640px){.tr-nodes{grid-template-columns:repeat(4,minmax(0,1fr))}}
  .tr-foot{flex:none;display:flex;align-items:center;gap:12px;min-height:58px;margin-top:4px}.tr-foot>div{flex:1}.tr-foot .hw-sec{margin:0}` }));

  // host: { paths(): {a,b,c}, cls(), level(), changed(), toast(m), onToggle(open) }
  function create(host) {
    let sel = null; // [สาย, ช่อง 1–8]
    const text = (n) => n.map(([s, v]) => P.fmtMod(s, v)).join(" · ");
    function draw(body, side) {
      const p = host.paths(), lines = P.PATHS[host.cls()], total = P.pathPoints(host.level());
      side.textContent = RT("p.pointsLeft", { p1: total - P.pathUsed(p), p2: total });
      const list = el("div", "tr-lines rk-scroll"); list.dataset.s = "lines"; body.appendChild(list);
      P.PATH_LINES.forEach((k) => {
        const L = lines[k], box = el("div", "tr-line"), row = el("div", "tr-nodes"); box.append(el("div", "hw-sec", `${L.name} ${p[k]}/${P.PATH_LEN}`), row);
        L.nodes.forEach((n, i) => {
          const on = i < p[k], next = i === p[k] && P.pathCanAdd(p, k, host.level()), f = document.createDocumentFragment(); if (i === 7) f.append(el("b", null, L.apex)); f.append(text(n));
          const b = btn(f, () => { sel = [k, i + 1]; ui.render(); }, { cls: "tr-node" + (i === 3 || i === 7 ? " big" : "") + (on ? " on" : next ? " next" : ""), k: `node:${k}${i + 1}`, on: !!sel && sel[0] === k && sel[1] === i + 1 }); b.dataset.node = k + (i + 1); row.appendChild(b);
        });
        list.appendChild(box);
      });
      const foot = el("div", "tr-foot hw-box"), info = el("div"); foot.appendChild(info); body.appendChild(foot);
      if (!sel) { info.className = "hw-dim"; info.textContent = RT("p.pick"); return; }
      const [k, n] = sel, L = lines[k], on = n <= p[k];
      info.append(el("div", "hw-sec", `${L.name} ${n}${n === 8 ? " · " + L.apex : ""}`), text(L.nodes[n - 1]));
      if (on) { foot.appendChild(el("span", "hw-dim", RT("p.opened"))); return; }
      const why = n > p[k] + 1 ? RT("p.needPrev") : P.pathUsed(p) >= total ? RT("p.noPoints") : !P.pathCanAdd(p, k, host.level()) ? RT("p.oneApex") : "";
      foot.appendChild(btn(RT("p.openNode"), () => { if (!P.pathCanAdd(p, k, host.level())) return; p[k]++; if (p[k] < P.PATH_LEN) sel = [k, p[k] + 1]; host.changed(); ui.render(); }, { cls: "hw-btn pri", k: "open", why }));
    }
    const ui = W.create({ id: "tree-root", cls: "tr-win", openCls: "tr-open", openLabel: RT("m.open.path"), title: RT("p.title"), code: "KeyT", draw, onToggle: host.onToggle, onOpen() { sel = null; } });
    return { toggle: ui.toggle, render: ui.render, isOpen: ui.isOpen };
  }
  root.RpgPath = { create };
})(window);
