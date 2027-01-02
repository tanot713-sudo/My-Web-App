// บทเรียนวิศวกรรมสังเคราะห์ (แต่งเอง สั้น ไม่ใช่เนื้อหาจริงใน R2) + ตัวจำลอง /api/files?ns=eng ให้หน้าที่อ่าน eng-content.js
// รูปแบบเดียวกับผลของ tools/eng-content/build.mjs — id ของสาขาและ grounding ตรงกับคีย์ที่ผู้ใช้มีอยู่แล้ว
const zlib = require('zlib');

const q = (n, ans) => ({ q: `คำถามตัวอย่างข้อ ${n}`, options: [`ตัวเลือก ก${n}`, `ตัวเลือก ข${n}`, `ตัวเลือก ค${n}`, `ตัวเลือก ง${n}`], answer: ans });
const topic = (id, title, over) => Object.assign({
  id, title, overview: `ภาพรวมของ${title}`, keyConcepts: [`${title} ประเด็นที่หนึ่ง`, `${title} ประเด็นที่สอง`],
  lesson: `## หัวข้อของ${title}\nเนื้อหา **ตัวหนา** และ \`V = IR\`\n- ข้อหนึ่ง\n- ข้อสอง\n\n## ตัวอย่างคำนวณ\n1. ขั้นแรก\n2. ขั้นต่อไป\n<img src=x onerror="window.__xss=1">`,
  prereqs: [], sims: [], quiz: [q(id + '-0', 1), q(id + '-1', 2), q(id + '-2', 0), q(id + '-3', 3)], labs: [], links: [],
  sources: [{ title: 'ตำราตัวอย่าง', url: 'https://example.org/book', license: 'CC BY 4.0', note: '' }],
}, over);

