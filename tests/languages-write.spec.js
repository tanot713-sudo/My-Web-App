// @ts-check
// ฝึกเขียนตัวอักษร/คำศัพท์ของหน้าภาษา: กรอบเดียวแบบเดียวกันทุกภาษา ตรวจได้จริงทั้งตัวเล็ก คำ และตัวที่ไม่มีข้อมูลขีด, คิวไม่ข้ามคำ
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pen } = require('../lang-calc.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'languages.html'), 'utf8');
const data = (id) => JSON.parse(html.match(new RegExp('<script id="' + id + '"[^>]*>([\\s\\S]*?)</script>'))[1]);
// ช่องเขียนอ่าน window.LANG_STROKES จาก lang-strokes.js · เทสต์หน้าเว็บฉีดชุดตัวอย่างเล็กๆ แทนไฟล์จริง
const SAMPLE = require('./lang-strokes-sample.json');
const REAL = path.join(__dirname, '..', 'lang-strokes.js');
if (fs.existsSync(REAL)) require(REAL);
const ALL_STROKES = /** @type {any} */ (globalThis).LANG_STROKES || SAMPLE;
const ALL = { 'lang-en': 'อังกฤษ', 'lang-jp': 'ญี่ปุ่น', 'lang-cn': 'จีนกลาง', 'lang-yue': 'จีนกวางตุ้ง', 'lang-kr': 'เกาหลี', 'lang-de': 'เยอรมัน', 'lang-in': 'อินเดีย (ฮินดี)', 'lang-fr': 'ฝรั่งเศส', 'lang-it': 'อิตาลี', 'lang-mm': 'พม่า', 'lang-kh': 'กัมพูชา', 'lang-la': 'ลาว', 'lang-vn': 'เวียดนาม', 'lang-my': 'มาเลเซีย', 'lang-ar': 'อาหรับ', 'lang-es': 'สเปน', 'lang-pt': 'โปรตุเกส (บราซิล)', 'lang-ru': 'รัสเซีย' };

test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });

