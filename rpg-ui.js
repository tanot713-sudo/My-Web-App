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
  /* กระเป๋า/หลอมของ: สวมใส่ | ช่องของ | รายละเอียด — แต่ละช่องเลื่อนเอง */
  .rpg-win .rk-side{position:absolute;right:58px;top:11px;z-index:2}
  .rpg-win .rk-body{overflow:hidden;padding:4px 0 2px}
  .rpg-cols{display:grid;grid-template-columns:214px minmax(0,1fr) 248px;gap:9px;height:100%}
  .rpg-cols>div{display:flex;flex-direction:column;min-height:0;min-width:0}
  .rpg-cols .rk-scroll{flex:1;min-height:0}
  .rpg-worn{padding:8px 7px;flex:1;min-height:0}
  .rpg-eq{display:grid;grid-template-columns:46px 1fr 46px;grid-auto-rows:46px;gap:10px 7px}
  .rpg-eq>[data-slot=ring2]{justify-self:center}.rpg-eq>button{width:46px!important}
  .rpg-doll{grid-area:1/2/4/3;background:radial-gradient(circle at 50% 40%,#2c6f6a,#0a2326 80%);box-shadow:0 0 0 1.5px #120a05,0 0 0 3px #b87d3c,0 0 0 4px #120a05;border-radius:2px;margin:3px;background-size:cover;overflow:hidden}
  .rpg-doll::before{content:"";display:block;height:100%;background:var(--bust) 50% 0/auto 128% no-repeat}
  .hw button.rpg-slot,.hw button.rpg-cell{position:relative;display:grid;place-items:center;width:100%;min-width:44px;aspect-ratio:1;padding:0;border:0;border-radius:3px;background:radial-gradient(circle at 50% 40%,var(--rc,#2a1a10),#0e0805 85%),#0e0805;box-shadow:0 0 0 1.5px var(--rb,#5f4022),0 0 0 2.5px #120a05,inset 0 0 6px #000b}
  :is(.rpg-cell,.rpg-slot) .rk-ic{width:86%;height:86%}
  .hw button:is(.rpg-slot,.rpg-cell).can{box-shadow:0 0 0 2.5px #7fd65a,0 0 9px #7fd65a}
  .hw button:is(.rpg-slot,.rpg-cell)[aria-pressed=true]{box-shadow:0 0 0 2.5px #fff3cf,0 0 10px #ffb84a}
  :is(.rpg-cell,.rpg-slot) .lv{position:absolute;right:3px;bottom:0;font:700 12px/16px var(--rk-font);text-shadow:0 0 3px #000,0 0 3px #000,0 1px 1px #000;pointer-events:none}
  :is(.rpg-cell,.rpg-slot) .mk{position:absolute;left:1px;top:1px;font-size:11px;line-height:14px;color:#ffd98a;filter:drop-shadow(0 0 2px #000) drop-shadow(0 0 1px #000);pointer-events:none}
  .mk .rk-e{margin:0;vertical-align:top}.mk .rk-e>svg{padding:0}
  .rpg-bagbox{padding:7px 6px}
  .rpg-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:5px}
  .rpg-bulk{display:flex;gap:8px;margin-top:10px}.rpg-bulk:empty{display:none}
  .rpg-bulk .hw-btn{flex:1;min-width:0;padding:4px 6px;font-size:13px}
  .rpg-bulk span{color:var(--rb)}
  .rpg-bulk small{display:block;font-size:12px;color:#fff3cf;font-variant-numeric:tabular-nums}
  .rpg-stats{margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:12px;line-height:20px}
  .rpg-stats div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 6px;font-variant-numeric:tabular-nums}
  .rpg-stats b{color:var(--rk-dim);font-weight:500}.rpg-stats .w{grid-column:1/-1}
  .rpg-side2{padding-top:26px}
  .rpg-detail{flex:1;min-height:0;display:flex;flex-direction:column;padding:10px 11px}
  .rpg-head{display:flex;align-items:center;gap:8px;padding:2px 0 5px 2px}
  .rpg-head>div{flex:1;min-width:0}
  .rpg-head .rk-slot{flex:none;width:50px;height:50px}
  .rpg-detail .nm{font-size:14.5px;line-height:19px;text-wrap:balance}.rpg-head .hw-dim{font-size:12px;line-height:16px;font-weight:500}
  .hw button.rpg-keep{flex:none;width:44px;height:44px;margin:-6px 0 0 -14px;align-self:flex-start;padding:0;background:none;border:0;font-size:20px;color:#7d5a35;display:grid;place-items:center}
  .hw button.rpg-keep[aria-pressed=true]{color:#ffd45e;filter:drop-shadow(0 0 4px #ffb84a88)}
  .rpg-detail .mods{font-size:13.5px;line-height:21px}
  .rpg-detail .imp{color:#a9d6ff}.rpg-detail .aff{color:#b9c2ff}.rpg-detail .bad,.rpg-detail .cor{color:var(--rk-bad)}.rpg-detail .unique{color:#ffb070}.rpg-detail .yantElem{color:#9fe3ff}.rpg-detail .yantslot{color:var(--rk-dim)}
  .rpg-detail .tier{color:var(--rk-dim);font-size:12px;margin-left:8px}
  .rpg-pick{margin:0 1px 10px}.rpg-pick .hw-row{min-height:44px}
  .rpg-cmp{font-size:12.5px;line-height:19px}
  .rpg-up{color:var(--rk-good)}.rpg-dn{color:var(--rk-bad)}
  .rpg-stones{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:8px}
  .hw button.rpg-stone{min-width:0;padding:4px 0;gap:3px}
  .rpg-stone .rk-ic{margin-left:-4px}
  .rpg-do{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:8px}.rpg-do .hw-btn{padding:4px 6px}
  .rpg-do>.pri{grid-column:1/-1}.rpg-do.tight{display:flex}.rpg-do.tight .hw-btn{flex:1 1 auto;padding:4px 2px;font-size:13px;white-space:nowrap}
  @media(max-width:760px){.rpg-cols{grid-template-columns:110px minmax(0,1fr) 222px;gap:8px}.rpg-doll{display:none}.rpg-eq{grid-template-columns:46px 46px;gap:8px 4px;justify-content:space-between}.rpg-stats{grid-template-columns:1fr}}
  @media(max-width:660px) and (min-height:480px){.rpg-win .rk-body{overflow:auto}.rpg-cols{grid-template-columns:minmax(0,1fr);height:auto}.rpg-cols .rk-scroll{overflow:visible}}
  `;

  const W = root.RpgWin, el = W.el, btn = W.btn;

  function create(host) {
    // host: { state(): gear, stats(): sumStats, changed(), toast(msg), gold(): n, addGold(n), derived(), onToggle(open) }
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div", "hw-root"); rootEl.id = "rpg-root"; document.body.appendChild(rootEl);
    const ART = root.RpgArt, S = root.RpgSkin;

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
        b.append(ART.item(it));
        const g = el("span", "lv", it.ilvl); g.style.color = col; b.appendChild(g);
        const mk = (it.keep ? "⭐" : "") + (it.locked ? "🔒" : "") + (it.offer ? "✨" : "") + (it.yant ? P.yantIcon(it.yant) : ""); if (mk) b.appendChild(S.el("span", "mk", S.rich(mk, { "✨": "@spark", ...(it.yant && { [P.yantIcon(it.yant).replace(/\uFE0F/g, "")]: ART.yantName(it.yant) }) })));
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
        const f = document.createDocumentFragment(); f.append(ART.stone(o, 24), el("span", "e", n));
        const b = btn(f, () => useStone(o), { cls: "hw-btn rpg-stone", k: "stone:" + o, why, on: mode === o }); b.dataset.stone = o; b.title = P.STONES[o].name + " · " + P.STONES[o].desc; b.setAttribute("aria-label", `${P.STONES[o].name} ×${n}`); box.appendChild(b);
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
        const y = host.state().yants, put = (id) => done(P.setYant(it, id, y)), list = P.yantSort(Object.keys(y)).map((id) => btn(W.row("button", ART.yant(id, 32), P.yantName(id), P.yantEffect(id, it.slot), "×" + y[id]), () => put(id), { cls: "hw-row", k: "put:" + id }));
        if (it.yant) list.unshift(btn(RT("u.yantOff", { p1: P.yantName(it.yant) }), () => put(null), { k: "put:off" }));
        if (!list.length) list.push(el("div", "hw-dim", RT("u.yantNone")));
        return add(RT("u.yantPick"), list);
      }
      return null;
    }
    function drawDetail(it) {
      const box = el("div", "hw-box rpg-detail"); if (!it) { box.append(el("div", "hw-dim", RT("u.pickItem")), S.el("div", "rk-scroll"), drawStones(null)); return box; }
      const col = P.RARITY[it.rarity].color, scroll = el("div", "rk-scroll"), p = drawPick(it), pic = S.el("span", "rk-slot", ART.item(it, 43)); scroll.dataset.s = "detail";
      pic.style.setProperty("--rb", col); pic.style.setProperty("--rc", col + "30");
      const nm = el("div", "nm", P.itemName(it)), name = el("div"), head = S.el("div", "rpg-head", [pic, name]); nm.style.color = col;
      name.append(nm, el("div", "hw-dim", `${P.RARITY[it.rarity].name} · ${P.BASE_BY_ID[it.base].name} · ilvl ${it.ilvl}`));
      const keep = btn(S.svg("star"), () => { if (it.keep) delete it.keep; else it.keep = true; host.changed(); ui.render(); }, { cls: "rpg-keep", k: "keep", on: !!it.keep }); keep.title = S.plain(RT(it.keep ? "u.unkeep" : "u.keep")); keep.setAttribute("aria-label", keep.title); head.appendChild(keep);
      const mods = el("div", "mods"); P.describe(it).forEach((l) => { const d = el("div", l.bad ? "bad" : l.k); d.append(S.rich(l.t, it.yant && { [P.yantIcon(it.yant).replace(/\uFE0F/g, "")]: ART.yantName(it.yant) })); if (l.tier) d.appendChild(el("span", "tier", l.tier)); mods.appendChild(d); });
      if (p) scroll.appendChild(p); scroll.append(head, S.el("div", "rk-rule"), mods);
      if (sel.from === "bag") scroll.appendChild(compare(it));
      const acts = el("div", "rpg-do" + (p ? " tight" : ""));
      if (sel.from === "bag") {
        const good = it.rarity === "rare" || it.rarity === "unique", price = P.sellPrice(it);
        acts.append(btn(RT("m.shop.equip"), () => equip(sel.key), { cls: "hw-btn pri", k: "equip" }), btn(RT("u.sell", { p1: price }), () => sell(sel.key), { k: "sell", why: it.keep ? RT("u.kept") : "", ask: good ? RT("u.sellAsk", { p1: price }) : "" }));
      } else acts.append(btn(RT("u.unequip"), () => unequip(sel.key), { k: "unequip" }));
      if (P.hasYantSlot(it)) acts.append(btn(RT("u.yant"), () => { mode = mode === "yant" ? null : "yant"; ui.render(); }, { k: "yant", on: mode === "yant" }));
      if (acts.childElementCount === 1 + (sel.from === "bag")) acts.lastChild.style.gridColumn = "1/-1";
      box.append(scroll, drawStones(it), acts); return box;
    }
    // ----- คอลัมน์กลาง -----
    function drawBag(s) {
      const g = el("div", "rpg-bag");
      for (let i = 0; i < Math.max(P.BAG_SIZE, s.inv.length); i++) { // เซฟที่แปลงมาอาจเกินช่องได้
        const it = s.inv[i], c = cell("rpg-cell", it, "bag:" + i, !!(sel && sel.from === "bag" && sel.key === i), () => pick(it ? { from: "bag", key: i } : null));
        c.ondblclick = () => { if (it) equip(i); }; g.appendChild(c);
      }
      const box = el("div", "rk-well rk-scroll rpg-bagbox"); box.dataset.s = "bag"; box.append(g, drawBulk(s)); return box;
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
      const box = el("div", "hw-list rk-scroll"), ids = P.AFFIXES.flatMap((a) => [4, 3, 2, 1, 0].map((t) => a.id + ":" + t)).filter((k) => s.shards[k] > 0);
      if (!ids.length) box.append(el("div", "hw-dim", RT("u.noShards")));
      ids.forEach((k) => { const r = W.row("div", null, P.shardName(k), null, "×" + s.shards[k]); r.append(btn(RT("u.sell", { p1: P.shardPrice(k) }), () => { if (!P.yantTake(s.shards, k)) return; host.addGold(P.shardPrice(k)); host.changed(); ui.render(); }, { k: "shard:" + k })); box.appendChild(r); });
      return box;
    }
    function drawShop(s) {
      const box = el("div", "hw-list rk-scroll");
      P.STONE_ORDER.forEach((o) => {
        const price = P.stonePrice(o, bought[o]), r = W.row("div", ART.stone(o, 32), P.STONES[o].name, P.STONES[o].desc);
        r.append(btn(RT("u.buy", { p1: price.toLocaleString() }), () => { host.addGold(-price); s.stones[o] = (s.stones[o] || 0) + 1; bought[o] = (bought[o] || 0) + 1; host.changed(); ui.render(); }, { k: "buy:" + o, why: host.gold() < price ? RT("m.shop.noGold") : "" }));
        box.appendChild(r);
      });
      return box;
    }
    function drawStats() {
      const s = host.stats(), h = host.derived ? host.derived() : {}, box = el("div", "rpg-stats");
      const res = (t) => { const raw = s["res" + t[0].toUpperCase() + t.slice(1)]; return `${P.effRes(s, t)}%${raw > P.RES_CAP ? RT("u.overCap", { p1: raw - P.RES_CAP }) : ""}`; };
      // คู่สั้นวางสองช่อง ชื่อยาวอยู่เต็มแถว
      [[RT("u.maxLife"), h.maxHp], [RT("u.stat.atk"), h.power], [RT("m.shop.armor"), s.armour], [RT("u.critical"), h.crit != null ? h.crit + "%" : "-"], [RT("u.stat.resFire"), res("fire")], [RT("u.evadeChance"), h.evade != null ? h.evade + "%" : "-"], [RT("u.stat.resCold"), res("cold")], ["ES", s.es],
        [RT("u.stat.resLightning"), res("lightning"), 1], [RT("u.resVenom"), res("venom"), 1], [RT("u.addDmg"), s.pctDmg + "%", 1], [RT("u.atkSpeed"), "+" + s.atkSpeed + "%", 1], [RT("u.moveSpeed"), "+" + s.moveSpeed + "%", 1], ...(s.cdr ? [[RT("u.cdr"), "−" + s.cdr + "%", 1]] : [])]
        .forEach(([k, v, w]) => { const d = el("div", w ? "w" : ""); d.append(el("b", null, k), String(v)); box.appendChild(d); });
      return box;
    }
    function draw(body, side) {
      const s = host.state(); side.append(W.gold(host.gold()));
      const cols = el("div", "rpg-cols"), left = el("div"), mid = el("div"), right = el("div", "rpg-side2"); cols.append(left, mid, right); body.appendChild(cols);
      const eq = el("div", "rpg-eq"), held = sel && sel.from === "bag" ? s.inv[sel.key] : null, doll = el("div", "rpg-doll"); doll.style.setProperty("--bust", S.url("bust_" + S.look(host.cls && host.cls()))); eq.appendChild(doll);
      // ซ้าย: เครื่องแต่งกาย · ขวา: อาวุธและเครื่องประดับ (คอลัมน์ 3 หรือ 2 เมื่อจอแคบ)
      ["helm", "weapon", "body", "amulet", "gloves", "ring1", "boots", "ring2", "belt"].forEach((k) => {
        const it = s.eq[k], can = held && P.canEquip(held, k);
        const c = cell("rpg-slot" + (can ? " can" : ""), it, "eq:" + k, !!(sel && sel.from === "eq" && sel.key === k), () => (can ? equip(sel.key, k) : pick(it ? { from: "eq", key: k } : null)), P.SLOTS[k].name);
        c.dataset.slot = k; c.title = it ? P.itemName(it) : P.SLOTS[k].name; if (!it) c.append(ART.slot(k)); eq.appendChild(c);
      });
      const worn = el("div", "rk-well rk-scroll rpg-worn"); worn.dataset.s = "worn"; worn.append(eq, drawStats()); left.append(worn);
      const tabs = el("div", "hw-tabs"), shardN = Object.values(s.shards).reduce((a, b) => a + b, 0);
      [["bag", `${RT("u.tab.bag")} ${s.inv.length}/${P.BAG_SIZE}`], ["shards", RT("u.tab.shards") + (shardN ? " " + shardN : "")], ["shop", RT("u.tab.shop")]].forEach(([k, l]) => tabs.appendChild(btn(l, () => { tab = k; ui.render(); }, { k: "tab:" + k, on: tab === k })));
      mid.append(tabs, tab === "bag" ? drawBag(s) : tab === "shards" ? drawShards(s) : drawShop(s));
      right.append(drawDetail(itemOf(sel)));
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
