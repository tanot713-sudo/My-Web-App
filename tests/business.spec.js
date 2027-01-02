// @ts-check
// ห้องเรียนธุรกิจ (classroom-business.html / biz-content.js / functions/api/files.js ns business)
// A. biz-content.js ล้วน · B. หน้า: เรียนจบหนึ่งบท ข้อมูลเก่าไม่หาย · C. นำเข้า → R2 → โหลดกลับ → ออฟไลน์ → การ์ดขึ้น review (พอร์ต 8172)
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const B = require('../biz-content.js');
const LAB = require('../biz-labs.js');
const { prepare } = require('./helpers');

const SRV = 'http://localhost:8172';
const HTML = fs.readFileSync(path.join(__dirname, '../classroom-business.html'), 'utf8');
const BUILTIN = JSON.parse(/<script id="course-data" type="application\/json">([\s\S]*?)<\/script>/.exec(HTML)[1]).business;
const copy = (v) => JSON.parse(JSON.stringify(v));
const mkQ = (p, n, ids) => Array.from({ length: n }, (_, i) => ({ ...(ids ? { id: 'q' + (i + 1) } : {}), q: `${p} ข้อ ${i + 1}`, options: ['ถูก ' + i, 'ลวง ก', 'ลวง ข', 'ลวง ค'], answer: 0, why: 'เพราะ ' + p }));
/** ชุดตัวอย่าง: 12 สาขาเดิม + ภาษีธุรกิจ + บทย่อย 2 บท (พื้นฐาน) ของบัญชีการเงิน */
function pack() {
  const c = copy(BUILTIN);
  c.management.quiz.push(...mkQ('จัดการเพิ่ม', 1));
  c.taxation = { title: 'x', overview: 'ภาพรวมภาษี', keyConcepts: ['ฐานภาษี'], lesson: '## ฐานภาษี\nเนื้อหา **สำคัญ**\n| ปี | ฐาน | หมายเหตุ |\n|---|---|---|\n| 1 | 1,000 | |\n| 2 | (200) | <i>ก</i> |\n\n- ข้อหนึ่ง', quiz: mkQ('ภาษี', 5) };
  c['financial-accounting'].lessons = { b1: { overview: '', keyConcepts: [], lesson: '## สมการ\nเนื้อหา', quiz: mkQ('สมการ', 5, true) }, b2: { lesson: 'เนื้อหา', quiz: mkQ('เดบิต', 5, true) } };
  return { business: c };
}
const codeOf = (fn) => { try { fn(); return ''; } catch (e) { return e.code; } };

