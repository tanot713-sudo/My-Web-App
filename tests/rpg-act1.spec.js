// @ts-check
// องก์ 1 ในเกมจริง (G6 PR 3): เดินถึงก้นถ้ำ คำพูดบอส จุดเริ่ม แก่นผลึก — Phaser จริง
const { test, expect } = require('@playwright/test');
const path = require('path');

/** @param {import('@playwright/test').Page} page */
async function play(page) {
  /** @type {string[]} */ const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  return errors;
}
/** ตัวขับเวลา: เดินเฟรมเอง @param {import('@playwright/test').Page} page */
async function drive(page) {
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
}

test('ถ้ำชั้น 2 และปราสาทชั้น 2 ไม่มีกำแพงล่องหนจากภูเขาโลกนอก · ภูเขาโลกนอกยังกัน', async ({ page }) => {
  const errors = await play(page);
  const r = await page.evaluate(() => {
    const D = /** @type {any} */ (window).__rpgDebug;
    // เดินทีละ 1/4 ช่องจากจุดเข้า → ทุกจุดที่ถึงได้ (พิกัดในห้อง)
    const walk = (/** @type {number} */ ox, /** @type {number} */ oy, /** @type {number} */ w, /** @type {number} */ h, /** @type {number[]} */ from) => {
      const N = 4, seen = new Set([from[0] * N + ',' + from[1] * N]), q = [[from[0] * N, from[1] * N]];
      while (q.length) {
        const [x, y] = /** @type {number[]} */ (q.pop());
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = x + dx, b = y + dy, k = a + ',' + b;
          if (a < 0 || b < 0 || a > (w - 1) * N || b > (h - 1) * N || seen.has(k) || D.solid(ox + a / N, oy + b / N)) continue;
          seen.add(k); q.push([a, b]);
        }
      }
      return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => [...seen].some((k) => { const [a, b] = k.split(',').map(Number); return Math.hypot(a / N - x, b / N - y) <= r; });
    };
    const c2 = walk(420, 40, 24, 16, [2, 13]), d2 = walk(300, 30, 22, 14, [2, 2]);
    const walls = D.walls();
    let mountain = 0; for (let x = 0; x < 120; x++) for (let y = 0; y < 90; y++) if (D.solid(x, y) && !walls.some((/** @type {any} */ t) => Math.hypot(t.x - x, t.y - y) < t.r)) mountain++;
    return { core: c2(21.5, 1, 1), chest: c2(12, 3, 1), row12: d2(6, 12, 0.1), row13: d2(6, 13, 0.1), mountain };
  });
  expect(r).toMatchObject({ core: true, chest: true, row12: true, row13: true });
  expect(r.mountain).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});

test('คำพูดบอสลอยเหนือตัว ไม่ใช้ช่องชื่อท่า · บรรทัดเศษผลึกขึ้นครั้งแรกครั้งเดียว · ภาพคืนหมด', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await play(page); await drive(page);
  const r = await page.evaluate(() => {
    const T = /** @type {any} */ (window).T, D = T.D, out = /** @type {any} */ ({}); T.target(null);
    const said = /** @type {any[]} */ ([]), add = T.scene.add, text = add.text;
    add.text = function (/** @type {any[]} */ ...a) { const o = text.apply(this, a); if (/อีกแล้วหรือ|เจ้าเคยฆ่า|ข้านับผิด|หันกลับไปมอง|เศษผลึก/.test(a[2])) said.push(o); return o; };
    const words = () => said.map((o) => o.text.replace(/\n/g, ''));
    const boss = (/** @type {string} */ k) => D.monsters().find((/** @type {any} */ m) => m.boss && !m.dungeon && !m.bossKey && m.kind === k);
    const view = T.scene.cameras.main.worldView; // ตัวขับเวลาไม่วาด กล้องไม่ตาม: ตั้งกรอบที่กล้องเห็นเอง
    const fight = (/** @type {string} */ k, /** @type {number} */ drop) => {
      const m = boss(k); said.length = 0; D.tp(m.homeX + 0.9, m.homeY);
      Object.assign(m, { x: m.homeX, y: m.homeY, alive: true, engaged: false, spoke: false, respawnAt: 1e18, stunUntil: 0, nextAtk: 1e18, hp: 5, maxHp: 5, ail: null }); D.chars().hp = 1e4;
      const p = D.iso(m.homeX, m.homeY); view.x = p.x - view.width / 2; view.y = p.y - drop;
      const ok = () => { const b = said[said.length - 1].getBounds(); return drop > 200 ? b.bottom < m.bar.y && Math.abs(b.centerX - m.gfx.x) < 1 : b.y > view.y + 60 && b.x > view.x && b.right < view.right; };
      T.run(300); const start = words(); let above = !said[0] || ok();
      D.applyDamage({ type: 'monster', ref: m }, 50, 't'); T.run(300); above = above && ok();
      T.run(6000, 40); m.respawnAt = 1e18; const o = { start, all: words(), above, left: said.filter((q) => q.scene).length }; return o;
    };
    for (const k of ['pret', 'kumbhan', 'hera']) out[k] = [fight(k, 400), fight(k, 90)];
    return out;
  });
  const shard = 'เศษผลึกเต้นจังหวะเดียวกับแสงบนเขา', ask = 'เจ้าเคยฆ่าข้าหรือยัง';
  const text = (/** @type {any} */ x) => [x.start, x.all];
  expect(r.pret.map(text)).toEqual([[[], ['อีกแล้วหรือ']], [[], ['อีกแล้วหรือ']]]);
  expect(r.kumbhan.map(text)).toEqual([[[ask], [ask, 'งั้นข้านับผิด เริ่มใหม่ก็ได้', shard]], [[ask], [ask, 'งั้นข้านับผิด เริ่มใหม่ก็ได้']]]);
  expect(r.hera.map(text)).toEqual([[[], ['(มันหันกลับไปมองหลุม)', shard]], [[], ['(มันหันกลับไปมองหลุม)']]]);
  for (const [k, l] of Object.entries(r)) for (const x of l) expect([x.above, x.left], k).toEqual([true, 0]);
  expect(errors).toEqual([]);
});
