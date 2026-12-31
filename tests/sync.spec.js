// Phase 1 — ซิงก์ข้าม 2 เครื่อง (Playwright 2 context = 2 เบราว์เซอร์แยก storage) ผ่าน functions/api/sync.js ตัวจริงบน SQLite
const { test, expect } = require('@playwright/test');
const { prepare, menuPages } = require('./helpers');

const SYNC = 'http://localhost:8124';
test.describe.configure({ mode: 'serial' });
test.use({ baseURL: SYNC });

async function device(browser, { seed, idb } = {}) {
  const ctx = await browser.newContext();
  await ctx.addInitScript(({ seed }) => {
    window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
    window.TANOT_NO_RELOAD_BAR = true;
    try {
      if (seed && !sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
      }
    } catch (e) { /* iframe sandbox (coding.html) ไม่มี storage */ }
  }, { seed });
  const page = await ctx.newPage();
  const errors = await prepare(page);
  await page.goto('/credits.html');
  if (idb) await page.evaluate(seedIdb, idb);
  return { ctx, page, errors };
}

// ใส่ข้อมูลลง IndexedDB ของ bar-prep แบบเดียวกับที่ classroom-law.js สร้าง
function seedIdb(notes) {
  return new Promise((res, rej) => {
    const r = indexedDB.open('tanot-barprep', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('notes', { keyPath: 'id' });
    r.onsuccess = () => {
      const tx = r.result.transaction('notes', 'readwrite');
      notes.forEach((n) => tx.objectStore('notes').put(n));
      tx.oncomplete = () => { r.result.close(); res(); };
      tx.onerror = () => rej(tx.error);
    };
  });
}
function readIdb() {
  return new Promise((res) => {
    const r = indexedDB.open('tanot-barprep');
    r.onsuccess = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('notes')) { d.close(); res([]); return; }
      const q = d.transaction('notes').objectStore('notes').getAll();
      q.onsuccess = () => { d.close(); res(q.result.sort((a, b) => (a.id > b.id ? 1 : -1))); };
    };
  });
}
const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => ({ state: s.state, err: s.lastError, pending: s.pending })));
const get = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
const set = (p, k, v) => p.evaluate(([k, v]) => localStorage.setItem(k, v), [k, v]);
const addRecord = (p, rec) => p.evaluate((rec) => {
  const a = JSON.parse(localStorage.getItem('budget:records') || '[]'); a.push(rec);
  localStorage.setItem('budget:records', JSON.stringify(a));
}, rec);

test.beforeEach(async ({ request }) => { await request.get(SYNC + '/__reset'); await request.get(SYNC + '/__offline?v=0'); });

test('เครื่อง A แก้ → เครื่อง B เห็น (blob / list / map / IndexedDB) และค่าเฉพาะเครื่องไม่ขึ้นเซิร์ฟเวอร์', async ({ browser, request }) => {
  const A = await device(browser, {
    seed: {
      'lang-practice:xp': '120',
      'budget:records': JSON.stringify([{ id: 'r1', amt: 50, cat: 'cat-rice' }, { id: 'r2', amt: 20 }]),
      'lang-practice:srs': JSON.stringify({ hello: { due: 1 }, world: { due: 2 } }),
      'tanot:market:live-config:v1': JSON.stringify({ apiKey: 'SECRET-LOCAL' }),
      'ome:theme': 'dark',
      'tanot:invest:cache:us:AAPL': '{"p":1}',
    },
    idb: [{ id: 'n1', title: 'มาตรา 1', body: 'x' }, { id: 'n2', title: 'มาตรา 2', body: 'y' }],
  });
  expect((await sync(A.page)).state).toBe('ok');
  const dump = await (await request.get(SYNC + '/__dump')).json();
  const nss = dump.map((d) => d.ns + '|' + d.id);
  expect(nss).toContain('ls|lang-practice:xp');
  expect(nss).toContain('ll:budget:records|r1');
  expect(nss).toContain('lm:lang-practice:srs|hello');
  expect(nss).toContain('idb:tanot-barprep/notes|"n1"');
  expect(JSON.stringify(dump)).not.toContain('SECRET-LOCAL');
  expect(nss.some((n) => n.includes('ome:') || n.includes('cache'))).toBe(false);

  const B = await device(browser);
  expect((await sync(B.page)).state).toBe('ok');
  expect(await get(B.page, 'lang-practice:xp')).toBe('120');
  expect(JSON.parse(await get(B.page, 'budget:records')).map((r) => r.id)).toEqual(['r1', 'r2']);
  expect(JSON.parse(await get(B.page, 'lang-practice:srs'))).toEqual({ hello: { due: 1 }, world: { due: 2 } });
  expect(await get(B.page, 'tanot:market:live-config:v1')).toBeNull();
  expect((await B.page.evaluate(readIdb)).map((n) => n.title)).toEqual(['มาตรา 1', 'มาตรา 2']);
  expect([...A.errors, ...B.errors]).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});

