// @ts-check
// ห้องเรียนกฎหมาย — ไฮไลต์ + คั่นหน้า + ตำแหน่งอ่านค้างของโหมดอ่าน (ROADMAP แถว 9g2 S4)
// known-answer ของ LawCalc (marks/pos/การ์ดไฮไลต์) + หน้า classroom-law (บทเรียน/บทสรุป) + review.html + ซิงก์ 2 เครื่อง (พอร์ต 8152)
// ข้อความทั้งหมดในเทสต์นี้แต่งขึ้นเอง ไม่ใช่เนื้อหาจริง
const { test, expect } = require('@playwright/test');
const { tool } = require('./law-ui.js');
const path = require('path');
const fs = require('fs');

const L = require(path.join(__dirname, '..', 'law-calc.js'));

test.describe('law-calc.js — ไฮไลต์/คั่นหน้า', () => {
  test('markId / cleanMark: รูปแบบ id · ชนิด/โหมด · ตัดความยาว · ข้อมูลเสียถูกทิ้ง', () => {
    expect(L.markId(1000, 0)).toBe('mk-rs0000');
    expect(L.markId(36 ** 4, 0.5)).toMatch(/^mk-10000[0-9a-z]{4}$/);
    const ok = { id: 'mk-abc123', type: 'hl', mode: 'lessons', sid: 'ls:วิชา', part: 'k|t1', quote: 'สัญญา', pre: 'x'.repeat(50), post: 'ย', at: 3.7, color: 2, note: ' ', createdAt: 5 };
    const c = L.cleanMark(ok);
    expect(c).toMatchObject({ v: 1, id: 'mk-abc123', type: 'hl', color: 2, at: 3, createdAt: 5, updatedAt: 5 });
    expect(c.pre.length).toBe(32);
    expect('note' in c).toBe(false); // โน้ตว่าง = ไม่เก็บ
    expect(L.cleanMark({ ...ok, color: 7 }).color).toBe(0);
    expect(L.cleanMark({ ...ok, type: 'bm', frac: 3 })).toMatchObject({ type: 'bm', frac: 1 });
    expect('color' in L.cleanMark({ ...ok, type: 'bm' })).toBe(false);
    for (const bad of [null, {}, { ...ok, id: 'x-1' }, { ...ok, id: 'mk-AB' }, { ...ok, type: 'zz' }, { ...ok, mode: 'other' }, { ...ok, sid: '__proto__' }, { ...ok, part: '' }, { ...ok, quote: '  ' }]) {
      expect(L.cleanMark(bad)).toBe(null);
    }
    expect(L.cleanMark({ ...ok, quote: 'ก'.repeat(6000) }).quote.length).toBe(L.MAX_QUOTE);
    expect(L.cleanMarks([ok, ok, { ...ok, id: 'mk-zzz999' }, 'x']).map((m) => m.id)).toEqual(['mk-abc123', 'mk-zzz999']);
  });

  test('anchorOf / locate: ข้อความซ้ำเลือกจากข้อความก่อน/หลัง · เสมอกันเลือกใกล้ตำแหน่งเดิม · เนื้อหาเปลี่ยนก็ตามเจอ · หาไม่เจอ = null', () => {
    const t = 'ก ข สัญญา ค ง | จ ฉ สัญญา ช ซ';
    const s2 = t.lastIndexOf('สัญญา');
    const a = L.anchorOf(t, s2, s2 + 5);
    expect(a).toEqual({ quote: 'สัญญา', pre: t.slice(0, s2), post: ' ช ซ', at: s2 });
    expect(L.locate(t, a)).toEqual({ start: s2, end: s2 + 5 });
    // เพิ่มข้อความข้างหน้า → ตำแหน่งเลื่อน แต่ยังเจอจุดเดิมจากบริบท
    const t2 = 'คำนำใหม่ ' + t;
    expect(L.locate(t2, a)).toEqual({ start: s2 + 9, end: s2 + 14 });
    // ไม่มีบริบท → ใกล้ at ที่สุด
    expect(L.locate(t, { quote: 'สัญญา', at: 1 })).toEqual({ start: t.indexOf('สัญญา'), end: t.indexOf('สัญญา') + 5 });
    expect(L.locate(t, { quote: 'ไม่มี', at: 0 })).toBe(null);
    expect(L.locate(t, { quote: '' })).toBe(null);
    expect(L.locate(null, a)).toBe(null);
  });

  test('nudge: ขยาย/หดทีละคำ · ช่วงไม่ว่าง · สุดขอบไม่เปลี่ยน', () => {
    const starts = [0, 4, 9, 14], ends = [3, 8, 13, 18];
    expect(L.nudge(4, 8, 's', -1, starts, ends)).toEqual({ start: 0, end: 8 });
    expect(L.nudge(4, 8, 'e', 1, starts, ends)).toEqual({ start: 4, end: 13 });
    expect(L.nudge(4, 13, 'e', -1, starts, ends)).toEqual({ start: 4, end: 8 });
    expect(L.nudge(4, 8, 'e', -1, starts, ends)).toEqual({ start: 4, end: 8 }); // หดจนว่างไม่ได้
    expect(L.nudge(4, 8, 's', 1, starts, ends)).toEqual({ start: 4, end: 8 });
    expect(L.nudge(0, 3, 's', -1, starts, ends)).toEqual({ start: 0, end: 3 });
    expect(L.nudge(9, 18, 'e', 1, starts, ends)).toEqual({ start: 9, end: 18 });
  });

  test('hlCard: id ตายตัว · หน้า = โน้ตหรือที่มา · แก้แล้วไม่ล้าง FSRS · ผ่าน cleanCard ไปกลับ', () => {
    const m = { id: 'mk-k1x0001', type: 'hl', mode: 'course', sid: 'nitikam', part: 'บทที่ 1', subj: 'นิติกรรม', label: 'บทที่ 1', crumb: 'นิติกรรม · ภาค 1', quote: 'ข้อความที่ไฮไลต์', createdAt: 1 };
    expect(L.hlCardId(m.id)).toBe('hl-k1x0001');
    expect(L.hlCardId('bad')).toBe('');
    const c = L.hlCard(m, 100, null);
    expect(c).toEqual({ id: 'hl-k1x0001', kind: 'hl', ref: 'mk-k1x0001', front: 'นิติกรรม · บทที่ 1', back: 'ข้อความที่ไฮไลต์', sub: 'นิติกรรม · ภาค 1', createdAt: 100, dueAt: 100 });
    const reviewed = { ...c, reps: 3, stability: 9, dueAt: 999, lastReview: 50 };
    const c2 = L.hlCard({ ...m, note: 'คำถามของฉัน' }, 200, reviewed);
    expect(c2).toMatchObject({ front: 'คำถามของฉัน', sub: 'นิติกรรม · บทที่ 1', reps: 3, stability: 9, dueAt: 999, lastReview: 50, createdAt: 100 });
    expect(L.cleanCard(c2)).toMatchObject({ id: 'hl-k1x0001', kind: 'hl', front: 'คำถามของฉัน', back: 'ข้อความที่ไฮไลต์', reps: 3 });
    expect(L.cleanCard({ ...c2, ref: 'mk-other00' })).toBe(null);
    expect(L.cleanCard({ ...c2, back: ' ' })).toBe(null);
    expect(L.hlCard({ ...m, type: 'bm' }, 1, null)).toBe(null);
  });

  test('marksMd: วิชา → หัวข้อ → เรียงตามตำแหน่ง · โน้ต · คั่นหน้า · ข้อความหลายบรรทัดเป็น blockquote', () => {
    const base = { mode: 'lessons', sid: 'ls:ก', subj: 'วิชาก', createdAt: 1 };
    const md = L.marksMd([
      { ...base, id: 'mk-aaaa02', type: 'hl', part: 'f|t1', label: 'หัวข้อ 1', crumb: 'เล่ม1 · บท 1', quote: 'บรรทัดหนึ่ง\nบรรทัดสอง', at: 20, note: 'จำ' },
      { ...base, id: 'mk-aaaa01', type: 'bm', part: 'f|t1', label: 'หัวข้อ 1', quote: 'ต้นย่อหน้า  ยาว', at: 5 },
      { ...base, id: 'mk-aaaa03', type: 'hl', sid: 'nitikam', mode: 'course', subj: 'นิติกรรม', part: 'บทที่ 2', label: 'บทที่ 2', quote: 'ข้อสอง', at: 0 },
    ], { title: 'ไฮไลต์', bookmark: 'คั่นหน้า', note: 'โน้ต' });
    expect(md).toBe([
      '# ไฮไลต์', '', '## วิชาก', '', '### หัวข้อ 1', '', '*เล่ม1 · บท 1*', '',
      '- คั่นหน้า: ต้นย่อหน้า ยาว', '', '> บรรทัดหนึ่ง', '> บรรทัดสอง', '', 'โน้ต: จำ', '',
      '## นิติกรรม', '', '### บทที่ 2', '', '> ข้อสอง', '',
    ].join('\n'));
  });

  test('cleanPos: ทิ้งคีย์อันตราย/รูปแบบผิด · frac ถูกบีบ 0–1', () => {
    const bad = JSON.parse('{"__proto__":{"part":"x","at":1}}');
    expect(L.cleanPos({ ...bad, a: { part: 'p', frac: 4, label: 'L', at: 9 }, b: { part: '', at: 1 }, c: 'x', d: { part: 'q' } })).toEqual({ a: { part: 'p', frac: 1, label: 'L', at: 9 } });
    expect(L.cleanPos(null)).toEqual({});
  });
});

