// @ts-check
// ห้องเรียนกฎหมายแบบใหม่ — ตรรกะล้วนของ law-calc.js (ROADMAP แถว 9b, docs/law-classroom-design.md 5.2/5.3/5.5)
// ข้อความฎีกาในเทสต์นี้แต่งขึ้นเอง ไม่ใช่คำพิพากษาจริง
const { test, expect } = require('@playwright/test');
const { exm, tool } = require('./law-ui.js');
const path = require('path');

const L = require(path.join(__dirname, '..', 'law-calc.js'));
const FS = require(path.join(__dirname, '..', 'fsrs.js'));

const NOW = Date.UTC(2026, 10, 28, 3, 0);

test.describe('law-calc.js — รหัสประมวล + เลขมาตรา', () => {
  test('normalizeCode: ชื่อย่อ/ชื่อเต็ม/ไม่มีจุด/รหัสเอง → รหัสเดียว', () => {
    const cases = {
      'ป.พ.พ.': 'ppk', 'ปพพ': 'ppk', 'ประมวลกฎหมายแพ่งและพาณิชย์': 'ppk', 'ppk': 'ppk', ' PPK ': 'ppk',
      'ป.อ.': 'pa', 'ปอ': 'pa', 'ประมวลกฎหมายอาญา': 'pa',
      'ป.วิ.พ.': 'pvp', 'ป.วิ.แพ่ง': 'pvp', 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง': 'pvp',
      'ป.วิ.อ.': 'pva', 'ปวิอ': 'pva', 'ป.วิ.อาญา': 'pva', 'ประมวลกฎหมายวิธีพิจารณาความอาญา': 'pva',
      'พ.ร.บ.ทนายความ': 'lawyer', 'พระราชบัญญัติทนายความ พ.ศ. 2528': 'lawyer',
      'ข้อบังคับสภาทนายความว่าด้วยมรรยาททนายความ': 'ethics', 'มรรยาททนายความ': 'ethics',
      'พระธรรมนูญศาลยุติธรรม': 'court',
      'พ.ร.บ.ล้มละลาย': 'bankrupt',
    };
    for (const [k, v] of Object.entries(cases)) expect(L.normalizeCode(k), k).toBe(v);
    for (const bad of ['', 'ประมวลอะไร', 'ป.', null, undefined, 42, '__proto__']) expect(L.normalizeCode(/** @type any */ (bad))).toBe('');
    // ตารางเดียว: ทุกรหัสมีชื่อ + วิชา
    expect(L.CODES.map((c) => c.code)).toEqual(['ppk', 'pa', 'pvp', 'pva', 'lawyer', 'ethics', 'court', 'bankrupt', 'bkcourt']);
    for (const c of L.CODES) { expect(c.name).toBeTruthy(); expect(c.subject).toBeTruthy(); }
  });

  test('tocNums: แยกเลขบทจากชื่อ · ไม่มีเลข = เลขลำดับ · ปนกัน = ชื่อเต็มไม่แตะ', () => {
    expect(L.tocNums(['บทที่ 1: บททั่วไป', 'บทที่ ๒ ความสามารถ'])).toEqual([{ no: '1', t: 'บททั่วไป' }, { no: '๒', t: 'ความสามารถ' }]);
    expect(L.tocNums(['1.1 ก', '1.2 ข'])).toEqual([{ no: '1.1', t: 'ก' }, { no: '1.2', t: 'ข' }]);
    expect(L.tocNums(['กลฉ้อฉล', 'ข่มขู่ ม.164'])).toEqual([{ no: '1', t: 'กลฉ้อฉล' }, { no: '2', t: 'ข่มขู่ ม.164' }]);
    for (const t of [['บทที่ 1', 'บทที่ 2'], ['ส่วนนำ', 'บทที่ 1 ก'], ['เนติ ภาค 1 ครั้งที่ 1: เขตอำนาจ'], ['มาตรา 1–3', 'มาตรา 4']]) expect(L.tocNums(t)).toBe(null);
  });
  test('parseSectionRef: รูปแบบที่ผู้ใช้พิมพ์ค้น', () => {
    expect(L.parseSectionRef('ป.พ.พ. มาตรา 150')).toEqual({ code: 'ppk', n: '150' });
    expect(L.parseSectionRef('ปพพ 150')).toEqual({ code: 'ppk', n: '150' });
    expect(L.parseSectionRef('ป.อ. ม.59')).toEqual({ code: 'pa', n: '59' });
    expect(L.parseSectionRef('ม.150')).toEqual({ code: '', n: '150' });
    expect(L.parseSectionRef('ม.150', 'pvp')).toEqual({ code: 'pvp', n: '150' });
    expect(L.parseSectionRef('มาตรา 150/1')).toEqual({ code: '', n: '150/1' });
    expect(L.parseSectionRef('มาตรา 7 ทวิ', 'pa')).toEqual({ code: 'pa', n: '7ทวิ' });
    expect(L.parseSectionRef('ป.วิ.อ. มาตรา ๑๓๔/๔')).toEqual({ code: 'pva', n: '134/4' });
    expect(L.parseSectionRef('มาตรา ๑๕๐ แห่งประมวลกฎหมายแพ่งและพาณิชย์')).toEqual({ code: 'ppk', n: '150' });
    expect(L.parseSectionRef('ม.150 ปพพ')).toEqual({ code: 'ppk', n: '150' });
    expect(L.parseSectionRef('150', 'ppk')).toEqual({ code: 'ppk', n: '150' });
    expect(L.parseSectionRef('ข้อบังคับมรรยาททนายความ ข้อ 5')).toEqual({ code: 'ethics', n: '5' });
    for (const bad of ['', 'มาตรา', 'ปพพ', 'ข้อ 5', 'ฉบับที่สอง', null]) expect(L.parseSectionRef(/** @type any */ (bad))).toBeNull();
    expect(L.refKey({ code: 'ppk', n: '150/1' })).toBe('ppk:150/1');
    expect(L.refKey({ code: '', n: '150' })).toBe('');
  });

  test('extractSections: หลายประมวล/หลายมาตรา/วรรค/อนุมาตรา/ไม่สับสนกับคำไทย', () => {
    const t = 'ตาม ป.พ.พ. มาตรา 150, 151 และ 154 วรรคหนึ่ง กับ ป.วิ.พ. มาตรา 142 (5) และมาตรา 55 ' +
      'ส่วนมาตรา 59 แห่ง ป.อ. ก็เช่นกัน ผู้ป่วยเป็นโรคปอด มาตรา 7 ทวิ';
    expect(L.extractSections(t)).toEqual([
      { code: 'ppk', n: '150' }, { code: 'ppk', n: '151' }, { code: 'ppk', n: '154' },
      { code: 'pvp', n: '142' }, { code: 'pvp', n: '55' },
      { code: 'pa', n: '59' }, { code: 'pa', n: '7ทวิ' },
    ]);
    // "ข้อ" นับเป็นเลขข้อเฉพาะหลังข้อบังคับมรรยาท
    expect(L.extractSections('ข้อ 3 ของสัญญา')).toEqual([]);
    expect(L.extractSections('มาตรา 18 ทวิวรรคสอง')).toEqual([{ code: '', n: '18' }]);
  });
});

test.describe('law-calc.js — ฎีกา', () => {
  const FULL = 'คำพิพากษาศาลฎีกาที่ ๑๒๓๔/๒๕๖๐\n' +
    'โจทก์ฟ้องว่าจำเลยทำสัญญาซื้อขายที่ดินโดยไม่ทำเป็นหนังสือ สัญญาจึงตกเป็นโมฆะตาม ป.พ.พ. มาตรา 456 วรรคหนึ่ง ' +
    'ประกอบมาตรา 150 แม้ ป.วิ.พ. มาตรา 94 จะห้ามนำพยานบุคคลมาสืบ ศาลเห็นว่า... (ข้อความสมมุติ ฎีกาที่ 99/2500 อ้างอิง)';

  test('parseDeka: เลข/ปี (ไทย/อารบิก/ย่อ) + มาตรา + วิชา + ข้อความเต็มเดิมไม่ถูกตัด', () => {
    const d = L.parseDeka(FULL);
    expect(d).toEqual({
      no: '1234', year: '2560', court: 'ฎีกา', id: 'dk-1234-2560',
      sections: ['ppk:456', 'ppk:150', 'pvp:94'], bare: [], subject: 'civil', text: FULL,
    });
    expect(L.parseDeka('ฎีกาที่ 1234/2560 ...').no).toBe('1234');
    expect(L.parseDeka('ฎ.1234/2560 วินิจฉัยว่า').year).toBe('2560');
    expect(L.parseDeka('ฎ. 77 / 2565').id).toBe('dk-77-2565');
    expect(L.parseDeka('คำวินิจฉัยศาลรัฐธรรมนูญที่ 3/2562').id).toBe('dk-rtn-3-2562');
    expect(L.parseDeka('ป.อ. มาตรา 59 และมาตรา 60 กับ ป.วิ.อ. มาตรา 134').subject).toBe('criminal');
    // ไม่มีเลขฎีกา → id จากแฮชข้อความ (วางข้อความเดียวกันสองเครื่อง = แถวเดียว)
    const a = L.parseDeka('จำเลยกระทำโดยประมาท มาตรา 59');
    expect(a.no).toBe('');
    expect(a.id).toMatch(/^dk-h[0-9a-z]+$/);
    expect(L.parseDeka('จำเลยกระทำโดยประมาท  มาตรา 59\r\n').id).toBe(a.id);
    expect(a.bare).toEqual(['59']);
    expect(a.subject).toBe('');
    // ข้อความยาวมาก — คืนครบทุกตัวอักษร
    const long = FULL + 'ก'.repeat(150000);
    expect(L.parseDeka(long).text).toBe(long);
    expect(L.parseDeka('').id).toBe('');
  });

  test('cleanDeka: ข้อมูลที่ซิงก์มา — ชนิดผิด/id นอกรูปแบบ/มาตราแปลกทิ้ง · ข้อความเต็มเก็บครบถึงเพดาน', () => {
    const ok = {
      v: 1, id: 'dk-1234-2560', no: '1234', year: '2560', court: 'ฎีกา', issue: 'ประเด็น', rule: 'หลัก',
      sections: ['ppk:150', 'xx:1', 'ppk:__proto__', 42, 'pa:7ทวิ'], subject: 'civil', text: FULL,
      url: 'https://example.com/x', tags: ['สัญญา', 7, ''], createdAt: NOW, updatedAt: NOW, evil: 1,
    };
    const c = L.cleanDeka(ok);
    expect(c).toEqual({
      v: 1, id: 'dk-1234-2560', no: '1234', year: '2560', court: 'ฎีกา', issue: 'ประเด็น', rule: 'หลัก',
      sections: ['ppk:150', 'pa:7ทวิ'], subject: 'civil', text: FULL, url: 'https://example.com/x',
      tags: ['สัญญา'], createdAt: NOW, updatedAt: NOW,
    });
    expect(L.cleanDeka({ ...ok, url: 'javascript:alert(1)' }).url).toBe('');
    expect(L.cleanDeka({ ...ok, subject: 'mars' }).subject).toBe('');
    expect(L.cleanDeka({ ...ok, court: 'x' }).court).toBe('ฎีกา');
    const big = 'ข'.repeat(L.MAX_DEKA_TEXT + 500);
    expect(L.cleanDeka({ ...ok, text: big }).text).toHaveLength(L.MAX_DEKA_TEXT);
    expect(L.cleanDeka({ ...ok, text: 'ค'.repeat(180000) }).text).toHaveLength(180000);
    for (const bad of [null, 'x', [], { ...ok, id: 'card-1' }, { ...ok, id: '__proto__' }, { ...ok, text: '' }, { ...ok, text: 5 }]) {
      expect(L.cleanDeka(/** @type any */ (bad))).toBeNull();
    }
    expect(L.cleanDeka({ ...ok, id: 'dk-h1a2b3' })).not.toBeNull();
  });
});

