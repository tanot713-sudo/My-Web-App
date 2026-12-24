// หน้าเลือกแอป (apps.html): ไอคอนครบ ลิงก์ถูก ไม่มีแอปที่ยังไม่อยู่บนเว็บ และไม่โหลดตัวแอปล่วงหน้า
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');

// #open = โหลดทันทีทุกขนาดจอ (craft-continue.js)
const APPS = { Verbo: 'word-pro.html#open', Pagino: 'pdf-pro.html#open', Plano: 'cad-pro.html#open', Table: 'excel-pro.html#open' };

test('หน้าเลือกแอป: ครบทุกหน้าของหมวดงาน ไอคอนโหลดได้ ไม่โหลดตัวแอปก่อนกด', async ({ page }) => {
  const errors = await prepare(page);
  const craft = [];
  page.on('request', (r) => { if (/vendor\/craft\/|\.wasm/.test(r.url())) craft.push(r.url()); });
  await page.goto('/apps.html', { waitUntil: 'networkidle' });
  const got = await page.locator('#appGrid a').evaluateAll((as) => as.map((a) => [a.querySelector('.tile-title').textContent, a.getAttribute('href'), a.querySelector('img').naturalWidth > 0]));
  expect(got.slice(0, 4)).toEqual(Object.entries(APPS).map(([n, h]) => [n, h, true]));
  expect(got.every((t) => t[2])).toBe(true);
  // ครบทุกหน้าของหมวดงานในเมนู (เพิ่มหน้าใน MENU แล้วลืมไอคอน = ล้มตรงนี้)
  const menu = await page.evaluate(() => { const out = []; const walk = (n) => (n.children || []).forEach((c) => { if (c.href) out.push(c.href); else walk(c); }); walk(window.OME_MENU.find((n) => n.key === 'work')); return out; });
  expect(got.map((t) => t[1].replace('#open', '')).sort()).toEqual(menu.sort());
  expect(craft).toEqual([]);
  expect(errors).toEqual([]);
});

test('หน้าเลือกแอป: กดแล้วเข้าหน้าแอป', async ({ page }) => {
  await prepare(page);
  await page.goto('/apps.html');
  await page.locator('#appGrid').getByRole('link', { name: /Plano/ }).click();
  await expect(page).toHaveURL(/cad-pro\.html/);
});

test('กด "งาน" ในเมนูข้าง (คอม) = มาหน้าเลือกแอป', async ({ page }) => {
  await prepare(page);
  await page.goto('/index.html');
  await page.locator('.ome-hamburger').click();
  await page.locator('.ome-drawer a.ome-menu-link', { hasText: /^\s*งาน\s*$/ }).click();
  await expect(page).toHaveURL(/apps\.html$/);
});