// ── หน้า: บทเรียน (lessons) ───────────────────────────────────────────────────────────────
const K1 = '0123456789abcdef', K2 = 'fedcba9876543210';
const P1 = 'สัญญาเกิดเมื่อคำเสนอและคำสนองถูกต้องตรงกัน';
const P2 = 'คำเสนอที่กำหนดระยะเวลาให้ทำคำสนอง ถอนไม่ได้ภายในเวลานั้น';
const LES1 = { v: 1, pn: {}, chapters: [{ t: 'บทที่ 1 สัญญา', topics: [
  { id: 't1', t: '1.1 การเกิดสัญญา', p: 1, paras: [{ t: P1, p: 1 }, { t: P2, p: 1 }, { t: 'ตัวอย่างสมมุติ นายเอเสนอขายรถให้นายบี', p: 2 }] },
  { id: 't2', t: '1.2 หัวข้อที่สอง', p: 3, paras: [{ t: 'ข้อความหัวข้อที่สองแบบสมมุติ', p: 3 }] },
] }] };
const LES2 = { v: 1, pn: {}, chapters: [{ t: 'บทที่ 2 คดี', topics: [{ id: 'a1', t: 'การฟ้อง', p: 1, paras: [{ t: 'ข้อความไฟล์สองแบบสมมุติ', p: 1 }] }] }] };
const OUT = { v: 1, subject: 'วิชาข', files: [
  { id: 'lesson0001', k: K1, text: 'text000001', src: 'วิชาข/เล่ม1.pdf', ch: [{ t: 'บทที่ 1 สัญญา', tp: [['t1', '1.1 การเกิดสัญญา', 1, 0], ['t2', '1.2 หัวข้อที่สอง', 3, 0]] }] },
  { id: 'lesson0002', k: K2, text: 'text000002', src: 'วิชาข/เล่ม2.pdf', ch: [{ t: 'บทที่ 2 คดี', tp: [['a1', 'การฟ้อง', 1, 0]] }] },
] };
const IDX = { v: 1, at: 1, courses: {}, subjects: [
  { name: 'วิชาข', outline: 'outline001', files: [
    { id: 'text000001', src: 'วิชาข/เล่ม1.pdf', pages: 3, chars: 120, ocr: [] },
    { id: 'text000002', src: 'วิชาข/เล่ม2.pdf', pages: 1, chars: 30, ocr: [] }] },
] };
const SID = 'ls:วิชาข', PART1 = K1 + '|t1';

async function open(page, { lang = 'th', seed, sync, hash = '#lessons', bodies } = {}) {
  await page.addInitScript((s) => {
    window.TANOT_FILES = { enabled: true };
    if (s.sync) window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', s.lang);
    Object.keys(s.seed || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(s.seed[k])));
  }, { lang, seed, sync });
  const hits = { ocr: 0 };
  await page.route('**/api/ocr**', (r) => { hits.ocr++; return r.fulfill({ status: 500, body: '{}' }); });
  await page.route('**/api/files**', (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.get('latest') === 'index') return route.fulfill({ json: { id: 'index00001' } });
    const body = Object.assign({ index00001: IDX, outline001: OUT, lesson0001: LES1, lesson0002: LES2 }, bodies || {})[u.searchParams.get('id')];
    return body ? route.fulfill({ json: body }) : route.fulfill({ status: 404, body: '' });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html' + hash);
  if (hash === '#lessons') await expect(page.locator('#lsTitle')).toHaveText(/./);
  return { errors, hits };
}
// เลือกข้อความในย่อหน้าที่ i ตำแหน่ง [s, e) (เหมือนผู้ใช้ลากเลือก)
async function select(page, i, s, e) {
  await page.evaluate(([i, s, e]) => {
    // ตำแหน่งในข้อความของย่อหน้า → text node (ย่อหน้าที่ห่อไฮไลต์แล้วมีหลาย node)
    const p = document.querySelectorAll('#lsText .ls-p')[i], w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), r = document.createRange();
    let at = 0, sOk = false;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const len = n.nodeValue.length;
      if (!sOk && s <= at + len) { r.setStart(n, s - at); sOk = true; }
      if (sOk && e <= at + len) { r.setEnd(n, e - at); break; }
      at += len;
    }
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }, [i, s, e]);
  await expect(page.locator('#lrSel')).toBeVisible();
}
const marks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:marks') || '[]'));
const cards = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:cards') || '[]'));
async function waitMarks(page, fn) { await expect.poll(async () => fn(await marks(page))).toBe(true); }

