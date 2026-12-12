/* word-pro.js — โปรแกรมเอกสาร: เอดิเตอร์เอกสารแบบเต็ม (vendor/craft/wordcraft-app-*, build: tools/wasm/wordcraft-app) ผ่านหน้าแม่แบบ craft-app.js
   หน้านี้มีแค่ config + ชื่อหน้า · การโหลด/เปิดไฟล์/ดาวน์โหลด/ไฟล์ล่าสุด/สถานะอยู่ใน craft-app.js
   แอปเก็บค่าของตัวเองใน localStorage 'wordcraft.ui' (ธีม/ภาษาเมนูตามเว็บตอนเริ่ม) · ฟอนต์เอกสาร (Sarabun/TH Sarabun New) เป็นไฟล์แยกข้างแอป */
(function () {
  'use strict';
  window.OME_I18N.add('wp', {
    th: { title: 'โปรแกรมเอกสาร | Tanot', crumb: 'งาน', h1: 'โปรแกรมเอกสาร', open: 'เปิดไฟล์' },
    en: { title: 'Documents | Tanot', crumb: 'Work', h1: 'Documents', open: 'Open file' }
  });
  window.TanotCraftApp.page({
    lib: 'wordcraft-app',
    glue: 'wordcraft_app.js',
    wasm: 'wordcraft_app_bg.wasm',
    prefix: 'wordcraft',
    canvas: 'wordcraft_canvas',
    prefsKey: 'wordcraft.ui',
    docFonts: true,
    recent: true,
    ext: '.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    mimes: {
      '.pdf': 'application/pdf', '.png': 'image/png', '.odt': 'application/vnd.oasis.opendocument.text',
      '.rtf': 'application/rtf', '.txt': 'text/plain', '.md': 'text/markdown', '.html': 'text/html'
    },
    phoneMax: 700,
    tabletMax: 900,
    onReady: function (app) { if (window.TanotWordTools) window.TanotWordTools.attach(app); }
  });
})();
