// @ts-check
// เกมจริงแสดงภาษาเดียว (เจ้าของสั่ง 2026-12-31): เปิดทุกแผงและหน้าต่าง คุย สู้ ไปทุกแดน แล้วอ่านทุกข้อความที่ขึ้นจอ ทั้ง DOM และที่วาดบนแคนวาส
// LANG_SHOT=<โฟลเดอร์> เก็บภาพทุกจอ และเพิ่มจอ 667×375
const { test, expect } = require('@playwright/test');
const path = require('path');
const SHOT = process.env.LANG_SHOT;
const SIZES = [{ n: '844', w: 844, h: 390, touch: true }, { n: 'desk', w: 1100, h: 760, touch: false }, ...(SHOT ? [{ n: '667', w: 667, h: 375, touch: true }] : [])];
const CHAR = { classId: 'mage', name: '★', level: 26, xp: 9, gold: 60000, skillInit: true, skillLv: { m_fire: 2 }, skillPoints: 3, x: 400, y: 300, questClaimed: ['q1_hunt'], caveBest: 2, upgBest: 5, matTotal: 500, titles: ['core_sealer'], title: 'core_sealer', materials: { naga: 9, kumbhan: 9, pret: 9, hera: 9, kochasi: 9, soul: 9, crystal: 9, core: 9 } };
const GEAR = { v: 3, eq: {}, inv: [], stones: { awaken: 4, fill: 3, strip: 2, embed: 2 }, yants: { 'ye_fire:0': 4, 'ys_chain:1': 2 }, shards: { 'a_life:4': 2 }, paths: {}, school: { pick: null, nodes: [], open: true, trial: null }, scrolls: { uid: 2, done: 3, best: 3, bag: [{ tier: 3, seed: 5, uid: 1, mods: [{ id: 'hp', v: 60 }] }] } };
// ของในคลังที่เก็บไว้ตอนเล่นอีกภาษา: ชื่อต้องเปลี่ยนตามภาษาตอนโหลด · ชิ้นท้ายมาจากเกมรุ่นใหม่กว่า
const P = require('../rpg-core.js');
GEAR.vault = { village: { items: [...['sword', 'body_ar', 'ring_ruby'].flatMap((b) => ['normal', 'magic', 'rare'].map((r) => Object.assign(P.makeItem(b, 26, r), { name: 'ดาบ Old Name' }))), Object.assign(P.makeUnique(P.UNIQUES[0], 26), { name: 'ดาบ Old Name' }), { base: 'later', rarity: 'normal', name: 'ดาบ Old Name' }], extra: 20, until: 1000, at: 1000 } };
const SAVE = { v: 3, savedAt: 1, char: CHAR, gear: GEAR, story: { flags: { story_on: true, core_heard: true, ending_seal: true } }, stats: {} };

