// sports.spec.js — หน้ากีฬา: กติกา (known-answer) · คลิปครบทุกบทสองภาษา · เกม 21 กีฬาเล่นจนจบ · อินพุตนิ้ว/เมาส์/คีย์บอร์ด · เส้นทาง · ไม่มี WebGL
const { test, expect } = require('@playwright/test');
const path = require('path');
const { ROOT, prepare } = require('./helpers');
const SR = require(path.join(ROOT, 'sport-rules.js'));
const TRACKS = require(path.join(ROOT, 'sports-data.js'));
const play = require('./sport-bots');
const src = (f) => require('fs').readFileSync(path.join(ROOT, f), 'utf8'); // อ่านจากดิสก์ ไม่ใช้ route.fetch: หลาย worker เปิดพร้อมกัน http.server ปฏิเสธการเชื่อมต่อ
// เทสต์จอเกมที่ตรวจปุ่ม ป้าย อินพุต และกติกา ข้ามเฉพาะการระบายพิกเซล: CI ไม่มี GPU วาดฉาก 3 มิติได้ไม่กี่เฟรมต่อวินาที เกมจึงเดินช้ากว่าเวลาที่เทสต์รอ · การวาดจริงตรวจในเทสต์คลิป เลือกนักกีฬา และเตรียมภาพ
const noDraw = (page) => page.addInitScript(() => { for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; });
const IDS = ['football', 'basketball', 'volleyball', 'badminton', 'tennis', 'table-tennis', 'muay-thai', 'taekwondo', 'boxing', 'judo', 'bjj', 'swimming', 'athletics', 'cycling', 'golf', 'shooting', 'weightlifting', 'wrestling', 'gymnastics', 'dance', 'baseball'];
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
  test('ว่ายน้ำ/กรีฑา/จักรยาน: ออกตัวก่อน ใต้น้ำ 15 ม. ฟาวล์กระโดดไกลและผลเสมอ เวลากลุ่ม', () => {
    expect([SR.swimStart(-.01), SR.swimStart(.2), SR.swimUnder('free', 15), SR.swimUnder('fly', 15.1), SR.swimUnder('breast', 16)]).toEqual(['dsq', 'ok', 'ok', 'dsq', 'ok']); expect([SR.sprintStart(.099), SR.sprintStart(.1)]).toEqual(['dsq', 'ok']);
    const l = SR.longJump(3); expect(l.jump(0, .01, 7)).toBeNull(); expect(l.jump(0, 0, 6.729)).toBe(6.72); l.jump(0, 0, 6.65); l.jump(1, 0, 6.72); l.jump(1, 0, 6.58); l.jump(1, 0, 6.1); expect(l.winner).toBe(0);
    expect(SR.groupTimes([100, 100.6, 101.4, 104.5], 1)).toEqual([100, 100, 100, 104.5]); expect(SR.groupTimes([100, 102.9, 106], 3)).toEqual([100, 100, 106]);
  });
  test('กอล์ฟ/ยิงปืน/ยกน้ำหนัก: ชื่อคะแนน วงทศนิยม คัดออก และสามครั้งเสีย', () => {
    expect([[1, 3], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4]].map((x) => SR.golfName(...x))).toEqual(['ace', 'eagle', 'birdie', 'par', 'bogey', 'double']); const g = SR.golf([3, 4]); g.stroke(); g.penalty(); g.stroke(); expect(g.holed(4)).toBe('next'); for (let i = 0; i < 4; i++) g.stroke(); expect(g.holed(4)).toBe('match'); expect([g.total(), g.toPar(0), g.winner]).toEqual([[7, 8], 0, 0]);
    expect([SR.ringScore(0), SR.ringScore(2.49), SR.ringScore(2.5), SR.ringScore(60)]).toEqual([10.9, 10, 9.9, 0]); const f = SR.shootFinal(3, 1); expect(f.round([10, 9, 9]).tie).toEqual([1, 2]); expect(f.round([10, 9, 10]).drop).toBe(1); expect(f.round([9, 0, 10.5]).drop).toBe(0); expect([f.winner, f.place(0), f.place(1)]).toEqual([2, 2, 3]);
    const w = SR.lifting(); w.attempt(100, true); expect(w.attempt(100, true)).toBe('low'); w.attempt(105, false); expect(w.min()).toBe(105); expect(w.attempt(105, true)).toBe('jerk'); expect(w.judge([1, 1, 0])).toBe(true); expect(w.judge([1, 0, 0])).toBe(false); w.attempt(130, true); w.attempt(135, false); expect(w.attempt(135, false)).toBe('match'); expect(w.total()).toBe(235); const z = SR.lifting(); z.attempt(90, false); z.attempt(90, false); expect(z.attempt(90, false)).toBe('bomb');
  });
  test('มวยปล้ำ/ยิมนาสติก/ลีลาศ/เบสบอล: ห่าง 10 · D+E · 4 ด้าน · ฟาวล์ไม่เป็นสไตรก์สาม', () => {
    const w = SR.wrestling(); w.score(0, 'grand'); expect(w.score(0, 'danger')).toBe(4); expect(w.score(0, 'out')).toBe('match'); expect(w.by).toBe('sup'); const c = SR.wrestling(); c.score(0, 'takedown'); c.score(0, 'takedown'); c.score(1, 'danger'); c.time(); expect([c.winner, c.by]).toEqual([1, 'crit']);
    expect(SR.gymScore(5.8, ['small', 'medium', 'fall'], .1)).toEqual({ d: 5.8, e: 8.6, total: 14.3 }); expect(SR.danceScore({ TQ: 9, MM: 11, PS: 0, CP: 8.5 })).toBe(28.5);
    const b = SR.baseball(2); b.foul(); b.foul(); b.foul(); expect(b.k).toBe(2); expect(b.strike()).toBe('out'); for (let i = 0; i < 4; i++) b.ball(); b.hit(1); expect(b.on).toEqual([1, 1, 0]); b.hit(4); expect(b.runs).toEqual([3, 0]); b.out(); expect(b.out()).toBe('half'); b.hit(4); b.out(3); b.out(3); b.hit(4); b.hit(4); expect(b.hit(4)).toBe('match'); expect(b.winner).toBe(1);
  });
});

test('คลิปครบทุกบท สร้างและเดินเวลาได้ทั้งไทยและอังกฤษ', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  expect(TRACKS.map((t) => t.id)).toEqual(IDS.map((x) => x + '-basics')); expect(TRACKS.reduce((n, t) => n + t.items.length, 0)).toBe(125);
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
  expect(r.ended, JSON.stringify(r).slice(0, 600)).not.toBeNull(); expect(r.ended.line).toBeTruthy(); expect(r.log.length).toBeGreaterThan(id === 'cycling' || id === 'dance' ? 0 : 1); /* สองเกมนี้ตัดสินครั้งเดียวตอนจบ */ expect(r.log.join() + r.score + r.ended.line).not.toMatch(TH); expect(errors).toEqual([]);
});

/* บอลที่โดนบล็อกเคยตกนอกเขตที่ผู้เล่นเดินถึง: ไม่มีใครเก็บได้ นาฬิกาหยุด เกมไม่จบ */
/** เลขสุ่มกำหนด seed · UUID ของ three.js ใช้ตัวสุ่มเดิม ไม่งั้นลำดับสุ่มของเกมเลื่อนตามจำนวนวัตถุที่สร้าง */
const seeded = (page, n) => page.evaluate((a) => { const R = Math.random; Math.random = () => { if (/three\.(core|module)/.test(new Error().stack.split('\n')[2])) return R(); a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, Math.imul(n, 2654435761));
for (const [level, seed] of [[1, 15], [1, 37], [2, 11]]) test('บาส: เกมเลขสุ่ม ' + seed + ' ระดับ ' + level + ' ที่เคยค้างหลังบล็อก เล่นจนจบ', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await seeded(page, seed); const r = await page.evaluate(play, ['basketball', level, 900]);
  expect(r.ended, JSON.stringify(r).slice(0, 600)).not.toBeNull(); expect(r.log).toContain('Blocked'); expect(errors).toEqual([]);
});
test('บาส: บล็อกชิดขอบสนามแล้วบอลกระเด็นสุดทาง ยังมีคนเก็บได้เสมอ', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const out = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), K = await import('/sport-play.js'); await M.bodyReady([M.kitOf('basketball', 'a').wear]); const stage = new M.Stage(document.getElementById('c')), res = [], rand = Math.random;
    for (const mine of [true, false]) for (const x of [-7.4, 0, 7.4]) for (const z of [-.1, -13.8]) for (const r of [.001, .999]) {
      const G = await K.createGame(stage, document.getElementById('r'), 'basketball', { lang: 'en', level: 1, sound() {}, end() {} }), log = [], call = G.call.bind(G); G.call = (th, en, k, d) => { log.push(en); call(th, en, k, d); };
      if (!mine) { G.r.turn = 1; G.start(); } G.frame(1 / 60); const o = G.off, d = G.def; Object.assign(o, { x, z }); Object.assign(d, { x: x - Math.sign(x || 1) * .8, z }); if (!mine) G.leap(d); Math.random = () => .1; G.release(o, .9); Math.random = () => r;
      let got = false; for (let i = 0; i < 60 * 8; i++) { if (G.ph === 'loose') { const b = G.ball.position; G.stick.x = b.x - G.me.x; G.stick.y = b.z - G.me.z; } G.frame(1 / 60); if (log.includes('Blocked') && G.lt && G.ph !== 'loose' && G.ph !== 'shot') { got = true; break; } }
      res.push({ at: [mine ? 'me' : 'ai', x, z, r].join(), log: log.slice(0, 2).join('|'), got }); G.dispose(); Math.random = rand;
    } return res;
  });
  expect(out.filter((q) => !q.log.startsWith('Blocked')), 'ทุกกรณีต้องเป็นลูกบล็อกจริง').toEqual([]); expect(out.filter((q) => !q.got)).toEqual([]); expect(errors).toEqual([]);
});

test('รายการกีฬา → คลิปจบ = ผ่านบท (ครั้งเดียว) → บทถัดไป', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/sports.html'); await expect(page.locator('#hub .sp-card')).toHaveCount(21);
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
  await page.goto('/sports.html#football'); await expect(page.locator('.sp-big')).toBeVisible({ timeout: 25000 }); await expect(page.locator('#who [data-w="m"]')).toHaveAttribute('aria-pressed', 'true'); expect([...got]).toEqual(['football-m']);
  await page.locator('#who [data-w="f"]').click(); await expect(page.locator('#who [data-w="f"]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#who [data-w="m"]')).toHaveAttribute('aria-pressed', 'false'); expect([...got].sort()).toEqual(['football', 'football-m']);
  await page.goto('/sports.html#muay-thai'); await page.reload(); await expect(page.locator('.sp-big')).toBeVisible({ timeout: 25000 }); await expect(page.locator('#who [data-w="f"]')).toHaveAttribute('aria-pressed', 'true'); expect(got.has('muay-thai')).toBe(true); expect(got.has('muay-thai-m')).toBe(false);
  await page.locator('#playBtn').click(); await page.locator('#gGo').click(); await expect(page.locator('#gPanel')).toBeHidden(); expect(await page.evaluate(async (ids) => { const M = await import('/sport-3d.js'), B = await import('/sport-body.js'), w = Object.keys(B.BODY.wear); return [M.kitOf('muay-thai', 'a').f, ids.flatMap((s) => ['m', 'f'].map((g) => { M.setWho(g); return M.kitOf(s, 'b').wear; })).filter((k) => !w.includes(k) && k !== 'boxer-m' && k !== 'toon-m')]; }, IDS)).toEqual([1, []]);
  expect(errors).toEqual([]);
});

test('โมเดล Blender ชุดฟุตบอลชาย: ใช้จริง แบบหยาบเบา รักแร้ไม่พลิก · โหลดไม่ได้กลับไปร่างเดิม', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T; await M.bodyReady(['football-m']); const a = new M.Athlete(M.kitOf('football', 'a', 0, 'm')), L = []; a.root.traverse((o) => { if (o.isSkinnedMesh) L.push(o); });
    const tri = (k) => L.reduce((s, o) => s + o.userData.lod[k].index.count / 3, 0), out = { glb: !!a.glb, bones: L[0].skeleton.bones.length, hi: tri('hi'), lo: tri('lo'), move: [], bad: 0 };
    L.forEach((o) => { const W = o.geometry.attributes.skinWeight; for (let i = 0; i < W.count; i++) if (Math.abs(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i) - 1) > 1e-3) out.bad++; });
    // บิด: กระดูกเสริมชิ้นแรกต้องไม่บิดรอบแนวแขน และข้อถัดไปบิดเพิ่มทีละส่วนเท่ากัน
    const q = M.POSES.idle.slice(); q[7] = 170; q[8] = 10; a.set(q, 0, 0, 0, 0); const x = a.glb.s[0].x.concat(a.arm.L.up).map((b) => b.quaternion); for (let i = 1; i < 7; i++) out.move.push(Math.round(x[i - 1].angleTo(x[i]) * 180 / Math.PI));
    return out;
  });
  expect(r.glb).toBe(true); expect(r.bones).toBe(45); expect(r.bad).toBe(0); expect(r.hi).toBeLessThan(32000); expect(r.lo).toBeLessThan(6000);
  expect(Math.max(...r.move) - Math.min(...r.move)).toBeLessThanOrEqual(1); expect(r.move[0]).toBeGreaterThan(15); expect(r.move[0]).toBeLessThan(38); expect(errors).toEqual([]);
  await page.route('**/*.glb', (q) => q.abort()); await page.goto('/sport-lab.html');
  expect(await page.evaluate(async () => { const M = await import('/sport-3d.js'); await M.bodyReady(['football-m']); const a = new M.Athlete(M.kitOf('football', 'a', 0, 'm')); a.set(M.POSES.idle, 0, 0, 0, 0); return !!a.glb; })).toBe(false);
});