const PACKS = {
  'eng-foundation': { v: 1, id: 'eng-foundation', topics: [topic('f-calc1', 'แคลคูลัสตัวอย่าง'), topic('f-phys1', 'ฟิสิกส์ตัวอย่าง', { prereqs: ['f-calc1'] })] },
  'electrical-eng': {
    v: 1, id: 'electrical-eng', topics: [topic('electrical-eng', 'วิศวกรรมไฟฟ้า'),
      topic('ee-circuit', 'วงจรตัวอย่าง', {
        prereqs: ['f-phys1'], sims: ['riemann', 'projectile', 'pump-system', 'tensile', 'rlc', 'pid'],
        labs: [{ title: 'วัดแรงดันถ่าน', where: 'home', todo: 'วัดแล้วจดค่า', gear: 'มัลติมิเตอร์', safety: 'ใช้ถ่าน 1.5 V เท่านั้น' }, { title: 'หาค่า g จากลูกตุ้ม', where: 'home', todo: 'จับเวลาแล้ววาดกราฟ', gear: 'เชือก', safety: 'ผูกให้แน่น' }],
        links: [{ title: 'ชุดทดลองวงจร', url: 'https://example.org/sim' }, { title: 'ลิงก์อันตราย', url: 'javascript:alert(1)' }],
      }), topic('ee-power', 'ระบบกำลังตัวอย่าง', { prereqs: ['ee-circuit'] })],
  },
  'civil-eng': { v: 1, id: 'civil-eng', topics: [topic('civil-eng', 'วิศวกรรมโยธา')] },
  'elec-maint': { v: 1, id: 'elec-maint', topics: [topic('grounding', 'ระบบต่อลงดิน', { quiz: [0, 1, 2, 3, 4].map((i) => q('grounding-' + i, i % 4)) })] },
};
const CAT = { 'eng-foundation': 'eng-foundation', 'elec-maint': 'elec-maint' };
const topics = {};
Object.values(PACKS).forEach((p) => p.topics.forEach((t) => { topics[t.id] = { id: t.id, t: t.title, c: CAT[p.id] || (t.id === p.id ? 'engineering' : 'eng-subject'), k: p.id, q: t.quiz.length, p: t.prereqs }; }));
const it = (id, th, y, over) => Object.assign({ id, th, y, kind: 'core', p: [], lesson: null, related: null }, over);
const ref = { program: 'หลักสูตรตัวอย่าง', year: '2565', credits: '140', url: 'https://example.org/curriculum', status: 'ใช้อยู่' };
const INDEX = {
  v: 1, checked: '2026-12-31',
  groups: [{ th: 'พื้นฐาน', ids: ['eng-foundation'] }, { th: 'ไฟฟ้าและโยธา', ids: ['electrical-eng', 'civil-eng'] }, { th: 'งานบำรุงรักษา', ids: ['elec-maint'] }],
  branches: [
    { id: 'eng-foundation', th: 'วิชาฐานร่วม', summary: '', status: '', unit: 'step', ref: null, groups: [], items: [it('calc', 'แคลคูลัสตัวอย่าง', 1, { lesson: 'f-calc1' }), it('phys', 'ฟิสิกส์ตัวอย่าง', 2, { lesson: 'f-phys1', p: ['calc'] })] },
    {
      id: 'electrical-eng', th: 'วิศวกรรมไฟฟ้า', summary: 'สาขาตัวอย่าง', status: 'วิชาชีพควบคุม', unit: 'year', ref, groups: [{ th: 'ความรู้เฉพาะ', items: ['วงจร', 'เครื่องจักร'] }],
      items: [it('calc', 'แคลคูลัสตัวอย่าง', 1, { lesson: 'f-calc1' }), it('phys', 'ฟิสิกส์ตัวอย่าง', 1, { lesson: 'f-phys1', p: ['calc'] }), it('phys-lab', 'ปฏิบัติการฟิสิกส์', 1, { kind: 'lab' }),
        it('circuit', 'วงจรตัวอย่าง', 2, { lesson: 'ee-circuit', p: ['phys'] }), it('power', 'ระบบกำลังตัวอย่าง', 3, { lesson: 'ee-power', p: ['circuit'] }),
        it('ground', 'ระบบดิน', 3, { related: 'grounding' }), it('hv', 'ไฟฟ้าแรงสูง', 4, { kind: 'elective' }), it('proj', 'โครงงาน', 4, { kind: 'project' })],
    },
    { id: 'civil-eng', th: 'วิศวกรรมโยธา', summary: '', status: 'วิชาชีพควบคุม', unit: 'year', ref, groups: [], items: [it('calc', 'แคลคูลัสตัวอย่าง', 1, { lesson: 'f-calc1' }), it('steel', 'โครงสร้างเหล็ก', 3)] },
    { id: 'elec-maint', th: 'บำรุงรักษาระบบไฟฟ้า', summary: '', status: '', unit: '', ref: null, groups: [], items: [it('grounding', 'ระบบต่อลงดิน', 1, { lesson: 'grounding' })] },
  ],
  topics,
};
const BUNDLE = { kind: 'tanot-eng', v: 1, index: INDEX, packs: PACKS };
/** รายการหัวข้อแบบเดียวกับ course-data เดิม: [{subj, id, title, quiz}] */
const LIST = Object.values(PACKS).flatMap((p) => p.topics.map((t) => ({ subj: topics[t.id].c, id: t.id, title: t.title, quiz: t.quiz })));
const quiz = (id) => LIST.find((t) => t.id === id).quiz;

/** เปิดการอ่าน R2 บน localhost + ตอบ /api/files จากเนื้อหาสังเคราะห์ · state.mode: 'ok' | 'none' | 'down' · คืน { state, calls } */
async function mockEng(page, mode) {
  const state = { mode: mode || 'ok', calls: [] };
  await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; });
  // TANOT_FILES เปิดทั้งหน้า → biz-content.js ถามหาชุดของตัวเองด้วย: ตอบว่ายังไม่มี (ใช้ 12 สาขาในหน้า)
  await page.route(/\/api\/files\?ns=business&latest=pack$/, (route) => route.fulfill({ contentType: 'application/json', body: '{}' }));
  const ids = Object.fromEntries(Object.keys(PACKS).map((k) => [k, 'fx-' + k]));
  await page.route(/\/api\/files\?(ns=eng&latest=index|id=[^&]+&eng=1)$/, (route) => {
    const u = new URL(route.request().url()).searchParams;
    state.calls.push(u.get('id') || 'latest');
    if (state.mode === 'down') return route.abort('internetdisconnected');
    if (state.mode === 'none') return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (u.get('latest')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'fx-index' }) });
    const id = u.get('id'), v = id === 'fx-index' ? { ...INDEX, packs: ids } : PACKS[id.slice(3)];
    return route.fulfill({ contentType: 'application/gzip', body: zlib.gzipSync(JSON.stringify(v)) });
  });
  return { state };
}
module.exports = { BUNDLE, INDEX, PACKS, LIST, quiz, mockEng };
