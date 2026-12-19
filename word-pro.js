/* word-pro.js — โปรแกรมเอกสาร: เอดิเตอร์เอกสารแบบเต็ม (vendor/craft/wordcraft-app-*, build: tools/wasm/wordcraft-app) ผ่านหน้าแม่แบบ craft-app.js
   หน้านี้มีแค่ config + ชื่อหน้า · การโหลด/เปิดไฟล์/ดาวน์โหลด/ไฟล์ล่าสุด/สถานะอยู่ใน craft-app.js
   แอปเก็บค่าของตัวเองใน localStorage 'wordcraft' · ธีมและภาษาเมนูตามเว็บ ทั้งตอนเริ่มและตอนสลับ (liveTheme/liveLang) */
(function () {
  'use strict';
  window.OME_I18N.add('wp', {
    th: { title: 'งาน Word | Tanot', crumb: 'งาน', h1: 'งาน Word', open: 'เปิดไฟล์' },
    en: { title: 'Word | Tanot', crumb: 'Work', h1: 'Word', open: 'Open file' }
  });
  var app = window.TanotCraftApp.page({
    lib: 'wordcraft-app',
    glue: 'wordcraft_app.js',
    wasm: 'wordcraft_app_bg.wasm',
    prefix: 'wordcraft',
    canvas: 'wordcraft_canvas',
    prefs: false,
    liveTheme: true,
    liveLang: true,
    recent: true,
    touch: true,
    ext: '.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    mimes: {
      '.pdf': 'application/pdf', '.png': 'image/png', '.odt': 'application/vnd.oasis.opendocument.text',
      '.rtf': 'application/rtf', '.txt': 'text/plain', '.md': 'text/markdown', '.html': 'text/html'
    },
    phoneMax: 700,
    tabletMax: 900,
    onReady: function (app) { if (window.TanotWordTools) window.TanotWordTools.attach(app); if (window.TanotWordLegal) window.TanotWordLegal.ready(app); }
  });
  // แบบร่างกฎหมายเดิม (word-pro-legal.js) — ใช้ได้ก่อนแอปพร้อม: openBytes เข้าคิวแล้วเริ่มโหลดเอง
  if (window.TanotWordLegal) window.TanotWordLegal.attach(app);
})();
