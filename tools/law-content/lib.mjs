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
export function buildIndex(manifest, ids, courses, at, outlines) {
  const subj = new Map();
  for (const m of manifest) {
    const id = ids[m.out];
    if (!ID_RE.test(id || '')) continue;
    const name = subjectOf(m.src);
    if (!subj.has(name)) subj.set(name, []);
    subj.get(name).push({ id, src: m.src, pages: m.pages, chars: m.chars, ocr: m.ocr || [] });
  }
  const subjects = [...subj.keys()].sort().map((name) => {
    const o = { name, files: subj.get(name) };
    const ol = outlines && Object.prototype.hasOwnProperty.call(outlines, name) ? outlines[name] : '';
    if (ID_RE.test(ol || '')) o.outline = ol; // โครงบทเรียนของวิชา (ด่าน A — lessons.mjs)
    return o;
  });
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

// ── ด่าน A: ข้อความรายหน้า → บทเรียน บท → หัวข้อ → ย่อหน้า (known-answer ใน tests/law-lesson.spec.js) ──
// ห้ามย่อ: ทุกตัวอักษรที่ไม่ใช่ช่องว่างอยู่ในผลครบ ยกเว้นส่วนที่ซ้ำ 100% (นับใน stats.dup) — ตรวจด้วย verifyLesson
//   ซ้ำ 100% = บรรทัดหัว/ท้ายกระดาษที่เหมือนกันทุกตัวอักษรบนหลายหน้า (เก็บครั้งแรก) · ทั้งหน้าเหมือนหน้าก่อน · หัวสไลด์ที่ซ้ำหน้าติดกัน
//   เลขหน้าบนหัว/ท้ายกระดาษไม่ได้ตัด — ย้ายไปเก็บใน lesson.pn
// lesson = { pn:{หน้า:เลขที่พิมพ์}, chapters:[{ t, topics:[{ id, t, p, c?, paras:[{ t, p }] }] }] } · p = หน้าในไฟล์ (เริ่ม 1) · c = หัวข้อต่อ (แบ่งเพราะยาว)
export const LESSON_TOPIC_MAX = 6000; // ตัวอักษรที่ไม่ใช่ช่องว่างต่อหัวข้อ เกินนี้แบ่งเป็นหัวข้อต่อ (ไม่ตัดกลางย่อหน้า)
const nsLen = (s) => String(s).replace(/\s+/g, '').length;
const THAI_CH = /[฀-๿]/;
const HEAD_MAX = 100; // หัวข้อ/บทยาวไม่เกินนี้ (ยาวกว่า = เนื้อหา)
const LESSON_CH_RE = /^(บทที่|ภาคที่|ภาค|ลักษณะที่|ลักษณะ|หมวดที่|หมวด|ส่วนที่|ตอนที่|บรรพ|chapter|part)\s*(?:[0-9๐-๙]+|[IVXLC]+)(?=$|[\s.:)\-])/i;
const LESSON_DEC_RE = /^[0-9๐-๙]{1,2}(?:\.[0-9๐-๙]{1,2})+\.?\s+\S/;
const LESSON_WORD_RE = /^(เรื่องที่|หัวข้อที่|บทเรียนที่|หน่วยที่)\s*[0-9๐-๙]+/;
const LESSON_TOC_RE = /^(.*?\S)\s*(?:\.{3,}|…{2,}|_{4,}|(?:\.\s){3,})\s*[0-9๐-๙]{1,4}\s*$/;
const LESSON_LIST_RE = /^(?:[-–•●○▪■□◆◇✓✔➢►*·]|\(?[0-9๐-๙]{1,3}[.)]|\([ก-ฮa-zA-Z]\)|[ก-ฮ][.)](?=\s)|มาตรา\s*[0-9๐-๙])/;
const LESSON_PN_RE = /^[0-9๐-๙]{1,4}$/;
const lessonKey = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
function lessonHash(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function buildLesson(text, opts = {}) {
  const onDup = typeof opts.onDup === 'function' ? opts.onDup : null; // (ชนิด, ข้อความ, หน้า) — ใช้ทำรายงานว่าตัดอะไร
  const raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  const before = nsLen(raw);
  let dup = 0;
  const pages = raw.split(PAGE_BREAK).map((pg) => pg.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()));
  const thr = Math.max(3, Math.ceil(pages.length * 0.4));
  // หัว/ท้ายกระดาษ = บรรทัดใน 10 บรรทัดแรก / 5 บรรทัดท้ายของหน้า ที่เหมือนกันทุกตัวอักษรบน ≥ thr หน้า
  const zones = pages.map((lines) => {
    const idx = [];
    lines.forEach((l, i) => { if (l) idx.push(i); });
    return new Set([...idx.slice(0, 10), ...idx.slice(-5)]);
  });
  const cnt = new Map();
  let pnPages = 0;
  pages.forEach((lines, pi) => {
    const seen = new Set();
    let hasPn = false;
    for (const i of zones[pi]) {
      const l = lines[i];
      if (LESSON_PN_RE.test(l)) { hasPn = true; continue; }
      if (!seen.has(l)) { seen.add(l); cnt.set(l, (cnt.get(l) || 0) + 1); }
    }
    if (hasPn) pnPages++;
  });
  const running = new Set([...cnt].filter(([, n]) => n >= thr).map(([l]) => l));
  const usePn = pnPages >= thr;
  const pn = {};
  const keptRun = new Set();
  const pageLines = pages.map((lines, pi) => {
    const out = [];
    let pnDone = false;
    lines.forEach((l, i) => {
      if (l && zones[pi].has(i)) {
        if (usePn && !pnDone && LESSON_PN_RE.test(l)) { pn[pi + 1] = l; pnDone = true; return; }
        if (running.has(l)) { if (keptRun.has(l)) { dup += nsLen(l); if (onDup) onDup('run', l, pi + 1); return; } keptRun.add(l); }
      }
      out.push(l);
    });
    return out;
  });
  // ทั้งหน้าเหมือนหน้าก่อนหน้า (หลังเอาหัว/ท้ายกระดาษออก)
  const seenPage = new Set();
  pageLines.forEach((lines, pi) => {
    const key = lines.filter(Boolean).join('\n');
    if (!key) return;
    if (seenPage.has(key)) { dup += nsLen(key); if (onDup) onDup('page', key, pi + 1); pageLines[pi] = []; } else seenPage.add(key);
  });
  // สารบัญ (≥ 3 บรรทัดที่มีจุดนำ + เลขหน้า) → ชื่อหัวข้อ
  const tocTitles = new Set();
  let tocN = 0;
  for (const lines of pageLines) for (const l of lines) {
    const m = l && LESSON_TOC_RE.exec(l);
    if (m) { tocN++; if (nsLen(m[1]) >= 2) tocTitles.add(lessonKey(m[1])); }
  }
  if (tocN < 3) tocTitles.clear();
  // บรรทัดที่สั้นกว่า 3/4 ของบรรทัดเต็ม (P80 ของความยาว, อย่างน้อย 40) = จบย่อหน้า · บท/หัวข้อจากรูปแบบเลขต้องสั้นกว่านี้ (ยาวเท่าบรรทัดเต็ม = เนื้อหา)
  const lens = [];
  for (const lines of pageLines) for (const l of lines) if (l) lens.push(l.length);
  lens.sort((a, b) => a - b);
  const shortLen = 0.75 * Math.max(lens.length ? lens[Math.floor(0.8 * (lens.length - 1))] : 0, 40);
  const kind = (l) => {
    if (LESSON_TOC_RE.test(l)) return 'toc';
    if (l.length > HEAD_MAX || nsLen(l) < 2) return '';
    if (tocTitles.has(lessonKey(l))) return LESSON_CH_RE.test(l) ? 'ch' : 'tp';
    if (l.length >= Math.min(shortLen, 70) || /\.{4,}|…{2,}|_{4,}/.test(l)) return ''; // ยาวเท่าบรรทัดเต็ม / ช่องกรอก = เนื้อหา
    if (LESSON_CH_RE.test(l)) return 'ch';
    if (LESSON_DEC_RE.test(l) || LESSON_WORD_RE.test(l)) return 'tp';
    return '';
  };
  const kinds = pageLines.map((lines) => lines.map((l) => (l ? kind(l) : '')));
  const explicit = kinds.some((ks) => ks.some((k) => k === 'ch' || k === 'tp'));
  const ne = pageLines.filter((ls) => ls.some(Boolean));
  const sizes = ne.map((ls) => nsLen(ls.join(''))).sort((a, b) => a - b);
  const multi = ne.filter((ls) => ls.filter(Boolean).length >= 2).length;
  const slide = ne.length >= 3 && multi >= ne.length * 0.6 && (sizes[Math.floor((sizes.length - 1) / 2)] || 0) <= 400;

  const chapters = [{ t: '', topics: [] }];
  let ch = chapters[0], tp = null, para = null, lastTitle = null, lastTp = null;
  // ชื่อหัวข้อ/บทเทียบกันแบบไม่สนช่องว่าง/วรรคตอน ("ส่วนที่ 1 : ก" = "ส่วนที่ 1 ก")
  const headKey = (s) => lessonKey(s).replace(/[\s:.\-–—,;()]+/g, '');
  const ids = new Set();
  const mkId = (base) => { let id = base, n = 1; while (ids.has(id)) id = base + '-' + (++n); ids.add(id); return id; };
  const newTopic = (t, p) => {
    tp = { id: mkId(t ? 't' + lessonHash(lessonKey(t)) : 'p' + p), t, p, paras: [] };
    ch.topics.push(tp);
    lastTp = tp;
    para = null;
  };
  // บทที่ยังไม่มีหัวข้อแล้วเจอบทใหม่ (รายชื่อบทในหน้าแรก/สารบัญไม่มีจุดนำ) → ชื่อบทนั้นเป็นย่อหน้าต่อท้ายหัวข้อก่อนหน้า (ลำดับเดิม ไม่ทิ้ง)
  const demoteChapter = () => {
    if (!lastTp) { const c0 = chapters[0]; tp = { id: mkId('p' + ch.p), t: '', p: ch.p, paras: [] }; c0.topics.push(tp); lastTp = tp; }
    lastTp.paras.push({ t: ch.t, p: ch.p });
  };
  pageLines.forEach((lines, pi) => {
    const p = pi + 1;
    if (slide) para = null;
    const nonblank = lines.filter(Boolean).length;
    let first = true;
    lines.forEach((l, i) => {
      if (!l) { para = null; return; }
      const k = kinds[pi][i];
      if (slide && first && !k) {
        first = false;
        if (nonblank >= 2 && l.length <= HEAD_MAX && !LESSON_LIST_RE.test(l)) {
          if (lastTitle !== null && lessonKey(lastTitle) === lessonKey(l)) { dup += nsLen(l); if (onDup) onDup('slide', l, p); return; }
          lastTitle = l;
          newTopic(l, p);
          return;
        }
      }
      first = false;
      let sameHead = false;
      if (k === 'ch') {
        if (ch.t && headKey(ch.t) === headKey(l) && tp) sameHead = true; // หัวบทซ้ำในบทเดียวกัน = เนื้อหา
        else {
          if (ch.t && !ch.topics.length) { demoteChapter(); ch.t = l; ch.p = p; } else { ch = { t: l, p, topics: [] }; chapters.push(ch); }
          tp = null; para = null; return;
        }
      }
      if (k === 'tp') {
        if (tp && tp.t && headKey(tp.t) === headKey(l)) sameHead = true; // ชื่อหัวข้อซ้ำในหัวข้อเดียวกัน = เนื้อหา
        else { newTopic(l, p); return; }
      }
      const startNew = !para || sameHead || k === 'toc' || LESSON_LIST_RE.test(l);
      if (startNew && !explicit && !slide && tp && Math.floor((p - 1) / 5) > Math.floor((tp.p - 1) / 5)) newTopic('', p);
      if (!tp) newTopic('', p);
      if (startNew || !para) { para = { t: l, p }; tp.paras.push(para); } else {
        para.t += (THAI_CH.test(para.t.slice(-1)) && THAI_CH.test(l[0]) ? '' : ' ') + l;
      }
      if (l.length < shortLen || k === 'toc' || sameHead) para = null;
    });
  });
  if (ch.t && !ch.topics.length && chapters.length > 1) { demoteChapter(); chapters.pop(); }
  for (const c of chapters) delete c.p;
  // หัวข้อว่างเรียงติดกัน ≥ 2 (รายการหัวข้อในโครงการสอน) = หัวข้อแรกของช่วง + ชื่อที่เหลือเป็นย่อหน้า (ลำดับตัวอักษรเดิม)
  for (const c of chapters) {
    const out = [];
    for (const t of c.topics) {
      const prev = out[out.length - 1];
      if (prev && !t.paras.length && t.t && prev.t && (!prev.paras.length || prev.list)) {
        prev.paras.push({ t: t.t, p: t.p }); prev.list = true;
      } else out.push(t);
    }
    for (const t of out) delete t.list;
    c.topics = out;
  }
  if (!chapters[0].t && !chapters[0].topics.length) chapters.shift();
  // หัวข้อยาวเกิน → หัวข้อต่อ (c:1) ที่ขอบย่อหน้า
  for (const c of chapters) {
    const out = [];
    for (const t of c.topics) {
      let cur = { id: t.id, t: t.t, p: t.p, paras: [] }, sum = 0, k = 0;
      out.push(cur);
      for (const pr of t.paras) {
        const n = nsLen(pr.t);
        if (cur.paras.length && sum + n > LESSON_TOPIC_MAX) {
          cur = { id: t.id + '-c' + (++k), t: '', p: pr.p, c: 1, paras: [] };
          out.push(cur);
          sum = 0;
        }
        cur.paras.push(pr);
        sum += n;
      }
    }
    c.topics = out;
  }
  const lesson = { pn, chapters };
  return { lesson, stats: { before, dup, after: lessonChars(lesson) } };
}

