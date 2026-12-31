/* music-glass.js — แว่น 3D ของ music.html: จอแบ่งสองส่วน ซ้าย = ตาซ้าย ขวา = ตาขวา (แว่นจอภาพโหมด 3D เช่น VITURE Pro = 3840×1080)
   ฉาก 3D วาดสองตาใน music-3d.js · ไฟล์นี้ทำสำเนาปุ่ม โน้ต กล่อง และเคอร์เซอร์ไปที่ครึ่งขวา แล้วส่งการแตะครึ่งขวากลับไปที่ปุ่มจริง · กฎ: docs/rules/music.md */
export function glasses(main, onChange) {
  let on = false, box, eye, cur, raf = 0, whole = false;
  const half = () => innerWidth / 2, dialogs = [...document.querySelectorAll('dialog')], opened = () => dialogs.find((d) => d.open);
  const el = (cls, ...kids) => { const e = document.createElement('div'); e.className = cls; e.append(...kids); return e; };
  function copy() {
    raf = 0; if (!on) return; const d = opened();
    if (whole) {
      whole = false; const kids = [el('mu-lay', ...[...main.children].filter((e) => e.id !== 'view' && e.tagName !== 'H1' && !e.hidden).map((e) => e.cloneNode(true)))];
      if (d) { const c = el('dialog'); c.id = d.id; c.append(...[...d.children].map((e) => e.cloneNode(true))); c.style.cssText = `width:${d.offsetWidth}px;height:${d.offsetHeight}px`; kids.push(el('mu-shade'), c); } // ไม่ใช้แท็ก dialog: หน้าเช็ก dialog[open]
      eye.replaceChildren(...kids); if (d) eye.lastChild.scrollTop = d.scrollTop; const p = eye.querySelector('#path'); if (p) p.scrollLeft = main.querySelector('#path').scrollLeft;
    } else { const a = main.querySelector('#roll'), b = eye.querySelector('#roll'); if (a && b) b.style.cssText = a.style.cssText; }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(copy); };
  const watch = new MutationObserver((list) => { if (list.some((m) => m.target.id !== 'roll' || m.attributeName !== 'style')) whole = true; if (list.some((m) => m.target.tagName === 'DIALOG')) lift(); later(); });
  const lift = () => { box.hidePopover(); box.showPopover(); }; // ให้อยู่เหนือกล่องที่เพิ่งเปิด
  const point = (e) => { cur.forEach((c, i) => { c.hidden = e.pointerType !== 'mouse'; c.style.translate = `${e.clientX % half() + i * half()}px ${e.clientY}px`; }); };
  const press = (e) => { // แตะปุ่มที่เห็นในครึ่งขวา
    if (e.clientX < half() || e.button > 0) return; const t = document.elementFromPoint(e.clientX - half(), e.clientY), b = t && t.closest('button,a'); if (b) { e.stopPropagation(); e.preventDefault(); b.click(); }
  };
  const scroll = (e) => { if (eye.contains(e.target)) return; whole = true; later(); }, left = () => { if (!document.fullscreenElement) set(false); };
  function set(v) {
    if (v === on) return; on = v; document.body.classList.toggle('glass', on);
    if (on) {
      if (!box) { eye = el('mu-eye'); cur = [el('mu-cur'), el('mu-cur')]; cur.forEach((c) => { c.hidden = true; }); box = el('mu-twin', eye, ...cur); box.popover = 'manual'; box.inert = true; box.setAttribute('aria-hidden', 'true'); document.body.append(box); }
      const o = { subtree: true, childList: true, attributes: true, characterData: true }; [main, ...dialogs].forEach((e) => watch.observe(e, o)); box.showPopover(); whole = true; later();
      addEventListener('pointermove', point, true); addEventListener('pointerdown', press, true); document.addEventListener('scroll', scroll, true); document.addEventListener('fullscreenchange', left);
      const f = document.documentElement.requestFullscreen; if (f) f.call(document.documentElement, { navigationUI: 'hide' }).catch(() => {}); // iPhone ไม่มีเต็มจอของหน้าเว็บ ใช้ต่อได้
    } else {
      watch.disconnect(); cancelAnimationFrame(raf); raf = 0; box.hidePopover(); eye.replaceChildren(); removeEventListener('pointermove', point, true); removeEventListener('pointerdown', press, true); document.removeEventListener('scroll', scroll, true); document.removeEventListener('fullscreenchange', left);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    onChange(on);
  }
  return { set, get on() { return on; } };
}