async function open(page, lang, { srs, dark, word, strokes = SAMPLE } = {}) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort()); // ไม่มีข้อมูลขีดจาก CDN = เหมือนออฟไลน์
  await page.route('**/lang-strokes.js', (r) => (strokes ? r.fulfill({ contentType: 'text/javascript', body: 'window.LANG_STROKES=' + JSON.stringify(strokes) }) : r.abort()));
  await page.addInitScript(([s, d]) => {
    if (s) localStorage.setItem('lang-practice:srs', JSON.stringify(s));
    if (d) localStorage.setItem('ome:theme', 'dark');
    Element.prototype.setPointerCapture = function () {};
    // ลากเส้น พิกัด 0–1 ของช่อง
    window.drawOn = (el, pts) => {
      const r = el.getBoundingClientRect(), id = (window.__pid = (window.__pid || 10) + 1);
      const x0 = r.left + el.clientLeft, y0 = r.top + el.clientTop, w = el.clientWidth || r.width, h = el.clientHeight || r.height;
      const go = (t, p) => el.dispatchEvent(new PointerEvent('pointer' + t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: true, clientX: x0 + p[0] * w, clientY: y0 + p[1] * h }));
      go('down', pts[0]); pts.slice(1).forEach((p) => go('move', p)); go('up', pts[pts.length - 1]);
    };
    // รอยลากตามตัวอักษรที่เห็นบน canvas จริง (ทำเส้นให้บางด้วย Zhang–Suen) → รายการเส้น พิกัด 0–1
    window.pathsOf = (cv) => {
      const w = cv.clientWidth, h = cv.clientHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(cv, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h), full = m;
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
      const N = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1], dots = [];
      const lab = new Int32Array(w * h); let L = 0;
      for (let i = 0; i < full.length; i++) if (full[i] && !lab[i]) {
        const q = [i]; lab[i] = ++L; let sx = 0, sy = 0, n = 0;
        while (q.length) { const k = q.pop(); sx += k % w; sy += Math.floor(k / w); n++; N.forEach((o) => { if (full[k + o] && !lab[k + o]) { lab[k + o] = L; q.push(k + o); } }); }
        dots.push([sx / n / w, sy / n / h]);
      }
      const s = Uint8Array.from(m);
      for (let on = true; on;) {
        on = false;
        for (const odd of [0, 1]) {
          const del = [];
          for (let i = w; i < s.length - w; i++) {
            if (!s[i]) continue;
            const p = N.map((o) => s[i + o]), b = p.reduce((a, v) => a + v, 0);
            let a = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) a++;
            if (b < 2 || b > 6 || a !== 1) continue;
            if (odd ? (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6]) : (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6])) continue;
            del.push(i);
          }
          del.forEach((i) => { s[i] = 0; on = true; });
        }
      }
      const O = [-w, 1, w, -1, -w - 1, -w + 1, w + 1, w - 1], near = (i) => O.map((o) => i + o).filter((j) => s[j]);
      const px = [...s.keys()].filter((i) => s[i]).sort((a, b) => (near(a).length === 1 ? 0 : 1) - (near(b).length === 1 ? 0 : 1));
      const seen = new Set(), out = [], hit = new Set();
      for (const st of px) {
        if (seen.has(st)) continue;
        const p = [st]; seen.add(st);
        for (let c0 = st; ;) { const n = near(c0).find((j) => !seen.has(j)); if (n === undefined) break; seen.add(n); p.push(n); c0 = n; }
        if (p.length > 6) { hit.add(lab[st]); out.push(p.map((i) => [(i % w) / w, Math.floor(i / w) / h])); }
      }
      return { lines: out, dots: dots.filter((_, k) => !hit.has(k + 1)) };
    };
  }, [srs, dark]);
  await page.goto('/languages.html');
  const tab = page.locator('[data-k="railLang"]').filter({ hasText: lang });
  await expect(page.locator('[data-k="rail"]')).toBeVisible();
  if (await tab.count()) await tab.click(); else await page.locator('[data-k="railMore"]').selectOption({ label: lang });
  await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
  await page.locator('[data-k="tab-writing"]').click();
  if (word) await page.locator('[data-k="pool-word"]').click();
  return errs;
}
const draw = (pad, pts) => pad.evaluate((el, p) => window.drawOn(el, p), pts);
const dense = (pts, n = 12) => pts.flatMap((p, i) => (i ? Array.from({ length: n }, (_, k) => [pts[i - 1][0] + (p[0] - pts[i - 1][0]) * (k + 1) / n, pts[i - 1][1] + (p[1] - pts[i - 1][1]) * (k + 1) / n]) : [p]));
const strokePts = (s) => (pen.len(s.points) < 8 ? [s.points[0].map((v) => v / 100)] : dense(s.points.map((p) => [p[0] / 100, p[1] / 100])));
const shaky = (pts, amp = 0.01) => pts.map((p, i) => [p[0] + Math.sin(i / 6) * amp, p[1] + Math.cos(i / 7) * amp]);
async function writeAll(pad, ch, lang) {
  for (const [i, s] of pen.strokesFor(ch, lang, SAMPLE).strokes.entries()) {
    await draw(pad, shaky(strokePts(s)));
    await expect(pad.locator('[data-k="done"]')).toHaveCount(i + 1);
  }
}