function lessonStream(ls) {
  const parts = [];
  for (const c of ls.chapters || []) {
    parts.push(c.t || '');
    for (const t of c.topics || []) { parts.push(t.t || ''); for (const p of t.paras || []) parts.push(p.t || ''); }
  }
  return parts.join('').replace(/\s+/g, '');
}
function lessonChars(ls) {
  let n = 0;
  for (const v of Object.values(ls.pn || {})) n += nsLen(v);
  return n + lessonStream(ls).length;
}

// ตรวจว่าไม่มีข้อความหาย: จำนวนหลังจัด = ก่อนจัด − ซ้ำ 100% และลำดับตัวอักษรในบทเรียนเป็นลำดับย่อยของต้นฉบับ (ไม่สลับ/ไม่แต่ง)
export function verifyLesson(text, lesson) {
  const src = String(text == null ? '' : text);
  const before = nsLen(src);
  const { dup } = buildLesson(src).stats;
  const after = lessonChars(lesson || {});
  let ok = after === before - dup;
  if (ok) {
    const a = src.replace(/\s+/g, ''), b = lessonStream(lesson);
    let j = 0;
    for (let i = 0; i < a.length && j < b.length; i++) if (a[i] === b[j]) j++;
    ok = j === b.length;
  }
  return { before, dup, after, ok };
}

// สารบัญของบทเรียน (เก็บใน outline ของวิชา): [{ t: ชื่อบท, tp: [[id, ชื่อหัวข้อ, หน้า, c]] }]
export function lessonToc(lesson) {
  return (lesson.chapters || []).map((c) => ({ t: c.t, tp: c.topics.map((t) => [t.id, t.t, t.p, t.c || 0]) }));
}
