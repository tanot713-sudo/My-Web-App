/* rpg-school.js — หน้าต่างสำนัก (ปุ่ม J): ปิดอยู่จนผ่านบททดสอบ → เลือก 1 จาก 2 แห่ง → เปิด 8 โนด
   แต้มได้จากการผ่านม้วนแผนที่ระดับ 2/4/6/8 (ครั้งละ 2) · กติกาอยู่ใน rpg-core.js · โครงหน้าต่างอยู่ใน rpg-window.js */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn, NS = "http://www.w3.org/2000/svg";
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
  .as-pick{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .hw button.as-card{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:236px;padding:14px;border:0;border-radius:3px;background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line),inset 0 0 12px #000c;font-size:13.5px;line-height:1.6;color:#e9d6b0}
  .as-card .n{margin-top:12px;font:400 20px/30px var(--rk-disp);color:#f2cd80}
  .as-card[aria-disabled=true]{opacity:.7}
  @media(hover:hover) and (pointer:fine){.hw button.as-card:hover{background:linear-gradient(#2b1b11,#1a100a)}}
  .as-cols{display:grid;grid-template-columns:250px minmax(0,1fr);gap:18px;align-items:start}
  .as-win:has(.as-cols) .rk-side{position:absolute;right:58px;top:12px}
  .as-stage{position:relative;width:240px;height:304px}
  .hw button.as-node{position:absolute;width:46px;height:46px;min-width:46px;padding:0;transform:translate(-50%,-50%);border:0;border-radius:50%;background:${root.RpgSkin.url("ring")} center/104%,radial-gradient(circle at 50% 32%,#3a2414,#120b07 82%);font:700 16px/1 var(--rk-font);color:var(--rk-dim)}
  .hw button.as-node.big{width:52px;height:52px;font-size:20px}
  .hw button.as-node.on{background:${root.RpgSkin.url("ring")} center/104%,radial-gradient(circle at 50% 32%,#c2452f,#4a0f08 82%);color:#fff0c4}
  .hw button.as-node.can{color:#d9ffc8;box-shadow:0 0 0 2px #7fd65a,0 0 10px #7fd65a88}
  .hw button.as-node[aria-pressed=true]{outline:2.5px solid #fff3cf;outline-offset:2px}
  .as-name{display:flex;align-items:center;gap:12px;padding-right:150px}.as-name .hw-sec{margin:0;font-size:18px}` }));

  // host: { cls(), level(), best(), state(): {pick,nodes,open,trial}, bossName(k), changed(), toast(m), gold(), spendGold(n), onToggle(open) }
  function create(host) {
    let node = 1;
    const left = () => P.schoolPoints(host.best()) - host.state().nodes.length;
    const refundCost = () => 10 + 5 * host.level(), switchCost = () => 200 + 50 * host.level();
    const need = (c) => (host.gold() < c ? RT("s.needGold", { c }) : "");

    function draw(body, side) {
      const s = host.state(), cls = host.cls(), a = P.SCHOOL_BY_ID[s.pick];
      side.textContent = RT("p.pointsLeft", { p1: left(), p2: P.schoolPoints(host.best()) });
      if (!a || a.cls !== cls) {
        const why = s.open ? "" : s.trial ? RT("s.trialOn", { p1: host.bossName(s.trial) }) : host.level() < P.TRIAL_LEVEL ? RT("s.needLevel", { p1: P.TRIAL_LEVEL }) : RT("s.needTrial");
        if (why) { const d = root.RpgSkin.el("div", "hw-box", root.RpgSkin.rich("🔒 " + why)); d.style.marginBottom = "10px"; body.appendChild(d); }
        const g = el("div", "as-pick"); body.appendChild(g);
        P.SCHOOLS[cls].forEach((o) => {
          const f = document.createDocumentFragment(); f.append(root.RpgSkin.med("sc-" + o.id, "", 130), el("div", "n", o.name), el("div", null, o.desc));
          g.appendChild(btn(f, () => { s.pick = o.id; s.nodes = []; node = 1; host.changed(); ui.render(); }, { cls: "as-card", k: "school:" + o.id, why, once: true }));
        });
        return;
      }
      const cols = el("div", "as-cols"), stage = el("div", "as-stage"), info = el("div"); cols.append(stage, info); body.appendChild(cols);
      const pos = (n) => [120 + P.SCHOOL_POS[n][0], 148 - P.SCHOOL_POS[n][1]].map(Math.round), svg = document.createElementNS(NS, "svg"); svg.setAttribute("width", 240); svg.setAttribute("height", 304); stage.appendChild(svg);
      for (let n = 1; n <= 8; n++) P.SCHOOL_LINKS[n].filter((m) => m > n).forEach((m) => { const [x1, y1] = pos(n), [x2, y2] = pos(m), l = document.createElementNS(NS, "line"), both = s.nodes.includes(n) && s.nodes.includes(m); Object.entries({ x1, y1, x2, y2, stroke: both ? "#ffd98a" : "#7d5227", "stroke-width": both ? 4 : 2 }).forEach(([k, v]) => l.setAttribute(k, v)); svg.appendChild(l); });
      for (let n = 1; n <= 8; n++) {
        const kind = P.SCHOOL_KIND[n], on = s.nodes.includes(n), can = !on && left() > 0 && P.schoolCanAlloc(s, n, cls), [x, y] = pos(n);
        const b = btn(kind === "key" ? "◆" : kind === "major" ? "★" : String(n), () => { node = n; ui.render(); }, { cls: "as-node" + (kind === "key" ? " key big" : kind === "major" ? " big" : "") + (on ? " on" : can ? " can" : ""), k: "node:" + n, on: node === n });
        b.style.left = x + "px"; b.style.top = y + "px"; b.dataset.node = n; b.setAttribute("aria-label", a.nodes[n - 1][0]); stage.appendChild(b);
      }
      const d = a.nodes[node - 1], on = s.nodes.includes(node), box = el("div", "hw-box"), acts = el("div", "hw-acts");
      box.append(el("div", "hw-sec", d[0])); d[1].forEach(([k, v]) => box.appendChild(el("div", null, P.fmtMod(k, v))));
      if (on) acts.appendChild(btn(RT("s.refund", { c: refundCost() }), () => { host.spendGold(refundCost()); s.nodes.splice(s.nodes.indexOf(node), 1); host.changed(); ui.render(); }, { k: "refund", once: true, why: P.schoolCanRefund(s, node) ? need(refundCost()) : RT("s.cantRefund") }));
      else acts.appendChild(btn(RT("p.openNode"), () => { s.nodes.push(node); host.changed(); ui.render(); }, { cls: "hw-btn pri", k: "open", why: !P.schoolCanAlloc(s, node, cls) ? RT("p.needAdjacent") : left() <= 0 ? RT("s.noPoints") : "" }));
      box.appendChild(acts);
      const sw = el("div", "hw-acts"); sw.appendChild(btn(RT("s.switch", { c: switchCost() }), () => { host.spendGold(switchCost()); s.pick = null; s.nodes = []; host.changed(); ui.render(); }, { k: "switch", why: need(switchCost()), ask: RT("s.confirm", { c: switchCost() }) }));
      const name = el("div", "as-name"), txt = el("div"); txt.append(el("div", "hw-sec", a.name), el("div", "hw-dim", a.desc)); name.append(root.RpgSkin.med("sc-" + a.id, "", 60), txt);
      info.append(name, box, sw); box.style.marginTop = "8px";
    }
    const ui = W.create({ id: "school-root", cls: "as-win narrow", openCls: "as-open", openLabel: RT("m.open.school"), title: RT("s.title"), code: "KeyJ", draw, onToggle: host.onToggle, onOpen() { node = 1; } });
    return { toggle: ui.toggle, render: ui.render, isOpen: ui.isOpen };
  }
  root.RpgSchool = { create };
})(window);
