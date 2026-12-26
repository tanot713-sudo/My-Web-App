// @ts-check
// สอนพิมพ์ (เมืองแป้นพิมพ์): known-answer ของผังทั้ง 2 ชั้นเทียบตารางในคอมเมนต์หัวไฟล์ typing.js, บทเดิมไม่เปลี่ยน, กติกาเมือง (typing-town.js),
// แล้วเล่นจริงในหน้า: รถไฟ/เมือง/ตลาด/รอบ 60 วิ, Shift ฝั่งตรงข้ามมือ, เตือนแป้นไม่ใช่ภาษาไทย, คีย์เดิมไม่ถูกแตะ, ฉาก 3D
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { prepare } = require('./helpers');
const T = require('../typing.js');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'typing.js'), 'utf8');

/* ── ผังทุกปุ่ม: เทียบตาราง R1–R4 ในคอมเมนต์หัวไฟล์ ── */
function tableFromComment() {
  const rows = {};
  const re = /^\s*R([1-4]) (en|EN\^|th|TH\^)\s*: (.*)$/gm;
  let m;
  while ((m = re.exec(SRC))) (rows[m[1]] = rows[m[1]] || {})[m[2].trim()] = m[3].trim().split(/\s+/);
  return rows;
}

test('ผังแป้น: ทุกปุ่มทั้ง 4 ชั้นตรงกับตารางในคอมเมนต์หัวไฟล์', () => {
  const table = tableFromComment();
  expect(Object.keys(table)).toEqual(['1', '2', '3', '4']);
  const layers = ['en', 'th', 'EN^', 'TH^'];
  T.KB_ROWS.forEach((row, r) => {
    layers.forEach((layer, li) => {
      expect(row.map((k) => k[li]), `แถว ${r + 1} ชั้น ${layer}`).toEqual(table[String(r + 1)][layer]);
    });
  });
  expect(T.KB_ROWS.map((r) => r.length)).toEqual([13, 13, 11, 10]);
  expect(T.KB_ROWS.every((r) => r.every((k) => k.length === 4))).toBe(true);
});

test('ผังแป้น: ตัวที่มักสลับ — ฃ ฅ ฦ ๅ ฯ และเลขไทยอยู่ปุ่ม/ชั้นที่ถูก', () => {
  const at = (r, c) => T.KB_ROWS[r][c];
  expect(at(1, 12)).toEqual(['\\', 'ฃ', '|', 'ฅ']); // ฃ ไม่กด Shift, ฅ กด Shift — ปุ่มเดียวกัน
  expect(at(3, 9)).toEqual(['/', 'ฝ', '?', 'ฦ']);
  expect(at(0, 1)[1]).toBe('ๅ');
  expect(at(0, 1)[3]).toBe('+');
  expect(at(1, 8)).toEqual(['o', 'น', 'O', 'ฯ']);
  // เลขไทย: ๑–๙ ที่ปุ่ม 2 3 4 5 8 9 0 - = (ชั้น Shift), ๐ ที่ Shift+q, ู ที่ Shift+6, ฿ ที่ Shift+7
  expect(T.KB_ROWS[0].slice(2, 6).map((k) => k[3]).join('')).toBe('๑๒๓๔');
  expect(T.KB_ROWS[0].slice(8, 13).map((k) => k[3]).join('')).toBe('๕๖๗๘๙');
  expect(at(1, 0)[3]).toBe('๐');
  expect(at(0, 6)[3]).toBe('ู');
  expect(at(0, 7)[3]).toBe('฿');
  // ชั้น Shift แถวกลาง: ฤ ฆ ฏ โ ฌ ็ ๋ ษ ศ ซ .
  expect(T.KB_ROWS[2].map((k) => k[3]).join('')).toBe('ฤฆฏโฌ็๋ษศซ.');
});

