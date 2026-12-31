// ตัวขับเวลาของ rpg-feel.spec.js: Phaser จริง แต่เดินเฟรมเองทีละ ms จึงวัด "กด → ท่า → ดาเมจ" ได้แน่นอนไม่ขึ้นกับความเร็วเครื่อง
// ฉีดเข้าหน้า /rpg.html?debug=1 หลังเกมเริ่มแล้ว → window.T
(function () {
  const D = window.__rpgDebug, scene = D.scene(), game = scene.game;
  game.loop.stop();
  let now = Date.now(), perf = performance.now();
  Date.now = () => now;
  performance.now = () => perf;
  Math.random = () => 0.5; // ไม่คริ ไม่สุ่มหลบ
  window.RpgCore.setRng(() => 0.99); // ไม่ติดสถานะ (เลือดออก/ไฟลุก)
  window.RpgCore.weatherMods = () => ({ aggro: 1, xp: 1 }); // ฝน/หมอกตามนาฬิกาจริงลดระยะเห็นของมอน ผลเทสต์จึงไม่นิ่ง
  let sounds = 0;
  for (const S of [window.AudioScheduledSourceNode.prototype, window.AudioBufferSourceNode.prototype]) { // buffer source มี start ของตัวเอง
    const start = S.start; S.start = function (...a) { sounds++; return start.apply(this, a); };
  }

  const KEY = { SPACE: 32, SHIFT: 16, ONE: 49, TWO: 50, THREE: 51, FOUR: 52, W: 87, A: 65, S: 83, D: 68 };
  const send = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { keyCode: KEY[k], bubbles: true, cancelable: true }));
  const me = () => D.me();
  const T = {
    D, scene, FRAME: 1000 / 60,
    now: () => now,
    sounds: () => sounds,
    step(ms) { const d = ms || T.FRAME; now += d; perf += d; game.headlessStep(perf, d); },
    run(ms, frame) { const f = frame || T.FRAME; for (let t = 0; t < ms - 0.01; t += f) T.step(f); },
    down: (k) => send('keydown', k), up: (k) => send('keyup', k),
    tap(k) { send('keydown', k); send('keyup', k); },
    // เดินเฟรมจน cond เป็นจริง → เวลาที่ใช้ (ms) หรือ Infinity
    until(cond, max, frame) { const f = frame || T.FRAME; for (let t = 0; t < (max || 1000);) { T.step(f); t += f; if (cond()) return t; } return Infinity; },
    // ตำแหน่งบนจอ (พิกเซลโลก) ของผู้เล่น
    px() { const [x, y] = me(); return { x: (x - y) * 32, y: (x + y) * 16 }; },
    body: () => scene.children.list.find((o) => o.spriteRef),
    anim() { const a = T.body().spriteRef.anims; return { key: a.currentAnim ? a.currentAnim.key : '', playing: a.isPlaying, frame: a.currentFrame ? a.currentFrame.index : 0 }; },
    attacking: () => /_atk_/.test(T.anim().key),
    // เหลือเป้าเดียวที่ (dx,dy) ช่องจากตัวเรา ยืนนิ่ง ไม่ตีสวน · dist = null → ไม่มีเป้าเลย
    target(dx, dy) {
      const [x, y] = me(), ms = D.monsters();
      const m = T.m || (T.m = ms.find((q) => q.alive && !q.boss && !q.dungeon && !q.area) || ms.find((q) => q.alive && !q.boss));
      for (const o of ms) if (o !== m) { o.alive = false; o.respawnAt = 1e18; o.gfx.setVisible(false); }
      m.rar = Object.assign({}, m.rar, { dtype: 'phys', regen: 0, rarity: 'normal' });
      m.stunRes = 1e9; m.alive = dx != null; m.respawnAt = 1e18;
      m.x = m.homeX = m.patrolOX = m.patrolTX = x + (dx == null ? 50 : dx); m.y = m.homeY = m.patrolOY = m.patrolTY = y + (dy || 0);
      m.hp = m.maxHp = 1e6; m.nextAtk = 1e18; m.animLock = 0; m.stunUntil = now + 1e9; m.ail = null;
      return m;
    },
    hero(cls) {
      const c = D.chars();
      c.classId = cls; c.level = 10; c.mp = 1e6; c.hp = 1e4;
      c.skillLv = {}; D.skillList().forEach((d) => { c.skillLv[d.id] = 1; });
      D.recalc(); D.syncHero();
    },
    home: me(),
    // กลับจุดเริ่ม ปล่อยทุกปุ่ม รอคูลดาวน์ทุกอย่างหมด
    reset(cls) {
      Object.keys(KEY).forEach((k) => send('keyup', k));
      T.target(null); T.run(20000, 100); T.hero(cls || 'knight'); D.tp(T.home[0], T.home[1]); T.run(200);
    },
  };
  // ภาพของทุกอาชีพโหลดไว้ก่อน (เวลาในเทสต์เดินเอง การโหลดกลางทางจะไม่ทัน) และไม่คืนหน่วยความจำระหว่างเทสต์
  scene.textures.remove = () => {};
  scene.load.once('complete', () => { T.ready = true; });
  ['knight', 'mage', 'archer', 'rogue'].forEach((c) => window.RpgSprites.loadHero(scene, window.RpgSprites.heroLook(c, null)));
  window.RpgSprites.loadHero(scene, 'f_base_sword_sk'); window.RpgFx.load(scene, 'knight'); // ท่าสกิล + เอฟเฟกต์ของ Knight ที่เกมโหลดตามหลัง
  scene.load.start(); if (!scene.load.isLoading()) T.ready = true;
  T.hero('knight');
  window.T = T;
})();
