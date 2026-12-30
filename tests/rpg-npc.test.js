// ชีทชาวบ้าน (tools/rpg-models/npcs.py + merge_npcs.py): ทุกคนที่เกมวางต้องมีภาพครบ 8 ทิศ และอยู่ในเพดานขนาด
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), SHEET = path.join(ROOT, 'assets/rpg/sprites/npc');
const data = JSON.parse(fs.readFileSync(SHEET + '.json', 'utf8')), main = fs.readFileSync(path.join(ROOT, 'rpg-main.js'), 'utf8');

test('NPC ทุกตัวใน rpg-main.js มีเฟรมครบ 8 ทิศ', () => {
  const used = new Set(main.match(/"npc_[a-z]+"/g).map((k) => k.slice(1, -1)));
  assert.ok(used.size >= 11, [...used].join());
  for (const k of used) for (let d = 0; d < 8; d++) for (let i = 0; i < 4; i++) assert.ok(data.frames[`${k}_idle_${d}_${i}`], `${k} ทิศ ${d} เฟรม ${i}`);
});

test('ชีทไม่เกิน 1 MB และ 16 MB ในหน่วยความจำ', () => {
  assert.ok(fs.statSync(SHEET + '.webp').size <= 1048576);
  assert.ok(data.meta.size.w * data.meta.size.h * 4 <= 16 * 1048576);
});
