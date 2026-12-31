// @ts-check
// ปุ่มสัมผัสของ rpg.html (G3) บนจอ iPhone แนวนอน — Phaser จริง, นิ้วจริงผ่าน CDP (หลายนิ้วพร้อมกันได้)
const { test, expect } = require('@playwright/test');
test.describe.configure({ timeout: 120000 }); // เครื่อง CI วาดเกมไม่ถึง 2 fps

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

async function play(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.locator('#rpg-name').fill('ทดสอบ');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).tap();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted && document.querySelector('#t-atk'), null, { timeout: 45000 });
  return errors;
}
const SLOW = { timeout: 30000 }; // เกมเดินต่อเฟรม เครื่อง CI วาดได้แค่ 2–3 เฟรม/วินาทีในบางรอบ
const me = (page) => page.evaluate(() => /** @type {any} */ (window).__rpgDebug.me());
const center = async (page, sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  return (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}
// ออกไปทุ่งโล่งนอกหมู่บ้าน (ในรั้วเป็นเขตปลอดภัย) แล้วย้ายมอนสเตอร์ธรรมดาตัวหนึ่งมาประชิดตัวเรา แล้วเติมเลือดให้ตัวนั้น
const nearMonster = (page) => page.evaluate(() => {
  const d = /** @type {any} */ (window).__rpgDebug, w = /** @type {any} */ (window);
  if (d.inVillage(...d.me())) d.tp(18, 13);
  const m = w.__target || d.monsters().find((x) => x.alive && !x.boss && !x.dungeon), [x, y] = d.me();
  for (const o of d.monsters()) if (o !== m && Math.hypot(o.x - x, o.y - y) < 6) { o.alive = false; o.respawnAt = 1e15; o.gfx.setVisible(false); } // ตัวอื่นไม่แย่งเป้า
  m.rar = null; // มอนพิเศษบางตัวฟื้นเลือดเต็มก่อนเทสต์อ่านทัน
  m.x = m.patrolOX = m.patrolTX = m.homeX = x + 0.6; m.y = m.patrolOY = m.patrolTY = m.homeY = y;
  m.hp = m.maxHp = 5000;
  w.__target = m; w.__low = m.hp;
  // เป้าตามติดตัวเรา: วัดว่าปุ่มทำงาน ไม่ใช่ว่าเครื่องช้าส่งนิ้วทันก่อนเป้าเดินพ้นระยะไหม
  w.__pin = w.__pin || setInterval(() => { const [px, py] = d.me(); m.x = m.homeX = px + 0.6; m.y = m.homeY = py; w.__low = Math.min(w.__low, m.hp); }, 16);
});
const targetHp = (page) => page.evaluate(() => { const w = /** @type {any} */ (window); return Math.min(w.__low, w.__target.hp); }); // เลือดต่ำสุดที่เห็น: เดินเข้าเขตหมู่บ้านแล้วมอนฟื้นเร็ว

test('ระหว่างโหลดภาพ: เห็นตัวโหลด ไม่เห็น HUD ที่ยังไม่จัดวาง', async ({ page }) => {
  let release; const gate = new Promise((ok) => { release = ok; });
  await page.route(/\/assets\/rpg\/sprites\/(mon|shd)\//, async (r) => { await gate; await r.continue(); });
  await page.goto('/rpg.html?debug=1');
  await page.locator('#rpg-name').fill('ทดสอบ');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).tap();
  await page.locator('.rpg-open').waitFor({ state: 'attached', timeout: 45000 });
  await page.locator('#game-container canvas').waitFor({ state: 'attached', timeout: 45000 });
  await expect(page.locator('#rpg-loading')).toBeVisible();
  await expect(page.locator('#rpg-exit')).toBeVisible();
  for (const q of ['.rpg-side', '#rpg-hud .h-map', '#rpg-hud .h-quest', '#t-life', '.rpg-open']) await expect(page.locator(q)).toBeHidden();
  release();
  await expect(page.locator('#t-atk')).toBeVisible({ timeout: 45000 });
  for (const q of ['.rpg-side', '#rpg-hud .h-map', '#rpg-hud .h-quest']) await expect(page.locator(q)).toBeVisible();
  await expect(page.locator('#rpg-loading')).toBeHidden(SLOW);
  await expect(page.locator('body')).not.toHaveClass(/rpg-booting/);
});

test('จอย: เดินตามนิ้ว ปล่อยแล้วหยุด', async ({ page }) => {
  const errors = await play(page);
  const touch = await fingers(page);
  const start = await me(page);
  await touch('touchStart', [{ x: 180, y: 260, id: 1 }]);
  await touch('touchMove', [{ x: 120, y: 260, id: 1 }]);
  await expect.poll(async () => { const p = await me(page); return (p[0] - start[0]) - (p[1] - start[1]); }, SLOW).toBeLessThan(-1); // ซ้ายบนจอ = x ลด y เพิ่ม
  await touch('touchEnd');
  // การผ่อนความเร็วคิดต่อเฟรม (เครื่องช้า = นานกว่า) → รอจนตำแหน่งนิ่งครบ 10 เฟรม ไม่ใช่รอเวลาตายตัว
  await expect.poll(() => page.evaluate(async () => {
    const d = /** @type {any} */ (window).__rpgDebug, a = String(d.me());
    for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
    return String(d.me()) === a;
  }), SLOW).toBe(true);
  expect(errors).toEqual([]);
});

test('โจมตี สกิล และเดินพร้อมตี', async ({ page }) => {
  const errors = await play(page);
  const touch = await fingers(page);
  await nearMonster(page);
  await page.locator('#t-atk').tap();
  await expect.poll(() => targetHp(page), SLOW).toBeLessThan(5000);

  await nearMonster(page);
  await page.locator('#t-sk0').tap();
  await expect.poll(() => targetHp(page), SLOW).toBeLessThan(5000);
  await expect(page.locator('#t-sk0 small')).toHaveText(/\d/); // คูลดาวน์

  // สองนิ้ว: ค้างจอยไว้แล้วกดโจมตี
  await nearMonster(page);
  const atk = await center(page, '#t-atk');
  const joy = { x: 180, y: 260, id: 1 };
  await touch('touchStart', [joy]);
  await touch('touchMove', [{ ...joy, x: 164 }]); // เดินเบาๆ
  const before = await me(page);
  await touch('touchStart', [{ ...joy, x: 164 }, { ...atk, id: 2 }]);
  await expect.poll(() => targetHp(page), SLOW).toBeLessThan(5000);
  await expect.poll(async () => { const p = await me(page); return Math.hypot(p[0] - before[0], p[1] - before[1]); }, SLOW).toBeGreaterThan(0.2);
  await touch('touchEnd');
  expect(errors).toEqual([]);
});

test('สกิลออกตอนนิ้วแตะ ไม่รอยกนิ้ว · จอสั่นปิดได้จากเมนู ≡ และจำค่าไว้', async ({ page }) => {
  const errors = await play(page);
  const touch = await fingers(page);
  await nearMonster(page);
  await touch('touchStart', [{ ...(await center(page, '#t-sk0')), id: 1 }]);
  await expect.poll(() => targetHp(page), SLOW).toBeLessThan(5000); // นิ้วยังแตะอยู่
  await touch('touchEnd');

  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:rpg:settings') || '{}').shake);
  for (const on of [false, true]) {
    await page.locator('#t-menu').tap();
    await page.locator('#t-sheet [data-k="shake"]').tap();
    expect(await saved()).toBe(on);
    if (await page.locator('#t-sheet').isVisible()) await page.locator('#t-menu').tap();
  }
  expect(errors).toEqual([]);
});

test('เมนู ≡: เปิดกระเป๋า · ไม่มีปุ่มออกลอยบนจอ · ไม่มีป้ายคีย์บอร์ด', async ({ page }) => {
  const errors = await play(page);
  await expect(page.locator('#rpg-exit')).toBeHidden();
  await page.locator('#t-menu').tap();
  await expect(page.locator('#t-sheet')).toBeVisible();
  await expect(page.locator('#t-sheet [data-k="exit"]')).toBeVisible();
  expect(await page.locator('#t-sheet').innerText()).not.toMatch(/\((กด )?(Esc|Shift|[A-Z])\)/);
  await page.locator('#t-sheet [data-k="bag"]').tap();
  await expect(page.locator('#rpg-root .rpg-win')).toBeVisible();
  await expect(page.locator('#t-atk')).toBeHidden(); // ปุ่มต่อสู้ไม่ทับหน้าต่าง
  expect(errors).toEqual([]);
});

test('ปุ่มไม่ทับกันและใหญ่พอ (844×390 และ 667×375)', async ({ page }) => {
  await play(page);
  for (const size of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    const boxes = await page.locator('#rpg-touch button:visible').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, x: r.x, y: r.y, w: r.width, h: r.height }; }));
    for (const a of boxes) {
      expect(Math.min(a.w, a.h), a.id).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(({ id, x, y }) => document.getElementById(id).contains(document.elementFromPoint(x, y)), { id: a.id, x: a.x + a.w / 2, y: a.y + a.h / 2 }), a.id + ' ไม่มีอะไรทับ (เช่นแถบเมนูล่างของเว็บ)').toBe(true);
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= size.width && a.y + a.h <= size.height, a.id + ' อยู่ในจอ').toBeTruthy();
      for (const b of boxes) {
        if (a.id >= b.id) continue;
        const dx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w)), dy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
        const gap = a.id.startsWith('t-sk') || a.id === 't-atk' || b.id === 't-atk' // ปุ่มกลม: วัดจากจุดกลาง
          ? Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - (a.w + b.w) / 2
          : Math.hypot(dx, dy);
        expect(gap, a.id + ' กับ ' + b.id).toBeGreaterThanOrEqual(7.5);
      }
    }
  }
});

