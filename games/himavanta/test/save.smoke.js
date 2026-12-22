// เซฟในเครื่อง (tanot:rpg:save): โหลดตัวละครเดิมกลับมา · เขียนกลับตอน pagehide · เซฟพังไม่ทำให้เกมล้ม
const { chromium } = require("playwright"); const path = require("path"); const fs = require("fs");
const base = path.resolve(__dirname, "..");
async function open(b, seed) {
  const ctx = await b.newContext({ viewport: { width: 900, height: 600 } }); const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
  await pg.route("**/phaser.min.js", (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.resolve(__dirname, "phaser-mock.js")) }));
  if (seed != null) await pg.addInitScript((s) => { localStorage.setItem("tanot:rpg:save", s); }, seed);
  await pg.goto("file://" + base + "/index.html?debug=1");
  await pg.waitForFunction(() => window.__ready || (window.__errs && window.__errs.length), null, { timeout: 10000 });
  return { pg, errs };
}
(async () => {
  const b = await chromium.launch(); const out = {};
  // 1) โหลดตัวละครเดิม + เขียนกลับ
  let { pg, errs } = await open(b, JSON.stringify({ v: 2, savedAt: 1, char: { level: 3, xp: 5, gold: 77, classId: "mage" } }));
  out.loaded = await pg.evaluate(() => { const c = window.__rpgDebug.chars(); return c.level === 3 && c.gold === 77 && c.classId === "mage"; });
  await pg.evaluate(() => { window.__rpgDebug.chars().gold = 123; window.dispatchEvent(new Event("pagehide")); });
  out.written = await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem("tanot:rpg:save")); return s.v === 2 && s.char.gold === 123 && s.char.classId === "mage" && !!s.char.gear; });
  out.settingsKeyOnly = await pg.evaluate(() => Object.keys(localStorage).every((k) => k.startsWith("tanot:rpg:")));
  const e1 = errs.slice(); await pg.context().close();
  // 2) เซฟพัง (JSON เสีย) → เริ่มตัวใหม่ ไม่ error
  ({ pg, errs } = await open(b, "{เสีย"));
  out.brokenSaveStarts = await pg.evaluate(() => window.__rpgDebug.chars().level === 1);
  const e2 = errs.slice(); await pg.context().close(); await b.close();
  const ok = Object.values(out).every((v) => v === true) && !e1.length && !e2.length;
  console.log(JSON.stringify({ ok, out, errs: [...e1, ...e2].slice(0, 5) })); process.exit(ok ? 0 : 1);
})();
