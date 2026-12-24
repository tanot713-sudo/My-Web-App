/* cad-pro.js — Plano (โปรแกรมเขียนแบบ 2 มิติ, vendor/craft/cadcraft-app-*) ผ่านหน้าแม่แบบ craft-app.js
   หน้านี้มี config + ปุ่ม "เปิดงานเดิม" · การโหลด/เปิดไฟล์/ดาวน์โหลด/ไฟล์ล่าสุด/กู้งานอยู่ใน craft-app.js
   เมนูของแอปไทย/อังกฤษตามภาษาเว็บ (th.tsv ใน tools/wasm/cadcraft-app/patches/0002) · รุ่นเว็บไม่มี DWG (patch ซ่อนตัวเลือก)
   "เปิดงานเดิม": อ่านแบบ 2 มิติของ cad.html (localStorage tanot:cad:autosave) ผ่าน TanotData อย่างเดียว — ไม่เขียน/ลบ/เปลี่ยนชื่อคีย์นั้น
   แปลงเป็น .dxf ในเครื่อง (cad-legacy.js) แล้วเปิดในแอป
   "แม่แบบ": assets/cad/template-*.dxf (แผ่นกระดาษ + กรอบชื่อแบบ + บล็อกไทย 13 ตัว) เปิดเป็นแบบใหม่ชื่อไม่ซ้ำ — แอปรุ่นเว็บรับแม่แบบ/คลังบล็อกเป็น path ไม่ได้
   "เพิ่มบล็อกไทยในแบบที่เปิดอยู่": คำสั่ง import ของ blocks-th.dxf แล้วลบชิ้นที่วางมา เหลือแต่นิยามบล็อก (รวมเป็นขั้นเลิกทำเดียว)
   ไฟล์ใน assets/cad/ สร้างจาก tools/cad-library/build.py — แก้ที่นั่นแล้วคัดลอกมาใหม่ */