test('โมเดล Blender ทุกชุดชาย: ใช้จริงทั้งสองฝั่ง ผ้าครบชิ้น น้ำหนักกระดูกถูก แบบหยาบเบา', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), out = {};
    for (const s of ['football', 'badminton', 'table-tennis', 'tennis', 'volleyball']) for (const side of ['a', 'b']) {
      const k = Object.assign(M.kitOf(s, side, 0, 'm'), s === 'tennis' && { wear: 'tennis-m' }); await M.bodyReady([k.wear]); const a = new M.Athlete(k), L = []; a.set(M.POSES.idle, 0, 0, 0, 0); a.root.traverse((o) => { if (o.isSkinnedMesh) L.push(o); }); const tri = (q) => L.reduce((n, o) => n + o.userData.lod[q].index.count / 3, 0); let bad = 0;
      L.forEach((o) => { const W = o.geometry.attributes.skinWeight; for (let i = 0; i < W.count; i++) if (Math.abs(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i) - 1) > 1e-3) bad++; });
      // งอศอก 120°: ผิว/แขนเสื้อเหนือชายแขนเสื้อ (.184 ม.) ต้องไม่ขยับ
      const T = M.T, at = () => { a.root.updateMatrixWorld(true); return L.map((o) => { o.skeleton.update(); const P = o.geometry.attributes.position, r = []; for (let i = 0; i < P.count; i++) { const x = Math.abs(P.getX(i)), t = (x - .183) * .5905 + (.475 - P.getY(i)) * .807; r.push(x > .2 && t > .1 && t < .188 ? o.getVertexPosition(i, new T.Vector3()) : null); } return r; }); };
      const q = M.POSES.idle.slice(); q[10] = q[14] = 0; a.set(q, 0, 0, 0, 0); const p0 = at(); q[10] = q[14] = 120; a.set(q, 0, 0, 0, 0); let mv = 0; at().forEach((r, k) => r.forEach((v, i) => { if (v) mv = Math.max(mv, v.distanceTo(p0[k][i])); }));
      out[s + side] = [!!a.glb, bad, tri('hi'), tri('lo'), mv];
    } return out;
  });
  Object.entries(r).forEach(([k, v]) => { expect(v.slice(0, 2), k).toEqual([true, 0]); expect(v[2], k).toBeLessThan(32000); expect(v[2], k).toBeGreaterThan(15000); expect(v[3], k).toBeLessThan(6000); expect(v[4], k).toBeLessThan(.002); }); expect(Object.keys(r).length).toBe(10); expect(errors).toEqual([]);
});

test('นักเทนนิสการ์ตูน: ใช้ทั้งสองฝั่ง ไม้และแขนไม่ผ่านหัว ท่าต่อเนื่อง เท้าแตะพื้น · โหลดไม่ได้ใช้ชุดเดิม', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, v = new T.Vector3(), c = new T.Vector3(), K = ['a', 'b'].map((s) => M.kitOf('tennis', s, 0, 'm')); await M.bodyReady([K[0].wear]); const [a, b] = K.map((k) => new M.Athlete(k)); let tri = 0, bad = 0, near = 9, jump = 0, floor = 0;
    a.root.traverse((o) => { if (!o.isSkinnedMesh) return; tri += o.geometry.index.count / 3; const W = o.geometry.attributes.skinWeight; for (let i = 0; i < W.count; i++) if (Math.abs(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i) - 1) > 1e-3) bad++; });
    for (const m of ['over', 'serve', 'fore', 'back', 'volley']) { let f = M.POSES.racket, prev = null; const q = f.slice(); for (const p of [...M.MOVES[m].seq.map((x) => x[0]), 'racket']) { for (let i = 1; i <= 20; i++) { q.forEach((_, j) => { q[j] = f[j] + (M.POSES[p][j] - f[j]) * i / 20; }); a.set(q, 0, 0, 0, 0); c.set(0, .235, .01).applyMatrix4(a.head.matrixWorld);
      for (const u of [.3, .5, .7, 1, 1.2]) near = Math.min(near, v.set(0, a.tool.userData.head * u, 0).applyMatrix4(a.tool.matrixWorld).distanceTo(c)); const now = a.glb.list.map((x) => x.quaternion.clone()); if (prev) now.forEach((x, j) => { jump = Math.max(jump, x.angleTo(prev[j]) * 180 / Math.PI); }); prev = now; } f = M.POSES[p]; } }
    a.set(M.POSES.idle, 0, 0, 0, 0); let y = 9; a.root.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); for (let i = 0; i < o.geometry.attributes.position.count; i++) y = Math.min(y, o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).y); }); floor = y;
    return { toon: a.toon && b.toon && !!a.glb, look: a.glb.m[2].geometry !== b.glb.m[2].geometry, tri, bad, near, jump, floor };
  });
  const s = JSON.stringify(r); expect(r.toon && r.look, s).toBe(true); expect(r.bad, s).toBe(0); expect(r.tri, s).toBeLessThan(20000); expect(r.near, s).toBeGreaterThan(.28); expect(r.jump, s).toBeLessThan(30); expect(Math.abs(r.floor), s).toBeLessThan(.025); expect(errors).toEqual([]);
  await page.route('**/toon-m.glb', (q) => q.abort()); await page.goto('/sport-lab.html');
  expect(await page.evaluate(async () => { const M = await import('/sport-3d.js'), k = M.kitOf('tennis', 'a', 0, 'm'); await M.bodyReady([k.wear]); const a = new M.Athlete(k); a.set(M.POSES.idle, 0, 0, 0, 0); return [a.toon, a.o.wear]; })).toEqual([false, 'tennis-m']);
});

test('มือจับไม้: นิ้วและฝ่ามือโอบรอบด้าม ด้ามไม่ทะลุหลังมือ', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, out = {};
    for (const s of ['badminton', 'table-tennis', 'tennis']) {
      const k = Object.assign(M.kitOf(s, 'a', 0, 'm'), s === 'tennis' && { wear: 'tennis-m' }); await M.bodyReady([k.wear]); const a = new M.Athlete(k), v = new T.Vector3(), seen = new Set(); let inside = 0; a.set(M.POSES.racket, 0, 0, 0, 0); a.root.updateMatrixWorld(true);
      const inv = a.tool.matrixWorld.clone().invert(); a.root.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.y < -.1 || v.y > 0) continue; const d = Math.hypot(v.x, v.z); if (d < .008) inside++; else if (d < .034) seen.add(Math.floor((Math.atan2(v.z, v.x) + Math.PI) / (Math.PI / 4)) % 8); } });
      out[s] = [seen.size, inside];
    } return out;
  });
  Object.entries(r).forEach(([k, v]) => { expect(v[0], k).toBeGreaterThanOrEqual(6); expect(v[1], k).toBe(0); }); expect(errors).toEqual([]);
});

test('ยกแขน: ไหล่ยกตามแขน แขนไม่จมหัว · บิดตัว: ขอบกางเกงไม่โผล่พ้นชายเสื้อ', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, out = [], v = new T.Vector3();
    for (const s of ['badminton', 'table-tennis', 'tennis', 'football']) {
      const k = Object.assign(M.kitOf(s, 'a', 0, 'm'), s === 'tennis' && { wear: 'tennis-m' }); await M.bodyReady([k.wear]); const a = new M.Athlete(k), up = a.arm.R.up;
      const each = (inv, f) => a.root.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const n = o.geometry.attributes.position.count, P = o.geometry.attributes.position; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv); f(v, P.getX(i), P.getY(i)); } });
      const pose = (p) => { a.set(M.POSES[p], 0, 0, 0, 0); a.root.updateMatrixWorld(true); };
      pose('idle'); const y0 = up.position.y; pose('over'); const lift = up.position.y - y0;
      // แขน = จุดที่ท่าพักอยู่นอก x < -.28 · หัว = จุดท่าพักสูงกว่า .68 : ในกรอบของหัว แขนต้องไม่ล้ำเข้าไปถึงหน้า/กะโหลก
      const inv = a.head.matrixWorld.clone().invert(), H = [], A = []; each(inv, (q, x, y) => { if (y > .68) H.push(q.x); else if (x < -.28) A.push(q.clone()); });
      const side = Math.min(...H), deep = A.filter((q) => q.y > .06 && q.y < .2 && Math.abs(q.z) < .06).reduce((m, q) => Math.max(m, q.x), -9) - side;
      const poke = {}; for (const p of ['foreBack', 'overBack', 'overEnd']) { pose(p); const hip = a.pel.matrixWorld.clone().invert(), hem = Array(24).fill(0), top = Array(24).fill(0), ang = (q) => Math.floor((Math.atan2(q.z, q.x) + Math.PI) / (Math.PI / 12)) % 24;
        a.root.traverse((o) => { if (!o.isSkinnedMesh || o.material.customProgramCacheKey() !== 'sport-glb-cloth') return; const P = o.geometry.attributes.position, L = o.geometry.attributes.pull; for (let i = 0; i < P.count; i++) { const y = P.getY(i), t = L.getX(i) > .015; if (Math.abs(P.getX(i)) > .25 || y > (t ? -.06 : -.044) || y < -.1) continue; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(hip); const g = t ? hem : top, j = ang(v); g[j] = Math.max(g[j], Math.hypot(v.x, v.z)); } });
        poke[p] = [hem.filter(Boolean).length, Math.max(...top.map((x, j) => x && hem[j] ? x - hem[j] : -9))]; }
      out.push([s, lift, deep, poke]);
    } return out;
  });
  r.forEach(([s, lift, deep, poke]) => { expect(lift, s + ' ไหล่ยก').toBeGreaterThan(.03); expect(deep, s + ' แขนกับหัว').toBeLessThan(0); Object.entries(poke).forEach(([p, [n, d]]) => { expect(n, s + p).toBe(24); expect(d, s + ' ' + p).toBeLessThan(-.004); }); }); expect(errors).toEqual([]);
});

test('แขนเสื้อ: ชายอยู่เหนือศอกเท่ากันสองข้าง มีผิวรับใต้ชายผ้าทุกชุด', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), H = await import('/sport-human.js'), out = {}; const K = ['football', 'badminton', 'tennis', 'table-tennis']; await M.bodyReady(K.map((k) => k + '-m'));
    for (const k of K) { const a = new M.Athlete(Object.assign(M.kitOf(k, 'a', 0, 'm'), k === 'tennis' && { wear: 'tennis-m' })), v = { cloth: [-9, -9], skin: [9, 9] }; a.set(M.POSES.idle, 0, 0, 0, 0);
      a.root.traverse((o) => { const t = o.isSkinnedMesh && { 'sport-glb-cloth': 'cloth', 'sport-glb-skin': 'skin' }[o.material.customProgramCacheKey()]; if (!t) return; const P = o.geometry.attributes.position, I = o.geometry.index.array;
        for (const i of I) { const x = Math.abs(P.getX(i)) - H.SX[0], y = P.getY(i) - .475, s = Math.sin(H.A36), c = -Math.cos(H.A36), d = x * s + y * c, h = P.getX(i) > 0 ? 0 : 1; if (d < .1 || d > .27 || Math.abs(x * c - y * s) > .07) continue; v[t][h] = t === 'cloth' ? Math.max(v[t][h], d) : Math.min(v[t][h], d); } });
      out[k] = v; }
    return out;
  });
  for (const [k, v] of Object.entries(r)) { for (const h of [0, 1]) { expect(v.cloth[h], k).toBeGreaterThan(.16); expect(v.cloth[h], k).toBeLessThan(.2); expect(v.skin[h], k).toBeLessThan(v.cloth[h] - .01); } expect(Math.abs(v.cloth[0] - v.cloth[1]), k).toBeLessThan(.006); }
  expect(errors).toEqual([]);
});
test('เนื้อแขนอยู่กึ่งกลางแกนกระดูกทั้งสองข้าง (บิดแขนแล้วไม่เป็นปุ่มที่ศอก)', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), H = await import('/sport-human.js'), b = {}, s = Math.sin(H.A36), c = -Math.cos(H.A36); let back = 0; await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')); a.set(M.POSES.idle, 0, 0, 0, 0);
    a.root.traverse((o) => { if (!o.isSkinnedMesh || o.material.customProgramCacheKey() !== 'sport-glb-skin') return; const P = o.geometry.attributes.position;
      for (const i of o.geometry.index.array) { const x = Math.abs(P.getX(i)) - H.SX[0], y = P.getY(i) - .475, t = x * s + y * c, d = y * s - x * c; if (t > .18 && t < .22 && Math.abs(d) < .04) back = Math.min(back, P.getZ(i)); if (t < .2 || t > .44 || Math.abs(d) > .08) continue; const k = (P.getX(i) > 0 ? 'L' : 'R') + Math.floor(t / .04), q = b[k] || (b[k] = [9, -9]); q[0] = Math.min(q[0], d); q[1] = Math.max(q[1], d); } });
    return { r: Object.entries(b).map(([k, q]) => [k, (q[0] + q[1]) / 2]), back };
  });
  expect(r.r.length).toBeGreaterThan(9); for (const [k, d] of r.r) expect(Math.abs(d), k).toBeLessThan(.012);
  expect(r.back, 'หลังต้นแขนไม่ยื่น').toBeLessThan(-.03); expect(r.back, 'หลังต้นแขนไม่ยื่น').toBeGreaterThan(-.058);
  expect(errors).toEqual([]);
});
test('ท่าตีไม้: ลูกในคลิปตรงหัวไม้ · ง้างตบไม้อยู่หลังหัว · โฟร์แฮนด์ขวา แบ็กแฮนด์ซ้าย · ไม้ไม่ผ่านหัว', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), { HIT } = await import('/sport-clips-ball.js'), T = M.T, v = new T.Vector3(), c = new T.Vector3(), out = [];
    for (const [s, key] of [['badminton', 'badminton'], ['tennis', 'tennis'], ['table-tennis', 'tt']]) {
      const k = M.kitOf(s, 'a', 0); await M.bodyReady([k.wear]); const a = new M.Athlete(k), at = (p) => { a.set(M.POSES[p], 0, 0, 0, 0); return a.toolHead().toArray(); }, off = {}; let near = 9;
      for (const m of Object.keys(HIT[key])) { const P = M.MOVES[m === 'net' ? 'push' : m], h = at(P.seq[P.hit][0]); off[m] = Math.hypot(...h.map((x, i) => x - HIT[key][m][i])); }
      for (const m of ['over', 'fore', 'back', 'serveLow']) { let f = M.POSES.racket; const q = f.slice(); for (const [p] of M.MOVES[m].seq) { for (let i = 1; i <= 8; i++) { q.forEach((_, j) => { q[j] = f[j] + (M.POSES[p][j] - f[j]) * i / 8; }); a.set(q, 0, 0, 0, 0); c.set(0, .06, .01).applyMatrix4(a.head.matrixWorld); for (const u of [.4, .7, 1]) near = Math.min(near, v.set(0, a.tool.userData.head * u, 0).applyMatrix4(a.tool.matrixWorld).distanceTo(c)); } f = M.POSES[p]; } }
      out.push([s, off, near, at('overBack')[2], at('fore')[0], at('back')[0]]);
    } return out;
  });
  r.forEach(([s, off, near, bz, fx, bx]) => { Object.entries(off).forEach(([m, d]) => expect(d, s + ' ' + m).toBeLessThan(s === 'tennis' ? .1 : .06)); expect(near, s + ' ไม้กับหัว').toBeGreaterThan(.2); expect(bz, s + ' ง้าง').toBeLessThan(-.25); expect(fx, s).toBeLessThan(-.4); expect(bx, s).toBeGreaterThan(.2); }); expect(errors).toEqual([]);
});

