// @ts-check
// music.spec.js — เรียนดนตรี (music.html): ตรรกะ music-core.js · ฟัง→เล่นตาม→อ่านเอง→ผ่านด่าน · วอร์มอัป · ซ้อมห้องที่พลาด · โน้ตด่วน · คีย์เดิมไม่หาย · ฉาก 3D · กลองตามจังหวะ (music-beat.js) · เมโทรนอม · วัดเสียงช้า · เสียงอัดจริง
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');
const C = require('../music-core.js'), K = require('../music-chord.js'), B = require('../music-beat.js'), H = require('../music-thai.js'), N = require('../music-song.js');

const PLAY = 'tanot:music:play', NOTES = 'tanot:music:notes', VIEW = 'tanot:music:view', SONGS = 'tanot:music:songs';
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

test('จังหวะ: ทุกห้อง 8 ช่อง กลองตัวเดียวกันห่างพอให้ตัดสินได้ id ไม่ซ้ำกับเปียโน', () => {
  expect(B.STAGES.map((s) => s.id)).toEqual(['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09', 'd10']); // เป็นคีย์ของความคืบหน้า ห้ามเปลี่ยน
  B.STAGES.forEach((s) => {
    s.bars.forEach((b) => { expect(b.split(' '), s.id).toHaveLength(8); expect(b, s.id).toMatch(/^[KSH12FCR. ]+$/); });
    const ev = B.parse(s.bars);
    ev.forEach((a) => ev.filter((b) => b.d === a.d && b.t > a.t).forEach((b) => expect((b.t - a.t) * 60 / s.bpm, s.id).toBeGreaterThan(B.WIN * 2)));
  });
});
test('จังหวะ: รับ ±120 ms เลือกโน้ตใกล้สุด ตีเกินหักคะแนน นิสัยเร็ว/ช้า ห้องที่พลาด', () => {
  const r = B.run(['K . S . K . S .', 'K . S . K . S .'], 60); // จังหวะละ 1 วินาที
  expect(B.hit(r, 'kick', -.5)).toBeNull(); expect(r.extra).toBe(0); // ระหว่างนับเข้าไม่นับว่าเกิน
  expect(B.hit(r, 'kick', -.1)?.i).toBe(0); expect(B.hit(r, 'snare', .85)).toBeNull(); expect(B.hit(r, 'kick', 1)).toBeNull(); expect(r.extra).toBe(2); // นอกช่วง · ผิดใบ
  expect(B.hit(r, 'snare', .9)?.off).toBeCloseTo(-.1); expect(B.sweep(r, 2.1)).toBe(0); expect(B.sweep(r, 2.13)).toBe(1);
  [[3, 'snare'], [4, 'kick'], [5, 'snare'], [6, 'kick'], [7, 'snare']].forEach(([t, d]) => B.hit(r, String(d), Number(t) - .05));
  expect(B.score(r)).toEqual({ good: 5, total: 8, pass: false, lean: 'early' }); expect(B.missedBars(r)).toEqual(['K . S . K . S .']);
  expect([-.05, -.04, 0, .045, .05].map(B.feel)).toEqual(['early', 'sharp', 'sharp', 'sharp', 'late']);
});
test('วัดเสียงช้า: ค่ากลางของการแตะ ทนการแตะพลาดครั้งเดียว แตะน้อย/ไม่นิ่ง = ไม่เก็บ', () => {
  const at = (/** @type {number[]} */ offs) => offs.map((o, i) => 10 + (i + 4) * .75 + o);
  expect(B.lag(at([.2, .21, .19, .2, .22, .18, .5, .2]), 10, .75)).toBeCloseTo(.2, 2);
  expect(B.lag(at([-.03, -.02, -.03, -.04, -.03, -.02]), 10, .75)).toBe(0); // แตะก่อนเสียงเล็กน้อย = ไม่ช้า
  expect(B.lag(at([.2, .2, .2]), 10, .75)).toBeNull(); expect(B.lag(at([0, .3, .1, .5, .2, .4, .05, .55]), 10, .75)).toBeNull();
});

