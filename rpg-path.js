/* rpg-path.js — หน้าต่างเส้นทางวิชา (ปุ่ม T): 3 สาย × 8 ช่อง เปิดเรียงจากซ้าย
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .tr-line{margin-bottom:10px}
  .tr-nodes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.7fr) repeat(3,minmax(0,1fr)) minmax(0,1.7fr);gap:5px}
  .hw button.tr-node{min-height:54px;min-width:0;padding:4px;background:#0e0804;border:1px solid #5a4326;border-radius:6px;font-size:12px;font-weight:400;color:#cdb98a;overflow-wrap:anywhere}
  .hw button.tr-node b{display:block;color:#ffe9a8}
  .hw button.tr-node.big{border-width:2px}
  .hw button.tr-node.on{background:#4d3c17;border-color:#e8c874;color:#fff3c4}
  .hw button.tr-node.next{border-color:#86efac;color:#e4ffe9}
  @media(max-width:640px){.tr-nodes{grid-template-columns:repeat(4,minmax(0,1fr))}}
  .tr-foot{position:sticky;bottom:0;box-shadow:0 14px 0 #120b06;display:flex;align-items:center;gap:12px;min-height:58px}.tr-foot>div{flex:1}` }));

  // host: { paths(): {a,b,c}, cls(), level(), changed(), toast(m), onToggle(open) }
  function create(host) {
    let sel = null; // [สาย, ช่อง 1–8]
    const text = (n) => n.map(([s, v]) => P.fmtMod(s, v)).join(" · ");
    function draw(body, side) {
      const p = host.paths(), lines = P.PATHS[host.cls()], total = P.pathPoints(host.level());
      side.textContent = RT("p.pointsLeft", { p1: total - P.pathUsed(p), p2: total });
      P.PATH_LINES.forEach((k) => {
        const L = lines[k], box = el("div", "tr-line"), row = el("div", "tr-nodes"); box.append(el("div", "hw-sec", `${L.name} ${p[k]}/${P.PATH_LEN}`), row);
        L.nodes.forEach((n, i) => {
          const on = i < p[k], next = i === p[k] && P.pathCanAdd(p, k, host.level()), f = document.createDocumentFragment(); if (i === 7) f.append(el("b", null, L.apex)); f.append(text(n));
          const b = btn(f, () => { sel = [k, i + 1]; ui.render(); }, { cls: "tr-node" + (i === 3 || i === 7 ? " big" : "") + (on ? " on" : next ? " next" : ""), k: `node:${k}${i + 1}`, on: !!sel && sel[0] === k && sel[1] === i + 1 }); b.dataset.node = k + (i + 1); row.appendChild(b);
        });
        body.appendChild(box);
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
