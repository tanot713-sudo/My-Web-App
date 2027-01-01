// @ts-check
// หน้าเรียนกฎหมาย: เครื่องมือรอบบทเรียน (โน้ต · เส้นทางอาชีพ · ฝึกเขียน · ค้น · อ่านแล้ว · แผนภูมิ · ตั้งค่า)
// เนื้อหาวิชาในเทสต์แต่งขึ้นเอง ส่งผ่าน /api/files จำลอง
const { test, expect } = require('@playwright/test');
const { exm, tool } = require('./law-ui.js');
const path = require('path');
const L = require(path.join(__dirname, '..', 'law-calc.js'));

const LONG = Array.from({ length: 90 }, (_, i) => 'ย่อหน้าที่ ' + (i + 1) + ' ข้อความทดสอบยาวพอให้เต็มบรรทัดของหน้าอ่านบนจอมือถือและจอกว้าง').join('\n\n');
const FIGS = { t1: { w: 400, h: 200, p: [['M2 2L398 2L398 198L2 198Z', 's', 'k', 6], ['M2 100L398 100', '', 'l', 0.75]], r: [[10, 50, 16, 0, 60, 'ช่อง']] } };
const COURSE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, drill: [], figs: { 'tb-1': FIGS.t1 },
  write: [{ id: 'w1', group: 'ข้อสอบ', title: 'โจทย์เขียน 1', facts: 'ข้อเท็จจริงของโจทย์', tasks: [{ title: 'ตัวอย่างคำตอบ', answer: 'ธงคำตอบหนึ่ง' }, { title: 'ร่างคำฟ้อง', answer: 'ธงคำตอบสอง' }] }],
  exam: Array.from({ length: 12 }, (_, i) => ({ q: 'โจทย์ข้อ ' + (i + 1) + (i === 9 ? ' นายดำทำนิติกรรมต้องห้าม มาตรา ๑๕๐ คำเฉพาะโจทย์สิบ' : ' นายแดงขายที่ดินให้นายขาวโดยไม่ได้จดทะเบียนต่อพนักงานเจ้าหน้าที่ตามที่กฎหมายกำหนดไว้'), a: 'ธงคำตอบ' })),
  lesson: { groups: [], parts: [
    { title: 'บทที่ 1', md: 'ผู้มีสทิธิ ตาม ม.150\n@image tb-1 | ผัง\n@endimage\n\n' + LONG },
    { title: 'บทที่ 2', md: 'กล่าวถึง มาตรา 1505 และ ==สทิธิพิเศษ== ของคู่สัญญา' },
    { title: 'บทที่ 3', md: 'มาตรา ๑๕๐ อีกครั้ง\n\n' + LONG }] } };
const COURSE2 = { v: 1, subject: 'vipaeng', kind: 'summary', topics: {}, drill: [], exam: [], lesson: { groups: [], parts: [{ title: 'วิแพ่ง 1', md: 'ข้อความวิแพ่ง' }] } };
const IDX = { v: 1, at: '2026-12-03T00:00:00Z', courses: { nitikam: { summary: 'crs00001' }, vipaeng: { summary: 'crs00002' } }, subjects: [] };

async function open(page, hash, seed, opt) {
  const o = Object.assign({ lang: 'th' }, opt);
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (o.fail && o.fail.on) return r.fulfill({ status: 500, body: '' });
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ json: { id: 'idx00001' } });
    const f = { idx00001: o.idx || IDX, crs00001: o.course || COURSE, crs00002: COURSE2 }[u.searchParams.get('id')];
    return f ? r.fulfill({ json: f }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(([s, lang]) => {
    window.TANOT_FILES = { enabled: true };
    window.__spoken = [];
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', lang);
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, [seed || {}, o.lang]);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html' + (hash || ''));
  await page.evaluate(() => window.__barprep.notesReady);
  return errors;
}
const ls = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), k);
const ready = (page) => page.waitForSelector('#clLessonBody [data-lopen]', { state: 'attached' });
const openPart = async (page, i) => { await page.locator('#clLessonBody .lt-list [data-lopen]').nth(i).click(); await expect(page.locator('#lsBody')).toBeVisible(); };
const FIX = { 'tanot:law:fix': [{ v: 1, id: 'fx-seed001', sid: 'nitikam', part: '', from: 'สทิธิ', to: 'สิทธิ', createdAt: 1 }] };

test.describe('law-calc: เลขมาตราที่พิมพ์ค้น', () => {
  test('matcher: ทุกรูปแบบของเลขมาตราได้ผลเดียวกัน · ตรงทั้งเลข', () => {
    const txt = ['ตาม ม.150', 'มาตรา ๑๕๐ วรรคสอง', 'มาตรา 149, 150 และ 151', 'Section 150 applies', 'มาตรา 1505', 'มาตรา 150/1', 'มาตรา 150 ทวิ', 'เงิน 150,000 บาท', 'laws. 150'];
    for (const q of ['ม.150', 'ม. 150', 'มาตรา 150', 'มาตรา ๑๕๐', 's.150', 'S. 150', 'section 150']) {
      const m = L.matcher(q);
      expect(txt.map((t) => !!m(t)), q).toEqual([true, true, true, true, false, false, false, false, false]);
    }
    expect(L.matcher('ม.150')('ตาม ม.150')).toEqual({ at: 4, len: 5 });
    expect(txt.map((t) => !!L.matcher('150')(t))).toEqual([true, true, true, true, false, false, false, false, true]);
    expect(L.matcher('1234/2550')('ฎีกา 1234/2550')).toEqual({ at: 5, len: 9 });
    expect(L.matcher('1234')('ฎีกา 1234/2550')).toEqual({ at: 5, len: 4 });
    expect(L.matcher('โมฆะ  กรรม')('เป็น โมฆะ กรรม')).toEqual({ at: 5, len: 9 });
    expect(L.matcher('  ')).toBe(null);
  });
  test('searchPack: 15 ไม่ได้ 150 · s.150 เปิดมาตรา', () => {
    const raw = { v: 1, code: 'ppk', s: [{ n: '15', t: 'ก' }, { n: '16', t: 'ตามมาตรา 150' }, { n: '17', t: 'ตามมาตรา 15' }, { n: '150', t: 'ข' }] };
    const p = L.preparePack(raw, 'ppk');
    expect(L.searchPack(p, 'มาตรา 15').map((r) => r.n)).toEqual(['15', '17']);
    expect(L.searchPack(p, '15').map((r) => r.n)).toEqual(['15', '17']);
    expect(L.searchPack(p, 's.150').map((r) => r.n)).toEqual(['150', '16']);
  });
});

test('โน้ต: คำถามว่าง = ไม่ล้างช่อง แจ้ง และโฟกัส ทั้งเพิ่มและแก้', async ({ page }) => {
  const errors = await open(page, '#course-nitikam/notes');
  await page.click('#clNoteNew');
  await page.fill('#bpNoteA', 'คำตอบยาวที่พิมพ์ไว้');
  await page.click('#bpNoteAdd');
  await expect(page.locator('#bpNoteA')).toHaveValue('คำตอบยาวที่พิมพ์ไว้');
  await expect(page.locator('#bpNoteMsg')).toHaveText('ใส่คำถามก่อนบันทึก');
  await expect(page.locator('#bpNoteQ')).toBeFocused();
  await page.fill('#bpNoteQ', 'คำถาม 1');
  await expect(page.locator('#bpNoteMsg')).toBeEmpty();
  await page.click('#bpNoteAdd');
  await expect(page.locator('.note-item')).toHaveCount(1);
  await expect(page.locator('#bpNoteA')).toHaveValue('');
  await page.click('.note-open');
  await page.click('.note-edit');
  await page.fill('#bpNoteQ', '  ');
  await page.click('#bpNoteAdd');
  await expect(page.locator('#bpNoteMsg')).toHaveText('ใส่คำถามก่อนบันทึก');
  await expect(page.locator('#bpNoteA')).toHaveValue('คำตอบยาวที่พิมพ์ไว้');
  await expect(page.locator('.note-item')).toContainText('คำถาม 1');
  await page.evaluate(() => window.OME_LANG.set('en'));
  await expect(page.locator('#bpNoteMsg')).toHaveText('Enter a question first');
  expect(errors).toEqual([]);
});