test('อังกฤษ: เปิดแล้วลากได้ทันทีในกรอบที่มีเงากับจุดเริ่ม ตัวเล็กก็ตรวจทีละขีด', async ({ page }) => {
  const errs = await open(page, 'อังกฤษ');
  const pads = page.locator('[data-k="stroke-pad"]');
  await expect(pads).toHaveCount(2); // A กับ a · ยังไม่ได้กดดูคำอ่าน
  await expect(pads.first().locator('[data-k="ghost"], [data-k="start"]')).toHaveCount(2);
  await writeAll(pads.nth(0), 'A', 'lang-en');
  await writeAll(pads.nth(1), 'a', 'lang-en');
  await expect(page.getByText('ถูกทุกขีดเลย!')).toHaveCount(2);
  await page.locator('[data-k="reveal"]').click(); // ดูคำอ่านแล้วเส้นที่เขียนไว้ไม่หาย
  await expect(pads.nth(1).locator('[data-k="done"]')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('ลากผิดขีดเดิม 2 ครั้ง = ขีดนั้นวาดให้ดูในช่อง แล้วลากต่อได้ และนับจำนวนที่พลาด', async ({ page }) => {
  await open(page, 'อังกฤษ');
  const pad = page.locator('[data-k="stroke-pad"]').first(), wrong = dense([[0.1, 0.05], [0.9, 0.05]]);
  await draw(pad, wrong);
  await expect(page.getByText('ยังไม่ตรง ลากใหม่อีกครั้ง')).toBeVisible();
  await expect(pad.locator('[data-k="show"]')).toHaveCount(0);
  await draw(pad, wrong);
  await expect(pad.locator('[data-k="show"]')).toHaveCount(1);
  await expect(pad.locator('[data-k="show"]')).toHaveCount(0);
  await writeAll(pad, 'A', 'lang-en');
  await expect(page.getByText('พลาด 2 ครั้งระหว่างทาง')).toBeVisible();
});

test('ดู = เล่นทีละขีดในกรอบเดิมแล้วกลับมาเขียนต่อเอง · ซ่อนเงาได้', async ({ page }) => {
  await open(page, 'รัสเซีย');
  const pad = page.locator('[data-k="stroke-pad"]').first();
  await page.locator('[data-k="pad-watch"]').first().click();
  await expect(pad.locator('[data-k="show"]')).toHaveCount(1);
  await expect(pad.locator('[data-k="done"]')).toHaveCount(2); // А: ขีดที่ 3 กำลังวาด
  await expect(page.locator('[data-k="pad-write"]').first()).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-k="pad-hide"]').click();
  await expect(pad.locator('[data-k="ghost"], [data-k="start"]')).toHaveCount(0);
  await writeAll(pad, 'А', 'lang-ru');
});

test('เกาหลี: พยัญชนะคู่ตรวจทีละขีดได้', async ({ page }) => {
  const now = Date.now(), srs = {};
  for (let i = 0; i < 40; i++) if (i !== 14) srs[`lang-kr::script::${i}`] = { dueAt: now + 9e8 };
  await open(page, 'เกาหลี', { srs });
  await expect(page.locator('.lp-word')).toHaveText('ㄲ'); // ตัวแรกที่ยังไม่มีการ์ด
  await expect(page.locator('.lp-count')).toHaveText('15/40');
  await writeAll(page.locator('[data-k="stroke-pad"]'), 'ㄲ', 'lang-kr');
  await expect(page.getByText('ถูกทุกขีดเลย!')).toBeVisible();
});

test('M N: เสาแรกลากขึ้นหรือลงก็ได้ แยกขีดหรือต่อเนื่องก็นับว่าถูก', async ({ page }) => {
  const now = Date.now(), srs = {};
  for (let i = 0; i < 26; i++) if (i !== 12) srs[`lang-en::script::${i}`] = { dueAt: now + 9e8 };
  await open(page, 'อังกฤษ', { srs });
  await expect(page.locator('.lp-word')).toHaveText('Mm');
  const pad = page.locator('[data-k="stroke-pad"]').first(), msg = page.locator('[data-k="pad-msg"]').first();
  const { strokes, alts } = pen.strokesFor('M', 'lang-en', SAMPLE), up = strokes[0].points.slice(0, 2);
  const ways = [strokes, ...alts, [{ points: up }, alts[0][1]]];
  for (const w of ways) {
    await page.locator('[data-k="pad-write"]').first().click();
    for (const s of w) await draw(pad, shaky(strokePts(s)));
    await expect(msg).toHaveText('ถูกทุกขีดเลย!');
  }
  await page.locator('[data-k="pad-write"]').first().click();
  await draw(pad, strokePts({ points: [...strokes[0].points].reverse() })); // ทั้งตัวย้อนจากขวา = ผิด
  await expect(msg).toHaveText('ยังไม่ตรง ลากใหม่อีกครั้ง');
});

test('คำศัพท์: ให้คะแนนแล้วไปคำถัดไปทีละคำ ไม่ข้าม จำนวนข้อไม่ขยับ', async ({ page }) => {
  await open(page, 'อังกฤษ', { word: true });
  const total = (await page.locator('.lp-count').textContent()).split('/')[1];
  for (const [i, w] of ['one', 'two', 'three', 'water'].entries()) {
    await expect(page.locator('.lp-word')).toHaveText(w);
    await expect(page.locator('.lp-count')).toHaveText(`${i + 1}/${total}`);
    await page.locator('[data-k="reveal"]').click();
    await page.locator('[data-k="rate3"]').click();
  }
});

test('คำยาว: เขียนทีละตัวในช่องใหญ่ ครบแล้วเลื่อนไปตัวถัดไปเอง', async ({ page }) => {
  await open(page, 'อังกฤษ', { word: true });
  for (let i = 0; i < 2; i++) { await page.locator('[data-k="reveal"]').click(); await page.locator('[data-k="rate3"]').click(); }
  const pad = page.locator('[data-k="stroke-pad"]'), cur = page.locator('[data-k="pad-word"] [aria-current]');
  await expect(pad).toHaveCount(1); // three
  await expect(cur).toHaveText('t');
  await writeAll(pad, 't', 'lang-en');
  await expect(cur).toHaveText('h');
  await expect(pad.locator('[data-k="done"]')).toHaveCount(0);
});

for (const [lang, word] of [['อาหรับ', false], ['อาหรับ', true], ['อินเดีย (ฮินดี)', true], ['เวียดนาม', true]]) {
  test(`${lang}${word ? ' (คำ)' : ''}: ลากตามเงา — มั่ว/ระบายเต็มช่องไม่ผ่าน ลากตามจริงมือสั่นผ่าน`, async ({ page }) => {
    const errs = await open(page, lang, { word });
    if (lang === 'อาหรับ' && !word) { await page.locator('[data-k="reveal"]').click(); await page.locator('[data-k="rate4"]').click(); await expect(page.locator('.lp-word')).toHaveText('ب'); }
    const pad = page.locator('[data-k="trace-pad"]').first();
    await expect(pad).toBeVisible();
    await page.waitForTimeout(300); // ฟอนต์
    const { lines, dots } = await pad.evaluate((el) => window.pathsOf(el));
    const fill = (gap) => { const z = []; for (let y = 0.06, k = 0; y < 0.95; y += gap, k++) z.push([k % 2 ? 0.95 : 0.05, y], [k % 2 ? 0.05 : 0.95, y]); return dense(z, 40); };
    for (const g of [0.03, 0.06, 0.1]) await draw(pad, fill(g));
    let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 8; k++) await draw(pad, dense(Array.from({ length: 8 }, () => [0.1 + rnd() * 0.8, 0.1 + rnd() * 0.8]), 20));
    await expect(pad).not.toHaveAttribute('data-done', 'true');
    await expect(page.getByText('ออกนอกตัวอักษร ลากใหม่อีกครั้ง').first()).toBeVisible();
    await pad.locator('xpath=..').locator('[data-k="pad-write"]').click(); // เริ่มใหม่
    for (const l of lines) await draw(pad, shaky(l, 0.008));
    if (dots.length) await expect(pad).not.toHaveAttribute('data-done', 'true'); // ยังไม่ใส่จุด/วรรณยุกต์ = ยังไม่ครบ
    for (const d of dots) await draw(pad, [d]);
    await expect(pad).toHaveAttribute('data-done', 'true');
    await expect(page.getByText(/^ลากทับครบ (9\d|100)%/)).toBeVisible();
    expect(errs).toEqual([]);
  });
}

test('ข้อมูลขีดโหลดไม่ได้ (ออฟไลน์) = ลากตามเงาแทน ไม่ใช่ข้อความผิดพลาด', async ({ page }) => {
  await open(page, 'ญี่ปุ่น');
  await expect(page.locator('[data-k="trace-pad"]')).toBeVisible();
});

test('ภาษาที่ยังไม่มีชุดข้อมูลไม่มีปุ่ม "ดู" · เพิ่มคีย์ใน LANG_STROKES แล้วเป็นแบบทีละขีดเอง', async ({ page, context }) => {
  await open(page, 'อาหรับ');
  await expect(page.locator('[data-k="trace-pad"]')).toBeVisible();
  await expect(page.locator('[data-k="pad-watch"]')).toHaveCount(0);
  const later = await context.newPage(), strokes = { 'lang-ar': { 'ا': [{ points: [[50, 20], [50, 80]] }] } };
  await open(later, 'อาหรับ', { strokes });
  await expect(later.locator('[data-k="pad-watch"]')).toBeVisible();
  await draw(later.locator('[data-k="stroke-pad"]'), strokePts(pen.strokesFor('ا', 'lang-ar', strokes).strokes[0]));
  await expect(later.getByText('ถูกทุกขีดเลย!')).toBeVisible();
});

test('จุดหลายจุด: แตะจุดไหนก่อนก็ได้ แตะซ้ำจุดเดิมไม่นับ', async ({ page }) => {
  // ث ย่อส่วน: ถ้วย + 3 จุด
  const dot = (x, y) => ({ points: [[x, y], [x + 0.6, y + 0.6]] }), strokes = { 'lang-ar': { 'ا': [{ points: [[69, 38], [70, 50], [50, 57], [30, 50], [29, 42]] }, dot(52.8, 33), dot(42.8, 34), dot(47.9, 27.7)] } };
  await open(page, 'อาหรับ', { strokes });
  const pad = page.locator('[data-k="stroke-pad"]'), done = pad.locator('[data-k="done"]'), st = pen.strokesFor('ا', 'lang-ar', strokes).strokes;
  await draw(pad, strokePts(st[0]));
  for (const [i, k] of [3, 1, 2].entries()) {
    await draw(pad, strokePts(st[k]));
    await expect(done).toHaveCount(i + 2);
    if (i < 2) { await draw(pad, strokePts(st[k])); await expect(done).toHaveCount(i + 2); }
  }
  await expect(page.getByText('ถูกทุกขีดเลย!')).toBeVisible();
});

test('ไม่มีไฟล์ lang-strokes.js = ลากตามเงา หน้าไม่พัง', async ({ page }) => {
  const errs = await open(page, 'อังกฤษ', { strokes: null });
  await expect(page.locator('[data-k="trace-pad"]')).toHaveCount(2);
  expect(errs).toEqual([]);
});

test('ทั้ง 18 ภาษา: ตัวอักษรและคำศัพท์มีช่องที่ตรวจได้ ไม่มีกระดานเปล่า ไม่ล้นจอ', async ({ page }) => {
  test.setTimeout(120000);
  const errs = await open(page, 'อังกฤษ');
  for (const [id, name] of Object.entries(ALL)) {
    for (const pool of ['script', 'word']) {
      if (id !== 'lang-en' || pool === 'word') {
        if (pool === 'script') {
          await page.goto('/languages.html');
          const tab = page.locator('[data-k="railLang"]').filter({ hasText: name });
          await expect(page.locator('[data-k="rail"]')).toBeVisible();
          if (await tab.count()) await tab.first().click(); else await page.locator('[data-k="railMore"]').selectOption({ label: name });
          await page.locator('[data-k="modeMenu"]').evaluateAll((ds) => ds.forEach((d) => { d.open = true; }));
          await page.locator('[data-k="tab-writing"]').click();
        } else await page.locator('[data-k="pool-word"]').click();
      }
      await expect(page.locator('[data-k="write-pad"] :is([data-k="stroke-pad"], [data-k="trace-pad"])').first(), `${name} ${pool}`).toBeVisible();
      expect(await page.locator('[data-k="write-pad"] [data-k="pad"]').count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
    }
  }
  expect(errs).toEqual([]);
});

test('โหมดมืด: เงา ขีดปัจจุบัน และเส้นที่เขียนแล้วต่างจากพื้นชัดเจน', async ({ page }) => {
  await open(page, 'อังกฤษ', { dark: true });
  const pad = page.locator('[data-k="stroke-pad"]').first();
  await draw(pad, strokePts(pen.strokesFor('A', 'lang-en', SAMPLE).strokes[0]));
  await expect(pad.locator('[data-k="done"]')).toHaveCount(1);
  const c = await pad.evaluate((el) => {
    const x = document.createElement('canvas').getContext('2d'), lum = (v) => {
      x.fillStyle = v; x.fillRect(0, 0, 1, 1);
      return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }).reduce((a, n, i) => a + n * [0.2126, 0.7152, 0.0722][i], 0);
    };
    const bg = lum(getComputedStyle(el).backgroundColor), ratio = (v) => { const l = lum(v); return (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05); };
    return { ghost: ratio(getComputedStyle(el.querySelector('[data-k="ghost"] path')).stroke), done: ratio(getComputedStyle(el.querySelector('[data-k="done"]')).stroke) };
  });
  expect(c.ghost).toBeGreaterThan(1.3);
  expect(c.done).toBeGreaterThan(4);
});

