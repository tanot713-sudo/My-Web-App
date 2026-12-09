// @ts-check
// ค้นหาด่วน (palette.js + palette-calc.js): known-answer ของ calc + ค้นหนังสือ/โน้ตเรียน + คำสั่ง "ตั้งการแจ้งเตือน"
//   (ส่ง "ชุดเต็ม" ของ scope custom ไป /api/push/reminders ทุกครั้ง) + ลบที่ notifications.html
const { test, expect } = require('@playwright/test');
const path = require('path');
const { prepare } = require('./helpers');
const C = require(path.join(__dirname, '..', 'palette-calc.js'));

const NOW = Date.UTC(2026, 10, 19, 5, 0);
const HOUR = 3600000;

test.describe('palette-calc', () => {
  test('dataItems: หนังสือ + โน้ต, ข้ามแถวไม่มี id/ชื่อ, ลิงก์ถูกหน้า', () => {
    const r = C.dataItems({
      books: [{ id: 'b1', title: ' สงคราม  และสันติภาพ ', author: 'Tolstoy' }, { id: 'b2', title: '' }, { title: 'x' }],
      notes: [{ id: 'lec-1', title: 'เศรษฐศาสตร์ 1', subject: 'ECO' }]
    }, { book: 'หนังสือ', note: 'โน้ตเรียน' });
    expect(r.map((x) => x.id)).toEqual(['data:book:b1', 'data:lec:lec-1']);
    expect(r[0].label).toBe('สงคราม และสันติภาพ');
    expect(r[0].group).toBe('หนังสือ · Tolstoy');
    expect(r[0].href).toBe('books.html');
    expect(r[1].href).toBe('lecture.html#lec-1');
    expect(r[0].hay).toContain('tolstoy');
    expect(C.dataItems({}, {})).toEqual([]);
  });
  test('cleanCustom: เลยเวลาเกิน 30 วันถูกล้าง · เกิน 100 แถวเก็บแถวที่ใกล้ถึงที่สุด (แถวใหม่ไม่หาย)', () => {
    const old = Array.from({ length: 100 }, (_, i) => ({ id: 'o' + i, title: 'old' + i, at: NOW - 40 * 86400000 + i }));
    const withNew = old.concat([{ id: 'n', title: 'new', at: NOW + HOUR }]);
    expect(C.cleanCustom(withNew, NOW).map((r) => r.id)).toEqual(['n']); // ของเก่า > 30 วันถูกล้าง
    const recentPast = Array.from({ length: 100 }, (_, i) => ({ id: 'p' + i, title: 'p' + i, at: NOW - 86400000 + i })); // เลยมา 1 วัน = ยังเก็บ
    const out = C.cleanCustom(recentPast.concat([{ id: 'n', title: 'new', at: NOW + HOUR }]), NOW);
    expect(out).toHaveLength(100);
    expect(out.some((r) => r.id === 'n')).toBe(true);
    expect(C.reminders(recentPast.concat([{ id: 'n', title: 'new', at: NOW + HOUR }]), NOW).map((r) => r.id)).toEqual(['n']);
  });
  test('makeCustom: ต้องมีเรื่อง และเวลาอยู่ในอนาคต', () => {
    expect(C.makeCustom('  ', NOW + HOUR, NOW, 'a')).toEqual({ error: 'title' });
    expect(C.makeCustom('จ่ายค่าน้ำ', NOW - 1, NOW, 'a')).toEqual({ error: 'when' });
    expect(C.makeCustom('จ่ายค่าน้ำ', NaN, NOW, 'a')).toEqual({ error: 'when' });
    expect(C.makeCustom('จ่ายค่าน้ำ', NOW + HOUR, NOW, 'a').row).toEqual({ id: 'a', title: 'จ่ายค่าน้ำ', at: NOW + HOUR, createdAt: NOW });
  });
  test('reminders: ชุดเต็มเฉพาะที่ยังไม่ถึงเวลา, ไม่ซ้ำ id', () => {
    const rows = [{ id: 'a', title: 'A', at: NOW + HOUR }, { id: 'b', title: 'B', at: NOW - HOUR }, { id: 'a', title: 'dup', at: NOW + 2 * HOUR }];
    expect(C.reminders(rows, NOW)).toEqual([{ id: 'a', title: 'A', due_at: NOW + HOUR, kind: 'push', url: 'notifications.html' }]);
  });
});

