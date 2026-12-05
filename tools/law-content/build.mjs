#!/usr/bin/env node
// ดึงข้อความจากเอกสารเรียนในเครื่อง → ตัดซ้ำ 100% → .txt.gz ต่อไฟล์ (ROADMAP แถว 9h · docs/law-classroom-design.md 5.0, 5.6)
// ไม่รันใน CI · อ่านโฟลเดอร์ต้นทางอย่างเดียว · ไม่เรียกเครือข่าย · ผลลัพธ์อยู่นอก repo (เนื้อหามีลิขสิทธิ์ ห้ามเข้า repo public)
// ใช้: node tools/law-content/build.mjs --src E:\law --out E:\law-build
//   out/text/<sha16>.txt.gz  ข้อความดิบครบทุกหน้า (คั่นหน้าด้วย \f) ของไฟล์ที่เก็บ
//   out/manifest.json        ไฟล์ที่เก็บ: src sha256 bytes kind out pages chars ocr nul
//   out/report.json + report.md  ตัดอะไรเพราะอะไร · หน้าที่ต้อง OCR · ไฟล์ที่ดึงไม่ได้
//   out/state.json           แคชผลดึงตาม sha256 (รันซ้ำไม่ดึงไฟล์เดิมซ้ำ)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normText, pageStats, dedupe, outName, mergeOcr, fixGlyphText } from './lib.mjs';
import { extract, readBytes, kindOf } from './extract.mjs';

function die(msg) { process.stderr.write(msg + '\n'); process.exit(1); }
const args = {};
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i += 2) {
  if (!av[i].startsWith('--') || av[i + 1] === undefined) die('อาร์กิวเมนต์ไม่ถูกต้อง: ' + av[i]);
  args[av[i].slice(2)] = av[i + 1];
}
if (!args.src || !fs.existsSync(args.src)) die('ไม่พบ --src');
if (!args.out) die('ต้องระบุ --out (โฟลเดอร์นอก repo)');
const SRC = path.resolve(args.src), OUT = path.resolve(args.out);
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if ((OUT + path.sep).startsWith(repo + path.sep)) die('--out ต้องอยู่นอก repo (เนื้อหามีลิขสิทธิ์)');
if ((OUT + path.sep).startsWith(SRC + path.sep)) die('--out ต้องไม่อยู่ใต้ --src (ต้นทางอ่านอย่างเดียว)');
fs.mkdirSync(path.join(OUT, 'text'), { recursive: true });

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const rel = (abs) => path.relative(SRC, abs).split(path.sep).join('/');

// รายชื่อไฟล์ (ข้ามโฟลเดอร์/ไฟล์ที่ขึ้นต้นด้วยจุด เช่น .claude, .ruff_cache)
const files = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.name.startsWith('.')) continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p); else if (d.isFile()) files.push(p);
  }
})(args.only ? path.join(SRC, args.only) : SRC);
files.sort();

