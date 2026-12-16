// @ts-check
// หน้า coding: เฉลย (ปุ่ม "ดูเฉลย" + XP ครึ่งเดียว) · การ์ดทบทวนข้อที่เคยทำไม่ผ่าน (review.html) · แทร็ก Python
// ทุกข้อที่มี solution ต้องผ่านตัวตรวจจริงของหน้า: JS/HTML/DOM รันในหน้าจริง (Worker ตัวจริง) ·
// Rust/Python ใช้ rustc/python ในเครื่องรันแล้วตรวจ stdout ด้วย checkRustTests/checkPyTests ของหน้า (ไม่มีโปรแกรมนั้น = ข้าม)
// แทร็กเสริมจาก R2 ไม่อยู่ใน repo — อ่าน content-private/coding-extra.json ถ้ามีในเครื่อง (ไม่มี = ข้าม)
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const { prepare: prepareRaw } = require('./helpers');
/* iframe พรีวิวที่รันโค้ดผู้เรียนเป็น sandbox (ไม่มี allow-same-origin) — error ของมันไม่ใช่ของหน้า (แบบเดียวกับ coding-content.spec.js) */
const prepare = prepareRaw;
const clean = (errors) => errors.filter((e) => !/sandboxed/.test(e));

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'coding.js'));
const FS = require(path.join(ROOT, 'fsrs.js'));

const exercisesOf = (tr) => (tr.exercises || []).map((ex, i) => ({ ex, n: i + 1 }));
const tracks = C.TRACKS.filter((t) => t.kind !== 'reading');

let extra = null;
try { extra = C.cleanExtra(JSON.parse(fs.readFileSync(path.join(ROOT, 'content-private', 'coding-extra.json'), 'utf8'))); } catch (e) { extra = null; }
const extraRaw = (() => { try { return fs.readFileSync(path.join(ROOT, 'content-private', 'coding-extra.json'), 'utf8'); } catch (e) { return null; } })();

test.describe('เฉลยของแทร็กใน repo', () => {
  test('ทุกข้อมี solution ที่ไม่ซ้ำโค้ดตั้งต้น (ยกเว้นแทร็ก reading)', () => {
    const bad = [];
    for (const tr of tracks) for (const { ex, n } of exercisesOf(tr)) {
      if (typeof ex.solution !== 'string' || !ex.solution.trim()) bad.push(`${tr.id}::${n} ไม่มี solution`);
      else if (ex.solution === ex.starter) bad.push(`${tr.id}::${n} solution ซ้ำ starter`);
    }
    expect(bad).toEqual([]);
  });

  test('แทร็ก Python: 3 แทร็ก ทุกข้อมีคำใบ้ 3 ระดับ + solution', () => {
    const py = C.TRACKS.filter((t) => t.kind === 'python');
    expect(py.map((t) => t.id)).toEqual(['py-basics', 'py-flow', 'py-data']);
    for (const tr of py) for (const { ex, n } of exercisesOf(tr)) {
      expect(ex.hints, `${tr.id}::${n}`).toHaveLength(3);
      expect(ex.solution, `${tr.id}::${n}`).toBeTruthy();
    }
  });

  test('cleanExtra รับ solution เป็นข้อความเท่านั้น', () => {
    const base = { v: 1, source: { name: 'x', url: 'https://example.com', license: 'MIT' }, js: [{ id: 'js-sol-x', kind: 'js', label: 'ก', labelEn: 'A', concept: { explain: 'e', example: 'x' }, exercises: [{ title: 't', instructions: 'i', starter: 's', solution: 'let a = 1;', tests: [{ type: 'log-includes', expected: '1', label: 'l' }] }] }] };
    expect(C.cleanExtra(base).js[0].exercises[0].solution).toBe('let a = 1;');
    const bad = JSON.parse(JSON.stringify(base));
    bad.js[0].exercises[0].solution = 5;
    expect(C.cleanExtra(bad)).toBeNull();
  });
});

