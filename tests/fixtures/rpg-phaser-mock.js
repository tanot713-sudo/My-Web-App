// Phaser จำลองแบบ "รับได้ทุกอย่าง" — ใช้ตรวจว่าโค้ดเกมไม่มี ReferenceError/TypeError ในเส้นทางหลัก (ไม่ใช่การเรนเดอร์จริง)
(function () {
  const handlers = {}; window.__kb = handlers; window.__errs = [];
  const cache = new WeakMap();
  function mk() {
    const f = function () {};
    const me = new Proxy(f, {
      get(t, k) {
        if (k === Symbol.toPrimitive) return () => 0;
        if (k === "then") return undefined;
        if (k === Symbol.iterator) return function* () {};
        if (k === "isDown") return false;
        if (k === "length") return 0;
        if (k === "width" || k === "height") return 800;
        if (k === "visible") return t.__vis !== false;
        if (typeof k === "string" && /^set[A-Z]/.test(k)) return (v) => { if (k === "setVisible") t.__vis = v; return me; }; // เหมือน Phaser: คืนตัวเดิม (แผงที่ปิดต้องนับว่าปิด)
        if (k === "on" || k === "once") return (ev, cb) => { handlers[ev] = cb; return mk(); };
        if (k === "delayedCall") return (ms, fn) => { setTimeout(fn, 0); return mk(); };
        if (k === "add" && t.__tw) return (cfg) => { try { cfg.onUpdate && cfg.onUpdate(); cfg.onComplete && cfg.onComplete(); } catch (e) { window.__errs.push(String(e && e.stack || e)); } return mk(); };
        if (!cache.has(t)) cache.set(t, {});
        const c = cache.get(t); if (!c[k]) { const m = mk(); if (k === "tweens") m.__tw = true; c[k] = m; }
        return c[k];
      },
      set() { return true; },
      apply() { return mk(); },
      construct() { return mk(); },
    });
    return me;
  }
  const P = mk();
  const real = { Clamp: (v, a, b) => Math.min(b, Math.max(a, v)), DegToRad: (d) => (d * Math.PI) / 180, Between: (a, b) => a + Math.floor(Math.random() * (b - a + 1)) };
  P.Math = new Proxy({}, { get: (_, k) => real[k] || (() => 0) });
  P.Math.Distance = { Between: (a, b, c, d) => Math.hypot(c - a, d - b) };
  P.Math.Distance = undefined;
  const MathNS = { ...real, Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) }, Angle: { Between: Math.atan2 } };
  const own = {};
  window.Phaser = new Proxy(P, { get: (t, k) => (k in own ? own[k] : k === "Math" ? new Proxy(MathNS, { get: (o, kk) => o[kk] || (() => 0) }) : k === "AUTO" ? 0 : t[k]), set: (t, k, v) => { own[k] = v; return true; } });
  window.Phaser.Game = function (cfg) { window.__cfg = cfg; setTimeout(() => {
    const sc = mk(); window.__scene = sc;
    try { cfg.scene.preload.call(sc); cfg.scene.create.call(sc); window.__ready = true; } catch (e) { window.__errs.push("create: " + (e && e.stack || e)); }
    window.__tick = () => { try { cfg.scene.update.call(sc); } catch (e) { window.__errs.push("update: " + (e && e.stack || e)); } };
  }, 0); };
})();