test('แถบข้าง: ชื่อโปรแกรมตรงกับหน้าเลือกแอปทั้งไทย/อังกฤษ · กาง "งาน" ครั้งเดียวเห็นครบ · กางทีละหมวด · การลงทุนยังกางได้', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/apps.html');
  await page.locator('.ome-hamburger').click();
  const m = page.locator('.ome-menu'), tg = (n) => m.getByRole('button', { name: n });
  await tg('ขยาย งาน').first().click();
  for (const l of ['en', 'th']) {
    await page.evaluate((x) => window.OME_LANG.set(x), l);
    const [side, tiles] = await page.evaluate(() => [
      [...document.querySelectorAll('.ome-menu > .ome-menu-children.open a')].map((a) => a.textContent),
      [...document.querySelectorAll('#appGrid .tile-title')].map((a) => a.textContent)]);
    expect(side.sort(), l).toEqual(tiles.sort());
  }
  await tg('ขยาย ชีวิตประจำวัน').click();
  await expect(tg('ขยาย งาน').first()).toHaveAttribute('aria-expanded', 'false');
  await tg('ขยาย การลงทุน').click();
  await expect(tg('ขยาย ชีวิตประจำวัน')).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(300);
  await expect(m.getByRole('link', { name: 'พันธบัตรรัฐบาล' })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('แถบข้าง: ใช้ล่าสุด 4 หน้า ใหม่สุดก่อน ไม่นับหน้านี้/หน้าหมวด · ไม่มีข้อมูล = ไม่แสดง · ข้อมูลเสียไม่พัง', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/credits.html');
  const open = async (v) => { await page.evaluate((x) => localStorage.setItem('tanot:nav:last', x), v); await page.keyboard.press('Escape'); await page.locator('.ome-hamburger').click(); };
  const got = () => page.locator('.ome-menu-latest a').allTextContents();
  await open('{}'); expect(await got()).toEqual([]);
  await open('[bad'); expect(await got()).toEqual([]);
  await open(JSON.stringify({ 'credits.html': 99, 'apps.html': 98, 'word-pro.html': 5, 'invest-stock.html': 9, 'health.html': 7, 'cad.html': 6, 'car.html': 1 }));
  expect(await got()).toEqual(['หุ้น', 'สุขภาพ', 'CAD', 'Verbo']);
  await page.evaluate(() => window.OME_LANG.set('en'));
  await expect(page.locator('.ome-menu-latest .ome-menu-cat')).toHaveText('Recently used');
  await page.locator('.ome-menu-latest a').last().click();
  await expect(page).toHaveURL(/word-pro\.html/);
  expect(errors).toEqual([]);
});

test('หน้าเลือกแอป: มือถือแถวละ 4 · มือถือนอน 7 · iPad ตั้ง 4 · iPad นอน/คอม 5 และกล่องเต็มความสูงจอ · ชื่อไม่ถูกตัด ไม่ล้นจอ (ไทย/อังกฤษ)', async ({ page }) => {
  await prepare(page);
  await page.goto('/apps.html');
  for (const [w, h, per] of [[360, 740, 4], [390, 844, 4], [844, 390, 7], [768, 1024, 4], [820, 1180, 4], [1180, 820, 5], [1366, 650, 7], [1366, 680, 5], [1440, 900, 5], [1920, 1080, 5]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const l of ['en', 'th']) {
      const r = await page.evaluate((lang) => {
        window.OME_LANG.set(lang);
        const as = [...document.querySelectorAll('#appGrid a')], top = as[0].getBoundingClientRect().top;
        return {
          per: as.filter((a) => a.getBoundingClientRect().top === top).length,
          wide: document.documentElement.scrollWidth > innerWidth,
          bad: as.filter((a) => { const t = a.querySelector('.tile-title').getBoundingClientRect(), b = a.getBoundingClientRect(), i = a.querySelector('img').getBoundingClientRect(); return t.width > b.width || t.height > 30 || i.width > b.width || Math.abs(i.width - i.height) > 0.5; }).map((a) => a.textContent),
        };
      }, l);
      expect(r, `${w} ${l}`).toEqual({ per, wide: false, bad: [] });
      if (w > 701 && h >= 670) { // ไม่โล่งด้านล่าง และทั้งหน้าพอดีจอ
        const box = await page.locator('#appGrid').boundingBox();
        expect(h - box.y - box.height, `${w} ที่ว่างใต้กล่อง`).toBeLessThan(110);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), { message: `${w} เลื่อน` }).toBeLessThanOrEqual(2); // ฟุตเตอร์จัดตำแหน่งใหม่หลัง resize 150ms
      }
    }
  }
});

test('หน้าเลือกแอป: ภาษาอังกฤษ', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
  await page.goto('/apps.html');
  await expect(page.locator('h1')).toHaveText('Apps');
  await expect(page.locator('#appGrid')).toContainText('Compare');
  await expect(page).toHaveTitle('Apps | Tanot');
});

