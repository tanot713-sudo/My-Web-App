// rpg-vault.js — คลังเก็บของประจำเมือง: กติกา (ไม่แตะ DOM ใช้ใน node ได้) และหน้าต่างย้ายของกับกระเป๋า
// เซฟ: gear.vault = { <รหัสเมือง>: { items: [ไอเทม], extra: ช่องที่เช่า, until: วันหมดสัญญา, at: เวลาที่จ่ายล่าสุด } } · ไม่มีข้อมูล = คลังว่าง
// รหัสเมืองอยู่ในเซฟของผู้เล่นแล้ว ห้ามเปลี่ยนตามชื่อเมือง · เมืองใหม่ = เพิ่มแถวใน VAULTS ของ rpg-main.js
// หมดสัญญาคิดจากเวลาตอนดูเท่านั้น ไม่แก้เซฟ: นาฬิกาเพี้ยนชั่วคราวจึงไม่ทำให้สัญญาหาย และของในคลังไม่ถูกแตะเลย
(function (root) {
  "use strict";
  const P = typeof require === "function" ? require("./rpg-core.js") : root.RpgCore;
  // ตัวเลขทั้งหมดของคลังอยู่ที่นี่ที่เดียว (ที่มาของราคา: docs/rules/rpg.md หัวข้อคลัง)
  const RENT = { free: 20, step: 10, steps: 4, days: 7, price: 1000 }; // ฟรี/ครั้งละ/สูงสุดกี่ครั้ง/วันต่อรอบ/ราคา 10 ช่องแรก (10 ช่องที่ n = n เท่า)
  const DAY = 86400000, TERM = RENT.days * DAY;

  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), pos = (v) => (typeof v === "number" && v > 0 ? v : 0);
  const known = (it) => !!(P.BASE_BY_ID[it.base] && P.RARITY[it.rarity]);
  const stepPrice = (i, days) => Math.ceil((RENT.price * (i + 1) * days) / RENT.days);
  const totalPrice = (extra) => { let sum = 0; for (let i = 0; i < extra / RENT.step; i++) sum += stepPrice(i, RENT.days); return sum; };

  // ของที่เกมรุ่นนี้ไม่รู้จักเก็บไว้ (เซฟจากเครื่องที่ใหม่กว่า) ต่างจากกระเป๋าที่กรองทิ้ง
  function clean(v) {
    const out = {};
    Object.entries(obj(v)).forEach(([id, c]) => {
      if (!c || typeof c !== "object") return;
      const at = pos(c.at);
      out[id] = { ...c, items: (Array.isArray(c.items) ? c.items : []).filter((it) => it && typeof it === "object"), at,
        extra: Math.min(RENT.steps, Math.floor(pos(c.extra) / RENT.step)) * RENT.step, until: Math.min(pos(c.until), at + 2 * TERM) };
    });
    return out;
  }
  const slot = (g, city) => { const v = (g.vault = g.vault || {}); return (v[city] = v[city] || { items: [], extra: 0, until: 0, at: 0 }); };
  // นาฬิกาเครื่องถอยหลัง: นับจากเวลาที่จ่ายล่าสุด วันที่เหลือจึงไม่เกินที่จ่ายจริง
  const clock = (c, now) => Math.max(now, c.at);
  function view(g, city, now) {
    const c = obj(g.vault)[city] || { items: [], extra: 0, until: 0, at: 0 }, left = Math.max(0, c.until - clock(c, now)), active = left > 0 && c.extra > 0;
    return { used: c.items.length, cap: RENT.free + (active ? c.extra : 0), extra: c.extra, until: c.until, active, left };
  }
  const no = (why) => ({ ok: false, why });
  // ย้ายด้วยตัวชิ้นเอง ไม่ใช่รหัสหรือลำดับ: รหัสซ้ำกันได้ และการกดซ้ำหลังวาดใหม่ต้องไม่โดนชิ้นอื่น
  function put(g, city, it, now) {
    const i = g.inv.indexOf(it), v = view(g, city, now);
    if (i < 0) return no("gone"); if (v.used >= v.cap) return no("full");
    slot(g, city).items.push(...g.inv.splice(i, 1)); return { ok: true };
  }
  function take(g, city, it, bagSize) {
    const c = slot(g, city), i = c.items.indexOf(it);
    if (i < 0) return no("gone"); if (!known(it)) return no("newer"); if (g.inv.length >= bagSize) return no("bag");
    g.inv.push(...c.items.splice(i, 1)); return { ok: true };
  }
  // เช่าเพิ่มหนึ่งขั้น: ระหว่างสัญญาจ่ายตามวันที่เหลือ · ไม่มีสัญญา = เริ่มใหม่ที่ 10 ช่อง
  function rentPrice(g, city, now) { const v = view(g, city, now); return v.active ? stepPrice(v.extra / RENT.step, v.left / DAY) : stepPrice(0, RENT.days); }
  function rent(g, city, gold, now) {
    const v = view(g, city, now), cost = rentPrice(g, city, now);
    if (v.active && v.extra >= RENT.steps * RENT.step) return no("max"); if (gold < cost) return no("gold");
    const c = slot(g, city), t = clock(c, now); if (!v.active) { c.extra = 0; c.until = t + TERM; }
    c.extra += RENT.step; c.at = t; return { ok: true, cost };
  }
  const renewPrice = (g, city) => totalPrice((obj(g.vault)[city] || { extra: 0 }).extra);
  function renew(g, city, gold, now) {
    const v = view(g, city, now), cost = renewPrice(g, city);
    if (!v.extra) return no("none"); if (v.left > TERM) return no("early"); if (gold < cost) return no("gold");
    const c = slot(g, city), t = clock(c, now); c.until = (v.active ? c.until : t) + TERM; c.at = t; return { ok: true, cost };
  }

  // ----- หน้าต่างคลัง · host: { gear(), gold(), pay(n), moved(), cell(), cityName(id), onToggle(open) } -----
  const CSS = `
  .vt-win .rk-side{position:absolute;right:58px;top:11px;z-index:2}
  .vt-win .rk-body{overflow:hidden;padding:4px 0 2px}
  .vt-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;height:100%}
  .vt-cols>section{display:flex;flex-direction:column;min-width:0;min-height:0}
  .vt-cols .hw-sec{display:flex;justify-content:space-between;gap:8px}
  .vt-cols .hw-sec b{font:700 14px/22px var(--rk-font);color:#fff3cf;font-variant-numeric:tabular-nums}.vt-cols .hw-sec b.over{color:var(--rk-bad)}
  .vt-cols .rk-scroll{flex:1;min-height:0;padding:7px 6px}
  .vt-rent{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:8px;font-size:13px;line-height:18px}
  .vt-rent>span{flex:1 1 100%}.vt-rent .bad{color:var(--rk-bad)}
  .vt-rent .hw-btn{flex:1 1 0;flex-direction:column;gap:0;min-width:0;padding:4px 6px;font-size:13px}
  .vt-rent small{display:block;font-size:12px;color:#fff3cf;font-variant-numeric:tabular-nums}
  @media(max-width:560px) and (min-height:480px){.vt-win .rk-body{overflow:auto}.vt-cols{grid-template-columns:minmax(0,1fr);height:auto}.vt-cols .rk-scroll{overflow:visible}}`;
  function create(host) {
    const RT = root.RpgText.T, W = root.RpgWin, el = W.el, num = (n) => n.toLocaleString();
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
    let city = null, rest = 0;
    const say = { full: "vt.full", bag: "u.bagFull", newer: "vt.newer", gold: "m.shop.noGold", early: "vt.early" };
    function move(run, it, done) {
      const r = run(); if (r.ok) host.moved(); ui.render();
      if (r.ok) W.note(RT(done, { p1: P.itemName(it) })); else if (say[r.why]) W.note("⚠️ " + RT(say[r.why], { n: RENT.days }));
    }
    // หลังจ่าย ปุ่มจ่ายทุกปุ่มพักจนผู้เล่นหยุดกดครบ REST · นับจากเฟรมที่วาดแล้ว เฟรมละไม่เกิน 100 ms เวลาที่เครื่องค้างจึงไม่นับเป็นเวลาหยุดกด
    const REST = 1000;
    function cool() {
      let last = performance.now(); rest = REST;
      requestAnimationFrame(function f(t) {
        rest -= Math.max(0, Math.min(t - last, 100)); last = t; if (rest > 0) return requestAnimationFrame(f);
        ui.win.querySelectorAll("[data-wait]").forEach((b) => { delete b.dataset.wait; b.removeAttribute("aria-disabled"); });
      });
    }
    function pay(run) {
      const r = run(host.gear(), city, host.gold(), Date.now()); if (r.ok) { host.pay(r.cost); cool(); } ui.render();
      if (!r.ok && say[r.why]) W.note("⚠️ " + RT(say[r.why], { n: RENT.days }));
    }
    function grid(key, list, size, run) {
      const box = el("div", "rk-well rk-scroll"), g = el("div", "rpg-bag"); box.dataset.s = key; box.append(g);
      for (let i = 0; i < Math.max(size, list.length); i++) {
        const it = list[i], ok = it && known(it), c = host.cell("rpg-cell", ok ? it : null, key + ":" + i, null, () => { if (it) run(it); });
        if (ok) c.title = P.itemName(it); else if (it) { c.append(el("b", null, "?")); c.setAttribute("aria-label", RT("vt.newer")); } else c.setAttribute("aria-disabled", "true");
        g.append(c);
      }
      return box;
    }
    function payBtn(k, label, cost, run, why) {
      const f = document.createDocumentFragment(); f.append(label, el("small", null, RT("tl.gold", { n: num(cost) })));
      const off = why || (host.gold() < cost ? RT("m.shop.noGold") : ""), b = W.btn(f, () => pay(run), { k, why: off, ask: RT("vt.ask", { n: num(cost) }) });
      if (rest > 0 && !off) { b.dataset.wait = ""; b.setAttribute("aria-disabled", "true"); }
      return b;
    }
    function drawRent(g, v, now) {
      const box = el("div", "vt-rent"), day = (t) => root.OME_I18N.date(new Date(t), { day: "numeric", month: "short", year: "numeric" });
      if (v.extra) box.append(el("span", v.active ? "" : "bad", RT(v.active ? "vt.until" : "vt.ended", { p1: day(v.until), n: Math.ceil(v.left / DAY) })));
      if (v.active || v.extra > RENT.step) box.append(payBtn("renew", RT(v.active ? "vt.renew" : "vt.again", { n: v.extra, d: RENT.days }), renewPrice(g, city), renew, v.left > TERM ? RT("vt.early", { n: RENT.days }) : ""));
      if (!v.active || v.extra < RENT.steps * RENT.step) box.append(payBtn("rent", RT(v.active ? "vt.more" : "vt.rent", { n: RENT.step, d: RENT.days }), rentPrice(g, city, now), rent));
      return box;
    }
    function draw(body, side) {
      const g = host.gear(), now = Date.now(), v = view(g, city, now), cols = el("div", "vt-cols"), left = el("section"), right = el("section");
      side.append(W.gold(host.gold()));
      const head = (t, used, cap) => { const h = el("h2", "hw-sec", t), b = el("b", used > cap ? "over" : "", `${used}/${cap}`); h.append(b); return h; };
      left.append(head(host.cityName(city), v.used, v.cap), grid("vault", (obj(g.vault)[city] || { items: [] }).items, v.cap, (it) => move(() => take(g, city, it, P.BAG_SIZE), it, "vt.took")), drawRent(g, v, now));
      right.append(head(RT("u.tab.bag"), g.inv.length, P.BAG_SIZE), grid("bag", g.inv, P.BAG_SIZE, (it) => move(() => put(g, city, it, Date.now()), it, "vt.put")));
      cols.append(left, right); body.append(cols);
    }
    const ui = W.create({ id: "vault-root", cls: "vt-win", title: RT("vt.title"), draw, onToggle: host.onToggle });
    // ปุ่มบนจอสัมผัสเปิดหน้าต่างตั้งแต่นิ้วแตะ: คลิกที่ตามมาตอนยกนิ้วต้องไม่ฝากของที่โผล่มาใต้นิ้ว (ไม่ได้เริ่มกดในหน้าต่างนี้)
    let pressed = false;
    ["pointerdown", "keydown"].forEach((t) => ui.win.addEventListener(t, () => { pressed = true; }, true));
    ui.win.addEventListener("click", (e) => { if (!pressed && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
    ["pointerdown", "keydown", "click"].forEach((t) => ui.win.addEventListener(t, (e) => {
      if (rest <= 0 || !e.target.closest(".vt-rent")) return;
      rest = REST; if (t === "click") { e.stopPropagation(); e.preventDefault(); }
    }, true));
    // ปุ่มลูกศรเดินในตาราง · สุดแถวแล้วข้ามไปอีกฝั่งด้วยซ้าย/ขวา
    ui.win.addEventListener("keydown", (e) => {
      const at = document.activeElement, g = at && at.closest(".rpg-bag"), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!d) return;
      e.preventDefault(); if (!g) { const f = ui.win.querySelector(".rpg-cell"); if (f) f.focus(); return; }
      const all = [...g.children], i = all.indexOf(at), w = all.filter((c) => c.offsetTop === all[0].offsetTop).length, x = (i % w) + d[0];
      const other = [...ui.win.querySelectorAll(".rpg-bag")].find((b) => b !== g), row = Math.floor(i / w);
      const to = x < 0 || x >= w ? other.children[Math.min(row, Math.floor((other.children.length - 1) / w)) * w + (x < 0 ? w - 1 : 0)] || other.lastElementChild : all[i + d[0] + d[1] * w];
      if (to) to.focus();
    });
    return { open: (id) => { city = id; pressed = false; ui.toggle(true); }, isOpen: ui.isOpen, render: ui.render, close: () => ui.toggle(false) };
  }

  const api = { RENT, clean, view, put, take, rent, renew, stepPrice, rentPrice, renewPrice, known, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgVault = api;
})(typeof window !== "undefined" ? window : globalThis);
