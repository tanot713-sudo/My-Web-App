// codespace.spec.js — เกมเขียนโค้ดกู้ยาน: ด่านแก้ได้จริง · ให้ดาวถูก · worker รายงานบรรทัดที่ผิด · เซฟ/ปลดล็อก/เฉลย
const { test, expect } = require('@playwright/test');
const C = require('../codespace-core.js');
const W = require('../codespace-web.js');
const fs = require('fs'), path = require('path');
const { prepare } = require('./helpers');

const SAVE = 'tanot:codespace:save', DRAFTS = 'tanot:codespace:drafts';
const sim = (lv, code) => C.maps(lv).map((m) => { const b = C.makeRobot(m); try { new Function('robot', code)(b.api); } catch (e) { if (!b.result().end) throw e; } return b.result(); });
const judge = (id, code) => { const lv = C.level(id); return C.judge(lv, code, sim(lv, code)); };
const upTo = (n) => Object.fromEntries(C.LEVELS.slice(0, n).map((l) => [l.id, { stars: 1, at: 1 }]));
async function open(page, id, save, py) {
  const errors = await prepare(page); if (py) await pyodide(page); // หลัง prepare — ตัวที่ผูกทีหลังชนะการบล็อกเน็ตภายนอก
  await page.addInitScript(([k, v]) => { if (window.origin !== 'null' && !sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem(k, JSON.stringify(v)); } }, [SAVE, save || upTo(6)]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/codespace.html' + (id ? '#' + id : ''));
  return errors;
}
const run = async (page, code) => { await page.fill('#cs-code', code); await page.click('#cs-run'); };
const saved = (page, k = SAVE) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), k);

/* เครื่องเทสต์ไม่มีการ์ดจอ หน้าเว็บจึงใช้ภาพ SVG เอง — เทสต์ที่ตรวจฉาก 3D ต้องบังคับ และให้เวลามากกว่าเพราะ CPU เป็นคนวาด */
const GL = { timeout: 45000 };
async function open3d(page, id, save) {
  test.setTimeout(150000);
  await page.addInitScript(() => { /** @type {any} */ (window).CODESPACE_3D = true; });
  const errors = await open(page, id, save);
  await page.waitForFunction(() => /** @type {any} */ (window).CodeSpaceStage?.kind === '3d', null, GL);
  return errors;
}

test('ทุกด่าน: เฉลยได้ 3 ดาวพอดีเป้า · โค้ดตั้งต้นไม่ผ่านเอง · จุดเริ่ม/เป้า/แร่/ป้ายอยู่บนทางเดิน', () => {
  expect(new Set(C.LEVELS.map((l) => l.id)).size).toBe(C.LEVELS.length);
  for (const lv of C.LEVELS) {
    expect(judge(lv.id, lv.solution), lv.id).toMatchObject({ pass: true, stars: 7, commands: lv.par });
    expect(judge(lv.id, lv.starter).pass, lv.id).toBe(false);
    for (const m of C.maps(lv)) for (const p of [m.start, m.goal, ...m.ore, ...m.beacon, ...(m.met || [])]) { expect(C.isOpen(m, p[0], p[1]), lv.id + p).toBe(true); expect(p[0] < m.w && p[1] < m.h).toBe(true); }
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

test('ดาว 2: ทุกด่านบังคับใช้เงื่อนไข (ทำทางเดียวไม่ผ่าน) · มอง/ยิงถูกช่อง · จับ = ใน if และคำที่ scan ไม่ตอบ', () => {
  for (const [id, code] of [['p2-1', 'robot.zap();robot.move(4);'], ['p2-1', 'robot.move(4);'], ['p2-2', 'robot.move(4);'], ['p2-3', 'robot.turnLeft();robot.move(3);'], ['p2-4', 'robot.move(3);'],
    ['p2-5', 'if (robot.read() > 5) { robot.move(4); } else { robot.turnRight(); robot.move(3); }'], ['p2-5', 'if (robot.scan() === "clear") { robot.move(4); } else { robot.turnRight(); robot.move(3); }'],
    ['p2-6', 'robot.zap();robot.move(3);robot.turnRight();robot.zap();robot.move(3);']]) expect(judge(id, code).pass, id + code).toBe(false);
  for (const ab of ['a', 'b']) expect(judge('p2-7', C.level('p2-7').solution.replace(/if \(a > b\)[\s\S]*/, `robot.charge(${ab});`)).pass).toBe(false);
  const go = (map, code) => { const b = C.makeRobot(C.maps(C.level('p2-1'))[map]); try { new Function('robot', code)(b.api); } catch (e) { /* หยุดโดยตั้งใจ */ } return b.result(); };
  expect(go(0, 'robot.scan();robot.zap();robot.scan();robot.turnLeft();robot.scan()').steps.filter((s) => s.op === 'scan').map((s) => s.v)).toEqual(['meteor', 'clear', 'rock']);
  expect(go(0, 'robot.move(1)').end.why).toBe('meteor'); expect(go(1, 'robot.zap()').end.why).toBe('miss');
  expect(C.countCommands('if (a) { robot.zap(); } else { robot.move(1); }')).toBe(3);
  expect(C.slip('let a = 1;\nif (a = 2) {}')).toEqual({ why: 'assign', line: 2 }); expect(C.slip('if (robot.scan() === "Meteor") {}')).toEqual({ why: 'word', line: 1, v: 'Meteor' });
  for (const ok of ['if (a >= 2 && b !== 3) {}', 'if (a == 1) { a = 2; }', '// if (a = 2)', 'if (robot.scan() !== "rock") {}']) expect(C.slip(ok), ok).toBeNull();
});

test('ดาว 2 เล่นจริง: เลือกดูแผนที่ · บอกเหตุที่ผิด · ปุ่มประกอบโค้ดครบด่าน 6 · จบบอสแล้วดาวเทียมครบที่ฐาน', async ({ page }) => {
  const errors = await open(page, 'p2-1', upTo(12)); const msg = page.locator('#cs-msg'), code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip').getByText(t, { exact: true });
  await expect(page.locator('.met')).toHaveCount(1); await page.locator('.cs-maps button').nth(1).click(); await expect(page.locator('.met')).toHaveCount(0); await expect(page.locator('.cs-maps [aria-pressed="true"]')).toHaveText('2');
  await key('zap()').click(); await expect(code).toHaveValue(C.level('p2-1').solution + '\n');
  for (const [text, want] of [['robot.move(4);', 'ชนอุกกาบาต'], ['robot.zap();\nrobot.move(4);', 'ไม่เหมือนแผนที่แรก'], ['if (robot.scan() = "meteor") {}', 'ใช้ === เพื่อเทียบ'], ['if (robot.scan() === "metoer") {\n  robot.zap();\n}\nrobot.move(4);', '"metoer"']]) { await run(page, text); await expect(msg, text).toContainText(want); }
  await run(page, C.level('p2-1').solution); await expect(page.locator('.cs-win .st.on')).toHaveCount(3); await page.click('#cs-next');
  await expect(page.locator('h1')).toHaveText('2. ไปทางไหนดี');
  await page.goto('/codespace.html#p2-6'); await expect(page.locator('h1')).toContainText('6.');
  for (let i = 0; i < 2; i++) {
    for (const t of ['if', 'scan()', '===', '"meteor"']) await key(t).click();
    await page.keyboard.press('ArrowDown'); await key('zap()').click(); await page.keyboard.press('ArrowDown');
    await key('move(1)').click(); await page.keyboard.type('3'); if (!i) await key('turnRight()').click();
  }
  await expect(code).toHaveValue(C.level('p2-6').solution);
  await page.click('#cs-run'); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 15000 });
  await page.goto('/codespace.html#p2-7'); await expect(page.locator('h1')).toContainText('7.'); await run(page, C.level('p2-7').solution); await expect(page.locator('.cs-win h2')).toHaveText('เรดาร์ทำงานแล้ว', { timeout: 20000 }); // เล่นภาพ ~9 วิ
  await page.click('#cs-next');
  await expect(page.locator('.cs-base .sat')).toHaveCount(7); await expect(page.locator('#cs-go')).toHaveAttribute('href', '#p3-1'); await expect(page.locator('.cs-pl')).toHaveText(['ไฟฟ้า', 'เรดาร์', 'เหมืองแร่', 'โรงงานหุ่น', 'จรวดกลับบ้าน']);
  await expect(page.locator('.cs-planet[open] .cs-lv').first()).toHaveAttribute('data-id', 'p3-1'); await expect(page.locator('.cs-planet[open]')).toHaveCount(1); await page.locator('.cs-planet summary').first().click(); await expect(page.locator('.cs-lv[data-id="p1-1"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ดาว 3: for นับเป็นคำสั่งเดียว · เขียนยาวไม่ใช้ลูปได้ไม่ครบดาว · จำนวนรอบตายตัวไม่ผ่านด่านที่ความยาวเปลี่ยน', () => {
  expect(C.countCommands('for (let i = 0; i < 3; i++) { robot.move(1); }')).toBe(2); expect(C.countCommands('while (robot.scan() === ";") {\n robot.move(1)\n}')).toBe(2); expect(C.countCommands('robot.move((1);robot.move(2);')).toBeGreaterThan(0);
  expect(judge('p3-1', 'robot.move(1);robot.turnRight();robot.move(1);robot.turnLeft();'.repeat(4)).stars).toBe(C.PASS | C.ORE);
  for (const [id, a, b] of [['p3-2', 'i < n', 'i < 3'], ['p3-3', /if[^}]*}/, 'robot.zap();'], ['p3-4', /while.*{/, 'for (let i = 0; i < 3; i++) {'], ['p3-6', 'move(i)', 'move(1)'], ['p3-7', 'i < 4', 'i < 3']]) expect(judge(id, C.level(id).solution.replace(a, b)).pass, id).toBe(false);
  expect(C.slip('while (n = 3) {}')).toEqual({ why: 'assign', line: 1 }); expect(C.slip('for (let i = 0; i < 3; i++) {}')).toBeNull();
});

test('ดาว 3 เล่นจริง: ปุ่มประกอบลูป · ลูปไม่จบบอกเหตุเร็ว · จบบอสแล้วแร่ครบที่ฐาน', async ({ page }) => {
  const errors = await open(page, 'p3-1', upTo(20)); const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip').getByText(t, { exact: true });
  await expect(page.locator('.cs-maps')).toHaveCount(0);
  await run(page, C.level('p3-1').solution); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 20000 });
  await page.goto('/codespace.html#p3-4'); await expect(page.locator('h1')).toContainText('4.'); await key('move(1)').click(); await expect(code).toHaveValue(C.level('p3-4').solution + '\n');
  await run(page, 'while (robot.scan() === "clear") {\n  robot.turnLeft();\n  robot.turnRight();\n}'); await expect(page.locator('#cs-msg')).toContainText('วนซ้ำไม่หยุด', { timeout: 20000 });
  await page.goto('/codespace.html#p3-7'); await expect(page.locator('h1')).toContainText('7.');
  await key('for').click(); await page.keyboard.type('4'); for (const t of ['if', 'scan()', '===', '"meteor"', 'zap()']) await key(t).click();
  await page.keyboard.press('ArrowDown'); await key('move(1)').click(); await key('total = total + read()').click(); await page.keyboard.press('ArrowDown'); await key('move(1)').click(); await key('charge(total)').click();
  await expect(code).toHaveValue(C.level('p3-7').solution);
  await page.click('#cs-run'); await expect(page.locator('.cs-win h2')).toHaveText('เหมืองเปิดแล้ว', { timeout: 20000 }); await expect(page.locator('.cs-win .st.on')).toHaveCount(3); await page.click('#cs-next');
  await expect(page.locator('.cs-base .heap')).toHaveCount(7); await expect(page.locator('#cs-go')).toHaveAttribute('href', '#p4-1');
  expect(errors).toEqual([]);
});

test('ดาว 4: หยิบ/วางกล่องผิดจังหวะบอกเหตุ · ฟังก์ชันที่ไม่ได้เรียก · ค่าตายตัวไม่ผ่าน', () => {
  const T1 = C.level('p4-1').solution, why = (id, code) => { const b = C.makeRobot(C.maps(C.level(id))[0]); try { new Function('robot', code)(b.api); } catch (e) { if (!b.result().end) throw e; } return (b.result().end || {}).why; };
  expect(why('p4-1', 'robot.drop();')).toBe('empty'); expect(why('p4-1', 'robot.pick();robot.pick();')).toBe('full'); expect(why('p4-1', 'robot.turnRight();robot.pick();')).toBe('nobox'); expect(why('p4-1', 'robot.pick();robot.drop();')).toBe('noslot'); expect(why('p4-1', 'robot.move(1);')).toBe('shelf');
  expect(judge('p4-1', T1.replace('robot.drop();', '')).pass).toBe(false);
  for (const [id, a, b] of [['p4-2', 'load();\nload();\nload();', 'load();\nload();\nrobot.move(1);'], ['p4-3', 'move(n)', 'move(5)'], ['p4-4', 'i < n', 'i < 2'], ['p4-5', 'return d - 5', 'return d'], ['p4-6', 'if (hasBox())', 'if (true)'], ['p4-7', 'robot.read()', '6']]) expect(judge(id, C.level(id).solution.replace(a, b)).pass, id).toBe(false);
  expect(C.slip('function go() {\n robot.move(1);\n}\ngo;')).toEqual({ why: 'call', line: 1, v: 'go' }); expect(C.slip('function go() { }\n// go();')).toMatchObject({ why: 'call' }); expect(C.slip('function go() { }\ngo();')).toBeNull();
});

test('ดาว 4 เล่นจริง: เติมท่าใหม่ด้วยปุ่ม · ลืมเรียกบอกชื่อท่า · จบบอสแล้วหุ่นช่วยงานครบ', async ({ page }) => {
  const errors = await open(page, 'p4-1', upTo(27)); const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip').getByText(t, { exact: true });
  await run(page, 'function turnAround() {\n  robot.turnRight();\n}\nrobot.pick();'); await expect(page.locator('#cs-msg')).toContainText('turnAround();', { timeout: 20000 });
  await page.click('#cs-reset'); await code.evaluate((el) => { el.focus(); el.setSelectionRange(26, 26); }); await key('turnRight()').click(); await key('turnRight()').click();
  await expect(code).toHaveValue(C.level('p4-1').solution + '\n'); await page.click('#cs-run'); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 20000 });
  await page.goto('/codespace.html#p4-7'); await expect(page.locator('h1')).toContainText('7.'); await run(page, C.level('p4-7').solution);
  await expect(page.locator('.cs-win h2')).toHaveText('โรงงานเดินเครื่องแล้ว', { timeout: 20000 }); await page.click('#cs-next'); await expect(page.locator('.cs-base .crew')).toHaveCount(7); await expect(page.locator('#cs-go')).toHaveAttribute('href', '#p5-1');
  expect(errors).toEqual([]);
});

test('ดาว 5: ช่องที่ไม่มีในรายการ · read() คืนสำเนา · charge() เทียบทั้งรายการตามลำดับ · เฉลยแบบตายตัวไม่ผ่าน', () => {
  const m = C.maps(C.level('p5-5'))[0], end = (map, code) => { const b = C.makeRobot(map); try { new Function('robot', code)(b.api); } catch (e) { if (!b.result().end) throw e; } return b.result().end; };
  expect(end(C.maps(C.level('p5-1'))[0], 'let route = [4]; robot.move(route[1]);').why).toBe('undef'); expect(end(C.maps(C.level('p5-1'))[0], 'robot.move();')).toBeNull();
  const go = 'robot.move(4);robot.turnRight();robot.move(2);'; expect(end(m, 'let a = robot.read(); a.push(1); if (robot.read().length !== 3) robot.zap();')).toBeNull();
  expect(end(m, go + 'robot.charge([7, 9]);')).toBeNull(); expect(end(m, go + 'robot.charge([9, 7]);')).toMatchObject({ why: 'charge', info: { need: '[7, 9]', got: '[9, 7]' } }); expect(end(m, go + 'robot.charge("[7, 9]");').why).toBe('charge');
  for (const [id, a, b] of [['p5-2', 'route.length', '3'], ['p5-3', 'log.push(robot.read())', 'log.push(3)'], ['p5-4', 'nums[i] > best', 'i < 1'], ['p5-5', '> 5', '> 4'], ['p5-6', '"L"', '"X"'], ['p5-7', 'f > 5', 'f > 0']]) expect(judge(id, C.level(id).solution.replace(a, b)).pass, id).toBe(false);
  expect(C.sign([5, 4, 5, 2])).toEqual(['5 4', '5 2']); expect(C.sign(7)).toEqual(['7']);
});

test('ดาว 5 เล่นจริง: ป้ายแสดงรายการ · บอกเหตุเมื่อเกินช่อง · จบเกมแล้วจรวดครบทุกชิ้น', async ({ page }) => {
  const errors = await open(page, 'p5-2', upTo(34)); const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip').getByText(t, { exact: true });
  await run(page, 'let route = robot.read();\nrobot.move(route[7]);'); await expect(page.locator('#cs-msg')).toContainText('เริ่มนับจาก 0', { timeout: 20000 }); await expect(page.locator('.sig tspan')).toHaveText(['5 4', '3']);
  await page.goto('/codespace.html#p5-7'); await expect(page.locator('h1')).toContainText('7.');
  await key('for').click(); await key('route.length').click(); for (const t of ['move(route[i])', 'let f = read()', 'if', 'f > 5', 'fuel.push(f)']) await key(t).click();
  await page.keyboard.press('ArrowDown'); await key('turnRight()').click(); await page.keyboard.press('ArrowDown'); await key('charge(fuel)').click();
  await expect(code).toHaveValue(C.level('p5-7').solution); await page.click('#cs-run');
  await expect(page.locator('.cs-win h2')).toHaveText('Bolt ได้กลับบ้านแล้ว', { timeout: 20000 }); await expect(page.locator('.cs-win .st.on')).toHaveCount(3); await page.click('#cs-next');
  await expect(page.locator('.cs-base .rk')).toHaveCount(7); await expect(page.locator('#cs-go')).toHaveAttribute('href', '#web'); // จบชุด = ปุ่มพาไปชุดถัดไป
  expect(errors).toEqual([]);
});

