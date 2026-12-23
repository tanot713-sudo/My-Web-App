/* apps.js — หน้าเลือกแอป (apps.html): ลิงก์ตรงเข้าแอปทีละตัว หน้านี้ไม่โหลดตัวแอปล่วงหน้า (แรมของ iPhone)
   ไอคอนอยู่ที่ docs/app-icons/ ใช้ผ่าน <img> เพื่อไม่ให้ id ของ gradient ใน SVG ชนกัน
   "ทำต่อ": ไฟล์ล่าสุดรวมทุกแอป + งานที่ยังไม่บันทึก อ่านอย่างเดียวจาก IndexedDB tanot-craft-recent ของ craft-app.js (เฉพาะเครื่องนี้)
   ลิงก์ = <หน้าแอป>#file=<ชื่อ> (craft-continue.js ในหน้าแอปเปิดไฟล์ให้ · หน้าที่ยังไม่มีไฟล์นั้นขึ้นรายการล่าสุดของแอปเอง) */
(function () {
  'use strict';
  var I = window.OME_I18N, SHOW = 4;
  I.add('apps', {
    th: { title: 'เลือกแอป | Tanot', h1: 'เลือกแอป', cont: 'ทำต่อ', unsaved: 'ยังไม่บันทึก',
      slides: 'สไลด์', extract: 'ดึงข้อความ', check: 'ตรวจคำ', compare: 'เทียบข้อมูล', speech: 'แปลงเสียง', cad3: 'CAD', estimate: 'คิดราคา', repairs: 'งานซ่อม', electrical: 'ไฟฟ้า', reports: 'รายงาน' },
    en: { title: 'Apps | Tanot', h1: 'Apps', cont: 'Continue', unsaved: 'Not saved',
      slides: 'Slides', extract: 'OCR', check: 'Check', compare: 'Compare', speech: 'Speech', cad3: 'CAD', estimate: 'Estimate', repairs: 'Repairs', electrical: 'Electrical', reports: 'Reports' }
  });
  // prefix ของ craft-app.js → หน้า, ไอคอน, ชื่อ (PDF ยังไม่เก็บไฟล์ล่าสุด)
  var APPS = {
    wordcraft: ['word-pro.html', 'verbo', 'Verbo'],
    pdfcraft: ['pdf-pro.html', 'pagino', 'Pagino'],
    cadcraft: ['cad-pro.html', 'plano', 'Plano'],
    gridcraft: ['excel-pro.html', 'excel', 'Table']
  };
  var rows = [];

  /* อ่านทีละแถวด้วย cursor แล้วทิ้งไบต์ของไฟล์ — getAll จะดึงทุกไฟล์ (สูงสุด 15 MB ต่อไฟล์) เข้าแรมพร้อมกัน */
  function read() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) { resolve([]); return; }
      var rq = indexedDB.open('tanot-craft-recent', 1), out = [];
      // schema ต้องเหมือน recentDb() ใน craft-app.js (หน้านี้อาจเป็นคนสร้างฐานก่อน)
      rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains('files')) rq.result.createObjectStore('files', { keyPath: 'id' }); };
      rq.onerror = function () { resolve([]); };
      rq.onsuccess = function () {
        var db = rq.result, tx = db.transaction('files', 'readonly'), cur = tx.objectStore('files').openCursor();
        cur.onsuccess = function () {
          var c = cur.result, r = c && c.value;
          if (!c) return;
          var unsaved = r.app === 'autosave', app = unsaved ? r.of : r.app;
          if (APPS.hasOwnProperty(app)) out.push({ app: app, name: String(r.name || ''), at: r.at || 0, unsaved: unsaved });
          c.continue();
        };
        tx.oncomplete = function () { db.close(); resolve(out); };
        tx.onerror = tx.onabort = function () { db.close(); resolve([]); };
      };
    });
  }
  /* งานที่ยังไม่บันทึกมาก่อน แอปละแถว (กล่องกู้งานของแอปกู้ทุกชิ้นพร้อมกัน) แทนไฟล์ชื่อเดียวกัน แล้วตามด้วยไฟล์ล่าสุด */
  function pick(all) {
    var seen = {}, out = [];
    all.sort(function (a, b) { return (b.unsaved - a.unsaved) || (b.at - a.at); }).forEach(function (r) {
      var k = r.app + '|' + r.name;
      if (seen[k] || (r.unsaved && seen[r.app])) { seen[k] = 1; return; }
      seen[k] = 1;
      if (r.unsaved) seen[r.app] = 1;
      out.push(r);
    });
    return out.slice(0, SHOW);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function draw() {
    var list = document.getElementById('contList');
    list.textContent = '';
    rows.forEach(function (r) {
      var A = APPS[r.app], a = el('a', 'list-row'), g = el('span', 'grow'), t = el('div', 'title', r.name), m = el('div', 'meta'), img = el('img');
      a.href = A[0] + '#file=' + (r.unsaved ? '' : encodeURIComponent(r.name));
      img.src = 'docs/app-icons/' + A[1] + '.svg'; img.alt = A[2];
      t.title = r.name; t.setAttribute('data-i18n-skip', '');
      if (r.unsaved) { m.appendChild(el('span', 'unsaved', I.t('apps.unsaved'))); m.appendChild(document.createTextNode(' · ')); }
      m.appendChild(document.createTextNode(I.date(new Date(r.at), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })));
      g.appendChild(t); g.appendChild(m); a.appendChild(img); a.appendChild(g); list.appendChild(a);
    });
    document.getElementById('cont').hidden = !rows.length;
  }
  function refresh() { read().then(function (all) { rows = pick(all); draw(); }); }
  refresh();
  /* ไอคอนที่แตะเลื่อนไปเป็นไอคอนกลางจอโหลดของแอป (craft-load.js ใช้ชื่อเดียวกัน) — ชื่อซ้ำในหน้าเดียวไม่ได้ จึงตั้งเฉพาะตัวที่แตะ */
  var moving = null;
  document.addEventListener('click', function (e) {
    var a = e.target.closest('#appGrid a[href*="#open"], #contList a');
    if (moving) moving.style.viewTransitionName = '';
    moving = a && a.querySelector('img');
    if (moving) moving.style.viewTransitionName = 'app-icon';
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); }); // กดย้อนกลับจากแอป
  window.OME_LANG.onChange(draw);
})();
