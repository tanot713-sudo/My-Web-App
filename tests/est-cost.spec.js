// หน้าประเมินราคา (run.html?tool=est-cost) — แดชบอร์ด: ตัวเลขตรงกับ Excel, est-calc.js, หน้าเว็บ, ซิงก์ (docs/rules/estimate.md)
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const JSZip = require('jszip');
const { prepare } = require('./helpers');

const ROOT = path.resolve(__dirname, '..');
const R = require('../xlsx-recalc.js');
const C = require('../est-calc.js');
const SRV = 'http://localhost:8171';

/* ───────── Python จริง (openpyxl) ───────── */
const cache = {};
function py(kase, excel) {
  const k = kase + (excel ? '+' : '');
  if (!cache[k]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'est-'));
    cache[k] = JSON.parse(execFileSync('python3', ['-X', 'utf8', path.join(__dirname, 'est-cost-input.py'), kase, dir].concat(excel ? ['excel'] : []), { encoding: 'utf8' }));
  }
  return cache[k];
}
/* คำนวณสูตรของไฟล์ที่เครื่องมือเขียนด้วย GridCraft (ตัวเดียวกับที่หน้าเว็บใช้) → ค่าของเซลล์ใน Summary Cost */
async function excelCells(file, refs) {
  const GC = path.join(ROOT, 'vendor', 'craft', fs.readdirSync(path.join(ROOT, 'vendor', 'craft')).filter((d) => /^gridcraft-/.test(d)).sort().pop());
  const ctx = { self: {}, console, TextDecoder, TextEncoder, WebAssembly };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(GC, 'gridcraft_recalc.js'), 'utf8') + ';globalThis.gc = wasm_bindgen;', ctx);
  ctx.bytes = new Uint8Array(fs.readFileSync(path.join(GC, 'gridcraft_recalc_bg.wasm')));
  vm.runInContext('gc.initSync({ module: bytes })', ctx);
  const flat = [];
  refs.forEach((r) => flat.push(0, +r.slice(1) - 1, r.charCodeAt(0) - 65));
  const out = JSON.parse(ctx.gc.recalc(new Uint8Array(fs.readFileSync(file)), ['Summary Cost'], new Uint32Array(flat)));
  return Object.fromEntries(out.map((q) => [String.fromCharCode(65 + q.c) + (q.r + 1), q.v]));
}
const sum = (a) => a.reduce((x, y) => x + y, 0);

test.describe('ตัวเลขของแดชบอร์ด = Excel', () => {
  for (const [kase, cost] of [['base', 6971800], ['headcount', 6981400], ['months24', 7420600]]) {
    test(`${kase}: ราคา ต้นทุน กำไร ตรงกับ C5/C6/C7`, async () => {
      const r = py(kase, true), p = C.price(r.dash), x = await excelCells(r.excel, ['C5', 'C6', 'C7', 'I10', 'I15', 'I20', 'I31']);
      expect(p.cost).toBeCloseTo(cost, 0);
      expect(p.exVat).toBeCloseTo(x.C5, 1);
      expect(p.cost).toBeCloseTo(x.C6, 1);
      expect(p.profit).toBeCloseTo(x.C7, 1);
      const g = Object.fromEntries(p.groups.map((q) => [q.key, q.amount]));
      expect(g.materials).toBeCloseTo(x.I10, 1);
      expect(g.outsource).toBeCloseTo(x.I15, 1);
      expect(g.running).toBeCloseTo(x.I20, 1);
      expect(g.labor).toBeCloseTo(x.I31, 1);
    });
  }

  test('ชั่วโมง: กลางวัน + กลางคืน = รวมทุกระบบ = รวมทุกสถานที่ = ชั่วโมงทั้งปีของเครื่องมือเดิม', () => {
    const r = py('base', true), h = r.dash.hours;
    const total = sum(h.day) + sum(h.night);
    expect(h.day).toHaveLength(12);
    expect(Math.abs(total - r.annual)).toBeLessThan(1);
    expect(Math.abs(h.year - r.annual)).toBeLessThan(1);
    expect(Math.abs(sum(h.systems.map((s) => sum(s.months))) - total)).toBeLessThan(1);
    expect(Math.abs(sum(r.dash.places.map((p) => p.day + p.night)) - total)).toBeLessThan(1);
    expect(h.systems.map((s) => s.name)).toEqual(['SYS0', 'SYS1', 'SYS2', 'SYS3']);
    expect(sum(h.systems.map((s) => s.qty))).toBe(5 * 45);
    expect(r.dash.circuits.map((c) => [c.id, c.legs.length, c.rounds.length])).toEqual([['E', 3, 12], ['N', 3, 12]]);
    expect(r.dash.places.filter((p) => !p.circuit).map((p) => p.name)).toEqual(['Wayside X']);
  });

  test('คำเตือน: ครบเท่า validate() เดิม · ฝ่ายบริหาร/หัวหน้าเกิน 1 คน = ไม่เตือน (เงินเดือนเหมาทั้งกลุ่ม)', () => {
    const a = py('base', true), b = py('headcount', true);
    expect(a.dash.warnings).toHaveLength(a.warnCount);
    expect(a.dash.warnings[0]).toMatchObject({ kind: 'noActivity', n: 11 });
    expect(b.dash.warnings).toHaveLength(b.warnCount);
    expect(b.dash.warnings.some((w) => w.kind === 'headcount')).toBe(false);
  });

  test('ไม่มีวงเดินทาง → ไม่มีวง แต่ต้นทุนและชั่วโมงครบ', () => {
    const d = py('noroute').dash;
    expect(d.errors).toEqual([]);
    expect(d.circuits).toEqual([]);
    expect(d.places).toHaveLength(5);
    expect(C.price(d).cost).toBeCloseTo(6971800, 0);
  });

  test('ข้อมูลผิด → บอกสิ่งที่ต้องแก้ ไม่มี traceback', () => {
    expect(py('missing').dash).toMatchObject({ errors: [{ kind: 'missing', items: ['travel_cost'] }] });
    expect(py('nocoord').dash).toMatchObject({ errors: [{ kind: 'coords', items: ['A1'] }] });
    expect(py('nosheet').dash).toMatchObject({ errors: [{ kind: 'sheet', items: ['PM_PLAN'] }] });
    expect(py('missing').dash.cost).toBeUndefined();
  });

  test('ราคา 0 → ยังมีต้นทุน + คำเตือน ไม่มี NaN', () => {
    const d = py('zeroprice').dash, p = C.price(d);
    expect(d.warnings.map((w) => w.kind)).toContain('noPrice');
    expect(p.cost).toBeCloseTo(6671800, 0);
    expect(p.margin).toBeNull();
    expect(p.groups.every((g) => g.share === null)).toBe(true);
  });
});

test.describe('est-calc.js', () => {
  const D = { job: { valueVat: 1070000 }, cost: { groups: [
    { key: 'labor', lines: [{ key: 'technician', amount: 500000 }] },
    { key: 'outsource', lines: [{ name: 'x', amount: 100000 }, { key: 'reserveOutsource', reserve: 0.01 }] }] } };
  test('price: เงินสำรองคิดจากราคา · ราคาใหม่ไม่แก้ข้อมูลเดิม', () => {
    const before = JSON.stringify(D), p = C.price(D);
    expect(p).toMatchObject({ exVat: 1000000, vat: 1070000, fixed: 600000, cost: 610000, profit: 390000, margin: 0.39 });
    expect(p.groups.map((g) => [g.key, g.amount])).toEqual([['labor', 500000], ['outsource', 110000]]);
    expect(C.price(D, 600000)).toMatchObject({ cost: 606000, profit: -6000 });
    expect(JSON.stringify(D)).toBe(before);
  });
  test('priceFor: ได้กำไรอย่างน้อยเท่าเป้า และเท่าทุน = กำไรไม่ติดลบ', () => {
    for (const m of [0, 0.15, 0.2]) {
      const x = C.priceFor(D, m), p = C.price(D, x);
      expect(p.margin).toBeGreaterThanOrEqual(m);
      expect(p.margin).toBeLessThan(m + 0.01);
    }
  });
  test('range: แถบเลื่อนครอบเท่าทุนและกำไร 20% เสมอ', () => {
    const low = { job: { valueVat: 107000 }, cost: D.cost }, r = C.range(low);
    expect(r.min).toBeLessThanOrEqual(100000);
    expect(r.max).toBeGreaterThanOrEqual(C.priceFor(low, 0.2));
    expect(C.range({ job: { valueVat: 0 }, cost: D.cost }).max).toBeGreaterThan(0);
  });
  test('cellValue / mismatch: อ่านค่าจาก XML ของชีต · ต่างเกิน 1 บาทเท่านั้นที่ถือว่าไม่ตรง', () => {
    const xml = '<c r="C5" s="1"><f>x</f><v>1000000</v></c><c r="C6"><f>y</f><v>610000.4</v></c><c r="C7"><f>z</f></c>';
    expect([C.cellValue(xml, 'C5'), C.cellValue(xml, 'C6'), C.cellValue(xml, 'C7'), C.cellValue(xml, 'C8')]).toEqual([1000000, 610000.4, null, null]);
    expect(C.mismatch(D, { C5: 1000000, C6: 610000.4, C7: 389999.6 })).toEqual([]);
    expect(C.mismatch(D, { C5: 1000000, C6: 620000, C7: 380000 })).toEqual(['C6', 'C7']);
    expect(C.mismatch(D, { C5: null, C6: null, C7: null })).toBeNull(); // เติมค่าสูตรไม่สำเร็จ = เทียบไม่ได้
  });
});