/* ── ชุด Python: Pyodide จริงจาก npm (รุ่นเดียวกับ CDN ที่หน้าเว็บใช้) ── */
const P = require('../codespace-py.js'), PYO = path.join(path.dirname(require.resolve('pyodide/package.json')));
const pyodide = (page) => page.route('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/**', (r) => r.fulfill({ path: path.join(PYO, r.request().url().split('/').pop()), headers: { 'access-control-allow-origin': '*' } }));
const pyDone = (n) => Object.fromEntries(P.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Python: รุ่น Pyodide ตรงกับหน้าเว็บ · นับคำสั่งแบบบรรทัด · จุดพลาดที่พบบ่อย', () => {
  expect(require('pyodide/package.json').version).toBe(/v([\d.]+)\/full/.exec(fs.readFileSync(path.join(__dirname, '..', 'py-runner-worker.js'), 'utf8'))[1]);
  for (const l of P.LEVELS) { expect(P.count(l.solution), l.id).toBe(l.par); expect(P.slip(l.solution), l.id).toBeNull(); for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(P.TEXT[g][l.id + k], g + l.id + k).toBeTruthy(); }
  expect(P.count('# x\n\nif a:\n    b()\nelse:\n    c(1,\n      2); d()')).toBe(4); expect(P.count('  # ว่าง\n')).toBe(0);
  expect(P.slip('def go():\n    robot.move(1)\n# go()')).toMatchObject({ why: 'pycall', v: 'go' }); expect(P.slip('if robot.scan() == "metor":')).toMatchObject({ why: 'word', v: 'metor' });
});

test('Python เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · โค้ดตั้งต้นไม่ผ่าน · งูที่ฐานครบ 15 ข้อ', async ({ page }) => {
  test.setTimeout(240000); const errors = await open(page, 'y1', pyDone(14), true); const left = await page.evaluate(async ([starters]) => { // ตรวจโค้ดตั้งต้นใน worker ตัวจริงโดยไม่เล่นภาพ
    const w = new Worker('codespace-py-worker.js'), wait = (t) => new Promise((ok) => w.addEventListener('message', function f(e) { if (e.data.type === t || (!t && e.data.result)) { w.removeEventListener('message', f); ok(e.data); } }));
    const r = wait('ready'); w.postMessage({ type: 'init' }); await r; const out = {};
    for (const l of window.CodeSpacePy.LEVELS) { const rs = []; for (let i = 0; i < window.CodeSpace.maps(l).length; i++) { const p = wait(); w.postMessage({ job: 1, level: l.id, map: i, code: starters[l.id] }); const d = await p; rs.push(d.error ? { ...d.result, error: d.error } : d.result); } out[l.id] = window.CodeSpace.judge(l, starters[l.id], rs, window.CodeSpacePy.count).pass; }
    w.terminate(); return out;
  }, [Object.fromEntries(P.LEVELS.map((l) => [l.id, l.starter]))]);
  expect(Object.entries(left).filter((x) => x[1])).toEqual([]);
  for (const l of P.LEVELS) { await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter); await run(page, l.solution); await expect(page.locator('.cs-win .st.on'), l.id).toHaveCount(3, { timeout: 25000 }); }
  await expect(page.locator('.cs-win h2')).toHaveText('Bolt พูด Python ได้แล้ว'); await page.click('#cs-next'); await expect(page.locator('.cs-base .sn')).toHaveCount(15); await expect(page.locator('#cs-pick b')).toHaveText('Python');
  expect(errors).toEqual([]);
});

test('Python: ปุ่มประกอบโค้ดกับย่อหน้าออก · Enter คงย่อหน้า · บอกจุดผิดเป็นบรรทัด · ลูปไม่จบแล้วรันใหม่ได้', async ({ page }) => {
  test.setTimeout(90000); await open(page, 'y15', pyDone(14), true); const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip').getByText(t, { exact: true });
  for (const t of ['for', 'move(step)', 'f = read()', 'if', 'f > 5', 'fuel.append(f)']) await key(t).click(); await page.click('#cs-out'); await key('turn_right()').click(); await page.click('#cs-out'); await key('charge(fuel)').click();
  await expect(code).toHaveValue(P.level('y15').solution);
  await page.goto('/codespace.html#y1'); await expect(page.locator('h1')).toContainText('1.'); await code.fill(''); await page.keyboard.type('if True:\nrobot.move(1)\nrobot.move(3)'); await expect(code).toHaveValue('if True:\n    robot.move(1)\n    robot.move(3)');
  await page.keyboard.press('Enter'); await page.keyboard.press('Backspace'); await expect(code).toHaveValue('if True:\n    robot.move(1)\n    robot.move(3)\n');
  for (const [src, at, msg] of [['robot.turnRight()', 1, 'robot.turn_right()'], ['robot.move(1)\nif True\n    robot.move(1)', 2, ':'], ['if True:\nrobot.move(1)', 2, 'ย่อหน้า'], ['x = 1\nrobot.move(y)', 2, 'y']]) { await run(page, src); await expect(page.locator('#cs-msg')).toContainText('บรรทัด ' + at, { timeout: 20000 }); await expect(page.locator('#cs-msg')).toContainText(msg); }
  await run(page, 'while True:\n    pass'); await expect(page.locator('#cs-msg')).toContainText('วนซ้ำไม่หยุด', { timeout: 20000 }); await run(page, 'robot.move(4)'); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 25000 });
});

test('Python โหลดไม่ได้: บอกเหตุและลองใหม่ได้', async ({ page }) => {
  await open(page, 'y1'); await run(page, 'robot.move(4)'); await expect(page.locator('#cs-msg')).toContainText('โหลด Python ไม่ได้', { timeout: 15000 });
  await pyodide(page); await page.click('#cs-run'); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 25000 });
});

/* ── Python ตอนที่ 2 ห้องเสบียง (codespace-pyd.js) ── */
const D = require('../codespace-pyd.js'), pydDone = (n) => ({ ...pyDone(15), ...Object.fromEntries(D.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 2 }])) });

test('ห้องเสบียง: ข้อความครบสองภาษา · ตัวเทียบบอกถูกว่าผิดตรงไหน', () => {
  for (const l of D.LEVELS) for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(D.TEXT[g][l.id + k], g + l.id + k).toBeTruthy(); expect(Object.keys(D.TEXT.en)).toEqual(Object.keys(D.TEXT.th));
  const why = (w, out, saved = {}) => (D.compare(typeof w === 'string' ? { out: w, saved: {} } : { out: '', saved: w }, { out, saved }) || {}).why;
  expect([why('a\nb', 'a\nb\n'), why('a', ''), why('a\nb', 'a\n\nb\n'), why('a\nb', 'a\n'), why('a', 'a\nb'), why('a', 'c')]).toEqual([undefined, 'dquiet', 'dblank', 'dless', 'dmore', 'dprint']);
  expect([why({ f: 'a\nb\n' }, '', { f: 'a\nb' }), why({ f: 'a\nb\n' }, ''), why({ f: 'a\nb\n' }, '', { f: 'ab' }), why({ f: 'a\nb\n' }, '', { f: 'x' })]).toEqual([undefined, 'dfile0', 'dnl', 'dsaved']);
});

for (const [start, from, won] of [['y16', 0, 'สมุดเสบียงเรียบร้อยแล้ว'], ['y26', 10, 'กัปตันได้รายงานซ่อมบำรุงแล้ว'], ['y36', 20, 'ข้อมูลไหลเข้าคลังเองได้แล้ว']]) test('ห้องเสบียง/ซ่อมบำรุงเล่นจริงจาก ' + start + ': เฉลยทุกด่านได้ 3 ดาว · โค้ดตั้งต้นไม่ผ่าน · ปุ่มช่วยพิมพ์พอทุกด่าน · จบแล้วกลับฐานเห็นทุกตอน', async ({ page }) => {
  test.setTimeout(150000); const errors = await open(page, start, pydDone(from + 9), true), win = page.locator('.cs-win .st.on'), msg = page.locator('#cs-msg'), code = page.locator('#cs-code');
  for (const l of D.LEVELS.slice(from, from + 10)) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter);
    for (const b of await page.locator('.cs-keys .chip:not(#cs-out)').all()) { const t = await b.textContent(); const step = ({ y25: [[/"w"/, 2]], y35: [[/"w"/, 2]], y30: [[/seen.add/, 1]], y36: [[/^for/, 1]], y38: [[/^else/, 1]], y44: [[/^except/, 1]], y45: [[/^else/, 1], [/"w"/, 3], [/^print/, 1]] }[l.id] || []).find((x) => x[0].test(t));
      for (let k = step ? step[1] : 0; k; k--) await page.click('#cs-out'); if ({ y40: /^print/, y43: /^json/ }[l.id]?.test(t)) await page.evaluate(() => { const c = document.getElementById('cs-code'); c.setSelectionRange(c.value.length, c.value.length); });
      if (l.id === 'y33' && /^mtbf/.test(t)) break; await b.click(); }
    if (l.id === 'y33') { const chip = page.locator('.cs-keys .chip'), tap = (k) => chip.filter({ hasText: k }).last().click(); await page.fill('#cs-code', l.starter); await page.evaluate((n) => document.getElementById('cs-code').setSelectionRange(n, n), l.caret[0]); await chip.filter({ hasText: /^mttr/ }).click(); await chip.filter({ hasText: /^sum/ }).click(); await tap(/^\/$/); await tap(/^len/); await tap(/^mtbf/); await tap(/^\(month/); await tap(/^\/$/); await tap(/^len/); }
    await expect(code, l.id).toHaveValue(l.solution); await page.fill('#cs-code', l.starter);
    await page.click('#cs-run'); await expect(msg, l.id).not.toBeEmpty({ timeout: 25000 }); await run(page, l.solution); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await expect(page.locator('#cs-won')).toHaveText(won); await page.click('#cs-next'); await expect(page.locator('.cs-planet')).toHaveCount(4); await expect(page.locator('.cs-planet[open] .cs-lv')).toHaveCount(10); await expect(page.locator('.cs-base .sn')).toHaveCount(15); expect(errors).toEqual([]);
});

test('ห้องเสบียง: บอกจุดผิดเป็นภาษาคน · คำตอบตายตัวไม่ได้ดาวที่ 2 · ลูปไม่จบแล้วรันใหม่ได้', async ({ page }) => {
  test.setTimeout(120000); await open(page, 'y16', pydDone(29), true); const msg = page.locator('#cs-msg'), win = page.locator('.cs-win .st.on');
  const bad = async (id, src, has) => { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(msg, src).toContainText(has, { timeout: 25000 }); };
  await bad('y16', 'stock = {"fish": 5}\nprint(stock["fsh"])', 'ไม่มีชื่อ fsh'); await expect(msg).toContainText('บรรทัด 2'); await bad('y16', '# ว่าง', 'ยังไม่');
  await bad('y20', 'print("5" + 1)', 'แปลงด้วย int()'); await bad('y20', 'print(int("fish"))', "'fish' เป็นตัวเลขไม่ได้"); await bad('y21', 'print(open("stok.txt").read())', 'ไม่มีไฟล์ stok.txt'); await bad('y21', 'for line in open("stock.txt"):\n    print(line)', 'บรรทัดว่างเกิน');
  await bad('y22', D.level('y22').starter, 'except'); await bad('y24', 'with open("list.txt") as f:\n    pass', 'ไม่มีไฟล์ list.txt'); await bad('y24', D.level('y24').solution.replace('\\n', ''), 'ติดกันเป็นบรรทัดเดียว'); await bad('y25', 'with open("raw.txt") as f:\n    f.write("x")', 'เปิดด้วย "w"'); await bad('y18', 'stock = {"a": 1}\nfor a, b in stock:\n    print(a)', 'จำนวนชื่อกับจำนวนค่า');
  await bad('y41', D.level('y41').solution.replace('"a"', '"w"'), 'log.txt ยังไม่ตรง'); await bad('y42', D.level('y42').solution.replace('            last = n\n', ''), 'last.txt ยังเหมือนเดิม');
  await bad('y16', 'while True:\n    pass', 'วนซ้ำไม่หยุด'); await run(page, 'print(5)'); await expect(win).toHaveCount(2, { timeout: 25000 });
});

/* ── ชุด SQL (codespace-sql.js): SQLite จริงใน worker ── */
const Q = require('../codespace-sql.js'), sqlDone = (n) => Object.fromEntries(Q.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('SQL: ข้อความครบสองภาษา · ตัวเทียบผลบอกถูกว่าผิดตรงไหน · นับคำหลักไม่รวมคอมเมนต์/ข้อความ', () => {
  for (const l of Q.LEVELS) for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(Q.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
  expect(Object.keys(Q.TEXT.en)).toEqual(Object.keys(Q.TEXT.th));
  const w = { cols: ['name', 'job'], rows: [['a', 'x'], ['b', 'y']] }, why = (cols, rows, o) => (Q.diff(w, { cols, rows }, o) || {}).why;
  expect(why(['name', 'job'], [['b', 'y'], ['a', 'x']])).toBeUndefined(); expect(why(['name', 'job'], [['b', 'y'], ['a', 'x']], true)).toBe('qorder'); expect(why(['job', 'name'], [['x', 'a'], ['y', 'b']])).toBe('qswap');
  expect(why(['name'], [['a']])).toBe('qcols'); expect(why(['name', 'id'], [['a', 1], ['b', 2]])).toBe('qcol'); expect(why(['name', 'job'], [['a', 'x']])).toBe('qfew'); expect(why([], [])).toBe('qnone');
  expect(Q.count("SELECT 'from' -- where\nFROM crew ORDER  BY id")).toBe(3);
});

test('SQL เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · โค้ดตั้งต้นไม่ผ่าน · จบคดีเจอแมว · รอยเท้าที่ฐาน', async ({ page }) => {
  test.setTimeout(120000); const errors = await open(page, 'q1', sqlDone(27)), win = page.locator('.cs-win .st.on'), msg = page.locator('#cs-msg');
  for (const l of Q.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    await page.click('#cs-run'); await expect(msg, l.id).not.toBeEmpty({ timeout: 15000 }); if (l.part < 3) await run(page, l.solution); else { if (l.caret) await page.locator('#cs-code').evaluate((t, n) => t.setSelectionRange(n, n), l.caret[0]); for (const k of l.type) await page.locator('.cs-keys').getByRole('button', { name: k.trim(), exact: true }).click(); await page.click('#cs-run'); } await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
    if (l.id === 'q10') { await expect(page.locator('.sq-view td')).toHaveText('Nibs'); await expect(page.locator('.sq-cat')).toBeVisible(); }
  }
  await expect(page.locator('#cs-won')).toHaveText('รู้แล้วว่าแต่ละดาวขนได้มากสุดเท่าไร'); await page.click('#cs-next'); await expect(page.locator('.cs-planet')).toHaveCount(3); await expect(page.locator('.cs-planet[open] .cs-lv')).toHaveCount(10);
  await expect(page.locator('.cs-base .pw')).toHaveCount(10); await expect(page.locator('.cs-base .cat')).toHaveCount(1); await expect(page.locator('#cs-pick b')).toHaveText('SQL'); await expect(page.locator('#cs-pick b')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('SQL: ปุ่มประกอบคำสั่งขึ้นบรรทัดให้ · ดูหน้าสมุดได้ · บอกจุดผิด · คำตอบตายตัวไม่ได้ดาวที่ 2 · วนไม่จบแล้วรันใหม่ได้', async ({ page }) => {
  test.setTimeout(60000); await open(page, 'q6', sqlDone(9)); const code = page.locator('#cs-code'), msg = page.locator('#cs-msg'), view = page.locator('.sq-view');
  await code.fill("SELECT crew_id FROM doors\nWHERE room = 'power'\nORDER BY hour"); for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); await expect(code).toHaveValue(Q.level('q6').solution);
  await page.evaluate(() => { location.hash = 'q9'; }); await page.locator('.sq-tabs button', { hasText: 'crew' }).click(); await expect(view.locator('tbody tr')).toHaveCount(7);
  for (const [src, at, has] of [['SELECT * FROM crews', 1, 'crews'], ['SELECT name\nFROM crew\nWHERE job = engineer', 3, 'engineer'], ["SELECT name FROM crew WHERE job = 'x", 1, 'คำพูด'], ['SELECT id FROM doors JOIN crew ON crew.id = crew_id', 1, 'crew.id']]) { await run(page, src); await expect(msg).toContainText('บรรทัด ' + at, { timeout: 15000 }); await expect(msg).toContainText(has); }
  await page.evaluate(() => { location.hash = 'q7'; }); await run(page, 'WITH RECURSIVE a(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM a) SELECT COUNT(*) FROM a'); await expect(msg).toContainText('นานเกินไป', { timeout: 15000 });
  await run(page, 'SELECT 5'); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 15000 });
});

test('SQL ตอนแก้สมุด: บอกว่าแก้/ลบเกินกี่แถว · ยังไม่เปลี่ยน · โครงตารางผิดตรงไหน · รหัสตายตัวไม่ได้ดาวที่ 2 · จบคดีแล้วตอนใหม่เปิด', async ({ page }) => {
  test.setTimeout(60000); await open(page, 'q12', sqlDone(17)); const msg = page.locator('#cs-msg'), win = page.locator('.cs-win .st.on');
  const bad = async (id, src, has) => { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(msg, src).toContainText(has, { timeout: 15000 }); };
  await bad('q12', "UPDATE cargo SET room = 'power'", 'โดนไป 6 แถว ต้องเป็น 1 แถว'); await expect(page.locator('.sq-view tbody tr')).toHaveCount(7);
  await bad('q12', 'SELECT * FROM cargo', 'ยังไม่เปลี่ยน'); await bad('q13', 'DELETE FROM cargo', 'โดนไป 7 แถว');
  await bad('q11', "INSERT INTO cargo VALUES (8, 'cat bed', 'sleep')", '4 คอลัมน์ แต่ใส่มา 3 ค่า'); await bad('q11', "INSERT INTO cargo VALUES (1, 'cat bed', 'sleep', 4)", 'ยังไม่ตรงโจทย์'); await bad('q11', "DELETE FROM cargo", 'แค่เพิ่มของใหม่'); await bad('q11', 'INSERT INTO cargo', 'ยังเขียนไม่จบ');
  await bad('q14', 'SELECT food FROM meals WHERE crew_id = NULL', 'ได้ 0 แถว'); await bad('q16', 'SELECT crew_id, COUNT(*) FROM doors WHERE COUNT(*) > 1 GROUP BY crew_id', 'HAVING');
  await bad('q17', 'SELECT 1', 'ยังไม่มีหน้า visits'); await bad('q17', 'CREATE TABLE visits (id INTEGER PRIMARY KEY, name TEXT)', 'ขาดคอลัมน์ hour'); await bad('q17', 'CREATE TABLE visits (id INTEGER PRIMARY KEY, name TEXT, hour TEXT)', 'hour ต้องเป็นชนิด INTEGER'); await bad('q17', 'CREATE TABLE visits (id INTEGER, name TEXT, hour INTEGER)', 'PRIMARY KEY');
  await page.evaluate(() => { location.hash = 'q12'; }); await run(page, "UPDATE cargo SET room = 'power' WHERE id = 2"); await expect(win).toHaveCount(2, { timeout: 15000 });
  await page.evaluate((v) => { localStorage.setItem('tanot:codespace:save', JSON.stringify(v)); location.hash = 'sql'; }, sqlDone(10)); await expect(page.locator('.cs-planet[open] .cs-lv').first()).toHaveAttribute('data-id', 'q11'); await expect(page.locator('.cs-lv.next')).toHaveAttribute('data-id', 'q11'); await expect(page.locator('.cs-sum')).toHaveCount(0);
});

/* ── ชุด Node.js (codespace-node.js): Node จำลองใน worker ── */
const N = require('../codespace-node.js'), nodeDone = (n) => Object.fromEntries(N.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));
const node = (code, i = 0, asks = []) => N.makeNode(new Function('require', 'console', 'process', 'module', code), N.DISKS[i], asks, 60);

test('Node: ข้อความครบสองภาษา · Node จำลองตอบเหมือนของจริงในเรื่องที่ด่านใช้', async () => {
  for (const l of N.LEVELS) for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(N.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
  expect(Object.keys(N.TEXT.en)).toEqual(Object.keys(N.TEXT.th));
  expect((await node("require('fs').readFileSync('no.txt')")).error).toMatchObject({ code: 'ENOENT', v: 'no.txt' }); expect((await node("require('left-pad')")).error).toMatchObject({ code: 'MODULE' });
  const srv = (body, more = '.listen(3000)') => `require('http').createServer(async (req, res) => {${body}})${more};`;
  expect((await node(srv('res.end({})'), 0, ['GET /'])).error).toMatchObject({ code: 'TYPE', v: 'object' }); expect((await node(srv("res.end(require('fs/promises').readFile('signal.txt'))"), 0, ['GET /'])).error).toMatchObject({ v: 'promise' });
  expect((await node(srv("res.writeHead(201); res.write('a'); res.end(req.method)"), 0, ['PUT /x'])).replies).toEqual([{ ask: 'PUT /x', status: 201, body: 'aPUT' }]); expect((await node(srv(''), 0, ['GET /'])).replies[0].silent).toBe(true); expect((await node(srv('', ''), 0, ['GET /'])).listening).toBe(false);
  const a = await node(srv("res.end('{\"a\": 1}')"), 0, ['GET /']), b = await node(srv("res.end('{\"a\":1}')"), 0, ['GET /']); expect(N.compare(a, b)).toBeNull();
});

test('Node ตอนที่ 2: เฉลยให้ผลเดียวกับ Node จริงที่ต่อเซิร์ฟเวอร์จริง ทั้งสองโลก', async () => {
  const http = require('http'), { spawn } = require('child_process'), Async = Object.getPrototypeOf(async () => {}).constructor;
  for (const w of [0, 1]) {
    const srv = http.createServer((q, s) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { const a = N.api(N.WORLDS[w], q.method, N.HOST + q.url, q.headers, b); s.writeHead(a[0], { 'content-type': 'application/json' }); s.end(JSON.stringify(a[1])); }); });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(0))); const host = 'http://127.0.0.1:' + /** @type {any} */ (srv.address()).port;
    for (const l of N.LEVELS.slice(10, 17)) {
      const out = await new Promise((ok) => { const p = spawn(process.execPath, ['--input-type=module', '-e', l.solution.replace(N.HOST, host)], { env: { PATH: process.env.PATH, API_KEY: N.WORLDS[w].key } }); let t = ''; p.stdout.on('data', (c) => { t += c; }); p.stderr.on('data', (c) => { t += c; }); p.on('close', () => ok(t.trim())); });
      const sim = await N.makeNode(new Async('require', 'console', 'process', 'module', 'fetch', l.solution), N.DISKS[w], [], 60, w); expect(sim.error, l.id).toBeNull(); expect(sim.logs.join('\n'), l.id + w).toBe(out);
    }
    await new Promise((ok) => srv.close(ok));
  }
});

