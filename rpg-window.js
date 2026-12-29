/* rpg-window.js — โครงหน้าต่าง DOM ของเกม Himavanta (กระเป๋า ยันต์ เส้นทางวิชา สำนัก ม้วนแผนที่)
   เปิด/ปิด/Esc/ปุ่มลัด โฟกัสคงที่หลังวาดใหม่ ข้อความสถานะ และปุ่มที่บอกเหตุผลเมื่อใช้ไม่ได้ · ไม่รู้กติกาเกม */
(function (root) {
  "use strict";
  const RT = root.RpgText.T;
  const FONT = "'IBM Plex Sans Thai','Noto Sans Thai',system-ui,sans-serif";
  const CSS = `
  .hw-root{position:fixed;inset:0;z-index:51;pointer-events:none;font-family:${FONT};color:#eadcb8}
  .hw-root *{box-sizing:border-box}
  .hw{display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(960px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;overscroll-behavior:contain;pointer-events:auto;outline:0;font-size:13px;line-height:1.5;
    background:linear-gradient(#241a10,#120b06);border:2px solid #8a6a2a;border-radius:8px;box-shadow:0 10px 40px #000c;padding:0 14px 14px}
  .hw.open{display:block}
  .hw.narrow{width:min(640px,calc(100vw - 16px))}
  .hw-h{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;margin:0 -14px 10px;padding:8px 14px;background:#241a10;border-bottom:1px solid #8a6a2f}
  .hw-h b{font-size:17px;color:#ffe9a8;flex:none}
  .hw-note{flex:1;min-width:0;color:#fde68a;font-weight:600;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.35}
  .hw-side{flex:none;color:#ffe08a;font-weight:700;font-variant-numeric:tabular-nums}
  .hw button{font:600 13px/1.35 ${FONT};color:#f6e7bd;cursor:pointer;touch-action:manipulation}
  .hw-btn{min-height:34px;padding:5px 12px;background:#3a2a14;border:1px solid #a98b4a;border-radius:6px}
  .hw-btn:hover{background:#4a3519}
  .hw-btn.pri{background:#e8c874;border-color:#ffe9a8;color:#251a05}.hw-btn.pri:hover{background:#f0d68c}
  .hw button:focus-visible{outline:2px solid #fff;outline-offset:1px}
  .hw button[aria-disabled=true]{opacity:.5}
  .hw button[aria-pressed=true]{border-color:#7dd3fc;box-shadow:0 0 0 1px #7dd3fc}
  .hw-tabs{display:flex;gap:6px;margin-bottom:8px}.hw-tabs .hw-btn{flex:1;padding:5px 6px}
  .hw-list{display:flex;flex-direction:column;gap:6px}
  .hw-row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:6px 10px;text-align:left;background:#0e0804;border:1px solid #5a4326;border-radius:6px}
  button.hw-row:hover{border-color:#e8c874}
  .hw-row .g{flex:1;min-width:0}.hw-row .e{flex:none;font-variant-numeric:tabular-nums;color:#ffe08a}
  .hw-row small{display:block;font-size:12px;font-weight:400;color:#cdb98a}
  .hw-box{background:#0e0804;border:1px solid #5a4326;border-radius:6px;padding:10px}
  .hw-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .hw-sec{font-weight:600;color:#e8c874;margin:0 0 6px}
  .hw-dim{color:#b79a68}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const all = []; let noteTimer = null;

  // ข้อความในหน้าต่างที่เปิดอยู่ (หน้าต่างบังข้อความเด้งบนแคนวาส)
  function note(msg) {
    const w = all.find((x) => x.isOpen()); if (!w) return;
    w.noteEl.textContent = msg; clearTimeout(noteTimer); noteTimer = setTimeout(() => { w.noteEl.textContent = ""; }, 3200);
  }
  // o: {k: รหัสคงที่ (โฟกัสกลับมาที่เดิมหลังวาดใหม่), cls, why: เหตุผลที่ใช้ไม่ได้ตอนนี้, on: true/false = ปุ่มเลือก, ask: ข้อความยืนยัน (กดซ้ำใน 4.5 วิ)}
  function btn(label, run, o) {
    o = o || {}; const b = el("button", o.cls || "hw-btn"); b.type = "button"; b.append(label);
    if (o.k) b.dataset.k = o.k;
    if (o.why) b.setAttribute("aria-disabled", "true");
    if (o.on != null) b.setAttribute("aria-pressed", String(!!o.on));
    let armed = 0;
    b.onclick = () => {
      if (o.why) return note("⚠️ " + o.why);
      if (o.ask && Date.now() - armed > 4500) { armed = Date.now(); b.textContent = o.ask; setTimeout(() => { b.textContent = ""; b.append(label); }, 4500); return; }
      run();
    };
    return b;
  }
  // แถวรายการ: ไอคอน · ชื่อ + บรรทัดรอง · ท้ายแถว
  function row(tag, icon, title, sub, end) {
    const r = document.createDocumentFragment(); if (icon) { const i = el("span"); if (typeof icon === "string" && icon.startsWith("<")) i.innerHTML = icon; else i.textContent = icon; i.setAttribute("aria-hidden", "true"); i.style.cssText = "flex:none;font-size:20px;line-height:1"; r.append(i); }
    const g = el("span", "g", title); if (sub) g.append(el("small", null, sub)); r.append(g); if (end != null) r.append(el("span", "e", end));
    if (tag === "button") return r;
    const d = el("div", "hw-row"); d.append(r); return d;
  }

  // o: {root, id, cls, openCls, openLabel, title, code (ไม่ใส่ openCls/code = ไม่มีปุ่ม/ปุ่มลัด เปิดจากที่อื่น), onToggle(open), onOpen(), onEsc() → true = จัดการแล้ว, draw(body, side)}
  function create(o) {
    let rootEl = o.root; if (!rootEl) { rootEl = el("div", "hw-root"); rootEl.id = o.id; document.body.appendChild(rootEl); }
    if (o.openCls) { const opener = el("button", o.openCls, o.openLabel); opener.type = "button"; opener.onclick = () => toggle(); rootEl.appendChild(opener); }
    const win = el("div", "hw " + o.cls), head = el("div", "hw-h"), side = el("span", "hw-side"), noteEl = el("span", "hw-note"), body = el("div");
    win.tabIndex = -1; win.setAttribute("role", "dialog"); win.setAttribute("aria-label", o.title); noteEl.setAttribute("aria-live", "polite");
    head.append(el("b", null, o.title), noteEl, side, btn(RT("m.close"), () => toggle(false), { k: "close" })); win.append(head, body); rootEl.appendChild(win);
    win.addEventListener("keydown", (e) => e.stopPropagation()); // ปุ่ม/ช่องว่างในหน้าต่างเป็นของหน้าต่าง ไม่ใช่ของตัวละคร
    ["mousedown", "touchstart"].forEach((t) => win.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); // Phaser ฟังที่ window ด้วย: กดในหน้าต่างต้องไม่ทะลุไปโดนมินิแมป/ปุ่มบนแคนวาสข้างหลัง
    let open = false;
    function render() {
      if (!open) return;
      const a = document.activeElement, had = win.contains(a), key = had && a.dataset.k, top = win.scrollTop;
      body.textContent = ""; side.textContent = ""; o.draw(body, side); win.scrollTop = top;
      if (had && !win.contains(document.activeElement)) (key && [...win.querySelectorAll("[data-k]")].find((b) => b.dataset.k === key) || win).focus({ preventScroll: true });
    }
    function toggle(v) {
      const next = v == null ? !open : v; if (next === open) return;
      if (next) all.forEach((w) => { if (w !== api) w.toggle(false); });
      open = next; win.classList.toggle("open", open); rootEl.style.zIndex = open ? 52 : ""; noteEl.textContent = ""; // z 52 = เหนือ HUD ของหน้าต่างกระเป๋า
      if (open) { if (o.onOpen) o.onOpen(); render(); win.scrollTop = 0; win.focus({ preventScroll: true }); }
      else if (win.contains(document.activeElement)) document.activeElement.blur();
      if (o.onToggle) o.onToggle(open);
    }
    root.addEventListener("keydown", (e) => {
      if (o.code && e.code === o.code && !e.repeat && (!root.RpgKeys || root.RpgKeys.accept(e))) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { if (!(o.onEsc && o.onEsc())) toggle(false); e.stopPropagation(); }
    }, true);
    const api = { toggle, render, isOpen: () => open, noteEl, win };
    all.push(api);
    return api;
  }
  root.RpgWin = { create, el, btn, row, note };
})(window);
