// @ts-check
// ช่องสกิลและสกิลธาตุดิน (T2) — Phaser จริง เดินเฟรมเอง: เรียน จัดช่อง ตี ดูด มึน เกราะ คูลดาวน์ เซฟ และเทียบความแรงกับไม้ตายของอาชีพ
const { test, expect } = require('@playwright/test');
const path = require('path');
const FIX = require('./fixtures/rpg-save-elem.json');
const ALL = { passive: ['earth_guard'], skill: ['earth_pull'], ult: ['earth_wave'] };

/** @type {string[]} */
let errors = [];
/** @param {import('@playwright/test').Page} page @param {any} save @param {string} [lang] @param {boolean} [live] ไม่ฉีดตัวขับเวลา */
async function open(page, save, lang, live) {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([d, l]) => { localStorage.setItem('ome:lang', l); if (!localStorage.getItem('tanot:rpg:save')) localStorage.setItem('tanot:rpg:save', d); }, [JSON.stringify(save), lang || 'th']);
  await start(page); if (live) return;
  await page.addScriptTag({ path: path.join(__dirname, 'fixtures', 'rpg-driver.js') });
  await page.waitForFunction(() => /** @type {any} */ (window).T.ready, null, { timeout: 45000 });
}
/** @param {import('@playwright/test').Page} page */
async function start(page) {
  await page.goto('/rpg.html?debug=1');
  await page.getByRole('button', { name: /^(เล่นต่อ|Continue)$/ }).click();
  await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 45000 });
  await page.waitForFunction(() => !/** @type {any} */ (window).__rpgDebug.scene().load.isLoading());
}
/** @param {string} k @param {any} [add] */
const save = (k, add) => { const s = JSON.parse(JSON.stringify(FIX.saves[k])); Object.assign(s.char, add); return s; };
const shot = async (/** @type {import('@playwright/test').Page} */ page, /** @type {string} */ n) => { if (process.env.LANG_SHOT) await page.screenshot({ path: `${process.env.LANG_SHOT}/skills-${n}.png` }); };
test.afterEach(() => { expect(errors).toEqual([]); });