test.describe('A. biz-content.js', () => {
  test('แผนที่: 35 สาขา 237 บท 10 กลุ่ม · 12 สาขาในหน้าเรียงและชื่อตรงแผนที่ เฉลยอยู่ในช่วง', () => {
    expect(B.FIELDS.length).toBe(35);
    expect(new Set(B.FIELDS.map((f) => f.id)).size).toBe(35);
    expect(B.FIELDS.flatMap((f) => f.levels.flat()).length).toBe(237);
    expect(new Set(B.FIELDS.map((f) => f.group)).size).toBe(10);
    expect(Object.keys(BUILTIN).sort((a, b) => B.FIELDS.findIndex((f) => f.id === a) - B.FIELDS.findIndex((f) => f.id === b))).toEqual(Object.keys(B.clean({ business: BUILTIN })));
    Object.keys(BUILTIN).forEach((id) => expect(BUILTIN[id].title).toBe(B.field(id).title));
  });
  test('คีย์การ์ดเดิมไม่เปลี่ยน · บทย่อยใช้ id ของข้อ', () => {
    const c = B.clean(pack());
    expect(B.questions(c, 'management').map((q) => q.key).slice(0, 2)).toEqual(['business:management:0', 'business:management:1']);
    expect(B.questions(c, 'management')[0].q).toBe('หน้าที่การจัดการ 4 ด้านตามแนวคิดคลาสสิกคืออะไร?');
    expect(B.questions(c, 'financial-accounting/b1')[0].key).toBe('business:financial-accounting:b1-q1');
    expect(new Set(B.bank(c).map((q) => q.key)).size).toBe(48 + 1 + 5 + 10);
  });
  test('บทเรียนของสาขา: ทดลอง → บทสรุปทีละหัวข้อ → คำถามท้ายสาขา → บทย่อย · จบคำถามท้ายสาขา (ข้อมูลเก่า) = บทสรุปนับว่าเรียนแล้ว', () => {
    const p = pack(); p.business['financial-accounting'].lesson = 'นำ\n## หนึ่ง\nก\n### ย่อย\nข\n## สอง\nค';
    const c = B.clean(p), ls = B.lessons(c, 'financial-accounting');
    expect(ls.map((l) => l.id)).toEqual(['lab:equation', 'financial-accounting@', 'financial-accounting@หนึ่ง', 'financial-accounting@สอง', 'financial-accounting', 'financial-accounting/b1', 'financial-accounting/b2']);
    expect(B.parts(c['financial-accounting'])[1].md).toContain('### ย่อย');
    expect(B.lessons(c, 'hrm').map((l) => l.id)).toEqual(['hrm@', 'hrm']); // ไม่มีบทอ่าน = บทสรุปบทเดียว
    expect(B.lessons(c, 'real-estate')).toEqual([]);
    const done = (m, lv) => ls.filter((l) => B.isDone(l, m, (u) => lv[u] || 0)).length;
    expect([done({}, {}), done({ 'financial-accounting@หนึ่ง': { at: 1 } }, {}), done({}, { 'financial-accounting': 1 })]).toEqual([0, 1, 4]);
  });
  test('บททดลอง: ทุกบทมีจอครบ · ค่าเริ่มภารกิจยังไม่ผ่านและมีค่าที่ผ่านได้ · การ์ดทบทวนใช้คีย์ lab-', () => {
    expect(LAB.ids).toEqual(Object.keys(B.LABS));
    for (const id of LAB.ids) {
      const l = B.LABS[id], lab = LAB.get(id), flow = LAB.flow(id);
      expect(B.field(l.field).levels.flat().some((t) => t.id === l.topic)).toBe(true);
      expect(flow.map((s) => s.k).slice(-2)).toEqual(['quiz', 'end']);
      for (const s of flow) if (s.v) expect(lab.sim.svg(s.v)).not.toMatch(/NaN|undefined/);
      for (const s of flow.filter((x) => x.k === 'mission')) {
        expect(!!s.ok(s.v)).toBe(false);
        let all = [s.v];
        for (const c of lab.sim.ct.filter((x) => s.c.includes(x[1]))) {
          const vals = c[0] === 't' ? [0, 1] : Array.from({ length: Math.floor((c[4] - c[3]) / c[5]) + 1 }, (_, i) => c[3] + i * c[5]);
          all = all.flatMap((v) => vals.map((x) => ({ ...v, [c[1]]: x })));
        }
        expect(all.some((v) => s.ok(v)), id + ' ' + s.h).toBe(true);
      }
      expect(new Set(l.quiz.options).size).toBe(4);
    }
    const mk = LAB.get('price').sim, be = LAB.get('breakeven').sim, ac = LAB.get('equation').sim;
    expect([mk.calc({ p: 50, s: 0 }).gap, mk.calc({ p: 40, s: 0 }).gap, be.calc({ p: 60, q: 1000 }).pf, be.calc({ p: 60, q: 1500 }).pf]).toEqual([0, 80, 0, 18000]);
    for (const x of [{ b: 0, c: 0, d: 0 }, { b: 1, c: 0, d: 1 }, { b: 1, c: 1, d: 1 }]) { const r = ac.calc(x); expect(r.t).toBe(r.li + r.ow); }
    expect(B.cards(B.clean(pack())).slice(-3).map((q) => q.key)).toEqual(['business:business-economics:lab-price', 'business:financial-accounting:lab-equation', 'business:entrepreneurship:lab-breakeven']);
  });
  test('ไฟล์ผิดรูปแบบไม่ผ่าน', () => {
    const bad = (fn) => { const p = pack(); fn(p.business); return codeOf(() => B.clean(p)); };
    expect(codeOf(() => B.clean({}))).toBe('bad');
    expect(bad((c) => { c.nope = c.management; })).toBe('bad');
    expect(bad((c) => { c.management.quiz[0].answer = 4; })).toBe('bad');
    expect(bad((c) => { c.management.quiz[0].options[1] = c.management.quiz[0].options[0]; })).toBe('bad');
    expect(bad((c) => { c['financial-accounting'].lessons.zz = { quiz: [] }; })).toBe('bad');
    expect(bad((c) => { c['financial-accounting'].lessons.b1.quiz[1].id = 'q1'; })).toBe('bad');
  });
  test('รวมชุด: เก็บสาขา/บทที่ไฟล์ใหม่ไม่มี · คำถามเดิมหายหรือสลับ = ไม่รับ · แก้ถ้อยคำได้', () => {
    const old = B.clean(pack()), one = (fn) => { const p = { business: { management: copy(pack().business.management) } }; fn(p.business.management.quiz); return B.clean(p); };
    expect(Object.keys(B.merge(old, one(() => {}))).length).toBe(13);
    expect(Object.keys(B.merge(old, B.clean({ business: { 'financial-accounting': BUILTIN['financial-accounting'] } }))['financial-accounting'].lessons)).toEqual(['b1', 'b2']);
    expect(codeOf(() => B.merge(old, one((q) => q.pop())))).toBe('order');
    expect(codeOf(() => B.merge(old, one((q) => q.reverse())))).toBe('order');
    expect(B.merge(old, one((q) => { q[0].q = 'ถ้อยคำใหม่'; })).management.quiz[0].q).toBe('ถ้อยคำใหม่');
    const lost = pack(); lost.business['financial-accounting'].lessons.b1.quiz.shift();
    expect(codeOf(() => B.merge(old, B.clean(lost)))).toBe('order');
  });
  test('ความชำนาญ: 80% = คล่อง · ทดสอบท้ายระดับเลื่อนเป็นแม่น / ข้อผิดลดหนึ่งขั้น', () => {
    expect([B.afterUnit(0, 3, 5), B.afterUnit(0, 4, 5), B.afterUnit(3, 0, 5)]).toEqual([1, 2, 3]);
    const lv = { a: 2, b: 2, c: 1 }, get = (u) => lv[u];
    const ans = (n, u) => Array.from({ length: n }, () => ({ unit: u, ok: true }));
    expect(B.afterTest(get, ['a', 'b', 'c'], ans(5, 'a').concat(ans(4, 'b'), [{ unit: 'b', ok: false }]))).toEqual({ a: 3, b: 1 });
    expect(B.afterTest(get, ['a', 'c'], ans(1, 'a').concat([{ unit: 'c', ok: false }, { unit: 'c', ok: false }]))).toEqual({});
  });
});