/* ── ทำต่อ ── */
const T0 = Date.parse('2026-12-20T03:00:00Z');
const dxf = (n) => ['0', 'SECTION', '2', 'ENTITIES', ...Array.from({ length: n }, (_, i) => ['0', 'LINE', '8', '0', '10', i, '20', '0', '11', i, '21', '50']).flat(), '0', 'ENDSEC', '0', 'EOF', ''].join('\n');
/** ใส่แถวแบบเดียวกับที่ craft-app.js เขียน (recentPut / autosavePut) */
async function seed(page, rows) {
  await page.goto('/credits.html');
  await page.evaluate((list) => new Promise((res, rej) => {
    const rq = indexedDB.open('tanot-craft-recent', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('files', { keyPath: 'id' });
    rq.onerror = rej;
    rq.onsuccess = () => {
      const tx = rq.result.transaction('files', 'readwrite');
      for (const r of list) { const b = new TextEncoder().encode(r.text || 'x').buffer; tx.objectStore('files').put({ id: r.of ? `${r.of}|autosave${r.doc ? '|' + r.doc : ''}` : `${r.app}|${r.name}`, app: r.app, of: r.of, name: r.name, at: r.at, size: b.byteLength, bytes: b, thumb: '' }); }
      tx.oncomplete = () => { rq.result.close(); res(); };
    };
  }), rows);
}
const rec = (app, name, min, text) => ({ app, name, at: T0 + min * 60000, text });
const unsaved = (of, name, min, text) => ({ app: 'autosave', of, doc: of === 'cadcraft' ? name : '', name, at: T0 + min * 60000, text });
const entities = (page) => async () => {
  const f = page.frame({ url: /craft-frame/ });
  if (!f) return null;
  const d = await f.evaluate(() => window.cadcraft && window.cadcraft.docInspect().catch(() => null)).catch(() => null);
  return d && d.entityCount;
};

test('ทำต่อ: ไม่มีไฟล์ = ไม่มีหัวข้อ', async ({ page }) => {
  await prepare(page);
  await page.goto('/apps.html', { waitUntil: 'networkidle' });
  await expect(page.locator('#cont')).toBeHidden();
});

test('ทำต่อ: รวมทุกแอป ใหม่สุดก่อน ไม่เกิน 4 · งานที่ยังไม่บันทึกขึ้นก่อนและไม่ซ้ำกับไฟล์ชื่อเดียวกัน · ไม่นับของที่ส่งข้ามหน้า', async ({ page }) => {
  const errors = await prepare(page);
  await seed(page, [
    rec('wordcraft', 'สัญญา <b>1</b>.docx', 5), rec('gridcraft', 'งบ 50% #2.xlsx', 9), rec('gridcraft', 'เก่า.xlsx', 1), rec('cadcraft', 'บ้าน.dxf', 7), rec('cadcraft', 'รั้ว.dxf', 6),
    rec('xfer', 'ส่งข้ามหน้า.dxf', 99), unsaved('cadcraft', 'บ้าน.dxf', 2), unsaved('cadcraft', 'โรงรถ.dxf', 1),
  ]);
  await page.goto('/apps.html');
  const rows = page.locator('#contList .list-row');
  await expect(rows).toHaveCount(4);
  expect(await rows.evaluateAll((e) => e.map((a) => [a.querySelector('.title').textContent, a.querySelector('img').alt, a.getAttribute('href')]))).toEqual([
    ['บ้าน.dxf', 'Plano', 'cad-pro.html#file='],
    ['งบ 50% #2.xlsx', 'Table', 'excel-pro.html#file=' + encodeURIComponent('งบ 50% #2.xlsx')],
    ['รั้ว.dxf', 'Plano', 'cad-pro.html#file=' + encodeURIComponent('รั้ว.dxf')],
    ['สัญญา <b>1</b>.docx', 'Verbo', 'word-pro.html#file=' + encodeURIComponent('สัญญา <b>1</b>.docx')],
  ]);
  await expect(rows.first()).toContainText('ยังไม่บันทึก');
  await page.evaluate(() => window.OME_LANG.set('en'));
  await expect(page.locator('#contH')).toHaveText('Continue');
  await expect(rows.first()).toContainText('Not saved');
  expect(errors).toEqual([]);
});

test('ทำต่อ → Plano บนมือถือ: โหลดเองไม่ต้องกดเปิดต่อ เปิดไฟล์ที่เลือก ไม่ขึ้นรายการล่าสุดทับ', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page);
  await seed(page, [rec('cadcraft', 'บ้าน 1.dxf', 1, dxf(3)), rec('cadcraft', 'อื่น.dxf', 2, dxf(7))]);
  await page.goto('/apps.html');
  await page.locator('#contList .list-row', { hasText: 'บ้าน 1.dxf' }).click();
  await expect.poll(entities(page), { timeout: 90000 }).toBe(3);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(page.url()).toMatch(/cad-pro\.html$/);
});

