#!/usr/bin/env node
// เติมบทเรียนรายวิชาของสาขาเดียวลงใน eng-content.json ที่สร้างแล้ว (ใช้เมื่อไม่มีไฟล์ต้นทาง eng-*.json ครบชุดในเครื่อง)
// ใช้: node tools/eng-content/add-pack.mjs <eng-content.json> <eng-pack-สาขา.json> <ผลลัพธ์นอก repo.json> [--map บท=รหัสวิชา ...] [--append]
//   จับคู่กับวิชาในผังที่ยังไม่มีบทเรียน: --map → รหัสตรง → ชื่อตรง → คำสำคัญในช่อง match ของบท (คำยาวชนะ)
//   บทที่จับคู่ไม่ได้ถูกข้ามและรายงาน · --append = ต่อท้ายผังเป็นวิชาใหม่ · หัวข้อ/ข้อสอบเดิมไม่ถูกแตะ
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const req = createRequire(import.meta.url), E = req(path.join(ROOT, 'eng-content.js')), SIMS = req(path.join(ROOT, 'eng-sims.js'));
const args = process.argv.slice(2), files = [], maps = {};
let append = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--append') append = true;
  else if (args[i] === '--map') { const [a, b] = (args[++i] || '').split('='); assert(a && b, '--map บท=รหัสวิชา'); maps[a] = b; } else files.push(args[i]);
}
assert(files.length === 3, 'ใช้: add-pack.mjs <eng-content.json> <eng-pack-สาขา.json> <ผลลัพธ์.json> [--map บท=รหัสวิชา] [--append]');
const OUT = path.resolve(files[2]);
assert(!(OUT + path.sep).startsWith(ROOT + path.sep), 'ไฟล์ผลลัพธ์ต้องอยู่นอก repo (repo เป็นสาธารณะ)');
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const bundle = J(files[0]), pack = J(files[1]), before = structuredClone(bundle);
assert.equal(E.checkBundle(bundle), '', 'eng-content.json ใช้ไม่ได้');
const B = bundle.index.branches.find((b) => b.id === pack.branch);
assert(B, 'ไม่มีสาขา ' + pack.branch);

const norm = (s) => s.replace(/^วิชา/, '').replace(/[\s().,]/g, '');
const slug = (l) => l.id.split('/').pop();
const free = new Set(B.items.filter((i) => !i.lesson)), hit = new Map();
const take = (l, i) => { if (i && free.has(i) && !hit.has(l)) { hit.set(l, i); free.delete(i); } };
for (const [a, b] of Object.entries(maps)) {
  const l = pack.lessons.find((x) => slug(x) === a), i = B.items.find((x) => x.id === b);
  assert(l, '--map ไม่มีบท ' + a); assert(i && free.has(i), '--map ไม่มีวิชาว่าง ' + b);
  take(l, i);
}
pack.lessons.forEach((l) => take(l, B.items.find((i) => i.id === l.id)));
pack.lessons.forEach((l) => take(l, [...free].find((i) => norm(i.th) === norm(l.title))));
const score = (l, i) => Math.max(0, ...(l.match || []).filter((m) => norm(i.th).includes(norm(m))).map((m) => norm(m).length));
pack.lessons.flatMap((l) => [...free].map((i) => ({ l, i, s: score(l, i) * 2 + (i.kind === 'core' ? 1 : 0) }))).filter((x) => x.s > 1).sort((a, b) => b.s - a.s).forEach((x) => take(x.l, x.i));
if (append) for (const l of pack.lessons) if (!hit.has(l)) {
  assert(!B.items.some((i) => i.id === l.id) && !bundle.index.topics[l.id], 'id ซ้ำ ' + l.id);
  const i = { id: l.id, th: l.title, y: 3, kind: 'core', p: [], lesson: null, related: null };
  B.items.push(i); hit.set(l, i);
}

const ids = new Map([...hit].map(([l, i]) => [l.id, i.id]));
const P = bundle.packs[pack.branch] = bundle.packs[pack.branch] || { v: 1, id: pack.branch, topics: [] };
for (const l of pack.lessons) {
  const i = hit.get(l); if (!i) continue;
  assert(!bundle.index.topics[i.id], 'มีบทเรียนนี้แล้ว ' + i.id);
  l.sims.forEach((s) => assert(SIMS.byId[s], 'ไม่มีแบบจำลอง ' + s));
  const prereqs = l.prereqs.map((p) => ids.get(p) || p).filter((p) => bundle.index.topics[p] || [...ids.values()].includes(p));
  P.topics.push({ id: i.id, title: i.th, overview: l.overview, keyConcepts: l.keyConcepts, lesson: l.lesson, quiz: l.quiz, prereqs, sources: l.sources, sims: l.sims, labs: [], links: [] });
  bundle.index.topics[i.id] = { t: i.th, c: 'eng-subject', k: pack.branch, q: l.quiz.length, p: prereqs };
  i.lesson = i.id; i.related = null;
}

// ตรวจ: ของเดิมอยู่ครบเหมือนเดิม และหน้าเว็บอ่านบทใหม่ได้
assert.equal(E.checkBundle(bundle), '');
for (const [id, t] of Object.entries(before.index.topics)) assert.deepEqual(bundle.index.topics[id], t);
for (const [id, p] of Object.entries(before.packs)) assert.deepEqual(bundle.packs[id].topics.slice(0, p.topics.length), p.topics);
const idx = E.cleanIndex(bundle.index), clean = E.cleanPack(P, pack.branch), list = E.listOf(idx, pack.branch);
for (const id of ids.values()) { assert(list.includes(id), 'เข้าไม่ถึง ' + id); assert(clean.topics[id].quiz.every(Boolean), id); }
fs.writeFileSync(OUT, JSON.stringify(bundle));
for (const [l, i] of hit) console.log(`✓ ${l.title} → ${i.id} ${i.th}`);
for (const l of pack.lessons) if (!hit.has(l)) console.log(`✗ บทที่ยังไม่มีวิชาคู่: ${slug(l)} (${l.title})`);
for (const i of free) if (i.kind === 'core' && !i.lesson) console.log(`… วิชาที่ยังไม่มีบท: ${i.id} ${i.th}`);
console.log(`เติม ${hit.size}/${pack.lessons.length} บท → ${OUT}`);
