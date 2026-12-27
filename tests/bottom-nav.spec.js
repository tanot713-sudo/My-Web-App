// @ts-check
// แถบเมนูล่าง (shell.js buildTabbar + theme.css "แถบเมนูล่าง") — เฉพาะจอสัมผัส iPhone/iPad
//   แสดง/ไม่แสดง · หน้าปัจจุบัน · เปลี่ยน 4 ปุ่ม + ซิงก์ · ซ่อนตามสถานะ · ไม่มีอะไรทับกัน ทุกหน้าในเมนู × แนวตั้ง/แนวนอน
// Chromium จำลองนิ้วด้วย isMobile+hasTouch → (hover:none) and (pointer:coarse) · แป้นพิมพ์จำลองด้วยการลดความสูง visualViewport
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { NO_NAV, menuPages, prepare, ROOT } = require('./helpers');

const PHONE = { width: 390, height: 844 }, PHONE_L = { width: 844, height: 390 }, PAD = { width: 820, height: 1180 }, PAD_L = { width: 1180, height: 820 };
const KEY = 'tanot:nav:tabs';
const DEFAULT = ['home', 'classroom-law', 'language', 'stock'];
const AUDIT_JS = path.join(__dirname, 'theme-audit-page.js');

async function touch(browser, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, serviceWorkers: 'block', baseURL: opts.baseURL || 'http://localhost:8123' });
  const page = await ctx.newPage();
  const errors = await prepare(page, { theme: opts.theme || 'light' });
  if (opts.init) await page.addInitScript(opts.init, opts.arg);
  return { ctx, page, errors };
}
const bar = (page) => page.locator('.ome-tabbar');
const tabs = (page) => page.locator('.ome-tabbar a').evaluateAll((els) => els.map((e) => /** @type {HTMLElement} */ (e).dataset.tab));
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);

test.describe('แสดงเมื่อไร', () => {
  for (const [name, vp] of Object.entries({ 'iPhone ตั้ง': PHONE, 'iPhone นอน': PHONE_L, 'iPad ตั้ง': PAD, 'iPad นอน': PAD_L })) {
    test(name + ': 5 ปุ่มชิดขอบล่าง เป้ากด ≥ 44px', async ({ browser }) => {
      const { ctx, page, errors } = await touch(browser, vp);
      await page.goto('/index.html');
      await expect(bar(page)).toBeVisible();
      const r = await bar(page).boundingBox();
      expect(Math.round(r.y + r.height)).toBe(vp.height);
      const items = page.locator('.ome-tabbar-item');
      await expect(items).toHaveText(['วันนี้', 'กฎหมาย', 'ภาษา', 'หุ้น', 'เมนู']);
      for (const b of await items.evaluateAll((e) => e.map((x) => { const q = x.getBoundingClientRect(); return [q.width, q.height]; }))) {
        expect(b[0]).toBeGreaterThanOrEqual(44);
        expect(b[1]).toBeGreaterThanOrEqual(44);
      }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
  test('คอมที่ใช้เมาส์ (แม้จอแคบ) ไม่มีแถบ และไม่มีแถวตั้งค่า · ฝังในป๊อปอัพ (?embed=1) ไม่มี', async ({ page, browser }) => {
    await prepare(page);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/index.html');
      await expect(page.locator('#omeGearBtn')).toBeVisible();
      await expect(page.locator('footer')).toHaveCount(0); // ลิงก์เครดิตอยู่ในเมนู/หน้าตั้งค่าที่เดียว ไม่มีท้ายหน้า
      await expect(page.locator('.ome-drawer a[href$="credits.html"]')).toBeAttached();
      await expect(bar(page)).toBeHidden();
      expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe('0px');
      await page.locator('#omeGearBtn').click();
      await expect(page.locator('button.ome-tabbar-set')).toBeHidden();
    }
    const t = await touch(browser, PHONE);
    await t.page.goto('/invest-stock.html?embed=1');
    await t.page.waitForLoadState('load');
    await expect(bar(t.page)).toHaveCount(0);
    expect(await t.page.evaluate(() => document.documentElement.classList.contains('ome-tb'))).toBe(false);
    await t.ctx.close();
  });
});

test.describe('หน้าปัจจุบัน + เมนู', () => {
  test('aria-current ตรงหน้า · URL แบบ Cloudflare Pages (ไม่มี .html) · แท็บในหน้า (#us) · หน้าอื่น = ไม่มี', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.route(/\/classroom-law$/, (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'classroom-law.html'), 'utf8') }));
    const cur = page.locator('.ome-tabbar [aria-current="page"]');
    for (const [url, key] of [['/', 'home'], ['/index.html', 'home'], ['/classroom-law.html', 'classroom-law'], ['/classroom-law', 'classroom-law'], ['/languages.html', 'language'], ['/invest-stock.html#us', 'stock']]) {
      await page.goto(url);
      await expect(cur, url).toHaveCount(1);
      await expect(cur, url).toHaveAttribute('data-tab', key);
    }
    await page.goto('/budget.html');
    await expect(bar(page)).toBeVisible();
    await expect(cur).toHaveCount(0);
    await page.locator('.ome-tabbar [data-tab="stock"]').tap();
    await expect(page).toHaveURL(/invest-stock\.html#th$/);
    await ctx.close();
  });
  test('ปุ่มเมนูเปิดแผ่นล่าง ไม่ใช่ลิ้นชัก · aria-expanded · สลับอังกฤษสด', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/index.html');
    const btn = page.locator('.ome-tabbar button');
    await btn.tap();
    await expect(page.locator('.ome-sheet')).toHaveClass(/open/);
    await expect(page.locator('.ome-drawer')).not.toHaveClass(/open/);
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('.ome-tabbar-item')).toHaveText(['Today', 'Law', 'Language', 'Stocks', 'Menu']);
    await expect(bar(page)).toHaveAttribute('aria-label', 'Bottom bar');
    await ctx.close();
  });
});