test('ผังแป้น: ไม่มีอักษรซ้ำข้ามชั้น และครอบคลุมอักษรไทยครบทุกตัว + ASCII ที่พิมพ์ได้ทุกตัว', () => {
  for (const [name, li] of [['EN', 0], ['TH', 1]]) {
    const all = T.KB_ROWS.flatMap((row) => row.flatMap((k) => [k[li], k[li + 2]]));
    expect(new Set(all).size, `${name} ซ้ำกัน`).toBe(all.length);
    const map = name === 'EN' ? T.EN_CHAR_MAP : T.TH_CHAR_MAP;
    for (const ch of all) expect(map[ch], ch).toBeTruthy();
  }
  const th = [];
  const addRange = (a, b) => { for (let c = a; c <= b; c++) th.push(String.fromCharCode(c)); };
  addRange(0x0e01, 0x0e3a); addRange(0x0e3f, 0x0e4d); addRange(0x0e50, 0x0e59); // พยัญชนะ+สระ ฯ, ฿, ๅ ๆ วรรณยุกต์ ์ ํ, ๐–๙
  expect(th.filter((ch) => !T.TH_CHAR_MAP[ch])).toEqual([]);
  const ascii = [];
  for (let c = 0x21; c <= 0x7e; c++) ascii.push(String.fromCharCode(c));
  expect(ascii.filter((ch) => !T.EN_CHAR_MAP[ch])).toEqual([]);
});

test('ฝั่ง Shift: มือซ้ายกดอักษรใช้ Shift ขวา และกลับกัน', () => {
  expect(T.shiftSideFor(2, 0)).toBe('r'); // A ก้อยซ้าย
  expect(T.shiftSideFor(2, 3)).toBe('r'); // F ชี้ซ้าย
  expect(T.shiftSideFor(0, 5)).toBe('r'); // 5 ชี้ซ้าย
  expect(T.shiftSideFor(0, 6)).toBe('l'); // 6 ชี้ขวา
  expect(T.shiftSideFor(2, 8)).toBe('l'); // L นางขวา
  expect(T.shiftSideFor(3, 9)).toBe('l'); // / ก้อยขวา
  expect(T.TH_CHAR_MAP['ศ']).toEqual({ r: 2, c: 8, shift: true });
  expect(T.TH_CHAR_MAP['ก']).toEqual({ r: 2, c: 2, shift: false });
  expect(T.EN_CHAR_MAP['S']).toEqual({ r: 2, c: 1, shift: true });
});

/* ── เนื้อหาบท ── */
const OLD_IDS = { 'en-home': 5, 'en-full': 5, 'en-words': 3, 'en-sentences': 5, 'th-home': 5, 'th-full': 5, 'th-words': 3, 'th-sentences': 5 };
const shiftTracks = T.TRACKS.filter((tr) => tr.shift);
const chars = (tr) => tr.lessons.flatMap((l) => [...l.text]);

test('บทเดิม: เนื้อหา/id/ลำดับบทไม่เปลี่ยนแม้แต่ตัวเดียว (ความคืบหน้าผูกกับ id)', () => {
  expect(T.TRACKS.slice(0, 8).map((tr) => [tr.id, tr.lessons.length])).toEqual(Object.entries(OLD_IDS));
  // แฮชของ TRACKS เดิม 8 ชุดจาก typing.js ก่อนเพิ่มบทชั้น Shift — ถ้าเปลี่ยนบทเดิมต้องเปลี่ยนเลขนี้โดยตั้งใจ
  const sha1 = require('crypto').createHash('sha1').update(JSON.stringify(T.TRACKS.slice(0, 8))).digest('hex');
  expect(sha1).toBe('56d28c29d803bd7cb4b7625efb230e8fc0aa0ab9');
  // ตัวใหม่ต้องต่อท้ายเท่านั้น
  expect(T.TRACKS.slice(8).every((tr) => tr.shift)).toBe(true);
});

test('บทชั้น Shift: id ครบ, ทุกตัวอักษรมีอยู่ในผัง, ทุกบทต้องกด Shift อย่างน้อย 1 ตัว', () => {
  expect(shiftTracks.map((tr) => tr.id)).toEqual(['en-shift', 'en-shift-sentences', 'th-shift-letters', 'th-shift-numbers', 'th-shift-words', 'th-shift-sentences']);
  expect(T.TRACKS.map((tr) => tr.id).length).toBe(new Set(T.TRACKS.map((tr) => tr.id)).size);
  for (const tr of shiftTracks) {
    const map = tr.lang === 'th' ? T.TH_CHAR_MAP : T.EN_CHAR_MAP;
    for (const l of tr.lessons) {
      const missing = [...l.text].filter((ch) => !map[ch]);
      expect(missing, `${tr.id} / ${l.title}`).toEqual([]);
      expect([...l.text].some((ch) => map[ch] && map[ch].shift), `${tr.id} / ${l.title} ไม่มีตัวชั้น Shift`).toBe(true);
      expect(l.text).toBe(l.text.trim());
      expect(l.text).not.toMatch(/ {2}/);
    }
  }
});