test('เส้นทางทนายความ: ไม่จบเนติบัณฑิตไม่ทำให้ผลเป็น no และไม่นับเป็นข้อที่ขาด', async ({ page }) => {
  await open(page, '#settings');
  const r = await page.evaluate(() => ['no', 'yes'].map((lawyer) => window.__barprep.evalCareer({ neti: 'no', exp: 0, master: 'no', lawyer })));
  expect(r[0].lawyer.verdict).toBe('warn');
  expect(r[0].lawyer.missing).toHaveLength(1);
  expect(r[0].lawyer.missing[0]).toContain('90 ชั่วโมง');
  expect(r[0].lawyer.note).toEqual(['ยังไม่จบเนติบัณฑิต — ไม่กระทบเส้นทางทนายความ ใช้ปริญญาตรีนิติศาสตร์และเป็นสมาชิกเนติบัณฑิตยสภา']);
  expect(r[1].lawyer.verdict).toBe('go');
  expect(r[0].judge.verdict).toBe('no'); // เกณฑ์ผู้พิพากษาคงเดิม
  // เปลี่ยนคุณสมบัติ = ผลขึ้นที่สนามสอบทันที และเก็บรูปแบบเดิม · ยังไม่เคยกรอก = ไม่กล่าวว่าขาดอะไร
  const row = (k) => page.locator('.exam-card[data-key="' + k + '"]'), miss = (k) => row(k).locator('.exam-need .miss');
  await expect(page.locator('#bpExamList .exam-need span')).toHaveCount(0);
  await page.selectOption('#bpMaster', 'th');
  await expect(miss('judge')).toHaveText(['ขาด เนติบัณฑิต', 'ขาด งาน ~2 ปี']);
  await expect(miss('prosecutor')).toHaveCount(2);
  await expect(miss('lawyer')).toHaveCount(0);
  await expect(page.locator('[data-v="bpMaster"]')).toHaveText('มี (ในประเทศ)');
  expect(await ls(page, 'tanot:barprep:career')).toEqual({ neti: 'no', exp: 0, master: 'th', lawyer: 'no' });
  await row('lawyer').locator('> summary').click();
  await expect(row('lawyer').locator('.exam-q')).toContainText('ไม่กระทบเส้นทางทนายความ');
  await expect(row('lawyer').locator('.exam-q .miss')).toHaveCount(1);
  await page.selectOption('#bpNeti', 'yes');
  await expect(miss('judge')).toHaveText(['ขาด งาน ~2 ปี']);
  await page.fill('#bpExp', '3');
  await expect(miss('judge')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-v="bpNeti"]')).toHaveText('จบแล้ว');
  await expect(page.locator('#bpExp')).toHaveValue('3');
});

test('สนามสอบ: บรรทัดรับสมัครขึ้นเฉพาะใกล้เปิดหรือเปิดอยู่', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T10:00:00') });
  await open(page, '#settings', { 'tanot:barprep:examdates': {
    neti1: { examDate: '2027-05-01', applyStart: '2027-01-05', applyEnd: '2027-01-25' }, neti2: { examDate: '2027-05-02', applyStart: '2026-12-20', applyEnd: '2027-01-10' },
    judge: { examDate: '2027-05-03', applyStart: '2027-03-01', applyEnd: '2027-03-20' }, lawyer: { examDate: '2027-05-04', applyStart: '2026-11-01', applyEnd: '2026-12-01' } } });
  const sub = (k) => page.locator('.exam-card[data-key="' + k + '"] .sub');
  await expect(sub('neti1')).toHaveText('รับสมัคร 5–25 ม.ค.');
  await expect(sub('neti2')).toHaveText('รับสมัครถึง 10 ม.ค.');
  await expect(sub('judge')).toHaveCount(0);
  await expect(sub('lawyer')).toHaveCount(0);
});

test('ฝึกเขียน: เวลาไม่รวมช่วงที่หยุด · ถามก่อนล้าง · เปิดคำตอบเดิมจากประวัติ · ลบต้องยืนยัน', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T10:00:00') });
  const errors = await open(page, '#allnotes');
  await page.click('#bpWrNew');
  await page.fill('#bpWrSubj', 'อาญา');
  await page.fill('#bpWrPrompt', 'โจทย์ฝึกเขียน');
  await page.click('#bpWrStart');
  await page.fill('#bpWrAnswer', 'คำตอบบรรทัดหนึ่ง\nบรรทัดสอง');
  await page.clock.runFor(60000);
  await page.click('#bpWrStop');
  await page.clock.runFor(300000); // หยุดไว้ 5 นาที
  await page.click('#bpWrStart');
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.locator('dialog[open] .dialog-foot button').first().click(); // ยกเลิก
  await expect(page.locator('#bpWrAnswer')).toHaveValue('คำตอบบรรทัดหนึ่ง\nบรรทัดสอง');
  await page.click('#bpWrSave');
  const w = await ls(page, 'tanot:barprep:writing');
  expect(w).toHaveLength(1);
  expect(w[0].elapsedSec).toBeGreaterThanOrEqual(59);
  expect(w[0].elapsedSec).toBeLessThanOrEqual(63);
  const row = page.locator('#bpWrList [data-wview]');
  await row.locator('summary').click();
  await expect(row).toContainText('โจทย์ฝึกเขียน');
  await expect(row.locator('.wr-txt').last()).toHaveText('คำตอบบรรทัดหนึ่ง\nบรรทัดสอง');
  await page.click('[data-wdel]');
  await page.locator('dialog[open] .dialog-foot button').first().click();
  expect(await ls(page, 'tanot:barprep:writing')).toHaveLength(1);
  await page.click('[data-wdel]');
  await page.locator('dialog[open] .danger').click();
  await expect(page.locator('#bpWrList [data-wview]')).toHaveCount(0);
  await expect(page.locator('#bpWrEmpty')).toBeVisible();
  expect(await ls(page, 'tanot:barprep:writing')).toEqual([]);
  expect(errors).toEqual([]);
});

test('โน้ต: ลบต้องยืนยันก่อน', async ({ page }) => {
  await open(page, '#course-nitikam/notes');
  await page.click('#clNoteNew');
  await page.fill('#bpNoteQ', 'การ์ดที่จะลบ');
  await page.click('#bpNoteAdd');
  await expect(page.locator('#clNoteDlg')).toBeHidden();
  await page.click('.note-open');
  await page.click('#clFxMore');
  await page.click('#clNoteDel');
  await expect(page.locator('dialog[open]')).toContainText('การ์ดที่จะลบ');
  await page.locator('dialog[open] .dialog-foot button').first().click();
  await expect(page.locator('.note-item')).toHaveCount(1);
  await page.click('#clFxMore');
  await page.click('#clNoteDel');
  await page.locator('dialog[open] .danger').click();
  await expect(page.locator('.note-item')).toHaveCount(0);
});