test.describe('แผ่นเมนู', () => {
  const sheet = (page) => page.locator('.ome-sheet'), menuBtn = (page) => page.locator('.ome-tabbar button');
  const openIt = async (page) => { await menuBtn(page).tap(); await expect(sheet(page)).toHaveClass(/open/); await page.waitForTimeout(400); };
  const shut = (page) => expect(sheet(page)).not.toHaveClass(/open/);

  test('ทุกหน้าใน MENU ที่เปิดได้เข้าถึงได้จากแผ่น (หน้าลงทุนย่อยผ่าน invest.html, เกมผ่าน games.html) · ไม่มีรายการ soon · ชื่อบรรทัดเดียวไม่ถูกตัดที่ 360px ทั้งไทย/อังกฤษ', async ({ browser }) => {
    const { ctx, page, errors } = await touch(browser, { width: 360, height: 740 });
    await page.goto('/games.html');
    const sub = await page.locator('main a[href]').evaluateAll((e) => e.map((a) => a.getAttribute('href')));
    await page.goto('/invest.html');
    sub.push(...await page.locator('main a[href]').evaluateAll((e) => e.map((a) => a.getAttribute('href').replace(/\?go=\w+/, ''))));
    await page.goto('/apps.html'); // "งาน" ในแผ่นพาไปหน้านี้
    sub.push('apps.html', ...await page.locator('#appGrid a').evaluateAll((e) => e.map((a) => a.getAttribute('href').replace('#open', ''))));
    await page.goto('/invest.html');
    await openIt(page);
    const r = await page.evaluate((viaInvest) => {
      const w = /** @type {any} */ (window), want = [], got = new Set(viaInvest), cut = [];
      (function walk(a) { a.forEach((n) => { if (n.href && n.status !== 'soon') want.push(n.href); if (n.children) walk(n.children); }); })(w.OME_MENU);
      for (const l of ['en', 'th']) {
        w.OME_LANG.set(l);
        document.querySelectorAll('.ome-sheet-areas button').forEach((b, i) => {
          if (b.getAttribute('data-area') === 'work') return;
          /** @type {HTMLElement} */ (document.querySelectorAll('.ome-sheet-areas button')[i]).click();
          document.querySelectorAll('.ome-sheet-grid a').forEach((a) => got.add(a.getAttribute('href').replace(/^.*\//, '')));
          document.querySelectorAll('.ome-sheet .tx,.ome-sheet-areas button').forEach((e) => { if (e.scrollWidth > e.clientWidth) cut.push(l + ' ' + e.textContent); });
        });
      }
      document.querySelectorAll('.ome-tabbar a').forEach((a) => got.add(a.getAttribute('href').replace(/^.*\//, '')));
      return { miss: want.filter((h) => !got.has(h)), soon: [...got].filter((h) => /^soon/.test(h)), cut };
    }, sub);
    expect(r).toEqual({ miss: [], soon: [], cut: [] });
    expect(errors).toEqual([]);
    await ctx.close();
  });
  test('เปิดตรงหมวดของหน้านี้ · ไฮไลต์หน้านี้ · URL ไม่มี .html · สลับหมวดความสูงแผ่นไม่เปลี่ยน', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.route(/\/health$/, (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'health.html'), 'utf8') }));
    for (const [url, area, key] of [['/index.html', 'work', null], ['/health', 'life', 'health'], ['/invest-news.html', 'life', 'invest'], ['/classroom-law.html', 'edu', 'classroom-law'], ['/sports.html', 'hobby', 'sports'], ['/data.html', 'settings', 'data'], ['/area.html?a=edu', 'edu', 'edu']]) {
      await page.goto(url);
      await openIt(page);
      await expect(page.locator('.ome-sheet-areas [aria-pressed="true"]'), url).toHaveAttribute('data-area', area);
      const cur = page.locator('.ome-sheet-grid [aria-current="page"]');
      await expect(cur, url).toHaveCount(key ? 1 : 0);
      if (key) await expect(cur, url).toHaveAttribute('data-key', key);
    }
    const h = (await sheet(page).boundingBox()).height;
    await page.locator('.ome-sheet-areas [data-area="life"]').tap();
    expect((await sheet(page).boundingBox()).height).toBe(h);
    await page.locator('.ome-sheet-grid [data-key="health"]').tap();
    await expect(page).toHaveURL(/health\.html$/);
    await ctx.close();
  });
  test('แตะ "งาน" ในแผ่น = ไปหน้าเลือกแอป (จากหมวดอื่นและจากหน้างานเอง) · อยู่หน้าเลือกแอปแล้ว = ปิดแผ่น · ปุ่ม "เลือกแอป" ที่เคยตั้งไว้ในแถบล่างยังใช้ได้', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE, { init: ([k, v]) => localStorage.setItem(k, v), arg: [KEY, '["home","apps"]'] });
    for (const url of ['/budget.html', '/compare.html']) {
      await page.goto(url);
      await openIt(page);
      await page.locator('.ome-sheet-areas [data-area="work"]').tap();
      await expect(page, url).toHaveURL(/apps\.html$/);
    }
    await expect(page.locator('.ome-tabbar [aria-current="page"]')).toHaveAttribute('data-tab', 'work');
    await openIt(page);
    await page.locator('.ome-sheet-areas [data-area="work"]').tap();
    await shut(page);
    await expect(page).toHaveURL(/apps\.html$/);
    await ctx.close();
  });
  for (const [name, vp] of Object.entries({ 'iPhone ตั้ง': PHONE, 'iPhone นอน': PHONE_L, 'iPad ตั้ง': PAD, 'iPad นอน': PAD_L })) {
    test(name + ': อยู่เหนือแถบล่าง ในจอ กว้าง ≤ 640 กลางจอ · เป้ากด ≥ 40px · รายการสุดท้ายเลื่อนถึง', async ({ browser }) => {
      const { ctx, page } = await touch(browser, vp);
      await page.goto('/cad.html'); // หมวดงาน = รายการมากสุด
      await openIt(page);
      const s = await sheet(page).boundingBox(), b = await bar(page).boundingBox();
      expect(Math.abs(s.y + s.height - b.y)).toBeLessThanOrEqual(1);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.width).toBe(Math.min(640, vp.width));
      expect(Math.round(s.x + s.width / 2)).toBe(vp.width / 2);
      const small = await page.locator('.ome-sheet a,.ome-sheet button').evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.width < 40 || r.height < 40); }).map((e) => e.outerHTML.slice(0, 80)));
      expect(small).toEqual([]);
      await page.locator('.ome-sheet-grid').evaluate((e) => { e.scrollTop = e.scrollHeight; });
      const last = await page.locator('.ome-sheet-grid a').last().boundingBox();
      expect(last.y + last.height).toBeLessThanOrEqual(b.y);
      await expect(page.locator('.ome-tabbar [aria-current="page"]')).toHaveCount(0);
      await ctx.close();
    });
  }
  test('ปิด: แตะนอกแผ่น / กดเมนูซ้ำ / Esc / ปัดลง — ปัดนิดเดียวไม่ปิด · หน้าหลังไม่เลื่อน', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/budget.html');
    await openIt(page);
    await page.touchscreen.tap(195, 100); await shut(page);
    await openIt(page); await menuBtn(page).tap(); await shut(page);
    await openIt(page); await page.keyboard.press('Escape'); await shut(page);
    await expect(menuBtn(page)).toHaveAttribute('aria-expanded', 'false');
    const cdp = await ctx.newCDPSession(page);
    const swipe = async (y, d) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y }] });
      for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: y + d * i / 6 }] }); await page.waitForTimeout(30); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await openIt(page);
    const top = (await sheet(page).boundingBox()).y;
    await swipe(top + 10, 20);
    await expect(sheet(page)).toHaveClass(/open/);
    await swipe(top + 200, -150); // กริดที่ไม่ยาวเกินแผ่น: ปัดขึ้นไม่ทำอะไร
    await expect(sheet(page)).toHaveClass(/open/);
    await page.waitForTimeout(400);
    expect((await sheet(page).boundingBox()).y).toBe(top);
    await swipe(top + 10, 200);
    await shut(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await ctx.close();
  });
  test('โฟกัส: อยู่ในแผ่นเมื่อ Tab วน · ปิดแล้วกลับปุ่มเมนู · ค้นหาเปิด palette · สลับธีมในแผ่น', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/index.html');
    await menuBtn(page).focus();
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toBeFocused();
    const n = await page.locator('.ome-sheet a:visible,.ome-sheet button:visible').count();
    for (let i = 0; i < n + 2; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement.closest('.ome-sheet'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(menuBtn(page)).toBeFocused();
    await openIt(page);
    await page.locator('.ome-sheet .ome-theme-toggle').tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.locator('.ome-sheet-find').tap();
    await shut(page);
    await expect(page.locator('.ome-pal')).toBeVisible();
    await ctx.close();
  });
  test('หน้า app: ปุ่มแชทอยู่ในแผ่นและเปิดแผงได้ · หน้าที่ซ่อนแชทไม่มี · เอา "วันนี้" ออกจากแถบ = มีปุ่มกลับหน้าแรกในแผ่น', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE, { init: ([k, v]) => localStorage.setItem(k, v), arg: [KEY, '["finance"]'] });
    const chat = page.locator('.ome-sheet').getByRole('button', { name: 'ผู้ช่วย AI' });
    await page.goto('/cad.html');
    await expect(page.locator('.ome-ai-fab')).toBeAttached();
    await openIt(page);
    await expect(page.locator('.ome-sheet-head a[href$="index.html"]')).toBeVisible();
    await chat.tap();
    await expect(page.locator('.ome-ai-panel')).toBeVisible();
    await page.goto('/word-pro.html');
    await expect(page.locator('.ome-ai-fab')).toBeAttached();
    await openIt(page);
    await expect(chat).toBeHidden();
    await ctx.close();
  });
  test('จอสัมผัสไม่มีปุ่ม ☰ บนแถบบน · คอมใช้ลิ้นชักซ้ายเดิม', async ({ page, browser }) => {
    const t = await touch(browser, PAD);
    await t.page.goto('/index.html');
    await expect(bar(t.page)).toBeVisible();
    await expect(t.page.locator('.ome-hamburger')).toBeHidden();
    await t.ctx.close();
    await prepare(page);
    await page.goto('/index.html');
    await page.locator('.ome-hamburger').click();
    await expect(page.locator('.ome-drawer')).toHaveClass(/open/);
    await expect(page.locator('.ome-sheet')).toHaveCount(0);
  });
});

