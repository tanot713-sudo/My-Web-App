// sports.spec.js — หน้ากีฬา: กติกา (known-answer) · คลิปครบทุกบทสองภาษา · เกม 11 กีฬาเล่นจนจบ · อินพุตนิ้ว/เมาส์/คีย์บอร์ด · เส้นทาง · ไม่มี WebGL
const { test, expect } = require('@playwright/test');
const path = require('path');
const { ROOT, prepare } = require('./helpers');
const SR = require(path.join(ROOT, 'sport-rules.js'));
const TRACKS = require(path.join(ROOT, 'sports-data.js'));
const play = require('./sport-bots');
const IDS = ['football', 'basketball', 'volleyball', 'badminton', 'tennis', 'table-tennis', 'muay-thai', 'taekwondo', 'boxing', 'judo', 'bjj'];
const TH = /[\u0E00-\u0E7F]/;
const store = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), k);
const lab = (page) => page.route('**/sport-lab.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"/vendor/three/three.module.min.js","three/addons/":"/vendor/three/jsm/"}}</script><script src="/sport-rules.js"></script><body><canvas id="c" style="position:fixed;inset:0;width:640px;height:360px"></canvas><div id="r" style="position:fixed;inset:0"></div>' })).then(() => page.goto('/sport-lab.html'));

test.describe('กติกา', () => {
  const run = (r, s) => [...s].map((c) => r.point(+c)).pop();
  test('เทนนิส: ดิวซ์ ได้เปรียบ เกม และแมตช์', () => {
    const r = SR.tennis(2); run(r, '000111'); expect([r.label(0), r.label(1)]).toEqual(['40', '40']); expect(r.point(0)).toBe('adv'); expect(r.label(0)).toBe('AD'); r.point(1); expect(r.label(0)).toBe('40'); run(r, '00'); expect(r.games).toEqual([1, 0]); expect(r.server).toBe(1); expect(run(r, '0000')).toBe('match');
  });
  test('แบดมินตัน 15 นำ 2 เพดาน 21 · ปิงปองสลับเสิร์ฟทุก 2 แต้ม · วอลเลย์หมุนเมื่อได้สิทธิ์เสิร์ฟ', () => {
    const b = SR.rally('badminton', 15); for (let i = 0; i < 14; i++) { b.point(0); b.point(1); } expect(b.point(0)).not.toBe('match'); expect(b.point(0)).toBe('match');
    const cap = SR.rally('badminton', 15); for (let i = 0; i < 20; i++) { cap.point(0); cap.point(1); } expect(cap.pts).toEqual([20, 20]); expect(cap.point(1)).toBe('match');
    const t = SR.rally('table-tennis', 11), s0 = t.server; t.point(0); expect(t.server).toBe(s0); t.point(1); expect(t.server).toBe(1 - s0);
    const v = SR.rally('volleyball', 25), a = v.server; v.point(a); expect(v.server).toBe(a); v.point(1 - a); expect(v.server).toBe(1 - a); expect(v.rot[1 - a]).toBeTruthy();
  });
  test('เส้นสนาม: ลูกแตะเส้น = ลง · ช่องเสิร์ฟต้องทแยง · 3 แต้ม', () => {
    expect(SR.inCourt('tennis', 4.115 + .02, 0, .033)).toBe(true); expect(SR.inCourt('tennis', 4.115 + .2, 0, .033)).toBe(false);
    expect(SR.serveIn('tennis', 'R', 1, -2, -5, .03)).toBe(true); expect(SR.serveIn('tennis', 'R', 1, 2, -5, .03)).toBe(false); expect(SR.serveIn('badminton', 'R', 1, -1, -1.5, .03)).toBe(false);
    expect(SR.shotValue(0, 5)).toBe(2); expect(SR.shotValue(0, 7)).toBe(3);
  });
  test('ต่อสู้: มวย 10-8 เมื่อล้ม · เทควันโดหมุนเตะหัว 6 ห่าง 15 · ยูโดวาซาอาริสองครั้ง · BJJ คุมหลัง 4', () => {
    const b = SR.boxing(3); b.hit(0, 5); b.down(1); b.bell(); expect(b.cards[0]).toEqual([10, 8]); b.down(1); b.down(1); expect(b.down(1)).toBe('tko');
    expect(SR.TKD.spinHead).toBe(6); const k = SR.taekwondo(); k.hit(0, 'spinHead'); k.hit(0, 'spinHead'); expect(k.hit(0, 'head')).toBe('gap');
    const j = SR.judo(); expect(j.score(0, 'waza')).not.toBe('match'); expect(j.score(0, 'waza')).toBe('match'); expect(j.by).toBe('awasete'); expect([SR.holdScore(4), SR.holdScore(5), SR.holdScore(10), SR.holdScore(20)].map((x) => x || '')).toEqual(['', 'yuko', 'waza', 'ippon']);
    expect(SR.BJJ.back).toBe(4); const g = SR.bjj(); g.score(0, 'takedown'); g.score(0, 'pass'); expect(g.pts[0]).toBe(5);
  });
});

