// @ts-check
// ห้องเรียนกฎหมาย — หน้าอ่านแบบหนังสือ + รายการวิชาในหน้าแรก (ROADMAP แถว 47)
// ข้อความและตัวบททั้งหมดในไฟล์นี้แต่งขึ้นเอง ไม่ใช่เนื้อหาจริง
const { test, expect } = require('@playwright/test');
const { tool } = require('./law-ui.js');
const path = require('path');

const L = require(path.join(__dirname, '..', 'law-calc.js'));

const S3A = 'ผู้ให้คำมั่นสมมติต้องส่งมอบกล่องสีฟ้าภายในเจ็ดวัน นับแต่วันที่อีกฝ่ายแจ้ง', S3B = 'ถ้าส่งมอบไม่ทัน อีกฝ่ายจะขอเลื่อนได้หนึ่งครั้ง พ.ศ. ๒๕๖๐';
const S9 = 'กล่องสมมติที่ส่งมอบแล้วเรียกคืนไม่ได้';
const PACK = { v: 1, code: 'lawyer', name: 'x', src: 'แต่ง', asOf: '2026-01-01', s: [{ n: '3', b: 'หมวด ๑ กล่อง', t: S3A + '\n' + S3B }, { n: '9ทวิ', b: 'หมวด ๑ กล่อง', t: S9 }, { n: '10', b: 'หมวด ๒ อื่นๆ', t: 'ข้อความยาวติดกัน' + 'กขค'.repeat(60) }] };
const LONG = 'คำอธิบายสมมติที่ยาวพอให้ขึ้นหลายบรรทัดบนจอเล็กและจอใหญ่ เพื่อดูว่าหน้าอ่านจัดบรรทัดอย่างไรเมื่อผู้อ่านปรับขนาดตัวอักษรของเว็บ';
const LINES = [
  ['## ', 'คำมั่นสมมติ'], ['', LONG], ['', `**มาตรา 3** ${S3A}`], ['', S3B.replace('๒๕๖๐', '2560')],
  ['', 'มาตรา 3 มีสองวรรค ย่อหน้านี้เป็นคำอธิบาย'], ['### ', 'ข้อยกเว้น'], ['- ', 'กล่องสีแดง'], ['- ', 'กล่องสีเขียว'], ['', 'มาตรา ๙ ทวิ'], ['', S9], ['', LONG + ' จบ'], ['', LONG],
];
const MD = LINES.map((l) => l.join('')).join('\n\n');
const PLAIN = LINES.map((l) => l[1].replace(/\*\*/g, ''));
const crs = (subject) => ({ v: 1, subject, kind: 'summary', topics: {}, exam: [], drill: [], lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: MD }, { title: 'บทที่ 2', md: 'ข้อความสมมติ' }] } });
const P1 = LONG + ' หนึ่ง', P2 = LONG + ' สอง';
const DB = {
  index00001: { v: 1, at: 1, courses: { tanai: { summary: 'course0001' }, vipaeng: { summary: 'course0002' } }, subjects: [{ name: 'วิชาข', outline: 'outline001', files: [{ id: 'text000001', src: 'วิชาข/เล่ม1.pdf', pages: 1, chars: 120, ocr: [] }] }] },
  course0001: crs('tanai'), course0002: crs('vipaeng'),
  outline001: { v: 1, subject: 'วิชาข', files: [{ id: 'lesson0001', k: '0123456789abcdef', text: 'text000001', src: 'วิชาข/เล่ม1.pdf', ch: [{ t: 'บทที่ 1', tp: [['t1', '1.1 สมมติ', 1, 0]] }] }] },
  lesson0001: { v: 1, pn: {}, chapters: [{ t: 'บทที่ 1', topics: [{ id: 't1', t: '1.1 สมมติ', p: 1, paras: [{ t: P1, p: 1 }, { t: P2, p: 1 }] }] }] },
};

