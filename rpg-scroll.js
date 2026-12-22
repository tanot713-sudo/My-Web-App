/* rpg-scroll.js — หน้าต่างม้วนแผนที่ (ปุ่ม N): เลือกม้วนแล้วเปิดที่ Map Shrine + ป้ายสถานะแมพ
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .mp-stat{position:absolute;top:46px;left:50%;transform:translateX(-50%);background:#0b0612cc;border:1px solid #d8b4fe;border-radius:14px;padding:3px 14px;font-weight:700;font-size:12px;color:#f3e8ff;display:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
  .mp-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
  .hw button.mp-card{display:flex;flex-direction:column;justify-content:flex-start;padding:9px 11px;background:#0e0804;border:1px solid #5a4326;border-radius:6px;text-align:left;font-weight:400}
  .mp-card .t{display:flex;justify-content:space-between;font-weight:700;font-size:14px;color:#ffe9a8}.mp-card .r{color:#fde68a}
  .mp-foot{position:sticky;bottom:-14px;display:flex;justify-content:flex-end;margin:10px -14px -14px;padding:8px 14px;background:#120b06}` }));

  // host: { state(): {bag,done,best}, start(uid): bool, blocked(): เหตุผลที่เปิดไม่ได้ | "", toast(m), onToggle(open) }
  function create(host) {
    let sel = null, last = "";
    function draw(body, side) {
      const g = host.state(); side.textContent = RT("sc.done", { p1: g.done, p2: g.best || "-" });
      const list = el("div", "mp-list"); body.appendChild(list);
      g.bag.slice().sort((a, b) => b.tier - a.tier || a.uid - b.uid).forEach((w) => {
        const f = document.createDocumentFragment(), t = el("div", "t", RT("sc.tier", { p1: w.tier })); t.appendChild(el("span", "r", "+" + P.scrollAggregate(w).rew + "%"));
        f.append(t); w.mods.forEach((m) => f.append(el("div", null, P.scrollModText(m))));
        const b = btn(f, () => { sel = sel === w.uid ? null : w.uid; ui.render(); }, { cls: "mp-card", k: "scroll:" + w.uid, on: w.uid === sel }); b.querySelector(".r").title = RT("sc.reward", { p1: P.scrollAggregate(w).rew }); list.appendChild(b);
      });
      if (!g.bag.length) { body.appendChild(el("div", "hw-dim", RT("sc.none"))); return; }
      const foot = el("div", "mp-foot"); body.appendChild(foot);
      foot.appendChild(btn(RT("sc.go"), () => { const uid = sel; ui.toggle(false); host.start(uid); }, { cls: "hw-btn pri mp-go", k: "go", why: host.blocked() || (sel == null ? RT("sc.pick") : "") }));
    }
    const ui = W.create({ id: "map-root", cls: "mp-win", openCls: "mp-open", openLabel: RT("sc.open"), title: RT("sc.title"), code: "KeyN", draw, onToggle: host.onToggle, onOpen() { sel = null; } });
    const stat = el("div", "mp-stat"); document.getElementById("map-root").appendChild(stat);
    function setStatus(t) { if (t === last) return; last = t; stat.textContent = t; stat.style.display = t ? "block" : "none"; }
    return { toggle: ui.toggle, render: ui.render, setStatus, isOpen: ui.isOpen };
  }
  root.RpgScroll = { create };
})(window);
