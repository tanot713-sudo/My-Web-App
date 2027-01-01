// โหมดสอบ (ห้องเรียนกฎหมาย): law-exam-calc.js known-answer + นับถอยหลัง / วันนี้ทำอะไร / ข้อสอบจับเวลาในหน้า
// ข้อความทั้งหมดแต่งขึ้นสำหรับเทสต์ (เนื้อหาจริงอยู่ใน R2 เท่านั้น)
const path = require('path');
const { test, expect } = require('@playwright/test');
const { exm, mx } = require('./law-ui.js');
const X = require('../law-exam-calc.js');

const DAY = 86400000, MIN = 60000;
const NOW = new Date(2030, 0, 10, 15, 30).getTime();
const card = (n, o) => Object.assign({ id: 'st-pvp-' + n + '-a', kind: 'st', ref: 'pvp:' + n, dueAt: NOW + 9 * DAY, createdAt: NOW - 40 * DAY }, o);

test.describe('law-exam-calc', () => {
  test('นับวันตามปฏิทิน ไม่ขึ้นกับเวลาของวัน · วันที่ผิด = null', () => {
    expect(X.daysLeft('2030-01-10', NOW)).toBe(0);
    expect(X.daysLeft('2030-01-11', new Date(2030, 0, 10, 23, 59).getTime())).toBe(1);
    expect(X.daysLeft('2030-03-01', NOW)).toBe(50);
    expect(X.daysLeft('2030-01-08', NOW)).toBe(-2);
    for (const bad of ['', null, '2030-02-30', '10/1/2030', 5]) expect(X.daysLeft(bad, NOW)).toBeNull();
  });

  test('countdown: ใกล้สุดก่อน → ยังไม่ตั้ง → ผ่านไปแล้ว (เฉพาะสนามที่แสดงเสมอ)', () => {
    const K = ['neti1', 'neti2', 'judge', 'lawyer'];
    const r = X.countdown({ neti2: { examDate: '2030-04-10' }, lawyer: { examDate: '2030-02-07' }, judge: { examDate: '2029-01-01' } }, K, ['lawyer', 'neti2'], NOW);
    expect(r).toEqual([{ key: 'lawyer', date: '2030-02-07', days: 28 }, { key: 'neti2', date: '2030-04-10', days: 90 }]);
    expect(X.nearest(r).key).toBe('lawyer');
    const none = X.countdown({ lawyer: { examDate: '2030-01-01' } }, K, ['lawyer', 'neti2'], NOW);
    expect(none.map((x) => [x.key, x.days])).toEqual([['neti2', null], ['lawyer', -9]]);
    expect(X.nearest(none)).toBeNull();
    expect(X.nearest(X.countdown(null, K, ['lawyer'], NOW))).toBeNull();
  });

  test('perDay: หารด้วยวันที่เหลือ อยู่ในขอบเขต หักที่ทำแล้ววันนี้', () => {
    expect(X.perDay(100, 0, 20, 1, 50)).toBe(5);
    expect(X.perDay(98, 2, 20, 1, 50)).toBe(3);
    expect(X.perDay(95, 5, 20, 1, 50)).toBe(0);
    expect(X.perDay(100, 0, 0, 1, 1000)).toBe(100); // สอบวันนี้
    expect(X.perDay(60, 0, null, 1, 50)).toBe(2);   // ไม่มีวันสอบ = 30 วัน
    expect(X.perDay(100, 0, 2, 1, 8)).toBe(8);
    expect(X.perDay(2, 0, 90, 3, 8)).toBe(2);
    expect(X.perDay(0, 9, 3, 1, 8)).toBe(0);
  });

  test('มาตราอ่อน: จากประวัติ FSRS จริง (ไม่นับการ์ดที่ยังไม่เคยทบทวน/จำแม่นแล้ว) มาตราสำคัญขึ้นก่อน', () => {
    const cards = [
      card('1', {}),                                                                        // ไม่เคยทบทวน
      card('2', { lastReview: NOW - DAY, stability: 60, difficulty: 7, lapses: 1, reps: 5 }), // เคยลืมแต่จำแม่นแล้ว
      card('3', { lastReview: NOW - DAY, stability: 3, difficulty: 5, lapses: 0, reps: 1 }),  // ใหม่ จำได้
      card('4', { lastReview: NOW - DAY, stability: 1, difficulty: 7, lapses: 1, reps: 0 }),
      card('5', { lastReview: NOW - DAY, stability: 1, difficulty: 7, lapses: 1, reps: 0 }),
      card('6', { lastReview: NOW - 90 * DAY, stability: 30, difficulty: 5, lapses: 0, reps: 3 }) // ทิ้งนาน R = 0.75
    ];
    expect(X.weakRefs(cards, { 'pvp:5': 2 }, NOW).map((w) => w.ref)).toEqual(['pvp:5', 'pvp:4', 'pvp:6']);
  });

  test('plan: ลำดับ ทบทวน → อ่อน → มาตราสำคัญที่ยังไม่ท่อง → อ่านค้าง · จำนวนตามวันที่เหลือ', () => {
    const imp = X.mergeImp({ a: { 'pvp:10': 1, 'pvp:9': 1, 'pvp:100': 2, 'pvp:4': 2, bad: 2, 'pvp:7': 9 }, b: { 'pvp:9': 2 }, c: null });
    expect(imp).toEqual({ 'pvp:10': 1, 'pvp:9': 2, 'pvp:100': 2, 'pvp:4': 2 });
    const o = { now: NOW, days: 2, due: 90, reviewedToday: 10, cards: [card('4', { lastReview: NOW - DAY, stability: 1, difficulty: 7, lapses: 1 })],
      stars: {}, imp, newPerDay: 10, reading: [{ sid: 'x', label: 'เก่า', at: 1, left: 4 }, { sid: 'y', label: 'ใหม่', at: 2, left: null }, { sid: 'z', label: 'จบแล้ว', at: 3, left: 0 }] };
    expect(X.plan(o)).toEqual([
      { t: 'review', n: 40, total: 90 },
      { t: 'weak', refs: ['pvp:4'], total: 1 },
      { t: 'learn', refs: ['pvp:9', 'pvp:100'], total: 3 },
      { t: 'read', sid: 'y', label: 'ใหม่', n: null, total: null },
      { t: 'read', sid: 'x', label: 'เก่า', n: 2, total: 4 }
    ]);
    // ทบทวนมาตราอ่อนไปแล้ววันนี้ = ไม่ขึ้นซ้ำ · ติดดาวแล้ว = ไม่ใช่มาตราที่ยังไม่ท่อง
    const o2 = Object.assign({}, o, { due: 0, reading: [], stars: { 'pvp:9': { at: 1 }, 'pvp:100': { at: 1 }, 'pvp:10': { at: 1 } }, cards: [card('4', { lastReview: NOW - 1000, stability: 1, difficulty: 7, lapses: 1 })] });
    expect(X.plan(o2)).toEqual([]);
  });

  test('ตัวจับเวลา: เดินตามนาฬิกา หยุดพัก ทำต่อ ส่ง หมดเวลา', () => {
    const a = X.begin({ sid: 's', title: 't', q: ['e|a', 'e|b'], minutes: 60, rnd: 'zz' }, NOW);
    expect(X.clean(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect(X.left(a, NOW + 10 * MIN)).toBe(50 * MIN);
    expect(X.left(a, NOW - 5 * MIN)).toBe(60 * MIN); // นาฬิกาถอยหลัง
    const p = X.pause(a, NOW + 10 * MIN);
    expect(X.left(p, NOW + 500 * MIN)).toBe(50 * MIN);
    expect(X.expired(p, NOW + 500 * MIN)).toBe(false);
    const r = X.resume(p, NOW + 500 * MIN);
    expect(X.left(r, NOW + 520 * MIN)).toBe(30 * MIN);
    const s = X.finish(r, NOW + 520 * MIN);
    expect([s.end, s.used, s.doneAt, s.runAt]).toEqual(['submit', 30 * MIN, NOW + 520 * MIN, null]);
    expect(X.finish(s, NOW + 999 * MIN)).toBe(s);
    const t = X.finish(r, NOW + 5000 * MIN);
    expect([t.end, t.used, t.doneAt]).toEqual(['timeout', 60 * MIN, NOW + 550 * MIN]);
    expect(X.unanswered({ q: ['e|a', 'e|b'], ans: { 'e|a': ' ', 'e|b': 'x' } })).toBe(1);
    expect([X.clock(3661000), X.clock(1, true), X.clock(-5)]).toEqual(['1:01:01', '0:00:01', '0:00:00']);
    expect([X.minutes('90', 5), X.minutes('', 5), X.minutes(9999, 5), X.minutes(-1, 5)]).toEqual([90, 5, 600, 5]);
  });

  test('clean: ทิ้งแถวผิดรูป ไม่ตัดคำตอบยาว', () => {
    const a = X.begin({ sid: 's', title: 't', q: ['e|a'], minutes: 5, rnd: 'q' }, NOW), long = 'ก'.repeat(200000);
    expect(X.clean(Object.assign({}, a, { ans: { 'e|a': long, other: 'x' } })).ans).toEqual({ 'e|a': long });
    expect(X.cleanAll([null, {}, Object.assign({}, a, { id: '<x>' }), Object.assign({}, a, { q: [] }), X.row(a)], { [a.id + '|e|a']: long, [a.id + '|e|zz']: 'x' })).toEqual([Object.assign({}, a, { ans: { 'e|a': long } })]);
    expect(X.row(a)).not.toHaveProperty('ans');
    expect([X.endsAt(a), X.endsAt(X.pause(a, NOW + MIN))]).toEqual([NOW + 5 * MIN, null]);
  });
});

/* ── หน้าเว็บ ── */
const COURSE = { v: 1, subject: 'nitikam', kind: 'summary', topics: {}, drill: [], lesson: { groups: [], parts: [{ title: 'บทที่ 1', md: 'ข้อความ' }, { title: 'บทที่ 2', md: 'ข้อความ' }, { title: 'บทที่ 3', md: 'ข้อความ' }] },
  exam: [1, 2, 3].map((i) => ({ q: 'โจทย์สมมุติข้อที่ ' + i, a: 'แนวคำตอบสมมุติ ' + i })),
  write: [
    { id: 'ex-one', group: 'กลุ่มหนึ่ง', title: 'โจทย์หนึ่ง', facts: 'ข้อเท็จจริงสมมุติ', tasks: [{ title: 'ร่างคำฟ้อง', points: 10, answer: 'แนว ก' }, { title: 'ร่างหนังสือ', answer: 'แนว ข' }] },
    { id: 'ex-two', group: 'กลุ่มหนึ่ง', title: 'โจทย์สอง', facts: 'ข้อเท็จจริงที่สอง', tasks: [{ title: 'ร่างคำร้อง', answer: 'แนว ค' }] }] };
const rows = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:mock') || '[]'));

const answers = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:mockans') || '{}'));

async function open(page, hash, seed, lang, sync) {
  const files = { idx00001: { v: 1, at: '2026-11-29T00:00:00Z', courses: { nitikam: { summary: 'crs00001' } }, subjects: [] }, crs00001: COURSE };
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/api/files**', (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get('latest') === 'index') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'idx00001' }) });
    const f = files[u.searchParams.get('id')];
    return f ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(([s, l, y]) => {
    if (y) window.TANOT_SYNC = { enabled: true, initialDelay: 1e8, interval: 1e9 };
    window.TANOT_FILES = { enabled: true };
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem('__seeded', '1'); localStorage.setItem('ome:lang', l);
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, [seed || {}, lang || 'th', !!sync]);
  await page.clock.install({ time: new Date(NOW) });
  await page.goto('/classroom-law.html' + hash);
  await page.waitForFunction(() => window.__barprep && document.querySelector('#clMockCard, #clSubjGrid .cl-subj'));
  return errors;
}

test('หน้าแรก: ยังไม่ตั้งวันสอบ → ตั้งในหน้าตั้งค่า → นับถอยหลังทั้งสองสนาม ใกล้สุดก่อน', async ({ page }) => {
  const errors = await open(page, '');
  const r = page.locator('#clExamRows [data-exam]');
  await expect(r).toHaveCount(2);
  await expect(r.locator('a')).toHaveText([/ตั้งวันสอบ$/, /ตั้งวันสอบ$/]);
  await expect(r.locator('.exam-leaf.none')).toHaveCount(2);
  const key = await r.first().getAttribute('data-exam'), other = key === 'neti2' ? 'lawyer' : 'neti2';
  await r.first().locator('a').click(); // เปิดแถวของสนามที่กดให้เลย
  await expect(page.locator('.exam-card[open]')).toHaveCount(1);
  await expect(page.locator('.exam-card[data-key="' + key + '"] [data-f="examDate"]')).toBeInViewport();
  await page.locator('.exam-card[data-key="' + other + '"] > summary').click();
  await page.locator('.exam-card[data-key="neti2"] [data-f="examDate"]').fill('2030-04-10');
  await page.locator('.exam-card[data-key="lawyer"] [data-f="examDate"]').fill('2030-02-07');
  await page.evaluate(() => { location.hash = '#home'; });
  await expect(r.locator('.d')).toHaveText(['อีก 28 วัน', 'อีก 90 วัน']);
  await expect(r.first()).toHaveAttribute('data-exam', 'lawyer');
  await expect(page.locator('#clExamRows .near')).toHaveCount(1);
  // แผ่นปฏิทินอยู่ระดับเดียวกัน · "ภาค 2" ไม่ถูกตัดกลาง ทุกความกว้าง
  for (const width of [360, 390, 768, 1100]) {
    await page.setViewportSize({ width, height: 844 });
    const g = await page.evaluate(() => {
      const t = document.querySelector('[data-exam="neti2"] .title').firstChild, at = t.data.indexOf('ภาค'), a = document.createRange();
      a.setStart(t, at); a.setEnd(t, t.length);
      return { lines: new Set([...a.getClientRects()].map((r) => Math.round(r.top))).size, leaf: [...document.querySelectorAll('#clExamRows .exam-leaf')].map((e) => Math.round(e.getBoundingClientRect().top)) };
    });
    expect(g.lines, String(width)).toBe(1);
    expect(Math.abs(g.leaf[0] - g.leaf[1]), String(width)).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

const PLAN_SEED = {
  'tanot:barprep:examdates': { lawyer: { examDate: '2030-02-07' }, neti2: { examDate: '2030-04-10' } },
  'tanot:law:cards': [
    { id: 'st-lawyer-52-a', kind: 'st', ref: 'lawyer:52', createdAt: NOW - 9 * DAY, dueAt: NOW - DAY, lastReview: NOW - 3 * DAY, stability: 1, difficulty: 7, lapses: 1, reps: 1 },
    { id: 'st-lawyer-83-a', kind: 'st', ref: 'lawyer:83', createdAt: NOW - 9 * DAY, dueAt: NOW + 9 * DAY, lastReview: NOW - DAY, stability: 40, difficulty: 4, lapses: 0, reps: 3 }],
  'tanot:law:stars': { 'lawyer:52': { at: 1 }, 'lawyer:83': { at: 1 } },
  'tanot:law:imp': { lawyer474: { 'lawyer:33': 2, 'lawyer:52': 1, 'nopack:1': 2 } },
  'tanot:law:pos': { nitikam: { part: 'บทที่ 2', frac: 0, label: 'บทที่ 2', at: NOW - 1000 } },
  'tanot:barprep:lessonread': { nitikam: { 'บทที่ 1': 1 } }
};

test('วันนี้ทำอะไร: ลำดับจากข้อมูลจริง กดแล้วไปที่มาตรา/บทที่ค้าง', async ({ page }) => {
  const errors = await open(page, '', PLAN_SEED);
  await expect(page.locator('#clPlan [data-due]')).toHaveAttribute('aria-label', 'ทบทวน 1 ใบ');
  await expect(page.locator('#clPlan [data-due] .v')).toHaveText('1');
  await expect(page.locator('#clNow [data-cont]')).toHaveAttribute('aria-label', /วันนี้อ่าน 1 หัวข้อ \(เหลือ 2\)$/); // บทที่ค้างอยู่หัวกล่อง ไม่ซ้ำเป็นแถว
  await expect(page.locator('#clNow b[data-i18n-skip]')).toHaveText('บทที่ 2');
  await expect(page.locator('#clNow .ticks > i.on')).toHaveCount(1);
  const p = page.locator('#clPlan [data-plan]');
  await expect(p).toHaveCount(2);
  expect(await p.evaluateAll((a) => a.map((x) => x.dataset.plan))).toEqual(['weak', 'learn']);
  await expect(p.locator('.v')).toHaveText(['1', '1']);
  await expect(page.locator('#clToday [data-ref]')).toHaveCount(0); // เลขมาตราอยู่ในกล่องที่เปิดจากแถว
  const dlg = page.locator('#clSecDlg');
  // ครบทุกมาตราแล้ว = ไม่บอกจำนวน · ชื่อกฎหมายครั้งเดียว ชิปเหลือเลข ชื่อเต็มอยู่ใน aria-label
  await p.nth(0).click();
  await expect(dlg.locator('h2')).toHaveText('มาตราที่ยังอ่อน');
  await expect(dlg.locator('.meta')).toHaveCount(0);
  await expect(dlg.locator('.chip')).toHaveText('ม.52');
  expect(await dlg.locator('.chip').getAttribute('aria-label')).toBe(require('../law-calc.js').secLabel('lawyer', '52'));
  await dlg.locator('[data-moreclose]').click();
  await expect(dlg).toBeHidden();
  await p.nth(1).click();
  await dlg.locator('[data-ref="lawyer:33"]').click();
  await expect(dlg).toBeHidden();
  await expect(page).toHaveURL(/#course-lawyer474\/statutes$/);
  await expect(page.locator('.st-sec[data-n="33"]')).toBeInViewport({ timeout: 15000 });
  await page.evaluate(() => { location.hash = '#home'; });
  await page.locator('#clNow [data-cont="nitikam"]').click();
  await expect(page.locator('#lsTitle')).toHaveText('บทที่ 2');
  expect(errors).toEqual([]);
});

test('จับเวลา: ตั้งเวลา เริ่ม เขียน หยุดพัก ปิดหน้าแล้วกลับมา ส่ง ดูครั้งก่อน', async ({ page }) => {
  const errors = await open(page, '#course-nitikam/exam', { 'tanot:law:writedraft': { 'nitikam|ex-one|0': 'ร่างเดิม' } });
  await exm(page, 'mock');
  await expect(page.locator('#clMockSel option')).toHaveText(['ข้อสอบ (3 ข้อ)', 'กลุ่มหนึ่ง — ทั้งชุด (3 ข้อ)', 'โจทย์หนึ่ง', 'โจทย์สอง']);
  await page.locator('#clMockSel').selectOption('w|ex-one');
  await expect(page.locator('#clMockCountF')).toBeHidden();
  await page.locator('#clMockMin').fill('90');
  await page.locator('#clMockStart').click();
  await expect(page.locator('#clMockTimer')).toHaveText(/^1:(30:00|29:5\d)$/);
  await expect(page.locator('#clWriteCard')).toBeHidden(); // แนวคำตอบของการ์ดอื่นไม่โผล่ระหว่างทำ
  await expect(page.locator('#clMockAns')).toHaveValue('');
  await page.locator('#clMockAns').fill('คำตอบข้อแรก');
  await page.locator('#clMockNext').click();
  await page.locator('#clMockAns').fill('คำตอบข้อสอง');
  await page.reload(); // ปิดหน้าทันทีหลังพิมพ์
  await expect(page.locator('#clMockAns')).toHaveValue('คำตอบข้อสอง');
  await page.locator('#clMockPrev').click();
  await expect(page.locator('#clMockAns')).toHaveValue('คำตอบข้อแรก');
  await page.clock.fastForward('30:00');
  await expect(page.locator('#clMockTimer')).toHaveText(/^(1:00:00|0:59:\d\d)$/);
  await mx(page, 'clMockPause');
  const left = await page.locator('#clMockArea [role="status"]').textContent();
  await expect(page.locator('#clMockAns')).toHaveCount(0);
  await page.clock.fastForward('05:00:00');
  await page.reload();
  await expect(page.locator('#clMockArea [role="status"]')).toHaveText(left);
  await page.evaluate(() => { location.hash = '#home'; });
  await expect(page.locator('#clMockRows')).toContainText('โจทย์หนึ่ง');
  await page.locator('#clMockRows a').click();
  await page.locator('#clMockResume').click();
  await mx(page, 'clMockFinish');
  await expect(page.locator('#clMockArea .callout')).toContainText('ส่งแล้ว — ตอบ 2 จาก 2 ข้อ ใช้เวลา 0:30:');
  await page.locator('#clMockArea details').first().locator('summary').first().click();
  await expect(page.locator('#clMockArea .mock-my').first()).toHaveText('คำตอบข้อแรก');
  expect((await rows(page))[0]).toMatchObject({ sid: 'nitikam', end: 'submit', runAt: null, limit: 90 * MIN });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:law:writedraft')))).toEqual({ 'nitikam|ex-one|0': 'ร่างเดิม' });
  await page.reload();
  await exm(page, 'mock');
  await page.locator('#clMockHist summary').click();
  await page.locator('#clMockHist [data-mx="view"]').click();
  await expect(page.locator('#clMockArea .callout')).toContainText('ตอบ 2 จาก 2 ข้อ');
  await page.locator('#clMockAgain').click();
  await page.locator('#clMockHist summary').click();
  await page.locator('#clMockHist [data-mx="del"]').click();
  await page.locator('dialog[open] .btn.danger').click();
  await expect.poll(() => rows(page)).toEqual([]);
  expect(await answers(page)).toEqual({});
  expect(errors).toEqual([]);
});

test('จับเวลา: หมดเวลาขณะเปิดอยู่ และหมดระหว่างปิดหน้า — คำตอบอยู่ครบ', async ({ page }) => {
  await open(page, '#course-nitikam/exam');
  await exm(page, 'mock');
  await page.locator('#clMockCount').fill('2');
  await page.locator('#clMockMin').fill('10');
  await page.locator('#clMockStart').click();
  await page.locator('#clMockAns').fill('ทันก่อนหมดเวลา');
  await page.clock.fastForward('10:01');
  await expect(page.locator('#clMockArea .callout')).toContainText('หมดเวลา — ตอบ 1 จาก 2 ข้อ');
  expect(Object.values(await answers(page))).toEqual(['ทันก่อนหมดเวลา']);
  await page.locator('#clMockAgain').click();
  await page.locator('#clMockStart').click();
  await page.locator('#clMockAns').fill('ก่อนปิดหน้า');
  await page.goto('about:blank');
  await page.clock.fastForward('01:00:00');
  await page.goto('/classroom-law.html#course-nitikam/exam');
  await expect(page.locator('#clMockArea .callout')).toContainText('หมดเวลา — ตอบ 1 จาก 2 ข้อ');
  const a = (await rows(page))[1];
  expect([a.end, a.used, a.doneAt - a.at]).toEqual(['timeout', 10 * MIN, 10 * MIN]);
});

test('จับเวลา: ส่งทั้งที่ยังตอบไม่ครบ = ถามก่อน · ยกเลิก = ลบหลังยืนยัน · อีกแท็บหยุดพัก = แท็บนี้หยุดตาม', async ({ page, context }) => {
  await open(page, '#course-nitikam/exam');
  await exm(page, 'mock');
  await page.locator('#clMockStart').click();
  await mx(page, 'clMockFinish');
  await expect(page.locator('dialog[open]')).toContainText('ยังไม่ได้ตอบ 3 ข้อ');
  await page.locator('dialog[open] .btn').first().click();
  await expect(page.locator('#clMockTimer')).toBeVisible();
  const b = await context.newPage();
  await b.goto('/credits.html');
  await b.evaluate(() => { const l = JSON.parse(localStorage.getItem('tanot:law:mock')); l[0].used = 60000; l[0].runAt = null; localStorage.setItem('tanot:law:mock', JSON.stringify(l)); });
  await expect(page.locator('#clMockResume')).toBeVisible();
  await page.locator('#clMockDrop').click();
  await page.locator('dialog[open] .btn.danger').click();
  await expect(page.locator('#clMockStart')).toBeVisible();
  expect(await rows(page)).toEqual([]);
});

test('การ์ดวันนี้: ส่วนแรกที่มีเนื้อหาชิดขอบในของการ์ด ระยะบนเท่าล่าง', async ({ page }) => {
  await open(page, '');
  const gap = (fill) => page.evaluate((fill) => {
    ['clNow', 'clMockRows', 'clPlan'].forEach((id) => { document.getElementById(id).innerHTML = id === fill ? '<a class="list-row">x</a>' : ''; });
    const c = document.getElementById('clToday').getBoundingClientRect(), f = document.getElementById(fill || 'clExams'), e = document.getElementById('clExams');
    return { top: Math.round(f.getBoundingClientRect().top - c.top), line: getComputedStyle(f).borderTopWidth, bottom: Math.round(c.bottom - e.getBoundingClientRect().bottom), examLine: getComputedStyle(e).borderTopWidth };
  }, fill);
  for (const width of [390, 1100]) {
    await page.setViewportSize({ width, height: 844 });
    for (const fill of ['', 'clMockRows', 'clPlan']) {
      const g = await gap(fill), at = width + ' ' + fill;
      expect(g.top, at).toBe(g.bottom);
      expect(g.line, at).toBe('0px');
      expect(g.examLine, at).toBe(fill ? '1px' : '0px');
    }
  }
});

test('กรณีขอบ: วันสอบผ่านไปแล้ว/วันนี้ · ไม่มีข้อมูล = หน้าไม่พังและไม่มีแผนปลอม · ข้อมูลเสียไม่ล้ม', async ({ page }) => {
  const errors = await open(page, '', { 'tanot:barprep:examdates': { lawyer: { examDate: '2030-01-01' }, neti2: { examDate: '2030-01-10' } }, 'tanot:law:cards': 'x', 'tanot:law:imp': { a: 5 }, 'tanot:law:mock': [null, { id: 3 }], 'tanot:law:mockans': [1] });
  await expect(page.locator('#clExamRows .d')).toHaveText(['วันนี้!', 'ผ่านไปแล้ว 9 วัน']);
  await expect(page.locator('[data-due]')).toHaveCount(0);
  await expect(page.locator('#clPlan')).toBeEmpty();
  await expect(page.locator('#clMockRows')).toBeEmpty();
  expect(errors).toEqual([]);
});

test('จับเวลา: สลับภาษากลางการพิมพ์ — ข้อความ เวลา และข้อที่ทำอยู่คงเดิม', async ({ page }) => {
  await open(page, '#course-nitikam/exam');
  await exm(page, 'mock');
  await page.locator('#clMockStart').click();
  await page.locator('#clMockNext').click();
  await page.locator('#clMockAns').fill('กำลังพิมพ์');
  await page.evaluate(() => OME_LANG.set('en'));
  await expect(page.locator('.mock-progress')).toHaveText('Question 2/3');
  await expect(page.locator('#clMockAns')).toHaveValue('กำลังพิมพ์');
  await expect(page.locator('#clMockTimer')).toHaveText(/^(4:00:00|3:59:5\d)$/);
  await page.evaluate(() => OME_LANG.set('th'));
  await expect(page.locator('.mock-progress')).toHaveText('ข้อที่ 2/3');
  await expect(page.locator('#clMockAns')).toHaveValue('กำลังพิมพ์');
});

/* ── เขียนคำตอบด้วยปากกา ── */
const inkRows = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('tanot-law-ink', 1);
  r.onsuccess = () => { const q = r.result.transaction('pages').objectStore('pages').getAll(); q.onsuccess = () => { r.result.close(); res(q.result.map((x) => [x.id, x.s.length])); }; };
}));
// ลากเส้นบนกระดาษแผ่นที่ n (0 = แผ่นแรก) ที่ความสูง fy ของแผ่น
async function draw(page, box, fy, n) {
  const pg = page.locator(box + ' .ans-page').nth(n || 0);
  await pg.evaluate((el, f) => { const r = el.getBoundingClientRect(); (el.closest('[data-fx]') || document.scrollingElement).scrollBy(0, r.top + r.height * f - innerHeight / 2); }, fy);
  const b = await pg.boundingBox(), y = b.y + b.height * fy;
  await page.mouse.move(b.x + b.width * 0.2, y); await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, y + 4, { steps: 4 }); await page.mouse.up();
}
const strokes = (page, box) => page.locator(box + ' .ans-page g path');

test('ลายมือ: เข้ารหัสเส้น ลบ รวมแถว — ค่าเดิมกลับมาครบ แถวผิดรูปไม่ล้ม', () => {
  const C = require('../law-calc.js');
  expect(C.packStroke([10.4, 20, 11, 20, 50, 60, 40, 55])).toBe('10 20 40 40 -10 -5');
  expect(C.unpackStroke('10 20 40 40 -10 -5')).toEqual([10, 20, 50, 60, 40, 55]);
  expect(C.packStroke([-5, 9999])).toBe('0 ' + C.PAGE_H);
  expect([C.unpackStroke('1 2 3'), C.unpackStroke('<x>'), C.unpackStroke(null)]).toEqual([[], [], []]);
  expect(C.strokeHit([0, 0, 100, 0], 50, 10, 12)).toBe(true); // กลางช่วงเส้น ไม่ใช่แค่จุด
  expect(C.strokeHit([0, 0, 100, 0], 50, 20, 12)).toBe(false);
  const a = { i: 'a', p: '1 1' }, b = { i: 'b', p: '2 2' };
  expect(C.mergePage({ s: [a, a, { i: 'z', p: 'bad' }, 5] }, [b, b], {})).toEqual([a, b]);
  expect(C.mergePage({ s: [a, b] }, [], { a: true })).toEqual([b]);
  expect(C.mergePage(undefined, [], {})).toEqual([]);
  expect(C.inkPageOf('d|s|w|0|12')).toEqual({ key: 'd|s|w|0', n: 12 });
  expect(X.unanswered({ q: ['e|a', 'e|b'], ans: {}, ink: { 'e|a': true } })).toBe(1);
});

test('ร่างคำฟ้อง: เขียนด้วยปากกา หน้าใหม่ต่อเอง ลบ เลิกทำ โหลดใหม่แล้วอยู่ครบ · นิ้วไม่เขียน · ที่พิมพ์ไว้เดิมยังเห็น', async ({ page }) => {
  const W = '#clWriteArea';
  const errors = await open(page, '#course-nitikam/exam', { 'tanot:law:writedraft': { 'nitikam|ex-one|0': 'ร่างที่พิมพ์ไว้' } });
  await exm(page, 'write');
  await page.locator(W + ' [data-ansm="ink"]').click();
  await expect(page.locator(W + ' textarea')).toHaveCount(0);
  await expect(page.locator(W + ' .mock-my')).toHaveText('ร่างที่พิมพ์ไว้');
  const first = W + ' .ans-ink >> nth=0';
  await expect(page.locator(first).locator('.ans-page')).toHaveCount(1);
  await draw(page, W, 0.2);
  await expect(page.locator(first).locator('.ans-page')).toHaveCount(2);
  await draw(page, W, 0.3); await draw(page, W, 0.1, 1);
  await expect(strokes(page, W)).toHaveCount(3);
  await page.evaluate(() => {
    const el = document.querySelector('#clWriteArea .ans-page'), r = el.getBoundingClientRect();
    ['pointerdown', 'pointermove', 'pointerup'].forEach((t, i) => el.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: r.left + 50 + i * 30, clientY: r.top + 50, bubbles: true, cancelable: true })));
  });
  await expect(strokes(page, W)).toHaveCount(3);
  await page.locator(W + ' [data-pent="er"]').click();
  await draw(page, W, 0.3);
  await expect(strokes(page, W)).toHaveCount(2);
  await page.locator(W + ' [data-penundo]').click();
  await expect(strokes(page, W)).toHaveCount(3);
  await page.clock.fastForward(3100);
  await expect.poll(() => inkRows(page)).toEqual([['d|nitikam|ex-one|0|1', 2], ['d|nitikam|ex-one|0|2', 1]]);
  await page.reload();
  await expect(strokes(page, W)).toHaveCount(3); // จำโหมดเขียนด้วย
  // กลับไปพิมพ์: ข้อความเดิมแก้ได้ ลายมือยังเห็นแต่เขียนทับไม่ได้
  await page.locator(W + ' [data-ansm="type"]').click();
  await expect(page.locator(W + ' textarea').first()).toHaveValue('ร่างที่พิมพ์ไว้');
  await expect(strokes(page, W)).toHaveCount(3);
  await draw(page, W, 0.5);
  await expect(strokes(page, W)).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('จับเวลา: เขียนด้วยปากกา เปลี่ยนข้อ/ปิดหน้า/หมดเวลากลางเส้น แล้วลายมืออยู่ครบ · ลบชุด = ลบลายมือ', async ({ page }) => {
  const M = '#clMockArea';
  const errors = await open(page, '#course-nitikam/exam', { 'tanot:law:ui': { ansMode: 'ink' } });
  await exm(page, 'mock');
  await page.locator('#clMockMin').fill('10');
  await page.locator('#clMockStart').click();
  await draw(page, M, 0.1);
  await page.locator('#clMockNext').click();
  await expect(strokes(page, M)).toHaveCount(0);
  await draw(page, M, 0.1); await draw(page, M, 0.2);
  await page.locator('#clMockPrev').click();
  await expect(strokes(page, M)).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(strokes(page, M)).toHaveCount(1);
  // เวลาหมดขณะปากกายังแตะกระดาษ
  await page.locator('#clMockNext').click();
  await expect(strokes(page, M)).toHaveCount(2);
  await page.locator(M + ' .ans-page').first().evaluate((el) => el.closest('[data-fx]').scrollBy(0, el.getBoundingClientRect().top - 200));
  const b = await page.locator(M + ' .ans-page').first().boundingBox();
  await page.mouse.move(b.x + 60, b.y + 200); await page.mouse.down(); await page.mouse.move(b.x + 160, b.y + 210, { steps: 3 });
  await page.clock.fastForward('10:01');
  await expect(page.locator(M + ' .callout')).toContainText('ตอบ 2 จาก 3 ข้อ');
  await page.mouse.up();
  await expect(page.locator(M + ' details.lesson').nth(1).locator('.ans-page g path')).toHaveCount(3);
  await expect(page.locator(M + ' .ans-bar')).toHaveCount(0);
  await page.locator('#clMockAgain').click();
  await page.locator('#clMockHist summary').click();
  await page.locator('#clMockHist [data-mx="del"]').click();
  await page.locator('dialog[open] .danger').click();
  await expect.poll(() => inkRows(page)).toEqual([]);
  expect(errors).toEqual([]);
});

// เริ่มลากเส้นค้างไว้ (ยังไม่ยกปากกา) → คืนตำแหน่ง
async function hold(page, box, fy) {
  const pg = page.locator(box + ' .ans-page').first();
  await pg.evaluate((el, f) => { const r = el.getBoundingClientRect(); (el.closest('[data-fx]') || document.scrollingElement).scrollBy(0, r.top + r.height * f - innerHeight / 2); }, fy);
  const b = await pg.boundingBox(), at = { x: b.x + 40, y: b.y + b.height * fy };
  await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 60, at.y, { steps: 3 });
  return at;
}
const lastWidth = (page, box) => strokes(page, box).last().evaluate((el) => el.getBoundingClientRect().width);

test('ลายมือ: ตัวบันทึกอัตโนมัติทำงานกลางเส้น เส้นที่ลากอยู่ไม่ถูกตัด', async ({ page }) => {
  const W = '#clWriteArea', errors = await open(page, '#course-nitikam/exam', { 'tanot:law:ui': { ansMode: 'ink' } });
  await exm(page, 'write');
  await draw(page, W, 0.1);
  const at = await hold(page, W, 0.2);
  await page.clock.fastForward(3100);
  await expect.poll(() => inkRows(page)).toEqual([['d|nitikam|ex-one|0|1', 1]]); // เส้นแรกลงเครื่องแล้ว
  await page.mouse.move(at.x + 200, at.y, { steps: 5 }); await page.mouse.up();
  await expect(strokes(page, W)).toHaveCount(2);
  expect(await lastWidth(page, W)).toBeGreaterThan(180);
  await page.clock.fastForward(3100);
  await expect.poll(() => inkRows(page)).toEqual([['d|nitikam|ex-one|0|1', 2]]);
  expect(errors).toEqual([]);
});

test('แท็บข้อสอบ: เห็นทีละแบบ · โจทย์ของตัวเองเขียนด้วยปากกา ปิดหน้ากลางรอบแล้วกลับมาบันทึก · เปิดลายมือจากประวัติ · ลบ = ลบลายมือ', async ({ page }) => {
  const W = '#clWrCard', old = { id: 'w5', subj: 'นิติกรรมสัญญา', prompt: 'โจทย์เดิม', answer: 'คำตอบเดิม', minutes: 15, elapsedSec: 60, checklist: { matra: true, dika: false, complete: false }, ts: 5 };
  const errors = await open(page, '#course-nitikam/exam', { 'tanot:law:ui': { ansMode: 'ink' }, 'tanot:barprep:writing': [old] });
  const cards = page.locator('#viewNotes > .card:visible');
  await exm(page, 'mock'); await expect(cards).toHaveCount(1); await expect(cards).toHaveId('clMockCard');
  await exm(page, 'write'); await expect(cards).toHaveCount(2);
  await expect(page.locator(W)).toContainText('โจทย์เดิม');
  await page.locator('#bpWrNew').click();
  await expect(page.locator('#bpWrSubj')).toBeHidden(); // ในหน้าวิชา = วิชานั้น
  await page.locator('#bpWrPrompt').fill('โจทย์ของฉัน');
  await page.locator('#bpWrStart').click();
  await expect(page.locator('#bpWrAnswer')).toBeHidden();
  await draw(page, W, 0.1); await draw(page, W, 0.2);
  await expect(strokes(page, W)).toHaveCount(2);
  await page.locator(W + ' [data-penundo]').click();
  await expect(strokes(page, W)).toHaveCount(1);
  await page.locator(W + ' [data-ansm="type"]').click(); // พิมพ์กับเขียนอยู่ร่วมกัน
  await page.locator('#bpWrAnswer').fill('พิมพ์เพิ่ม');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(page.locator('#bpWrAnswer')).toHaveValue('พิมพ์เพิ่ม');
  await expect(page.locator('#bpWrPrompt')).toHaveValue('โจทย์ของฉัน');
  await expect(strokes(page, W)).toHaveCount(1);
  await page.evaluate(() => { location.hash = '#course-vipaeng/exam'; });
  await expect(page.locator('#bpWrSubj')).toHaveValue('นิติกรรมสัญญา'); // ไม่กลายเป็นของวิชาที่เปิดอยู่
  await page.evaluate(() => { location.hash = '#course-nitikam/exam'; });
  await expect(page.locator('#clExSeg [data-exm="write"] .n')).toHaveText('ทำค้าง');
  await exm(page, 'write');
  await page.locator('#bpWrSave').click();
  await expect(page.locator('#bpWrForm')).toBeHidden();
  const list = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:barprep:writing')));
  expect(list[1]).toEqual(old);
  expect(list[0]).toMatchObject({ subj: 'นิติกรรมสัญญา', prompt: 'โจทย์ของฉัน', answer: 'พิมพ์เพิ่ม' });
  expect(Object.keys(list[0]).sort()).toEqual(Object.keys(old).sort()); // รูปแบบแถวเดิม
  await expect.poll(() => inkRows(page)).toEqual([['w|' + list[0].id + '|1', 1]]);
  await page.reload();
  await page.locator('[data-wview="' + list[0].id + '"] summary').click();
  await expect(page.locator('#bpWrList .ans-page g path')).toHaveCount(1);
  await page.locator('[data-wdel="' + list[0].id + '"]').click();
  await page.locator('dialog[open] .danger').click();
  await expect.poll(() => inkRows(page)).toEqual([]);
  await expect(page.locator('#bpWrList [data-wview]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

for (const [w, h, mode] of [[390, 844, 'type'], [820, 1180, 'ink']]) test(`จอสัมผัส ${w}px: ยังไม่เลือกโหมด = ${mode} · แถบเครื่องมือกดถึงกลางกระดาษ ปุ่มแชทไม่ทับ`, async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: w, height: h } }), page = await ctx.newPage();
  await open(page, '#course-nitikam/exam');
  const fab = page.locator('.ome-ai-fab');
  await expect(fab).toBeVisible();
  await exm(page, 'mock');
  await page.locator('#clMockStart').click();
  await expect(page.locator('#clMockArea [data-ansm][aria-pressed="true"]')).toHaveAttribute('data-ansm', mode);
  await expect(fab).toBeHidden();
  if (mode === 'ink') {
    const top = page.locator('#clMockArea .mock-top');
    expect((await top.boundingBox()).height).toBeLessThan(64); // เวลา + เครื่องมือแถวเดียว
    await page.locator('#clMockArea .ans-page').evaluate((el) => el.closest('[data-fx]').scrollBy(0, el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2 - innerHeight / 2));
    const hit = await page.locator('#clMockArea .mock-top button:not([disabled])').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }));
    expect(hit.length).toBeGreaterThan(4); expect(hit.every(Boolean)).toBe(true);
  }
  if (process.env.LAW_EXAM_SHOTS) await page.screenshot({ path: `${process.env.LAW_EXAM_SHOTS}/run-${w}.png` });
  await page.evaluate(() => { location.hash = '#home'; });
  await expect(page.locator('#clToday')).toBeVisible();
  await expect(fab).toBeVisible();
  await ctx.close();
});

