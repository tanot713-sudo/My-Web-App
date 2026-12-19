/* excel-pro.js — โปรแกรมตารางคำนวณ: Table (vendor/craft/table-*, build: tools/wasm/table-app) ผ่านหน้าแม่แบบ craft-app.js
   หน้านี้มี config + ปุ่ม "เปิดงานเดิม" · การโหลด/เปิดไฟล์/ดาวน์โหลด/ไฟล์ล่าสุดอยู่ใน craft-app.js
   - prefix 'gridcraft' = ชื่อโปรโตคอลโฮสต์ของแอป (gridcraft:ready/open/save/dirty/failed, window.gridcraft) ผู้ใช้ไม่เห็น —
     คงไว้เพราะมาจาก crate craft-web-host ที่ build ล็อกไว้ (เปลี่ยน = แก้ git dependency) และไฟล์ .xlsx ไม่ขึ้นกับชื่อนี้
   - "เปิดงานเดิม": อ่านงานของหน้า Excel เดิม (Luckysheet, localStorage 'tanot:sheet:autosave') ผ่าน TanotData อย่างเดียว
     (ไม่เขียน/ลบ/เปลี่ยนชื่อคีย์นั้น — กลับไปใช้หน้าเดิมได้เสมอ) แปลงเป็น .xlsx ในหน้า แล้วส่งเข้า Table เหมือนผู้ใช้เปิดไฟล์ */
