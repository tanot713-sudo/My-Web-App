/* rpg-window.js — โครงหน้าต่าง DOM ของเกม Himavanta (กระเป๋า ยันต์ เส้นทางวิชา สำนัก ม้วนแผนที่)
   เปิด/ปิด/Esc/ปุ่มลัด โฟกัสคงที่หลังวาดใหม่ ข้อความสถานะ และปุ่มที่บอกเหตุผลเมื่อใช้ไม่ได้ · ไม่รู้กติกาเกม */
(function (root) {
  "use strict";
  const RT = root.RpgText.T;
  const S = root.RpgSkin;
  const CSS = `
  .hw-root{position:fixed;inset:0;z-index:51;pointer-events:none;color:var(--rk-ink)}
  .hw-root *{box-sizing:border-box}
  .hw{display:none;outline:0}.hw.open{display:block}
  .hw button{color:var(--rk-ink);cursor:pointer;touch-action:manipulation;font-family:var(--rk-font)}
  body.rpg-touch .hw button{min-width:44px;min-height:44px}
  .hw-tabs{display:flex;gap:8px;margin-bottom:8px}.hw-tabs .hw-btn{flex:1 1 auto;white-space:nowrap;padding:4px 6px;font-size:13px}
  .hw-list{display:flex;flex-direction:column;gap:6px}.hw-list>*{flex:none}
  .hw-row{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;padding:5px 10px;text-align:left;border:0;font:600 14px/20px var(--rk-font);background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line),inset 0 0 12px #000c;border-radius:3px}
  .hw-row .g{flex:1;min-width:0;color:#fff3cf}.hw-row .e{flex:none;font-weight:700;font-variant-numeric:tabular-nums}
  .hw-row small{display:block;font-size:12px;line-height:17px;font-weight:500;color:var(--rk-dim)}
  .hw-row>.i{flex:none;display:grid;place-items:center;min-width:26px;font-size:20px;line-height:1;color:var(--rk-gold)}
  button.hw-row[aria-pressed=true],.hw-row.on{box-shadow:0 0 0 2px #ffd98a,0 0 10px #ffb84a88}
  button.hw-row[aria-disabled=true]{opacity:.6}
  @media(hover:hover) and (pointer:fine){button.hw-row:hover{background:linear-gradient(#2b1b11,#1a100a)}}
  .hw-box{padding:10px 12px;background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line),inset 0 0 12px #000c;border-radius:3px}
  .hw-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .hw-sec{font:400 15px/1.5 var(--rk-disp);color:var(--rk-gold);margin:0 0 6px}
  .hw-dim{color:var(--rk-dim)}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const all = []; let noteTimer = null;

  // ข้อความในหน้าต่างที่เปิดอยู่ (หน้าต่างบังข้อความเด้งบนแคนวาส)
  function note(msg) {
    const w = all.find((x) => x.isOpen()); if (!w) return;
    w.noteEl.replaceChildren(S.rich(msg)); clearTimeout(noteTimer); noteTimer = setTimeout(() => { w.noteEl.textContent = ""; }, 3200);
  }
  // กันกดรัว: ปุ่มที่ทำแล้วเสียของ/ทอง (ask หรือ once) พักพร้อมกันทุกปุ่มจนผู้เล่นหยุดกดครบ REST
  // นับจากเฟรมที่วาดแล้ว เฟรมละไม่เกิน 100 ms เวลาที่เครื่องค้างจึงไม่นับเป็นเวลาหยุดกด
  const REST = 1000; let rest = 0;
  function cool() {
    let last = performance.now(); rest = REST;
    requestAnimationFrame(function f(t) {
      rest -= Math.max(0, Math.min(t - last, 100)); last = t; if (rest > 0) return requestAnimationFrame(f);
      document.querySelectorAll(".hw [data-wait]").forEach((b) => { delete b.dataset.wait; b.removeAttribute("aria-disabled"); });
    });
  }
  // o: {k: รหัสคงที่ (โฟกัสกลับมาที่เดิมหลังวาดใหม่), cls, why: เหตุผลที่ใช้ไม่ได้ตอนนี้, on: true/false = ปุ่มเลือก, ask: ข้อความยืนยัน (กดซ้ำใน 4.5 วิ), once: กันกดรัวโดยไม่ต้องยืนยัน}
  function btn(label, run, o) {
    o = o || {}; const b = el("button", o.cls || "hw-btn"); b.type = "button";
    const face = typeof label === "string" ? null : label.nodeType === 11 ? [...label.childNodes] : [label], paint = () => { b.textContent = ""; b.append(...(face || [S.rich(label)])); }; paint();
    if (o.k) b.dataset.k = o.k;
    if (o.why) b.setAttribute("aria-disabled", "true");
    if (o.on != null) b.setAttribute("aria-pressed", String(!!o.on));
    let armed = 0; const guard = o.ask || o.once;
    if (guard) { b.onpointerdown = b.onkeydown = () => { if (rest > 0) rest = REST; }; if (rest > 0 && !o.why) { b.dataset.wait = ""; b.setAttribute("aria-disabled", "true"); } }
    b.onclick = () => {
      if (guard && rest > 0) { rest = REST; return; }
      if (o.why) return note("⚠️ " + o.why);
      if (o.ask && Date.now() - armed > 4500) { armed = Date.now(); b.textContent = o.ask; setTimeout(paint, 4500); return; }
      if (guard) cool();
      run();
    };
    return b;
  }
  // แถวรายการ: ไอคอน (โหนด หรือข้อความ) · ชื่อ + บรรทัดรอง · ท้ายแถว
  function row(tag, icon, title, sub, end) {
    const r = document.createDocumentFragment(); if (icon) { const i = el("span", "i"); i.append(typeof icon === "string" ? S.rich(icon) : icon); i.setAttribute("aria-hidden", "true"); r.append(i); }
    const g = el("span", "g"); g.append(S.rich(title)); if (sub) g.append(S.el("small", "", S.rich(sub))); r.append(g); if (end != null) r.append(el("span", "e", end));
    if (tag === "button") return r;
    const d = el("div", "hw-row"); d.append(r); return d;
  }
  // ทองที่มี (มุมขวาบนของหน้าต่าง)
  const gold = (n) => S.rich("💰 " + n.toLocaleString());

  // o: {root, id, cls, openCls, openLabel, title, code (ไม่ใส่ openCls/code = ไม่มีปุ่ม/ปุ่มลัด เปิดจากที่อื่น), onToggle(open), onOpen(), onEsc() → true = จัดการแล้ว, draw(body, side)}
  function create(o) {
    let rootEl = o.root; if (!rootEl) { rootEl = el("div", "hw-root"); rootEl.id = o.id; document.body.appendChild(rootEl); }
    if (o.openCls) { const opener = el("button", o.openCls, o.openLabel); opener.type = "button"; opener.onclick = () => toggle(); rootEl.appendChild(opener); }
    const { win, side, note: noteEl, body, close } = S.frame("hw " + o.cls, o.title, RT("m.close"), () => toggle(false));
    win.tabIndex = -1; noteEl.classList.add("hw-note"); side.classList.add("hw-side"); body.classList.add("hw-body"); close.dataset.k = "close"; rootEl.appendChild(win);
    win.addEventListener("keydown", (e) => e.stopPropagation()); // ปุ่ม/ช่องว่างในหน้าต่างเป็นของหน้าต่าง ไม่ใช่ของตัวละคร
    ["mousedown", "touchstart"].forEach((t) => win.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); // Phaser ฟังที่ window ด้วย: กดในหน้าต่างต้องไม่ทะลุไปโดนมินิแมป/ปุ่มบนแคนวาสข้างหลัง
    let open = false;
    function render() {
      if (!open) return;
      const a = document.activeElement, had = win.contains(a), key = had && a.dataset.k;
      S.keepScroll(win, () => { body.textContent = ""; side.textContent = ""; o.draw(body, side); });
      if (had && !win.contains(document.activeElement)) (key && [...win.querySelectorAll("[data-k]")].find((b) => b.dataset.k === key) || win).focus({ preventScroll: true });
    }
    function toggle(v) {
      const next = v == null ? !open : v; if (next === open) return;
      if (next) all.forEach((w) => { if (w !== api) w.toggle(false); });
      open = next; win.classList.toggle("open", open); rootEl.style.zIndex = open ? 52 : ""; noteEl.textContent = ""; // z 52 = เหนือ HUD ของหน้าต่างกระเป๋า
      if (open) { if (o.onOpen) o.onOpen(); render(); body.scrollTop = 0; win.focus({ preventScroll: true }); }
      else if (win.contains(document.activeElement)) document.activeElement.blur();
      if (o.onToggle) o.onToggle(open);
    }
    root.addEventListener("keydown", (e) => {
      if (o.code && e.code === o.code && !e.repeat && (!root.RpgKeys || root.RpgKeys.accept(e))) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { if (!(o.onEsc && o.onEsc())) toggle(false); e.stopPropagation(); }
    }, true);
    const api = { toggle, render, isOpen: () => open, noteEl, win, body };
    all.push(api);
    return api;
  }
  root.RpgWin = { create, el, btn, row, note, gold };
})(window);
