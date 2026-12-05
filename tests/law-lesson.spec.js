// known-answer ของ tools/law-content/lib.mjs ด่าน A: ข้อความดิบรายหน้า → บทเรียน บท → หัวข้อ → ย่อหน้า (buildLesson)
// ข้อความสมมุติทั้งหมด ไม่ใช่เนื้อหาจริง (เนื้อหาเรียนห้ามเข้า repo)
const { test, expect } = require('@playwright/test');

let L;
test.beforeAll(async () => { L = await import('../tools/law-content/lib.mjs'); });

const ns = (s) => String(s).replace(/\s+/g, '').length;
function lessonChars(ls) {
  let n = 0;
  for (const v of Object.values(ls.pn || {})) n += ns(v);
  for (const c of ls.chapters) { n += ns(c.t); for (const tp of c.topics) { n += ns(tp.t); for (const p of tp.paras) n += ns(p.t); } }
  return n;
}
const allTopics = (ls) => ls.chapters.flatMap((c) => c.topics);
const allParas = (ls) => allTopics(ls).flatMap((t) => t.paras.map((p) => p.t));

test('รวมบรรทัดที่ถูกตัดเป็นย่อหน้า · บรรทัดสั้น = จบย่อหน้า · ไทยต่อไทยไม่เติมช่องว่าง', () => {
  const long = 'สมมุติว่าผู้ซื้อตกลงทำสัญญากับผู้ขายเรื่องทรัพย์สมมุติชิ้นหนึ่งเป็นเวลา';
  const page = [long, long, 'แล้วจบย่อหน้าแรก', long, 'ย่อหน้าสอง English line', 'ต่อท้าย'].join('\n');
  const { lesson } = L.buildLesson(page);
  expect(allParas(lesson)).toEqual([long + long + 'แล้วจบย่อหน้าแรก', long + 'ย่อหน้าสอง English line', 'ต่อท้าย']);
});

test('เครื่องหมายรายการขึ้นย่อหน้าใหม่ · ย่อหน้าต่อข้ามหน้าเมื่อบรรทัดท้ายยังไม่จบ', () => {
  const long = 'ข้อความสมมุติยาวพอสำหรับเป็นบรรทัดเต็มของหน้ากระดาษในเอกสารทดสอบนี้';
  const text = [long, '- ข้อย่อยหนึ่ง', '(1) ข้อย่อยสอง', long].join('\n') + '\f' + ['ต่อจากหน้าก่อน', long].join('\n');
  const paras = allTopics(L.buildLesson(text).lesson).flatMap((t) => t.paras);
  expect(paras.map((p) => p.t)).toEqual([long, '- ข้อย่อยหนึ่ง', '(1) ข้อย่อยสอง', long + 'ต่อจากหน้าก่อน', long]);
  expect(paras.map((p) => p.p)).toEqual([1, 1, 1, 1, 2]);
});

test('หัว/ท้ายกระดาษที่ซ้ำทุกหน้าตัดเหลือครั้งแรก · เลขหน้าแยกเก็บใน pn · ตัวอักษรครบ', () => {
  const body = (i) => 'เนื้อหาหน้าที่ ' + i + ' ของเอกสารสมมุติ';
  const pages = [1, 2, 3, 4].map((i) => [String(i), 'สถาบันสมมุติ สงวนลิขสิทธิ์', 'www.example.test', body(i)].join('\n'));
  const text = pages.join('\f');
  const { lesson, stats } = L.buildLesson(text);
  expect(lesson.pn).toEqual({ 1: '1', 2: '2', 3: '3', 4: '4' });
  const paras = allParas(lesson).join('\n');
  expect(paras.split('สถาบันสมมุติ').length - 1).toBe(1);
  expect(paras.split('www.example.test').length - 1).toBe(1);
  for (let i = 1; i <= 4; i++) expect(paras).toContain(body(i));
  expect(stats.dup).toBe(3 * (ns('สถาบันสมมุติ สงวนลิขสิทธิ์') + ns('www.example.test')));
  expect(stats.before).toBe(ns(text));
  expect(lessonChars(lesson)).toBe(stats.before - stats.dup);
  expect(stats.after).toBe(stats.before - stats.dup);
});

