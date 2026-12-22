/* rpg-ui.js — หน้าต่างกระเป๋า/ช่องสวมใส่/คราฟต์ และ HUD แฟลสก์+ES (DOM ซ้อนบน canvas)
   ใช้ RpgCore จาก rpg-core.js ; ไม่ยุ่งกับ Phaser เลย สื่อสารผ่าน host callbacks */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T;
  const css = `
  #rpg-root{position:fixed;inset:0;z-index:50;pointer-events:none;font-family:'Noto Sans Thai',system-ui,sans-serif;color:#eadcb8}
  #rpg-root *{box-sizing:border-box}
  .rpg-ico{display:block;filter:drop-shadow(0 2px 2px #000c)}
  .stone-icon{display:inline-block;border-radius:50%;flex:none}
  /* HUD */
  .rpg-hud{position:absolute;left:10px;bottom:108px;display:flex;gap:6px;align-items:flex-end;pointer-events:auto;user-select:none}
  .rpg-flask{width:52px;height:70px;position:relative;cursor:pointer;filter:drop-shadow(0 3px 4px #000c);transition:transform .1s}
  .rpg-flask:hover{transform:translateY(-2px)}.rpg-flask:active{transform:scale(.95)}
  .rpg-flask .liq{transition:y .3s ease}.rpg-flask .wave{transition:y .3s ease}
  .rpg-flask .key{position:absolute;top:22px;left:50%;transform:translateX(-50%);font:700 12px serif;color:#fff;text-shadow:0 0 4px #000,0 1px 2px #000;pointer-events:none}
  .rpg-flask .num{position:absolute;bottom:3px;left:50%;transform:translateX(-50%);font:700 11px sans-serif;color:#fff;text-shadow:0 0 3px #000,0 1px 2px #000;pointer-events:none}
  .rpg-flask.low{filter:grayscale(.6) drop-shadow(0 3px 4px #000c)}
  .rpg-flask.ready{animation:rpg-glow 2.4s ease-in-out infinite}
  @keyframes rpg-glow{50%{filter:drop-shadow(0 0 7px var(--fc)) drop-shadow(0 3px 4px #000c)}}
  .rpg-side{display:flex;flex-direction:column;gap:3px;width:104px;padding-bottom:4px}
  .rpg-bar{height:9px;border:1px solid #000;border-radius:5px;background:linear-gradient(#050302,#150d07);overflow:hidden;box-shadow:0 0 0 1px #8a6a2a88,inset 0 1px 2px #000}
  .rpg-bar i{display:block;height:100%;transition:width .15s;box-shadow:inset 0 2px 0 #fff4}
  .rpg-cap{font:700 10px 'Noto Sans Thai',sans-serif;display:flex;justify-content:space-between;text-shadow:0 0 3px #000,0 1px 1px #000;color:#f6e7bd}
  .rpg-status{position:absolute;left:10px;bottom:218px;display:flex;gap:4px;pointer-events:none}
  .rpg-chip{background:#000b;border:1px solid #e8c874;border-radius:10px;padding:1px 7px;font:700 12px 'Noto Sans Thai',sans-serif;color:#f6e7bd}
  .rpg-open{pointer-events:auto;position:absolute;left:10px;bottom:184px;background:linear-gradient(#5a4122,#2a1d10);border:1px solid #e8c874;border-radius:6px;color:#f6e7bd;font:700 12px 'Noto Sans Thai',sans-serif;padding:5px 12px;cursor:pointer;box-shadow:0 2px 6px #000a,inset 0 1px 0 #fff3}
  .rpg-open:hover{background:linear-gradient(#73532c,#3a2a14)}
  /* หน้าต่าง */
  .rpg-win{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(800px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;
    background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' seed='4'/><feColorMatrix values='0 0 0 0 .55  0 0 0 0 .42  0 0 0 0 .25  0 0 0 .22 0'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>"),radial-gradient(ellipse at 50% 0,#4a3a26 0,#2a2016 55%,#18110a 100%);border:3px solid #7a5a2a;border-image:linear-gradient(135deg,#e0c070,#8a6224 40%,#4a3210 60%,#c9a24a) 1;border-radius:0;padding:12px 14px 14px;pointer-events:auto;display:none;
    box-shadow:0 0 0 1px #000,0 0 0 5px #3a2a14,0 0 0 6px #b8923f,0 16px 50px #000e,inset 0 0 50px #000b,inset 0 2px 0 #fff2}
  .rpg-win.open{display:block;animation:rpg-in .14s ease-out}
  @keyframes rpg-in{from{opacity:0;transform:translate(-50%,-48%) scale(.97)}}
  .rpg-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid transparent;border-image:linear-gradient(90deg,transparent,#c9a24a,transparent) 1}
  .rpg-head h3{margin:0;font:700 17px 'Noto Sans Thai',serif;letter-spacing:.5px;background:linear-gradient(#fff2b8,#c98d22);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #000)}
  .rpg-btn{background:linear-gradient(#6b3a1c,#3a1c0b);border:2px solid #b8923f;border-radius:3px;color:#f6e7bd;padding:5px 12px;font:600 12px 'Noto Sans Thai',sans-serif;cursor:pointer;text-shadow:0 1px 1px #000;box-shadow:0 0 0 1px #000,inset 0 1px 0 #fff3}
  .rpg-btn:hover{background:linear-gradient(#73532c,#4a3519)}.rpg-btn[disabled]{opacity:.4;cursor:default}
  .rpg-btn.pri{background:linear-gradient(#a8421f,#5a1e0b);border-color:#f0c060}
  .rpg-cols{display:grid;grid-template-columns:236px 1fr;gap:14px}
  @media(max-width:640px){.rpg-cols{grid-template-columns:1fr}}
  .rpg-eq{display:grid;grid-template-columns:repeat(3,68px);gap:6px;justify-content:center}
  .rpg-slot,.rpg-cell{width:100%;aspect-ratio:1;background:radial-gradient(circle at 50% 35%,var(--rc,#2d251a) 0,#120d07 80%);border:2px solid var(--rb,#4a3a22);border-radius:2px;display:grid;place-items:center;position:relative;cursor:pointer;
    box-shadow:inset 0 0 10px #000d,0 0 var(--rg,0px) var(--rb,transparent);transition:transform .08s,box-shadow .15s}
  .rpg-slot:hover,.rpg-cell:hover{transform:translateY(-1px);box-shadow:inset 0 0 10px #000d,0 0 12px var(--rb,#c9a24a)}
  .rpg-slot .lbl{position:absolute;bottom:1px;font-size:9px;color:#7a6642;pointer-events:none}
  .rpg-slot.sel,.rpg-cell.sel{outline:2px solid #fff;outline-offset:1px}
  .rpg-slot.can,.rpg-cell.can{box-shadow:inset 0 0 0 2px #4ade80,0 0 10px #4ade8088}
  .rpg-cell .badge,.rpg-slot .badge{position:absolute;right:3px;top:1px;font:700 9px sans-serif;text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none}
  .rpg-uniq{animation:rpg-shim 2.6s linear infinite}
  @keyframes rpg-shim{50%{box-shadow:inset 0 0 10px #000d,0 0 14px #e07b39}}
  .rpg-bag{display:grid;grid-template-columns:repeat(8,minmax(0,54px));gap:4px;justify-content:center}
  .rpg-stats{font-size:11px;line-height:1.6;margin-top:10px;background:linear-gradient(#0d0804aa,#1a1109aa);border:1px solid #3d2c15;border-radius:6px;padding:6px 10px;columns:1}
  .rpg-stats div{display:flex;justify-content:space-between;border-bottom:1px dotted #3d2c15}
  .rpg-stats b{color:#d9b866;font-weight:600}
  .rpg-cur{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
  .rpg-stone{display:flex;align-items:center;gap:5px;background:linear-gradient(#1b120a,#0f0905);border:1px solid #5a4326;border-radius:14px;padding:3px 9px 3px 4px;font:700 12px sans-serif;cursor:pointer;transition:transform .08s}
  .rpg-stone:hover{transform:translateY(-1px);border-color:#c9a24a}
  .rpg-stone.sel{outline:2px solid #fff;background:#3a2a14}.rpg-stone.zero{opacity:.35}
  .rpg-detail{margin-top:10px;background:linear-gradient(#17100a,#0c0704);border:2px solid #5a4326;border-radius:2px;box-shadow:inset 0 0 14px #000;min-height:100px;font-size:12px;line-height:1.55;overflow:hidden}
  .rpg-detail .pad{padding:8px 12px}
  .rpg-detail .hd{padding:7px 10px 6px;text-align:center;border-bottom:1px solid #000;background:linear-gradient(#ffffff14,#00000066),var(--rc2,#222)}
  .rpg-detail .nm{font:700 15px 'Noto Sans Thai',sans-serif;text-shadow:0 1px 2px #000}
  .rpg-detail .sub{font-size:11px;opacity:.8}
  .rpg-detail .mods{text-align:center;padding:6px 12px 4px;line-height:1.42}
  .rpg-detail .sep{height:1px;margin:5px auto;width:70%;background:linear-gradient(90deg,transparent,#8a6a2a,transparent)}
  .rpg-detail .imp{color:#9ec5ff}.rpg-detail .aff{color:#97a6ff}.rpg-detail .bad{color:#ff7b7b}.rpg-detail .base{color:#d6cdb4}.rpg-detail .unique{color:#e8944a}.rpg-detail .yantElem{color:#7dd3fc}.rpg-detail .yantslot{color:#94a3b8}.rpg-detail .cor{color:#f87171;font-weight:700}.rpg-cell .corm,.rpg-slot .corm{position:absolute;top:1px;left:3px;font-size:10px;color:#f87171}
  .rpg-cell .sock,.rpg-slot .sock{position:absolute;left:2px;bottom:0;font:9px/1 sans-serif;color:#7dd3fc;text-shadow:0 0 2px #000,0 1px 1px #000;pointer-events:none}
  .rpg-yantElems{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px}.rpg-yantElem{background:#1a130b;border:1px solid #6b5630;border-radius:5px;padding:2px 6px;font:12px sans-serif;color:#e8d6a8;cursor:pointer}.rpg-yantElem.sel{border-color:#7dd3fc;box-shadow:0 0 0 1px #7dd3fc}.rpg-yantElem.none{opacity:.55;cursor:default}
  .rpg-detail .tier{color:#7a6a4a;font-size:9px;margin-left:6px;border:1px solid #5a4326;border-radius:3px;padding:0 3px}
  .rpg-detail .cmp{margin:0 12px 6px;padding-top:5px;border-top:1px dashed #3d2c15;font-size:11px;text-align:center}
  .rpg-detail .acts{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:6px 12px 0}
  .rpg-up{color:#4ade80}.rpg-dn{color:#f87171}
  .rpg-hint{font-size:11px;color:#8a7650;margin-top:8px;text-align:center}
  .rpg-gold{font:700 13px sans-serif;color:#ffe08a;text-shadow:0 1px 2px #000}
  `;

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function create(host) {
    // host: { state(): gear, stats(): sumStats, changed(), toast(msg), gold(): n, addGold(n), onEquipChange(), canAct(): bool }
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div"); rootEl.id = "rpg-root"; document.body.appendChild(rootEl);
    const ART = root.RpgArt; rootEl.insertAdjacentHTML("afterbegin", ART.DEFS);
    let sel = null;            // {from:'bag'|'eq', key}
    let stone = null;            // ชื่อหินหลอมที่ถืออยู่
    let yantElem = null;           // รหัสยันต์ที่ถืออยู่ (เช่น fire:1)
    let open = false;

    // ----- HUD -----
    const hud = el("div", "rpg-hud"); rootEl.appendChild(hud);
    let flaskUid = 0;
    const mkFlask = (kind, key) => {
      const d = P.FLASK_DEFS[kind], f = el("div", "rpg-flask"); f.title = RT("u.flaskTitle", { p1: d.name, key }); f.style.setProperty("--fc", d.color);
      f.innerHTML = ART.flaskSvg(kind, d.color, ++flaskUid);
      f.append(el("div", "key", key)); const num = el("div", "num", ""); f.appendChild(num);
      f.addEventListener("click", () => host.useFlask && host.useFlask(kind));
      hud.appendChild(f); return { f, liq: f.querySelector(".liq"), wave: f.querySelector(".wave"), num };
    };
    const fl = { life: mkFlask("life", "Q"), mana: mkFlask("mana", "R") };
    const side = el("div", "rpg-side"); hud.appendChild(side);
    const esCap = el("div", "rpg-cap"), esBar = el("div", "rpg-bar"), esFill = el("i"); esFill.style.background = "linear-gradient(#7dd3fc,#0284c7)"; esBar.appendChild(esFill);
    const dgCap = el("div", "rpg-cap"), dgBar = el("div", "rpg-bar"), dgFill = el("i"); dgFill.style.background = "linear-gradient(#fde68a,#d97706)"; dgBar.appendChild(dgFill);
    esCap.append(el("span", null, "ES"), el("span", null, "")); dgCap.append(el("span", null, RT("u.roll")), el("span", null, ""));
    side.append(esCap, esBar, dgCap, dgBar);
    const stEl = el("div", "rpg-status"); rootEl.appendChild(stEl); let stSig = "";
    const openBtn = el("button", "rpg-open", RT("m.open.items")); openBtn.addEventListener("click", () => toggle()); rootEl.appendChild(openBtn);

    // ----- หน้าต่างหลัก -----
    const win = el("div", "rpg-win"); rootEl.appendChild(win);
    const head = el("div", "rpg-head"); const h3 = el("h3", null, RT("u.title")); const goldEl = el("span", "rpg-gold");
    const closeB = el("button", "rpg-btn", RT("u.closeEsc")); closeB.addEventListener("click", () => toggle(false));
    head.append(h3, goldEl, closeB); win.appendChild(head);
    const cols = el("div", "rpg-cols"); win.appendChild(cols);
    const left = el("div"), right = el("div"); cols.append(left, right);
    const eqGrid = el("div", "rpg-eq"), statsBox = el("div", "rpg-stats"); left.append(eqGrid, statsBox);
    const yantElemBox = el("div", "rpg-yantElems"), curBox = el("div", "rpg-cur"), bagGrid = el("div", "rpg-bag"), detail = el("div", "rpg-detail"), hint = el("div", "rpg-hint");
    const shopToggle = el("button", "rpg-btn", RT("u.shopToggle")), shopBox = el("div", "rpg-stoneshop"); shopBox.style.cssText = "display:none;margin:0 0 10px;gap:4px;flex-direction:column"; shopToggle.style.margin = "0 0 8px";
    const boughtN = {}; let shopOpen = false;
    shopToggle.onclick = () => { shopOpen = !shopOpen; shopBox.style.display = shopOpen ? "flex" : "none"; if (shopOpen) renderShop(); };
    function renderShop() {
      shopBox.textContent = "";
      P.STONE_ORDER.forEach((o) => {
        const price = P.stonePrice(o, boughtN[o]), row = el("div"); row.style.cssText = "display:flex;align-items:center;gap:8px;font:12px sans-serif;color:#e8d6a8";
        const nm = el("span", null, `${P.STONES[o].name}`); nm.style.flex = "1"; nm.title = P.STONES[o].desc;
        const b = el("button", "rpg-btn", RT("u.buy", { p1: price.toLocaleString() })); if (host.gold() < price) b.style.opacity = ".5";
        b.onclick = () => { const p2 = P.stonePrice(o, boughtN[o]); if (host.gold() < p2) { host.toast(RT("m.shop.noGold")); return; } host.addGold(-p2); const s = host.state(); s.stones[o] = (s.stones[o] || 0) + 1; boughtN[o] = (boughtN[o] || 0) + 1; host.changed(); render(); renderShop(); };
        row.append(nm, b); shopBox.appendChild(row);
      });
    }
    right.append(curBox, yantElemBox, shopToggle, shopBox, bagGrid, detail, hint);

    const itemOf = (s) => (!s ? null : s.from === "eq" ? host.state().eq[s.key] : host.state().inv[s.key]);
    function paintCell(c, it, extra) {
      c.textContent = ""; c.classList.remove("rpg-uniq");
      if (it) {
        const col = P.RARITY[it.rarity].color;
        c.style.setProperty("--rb", col); c.style.setProperty("--rc", col + "30"); c.style.setProperty("--rg", it.rarity === "normal" ? "0px" : it.rarity === "magic" ? "5px" : "9px");
        if (it.rarity === "unique") c.classList.add("rpg-uniq");
        c.insertAdjacentHTML("beforeend", ART.icon(it.base, 38));
        const b = el("span", "badge", it.ilvl); b.style.color = col; c.appendChild(b);
        if (it.locked) c.appendChild(el("span", "corm", "🔒")); const nS = P.yantSlotCount(it); if (nS) { const nF = P.yantSlotMods(it).length; c.appendChild(el("span", "sock", "◆".repeat(nF) + "◇".repeat(nS - nF))); }
      } else { c.style.removeProperty("--rb"); c.style.removeProperty("--rc"); c.style.removeProperty("--rg"); }
      if (extra) c.appendChild(extra);
    }
    function compareLines(it) {
      if (!it || !sel || sel.from === "eq") return [];
      const s = host.state(), slot = P.bestSlot(it, s.eq), cur = s.eq[slot];
      const a = host.stats(), eq2 = { ...s.eq, [slot]: it }, b = P.sumStats(eq2);
      const keys = [["atk", RT("u.stat.atk")], ["pctDmg", RT("u.stat.pctDmg")], ["life", RT("u.stat.life")], ["es", "ES"], ["armour", RT("m.shop.armor")], ["evasion", RT("u.stat.evasion")], ["resFire", RT("u.stat.resFire")], ["resCold", RT("u.stat.resCold")], ["resLightning", RT("u.stat.resLightning")], ["moveSpeed", RT("u.stat.moveSpeed")], ["atkSpeed", RT("u.stat.atkSpeed")], ["critChance", RT("u.stat.crit")]];
      const out = []; keys.forEach(([k, n]) => { const d = (b[k] || 0) - (a[k] || 0); if (d) out.push([n, d]); });
      return { cur, out };
    }
    function renderDetail() {
      detail.textContent = ""; const it = itemOf(sel);
      if (!it) { detail.append(el("div", "base pad", yantElem ? RT("u.holdingYant", { p1: P.yantElemName(yantElem) }) : stone ? RT("u.holdingStone", { p1: P.STONES[stone].name }) : "")); return; }
      const col = P.RARITY[it.rarity].color;
      const hd = el("div", "hd"); hd.style.setProperty("--rc2", col + "44");
      const nm = el("div", "nm", it.name); nm.style.color = col; hd.appendChild(nm);
      hd.appendChild(el("div", "sub", `${P.RARITY[it.rarity].name} · ${P.BASE_BY_ID[it.base].name} · ilvl ${it.ilvl}`)); detail.appendChild(hd);
      const mods = el("div", "mods"); let lastK = "";
      P.describe(it).forEach((l) => {
        if (lastK && lastK !== l.k && !(lastK === "base" && l.k === "base")) mods.appendChild(el("div", "sep"));
        lastK = l.k; const d = el("div", l.bad ? "bad" : l.k, l.t); if (l.tier) d.appendChild(el("span", "tier", l.tier)); mods.appendChild(d);
      });
      const cmp = compareLines(it); let cmpEl = null;
      if (cmp && cmp.out) {
        const c = el("div", "cmp"); c.appendChild(el("span", null, cmp.cur ? RT("u.cmpWorn") : RT("u.cmpIf")));
        if (!cmp.out.length) c.append(RT("u.cmpNone"));
        cmp.out.forEach(([n, d]) => { const sp = el("span", d > 0 ? "rpg-up" : "rpg-dn", ` ${n} ${d > 0 ? "+" : ""}${d} `); c.appendChild(sp); });
        cmpEl = c;
      }
      const row = el("div", "acts");
      if (sel.from === "bag") {
        const b1 = el("button", "rpg-btn pri", RT("m.shop.equip")); b1.onclick = () => equip(sel.key); row.appendChild(b1);
        const b2 = el("button", "rpg-btn", RT("u.sell", { p1: P.sellPrice(it) })); b2.onclick = () => sell(sel.key); row.appendChild(b2);
      } else { const b = el("button", "rpg-btn pri", RT("u.unequip")); b.onclick = () => unequip(sel.key); row.appendChild(b); }
      if (P.yantSlotMax(it) > P.yantSlotCount(it)) { const cost = P.carveCost(it); const bd = el("button", "rpg-btn", RT("u.carve", { p1: cost.toLocaleString() })); if (host.gold() < cost) bd.style.opacity = ".5"; const getIt = () => itemOf(sel); bd.onclick = () => drill(getIt); row.appendChild(bd); }
      detail.appendChild(row); detail.appendChild(mods); if (cmpEl) detail.appendChild(cmpEl);
    }
    function renderStats() {
      const s = host.stats(), h = host.derived ? host.derived() : {};
      const res = (t) => { const raw = s["res" + t[0].toUpperCase() + t.slice(1)]; return `${P.effRes(s, t)}%${raw > P.RES_CAP ? RT("u.overCap", { p1: raw - P.RES_CAP }) : ""}`; };
      statsBox.textContent = "";
      const rows = [
        [RT("u.maxLife"), h.maxHp], ["ES", s.es], [RT("u.stat.atk"), h.power], [RT("u.addDmg"), s.pctDmg + "%"], [RT("u.atkSpeed"), "+" + s.atkSpeed + "%"],
        [RT("u.critical"), h.crit != null ? h.crit + "%" : "-"], [RT("m.shop.armor"), s.armour], [RT("u.evadeChance"), h.evade != null ? h.evade + "%" : "-"],
        [RT("u.stat.resFire"), res("fire")], [RT("u.stat.resCold"), res("cold")], [RT("u.stat.resLightning"), res("lightning")], [RT("u.resVenom"), res("venom")], [RT("u.moveSpeed"), "+" + s.moveSpeed + "%"],
      ];
      rows.forEach(([k, v]) => { const d = el("div"); d.append(el("b", null, k + ": "), String(v)); statsBox.appendChild(d); });
    }
    function render() {
      const s = host.state();
      goldEl.textContent = RT("u.gold") + host.gold().toLocaleString(); if (typeof shopOpen !== "undefined" && shopOpen) renderShop();
      // ช่องสวมใส่
      eqGrid.textContent = "";
      const order = ["helm", "amulet", null, "weapon", "body", "belt", "ring1", "gloves", "ring2", null, "boots", null];
      order.forEach((k) => {
        if (!k) { eqGrid.appendChild(el("div")); return; }
        const c = el("div", "rpg-slot"); const it = s.eq[k]; paintCell(c, it, el("span", "lbl", P.SLOTS[k].name));
        if (!it) c.insertAdjacentHTML("afterbegin", ART.slotIcon(k, 34));
        if (sel && sel.from === "eq" && sel.key === k) c.classList.add("sel");
        const held = sel && sel.from === "bag" ? s.inv[sel.key] : null; if (held && P.canEquip(held, k)) c.classList.add("can");
        c.onclick = () => { if (yantElem && it) return useYantElemOn(() => s.eq[k]); if (stone && it) return useStoneOn(() => s.eq[k]); if (held && P.canEquip(held, k)) return equip(sel.key, k); sel = it ? { from: "eq", key: k } : null; render(); };
        eqGrid.appendChild(c);
      });
      renderStats();
      // หินหลอม
      curBox.textContent = "";
      P.STONE_ORDER.forEach((o) => {
        const n = s.stones[o] || 0, b = el("div", "rpg-stone" + (n ? "" : " zero") + (stone === o ? " sel" : "")); b.insertAdjacentHTML("beforeend", ART.stoneIcon(o, 20)); b.append(String(n));
        b.title = `${P.STONES[o].name}\n${P.STONES[o].desc}`;
        b.onclick = () => { if (!n) { host.toast(RT("u.no") + P.STONES[o].name); return; } stone = stone === o ? null : o; yantElem = null; sel = null; render(); if (stone) host.toast(`${P.STONES[o].name}: ${P.STONES[o].desc}`); };
        curBox.appendChild(b);
      });
      // ยันต์
      yantElemBox.textContent = ""; const rs = s.yantElems || {};
      const ids = Object.keys(rs).filter((id) => rs[id] > 0 && P.yantElemParse(id)).sort((a, b) => { const A = P.yantElemParse(a), B = P.yantElemParse(b); return P.YANT_ELEM_ORDER.indexOf(A.key) - P.YANT_ELEM_ORDER.indexOf(B.key) || A.tier - B.tier; });
      if (!ids.length) { const n0 = el("span", "rpg-yantElem none", RT("u.yantNone")); yantElemBox.appendChild(n0); }
      ids.forEach((id) => {
        const b = el("span", "rpg-yantElem" + (yantElem === id ? " sel" : ""), `${P.yantElemIcon(id)} ${P.yantElemName(id)} ×${rs[id]}`);
        const mw = P.yantElemMod(id, "weapon"), ma = P.yantElemMod(id, "body");
        b.title = RT("u.yantTip", { p1: P.fmtMod(mw[0], mw[1]), p2: P.fmtMod(ma[0], ma[1]) });
        b.onclick = () => { yantElem = yantElem === id ? null : id; stone = null; sel = null; render(); if (yantElem) host.toast(RT("u.yantPick", { p1: P.yantElemName(id) })); };
        yantElemBox.appendChild(b);
      });
      // กระเป๋า
      bagGrid.textContent = "";
      for (let i = 0; i < P.BAG_SIZE; i++) {
        const c = el("div", "rpg-cell"), it = s.inv[i]; paintCell(c, it);
        if (sel && sel.from === "bag" && sel.key === i) c.classList.add("sel");
        c.onclick = () => {
          if (yantElem && it) return useYantElemOn(() => s.inv[i]);
          if (stone && it) return useStoneOn(() => s.inv[i]);
          sel = it ? { from: "bag", key: i } : null; render();
        };
        c.ondblclick = () => { if (it && !stone) equip(i); };
        bagGrid.appendChild(c);
      }
      renderDetail();
    }
    function useStoneOn(getIt) {
      const s = host.state(), it = getIt(); if (!stone || !it) return;
      const r = P.applyStone(stone, it);
      if (!r.ok) { host.toast("⚠️ " + r.msg); return; }
      s.stones[stone] -= 1; if (s.stones[stone] <= 0) { delete s.stones[stone]; }
      host.toast(`✨ ${r.msg}`);
      if (!s.stones[stone]) stone = null;
      host.changed(); host.onEquipChange && host.onEquipChange(); render();
    }
    function useYantElemOn(getIt) {
      const s = host.state(), it = getIt(); if (!yantElem || !it) return;
      if (!P.yantSlotMax(it)) { host.toast(RT("u.yantBadItem")); return; }
      if (!P.yantSlotCount(it)) { host.toast(RT("u.yantNoSlot")); return; }
      if (!(s.yantElems && s.yantElems[yantElem] > 0)) { yantElem = null; render(); return; }
      let r = P.setYantElem(it, yantElem);
      if (r.full) {
        const idx = P.weakestYantSlot(it), old = it.sk[idx];
        if (!ask("yantElem:" + it.id + ":" + idx, RT("u.yantReplace", { p1: P.yantElemName(old) }))) return;
        r = P.setYantElem(it, yantElem, idx);
      }
      if (!r.ok) { host.toast("⚠️ " + r.msg); return; }
      s.yantElems[yantElem] -= 1; if (s.yantElems[yantElem] <= 0) { delete s.yantElems[yantElem]; yantElem = null; }
      host.toast(`🔹 ${r.msg}`);
      host.changed(); host.onEquipChange && host.onEquipChange(); render();
    }
    // กล่องยืนยัน (confirm() ของเบราว์เซอร์ถูกบล็อกใน Artifact → ใช้ "กดซ้ำภายใน 4.5 วินาที" แทน)
    let pendingAsk = null;
    function ask(key, msg) {
      const n = Date.now();
      if (pendingAsk && pendingAsk.key === key && n - pendingAsk.t < 4500) { pendingAsk = null; return true; }
      pendingAsk = { key, t: n }; host.toast("⚠️ " + msg + RT("u.askAgain")); return false;
    }
    function drill(getIt) {
      const it = getIt(); if (!it) return;
      const cost = P.carveCost(it); if (host.gold() < cost) { host.toast(RT("m.shop.noGold")); return; }
      const r = P.carveYantSlot(it); if (!r.ok) { host.toast("⚠️ " + r.msg); return; }
      host.addGold(-cost); host.toast(RT("u.carved", { p1: r.msg, cost }));
      host.changed(); host.onEquipChange && host.onEquipChange(); render();
    }
    function equip(i, slotWanted) {
      const s = host.state(), it = s.inv[i]; if (!it) return;
      const slot = slotWanted || P.bestSlot(it, s.eq), old = s.eq[slot];
      s.eq[slot] = it; if (old) s.inv[i] = old; else s.inv.splice(i, 1); sel = { from: "eq", key: slot };
      host.changed(); host.onEquipChange && host.onEquipChange(); render();
    }
    function unequip(slot) {
      const s = host.state(), it = s.eq[slot]; if (!it) return;
      if (s.inv.length >= P.BAG_SIZE) { host.toast(RT("u.bagFull")); return; }
      s.inv.push(it); delete s.eq[slot]; sel = { from: "bag", key: s.inv.length - 1 };
      host.changed(); host.onEquipChange && host.onEquipChange(); render();
    }
    function sell(i) {
      const s = host.state(), it = s.inv[i]; if (!it) return;
      if (it.rarity === "rare" || it.rarity === "unique") { if (!ask("sell:" + it.id, RT("u.sellAsk", { p1: it.name, p2: P.RARITY[it.rarity].name }))) return; }
      host.addGold(P.sellPrice(it)); s.inv.splice(i, 1); sel = null; host.changed(); render();
    }
    function toggle(v) {
      open = v == null ? !open : v; win.classList.toggle("open", open);
      if (open) { sel = null; stone = null; yantElem = null; render(); } host.onToggle && host.onToggle(open);
    }
    root.addEventListener("keydown", (e) => {
      if (e.code === "KeyI" && !e.repeat && (!root.RpgKeys || root.RpgKeys.accept(e))) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { if (stone || yantElem) { stone = null; yantElem = null; render(); } else toggle(false); e.stopPropagation(); }
    }, true);

    // ----- HUD update (เรียกทุกเฟรม ถูกเมื่อเปลี่ยน) -----
    function updateHud(d) {
      if (d.status) { const sig = JSON.stringify(d.status); if (sig !== stSig) { stSig = sig; stEl.innerHTML = d.status.map((x) => '<span class="rpg-chip">' + x.i + ' ' + x.s + 's</span>').join(''); } }
      // d: {flaskLife, flaskMana, es, esMax, dodgeFrac}
      const p = (kind, ch) => { const f = fl[kind], mx = P.FLASK_DEFS[kind].max, y = 66 - Math.min(1, ch / mx) * 60; f.liq.style.y = y + "px"; f.wave.style.y = y + "px"; const n = Math.floor(ch / P.FLASK_DEFS[kind].cost); f.num.textContent = n; f.f.classList.toggle("low", n < 1); f.f.classList.toggle("ready", n >= 1); };
      p("life", d.flaskLife); p("mana", d.flaskMana);
      const showEs = d.esMax > 0; esCap.style.display = esBar.style.display = showEs ? "" : "none";
      if (showEs) { esFill.style.width = Math.round((d.es / d.esMax) * 100) + "%"; esCap.lastChild.textContent = Math.round(d.es) + "/" + d.esMax; }
      dgFill.style.width = Math.round(d.dodgeFrac * 100) + "%"; dgCap.lastChild.textContent = d.dodgeFrac >= 1 ? RT("u.ready") : "";
    }
    return { toggle, render, updateHud, isOpen: () => open, root: rootEl };
  }
  root.RpgUi = { create };
})(window);