test('ค้นหน้าแรก: ทุกรูปแบบของ ม.150 ได้ผลเหมือนกัน + มาตราจากคลังตัวบท · กดมาตรา = แท็บตัวบท', async ({ page }) => {
  const errors = await open(page, '');
  let first = null;
  for (const q of ['ม.150', 'ม. 150', 'มาตรา 150', 'มาตรา ๑๕๐', 's.150']) {
    await page.fill('#clRefSearch', '');
    await page.fill('#clRefSearch', q);
    await expect(page.locator('#clRefResults [data-refst="ppk:150"]')).toBeVisible();
    await expect(page.locator('#clRefResults [data-refjump]')).toHaveCount(3); // บทที่ 1, บทที่ 3, ข้อสอบข้อ 10
    const t = await page.locator('#clRefResults').innerText();
    if (first == null) first = t; else expect(t, q).toBe(first);
  }
  expect(first).not.toContain('1505');
  await page.click('#clRefResults [data-refst="ppk:150"]');
  await expect(page.locator('#viewStatutes')).toBeVisible();
  await expect(page.locator('#stPack')).toHaveValue('ppk');
  await expect(page.locator('.st-sec.hit')).toHaveAttribute('data-n', '150');
  expect(errors).toEqual([]);
});

test('ค้นหน้าแรก: ผลที่เป็นข้อสอบพาไปแท็บข้อสอบและเปิดข้อนั้น', async ({ page }) => {
  await open(page, '');
  await page.fill('#clRefSearch', 'คำเฉพาะโจทย์สิบ');
  await page.click('#clRefResults [data-refjump]');
  await expect(page).toHaveURL(/#course-nitikam\/exam$/);
  await expect(page.locator('#clExamCard .fx-hd .no')).toHaveText('10');
  await expect(page.locator('#clExamCard .fx-hd')).toBeInViewport();
  await page.click('#clFxBack');
  await expect(page.locator('#clExSeg')).toBeVisible();
});

test('ค้นตัวบท: กรองดาวก่อนตัดจำนวน · บอกจำนวนที่พบ · แสดงต่อ', async ({ page }) => {
  // มาตราท้ายๆ ของ ป.พ.พ. ที่มีคำว่า "ให้" — ผลค้นรวมเกิน 50 รายการมาก
  await open(page, '#statutes', { 'tanot:law:ui': { pack: 'ppk' }, 'tanot:law:stars': { 'ppk:1700': { at: 1 } } });
  await page.waitForSelector('.st-books');
  await page.fill('#stSearch', 'หรือ');
  await expect(page.locator('#stMeta')).toContainText('พบ');
  const n = +(await page.locator('#stMeta').innerText()).replace(/[^\d]/g, '');
  expect(n).toBeGreaterThan(200);
  const c0 = await page.locator('.st-sec').count();
  expect(c0).toBeLessThan(n);
  await page.click('[data-stmore]');
  await expect.poll(() => page.locator('.st-sec').count()).toBeGreaterThan(c0);
  await page.click('#stStarOnly');
  await expect(page.locator('.st-sec')).toHaveCount(1);
  await expect(page.locator('.st-sec')).toHaveAttribute('data-n', '1700');
  await expect(page.locator('#stMeta')).toContainText('พบ 1');
});

for (const w of [360, 768, 1100]) test('ขนาดตัวอักษร: อ่าน ≥ 16 · ข้อความรอง ≥ 14 · ช่องกรอก ≥ 16 · ไม่ล้นจอ @' + w, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  await open(page, '', {});
  for (const hash of ['', '#course-nitikam', '#course-nitikam/statutes', '#course-nitikam/exam', '#course-nitikam/notes', '#settings']) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction((h) => location.hash === h && [...document.querySelectorAll('.cl-page > .view')].some((v) => v.checkVisibility()), hash);
    if (hash.endsWith('statutes')) { await page.waitForSelector('.st-books'); await page.locator('#stList [data-top="1"]').click(); }
    const r = await page.evaluate(() => {
      const fs = (e) => parseFloat(getComputedStyle(e).fontSize), vis = (e) => e.checkVisibility() && !e.closest('.sr-only,option,svg');
      const small = [], wk = document.createTreeWalker(document.querySelector('.cl-page'), 4);
      for (let t; (t = wk.nextNode());) if (t.data.trim() && vis(t.parentElement) && fs(t.parentElement) < 14) small.push(t.data.trim().slice(0, 30));
      const pick = (s, min) => [...document.querySelectorAll(s)].filter((e) => vis(e) && fs(e) < min).map((e) => (e.id || e.className) + ' ' + fs(e));
      return { small, input: pick('.cl-page :is(input:not([type=checkbox],[type=radio]),select,textarea)', 16), read: pick('.lt-t,.st-t,.examq .lsum-txt,.note-open .q,.cl-subj .title', 16), over: document.documentElement.scrollWidth - innerWidth };
    });
    expect({ hash, ...r }).toEqual({ hash, small: [], input: [], read: [], over: 0 });
  }
});

test('packToc: หัวข้อซ้อนชั้น · ช่วงมาตรารวมหัวข้อย่อย · มาตราที่ไม่มีหัวข้อ', () => {
  const p = { s: [['1', ''], ['2', ''], ['3', 'ก › ข'], ['4', 'ก › ข'], ['5', 'ก › ค › ง'], ['6', 'จ'], ['7', 'จ › ฉ']].map(([n, b]) => (b ? { n, b, t: 'x' } : { n, t: 'x' })) };
  expect(L.packToc(p).map((r) => [r.t, r.lv, p.s[r.a].n, p.s[r.z].n])).toEqual([
    ['', 0, '1', '2'], ['ก', 0, '3', '5'], ['ข', 1, '3', '4'], ['ค', 1, '5', '5'], ['ง', 2, '5', '5'], ['จ', 0, '6', '7'], ['ฉ', 1, '7', '7'],
  ]);
  expect(L.packToc(null)).toEqual([]);
});

for (const moved of [false, true]) test('ข้ามหมวดก่อนฟอนต์โหลดเสร็จ: ' + (moved ? 'ผู้ใช้เลื่อนเองแล้วไม่ดึงกลับ' : 'มาตรายังอยู่ที่เดิมหลังสลับฟอนต์'), async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  let go; const gate = new Promise((r) => { go = r; });
  await page.route('**/slow-font*.woff2', async (r) => { if (r.request().url().includes('font1')) await gate; await r.fulfill({ contentType: 'font/woff2', path: path.join(__dirname, '..', 'assets/rpg/ui/chonburi-th.woff2') }); });
  await open(page, '#course-nitikam/statutes', {});
  await page.waitForSelector('.st-books');
  await page.addStyleTag({ content: '@font-face{font-family:SlowT;src:url(/slow-font1.woff2);font-display:swap}.st-t{font-family:SlowT,Sarabun,sans-serif!important}' });
  await page.click('#stTocBtn');
  await page.locator('#stTocList button', { hasText: 'พินัยกรรม' }).first().click();
  const top = () => page.locator('.st-sec[data-n="1646"]').evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const h0 = await page.evaluate(() => document.documentElement.scrollHeight), t0 = await top();
  expect(await page.evaluate(() => document.fonts.status)).toBe('loading');
  if (moved) {
    await page.evaluate(() => { window.__siv = 0; const o = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (a) { window.__siv++; o.call(this, a); }; });
    const y0 = await page.evaluate(() => scrollY);
    await page.mouse.move(150, 500); await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => scrollY)).not.toBe(y0); // เลื่อนถึงหน้าแล้วค่อยปล่อยฟอนต์
  }
  go();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).not.toBe(h0); // ฟอนต์เปลี่ยนความสูงจริง
  if (!moved) return void (await expect.poll(async () => Math.abs((await top()) - t0)).toBeLessThan(40));
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q)))));
  expect(await page.evaluate(() => window.__siv)).toBe(0);
});