test('คำอ่านของฉัน (tanot:tts:lexicon) ซิงก์ข้ามเครื่อง · เครื่อง B เปิดหน้า text-to-speech เห็นช่องคำอ่าน · ตัวเลือก/ธงล้ม WebGPU ของเสียงพูดอยู่เฉพาะเครื่อง', async ({ browser, request }) => {
  const text = 'Origin Blood = ออริจิน บลัด\nอสุรา = อะสุรา';
  const A = await device(browser, { seed: { 'tanot:tts:lexicon': JSON.stringify({ v: 1, text }), 'tanot:tts:opts': JSON.stringify({ skipParen: false, split: true, gpu: false }), 'tanot:tts:gpubad': '1700000000000' } });
  expect((await sync(A.page)).state).toBe('ok');
  const dump = await (await request.get(SYNC + '/__dump')).json();
  expect(dump.some((d) => /tanot:tts:lexicon/.test(d.ns + '|' + d.id))).toBe(true);
  expect(dump.some((d) => /tanot:tts:(opts|gpubad)/.test(d.ns + '|' + d.id))).toBe(false); // opts = local, gpubad = cache → ไม่ขึ้นเซิร์ฟเวอร์
  const B = await device(browser);
  expect((await sync(B.page)).state).toBe('ok');
  expect(JSON.parse(await get(B.page, 'tanot:tts:lexicon'))).toEqual({ v: 1, text });
  expect(await get(B.page, 'tanot:tts:opts')).toBeNull();
  expect(await get(B.page, 'tanot:tts:gpubad')).toBeNull();
  await B.page.goto('/text-to-speech.html#read');
  await B.page.evaluate(() => { document.getElementById('moreBox').open = true; }); // คำอ่านของฉันอยู่ในส่วนพับ "ตัวเลือกเพิ่มเติม"
  await B.page.click('#lexBox > summary');
  await expect(B.page.locator('#lexText')).toHaveValue(text);
  await expect(B.page.locator('#lexStatus')).toContainText('2');
  // แก้ที่เครื่อง B → เครื่อง A รับ (blob แก้ทีหลังชนะ)
  await B.page.fill('#lexText', text + '\nGOD = ก็อดเจ้า');
  await B.page.locator('#lexText').blur();
  await expect.poll(async () => JSON.parse(await get(B.page, 'tanot:tts:lexicon')).text).toContain('GOD = ก็อดเจ้า');
  expect((await sync(B.page)).state).toBe('ok');
  expect((await sync(A.page)).state).toBe('ok');
  expect(JSON.parse(await get(A.page, 'tanot:tts:lexicon')).text).toBe(text + '\nGOD = ก็อดเจ้า');
  await A.ctx.close(); await B.ctx.close();
});