(function () {
  'use strict';
  window.OME_I18N.add('cp', {
    th: { title: 'Plano | Tanot', tools: 'เครื่องมือ', crumb: 'งาน', h1: 'Plano', open: 'เปิดไฟล์', simple: 'ดู/แก้แบบง่ายในหน้า CAD', send: 'ส่งไปแก้ในหน้า CAD', legacy: 'เปิดงานเดิม', legacyName: 'งานเดิม', legacyFail: 'เปิดงานเดิมไม่ได้ — ข้อมูลเดิมยังอยู่ครบ', legacySkip: 'มี {n} ชิ้นที่แปลงไม่ได้ — ยังอยู่ในหน้า CAD', restoreTitle: 'พบงานที่ยังไม่ได้บันทึก', restoreYes: 'กู้คืน', restoreNo: 'ทิ้ง', tpl: 'แม่แบบ', tplTitle: 'เริ่มแบบใหม่จากแม่แบบ', a4l: 'A4 แนวนอน', a4p: 'A4 แนวตั้ง', a3l: 'A3 แนวนอน', a1l: 'A1 แนวนอน', newName: 'แบบใหม่', tplFail: 'โหลดแม่แบบไม่ได้ — ลองใหม่อีกครั้ง', blocks: 'เพิ่มบล็อกไทยในแบบที่เปิดอยู่', blocksOk: 'เพิ่มบล็อกไทยแล้ว', blocksUnit: 'เพิ่มบล็อกไทยแล้ว — บล็อกเป็นมิลลิเมตร แต่แบบนี้ตั้งหน่วยอื่นไว้', blocksNone: 'ยังไม่มีแบบที่เปิดอยู่', blocksFail: 'เพิ่มบล็อกไม่ได้ — ลองใหม่อีกครั้ง', close: 'ปิด' },
    en: { title: 'Plano | Tanot', tools: 'Tools', crumb: 'Work', h1: 'Plano', open: 'Open file', simple: 'View/edit simply on the CAD page', send: 'Send to the CAD page', legacy: 'Open earlier work', legacyName: 'Earlier work', legacyFail: "Couldn't open the earlier work. It is still intact", legacySkip: "{n} objects couldn't be converted. They are still on the CAD page", restoreTitle: 'Unsaved work found', restoreYes: 'Restore', restoreNo: 'Discard', tpl: 'Templates', tplTitle: 'New drawing from a template', a4l: 'A4 landscape', a4p: 'A4 portrait', a3l: 'A3 landscape', a1l: 'A1 landscape', newName: 'New drawing', tplFail: "Couldn't load the template. Try again", blocks: 'Add Thai blocks to the open drawing', blocksOk: 'Thai blocks added', blocksUnit: 'Thai blocks added. They are in millimetres, but this drawing uses another unit', blocksNone: 'No drawing is open', blocksFail: "Couldn't add the blocks. Try again", close: 'Close' }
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
    touch: 'cad',
    // แผงเลเยอร์/คุณสมบัติกว้าง 300 แผงเครื่องมือ 220 — จอแคบซ่อนไว้ก่อน เปิดได้จากปุ่มเครื่องมือและเมนูของแอป
    narrowUi: [{ max: 900, set: { showPalettes: false } }, { max: 700, set: { showToolsets: false, showViewcube: false } }],
    phoneMax: 700,
    tabletMax: 900
  });

  var $ = function (id) { return document.getElementById(id); };
  var toast = function (msg, kind) { if (window.tanotToast) window.tanotToast(msg, kind); };
  /* ชื่อไม่ซ้ำ (ถึงวินาที): สำเนากู้งานและไฟล์ล่าสุดแยกตามชื่อ — ชื่อซ้ำ = ทับงานอื่น */
  var lastAt = 0;
  function newName(key) {
    lastAt = Math.max(Date.now(), lastAt + 1000); // กดสองครั้งในวินาทีเดียวก็ไม่ซ้ำ
    var d = new Date(lastAt), z = function (n) { return ('0' + n).slice(-2); };
    return T(key) + ' ' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(z).join('.') + '.dxf';
  }

  $('cpTools').addEventListener('click', function () { app.command('ui.toggle.toolsets').catch(function () {}); });

  /* แม่แบบ + บล็อกไทย */
  var dlg = $('cpTemplates'), blocksBtn = $('cpBlocks');
  function asset(name) {
    return fetch('assets/cad/' + name + '.dxf').then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.arrayBuffer();
    }).then(function (b) {
      if (!/^\s*0\r?\nSECTION/.test(new TextDecoder().decode(new Uint8Array(b, 0, Math.min(40, b.byteLength))))) throw new Error('not dxf'); // เช่นหน้าเข้าสู่ระบบ
      return b;
    });
  }
  function base64(buf) {
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  }
  $('cpTpl').addEventListener('click', function () { blocksBtn.disabled = !app.isReady(); dlg.showModal(); });
  $('cpTplClose').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tpl]');
    if (!b) return;
    asset('template-' + b.dataset.tpl).then(function (bytes) {
      dlg.close();
      app.openBytes(newName('newName'), bytes, { fresh: true });
    }).catch(function () { toast(T('tplFail'), 'err'); });
  });
  blocksBtn.addEventListener('click', function () {
    blocksBtn.disabled = true;
    asset('blocks-th').then(function (bytes) {
      return app.command('undo', { mode: 'begin' }).then(function () {
        var units;
        var work = app.command('units').then(function (r) { units = r && r.insunits; }, function () {}).then(function () {
          return app.command('import', { data: base64(bytes), name: 'blocks-th.dxf' });
        }).then(function (r) { return app.command('erase', { handles: r.handles }); });
        var end = function () { return app.command('undo', { mode: 'end' }); };
        return work.then(end, function (e) { return end().then(function () { throw e; }); }).then(function () {
          dlg.close();
          toast(T(units == null || units === 4 || units === 0 ? 'blocksOk' : 'blocksUnit'), 'ok');
        });
      }, function () { toast(T('blocksNone'), 'err'); });
    }).catch(function () { toast(T('blocksFail'), 'err'); }).then(function () { blocksBtn.disabled = false; });
  });

  var btn = $('cpLegacy');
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
      app.openBytes(newName('legacyName'), new TextEncoder().encode(r.text).buffer, { fresh: true });
      if (r.skipped) toast(T('legacySkip', { n: r.skipped }), 'err');
    } catch (e) {
      toast(T('legacyFail'), 'err');
    }
  });
  refresh();
  if (window.TanotData && typeof window.TanotData.onChange === 'function') window.TanotData.onChange(refresh);
})();
