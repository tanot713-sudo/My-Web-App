// เรนเดอร์สไปรต์ของ Himavanta จากโมเดลใน models3d.js ด้วย Chromium ของ Playwright (ใช้ตอน build ไม่ใช่ตอนเล่น)
// ใช้: node tools/rpg-models/render-sprites.mjs [--out assets/rpg/sprites] [--kinds knight,naga]
//       node tools/rpg-models/render-sprites.mjs --title            ชีทหน้าไตเติล assets/rpg/sprites/title/<อาชีพ>.webp
//       node tools/rpg-models/render-sprites.mjs --meshes <ไฟล์.json>  ตาข่ายตัวละครให้ render_covers.py (Blender)
// รูปแบบผลลัพธ์ (ตายตัว — ผลเรนเดอร์จาก Blender ใน G7 วางทับได้โดยไม่แก้โค้ดเกม):
//   <kind>.webp  ตารางเฟรม 128x128 · แถว = ทิศ 8 ทิศ (rowOf) · คอลัมน์ = ท่าเรียงตาม anims
//   <kind>.json  { format, frame, dirs, rowOf, cols, anims:[[ท่า,จำนวนเฟรม]], frames:{"<kind>_<ท่า>_<ทิศ>_<เฟรม>":{x,y}} }
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(path.join(root, "tests", "package.json")); // playwright อยู่ใน tests/ (ไม่มี package.json ที่ root)
const { chromium } = require("playwright");

const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const outDir = path.resolve(root, arg("out", "assets/rpg/sprites"));
const only = arg("kinds", "").split(",").filter(Boolean);

const std = (atk) => [["idle", 4], ["walk", 6], ["atk", atk]];
const withDie = (atk, die) => [...std(atk), ["die", die]];
const hit = ["hit", 2];
// [ชื่อไฟล์, โมเดลใน models3d.js, ท่า] — die ต้องมาก่อน hit เพื่อให้ดัชนีท่าเดิมของเกมไม่ขยับ
const JOBS = [
  ["knight", "knight", [...std(8), hit]], ["mage", "mage", [...std(8), hit]], ["rogue", "rogue", [...std(8), hit]], ["archer", "archer", [...std(8), hit]],
  ["naga", "naga", [...withDie(12, 5), hit]], ["kumbhan", "kumbhan", [...withDie(8, 5), hit]], ["pret", "pret", [...withDie(10, 6), hit]], ["kochasi", "kochasi", [...withDie(7, 5), hit]],
  ["hera0", "hera0", [...withDie(5, 7), hit]], ["hera1", "hera1", [...withDie(5, 7), hit]], ["hera2", "hera2", [...withDie(5, 7), hit]],
];
const NPCS = ["npc_villager", "npc_farmer", "npc_girl", "npc_explorer", "npc_smith", "npc_cook", "npc_innlady", "npc_trainer", "npc_stable", "npc_master"];

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/tools/rpg-models/render.html`);
await page.waitForFunction(() => window.RPG_READY === true, null, { timeout: 30000 });
const ROWS = await page.evaluate(() => window.RPG_RENDER.ROWS);
fs.mkdirSync(outDir, { recursive: true });
const save = (name, dataUrl) => fs.writeFileSync(path.join(outDir, name), Buffer.from(dataUrl.split(",")[1], "base64"));

/* ชีทหน้าไตเติล: 1 แถว = idle 12 + atk 12 เฟรม เฟรมละ 320px (rpg-start.js อ่านจำนวนเฟรมชุดนี้ตรงๆ — เปลี่ยนแล้วต้องแก้ที่นั่นด้วย) */
if (process.argv.includes("--title")) {
  const dir = path.join(outDir, "title"); fs.mkdirSync(dir, { recursive: true });
  for (const k of ["knight", "mage", "archer", "rogue"]) {
    const url = await page.evaluate((x) => window.RPG_RENDER.title(x, [["idle", 12], ["atk", 12]], 320, 0.55), k);
    fs.writeFileSync(path.join(dir, k + ".webp"), Buffer.from(url.split(",")[1], "base64"));
  }
  await browser.close(); server.close(); process.exit(errs.length ? 1 : 0);
}
if (arg("meshes", "")) {
  const want = { knight: ["atk", 0.36], mage: ["idle", 0.2], archer: ["atk", 0.46], rogue: ["walk", 0.2], kochasi: ["atk", 0.38], hera1: ["atk", 0.4], kumbhan: ["atk", 0.35] }, out = {};
  for (const [k, [st, t]] of Object.entries(want)) out[k] = await page.evaluate(([a, b, c]) => window.RPG_RENDER.meshes(a, b, c), [k, st, t]);
  fs.writeFileSync(path.resolve(arg("meshes", "")), JSON.stringify(out));
  await browser.close(); server.close(); process.exit(errs.length ? 1 : 0);
}

let failed = 0;
for (const [name, model, layout] of JOBS) {
  if (only.length && !only.includes(name)) continue;
  const url = await page.evaluate(([m, l]) => window.RPG_RENDER.sheet(m, l), [model, layout]);
  const n = await page.evaluate((u) => window.RPG_RENDER.filled(u), url);
  if (n < 400) { console.error(`${name}: ชีทว่าง (${n} px) — ข้าม`); failed++; continue; }
  const cols = layout.reduce((a, b) => a + b[1], 0), frames = {};
  ROWS.forEach((row, dir) => { let c = 0; layout.forEach(([anim, cnt]) => { for (let i = 0; i < cnt; i++) { frames[`${name}_${anim}_${dir}_${i}`] = { x: c * 128, y: row * 128 }; c++; } }); });
  save(name + ".webp", url);
  fs.writeFileSync(path.join(outDir, name + ".json"), JSON.stringify({ format: "himavanta-sprite-1", frame: 128, dirs: 8, rowOf: ROWS, cols, anims: layout, frames }, null, 1) + "\n");
  console.log(`${name}: ${cols}x8 เฟรม · ${n} px`);
}
if (!only.length || only.includes("npcs")) {
  save("npcs.webp", await page.evaluate((k) => window.RPG_RENDER.npcs(k), NPCS));
  fs.writeFileSync(path.join(outDir, "npcs.json"), JSON.stringify({ format: "himavanta-sprite-1", frame: 128, dirs: 1, rowOf: [0], cols: NPCS.length, anims: [["idle", NPCS.length]], frames: Object.fromEntries(NPCS.map((k, i) => [k, { x: i * 128, y: 0 }])) }, null, 1) + "\n");
  console.log("npcs: " + NPCS.length + " เฟรม");
}
await browser.close(); server.close();
if (errs.length) console.error("page errors:\n" + errs.slice(0, 5).join("\n"));
process.exit(failed || errs.length ? 1 : 0);
