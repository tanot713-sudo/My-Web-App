// ตัดชื่อแบรนด์ของฟอร์ก/ต้นทางออกจากข้อความที่ผู้ใช้เห็น (เจ้าของสั่ง 2026-12: ห้ามชื่อแบรนด์ภายนอกในเมนู/ชื่อหน้า/ไอคอน)
// node rebrand.mjs <sources/khiankrub>
// แก้เฉพาะ "ข้อความ": string literal ในไฟล์ .rs (ไม่แตะชื่อตัวแปร/enum เช่น App::KhianKrub), ไฟล์คำแปล i18n/*.tsv ทั้งบรรทัด
// (คีย์ภาษาอังกฤษในคอลัมน์แรกต้องเปลี่ยนแบบเดียวกับในโค้ด ไม่งั้น tl!() หาคำแปลไม่เจอ) และ .json ที่ฝังเข้าโปรแกรม
// ชื่อที่เป็นรูปแบบข้อมูลในไฟล์ของผู้ใช้ (custom property / ตัวคั่นคลิปบอร์ด) คงไว้ — เปลี่ยนแล้วไฟล์เดิมอ่านไม่ออก
// build.sh ตรวจ wasm ที่ได้อีกชั้น (นอกจากชื่อใน KEEP แล้วต้องไม่มีชื่อแบรนด์เหลือ)
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('usage: node rebrand.mjs <sources/khiankrub>');

// ชื่อในรูปแบบข้อมูล (ไม่ใช่ข้อความหน้าจอ) — ต้องเหมือนใน build.sh
export const KEEP = ['KrubOffice.CaptionListLabels', 'KrubOffice.TurnHeadersOnLandscapePages', 'KhianKrubClip1'];

// ลำดับสำคัญ: วลีเฉพาะก่อน แล้วค่อยกฎทั่วไป
const RULES = [
  // ลิงก์ในเอกสารตัวอย่าง (engine/src/sample.rs)
  [/https:\/\/getartcraft\.com\//g, 'https://example.com/'],
  // About / ที่มา
  [/Based on WordCraft by the ArtCraft team\. Fork by Chanon Sarasuk\./g, 'Based on WordCraft and its Thai fork by Chanon Sarasuk.'],
  [/Copyright \(c\) 2026 ArtCraft Team and the /g, 'Copyright (c) 2026 the '],
  [/\{project\} by the ArtCraft team/g, '{project}'],
  [/The ArtCraft team and the \{project\} contributors/g, 'The {project} contributors'],
  [/© 2026 ArtCraft · /g, '© 2026 '],
  [/\{project\} โดยทีม ArtCraft/g, '{project}'],
  [/ทีม ArtCraft และผู้ร่วมพัฒนา/g, 'ผู้ร่วมพัฒนา'],
  [/ทีม ArtCraft และ/g, ''],
  [/KrubOffice: github\.com\/chanonss\/kruboffice-desktop/g, 'WordCraft: github.com/storytold/wordcraft'],
  [/https?:\/\/(github\.com\/chanonss\/[A-Za-z0-9._\/-]*|[a-z]+krub\.app\/?|kruboffice\.app\/?)/g, ''],
  [/github\.com\/chanonss\/[A-Za-z0-9._\/-]*/g, ''],
  [/See all apps at kruboffice\.app/g, 'See all apps'],
  [/ดูแอปทั้งหมดที่ kruboffice\.app/g, 'ดูแอปทั้งหมด'],
  [/แอปของ KrubOffice/g, 'แอป'],
  [/KrubOffice apps/g, 'Apps'],
  [/KrubOffice on GitHub/g, 'Source code'],
  [/KrubOffice บน GitHub/g, 'ซอร์สโค้ด'],
  [/KhianKrub Plus/g, 'preeniin'],
  [/KhianKrub User/g, 'User'],
  [/About KhianKrub/g, 'About this app'],  // ไม่ใช่ 'About' — ชนกับคีย์ About เดิมใน .tsv
  [/KhianKrub stamps/g, 'Stamps'],
  [/ตรายางเขียนครับ/g, 'ตรายาง'],
  [/เกี่ยวกับเขียนครับ/g, 'เกี่ยวกับโปรแกรม'],
  [/KhitKrub/g, 'Sheets'],
  [/PhutKrub/g, 'Slides'],
  [/คิดครับ/g, 'ตารางคำนวณ'],
  [/พูดครับ/g, 'งานนำเสนอ'],
  [/ไฟล์ที่ ?(KhianKrub|เขียนครับ) ?เข้าถึงได้/g, 'ไฟล์ที่บันทึกจากเว็บนี้'],
  // ชื่อโปรแกรมทั่วไป: ทั้งข้อความ = ชื่อโปรแกรม · ต้นประโยค = "This app" · กลางประโยค = "this app"
  [/^KhianKrub$/g, 'Word processor'],
  [/^เขียนครับ$/g, 'โปรแกรมเอกสาร'],
  [/(^|[.!?:]\s+|\\n)KhianKrub/g, '$1This app'],
  [/KhianKrub/g, 'this app'],
  [/เขียนครับ/g, 'โปรแกรมนี้'],
  [/KrubOffice/g, 'this app'],
  [/the ArtCraft team/gi, 'the WordCraft authors'],
  [/ArtCraft/g, 'WordCraft'],
  [/khiankrub/g, 'docs'],
  [/X-Khiankrub-/g, 'X-Docs-'],  // header ของบริการเชื่อม Drive ของฟอร์ก (เว็บนี้ไม่ใช้)
  [/khitkrub/g, 'sheets'],
  [/phutkrub/g, 'slides'],
  [/kruboffice/g, 'apps'],
];

function protect(s) {
  KEEP.forEach((k, i) => { s = s.split(k).join(`\u0000${i}\u0000`); });
  return s;
}
function unprotect(s) {
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => KEEP[+i]);
}
function fix(text) {
  let s = protect(text);
  for (const [re, to] of RULES) s = s.replace(re, to);
  return unprotect(s);
}

