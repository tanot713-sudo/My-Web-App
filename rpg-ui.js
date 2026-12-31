/* rpg-ui.js — หน้าต่างกระเป๋า/ช่องสวมใส่/คราฟต์ และ HUD แฟลสก์+ES (DOM ซ้อนบน canvas)
   ใช้ RpgCore จาก rpg-core.js ; ไม่ยุ่งกับ Phaser เลย สื่อสารผ่าน host callbacks */
(function (root) {
  "use strict";
  const P = root.RpgCore, RT = root.RpgText.T;
  const css = `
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
  /* กระเป๋า/หลอมของ */
  .rpg-cols{display:grid;grid-template-columns:188px minmax(0,1fr) 288px;gap:14px;align-items:start}
  .rpg-side2{position:sticky;top:60px}
  @media(max-width:760px){.rpg-cols{grid-template-columns:1fr}.rpg-side2{position:static}}
  .rpg-eq{display:grid;grid-template-columns:repeat(3,58px);gap:6px;justify-content:center}
  .hw button.rpg-slot,.hw button.rpg-cell{width:100%;min-width:44px;aspect-ratio:1;padding:0;background:radial-gradient(circle at 50% 35%,var(--rc,#2d251a) 0,#120d07 80%);border:2px solid var(--rb,#4a3a22);border-radius:4px;display:grid;place-items:center;position:relative}
  .hw button:is(.rpg-slot,.rpg-cell):hover{border-color:#e8c874}
  .rpg-slot .lbl{position:absolute;bottom:0;left:0;right:0;font-size:10px;line-height:1.3;color:#cdb98a;pointer-events:none}
  .hw button:is(.rpg-slot,.rpg-cell).can{box-shadow:0 0 0 2px #4ade80}
  .hw button:is(.rpg-slot,.rpg-cell)[aria-pressed=true]{box-shadow:0 0 0 2px #fff}
  :is(.rpg-cell,.rpg-slot) .lv{position:absolute;right:3px;top:1px;font:700 11px sans-serif;text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none}
  :is(.rpg-cell,.rpg-slot) .mk{position:absolute;left:3px;top:1px;font:700 11px sans-serif;color:#fde68a;text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none}
  .rpg-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:5px}
  .rpg-bulk{display:flex;gap:6px;margin-top:8px}
  .rpg-bulk .hw-btn{flex:1;min-width:0;padding:4px 6px;border-color:var(--rb)}
  .rpg-bulk small{display:block;font-size:12px;color:#ffe08a;font-variant-numeric:tabular-nums}
  .rpg-stats{margin-top:10px;font-size:12px;line-height:1.7}
  .rpg-stats div{display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums}
  .rpg-stats b{color:#cdb98a;font-weight:400}
  .rpg-stones{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}
  .hw button.rpg-stone{display:flex;align-items:center;gap:7px;min-height:44px;padding:4px 9px;background:#0e0804;border:1px solid #5a4326;border-radius:6px;text-align:left}
  .rpg-stone .e{margin-left:auto;font-variant-numeric:tabular-nums;color:#ffe08a}
  .rpg-detail .nm{font-size:16px;font-weight:700;line-height:1.35}
  .rpg-detail .mods{margin:8px 0 0;font-size:14px;line-height:1.6}
  .rpg-detail .imp{color:#9ec5ff}.rpg-detail .aff{color:#a9b5ff}.rpg-detail .bad{color:#ff8b8b}.rpg-detail .unique{color:#f0a060}.rpg-detail .yantElem{color:#7dd3fc}.rpg-detail .yantslot{color:#b79a68}.rpg-detail .cor{color:#f87171}
  .rpg-detail .tier{color:#cdb98a;font-size:12px;margin-left:8px}
  .rpg-pick{margin:0 0 10px}
  .rpg-cmp{margin-top:8px;font-size:12px}
  .rpg-up{color:#4ade80}.rpg-dn{color:#f87171}
  `;

  const W = root.RpgWin, el = W.el, btn = W.btn;

  function create(host) {
    // host: { state(): gear, stats(): sumStats, changed(), toast(msg), gold(): n, addGold(n), derived(), onToggle(open) }
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div", "hw-root"); rootEl.id = "rpg-root"; document.body.appendChild(rootEl);
    const ART = root.RpgArt; rootEl.insertAdjacentHTML("afterbegin", ART.DEFS);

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

    // ----- หน้าต่างกระเป๋า + หลอมของ -----
    let sel = null;            // {from:'bag'|'eq', key}
    let mode = null;           // null | 'strip' | 'embed' | 'yant' — กำลังเลือกอะไรให้ชิ้นที่เลือกอยู่
    let tab = "bag"; const bought = {};
    const itemOf = (s) => (!s ? null : s.from === "eq" ? host.state().eq[s.key] : host.state().inv[s.key]);
    const pick = (s) => { sel = s; mode = null; ui.render(); };
    const done = (r, keep) => { host.toast(r.ok ? "✨ " + r.msg : "⚠️ " + r.msg); if (r.ok) { if (!keep) mode = null; host.changed(); } ui.render(); };

    function cell(cls, it, k, on, run, label) {
      const b = btn("", run, { cls, k, on }); b.textContent = "";
      if (it) {
        const col = P.RARITY[it.rarity].color; b.style.setProperty("--rb", col); b.style.setProperty("--rc", col + "30");
        b.insertAdjacentHTML("beforeend", ART.icon(it.base, 36));
        const g = el("span", "lv", it.ilvl); g.style.color = col; b.appendChild(g);
        const mk = (it.keep ? "⭐" : "") + (it.locked ? "🔒" : "") + (it.offer ? "✨" : "") + (it.yant ? P.yantIcon(it.yant) : ""); if (mk) b.appendChild(el("span", "mk", mk));
      }
      b.setAttribute("aria-label", (label ? label + ": " : "") + (it ? P.itemName(it) : RT("u.empty")));
      return b;
    }
    function compare(it) {
      const s = host.state(), slot = P.bestSlot(it, s.eq), a = P.sumStats(s.eq), b = P.sumStats({ ...s.eq, [slot]: it }), box = el("div", "rpg-cmp");
      const out = [["atk", RT("u.stat.atk")], ["pctDmg", RT("u.stat.pctDmg")], ["life", RT("u.stat.life")], ["es", "ES"], ["armour", RT("m.shop.armor")], ["evasion", RT("u.stat.evasion")], ["resFire", RT("u.stat.resFire")], ["resCold", RT("u.stat.resCold")], ["resLightning", RT("u.stat.resLightning")], ["moveSpeed", RT("u.stat.moveSpeed")], ["atkSpeed", RT("u.stat.atkSpeed")], ["critChance", RT("u.stat.crit")]]
        .map(([k, n]) => [n, (b[k] || 0) - (a[k] || 0)]).filter((x) => x[1]);
      box.append(el("span", "hw-dim", s.eq[slot] ? RT("u.cmpWorn") : RT("u.cmpIf")));
      if (!out.length) box.append(RT("u.cmpNone"));
      out.forEach(([n, d]) => box.append(el("span", d > 0 ? "rpg-up" : "rpg-dn", `${n} ${d > 0 ? "+" : "−"}${Math.abs(d)}`), "  "));
      return box;
    }
    // ----- คอลัมน์ขวา: หินหลอม 4 ปุ่มทำกับชิ้นที่เลือก + รายละเอียดชิ้นนั้น -----
    function drawStones(it) {
      const s = host.state(), box = el("div", "rpg-stones");
      P.STONE_ORDER.forEach((o) => {
        const n = s.stones[o] || 0, c = it ? P.stoneCheck(o, it) : { msg: RT("u.pickItem") };
        const why = !c.ok ? c.msg : !n ? RT("u.no") + P.STONES[o].name : o === "embed" && !shardsFor(it).length ? RT("u.noShardFit") : "";
        const f = document.createDocumentFragment(), i = el("span"); i.innerHTML = ART.stoneIcon(o, 20); f.append(i, P.STONES[o].name, el("span", "e", n));
        const b = btn(f, () => useStone(o), { cls: "rpg-stone", k: "stone:" + o, why, on: mode === o }); b.dataset.stone = o; b.title = P.STONES[o].desc; box.appendChild(b);
      });
      return box;
    }
    function shardsFor(it) { return Object.keys(host.state().shards).filter((k) => P.embedCheck(it, k).ok); }
    function useStone(o, arg) {
      const s = host.state(), it = itemOf(sel);
      if ((o === "strip" || o === "embed") && arg == null) { mode = mode === o ? null : o; return ui.render(); }
      const r = P.applyStone(o, it, arg, s.shards);
      if (r.ok && !--s.stones[o]) delete s.stones[o];
      if (r.ok && host.stoneUsed) host.stoneUsed();
      done(r);
    }
    function drawPick(it) {
      const box = el("div", "hw-list rpg-pick"), add = (title, list) => { box.append(el("div", "hw-sec", title), ...list); return box; };
      const val = (a) => { const f = W.row("button", null, P.fmtMod(a.stat, a.v), null, P.tierLabel(a.tier)); return f; };
      if (it.offer) return add(RT("u.offer"), it.offer.map((a, i) => btn(val(a), () => done(P.takeOffer(it, i)), { cls: "hw-row", k: "offer:" + i })));
      if (mode === "strip") return add(RT("u.stripPick"), it.aff.map((a, i) => btn(val(a), () => useStone("strip", i), { cls: "hw-row", k: "strip:" + i, why: host.state().shards[a.id + ":" + a.tier] >= P.SHARD_MAX ? RT("c.shardFull") : "" })));
      if (mode === "embed") return add(RT("u.embedPick"), shardsFor(it).map((k) => { const e = P.embedCheck(it, k); return btn(W.row("button", null, P.shardName(k), null, "×" + host.state().shards[k]), () => useStone("embed", k), { cls: "hw-row", k: "embed:" + k, ask: e.lowered ? RT("u.embedLower", { p1: P.shardName(e.id + ":" + e.tier) }) : "" }); }));
      if (mode === "yant") {
        const y = host.state().yants, put = (id) => done(P.setYant(it, id, y)), list = P.yantSort(Object.keys(y)).map((id) => btn(W.row("button", P.yantIcon(id), P.yantName(id), P.yantEffect(id, it.slot), "×" + y[id]), () => put(id), { cls: "hw-row", k: "put:" + id }));
        if (it.yant) list.unshift(btn(RT("u.yantOff", { p1: P.yantName(it.yant) }), () => put(null), { k: "put:off" }));
        if (!list.length) list.push(el("div", "hw-dim", RT("u.yantNone")));
        return add(RT("u.yantPick"), list);
      }
      return null;
    }
    function drawDetail(it) {
      const box = el("div", "hw-box rpg-detail"); if (!it) { box.append(el("div", "hw-dim", RT("u.pickItem"))); return box; }
      const p = drawPick(it); if (p) box.appendChild(p);
      const nm = el("div", "nm", P.itemName(it)); nm.style.color = P.RARITY[it.rarity].color;
      const mods = el("div", "mods"); P.describe(it).forEach((l) => { const d = el("div", l.bad ? "bad" : l.k, l.t); if (l.tier) d.appendChild(el("span", "tier", l.tier)); mods.appendChild(d); });
      box.append(nm, el("div", "hw-dim", `${P.RARITY[it.rarity].name} · ${P.BASE_BY_ID[it.base].name} · ilvl ${it.ilvl}`), mods);
      if (sel.from === "bag") box.appendChild(compare(it));
      const acts = el("div", "hw-acts");
      if (sel.from === "bag") {
        const good = it.rarity === "rare" || it.rarity === "unique", price = P.sellPrice(it);
        acts.append(btn(RT("m.shop.equip"), () => equip(sel.key), { cls: "hw-btn pri", k: "equip" }), btn(RT("u.sell", { p1: price }), () => sell(sel.key), { k: "sell", why: it.keep ? RT("u.kept") : "", ask: good ? RT("u.sellAsk", { p1: price }) : "" }));
      } else acts.append(btn(RT("u.unequip"), () => unequip(sel.key), { k: "unequip" }));
      acts.append(btn(RT(it.keep ? "u.unkeep" : "u.keep"), () => { if (it.keep) delete it.keep; else it.keep = true; host.changed(); ui.render(); }, { k: "keep", on: !!it.keep }));
      if (P.hasYantSlot(it)) acts.append(btn(RT("u.yant"), () => { mode = mode === "yant" ? null : "yant"; ui.render(); }, { k: "yant", on: mode === "yant" }));
      box.appendChild(acts); return box;
    }
    // ----- คอลัมน์กลาง -----
    function drawBag(s) {
      const g = el("div", "rpg-bag");
      for (let i = 0; i < Math.max(P.BAG_SIZE, s.inv.length); i++) { // เซฟที่แปลงมาอาจเกินช่องได้
        const it = s.inv[i], c = cell("rpg-cell", it, "bag:" + i, !!(sel && sel.from === "bag" && sel.key === i), () => pick(it ? { from: "bag", key: i } : null));
        c.ondblclick = () => { if (it) equip(i); }; g.appendChild(c);
      }
      const box = el("div"); box.append(g, drawBulk(s)); return box;
    }
    // ขายรวดตามระดับ: มีปุ่มเฉพาะระดับที่มีของขายได้ กดซ้ำเพื่อยืนยัน
    function drawBulk(s) {
      const box = el("div", "rpg-bulk");
      P.BULK_RARITY.forEach((r) => {
        const list = P.bulkList(s.inv, r), n = list.length; if (!n) return;
        const gold = list.reduce((sum, it) => sum + P.sellPrice(it), 0).toLocaleString(), label = el("span", null, RT("u.bulk", { p1: P.RARITY[r].name, n }));
        label.append(el("small", null, RT("u.bulkGold", { p1: gold })));
        const b = btn(label, () => sellBulk(r), { k: "bulk:" + r, ask: RT("u.bulkAsk", { n, p1: gold }) }); b.style.setProperty("--rb", P.RARITY[r].color); box.appendChild(b);
      });
      return box;
    }
    function drawShards(s) {
      const box = el("div", "hw-list"), ids = P.AFFIXES.flatMap((a) => [4, 3, 2, 1, 0].map((t) => a.id + ":" + t)).filter((k) => s.shards[k] > 0);
      if (!ids.length) box.append(el("div", "hw-dim", RT("u.noShards")));
      ids.forEach((k) => { const r = W.row("div", null, P.shardName(k), null, "×" + s.shards[k]); r.append(btn(RT("u.sell", { p1: P.shardPrice(k) }), () => { if (!P.yantTake(s.shards, k)) return; host.addGold(P.shardPrice(k)); host.changed(); ui.render(); }, { k: "shard:" + k })); box.appendChild(r); });
      return box;
    }
    function drawShop(s) {
      const box = el("div", "hw-list");
      P.STONE_ORDER.forEach((o) => {
        const price = P.stonePrice(o, bought[o]), r = W.row("div", ART.stoneIcon(o, 24), P.STONES[o].name, P.STONES[o].desc);
        r.append(btn(RT("u.buy", { p1: price.toLocaleString() }), () => { host.addGold(-price); s.stones[o] = (s.stones[o] || 0) + 1; bought[o] = (bought[o] || 0) + 1; host.changed(); ui.render(); }, { k: "buy:" + o, why: host.gold() < price ? RT("m.shop.noGold") : "" }));
        box.appendChild(r);
      });
      return box;
    }
    function drawStats() {
      const s = host.stats(), h = host.derived ? host.derived() : {}, box = el("div", "rpg-stats");
      const res = (t) => { const raw = s["res" + t[0].toUpperCase() + t.slice(1)]; return `${P.effRes(s, t)}%${raw > P.RES_CAP ? RT("u.overCap", { p1: raw - P.RES_CAP }) : ""}`; };
      [[RT("u.maxLife"), h.maxHp], ["ES", s.es], [RT("u.stat.atk"), h.power], [RT("u.addDmg"), s.pctDmg + "%"], [RT("u.atkSpeed"), "+" + s.atkSpeed + "%"], [RT("u.critical"), h.crit != null ? h.crit + "%" : "-"],
        [RT("m.shop.armor"), s.armour], [RT("u.evadeChance"), h.evade != null ? h.evade + "%" : "-"], [RT("u.stat.resFire"), res("fire")], [RT("u.stat.resCold"), res("cold")], [RT("u.stat.resLightning"), res("lightning")], [RT("u.resVenom"), res("venom")], [RT("u.moveSpeed"), "+" + s.moveSpeed + "%"], ...(s.cdr ? [[RT("u.cdr"), "−" + s.cdr + "%"]] : [])]
        .forEach(([k, v]) => { const d = el("div"); d.append(el("b", null, k), String(v)); box.appendChild(d); });
      return box;
    }
    function draw(body, side) {
      const s = host.state(); side.textContent = RT("u.gold") + host.gold().toLocaleString();
      const cols = el("div", "rpg-cols"), left = el("div"), mid = el("div"), right = el("div", "rpg-side2"); cols.append(left, mid, right); body.appendChild(cols);
      const eq = el("div", "rpg-eq"), held = sel && sel.from === "bag" ? s.inv[sel.key] : null;
      ["helm", "amulet", null, "weapon", "body", "belt", "ring1", "gloves", "ring2", null, "boots", null].forEach((k) => {
        if (!k) { eq.appendChild(el("div")); return; }
        const it = s.eq[k], can = held && P.canEquip(held, k);
        const c = cell("rpg-slot" + (can ? " can" : ""), it, "eq:" + k, !!(sel && sel.from === "eq" && sel.key === k), () => (can ? equip(sel.key, k) : pick(it ? { from: "eq", key: k } : null)), P.SLOTS[k].name);
        c.dataset.slot = k; if (!it) { c.insertAdjacentHTML("afterbegin", ART.slotIcon(k, 34)); c.appendChild(el("span", "lbl", P.SLOTS[k].name)); } eq.appendChild(c);
      });
      left.append(eq, drawStats());
      const tabs = el("div", "hw-tabs"), shardN = Object.values(s.shards).reduce((a, b) => a + b, 0);
      [["bag", `${RT("u.tab.bag")} ${s.inv.length}/${P.BAG_SIZE}`], ["shards", RT("u.tab.shards") + (shardN ? " " + shardN : "")], ["shop", RT("u.tab.shop")]].forEach(([k, l]) => tabs.appendChild(btn(l, () => { tab = k; ui.render(); }, { k: "tab:" + k, on: tab === k })));
      mid.append(tabs, tab === "bag" ? drawBag(s) : tab === "shards" ? drawShards(s) : drawShop(s));
      const it = itemOf(sel); right.append(drawStones(it), drawDetail(it));
    }
    function equip(i, slotWanted) {
      const s = host.state(), it = s.inv[i]; if (!it) return;
      const slot = slotWanted || P.bestSlot(it, s.eq), old = s.eq[slot];
      s.eq[slot] = it; if (old) s.inv[i] = old; else s.inv.splice(i, 1);
      host.changed(); pick({ from: "eq", key: slot });
    }
    function unequip(slot) {
      const s = host.state(), it = s.eq[slot]; if (!it) return;
      if (s.inv.length >= P.BAG_SIZE) { host.toast(`⚠️ ${RT("u.bagFull")} ${s.inv.length}/${P.BAG_SIZE}`); return; }
      s.inv.push(it); delete s.eq[slot]; host.changed(); pick({ from: "bag", key: s.inv.length - 1 });
    }
    function sell(i) {
      const s = host.state(), it = s.inv[i]; if (!it) return;
      if (it.yant) P.setYant(it, null, s.yants); // ยันต์กลับเข้ากระเป๋าก่อนขาย
      s.inv.splice(i, 1); host.addGold(P.sellPrice(it)); host.changed(); pick(null);
    }
    function sellBulk(r) {
      const s = host.state(), list = P.bulkList(s.inv, r); if (!list.length) return;
      let gold = 0;
      list.forEach((it) => { if (it.yant) P.setYant(it, null, s.yants); gold += P.sellPrice(it); s.inv.splice(s.inv.indexOf(it), 1); });
      host.addGold(gold); host.changed(); pick(null); host.toast(RT("u.bulkDone", { n: list.length, p1: gold.toLocaleString() }));
    }
    const ui = W.create({ root: rootEl, cls: "rpg-win", openCls: "rpg-open", openLabel: RT("m.open.items"), title: RT("u.title"), code: "KeyI", draw, onToggle: host.onToggle,
      onOpen() { sel = null; mode = null; tab = "bag"; }, onEsc() { if (!mode) return false; mode = null; ui.render(); return true; } });

    // ----- HUD update (เรียกทุกเฟรม ถูกเมื่อเปลี่ยน) -----
    function updateHud(d) {
      if (d.status) { const sig = JSON.stringify(d.status); if (sig !== stSig) { stSig = sig; stEl.innerHTML = d.status.map((x) => '<span class="rpg-chip">' + x.i + ' ' + x.s + 's</span>').join(''); } }
      // d: {flaskLife, flaskMana, es, esMax, dodgeFrac, wait: {life, mana} = คูลดาวน์ยาที่เหลือ (ms)}
      const p = (kind, ch) => { const left = d.wait ? Math.ceil(d.wait[kind] / 1000) : 0; const f = fl[kind], mx = P.FLASK_DEFS[kind].max, y = 66 - Math.min(1, ch / mx) * 60; f.liq.style.y = y + "px"; f.wave.style.y = y + "px"; const n = Math.floor(ch / P.FLASK_DEFS[kind].cost); f.num.textContent = left ? left + "s" : n; f.f.classList.toggle("low", n < 1 || left > 0); f.f.classList.toggle("ready", n >= 1 && !left); };
      p("life", d.flaskLife); p("mana", d.flaskMana);
      const showEs = d.esMax > 0; esCap.style.display = esBar.style.display = showEs ? "" : "none";
      if (showEs) { esFill.style.width = Math.round((d.es / d.esMax) * 100) + "%"; esCap.lastChild.textContent = Math.round(d.es) + "/" + d.esMax; }
      dgFill.style.width = Math.round(d.dodgeFrac * 100) + "%"; dgCap.lastChild.textContent = d.dodgeFrac >= 1 ? RT("u.ready") : "";
    }
    return { toggle: ui.toggle, render: ui.render, updateHud, isOpen: ui.isOpen, root: rootEl };
  }
  root.RpgUi = { create };
})(window);
