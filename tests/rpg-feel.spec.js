// @ts-check
// ความรู้สึกตอนกดของ rpg.html (G3b) — Phaser จริง เดินเฟรมเองด้วย fixtures/rpg-driver.js จึงวัดเวลาได้เป๊ะ
const { test, expect } = require('@playwright/test');
const path = require('path');

test.use({ viewport: { width: 1100, height: 760 } });

/** @type {string[]} */
let errors = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: 'สร้างและเริ่มเล่น' }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  // ไปทุ่งโล่งกลางแผนที่ (จุดเริ่มจริงอยู่ในหมู่บ้าน กลิ้งแล้วชนของ) แล้วรอภาพบอสแถวนั้นขึ้นครบ: ตัวขับหยุดลูปแล้วโหลดต่อไม่ได้
  await page.waitForFunction(() => {
    const D = /** @type {any} */ (window).__rpgDebug, s = D.scene(); D.tp(18, 13);
    const near = D.monsters().filter((/** @type {any} */ m) => m.boss && !m.area && !m.dungeon && m.art && Math.hypot(m.x - 18, m.y - 13) < 17);
    return !s.load.isLoading() && D.monsters().every((/** @type {any} */ m) => !m.artLoading) && near.length > 0 && near.every((/** @type {any} */ m) => m.artOn);
  });
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready);
});
test.afterEach(() => { expect(errors).toEqual([]); });

/** @param {import('@playwright/test').Page} page @param {(a: any) => any} fn @param {any} [arg] */
const run = (page, fn, arg) => page.evaluate(fn, arg);

// ดาเมจรวมของโค้ดก่อน G3b (เลเวล 10 ไม่มีของ ไม่คริ เป้าเดียว): ตี 1 ครั้ง · ตีรัวทุก 120 ms 10 วินาที · สกิลแต่ละอัน
const OLD = {
  knight: { hit: 24, hold: 504, skills: { k_cleave: 43, k_bash: 36, k_cry: 0, k_slam: 72 } },
  rogue: { hit: 24, hold: 672, skills: { r_dash: 77, r_poison: 79, r_smoke: 14, r_kill: 120 } },
  archer: { hit: 24, hold: 504, skills: { a_multi: 43, a_power: 77, a_rain: 72, a_focus: 0 } },
  mage: { hit: 24, hold: 504, skills: { m_fire: 82, m_ice: 48, m_heal: 0, m_meteor: 96 } },
};
const BIG = ['a_rain', 'm_meteor']; // ท่าใหญ่: ดาเมจช้ากว่าได้ แต่เอฟเฟกต์ต้องเริ่มทันที
const KEYS = ['ONE', 'TWO', 'THREE', 'FOUR'];

test('ตีปกติ: ท่า+เสียงออกทันที ดาเมจ ≤ 80 ms ที่ 30/60/120 FPS และดาเมจต่อวินาทีเท่าเดิม', async ({ page }) => {
  for (const [cls, old] of Object.entries(OLD)) {
    const r = await run(page, (cls) => {
      const T = /** @type {any} */ (window).T, out = { hit: {}, dmg: 0, anim: false, sound: 0, hold: 0 };
      for (const fps of [30, 60, 120]) {
        T.reset(cls); const m = T.target(0.8, 0), s = T.sounds();
        T.tap('SPACE');
        out.sound = T.sounds() - s; T.step(1000 / fps); out.anim = T.attacking();
        out.hit[fps] = 1000 / fps + (m.hp < 1e6 ? 0 : T.until(() => m.hp < 1e6, 1000, 1000 / fps));
        T.run(500); out.dmg = 1e6 - m.hp;
      }
      T.reset(cls); const m = T.target(0.8, 0);
      for (let t = 0, next = 0; t < 10000; t += T.FRAME) { if (t >= next) { T.tap('SPACE'); next += 120; } m.x = m.homeX; m.y = m.homeY; T.step(); }
      out.hold = 1e6 - m.hp;
      return out;
    }, cls);
    expect(r.anim, cls + ' ท่าในเฟรมถัดไป').toBe(true);
    expect(r.sound, cls + ' เสียงตอนกด').toBeGreaterThan(0);
    for (const [fps, ms] of Object.entries(r.hit)) expect(ms, `${cls} ดาเมจที่ ${fps} FPS`).toBeLessThanOrEqual(80);
    expect(r.dmg, cls + ' ดาเมจต่อครั้ง').toBe(old.hit);
    expect(Math.abs(r.hold / old.hold - 1), `${cls} ดาเมจต่อวินาที ${r.hold} เดิม ${old.hold}`).toBeLessThanOrEqual(0.05);
  }
});