test('ทำต่อ → Plano ที่มีงานค้าง: กล่องกู้งานถามก่อน กดทิ้งแล้วจึงเปิดไฟล์ที่เลือก', async ({ page }) => {
  test.setTimeout(120000);
  await prepare(page);
  await seed(page, [rec('cadcraft', 'บ้าน.dxf', 1, dxf(3)), unsaved('cadcraft', 'ค้าง.dxf', 2, dxf(5))]);
  await page.goto('/apps.html');
  await page.locator('#contList .list-row', { hasText: 'บ้าน.dxf' }).click();
  await expect(page.locator('#craRestore')).toBeVisible({ timeout: 90000 });
  await expect(page.locator('#craRestoreName')).toHaveText('ค้าง.dxf');
  expect(await entities(page)()).not.toBe(3);
  await page.locator('#craRestoreNo').click();
  await expect.poll(entities(page), { timeout: 30000 }).toBe(3);
});

test('ทำต่อ → งานที่ยังไม่บันทึก: กู้คืนได้งานเดิม', async ({ page }) => {
  test.setTimeout(120000);
  await prepare(page);
  await seed(page, [unsaved('cadcraft', 'ค้าง.dxf', 2, dxf(5))]);
  await page.goto('/apps.html');
  await page.locator('#contList .list-row').click();
  await page.locator('#craRestoreYes').click({ timeout: 90000 });
  await expect.poll(entities(page), { timeout: 30000 }).toBe(5);
});

test('ทำต่อ → Verbo บนมือถือ: เปิดไฟล์ที่เลือก ไม่ขึ้นรายการล่าสุดทับ', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, [rec('wordcraft', 'บันทึก.txt', 1, 'สวัสดี Tanot')]);
  await page.goto('/apps.html');
  await page.locator('#contList .list-row').first().click();
  await expect.poll(() => page.evaluate(() => window.__craftApp && window.__craftApp.isReady()), { timeout: 60000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__craftApp.command('document.text').then((r) => JSON.stringify(r)).catch(() => '')), { timeout: 20000 }).toContain('สวัสดี Tanot');
  await expect(page.locator('#craRecent')).toBeHidden();
});

test('ทำต่อ → Table บนมือถือ: เปิดไฟล์ที่เลือก', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page);
  await seed(page, [rec('gridcraft', 'งบ.csv', 1, 'a,b\n1,2\n')]);
  await page.goto('/apps.html');
  await page.locator('#contList .list-row').click();
  await page.waitForFunction(() => window.__craftApp && window.__craftApp.isReady(), null, { timeout: 90000 });
  // แอปรับไฟล์แล้ว = craft-app.js บันทึกเวลาเปิดใหม่ในไฟล์ล่าสุด
  await expect.poll(() => page.evaluate(() => window.__craftApp.recent().then((l) => l[0] && l[0].name === 'งบ.csv' && l[0].at)), { timeout: 20000 }).toBeGreaterThan(T0 + 3600000);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

