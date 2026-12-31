// การขยับของสิ่งปลูกสร้างในหมู่บ้าน: จุดวางตรงกับภาพ และตัวเลขการขยับ (ไม่เปิดเกม)
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const T = require("../rpg-town.js");
const times = Array.from({ length: 600 }, (_, i) => i * 0.137);

test("จุดควัน ไฟ น้ำ และหน้าต่างอยู่ในกรอบภาพของชิ้นนั้น", () => {
  const sheet = { start: JSON.parse(read("assets/rpg/env/start.json")).frames, town: JSON.parse(read("assets/rpg/env/town.json")).frames };
  assert.deepEqual(Object.keys(T.SPOTS).sort(), ["barracks", "blacksmith", "drying_rack", "home1", "home5", "house1", "house2", "kiln", "pond", "sala", "war_banner", "well"]);
  for (const [name, s] of Object.entries(T.SPOTS)) {
    const f = (sheet.start[name] || sheet.town[name] || {}).frame; assert.ok(f, name);
    const pts = [...(s.lit || []), ...(s.smoke ? [s.smoke.at] : []), ...(s.fire ? [s.fire.at] : [])];
    if (s.water) pts.push([s.water[0] - s.water[2], s.water[1] - s.water[3]], [s.water[0] + s.water[2], s.water[1] + s.water[3]]);
    if (s.sway) pts.push([s.sway[0], s.sway[1]], [s.sway[2], s.sway[3]]);
    assert.ok(pts.length, name);
    for (const [x, y] of pts) assert.ok(x >= 0 && y >= 0 && x <= f.w && y <= f.h, `${name} ${x},${y} นอกกรอบ ${f.w}x${f.h}`);
  }
});
test("ไฟหน้าต่างดับกลางวัน ติดเต็มกลางคืน และไล่ความสว่างช่วงค่ำกับเช้า", () => {
  for (const h of [7, 9, 12, 17]) assert.equal(T.lampK(h), 0, h);
  for (const h of [20, 23.9, 0, 3]) assert.equal(T.lampK(h), 1, h);
  assert.ok(T.lampK(18.5) > 0 && T.lampK(18.5) < 1 && T.lampK(5.5) > 0 && T.lampK(5.5) < 1);
});
test("ควันลอยขึ้น เกิดและหายแบบจาง ไม่โผล่ทันที", () => {
  const o = T.SPOTS.kiln.smoke;
  for (const t of times) for (let i = 0; i < 6; i++) { const p = T.puff(t, i, 6, o); assert.ok(p.y <= 0 && p.y >= -o.rise && p.a >= 0 && p.a <= o.a && p.s > 0); if (p.y > -0.01 * o.rise || p.y < -0.99 * o.rise) assert.ok(p.a < 0.1 * o.a); }
  assert.ok(T.puff(1, 0, 6, o).y > T.puff(1.5, 0, 6, o).y);
});
test("ระลอกน้ำอยู่ในผิวน้ำ ขยายแล้วจาง", () => {
  for (const t of times) for (let i = 0; i < 3; i++) { const r = T.ring(t, i, 3, 5); assert.ok(Math.hypot(r.x, r.y) + r.s * T.RING <= 1.0001 && r.s > 0 && r.a >= 0 && r.a <= 1); }
});
test("ปลาผุดเป็นระยะ อยู่ใต้น้ำเป็นส่วนใหญ่ ขึ้นและลงที่ผิวน้ำ", () => {
  let up = 0, jumps = 0, was = false;
  for (let t = 0; t < 120; t += 0.02) { const f = T.fish(t, 3), on = f.up; if (on) { up++; assert.ok(f.h >= 0 && f.h <= 1 && Math.hypot(f.x, f.y) <= 0.6); } if (on && !was) { jumps++; assert.ok(f.h < 0.1); } was = on; }
  assert.ok(up / 6000 < 0.2 && jumps >= 8 && jumps <= 16, `${up} ${jumps}`);
});
test("ผ้าขยับมากที่ชาย ไม่ขยับที่ราว", () => {
  assert.equal(T.bend(0, 1.2), 0);
  assert.ok(Math.max(...times.map((t) => Math.abs(T.bend(1, t)))) > 0.8 && times.every((t) => Math.abs(T.bend(1, t)) <= 1));
});
test("โหลดก่อน rpg-main.js เปิดออฟไลน์ได้ ไม่สุ่ม ไม่สร้าง tween และไม่ยุ่งกับระยะชน", () => {
  const start = read("rpg-start.js"), src = read("rpg-town.js");
  assert.ok(start.indexOf('"rpg-town.js"') > 0 && start.indexOf('"rpg-town.js"') < start.indexOf('"rpg-main.js"'));
  assert.ok(read("sw.js").includes("'./rpg-town.js'"));
  assert.doesNotMatch(src, /Math\.random|tweens|treePositions|Date\.now|performance\.now/);
});