test.describe('กล่องสรุปจำนวนคี่บนจอแคบ', () => {
  test('รวมเป็นกล่องเดียว เรียงแถว ตัวเลขไม่ตัดกลาง (ยอดหลักสิบล้าน จอ 360) · จอกว้างแถวเดียว', async ({ page }) => {
    await prepare(page);
    for (const [file, sel] of [['budget.html', '.kpi-grid'], ['tax.html', '#txKpi'], ['health.html', '#kpis']]) {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto('/' + file);
      const grid = page.locator(sel).first();
      await expect(grid.locator('.kpi').nth(2)).toBeVisible();
      const r = await grid.evaluate((g) => {
        g.querySelectorAll('.kpi-value').forEach((v) => { v.textContent = '−฿12,345,678'; });
        const k = [...g.querySelectorAll('.kpi')], box = g.getBoundingClientRect();
        return { xs: new Set(k.map((e) => e.getBoundingClientRect().left)).size, bg: k.map((e) => getComputedStyle(e).backgroundColor),
          bad: [...g.querySelectorAll('.kpi-value')].filter((v) => { const q = document.createRange(); q.selectNodeContents(v); const b = q.getBoundingClientRect(); return q.getClientRects().length > 1 || b.right > box.right || b.left < box.left; }).length };
      });
      expect(r.xs, file).toBe(1);
      expect(new Set(r.bg), file).toEqual(new Set(['rgba(0, 0, 0, 0)']));
      expect(r.bad, file).toBe(0);
      await page.setViewportSize({ width: 1280, height: 800 });
      expect(await grid.locator('.kpi').evaluateAll((e) => new Set(e.map((x) => x.getBoundingClientRect().top)).size), file).toBe(1);
    }
  });
});

