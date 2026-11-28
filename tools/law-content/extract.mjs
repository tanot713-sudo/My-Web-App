// ดึงข้อความดิบจากไฟล์เอกสาร (ROADMAP แถว 9h) — ใช้ร่วม build.mjs / verify.mjs / tests/law-content.spec.js
// อ่านอย่างเดียว · ไม่เรียกเครือข่าย · pdfjs-dist + jszip ที่ล็อกไว้ใน tests/package.json (cd tests && npm ci)
// ผล: { kind, text } — text = ข้อความดิบทุกหน้าคั่นด้วย \f (PDF: หน้า, PPTX: สไลด์) · null = ไม่รองรับ/ต้อง OCR ทั้งไฟล์
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAGE_BREAK } from './lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const req = createRequire(import.meta.url);

let libs = null;
export async function loadLibs() {
  if (libs) return libs;
  const nm = path.join(root, 'tests', 'node_modules');
  const pdf = path.join(nm, 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs');
  if (!fs.existsSync(pdf)) throw new Error('ไม่พบ pdfjs-dist — รัน `cd tests && npm ci` ก่อน');
  libs = { pdfjs: await import(pathToFileURL(pdf).href), JSZip: req(path.join(nm, 'jszip')) };
  return libs;
}

// ชื่อไฟล์ที่ลงท้ายด้วยเว้นวรรค/จุด (มีใน E:\law) Windows เปิดตามปกติไม่ได้ — ลองแบบ \\?\ ที่ไม่ตัดท้ายชื่อ
export function readBytes(abs) {
  try { return fs.readFileSync(abs); } catch (e) {
    if (process.platform !== 'win32' || e.code !== 'ENOENT') throw e;
    return fs.readFileSync('\\\\?\\' + path.resolve(abs));
  }
}

export function kindOf(name) {
  const ext = (/\.([^./\\]+)$/.exec(name) || [])[1];
  const e = (ext || '').toLowerCase();
  if (e === 'pdf') return 'pdf';
  if (e === 'docx') return 'docx';
  if (e === 'pptx') return 'pptx';
  if (/^(jpe?g|png|gif|webp|tiff?|bmp|heic)$/.test(e)) return 'image';
  return 'other';
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function xmlText(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, k) => {
    if (k[0] !== '#') return ENT[k.toLowerCase()];
    return String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}
// ย่อหน้า (<w:p>/<a:p>) → บรรทัด · <w:t>/<a:t> = ข้อความ · tab/br ตามจริง
function ooxmlParas(xml, ns) {
  const out = [];
  for (const p of xml.split(new RegExp('</' + ns + ':p>'))) {
    let line = '';
    const re = new RegExp('<' + ns + ':t(?:\\s[^>]*)?>([\\s\\S]*?)</' + ns + ':t>|<' + ns + ':tab\\s*/>|<' + ns + ':br\\s*/>', 'g');
    let m;
    while ((m = re.exec(p))) line += m[1] !== undefined ? xmlText(m[1]) : (m[0].indexOf('tab') >= 0 ? '\t' : '\n');
    out.push(line);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out.join('\n');
}

async function pdfText(bytes, pdfjs) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: false, isEvalSupported: false }).promise;
  try {
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      pages.push(tc.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : '')).join(''));
      page.cleanup();
    }
    return pages.join(PAGE_BREAK);
  } finally { await doc.destroy(); }
}

async function docxText(bytes, JSZip) {
  const zip = await JSZip.loadAsync(bytes);
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('docx ไม่มี word/document.xml');
  const parts = [ooxmlParas(await f.async('string'), 'w')];
  // เชิงอรรถ/ท้ายเรื่องเป็นเนื้อหาด้วย (ห้ามหาย) — ต่อท้ายหลังตัวเอกสาร
  for (const n of ['word/footnotes.xml', 'word/endnotes.xml']) {
    const x = zip.file(n);
    if (x) { const t = ooxmlParas(await x.async('string'), 'w').trim(); if (t) parts.push(t); }
  }
  return parts.join('\n\n');
}

async function pptxText(bytes, JSZip) {
  const zip = await JSZip.loadAsync(bytes);
  const num = (n) => +(/(\d+)\.xml$/.exec(n) || [0, 0])[1];
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  const out = [];
  for (const s of slides) {
    let t = ooxmlParas(await zip.file(s).async('string'), 'a');
    const notes = zip.file('ppt/notesSlides/notesSlide' + num(s) + '.xml');
    if (notes) { const nt = ooxmlParas(await notes.async('string'), 'a').trim(); if (nt) t += '\n\n' + nt; }
    out.push(t);
  }
  return out.join(PAGE_BREAK);
}

export async function extract(name, bytes) {
  const kind = kindOf(name);
  if (kind === 'image' || kind === 'other') return { kind, text: null };
  const { pdfjs, JSZip } = await loadLibs();
  if (kind === 'pdf') return { kind, text: await pdfText(bytes, pdfjs) };
  if (kind === 'docx') return { kind, text: await docxText(bytes, JSZip) };
  return { kind, text: await pptxText(bytes, JSZip) };
}
