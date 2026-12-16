// ตัดชื่อแบรนด์ของต้นทางออกจากข้อความที่ผู้ใช้เห็น (เจ้าของสั่ง 2026-12: ห้ามชื่อแบรนด์ภายนอกในเมนู/ชื่อหน้า/ไอคอน)
// node rebrand.mjs <โฟลเดอร์ซอร์ส wordcraft> <โฟลเดอร์ craft-i18n>
// แก้เฉพาะ "ข้อความ": string literal ในไฟล์ .rs (ไม่แตะชื่อตัวแปร ชื่อไฟล์ หรือชื่อ crate/คำสั่งตัวเล็ก wordcraft…) และคำแปล .tsv ทีละช่อง
// (คีย์ภาษาอังกฤษในคำแปลต้องเปลี่ยนแบบเดียวกับในโค้ด ไม่งั้น tl!() หาคำแปลไม่เจอ)
// brand-check.mjs ตรวจ wasm ที่ได้อีกชั้น
import fs from 'node:fs';
import path from 'node:path';

const [root, i18n] = process.argv.slice(2);
if (!root) throw new Error('usage: node rebrand.mjs <wordcraft> [craft-i18n]');

// บรรทัดที่มาในกล่อง About คงไว้ (ใบอนุญาต MIT/Apache)
const KEEP = ['Based on WordCraft and its contributors (github.com/storytold/wordcraft).', 'พัฒนาจาก WordCraft และผู้ร่วมพัฒนา (github.com/storytold/wordcraft)'];
// ลำดับสำคัญ: วลีเฉพาะก่อน แล้วค่อยกฎทั่วไป
const RULES = [
  [/https?:\/\/(www\.)?getartcraft\.com[A-Za-z0-9._\/-]*/g, 'https://example.com/'],
  [/https?:\/\/discord\.gg\/[A-Za-z0-9]+/g, ''],
  [/Copyright \(c\) 2026 ArtCraft Team and the WordCraft contributors/g, 'Copyright (c) 2026 the WordCraft contributors'],
  [/ \(TanotPDF( build)?\)/g, ''],
  [/; it is missing\. Rebuild with E:\\\\TanotPDF\\\\build-wordcraft\.ps1/g, '; it is missing'],
  [/TanotPDF/g, 'this build'],
  [/^WordCraft User$/g, 'User'],
  // ชื่อโปรแกรม: ทั้งข้อความ = ชื่อโปรแกรม · ต้นประโยค = "This app" · กลางประโยค = "this app"
  [/^WordCraft$/g, 'Word processor'],
  [/the (\w+ )?WordCraft contributors/g, 'the $1\u0001 contributors'],
  [/(^|[.!?:]\s+|\\n)WordCraft(?![\w-])/g, '$1This app'],
  [/(?<![\w-])WordCraft(?![\w-])/g, 'this app'],
  [/: This app shows/g, ': this app shows'],
  [/(this|an) offline build of this app/g, '$1 offline build'],
  [/\u0001/g, 'WordCraft'],
  [/Join the ArtCraft Discord…/g, 'Community…'],
  [/the ArtCraft (team|community)/gi, 'the community'],
  [/ArtCraft/g, 'Craft'],
];
const THAI = [
  [/^(This app|Word processor)$/g, 'โปรแกรมเอกสาร'],
  [/\b[Tt]his app\b/g, 'โปรแกรมนี้'],
  [/โปรแกรมนี้ (?=[ก-๙])/g, 'โปรแกรมนี้'],
  [/(ใน|ของ|ที่|ตั้ง|เปิด|เลือก|ตอนนี้) โปรแกรมนี้/g, '$1โปรแกรมนี้'],
];

const fix = (text, rules = RULES) => {
  let s = text;
  KEEP.forEach((k, i) => { s = s.split(k).join(`\u0000${i}\u0000`); });
  for (const [re, to] of rules) s = s.replace(re, to);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => KEEP[+i]);
};
// ชื่อไฟล์ใน include_bytes!/include_str! ห้ามเปลี่ยน
const isPath = (t) => /^[\w./-]+\.(png|svg|ico|ttf|otf|woff2?|json|tsv|txt|md|yml|rs|docx)$/i.test(t);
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
// context ⇥ อังกฤษ ⇥ คำแปล — คอลัมน์คำแปลใช้ชื่อไทยแทน
const fixTsv = (src) => src.split('\n').map((l) => {
  if (l.startsWith('#')) return l;
  const c = l.split('\t');
  return c.map((t, i) => (i === 2 ? fix(fix(t), THAI) : fix(t))).join('\t');
}).join('\n');

function walk(dir, f) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'tests' && e.name !== 'target') walk(p, f); } else f(p);
  }
}
let changed = 0;
const crates = path.join(root, 'crates');
const dirs = fs.readdirSync(crates).flatMap((d) => ['src', 'locales'].map((s) => path.join(crates, d, s)));
dirs.push(path.join(root, 'apps', 'wordcraft-web', 'src'));
if (i18n) dirs.push(path.join(i18n, 'locales'));
for (const d of dirs) {
  if (!fs.existsSync(d)) continue;
  walk(d, (p) => {
    const ext = path.extname(p);
    if (ext !== '.rs' && ext !== '.tsv') return;
    const src = fs.readFileSync(p, 'utf8');
    const out = ext === '.rs' ? fixRust(src) : fixTsv(src);
    if (out !== src) { fs.writeFileSync(p, out); changed++; }
  });
}
console.log(`rebrand: ${changed} files`);