test('ตีไม้: สะโพกหมุนนำ เท้ายันอยู่กับพื้น ไม้ไม่หยุดตอนโดนลูก · เกมง้างรอลูก วงจบไม่ถูกเร่ง', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, v = new T.Vector3(), w = new T.Vector3(), out = {}; await M.bodyReady(['badminton-m']);
    for (const m of ['over', 'fore', 'back']) { const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), yaw = [], F = []; for (const [p] of M.MOVES[m].seq.slice(0, -1)) { a.set(M.POSES[p], 0, 0, 0, 0); yaw.push(M.POSES[p][25]); const f = a.leg[m === 'back' ? 'r' : 'l'].ft.getWorldPosition(new T.Vector3()); F.push([f.x, f.z]); }
      a.cur = M.POSES.racket.slice(); a.play(m); let hit = 0, sp = 0; a.onHit = () => { hit = 1; }; for (let i = 0; i < 400 && !sp; i++) { a.toolHead(v); a.step(1 / 240, 'racket'); if (hit) sp = a.toolHead(w).distanceTo(v) * 240; }
      out[m] = { turn: Math.max(...yaw) - Math.min(...yaw), slide: Math.max(...F.map((p) => Math.hypot(p[0] - F[0][0], p[1] - F[0][1]))), sp }; }
    const { Rally } = await import('/sport-play-rally.js'); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')); if (Rally) { Rally.prototype.hitIn(a, 'over', .05); let t = 0; while (a.busy && t < 3) { a.step(1 / 120 * (a.rate || 1), 'racket'); t += 1 / 120; } out.game = t; }
    return out;
  });
  for (const m of ['over', 'fore', 'back']) { expect(r[m].turn, m + ' สะโพกหมุน').toBeGreaterThan(40); expect(r[m].slide, m + ' เท้ายัน').toBeLessThan(.06); expect(r[m].sp, m + ' ความเร็วไม้').toBeGreaterThan(3); }
  expect(r.game).toBeGreaterThan(.45); expect(errors).toEqual([]);
});

test('ตีไม้: ง้างตบศอกกางข้างระดับไหล่ เก็บไม้แขนพาดลงเกือบเหยียด ข้อมือไม่หักเกินคน', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T; await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), at = (g) => g.getWorldPosition(new T.Vector3()), P = M.POSES;
    a.set(P.overUp, 0, 0, 0, 0); const q = [at(a.arm.R.up), at(a.arm.R.el), at(a.arm.R.hand)], raise = q[1].clone().sub(q[0]).normalize().y, still = q[1].clone().sub(q[0]).angleTo(q[2].sub(q[1])) * 57.3;
    a.set(P.overBack, 0, 0, 0, 0); const u = at(a.arm.R.el).sub(at(a.arm.R.up)).normalize(); a.set(P.overEnd, 0, 0, 0, 0); const s = at(a.arm.R.up), e = at(a.arm.R.el), h = at(a.arm.R.hand), bend = e.clone().sub(s).angleTo(h.sub(e)) * 57.3;
    return { raise, still, seq: M.MOVES.over.seq.map((x) => x[0]).join(), side: -u.x, up: u.y, bend, k: Object.values(P).map((p) => p.slice(28, 31)) };
  });
  expect(r.raise, 'ต้นแขนชูก่อนเหยียดศอก').toBeGreaterThan(.55); expect(r.still).toBeGreaterThan(35); expect(r.seq).toContain('overBack,overUp,over,'); expect(r.side).toBeGreaterThan(.7); expect(Math.abs(r.up)).toBeLessThan(.45); expect(r.bend).toBeLessThan(50);
  r.k.forEach(([a, b, c]) => { expect(Math.abs(a)).toBeLessThanOrEqual(80); expect(Math.abs(b)).toBeLessThanOrEqual(60); expect(Math.abs(c)).toBeLessThanOrEqual(25); }); expect(errors).toEqual([]);
});

test('เนื้อแขนตอนงอ: หลังศอกเป็นมุมกระดูก ไม่ยุบ · ท่อนแขนเรียวลงหาข้อมือ', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T; await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), v = new T.Vector3(), out = {}; let sk = null; a.root.traverse((m) => { if (m.isSkinnedMesh && !sk) sk = m; });
    const P = sk.geometry.attributes.position, I = sk.geometry.attributes.skinIndex, W = sk.geometry.attributes.skinWeight;
    for (const e of [5, 90, 125]) { const q = M.POSES.idle.slice(); q[11] = 0; q[12] = 80; q[13] = 0; q[14] = e; a.set(q, 0, 0, 0, 0); const inv = a.arm.R.up.matrixWorld.clone().invert(), h = e / 2 * Math.PI / 180, fo = a.arm.R.el.matrixWorld.clone().invert(); let far = 0, A = 0, B = 0, near = 0; const up = [9, -9], lo = [9, -9], wide = (o, z) => { o[0] = Math.min(o[0], z); o[1] = Math.max(o[1], z); };
      for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = I.getComponent(i, k); if (b === 7 || b === 8 || b === 19 || b === 40 || (b >= 30 && b < 39)) w += W.getComponent(i, k); } if (w < .9) continue; v.fromBufferAttribute(P, i); sk.applyBoneTransform(i, v); v.applyMatrix4(sk.matrixWorld); const f = v.clone().applyMatrix4(fo); v.applyMatrix4(inv); const y = v.y + .28; if (Math.abs(y * Math.cos(h) - v.z * Math.sin(h)) < .02) { far = Math.max(far, -y * Math.sin(h) - v.z * Math.cos(h)); near = Math.max(near, y * Math.sin(h) + v.z * Math.cos(h)); } if (Math.abs(y - .06) < .012) wide(up, v.z); if (Math.abs(f.y + .06) < .012) wide(lo, f.z); if (Math.abs(f.y + .08) < .012) A = Math.max(A, Math.abs(f.x)); if (Math.abs(f.y + .19) < .012) B = Math.max(B, Math.abs(f.x)); }
      out[e] = { far, A, B, near, up: up[1] - up[0], lo: lo[1] - lo[0] }; }
    return out;
  });
  expect(r[90].far, JSON.stringify(r)).toBeGreaterThan(.05); expect(r[125].far).toBeGreaterThan(.05); expect(r[125].far).toBeLessThan(.08); expect(r[5].B).toBeLessThan(r[5].A * .82); expect(r[5].up, 'ต้นแขนเหนือศอกไม่คอดกว่าท่อนแขน ' + JSON.stringify(r)).toBeGreaterThan(r[5].lo * 1.05); expect(r[90].near, 'ข้อพับไม่บุ๋มเป็นหลุม').toBeGreaterThan(.067); expect(errors).toEqual([]);
});

test('ต้นแขนยกกางข้าง: เนื้ออยู่รอบแกนแขน รักแร้ไม่ห้อย ผิวไม่เป็นสันร่อง', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), H = await import('/sport-human.js'); await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), s = Math.sin(H.A36), c = -Math.cos(H.A36), z = [0, 0]; a.set(M.POSES.idle, 0, 0, 0, 0);
    a.root.traverse((o) => { if (!o.isSkinnedMesh || o.material.customProgramCacheKey() !== 'sport-glb-skin') return; const P = o.geometry.attributes.position; for (const i of new Set(o.geometry.index.array)) { const x = Math.abs(P.getX(i)) - H.SX[0], y = P.getY(i) - .475, t = x * s + y * c; if (t < .184 || t > .21 || Math.abs(y * s - x * c) > .07) continue; z[0] = Math.min(z[0], P.getZ(i)); z[1] = Math.max(z[1], P.getZ(i)); } });
    const lift = (ab) => { const q = M.POSES.idle.slice(); q[11] = 0; q[12] = ab; q[13] = 0; a.set(q, 0, 0, 0, 0); const b = a.arm.R.up.position; let m = 0; a.spine.children.forEach((g) => { if (g.type === 'Group' && Math.abs(g.position.x - b.x) < .04 && g.position.y - b.y > m) m = g.position.y - b.y; }); return m; };
    return { z, up: lift(95), down: lift(10) };
  });
  expect(r.z[0], JSON.stringify(r)).toBeGreaterThan(-.06); expect(r.z[1]).toBeGreaterThan(.036); expect(r.up).toBeGreaterThan(.03); expect(r.down).toBeLessThan(.005); expect(errors).toEqual([]);
});

test('ต้นแขนใกล้ไหล่ไม่ลีบตอนง้างตบ แขนเสื้อแนบแขนทุกจังหวะ · ชายแขนเสื้อไม่กระดก ไหล่ไม่คอดตอนเหยียดสุด', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, H = await import('/sport-human.js'); await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), s = new T.Vector3(), e = new T.Vector3(), h = new T.Vector3(), v = new T.Vector3(); let o; a.root.traverse((m) => { if (m.isSkinnedMesh && m.material.customProgramCacheKey() === 'sport-glb-cloth' && !o) o = m; });
    const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, wide = (pose, at) => { a.set(pose, 0, 0, 0, 0); a.root.updateMatrixWorld(true); o.skeleton.update(); a.arm.R.up.getWorldPosition(s); a.arm.R.el.getWorldPosition(e); a.arm.R.hand.getWorldPosition(h); const u = e.clone().sub(s).normalize(), w = u.clone().cross(h.sub(e)).normalize().cross(u), q = [9, -9]; for (let i = 0; i < P.count; i++) { let m = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) >= 30 && I.getComponent(i, k) < 36) m += W.getComponent(i, k); if (m < .6) continue; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).sub(s); if (Math.abs(v.dot(u) - (at || .13)) > .015) continue; const d = v.dot(w); q[0] = Math.min(q[0], d); q[1] = Math.max(q[1], d); } return at ? q[1] : q[1] - q[0]; };
    let hem = 0; for (let i = 0; i < P.count; i++) { const x = -P.getX(i) - H.SX[0], y = P.getY(i) - .475, t = x * Math.sin(H.A36) - y * Math.cos(H.A36), d = y * Math.sin(H.A36) + x * Math.cos(H.A36), z = P.getZ(i); if (t > .165 && t < .2 && z > .02 && Math.abs(d) < z) hem = Math.max(hem, Math.hypot(d, z)); }
    const mouth = (pose) => { a.set(pose, 0, 0, 0, 0); a.root.updateMatrixWorld(true); o.skeleton.update(); a.arm.R.up.getWorldPosition(s); a.arm.R.el.getWorldPosition(e); const u = e.clone().sub(s).normalize(); let m = 0; for (let i = 0; i < P.count; i++) { const x = -P.getX(i) - H.SX[0], y = P.getY(i) - .475, t = x * Math.sin(H.A36) - y * Math.cos(H.A36), d = y * Math.sin(H.A36) + x * Math.cos(H.A36); if (P.getX(i) > 0 || t < .14 || t > .19 || d < .01 || d > .1) continue; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).sub(s); m = Math.max(m, v.addScaledVector(u, -v.dot(u)).length()); } return m; };
    return { mouth: Math.max(...['overBack', 'overUp', 'over', 'overEnd'].map((k) => mouth(M.POSES[k]))), up: wide(M.POSES.overBack), idle: wide(M.POSES.idle), hem, step: wide(M.POSES.over, .17) - wide(M.POSES.over, .1) };
  });
  expect(r.up / r.idle, JSON.stringify(r)).toBeGreaterThan(.88); expect(r.up, JSON.stringify(r)).toBeGreaterThan(.12); expect(r.hem, JSON.stringify(r)).toBeLessThan(.066); expect(r.step, JSON.stringify(r)).toBeLessThan(.035); expect(r.mouth, 'แขนเสื้อแนบแขนตอนยก ' + JSON.stringify(r)).toBeLessThan(.071); expect(errors).toEqual([]);
});

