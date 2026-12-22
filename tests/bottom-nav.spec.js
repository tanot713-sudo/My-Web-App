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
      await expect(page.locator('.ome-footer')).toBeAttached();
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
  test('ปุ่มเมนูเปิดลิ้นชักเดิม · aria-expanded · สลับอังกฤษสด', async ({ browser }) => {
    const { ctx, page } = await touch(browser, PHONE);
    await page.goto('/index.html');
    const btn = page.locator('.ome-tabbar button');
    await btn.tap();
    await expect(page.locator('.ome-drawer')).toHaveClass(/open/);
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(() => window.OME_LANG.set('en'));
    await expect(page.locator('.ome-tabbar-item')).toHaveText(['Today', 'Law', 'Language', 'Stocks', 'Menu']);
    await expect(bar(page)).toHaveAttribute('aria-label', 'Bottom bar');
    await ctx.close();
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
    await expect(page.locator('.ome-ai-fab')).toBeHidden(); // แผงยาวถึงมุมปุ่มแชทบนจอเตี้ย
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
    test(file + ': พื้นที่ทำงานไม่เล็กกว่าตอนไม่มีแถบ · ค้นหา/ธีม/ตั้งค่าอยู่ในลิ้นชัก', async ({ browser }) => {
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
        await page.locator('.ome-drawer #omeGearBtn').tap();
        await expect(page.locator('.ome-drawer')).not.toHaveClass(/open/);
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
          document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab],.ome-footer').forEach((el) => {
            if (el.closest('.ome-tabbar,.ome-drawer,.ome-settings-panel,.ome-ai-panel,dialog')) return;
            const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
            if (!r.width || !r.height || cs.visibility === 'hidden' || r.bottom <= top + 1 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return;
            for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
              if (getComputedStyle(a).overflowY !== 'visible' && a.getBoundingClientRect().bottom <= top + 1) return;
            }
            out.bad.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom));
          });
          const f = document.querySelector('.ome-ai-fab').getBoundingClientRect();
          if (f.width && f.bottom > top - 8) out.bad.push('fab ' + f.bottom);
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