test('สกิลทุกอัน: เอฟเฟกต์+เสียงทันที ดาเมจแรก ≤ 120 ms (ท่าใหญ่ช้ากว่าได้) ดาเมจรวมเท่าเดิม', async ({ page }) => {
  for (const [cls, old] of Object.entries(OLD)) {
    for (const [i, [id, dmg]] of Object.entries(old.skills).entries()) {
      const r = await run(page, ({ cls, key }) => {
        const T = /** @type {any} */ (window).T;
        T.reset(cls); const m = T.target(0.8, 0), s = T.sounds(), before = new Set(T.scene.children.list.concat(T.D.parked()));
        T.tap(key);
        const sound = T.sounds() - s;
        T.step(); // นับเฉพาะของใหม่ที่อยู่ในจอ: จำนวนรวมลดได้เมื่อ cullWorld ถอดของนอกจอในเฟรมเดียวกัน
        const fx = T.scene.children.list.filter((o) => !before.has(o)).length, anim = T.attacking(), key2 = T.anim().key;
        const hit = T.FRAME + (m.hp < 1e6 ? 0 : T.until(() => m.hp < 1e6, 2000));
        T.run(4500);
        return { sound, fx, anim, key: key2, hit, dmg: 1e6 - m.hp };
      }, { cls, key: KEYS[i] });
      expect(r.sound, id + ' เสียง').toBeGreaterThan(0);
      expect(r.fx, id + ' เอฟเฟกต์').toBeGreaterThan(0);
      expect(r.anim, id + ' ท่า').toBe(true);
      if (cls === 'knight') expect(r.key, id + ' ท่าของตัวเอง').toContain('_atk_' + id + '_');
      expect(r.dmg, id + ' ดาเมจรวม').toBe(dmg);
      if (dmg) expect(r.hit, id + ' เวลาถึงดาเมจ').toBeLessThanOrEqual(BIG.includes(id) ? 600 : 120);
    }
  }
});

test('จำปุ่มล่วงหน้า: กดก่อนคูลดาวน์หมดนิดเดียวออกเอง · กดเร็วไปไม่ออก · อันใหม่ทับอันเก่า · กดระหว่างกลิ้งไม่หาย', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {};
    const hits = (m) => Math.round((1e6 - m.hp) / 24);
    const second = (wait) => { T.reset(); const m = T.target(0.8, 0); T.tap('SPACE'); T.run(wait); m.x = m.homeX; m.y = m.homeY; T.tap('SPACE'); T.run(700); return hits(m); };
    out.early100 = second(360); // เหลืออีก 100 ms → ต้องจำไว้
    out.early300 = second(160); // เหลืออีก 300 ms → ต้องไม่ทำท่าเองทีหลัง
    // ตีแล้วเปลี่ยนใจเป็นสกิล ระหว่างที่ทั้งคู่ยังไม่พร้อม (กลิ้งอยู่): ออกแค่สกิล
    T.reset(); let m = T.target(0.8, 0);
    T.tap('SHIFT'); T.step(); T.tap('SPACE'); T.step(); const mp = T.D.chars().mp; T.tap('ONE');
    m.x = m.homeX; m.y = m.homeY;
    out.latest = T.until(() => T.D.chars().mp < mp, 400); T.run(60); m.hp = 1e6; T.run(300);
    out.latestOnlySkill = T.D.chars().mp <= mp - 1; // ตีปกติโดนเป้าจะได้มานาคืน
    // กดตีทันทีหลังเริ่มกลิ้ง
    T.reset(); T.target(0.8, 0); T.tap('SHIFT'); T.step(); T.tap('SPACE');
    out.duringRoll = T.until(() => T.attacking(), 400);
    // กดกลิ้งก่อนคูลดาวน์กลิ้งหมดนิดเดียว
    T.reset(); T.tap('SHIFT'); T.run(800); const a = T.D.me().join(); T.tap('SHIFT'); T.run(400); out.rollBuffered = T.D.me().join() !== a;
    return out;
  });
  expect(r.early100, 'กดล่วงหน้า 100 ms').toBe(2);
  expect(r.early300, 'กดล่วงหน้า 300 ms').toBe(1);
  expect(r.latest, 'สกิลที่กดระหว่างกลิ้ง').toBeLessThanOrEqual(160);
  expect(r.latestOnlySkill).toBe(true);
  expect(r.duringRoll, 'ตีที่กดระหว่างกลิ้ง').toBeLessThanOrEqual(160);
  expect(r.rollBuffered).toBe(true);
});

