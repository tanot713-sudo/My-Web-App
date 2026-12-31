/* rpg-art.js — ภาพไอเทม หินหลอม ยันต์ และวัตถุดิบ (assets/rpg/ui/) เป็นโหนดพร้อมวาง
   ชื่อไฟล์ = g-<ฐานหรือของมีชื่อ> · stone_<หิน> · ye-/ys-<ยันต์> · g-mt_<วัตถุดิบ> */
(function (root) {
  "use strict";
  const img = root.RpgSkin.img;
  const SLOT_BASE = { weapon: "sword", helm: "helm_ar", body: "body_ar", gloves: "gloves_ar", boots: "boots_ar", amulet: "amulet_jade", ring1: "ring_ruby", ring2: "ring_ruby", belt: "belt_leather" };
  const item = (it, size) => img("g-" + (it.gid || it.base), size);
  const slot = (k, size) => img("g-" + SLOT_BASE[k], size, "rk-ghost"); // เงาจางของช่องที่ว่าง
  const stone = (id, size) => img("stone_" + id, size);
  const yantName = (id) => String(id).split(":")[0].replace("_", "-"), yant = (id, size) => img(yantName(id), size);
  const material = (id, size) => img("g-mt_" + id, size);
  // เหรียญสกิล: ท่าของขุนศึกใช้ภาพชื่อสัตว์/สิ่งของ
  const SKILL = { k_cleave: "claw", k_bash: "eleph", k_cry: "lion", k_slam: "quake" };
  const skill = (id) => "i-" + (SKILL[id] || id);
  function flaskSvg(kind, color, uid) {
    // ขวดสมมาตรซ้าย-ขวารอบแกน x=26: คอแคบ ไหล่โค้ง ตัวกลม ปากขวดมีขอบทอง จุกไม้ก๊อกอยู่กึ่งกลาง
    const path = "M20 10 H32 V21 C45 24 50 34 50 46 C50 59 40 68 26 68 C12 68 2 59 2 46 C2 34 7 24 20 21 Z";
    return `<svg viewBox="0 0 52 70" width="52" height="70" preserveAspectRatio="xMidYMid meet"><defs><clipPath id="fc-${uid}"><path d="${path}"/></clipPath>
      <linearGradient id="fl-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></linearGradient>
      <linearGradient id="fg-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2a0"/><stop offset="1" stop-color="#8a6a2f"/></linearGradient></defs>
      <path d="${path}" fill="#0c0907"/>
      <g clip-path="url(#fc-${uid})"><rect class="liq" x="0" y="70" width="52" height="70" fill="url(#fl-${uid})"/><rect class="wave" x="0" y="70" width="52" height="2" fill="#fff" opacity=".35"/></g>
      <ellipse cx="26" cy="34" rx="15" ry="5" fill="#fff" opacity=".1"/>
      <path d="M8 46 C8 40 11 35 15 32 M44 46 C44 40 41 35 37 32" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.6" stroke-linecap="round"/>
      <path d="${path}" fill="none" stroke="#e8c874" stroke-width="2.2"/>
      <rect x="17" y="8" width="18" height="5" rx="2" fill="url(#fg-${uid})" stroke="#1a1208"/>
      <rect x="20" y="1" width="12" height="8" rx="2" fill="#8b5e34" stroke="#1a1208"/><rect x="22" y="3" width="8" height="1.6" rx=".8" fill="#fff" opacity=".18"/></svg>`;
  }
  root.RpgArt = { flaskSvg, item, slot, stone, yant, yantName, material, skill };
})(window);