test('คลิปครบทุกบท สร้างและเดินเวลาได้ทั้งไทยและอังกฤษ', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  expect(TRACKS.map((t) => t.id)).toEqual(IDS.map((x) => x + '-basics')); expect(TRACKS.reduce((n, t) => n + t.items.length, 0)).toBe(75);
  const out = await page.evaluate(async () => {
    const V = await import('/sport-view.js'), { Clip } = await import('/sport-clip.js'), res = {}, st = { aim() {}, pos: { x: 0, y: 2, z: 8 }, cam: { aspect: 16 / 9 }, fov: 42, h: 506 };
    await (await import('/sport-3d.js')).bodyReady();
    const orig = CanvasRenderingContext2D.prototype.fillText; let texts = []; CanvasRenderingContext2D.prototype.fillText = function (t) { texts.push(t); return orig.apply(this, arguments); };
    for (const id of Object.keys(V.CLIPS)) res[id] = V.CLIPS[id].map((f) => ['th', 'en'].map((l) => { texts = []; const c = new Clip(id, f, l); for (let t = 0; t <= c.len; t += .5) c.at(t, st); const o = { len: c.len, caps: c.caps.map((x) => x.text), texts }; c.dispose(); return o; })); return res;
  });
  for (const id of IDS) {
    expect(out[id].length, id).toBe(TRACKS[IDS.indexOf(id)].items.length);
    out[id].forEach(([th, en], i) => { const w = id + ' ' + (i + 1); expect(th.len, w).toBeGreaterThan(6); expect(th.len, w).toBeLessThan(60); expect(en.len, w).toBe(th.len); expect(th.caps.every((c) => TH.test(c) || /^[\d\W]+$/.test(c)), w).toBe(true); expect(en.caps.concat(en.texts).filter((c) => TH.test(c)), w).toEqual([]); });
  }
  expect(errors).toEqual([]);
});

for (const id of IDS) test('เกม ' + id + ' เล่นจนจบและตัดสินผล', async ({ page }) => {
  const errors = await prepare(page); await lab(page); const r = await page.evaluate(play, [id, 1, 900]);
  expect(r.ended, JSON.stringify(r).slice(0, 600)).not.toBeNull(); expect(r.ended.line).toBeTruthy(); expect(r.log.length).toBeGreaterThan(1); expect(r.log.join() + r.score + r.ended.line).not.toMatch(TH); expect(errors).toEqual([]);
});