test('ดนตรีไทย: ทุกห้องครบ 4 ช่อง โน้ตอยู่ในราง 22 ลูก id คงที่ ปรบไก่และฉิ่งคลอตรงตำรา เสียง 7 เสียงเท่ากัน', () => {
  expect(H.RANAT.map((s) => s.id)).toEqual(['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07', 'r08', 'r09', 'r10']); expect(H.BEATS.map((s) => s.id)).toEqual(['t01', 't02', 't03', 't04', 't05', 't06', 't07', 't08', 't09', 't10']); // เป็นคีย์ของความคืบหน้า ห้ามเปลี่ยน
  [[H.RANAT, 'ranat', 'r'], [H.KHONG, 'khong', 'g'], [H.KHIMS, 'khim', 'k']].forEach(([L, kit, id]) => L.forEach((s, i) => {
    expect(s.id).toBe(id + String(i + 1).padStart(2, '0')); const rooms = s.tune.split(' '), n = H.parse(s.tune), t = H.TUNED[kit]; rooms.forEach((r) => expect(r.replace(/\/\d|[',~+]/g, ''), s.id).toMatch(/^[-ดรมฟซลท]{4}$/)); expect(rooms.length % 8, s.id).toBe(0);
    n.forEach((x) => { expect(x.low || x.m, s.id).toBeGreaterThanOrEqual(t.lo); expect(x.m, s.id).toBeLessThanOrEqual(t.hi); }); const [a, b] = H.span(n, kit); expect(b - a, s.id).toBeLessThan(kit === 'khong' ? 14 : 13);
  }));
  const hz = (m) => 440 * 2 ** ((H.midi(m) - 69) / 12); expect([hz(1), hz(H.DO), hz(H.TUNED.khong.lo), hz(H.TUNED.khong.hi)].map(Math.round)).toEqual([171, 461, 281, 1240]); // ตารางเสียงกรมศิลป์: ระนาดลูกแรก ซ · ด กลาง · ฆ้องลูกแรก ม · ลูกยอด ฟ
  expect(H.parse('-ซ/4-ด\'+')).toEqual([{ m: 15, at: 1, d: 2, roll: false, low: 12 }, { m: 18, at: 3, d: 1, roll: false, low: 11 }]); // คู่สี่ ซ–ร · คู่แปด
  expect([11, 13, 14, 17, 18, 23].map(H.row)).toEqual([0, 0, 1, 1, 2, 2]); H.KHIM.forEach((lo, c) => { for (let m = H.TUNED.khim.lo; m <= H.TUNED.khim.hi; m++) if (H.row(m) === c) { expect(m).toBeGreaterThanOrEqual(lo); expect(m).toBeLessThan(lo + 7); } });
  expect(H.band(H.KHIMS[5], 3, 3)).toEqual([]); expect([3, 7].map((k) => H.band(H.KHIMS[5], k, 4))).toEqual([['ching'], ['chap']]); expect(H.band(H.KHIMS[5], 7, 8)).toEqual(['chap', 'ting']); // วงคลอทยอยเข้า
  H.BEATS.forEach((s) => { s.bars.forEach((b) => { expect(b.split(' '), s.id).toHaveLength(8); expect(b, s.id).toMatch(/^[iaTMJY. ]+$/); }); const ev = B.parse(s.bars); ev.forEach((a) => ev.filter((b) => b.d === a.d && b.t > a.t).forEach((b) => expect((b.t - a.t) * 60 / s.bpm, s.id).toBeGreaterThan(B.WIN * 2))); });
  const word = { ting: 'ติง', thum: 'ทั่ม', jo: 'โจ๊ะ', ja: 'จ๊ะ' };
  expect(B.parse(H.BEATS[9].bars).slice(0, 14).map((e) => word[e.d]).join(' ')).toBe('ทั่ม ติง โจ๊ะ จ๊ะ โจ๊ะ จ๊ะ โจ๊ะ จ๊ะ ติง ทั่ม ติง ติง ทั่ม ติง'); // ปรบไก่ สองชั้น
  expect([1.5, 3.5, 5.5, 7.5, .5].map((t) => H.ching(H.BEATS[9], t))).toEqual(['ching', 'chap', 'ching', 'chap', '']); expect([.5, 1.5, 2.5].map((t) => H.ching(H.BEATS[8], t))).toEqual(['ching', 'chap', 'ching']);
  for (let m = 2; m <= H.BARS; m++) expect(H.midi(m, false) - H.midi(m - 1, false)).toBeCloseTo(12 / 7, 5);
  expect(Array.from({ length: 8 }, (_, i) => Math.round(H.midi(H.DO + i, true) - H.midi(H.DO, true)))).toEqual([0, 2, 4, 5, 7, 9, 11, 12]); // เทียบสากล = บันไดเมเจอร์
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
const kind = async (page, k) => { await page.click('#kindBtn', GL); await page.click(`#kinds [data-v=${k}]`, GL); };
const GL = { timeout: 45000 }, flat = (page) => expect(page.locator('#no3d')).toBeVisible();

test('ด่าน 1: ฟัง → เล่นตาม → อ่านเอง → ผ่าน → ด่านต่อไป · ปุ่มย้อนกลับพากลับหน้าเลือกด่าน · ข้อมูลเดิมไม่หาย', async ({ page }) => {
  const old = { 'tanot:music:progress': { 'a::0': true }, 'tanot:music:xp': '120', 'tanot:music:streak': { count: 3 }, 'tanot:music:badges': ['x'] };
  const errors = await openMusic(page, old); await flat(page);
  await expect(page.locator('.mu-st:enabled')).toHaveCount(1);
  const before = await xp(page);
  await page.click('#start');
  await expect(page.locator('#steps [aria-pressed="true"]')).toHaveText('ฟัง');
  await expect(page.locator('#steps [aria-pressed="true"]')).toHaveText('เล่นตาม', { timeout: 15000 }); // ฟังจบแล้วไปต่อเอง
  await expect(page.locator('.mu-key.lit')).toHaveAttribute('data-m', '60');
  const shown = () => page.locator('.mu-key').evaluateAll((e) => e.map((b) => b.textContent).filter(Boolean)); // ป้ายขึ้นเฉพาะตัวนี้กับตัวถัดไป
  expect(await shown()).toEqual(['โด']); await page.keyboard.press('KeyA'); await expect.poll(shown).toEqual(['โด', 'เร']); await play(page, tune(0).slice(1));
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
  await page.click('#sLook [data-v=light]'); expect((await read(page, VIEW)).place).toBe('light');
  expect(errors).toEqual([]);
});

/* นาฬิกาเสียง = นาฬิกาจำลองของ Playwright → ตีตรงเวลาได้แน่นอนไม่ขึ้นกับความเร็วเครื่อง */
async function openDrums(page, seed) {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') });
  await page.addInitScript(() => {
    const P = AudioContext.prototype, base = window.BaseAudioContext.prototype;
    Object.defineProperty(base, 'currentTime', { configurable: true, get() { return performance.now() / 1000; } }); Object.defineProperty(P, 'outputLatency', { configurable: true, get() { return .02; } });
    /** @type {any} */ (window).hitDrum = (d) => { const e = new KeyboardEvent('keydown', { code: { kick: 'Space', snare: 'KeyS', hihat: 'KeyA', ching: 'KeyA', chap: 'KeyS', jo: 'KeyD', ja: 'KeyF', ting: 'KeyJ', thum: 'KeyK' }[d], bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: performance.now() }); document.body.dispatchEvent(e); };
  });
  const errors = await openMusic(page, seed); await page.clock.runFor(3000); await flat(page); return errors;
}
/** ตีทุกโน้ตของรอบตามเวลา + ช้าไป late วินาที (ข้ามโน้ตที่ skip) จนจบรอบ */
async function drumRun(page, { late = 0, skip = /** @type {number[]} */ ([]) } = {}) {
  await page.evaluate(({ late, skip }) => {
    const w = /** @type {any} */ (window), r = w.MusicPlay.run, done = new Set(skip);
    const id = setInterval(() => { if (w.MusicPlay.run !== r) return clearInterval(id); const t = w.MusicPlay.clock(); r.ev.forEach((e, i) => { if (!done.has(i) && t >= e.t * r.spb + late) { done.add(i); w.hitDrum(e.d); } }); }, 5);
  }, { late, skip });
  const sec = await page.evaluate(() => { const r = /** @type {any} */ (window).MusicPlay.run; return (r.bars.length * 4 + 5) * r.spb + 1; }); await page.clock.runFor(Math.ceil(sec * 1000));
}

test('กลอง: ฟัง → เล่นตาม (มีไฟ) → อ่านเอง ตีตรงจังหวะ = ผ่าน ได้ XP · ด่านเปียโนไม่เปลี่ยน · เปิดตั้งค่ากลางรอบเริ่มใหม่', async ({ page }) => {
  const errors = await openDrums(page, { [PLAY]: passed(2) });
  await kind(page, 'drums'); await expect(page.locator('.mu-st:enabled')).toHaveCount(1); await expect(page.locator('#goQuick')).toBeHidden();
  await page.click('#start'); await page.clock.runFor(1200); await expect(page.locator('#count')).toHaveText('2'); // นับเข้า
  await page.clock.runFor(17000); await expect(page.locator('#steps [aria-pressed="true"]')).toHaveText('เล่นตาม'); await expect(page.locator('.mu-pad.lit')).toHaveAttribute('data-d', 'kick');
  await drumRun(page); await expect(page.locator('#dTitle')).toHaveText('เล่นตามครบแล้ว'); expect((await read(page, PLAY)).d01).toBeUndefined();
  await page.click('#dNext'); await page.clock.runFor(2000); await expect(page.locator('.mu-pad.lit')).toHaveCount(0);
  await page.click('#settings'); await page.clock.runFor(30000); await expect(page.locator('#done')).toBeHidden(); await expect(page.locator('#count')).toBeHidden();
  await page.click('#setDlg [data-close]'); await expect(page.locator('#count')).toBeVisible(); // รอบใหม่เริ่มนับเข้าแล้ว
  await drumRun(page); await expect(page.locator('#dNum')).toHaveText('16/16'); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 1'); await expect(page.locator('#dSub')).toBeHidden();
  expect(await read(page, PLAY)).toMatchObject({ ...passed(2), d01: { good: 16, total: 16, pass: true } }); expect(await xp(page)).toBe(C.XP_STAGE);
  await page.click('#dNext'); await expect(page).toHaveURL(/#d02$/); await page.click('#back'); await kind(page, 'piano'); await expect(page.locator('.mu-st.ok')).toHaveCount(2);
  expect(errors).toEqual([]);
});
test('กลอง: ตีช้าทั้งรอบบอกว่าช้า · พลาด = ซ้อมเฉพาะห้องนั้นจนครบ · ตั้งค่าชดเชยแล้วเวลาเลื่อนตาม', async ({ page }) => {
  const errors = await openDrums(page, { [VIEW]: { track: 'drums' }, [PLAY]: { d01: { good: 16, total: 16, pass: true, at: 1 } } });
  await page.click('#start'); await page.click('#steps [data-v=read]'); await drumRun(page, { late: .08, skip: [4, 5, 6, 7] });
  await expect(page.locator('#dNum')).toHaveText('12/16'); await expect(page.locator('#dTitle')).toHaveText('อีกนิดเดียว'); await expect(page.locator('#dSub')).toHaveText('มักตีช้าไป · พลาด กระเดื่อง สแนร์');
  await page.click('#dDrill'); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 1/1');
  await drumRun(page, { skip: [0] }); await expect(page.locator('#done')).toBeHidden(); // ยังพลาด = ห้องเดิม
  await drumRun(page); await expect(page.locator('#dTitle')).toHaveText('ซ้อมครบแล้ว'); await page.click('#dHome');
  await page.click('#settings'); await page.click('#goLag'); await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000)); // หยุดนาฬิกา: เวลาที่เครื่องช้าใช้เตรียมเสียงต้องไม่ปนในค่าที่วัด
  await page.evaluate(() => { const t = /** @type {HTMLElement} */ (document.querySelector('#lagTap')); t.click(); const t0 = performance.now(); for (let i = 0; i < 16; i++) setTimeout(() => { const e = new PointerEvent('pointerdown', { bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: performance.now() }); t.dispatchEvent(e); }, 500 + i * 750 + 150 - (performance.now() - t0)); });
  await page.clock.runFor(13500); await expect(page.locator('#lagOut')).toHaveText(/^1(4[5-9]|5[0-5]) มิลลิวินาที$/); expect((await read(page, VIEW)).lag).toBeCloseTo(.15, 1);
  await page.click('#lagAuto'); expect((await read(page, VIEW)).lag).toBeUndefined();
  expect(errors).toEqual([]);
});
const BARS = 'KeyQ KeyW KeyE KeyZ KeyX KeyC KeyV KeyB KeyN KeyM KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote BracketLeft BracketRight'.split(' ');
const ids = (k, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [k + String(i + 1).padStart(2, '0'), { good: 9, total: 10, pass: true, at: 1 }]));
test('ระนาด: กรอต้องถือค้าง คู่แปดต้องครบสองลูก พลาดซ้อมเป็นวรรค ผ่านได้ XP ไม่ปนกับเปียโน', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') });
  const errors = await openMusic(page, { [PLAY]: { ...passed(1), ...ids('r', 3), ...ids('r', 6), r04: undefined } }); await page.clock.runFor(3000); await flat(page);
  await kind(page, 'ranat'); await expect(page.locator('#goQuick')).toBeHidden(); await page.click('.mu-st[data-i="3"]'); await page.click('#start'); await page.click('#steps [data-v=read]');
  const roll = H.parse(H.RANAT[3].tune), past = page.locator('.mu-n.past');
  await page.keyboard.press(BARS[roll[0].m - 1]); await page.clock.runFor(2000); await expect(past).toHaveCount(0); // แตะแล้วปล่อย = ยังไม่กรอ ไม่นับพลาด
  for (const n of roll) { await page.keyboard.down(BARS[n.m - 1]); if (n.roll) await page.clock.runFor(700); await page.keyboard.up(BARS[n.m - 1]); }
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 4'); await expect(page.locator('#dNum')).toHaveText(`${roll.length}/${roll.length}`); expect(await xp(page)).toBe(C.XP_STAGE); expect(await read(page, NOTES)).toBeNull();
  await page.click('#dHome'); await page.click('.mu-st[data-i="6"]'); await page.click('#start'); await page.click('#steps [data-v=follow]'); await expect(page.locator('.mu-key.lit')).toHaveCount(2);
  await page.click('#steps [data-v=read]'); const oct = H.parse(H.RANAT[6].tune), hit = (m) => page.keyboard.press(BARS[m - 1]), both = async (n) => { await hit(n.m); await hit(n.m - 7); };
  await hit(oct[0].m); await hit(oct[0].m); await expect(past).toHaveCount(0); await hit(oct[0].m - 7); await expect(past).toHaveCount(1);
  for (let i = 1; i < oct.length; i++) { if (i < 6) await hit(oct[i].m + 1); await both(oct[i]); }
  await expect(page.locator('#dTitle')).toHaveText('อีกนิดเดียว'); await page.click('#dDrill'); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 1/2');
  for (const n of oct.filter((n) => n.at < H.PHRASE)) await both(n); await page.clock.runFor(1500); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 2/2');
  expect(errors).toEqual([]);
});
test('ฆ้องวงและขิม: คู่สี่ต้องครบสองลูก · วงคลอเข้าเมื่อเล่นถูกติดกัน เงียบเมื่อพลาด ปิดได้ · ความคืบหน้าแยกเครื่อง', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') });
  await page.addInitScript(() => { const w = /** @type {any} */ (window), s = AudioBufferSourceNode.prototype.start; w.plays = 0; AudioBufferSourceNode.prototype.start = function (...a) { w.plays++; return s.apply(this, a); }; });
  const errors = await openMusic(page, { [PLAY]: { ...ids('g', 4), ...ids('k', 5) } }); await page.clock.runFor(3000); await flat(page); const hit = (m) => page.keyboard.press(BARS[m - 1]), past = page.locator('.mu-n.past');
  await kind(page, 'khong'); await page.click('.mu-st[data-i="4"]'); await page.click('#start'); await page.click('#steps [data-v=read]'); const pairs = H.parse(H.KHONG[4].tune);
  await hit(pairs[0].m); await expect(past).toHaveCount(0); await hit(pairs[0].low); await expect(past).toHaveCount(1); for (const n of pairs.slice(1)) { await hit(n.m); await hit(n.low); }
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 5'); expect((await read(page, PLAY)).g05).toMatchObject({ pass: true }); await page.click('#dHome');
  await kind(page, 'khim'); await page.click('.mu-st[data-i="5"]'); await page.click('#start'); await page.click('#steps [data-v=read]'); const n = H.parse(H.KHIMS[5].tune);
  const extra = async (from, to) => { const a = await page.evaluate(() => /** @type {any} */ (window).plays); for (let i = from; i < to; i++) await hit(n[i].m); return await page.evaluate(() => /** @type {any} */ (window).plays) - a - (to - from); };
  expect(await extra(0, 3)).toBe(0); expect(await extra(3, 20)).toBeGreaterThan(8); await hit(n[20].m + 1); expect(await extra(20, 23)).toBe(0); // พลาด = วงหยุด เริ่มนับใหม่
  await page.click('#settings'); await page.click('#sBand [data-v=off]'); expect((await read(page, VIEW)).band).toBe('off'); await page.click('#setDlg [data-close]'); expect(await extra(23, 50)).toBe(0);
  expect(errors).toEqual([]);
});
test('ฉิ่ง กลองแขก: นับเข้า ตีตรงจังหวะตก = ผ่าน · ฉิ่งคลอแสดงเหนือห้อง', async ({ page }) => {
  const errors = await openDrums(page, { [PLAY]: ids('t', 9) }); await kind(page, 'thai'); await page.click('.mu-st[data-i="9"]'); await page.click('#start'); await page.clock.runFor(200); await expect(page.locator('#count')).toBeVisible();
  await expect(page.locator('.mu-ching')).toHaveText(Array.from({ length: 8 }, () => ['ฉิ่ง', 'ฉับ']).flat()); await page.click('#steps [data-v=read]'); const total = B.parse(H.BEATS[9].bars).length;
  await drumRun(page); await expect(page.locator('#dNum')).toHaveText(`${total}/${total}`); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 10'); expect((await read(page, PLAY)).t10).toMatchObject({ pass: true });
  expect(errors).toEqual([]);
});
test('เครื่องไทย: ฉากที่เลือกใช้กับทุกเครื่อง · อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น · ลูกระนาดครบที่จอกว้าง', async ({ page }) => {
  const errors = await openMusic(page, { [VIEW]: { look: 'room', lookThai: 'thai', place: 'light' }, 'ome:lang': 'en', [PLAY]: { ...ids('r', 9), ...ids('g', 9), ...ids('k', 9), ...ids('t', 9), ...ids('c', 9), ...ids('u', 9) } }); await flat(page); const body = page.locator('body');
  await expect(body).toHaveClass(/light/); await kind(page, 'ranat'); await expect(body).toHaveClass(/light/);
  const clean = async (label) => expect(await page.evaluate(() => ({ th: (/** @type {any} */ (document.querySelector('main')).innerText + [...document.querySelectorAll('main svg text')].map((e) => e.textContent).join('')).match(/[ก-๛]+/g), wide: document.documentElement.scrollWidth > innerWidth, out: [...document.querySelectorAll('main button')].filter((e) => /** @type {any} */ (e).offsetParent && !e.closest('#path')).map((e) => e.getBoundingClientRect()).filter((q) => q.left < -1 || q.right > innerWidth + 1).length })), label).toEqual({ th: null, wide: false, out: 0 });
  for (const [w, h] of [[360, 640], [844, 390], [1100, 760]]) for (const k of ['ranat', 'khong', 'khim', 'guitar', 'uke', 'thai']) {
    await page.setViewportSize({ width: w, height: h }); await kind(page, k); await clean(k + ' home ' + w); await page.click('#start'); await page.click('#steps [data-v=follow]'); await clean(k + ' song ' + w); await page.click('#back');
    await page.click('#goFree'); await clean(k + ' free ' + w); await expect(page.locator(['thai', 'guitar', 'uke'].includes(k) ? '.mu-pad' : '.mu-key')).toHaveCount(k === 'thai' ? 6 : k === 'guitar' || k === 'uke' ? 2 : w < 640 ? 11 : { ranat: 22, khong: 16, khim: 15 }[k]); await page.click('#back');
  }
  await page.click('#settings'); await page.click('#sLook [data-v=stage]'); await page.click('#sScale [data-v=west]'); expect(await read(page, VIEW)).toMatchObject({ look: 'room', lookThai: 'thai', place: 'stage', scale: 'west', track: 'thai' });
  await page.click('#setDlg [data-close]'); await kind(page, 'piano'); await expect(body).not.toHaveClass(/light|room|thai/);
  expect(errors).toEqual([]);
});
test('เมโทรนอมในเล่นอิสระ · เสียงอัดจริงถูกใช้ · โหลดเสียงไม่ได้ก็ยังเล่นได้', async ({ page }) => {
  const errors = await openMusic(page); await flat(page); await page.click('#goFree');
  await expect(page.locator('#metroOn')).toHaveText('เมโทรนอม 90'); await page.click('#faster'); await page.click('#metroOn'); await expect(page.locator('#metroOn')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#metroOn')).toHaveText('เมโทรนอม 95');
  expect((await read(page, VIEW)).bpm).toBe(95);
  await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).MusicPlay.sounds())).toBeGreaterThanOrEqual(5); await page.keyboard.press('KeyA');
  await page.click('#back'); await page.click('#goFree'); await expect(page.locator('#metroOn')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
  await page.route('**/assets/music/*', (r) => r.fulfill({ status: 404, body: '' })); await page.reload(); await flat(page); await page.click('#start'); await page.click('#steps [data-v=read]'); await play(page, tune(0)); await expect(page.locator('#dNum')).toHaveText('14/14');
});

test('ฉาก 3D: แตะคีย์ตรงโน้ตทั้งในด่านและเล่นอิสระ · กีตาร์/กลองเปิดได้ · หยุดวาดเมื่อไม่มีอะไรขยับ', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page);
  await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL);
  await page.click('#start', GL); await page.click('#steps [data-v=read]', GL);
  const tap = async (m) => { const [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m); await page.mouse.click(x, y); };
  for (const p of tune(0)) await tap(C.PITCH[p]);
  await expect(page.locator('#dNum')).toHaveText('14/14', GL);
  await page.click('#dHome', GL); await page.click('#goFree', GL);
  for (const k of ['guitar', 'drums']) { await kind(page, k); expect(await page.evaluate((k) => /** @type {any} */ (window).MusicStage.parts.made[k].g.visible, k)).toBe(true); }
  await page.click('#kick', GL);
  let last = -1; await expect.poll(async () => { const n = await page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.R.info.render.frame), same = n === last; last = n; return same; }, { intervals: [1000], timeout: 20000 }).toBe(true);
  expect(errors).toEqual([]);
});