test.describe('law-calc.js — เติมคำ + การ์ด', () => {
  const S = 'การใดมิได้ทำให้ถูกต้องตามแบบที่กฎหมายบังคับไว้ การนั้นเป็นโมฆะ ผู้ซื้ออาจบอกล้างได้ภายในหนึ่งปี และต้องชำระ 5,000 บาท ภายใน 10 วัน';

  test('clozeCandidates: ระยะเวลา > ตัวเลข > โมฆะ/โมฆียะ > ต้อง/อาจ · ไม่ตัดกลางคำ', () => {
    const c = L.clozeCandidates(S);
    expect(c.map((x) => [x.t, x.kind])).toEqual([
      ['หนึ่งปี', 'time'], ['10 วัน', 'time'], ['5,000 บาท', 'num'], ['โมฆะ', 'void'], ['อาจ', 'modal'], ['ต้อง', 'modal'],
    ]);
    for (const x of c) expect(S.slice(x.i, x.i + x.t.length)).toBe(x.t);
    expect(L.clozeCandidates('อาจารย์สอนเรื่องอำนาจ').map((x) => x.t)).toEqual([]);
    expect(L.clozeCandidates('อาจารย์สอนเรื่องอำนาจ', { noSegmenter: true }).map((x) => x.t)).toEqual([]);
    expect(L.clozeCandidates('นิติกรรมเป็นโมฆียะ')).toEqual([{ t: 'โมฆียะ', i: 12, kind: 'void' }]);
    expect(L.clozeCandidates('ภายใน ๒ ปี').map((x) => x.t)).toEqual(['๒ ปี']);
    expect(L.clozeCandidates('')).toEqual([]);
  });

  test('clozeCard: ซ่อน 1–3 คำ เรียงตามตำแหน่ง · คำที่ผู้ใช้เลือกมาก่อน · ไม่มีคำให้ซ่อน = null', () => {
    const c = L.clozeCard(S);
    expect(c.cloze).toEqual(['หนึ่งปี', '5,000 บาท', '10 วัน']);
    expect(c.masked).toBe('การใดมิได้ทำให้ถูกต้องตามแบบที่กฎหมายบังคับไว้ การนั้นเป็นโมฆะ ผู้ซื้ออาจบอกล้างได้ภายใน[___] และต้องชำระ [___] ภายใน [___]');
    expect(c.parts.filter((p) => p.gap != null).map((p) => p.t)).toEqual(['หนึ่งปี', '5,000 บาท', '10 วัน']);
    expect(c.parts.map((p) => p.t).join('')).toBe(S);
    expect(L.clozeCard(S, { max: 1 }).cloze).toEqual(['หนึ่งปี']);
    expect(L.clozeCard(S, { words: ['ถูกต้องตามแบบ', 'ไม่มีในข้อความ'] }).cloze).toEqual(['ถูกต้องตามแบบ', 'หนึ่งปี', '10 วัน']);
    expect(L.clozeCard('ข้อความธรรมดาไม่มีอะไรซ่อน')).toBeNull();
  });

  test('cardId ตายตัว + makeCard สร้างซ้ำไม่ล้าง FSRS + cleanCard', () => {
    expect(L.cardId({ code: 'ppk', n: '150', type: 'a' })).toBe('st-ppk-150-a');
    expect(L.cardId({ code: 'pa', n: '7ทวิ', type: 'c' })).toBe('st-pa-7ทวิ-c');
    expect(L.cardId({ code: 'ppk', n: '150/1', type: 'b' })).toBe('st-ppk-150/1-b');
    expect(L.cardId({ no: '1234', year: '2560' })).toBe('dk-1234-2560');
    expect(L.cardId({ code: 'xx', n: '1', type: 'a' })).toBe('');
    expect(L.cardId({ code: 'ppk', n: '150', type: 'd' })).toBe('');
    expect(L.cardId({ no: '12', year: '60' })).toBe('');

    const b = L.makeCard({ code: 'ppk', n: '150', type: 'b', cloze: ['โมฆะ'] }, NOW);
    expect(b).toEqual({ id: 'st-ppk-150-b', kind: 'st', ref: 'ppk:150', cloze: ['โมฆะ'], createdAt: NOW, dueAt: NOW });
    const reviewed = { ...b, ...FS.schedule(b, 3, NOW + 1000) }; // แบบที่ review.js เขียนกลับ
    const again = L.makeCard({ code: 'ppk', n: '150', type: 'b', cloze: ['โมฆะ', 'ต้อง'] }, NOW + 5000, reviewed);
    expect(again.cloze).toEqual(['โมฆะ', 'ต้อง']);
    for (const k of ['stability', 'difficulty', 'reps', 'lapses', 'lastReview', 'dueAt', 'createdAt']) expect(again[k]).toEqual(reviewed[k]);

    const dk = L.makeCard({ no: '1234', year: '2560', front: 'สัญญาซื้อขายที่ดินไม่ทำเป็นหนังสือ?' }, NOW);
    expect(dk).toEqual({ id: 'dk-1234-2560', kind: 'dk', ref: 'dk-1234-2560', front: 'สัญญาซื้อขายที่ดินไม่ทำเป็นหนังสือ?', createdAt: NOW, dueAt: NOW });
    expect(L.makeCard({ code: 'zz', n: '1', type: 'a' }, NOW)).toBeNull();

    expect(L.cleanCard({ ...reviewed, evil: 1, front: 5 })).toEqual(
      Object.fromEntries(Object.entries(reviewed).filter(([k]) => k !== 'evil' && k !== 'front')));
    for (const bad of [null, [], { ...b, id: 'st-ppk-150-z' }, { ...b, id: '__proto__' }, { ...b, kind: 'dk' }, { ...b, ref: 'pa:59' }, { ...b, dueAt: 'x' }]) {
      expect(L.cleanCard(/** @type any */ (bad))).toBeNull();
    }
    expect(L.cleanCard({ ...b, cloze: ['a', 7, 'b', 'c', 'd'] }).cloze).toEqual(['a', 'b', 'c']);
    expect(L.cleanCard({ ...b, reps: -1 }).reps).toBeUndefined();
  });

  test('cleanStars / cleanTrack', () => {
    const raw = JSON.parse('{"ppk:150":{"at":1},"__proto__":{"at":2},"pa:7ทวิ":{"at":3},"xx:1":{"at":4},"ppk:151":{"at":"x"},"pvp:55":5}');
    const s = L.cleanStars(raw);
    expect(s).toEqual({ 'ppk:150': { at: 1 }, 'pa:7ทวิ': { at: 3 } });
    expect(Object.getPrototypeOf(s)).toBe(Object.prototype);
    expect(L.cleanStars(null)).toEqual({});
    expect(L.cleanStars([1])).toEqual({});
    expect(L.cleanTrack({ v: 1, exam: 'lawyer', newPerDay: 15 })).toEqual({ v: 1, exam: 'lawyer', newPerDay: 15 });
    expect(L.cleanTrack({ exam: 'x', newPerDay: 999 })).toEqual({ v: 1, exam: '', newPerDay: 50 });
    expect(L.cleanTrack(null)).toEqual({ v: 1, exam: '', newPerDay: 10 });
  });
});

// ── ชุดตัวบท law-packs (ROADMAP แถว 9c) ─────────────────────────────────────────────────────────────
// ไฟล์จริงใน law-packs/ สร้างด้วย tools/law-data/build.mjs จาก PDF + เทียบตัวอักษรทุกมาตรากับฉบับกฤษฎีกา (thailaw-v1.0)
// ตัวเลขด้านล่าง = ค่าที่ต้องได้หลังสร้างใหม่ทุกครั้ง (กฎ 5.0 ห้ามย่อ: จำนวนตัวอักษรลดลง = ข้อความหาย → เทสต์ล้ม)
const fs = require('fs');
const zlib = require('zlib');
const LD = require(path.join(__dirname, '..', 'tools', 'law-data', 'lib.js'));
const PACK_DIR = path.join(__dirname, '..', 'law-packs');
function loadPack(code) {
  const idx = JSON.parse(fs.readFileSync(path.join(PACK_DIR, 'index.json'), 'utf8'));
  const rel = L.packFile(idx, code);
  expect(rel, code).toBeTruthy();
  const bytes = fs.readFileSync(path.join(__dirname, '..', rel));
  expect(L.isGzip(bytes)).toBe(true);
  const raw = JSON.parse(zlib.gunzipSync(bytes).toString('utf8'));
  return { idx, raw, pack: L.preparePack(raw, code) };
}
const range = (n) => Array.from({ length: n }, (_, i) => String(i + 1));