/* ───────── หน้าเว็บ (Pyodide ปลอม · JSON จาก Python จริง) ───────── */
// Excel ปลอมที่มีค่าครบ (ไม่เรียก wasm): ชีต Summary Cost ช่อง C5/C6/C7
async function book(cells) {
  const z = new JSZip(), T = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  z.file('_rels/.rels', `<Relationships><Relationship Id="r1" Type="${T}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', '<workbook><sheets><sheet name="Summary Cost" sheetId="1" r:id="r1"/></sheets></workbook>');
  z.file('xl/_rels/workbook.xml.rels', `<Relationships><Relationship Id="r1" Type="${T}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
  z.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData>' + Object.entries(cells).map(([k, v]) => `<row r="${k.slice(1)}"><c r="${k}"><f>1</f><v>${v}</v></c></row>`).join('') + '</sheetData></worksheet>');
  return z.generateAsync({ type: 'nodebuffer' });
}
const input = (name, text) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text || name) });
const benign = (errors) => errors.filter((e) => !/404|Failed to load resource|ERR_|pyodide|gsi/i.test(e));
/* kase = ชื่อกรณีของ est-cost-input.py · opt.hold = Pyodide ยังไม่พร้อมจนกว่าจะเรียก window.__go() */
async function openEst(page, kase, opt = {}) {
  const errors = await prepare(page, { theme: opt.theme || 'light' });
  const dash = py(kase).dash, p = dash.cost ? C.price(dash) : null;
  const xl = await book(opt.cells || (p ? { C5: p.exVat, C6: p.cost, C7: p.profit } : {}));
  await page.addInitScript(({ json, b64, hold, sync, lang }) => {
    if (lang) localStorage.setItem('ome:lang', lang);
    if (sync) window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
    window.__runs = [];
    window.__dash = json;
    const gate = hold ? new Promise((r) => { window.__go = r; }) : Promise.resolve();
    const xl = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    window.loadPyodide = async () => { await gate; return {
      setStdout() {}, setStderr() {}, loadPackage: async () => {}, pyimport: () => ({ install: async () => {} }),
      FS: { writeFile() {}, readFile: (f) => (/\.xlsx$/.test(f) ? xl.slice() : new Uint8Array(16)) },
      runPythonAsync: async (code) => {
        const m = /tool_run\.(dashboard|run|check|compare)\(/.exec(code); if (!m) return undefined;
        window.__runs.push(m[1]);
        if (m[1] === 'dashboard') return window.__dash;
        if (m[1] === 'run') return { toJs: () => ['/home/pyodide/out/Est_Cost_MA_sample.xlsx', '/home/pyodide/out/route_N.svg'], destroy() {} };
        return undefined;
      } }; };
  }, { json: JSON.stringify(dash), b64: xl.toString('base64'), hold: !!opt.hold, sync: !!opt.sync, lang: opt.lang });
  await page.route('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', (r) => r.fulfill({ path: path.join(__dirname, 'node_modules', 'jszip', 'dist', 'jszip.min.js'), contentType: 'application/javascript' }));
  await page.goto((opt.base || '') + '/run.html?tool=est-cost', { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  if (!opt.hold) await ready(page);
  return errors;
}
const ready = (page) => expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 15000 });
const pick = (page, name, text) => page.setInputFiles('#file', input(name, text));
const excel = async (page) => { await page.click('#estOut'); await page.click('#estExcel'); };
const jobs = (page) => page.evaluate(() => TanotData.readIdb('tanot-est', 'jobs').then((a) => a || []));

test('แผนที่: ลำดับสถานีตาม legs · ทุกจุดอยู่ในกรอบ · หมุดชิดกันถูกแยก สำนักงานไม่ขยับ · ยอดเดินทาง', () => {
  const d = py('base').dash, n = d.circuits.find((c) => c.id === 'N');
  expect(C.stops(d, n).map((p) => p.name)).toEqual(['A1', 'A2']);
  const pts = [[13.8, 100.55], [18.79, 98.98], [7.0, 100.47]].map((p) => C.xy(...p)), f = C.fit(pts, 390, 420, 40);
  for (const [x, y] of pts.map(f.at)) { expect(x).toBeGreaterThanOrEqual(39.9); expect(x).toBeLessThanOrEqual(350.1); expect(y).toBeGreaterThanOrEqual(39.9); expect(y).toBeLessThanOrEqual(380.1); }
  const one = C.fit([pts[0], pts[0]], 390, 420, 40); // จุดเดียวกันทั้งหมด = ไม่หารศูนย์
  expect(one.at(pts[0]).map(Math.round)).toEqual([195, 210]);
  const same = Array.from({ length: 12 }, () => [380, 200]), out = C.spread(same, 29, 390, 420, 19);
  expect(out[0]).toEqual([380, 200]);
  out.slice(1).forEach(([x, y]) => { expect(x).toBeLessThanOrEqual(371); expect(y).toBeGreaterThanOrEqual(19); });
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) expect(Math.hypot(out[i][0] - out[j][0], out[i][1] - out[j][1])).toBeGreaterThan(27);
  const t = C.travel(d);
  expect(t.rounds).toBe(sum(d.circuits.flatMap((c) => c.rounds)));
  expect(t.km).toBeCloseTo(sum(d.circuits.map((c) => c.roundKm)), 1);
  expect(t.budget).toBe(300000);
  expect(C.travel(py('months24').dash).budget).toBe(600000);
});

test('หนึ่งรอบ: นาทีสะสมจบที่เวลาทั้งวง · ขับ + ทำงาน = หนึ่งกะ · เต็มกะ = เหลือ 0 · ขนาดจุดตามชั่วโมง', () => {
  const d = py('base').dash, c = d.circuits[0], a = C.trip(d, c, 'day'), b = C.trip(d, c, 'night');
  expect(d.shift.day).toBe(8);
  expect(a.at).toHaveLength(c.legs.length);
  expect(a.at[a.at.length - 1]).toBeCloseTo(c.minDay, 6); expect(b.at[b.at.length - 1]).toBeCloseTo(c.minNight, 6);
  expect(a.at[0]).toBeCloseTo(c.minDay * c.legs[0].km / sum(c.legs.map((l) => l.km)), 6);
  for (const t of [a, b]) { expect(t.drive + t.work).toBeCloseTo(t.shift, 6); expect(t.full).toBe(false); }
  const f = py('far').dash, x = C.trip(f, f.circuits.find((q) => q.id === 'X'), 'day');
  expect(x.full).toBe(true); expect(x.work).toBeLessThanOrEqual(0.3);
  expect(C.trip({ shift: null }, c, 'day').work).toBeNull();
  expect(C.trip(d, { ...c, legs: c.legs.map((l) => ({ ...l, km: 0 })) }, 'day').at).toEqual([0, 0, 0]);
  expect([C.dot(100, 100), C.dot(50, 100) ** 2 * 2, C.dot(0, 100), C.dot(0, 0)].map(Math.round)).toEqual([14, 196, 6, 6]);
});