/* ภาพฉากจริงใหญ่ → ใช้ภาพเล็กแทน ตรวจแค่ว่าขอภาพไหนและแสดงภาพไหน */
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAQAAAACAAQAAAADMzoqnAAAAKElEQVR42u3KIQEAAAwCMPqnJQIRLm43vfQQQRAEQRAEQRAEQRCEXxhRKQDiiCwOhQAAAABJRU5ErkJggg==', 'base64'); // 256×128: เล็กกว่านี้ตัวทำแสงสะท้อนของ Three.js ใช้ไม่ได้
test('ฉากสุ่ม: ไม่ซ้ำที่เดิมเมื่อเริ่มใหม่ · เปลี่ยนขั้นไม่เปลี่ยนฉาก · เลือกจำนวนคนดูได้ · จบเพลงหันหาคนดูและมีเสียงปรบมือ', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: 390, height: 780 }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page); await page.route('**/assets/music/scenes/*', (r) => r.fulfill({ contentType: 'image/png', body: DOT })); await page.reload(); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage?.place, null, GL); const place = () => page.evaluate(() => /** @type {any} */ (window).MusicStage.place);
  let was = await place(); expect(was).toMatch(/scenes\/(stage|show|room|party|park|thai)-full\.webp$/);
  for (let i = 0; i < 3; i++) { await page.click('#start', GL); await page.click('#steps [data-v=follow]', GL); await page.click('#steps [data-v=read]', GL); expect(await place()).toBe(was); await page.click('#back', GL); await expect.poll(place, GL).not.toBe(was); was = await place(); }
  await page.click('#settings', GL); await page.click('#sCrowd [data-v=none]', GL); await expect.poll(place, GL).toBe(was.replace('full', 'none')); await page.click('#sLook [data-v=show]', GL); await page.click('#sCrowd [data-v=some]', GL); await expect.poll(place, GL).toBe('assets/music/scenes/show-some.webp'); await page.click('#setDlg [data-close]', GL);
  expect(await read(page, VIEW)).toMatchObject({ place: 'show', crowd: 'some' });
  await page.evaluate(() => { const w = /** @type {any} */ (window), P = AudioBufferSourceNode.prototype, s = P.start; w.claps = 0; P.start = function (...a) { if (this.buffer && Math.abs(this.buffer.duration - 4.6) < .01) w.claps++; return s.apply(this, /** @type {any} */ (a)); }; });
  await page.click('#start', GL); await page.click('#steps [data-v=read]', GL); const aim = () => page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.cam.position.y - /** @type {any} */ (window).MusicStage.parts.made.piano.box.max.y); expect(await page.evaluate(() => /** @type {any} */ (window).claps)).toBe(0);
  for (const p of tune(0)) { const [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), C.PITCH[p]); await page.mouse.click(x, y); }
  await expect(page.locator('#dNum')).toHaveText('14/14', GL); expect(await page.evaluate(() => /** @type {any} */ (window).claps)).toBe(1); expect(await aim()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
test('ฉากโหลดไม่ได้: ใช้ผนังเรียบ ไม่ขอภาพเดิมซ้ำ และเล่นได้ตามปกติ', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: 390, height: 780 }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; }); const asked = /** @type {string[]} */ ([]);
  await openMusic(page, { [VIEW]: { place: 'park' } }); await page.route('**/assets/music/scenes/*', (r) => { asked.push(r.request().url()); return r.fulfill({ status: 404, body: '' }); }); await page.reload(); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL); await page.click('#start', GL); await page.click('#steps [data-v=read]', GL);
  for (const p of tune(0)) { const [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), C.PITCH[p]); await page.mouse.click(x, y); }
  await expect(page.locator('#dNum')).toHaveText('14/14', GL); expect(asked.length).toBe(1); expect(await page.evaluate(() => /** @type {any} */ (window).MusicStage.place)).toBe('');
});

test('ฉาก 3D เครื่องไทย: แตะตรงลูกระนาดตามเพลง · แตะกลองแขกและฉิ่งได้ครบ 6 เสียง · หยุดวาดเมื่อนิ่ง', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL);
  await kind(page, 'ranat'); await page.click('#start', GL); await page.click('#steps [data-v=read]', GL); const notes = H.parse(H.RANAT[0].tune);
  for (const n of notes) { const [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), n.m); await page.mouse.click(x, y); }
  await expect(page.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`, GL); await page.click('#dHome', GL);
  await kind(page, 'thai'); await page.click('#goFree', GL); await expect(page.locator('#metro')).toBeVisible(GL); // หน้าเปลี่ยนตาม hash แล้ว กล้องจึงอยู่ตำแหน่งเล่น
  for (const d of ['ching', 'chap', 'ting', 'thum', 'jo', 'ja']) {
    const [x, y] = await page.evaluate((d) => /** @type {any} */ (window).MusicStage.drumAt(d), d); await page.evaluate((d) => { /** @type {any} */ (window).MusicStage.parts.made.thai.parts[d].t = 99; }, d); await page.mouse.click(x, y); expect(await page.evaluate((d) => /** @type {any} */ (window).MusicStage.parts.made.thai.parts[d].t, d), d).toBeLessThan(9);
  }
  let last = -1; await expect.poll(async () => { const n = await page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.R.info.render.frame), same = n === last; last = n; return same; }, { intervals: [1000], timeout: 20000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('แว่น 3D: แบ่งสองตา ภาพสองข้างต่างกันเล็กน้อย ปุ่มและกล่องมีครบสองข้าง แตะครึ่งขวาได้ ปิดแล้วกลับปกติ', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1920, height: 540 });
  await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; Element.prototype.requestFullscreen = () => Promise.resolve(); });
  const errors = await openMusic(page, { [VIEW]: { track: 'ranat' } }); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL); const twin = page.locator('.mu-eye');
  await page.click('#settings', GL); await expect(page.locator('#rDepth')).toBeHidden(); await page.click('#sGlass [data-v=on]', GL); await expect(twin.locator('#start')).toBeVisible(GL);
  const mid = async (sel) => { const q = await page.locator(sel).first().boundingBox(); if (!q) throw new Error(sel); return [q.x + q.width / 2, q.y + q.height / 2]; };
  let [x, y] = await mid('main #start'); expect(x).toBeLessThan(960); await page.mouse.click(x + 960, y); await page.click('main #steps [data-v=read]', GL); await expect(twin.locator('#staff')).toBeVisible();
  const notes = H.parse(H.RANAT[0].tune); for (const [i, n] of notes.entries()) { [x, y] = await page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), n.m); expect(x).toBeLessThan(960); await page.mouse.click(x + (i % 2) * 960, y); } // แตะบนเครื่องได้ทั้งสองครึ่ง
  await expect(page.locator('main #dNum')).toHaveText(`${notes.length}/${notes.length}`, GL); await expect(twin.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`);
  await page.click('main #dHome', GL); const diff = await page.evaluate(() => { // เทียบภาพสองตา: ไม่เหมือนกันเป๊ะ แต่ใกล้กัน
    const S = /** @type {any} */ (window).MusicStage, gl = S.parts.R.getContext(), W = gl.drawingBufferWidth / 2, h = gl.drawingBufferHeight, a = new Uint8Array(W * h * 4), b = new Uint8Array(W * h * 4); S.redraw(); gl.readPixels(0, 0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.readPixels(W, 0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, b); let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]); return d / (W * h);
  }); expect(diff).toBeGreaterThan(.5); expect(diff).toBeLessThan(40);
  await page.click('main #settings', GL); await expect(twin.locator('#setDlg')).toBeVisible(); const L = await page.locator('dialog#setDlg').boundingBox(), Q = await twin.locator('#setDlg').boundingBox(); expect(Math.abs((Q?.x || 0) - 960 - (L?.x || 0) + 10)).toBeLessThan(2); expect(Q?.height).toBeCloseTo(L?.height || 0, 0);
  await page.click('dialog #sDepth [data-v=d3]', GL); expect((await read(page, VIEW)).depth).toBe('d3'); await page.click('dialog #sGlass [data-v=off]', GL); await expect(twin).toBeHidden(); await expect(page.locator('body')).not.toHaveClass(/glass/);
  await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.cam.aspect)).toBeCloseTo(1920 / 540, 1); expect(errors).toEqual([]);
});

