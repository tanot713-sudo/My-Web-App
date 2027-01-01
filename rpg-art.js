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
  root.RpgArt = { item, slot, stone, yant, yantName, material, skill };
})(window);
