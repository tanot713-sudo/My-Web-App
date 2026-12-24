/* craft-continue.js — เข้าจากหน้าเลือกแอป (apps.js): <หน้าแอป>.html#open = โหลดแอปทันทีทุกขนาดจอ · "ทำต่อ" = #file=<ชื่อไฟล์>
   ชื่อไฟล์อยู่หลัง # จึงไม่ถูกส่งไปเซิร์ฟเวอร์ · โหลดแอปทันทีทุกขนาดจอ (ผู้ใช้เลือกไฟล์มาแล้ว) · โหลดหลังไฟล์ config ของหน้า (defer)
   มีงานที่ยังไม่บันทึกค้างอยู่ = ไม่เปิดไฟล์ทับ ให้กล่องกู้งานถามก่อน กด "ทิ้ง" แล้วจึงเปิดไฟล์ที่เลือก
   ส่งไฟล์ผ่าน #craFile (ทางเดียวกับที่ผู้ใช้เลือกไฟล์เอง) craft-app.js จึงรู้ว่ามีไฟล์แล้วและไม่ขึ้นรายการล่าสุดซ้ำ */
(function () {
  'use strict';
  var m = /^#file=(.*)$/.exec(location.hash), app = window.__craftApp, input = document.getElementById('craFile');
  if (location.hash === '#open' && app) {
    history.replaceState(null, '', location.pathname + location.search);
    app.start();
    return;
  }
  if (!m || !app || !input) return;
  var name = '';
  try { name = decodeURIComponent(m[1]); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);

  function openFile(r) {
    var dt = new DataTransfer();
    dt.items.add(new File([r.bytes], r.name));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
  }
  Promise.all([app.autosavedRows(), app.recent()]).then(function (a) {
    var r = a[1].filter(function (x) { return x.name === name; })[0];
    if (r && !a[0].length) { openFile(r); return; } // เปิดก่อนแอปพร้อม = เข้าคิวและสั่งโหลดเอง
    if (r) document.getElementById('craRestoreNo').addEventListener('click', function () { openFile(r); }, { once: true });
    app.start();
  }).catch(function () { app.start(); });
})();
