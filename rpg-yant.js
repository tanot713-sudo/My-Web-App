/* rpg-yant.js — หน้าต่างยันต์ (ปุ่ม G): อุปกรณ์ 5 ชิ้นที่มีช่อง + กระเป๋ายันต์ + รวม/ขาย + ร้านของฤๅษี
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .ya-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
  .ya-piece{display:flex;gap:6px}.ya-piece .hw-row{flex:1;min-width:0}.hw .ya-piece .hw-row.has{opacity:1}.ya-piece .hw-row.can{border-color:#4ade80}
  .ya-more{margin:-2px 0 4px;padding:8px 10px}
  @media(max-width:640px){.ya-cols{grid-template-columns:1fr}}` }));

  // host: { gear(), skills(): [{name,icon,kind}], canMerge(), atShop(), gold(), addGold(n), changed(), toast(m), onToggle(open) }
  function create(host) {
    let sel = null, tab = "bag";
    const say = (r) => { host.toast(r.ok ? "✨ " + r.msg : "⚠️ " + r.msg); if (r.ok) host.changed(); ui.render(); };
    const elemText = (id) => `${P.SLOTS.weapon.name} ${P.yantEffect(id, "weapon")} · ${P.SLOTS.body.name} ${P.yantEffect(id, "body")}`;
    const effect = (id) => (P.yantParse(id).skill ? P.yantSkillDesc(id) : elemText(id));

    function pieces() {
      const g = host.gear(), box = el("div", "hw-list");
      P.YANT_SLOTS.forEach((k) => {
        const it = g.eq[k], y = it && it.yant, wrap = el("div", "ya-piece");
        const b = btn(W.row("button", y ? P.yantIcon(y) : "◇", it ? P.itemName(it) : P.SLOTS[k].name, !it ? RT("u.empty") : y ? `${P.yantName(y)} · ${P.yantEffect(y, k)}` : RT("c.lineSlot")), () => { const id = sel; if (!(g.yants[id] > 1)) sel = null; say(P.setYant(it, id, g.yants)); },
          { cls: "hw-row" + (it ? " has" : "") + (sel && it ? " can" : ""), k: "piece:" + k, why: !it ? RT("y.noItem") : !sel ? RT("y.pickFirst") : "" });
        b.dataset.piece = k; wrap.appendChild(b);
        if (y) wrap.appendChild(btn(RT("y.takeOff"), () => say(P.setYant(it, null, g.yants)), { k: "off:" + k }));
        box.appendChild(wrap);
      });
      return box;
    }
    function more(id) {
      const g = host.gear(), r = P.yantParse(id), box = el("div", "hw-box ya-more"), acts = el("div", "hw-acts"); acts.style.marginTop = "0";
      if (r.skill) { const fit = host.skills().filter((s) => P.yantSkillFits(r.key, s.kind)); const d = el("div", null, fit.length ? fit.map((s) => s.icon + " " + s.name).join(" · ") : RT("y.noFit")); d.style.marginBottom = "8px"; if (!fit.length) d.className = "hw-dim"; box.appendChild(d); }
      if (r.tier < 2) acts.appendChild(btn(RT("y.merge", { p1: P.yantName(r.key + ":" + (r.tier + 1)) }), () => { const m = P.mergeYant(g.yants, id); if (m.ok && !g.yants[id]) sel = m.id; say(m); }, { k: "merge", why: g.yants[id] < P.YANT_MERGE ? RT("c.needThree") : !host.canMerge() ? RT("m.forge.far") : "" }));
      acts.appendChild(btn(RT("u.sell", { p1: P.yantSellPrice(id) }), () => { if (!P.yantTake(g.yants, id)) return; host.addGold(P.yantSellPrice(id)); if (!g.yants[id]) sel = null; host.changed(); ui.render(); }, { k: "sell" }));
      box.appendChild(acts); return box;
    }
    function bag() {
      const g = host.gear(), box = el("div", "hw-list"), ids = P.yantSort(Object.keys(g.yants)).filter((id) => g.yants[id] > 0);
      if (!ids.length) box.appendChild(el("div", "hw-dim", RT("u.yantNone")));
      ids.forEach((id) => {
        const b = btn(W.row("button", P.yantIcon(id), P.yantName(id), effect(id), "×" + g.yants[id]), () => { sel = sel === id ? null : id; ui.render(); }, { cls: "hw-row", k: "yant:" + id, on: sel === id }); b.dataset.yant = id;
        box.appendChild(b); if (sel === id) box.appendChild(more(id));
      });
      return box;
    }
    function shop() {
      const box = el("div", "hw-list");
      [...P.YANT_ELEM_ORDER, ...P.YANT_SKILL_ORDER].map((k) => k + ":0").forEach((id) => {
        const price = P.yantBuyPrice(id), r = W.row("div", P.yantIcon(id), P.yantName(id), effect(id));
        r.append(btn(RT("u.buy", { p1: price }), () => { host.addGold(-price); P.yantGive(host.gear().yants, id); host.toast(RT("m.gotElemYant", { p1: P.yantIcon(id), p2: P.yantName(id), n: 1 })); host.changed(); ui.render(); }, { k: "buy:" + id, why: host.gold() < price ? RT("m.shop.noGold") : "" })); box.appendChild(r);
      });
      return box;
    }
    function draw(body, side) {
      if (sel && !(host.gear().yants[sel] > 0)) sel = null;
      side.textContent = RT("u.gold") + host.gold().toLocaleString();
      const cols = el("div", "ya-cols"), right = el("div"); cols.append(pieces(), right); body.appendChild(cols);
      if (host.atShop()) {
        const tabs = el("div", "hw-tabs"); [["bag", RT("u.tab.bag")], ["shop", RT("y.tab.shop")]].forEach(([k, l]) => tabs.appendChild(btn(l, () => { tab = k; ui.render(); }, { k: "tab:" + k, on: tab === k }))); right.appendChild(tabs);
      } else tab = "bag";
      right.appendChild(tab === "shop" ? shop() : bag());
    }
    const ui = W.create({ id: "yantSkill-root", cls: "yantSkill-win", openCls: "yantSkill-open", openLabel: RT("m.open.yantSkill"), title: RT("y.title"), code: "KeyG", draw, onToggle: host.onToggle,
      onOpen() { sel = null; tab = "bag"; }, onEsc() { if (!sel) return false; sel = null; ui.render(); return true; } });
    return { toggle: ui.toggle, render: ui.render, isOpen: ui.isOpen, openShop() { ui.toggle(true); tab = "shop"; ui.render(); } };
  }
  root.RpgYant = { create };
})(window);