test.describe('ป้าย', () => {
  test('ทุกหน้าที่เลือกได้ × ไทย/อังกฤษ: คำเดียว บรรทัดเดียว ไม่ถูกตัดที่จอ 360px แม้ตัวอักษรใหญ่ขึ้น 20% · ขนาดเดียวกัน', async ({ browser }) => {
    const { ctx, page } = await touch(browser, { width: 360, height: 740 });
    for (const file of ['index.html', 'cad.html']) {
      await page.goto('/' + file);
      const bad = await page.evaluate(async (key) => {
        const w = /** @type {any} */ (window), out = [], de = document.documentElement;
        await document.fonts.ready;
        de.style.setProperty('--ome-tb-fs', '14.4px');
        const keys = [...document.querySelectorAll('.ome-tabbar-pick:first-child option')].map((o) => /** @type {HTMLOptionElement} */ (o).value);
        const max = document.querySelector('.ome-tabbar').getBoundingClientRect();
        for (const l of ['en', 'th']) for (const k of keys) {
          localStorage.setItem(key, JSON.stringify([k]));
          w.OME_LANG.set(l === 'th' ? 'en' : 'th'); w.OME_LANG.set(l);
          document.querySelectorAll('.ome-tabbar-item').forEach((el, i) => {
            const tx = /** @type {HTMLElement} */ (el.querySelector('.tx')), r = document.createRange();
            tx.style.fontWeight = '700';
            r.selectNodeContents(tx);
            const b = r.getBoundingClientRect(), cs = getComputedStyle(tx);
            if (b.width > el.clientWidth || r.getClientRects().length !== 1 || b.bottom > max.bottom || el.querySelector('.ic').getBoundingClientRect().top < max.top || cs.fontSize !== (l === 'en' ? '12.6px' : '14.4px') || (i === 0 && /\s/.test(tx.textContent))) out.push(l + ' ' + k + ' "' + tx.textContent + '" ' + Math.round(b.width));
          });
        }
        return keys.length > 40 ? [...new Set(out)] : ['อ่านรายการไม่ได้'];
      }, KEY);
      expect(bad, file).toEqual([]);
    }
    await ctx.close();
  });
  test('ปุ่มที่เลือกต่างด้วยสี/น้ำหนักเท่านั้น ไม่มีพื้น กรอบ หรือเงา', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/index.html');
    const st = await page.locator('.ome-tabbar-item').evaluateAll((els) => els.map((e) => [e, e.querySelector('.ic'), e.querySelector('.tx')].map((x) => { const c = getComputedStyle(x); return [c.backgroundColor, c.borderTopWidth, c.boxShadow, c.fontSize].join('|'); }).join(' / ')));
    expect(new Set(st).size).toBe(1);
    const col = await page.locator('.ome-tabbar-item').evaluateAll((els) => els.map((e) => getComputedStyle(e).color + getComputedStyle(e).fontWeight));
    expect(col[0]).not.toBe(col[1]);
    await ctx.close();
  });
});