async function open(page, { hash = '', seed = {}, raw = {} } = {}) {
  await page.addInitScript(([seed, raw]) => {
    window.TANOT_FILES = { enabled: true };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    Object.keys(seed).forEach((k) => localStorage.setItem(k, JSON.stringify(seed[k])));
    Object.keys(raw).forEach((k) => localStorage.setItem(k, raw[k]));
  }, [seed, Object.assign({ 'ome:lang': 'th' }, raw)]);
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url()), id = u.searchParams.get('latest') === 'index' ? '' : u.searchParams.get('id');
    if (id === '') return r.fulfill({ json: { id: 'index00001' } });
    return DB[id] ? r.fulfill({ json: DB[id] }) : r.fulfill({ status: 404, body: '' });
  });
  await page.route('**/law-packs/index.json', (r) => r.fulfill({ json: { v: 1, packs: { lawyer: { file: 'lawyer-abcdef12.json', sections: 3, asOf: '2026-01-01' } } } }));
  await page.route('**/law-packs/lawyer-abcdef12.json', (r) => r.fulfill({ json: PACK }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html' + hash);
  return errors;
}
async function read(page, opt) {
  const errors = await open(page, opt);
  await page.locator('.cl-subj[data-sid="tanai"] .title a').click();
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page.locator('#lsText .law-q')).toHaveCount(4);
  return errors;
}
const overflow = (page) => page.evaluate(() => {
  const s = document.getElementById('lrScroll'), rd = s && s.offsetWidth ? s.scrollWidth - s.clientWidth : 0;
  return Math.max(document.documentElement.scrollWidth - innerWidth, rd);
});

test('lawQuotes: เครื่องหมายตัวบทเฉพาะข้อความที่ตรงชุดตัวบท · วรรคต่อ · เลขมาตราแยกบรรทัด · คำอธิบายที่ขึ้นต้น "มาตรา" ไม่นับ', () => {
  const p = L.preparePack(PACK, 'lawyer'), q = (...t) => L.lawQuotes(t.map((x) => (typeof x === 'string' ? { t: x } : x)), [p]).map((r) => r && r.n + ':' + r.len);
  expect(q(LONG, 'มาตรา 3 ' + S3A, S3B, LONG)).toEqual([null, '3:7', '3:0', null]);
  expect(q('“มาตรา ๓ ' + S3A.replace(/ /g, '  ') + '”')).toEqual(['3:8']);
  expect(q('มาตรา ๙ ทวิ', S9)).toEqual(['9ทวิ:11', '9ทวิ:0']);
  expect(q({ t: 'มาตรา 3 เรื่องกล่อง', h: true }, S3A)).toEqual([null, '3:0']);
  expect(q('มาตรา 3 เป็นหลักเรื่องกล่อง', S3A)).toEqual([null, null]); // ย่อหน้าอธิบายคั่น = ไม่ต่อ
  expect(q('มาตรา 3', LONG)).toEqual([null, null]);
  expect(q('มาตรา 77 ' + S3A, S3B)).toEqual([null, null]); // เลขไม่ตรงกับข้อความ
  expect(L.lawQuotes([{ t: 'มาตรา 3 ' + S3A }], [])).toEqual([null]);
});

test('บทเรียน: ข้อความครบทุกตัวและลำดับเดิม · เฉพาะตัวบทเยื้องเข้า', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await read(page);
  const blocks = await page.locator('#lsText :is(p,li,h3,h4)').evaluateAll((a) => a.map((e) => ({ t: e.textContent, q: e.classList.contains('law-q'), x: e.getBoundingClientRect().left })));
  expect(blocks.map((b) => b.t)).toEqual(PLAIN);
  expect(await page.locator('#lsText .prose').evaluate((e) => e.textContent)).toBe(PLAIN.join(''));
  expect(blocks.map((b, i) => (b.q ? i : -1)).filter((i) => i >= 0)).toEqual([2, 3, 8, 9]);
  expect(blocks[2].x - blocks[1].x).toBeGreaterThan(15);
  expect(blocks[4].x).toBe(blocks[1].x);
  expect(await page.locator('#lsText .law-no').allTextContents()).toEqual(['มาตรา 3', 'มาตรา ๙ ทวิ']);
  expect(errors).toEqual([]);
});

test('แท็บตัวบท: ข้อความทุกมาตราครบ · เลขมาตราเป็นหัวข้อ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { hash: '#course-tanai/statutes' });
  const texts = () => page.locator('#stList .st-t').evaluateAll((a) => a.map((e) => e.textContent));
  await page.locator('#stList [data-top="0"]').click();
  await expect(page.locator('#stList .st-sec')).toHaveCount(2);
  const t0 = await texts();
  await page.click('.st-next');
  await expect(page.locator('#stList .st-sec')).toHaveCount(1);
  expect([...t0, ...await texts()]).toEqual(PACK.s.map((s) => s.t));
  expect(await page.locator('#stList .st-no').first().evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Noto Serif Thai');
});