test('เครื่องช้า 3 เฟรม/วินาที: ปุ่มที่จำไว้ยังออก · แต่หยุดเกมคั่นแล้วกลับมา = ไม่ออกเอง', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {}, F = 330;
    const press2 = () => { T.reset(); const m = T.target(0.8, 0); m.stunUntil = T.now() + 1e9; T.tap('SPACE'); T.step(F); T.step(20); const hp = m.hp; T.tap('SPACE'); return () => hp - m.hp; };
    let lost = press2(); T.step(F); T.step(F); out.slow = lost();
    lost = press2(); T.scene.scene.pause(); T.run(3000, 100); T.scene.scene.resume(); T.run(400); out.paused = lost();
    return out;
  });
  expect(r.slow).toBeGreaterThan(0);
  expect(r.paused).toBe(0);
});

test('กลิ้งตัดได้ทุกท่าทุกเวลา อมตะตั้งแต่เฟรมแรก ดาเมจที่ปล่อยไปแล้วยังโดน', async ({ page }) => {
  for (const [cls, key] of [['knight', 'SPACE'], ['knight', 'FOUR'], ['rogue', 'ONE'], ['rogue', 'FOUR'], ['mage', 'FOUR'], ['archer', 'THREE']]) {
    for (const at of [0, 30, 150]) {
      const r = await run(page, ({ cls, key, at }) => {
        const T = /** @type {any} */ (window).T;
        T.reset(cls); const m = T.target(1.2, 0);
        T.tap(key); if (at) T.run(at);
        const a = T.px(), hp = T.D.chars().hp;
        T.down('A'); T.tap('SHIFT'); // กลิ้งไปทางซ้ายของจอ
        const hurt = T.D.telegraph && T.D.safe();
        T.step(); const cut = !T.attacking();
        T.run(200); const b = T.px();
        T.up('A'); T.run(1500);
        return { cut, hurt, moved: a.x - b.x, dmg: 1e6 - m.hp, hp: T.D.chars().hp - hp };
      }, { cls, key, at });
      const label = `${cls} ${key} หลังกด ${at} ms`;
      expect(r.cut, label + ' ท่าถูกตัด').toBe(true);
      expect(r.hurt, label + ' อมตะทันที').toBe(true);
      expect(r.moved, label + ' ไปทางที่กด').toBeGreaterThan(70);
      expect(r.dmg, label + ' ดาเมจยังโดน').toBeGreaterThan(0);
    }
  }
});

test('หลังดาเมจออก เดินตัดท่าเก็บได้ · พุ่งแทงแล้วเดินต่อไม่ถูกดึงกลับ', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {};
    T.reset(); const m = T.target(0.8, 0);
    T.tap('SPACE'); T.until(() => m.hp < 1e6, 300); out.stillAttacking = T.attacking();
    T.down('A'); T.step(); T.step(); out.walkCancels = /_run_/.test(T.anim().key);
    // สกิลตัดท่าเก็บ
    T.reset(); T.target(0.8, 0); T.tap('SPACE'); T.until(() => m.hp < 1e6, 300); const mp = T.D.chars().mp; T.tap('ONE'); out.skillCancels = T.D.chars().mp < mp;
    // พุ่งแทงของ Yaksha: ไม่ขยับ = ถอยกลับที่เดิม · เดิน = อยู่กับทางที่เดิน
    T.reset('rogue'); T.target(1.8, 0); const home = T.px();
    T.tap('ONE'); T.run(120); const near = T.px(); out.dashed = Math.hypot(near.x - home.x, near.y - home.y);
    T.run(900); const back = T.px(); out.returned = Math.hypot(back.x - home.x, back.y - home.y);
    T.reset('rogue'); T.target(1.8, 0); T.tap('ONE'); T.run(140); const p0 = T.px(); T.down('S'); T.run(700); const p1 = T.px();
    out.free = { down: p1.y - p0.y, side: Math.abs(p1.x - p0.x) };
    return out;
  });
  expect(r.stillAttacking).toBe(true);
  expect(r.walkCancels).toBe(true);
  expect(r.skillCancels).toBe(true);
  expect(r.dashed).toBeGreaterThan(25);
  expect(r.returned).toBeLessThan(3);
  expect(r.free.down).toBeGreaterThan(50);
  expect(r.free.side).toBeLessThan(6);
});