test('packTops: เลขแยกเมื่อคำนำหน้าตรงกันทุกส่วน · ปนกัน = ชื่อเต็ม · ส่วนท้ายชุดต่อท้าย · ครบทุกมาตราของทุกชุดจริง', () => {
  const mk = (bs, x) => ({ s: bs.map((b, i) => ({ n: String(i + 1), b, t: 'x' })), x });
  const f = (p) => { const r = L.packTops(p); return [r.kind, r.rows.map((x) => [x.no, x.name, x.x == null ? x.a + '-' + x.z : 'x' + x.x])]; };
  expect(f(mk(['บรรพ ๑ และ ๒ ใหม่', 'บรรพ ๑ หลัก › ลักษณะ ๑ ก', 'บรรพ ๑ หลัก › ลักษณะ ๒ ข', 'บรรพ ๑๒ หนี้'], [{ h: 'ตาราง', t: 't' }]))).toEqual(['บรรพ', [['', 'บรรพ ๑ และ ๒ ใหม่', '0-0'], ['๑', 'หลัก', '1-2'], ['๑๒', 'หนี้', '3-3'], ['', 'ตาราง', 'x0']]]);
  expect(f(mk(['หมวด ๒ ก', 'ภาค ๒ ข']))).toEqual(['', [['', 'หมวด ๒ ก', '0-0'], ['', 'ภาค ๒ ข', '1-1']]]);
  expect(L.packTops(null)).toEqual({ kind: '', rows: [] });
  const fs = require('fs'), dir = path.join(__dirname, '..', 'law-packs');
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.gz'))) {
    const p = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(dir, n)))), r = L.packTops(p).rows;
    expect(r.filter((x) => x.x == null).flatMap((x) => p.s.slice(x.a, x.z + 1).map((s) => s.n)), n).toEqual(p.s.map((s) => s.n));
    expect(r.filter((x) => x.x != null).length, n).toBe((p.x || []).length);
  }
});

for (const w of [360, 390, 1100]) test('หน้าบรรพ → เปิดบรรพ: ชื่อกฎหมาย ปุ่มเปลี่ยน ปุ่มความเร็ว อยู่ที่เดิม · แท็บสลับบรรพ · ย้อนกลับ @' + w, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  const errors = await open(page, '#course-nitikam/statutes', {});
  const tiles = page.locator('#stList .st-books button');
  await expect(tiles).toHaveCount(7); // มาตรา 1–3 + บรรพ ๑–๖
  await expect(page.locator('.st-sec')).toHaveCount(0);
  await expect(page.locator('#stIdx')).toBeHidden();
  await expect(page.locator('#stName')).toHaveText('ประมวลกฎหมายแพ่งและพาณิชย์');
  const at = () => page.evaluate(() => ['stName', 'stPack', 'clStTtsRate'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }));
  await page.evaluate(() => document.fonts.ready);
  const a0 = await at();
  for (const r of a0.slice(1)) { expect(r[2]).toBeGreaterThanOrEqual(40); expect(r[3]).toBeGreaterThanOrEqual(40); }
  if (w > 360) expect(await page.locator('#stMeta').evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)))).toBe(1); // จำนวนมาตราบรรทัดเดียว
  expect([a0[2][0], a0[2][1] >= a0[1][1] + a0[1][3] + 8, a0[2][2], a0[2][3]]).toEqual([a0[1][0], true, a0[1][2], a0[1][3]]); // สองปุ่มเรียงคอลัมน์เดียว
  expect(a0[1][0]).toBeGreaterThan(a0[0][0] + a0[0][2] - 1); // ปุ่มอยู่ขวาของชื่อ
  await tiles.nth(1).click();
  await expect(page.locator('.st-sec').first()).toHaveAttribute('data-n', '4');
  expect(await at()).toEqual(a0);
  await expect(page.locator('#stIdx button')).toHaveText(['๑', '๒', '๓', '๔', '๕', '๖']);
  await expect(page.locator('#stIdx [aria-current]')).toHaveText('๑');
  await page.mouse.move(w / 3, 500); await page.mouse.wheel(0, 3000);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await page.locator('#stIdx button').nth(3).click();
  await expect(page.locator('.st-sec').first()).toHaveAttribute('data-n', '1298');
  await expect(page.locator('#stName')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#stIdx [aria-current]')).toHaveText('๔');
  // แท็บต้องไม่ทับตัวบทหรือปุ่มดาว
  expect(await page.evaluate(() => {
    const L = Math.min(...[...document.querySelectorAll('#stIdx button')].map((b) => b.getBoundingClientRect().left));
    return [...document.querySelectorAll('.st-t,.st-act button,.st-pick')].filter((e) => e.getBoundingClientRect().right > L + 0.5).length;
  })).toBe(0);
  await page.locator('.st-sec[data-n="1298"] .st-no').click(); // แตะเลขมาตรา = ติดดาว
  await expect(page.locator('.st-sec[data-n="1298"] [data-star]')).toHaveAttribute('aria-pressed', 'true');
  expect(Object.keys(await ls(page, 'tanot:law:stars'))).toEqual(['ppk:1298']);
  await page.reload(); // โหลดใหม่ = บรรพเดิม
  await expect(page.locator('.st-sec').first()).toHaveAttribute('data-n', '1298');
  await page.goBack(); // สลับแท็บไม่เพิ่มประวัติ — ย้อนครั้งเดียว = หน้าบรรพ
  await expect(tiles).toHaveCount(7);
  await tiles.nth(6).click();
  await expect(page.locator('#clSubjBack')).toHaveAttribute('aria-label', 'ทุกบรรพ');
  await page.click('#clSubjBack'); // ลูกศรหน้าชื่อวิชา = กลับหน้าบรรพก่อน ไม่ออกจากวิชา
  await expect(tiles).toHaveCount(7);
  await expect(page.locator('#clSubjBack')).toHaveAttribute('aria-label', 'วิชาของฉัน');
  await tiles.nth(5).click();
  await page.click('#clSubjTabs [data-tab="statutes"]'); // แตะแท็บตัวบทซ้ำ
  await expect(tiles).toHaveCount(7);
  await page.fill('#stSearch', 'โมฆะ');
  await expect(page.locator('.st-sec').first()).toBeVisible();
  await page.click('#clSubjBack');
  await expect(tiles).toHaveCount(7);
  await expect(page.locator('#stSearch')).toHaveValue('');
  await tiles.nth(0).click();
  await expect(page.locator('.st-sec')).toHaveCount(3);
  await page.click('.st-next');
  await expect(page.locator('#stIdx [aria-current]')).toHaveText('๑');
  await page.selectOption('#stPack', 'pvp'); // เปลี่ยนกฎหมาย = หน้าแรกของฉบับนั้น
  await expect(page.locator('#stName')).toHaveText('ประมวลกฎหมายวิธีพิจารณาความแพ่ง');
  await expect(tiles).toHaveCount(11);
  await tiles.nth(4).click();
  await expect(page.locator('#stList .sub-head')).toHaveText('ตาราง ๑');
  await expect(page.locator('.st-sec')).toHaveCount(0);
  await expect(page.locator('#clSubjBack')).toHaveAttribute('aria-label', 'ทุกภาค');
  await page.selectOption('#stPack', 'lawyer');
  await tiles.nth(1).click();
  await expect(page.locator('#stIdx')).toBeHidden();
  await page.click('#clSubjBack');
  await expect(tiles).toHaveCount(13);
  await page.click('#clSubjBack'); // อยู่หน้าบรรพแล้ว = ออกไปหน้าวิชาตามเดิม
  await expect(page).toHaveURL(/#home$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('ปุ่มความเร็ว: ค่าบนปุ่มตรงกับที่เลือก · เข็มขยับ · เปลี่ยนระหว่างฟังมีผลกับประโยคถัดไป', async ({ page }) => {
  await open(page, '#course-nitikam/statutes', {});
  await page.evaluate(() => { window.__u = []; speechSynthesis.speak = (u) => window.__u.push(u); });
  await page.locator('#stList [data-top="1"]').click();
  await page.locator('[data-stplay="7"]').click();
  await page.selectOption('#clStTtsRate', '1.3');
  await expect(page.locator('#stRateLbl')).toHaveText('1.3x');
  expect(await page.locator('#stRateBox').evaluate((e) => e.style.getPropertyValue('--a'))).toBe('60deg');
  await page.locator('[data-stplay="8"]').click();
  expect(await page.evaluate(() => window.__u.map((u) => +u.rate.toFixed(2)))).toEqual([1, 1.3]);
});