const OLD = {
  'lbe:business:xp': 1550, 'lbe:business:written': { 'management:0': 'คำตอบเก่า' }, 'lbe:business:completed': { 'business:hrm': true },
  'lbe:business:notes': { 'business:marketing': { text: 'โน้ตเก่า', updatedAt: 5 } },
  'lbe:business:srs': { 'business:hrm:0': { interval: 7, due: 9e12 } }, 'lbe:business:exams': [{ date: '2026-10-01T00:00:00.000Z', score: 8, total: 10, sec: 300 }]
};
async function open(page, url, files) {
  const errors = await prepare(page, {});
  await page.addInitScript(([o, f]) => {
    if (f) window.TANOT_FILES = { enabled: true };
    if (!localStorage.getItem('__s')) { Object.keys(o).forEach((k) => localStorage.setItem(k, JSON.stringify(o[k]))); localStorage.setItem('__s', '1'); }
  }, [OLD, files]);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('main.bz .tabs, [data-k="run"]');
  return errors;
}
const ls = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('lbe:business:')).map((k) => [k, JSON.parse(localStorage.getItem(k))])));
/** ตอบทุกข้อ: wrongAt = ลำดับข้อที่ตั้งใจตอบผิด */
async function answerAll(page, answers, wrongAt = []) {
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i];
    await page.locator(`[data-k="opt"][data-o="${wrongAt.includes(i) ? (a + 1) % 4 : a}"]`).click();
    if (await page.locator('[data-k="check"]').count()) await page.locator('[data-k="check"]').click();
    await page.locator('[data-k="next"]').click();
  }
  await expect(page.locator('[data-k="result"]')).toBeVisible();
}

