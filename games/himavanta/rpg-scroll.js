/* rpg-scroll.js — แท่นMap Scroll: เลือก Map Scroll แล้วเปิดแมพ (กด N) + ป้ายสถานะแมพ
   ใช้ RpgCore จาก rpg-core.js ; DOM ล้วน ไม่ยุ่งกับ Phaser */
(function (root) {
  "use strict";
  const P = root.RpgCore;
  const css = `
  #map-root{position:fixed;inset:0;z-index:53;pointer-events:none;font-family:'Noto Sans Thai',system-ui,sans-serif;color:#eadcb8}
  #map-root *{box-sizing:border-box}
  .mp-open{pointer-events:auto;position:absolute;left:316px;bottom:184px;background:linear-gradient(#4a2f5f,#1d1028);border:1px solid #d8b4fe;border-radius:6px;color:#f3e8ff;font:700 12px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .mp-open:hover{background:linear-gradient(#5f3d7a,#2a1739)}
  .mp-stat{position:absolute;top:46px;left:50%;transform:translateX(-50%);background:#0b0612cc;border:1px solid #d8b4fe;border-radius:14px;padding:3px 14px;font:700 12px 'Noto Sans Thai',sans-serif;color:#f3e8ff;display:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
  .mp-win{display:none;pointer-events:auto;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(760px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;
    background:linear-gradient(#1a1020,#0a0610);border:2px solid #8b5fb0;border-radius:6px;box-shadow:0 10px 40px #000c,inset 0 0 30px #000;padding:12px 14px}
  .mp-win.open{display:block}
  .mp-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px}
  .mp-h b{font:700 18px 'Noto Sans Thai',serif;color:#f3e8ff}
  .mp-h small{color:#a78bba;margin-left:auto}
  .mp-x,.mp-go{background:linear-gradient(#5a3a72,#2a1739);border:1px solid #d8b4fe;color:#f3e8ff;border-radius:5px;cursor:pointer;padding:3px 10px;font:700 12px 'Noto Sans Thai',sans-serif}
  .mp-go{background:linear-gradient(#7a3a9a,#3a1550);padding:6px 16px;font-size:13px}
  .mp-go[disabled]{opacity:.4;cursor:not-allowed}
  .mp-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
  .mp-card{border:1px solid #4a3560;background:#00000066;border-radius:6px;padding:7px 9px;cursor:pointer;font-size:12px;line-height:1.5}
  .mp-card:hover{border-color:#d8b4fe}
  .mp-card.sel{border-color:#7dd3fc;box-shadow:0 0 10px #7dd3fc88}
  .mp-card .t{font-weight:700;font-size:14px;color:#e9d5ff}
  .mp-card .r{color:#fde68a;font-size:11px}
  .mp-card .m{color:#9ec5ff}
  .mp-foot{margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .mp-sec{font:700 12px 'Noto Sans Thai',sans-serif;color:#c4a5e0;margin:12px 0 6px}
  .mp-node{display:flex;align-items:center;gap:9px;border:1px solid #4a3560;background:#00000066;border-radius:6px;padding:6px 9px;margin-bottom:5px;cursor:pointer;font-size:12px}
  .mp-node:hover{border-color:#d8b4fe}.mp-node.full{opacity:.6}.mp-node .ic{font-size:20px;width:26px;text-align:center}.mp-node .tx{flex:1}.mp-node .tx b{font-size:13px;color:#e9d5ff}.mp-node .rk{color:#fde68a;font-weight:700;white-space:nowrap}
  .mp-kits{display:flex;gap:6px;margin:4px 0 8px;flex-wrap:wrap}.mp-kit{cursor:pointer;border:1px solid #4a3560;border-radius:5px;padding:3px 9px;font-size:12px;background:#00000066}.mp-kit.sel{border-color:#7dd3fc;box-shadow:0 0 8px #7dd3fc88}
  .mp-hint{font-size:11px;color:#8a7a9a;margin-top:8px;text-align:center}
  `;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // host: { state(): {bag,done,best}, start(uid): bool, inWorld(): bool, toast(m), onToggle(open) }
  function create(host) {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div"); rootEl.id = "map-root"; document.body.appendChild(rootEl);
    const btn = el("button", "mp-open", "🗺️ แมพ (N)"); rootEl.appendChild(btn);
    const stat = el("div", "mp-stat"); rootEl.appendChild(stat);
    const win = el("div", "mp-win"); rootEl.appendChild(win);
    let open = false, sel = null, lastStat = "";

    function render() {
      const g = host.state(); win.innerHTML = "";
      const h = el("div", "mp-h"); h.appendChild(el("b", null, "🗺️ แท่นMap Scroll")); h.appendChild(el("small", null, `สำเร็จแล้ว ${g.done} แมพ · เทียร์สูงสุด ${g.best || "-"}`));
      const x = el("button", "mp-x", "✕"); x.onclick = () => toggle(false); h.appendChild(x); win.appendChild(h);
      const list = el("div", "mp-list"); win.appendChild(list);
      g.bag.slice().sort((a, b) => b.tier - a.tier || a.uid - b.uid).forEach((w) => {
        const A = P.scrollAggregate(w), c = el("div", "mp-card" + (w.uid === sel ? " sel" : ""));
        c.appendChild(el("div", "t", `🗺️ Map Scroll เทียร์ ${w.tier}`));
        w.mods.forEach((m) => c.appendChild(el("div", "m", P.scrollModText(m))));
        c.appendChild(el("div", "r", `รางวัล +${A.rew}%`));
        c.onclick = () => { sel = sel === w.uid ? null : w.uid; render(); };
        list.appendChild(c);
      });
      if (!g.bag.length) win.appendChild(el("div", "mp-hint", "ยังไม่มี Map Scroll"));
      const foot = el("div", "mp-foot"); win.appendChild(foot);
      const go = el("button", "mp-go", "เปิดแมพ ▶"); go.disabled = sel == null || !g.bag.some((w) => w.uid === sel);
      go.onclick = () => { if (!host.inWorld()) return host.toast("เปิดแมพได้เฉพาะในโลกภายนอก"); const uid = sel; sel = null; toggle(false); host.start(uid); };
      foot.appendChild(go);
    }
    function toggle(v) { open = v == null ? !open : v; win.classList.toggle("open", open); if (open) { sel = null; render(); } host.onToggle && host.onToggle(open); }
    btn.onclick = () => toggle();
    root.addEventListener("keydown", (e) => {
      if (e.code === "KeyN" && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { toggle(false); e.stopPropagation(); }
    }, true);
    function setStatus(t) { if (t === lastStat) return; lastStat = t; stat.textContent = t; stat.style.display = t ? "block" : "none"; }
    return { toggle, render, setStatus, isOpen: () => open };
  }
  root.RpgScroll = { create };
})(window);