test.describe('กฎปุ่มดูเฉลย / XP / การ์ด (ตรรกะล้วน)', () => {
  const ex = { title: 'ข้อ', instructions: 'โจทย์', solution: 'x', hints: ['a', 'b', 'c'] };
  test('solutionUnlocked: ไม่มี solution = ไม่โผล่ · รันไม่ผ่าน ≥ 3 · หรือเปิดคำใบ้ครบทุกระดับ', () => {
    expect(C.solutionUnlocked({ title: 't', hints: ['a'] }, 9, 9)).toBe(false);
    expect(C.solutionUnlocked(ex, 0, 0)).toBe(false);
    expect(C.solutionUnlocked(ex, 2, 2)).toBe(false);
    expect(C.solutionUnlocked(ex, 3, 0)).toBe(true);
    expect(C.solutionUnlocked(ex, 0, 3)).toBe(true);
    expect(C.solutionUnlocked({ solution: 'x' }, 2, 0)).toBe(false); // ข้อที่ไม่มีคำใบ้ นับเฉพาะรันไม่ผ่าน
    expect(C.solutionUnlocked({ solution: 'x' }, 3, 0)).toBe(true);
  });
  test('xpForPass: ผ่านเอง = เต็ม · ผ่านหลังเปิดเฉลย = ครึ่ง (ปัดลง)', () => {
    expect(C.XP_PER_EXERCISE).toBe(20);
    expect(C.xpForPass(false)).toBe(20);
    expect(C.xpForPass(true)).toBe(10);
  });
  test('makeCodingCard: id ตายตัวต่อข้อ · หน้า=โจทย์ หลัง=เฉลย · แทร็กจากแหล่งภายนอกเก็บแค่ชื่อข้อ · ถึงกำหนดพรุ่งนี้', () => {
    const now = 1000;
    const own = C.makeCodingCard({ id: 'js-x', label: 'ตัวแปร' }, 2, ex, now);
    expect(own).toMatchObject({ id: 'cc-js-x-2', trackId: 'js-x', n: 2, subject: 'ตัวแปร', front: 'ข้อ\nโจทย์', back: 'x', createdAt: now, dueAt: now + 86400000 });
    const ext = C.makeCodingCard({ id: 'js-y', label: 'L', source: { name: 's' } }, 1, ex, now);
    expect(ext.front).toBe('ข้อ');
    expect(C.makeCodingCard({ id: 'js-x', label: 'L' }, 2, { title: 't', instructions: 'i' }, now).back).toBe('t');
  });
});

/* ── Python / Rust: รันในเครื่องด้วยโปรแกรมจริง ── */
const hasCmd = (cmd, args) => { try { return spawnSync(cmd, args, { stdio: 'ignore' }).status === 0; } catch (e) { return false; } };
const PY = ['python', 'python3'].find((c) => hasCmd(c, ['--version']));
const HAS_RUSTC = hasCmd('rustc', ['--version']);