test('ไฮไลต์/คั่นหน้าเดิมยังตรงที่เดิม: ข้อความซ้ำ · คร่อมเลขมาตรา · คร่อมย่อหน้า', async ({ page }) => {
  // ตำแหน่งนับจากข้อความล้วนของบทเรียน (รูปแบบที่บันทึกไว้ก่อนแถว 47) ไม่ได้อ่านจากหน้า
  const text = PLAIN.join('\n'), mk = (id, s, e, type = 'hl') => ({ v: 1, id, type, mode: 'course', sid: 'tanai', part: 'บทที่ 1', subj: 'วิชาทนาย', label: 'บทที่ 1', ...L.anchorOf(text, s, e), ...(type === 'hl' ? { color: 1 } : {}), createdAt: 1, updatedAt: 1 });
  const rep = text.lastIndexOf('จอเล็ก'), no = text.indexOf('มาตรา 3 ' + S3A), cross = text.indexOf('แต่วันที่อีกฝ่าย');
  const marks = [mk('mk-aaaa01', rep, rep + 6), mk('mk-aaaa02', no + 3, no + 20), mk('mk-aaaa03', cross, text.indexOf('ถ้าส่งมอบ') + 9), mk('mk-aaaa04', text.indexOf(S9), text.indexOf(S9) + 12, 'bm')];
  const errors = await read(page, { seed: { 'tanot:law:marks': marks } });
  const got = await page.evaluate(() => {
    const out = {}, blocks = [...document.querySelectorAll('#lsText :is(p,li,h3,h4)')];
    document.querySelectorAll('#lsText [data-mk]').forEach((m) => {
      const id = m.getAttribute('data-mk'), b = m.closest('p,li,h3,h4'), r = document.createRange();
      r.setStart(b, 0); r.setEndBefore(m);
      (out[id] = out[id] || []).push([blocks.indexOf(b), r.toString().length, m.textContent]);
    });
    return out;
  });
  const at = (s) => { const pre = text.slice(0, s).split('\n'); return [pre.length - 1, pre[pre.length - 1].length]; };
  expect(got['mk-aaaa01']).toEqual([[...at(rep), 'จอเล็ก']]);
  expect(got['mk-aaaa02'][0].slice(0, 2)).toEqual(at(no + 3));
  expect(got['mk-aaaa02'].map((x) => x[2]).join('')).toBe(text.slice(no + 3, no + 20));
  expect(got['mk-aaaa03'][0].slice(0, 2)).toEqual(at(cross));
  expect(got['mk-aaaa03'].map((x) => x[0])).toEqual([2, 3]);
  expect(got['mk-aaaa03'].map((x) => x[2]).join('\n')).toBe(text.slice(cross, text.indexOf('ถ้าส่งมอบ') + 9));
  expect(got['mk-aaaa04'][0].slice(0, 2)).toEqual([9, 0]);
  expect(errors).toEqual([]);
});

test('ลายมือเดิมยังทับข้อความเดิม: หัวข้อที่เขียนไว้ก่อน = ฟอนต์/ขนาด/ความกว้างเดิม · หัวข้อที่ไม่มีลายมือ = แบบหนังสือ', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  const ink = { v: 1, id: 'ik-aaaa0001', mode: 'lessons', sid: 'ls:วิชาข', part: '0123456789abcdef|t1', blk: 1, bq: P2.replace(/\s+/g, ' ').trim().slice(0, 24), c: 0, w: 0.12, pts: [1, 1, 5, 1], createdAt: 1000 };
  expect(L.cleanInk(ink)).not.toBe(null);
  const look = () => page.evaluate(() => { const e = document.querySelector('#lsText .ls-p'), c = getComputedStyle(e); return { f: c.fontFamily, fs: c.fontSize, w: Math.round(e.getBoundingClientRect().width), old: document.getElementById('viewLessons').hasAttribute('data-inkold') }; });
  await open(page, { hash: '#lessons', seed: { 'tanot:law:ink': [ink] }, raw: { 'ome:size': 'large' } });
  await expect(page.locator('#lsText .ls-p')).toHaveCount(2);
  await expect(page.locator('#lrInk path')).toHaveCount(1);
  const a = await look();
  expect(a.old).toBe(true);
  expect(a.f).not.toContain('Sarabun');
  expect(a.fs).toBe('17px');
  await page.evaluate(() => { localStorage.setItem('tanot:law:ink', '[]'); });
  await page.reload();
  await expect(page.locator('#lsText .ls-p')).toHaveCount(2);
  const b = await look();
  expect(b.old).toBe(false);
  expect(b.f).toMatch(/^"?Sarabun/);
  expect(parseFloat(b.fs)).toBeCloseTo(17 * 1.12, 1);
  expect(b.w).toBeLessThan(a.w);
});