test('Node เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · โค้ดตั้งต้นไม่ผ่าน · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · ยานที่ฐาน', async ({ page }) => {
  test.setTimeout(120000); const errors = await open(page, 'n1', nodeDone(17)), win = page.locator('.cs-win .st.on'), msg = page.locator('#cs-msg');
  for (const l of N.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    if (!['n10', 'n14'].includes(l.id)) { for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.fill('#cs-code', l.starter); }
    await page.click('#cs-run'); await expect(msg, l.id).not.toBeEmpty({ timeout: 15000 }); await run(page, l.solution); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await expect(page.locator('.sq-view .good')).toHaveCount(1); await page.click('#cs-next'); await expect(page.locator('.cs-base .fl')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Node.js');
  expect(errors).toEqual([]);
});

test('Node: จอบอกว่าต้องตอบอะไร · บอกจุดผิดพร้อมบรรทัด · ตอบตายตัวไม่ได้ดาวที่ 2 · วนไม่จบแล้วรันใหม่ได้', async ({ page }) => {
  test.setTimeout(60000); await open(page, 'n6', nodeDone(17)); const msg = page.locator('#cs-msg'), sol = N.level('n6').solution;
  await expect(page.locator('.sq-view tbody tr')).toHaveCount(2); await expect(page.locator('.sq-view tbody tr').nth(1)).toContainText('404 not found');
  for (const [src, has, at] of [[sol.replace('404', '400'), '404', 0], [sol.replace("end('not", "ends('not"), 'res.ends', 7], [sol.replace("'http'", "'htp'"), 'htp', 1], [sol.replace("('not found')", "('not found'"), 'วงเล็บ', 7]]) { await run(page, src); await expect(msg).toContainText(has, { timeout: 15000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at); }
  await run(page, sol.replace("req.url === '/'", "req.url !== '/moon'")); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 15000 });
  for (const [id, a, b, has] of [['n11', 'await fetch', 'fetch', 'await หน้า fetch'], ['n11', '/ships', '/shps', 'ตอบ 404'], ['n11', 'API +', "'https://evil.test' +", 'ไม่มีปลายทาง'], ['n13', ' + planet)', ')', 'ตอบ 400'], ['n15', "  method: 'POST',\n", '', 'method เป็น POST'], ['n15', "  headers: { 'Content-Type': 'application/json' },\n", '', 'ตอบ 415'], ['n16', "'Bearer ' + ", '', 'ตอบ 401'], ['n17', 'page = data.next;', '', 'วนไม่หยุด']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, N.level(id).solution.replace(a, b)); await expect(msg, id + b).toContainText(has, { timeout: 15000 }); }
  await page.evaluate(() => { location.hash = 'n16'; }); await page.locator('.sq-tabs button, .sq-view').first().waitFor(); await run(page, N.level('n16').solution.replace('process.env.API_KEY', "'moon-42'")); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 15000 });
  await page.evaluate(() => { location.hash = 'n4'; }); await run(page, 'while (true) {}'); await expect(msg).toContainText('วนไม่หยุด', { timeout: 15000 }); await run(page, N.level('n4').solution); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 15000 });
});

/* ── ชุด Git (codespace-git.js): Git จำลอง ── */
const G = require('../codespace-git.js'), gitDone = (n) => Object.fromEntries(G.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Git: ข้อความครบสองภาษา · Git จำลองให้ผลเหมือน Git จริง', async ({}, info) => {
  for (const l of G.LEVELS) for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(G.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
  expect(Object.keys(G.TEXT.en)).toEqual(Object.keys(G.TEXT.th));
  const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), home = info.outputPath('git'); fs.mkdirSync(home, { recursive: true });
  const env = { PATH: process.env.PATH, HOME: home, GIT_CEILING_DIRECTORIES: home, GIT_CONFIG_NOSYSTEM: '1', GIT_EDITOR: 'true', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.com' }; fs.writeFileSync(path.join(home, '.gitconfig'), '[init]\n\tdefaultBranch = main\n');
  const more = [['g4', 'git add .\ngit commit -m x'], ['g9', 'git reset --hard HEAD~1'], ['g10', 'git merge test'], ['g10', 'git merge test\ngit switch test'], ['g10', 'git merge test\ngit merge --abort'], ['g10', 'git merge test\ngit commit -m x'], ['g7', 'git switch main'], ['g7', 'git commit -am z\ngit switch main\ngit merge test'], ['g8', 'echo "mine" > shield.txt\ngit merge test'], ['g8', 'echo "mine" > shield.txt\ngit switch test'],
    ['g5', 'git add map.txt\ngit restore map.txt'], ['g5', 'git add map.txt\ngit restore --staged map.txt'], ['g3', 'git switch -c new'], ['g5', 'rm map.txt\ngit add .\ngit commit -m gone'], ['g6', 'git reset HEAD~1'], ['g6', 'git switch -c main'], ['g8', 'echo "hi" > note.txt\ngit add .\ngit commit -m n\ngit merge test'], ['g10', 'git merge test\necho "Home" > course.txt\ngit commit -am done'],
    ['g11', 'git clone https://example.com/nope.git'], ['g11', G.level('g11').solution + '\ncd ship\necho "x" > x.txt\ngit add .\ngit commit -m x\ngit push'], ['g11', G.level('g11').solution + '\ngit push'], ['g12', 'echo "*.txt" > .gitignore\ngit add .\ngit commit -m a'], ['g12', 'echo "key.txt" > .gitignore\ngit add key.txt'], ['g12', 'git push'], ['g12', 'git push origin main'], ['g12', 'git pull'],
    ['g13', 'git remote add origin https://example.com/ship.git\ngit push'], ['g13', 'git remote add origin https://example.com/nope.git\ngit push -u origin main'], ['g13', 'git remote add origin https://example.com/nope.git\ngit remote set-url origin https://example.com/ship.git\ngit push origin main\ngit push'], ['g13', 'git remote add origin https://example.com/ship.git\ngit push -u origin mian'],
    ['g14', 'git push'], ['g14', 'git merge origin/main'], ['g14', 'git fetch'], ['g14', 'git fetch\ngit merge origin/main'], ['g14', 'echo "mine" > map.txt\ngit pull'], ['g14', 'echo "mine" > map.txt\ngit commit -am m\ngit pull --no-rebase'], ['g14', 'git switch -c a\ngit pull'], ['g14', 'git switch -c a\ngit pull origin main'],
    ['g15', 'git push'], ['g15', 'git pull'], ['g15', 'git pull --no-rebase\ngit push'], ['g15', 'git push --force'], ['g15', 'git fetch\ngit push'], ['g16', 'git push'], ['g16', 'git push origin lamp\ngit push'], ['g16', 'git push -u origin main'], ['g17', 'git switch radar'], ['g17', 'git fetch\ngit merge radar'], ['g17', 'git fetch\ngit switch -c radar\ngit push'], ['g17', 'git pull\ngit merge origin/radar\ngit push'], ['g18', 'git commit -am x\ngit push']];
  const crew = `far() { git init -q --bare "$FAR"; }
mia() { ( rm -rf "$FAR.mia"; git clone -q "$FAR" "$FAR.mia" 2>/dev/null; cd "$FAR.mia"; git switch -q "$1" 2>/dev/null || git switch -q -c "$1" 2>/dev/null; echo "$3" > "$2"; git add .; git commit -q -m "$4"; git push -q origin "$1" ) }
gh() { if [ "$2" = merge ]; then b=$(git branch --show-current); ( rm -rf "$FAR.hub"; git clone -q "$FAR" "$FAR.hub"; cd "$FAR.hub"; git merge -q --no-ff -m pr "origin/$b"; git push -q origin main ); fi; }
[ -d ship ] && [ "$IN" = 1 ] && cd ship
`;
  for (const [i, [id, code]] of G.LEVELS.map((l) => [l.id, l.solution]).concat(more).entries()) {
    const l = G.level(id), cwd = path.join(home, 'r' + i), far = cwd + '.git', E = { ...env, FAR: far, IN: '', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'url.' + far + '.insteadOf', GIT_CONFIG_VALUE_0: 'https://example.com/ship.git', GIT_ALLOW_PROTOCOL: 'file' }, dir = () => fs.existsSync(path.join(cwd, 'ship')) ? path.join(cwd, 'ship') : cwd, git = (...a) => spawnSync('git', a, { cwd: dir(), env: E, encoding: 'utf8' }).stdout.trim(), sh = (c) => spawnSync('bash', ['-c', crew + c], { cwd, env: E, encoding: 'utf8' }); fs.mkdirSync(cwd); sh(l.setup);
    let err = false; for (const c of code.split('\n')) { if (c === 'cd ship') { E.IN = '1'; continue; } const r = sh(c); if (r.status && !/CONFLICT/.test(r.stdout)) { err = true; break; } }
    const rows = (s) => s.split('\n').filter(Boolean), mark = (s) => s.trim().replace(/>>>>>>> .*/, '>'), real = { err, head: git('symbolic-ref', '--short', 'HEAD'), files: {}, b: {} }, x = G.run(code, G.run(l.setup).repo), r = x.repo, sim = { err: !!x.error, head: r.init ? r.head : '', files: {}, b: {} };
    for (const f of fs.readdirSync(dir()).filter((n) => n !== '.git')) real.files[f] = mark(fs.readFileSync(path.join(dir(), f), 'utf8')); for (const f of Object.keys(r.files)) sim.files[f] = mark(r.files[f]);
    for (const b of rows(git('for-each-ref', '--format=%(refname:short)', 'refs/heads'))) real.b[b] = [Object.fromEntries(rows(git('ls-tree', '--name-only', b)).map((f) => [f, git('show', b + ':' + f)])), git('rev-list', '--parents', '-n1', b).split(' ').length - 1];
    for (const b of Object.keys(r.branches)) if (r.branches[b]) sim.b[b] = [r.commits[r.branches[b]].tree, r.commits[r.branches[b]].parents.length];
    const log = (...a) => rows(git('log', '--format=%s', ...a)).length, count = (id) => { const s = new Set(), go = (x) => { if (!s.has(x)) { s.add(x); r.commits[x].parents.forEach(go); } }; go(id); return s.size; }; real.far = {}; sim.far = {}; real.track = {}; sim.track = {}; real.up = rows(git('for-each-ref', '--format=%(refname:short) %(upstream:short)', 'refs/heads')).filter((x) => / ./.test(x)).sort(); sim.up = Object.keys(r.up).filter((b) => r.branches[b]).map((b) => b + ' ' + r.up[b]).sort();
    if (r.far) { for (const b of rows(git('--git-dir=' + far, 'for-each-ref', '--format=%(refname:short)', 'refs/heads'))) real.far[b] = [Object.fromEntries(rows(git('--git-dir=' + far, 'ls-tree', '--name-only', b)).map((f) => [f, git('--git-dir=' + far, 'show', b + ':' + f)])), rows(git('--git-dir=' + far, 'log', '--format=%s', b)).length]; for (const b of Object.keys(r.far.branches)) sim.far[b] = [r.commits[r.far.branches[b]].tree, count(r.far.branches[b])]; }
    for (const b of rows(git('for-each-ref', '--format=%(refname:lstrip=2)', 'refs/remotes')).filter((x) => !/HEAD/.test(x))) real.track[b] = log(b); for (const b of Object.keys(r.track)) sim.track[b] = count(r.track[b]);
    expect.soft(sim, id + ': ' + code).toEqual(real);
  }
});

test('Git เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · ประตูเวลาที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'g1', gitDone(17)), win = page.locator('.cs-win .st.on');
  for (const l of G.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(''); await expect(page.locator('.sq-view table').first()).toBeVisible();
    for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await expect(page.locator('.gt-dot')).toHaveCount(3); await expect(page.locator('.sq-view')).toContainText('รวมแล้ว'); await page.click('#cs-next'); await expect(page.locator('.cs-base .gl')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Git');
  expect(errors).toEqual([]);
});

test('Git: บอกจุดผิดพร้อมบรรทัด · ไฟล์ชนกันเห็นข้างใน · ล้างประวัติแทน revert ไม่ได้ดาวที่ 2', async ({ page }) => {
  test.setTimeout(60000); await open(page, 'g10', gitDone(17)); const msg = page.locator('#cs-msg');
  await run(page, 'git merge test'); await expect(msg).toContainText('course.txt ชนกัน'); await expect(page.locator('.sq-view .bad')).toContainText('<<<<<<< HEAD');
  for (const [src, has, at] of [['git merge tset', 'tset', 1], ['git merge test\ngit comit -m "a"', 'git comit', 2], ['echo "Home > course.txt', 'คำพูด', 1]]) { await run(page, src); await expect(msg).toContainText(has); await expect(msg).toContainText('บรรทัด ' + at); }
  await page.evaluate(() => { location.hash = 'g4'; }); await run(page, 'git add .\ngit commit -m "all"'); await expect(msg).toContainText('key.txt');
  for (const [id, src, has] of [['g11', 'git clone https://example.com/shp.git', 'ลองดูที่อยู่'], ['g12', 'git add .\ngit commit -m "all"', 'key.txt ถูกบันทึกไปด้วย'], ['g13', 'git push', 'git remote add origin'], ['g14', 'git fetch', 'map.txt ต้องเป็น'], ['g15', 'git push', 'งานที่เรายังไม่มี'], ['g15', 'git pull', 'git merge origin/main'], ['g16', 'gh pr create --fill', 'ส่งกิ่ง lamp'], ['g16', 'git push -u origin lamp', 'ยังไม่ได้เปิด PR'], ['g17', 'git switch radar', 'ไม่มีเส้นเวลาชื่อ radar']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(msg, src).toContainText(has); }
  await page.evaluate(() => { location.hash = 'g15'; }); await run(page, 'git push --force'); await expect(msg).toContainText('food.txt');
  await page.evaluate(() => { location.hash = 'g9'; }); await run(page, 'git reset --hard HEAD~1'); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 15000 });
});

