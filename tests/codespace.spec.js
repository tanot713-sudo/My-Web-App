// codespace.spec.js — เกมเขียนโค้ดกู้ยาน: ด่านแก้ได้จริง · ให้ดาวถูก · worker รายงานบรรทัดที่ผิด · เซฟ/ปลดล็อก/เฉลย
const { test, expect } = require('@playwright/test');
const C = require('../codespace-core.js');
const { prepare } = require('./helpers');

const SAVE = 'tanot:codespace:save', DRAFTS = 'tanot:codespace:drafts';
const sim = (lv, code) => C.maps(lv).map((m) => { const b = C.makeRobot(m); try { new Function('robot', code)(b.api); } catch (e) { if (!b.result().end) throw e; } return b.result(); });
const judge = (id, code) => { const lv = C.level(id); return C.judge(lv, code, sim(lv, code)); };
const upTo = (n) => Object.fromEntries(C.LEVELS.slice(0, n).map((l) => [l.id, { stars: 1, at: 1 }]));
async function open(page, id, save) {
  const errors = await prepare(page);
  await page.addInitScript(([k, v]) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem(k, JSON.stringify(v)); } }, [SAVE, save || upTo(6)]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/codespace.html' + (id ? '#' + id : ''));
  return errors;
}
const run = async (page, code) => { await page.fill('#cs-code', code); await page.click('#cs-run'); };
const saved = (page, k = SAVE) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), k);

test('ทุกด่าน: เฉลยได้ 3 ดาวพอดีเป้า · โค้ดตั้งต้นไม่ผ่านเอง · จุดเริ่ม/เป้า/แร่/ป้ายอยู่บนทางเดิน', () => {
  expect(new Set(C.LEVELS.map((l) => l.id)).size).toBe(C.LEVELS.length);
  for (const lv of C.LEVELS) {
    expect(judge(lv.id, lv.solution), lv.id).toMatchObject({ pass: true, stars: 7, commands: lv.par });
    expect(judge(lv.id, lv.starter).pass, lv.id).toBe(false);
    for (const m of C.maps(lv)) for (const p of [m.start, m.goal, ...m.ore, ...m.beacon]) { expect(C.isOpen(m, p[0], p[1]), lv.id + p).toBe(true); expect(p[0] < m.w && p[1] < m.h).toBe(true); }
  }
});

test('ดาวแยกกัน: ทางไม่มีแร่ = ไม่ได้ดาวแร่ · โค้ดยาว = ไม่ได้ดาวสั้น · เลขตายตัวไม่ผ่านด่านตัวแปร', () => {
  expect(judge('p1-3', 'robot.move(2);robot.turnLeft();robot.move(3);robot.turnRight();robot.move(3);').stars).toBe(C.PASS | C.SHORT);
  expect(judge('p1-1', 'robot.move();\nrobot.move();\nrobot.move();\nrobot.move();').stars).toBe(C.PASS | C.ORE);
  for (const id of ['p1-4', 'p1-5', 'p1-6', 'p1-7']) {
    const lv = C.level(id), m = C.maps(lv)[0];
    let i = 0; const fixed = lv.solution.replace(/robot\.read\(\)/g, () => m.beacon[i++][2]);
    expect(judge(id, fixed), id).toMatchObject({ pass: false, show: 1 });
  }
});

test('หุ่น: ค่าที่ไม่ใช่จำนวนเต็ม ชนหิน อ่านผิดที่ และเดินไม่หยุด หยุดพร้อมเหตุผล · นับคำสั่งไม่หลงคอมเมนต์/ข้อความ', () => {
  const end = (id, code) => { const b = C.makeRobot(C.maps(C.level(id))[0]); try { new Function('robot', code)(b.api); } catch (e) { /* หยุดโดยตั้งใจ */ } return b.result().end.why; };
  for (const v of ['"2"', '1.5', '-1', 'NaN', 'null']) expect(end('p1-1', `robot.move(${v})`), v).toBe('number');
  expect(end('p1-1', 'robot.move(Infinity)')).toBe('crash');
  expect(end('p1-1', 'try{robot.move(9)}catch(e){} robot.turnLeft()'), 'จับ error แล้วเดินต่อไม่ได้').toBe('crash');
  expect(end('p1-1', 'robot.read()')).toBe('nobeacon');
  expect(end('p1-1', 'robot.charge(1)')).toBe('nocharger');
  expect(end('p1-1', 'while(true) robot.turnLeft()')).toBe('long');
  expect(C.countCommands('// a; b\nlet s = "x;y"; /* c;\nd; */\n\nrobot.move(1)\n}')).toBe(2);
});