// ── ซิงก์ 2 เครื่อง (พอร์ต 8156) ──
test.describe('ซิงก์ 2 เครื่อง (พอร์ต 8156)', () => {
  const SRV = 'http://localhost:8156';
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });
  const mk = async (browser) => {
    const ctx = await browser.newContext({ baseURL: SRV }), page = await ctx.newPage();
    await open(page, '#course-nitikam/exam', {}, 'th', true);
    await exm(page, 'mock');
    return page;
  };
  const sync = (p) => p.evaluate(() => TanotData.syncNow().then((s) => s.state));

  test('เริ่มเครื่อง A ทำต่อเครื่อง B · A ที่เปิดค้างจนเวลาเดิมหมดไม่ปิดชุดทับ B · คำตอบสองเครื่องอยู่ครบ', async ({ browser }) => {
    const A = await mk(browser), B = await mk(browser);
    await A.locator('#clMockSel').selectOption('w|ex-one');
    await A.locator('#clMockMin').fill('10');
    await A.locator('#clMockStart').click();
    await A.locator('#clMockAns').fill('จากเครื่อง A');
    await A.locator('#clMockNext').click();
    expect(await sync(A)).toBe('ok'); expect(await sync(B)).toBe('ok');
    await expect(B.locator('.mock-progress')).toHaveText('ข้อที่ 2/2');
    await mx(B, 'clMockPause');
    await B.clock.fastForward('20:00');
    await B.locator('#clMockResume').click();
    await B.locator('#clMockAns').fill('จากเครื่อง B');
    await B.clock.fastForward(1000);
    expect(await sync(B)).toBe('ok');
    // A ยังไม่รู้เรื่อง: นาฬิกาของ A เดินเลยเวลาเดิม → ต้องซิงก์ก่อน แล้วเห็นว่ายังทำต่ออยู่
    await A.clock.fastForward('20:02');
    await expect(A.locator('#clMockTimer')).toBeVisible();
    await expect(A.locator('#clMockAns')).toHaveValue('จากเครื่อง B');
    expect((await rows(A))[0].doneAt).toBeNull();
    await mx(A, 'clMockFinish');
    await expect(A.locator('#clMockArea .callout')).toContainText('ตอบ 2 จาก 2 ข้อ');
    expect(await sync(A)).toBe('ok'); expect(await sync(B)).toBe('ok');
    await expect(B.locator('#clMockTimer')).toHaveCount(0);
    expect((await rows(B))[0].end).toBe('submit');
    expect(Object.values(await answers(B)).sort()).toEqual(['จากเครื่อง A', 'จากเครื่อง B']);
  });

  test('ลายมือ: เขียนบนเครื่อง A เห็นบนเครื่อง B ที่เปิดอยู่ และ B เขียนต่อได้โดยเส้นของ A ไม่หาย', async ({ browser }) => {
    const A = await mk(browser), B = await mk(browser), W = '#clWriteArea';
    for (const p of [A, B]) { await exm(p, 'write'); await p.locator(W + ' [data-ansm="ink"]').click(); }
    await draw(A, W, 0.1);
    await A.clock.fastForward(3100);
    await expect.poll(() => inkRows(A)).toHaveLength(1);
    expect(await sync(A)).toBe('ok'); expect(await sync(B)).toBe('ok');
    await expect(strokes(B, W)).toHaveCount(1);
    await draw(B, W, 0.2);
    await B.clock.fastForward(3100);
    await expect.poll(async () => (await inkRows(B))[0][1]).toBe(2);
    expect(await sync(B)).toBe('ok'); expect(await sync(A)).toBe('ok');
    await expect(strokes(A, W)).toHaveCount(2);
  });

  test('ลายมือ: เส้นจากอีกเครื่องเข้ามากลางเส้นที่ลากอยู่ → เส้นไม่ขาด แล้วเห็นครบหลังยกปากกา', async ({ browser }) => {
    const A = await mk(browser), B = await mk(browser), W = '#clWriteArea';
    for (const p of [A, B]) { await exm(p, 'write'); await p.locator(W + ' [data-ansm="ink"]').click(); }
    await draw(A, W, 0.1);
    await A.clock.fastForward(3100);
    await expect.poll(() => inkRows(A)).toHaveLength(1);
    expect(await sync(A)).toBe('ok');
    const at = await hold(B, W, 0.2);
    expect(await sync(B)).toBe('ok');
    await expect.poll(() => inkRows(B)).toHaveLength(1); // ของ A ลงเครื่อง B แล้ว ขณะปากกายังแตะกระดาษ
    await B.mouse.move(at.x + 200, at.y, { steps: 5 }); await B.mouse.up();
    await expect(strokes(B, W)).toHaveCount(2);
    const ws = await strokes(B, W).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(Math.min(...ws)).toBeGreaterThan(180);
    await B.clock.fastForward(3100);
    await expect.poll(async () => (await inkRows(B))[0][1]).toBe(2);
  });

  test('ออฟไลน์/ซิงก์ไม่ได้: หมดเวลาแล้วยังปิดชุดได้ คำตอบอยู่ครบ', async ({ browser }) => {
    const A = await mk(browser);
    await A.locator('#clMockMin').fill('10');
    await A.locator('#clMockStart').click();
    await A.locator('#clMockAns').fill('ก่อนเน็ตหลุด');
    await A.route('**/api/sync**', (r) => r.abort());
    await A.clock.fastForward('10:01');
    await expect(A.locator('#clMockArea .callout')).toContainText('หมดเวลา — ตอบ 1 จาก 3 ข้อ');
  });
});