test('ไม่มีเป้าก็ฟันลม/ร่ายไปข้างหน้าได้ และได้มานาคืนเฉพาะตอนตีโดน', async ({ page }) => {
  for (const cls of Object.keys(OLD)) {
    const r = await run(page, ({ cls, KEYS }) => {
      const T = /** @type {any} */ (window).T, out = { anim: [], sound: [], mpUp: 0 };
      // มานาฟื้นเองทุก 1 วินาที: เริ่มวัดหลังจังหวะฟื้นเพิ่งผ่าน ไม่งั้นบางรอบนับรวมไปด้วย
      const fresh = () => { T.D.chars().mp = 5; T.until(() => T.D.chars().mp > 5, 1100); T.D.chars().mp = 10; };
      T.reset(cls); T.target(0.8, 0); fresh(); T.tap('SPACE'); T.run(300); out.mpHit = T.D.chars().mp - 10;
      T.reset(cls); fresh(); let s = T.sounds(); T.tap('SPACE'); T.step();
      out.anim.push(T.attacking()); out.sound.push(T.sounds() > s); T.run(100); out.mpUp = T.D.chars().mp - 10;
      for (const k of KEYS) { T.reset(cls); s = T.sounds(); const mp = T.D.chars().mp; T.tap(k); T.step(); out.anim.push(T.attacking()); out.sound.push(T.sounds() > s && T.D.chars().mp < mp); T.run(1500); }
      return out;
    }, { cls, KEYS });
    expect(r.anim, cls).toEqual([true, true, true, true, true]);
    expect(r.sound, cls).toEqual([true, true, true, true, true]);
    expect(r.mpUp, cls + ' ฟันลมไม่ปั๊มมานา').toBe(0);
    expect(r.mpHit, cls + ' ตีโดนได้มานา').toBeGreaterThan(0);
  }
  // ลูกไฟที่ร่ายไปข้างหน้าโดนตัวที่ยืนอยู่ปลายทาง
  const hit = await run(page, () => {
    const T = /** @type {any} */ (window).T;
    T.reset('mage'); T.down('D'); T.step(); T.up('D'); T.run(200); // หันขวา
    const m = T.target(1.6, -1.6 - 0.9); T.tap('ONE'); m.x = T.D.me()[0] + 1.5; m.y = T.D.me()[1] - 1.5;
    T.run(400); return 1e6 - m.hp;
  });
  expect(hit).toBeGreaterThan(0);
});

test('เป้าเกินระยะนิดเดียว: พุ่งเข้าไปตีโดน หันหาเป้าทันที · ไม่ทะลุกำแพง · ไม่ฝืนทางที่กำลังเดินหนี', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {};
    T.reset(); let m = T.target(-1.9, 0); const [x0, y0] = T.D.me(); T.tap('SPACE'); T.step();
    out.dir = T.anim().key; // เป้าอยู่ (-1.9,0) ช่อง = ซ้ายบนของจอ (ทิศ 5)
    T.run(100); out.near = Math.hypot(T.D.me()[0] - m.x, T.D.me()[1] - m.y); out.hit = m.hp < 1e6;
    // ไกลเกินไป: ไม่พุ่ง ไม่โดน
    T.reset(); m = T.target(-3.2, 0); T.tap('SPACE'); T.run(200); out.farMoved = Math.hypot(T.D.me()[0] - x0, T.D.me()[1] - y0); out.farHit = m.hp < 1e6;
    // กำแพงขวางกลางทาง
    T.reset(); m = T.target(-1.9, 0); T.D.walls().push({ x: x0 - 0.9, y: y0, r: 0.5 });
    T.tap('SPACE'); T.run(200); out.wallX = T.D.me()[0] - (x0 - 0.9); out.wallHit = m.hp < 1e6; T.D.walls().pop();
    // กำลังเดินหนีไปอีกทาง
    T.reset(); m = T.target(-1.9, 0); T.down('D'); T.down('S'); T.run(50); const a = T.D.me()[0]; T.tap('SPACE'); T.run(100); out.kite = T.D.me()[0] - a;
    return out;
  });
  expect(r.dir).toBe('knight_atk_5');
  expect(r.near).toBeLessThan(1.3);
  expect(r.hit).toBe(true);
  expect(r.farMoved).toBeLessThan(0.05);
  expect(r.farHit).toBe(false);
  expect(r.wallX, 'หยุดก่อนถึงกำแพง').toBeGreaterThanOrEqual(0.5);
  expect(r.wallHit).toBe(false);
  expect(r.kite, 'ไม่ถูกดึงกลับไปหาเป้า').toBeGreaterThan(0);
});