test.describe('จอคอม', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('เรียนแล้วปุ่มเดิมไม่เปลี่ยน · ธาตุสกิลมาก่อนธาตุอาวุธ · สกิลอาชีพใช้ธาตุอาวุธ · ดูด มึน เกราะ', async ({ page }) => {
    await open(page, save('all'));
    const r = await page.evaluate(() => {
      const w = /** @type {any} */ (window), T = w.T, D = T.D, c = D.chars(), out = /** @type {any} */ ({}), ids = () => D.skills().map((/** @type {any} */ s) => s.id);
      out.before = [ids(), 'slots' in c, 'learn' in c]; const arm = D.gearStats().armour;
      D.tp(T.home[0], T.home[1]); D.fight(6000); // home อยู่ในเมือง
      out.learn = ['earth_guard', 'earth_pull', 'earth_wave', 'earth_pull', 'nope'].map((id) => D.learnSkill(id)); out.after = ids(); out.armour = [arm, D.gearStats().armour];
      out.lockTown = D.swapLock(); D.fight(0); out.lockFight = [D.swapLock(), D.equipSkill('ult', 0, 'earth_wave')]; D.fight(6000);
      out.eq = [D.equipSkill('skill', 1, 'earth_pull'), D.equipSkill('ult', 0, 'earth_wave'), ids()];
      D.tp(18, 13); out.out = [D.swapLock(), D.equipSkill('ult', 0, 'k_slam')];
      T.home = [18, 13]; // เป้าต้องอยู่นอกหมู่บ้าน ในหมู่บ้านเกมดันมอนออกไปไกล
      T.run(600); // ให้แผ่นภาพดินโหลด
      const hit = (/** @type {number} */ slot, /** @type {any} */ foe, /** @type {any} */ arms) => { T.reset(); const m = T.target(0.8, 0); m.elem = foe; c.gear.eq.weapon.elem = arms; c.skillLv = {}; c.level = 10; D.recalc(); T.run(50); D.cast(slot); T.run(1500); const d = 1e6 - m.hp; m.elem = undefined; return d; };
      out.pull = [hit(1, undefined, undefined), hit(1, 'wind', 'wind'), hit(1, 'earth', 'wind')]; out.wave = [hit(3, undefined, undefined), hit(3, 'wind', 'wind'), hit(3, 'earth', 'fire')];
      out.cls = [hit(0, undefined, undefined), hit(0, 'earth', 'wind'), hit(0, 'wind', 'wind')];
      // ดูดทุกตัวในวงเข้ากลาง บอสไม่ขยับ นอกวงไม่โดน
      c.gear.eq.weapon.elem = undefined; T.reset(); T.target(1.2, 0); const m = T.m, [x, y] = D.me(), rest = D.monsters().filter((/** @type {any} */ q) => q !== m && !q.boss && !q.area && !q.nest).slice(0, 2), boss = D.monsters().find((/** @type {any} */ q) => q.boss && !q.area);
      const put = (/** @type {any} */ q, /** @type {number} */ dx, /** @type {number} */ dy) => { q.alive = true; q.x = q.homeX = q.patrolOX = q.patrolTX = x + dx; q.y = q.homeY = q.patrolOY = q.patrolTY = y + dy; q.hp = q.maxHp = 1e6; q.nextAtk = 1e18; q.stunUntil = 0; q.rar = { ...q.rar, regen: 0 }; };
      put(rest[0], 2.4, 1.2); put(rest[1], 1.2, -3.5); put(boss, 2.9, -0.4); const b0 = [boss.x, boss.y]; m.stunUntil = 0;
      D.cast(1); T.run(110); out.stun = rest[0].stunUntil - T.now(); T.run(400);
      out.near = Math.hypot(rest[0].x - m.x, rest[0].y - m.y); out.far = [rest[1].hp, rest[1].stunUntil]; out.boss = [boss.hp < 1e6, Math.hypot(boss.x - b0[0], boss.y - b0[1])];
      return out;
    });
    expect(r.before).toEqual([['k_cleave', 'k_bash', 'k_cry', 'k_slam'], false, false]); expect(r.learn).toEqual([true, true, true, false, false]); expect(r.after).toEqual(r.before[0]);
    expect(r.armour[0]).toBeGreaterThan(20); expect(Math.abs(r.armour[1] / r.armour[0] - 1.15)).toBeLessThan(0.03);
    expect(r.lockTown).toBe(''); expect(r.lockFight).toEqual(['fight', false]); expect(r.eq).toEqual([true, true, ['k_cleave', 'earth_pull', 'k_cry', 'earth_wave']]); expect(r.out).toEqual(['town', false]);
    for (const k of ['pull', 'wave']) { expect(r[k][0], k).toBeGreaterThan(20); expect(r[k][1] / r[k][0], k + ' ใส่ลม').toBeCloseTo(1.25, 1); expect(r[k][2] / r[k][0], k + ' ใส่ดิน').toBeCloseTo(0.75, 1); }
    expect(r.cls[1] / r.cls[0], 'อาวุธลมใส่ดิน').toBeCloseTo(1.25, 1); expect(r.cls[2] / r.cls[0]).toBeCloseTo(0.75, 1);
    expect(r.stun).toBeGreaterThan(800); expect(r.near).toBeLessThan(0.6); expect(r.far).toEqual([1e6, 0]); expect(r.boss[0]).toBe(true); expect(r.boss[1]).toBeLessThan(0.05);
  });

  test('ทุกอาชีพ: ท่า เสียง เอฟเฟกต์ในเฟรมถัดไป ดาเมจ ≤ 120 ms · ไม่มีเป้าก็ออกท่าได้ · ไม่แรงกว่าไม้ตายอาชีพเกิน 10%', async ({ page }) => {
    test.setTimeout(240000);
    await open(page, save('fresh', { learn: ALL, slots: { s: ['earth_pull', 'k_bash', 'k_cry'], ult: 'earth_wave', passive: [] } }));
    await page.evaluate(() => { /** @type {any} */ (window).T.home = [18, 13]; }); // นอกหมู่บ้าน
    const table = [];
    for (const cls of ['knight', 'mage', 'archer', 'rogue']) {
      const r = await page.evaluate((cls) => {
        const w = /** @type {any} */ (window), T = w.T, D = T.D, c = D.chars(), out = /** @type {any} */ ({ feel: [] }), city = c.slots, own = { s: [], ult: null, passive: [] };
        for (const [slot, key] of [[0, 'ONE'], [3, 'FOUR']]) {
          T.reset(cls); const m = T.target(0.8, 0), s = T.sounds(), seen = new Set(T.scene.children.list.concat(D.parked())); T.tap(key); const snd = T.sounds() - s; T.step();
          const fx = T.scene.children.list.concat(D.parked()).filter((/** @type {any} */ o) => !seen.has(o)).length, anim = T.attacking(), hit = T.FRAME + (m.hp < 1e6 ? 0 : T.until(() => m.hp < 1e6, 2000)); T.run(2000);
          const dmg = 1e6 - m.hp; T.reset(cls); const mp = c.mp; T.tap(key); T.step(); out.feel.push({ id: D.skills()[slot].id, snd, fx, anim, hit, dmg, air: T.attacking() && c.mp < mp });
        }
        // สู้ตัวเดียว 60 วิ: กดทุกปุ่มทันทีที่พร้อม แทรกตีปกติ เทียบเฉพาะปุ่มไม้ตาย (ปุ่ม 1–3 เป็นของอาชีพทั้งคู่)
        const fight = (/** @type {any} */ slots, /** @type {number} */ lv, /** @type {number} */ level) => {
          T.reset(cls); c.slots = slots; c.level = level; c.skillLv = {}; D.allSkills().forEach((/** @type {any} */ d) => { c.skillLv[d.id] = lv; }); D.recalc();
          const m = T.target(0.8, 0), mine = D.me(); let hp = 0;
          for (let t = 0; t < 60000; t += 50) { c.mp = 1e6; m.hp = 1e6; m.x = m.homeX; m.y = m.homeY; if (t % 100 === 0) { const k = [3, 0, 1, 2].find((i) => !((D.cdMap[D.skills()[i].id] || 0) > T.now())); if (k != null && !T.attacking()) D.cast(k); else T.tap('SPACE'); } const h = m.hp; T.run(50, 50); hp += h - m.hp; if (Math.hypot(D.me()[0] - mine[0], D.me()[1] - mine[1]) > 1.5) D.tp(mine[0], mine[1]); }
          return hp;
        };
        out.sim = [[1, 10], [8, 40]].map(([lv, level]) => { const a = fight(own, lv, level), b = fight({ ...own, ult: 'earth_wave' }, lv, level), p = fight({ ...own, s: ['', 'earth_pull'] }, lv, level); return { lv, own: a, wave: b, k: b / a, pull: p / a }; });
        c.slots = city; return out;
      }, cls);
      for (const f of r.feel) { const n = `${cls} ${f.id}`; expect(f.snd, n).toBeGreaterThan(0); expect(f.fx, n).toBeGreaterThan(0); expect(f.anim, n).toBe(true); expect(f.hit, n).toBeLessThanOrEqual(120); expect(f.dmg, n).toBeGreaterThan(0); expect(f.air, n + ' ไม่มีเป้า').toBe(true); }
      for (const s of r.sim) { table.push(`${cls} Lv${s.lv}: ${s.own} → อัลติดิน ${s.wave} (×${s.k.toFixed(3)}) · ธรณีสูบแทนช่อง 2 ×${s.pull.toFixed(3)}`); expect(s.k, `${cls} Lv${s.lv} อัลติดินเทียบของอาชีพ`).toBeLessThanOrEqual(1.1); }
    }
    console.log(table.join('\n'));
  });

  test('สลับไปกลับไม่ล้างคูลดาวน์ · เซฟแล้วโหลดกลับครบ · รหัสไม่รู้จักไม่พังและไม่หาย · คืนแต้มแล้วยังใช้ท่าได้', async ({ page }) => {
    await open(page, save('all', { learn: { ...ALL, skill: ['earth_pull', 'x_new'] }, slots: { s: ['x_new', 'k_bash', 'k_cry'], ult: 'x_ult', fuse: 'x_f', passive: ['earth_guard'] } }), 'th', true);
    const r = await page.evaluate(() => {
      const D = /** @type {any} */ (window).__rpgDebug, c = D.chars(), ids = () => D.skills().map((/** @type {any} */ s) => s.id), out = /** @type {any} */ ({ first: ids() });
      c.mp = 1e4; D.cast(3); const cd = D.cdMap.k_slam - Date.now(); D.fight(6000);
      D.equipSkill('ult', 0, 'earth_wave'); D.equipSkill('ult', 0, 'k_slam'); out.cd = [cd, D.cdMap.k_slam - Date.now()]; D.equipSkill('skill', 2, 'earth_pull'); D.equipSkill('ult', 0, 'earth_wave'); out.now = ids();
      c.skillLv = {}; out.lv = ids().length; window.dispatchEvent(new Event('pagehide')); const s = JSON.parse(localStorage.getItem('tanot:rpg:save') || '{}'); out.saved = [s.v, s.char.slots, s.char.learn]; return out;
    });
    expect(r.first).toEqual(['k_cleave', 'k_bash', 'k_cry', 'k_slam']); expect(r.cd[0]).toBeGreaterThan(5000); expect(r.cd[0] - r.cd[1]).toBeLessThan(500); expect(r.now).toEqual(['k_cleave', 'k_bash', 'earth_pull', 'earth_wave']);
    expect(r.saved).toEqual([3, { s: ['x_new', 'k_bash', 'earth_pull'], ult: 'earth_wave', fuse: 'x_f', passive: ['earth_guard'] }, { ...ALL, skill: ['earth_pull', 'x_new'] }]);
    await start(page); expect(await page.evaluate(() => /** @type {any} */ (window).__rpgDebug.skills().map((/** @type {any} */ s) => s.id))).toEqual(r.now);
  });
});

