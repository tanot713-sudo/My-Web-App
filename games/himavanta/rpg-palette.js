/* rpg-palette.js — สีงานศิลป์ของ Himavanta ที่ไฟล์เดียว (ใช้กับภาพที่วาดใน canvas: placeholder พื้น/ต้นไม้/อาคาร/น้ำ)
   สีของหน้าต่าง DOM ใช้ token ของเว็บ (theme.css) ไม่ใช่ไฟล์นี้ */
(function (root) {
  "use strict";
  const PALETTE = {
    treeLeaf: "#3f7a3a", treeLeafDark: "#2d5a2b", treeTrunk: "#6b4a2a", treeDead: "#7a6a58",
    wallLeft: "#a8825a", wallRight: "#c49a6a", roof: "#8a3a2a", roofLight: "#b04a34",
    stoneLeft: "#7a7f88", stoneRight: "#9aa0aa", stoneRoof: "#5a606a",
    mountain: "#7d7468", mountainLight: "#a69c8c", mountainSnow: "#e8eef2",
    cactus: "#4f8a3a", cactusDark: "#3a6a2a",
    waterTile: "#3a78b8", waterEdge: "#2a5a96",
    road: "#b49a6c", grassPatch: "#5e9a48",
    shadow: "rgba(0,0,0,0.28)",
  };
  const api = { PALETTE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgPalette = api;
})(typeof window !== "undefined" ? window : globalThis);