test('ชูแขน: เสื้อเหนือไหล่ไม่ยุบเว้าและขอบไม่เป็นคลื่นทั้งสองแขน แขนลงแล้วรูปเดิม · ผิวใต้เสื้อไม่พอง', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, out = [], wave = []; await M.bodyReady(['badminton-m', 'tennis-m']);
    for (const kit of ['badminton', 'tennis']) {
      const a = new M.Athlete(Object.assign(M.kitOf(kit, 'a', 0, 'm'), kit === 'tennis' && { wear: 'tennis-m' })), c = M.POSES.idle.slice(), s = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3(), v = new T.Vector3(); [166, 44, 38, 6].forEach((x, k) => { c[7 + k] = c[11 + k] = x; });
      const ms = []; a.root.traverse((m) => { if (m.isSkinnedMesh && m.userData.lod && m.material.customProgramCacheKey() === 'sport-glb-cloth') ms.push(m); }); const o = ms[0]; a.set(c, 0, 0, 0, 0); o.skeleton.update();
      [['L', 1], ['R', -1]].forEach(([k, l]) => { // ขอบบนของแขนเทียบเส้นตรงจากบ่าถึงกล้ามหน้าแขน (ม.)
        a.arm[k].up.getWorldPosition(s); a.arm[k].el.getWorldPosition(u).sub(s).normalize(); w.set(-l, .4, 0); w.addScaledVector(u, -w.dot(u)).normalize(); const top = {}, P = o.geometry.attributes.position;
        for (const i of new Set(o.geometry.index.array)) { if (P.getX(i) * l < .06) continue; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).sub(s); const q = Math.round(v.dot(u) / .02), h = v.dot(w); if (q >= -2 && q <= 8 && h < .09 && Math.abs(v.addScaledVector(w, -h).addScaledVector(u, -v.dot(u)).length()) < .05) top[q] = Math.max(top[q] === undefined ? -1 : top[q], h); }
        out.push(Math.max(...[1, 2, 3, 4, 5].map((q) => top[-2] + (top[8] - top[-2]) * (q + 2) / 10 - top[q])));
        const V = [], ix = o.geometry.index.array, line = Array(61).fill(-1); for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).sub(s); V.push([v.dot(u), v.dot(w), P.getX(i) * l]); }
        for (let t = 0; t < ix.length; t++) { const A = V[ix[t]], B = V[ix[t % 3 === 2 ? t - 2 : t + 1]]; if (A[2] < .06 || B[2] < .06) continue; for (let q = 0; q < 61; q++) { const x = -.02 + q * .003; if ((A[0] - x) * (B[0] - x) > 0 || A[0] === B[0]) continue; const y = A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0]); if (y < .12) line[q] = Math.max(line[q], y); } }
        let e = 0; for (let q = 5; q <= 45; q++) e += Math.abs(line[q - 5] + line[q + 5] - 2 * line[q]) / 41; wave.push(e); }); // ความหยักเฉลี่ยของเส้นขอบ (ม.)
      const near = o.userData.lod.hi, lo = o.userData.lod.lo, size = (g, k) => { const d = g.morphAttributes.position[k].array; let m = 0; for (let i = 0; i < d.length; i += 3) m = Math.max(m, Math.hypot(d[i], d[i + 1], d[i + 2])); return m; }; if (near.morphAttributes.position) [0, 1].forEach((k) => { out.lo = Math.max(out.lo || 0, size(lo, k) - size(near, k), size(lo, k) ? 0 : 1); }); // แบบไกลขยับไม่เกินแบบใกล้
      a.set(M.POSES.idle, 0, 0, 0, 0); out.idle = Math.max(out.idle || 0, ...(a.glb.puff || [0])); let far = 0; a.root.traverse((m) => { if (m.isSkinnedMesh && m.userData.lod && m.material.customProgramCacheKey() === 'sport-glb-skin') (m.userData.lod.lo.morphAttributes.position || []).forEach((q) => q.array.forEach((x) => { far = Math.max(far, Math.abs(x)); })); }); out.far = Math.max(out.far || 0, far);
    } return { wave, sag: out.slice(), idle: out.idle, lo: out.lo, far: out.far };
  });
  expect(Math.max(...r.sag), JSON.stringify(r)).toBeLessThan(.045); expect(r.lo, JSON.stringify(r)).toBeLessThan(.012); expect(Math.max(...r.wave), JSON.stringify(r)).toBeLessThan(.0025); expect(r.idle).toBe(0); expect(r.far).toBe(0); expect(errors).toEqual([]);
});

test('รอยต่อแขนกับอก: รักแร้ยกตามแขน และมองเข้าแขนเสื้อไม่เห็นปลายแขนขาด', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, H = await import('/sport-human.js'); await M.bodyReady(['badminton-m']); const a = new M.Athlete(M.kitOf('badminton', 'a', 0, 'm')), s = Math.sin(H.A36), c = -Math.cos(H.A36), v = new T.Vector3(); let shirt, near = [], deep = 1;
    a.root.traverse((o) => { if (!o.isSkinnedMesh) return; const k = o.material.customProgramCacheKey(), P = o.geometry.attributes.position; if (k === 'sport-glb-cloth' && !shirt) { shirt = o; for (let i = 0; i < P.count; i++) if (P.getX(i) < 0 && Math.hypot(-P.getX(i) - .185, P.getY(i) - .315, P.getZ(i)) < .04) near.push(i); } if (k === 'sport-glb-skin') for (const i of new Set(o.geometry.index.array)) { const x = -P.getX(i) - H.SX[0], y = P.getY(i) - .475, t = x * s + y * c, w = y * s - x * c; if (w > 0 && w < .08 && t > .05) deep = Math.min(deep, t); } });
    const pit = (ab) => { const q = M.POSES.idle.slice(); q[11] = 0; q[12] = ab; q[13] = 0; a.set(q, 0, 0, 0, 0); a.root.updateMatrixWorld(true); shirt.skeleton.update(); let y = 0; near.forEach((i) => { y += a.spine.worldToLocal(shirt.localToWorld(shirt.getVertexPosition(i, v))).y / near.length; }); return y; };
    return { n: near.length, up: pit(100) - pit(10), deep };
  });
  expect(r.n, JSON.stringify(r)).toBeGreaterThan(3); expect(r.up, JSON.stringify(r)).toBeGreaterThan(.059); expect(r.deep, JSON.stringify(r)).toBeLessThan(.13); expect(errors).toEqual([]);
});

test('ผิวไหล่กับคอไม่แยกและน้ำหนักกระดูกต่อเนื่อง (เนื้อไม่พับตอนยกแขน)', async ({ page }) => {
  const errors = await prepare(page); await lab(page);
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'); await M.bodyReady(['tennis-m']); const a = new M.Athlete(Object.assign(M.kitOf('tennis', 'a', 0, 'm'), { wear: 'tennis-m' })), out = [];
    a.root.traverse((o) => { if (!o.isSkinnedMesh || !/skin|cloth/.test(o.material.customProgramCacheKey())) return; const g = o.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, m = {}; if (P.count < 6000 && /skin/.test(o.material.customProgramCacheKey())) return; let gap = 0, jump = 0;
      const w = (i) => { const u = {}; for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k); u[b] = (u[b] || 0) + sw.getComponent(i, k); } return u; }, diff = (i, j) => { const A = w(i), B = w(j); let d = 0; new Set([...Object.keys(A), ...Object.keys(B)]).forEach((b) => { d += Math.abs((A[b] || 0) - (B[b] || 0)) / 2; }); return d; }, near = (i) => Math.hypot(Math.abs(P.getX(i)) - .2, P.getY(i) - .39, P.getZ(i) * .7) < .15;
      for (let i = 0; i < P.count; i++) { if (!near(i)) continue; const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e5)).join(); if (k in m) gap = Math.max(gap, diff(i, m[k])); else m[k] = i; }
      const I = g.index.array; for (let t = 0; t < I.length; t++) { const i = I[t], j = I[t % 3 === 2 ? t - 2 : t + 1]; if (!near(i) || !near(j)) continue; const d = Math.hypot(P.getX(i) - P.getX(j), P.getY(i) - P.getY(j), P.getZ(i) - P.getZ(j)); if (d > .004) jump = Math.max(jump, diff(i, j) / d); }
      out.push({ k: o.material.customProgramCacheKey(), n: P.count, gap: +gap.toFixed(3), jump: +jump.toFixed(1) }); });
    return out;
  });
  expect(r.length).toBeGreaterThan(1); r.forEach((q) => { expect(q.gap, JSON.stringify(r)).toBeLessThan(.02); expect(q.jump, JSON.stringify(r)).toBeLessThan(/skin/.test(q.k) ? 37 : 48); }); expect(errors).toEqual([]);
});

test('หมุนตัว: หัวหันนำ อกตาม สะโพกตามหลังสุด ไม่หันทันที · ตีอยู่หันทันจังหวะ · กอดรัดหันพร้อมกัน', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const r = await page.evaluate(async () => {
    const M = await import('/sport-3d.js'), T = M.T, q = new T.Quaternion(), f = (g) => { const v = new T.Vector3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(q)); return Math.atan2(v.x, v.z) * 180 / Math.PI; };
    await M.bodyReady(); const make = () => { const a = new M.Athlete(M.kitOf('boxing', 'a')); a.x = a.z = 0; a.yaw = 0; for (let i = 0; i < 30; i++) a.step(1 / 60, 'idle'); return a; }, at = (a) => { const s = f(a.root); return [s, f(a.spine), f(a.head)]; };
    const a = make(), b0 = at(a); a.yaw = 120; const L = []; for (let i = 0; i < 60; i++) { a.step(1 / 60, 'idle'); L.push(at(a).map((v, k) => v - b0[k])); }
    const h = make(); h.yaw = 120; h.play('jab'); for (let i = 0; i < 9; i++) h.step(1 / 60, 'idle'); const g = make(); g.tw = {}; g.yaw = 120; g.step(1 / 60, 'idle'); const slow = make(); slow.yaw = 120; let max = 0; for (let i = 0; i < 40; i++) { slow.step(1 / 15, 'idle'); max = Math.max(max, ...at(slow)); }
    return { first: L[0], mid: L[7], end: L[59], hit: f(h.root), tw: f(g.root), max };
  });
  expect(r.first[0]).toBeLessThan(15); expect(r.mid[1]).toBeGreaterThan(r.mid[0] + 8); expect(r.mid[2]).toBeGreaterThan(r.mid[1] + 8);
  r.end.forEach((v) => expect(Math.abs(v - 120)).toBeLessThan(4)); expect(Math.abs(r.hit - 120)).toBeLessThan(6); expect(Math.abs(r.tw - 120)).toBeLessThan(.1); expect(r.max).toBeLessThan(126); expect(errors).toEqual([]);
});

test('จอเกม: ระดับ หยุดพัก ปุ่มย้อนกลับปิดเกม ผลถูกบันทึก', async ({ page }) => {
  const errors = await prepare(page); await noDraw(page); await page.goto('/sports.html#football'); await expect(page.locator('.sp-big')).toBeVisible({ timeout: 25000 });
  await page.locator('#playBtn').click(); await expect(page.locator('#gTitle')).toHaveText('ฟุตบอล'); await page.locator('[data-lv="2"]').click(); await page.locator('#gGo').click(); await expect(page.locator('.pl-score')).toBeVisible(); await expect(page.locator('#gPanel')).toBeHidden();
  // ยิงด้วยการกดค้างแล้วปล่อยจริง
  await page.mouse.move(720, 300); await page.mouse.down(); await expect(page.locator('.pl-meter')).toBeVisible(); await page.waitForTimeout(350); await page.mouse.up(); await expect(page.locator('.pl-call.on')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape'); await expect(page.locator('#gTitle')).toHaveText('หยุดพัก'); await page.locator('#gMute').click(); expect(await page.evaluate(() => localStorage.getItem('tanot:sports:mute'))).toBe('1'); await page.keyboard.press('Escape'); await expect(page.locator('#gPanel')).toBeHidden();
  await page.goBack(); await expect(page.locator('#game')).toBeHidden(); await expect(page).toHaveURL(/#football$/); await expect(page.locator('.sp-big')).toBeVisible({ timeout: 25000 }); expect(await page.evaluate(() => document.getElementById('sportsRoot').inert)).toBe(false);
  await page.evaluate(() => { saveGame('football', { win: true, line: '3 – 1' }, 2); saveGame('football', { win: false, line: '1 – 2' }, 0); }); expect(await store(page, 'tanot:sports:best')).toMatchObject({ football: { n: 2, w: 1, line: '3 – 1', lv: 0 } });
  const xp = await page.evaluate(() => LearnCore.today ? JSON.stringify(localStorage) : JSON.stringify(localStorage)); expect(xp).toContain('sports'); expect(errors).toEqual([]);
});

test('คีย์บอร์ดและนิ้ว: มวยกดปุ่ม J · แบดมินตันปัดเสิร์ฟบนมือถือ', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(), errors = await prepare(page); await noDraw(page);
  await page.goto('/sports.html#badminton/play'); await page.locator('#gGo').tap(); await expect(page.locator('#hud')).toHaveAttribute('data-tip', 'serve'); await expect(page.locator('.pl-tip')).toBeHidden(); await page.waitForTimeout(1200);
  const cd = await c.newCDPSession(page), T = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await expect(async () => { await T('touchStart', 200, 560); await T('touchMove', 196, 500); await T('touchMove', 192, 430); await T('touchEnd'); await expect(page.locator('#hud')).not.toHaveAttribute('data-tip', 'serve', { timeout: 700 }); }).toPass({ timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/sports.html#boxing/play'); await page.reload(); await page.locator('#gGo').tap(); await expect(page.locator('.pl-btns [data-act="punch"]')).toBeVisible({ timeout: 25000 });
  const boxes = await page.locator('.pl-btns .btn').evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, e.dataset.act]; })); expect(boxes.map((b) => b[4])).toEqual(['punch', 'guard', 'slip', 'power']);
  for (const a of boxes) { expect(a[0] >= 0 && a[2] <= 390 && a[3] <= 780 && a[2] - a[0] >= 44 && a[3] - a[1] >= 44, a[4]).toBe(true); for (const b of boxes) if (a !== b) expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], a[4] + '×' + b[4]).toBe(false); }
  await expect(async () => { await page.keyboard.press('KeyJ'); await expect(page.locator('.bx-side.a')).not.toHaveAttribute('style', /--s: ?1(;|$)/, { timeout: 700 }); }).toPass({ timeout: 15000 }); expect(errors).toEqual([]); await c.close();
});

// เกมในหน้าเปล่า เดินเวลาเองทีละเฟรม: fn(G, step, log)
const lab2 = async (page, sport, level, fn, reduce) => { await lab(page); return page.evaluate(async ([sport, level, src, reduce]) => {
  const M = await import('/sport-3d.js'), K = await import('/sport-play.js'), log = []; await M.bodyReady([M.kitOf(sport, 'a').wear]); const st = new M.Stage(document.getElementById('c'));
  const G = await K.createGame(st, document.getElementById('r'), sport, { lang: 'en', level, reduce, sound(k) { log.push(k); }, end() {} }), call = G.call.bind(G), pop = G.pop.bind(G); G.call = (a, e, k, d) => { log.push(e); call(a, e, k, d); }; G.pop = (v, s, k, big) => { log.push(s); pop(v, s, k, big); };
  const step = (ok, max) => { for (let i = 0; i < (max || 3000); i++) { if (ok && ok()) return true; G.frame(1 / 120); } return !ok; }; return (0, eval)('(' + src + ')')(G, step, log); }, [sport, level, fn.toString(), !!reduce]); };