test('วงที่ไกลจนเดินทางเต็มกะ = คำเตือน · วงปกติไม่เตือน', () => {
  expect(py('far').dash.warnings.find((w) => w.kind === 'farCircuit')).toEqual({ kind: 'farCircuit', n: 1, items: ['X'] });
  expect(py('base').dash.warnings.some((w) => w.kind === 'farCircuit')).toBe(false);
});

test('EstCalc.peak: เดือนต่างกันไม่เกิน 10% ของค่าเฉลี่ย = ใกล้กันทุกเดือน', () => {
  const d = (a) => ({ hours: { day: a, night: a.map(() => 0) } });
  expect(C.peak(d([100, 110, 105]))).toEqual({ avg: 105, max: 110, at: 1, flat: true });
  expect(C.peak(d([100, 120, 100])).flat).toBe(false);
  expect(C.peak(d([0, 0])).flat).toBe(true);
});

test('EstCalc.low / wins / range', () => {
  expect(C.low(0.1496, 0.15)).toBe(false); // จอแสดง 15.0% จึงไม่เตือน
  expect(C.low(0.149, 0.15)).toBe(true);
  expect(C.low(null, 0.15)).toBe(false); expect(C.low(0.1, 0)).toBe(false);
  expect(C.wins([{}, { status: 'sent' }])).toBeNull();
  expect(C.wins([{ status: 'won' }, { status: 'lost' }, { status: 'won' }, {}, { status: 'sent' }])).toEqual({ won: 2, known: 3, rate: 2 / 3 });
  const d = py('base').dash;
  expect(C.range(d, 0.5).max).toBeGreaterThanOrEqual(C.priceFor(d, 0.5));
});

test('EstCalc.actual: ยอดจริงและกำไรจริงมีเมื่อครบ 4 หมวด · 0 = กรอกแล้ว', () => {
  const d = py('base').dash, p = C.price(d), est = Object.fromEntries(p.groups.map((g) => [g.key, g.amount]));
  const part = C.actual(d, { labor: est.labor + 1000 });
  expect(part.rows.find((r) => r.key === 'labor').diff).toBeCloseTo(1000, 6);
  expect(part.rows.filter((r) => r.real == null)).toHaveLength(3);
  expect([part.cost, part.profit, part.margin]).toEqual([null, null, null]);
  expect(C.actual(d, undefined).cost).toBeNull();
  const full = C.actual(d, { ...est, materials: 0 });
  expect(full.cost).toBeCloseTo(p.cost - est.materials, 4); expect(full.profit).toBeCloseTo(p.profit + est.materials, 4);
  expect(full.margin).toBeCloseTo(full.profit / p.exVat, 9);
});

test('EstCalc.diff: เฉพาะบรรทัดที่ต่าง · จับคู่ด้วยชื่อ · บรรทัดที่มีงานเดียว = null · จำนวนคนต่าง', () => {
  const a = py('base').dash, b = JSON.parse(JSON.stringify(a));
  expect(C.diff(a, b)).toEqual([]);
  const L = b.cost.groups.find((g) => g.key === 'labor').lines, t = L.find((l) => l.key === 'technician'); t.count += 1; t.amount += 60000; L.reverse();
  const out = b.cost.groups.find((g) => g.key === 'outsource').lines; out.push({ name: 'งานใหม่', amount: 5000 });
  b.hours.systems[0].name = 'ชื่อใหม่';
  const g = Object.fromEntries(C.diff(a, b).map((x) => [x.key, x]));
  expect(Object.keys(g)).toEqual(['sum', 'labor', 'outsource', 'bySystem']);
  expect(g.sum.rows.map((r) => r.key)).toEqual(['cost', 'profit', 'margin']);
  expect(g.labor.rows).toHaveLength(1); expect(g.labor.rows[0]).toMatchObject({ key: 'technician', ca: t.count - 1, cb: t.count });
  expect(g.labor.head.b - g.labor.head.a).toBeCloseTo(60000, 6);
  expect(g.outsource.rows).toMatchObject([{ name: 'งานใหม่', a: null, b: 5000 }]);
  expect(g.bySystem.rows.map((r) => [r.a == null, r.b == null]).sort()).toEqual([[false, true], [true, false]]);
  const z = C.diff(a, { ...b, job: { ...b.job, valueVat: 0 } }).find((x) => x.key === 'sum').rows.find((r) => r.key === 'margin');
  expect(z.b).toBeNull();
});

test('est-cost-dash.json (ข้อมูลที่ compare.spec / eng-audit ใช้) ตรงกับผลของ Python', () => {
  expect(require('./est-cost-dash.json')).toEqual(py('headcount').dash);
});