test('บรรทัดซ้ำกลางหน้าไม่ตัด · หน้าที่ซ้ำทั้งหน้าตัด (ตามเนื้อหา)', () => {
  const qa = ['ตอบ', 'ข้อเท็จจริงที่หนึ่ง', 'ตอบ', 'ข้อเท็จจริงที่สอง', 'ตอบ', 'ข้อเท็จจริงที่สาม', 'ตอบ'].join('\n');
  expect(L.buildLesson(qa).stats.dup).toBe(0);
  const text = ['หน้าสไลด์ก', 'หน้าสไลด์ก', 'หน้าสไลด์ข'].join('\f');
  const b = L.buildLesson(text);
  expect(allParas(b.lesson)).toEqual(['หน้าสไลด์ก', 'หน้าสไลด์ข']);
  expect(b.stats.dup).toBe(ns('หน้าสไลด์ก'));
  expect(lessonChars(b.lesson)).toBe(b.stats.before - b.stats.dup);
});

test('สารบัญ (จุดนำ + เลขหน้า) → หัวข้อจากบรรทัดที่ตรงกับสารบัญ · บทที่ = บท', () => {
  const toc = ['สารบัญ', 'ความรู้เบื้องต้น ........ 2', 'คำฟ้องสมมุติ ......... 3', 'คำให้การสมมุติ .......... 4'].join('\n');
  const text = [toc, 'บทที่ 1 ภาคทฤษฎีสมมุติ\nความรู้เบื้องต้น\nย่อหน้าหนึ่ง', 'คำฟ้องสมมุติ\nย่อหน้าสอง', 'บทที่ 2 ภาคปฏิบัติสมมุติ\nคำให้การสมมุติ\nย่อหน้าสาม'].join('\f');
  const { lesson, stats } = L.buildLesson(text);
  expect(lesson.chapters.map((c) => c.t)).toEqual(['', 'บทที่ 1 ภาคทฤษฎีสมมุติ', 'บทที่ 2 ภาคปฏิบัติสมมุติ']);
  expect(lesson.chapters[1].topics.map((t) => t.t)).toEqual(['ความรู้เบื้องต้น', 'คำฟ้องสมมุติ']);
  expect(lesson.chapters[1].topics[1].p).toBe(3);
  expect(lesson.chapters[2].topics.map((t) => [t.t, t.paras.map((p) => p.t)])).toEqual([['คำให้การสมมุติ', ['ย่อหน้าสาม']]]);
  expect(allParas({ chapters: [lesson.chapters[0]] })).toContain('ความรู้เบื้องต้น ........ 2'); // สารบัญเป็นเนื้อหา อยู่ครบ
  expect(lessonChars(lesson)).toBe(stats.before - stats.dup);
});

test('หัวข้อเลขทศนิยม / เรื่องที่ n · รายการ "1." ธรรมดาไม่ใช่หัวข้อ', () => {
  const text = ['1.1 หลักทั่วไปสมมุติ', 'เนื้อหาก', '1. รายการหนึ่ง', '2. รายการสอง', 'เรื่องที่ 2 ข้อยกเว้นสมมุติ', 'เนื้อหาข'].join('\n');
  const tps = allTopics(L.buildLesson(text).lesson);
  expect(tps.map((t) => t.t)).toEqual(['1.1 หลักทั่วไปสมมุติ', 'เรื่องที่ 2 ข้อยกเว้นสมมุติ']);
  expect(tps[0].paras.map((p) => p.t)).toEqual(['เนื้อหาก', '1. รายการหนึ่ง', '2. รายการสอง']);
});

test('สไลด์ (หน้าละไม่กี่บรรทัด) → หัวข้อ = บรรทัดแรกของหน้า หัวซ้ำต่อกันรวมเป็นหัวข้อเดียว', () => {
  const slides = ['หลักสมมุติก', 'หลักสมมุติก', 'หลักสมมุติข', 'หลักสมมุติข', 'หลักสมมุติค'];
  const text = slides.map((t, i) => t + '\n• ประเด็นที่ ' + (i + 1)).join('\f');
  const { lesson, stats } = L.buildLesson(text);
  const tps = allTopics(lesson);
  expect(tps.map((t) => t.t)).toEqual(['หลักสมมุติก', 'หลักสมมุติข', 'หลักสมมุติค']);
  expect(tps[0].paras.map((p) => p.t)).toEqual(['• ประเด็นที่ 1', '• ประเด็นที่ 2']);
  expect(stats.dup).toBe(2 * ns('หลักสมมุติก')); // หัวสไลด์ที่ซ้ำ = ซ้ำ 100%
  expect(lessonChars(lesson)).toBe(stats.before - stats.dup);
});

