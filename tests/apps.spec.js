// หน้าเลือกแอป (apps.html): ไอคอนครบ ลิงก์ถูก ไม่มีแอปที่ยังไม่อยู่บนเว็บ และไม่โหลดตัวแอปล่วงหน้า
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');

const APPS = { Verbo: 'word-pro.html', Pagino: 'pdf-pro.html', Plano: 'cad-pro.html', Excel: 'excel-pro.html' };

test('หน้าเลือกแอป: 4 แอป ไอคอนโหลดได้ ไม่โหลดตัวแอปก่อนกด', async ({ page }) => {
  const errors = await prepare(page);
  const craft = [];
  page.on('request', (r) => { if (/vendor\/craft\/|\.wasm/.test(r.url())) craft.push(r.url()); });
  await page.goto('/apps.html', { waitUntil: 'networkidle' });
  const got = await page.locator('.app-tiles a').evaluateAll((as) => as.map((a) => [a.querySelector('.tile-title').textContent, a.getAttribute('href'), a.querySelector('img').naturalWidth > 0]));
  expect(got).toEqual(Object.entries(APPS).map(([n, h]) => [n, h, true]));
  expect(craft).toEqual([]);
  expect(errors).toEqual([]);
});

test('หน้าเลือกแอป: กดแล้วเข้าหน้าแอป', async ({ page }) => {
  await prepare(page);
  await page.goto('/apps.html');
  await page.locator('.app-tiles').getByRole('link', { name: /Plano/ }).click();
  await expect(page).toHaveURL(/cad-pro\.html/);
});

test('หน้าเลือกแอป: ภาษาอังกฤษ', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => localStorage.setItem('ome:lang', 'en'));
  await page.goto('/apps.html');
  await expect(page.locator('h1')).toHaveText('Apps');
  await expect(page.locator('.app-tiles')).toContainText('Spreadsheets');
  await expect(page).toHaveTitle('Apps | Tanot');
});