async function open(page, seed) {
  const errors = await prepare(page);
  await page.addInitScript((s) => {
    window.TANOT_PUSH = { enabled: true };
    for (const k in s) localStorage.setItem(k, JSON.stringify(s[k]));
  }, seed || {});
  await page.route('**/api/push/reminders', (route) => {
    const req = route.request();
    if (req.method() === 'POST') { (global_posts(page)).push(JSON.parse(req.postData() || '{}')); return route.fulfill({ json: { ok: true } }); }
    return route.fulfill({ json: { items: [] } });
  });
  await page.goto('/index.html', { waitUntil: 'load' });
  await page.waitForSelector('nav.ome-nav');
  return errors;
}
const posts = new WeakMap();
function global_posts(page) { if (!posts.has(page)) posts.set(page, []); return posts.get(page); }

test('ค้นชื่อหนังสือ/โน้ตเรียนใน palette แล้วเปิดหน้านั้น', async ({ page }) => {
  const errors = await open(page, {
    'tanot:books:items': [{ id: 'b1', title: 'Atomic Habits', author: 'James Clear' }],
    'tanot:lecture:notes': [{ id: 'lec-x', title: 'กฎหมายแพ่ง', subject: 'LAW' }]
  });
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'atomic');
  await expect(page.locator('.ome-pal-row').first()).toContainText('Atomic Habits');
  await page.fill('.ome-pal-input', 'กฎหมายแพ่ง');
  await expect(page.locator('.ome-pal-row').first()).toContainText('กฎหมายแพ่ง');
  await page.keyboard.press('Enter');
  await page.waitForURL(/lecture\.html#lec-x/);
  expect(errors.filter((e) => !/favicon/.test(e))).toEqual([]);
});