test.describe('เปลี่ยนปุ่ม', () => {
  test('เลือกจาก MENU ในแผงตั้งค่า · เลือกซ้ำ = สลับที่ · จำหลังโหลดใหม่ · กลับค่าเริ่มต้น', async ({ browser }) => {
    const { ctx, page, errors } = await touch(browser, PHONE);
    await page.goto('/index.html');
    expect(await stored(page)).toBe(null); // ยังไม่เปลี่ยน = ไม่เขียนคีย์
    await page.locator('#omeGearBtn').tap();
    await page.locator('button.ome-tabbar-set').tap();
    const sel = page.locator('.ome-tabbar-pick select');
    await expect(sel).toHaveCount(4);
    // ทุกหน้าที่เมนูลิงก์ไปเลือกได้
    const n = await page.evaluate(() => { let c = 0; (function w(a) { a.forEach((x) => { if (x.href && x.status !== 'soon') c++; if (x.children) w(x.children); }); })(/** @type {any} */ (window).OME_MENU); return c; });
    await expect(sel.first().locator('option')).toHaveCount(n);
    await sel.nth(3).selectOption('finance');
    expect(await tabs(page)).toEqual(['home', 'classroom-law', 'language', 'finance']);
    await sel.nth(0).selectOption('language');
    expect(await tabs(page)).toEqual(['language', 'classroom-law', 'home', 'finance']);
    await expect(sel.nth(2)).toHaveValue('home');
    await page.reload();
    expect(await tabs(page)).toEqual(['language', 'classroom-law', 'home', 'finance']);
    await page.locator('#omeGearBtn').tap();
    await page.locator('button.ome-tabbar-set').tap();
    await page.locator('#omeTabbarSet > button').tap();
    expect(await tabs(page)).toEqual(DEFAULT);
    expect(errors).toEqual([]);
    await ctx.close();
  });
  test('ข้อมูลเสีย/รายการที่ไม่มีแล้ว/ซ้ำ = ค่าเริ่มต้นเฉพาะช่องนั้น ไม่มีปุ่มซ้ำ', async ({ browser }) => {
    for (const [val, want] of [
      ['{bad', DEFAULT], ['{"a":1}', DEFAULT], ['["toString",null,3]', DEFAULT],
      ['["stock","gone","language","language"]', ['stock', 'classroom-law', 'language', 'home']],
    ]) {
      const { ctx, page } = await touch(browser, PHONE, { init: ([k, v]) => localStorage.setItem(k, v), arg: [KEY, val] });
      await page.goto('/credits.html');
      await expect(bar(page)).toBeVisible();
      expect(await tabs(page), String(val)).toEqual(want);
      await ctx.close();
    }
  });
  test('ซิงก์ 2 เครื่อง: อีกเครื่องเปลี่ยนสด ไม่เด้งแถบ "โหลดใหม่"', async ({ browser }) => {
    const SYNC = 'http://localhost:8155';
    await fetch(SYNC + '/__reset', { method: 'POST' });
    const init = () => { /** @type {any} */ (window).TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 }; };
    const A = await touch(browser, PHONE, { baseURL: SYNC, init }), B = await touch(browser, PAD, { baseURL: SYNC, init });
    const sync = (p) => p.evaluate(() => /** @type {any} */ (window).TanotData.syncNow().then((s) => s.state));
    for (const d of [A, B]) await d.page.goto('/index.html');
    await A.page.locator('#omeGearBtn').tap();
    await A.page.locator('button.ome-tabbar-set').tap();
    await A.page.locator('.ome-tabbar-pick select').nth(1).selectOption('health');
    expect(await sync(A.page)).toBe('ok');
    expect(await sync(B.page)).toBe('ok');
    await expect.poll(() => tabs(B.page)).toEqual(['home', 'health', 'language', 'stock']);
    await expect(B.page.locator('#tanot-sync-bar')).toHaveCount(0);
    await A.ctx.close(); await B.ctx.close();
  });
  test('registry: ซิงก์ทั้งก้อน', () => {
    expect(fs.readFileSync(path.join(ROOT, 'data-registry.js'), 'utf8')).toMatch(/key: 'tanot:nav:tabs', kind: 'sync' \}/);
  });
});