for (const lang of ['th', 'en']) for (const z of SIZES) test.describe(`${lang} ${z.n}`, () => {
  test.use({ viewport: { width: z.w, height: z.h }, ...(z.touch ? { hasTouch: true, isMobile: true } : {}) });
  test('ทุกข้อความบนจอเป็นภาษาเดียว', async ({ page }) => {
    test.setTimeout(480000);
    /** @type {string[]} */ const errors = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(([l, d]) => {
      if (!localStorage.getItem('tanot:rpg:save')) { localStorage.setItem('ome:lang', l); localStorage.setItem('tanot:rpg:save', d); }
      const drawn = /** @type {any} */ (window).__drawn = new Set(), C = CanvasRenderingContext2D.prototype, fill = C.fillText;
      C.fillText = function (/** @type {any[]} */ ...a) { drawn.add(String(a[0])); return fill.apply(this, /** @type {any} */ (a)); };
    }, [lang, JSON.stringify(SAVE)]);
    await page.goto('/rpg.html?debug=1');
    /** @type {string[]} */ const bad = []; let count = 0;
    const read = async (/** @type {string} */ at) => {
      const got = await page.evaluate(() => {
        const w = /** @type {any} */ (window), out = [...w.__drawn]; w.__drawn.clear();
        for (const e of document.querySelectorAll(document.body.classList.contains('rpg-playing') ? '#rpg-stage *, body > :not(script):not(style):not(header):not(footer):not(main) *' : '#rpg-start *')) {
          if (/^(SCRIPT|STYLE)$/.test(e.tagName) || !(/** @type {any} */ (e).checkVisibility())) continue;
          for (const n of e.childNodes) if (n.nodeType === 3 && (n.nodeValue || '').trim()) out.push(n.nodeValue);
          if (e.closest('#rpg-start, #rpg-stage, #rpg-hud, #rpg-touch, #t-panel, #t-sheet, #t-say, .hw')) for (const a of ['title', 'aria-label', 'placeholder']) { const v = e.getAttribute(a); if (v) out.push(v); }
        }
        const D = w.__rpgDebug, go = (/** @type {any} */ o) => { if (o.type === 'Text') out.push(o.text); (o.list || []).forEach(go); };
        if (D && w.__updStarted) D.scene().children.list.concat(D.parked()).forEach(go);
        return [...new Set(out)];
      });
      count += got.length;
      for (const s of got) {
        const t = s.replace(/Himavanta|^\[F\] /g, '').replace(/\((?:กด )?(?:Shift|Esc|[A-Z])(?: [^)]*)?\)/g, '').trim();
        if (/^(Esc|Shift|SPC|Tab|Enter|[A-Z])$/.test(t) || t === 'ไทย' || t === 'กA' || t === 'English') continue; // ปุ่มคีย์บอร์ด · ปุ่มสลับภาษา · ตัวอักษรวัดฟอนต์
        if (lang === 'th' ? /[A-Za-z]/.test(t) : /[฀-฾เ-๿]/.test(t)) bad.push(`${at}: ${s}`);
      }
      if (SHOT) await page.screenshot({ path: path.join(SHOT, `${lang}-${z.n}-${at}.png`) });
    };
    const D = (/** @type {any} */ f, /** @type {any} */ a) => page.evaluate(f, a), wait = () => page.waitForTimeout(SHOT ? 700 : 250);
    await expect(page.locator('#rpg-start .rt-worn')).toBeVisible(); await read('title');
    await page.getByRole('button', { name: /^(เล่นต่อ|Continue)$/ }).click();
    await page.waitForFunction(() => /** @type {any} */ (window).__updStarted, null, { timeout: 60000 }); await wait(); await read('village');
    // ของทุกความหายากในกระเป๋าและที่สวม
    await D(() => { const w = /** @type {any} */ (window), P = w.RpgCore, d = w.__rpgDebug, G = d.gear(); for (const b of ['sword', 'staff', 'body_ar', 'helm_ar', 'ring_ruby']) for (const r of ['normal', 'magic', 'rare']) G.inv.push(P.makeItem(b, 26, r)); for (const u of P.UNIQUES) G.inv.push(P.makeUnique(u, 26)); G.eq.weapon = P.makeItem('staff', 26, 'rare'); d.chars().hp = d.maxHp(); d.recalc(); });
    for (const p of ['menu', 'quest', 'smith', 'forgeMenu', 'forge', 'craft', 'shop', 'cook', 'trainer', 'rishi', 'bounty']) {
      await D((/** @type {string} */ k) => /** @type {any} */ (window).__rpgDebug.panels[k](), p); await wait(); await read('panel-' + p);
    }
    for (const k of ['skills', 'char', 'items']) {
      await D((/** @type {string} */ id) => { /** @type {any} */ (window).__rpgDebug.panels.menu(); /** @type {any} */ (document.querySelector(`#t-sheet [data-k="${id}"]`)).click(); }, k); await wait(); await read('menu-' + k);
    }
    await D(() => /** @type {any} */ (window).__rpgDebug.panels.close());
    // หน้าต่างเต็มจอ
    const win = page.locator('.hw.open'), shut = async () => { await D(() => /** @type {any} */ (document.querySelector('.hw.open [data-k="close"]')).click()); await expect(win).toHaveCount(0); };
    for (const [n, sel] of [['bag', '.rpg-open'], ['yant', '.yantSkill-open'], ['path', '.tr-open'], ['scroll', '.mp-open'], ['school', '.as-open']]) {
      await D((/** @type {string} */ q) => /** @type {any} */ (document.querySelector(q)).click(), sel); await expect(win).toHaveCount(1); await wait(); await read('win-' + n);
      if (n === 'bag') {
        for (let i = 0; i < 21; i += 4) { await D((/** @type {number} */ j) => /** @type {any} */ (document.querySelector(`[data-k="bag:${j}"]`)).click(), i); await read('bag-' + i); }
        for (const t of ['shards', 'shop']) { await D((/** @type {string} */ j) => /** @type {any} */ (document.querySelector(`[data-k="tab:${j}"]`)).click(), t); await read('bag-' + t); }
      }
      await shut();
    }
    await D(() => /** @type {any} */ (window).__rpgDebug.titles.open()); await wait(); await read('win-titles'); await shut();
    // คลังประจำเมือง: หมดสัญญา → เช่า → ต่อ และข้อความหลังย้ายแต่ละชิ้น
    const hit = async (/** @type {string} */ k, n = 1) => { for (let i = 0; i < n; i++) await D((/** @type {string} */ q) => /** @type {any} */ (document.querySelector(`.vt-win [data-k="${q}"]`)).click(), k); };
    const rested = () => expect(page.locator('.vt-win [data-wait]')).toHaveCount(0, { timeout: 60000 }); // ปุ่มจ่ายพักจนหยุดกด นับอย่างน้อย 10 เฟรม เครื่อง CI ที่วาดช้ากว่า 2 เฟรมต่อวินาทีใช้เกิน 5 วินาที
    await D(() => /** @type {any} */ (window).__rpgDebug.vault('village')); await expect(win).toHaveCount(1); await wait(); await read('vault-ended');
    for (let i = 0; i < 10; i++) { await hit('vault:0'); await read('vault-took-' + i); await hit('bag:20'); await read('vault-put-' + i); }
    await hit('vault:0'); await read('vault-newer'); await hit('renew'); await read('vault-ask'); await hit('renew'); await read('vault-active'); await rested(); await hit('rent'); await read('vault-more'); await hit('rent'); await rested(); await hit('renew', 2); await rested(); await hit('renew'); await read('vault-early'); await shut();
    // แผนที่ใหญ่
    await D(() => { /** @type {any} */ (window).__rpgDebug.panels.menu(); /** @type {any} */ (document.querySelector('#t-sheet [data-k="map"]')).click(); }); await wait(); await read('map');
    await D(() => { const b = [...document.querySelectorAll('.rk-close')].find((e) => e.checkVisibility()); if (b) /** @type {any} */ (b).click(); });
    await expect.poll(() => D(() => /** @type {any} */ (window).__rpgDebug.bigMap())).toBe(false);
    // บทสนทนา
    for (const [npc, node] of [['npc_farmer', 't_pret_done'], ['npc_explorer', 'x_hub']]) { await D((/** @type {string[]} */ a) => /** @type {any} */ (window).__rpgDebug.talk(a[0], a[1]), [npc, node]); await wait(); await read('talk-' + node); await D(() => { const b = /** @type {any} */ (document.querySelector('#t-say .rk-close')); if (b) b.click(); }); }
    // สู้: มอนหายาก บอส ข้อความเด้ง แล้วไปทุกแดน
    await D(() => { const d = /** @type {any} */ (window).__rpgDebug, c = d.chars(), ms = d.monsters(), b = ms.find((/** @type {any} */ m) => m.boss && !m.dungeon && !m.map); d.hour(21); d.tp(b.x - 2, b.y - 2); c.hp = 1e5; for (const m of ms.filter((/** @type {any} */ x) => !x.boss && !x.dungeon && !x.map).slice(0, 25)) { m.hp = 1; d.applyDamage({ type: 'monster', ref: m }, 1e6, 't'); } d.cast(0); });
    await wait(); await read('fight'); await wait(); await read('fight2');
    await D(() => { const d = /** @type {any} */ (window).__rpgDebug, b = d.monsters().find((/** @type {any} */ m) => m.boss && !m.dungeon && !m.map); d.applyDamage({ type: 'monster', ref: b }, 1e9, 't'); }); await wait(); await read('boss-down');
    for (const [i, xy] of [[13, 30], [60, 10], [100, 30], [60, 80], [140, 60], [110, 105]].entries()) { await D((/** @type {number[]} */ p) => /** @type {any} */ (window).__rpgDebug.tp(p[0], p[1]), xy); await wait(); await read('zone-' + i); }
    expect(count).toBeGreaterThan(800); expect([...new Set(bad)]).toEqual([]); expect(errors).toEqual([]);
  });
});
