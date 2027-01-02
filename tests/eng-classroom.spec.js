// @ts-check
// ห้องเรียนวิศวกรรม (classroom-engineering.html + eng-content.js + eng-sims.js + /api/files ns eng) — กฎ: docs/rules/engineering.md
// เนื้อหาในเทสต์เป็นของสังเคราะห์ (eng-content-fixture.js) ของจริงอยู่ใน R2
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const zlib = require('zlib');
const { prepare } = require('./helpers');
const E = require('../eng-content.js');
const LC = require('../learn-core.js');
const F = require('./eng-content-fixture');

const PAGE = '/classroom-engineering.html', SRV = 'http://localhost:8158';
const NOW = new Date('2027-01-01T03:00:00Z'), DAY = 86400000;
const K = 'lbe:engineering:';
const clone = (v) => JSON.parse(JSON.stringify(v));
const read = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), K + k);

async function open(page, { hash = '', seed = {}, mode = 'ok' } = {}) {
  const errors = await prepare(page);
  const eng = await F.mockEng(page, mode);
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const k of Object.keys(s)) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k]));
  }, Object.fromEntries(Object.entries(seed).map(([k, v]) => [K + k, v])));
  await page.clock.setFixedTime(NOW);
  await page.goto(PAGE + (hash ? '#' + hash : ''), { waitUntil: 'load' });
  return { errors, eng };
}

test.describe('ตัวล้าง/ตัวอ่าน (known-answer)', () => {
  const idx = E.cleanIndex(F.INDEX);
  test('ดัชนี: ลำดับหลักสูตร คีย์ความคืบหน้า และสาขาของวิชาใช้ร่วม', () => {
    expect(E.listOf(idx, 'electrical-eng')).toEqual(['electrical-eng', 'f-calc1', 'f-phys1', 'ee-circuit', 'ee-power']);
    expect(E.listOf(idx, 'elec-maint')).toEqual(['grounding']);
    expect(E.keyOf(idx, 'electrical-eng')).toBe('engineering:electrical-eng'); // คีย์เดิมของผู้ใช้
    expect(E.keyOf(idx, 'grounding')).toBe('elec-maint:grounding');
    expect(E.homeOf(idx, 'f-calc1')).toBe('eng-foundation');
  });
  test('ชุดเสีย: ปฏิเสธ · ข้อสอบผิดรูปเป็น null ไม่ขยับเลขข้อ · ลิงก์ที่ไม่ใช่ https ถูกตัด', () => {
    expect(E.checkBundle(F.BUNDLE)).toBe('');
    for (const bad of [null, [], {}, { kind: 'x' }, { ...F.BUNDLE, index: { v: 2 } }, { ...F.BUNDLE, packs: {} }]) expect(E.checkBundle(bad)).not.toBe('');
    const p = clone(F.PACKS['elec-maint']); p.topics[0].quiz[1] = { q: 'x', options: ['a'], answer: 5 };
    const t = E.cleanPack(p, 'elec-maint').topics.grounding;
    expect(t.quiz[1]).toBeNull(); expect(t.quiz[2].q).toBe(F.quiz('grounding')[2].q);
    expect(E.cleanPack(F.PACKS['electrical-eng'], 'electrical-eng').topics['ee-circuit'].links.map((l) => l.url)).toEqual(['https://example.org/sim']);
    expect(E.cleanPack(p, 'civil-eng')).toBeNull();
  });
  test('add-pack.mjs: เติมบทลงวิชาที่ว่างตามชื่อ/คำสำคัญ ไม่แตะของเดิม ไม่ยอมเขียนลง repo', () => {
    const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-pack-')), at = (f) => path.join(dir, f), root = path.join(__dirname, '..');
    const b = clone(F.BUNDLE), br = b.index.branches.find((x) => x.id === 'electrical-eng'), old = clone(b.index.topics);
    br.items.push({ id: 'electrical-eng/x90', th: 'วิชาชื่อตรง', y: 2, kind: 'core', p: [], lesson: null }, { id: 'electrical-eng/x91', th: 'หลักการคำพิเศษ', y: 3, kind: 'core', p: [], lesson: null });
    const L = (slug, title, match, prereqs = []) => ({ id: 'electrical-eng/' + slug, title, match, overview: 'o', keyConcepts: ['k'], lesson: '## หัวข้อ', quiz: F.quiz('grounding'), prereqs, sims: ['riemann'], sources: [] });
    fs.writeFileSync(at('b.json'), JSON.stringify(b));
    fs.writeFileSync(at('p.json'), JSON.stringify({ v: 1, branch: 'electrical-eng', lessons: [L('aa', 'ชื่อตรง', []), L('bb', 'อื่น', ['คำพิเศษ'], ['electrical-eng/aa']), L('cc', 'ไม่มีคู่', [])] }));
    const run = (...a) => spawnSync('node', [path.join(root, 'tools/eng-content/add-pack.mjs'), at('b.json'), at('p.json'), ...a], { encoding: 'utf8' });
    const r = run(at('out.json')); expect(r.stderr).toBe(''); expect(r.stdout).toContain('เติม 2/3 บท'); expect(r.stdout).toContain('cc (ไม่มีคู่)');
    const o = JSON.parse(fs.readFileSync(at('out.json'), 'utf8')), x = E.cleanIndex(o.index);
    expect(E.listOf(x, 'electrical-eng').slice(-2)).toEqual(['electrical-eng/x90', 'electrical-eng/x91']);
    expect(x.topics['electrical-eng/x91'].p).toEqual(['electrical-eng/x90']);
    for (const id of Object.keys(old)) expect(o.index.topics[id]).toEqual(old[id]);
    expect(run(at('out2.json'), '--append').stdout).toContain('เติม 3/3 บท');
    expect(run(path.join(root, 'x.json')).status).not.toBe(0); expect(fs.existsSync(path.join(root, 'x.json'))).toBe(false);
  });
  test('โมเดล 3 มิติ: ทุกตัวมีไฟล์ มีข้อมูลใน parts.json มีตัวขยับ และอยู่ใน PRECACHE', () => {
    const root = path.join(__dirname, '..'), fs = require('fs'), txt = (f) => fs.readFileSync(path.join(root, f), 'utf8');
    const { D3, byId } = require('../eng-sims.js'), parts = JSON.parse(txt('assets/eng/glb/parts.json')), mod = txt('eng-3d.js'), sw = txt('sw.js');
    for (const [id, glb] of Object.entries(D3)) {
      expect(byId[id], id).toBeTruthy(); expect(parts[glb], glb).toBeTruthy(); expect(mod).toMatch(new RegExp(`^  ${id}\\(m, v, o\\)`, 'm'));
      expect(fs.existsSync(path.join(root, `assets/eng/glb/${glb}.glb`))).toBe(true); expect(sw).toContain(`'./assets/eng/glb/${glb}.glb'`);
    }
  });
  test('แบบจำลองทุกตัวผ่านค่าตรวจ', () => {
    const out = execFileSync('node', [path.join(__dirname, '../tools/eng-content/check-sims.mjs')], { encoding: 'utf8' });
    expect(out).toContain('ผ่านทั้งหมด');
  });
});