for (const w of [390, 1100]) test('สารบัญตัวบท: หัวข้อครบทุกหมวด · กระโดดถึงหัวข้อใต้แถบค้น · บอกหมวดที่อ่านอยู่ · ค้นจากกลางหน้ากลับไปผลแรก @' + w, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  const errors = await open(page, '#course-nitikam/statutes', {});
  await page.waitForSelector('.st-books');
  await expect(page.locator('#stMemo')).toBeHidden(); // ยังไม่มีดาว
  await expect(page.locator('#stPlayStars')).toBeHidden();
  await page.click('#stTocBtn');
  const want = await page.evaluate(() => TanotLawPacks.load('ppk').then((p) => [...new Set(p.s.map((s) => s.b.split(' › ').pop()))]));
  const got = await page.locator('#stTocList button > span:first-child').allTextContents();
  expect(want.filter((t) => !got.includes(t))).toEqual([]);
  const row = page.locator('#stTocList button', { hasText: 'พินัยกรรม' }).first();
  const label = await row.locator('span').first().innerText(), first = (await row.locator('.rg').innerText()).split('–')[0];
  await row.click();
  await expect(page.locator('#stTocDlg')).toBeHidden();
  const sec = page.locator('.st-sec[data-n="' + first + '"]');
  await expect(sec).toBeInViewport();
  await expect(page.locator('#stList .st-sec.hit')).toHaveCount(0);
  const y = await sec.evaluate((e) => [e.previousElementSibling.getBoundingClientRect().top, document.getElementById('stBar').getBoundingClientRect().bottom, e.previousElementSibling.textContent]);
  expect(y[0]).toBeGreaterThanOrEqual(y[1]); expect(y[0] - y[1]).toBeLessThan(40);
  expect(y[2]).toContain(label);
  await page.click('#stTocBtn'); // เปิดซ้ำ = แถวของหมวดที่อ่านอยู่
  await expect(page.locator('#stTocList [aria-current]')).toHaveCount(1);
  await expect(page.locator('#stTocList [aria-current]')).toBeInViewport();
  expect((await page.locator('#stTocList [aria-current] .rg').innerText()).split('–')[0]).toBe(first);
  await page.click('#stTocX');
  await page.fill('#stSearch', 'ม.๑๕๐');
  await expect(page.locator('.st-sec.hit')).toHaveAttribute('data-n', '150');
  await expect(page.locator('.st-sec.hit .st-no')).toBeInViewport();
  expect(await page.evaluate(() => document.querySelector('.st-sec.hit').getBoundingClientRect().top >= document.getElementById('stBar').getBoundingClientRect().bottom)).toBe(true);
  expect(errors).toEqual([]);
});

test('คำที่แก้ไว้มีผลกับ ค้นหน้าแรก · สารบัญ · เสียงอ่าน · การ์ดอัตโนมัติ', async ({ page }) => {
  const errors = await open(page, '', FIX);
  await page.fill('#clRefSearch', 'สิทธิ');
  await expect(page.locator('#clRefResults [data-refjump]')).toHaveCount(2);
  await page.fill('#clRefSearch', 'สทิธิ');
  await expect(page.locator('#clRefResults [data-refjump]')).toHaveCount(0);
  await page.goto('/classroom-law.html#course-nitikam/notes');
  await ready(page);
  await page.click('#clNoteNew');
  await page.click('#bpAutoFlash');
  await expect(page.locator('.note-item')).toContainText(['สิทธิพิเศษ']);
  await page.goto('/classroom-law.html#course-nitikam');
  await openPart(page, 1);
  await tool(page, 'lrFind');
  await page.fill('#lrQ', 'สิทธิ');
  await expect(page.locator('#lsTree .ls-tp')).toHaveCount(2);
  await page.click('#lrTocDlg [data-lrx]');
  await page.click('#lsPlay');
  await expect.poll(() => page.evaluate(() => window.__spoken.join(' '))).toContain('สิทธิพิเศษ');
  expect(errors).toEqual([]);
});

test('ถัดไป: ยังอ่านไม่ถึงท้าย = ไม่ติ๊กอ่านแล้ว · ถึงท้าย = ติ๊ก · ค่าที่ติ๊กไว้เดิมไม่หาย', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await open(page, '#course-nitikam', { 'tanot:barprep:lessonread': { nitikam: { 'บทที่ 3': 1 } } });
  await ready(page);
  await openPart(page, 0);
  await expect(page.locator('#lrPct')).toHaveText('หัวข้อ 1/3');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
  expect((await ls(page, 'tanot:barprep:lessonread')).nitikam).toEqual({ 'บทที่ 3': 1 });
  await page.click('#lsPrev');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await page.evaluate(() => { const s = document.getElementById('lrScroll'); s.scrollTop = s.scrollHeight; });
  await expect.poll(() => page.locator('#lrBar').evaluate((e) => e.style.width)).toBe('100%'); // แถบ = หัวข้อที่กำลังอ่าน ไม่ใช่ทั้งวิชา
  await expect(page.locator('#lrPct')).toHaveText('หัวข้อ 1/3');
  await page.click('#lsNext');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
  expect((await ls(page, 'tanot:barprep:lessonread')).nitikam).toEqual({ 'บทที่ 1': 1, 'บทที่ 3': 1 });
  await page.click('#lsNext'); // บทที่ 2 สั้น เห็นครบในจอเดียว = ถึงท้ายแล้ว
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 3');
  expect((await ls(page, 'tanot:barprep:lessonread')).nitikam).toEqual({ 'บทที่ 1': 1, 'บทที่ 2': 1, 'บทที่ 3': 1 });
});

test('พลิกหน้าบนจอแคบ: ปุ่ม < > พลิกทีละหน้า + ชื่อปุ่มสำหรับโปรแกรมอ่านจอ · จอกว้างยังเปลี่ยนหัวข้อ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '#course-nitikam', { 'tanot:law:ui': { read: { pg: 1 } } });
  await ready(page);
  await openPart(page, 0);
  await expect(page.locator('#lrPct')).toContainText('1/');
  await expect(page.locator('#lsNext')).toHaveAttribute('aria-label', 'หน้าถัดไป');
  await expect(page.locator('#lsPrev')).toHaveAttribute('aria-label', 'หน้าก่อนหน้า');
  await expect(page.locator('#lsPrev')).toBeDisabled();
  await page.click('#lsNext');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await expect(page.locator('#lrPct')).toContainText('2/');
  await page.click('#lsPrev');
  await expect(page.locator('#lrPct')).toContainText('1/');
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('#lsNext')).toHaveAttribute('aria-label', 'หัวข้อถัดไป');
  await page.click('#lsNext');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
});

test('แผนภูมิ: เส้นไม่หนาเกิน 1.5px ทุกขนาดจอ', async ({ page }) => {
  await open(page, '#course-nitikam');
  await ready(page);
  await openPart(page, 0);
  for (const w of [390, 768, 1400]) {
    await page.setViewportSize({ width: w, height: 800 });
    const px = await page.evaluate(() => [...document.querySelectorAll('.lvec path')].map((p) => {
      const c = getComputedStyle(p), k = c.vectorEffect === 'non-scaling-stroke' ? 1 : p.getScreenCTM().a;
      return parseFloat(c.strokeWidth) * k;
    }));
    expect(px).toHaveLength(2);
    expect(Math.max(...px), 'กว้าง ' + w).toBeLessThanOrEqual(1.5);
  }
});