test.describe('ซ่อน', () => {
  const lift = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ome-tb-h').trim());
  test('แป้นพิมพ์เปิด (visualViewport เตี้ยลง) = ซ่อน · ปิด = กลับมา · ซูมด้วยนิ้วไม่นับ', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/index.html');
    const vv = (h, s) => page.evaluate(([a, b]) => {
      const v = window.visualViewport;
      Object.defineProperty(v, 'height', { configurable: true, value: a }); Object.defineProperty(v, 'scale', { configurable: true, value: b });
      v.dispatchEvent(new Event('resize'));
    }, [h, s]);
    await vv(500, 1);
    await expect(bar(page)).toBeHidden();
    expect(await lift(page)).toBe('0px');
    await vv(844, 1);
    await expect(bar(page)).toBeVisible();
    await vv(422, 2);
    await expect(bar(page)).toBeVisible();
    await ctx.close();
  });
  for (const [file, cls] of [['classroom-law.html', 'lr-on'], ['word-pro.html', 'cra-max'], ['excel-pro.html', 'cra-kb'], ['cad-pro.html', 'cra-max']]) {
    test(file + ' html.' + cls + ' = ซ่อนและคืนพื้นที่', async ({ browser }) => {
      const { ctx, page } = await touch(browser, PHONE);
      await page.goto('/' + file);
      await expect(bar(page)).toBeVisible();
      await page.evaluate((c) => document.documentElement.classList.add(c), cls);
      await expect(bar(page)).toBeHidden();
      if (cls !== 'lr-on') expect(await page.evaluate(() => Math.round(document.querySelector('.page').getBoundingClientRect().bottom))).toBe(844);
      await page.evaluate((c) => document.documentElement.classList.remove(c), cls);
      await expect(bar(page)).toBeVisible();
      await ctx.close();
    });
  }
  test('คลาสที่ใช้ซ่อนยังเป็นตัวที่หน้าเหล่านั้นตั้งจริง', () => {
    expect(fs.readFileSync(path.join(ROOT, 'classroom-law.js'), 'utf8')).toContain("classList.add('lr-on')");
    const craft = fs.readFileSync(path.join(ROOT, 'craft-app.js'), 'utf8');
    expect(craft).toContain("toggle('cra-max')");
    expect(craft).toContain("toggle('cra-kb'");
  });
  test('พิมพ์ = ไม่มีแถบ ไม่มีที่เว้น · Fullscreen API = ซ่อน', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/budget.html');
    await page.emulateMedia({ media: 'print' });
    await expect(bar(page)).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe('0px');
    await page.emulateMedia({ media: 'screen' });
    await expect(bar(page)).toBeVisible();
    await page.evaluate(() => { document.body.addEventListener('click', () => document.querySelector('main').requestFullscreen(), { once: true }); });
    await page.locator('h1').first().click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await expect(bar(page)).toBeHidden();
    await ctx.close();
  });
  test('เลื่อนลง = หลบ · เลื่อนขึ้น/สุดหน้า = โผล่ · ความสูงหน้าไม่เปลี่ยน · reduced-motion ไม่มีแอนิเมชัน', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/budget.html');
    await page.waitForLoadState('load');
    const h = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await h();
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(bar(page)).toHaveClass(/\boff\b/);
    expect(await h()).toBe(before);
    await page.evaluate(() => window.scrollBy(0, -40));
    await expect(bar(page)).not.toHaveClass(/\boff\b/);
    await page.evaluate(() => window.scrollBy(0, 100));
    await expect(bar(page)).toHaveClass(/\boff\b/);
    await page.evaluate(() => window.scrollTo(0, 1e6));
    await expect(bar(page)).not.toHaveClass(/\boff\b/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await bar(page).evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBeLessThan(0.01);
    await ctx.close();
  });
});

