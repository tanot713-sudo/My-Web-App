// @ts-check
/* แผงตั้งค่า: ขนาดตัวอักษร เล็ก/ปกติ/ใหญ่ · โหมดสี สว่าง/มืด/ตามเครื่อง + color-scheme · เปลี่ยนหน้าแบบจาง */
const { test, expect } = require('@playwright/test');
const { NO_NAV, menuPages, prepare } = require('./helpers');
const PHONE = { width: 360, height: 740 };
const open = async (page, row) => { await page.locator('#omeGearBtn').click(); await page.locator('.ome-settings-panel .ome-settings-row').filter({ hasText: row }).click(); };
const px = (page, sel) => page.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));

test('ขนาดตัวอักษร: เลือกแล้วเปลี่ยนทันที จำไว้ข้ามหน้า · เอกสารไม่ขยาย · กลับปกติได้', async ({ page }) => {
  await prepare(page);
  await page.goto('/budget.html');
  const h1 = await px(page, 'main h1'), row = await px(page, '.ome-settings-row');
  await open(page, 'ขนาดตัวอักษร');
  await page.click('[data-size-id="large"]');
  await expect(page.locator('html')).toHaveAttribute('data-size', 'large');
  await expect(page.locator('[data-size-id="large"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await px(page, 'main h1')).toBeGreaterThan(h1);
  expect(await px(page, '.ome-settings-row')).toBeGreaterThan(row);
  await page.goto('/health.html');
  await expect(page.locator('html')).toHaveAttribute('data-size', 'large');
  const doc = await page.evaluate(() => {
    const d = document.createElement('div'); d.setAttribute('data-doc-area', ''); d.style.fontSize = 'var(--ome-fs-base)'; document.body.appendChild(d);
    return getComputedStyle(d).fontSize;
  });
  expect(doc).toBe('15px');
  await open(page, 'ขนาดตัวอักษร');
  await page.click('[data-size-id="small"]');
  expect(await px(page, 'main h1')).toBeLessThan(h1);
  await page.click('[data-size-id="normal"]');
  await expect(page.locator('html')).not.toHaveAttribute('data-size', /./);
  expect(await px(page, 'main h1')).toBe(h1);
});

test('เล็ก บนจอแคบ: เนื้อหายัง ≥ 14px ช่องกรอก ≥ 16px', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => localStorage.setItem('ome:size', 'small'));
  await page.setViewportSize(PHONE);
  await page.goto('/health.html');
  expect(await px(page, '.field > label')).toBeGreaterThanOrEqual(14);
  expect(await px(page, 'main')).toBeGreaterThanOrEqual(14);
  expect(await px(page, '.field input')).toBeGreaterThanOrEqual(16);
});

for (const p of menuPages().filter((x) => !NO_NAV[x])) {
  test('ใหญ่ 360px: ' + p + ' ไม่ล้น ปุ่ม/แท็บ/ตัวเลขไม่ถูกตัด', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await prepare(page);
    await page.addInitScript(() => localStorage.setItem('ome:size', 'large'));
    await page.goto('/' + p);
    await expect(page.locator('.ome-tabbar')).toBeVisible();
    if (/languages|classroom-(business|engineering)/.test(p)) await expect(page.locator('#root > *').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'ล้นแนวนอน').toBeLessThanOrEqual(0);
    const cut = await page.evaluate(() => [...document.querySelectorAll('.btn,.tab,.segmented > button,.kpi-value,.badge,.pill,.ome-tabbar-item span')].filter((e) => {
      const cs = getComputedStyle(e);
      return /** @type {HTMLElement} */ (e).offsetWidth && !e.closest('[data-doc-area]') && cs.textOverflow !== 'ellipsis' && (e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline' || e.scrollHeight > e.clientHeight + 4 && cs.overflowY !== 'visible' && cs.display !== 'inline');
    }).map((e) => e.className + ' "' + e.textContent.trim().slice(0, 30) + '"'));
    expect(cut).toEqual([]);
    await ctx.close();
  });
}

test('ตามเครื่อง: ไม่เก็บคีย์ · เปลี่ยนตามเครื่องขณะเปิดค้าง · color-scheme ตรงกับที่แสดง · เลือกเองชนะเครื่อง', async ({ page }) => {
  await prepare(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/index.html');
  const html = page.locator('html');
  await open(page, 'โหมดสี');
  await page.click('[data-mode-id="dark"]');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveCSS('color-scheme', 'dark');
  await page.click('[data-mode-id="auto"]');
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('ome:theme'))).toBeNull();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveCSS('color-scheme', 'dark');
  await expect(page.locator('[data-mode-id="auto"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-mode-id="light"]');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(html).toHaveCSS('color-scheme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('มืด: ตัวที่เลือกใน .segmented และหมวดในแผ่นเมนูสว่างกว่าราง', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await prepare(page, { theme: 'dark' });
  await page.goto('/compare.html');
  await page.locator('.ome-tabbar button').tap();
  const lum = (sel) => page.locator(sel).first().evaluate((el) => {
    const c = document.createElement('canvas').getContext('2d'); const stack = [];
    for (let e = el; e; e = e.parentElement) stack.unshift(getComputedStyle(e).backgroundColor);
    stack.forEach((b) => { c.fillStyle = b; c.fillRect(0, 0, 1, 1); });
    const d = c.getImageData(0, 0, 1, 1).data; return d[0] * .2126 + d[1] * .7152 + d[2] * .0722;
  });
  for (const rail of ['.ome-sheet-areas', '.segmented']) expect(await lum(rail + ' > button[aria-pressed="true"]')).toBeGreaterThan(await lum(rail) + 15);
  await ctx.close();
});

for (const motion of /** @type {const} */ (['no-preference', 'reduce'])) {
  test('เปลี่ยนหน้าแบบจาง: prefers-reduced-motion ' + motion, async ({ page }) => {
    await prepare(page);
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(() => addEventListener('pagereveal', (e) => { /** @type {any} */ (window).__vt = !!(/** @type {any} */ (e).viewTransition); }));
    await page.goto('/index.html');
    await page.evaluate(() => { location.href = 'budget.html'; });
    await page.waitForURL(/budget/);
    await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).__vt)).toBe(motion !== 'reduce');
    // กฎต้องมาก่อน theme.css — ไม่งั้นเฟรมแรกของหน้าใหม่บางครั้งมาก่อนกฎถูกใช้
    expect(await page.evaluate(() => {
      const css = [...document.querySelectorAll('style, link[href="theme.css"]')];
      return css.findIndex((e) => /@view-transition/.test(e.textContent || '')) < css.findIndex((e) => e.tagName === 'LINK') && css.some((e) => /@view-transition/.test(e.textContent || ''));
    })).toBe(true);
    await page.locator('.tab').nth(1).click(); // กดได้ทันทีหลังเปลี่ยนหน้า
  });
}