/* ── ชุด B ── */
test('ย้อนกลับขณะเปิดกล่องแก้คำ: กล่องปิดไปกับหน้าอ่าน', async ({ page }) => {
  await open(page, '#course-nitikam');
  await ready(page);
  await openPart(page, 1);
  await page.evaluate(() => document.getElementById('lrFixDlg').showModal());
  await page.goBack();
  await expect(page.locator('#lrScroll')).toBeHidden();
  await expect(page.locator('#lrFixDlg')).toBeHidden();
  expect(await page.evaluate(() => document.getElementById('lrFixDlg').open)).toBe(false);
});

test('เปลี่ยนวิชา: การ์ดทบทวนและสถานะสร้างการ์ดของวิชาเดิมไม่ค้าง · โน้ตทั้งหมดไม่มีปุ่มสร้างการ์ดและไม่ค้างชื่อวิชา', async ({ page }) => {
  await open(page, '#course-nitikam/notes');
  await ready(page);
  await page.click('#clNoteNew');
  await page.click('#bpAutoFlash');
  await expect(page.locator('#bpAutoFlashStatus')).not.toBeEmpty();
  await page.click('#clNoteX');
  await page.click('#bpReviewBtn');
  await expect(page.locator('#bpFlashCard')).toBeVisible();
  await page.evaluate(() => { location.hash = '#course-vipaeng/notes'; });
  await expect(page.locator('#bpNoteSubj')).not.toHaveValue(/นิติกรรม/);
  await expect(page.locator('#bpFlashCard')).toHaveCount(0);
  await page.click('#clNoteNew');
  await expect(page.locator('#bpAutoFlashStatus')).toBeEmpty();
  await expect(page.locator('#bpAutoFlashWrap')).toBeVisible();
  await page.evaluate(() => { location.hash = '#allnotes'; });
  await expect(page.locator('#clNoteDlg')).toBeHidden(); // เปลี่ยนหน้า = ปิดกล่อง
  await page.click('#clNoteNew');
  await expect(page.locator('#bpNoteSubj')).toBeVisible();
  await expect(page.locator('#bpAutoFlashWrap')).toBeHidden();
  for (const id of ['bpNoteSubj', 'bpWrSubj', 'bpOcrSubj']) await expect(page.locator('#' + id)).toHaveValue('');
});

test('PDF ทั้งวิชา: ใช้หน้าพิมพ์ของหน้าอ่าน (ข้อความจริง คำที่แก้ไว้ แผนภูมิ) · เนื้อหาไม่พร้อม = บอก ไม่พิมพ์', async ({ page }) => {
  const errors = await open(page, '#course-nitikam', FIX);
  await ready(page);
  await page.evaluate(() => { window.print = () => { const b = document.getElementById('lrPrint'); window.__p = { t: b.textContent, n: b.querySelectorAll('.lp-sec').length, svg: b.querySelectorAll('.lvec svg').length, title: document.title }; }; });
  await page.click('#clMoreBtn'); await page.click('#clExportPdf');
  const p = await page.evaluate(() => window.__p);
  expect(p.n).toBe(3);
  expect(p.svg).toBe(1);
  expect(p.t).toContain('สิทธิพิเศษ');
  expect(p.t).not.toContain('สทิธิ');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('#lrPrint')).toHaveCount(0);
  expect(await page.evaluate(() => typeof window.html2canvas)).toBe('undefined');
  expect(errors).toEqual([]);
});
test('PDF ทั้งวิชา: โหลดเนื้อหาไม่ได้ = แจ้งสถานะ ไม่เปิดหน้าพิมพ์', async ({ page }) => {
  await open(page, '#course-nitikam', {}, { fail: { on: true } });
  await expect(page.locator('#clLessonBody [data-lcretry]')).toBeVisible();
  await page.evaluate(() => { window.__n = 0; window.print = () => { window.__n++; }; });
  await page.click('#clMoreBtn'); await page.click('#clExportPdf');
  await expect(page.locator('#clExportPdfStatus')).toHaveText('โหลดเนื้อหาไม่สำเร็จ');
  expect(await page.evaluate(() => window.__n)).toBe(0);
});

test('ตั้งค่า: วันที่ตามภาษา · ช่องวันที่ไม่หลุดโฟกัส · ภาษาอังกฤษไม่มีไทยค้าง', async ({ page }) => {
  await open(page, '#settings', { 'tanot:barprep:examdates': { neti2: { examDate: '2030-04-10' } } });
  const card = page.locator('.exam-card[data-key="neti2"]');
  await expect(page.locator('.exam-card')).toHaveCount(5);
  await expect(page.locator('.exam-card[open]')).toHaveCount(0);
  await expect(page.locator('.exam-card').first()).toHaveAttribute('data-key', 'neti2'); // ใกล้สุดอยู่บนสุด
  await expect(card.locator('.exam-leaf')).toHaveText('เม.ย.10');
  await expect(page.locator('.exam-card[data-key="judge"] .exam-leaf')).toHaveText('ตั้งวันสอบ'); // ยังไม่กรอก = ช่อง +
  await card.locator('> summary').click();
  await card.locator('[data-f="applyStart"]').focus();
  await card.locator('[data-f="applyStart"]').fill('2030-01-05');
  await expect(card.locator('.exam-leaf')).toHaveText('เม.ย.10');
  await expect(card.locator('[data-f="applyStart"]')).toBeFocused();
  expect((await ls(page, 'tanot:barprep:examdates')).neti2).toEqual({ examDate: '2030-04-10', applyStart: '2030-01-05' });
  await page.evaluate(() => window.OME_LANG.set('en'));
  await expect(card.locator('.exam-leaf')).toHaveText('Apr10');
  await expect(card).toHaveAttribute('open', ''); // เปลี่ยนภาษาแล้วแถวที่เปิดไว้ไม่ปิด
  expect(await page.locator('#bpExamList').evaluate((e) => e.textContent)).not.toMatch(/[ก-๙]/);
});

test('โหลดไม่สำเร็จ: ปุ่มลองใหม่ที่หน้าแรก เอกสารเรียน และหน้าอ่าน', async ({ page }) => {
  const fail = { on: true };
  await open(page, '', {}, { fail });
  const b = page.locator('#clSubjGrid [data-homeretry]');
  await expect(b).toHaveCount(1);
  await page.goto('/classroom-law.html#docs');
  await expect(page.locator('#ldRetry')).toBeVisible();
  await page.goto('/classroom-law.html#lessons');
  await expect(page.locator('#lsRetry')).toBeVisible();
  fail.on = false;
  await page.click('#lsRetry');
  await expect(page.locator('#lsRetry')).toBeHidden();
  await page.goto('/classroom-law.html#docs');
  await expect(page.locator('#ldRetry')).toBeHidden();
  fail.on = true;
  await page.goto('/classroom-law.html');
  await page.reload();
  await expect(b).toHaveCount(1);
  fail.on = false;
  await b.click();
  await expect(page.locator('#clSubjGrid [data-sid="nitikam"] .v')).toBeVisible();
  await expect(b).toHaveCount(0);
});

test('นำเข้าจากรูป: เลือกจากคลังรูปได้ (ไม่บังคับกล้อง)', async ({ page }) => {
  await open(page, '#allnotes');
  expect(await page.locator('#bpOcrFile').getAttribute('capture')).toBe(null);
});

