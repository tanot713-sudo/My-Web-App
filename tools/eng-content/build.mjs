#!/usr/bin/env node
// รวมไฟล์บทเรียนวิศวกรรม (ชุด eng-*.json ของเจ้าของ เก็บนอก repo) เป็นไฟล์เดียวสำหรับอัปโหลดในหน้า classroom-engineering.html
// ใช้: node tools/eng-content/build.mjs --src <โฟลเดอร์ eng-*.json> --legacy <classroom-engineering.html รุ่นก่อน 2027 หรือ .json ของ course-data> --out <นอก repo>/eng-content.json
//   --legacy = 13 สาขาเดิม + บำรุงรักษาไฟฟ้า (ข้อสอบเดิมต้องอยู่ลำดับเดิม เพราะลำดับข้อเป็นคีย์การ์ดทบทวน): git show 5d709ba:classroom-engineering.html > old.html
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const E = createRequire(import.meta.url)(path.join(ROOT, 'eng-content.js'));
const SIMS = createRequire(import.meta.url)(path.join(ROOT, 'eng-sims.js'));
const arg = (n) => { const i = process.argv.indexOf('--' + n); assert(i > 0 && process.argv[i + 1], 'ขาด --' + n); return path.resolve(process.argv[i + 1]); };
const SRC = arg('src'), OUT = arg('out');
assert(!(OUT + path.sep).startsWith(ROOT + path.sep), '--out ต้องอยู่นอก repo (repo เป็นสาธารณะ เนื้อหาอยู่ใน R2 เท่านั้น)');
const J = (f) => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
const raw = fs.readFileSync(arg('legacy'), 'utf8');
const old = JSON.parse((/<script id="course-data" type="application\/json">([\s\S]*?)<\/script>/.exec(raw) || [0, raw])[1]);
const cur = J('eng-curriculum.json'), map = J('eng-map.json'), labs = J('eng-labs.json'), base = J('eng-lessons.json');
const labOf = (id) => labs.topics.find((t) => t.id === id) || { labs: [], links: [] };
const lab = (l) => ({ title: l.title, where: l.where, todo: l.do, gear: l.gear, safety: l.safety });

const packs = {}, topics = {};
function add(pack, cat, t, extra = {}) {
  assert(!topics[t.id], 'id ซ้ำ ' + t.id);
  const L = labOf(t.id);
  const x = {
    id: t.id, title: t.title, overview: t.overview, keyConcepts: t.keyConcepts, lesson: t.lesson || '', quiz: t.quiz, prereqs: t.prereqs || [], sources: t.sources || [],
    sims: t.sims && t.sims.length ? t.sims : SIMS.forTopic(t.id).map((s) => s.id), labs: L.labs.map(lab), links: L.links || [], ...extra,
  };
  (packs[pack] = packs[pack] || { v: 1, id: pack, topics: [] }).topics.push(x);
  topics[t.id] = { t: t.title, c: cat, k: pack, q: t.quiz.length, p: x.prereqs };
}
base.foundation.forEach((t) => add('eng-foundation', 'eng-foundation', t));
for (const b of cur.branches) {
  const was = old.engineering.find((t) => t.id === b.id);
  const ov = was ? { ...was, ...base.existing[b.id] } : base.newBranches.find((t) => t.id === b.id);
  assert(ov && ov.lesson, 'ไม่มีภาพรวมสาขา ' + b.id);
  add(b.id, 'engineering', ov);
  const f = `eng-pack-${b.id}.json`;
  if (!fs.existsSync(path.join(SRC, f))) { console.log('ไม่มีบทเรียนรายวิชา', b.id); continue; }
  for (const l of J(f).lessons) {
    const labsOf = l.labs.map((x) => lab(labOf(x.topic).labs[x.index]));
    add(b.id, 'eng-subject', l, { labs: labsOf, links: [] });
  }
}
old['elec-maint'].forEach((t) => add('elec-maint', 'elec-maint', t));