test.describe('หน้า app', () => {
  for (const file of ['word-pro.html', 'cad.html', 'slides.html', 'maintenance.html']) {
    test(file + ': พื้นที่ทำงานไม่เล็กกว่าตอนไม่มีแถบ · ค้นหา/ธีม/ตั้งค่าอยู่ในแผ่นเมนู', async ({ browser }) => {
      for (const vp of [PHONE, PHONE_L, PAD]) {
        const { ctx, page } = await touch(browser, vp);
        await page.goto('/' + file);
        await expect(bar(page)).toBeVisible();
        const size = () => page.evaluate(() => { const e = document.querySelector('.page'), r = e.getBoundingClientRect(), c = getComputedStyle(e); return { bottom: r.bottom, h: r.height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) }; });
        const on = await size();
        expect(on.bottom).toBeLessThanOrEqual((await bar(page).boundingBox()).y + 0.5);
        await page.evaluate(() => document.documentElement.classList.remove('ome-tb'));
        expect(on.h).toBeGreaterThanOrEqual((await size()).h);
        await page.evaluate(() => document.documentElement.classList.add('ome-tb'));
        await page.locator('.ome-tabbar button').tap();
        await page.locator('.ome-sheet').getByRole('button', { name: 'ตั้งค่า', exact: true }).tap();
        await expect(page.locator('.ome-sheet')).not.toHaveClass(/open/);
        await expect(page.locator('.ome-settings-panel')).toHaveClass(/open/);
        const p = await page.locator('.ome-settings-panel').boundingBox();
        expect(p.y + p.height).toBeLessThanOrEqual((await bar(page).boundingBox()).y);
        await ctx.close();
      }
    });
  }
});