test('บทไทย: สะกดเบื้องต้นถูกรูป (ไม่ขึ้นต้นด้วยสระ/วรรณยุกต์ลอย ไม่มีวรรณยุกต์ซ้อนกัน)', () => {
  const lead = /(^|\s)[ะ-ฺๅ-๎]/; // สระตามหลัง/วรรณยุกต์/อักษรผสมที่ขึ้นต้นคำไม่ได้
  const tones = /[่-๋]{2}/;
  for (const tr of shiftTracks.filter((x) => x.lang === 'th')) {
    for (const l of tr.lessons) {
      const text = l.text.replace(/^(?:[ฃฅฦ] ?)+$/, ''); // บทอักษรโบราณเป็นตัวเดี่ยวโดยตั้งใจ
      expect(text, `${tr.id} / ${l.title}`).not.toMatch(lead);
      expect(l.text, `${tr.id} / ${l.title}`).not.toMatch(tones);
    }
  }
});

test('รอบจับเวลา: ชุดคำเท่าเดิม ไม่รวมคำจากบทชั้น Shift', () => {
  for (const lang of ['th', 'en']) {
    const oldWords = new Set(T.TRACKS.slice(0, 8).filter((tr) => tr.lang === lang && tr.id.endsWith('-words')).flatMap((tr) => tr.lessons.flatMap((l) => l.text.split(' '))));
    const pool = new Set(T.buildSprintText(lang).split(' '));
    expect([...pool].filter((w) => !oldWords.has(w))).toEqual([]);
    expect(pool.size).toBe(oldWords.size);
  }
});

/* ── กติกาเมือง (typing-town.js) ── */
const W = require('../typing-town.js');
const rec = (hit, miss = 0) => ({ hit, miss, at: 1 });
const passAll = (lang) => Object.fromEntries(T.TRACKS.filter((t) => t.lang === lang).flatMap((t) => t.lessons.map((_, i) => [`${t.id}::${i}`, { wpm: 9, acc: 75, at: 1 }])));
const rnds = [0, .13, .37, .61, .84, .999];

test('ตึก: ระดับตามความแม่น · พลาดหนึ่งครั้งตึกสูงลดชั้น · พลาดเก่าจางลงเมื่อพิมพ์ถูกต่อ', () => {
  expect([null, rec(0, 4), rec(1), rec(1, 1), rec(6), rec(6, 1), rec(17), rec(18), rec(18, 1)].map(W.level)).toEqual([0, 0, 1, 0, 2, 1, 2, 3, 2]);
  let r = null; for (let i = 0; i < 60; i++) r = W.record(r, true, i);
  expect(r).toEqual({ hit: 30, miss: 0, at: 59 });
  r = W.record(r, false, 60); expect(W.level(r)).toBe(2);
  let n = 0; while (W.level(r) < 3) { r = W.record(r, true, 61); n++; } expect(n).toBeLessThan(20);
  expect(W.plotLevel({ 'ฃ': rec(3), 'ฅ': rec(3) }, 'th', 1, 12)).toBe(2); // ปุ่มเดียวสองชั้นนับรวม
  expect(W.plotLevel({ 'ฃ': rec(9) }, 'en', 1, 12)).toBe(0); // ไทย/อังกฤษแยกกัน
});

test('ความคืบหน้าเดิม: ตัวอักษรในบทที่ผ่านแล้วเริ่มเป็นบ้าน บทที่ไม่ผ่านไม่นับ', () => {
  const s = W.seed({ 'en-home::0': { acc: 96 }, 'en-full::0': { acc: 60 } });
  expect(Object.keys(s).sort()).toEqual([...new Set('asdfj')].sort());
  expect(Object.values(s).every((x) => W.level(x) === 1)).toBe(true);
  expect(W.lit(s, 'en')).toBe(5); expect(W.seed({})).toEqual({});
});

