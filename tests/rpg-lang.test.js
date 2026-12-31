// เกมแสดงภาษาเดียวทั้งเกม (เจ้าของสั่ง 2026-12-31): โหมดไทยไม่มีคำอังกฤษ โหมดอังกฤษไม่มีอักษรไทย
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, ".."), THAI = /[฀-฾เ-๿]/; // ไม่รวม ฿
// ข้อยกเว้นของโหมดไทย: ชื่อเกม (แบรนด์) และชื่อปุ่มบนคีย์บอร์ดที่พิมพ์อยู่บนปุ่มจริง
const KEYS = /\((?:กด )?(?:Shift|Esc|[A-Z])(?: [^)]*)?\)|กด (?:Shift|Esc|[A-Z])(?![A-Za-z])/g;
const latin = (s) => s.replace(/\{\w+\}/g, "").replace(/Himavanta/g, "").replace(KEYS, "").match(/[A-Za-z]+/g);
const thOk = (s, at) => assert.equal(latin(s), null, `${at}: ไทยมีคำอังกฤษ "${s}"`);
const enOk = (s, at) => assert.ok(!THAI.test(s), `${at}: อังกฤษมีอักษรไทย "${s}"`);
/** ไล่ทุกสตริง @param {any} o @param {string} at @param {(s: string, at: string) => void} f */
const walk = (o, at, f) => { if (typeof o === "string") f(o, at); else if (o && typeof o === "object") for (const k of Object.keys(o)) walk(o[k], at + "." + k, f); };

test("เนื้อหา: ทุกข้อความมีครบสองภาษา สตริงเดี่ยวเหลือเฉพาะรหัสภายในที่ไม่แสดง", () => {
  const C = require("../rpg-content.js"); let n = 0;
  (function go(o, at) {
    if (typeof o === "string") { assert.match(at, /^bossMove\.\w+\.\w+\.at$/, "ข้อความที่ไม่มีคู่ภาษา: " + at); return; }
    if (!o || typeof o !== "object") return;
    if (C.isLeaf(o)) { assert.ok(o.th.trim() && o.en && o.en.trim(), at); thOk(o.th, at); enOk(o.en, at); n++; return; }
    for (const k of Object.keys(o)) go(o[k], at ? at + "." + k : k);
  })(C.DATA, "");
  assert.ok(n > 700, "ไล่ครบทั้งก้อน " + n);
});
test("ข้อความ UI: คีย์และตัวแปรตรงกันสองภาษา ไม่ปนภาษา", () => {
  const { th, en } = require("../rpg-text.js").DICT, vars = (s) => [...new Set(s.match(/\{\w+\}/g))].sort();
  assert.deepStrictEqual(Object.keys(th).sort(), Object.keys(en).sort());
  for (const k of Object.keys(th)) { thOk(th[k], k); enOk(en[k], k); assert.deepStrictEqual(vars(th[k]), vars(en[k]), k); }
});
test("นิยาย: ทุกชื่อบทและย่อหน้าไม่ปนภาษา", () => {
  for (const h of require("../rpg-novel.js").CHAPTERS) for (const p of [h.title, ...h.text]) { thOk(p.th, h.id); enOk(p.en, h.id); }
});

