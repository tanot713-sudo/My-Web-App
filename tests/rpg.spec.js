// rpg.spec.js — หน้า rpg.html (เกม Himavanta, ROADMAP 13g2): เปิดออฟไลน์ · เซฟ/รีโหลด · แปลงเซฟ G1 · นำเข้า/ส่งออก + สำรองก่อนทับ
//   ซิงก์ 2 เครื่อง (เซิร์ฟเวอร์จริง พอร์ต 8170) · ภาษาอังกฤษไม่มีไทยหลุด · สลับภาษาสด · คีย์ลัดไม่กลืน Ctrl/⌘
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { prepare } = require('./helpers');

const MOCK = fs.readFileSync(path.join(__dirname, 'fixtures', 'rpg-phaser-mock.js'), 'utf8');
const SYNC = 'http://localhost:8170';
const SAVE = 'tanot:rpg:save';
const BACKUP = 'tanot:rpg:backup';

const read = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
const G1_SAVE = { v: 2, savedAt: 1, char: { level: 3, xp: 5, gold: 77, classId: 'mage', name: 'เก่า', story: { flags: { met: 1 } }, gear: { v: 1, inv: [], eq: {}, stones: { awaken: 9 } }, zoneBossKills: { pret: 1 } } };
const seed = (page, doc) => page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SAVE, typeof doc === 'string' ? doc : JSON.stringify(doc)]);
const mockPhaser = (page) => page.route('**/vendor/phaser/**', (r) => r.fulfill({ contentType: 'text/javascript', body: MOCK }));

async function createChar(page, name, cls) {
  await page.locator('#rpg-name').fill(name);
  if (cls) await page.getByRole('button', { name: cls, exact: true }).click();
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
}

test('เปิดแบบออฟไลน์ เล่นกับ Phaser จริงได้ ไม่มี console error และไม่โหลดของภายนอก', async ({ page }) => {
  const errors = await prepare(page);
  const external = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.hostname !== 'localhost' && !/fonts\.g/.test(u.hostname)) external.push(r.url()); });
  const loaded = [];
  page.on('request', (r) => loaded.push(new URL(r.url()).pathname));
  await page.goto('/rpg.html');
  await expect(page.locator('nav.ome-nav')).toBeHidden(); // ไตเติลเต็มจอ ไม่มีแถบเว็บ
  await expect(page.locator('#rpg-start a[href="games.html"]')).toBeVisible();
  expect(loaded.some((p) => /phaser/.test(p)), 'หน้าเริ่มไม่โหลด Phaser').toBe(false);
  await createChar(page, 'ทดสอบ', 'ฤๅษี');
  await expect(page.locator('#rpg-stage canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#rpg-root')).toHaveCount(1, { timeout: 30000 });
  await expect(page.locator('#rpg-start')).toBeHidden();
  await page.waitForTimeout(2500);
  expect(loaded.filter((p) => /three|assets-data/.test(p))).toEqual([]);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
  // ออกจากเกม = บันทึกแล้วกลับหน้าเริ่ม
  await page.locator('#rpg-exit').click();
  await expect(page.getByRole('button', { name: 'เล่นต่อ' })).toBeVisible();
});

test('เซฟ → รีโหลด → ตัวละครเดิม (ชื่อ อาชีพ ทอง)', async ({ page }) => {
  await mockPhaser(page);
  await page.goto('/rpg.html?debug=1');
  await createChar(page, '  <b>ทอง</b>  ', 'พรานไพร');
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => { window.__rpgDebug.chars().gold = 321; });
  await page.reload();
  await expect(page.locator('#rpg-start .card h2')).toHaveText('bทอง/b'); // cleanName ตัด < > และช่องว่าง
  const s = await read(page, SAVE);
  expect(s.v).toBe(3);
  expect(s.char).toMatchObject({ classId: 'archer', gold: 321 });
  expect(s.char.gear, 'gear อยู่ระดับบน ไม่ซ้อนใน char').toBeUndefined();
  expect(s.gear.stones).toBeTruthy();
  expect(s.story.flags).toBeTruthy();
  expect(s.stats).toMatchObject({ kills: 0, bosses: 0 });
  await page.getByRole('button', { name: 'เล่นต่อ' }).click();
  await page.waitForFunction(() => window.__ready);
  expect(await page.evaluate(() => [window.__rpgDebug.chars().gold, window.__rpgDebug.chars().classId])).toEqual([321, 'archer']);
});