test.describe('law-packs — ชุดตัวบทจริง', () => {
  test('index.json: รหัสจาก LawCalc.CODES เท่านั้น · ไฟล์มีจริง · ≤ 25 MiB · ไม่มีไฟล์ค้าง', () => {
    const idx = JSON.parse(fs.readFileSync(path.join(PACK_DIR, 'index.json'), 'utf8'));
    expect(idx.v).toBe(1);
    const codes = L.CODES.map((c) => c.code);
    const files = [];
    for (const [code, p] of Object.entries(idx.packs)) {
      expect(codes).toContain(code);
      const rel = L.packFile(idx, code);
      expect(rel).toBe('law-packs/' + p.file);
      const st = fs.statSync(path.join(__dirname, '..', rel));
      expect(st.size).toBe(p.bytes);
      expect(st.size).toBeLessThanOrEqual(25 * 1024 * 1024);
      expect(p.name).toBe(L.CODES.find((c) => c.code === code).name);
      files.push(p.file);
    }
    expect(fs.readdirSync(PACK_DIR).filter((f) => f !== 'index.json').sort()).toEqual(files.sort());
  });

  test('พ.ร.บ.ทนายความ 2528: 89 มาตราเรียง 1–89 · ข้อความเต็ม · หัวหมวด · อัตราค่าธรรมเนียมท้าย พ.ร.บ.', () => {
    const { raw, pack, idx } = loadPack('lawyer');
    expect(raw.s.length).toBe(89); // preparePack ไม่ทิ้งมาตราไหน
    expect(pack.s.map((s) => s.n)).toEqual(range(89));
    expect(idx.packs.lawyer.sections).toBe(89);
    expect(pack.s.reduce((a, s) => a + s.t.length, 0)).toBe(30618);
    expect(pack.asOf).toBe('1985-09-19');
    expect(L.findSection(pack, '1').t).toBe('พระราชบัญญัตินี้เรียกว่า “พระราชบัญญัติทนายความ พ.ศ. ๒๕๒๘”');
    expect(L.findSection(pack, '2').f).toEqual(['ราชกิจจานุเบกษา เล่ม ๑๐๒/ตอนที่ ๑๒๙/ฉบับพิเศษ หน้า ๑/๑๙ กันยายน ๒๕๒๘']);
    const s52 = L.findSection(pack, 'มาตรา ๕๒');
    expect(s52.b).toBe('หมวด ๖ มรรยาททนายความ');
    expect(s52.t).toBe('โทษผิดมรรยาททนายความมี ๓ สถาน คือ\n(๑) ภาคทัณฑ์\n(๒) ห้ามทำการเป็นทนายความมีกำหนดไม่เกินสามปี หรือ\n(๓) ลบชื่อออกจากทะเบียนทนายความ\n'
      + 'ในกรณีประพฤติผิดมรรยาททนายความเล็กน้อยและเป็นความผิดครั้งแรก ถ้าผู้มีอำนาจสั่งลงโทษตามมาตรา ๖๖ มาตรา ๖๗ หรือมาตรา ๖๘ แล้วแต่กรณี '
      + 'เห็นว่ามีเหตุอันควรงดโทษ จะงดโทษให้โดยว่ากล่าวตักเตือน หรือให้ทำทัณฑ์บนเป็นหนังสือไว้ก่อนก็ได้');
    expect(L.findSection(pack, '89').b).toBe('บทเฉพาะกาล');
    expect([...new Set(pack.s.map((s) => s.b))]).toEqual(['', 'หมวด ๑ สภาทนายความ', 'หมวด ๒ สมาชิกสภาทนายความ',
      'หมวด ๓ คณะกรรมการสภาทนายความ', 'หมวด ๔ การขอจดทะเบียนและรับใบอนุญาตให้เป็นทนายความ', 'หมวด ๕ การประชุมใหญ่ของสภาทนายความ',
      'หมวด ๖ มรรยาททนายความ', 'หมวด ๗ คณะกรรมการมรรยาททนายความ', 'หมวด ๘ กองทุนสวัสดิการทนายความ',
      'หมวด ๙ การช่วยเหลือประชาชนทางกฎหมาย', 'หมวด ๑๐ บทกำหนดโทษ', 'บทเฉพาะกาล']);
    expect(pack.x).toEqual([{ h: 'อัตราค่าธรรมเนียม', t: '(๑) การจดทะเบียนเป็นทนายความ ๘๐๐ บาท\n(๒) การรับใบอนุญาตให้เป็นทนายความตลอดชีพ\nฉบับละ ๔,๐๐๐ บาท\n'
      + '(๓) การรับใบอนุญาตให้เป็นทนายความสองปี\nฉบับละ ๘๐๐ บาท\n(๔) การต่อใบอนุญาตให้เป็นทนายความ\nฉบับละ ๘๐๐ บาท\n(๕) การออกใบแทนใบอนุญาตให้เป็นทนายความ\nฉบับละ ๑๐๐ บาท' }]);
    expect(LD.checkPack(raw)).toEqual([]);
  });

  test('ข้อบังคับมรรยาททนายความ 2529: 21 ข้อเรียง 1–21 · แก้ตามฉบับกฤษฎีกา · รอยตัดบรรทัดมีช่องว่างตามต้นฉบับ', () => {
    const { raw, pack } = loadPack('ethics');
    expect(pack.s.map((s) => s.n)).toEqual(range(21));
    expect(pack.s.reduce((a, s) => a + s.t.length, 0)).toBe(4778);
    expect(pack.asOf).toBe('1986-02-18');
    // ฉบับกฤษฎีกาเองไม่มีช่องว่างก่อน "พ.ศ." ในข้อนี้ — คงตามต้นฉบับ
    expect(L.findSection(pack, 'ข้อ ๑').t).toBe('ข้อบังคับนี้เรียกว่า “ข้อบังคับสภาทนายความว่าด้วยมรรยาททนายความพ.ศ. ๒๕๒๙”');
    expect(L.findSection(pack, '21').t).toBe('ทนายความจะต้องปฏิบัติตนอย่างเคร่งครัดเพื่อให้เป็นไปตามคำสั่งของสภานายกพิเศษแห่งสภาทนายความ คณะกรรมการสภาทนายความ '
      + 'และคณะกรรมการมรรยาททนายความ ตลอดจนบรรดาข้อบังคับหรือข้อกำหนดที่บุคคลหรือคณะบุคคลดังกล่าวได้สั่งหรือมีไว้ แล้วแต่กรณี ตามอำนาจหน้าที่ซึ่งมีอยู่ตามบทบัญญัติแห่งกฎหมาย');
    const s20 = L.findSection(pack, '20');
    expect(s20.t).toContain('สีอื่นที่ไม่ฉูดฉาด เชิ้ตขาวผ้าผูกคอสีดำ'); // บรรทัดใน PDF ตัดตรงช่องว่าง
    expect(s20.t).toContain('แบบเงื่อนกลาสี');
    expect(s20.b).toBe('หมวด ๕ มรรยาทในการแต่งกาย');
    expect(L.findSection(pack, '10').t).toContain('ถ้าไม่ให้ตนว่าคดีนั้นแล้วจะหาหนทาง');
    expect(LD.checkPack(raw)).toEqual([]);
  });

  // PDF "ฉบับ Update ล่าสุด" ของกฤษฎีกา (ฟอนต์ Bai Jamjuree, กล่องความเห็นกฤษฎีกา, เชิงอรรถ [n] ท้ายเล่ม)
  const UPDATED = {
    court: { n: 34, max: 33, chars: 19084, asOf: '2019-03-20' },
    pva: { n: 325, max: 267, chars: 148941, asOf: '2019-03-20' },
    pvp: { n: 474, max: 367, chars: 316611, asOf: '2025-09-09' },
    pa: { n: 448, max: 398, chars: 156249, asOf: '2025-12-29' },
    // ม.1275–1297 ไม่มีในต้นฉบับ: "มาตรา ๑๒๗๔ ถึง มาตรา ๑๒๙๗ (ยกเลิก)" อยู่ในมาตรา 1274 ตามที่เขียน
    ppk: { n: 1849, max: 1755, chars: 510439, asOf: '2025-03-24', gap: [1275, 1297] },
    // แถว 9g9: PDF ที่เจ้าของให้ (กฤษฎีกา พิมพ์ 05/12/69) · bankrupt แก้ "ฟื้ นฟู" ทั้งฉบับผ่าน corrections.json (all)
    bankrupt: { n: 326, max: 181, chars: 160544, asOf: '2022-10-25' },
    bkcourt: { n: 34, max: 30, chars: 11957, asOf: '2015-12-14' },
  };
  test('bankrupt: ฟื้นฟูกิจการ มาตรา 90/1–90/128 ครบ · มาตราทวิ/ตรี/ยกเลิก · ไม่มี "ฟื้ นฟู"', () => {
    const p = loadPack('bankrupt').pack;
    const ns = new Set(p.s.map((s) => s.n));
    for (let i = 1; i <= 128; i++) expect(ns.has('90/' + i), '90/' + i).toBe(true);
    for (const n of ['24/1', '91/1', '90/42ทวิ', '90/42ตรี', '130ทวิ']) expect(ns.has(n), n).toBe(true);
    expect(L.findSection(p, '90/79').t).toBe('(ยกเลิก)');
    expect(L.findSection(p, '90/42ตรี').t).toBe('สิทธิของเจ้าหนี้ที่อยู่ในกลุ่มเดียวกันต้องได้รับการปฏิบัติเท่าเทียมกัน เว้นแต่เจ้าหนี้ผู้ได้รับการปฏิบัติที่เสียเปรียบในกลุ่มนั้นจะให้ความยินยอมเป็นหนังสือ');
    expect(p.s.map((s) => s.t).join(' ')).not.toContain('ฟื้ น');
  });
  for (const [code, e] of Object.entries(UPDATED)) {
    test(`${code}: ${e.n} มาตรา · เลขจำนวนเต็มครบ 1–${e.max} · ตัวอักษร/asOf ตรึง · checkPack ผ่าน`, () => {
      const { raw, pack, idx } = loadPack(code);
      expect(raw.s.length).toBe(e.n);
      expect(pack.s.length).toBe(e.n); // preparePack ไม่ทิ้งมาตราไหน
      expect(idx.packs[code].sections).toBe(e.n);
      const ints = range(e.max).filter((n) => !e.gap || +n < e.gap[0] || +n > e.gap[1]);
      expect(pack.s.filter((s) => /^\d+$/.test(s.n)).map((s) => s.n)).toEqual(ints);
      expect(pack.s.reduce((a, s) => a + s.t.length, 0)).toBe(e.chars);
      expect(pack.asOf).toBe(e.asOf);
      expect(LD.checkPack(raw)).toEqual([]);
    });
  }

  test('ฉบับ Update ล่าสุด: ข้อความตัวอย่าง · เลข 172ทวิ/1 · ส่วนท้าย · ไม่มีกล่องความเห็น/เชิงอรรถ [n] หลุด', () => {
    const court = loadPack('court').pack;
    expect(L.findSection(court, '1').t).toBe('ศาลยุติธรรมตามพระธรรมนูญนี้มีสามชั้น คือ ศาลชั้นต้น ศาลชั้นอุทธรณ์ และศาลฎีกา เว้นแต่จะมีกฎหมายบัญญัติไว้เป็นอย่างอื่น');
    expect(L.findSection(court, '1').b).toBe('หมวด ๑ บททั่วไป');

    const pva = loadPack('pva').pack;
    const s172 = L.findSection(pva, 'มาตรา ๑๗๒ ทวิ/๑');
    expect(s172.n).toBe('172ทวิ/1');
    expect(s172.t.startsWith('ภายหลังที่ศาลได้ดำเนินการตามมาตรา ๑๗๒ วรรคสอง แล้ว')).toBe(true);
    expect(s172.f).toEqual(['มาตรา ๑๗๒ ทวิ/๑ เพิ่มโดยพระราชบัญญัติแก้ไขเพิ่มเติมประมวลกฎหมายวิธี พิจารณาความอาญา (ฉบับที่ ๓๓) พ.ศ. ๒๕๖๒']);
    expect(L.findSection(pva, '267').t).toBe('บทบัญญัติในหมวดนี้ ให้นำมาบังคับโดยอนุโลมแก่เรื่องราวขอพระราชทานเปลี่ยนโทษหนักเป็นเบาหรือลดโทษ');
    expect(pva.x.map((e) => e.h)).toEqual(['บัญชีแนบท้ายประมวลกฎหมายวิธีพิจารณาความอาญา']);

    const pvp = loadPack('pvp').pack;
    expect(pvp.x.map((e) => e.h)).toEqual(['ตาราง ๑', 'ตาราง ๒', 'ตาราง ๓', 'ตาราง ๔', 'ตาราง ๕', 'ตาราง ๖', 'ตาราง ๗']);
    expect(L.findSection(pvp, '367').t.endsWith('การขอและการดำเนินการตามมาตรานี้ ไม่ต้องเสียค่าธรรมเนียมศาล')).toBe(true);

    const pa = loadPack('pa').pack;
    expect(L.findSection(pa, '288').t).toBe('ผู้ใดฆ่าผู้อื่น ต้องระวางโทษประหารชีวิต จำคุกตลอดชีวิตหรือจำคุกตั้งแต่สิบห้าปีถึงยี่สิบปี');
    expect(L.findSection(pa, '288').b).toBe('ภาค ๒ ความผิด › ลักษณะ ๑๐ ความผิดเกี่ยวกับชีวิตและร่างกาย › หมวด ๑ ความผิดต่อชีวิต');

    const ppk = loadPack('ppk').pack;
    expect(L.findSection(ppk, '1').t).toBe('กฎหมายนี้ให้เรียกว่า ประมวลกฎหมายแพ่งและพาณิชย์');
    expect(L.findSection(ppk, '1274').t).toBe('ถึง มาตรา ๑๒๙๗ (ยกเลิก)');
    expect(L.findSection(ppk, '1755').t).toBe('อายุความหนึ่งปีนั้น จะยกขึ้นต่อสู้ได้ก็แต่โดยบุคคลซึ่งเป็นทายาท หรือบุคคลซึ่งชอบที่จะใช้สิทธิของทายาท หรือโดยผู้จัดการมรดก');
    expect(L.findSection(ppk, '1755').b).toBe('บรรพ ๖ มรดก › ลักษณะ ๖ อายุความ');

    for (const code of Object.keys(UPDATED)) {
      const { pack } = loadPack(code);
      const all = pack.s.map((s) => s.t + '\n' + (s.f || []).join('\n')).join('\n') + (pack.x || []).map((e) => e.t).join('\n');
      expect(all, code).not.toMatch(/เรื่องเสร็จที่|โปรดดูที่ไฟล์|บันทึกสำนักงานคณะกรรมการ/);
      expect(all, code).not.toMatch(/\[\s*[0-9๐-๙]+\s*\]/);
      expect(pack.s.every((s) => !/^[\sัิ-ฺ็-๎]/.test(s.t)), code).toBe(true); // ไม่ขึ้นต้นด้วยสระบน/ล่าง/วรรณยุกต์ลอย
    }
  });

  test('ทุกชุด: ไม่มีลายน้ำ/อักขระควบคุม/ฟอนต์เพี้ยน · ำ ไม่แตกเป็น ํ+า', () => {
    for (const code of L.CODES.map((c) => c.code)) {
      const { pack } = loadPack(code);
      const all = pack.s.map((s) => s.b + '\n' + s.t + '\n' + (s.f || []).join('\n')).join('\n') + (pack.x || []).map((e) => e.h + e.t).join('');
      expect(all).not.toContain('สำนักงานคณะกรรมการกฤษฎีกา');
      expect(all).not.toMatch(/[\u0000-\u0008\u000b-\u001f�]/); // eslint-disable-line no-control-regex
      expect(all).not.toMatch(/ํ\s*า/);
      expect(LD.garbleReport(all)).toEqual([]);
    }
  });
});