test('แบดมินตัน: เป๊ะเพิ่มเกจ พลาดไม่เพิ่ม · ไม้ตายใช้แล้วเกจหมด · กันได้ทั้งสองฝ่าย', async ({ page }) => {
  const errors = await prepare(page), r = await lab2(page, 'badminton', 1, (G, step, log) => {
    const D = G.duel, R = Math.random, o = {}, btn = () => document.querySelector('.pl-btns [data-act="power"]');
    // ลูกจากคู่แข่งมาหาเรา แล้วตีห่างจากจังหวะจริง d วินาที
    const feed = (d, sup) => { G.sh = null; G.ph = 'play'; G.jobs = []; Object.assign(G.me, { x: 0, z: 3.6, goal: null }); G.ball.position.set(0, 1.6, -3); G.launch(G.ai, [0, 1.6, -3], [.4, 0, 5], 'clear', false, sup && { sup: true, T: .8 }); const s = G.sh; step(() => G.t >= s.c.t + Math.min(d, 0) - .001); if (d > 0) step(() => G.t >= s.c.t + d - .001); G.ts = s.c.t + d; log.length = 0; G.swipe(0, -.33); step(() => s.used, 60); return s; };
    o.btn0 = !!btn(); feed(-.25); o.miss = D.g[0]; feed(.13); o.good = D.g[0]; feed(0); o.one = D.g[0]; o.word = log.includes('Perfect!'); feed(.03); feed(-.03); o.three = D.g[0]; feed(0); o.four = D.g[0]; o.btn = !!btn(); o.now = document.querySelector('.pl-pow > div').getAttribute('aria-valuenow');
    G.press('power', true); o.arm = D.arm; Math.random = () => .01; feed(0); o.sup = G.sh.sup && G.sh.by === G.me && G.sh.good; o.after = D.g[0]; o.gone = !btn(); const mine = G.sh; G.ai.x = mine.c.x; G.ai.z = mine.c.z; step(() => G.sh !== mine || mine.dead, 400); o.aiBlock = log.includes('Rival returns the power shot'); Math.random = R;
    // จังหวะไม่ดี: เสียเกจ ได้ลูกธรรมดา
    D.g[0] = 99; G.gain(0, 5); G.press('power', true); feed(.16); o.waste = [D.g[0], !!G.sh.sup, D.arm];
    // คู่แข่งใช้ไม้ตาย: เห็นวงแดงก่อน ลูกตกในระยะที่วิ่งถึง
    D.g[1] = 100; G.sh = null; G.ph = 'play'; G.jobs = []; Object.assign(G.ai, { x: 0, z: -3.6, goal: null }); Math.random = () => .3; G.launch(G.me, [0, 1.6, 3], [.3, 0, -5], 'clear', false); Math.random = R; const s = G.sh; o.chg = s.chg; o.red = step(() => /danger big/.test(G.$cue.className) && !G.$cue.hidden, 400); o.rival = step(() => G.sh !== s && G.sh.sup && G.sh.by === G.ai, 600); o.g1 = D.g[1]; const q = G.sh; o.reach = step(() => G.t >= q.c.t, 600) && G.reach(G.me, q.c); G.ts = q.c.t; G.swipe(0, -.33); step(() => q.used, 60); o.blocked = log.includes('Blocked') && G.sh.by === G.me && !G.sh.net;
    feed(-.17, true); o.late = G.sh.net && log.includes('Too strong'); return o;
  });
  expect(r).toMatchObject({ btn0: false, miss: 0, word: true, btn: true, now: '100', four: 100, arm: true, sup: true, after: 0, gone: true, aiBlock: true, waste: [0, false, false], chg: true, red: true, rival: true, g1: 0, reach: true, blocked: true, late: true });
  expect(r.good).toBeLessThan(10); expect(r.one).toBeGreaterThan(r.good + 15); expect(r.three).toBeLessThan(100); expect(errors).toEqual([]);
});

test('มวย: จำหมัดที่กดซ้อน คอมโบเติมเกจ การ์ดเป๊ะ หมัดเด็ด กันได้ทั้งสองฝ่าย', async ({ page }) => {
  const errors = await prepare(page), r = await lab2(page, 'boxing', 1, (G, step, log) => {
    const D = G.duel, me = G.me, ai = G.ai, o = {}, R = Math.random; G.brain = () => {}; step(() => G.ph === 'fight');
    const near = () => { step(null, 200); [me, ai].forEach((f) => Object.assign(f, { act: null, stun: 0, slip: 0, grd: false, hp: 100, st: 100, ctr: 0, open: 0, fr: 0, cb: 0 })); G.buf = null; me.x = -.4; ai.x = .4; log.length = 0; }, land = (f) => step(() => !f.act || f.onHit === null, 200), hit = (f, m) => { G.go(f, m); const t = f.hitTime(m[0]); const t0 = G.t; step(() => G.t > t0 + t + .05, 400); }, fin = () => { D.g[0] = 100; G.press('power', true); }; void land;
    const btn = document.querySelector('.pl-btns [data-act="power"]'), pos = () => [...document.querySelectorAll('.pl-btns .btn')].map((e) => { const b = e.getBoundingClientRect(); return [e.dataset.act, b.left, b.top].join(); }).join('|'), p0 = pos(); o.lock = btn.getAttribute('aria-disabled'); G.press('power', true); o.no = !me.act;
    Math.random = () => .99; near(); G.press('jab', true); step(null, 6); G.press('cross', true); o.buf = me.act[0] + '>' + (G.buf && G.buf.m[0]); o.chain = step(() => me.act && me.act[0] === 'cross', 200); step(() => log.includes('Combo ×2'), 200); o.combo = log.includes('Combo ×2'); o.gain = D.g[0]; o.hits = G.r.hits[0]; near(); me.stun = G.t + .3; G.press('jab', true); step(null, 60); o.stun = !!me.act || !!G.buf;
    D.g[0] = 95; G.gain(0, 20); o.open = [btn.getAttribute('aria-disabled'), pos() === p0]; near(); fin(); o.spent = D.g[0]; o.wind = me.act[0]; step(() => log.includes('Flush!'), 300); o.fin = 100 - ai.hp; o.still = pos() === p0;
    // คู่แข่งการ์ดธรรมดา / การ์ดเป๊ะ
    near(); Math.random = () => .3; fin(); step(() => ai.hp < 100, 300); o.aiGuard = 100 - ai.hp; near(); Math.random = () => .01; fin(); step(() => log.includes('Perfect guard!'), 300); o.aiPerfect = [ai.hp, log.includes('Perfect guard!')]; Math.random = () => .99;
    // เรา: การ์ดเป๊ะ การ์ดค้าง หลบ และกดรัว
    const F = [...'x']; void F; const rival = (lead, act) => { near(); D.g[0] = 0; D.g[1] = 100; const M = G.finisher; G.go(ai, M); const t0 = G.t, T = ai.hitTime(M[0]); step(() => G.t > t0 + T - lead, 400); act(); step(() => G.t > t0 + T + .05, 400); const h = 100 - me.hp, g = D.g[0], c = me.ctr > G.t; G.press('guard', false); return [+h.toFixed(1), g, c]; };
    o.pg = rival(.1, () => G.press('guard', true)); step(null, 60); o.hg = rival(.4, () => G.press('guard', true)); step(null, 60); o.sl = rival(.1, () => G.press('slip', true)); o.none = rival(.1, () => {}); step(null, 60); o.mash = rival(.12, () => { G.press('guard', true); G.press('guard', false); G.press('guard', true); }); o.g1 = D.g[1]; Math.random = R; return o;
  });
  expect(r).toMatchObject({ lock: 'true', no: true, buf: 'jab>cross', chain: true, combo: true, hits: 2, stun: false, open: ['false', true], spent: 0, wind: 'finish', still: true, aiPerfect: [100, true], pg: [0, 18, true], sl: [0, 12, true], g1: 0 });
  expect(r.gain).toBeGreaterThan(10); expect(r.fin).toBeGreaterThan(20); expect(r.aiGuard).toBeGreaterThan(5); expect(r.aiGuard).toBeLessThan(r.fin * .7); expect(r.hg[0]).toBeGreaterThan(5); expect(r.hg[0]).toBeLessThan(r.none[0] * .7); expect(r.mash[0]).toBeGreaterThan(5); expect(errors).toEqual([]);
});

test('เทนนิส: วงเส้นทึบไม่ออก · จอยวิ่ง กดค้างแล้วจอยเล็ง แตะ = เล็งให้ · ตีเองไม่มีวงจังหวะ · ปล่อยปุ่มตอนพักไม่ค้าง', async ({ page }) => {
  const errors = await prepare(page), r = await lab2(page, 'tennis', 1, (G, step) => {
    const o = {}, near = (a, b) => Math.abs(a - b) < .05; step(() => G.ph === 'serve' && !G.me.goal); // เสิร์ฟ: ค้าง เล็ง ปล่อย
    const x0 = G.me.x; G.press('T', true); G.stick.x = -.4; step(null, 90); o.serveStill = near(G.me.x, x0); o.serveSafe = G.safe(G.spread()) && G.hoop.visible; const at = { ...G.aim }, rr = G.spread(); G.paused = true; G.act('T', false); G.paused = false; o.go = [G.hold, G.go]; o.served = step(() => G.sh, 200); o.inRing = Math.hypot(G.sh.to.x - at.x, G.sh.to.z - at.z) <= rr + .01; o.serveIn = G.sh.in;
    const feed = () => { G.jobs = []; G.clear(); G.stick.x = G.stick.y = 0; Object.assign(G.me, { x: 0, z: 12, vx: 0, vz: 0, goal: null, dive: 0, fast: 0 }); Object.assign(G.ai, { x: 1, z: -11, tg: null, goal: null }); G.ph = 'play'; G.aiTurn = () => {}; G.sh = { segs: [{ p: [1, 1, -11], v: [0, 0, 0], t0: G.t }] }; G.strike(G.ai, { x: 1.4, z: 8.5 }, 1.2, 'drive'); };
    feed(); G.stick.x = -1; step(null, 60); o.ran = G.me.x < -1; o.free = G.hoop.visible;
    feed(); step(null, 6); G.press('S', true); step(null, 40); G.stick.x = -.6; G.stick.y = .2; const x1 = G.me.x; step(null, 40); o.aimed = G.aim.x < -1.5 && G.aim.z > -8; o.auto = G.me.x > x1 - .3; o.cue = !G.$cue.hidden; o.hit = step(() => G.sh.by === G.me, 300); o.kind = G.sh.kind; o.off = [G.shot, G.hold];
    let out = 0, sure = 0; for (let i = 0; i < 300; i++) { feed(); G.shot = 'T'; G.pow = Math.random(); G.aim = { x: (Math.random() - .5) * 8.4, z: -5 - Math.random() * 7 }; const q = G.safe(G.spread()), to = G.land(G.spread()); G.strike(G.me, to, 1, 'drive'); if (q) { sure++; if (!G.sh.in) out++; } } o.sure = sure > 40; o.out = out;
    const tap = []; for (const id of ['T', 'S', 'O']) { feed(); G.press(id, true); G.press(id, false); step(null, 60); tap.push(G.safe(G.spread()) && G.aim.x < 0 && G.hold === null && G.shot === id); } o.tap = tap; return o;
  });
  expect(r).toEqual({ serveStill: true, serveSafe: true, go: [null, 1], served: true, inRing: true, serveIn: true, ran: true, free: false, aimed: true, auto: true, cue: false, hit: true, kind: 'slice', off: [null, null], sure: true, out: 0, tap: [true, true, true] }); expect(errors).toEqual([]);
});

test('เทนนิส: กดค้างแล้วระบบไม่วิ่งให้ · ลูกแรงที่มุมคู่แข่งรับไม่ทัน ลูกตรงตัวรับได้', async ({ page }) => {
  const errors = await prepare(page), r = await lab2(page, 'tennis', 1, (G, step) => {
    const o = {}, ai = G.aiTurn, won = []; G.point = (w) => { won.push(w); G.ph = 'dead'; }; step(() => G.ph === 'serve' && !G.me.goal);
    const feed = (me, x) => { G.jobs = []; G.clear(); won.length = 0; G.stick.x = G.stick.y = 0; Object.assign(G.me, { x: me, z: 12, vx: 0, vz: 0, goal: null, dive: 0, fast: 0 }); Object.assign(G.ai, { x: 2, z: -12, vx: 0, vz: 0, tg: null, goal: null }); G.ph = 'play'; G.aiTurn = () => {}; G.sh = { segs: [{ p: [1, 1, -11], v: [0, 0, 0], t0: G.t }] }; G.strike(G.ai, { x, z: 8.5 }, 1.2, 'drive'); };
    feed(-2.5, 2); G.press('T', true); step(() => won.length, 400); o.far = [Math.hypot(G.me.x + 2.5, G.me.z - 12) < .9, won[0]];
    feed(0, 1.2); G.press('T', true); o.near = step(() => G.sh.by === G.me, 300);
    const R = Math.random; Math.random = () => .5; const hit = (x, z, pow, D, kind) => { feed(0, 0); G.aiTurn = ai; G.hits = 2; G.pow = pow; G.sh.by = G.ai; G.strike(G.me, { x, z }, D, kind); G.pow = 0; const b = G.sh; step(() => G.sh !== b || won.length, 400); return won.length ? won[0] : 'back'; };
    o.corner = hit(-3.5, -9, 1, .84, 'heavy'); o.body = hit(1.5, -8, 0, 1.2, 'drive'); Math.random = R; return o;
  });
  expect(r).toEqual({ far: [true, 1], near: true, corner: 0, body: 'back' }); expect(errors).toEqual([]);
});

test('เทนนิส: ปุ่มตี 3 ปุ่มกดด้วยนิ้วพร้อมจอยได้ ไม่ทับกัน และไม่บังป้ายคะแนน', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), page = await c.newPage(), errors = await prepare(page); await noDraw(page); await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace('  frame(dt) {', '  frame(dt) { window.__g = this;') }); });
  await page.goto('/sports.html#tennis/play'); await page.locator('#gGo').tap(); await expect(page.locator('.tn .pl-btns .btn')).toHaveCount(3); await expect(page.locator('#hud')).toHaveAttribute('data-tip', 'serve'); await expect(page.locator('.pl-tip')).toBeHidden(); await expect(page.locator('.pl-pad')).not.toHaveAttribute('hidden');
  for (const [width, height] of [[390, 780], [360, 640], [780, 360]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); const n = await page.locator('.pl-btns .btn, #gPause, #gSay, .pl-score').evaluateAll((x) => x.map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, e.dataset.act || e.id || 'score']; })); expect(n.length).toBe(6);
    n.forEach((a, i) => { expect(a[0], a[4]).toBeGreaterThanOrEqual(0); expect(a[3], a[4]).toBeLessThanOrEqual(height); if (a[4] !== 'score') expect(Math.min(a[2] - a[0], a[3] - a[1]), a[4]).toBeGreaterThanOrEqual(44); n.slice(i + 1).forEach((b) => expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], a[4] + '/' + b[4]).toBe(false)); }); }
  await page.setViewportSize({ width: 390, height: 780 }); await page.waitForFunction(() => window.__g && window.__g.ph === 'serve' && !window.__g.me.goal); const b = await page.locator('[data-act="T"]').boundingBox(), d = await c.newCDPSession(page), P = (id, x, y) => ({ id, x, y }), T = (type, touchPoints) => d.send('Input.dispatchTouchEvent', { type, touchPoints }), B = P(1, b.x + b.width / 2, b.y + b.height / 2);
  await T('touchStart', [B]); await T('touchStart', [B, P(2, 90, 690)]); await T('touchMove', [B, P(2, 70, 690)]); await page.waitForFunction(() => { const G = window.__g; return G.held() && G.stick.x < -.3 && G.aim.x < -2.4; }); await T('touchEnd', [B]); await page.waitForFunction(() => window.__g.sh || window.__g.toss); await T('touchEnd', []); expect(errors).toEqual([]); await c.close();
});

