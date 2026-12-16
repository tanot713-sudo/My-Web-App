// @ts-check
// ห้องเรียนกฎหมาย — ปุ่มแก้คำในบทเรียน (ROADMAP แถว 9g16)
// known-answer ของ LawCalc (cleanFix/fixesFor/applyFixes/countFix) + หน้า classroom-law โหมดบทสรุปวิชา
// tanot:law:fix (sync list) = ชั้นแยกจากต้นฉบับใน R2: แทนคำตอนแสดงเท่านั้น · ข้อความทั้งหมดในเทสต์นี้แต่งขึ้นเอง ไม่ใช่เนื้อหาจริง
const { test, expect } = require('@playwright/test');
const path = require('path');

const L = require(path.join(__dirname, '..', 'law-calc.js'));

test.describe('law-calc.js — แก้คำ', () => {
  test('fixId / cleanFix: รูปแบบ id · คำเดิมต้องมี · คำใหม่ว่างได้ (= ลบคำ) · ขึ้นบรรทัดใหม่/ยาวเกิน/ข้อมูลเสียถูกทิ้ง', () => {
    expect(L.fixId(1000, 0)).toBe('fx-rs0000');
    const ok = { id: 'fx-abc123', sid: 'nitikam', part: 'บทที่ 1', from: 'กาลัง', to: 'กำลัง', createdAt: 5 };
    expect(L.cleanFix(ok)).toEqual({ v: 1, id: 'fx-abc123', sid: 'nitikam', part: 'บทที่ 1', from: 'กาลัง', to: 'กำลัง', createdAt: 5 });
    expect(L.cleanFix({ ...ok, part: undefined }).part).toBe('');      // ไม่มีหัวข้อ = ทั้งวิชา
    expect(L.cleanFix({ ...ok, to: '' }).to).toBe('');                  // ลบคำ
    for (const bad of [null, 'x', {}, { ...ok, id: 'mk-abc123' }, { ...ok, sid: '' }, { ...ok, sid: '__proto__' }, { ...ok, from: '' }, { ...ok, from: '   ' },
      { ...ok, from: 'ก\nข' }, { ...ok, to: 'ก\nข' }, { ...ok, from: 'ก'.repeat(L.MAX_FIX + 1) }, { ...ok, to: 'ก'.repeat(L.MAX_FIX + 1) }, { ...ok, from: 'กำลัง', to: 'กำลัง' }]) {
      expect(L.cleanFix(bad)).toBe(null);
    }
    expect(L.cleanFixes([ok, ok, { ...ok, id: 'fx-zzz999' }, 'x']).map((f) => f.id)).toEqual(['fx-abc123', 'fx-zzz999']);
  });

  test('fixesFor: เฉพาะวิชานั้น · หัวข้อนั้น + ทั้งวิชา · คำยาวก่อน (คำสั้นที่อยู่ในคำยาวไม่ไปแทนก่อน)', () => {
    const list = L.cleanFixes([
      { id: 'fx-a00001', sid: 'nitikam', part: '', from: 'สทิธิ', to: 'สิทธิ', createdAt: 1 },
      { id: 'fx-a00002', sid: 'nitikam', part: 'บทที่ 2', from: 'คำ', to: 'ถ้อยคำ', createdAt: 2 },
      { id: 'fx-a00003', sid: 'nitikam', part: 'บทที่ 1', from: 'ผู้มีสทิธิ', to: 'ผู้ทรงสิทธิ', createdAt: 3 },
      { id: 'fx-a00004', sid: 'viaya', part: '', from: 'อยัการ', to: 'อัยการ', createdAt: 4 },
    ]);
    expect(L.fixesFor(list, 'nitikam', 'บทที่ 1').map((f) => f.id)).toEqual(['fx-a00003', 'fx-a00001']);
    expect(L.fixesFor(list, 'nitikam', 'บทที่ 2').map((f) => f.id)).toEqual(['fx-a00001', 'fx-a00002']);
    expect(L.fixesFor(list, 'viaya', 'อะไรก็ได้').map((f) => f.id)).toEqual(['fx-a00004']);
    expect(L.fixesFor(list, 'tanai', 'บทที่ 1')).toEqual([]);
  });

  test('applyFixes / countFix: แทนทุกจุด · คำที่แทนแล้วไม่ถูกแทนซ้ำ · ลบคำ · ไม่มีคำ = ข้อความเดิม', () => {
    const fx = L.fixesFor(L.cleanFixes([
      { id: 'fx-b00001', sid: 's', part: '', from: 'สทิธิ', to: 'สิทธิ', createdAt: 1 },
      { id: 'fx-b00002', sid: 's', part: '', from: 'ผู้มีสทิธิ', to: 'ผู้ทรงสิทธิ', createdAt: 2 },
      { id: 'fx-b00003', sid: 's', part: '', from: 'ก', to: 'กก', createdAt: 3 },
      { id: 'fx-b00004', sid: 's', part: '', from: ' (ซ้ำ)', to: '', createdAt: 4 },
    ]), 's', 'x');
    expect(L.applyFixes('ผู้มีสทิธิ และ สทิธิ (ซ้ำ) ก', fx)).toBe('ผู้ทรงสิทธิ และ สิทธิ กก');
    expect(L.applyFixes('ไม่มีคำที่ต้องเปลี่ยน', fx)).toBe('ไม่มีคำที่ต้องเปลี่ยน');
    expect(L.applyFixes('ข้อความ', [])).toBe('ข้อความ');
    expect(L.applyFixes(null, fx)).toBe('');
    expect(L.countFix('สทิธิ ก สทิธิ', 'สทิธิ')).toBe(2);
    expect(L.countFix('ข้อความ', 'ไม่มี')).toBe(0);
    expect(L.countFix('ข้อความ', '')).toBe(0);
  });
});