test('เซฟรูป G1 {v:2,char} แปลงเป็น {char,gear,story,stats} โดยของไม่หาย', async ({ page }) => {
  await mockPhaser(page);
  await seed(page, G1_SAVE);
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'เล่นต่อ' }).click();
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const s = await read(page, SAVE);
  expect(s.char).toMatchObject({ level: 3, gold: 77, classId: 'mage', name: 'เก่า', zoneBossKills: { pret: 1 } });
  expect(s.gear.stones.awaken).toBe(9);
  expect(s.story.flags.met).toBe(1);
  expect(s.stats.bosses).toBe(1);
});

test('เซฟเสีย → ใช้สำเนาสำรอง และเก็บของเดิมไว้ · ไม่มีสำรอง = ไม่ทับจนกว่าจะสร้างตัวใหม่', async ({ page }) => {
  await seed(page, '{เสีย');
  await page.goto('/rpg.html');
  await expect(page.locator('#rpg-start .callout.err')).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE)).toBe('{เสีย');
  await page.evaluate(([b, g]) => localStorage.setItem(b, JSON.stringify({ v: 1, loaded: { at: 1, save: g }, before: [] })), [BACKUP, G1_SAVE]);
  await page.reload();
  await expect(page.locator('#rpg-start .callout.warn')).toBeVisible();
  await expect(page.locator('#rpg-start .card')).toContainText('77');
});

test('เซฟที่อ่านไม่ได้ไม่ถูกทับ: รุ่นใหม่กว่า = ไม่ให้เล่น/สร้าง · เสีย = เก็บของดิบไว้ก่อน', async ({ page }) => {
  const newer = JSON.stringify({ v: 4, char: { level: 40 } });
  await seed(page, newer);
  await page.goto('/rpg.html');
  await expect(page.locator('#rpg-start .callout.err')).toBeVisible();
  await expect(page.locator('#rpg-name')).toHaveCount(0);
  expect(await page.evaluate(() => window.RpgSave.write(null, { v: 2, char: { level: 1 } }))).toEqual({ ok: false, error: 'newer' });
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE)).toBe(newer);
  await page.evaluate((k) => localStorage.setItem(k, '{เสีย'), SAVE);
  await page.reload();
  await createChar(page, 'x');
  expect((await read(page, BACKUP)).corrupt).toBe('{เสีย');
});

test('ส่งออก → นำเข้า: ตรวจก่อนเขียน สำรองของเดิมก่อนทับ และกู้คืนได้', async ({ page }) => {
  await seed(page, G1_SAVE);
  await page.goto('/rpg.html');
  await page.locator('#rpg-saves').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ส่งออกเซฟ' }).click()]);
  const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  expect(exported).toMatchObject({ v: 3, char: { gold: 77 }, gear: { stones: { awaken: 9 } } });

  const pick = (content) => page.locator('#rpg-file').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(content) });
  const before = await page.evaluate((k) => localStorage.getItem(k), SAVE);
  for (const bad of ['{', '[]', '{"v":9,"char":{}}', '{"v":1,"char":{}}', '{"hello":1}', 'x'.repeat(1100000)]) {
    await pick(bad);
    await expect(page.locator('.toast-region .toast')).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), SAVE), bad.slice(0, 20)).toBe(before);
  }

  const other = { ...exported, char: { ...exported.char, gold: 999, level: 12, __proto__x: 1 } };
  await pick(JSON.stringify(other));
  const dlg = page.locator('dialog.dialog');
  await expect(dlg).toContainText('999');
  await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE)).toBe(before);

  await pick(JSON.stringify(other));
  await page.locator('dialog.dialog').getByRole('button', { name: 'นำเข้าเซฟ' }).click();
  await expect(page.locator('#rpg-start .card')).toContainText('999');
  const bk = await read(page, BACKUP);
  expect(bk.before[0].save.char.gold).toBe(77);
  expect((await read(page, SAVE)).char.gold).toBe(999);

  await page.getByRole('button', { name: 'กู้เซฟก่อนหน้า' }).click();
  await page.locator('dialog.dialog').getByRole('button', { name: 'กู้เซฟก่อนหน้า' }).click();
  await expect(page.locator('#rpg-start .card')).toContainText('77');
  expect((await read(page, BACKUP)).before[0].save.char.gold).toBe(999);
});