function runPy(code) {
  const r = spawnSync(PY, ['-I', '-X', 'utf8', '-c', code], { encoding: 'utf8', timeout: 15000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  return { ok: r.status === 0, stdout: r.stdout || '' };
}
test.describe('แทร็ก Python — เฉลยผ่านตัวตรวจ ส่วนโค้ดตั้งต้นต้องไม่ผ่าน', () => {
  test.skip(!PY, 'ไม่มี python ในเครื่อง');
  for (const tr of C.TRACKS.filter((t) => t.kind === 'python')) {
    test(tr.id, () => {
      for (const { ex, n } of exercisesOf(tr)) {
        const sol = runPy(ex.solution);
        expect(sol.ok, `${tr.id}::${n} เฉลยรันไม่ผ่าน`).toBe(true);
        const res = C.checkPyTests(ex.solution, sol.stdout, ex.tests);
        expect(res.filter((r) => !r.pass).map((r) => r.label), `${tr.id}::${n} เฉลย`).toEqual([]);
        const st = runPy(ex.starter);
        const stRes = st.ok ? C.checkPyTests(ex.starter, st.stdout, ex.tests) : [{ pass: false }];
        expect(stRes.every((r) => r.pass), `${tr.id}::${n} โค้ดตั้งต้นผ่านเองโดยไม่แก้`).toBe(false);
      }
    });
  }
  test('checkPyTests: // (หารปัดเศษ) ไม่ใช่คอมเมนต์ · # คือคอมเมนต์', () => {
    expect(C.checkPyTests('x = 135 // 60', '2', [{ type: 'code-matches', pattern: '//\\s*60', label: 'a' }])[0].pass).toBe(true);
    expect(C.checkPyTests('# total = a * b\nx = 1', '', [{ type: 'code-matches', pattern: 'a\\s*\\*\\s*b', label: 'a' }])[0].pass).toBe(false);
  });
});

test.describe('แทร็ก Rust — เฉลยผ่านตัวตรวจ (ใช้ rustc ในเครื่อง)', () => {
  test.skip(!HAS_RUSTC, 'ไม่มี rustc ในเครื่อง — ข้ามการรัน Rust');
  for (const tr of C.TRACKS.filter((t) => t.kind === 'rust')) {
    test(tr.id, () => {
      test.setTimeout(120000);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tanot-rs-'));
      try {
        for (const { ex, n } of exercisesOf(tr)) {
          const src = path.join(dir, `a${n}.rs`), exe = path.join(dir, `a${n}.exe`);
          fs.writeFileSync(src, ex.solution);
          execFileSync('rustc', ['--edition', '2021', '-o', exe, src], { stdio: 'pipe' });
          const out = execFileSync(exe, [], { encoding: 'utf8' });
          const res = C.checkRustTests(ex.solution, out, ex.tests);
          expect(res.filter((r) => !r.pass).map((r) => r.label), `${tr.id}::${n}`).toEqual([]);
        }
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
  }
});

/* ── JS / HTML / DOM (และแทร็กเสริมถ้ามีไฟล์): รันในหน้าจริง ── */
async function openCoding(page, pos, drafts, withExtra) {
  const errors = await prepare(page);
  if (withExtra) {
    await page.route('**/api/content**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: extraRaw }));
    await page.addInitScript(() => { window.TANOT_CONTENT = { enabled: true }; });
  }
  await page.addInitScript(([p, d]) => {
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem('__seeded', '1');
    localStorage.setItem('tanot:coding:ui', JSON.stringify({ v: 1, track: p.track, item: p.item }));
    localStorage.setItem('tanot:coding:draft', JSON.stringify(d));
  }, [pos, drafts]);
  await page.goto('/coding.html', { waitUntil: 'load' });
  await page.waitForSelector('#runBtn');
  return errors;
}
async function runOne(page, tr, n, solution) {
  /* ไปข้อนั้นผ่าน localStorage แล้วโหลดหน้าใหม่ — ใช้ทางเดียวกับผู้ใช้ที่เปิดหน้ากลับมา (จำข้อล่าสุด + ร่างโค้ด) */
  await page.evaluate(([id, k, code]) => {
    localStorage.setItem('tanot:coding:ui', JSON.stringify({ v: 1, track: id, item: k }));
    const d = JSON.parse(localStorage.getItem('tanot:coding:draft') || '{}');
    d[id + '::' + k] = code;
    localStorage.setItem('tanot:coding:draft', JSON.stringify(d));
  }, [tr.id, n, solution]);
  await page.reload({ waitUntil: 'load' });
  await page.click('#runBtn');
}

const BROWSER_KINDS = new Set(['js', 'html', 'dom']);
for (const tr of tracks.filter((t) => BROWSER_KINDS.has(t.kind))) {
  test(`รันเฉลยในหน้าจริง: ${tr.id}`, async ({ page }) => {
    test.setTimeout(90000);
    const errors = await openCoding(page, { track: tr.id, item: 1 }, {}, false);
    for (const { ex, n } of exercisesOf(tr)) {
      await runOne(page, tr, n, ex.solution);
      await expect(page.locator('#resultBanner'), `${tr.id}::${n} ${ex.title}`).toHaveClass(/pass/, { timeout: 15000 });
    }
    expect(clean(errors)).toEqual([]);
  });
}

test.describe('แทร็กเสริมจาก content-private (ถ้ามีในเครื่อง)', () => {
  test.skip(!extra, 'ไม่มี content-private/coding-extra.json — ข้าม');
  const list = extra ? [...extra.js, ...extra.html] : [];
  test('ทุกข้อมี solution', () => {
    const bad = [];
    for (const tr of list) for (const { ex, n } of exercisesOf(tr)) if (!ex.solution || ex.solution === ex.starter) bad.push(`${tr.id}::${n}`);
    expect(bad).toEqual([]);
  });
  for (const tr of list) {
    test(`รันเฉลยในหน้าจริง: ${tr.id}`, async ({ page }) => {
      test.setTimeout(120000);
      const errors = await openCoding(page, { track: tr.id, item: 1 }, {}, true);
      for (const { ex, n } of exercisesOf(tr)) {
        await runOne(page, tr, n, ex.solution);
        await expect(page.locator('#resultBanner'), `${tr.id}::${n} ${ex.title}`).toHaveClass(/pass/, { timeout: 15000 });
      }
      expect(clean(errors)).toEqual([]);
    });
  }
});

/* ── ปุ่มดูเฉลย + XP + การ์ด + review.html ── */
const store = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);

/* ── แทร็ก Python ในหน้าจริง: Pyodide ปลอมจาก CDN (ไม่โหลดตัวจริง) — ตรวจโปรโตคอล Worker, ผ่าน/error/timeout, XP ── */
test.describe('รัน Python ในหน้า (Pyodide ปลอม)', () => {
  const FAKE = `self.loadPyodide = async function () {
    var out, err;
    return { globals: { get: function () { return function () { return { destroy: function () {} }; }; } },
      setStdout: function (o) { out = o.batched; }, setStderr: function (o) { err = o.batched; }, setStdin: function () {},
      runPythonAsync: async function (code) {
        if (code.indexOf('LOOP') >= 0) { for (;;) {} }
        if (code.indexOf('BOOM') >= 0) throw new Error('Traceback (most recent call last):\\n  File "<exec>", line 1, in <module>\\nNameError: name BOOM is not defined');
        out(code.indexOf('สวัสดี Python') >= 0 ? 'สวัสดี Python' : 'x');
      } };
  };`;
  async function open(page, code) {
    const errors = await prepare(page);
    await page.route('**/cdn.jsdelivr.net/pyodide/**', (r) => {
      const u = r.request().url();
      if (u.endsWith('pyodide.js')) return r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: FAKE });
      return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: Buffer.alloc(2048) });
    });
    await openCodingWith(page, 'py-basics', 1, code);
    return errors;
  }
  async function openCodingWith(page, track, item, code) {
    await page.addInitScript(([tr, it, c]) => {
      if (localStorage.getItem('__seeded')) return;
      localStorage.setItem('__seeded', '1');
      localStorage.setItem('tanot:coding:ui', JSON.stringify({ v: 1, track: tr, item: it }));
      localStorage.setItem('tanot:coding:draft', JSON.stringify({ [tr + '::' + it]: c }));
    }, [track, item, code]);
    await page.goto('/coding.html', { waitUntil: 'load' });
    await page.waitForSelector('#runBtn');
  }

  test('ผ่าน: ได้ XP เต็ม + ป้ายภาษา Python', async ({ page }) => {
    const errors = await open(page, 'print("สวัสดี Python")');
    await expect(page.locator('#langChip')).toHaveText('Python');
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/, { timeout: 20000 });
    await expect(page.locator('#outputLog')).toContainText('สวัสดี Python');
    expect(await page.evaluate(() => localStorage.getItem('tanot:coding:xp'))).toBe('20');
    expect(clean(errors)).toEqual([]);
  });

  test('error ในโค้ด: แสดง traceback ตั้งแต่ File "<exec>" + ไม่ผ่าน + นับเป็นรันไม่ผ่าน · Worker ยังใช้ต่อได้', async ({ page }) => {
    const errors = await open(page, 'BOOM');
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/fail/, { timeout: 20000 });
    await expect(page.locator('#outputLog .err')).toContainText('NameError');
    await expect(page.locator('#outputLog .err')).not.toContainText('Traceback (most recent');
    expect((await store(page, 'tanot:coding:tries'))['py-basics::1'].f).toBe(1);
    await page.evaluate(() => { document.getElementById('codeTextarea').value = 'print("สวัสดี Python")'; });
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/, { timeout: 20000 });
    expect(clean(errors)).toEqual([]);
  });

  test('ลูปไม่รู้จบ: timeout → ข้อความ + ปิด Worker แล้วรอบถัดไปสร้างใหม่ใช้ได้', async ({ page }) => {
    test.setTimeout(60000);
    const errors = await open(page, 'LOOP');
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toContainText(/นานเกินไป|too long/, { timeout: 25000 });
    await page.evaluate(() => { document.getElementById('codeTextarea').value = 'print("สวัสดี Python")'; });
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/, { timeout: 25000 });
    expect(clean(errors)).toEqual([]);
  });

  test('โหลด Python ไม่ได้ (เครือข่ายล้ม): ข้อความบอก ไม่นับรันไม่ผ่าน', async ({ page }) => {
    const errors = await prepare(page);
    await page.route('**/cdn.jsdelivr.net/pyodide/**', (r) => r.abort());
    await openCodingWith(page, 'py-basics', 1, 'print("สวัสดี Python")');
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toContainText(/โหลด Python ไม่สำเร็จ|Could not load Python/, { timeout: 20000 });
    expect(await store(page, 'tanot:coding:tries')).toBeNull();
    void errors;
  });
});