test('ตั้งการแจ้งเตือน: เก็บคีย์ + ส่งชุดเต็ม + ตั้งซ้ำไม่ลบอันเดิม + ลบที่ notifications', async ({ page }) => {
  await open(page);
  const set = async (title) => {
    await page.keyboard.press('Control+k');
    await page.fill('.ome-pal-input', 'ตั้งการแจ้งเตือน');
    await page.keyboard.press('Enter');
    await page.locator('.ome-qa:not([hidden]) input[name=title]').fill(title);
    await page.locator('.ome-qa:not([hidden]) button[type=submit]').click();
  };
  // เวลาในอดีต = error ไม่บันทึก
  await page.keyboard.press('Control+k');
  await page.fill('.ome-pal-input', 'reminder');
  await page.keyboard.press('Enter');
  const dlg = page.locator('.ome-qa:not([hidden])');
  await dlg.locator('input[name=title]').fill('x');
  await dlg.locator('input[name=at]').fill('2000-01-01T08:00');
  await dlg.locator('button[type=submit]').click();
  await expect(dlg.locator('.ome-qa-err')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ome-qa:not([hidden])')).toHaveCount(0);

  await set('จ่ายค่าน้ำ');
  await expect.poll(() => global_posts(page).length).toBe(1);
  await set('ต่อภาษีรถ');
  await expect.poll(() => global_posts(page).length).toBe(2);
  const last = global_posts(page)[1];
  expect(last.scope).toBe('custom');
  expect(last.items.map((i) => i.title).sort()).toEqual(['จ่ายค่าน้ำ', 'ต่อภาษีรถ']);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:reminders:custom')));
  expect(stored).toHaveLength(2);

  await page.route('**/api/push/reminders', (route) => route.request().method() === 'GET'
    ? route.fulfill({ json: { items: stored.map((r) => ({ id: 'custom:' + r.id, source: 'custom', title: r.title, due_at: r.at, kind: 'push' })) } }) : route.fallback());
  await page.goto('/notifications.html', { waitUntil: 'load' });
  await page.locator('[data-del]').first().click();
  await expect.poll(() => global_posts(page).length).toBe(3);
  expect(global_posts(page)[2].items).toHaveLength(1);
});

test.describe('ซิงก์ 2 เครื่อง (scope custom ครบทั้งสองเรื่อง)', () => {
  const SRV = 'http://localhost:8145';
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });
  test('เครื่อง B ตั้งทีหลังโดยยังไม่ดึงของ A → หลังซิงก์ server มีครบทั้ง R1 และ R2', async ({ browser, request }) => {
    const mk = async () => {
      const ctx = await browser.newContext({ baseURL: SRV });
      const page = await ctx.newPage();
      await prepare(page);
      await page.addInitScript(() => { window.TANOT_PUSH = { enabled: true }; window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 }; });
      await page.goto('/index.html', { waitUntil: 'load' });
      await page.waitForSelector('nav.ome-nav');
      return page;
    };
    const A = await mk(), B = await mk();
    const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
    const set = async (p, title) => {
      await p.keyboard.press('Control+k');
      await p.fill('.ome-pal-input', 'ตั้งการแจ้งเตือน');
      await p.keyboard.press('Enter');
      await p.locator('.ome-qa:not([hidden]) input[name=title]').fill(title);
      await p.locator('.ome-qa:not([hidden]) button[type=submit]').click();
      await expect(p.locator('.ome-qa:not([hidden])')).toHaveCount(0);
    };
    const titles = async () => (await (await request.get(SRV + '/__push')).json()).reminders.filter((r) => r.source === 'custom').map((r) => r.title).sort();
    await set(A, 'R1');
    await expect.poll(titles).toEqual(['R1']);
    await set(B, 'R2'); // B ยังไม่ได้ดึง R1 → ส่งชุด {R2} server ลบ R1
    await expect.poll(titles).toEqual(['R2']);
    for (let i = 0; i < 2; i++) { await sync(A); await sync(B); } // ซิงก์ list กลับมาเป็น {R1,R2} → ทุกเครื่องส่งชุดเต็มใหม่เอง
    await expect.poll(titles, { timeout: 15000 }).toEqual(['R1', 'R2']);
  });
});