test('เดิน: ระยะใน 1 วินาทีเท่ากันที่ 30/60/120 FPS · ออกตัว ≤ 60 ms · หยุด ≤ 80 ms · กลับตัวทันที', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = { dist: {}, mon: {} };
    for (const fps of [30, 60, 120]) {
      T.reset(); const a = T.px(); T.down('A'); T.run(1000, 1000 / fps); const b = T.px(); out.dist[fps] = a.x - b.x;
      // มอนไล่ผู้เล่นต้องไม่เร็วขึ้นตาม FPS เช่นกัน
      T.reset(); const m = T.target(2.2, 0); m.stunUntil = 0; m.kind = 'naga'; const x = m.x; T.run(1000, 1000 / fps); out.mon[fps] = x - m.x;
    }
    const v = (f) => { const a = T.px().x; T.step(f); return (a - T.px().x) / f; };
    T.reset(); T.down('A'); let t = 0, top = 0.144; out.t90 = 0;
    while (t < 300) { const s = v(5); t += 5; if (s >= top * 0.9) { out.t90 = t; break; } }
    T.run(300); out.top = v(5) * 1000;
    T.down('D'); T.up('A'); out.turn = v(T.FRAME) * 1000; T.run(100); // กลับทิศ: เฟรมถัดไปต้องไปทางใหม่แล้ว
    T.up('D'); t = 0; while (t < 300) { const s = Math.abs(v(5)); t += 5; if (s < 0.002) break; } out.stop = t;
    return out;
  });
  const d = Object.values(r.dist), mon = Object.values(r.mon);
  expect(Math.min(...d), 'ความเร็วเดิมที่ 60 FPS (134 px/วิ)').toBeGreaterThan(130);
  expect(Math.max(...d) / Math.min(...d) - 1, JSON.stringify(r.dist)).toBeLessThanOrEqual(0.03);
  expect(Math.min(...mon)).toBeGreaterThan(0.2);
  expect(Math.max(...mon) / Math.min(...mon) - 1, 'มอน ' + JSON.stringify(r.mon)).toBeLessThanOrEqual(0.03);
  expect(r.t90).toBeGreaterThan(0);
  expect(r.t90).toBeLessThanOrEqual(60);
  expect(r.stop).toBeLessThanOrEqual(80);
  expect(r.turn, 'กลับทิศทันที').toBeLessThan(-0.5 * r.top);
  // ตัวนับเวลาของ Phaser ต้องไม่กด delta ไว้ที่ 16.7 ms ช่วงหลังโฟกัส (เครื่อง 30 FPS จะช้าครึ่งหนึ่ง)
  expect(await run(page, () => /** @type {any} */ (window).T.scene.game.loop.smoothStep)).toBe(false);
});

test('hit-stop ค้างเฉพาะมอน 40–70 ms ไม่หน่วงการเดินและท่าของผู้เล่น', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {};
    const walk = (kill) => {
      T.reset(); const m = T.target(0.8, 0); if (kill) m.hp = 1; else T.target(null);
      T.down('A'); T.tap('SPACE'); T.run(75); out[kill ? 'killed' : 'none'] = !m.alive; const a = T.px().x; T.run(100); return a - T.px().x;
    };
    out.free = walk(false); out.withKill = walk(true);
    out.scale = [T.scene.tweens.timeScale, T.scene.anims.globalTimeScale];
    T.reset(); const m = T.target(0.8, 0); m.stunUntil = 0;
    T.run(300); T.tap('SPACE'); T.until(() => m.hp < 1e6, 300);
    out.held = !m.gfx.anims.isPlaying; out.hold = T.until(() => m.gfx.anims.isPlaying, 400, 5);
    return out;
  });
  expect(r.killed).toBe(true);
  expect(Math.abs(r.withKill / r.free - 1)).toBeLessThanOrEqual(0.02);
  expect(r.scale).toEqual([1, 1]);
  expect(r.held, 'มอนค้างตอนโดน').toBe(true);
  expect(r.hold).toBeGreaterThanOrEqual(35);
  expect(r.hold).toBeLessThanOrEqual(75);
});

