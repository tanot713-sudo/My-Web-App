/* craft-frame.js — ข้างใน iframe ของ craft-app.js (craft-frame.html?id=<prefix>&host=parent[&canvas=<id>])
   canvas = id ที่แอปหา canvas (ไม่ใส่ = id เดียวกับ prefix เช่น PdfCraft; CADCraft = cadcraft_canvas)
   รอ {type:'craft:boot', glue, wasm} จากหน้าแม่ (origin เดียวกันเท่านั้น) → import glue จาก Blob URL → init(wasm)
   แอปอ่าน ?host=parent เองแล้วคุยกับหน้าแม่ด้วย postMessage · ไฟล์ทั้งสองถูกตรวจ sha256 ที่หน้าแม่แล้ว */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var id = qs.get('id') || '';
  var canvasId = qs.get('canvas') || id;
  var parentWin = window.parent;
  if (!/^[a-z][a-z0-9-]{0,40}$/.test(id) || !/^[a-z][a-z0-9_-]{0,40}$/.test(canvasId) || parentWin === window) return;
  var canvas = document.querySelector('canvas');
  canvas.id = canvasId; // แอปหา canvas ด้วย id นี้
  // แอป (eframe) focus canvas เองตอนเริ่ม/ระหว่างทำงาน — ถ้าผู้ใช้กำลังใช้ส่วนอื่นของหน้าแม่ (ลิ้นชักเมนู, แผงตั้งค่า, ปุ่ม)
  // อย่าดึง focus เข้า iframe ไม่งั้นแป้น Escape ฯลฯ ไปไม่ถึงหน้าแม่ · คลิกใน canvas ยังได้ focus ตามปกติ
  canvas.focus = function (opts) {
    try {
      var pd = parentWin.document, ae = pd.activeElement;
      if (ae && ae !== pd.body && ae !== window.frameElement) return;
      if (pd.querySelector('.ome-drawer.open, .ome-settings-panel.open')) return;
    } catch (e) {}
    HTMLElement.prototype.focus.call(this, opts);
  };
  // eframe ยัง focus ช่องรับข้อความที่ซ่อนอยู่ (ไม่ใช่ canvas) ได้ด้วย → ถ้า focus เข้า iframe ขณะลิ้นชักเมนู/แผงตั้งค่าเปิด
  // (ฉากหลังบังแอปอยู่ ผู้ใช้คลิกเข้ามาไม่ได้ = ถูกดึงมา) คืน focus ให้หน้าแม่
  window.addEventListener('focus', function () {
    try {
      var o = parentWin.document.querySelector('.ome-drawer.open, .ome-settings-panel.open');
      if (!o) return;
      var t = o.querySelector('a[href], button, [tabindex]:not([tabindex="-1"])') || parentWin.document.body;
      parentWin.focus();
      t.focus({ preventScroll: true });
    } catch (e) {}
  }, true);
  // ขนาดพิกเซลจริงของ canvas: eframe เชื่อ ResizeObserver devicePixelContentBoxSize ถ้ามี ไม่งั้นใช้ contentBox × devicePixelRatio
  // (ทางของ Safari) — Chromium ที่จำลอง DPR (โหมดมือถือของ DevTools/Playwright deviceScaleFactor) รายงานค่านี้เป็นพิกเซล CSS
  // → canvas เหลือ 1 เท่าแต่แอปวาดที่ ppp = DPR: หน้าจอใหญ่ DPR เท่า และจุดคลิกคลาดไป (คลิกเลือกเซลล์ไม่ติด)
  // ตรวจครั้งเดียวก่อนแอปเริ่ม: ค่าไม่สมกับ contentBox × DPR = ซ่อนตัวนี้ให้ eframe ใช้ทางสำรอง · เครื่องจริงค่าถูกจึงไม่แตะ
  var sized = new Promise(function (done) {
    var E = window.ResizeObserverEntry;
    if (!window.ResizeObserver || !E || !('devicePixelContentBoxSize' in E.prototype)) { done(); return; }
    var ro = new ResizeObserver(function (es) {
      ro.disconnect();
      try {
        var e = es[0], dev = e.devicePixelContentBoxSize[0].inlineSize, css = e.contentBoxSize[0].inlineSize;
        if (css > 0 && Math.abs(dev - css * window.devicePixelRatio) > 2) delete E.prototype.devicePixelContentBoxSize;
      } catch (err) {}
      done();
    });
    ro.observe(canvas, { box: 'content-box' });
    setTimeout(done, 500);
  });
  var booted = false;
  function fail() { parentWin.postMessage({ type: 'craft:boot-failed' }, location.origin); }
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin || ev.source !== parentWin) return;
    var d = ev.data || {};
    if (d.type !== 'craft:boot' || booted || !(d.glue instanceof ArrayBuffer) || !(d.wasm instanceof ArrayBuffer)) return;
    booted = true;
    // typeAt: แอปที่บอกเองว่าตรงไหนรับข้อความ (Table: uiInspect().keyZones = ช่องชื่อ/ช่องสูตร/เซลล์ที่เลือกอยู่)
    // uiInspect ตอบเป็น Promise (เฟรมถัดไปของแอป) แต่ต้องรู้ทันทีในตัวรับ touchend → จำค่าล่าสุดไว้ อ่านใหม่ตอนเริ่มแตะ/หลังยกนิ้ว/หลังกดแป้น
    var zones = null, zoneTimer = 0;
    function readZones() {
      var app = window[id];
      if (!app || typeof app.uiInspect !== 'function') return;
      Promise.resolve(app.uiInspect()).then(function (u) { zones = u && Array.isArray(u.keyZones) ? u.keyZones : null; }, function () {});
    }
    function readZonesSoon() { clearTimeout(zoneTimer); zoneTimer = setTimeout(readZones, 350); }
    if (d.touch) {
      window.addEventListener('touchstart', readZones, true);
      window.addEventListener('touchend', readZonesSoon, true);
      window.addEventListener('keyup', readZonesSoon, true);
    }
    if (d.touch && window.TanotCraftTouch) window.TanotCraftTouch(canvas, { typeAt: function (x, y) { // ต้องผูกก่อนแอปเริ่ม (ดักท่านิ้วก่อนถึงตัวรับของแอป)
      return !!zones && zones.some(function (r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; });
    } });
    // ธีม (สว่าง/มืด) และภาษาเมนู (ไทย/อังกฤษ) ตามเว็บ: แก้ค่า "theme"/"language" ในค่าที่แอปบันทึกเอง
    // (localStorage[id] — eframe storage) ก่อนแอปเริ่ม · ค่าอื่นที่ผู้ใช้ตั้งในแอปคงเดิม
    // แอปที่เก็บค่าแบบอื่น (CADCraft: cadcraft.prefs) หน้าแม่ส่ง prefs:false แล้วตั้งธีมผ่าน window.<prefix>.execute แทน
    var usePrefs = d.prefs !== false;
    var theme = usePrefs && (d.theme === 'Light' || d.theme === 'Dark') ? d.theme : null;
    var lang = usePrefs && (d.lang === 'th' || d.lang === 'en') ? d.lang : null;
    if (theme || lang) {
      try {
        var saved = {};
        try { saved = JSON.parse(localStorage.getItem(id) || '{}') || {}; } catch (e) {}
        if (typeof saved !== 'object' || Array.isArray(saved)) saved = {};
        if (theme) saved.theme = theme;
        if (lang) saved.language = lang;
        localStorage.setItem(id, JSON.stringify(saved));
      } catch (e) {}
    }
    var u = URL.createObjectURL(new Blob([d.glue], { type: 'text/javascript' }));
    new Function('u', 'return import(u)')(u).then(function (mod) {
      URL.revokeObjectURL(u);
      return mod.default({ module_or_path: d.wasm });
    }).catch(function () { URL.revokeObjectURL(u); fail(); });
  });
  sized.then(function () { parentWin.postMessage({ type: 'craft:frame-ready' }, location.origin); });
})();