const statePath = path.join(OUT, 'state.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
const saveState = () => fs.writeFileSync(statePath, JSON.stringify(state));

const entries = [], failed = [];
let done = 0, t0 = Date.now();
for (const abs of files) {
  const src = rel(abs);
  let bytes;
  try { bytes = readBytes(abs); } catch (e) { failed.push({ src, why: 'อ่านไฟล์ไม่ได้: ' + e.code }); continue; }
  const h = sha(bytes);
  let st = state[h];
  if (!st || (st.out && !fs.existsSync(path.join(OUT, 'text', st.out)))) {
    st = { kind: kindOf(src) };
    try {
      const r = await extract(src, bytes);
      st.kind = r.kind;
      if (typeof r.text === 'string') {
        Object.assign(st, pageStats(r.text));
        st.nul = (r.text.match(/\u0000/g) || []).length; // glyph ที่ไม่มีรหัสอักษร (ต้องตรวจ/OCR)
        const norm = normText(r.text);
        st.norm = norm ? sha(norm) : '';
        if (st.chars) {
          st.out = outName(h);
          st.textSha = sha(r.text);
          fs.writeFileSync(path.join(OUT, 'text', st.out), zlib.gzipSync(Buffer.from(r.text, 'utf8'), { level: 9 }));
        }
      }
    } catch (e) { st.err = String(e && e.message || e).slice(0, 200); }
    state[h] = st;
    if (++done % 10 === 0) { saveState(); process.stderr.write(`  ${done} ไฟล์ · ${Math.round((Date.now() - t0) / 1000)} วิ\n`); }
  }
  entries.push({ src, sha256: h, bytes: bytes.length, ...st });
}
saveState();

// แก้อักษรที่แก้ได้แน่นอน (fixGlyphText) ทุกไฟล์ + ใส่ผล OCR ของ ocr.mjs (<out>/ocr/<sha16>/<หน้า>.txt) กลับเข้าข้อความ — แทนเฉพาะหน้าที่มีผล หน้าอื่นคงเดิมทุกตัวอักษร
// state.json เก็บผลดึงดิบเสมอ (ocr = หน้าว่างของการดึงครั้งแรก) · ข้อความที่รวมแล้วเขียนทับ text/<out> (รันซ้ำได้ผลเดิม)
let ocrFiles = 0, ocrPagesIn = 0;
for (const e of entries) {
  if (e.err || (e.kind !== 'pdf' && e.kind !== 'image' && !e.out)) continue;
  // ผล Claude (ocr/) ก่อน แล้วค่อยผล OpenThai OCR (ocr-openthai/) สำหรับหน้าที่ Claude ยังไม่ได้ทำ
  const got = {};
  for (const sub of ['ocr', 'ocr-openthai']) {
    const dir = path.join(OUT, sub, e.sha256.slice(0, 16));
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d+)\.txt$/.exec(f);
      if (m && !(+m[1] in got)) got[+m[1]] = fs.readFileSync(path.join(dir, f), 'utf8');
    }
  }
  const done = Object.keys(got).map(Number);
  if (!done.length && !e.out) continue;
  const out = e.out || outName(e.sha256);
  const file = path.join(OUT, 'text', out);
  const cur = e.out && fs.existsSync(file) ? zlib.gunzipSync(fs.readFileSync(file)).toString('utf8') : null;
  const merged = fixGlyphText(mergeOcr(cur, e.pages || 1, got)); // ำ ที่ฟอนต์ไม่มีรหัส (แก้แน่นอน — lib.mjs) · ผล OCR ไม่มี U+FFFD จึงไม่ถูกแตะ
  const ps = pageStats(merged);
  if (merged !== cur) fs.writeFileSync(file, zlib.gzipSync(Buffer.from(merged, 'utf8'), { level: 9 }));
  const left = (e.ocr || []).filter((p) => !done.includes(p)); // หน้าที่ OCR แล้วแต่ว่าง = หน้าว่างจริง ไม่ต้อง OCR อีก
  Object.assign(e, {
    out, pages: ps.pages, chars: ps.chars, ocr: left, textSha: sha(merged),
    nul: (merged.match(/\u0000/g) || []).length, norm: normText(merged) ? sha(normText(merged)) : '', ocrDone: done.length,
  });
  if (done.length) { ocrFiles++; ocrPagesIn += done.length; }
}

// ตัดซ้ำเฉพาะไฟล์ที่ดึงได้ (ไฟล์ที่ดึงไม่ได้ยังตัดได้ถ้าไบต์ซ้ำ — ชั้น 1)
const { kept, removed } = dedupe(entries.map((e) => ({
  ...e, text: undefined, norm: e.err || !e.chars ? undefined : e.norm, ocr: e.err || !e.out ? [0] : e.ocr,
})));
const keptSrc = new Set(kept.map((k) => k.src));
const keptOuts = new Set(entries.filter((e) => keptSrc.has(e.src) && e.out).map((e) => e.out));
for (const f of fs.readdirSync(path.join(OUT, 'text'))) if (!keptOuts.has(f)) fs.unlinkSync(path.join(OUT, 'text', f));

