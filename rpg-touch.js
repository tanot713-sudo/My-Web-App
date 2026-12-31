/* rpg-touch.js — หน้าตาเกมของส่วนระหว่างเล่น (ทุกโหมด) + ปุ่มสัมผัส (iPhone แนวนอน):
   จอยเสมือนซ้าย ปุ่มต่อสู้ขวา เมนู ≡ แผ่นเต็มจอ และจอ "หมุนเป็นแนวนอน"
   เป็น DOM ล้วน ไม่รู้กติกาเกม — rpg-main.js ส่ง api เข้ามา (โหมดคีย์บอร์ดมีแค่หน้าตาเกม) */
(function (root) {
  "use strict";
  // จอสัมผัสเป็นอุปกรณ์หลักเท่านั้น (โน้ตบุ๊กจอสัมผัสยังเป็นโหมดคีย์บอร์ด)
  const on = !!(root.matchMedia && root.matchMedia("(hover: none) and (pointer: coarse)").matches);

  const CSS = `
  body.rpg-touch :is(.rpg-open,.yantSkill-open,.tr-open,.mp-open,.as-open,#rpg-exit){display:none!important}
  #rpg-touch,#rpg-touch *{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
  #rpg-touch{position:fixed;inset:0;z-index:45;pointer-events:none;font-family:'IBM Plex Sans Thai','Noto Sans Thai',system-ui,sans-serif}
  #rpg-touch.off .tc{display:none!important}
  #rpg-touch .tc{position:absolute;pointer-events:auto;touch-action:none}
  #rpg-stick{left:0;bottom:0;width:42%;top:calc(96px + env(safe-area-inset-top,0px))}
  #rpg-stick i,#rpg-stick b{position:absolute;display:none;border-radius:50%;pointer-events:none}
  #rpg-stick i{width:118px;height:118px;margin:-59px 0 0 -59px;background:${root.RpgSkin.url("ringbig")} center/100% 100%,radial-gradient(#120b0759,#120b0726)}
  #rpg-stick b{width:50px;height:50px;margin:-25px 0 0 -25px;background:${root.RpgSkin.url("ring")} center/108%,radial-gradient(circle at 50% 32%,#a83020,#2d0905 82%)}
  #rpg-stick.held i,#rpg-stick.held b{display:block}
  .tb{--cd:0;width:var(--d);height:var(--d);border:0;border-radius:50%;background:none;color:#fff;padding:0;isolation:isolate}
  .tb.down{transform:scale(.93)}
  .tb .rk-med{position:absolute;inset:0;width:100%;height:100%}
  .tb::after{content:"";position:absolute;inset:3px;border-radius:50%;background:conic-gradient(#000b calc(var(--cd)*1turn),#0000 0);pointer-events:none}
  .tb small{position:absolute;inset:0;z-index:1;display:grid;place-items:center;font:700 19px/1 var(--rk-font);color:#fff;text-shadow:0 0 4px #000,0 1px 2px #000;font-variant-numeric:tabular-nums}
  .tb.dim .rk-med>i{filter:grayscale(.8) brightness(.5)}
  .t-sk.dim small{font-size:13px;padding-top:24px}.t-sk.dim.cool small{font-size:19px;padding:0}
  #t-atk{--d:78px;right:calc(15px + env(safe-area-inset-right,0px));bottom:calc(69px + env(safe-area-inset-bottom,0px))}
  .t-sk{--d:50px;right:calc(var(--x) + env(safe-area-inset-right,0px));bottom:calc(var(--y) + env(safe-area-inset-bottom,0px))}
  .t-row{--d:46px;bottom:calc(10px + env(safe-area-inset-bottom,0px));right:calc(var(--x) + env(safe-area-inset-right,0px))}
  .t-row small{inset:auto auto -6px 50%;transform:translateX(-50%);min-width:26px;padding:0 5px;background:#120b07;box-shadow:0 0 0 1px #b07a3c;border-radius:2px;font-size:12px;line-height:15px;color:var(--rk-hi)}.t-row small:empty{display:none}
  #rpg-touch #t-talk{position:absolute;right:calc(186px + env(safe-area-inset-right,0px));bottom:calc(72px + env(safe-area-inset-bottom,0px));min-height:46px;max-width:210px;padding:6px 20px;font-size:15px;color:var(--rk-hi)}
  #t-talk[hidden]{display:none}
  #t-menu{--d:44px;right:calc(8px + env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px))}
  .t-badge{position:absolute;top:-5px;right:-4px;z-index:2}
  #t-sheet,#t-panel{position:fixed;z-index:2;inset:0;display:flex;flex-direction:column;background:#150d05f7;pointer-events:auto;padding:calc(8px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px))}
  #t-sheet[hidden],#t-panel[hidden]{display:none}
  :is(#t-sheet,#t-panel) header{display:flex;align-items:center;justify-content:space-between;color:#ffe9a8;font:700 18px/1.3 inherit;padding-bottom:8px;border-bottom:1px solid #8a6a2f}
  :is(#t-sheet,#t-panel) header button{width:44px;height:44px;border-radius:10px;border:2px solid #8a6a2f;background:#2a1d10;color:#f6e7bd;font-size:20px}
  #t-grid{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));grid-auto-rows:minmax(62px,1fr);gap:8px;padding-top:8px}
  #t-grid button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:10px;border:1px solid #a98b4a;background:linear-gradient(#3a2a14,#24180b);color:#f6e7bd;font:700 13px/1.3 inherit;padding:4px}
  #t-grid button span{font-size:22px;line-height:1}
  #t-grid .t-badge{top:5px;right:5px}
  #t-panel{background:#150d05}
  #t-panel .t-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;width:100%;max-width:640px;margin:0 auto;padding-top:6px;color:#f1e2bd}
  #t-panel .t-line{display:flex;align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid #8a6a2f44}
  #t-panel .t-line>.t-txt{flex:1;min-width:0;white-space:pre-line;overflow-wrap:anywhere}
  #t-panel .t-line.col{flex-direction:column;align-items:stretch;gap:6px;border-bottom:0}
  #t-panel .t-line.btns{justify-content:center;border-bottom:0}
  #t-panel .t-body button{min-height:44px;min-width:96px;border-radius:8px;border:2px solid #8a6a2f;background:#2a1d10;color:#f1e2bd;font:700 14px/1.3 inherit;padding:4px 14px;touch-action:manipulation}
  #t-panel .t-body button.primary{background:#e8c874;border-color:#ffe9a8;color:#251a05}
  #t-panel .t-body button:disabled{opacity:.5}
  #t-panel .t-note{min-height:22px;text-align:center;color:#ffe9a8;font:700 14px/1.5 inherit}
  #rpg-rotate{position:fixed;inset:0;z-index:300;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#150d05;color:#ffe9a8;font:700 18px/1.5 'IBM Plex Sans Thai','Noto Sans Thai',system-ui,sans-serif;text-align:center;padding:24px}
  #rpg-rotate span{font-size:56px;line-height:1}
  #rpg-rotate.on{display:flex}`;

  function el(tag, props, kids) {
    const n = Object.assign(document.createElement(tag), props || {});
    (kids || []).forEach((k) => n.appendChild(k));
    return n;
  }

  const plain = (label) => label.replace(/^[^\p{L}]+/u, ""); // ตัดไอคอนหน้าข้อความ

  // api: attack(repeat) holdMs skill(i) skillTip(i) potion(kind) roll() talk() view() menu() → [{icon,label,run,badge}]
  //      portrait(isPortrait) sheet(isOpen) · t = ฟังก์ชันแปลข้อความ
  function create(api) {
    const t = api.t;
    document.head.appendChild(el("style", { textContent: CSS }));
    document.body.classList.add("rpg-touch");
    const layer = el("div", { id: "rpg-touch" });
    const vec = { x: 0, y: 0 };

    // ---- จอย: ปรากฏตรงที่นิ้วแตะในครึ่งซ้าย ----
    const base = el("i"), knob = el("b"), stick = el("div", { id: "rpg-stick", className: "tc" }, [base, knob]);
    let pid = null, ox = 0, oy = 0;
    const RADIUS = 48;
    function move(e) {
      if (e.pointerId !== pid) return;
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
      const dead = d < 12;
      vec.x = dead ? 0 : dx / RADIUS; vec.y = dead ? 0 : dy / RADIUS;
      const r = stick.getBoundingClientRect();
      knob.style.left = ox + dx - r.left + "px"; knob.style.top = oy + dy - r.top + "px";
    }
    function drop() { pid = null; vec.x = vec.y = 0; stick.classList.remove("held"); }
    stick.addEventListener("pointerdown", (e) => {
      if (pid !== null) return;
      e.preventDefault();
      pid = e.pointerId; ox = e.clientX; oy = e.clientY;
      try { stick.setPointerCapture(pid); } catch (err) { /* พอยน์เตอร์จำลอง */ }
      const r = stick.getBoundingClientRect();
      base.style.left = ox - r.left + "px"; base.style.top = oy - r.top + "px";
      stick.classList.add("held"); move(e);
    });
    stick.addEventListener("pointermove", move);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => stick.addEventListener(n, (e) => { if (e.pointerId === pid) drop(); }));
    layer.appendChild(stick);

    // ---- ปุ่ม: ทำงานตอนนิ้วแตะ (pointerdown) จึงกดพร้อมกับจอยได้ ----
    function button(id, cls, icon, label, down, up) {
      const ic = root.RpgSkin.med(icon, id === "t-menu" ? "teal" : ""), note = el("small");
      const b = el("button", { id, className: "tb tc " + cls, type: "button" }, [ic, note]);
      b.setAttribute("aria-label", label);
      let held = false;
      const release = (cancelled) => { if (!held) return; held = false; b.classList.remove("down"); if (up) up(cancelled); };
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); held = true; b.classList.add("down"); if (down) down(); });
      b.addEventListener("pointerup", () => release(false));
      b.addEventListener("pointercancel", () => release(true));
      b.addEventListener("pointerleave", () => release(true));
      b.addEventListener("contextmenu", (e) => e.preventDefault());
      b.ic = ic; b.note = note;
      layer.appendChild(b);
      return b;
    }
    let repeat = null;
    const stopRepeat = () => { clearInterval(repeat); repeat = null; };
    const atk = button("t-atk", "", "i-atk", t("t.attack"), () => { api.attack(false); stopRepeat(); repeat = setInterval(() => api.attack(true), api.holdMs); }, stopRepeat);
    // สกิล: โค้งรอบปุ่มโจมตี · ออกทันทีที่นิ้วแตะ (ไม่รอยกนิ้ว) · กดค้าง = ดูชื่อ/ค่า
    const ARC = [[121, 68], [109, 130], [62, 171], [5, 179]];
    const skills = ARC.map(([x, y], i) => {
      let timer = null;
      const b = button("t-sk" + i, "t-sk", "@lock", t("t.skill", { n: i + 1 }),
        () => { api.skill(i); clearTimeout(timer); timer = setTimeout(() => api.skillTip(i), 450); },
        () => clearTimeout(timer));
      b.style.setProperty("--x", x + "px"); b.style.setProperty("--y", y + "px");
      return b;
    });
    const row = (id, icon, label, x, run) => { const b = button(id, "t-row", icon, label, run); b.style.setProperty("--x", x + "px"); return b; };
    const roll = row("t-roll", "i-roll", t("t.roll"), 9, () => api.roll());
    const mana = row("t-mana", "i-mpp", t("t.mana"), 66, () => api.potion("mana"));
    const life = row("t-life", "i-hpp", t("t.life"), 123, () => api.potion("life"));

    const talk = el("button", { id: "t-talk", className: "tc rk-btn", type: "button", hidden: true });
    talk.addEventListener("pointerdown", (e) => { e.preventDefault(); api.talk(); });
    layer.appendChild(talk);

    // ---- เมนู ≡ ----
    const grid = el("div", { id: "t-grid" });
    const close = el("button", { type: "button", textContent: "✕" });
    close.setAttribute("aria-label", t("m.close"));
    const sheet = el("div", { id: "t-sheet", hidden: true }, [el("header", {}, [el("strong", { textContent: t("t.menu") }), close]), grid]);
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", t("t.menu"));
    function setSheet(open) {
      sheet.hidden = !open;
      if (open) {
        grid.textContent = "";
        api.menu().forEach((item) => {
          const b = el("button", { type: "button" }, [el("span", { textContent: item.icon }), document.createTextNode(plain(item.label))]);
          if (item.id) b.dataset.k = item.id;
          if (item.badge) b.appendChild(el("b", { className: "t-badge rk-badge", textContent: item.badge }));
          b.addEventListener("click", () => { setSheet(false); item.run(); });
          grid.appendChild(b);
        });
      }
      api.sheet(open);
    }
    close.addEventListener("click", () => setSheet(false));
    const menuBtn = button("t-menu", "", "@menu", t("t.menu"), null, (cancelled) => { if (!cancelled) setTimeout(() => setSheet(true), 0); });
    const points = menuBtn.appendChild(el("b", { className: "t-badge rk-badge", hidden: true })); // แต้มสกิลที่ใช้ได้ตอนนี้
    layer.appendChild(sheet);

    // ---- แผงของเกม (ร้าน ตีเหล็ก เควส บทพูด ฯลฯ) เป็นแผ่นเต็มจอ เลื่อนได้ ตัวอักษรอ่านออก ----
    const pTitle = el("strong"), pClose = el("button", { type: "button", textContent: "✕" }), pBody = el("div", { className: "t-body" });
    const note = el("div", { className: "t-note" });
    note.setAttribute("aria-live", "polite");
    pClose.setAttribute("aria-label", t("m.close"));
    const panel = el("div", { id: "t-panel", hidden: true }, [el("header", {}, [pTitle, pClose]), pBody, note]);
    panel.setAttribute("role", "dialog");
    let noteTimer = null, onClose = null;
    pClose.addEventListener("click", () => { if (onClose) onClose(); });
    layer.appendChild(panel);
    function button_(it) {
      const b = el("button", { type: "button", textContent: it.label, disabled: !!it.off, className: it.primary ? "primary" : "" });
      b.addEventListener("click", it.tap);
      return b;
    }
    function text_(it) {
      const d = el("div", { className: "t-txt", textContent: it.label });
      d.style.cssText = `color:${it.color};font-size:${it.size + 3}px;font-weight:${it.bold ? 700 : 400};text-align:${it.center ? "center" : "left"};line-height:1.55`;
      return d;
    }
    // items = ตัวอักษร/ปุ่มของแผงพร้อมตำแหน่งบนแคนวาส — จัดเป็นแถวตามที่ซ้อนกันแนวตั้ง
    function showPanel(title, items, width, close) {
      const keep = !panel.hidden && pTitle.textContent === title ? pBody.scrollTop : 0;
      if (panel.hidden) note.textContent = "";
      onClose = close; pTitle.textContent = title; panel.setAttribute("aria-label", title);
      pBody.textContent = "";
      const rows = [];
      items.slice().sort((a, b) => a.top - b.top).forEach((it) => {
        const row = rows[rows.length - 1];
        if (row && it.top < row.bottom + 4) { row.items.push(it); row.bottom = Math.max(row.bottom, it.top + it.h); }
        else rows.push({ items: [it], bottom: it.top + it.h });
      });
      rows.forEach((row) => {
        const btns = row.items.filter((i) => i.tap), texts = row.items.filter((i) => !i.tap);
        let line;
        if (btns.some((b) => b.w >= width * 0.55)) line = el("div", { className: "t-line col" }, row.items.map((i) => (i.tap ? button_(i) : text_(i))));
        else if (!texts.length) line = el("div", { className: "t-line btns" }, btns.map(button_));
        else {
          const col = el("div", { className: "t-txt" }, texts.map(text_));
          line = el("div", { className: "t-line" }, [col].concat(btns.map(button_)));
        }
        pBody.appendChild(line);
      });
      panel.hidden = false;
      pBody.scrollTop = keep;
    }

    const rotate = el("div", { id: "rpg-rotate" }, [el("span", { textContent: "📱" }), el("div", { textContent: t("t.rotate") })]);
    rotate.setAttribute("role", "status");
    document.body.append(layer, rotate);

    const portrait = root.matchMedia("(orientation: portrait)");
    const turned = () => { rotate.classList.toggle("on", portrait.matches); if (portrait.matches) { drop(); stopRepeat(); } api.portrait(portrait.matches); };
    if (portrait.addEventListener) portrait.addEventListener("change", turned); else portrait.addListener(turned);
    turned();
    root.addEventListener("blur", () => { drop(); stopRepeat(); });

    const seen = new Map();
    function set(b, icon, note, cd, dim) {
      const key = icon + "|" + note + "|" + cd + "|" + dim;
      if (seen.get(b) === key) return;
      seen.set(b, key);
      root.RpgSkin.setArt(b.ic, icon); b.note.textContent = note; b.classList.toggle("cool", cd > 0); b.style.setProperty("--cd", cd); b.classList.toggle("dim", !!dim);
    }
    let hidden = false;
    return {
      vector: () => vec,
      showPanel,
      hidePanel: () => { panel.hidden = true; },
      note(msg) { clearTimeout(noteTimer); note.textContent = msg; noteTimer = setTimeout(() => { note.textContent = ""; }, 2200); },
      // s = { off, skills:[{icon,note,cd,dim}], life, mana (จำนวนครั้งที่ใช้ได้), points (แต้มสกิลค้าง), lifeCd, manaCd, roll (สัดส่วนคูลดาวน์), talk (ข้อความ|null) }
      update(s) {
        if (s.off !== hidden) { hidden = s.off; layer.classList.toggle("off", s.off); if (s.off) { drop(); stopRepeat(); } }
        if (s.off) return;
        s.skills.forEach((k, i) => set(skills[i], k.art, k.note, k.cd, k.dim));
        set(life, "i-hpp", String(s.life), s.lifeCd, s.life <= 0);
        set(mana, "i-mpp", String(s.mana), s.manaCd, s.mana <= 0);
        set(roll, "i-roll", "", s.roll, false);
        set(atk, "i-atk", "", 0, false);
        set(menuBtn, "@menu", "", 0, false);
        const pts = s.points ? String(s.points) : "";
        if (points.textContent !== pts) {
          points.textContent = pts; points.hidden = !pts;
          menuBtn.setAttribute("aria-label", t("t.menu") + (pts ? " · " + plain(t("m.menu.skillsPts", { pts })) : ""));
        }
        if (talk.hidden !== !s.talk) talk.hidden = !s.talk;
        if (s.talk && talk.textContent !== s.talk) talk.replaceChildren(root.RpgSkin.rich(s.talk));
      },
    };
  }

  root.RpgTouch = { on, create };
})(window);