test('คำของเมือง: เริ่มแถวกลาง ใช้แต่ตัวที่ถึงคิว · เครื่องหมายมาหลังตัวอักษรขึ้นตึกแถวครบ · พิมพ์ถูกไปเรื่อยๆ ไฟติดครบทุกแป้น (ไทย/อังกฤษ)', () => {
  for (const [lang, map, home] of [['th', T.TH_CHAR_MAP, 'ฟหกด่าสวเ้ง'], ['en', T.EN_CHAR_MAP, 'asdfjklghe']]) {
    const base = T.KB_ROWS.flat().map((k) => k[lang === 'th' ? 1 : 0]);
    expect([...W.TEACH[lang] + W.RARE[lang]].sort()).toEqual([...base].sort()); // ทุกปุ่มอยู่ในลำดับสอนครั้งเดียว
    for (const a of rnds) for (const b of rnds) { let n = 0; const w = W.townWord({}, lang, '', () => (n++ ? b : a)); expect([...w].every((c) => home.includes(c)), w).toBe(true); }
    let keys = {}, prev = '', n = 0;
    while (W.lit(keys, lang) < 47 && n < 3000) {
      const w = W.townWord(keys, lang, prev, () => rnds[n % 6]); prev = w; n++;
      expect([...w].every((c) => map[c] && !map[c].space), w).toBe(true);
      if ([...w].some((c) => W.RARE[lang].includes(c))) expect([...W.TEACH[lang]].filter((c) => W.level(keys[c]) < 2), w).toEqual([]);
      for (const c of w) keys = { ...keys, [c]: W.record(keys[c], true, n) };
    }
    expect(W.lit(keys, lang)).toBe(47);
  }
});

test('ตลาด: เมนูเพิ่มทีละหนึ่งต่อสถานีที่ผ่าน ครบพอดีเมื่อผ่านทุกบท · เมนูที่มีแป้นไฟดับถูกสั่งบ่อยกว่า', () => {
  for (const [lang, map] of [['th', T.TH_CHAR_MAP], ['en', T.EN_CHAR_MAP]]) {
    const all = W.DISHES[lang];
    expect(new Set(all).size).toBe(all.length);
    expect(all.flatMap((d) => [...d]).filter((c) => !map[c])).toEqual([]);
    expect(W.dishes({}, lang)).toHaveLength(4);
    expect(all).toHaveLength(4 + Object.keys(passAll(lang)).length);
    expect(W.dishes(passAll(lang), lang)).toEqual(all);
  }
  const keys = Object.fromEntries([...'soupeggstoast'].map((c) => [c, rec(20)])); // เหลือ rice ที่มีแป้นดับ
  let rice = 0; for (let i = 0; i < 100; i++) if (W.order(keys, {}, 'en', '', () => i / 100) === 'rice') rice++;
  expect(rice).toBeGreaterThan(60);
  for (const r of rnds) expect(W.order(keys, {}, 'en', 'rice', () => r)).not.toBe('rice');
});

test('รถไฟ: ไปบทแรกที่ยังไม่ผ่านของสายที่ค้างไว้ · ผ่านครบสายไปสายถัดไป', () => {
  expect(W.nextStation({}, 'th')).toEqual({ track: 'th-home', i: 0 });
  expect(W.nextStation({ 'en-words::0': { acc: 80 } }, 'en', 'en-words')).toEqual({ track: 'en-words', i: 1 });
  expect(W.nextStation({ 'en-words::0': { acc: 80 }, 'en-words::1': { acc: 80 }, 'en-words::2': { acc: 80 } }, 'en', 'en-words')).toEqual({ track: 'en-sentences', i: 0 });
  expect(W.nextStation(passAll('th'), 'th', 'th-full')).toEqual({ track: 'th-full', i: 0 });
});

test('เหรียญ: ยอดคงเหลือ = ที่ได้ทุกเครื่องลบของที่ซื้อ · เงินไม่พอ/ซื้อซ้ำไม่ได้', () => {
  let t = W.earn(W.earn(W.earn({}, 'a', 50), 'b', 40), 'a', 5);
  expect(t).toEqual({ 'earn:a': 55, 'earn:b': 40 }); expect(W.balance(t)).toBe(95);
  expect(W.buy(t, 'lamps', 9)).toBe(null); expect(W.buy(t, 'x', 9)).toBe(null);
  t = W.buy(t, 'trees', 9);
  expect([W.balance(t), W.owned(t), W.buy(W.earn(t, 'a', 500), 'trees', 9)]).toEqual([35, ['trees'], null]);
  expect([W.tip(0), W.tip(20), W.tip(99)]).toEqual([5, 15, 15]);
});

/* ── หน้าเว็บ ── (เครื่องเทสต์ไม่มีการ์ดจอ = เล่นแบบไม่มีฉาก 3D ยกเว้นเทสต์ที่ตั้ง TYPING_3D) */
const PROGRESS = 'tanot:typing:progress', KEYS = 'tanot:typing:keys', TOWN = 'tanot:typing:town', VIEW = 'tanot:typing:view';
const OLD_PROGRESS = { 'en-home::0': { wpm: 31, acc: 96, at: 1 }, 'th-home::0': { wpm: 18.5, acc: 88, at: 2 }, 'th-home::1': { wpm: 12, acc: 75, at: 3 } };
const text = (id, i) => T.TRACKS.find((t) => t.id === id).lessons[i].text;