test('ตัวละครใหม่ทับตัวเดิม: ถามก่อนและสำรองตัวเดิม', async ({ page }) => {
  await mockPhaser(page);
  await seed(page, G1_SAVE);
  await page.goto('/rpg.html');
  await page.getByRole('button', { name: 'ตัวละครใหม่' }).click();
  await createChar(page, 'ใหม่');
  await page.locator('dialog.dialog').getByRole('button', { name: 'ตัวละครใหม่' }).click();
  await expect.poll(async () => (await read(page, SAVE)).char.name).toBe('ใหม่');
  expect((await read(page, BACKUP)).before[0].save.char.gold).toBe(77);
});

test('เปิดเซฟรุ่น 2 จากเกมที่ปล่อยแล้ว: แปลงครบ เก็บต้นฉบับ และกดกู้ฉบับก่อนแปลงได้', async ({ page }) => {
  const errors = await prepare(page);
  await mockPhaser(page);
  const old = JSON.stringify(require('./fixtures/rpg-save-v2.json').full);
  await seed(page, old);
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'เล่นต่อ' }).click();
  await page.waitForFunction(() => window.__ready);
  for (let i = 0; i < 5; i++) await page.evaluate(() => window.__tick());
  const mem = await page.evaluate(() => { const g = window.__rpgDebug.gear(); return [g.inv.length, Object.keys(g.eq).length, Object.keys(g.yants).length]; });
  await page.evaluate(() => window.RpgGame.flush());
  const s = await read(page, SAVE);
  expect([s.v, s.gear.inv.length, Object.keys(s.gear.eq).length, Object.keys(s.gear.yants).length]).toEqual([3, ...mem]);
  expect(JSON.stringify((await read(page, BACKUP)).pre[0].save)).toBe(old);
  await page.evaluate(() => { window.__rpgDebug.chars().gold = 1; window.RpgGame.flush(); });
  await page.reload();
  await page.locator('#rpg-saves').click();
  const restore = page.getByRole('button', { name: /ก่อนแปลง|ก่อนอัปเดต/ });
  await restore.click();
  await page.locator('dialog.dialog .primary, dialog.dialog .btn').last().click();
  await expect(page.locator('#rpg-start .card')).toContainText('5,732');
  expect(errors).toEqual([]);
});

test('ตรรกะเกมบน Node: ทุกไฟล์ tests/rpg-*.test.js ผ่าน', () => {
  for (const f of fs.readdirSync(__dirname).filter((n) => /^rpg-.*\.test\.js$/.test(n))) {
    const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
    expect(r.status, f + '\n' + r.stdout.slice(-1500) + r.stderr.slice(-1500)).toBe(0);
  }
});

test('กฎคีย์: save ซิงก์ · settings/backup อยู่เฉพาะเครื่อง', async ({ page }) => {
  await page.goto('/rpg.html');
  const kinds = await page.evaluate(() => ['tanot:rpg:save', 'tanot:rpg:settings', 'tanot:rpg:backup'].map((k) => window.TanotRegistry.classify(k).kind));
  expect(kinds).toEqual(['sync', 'local', 'local']);
});