// โหลดโมดูลของเกมใหม่ทั้งชุดในภาษา l เหมือนเปิดหน้าใหม่หลังสลับภาษา
function fresh(l) {
  for (const k of Object.keys(require.cache)) if (/[\\/]rpg-[\w-]+\.js$/.test(k)) delete require.cache[k];
  globalThis.OME_LANG = { get: () => l };
  try { return { P: require("../rpg-core.js"), T: require("../rpg-titles.js") }; } finally { /* ผู้เรียกล้าง OME_LANG เอง */ }
}
test("ชื่อที่เกมประกอบเอง: ของทุกความหายาก สำนัก ยันต์ เศษ ฉายา · ของในเซฟเปลี่ยนชื่อตามภาษา ค่าอื่นเท่าเดิม", () => {
  try {
    const saved = []; let seen = new Set();
    for (const l of ["th", "en"]) {
      const ok = l === "th" ? thOk : enOk, { P, T } = fresh(l); let s = 11; P.setRng(() => { s = (s * 16807) % 2147483647; return s / 2147483647; });
      const items = l === "th" ? [] : saved.map((x) => JSON.parse(x));
      if (l === "th") {
        for (const b of P.BASES) for (const r of ["normal", "magic", "rare"]) for (let i = 0; i < 4; i++) { const it = P.makeItem(b.id, 40, r); P.rollAffixes(it, r === "normal" ? 0 : 2); items.push(it); }
        for (const u of P.UNIQUES) items.push(P.makeUnique(u, 40));
        items.forEach((it) => saved.push(JSON.stringify(it)));
      } else items.forEach((it, i) => {
        P.refreshName(it); const a = JSON.parse(saved[i]); assert.notEqual(it.name, a.name, "ชื่อต้องเปลี่ยนตามภาษา"); assert.deepStrictEqual({ ...it, name: "" }, { ...a, name: "" });
      });
      for (const it of items) { ok(it.name, "ของ " + it.base + " " + it.rarity); walk(P.describe(it).map((x) => [x.t, x.tier || ""]), "describe " + it.base, ok); seen.add(it.name); }
      for (const a of P.AFFIXES) for (let t = 0; t < 5; t++) ok(P.shardName(a.id + ":" + t), a.id);
      Object.values(P.SCHOOL_BY_ID).forEach((x) => { ok(x.name, x.id); assert.equal(x.nodes.length, 8, x.id); x.nodes.forEach((n) => ok(n[0], x.id)); });
      T.LIST.forEach((t) => ok(T.name(t.id), t.id));
    }
    // ชื่ออังกฤษของหายากผูกกับ id ของชิ้น สูตรเดิมต้องได้ชื่อเดิม
    const { P } = fresh("en"), it = P.makeItem("sword", 10, "rare"); it.id = "iabc"; P.refreshName(it); const h = [..."iabc"].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7);
    const A = ["Shadow", "Blood", "Storm", "Carrion", "Dusk", "Ember", "Winter", "Spirit", "Ash", "Moon"], B = ["Hour", "Roar", "Verdict", "Breath", "Fang", "Thunder", "Whisper", "Wrath", "Vigil", "Grudge"];
    assert.ok(it.name.startsWith(`${A[h % 10]} ${B[(h >>> 3) % 10]} `), it.name);
  } finally { delete globalThis.OME_LANG; fresh("th"); delete globalThis.OME_LANG; }
});
test("ไม่มีข้อความฝังในโค้ดเกม: อักษรไทยหรือตัวย่ออังกฤษต้องอยู่ใน rpg-text.js / rpg-content.js", () => {
  const bad = [], ALLOW = { "rpg-start.js": ["ไทย"], "rpg-skin.js": ["กA"] }; // ชื่อภาษาบนปุ่มสลับภาษา · ตัวอักษรวัดว่าฟอนต์โหลดแล้ว
  for (const f of fs.readdirSync(ROOT).filter((x) => /^rpg-.*\.js$/.test(x) && !/^rpg-(text|content|novel)\.js$/.test(x))) {
    const src = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;,{}()])\/\/.*$/gm, "$1");
    for (const m of src.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`([^`\n]*)`/g)) {
      const s = m[1] ?? m[2] ?? m[3]; if ((ALLOW[f] || []).includes(s)) continue;
      const shown = s.replace(/\$\{[^}]*\}/g, "0");
      if (THAI.test(shown) || /(^|[^A-Za-z_-])(ilvl|Lv|HP|MP|XP|ATK|DPS|ES|MAX|Gold|Tier|Map Scroll)(?![a-z_-])/.test(shown)) bad.push(f + ": " + s.slice(0, 80));
    }
  }
  assert.deepStrictEqual(bad, []);
});