// ── หน้า: แก้คำในบทสรุปวิชา ─────────────────────────────────────────────────────────────
const IDX = { v: 1, at: '2026-12-17T00:00:00Z', courses: { nitikam: { summary: 'crs00001' } }, subjects: [] };
const COURSE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, exam: [], drill: [],
  lesson: { groups: [], parts: [1, 2].map((n) => ({ title: 'บทที่ ' + n, md: '## หัวเรื่อง ' + n + '\n\nผู้มีสทิธิ ตามบทที่ ' + n + ' และ สทิธิ อีกครั้ง\n\n- ข้อหนึ่ง' })) } };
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
    const body = { idx00001: IDX, crs00001: COURSE }[u.searchParams.get('id')];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 404, body: '' });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/classroom-law.html#course-nitikam');
  await page.waitForSelector('#clLessonBody [data-lopen]');
  return errors;
}
const fixes = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:fix') || '[]'));
// เลือกคำในย่อหน้าแรกของบทเรียน (เหมือนผู้ใช้ลากเลือก)
async function selectWord(page, word) {
  await page.evaluate((w) => {
    const p = document.querySelector('#lsText .prose p'), n = p.firstChild, i = n.nodeValue.indexOf(w);
    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length);
    getSelection().removeAllRanges(); getSelection().addRange(r);
  }, word);
  await expect(page.locator('#lrSel')).toBeVisible();
}

test.describe('หน้า: แก้คำในบทสรุปวิชา', () => {
  test('เลือกคำ → แก้คำ ทั้งวิชา: ทุกจุดทุกหัวข้อเปลี่ยน · เก็บใน tanot:law:fix · รายการเลิกแก้ได้', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const errors = await openCourse(page);
    await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
    await selectWord(page, 'สทิธิ');
    await page.click('[data-lrsel="fix"]');
    await expect(page.locator('#lrFixDlg')).toBeVisible();
    await expect(page.locator('#lrFixFrom')).toHaveValue('สทิธิ');
    await page.fill('#lrFixTo', 'สิทธิ');
    await page.click('#lrFixAll');
    await page.click('#lrFixSave');
    await expect(page.locator('#lrFixDlg')).toBeHidden();
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้มีสิทธิ ตามบทที่ 1 และ สิทธิ อีกครั้ง');
    const a = await fixes(page);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ sid: 'nitikam', part: '', from: 'สทิธิ', to: 'สิทธิ' });
    // ทั้งวิชา = หัวข้ออื่นเปลี่ยนด้วย
    await page.click('#lsNext');
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้มีสิทธิ ตามบทที่ 2 และ สิทธิ อีกครั้ง');
    // เลือกคำที่แก้แล้ว → กล่องแสดงรายการของวิชา → เลิกแก้ = กลับเป็นต้นฉบับ
    await selectWord(page, 'สิทธิ');
    await page.click('[data-lrsel="fix"]');
    await expect(page.locator('#lrFixList [data-fxdel]')).toHaveCount(1);
    await page.click('#lrFixList [data-fxdel]');
    await expect(page.locator('#lrFixList [data-fxdel]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้มีสทิธิ ตามบทที่ 2 และ สทิธิ อีกครั้ง');
    expect(await fixes(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('หัวข้อนี้ (ค่าเริ่มต้น) แก้แค่หัวข้อเดียว · ลบคำได้ · ค่าที่ seed ไว้แสดงตั้งแต่เปิด', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const errors = await openCourse(page, { 'tanot:law:fix': [{ v: 1, id: 'fx-seed001', sid: 'nitikam', part: 'บทที่ 2', from: ' อีกครั้ง', to: '', createdAt: 1 }] });
    await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
    await expect(page.locator('#lsTitle')).toHaveText('บทที่ 1');
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้มีสทิธิ ตามบทที่ 1 และ สทิธิ อีกครั้ง');
    await selectWord(page, 'ผู้มีสทิธิ');
    await page.click('[data-lrsel="fix"]');
    await page.fill('#lrFixTo', 'ผู้ทรงสิทธิ');
    await page.click('#lrFixSave');
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้ทรงสิทธิ ตามบทที่ 1 และ สทิธิ อีกครั้ง');
    await page.click('#lsNext');
    await expect(page.locator('#lsText .prose p').first()).toHaveText('ผู้มีสทิธิ ตามบทที่ 2 และ สทิธิ'); // ของ seed (ลบคำ) · คำของบทที่ 1 ไม่มาที่นี่
    expect((await fixes(page)).map((f) => f.part).sort()).toEqual(['บทที่ 1', 'บทที่ 2']);
    expect(errors).toEqual([]);
  });

  test('คำเดิมที่หาในต้นฉบับไม่เจอ = แจ้งในกล่อง ไม่บันทึก · คำใหม่เหมือนคำเดิม = ปุ่มบันทึกกดไม่ได้', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const errors = await openCourse(page);
    await page.locator('#clLessonBody .lt-list [data-lopen]').first().click();
    await selectWord(page, 'สทิธิ');
    await page.click('[data-lrsel="fix"]');
    await expect(page.locator('#lrFixSave')).toBeDisabled();
    await page.fill('#lrFixFrom', 'ไม่มีในบทนี้');
    await page.fill('#lrFixTo', 'อะไรก็ได้');
    await page.click('#lrFixSave');
    await expect(page.locator('#lrFixMsg')).not.toBeEmpty();
    await expect(page.locator('#lrFixDlg')).toBeVisible();
    expect(await fixes(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
