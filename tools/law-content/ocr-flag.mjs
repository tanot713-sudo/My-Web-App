#!/usr/bin/env node
// คัดหน้าที่ OpenThai OCR น่าจะอ่านผิด (วรรณยุกต์หลุด) หรือไม่มีผล → ส่งให้ Claude อ่านซ้ำเฉพาะหน้านั้น (ROADMAP แถว 9h)
// ไม่รันใน CI · อ่าน <out>/ocr-openthai/ อย่างเดียว · เขียน <out>/ocr-flagged.json (รายการเดียวกับ ocr.mjs --targets)
// ใช้: node tools/law-content/ocr-flag.mjs --out E:\law-build --targets E:\law-build\targets.json
//   แล้ว: node tools/law-content/ocr.mjs --src E:\law --out E:\law-build --only E:\law-build\ocr-flagged.json [--estimate]
import fs from 'node:fs';
import path from 'node:path';
import { toneStats, toneSuspect } from './lib.mjs';

const args = {};
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i += 2) args[av[i].replace(/^--/, '')] = av[i + 1];
if (!args.out || !args.targets) { process.stderr.write('ต้องมี --out และ --targets\n'); process.exit(1); }
const OUT = path.resolve(args.out);
const targets = JSON.parse(fs.readFileSync(args.targets, 'utf8'));
const flagged = [];
const why = { missing: 0, tone: 0, words: 0 };
for (const t of targets) {
  const f = path.join(OUT, 'ocr-openthai', t.sha16, t.page + '.txt');
  if (!fs.existsSync(f)) { flagged.push({ ...t, why: 'missing' }); why.missing++; continue; }
  const s = toneStats(fs.readFileSync(f, 'utf8'));
  if (!toneSuspect(s)) continue;
  const w = s.bad > 2 ? 'words' : 'tone';
  flagged.push({ ...t, why: w, tone: +s.tone.toFixed(3), bad: s.bad });
  why[w]++;
}
fs.writeFileSync(path.join(OUT, 'ocr-flagged.json'), JSON.stringify(flagged, null, 0));
const files = new Set(flagged.map((x) => x.src)).size;
process.stdout.write(`หน้าทั้งหมด ${targets.length} · คัดไว้ ${flagged.length} หน้าใน ${files} ไฟล์ (ไม่มีผล ${why.missing} · วรรณยุกต์น้อย ${why.tone} · คำหลุดวรรณยุกต์ ${why.words}) → ${path.join(OUT, 'ocr-flagged.json')}\n`);
