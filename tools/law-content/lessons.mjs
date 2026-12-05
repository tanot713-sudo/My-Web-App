#!/usr/bin/env node
// ด่าน A: ข้อความรายหน้า (ผลของ build.mjs) → บทเรียน บท → หัวข้อ → ย่อหน้า ต่อไฟล์ (สคริปต์ในเครื่อง ไม่อยู่ใน CI)
// ใช้: node tools/law-content/lessons.mjs --build E:\law-build [--only "<วิชา>"] [--only "<วิชา>"]
// ผล (นอก repo): <build>/lesson/<sha16>.lesson.json.gz · <build>/lessons.json (สารบัญ + ผลตรวจตัวอักษรต่อไฟล์ — รันทีละวิชาแล้วรวมกัน)
//   · <build>/lesson-report.md · ทุกไฟล์ต้องผ่าน verifyLesson (ตัวอักษรหลังจัด = ก่อนจัด − ซ้ำ 100%, ลำดับเดิม) ไม่งั้นไม่เขียนไฟล์นั้น + exit 1
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { buildLesson, verifyLesson, lessonToc, subjectOf } from './lib.mjs';

function die(msg) { process.stderr.write(msg + '\n'); process.exit(1); }
const only = [];
let build = '';
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) {
  if (av[i] === '--build' && av[i + 1] !== undefined) build = av[++i];
  else if (av[i] === '--only' && av[i + 1] !== undefined) only.push(av[++i]);
  else die('อาร์กิวเมนต์ไม่ถูกต้อง: ' + av[i]);
}
const BUILD = path.resolve(build);
if (!build || !fs.existsSync(path.join(BUILD, 'manifest.json'))) die('ไม่พบ <build>/manifest.json — รัน build.mjs ก่อน');
const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
const subjects = new Set(manifest.map((m) => subjectOf(m.src)));
for (const s of only) if (!subjects.has(s)) die('ไม่มีวิชา: ' + s);

const outDir = path.join(BUILD, 'lesson');
fs.mkdirSync(outDir, { recursive: true });
const dbPath = path.join(BUILD, 'lessons.json');
const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : { v: 1, files: {} };
const live = new Set(manifest.map((m) => m.out));
for (const k of Object.keys(db.files)) if (!live.has(k)) delete db.files[k]; // ไฟล์ที่ build รอบใหม่ไม่มีแล้ว

let bad = 0, done = 0;
for (const m of manifest) {
  const subject = subjectOf(m.src);
  if (only.length && !only.includes(subject)) continue;
  const text = zlib.gunzipSync(fs.readFileSync(path.join(BUILD, 'text', m.out))).toString('utf8');
  const { lesson } = buildLesson(text);
  const v = verifyLesson(text, lesson);
  const name = m.out.replace(/\.txt\.gz$/, '.lesson.json.gz');
  const toc = lessonToc(lesson);
  const topics = toc.reduce((s, c) => s + c.tp.length, 0);
  db.files[m.out] = { subject, src: m.src, lesson: v.ok ? name : '', chapters: toc.length, topics, before: v.before, dup: v.dup, after: v.after, ok: v.ok, toc: v.ok ? toc : [] };
  if (!v.ok) { bad++; process.stderr.write('ตัวอักษรไม่ครบ: ' + m.src + '\n'); continue; }
  fs.writeFileSync(path.join(outDir, name), zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, ...lesson })), { level: 9 }));
  done++;
}
db.at = new Date().toISOString();
fs.writeFileSync(dbPath, JSON.stringify(db));

// รายงาน: ต่อวิชา + ต่อไฟล์ (ชื่อไฟล์/ตัวเลขเท่านั้น)
const rows = Object.values(db.files).sort((a, b) => (a.src < b.src ? -1 : 1));
const bySub = new Map();
for (const r of rows) { const s = bySub.get(r.subject) || { files: 0, ch: 0, tp: 0, before: 0, dup: 0, after: 0, bad: 0 }; s.files++; s.ch += r.chapters; s.tp += r.topics; s.before += r.before; s.dup += r.dup; s.after += r.after; if (!r.ok) s.bad++; bySub.set(r.subject, s); }
let md = '# บทเรียน (ด่าน A) — ผลตรวจตัวอักษร\n\nหลังจัด = ก่อนจัด − ซ้ำ 100% ทุกไฟล์ (ตัวอักษรที่ไม่ใช่ช่องว่าง)\n\n| วิชา | ไฟล์ | บท | หัวข้อ | ก่อน | ซ้ำ 100% | หลัง | ไม่ผ่าน |\n|---|---:|---:|---:|---:|---:|---:|---:|\n';
for (const [s, x] of [...bySub].sort()) md += `| ${s || '(ราก)'} | ${x.files} | ${x.ch} | ${x.tp} | ${x.before} | ${x.dup} | ${x.after} | ${x.bad} |\n`;
md += '\n## ต่อไฟล์\n\n| ไฟล์ | บท | หัวข้อ | ก่อน | ซ้ำ | หลัง | ผ่าน |\n|---|---:|---:|---:|---:|---:|---|\n';
for (const r of rows) md += `| ${r.src} | ${r.chapters} | ${r.topics} | ${r.before} | ${r.dup} | ${r.after} | ${r.ok ? '✓' : '✗'} |\n`;
fs.writeFileSync(path.join(BUILD, 'lesson-report.md'), md);
process.stdout.write(`จัดบทเรียน ${done} ไฟล์ · ไม่ผ่าน ${bad} · รายงาน ${path.join(BUILD, 'lesson-report.md')}\n`);
if (bad) process.exit(1);