test('หยุดภาพสั้นๆ แล้วเวลาเดินต่อ อินพุตไม่หาย · ลดการเคลื่อนไหวไม่สั่น · กีฬาอื่นไม่มีเกจ', async ({ page }) => {
  const errors = await prepare(page), run = (reduce) => lab2(page, 'boxing', 1, (G, step) => {
    const o = {}; G.brain = () => {}; step(() => G.ph === 'fight'); step(null, 60); const kids = G.w.children.length, v = G.ai.headTop(); G.stage.shake = 0; G.impact(3, v, 'ok'); o.shake = G.stage.shake; o.fx = G.duel.fxm.visible; const t = G.t; for (let i = 0; i < 6; i++) G.frame(1 / 60); o.held = G.t - t; G.impact(1, v, 'bad'); o.same = G.w.children.length === kids; G.duel.stop = 0; G.press('jab', true); o.act = !!G.me.act; const t1 = G.t; for (let i = 0; i < 30; i++) G.frame(1 / 60); o.ran = G.t - t1; o.off = !G.duel.fxm.visible; G.slow(.2, .4); const t2 = G.t; for (let i = 0; i < 12; i++) G.frame(1 / 60); o.slow = G.t - t2; return o; }, reduce);
  const a = await run(false), b = await run(true); expect(a.held).toBeLessThan(.02); expect(a.ran).toBeGreaterThan(.44); expect(a.slow).toBeGreaterThan(.07); expect(a.slow).toBeLessThan(.09); expect(a.shake).toBeGreaterThan(.05); expect(a).toMatchObject({ fx: true, act: true, same: true, off: true }); expect(b).toMatchObject({ shake: 0, fx: false, act: true });
  for (const s of ['tennis', 'table-tennis', 'muay-thai', 'taekwondo', 'swimming']) expect(await lab2(page, s, 1, (G, step) => { step(null, 200); return [G.duel, document.querySelectorAll('.pl-pow,[data-act="power"]').length, document.getElementById('r').classList.contains('pow')]; }), s).toEqual([null, 0, false]);
  expect(errors).toEqual([]);
});

/** รอจน animation ของปุ่มเกมจบจริง (เครื่องหนักวาดช้ากว่าเวลาที่กำหนด) ก่อนวัดขนาดหรือตำแหน่ง · ปุ่มไม้ตายเด้งจาก scale .5 */
const settled = (page) => page.waitForFunction(() => document.getAnimations().filter((a) => a.effect.target.closest('.pl-btns')).every((a) => a.playState === 'finished' || a.effect.getTiming().iterations === Infinity));

test('ปุ่มไม้ตายและเกจไม่ทับปุ่มอื่น หยุดพัก หรือลำโพง ทั้งแนวตั้งและแนวนอน', async ({ page }) => {
  const errors = await prepare(page); await noDraw(page); await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace('  frame(dt) {', '  frame(dt) { window.__g = this;') }); });
  for (const id of ['badminton', 'boxing']) { await page.setViewportSize({ width: 390, height: 780 }); await page.goto('/sports.html#' + id + '/play'); await page.reload(); await page.locator('#gGo').click(); await page.waitForFunction(() => window.__g && window.__g.sport === location.hash.slice(1).split('/')[0]); await page.evaluate(() => { const G = window.__g; G.duel.g[0] = 99; G.gain(0, 5); }); await expect(page.locator('[data-act="power"]')).toHaveClass(/full/); await settled(page);
    for (const [width, height] of [[390, 780], [360, 740], [780, 360]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); await settled(page); const n = await page.locator('.pl-btns .btn, #gPause, #gSay, .pl-pow, .pl-walk').evaluateAll((x) => x.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, e.dataset.act || e.id || (e.className === 'pl-walk' ? 'walk' : 'pow')]; })); expect(n.length).toBe(id === 'boxing' ? 8 : 4);
      for (const a of n) { const w = [id, width, a[4]].join(' '); expect(a[0] >= 0 && a[1] >= 0 && a[2] <= width && a[3] <= height, w).toBe(true); if (a[4] !== 'pow') expect(Math.min(a[2] - a[0], a[3] - a[1]), w).toBeGreaterThanOrEqual(44); for (const b of n) if (a !== b) expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], w + ' × ' + b[4]).toBe(false); } } }
  expect(errors).toEqual([]);
});

test('มวย: วงแดงของคู่ชกไม่ทับคะแนน เกจ หรือป้ายประกาศ · เริ่มง้างแล้วป้ายคำเด้งเก่าหาย', async ({ page }) => {
  const errors = await prepare(page); await noDraw(page); await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace('  frame(dt) {', '  frame(dt) { window.__g = this; if (window.__hold) return;') }); });
  await page.setViewportSize({ width: 390, height: 780 }); await page.goto('/sports.html#boxing/play'); await page.locator('#gGo').click(); await page.waitForFunction(() => window.__g && window.__g.ph === 'fight', null, { timeout: 30000 });
  for (const [width, height] of [[390, 780], [360, 740], [780, 360], [1100, 640]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(200);
    for (const fin of [true, false]) for (const x of [-1.7, 0, 1.5]) { const r = await page.evaluate(([fin, x]) => {
      const G = window.__g, go = () => { window.__hold = 0; G.frame(1 / 60); window.__hold = 1; G.stage.draw(); }, bad = new Set(); let n = 0, call = 0, pop = 0; G.ph = 'fight'; G.clock = 40; G.jobs = []; G.$call.classList.remove('on'); G.tl = null; G.buf = null; G.duel.g = [0, 0]; G.F.forEach((f, i) => Object.assign(f, { x: x + (i ? .5 : -.5), hp: 100, st: 100, stun: 0, act: null, grd: false })); G.nx = G.t + 9; for (let i = 0; i < 90; i++) go();
      const kids = G.w.children.length; G.pop(G.ai.headTop(), 'x', 'ok', 1); go(); if (fin) { G.duel.g[1] = 99; G.gain(1, 5); } G.nx = 0; for (let i = 0; i < 400 && !G.tl; i++) go(); if (!G.tl) return 'no telegraph'; go(); pop = G.w.children.length - kids;
      for (let i = 0; i < 300 && G.tl; i++) { if (!G.$cue.hidden) { n++; const hud = [...document.querySelectorAll('.pl-score, .pl-pow, .pl-call.on')]; if (hud.length > 2) call++; for (const c of G.$cue.querySelectorAll('i, b')) { const a = c.getBoundingClientRect(); for (const h of hud) { const b = h.getBoundingClientRect(); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.add(h.className); } } } go(); }
      return { bad: [...bad], seen: n > 10, call: !fin || call > 5, pop: fin ? pop : 0 }; }, [fin, x]); expect(r, [width, height, fin, x].join(' ')).toEqual({ bad: [], seen: true, call: true, pop: 0 }); } }
  expect(errors).toEqual([]);
});

// CDP: touchEnd ส่งจุดของนิ้วที่ยกขึ้น · จอเกมมวยจริงบนจอสัมผัส · window.__g = เกม · window.__log = สิ่งที่สั่ง (รหัส กด/ปล่อย)
const ring = async (browser, o = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: o.reduce ? 'reduce' : 'no-preference' }), page = await c.newPage(), errors = await prepare(page); await noDraw(page);
  await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace('  frame(dt) {', '  frame(dt) { window.__g = this; if (window.__hold) return;') }); });
  await page.goto('/sports.html#boxing/play'); await page.locator('#gGo').tap(); await page.waitForFunction(() => window.__g && window.__g.ph === 'fight', null, { timeout: 60000 });
  await page.evaluate(() => { const G = window.__g, act = G.act.bind(G); window.__log = []; G.act = (id, d) => { window.__log.push(id + (d ? '+' : '-')); act(id, d); }; G.brain = () => {}; G.clock = 1e4; window.__fr = (n, ok) => { window.__hold = 0; for (let i = 0; i < n && !(ok && ok()); i++) G.frame(1 / 60); window.__hold = 1; }; window.__fr(30); });
  const cd = await c.newCDPSession(page), T = (type, ...p) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y, id]) => ({ x, y, id: id || 0 })) }), at = async (s) => { const b = await page.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  return { c, page, errors, T, at, log: () => page.evaluate(() => window.__log.splice(0).filter((x) => /\+$/.test(x) && x !== 'punch+').map((x) => x.slice(0, -1))) };
};

test('มวย: แตะ = แย็บ แตะซ้ำ = ครอส ปัดข้าง = ฮุก ปัดขึ้น = อัปเปอร์คัต กดนิ่ง = แย็บ · หนึ่งครั้งหนึ่งหมัด', async ({ browser }) => {
  const { c, page, errors, T, at, log } = await ring(browser), [x, y] = await at('[data-act="punch"]'), later = () => page.evaluate(() => window.__fr(90)), swipe = async (dx, dy) => { await later(); await Promise.all([T('touchStart', [x, y]), ...[.4, .8, 1.3, 1.8].map((k) => T('touchMove', [x + dx * k, y + dy * k])), T('touchEnd')]); return log(); }; // ส่งต่อเนื่องแบบนิ้วจริง · รอตอบทีละจุดกินจุดละ ~45 มิลลิวินาที เครื่องหนักจะกลายเป็นกดค้างเกิน 200 จริงๆ
  await T('touchStart', [x, y]); await T('touchEnd'); expect(await log()).toEqual(['jab']); await T('touchStart', [x, y]); await T('touchEnd'); expect(await log()).toEqual(['cross']);
  await T('touchStart', [x, y]); await T('touchEnd'); expect(await log(), 'หลังครอสเริ่มนับใหม่').toEqual(['jab']);
  expect(await swipe(-40, 4)).toEqual(['hook']); expect(await swipe(40, -4)).toEqual(['hook']); expect(await swipe(3, -40)).toEqual(['upper']);
  await later(); await T('touchStart', [x, y]); await page.waitForTimeout(400); expect(await log(), 'กดนิ่งไม่ต้องรอปล่อย').toEqual(['jab']); await T('touchEnd'); expect(await log()).toEqual([]);
  await later(); await T('touchStart', [x, y]); await T('touchCancel'); await page.waitForTimeout(350); expect(await log(), 'ระบบยกเลิกนิ้ว = ไม่ออกหมัด').toEqual([]);
  await later(); await page.locator('[data-act="punch"]').focus(); await page.keyboard.press('Enter'); expect(await log(), 'กดด้วยคีย์บอร์ดที่ปุ่ม').toEqual(['jab']);
  await later(); for (const k of ['KeyJ', 'KeyK', 'KeyL', 'KeyU', 'Space', 'KeyO']) await page.keyboard.press(k); expect(await log()).toEqual(['jab', 'cross', 'hook', 'upper', 'guard', 'slip']);
  expect(errors).toEqual([]); await c.close();
});

test('มวย: ปัดทันเวลาแต่ browser ส่งตำแหน่งนิ้วมาพร้อมเฟรมถัดไป = ยังเป็นปัด · ไม่ขยับ = แย็บในเฟรมแรกที่ครบ 200 มิลลิวินาที', async ({ browser }) => {
  const { c, page, errors } = await ring(browser), press = (dy) => page.evaluate((dy) => new Promise((ok) => {
    const G = window.__g, b = document.querySelector('[data-act="punch"]'), ev = (n, y) => b.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 77, clientX: 200, clientY: 600 + y })), all = () => window.__log.filter((x) => /^(jab|cross|hook|upper)\+$/.test(x)); window.__fr(90); window.__log.length = 0;
    const go = G.frame, end = performance.now() + 260; G.frame = () => {}; ev('pointerdown', 0); while (performance.now() < end); // หน้าค้างเกินเวลากดนิ่ง ตัวจับเวลา (ถ้ามี) ได้คิวก่อนเฟรม
    setTimeout(() => { if (dy) ev('pointermove', dy); G.frame = go; G.frame(1 / 60); const r = all(); ev('pointerup', dy); ok([r, all()]); }, 60);
  }), dy);
  expect(await press(-40)).toEqual([['upper+'], ['upper+']]); expect(await press(0)).toEqual([['jab+'], ['jab+']]); expect(errors).toEqual([]); await c.close();
});

test('มวย: เดินค้างพร้อมนิ้วที่สองชก/การ์ดได้ · ปล่อยหรือ pointercancel = หยุด ไม่มีอะไรค้าง', async ({ browser }) => {
  const { c, page, errors, T, at, log } = await ring(browser), w = await page.locator('.pl-walk').boundingBox(), y = w.y + w.height / 2, L = [w.x + 14, y, 1], R = [w.x + w.width - 14, y, 1], P = [...await at('[data-act="punch"]'), 2], K = [...await at('[data-act="guard"]'), 2];
  const st = () => page.evaluate(() => { const G = window.__g; return [G.dir.fw - G.dir.bk, G.me.grd]; }), move = () => page.evaluate(() => { const G = window.__g; G.me.x = -1; G.ai.x = 1; G.me.act = null; const a = G.me.x; window.__fr(12); return Math.sign(Math.round((G.me.x - a) * 100)); });
  await T('touchStart', R); expect(await st()).toEqual([1, false]); expect(await move()).toBe(1); await T('touchStart', R, P); await T('touchEnd', P); expect(await log()).toEqual(['jab']); expect(await st()).toEqual([1, false]);
  await page.evaluate(() => window.__fr(90)); await T('touchStart', R, K); expect(await st()).toEqual([1, true]); await T('touchMove', L, K); expect(await st(), 'เลื่อนนิ้วกลับทาง').toEqual([-1, true]); expect(await move()).toBe(-1); await T('touchEnd', K); expect(await st()).toEqual([-1, false]); await T('touchEnd'); expect(await st()).toEqual([0, false]); expect(await move()).toBe(0);
  await T('touchStart', L); await T('touchStart', L, K); expect(await st()).toEqual([-1, true]); await T('touchCancel'); expect(await st()).toEqual([0, false]); await expect(page.locator('.pl-walk')).toHaveAttribute('aria-valuenow', '0');
  await T('touchStart', K); expect((await st())[1]).toBe(true); await page.evaluate(() => { window.__g.ph = 'dead'; }); await T('touchEnd'); expect((await st())[1], 'ปล่อยการ์ดหลังหมดยก').toBe(false); expect(errors).toEqual([]); await c.close();
});