test('ฉาก 3D ฆ้องวงและขิม: แตะตรงลูก/สายที่แนะนำครบทุกเสียงบนมือถือ · ขิมตีเสียงเดียวกันได้จากสองแถว', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 780 }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL); const at = (m) => page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m);
  await page.evaluate(() => { const w = /** @type {any} */ (window), M = w.MusicStage.parts.made, wrap = (k) => { const s = M[k].strike; M[k].strike = (m, h) => { w.hit = m; s(m, h); }; }; w.wrapKit = wrap; });
  for (const [k, lo, hi] of [['khong', 6, 21], ['khim', 9, 23]]) {
    await kind(page, k); await page.evaluate((k) => /** @type {any} */ (window).wrapKit(k), k); await page.click('#goFree', GL); await expect(page.locator('#metro')).toBeVisible(GL);
    for (let m = +lo; m <= +hi; m++) { const [x, y] = await at(m); await page.mouse.click(x, y); expect(await page.evaluate(() => /** @type {any} */ (window).hit), k + m).toBe(m); }
    if (k === 'khim') { const [x, y] = await page.evaluate(() => { const S = /** @type {any} */ (window).MusicStage, o = S.parts.made.khim, h = o.hits.find((q) => q.userData.m === 13 && q.userData.c === 1), v = h.getWorldPosition(new S.parts.T.Vector3()).project(S.parts.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); await page.mouse.click(x, y); expect(await page.evaluate(() => /** @type {any} */ (window).hit)).toBe(13); } // ม แถวกลาง
    await page.click('#back', GL);
  }
  expect(errors).toEqual([]);
});

test('คอร์ด: รูปนิ้วให้เสียงตรงคอร์ดทุกตัว · ทุกห้องครบ 8 ช่องและขึ้นต้นด้วยคอร์ด · ทำนองเข้ากับคอร์ดทุกจังหวะแรก · id คงที่', () => {
  const root = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9 }, tones = (c) => { const r = root[c[0]]; return [r, r + (c.includes('m') ? 3 : 4), r + 7].concat(c.endsWith('7') ? [r + 10] : []).map((v) => v % 12).sort((a, b) => a - b); }, pcs = (kit, c) => [...new Set(K.notes(kit, c).filter((v) => v !== null).map((v) => v % 12))].sort((a, b) => a - b);
  Object.keys(K.KITS).forEach((kit) => Object.keys(K.KITS[kit].ch).forEach((c) => { expect(K.KITS[kit].ch[c], kit + c).toHaveLength(K.KITS[kit].open.length); expect(pcs(kit, c), kit + c).toEqual(tones(c)); }));
  [['guitar', 'c'], ['uke', 'u']].forEach(([kit, id]) => K.STAGES[kit].forEach((s, i) => {
    expect(s.id).toBe(id + String(i + 1).padStart(2, '0')); s.bars.forEach((b) => { expect(b.split(' '), s.id).toHaveLength(8); expect(b, s.id).toMatch(/^[A-G]m?7?\|[DU]/); }); K.used(s.bars).forEach((c) => expect(K.KITS[kit].ch[c], s.id + c).toBeTruthy());
    const ev = K.parse(s.bars); ev.forEach((a) => ev.filter((b) => b.d === a.d && b.t > a.t).forEach((b) => expect((b.t - a.t) * 60 / s.bpm, s.id).toBeGreaterThan(B.WIN * 2)));
    if (!s.tune) return; let at = 0; C.parse(C.STAGES.find((q) => q.id === s.tune).tune).forEach((n) => { const e = ev.find((q) => q.t === at); if (e && at % 4 === 0) expect(pcs(kit, e.c), s.id + ' ' + at).toContain(C.PITCH[n.p] % 12); at += n.d; }); expect(at, s.id).toBe(s.bars.length * 4);
  }));
});
test('ฝึกหู: วลียาวขึ้นตามรอบ ไม่ซ้ำตัวติดกัน ห่างไม่เกิน 3 ขั้น · สถิติแยกจากโน้ตด่วน', () => {
  for (let i = 0; i < C.EAR.length; i++) for (let k = 0; k < 50; k++) { const q = C.phrase([0, 1, 2, 3, 4], i, Math.random); expect(q).toHaveLength(C.EAR[i]); q.forEach((v, j) => { if (i < 3) expect(v).toBeLessThan(3); if (j) { expect(v).not.toBe(q[j - 1]); expect(Math.abs(v - q[j - 1])).toBeLessThan(4); } }); }
  expect(C.phrase([1, 2, 3, 4], 9, Math.random, 0)[0]).toBe(1); expect(C.saveEar({ s01: { pass: true }, quick: { n: 5 } }, 7, 'x', 9)).toEqual({ play: { s01: { pass: true }, quick: { n: 5 }, ear: { n: 7, day: 'x', at: 9 } }, first: true, record: true, best: 7 });
});
/** ปาดทุกครั้งของรอบตามเวลา เลือกคอร์ดก่อนปาด · wrong = ลำดับที่จงใจเลือกคอร์ดผิด */
async function strumRun(page, wrong = /** @type {number[]} */ ([])) {
  await page.evaluate((wrong) => {
    const w = /** @type {any} */ (window), r = w.MusicPlay.run, done = new Set(), press = (code) => { const e = new KeyboardEvent('keydown', { code, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: performance.now() }); document.body.dispatchEvent(e); };
    const id = setInterval(() => { if (w.MusicPlay.run !== r) return clearInterval(id); const t = w.MusicPlay.clock(); r.ev.forEach((e, i) => { if (done.has(i) || t < e.t * r.spb) return; done.add(i); const cs = [...document.querySelectorAll('#tGuitar button')].map((b) => /** @type {any} */ (b).dataset.v), k = cs.indexOf(e.c); press(['KeyA', 'KeyS', 'KeyD', 'KeyF'][wrong.includes(i) ? (k + 1) % cs.length : k]); press(e.dir === 'd' ? 'ArrowDown' : 'ArrowUp'); }); }, 5);
  }, wrong);
  const sec = await page.evaluate(() => { const r = /** @type {any} */ (window).MusicPlay.run; return (r.bars.length * 4 + 5) * r.spb + 1; }); await page.clock.runFor(Math.ceil(sec * 1000));
}
test('กีตาร์: คอร์ดผิดบอกชื่อคอร์ดและซ้อมห้องนั้น · ฟังที่เล่นได้', async ({ page }) => {
  const errors = await openDrums(page, { [PLAY]: ids('c', 4) });
  await kind(page, 'guitar'); await page.click('.mu-st[data-i="4"]'); await page.click('#start'); await page.click('#steps [data-v=follow]'); await page.clock.runFor(300); await expect(page.locator('#tGuitar .lit')).toHaveAttribute('data-v', 'G');
  await page.click('#steps [data-v=read]'); await page.clock.runFor(300); await expect(page.locator('#tGuitar .lit')).toHaveCount(0); await expect(page.locator('#tGuitar button')).toHaveCount(2); const n = K.parse(K.STAGES.guitar[4].bars).length;
  await strumRun(page, [0, 1, 2, 3, 4, 5]); await expect(page.locator('#dNum')).toHaveText(`${n - 12}/${n}`); await expect(page.locator('#dSub')).toContainText('พลาด G'); // ผิดคอร์ด = พลาด + ปาดเกิน
  await page.click('#dHear'); await expect(page.locator('#dHear')).toHaveText('หยุด'); await page.clock.runFor(30000); await expect(page.locator('#dHear')).toHaveText('ฟังที่เล่น');
  await page.click('#dDrill'); await expect(page.locator('#pill')).toHaveText('ซ้อมห้องที่ 1/1'); await strumRun(page); await expect(page.locator('#dTitle')).toHaveText('ซ้อมครบแล้ว');
  expect(errors).toEqual([]);
});
test('อูคูเลเล่: คอร์ดตรงและทิศปาดตรงจังหวะ = ผ่าน', async ({ page }) => {
  const errors = await openDrums(page, { [PLAY]: ids('u', 3) }); await kind(page, 'uke'); await page.click('.mu-st[data-i="3"]'); await page.click('#start'); await page.click('#steps [data-v=read]'); await strumRun(page); await expect(page.locator('#dNum')).toHaveText('16/16'); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 4'); expect((await read(page, PLAY)).u04).toMatchObject({ pass: true });
  expect(errors).toEqual([]);
});
test('ฝึกหู: ฟังแล้วเล่นตาม · ผิด = เล่นให้ฟังใหม่ นับรอบนั้นไม่ได้คะแนน · กดระหว่างฟังไม่นับ · ใช้กับคอร์ดได้', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') }); const errors = await openMusic(page); await page.clock.runFor(3000); await flat(page); await page.click('#goEar');
  const step = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.step), ready = async () => { for (let i = 0; i < 80 && await step() !== 'read'; i++) await page.clock.runFor(100); expect(await step()).toBe('read'); }, notes = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.run.notes);
  const CODE = { c: 'KeyA', d: 'KeyS', e: 'KeyD', f: 'KeyF', g: 'KeyG' }; await page.keyboard.press('KeyA'); await expect(page.locator('.mu-n.past')).toHaveCount(0);
  await ready(); await expect(page.locator('.mu-key.lit')).toHaveCount(1); const one = await notes(); await page.keyboard.press(CODE[one[0].p]); await expect(page.locator('.mu-key.lit')).toHaveCount(0); await page.keyboard.press('KeyK'); expect(await step()).toBe('listen'); await expect(page.locator('#pill')).toHaveText('1/10');
  for (let i = 0; i < 10; i++) { await page.clock.runFor(800); await ready(); for (const n of await notes()) await page.keyboard.press(CODE[n.p]); }
  await page.clock.runFor(900); await expect(page.locator('#dNum')).toHaveText('9/10'); expect((await read(page, PLAY)).ear).toMatchObject({ n: 9 }); expect(await xp(page)).toBe(C.XP_QUICK); expect(await read(page, NOTES)).toBeNull(); await page.click('#dHome');
  await kind(page, 'guitar'); await page.click('#goEar'); await expect(page.locator('#again')).toBeVisible(); await ready(); await expect(page.locator('#tGuitar .lit')).toHaveAttribute('data-v', 'C'); for (const n of await notes()) { await page.keyboard.press(['KeyA', 'KeyS', 'KeyD', 'KeyF'][n.m - 1]); await page.keyboard.press('ArrowDown'); }
  await page.clock.runFor(800); await expect(page.locator('#pill')).toHaveText('2/10'); await page.click('#back'); await kind(page, 'drums'); await expect(page.locator('#goEar')).toBeHidden();
  expect(errors).toEqual([]);
});
test('อัด: เก็บการกด เปิดหน้าใหม่ยังอยู่ เล่นกลับเสียงเดิม ออกกลางคันก็ไม่หาย ลบต้องยืนยัน', async ({ page }) => {
  const errors = await openDrums(page, {}), TAKES = 'tanot:music:takes'; await page.click('#goFree'); await expect(page.locator('#takes')).toBeHidden(); await page.click('#rec'); await page.clock.runFor(1000);
  for (const k of ['KeyA', 'KeyS']) { await page.keyboard.down(k); await page.clock.runFor(300); await page.keyboard.up(k); } await expect(page.locator('#recTime')).toHaveText('0:01'); await page.click('#rec'); expect((await read(page, TAKES))[0].ev.map((e) => e[1])).toEqual([60, -60, 62, -62]);
  await kind(page, 'guitar'); await page.click('#rec'); await page.keyboard.press('ArrowDown'); await page.clock.runFor(200); await page.click('#back'); await expect.poll(async () => (await read(page, TAKES)).length).toBe(2);
  await page.reload(); await page.clock.runFor(3000); await flat(page); await page.click('#goFree'); await page.click('#takes'); await expect(page.locator('#takeList .list-row')).toHaveCount(2); await page.click('#takeList .list-row:last-child [data-a=play]'); await expect(page.locator('#kindName')).toHaveText('เปียโน'); await page.clock.runFor(350); await expect(page.locator('.mu-key.down')).toHaveAttribute('data-m', '60'); await page.clock.runFor(3000); await expect(page.locator('.mu-key.down')).toHaveCount(0);
  await page.click('#takes'); await page.click('#takeList .list-row:first-child [data-a=del]'); await page.locator('dialog[open] .btn.danger').click(); await expect(page.locator('#takeList .list-row')).toHaveCount(1); expect(await read(page, TAKES)).toHaveLength(1);
  expect(errors).toEqual([]);
});
test('ฉาก 3D กีตาร์ อูคูเลเล่: สายต่ำอยู่บน ปาดลงบนจอ = สายต่ำไปสูง ทั้งมือถือตั้งและนอน · ปาดแล้วนับคอร์ด', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: 390, height: 780 }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; }); const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL);
  const sweep = async (up) => { const p = await page.evaluate(() => /** @type {any} */ (window).MusicStage.sweep()); if (up) p.reverse(); await page.mouse.move(p[0][0], p[0][1]); await page.mouse.down(); await page.mouse.move(p[1][0], p[1][1], { steps: 8 }); await page.mouse.up(); return p; };
  for (const [k, n, w, h] of /** @type {[string, number, number, number][]} */ ([['guitar', 6, 390, 780], ['uke', 4, 844, 390]])) {
    await page.setViewportSize({ width: w, height: h }); await kind(page, k); await page.click('#goEar', GL); await expect(page.locator('#again')).toBeVisible(GL); await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).MusicPlay.step), GL).toBe('read');
    const p = await sweep(false); expect(p[1][1] - p[0][1], k).toBeGreaterThan(60); expect(await page.evaluate(() => /** @type {any} */ (window).MusicPlay.run.cur), k).toBe(1); await page.click('#back', GL);
    await page.click('#goFree', GL); await page.click('#tGuitar [data-v=F]', GL); await page.click('#rec', GL); await sweep(false); await page.click('#rec', GL); await page.click('#rec', GL); await sweep(true); await page.click('#rec', GL);
    const t = (await read(page, 'tanot:music:takes')).slice(-2).map((q) => q.ev.map((e) => Math.floor(e[1] / 100))), all = Array.from({ length: n }, (_, i) => i); expect(t, k).toEqual([all, all.slice().reverse()]); await page.click('#back', GL);
  }
  expect(errors).toEqual([]);
});