/* ── ชุด Linux (codespace-sh.js): Bash จำลอง ── */
const H = require('../codespace-sh.js'), shDone = (n) => Object.fromEntries(H.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Linux: ข้อความครบสองภาษา · Bash จำลองให้ผลเหมือน bash จริง', async ({}, info) => {
  for (const l of H.LEVELS) for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(H.TEXT[g][l.id + k], g + l.id + k).toBeTruthy(); expect(Object.keys(H.TEXT.en)).toEqual(Object.keys(H.TEXT.th));
  const { spawnSync } = require('child_process'), home = info.outputPath('sh'), disk = { 'a/x.txt': 'b 2\na 10\nb 2\nB 1\n', 'a/.hid': 'h\n', 'n.txt': '10\n9\n2\n9\n', 'two words.txt': 'hi\n', 'run.sh': 'echo "in $1" > made.txt\nls\n'.replace(' $1', ''), 'e': null };
  const more = ['ls -a a', 'ls a n.txt', 'ls a e', 'cat *.txt', 'cat "two words.txt"', "echo 'a  b' c\\ d # x", 'sort -n n.txt', 'sort -nr n.txt | uniq -c', 'sort -u a/x.txt', 'head -n 2 a/x.txt', 'tail -1 a/x.txt', 'tail -n 3 n.txt | head -2', 'wc -l n.txt', 'cat n.txt | wc -l', 'grep -n b a/x.txt', 'grep -iv b a/x.txt', 'grep -c 9 n.txt', 'grep 1 n.txt a/x.txt', 'grep zzz n.txt', 'grep "^b" a/x.txt',
    'cp -r a c\nls c', 'cp a c', 'cp n.txt e/m.txt', 'cp n.txt no/m.txt', 'cp n.txt "two words.txt" e', 'mv a e', 'mv n.txt e\ncd e\nls ..', 'mv n.txt "two words.txt"', 'mv a n.txt', 'rm a', 'rm -r a', 'rm no.txt', 'rm -f no.txt', 'rm *.zip', 'mkdir e', 'mkdir -p p/q/r', 'mkdir p/q', 'touch t n.txt\nls', 'echo 1 > z\necho 2 >> z\ncat z', 'echo hi > e', 'cat e', 'cd n.txt', 'cd a; ls && cat x.txt', './run.sh', 'run.sh', 'chmod +x run.sh\n./run.sh', 'bash run.sh', 'chmod +x run.sh\nchmod -x run.sh\n./run.sh', 'lss', 'cat no.txt > out.txt', 'ls |', 'echo "a', 'cd e\ncp ../n.txt .\nls', 'cat a/x.txt | grep b | sort | uniq > r.txt', 'mv n.txt n.txt', 'ls *.txt', 'echo *', 'cp a/x.txt n.txt', 'cd a\ncd ~\nls'];
  const cases = H.LEVELS.flatMap((l) => l.disks.map((d) => [d, l.solution])).concat(more.map((c) => [disk, c]));
  for (const [i, [d, code]] of cases.entries()) {
    const cwd = path.join(home, 'r' + i); fs.mkdirSync(cwd, { recursive: true }); for (const p of Object.keys(d)) { const f = path.join(cwd, p); if (d[p] === null) fs.mkdirSync(f, { recursive: true }); else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d[p]); } }
    let out = '', err = false; const file = path.join(home, 'c' + i); let done = ''; // รันทีละบรรทัดในเชลล์เดียว หยุดเมื่อผิด · grep ที่ไม่เจอไม่ถือว่าผิด
    fs.writeFileSync(file, code.split('\n').map((c, k) => `${c}\nr=$?; [ $r -eq 0 ] || { case ${JSON.stringify(c.split(' ')[0])} in grep) ;; *) exit 7;; esac; }`).join('\n')); const r = spawnSync('bash', [file], { cwd, env: { PATH: process.env.PATH, HOME: cwd, LC_ALL: 'C' }, encoding: 'utf8' }); out = r.stdout; err = !!r.status;
    const real = {}; (function walk(p) { for (const n of fs.readdirSync(path.join(cwd, p))) { const q = p ? p + '/' + n : n; if (fs.statSync(path.join(cwd, q)).isDirectory()) { real[q] = null; walk(q); } else real[q] = fs.readFileSync(path.join(cwd, q), 'utf8'); } })('');
    const s = H.run(code, H.boot(d)), sim = { ...s.m.fs }; delete sim['']; expect({ err: !!s.error, fs: sim, out: s.error ? '' : s.out }, code).toEqual({ err, fs: real, out: err ? '' : out });
  }
});

test('Linux เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอทุกด่าน · เพนกวินที่ฐาน · บอกจุดผิด', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'b1', shDone(9)), win = page.locator('.cs-win .st.on'), msg = page.locator('#cs-msg');
  for (const l of H.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue('');
    for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await expect(page.locator('.sq-view pre')).toContainText('engine on'); await page.click('#cs-next'); await expect(page.locator('.cs-base .pg')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Linux');
  for (const [id, src, has] of [['b2', 'ls logs', 'เข้าไปอยู่ใน logs'], ['b6', 'rm *', 'crew.txt หายไป'], ['b6', 'rm a1.tmp', 'ยังมี b2.tmp'], ['b7', 'cat log.txt', 'ยังไม่แสดงสิ่งที่ขอ'], ['b9', 'uniq seen.txt > crew.txt', 'crew.txt ยังไม่ตรง'], ['b10', './start.sh', 'chmod +x'], ['b10', 'start.sh', './start.sh'], ['b3', 'cat day2.txt', 'ไม่เจอ day2.txt'], ['b1', 'sl', 'ไม่รู้จักคำสั่ง sl']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(msg, src).toContainText(has); }
  await page.evaluate(() => { location.hash = 'b8'; }); await run(page, 'echo 3'); await expect(win).toHaveCount(2, { timeout: 15000 }); expect(errors).toEqual([]);
});

/* ── ชุด TypeScript (codespace-ts.js): ตัวตรวจจริงใน vendor/typescript ── */
const X = require('../codespace-ts.js'), tsDone = (n) => Object.fromEntries(X.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('TypeScript: ข้อความครบสองภาษา · เฉลยตรวจของถูกครบสองชุด · โค้ดตั้งต้นและ any ไม่ผ่าน', async () => {
  const ts = require('../vendor/typescript/typescript.min.js'), lib = require('fs').readFileSync(require('path').join(__dirname, '../vendor/typescript/lib.d.ts'), 'utf8');
  const go = (l, code) => { const all = l.crates.concat(l.more), r = X.inspect(ts, lib, l, code, all); return r.error || X.compare(all, r); };
  expect(Object.keys(X.TEXT.en)).toEqual(Object.keys(X.TEXT.th));
  for (const l of X.LEVELS) { for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(X.TEXT[g][l.id + k], g + l.id + k).toBeTruthy(); expect(go(l, l.solution), l.id).toBeNull(); expect(go(l, l.starter), l.id).not.toBeNull(); expect(go(l, l.solution.replace(/: (number|string|Crate)\b|: 'red' \| 'green'/, ': any')), l.id + ' any').not.toBeNull(); }
});

test('TypeScript เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · กล่องที่ฐาน', async ({ page }) => {
  test.setTimeout(120000); const errors = await open(page, 't1', tsDone(9)), win = page.locator('.cs-win .st.on');
  for (const l of X.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    if (!['t2', 't10'].includes(l.id)) for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); else await page.fill('#cs-code', l.solution);
    await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 30000 });
  }
  await expect(page.locator('.sq-view .good')).toHaveCount(4); await page.click('#cs-next'); await expect(page.locator('.cs-base .cr')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('TypeScript');
  expect(errors).toEqual([]);
});

test('TypeScript: บอกจุดผิดพร้อมบรรทัด · ของหลุดด่านขึ้นแดง · วนไม่จบแล้วรันใหม่ได้', async ({ page }) => {
  test.setTimeout(90000); await open(page, 't3', tsDone(9)); const msg = page.locator('#cs-msg'), T3 = X.level('t3').solution;
  for (const [src, has, at] of [[X.level('t3').starter, 'kg', 1], [T3.replace('number', 'nubmer'), 'nubmer', 1], [T3.replace('}', ''), 'ปีกกา', 0], [T3.replace('number', 'any'), "load('5')", 0]]) { await run(page, src); await expect(msg).toContainText(has, { timeout: 30000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at); }
  await expect(page.locator('.sq-view .bad')).toContainText("load('5')");
  await run(page, 'function load(kg: number) {\n  while (true) {}\n  return kg;\n}'); await expect(msg).toContainText('วนไม่หยุด', { timeout: 30000 }); await run(page, T3); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 30000 });
});

/* ── ชุด React (codespace-react.js): React ตัวจริงบน DOM จำลอง ── */
const K = require('../codespace-react.js'), reactDone = (n) => Object.fromEntries(K.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('React: ข้อความครบสองภาษา · เฉลยผ่านทั้งสองชุด · โค้ดตั้งต้นไม่ผ่าน · บอกถูกว่าผิดตรงไหน', () => {
  const vm = require('vm'), fs = require('fs'), path = require('path'), g = /** @type {any} */ ({ console: { error() {}, log() {} }, setTimeout, clearTimeout, performance }); g.self = g; const c = vm.createContext(g), open = require('../codespace-react-dom.js').make(g);
  for (const f of ['react', 'react-dom']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../vendor/react/' + f + '.production.min.js'), 'utf8'), c); g.ts = require('../vendor/typescript/typescript.min.js');
  const why = (id, code) => { const l = K.level(id), r = K.judge(g, open, l, code); return r.runs.map((x) => (K.compare(l, x, code) || {}).why); };
  expect(Object.keys(K.TEXT.en)).toEqual(Object.keys(K.TEXT.th));
  for (const l of K.LEVELS) { for (const k of ['', 'b', 'h1', 'h2']) for (const t of ['th', 'en']) expect(K.TEXT[t][l.id + k], t + l.id + k).toBeTruthy(); expect(why(l.id, l.solution), l.id).toEqual([undefined, undefined]); expect(why(l.id, l.starter)[0], l.id).toBeTruthy(); }
  const s = (id, a, b) => why(id, K.level(id).solution.replace(a, b))[0];
  expect([s('x7', '() => ', ''), s('x5', ' key={ship}', ''), s('x2', '{fuel}', 'fuel'), s('x7', 'setN(n + 1)', 'n'), s('x9', 'setName(e', 'String(e'), s('x1', '</h1>', ''), s('x3', '<Lamp />', '<Lmp />'), s('x5', '.map', '.mapp'), s('x8', "'react'", "'vue'"), s('x1', 'h1>Homeward</h1', 'p>Homeward</p'), s('x1', 'return <h1>Homeward</h1>', 'return'), s('x1', '<h1>Homeward</h1>', '{ a: 1 }')])
    .toEqual(['xloop', 'xkey', 'xtext', 'xdead', 'xmute', 'xclose', 'xname', 'xcall', 'xmod', 'xtag', 'xblank', 'xobj']);
  expect(why('x2', K.level('x2').solution.replace('{fuel}', '80'))).toEqual([undefined, 'xtext']);
});

test('React เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · จอที่ฐาน', async ({ page }) => {
  test.setTimeout(120000); const errors = await open(page, 'x1', reactDone(9)), win = page.locator('.cs-win .st.on'), code = page.locator('#cs-code');
  for (const l of K.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter);
    for (const b of await page.locator('.cs-keys .chip').all()) { if (l.id === 'x10' && /map/.test(await b.textContent())) await page.evaluate(() => { const c = document.getElementById('cs-code'), at = c.value.indexOf('<ul>\n') + 13; c.setSelectionRange(at, at); }); for (let k = l.id === 'x3' ? 3 : 1; k; k--) await b.click(); }
    await expect(code, l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 30000 });
  }
  await page.click('#cs-next'); await expect(page.locator('.cs-base .mn')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('React'); expect(errors).toEqual([]);
});

test('React: จอเป้าหมายกดได้จริง · จอของเราไม่พาลิงก์/รูปออกมา · วนไม่จบแล้วเล่นต่อได้', async ({ page }) => {
  test.setTimeout(90000); await open(page, 'x9', reactDone(9)); const rx = page.locator('.rx'), msg = page.locator('#cs-msg');
  await rx.locator('input').fill('Mia', { timeout: 30000 }); await expect(rx.locator('p')).toHaveText('Hello Mia'); await expect(rx.locator('input')).toBeFocused();
  await run(page, "export default function App() {\n  return <div><a href=\"https://evil.test\">go</a><img src=\"https://evil.test/a.png\" /><iframe src=\"/\" /></div>;\n}"); await expect(msg).toContainText('<input>', { timeout: 30000 }); await expect(rx.locator('a, img, iframe')).toHaveCount(0); await expect(rx.locator('span')).toHaveCount(3);
  await page.evaluate(() => { location.hash = 'x7'; }); await rx.locator('button').click({ timeout: 30000 }); await expect(rx.locator('button')).toHaveText('Boost 1');
  await run(page, 'export default function App() {\n  while (true) {}\n}'); await expect(msg).toContainText('วนไม่หยุด', { timeout: 30000 }); await rx.locator('button').click(); await expect(rx.locator('button')).toHaveText('Boost 0', { timeout: 30000 });
  await run(page, K.level('x7').solution); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 30000 });
});

/* ── ชุด Docker (codespace-docker.js): Docker จำลอง ── */
const O = require('../codespace-docker.js'), dockDone = (n) => Object.fromEntries(O.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Docker: ข้อความครบสองภาษา · เฉลยผ่านทั้งสองชุด · Docker จำลองให้ผลเหมือนของจริง', () => {
  expect(Object.keys(O.TEXT.en)).toEqual(Object.keys(O.TEXT.th)); const why = (f) => { try { return { out: f() }; } catch (e) { if (!e.why) throw e; return e.why; } };
  for (const l of O.LEVELS) { for (const k of ['', 'b', 'h1', 'h2']) for (const t of ['th', 'en']) expect(O.TEXT[t][l.id + k], t + l.id + k).toBeTruthy(); for (const i of [0, 1]) expect(O.judge(l, l.solution, i).bad, l.id).toBeNull(); expect(O.judge(l, l.starter, 0).bad, l.id).toBeTruthy(); }
  // ผลของแต่ละบรรทัดเทียบกับ Docker Engine 29 จริง (true = ผ่าน)
  const cli = { 'docker run moon-radio': true, 'docker run --rm moon-radio': true, 'docker run -dp 8080:3000 star-map': true, 'docker run star-map -d': 'korder', 'docker run -d -p 8080:3000 star-map\ndocker run -d -p 8080:3000 star-map': 'kbusy', 'docker run --name aa moon-radio\ndocker run --name aa moon-radio': 'kname', 'docker run --name aa moon-radio\ndocker logs aa': true, 'docker run -d --name mm star-map\ndocker rm mm': 'kup', 'docker run -d --name mm star-map\ndocker rm -f mm': true, 'docker run -d --name mm star-map\ndocker stop mm\ndocker rm mm': true, 'docker logs nope': 'kbox', 'docker stop nope': 'kbox', 'docker runn moon-radio': 'kcmd', 'docker run -v logs:/data black-box': true, 'docker run': 'karg', 'docker run -p': 'karg' };
  for (const c in cli) { const r = O.run(c, O.boot(O.level('k1'), 0)); expect(r.error ? r.error.why : true, c).toBe(cli[c]); }
  const F = 'FROM python:3.12-slim\n', C = 'CMD ["python", "app.py"]', cat = O.level('k5').disks[0], km = O.level('k6').disks[0], meow = { out: 'Meow from orbit' }, far = { out: '384,400 km to the Moon' };
  for (const [code, disk, want] of [[F + 'COPY app.py .\n' + C, cat, meow], [F + 'COPY app.py /x/\nCMD python /x/app.py', cat, meow], [F + 'WORKDIR /a\nWORKDIR b\nCOPY app.py main.py\nCMD ["python","/a/b/main.py"]', cat, meow], [F + 'WORKDIR /app\nCOPY app.py .\nRUN pip install humanize\n' + C, km, far], [F + 'COPY app.py .\nWORKDIR /app\n' + C, cat, 'kpy'], [F + 'WORKDIR /app\nCOPY . .\n' + C, km, 'kmod'], [F + 'RUN pip install -r requirements.txt\nCOPY . .\n' + C, km, 'kreq'], [F + 'COPY ap.py .\n' + C, cat, 'kcopy'], ['COPY app.py .\n' + C, cat, 'kfrom'], [F + 'COPYY app.py .\n' + C, cat, 'kinst'], [F + 'COPY app.py\n' + C, cat, 'kcopy2'], [F + 'COPY app.py .\nCMD ["node","app.py"]', cat, 'knoprog'], [F + "COPY app.py .\nCMD ['python', 'app.py']", cat, 'kjson'], [F + 'COPY app.py .', cat, 'knocmd'], ['FROM alpine:3\nCOPY app.py .\n' + C, cat, 'knoprog']]) expect(why(() => O.start(O.bake(code, disk).image)), code).toEqual(want);
  const y = O.level('k10').solution, bad = (a, b) => (O.judge(O.level('k10'), y.replace(a, b), 0).bad || {}).why; expect([bad('"8080:3000"', '8080:3000'), bad('8080:3000', '3000:8080'), bad('image: redis', 'image:redis'), bad('- data', '-data'), bad('    image', '   image'), bad('    image: redis:8\n', ''), bad('- data:/data', '')]).toEqual([undefined, 'kydiff', 'kspace', 'kdash', 'kindent', 'kyneed', 'kyempty']);
});