test('มวย: ปุ่มไม้ตายโผล่เฉพาะเกจเต็ม ปุ่มอื่นไม่ขยับ · คำเด้งทีละคำ ไม่ทับหน้า · หลอดแรงขึ้นตอนใกล้หมด', async ({ browser }) => {
  const { c, page, errors } = await ring(browser);
  for (const [width, height] of [[390, 780], [360, 740], [780, 360]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(200); const w = [width, height].join('×'), pos = () => page.locator('.pl-btns .btn, .pl-walk, .pl-score').evaluateAll((n) => n.map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(); })), pow = page.locator('[data-act="power"]');
    await page.evaluate(() => { window.__g.spend(0); }); await expect(pow, w).toBeHidden(); const a = await pos(); await page.evaluate(() => { window.__g.gain(0, 100); }); await expect(pow, w).toBeVisible(); await settled(page); expect(await pos(), w).toEqual(a);
    const r = await page.evaluate(() => { const G = window.__g, kids = G.w.children.length, on = () => [...document.querySelectorAll('.pl-call.on')].filter((e) => e.textContent).length; G.F.forEach((f, i) => Object.assign(f, { x: i ? .45 : -.45, act: null, hp: 90 })); window.__fr(60); G.$call.classList.remove('on'); const v = G.ai.headTop(); G.pop(v, 'เข้าเป้า', 'ok'); const small = on(); G.pop(v, 'การ์ดเป๊ะ!', 'ok', 1); G.pop(v, 'คอมโบ ×3', 'ok', 1); G.stage.draw(); const b = G.$call.getBoundingClientRect(), s = document.querySelector('.pl-score').getBoundingClientRect(), hit = G.F.some((f) => { const [x, y] = G.stage.screen(f.headTop()); return y < b.bottom && x > b.left - 20 && x < b.right + 20; }); return { small, n: on(), t: G.$call.textContent, world: G.w.children.length - kids, hit, bar: b.top >= s.bottom }; });
    expect(r, w).toEqual({ small: 0, n: 1, t: 'คอมโบ ×3', world: 0, hit: false, bar: true }); }
  const tired = (st) => page.evaluate((st) => { window.__g.me.st = st; window.__g.board(); return document.querySelector('.bx-side.a').classList.contains('tired'); }, st); expect([await tired(100), await tired(12)]).toEqual([false, true]); expect(errors).toEqual([]); await c.close();
});

test('มวย: กล้องซูมหลังหมัดหนักแล้วกลับ คู่ชกง้าง = ไม่ซูม · ฉากชนะซ่อน HUD แล้วจบเอง แตะข้ามได้ · แพ้ไม่มีฉาก · ลดการเคลื่อนไหวกล้องนิ่ง', async ({ browser }) => {
  for (const reduce of [false, true]) { const { c, page, errors } = await ring(browser, { reduce }), w = 'reduce ' + reduce;
    const z = await page.evaluate(() => { const G = window.__g, d = () => G.stage.pos.z; G.clock = 99; G.F.forEach((f, i) => Object.assign(f, { x: i ? .5 : -.5, act: null })); window.__fr(90); const a = d(); G.zt = .32; window.__fr(12); const near = d(); G.tl = { t: G.t + 9, d: 1, m: G.mv[0] }; window.__fr(24); const wind = d(); G.tl = null; window.__fr(90); return [a - near, a - wind, a - d()]; });
    if (reduce) for (const k of z) expect(Math.abs(k), w).toBeLessThan(.02); else { expect(z[0]).toBeGreaterThan(.3); expect(Math.abs(z[1]), 'คู่ชกง้าง กล้องต้องกลับที่').toBeLessThan(.06); expect(Math.abs(z[2])).toBeLessThan(.02); }
    const win = (loser) => page.evaluate((loser) => { const G = window.__g; window.__end = []; G.o.end = (r) => window.__end.push(r.win); const p = G.stage.pos.z; G.over_(loser, 'นับครบ 10: น็อก', 'KO'); window.__fr(100); const on = document.getElementById('hud').classList.contains('win'); let n = 0; window.__fr(80, () => { n++; return n > 70; }); return { on, end: window.__end.length, moved: Math.abs(G.stage.pos.z - p) > .5, happy: G.F[1 - loser].face.w[1] }; }, loser);
    expect(await win(1), w).toEqual({ on: true, end: 0, moved: !reduce, happy: 1 }); await expect(page.locator('.pl-btns')).toBeHidden(); await expect(page.locator('.pl-score')).toHaveCSS('opacity', '0'); await expect(page.locator('.pl-call')).toHaveCSS('opacity', '0'); await expect(page.locator('#gPause')).toBeHidden(); await expect(page.locator('.pl-walk')).toBeHidden();
    if (reduce) { expect(await page.evaluate(() => { window.__fr(90); return window.__end; }), 'จบเองใน 1.9 วิ').toEqual([true]); } else { await page.touchscreen.tap(195, 500); expect(await page.evaluate(() => window.__end), 'แตะข้าม').toEqual([true]); await page.touchscreen.tap(195, 500); expect(await page.evaluate(() => window.__end)).toEqual([true]); }
    expect(errors).toEqual([]); await c.close(); }
  const { c, page, errors } = await ring(browser), r = await page.evaluate(() => { const G = window.__g; let on = 0; window.__end = []; G.o.end = (r) => window.__end.push(r.win); G.over_(0, 'นับครบ 10: น็อก', 'KO'); window.__fr(150, () => { on += document.getElementById('hud').classList.contains('win') ? 1 : 0; return G.over; }); return [on, window.__end]; }); expect(r).toEqual([0, [false]]); expect(errors).toEqual([]); await c.close();
});

test('ปุ่มของกีฬาต่อสู้อื่นและแบดมินตันเหมือนเดิม ไม่มีแถบเดินหรือปุ่มชกรวม', async ({ page }) => {
  const errors = await prepare(page), get = (s) => lab2(page, s, 1, (G, step) => { step(null, 300); return [[...document.querySelectorAll('.pl-btns .btn')].map((e) => e.dataset.act).join(), document.querySelectorAll('.pl-walk, .bx-side').length, document.getElementById('r').classList.contains('box')]; });
  expect(await get('muay-thai')).toEqual(['cross,elbow,knee,round,teep,guard,bk,fw', 0, false]); expect(await get('taekwondo')).toEqual(['cross,round,head,spin,guard,bk,fw', 0, false]); expect(await get('badminton')).toEqual(['', 0, false]); expect(errors).toEqual([]);
});

test('สีหน้านักมวย: ง้าง/หมัดเด็ด โดนชก ล้ม ชนะ ถูกอารมณ์และไล่น้ำหนัก · กะพริบไม่พร้อมกัน · ลดการเคลื่อนไหวไม่กะพริบ', async ({ page }) => {
  const errors = await prepare(page), run = (reduce) => lab2(page, 'boxing', 1, (G, step) => {
    const { me, ai } = G, o = { face: [!!me.face, !!ai.face, !!G.ref.face] }, w = (f) => f.face.w.slice(0, 3).map((x) => +x.toFixed(2)), max = [0, 0]; let jump = 0, both = 0, n = [0, 0], was = [0, 0], p = [me, ai].map((f) => f.face.w.slice());
    const fr = G.frame.bind(G); G.frame = (dt) => { fr(dt); [me, ai].forEach((f, i) => { f.face.w.forEach((x, k) => { if (k < 3) jump = Math.max(jump, Math.abs(x - p[i][k])); if (x < 0 || x > 1) max[i]++; }); p[i] = f.face.w.slice(); const b = f.face.blinking; if (b && !was[i]) n[i]++; was[i] = b; }); if (me.face.w[3] > 0 && ai.face.w[3] > 0) both++; };
    G.brain = () => {}; Math.random = () => .99; step(() => G.ph === 'fight'); const near = () => { step(null, 360); [me, ai].forEach((f) => Object.assign(f, { act: null, stun: 0, hp: 100, st: 100 })); G.buf = null; me.x = -.4; ai.x = .4; };
    near(); o.rest = [w(me), w(ai)]; G.press('jab', true); step(null, 20); o.jab = w(me); near(); G.duel.g[0] = 100; G.press('power', true); step(null, 50); o.fin = w(me); o.wind = ai.hp; step(() => ai.hp < 100, 300); step(null, 40); o.hit = w(ai); near(); o.back = [w(me), w(ai)];
    G.go(ai, G.mv[1]); step(() => me.hp < 100, 300); step(null, 40); o.mine = w(me); near(); G.tl = { t: G.t + 1, d: 1, m: G.finisher }; step(null, 50); o.tele = w(ai); G.tl = null; near(); G.clock = 60; step(null, 3600); o.n = n; o.both = both;
    G.down(ai); ai.kd = 0; step(null, 60); o.down = w(ai); G.over_(1, 'x: x', 'x: x'); step(null, 120); o.win = w(me); o.lose = w(ai); o.jump = jump; o.out = max; o.inf = [...me.face.mesh.morphTargetInfluences].slice(0, 3).map((x) => +x.toFixed(2)); return o;
  }, reduce);
  const got = new Set(); page.on('request', (q) => got.add(q.url().split('/').pop()));
  for (const g of ['m', 'f']) { await page.addInitScript((g) => { window.__who = g; }, g); await page.unroute('**/sport-play.js'); await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace("if (sport === 'boxing' && ", "const D3 = await import('./sport-3d.js'); D3.setWho(window.__who); await D3.bodyReady([D3.kitOf('boxing', 'a').wear]); if (sport === 'boxing' && ") }); });
    for (const reduce of [false, true]) { const r = await run(reduce), s = g + (reduce ? ' reduce' : ''); expect(r, s).toMatchObject({ face: [true, true, false], rest: [[0, 0, 0], [0, 0, 0]], back: [[0, 0, 0], [0, 0, 0]], wind: 100, both: 0, out: [0, 0], win: [0, 1, 0], inf: [0, 1, 0] });
      expect(r.jab[0], s).toBeGreaterThan(.4); expect(r.jab[0], s).toBeLessThan(.8); expect(r.fin[0], s).toBeGreaterThan(.95); expect(r.tele[0], s).toBeGreaterThan(.95); for (const k of ['hit', 'mine', 'down', 'lose']) { expect(r[k][2], s + ' ' + k).toBeGreaterThan(.8); expect(r[k][1], s + ' ' + k).toBe(0); } expect(r.jump, s).toBeLessThan(.15); if (reduce) expect(r.n, s).toEqual([0, 0]); else for (const n of r.n) { expect(n, s).toBeGreaterThan(5); expect(n, s).toBeLessThan(40); } } expect(got.has(g === 'f' ? 'face-f.webp' : 'boxer-m.bin'), g).toBe(true); }
  expect(errors).toEqual([]);
});

test('สีหน้าเปิดเฉพาะมวยสากล · ไฟล์สีหน้าโหลดไม่ได้ยังเล่นได้ด้วยหน้านิ่ง', async ({ page }) => {
  const errors = await prepare(page), n = () => lab2(page, 'boxing', 1, (G, step) => { step(() => G.ph === 'fight'); G.press('jab', true); step(null, 30); return [G.men.filter((m) => m.face).length, !!G.me.act]; }); expect(await n()).toEqual([2, true]);
  for (const s of ['muay-thai', 'taekwondo', 'judo', 'badminton', 'football', 'swimming']) expect(await lab2(page, s, 1, (G, step) => { step(null, 60); let f = 0, k = 0; G.w.traverse((o) => { if (o.isSkinnedMesh) { k++; if (o.material.userData.w) f++; } }); return [k > 0, f]; }), s).toEqual([true, 0]);
  await page.route('**/assets/sports/boxer-m.bin', (q) => q.abort()); expect(await n()).toEqual([0, true]); expect(errors.filter((e) => !/boxer-m\.bin|ERR_FAILED/.test(String(e)))).toEqual([]);
});

test('นักมวยชายรุ่นใหม่ในเกม: ใช้ทั้งสองฝั่ง โหลดไฟล์อบไฟล์เดียว คอกับลำตัวไม่แยกตอนชูแขน ศอกโผล่ตามการงอ', async ({ page }) => {
  const errors = await prepare(page), got = new Set(); page.on('request', (q) => got.add(q.url().split('/').pop()));
  const r = await lab2(page, 'boxing', 1, (G, step) => {
    step(() => G.ph === 'fight'); const T = G.stage.cam.position.constructor, a = G.me, out = { wear: G.F.map((f) => f.o.wear), glb: G.F.map((f) => !!f.glb), kit: G.F.map((f) => f.o.main), ref: !!G.ref.o.hem, fine: [] }; a.root.traverse((m) => { const L = m.userData.lod; if (L && /skinb|shoe/.test(m.material.customProgramCacheKey())) out.fine.push(L.lo === L.hi); }); let head, body; a.root.traverse((m) => { if (!m.isSkinnedMesh) return; const k = m.material.customProgramCacheKey(); if (k === 'sport-glb-face') head = m; if (k === 'sport-glb-skinb') body = m; });
    body.geometry = body.userData.lod.hi; const P = body.geometry.attributes.position, H = head.geometry.attributes.rest || head.geometry.attributes.position, key = (A, i) => [A.getX(i), A.getY(i), A.getZ(i)].map((v) => Math.round(v * 5000)).join(), at = new Map(); for (let i = 0; i < H.count; i++) if (H.getY(i) < .6) at.set(key(H, i), i); const pairs = []; for (let i = 0; i < P.count; i++) { const j = at.get(key(P, i)); if (j !== undefined) pairs.push([i, j]); }
    const pose = (L, R) => { const c = a.cur.slice(); [L, R].forEach((v, s) => v.forEach((x, k) => { c[7 + s * 4 + k] = x; })); a.set(c, 0, 0, 0, 0); a.root.updateMatrixWorld(true); }, u = new T(), v = new T();
    pose([165, 15, 0, 16], [165, 15, 0, 16]); out.pairs = pairs.length; out.gap = Math.max(...pairs.map(([i, j]) => body.localToWorld(body.getVertexPosition(i, u)).distanceTo(head.localToWorld(head.getVertexPosition(j, v)))));
    const bone = body.skeleton.bones[39], out1 = () => bone.position.z; pose([60, 10, 0, 0], [60, 10, 0, 0]); out.straight = [Math.abs(out1()), bone.scale.x]; pose([60, 10, 0, 120], [60, 10, 0, 120]); out.bent = [Math.abs(out1()), bone.scale.x]; return out;
  });
  expect(r).toMatchObject({ wear: ['boxer-m', 'boxer-m'], glb: [true, true], kit: ['#d62f36', '#2563c9'], ref: true, fine: [true, true], straight: [0, 1] }); expect(r.pairs).toBeGreaterThan(40); expect(r.gap).toBeLessThan(.0005); expect(r.bent[0]).toBeGreaterThan(.01); expect(r.bent[1]).toBeLessThan(.8);
  expect(got.has('boxer-m.bin')).toBe(true); for (const f of ['athlete-m.glb', 'kit-boxing-m.glb', 'face-box-m.bin', 'face-f.webp']) expect(got.has(f), f).toBe(false); expect(errors).toEqual([]);
});

