/* rpg-scroll.js — หน้าต่างม้วนแผนที่ (ปุ่ม N): เลือกม้วนแล้วเปิดที่ Map Shrine + ป้ายสถานะแมพ
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .mp-stat{position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;padding:3px 14px;background:#120b07d9;box-shadow:0 0 0 1px #a56f35;border-radius:3px;font:600 13px/20px var(--rk-font);color:var(--rk-hi);white-space:nowrap;max-width:46vw;overflow:hidden;text-overflow:ellipsis}
  body:not(.rpg-touch) .mp-stat{top:112px;bottom:auto}
  .mp-win .rk-body{display:flex;flex-direction:column;overflow:hidden}
  .mp-list{flex:1;min-height:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));align-content:start;grid-auto-rows:max-content;gap:26px 9px;padding:18px 3px}
  .hw button.mp-card{display:flex;flex-direction:column;justify-content:flex-start;padding:10px 26px;border:0;border-radius:3px;background:none;border-image:none;position:relative;isolation:isolate;text-align:left;font-weight:600;font-size:13px;line-height:20px;color:#3a2110}
  .mp-card::before{content:"";position:absolute;z-index:-1;inset:-16px -3px;border-style:solid;border-width:0 16px;border-image:${root.RpgSkin.url("scroll")} 0 44 fill/0 16px stretch;filter:drop-shadow(0 2px 3px #000a)}
  .hw button.mp-card[aria-pressed=true]::before{filter:drop-shadow(0 0 2px #ffd45e) drop-shadow(0 0 7px #ffb84a)}
  .mp-card .t{display:flex;justify-content:space-between;font:400 16px/24px var(--rk-disp);color:#5a100a}
  .mp-foot{flex:none;display:flex;justify-content:flex-end;padding-top:8px}.mp-foot .hw-btn{min-width:180px;min-height:44px}` }));

  // host: { state(): {bag,done,best}, start(uid): bool, blocked(): เหตุผลที่เปิดไม่ได้ | "", toast(m), onToggle(open) }
  function create(host) {
    let sel = null, last = "";
    function draw(body, side) {
      const g = host.state(); side.textContent = RT("sc.done", { p1: g.done, p2: g.best || "-" });
      const list = el("div", "mp-list rk-scroll"); list.dataset.s = "list"; body.appendChild(list);
      g.bag.slice().sort((a, b) => b.tier - a.tier || a.uid - b.uid).forEach((w) => {
        const f = document.createDocumentFragment(), t = el("div", "t", RT("sc.tier", { p1: w.tier })); t.appendChild(el("span", "r", "+" + P.scrollAggregate(w).rew + "%"));
        f.append(t); w.mods.forEach((m) => f.append(el("div", null, P.scrollModText(m))));
        const b = btn(f, () => { sel = sel === w.uid ? null : w.uid; ui.render(); }, { cls: "mp-card", k: "scroll:" + w.uid, on: w.uid === sel }); b.querySelector(".r").title = RT("sc.reward", { p1: P.scrollAggregate(w).rew }); list.appendChild(b);
      });
      if (!g.bag.length) { list.appendChild(el("div", "hw-dim", RT("sc.none"))); return; }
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