test.describe('ไม่ทับกัน — ทุกหน้าในเมนู', () => {
  for (const p of Object.keys(NO_NAV)) {
    test(p + ' (เกมเต็มจอ): ไม่มีแถบ', async ({ browser }) => {
      const { ctx, page } = await touch(browser, PHONE_L);
      await page.goto('/' + p);
      await expect(page.locator(NO_NAV[p].back)).toBeVisible();
      await expect(bar(page)).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.classList.contains('ome-tb'))).toBe(false);
      await ctx.close();
    });
  }
  for (const p of menuPages().filter((x) => !NO_NAV[x])) {
    test(p, async ({ browser }) => {
      for (const vp of [PHONE, PHONE_L, PAD]) {
        const { ctx, page } = await touch(browser, vp);
        await page.goto('/' + p);
        await page.waitForLoadState('load');
        await expect(page.locator('.ome-ai-fab')).toBeAttached();
        if (/languages|classroom-(business|engineering)/.test(p)) await expect(page.locator('#root > *').first()).toBeVisible();
        await page.addScriptTag({ path: AUDIT_JS });
        const res = await page.evaluate(() => {
          const w = /** @type {any} */ (window), barEl = document.querySelector('.ome-tabbar'), out = { bad: [], fab: [], overflow: 0 };
          /** @type {HTMLElement} */ (barEl).style.transition = 'none';
          const de = document.documentElement;
          window.scrollTo(0, de.scrollHeight);
          document.querySelectorAll('body *').forEach((el) => { if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight; });
          barEl.classList.remove('off');
          const top = barEl.getBoundingClientRect().top;
          // ของกดได้ที่จุดกึ่งกลางอยู่ใต้แถบทั้งที่เลื่อนสุดแล้ว (ไม่นับส่วนที่กล่องเลื่อน/กล่องตัดบังไว้เอง)
          document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab]').forEach((el) => {
            if (el.closest('.ome-tabbar,.ome-drawer,.ome-settings-panel,.ome-ai-panel,dialog')) return;
            const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
            if (!r.width || !r.height || cs.visibility === 'hidden' || r.bottom <= top + 1 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return;
            for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
              if (getComputedStyle(a).overflowY !== 'visible' && a.getBoundingClientRect().bottom <= top + 1) return;
            }
            out.bad.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom));
          });
          if (!document.querySelector('.ome-nav-right > .ome-ai-fab')) out.bad.push('ปุ่มแชทไม่อยู่บนแถบบน');
          if (innerWidth <= 700) out.fab = w.__tanotAudit.mobile({}).mobileFabOverlap;
          out.overflow = de.scrollWidth - innerWidth;
          return out;
        });
        expect(res.bad, vp.width + ': อยู่ใต้แถบ').toEqual([]);
        expect(res.fab, vp.width + ': ปุ่มแชททับ').toEqual([]);
        expect(res.overflow, vp.width + ': ล้นแนวนอน').toBeLessThanOrEqual(0);
        await ctx.close();
      }
    });
  }
  test('toast · แถบโหลดใหม่ของการซิงก์ · แผงแชท อยู่เหนือแถบ', async ({ browser }) => {
    for (const vp of [PHONE, PHONE_L, PAD]) {
      const { ctx, page } = await touch(browser, vp);
      await page.goto('/index.html');
      await page.evaluate(() => /** @type {any} */ (window).tanotToast('ทดสอบ', 'ok'));
      await page.locator('.ome-ai-fab').tap();
      const top = (await bar(page).boundingBox()).y;
      for (const s of ['.toast', '.ome-ai-panel']) {
        const r = await page.locator(s).boundingBox();
        expect(r.y + r.height, s).toBeLessThanOrEqual(top);
        expect(r.y, s).toBeGreaterThanOrEqual(0);
      }
      await ctx.close();
    }
    expect(fs.readFileSync(path.join(ROOT, 'tanot-data.js'), 'utf8')).toContain('bottom:calc(16px + var(--ome-tb-space,0px))');
    expect(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8')).toContain('bottom:var(--ome-tb-space,0px);z-index:99999');
  });
});
