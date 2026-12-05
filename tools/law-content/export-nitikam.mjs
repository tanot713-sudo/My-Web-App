#!/usr/bin/env node
// ย้ายเนื้อหา "นิติกรรมสัญญา" ฉบับสรุปเดิม (#116) ออกจาก classroom-law.js ไปเป็นไฟล์ชุดวิชา (ROADMAP แถว 9h)
// อ่าน classroom-law.js จาก git ref ที่ยังมีเนื้อหา (ค่าเริ่มต้น e879823 — ก่อนด่าน 9h ลบออก) → เขียน JSON นอก repo
// ใช้: node tools/law-content/export-nitikam.mjs --out E:\law-build\course\nitikam.summary.json [--ref e879823]
// รูปแบบผล = ที่ LawCalc.cleanCourse รับ: { v:1, subject, kind:'summary', lesson:{groups,parts}, topics, exam, drill }
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = {};
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i += 2) args[av[i].replace(/^--/, '')] = av[i + 1];
if (!args.out) { process.stderr.write('ต้องระบุ --out\n'); process.exit(1); }
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if ((path.resolve(args.out) + path.sep).startsWith(repo + path.sep)) { process.stderr.write('--out ต้องอยู่นอก repo\n'); process.exit(1); }
const src = execFileSync('git', ['show', (args.ref || 'e879823') + ':classroom-law.js'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 });

// ตัดก้อน `  var NAME = { … \n  };` ตรงตัว แล้วประเมินแยก (ไม่รันส่วนอื่นของไฟล์)
function block(name) {
  const start = src.indexOf('\n  var ' + name + ' = {');
  if (start < 0) throw new Error('ไม่พบ ' + name);
  const end = src.indexOf('\n  };', start);
  return vm.runInNewContext('(' + src.slice(src.indexOf('{', start), end + 4) + ')');
}
const lesson = block('LESSON_CONTENT').nitikam;
const topics = block('NITIKAM_TOPIC_LABEL');
const exam = block('EXAM_QUESTIONS').nitikam;
const drill = block('DRILL_QUESTIONS').nitikam;
const out = { v: 1, subject: 'nitikam', kind: 'summary', lesson, topics, exam, drill };
fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
fs.writeFileSync(args.out, JSON.stringify(out));
process.stdout.write(`nitikam: ${lesson.parts.length} หัวข้อ · ข้อสอบ ${exam.length} · ฝึกเลขมาตรา ${drill.length} → ${args.out}\n`);