test.describe('law-calc.js — อ่านชุดตัวบท', () => {
  const RAW = {
    v: 1, code: 'ppk', name: 'ชื่อในไฟล์ไม่ถูกใช้', src: 'ทดสอบ', asOf: '2025-01-02',
    s: [
      { n: '150', b: 'บรรพ ๑ หลักทั่วไป', t: 'การใดมีวัตถุประสงค์เป็นการต้องห้ามชัดแจ้งโดยกฎหมาย การนั้นเป็นโมฆะ' },
      { n: '150/1', b: 'บรรพ ๑ หลักทั่วไป', t: 'ข้อความทดสอบมาตรา ๑๕๐/๑ ภายใน   ๓๐ วัน' },
      { n: '7ทวิ', b: '', t: 'ข้อความทดสอบเจ็ดทวิ', f: ['เชิงอรรถ', 42, ''] },
      { n: '150', b: '', t: 'มาตราซ้ำ — ทิ้ง' },
      { n: '__proto__', t: 'ทิ้ง' },
      { n: '151 ', t: 'เลขมีช่องว่าง — ทิ้ง' },
      { n: '152', t: '' },
      { n: '153', t: 'ก'.repeat(L.MAX_SECTION_TEXT + 1) },
      { n: 154, t: 'เลขไม่ใช่สตริง' },
      null,
    ],
    x: [{ h: 'บัญชีท้าย', t: 'รายการ' }, { h: '', t: 'ทิ้ง' }],
  };

  test('packFile: เฉพาะ <code>-<hex>.json(.gz) ของรหัสนั้น', () => {
    const idx = (file) => ({ v: 1, packs: { ppk: { file } } });
    expect(L.packFile(idx('ppk-0a1b2c3d.json.gz'), 'ppk')).toBe('law-packs/ppk-0a1b2c3d.json.gz');
    expect(L.packFile(idx('ppk-0a1b2c3d.json'), 'ppk')).toBe('law-packs/ppk-0a1b2c3d.json');
    for (const bad of ['../ppk-0a1b2c3d.json.gz', 'pa-0a1b2c3d.json.gz', 'ppk-XYZ12345.json.gz', 'ppk-0a1b2c3d.json.gz?x', 'https://x/ppk-0a1b2c3d.json.gz', 'ppk-0a1.json']) {
      expect(L.packFile(idx(bad), 'ppk'), bad).toBeNull();
    }
    expect(L.packFile(idx('ppk-0a1b2c3d.json.gz'), 'pa')).toBeNull();
    expect(L.packFile(idx('ppk-0a1b2c3d.json.gz'), '__proto__')).toBeNull();
    expect(L.packFile(JSON.parse('{"packs":{"__proto__":{"file":"ppk-0a1b2c3d.json.gz"}}}'), 'ppk')).toBeNull();
    expect(L.packFile(null, 'ppk')).toBeNull();
    expect(L.isGzip(new Uint8Array([0x1f, 0x8b, 8]))).toBe(true);
    expect(L.isGzip(new Uint8Array([0x7b, 0x22, 0x76]))).toBe(false);
    expect(L.isGzip(null)).toBe(false);
  });

  test('preparePack: ตรวจทุกช่อง · ทิ้งรายการผิด ไม่ตัดข้อความ · ชื่อจาก CODES', () => {
    const p = L.preparePack(JSON.parse(JSON.stringify(RAW)), 'ppk');
    expect(p.name).toBe('ประมวลกฎหมายแพ่งและพาณิชย์');
    expect(p.s.map((s) => s.n)).toEqual(['150', '150/1', '7ทวิ']);
    expect(p.s[0].t).toBe(RAW.s[0].t);
    expect(p.s[2].f).toEqual(['เชิงอรรถ']);
    expect(p.x).toEqual([{ h: 'บัญชีท้าย', t: 'รายการ' }]);
    expect(p.asOf).toBe('2025-01-02');
    expect(Object.getPrototypeOf(p.byN)).toBeNull();
    // ข้อความยาวเท่าเพดานพอดีเก็บครบ ไม่ตัด
    const big = L.preparePack({ v: 1, code: 'pa', s: [{ n: '1', t: 'ข'.repeat(L.MAX_SECTION_TEXT) }] }, 'pa');
    expect(big.s[0].t.length).toBe(L.MAX_SECTION_TEXT);
    expect(L.preparePack({ ...RAW, v: 2 }, 'ppk')).toBeNull();
    expect(L.preparePack(RAW, 'pa')).toBeNull();
    expect(L.preparePack({ ...RAW, code: 'xx' })).toBeNull();
    expect(L.preparePack({ v: 1, code: 'ppk', s: [{ n: 'x', t: 'y' }] }, 'ppk')).toBeNull();
    expect(L.preparePack({ ...RAW, asOf: '2568-01-01x' }, 'ppk').asOf).toBe('');
    expect(L.preparePack(null)).toBeNull();
    expect(L.preparePack([1])).toBeNull();
  });

  test('findSection: เลขไทย/อารบิก · /1 · ทวิ · มาตรา/ข้อ นำหน้า', () => {
    const p = L.preparePack(RAW, 'ppk');
    expect(L.findSection(p, '150/1').n).toBe('150/1');
    expect(L.findSection(p, '๑๕๐ / ๑').n).toBe('150/1');
    expect(L.findSection(p, 'มาตรา 150/1').n).toBe('150/1');
    expect(L.findSection(p, '7 ทวิ').n).toBe('7ทวิ');
    expect(L.findSection(p, 'ป.พ.พ. ม.150').n).toBe('150');
    expect(L.findSection(p, 'ป.อ. มาตรา 150')).toBeNull(); // คนละประมวล
    expect(L.findSection(p, '151')).toBeNull();
    expect(L.parseSectionRef('๑๗๒ ทวิ/๑', 'pva')).toEqual({ code: 'pva', n: '172ทวิ/1' }); // ป.วิ.อ. แทรกหลัง ๑๗๒ ทวิ
    expect(L.parseSectionRef('มาตรา 172 ทวิ / 2 ป.วิ.อ.')).toEqual({ code: 'pva', n: '172ทวิ/2' });
    expect(L.refKey({ code: 'pva', n: '172ทวิ/1' })).toBe('pva:172ทวิ/1');
    expect(L.findSection(p, '')).toBeNull();
    expect(L.findSection(null, '150')).toBeNull();
  });

  test('searchPack: เลขมาตราขึ้นก่อน · ค้นคำ (เลขไทย = อารบิก, ช่องว่างกี่ตัวก็ได้) · หัวหมวด · limit', () => {
    const p = L.preparePack(RAW, 'ppk');
    expect(L.searchPack(p, '150/1')[0]).toMatchObject({ n: '150/1', exact: true });
    expect(L.searchPack(p, 'มาตรา ๑๕๐/๑')[0]).toMatchObject({ n: '150/1', exact: true });
    expect(L.searchPack(p, 'ม. 150')[0]).toMatchObject({ n: '150', exact: true });
    const r2 = L.searchPack(p, 'ภายใน 30 วัน', { ctx: 10 });
    expect(r2).toHaveLength(1);
    expect(r2[0]).toMatchObject({ n: '150/1', hit: 'ภายใน   ๓๐ วัน', pre: 'ตรา ๑๕๐/๑ ', post: '' });
    expect(r2[0].pre + r2[0].hit + r2[0].post).toBe(p.s[1].t.slice(r2[0].at - r2[0].pre.length));
    expect(L.searchPack(p, 'โมฆะ').map((r) => r.n)).toEqual(['150']);
    expect(L.searchPack(p, 'หลักทั่วไป').map((r) => r.n)).toEqual(['150', '150/1']); // ตรงหัวหมวด
    // ข้อความยาวที่มีคำว่ามาตราอยู่กลาง = ค้นคำ ไม่ใช่เปิดมาตรา
    expect(L.searchPack(p, 'ข้อความทดสอบมาตรา ๑๕๐/๑').map((r) => [r.n, !!r.exact])).toEqual([['150/1', false]]);
    expect(L.searchPack(p, 'ข้อความ', { limit: 1 })).toHaveLength(1);
    expect(L.searchPack(p, '(.*)')).toEqual([]); // ไม่ใช่ regex
    expect(L.searchPack(p, '   ')).toEqual([]);
    expect(L.searchPack(null, 'x')).toEqual([]);
  });
});

test.describe('tools/law-data/lib.js — ตัวสร้างชุด', () => {
  test('normalizeText: ํ+า / U+FFFD → ำ · คำพูด ` ′ → “ ”', () => {
    expect(LD.normalizeText('นํ้า')).toBe('น้ำ');
    expect(LD.normalizeText('ส� า')).toBe('สำ');
    expect(LD.normalizeText('`ทนายความ′')).toBe('“ทนายความ”');
  });

  test('resolveWraps: รอยตัดบรรทัดไทย → ช่องว่างตามฉบับอ้างอิง · ไม่มีอ้างอิง/หาไม่พบ = ต่อติด', () => {
    const W = LD.WRAP;
    const t = 'สีอื่นที่ไม่ฉูดฉาด' + W + 'เชิ้ตขาวผ้าผูก' + W + 'คอสีดำ';
    const ref = 'สีอื่นที่ไม่ฉูดฉาด\r\nเชิ้ตขาวผ้าผูกคอ[๑]สีดำ';
    expect(LD.resolveWraps(t, ref)).toBe('สีอื่นที่ไม่ฉูดฉาด เชิ้ตขาวผ้าผูกคอสีดำ');
    expect(LD.resolveWraps(t, null)).toBe('สีอื่นที่ไม่ฉูดฉาดเชิ้ตขาวผ้าผูกคอสีดำ');
    expect(LD.resolveWraps(t, 'ข้อความอื่นทั้งหมด')).toBe('สีอื่นที่ไม่ฉูดฉาดเชิ้ตขาวผ้าผูกคอสีดำ');
    expect(LD.resolveWraps('ไม่มีรอย', 'x')).toBe('ไม่มีรอย');
    expect(LD.joinWrap('ทนาย', 'ความ')).toBe('ทนาย' + W + 'ความ');
    expect(LD.joinWrap('(๑)', 'ภาค')).toBe('(๑) ภาค');
  });

  test('checkPack: ลำดับย้อน/ซ้ำ/ลายน้ำ/รอยตัดค้าง/เลขผิดรูปแบบ', () => {
    const ok = { v: 1, code: 'pa', asOf: '2020-01-01', s: [{ n: '1', b: '', t: 'ก' }, { n: '1/1', b: '', t: 'ข' }, { n: '2', b: '', t: 'ค' }, { n: '2ทวิ', b: '', t: 'ง' }, { n: '3', b: '', t: 'จ' }] };
    expect(LD.checkPack(ok)).toEqual([]);
    const bad = { v: 1, code: 'pa', asOf: '', s: [{ n: '2', b: '', t: 'ก' }, { n: '1', b: '', t: 'ข' + LD.WATERMARK }, { n: '1', b: '', t: 'ค' + LD.WRAP + 'ง' }, { n: 'x', b: '', t: '' }] };
    const msgs = LD.checkPack(bad).join('\n');
    for (const k of ['asOf', 'ลำดับมาตราย้อน', 'ลายน้ำ', 'มาตราซ้ำ', 'resolveWraps', 'รูปแบบ', 'ไม่มีข้อความ']) expect(msgs).toContain(k);
  });

  test('nLess/canonN: 7 < 7ทวิ < 7ทวิ/1 < 7ทวิ/2 < 7ตรี < 8 · 7 < 7/1 < 7/2 < 8', () => {
    for (const order of [['7', '7ทวิ', '7ทวิ/1', '7ทวิ/2', '7ตรี', '8'], ['7', '7/1', '7/2', '8']])
      for (let i = 0; i + 1 < order.length; i++) { expect(LD.nLess(order[i], order[i + 1])).toBe(true); expect(LD.nLess(order[i + 1], order[i])).toBe(false); }
    expect(LD.canonN('๑๗๒', 'ทวิ', '๑')).toBe('172ทวิ/1');
    expect(LD.canonN('๑๗๒', undefined, '๑')).toBe('172');
  });

  test('compareLetters: ไม่นับช่องว่าง/คำพูด/เลขเชิงอรรถ · ต่างหนึ่งตัวก็ไม่ผ่าน', () => {
    expect(LD.compareLetters('“ก ข” ค', 'ก\r\nข\u0093ค[๑]').same).toBe(true);
    const c = LD.compareLetters('อำนาจห้าที่', 'อำนาจหน้าที่');
    expect(c.same).toBe(false);
    expect(c.at).toBe(6); // อำนาจห แล้ว ้ ≠ น
  });

  test('fillUnmappedGlyphs: glyph Bai Jamjuree ที่ไม่มีรหัส → ตัวอักษรตามชื่อ glyph · ลำดับ/จำนวน/ฟอนต์ไม่ตรง = ปัญหา', () => {
    const F = 'AAAAAA+BaiJamjuree-Regular';
    const items = [{ str: 'เมื\u0000อ' }, { str: 'ฟ\u0000อง' }, { str: 'ค\u0000า' }, { str: 'ไม่มี' }];
    const glyphs = [{ font: F, cid: 732, prev: 'ื' }, { font: F, cid: 736, prev: 'ฟ' }, { font: F, cid: 757, prev: 'ค' }];
    const r = LD.fillUnmappedGlyphs(items, glyphs);
    expect(r.problems).toEqual([]);
    expect(r.items.map((i) => LD.normalizeText(i.str))).toEqual(['เมื่อ', 'ฟ้อง', 'ค่ำ', 'ไม่มี']);
    expect(LD.fillUnmappedGlyphs(items, glyphs.slice(0, 2)).problems.join()).toContain('มากกว่า');
    expect(LD.fillUnmappedGlyphs(items, glyphs.concat([{ font: F, cid: 731, prev: null }])).problems.join()).toContain('operator list');
    expect(LD.fillUnmappedGlyphs([{ str: 'ก\u0000' }], [{ font: F, cid: 1, prev: 'ก' }]).problems.join()).toContain('ไม่มีรหัสในตาราง');
    expect(LD.fillUnmappedGlyphs([{ str: 'ก\u0000' }], [{ font: 'X+Sarabun', cid: 732, prev: 'ก' }]).problems.join()).toContain('ไม่มีรหัสในตาราง');
    expect(LD.fillUnmappedGlyphs([{ str: 'ก\u0000' }], [{ font: F, cid: 732, prev: 'ข' }]).problems.join()).toContain('ลำดับ');
    // ทุกค่าในตารางเป็นอักษรไทยล้วน (สระ/วรรณยุกต์/พยัญชนะ)
    for (const v of Object.values(LD.BAI_JAMJUREE_UNMAPPED)) expect(v).toMatch(/^[ก-๎]+$/);
  });

  test('pageLines: เลขเชิงอรรถ "[n]" ขนาดเล็กเป็นเครื่องหมาย ไม่ใช่ข้อความ · บรรทัดที่มีแต่วรรณยุกต์ถูกทิ้ง · เลขหน้า "| 16"', () => {
    const items = [
      { str: 'มาตรา ๑๑ ประธานศาล', h: 10, x: 100, y: 500, w: 90 },
      { str: '[6]', h: 7.5, x: 190, y: 503, w: 10 },
      { str: 'ฎีกา', h: 10, x: 200, y: 500, w: 20 },
      { str: '่', h: 10, x: 300, y: 300, w: 0 },
      { str: '้', h: 10, x: 340, y: 300, w: 0 },
    ];
    const lines = LD.pageLines(items, 10);
    expect(lines.length).toBe(1);
    expect(lines[0].text).toBe('มาตรา ๑๑ ประธานศาล ฎีกา');
    expect(lines[0].marks).toEqual([{ at: 'มาตรา ๑๑ ประธานศาล'.length, n: '6' }]);
    const doc = LD.documentLines([{ items: [{ str: '| 16', h: 10, x: 470, y: 780, w: 20 }, { str: 'มาตรา ๑ ข้อความ', h: 10, x: 100, y: 700, w: 100 }] }]);
    expect(doc.body.map((l) => l.text)).toEqual(['มาตรา ๑ ข้อความ']);
  });

  test('documentLines: เชิงอรรถท้ายเล่ม (หลังบรรทัดจบตัวบท บรรทัดขึ้นต้นด้วย [n]) → notes', () => {
    const it = (str, x, y, h = 10) => ({ str, h, x, y, w: str.length * 5 });
    const doc = LD.documentLines([{ items: [
      it('มาตรา ๑ ข้อความ', 100, 700), it('[1]', 160, 703, 7.5),
      it('ผู้รับสนองพระบรมราชโองการ', 100, 650),
      it('[1]', 100, 603, 7.5), it('มาตรา ๑ แก้ไขเพิ่มเติมโดย', 110, 600),
      it('(ฉบับที่ ๒) พ.ศ. ๒๕๖๒', 100, 584),
    ] }]);
    expect(doc.notes.get('1')).toBe('มาตรา ๑ แก้ไขเพิ่มเติมโดย (ฉบับที่ ๒) พ.ศ. ๒๕๖๒');
    expect(doc.body.map((l) => l.text)).toEqual(['มาตรา ๑ ข้อความ', 'ผู้รับสนองพระบรมราชโองการ']);
  });

  test('stripOpinionBoxes: ตัดกล่องความเห็นกฤษฎีกาทีละบรรทัด · บรรทัดตัวบทหลังกล่องยังอยู่ · กล่องไม่ครบ = ปัญหา', () => {
    const ln = (text) => ({ text, page: 3 });
    const body = [ln('มาตรา ๑๔๕/๑ ในกรณีที่'), ln('เรื่องเสร็จที่ ๕๗-๕๘/๒๕๐๐'), ln('บันทึก'), ln('เรื่อง ปัญหาข้อปฏิบัติ'), ln('สำหรับรายละเอียดของความเห็นฯ โปรดดูที่ไฟล์ PDF'),
      ln('พนักงานสอบสวน'), ln('บันทึกสำนักงานคณะกรรมการกฤษฎีกาเรื่อง อำนาจการสอบสวน'), ln('สำหรับรายละเอียดของความเห็นฯ โปรดดูที่ไฟล์ PDF'), ln('มาตรา ๑๔๖ ข้อความ')];
    const r = LD.stripOpinionBoxes(body);
    expect(r.problems).toEqual([]);
    expect(r.boxes).toBe(2);
    expect(r.body.map((l) => l.text)).toEqual(['มาตรา ๑๔๕/๑ ในกรณีที่', 'พนักงานสอบสวน', 'มาตรา ๑๔๖ ข้อความ']);
    expect(LD.stripOpinionBoxes([ln('เรื่องเสร็จที่ ๑/๒๕๖๐'), ln('มาตรา ๒ ข้อความ')]).problems.join()).toContain('โปรดดูที่ไฟล์');
    expect(LD.stripOpinionBoxes([ln('สำหรับรายละเอียดของความเห็นฯ โปรดดูที่ไฟล์ PDF')]).problems.join()).toContain('ไม่มีหัวกล่อง');
  });

  test('refSections: ใช้ช่วงเลขเรียงขึ้นยาวที่สุด (ข้าม พ.ร.บ.ให้ใช้ ที่มีเลขมาตราซ้ำ)', () => {
    const ref = 'มาตรา ๑ ชื่อพระราชบัญญัติ\nมาตรา ๒ วันใช้บังคับ\nมาตรา ๑ ศาลยุติธรรม\nมาตรา ๒ ศาลชั้นต้น\nมาตรา ๓ ศาลชั้นอุทธรณ์';
    const m = LD.refSections(ref, 'มาตรา');
    expect([...m.keys()]).toEqual(['1', '2', '3']);
    expect(m.get('1').trim()).toBe('ศาลยุติธรรม');
  });
});