/* ── จอโหลด (craft-load.js) ── */
for (const [name, file, icon] of [['Verbo', 'word-pro.html', 'verbo'], ['Pagino', 'pdf-pro.html', 'pagino'], ['Plano', 'cad-pro.html', 'plano'], ['Table', 'excel-pro.html', 'excel']]) {
  test(`จอโหลด: แตะ ${name} บนมือถือ = โหลดทันที ไอคอนขยับตามจำนวนที่โหลด พร้อมแล้วหายไป`, async ({ page }) => {
    const errors = await prepare(page);
    await page.setViewportSize({ width: 390, height: 844 });
    // หน่วงไฟล์แอปไว้จนตรวจจอโหลดเสร็จ
    let go; const gate = new Promise((r) => { go = r; });
    await page.route(/vendor\/craft\/.*\.wasm/, async (r) => { await gate; await r.continue(); });
    await page.goto('/apps.html');
    await page.locator('#appGrid').getByRole('link', { name }).click();
    await expect(page).toHaveURL(new RegExp(file));
    await expect(page.locator('.crl')).toBeVisible();
    await expect(page.locator('.crl-name')).toHaveText(name);
    await expect(page.locator('.crl-art svg .g')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => window.__craftApp.state())).toBe('loading');
    // ความคืบหน้าจริงจากแถบของ craft-app.js
    await page.evaluate(() => document.getElementById('craLoadMeter').setAttribute('aria-valuenow', '50'));
    await expect.poll(() => page.evaluate(() => parseFloat(document.querySelector('.crl .meter i').style.width))).toBeCloseTo(50, 0);
    if (icon === 'excel') expect(await page.locator('.crl .pop.on').count()).toBe(4);
    else if (icon === 'verbo') expect(await page.locator('.crl clipPath rect').evaluateAll((r) => r.map((e) => Math.round(e.getAttribute('width') / 60)))).toEqual([10, 3, 0]); // บรรทัดแรกครบ บรรทัดสองราว 1/4
    else if (icon === 'pagino') expect(Number(await page.locator('.crl .dr').evaluate((e) => e.style.strokeDashoffset))).toBeCloseTo(1 - 0.5 / 0.86, 1);
    else expect(Number(await page.locator('.crl .dr').evaluate((e) => e.style.strokeDashoffset))).toBeCloseTo(0.5, 1);
    go();
    await expect.poll(() => page.evaluate(() => window.__craftApp.isReady()), { timeout: 60000 }).toBe(true);
    await expect(page.locator('.crl')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('จอโหลด: โหลดไม่สำเร็จ = เห็นข้อความกับปุ่มลองใหม่ · ลองใหม่แล้วจอโหลดกลับมา', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/vendor\/craft\/.*\.wasm/, (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/excel-pro.html#open');
  await expect(page.locator('#craErr')).toBeVisible();
  await expect(page.locator('.crl')).toHaveCount(0);
  await page.unroute(/vendor\/craft\/.*\.wasm/);
  await page.route(/vendor\/craft\/.*\.wasm/, () => {}); // ค้างไว้
  await page.locator('#craRetry').click();
  await expect(page.locator('.crl')).toBeVisible();
  await page.locator('.crl-back').click(); // ยกเลิก
  await expect(page).toHaveURL(/apps\.html/);
});

test('จอโหลด: เข้าหน้าแอปเองบนมือถือ (ไม่ผ่านหน้าเลือกแอป) = ยังถามก่อนดาวน์โหลด', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/cad-pro.html');
  await expect(page.locator('#craGate')).toBeVisible();
  await expect(page.locator('.crl')).toHaveCount(0);
});

test('จอโหลด: ลดการเคลื่อนไหว = ไอคอนนิ่ง เหลือแถบ', async ({ page }) => {
  await prepare(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(/vendor\/craft\/.*\.wasm/, () => {});
  await page.goto('/excel-pro.html#open');
  await expect(page.locator('.crl .meter')).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator('.crl-art img')).toHaveCount(1);
});