test('จอสั่นปิดได้และจำค่าไว้ · มอนยังง้างให้เห็นก่อนตี', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, out = {}, cam = T.scene.cameras.main;
    const shakes = () => { T.reset(); T.target(0.8, 0); T.tap('SPACE'); T.run(70); return cam.shakeEffect.isRunning; };
    out.on = shakes(); T.D.shake(false); T.run(500); out.off = shakes();
    out.saved = JSON.parse(localStorage.getItem('tanot:rpg:settings')).shake; T.D.shake(true);
    // มอนประชิด: เริ่มง้างแล้วต้องมีเวลา ≥ 250 ms ก่อนเลือดลด
    T.reset(); const m = T.target(0.7, 0); m.stunUntil = 0; m.nextAtk = 0; const hp = T.D.chars().hp;
    T.until(() => m.atkUntil > T.now(), 200); out.windup = T.until(() => T.D.chars().hp < hp, 1000);
    return out;
  });
  expect(r.on).toBe(true);
  expect(r.off).toBe(false);
  expect(r.saved).toBe(false);
  expect(r.windup).toBeGreaterThanOrEqual(250);
  expect(r.windup).toBeLessThan(400);
  // เมนู Esc มีปุ่มสลับ (มีทั้งสองภาษา)
  expect(await run(page, () => { const w = /** @type {any} */ (window); return w.RpgText.T('t.shake'); })).toMatch(/\S/);
});

test('เปิดหน้าต่าง = โลกหยุดทั้งมอน ท่าที่ง้างอยู่ และเวลาต่างๆ · ปิดแล้วเดินต่อจากเดิม', async ({ page }) => {
  const r = await run(page, () => {
    const T = /** @type {any} */ (window).T, D = T.D, out = {};
    const wins = {
      panel: [() => D.panels.shop(), () => D.panels.close()],
      talk: [() => D.talk('npc_villager'), () => D.panels.close()],
      bag: [() => T.scene.game.canvas.ownerDocument.querySelector('.rpg-open').click(), () => document.querySelector('.hw.open [data-k="close"]').click()],
    };
    for (const [k, [open, close]] of Object.entries(wins)) {
      T.reset(); const m = T.target(0.7, 0), c = D.chars(); m.stunUntil = 0; m.nextAtk = 0;
      T.until(() => m.atkUntil > T.now(), 300); // มอนเริ่มง้างแล้ว ดาเมจจะออกใน 260 ms
      m.ail = { ignite: { until: T.now() + 3000, next: T.now() + 500, dps: 7 } };
      const pail = D.pAil(); pail.ignite = { until: T.now() + 3000, next: T.now() + 500, dps: 7 };
      open(); T.step();
      const s0 = [c.hp, m.hp, m.x, m.y, m.atkUntil - T.now(), (pail.ignite || { until: 0 }).until - T.now()].map(Math.round), at = D.me().join();
      T.down('D'); T.tap('SPACE'); T.tap('SHIFT'); T.run(8000); T.up('D');
      const s1 = [c.hp, m.hp, m.x, m.y, m.atkUntil - T.now(), (pail.ignite || { until: 0 }).until - T.now()].map(Math.round);
      const still = D.me().join() === at; close(); const hp = c.hp, back = T.until(() => c.hp < hp, 1500); T.run(700);
      out[k] = { s0, s1, still, back, burn: m.hp < 1e6 };
    }
    return out;
  });
  for (const [k, w] of Object.entries(r)) {
    expect(w.s1, k + ' ค่าทุกอย่างต้องนิ่ง').toEqual(w.s0);
    expect(w.still, k + ' ตัวเราไม่เดิน').toBe(true);
    expect(w.back, k + ' ปิดแล้วมอนที่ง้างไว้ตีต่อ').toBeLessThanOrEqual(600);
    expect(w.burn, k + ' ไฟลุกเดินต่อ').toBe(true);
  }
});