test('ไม่มีหัวข้อเลย → แบ่งตามช่วงหน้า (ชื่อว่าง) · หัวข้อยาวเกินแบ่งต่อ', () => {
  const pg = (i) => 'ย่อหน้าสมมุติของหน้า ' + i;
  const text = Array.from({ length: 12 }, (_, i) => pg(i + 1)).join('\f');
  const tps = allTopics(L.buildLesson(text).lesson);
  expect(tps.map((t) => [t.t, t.p])).toEqual([['', 1], ['', 6], ['', 11]]);
  const big = Array.from({ length: 40 }, () => 'ก'.repeat(500)).join('\n\n');
  const tb = allTopics(L.buildLesson('1.1 หัวข้อสมมุติใหญ่\n' + big).lesson);
  expect(tb.length).toBeGreaterThan(1);
  expect(tb.every((t) => t.paras.reduce((s, p) => s + ns(p.t), 0) <= L.LESSON_TOPIC_MAX)).toBe(true);
  expect(tb[0].t).toBe('1.1 หัวข้อสมมุติใหญ่');
  expect(tb.slice(1).every((t) => t.c === 1 && t.t === '')).toBe(true);
});

test('id หัวข้อคงเดิมเมื่อสร้างซ้ำ · verifyLesson จับข้อความหาย', () => {
  const text = '1.1 หัวข้อสมมุติ\nเนื้อหา\f1.2 หัวข้อสมมุติสอง\nเนื้อหา';
  const a = L.buildLesson(text).lesson, b = L.buildLesson(text).lesson;
  expect(allTopics(a).map((t) => t.id)).toEqual(allTopics(b).map((t) => t.id));
  for (const t of allTopics(a)) expect(t.id).toMatch(/^[a-z0-9-]{1,32}$/);
  expect(new Set(allTopics(a).map((t) => t.id)).size).toBe(2);
  expect(L.verifyLesson(text, a)).toEqual({ before: ns(text), dup: 0, after: ns(text), ok: true });
  const broken = JSON.parse(JSON.stringify(a)); broken.chapters[0].topics[0].paras[0].t = 'เนื้อ';
  expect(L.verifyLesson(text, broken).ok).toBe(false);
});

test('lessonToc + buildIndex: outline ต่อวิชา', () => {
  const ls = L.buildLesson('1.1 หัวสมมุติ\nเนื้อหา').lesson;
  expect(L.lessonToc(ls)).toEqual([{ t: '', tp: [[ls.chapters[0].topics[0].id, '1.1 หัวสมมุติ', 1, 0]] }]);
  const man = [{ src: 'วิชาก/ไฟล์.pdf', out: 'a.txt.gz', pages: 1, chars: 5, ocr: [] }];
  expect(L.buildIndex(man, { 'a.txt.gz': 'abcdefgh1' }, {}, 'x', { 'วิชาก': 'outline123' }).subjects[0].outline).toBe('outline123');
  expect('outline' in L.buildIndex(man, { 'a.txt.gz': 'abcdefgh1' }, {}, 'x').subjects[0]).toBe(false);
});

test('หัวข้อว่างเรียงกัน (รายการหัวข้อ) → หัวข้อแรก + ชื่อที่เหลือเป็นย่อหน้า · ตัวอักษรครบ', () => {
  const text = '2.1 หัวสมมุติหนึ่ง\n2.2 หัวสมมุติสอง\n2.3 หัวสมมุติสาม\f2.1 หัวสมมุติหนึ่ง\nเนื้อหาของหัวข้อหนึ่ง';
  const ls = L.buildLesson(text).lesson;
  const tps = allTopics(ls);
  expect(tps[0].t).toBe('2.1 หัวสมมุติหนึ่ง');
  expect(tps[0].paras.map((p) => p.t)).toEqual(['2.2 หัวสมมุติสอง', '2.3 หัวสมมุติสาม']);
  expect(tps.every((t) => t.paras.length)).toBe(true);
  expect(L.verifyLesson(text, ls).ok).toBe(true);
});
