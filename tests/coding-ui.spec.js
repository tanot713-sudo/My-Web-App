// @ts-check
// หน้าบทเรียนโค้ดแบบใหม่ (2027-01-02): ทางเดินข้อ, เมนูพับตามหมวด, ผลตรวจติดปุ่มรัน, คำใบ้อยู่ต่อหลังโหลดใหม่, พรีวิว HTML ตามที่พิมพ์
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');
const real = (errors) => errors.filter((e) => !/sandboxed/.test(e));

test('ทางเดินข้อ: เริ่มข้อ 1 จากคำอธิบาย · ทวนคำอธิบายในข้อ · ผ่านแล้วไปข้อต่อไป · พิมพ์ต่อ = ผลเดิมหาย', async ({ page }) => {
  const errors = await prepare(page);
  await page.goto('/coding.html#js-variables');
  const cur = page.locator('#itemNav [aria-current]');
  await expect(cur).toHaveAttribute('data-item', '0'); await expect(page.locator('#recallBox')).toBeHidden();
  await page.click('#nextBtn'); await expect(cur).toHaveAttribute('data-item', '1');
  await page.click('#recallBox summary'); await expect(page.locator('#recallCode')).toContainText('let name');
  await page.click('#runBtn'); await expect(page.locator('.cx-test-diff dd')).toHaveText(['10', '0']);
  await page.fill('#codeTextarea', 'let score = 10;\nconsole.log(score);'); await expect(page.locator('#boltSay')).toBeHidden();
  await page.click('#runBtn'); await expect(page.locator('#resultBanner')).toHaveClass(/pass/); await expect(page.locator('#nextBtn')).toHaveClass(/primary/);
  await page.click('#nextBtn'); await expect(cur).toHaveAttribute('data-item', '2'); await expect(page.locator('#itemNav [data-item="1"]')).toHaveClass(/done/);
  expect(real(errors)).toEqual([]);
});

test('เมนูบท: เปิดเฉพาะหมวดที่เรียนอยู่ · Esc ปิดแล้วโฟกัสกลับปุ่ม · เลือกบทจากหมวดอื่นได้', async ({ page }) => {
  await prepare(page); await page.goto('/coding.html#js-loops');
  await page.click('#trackMenuBtn'); await expect(page.locator('.cx-group[open]')).toHaveCount(1); await expect(page.locator('.cx-group[open] .active')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#trackMenuPanel')).toBeHidden(); await expect(page.locator('#trackMenuBtn')).toBeFocused();
  await page.click('#trackMenuBtn'); await page.locator('.cx-group summary', { hasText: 'HTML / CSS' }).click(); await page.locator('.cx-group[open] .cx-track-menu-item').first().click();
  await expect(page.locator('#langChip')).toHaveText('HTML / CSS'); await expect(page.locator('#trackMenuPanel')).toBeHidden();
});

test('คำใบ้ใช้ได้ตั้งแต่แรกและยังอยู่หลังโหลดใหม่ · พรีวิว HTML เปลี่ยนตามที่พิมพ์โดยไม่กดปุ่ม', async ({ page }) => {
  await prepare(page); await page.goto('/coding.html#html-basics'); await page.click('#nextBtn');
  await expect(page.locator('#hintBtn')).toBeVisible(); await page.click('#hintBtn'); await expect(page.locator('.cx-hint-item')).toHaveCount(1);
  await page.reload(); await expect(page.locator('#hintBtn')).toBeVisible();
  await page.fill('#codeTextarea', '<h1>สด</h1>'); await expect(page.locator('#htmlPreview')).toHaveAttribute('srcdoc', /สด/);
});

test('มือถือ: หลังรัน ผลตรวจกับปุ่มอยู่ในจอ เหนือแถบเมนูล่าง ไม่ต้องเลื่อน', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await prepare(page);
  for (const id of ['js-variables', 'js-dom', 'html-basics']) {
    await page.goto('/coding.html?' + id + '#' + id); await page.click('#itemNav [data-item="1"]'); await page.click('#runBtn'); await expect(page.locator('#resultBanner')).toHaveClass(/fail/);
    const g = await page.evaluate(() => { const r = (/** @type {string} */ s) => { const e = document.querySelector(s); return e && /** @type {HTMLElement} */ (e).offsetWidth ? e.getBoundingClientRect() : null; }; return { top: r('#boltSay')?.top, bottom: r('.cx-toolbar')?.bottom, bar: r('.ome-tabbar')?.top ?? innerHeight, wide: document.documentElement.scrollWidth }; });
    expect(g.top).toBeGreaterThan(0); expect(g.bottom).toBeLessThanOrEqual(g.bar); expect(g.wide).toBe(390);
  }
});