test('ซิงก์ 2 เครื่อง: ตัวละครไปเครื่องที่สอง · ค่าตั้งไม่ไป · ระหว่างเล่นมีเซฟใหม่ = ถามก่อน ไม่ทับเงียบ', async ({ browser, request }) => {
  await request.get(SYNC + '/__reset');
  const device = async () => {
    const ctx = await browser.newContext({ baseURL: SYNC, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 }; });
    const page = await ctx.newPage();
    await mockPhaser(page);
    return { ctx, page };
  };
  const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
  const a = await device(), b = await device();
  await a.page.goto('/rpg.html?debug=1');
  await createChar(a.page, 'เครื่องหนึ่ง', 'ขุนศึก');
  await a.page.waitForFunction(() => window.__ready);
  await a.page.evaluate(() => { const g = window.__rpgDebug.gear(), it = window.RpgCore.makeItem('sword', 3, 'normal'); it.tag = 'vault'; g.inv = [it]; window.__rpgDebug.chars().gold = 1500;
    window.RpgVault.put(g, 'village', it, Date.now()); window.__rpgDebug.chars().gold -= window.RpgVault.rent(g, 'village', 1500, Date.now()).cost; window.RpgGame.flush(); localStorage.setItem('tanot:rpg:settings', '{"music":false}'); });
  expect(await sync(a.page)).toBe('ok');

  await b.page.goto('/rpg.html');
  expect(await sync(b.page)).toBe('ok');
  await expect(b.page.locator('#rpg-start .card h2')).toHaveText('เครื่องหนึ่ง');
  expect(await b.page.evaluate(() => [localStorage.getItem('tanot:rpg:settings'), localStorage.getItem('tanot:rpg:save') !== null])).toEqual([null, true]);

  // คลังประจำเมือง: ของ ทอง และสัญญาไปด้วยกันทั้งก้อน
  const vault = async (p) => { const s = await read(p, SAVE), v = s.gear.vault.village; return [s.char.gold, v.extra, v.items.map((i) => i.tag), s.gear.inv.map((i) => i.tag)]; };
  expect(await vault(b.page)).toEqual([500, 10, ['vault'], []]);

  // เครื่อง B แก้เซฟ ระหว่าง A เล่นอยู่
  await b.page.evaluate(() => { const s = window.RpgSave.load().save; s.char.gold = 4000; s.gear.inv.push(...s.gear.vault.village.items.splice(0)); window.RpgSave.write(null, s); });
  expect(await sync(b.page)).toBe('ok');
  expect(await sync(a.page)).toBe('ok');
  const dlg = a.page.locator('dialog.dialog');
  await expect(dlg).toContainText('มีเซฟใหม่จากเครื่องอื่น');
  await a.page.evaluate(() => window.RpgGame.flush()); // ระหว่างถามต้องไม่เขียนทับ
  expect((await read(a.page, SAVE)).char.gold).toBe(4000);
  await dlg.getByRole('button', { name: 'โหลดเซฟใหม่' }).click();
  await expect(a.page.locator('#rpg-start .card')).toContainText('4,000');
  expect(await vault(a.page)).toEqual([4000, 10, [], ['vault']]); // ถอนที่เครื่อง B: เหลือชิ้นเดียว ไม่งอกในคลังของ A
  await a.ctx.close(); await b.ctx.close();
});

test('ขนาดเซฟตอนกระเป๋าเต็มทุกช่องต่ำกว่าเพดาน /api/sync มาก', () => {
  const P = require('../rpg-core.js');
  const S = require('../rpg-save.js');
  const gear = { v: 3, inv: [], eq: {}, stones: {}, yants: {}, shards: {}, flasks: P.newFlasks(), paths: { a: 8, b: 8, c: 8 }, school: { pick: 'wall', nodes: [1, 2, 3, 4, 5, 6, 7, 8], open: true, trial: null }, scrolls: { bag: [], uid: 100, done: 99, best: 10, init: true } };
  const rare = () => { const it = P.makeItem('sword', 40, 'rare'); it.yant = 'ye_fire:2'; it.upg = 5; it.offer = it.aff.slice(0, 3); return it; };
  for (let i = 0; i < P.BAG_SIZE; i++) gear.inv.push(rare());
  for (const s of ['weapon', 'body', 'helm', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2']) gear.eq[s] = rare();
  for (const k of [...P.YANT_ELEM_ORDER, ...P.YANT_SKILL_ORDER]) for (const t of [0, 1, 2]) gear.yants[k + ':' + t] = 9999;
  for (const a of P.AFFIXES) for (let t = 0; t < 5; t++) gear.shards[a.id + ':' + t] = P.SHARD_MAX;
  for (let i = 0; i < P.SCROLL_BAG_MAX; i++) gear.scrolls.bag.push({ tier: 10, seed: 4294967295, uid: i, mods: [{ id: 'hp', v: 60 }, { id: 'pack', v: 40 }, { id: 'dmg', v: 30 }] });
  const n = S.normalize({ v: 3, savedAt: 1, char: { level: 99, gold: 1e9 }, gear, story: { flags: Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['flag' + i, 1])) } });
  expect(n.ok).toBe(true);
  expect(n.save.gear.inv).toHaveLength(P.BAG_SIZE);
  const bytes = JSON.stringify(n.save).length;
  expect(bytes).toBeLessThan(S.WARN_BYTES);
});

