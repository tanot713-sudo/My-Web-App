// วัดผลต่อสู้ของเซฟหนึ่งชุด (rpg-elem.spec.js) · ฉีดก่อน rpg-driver.js (ตัวขับตั้งอาชีพ/เลเวลเป็นของมันเอง จึงจำค่าของเซฟไว้ก่อนแล้วคืน) → window.probe()
// ตัวเลขใน rpg-save-elem.json ได้จากตัวนี้บนโค้ดก่อนมีระบบธาตุ (29a47989) จึงห้ามเปลี่ยนวิธีวัดโดยไม่วัดโค้ดเดิมซ้ำ
(function () {
  const D = window.__rpgDebug, own = JSON.parse(JSON.stringify(D.chars(), (k, v) => (k === 'gear' ? undefined : v))), far = (m) => D.pocketAt(m.homeX, m.homeY) || D.biomeAt(m.homeX, m.homeY);
  window.probe = function () {
    const T = window.T, c = Object.assign(D.chars(), own), out = {}, pick = (o, ks) => ks.map((k) => o[k]);
    D.recalc(); D.syncHero(); T.run(400);
    out.save = JSON.parse(JSON.stringify({ c: pick(c, ['level', 'xp', 'xpToNext', 'gold', 'classId', 'questClaimed', 'skillLv', 'skillPoints', 'potions', 'mpotions', 'materials']), eq: c.gear.eq, inv: c.gear.inv, stones: c.gear.stones, max: [D.maxHp(), D.maxMp()], buttons: D.skills().map((s) => s.id) }));
    // มอนตัวแทนของทุกเขตและบอสโลกทุกตัว
    const world = D.monsters().filter((m) => !m.area && !m.nest), zone = {};
    world.forEach((m) => { const k = m.boss ? 'boss_' + (m.bossKey || [m.homeX, m.homeY]) : far(m); if (!zone[k]) zone[k] = m; });
    D.monsters().filter((m) => m.area && m.boss).forEach((m) => { zone[m.area] = m; });
    D.tp(T.home[0], T.home[1]);
    out.deal = {}; out.raw = {};
    for (const [k, m] of Object.entries(zone)) {
      m.rar = Object.assign({}, m.rar, { dtype: null, dmg: 1, regen: 0 }); out.raw[k] = D.monRaw(m);
      out.deal[k] = [null, 'fire', 'cold', 'lightning'].map((el) => { m.hp = m.maxHp = 1e6; m.ail = null; m.stunBar = 0; m.stunUntil = 0; D.ctx(el, 0); D.applyDamage({ type: 'monster', ref: m }, 100, 't'); return 1e6 - m.hp; }); D.ctx(null, null);
    }
    // กดปุ่มสกิลจริงใส่มอนในเขตที่ตอนนี้มีธาตุน้ำ แล้วถูกตัวเดียวกันทุบ
    const m = T.m = zone.swamp, [x, y] = [m.homeX, m.homeY]; D.tp(x - 1.2, y);
    const stand = () => { c.hp = D.maxHp(); c.mp = 1e6; D.tp(x - 1.2, y); T.target(1.2, 0); };
    out.skill = []; for (let i = 0; i < 4; i++) { stand(); T.run(400); stand(); D.cast(i); T.run(3000); out.skill.push(Math.round(1e6 - m.hp)); }
    stand(); m.tier = 3; m.stunUntil = 0; m.nextAtk = 1e18; T.run(3000); c.hp = D.maxHp(); const es = D.esNow(), hp = c.hp; D.tp(m.x - 1, m.y); D.telegraph(m, 'slam'); T.run(1000); out.hurt = hp - c.hp + es - D.esNow();
    c.mp = D.maxMp(); return out;
  };
})();