// ── ด่าน 9d/9e: ป้ายมาตรา + การ์ดจากมาตราที่ติดดาว + หน้าการ์ด ─────────────────────────────────────
test.describe('law-calc.js — ท่องมาตรา (9e)', () => {
  const NOW = 1764300000000, DAY = 86400000;
  const PACK = L.preparePack({ v: 1, code: 'lawyer', s: [
    { n: '52', b: 'หมวด ๕', t: 'ทนายความผู้ใดประพฤติผิดมรรยาท ให้ลงโทษภายในสามสิบวัน' },
    { n: '7ทวิ', b: '', t: 'ข้อความไม่มีคำให้ซ่อน' },
  ] }, 'lawyer');

  test('secLabel: ชื่อย่อ + มาตรา/ข้อ ตามชนิดกฎหมาย', () => {
    expect(L.secLabel('lawyer', '52')).toBe('พ.ร.บ.ทนายความ มาตรา 52');
    expect(L.secLabel('ethics', '21')).toBe('มรรยาททนายความ ข้อ 21');
    expect(L.secLabel('ppk', '150/1')).toBe('ป.พ.พ. มาตรา 150/1');
    expect(L.secLabel('ethics', '21', true)).toBe('ข้อ 21');
    expect(L.secLabel('xx', '1')).toBe('');
  });

  test('searchPack: "มาตรา ๕๒" / "ข้อ 52" เปิดมาตรานั้นก่อน', () => {
    expect(L.searchPack(PACK, 'มาตรา ๕๒')[0]).toMatchObject({ n: '52', exact: true });
    expect(L.searchPack(PACK, 'ม. 52')[0]).toMatchObject({ n: '52', exact: true });
  });

  test('starCards: 3 แบบ (ข้ามเติมคำเมื่อไม่มีคำให้ซ่อน) · ทยอยวันละแบบ · ของเดิมไม่ล้าง FSRS', () => {
    const cs = L.starCards('lawyer', PACK.s[0], NOW);
    expect(cs.map((c) => [c.id, c.dueAt])).toEqual([
      ['st-lawyer-52-a', NOW], ['st-lawyer-52-b', NOW + DAY], ['st-lawyer-52-c', NOW + 2 * DAY]]);
    expect(cs[1].cloze.length).toBeGreaterThan(0);
    for (const c of cs) expect(L.cleanCard(c)).toEqual(c);
    expect(L.starCards('lawyer', PACK.s[1], NOW).map((c) => c.id)).toEqual(['st-lawyer-7ทวิ-a', 'st-lawyer-7ทวิ-c']);
    const reviewed = { ...cs[0], ...FS.schedule(cs[0], 3, NOW + 1000) };
    const again = L.starCards('lawyer', PACK.s[0], NOW + 9999, { 'st-lawyer-52-a': reviewed });
    expect(again[0]).toEqual(reviewed);
    expect(L.starCards('xx', PACK.s[0], NOW)).toEqual([]);
    expect(L.starCards('lawyer', null, NOW)).toEqual([]);
  });

  test('cardFace: ก เลข→หลัก · ข เติมคำ · ค หลัก→เลข · ข้อความเต็มไม่ตัด · ไม่มีมาตราในชุด = null', () => {
    const [a, b, c] = L.starCards('lawyer', PACK.s[0], NOW);
    const t = PACK.s[0].t;
    expect(L.cardFace(a, PACK)).toEqual({ front: 'พ.ร.บ.ทนายความ มาตรา 52', back: t, sub: 'หมวด ๕' });
    const fb = L.cardFace(b, PACK);
    expect(fb.front).toContain('[___]');
    expect(fb.front).not.toContain(b.cloze[0]);
    expect(fb.back).toBe(b.cloze.join(' · ') + '\n\n' + t);
    expect(L.cardFace(c, PACK)).toEqual({ front: t, back: 'พ.ร.บ.ทนายความ มาตรา 52', sub: 'หมวด ๕' });
    expect(L.cardFace({ ...c, front: 'หลักที่ตั้งเอง' }, PACK).front).toBe('หลักที่ตั้งเอง');
    // คำที่เก็บไว้หายจากตัวบท (ชุดใหม่แก้ถ้อยคำ) → เลือกคำใหม่จากข้อความปัจจุบัน
    expect(L.cardFace({ ...b, cloze: ['ไม่มีในตัวบท'] }, PACK).front).toContain('[___]');
    expect(L.cardFace({ ...a, id: 'st-lawyer-99-a', ref: 'lawyer:99' }, PACK)).toBeNull();
    expect(L.cardFace(a, null)).toBeNull();
    expect(L.cardFace({ id: 'dk-1-2560', kind: 'dk', ref: 'dk-1-2560', dueAt: 1 }, PACK)).toBeNull();
  });
});

// ── หน้า classroom-law#statutes (9d) + review.html การ์ดมาตรา (9e) ─────────────────────────────────
test.describe('หน้า: ตัวบท + ท่องมาตรา', () => {
  const lawyer = () => loadPack('lawyer').raw;
  async function open(page, seed) {
    await page.addInitScript((s) => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('ome:lang', s.lang || 'th');
        // ชุดแรกใน index.json คือ ppk (ลำดับ CODES) — เทสต์หน้านี้ใช้ชุดทนายความที่สั้นกว่า
        for (const [k, v] of Object.entries({ 'tanot:law:ui': { pack: 'lawyer' }, ...(s.ls || {}) })) localStorage.setItem(k, JSON.stringify(v));
      }
      window.__spoken = [];
      if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); };
    }, seed || {});
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/classroom-law.html#statutes');
    await page.waitForSelector('.st-books');
    return errors;
  }

  test('อ่านรายมาตราครบทุกตัวอักษร + หัวหมวด + ส่วนท้าย · สลับชุด · ค้นเลข/คำ', async ({ page }) => {
    const errors = await open(page);
    const raw = lawyer();
    await expect(page.locator('#stPack')).toHaveValue('lawyer');
    await page.locator('#stList [data-top="0"]').click();
    await expect(page.locator('.st-sec').first().locator('.st-no')).toHaveText('มาตรา 1');
    // ไล่ทุกหมวดด้วยปุ่มถัดไป: ห้ามย่อ — ข้อความเต็มเท่าชุดทุกมาตรา หัวหมวดครบ ส่วนท้ายครบ
    const texts = [], heads = [];
    for (;;) {
      texts.push(...await page.locator('.st-sec .st-t').allTextContents());
      heads.push(...await page.locator('#stList .sub-head').allTextContents());
      const next = page.locator('.st-next');
      if (!await next.count()) break;
      const to = await next.getAttribute('data-top');
      await next.click();
      await expect(page.locator('.st-next[data-top="' + to + '"]')).toHaveCount(0);
    }
    expect(texts).toEqual(raw.s.map((s) => s.t));
    expect(heads).toEqual([...new Set(raw.s.map((s) => s.b).filter(Boolean)), ...raw.x.map((x) => x.h)]);
    expect(await page.locator('#stList > .st-t').allTextContents()).toEqual(raw.x.map((x) => x.t));
    await expect(page.locator('#stMeta')).toContainText('89');

    await page.fill('#stSearch', 'มาตรา ๕๒');
    await expect(page.locator('.st-sec.hit')).toHaveAttribute('data-n', '52');
    await page.fill('#stSearch', 'ไม่มีคำนี้แน่นอน');
    await expect(page.locator('#stList .empty')).toBeVisible();
    await page.fill('#stSearch', 'มรรยาท');
    await expect(page.locator('.st-sec mark').first()).toHaveText('มรรยาท');

    await page.selectOption('#stPack', 'ethics');
    await expect(page.locator('#stMeta')).toContainText('21');
    await page.locator('#stList [data-top="0"]').click();
    await expect(page.locator('.st-sec').first().locator('.st-no')).toHaveText('ข้อ 1');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ui')).pack)).toBe('ethics');
    await page.reload();
    await page.waitForSelector('.st-sec');
    await expect(page.locator('#stPack')).toHaveValue('ethics'); // จำชุดล่าสุด
    expect(errors).toEqual([]);
  });

  test('ติดดาว → การ์ด 3 แบบ + ตัวนับ · เฉพาะที่ติดดาว · ฟัง · เอาดาวออก (ทบทวนแล้วถามก่อน)', async ({ page }) => {
    const errors = await open(page);
    const sec = page.locator('.st-sec[data-n="52"]');
    await page.locator('#stList .st-books button', { hasText: 'มรรยาททนายความ' }).first().click();
    await sec.locator('[data-star]').click();
    await expect(sec.locator('[data-star]')).toHaveAttribute('aria-pressed', 'true');
    const st = await page.evaluate(() => ({ stars: JSON.parse(localStorage.getItem('tanot:law:stars')), cards: JSON.parse(localStorage.getItem('tanot:law:cards')) }));
    expect(Object.keys(st.stars)).toEqual(['lawyer:52']);
    expect(st.cards.map((c) => c.id)).toEqual(['st-lawyer-52-a', 'st-lawyer-52-b', 'st-lawyer-52-c']);
    await expect(page.locator('#stMemo')).toHaveText('ติดดาว 1 · การ์ด 3');
    await expect(page.locator('#stReviewLbl')).toHaveText('1');
    await expect(page.locator('#stReviewBtn')).toHaveAttribute('aria-label', 'ทบทวน 1 ใบ');

    await page.click('#stStarOnly');
    await expect(page.locator('.st-sec')).toHaveCount(1);
    await page.click('#stPlayStars');
    await expect(page.locator('#clStTtsControls')).toBeVisible();
    expect((await page.evaluate(() => window.__spoken)).join('')).toContain('ทนายความ');
    await page.click('#clStTtsStopBtn');
    await expect(page.locator('#clStTtsControls')).toBeHidden();

    // ติดดาวซ้ำหลังทบทวนแล้ว → ไม่ล้าง FSRS · เอาดาวออกต้องยืนยัน
    await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem('tanot:law:cards'));
      a[0] = { ...a[0], reps: 2, stability: 5 };
      localStorage.setItem('tanot:law:cards', JSON.stringify(a));
    });
    await sec.locator('[data-star]').click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.locator('dialog[open] .btn.danger').click();
    await expect(page.locator('#stList .empty')).toBeVisible();
    expect(await page.evaluate(() => [localStorage.getItem('tanot:law:stars'), localStorage.getItem('tanot:law:cards')])).toEqual(['{}', '[]']);
    expect(errors).toEqual([]);
  });

  test('review.html#law: การ์ดมาตรา 3 แบบจากชุดตัวบท · ให้คะแนนเขียน FSRS กลับ · นับใน dueCounts · ชุดหาย = ส่งไปหน้ากฎหมาย', async ({ page }) => {
    const now = Date.now(), t52 = lawyer().s.find((s) => s.n === '52').t;
    const card = (type, extra) => ({ id: 'st-lawyer-52-' + type, kind: 'st', ref: 'lawyer:52', createdAt: now - 9e5, dueAt: now - 1000, ...extra });
    await page.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ome:lang', 'th');
      localStorage.setItem('tanot:law:cards', JSON.stringify(s));
    }, [card('a'), card('c', { dueAt: now + 864e5 }), { id: 'st-ppk-150-a', kind: 'st', ref: 'ppk:150', dueAt: now - 5 }]);
    // จำลองชุดหาย: เอา ppk ออกจาก index.json
    await page.route('**/law-packs/index.json', async (route) => {
      const res = await route.fetch();
      const idx = await res.json();
      delete idx.packs.ppk;
      await route.fulfill({ response: res, json: idx });
    });
    await page.goto('/review.html#law');
    await expect(page.locator('#rvCard .q')).toHaveText('พ.ร.บ.ทนายความ มาตรา 52');
    await expect(page.locator('#rvCard .a')).toHaveText(t52);
    await expect(page.locator('.rv-more a[href="classroom-law.html"]')).toBeVisible(); // ppk ไม่มีชุด
    expect(await page.evaluate(() => LearnCore.dueCounts([]).law)).toBe(2);
    await page.click('#rvCard');
    await page.locator('.rv-rate [data-r="3"]').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:cards')).find((c) => c.id === 'st-lawyer-52-a'));
    expect(saved.reps).toBe(1);
    expect(saved.dueAt).toBeGreaterThan(now);
    expect(await page.evaluate(() => LearnCore.dueCounts([]).law)).toBe(1);
  });
});