test('เล่นจริง: ผ่านด่านแรก ได้ 3 ดาว + XP ปลดล็อกด่านถัดไป · เล่นซ้ำไม่ได้ XP เพิ่ม · รีโหลดแล้วยังอยู่', async ({ page }) => {
  const errors = await open(page, '', {});
  await expect(page.locator('.cs-lv:enabled')).toHaveCount(1);
  await page.click('#cs-go');
  await run(page, 'robot.move(4);');
  await expect(page.locator('#cs-next')).toBeFocused();
  await expect(page.locator('.cs-win .st.on')).toHaveCount(3);
  const xp = () => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:learn:xp'))[0].xp);
  expect((await saved(page))['p1-1'].stars).toBe(7);
  expect(await xp()).toBe(25);
  await run(page, 'robot.move(2);\nrobot.move(2);');
  await expect(page.locator('.cs-win .st.on')).toHaveCount(2);
  expect((await saved(page))['p1-1'].stars, 'ดาวที่ได้แล้วไม่หาย').toBe(7);
  expect(await xp()).toBe(25);
  await page.click('#cs-next');
  await expect(page.locator('h1')).toContainText('2.');
  await page.goBack(); await page.goBack();
  await expect(page.locator('.cs-lv:enabled')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.cs-lv:enabled')).toHaveCount(2);
  await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-lit', '1');
  expect(errors).toEqual([]);
});

test('ผิดแล้วบอกบรรทัดที่ผิด · แผนที่อื่นไม่ผ่านบอกเลขใหม่ · ลูปไม่รู้จบไม่ค้าง', async ({ page }) => {
  await open(page, 'p1-4');
  const msg = page.locator('#cs-msg'), bad = page.locator('#cs-gut .bad');
  for (const [code, text, line] of [
    ['\nrobt.move(1);', 'robt', 2], ['\n\nrobot.mov(1);', 'robot.mov', 3], ['let a = 1;\nrobot.move(2', 'อ่านบรรทัดนี้ไม่ออก', 2],
    ['const a = 1;\na = 2;', 'const', 2], ['robot.turnLeft();\nrobot.move(1);', 'ชนหิน', 2], ['robot.move("1");', '"1"', 1]]) {
    await run(page, code);
    await expect(msg, code).toContainText(text); await expect(bad, code).toHaveText(String(line));
  }
  await run(page, 'robot.move(3);');
  await expect(msg).toContainText('ป้ายบอก 5');
  await run(page, 'while (true) {}');
  await expect(msg).toContainText('ไม่หยุด');
  await run(page, '// ว่าง');
  await expect(msg).toContainText('ยังไม่มีคำสั่ง');
  await run(page, C.level('p1-4').solution);
  await expect(page.locator('#cs-next')).toBeVisible();
});

test('คำใบ้โผล่หลังพลาด · เปิดเฉลย = ดาวเดียวและไม่เก็บเป็นร่าง · เริ่มใหม่แล้วเขียนเองได้ครบ', async ({ page }) => {
  await open(page, 'p1-2', upTo(1));
  await expect(page.locator('#cs-hint')).toBeHidden();
  await run(page, 'robot.move(1);');
  await page.click('#cs-hint'); await page.click('#cs-hint');
  await expect(page.locator('#cs-hints li')).toHaveCount(2);
  await page.click('#cs-hint');
  await page.locator('dialog[open] .btn.primary').click();
  await expect(page.locator('#cs-code')).toHaveValue(C.level('p1-2').solution);
  await page.click('#cs-run');
  await expect(page.locator('.cs-win .st.on')).toHaveCount(1);
  expect((await saved(page))['p1-2'].stars).toBe(1);
  expect((await saved(page, DRAFTS))['p1-2']).toBeUndefined();
  await page.click('#cs-reset');
  await run(page, C.level('p1-2').solution);
  await expect(page.locator('.cs-win .st.on')).toHaveCount(3);
});

test('ปุ่มคำสั่งใส่โค้ดบรรทัดใหม่และเลือกเลขให้พิมพ์ทับ · ร่างอยู่ครบหลังรีโหลด · หยุดกลางทางได้', async ({ page }) => {
  await open(page, 'p1-3');
  const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip', { hasText: t });
  await key('move').click(); await page.keyboard.type('4');
  await key('turnLeft').click(); await key('move').click(); await page.keyboard.type('3');
  await expect(code).toHaveValue('robot.move(4);\nrobot.turnLeft();\nrobot.move(3);');
  await page.reload();
  await expect(code).toHaveValue('robot.move(4);\nrobot.turnLeft();\nrobot.move(3);');
  await page.click('#cs-run'); await page.click('#cs-run');
  await expect(page.locator('#cs-run')).toHaveText('รัน');
  await expect(page.locator('#cs-gut .on')).toHaveCount(0);
});

test('ด่านที่ล็อก/ลิงก์มั่ว = หน้าฐาน · เซฟเสียไม่พัง · จบบอสแล้วฐานติดไฟครบ · สลับอังกฤษในด่านไม่ทิ้งโค้ด', async ({ page }) => {
  const errors = await open(page, 'p1-5', { 'p1-1': 'เสีย', 'p1-2': null });
  await expect(page.locator('#cs-go')).toBeVisible();
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE, upTo(6)]);
  await page.goto('/codespace.html?x#p1-7');
  await page.fill('#cs-code', C.level('p1-7').solution);
  await page.click('#cs-lang');
  await expect(page.locator('#cs-code')).toHaveValue(C.level('p1-7').solution);
  await expect(page.locator('h1')).toHaveText('7. Light up the base');
  await page.click('#cs-run');
  await page.click('#cs-next');
  await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-lit', '7');
  await expect(page.locator('#cs-go')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('เครื่องเปิด WebGL ไม่ได้: ใช้ภาพ SVG แทนและเล่นจนชนะได้', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
  const errors = await open(page, 'p1-7');
  await expect(page.locator('.cs-scene > svg')).toHaveCount(1);
  await run(page, C.level('p1-7').solution);
  await page.click('#cs-next', { timeout: 15000 });
  await expect(page.locator('.cs-base .lit')).toHaveCount(7);
  expect(errors).toEqual([]);
});

test('ฉาก 3D: หุ่นไปหยุดที่เป้า แร่หาย · อยู่เฉยๆ ไม่วาดต่อเนื่อง · ปิดเสียงแล้วจำค่า', async ({ page }) => {
  const errors = await open(page, 'p1-1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.cs-scene canvas')).toHaveAttribute('data-view', 'level');
  const at = () => page.evaluate(() => { const p = window.CodeSpaceStage.parts.bolt.g.position; return [p.x, p.z]; });
  expect(await at()).toEqual([-2, 0]);
  await run(page, 'robot.move(4);');
  await expect(page.locator('#cs-next')).toBeVisible({ timeout: 15000 });
  const [x, z] = await at(); expect(x).toBeCloseTo(2, 3); expect(z).toBeCloseTo(0, 3);
  await page.waitForTimeout(1200);
  const drawn = await page.evaluate(async () => { const i = window.CodeSpaceStage.parts.R.info.render, a = i.frame; await new Promise((r) => setTimeout(r, 1500)); return i.frame - a; });
  expect(drawn, 'กะพริบตาได้ช่วงสั้นๆ เท่านั้น').toBeLessThan(75);
  await page.click('#cs-sound'); await page.reload();
  await expect(page.locator('#cs-sound')).toHaveAttribute('aria-label', 'เปิดเสียง');
  expect(errors).toEqual([]);
});

for (const [w, h] of [[360, 740], [844, 390], [1100, 800]]) test(`จอ ${w}×${h}: ปุ่มรันและโค้ดอยู่ในจอ ไม่ล้นแนวนอน กล่องชนะไม่ถูกตัด`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await open(page, 'p1-7');
  const ok = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('#cs-run')).toBeInViewport({ ratio: 1 });
    const cut = await page.evaluate(() => [...document.querySelectorAll('.cs-win > *, .cs-win .acts > *')].filter((e) => { const r = e.getBoundingClientRect(), s = document.getElementById('cs-scene').getBoundingClientRect(); return r.top < s.top - 1 || r.bottom > s.bottom + 1; }).length);
    expect(cut, 'กล่องชนะไม่ถูกตัด').toBe(0);
  };
  await ok();
  await run(page, C.level('p1-7').solution);
  await expect(page.locator('#cs-next')).toBeVisible({ timeout: 15000 }); // เล่นภาพครบทุกก้าว ~6 วิ
  await ok();
});