test.describe('หน้าเว็บ', () => {
  test('เลือกไฟล์ → แดชบอร์ดทันที ไม่ดาวน์โหลด Excel · ชื่อโครงการเป็นข้อความ · รีเฟรชแล้วยังอยู่', async ({ page }) => {
    const errors = await openEst(page, 'base');
    let downloads = 0; page.on('download', () => downloads++);
    await pick(page, 'in.xlsx');
    await expect(page.locator('#estName')).toHaveText('งานตัวอย่าง <A&B>');
    await expect(page.locator('#home')).toBeHidden();
    await expect(page.locator('[data-kpi="profit"] b')).toContainText('3.03');
    await expect(page.locator('[data-kpi="cost"] b')).toContainText('6.97');
    await expect(page.locator('[data-kpi="places"] b')).toContainText('5');
    expect(await jobs(page)).toHaveLength(1);
    expect(downloads).toBe(0);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#estName')).toHaveText('งานตัวอย่าง <A&B>');
    await page.click('#estBack');
    await expect(page.locator('#jobList .es-job')).toHaveCount(1);
    await expect(page.locator('#dash')).toBeHidden();
    await page.goBack();
    await expect(page.locator('#dash')).toBeVisible();
    expect(benign(errors)).toEqual([]);
  });

  test('ไฟล์เดิม = เปิดงานเดิม ไม่คำนวณซ้ำ · ไฟล์ใหม่ = งานใหม่', async ({ page }) => {
    await openEst(page, 'base');
    await pick(page, 'a.xlsx', 'one');
    await expect(page.locator('#dash')).toBeVisible();
    await page.click('#estBack');
    await pick(page, 'renamed.xlsx', 'one');
    await expect(page.locator('#dash')).toBeVisible();
    expect(await jobs(page)).toHaveLength(1);
    expect(await page.evaluate(() => window.__runs)).toEqual(['dashboard']);
    await page.click('#estBack');
    await pick(page, 'b.xlsx', 'two');
    await expect(page.locator('#dash')).toBeVisible();
    expect(await jobs(page)).toHaveLength(2);
  });

  test('เลือกไฟล์ก่อนระบบพร้อม → คำนวณเองเมื่อพร้อม', async ({ page }) => {
    await openEst(page, 'base', { hold: true });
    await pick(page, 'a.xlsx');
    await expect(page.locator('#dropMain')).toContainText('a.xlsx');
    await expect(page.locator('#dash')).toBeHidden();
    await page.evaluate(() => window.__go());
    await expect(page.locator('#dash')).toBeVisible();
  });

  test('ข้อมูลไม่ผ่าน → รายการที่ต้องแก้ ไม่เปิดแดชบอร์ด ไม่บันทึก · เลือกไฟล์ใหม่ที่ถูกแล้วรายการหาย', async ({ page }) => {
    await openEst(page, 'missing');
    await pick(page, 'bad.xlsx');
    await expect(page.locator('#estErrs')).toContainText('travel_cost');
    await expect(page.locator('#dash')).toBeHidden();
    expect(await jobs(page)).toEqual([]);
    await page.evaluate((j) => { window.__dash = j; }, JSON.stringify(py('base').dash));
    await pick(page, 'good.xlsx');
    await expect(page.locator('#dash')).toBeVisible();
    await page.click('#estBack');
    await expect(page.locator('#estErrs')).toBeHidden();
  });

  test('หมวดต่างๆ: กดค่าแรงในภาพรวม → รายการต้นทุนกางหมวดนั้น · แผน PM มีครบระบบ · ทีมงานรวมคน', async ({ page }) => {
    await openEst(page, 'headcount');
    await pick(page, 'a.xlsx');
    await page.click('[data-cost="labor"]');
    await expect(page.locator('details[data-group="labor"]')).toHaveAttribute('open', '');
    await expect(page.locator('details[data-group="outsource"]')).not.toHaveAttribute('open', '');
    await expect(page.locator('details[data-group="labor"] li')).toHaveCount(6);
    const li = page.locator('details[data-group="labor"] li'), L = py('headcount').dash.cost.groups.find((g) => g.key === 'labor').lines, n = (v) => v.toLocaleString('en-US');
    for (const [i, k] of [[0, 'management_group'], [1, 'project_leader']]) {
      const l = L.find((x) => x.key === k); expect(l.amount).toBe(l.rate * l.months);
      await expect(li.nth(i).locator('small')).toHaveText(`${l.count} คน · เหมา ${n(l.rate)} × ${l.months} เดือน`);
    }
    await expect(li.nth(2).locator('small')).toContainText('คน ×');
    await page.click('[data-sec="pm"]');
    await expect(page.locator('.es-heat tbody tr')).toHaveCount(5);
    await page.click('[data-sec="team"]');
    await expect(page.locator('#rdView h2').first()).toContainText('25');
    await expect(page.locator('.es-ppl small', { hasText: 'เหมา' })).toHaveCount(2);
  });

  test('งานที่บันทึกไว้เดิมยังมีคำเตือน headcount → ไม่แสดงแล้ว คำเตือนอื่นอยู่ครบ', async ({ page }) => {
    const errors = await openEst(page, 'headcount');
    await page.evaluate(() => { const q = JSON.parse(window.__dash); q.warnings.unshift({ kind: 'headcount', n: 2, items: ['management_group', 'project_leader'] }); window.__dash = JSON.stringify(q); });
    await pick(page, 'old.xlsx');
    await expect(page.locator('[data-warn="noActivity"]')).toBeVisible();
    await expect(page.locator('[data-warn]')).toHaveCount(py('headcount').dash.warnings.length);
    await expect(page.locator('[data-warn="headcount"]')).toHaveCount(0);
    expect(benign(errors)).toEqual([]);
  });

  test('ลองปรับราคา: ตัวเลขใหม่คิดจากสูตรเดียวกัน · ไม่แตะงานที่บันทึก · ปิดแล้วกลับค่าเดิม', async ({ page }) => {
    await openEst(page, 'base');
    await pick(page, 'a.xlsx');
    await expect(page.locator('#dash')).toBeVisible();
    const before = JSON.stringify(await jobs(page));
    await page.click('#estTry');
    await page.click('[data-m="0.2"]');
    const want = C.price(py('base').dash, C.priceFor(py('base').dash, 0.2));
    await expect(page.locator('#tryPrice')).toHaveText(Math.round(want.exVat).toLocaleString('en-US'));
    await expect(page.locator('[data-try="profit"] td').last()).toHaveText(Math.round(want.profit).toLocaleString('en-US'));
    await page.fill('#tryRange', String(C.range(py('base').dash).min));
    await expect(page.locator('[data-try="profit"] td').last()).toHaveClass(/bad/);
    await page.click('#estTry');
    await expect(page.locator('#tryBox')).toBeHidden();
    await page.click('#estTry');
    await expect(page.locator('#tryPrice')).toHaveText('10,000,000');
    expect(JSON.stringify(await jobs(page))).toBe(before);
  });

  test('ขาดทุน: แท่งแต่ละหมวดยาวตามเงินจริง ไม่ถูกตัดที่ศูนย์', async ({ page }) => {
    await openEst(page, 'base');
    const d = py('base').dash, low = { ...d, job: { ...d.job, valueVat: 6420000 } }, p = C.price(low);
    await page.evaluate((j) => { window.__dash = j; }, JSON.stringify(low));
    await pick(page, 'a.xlsx');
    await expect(page.locator('[data-kpi="profit"] b')).toHaveClass('bad');
    const w = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.es-wf [data-cost] i')].map((i) => [i.closest('[data-cost]').dataset.cost, [parseFloat(i.style.left), parseFloat(i.style.width)]])));
    const span = p.exVat - p.profit;
    p.groups.forEach((g) => { expect(w[g.key][1]).toBeCloseTo(g.amount / span * 100, 2); expect(w[g.key][0]).toBeGreaterThanOrEqual(-0.01); });
  });

  test('สร้าง Excel: ตัวเลขตรงจอ → ดาวน์โหลด · ไฟล์ SVG อยู่ในรายการ', async ({ page }) => {
    const errors = await openEst(page, 'base');
    await pick(page, 'a.xlsx');
    const [dl] = await Promise.all([page.waitForEvent('download'), excel(page)]);
    expect(dl.suggestedFilename()).toBe('Est_Cost_MA_sample.xlsx');
    await expect(page.locator('#files .list-row')).toHaveCount(2);
    await expect(page.locator('#files .callout')).toHaveCount(0);
    await page.click('#estBack');
    await expect(page.locator('#result')).toBeHidden(); // ไฟล์เป็นของงานนั้น ไม่ค้างหน้ารวม
    expect(benign(errors)).toEqual([]);
  });

  test('สร้าง Excel: ต่างจากจอเกิน 1 บาท → เตือน และไม่ดาวน์โหลดเอง (ยังกดเองได้)', async ({ page }) => {
    await openEst(page, 'base', { cells: { C5: 10000000, C6: 7000000, C7: 3000000 } });
    let downloads = 0; page.on('download', () => downloads++);
    await pick(page, 'a.xlsx');
    await excel(page);
    await expect(page.locator('#files .callout.err')).toContainText('C6');
    await expect(page.locator('#files .list-row')).toHaveCount(2);
    expect(downloads).toBe(0);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#files .list-row').first().click()]);
    expect(dl.suggestedFilename()).toBe('Est_Cost_MA_sample.xlsx');
  });

  test('เปิดงานที่ไม่มีไฟล์ต้นฉบับในเครื่อง → กดสร้าง Excel แล้วให้เลือกไฟล์เดิม → สร้างต่อเอง', async ({ page }) => {
    await openEst(page, 'base');
    await pick(page, 'a.xlsx', 'one');
    await expect(page.locator('#dash')).toBeVisible();
    await page.evaluate(() => new Promise((res, rej) => { const q = indexedDB.open('tanot-est'); q.onsuccess = () => { const t = q.result.transaction('files', 'readwrite'); t.objectStore('files').clear(); t.oncomplete = () => { q.result.close(); res(); }; t.onerror = rej; }; }));
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    await excel(page);
    await expect(page.locator('#files .callout')).toContainText('a.xlsx');
    const [dl] = await Promise.all([page.waitForEvent('download'), pick(page, 'copy.xlsx', 'one')]);
    expect(dl.suggestedFilename()).toBe('Est_Cost_MA_sample.xlsx');
    expect(await jobs(page)).toHaveLength(1);
  });

  const title = (page) => page.locator('#estShow h2');
  const pos = (page) => page.locator('#estPos');
  test('นำเสนอ: 6 หน้า หัวเรื่องมาจากตัวเลข · ตัวเลขตรงกับแดชบอร์ด · Esc ปิดแล้วโฟกัสกลับปุ่ม', async ({ page }) => {
    const errors = await openEst(page, 'base'), d = py('base').dash, p = C.price(d), t = C.travel(d);
    await pick(page, 'a.xlsx');
    await page.click('#estPresent');
    await expect(title(page)).toHaveText('งานตัวอย่าง <A&B>');
    await expect(pos(page)).toHaveText('1/6');
    await expect(page.locator('#estPrev')).toBeDisabled();
    await page.keyboard.press('ArrowRight'); // ที่ตั้งงาน: มีสถานที่นอกเส้นทาง จึงไม่บอกว่าทุกแห่งอยู่ในวง
    await expect(title(page)).toHaveText('ดูแล 5 แห่ง');
    await page.keyboard.press('ArrowRight');
    await expect(title(page)).toContainText('เหลือกำไร ' + (p.margin * 100).toFixed(1) + '%');
    await expect(page.locator('#estShow .mega')).toHaveText((p.profit / 1e6).toFixed(2) + ' ล้านบาท');
    await page.keyboard.press('PageDown');
    const m = C.months(d), cols = page.locator('#estShow .es-cols > div'), sys = page.locator('#estShow .es-bars li');
    await expect(cols).toHaveCount(12); await expect(cols.locator('.v')).toHaveText(m.map((v) => Math.round(v).toLocaleString('en-US')));
    await expect(sys).toHaveCount(d.hours.systems.length);
    expect((await sys.locator('b').allInnerTexts()).reduce((a, v) => a + +v.replace(/,/g, ''), 0)).toBeCloseTo(C.sum(m), -1);
    await page.keyboard.press('ArrowRight');
    await expect(title(page)).toContainText(Math.round(t.rounds).toLocaleString('en-US') + ' รอบ');
    await page.keyboard.press('ArrowLeft'); await expect(pos(page)).toHaveText('4/6');
    await page.keyboard.press('Escape');
    await expect(page.locator('#estShow')).toBeHidden();
    await expect(page.locator('#estPresent')).toBeFocused();
    expect(benign(errors)).toEqual([]);
  });

  test('นำเสนอ แผน PM: ระบบเกิน 5 รวมเป็นแถวเดียว ยอดครบ แถบไม่ล้น · ขาดทุน = แถบสีแดงและเครื่องหมายลบ', async ({ page }) => {
    await openEst(page, 'base');
    await page.evaluate(() => { const d = JSON.parse(window.__dash), s = d.hours.systems[0]; d.circuits = []; d.job.valueVat = 1; d.hours.systems = Array.from({ length: 9 }, (_, i) => ({ ...s, name: 'S' + i, months: Array(12).fill(10) })); d.hours.day = Array(12).fill(90); d.hours.night = Array(12).fill(0); window.__dash = JSON.stringify(d); });
    await pick(page, 'a.xlsx'); await page.click('#estPresent'); await page.click('#estNext');
    await expect(page.locator('#estShow .es-stage')).toHaveClass(/red/);
    await page.click('#estNext');
    const li = page.locator('#estShow .es-bars li'); await expect(li).toHaveCount(5);
    await expect(li.last()).toContainText('อีก 5 ระบบ'); await expect(li.locator('b')).toHaveText(['120', '120', '120', '120', '600']);
    expect(await li.locator('u i').evaluateAll((e) => e.map((x) => x.style.width))).toEqual(['20%', '20%', '20%', '20%', '100%']);
    await page.click('#estNext'); await expect(li).toHaveCount(4); await expect(li.first().locator('b')).toContainText('−');
  });

  test('นำเสนอ iPad แนวนอน (4:3): สไลด์เต็มความสูงจอ ไม่มีแถบว่างบนล่าง', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await openEst(page, 'base'); await pick(page, 'a.xlsx'); await page.click('#estPresent');
    const r = await page.locator('#estShow .es-stage').boundingBox();
    expect([Math.round(r.y), Math.round(r.height), Math.round(r.width)]).toEqual([0, 820, 1180]);
  });

  test('นำเสนอ ลูกเล่น: ตัวเลขนับขึ้นแล้วจบที่ค่าจริง · เครื่องที่ตั้งลดการเคลื่อนไหว = ไม่ขยับ ตัวเลขถูกทันที', async ({ page }) => {
    await openEst(page, 'base'); const d = py('base').dash, hours = Math.round(C.sum(C.months(d))).toLocaleString('en-US');
    await pick(page, 'a.xlsx'); await page.click('#estPresent'); await page.click('#estNext');
    const st = page.locator('#estShow .es-stage'), n = page.locator('#estShow .nums b').nth(1);
    await expect(st).toHaveClass(/ in/); await expect(n).toHaveText(hours);
    await page.keyboard.press('Escape'); await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.click('#estPresent'); await page.click('#estNext');
    expect(await n.textContent()).toBe(hours); await expect(st).not.toHaveClass(/ in/);
  });

  test('ส่งออก PowerPoint: หนึ่งวง = หนึ่งหน้า · ข้อความแก้ได้ ตัวเลขตรงกับจอ · แผนที่เป็นภาพ · ธีมมืดบนมือถือได้ไฟล์เดียวกัน', async ({ page }) => {
    const errors = await openEst(page, 'base', { theme: 'dark' }), d = py('base').dash, p = C.price(d);
    await page.setViewportSize({ width: 390, height: 844 });
    await pick(page, 'a.xlsx'); await page.click('#estOut');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#estPptx')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await dl.path())), n = Object.keys(z.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length;
    expect(n).toBe(5 + d.circuits.length);
    const xml = await Promise.all(Array.from({ length: n }, (_, i) => z.file(`ppt/slides/slide${i + 1}.xml`).async('string'))), says = (x) => [...x.matchAll(/<a:t>([^<]*)/g)].map((m) => m[1]);
    expect(says(xml[0])[0]).toBe('งานตัวอย่าง &lt;A&amp;B&gt;');
    expect(says(xml[2])).toContain((p.profit / 1e6).toFixed(2)); expect(says(xml[2])).toContain(Math.round(p.exVat).toLocaleString('en-US'));
    for (const v of C.months(d)) expect(says(xml[3])).toContain(Math.round(v).toLocaleString('en-US'));
    d.circuits.forEach((c, i) => { for (const s of C.stops(d, c)) expect(says(xml[4 + i])).toContain(s.name); });
    expect(xml.map((x) => (x.match(/<p:pic>/g) || []).length)).toEqual([2, 2, 1, 1, ...d.circuits.map(() => 4), 1]); // แถบสี + แผนที่ + ไอคอนสำนักงาน 2 จุด
    expect(xml[0]).toContain('typeface="Tahoma"');
    for (const x of xml) for (const m of x.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/g)) { expect(+m[2]).toBeGreaterThanOrEqual(0); expect(+m[2] + +m[4]).toBeLessThanOrEqual(6858000 + 12700); }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await expect(page.locator('.es-paper')).toHaveCount(0); await expect(page.locator('#estStatus')).toHaveText('');
    expect(benign(errors)).toEqual([]);
  });

  test('ส่งออก PDF: กระดาษ 16:9 ธีมสว่าง หน้าที่ปิดไว้ไม่ออก · วงยาวเห็นครบทุกสถานี · พิมพ์เสร็จหน้าเว็บกลับเหมือนเดิม', async ({ page }) => {
    await openEst(page, 'base', { theme: 'dark' }); const d = py('base').dash;
    await page.evaluate(() => { const q = JSON.parse(window.__dash), c = q.circuits[0], p = q.places.find((x) => x.circuit === c.id); q.places = q.places.filter((x) => x.circuit !== c.id); c.legs = []; for (let i = 0; i <= 24; i++) { c.legs.push({ from: i ? 'L' + i : q.hq.name, to: i < 24 ? 'L' + (i + 1) : q.hq.name, km: 3 }); if (i < 24) q.places.push({ ...p, name: 'L' + (i + 1), lat: 13.5 + i / 50, lng: 100.4, order: i + 1 }); } window.__dash = JSON.stringify(q);
      window.print = () => { window.__printed = document.title; }; });
    await pick(page, 'a.xlsx');
    await page.click('#estPresent'); await page.click('#estPages'); await page.uncheck('[data-page="sum"]'); await page.click('#estExit');
    const was = await page.title();
    await page.click('#estOut'); await page.click('#estPdf');
    await expect.poll(() => page.evaluate(() => window.__printed)).toBe('งานตัวอย่าง _A&B_');
    await expect(page.locator('.es-paper .sheet')).toHaveCount(4 + d.circuits.length); await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const r = page.locator('.es-paper .es-ride').first(); await expect(r.locator('li')).toHaveCount(26);
    expect(await r.evaluate((e) => { const a = e.closest('.pane').getBoundingClientRect(); return [...e.children].every((l) => { const b = l.getBoundingClientRect(); return b.bottom <= a.bottom && b.right <= a.right; }); })).toBe(true);
    expect(await r.evaluate((e) => +e.style.zoom)).toBeGreaterThan(0.6); // ย่อเท่าที่จำเป็น ยังอ่านออก
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1'); // page.pdf ส่ง afterprint เอง
    expect((pdf.match(/\/Type \/Page\b/g) || []).length).toBe(4 + d.circuits.length); expect(pdf).toMatch(/\/MediaBox \[0 0 (959|960)[.\d]* 540/);
    await expect(page.locator('.es-paper')).toHaveCount(0); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); expect(await page.title()).toBe(was);
  });

  test('ส่งออก PowerPoint: โหลดไลบรารีไม่ได้ → บอกให้ต่อเน็ต กดใหม่ได้', async ({ page }) => {
    await openEst(page, 'base'); await pick(page, 'a.xlsx');
    await page.route('**/pptxgen.bundle.js', (r) => r.abort());
    await page.click('#estOut'); await page.click('#estPptx'); await expect(page.locator('#estStatus')).toHaveText('ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง');
    await page.unroute('**/pptxgen.bundle.js');
    await page.click('#estOut'); await Promise.all([page.waitForEvent('download'), page.click('#estPptx')]); await expect(page.locator('#estStatus')).toHaveText('');
  });

  test('นำเสนอ การเดินทาง: กดถัดไป = รถวิ่งทีละสถานี ครบวงแล้วจึงไปหน้าสรุป · เลือกวง/สถานีได้ · ย้อนกลับได้', async ({ page }) => {
    await openEst(page, 'base'); const d = py('base').dash;
    await pick(page, 'a.xlsx'); await page.click('#estPresent');
    for (let i = 0; i < 4; i++) await page.click('#estNext');
    await expect(pos(page)).toHaveText('5/6');
    const now = page.locator('#estShow [aria-current="step"]'), car = page.locator('#estShow .car');
    const n = d.circuits[0].legs.length, seen = new Set();
    await expect(now).toContainText('HQ');
    for (let k = 1; k <= n; k++) {
      seen.add(await car.getAttribute('style'));
      await page.click('#estNext');
      await expect(now).toContainText(k < n ? d.circuits[0].legs[k - 1].to : 'กลับสำนักงาน');
      await expect(pos(page)).toHaveText('5/6');
    }
    expect(seen.size).toBe(n);
    await page.click('#estPrev'); await expect(now).toContainText(d.circuits[0].legs[n - 2].to);
    await page.click('#estShow [data-walk="1"]'); // วงที่สอง เริ่มจากสำนักงานใหม่
    await expect(now).toContainText('HQ'); await expect(page.locator('#estShow [data-walk="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#estShow [data-step="2"]'); await expect(now).toContainText(d.circuits[1].legs[1].to);
    await page.click('#estNext'); await page.click('#estNext');
    await expect(pos(page)).toHaveText('6/6'); await expect(page.locator('#estNext')).toBeDisabled();
    const rows = page.locator('#estShow .es-bars li'); await expect(rows).toHaveCount(4);
    const x = C.price(d, C.price(d).exVat * 0.9);
    await expect(rows.nth(2)).toContainText((x.margin * 100).toFixed(1) + '%');
    await page.click('#estPrev'); await expect(now).toContainText('กลับสำนักงาน'); // กลับมาที่ค้างไว้
  });

  test('นำเสนอ: ปิดบางหน้าได้ เหลืออย่างน้อย 1 · งานอื่นเริ่มครบใหม่ · ข้อมูลจากเครื่องอื่นมาไม่ทำให้แผนที่ค้าง · ย้อนกลับ = ปิด', async ({ page }) => {
    await openEst(page, 'base'); await pick(page, 'a.xlsx'); await page.click('#estPresent');
    await page.click('#estPages');
    const box = page.locator('#estPick input'); await expect(box).toHaveCount(6);
    await box.nth(0).uncheck(); await expect(pos(page)).toHaveText('1/5'); await expect(title(page)).toHaveText('ดูแล 5 แห่ง');
    for (let i = 1; i < 5; i++) await box.nth(i).uncheck();
    await expect(pos(page)).toHaveText('1/1'); await expect(box.nth(5)).toBeDisabled();
    await box.nth(1).check(); await expect(pos(page)).toHaveText('2/2');
    await page.click('#estPrev'); await page.click('#estPages'); await expect(page.locator('#estPick')).toBeHidden();
    await page.evaluate(() => TanotData.readIdb('tanot-est', 'jobs').then(() => OME_LANG.set(OME_LANG.get()))); // วาดแดชบอร์ดข้างหลังใหม่
    await page.setViewportSize({ width: 900, height: 600 });
    await expect.poll(() => page.evaluate(() => { const e = document.querySelector('#estShow .es-map'), s = e.querySelector('svg'), b = s.viewBox.baseVal; return Math.abs(b.width / b.height - e.clientWidth / e.clientHeight) < 0.01; })).toBe(true);
    await page.goBack(); await expect(page.locator('#estShow')).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
    await pick(page, 'b.xlsx', 'two'); await page.click('#estPresent'); await expect(pos(page)).toHaveText('1/6');
  });

  test('นำเสนอ: ไม่มีเส้นทาง / ไม่มีราคา = ไม่มีหน้านั้น · อังกฤษไม่มีข้อความไทย', async ({ page }) => {
    await openEst(page, 'base', { lang: 'en' });
    const go = async (f) => { await page.evaluate((q) => { const d = JSON.parse(window.__base = window.__base || window.__dash); if (q === 'route') { d.circuits = []; } if (q === 'price') d.job.valueVat = 0; d.job.name = 'Job'; d.places.forEach((p, i) => { p.name = 'P' + i; }); window.__dash = JSON.stringify(d); }, f); await pick(page, f + '.xlsx', f); await page.click('#estPresent'); };
    await go('route'); await expect(pos(page)).toHaveText('1/4'); await expect(page.locator('#estShow .es-map')).toHaveCount(0);
    await page.keyboard.press('Escape'); await page.click('#estBack');
    await go('price'); await expect(pos(page)).toHaveText('1/4');
    for (let i = 0; i < 3; i++) { await page.click('#estNext'); expect(await page.locator('#estShow').innerText()).not.toMatch(/[\u0e00-\u0e7f]/); }
  });

  test('กดกลับ/เปิดงาน: หน้าเปลี่ยนทันที ไม่ค้างงานเดิมระหว่างรอ hashchange', async ({ page }) => {
    await openEst(page, 'base');
    await pick(page, 'a.xlsx');
    await expect(page.locator('#dash')).toBeVisible();
    const now = (sel) => page.evaluate((q) => { document.querySelector(q).click(); return [document.getElementById('dash').hidden, !!EstView.current()]; }, sel);
    expect(await now('#estBack')).toEqual([true, false]);
    expect(await now('[data-open]')).toEqual([false, true]);
    await page.goBack(); // ปุ่มย้อนกลับของเบราว์เซอร์ยังทำงาน
    await expect(page.locator('#dash')).toBeHidden();
  });

  test('สถานะงาน: ตั้งในงาน → ป้ายในรายการ + อัตราได้งานคิดเฉพาะงานที่รู้ผล · รีเฟรช/เลือกไฟล์เดิมซ้ำแล้วไม่หาย', async ({ page }) => {
    await openEst(page, 'base');
    const add = async (n, st) => { await pick(page, n + '.xlsx', n); await expect(page.locator('#dash')).toBeVisible(); await expect(page.locator('#estStatusSel')).toHaveValue('draft'); if (st) { await page.selectOption('#estStatusSel', st); await expect.poll(async () => (await jobs(page)).some((j) => j.fileName === n + '.xlsx' && j.status === st)).toBe(true); } await page.click('#estBack'); };
    await add('a'); await add('b', 'sent');
    await expect(page.locator('#jobList .pill')).toHaveCount(1); // ร่างไม่มีป้าย
    await expect(page.locator('#jobWins')).toBeHidden();
    await add('c', 'won'); await add('d', 'lost'); await add('e', 'lost');
    await expect(page.locator('#jobWins')).toHaveText('ได้งาน 33% จาก 3 งานที่รู้ผล');
    await page.reload({ waitUntil: 'load' }); await ready(page);
    await expect(page.locator('#jobList .pill.ok')).toHaveText('ได้งาน');
    await pick(page, 'again.xlsx', 'c');
    await expect(page.locator('#estStatusSel')).toHaveValue('won');
    expect(await jobs(page)).toHaveLength(5);
  });

  test('ผลจริง: กรอกได้เมื่อได้งาน · เกินประเมินเป็นแดง · กด Tab ต่อช่องได้ · รีเฟรช/เลือกไฟล์เดิม/เปลี่ยนสถานะแล้วไม่หาย', async ({ page }) => {
    const errors = await openEst(page, 'base'), p = C.price(py('base').dash), est = Object.fromEntries(p.groups.map((g) => [g.key, Math.round(g.amount)])), n = (v) => v.toLocaleString('en-US');
    await pick(page, 'a.xlsx'); await page.click('[data-sec="cost"]');
    await expect(page.locator('#estReal')).toHaveCount(0);
    await page.selectOption('#estStatusSel', 'won');
    const box = (k) => page.locator(`#estReal [data-real="${k}"] input`), gap = (k) => page.locator(`#estReal [data-real="${k}"] .d`), saved = async () => (await jobs(page))[0].actual;
    await box('labor').fill(n(est.labor + 170000)); await page.keyboard.press('Tab');
    await expect(gap('labor')).toHaveText('+170,000'); await expect(gap('labor')).toHaveClass(/bad/);
    await expect(gap('cost')).toHaveText('–');
    expect(await page.evaluate(() => document.activeElement.closest('[data-real]').dataset.real)).not.toBe('labor');
    for (const k of ['outsource', 'materials', 'running']) { await box(k).fill(String(est[k] - 10000)); await box(k).blur(); }
    await expect(gap('cost')).toHaveText('+140,000'); await expect(gap('profit')).toHaveText('−140,000'); await expect(gap('profit')).toHaveClass(/bad/);
    await box('labor').fill('ห้าล้าน'); await box('labor').blur();
    await expect(box('labor')).toHaveValue(n(est.labor + 170000)); // ไม่ใช่ตัวเลข = คืนค่าเดิม
    await expect.poll(saved).toEqual({ labor: est.labor + 170000, outsource: est.outsource - 10000, materials: est.materials - 10000, running: est.running - 10000 });
    await page.click('[data-sec="over"]'); await expect(page.locator('[data-kpi="cost"] .bad')).toContainText('จริง');
    await page.selectOption('#estStatusSel', 'lost'); await expect(page.locator('[data-kpi="cost"] .bad')).toHaveCount(0);
    await page.selectOption('#estStatusSel', 'won');
    await page.reload({ waitUntil: 'load' }); await ready(page); await pick(page, 'again.xlsx', 'a.xlsx');
    await page.click('[data-sec="cost"]'); await expect(box('labor')).toHaveValue(n(est.labor + 170000));
    await box('labor').fill(''); await box('labor').blur(); await expect(gap('cost')).toHaveText('–');
    expect(Object.keys(await saved())).not.toContain('labor');
    expect(benign(errors)).toEqual([]);
  });

  test('เทียบ 2 งาน: คู่เริ่มต้น = 2 รุ่นของงานชื่อเดียวกัน · เฉพาะที่ต่าง · เลือกซ้ำ = สลับ · รีเฟรชแล้วคู่เดิม · งานถูกลบ = กลับหน้ารวม', async ({ page }) => {
    const errors = await openEst(page, 'base');
    const add = async (f, fn) => { await page.evaluate(fn); await pick(page, f, f); await expect(page.locator('#dash')).toBeVisible(); await page.click('#estBack'); };
    await add('v1.xlsx', () => {}); await expect(page.locator('#estVs')).toBeHidden();
    await add('other.xlsx', () => { window.__first = window.__dash; const q = JSON.parse(window.__dash); q.job.name = 'งานอื่น'; window.__dash = JSON.stringify(q); });
    await add('v2.xlsx', () => { const q = JSON.parse(window.__first), l = q.cost.groups.find((g) => g.key === 'labor').lines.find((x) => x.key === 'technician'); l.count += 2; l.amount += 100000; window.__dash = JSON.stringify(q); });
    const id = Object.fromEntries((await jobs(page)).map((j) => [j.fileName, j.id]));
    await page.click('#estVs');
    await expect(page.locator('#home')).toBeHidden();
    await expect(page.locator('#vsA')).toHaveValue(id['v1.xlsx']); await expect(page.locator('#vsB')).toHaveValue(id['v2.xlsx']);
    await expect(page.locator('#vsOut [data-vs]')).toHaveCount(5); // ต้นทุน กำไร กำไร% ค่าแรง ช่าง
    await expect(page.locator('[data-vs="technician"] small')).toContainText('→'); await expect(page.locator('[data-vs="technician"] td').last()).toHaveText('+100,000');
    await expect(page.locator('[data-vs="profit"] .bad')).toHaveText('−100,000');
    await page.selectOption('#vsA', id['v2.xlsx']); // ซ้ำกับงาน 2 → สลับ
    await expect(page.locator('#vsB')).toHaveValue(id['v1.xlsx']); await expect(page.locator('[data-vs="profit"] .good')).toHaveText('+100,000');
    await page.selectOption('#vsA', id['other.xlsx']); await expect(page.locator('#vsOut .empty')).toBeVisible();
    await page.reload({ waitUntil: 'load' }); await ready(page);
    await expect(page.locator('#vsA')).toHaveValue(id['other.xlsx']); await expect(page.locator('#vsB')).toHaveValue(id['v1.xlsx']);
    await page.click('#vsBack'); await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#estVsBox')).toBeHidden();
    await page.evaluate((a) => { location.hash = '#vs=' + a + ',gone'; }, id['v1.xlsx']);
    await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#estVsBox')).toBeHidden();
    expect(benign(errors)).toEqual([]);
  });

  test('กำไรขั้นต่ำ: ต่ำกว่าเกณฑ์เตือนในรายการ ภาพรวม และตอนลองราคา · ไม่บล็อก Excel · ล้างค่าแล้วหาย', async ({ page }) => {
    await openEst(page, 'base'); // กำไร 30.3%
    await pick(page, 'a.xlsx');
    await expect(page.locator('#rdView .low')).toHaveCount(0);
    await page.click('#estBack');
    const set = async (v) => { await page.fill('#estMin', v); await page.locator('#estMin').blur(); };
    await set('35');
    await expect(page.locator('#jobList b.low')).toContainText('30.3%');
    await page.click('#jobList [data-open]');
    await expect(page.locator('[data-kpi="profit"] .low')).toHaveText('ต่ำกว่าขั้นต่ำ 35%');
    await page.click('#estTry');
    await expect(page.locator('#tryOut p.low')).toHaveCount(0); // ราคาเดิม = ภาพรวมเตือนอยู่แล้ว ไม่พูดซ้ำ
    await page.click('[data-m="0.2"]');
    await expect(page.locator('#tryOut p.low')).toHaveText('ต่ำกว่าขั้นต่ำ 35%');
    await page.click('[data-m="0.35"]'); // ปุ่มเป้าหมายใช้เกณฑ์ที่ตั้ง และแถบเลื่อนไปถึง
    await expect(page.locator('#tryOut .low')).toHaveCount(0);
    const want = C.priceFor(py('base').dash, 0.35);
    await expect(page.locator('#tryPrice')).toHaveText(want.toLocaleString('en-US'));
    expect(+(await page.inputValue('#tryRange'))).toBe(want);
    await Promise.all([page.waitForEvent('download'), excel(page)]);
    await page.click('#estBack');
    await set('');
    await expect(page.locator('#jobList .low')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tanot:est:min'))).toBeNull();
  });

  test('พื้นที่: จุดอย่างเดียว → เลือกวงมีเส้นเวลา · กดสถานีบนเส้นเวลา/แผนที่ได้ผลเดียวกัน · กลางวัน/กลางคืน · ไม่ขอข้อมูลจากนอกเว็บ', async ({ page }) => {
    const errors = await openEst(page, 'base'), d = py('base').dash, out = [];
    await pick(page, 'a.xlsx');
    page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) out.push(r.url()); });
    const map = page.locator('#estMap'), loop = page.locator('[data-loop]'), stop = page.locator('.es-ride button[data-place]'), box = page.locator('#estPlace');
    await expect(map.locator('.pt')).toHaveCount(4);
    await expect(map.locator('.pv')).toHaveCount(77);
    await expect(map.locator('.rt, .pt text')).toHaveCount(0);
    await page.click('[data-sec="area"]');
    await expect(map.locator('.pt')).toHaveCount(4);
    await expect(map.locator('.rt, .pt text')).toHaveCount(0);
    await expect(page.locator('.es-ride, #estPlace')).toHaveCount(0);

    const n = d.circuits[1]; // N
    await loop.nth(1).click();
    await expect(loop.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(loop.nth(1)).toBeFocused();
    await expect(map.locator('.rt')).toHaveCount(1);
    await expect(map.locator('.pt text')).toHaveText(['1', '2']);
    await expect(map.locator('.pt.dim')).toHaveCount(2);
    await expect(stop.locator('b')).toHaveText(['A1', 'A2']);
    const mins = (s) => ['ออกรถ', ...C.trip(d, n, s).at.map((v) => Math.round(v) + ' นาที')];
    await expect(page.locator('.es-ride li small')).toHaveText(mins('day'));
    const work = async (s) => { const t = C.trip(d, n, s); await expect(page.locator('.es-shift')).toContainText(`ขับรถ ${t.drive} ชม.`); await expect(page.locator('.es-shift b')).toHaveText(`${t.work} จาก ${t.shift} ชม.`); };
    await work('day');
    await page.click('[data-shift="night"]');
    await expect(page.locator('[data-shift="night"]')).toBeFocused();
    await expect(page.locator('.es-ride li small')).toHaveText(mins('night'));
    await work('night');

    await stop.first().focus();
    await page.keyboard.press('Enter');
    await expect(stop.first()).toHaveAttribute('aria-expanded', 'true');
    await expect(box).toHaveCount(1);
    await expect(stop.first()).toBeFocused();
    // แผนที่วาดใหม่ทันทีหลังเปลี่ยนวง/จุด: หมุดที่หาเจออาจเพิ่งถูกแทน และ force ไม่รอให้ — กดไม่ติดเท่านั้นที่กดใหม่
    const pin = (l) => expect(() => l.click({ force: true, timeout: 1000 })).toPass({ timeout: 5000 });
    await pin(map.locator('.pt text').nth(1).locator('..'));
    const a2 = d.places.find((q) => q.name === 'A2');
    await expect(box.locator('dd:not(.s)')).toHaveText(['15 กม.', `${Math.round(a2.day + a2.night).toLocaleString('en-US')} ชม./ปี`]);
    await expect(box.locator('dd.s')).toHaveCount(4);
    await expect(stop.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(map.locator('.pt.on text')).toHaveText('2');
    await stop.nth(1).click(); // กดซ้ำ = เอาออก
    await expect(box).toHaveCount(0);
    await pin(map.locator('.pt.dim').first()); // จุดของวงอื่น = สลับไปวงนั้น
    await expect(loop.nth(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(box).toHaveCount(1);
    await loop.nth(0).click(); // กดซ้ำ = เหลือแต่จุด
    await expect(page.locator('.es-ride, #estPlace')).toHaveCount(0);
    await expect(page.locator('.es-off b')).toHaveText(['Wayside X']);
    await page.locator('.es-off button').click();
    await expect(box.locator('dd:not(.s)')).toHaveCount(0);
    await expect(box.locator('dd.s')).not.toHaveCount(0);

    await page.click('[data-sub="go"]');
    const t = C.travel(d), f = (v) => Math.round(v).toLocaleString('en-US');
    for (const [k, v] of [['out', t.rounds], ['dist', t.km], ['road', t.hours], ['budget', 300000]]) await expect(page.locator(`[data-kpi="${k}"] b`)).toContainText(f(v));
    await expect(page.locator('.es-heat tbody tr').last().locator('td').last()).toHaveText(f(t.rounds));
    await page.click('[data-sec="over"]'); // จากภาพรวม กดวงหรือจุด = ไปหมวดพื้นที่พร้อมเลือกให้
    await loop.nth(1).click();
    await expect(page.locator('[data-sec="area"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(stop).toHaveCount(2);
    expect(out).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('งานที่ประเมินก่อนมีความยาวกะ: มีเส้นเวลา ไม่มีแถบหนึ่งกะ', async ({ page }) => {
    const errors = await openEst(page, 'base');
    await page.evaluate(() => { const o = JSON.parse(window.__dash); delete o.shift; window.__dash = JSON.stringify(o); });
    await pick(page, 'a.xlsx');
    await page.locator('[data-loop]').first().click();
    await expect(page.locator('.es-ride li')).toHaveCount(4);
    await expect(page.locator('.es-shift u')).toHaveCount(0);
    await expect(page.locator('.es-shift b')).toContainText('ชม.');
    expect(errors).toEqual([]);
  });

  test('ไม่มีเส้นทางใน ROUTE = ไม่มีหมวดพื้นที่และแผนที่ · โหลดเส้นขอบไม่ได้ = หมุดยังอยู่', async ({ page }) => {
    await openEst(page, 'noroute');
    await pick(page, 'a.xlsx');
    await expect(page.locator('[data-sec="over"]')).toBeVisible();
    await expect(page.locator('[data-sec="area"]')).toHaveCount(0);
    await expect(page.locator('#estMap')).toHaveCount(0);
    await page.route('**/thai-provinces.js', (r) => r.abort());
    await page.click('#estBack');
    await page.evaluate((j) => { window.__dash = j; }, JSON.stringify(py('base').dash));
    await pick(page, 'b.xlsx', 'b');
    await expect(page.locator('#estMap .pt')).toHaveCount(4);
    await expect(page.locator('#estMap .pv')).toHaveCount(0);
  });

  test('ลบงาน: ต้องยืนยัน แล้วหายทั้งผลสรุปและไฟล์', async ({ page }) => {
    await openEst(page, 'base');
    await pick(page, 'a.xlsx');
    await page.click('#estBack');
    await page.click('#jobList [data-del]');
    await page.locator('dialog.dialog[open] .btn:not(.danger)').click();
    await expect(page.locator('#jobList .es-job')).toHaveCount(1);
    await page.click('#jobList [data-del]');
    await page.locator('dialog.dialog[open] .btn.danger').click();
    await expect(page.locator('#jobCard')).toBeHidden();
    expect(await jobs(page)).toEqual([]);
    expect(await page.evaluate(() => TanotData.readIdb('tanot-est', 'files').then((a) => (a || []).length))).toBe(0);
  });

  test('อังกฤษ: ไม่มีข้อความไทยนอกข้อมูลผู้ใช้ · สลับภาษาแล้วเปลี่ยนทันที', async ({ page }) => {
    await openEst(page, 'headcount', { lang: 'en' });
    await pick(page, 'a.xlsx');
    await page.click('#estTry');
    const thai = () => page.evaluate(() => { const out = [], w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (/[\u0E00-\u0E7F]/.test(w.currentNode.data) && !e.closest('[data-i18n-skip]') && e.getClientRects().length) out.push(w.currentNode.data.trim()); } return out; });
    for (const s of ['over', 'cost', 'pm', 'area', 'team']) { await page.click(`[data-sec="${s}"]`); expect(await thai()).toEqual([]); }
    await page.evaluate(() => OME_LANG.set('th'));
    await expect(page.locator('[data-sec="team"]')).toHaveText('ทีมงาน');
    await page.evaluate(() => OME_LANG.set('en'));
    await page.click('#estBack');
    expect(await thai()).toEqual([]);
  });
});

test.describe('ซิงก์ 2 เครื่อง', () => {
  test('งานประเมินมาถึงเครื่องอื่น ไฟล์ต้นฉบับไม่ถูกส่ง · ลบแล้วหายทั้งสองเครื่อง', async ({ browser, request }) => {
    await request.get(SRV + '/__reset');
    const sync = (p) => p.evaluate(() => TanotData.syncNow().then((s) => s.state));
    const A = await (await browser.newContext()).newPage(), B = await (await browser.newContext()).newPage();
    await openEst(A, 'base', { base: SRV, sync: true });
    await pick(A, 'secret-name.xlsx', 'raw-bytes-of-file');
    await expect(A.locator('#dash')).toBeVisible();
    await A.selectOption('#estStatusSel', 'sent');
    await expect.poll(async () => (await jobs(A))[0].status).toBe('sent');
    await A.evaluate(() => localStorage.setItem('tanot:est:min', '40'));
    await sync(A);
    await openEst(B, 'base', { base: SRV, sync: true });
    await sync(B);
    await expect(B.locator('#jobList .es-job')).toHaveCount(1); // วาดเองเมื่อข้อมูลมาถึง
    await expect(B.locator('#jobList .pill')).toHaveText('ยื่นแล้ว');
    await expect(B.locator('#estMin')).toHaveValue('40');
    await expect(B.locator('#jobList b.low')).toHaveCount(1);
    expect(await B.evaluate(() => TanotData.readIdb('tanot-est', 'files').then((a) => (a || []).length))).toBe(0);
    await B.click('#jobList .es-job [data-open]');
    await expect(B.locator('[data-kpi="profit"] b')).toContainText('3.03');
    await A.click('#estBack');
    await A.click('#jobList [data-del]');
    await A.locator('dialog.dialog[open] .btn.danger').click();
    await expect(A.locator('#jobCard')).toBeHidden();
    await sync(A); await B.click('#estBack'); await sync(B);
    await expect(B.locator('#jobCard')).toBeHidden();
    await A.context().close(); await B.context().close();
  });
});