test.describe('R2 ns eng ผ่าน /api/files ตัวจริง', () => {
  test.describe.configure({ mode: 'serial' });
  test('ยังไม่มีบทเรียน → อัปโหลดไฟล์เดียว → เห็นสาขา · ไฟล์ผิดไม่แตะของเดิม · รับเฉพาะ gzip', async ({ page, request }) => {
    await request.post(SRV + '/__reset');
    const errors = await prepare(page);
    await page.addInitScript(() => { window.TANOT_FILES = { enabled: true }; });
    await page.goto(SRV + PAGE);
    await expect(page.locator('#root')).toContainText('ยังไม่มีบทเรียนใน Cloudflare');
    const file = (v) => ({ name: 'eng-content.json', mimeType: 'application/json', buffer: Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)) });
    await page.setInputFiles('input[type=file]', file('{"a":1}'));
    await expect(page.locator('#root [role=alert]').last()).toContainText('ไม่ใช่ชุดบทเรียน');
    await page.setInputFiles('input[type=file]', file(F.BUNDLE));
    await expect(page.locator('[data-k=branch]')).toHaveCount(4);
    await page.reload();
    await page.locator('[data-bid=electrical-eng]').click();
    await page.locator('[data-tid=ee-circuit]').click({ force: true }).catch(() => {});
    await page.goto(SRV + PAGE + '#b=electrical-eng&t=ee-circuit');
    await expect(page.locator('h1')).toHaveText('วงจรตัวอย่าง');
    expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
    const up = (type, body) => request.post(SRV + '/api/files?ns=eng&ref=pack:x&name=x.json.gz', { headers: { 'Content-Type': type, Origin: SRV }, data: body });
    expect((await up('application/pdf', Buffer.from('%PDF-1.4'))).status()).toBeGreaterThanOrEqual(400);
    expect((await up('application/gzip', Buffer.from('not gzip'))).status()).toBeGreaterThanOrEqual(400);
    expect((await up('application/gzip', zlib.gzipSync('{}'))).ok()).toBe(true);
  });
});