for (const [view, use] of /** @type {[string, any][]} */ ([['มือถือแนวนอน', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['จอคอม หน้าต่าง', { viewport: { width: 1100, height: 760 } }]])) test.describe(view, () => {
  test.use(use); test.setTimeout(240000); // เครื่อง CI วาดเกมไม่ถึง 2 fps กดทีละปุ่มจึงนาน
  for (const lang of ['th', 'en']) test(lang + ': เซฟเดิมหน้าต่างไม่มีแท็บ · เรียนแล้วเลือกช่อง ใส่ ถอด · นอกเมืองปุ่มปิด · ไม่ล้น ไม่ทับ ไม่มีภาษาปน', async ({ page }) => {
    const tag = `${lang}-${use.isMobile ? 'phone' : 'desk'}`, go = (/** @type {import('@playwright/test').Locator} */ l) => (use.isMobile ? l.tap() : l.click());
    await open(page, save('all'), lang, true);
    const D = (/** @type {string} */ js) => page.evaluate((s) => { const D = /** @type {any} */ (window).__rpgDebug; return new Function('D', 'return ' + s)(D); }, js);
    const clean = async () => {
      const bad = await page.evaluate((lang) => {
        const win = /** @type {Element} */ (document.querySelector('#t-panel')), body = /** @type {Element} */ (win.querySelector('.t-body')), r = (/** @type {Element} */ e) => e.getBoundingClientRect(), out = /** @type {string[]} */ ([]), txt = win.textContent || '';
        if (lang === 'en' ? /[\u0E00-\u0E7F]/.test(txt) : /[A-Za-z]{2,}/.test(txt)) out.push('ภาษาปน ' + txt); if (body.scrollWidth > body.clientWidth + 1) out.push('ล้นแนวนอน');
        const b = [...body.querySelectorAll('button')]; b.forEach((x, i) => { const q = r(x); if (q.height < 44 || q.width < 44) out.push('เล็ก ' + x.textContent); if (x.scrollWidth > x.clientWidth + 1) out.push('ตัด ' + x.textContent); b.slice(i + 1).forEach((y) => { const p = r(y); if (q.left < p.right - 1 && q.right > p.left + 1 && q.top < p.bottom - 1 && q.bottom > p.top + 1) out.push('ทับ ' + x.textContent + y.textContent); }); });
        return out;
      }, lang); expect(bad).toEqual([]);
    };
    await D('D.openSkills()'); await expect(page.locator('#t-panel .t-tabs')).toHaveCount(0); await expect(page.locator('#t-panel .t-line')).toHaveCount(4); await clean(); await shot(page, tag + '-old');
    await D("['earth_guard','earth_pull','earth_wave'].map(D.learnSkill)"); await D('D.openSkills()'); await expect(page.locator('#t-panel .t-line')).toHaveCount(6); await clean(); await shot(page, tag + '-train');
    await D('D.fight(6000)'); await go(page.locator('#t-panel .t-tabs button').nth(1)); await expect(page.locator('#t-panel .t-slots button')).toHaveCount(6);
    await go(page.locator('[data-k="skill:1"]')); await go(page.locator('[data-k="put:earth_pull"]')); await expect(page.locator('[data-k="put:earth_pull"]')).toBeDisabled(); await clean(); await shot(page, tag + '-slot');
    await go(page.locator('[data-k="ult:0"]')); await go(page.locator('[data-k="put:earth_wave"]')); await shot(page, tag + '-ult');
    await go(page.locator('[data-k="passive:0"]')); await expect(page.locator('#t-panel .t-line')).toHaveCount(1); await go(page.locator('[data-k="put:earth_guard"]')); expect(await D('D.chars().slots.passive')).toEqual([null, null]);
    await go(page.locator('[data-k="passive:1"]')); await go(page.locator('[data-k="put:earth_guard"]')); await clean(); await shot(page, tag + '-passive');
    expect(await D('D.skills().map((s) => s.id)')).toEqual(['k_cleave', 'earth_pull', 'k_cry', 'earth_wave']); expect(await D('D.chars().slots.passive')).toEqual([null, 'earth_guard']);
    await page.locator('#t-panel .rk-close').first().click(); await page.waitForTimeout(300); await D('D.tp(18, 13)'); await page.waitForTimeout(900); await shot(page, tag + '-hud');
    await D("D.openSkills('slot')"); await expect(page.locator('#t-panel .rk-side')).toHaveText(lang === 'th' ? /ในเมือง/ : /in town/); for (const b of await page.locator('[data-k^="put:"]').all()) await expect(b).toBeDisabled(); await clean(); await shot(page, tag + '-lock');
  });
});