test('เพิ่มรายการพร้อมกัน 2 เครื่องไม่ทับกัน + ลบแล้วลบตาม + blob แก้ทีหลังชนะ', async ({ browser }) => {
  const A = await device(browser, { seed: { 'budget:records': JSON.stringify([{ id: 'r0', amt: 1 }]) } });
  await sync(A.page);
  const B = await device(browser);
  await sync(B.page);
  await addRecord(A.page, { id: 'ra', amt: 10 });
  await addRecord(B.page, { id: 'rb', amt: 20 });
  await sync(A.page); await sync(B.page); await sync(A.page);
  const ids = async (p) => JSON.parse(await get(p, 'budget:records')).map((r) => r.id).sort();
  expect(await ids(A.page)).toEqual(['r0', 'ra', 'rb']);
  expect(await ids(B.page)).toEqual(['r0', 'ra', 'rb']);

  await A.page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem('budget:records')).filter((r) => r.id !== 'r0');
    localStorage.setItem('budget:records', JSON.stringify(a));
  });
  await sync(A.page); await sync(B.page);
  expect(await ids(B.page)).toEqual(['ra', 'rb']);

  await set(A.page, 'tanot:music:xp', '10');
  await sync(A.page); await sync(B.page);
  await B.page.waitForTimeout(5);
  await set(B.page, 'tanot:music:xp', '20');
  await sync(B.page); await sync(A.page);
  expect(await get(A.page, 'tanot:music:xp')).toBe('20');
  expect([...A.errors, ...B.errors]).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});

test('กรมธรรม์ประกัน: 2 เครื่องเพิ่มพร้อมกันไม่ทับกัน (list) · สรุปเบี้ยลดหย่อนซิงก์เป็นก้อน · ไฟล์อ้างอิงติดไปกับกรมธรรม์', async ({ browser, request }) => {
  const A = await device(browser);
  const B = await device(browser);
  const addPolicy = (p, rec) => p.evaluate((rec) => {
    const a = JSON.parse(localStorage.getItem('tanot:insurance:policies') || '[]'); a.push(rec);
    localStorage.setItem('tanot:insurance:policies', JSON.stringify(a));
  }, rec);
  await addPolicy(A.page, { id: 'pa', type: 'life', insurer: 'A', premium: 1, freq: 'year', files: [{ id: 'f1', name: 'a.pdf', size: 3, mime: 'application/pdf' }] });
  await addPolicy(B.page, { id: 'pb', type: 'car', insurer: 'B', premium: 2, freq: 'year', files: [] });
  await set(A.page, 'tanot:insurance:taxsummary', JSON.stringify({ v: 1, updatedAt: 1, years: {} }));
  await sync(A.page); await sync(B.page); await sync(A.page);
  const read = async (p) => JSON.parse(await get(p, 'tanot:insurance:policies')).sort((x, y) => (x.id > y.id ? 1 : -1));
  expect((await read(A.page)).map((x) => x.id)).toEqual(['pa', 'pb']);
  const onB = await read(B.page);
  expect(onB.map((x) => x.id)).toEqual(['pa', 'pb']);
  expect(onB[0].files[0]).toMatchObject({ id: 'f1', name: 'a.pdf' });
  expect(await get(B.page, 'tanot:insurance:taxsummary')).toContain('"v":1');
  // ลบจากเครื่อง B → เครื่อง A ลบตาม
  await B.page.evaluate(() => localStorage.setItem('tanot:insurance:policies', JSON.stringify(JSON.parse(localStorage.getItem('tanot:insurance:policies')).filter((p) => p.id !== 'pa'))));
  await sync(B.page); await sync(A.page);
  expect((await read(A.page)).map((x) => x.id)).toEqual(['pb']);
  expect([...A.errors, ...B.errors]).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});