const meta = Object.fromEntries(map.branches.map((b) => [b.id, b]));
const names = Object.fromEntries(cur.branches.flatMap((b) => b.items.map((i) => [i.id, i.th])));
const branches = [
  { id: 'eng-foundation', th: 'วิชาฐานร่วม', unit: 'step', items: map.foundation.map((f) => ({ id: f.id, th: f.th, y: f.step, kind: 'basic', p: f.prereqs, lesson: f.id })) },
  ...cur.branches.map((b) => ({
    id: b.id, th: b.th, summary: meta[b.id].summary, status: meta[b.id].thaiStatus, unit: 'year',
    ref: { program: b.reference.program, year: b.reference.year, credits: b.reference.credits, url: b.reference.url, status: b.reference.statusTh },
    groups: b.coe ? b.coe.groups.map((g) => ({ th: g.th, items: g.items.map((i) => { assert(names[i], i); return names[i]; }) })) : [],
    items: b.items.map((i) => ({ id: i.id, th: i.th, y: i.year, kind: i.kind, p: i.prereqs, lesson: i.lesson || null, related: i.related || null })),
  })),
  { id: 'elec-maint', th: 'บำรุงรักษาระบบไฟฟ้า', unit: '', items: old['elec-maint'].map((t) => ({ id: t.id, th: t.title, y: 0, kind: 'core', p: [], lesson: t.id })) },
];
const groups = [{ th: 'พื้นฐาน', ids: ['eng-foundation'] }];
for (const b of map.branches) { let g = groups.find((x) => x.th === b.group); if (!g) groups.push(g = { th: b.group, ids: [] }); g.ids.push(b.id); }
groups.push({ th: 'งานบำรุงรักษา', ids: ['elec-maint'] });

// ตรวจ: ทุกบทในหลักสูตรมีจริง ของเดิมอยู่ครบลำดับเดิม และตัวล้างของหน้าเว็บไม่ตัดอะไรทิ้ง
for (const b of branches) for (const i of b.items) { if (i.lesson) assert(topics[i.lesson], 'ไม่มีบท ' + i.lesson); if (i.related) assert(topics[i.related], 'ไม่มีบท ' + i.related); }
const bundle = { kind: 'tanot-eng', v: 1, index: { v: 1, checked: cur.checked, groups, branches, topics }, packs };
assert.equal(E.checkBundle(bundle), '');
const idx = E.cleanIndex(bundle.index);
assert.equal(Object.keys(idx.topics).length, Object.keys(topics).length);
assert.deepEqual(idx.branches.map((b) => b.items.length), branches.map((b) => b.items.length));
for (const [id, p] of Object.entries(packs)) {
  const c = E.cleanPack(p, id);
  for (const t of p.topics) {
    assert.deepEqual(c.topics[t.id].quiz, t.quiz.map((q) => ({ q: q.q, options: q.options, answer: q.answer })), t.id);
    for (const k of ['lesson', 'overview', 'keyConcepts', 'prereqs', 'sims']) assert.deepEqual(c.topics[t.id][k], t[k], t.id + '.' + k);
    for (const k of ['labs', 'links', 'sources']) assert.equal(c.topics[t.id][k].length, t[k].length, t.id + '.' + k);
    t.sims.forEach((s) => assert(SIMS.byId[s], 'ไม่มีแบบจำลอง ' + s));
  }
}
const reach = new Set(branches.flatMap((b) => E.listOf(idx, b.id)));
const lost = Object.keys(topics).filter((t) => !reach.has(t));
assert.deepEqual(lost, [], 'บทที่เข้าไม่ถึงจากหลักสูตร');
fs.writeFileSync(OUT, JSON.stringify(bundle));
console.log(`สาขา ${cur.branches.length} · หัวข้อ ${Object.keys(topics).length} · ข้อสอบ ${Object.values(topics).reduce((a, t) => a + t.q, 0)} · ชุด ${Object.keys(packs).length} · ${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB → ${OUT}`);
