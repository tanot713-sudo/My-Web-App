// @ts-check
// ค้นตามความหมายใน palette (ROADMAP แถว 17): known-answer ของ sem-calc.js + หน้าจริงกับ /api/ai/embed ตัวหลอก (เวกเตอร์ตายตัว — ไม่เรียกของจริง)
const { test, expect } = require('@playwright/test');
const path = require('path');
const { prepare } = require('./helpers');
const S = require(path.join(__dirname, '..', 'sem-calc.js'));

// เวกเตอร์หลอก 4 มิติ: แต่ละ "แนวคิด" = 1 มิติ (ภาษี / ยา / รถ / อื่นๆ)
const CONCEPTS = [/ภาษี|tax|สรรพากร/i, /ยา|แพทย์|medic/i, /รถ|car|ขับ/i];
const fakeVec = (t) => { const v = CONCEPTS.map((re) => (re.test(t) ? 1 : 0)); v.push(v.some(Boolean) ? 0 : 1); return v; };

test.describe('sem-calc', () => {
  test('hash: เหมือนเดิมเมื่อข้อความเหมือนเดิม, ต่างเมื่อข้อความต่าง (hex 8 ตัว)', () => {
    expect(S.hash('abc')).toBe(S.hash('abc'));
    expect(S.hash('abc')).not.toBe(S.hash('abd'));
    expect(S.hash('ภาษี')).toMatch(/^[0-9a-f]{8}$/);
  });
  test('chunks: สั้น = 1 ชิ้น, ยาวตัดที่ขอบประโยค ≤ max, ไม่เกิน 4 ชิ้น, ไทยไม่มีช่องว่างตัดที่ max', () => {
    expect(S.chunks('สั้นๆ')).toEqual(['สั้นๆ']);
    const long = Array.from({ length: 40 }, (_, i) => 'This is sentence number ' + i + '.').join(' ');
    const c = S.chunks(long, 200);
    expect(c.length).toBe(4);
    c.forEach((x) => expect(x.length).toBeLessThanOrEqual(200));
    expect(c[0].endsWith('.')).toBe(true);
    const th = S.chunks('ก'.repeat(1500), 700);
    expect(th.map((x) => x.length)).toEqual([700, 700, 100]);
  });
  test('docs: ไฮไลต์ใส่ชื่อหนังสือหน้าข้อความ, โน้ตเรียนรวมสรุป+ประเด็น, ข้ามแถวไม่มี id/ข้อความ, ลิงก์ถูกหน้า', () => {
    const d = S.docs({
      books: [{ id: 'b1', title: 'Atomic Habits' }],
      highlights: [{ id: 'n1', bookId: 'b1', page: 12, text: 'นิสัยเล็กๆ ทบต้น', q: '' }, { id: '', text: 'x' }, { id: 'n2', text: '  ' }],
      notes: [{ id: 'lec-1', title: 'ภาษีอากร', subject: 'LAW', summary: 'สรุป', points: ['ข้อ 1', ''] }, { id: 'lec-2', title: '' }]
    }, { highlight: 'ไฮไลต์', note: 'โน้ตเรียน' });
    expect(d.map((x) => x.id)).toEqual(['hl:n1', 'lec:lec-1']);
    expect(d[0].text).toBe('Atomic Habits\nนิสัยเล็กๆ ทบต้น');
    expect(d[0].href).toBe('books.html#note=n1');
    expect(d[0].group).toBe('ไฮไลต์ · Atomic Habits');
    expect(d[1].text).toBe('ภาษีอากร\nLAW\nสรุป\nข้อ 1');
    expect(d[1].href).toBe('lecture.html#lec-1');
  });
  test('plan: ส่งเฉพาะชิ้นที่แฮชเปลี่ยน/ใหม่ และลบชิ้นที่หายไป', () => {
    const wanted = S.pieces([{ id: 'hl:a', text: 'หนึ่ง' }, { id: 'hl:b', text: 'สอง' }]);
    const have = { 'hl:a#0': wanted[0].h, 'hl:b#0': 'deadbeef', 'hl:gone#0': 'x' };
    const p = S.plan(wanted, have);
    expect(p.need.map((x) => x.id)).toEqual(['hl:b#0']);
    expect(p.drop).toEqual(['hl:gone#0']);
    expect(S.plan(wanted, {}).need).toHaveLength(2);
  });
  test('batches: ชุดละ ≤ ขนาดที่กำหนด', () => {
    expect(S.batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(S.batches([], 2)).toEqual([]);
  });
  test('unit/cosine: known-answer', () => {
    expect(Array.from(S.unit([3, 4])).map((x) => +x.toFixed(4))).toEqual([0.6, 0.8]);
    expect(S.unit([0, 0])).toBeNull();
    expect(S.unit([NaN, 1])).toBeNull();
    expect(S.cosine([1, 0], [0, 1])).toBeCloseTo(0, 6);
    expect(S.cosine([1, 1], [2, 2])).toBeCloseTo(1, 6);
    expect(S.cosine([1, 0], [1, 0, 0])).toBe(0); // มิติไม่ตรง = 0
  });
  test('rank: ดีที่สุดต่อเอกสาร, ตัดต่ำกว่าเกณฑ์, เรียงมาก→น้อย, ≤ k', () => {
    const e = (id, docId, v) => ({ id, docId, v: S.unit(v) });
    const entries = [e('a#0', 'a', [1, 0]), e('a#1', 'a', [0.8, 0.6]), e('b#0', 'b', [0.6, 0.8]), e('c#0', 'c', [0, 1])];
    const r = S.rank([1, 0], entries, { min: 0.5, k: 5 });
    expect(r.map((x) => x.docId)).toEqual(['a', 'b']);
    expect(r[0].score).toBeCloseTo(1, 6);
    expect(S.rank([1, 0], entries, { min: 0.5, k: 1 }).map((x) => x.docId)).toEqual(['a']);
    expect(S.rank([0, 0], entries)).toEqual([]);
  });
  test('extra: ไม่ซ้ำกับผลตรงคำ (เทียบ href) และคงลำดับคะแนน', () => {
    const by = { x: { href: 'a.html' }, y: { href: 'b.html' }, z: { href: 'c.html' } };
    expect(S.extra(['b.html'], [{ docId: 'y' }, { docId: 'z' }, { docId: 'x' }, { docId: 'nope' }], by).map((d) => d.href)).toEqual(['c.html', 'a.html']);
  });
  test('validQuery: ต้อง ≥ 2 ตัวอักษรหลังตัดช่องว่าง', () => {
    expect(S.validQuery(' a ')).toBe(false);
    expect(S.validQuery('ภา')).toBe(true);
  });
});

async function open(page, seed, ai) {
  const errors = await prepare(page);
  const calls = [];
  await page.addInitScript(([s, on]) => {
    if (on) window.TANOT_AI = { enabled: true };
    for (const k in s) localStorage.setItem(k, JSON.stringify(s[k]));
  }, [seed, ai]);
  await page.route('**/api/ai/embed', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    const texts = body.texts || [body.text];
    calls.push(texts);
    await route.fulfill({ json: { model: 'fake', dims: 4, vectors: texts.map(fakeVec) } });
  });
  await page.goto('/index.html', { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  return { errors, calls };
}

const SEED = {
  'tanot:books:items': [{ id: 'b1', title: 'Money Book', author: 'X' }],
  'tanot:books:notes': [
    { id: 'n1', bookId: 'b1', page: 3, text: 'ภาษีเงินได้บุคคลธรรมดา', ts: 1 },
    { id: 'n2', bookId: 'b1', page: 9, text: 'ยาแก้ปวดกินหลังอาหาร', ts: 2 }
  ],
  'tanot:lecture:notes': [{ id: 'lec-t', title: 'การขับขี่', subject: 'LIFE', summary: 'ขับรถอย่างปลอดภัย', points: [], createdAt: 1 }]
};

test('ค้นตามความหมาย: ถามด้วยคำที่ไม่มีในข้อความ ("สรรพากร") แล้วเจอไฮไลต์ภาษี → เปิดไปที่ไฮไลต์นั้น', async ({ page }) => {
  const { errors, calls } = await open(page, SEED, true);
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'สรรพากร');
  const sem = page.locator('.ome-pal-sec', { hasText: /ตามความหมาย|By meaning/ });
  await expect(sem).toBeVisible();
  await expect(page.locator('.ome-pal-row').first()).toContainText('ภาษีเงินได้บุคคลธรรมดา');
  await expect(page.locator('.ome-pal-row')).toHaveCount(1);
  // ครั้งแรกส่ง 3 ชิ้น (ไฮไลต์ 2 + โน้ต 1) เป็นชุดเดียว แล้วตามด้วยข้อความค้น
  expect(calls[0]).toHaveLength(3);
  expect(calls.some((c) => c.length === 1 && c[0] === 'สรรพากร')).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForURL(/books\.html#note=n1/);
  await expect(page.locator('.bk-note[data-nid="n1"]')).toBeVisible();
  await expect(page.locator('#paneNotes')).toBeVisible();
  expect(errors.filter((e) => !/favicon/.test(e))).toEqual([]);
});

test('เปิดซ้ำ: ไม่ส่งชิ้นเดิมอีก แก้ข้อความ = ส่งเฉพาะชิ้นที่แก้', async ({ page }) => {
  const { calls } = await open(page, SEED, true);
  await page.keyboard.press('Control+k');
  await expect.poll(() => calls.length).toBe(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(600);
  expect(calls.filter((c) => c.length > 1)).toHaveLength(1); // ชุดแรกชุดเดียว
  await page.evaluate(() => {
    const n = JSON.parse(localStorage.getItem('tanot:books:notes'));
    n[1].text = 'ยาแก้ปวดกินหลังอาหาร (แก้แล้ว)';
    localStorage.setItem('tanot:books:notes', JSON.stringify(n));
  });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1]).toHaveLength(1);
  expect(calls[1][0]).toContain('แก้แล้ว');
});

test('ไม่มีคลาวด์ (นอก pages.dev) = ไม่ส่งอะไร ไม่มีส่วน "ตามความหมาย" ผลตรงคำยังทำงาน', async ({ page }) => {
  const { calls } = await open(page, SEED, false);
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'money');
  await expect(page.locator('.ome-pal-row').first()).toContainText('Money Book');
  await page.fill('.ome-pal-input', 'สรรพากร');
  await page.waitForTimeout(700);
  await expect(page.locator('.ome-pal-sec')).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('embed ล้ม (429 โควตา) = ผลว่างเงียบๆ ไม่มี error และไม่ยิงซ้ำ', async ({ page }) => {
  const errors = await prepare(page);
  let n = 0;
  await page.addInitScript((s) => { window.TANOT_AI = { enabled: true }; for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); }, SEED);
  await page.route('**/api/ai/embed', (r) => { n++; return r.fulfill({ status: 429, json: { error: 'quota', code: 'quota' } }); });
  await page.goto('/index.html', { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'สรรพากร');
  await page.waitForTimeout(800);
  await expect(page.locator('.ome-pal-sec')).toHaveCount(0);
  await expect(page.locator('.ome-pal-empty')).toBeVisible();
  const before = n;
  await page.fill('.ome-pal-input', 'ภาษี');
  await page.waitForTimeout(800);
  expect(n).toBe(before);
  expect(errors.filter((e) => !/favicon|429|quota/i.test(e))).toEqual([]);
});

test('มือถือ 390: ส่วน "ตามความหมาย" ไม่ล้นจอ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, SEED, true);
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'สรรพากร');
  await expect(page.locator('.ome-pal-sec').first()).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  expect(over).toBe(false);
});