test('Docker เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอทุกด่าน · แคปซูลที่ฐาน · บอกจุดผิด', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'k1', dockDone(9)), win = page.locator('.cs-win .st.on'), msg = page.locator('#cs-msg'), code = page.locator('#cs-code');
  for (const l of O.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter); const chips = page.locator('.cs-keys .chip');
    if (l.id === 'k4') { for (const i of [0, 2, 1, 2]) await chips.nth(i).click(); } else for (const b of await chips.all()) await b.click();
    if (l.id === 'k3') { expect(await page.locator('.cs-keys').innerText()).not.toContain('old-radio'); await code.pressSequentially('old-radio'); }
    await expect(code, l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await page.click('#cs-next'); await expect(page.locator('.cs-base .pod')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Docker');
  for (const [id, src, has] of [['k2', 'docker run star-map', 'ใส่ -d'], ['k2', 'docker run -d star-map', 'ใส่ -p 8080:3000'], ['k2', 'docker run -d -p 3000:8080 star-map', 'ต้องต่อช่อง 8080:3000'], ['k3', 'docker ps -a', 'ยังไม่แสดงสิ่งที่ขอ'], ['k4', 'docker rm old-radio', 'ยังเปิดอยู่'], ['k6', O.level('k6').starter, 'ยังไม่ได้ติดตั้ง humanize'], ['k7', O.level('k6').solution, 'ต้องติดตั้งใหม่ทั้งหมด'], ['k8', 'docker build -t cat-feeder', 'ใส่จุดท้ายคำสั่ง'], ['k9', 'docker run black-box', 'logs:/data']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(msg, src).toContainText(has); }
  await page.evaluate(() => { location.hash = 'k3'; }); await run(page, 'docker ps -a'); await expect(page.locator('.sq-view pre')).toContainText('old-radio'); expect(errors).toEqual([]);
});

/* ── ชุด AI (codespace-ai.js): โมเดลจำลองใน brain.py ── */
const A = require('../codespace-ai.js'), aiDone = (n) => Object.fromEntries(A.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 3 }]));

test('AI: ข้อความครบสองภาษา · เฉลยถูกทั้งสองชุดใน Python จริง · โค้ดตั้งต้นไม่ผ่าน', ({}, info) => {
  const { spawnSync } = require('child_process'); let n = 0; expect(Object.keys(A.TEXT.en)).toEqual(Object.keys(A.TEXT.th));
  for (const l of A.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(A.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    for (const [i, j] of [...D.jobs(l, l.solution).entries(), [2, D.jobs(l, l.starter)[0]]]) { const cwd = info.outputPath('ai' + n++); fs.mkdirSync(cwd, { recursive: true }); for (const f in j.files) fs.writeFileSync(path.join(cwd, f), j.files[f]); const r = spawnSync('python3', ['-c', j.code], { cwd, encoding: 'utf8' }), ok = r.status === 0 && !D.compare(l.want[i % 2], { out: r.stdout, saved: {} }); expect(ok, l.id + ' ' + i + r.stderr).toBe(i < 2); }
  }
});

for (const [from, to, won] of [[0, 7, 'คุยกับโมเดลเป็นแล้ว'], [7, 14, 'ยานมีผู้ช่วยแล้ว']]) test('AI เล่นจริงด่าน ' + (from + 1) + '–' + to + ': เฉลยได้ 3 ดาว · ปุ่มช่วยพิมพ์พอทุกด่าน', async ({ page }) => {
  test.setTimeout(150000); const errors = await open(page, A.LEVELS[from].id, aiDone(to - 1), true), win = page.locator('.cs-win .st.on'), code = page.locator('#cs-code');
  for (const l of A.LEVELS.slice(from, to)) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter); await expect(page.locator('.sq-tabs')).not.toContainText('brain.py');
    for (const b of await page.locator('.cs-keys .chip:not(#cs-out)').all()) { if (l.id === 'a14' && /^name/.test(await b.textContent())) await page.click('#cs-out'); await b.click(); }
    await expect(code, l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 25000 });
  }
  await expect(page.locator('#cs-won')).toHaveText(won); await page.click('#cs-next'); await expect(page.locator('.cs-planet')).toHaveCount(2); await expect(page.locator('.cs-base .nd')).toHaveCount(to); await expect(page.locator('#cs-pick b')).toHaveText('AI'); expect(errors).toEqual([]);
});

test('AI: บอกจุดผิดเป็นภาษาคน', async ({ page }) => {
  test.setTimeout(120000); await open(page, 'a3', aiDone(13), true); const s = (id) => A.level(id).solution;
  for (const [id, src, has] of [['a3', A.level('a3').starter, 'Leo is probably in the kitchen.'], ['a5', s('a5').replace(' Reply as JSON.', ''), 'ไม่ใช่ JSON'], ['a7', s('a7').replace('> 40', '> 400'), 'อ่านได้ 60'], ['a10', 'from brain import ask\nprint(ask(open("notes.txt").read()))', 'ยาวเกินที่โมเดลอ่านได้'], ['a11', A.level('a11').starter, 'ไม่มี text'], ['a1', 'from brain import think', 'ไม่มี think'], ['a1', 'from brain import ask\nask(5)', 'ต้องส่งข้อความ']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(page.locator('#cs-msg'), src).toContainText(has, { timeout: 25000 }); }
});

/* ── ชุด Excel (codespace-xl.js): ตัวคิดสูตรในหน้าเว็บ ── */
const E = require('../codespace-xl.js'), xlDone = (n) => Object.fromEntries(E.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Excel: ข้อความครบสองภาษา · เฉลยถูกทั้งสองตาราง · ค่าตรงกับที่ LibreOffice คิด', () => {
  expect(Object.keys(E.TEXT.en)).toEqual(Object.keys(E.TEXT.th)); for (const l of E.LEVELS) { for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(E.TEXT[g][l.id + k], g + l.id + k).toBeTruthy(); for (const i of [0, 1]) expect(E.judge(l, l.solution, i).bad, l.id + i).toBeNull(); }
  const T = [['p', 'n'], ['Mars', 40], ['Moon', 25], ['Mars', 60], ['Venus', 10], ['Moon', 35]], calc = (f) => { try { return E.show(E.calc(f, (c, r) => (T[r] || [])[c] ?? null, 0, 0)); } catch (e) { return e.why; } };
  for (const [f, v] of [['-2^2', '4'], ['2^3^2', '64'], ['10-2-3', '5'], ['"a"&1+2', 'a3'], ['ROUND(2.675,2)', '2.68'], ['ROUND(-1.5,0)', '-2'], ['1/0', '#DIV/0!'], ['IFERROR(1/0,"x")', 'x'], ['IF(1/0,1,2)', '#DIV/0!'], ['"A"="a"', 'TRUE'], ['COUNTIF(B2:B6,">=20")', '4'], ['COUNTIF(A2:A6,"M*")', '4'], ['COUNTIF(A2:A6,"<>Mars")', '3'], ['SUM(A1:B6)', '170'], ['MEDIAN(B2:B5)', '32.5'], ['50%', '0.5'], ['AVERAGEIF(A2:A6,"Mars",B2:B6)', '50'], ['TRIM("  a   b ")', 'a b'], ['"x"+1', '#VALUE!'], ['"5"+1', '6'], ['COUNTA(A1:C6)', '12'], ['COUNT(A1:C6)', '5'], ['COUNTIFS(A2:A6,"Mars",B2:B6,">50")', '1'], ['"b">5', 'TRUE'], ['constructor(1)', 'efn'], ['SUM(B2:B6', 'eparen'], ['SUM(B2;B3)', 'esemi'], ['SUMIF(A2:A6,"Mars",B2:B4)', 'esize'], ['B2:B6*2', 'emany']]) expect(calc(f), f).toBe(v);
});

test('Excel เล่นจริง: ปุ่มช่วยพิมพ์พอทุกด่าน ได้ 3 ดาว · จบชุดแล้วกราฟแท่งขึ้นที่ฐาน', async ({ page }) => {
  test.setTimeout(120000); const errors = await open(page, 'e1', xlDone(11)), win = page.locator('.cs-win .st.on');
  for (const l of E.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-play')).toBeVisible(); await expect(page.locator('#cs-code')).toHaveValue(''); await expect(page.locator('.xl .hot').first()).toHaveText(/^\?1?$/);
    for (const k of l.type) await page.locator('.cs-keys').getByRole('button', { name: k.replace('|', ''), exact: true }).click(); await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution);
    await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3); const got = E.fill(l, l.solution, l.sheets[0]); for (const k in got) await expect(page.locator(`.xl [data-cell="${k}"]`)).toHaveText(E.show(got[k]));
  }
  await expect(page.locator('#cs-won')).toHaveText('รายงานพร้อมส่งกัปตัน'); await page.click('#cs-next'); await expect(page.locator('.cs-base .br')).toHaveCount(12); await expect(page.locator('#cs-pick b')).toHaveText('Excel'); expect(errors).toEqual([]);
});

test('Excel: บอกจุดผิดเป็นภาษาคน · ลืม $ ชี้ช่องที่เพี้ยน · พิมพ์ค่าตายตัวไม่ได้ดาวที่ 2 · เครื่องหมายคำพูดโค้งของ iPhone ใช้ได้', async ({ page }) => {
  await open(page, 'e3', xlDone(11)); const msg = page.locator('#cs-msg'), win = page.locator('.cs-win .st.on'); const go = async (id, src) => { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); };
  await go('e3', '=B2*E2'); await expect(msg).toContainText('C3 ต้องได้ 214 กลับได้ 0'); await expect(page.locator('.xl .off')).toHaveAttribute('data-cell', 'C3');
  for (const [id, src, has] of [['e1', 'B2*C2', 'เริ่มด้วย ='], ['e2', '=SUM(B2:B5', 'ปิดวงเล็บ'], ['e2', '=SUM(B2:B6)', 'ใช้ค่าของตัวเอง'], ['e2', '=ADD(B2:B5)', 'ไม่มีฟังก์ชัน ADD'], ['e4', '=IF(B2<10,buy,"ok")', 'ไม่รู้จัก buy'], ['e6', '=SUMIF(A2:A6,D2,B2:B6)', 'E3 ต้องได้ 60'], ['e9', '=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4)', 'B3 หาไม่เจอ'], ['e10', '=B3-B2/B2', 'C3 ต้องได้ 0.25'], ['e12', '=SUM(C2:C5)', 'E3 ยังว่าง'], ['e12', '=SUM(C2:C5)\n=SUM(', 'บรรทัด 2']]) { await go(id, src); await expect(msg, src).toContainText(has); }
  await go('e2', '=50'); await expect(win).toHaveCount(2); await go('e4', '=IF(B2<10,“buy”,“ok”)'); await expect(win).toHaveCount(3);
});

/* ── ชุดกราฟ (codespace-plot.js): matplotlib จำลอง ── */
const I = require('../codespace-plot.js'), plotDone = (n) => Object.fromEntries(I.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 3 }]));

test('กราฟ: ข้อความครบสองภาษา · เฉลยได้กราฟถูกทั้งสองชุดใน Python จริง · โค้ดตั้งต้นไม่ผ่าน', ({}, info) => {
  const { spawnSync } = require('child_process'); let n = 0; expect(Object.keys(I.TEXT.en)).toEqual(Object.keys(I.TEXT.th));
  for (const l of I.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2'].concat(l.blind ? 'q' : [])) for (const g of ['th', 'en']) expect(I.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    for (const [i, j] of [...D.jobs(l, l.solution).entries(), [2, D.jobs(l, l.starter)[0]]]) { const cwd = info.outputPath('pl' + n++); fs.mkdirSync(cwd, { recursive: true }); for (const f in j.files) fs.writeFileSync(path.join(cwd, f), j.files[f]); const r = spawnSync('python3', ['-c', j.code], { cwd, encoding: 'utf8' }), at = path.join(cwd, 'chart.json'), saved = fs.existsSync(at) ? { 'chart.json': fs.readFileSync(at, 'utf8') } : {}, bad = r.status ? r.stderr : I.compare(l.want[i % 2], { saved }); if (i < 2) expect(bad, l.id + i).toBeNull(); else expect(bad, l.id).toBeTruthy(); }
  }
});

test('กราฟเล่นจริง: ปุ่มช่วยพิมพ์พอทุกด่าน ได้ 3 ดาว · ด่านเลือกกราฟไม่เฉลยบนจอ · ดาวจำลองที่ฐาน', async ({ page }) => {
  test.setTimeout(150000); const errors = await open(page, 'v1', plotDone(9), true), win = page.locator('.cs-win .st.on'), code = page.locator('#cs-code');
  for (const l of I.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter); await expect(page.locator('.sq-tabs')).not.toContainText('matplotlib'); await expect(page.locator('svg.pl')).toHaveCount(l.blind ? 0 : 1); await expect(page.locator('.pl-ask')).toHaveCount(l.blind ? 1 : 0);
    const chips = await page.locator('.cs-keys .chip:not(#cs-out)').all(), press = async (at, keys) => { await code.evaluate((t, n) => t.setSelectionRange(n, n), at); for (const k of keys) await chips[l.keys.indexOf(k)].click(); };
    if (l.id === 'v8') await chips[0].click(); // 90 ถูกเลือกไว้แล้ว
    else if (l.id === 'v9') { await press(l.starter.indexOf('crates)\nplt.show') + 6, l.keys.slice(4)); await press(l.starter.indexOf('"gray"'), l.keys.slice(0, 4)); }
    else if (l.blind) await press(l.caret[0], l.keys.slice(1)); else if (l.id === 'v10') { await press(l.caret[0], l.keys.slice(0, 3)); await page.keyboard.press('Enter'); await page.click('#cs-out'); await page.click('#cs-out'); for (const c of chips.slice(3)) await c.click(); }
    else await press(l.caret[0], l.keys);
    await page.click('#cs-run'); await expect(win, l.id + ' ' + await code.inputValue()).toHaveCount(3, { timeout: 25000 }); await expect(page.locator('svg.pl')).toHaveCount(1);
  }
  await expect(page.locator('#cs-won')).toHaveText('กราฟนี้กัปตันดูแวบเดียวก็เข้าใจ'); await page.click('#cs-next'); await expect(page.locator('.cs-base .og')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('กราฟ'); expect(errors).toEqual([]);
});

test('กราฟ: บอกจุดผิดเป็นภาษาคน · ชื่อกราฟที่มีแท็กเป็นแค่ข้อความ', async ({ page }) => {
  test.setTimeout(120000); await open(page, 'v1', plotDone(10), true); const s = (id) => I.level(id).solution;
  for (const [id, src, has] of [['v1', s('v1').replace('\nplt.show()', ''), 'plt.show()'], ['v1', s('v1').replace('10]', '10, 5]'), 'ยาวไม่เท่ากัน'], ['v1', s('v1').replace('plt.bar', 'plt.pie'), 'ไม่มีคำสั่ง plt.pie'], ['v3', s('v3').replace('plt.plot', 'plt.bar'), 'bar ยังไม่ตอบ'], ['v4', s('v4').replace('plt.legend()\n', ''), 'ป้ายบอกเส้น'], ['v5', s('v5').replace(', reverse=True', ''), 'ลำดับ'], ['v7', s('v7').replace('=5)', '=3)'), 'จำนวนช่วง'], ['v8', s('v8').replace('(0,', '(50,'), 'เริ่มจาก 0'], ['v9', s('v9').replace('max', 'min'), 'gold']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(page.locator('#cs-msg'), src).toContainText(has, { timeout: 25000 }); }
  await page.evaluate(() => { location.hash = 'v2'; }); await run(page, s('v2').replace('Crates per planet', '<img src=x>')); await expect(page.locator('svg.pl .ti')).toHaveText('<img src=x>', { timeout: 25000 }); await expect(page.locator('.sq-view img')).toHaveCount(0);
});

/* ── ชุดเทสต์ (codespace-qa.js): ผู้เล่นเขียนเทสต์ เกมปล่อยบั๊ก ── */
const Z = require('../codespace-qa.js'), qaDone = (n) => Object.fromEntries(Z.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 3 }]));
const QA_TAPS = { z1: [0, 1, 2], z2: [0, 1, 2, 3], z3: [0, 2, 1, 3], z4: [0, 1, 4, 0, 2, 5, 0, 3, 6], z5: [0, 1, 2], z6: [0, 1, 2], z7: [0, 1, 2, 6, 1, 3, 7, 1, 4, 8, 1, 5, 8], z8: [0, 1, 2, 3], z9: [0], z10: [0, 1, 2, 3], z11: [0, 1, 4, 0, 2, 6, 3, 0, 1, 5], z12: [0, 1, 2, 3], z13: [0, 1], z14: [0, 1, 2, 5, 1, 3, 7, 1, 4, 8] };

test('เทสต์: ข้อความครบสองภาษา · เฉลยจับบั๊กได้ครบรวมตัวที่ซ่อนใน Python จริง · โค้ดตั้งต้นไม่ผ่าน', ({}, info) => {
  const { spawnSync } = require('child_process'); let n = 0; expect(Object.keys(Z.TEXT.en)).toEqual(Object.keys(Z.TEXT.th));
  const go = (l, code) => Z.judge(l, Z.jobs(l, code).map((j) => { const cwd = info.outputPath('qa' + n++); fs.mkdirSync(cwd, { recursive: true }); for (const f in j.files) fs.writeFileSync(path.join(cwd, f), j.files[f]); const r = spawnSync('python3', ['-c', j.code], { cwd, encoding: 'utf8' }), at = path.join(cwd, 'pytest.json'); return { saved: fs.existsSync(at) ? { 'pytest.json': fs.readFileSync(at, 'utf8') } : {}, error: r.status ? { kind: 'Error', msg: r.stderr, line: 0 } : null }; }), code);
  for (const l of Z.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2'].concat(l.builds.slice(1).map((b, i) => 'm' + (i + 1)))) for (const g of ['th', 'en']) expect(Z.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    const srcs = l.builds.map((b) => JSON.stringify(b)); expect(new Set(srcs).size, l.id + ': บั๊กทุกตัวต้องต่างจากรุ่นที่ถูก').toBe(srcs.length);
    const r = go(l, l.solution); expect(r.bad, l.id).toBeNull(); expect(r.wide, l.id).toBe(true); expect(go(l, l.starter).bad, l.id).toBeTruthy();
  }
});

for (const [from, to, won] of [[0, 7, 'จับบั๊กเป็นแล้ว'], [7, 14, 'ยานลำนี้มีคนเฝ้าให้แล้ว']]) test('เทสต์เล่นจริงด่าน ' + (from + 1) + '–' + to + ': ปุ่มช่วยพิมพ์พอ ได้ 3 ดาว · บั๊กเข้าโหลครบ', async ({ page }) => {
  test.setTimeout(150000); const errors = await open(page, Z.LEVELS[from].id, qaDone(to - 1), true), code = page.locator('#cs-code');
  for (const l of Z.LEVELS.slice(from, to)) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(code).toHaveValue(l.starter); await expect(page.locator('.cs-scene')).not.toContainText('pytest.py');
    const chips = await page.locator('.cs-keys .chip:not(#cs-out)').all(); for (const i of QA_TAPS[l.id]) await chips[i].click();
    await page.click('#cs-run'); await expect(page.locator('.cs-win .st.on'), l.id + ' ' + await code.inputValue()).toHaveCount(3, { timeout: 25000 }); await expect(page.locator('.bz .ok')).toHaveCount(l.builds.length - 1);
  }
  await expect(page.locator('#cs-won')).toHaveText(won); await page.click('#cs-next'); await expect(page.locator('.cs-base .jr')).toHaveCount(to); await expect(page.locator('#cs-pick b')).toHaveText('เทสต์'); expect(errors).toEqual([]);
});