async function openTyping(page, seed = {}, hash = '') {
  const errors = await prepare(page);
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, seed);
  await page.goto('/typing.html' + hash, { waitUntil: 'load' });
  await page.waitForFunction(() => /** @type {any} */ (window).TypingStage || document.querySelector('.flat'), null, { timeout: 30000 });
  return errors;
}
/** กดแป้นด้วย event.key (ตัวอักษรที่ได้จริง) */
const typeAll = (page, s) => page.evaluate((t) => { for (const key of t) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); }, s);
const read = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);
const summary = (page) => page.evaluate(() => window.LearnCore.summary());
const next = (page) => page.locator('#virtualKeyboard .tt-key.next');
const word = (page) => page.locator('#practiceText').textContent();
async function station(page, id, i) { await page.click('#act'); await page.locator(`[data-track="${id}"] .ty-stop`).nth(i).click(); }

test('รถไฟ: พิมพ์จบบท th-shift-letters ได้ XP บันทึกความคืบหน้า ปลดล็อกสถานีถัดไปกับเมนูใหม่ โดยไม่แตะความคืบหน้าเดิม', async ({ page }) => {
  const errors = await openTyping(page, { [PROGRESS]: OLD_PROGRESS, 'tanot:music:xp': '100', [VIEW]: { lang: 'th' } });
  await page.locator('.ty-tag').first().click();
  await expect(page).toHaveURL(/#train$/);
  await expect(page.locator('#practiceText')).toContainText(text('th-home', 2).split(' ')[0]); // ต่อจากบทที่ผ่านแล้วเอง · URL เปลี่ยนก่อน hashchange ที่สลับฉาก จึงรอคำของบท ไม่อ่านครั้งเดียว
  await station(page, 'th-shift-letters', 0);
  const before = (await summary(page)).bySrc.typing || 0;
  await typeAll(page, text('th-shift-letters', 0));
  await expect(page.locator('#resultPanel')).toBeVisible();
  await expect(page.locator('#resultAcc')).toHaveText('100%');
  await expect(page.locator('#dishName')).toHaveText(W.DISHES.th[4 + 2]);
  expect((await summary(page)).bySrc.typing).toBe(before + 5);
  const saved = await read(page, PROGRESS);
  expect(saved['th-shift-letters::0'].acc).toBe(100);
  for (const [k, v] of Object.entries(OLD_PROGRESS)) expect(saved[k], k).toEqual(v);
  expect(await page.evaluate(() => localStorage.getItem('tanot:music:xp'))).toBe('100');
  await page.click('#act');
  await expect(page.locator('[data-track="th-shift-letters"] .ty-stop:disabled')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hiddenInput')).toBeFocused(); // ปิดกล่องแล้วพิมพ์ต่อได้เลย
  await page.keyboard.press('Enter'); // ไปสถานีถัดไปด้วยแป้น
  await expect(page.locator('#resultPanel')).toBeHidden();
  expect(await word(page)).toContain(text('th-shift-letters', 1).split(' ')[0]);
  expect(errors).toEqual([]);
});

test('พิมพ์ผิดเกินเกณฑ์ไม่ผ่านบท: ไม่ได้ XP ไม่ปลดล็อก ไม่มีปุ่มสถานีถัดไป · กดผิดซ้ำตัวเดิมนับครั้งเดียว', async ({ page }) => {
  await openTyping(page, { [VIEW]: { lang: 'en' } }, '#train');
  const t = text('en-home', 0);
  await typeAll(page, [...t].map((c, i) => (i % 2 ? '~~~' + c : c)).join(''));
  await expect(page.locator('#resultPanel')).toBeVisible();
  await expect(page.locator('#resultAcc')).toHaveText('50%');
  await expect(page.locator('#nextBtn')).toBeHidden();
  expect((await summary(page)).bySrc.typing || 0).toBe(0);
  await page.click('#act');
  await expect(page.locator('[data-track="en-home"] .ty-stop:disabled')).toHaveCount(4);
});

test('แป้นบนจอ: ตัวชั้น Shift ชี้ปุ่มอักษร + Shift ฝั่งตรงข้ามมือ และสลับป้ายเป็นชั้น Shift', async ({ page }) => {
  await openTyping(page, { [PROGRESS]: { 'en-shift::0': { wpm: 10, acc: 100 }, 'th-shift-letters::0': { wpm: 10, acc: 100 }, 'th-shift-letters::1': { wpm: 10, acc: 100 } }, [VIEW]: { lang: 'en' } }, '#train');
  const kb = page.locator('#virtualKeyboard'), k = (r, c) => page.locator(`.tt-key[data-r="${r}"][data-c="${c}"]`), shift = (s) => page.locator(`.tt-shift[data-shift="${s}"]`);
  await station(page, 'en-shift', 0); // 'Sam' — S มือซ้าย → Shift ขวา
  await expect(kb).toHaveClass(/shifted/);
  await expect(next(page)).toHaveCount(2);
  await expect(shift('r')).toHaveClass(/next/); await expect(shift('l')).not.toHaveClass(/next/);
  await expect(k(2, 1)).toHaveText('S'); await expect(k(2, 1)).toHaveClass(/next/); await expect(k(0, 1)).toHaveText('!');
  await expect(page.locator('#fingerHint')).toContainText('Shift');
  await k(2, 1).dispatchEvent('pointerdown'); // แตะแป้นบนจอแทนแป้นจริง
  await expect(kb).not.toHaveClass(/shifted/); await expect(next(page)).toHaveCount(1); await expect(k(2, 0)).toHaveText('a');
  await station(page, 'en-shift', 1); // 'Kim' — K มือขวา → Shift ซ้าย
  await expect(shift('l')).toHaveClass(/next/); await expect(shift('r')).not.toHaveClass(/next/);
  await page.click('#settings'); await page.click('#practice [data-v="th"]'); await page.keyboard.press('Escape');
  await station(page, 'th-shift-letters', 2);
  const s = text('th-shift-letters', 2); await typeAll(page, s.slice(0, s.indexOf('ฤ')));
  await expect(kb).toHaveClass(/shifted/); await expect(k(2, 0)).toHaveText('ฤ'); await expect(shift('r')).toHaveClass(/next/);
});

test('แป้นของเครื่องไม่ใช่ภาษาไทย: เตือนโดยไม่นับเป็นพิมพ์ผิด ได้ตัวไทยแล้วหาย ฝึกอังกฤษไม่เตือน · IME ที่ไม่มี event.key พิมพ์ได้', async ({ page }) => {
  await openTyping(page, { [VIEW]: { lang: 'th' } }, '#train');
  const warn = page.locator('#kbWarn'), t = text('th-home', 0);
  await expect(warn).toBeHidden();
  await typeAll(page, 'a'); await expect(warn).toBeVisible(); await expect(page.locator('#practiceText .x')).toHaveCount(0);
  await typeAll(page, t[0]); await expect(warn).toBeHidden(); await expect(page.locator('#practiceText .d').first()).toHaveText(t[0]);
  const n = await page.locator('#practiceText .d').count();
  await page.evaluate((c) => { const i = /** @type {HTMLInputElement} */ (document.getElementById('hiddenInput')); i.value = c; i.dispatchEvent(new InputEvent('input', { data: c, bubbles: true })); }, t[1]);
  expect(await page.locator('#practiceText .d').count()).toBe(n + 1);
  await page.click('#settings'); await page.click('#practice [data-v="en"]'); await page.keyboard.press('Escape');
  await typeAll(page, 'a'); await expect(warn).toBeHidden();
  await typeAll(page, 'ฟ'); await expect(warn).toBeVisible(); await expect(page.locator('#practiceText .x')).toHaveCount(0); // กลับด้าน: ฝึกอังกฤษแต่แป้นเป็นไทย
});

test('เมือง: ความคืบหน้าเดิมกลายเป็นไฟที่ติดแล้ว · พิมพ์แล้วเก็บรายตัวอักษร · พิมพ์ผิดหักเฉพาะตัวนั้น · รีโหลดแล้วอยู่ครบ', async ({ page }) => {
  await openTyping(page, { [PROGRESS]: OLD_PROGRESS, [VIEW]: { lang: 'en' }, [KEYS]: { z: { hit: 9, miss: 0, at: 5 } } });
  await expect(page.locator('#score')).toContainText('6/47'); // a s d f j + z
  const w = await word(page);
  await typeAll(page, '~' + w);
  await expect.poll(async () => Object.keys(await read(page, KEYS)).length).toBeGreaterThan(1);
  const keys = await read(page, KEYS), first = keys[w[0]], old = 'asdfj'.includes(w[0]) ? 3 : 0;
  expect(first.miss).toBe(1); expect(first.hit).toBe(old + [...w].filter((c) => c === w[0]).length - 1); // กดถูกหลังพลาดไม่นับเป็นแม่น
  expect(keys.z).toEqual({ hit: 9, miss: 0, at: 5 });
  const lit = await page.locator('#score').textContent();
  await page.reload(); await expect(page.locator('#score')).toHaveText(/** @type {string} */ (lit));
});

test('ตลาด: ส่งจานได้เหรียญ ซื้อของแต่งเมืองได้ · เงินไม่พอกดไม่ได้', async ({ page }) => {
  await openTyping(page, { [VIEW]: { lang: 'en' }, [TOWN]: { 'earn:other': 55 } }, '#market');
  const w = await word(page); expect(W.DISHES.en.slice(0, 4)).toContain(w);
  await typeAll(page, w); const coins = 55 + W.tip([...w].length);
  await expect(page.locator('#score')).toContainText(String(coins));
  await page.click('#back'); await page.click('#act');
  await expect(page.locator('#shopList [data-id="lamps"]')).toBeDisabled();
  await page.click('#shopList [data-id="trees"]');
  await expect(page.locator('#shopList [data-id="trees"]')).toHaveCount(0);
  expect(W.balance(await read(page, TOWN))).toBe(coins - 60);
});

test('รอบ 60 วินาที: หมดเวลาแล้วบันทึกสถิติรูปแบบเดิม ได้ XP · สถิติที่ดีกว่าไม่ถูกทับ · ไม่พิมพ์เลยเวลาไม่เดิน', async ({ page }) => {
  await page.clock.install();
  await openTyping(page, { [VIEW]: { lang: 'en' }, 'tanot:typing:sprint': { en: { wpm: 999, acc: 99, at: 1 }, th: { wpm: 20, acc: 90, at: 1 } } }, '#market');
  await page.click('#act'); await page.clock.runFor(5000);
  await expect(page.locator('#score')).toContainText('60');
  await typeAll(page, await page.evaluate(() => { const r = document.querySelector('#practiceText'); return (r.textContent || '').replace(/\u00a0/g, ' ').slice(0, 20); }));
  await page.clock.runFor(61000);
  await expect(page.locator('#resultPanel')).toBeVisible();
  await expect(page.locator('#resultWpm')).toHaveText('4'); await expect(page.locator('#resultBest')).toHaveText('999');
  expect(await read(page, 'tanot:typing:sprint')).toEqual({ en: { wpm: 999, acc: 99, at: 1 }, th: { wpm: 20, acc: 90, at: 1 } });
  expect((await summary(page)).bySrc.typing).toBe(10);
});

test('ตั้งค่า: สีนิ้ว/แป้นบนจอ/เสียง/ภาษาที่ฝึกจำไว้ · สลับภาษาเว็บไม่เปลี่ยนภาษาที่ฝึกหรือคำที่พิมพ์ค้าง', async ({ page }) => {
  const errors = await openTyping(page, { [VIEW]: { lang: 'th' } }, '#train');
  await typeAll(page, text('th-home', 0).slice(0, 5)); const w = await word(page);
  await page.click('#settings'); await page.click('#uiLang [data-v="en"]');
  await expect(page.locator('#setTitle')).toHaveText('Settings');
  await page.uncheck('#fingerColorToggle'); await page.uncheck('#kbToggle'); await page.uncheck('#soundToggle'); await page.keyboard.press('Escape');
  expect(await word(page)).toBe(w); await expect(page.locator('#practiceText .d').first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tanot:typing:fingercolors'))).toBe('0');
  await page.reload(); await expect(page.locator('#virtualKeyboard')).toBeHidden();
  expect(await read(page, VIEW)).toMatchObject({ lang: 'th', mute: true, kb: false });
  expect(errors).toEqual([]);
});

for (const [lang, id] of [['th', 'th-home'], ['en', 'en-home']]) test(`แป้นที่แม่นแล้วไม่ชี้ พิมพ์พลาดแล้วชี้ใหม่ ถูกแล้วไปตัวถัดไป (${lang})`, async ({ page }) => {
  const [a, b] = text(id, 0), hint = page.locator('#fingerHint');
  await openTyping(page, { [VIEW]: { lang }, [KEYS]: { [a]: { hit: 25, miss: 0, at: 1 } } }, '#train');
  await expect(next(page)).toHaveCount(0); await expect(hint).toBeEmpty();
  await typeAll(page, '~');
  await expect(next(page)).toHaveAttribute('data-ch', a); await expect(hint).not.toBeEmpty();
  await typeAll(page, a);
  await expect(next(page)).toHaveAttribute('data-ch', b);
});

test.describe('มือถือ/iPad', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });
  const send = (page, v, isComposing) => page.evaluate(([v, c]) => { const i = /** @type {HTMLInputElement} */ (document.getElementById('hiddenInput')); i.value = String(v); i.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: !!c })); }, [v, isComposing]);

  test('ใช้คีย์บอร์ดของเครื่อง: ไม่มีแป้นวาดบนจอ แตะเริ่มพิมพ์แล้วโฟกัสช่องพิมพ์ คำที่ประกอบค้างไม่นับซ้ำ หน้าย่อพอดีส่วนที่เห็น', async ({ page }) => {
    await openTyping(page, { [VIEW]: { lang: 'th' } }, '#train');
    const done = () => page.locator('#practiceText .d').count(), t = text('th-home', 0);
    await expect(page.locator('#virtualKeyboard')).toBeHidden();
    await expect(page.locator('#hiddenInput')).not.toBeFocused();
    await page.tap('#startBtn');
    await expect(page.locator('#hiddenInput')).toBeFocused(); await expect(page.locator('#hiddenInput')).toHaveAttribute('inputmode', 'text'); await expect(page.locator('#startBtn')).toBeHidden();
    await send(page, t.slice(0, 1), true); await send(page, t.slice(0, 2), true); await send(page, t.slice(0, 3), true);
    expect(await done()).toBe(3); await expect(page.locator('#practiceText .x')).toHaveCount(0);
    await page.evaluate(() => { Object.defineProperty(visualViewport, 'height', { get: () => 328, configurable: true }); visualViewport?.dispatchEvent(new Event('resize')); });
    const box = /** @type {any} */ (await page.locator('#practiceText').boundingBox()); expect(box.y + box.height).toBeLessThanOrEqual(328); // คำไม่ถูกคีย์บอร์ดบัง
    await expect(page.locator('#hiddenInput')).toBeFocused();
  });

  test('iPad ต่อคีย์บอร์ดจริง: กดแป้นได้เลยโดยไม่ต้องแตะ และแป้นนำนิ้วโผล่', async ({ page }) => {
    await openTyping(page, { [VIEW]: { lang: 'en' } }, '#train');
    await page.keyboard.press('a');
    await expect(page.locator('#virtualKeyboard')).toBeVisible(); await expect(page.locator('#startBtn')).toBeHidden();
    await expect(page.locator('#practiceText .d')).toHaveText('a');
  });
});