test.describe('หน้าเรียน', () => {
  test('หน้าแรก: สาขาเรียงตามกลุ่ม ค้นหาวิชา เรียนต่อจากบทล่าสุด', async ({ page }) => {
    const { errors } = await open(page, { seed: { last: { b: 'electrical-eng', t: 'ee-circuit', at: 1 }, completed: { 'eng-foundation:f-calc1': true } } });
    await expect(page.locator('[data-k=branch]')).toHaveText([/^A-01วิชาฐานร่วม1\/2/, /^B-01วิศวกรรมไฟฟ้า/, /-0\dวิศวกรรมโยธา/, /-0\dบำรุงรักษาระบบไฟฟ้า/]);
    await expect(page.locator('.eng-go')).toContainText(/วงจรตัวอย่าง.*วิศวกรรมไฟฟ้า.*B-01\/\d+.*1\/5/);
    await page.fill('[data-k=search]', 'กำลัง');
    await expect(page.locator('[data-k=hit]')).toHaveText(['ระบบกำลังตัวอย่างวิศวกรรมไฟฟ้า']);
    await page.fill('[data-k=search]', 'ไม่มีวิชานี้');
    await expect(page.locator('#root')).toContainText('ไม่พบวิชานี้');
    await page.fill('[data-k=search]', '');
    await page.locator('[data-k=resume]').click();
    await expect(page.locator('h1')).toHaveText('วงจรตัวอย่าง');
    expect(errors).toEqual([]);
  });

  test('สาขา: วิชาเรียงตามปี วิชาที่ต้องเรียนก่อนสว่างทั้งสาย ปุ่มย้อนกลับใช้ได้ มือถือเลือกปี', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    const { errors } = await open(page);
    await page.locator('[data-bid=electrical-eng]').click();
    const years = page.locator('.eng-board > section');
    await expect(years).toHaveCount(4);
    await expect(years.nth(0).locator('li .th')).toHaveText(['แคลคูลัสตัวอย่าง', 'ฟิสิกส์ตัวอย่าง', 'ปฏิบัติการฟิสิกส์']);
    await expect(page.locator('.eng-it .no')).toHaveText(Array.from({ length: await page.locator('.eng-it').count() }, (_, i) => String(i + 1)));
    await expect(years.nth(2).locator('li')).toHaveText([/ระบบกำลังตัวอย่าง/, /ระบบดิน.*ระบบต่อลงดิน/]);
    await expect(years.nth(3).locator('li')).toHaveText([/วิชาเลือก/, /โครงงาน/]);
    await page.locator('[data-tid=ee-power]').hover();
    await expect(page.locator('.eng-it.pre .th')).toHaveText(['แคลคูลัสตัวอย่าง', 'ฟิสิกส์ตัวอย่าง', 'วงจรตัวอย่าง']);
    await page.locator('[data-tid=ee-circuit]').click();
    await expect(page.locator('h1')).toHaveText('วงจรตัวอย่าง');
    await page.goBack();
    await expect(page.locator('h1')).toHaveText('วิศวกรรมไฟฟ้า');
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(years.nth(1)).toBeHidden();
    await page.locator('[data-k=year]').nth(1).click();
    await expect(years.nth(1)).toBeVisible(); await expect(years.nth(0)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('บทเรียน: เนื้อหา escape แล้ว แบบจำลองขยับค่าได้ แล็บ/ลิงก์ โน้ตเก็บทันที', async ({ page }) => {
    const { errors } = await open(page, { hash: 'b=electrical-eng&t=ee-circuit' });
    await expect(page.locator('.eng-md code')).toHaveText('V = IR');
    await expect(page.locator('.eng-md img')).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(await read(page, 'last')).toMatchObject({ b: 'electrical-eng', t: 'ee-circuit' });
    await page.fill('#engNote', '**จำ** V = IR');
    expect((await read(page, 'notes'))['eng-subject:ee-circuit'].text).toBe('**จำ** V = IR');
    await page.locator('[data-k=note-preview]').click();
    await expect(page.locator('aside .eng-md strong')).toHaveText('จำ');
    await page.locator('[data-k=tab-lab]').click();
    await expect(page.locator('.sim .eng-fig')).toBeVisible(); await page.locator('[data-m=goal]').click(); await expect(page.locator('.sim-plot svg')).toBeVisible();
    const before = await page.locator('.sim-out').innerText();
    await page.locator('.sim-in input').first().focus(); await page.keyboard.press('End');
    await expect.poll(() => page.locator('.sim-out').innerText()).not.toBe(before);
    await page.locator('[data-k=simsel]').selectOption('projectile');
    await expect(page.locator('.sim .eng-fig')).toBeVisible();
    await expect(page.locator('#root')).toContainText('วัดแรงดันถ่าน');
    await expect(page.locator('#root a[href^="javascript"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('ไดอะแกรมในบท: ขยับค่าแล้วภาพเปลี่ยน · โหลดไม่ได้ก็ยังอ่านบทได้', async ({ page, context }) => {
    const { errors } = await open(page, { hash: 'b=electrical-eng&t=ee-circuit' });
    const fig = page.locator('[data-k=fig] .eng-fig');
    await expect(fig).toBeVisible();
    const before = await fig.innerHTML();
    await page.locator('[data-k=fig] input').first().focus(); await page.keyboard.press('End');
    await expect.poll(() => fig.innerHTML()).not.toBe(before);
    await page.locator('[data-k=do]').click();
    await expect(page.locator('.sim.lab')).toBeVisible();
    expect(errors).toEqual([]);
    const p2 = await context.newPage();
    await open(p2);
    await p2.route('**/eng-figs.js', (r) => r.abort()); // หลัง open() — route ของ prepare ที่ตั้งทีหลังจะบังตัวนี้
    await p2.evaluate(() => { location.hash = 'b=electrical-eng&t=ee-circuit'; });
    await expect(p2.locator('.eng-md code')).toHaveText('V = IR');
    await expect(p2.locator('.eng-figbox')).toHaveCount(0);
  });

  test('แล็บ: ทำโจทย์ได้ บันทึกผลลงตาราง เปิดใหม่ยังอยู่ ล้างต้องยืนยัน แถวเสียถูกข้าม', async ({ page }) => {
    const { errors } = await open(page, { hash: 'b=electrical-eng&t=ee-circuit&v=lab', seed: { lab: { riemann: [{ bad: 1 }, null], other: [{ a: 1 }] } } });
    const rows = page.locator('.sim-log tbody tr');
    await expect(page.locator('.sim-goal')).toBeVisible();
    await expect(rows).toHaveCount(0);
    await page.locator('[data-m=goal]').click();
    // หาค่าที่ตอบโจทย์จากสูตรตัวเดียวกัน แล้วเลื่อนแถบไปที่ค่านั้น
    await page.evaluate(() => {
      const E = window.ENG_SIMS, s = E.byId.riemann, want = document.querySelector('.sim-goal h3 + p').textContent;
      const ins = [...document.querySelectorAll('.sim-in input')], ok = () => document.querySelector('.sim-goal').classList.contains('ok');
      const set = (i, v) => { ins[i].value = v; ins[i].dispatchEvent(new Event('input', { bubbles: true })); };
      if (!want || !s) throw new Error('no goal');
      for (let i = 0; i < ins.length && !ok(); i++) for (let j = 0; j < ins.length && !ok(); j++) {
        const base = E.start(s); ins.forEach((n, k) => set(k, base[n.dataset.k]));
        const r = (n) => Array.from({ length: Math.min(200, Math.round((n.max - n.min) / n.step) + 1) }, (_, k, c = Math.round((n.max - n.min) / n.step)) => +n.min + Math.round(k * Math.max(1, c / 199)) * n.step).filter((v) => v <= +n.max);
        for (const a of r(ins[i])) { set(i, a); if (ok()) break; if (i !== j) for (const b of r(ins[j])) { set(j, b); if (ok()) break; } if (ok()) break; }
      }
    });
    await page.locator('.sim-in input').first().dispatchEvent('change');
    await expect(page.locator('.sim-goal')).toHaveClass(/ok/);
    expect((await read(page, 'work'))['eng-subject:ee-circuit']).toEqual({ g: 1 });
    await expect(page.locator('.sim-now')).toHaveText('ได้แล้ว');
    await page.locator('[data-do=record]').click();
    await page.locator('[data-do=reset]').click();
    await page.locator('[data-do=record]').click();
    await expect(rows).toHaveCount(2);
    await expect.poll(() => read(page, 'lab')).toMatchObject({ other: [{ a: 1 }] });
    expect((await read(page, 'lab')).riemann).toHaveLength(2);
    await page.reload();
    await expect(rows).toHaveCount(2); await page.locator('[data-m=goal]').click();
    await page.locator('[data-do=clear]').click();
    await page.locator('dialog[open] button').filter({ hasText: 'ยกเลิก' }).click();
    await expect(rows).toHaveCount(2);
    await page.locator('[data-do=clear]').click();
    await page.locator('dialog[open] .btn.danger').click();
    await expect(rows).toHaveCount(0);
    expect(await read(page, 'lab')).toEqual({ other: [{ a: 1 }] });
    expect(errors).toEqual([]);
  });

  const LAB = 'b=electrical-eng&t=ee-circuit&v=lab';
  test('แล็บ: ทายก่อนลอง แล้วภาพกับค่าเลื่อนไปตามคำถาม · วัดซ้ำได้ค่าแกว่ง มีค่าเฉลี่ยเทียบสูตร', async ({ page }) => {
    const { errors } = await open(page, { hash: LAB });
    await page.locator('[data-k=simsel]').selectOption('pid'); await page.locator('[data-m=ask]').click();
    const before = await page.locator('.sim-in').innerText();
    await expect(page.locator('.sim-goal h3')).toHaveText('ทายก่อนลอง');
    await page.locator('.sim-guess button').nth(1).click();
    await expect(page.locator('.sim-guess .right')).toHaveCount(1);
    await expect(page.locator('.sim-now')).toHaveText(/^(ทายถูก|ยังไม่ใช่) .+ → /);
    expect(await page.locator('.sim-in').innerText()).not.toBe(before);
    await page.locator('[data-k=simsel]').selectOption('projectile'); await page.locator('[data-m=goal]').click();
    await expect(page.locator('[data-do=record]')).toHaveText('วัดค่า');
    for (let i = 0; i < 3; i++) await page.locator('[data-do=record]').click();
    await expect(page.locator('.sim-log tbody tr')).toHaveCount(3);
    await expect(page.locator('.sim-log tfoot tr')).toHaveCount(2);
    await expect(page.locator('.sim-log tfoot')).toContainText('เฉลี่ย 3 ครั้ง');
    const saved = (await read(page, 'lab')).projectile;
    expect(new Set(saved.map((r) => r.m.R)).size).toBeGreaterThan(1);
    const text = await page.locator('.sim-log tbody').innerText();
    await page.reload(); await page.locator('[data-k=simsel]').selectOption('projectile'); await page.locator('[data-m=goal]').click();
    expect(await page.locator('.sim-log tbody').innerText()).toBe(text); // ค่าที่วัดไว้แล้วไม่สุ่มใหม่
    expect(errors).toEqual([]);
  });
  test('แล็บ 3 มิติ: เปิดโมเดล ปรับค่าแล้วภาพเปลี่ยน แยกชิ้นได้ สลับแบบจำลองแล้วเริ่มใหม่', async ({ page }) => {
    test.setTimeout(90000);
    const { errors } = await open(page, { hash: LAB });
    await expect(page.locator('[data-do=v3]')).toHaveCount(0); // แบบจำลองที่ยังไม่มีโมเดลไม่มีปุ่ม
    const set = (k, x) => page.locator(`.sim-in [data-k=${k}]`).evaluate((n, y) => { n.value = y; n.dispatchEvent(new Event('input', { bubbles: true })); }, x);
    const C = page.locator('.sim-3d canvas');
    for (const [id, k, a, b] of [['tensile', 'F', 20, 50], ['rlc', 'f', 50, 200]]) {
      await page.locator('[data-k=simsel]').selectOption(id); await page.locator('[data-m=goal]').click();
      await expect(page.locator('.sim-2d svg')).toBeVisible(); await expect(C).toHaveCount(0);
      await page.locator('[data-do=v3]').click();
      await expect(page.locator('[data-do=apart]')).toBeVisible({ timeout: 30000 });
      await expect(page.locator('.sim-2d')).toBeHidden();
      const shot = async () => (await C.screenshot()).toString('base64');
      await set(k, a); const one = await shot();
      await set(k, b); await expect.poll(shot).not.toBe(one);
      const two = await shot();
      await page.locator('[data-do=apart]').click(); await expect.poll(shot).not.toBe(two);
      await page.locator('[data-do=v2]').click(); await expect(C).toBeHidden(); await expect(page.locator('.sim-2d svg')).toBeVisible();
    }
    expect(errors.filter((e) => !/WebGL|GPU stall|GL Driver/i.test(e))).toEqual([]);
  });
  test('แล็บ 3 มิติ: เครื่องที่ไม่มี WebGL หรือไฟล์โหลดไม่ได้ กลับไปแบบเขียน แล้วกดใหม่ได้', async ({ page }) => {
    await open(page, { hash: LAB });
    await page.locator('[data-k=simsel]').selectOption('tensile'); await page.locator('[data-m=goal]').click();
    await page.route('**/lab-tensile.glb', (r) => r.abort());
    await page.locator('[data-do=v3]').click();
    await expect(page.locator('.sim-view [role=status]')).toHaveText('เปิดภาพ 3 มิติไม่ได้');
    await expect(page.locator('.sim-2d svg')).toBeVisible();
    await page.unroute('**/lab-tensile.glb');
    await page.evaluate(() => { const g = HTMLCanvasElement.prototype.getContext; window.__gl = () => { HTMLCanvasElement.prototype.getContext = g; }; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
    await page.locator('[data-do=v3]').click();
    await expect(page.locator('.sim-view [role=status]')).toHaveText('เปิดภาพ 3 มิติไม่ได้');
    await page.evaluate(() => window.__gl());
    await page.locator('[data-do=v3]').click();
    await expect(page.locator('.sim-3d canvas')).toBeVisible({ timeout: 30000 });
    await expect(page.locator('.sim-view [role=status]')).toHaveText('');
  });
  test('แล็บ: หาของเสีย — ตรวจทีละจุด เลือกสาเหตุ แล้วเฉลยพร้อมหลักฐาน', async ({ page }) => {
    const { errors } = await open(page, { hash: LAB });
    const f = page.locator('.fault');
    await expect(f.locator('h3').first()).toHaveText('ปั๊มหอยโข่งส่งน้ำได้น้อยลง');
    await expect(f.locator('.fault-tb b')).toHaveCount(0);
    await f.locator('[data-do^=see]').first().click();
    await expect(f.locator('.fault-tb b')).toHaveCount(1);
    await f.locator('[data-do=pick-2]').click();
    await expect(f.locator('.fault-tb b')).toHaveCount(5);
    await expect(f.locator('.right')).toHaveCount(1);
    await expect(f.locator('.fault-r')).toContainText('ตรวจไป 1 จุด');
    await f.locator('[data-do=again]').click();
    await expect(f.locator('.fault-tb b')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
  test('ทดลองที่บ้าน: กรอกแล้วคำนวณและวาดกราฟ เปิดใหม่ยังอยู่ ไม่ทับข้อมูลที่เครื่องอื่นเพิ่ม ล้างต้องยืนยัน', async ({ page }) => {
    const { errors } = await open(page, { hash: LAB, seed: { homelab: { other: { r: [[1, 2]] } } } });
    await expect(page.locator('[data-k=homefill]')).toHaveCount(1); // เฉพาะการทดลองที่มีตาราง
    await page.locator('[data-k=homefill]').click();
    const put = (r, c, v) => page.locator(`.home-lab [data-r="${r}"][data-c="${c}"]`).fill(String(v));
    await put(0, 0, 30); await put(0, 1, 22.1);
    await expect(page.locator('.home-res')).toBeEmpty();
    await put(1, 0, 100); await put(1, 1, 40);
    await expect(page.locator('.home-res .sim-out')).toContainText('9.8');
    await expect(page.locator('.home-res svg circle')).toHaveCount(2);
    await page.evaluate(() => window.TanotData.update('lbe:engineering:homelab', (m) => ({ ...m, pendulum: { ...m.pendulum, r: [...m.pendulum.r, [50, 28.3]] } })));
    await put(1, 1, 40.1);
    expect(await read(page, 'homelab')).toEqual({ other: { r: [[1, 2]] }, pendulum: { p: {}, r: [[30, 22.1], [100, 40.1], [50, 28.3]] } });
    await page.reload();
    await expect(page.locator('.home-res svg circle')).toHaveCount(3);
    await page.locator('[data-do=wipe]').click();
    await page.locator('dialog[open] .btn.danger').click();
    await expect.poll(() => read(page, 'homelab')).toEqual({ other: { r: [[1, 2]] } });
    expect(errors).toEqual([]);
  });

  test('ฝึก: ถูก/ผิดเข้าคิวทบทวน ทำครบ = เรียนครบ XP เดิมบวกต่อ ข้อมูลเดิมไม่หาย', async ({ page }) => {
    const t0 = NOW.getTime();
    const old = { srs: { 'engineering:civil-eng:0': { interval: 3, due: t0 - 1 } }, completed: { 'engineering:mining-eng': true }, written: { 'civil-eng:0': 'คำตอบเดิม' } };
    const { errors } = await open(page, { hash: 'b=elec-maint&t=grounding&v=quiz', seed: { xp: '1300', ...old } });
    const qs = F.quiz('grounding');
    for (let i = 0; i < qs.length; i++) {
      await expect(page.locator('.eng-q')).toHaveText(qs[i].q);
      const pick = i === 1 ? (qs[i].answer + 1) % 4 : qs[i].answer;
      await page.locator('[data-k=opt]').nth(pick).click();
      await expect(page.locator('.eng-fb')).toContainText(i === 1 ? qs[i].options[qs[i].answer] : 'ถูกต้อง');
      expect((await read(page, 'completed'))['elec-maint:grounding']).toBeUndefined();
      await page.locator('[data-k=qnext]').click();
    }
    await expect(page.locator('.eng-score')).toHaveText('4/5');
    expect(await read(page, 'completed')).toEqual({ ...old.completed, 'elec-maint:grounding': true });
    expect(await read(page, 'xp')).toBe(1700);
    expect(await read(page, 'written')).toEqual(old.written);
    const srs = await read(page, 'srs');
    expect(Object.keys(srs).sort()).toEqual(['engineering:civil-eng:0', ...qs.map((_, i) => 'elec-maint:grounding:' + i)].sort().sort());
    expect(srs['elec-maint:grounding:1']).toEqual(LC.lbeNext(undefined, false, t0));
    expect(srs['elec-maint:grounding:0']).toEqual(LC.lbeNext(undefined, true, t0));
    expect((await page.evaluate(() => window.LearnCore.summary())).todayBySrc).toEqual({ eng: 400 });
    expect(errors).toEqual([]);
  });

  test('เล่นแถบปรับ: ค่าเลื่อนเอง กดซ้ำหรือแตะแถบแล้วหยุด ออกจากหน้าไม่มี error', async ({ page }) => {
    const { errors } = await open(page, { hash: LAB }); await page.locator('[data-m=goal]').click();
    const play = page.locator('.sim-row [data-do=play]').first(), input = page.locator('.sim-row input').first();
    const v0 = await input.inputValue();
    await play.click(); await expect(play).toHaveAttribute('aria-label', /^หยุด/);
    await expect.poll(() => input.inputValue()).not.toBe(v0);
    await play.click(); await expect(play).toHaveAttribute('aria-label', /^เล่น/);
    const v1 = await input.inputValue(); await page.evaluate(() => new Promise((r) => { let n = 20; const f = () => (--n ? requestAnimationFrame(f) : r()); f(); }));
    expect(await input.inputValue()).toBe(v1);
    await play.click(); await input.focus(); await page.keyboard.press('End');
    await expect(play).toHaveAttribute('aria-label', /^เล่น/); expect(await input.inputValue()).toBe(await input.getAttribute('max'));
    await play.click(); await page.locator('[data-k=tab-lesson]').click(); await expect(page.locator('[data-k=fig]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  // โจทย์ที่เห็นบนจอ → คำตอบจากสูตร (ค่าที่ให้อ่านจากหน้า ไม่ใช่จากตัวแปรภายใน)
  const answer = (page, id) => page.evaluate((id) => {
    const s = window.ENG_SIMS.byId[id], v = {}; document.querySelectorAll('.calc-in dd').forEach((n, i) => { v[s.in[i][0]] = +n.firstChild.textContent.replace(/,/g, '').replace('−', '-'); });
    const name = document.querySelector('.calc label').textContent.slice(2); return s.f(v)[s.out.find((o) => o[1] === name)[0]];
  }, id);

  test('คำนวณ: ตัวเลขผลไม่โผล่ก่อนตอบ ผิดแล้วบอกว่าต่างอย่างไร ดูวิธีคิดไม่นับ ถูกแล้วแบบจำลองเดินตามโจทย์', async ({ page }) => {
    const { errors } = await open(page, { hash: LAB });
    await page.locator('[data-k=simsel]').selectOption('tensile');
    await expect(page.locator('.sim-out')).toBeHidden(); await expect(page.locator('.sim-in')).toBeHidden();
    await expect(page.locator('.sim-2d text').filter({ hasText: /\d/ })).toHaveCount(0);
    expect(await page.locator('.sim-2d svg').getAttribute('aria-label')).not.toMatch(/\d/);
    const box = page.locator('.calc input'), fb = page.locator('.calc-fb'), check = page.locator('[data-calc=check]');
    await check.click(); await expect(fb).toHaveText('ใส่ตัวเลข');
    let x = await answer(page, 'tensile');
    await box.fill(String(x * 1000)); await check.click(); await expect(fb).toHaveText('ต่างกัน 1,000 เท่า ตรวจการแปลงหน่วย');
    await box.fill(String(x * 1.2)); await check.click(); await expect(fb).toHaveText('มากไป 20%');
    await page.locator('[data-calc=solve]').click(); await expect(page.locator('.calc-s li').last()).toContainText('=');
    expect(await read(page, 'work')).toBeNull();
    await page.locator('[data-calc=again]').click(); x = await answer(page, 'tensile');
    const given = await page.locator('.calc-in dd').first().innerText();
    await box.fill(String(x)); await box.press('Enter');
    await expect(fb).toContainText('ถูกต้อง');
    await expect(page.locator('.sim-in output').first()).toHaveText(given);
    expect(await read(page, 'work')).toEqual({ 'eng-subject:ee-circuit': { c: 1 } });
    expect(errors).toEqual([]);
  });

  test('เรียนครบ = ลงมือทำครบ ไม่ใช่ตอบคำถามครบ', async ({ page }) => {
    const key = 'eng-subject:ee-circuit';
    const { errors } = await open(page, { hash: LAB, seed: { work: { [key]: { c: 2, g: 2, f: 1 } } } });
    await expect(page.locator('[data-w=c] b')).toHaveText('2/3');
    await page.locator('[data-k=tab-quiz]').click();
    for (let i = 0; i < 4; i++) { await page.locator('[data-right]').click(); await page.locator('[data-k=qnext]').click(); }
    await expect(page.locator('.eng-score')).toHaveText('4/4'); await expect(page.locator('[data-k=stamp]')).toHaveCount(0);
    expect((await read(page, 'completed') || {})[key]).toBeUndefined();
    await page.goto(PAGE + '#' + LAB);
    await page.locator('[data-k=simsel]').selectOption('rlc');
    await page.locator('.calc input').fill(String(await answer(page, 'rlc'))); await page.locator('[data-calc=check]').click();
    await expect(page.locator('.eng-tt [data-k=stamp]')).toBeVisible(); await expect(page.locator('[data-w=c] b')).toHaveText('3/3');
    expect((await read(page, 'completed'))[key]).toBe(true);
    expect(errors).toEqual([]);
  });

  test('สอบคำนวณ: 5 ข้อ ตอบได้ครั้งเดียว เห็นวิธีคิด เก็บผลสอบ ไม่เข้าคิวท่องจำ', async ({ page }) => {
    const { errors } = await open(page, { hash: 'v=exam' });
    await page.locator('#engScope').selectOption('eng-foundation');
    await page.locator('[data-k=startCalc]').click();
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.calc label')).toBeVisible();
      const id = await page.evaluate(() => window.ENG_SIMS.list.find((s) => s.title === document.querySelector('#root h2').textContent).id), x = await answer(page, id);
      await page.locator('.calc input').fill(String(i === 1 ? x * 2 : x)); await page.locator('[data-calc=check]').click();
      await expect(page.locator('.calc-s li').first()).toBeVisible(); await expect(page.locator('.calc input')).toBeDisabled();
      await page.locator('[data-k=qnext]').click();
    }
    await expect(page.locator('.eng-score')).toHaveText('4/5');
    expect((await read(page, 'exams'))[0]).toMatchObject({ score: 4, total: 5 });
    expect(await read(page, 'srs')).toBeNull();
    expect(errors).toEqual([]);
  });

  test('ฝึก: แป้นเลขเลือกคำตอบ แถบรายข้อ นับถูกติดกัน ตราเรียนครบขึ้นเมื่อทำครบ', async ({ page }) => {
    const { errors } = await open(page, { hash: 'b=elec-maint&t=grounding' });
    await expect(page.locator('[data-k=stamp]')).toHaveCount(0);
    await page.locator('[data-k=tab-quiz]').click();
    const qs = F.quiz('grounding'), combo = page.locator('.eng-combo');
    for (let i = 0; i < qs.length; i++) {
      await expect(page.locator('.eng-q')).toHaveText(qs[i].q);
      await page.keyboard.press(String((i === 2 ? (qs[i].answer + 1) % 4 : qs[i].answer) + 1));
      await expect(page.locator('[data-k=opt]').first()).toBeDisabled();
      if (i === 1 || i === 4) await expect(combo).toHaveText('ติดกัน 2 ข้อ'); else await expect(combo).toHaveCount(0);
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('.eng-ticks i')).toHaveCount(5); await expect(page.locator('.eng-ticks .no')).toHaveCount(1);
    await expect(page.locator('[data-k=stamp]')).toHaveText('เรียนครบ');
    await page.goto(PAGE + '#b=elec-maint&t=grounding');
    await expect(page.locator('.eng-tt [data-k=stamp]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('ทบทวน: ปัดการ์ดไม่ถึงระยะ = ไม่นับ ปัดขวา = จำได้ ปัดซ้าย = จำไม่ได้', async ({ page }) => {
    const t0 = NOW.getTime(), k = (n) => 'elec-maint:grounding:' + n;
    const { errors } = await open(page, { hash: 'v=review', seed: { srs: { [k(0)]: { interval: 3, due: t0 - 2 }, [k(1)]: { interval: 3, due: t0 - 1 } } } });
    const swipe = async (dx) => { const b = await page.locator('[data-k=answer]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y, { steps: 5 }); await page.mouse.up(); };
    await page.locator('[data-k=reveal]').click(); await swipe(50);
    expect((await read(page, 'srs'))[k(0)].interval).toBe(3);
    await swipe(140); await expect(page.locator('.eng-q')).toHaveText(F.quiz('grounding')[1].q);
    await page.locator('[data-k=reveal]').click(); await swipe(-140);
    await expect(page.locator('.empty')).toContainText('ทบทวนครบ 2 ข้อแล้ว');
    const srs = await read(page, 'srs');
    expect(srs[k(0)]).toEqual(LC.lbeNext({ interval: 3 }, true, t0)); expect(srs[k(1)]).toEqual(LC.lbeNext({ interval: 3 }, false, t0));
    expect(errors).toEqual([]);
  });

  test('ทบทวน: เฉพาะการ์ดถึงกำหนดที่มีในเนื้อหา · จำได้ขยับขั้น · การ์ดที่ไม่มีเนื้อหาไม่ถูกลบ', async ({ page }) => {
    const t0 = NOW.getTime();
    const srs = { 'engineering:civil-eng:0': { interval: 3, due: t0 - 2 }, 'engineering:gone:0': { interval: 7, due: t0 - 1 }, 'eng-foundation:f-calc1:0': { interval: 1, due: t0 + DAY } };
    const { errors } = await open(page, { hash: 'v=review', seed: { srs, xp: '1300' } });
    await expect(page.locator('[data-k=tab-review] .badge')).toHaveText('1');
    await expect(page.locator('.eng-q')).toHaveText(F.quiz('civil-eng')[0].q);
    await page.locator('[data-k=reveal]').click();
    await expect(page.locator('#root .card')).toHaveText(F.quiz('civil-eng')[0].options[1]);
    await page.locator('[data-k=recalled]').click();
    await expect(page.locator('.empty')).toContainText('ทบทวนครบ 1 ข้อแล้ว');
    expect(await read(page, 'srs')).toEqual({ ...srs, 'engineering:civil-eng:0': { interval: 7, due: t0 + 7 * DAY } });
    expect(await read(page, 'xp')).toBe(1330);
    expect(errors).toEqual([]);
  });

  test('สอบ: สุ่มตามขอบเขต เก็บผลต่อจากผลเดิม · โน้ตเดิมค้นได้', async ({ page }) => {
    const exams = [{ date: '2026-10-01T00:00:00.000Z', score: 6, total: 10, sec: 200 }];
    const { errors } = await open(page, { hash: 'v=exam', seed: { exams, notes: { 'engineering:civil-eng': { text: 'คานรับแรงดัด', updatedAt: 2 }, 'old:gone': { text: 'โน้ตของหัวข้อเก่า', updatedAt: 1 } } } });
    await page.locator('#engScope').selectOption('elec-maint');
    await page.locator('[data-k=start10]').click();
    for (let i = 0; i < 5; i++) { await page.locator('[data-right]').click(); await page.locator('[data-k=qnext]').click(); }
    await expect(page.locator('.eng-score')).toHaveText('5/5');
    const got = await read(page, 'exams');
    expect(got).toHaveLength(2); expect(got[0]).toMatchObject({ score: 5, total: 5 }); expect(got[1]).toEqual(exams[0]);
    await page.locator('[data-k=tab-notes]').click();
    await expect(page.locator('[data-k=noteRow]')).toHaveCount(2);
    await page.fill('[data-k=notesQuery]', 'เก่า');
    await expect(page.locator('[data-k=noteRow]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('เปิดไม่ได้: ปุ่มลองอีกครั้ง โน้ตยังอ่านได้ · นอก pages.dev บอกที่อยู่ ไม่มีปุ่มอัปโหลด', async ({ page, context }) => {
    const { eng } = await open(page, { mode: 'down', seed: { notes: { 'engineering:civil-eng': { text: 'อ่านได้ตอนออฟไลน์', updatedAt: 1 } } } });
    await expect(page.locator('#root')).toContainText('เปิดบทเรียนไม่ได้');
    await page.locator('[data-k=tab-notes]').click();
    await expect(page.locator('[data-k=noteRow]')).toContainText('อ่านได้ตอนออฟไลน์');
    await page.locator('[data-k=tab-learn]').click();
    eng.state.mode = 'ok';
    await page.locator('[data-k=reload]').click();
    await expect(page.locator('[data-k=branch]')).toHaveCount(4);
    const p2 = await context.newPage(); await prepare(p2);
    await p2.goto(PAGE);
    await expect(p2.locator('#root')).toContainText('my-web-app-5w2.pages.dev');
    await expect(p2.locator('[data-k=upload]')).toHaveCount(0);
  });
});