test('แนวตั้ง = หยุดเกม + บอกให้หมุนจอ · สลับแอป = เซฟแล้วหยุด', async ({ page }) => {
  const errors = await play(page);
  const paused = () => page.evaluate(() => /** @type {any} */ (window).__rpgDebug.scene().scene.isPaused());
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rpg-rotate')).toBeVisible();
  await expect.poll(paused).toBe(true);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rpg-rotate')).toBeHidden();
  await expect.poll(paused).toBe(false);

  const hide = (hidden) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await page.evaluate(() => localStorage.removeItem('tanot:rpg:save'));
  await hide(true);
  await expect.poll(paused).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('tanot:rpg:save'))).toContain('ทดสอบ');
  await hide(false);
  await expect.poll(paused).toBe(false);
  expect(errors).toEqual([]);
});

test('แผงร้านเป็นแผ่นเต็มจอ ซื้อได้ ปุ่มใหญ่พอ · หน้าต่างกระเป๋าเต็มจอ', async ({ page }) => {
  const errors = await play(page);
  await page.locator('#t-menu').tap();
  await page.locator('#t-sheet [data-k="shop"]').tap();
  const panel = page.locator('#t-panel');
  await expect(panel).toBeVisible();
  const buy = panel.locator('.t-body button').first();
  expect((await buy.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(panel.locator('.rk-side')).toContainText('20'); // ทองเริ่มต้น
  await buy.tap(); // ขวดเลือด 10 ทอง
  await expect(panel.locator('.t-note')).not.toBeEmpty();
  await panel.locator('.t-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(panel.locator('.t-body .t-line').last()).toBeInViewport(); await expect(panel.locator('.rk-side')).toHaveText(/^\D*10$/); // ทองเหลือ
  await panel.locator('header button').tap();
  await expect(panel).toBeHidden();
  await expect(page.locator('#t-atk')).toBeVisible();

  await page.locator('#t-menu').tap();
  await page.locator('#t-sheet [data-k="bag"]').tap();
  const win = await page.locator('#rpg-root .rpg-win').boundingBox();
  expect([win.x, win.y, win.width, win.height]).toEqual([0, 0, 844, 390]);
  expect(errors).toEqual([]);
});

test('เริ่มเกมตอนถือแนวตั้ง แล้วหมุนเป็นแนวนอน = เล่นได้', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/rpg.html?debug=1');
  await page.locator('#rpg-name').fill('ทดสอบ');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).tap();
  await expect(page.locator('#rpg-rotate')).toBeVisible({ timeout: 45000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rpg-rotate')).toBeHidden();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await expect(page.locator('#t-atk')).toBeVisible();
});

test('ของนอกจอถูกถอดจาก display list แล้วกลับมาครบเมื่อเดินกลับ', async ({ page }) => {
  const errors = await play(page);
  // ไม่มีมอนสเตอร์: เครื่องช้าอยู่จุดไกลนานจนโดนตีตาย แล้วเกิดใหม่ในเมืองคนละที่กับจุดที่เทียบ
  await page.evaluate(() => { for (const m of /** @type {any} */ (window).__rpgDebug.monsters()) { m.alive = false; m.respawnAt = 1e15; if (m.gfx) m.gfx.setVisible(false); } });
  // ของในโลกที่อยู่บนจอตอนนี้ (ภาพนิ่ง) + จำนวนของที่ถูกถอด/หลงเหลือ
  const look = () => page.evaluate(() => {
    const d = /** @type {any} */ (window).__rpgDebug, s = d.scene(), v = s.cameras.main.worldView;
    const inView = (o) => o.scrollFactorX === 1 && o.x > v.x && o.x < v.right && o.y > v.y && o.y < v.bottom;
    const l = s.children.list;
    return {
      images: l.filter((o) => o.type === 'Image' && inView(o)).map((o) => `${o.texture.key}@${Math.round(o.x)},${Math.round(o.y)}`),
      // ไม่นับละออง/เงา: โหมดเครื่องช้า (lowFx) ตั้งใจซ่อนไว้แม้อยู่บนจอ
      lost: d.parked().filter((o) => o.scene && inView(o) && !(o.__fx || (o.type === 'Ellipse' && o.fillColor === 0))).length,
      parked: d.parked().length,
      unsorted: l.filter((o, i) => i && l[i - 1].depth > o.depth).length,
    };
  });
  // กล้องตามทันทีในเทสต์นี้ แล้วรอเป็นจำนวนเฟรม (ไม่ใช่เวลา) — ผลไม่ขึ้นกับความเร็วเครื่อง
  await page.evaluate(() => { /** @type {any} */ (window).__rpgDebug.scene().cameras.main.setLerp(1, 1); });
  const settle = async () => {
    await expect.poll(() => page.evaluate(async () => {
      const v = /** @type {any} */ (window).__rpgDebug.scene().cameras.main.worldView, at = () => [Math.round(v.centerX), Math.round(v.centerY)].join();
      const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
      await frames(5);
      const a = at();
      await frames(10); // เกิน 8 เฟรม = cullWorld ทำงานอย่างน้อยหนึ่งรอบ
      return at() === a;
    }), SLOW).toBe(true);
    return look();
  };
  const before = await settle();
  const [x, y] = await me(page);
  expect(before.parked).toBeGreaterThan(1000);
  await page.evaluate(([px, py]) => /** @type {any} */ (window).__rpgDebug.warp(px + 30, py + 30), [x, y]);
  const away = await settle();
  expect(away.lost).toBe(0);
  await page.evaluate(([px, py]) => /** @type {any} */ (window).__rpgDebug.warp(px, py), [x, y]);
  const after = await settle();
  expect(after.lost).toBe(0);
  expect(after.unsorted).toBe(0);
  expect(after.images).toEqual(before.images); // ครบและลำดับชั้นเดิม
  expect(errors).toEqual([]);
});

test('ปุ่มยา: ตัวเลข = จำนวนครั้งที่ใช้ได้จริง (ขวดเติม + ยาในกระเป๋า) จางเมื่อหมดทั้งคู่', async ({ page }) => {
  const errors = await play(page);
  const life = page.locator('#t-life'), mana = page.locator('#t-mana');
  // ฆ่ามอนสเตอร์ = ขวดได้ชาร์จเพิ่ม → เอาออกให้หมดก่อน
  await page.evaluate(() => { for (const m of /** @type {any} */ (window).__rpgDebug.monsters()) { m.alive = false; m.respawnAt = 1e15; if (m.gfx) m.gfx.setVisible(false); } });
  const stock = (flask, potions) => page.evaluate(([f, p]) => {
    const c = /** @type {any} */ (window).__rpgDebug.chars(); c.gear.flasks.life.ch = c.gear.flasks.mana.ch = f; c.potions = c.mpotions = p; c.hp = 5; c.mp = 0;
  }, [flask, potions]);
  // [ชาร์จในขวด (ใช้ครั้งละ 10), ยาในกระเป๋า, เลขบนปุ่ม]
  for (const [flask, potions, uses] of [[0, 9, 9], [40, 1, 5], [15.4, 0, 1], [9.9, 0, 0]]) {
    await stock(flask, potions);
    for (const b of [life, mana]) {
      await expect(b.locator('small')).toHaveText(String(uses), SLOW);
      if (uses) await expect(b).not.toHaveClass(/dim/, SLOW); else await expect(b).toHaveClass(/dim/, SLOW);
    }
  }
  // ขวดหมดแต่มียา: กดแล้วเลือดขึ้น เลขลดทีละหนึ่ง
  await stock(0, 2);
  await expect(life.locator('small')).toHaveText('2', SLOW);
  await life.tap();
  await expect(life.locator('small')).toHaveText('1', SLOW);
  expect(await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.chars().hp)).toBeGreaterThan(5);
  // คูลดาวน์ยา: เงาหมุนบนปุ่มที่เพิ่งกด แล้วหายเอง
  const shade = (b) => b.evaluate((e) => Number(e.style.getPropertyValue('--cd')));
  await expect.poll(() => shade(life), SLOW).toBeGreaterThan(0);
  await expect.poll(() => shade(life), SLOW).toBe(0);
  expect(errors).toEqual([]);
});

test('แต้มสกิลค้าง: ป้ายเลขบนปุ่ม ≡ และช่องทักษะในเมนู หายเมื่อใช้หมดหรือไม่มีท่าให้อัป', async ({ page }) => {
  const errors = await play(page);
  const menu = page.locator('#t-menu'), badge = menu.locator('.t-badge'), inSheet = page.locator('#t-sheet [data-k="skills"] .t-badge');
  const set = (patch) => page.evaluate((p) => { Object.assign(/** @type {any} */ (window).__rpgDebug.chars(), p); }, patch);
  await expect(badge).toBeHidden();
  await set({ skillPoints: 2 });
  await expect(badge).toHaveText('2', SLOW);
  await expect(badge).toBeVisible();
  await expect(menu).toHaveAttribute('aria-label', /2/);
  await menu.tap();
  await expect(inSheet).toHaveText('2');
  await page.locator('#t-sheet [data-k="skills"]').tap();
  const up = page.locator('#t-panel .t-body button.pri').first(); // ท่าแรกอัปได้ตั้งแต่เลเวล 1
  await up.tap(); await up.tap();
  await expect(page.locator('#t-panel .t-body button.pri')).toHaveCount(0);
  await page.locator('#t-panel header button').tap();
  await expect(badge).toBeHidden(SLOW);
  await expect(menu).toHaveAttribute('aria-label', 'เมนู');
  await menu.tap();
  await expect(inSheet).toHaveCount(0);
  await page.locator('#t-sheet header button').tap();
  // เลเวล 1 ท่าแรกเต็มขั้น ท่าอื่นยังล็อก: มีแต้มแต่ใช้ไม่ได้ จึงไม่ขึ้นป้ายค้าง
  await page.evaluate(() => { const d = /** @type {any} */ (window).__rpgDebug, c = d.chars(); c.skillLv = { [d.skillList()[0].id]: 8 }; c.skillPoints = 3; });
  await page.waitForTimeout(400);
  await expect(badge).toBeHidden();
  expect(errors).toEqual([]);
});

test('เควสต์องก์ 1 ด้วยนิ้ว: เดินไปหา Khem คุย เลือกคำตอบ รับรางวัลครั้งเดียวทั้งกับ NPC และในสมุด', async ({ page }) => {
  const errors = await play(page);
  const touch = await fingers(page), D = (fn, a) => page.evaluate(fn, a);
  const money = () => D(() => { const c = /** @type {any} */ (window).__rpgDebug.chars(); return [c.gold, c.level * 1000 + c.xp, c.questClaimed.join()]; });
  const guide = () => D(() => { // บรรทัดเควสต์หลักบน HUD: มองเห็นและอยู่ในจอ
    const t = document.querySelector('#rpg-hud .h-quest'), sp = t && t.querySelector('span'); if (!t || !sp || getComputedStyle(t).visibility !== 'visible') return null;
    const b = sp.getBoundingClientRect(); return { text: (t.textContent || '').trim(), fits: b.width > 0 && b.left >= 0 && b.right < 330 && b.bottom < 110 && sp.scrollWidth <= sp.clientWidth + 1 };
  });
  await D(() => { const d = /** @type {any} */ (window).__rpgDebug; d.monsters().forEach((m) => { m.alive = false; m.respawnAt = 1e15; m.gfx.setVisible(false); }); d.tp(3.3, 23.7); });
  await expect.poll(guide, SLOW).toEqual({ text: 'ปราบมอนสเตอร์ในทุ่ง 0/3', fits: true });
  await D(() => { /** @type {any} */ (window).__rpgDebug.chars().questNagaKills = 3; });
  await expect.poll(guide, SLOW).toEqual({ text: 'กลับไปหาเข้มที่หมู่บ้าน', fits: true });
  // เดินไปจนปุ่มคุยขึ้น
  await touch('touchStart', [{ x: 120, y: 260, id: 1 }]); await touch('touchMove', [{ x: 180, y: 260, id: 1 }]);
  await expect(page.locator('#t-talk')).toHaveText('คุยกับเข้ม', SLOW); await touch('touchEnd');
  const before = await money();
  await page.locator('#t-talk').tap();
  const panel = page.locator('#t-panel'), answers = panel.locator('.t-body button'), say = page.locator('#t-say'), next = say.locator('[data-k=next]');
  const reply = async () => { await expect(say).toBeVisible(); while (await next.isVisible()) await next.tap(); await say.locator('.t-ask button').first().tap(); };
  await reply(); // รายงาน M01
  await expect.poll(async () => (await money())[2]).toBe('q1_hunt');
  const paid = await money(); expect(paid[0]).toBe(before[0] + 50); expect(paid[1]).toBeGreaterThan(before[1]);
  await reply(); await expect(say).toBeHidden();
  await expect.poll(guide, SLOW).toEqual({ text: 'ปราบพญาเปรตที่ป่าเหนือ', fits: true });
  // คุยซ้ำ: บทรับรางวัลไม่โผล่อีก · ในสมุดขึ้นว่ารับแล้ว กดซ้ำไม่ได้
  await D(() => { const d = /** @type {any} */ (window).__rpgDebug; d.chars().zoneBossKills = { pret: 1 }; d.openQuest(0); });
  const rows = panel.locator('.t-line'); await expect(rows.first()).toContainText('รับรางวัลแล้ว'); await expect(rows.first().locator('button')).toHaveCount(0);
  // กลับกัน: รับ M02 ในสมุดก่อน แล้ว Thong ต้องไม่จ่ายซ้ำ
  await rows.nth(1).locator('button').tap(); await expect.poll(async () => (await money())[2]).toBe('q1_hunt,q8_forest');
  const book = await money();
  const node = await D(() => { const w = /** @type {any} */ (window), c = w.__rpgDebug.chars(); return w.RpgStory.entry('npc_farmer', c.story, { level: 1, gold: 0, zoneBossKills: c.zoneBossKills, quests: w.RpgQuests.questMap(c) }); });
  expect(node).not.toBe('t_pret_done');
  await D(() => { /** @type {any} */ (window).__rpgDebug.talk('npc_farmer', 't_pret_done'); }); await reply(); // บังคับเปิดบทรับรางวัลเดิม
  expect(await money()).toEqual(book);
  await say.locator('header button').tap(); await expect(say).toBeHidden();
  // เครื่องหมาย ! กับแถวคุยของ NPC ในร้าน · ปุ่มร้านเดิมยังอยู่
  for (const [k, name] of [['trainer', 'ไกร'], ['cook', 'พริก'], ['smith', 'เล็ก']]) {
    await D((p) => { /** @type {any} */ (window).__rpgDebug.panels[p](); }, k);
    await expect(answers.first()).toHaveText('คุยกับ' + name); expect(await answers.count()).toBeGreaterThanOrEqual(3);
  }
  expect(errors).toEqual([]);
});

test('แผนที่: เปิดจากมินิแมป กล้องถอย ลากดูได้ ซูมออกเป็นทั้งโลก ปิดแล้วกล้องกลับที่ตัว', async ({ page }) => {
  const errors = await play(page), cam = () => page.evaluate(() => { const D = /** @type {any} */ (window).__rpgDebug, c = D.scene().cameras.main, v = c.worldView; return { big: D.bigMap(), zoom: c.zoom, x: v.centerX, y: v.centerY }; });
  await page.evaluate(() => { const D = /** @type {any} */ (window).__rpgDebug; D.tp(24, 16); });
  const say = page.locator('#t-say'); if (await say.isVisible()) await say.locator('.rk-close').tap();
  const map = page.locator('.rk-map'), press = (k) => map.locator(`[data-k=${k}]`), old = await cam();
  await page.locator('#rpg-hud .h-map').tap(); await expect(map).toBeVisible();
  await expect(page.locator('#rpg-hud .h-quest')).toBeHidden(); await expect(page.locator('#t-atk')).toBeHidden();
  await expect.poll(async () => (await cam()).zoom, SLOW).toBeLessThan(old.zoom / 2);
  for (const b of await map.locator('button').all()) { const r = await b.boundingBox(); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44); expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(844); expect(r.y + r.height).toBeLessThanOrEqual(390); }
  // โลกหยุด ตัวเราไม่เดิน · ลากซ้าย = กล้องไปทางขวา
  await page.waitForTimeout(400); const from = await cam(), stand = await me(page), touch = await fingers(page);
  await touch('touchStart', [{ x: 500, y: 220 }]); for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 500 - i * 30, y: 220 }]); await touch('touchEnd');
  await expect.poll(async () => (await cam()).x, SLOW).toBeGreaterThan(from.x + 100); expect(await me(page)).toEqual(stand);
  // ทั้งโลก: ใช้ภาพนิ่ง กล้องเกมกลับระยะเดิม (ไม่วาดทั้งโลกทุกเฟรม)
  await expect(press('in')).toBeDisabled(); await press('out').tap(); await expect(map).toHaveClass(/far/); await expect(press('out')).toBeDisabled();
  expect((await cam()).zoom).toBeCloseTo(old.zoom, 3);
  await press('in').tap(); await expect(map).not.toHaveClass(/far/);
  await map.locator('.rk-close').tap(); await expect(map).toBeHidden(); expect((await cam()).big).toBe(false);
  await expect.poll(async () => { const c = await cam(); return Math.abs(c.zoom - old.zoom) < 0.01 && (await page.evaluate(([x, y]) => { const D = /** @type {any} */ (window).__rpgDebug, p = D.iso(...D.me()); return Math.hypot(p.x - x, p.y - y); }, [c.x, c.y])) < 90; }, SLOW).toBe(true);
  await expect(page.locator('#t-atk')).toBeVisible(); expect(errors).toEqual([]);
});