test('ปากกาและโหมดเขียนมือ: ไม่ขึ้นบน iPhone ทุกแนว · iPad คงเดิม · ปุ่ม .sm บนจอสัมผัสสูง ≥ 40px', async ({ browser }) => {
  for (const [w, h, sw, sh, phone] of [[390, 760, 390, 844, true], [440, 860, 440, 956, true], [844, 340, 390, 844, true], [956, 400, 440, 956, true], [744, 1080, 744, 1133, false], [1024, 700, 768, 1024, false]]) {
    const ctx = await browser.newContext({ baseURL: 'http://localhost:8123', viewport: { width: w, height: h }, screen: { width: sw, height: sh }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await open(page, '#course-nitikam/exam');
    await ready(page);
    const n = w + 'x' + h;
    await expect(page.locator(phone ? '[data-ansm="type"]' : '[data-ansm="ink"]').first(), n).toHaveAttribute('aria-pressed', 'true');
    const small = await page.evaluate(() => [...document.querySelectorAll('.cl-page button.sm, .cl-page .btn.sm')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 39.5).map((b) => b.id || b.className));
    expect(small, n).toEqual([]);
    await page.goto('/classroom-law.html#course-nitikam');
    await openPart(page, 1);
    if (phone) await expect(page.locator('#lrPen'), n).toBeHidden(); else await expect(page.locator('#lrPen'), n).toBeVisible();
    await ctx.close();
  }
});

/* ── ชุด C ── */
test('การ์ดทบทวน: ปุ่มให้คะแนนขึ้นหลังเปิด · Enter/Space พลิก · ค่าที่บันทึก = FSRS เดิม · review.html ใช้คำเดียวกัน', async ({ page }) => {
  const note = { id: 'n1', subj: 'นิติกรรมสัญญา', q: 'ถาม', a: 'ตอบ', createdAt: 1, srsIdx: -1, dueAt: 1 };
  await open(page, '#course-nitikam/notes', { 'tanot:barprep:notes': [note, Object.assign({}, note, { id: 'n2', q: 'ถาม 2' })] });
  await expect(page.locator('#bpReviewBtn')).toContainText('ทบทวน 2 ใบ');
  await page.click('#bpReviewBtn');
  await expect(page.locator('.flash-btns')).toBeHidden();
  await page.locator('#bpFlashCard').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#bpFlashCard')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.flash-btns button')).toHaveText(['ลืม', 'ยาก', 'ดี', 'ง่าย']);
  await page.keyboard.press('Space');
  await expect(page.locator('.flash-btns')).toBeHidden();
  await page.keyboard.press('Space');
  const want = await page.evaluate((n) => { const s = window.TanotFSRS.schedule(n, 2); return [s.stability, s.difficulty, s.reps, s.lapses]; }, note);
  await page.click('#bpFlashHard');
  await expect.poll(() => page.evaluate(() => window.__barprep.idbGetAllNotes().then((a) => { const n = a.find((x) => x.id === 'n1'); return [n.stability, n.difficulty, n.reps, n.lapses]; }))).toEqual(want);
  await expect(page.locator('#bpFlashCard')).toBeFocused();
  await page.goto('/review.html');
  await page.locator('#rvCard').click();
  expect((await page.locator('.rv-rate button').evaluateAll((b) => b.map((x) => x.firstChild.textContent)))).toEqual(['ลืม', 'ยาก', 'ดี', 'ง่าย']);
});

test('สารบัญของหน้า: ไอคอนต่างจากเมนูเว็บ · aria-expanded · Escape ปิดแล้วคืนโฟกัส', async ({ page }) => {
  await open(page, '');
  const b = page.locator('#clHbToggle');
  expect(await b.locator('use').getAttribute('href')).not.toBe('icons.svg#i-menu');
  await expect(b).toHaveAttribute('aria-expanded', 'false');
  await b.click();
  await expect(b).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#clHbPanel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(b).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#clHbPanel')).toBeHidden();
  await expect(b).toBeFocused();
});

test('สอบเขียน: หัวข้อเฉลยไม่เป็นหัวช่องตอบ · ปุ่มวิธีตอบและปุ่มเครื่องพิมพ์', async ({ page }) => {
  await open(page, '#course-nitikam/exam');
  await ready(page);
  await expect(page.locator('.wr-task h3')).toHaveText(['คำตอบข้อ 1', 'ร่างคำฟ้อง']);
  await expect(page.locator('#clWriteArea [data-ansm]')).toHaveText(['เขียนมือ', 'แป้นพิมพ์']);
  await expect(page.locator('[data-wprint="all"]')).toContainText('สั่งพิมพ์โจทย์และแบบฟอร์ม');
  await expect(page.locator('#clFormPrint')).toHaveText('สั่งพิมพ์แบบฟอร์ม');
});

test('ข้อสอบตัวอย่างบนมือถือ: ทีละข้อ · กล่องค้นมีเลขข้อกับโจทย์ย่อ ไม่ตัดกลางคำ · จำข้อล่าสุด · ย้อนกลับ = หน้ารวม', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '#course-nitikam/exam');
  await ready(page);
  await exm(page, 'ex');
  await expect(page.locator('#clExamCard .fx-hd .no')).toHaveText('1');
  await expect(page.locator('#clExamCard [data-ttsexam]')).toBeVisible();
  await page.click('#clFxFind');
  const g = await page.locator('#exq-0').evaluate((s) => {
    const n = s.querySelector('.no').getBoundingClientRect(), a = s.querySelector('.lsum-txt').getBoundingClientRect(), r = s.getBoundingClientRect();
    return { side: a.left >= n.right, mid: Math.abs((a.top + a.bottom) / 2 - (r.top + r.bottom) / 2), h: r.height };
  });
  expect(g.side).toBe(true);
  expect(g.mid).toBeLessThan(4);
  expect(g.h).toBeGreaterThanOrEqual(56);
  const t = await page.locator('#exq-0 .lsum-txt').innerText();
  const words = await page.evaluate(([q, n]) => [...new Intl.Segmenter('th', { granularity: 'word' }).segment(q)].map((x) => x.index).includes(n), [COURSE.exam[0].q, t.replace(/…$/, '').length]);
  expect(t).toMatch(/…$/);
  expect(words).toBe(true);
  await page.fill('#exqSearch', 'คำเฉพาะโจทย์สิบ');
  await expect(page.locator('#exqList [data-exq]:visible')).toHaveCount(1);
  await page.locator('#exqList [data-exq]:visible').click();
  await expect(page.locator('#clExFind')).toBeHidden();
  await expect(page.locator('#clExamCard .fx-hd .no')).toHaveText('10');
  await expect(page.locator('#exqAns')).toBeHidden(); // เฉลยไม่ค้างจากข้อก่อน
  await page.click('#exqShow');
  await expect(page.locator('#exqAns')).toBeVisible();
  await page.click('[data-exstep="-1"]');
  await expect(page.locator('#clExamCard .fx-hd .no')).toHaveText('9');
  await expect(page.locator('#exqAns')).toBeHidden();
  await page.reload(); // โหลดใหม่ = ข้อเดิม
  await expect(page.locator('#clExamCard .fx-hd .no')).toHaveText('9');
  await page.goBack();
  await expect(page.locator('#clExSeg')).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/fx-on/);
});

test('ค้นในวิชานี้: ข้อความรอบคำที่เจออยู่ใต้ชื่อหัวข้อ · ตรงทั้งเลข · ไม่พบ', async ({ page }) => {
  await open(page, '#course-nitikam');
  await ready(page);
  await openPart(page, 1);
  await expect(page.locator('#lrFind')).toHaveAttribute('aria-label', 'ค้นในวิชานี้');
  await tool(page, 'lrFind');
  await expect(page.locator('#lrQ')).toBeFocused();
  await page.fill('#lrQ', '150');
  await expect(page.locator('#lsTree .ls-tp')).toHaveCount(2);
  await expect(page.locator('#lsTree .ls-tp .ls-snip mark').nth(1)).toHaveText('๑๕๐');
  await page.fill('#lrQ', 'ไม่มีคำนี้แน่นอน');
  await expect(page.locator('#lsTree')).toHaveText('ไม่พบผลลัพธ์');
});