const thaiLeaks = (page) => page.evaluate(() => {
  const out = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!/[\u0E00-\u0E3E\u0E40-\u0E7F]/.test(n.textContent) || !el || el.closest('[data-i18n-skip], script, style, nav, .ome-drawer, .ome-settings-panel, .ome-pal, [class^="ome-ai"]')) continue;
    if (el.checkVisibility && !el.checkVisibility()) continue;
    out.push(n.textContent.trim().slice(0, 60));
  }
  document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((el) => {
    if (el.closest('[data-i18n-skip], nav, .ome-drawer, .ome-settings-panel, .ome-pal, [class^="ome-ai"]')) return;
    for (const a of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v && /[\u0E00-\u0E3E\u0E40-\u0E7F]/.test(v)) out.push(a + ': ' + v.slice(0, 60)); }
  });
  return out;
});

test('ภาษาอังกฤษ: หน้าเริ่มและหน้าต่างในเกมไม่มีไทยหลุด (ยกเว้นเนื้อหา data-i18n-skip)', async ({ page }) => {
  await mockPhaser(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem('lang-seeded')) { localStorage.setItem('ome:lang', 'en'); sessionStorage.setItem('lang-seeded', '1'); } });
  await page.goto('/rpg.html?debug=1');
  expect(await thaiLeaks(page)).toEqual([]);
  await page.locator('#rpg-name').fill('Tan');
  await page.getByRole('button', { name: 'Create and play' }).click();
  await page.waitForFunction(() => window.__ready);
  expect(await thaiLeaks(page)).toEqual([]);
  await page.evaluate(() => { const D = window.__rpgDebug; D.chars().level = 20; D.chars().gold = 99999; for (let i = 0; i < 60; i++) D.gearDrop(D.monsters()[0]); D.maps.state().best = 6; });
  await page.evaluate(() => { const D = window.__rpgDebug, P = window.RpgCore; D.school().open = true; for (let i = 0; i < 3; i++) D.maps.state().bag.push({ ...P.rollScroll(3 + i), uid: 900 + i }); D.gear().eq.weapon = P.makeItem('sword', 20, 'rare'); });
  for (const key of ['KeyI', 'KeyG', 'KeyT', 'KeyJ', 'KeyN']) {
    await page.keyboard.press(key);
    await page.evaluate(() => window.__tick());
    expect(await thaiLeaks(page), key).toEqual([]);
    await page.keyboard.press('Escape');
  }
  // สลับภาษาระหว่างเล่น = บันทึกแล้วกลับหน้าเริ่มเป็นภาษาใหม่
  await page.evaluate(() => window.OME_LANG.set('th'));
  await expect(page.getByRole('button', { name: 'เล่นต่อ' })).toBeVisible();
});

test('สลับภาษาสดบนหน้าเริ่ม th → en → th', async ({ page }) => {
  await seed(page, G1_SAVE);
  await page.goto('/rpg.html');
  await expect(page.getByRole('button', { name: 'เล่นต่อ' })).toBeVisible();
  await page.evaluate(() => window.OME_LANG.set('en'));
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  expect(await thaiLeaks(page).then((l) => l.filter((t) => t !== 'เก่า'))).toEqual([]);
  await page.evaluate(() => window.OME_LANG.set('th'));
  await expect(page.getByRole('button', { name: 'เล่นต่อ' })).toBeVisible();
});

test('ปุ่มลัดของเกมไม่กลืน Ctrl/⌘ และไม่รับตอนพิมพ์ในช่องของ palette', async ({ page }) => {
  await mockPhaser(page);
  await page.goto('/rpg.html?debug=1');
  await createChar(page, 'k');
  await page.waitForFunction(() => window.__ready);
  await page.keyboard.press('Control+KeyI');
  await expect(page.locator('.rpg-win.open')).toHaveCount(0);
  await page.keyboard.press('Control+KeyK');
  const input = page.locator('.ome-pal-input');
  await expect(input).toBeVisible();
  await input.pressSequentially('iv');
  await expect(input).toHaveValue('iv');
  await expect(page.locator('.rpg-win.open, .as-win.open')).toHaveCount(0);
});
