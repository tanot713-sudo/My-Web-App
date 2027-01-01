/* rpg-yant.js — หน้าต่างยันต์ (ปุ่ม G): อุปกรณ์ 5 ชิ้นที่มีช่อง + กระเป๋ายันต์ + รวม/ขาย + ร้านของฤๅษี
   กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn, ART = root.RpgArt;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .yantSkill-win .rk-body{overflow:hidden}
  .ya-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;height:100%}
  .ya-cols>div{min-height:0;display:flex;flex-direction:column}.ya-cols .rk-scroll{padding:2px;margin:-2px}
  .ya-piece{position:relative}.ya-piece .hw-row{padding-right:84px}.hw .ya-piece .hw-row.has{opacity:1}.ya-piece .hw-row.can{box-shadow:0 0 0 2px #7fd65a,0 0 9px #7fd65a88}
  .ya-piece .hw-btn{position:absolute;right:8px;top:50%;margin-top:-22px;min-height:44px;padding:4px 13px}
  .ya-piece .hw-row:not(.has){opacity:.55}
  .ya-gem{position:relative}.ya-gem>.rk-ic+.rk-ic{position:absolute;right:-7px;bottom:-4px}
  .ya-hole{position:absolute;right:20px;top:50%;width:25px;height:25px;margin-top:-13px;transform:rotate(45deg);box-shadow:inset 0 0 0 2px #a56f35;background:#0d0705;pointer-events:none}
  .ya-more{margin:-1px 0 2px}.ya-more .hw-acts{flex-wrap:nowrap}.ya-more .hw-acts>.pri{flex:1}
  @media(max-width:660px) and (min-height:480px){.yantSkill-win .rk-body{overflow:auto}.ya-cols{grid-template-columns:minmax(0,1fr);height:auto}}` }));

  // host: { gear(), skills(): [{name,icon,kind}], canMerge(), atShop(), gold(), addGold(n), changed(), toast(m), onToggle(open) }
  function create(host) {
    let sel = null, tab = "bag";
    const say = (r) => { host.toast(r.ok ? "✨ " + r.msg : "⚠️ " + r.msg); if (r.ok) host.changed(); ui.render(); };
    const elemText = (id) => `${P.SLOTS.weapon.name} ${P.yantEffect(id, "weapon")} · ${P.SLOTS.body.name} ${P.yantEffect(id, "body")}`;
    const effect = (id) => (P.yantParse(id).skill ? P.yantSkillDesc(id) : elemText(id));

    function pieces() {
      const g = host.gear(), box = el("div", "hw-list rk-scroll"); box.dataset.s = "pieces";
      P.YANT_SLOTS.forEach((k) => {
        const it = g.eq[k], y = it && it.yant, wrap = el("div", "ya-piece");
        const pic = el("span", "ya-gem"); pic.append(it ? ART.item(it, 38) : ART.slot(k, 38)); if (y) pic.append(ART.yant(y, 24));
        const b = btn(W.row("button", pic, it ? P.itemName(it) : P.SLOTS[k].name, !it ? RT("u.empty") : y ? `${P.yantName(y)} · ${P.yantEffect(y, k)}` : RT("c.lineSlot")), () => { const id = sel; if (!(g.yants[id] > 1)) sel = null; say(P.setYant(it, id, g.yants)); },
          { cls: "hw-row" + (it ? " has" : "") + (sel && it ? " can" : ""), k: "piece:" + k, why: !it ? RT("y.noItem") : !sel ? RT("y.pickFirst") : "" });
        b.dataset.piece = k; wrap.appendChild(b);
        if (y) wrap.appendChild(btn(RT("y.takeOff"), () => say(P.setYant(it, null, g.yants)), { k: "off:" + k })); else if (it) wrap.appendChild(el("i", "ya-hole"));
        box.appendChild(wrap);
      });
      return box;
    }
    function more(id) {
      const g = host.gear(), r = P.yantParse(id), box = el("div", "hw-box ya-more"), acts = el("div", "hw-acts"); acts.style.marginTop = "0";
      if (r.skill) { const fit = host.skills().filter((s) => P.yantSkillFits(r.key, s.kind)); const d = el("div", null, fit.length ? fit.map((s) => s.name).join(" · ") : RT("y.noFit")); d.style.marginBottom = "8px"; if (!fit.length) d.className = "hw-dim"; box.appendChild(d); }
      if (r.tier < 2) acts.appendChild(btn(RT("y.merge", { p1: P.yantName(r.key + ":" + (r.tier + 1)) }), () => { const m = P.mergeYant(g.yants, id); if (m.ok && !g.yants[id]) sel = m.id; say(m); }, { cls: "hw-btn pri", k: "merge", why: g.yants[id] < P.YANT_MERGE ? RT("c.needThree") : !host.canMerge() ? RT("m.forge.far") : "" }));
      acts.appendChild(btn(RT("u.sell", { p1: P.yantSellPrice(id) }), () => { if (!P.yantTake(g.yants, id)) return; host.addGold(P.yantSellPrice(id)); if (!g.yants[id]) sel = null; host.changed(); ui.render(); }, { k: "sell" }));
      box.appendChild(acts); return box;
    }
    function bag() {
      const g = host.gear(), box = el("div", "hw-list rk-scroll"), ids = P.yantSort(Object.keys(g.yants)).filter((id) => g.yants[id] > 0);
      if (!ids.length) box.appendChild(el("div", "hw-dim", RT("u.yantNone")));
      box.dataset.s = "bag";
      ids.forEach((id) => {
        const b = btn(W.row("button", ART.yant(id, 38), P.yantName(id), effect(id), "×" + g.yants[id]), () => { sel = sel === id ? null : id; ui.render(); }, { cls: "hw-row", k: "yant:" + id, on: sel === id }); b.dataset.yant = id;
        box.appendChild(b); if (sel === id) box.appendChild(more(id));
      });
      return box;
    }
    function shop() {
      const box = el("div", "hw-list rk-scroll"); box.dataset.s = "shop";
      [...P.YANT_ELEM_ORDER, ...P.YANT_SKILL_ORDER].map((k) => k + ":0").forEach((id) => {
        const price = P.yantBuyPrice(id), r = W.row("div", ART.yant(id, 38), P.yantName(id), effect(id));
        r.append(btn(RT("u.buy", { p1: price }), () => { host.addGold(-price); P.yantGive(host.gear().yants, id); host.toast(RT("m.gotElemYant", { p1: P.yantIcon(id), p2: P.yantName(id), n: 1 })); host.changed(); ui.render(); }, { k: "buy:" + id, why: host.gold() < price ? RT("m.shop.noGold") : "" })); box.appendChild(r);
      });
      return box;
    }
    function draw(body, side) {
      if (sel && !(host.gear().yants[sel] > 0)) sel = null;
      side.append(W.gold(host.gold()));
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