const FAIL_CODE = 'let score = 0;\nconsole.log(score);'; // js-variables ข้อ 1 โค้ดตั้งต้น (ไม่ผ่าน)

test.describe('ดูเฉลยในหน้าจริง', () => {
  test('ปุ่มโผล่หลังรันไม่ผ่านครบ 3 ครั้ง → ยืนยัน → ใส่เฉลย → ผ่านได้ XP ครึ่งเดียว + ได้การ์ดทบทวน', async ({ page }) => {
    const errors = await openCoding(page, { track: 'js-variables', item: 1 }, {}, false);
    const btn = page.locator('#solutionBtn');
    await expect(btn).toBeHidden();
    for (let i = 1; i <= 3; i++) {
      await page.click('#runBtn');
      await expect(page.locator('#resultBanner')).toHaveClass(/fail/);
      if (i < 3) await expect(btn).toBeHidden();
    }
    await expect(btn).toBeVisible();
    // ยกเลิกในกล่องยืนยัน = โค้ดไม่เปลี่ยน
    await btn.click();
    await page.locator('dialog.dialog button', { hasText: /ยกเลิก|Cancel/ }).click();
    expect(JSON.stringify(await store(page, 'tanot:coding:draft'))).not.toContain('score = 10');
    // ยืนยัน = เฉลยลงตัวแก้
    await btn.click();
    await page.locator('dialog.dialog button.primary').click();
    await expect(page.locator('#resultBanner')).toContainText(/เฉลย|solution/i);
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/);
    expect(await page.evaluate(() => localStorage.getItem('tanot:coding:xp'))).toBe('10'); // ครึ่งของ 20
    const prog = await store(page, 'tanot:coding:progress');
    expect(prog['js-variables::1']).toMatchObject({ passed: true, sol: 1 });
    const cards = await store(page, 'tanot:coding:cards');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: 'cc-js-variables-1', trackId: 'js-variables', n: 1 });
    expect(cards[0].back).toContain('score = 10');
    expect(clean(errors)).toEqual([]);
  });

  test('ผ่านเองโดยไม่ดูเฉลย = XP เต็ม · ไม่เคยพลาดเลย = ไม่มีการ์ด · พลาดแล้วผ่านเอง = มีการ์ด', async ({ page }) => {
    const errors = await openCoding(page, { track: 'js-variables', item: 1 }, { 'js-variables::1': 'let score = 10;\nconsole.log(score);' }, false);
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/);
    expect(await page.evaluate(() => localStorage.getItem('tanot:coding:xp'))).toBe('20');
    expect(await store(page, 'tanot:coding:cards')).toBeNull();
    // ข้อ 2: รันไม่ผ่านหนึ่งครั้ง แล้วแก้เองจนผ่าน
    await page.evaluate(() => {
      localStorage.setItem('tanot:coding:ui', JSON.stringify({ v: 1, track: 'js-variables', item: 2 }));
    });
    await page.reload({ waitUntil: 'load' });
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/fail/);
    await expect(page.locator('#solutionBtn')).toBeHidden();
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('tanot:coding:draft') || '{}');
      d['js-variables::2'] = 'let count = 1;\ncount = count + 1;\ncount = count + 1;\nconsole.log(count);';
      localStorage.setItem('tanot:coding:draft', JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'load' });
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/);
    expect(await page.evaluate(() => localStorage.getItem('tanot:coding:xp'))).toBe('40');
    expect((await store(page, 'tanot:coding:cards')).map((c) => c.id)).toEqual(['cc-js-variables-2']);
    expect(clean(errors)).toEqual([]);
  });

  test('ข้อที่มีคำใบ้: เปิดคำใบ้ครบทุกระดับ = ปุ่มโผล่ (รันไม่ผ่านแค่ครั้งเดียว) · เปิดไม่ครบ = ไม่โผล่', async ({ page }) => {
    const sample = { v: 1, source: { name: 'ทดสอบ', url: 'https://example.com', license: 'MIT' }, js: [{
      id: 'js-sol-hints', kind: 'js', label: 'แทร็กทดสอบเฉลย', labelEn: 'Solution test',
      concept: { explain: 'อธิบาย', example: 'console.log(1);' },
      exercises: [{ title: 'ข้อทดสอบ', instructions: 'พิมพ์ 5', starter: 'console.log(0);', hints: ['หนึ่ง', 'สอง', 'สาม'], solution: 'console.log(5);', tests: [{ type: 'log-includes', expected: '5', label: 'ต้องได้ 5' }] }]
    }] };
    const errors = await prepare(page);
    await page.route('**/api/content**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sample) }));
    await page.addInitScript((j) => {
      window.TANOT_CONTENT = { enabled: true };
      if (localStorage.getItem('__seeded')) return;
      localStorage.setItem('__seeded', '1');
      localStorage.setItem('tanot:coding:extra', JSON.stringify(j));
      localStorage.setItem('tanot:coding:ui', JSON.stringify({ v: 1, track: 'js-sol-hints', item: 1 }));
    }, sample);
    await page.goto('/coding.html', { waitUntil: 'load' });
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/fail/);
    await expect(page.locator('#hintBtn')).toBeVisible();
    await expect(page.locator('#solutionBtn')).toBeHidden();
    await page.click('#hintBtn');
    await page.click('#hintBtn');
    await expect(page.locator('#solutionBtn')).toBeHidden();
    await page.click('#hintBtn');
    await expect(page.locator('#solutionBtn')).toBeVisible();
    await page.click('#solutionBtn');
    await page.locator('dialog.dialog button.primary').click();
    await page.click('#runBtn');
    await expect(page.locator('#resultBanner')).toHaveClass(/pass/);
    expect(await page.evaluate(() => localStorage.getItem('tanot:coding:xp'))).toBe('60'); // 10 (ครึ่ง) + 50 โบนัสจบแทร็ก (แทร็กนี้มีข้อเดียว)
    expect(clean(errors)).toEqual([]);
  });

  test('การ์ดเข้า review.html#coding → เห็นโจทย์/เฉลย → ให้คะแนนเขียน FSRS กลับที่แถวเดิม + นับในหน้าวันนี้', async ({ page }) => {
    const now = Date.UTC(2026, 11, 11, 3, 0);
    const errors = await prepare(page);
    await page.addInitScript((n) => {
      if (localStorage.getItem('__seeded')) return;
      localStorage.setItem('__seeded', '1');
      localStorage.setItem('tanot:coding:cards', JSON.stringify([
        { id: 'cc-js-variables-1', trackId: 'js-variables', n: 1, subject: 'ตัวแปร (JS)', front: 'เปลี่ยนค่าตัวแปร\nโจทย์ทดสอบ', back: 'let score = 10;', createdAt: n - 9e8, dueAt: n - 1000 },
        { id: 'cc-js-variables-2', trackId: 'js-variables', n: 2, subject: 'ตัวแปร (JS)', front: 'ข้อสอง', back: 'เฉลยสอง', createdAt: n, dueAt: n + 86400000 }
      ]));
    }, now);
    await page.clock.setFixedTime(now);
    await page.goto('/review.html#coding', { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#rvFilter')).toContainText('1');
    expect(await page.evaluate(() => window.LearnCore.dueCounts([]).coding)).toBe(1);
    await page.click('#rvCard');
    await expect(page.locator('#rvCard')).toContainText('let score = 10;');
    await page.click('[data-r="3"]');
    const cards = await store(page, 'tanot:coding:cards');
    const done = cards.find((c) => c.id === 'cc-js-variables-1');
    expect(done.reps).toBe(1);
    expect(done.dueAt).toBeGreaterThan(now);
    expect(cards.find((c) => c.id === 'cc-js-variables-2').reps).toBeUndefined();
    expect(await page.evaluate(() => window.LearnCore.dueCounts([]).coding)).toBe(0);
    void FS;
    expect(clean(errors)).toEqual([]);
  });
});
