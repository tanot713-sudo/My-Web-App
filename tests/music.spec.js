// @ts-check
// music.spec.js — เรียนดนตรี (music.html): ตรรกะ music-core.js · ฟัง→เล่นตาม→อ่านเอง→ผ่านด่าน · วอร์มอัป · ซ้อมห้องที่พลาด · โน้ตด่วน · คีย์เดิมไม่หาย · ฉาก 3D · ทฤษฎีไม่ล็อกบท
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');
const C = require('../music-core.js');

const PLAY = 'tanot:music:play', NOTES = 'tanot:music:notes', VIEW = 'tanot:music:view';
const CODE = { c: 'KeyA', d: 'KeyS', e: 'KeyD', f: 'KeyF', g: 'KeyG', a: 'KeyH', b: 'KeyJ', C: 'KeyK' };
const tune = (i) => C.parse(C.STAGES[i].tune).map((n) => n.p);
const passed = (n) => Object.fromEntries(C.STAGES.slice(0, n).map((s) => [s.id, { good: 9, total: 10, pass: true, at: 1 }]));

/* ── ตรรกะ ── */
test('เพลง: โน้ตอยู่ในช่วงที่เรียน ทุกห้องครบ 4 จังหวะ id ไม่ซ้ำ', () => {
  expect(C.STAGES.map((s) => s.id)).toEqual(['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10']); // เป็นคีย์ของความคืบหน้า ห้ามเปลี่ยน
  C.STAGES.forEach((s) => {
    const n = C.parse(s.tune), bars = C.bars(n);
    n.forEach((x) => { expect(C.ORDER, s.id).toContain(x.p); expect([.5, 1, 1.5, 2, 4], s.id).toContain(x.d); });
    bars.forEach((b) => expect(n.slice(b.from, b.to).reduce((a, x) => a + x.d, 0), `${s.id} ห้อง ${b.from}`).toBe(4));
    expect(bars.at(-1)?.to).toBe(n.length);
  });
  expect(C.ORDER.map((p) => C.PITCH[p])).toEqual([60, 62, 64, 65, 67, 69, 71, 72]); // โดกลาง (C4 = 60) ถึง C5
  expect(C.ORDER.map((p) => C.STEP[p])).toEqual([-2, -1, 0, 1, 2, 3, 4, 5]); // กุญแจซอล: E4 อยู่บนเส้นล่างสุด
});
test('รอบเล่น: กดผิดไม่เลื่อน คะแนนนับจากการกดครั้งแรก ผ่านที่ 80%', () => {
  const r = C.run(C.parse('c d e f g'));
  expect([C.press(r, 60), C.press(r, 60), C.press(r, 64), C.press(r, 62)]).toEqual(['ok', 'wrong', 'wrong', 'ok']);
  expect(r.bad).toEqual([1]);
  expect([64, 65, 67].map((m) => C.press(r, m))).toEqual(['ok', 'ok', 'done']);
  expect(C.press(r, 60)).toBe('over');
  expect(C.score(r)).toEqual({ good: 4, total: 5, pass: true });
  r.bad.push(2); expect(C.score(r).pass).toBe(false);
  expect(C.missedBars(C.parse('c d e f g a b C c d e f'), [5, 6])).toEqual([C.parse('g a b C')]);
});
test('ความคืบหน้า: เปิดตามลำดับ เก็บผลดีสุด ผ่านแล้วไม่ถอย XP ครั้งแรกครั้งเดียว ข้อมูลเสียไม่พัง', () => {
  expect([C.unlocked({}, 0), C.unlocked({}, 1), C.unlocked(passed(1), 1)]).toEqual([true, false, true]);
  let s = C.saveStage({ other: { x: 1 } }, 0, { good: 10, total: 14, pass: false }, 5); expect(s.first).toBe(false);
  s = C.saveStage(s.play, 0, { good: 13, total: 14, pass: true }, 6); expect(s.first).toBe(true);
  s = C.saveStage(s.play, 0, { good: 3, total: 14, pass: false }, 7);
  expect(s).toEqual({ first: false, play: { other: { x: 1 }, s01: { good: 13, total: 14, pass: true, at: 6 } } });
  expect(C.saveStage(s.play, 0, { good: 14, total: 14, pass: true }, 8).first).toBe(false);
  expect(C.nextStage(passed(3))).toBe(3); expect(C.nextStage(passed(10))).toBe(9);
  for (const bad of [null, [], 'x', { s01: 3 }, { s01: { pass: 'yes' } }]) { expect(C.passedCount(bad)).toBe(0); expect(C.learned(bad)).toEqual(['c', 'd']); expect(C.warmup(bad, bad, () => 0)).toEqual([]); }
});
test('โน้ตด่วน/วอร์มอัป: โน้ตที่พลาดบ่อยออกบ่อยกว่า ไม่ซ้ำติดกัน สถิติและ XP วันละครั้ง', () => {
  const st = { c: { hit: 40, miss: 0 }, d: { hit: 5, miss: 15 }, e: { hit: 40, miss: 0 } };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = { c: 0, d: 0, e: 0 }; let last = '';
  for (let i = 0; i < 3000; i++) { const p = C.pick(['c', 'd', 'e'], st, last, rnd); expect(p).not.toBe(last); n[p]++; last = p; }
  expect(n.d).toBeGreaterThan(n.c * 1.25);
  expect(C.weak(passed(2), st)).toEqual(['d']);
  const w = C.warmup(passed(2), st, rnd); expect(w).toHaveLength(8); expect(w.filter((x) => x.p === 'd').length).toBeGreaterThanOrEqual(4);
  let q = C.saveQuick({}, 0, '2026-12-25', 1); expect([q.first, q.record]).toEqual([false, false]);
  q = C.saveQuick(q.play, 12, '2026-12-25', 2); expect([q.first, q.record, q.best]).toEqual([true, true, 12]);
  q = C.saveQuick(q.play, 9, '2026-12-25', 3); expect([q.first, q.record, q.best]).toEqual([false, false, 12]);
  expect(C.saveQuick(q.play, 9, '2026-12-26', 4).first).toBe(true);
});