test('พลิกหน้า: หัวข้อไม่ค้างท้ายหน้า · 844px ข้อความอยู่กลางหน้า', async ({ page }) => {
  const md = Array.from({ length: 24 }, (_, i) => (i % 2 ? '## ' : '### ') + 'หัวข้อย่อย ' + i + '\n\nข้อความสั้นหนึ่งบรรทัด\n\nย่อหน้าที่ ' + i + ' ข้อความทดสอบยาวพอให้ขึ้นบรรทัดใหม่บนจอมือถือและจอกว้างอย่างน้อยสองบรรทัดในทุกขนาด').join('\n\n');
  const course = Object.assign({}, COURSE, { lesson: { groups: [], parts: [COURSE.lesson.parts[0], { title: 'บทที่ 2', md }] } });
  await open(page, '#course-nitikam', { 'tanot:law:ui': { read: { pg: 1 } } }, { course });
  await ready(page);
  await openPart(page, 1);
  for (const [w, h] of [[390, 700], [390, 760], [390, 844], [844, 390], [844, 1000], [768, 1024], [1100, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    const measure = () => page.evaluate(() => {
      const col = (e) => Math.round(e.getClientRects()[0].left), bad = [];
      document.querySelectorAll('#lsText :is(h3,h4)').forEach((x) => { if (col(x) !== col(x.nextElementSibling)) bad.push(x.textContent); });
      const s = document.getElementById('lrScroll').getBoundingClientRect(), p = document.querySelector('#lsText p').getBoundingClientRect();
      return { bad, n: document.querySelectorAll('#lsText :is(h3,h4)').length, left: p.left - s.left, right: s.right - p.right };
    });
    await expect.poll(async () => (await measure()).bad, { message: w + 'x' + h }).toEqual([]);
    const r = await measure();
    expect(r.n).toBe(24);
    if (w === 844) expect(Math.abs(r.left - r.right), 'ซ้าย ' + r.left + ' ขวา ' + r.right).toBeLessThan(24);
  }
});

test('กลับไปจุดเดิม: อยู่ในแถบล่าง ไม่ทับข้อความ · โฟกัสของสีกระดาษต่างจากที่เลือก', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '#course-nitikam');
  await ready(page);
  await openPart(page, 0);
  await tool(page, 'lrToc');
  await page.locator('#lsTree .ls-tp').nth(2).click();
  await expect(page.locator('#lrRet')).toBeVisible();
  const box = await page.evaluate(() => { const b = document.getElementById('lrRet').getBoundingClientRect(), f = document.querySelector('.lr-bot').getBoundingClientRect(), n = document.getElementById('lsNext').getBoundingClientRect(); return { inBar: b.top >= f.top && b.bottom <= f.bottom, h: f.height, clear: b.right <= n.left, over: n.right <= innerWidth }; });
  expect(box).toMatchObject({ inBar: true, clear: true, over: true });
  expect(box.h).toBeLessThan(112); // ขีดความคืบหน้า + แถวปุ่ม
  await page.click('#lrRet');
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  await tool(page, 'lrAa');
  const sel = page.locator('.lr-paper button[aria-pressed="true"]');
  await sel.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  const st = await sel.evaluate((b) => { const c = getComputedStyle(b); return { o: c.outlineColor, s: c.boxShadow, style: c.outlineStyle }; });
  expect(st.style).not.toBe('none');
  expect(st.s).not.toContain(st.o);
});

test('ถ้อยคำ: ชื่อหน้า บทเรียน เนติบัณฑิต และแผนวันนี้', async ({ page }) => {
  await open(page, '#allnotes');
  await expect(page.locator('#clNoteCard')).toBeVisible();
  await expect(page.locator('#clRevCard')).toBeHidden(); // ไม่มีการ์ดถึงกำหนด = ไม่มีกล่อง
  await page.goto('/classroom-law.html#settings');
  await expect(page.locator('label[for="bpNeti"]')).toHaveText('เนติบัณฑิต');
  await page.goto('/classroom-law.html#course-nitikam');
  await expect(page.locator('#clSubjTitle')).toBeVisible();
  await expect(page.locator('#clExportPdf')).toHaveText(/^\s*ส่งออก PDF ทั้งวิชา$/);
});

test('หน้าข้างในเต็มจอ: ทบทวนโน้ต เปิดโน้ต ท่องเลข · ปุ่มย้อนกลับปิดชั้น ไม่ออกจากวิชา · สีตามสีเน้นที่ตั้งไว้', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const n = (id, q, dueAt) => ({ id, subj: 'นิติกรรมสัญญา', q, a: 'ตอบ ' + q, createdAt: 1, srsIdx: -1, dueAt });
  const errors = await open(page, '#course-nitikam/notes', { 'tanot:barprep:notes': [n('n1', 'ถาม ก', 1), n('n2', 'ถาม ข', 2), n('n3', 'ถาม ค', 9e12)] });
  const cover = () => page.evaluate(() => { const r = document.getElementById('viewNotes').getBoundingClientRect(), b = document.querySelector('#viewNotes .fx-bot'); return [r.top, r.left, r.width - innerWidth, r.height - innerHeight, document.elementFromPoint(195, 780).closest('.fx-bot') === [...document.querySelectorAll('.fx-bot')].find((x) => x.offsetHeight)]; });
  await expect(page.locator('#bpNoteList .due.on')).toHaveCount(2); // จุดเฉพาะใบที่ถึงกำหนด
  await page.click('#bpReviewBtn');
  expect(await cover()).toEqual([0, 0, 0, 0, true]);
  await expect(page.locator('#clFxR')).toHaveText('1/2');
  for (const s of ['2/2', '']) { await page.click('#bpFlashShow'); await page.click('#bpFlashGood'); await expect(page.locator('#clFxR')).toHaveText(s); }
  await expect(page.locator('.rv-done')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#course-nitikam\/notes$/);
  await expect(page.locator('#viewNotes')).not.toHaveAttribute('data-fx', /./);
  await expect(page.locator('#clRevCard')).toBeHidden();
  // เปิดโน้ต: เลื่อนไปใบถัดไป · แก้แล้วหน้าที่เปิดอยู่เปลี่ยนตาม · ลบแล้วปิดชั้น
  await page.locator('.note-open').first().click();
  expect(await cover()).toEqual([0, 0, 0, 0, true]);
  const first = await page.locator('.note-h').innerText();
  await page.click('[data-nstep="1"]');
  await expect(page.locator('.note-h')).not.toHaveText(first);
  await page.click('.note-edit');
  await page.fill('#bpNoteQ', 'แก้แล้ว');
  await page.click('#bpNoteAdd');
  await expect(page.locator('.note-h')).toHaveText('แก้แล้ว');
  await page.click('#clFxMore'); await page.click('#clNoteDel');
  await page.locator('dialog[open] .danger').click();
  await expect(page.locator('#viewNotes')).not.toHaveAttribute('data-fx', /./);
  await expect(page.locator('.note-item')).toHaveCount(2);
  // สีเน้น = token กลาง
  await page.goto('/classroom-law.html#course-nitikam/exam');
  await exm(page, 'ex');
  const color = () => page.evaluate(() => ['#exqShow', '.fx-hd .no', '.ticks > i.on'].map((s) => getComputedStyle(document.querySelector('#clExamCard ' + s)).backgroundColor));
  const was = await color();
  await page.evaluate(() => document.documentElement.style.setProperty('--ome-accent', 'rgb(180, 40, 90)'));
  await expect.poll(color).toEqual(Array(3).fill('rgb(180, 40, 90)'));
  expect(new Set(was).size).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#clExSeg')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ทุกกล่องที่มีปุ่ม X กดแล้วปิดจริง (มือถือไม่มี Esc)', async ({ page }) => {
  await open(page, '#course-nitikam/exam');
  const bad = await page.evaluate(() => [...document.querySelectorAll('dialog[id]')].filter((d) => d.querySelector('.dialog-head button')).map((d) => {
    d.showModal();
    [...d.querySelectorAll('.dialog-head button')].pop().click();
    const stuck = d.open;
    if (stuck) d.close();
    return [d.id, stuck];
  }));
  expect(bad.length).toBeGreaterThan(8);
  expect(bad.filter((x) => x[1])).toEqual([]);
});
