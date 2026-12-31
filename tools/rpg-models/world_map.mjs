// ถ่ายภาพทั้งโลกของ Himavanta จากเกมจริง → assets/rpg/ui/world.webp (แผนที่ใหญ่และมินิแมปใช้ภาพนี้)
// รันใหม่ทุกครั้งที่ภาพหรือผังของแมพเปลี่ยน:  node tools/rpg-models/world_map.mjs   (ต้องมี tests/node_modules + chromium)
import { createRequire } from "module"; import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), { chromium } = createRequire(path.join(ROOT, "tests/package.json"))("@playwright/test");
const OUT = process.argv[2] || path.join(ROOT, "assets/rpg/ui/world.webp"), WIDTH = 2048, SS = 2; // SS = ถ่ายใหญ่แล้วย่อ
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((q, w) => { const f = decodeURIComponent(q.url.split("?")[0]); fs.readFile(path.join(ROOT, f), (e, b) => { w.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); w.end(b); }); });
await new Promise((r) => srv.listen(0, r));
// กลางวัน ฟ้าใส (สูตรอากาศเดียวกับในเกม)
const h = (n) => { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
let noon = 1767225600000 - (1767225600000 % 300000) + 45000; while (h(Math.floor(noon / 150000)) > 0.45) noon += 300000;
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" })).newPage();
  await p.addInitScript((n) => { const D = Date.now.bind(Date), t0 = D(); Date.now = () => D() + n - t0; }, noon);
  await p.goto(`http://localhost:${srv.address().port}/rpg.html?debug=1`);
  await p.evaluate(() => { const S = window.RpgSave; S.startNew(null, S.fromRuntime({ classId: "knight", name: "Map" }, {})); });
  await p.reload(); await p.getByRole("button", { name: /เล่นต่อ|Continue/ }).click(); await p.waitForFunction(() => window.__updStarted, null, { timeout: 60000 });
  const [tw, th] = await p.evaluate(() => { const c = window.__rpgDebug.scene().cameras.main.getBounds(); return [c.width, c.height]; });
  const W = WIDTH * SS, H = Math.round((W * th) / tw); await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(500);
  await p.evaluate((zoom) => {
    const D = window.__rpgDebug, s = D.scene(), cam = s.cameras.main, hero = cam._follow;
    window.Phaser.GameObjects.Text.prototype.renderWebGL = function () {};
    s.cameras.cameras.forEach((c) => { if (c !== cam) c.setVisible(false); });
    s.events.on("prerender", () => { cam.setZoom(zoom); hero.setVisible(false); D.monsters().forEach((m) => { m.alive = false; m.respawnAt = 1e18; Object.values(m).forEach((o) => { if (o && o.setVisible) o.setVisible(false); }); }); });
  }, W / tw);
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); if (i > 11 && await p.evaluate(() => !window.__rpgDebug.scene().load.isLoading())) break; }
  const data = await p.evaluate(([w, hh]) => new Promise((res) => window.__rpgDebug.scene().game.renderer.snapshot((im) => {
    const c = document.createElement("canvas"); c.width = w; c.height = hh; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, hh); res(c.toDataURL("image/webp", 0.8));
  })), [WIDTH, Math.round(H / SS)]);
  fs.writeFileSync(OUT, Buffer.from(data.split(",")[1], "base64")); console.log(OUT, WIDTH + "×" + Math.round(H / SS), Math.round(fs.statSync(OUT).size / 1024) + " KB");
} finally { await b.close(); srv.close(); }