test('หน้าอ่าน: พื้นเดียว · บรรทัด ≤ 72ch · ฟอนต์หัวข้อ/เนื้อความ · ปุ่มครบและ ≥ 40px', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await read(page);
  const o = await page.evaluate(() => {
    const cs = (s) => getComputedStyle(document.querySelector(s)), p = document.querySelector('#lsText p'), c = document.createElement('span');
    c.style.cssText = 'display:inline-block;width:72ch'; p.appendChild(c);
    const ch = c.getBoundingClientRect().width; c.remove();
    return { bg: ['.lr', '.lr-top', '.lr-bot'].map((s) => cs(s).backgroundColor), w: p.getBoundingClientRect().width, ch, h: cs('#lsTitle').fontFamily, h3: cs('#lsText h3').fontFamily, b: cs('#lsText p').fontFamily, lh: parseFloat(cs('#lsText p').lineHeight) / parseFloat(cs('#lsText p').fontSize), ls: cs('#lsText p').letterSpacing };
  });
  expect(new Set(o.bg).size, String(o.bg)).toBe(1);
  expect(o.w).toBeLessThanOrEqual(o.ch + 1);
  expect(o.h).toContain('Noto Serif Thai'); expect(o.h3).toContain('Noto Serif Thai');
  expect(o.b).toMatch(/^"?Sarabun/);
  expect(o.lh).toBeGreaterThanOrEqual(1.75); expect(o.lh).toBeLessThanOrEqual(1.9);
  expect(o.ls).toBe('normal');
  for (const id of ['lrBack', 'lrToc', 'lrFind', 'lrMark', 'lrPen', 'lrAa', 'lsPrev', 'lsPlay', 'lrProg', 'lsNext']) {
    const r = await page.locator('#' + id).boundingBox();
    expect(Math.min(r.width, r.height), id).toBeGreaterThanOrEqual(40);
  }
});

test('มือถือ: ค้นอยู่ในสารบัญ · แถบบนเหลือชื่อเดียว · ขอบ 18px · ตัวบทเยื้องซ้ายอย่างเดียว — จอที่เขียนลายมือได้คงเดิม', async ({ page }) => {
  const g = () => page.evaluate(() => {
    const vis = (s) => document.querySelector(s).getClientRects().length > 0, sc = document.getElementById('lrScroll');
    const q = getComputedStyle(document.querySelector('#lsText p.law-q')), f = parseFloat(q.fontSize);
    return { find: vis('#lrFind'), crumb: vis('#lsCrumb'), name: vis('#lrName'), px: getComputedStyle(sc).paddingLeft, l: Math.round(parseFloat(q.marginLeft) / f * 10) / 10, r: Math.round(parseFloat(q.marginRight) / f * 10) / 10 };
  });
  await page.setViewportSize({ width: 390, height: 700 });
  await read(page);
  expect(await g()).toEqual({ find: false, crumb: true, name: false, px: '18px', l: 1.2, r: 0 });
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.evaluate(() => { const s = document.getElementById('lrScroll'); s.scrollTop = 300; });
  await expect(page.locator('#lsCrumb')).toBeHidden();
  await expect(page.locator('#lrName')).toBeVisible();
  await tool(page, 'lrToc');
  await page.fill('#lrQ', 'จอเล็ก');
  await expect(page.locator('#lsTree .ls-tp').first()).toBeVisible();
  await page.keyboard.press('Escape');
  for (const [w, px] of [[768, '16px'], [600, '14px']]) {
    await page.setViewportSize({ width: w, height: 900 });
    await expect(page.locator(w > 700 ? '#lrFind' : '#lrMore')).toBeVisible();
    const o = await g();
    expect([o.px, o.l, o.r]).toEqual([px, 1.6, 1.6]);
  }
});