const GL = { timeout: 45000 };
test('ฉาก 3D: ครบสี่ฉาก ป้ายพาไปถูกที่ รถวิ่งตามตัวอักษร ตึกขึ้นตามระดับ และหยุดวาดเมื่อไม่มีใครเล่น', async ({ page }) => {
  test.setTimeout(150000);
  await page.addInitScript(() => { /** @type {any} */ (window).TYPING_3D = true; });
  const errors = await openTyping(page, { [VIEW]: { lang: 'en' }, [KEYS]: { a: { hit: 25, miss: 0, at: 1 } }, [TOWN]: { 'own:wheel': { price: 700, at: 1 } } });
  const canvas = page.locator('.ty-3d'), stage = (fn) => page.evaluate(fn);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveAttribute('data-view', 'town', GL);
  expect(await stage(() => !!(/** @type {any} */ (window).TypingStage.parts.sc.town.wheel))).toBe(true);
  await page.locator('.ty-tag').first().click(GL); await expect(canvas).toHaveAttribute('data-view', 'train', GL);
  await typeAll(page, text('en-home', 0)); await expect(page.locator('#resultPanel')).toBeVisible(GL);
  await page.click('#back', GL); await page.locator('.ty-tag').nth(1).click(GL); await expect(canvas).toHaveAttribute('data-view', 'market', GL);
  await page.evaluate(() => { location.hash = 'cast'; }); await expect(page.locator('.ty-tag')).toHaveCount(8, GL);
  const frames = () => stage(() => /** @type {any} */ (window).TypingStage.parts.R.info.render.frame);
  let last = -1; await expect.poll(async () => { const n = await frames(), same = n === last; last = n; return same; }, { intervals: [1000], timeout: 20000 }).toBe(true); // reduced motion: ไม่มีลูปวาดค้าง
  expect(errors).toEqual([]);
});