// string literal ของ Rust: "..." (มี escape) และ r"..." / r#"..."# — ข้ามคอมเมนต์ // และ /* */ และ char literal
// ชื่อไฟล์ใน include_bytes!/include_str! ห้ามเปลี่ยน (ไฟล์จริงยังชื่อเดิม — build.sh แทนเนื้อภาพแล้ว)
const isPath = (t) => /^[\w./-]+\.(png|svg|ico|ttf|otf|woff2?|json|tsv|txt|md)$/i.test(t);
const fixLit = (t) => (isPath(t) ? t : fix(t));
function fixRust(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? n : e; out += src.slice(i, j); i = j; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; out += src.slice(i, j); i = j; continue; }
    const raw = /^b?r(#*)"/.exec(src.slice(i, i + 12));
    if (raw && !/[A-Za-z0-9_]/.test(src[i - 1] || '')) {
      const close = '"' + raw[1];
      const start = i + raw[0].length;
      const e = src.indexOf(close, start);
      out += raw[0] + fixLit(src.slice(start, e)) + close;
      i = e + close.length;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') j += src[j] === '\\' ? 2 : 1;
      out += '"' + fixLit(src.slice(i + 1, j)) + '"';
      i = j + 1;
      continue;
    }
    if (c === "'") { // char literal หรือ lifetime
      const m = /^'(\\.[^']*|[^\\'])'/.exec(src.slice(i, i + 12));
      if (m) { out += m[0]; i += m[0].length; continue; }
    }
    out += c;
    i++;
  }
  return out;
}

function walk(dir, f) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'tests' && e.name !== 'target') walk(p, f); } else f(p);
  }
}
let changed = 0;
const dirs = fs.readdirSync(path.join(root, 'crates')).map((d) => path.join(root, 'crates', d, 'src'));
dirs.push(path.join(root, 'apps', 'wordcraft-web', 'src'));
for (const d of dirs) {
  if (!fs.existsSync(d)) continue;
  walk(d, (p) => {
    const ext = path.extname(p);
    if (!['.rs', '.tsv', '.json'].includes(ext)) return;
    const src = fs.readFileSync(p, 'utf8');
    // .tsv: แก้ทีละคอลัมน์ (กฎ ^…$ = ทั้งช่อง เช่นคีย์ "KhianKrub" → "Word processor" ตรงกับ tl!("KhianKrub") ในโค้ด)
    const out = ext === '.rs' ? fixRust(src)
      : ext === '.tsv' ? src.split('\n').map((l) => l.split('\t').map(fix).join('\t')).join('\n')
      : fixRust(src); // .json: ข้อความอยู่ใน "…" เหมือน literal
    if (out !== src) { fs.writeFileSync(p, out); changed++; }
  });
}
console.log(`rebrand: ${changed} files`);