test.describe('หน้า: ไฮไลต์ในโหมดอ่าน (บทเรียน)', () => {
  test('มือถือ 390: เลือกข้อความ → แถบใต้ช่วง → ไฮไลต์ 1 แตะ · ทับกัน = รวม · แผ่นแก้ สี/โน้ต/ช่วง/การ์ด · ลบแล้วเลิกทำ · โหลดใหม่ยังอยู่', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { errors, hits } = await open(page);
    await expect(page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await select(page, 0, 0, 5);
    // แถบอยู่ใต้ช่วงที่เลือก (เมนูของ iOS อยู่เหนือ) และไม่ล้นจอ
    const geo = await page.evaluate(() => {
      const r = getSelection().getRangeAt(0).getBoundingClientRect(), b = document.getElementById('lrSel').getBoundingClientRect();
      return { selBottom: r.bottom, barTop: b.top, barRight: b.right, w: innerWidth };
    });
    expect(geo.barTop).toBeGreaterThan(geo.selBottom);
    expect(geo.barRight).toBeLessThanOrEqual(geo.w);
    await page.click('[data-lrsel="hl"]');
    await expect(page.locator('#lrSel')).toBeHidden();
    await expect(page.locator('mark.lr-hl')).toHaveText(['สัญญา']);
    let m = (await marks(page))[0];
    expect(m).toMatchObject({ type: 'hl', mode: 'lessons', sid: SID, part: PART1, quote: 'สัญญา', pre: '', at: 0, color: 0, subj: 'วิชาข', label: '1.1 การเกิดสัญญา' });
    expect(m.post.startsWith('เกิดเมื่อ')).toBe(true);
    // เลือกทับบางส่วน → รวมเป็นช่วงเดียว (id เดิม)
    await select(page, 0, 3, 12);
    await page.click('[data-lrsel="hl"]');
    await expect(page.locator('mark.lr-hl')).toHaveCount(1);
    await waitMarks(page, (a) => a.length === 1 && a[0].quote === P1.slice(0, 12) && a[0].id === m.id);
    // ข้ามย่อหน้า: ข้อความที่อ้างมีขึ้นบรรทัด
    await page.evaluate(() => {
      const ps = document.querySelectorAll('#lsText .ls-p'), r = document.createRange();
      r.setStart(ps[0].lastChild, ps[0].lastChild.length - 4); r.setEnd(ps[1].firstChild, 6);
      getSelection().removeAllRanges(); getSelection().addRange(r);
    });
    await expect(page.locator('#lrSel')).toBeVisible();
    await page.click('[data-lrsel="hl"]');
    await waitMarks(page, (a) => a.length === 2 && a.some((x) => x.quote === P1.slice(-4) + '\n' + P2.slice(0, 6)));
    await expect(page.locator('mark.lr-hl')).toHaveCount(3); // ช่วงที่ 2 ห่อ 2 ย่อหน้า

    // แตะไฮไลต์ → แผ่นแก้
    await page.locator('mark.lr-hl').first().click();
    await expect(page.locator('#lrMkDlg')).toBeVisible();
    await expect(page.locator('#lrMkQ')).toHaveText(P1.slice(0, 12));
    await expect(page.locator('mark.lr-hl').first()).toHaveClass(/\bon\b/);
    await page.click('[data-lrc="2"]');
    await expect(page.locator('mark.lr-hl').first()).toHaveAttribute('data-c', '2');
    await waitMarks(page, (a) => a.find((x) => x.id === m.id).color === 2);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ui')).read.hc)).toBe(2);
    await page.fill('#lrMkNote', 'คำถาม: สัญญาเกิดเมื่อไร');
    await waitMarks(page, (a) => a.find((x) => x.id === m.id).note === 'คำถาม: สัญญาเกิดเมื่อไร');
    await expect(page.locator('mark.lr-hl').first()).toHaveClass(/has-note/);
    // ขยายท้าย 1 คำ
    await page.click('[data-lrn="e1"]');
    await waitMarks(page, (a) => a.find((x) => x.id === m.id).quote.length > 12);
    m = (await marks(page)).find((x) => x.id === m.id);
    expect(P1.startsWith(m.quote)).toBe(true);
    await expect(page.locator('#lrMkQ')).toHaveText(m.quote);
    // ทำเป็นการ์ด
    await expect(page.locator('#lrMkCardLbl')).toHaveText('ทำเป็นการ์ดทบทวน');
    await page.click('#lrMkCard');
    await expect(page.locator('#lrMkCardLbl')).toHaveText('มีการ์ดทบทวนแล้ว');
    const cid = 'hl-' + m.id.slice(3);
    let c = (await cards(page)).find((x) => x.id === cid);
    expect(c).toMatchObject({ kind: 'hl', ref: m.id, front: 'คำถาม: สัญญาเกิดเมื่อไร', back: m.quote, sub: 'วิชาข · 1.1 การเกิดสัญญา' });
    // ทบทวนไปแล้ว → แก้โน้ต = หน้าการ์ดเปลี่ยน FSRS คงเดิม
    await page.evaluate((cid) => {
      const a = JSON.parse(localStorage.getItem('tanot:law:cards'));
      a.find((x) => x.id === cid).reps = 2;
      localStorage.setItem('tanot:law:cards', JSON.stringify(a));
    }, cid);
    await page.fill('#lrMkNote', 'คำถามใหม่');
    await expect.poll(async () => (await cards(page)).find((x) => x.id === cid).front).toBe('คำถามใหม่');
    expect((await cards(page)).find((x) => x.id === cid).reps).toBe(2);
    // เอาการ์ดออก: ทบทวนแล้ว → ถามก่อน
    await page.click('#lrMkCard');
    await page.locator('dialog[open]:not(#lrMkDlg) .dialog-foot .btn.danger').click();
    await expect.poll(async () => (await cards(page)).some((x) => x.id === cid)).toBe(false);
    await expect(page.locator('#lrMkCardLbl')).toHaveText('ทำเป็นการ์ดทบทวน');
    // ลบ → toast เลิกทำ
    await page.click('#lrMkDel');
    await expect(page.locator('#lrMkDlg')).toBeHidden();
    await expect(page.locator('mark.lr-hl')).toHaveCount(2);
    await page.locator('.toast button', { hasText: 'เลิกทำ' }).click();
    await expect(page.locator('mark.lr-hl')).toHaveCount(3);
    await waitMarks(page, (a) => a.length === 2 && a.some((x) => x.id === m.id && x.note === 'คำถามใหม่'));
    // โหลดใหม่ → วาดจากที่เก็บ (ข้อความต้นฉบับไม่เปลี่ยน)
    await page.reload();
    await expect(page.locator('mark.lr-hl')).toHaveCount(3);
    await expect(page.locator('#lsText .ls-p').first()).toHaveText(P1);
    expect(hits.ocr).toBe(0);
    expect(errors).toEqual([]);
  });

  test('โน้ตจากแถบ = ไฮไลต์ + เปิดช่องโน้ต · คัดลอก · หาตำแหน่งไม่พบ = ไม่วาด + ป้ายในรายการ (ไม่ลบ) · ไฮไลต์ซ้อนจากที่เก็บไม่ห่อซ้ำ', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 390, height: 844 });
    const base = { v: 1, type: 'hl', mode: 'lessons', sid: SID, part: PART1, subj: 'วิชาข', label: '1.1 การเกิดสัญญา', crumb: '', color: 1, createdAt: 1, updatedAt: 1 };
    const seed = { 'tanot:law:marks': [
      { ...base, id: 'mk-lost0001', quote: 'ข้อความที่ไม่มีแล้ว', pre: '', post: '', at: 0 },
      { ...base, id: 'mk-dup00001', quote: 'คำเสนอและ', pre: 'สัญญาเกิดเมื่อ', post: '', at: 14 },
      { ...base, id: 'mk-dup00002', quote: 'เสนอและคำสนอง', pre: 'สัญญาเกิดเมื่อคำ', post: '', at: 17 },
    ] };
    const { errors } = await open(page, { seed });
    await expect(page.locator('mark.lr-hl')).toHaveCount(2);
    await expect(page.locator('#lsText .ls-p').first()).toHaveText(P1);
    await expect(page.locator('mark.lr-hl[data-mk="mk-lost0001"]')).toHaveCount(0);
    await tool(page, 'lrToc');
    await page.click('#lrTabMk');
    await expect(page.locator('#lrQ')).toHaveAttribute('placeholder', 'ค้นไฮไลต์และโน้ต');
    await expect(page.locator('[data-mkgo="mk-lost0001"] .badge')).toHaveText('หาตำแหน่งไม่พบ');
    // แตะรายการที่หาไม่พบ (หัวข้อนี้) = เปิดแผ่นแก้ให้ลบ/แก้โน้ตได้
    await page.click('[data-mkgo="mk-lost0001"]');
    await expect(page.locator('#lrMkDlg')).toBeVisible();
    await expect(page.locator('[data-lrn="e1"]')).toBeDisabled();
    await page.click('#lrMkDlg [data-lrx]');
    expect((await marks(page)).length).toBe(3);
    // โน้ตจากแถบ
    await select(page, 2, 0, 8);
    await page.click('[data-lrsel="note"]');
    await expect(page.locator('#lrMkDlg')).toBeVisible();
    await expect(page.locator('#lrMkNote')).toBeFocused();
    await expect(page.locator('#lrMkQ')).toHaveText('ตัวอย่าง');
    await page.keyboard.press('Escape');
    // คัดลอก
    await select(page, 1, 0, 6);
    await page.click('[data-lrsel="copy"]');
    await expect(page.locator('.toast')).toContainText('คัดลอกแล้ว');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('คำเสนอ');
    expect(errors).toEqual([]);
  });

  test('คั่นหน้า 1 แตะ · ลิ้นชักแท็บคั่นหน้า·ไฮไลต์ ค้นได้ · แตะแล้วไปที่ตำแหน่ง + กลับไปจุดเดิม · ส่งออก .md · สลับ %/เวลา · บรรทัดตำแหน่งตอนซ่อนแถบ', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { errors } = await open(page);
    await expect(page.locator('#lrMark')).toHaveAttribute('aria-pressed', 'false');
    await tool(page, 'lrMark');
    await expect(page.locator('#lrMark')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lsText .lr-bmi')).toHaveCount(1);
    await expect(page.locator('#lsText .ls-p').first()).toHaveText(P1); // ไอคอนไม่ปนในข้อความ
    await waitMarks(page, (a) => a.length === 1 && a[0].type === 'bm' && a[0].quote === P1.slice(0, 41) + '\n' + P2.slice(0, 18) || (a.length === 1 && a[0].type === 'bm'));
    // กดอีกครั้ง = เอาออก แล้วคั่นใหม่
    await tool(page, 'lrMark');
    await expect(page.locator('#lsText .lr-bmi')).toHaveCount(0);
    await waitMarks(page, (a) => a.length === 0);
    await tool(page, 'lrMark');
    await select(page, 1, 0, 6);
    await page.click('[data-lrsel="hl"]');
    // ไปไฟล์ 2
    await page.click('#lsNext'); await page.click('#lsNext');
    await expect(page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await expect(page.locator('#lrMark')).toHaveAttribute('aria-pressed', 'false');
    await tool(page, 'lrToc');
    await page.click('#lrTabMk');
    await expect(page.locator('#lrMkList .list-row')).toHaveCount(2);
    await expect(page.locator('#lrMkList .lr-mk-head .mini')).toHaveText('2 รายการ');
    await page.fill('#lrQ', 'ถูกต้องตรงกัน');
    await expect(page.locator('#lrMkList .list-row')).toHaveCount(1);
    await page.fill('#lrQ', '');
    // ส่งออก .md
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-mkexport]')]);
    expect(dl.suggestedFilename()).toMatch(/^law-highlights-\d{8}\.md$/);
    const md = fs.readFileSync(await dl.path(), 'utf8');
    expect(md).toContain('# ไฮไลต์และโน้ต — เรียนกฎหมาย');
    expect(md).toContain('## วิชาข');
    expect(md).toContain('### 1.1 การเกิดสัญญา');
    expect(md).toContain('> คำเสนอ');
    expect(md).toContain('- คั่นหน้า: ');
    // แตะไฮไลต์ในรายการ → เปิดหัวข้อนั้น + เลื่อนไปที่ไฮไลต์ + ปุ่มกลับไปจุดเดิม
    await page.locator('#lrMkList .list-row').first().click();
    await expect(page.locator('#lrTocDlg')).toBeHidden();
    await expect(page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await expect(page.locator('#lrRet')).toBeVisible();
    await expect(page.locator('#lrRet')).toHaveText(/กลับไปจุดเดิม/);
    await page.click('#lrRet');
    await expect(page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await expect(page.locator('#lrRet')).toBeHidden();
    // สารบัญ → กลับไปจุดเดิม
    await tool(page, 'lrToc');
    await expect(page.locator('#lrTabToc')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#lrQ')).toHaveAttribute('placeholder', 'ค้นในวิชานี้');
    const det = page.locator('details.ls-file[data-lsfile="lesson0001"]');
    if (!(await det.evaluate((d) => d.open))) await det.locator('summary').click();
    await page.click('[data-lstp="lesson0001|t2"]');
    await expect(page.locator('#lsTitle')).toHaveText('1.2 หัวข้อที่สอง');
    await expect(page.locator('#lrRet')).toBeVisible();
    await page.click('#lsPrev');
    await expect(page.locator('#lrRet')).toBeHidden();
    // แตะความคืบหน้า = สลับ หัวข้อ i/n → เวลาในหัวข้อ → เวลาทั้งวิชา → หัวข้อ i/n (จำไว้)
    await expect(page.locator('#lrPct')).toHaveText('หัวข้อ 1/3');
    await page.click('#lrProg');
    await expect(page.locator('#lrPct')).toHaveText(/ในหัวข้อนี้$/);
    await page.click('#lrProg');
    await expect(page.locator('#lrPct')).toHaveText(/ในวิชานี้$/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ui')).read.pm)).toBe(2);
    await page.click('#lrProg');
    await expect(page.locator('#lrPct')).toHaveText('หัวข้อ 1/3');
    // ซ่อนแถบ → บรรทัดตำแหน่งเล็ก
    await page.locator('#lsText .ls-p').nth(2).click();
    await expect(page.locator('#viewLessons')).toHaveClass(/lr-hide/);
    await expect(page.locator('#lrPos')).toHaveText(/^หัวข้อ 1\/3 · \d+%$/);
    await expect.poll(() => page.locator('#lrPos').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('ภาษาอังกฤษ: แถบเลือก/ลิ้นชัก/แผ่นแก้/สถานะเป็นอังกฤษ · ข้อความผู้ใช้ไม่แปล', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { errors } = await open(page, { lang: 'en' });
    await select(page, 0, 0, 5);
    await expect(page.locator('#lrSel')).toContainText('Highlight');
    await expect(page.locator('#lrSel')).toContainText('Copy');
    await page.click('[data-lrsel="hl"]');
    await page.locator('mark.lr-hl').click();
    await expect(page.locator('#lrMkHd')).toHaveText('Highlight');
    await expect(page.locator('#lrMkCardLbl')).toHaveText('Make a review card');
    await expect(page.locator('#lrMkDel')).toContainText('Delete highlight');
    await page.keyboard.press('Escape');
    await tool(page, 'lrToc');
    await page.click('#lrTabMk');
    await expect(page.locator('#lrTabMk')).toHaveText('Bookmarks & highlights');
    await expect(page.locator('#lrQ')).toHaveAttribute('placeholder', 'Find highlights and notes');
    await expect(page.locator('#lrMkList .lr-mk-head .mini')).toHaveText('1 items');
    await expect(page.locator('[data-mkexport]')).toContainText('Export .md');
    await page.click('#lrTabToc');
    await expect(page.locator('#lrQ')).toHaveAttribute('placeholder', 'Search this subject');
    expect(errors).toEqual([]);
  });
});

// ── หน้า: บทสรุปวิชา (course) + review.html ─────────────────────────────────────────────
const CIDX = { v: 1, at: '2026-11-29T00:00:00Z', courses: { nitikam: { summary: 'crs00001' } }, subjects: IDX.subjects };
const COURSE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, exam: [], drill: [],
  lesson: { groups: [], parts: [1, 2, 3].map((n) => ({ title: 'บทที่ ' + n, md: '## หัวเรื่อง ' + n + '\n\nข้อความสมมุติของบทที่ ' + n + ' สำหรับทดสอบการไฮไลต์\n\n- ข้อหนึ่ง\n- ข้อสอง' })) } };
async function openCourse(page, seed) {
  await page.addInitScript((s) => {
    window.TANOT_FILES = { enabled: true };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ome:lang', 'th');
    Object.keys(s || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, seed);
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ json: { id: 'idx00001' } });
    const body = { idx00001: CIDX, crs00001: COURSE, index00001: IDX, outline001: OUT, lesson0001: LES1, lesson0002: LES2 }[u.searchParams.get('id')];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 404, body: '' });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html#course-nitikam');
  await page.waitForSelector('#clLessonBody [data-lopen]');
  return errors;
}

test.describe('หน้า: ไฮไลต์ในบทสรุปวิชา + การ์ดใน review.html', () => {
  test('บทสรุป: ไฮไลต์ข้ามหัวข้อย่อย/รายการ · ไปไฮไลต์ข้ามโหมด (บทเรียน → บทสรุป) · การ์ดไฮไลต์ทบทวนใน review.html#law', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const errors = await openCourse(page);
    await page.locator('#clLessonBody .lt-list [data-lopen]').nth(1).click();
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
    // เลือกจากหัวเรื่องถึงย่อหน้า (ข้ามบล็อก)
    await page.evaluate(() => {
      const pr = document.querySelector('#lsText .prose'), h = pr.querySelector('h3'), p = pr.querySelector('p');
      const r = document.createRange(); r.setStart(h.firstChild, 0); r.setEnd(p.firstChild, 9);
      getSelection().removeAllRanges(); getSelection().addRange(r);
    });
    await expect(page.locator('#lrSel')).toBeVisible();
    await page.click('[data-lrsel="hl"]');
    await waitMarks(page, (a) => a.length === 1 && a[0].mode === 'course' && a[0].sid === 'nitikam' && a[0].part === 'บทที่ 2' && a[0].quote === 'หัวเรื่อง 2\nข้อความสม');
    const id = (await marks(page))[0].id;
    await expect(page.locator('mark.lr-hl')).toHaveCount(2);
    await page.locator('mark.lr-hl').first().click();
    await page.click('#lrMkCard');
    await expect(page.locator('#lrMkCardLbl')).toHaveText('มีการ์ดทบทวนแล้ว');
    await page.keyboard.press('Escape');
    // ปิดบทสรุป → ไปบทเรียน → แตะไฮไลต์ของบทสรุปในลิ้นชัก → เปิดบทสรุปวิชานั้นที่หัวข้อนั้น
    await page.click('#lrBack');
    await page.goto('/classroom-law.html#lessons');
    await expect(page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await tool(page, 'lrToc');
    await page.click('#lrTabMk');
    await page.click(`[data-mkgo="${id}"]`);
    await expect(page).toHaveURL(/#course-nitikam$/);
    await expect(page.locator('#viewLessons')).toHaveAttribute('data-mode', 'course');
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
    await expect(page.locator('mark.lr-hl')).toHaveCount(2);
    expect(errors).toEqual([]);
    // review.html#law: การ์ดไฮไลต์ (หลัง = ข้อความที่ไฮไลต์ครบ) · ให้คะแนน = FSRS เขียนกลับแถวเดิม
    await page.goto('/review.html#law');
    await expect(page.locator('#rvCard .q')).toHaveText('นิติกรรมสัญญา · บทที่ 2');
    await expect(page.locator('#rvCard .a')).toHaveText('หัวเรื่อง 2\nข้อความสม');
    await page.click('#rvCard');
    await page.locator('.rv-rate [data-r="3"]').click();
    await expect.poll(async () => ((await cards(page)).find((c) => c.kind === 'hl') || {}).reps).toBe(1);
    const c = (await cards(page)).find((x) => x.kind === 'hl');
    expect(c.dueAt).toBeGreaterThan(Date.now());
    expect(c.back).toBe('หัวเรื่อง 2\nข้อความสม');
  });
});

// ── ซิงก์ 2 เครื่อง (พอร์ต 8152) ───────────────────────────────────────────────────────
const SRV = 'http://localhost:8152';
test.describe('ซิงก์ 2 เครื่อง (พอร์ต 8152)', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });

  test('A ไฮไลต์ + อ่านค้างที่หัวข้ออื่น → B เห็นไฮไลต์ (วาดเองไม่ต้องโหลดใหม่) และเปิดบทเรียนที่จุดเดียวกัน · ลบที่ B → A หาย', async ({ browser }) => {
    const mk = async () => {
      const ctx = await browser.newContext({ baseURL: SRV, viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      const o = await open(page, { sync: true });
      return { ctx, page, errors: o.errors };
    };
    const A = await mk(), B = await mk();
    const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
    const both = async () => { for (let i = 0; i < 2; i++) { await sync(A.page); await sync(B.page); } };

    await select(A.page, 0, 0, 5);
    await A.page.click('[data-lrsel="hl"]');
    await tool(A.page, 'lrMark');
    await A.page.click('#lsNext'); await A.page.click('#lsNext');
    await expect(A.page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await expect.poll(() => A.page.evaluate(() => (JSON.parse(localStorage.getItem('tanot:law:pos') || '{}')['ls:วิชาข'] || {}).part)).toBe('fedcba9876543210|a1');
    await both();
    // B อยู่ที่หัวข้อแรก → ไฮไลต์จาก A วาดเอง
    await expect(B.page.locator('mark.lr-hl')).toHaveText(['สัญญา']);
    await expect(B.page.locator('#lsText .lr-bmi')).toHaveCount(1);
    await expect(B.page.locator('#reloadBar, .ome-reload-bar')).toHaveCount(0);
    // ลายมือจาก A → B วาดเอง
    await A.page.click('#lsPrev'); await A.page.click('#lsPrev');
    await expect(A.page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await A.page.setViewportSize({ width: 820, height: 1180 }); // มือถือ ≤ 420px ไม่มีปุ่มปากกา
    await tool(A.page, 'lrPen');
    const pb = await A.page.locator('#lsp-0').boundingBox();
    await drag(A.page, pb.x + 10, pb.y + pb.height - 2, pb.x + 150, pb.y + pb.height - 2);
    await A.page.click('#lrInkDone');
    await A.page.setViewportSize({ width: 390, height: 844 });
    await A.page.click('#lsNext'); await A.page.click('#lsNext');
    await expect(A.page.locator('#lsTitle')).toHaveText('การฟ้อง');
    await both();
    await expect(B.page.locator('#lrInk path')).toHaveCount(1);
    // B เปิดหน้าใหม่ → อ่านต่อที่หัวข้อเดียวกับ A (คีย์ tanot:law:pos)
    await B.page.goto('/classroom-law.html#dashboard');
    await B.page.goto('/classroom-law.html#lessons');
    await expect(B.page.locator('#lsTitle')).toHaveText('การฟ้อง');
    // B ลบไฮไลต์ → A หาย
    await B.page.click('#lsPrev'); await B.page.click('#lsPrev');
    await expect(B.page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await B.page.locator('mark.lr-hl').click();
    await B.page.click('#lrMkDel');
    await both();
    await A.page.click('#lsPrev'); await A.page.click('#lsPrev');
    await expect(A.page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await expect(A.page.locator('mark.lr-hl')).toHaveCount(0);
    await expect(A.page.locator('#lsText .lr-bmi')).toHaveCount(1);
    expect(A.errors).toEqual([]);
    expect(B.errors).toEqual([]);
    await A.ctx.close(); await B.ctx.close();
  });
});

/* ── แถว 9g3: พลิกหน้าแบบหนังสือ · ปากกา · PDF ── */
test.describe('law-calc.js — ลายมือ', () => {
  test('inkId / cleanInk / cleanInks: รูปแบบ · จุดเป็นคู่ · ตัดทศนิยม · ข้อมูลเสียถูกทิ้ง', () => {
    expect(L.inkId(1000, 0)).toBe('ik-rs0000');
    const ok = { id: 'ik-abc123', mode: 'lessons', sid: 'ls:วิชา', part: 'k|t1', blk: 2.7, bq: 'ก'.repeat(40), c: 2, w: 0.2, pts: [1.234, 2.345, 3, 4, 5], createdAt: 9 };
    expect(L.cleanInk(ok)).toEqual({ v: 1, id: 'ik-abc123', mode: 'lessons', sid: 'ls:วิชา', part: 'k|t1', blk: 2, bq: 'ก'.repeat(24), c: 2, w: 0.2, pts: [1.23, 2.35, 3, 4], createdAt: 9 });
    expect(L.cleanInk({ ...ok, c: 5, w: 9 })).toMatchObject({ c: 0, w: 0.12 });
    for (const bad of [null, { ...ok, id: 'mk-abc123' }, { ...ok, mode: 'x' }, { ...ok, sid: '__proto__' }, { ...ok, blk: -1 }, { ...ok, pts: [1] }, { ...ok, pts: [1, 'x'] }, { ...ok, pts: [1, 1e5] }]) {
      expect(L.cleanInk(bad)).toBe(null);
    }
    expect(L.cleanInk({ ...ok, pts: new Array(9000).fill(1) }).pts.length).toBe(8000);
    expect(L.cleanInks([ok, ok, { ...ok, id: 'ik-zzz999' }, 1]).map((k) => k.id)).toEqual(['ik-abc123', 'ik-zzz999']);
  });
  test('inkSimplify / inkFlow / inkPos / inkFrag: จุดถี่ถูกตัด · ไปกลับได้ค่าเดิม · เลือกกล่องคอลัมน์เดียวกันก่อน', () => {
    expect(L.inkSimplify([0, 0, 0.1, 0, 0.2, 0, 5, 0, 5.1, 0], 1)).toEqual([0, 0, 5, 0, 5.1, 0]);
    expect(L.inkSimplify([1, 2], 1)).toEqual([1, 2]);
    const fr = [{ left: 0, top: 100, width: 300, height: 50 }, { left: 400, top: 0, width: 300, height: 80 }];
    expect(L.inkFlow(10, 120, fr)).toEqual({ k: 0, x: 10, y: 20 });
    expect(L.inkFlow(410, 10, fr)).toEqual({ k: 1, x: 10, y: 60 });
    expect(L.inkPos(10, 70, 1, fr)).toEqual({ x: 410, y: 20 });
    expect(L.inkFrag(60, fr)).toBe(1);
    expect(L.inkFrag(10, fr)).toBe(0);
    // หน้าจอกว้างขึ้น (กล่องเดียว) → เส้นยังอยู่ในย่อหน้า ต่อจากความสูงที่ไหลมา
    expect(L.inkPos(10, 60, L.inkFrag(60, [{ left: 0, top: 0, width: 700, height: 130 }]), [{ left: 0, top: 0, width: 700, height: 130 }])).toEqual({ x: 10, y: 60 });
  });
});

const LONGP = (i) => 'ย่อหน้าทดสอบที่ ' + i + ' ข้อความสมมุติเกี่ยวกับสัญญาและนิติกรรมเพื่อให้หัวข้อนี้ยาวพอสำหรับหลายหน้า '.repeat(3);
const LONG = { v: 1, pn: {}, chapters: [{ t: 'บทที่ 1 สัญญา', topics: [
  { id: 't1', t: '1.1 การเกิดสัญญา', p: 1, paras: [{ t: P1, p: 1 }, { t: P2, p: 1 }].concat(Array.from({ length: 30 }, (_, i) => ({ t: LONGP(i + 1), p: 2 }))) },
  { id: 't2', t: '1.2 หัวข้อที่สอง', p: 3, paras: [{ t: 'ข้อความหัวข้อที่สองแบบสมมุติ', p: 3 }] },
] }] };
const inks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:ink') || '[]'));
async function drag(page, x0, y0, x1, y1, steps = 12) {
  await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps }); await page.mouse.up();
}
const pageNo = (page) => page.locator('#lrPct').innerText().then((t) => (t.match(/(\d+)\/(\d+)/) || []).slice(1).map(Number));

test.describe('หน้า: พลิกหน้า · ปากกา · PDF (แถว 9g3)', () => {
  // รอฟอนต์ + เฟรมวาดใหม่ (จำนวนหน้าขึ้นกับการจัดหน้าหลังฟอนต์โหลด) แล้วค่อยอ่านเลขหน้า
  const settle = (page) => page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const settledNo = async (page) => { await settle(page); return pageNo(page); };
  const goPage = async (page, i) => { await expect.poll(async () => (await pageNo(page))[0]).toBe(i); };
  const pgSeed = { 'tanot:law:ui': { read: { pg: 1 } } };

  test('iPad แนวนอน: พลิกหน้า — เปิดจาก Aa · แตะขอบ/กลาง · ลูกศร · ปัดนิ้ว · สุดหัวข้อไปหัวข้อถัดไป ย้อนกลับลงหน้าสุดท้าย · กลับเป็นเลื่อนลง', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const { errors } = await open(page, { bodies: { lesson0001: LONG } });
    await tool(page, 'lrAa');
    await page.click('[data-lrpg="1"]');
    await expect(page.locator('[data-lrpg="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#viewLessons')).toHaveAttribute('data-pg', '');
    await expect(page.locator('#lrPct')).toContainText('หน้า 1/');
    const [, n] = await settledNo(page);
    expect(n).toBeGreaterThan(2);
    // ไม่มีแถบเลื่อนแนวตั้ง
    expect(await page.evaluate(() => { const s = document.getElementById('lrScroll'); return s.scrollHeight <= s.clientHeight + 1; })).toBe(true);
    await page.mouse.click(1000, 400);
    await goPage(page, 2);
    await expect.poll(async () => { const b = await page.locator('#lsp-0').boundingBox(); return b.x + b.width; }).toBeLessThan(30); // ย่อหน้าแรกพ้นจอไปทางซ้าย
    await page.mouse.click(20, 400);
    await goPage(page, 1);
    await page.mouse.click(512, 400); // กลางจอ = ซ่อนแถบ
    await expect(page.locator('#viewLessons')).toHaveClass(/lr-hide/);
    await page.mouse.click(512, 400);
    await expect(page.locator('#viewLessons')).not.toHaveClass(/lr-hide/);
    // สุดหัวข้อ → หัวข้อถัดไป · ย้อน → หน้าสุดท้ายของหัวข้อเดิม
    for (let i = 1; i < n; i++) { await page.keyboard.press('ArrowRight'); await goPage(page, i + 1); }
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#lsTitle')).toHaveText('1.2 หัวข้อที่สอง');
    await goPage(page, 1);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await goPage(page, n);
    // ปัดนิ้ว (touch) ไปทางขวา = หน้าก่อน · ไปทางซ้าย = หน้าถัดไป
    const swipe = (x0, x1) => page.evaluate(([x0, x1]) => {
      const sc = document.getElementById('lrScroll');
      const T = (x) => new Touch({ identifier: 1, target: sc, clientX: x, clientY: 400 });
      sc.dispatchEvent(new TouchEvent('touchstart', { touches: [T(x0)], changedTouches: [T(x0)], bubbles: true, cancelable: true }));
      sc.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [T(x1)], bubbles: true, cancelable: true }));
    }, [x0, x1]);
    await swipe(700, 900);
    await goPage(page, n - 1);
    await swipe(900, 700);
    await goPage(page, n);
    // กลับเป็นเลื่อนลง
    await tool(page, 'lrAa'); await page.click('[data-lrpg="0"]'); await page.keyboard.press('Escape');
    await expect(page.locator('#viewLessons')).not.toHaveAttribute('data-pg', '');
    expect(await page.evaluate(() => document.getElementById('lsBody').style.transform)).toBe('');
    expect(errors).toEqual([]);
  });

  test('พลิกหน้า: คั่นหน้ายึดหน้าที่เห็น · ขยายตัวอักษรแล้วตำแหน่งตามสัดส่วน · โหลดใหม่ยังเป็นโหมดพลิกหน้า', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const { errors } = await open(page, { bodies: { lesson0001: LONG }, seed: pgSeed });
    await expect(page.locator('#viewLessons')).toHaveAttribute('data-pg', '');
    const [, n] = await settledNo(page);
    expect(n).toBeGreaterThan(2);
    await page.keyboard.press('ArrowRight');
    await goPage(page, 2);
    await tool(page, 'lrMark');
    await waitMarks(page, (a) => a.length === 1 && a[0].type === 'bm');
    expect((await marks(page))[0].quote.startsWith(P1.slice(0, 10))).toBe(false);
    await expect(page.locator('#lrMark')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowLeft');
    await goPage(page, 1);
    await expect(page.locator('#lrMark')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    await goPage(page, 3);
    await tool(page, 'lrAa'); await page.click('[data-lsfs="1"]'); await page.keyboard.press('Escape');
    const [a2, n2] = await settledNo(page);
    expect(n2).toBeGreaterThanOrEqual(n);
    expect(a2).toBeGreaterThan(1);
    await page.reload();
    await expect(page.locator('#lsTitle')).toHaveText('1.1 การเกิดสัญญา');
    await expect(page.locator('#viewLessons')).toHaveAttribute('data-pg', '');
    expect(errors).toEqual([]);
  });

  test('พลิกหน้า: ลายมือบนหน้า 2 อยู่บนข้อความ · พลิกไปแล้วเลื่อนตามหน้า · กลับมาอยู่ที่เดิม', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const { errors } = await open(page, { bodies: { lesson0001: LONG }, seed: pgSeed });
    await expect(page.locator('#viewLessons')).toHaveAttribute('data-pg', '');
    await settledNo(page);
    await page.keyboard.press('ArrowRight');
    await goPage(page, 2);
    await tool(page, 'lrPen');
    await drag(page, 300, 380, 420, 384);
    await expect.poll(async () => (await inks(page)).length).toBe(1);
    const at = async () => (await page.locator('#lrInk path').boundingBox());
    const q1 = await at();
    expect(q1.x).toBeGreaterThan(280); expect(q1.x).toBeLessThan(320);
    expect(Math.abs(q1.y - 380)).toBeLessThan(12);
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await at()).x).toBeLessThan(0);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => Math.round((await at()).x)).toBe(Math.round(q1.x));
    await page.click('#lrInkDone');
    expect(errors).toEqual([]);
  });

  test('ปากกา: เขียนด้วยเมาส์/ปากกา = เส้นที่เก็บ + วาดใหม่หลังโหลด/ขยายตัวอักษร · นิ้วไม่เขียน · ปากกาไฮไลต์ = ไฮไลต์จริง · ยางลบ · เลิกทำ', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    const { errors, hits } = await open(page);
    await tool(page, 'lrPen');
    await expect(page.locator('#lrInkBar')).toBeVisible();
    await expect(page.locator('#lrPen')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lrInkBar [data-ink="pen"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lrInkUndo')).toBeDisabled();
    const b0 = await page.locator('#lsp-0').boundingBox();
    // นิ้ว (pointerType touch) ไม่เขียน
    await page.evaluate(([x, y]) => {
      const sc = document.getElementById('lrScroll');
      ['pointerdown', 'pointermove', 'pointerup'].forEach((t, i) => sc.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x + i * 30, clientY: y, bubbles: true, cancelable: true })));
    }, [b0.x + 20, b0.y + b0.height / 2]);
    expect(await inks(page)).toEqual([]);
    // เมาส์เขียนเส้นใต้ย่อหน้าแรก
    await drag(page, b0.x + 10, b0.y + b0.height - 2, b0.x + 200, b0.y + b0.height - 2);
    await expect.poll(async () => (await inks(page)).length).toBe(1);
    const k = (await inks(page))[0];
    expect(k).toMatchObject({ mode: 'lessons', sid: SID, part: PART1, blk: 0, bq: P1.slice(0, 24), c: 0 });
    expect(k.pts.length).toBeGreaterThanOrEqual(4);
    await expect(page.locator('#lrInk path')).toHaveCount(1);
    const near = async () => {
      const r = await page.locator('#lsp-0').boundingBox(), q = await page.locator('#lrInk path').boundingBox();
      return q.y > r.y - 8 && q.y < r.y + r.height + 8 && q.x >= r.x - 8;
    };
    expect(await near()).toBe(true);
    // ขยายตัวอักษร → เส้นตามย่อหน้า
    await tool(page, 'lrAa'); await page.click('[data-lsfs="1"]'); await page.click('[data-lsfs="1"]'); await page.keyboard.press('Escape');
    expect(await near()).toBe(true);
    await expect(page.locator('#lrInkUndo')).toBeEnabled();
    await page.click('#lrInkUndo');
    await expect.poll(async () => (await inks(page)).length).toBe(0);
    await expect(page.locator('#lrInk path')).toHaveCount(0);
    // เส้นสีแดง → โหลดใหม่ยังอยู่
    await page.click('#lrInkBar [data-inkc="1"]');
    await expect(page.locator('#lrInkBar [data-inkc="1"]')).toHaveAttribute('aria-label', 'แดง');
    const b1 = await page.locator('#lsp-0').boundingBox();
    await drag(page, b1.x + 10, b1.y + 5, b1.x + 120, b1.y + 30);
    await expect.poll(async () => (await inks(page)).length).toBe(1);
    expect((await inks(page))[0].c).toBe(1);
    await page.reload();
    await expect(page.locator('#lrInk path')).toHaveCount(1);
    await expect(page.locator('#lrInk path')).toHaveAttribute('data-c', '1');
    expect(await near()).toBe(true);
    // ปากกาไฮไลต์: ลากทับต้นย่อหน้าที่สอง → ไฮไลต์เต็มคำ ใช้สีหมวดของไฮไลต์
    await tool(page, 'lrPen');
    await page.click('#lrInkBar [data-ink="mk"]');
    await expect(page.locator('#lrInkBar [data-inkc="0"]')).toHaveAttribute('aria-label', 'สำคัญ');
    const b2 = await page.locator('#lsp-1').boundingBox();
    await drag(page, b2.x + 2, b2.y + 12, b2.x + 40, b2.y + 12);
    await waitMarks(page, (a) => a.length === 1 && a[0].type === 'hl');
    const m = (await marks(page))[0];
    expect(P2.startsWith(m.quote)).toBe(true);
    expect(m.quote.length).toBeGreaterThanOrEqual(3);
    await expect(page.locator('mark.lr-hl')).toHaveCount(1);
    await page.click('#lrInkUndo');
    await waitMarks(page, (a) => a.length === 0);
    await drag(page, b2.x + 2, b2.y + 12, b2.x + 40, b2.y + 12);
    await waitMarks(page, (a) => a.length === 1);
    // ยางลบ: แตะเส้น = ลบเส้น · แตะไฮไลต์ = ลบไฮไลต์ · เลิกทำ = คืน
    await page.click('#lrInkBar [data-ink="er"]');
    await expect(page.locator('#lrInkBar [data-inkc="0"]')).toBeDisabled();
    const pb = await page.locator('#lrInk path').boundingBox();
    await page.mouse.click(pb.x + 2, pb.y + 2);
    await expect.poll(async () => (await inks(page)).length).toBe(0);
    const hb = await page.locator('mark.lr-hl').boundingBox();
    await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await waitMarks(page, (a) => a.length === 0);
    await page.click('#lrInkUndo');
    await waitMarks(page, (a) => a.length === 1);
    await page.click('#lrInkUndo');
    await expect.poll(async () => (await inks(page)).length).toBe(1);
    // แตะเนื้อหาระหว่างโหมดปากกาไม่ซ่อนแถบ · เสร็จ = ปิดแถบเครื่องมือ
    await expect(page.locator('#viewLessons')).not.toHaveClass(/lr-hide/);
    await page.click('#lrInkDone');
    await expect(page.locator('#lrInkBar')).toBeHidden();
    await expect(page.locator('#viewLessons')).not.toHaveAttribute('data-ink', '');
    expect(hits.ocr).toBe(0);
    expect(errors).toEqual([]);
  });

  test('PDF: หัวข้อนี้/ทั้งไฟล์ — ข้อความเต็ม + ไฮไลต์ + ลายมือ · พิมพ์เฉพาะเนื้อหา · ธีมมืดพิมพ์เป็นสว่าง · ล้างหลังพิมพ์', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const now = Date.now();
    const seed = {
      'tanot:law:marks': [{ v: 1, id: 'mk-pdf0001', type: 'hl', mode: 'lessons', sid: SID, part: PART1, subj: 'วิชาข', label: '1.1 การเกิดสัญญา', quote: 'คำเสนอ', pre: 'สัญญาเกิดเมื่อ', post: 'และ', at: 14, color: 1, createdAt: now, updatedAt: now }],
      'tanot:law:figures': { ['ls-' + K1 + '|tt1']: { id: 'img0000001', name: 'a.png', mime: 'image/png' } },
      'tanot:law:ink': [{ id: 'ik-pdf0001', mode: 'lessons', sid: SID, part: PART1, blk: 1, bq: P2.slice(0, 24), c: 2, w: 0.12, pts: [0, 1, 5, 1.2, 10, 1], createdAt: now }],
    };
    await page.addInitScript(() => localStorage.setItem('ome:theme', 'dark'));
    const { errors } = await open(page, { seed });
    await expect(page.locator('#lrInk path')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
    await page.evaluate(() => { window.__pr = []; window.print = () => {
      const box = document.getElementById('lrPrint');
      window.__pr.push({ text: box.innerText, secs: box.querySelectorAll('.lp-sec').length, hl: box.querySelectorAll('mark.lr-hl').length, ink: box.querySelectorAll('svg.lr-ink path').length,
        title: document.title, img: box.querySelectorAll('figure.lfig img').length, slot: Array.from(box.querySelectorAll('.lfig-slot')).filter((e) => getComputedStyle(e).display !== 'none').length,
        theme: document.documentElement.getAttribute('data-theme'), cls: document.documentElement.classList.contains('lr-printing'), btn: box.querySelectorAll('button:not([hidden])').length });
    }; });
    const title0 = await page.title();
    await tool(page, 'lrAa');
    await expect(page.locator('#lrPdfAllLbl')).toHaveText('ทั้งไฟล์');
    await page.click('#lrPdfTopic');
    let pr = (await page.evaluate(() => window.__pr))[0];
    expect(pr).toMatchObject({ secs: 1, hl: 1, ink: 1, img: 1, theme: 'light', cls: true }); // รูปที่ผูกกับหัวข้อพิมพ์ด้วย
    expect(pr.text).toContain(P1);
    expect(pr.text).toContain(P2);
    expect(pr.text).toContain('1.1 การเกิดสัญญา');
    expect(pr.title).toContain('วิชาข');
    expect(pr.title).toContain('1.1 การเกิดสัญญา');
    // ตอนพิมพ์: แสดงเฉพาะ #lrPrint
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#lrPrint')).toBeVisible();
    await expect(page.locator('#viewLessons')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('#lrPrint')).toHaveCount(0);
    expect(await page.title()).toBe(title0);
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
    // ทั้งไฟล์ = ทุกหัวข้อของไฟล์ แยกส่วน
    await tool(page, 'lrAa');
    await page.click('#lrPdfAll');
    pr = (await page.evaluate(() => window.__pr))[1];
    expect(pr.secs).toBe(2);
    expect(pr.img).toBe(1); // หัวข้อที่ 2 ยังไม่ผูกรูป → ไม่มีช่องว่างในไฟล์
    expect(pr.slot).toBe(0);
    expect(pr.text).toContain('ข้อความหัวข้อที่สองแบบสมมุติ');
    expect(pr.text).toContain('ตัวอย่างสมมุติ นายเอเสนอขายรถให้นายบี');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    // PDF จริงจาก Chromium (หน้าพิมพ์) ได้ไฟล์ไม่ว่าง
    await tool(page, 'lrAa');
    await page.evaluate(() => { window.print = () => {}; });
    await page.click('#lrPdfTopic');
    const pdf = await page.pdf({ format: 'A4' });
    expect(pdf.length).toBeGreaterThan(5000);
    expect(errors).toEqual([]);
  });

  test('กระดาษ: ขาว/ครีม/เทา/ดำ — ครีม/เทาเปลี่ยนพื้นและตัวอักษรเฉพาะโหมดอ่าน · เลือกเทา/ดำ = ธีมมืด · จำค่า', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    const { errors } = await open(page);
    const st = () => page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), paper: document.getElementById('viewLessons').getAttribute('data-paper'),
      bg: getComputedStyle(document.getElementById('viewLessons')).backgroundColor, ink: getComputedStyle(document.getElementById('lsp-0')).color, nav: getComputedStyle(document.body).backgroundColor }));
    await tool(page, 'lrAa');
    await expect(page.locator('[data-lrpp="0"]')).toHaveAttribute('aria-pressed', 'true');
    const white = await st();
    await page.click('[data-lrpp="1"]');
    let s1 = await st();
    expect(s1).toMatchObject({ theme: 'light', paper: '1', bg: 'rgb(244, 236, 216)', ink: 'rgb(59, 47, 34)' });
    expect(s1.nav).toBe(white.nav); // นอกโหมดอ่านไม่เปลี่ยน
    await page.click('[data-lrpp="2"]');
    s1 = await st();
    expect(s1).toMatchObject({ theme: 'dark', paper: '2', bg: 'rgb(47, 47, 49)', ink: 'rgb(236, 236, 238)' });
    await page.click('[data-lrpp="3"]');
    expect(await st()).toMatchObject({ theme: 'dark', paper: null });
    await expect(page.locator('[data-lrpp="3"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-lrpp="1"]');
    await page.reload();
    await expect(page.locator('#lsp-0')).toBeVisible();
    expect(await st()).toMatchObject({ theme: 'light', paper: '1' });
    // เปลี่ยนเป็นธีมมืดจากที่อื่น → กระดาษครีมไม่ใช้ (ดำ) · กลับสว่าง → ครีมเหมือนเดิม
    await page.evaluate(() => window.OmeTheme.set('theme', 'dark'));
    expect(await st()).toMatchObject({ theme: 'dark', paper: null });
    await page.evaluate(() => window.OmeTheme.set('theme', 'light'));
    expect(await st()).toMatchObject({ paper: '1' });
    expect(errors).toEqual([]);
  });

  test('ภาษาอังกฤษ: แถบปากกา/ตัวเลือกพลิกหน้า/PDF เป็นอังกฤษ', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { errors } = await open(page, { lang: 'en' });
    await expect(page.locator('#lrPen')).toBeHidden(); // มือถือ: ไม่มีปุ่มปากกา
    await page.setViewportSize({ width: 820, height: 1180 });
    await tool(page, 'lrPen');
    await expect(page.locator('#lrInkBar [data-ink="mk"]')).toHaveAttribute('aria-label', 'Highlighter');
    await expect(page.locator('#lrInkBar [data-inkc="1"]')).toHaveAttribute('aria-label', 'Red');
    await expect(page.locator('#lrInkDone')).toContainText('Done');
    await page.click('#lrInkDone');
    await tool(page, 'lrAa');
    await expect(page.locator('[data-lrpg="1"]')).toHaveText('Pages');
    await expect(page.locator('#lrPdfAllLbl')).toHaveText('Whole file');
    await expect(page.locator('#lrPdfTopic')).toContainText('This topic');
    expect(errors).toEqual([]);
  });
});