test.describe('B. หน้าเรียน', () => {
  test('ค้นหา → สาขา → อ่าน → คำถาม → ความชำนาญเปลี่ยน · ข้อมูลเก่าครบ', async ({ page }) => {
    const errors = await open(page, '/classroom-business.html');
    await expect(page.locator('[data-k="line"]')).toHaveCount(10);
    await expect(page.locator('[data-k="station"]')).toHaveCount(4);
    await page.fill('[data-k="search"]', 'มอบอำนาจ'); // ชื่อบท ไม่ใช่ชื่อสาขา
    await expect(page.locator('[data-k="field"]')).toHaveCount(1);
    await page.locator('[data-k="field"]').click();
    await page.locator('[data-k="field-start"]').click();
    await page.locator('[data-k="quiz"]').click(); // ไม่มีชุดจาก Cloudflare = บทสรุปตอนเดียว
    await answerAll(page, BUILTIN.management.quiz.map((q) => q.answer));
    await page.locator('[data-k="exit"]').click();
    await expect(page).toHaveURL(/#f\/management$/);
    const s = await ls(page);
    expect(s['lbe:business:mastery'].management.lv).toBe(2);
    await expect(page.locator('.bz-st.full [data-k="lesson"]')).toHaveCount(2);
    expect(s['lbe:business:completed']).toEqual({ 'business:hrm': true, 'business:management': true });
    expect(s['lbe:business:srs']['business:hrm:0']).toEqual(OLD['lbe:business:srs']['business:hrm:0']);
    expect(s['lbe:business:srs']['business:management:3'].interval).toBe(1);
    expect(s['lbe:business:xp']).toBe(1550 + 400);
    for (const k of ['written', 'notes', 'exams']) expect(s['lbe:business:' + k]).toEqual(OLD['lbe:business:' + k]);
    await page.goBack(); // ผลสอบ/คำถาม
    expect(errors).toEqual([]);
  });
  test('ตอบผิด: เห็นเฉลย · ทำเฉพาะข้อที่ผิดไม่นับคะแนน · พิมพ์ตอบเองบันทึกคีย์เดิม', async ({ page }) => {
    await open(page, '/classroom-business.html#q/management');
    const ans = BUILTIN.management.quiz.map((q) => q.answer);
    await page.locator('[data-k="mode"]').click();
    await page.fill('[data-k="typed"]', 'พิมพ์เอง');
    await page.locator('[data-k="show"]').click();
    await page.locator('[data-k="missed"]').click();
    await page.locator('[data-k="mode"]').click();
    await answerAll(page, ans.slice(1));
    const before = await ls(page);
    expect(before['lbe:business:written']['management:0']).toBe('พิมพ์เอง');
    expect(before['lbe:business:mastery'].management.lv).toBe(1); // 3/4 < 80%
    await page.locator('[data-k="retry-wrong"]').click();
    await answerAll(page, [ans[0]]);
    expect(await ls(page)).toEqual(before);
  });
  test('สอบรวมบันทึกผลต่อจากของเดิม · โน้ตเก่าค้นและเปิดได้', async ({ page }) => {
    await open(page, '/classroom-business.html#exam');
    await page.locator('[data-k="start10"]').click();
    for (let i = 0; i < 10; i++) { await page.locator('[data-k="opt"]').first().click(); await page.locator('[data-k="next"]').click(); }
    await expect(page.locator('.bz-res > li')).toHaveCount(10);
    const ex = (await ls(page))['lbe:business:exams'];
    expect(ex.length).toBe(2);
    expect(ex[1]).toEqual(OLD['lbe:business:exams'][0]);
    await page.locator('[data-k="exit"]').click();
    await page.locator('[data-k="tab-notes"]').click();
    await page.fill('[data-k="notesQuery"]', 'โน้ตเก่า');
    await page.locator('[data-k="noteRow"]').click();
    await expect(page.locator('[data-k="note"]')).toHaveValue('โน้ตเก่า');
  });
});

test('D. บททดลอง: เรียนจบหนึ่งบท · ตอบผิดครั้งแรก = การ์ดทบทวนพรุ่งนี้ · แก้แล้วไม่ทับผล · เมนูเว็บกดไม่ได้ระหว่างเรียน', async ({ page }) => {
  const errors = await open(page, '/classroom-business.html');
  await page.locator('[data-k="station"][data-id="business-economics"]').click();
  await page.locator('[data-k="field-start"]').click();
  await expect(page).toHaveURL(/#l\/price$/);
  await expect(page.locator('.ome-nav[inert], [inert] .ome-nav')).toHaveCount(1);
  const fwd = page.locator('[data-k="fwd"]'), opt = (o) => page.locator(`[data-k="opt"][data-o="${o}"]`), check = page.locator('[data-k="check"]');
  for (let i = 0; i < 3; i++) await fwd.click();
  await opt(1).click(); await check.click();
  await expect(fwd).toHaveCount(0); // ทายผิด = ลองใหม่ก่อน
  await page.locator('[data-k="again"]').click(); await opt(0).click(); await check.click(); await fwd.click();
  await page.locator('[data-k="r-p"]').fill('60');
  await expect(page.locator('.bz-ro dd').nth(2)).toHaveText('80');
  await fwd.click(); await fwd.click();
  for (const p of [50, 40, 60]) { await expect(fwd).toHaveCount(0); await page.locator('[data-k="r-p"]').fill(String(p)); await fwd.click(); }
  await opt(2).click(); await check.click();
  await page.locator('[data-k="again"]').click(); await opt(0).click(); await check.click(); await fwd.click();
  await expect(page.locator('[data-k="node"]')).toHaveCount(6);
  const s = await ls(page), card = s['lbe:business:srs']['business:business-economics:lab-price'];
  expect(card.interval).toBe(1);
  expect(Math.round((card.due - Date.now()) / 864e5)).toBe(1);
  expect(s['lbe:business:mastery']['lab:price'].lv).toBe(1);
  expect(s['lbe:business:xp']).toBe(1550); // ผิดครั้งแรกไม่ได้ XP
  await page.locator('[data-k="done"]').click();
  await expect(page.locator('.bz-st.full [data-id="lab:price"]')).toBeVisible();
  expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0);
  expect(errors).toEqual([]);
});

test('E. เรียนวันนี้: ทบทวนที่ถึงรอบไม่เกิน 8 ข้อ ค้างนานก่อน → ต่อบทใหม่ · ทำค้างแล้วกลับมาต่อจอเดิม ไม่นับคะแนนซ้ำ', async ({ page }) => {
  const errors = await open(page, '/classroom-business.html');
  await page.evaluate(() => {
    const srs = {}; for (let i = 0; i < 4; i++) for (const f of ['management', 'marketing', 'hrm']) srs[`business:${f}:${i}`] = { interval: 1, due: Date.now() - (f === 'hrm' ? 9e6 : 1e6) - i };
    localStorage.setItem('lbe:business:srs', JSON.stringify(srs));
  });
  await page.reload();
  await page.locator('[data-k="today"]').click();
  await expect(page).toHaveURL(/#today$/);
  const answer = async () => { await page.locator('[data-k="opt"][data-o="0"]').click(); await page.locator('[data-k="check"]').click(); await page.locator('[data-k="next"]').click(); };
  for (let i = 0; i < 8; i++) await answer();
  const left = Object.entries((await ls(page))['lbe:business:srs']).filter(([, v]) => v.due <= Date.now()).map(([k]) => k);
  expect(left.length).toBe(4);
  expect(left.some((k) => /:hrm:/.test(k))).toBe(false);
  await page.locator('[data-k="exit"]').click();
  await expect(page).toHaveURL(/#u\/management@0$/);

  // คำถามท้ายสาขา: ตอบ 1 ข้อแล้วปิด → เปิดใหม่เริ่มข้อ 2 และรอบเดียวกันจบครบ
  await page.goto('/classroom-business.html#q/management');
  await answer();
  const xp = (await ls(page))['lbe:business:xp'];
  await page.reload();
  await expect(page.locator('[data-k="player"] [role="progressbar"]')).toHaveAttribute('aria-valuenow', '2');
  expect((await ls(page))['lbe:business:xp']).toBe(xp);
  while (await page.locator('[data-k="opt"]').count()) await answer();
  await expect(page.locator('.bz-res > li')).toHaveCount(4);
  let s = await ls(page);
  expect(s['lbe:business:mastery'].management.lv).toBeGreaterThan(0);
  expect(s['lbe:business:resume']).toEqual({});

  // บททดลอง: ค้างจอ 3 → เปิดใหม่อยู่จอ 3 พร้อมรูปของจอนั้น
  await page.goto('/classroom-business.html#l/price');
  for (let i = 0; i < 2; i++) await page.locator('[data-k="fwd"]').click();
  const h = await page.locator('[data-k="player"] h1').textContent();
  await page.locator('[data-k="close"]').click();
  s = await ls(page);
  expect(s['lbe:business:resume']['l/price'].st).toBe(2);
  await page.locator('[data-k="lesson"][data-id="lab:price"]').click();
  await expect(page.locator('[data-k="player"] h1')).toHaveText(h);
  expect(errors).toEqual([]);
});

test('F. มือถือ: ปุ่มเดียวเลือกสาย เห็นครบ 10 สาย เลือกแล้วพับ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/classroom-business.html');
  const btn = page.locator('[data-k="lines"]'), lines = page.locator('[data-k="line"]');
  await expect(lines.first()).toBeHidden();
  await btn.click();
  for (let i = 0; i < 10; i++) await expect(lines.nth(i)).toBeVisible();
  await lines.nth(2).click();
  await expect(lines.first()).toBeHidden();
  await expect(btn).toBeFocused();
  await expect(page.locator('.bz-pick')).toHaveAttribute('data-bz', 'fin');
  // ค้นหาอยู่ในรายชื่อสาย: ผลแทนที่แผนที่ ช่องค้นหายังโฟกัสอยู่ · เลือกสาย = ล้างคำค้น
  await btn.click();
  await page.locator('[data-k="search"]').pressSequentially('มอบอำนาจ');
  await expect(page.locator('[data-k="field"]')).toHaveCount(1);
  await expect(page.locator('[data-k="search"]')).toBeFocused();
  await expect(page.locator('[data-k="station"]')).toHaveCount(0);
});

test('G. ทุกสายมีภาพประจำสาย · บทวันนี้ใช้ไดอะแกรมเมื่อเป็นบททดลอง', async ({ page }) => {
  const errors = await open(page, '/classroom-business.html');
  await expect(page.locator('[data-k="today-box"] .bz-sc rect').first()).toBeVisible();
  for (const g of B.GROUPS) {
    await page.evaluate((h) => { location.hash = h; }, 'f/' + B.FIELDS.find((f) => f.group === g[0]).id);
    await expect(page.locator(`.bz-field[data-bz="${g[0]}"] .bz-sc .c`).first()).toBeVisible();
  }
  await page.evaluate(() => { localStorage.setItem('lbe:business:last', JSON.stringify({ u: 'financial-accounting', at: 1 })); location.hash = ''; });
  await page.reload();
  await expect(page.locator('[data-k="today-box"]')).toHaveAttribute('data-bz', 'acct');
  await expect(page.locator('[data-k="today-box"] svg[viewBox="0 0 364 296"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('C. นำเข้าขึ้น R2 → โหลดกลับ → ทดสอบท้ายระดับ → ออฟไลน์ → การ์ดขึ้นหน้าทบทวน', async ({ page, request }) => {
  await request.post(SRV + '/__reset');
  await open(page, SRV + '/classroom-business.html', true);
  await expect(page.locator('[data-k="net"] [data-k="import"]')).toBeVisible(); // ยังไม่มีชุด
  const file = (v) => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)) });
  const dlg = page.locator('dialog[open]');
  // ไฟล์เสีย = ไม่อัปโหลด
  await page.setInputFiles('[data-k="import-file"]', file('{}'));
  await expect(dlg).toContainText('ไม่ใช่ชุดเนื้อหา');
  await dlg.locator('button').last().click();
  expect(await (await request.get(SRV + '/__files')).json()).toEqual([]);
  await page.setInputFiles('[data-k="import-file"]', file(pack()));
  await expect(dlg).toContainText('13 สาขา 64 ข้อ');
  await dlg.locator('button.primary, button.ok').last().click();
  await expect(page.locator('[data-k="net"]')).toHaveCount(0);
  const keys = await (await request.get(SRV + '/__files')).json();
  expect(keys.length).toBe(1); expect(keys[0]).toMatch(/^business\//);
  // เครื่องที่ไม่มีชุดจำไว้ → โหลดจาก R2
  await page.evaluate(() => caches.delete('tanot-business-v1'));
  await page.goto(SRV + '/classroom-business.html#u/taxation'); await page.reload();
  await expect(page.locator('.bz-read strong')).toHaveText('สำคัญ');
  await expect(page.locator('.bz-read th')).toHaveText(['ปี', 'ฐาน', 'หมายเหตุ']);
  await expect(page.locator('.bz-read tbody tr')).toHaveCount(2); // แถว |---| ไม่เป็นข้อมูล
  await expect(page.locator('.bz-read td.n')).toHaveText(['1,000', '(200)']); // ช่องแรกชิดซ้ายเสมอ
  await expect(page.locator('.bz-read td').last()).toHaveText('<i>ก</i>');
  await page.locator('[data-k="close"]').click();
  // บทย่อย 2 บทคล่อง แล้วทดสอบท้ายระดับเต็ม → แม่น
  for (const b of ['b1', 'b2']) { await page.evaluate((h) => { location.hash = h; }, 'q/financial-accounting/' + b); await answerAll(page, [0, 0, 0, 0, 0]); }
  await page.locator('[data-k="exit"]').click();
  await page.locator('[data-k="leveltest"]').click();
  await answerAll(page, Array(10).fill(0));
  const m = (await ls(page))['lbe:business:mastery'];
  expect([m['financial-accounting/b1'].lv, m['financial-accounting/b2'].lv, m['financial-accounting#0'].ok]).toEqual([3, 3, 10]);
  // Cloudflare ล่ม → ใช้ชุดที่จำไว้ในเครื่อง
  await page.route('**/api/files**', (r) => r.abort());
  await page.goto(SRV + '/classroom-business.html#'); await page.reload();
  await expect(page.locator('[data-k="net"]')).toContainText('ติดต่อ Cloudflare ไม่ได้');
  await page.locator('[data-k="line"][data-bz="acct"]').click();
  await page.locator('[data-k="station"][data-id="taxation"]').click();
  await expect(page.locator('[data-k="field-start"]')).toBeVisible();
  // การ์ดของเนื้อหาใหม่และของเดิมมีหน้าการ์ดใน review.html
  await page.evaluate(() => localStorage.setItem('lbe:business:srs', JSON.stringify({ 'business:taxation:0': { interval: 1, due: 1 }, 'business:financial-accounting:b1-q2': { interval: 1, due: 2 }, 'business:management:0': { interval: 1, due: 3 } })));
  await page.goto(SRV + '/review.html#biz');
  await expect(page.locator('#rvCard .q')).toContainText('ภาษี ข้อ 1');
  await expect(page.locator('.rv-more a[href="classroom-business.html"]')).toHaveCount(0);
});