/* ── รอบ 6 ── */
test('เปียโนสองมือ: ทุกห้องครบ 4 จังหวะทั้งสองมือ อยู่ใน 13 คีย์ขาว จังหวะที่กดพร้อมกันรวมเป็นตัวเดียว', () => {
  expect(C.TWO.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => 'h' + String(i + 1).padStart(2, '0')));
  C.TWO.forEach((s) => {
    [s.r, s.l].forEach((t) => { const n = C.parse(t); let sum = 0; C.bars(n).forEach((b) => { sum = n.slice(b.from, b.to).reduce((a, x) => a + x.d, 0); expect(sum, s.id).toBe(4); }); });
    const all = C.duet(s); expect(all.reduce((a, n) => a + n.d, 0), s.id).toBe(C.parse(s.r).reduce((a, n) => a + n.d, 0)); C.bars(all).forEach((b) => expect(all.slice(b.from, b.to).reduce((a, x) => a + x.d, 0), s.id).toBe(4));
    all.forEach((n) => { expect(n.m, s.id).toBeGreaterThanOrEqual(48); expect(n.m, s.id).toBeLessThanOrEqual(69); if (n.low) expect(n.low, s.id).toBeLessThan(60); });
  });
  expect(C.duet({ r: 'e2 d2', l: 'c g -2' })).toMatchObject([{ at: 0, d: 1, m: 64, low: 48 }, { at: 1, d: 1, m: 55 }, { at: 2, d: 2, m: 62 }]);
});
test('เปียโนสองมือ: กุญแจฟาอยู่ใต้กุญแจซอล ต้องกดครบสองมือจึงเลื่อน ผ่านแล้วไม่ปนกับเปียโนมือเดียว', async ({ page }) => {
  const errors = await openMusic(page, { [PLAY]: { ...passed(3), ...ids('h', 5) } }); await flat(page); await kind(page, 'piano2');
  await expect(page.locator('#goQuick')).toBeHidden(); await page.click('.mu-st[data-i="5"]'); await page.click('#start'); await page.click('#steps [data-v=follow]');
  await expect(page.locator('.mu-clef')).toHaveCount(2); await expect(page.locator('.mu-key:not(.black)')).toHaveCount(12); await expect(page.locator('.mu-key.lit')).toHaveCount(2); await page.click('#steps [data-v=read]');
  const L = { 48: 'KeyZ', 50: 'KeyX', 52: 'KeyC', 53: 'KeyV', 55: 'KeyB' }, R = { 60: 'KeyA', 62: 'KeyS', 64: 'KeyD', 65: 'KeyF', 67: 'KeyG', 69: 'KeyH' }, hit = (m) => page.keyboard.press(L[m] || R[m]), past = page.locator('.mu-n.past'), notes = C.duet(C.TWO[5]);
  await hit(notes[0].m); await expect(past).toHaveCount(0); await hit(notes[0].low); await expect(past).toHaveCount(1); await hit(55);
  for (const n of notes.slice(1)) { await hit(n.m); if (n.low) await hit(n.low); }
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 6'); await expect(page.locator('#dSub')).toHaveText('พลาด เร'); const p = await read(page, PLAY); expect(p.h06).toMatchObject({ good: notes.length - 1, pass: true }); expect(p.s04).toBeUndefined(); expect(await read(page, NOTES)).toBeNull();
  expect(errors).toEqual([]);
});
test('เครื่องเพิ่ม: ข้อมูลด่านครบ ทุกห้องพอดี ทุกโน้ตมีบนเครื่องจริง', () => {
  const run = (a, k, n) => expect(a.map((s) => s.id)).toEqual(Array.from({ length: n }, (_, i) => k + String(i + 1).padStart(2, '0'))); run(C.MARIMBA, 'm', 10); run(H.JAKHE, 'j', 10); run(H.PONG, 'p', 8); run(B.BASS, 'b', 10);
  C.MARIMBA.forEach((s) => { const n = C.parse(s.tune); C.bars(n).forEach((b) => expect(n.slice(b.from, b.to).reduce((a, x) => a + x.d, 0), s.id).toBe(4)); }); expect(C.parse('f#1.5 bb')).toEqual([{ p: 'f', d: 1.5, x: '#', m: 66 }, { p: 'b', d: 1, x: 'b', m: 70 }]);
  [['jakhe', H.JAKHE], ['pong', H.PONG]].forEach(([k, l]) => l.forEach((s) => { const n = H.parse(s.tune); expect(s.tune.split(' ').length % 8, s.id).toBe(0); expect(n[n.length - 1].at, s.id).toBeLessThan(s.tune.split(' ').length * 4); n.forEach((q) => [q.m, q.low].filter(Boolean).forEach((m) => expect(H.has(k, m), s.id + ' ' + m).toBe(true))); }));
  B.BASS.forEach((s) => { s.bars.forEach((b) => expect(b.split(' '), s.id).toHaveLength(8)); const ev = B.line(s.bars); ev.forEach((e) => expect(B.CELLS, s.id).toContain(e.d)); if (s.tune) expect(C.parse(C.STAGES.find((q) => q.id === s.tune).tune).reduce((a, n) => a + n.d, 0), s.id).toBe(s.bars.length * 4); });
  expect(['E0', 'A3', 'D2', 'G4'].map(B.cell)).toEqual([28, 36, 40, 47]); expect(H.midi(H.DO, false, 'pong')).toBe(72); // โด ของโปงลางตรงโดสากล
});
test('มาริมบา: โน้ตติดแฟลตต้องตีลูกแถวหลัง พลาดบอกชื่อ ไม่ปนความจำโน้ตของเปียโน', async ({ page }) => {
  const errors = await openMusic(page, { [PLAY]: ids('m', 6) }); await flat(page); await kind(page, 'marimba'); await page.click('.mu-st[data-i="6"]'); await page.click('#start'); await page.click('#steps [data-v=read]');
  await expect(page.locator('.mu-acc')).toHaveCount(2); const key = { 65: 'KeyF', 67: 'KeyG', 69: 'KeyH', 70: 'KeyU', 71: 'KeyJ', 72: 'KeyK' }, notes = C.parse(C.MARIMBA[6].tune);
  for (const n of notes) { const m = n.m || C.PITCH[n.p]; if (n === notes[3]) await page.keyboard.press(key[71]); await page.keyboard.press(key[m]); }
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 7'); await expect(page.locator('#dSub')).toHaveText('พลาด ที♭'); expect(await read(page, NOTES)).toBeNull(); expect((await read(page, PLAY)).m07).toMatchObject({ pass: true, good: notes.length - 1 });
  expect(errors).toEqual([]);
});
test('โปงลางและจะเข้: เล่นจบผ่านด่าน · โปงลางมีเฉพาะ 12 ลูก · จะเข้รัวต้องค้าง', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') }); const errors = await openMusic(page, { [PLAY]: { ...ids('p', 5), ...ids('j', 4) } }); await page.clock.runFor(3000); await flat(page); const hit = (m) => page.keyboard.press(BARS[m - 1]);
  await kind(page, 'pong'); await page.click('.mu-st[data-i="5"]'); await page.click('#start'); await page.click('#steps [data-v=read]'); for (const n of H.parse(H.PONG[5].tune)) await hit(n.m); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 6'); await page.click('#dHome');
  await page.setViewportSize({ width: 1100, height: 760 }); await page.click('#goFree'); await expect(page.locator('.mu-key')).toHaveCount(12); await page.click('#back');
  await kind(page, 'jakhe'); await page.click('.mu-st[data-i="4"]'); await page.click('#start'); await page.click('#steps [data-v=read]'); const past = page.locator('.mu-n.past'), roll = H.parse(H.JAKHE[4].tune);
  await hit(roll[0].m); await page.clock.runFor(2000); await expect(past).toHaveCount(0); for (const n of roll) { await page.keyboard.down(BARS[n.m - 1]); if (n.roll) await page.clock.runFor(700); await page.keyboard.up(BARS[n.m - 1]); }
  await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 5'); expect(errors).toEqual([]);
});
test('เบส: TAB 4 สาย ดีดตรงจังหวะ = ผ่าน เปียโนเล่นทำนองให้', async ({ page }) => {
  const errors = await openDrums(page, { [PLAY]: ids('b', 4) }); await kind(page, 'bass'); await page.click('.mu-st[data-i="4"]'); await page.click('#start'); await page.clock.runFor(200); await page.click('#steps [data-v=read]'); const n = B.line(B.BASS[4].bars); await expect(page.locator('.mu-tab')).toHaveText(n.map((e) => e.d[1])); await expect(page.locator('.mu-pad')).toHaveCount(20);
  await page.evaluate((cells) => { const code = 'Digit1 Digit2 Digit3 Digit4 Digit5 KeyQ KeyW KeyE KeyR KeyT KeyA KeyS KeyD KeyF KeyG KeyZ KeyX KeyC KeyV KeyB'.split(' '); /** @type {any} */ (window).hitDrum = (d) => { const e = new KeyboardEvent('keydown', { code: code[cells.indexOf(d)], bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: performance.now() }); document.body.dispatchEvent(e); }; }, B.CELLS);
  await drumRun(page); await expect(page.locator('#dNum')).toHaveText(`${n.length}/${n.length}`); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 5'); expect((await read(page, PLAY)).b05).toMatchObject({ pass: true }); expect(errors).toEqual([]);
});
test('เครื่องเพิ่ม: อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น', async ({ page }) => {
  const errors = await openMusic(page, { 'ome:lang': 'en', [PLAY]: { ...ids('h', 9), ...ids('m', 9), ...ids('p', 7), ...ids('j', 9), ...ids('b', 9) } }); await flat(page);
  const clean = async (label) => expect(await page.evaluate(() => ({ th: (/** @type {any} */ (document.querySelector('main')).innerText + [...document.querySelectorAll('main svg text')].map((e) => e.textContent).join('')).match(/[ก-๛]+/g), wide: document.documentElement.scrollWidth > innerWidth, out: [...document.querySelectorAll('main button')].filter((e) => /** @type {any} */ (e).offsetParent && !e.closest('#path')).map((e) => e.getBoundingClientRect()).filter((q) => q.left < -1 || q.right > innerWidth + 1).length })), label).toEqual({ th: null, wide: false, out: 0 });
  for (const [w, h] of [[360, 640], [844, 390], [1100, 760]]) for (const k of ['piano2', 'marimba', 'pong', 'jakhe', 'bass']) { await page.setViewportSize({ width: w, height: h }); await kind(page, k); await clean(k + ' home ' + w); await page.click('#start'); await page.click('#steps [data-v=follow]'); await clean(k + ' song ' + w); await page.click('#back'); await page.click('#goFree'); await clean(k + ' free ' + w); await page.click('#back'); }
  expect(errors).toEqual([]);
});
for (const [name, w, h] of /** @type {[string, number, number][]} */ ([['ตั้ง', 390, 780], ['นอน', 844, 390]])) test('ฉาก 3D เครื่องเพิ่ม จอ' + name + ': แตะตรงลูก ช่องนม และช่องเฟรตครบทุกเสียง', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: w, height: h }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL); const at = (m) => page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m);
  for (const [k, list] of /** @type {[string, number[]][]} */ ([['marimba', w < 640 ? [60, 61, 64, 70, 72, 76] : [48, 49, 60, 66, 72, 83, 84]], ['pong', H.TUNED.pong.keys], ['jakhe', H.TUNED.jakhe.keys]])) {
    await kind(page, k); await page.evaluate((k) => { const g = /** @type {any} */ (window), M = g.MusicStage.parts.made, s = M[k].strike; M[k].strike = (m, h) => { g.hit = m; s(m, h); }; }, k); await page.click('#goFree', GL); await expect(page.locator('#metro')).toBeVisible(GL);
    for (const m of list) { const [x, y] = await at(m); await page.mouse.click(x, y); expect(await page.evaluate(() => /** @type {any} */ (window).hit), k + m).toBe(m); } await page.click('#back', GL);
  }
  await kind(page, 'bass'); await page.click('#goFree', GL); await expect(page.locator('#metro')).toBeVisible(GL);
  for (const d of B.CELLS) { const [x, y] = await page.evaluate((d) => { const g = /** @type {any} */ (window); g.MusicStage.parts.made.bass.parts[d].t = 99; return g.MusicStage.drumAt(d); }, d); await page.mouse.click(x, y); expect(await page.evaluate((d) => /** @type {any} */ (window).MusicStage.parts.made.bass.parts[d].t, d), d).toBeLessThan(9); }
  expect(errors).toEqual([]);
});
test('แต่งเพลง: ตรรกะ — ตัดโน้ตให้พอดีห้อง คืนเสียงในห้องเดียวกัน โน้ตไทยตกท้ายช่อง บันทึกไม่แตะเพลงอื่น', () => {
  const s = N.blank('piano'); [[66, 1], [65, 1], [66, .5], [60, 2], [72, 2], [0, 1]].forEach(([m, d]) => N.put(s, -1, m, d));
  expect(N.layout(s).map((n) => [n.at, n.d, n.s, n.x])).toEqual([[0, 1, 1, '#'], [1, 1, 1, 'n'], [2, .5, 1, '#'], [2.5, 1.5, -2, ''], [4, 2, 5, ''], [6, 1, 0, '']]);
  expect(N.put(s, 1, 67, 1)).toBe(true); expect(s.notes[1]).toEqual([67, 1]); expect(N.del(s, 5)).toBe(4); expect(N.del(s, -1)).toBe(-1); expect(s.notes).toHaveLength(4); s.notes = Array(N.MAX).fill([60, 1]); expect(N.put(s, -1, 60, 1)).toBe(false);
  const t = N.blank('pong'); [[11, 4], [12, 2], [0, 2], [13, 1]].forEach(([m, d]) => N.put(t, -1, m, d)); expect(N.layout(t).map((n) => n.at)).toEqual([3, 5, 7, 8]); const q = N.score(t, (m) => H.midi(m, false, 'pong'), true); expect(q.len).toBeCloseTo(3); expect(q.ev.filter((e) => e.id === 'ching')).toHaveLength(2); expect(q.ev[0]).toMatchObject({ kind: 'pong', id: 72, t: .75, i: 0 });
  expect(N.fits('pong', 14)).toBe(false); expect(N.open({ id: 'x', kind: 'piano', notes: [[60, 1], [20, 1], 'x', [60, 3]], bpm: 999 })).toMatchObject({ notes: [[60, 1]], bpm: 200 });
  const list = [{ odd: 1 }, { id: 'a', kind: 'piano', notes: [] }, null]; expect(N.save(list, { ...N.blank('piano'), id: 'a', name: 'ก' })).toEqual([{ odd: 1 }, { id: 'a', name: 'ก', kind: 'piano', bpm: 90, at: 0, notes: [] }, null]); expect(N.save('พัง', { ...N.blank('piano'), id: 'b' })).toHaveLength(1);
  const w = new DataView(N.wav(new Float32Array([0, 1, -1]), 44100)); expect([w.byteLength, w.getUint32(24, true), w.getInt16(46, true), w.getInt16(48, true)]).toEqual([50, 44100, 32767, -32768]);
});
test('แต่งเพลง: แตะคีย์ = เขียนโน้ต แก้ ลบ เล่น เก็บเอง เปิดใหม่ยังอยู่ ลบเพลงต้องยืนยัน ส่งออก WAV', async ({ page }) => {
  const errors = await openMusic(page, { [SONGS]: [{ id: 'old', name: 'ของเดิม', kind: 'pong', bpm: 100, at: 5, notes: [[11, 2]] }] }); await flat(page); await page.click('#goMake'); await expect(page).toHaveURL(/#make$/);
  const notes = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.song.notes), put = (c) => page.keyboard.press(c); await expect(page.locator('#mPlay')).toBeDisabled(); expect(await read(page, SONGS)).toHaveLength(1); // ยังไม่เขียน = ยังไม่เก็บ
  await put('KeyA'); await page.click('#mLen [data-v="0"]'); await put('KeyS'); await put('KeyT'); await page.click('#mRest'); await page.click('#mLen [data-v="2"]'); await put('KeyG'); expect(await notes()).toEqual([[60, 1], [62, .5], [66, .5], [0, .5], [67, 2]]);
  await expect(page.locator('#staff .mu-n')).toHaveCount(5); const at = async (i) => { const q = await page.locator('#n' + i + ' ellipse').boundingBox(); await page.mouse.click(q.x + q.width / 2, q.y + q.height / 2); };
  await at(1); await expect(page.locator('.mu-n.now')).toHaveAttribute('id', 'n1'); await expect(page.locator('#mLen [aria-pressed="true"]')).toHaveAttribute('data-v', '0'); await put('KeyD'); await page.click('#mLen [data-v="1"]'); expect((await notes())[1]).toEqual([64, 1]); await page.click('#mDel'); expect(await notes()).toHaveLength(4); await at(0); await at(0); await expect(page.locator('.mu-n.now')).toHaveCount(0); await put('KeyK'); expect((await notes())[4]).toEqual([72, 1]);
  await page.click('#mPlay'); await expect(page.locator('#mPlay')).toHaveAttribute('aria-label', 'หยุด'); await expect(page.locator('.mu-n.now')).toHaveCount(1); await expect(page.locator('#mPlay')).toHaveAttribute('aria-label', 'เล่นเพลง', { timeout: 15000 });
  const saved = (await read(page, SONGS)).find((q) => q.id !== 'old'); expect(saved).toMatchObject({ name: 'เพลงที่ 1', kind: 'piano', bpm: 90 }); expect(saved.notes).toEqual(await notes());
  await page.click('#mSongs'); await page.fill('#songName', 'Tune A'); await page.click('#songFast'); await expect(page.locator('#songBpm')).toHaveText('95'); const got = page.waitForEvent('download'); await page.click('#songOut'); const f = await got; expect(f.suggestedFilename()).toBe('Tune A.wav'); expect(require('fs').readFileSync(await f.path()).subarray(0, 4).toString()).toBe('RIFF');
  await page.click('#songNew'); expect(await notes()).toEqual([]); await page.click('#mSongs'); await page.locator('#songList [data-id="old"] [data-a="open"]').click(); await expect(page.locator('#kindName')).toHaveText('โปงลาง'); expect(await notes()).toEqual([[11, 2]]); await page.click('#mSongs'); await page.locator('#songList [data-id="old"] [data-a="del"]').click(); await page.locator('dialog[open] .danger').click(); await expect(page.locator('#songList .list-row')).toHaveCount(1); await page.keyboard.press('Escape');
  await page.reload(); await flat(page); await page.click('#goMake'); await expect.poll(notes).toEqual(saved.notes); expect((await read(page, SONGS))[0]).toMatchObject({ name: 'Tune A', bpm: 95 }); expect(errors).toEqual([]);
});
test('แต่งเพลง: ชื่อเพลงที่มีโค้ดไม่ถูกรัน · อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น · เครื่องที่แต่งไม่ได้ไม่ขึ้น', async ({ page }) => {
  const errors = await openMusic(page, { 'ome:lang': 'en', [SONGS]: [{ id: 'a"><img src=x onerror=window.bad=1>', name: '<img src=x onerror=window.bad=1>', kind: 'piano', bpm: 90, at: 5, notes: [[60, 1], [84, 2]] }] }); await flat(page); const clean = async (label) => expect(await page.evaluate(() => ({ th: (/** @type {any} */ (document.querySelector('main')).innerText + [...document.querySelectorAll('main svg text')].map((e) => e.textContent).join('')).match(/[ก-๛]+/g), out: [...document.querySelectorAll('main button')].filter((e) => /** @type {any} */ (e).offsetParent && !e.closest('#path')).map((e) => e.getBoundingClientRect()).filter((q) => q.left < -1 || q.right > innerWidth + 1).length })), label).toEqual({ th: null, out: 0 });
  await page.click('#goMake'); await page.click('#mSongs'); await expect(page.locator('#songList .title')).toHaveText('<img src=x onerror=window.bad=1>'); expect(await page.evaluate(() => /** @type {any} */ (window).bad)).toBeUndefined(); await page.keyboard.press('Escape'); await page.click('#kindBtn'); await expect(page.locator('#kinds button:visible')).toHaveCount(7); await page.keyboard.press('Escape'); await page.click('#back');
  for (const [w, h] of [[360, 640], [844, 390], [1100, 760]]) for (const k of ['piano', 'marimba', 'ranat', 'jakhe']) { await page.setViewportSize({ width: w, height: h }); await kind(page, k); await clean(k + ' home ' + w); await page.click('#goMake'); await clean(k + ' make ' + w); await page.click('#back'); }
  await kind(page, 'drums'); await expect(page.locator('#goMake')).toBeHidden(); expect(errors).toEqual([]);
});
/* ── รอบ 7: เครื่องสี เครื่องเป่า ไมค์ MIDI ── */
const P = require('../music-pitch.js');
const wave = (m, vol = .2, sr = 48000) => { const d = new Float32Array(4096), f = 440 * 2 ** ((m - 69) / 12); for (let i = 0; i < d.length; i++) d[i] = vol * (.3 * Math.sin(2 * Math.PI * f * i / sr) + Math.sin(4 * Math.PI * f * i / sr + 1) + .5 * Math.sin(6 * Math.PI * f * i / sr)) / 1.8; return d; };
test('เครื่องสีและเครื่องเป่า: ข้อมูลด่านครบ ทุกโน้ตมีบนเครื่อง ขลุ่ยไม่เกินตารางนิ้ว', () => {
  const run = (a, k, n) => expect(a.map((s) => s.id)).toEqual(Array.from({ length: n }, (_, i) => k + String(i + 1).padStart(2, '0'))); run(C.VIOLIN, 'v', 10); run(H.KHLUI, 'f', 8); run(H.DUANG, 'x', 8); run(H.KHAEN, 'n', 8); // เป็นคีย์ของความคืบหน้า ห้ามเปลี่ยน
  C.VIOLIN.forEach((s) => { const n = C.parse(s.tune); C.bars(n).forEach((b) => expect(n.slice(b.from, b.to).reduce((a, x) => a + x.d, 0), s.id).toBe(4)); n.forEach((q) => { const m = q.m || C.PITCH[q.p]; expect(m >= 55 && m <= 83, s.id + ' ' + m).toBe(true); }); });
  [['khlui', H.KHLUI], ['duang', H.DUANG], ['khaen', H.KHAEN]].forEach(([k, l]) => l.forEach((s) => { s.tune.split(' ').forEach((r) => expect((r.match(/-|[ดรมฟซลท]/g) || []).length, s.id + ' ' + r).toBe(4)); H.parse(s.tune).forEach((q) => [q.m, q.low].filter(Boolean).forEach((m) => expect(H.has(k, m), s.id + ' ' + m).toBe(true))); }));
  expect(H.PIPES.flat().sort((a, b) => a - b)).toEqual([9, 10, 11, 12, 13, 14, 15, 15, 16, 17, 18, 19, 20, 21, 22, 23]); expect([H.midi(9, false, 'khaen'), H.midi(23, false, 'khaen')]).toEqual([57, 81]);
  const all = [C.STAGES, C.TWO, C.MARIMBA, C.VIOLIN, B.STAGES, B.BASS, H.RANAT, H.KHONG, H.KHIMS, H.JAKHE, H.PONG, H.KHLUI, H.DUANG, H.KHAEN, H.BEATS, K.STAGES.guitar, K.STAGES.uke].flat().map((s) => s.id); expect(new Set(all).size).toBe(all.length);
});
test('จับระดับเสียง: ตรงไม่เกิน 5 เซนต์ แม้ฮาร์มอนิกดังกว่าเสียงหลัก · เงียบหรือเสียงซ่า = ไม่ใช่โน้ต', () => {
  for (const m of [28, 40, 55, 62, 69, 76, 83, 88]) for (const off of [0, .3]) { const q = P.detect(wave(m + off), 48000); expect(Math.abs(P.midi(q.hz) - m - off) * 100, String(m + off)).toBeLessThan(5); }
  expect(P.detect(new Float32Array(4096), 48000).hz).toBe(0); let s = 7; expect(P.detect(Float32Array.from({ length: 4096 }, () => ((s = s * 16807 % 2147483647) / 2147483647 - .5) * .4), 48000).hz).toBe(0);
  expect(P.near(440 * 2 ** (.2 / 12), [55, 62, 69, 76])).toMatchObject({ i: 2 }); expect(P.near(220, [69, 71], true).i).toBe(0); expect(Math.round(P.near(220, [69, 71], true).cents)).toBe(0);
});
test('ตัวจับโน้ตจากไมค์: ค้าง = ครั้งเดียว · ดีดซ้ำ = นับใหม่ · เสียงแทรกสั้นๆ ไม่นับเป็นผิด', () => {
  const feed = P.ear(), hz = (m) => 440 * 2 ** ((m - 69) / 12), list = [69, 71, 72]; let t = 0; const play = (m, vols, want = 0) => vols.map((vol) => feed({ hz: m ? hz(m) : 0, vol, t: t += 33 }, list, want)).filter((i) => i >= 0);
  expect(play(69, [.05, .1, .2, .3, .28, .25, .2, .15, .1, .08, .07, .06])).toEqual([0]); // หัวเสียงที่ค่อยๆ ดังไม่นับสองครั้ง
  expect(play(69, [.2, .3, .25, .2, .15, .1])).toEqual([0]); expect(play(0, [.001, .001, .001])).toEqual([]);
  expect(play(71, [.2, .2, .2])).toEqual([]); expect(play(57, [.2, .2, .2])).toEqual([0]); // ต่ำลงหนึ่งช่วงคู่แปด = ตัวเดียวกัน
  expect(play(0, [.001, .001])).toEqual([]); expect(play(71, [.2, .2, .2, .2, .2, .2])).toEqual([1]);
  expect([.2, .2, .2, .2, .2, .2, .2].map((vol) => feed({ hz: hz(71), vol, t: t += 33 }, [72, 69, 71], 0)).filter((i) => i >= 0)).toEqual([]); // โน้ตเดิมยังดังค้างหลังเลื่อนไปโน้ตถัดไป = ไม่ใช่การเล่นใหม่
});
test('ไวโอลิน: กดเฉยๆ ไม่ดัง ต้องลากเป็นคันชัก · โน้ตยาวต้องสีค้าง · จบแล้วผ่านด่าน', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') }); const errors = await openMusic(page); await page.clock.runFor(3000); await flat(page); await kind(page, 'violin'); await page.click('#start'); await page.click('#steps [data-v=read]');
  const past = page.locator('.mu-n.past'), notes = C.parse(C.VIOLIN[0].tune), key = (m) => page.locator(`.mu-key[data-m="${m}"]`), pt = (type, m, id, x, y = 0) => key(m).evaluate((e, [type, id, x, y]) => { const q = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(/** @type {any} */ (type), { pointerId: +id, bubbles: true, cancelable: true, button: 0, clientX: q.left + q.width / 2 + +x, clientY: q.bottom - 20 + +y })); }, /** @type {[string, number, number, number]} */ ([type, id, x, y]));
  const slide = async (m, id, ms) => { for (let t = 0; t < ms; t += 30) { await pt('pointermove', m, id, t / 30 % 2 ? 9 : -9); await page.clock.runFor(30); } };
  await pt('pointerdown', 62, 5, 0); await page.clock.runFor(900); await expect(past).toHaveCount(0); await expect(page.locator('#count')).toHaveText('ลากไปมา');
  await slide(62, 5, 60); await expect(page.locator('#count')).toBeHidden(); await expect(past).toHaveCount(0); await slide(62, 5, 600); await expect(past).toHaveCount(1); await pt('pointerup', 62, 5, 0);
  for (const n of notes.slice(1)) { const m = C.PITCH[n.p]; await pt('pointerdown', m, 5, 0); await slide(m, 5, n.d >= 2 ? 840 : 90); await pt('pointerup', m, 5, 0); await page.clock.runFor(200); }
  await page.clock.runFor(1200); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 1'); await expect(page.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`); expect((await read(page, PLAY)).v01).toMatchObject({ pass: true }); expect(await read(page, NOTES)).toBeNull(); expect(errors).toEqual([]);
});
test('ขลุ่ยและซอด้วง: เล่นจบด้วยคีย์บอร์ด · โน้ตลากต้องค้าง · ปล่อยแล้วเสียงหยุด', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') }); const errors = await openMusic(page); await page.clock.runFor(3000); await flat(page); const lv = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.air);
  for (const [k, l] of /** @type {[string, any[]][]} */ ([['khlui', H.KHLUI], ['duang', H.DUANG]])) {
    await kind(page, k); await page.click('#start'); await page.click('#steps [data-v=read]'); const notes = H.parse(l[0].tune);
    for (const n of notes) { await page.keyboard.down(BARS[n.m - 1]); expect(await lv()).toBeGreaterThan(.5); await page.clock.runFor(n.roll ? 750 : 60); await page.keyboard.up(BARS[n.m - 1]); expect(await lv()).toBe(0); }
    await page.clock.runFor(1200); await expect(page.locator('#dTitle'), k).toHaveText('ผ่านด่าน 1'); await expect(page.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`); await page.click('#dHome');
  }
  expect(errors).toEqual([]);
});
test('แคน: ดังพร้อมกันได้ · เสียงยืนกดค้างไว้แล้วเดินทำนองได้ · คู่ต้องครบสองลูก', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') }); const errors = await openMusic(page, { [PLAY]: ids('n', 5) }); await page.clock.runFor(3000); await flat(page); await kind(page, 'khaen'); await page.click('.mu-st[data-i="5"]'); await page.click('#start'); await page.click('#steps [data-v=read]');
  const notes = H.parse(H.KHAEN[5].tune), past = page.locator('.mu-n.past'), key = (m) => BARS[m - 1]; expect(new Set(notes.map((n) => n.low))).toEqual(new Set([9]));
  await page.keyboard.press(key(notes[0].m)); await page.clock.runFor(300); await expect(past).toHaveCount(0); await page.keyboard.down(key(9)); await page.clock.runFor(100); await expect(past).toHaveCount(1);
  for (const n of notes.slice(1)) { await page.keyboard.press(key(n.m)); expect(await page.evaluate(() => /** @type {any} */ (window).MusicPlay.air), 'เสียงยืนยังดัง').toBeGreaterThan(.5); }
  await page.keyboard.up(key(9)); expect(await page.evaluate(() => /** @type {any} */ (window).MusicPlay.air)).toBe(0); await page.clock.runFor(1200); await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 6'); await expect(page.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`); expect(errors).toEqual([]);
});
test('MIDI: ต่อแล้วกดแทนการแตะ เล่นไทยด้วยคีย์ขาว · ไม่มีในเบราว์เซอร์ = ไม่เห็นแถว · ไม่มีคีย์บอร์ดบอกตรงๆ', async ({ page }) => {
  await page.addInitScript(() => { const g = /** @type {any} */ (window); g.inputs = new Map(); g.port = { inputs: g.inputs }; navigator.requestMIDIAccess = /** @type {any} */ (async () => g.port); });
  const errors = await openMusic(page); await flat(page); const send = (...d) => page.evaluate((d) => /** @type {any} */ (window).pad.onmidimessage({ data: d }), d);
  await page.click('#settings'); await page.click('#goMidi'); await expect(page.locator('#midiNow')).toHaveText('ไม่พบคีย์บอร์ด');
  await page.evaluate(() => { const g = /** @type {any} */ (window); g.pad = { state: 'connected', name: 'Test Keys' }; g.inputs.set('1', g.pad); g.port.onstatechange(); }); await expect(page.locator('#midiNow')).toHaveText('Test Keys'); await expect(page.locator('#goMidi')).toBeHidden(); expect((await read(page, VIEW)).midi).toBe(true); await page.click('#setDlg [data-close]');
  await page.click('#start'); await page.click('#steps [data-v=read]'); for (const n of tune(0)) { await send(0x90, C.PITCH[n], 90); await send(0x80, C.PITCH[n], 0); } await expect(page.locator('#dTitle')).toHaveText('ผ่านด่าน 1'); await page.click('#dHome');
  await kind(page, 'ranat'); await page.click('#start'); await page.click('#steps [data-v=read]'); const first = H.parse(H.RANAT[0].tune)[0], white = [0, 2, 4, 5, 7, 9, 11][(first.m + 3) % 7] + 60 + 12 * H.level(first.m); await send(0x90, white, 90); await send(0x90, white, 0); await expect(page.locator('.mu-n.past')).toHaveCount(1);
  expect(errors).toEqual([]);
});
test('MIDI: เบราว์เซอร์ไม่รองรับ = ไม่เห็นแถว', async ({ page }) => { await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'requestMIDIAccess', { value: undefined }); }); await openMusic(page); await page.click('#settings'); await expect(page.locator('#sNames')).toBeVisible(); await expect(page.locator('#rMidi')).toBeHidden(); });
/** ไมค์ปลอม: เสียงจริงจาก oscillator ผ่าน MediaStream (window.tone(ความถี่, 0 = เงียบ)) */
const fakeMic = (page) => page.addInitScript(() => { const g = /** @type {any} */ (window); g.live = 0; navigator.mediaDevices.getUserMedia = async () => { const c = new AudioContext(), o = c.createOscillator(), v = c.createGain(), d = c.createMediaStreamDestination(); v.gain.value = 0; o.connect(v); v.connect(d); o.start(); await c.resume(); g.tone = (f) => { if (f) o.frequency.setValueAtTime(f, c.currentTime); v.gain.setTargetAtTime(f ? .3 : 0, c.currentTime, .01); }; const t = d.stream.getTracks()[0], s = t.stop.bind(t); g.live++; t.stop = () => { g.live--; s(); }; return d.stream; }; });
test('ไมค์: เล่นเครื่องจริงผ่านด่าน ไม่สนช่วงคู่แปด · ปิดแล้วไมค์ดับ · ไม่อนุญาต = บอกและเล่นต่อได้', async ({ page }) => {
  await fakeMic(page); const errors = await openMusic(page); await flat(page); const past = page.locator('.mu-n.past'), tone = (m) => page.evaluate((f) => /** @type {any} */ (window).tone(f), m ? 440 * 2 ** ((m - 69) / 12) : 0), live = () => page.evaluate(() => /** @type {any} */ (window).live);
  await page.click('#settings'); await page.click('#sMic [data-v=on]'); await expect(page.locator('#sMic [data-v=on]')).toHaveAttribute('aria-pressed', 'true'); expect(await live()).toBe(1); await page.click('#setDlg [data-close]'); await page.click('#start'); await page.click('#steps [data-v=read]');
  const notes = tune(0); for (let i = 0; i < notes.length; i++) { await tone(C.PITCH[notes[i]] - (i % 3 ? 0 : 12)); if (i < notes.length - 1) await expect(past).toHaveCount(i + 1); else await expect(page.locator('#dTitle')).not.toBeEmpty(); await tone(0); await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).MusicPlay.quiet)).toBe(true); }
  await expect(page.locator('#dNum')).toHaveText(`${notes.length}/${notes.length}`); await page.click('#dHome'); await page.click('#settings'); await page.click('#sMic [data-v=off]'); expect(await live()).toBe(0);
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await page.click('#sMic [data-v=on]'); await expect(page.locator('#sMic [data-v=off]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByText('ใช้ไมค์ไม่ได้')).toBeVisible(); expect(errors).toEqual([]);
});
test('ตั้งสาย: บอกสายและต่ำไป สูงไป ตรงแล้ว · ปิดกล่องแล้วไมค์ดับ · เครื่องไม่มีสายไม่มีแถวนี้', async ({ page }) => {
  await fakeMic(page); const errors = await openMusic(page); await flat(page); await page.click('#settings'); await expect(page.locator('#rTune')).toBeHidden(); await page.click('#setDlg [data-close]'); await kind(page, 'violin'); await page.click('#settings'); await page.click('#goTune');
  await expect(page.locator('#tuneStr button')).toHaveText(['ซอล', 'เร', 'ลา', 'มี']); await page.waitForFunction(() => /** @type {any} */ (window).tone); const tone = (m) => page.evaluate((f) => /** @type {any} */ (window).tone(f), 440 * 2 ** ((m - 69) / 12)), out = page.locator('#tuneOut'), on = page.locator('#tuneStr [aria-pressed=true]');
  await tone(68.7); await expect(out).toHaveText('ต่ำไป'); await expect(on).toHaveText('ลา'); await tone(69); await expect(out).toHaveText('ตรงแล้ว'); await tone(62.25); await expect(out).toHaveText('สูงไป'); await expect(on).toHaveText('เร');
  await page.click('#tuneDlg [data-close]'); await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).live)).toBe(0); expect(errors).toEqual([]);
});
test('เครื่องสี เครื่องเป่า: อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น', async ({ page }) => {
  const errors = await openMusic(page, { 'ome:lang': 'en', [PLAY]: { ...ids('v', 9), ...ids('f', 7), ...ids('x', 7), ...ids('n', 7) } }); await flat(page);
  const clean = async (label) => expect(await page.evaluate(() => ({ th: (/** @type {any} */ (document.querySelector('main')).innerText + [...document.querySelectorAll('main svg text')].map((e) => e.textContent).join('')).match(/[ก-๛]+/g), wide: document.documentElement.scrollWidth > innerWidth, out: [...document.querySelectorAll('main button')].filter((e) => /** @type {any} */ (e).offsetParent && !e.closest('#path')).map((e) => e.getBoundingClientRect()).filter((q) => q.left < -1 || q.right > innerWidth + 1).length })), label).toEqual({ th: null, wide: false, out: 0 });
  for (const [w, h] of [[360, 640], [844, 390], [1100, 760]]) for (const k of ['violin', 'duang', 'khlui', 'khaen']) { await page.setViewportSize({ width: w, height: h }); await kind(page, k); await clean(k + ' home ' + w); await page.click('#start'); await page.click('#steps [data-v=follow]'); await clean(k + ' song ' + w); await page.click('#back'); await page.click('#goFree'); await clean(k + ' free ' + w); await page.click('#back'); }
  expect(errors).toEqual([]);
});
for (const [name, w, h] of /** @type {[string, number, number][]} */ ([['ตั้ง', 390, 780], ['นอน', 844, 390]])) test('ฉาก 3D เครื่องสี เครื่องเป่า จอ' + name + ': แตะตรงทุกเสียง · ขลุ่ยปิดรูตามตารางนิ้ว · แผ่นโน้ตไม่บังช่องแตะ', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: w, height: h }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; });
  const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL); const at = (m) => page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m), span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  for (const [k, list] of /** @type {[string, number[]][]} */ ([['violin', span(55, 83)], ['duang', span(8, 16)], ['khlui', span(11, 20)], ['khaen', span(9, 23)]])) {
    await kind(page, k); await page.evaluate((k) => { const g = /** @type {any} */ (window), M = g.MusicStage.parts.made, s = M[k].air; M[k].air = (m, ...a) => { const q = Array.isArray(m) ? m[0] : m; if (q) g.hit = q; s(m, ...a); }; }, k); await page.click('#goFree', GL); await expect(page.locator('#metro')).toBeVisible(GL);
    for (const m of list) { const [x, y] = await at(m); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 8, y + 8); expect(await page.evaluate(() => /** @type {any} */ (window).hit), k + m).toBe(m); if (k === 'khlui') expect(await page.evaluate(() => /** @type {any} */ (window).MusicStage.parts.made.khlui.fingers.filter((f) => f.visible).length), 'รูที่ปิด ' + m).toBe({ 18: 1, 19: 6, 20: 5 }[m] || 18 - m); await page.mouse.up(); }
    if (k === 'khaen') { for (const r of [0, 1]) { const p = await page.evaluate((r) => { const g = /** @type {any} */ (window), K = g.MusicStage.parts.made.khaen, q = K.keys.find((c) => c.m === 15 && c.r === r), o = K.touched; g.side = null; K.touched = (c, h) => { o(c, h); g.side = K.keys.find((z) => h && z.b === h.parent); }; const v = q.b.position.clone(); q.b.getWorldPosition(v); v.project(g.MusicStage.parts.cam); const c = document.querySelector('.mu-3d').getBoundingClientRect(); return [c.left + (v.x + 1) / 2 * c.width, c.top + (1 - v.y) / 2 * c.height]; }, r); await page.mouse.click(p[0], p[1]); expect(await page.evaluate(() => { const q = /** @type {any} */ (window).side; return q && [q.m, q.r]; }), 'ซ สองข้าง').toEqual([15, r]); } }
    if (k === 'violin') { const [x, y] = await at(64), [bx, by] = w < h ? [x + 70, h * .84] : [w * .8, y]; await page.evaluate(([x, y, bx, by]) => { const c = document.querySelector('.mu-3d'), go = (t, id, X, Y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: X, clientY: Y, bubbles: true, button: 0 })); go('pointerdown', 21, x, y); go('pointerdown', 22, bx, by + 40); for (let i = 1; i < 4; i++) go('pointermove', 22, bx + i * 9, by + 40 + i * 9); }, [x, y, bx, by]); expect(await page.evaluate(() => /** @type {any} */ (window).MusicPlay.air), 'อีกนิ้วลากแทนได้').toBeGreaterThan(.3); await page.evaluate(() => [21, 22].forEach((id) => document.querySelector('.mu-3d')?.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, bubbles: true })))); }
    await page.click('#back', GL); await page.click('#start', GL); const low = await page.locator('#staff').evaluate((e) => e.getBoundingClientRect().bottom); for (const m of [list[0], list[list.length - 1]]) expect((await at(m))[1], k + ' พ้นแผ่นโน้ต').toBeGreaterThan(low); await page.click('#back', GL);
  }
  expect(errors).toEqual([]);
});
for (const [name, w, h] of /** @type {[string, number, number][]} */ ([['ตั้ง', 390, 664], ['นอน', 750, 342]])) test('มือถือจอ' + name + ': โน้ตที่รออยู่แตะง่าย พ้นแผ่นโน้ตและขอบจอ · ช่วยเล็งเฉพาะนิ้วและเฉพาะที่เฉียด', async ({ page }) => {
  test.setTimeout(150000); await page.setViewportSize({ width: w, height: h }); await page.addInitScript(() => { /** @type {any} */ (window).MUSIC_3D = 'low'; }); const errors = await openMusic(page); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage, null, GL);
  const at = (m) => page.evaluate((m) => /** @type {any} */ (window).MusicStage.at(m), m), cur = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.run.cur), bad = () => page.evaluate(() => /** @type {any} */ (window).MusicPlay.run.bad.length), tap = (x, y, pointerType) => page.evaluate(([x, y, pointerType]) => { const c = document.querySelector('.mu-3d'); for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { pointerId: 31, pointerType, clientX: x, clientY: y, bubbles: true, button: 0 })); }, /** @type {[number, number, string]} */ ([x, y, pointerType]));
  for (const [k, next] of /** @type {[string, number][]} */ ([['khong', 13], ['khim', 13], ['jakhe', 13], ['pong', 12], ['ranat', 13], ['marimba', 65]])) {
    await kind(page, k); await page.click('#start', GL); await page.click('#steps [data-v=follow]', GL); await page.waitForFunction(() => /** @type {any} */ (window).MusicStage.still, null, GL);
    const m = await page.evaluate(() => { const n = /** @type {any} */ (window).MusicPlay.run.notes[0]; return n.m || { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72 }[n.p]; }), [x, y] = await at(m), top = await page.locator('#staff').evaluate((e) => e.getBoundingClientRect().bottom); expect(x > 0 && x < w && y > top && y < h, `${k} อยู่ในจอ ${x},${y}`).toBe(true);
    await tap(x + 21, y, 'touch'); expect(await cur(), k + ' เฉียดขวา 21px').toBe(1); expect(await bad(), k).toBe(0);
    const [fx, fy] = await at(next + (k === 'marimba' ? 2 : 0)); if (await page.evaluate(([a, b]) => { const n = /** @type {any} */ (window).MusicPlay.run.notes[1]; return (n.m || { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72 }[n.p]) !== a && b >= 0; }, [next + (k === 'marimba' ? 2 : 0), 0])) { await tap(fx, fy, 'touch'); expect(await bad(), k + ' ลูกอื่นชัดๆ ยังผิด').toBe(1); }
    await page.click('#back', GL);
  }
  expect(errors).toEqual([]);
});