test('ฟอนต์ที่ผู้ใช้เลือกเองใช้กับเนื้อความ · หัวข้อคงเดิม', async ({ page }) => {
  await read(page, { raw: { 'ome:font': 'anuphan' } });
  expect(await page.locator('#lsText p').first().evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Hanken Grotesk"?, Anuphan/);
  expect(await page.locator('#lsTitle').evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Noto Serif Thai');
});

test('ตัวอักษร "ใหญ่" ที่ 360: ขนาดตามจริงและไม่ล้น ทั้งหน้าแรก บทเรียน ตัวบท', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, { raw: { 'ome:size': 'large' }, seed: { 'tanot:law:pos': { tanai: { part: 'บทที่ 1', frac: 0, label: 'บทที่ 1 ' + LONG, at: 5 } } } });
  await expect(page.locator('#clNow [data-cont="tanai"]')).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.locator('.cl-subj[data-sid="tanai"] .title a').click();
  await page.locator('#clLessonBody .lt-go').click();
  await expect(page.locator('#lsText .law-q')).toHaveCount(4);
  expect(await page.locator('#lsText p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeCloseTo(17 * 1.12, 1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.click('#lrBack');
  await page.evaluate(() => { location.hash = '#course-tanai/statutes'; });
  await page.locator('#stList [data-top="1"]').click();
  await expect(page.locator('#stList .st-sec')).toHaveCount(1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test('หน้าแรก: กลุ่มวิชาเรียงตามสนามที่ใกล้สุด · หลังกล่องวันนี้และวันสอบ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const groups = () => page.locator('.cl-grp').evaluateAll((a) => a.map((g) => [g.querySelector('h2').textContent, ...[...g.querySelectorAll('.cl-subj')].map((r) => r.dataset.sid)]));
  await open(page, { seed: { 'tanot:barprep:examdates': { lawyer: { examDate: day(90) }, neti2: { examDate: day(30) } } } });
  await expect(page.locator('.cl-subj')).toHaveCount(9);
  const neti = ['เนติบัณฑิต ภาค 2', 'vipaeng'], law = ['ตั๋วทนายความ', 'tanai']; // ทุกวิชามีสนามแล้ว = ไม่มีกลุ่ม "วิชาอื่น"
  await expect(page.locator('#clSubjGrid details .cl-subj')).toHaveCount(7); // ยังไม่มีเนื้อหา = พับท้ายกล่อง
  expect(await groups()).toEqual([neti, law]);
  await page.evaluate((d) => localStorage.setItem('tanot:barprep:examdates', JSON.stringify({ lawyer: { examDate: d } })), day(10));
  await page.reload();
  await expect(page.locator('.cl-subj')).toHaveCount(9);
  await expect(page.locator('#clSubjGrid details .cl-subj')).toHaveCount(7);
  expect(await groups()).toEqual([law, neti]);
  const y = await page.evaluate(() => ['clToday', 'clExams', 'clSubjGrid'].map((i) => document.getElementById(i).getBoundingClientRect().top));
  expect(y).toEqual([...y].sort((a, b) => a - b));
});

test.describe('แถววิชา: แตะ', () => {
  test.use({ hasTouch: true });
  test('แตะที่ว่างของแถว = เปิดวิชา · ปุ่มในกล่องวันนี้ = อ่านต่อ', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const row = page.locator('.cl-subj[data-sid="tanai"]');
    await expect(row.locator('.v')).toBeVisible();
    const h = (await row.boundingBox()).height;
    expect(h).toBeGreaterThanOrEqual(48);
    await row.tap({ position: { x: 150, y: h - 4 } });
    await expect(page).toHaveURL(/#course-tanai$/);
    await expect(page.locator('#viewLessons')).toBeHidden();
    await page.goBack();
    await page.locator('#clNow [data-cont]').tap();
    await expect(page.locator('#viewLessons')).toBeVisible();
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
  });
});

test('แถววิชา: คีย์บอร์ด Tab → Enter เปิดวิชา · แถวละจุดหยุดเดียว', async ({ page }) => {
  await open(page);
  await expect(page.locator('.cl-subj[data-sid="vipaeng"] .v')).toBeVisible();
  await page.locator('#clRefSearch').focus();
  for (let i = 0; i < 10 && !(await page.evaluate(() => !!document.activeElement.closest('.cl-subj[data-sid="vipaeng"]'))); i++) await page.keyboard.press('Tab');
  const at = () => page.evaluate(() => { const e = document.activeElement; return [e.closest('.cl-subj').dataset.sid, e.tagName]; });
  expect(await at()).toEqual(['vipaeng', 'A']);
  expect(await page.evaluate(() => getComputedStyle(document.activeElement, '::after').outlineStyle)).toBe('solid');
  await page.keyboard.press('Tab');
  expect((await at())[0]).not.toBe('vipaeng');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#course-vipaeng$/);
});

test('สถานะเนื้อหาที่เหมือนกันทุกวิชา (ยังไม่เข้าสู่ระบบ) บอกครั้งเดียว · ทุกแถวยังเปิดวิชาได้', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/classroom-law.html');
  await expect(page.locator('#clSubjGrid [role="status"]')).toHaveCount(1);
  await expect(page.locator('.cl-subj .title a')).toHaveCount(9);
});