test.describe('LangCalc.pen', () => {
  const each = (sets, f) => { for (const id of Object.keys(sets)) for (const ch of Object.keys(sets[id])) f(id, ch, pen.strokesFor(ch, id, sets)); };
  const ink = (s) => (pen.len(s.points) < 8 ? [s.points[0]] : dense(s.points));

  test('ทุกขีดของทุกตัวที่มีข้อมูล: ลากตามแบบมือสั่นผ่าน ลากย้อนทิศไม่ผ่าน', () => {
    let n = 0, back = 0;
    each(ALL_STROKES, (id, ch, { strokes }) => strokes.forEach((s, i) => {
      const sh = ink(s).map((q, j) => [q[0] + 1 + Math.sin(j / 5) * 2, q[1] - 1 + Math.cos(j / 6) * 2]);
      expect(pen.match(sh, strokes, i), `${id} ${ch} ขีด ${i + 1}`).toBe(true); n++;
      if (pen.len(s.points) > 16 && !s.both) { back++; expect(pen.match(ink(s).reverse(), strokes, i), `${id} ${ch} ขีด ${i + 1} ย้อนทิศ`).toBe(false); }
    }));
    expect(n).toBeGreaterThan(40);
    expect(back).toBeGreaterThan(30);
  });

  test('ขยายเต็มกรอบ: ทุกส่วนรวมจุด/เครื่องหมาย/หางอยู่ในช่อง และสัดส่วนไม่เพี้ยน', () => {
    each(ALL_STROKES, (id, ch, f) => {
      const p = f.strokes.flatMap((s) => s.points), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), nib = f.width / 2;
      expect(Math.min(...xs, ...ys) - nib, ch).toBeGreaterThanOrEqual(7);
      expect(Math.max(...xs, ...ys) + nib, ch).toBeLessThanOrEqual(93);
      const raw = ALL_STROKES[id][ch].flatMap((s) => s.points), k = f.width / 6.8;
      p.forEach((q, i) => expect(Math.hypot(q[0] - p[0][0], q[1] - p[0][1])).toBeCloseTo(k * Math.hypot(raw[i][0] - raw[0][0], raw[i][1] - raw[0][1]), 5));
    });
    const tall = (c) => { const y = pen.strokesFor(c, 'lang-en', SAMPLE).strokes.flatMap((s) => s.points).map((q) => q[1]); return Math.max(...y) - Math.min(...y); };
    expect(tall('a')).toBeGreaterThan(55); // เดิมราว 32
    expect(tall('a')).toBeLessThan(tall('A'));
  });

  test('ตัวเล็ก: ขีดผิดตำแหน่งหรือลากเป็นตัวอื่นไม่ผ่าน', () => {
    const one = 'acemnorsuvw'.split(''), of = (c) => pen.strokesFor(c, 'lang-en', SAMPLE).strokes;
    for (const c of one) {
      for (const [dx, dy] of [[15, 0], [-15, 0], [0, 15], [0, -15]]) expect(pen.match(ink(of(c)[0]).map((q) => [q[0] + dx, q[1] + dy]), of(c), 0), `${c} เลื่อน ${dx},${dy}`).toBe(false);
      expect(pen.match(ink(of(c)[0]).map((q) => [50 + (q[0] - 50) * 0.55, 50 + (q[1] - 50) * 0.55]), of(c), 0), `${c} ย่อ`).toBe(false);
      for (const d of one) if (d !== c) expect(pen.match(ink(of(d)[0]), of(c), 0), `ลาก ${d} บน ${c}`).toBe(false);
    }
  });

  test('เครื่องหมายเหนือตัวทุกตัว: ลากทิศไหนก็ผ่าน และเป็นขีดบนสุดจริง', () => {
    let n = 0;
    each(ALL_STROKES, (id, ch, { strokes }) => {
      if (!/[\u0300-\u0304\u0306]/.test(ch.normalize('NFD'))) return;
      const k = strokes.length - 1, low = (s) => Math.max(...s.points.map((p) => p[1]));
      expect(pen.match(ink(strokes[k]).reverse(), strokes, k), `${id} ${ch}`).toBe(true); n++;
      expect(low(strokes[k]), `${id} ${ch}`).toBeLessThan(Math.max(...strokes.slice(0, k).map(low)) - 20);
    });
    expect(n).toBeGreaterThan(0);
  });

  test('é: ตัวฐานยังต้องตามทิศ', () => {
    const { strokes } = pen.strokesFor('é', 'lang-fr', SAMPLE);
    expect(pen.match(ink(strokes[0]).reverse(), strokes, 0)).toBe(false);
  });

  test('ไม่มีไฟล์/ภาษา/ตัวนั้นในข้อมูลขีด = null ไม่ถอยไปแหล่งอื่น', () => {
    for (const [ch, l] of [['ß', 'lang-de'], ['И', 'lang-ru'], ['ơ', 'lang-vn'], ['ص', 'lang-ar'], ['မ', 'lang-mm'], ['ក', 'lang-kh'], ['ກ', 'lang-la'], ['안', 'lang-kr'], ['constructor', 'lang-en']]) expect(pen.strokesFor(ch, l, ALL_STROKES), ch).toBeNull();
    expect(pen.strokesFor('ا', 'lang-ar', ALL_STROKES).strokes).toHaveLength(1);
    expect(pen.strokesFor('a', 'lang-en', undefined)).toBeNull();
  });

  test('แยกคำเป็นช่อง: ต่อตัว, สระซ้อนไม่หลุด, อาหรับตัดเฉพาะหลังตัวที่ไม่เชื่อม', () => {
    const u = (w, l) => pen.units(w, l).units.map((x) => x.t);
    expect(u('power of', 'lang-en')).toEqual(['p', 'o', 'w', 'e', 'r', 'o', 'f']);
    expect(u('một'.normalize('NFD'), 'lang-vn')).toEqual(['m', 'ộ', 't']);
    expect(u('ນ້ຳ', 'lang-la')).toEqual(['ນ້ຳ']);
    expect(u('क्षेत्र', 'lang-in')).toEqual(['क्षेत्र']);
    expect(u('واحد', 'lang-ar')).toEqual(['واحد']);
    for (const w of ['المسؤولية القانونية', 'الاختصاص القضائي']) {
      const p = u(w, 'lang-ar');
      expect(p.join('')).toBe(w.replace(/ /g, ''));
      let at = 0;
      p.forEach((x) => { at = w.indexOf(x, at) + x.length; if (at < w.length && w[at] !== ' ') expect('اأإآدذرزوؤةىء').toContain(x[x.length - 1]); });
    }
  });
});

test('คานะที่มีวงไขว้: ขีดที่ข้อมูลหั่นเป็นสองส่วนถูกรวมเป็นขีดเดียว (あ = 3 ขีด)', () => {
  // หางของขีดที่ 3-4 จากข้อมูลจริงของ あ
  const tail = [[466, 386], [641, 401], [754, 380], [838, 294], [508, -22]];
  const a = { strokes: ['A', 'B', 'C', 'D'], medians: [[[174, 642], [697, 659]], [[331, 763], [431, 123]], [[570, 460], ...tail], [[-170, 458], ...tail]] };
  expect(pen.mergeParts('あ', a)).toEqual({ strokes: ['A', 'B', 'C D'], medians: a.medians.slice(0, 3) });
  expect(pen.mergeParts('日', a)).toBe(a); // คันจิไม่แตะ
});