// จำนวนจริง: อ่อน 8 มาตรา ใหม่ 10 มาตรา หลายกฎหมาย ชื่อบทยาว
const LONG = 'บทที่ 2 ชื่อบทสมมุติที่ยาวมากเพื่อดูว่าบรรทัดรองตัดคำแล้วจำนวนหัวข้อยังเห็นครบ';
const BIG_SEED = () => {
  const ref = (c, n) => c + ':' + n, weak = [52, 33, 40, 51].map((n) => ref('lawyer', n)).concat([1, 2, 3, 4, 5, 6].map((n) => ref('pvp', n)));
  return Object.assign({}, PLAN_SEED, {
    'tanot:barprep:examdates': { lawyer: { examDate: '2030-01-11' }, neti2: { examDate: '2030-04-10' } },
    'tanot:law:cards': weak.map((r, i) => ({ id: 'st-' + r.replace(':', '-') + '-a', kind: 'st', ref: r, createdAt: NOW - 9 * DAY, dueAt: NOW - DAY, lastReview: NOW - (3 + i) * DAY, stability: 1, difficulty: 7, lapses: 1, reps: 1 })),
    'tanot:law:stars': {}, 'tanot:law:track': { v: 1, exam: '', newPerDay: 10 },
    'tanot:law:imp': { lawyer474: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [ref(i % 2 ? 'pva' : 'pvp', 100 + i), 2])) },
    'tanot:law:pos': { nitikam: { part: 'บทที่ 2', frac: 0, label: LONG, at: NOW - 1000 } }
  });
};
for (const lang of ['th', 'en']) for (const width of [390, 1100]) test(`หน้าแรกข้อมูลจำนวนจริง: ${width} ${lang}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await open(page, '', BIG_SEED(), lang);
  const p = page.locator('#clPlan [data-plan]');
  await expect(p).toHaveCount(2);
  for (const i of [0, 1]) {
    const row = p.nth(i), dlg = page.locator('#clSecDlg');
    expect((await row.boundingBox()).height).toBeLessThan(62); // แถวเดียว
    const v = +(await row.locator('.v').innerText());
    expect(v).toBeGreaterThan(4);
    await row.click();
    await expect(dlg.locator('.chip')).toHaveCount(v);
    await expect(dlg.locator('.meta')).toHaveCount(1);
    expect(await dlg.locator('.law').allTextContents()).toEqual([...new Set(await dlg.locator('.law').allTextContents())]);
    await page.keyboard.press('Escape');
  }
  // ชื่อบทยาวในหัวกล่องไม่เกิน 3 บรรทัด
  expect(await page.locator('#clNow b[data-i18n-skip]').evaluate((e) => e.clientHeight / parseFloat(getComputedStyle(e).lineHeight))).toBeLessThan(3.2);
  // ตัวอักษร 3 ระดับ + ชื่อบทในหัวกล่อง (ไม่นับปุ่ม/ช่องค้นหา/แผ่นปฏิทิน)
  const sizes = await page.evaluate(() => {
    const out = {}, tw = document.createTreeWalker(document.getElementById('viewHome'), NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { const e = n.parentElement; if (n.nodeValue.trim() && e.getClientRects().length && !e.closest('.btn,input,select,.exam-leaf')) (out[getComputedStyle(e).fontSize] = out[getComputedStyle(e).fontSize] || []).push(n.nodeValue.trim().slice(0, 20)); }
    return out;
  });
  expect(Object.keys(sizes).length, JSON.stringify(sizes)).toBe(4);
  if (process.env.LAW_EXAM_SHOTS) await page.screenshot({ path: path.join(process.env.LAW_EXAM_SHOTS, `big-${width}-${lang}.png`), fullPage: true });
  await page.evaluate(() => { location.hash = '#course-nitikam/exam'; });
  await expect(page.locator('#clExSeg')).toBeVisible();
  const g = await page.evaluate(() => {
    const c = [...document.querySelectorAll('#clSubjHead,#clExSeg,#viewNotes > .card')].filter((e) => e.offsetHeight).map((e) => e.getBoundingClientRect());
    return c.slice(1).map((r, i) => Math.round(r.top - c[i].bottom));
  });
  if (process.env.LAW_EXAM_SHOTS) await page.screenshot({ path: path.join(process.env.LAW_EXAM_SHOTS, `bigexam-${width}-${lang}.png`) });
  expect(new Set(g).size, JSON.stringify(g)).toBe(1);
});

// ตัวตรวจธีม/มือถือกลาง (theme-audit-page.js) ในสถานะที่มีข้อมูล × ภาษาอังกฤษไม่มีไทยหลุด
for (const theme of ['light', 'dark']) for (const width of [360, 390, 1100]) {
  test(`ตัวตรวจ: ${width} ${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((t) => localStorage.setItem('ome:theme', t), theme);
    await open(page, '', PLAN_SEED, 'en');
    await expect(page.locator('#clPlan [data-plan]')).toHaveCount(2);
    await page.addScriptTag({ path: path.join(__dirname, 'theme-audit-page.js') });
    const check = async (name) => {
      await page.waitForTimeout(400);
      const bad = await page.evaluate(async (w) => {
        const A = window.__tanotAudit, out = {};
        const add = (r) => Object.keys(r || {}).forEach((k) => { if (Array.isArray(r[k]) && r[k].length) out[k] = r[k].slice(0, 5); });
        add(await A.audit());
        if (w < 700) add(await A.mobile({ shell: false }));
        const thai = [], tw = document.createTreeWalker(document.querySelector('.cl-page') || document.body, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/[฀-฾เ-๿]/.test(n.nodeValue) && !n.parentElement.closest('[data-i18n-skip],option,script,style') && n.parentElement.getClientRects().length) thai.push(n.nodeValue.trim());
        if (thai.length) out.thai = thai;
        return out;
      }, width);
      if (process.env.LAW_EXAM_SHOTS) await page.screenshot({ path: path.join(process.env.LAW_EXAM_SHOTS, `${name}-${width}-${theme}.png`), fullPage: true });
      expect(bad, name).toEqual({});
    };
    await check('home');
    await page.evaluate(() => { location.hash = '#course-nitikam/exam'; });
    await exm(page, 'mock');
    await expect(page.locator('#clMockStart')).toBeVisible();
    await check('setup');
    await page.locator('#clMockSel').selectOption('w|ex-one');
    await page.locator('#clMockStart').click();
    await page.locator('#clMockAns').fill('My answer');
    await check('run');
    await mx(page, 'clMockPause');
    await check('paused');
    await page.locator('#clMockResume').click();
    await mx(page, 'clMockFinish');
    await page.locator('dialog[open] .btn.primary').click();
    await page.locator('#clMockArea details').first().locator('summary').first().click();
    await check('result');
    await page.locator('#clMockAgain').click();
    await page.locator('#clMockHist summary').click();
    await check('history');
  });
}