test('รายการกีฬา → คลิปจบ = ผ่านบท (ครั้งเดียว) → บทถัดไป', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/sports.html'); await expect(page.locator('#hub .sp-card')).toHaveCount(11);
  await page.locator('[data-sport="judo"]').click(); await expect(page).toHaveURL(/#judo$/); await expect(page.locator('#sportName')).toHaveText('ยูโด'); await expect(page.locator('#steps button')).toHaveCount(7);
  const finish = async () => { await page.locator('#cSeek').evaluate((e) => { e.value = 995; e.dispatchEvent(new Event('input')); }); if (await page.locator('#cPlay').getAttribute('aria-label') === 'เล่น') await page.locator('#cPlay').click(); await expect(page.locator('#mid [data-do="replay"]')).toBeVisible(); };
  await page.locator('.sp-big').click(); await expect(page.locator('#cap')).not.toBeEmpty(); await finish();
  expect(await store(page, 'tanot:sports:progress')).toEqual({ 'judo-basics::0': true }); expect(await store(page, 'tanot:sports:xp')).toBe(20);
  await page.locator('#mid [data-do="replay"]').click(); await finish(); expect(await store(page, 'tanot:sports:xp')).toBe(20);
  await page.locator('#mid [data-do="next"]').click(); await expect(page).toHaveURL(/#judo\/2$/); await expect(page.locator('#steps [aria-current="true"]')).toHaveAttribute('data-i', '1');
  await page.locator('#fullText summary').click(); await expect(page.locator('#fullBody p').first()).toBeVisible();
  await page.locator('#backBtn').click(); await expect(page.locator('#hub li').first().locator('.sp-card')).toHaveAttribute('data-sport', 'judo'); expect(errors).toEqual([]);
});

test('เลือกนักกีฬาชาย/หญิง: คลิปและเกมเปลี่ยนชุด จำค่าไว้ โหลดเฉพาะชุดที่ใช้', async ({ page }) => {
  const errors = await prepare(page), got = new Set(); page.on('request', (r) => { const m = /wear-([\w-]+)\.webp/.exec(r.url()); if (m) got.add(m[1]); });
  await page.goto('/sports.html#football'); await expect(page.locator('.sp-big')).toBeVisible(); await expect(page.locator('#who [data-w="m"]')).toHaveAttribute('aria-pressed', 'true'); expect([...got]).toEqual(['football-m']);
  await page.locator('#who [data-w="f"]').click(); await expect(page.locator('#who [data-w="f"]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#who [data-w="m"]')).toHaveAttribute('aria-pressed', 'false'); expect([...got].sort()).toEqual(['football', 'football-m']);
  await page.goto('/sports.html#muay-thai'); await page.reload(); await expect(page.locator('.sp-big')).toBeVisible(); await expect(page.locator('#who [data-w="f"]')).toHaveAttribute('aria-pressed', 'true'); expect(got.has('muay-thai')).toBe(true); expect(got.has('muay-thai-m')).toBe(false);
  await page.locator('#playBtn').click(); await page.locator('#gGo').click(); await expect(page.locator('#gPanel')).toBeHidden(); expect(await page.evaluate(async (ids) => { const M = await import('/sport-3d.js'), B = await import('/sport-body.js'), w = Object.keys(B.BODY.wear); return [M.kitOf('muay-thai', 'a').f, ids.flatMap((s) => ['m', 'f'].map((g) => { M.setWho(g); return M.kitOf(s, 'b').wear; })).filter((k) => !w.includes(k))]; }, IDS)).toEqual([1, []]);
  expect(errors).toEqual([]);
});

test('จอเกม: ระดับ หยุดพัก ปุ่มย้อนกลับปิดเกม ผลถูกบันทึก', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/sports.html#football'); await expect(page.locator('.sp-big')).toBeVisible();
  await page.locator('#playBtn').click(); await expect(page.locator('#gTitle')).toHaveText('ฟุตบอล'); await page.locator('[data-lv="2"]').click(); await page.locator('#gGo').click(); await expect(page.locator('.pl-score')).toBeVisible(); await expect(page.locator('#gPanel')).toBeHidden();
  // ยิงด้วยการกดค้างแล้วปล่อยจริง
  await page.mouse.move(720, 300); await page.mouse.down(); await expect(page.locator('.pl-meter')).toBeVisible(); await page.waitForTimeout(350); await page.mouse.up(); await expect(page.locator('.pl-call.on')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape'); await expect(page.locator('#gTitle')).toHaveText('หยุดพัก'); await page.locator('#gMute').click(); expect(await page.evaluate(() => localStorage.getItem('tanot:sports:mute'))).toBe('1'); await page.keyboard.press('Escape'); await expect(page.locator('#gPanel')).toBeHidden();
  await page.goBack(); await expect(page.locator('#game')).toBeHidden(); await expect(page).toHaveURL(/#football$/); await expect(page.locator('.sp-big')).toBeVisible(); expect(await page.evaluate(() => document.getElementById('sportsRoot').inert)).toBe(false);
  await page.evaluate(() => { saveGame('football', { win: true, line: '3 – 1' }, 2); saveGame('football', { win: false, line: '1 – 2' }, 0); }); expect(await store(page, 'tanot:sports:best')).toMatchObject({ football: { n: 2, w: 1, line: '3 – 1', lv: 0 } });
  const xp = await page.evaluate(() => LearnCore.today ? JSON.stringify(localStorage) : JSON.stringify(localStorage)); expect(xp).toContain('sports'); expect(errors).toEqual([]);
});

test('คีย์บอร์ดและนิ้ว: มวยกดปุ่ม J · แบดมินตันปัดเสิร์ฟบนมือถือ', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(), errors = await prepare(page);
  await page.goto('/sports.html#badminton/play'); await page.locator('#gGo').tap(); await expect(page.locator('.pl-tip')).toBeVisible(); await page.waitForTimeout(1200);
  const cd = await c.newCDPSession(page), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await expect(async () => { await T('touchStart', 200, 560); await T('touchMove', 196, 500); await T('touchMove', 192, 430); await T('touchEnd'); await expect(page.locator('.pl-tip')).toBeHidden({ timeout: 700 }); }).toPass({ timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/sports.html#boxing/play'); await page.reload(); await page.locator('#gGo').tap(); await expect(page.locator('.pl-btns [data-act="jab"]')).toBeVisible();
  const boxes = await page.locator('.pl-btns .btn').evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, e.dataset.act]; }));
  for (const a of boxes) { expect(a[0] >= 0 && a[2] <= 390 && a[3] <= 780 && a[2] - a[0] >= 44 && a[3] - a[1] >= 44, a[4]).toBe(true); for (const b of boxes) if (a !== b) expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], a[4] + '×' + b[4]).toBe(false); }
  await expect(async () => { await page.keyboard.press('KeyJ'); expect(await page.locator('.pl-score .bars i.st').first().getAttribute('style')).not.toContain('--p:100%'); }).toPass({ timeout: 15000 }); expect(errors).toEqual([]); await c.close();
});

test('เครื่องที่ไม่มี WebGL อ่านฉบับเต็มและผ่านบทได้', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { return /webgl/.test(k) ? null : g.apply(this, arguments); }; });
  await prepare(page); await page.goto('/sports.html#tennis'); await expect(page.locator('#fullBody p').first()).toBeVisible(); await expect(page.locator('#playBtn')).toBeHidden(); await page.locator('#readBtn').click(); expect(await store(page, 'tanot:sports:progress')).toEqual({ 'tennis-basics::0': true });
});

test('อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 }); await page.addInitScript(() => localStorage.setItem('ome:lang', 'en')); await prepare(page);
  for (const h of ['', '#bjj', '#bjj/play']) { await page.goto('/sports.html' + h); await page.waitForTimeout(500); expect(await page.evaluate(() => (document.getElementById('sportsRoot').innerText + document.getElementById('game').innerText))).not.toMatch(TH); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), h).toBe(true); }
});