test.describe('ค้นตามความหมายด้วย /api/ai/embed (แถว 17)', () => {
  test('palette-calc: semanticDocs / textHash / cosine / rankSemantic / chunkTexts', () => {
    const src = {
      notes: [{ id: 'n1', title: 'นิติกรรมสัญญา', subject: 'LAW', summary: 'เจตนาลวงเป็นโมฆะ', points: ['มาตรา 155'] }],
      books: [{ id: 'b1', title: 'Clean Code', author: 'Robert Martin', review: 'การเขียนโค้ดให้อ่านง่าย' }],
      highlights: [{ id: 'h1', bookId: 'b1', page: 42, text: 'Functions should be small', note: 'สำคัญ' }]
    };
    const lb = { note: 'โน้ตเรียน', book: 'หนังสือ', highlight: 'ไฮไลต์', page: 'หน้า' };
    const all = C.semanticDocs(src, 'all', lb);
    expect(all.map((d) => d.id)).toEqual(['note:n1', 'book:b1', 'hl:h1']);
    expect(all[2].group).toContain('Clean Code');
    expect(all[2].group).toContain('หน้า 42');
    expect(C.semanticDocs(src, 'highlight', lb).map((d) => d.id)).toEqual(['hl:h1']);

    expect(C.textHash('abc')).toBe(C.textHash('abc'));
    expect(C.textHash('abc')).not.toBe(C.textHash('abd'));
    expect(C.cosine([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(C.cosine([1, 0], [0, 1])).toBeCloseTo(0, 5);

    const ranked = C.rankSemantic(all, [1, 0], { 'note:n1': [0.2, 0.9], 'book:b1': [0.95, 0.1], 'hl:h1': [0.6, 0.6] }, 2);
    expect(ranked.map((r) => r.id)).toEqual(['book:b1', 'hl:h1']);
    expect(C.chunkTexts(Array.from({ length: 130 }, (_, i) => i), 64).map((x) => x.length)).toEqual([64, 64, 2]);
  });

  test('UI: ซ่อนเมื่อไม่ใช่ pages.dev · เปิดโหมดความหมาย กรองหมวด แคชใน IDB และแจ้งเตือนเมื่อโควตาหมด', async ({ page }) => {
    // 1) นอก pages.dev (ไม่มี TANOT_AI) → ไม่มีปุ่มโหมดความหมาย
    await prepare(page);
    await page.goto('/index.html', { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    await page.keyboard.press('Control+k');
    await expect(page.locator('.ome-pal-bar')).toBeHidden();
    await page.keyboard.press('Escape');

    // 2) เปิด TANOT_AI + mock /api/ai/embed
    const embedCalls = [];
    let quotaFail = false;
    await page.addInitScript(() => {
      window.TANOT_AI = { enabled: true };
      localStorage.setItem('tanot:lecture:notes', JSON.stringify([
        { id: 'lec-1', title: 'สรุปสัญญาซื้อขาย', subject: 'กฎหมาย', summary: 'กรรมสิทธิ์โอนเมื่อทำสัญญา' }
      ]));
      localStorage.setItem('tanot:books:items', JSON.stringify([
        { id: 'b1', title: 'Thinking Fast and Slow', author: 'Kahneman', review: 'ระบบคิดเร็วและช้า' }
      ]));
      localStorage.setItem('tanot:books:notes', JSON.stringify([
        { id: 'h1', bookId: 'b1', page: 15, text: 'System 1 operates automatically' }
      ]));
    });
    await page.route('**/api/ai/embed', (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      embedCalls.push(body.texts || [body.text]);
      if (quotaFail) return route.fulfill({ status: 429, json: { error: 'AI quota reached', code: 'quota' } });
      const texts = body.texts || [body.text];
      const vectors = texts.map((tx) => /สัญญา|กฎหมาย|กรรมสิทธิ์/.test(tx) ? [1, 0, 0] : /System 1|Thinking/.test(tx) ? [0, 1, 0] : [0, 0, 1]);
      return route.fulfill({ json: { model: '@cf/baai/bge-m3', dims: 3, vectors } });
    });
    await page.goto('/index.html', { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    await page.keyboard.press('Control+k');
    await expect(page.locator('.ome-pal-mode')).toBeVisible();

    // สลับเข้าโหมดความหมาย → พิมพ์ยังไม่ยิง API
    await page.locator('[data-pal-mode="semantic"]').click();
    await page.fill('.ome-pal-input', 'กรรมสิทธิ์');
    expect(embedCalls).toHaveLength(0);

    // กด Enter → embed 3 รายการ + 1 query แล้วจัดอันดับ
    await page.keyboard.press('Enter');
    await expect(page.locator('.ome-pal-row').first()).toContainText('สรุปสัญญาซื้อขาย');
    expect(embedCalls).toHaveLength(2); // batch docs (3) + query (1)

    // ค้นครั้งที่ 2 ด้วยคำใหม่ → ใช้แคช IDB ของเอกสารเดิม ไม่ยิง batch docs ซ้ำ (ยิงเฉพาะ query 1 ครั้ง)
    embedCalls.length = 0;
    await page.fill('.ome-pal-input', 'Thinking');
    await page.locator('.ome-pal-go').click();
    await expect(page.locator('.ome-pal-row').first()).toContainText('Thinking Fast and Slow');
    expect(embedCalls).toHaveLength(1);

    // กรองเฉพาะไฮไลต์
    await page.locator('[data-pal-scope="highlight"]').click();
    await expect(page.locator('.ome-pal-row')).toHaveCount(1);
    await expect(page.locator('.ome-pal-row').first()).toContainText('System 1 operates automatically');

    // โควตาหมด → แสดงข้อความแจ้งเตือน ไม่พัง
    quotaFail = true;
    await page.fill('.ome-pal-input', 'ทดสอบโควตา');
    await page.locator('.ome-pal-go').click();
    await expect(page.locator('.ome-pal-empty')).toBeVisible();
  });
});