test('เทสต์: บอกจุดผิดเป็นภาษาคน · บั๊กที่หลุดยังไม่เฉลย · บั๊กซ่อนหลุดได้สองดาว', async ({ page }) => {
  test.setTimeout(120000); await open(page, 'z1', qaDone(14), true); const s = (id) => Z.level(id).solution;
  for (const [id, src, has] of [['z1', s('z1').replace('test_add', 'check_add'), 'test_'], ['z1', s('z1').replace('== 30', '== 20'), '30 != 20'], ['z1', s('z1').replace('ship import add_fuel', 'ship import fuel'), 'ไม่มี fuel'], ['z5', s('z5').replace('(-5)', '(5)'), 'ไม่ได้เกิด ValueError'], ['z8', Z.level('z8').starter, 'fixture ชื่อ cargo'], ['z12', s('z12').replace('"Name"', '"Email"'), 'หา Email'], ['z12', s('z12').replace('"Hello, Mia"', '"Bye"'), 'ไม่เห็น Bye'], ['z3', s('z3').replace('\n    assert not can_open(49)', ''), 'บั๊ก 1 ตัว']]) { await page.evaluate((h) => { location.hash = h; }, id); await run(page, src); await expect(page.locator('#cs-msg'), src).toContainText(has, { timeout: 25000 }); }
  await expect(page.locator('.bz .out')).toHaveText(['หลุดไปได้']); await expect(page.locator('.bz li')).toHaveCount(2);
  await page.evaluate(() => { location.hash = 'z4'; }); await run(page, s('z4').replace('\n    assert fare(12) == 10', '')); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 25000 }); await expect(page.locator('.bz .out')).toHaveText(['บั๊กซ่อนหลุด']);
});

/* ── ชุด Rust (codespace-rust.js): Rust Playground จำลองด้วยผลจาก rustc จริง (codespace-rust-runs.json) ── */
const R = require('../codespace-rust.js'), RUNS = require('./codespace-rust-runs.json'), rsDone = (n) => Object.fromEntries(R.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));
const rsWrong = (id, n = 0) => RUNS.filter((r) => r.id === id && ![R.level(id).solution, R.level(id).starter].includes(r.code))[n].code;
async function playground(page, seen = []) { await page.route('https://play.rust-lang.org/execute', (r) => { const src = r.request().postDataJSON().code, hit = RUNS.find((x) => R.build(R.level(x.id), x.code) === src); seen.push(src); return hit ? r.fulfill({ json: hit.out, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 429, body: '', headers: { 'access-control-allow-origin': '*' } }); }); return seen; }

test('Rust: ข้อความครบสองภาษา · ผลจาก rustc จริง เฉลยถูกครบสองชุด โค้ดตั้งต้นไม่ผ่าน', async () => {
  expect(Object.keys(R.TEXT.en)).toEqual(Object.keys(R.TEXT.th));
  for (const l of R.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(R.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    const go = (code) => { const hit = RUNS.find((x) => x.id === l.id && x.code === code); expect(hit, l.id + ': รัน node tests/codespace-rust-record.js ใหม่').toBeTruthy(); const r = R.read(l, code, hit.out); return r.error || R.compare(l.calls.concat(l.more), r.got); };
    expect(go(l.solution), l.id).toBeNull(); const bad = go(l.starter); expect(bad, l.id).not.toBeNull(); expect(R.TEXT.th['w' + bad.why]).toBeTruthy();
  }
});

test('Rust เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · เตาที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'r1', rsDone(9)), win = page.locator('.cs-win .st.on'), seen = await playground(page);
  for (const l of R.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    if (l.id !== 'r10') for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); else await page.fill('#cs-code', l.solution);
    await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  expect(seen).toHaveLength(10); await page.click('#cs-next'); await expect(page.locator('.cs-base .rg')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Rust');
  expect(errors).toEqual([]);
});

test('Rust: แปล error พร้อมบรรทัด · โค้ดเดิมไม่ยิงซ้ำ · บริการไม่ว่างหรือไม่มีเน็ตบอกตรงๆ', async ({ page }) => {
  await open(page, 'r2', rsDone(9)); const seen = await playground(page), msg = page.locator('#cs-msg'), go = async (id, code) => { await page.evaluate((x) => { location.hash = x; }, id); await expect(page.locator('#cs-back')).toBeVisible(); await run(page, code); };
  for (const [id, code, has, at] of [['r2', R.level('r2').starter, 'let mut', 3], ['r6', R.level('r6').starter, 'part ถูกยก', 4], ['r7', R.level('r7').starter, 'ให้ยืม', 6], ['r8', R.level('r8').starter, 'Light::Green', 6], ['r1', rsWrong('r1'), 'println ต้องมี !', 2], ['r3', rsWrong('r3'), 'มี ; ไหม', 1], ['r5', rsWrong('r5'), 'count(3) ต้องได้ 6 ตอนนี้ได้ 3', 0], ['r9', rsWrong('r9'), 'หยุดกะทันหัน', 2]]) { await go(id, code); await expect(msg, id).toContainText(has, { timeout: 15000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at); }
  const n = seen.length; await page.click('#cs-run'); await expect(msg).toContainText('หยุดกะทันหัน'); expect(seen).toHaveLength(n);
  await run(page, 'fn next() {}'); await expect(msg).toContainText('ไม่ว่าง'); await page.unroute('https://play.rust-lang.org/execute'); await page.route('https://play.rust-lang.org/execute', (r) => r.abort()); await run(page, 'fn next2() {}'); await expect(msg).toContainText('ต้องต่อเน็ต');
});

/* ── ชุด Go (codespace-go.js, vendor/gorun) เทียบกับ go จริง (codespace-go-runs.json) ── */
const Y = require('../codespace-go.js'), GRUNS = require('./codespace-go-runs.json'), goDone = (n) => Object.fromEntries(Y.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('ข้อความของแต่ละชุดไม่ใช้ชื่อซ้ำกัน (รวมเป็นก้อนเดียวใน codespace.js ตัวหลังทับตัวก่อน)', () => {
  const own = {}, dup = []; for (const f of fs.readdirSync(path.join(__dirname, '..')).filter((x) => /^codespace-(?!core|make|worker|screen|art|3d)[a-z]+\.js$/.test(x))) for (const k in require('../' + f).TEXT.th) { if (own[k]) dup.push(k + ': ' + own[k] + ', ' + f); own[k] = f; }
  expect(Object.keys(own).length).toBeGreaterThan(900); expect(dup).toEqual([]);
});

test('Go: ตัวรันให้ผลตรงกับ Go จริงทุกโปรแกรม ทั้งค่าที่พิมพ์และบรรทัดที่ผิด · ข้อความครบสองภาษา', async () => {
  const exec = require('./codespace-go-node.js')(); expect(GRUNS.length).toBeGreaterThan(110); expect(Object.keys(Y.TEXT.en)).toEqual(Object.keys(Y.TEXT.th));
  for (const r of GRUNS) {
    const m = await exec(r.code), at = r.code + '\n' + (r.says || ''); expect({ ok: !m.kind, out: m.out }, at).toEqual({ ok: r.ok, out: r.out }); if (r.ok) continue;
    const e = Y.read({ id: '' }, r.code, m).error; expect(Y.TEXT.th['w' + e.why] && Y.TEXT.en['w' + e.why], e.why).toBeTruthy(); expect(['golater', 'goother'], at).not.toContain(e.why); expect(/dead|panic/.test(m.kind), at).toBe(!!r.ran);
    if (!r.ran && e.why !== 'gogocall') expect(m.line, at).toBe(r.line); // go ที่ลืมวงเล็บ: Go จริงชี้บรรทัดอื่นก่อน
  }
  for (const l of Y.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(Y.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    for (const c of [l.solution, l.starter]) expect(GRUNS.some((r) => r.code === Y.build(l, c)), l.id + ': รัน node tests/codespace-go-record.js ใหม่').toBeTruthy();
    const go = async (c) => { const r = Y.read(l, c, await exec(Y.build(l, c))); return r.error || Y.compare(l.calls.concat(l.more), r.got); }; expect(await go(l.solution), l.id).toBeNull(); expect(await go(l.starter), l.id).not.toBeNull();
  }
});

test('Go เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · ฝูงโดรนที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'd1', goDone(11)), win = page.locator('.cs-win .st.on');
  for (const l of Y.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter); const chips = await page.locator('.cs-keys .chip').all();
    for (const [i, b] of chips.entries()) { if (l.id === 'd12' && i === 2) await page.locator('#cs-code').evaluate((t) => { const a = t.value.lastIndexOf('range drones {\n        ') + 23; t.setSelectionRange(a, a); }); await b.click(); }
    await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 20000 });
  }
  await page.click('#cs-next'); await expect(page.locator('.cs-base .dr')).toHaveCount(12); await expect(page.locator('#cs-pick b')).toHaveText('Go'); expect(errors).toEqual([]);
});

test('Go: บอกจุดผิดเป็นภาษาคนพร้อมบรรทัด · รอกันหมดและวนไม่หยุดไม่ค้าง · โหลดตัวรันไม่ได้ลองใหม่ได้', async ({ page }) => {
  test.setTimeout(90000); let cut = true; await open(page, 'go', goDone(11));
  await page.route('**/gorun.wasm.gz', (r) => cut ? r.abort() : r.continue()); await page.evaluate(() => { location.hash = 'd3'; }); const msg = page.locator('#cs-msg'), s = (id) => Y.level(id).solution; await run(page, s('d3')); await expect(msg).toContainText('โหลดตัวรัน Go ไม่ได้', { timeout: 15000 }); cut = false;
  for (const [id, code, has, at] of [['d2', s('d2').replace(':=', '='), 'ไม่รู้จัก power', 2], ['d5', s('d5').replace('_, b', 'i, b'), 'สร้าง i แล้วไม่ได้ใช้', 3], ['d6', Y.level('d6').starter, 'ไม่ได้เก็บไว้', 2], ['d9', Y.level('d9').starter, 'ต้องได้ 100 ตอนนี้ได้ 5', 0], ['d11', Y.level('d11').starter, 'ยืนรอกันหมด', 0], ['d7', s('d7').replace('bays[name]', 'bay[name]'), 'ไม่รู้จัก bay', 2], ['d8', s('d8').replace('return nil', 'for {\n    }'), 'วนไม่หยุด', 0]]) {
    await page.evaluate((x) => { location.hash = x; }, id); await expect(page.locator('#cs-code')).toHaveValue(Y.level(id).starter); await run(page, code); await expect(msg, id).toContainText(has, { timeout: 20000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at);
  }
  await run(page, s('d8')); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 20000 });
  await page.evaluate(() => { location.hash = 'd4'; }); await expect(page.locator('#cs-code')).toHaveValue(Y.level('d4').starter); await run(page, s('d4').replace('> 40', '> 41')); await expect(page.locator('.cs-win .st.on')).toHaveCount(2, { timeout: 20000 });
});