const byKept = entries.filter((e) => keptSrc.has(e.src));
const manifest = byKept.filter((e) => e.out).map((e) => ({
  src: e.src, sha256: e.sha256, bytes: e.bytes, kind: e.kind, out: e.out, textSha: e.textSha, pages: e.pages, chars: e.chars, ocr: e.ocr, nul: e.nul || 0, ocrDone: e.ocrDone || 0,
}));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));

const noText = byKept.filter((e) => !e.out).map((e) => ({
  src: e.src, kind: e.kind, why: e.err ? 'ดึงไม่ได้: ' + e.err : e.kind === 'image' ? 'รูปภาพ — ต้อง OCR' : e.kind === 'other' ? 'ชนิดไฟล์ไม่รองรับ' : 'ไม่มีเลเยอร์ข้อความทุกหน้า — ต้อง OCR', pages: e.pages || 0,
}));
const partial = manifest.filter((m) => m.ocr.length).map((m) => ({ src: m.src, pages: m.pages, ocr: m.ocr }));
const gzBytes = manifest.reduce((s, m) => s + fs.statSync(path.join(OUT, 'text', m.out)).size, 0);
const report = {
  at: new Date().toISOString(),
  files: files.length, readFailed: failed, removed, kept: kept.length,
  textFiles: manifest.length, srcBytes: byKept.reduce((s, e) => s + e.bytes, 0), textChars: manifest.reduce((s, m) => s + m.chars, 0), gzBytes,
  noText, partialOcr: partial, ocrPages: noText.reduce((s, n) => s + n.pages, 0) + partial.reduce((s, p) => s + p.ocr.length, 0),
  withNul: manifest.filter((m) => m.nul).map((m) => ({ src: m.src, nul: m.nul })),
};
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));

const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
const md = [
  '# รายงาน tools/law-content/build.mjs', '', `- เวลา ${report.at}`,
  `- ไฟล์ทั้งหมด ${report.files} · อ่านไม่ได้ ${failed.length} · ตัดซ้ำ ${removed.length} · เก็บ ${kept.length}`,
  `- มีข้อความ ${manifest.length} ไฟล์ · ${report.textChars.toLocaleString()} ตัวอักษร (ไม่นับช่องว่าง) · .txt.gz รวม ${mb(gzBytes)} (ต้นฉบับที่เก็บ ${mb(report.srcBytes)})`,
  `- ใส่ผล OCR แล้ว ${ocrPagesIn} หน้าใน ${ocrFiles} ไฟล์ (tools/law-content/ocr.mjs)`,
  `- หน้าที่ต้อง OCR ${report.ocrPages} หน้า (ไฟล์ไม่มีข้อความเลย ${noText.length} · มีบางหน้า ${partial.length})`, '',
  '## ตัดซ้ำ (เหตุผล: bytes = ไบต์เหมือนกันทุกไบต์ · text = ข้อความเหมือนกันทุกตัวอักษรหลังทำช่องว่างเป็นแบบเดียวกัน)', '',
  ...removed.map((r) => `- [${r.reason}] ${r.src}\n  = ${r.dupOf}`), '',
  '## ไม่มีข้อความ (ยังไม่ขึ้น R2)', '', ...noText.map((n) => `- ${n.src} — ${n.why}${n.pages ? ' (' + n.pages + ' หน้า)' : ''}`), '',
  '## บางหน้าต้อง OCR', '', ...partial.map((p) => `- ${p.src} — หน้า ${p.ocr.join(', ')} จาก ${p.pages}`), '',
  '## glyph ไม่มีรหัสอักษร (\\u0000)', '', ...report.withNul.map((n) => `- ${n.src} — ${n.nul} ตัว`), '',
  '## อ่านไฟล์ไม่ได้', '', ...failed.map((f) => `- ${f.src} — ${f.why}`), '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'report.md'), md);
process.stdout.write(md.split('\n').slice(0, 7).join('\n') + '\n');
