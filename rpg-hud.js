/* rpg-hud.js — HUD ระหว่างเล่น (DOM): กรอบตัวละคร/ลูกแก้ว เป้าหมาย ม้วนเควสต์ มินิแมป แถบสกิล เมนู บันทึก
   ไม่รู้กติกาเกม: rpg-main.js ส่งค่ามาทาง update() และรับการกดทาง api · จอสัมผัสใช้ปุ่มของ rpg-touch.js
   พิกัดทุกบล็อกเป็นพิกเซลของแบบ (จอสัมผัส 844×390 · จอคอม 1280×720 × --u) ยึดกับมุมจอ */
(function (root) {
  "use strict";
  const S = root.RpgSkin, { el, url, rich } = S;
  const CSS = `
  #rpg-hud{position:fixed;top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);bottom:env(safe-area-inset-bottom,0px);left:env(safe-area-inset-left,0px);z-index:44;pointer-events:none;overflow:hidden;color:var(--rk-ink);font:600 13px/1.4 var(--rk-font);-webkit-user-select:none;user-select:none}
  #rpg-hud *{box-sizing:border-box}
  .h-b{position:absolute;zoom:var(--u,1)}
  #rpg-hud .off{visibility:hidden}
  :where(#rpg-hud) button{pointer-events:auto;cursor:pointer;touch-action:manipulation;border:0;padding:0;background:none;color:inherit;font:inherit}
  .h-shade{text-shadow:0 1px 2px #000,0 0 3px #000}
  /* กรอบไม้บาง ๆ ของ HUD */
  .h-fr{position:absolute;filter:drop-shadow(0 2px 4px #000a)}
  .h-fr::before{content:"";position:absolute;inset:0;background:${url("wood")} center/330px}
  .h-fr::after{content:"";position:absolute;z-index:1;inset:-3px;border:var(--w,18px) solid transparent;border-image:${url("frame")} 112/var(--w,18px) stretch;pointer-events:none}
  .h-fr>*{z-index:2}
  .h-lv{position:absolute;z-index:4;display:grid;place-items:center;border-radius:4px;background:linear-gradient(#8f2416,#4a0f08);box-shadow:0 0 0 1.5px #c98f45,0 0 0 2.5px #120a05;font:400 14px/1 var(--rk-disp);color:var(--rk-hi)}
  /* จอสัมผัส: หน้า ชื่อ เลือด พลัง XP */
  .h-face{position:absolute;z-index:3;left:22px;top:14px;width:56px;height:56px;border-radius:50%;background:center/cover #12302f}
  .h-face::after{content:"";position:absolute;inset:-5%;background:${url("ring")} center/100% 100%}
  .h-fan{position:absolute;z-index:2;left:4.500px;top:5px;width:81px;height:75.500px}
  .h-name{position:absolute;left:22px;top:3px;width:160px;display:flex;justify-content:space-between;align-items:baseline;gap:6px;white-space:nowrap}
  .h-name b{font:400 12.500px/18px var(--rk-disp);color:var(--rk-hi);overflow:hidden;text-overflow:ellipsis}.h-name span{flex:none;font-size:11.500px;color:#e9c98f}
  .h-me .rk-bar{position:absolute}.h-me .rk-bar b{font-size:11px;line-height:1}
  .h-es{position:absolute;z-index:3;height:4px;background:#0d0705;box-shadow:0 0 0 1px #2b83b8;overflow:hidden}.h-es i{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(var(--f,0));background:#a5e3ff}
  /* ม้วนเควสต์ */
  .h-scroll{position:relative;display:flex;align-items:center;gap:7px;height:30px;padding:0 17px 0 16px;isolation:isolate;color:#3a2110;font:600 13px/20px var(--rk-font);white-space:nowrap}
  .h-scroll::before{content:"";position:absolute;z-index:-1;inset:-8px -4px;border-style:solid;border-width:0 14px;border-image:${url("scroll")} 0 44 fill/0 14px stretch;filter:drop-shadow(0 2px 3px #000a)}
  .h-scroll svg{flex:none;font-size:14px;color:#8f2416}.h-scroll span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.h-scroll b{flex:none;color:#8f2416;font-variant-numeric:tabular-nums}
  /* จอแคบกับแถบบอสที่สอง: ม้วนเควสต์หดให้พ้นแถบ */
  @media(max-width:760px){.two .h-qb{min-width:0!important;max-width:182px!important}}
  .h-list{margin:4px 8px 0 10px;padding:6px 10px;background:#120b07b8;font-size:13px;line-height:22px}
  .h-list:empty{display:none}.h-list div{display:flex;gap:8px;white-space:nowrap}.h-list span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.h-list b{flex:none;color:#e9b85c;font-variant-numeric:tabular-nums}
  .h-list .ok,.h-list .ok b{color:var(--rk-good)}
  /* บัฟและสถานะ */
  .h-buffs{display:flex;gap:6px;flex-wrap:wrap}.h-buffs button{position:relative;min-width:30px;height:30px;padding:0 5px;border-radius:4px;background:#120b07d9;box-shadow:0 0 0 1px #a56f35;font-size:16px;line-height:1}
  .h-buffs .rk-e{margin:0}.h-buffs .rk-x{font-size:16px}.h-buffs small{position:absolute;left:50%;top:calc(100% + 1px);transform:translateX(-50%);font:700 11px/13px var(--rk-font);color:var(--rk-hi);white-space:nowrap;text-shadow:0 1px 2px #000,0 0 3px #000}
  /* เป้าหมาย */
  .h-tgt{height:44px;text-align:center}
  .h-tgt .n{display:flex;justify-content:center;align-items:baseline;gap:7px;height:19px;white-space:nowrap;font:400 14px/19px var(--rk-disp);color:#fff6e0;text-shadow:0 1px 2px #000,0 0 4px #000}
  .h-tgt.boss .n{color:#ffe9b0}.h-tgt .n small{font:600 12px/19px var(--rk-font);color:#ffd98a}
  .h-tgt .n>i{flex:none;align-self:center;height:15px;font-size:15px;line-height:1}
  .h-tgt .n.rare>span{color:#ffe066}.h-tgt .n.magic>span{color:#c3caff}.h-tgt .n.long{margin:0 -18px}.h-tgt .n.long>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
  .h-tgt .rk-bar{position:absolute;left:16px;right:16px;top:23px;height:15px;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 50%,calc(100% - 7px) 100%,7px 100%,0 50%)}
  .h-tgt .rk-bar b{font-size:11.500px;line-height:1}
  .h-tgt::after{content:"";position:absolute;inset:15px 0 -1px;border-style:solid;border-width:10px 28px;border-image:${url("bar")} 36 100/10px 28px stretch}
  /* มินิแมป */
  .h-map{cursor:pointer}#rpg-hud .h-map{pointer-events:auto}.h-map canvas{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);background:#0a0705}
  .h-zone{position:absolute;left:5px;right:5px;bottom:4px;padding:6px 3px 0;background:linear-gradient(#0000,#000b 60%);text-align:center;font-size:11px;line-height:15px;color:#fff3cf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .h-info{display:flex;align-items:center;justify-content:space-between;gap:6px;height:21px;padding:0 6px;white-space:nowrap;font-size:11.500px;font-variant-numeric:tabular-nums}
  .h-info::after{border-width:0!important;inset:0;box-shadow:inset 0 0 0 1px #7d5227,0 0 0 1px #120a05}
  .h-info span{overflow:hidden;text-overflow:ellipsis}.h-info .g{flex:none}.h-info .rk-e{margin:0 3px 0 0}
  /* จอคอม: ลูกแก้ว */
  .h-orb{position:absolute;width:104px;height:104px;border-radius:50%;background:#120808;overflow:hidden}
  .h-orb i{position:absolute;inset:0;transform:translateY(calc((1 - var(--f,0))*100%));transition:transform .2s}
  .h-orb.hp i{background:radial-gradient(circle at 42% 30%,#ff7a5c,#d5231c 40%,#4a0505)}.h-orb.mp i{background:radial-gradient(circle at 42% 30%,#7cc7ff,#1c6fdb 40%,#061d56)}
  .h-orb::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(ellipse at 50% 4%,#ffffffa0,#fff0 45%);box-shadow:inset 0 0 14px #000c}
  .h-orb b{position:absolute;z-index:1;inset:0;display:grid;place-content:center;text-align:center;font:700 17px/22px var(--rk-font);color:#fff;font-variant-numeric:tabular-nums}.h-orb b small{font-size:13px;line-height:18px}
  .h-of{position:absolute;width:153.500px;height:142.800px;filter:drop-shadow(0 4px 6px #000a)}.h-of.r{transform:scaleX(-1)}
  .h-or{position:absolute;width:120px;height:120px;background:${url("ringbig")} center/100% 100%}
  /* จอคอม: แถบสกิลและเมนู */
  .h-slot{position:absolute;width:54px;height:54px}
  .h-slot>i{position:absolute;inset:3px;display:grid;place-items:center;background:center/112% #120b07;font-size:22px;color:#c9a97c}
  .h-slot::before{content:"";position:absolute;z-index:1;inset:-3px;border:9px solid transparent;border-image:${url("sf")} 36/9px stretch}
  .h-slot::after{content:"";position:absolute;inset:3px;background:conic-gradient(#000c calc(var(--cd,0)*1turn),#0000 0);pointer-events:none}
  .h-slot.dim>i{filter:grayscale(.75) brightness(.55)}
  .h-slot .c{position:absolute;z-index:2;inset:0;display:grid;place-items:center;font:700 21px/1 var(--rk-font);color:#fff}
  .h-slot .m{position:absolute;z-index:2;right:5px;top:3px;font:700 12px/14px var(--rk-font);color:var(--rk-blue)}.h-slot .m.no{color:var(--rk-bad)}
  .h-slot .rk-key{position:absolute;z-index:3;left:50%;bottom:-8px;transform:translateX(-50%)}
  .h-slot .num{color:#fff}.h-slot.ready .num{color:#fff3cf}
  .h-slot .lv{position:absolute;z-index:2;left:0;right:0;bottom:9px;text-align:center;font:700 11px/13px var(--rk-font);color:var(--rk-bad)}
  .h-mb{position:relative;width:40px;height:40px}.h-mb>i{position:absolute;inset:2px;display:grid;place-items:center;background:center/104% radial-gradient(circle at 50% 32%,#3a2414,#120b07 82%);color:#ffe9b8;font-size:21px}
  .h-mb::before{content:"";position:absolute;z-index:1;inset:-3px;border:8px solid transparent;border-image:${url("sf")} 36/8px stretch}
  .h-mb .rk-key{position:absolute;z-index:2;right:-4px;bottom:-5px}.h-mb .rk-badge{position:absolute;z-index:3;right:-7px;top:-9px}
  .h-menu{display:grid;grid-template-columns:repeat(4,40px);gap:9px 8px}
  @media(hover:hover) and (pointer:fine){.h-slot:hover>i,.h-mb:hover>i{filter:brightness(1.25)}}
  .h-slot:active,.h-mb:active{transform:scale(.95)}
  .h-gold{font-size:18px;line-height:24px;font-variant-numeric:tabular-nums;white-space:nowrap}
  .h-log{width:250px;padding:6px 10px;background:#120b07a6;font-size:13px;line-height:21px}.h-log:empty{display:none}
  .h-log div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #hud-more-pop{position:absolute;right:0;bottom:calc(100% + 40px);display:none;width:190px;padding:12px;pointer-events:auto;background:${url("wood")} center/330px;box-shadow:0 0 0 2px #8a5c2d,0 0 0 3px #120a05,0 6px 14px #000c}
  #hud-more-pop.open{display:grid;gap:6px}
  #hud-more-pop button{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 10px;background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line);font-size:0;text-align:left}
  #hud-more-pop button::before{content:"";flex:none;width:32px;height:32px;border-radius:50%;background:var(--i) center/104%}
  #hud-more-pop button::after{content:attr(aria-label);font:600 14px/20px var(--rk-font)}
  #hud-more-pop button:hover{background:linear-gradient(#2b1b11,#1a100a)}`;

  // api: touch t(คีย์) skill(i) attack() potion(kind) quest() map() menu: [{k,art,key,label,run}] openers: [[selector, ภาพ, ชื่อ]]
  function create(api) {
    document.head.appendChild(el("style", "", CSS));
    const touch = api.touch, hud = el("div", touch ? "touch" : "pc"); hud.id = "rpg-hud"; document.body.appendChild(hud);
    // Phaser ฟังที่ window: กดปุ่ม HUD ต้องไม่ทะลุไปโดนฉาก
    hud.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
    hud.addEventListener("mousedown", (e) => { e.stopPropagation(); e.preventDefault(); }); // ไม่แย่งโฟกัส: ปุ่มลัดยังเป็นของเกม
    const block = (cls, at, kids) => { const b = el("div", "h-b " + cls, kids); b.style.cssText = at; hud.appendChild(b); return b; };
    const place = (n, css) => { n.style.cssText = css; return n; };
    // เขียน DOM เฉพาะเมื่อค่าเปลี่ยน (k = ช่องของโหนดนั้น)
    const seen = new WeakMap(), once = (n, k, v, fn) => { let m = seen.get(n); if (!m) seen.set(n, (m = {})); if (m[k] !== v) { m[k] = v; fn(v); } };
    const text = (n, v) => once(n, "t", v, () => { n.textContent = v; });
    const richText = (n, v) => once(n, "t", v, () => n.replaceChildren(rich(v)));
    const frac = (n, a, b) => { const f = b > 0 ? Math.max(0, Math.min(1, a / b)) : 0; once(n, "f", f, () => n.style.setProperty("--f", f)); };
    const bar = (kind, css) => { const i = el("i", kind), b = el("b"), n = place(el("span", "rk-bar", [i, b]), css); return { n, i, b }; };
    const pair = (a, b) => `${Math.round(a).toLocaleString()} / ${Math.round(b).toLocaleString()}`;

    // ---- ตัวละคร ----
    let me, hp, mp, xp, es, dodge, lv, name, cls, face, hpT, mpT;
    if (touch) {
      const fan = S.img("fan", 0, "h-fan"); face = el("span", "h-face"); lv = place(el("span", "h-lv"), "left:24px;top:49px;width:26px;height:19px;transform:translateX(0)");
      name = el("b"); cls = el("span"); hp = bar("rk-hp", "left:12px;top:21px;width:174px;height:15px"); mp = bar("rk-mp", "left:12px;top:38px;width:174px;height:13px"); xp = bar("rk-xp", "left:84px;top:77px;width:166px;height:5px"); xp.n.classList.add("flat");
      es = place(el("span", "h-es", el("i")), "left:16px;top:35.500px;width:164px");
      const plate = place(el("div", "h-fr", [el("div", "h-name", [name, cls]), hp.n, mp.n, es]), "left:66px;top:13px;width:192px;height:56px");
      me = block("h-me rpg-side", "left:0;top:0;width:260px;height:84px", [plate, fan, face, lv, xp.n]);
      place(fan, ""); hpT = hp.b; mpT = mp.b;
    } else {
      const orb = (k, x) => { const i = el("i"), b = el("b", "h-shade"), n = place(el("div", "h-orb " + k, [i, b]), `left:${x - 52}px;top:26px`); return { n, i: n, b }; };
      const fanAt = (x, r) => place(S.img("fan", 0, "h-of" + (r ? " r" : "")), `left:${r ? x - 69.500 : x - 84}px;top:4px`), ring = (x) => place(el("i", "h-or"), `left:${x - 60}px;top:18px`);
      const frame = place(el("div", "h-fr"), "left:118px;top:50px;width:472px;height:82px;--w:20px");
      hp = orb("hp", 76); mp = orb("mp", 632); hpT = hp.b; mpT = mp.b;
      dodge = bar("rk-st", "left:150px;top:39px;width:408px;height:6px"); xp = bar("rk-xp", "left:132px;top:136px;width:444px;height:7px"); [dodge, xp].forEach((b) => { b.n.classList.add("flat"); b.n.style.position = "absolute"; });
      es = place(el("span", "h-es", el("i")), "left:150px;top:31px;width:408px"); lv = place(el("span", "h-lv"), "left:60px;top:125px;width:32px;height:20px");
      me = block("h-me h-deck rpg-side", "left:50%;bottom:0;width:708px;height:148px;margin-left:-354px", [frame, dodge.n, es, xp.n, fanAt(76), fanAt(632, 1), hp.n, mp.n, ring(76), ring(632), lv]);
    }

    // ---- แถบสกิล (จอคอม) ----
    const slots = {};
    const slot = (k, i, key, cls_, run) => {
      const art = el("i"), c = el("span", "c h-shade"), m = el("span", "m h-shade num"), l = el("span", "lv h-shade"), b = place(el("button", "h-slot " + (cls_ || ""), [art, c, m, l, el("span", "rk-key", key)]), `left:${150 + i * 59}px;top:64px`);
      b.type = "button"; b.addEventListener("pointerdown", (e) => { if (!e.button) run(); }); me.appendChild(b); slots[k] = { b, art, c, m, l };
    };
    if (!touch) {
      slot("life", 0, "Q", "rpg-flask", () => api.potion("life")); slot("atk", 1, "SPC", "", () => api.attack());
      for (let i = 0; i < 4; i++) slot(i, i + 2, String(i + 1), "", () => api.skill(i));
      slot("mana", 6, "R", "rpg-flask", () => api.potion("mana"));
    }
    const setSlot = (k, d) => {
      const s = slots[k]; once(s.art, "a", d.art, () => { if (d.art[0] === "@") { s.art.style.backgroundImage = ""; s.art.innerHTML = S.glyph(d.art.slice(1)); } else { s.art.textContent = ""; s.art.style.backgroundImage = url(d.art); } });
      text(s.c, d.note || ""); text(s.m, d.num == null ? "" : String(d.num)); text(s.l, d.lv || ""); once(s.b, "s", `${d.cd}|${!!d.dim}|${!!d.low}|${!!d.ready}`, () => { s.b.style.setProperty("--cd", d.cd || 0); s.b.classList.toggle("dim", !!d.dim); s.b.classList.toggle("ready", !!d.ready); s.m.classList.toggle("no", !!d.low); });
      if (d.title) once(s.b, "n", d.title, () => { s.b.title = d.title; s.b.setAttribute("aria-label", d.title); });
    };

    // ---- เควสต์ บัฟ ----
    const q1 = el("span"), qn = el("b"), scroll = el(touch ? "div" : "button", "h-scroll h-quest", [S.svg("quest"), q1, qn]), qlist = el("div", "h-list");
    if (touch) block("h-qb", "left:80px;top:84px;min-width:216px;max-width:246px", scroll);
    else { scroll.type = "button"; scroll.style.width = "100%"; scroll.addEventListener("click", () => api.quest()); text(q1, S.plain(api.t("m.hud.quests"))); block("", "right:18px;top:192px;width:226px", [scroll, qlist]); }
    const split = (t) => { t = S.plain(t); const m = /^(.*?)\s+(\d+\/\d+)$/.exec(t); return m ? [m[1], " " + m[2]] : [t, ""]; };
    const buffs = block("h-buffs", touch ? "left:80px;top:122px;max-width:230px" : "left:16px;top:72px;max-width:300px");
    let tips = []; buffs.addEventListener("click", (e) => { const i = [...buffs.children].indexOf(e.target.closest("button")); if (tips[i]) api.tip(tips[i]); });

    // ---- เป้าหมาย / บอสประจำห้อง ----
    const target = (css) => { const n = el("span"), ico = el("i"), sub = el("small"), b = bar("rk-hp", ""), box = block("h-tgt off", css, [el("div", "n", [n, sub]), b.n]); ico.setAttribute("role", "img"); return { box, n, ico, sub, b }; };
    const tw = touch ? 184 : 240, tgt = target(touch ? "left:max(calc(50% - 92px),266px);top:10px;width:184px" : `left:50%;top:14px;width:${tw}px;margin-left:${-tw / 2}px`), boss = target(touch ? "left:max(calc(50% - 92px),266px);top:60px;width:184px" : `left:50%;top:66px;width:${tw}px;margin-left:${-tw / 2}px`);
    const setTarget = (T, d) => {
      once(T.box, "on", !!d, () => T.box.classList.toggle("off", !d)); if (!d) return;
      richText(T.n, S.plain(d.name)); richText(T.sub, S.plain(d.sub || ""));
      once(T.ico, "elem", d.elem || "", () => { if (!d.elem) return T.ico.remove(); T.ico.replaceChildren(S.elem(d.elem)); T.ico.setAttribute("aria-label", api.t("c.lineElem", { p1: root.RpgCore.elemName(d.elem) })); T.n.before(T.ico); });
      once(T.n, "fit", d.name + d.sub + d.rar + d.elem, () => { // ชื่อมอนแรร์ยาว: ย่อก่อน แล้วค่อยตัดท้าย ไม่ให้ชนกรอบเลือดกับแผนที่
        const row = T.n.parentNode, room = row.clientWidth + 36; row.className = "n" + (d.rar ? " " + d.rar : ""); row.style.fontSize = "";
        const k = room / (T.n.offsetWidth + T.sub.offsetWidth + 7 + (d.elem ? T.ico.offsetWidth + 7 : 0)); if (k < 1) { row.style.fontSize = Math.max(11, 14 * k) + "px"; row.classList.add("long"); }
      }); text(T.b.b, d.max > 1 ? pair(Math.max(0, d.hp), d.max) : ""); frac(T.b.i, d.hp, d.max); once(T.box, "boss", !!d.boss, () => T.box.classList.toggle("boss", !!d.boss));
    };

    // ---- มินิแมป ----
    const cv = document.createElement("canvas"), zone = el("span"), clock = el("span", "g"), gold = el("span", "g");
    const mapBox = block("h-fr h-map", touch ? "right:66px;top:14px;width:112px;height:82px;--w:22px" : "right:22px;top:20px;width:172px;height:126px;--w:30px", cv);
    const dpr = Math.min(3, root.devicePixelRatio || 1); cv.width = (touch ? 104 : 164) * dpr; cv.height = (touch ? 74 : 118) * dpr;
    mapBox.addEventListener("click", () => api.map()); mapBox.setAttribute("role", "button"); mapBox.setAttribute("aria-label", api.t("t.bigMap"));
    if (touch) { zone.className = "h-zone"; mapBox.appendChild(zone); block("h-fr h-info", "right:64px;top:106px;min-width:116px", [clock, gold]); }
    else { block("h-fr h-info", "right:20px;top:157px;width:176px;height:24px;font-size:13px;padding:0 10px", [zone, clock]); }

    // ---- เมนู ทอง บันทึก (จอคอม) ----
    let log, badge, more;
    if (!touch) {
      block("h-gold h-shade", "right:18px;bottom:110px", gold);
      const menu = block("h-menu", "right:18px;bottom:15px", api.menu.map((m) => {
        const i = el("i"); if (m.art[0] === "@") i.innerHTML = S.glyph(m.art.slice(1)); else i.style.backgroundImage = url(m.art);
        const b = el("button", "h-mb", i); b.type = "button"; b.title = m.label; b.setAttribute("aria-label", m.label); b.dataset.k = m.k; if (m.key) b.appendChild(el("span", "rk-key", m.key));
        if (m.k === "skills") { badge = b.appendChild(el("span", "rk-badge")); badge.hidden = true; }
        b.addEventListener("click", (e) => { if (m.k === "more") { e.stopPropagation(); more.classList.toggle("open"); } m.run(); }); return b;
      }));
      more = el("div"); more.id = "hud-more-pop"; menu.appendChild(more);
      document.addEventListener("click", () => more.classList.remove("open"));
      const exit = document.getElementById("rpg-exit"); if (exit) exit.prepend(S.svg("exit"));
      log = block("h-log", "left:14px;bottom:14px");
    }
    // ปุ่มเปิดของแต่ละหน้าต่าง (สร้างโดย RpgWin) รวมอยู่ใน ⋯ · จอสัมผัสเปิดจากเมนู ≡
    function gather() { api.openers.forEach(([q, art, label]) => { const b = document.querySelector(q); if (!b) return; b.title = label; b.setAttribute("aria-label", label); b.style.setProperty("--i", url(art)); if (more) more.appendChild(b); else b.hidden = true; }); }

    return {
      root: hud, canvas: cv, gather,
      // ขนาดตามจอ (จอคอม) แล้วคืนตำแหน่งที่ของบนแคนวาสต้องหลบ — พิกเซลเทียบกับกล่องของเกม
      layout(w, h) {
        const u = touch ? 1 : Math.max(0.8, Math.min(1.5, Math.min(w / 1280, h / 720))); hud.style.setProperty("--u", u);
        const o = hud.getBoundingClientRect(), box = (n) => { const r = n.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
        return { u, tgt: box(tgt.box), boss: box(boss.box), map: box(mapBox), deck: touch ? null : box(me) };
      },
      update(s) {
        text(lv, String(s.level)); frac(hp.i, s.hp, s.hpMax); frac(mp.i, s.mp, s.mpMax); frac(xp.i, s.xp, s.xpMax);
        if (touch) { text(name, s.name); text(cls, s.cls); once(face, "l", s.look, () => { face.style.backgroundImage = url("face_" + s.look); }); text(hpT, pair(s.hp, s.hpMax)); text(mpT, pair(s.mp, s.mpMax)); }
        else [[hpT, s.hp, s.hpMax], [mpT, s.mp, s.mpMax]].forEach(([n, a, b]) => once(n, "t", `${Math.round(a)}/${b}`, () => n.replaceChildren(String(Math.round(a)), el("small", "", "/ " + b))));
        once(es, "on", s.esMax > 0, () => { es.hidden = !(s.esMax > 0); }); if (s.esMax > 0) { frac(es.firstChild, s.es, s.esMax); if (!touch) es.title = `${root.RpgText.T("u.stat.es")} ${Math.round(s.es)}/${s.esMax}`; }
        if (dodge) frac(dodge.i, s.dodge, 1);
        richText(gold, "💰 " + s.gold.toLocaleString());
        text(zone, S.plain(s.zone)); if (s.clock) richText(clock, s.clock);
        setTarget(tgt, s.target); setTarget(boss, s.boss); once(hud, "two", !!s.boss, (on) => hud.classList.toggle("two", on));
        const Q = s.quests; if (Q.length) {
          if (touch) { const [a, b] = split(Q[0].t); once(q1, "q", a, () => { q1.style.fontSize = ""; q1.textContent = a; }); text(qn, b); once(q1, "w", a + b, () => { const k = q1.clientWidth / q1.scrollWidth; if (k < 1) q1.style.fontSize = Math.max(11, 13 * k) + "px"; }); }
          else once(qlist, "q", JSON.stringify(Q), () => qlist.replaceChildren(...Q.map((q) => { const [a, b] = split(q.t); const d = el("div", q.ok ? "ok" : "", [el("span", "", rich(a)), el("b", "", b)]); if (q.k) d.dataset.k = q.k; return d; })));
        }
        tips = s.buffs.map((b) => b.tip); once(buffs, "b", JSON.stringify(s.buffs), () => buffs.replaceChildren(...s.buffs.map((b) => { const x = el("button", "", [rich(b.icon), el("small", "", b.left)]); x.type = "button"; return x; })));
        if (!touch) {
          Object.keys(s.slots).forEach((k) => setSlot(k, s.slots[k]));
          text(badge, String(s.points)); once(badge, "on", s.points > 0, (on) => { badge.hidden = !on; });
        }
      },
      log(lines) { if (log) log.replaceChildren(...lines.map((L) => { const d = el("div", "", rich(L.text)); d.style.color = L.color; return d; })); },
    };
  }
  root.RpgHud = { create };
})(window);