test('ขายหมดแล้วซิงก์แล้วยกเลิก: ล็อตเดิม (ts เดิม) กลับมาทั้งสองเครื่อง แถวขายหายทั้งสองเครื่อง ซิงก์ซ้ำไม่ย้อนกลับ', async ({ browser }) => {
  const HOLD = JSON.stringify([{ qty: 0.05, cost: 60000, ts: 1756700000000, extra: 'keep' }, { qty: 0.1, cost: 54000, ts: 1756800000000 }]), K = 'tanot:invest:btc', J = 'tanot:invest:btcjournal';
  const A = await device(browser, { seed: { [K]: HOLD } }), B = await device(browser);
  await sync(A.page); await sync(B.page); expect(JSON.parse(await get(B.page, K))).toEqual(JSON.parse(HOLD));
  await A.page.goto('/invest-bitcoin.html'); await A.page.click('#btcSell'); await A.page.click('[data-all]'); await A.page.fill('#sellPrice', '70000'); await A.page.click('#sellSave');
  await expect(A.page.locator('.toast-act')).toBeVisible();
  expect((await sync(A.page)).state).toBe('ok'); await sync(B.page);
  expect(JSON.parse(await get(B.page, K))).toEqual([]); expect(JSON.parse(await get(B.page, J)).length).toBe(1);
  await A.page.click('.toast-act'); expect([await get(A.page, K), await get(A.page, J)]).toEqual([HOLD, null]);
  for (let i = 0; i < 2; i++) {
    expect((await sync(A.page)).pending).toBe(0); await sync(B.page);
    expect(JSON.parse(await get(B.page, K)).sort((x, y) => x.ts - y.ts)).toEqual(JSON.parse(HOLD)); expect(JSON.parse(await get(B.page, J))).toEqual([]);
    expect([await get(A.page, K), await get(A.page, J)]).toEqual([HOLD, null]);
  }
  // เครื่อง B ซื้อเพิ่มและซิงก์มาถึง A หลังขาย → A ยกเลิกไม่ได้ ของใหม่ไม่ถูกทับ
  await A.page.click('#btcSell'); await A.page.click('[data-all]'); await A.page.fill('#sellPrice', '70000'); await A.page.click('#sellSave'); await sync(A.page); await sync(B.page);
  await B.page.evaluate((k) => { const x = JSON.parse(localStorage.getItem(k)); x.push({ qty: 1, cost: 5, ts: 1756900000000 }); localStorage.setItem(k, JSON.stringify(x)); }, K);
  await sync(B.page); await sync(A.page); const now = [await get(A.page, K), await get(A.page, J)]; expect(JSON.parse(now[0]).length).toBe(1);
  await A.page.click('.toast-act'); await expect(A.page.locator('.toast')).toContainText('ยกเลิกไม่ได้'); expect([await get(A.page, K), await get(A.page, J)]).toEqual(now);
  await A.ctx.close(); await B.ctx.close();
});

test('หน้าที่ถือข้อมูลเก่าในหน่วยความจำบันทึกทับ ไม่ลบรายการที่มาจากเครื่องอื่น (merge 3 ทาง)', async ({ browser }) => {
  const A = await device(browser, { seed: { 'lang-practice:srs': JSON.stringify({ a: 1 }), 'budget:records': JSON.stringify([{ id: 'r1' }]) } });
  await sync(A.page);
  const B = await device(browser);
  await sync(B.page);
  // B: หน้าอ่านค่าเข้าหน่วยความจำ (เหมือน React state / ตัวแปร records ของ budget.html)
  await B.page.evaluate(() => { window.__srs = JSON.parse(localStorage.getItem('lang-practice:srs')); window.__rec = JSON.parse(localStorage.getItem('budget:records')); });
  // A เพิ่มของ แล้ว B ดึงมา (หน้า B ยังไม่รู้)
  await A.page.evaluate(() => {
    localStorage.setItem('lang-practice:srs', JSON.stringify({ a: 1, fromA: 2 }));
    localStorage.setItem('budget:records', JSON.stringify([{ id: 'r1' }, { id: 'rA' }]));
  });
  await sync(A.page); await sync(B.page);
  // B บันทึกจากหน่วยความจำเก่า + ของใหม่ของตัวเอง
  await B.page.evaluate(() => {
    window.__srs.fromB = 3; localStorage.setItem('lang-practice:srs', JSON.stringify(window.__srs));
    window.__rec.push({ id: 'rB' }); localStorage.setItem('budget:records', JSON.stringify(window.__rec));
  });
  expect(JSON.parse(await get(B.page, 'lang-practice:srs'))).toEqual({ a: 1, fromB: 3, fromA: 2 });
  await sync(B.page); await sync(A.page);
  expect(JSON.parse(await get(A.page, 'lang-practice:srs'))).toEqual({ a: 1, fromA: 2, fromB: 3 });
  expect(JSON.parse(await get(A.page, 'budget:records')).map((r) => r.id).sort()).toEqual(['r1', 'rA', 'rB']);
  await A.ctx.close(); await B.ctx.close();
});

