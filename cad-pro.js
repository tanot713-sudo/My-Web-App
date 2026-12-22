/* cad-pro.js — Plano (โปรแกรมเขียนแบบ 2 มิติ, vendor/craft/cadcraft-app-*) ผ่านหน้าแม่แบบ craft-app.js
   หน้านี้มี config + ปุ่ม "เปิดงานเดิม" · การโหลด/เปิดไฟล์/ดาวน์โหลด/ไฟล์ล่าสุด/กู้งานอยู่ใน craft-app.js
   เมนูของแอปไทย/อังกฤษตามภาษาเว็บ (th.tsv ใน tools/wasm/cadcraft-app/patches/0002) · รุ่นเว็บไม่มี DWG (patch ซ่อนตัวเลือก)
   "เปิดงานเดิม": อ่านแบบ 2 มิติของ cad.html (localStorage tanot:cad:autosave) ผ่าน TanotData อย่างเดียว — ไม่เขียน/ลบ/เปลี่ยนชื่อคีย์นั้น
   แปลงเป็น .dxf ในเครื่อง (cad-legacy.js) แล้วเปิดในแอป */
(function () {
  'use strict';
  window.OME_I18N.add('cp', {
    th: { title: 'Plano | Tanot', crumb: 'งาน', h1: 'Plano', open: 'เปิดไฟล์', simple: 'ดู/แก้แบบง่ายในหน้า CAD', send: 'ส่งไปแก้ในหน้า CAD', legacy: 'เปิดงานเดิม', legacyName: 'งานเดิม', legacyFail: 'เปิดงานเดิมไม่ได้ — ข้อมูลเดิมยังอยู่ครบ', legacySkip: 'มี {n} ชิ้นที่แปลงไม่ได้ — ยังอยู่ในหน้า CAD', restoreTitle: 'พบงานที่ยังไม่ได้บันทึก', restoreYes: 'กู้คืน', restoreNo: 'ทิ้ง' },
    en: { title: 'Plano | Tanot', crumb: 'Work', h1: 'Plano', open: 'Open file', simple: 'View/edit simply on the CAD page', send: 'Send to the CAD page', legacy: 'Open earlier work', legacyName: 'Earlier work', legacyFail: "Couldn't open the earlier work. It is still intact", legacySkip: "{n} objects couldn't be converted. They are still on the CAD page", restoreTitle: 'Unsaved work found', restoreYes: 'Restore', restoreNo: 'Discard' }
  });
  var LEGACY_KEY = 'tanot:cad:autosave';
  var T = function (k, v) { return window.OME_I18N.t('cp.' + k, v); };
  var app = window.TanotCraftApp.page({
    lib: 'cadcraft-app',
    glue: 'cadcraft_app.js',
    wasm: 'cadcraft_app_bg.wasm',
    prefix: 'cadcraft',
    canvas: 'cadcraft_canvas',
    prefs: false,
    liveTheme: true,
    liveLang: true,
    recent: true,
    autosave: true,
    multiDoc: true,
    xfer: { href: 'cad.html?import=pro', from: 'cad' },
    ext: '.dxf',
    mime: 'image/vnd.dxf',
    mimes: { '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.png': 'image/png' },
    phoneMax: 700,
    tabletMax: 900
  });

  var btn = document.getElementById('cpLegacy');
  function readLegacy() {
    var D = window.TanotData, X = window.TanotCadLegacy;
    if (!D || !X || !D.raw(LEGACY_KEY)) return null;
    var saved = D.read(LEGACY_KEY, null);
    return X.hasWork(saved) ? saved : null;
  }
  function refresh() { btn.hidden = !readLegacy(); }
  btn.addEventListener('click', function () {
    var saved = readLegacy();
    if (!saved) { refresh(); return; }
    try {
      var r = window.TanotCadLegacy.toDxf(saved);
      if (!r.count) throw new Error('empty');
      app.openBytes(T('legacyName') + '.dxf', new TextEncoder().encode(r.text).buffer);
      if (r.skipped && window.tanotToast) window.tanotToast(T('legacySkip', { n: r.skipped }), 'err');
    } catch (e) {
      if (window.tanotToast) window.tanotToast(T('legacyFail'), 'err');
    }
  });
  refresh();
  if (window.TanotData && typeof window.TanotData.onChange === 'function') window.TanotData.onChange(refresh);
})();