/* ── หน้าเว็บ ── (เครื่องเทสต์ไม่มีการ์ดจอ = คีย์ 2 มิติ ยกเว้นเทสต์ที่ตั้ง MUSIC_3D) */
async function openMusic(page, seed = {}, url = '/music.html') {
  const errors = await prepare(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, seed);
  await page.goto(url, { waitUntil: 'load' });
  return errors;
}
const read = (page, k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
const xp = (page) => page.evaluate(() => /** @type {any} */ (window).LearnCore.summary().bySrc.music);
async function play(page, notes) { for (const p of notes) { await page.keyboard.press(CODE[p]); } }
const flat = (page) => expect(page.locator('#no3d')).toBeVisible();

test('ด่าน 1: ฟัง → เล่นตาม → อ่านเอง → ผ่าน → ด่านต่อไป · ปุ่มย้อนกลับพากลับหน้าเลือกด่าน · ข้อมูลเดิมไม่หาย', async ({ page }) => {
  const old = { 'tanot:music:progress': { 'a::0': true }, 'tanot:music:xp': '120', 'tanot:music:streak': { count: 3 }, 'tanot:music:badges': ['x'] };
  const errors = await openMusic(page, old); await flat(page);
  await expect(page.locator('.mu-st:enabled')).toHaveCount(1);
  const before = await xp(page);
  await page.click('#start');
  await expect(page.locator('#steps [aria-pressed="true"]')).toHaveText('ฟัง');
  await expect(page.locator('#steps [aria-pressed="true"]')).toHaveText('เล่นตาม', { timeout: 15000 }); // ฟังจบแล้วไปต่อเอง
  await expect(page.locator('.mu-key.lit')).toHaveAttribute('data-m', '60');
  await play(page, tune(0));
  await expect(page.locator('#dTitle')).toHaveText('เล่นตามครบแล้ว');
  expect(await read(page, PLAY)).toBeNull(); // เล่นตามยังไม่นับว่าผ่าน
  await page.click('#dNext');
  await expect(page.locator('.mu-key.lit')).toHaveCount(0); await expect(page.locator('.mu-key').first()).toHaveText(''); // อ่านเอง: ไม่มีไฟ ไม่มีชื่อ
  await page.keyboard.press('KeyD'); await expect(page.locator('.mu-key.lit')).toHaveCount(0);
  await page.keyboard.press('KeyD'); await expect(page.locator('.mu-key.lit')).toHaveAttribute('data-m', '60'); // ผิดสองครั้งที่โน้ตเดิม = ไฟขึ้น
  await play(page, tune(0));
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 1'); await expect(page.locator('#dNum')).toHaveText('13/14'); await expect(page.locator('#dSub')).toHaveText('พลาด โด');
  expect((await read(page, PLAY)).s01).toMatchObject({ good: 13, total: 14, pass: true });
  expect(await read(page, NOTES)).toMatchObject({ c: { hit: 6, miss: 1 }, d: { hit: 7, miss: 0 } });
  expect(await xp(page) - before).toBe(C.XP_STAGE);
  await page.click('#dNext'); await expect(page).toHaveURL(/#s02$/);
  await page.goBack(); await page.goBack(); await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('.mu-st.ok')).toHaveCount(1); await expect(page.locator('.mu-st:enabled')).toHaveCount(2);
  for (const [k, v] of Object.entries(old)) expect(await page.evaluate((k) => localStorage.getItem(k), k)).toBe(typeof v === 'string' ? v : JSON.stringify(v));
  expect(errors).toEqual([]);
});

test('ไม่ผ่าน → ซ้อมเฉพาะห้องที่พลาดจนถูกทั้งห้อง → กลับมาอ่านเอง · เล่นซ้ำไม่ได้ XP เพิ่ม', async ({ page }) => {
  const errors = await openMusic(page, { [PLAY]: passed(1) }); await flat(page);
  await page.click('.mu-st[data-i="0"]'); await page.click('#start'); await page.click('#steps [data-v=read]');
  const n = tune(0), wrong = [4, 5, 6, 10]; // ห้อง 2 และห้อง 4 (โน้ต 4–6, 11–13) + ห้อง 3
  for (let i = 0; i < n.length; i++) { if (wrong.includes(i)) await page.keyboard.press('KeyK'); await page.keyboard.press(CODE[n[i]]); }
  await expect(page.locator('#dTitle')).toHaveText('อีกนิดเดียว');
  await page.click('#dDrill'); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 1/2');
  const bars = C.missedBars(C.parse(C.STAGES[0].tune), wrong).map((b) => b.map((x) => x.p));
  await page.keyboard.press('KeyK'); await play(page, bars[0]); await expect(page.locator('.mu-n.past')).toHaveCount(bars[0].length); await expect(page.locator('.mu-n.past')).toHaveCount(0); // เริ่มห้องใหม่
  await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 1/2'); // พลาด = ห้องเดิม
  await play(page, bars[0]); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 2/2');
  await play(page, bars[1]); await expect(page.locator('#dTitle')).toHaveText('ซ้อมครบแล้ว');
  await page.click('#dNext'); await play(page, n); await expect(page.locator('#dNum')).toHaveText('14/14');
  expect(await xp(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('วอร์มอัปขึ้นเมื่อมีโน้ตที่พลาดบ่อย ข้ามได้ และขึ้นครั้งเดียวต่อการเปิดหน้า', async ({ page }) => {
  await openMusic(page, { [PLAY]: passed(2), [NOTES]: { e: { hit: 4, miss: 6, at: 1 } } }); await flat(page);
  await page.click('#start'); await expect(page.locator('#pill')).toHaveText('วอร์มอัป'); await expect(page.locator('.mu-n')).toHaveCount(8);
  await page.click('#skip'); await expect(page.locator('#steps')).toBeVisible();
  await page.click('#back'); await page.click('#start'); await expect(page.locator('#steps')).toBeVisible(); await expect(page.locator('#pill')).toBeHidden();
});

test('โน้ตด่วน: เริ่มนับเมื่อกดครั้งแรก ครบ 60 วินาทีจบเอง เก็บสถิติและ XP วันละครั้ง', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T03:00:00Z') });
  const errors = await openMusic(page); await page.clock.runFor(3000); await flat(page);
  await page.click('#goQuick'); await expect(page.locator('#pill')).toHaveText('60 วิ · 0 โน้ต');
  await page.clock.runFor(5000); await expect(page.locator('#pill')).toHaveText('60 วิ · 0 โน้ต');
  const right = async () => { const y = await page.locator('.mu-n ellipse').getAttribute('cy'); await page.keyboard.press(Number(y) === 98 ? 'KeyA' : 'KeyS'); await page.clock.runFor(200); };
  for (let i = 0; i < 4; i++) await right();
  await expect(page.locator('#pill')).toContainText('4 โน้ต');
  await page.clock.runFor(61000);
  await expect(page.locator('#dTitle')).toHaveText('หมดเวลา'); await expect(page.locator('#dNum')).toHaveText('4'); await expect(page.locator('#dSub')).toHaveText('สถิติใหม่');
  expect((await read(page, PLAY)).quick).toMatchObject({ n: 4, day: '2026-12-25' }); expect(await xp(page)).toBe(C.XP_QUICK);
  await page.click('#dNext'); await right(); await page.clock.runFor(61000);
  await expect(page.locator('#dSub')).toHaveText('ดีที่สุด 4'); expect(await xp(page)).toBe(C.XP_QUICK);
  expect(errors).toEqual([]);
});

test('ข้อมูลเสียเปิดได้ · ลิงก์ด่านที่ยังล็อกไม่เข้า · อังกฤษไม่มีไทยหลุดทุกหน้าจอ · จอแคบสุดไม่ล้น', async ({ page }) => {
  const errors = await openMusic(page, { [PLAY]: '[1', [NOTES]: '"x"', [VIEW]: 'null', 'ome:lang': 'en' }); await flat(page);
  await page.evaluate(() => { location.hash = 's05'; }); await expect(page.locator('#start')).toBeVisible();
  const clean = async (label) => {
    const r = await page.evaluate(() => ({ th: (document.body.innerText + [...document.querySelectorAll('main [aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')).replace(/ไทย/g, '').match(/[ก-ฮเ-์]+/g), wide: [...document.querySelectorAll('main button, main a, main p')].filter((e) => /** @type {any} */ (e).offsetParent && !e.closest('#path,#keys2d')).filter((e) => { const q = e.getBoundingClientRect(); return q.left < -1 || q.right > innerWidth + 1; }).map((e) => e.id) }));
    expect(r, label).toEqual({ th: null, wide: [] });
  };
  for (const [w, h] of [[360, 640], [844, 390], [1100, 760]]) {
    await page.setViewportSize({ width: w, height: h }); await clean('home ' + w);
    await page.click('#start'); await clean('song ' + w); await page.click('#steps [data-v=read]'); await page.keyboard.press('KeyK'); await play(page, tune(0)); await expect(page.locator('#dTitle')).toHaveText('Stage 1 passed'); await clean('done ' + w);
    await page.click('#dHome'); await page.click('#goQuick'); await clean('quick ' + w); await page.click('#back'); await page.click('#goFree'); await clean('free ' + w); await page.click('#back');
  }
  await page.click('#settings'); await clean('settings');
  await page.click('#uiLang [data-v=th]'); await expect(page.locator('#start')).toHaveText('เริ่มเล่น');
  await page.click('#sLook [data-v=light]'); expect((await read(page, VIEW)).look).toBe('light');
  expect(errors).toEqual([]);
});

test('ทฤษฎี: เปิดบทไหนก็ได้ ความคืบหน้าเดิมอยู่ครบ', async ({ page }) => {
  const errors = await openMusic(page, { 'tanot:music:progress': {} }); await page.click('#goTheory');
  await expect(page).toHaveURL(/music-theory\.html$/); await page.waitForSelector('#itemList button');
  await expect(page.locator('#itemList [aria-disabled]')).toHaveCount(0);
  const last = page.locator('#itemList button').last(); await last.click(); await expect(page.locator('#itemList button').last()).toHaveClass(/active/);
  await page.click('.crumb a'); await expect(page).toHaveURL(/music\.html$/);
  expect(errors).toEqual([]);
});

const GL = { timeout: 45000 };
test('ฉาก 3D: แตะคีย์ตรงโน้ตทั้งในด่านและเล่นอิสระ · กีตาร์/กลองเปิดได้ · หยุดวาดเมื่อไม่มีอะไรขยับ', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = true; });
  const errors = await openMusic(page);
  await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL);
  await page.click('#start', GL); await page.click('#steps [data-v=read]', GL);
  const tap = async (m) => { const [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m); await page.mouse.click(x, y); };
  for (const p of tune(0)) await tap(C.PITCH[p]);
  await expect(page.locator('#dNum')).toHaveText('14/14', GL);
  await page.click('#dHome', GL); await page.click('#goFree', GL);
  for (const k of ['guitar', 'drums']) { await page.click(`#kinds [data-v=${k}]`, GL); expect(await page.evaluate((k) => /** @type {any} */ (window).MusicStage.parts.made[k].g.visible, k)).toBe(true); }
  await page.click('#kick', GL);
  let last = -1; await expect.poll(async () => { const n = await page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.R.info.render.frame), same = n === last; last = n; return same; }, { intervals: [1000], timeout: 20000 }).toBe(true);
  expect(errors).toEqual([]);
});
