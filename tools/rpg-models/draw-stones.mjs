// วาดหินหลอม 4 ก้อน (หินเหลี่ยมมีหน้าตัด) เป็น webp 96x96 → assets/rpg/items/stone_<id>.webp
// ใช้: node tools/rpg-models/draw-stones.mjs [--out assets/rpg/items]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { chromium } = createRequire(path.join(root, "tests", "package.json"))("playwright");
const i = process.argv.indexOf("--out");
const out = path.resolve(root, i > 0 && process.argv[i + 1] ? process.argv[i + 1] : "assets/rpg/items");
const COL = { awaken: ["#8ec5ff", "#4a90e8", "#2a5aa8"], fill: ["#ffe9a0", "#e8b53a", "#a8791a"], strip: ["#ff9a9a", "#e04848", "#8a2020"], embed: ["#d9b0ff", "#9a55e0", "#5a2a8a"] };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("about:blank");
fs.mkdirSync(out, { recursive: true });
for (const [id, [hi, mid, lo]] of Object.entries(COL)) {
  const url = await page.evaluate(([hi, mid, lo]) => {
    const c = document.createElement("canvas"); c.width = c.height = 96; const g = c.getContext("2d");
    g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(48, 82, 28, 8, 0, 0, 7); g.fill();
    const P = [[48, 14], [74, 28], [78, 56], [60, 78], [34, 78], [18, 56], [22, 28]], C = [48, 50];
    const shades = [hi, hi, mid, mid, lo, lo, mid];
    P.forEach((pt, k) => { g.fillStyle = shades[k]; g.beginPath(); g.moveTo(...pt); g.lineTo(...P[(k + 1) % P.length]); g.lineTo(...C); g.closePath(); g.fill(); });
    g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 2; g.lineJoin = "round"; g.beginPath(); P.forEach((pt, k) => (k ? g.lineTo(...pt) : g.moveTo(...pt))); g.closePath(); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; P.forEach((pt) => { g.beginPath(); g.moveTo(...C); g.lineTo(...pt); g.stroke(); });
    return c.toDataURL("image/webp", 0.92);
  }, [hi, mid, lo]);
  fs.writeFileSync(path.join(out, `stone_${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
  console.log("stone_" + id);
}
await browser.close();