/* ── ชุด Java (codespace-java.js, codespace-java-run.js) เทียบกับ javac/java จริง (codespace-java-runs.json) ── */
const V = require('../codespace-java.js'), JR = require('../codespace-java-run.js'), JRUNS = require('./codespace-java-runs.json'), jvDone = (n) => Object.fromEntries(V.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('Java: ตัวรันให้ผลตรงกับ Java จริงทุกโปรแกรม ทั้งค่าที่พิมพ์และบรรทัดที่ผิด · ข้อความครบสองภาษา', async () => {
  expect(JRUNS.length).toBeGreaterThan(90);
  for (const r of JRUNS) { const m = JR.run(r.code); expect({ ok: m.ok, out: m.out, line: m.ok ? undefined : m.error.line }, r.code + '\n' + (r.says || '')).toEqual({ ok: r.ok, out: r.out, line: r.line }); if (!m.ok) { const w = 'w' + m.error.why + (m.error.why === 'jcrash' ? m.error.v : ''); expect(V.TEXT.th[w] && V.TEXT.en[w], w).toBeTruthy(); } }
  expect(Object.keys(V.TEXT.en)).toEqual(Object.keys(V.TEXT.th));
  for (const l of V.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(V.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    for (const c of [l.solution, l.starter]) expect(JRUNS.some((r) => r.code === V.build(l, c)), l.id + ': รัน node tests/codespace-java-record.js ใหม่').toBeTruthy();
    const go = (c) => { const r = V.inspect(l, c); return r.error || V.compare(l.calls.concat(l.more), r.got); }; expect(go(l.solution), l.id).toBeNull(); expect(go(l.starter), l.id).not.toBeNull();
  }
  for (const c of ['switch (1) { }', 'char c;', 'long x;', '"a".charAt(0);', 'Runnable r = () -> { };']) expect(JR.run('class Main { public static void main(String[] a) { ' + c + ' } }').error.why, c).toBe('jlater');
});

test('Java เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · หุ่นลูกทีมที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'j1', jvDone(9)), win = page.locator('.cs-win .st.on');
  for (const l of V.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    if (l.id !== 'j9') for (const b of await page.locator('.cs-keys .chip').all()) await b.click(); else await page.fill('#cs-code', l.solution);
    await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await page.click('#cs-next'); await expect(page.locator('.cs-base .rb')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('Java'); expect(errors).toEqual([]);
});

test('Java: บอกจุดผิดพร้อมบรรทัด · วนไม่หยุดไม่ค้าง · ผิดเฉพาะค่าอีกชุดได้ดาวไม่ครบ', async ({ page }) => {
  await open(page, 'j3', jvDone(9)); const msg = page.locator('#cs-msg'), go = async (id, code) => { await page.evaluate((x) => { location.hash = x; }, id); await expect(page.locator('#cs-code')).toHaveValue(V.level(id).starter); await run(page, code); }, s = (id) => V.level(id).solution;
  for (const [id, code, has, at] of [['j1', s('j1').replace(';', ''), 'ขาด ;', 3], ['j2', s('j2').replace('100', '"100"'), 'ต้องเป็น int แต่ได้ String', 2], ['j5', s('j5').replace('<', '<='), 'มี 3 ช่อง', 4], ['j6', V.level('j6').starter, 'ต้องได้ true ตอนนี้ได้ false', 0], ['j4', s('j4').replace('if (power < 20)', 'while (true)').replace('return "sleep";', ''), 'ไม่มีทาง', 5]]) { await go(id, code); await expect(msg, id).toContainText(has, { timeout: 15000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at); }
  await go('j10', s('j10').replace('count++;', 'count++;\n        while (count > 0) { }')); await expect(msg).toContainText('วนไม่หยุด', { timeout: 15000 });
  await go('j9', s('j9')); await expect(page.locator('.cs-win .st.on')).toHaveCount(3, { timeout: 15000 });
  await go('j8', s('j8')); await go('j3', 'static int twice(int n) {\n  return n == 4 ? 8 : 0;\n}'); await expect(page.locator('.cs-win .st')).toHaveCount(3, { timeout: 15000 }); await expect(page.locator('.cs-win .st.on')).toHaveCount(2);
});

/* ── ชุด C++ (codespace-cpp.js, codespace-cpp-run.js) เทียบกับ g++ จริง (codespace-cpp-runs.json) ── */
const CP = require('../codespace-cpp.js'), CR = require('../codespace-cpp-run.js'), CRUNS = require('./codespace-cpp-runs.json'), cpDone = (n) => Object.fromEntries(CP.LEVELS.slice(0, n).map((l) => [l.id, { stars: 7, at: 1 }]));

test('C++: ตัวรันให้ผลตรงกับ g++ จริงทุกโปรแกรม ทั้งค่าที่พิมพ์และบรรทัดที่ผิด · ข้อความครบสองภาษา', async () => {
  expect(CRUNS.length).toBeGreaterThan(130);
  for (const r of CRUNS) { const m = CR.run(r.code); expect({ ok: m.ok, out: m.ok ? m.out : undefined, line: m.ok || !r.line ? undefined : m.error.line }, r.code + '\n' + (r.says || '')).toEqual({ ok: r.ok, out: r.out, line: r.line }); if (!m.ok) expect(CP.TEXT.th['w' + m.error.why] && CP.TEXT.en['w' + m.error.why], m.error.why).toBeTruthy(); }
  expect(Object.keys(CP.TEXT.en)).toEqual(Object.keys(CP.TEXT.th));
  for (const l of CP.LEVELS) {
    for (const k of ['', 'b', 'h1', 'h2']) for (const g of ['th', 'en']) expect(CP.TEXT[g][l.id + k], g + l.id + k).toBeTruthy();
    for (const c of [l.solution, l.starter]) expect(CRUNS.some((r) => r.code === CP.build(l, c)), l.id + ': รัน node tests/codespace-cpp-record.js ใหม่').toBeTruthy();
    const go = (c) => { const r = CP.inspect(l, c); return r.error || CP.compare(l.calls.concat(l.more), r.got); }; expect(go(l.solution), l.id).toBeNull(); expect(go(l.starter), l.id).not.toBeNull();
  }
  const H = '#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\nint main() { ';
  for (const c of ['int a[3];', 'long x;', 'int* p = new int;', 'cin >> x;', 'auto f = [](int x) { return x; };', 'vector<int> v; v.insert(v.begin(), 1);', 'switch (1) { }', 'template', 'unsigned u;', 'sort(1, 2);']) expect(CR.run(H + c + ' }').error.why, c).toBe('clater');
  for (const [c, why] of [['while (true) { }', 'cslow'], ['int x; cout << x;', 'cunset'], ['vector<int> v = {1}; for (int x : v) v.push_back(x);', 'ccrashchange'], ['string s = \'ab\';', 'cquote']]) expect(CR.run(H + c + ' }').error.why, c).toBe(why);
});

test('C++ เล่นจริง: เฉลยทุกด่านได้ 3 ดาว · ปุ่มช่วยพิมพ์พอสำหรับทุกด่าน · ถังเชื้อเพลิงที่ฐาน', async ({ page }) => {
  test.setTimeout(90000); const errors = await open(page, 'c1', cpDone(9)), win = page.locator('.cs-win .st.on');
  for (const l of CP.LEVELS) {
    await page.evaluate((id) => { location.hash = id; }, l.id); await expect(page.locator('#cs-code')).toHaveValue(l.starter);
    for (const b of await page.locator('.cs-keys .chip').all()) await b.click();
    await expect(page.locator('#cs-code'), l.id).toHaveValue(l.solution); await page.click('#cs-run'); await expect(win, l.id).toHaveCount(3, { timeout: 15000 });
  }
  await page.click('#cs-next'); await expect(page.locator('.cs-base .tk')).toHaveCount(10); await expect(page.locator('#cs-pick b')).toHaveText('C++'); expect(errors).toEqual([]);
});

test('C++: บอกจุดผิดพร้อมบรรทัด · แก้สำเนาไม่ใช่ตัวจริง · nullptr ไม่ทำให้หน้าพัง', async ({ page }) => {
  await open(page, 'c3', cpDone(9)); const msg = page.locator('#cs-msg'), go = async (id, code) => { await page.evaluate((x) => { location.hash = x; }, id); await expect(page.locator('#cs-code')).toHaveValue(CP.level(id).starter); await run(page, code); }, s = (id) => CP.level(id).solution;
  for (const [id, code, has, at] of [['c1', s('c1').replace('endl;', 'endl'), 'ขาด ;', 5], ['c2', s('c2').replace('100', '"100"'), 'ต้องเป็น int แต่ได้ string', 2], ['c6', s('c6').replace('int t :', 't :'), 'ต้องบอกชนิดก่อน', 3], ['c7', CP.level('c7').starter, 'ต้องได้ 100 ตอนนี้ได้ 30', 0], ['c8', 'void fill(int* tank) {\n  *tank = 100;\n}', 'nullptr', 2], ['c9', CP.level('c9').starter, 'Ship ไม่มี fuel', 0], ['c10', s('c10').replace('Ship& s', 'Ship s'), 'ต้องได้ 100, 80, 100 ตอนนี้ได้ 20, 80, 40', 0]]) { await go(id, code); await expect(msg, id).toContainText(has, { timeout: 15000 }); if (at) await expect(msg).toContainText('บรรทัด ' + at); }
  await go('c3', 'double half(int n) {\n  return n == 7 ? 3.5 : 2;\n}'); await expect(page.locator('.cs-win .st')).toHaveCount(3, { timeout: 15000 }); await expect(page.locator('.cs-win .st.on')).toHaveCount(2);
});

test('เลือกภาษาบนจอแคบ: ปุ่มเดียวเปิดครบทุกภาษาพร้อมดาว · เปิดหน้าใหม่ได้ภาษาที่เล่นล่าสุด · กลับไป JavaScript ได้', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); const errors = await open(page, '', { 'p1-1': { stars: 7, at: 5 }, j1: { stars: 3, at: 9 } }), pick = page.locator('#cs-pick'), rows = page.locator('.cs-sets li button');
  await expect(pick).toContainText('Java2/30'); await expect(page.locator('.cs-lv.next')).toHaveAttribute('data-id', 'j2');
  await pick.click(); await expect(rows).toHaveCount(18); await expect(page.locator('.cs-sets [aria-current]')).toBeFocused(); await expect(rows.first()).toContainText('3/105');
  await page.locator('.cs-tracks [data-track="back"]').click(); expect(await rows.evaluateAll((l) => l.map((x) => x.dataset.set))).toEqual(['js', 'node', 'sql', 'py', 'java', 'go', 'rs', 'cpp', 'git', 'sh', 'docker']); await page.locator('.cs-tracks [data-track="all"]').click();
  await page.keyboard.press('Escape'); await expect(page.locator('.cs-sets')).toHaveCount(0); await pick.click(); await rows.first().click();
  await expect(page).toHaveURL(/#js$/); await expect(pick).toContainText('JavaScript3/105'); await expect(page.locator('.cs-sets')).toHaveCount(0); await expect(page.locator('.cs-lv.next')).toHaveAttribute('data-id', 'p1-2');
  await pick.click(); const chip = (t) => page.locator(`.cs-tracks [data-track="${t}"]`), sets = () => rows.evaluateAll((a) => a.map((x) => x.dataset.set)); await expect(chip('all')).toHaveAttribute('aria-pressed', 'true');
  await chip('data').click(); expect(await sets()).toEqual(['xl', 'sql', 'py', 'plot', 'sh', 'git']); await expect(chip('data')).toHaveAttribute('aria-pressed', 'true'); await rows.first().click(); await expect(page).toHaveURL(/#xl$/);
  await page.reload(); await pick.click(); await expect(chip('data')).toHaveAttribute('aria-pressed', 'true'); await expect(rows).toHaveCount(6); await chip('all').click(); await expect(rows).toHaveCount(18); await page.locator('.cs-sets [data-set="js"]').click();
  await page.locator('.cs-lv.next').click(); await page.click('#cs-back'); await expect(pick).toContainText('JavaScript'); expect(errors).toEqual([]);
});

test('เล่นจบชุด: ปุ่มหลักพาไปชุดถัดไปของสายที่ยังไม่จบ · วนกลับชุดต้นสาย · จบครบทั้งสายไม่มีปุ่ม', async ({ page }) => {
  const data = { ...sqlDone(99), ...plotDone(99), ...shDone(99), ...pyDone(99), ...pydDone(99) }, go = page.locator('#cs-go');
  await page.addInitScript(() => localStorage.setItem('tanot:codespace:track', 'data'));
  const errors = await open(page, 'xl', { ...xlDone(99), ...sqlDone(99) }); await expect(go).toHaveText('ต่อไป: Python'); // ข้าม SQL ที่จบแล้ว
  await go.click(); await expect(page).toHaveURL(/#py$/); await expect(page.locator('#cs-pick')).toContainText('Python'); await expect(go).toHaveText('เริ่มภารกิจ');
  const see = async (save) => { await page.evaluate((s) => { localStorage.setItem('tanot:codespace:save', JSON.stringify(s)); location.hash = 'js'; }, save); await expect(page.locator('#cs-pick')).toContainText('JavaScript'); await page.evaluate(() => { location.hash = 'git'; }); await expect(page.locator('#cs-pick')).toContainText('Git'); };
  await see({ ...data, ...gitDone(99) }); await expect(go).toHaveAttribute('href', '#xl');
  await see({ ...data, ...gitDone(99), ...xlDone(99) }); await expect(go).toHaveCount(0); expect(errors).toEqual([]);
});

/* AI จำลอง: จำคำขอไว้ใน asks แล้วตอบตาม reply (null = โควตาหมด) */
async function fakeAi(page, asks, reply) {
  await page.addInitScript(() => { /** @type {any} */ (window).TANOT_AI = { enabled: true }; });
  await page.route('**/api/ai/chat', (r) => { asks.push(r.request().postDataJSON()); const t = reply(); return t === null ? r.fulfill({ status: 429, json: { code: 'quota', error: 'quota' } }) : r.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify({ t: t.slice(0, 5) })}\n\ndata: ${JSON.stringify({ t: t.slice(5) })}\n\ndata: {"done":true}\n\n` }); });
}
test('ทำไมไม่ผ่าน: โผล่ครั้งที่สอง · ส่งโค้ดกับโจทย์ให้ AI · คำตอบเป็นข้อความล้วน · รันใหม่แล้วล้าง · โควตาหมดกดซ้ำได้ · ไม่มีคลาวด์ไม่มีปุ่ม', async ({ page }) => {
  const asks = [], errors = await open(page, 'h1-1', {}); await expect(page.locator('.g-why')).toBeHidden(); // localhost ไม่มีคลาวด์
  for (let i = 0; i < 2; i++) { await run(page, '<p>x</p>'); await expect(page.locator('#cs-err')).toBeVisible(); } await expect(page.locator('.g-why')).toBeHidden();
  let say = 'บรรทัด 1 ใช้ `<p>` **แทน** <img src=x onerror=alert(1)>'; await fakeAi(page, asks, () => say); await page.reload(); const b = page.locator('.g-why button'), p = page.locator('.g-why p');
  await run(page, '<p>x</p>'); await expect(page.locator('#cs-err')).toBeVisible(); await expect(b).toBeHidden();
  await page.click('#cs-run'); await b.click(); await expect(p).toHaveText('บรรทัด 1 ใช้ <p> แทน <img src=x onerror=alert(1)>'); await expect(p.locator('code')).toHaveText('<p>'); await expect(p.locator('img')).toHaveCount(0); await expect(b).toBeHidden();
  const [sys, user] = asks[0].messages; expect(sys.content).toContain('Thai'); expect(user.content).toContain('1| <p>x</p>'); expect(user.content).toContain(W.level('h1-1').solution);
  await page.click('#cs-hint'); await expect(p).toBeVisible(); // ขอคำใบ้แล้วคำตอบยังอยู่
  say = /** @type {any} */ (null); await page.click('#cs-run'); await expect(p).toBeHidden(); await b.click(); await expect(p).toContainText('โควตา'); await expect(b).toBeVisible();
  await run(page, W.level('h1-1').solution); await expect(page.locator('.cs-win')).toBeVisible(); expect(asks).toHaveLength(2); expect(errors.filter((e) => !/429/.test(e))).toEqual([]);
});
test('ทำไมไม่ผ่าน ในแบบฝึก: ครั้งที่สองมีปุ่ม ส่งผลตรวจที่ไม่ผ่านไปด้วย', async ({ page }) => {
  const asks = []; await fakeAi(page, asks, () => 'ลองดูบรรทัด 1'); await page.addInitScript(() => { if (window.origin !== 'null') localStorage.setItem('ome:lang', 'en'); }); const errors = await prepare(page); await fakeAi(page, asks, () => 'Look at line 1');
  await page.goto('/coding.html#js-variables'); await page.locator('#itemNav [aria-current]').waitFor(); await page.goto('/coding.html'); await page.evaluate(() => { localStorage.setItem('tanot:coding:progress', JSON.stringify({ 'js-variables::1': { passed: true, at: 1 } })); }); await page.goto('/coding.html?x#js-variables');
  await page.fill('#codeTextarea', 'console.log("x")'); await page.click('#runBtn'); await expect(page.locator('#boltFace')).toHaveAttribute('src', /bolt-sad/); await expect(page.locator('.g-why')).toBeHidden();
  await page.click('#runBtn'); await page.locator('.g-why button').click(); await expect(page.locator('.g-why p')).toHaveText('Look at line 1'); expect(asks[0].messages[0].content).toContain('simple English'); expect(asks[0].messages[1].content).toContain('1| console.log("x")');
  expect(errors).toEqual([]);
});

test('โฟกัสตอนเล่น: เป้าดาวซ่อนจนกว่าจะผ่าน · ปุ่มรันเด่นเมื่อพิมพ์แล้ว · Bolt ในแผงตัวเดียว · ฐานโชว์รางวัลของแท็บที่เปิด', async ({ page }) => {
  await open(page, 'g10', { ...gitDone(9), ...nodeDone(9), g9: { stars: 1, at: 1 } }); const wrap = page.locator('#cs-play'), goals = page.locator('#cs-goals');
  await expect(goals).toBeHidden(); await expect(wrap).toHaveClass(/idle/); await expect(page.locator('.sq-tabs')).toBeHidden();
  await run(page, 'git merge test'); await expect(page.locator('#cs-msg')).toContainText('ชนกัน'); await expect(wrap).not.toHaveClass(/idle/); await expect(page.locator('#cs-play img')).toHaveCount(1); await expect(page.locator('#cs-face')).toHaveAttribute('src', /sad/);
  await page.evaluate(() => { location.hash = 'g9'; }); await expect(goals.locator('li')).toHaveCount(2); await page.evaluate(() => { location.hash = 'g8'; }); await expect(goals).toBeHidden();
  await page.click('#cs-back'); await expect(page.locator('.cs-base .gl')).toHaveCount(9); await expect(page.locator('.cs-base .fl')).toHaveCount(0);
});

test('ดาว 2–5 ฉาก 3D: มอง ยิง อุกกาบาตหาย · สีดาวเปลี่ยนแล้วกลับเมื่อออกไปฐาน · ดาวเทียมตามจำนวนด่าน', async ({ page }) => {
  const errors = await open3d(page, 'p2-1', upTo(10)); await page.emulateMedia({ reducedMotion: 'no-preference' });
  const sky = () => page.evaluate(() => /** @type {any} */ (window).CodeSpaceStage.parts.S.background.image.getContext('2d').getImageData(0, 200, 1, 1).data.join()), ice = await sky();
  await run(page, C.level('p2-1').solution); await expect(page.locator('#cs-tell')).toHaveText('"meteor"', GL);
  await expect(page.locator('.cs-win')).toBeVisible(GL); await expect(page.locator('#cs-tell')).toBeHidden();
  await page.click('#cs-back', { force: true }); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-sats', '3', GL); expect(await sky()).not.toBe(ice);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE, upTo(17)]); await page.goto('/codespace.html#p3-1'); await expect(page.locator('.cs-scene canvas')).toHaveAttribute('data-view', 'level', GL); expect(await sky()).not.toBe(ice);
  await page.click('#cs-back'); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-heap', '3', GL); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-crew', '0');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE, upTo(23)]); await page.goto('/codespace.html#p4-2'); await expect(page.locator('.cs-scene canvas')).toHaveAttribute('data-view', 'level', GL); expect(await sky()).not.toBe(ice);
  await page.click('#cs-back'); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-crew', '2', GL); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-rocket', '0');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE, upTo(32)]); await page.goto('/codespace.html#p5-2'); await expect(page.locator('.cs-scene canvas')).toHaveAttribute('data-view', 'level', GL); expect(await sky()).not.toBe(ice);
  await page.click('#cs-back'); await expect(page.locator('.cs-base canvas')).toHaveAttribute('data-rocket', '4', GL);
  expect(errors).toEqual([]);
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
  await page.locator('.cs-win .btn').first().click(); await expect(page.locator('.cs-win')).toHaveCount(0);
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
  await expect(page.locator('.cs-base .lit')).toHaveCount(1);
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
  await page.locator('.cs-win .btn').first().click(); await page.click('#cs-reset');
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
  await expect(page.locator('.cs-base .lit')).toHaveCount(7);
  await expect(page.locator('#cs-go')).toHaveAttribute('href', '#p2-1');
  expect(errors).toEqual([]);
});

test('เครื่องไม่มีการ์ดจอ: ใช้ภาพ SVG เอง ไม่ฝืนวาด 3D', async ({ page }) => {
  const errors = await open(page, 'p1-1');
  await expect(page.locator('.cs-scene > svg')).toHaveCount(1); await expect(page.locator('.cs-scene canvas')).toHaveCount(0);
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
  const errors = await open3d(page, 'p1-1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.cs-scene canvas')).toHaveAttribute('data-view', 'level');
  const at = () => page.evaluate(() => { const p = window.CodeSpaceStage.parts.bolt.g.position; return [p.x, p.z]; });
  expect(await at()).toEqual([-2, 0]);
  await run(page, 'robot.move(4);');
  await expect(page.locator('#cs-next')).toBeVisible(GL);
  const [x, z] = await at(); expect(x).toBeCloseTo(2, 3); expect(z).toBeCloseTo(0, 3);
  await page.waitForTimeout(1200);
  const drawn = await page.evaluate(async () => { const i = window.CodeSpaceStage.parts.R.info.render, a = i.frame; await new Promise((r) => setTimeout(r, 1500)); return i.frame - a; });
  expect(drawn, 'กะพริบตาได้ช่วงสั้นๆ เท่านั้น').toBeLessThan(75);
  await page.click('#cs-sound'); await page.reload();
  await expect(page.locator('#cs-sound')).toHaveAttribute('aria-label', 'เปิดเสียง');
  expect(errors).toEqual([]);
});

const mood = (page) => page.evaluate(() => /** @type {any} */ (window).CodeSpaceStage.parts.mood);
const boltAt = (page) => page.evaluate(() => { // จุดกลางตัว Bolt บนจอ
  const { bolt, cam } = /** @type {any} */ (window).CodeSpaceStage.parts, r = document.querySelector('canvas').getBoundingClientRect(), v = bolt.g.position.clone(); v.y += .58 * bolt.g.scale.y; v.project(cam);
  return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
});

test('แตะ Bolt = ร้อง Tanot (ไฟล์เสียงเปิดได้) · แตะที่อื่น/ปิดเสียง = เงียบ', async ({ page }) => {
  await page.addInitScript(() => { const w = /** @type {any} */ (window); w.said = []; const d = AudioContext.prototype.decodeAudioData; AudioContext.prototype.decodeAudioData = function (b, ok, no) { return d.call(this, b, (x) => { w.said.push(x.duration); ok(x); }, no); }; const s = AudioBufferSourceNode.prototype.start; w.plays = 0; AudioBufferSourceNode.prototype.start = function (...a) { w.plays++; return s.apply(this, a); }; });
  const errors = await open3d(page, '', upTo(2));
  const plays = () => page.evaluate(() => /** @type {any} */ (window).plays);
  const box = await page.locator('.cs-base canvas').boundingBox();
  await page.mouse.click(box.x + 8, box.y + box.height - 8); expect(await plays()).toBe(0);
  const [x, y] = await boltAt(page); await page.mouse.click(x, y);
  await expect.poll(plays, GL).toBe(1);
  const len = await page.evaluate(() => /** @type {any} */ (window).said[0]); expect(len).toBeGreaterThan(.4); expect(len).toBeLessThan(2);
  await page.click('#cs-sound'); await page.mouse.click(x, y); await page.waitForTimeout(200); expect(await plays()).toBe(1);
  expect(errors).toEqual([]);
});

test('อารมณ์ Bolt: แพ้เศร้า ชนะดีใจ (เล่นแอนิเมชันจริง) ไม่มี error', async ({ page }) => {
  const errors = await open3d(page, 'p1-1'); await page.emulateMedia({ reducedMotion: 'no-preference' });
  await run(page, 'robot.move(1);'); await expect.poll(() => mood(page), GL).toBe('sad');
  await run(page, 'robot.move(4);'); await expect.poll(() => mood(page), { ...GL, intervals: [50] }).toBe('happy');
  await expect(page.locator('.cs-win')).toBeVisible(GL);
  const turn = await page.evaluate(() => { const g = /** @type {any} */ (window).CodeSpaceStage.parts.bolt.g; return [Math.sin(g.rotation.y), g.position.y]; }); // หันหน้าเข้ากล้องหลังหมุนฉลอง
  expect(turn[0]).toBeCloseTo(Math.sin(.5 - Math.PI / 2), 2);
  expect(errors).toEqual([]);
});

test('ไม่แตะอะไร 1 นาที = งอน · แตะแล้วหาย · ระหว่างนั้นถ้ายังพิมพ์อยู่ไม่งอน', async ({ page }) => {
  await page.clock.install(); const errors = await open3d(page, 'p1-1');
  await page.clock.runFor(50000); await page.press('#cs-code', 'End'); await page.clock.runFor(50000); expect(await mood(page)).toBe('calm');
  await page.clock.runFor(12000); expect(await mood(page)).toBe('angry');
  await page.press('#cs-code', 'End'); expect(await mood(page)).toBe('calm');
  expect(errors).toEqual([]);
});

test('หน้าแรก: ครบทุกแทร็กของบทเรียน จำนวนข้อตรงจริง · ลิงก์เปิดข้อที่ยังไม่ผ่าน · กลับฐานได้', async ({ page }) => {
  const { TRACKS } = require('../coding.js'), all = TRACKS.reduce((n, t) => n + t.exercises.length, 0);
  await page.addInitScript(() => { if (window.origin !== 'null') localStorage.setItem('tanot:coding:progress', JSON.stringify({ 'js-variables::1': { passed: true, at: 1 }, 'html-basics::1': { passed: true, at: 1 } })); });
  const errors = await open(page); const n = page.locator('.cs-path a span, .cs-more div span');
  const sums = [], hrefs = []; for (const [tab, k] of [['js', 8], ['web', 2], ['py', 1], ['rs', 1], ['java', 0], ['js', 8]]) { // แบบฝึกอยู่ในแท็บของภาษานั้น (โปรเจกต์อยู่ทั้ง JavaScript และ HTML + CSS)
    await page.evaluate((h) => { location.hash = h; }, tab); await expect(page.locator('#cs-pick')).toHaveAttribute('data-set', tab); await expect(n).toHaveCount(k);
    for (const x of await page.locator('.cs-path a, .cs-more a').all()) { const h = await x.getAttribute('href'); if (!hrefs.includes(h)) { hrefs.push(h); sums.push((await x.locator('span').first().textContent()).split('/').map(Number)); } }
  }
  expect(sums.reduce((a, x) => a + x[1], 0)).toBe(all); expect(sums.reduce((a, x) => a + x[0], 0)).toBe(2);
  const ids = TRACKS.map((t) => t.id); for (const h of hrefs) expect(ids).toContain(h.split('#')[1]);
  await page.locator('.cs-path a').first().click();
  await expect(page).toHaveURL(/coding\.html#js-variables$/); await expect(page.locator('#itemNav [aria-current]')).toHaveAttribute('data-item', '2');
  await page.fill('#codeTextarea', 'console.log("x")'); await page.click('#runBtn'); await expect(page.locator('#boltFace')).toHaveAttribute('src', /bolt-sad/); await expect(page.locator('#playBtn')).toBeHidden();
  await page.click('#cxBack'); await expect(page).toHaveURL(/codespace\.html$/); await expect(page.locator('#cs-go')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ปุ่มสว่าง/มืดของเว็บเปลี่ยนทั้งหน้าและฉาก 3D ทันที · ค้างไว้ในหน้าบทเรียน', async ({ page }) => {
  const errors = await open3d(page);
  const look = () => page.evaluate(() => { const w = /** @type {any} */ (window), p = w.CodeSpaceStage?.parts; return [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).backgroundColor, p?.sky, p?.S.background.image.getContext('2d').getImageData(0, 0, 1, 1).data.join()]; });
  const a = await look(); expect(a[2]).toBe(a[0]);
  await page.click('#omeThemeBtn'); await expect.poll(async () => (await look())[2], GL).not.toBe(a[2]); await expect.poll(async () => (await look())[1], GL).not.toBe(a[1]);
  const b = await look(); expect(b[0]).toBe(b[2]); expect(b[3]).not.toBe(a[3]);
  expect(await page.evaluate(() => localStorage.getItem('ome:theme'))).toBe(b[0]);
  await page.goto('/coding.html'); const c = await look(); await page.click('#omeThemeBtn'); // prepare() ตั้งโหมดใหม่ทุกครั้งที่โหลด จึงกดสลับในหน้านี้เอง
  await expect.poll(async () => (await look())[1]).not.toBe(c[1]);
  expect(errors.filter((e) => !/sandboxed/.test(e))).toEqual([]);
});

/* ── ภารกิจ HTML + CSS (codespace-web.js) ── */
const webTo = (n) => Object.fromEntries(W.LEVELS.slice(0, n).map((l) => [l.id, { stars: 1, at: 1 }]));
const real = (errors) => errors.filter((e) => !/sandboxed/.test(e)); // init script ของเทสต์เองถูกกันในกรอบ = กรอบปิดสคริปต์จริง
const part = (page, sel) => page.frameLocator('.cw-mine').locator(sel);

test('อ่าน HTML/CSS: นับแท็ก/คำสั่ง · แท็กค้าง ปีกกา โคลอน เซมิโคลอนหาย บอกบรรทัดถูก', () => {
  for (const lv of W.LEVELS) { const r = (lv.kind === 'html' ? W.readHtml : W.readCss)(lv.solution); expect(r.issues, lv.id).toEqual([]); expect(r.count, lv.id).toBe(lv.par); }
  const h = (c) => W.readHtml(c).issues.map((x) => [x.why, x.v, x.line]), c = (x) => W.readCss(x).issues.map((i) => [i.why, i.line]);
  expect(h('<h1>a\n<p>b</p>')).toEqual([['open', '</h1>', 1]]);
  expect(h('<ul>\n<li>a\n</ul>')).toEqual([['open', '</li>', 2]]);
  expect(h('<p>a</p>\n</p>')).toEqual([['extra', '</p>', 2]]);
  expect(h('<!-- <p>\n -->\n<h1 a</h1>')[0]).toEqual(['bracket', '<h1>', 3]);
  expect(h('<img src="a>b"><br>')).toEqual([]);
  expect(c('.a {\n gap 2px;\n}')).toEqual([['colon', 2]]);
  expect(c('.a {\n display: flex\n gap: 2px;\n}')).toEqual([['semi', 2]]);
  expect(c('.a {\n gap: 2px;\n')).toEqual([['brace', 2]]);
  expect(c('/* { */\ngap: 2px;')).toEqual([['brace', 2]]);
  expect(c('.a { gap: 2px }')).toEqual([]);
});

test('ภารกิจเว็บ: เฉลยทุกด่านได้ 3 ดาวในฉากจริง · โค้ดตั้งต้นไม่ผ่าน · เล่นต่อกันจนจบแล้วกลับหน้าภารกิจเดิม', async ({ page }) => {
  const errors = await open(page, 'web', {});
  await expect(page.locator('#cs-pick b')).toHaveText('HTML + CSS');
  await expect(page.locator('.cs-lv:enabled')).toHaveCount(1);
  await page.click('#cs-go');
  for (const lv of W.LEVELS) {
    await expect(page.locator('#cs-code')).toHaveValue(lv.starter);
    await page.click('#cs-run'); await expect(page.locator('#cs-err'), lv.id).toBeVisible();
    await run(page, lv.solution);
    await expect(page.locator('.cs-win .st.on'), lv.id).toHaveCount(3);
    await page.click('#cs-next'); if (lv.id === 'h1-7') await page.click('#cs-go'); // จบตอนแรกกลับฐาน
  }
  await expect(page).toHaveURL(/#web$/); await expect(page.locator('.cs-lv .st.on')).toHaveCount(45); await expect(page.locator('.cs-planet')).toHaveCount(2);
  expect(Object.keys(await saved(page)).length).toBe(15);
  expect(real(errors)).toEqual([]);
});

test('ภารกิจเว็บ: ชิ้นส่วนโผล่ทันทีที่พิมพ์ · บอกสาเหตุและบรรทัด · แท็กค้างยังผ่านแต่ไม่ได้ดาวปิดแท็ก · เลขตายตัวไม่ได้ดาวจอเล็ก', async ({ page }) => {
  await open(page, 'h1-3', webTo(6)); const msg = page.locator('#cs-msg'), code = page.locator('#cs-code'), next = async (id) => { await page.goto('/codespace.html#' + id); await expect(page.locator('.cw-mine')).toBeVisible(); };
  await code.fill('<ul><li>Water</li></ul>'); await expect(part(page, 'li')).toHaveText('Water');
  for (const [text, want] of [['<h1>a</h1>\n<ul></ul>\n<li>x</li><li>x</li><li>x</li>', 'ต้องอยู่ข้างใน <ul>'], ['<h1>a</h1>\n<ul><li>x</li></ul>', 'ต้องมี <li> 3'], ['<h1></h1>\n<ul><li>x</li><li>x</li><li>x</li></ul>', 'ยังไม่มีข้อความ'], ['<h1>a</h1>\n<lu>x</lu>', 'บรรทัด 2ไม่รู้จักแท็ก <lu>']]) { await run(page, text); await expect(msg, text).toContainText(want); }
  await run(page, '<h1>a</h1>\n<ul>\n<li>x\n<li>x\n<li>x\n</ul>');
  await expect(page.locator('.cs-win .st.on')).toHaveCount(2); expect((await saved(page))['h1-3'].stars).toBe(5);
  await next('h1-4');
  for (const [text, want] of [['.dome {\n  background: orenge;\n}', 'บรรทัด 2ใช้ค่า orenge'], ['.dome {\n  backgroud: orange;\n}', 'ไม่รู้จักคำสั่ง backgroud'], ['.dome {\n  background: orange;\n}', 'ขนาดของ .dome'], ['.dome {\n  width: 200px;\n}', 'สีของ .dome']]) { await run(page, text); await expect(msg, text).toContainText(want); }
  await run(page, '.dome { background: orange; width: 58.82%; }'); // 200px พอดีเฉพาะจอนี้
  await expect(page.locator('.cs-win .st.on')).toHaveCount(2); expect((await saved(page))['h1-4'].stars).toBe(5);
  await next('h1-6'); await run(page, '.field {\n  display: flex;\n  justify-content: space-between;\n}'); await expect(msg).toContainText('ยังไม่อยู่ในเส้นประ');
});

test('จอของยาน: บอกสิ่งที่ขาด · เปลี่ยนกฎจอกว้างไม่ได้ดาวที่ 2 · รูปแมวขึ้นโดยไม่ต่อเน็ต', async ({ page }) => {
  await open(page, 'h2-1', webTo(14)); const msg = page.locator('#cs-msg');
  for (const [id, src, has] of [['h2-1', '<h1>a</h1><a>Map</a>', 'href="map.html"'], ['h2-2', '<h1>a</h1><img src="cat.png">', 'alt='], ['h2-3', '<label for="a">N</label><input id="b"><button>S</button>', 'คำเดียวกัน'], ['h2-4', '<h1>Log</h1><header></header><main><p>a</p></main><footer><p>b</p></footer>', 'ต้องอยู่ข้างใน <header>'], ['h2-5', '.card { padding: 16px; border: 2px solid red; margin-bottom: 20px; }', 'border-top-color'], ['h2-6', '.title { font-size: 32px; color: orange; }', 'text-align'], ['h2-7', '.badge { position: absolute; top: 8px; right: 8px; }', '.badge'], ['h2-8', '@media (max-width: 360px) {\n  .list {\n    gap: 1px;\n  }\n', 'ปีกกา']]) { await page.evaluate((h) => { location.hash = h; }, id); await expect(page.locator('.cw-mine')).toBeVisible(); await run(page, src); await expect(msg, id).toContainText(has); }
  await run(page, '.list { display: grid; gap: 10px; grid-template-columns: 1fr; }'); await expect(page.locator('.cs-win .st.on')).toHaveCount(2); await expect(page.locator('.cs-win')).toContainText('จอกว้างยังเหมือนเดิม');
  await page.evaluate(() => { location.hash = 'h2-2'; }); await page.fill('#cs-code', W.level('h2-2').solution); await expect.poll(() => part(page, 'img').evaluate((e) => getComputedStyle(e).content.slice(0, 9))).toBe('url("data');
});

test('ภารกิจเว็บ: โค้ดผู้เล่นรันสคริปต์ไม่ได้ โหลดของจากเน็ตไม่ได้ และแตะหน้าเว็บหลักไม่ได้', async ({ page }) => {
  await open(page, 'h1-1', {}); const hits = [], cut = []; page.on('request', (r) => { if (/evil/.test(r.url())) hits.push(r.url()); }); page.on('requestfailed', (r) => { if (/evil/.test(r.url()) && r.failure().errorText === 'csp') cut.push(r.url()); }); // csp = ถูกกันก่อนออกจากเบราว์เซอร์
  expect(await page.locator('.cw-mine').getAttribute('sandbox')).toBe('allow-same-origin');
  await page.fill('#cs-code', '<h1 onclick="parent.pwned=1">x</h1><img src="https://evil.test/a.png" onerror="parent.pwned=1"><script>parent.pwned=1</' + 'script><svg onload="parent.pwned=1"></svg><iframe srcdoc="<script>top.pwned=1</' + 'script>"></iframe><style>@import url(https://evil.test/b.css);h1{background:url(https://evil.test/c.png)}</style>');
  await expect(part(page, 'h1')).toHaveText('x'); await page.waitForTimeout(400);
  await page.evaluate(() => { const f = /** @type {HTMLIFrameElement} */ (document.querySelector('.cw-mine')); /** @type {any} */ (f.contentDocument.querySelector('h1')).click(); });
  expect(await page.evaluate(() => /** @type {any} */ (window).pwned)).toBeUndefined(); expect(hits.length).toBeGreaterThan(0); expect(cut.sort()).toEqual(hits.sort());
});

test('ภารกิจเว็บ: ปุ่มใส่โค้ดลงถูกที่ · เปิดเฉลยได้ดาวเดียว · สลับอังกฤษและธีมสดไม่ทิ้งโค้ด · Bolt งอนได้ · แตะ Bolt ไม่พัง', async ({ page }) => {
  await page.clock.install(); const errors = await open(page, 'h1-3', webTo(6)); const code = page.locator('#cs-code'), key = (t) => page.locator('.cs-keys .chip', { hasText: t });
  await key('<ul>').click(); await key('<li>').click(); await page.keyboard.type('Water');
  await expect(code).toHaveValue('<h1>Storage</h1>\n<ul></ul>\n<li>Water</li>');
  await page.goto('/codespace.html#h1-7'); await expect(page.locator('h1')).toContainText('7.');
  await code.evaluate((t) => { /** @type {any} */ (t).setSelectionRange(5, 5); }); await key('grid-template').click(); await page.keyboard.type('1fr');
  await expect(code).toHaveValue('.base {\n  grid-template-columns: 1fr;\n  display: grid;\n}\n\n.hall {\n  \n}\n');
  await code.evaluate((t) => { const x = /** @type {any} */ (t); x.setSelectionRange(x.value.length - 3, x.value.length - 3); }); await key('grid-column').click(); await page.keyboard.type('span 2');
  await expect(code).toHaveValue(/\.hall \{\n {2}grid-column: span 2;\n\}/);
  await page.click('#cs-lang'); await expect(page.locator('#cs-run')).toHaveText('Check'); await expect(code).toHaveValue(/span 2/);
  const sky = () => part(page, 'html').evaluate((h) => h.style.getPropertyValue('--sp-off') + h.style.colorScheme), was = await sky();
  await page.evaluate(() => { const h = document.documentElement; h.dataset.theme = h.dataset.theme === 'light' ? 'dark' : 'light'; }); await expect.poll(sky).not.toBe(was);
  await expect(page.locator('img[src*="bolt-"]:visible')).toHaveCount(1); await page.locator('#cs-face').click(); await page.clock.runFor(61000); await expect(page.locator('#cs-face')).toHaveClass(/angry/);
  await page.press('#cs-code', 'End'); await expect(page.locator('#cs-face')).toHaveClass(/calm/);
  await page.click('#cs-run'); await page.clock.runFor(600); await expect(page.locator('#cs-face')).toHaveClass(/sad/);
  for (let i = 0; i < 3; i++) await page.click('#cs-hint');
  await page.locator('dialog[open] .btn.primary').click(); await expect(code).toHaveValue(W.level('h1-7').solution);
  await page.click('#cs-run'); await page.clock.runFor(600); await expect(page.locator('.cs-win .st.on')).toHaveCount(1);
  expect(real(errors)).toEqual([]);
});

for (const [w, h] of [[360, 740], [844, 390], [1100, 800]]) test(`จอ ${w}×${h}: ปุ่มรันและโค้ดอยู่ในจอ ไม่ล้นแนวนอน กล่องชนะไม่ถูกตัด`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await open(page, 'p1-7');
  const ok = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('#cs-run')).toBeInViewport({ ratio: 1 });
    const cut = await page.evaluate(() => [...document.querySelectorAll('.cs-win > *, .cs-win .acts > *')].filter((e) => { const r = e.getBoundingClientRect(), s = document.querySelector('.cs-side').getBoundingClientRect(); return r.top < s.top - 1 || r.bottom > s.bottom + 1; }).length);
    expect(cut, 'กล่องชนะไม่ถูกตัด').toBe(0);
  };
  await ok();
  await run(page, C.level('p1-7').solution);
  await expect(page.locator('#cs-next')).toBeVisible({ timeout: 15000 }); // เล่นภาพครบทุกก้าว ~6 วิ
  await expect(page.locator('#cs-next')).toBeInViewport({ ratio: 1 });
  await ok();
  await page.goto('/codespace.html#h1-1'); await expect(page.locator('.cw-mine')).toBeVisible(); await ok();
  await page.goto('/codespace.html#p2-1'); await expect(page.locator('.cs-maps')).toBeVisible(); await ok(); await page.goto('/codespace.html#h1-1'); await expect(page.locator('.cw-mine')).toBeVisible();
  await run(page, '<h1>x</h1>'); await expect(page.locator('#cs-next')).toBeInViewport({ ratio: 1 }); await ok();
});