test.describe('หน้า: เอกสารเรียน (แถว 9z)', () => {
  // ข้อความสมมุติ ไม่ใช่เนื้อหาจริง — 35 หน้า หน้า 2 ว่าง
  const PAGES = Array.from({ length: 35 }, (_, i) => (i === 1 ? '' : 'ข้อความหน้าที่ ' + (i + 1) + '\nบรรทัดสอง ' + (i + 1)));
  const IDX = {
    v: 1, at: 1, courses: {},
    subjects: [
      { name: 'วิชาก', files: [{ id: 'file000001', src: 'วิชาก/บทที่1.pdf', pages: 35, chars: 900, ocr: [] }, { id: 'file000002', src: 'วิชาก/สั้น.txt', pages: 1, chars: 5, ocr: [] }] },
      { name: '', files: [{ id: 'file000003', src: 'ทั่วไป.docx', pages: 1, chars: 5, ocr: [] }] },
    ],
  };
  // voices = รายชื่อเสียงจำลอง (speechSynthesis ตัวหลอก: speak ไม่จบเอง · จด {text, voice} ใน window.__spoken)
  async function open(page, { lang = 'th', files = true, fail, voices } = {}) {
    await page.addInitScript((s) => {
      localStorage.setItem('ome:lang', s.lang);
      if (s.files) window.TANOT_FILES = { enabled: true };
      if (!s.voices) return;
      window.__spoken = [];
      const vs = s.voices.map((v) => ({ name: v[0], lang: v[1], localService: true, default: false, voiceURI: v[0] }));
      const synth = {
        speaking: false, paused: false, pending: false, onvoiceschanged: null,
        getVoices: () => vs,
        speak(u) { this.speaking = true; window.__spoken.push({ text: u.text, voice: u.voice ? u.voice.name : '' }); },
        cancel() { this.speaking = false; }, pause() { this.paused = true; }, resume() { this.paused = false; },
        addEventListener() {}, removeEventListener() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; this.voice = null; this.rate = 1; this.lang = ''; };
    }, { lang, files, voices });
    await page.route('**/api/files**', (route) => {
      const u = new URL(route.request().url());
      if (u.searchParams.get('latest') === 'index') return route.fulfill({ json: { id: 'index00001' } });
      const id = u.searchParams.get('id');
      if (id === 'index00001') return route.fulfill({ json: IDX });
      if (id === fail) return route.fulfill({ status: 500, body: 'x' });
      if (id === 'file000001') return route.fulfill({ body: PAGES.join('\f'), contentType: 'text/plain; charset=utf-8' });
      return route.fulfill({ body: 'สั้น ' + id, contentType: 'text/plain; charset=utf-8' });
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/classroom-law.html#docs');
    return errors;
  }

  test('เลือกวิชา → ไฟล์ → ข้อความครบทุกหน้า · แสดงต่อ · หน้าว่าง · เปลี่ยนวิชา', async ({ page }) => {
    const errors = await open(page);
    await expect(page.locator('#ldSubj option')).toHaveText(['วิชาก (2)', 'ทั่วไป (1)']);
    await expect(page.locator('#ldFile option')).toHaveText(['เลือกไฟล์', 'บทที่1.pdf · 35 หน้า', 'สั้น.txt · 1 หน้า']);
    await page.selectOption('#ldFile', 'file000001');
    await expect(page.locator('.ld-page')).toHaveCount(30);
    await expect(page.locator('#ldp-1 .sub-head')).toHaveText('หน้า 1');
    await expect(page.locator('#ldp-1 .ld-t')).toHaveText('ข้อความหน้าที่ 1\nบรรทัดสอง 1');
    await expect(page.locator('#ldp-2 .mini')).toHaveText('หน้านี้ไม่มีข้อความ');
    await expect(page.locator('#ldMore')).toHaveText('แสดงต่อ (เหลือ 5 หน้า)');
    await page.click('#ldMore');
    await expect(page.locator('.ld-page')).toHaveCount(35);
    await expect(page.locator('#ldMore')).toBeHidden();
    // ห้ามย่อ: ทุกหน้าที่มีข้อความแสดงครบเท่าต้นฉบับ
    expect(await page.locator('.ld-t').allTextContents()).toEqual(PAGES.filter(Boolean));

    await page.selectOption('#ldSubj', '1');
    await expect(page.locator('.ld-page')).toHaveCount(0);
    await expect(page.locator('#ldFile option')).toHaveText(['เลือกไฟล์', 'ทั่วไป.docx · 1 หน้า']);
    await expect(page.locator('#ldSubj option').nth(1)).toHaveText('ทั่วไป (1)');
    await page.selectOption('#ldFile', 'file000003');
    await expect(page.locator('#ldp-1 .ld-t')).toHaveText('สั้น file000003');
    expect(errors).toEqual([]);
  });

  test('เปิดไฟล์ไม่สำเร็จ = ข้อความ ไม่มีหน้า', async ({ page }) => {
    const errors = await open(page, { fail: 'file000002' });
    await page.selectOption('#ldFile', 'file000002');
    await expect(page.locator('#ldStatus')).toHaveText('เปิดไฟล์นี้ไม่สำเร็จ');
    await expect(page.locator('.ld-page')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('ไม่ใช่ pages.dev = ข้อความปิด ไม่มีคำขอ', async ({ page }) => {
    const reqs = [];
    page.on('request', (r) => { if (r.url().includes('/api/files')) reqs.push(r.url()); });
    await open(page, { files: false });
    await expect(page.locator('#ldStatus')).toHaveText('เนื้อหาวิชานี้เปิดได้บนเว็บหลังเข้าสู่ระบบ');
    await expect(page.locator('#ldSubj')).toBeDisabled();
    expect(reqs).toEqual([]);
  });

  test('ภาษาอังกฤษ: ป้าย/ตัวเลือก/หัวหน้า · ชื่อวิชาและข้อความไม่แปล', async ({ page }) => {
    await open(page, { lang: 'en' });
    await expect(page.locator('#ldSubj option')).toHaveText(['วิชาก (2)', 'General (1)']);
    await page.selectOption('#ldFile', 'file000001');
    await expect(page.locator('#ldp-1 .sub-head')).toHaveText('Page 1');
    await expect(page.locator('#ldp-2 .mini')).toHaveText('No text on this page');
    await expect(page.locator('#ldMore')).toHaveText('Show more (5 pages left)');
    await expect(page.locator('#ldFile option').first()).toHaveText('Choose a file');
    await expect(page.locator('a[data-view="docs"]').first()).toHaveText('Study files');
  });

  const VOICES = [
    ['Microsoft Premwadee Online (Natural) - Thai (Thailand)', 'th-TH'],
    ['Microsoft Niwat Online (Natural) - Thai (Thailand)', 'th-TH'],
    ['Microsoft Aria Online (Natural) - English (United States)', 'en-US'],
    ['Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'],
    ['Google español', 'es-ES'],
  ];

  test('แถบอ่าน: ขนาดตัวอักษร · ไปหน้า · กลับมาอ่านต่อหลังโหลดใหม่', async ({ page }) => {
    const errors = await open(page);
    await expect(page.locator('#ldBar')).toBeHidden();
    await page.selectOption('#ldFile', 'file000001');
    await expect(page.locator('#ldBar')).toBeVisible();
    await expect(page.locator('#ldPage option')).toHaveCount(35);
    const fs = () => page.locator('#ldText').evaluate((el) => el.style.getPropertyValue('--ld-fs'));
    await page.click('[data-ldfs="1"]');
    expect(await fs()).toBe('19px');
    for (let i = 0; i < 4; i++) await page.locator('[data-ldfs="1"]').click({ force: true });
    expect(await fs()).toBe('24px');
    await expect(page.locator('[data-ldfs="1"]')).toBeDisabled();
    // ไปหน้า 33 (เกินที่แสดงอยู่ 30 หน้า → แสดงเพิ่มให้)
    await page.selectOption('#ldPage', '33');
    await expect(page.locator('#ldp-33')).toBeInViewport();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('tanot:law:ui') || '{}').docs || {}).page === 33);
    await page.reload();
    await expect(page.locator('#ldFile')).toHaveValue('file000001');
    await expect(page.locator('#ldPage')).toHaveValue('33');
    await expect(page.locator('#ldp-33')).toBeInViewport();
    expect(await fs()).toBe('24px');
    expect(errors).toEqual([]);
  });

  test('เสียงอ่าน: เลือกได้เฉพาะเสียงไทย ชื่อสั้น · ฟังจากหน้านี้ ไฮไลต์หน้า · หยุด · อังกฤษล้วนใช้เสียงอังกฤษ', async ({ page }) => {
    const errors = await open(page, { voices: VOICES });
    await page.selectOption('#ldFile', 'file000001');
    await expect(page.locator('#ldVoice option')).toHaveText(['Premwadee', 'Niwat']);
    await expect(page.locator('#ldVoice')).toBeVisible();
    await page.selectOption('#ldVoice', 'Microsoft Niwat Online (Natural) - Thai (Thailand)');
    await page.click('#ldp-3 [data-ldplay]');
    await expect(page.locator('#ldTtsControls')).toBeVisible();
    await expect(page.locator('.ld-page.now')).toHaveAttribute('data-p', '3');
    const spoken = await page.evaluate(() => window.__spoken);
    expect(spoken[0].text).toContain('ข้อความหน้าที่ 3');
    expect(spoken[0].voice).toBe('Microsoft Niwat Online (Natural) - Thai (Thailand)');
    await page.click('#ldTtsNext');
    await expect(page.locator('.ld-page.now')).toHaveAttribute('data-p', '4');
    await page.click('#ldTtsStopBtn');
    await expect(page.locator('#ldTtsControls')).toBeHidden();
    await expect(page.locator('.ld-page.now')).toHaveCount(0);
    // ไม่มีเสียงไทยรายการเดียวพอ = ไม่ต้องเลือก (ซ่อน) · ข้อความอังกฤษล้วน = เสียงอังกฤษ
    await page.route('**/api/files?id=file000003*', (r) => r.fulfill({ body: 'Contract law basics', contentType: 'text/plain; charset=utf-8' }));
    await page.selectOption('#ldSubj', '1');
    await page.selectOption('#ldFile', 'file000003');
    await page.click('#ldPlay');
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toEqual({ text: 'Contract law basics', voice: 'Microsoft Aria Online (Natural) - English (United States)' });
    expect(errors).toEqual([]);
  });

  test('เสียงอ่าน: เครื่องไม่มีเสียงไทย = บอก ไม่มีตัวเลือกเสียง', async ({ page }) => {
    await open(page, { voices: VOICES.slice(2) });
    await page.selectOption('#ldFile', 'file000001');
    await expect(page.locator('#ldStatus')).toHaveText('เครื่องนี้ไม่มีเสียงอ่านภาษาไทย');
    await expect(page.locator('#ldVoice')).toBeHidden();
    await expect(page.locator('#ldPlay')).toBeVisible();
  });
});

test.describe('หน้า: บทเรียนตามหัวข้อ (ด่าน A)', () => {
  // ข้อความสมมุติ ไม่ใช่เนื้อหาจริง · วิชาข มีบทเรียน 2 ไฟล์ · วิชาก มีแต่ข้อความรายหน้า (ไม่ขึ้นในแถบบทเรียน)
  const K1 = '0123456789abcdef', K2 = 'fedcba9876543210';
  const LES1 = { v: 1, pn: {}, chapters: [
    { t: '', topics: [{ id: 't0', t: '', p: 1, paras: [{ t: 'คำนำสมมุติ', p: 1 }] }] },
    { t: 'บทที่ 1 หลักทั่วไป', topics: [
      { id: 't1', t: '1.1 ความหมาย', p: 2, paras: [{ t: 'ย่อหน้าแรกของหัวข้อ', p: 2 }, { t: 'ย่อหน้าที่สอง', p: 3 }] },
      { id: 't1-c1', t: '', p: 3, c: 1, paras: [{ t: 'ส่วนต่อของหัวข้อ', p: 3 }] },
    ] },
  ] };
  const LES2 = { v: 1, pn: {}, chapters: [{ t: 'บทที่ 2 คดี', topics: [{ id: 'a1', t: 'การฟ้อง', p: 1, paras: [{ t: 'ข้อความไฟล์สอง', p: 1 }] }] }] };
  const OUT = { v: 1, subject: 'วิชาข', files: [
    { id: 'lesson0001', k: K1, text: 'text000001', src: 'วิชาข/เล่ม1.pdf', ch: [{ t: '', tp: [['t0', '', 1, 0]] }, { t: 'บทที่ 1 หลักทั่วไป', tp: [['t1', '1.1 ความหมาย', 2, 0], ['t1-c1', '', 3, 1]] }] },
    { id: 'lesson0002', k: K2, text: 'text000002', src: 'วิชาข/เล่ม2.pdf', ch: [{ t: 'บทที่ 2 คดี', tp: [['a1', 'การฟ้อง', 1, 0]] }] },
  ] };
  const IDX = { v: 1, at: 1, courses: {}, subjects: [
    { name: 'วิชาก', files: [{ id: 'file000001', src: 'วิชาก/ก.pdf', pages: 1, chars: 5, ocr: [] }] },
    { name: 'วิชาข', outline: 'outline001', files: [
      { id: 'text000001', src: 'วิชาข/เล่ม1.pdf', pages: 3, chars: 50, ocr: [] },
      { id: 'text000002', src: 'วิชาข/เล่ม2.pdf', pages: 1, chars: 20, ocr: [] }] },
  ] };
  async function open(page, { lang = 'th', idx = IDX, fig, voices } = {}) {
    await page.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ome:lang', s.lang);
      if (s.fig) localStorage.setItem('tanot:law:figures', JSON.stringify(s.fig));
    }, { lang, fig });
    await page.addInitScript((s) => {
      window.TANOT_FILES = { enabled: true };
      if (!s.voices) return;
      window.__spoken = [];
      const vs = s.voices.map((v) => ({ name: v[0], lang: v[1], localService: true, default: false, voiceURI: v[0] }));
      const synth = {
        speaking: false, paused: false, pending: false, onvoiceschanged: null, getVoices: () => vs,
        speak(u) { this.speaking = true; window.__spoken.push(u.text); },
        cancel() { this.speaking = false; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; this.voice = null; this.rate = 1; this.lang = ''; };
    }, { voices });
    await page.route('**/api/files**', (route) => {
      const u = new URL(route.request().url());
      if (u.searchParams.get('latest') === 'index') return route.fulfill({ json: { id: 'index00001' } });
      const id = u.searchParams.get('id');
      const body = { index00001: idx, outline001: OUT, lesson0001: LES1, lesson0002: LES2 }[id];
      if (body) return route.fulfill({ json: body });
      if (id === 'text000001') return route.fulfill({ body: 'หน้าหนึ่ง\fหน้าสอง\fหน้าสาม', contentType: 'text/plain; charset=utf-8' });
      return route.fulfill({ status: 404, body: '' });
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/classroom-law.html#lessons');
    return errors;
  }

  // เปิดหัวข้อจากลิ้นชักสารบัญ
  async function pick(page, fileTopic) {
    await tool(page, 'lrToc');
    const f = fileTopic.split('|')[0];
    const det = page.locator(`details.ls-file[data-lsfile="${f}"]`);
    if (!(await det.evaluate((d) => d.open))) await det.locator('summary').click();
    await page.click(`[data-lstp="${fileTopic}"]`);
    await expect(page.locator('#lrTocDlg')).not.toBeVisible();
  }

  test('โหมดอ่านเต็มจอ: สารบัญเฉพาะวิชาที่มีบทเรียน · ข้อความครบทุกย่อหน้า · ถัดไปข้ามไฟล์ + อ่านแล้ว · จำตำแหน่ง · ดูต้นฉบับ', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const errors = await open(page);
    await expect(page.locator('#viewLessons')).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/lr-on/);
    await expect(page.locator('#lsTitle')).toHaveText('หน้า 1');
    await expect(page.locator('#lrName')).toHaveText('หน้า 1');
    await tool(page, 'lrToc');
    await expect(page.locator('.ls-subj')).toHaveText(['วิชาข']);
    await expect(page.locator('.ls-tp.on')).toHaveText('หน้า 1');
    await page.locator('.ls-tp', { hasText: '1.1 ความหมาย' }).first().click();
    await expect(page.locator('#lsCrumb')).toHaveText('เล่ม1.pdf · บทที่ 1 หลักทั่วไป');
    await expect(page.locator('.ls-p')).toHaveText(['ย่อหน้าแรกของหัวข้อ', 'ย่อหน้าที่สอง']);
    await expect(page.locator('.ls-pg')).toHaveText(['หน้า 2', 'หน้า 3']);
    await expect(page.locator('#lrPct')).toHaveText(/^หัวข้อ \d\/\d$/);
    await page.click('#lsNext');
    await expect(page.locator('#lsTitle')).toHaveText('1.1 ความหมาย (ต่อ)');
    await page.click('#lsNext');
    await expect(page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await expect(page.locator('.ls-p')).toHaveText(['ข้อความไฟล์สอง']);
    await expect(page.locator('#lsNext')).toBeDisabled();
    await expect(page.locator('#lrPct')).toHaveText(/^หัวข้อ (\d)\/\1$/); // หัวข้อสุดท้าย
    // กดถัดไป = หัวข้อที่ผ่านมาอ่านแล้ว (คีย์เดิม tanot:barprep:lessonread วิชา ls:<ชื่อ>)
    const read = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:barprep:lessonread'))['ls:วิชาข']);
    expect(read).toEqual({ [K1 + '|t1']: 1, [K1 + '|t1-c1']: 1 });
    await tool(page, 'lrToc');
    await expect(page.locator('[data-lstp="lesson0001|t1"] .sr-only')).toHaveText('อ่านแล้ว');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('tanot:law:ui') || '{}').lessons || {}).topic === 'a1');
    await page.reload();
    await expect(page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await page.click('#lsPrev');
    await expect(page.locator('#lsTitle')).toHaveText('1.1 ความหมาย (ต่อ)');
    await expect(page.locator('#lsSource')).toHaveText('ดูต้นฉบับ หน้า 3');
    await page.click('#lsSource');
    await expect(page).toHaveURL(/#docs$/);
    await expect(page.locator('#viewLessons')).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/lr-on/);
    await expect(page.locator('#ldFile')).toHaveValue('text000001');
    await expect(page.locator('#ldp-3 .ld-t')).toHaveText('หน้าสาม');
    expect(errors).toEqual([]);
  });

  test('มือถือ 390: เนื้อหาอยู่ในจอแรก · สารบัญ (ลิ้นชัก) วิชา → ไฟล์ → หัวข้อ · ค้นหัวข้อ · แตะเนื้อหาซ่อนแถบ · กลับ · ไม่ล้นจอ', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await open(page);
    await page.goto('/classroom-law.html#dashboard');
    await expect(page.locator('#viewHome')).toBeVisible(); // รอ hashchange แรกทำงานก่อนเปลี่ยนหน้าอีกครั้ง
    await page.goto('/classroom-law.html#lessons');
    await expect(page.locator('#lsSubj')).toHaveCount(0);
    await expect(page.locator('.ls-p').first()).toBeVisible();
    expect((await page.locator('.ls-p').first().boundingBox()).y).toBeLessThan(300);
    await tool(page, 'lrToc');
    await expect(page.locator('.ls-file > summary')).toHaveText([/เล่ม1\.pdf/, /เล่ม2\.pdf/]);
    await expect(page.locator('.ls-ch')).toHaveText(['บทที่ 1 หลักทั่วไป']);
    await page.keyboard.press('Escape');
    await pick(page, 'lesson0001|t1');
    await expect(page.locator('.ls-p').first()).toHaveText('ย่อหน้าแรกของหัวข้อ');
    // ค้น: ชื่อหัวข้อทุกไฟล์ + ข้อความของไฟล์ที่เปิดอยู่
    await expect(page.locator('#lrFind')).toBeHidden(); // มือถือ: ช่องค้นอยู่ในสารบัญ
    await tool(page, 'lrToc');
    await page.fill('#lrQ', 'ฟ้อง');
    await expect(page.locator('#lsTree .ls-tp')).toHaveText(['การฟ้อง']);
    await page.fill('#lrQ', 'ส่วนต่อ');
    await expect(page.locator('#lsTree .ls-tp')).toContainText(['1.1 ความหมาย (ต่อ)']);
    await page.fill('#lrQ', 'การฟ้อง');
    await page.click('[data-lstp="lesson0002|a1"]');
    await expect(page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await page.locator('.ls-p').first().click();
    await expect(page.locator('#viewLessons')).toHaveClass(/lr-hide/);
    await page.locator('.ls-p').first().click();
    await expect(page.locator('#viewLessons')).not.toHaveClass(/lr-hide/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.click('#lrBack');
    await expect(page).toHaveURL(/#dashboard$/);
    await expect(page.locator('#viewLessons')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('รูปประกอบรายหัวข้อ: ยังไม่ผูก = ปุ่มเลือก · ผูกแล้ว = รูป · แผง Aa จำค่า', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const fig = { ['ls-' + K1 + '|tt1']: { id: 'img0000001', name: 'a.png', mime: 'image/png' } };
    const errors = await open(page, { fig });
    await expect(page.locator('#lsFig [data-figpick]')).toHaveAttribute('data-figpick', 'tt0');
    await pick(page, 'lesson0001|t1');
    await expect(page.locator('#lsFig img')).toHaveAttribute('src', /img0000001/);
    const css = (n) => page.locator('#lsText').evaluate((el, n) => el.style.getPropertyValue(n), n);
    expect(await css('--ld-fs')).toBe('17px');
    await tool(page, 'lrAa');
    await expect(page.locator('#lrFsVal')).toHaveText('17');
    await page.click('[data-lsfs="1"]');
    await page.click('[data-lrlh="2"]');
    await page.click('[data-lrw="0"]');
    expect(await css('--ld-fs')).toBe('19px');
    expect(await css('--lr-lh')).toBe('2.15');
    await expect(page.locator('[data-lrw="0"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ui')).read)).toEqual({ fs: 3, lh: 2, w: 0 });
    await page.reload();
    expect(await css('--ld-fs')).toBe('19px');
    expect(await page.locator('#viewLessons').evaluate((el) => el.style.getPropertyValue('--lr-w'))).toBe('34em');
    expect(errors).toEqual([]);
  });

  test('ฟัง: อ่านทีละย่อหน้า ไฮไลต์ · หยุด', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await open(page, { voices: [['Microsoft Premwadee Online (Natural) - Thai (Thailand)', 'th-TH']] });
    await pick(page, 'lesson0001|t1');
    await expect(page.locator('#lsTitle')).toHaveText('1.1 ความหมาย');
    await page.click('#lsPlay');
    await expect(page.locator('#lsTtsControls')).toBeVisible();
    await expect(page.locator('.ls-p.now')).toHaveText('ย่อหน้าแรกของหัวข้อ');
    expect((await page.evaluate(() => window.__spoken)).join('')).toContain('ย่อหน้าแรกของหัวข้อ');
    await page.click('#lsTtsNext');
    await expect(page.locator('.ls-p.now')).toHaveText('ย่อหน้าที่สอง');
    await page.click('#lsTtsStopBtn');
    await expect(page.locator('.ls-p.now')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('ไม่มีวิชาที่มีบทเรียน = ข้อความ', async ({ page }) => {
    await open(page, { idx: { ...IDX, subjects: [IDX.subjects[0]] } });
    await expect(page.locator('#lsStatus')).toHaveText('ยังไม่มีบทเรียนในพื้นที่ส่วนตัว');
    await expect(page.locator('#lsBody')).toBeHidden();
  });

  test('ภาษาอังกฤษ: ป้ายแปล · ชื่อวิชา/ข้อความไม่แปล', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    await open(page, { lang: 'en' });
    await expect(page.locator('a[data-view="home"]').first()).toHaveText('My subjects');
    await expect(page.locator('#lsTitle')).toHaveText('Page 1');
    await expect(page.locator('#lsNext')).toHaveText('Next topic');
    await expect(page.locator('#lsSource')).toHaveText('Source, page 1');
    await expect(page.locator('#lrToc')).toHaveAttribute('aria-label', 'Contents');
    await expect(page.locator('.ls-subj')).toHaveText(['วิชาข']);
    await expect(page.locator('.ls-p')).toHaveText(['คำนำสมมุติ']);
  });
});

// ── แถว 9g4: หน้าแรก "วิชาของฉัน" + แท็บรายวิชา + hash เก่าพาไปที่ใหม่ ─────────────────────────────────
test.describe('หน้า: วิชาของฉัน + แท็บรายวิชา (9g4)', () => {
  const idx = { v: 1, at: '2026-12-03T00:00:00Z', courses: { nitikam: { summary: 'crsN0001' }, vipaeng: { summary: 'crsV0001' } }, subjects: [] };
  const mk = (sid, exam) => ({ v: 1, subject: sid, kind: 'summary', topics: {}, drill: [], exam: exam ? [{ topic: 1, q: 'คำถาม ' + sid, a: 'คำตอบ' }] : [],
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'ข้อความหนึ่ง' }, { title: 'บทที่ 2', md: 'ข้อความสอง' }] } });
  async function open(page, ls) {
    const files = { idx00001: idx, crsN0001: mk('nitikam', false), crsV0001: mk('vipaeng', true) };
    await page.route('**/api/files**', (r) => {
      const u = new URL(r.request().url());
      if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
      const f = files[u.searchParams.get('id')];
      return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
    });
    await page.addInitScript((s) => {
      window.TANOT_FILES = { enabled: true };
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ome:lang', 'th');
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    }, ls || {});
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/classroom-law.html');
    return errors;
  }

  test('หน้าแรก: ค้น + ถึงกำหนด + การ์ดต่อวิชา (แถบอ่านแล้ว · อ่านต่อ) · เมนูข้าง 4 รายการ', async ({ page }) => {
    const errors = await open(page, {
      'tanot:barprep:lessonread': { nitikam: { 'บทที่ 1': 1 } },
      'tanot:law:pos': { nitikam: { part: 'บทที่ 2', frac: 0, label: 'บทที่ 2', at: Date.now() - 1000 } }
    });
    await expect(page.locator('#viewHome')).toBeVisible();
    await expect(page.locator('#clRefSearch')).toBeVisible();
    expect(await page.locator('#clHbPanel .clhb-list a').evaluateAll((a) => a.map((x) => x.getAttribute('href')))).toEqual(['#home', 'review.html#law', '#docs', '#settings']);
    await expect(page.locator('#clSubjectNav, #viewDashboard, #clStatRow')).toHaveCount(0);
    await expect(page.locator('[data-due]')).toHaveCount(0);
    await expect(page.locator('.cl-subj')).toHaveCount(9); // + วิชาพยาน (แถว 9g6) + วิ.อาญา (แถว 9g7) + ภาษาอังกฤษกฎหมาย (แถว 9g11) + ว่าความ (แถว 9g12) + ล้มละลาย (แถว 9g9)
    const n = page.locator('.cl-subj[data-sid="nitikam"]');
    await expect(n.locator('.v')).toHaveText('1/2');
    const now = page.locator('#clNow [data-cont]');
    await expect(now).toHaveAttribute('aria-label', /^อ่านต่อ · .*บทที่ 2/);
    await expect(now.locator('b')).toHaveText('บทที่ 2');
    await expect(now.locator('.go')).toBeVisible();
    await expect(page.locator('.cl-subj[data-sid="vipaeng"] .v')).toHaveText(/^0\//);
    await expect(page.locator('#clSubjGrid details .cl-subj[data-sid="lawyer474"] a')).toHaveCount(1); // ไม่มีเนื้อหา = พับท้ายกล่อง ยังเปิดได้
    await expect(page.locator('.cl-subj[data-sid="tanai"]')).toContainText('วิชาทนาย');
    await expect(page.locator('.cl-subj[data-sid="phayan"]')).toContainText('พยาน');
    await expect(page.locator('.cl-subj[data-sid="viaya"]')).toContainText('วิ.อาญา');
    await expect(page.locator('.cl-subj[data-sid="english"]')).toContainText('ภาษาอังกฤษกฎหมาย');
    await expect(page.locator('.cl-subj[data-sid="wakwam"]')).toContainText('ว่าความ');
    await now.click();
    await expect(page).toHaveURL(/#course-nitikam$/);
    await expect(page.locator('#viewLessons')).toBeVisible();
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
    expect(errors).toEqual([]);
  });

  test('แท็บรายวิชา: ซ่อนแท็บที่ไม่มีข้อมูล · สลับแท็บ · hash เก่าพาไปที่ใหม่', async ({ page }) => {
    const errors = await open(page, { 'tanot:law:ui': { pack: 'lawyer' } });
    const tabs = page.locator('#clSubjTabs .tab');
    await page.goto('/classroom-law.html#course-nitikam/exam'); // ไม่มีข้อสอบ = มีแค่ฝึกเขียน
    await expect(tabs).toHaveText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
    await expect(page.locator('#clExSeg button:visible')).toHaveCount(1);
    await exm(page, 'write');
    await expect(page.locator('#clWrCard')).toBeVisible();
    await page.goto('/classroom-law.html#course-nitikam');
    await expect(page.locator('#clSubjTabs .tab.on')).toHaveText('บทเรียน');
    await expect(page.locator('#clLessonCard')).toBeVisible();
    await expect(page.locator('#clNoteCard')).toBeHidden();
    await page.goto('/classroom-law.html#course-vipaeng/exam');
    await expect(tabs).toHaveText(['บทเรียน', 'ตัวบท', 'ข้อสอบ', 'โน้ต']);
    await expect(page.locator('#clSubjTabs .tab.on')).toHaveText('ข้อสอบ');
    await expect(page.locator('#clExSeg')).toBeVisible();
    await expect(page.locator('#clLessonCard')).toBeHidden();
    await tabs.filter({ hasText: 'โน้ต' }).click();
    await expect(page).toHaveURL(/#course-vipaeng\/notes$/);
    await expect(page.locator('#clNoteCard')).toBeVisible();
    await expect(page.locator('#bpNoteSubj')).toHaveValue('วิ.แพ่ง');
    await tabs.filter({ hasText: 'ตัวบท' }).click();
    await expect(page.locator('#viewStatutes')).toBeVisible();
    await expect(page.locator('#stPack')).toHaveValue('pvp'); // ชุดของวิชา
    // hash เก่า
    await page.goto('/classroom-law.html#statutes');
    await expect(page).toHaveURL(/#course-(lawyer474|vipaeng|nitikam)\/statutes$/);
    await expect(page.locator('#viewStatutes')).toBeVisible();
    for (const h of ['#goals', '#tools']) {
      await page.goto('/classroom-law.html' + h);
      await expect(page.locator('#viewSettings')).toBeVisible();
      await expect(page.locator('#clProfile')).toBeVisible();
      await expect(page.locator('#bpCleanNotesBtn')).toBeVisible();
    }
    await page.goto('/classroom-law.html#dashboard');
    await expect(page.locator('#viewHome')).toBeVisible();
    await page.goto('/classroom-law.html#allnotes');
    await expect(page.locator('#clNoteCard')).toBeVisible();
    await expect(page.locator('#clSubjHead')).toBeHidden();
    await page.goto('/classroom-law.html#subject-civil'); // วิชาสอบเดิม: ไม่มีในเมนูแล้ว แต่ hash ยังเปิดได้ (โน้ตเดิม)
    await expect(tabs).toHaveText(['ตัวบท', 'ข้อสอบ', 'โน้ต']);
    await expect(page.locator('#clSubjTabs .tab.on')).toHaveText('โน้ต');
    await expect(page.locator('#bpNoteSubj')).toHaveValue('ป.พ.พ.');
    expect(errors).toEqual([]);
  });
});

// ── เสียงอ่านสองภาษา: แบ่งข้อความเป็นช่วงไทย/อังกฤษ (LawCalc.speechRuns) ─────────────────────────────────
test.describe('LawCalc.speechRuns (known-answer)', () => {
  const R = (s) => L.speechRuns(s).map((r) => r.lang + ':' + r.text);
  test('ไทยล้วน / อังกฤษล้วน / ว่าง', () => {
    expect(R('นิติกรรมคือการกระทำ')).toEqual(['th:นิติกรรมคือการกระทำ']);
    expect(R('Res judicata')).toEqual(['en:Res judicata']);
    expect(R('')).toEqual([]);
    expect(R('  (—)  ')).toEqual([]);
    expect(L.speechRuns(null)).toEqual([]);
  });
  test('สลับภาษา: วงเล็บ/วรรคตอนอยู่ช่วงที่มาก่อน · ตัวเลขตามช่วงที่ติดอยู่', () => {
    expect(R('นิติกรรม (Juristic Act) คือการกระทำ')).toEqual(['th:นิติกรรม (', 'en:Juristic Act)', 'th:คือการกระทำ']);
    expect(R('มาตรา 150 ป.พ.พ.')).toEqual(['th:มาตรา 150 ป.พ.พ.']);
    expect(R('Section 150 บัญญัติว่า')).toEqual(['en:Section 150', 'th:บัญญัติว่า']);
    expect(R('150 Act')).toEqual(['en:150 Act']); // ต้นข้อความที่เป็นกลาง = ช่วงแรกที่มีตัวอักษร
    expect(R('ข้อ A และ B')).toEqual(['th:ข้อ', 'en:A', 'th:และ', 'en:B']);
  });
  test('วิชาภาษาอังกฤษ (แถว 9g11): ย่อหน้าอังกฤษล้วนอ่านด้วยเสียงอังกฤษ · คู่คำศัพท์แยกเสียงตามภาษา', () => {
    expect(R('The Supreme Court is the highest court in the Court of Justice.')).toEqual(['en:The Supreme Court is the highest court in the Court of Justice.']);
    expect(R('Sovereignty → อำนาจอธิปไตย → noun')).toEqual(['en:Sovereignty →', 'th:อำนาจอธิปไตย →', 'en:noun']);
    expect(R('5. Section 5 The Constitution is the Supreme law of the State.')).toEqual(['en:5. Section 5 The Constitution is the Supreme law of the State.']);
  });
  test('ต่อกลับได้ข้อความเดิม (ไม่นับช่องว่างที่ตัดขอบ)', () => {
    const s = 'หลัก Good faith (สุจริต) ตาม ม.5 and 6 แล้ว';
    expect(L.speechRuns(s).map((r) => r.text).join('').replace(/\s/g, '')).toBe(s.replace(/\s/g, ''));
  });
});

test('หน้า: เสียงอ่านสองภาษา — ช่วงไทยใช้เสียงไทย ช่วงอังกฤษใช้เสียงอังกฤษ · เลือกเสียงอังกฤษได้และจำไว้', async ({ page }) => {
  const idx = { v: 1, at: '2026-12-03T00:00:00Z', courses: { nitikam: { summary: 'crsN0001' } }, subjects: [] };
  const crs = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, drill: [], exam: [],
    lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'นิติกรรม (Juristic Act) คือการกระทำ' }] } };
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = { idx00001: idx, crsN0001: crs }[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => {
    window.TANOT_FILES = { enabled: true };
    localStorage.setItem('ome:lang', 'th');
    window.__spoken = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const voices = [{ name: 'Thai A', lang: 'th-TH' }, { name: 'Eng Plain', lang: 'en-US' }, { name: 'Eng Natural', lang: 'en-US' }, { name: 'Fr', lang: 'fr-FR' }];
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices = () => voices;
      window.speechSynthesis.speak = (u) => { window.__spoken.push((u.voice ? u.voice.name : '-') + '|' + u.text); };
      window.speechSynthesis.cancel = () => {};
    }
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html#course-nitikam');
  await page.locator('#clLessonBody [data-lopen]').first().click();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await page.click('#lsPlay');
  await expect.poll(() => page.evaluate(() => window.__spoken)).toEqual(['Thai A|นิติกรรม (', 'Eng Natural|Juristic Act)', 'Thai A|คือการกระทำ']);
  // เลือกเสียงอังกฤษในกล่อง Aa (เฉพาะ en-US/en-GB ไม่มีภาษาอื่น) → จำไว้ ใช้ครั้งถัดไป
  await tool(page, 'lrAa');
  await expect(page.locator('#lsVoiceEn option')).toHaveText(['Eng Natural', 'Eng Plain']);
  await page.selectOption('#lsVoiceEn', 'Eng Plain');
  expect(await page.evaluate(() => localStorage.getItem('tanot:barprep:ttsvoiceen'))).toBe('Eng Plain');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.__spoken = []; });
  await page.click('#lsPlay');
  await expect.poll(() => page.evaluate(() => window.__spoken[1])).toBe('Eng Plain|Juristic Act)');
  expect(errors).toEqual([]);
});