test('มวย: นวมแตะหน้าแล้วหยุดที่ผิว ไม่ทะลุหัวหรือลำตัว ทุกหมัด สองฝั่ง ใกล้สุดถึงไกลสุด · ประกายอยู่ที่จุดสัมผัส', async ({ page }) => {
  test.setTimeout(120000); const errors = await prepare(page), r = await lab2(page, 'boxing', 1, (G, step) => {
    step(() => G.ph === 'fight'); G.brain = () => {}; Math.random = () => .99; const V = G.stage.cam.position.constructor, v = new V(), u = new V(), bad = [], far = [], fx = [], n = [0];
    // วัดจากจุดจริงของตาข่าย: ความกว้าง/ความหนาของหัวและลำตัวทีละชั้น และจุดบนนวม
    const men = G.F.map((a) => { a.root.updateMatrixWorld(true); const M = []; a.root.traverse((m) => { if (m.isSkinnedMesh) M.push(m); }); const B = M[0].skeleton.bones, id = (b) => B.indexOf(b), parts = [[a.head, [id(a.head)], .04, {}], [a.spine, [id(a.pel), id(a.spine)], .06, {}]], gl = { L: [], R: [] };
      M.forEach((m) => { const old = m.geometry, g = m.geometry = (m.userData.lod || {}).hi || old, I = g.attributes.skinIndex, W = g.attributes.skinWeight, glove = /glove/.test(m.material.customProgramCacheKey()), wt = (i, L) => [0, 1, 2, 3].reduce((s, j) => s + (L.includes(I.getComponent(i, j)) ? W.getComponent(i, j) : 0), 0);
        for (let i = 0; i < g.attributes.position.count; i += glove ? 9 : 2) { if (glove) { for (const k in gl) if (wt(i, [id(a.arm[k].hand)]) > .5) gl[k].push(a.arm[k].hand.worldToLocal(m.localToWorld(m.getVertexPosition(i, new V())))); continue; }
          parts.forEach(([b, L, s, D]) => { if (wt(i, L) < .85) return; b.worldToLocal(m.localToWorld(m.getVertexPosition(i, v))); const y = Math.round(v.y / s), q = D[y] = D[y] || [9, -9, 9, -9]; q[0] = Math.min(q[0], v.x); q[1] = Math.max(q[1], v.x); q[2] = Math.min(q[2], v.z); q[3] = Math.max(q[3], v.z); }); } m.geometry = old; }); return { parts, gl }; });
    const deep = (o, w) => { let d = 0; o.parts.forEach(([b, , s, D]) => { b.worldToLocal(v.copy(w)); const q = D[Math.round(v.y / s)]; if (!q || q[1] - q[0] < .1) return; const hx = (q[1] - q[0]) / 2, hz = (q[3] - q[2]) / 2, x = v.x - (q[0] + q[1]) / 2, z = v.z - (q[2] + q[3]) / 2, k = Math.hypot(x / hx, z / hz); if (k < 1) d = Math.max(d, (1 - k) * Math.min(hx, hz)); else if (z < 0 && z > -.45 && Math.abs(x) < hx) d = 1; }); return d; }; // โผล่หลังตัว = 1
    for (const side of [0, 1]) for (const m of [...G.mv, G.finisher]) for (const g of [.62, m[3] - .005]) { const f = G.F[side], o = G.F[1 - side], at = () => G.F.forEach((q, i) => { q.x = i ? g / 2 : -g / 2; }), name = [side, m[0], g].join(); G.ph = 'fight'; G.jobs = []; G.clock = 60; G.duel.stop = G.duel.slow = 0; G.duel.g = [0, 0]; G.F.forEach((q) => { Object.assign(q, { act: null, stun: 0, hp: 100, st: 100, grd: false, slip: 0, ctr: 0, rate: 0 }); q.to('guard', .05); }); at(); step(null, 50); at();
      G.go(f, m); const hp = o.hp; let hit = 0, max = 0; for (let i = 0; i < 170; i++) { if (hit && i % 2) f.x += side ? -.02 : .02; step(null, 1); G.F.forEach((q) => q.root.updateMatrixWorld(true));
        if (!hit && o.hp < hp) { hit = 1; o.head.localToWorld(u.set(0, -.03, .02)); const L = ['L', 'R'].map((k) => f.arm[k].hand.localToWorld(new V(0, -.1, .005))), c = L.sort((a, b) => a.distanceTo(u) - b.distanceTo(u))[0]; far.push([name, c.distanceTo(u)]); fx.push([name, G.duel.fxm.position.distanceTo(c)]); }
        if (i % 3 === 0 || hit === 1) { if (hit) hit = 2; G.F.forEach((q, j) => { for (const k in men[j].gl) men[j].gl[k].forEach((p) => { max = Math.max(max, deep(men[1 - j], q.arm[k].hand.localToWorld(u.copy(p)))); }); }); } } n[0] += hit ? 1 : 0; if (max > .025) bad.push([name, max]); }
    return { n: n[0], bad, far: far.filter((x) => x[1] > .26), fx: fx.filter((x) => x[1] > .1) }; });
  expect(r).toEqual({ n: 20, bad: [], far: [], fx: [] }); expect(errors).toEqual([]);
});

test('มวย ชนะคะแนน: คู่ชกเดินออกไปพ้นผู้ชนะก่อนกล้องเข้าใกล้ · ชนะน็อก: คู่ชกยังนอนอยู่', async ({ page }) => {
  const errors = await prepare(page), go = (ko) => lab2(page, 'boxing', 1, (0, eval)('(' + ((G, step) => {
    step(() => G.ph === 'fight'); G.brain = () => {}; G.me.x = -.4; G.ai.x = .4; if (KO) { G.ai.hp = 0; G.down(G.ai); G.jobs = []; step(null, 120); G.over_(1, 'น็อก: น็อก', 'KO: KO'); } else { G.r.bell = () => { G.r.winner = 0; G.r.cards = [[10, 9]]; return 'match'; }; G.end(); }
    const ok = step(() => G.win && G.win.t > .7), d = Math.hypot(G.ai.x - G.me.x, G.ai.z - G.me.z); G.stage.cam.updateMatrixWorld(); return [ok, G.ai.rest, d > 2.2, G.me.rest]; }).toString().replace('KO', ko) + ')'));
  expect(await go(false)).toEqual([true, 'idle', true, 'champ']); expect((await go(true)).slice(0, 2)).toEqual([true, 'down']); expect(errors).toEqual([]);
});

test('มวย: กดออกระหว่างเตรียมภาพแล้วเริ่มใหม่ได้', async ({ page }) => {
  const errors = await prepare(page); await page.route('**/sport-play.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-play.js').replace('  frame(dt) {', '  frame(dt) { window.__g = this;') }); });
  await page.route('**/sport-view.js', async (q) => { await q.fulfill({ contentType: 'text/javascript', body: src('sport-view.js').replace('  warm(sport) {', '  warm(sport) { window.__v = this; window.__w = (window.__w || 0) + 1;') }); });
  await page.goto('/sports.html#boxing/play'); await page.locator('#gGo').click(); await page.waitForFunction(() => window.__w === 1, null, { timeout: 40000 }); await page.evaluate(() => { location.hash = 'boxing'; }); await expect(page.locator('#game')).toBeHidden({ timeout: 20000 });
  await expect.poll(() => page.evaluate(() => [!!window.__v.game, !!window.__v.warming, !!window.__v.clip]), { timeout: 40000 }).toEqual([false, false, true]);
  await page.evaluate(() => { window.__g = null; location.hash = 'boxing/play'; }); await page.locator('#gGo').click(); await page.waitForFunction(() => window.__g && window.__g.ph === 'fight', null, { timeout: 60000 });
  const r = await page.evaluate(() => { const V = window.__v; return { same: V.game === window.__g, men: window.__g.F.every((f) => f.root.parent) }; }); expect(r).toEqual({ same: true, men: true }); expect(errors).toEqual([]);
});

test('ไฟล์อบนักมวยตรงกับที่คำนวณสดจากโค้ดและโมเดลปัจจุบัน (ไม่ตรง = รัน tools/sports/bake-boxer.mjs)', async ({ page }) => {
  const errors = await prepare(page); await lab(page); await page.goto('/sport-lab.html');
  const bad = await page.evaluate(async () => {
    const G = await import('/sport-glb.js'), M = await import('/sport-3d.js'), flat = () => { const { geos, at } = G.liveGeos(), o = { at: at.flat() }; Object.keys(geos).forEach((k) => (geos[k].hi ? ['hi', 'lo'] : ['']).forEach((l) => { const g = l ? geos[k][l] : geos[k]; Object.entries(g.attributes).forEach(([n, a]) => { o[[k, l, n]] = a.array; }); o[[k, l, 'index']] = g.index.array; Object.entries(g.morphAttributes).forEach(([n, L]) => L.forEach((a, i) => { o[[k, l, n, i]] = a.array; })); })); return o; };
    await M.bodyReady(['boxer-m']); const B = flat(); Object.keys(G.liveGeos().geos).forEach((k) => delete G.liveGeos().geos[k]); G.LIVE.on = true; await (await import('/sport-boxface.js')).boxFaceReady(true); await M.bodyReady(['boxer-m']); new M.Athlete(Object.assign(M.kitOf('boxing', 'a', 0, 'm'), { face: 1 })); const A = flat(), out = [];
    Object.keys(A).forEach((k) => { const x = A[k], y = B[k]; if (!y || x.length !== y.length) { out.push(k); return; } let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - y[i])); if (m > (/strand/.test(k) ? .02 : /position|rest/.test(k) ? 1e-4 : 4e-3)) out.push(k + ' ' + m); }); return out.concat(Object.keys(B).filter((k) => !A[k]));
  });
  expect(bad).toEqual([]); expect(errors).toEqual([]);
});

test('ปุ่มฟังคำอธิบาย: พูดช้า กดซ้ำหยุด · ไม่มีเสียงไทยขึ้นข้อความแทน', async ({ page }) => {
  await noDraw(page); await page.addInitScript(() => { const log = (window.__say = []); let v = [{ lang: 'th-TH', name: 'x' }]; window.__noThai = () => { v = [{ lang: 'en-US', name: 'y' }]; }; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => v, cancel: () => log.push('cancel'), speak: (u) => { log.push([u.text, u.lang, u.rate]); setTimeout(() => u.onstart && u.onstart(), 0); } } }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
  const errors = await prepare(page); await page.goto('/sports.html#badminton/play'); await expect(page.locator('#gSay')).toBeHidden(); await page.locator('#gGo').click(); await expect(page.locator('#hud')).toHaveAttribute('data-tip', 'serve');
  const b = page.locator('#gSay'); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); expect(await page.evaluate(() => window.__say.filter(Array.isArray))).toEqual([['ปัดขึ้นเพื่อเสิร์ฟลงช่องสีเหลือง', 'th-TH', .8]]); await expect(page.locator('.pl-tip')).toBeHidden();
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'false'); expect(await page.evaluate(() => window.__say.at(-1))).toBe('cancel');
  await page.evaluate(() => window.__noThai()); await b.click(); await expect(page.locator('.pl-tip')).toHaveText('ปัดขึ้นเพื่อเสิร์ฟลงช่องสีเหลือง'); await expect(b).toHaveAttribute('aria-pressed', 'false'); expect(errors).toEqual([]);
});

test('จักรยานและวิวจาก Blender: ใช้จริง ไม่เกินงบ · โหลดไม่ได้กลับไปของเดิม', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/sports.html'); const run = () => page.evaluate(async () => { const P = await import('/sport-props.js'), X = await import('/sport-3d-more.js'), M = await import('/sport-3d.js'); await P.propsReady('cycling'); let tri = 0, mesh = 0; const b = X.bike('#2563c9'); b.traverse((o) => { if (o.isMesh) { mesh++; tri += (o.geometry.index || o.geometry.attributes.position).count / 3; } }); const c = M.buildCourt('cycling'); return { road: P.hasRoad(), mesh, tri, w: b.userData.w.length, cr: !!b.userData.cr, calls: c.children.length }; });
  const r = await run(); expect(r).toMatchObject({ road: true, mesh: 4, w: 2, cr: true }); expect(r.tri).toBeLessThan(11000); expect(r.calls).toBeLessThan(130); expect(errors).toEqual([]);
  await page.route('**/glb/{bike,road}.glb', (q) => q.abort()); await page.reload(); expect(await run()).toMatchObject({ road: false, w: 2, cr: true });
});

test('เครื่องที่ไม่มี WebGL อ่านฉบับเต็มและผ่านบทได้', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { return /webgl/.test(k) ? null : g.apply(this, arguments); }; });
  await prepare(page); await page.goto('/sports.html#tennis'); await expect(page.locator('#fullBody p').first()).toBeVisible(); await expect(page.locator('#playBtn')).toBeHidden(); await page.locator('#readBtn').click(); expect(await store(page, 'tanot:sports:progress')).toEqual({ 'tennis-basics::0': true });
});

test('อังกฤษไม่มีไทยหลุด · จอแคบไม่ล้น', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 }); await page.addInitScript(() => localStorage.setItem('ome:lang', 'en')); await prepare(page);
  for (const h of ['', '#bjj', '#bjj/play']) { await page.goto('/sports.html' + h); await page.waitForTimeout(500); expect(await page.evaluate(() => (document.getElementById('sportsRoot').innerText + document.getElementById('game').innerText))).not.toMatch(TH); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), h).toBe(true); }
});