test('IndexedDB: หน้า clear() แล้วเขียนทั้ง store จากหน่วยความจำเก่า ไม่ลบโน้ตจากเครื่องอื่น', async ({ browser }) => {
  const A = await device(browser, { idb: [{ id: 'n1', t: 'a' }] });
  await sync(A.page);
  const B = await device(browser);
  await sync(B.page);
  const notesB = await B.page.evaluate(readIdb); // หน้าอ่านเข้าหน่วยความจำ (getAll)
  await A.page.evaluate(seedIdb, [{ id: 'n2', t: 'from A' }]);
  await sync(A.page); await sync(B.page);
  // B ใช้ idbReplaceAllNotes แบบ classroom-law.js: clear + put ทุกตัวจากหน่วยความจำ (+ โน้ตใหม่ของ B)
  await B.page.evaluate((notes) => new Promise((res) => {
    const r = indexedDB.open('tanot-barprep', 1);
    r.onsuccess = () => {
      const tx = r.result.transaction('notes', 'readwrite'), os = tx.objectStore('notes');
      os.clear(); notes.concat([{ id: 'n3', t: 'from B' }]).forEach((n) => os.put(n));
      tx.oncomplete = () => setTimeout(res, 50);
    };
  }), notesB);
  expect((await B.page.evaluate(readIdb)).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  await sync(B.page); await sync(A.page);
  expect((await A.page.evaluate(readIdb)).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  await A.ctx.close(); await B.ctx.close();
});

test('ออฟไลน์ → คิวรอส่ง → กลับมาออนไลน์แล้วซิงก์ครบ', async ({ browser, request }) => {
  const A = await device(browser);
  const B = await device(browser);
  await sync(A.page); await sync(B.page);
  await request.get(SYNC + '/__offline?v=1');
  await addRecord(A.page, { id: 'off1' });
  await set(A.page, 'tanot:coding:xp', '77');
  const s = await sync(A.page);
  expect(s.state).toBe('error');
  expect(s.pending).toBeGreaterThan(0);
  // ปิดแท็บ/เปิดใหม่ระหว่างออฟไลน์ — คิวยังอยู่
  await A.page.reload();
  await request.get(SYNC + '/__offline?v=0');
  const s2 = await sync(A.page);
  expect(s2.state).toBe('ok');
  expect(s2.pending).toBe(0);
  await sync(B.page);
  expect(await get(B.page, 'tanot:coding:xp')).toBe('77');
  expect(JSON.parse(await get(B.page, 'budget:records')).map((r) => r.id)).toEqual(['off1']);
  await A.ctx.close(); await B.ctx.close();
});

test('เครื่องใหม่ที่มีค่าเดิมไม่เคยซิงก์: ค่าที่ถูกแทนเก็บใน history กู้คืนได้', async ({ browser }) => {
  const A = await device(browser, { seed: { 'tanot:typing:progress': '"A-progress"' } });
  await sync(A.page);
  const B = await device(browser, { seed: { 'tanot:typing:progress': '"B-progress"', 'tanot:cooking:xp': '5' } });
  await sync(B.page);
  expect(await get(B.page, 'tanot:typing:progress')).toBe('"A-progress"');
  const hist = await B.page.evaluate(() => window.TanotData.history());
  const h = hist.find((x) => x.key === 'tanot:typing:progress');
  expect(h && JSON.parse(h.data)).toBe('"B-progress"');
  await B.page.evaluate((n) => window.TanotData.restoreHistory(n), h.n);
  expect(await get(B.page, 'tanot:typing:progress')).toBe('"B-progress"');
  await sync(B.page); await sync(A.page);
  expect(await get(A.page, 'tanot:typing:progress')).toBe('"B-progress"');
  expect(await get(A.page, 'tanot:cooking:xp')).toBe('5'); // ค่าที่อีกฝั่งไม่มี ถูกส่งขึ้นไปตามปกติ
  await A.ctx.close(); await B.ctx.close();
});

test('storage ในเครื่องหายยกชุด (ไม่ใช่ผู้ใช้ลบ) → ไม่ส่งการลบขึ้นไป ดึงกลับมาครบ', async ({ browser, request }) => {
  const seed = {};
  for (let i = 0; i < 10; i++) seed['tanot:k' + i] = String(i);
  const A = await device(browser, { seed });
  await sync(A.page);
  await A.page.evaluate(() => { const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); ks.filter((k) => k.startsWith('tanot:k')).forEach((k) => Storage.prototype.removeItem.call(localStorage, k)); });
  // จำลองการลบที่ดักไม่ได้ (เช่นเบราว์เซอร์ล้าง) — ล้างคิวที่ removeItem ที่ถูกดักเพิ่งสร้าง แล้วโหลดหน้าใหม่
  await A.page.evaluate(() => localStorage.setItem('tanot-sync:dirty', '{}'));
  await A.page.reload();
  await sync(A.page);
  const dump = await (await request.get(SYNC + '/__dump')).json();
  expect(dump.filter((d) => d.deleted).length).toBe(0);
  expect(await get(A.page, 'tanot:k3')).toBe('3');
  await A.ctx.close();
});

test('ทุกหน้าในเมนูโหลดได้ขณะเปิดซิงก์ ไม่มี console error', async ({ browser }) => {
  test.setTimeout(240000);
  const A = await device(browser, { seed: { 'budget:records': '[]' } });
  for (const p of menuPages()) {
    await A.page.goto('/' + p, { waitUntil: 'load' });
    await A.page.waitForTimeout(150);
  }
  expect((await sync(A.page)).state).toBe('ok');
  expect(A.errors).toEqual([]);
  await A.ctx.close();
});

/* ── regression: จุดที่ข้อมูลหาย/เขียนทับกันที่เจอตอนรีวิว ── */

function replaceAllNotes(notes) {
  return new Promise((res) => {
    const r = indexedDB.open('tanot-barprep', 1);
    r.onsuccess = () => {
      const tx = r.result.transaction('notes', 'readwrite'), os = tx.objectStore('notes');
      os.clear(); notes.forEach((n) => os.put(n));
      tx.oncomplete = () => { r.result.close(); setTimeout(res, 50); };
    };
  });
}

test('หลายแท็บ: คิวรอส่งของแท็บหนึ่งไม่ถูกอีกแท็บลบทิ้ง', async ({ browser, request }) => {
  const A = await device(browser);
  await sync(A.page);
  const tab2 = await A.ctx.newPage();
  await tab2.route('**/api/sync**', (r) => r.abort()); // แท็บ 2 ถูกปิดก่อนได้ซิงก์เอง
  await tab2.goto('/credits.html');
  await set(A.page, 'tanot:music:xp', '1');
  await set(tab2, 'tanot:cooking:xp', '2');
  await sync(A.page);
  await tab2.close();
  await A.page.reload();
  expect((await sync(A.page)).state).toBe('ok');
  const ids = (await (await request.get(SYNC + '/__dump')).json()).map((d) => d.id);
  expect(ids).toContain('tanot:music:xp');
  expect(ids).toContain('tanot:cooking:xp');
  await A.ctx.close();
});

test('IndexedDB หลายแท็บ: แท็บที่ถือโน้ตเก่า clear() แล้วเขียนทับ ไม่ลบโน้ตที่อีกแท็บดึงมา', async ({ browser }) => {
  const A = await device(browser, { idb: [{ id: 'n1', t: 'a' }] });
  await sync(A.page);
  const B = await device(browser);
  await sync(B.page);
  const B2 = await B.ctx.newPage(); // หน้าโน้ตเปิดค้างอีกแท็บ
  await B2.goto('/credits.html');
  const notesB2 = await B2.evaluate(readIdb);
  await A.page.evaluate(seedIdb, [{ id: 'n2', t: 'from A' }]);
  await sync(A.page); await sync(B.page); // แท็บ 1 ของ B ดึง n2 มา
  await B2.evaluate(replaceAllNotes, notesB2.concat([{ id: 'n3', t: 'from B2' }]));
  expect((await B2.evaluate(readIdb)).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  await sync(B2); await sync(A.page);
  expect((await A.page.evaluate(readIdb)).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  await A.ctx.close(); await B.ctx.close();
});

function addReport(name) {
  return new Promise((res) => {
    const r = indexedDB.open('tanot-report-dashboard', 2);
    r.onupgradeneeded = () => { r.result.createObjectStore('current', { keyPath: 'id' }); r.result.createObjectStore('reports', { keyPath: 'id', autoIncrement: true }); };
    r.onsuccess = () => {
      const tx = r.result.transaction('reports', 'readwrite');
      tx.objectStore('reports').add({ name });
      tx.oncomplete = () => { r.result.close(); res(); };
    };
  });
}
function readReports() {
  return new Promise((res) => {
    const r = indexedDB.open('tanot-report-dashboard');
    r.onsuccess = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('reports')) { d.close(); res([]); return; }
      const q = d.transaction('reports').objectStore('reports').getAll();
      q.onsuccess = () => { d.close(); res(q.result.map((x) => x.name).sort()); };
    };
  });
}

test('คลังรายงาน (id autoIncrement): 2 เครื่องมีรายงาน id ซ้ำกัน ไม่ทับกัน', async ({ browser }) => {
  const A = await device(browser);
  await A.page.evaluate(addReport, 'report-A');
  const B = await device(browser);
  await B.page.evaluate(addReport, 'report-B');
  await sync(A.page); await sync(B.page); await sync(A.page);
  expect(await A.page.evaluate(readReports)).toContain('report-A');
  expect(await B.page.evaluate(readReports)).toContain('report-B');
  await A.ctx.close(); await B.ctx.close();
});

test('รายการที่เซิร์ฟเวอร์ไม่รับ (id ว่าง) ไม่ทำให้ทั้งรอบซิงก์ล้มตลอดไป', async ({ browser }) => {
  const A = await device(browser, { seed: { 'lang-practice:srs': JSON.stringify({ '': { due: 1 }, ok: { due: 2 } }), 'tanot:music:xp': '5' } });
  expect((await sync(A.page)).state).toBe('ok');
  const B = await device(browser);
  await sync(B.page);
  expect(await get(B.page, 'tanot:music:xp')).toBe('5');
  expect(JSON.parse(await get(B.page, 'lang-practice:srs'))).toEqual({ ok: { due: 2 } });
  expect(JSON.parse(await get(A.page, 'lang-practice:srs'))).toEqual({ '': { due: 1 }, ok: { due: 2 } });
  await A.ctx.close(); await B.ctx.close();
});

test('คีย์ซิงก์หายหมดทุกคีย์แม้มีไม่ถึง 6 คีย์ → ไม่ส่งการลบขึ้นไป', async ({ browser, request }) => {
  const A = await device(browser, { seed: { 'budget:records': JSON.stringify([{ id: 'r1' }]), 'tanot:music:xp': '3' } });
  await sync(A.page);
  await A.page.evaluate(() => ['budget:records', 'tanot:music:xp', 'budget:categories'].forEach((k) => Storage.prototype.removeItem.call(localStorage, k)));
  await A.page.evaluate(() => localStorage.setItem('tanot-sync:dirty', '{}'));
  await A.page.reload();
  await sync(A.page);
  const dump = await (await request.get(SYNC + '/__dump')).json();
  expect(dump.filter((d) => d.deleted).length).toBe(0);
  expect(await get(A.page, 'tanot:music:xp')).toBe('3');
  await A.ctx.close();
});

test('นำเข้าแบบเลือกใช้ของที่นำเข้า: ค่าเดิมใน IndexedDB ถูกเก็บลง stash ก่อนเขียนทับ', async ({ browser }) => {
  const A = await device(browser, { idb: [{ id: 'n1', t: 'ของเดิม' }] });
  const stash = await A.page.evaluate(async () => {
    const TD = window.TanotData;
    const plan = await TD.planImport({ format: 'tanot-snapshot', v: 1, at: 1, origin: 'x', ls: {}, idb: { 'tanot-barprep': { notes: [{ key: 'n1', value: { id: 'n1', t: 'นำเข้า' } }] } } });
    const i = plan.items.findIndex((it) => it.status === 'conflict');
    await TD.applyImport(plan, { [i]: 'incoming' }, 'test');
    return new Promise((res) => {
      const r = indexedDB.open('tanot-data');
      r.onsuccess = () => { const q = r.result.transaction('stash').objectStore('stash').getAll(); q.onsuccess = () => res(q.result); };
    });
  });
  expect(JSON.stringify(stash[stash.length - 1].replaced)).toContain('ของเดิม');
  await A.ctx.close();
});