(function () {
  'use strict';
  var LEGACY_KEY = 'tanot:sheet:autosave';
  window.OME_I18N.add('ep', {
    th: { title: 'งาน Excel | Tanot', crumb: 'งาน', h1: 'งาน Excel', open: 'เปิดไฟล์', legacy: 'เปิดงานเดิม', legacyName: 'งานเดิม', legacyFail: 'เปิดงานเดิมไม่ได้ — ข้อมูลเดิมยังอยู่ครบ', pdf: 'ส่งออก PDF', restoreTitle: 'พบงานที่ยังไม่ได้บันทึก', restoreYes: 'กู้คืน', restoreNo: 'ทิ้ง' },
    en: { title: 'Excel | Tanot', crumb: 'Work', h1: 'Excel', open: 'Open file', legacy: 'Open earlier work', legacyName: 'Earlier work', legacyFail: "Couldn't open the earlier work. It is still intact", pdf: 'Export PDF', restoreTitle: 'Unsaved work found', restoreYes: 'Restore', restoreNo: 'Discard' }
  });
  var T = function (k) { return window.OME_I18N.t('ep.' + k); };

  /* ── ZIP แบบไม่บีบอัด (stored) + CRC-32 — พอสำหรับ .xlsx ที่ Table อ่านได้ ── */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return function (b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  })();
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = CRC(data);
      var head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push({ name: name, crc: crc, size: data.length, off: off });
      off += head.length + name.length + data.length;
    });
    var cdStart = off, cdSize = 0;
    central.forEach(function (e) {
      var h = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(e.crc), u32(e.size), u32(e.size), u16(e.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(e.off));
      parts.push(new Uint8Array(h), e.name);
      cdSize += h.length + e.name.length;
    });
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length), u32(cdSize), u32(cdStart), u16(0))));
    var total = parts.reduce(function (n, p) { return n + p.length; }, 0), out = new Uint8Array(total), at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }

  /* ── งานเดิม (Luckysheet: [{name, order, celldata:[{r,c,v:{v,m,f,ct}}] | data:[[cell]], config:{merge, columnlen}}]) → .xlsx ── */
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function colName(c) { var s = ''; for (c += 1; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; }
  function cellsOf(sh) {
    var out = [];
    if (Array.isArray(sh.data) && sh.data.length) {
      sh.data.forEach(function (row, r) { (row || []).forEach(function (v, c) { if (v) out.push({ r: r, c: c, v: v }); }); });
    } else {
      (sh.celldata || []).forEach(function (e) { if (e && e.v && e.r >= 0 && e.c >= 0) out.push(e); });
    }
    return out;
  }
  function hasValue(v) { return v && ((v.f != null && v.f !== '') || (v.v != null && v.v !== '') || (v.m != null && v.m !== '')); }
  function cellXml(e) {
    var v = e.v, ref = colName(e.c) + (e.r + 1), t = v.ct && v.ct.t, val = v.v;
    if (v.f) {
      var f = '<f>' + esc(String(v.f).replace(/^=/, '')) + '</f>';
      if (typeof val === 'number' && isFinite(val)) return '<c r="' + ref + '">' + f + '<v>' + val + '</v></c>';
      if (typeof val === 'boolean') return '<c r="' + ref + '" t="b">' + f + '<v>' + (val ? 1 : 0) + '</v></c>';
      if (val != null && val !== '') return '<c r="' + ref + '" t="str">' + f + '<v>' + esc(val) + '</v></c>';
      return '<c r="' + ref + '">' + f + '</c>';
    }
    if (t === 'd' && v.m != null && v.m !== '') val = v.m; // วันที่: เก็บตามที่เห็น (ไม่มีรูปแบบตัวเลขใน .xlsx ที่เขียนเอง)
    if (typeof val === 'boolean') return '<c r="' + ref + '" t="b"><v>' + (val ? 1 : 0) + '</v></c>';
    if (typeof val === 'number' && isFinite(val)) return '<c r="' + ref + '"><v>' + val + '</v></c>';
    if (t === 'n' && val !== '' && val != null && isFinite(Number(val))) return '<c r="' + ref + '"><v>' + Number(val) + '</v></c>';
    if (val == null || val === '') val = v.m;
    if (val == null || val === '') return '';
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(val) + '</t></is></c>';
  }
  function sheetXml(sh) {
    var rows = {}, maxC = 0;
    cellsOf(sh).forEach(function (e) {
      if (!hasValue(e.v)) return;
      var x = cellXml(e);
      if (!x) return;
      (rows[e.r] = rows[e.r] || []).push({ c: e.c, x: x });
    });
    var cfg = sh.config || {}, cols = '', merges = '';
    var cl = cfg.columnlen || {}, ck = Object.keys(cl).map(Number).filter(function (n) { return n >= 0 && cl[n] > 0; }).sort(function (a, b) { return a - b; });
    if (ck.length) cols = '<cols>' + ck.map(function (c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + Math.max(2, Math.round(cl[c] / 7 * 100) / 100) + '" customWidth="1"/>'; }).join('') + '</cols>';
    var mg = cfg.merge || {}, mk = Object.keys(mg);
    if (mk.length) merges = '<mergeCells count="' + mk.length + '">' + mk.map(function (k) { var m = mg[k]; return '<mergeCell ref="' + colName(m.c) + (m.r + 1) + ':' + colName(m.c + m.cs - 1) + (m.r + m.rs) + '"/>'; }).join('') + '</mergeCells>';
    var body = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; }).map(function (r) {
      return '<row r="' + (r + 1) + '">' + rows[r].sort(function (a, b) { return a.c - b.c; }).map(function (k) { maxC = Math.max(maxC, k.c); return k.x; }).join('') + '</row>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + cols + '<sheetData>' + body + '</sheetData>' + merges + '</worksheet>';
  }
  function legacySheets(data) {
    if (!Array.isArray(data)) return [];
    return data.filter(function (sh) { return sh && typeof sh === 'object'; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function hasLegacyContent(data) {
    return legacySheets(data).some(function (sh) { return cellsOf(sh).some(function (e) { return hasValue(e.v); }); });
  }
  function toXlsx(data) {
    var sheets = legacySheets(data), used = {};
    var names = sheets.map(function (sh, i) {
      var nm = String(sh.name || ('Sheet' + (i + 1))).replace(/[\\\/\?\*\[\]:]/g, ' ').trim().slice(0, 31) || ('Sheet' + (i + 1));
      while (used[nm.toLowerCase()]) nm = (nm.slice(0, 30) + '_').slice(0, 31);
      used[nm.toLowerCase()] = 1;
      return nm;
    });
    var files = [
      { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + names.map(function (n, i) { return '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Sarabun"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>' }
    ];
    sheets.forEach(function (sh, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: sheetXml(sh) }); });
    return zip(files);
  }
  function readLegacy() {
    var D = window.TanotData;
    if (!D || typeof D.raw !== 'function' || !D.raw(LEGACY_KEY)) return null; // อ่านอย่างเดียว ไม่เขียน/ลบ
    var data = D.read(LEGACY_KEY, null);
    return hasLegacyContent(data) ? data : null;
  }

  var app = window.TanotCraftApp.page({
    lib: 'table',
    glue: 'table-web.js',
    wasm: 'table-web_bg.wasm',
    prefix: 'gridcraft',
    canvas: 'table_canvas',
    fonts: true,
    prefs: false,
    liveTheme: true,
    liveLang: true,
    themeCmd: ['view.theme', 'mode'],
    langCmd: ['app.language.set', 'language'],
    exportCmd: ['file.saveBytes', 'format'],
    pdfCmd: 'file.exportPdf',
    recent: true,
    autosave: true,
    touch: true,
    narrowRibbon: 768,
    ext: '.xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    mimes: { '.pdf': 'application/pdf', '.xls': 'application/vnd.ms-excel', '.csv': 'text/csv' },
    phoneMax: 700,
    tabletMax: 900
  });

  var btn = document.getElementById('epLegacy');
  function refreshLegacy() { btn.hidden = !readLegacy(); }
  btn.addEventListener('click', function () {
    var data = readLegacy();
    if (!data) { refreshLegacy(); return; }
    try {
      var bytes = toXlsx(data);
      app.openBytes(T('legacyName') + '.xlsx', bytes.buffer);
    } catch (e) {
      if (window.tanotToast) window.tanotToast(T('legacyFail'), 'err');
    }
  });
  refreshLegacy();
  if (window.TanotData && typeof window.TanotData.onChange === 'function') window.TanotData.onChange(refreshLegacy);
  window.__excelPro = { toXlsx: toXlsx, readLegacy: readLegacy };
})();
