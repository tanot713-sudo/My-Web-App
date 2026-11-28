// ตรรกะล้วนของ tools/law-content (ROADMAP แถว 9h) — ไม่มี I/O · known-answer ใน tests/law-content.spec.js
// กฎเนื้อหา (docs/law-classroom-design.md 5.0): ห้ามย่อ · ตัดได้เฉพาะซ้ำ 100% ตัดสินจากเนื้อในเท่านั้น (ไม่ดูชื่อ/ขนาด)
//   ชั้น 1 = ไบต์เหมือนกันทุกไบต์ (sha256) · ชั้น 2 = ข้อความที่ดึงออกมาเหมือนกันทุกตัวอักษร หลังทำช่องว่าง/ขึ้นบรรทัดเป็นแบบเดียวกัน
//   ชั้น 2 ใช้เฉพาะไฟล์ที่ดึงข้อความได้ครบทุกหน้า (มีหน้าที่ต้อง OCR = ยังไม่รู้เนื้อหาทั้งไฟล์ → ไม่ตัด)
// ชื่อไฟล์ใช้แค่เลือกว่าเก็บฉบับไหนในกลุ่มที่ซ้ำแล้ว (ชื่อไม่มี "(n)" ก่อน, สั้นก่อน, เรียงตามรหัสอักษร) — ไม่ใช้ตัดสินว่าซ้ำ

export const PAGE_BREAK = '\f'; // ตัวคั่นหน้าในไฟล์ .txt (แบบ pdftotext)

// ทำช่องว่าง/ขึ้นบรรทัดให้เป็นแบบเดียวกัน — ใช้เทียบชั้น 2 เท่านั้น ไม่ใช้กับข้อความที่เก็บ (เก็บข้อความดิบครบทุกตัว)
export function normText(s) {
  return String(s == null ? '' : s)
    .replace(/\r\n?/g, '\n')
    .split(PAGE_BREAK)
    .map((page) => page.split('\n').map((l) => l.replace(/[ \t ​﻿]+/g, ' ').trim()).filter(Boolean).join('\n'))
    .join(PAGE_BREAK)
    .trim();
}

// สถิติต่อหน้าจากข้อความดิบ: หน้าว่าง (ไม่มีอักษรเลย) = ต้อง OCR
export function pageStats(text) {
  const pages = String(text == null ? '' : text).split(PAGE_BREAK);
  const ocr = [];
  let chars = 0;
  pages.forEach((p, i) => {
    const n = p.replace(/\s+/g, '').length;
    chars += n;
    if (!n) ocr.push(i + 1);
  });
  return { pages: pages.length, chars, ocr };
}

