// @ts-check
// ภาพ baseline 390/1100px × สว่าง/มืด ไว้เทียบตอนย้ายธีม (Phase 0c)
// อัปเดต baseline ตั้งใจ: npm run test:update (ใน tests/) แล้ว commit ภาพใน __screenshots__/
const { test, expect } = require('@playwright/test');
const { prepare, selectPages, NO_NAV, VISUAL_PAGES } = require('./helpers');

const { mockEng } = require('./eng-content-fixture'); // บทเรียนวิศวกรรมอยู่ใน R2 — ใช้เนื้อหาสังเคราะห์
const PAGES = selectPages(VISUAL_PAGES); // PR = เฉพาะหน้าที่กระทบ (affected-pages.js)
const WIDTHS = [390, 1100];
const THEMES = ['light', 'dark'];

for (const p of PAGES) {
  for (const w of WIDTHS) {
    for (const theme of THEMES) {
      const area = /^area\.html\?a=(\w+)/.exec(p);
      const name = `${p.split('?')[0].replace('.html', '')}${area ? '-' + area[1] : ''}-${w}-${theme}.png`;
      test(`visual: ${name}`, async ({ page }) => {
        await prepare(page, { theme });
        if (p === 'classroom-engineering.html') await mockEng(page);
        // หน้าแรกแสดงวันที่/นาฬิกา — ตรึงเวลาไว้ ไม่งั้น baseline เปลี่ยนทุกวัน
        await page.clock.setFixedTime(new Date('2026-09-30T10:30:00+07:00'));
        await page.setViewportSize({ width: w, height: 800 });
        if (p === 'typing.html') await page.addInitScript(() => { Math.random = () => 0.5; }); // คำแรกของเมืองสุ่มทุกครั้งที่เปิด
        await page.goto('/' + p, { waitUntil: 'load' });
        await page.waitForSelector('nav.ome-nav', { state: NO_NAV[p] ? 'attached' : 'visible' });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.waitForTimeout(800);
        await expect(page).toHaveScreenshot(name, {
          fullPage: false, // เฉพาะ viewport แรก — หน้าสั้น/ยาวไม่เท่ากัน ไม่ให้ baseline ผันผวนตามเนื้อหาท้ายหน้า
          caret: 'hide',
        });
      });
    }
  }
}

/* หน้าแรก (มีข้อมูลครบทุกแหล่ง) และหน้าหมวดที่มี "ใช้ล่าสุด" — ทั้งหน้า (fullPage) เพราะโครงสร้างอยู่ทั้งความยาวหน้า
   ข้อมูลจาก tests/home-fixtures.js (นาฬิกาตรึง พุธ 30 ก.ย. 2569 10:30) */
const { seedFull, NOW, NOW_MS } = require('./home-fixtures');
for (const w of [...WIDTHS, 360]) {
  for (const theme of THEMES) {
    if (w === 360 && PAGES.includes('index.html')) { // 360px: หน้าแรกอย่างเดียว (ตอนว่างและตอนมีข้อมูล) — กฎมือถือรอบ 3 ตรวจที่ 360 ด้วย
      test(`visual: index-360-${theme}.png`, async ({ page }) => {
        await prepare(page, { theme });
        await page.clock.setFixedTime(NOW);
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto('/index.html', { waitUntil: 'load' });
        await page.waitForSelector('nav.ome-nav');
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.waitForTimeout(800);
        await expect(page).toHaveScreenshot(`index-360-${theme}.png`, { fullPage: true, caret: 'hide' });
      });
    }
    if (PAGES.includes('index.html')) test(`visual: index-data-${w}-${theme}.png`, async ({ page }) => {
      await prepare(page, { theme });
      await mockEng(page);
      await page.addInitScript(seedFull);
      await page.clock.setFixedTime(NOW);
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto('/index.html', { waitUntil: 'load' });
      await page.waitForSelector('nav.ome-nav');
      await page.waitForSelector('#studyList [data-p]'); // ยอดรวมบทจากหน้าวิชา (ดึงครั้งแรก)
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(800);
      await expect(page).toHaveScreenshot(`index-data-${w}-${theme}.png`, { fullPage: true, caret: 'hide' });
    });
    if (PAGES.includes('area.html?a=edu')) test(`visual: area-life-latest-${w}-${theme}.png`, async ({ page }) => {
      await prepare(page, { theme });
      await page.addInitScript((n) => localStorage.setItem('tanot:nav:last', JSON.stringify(n)), { 'budget.html': NOW_MS - 3600e3, 'health.html': NOW_MS - 7200e3, 'car.html': NOW_MS - 60e3, 'tax.html': NOW_MS - 86400e3 });
      await page.clock.setFixedTime(NOW);
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto('/area.html?a=life', { waitUntil: 'load' });
      await page.waitForSelector('#latestRow .tile');
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(500);
      await expect(page).toHaveScreenshot(`area-life-latest-${w}-${theme}.png`, { fullPage: true, caret: 'hide' });
    });
  }
}
