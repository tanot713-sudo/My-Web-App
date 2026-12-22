/* rpg-input.js — ปุ่มของเกม Himavanta: รับเมื่อโฟกัสอยู่ที่ canvas/หน้าต่างเกม (หรือไม่มีอะไรโฟกัส) และไม่กลืน Ctrl/⌘/Alt
   (palette Ctrl/⌘+K และปุ่มของ shell ยังทำงานตอนเล่น) · G3 ขยายเป็น action map (docs/rpg-design.md 7.2) */
(function (root) {
  "use strict";
  const api = {
    accept(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target;
      if (!t || !t.closest) return true; // window/document
      if (t.closest("input, textarea, select, [contenteditable], dialog[open]")) return false;
      return t === document.body || t === document.documentElement || !!t.closest("#rpg-stage, #rpg-root");
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgKeys = api;
})(typeof window !== "undefined" ? window : globalThis);