// ไฟล์ "สำเนา" ตามชื่อ เช่น "ชุด 1 (1).pdf" — ใช้แค่จัดลำดับว่าเก็บฉบับไหน
const COPY_RE = /\s\(\d+\)(\.[^./\\]+)?$/;
export function keeperOrder(a, b) {
  const ca = COPY_RE.test(a) ? 1 : 0, cb = COPY_RE.test(b) ? 1 : 0;
  if (ca !== cb) return ca - cb;
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

/* entries: [{ src, sha256, text?: string|null, norm?: string, ocr?: [หน้า] }] (text = null → ดึงข้อความไม่ได้/ไม่รองรับ)
   norm = กุญแจของข้อความหลัง normText (เช่น sha256 ของมัน; '' = ไม่มีข้อความ) — ให้ build.mjs ไม่ต้องถือข้อความทั้งชุดในหน่วยความจำ
   → { kept: [entry], removed: [{ src, dupOf, reason: 'bytes'|'text' }] } — ลำดับ kept ตาม src */
export function dedupe(entries) {
  const sorted = entries.slice().sort((a, b) => keeperOrder(a.src, b.src));
  const bySha = new Map(), byText = new Map();
  const kept = [], removed = [];
  for (const e of sorted) {
    const k1 = bySha.get(e.sha256);
    if (k1) { removed.push({ src: e.src, dupOf: k1.src, reason: 'bytes' }); continue; }
    bySha.set(e.sha256, e);
    const full = (typeof e.text === 'string' || typeof e.norm === 'string') && !(e.ocr && e.ocr.length);
    const norm = full ? (typeof e.norm === 'string' ? e.norm : normText(e.text)) : '';
    if (norm) {
      const k2 = byText.get(norm);
      if (k2) { removed.push({ src: e.src, dupOf: k2.src, reason: 'text' }); continue; }
      byText.set(norm, e);
    }
    kept.push(e);
  }
  kept.sort((a, b) => (a.src < b.src ? -1 : a.src > b.src ? 1 : 0));
  return { kept, removed };
}

// วิชา = โฟลเดอร์ชั้นแรกใต้ราก (ไฟล์ที่รากไม่มีวิชา = '')
export function subjectOf(src) {
  const parts = String(src).split(/[\\/]/);
  return parts.length > 1 ? parts[0] : '';
}

// ชื่อไฟล์ผลลัพธ์จาก sha256 ของไฟล์ต้นฉบับ (ไม่เอาชื่อเดิมไปเป็นพาธ)
export function outName(sha256) { return String(sha256).slice(0, 16) + '.txt.gz'; }

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
/* ดัชนีเนื้อหาส่วนตัว (ไฟล์ index.json.gz ใน R2 ns law ref 'index') — รูปแบบเดียวกับที่ LawCalc.cleanContentIndex รับ
   manifest: [{ src, out, pages, chars, ocr }] · ids: { out → id ใน R2 } · courses: { sid → { summary?: id, full?: id } } */
export function buildIndex(manifest, ids, courses, at) {
  const subj = new Map();
  for (const m of manifest) {
    const id = ids[m.out];
    if (!ID_RE.test(id || '')) continue;
    const name = subjectOf(m.src);
    if (!subj.has(name)) subj.set(name, []);
    subj.get(name).push({ id, src: m.src, pages: m.pages, chars: m.chars, ocr: m.ocr || [] });
  }
  const subjects = [...subj.keys()].sort().map((name) => ({ name, files: subj.get(name) }));
  const cs = {};
  for (const sid of Object.keys(courses || {}).sort()) {
    const c = courses[sid] || {};
    const o = {};
    if (ID_RE.test(c.summary || '')) o.summary = c.summary;
    if (ID_RE.test(c.full || '')) o.full = c.full;
    if (Object.keys(o).length) cs[sid] = o;
  }
  return { v: 1, at, courses: cs, subjects };
}

// ── OCR หน้าที่ไม่มีข้อความ (ocr.mjs) — ผลเก็บใน <build>/ocr/<sha16>/<หน้า>.txt แล้ว build.mjs ใส่กลับเข้าข้อความของไฟล์ ──
export const NUL_PAGE_MIN = 20; // หน้าที่มี glyph ไม่มีรหัสอักษร (\u0000) ตั้งแต่เท่านี้ = อ่านใหม่ด้วย OCR แทนเลเยอร์ข้อความ
export const OCR_EMPTY = 'ไม่พบข้อความในภาพ'; // คำตอบของ prompt เดิมเมื่อหน้าไม่มีข้อความ

// หน้าที่มี \u0000 ≥ min (เลขหน้าเริ่ม 1)
export function nulPages(text, min = NUL_PAGE_MIN) {
  const out = [];
  String(text == null ? '' : text).split(PAGE_BREAK).forEach((p, i) => {
    if ((p.match(/\u0000/g) || []).length >= min) out.push(i + 1);
  });
  return out;
}

// ── ข้อความเพี้ยนจากฟอนต์ PDF (แถว 9z) ──
// ฟอนต์ THSarabunPSK แบบ subset หลายไฟล์ไม่มีรหัสอักษรของ glyph นิคหิต/วรรณยุกต์ที่วางเยื้อง:
//   "ำ" ถูกวาดเป็น นิคหิต + า → นิคหิตออกมาเป็น U+FFFD ("อ?านาจ" = อำนาจ, "น?้า" = น้ำ) — แก้ได้แน่นอน
//   วรรณยุกต์เยื้องออกมาเป็นอักษรละติน/เลข/เครื่องหมาย (แต่ละฟอนต์คนละตัว ไม่มีตารางที่แน่นอน) หรือ U+0000 — แก้แน่นอนไม่ได้ → OCR ทั้งหน้า
//   ฟอนต์ไทยของ Windows ที่วางสระ/วรรณยุกต์เยื้องด้วย glyph ใน Private Use Area U+F700–F71A (ตาราง Thai PUA ของ Microsoft —
//   ตารางมาตรฐานเดียวกันทุกฟอนต์ เช่น "เปน" = เป็น, "ฟอง" = ฟ้อง) — แก้ได้แน่นอนด้วย THAI_PUA
//   (U+F0xx ของฟอนต์ Symbol/Wingdings = สัญลักษณ์หัวข้อ ความหมายขึ้นกับฟอนต์ → ไม่แตะ)
const THAI_PUA = 'ฐิีึื่้๊๋์่้๊๋์' + // F700–F70E
  'ญัํ็่้๊๋์ฺุู'; // F70F–F71A
export function fixGlyphText(s) {
  return String(s == null ? '' : s)
    .replace(/[-]/g, (c) => THAI_PUA[c.charCodeAt(0) - 0xF700])
    .replace(/([ก-ฮ])�([่-๋]?)า/g, '$1$2ำ')
    .replace(/ํ([่-๋]?)า/g, '$1ำ'); // นิคหิต + า (จาก PUA F711) = ำ
}
export const LATIN_PAGE_MIN = 3; // ละติน/เลข/เครื่องหมายคั่นกลางอักษรไทยในหน้าเดียวตั้งแต่เท่านี้ = วรรณยุกต์หาย (1–2 ครั้งมีของจริง เช่น "ร)ใ")
const LATIN_SUB_RE = /[ก-๎][A-Za-z0-9$@#%&*!?<>()=+:;"`~^|{}][ก-๎]/g;
// ตัวที่ไม่ควรอยู่ในข้อความ: U+0000, U+FFFD, อักขระควบคุม (ลายน้ำของ PDF กฤษฎีกาออกมาเป็น U+0001–001F), PUA ไทยนอกตาราง
const BAD_CHAR_RE = /[\u0000-\u0008\u000B\u000E-\u001F�-]/;
// หน้าที่ข้อความเพี้ยนแบบแก้แน่นอนไม่ได้ (หลัง fixGlyphText): มีตัวใน BAD_CHAR_RE / ละตินแทนวรรณยุกต์ ≥ latinMin
export function glitchPages(text, { latinMin = LATIN_PAGE_MIN } = {}) {
  const out = [];
  fixGlyphText(text).split(PAGE_BREAK).forEach((p, i) => {
    if (BAD_CHAR_RE.test(p) || (p.match(LATIN_SUB_RE) || []).length >= latinMin) out.push(i + 1);
  });
  return out;
}

// หน้าที่ต้อง OCR ของไฟล์หนึ่ง: หน้าว่าง (ocr) + หน้า glyph เพี้ยน · รูปภาพ = หน้า 1 · เรียง ไม่ซ้ำ
export function ocrTargets(kind, ocr, nul) {
  if (kind === 'image') return [1];
  return [...new Set([...(ocr || []), ...(nul || [])])].filter((n) => Number.isInteger(n) && n >= 1).sort((a, b) => a - b);
}

export function ocrKey(sha256, page) { return String(sha256).slice(0, 16) + '/' + page; }

// คำตอบของโมเดล → ข้อความของหน้า ('' = หน้าไม่มีข้อความ) · ไม่แก้เนื้อ นอกจากตัดช่องว่างหัวท้ายและตัวคั่นหน้าที่โมเดลอาจใส่มา
export function cleanOcrText(s) {
  const t = String(s == null ? '' : s).replace(/\r\n?/g, '\n').split(PAGE_BREAK).join('\n').trim();
  return t === OCR_EMPTY ? '' : t;
}

/* ใส่ผล OCR กลับเข้าข้อความของไฟล์ — text = ข้อความเดิม (null = ไม่มีเลเยอร์ข้อความเลย) · pages = จำนวนหน้าของไฟล์
   got = { หน้า: ข้อความ } · หน้าที่มีใน got ถูกแทนทั้งหน้า หน้าอื่นคงเดิมทุกตัวอักษร · ผลมีจำนวนหน้าเท่าเดิม */
export function mergeOcr(text, pages, got) {
  const cur = text == null ? [] : String(text).split(PAGE_BREAK);
  const n = Math.max(cur.length, pages || 0, 1);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = i + 1;
    out.push(Object.prototype.hasOwnProperty.call(got || {}, p) ? String(got[p]) : (cur[i] == null ? '' : cur[i]));
  }
  return out.join(PAGE_BREAK);
}

// แบ่งคำขอเป็นชุด (Batch API รับไม่เกิน 256 MB/100,000 คำขอต่อชุด — เผื่อไว้ที่ maxBytes/maxCount) · items: [{ bytes }]
export function packBatches(items, maxBytes = 120 * 1048576, maxCount = 5000) {
  const out = [];
  let cur = [], size = 0;
  for (const it of items) {
    if (cur.length && (size + it.bytes > maxBytes || cur.length >= maxCount)) { out.push(cur); cur = []; size = 0; }
    cur.push(it); size += it.bytes;
  }
  if (cur.length) out.push(cur);
  return out;
}

// ── คัดหน้า OCR ที่วรรณยุกต์น่าจะหลุด (ฟอนต์ที่วางวรรณยุกต์เยื้อง ทำให้ OpenThai OCR ทิ้งไม้เอก/โท) ──
// tone = วรรณยุกต์ต่อพยัญชนะไทย (ข้อความไทยทั่วไป ~0.12–0.2) · bad = คำที่ปกติต้องมีวรรณยุกต์แต่ไม่มี
// ไม่ใช้ confidence ของโมเดล เพราะหน้าที่หลุดวรรณยุกต์ยังได้ confidence สูง
const TONE_RE = /[\u0E48-\u0E4B]/g;
const CONS_RE = /[\u0E01-\u0E2E]/g;
const BAD_RE = /ไม(?![\u0E48-\u0E4B\u0E31-\u0E3A\u0E47-\u0E4E]|ล|ตรี|โคร|ค์)|(?<![\u0E01-\u0E2E\u0E30-\u0E4E])(?:หุน|รอยละ|ตอง(?![\u0E48-\u0E4B])|เทากัน|ขอบังคับ)/g;
export function toneStats(text) {
  const cons = (text.match(CONS_RE) || []).length;
  const tone = (text.match(TONE_RE) || []).length;
  const bad = (text.match(BAD_RE) || []).length;
  return { cons, tone: cons ? tone / cons : 0, bad };
}
export function toneSuspect(s, { minCons = 80, minTone = 0.07, maxBad = 2 } = {}) {
  if (s.cons < minCons) return false; // ข้อความไทยน้อย (สไลด์/ภาพ/อังกฤษ) ตัดสินจากสถิตินี้ไม่ได้
  return s.tone < minTone || s.bad > maxBad;
}
