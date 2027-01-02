/* craft-app.js — แม่แบบหน้า "โปรแกรมเต็ม" ของตระกูล *Craft (PdfCraft ใน pdf-pro.html; CADCraft ฯลฯ ใช้ต่อได้)
   แอป egui/eframe (wasm-bindgen --target web) รันใน <iframe> origin เดียวกัน (craft-frame.html?id=<prefix>&host=parent)
   ด้วย bridge "?host=parent" ของต้นฉบับ (PdfCraft 0.9.0 apps/pdfcraft-web/src/main.rs mod host) — postMessage:
     แอป → หน้า: <prefix>:ready · <prefix>:save {name, saveAs, bytes} · <prefix>:dirty {dirty} · <prefix>:failed {error}
     หน้า → แอป: <prefix>:open {name, bytes}
   หน้านี้โหลด glue + wasm เอง (ตรวจ sha256, แถบ MB) แล้วส่งให้ iframe ด้วย craft:boot — iframe ไม่ fetch ไฟล์ของแอปเอง
   (แอปรุ่นหลังมีโหมด data-host="page" ไม่ต้องใช้ iframe — เปลี่ยนเมื่ออัปรุ่นแล้วทดสอบใหม่)
   - ไฟล์ผู้ใช้อยู่ในเครื่องเท่านั้น: เปิด = อ่านจาก <input type=file> ส่งเข้าแอป · บันทึก = ดาวน์โหลดไฟล์ ไม่มีการส่งขึ้นเซิร์ฟเวอร์
   - glue + wasm โหลดผ่าน craft-loader.js (ตรวจ sha256 ตาม manifest, แคช tanot-craft-v1 ใน sw.js) · โหลดเมื่อเรียก start() เท่านั้น
   - ล้ม = state 'error' (หน้าแสดง TanotCraft.message + ลองใหม่) + TanotCraft.report — ไม่มีทางสำรองเงียบๆ
   - eframe รันได้ครั้งเดียวต่อเอกสาร: ส่ง craft:boot แล้วล้ม → ต้องโหลดหน้าใหม่ (reload:true ใน info)
   UMD: window.TanotCraftApp · ใช้: TanotCraftApp.page({lib, glue, wasm, prefix, ext, mime}) หรือ create({…, frame, onState})
   ตัวเลือกเพิ่ม (ไม่ใส่ = แบบ pdf-pro เดิม):
   - fonts:true = ส่ง ?fonts=/<โฟลเดอร์ไลบรารีใน manifest>/ ให้แอปที่ไม่ฝังฟอนต์ไทย (Table: Sarabun-Regular/Bold.ttf ข้างไฟล์ wasm)
   - canvas: id ของ canvas ที่แอปหา (CADCraft = 'cadcraft_canvas'; ไม่ใส่ = prefix)
   - prefs:false = ไม่เขียนธีม/ภาษาลงค่าที่แอปบันทึกเองตอนเริ่ม · liveTheme:true = ตั้งธีมผ่าน window.<prefix>.execute('ui.theme')
     ตอนพร้อมและทุกครั้งที่เว็บสลับสว่าง/มืด (craft-web-api ของแอป — ไม่มี API = เมินเงียบๆ)
   - liveLang:true = ตั้งภาษาเมนูผ่าน window.<prefix>.execute('ui.language', {lang, value:'th'|'en'}) ตอนพร้อมและทุกครั้งที่เว็บสลับภาษา
     (CADCraft อ่าน lang/theme · WordCraft อ่าน value — ส่งทั้งสองชื่อ)
   - themeCmd / langCmd: [id คำสั่ง, ชื่ออาร์กิวเมนต์] ของแอปที่ใช้ชื่อคำสั่งต่างจาก ui.theme / ui.language (Table: ['view.theme','mode'], ['app.language.set','language'])
   - exportCmd: [id คำสั่ง, ชื่ออาร์กิวเมนต์ format] ของแอปที่ไม่มีคำสั่ง export (Table: ['file.saveBytes','format'] คืน {base64})
   - mimes: {'.ext': mime} ของไฟล์ที่แอปบันทึก/ส่งออก (ไม่ตรง = mime)
   - recent:true = "ล่าสุด" 10 ไฟล์ต่อแอปใน IndexedDB tanot-craft-recent (เฉพาะเครื่องนี้, ภาพย่อจาก window.<prefix>.screenshot)
   - xfer: {href, from} = ส่งไฟล์ข้ามหน้าในเครื่อง (craft-xfer.js): ปุ่ม #craSend ส่งแบบที่เปิดอยู่ (คำสั่ง export ของแอป) ไป href แล้วเปลี่ยนหน้า ·
     เปิดหน้านี้ด้วย ?from=<from> = รับไฟล์ที่ส่งมาเปิดในแอปตอนแอปพร้อม (มือถือ/จอเล็กไม่โหลดแอปเอง — รอผู้ใช้กดเปิดต่อ)
   - autosave:true = (ต้องมี <dialog #craRestore>) เก็บสำเนากู้งานลง IndexedDB ขณะมีการแก้ไขที่ยังไม่บันทึก แล้วถามกู้คืน/ทิ้งตอนเปิดหน้าครั้งถัดไป
   - multiDoc:true = แอปเปิดหลายเอกสารพร้อมกัน (CADCraft): สำเนากู้งานแยกแถวต่อเอกสาร เปิดไฟล์อื่นไม่ลบสำเนาเดิม · ลบเมื่อไม่มีเอกสารค้างบันทึกแล้ว
   - touch:true = แอปใช้บนจอสัมผัสได้: ปัด/ถ่างนิ้วผ่าน craft-touch.js · ปุ่มเต็มจอบน iPhone (ไม่มี Fullscreen API) = ซ่อนแถบเมนูเว็บ ·
     แป้นพิมพ์ขึ้น = ย่อหน้าตามพื้นที่ที่เหลือ · โหลดแอปไว้ในเครื่องแล้ว = เปิดเลยไม่ถามขนาดซ้ำ
     'cad' = เพิ่มท่านิ้วบนแบบ (craft-touch-cad.js)
   - narrowUi: [{max: <px>, set: {…}}] = ค่า ui.set ของแอปเมื่อจอกว้างไม่เกิน max (Plano: ซ่อนแผง) · กลับมากว้าง = คืนค่าเดิม
   - narrowRibbon: <px> = จอกว้าง ≤ ค่านี้ หุบริบบอนของแอปเหลือแถบแท็บ (Table: ui.set {ribbonCollapsed} ของช่องควบคุม)
   - phoneMax (700) / tabletMax (ไม่ใส่ = ไม่มีช่วงแท็บเล็ต) / simple: {href} = ปุ่มไปหน้าแบบง่ายบนมือถือ */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TanotCraftApp = api;
})(typeof self !== 'undefined' ? self : this, function (G) {
  'use strict';

  var MAX_NAME = 255;

  /* ชื่อไฟล์ที่ดาวน์โหลด: ตัดอักขระที่ระบบไฟล์ไม่รับ · ไม่มีนามสกุล = ใส่ ext */
  function safeName(name, ext) {
    var s = String(name || '').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    if (!s || /^\.+$/.test(s)) s = 'document';
    if (ext && !/\.[A-Za-z0-9]{1,8}$/.test(s)) s += ext;
    return s;
  }

  function download(bytes, name, mime) {
    var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
    var u = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
  }

  /* จอเล็ก/สัมผัสเป็นหลัก — หน้าแสดงสถานะ + ปุ่มเปิดต่อแทนการโหลดเอง */
  function isSmallScreen() {
    try { return G.matchMedia('(max-width: 700px)').matches; } catch (e) { return false; }
  }

  function libOf(m, lib) {
    return m && m.libs && Object.prototype.hasOwnProperty.call(m.libs, lib) ? m.libs[lib] : null;
  }
  /* wasm ของแอป: ไฟล์เดียว หรือแบ่งหลายส่วน (manifest libs[lib].wasm = {parts, sha256, bytes} — Cloudflare Pages
     รับไฟล์ละ ≤ 25 MiB) · แต่ละส่วนตรวจ sha256 ใน fetchFile แล้วต่อกันตามลำดับ + ตรวจ sha256 ของทั้งก้อนอีกชั้น
     → Promise<ArrayBuffer> · onProgress(ได้แล้ว, ทั้งหมด) ของทั้งก้อน */
  function loadWasm(lib, file, onProgress) {
    var C = G.TanotCraft;
    return C.manifest().then(function (m) {
      var L = libOf(m, lib), W = L && L.wasm;
      if (!W || !W.parts || !W.parts.length) return C.fetchFile(lib, file, { onProgress: onProgress });
      if (!/^[0-9a-f]{64}$/.test(W.sha256 || '')) throw C.CraftError('missing', lib, file);
      var total = W.bytes || 0, done = 0, bufs = [];
      return W.parts.reduce(function (p, part) {
        return p.then(function () {
          return C.fetchFile(lib, part, { onProgress: function (got) { onProgress(done + got, Math.max(total, done + got)); } }).then(function (b) {
            bufs.push(b);
            done += b.byteLength;
          });
        });
      }, Promise.resolve()).then(function () {
        var out = new Uint8Array(done), at = 0;
        bufs.forEach(function (b) { out.set(new Uint8Array(b), at); at += b.byteLength; });
        bufs = null;
        return C.sha256(out.buffer).then(function (h) {
          if (h !== W.sha256) throw C.CraftError('integrity', lib, file);
          return out.buffer;
        });
      });
    });
  }

  /* ── ไฟล์ล่าสุด (IndexedDB tanot-craft-recent, store files keyPath id = '<prefix>|<ชื่อ>') ──
     data-registry.js: ย้าย/สำรองเท่านั้น ไม่ซิงก์ · ไฟล์ใหญ่กว่า RECENT_MAX_BYTES ไม่เก็บ (shortcut: เพดานคงที่, ถ้าเจ้าของใช้แบบใหญ่กว่านี้ค่อยเพิ่ม) */
  var RECENT_DB = 'tanot-craft-recent', RECENT_KEEP = 10, RECENT_MAX_BYTES = 15 * 1048576, AUTOSAVE_MS = 20000;
  function recentDb() {
    return new Promise(function (resolve, reject) {
      if (!G.indexedDB) { reject(new Error('idb')); return; }
      var rq = G.indexedDB.open(RECENT_DB, 1);
      rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains('files')) rq.result.createObjectStore('files', { keyPath: 'id' }); };
      rq.onsuccess = function () { resolve(rq.result); };
      rq.onerror = function () { reject(rq.error); };
    });
  }
  function recentTx(mode, fn) {
    return recentDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', mode), st = tx.objectStore('files'), out;
        out = fn(st);
        tx.oncomplete = function () { db.close(); resolve(out && out.result !== undefined ? out.result : out); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
      });
    });
  }
  function recentList(app) {
    return recentTx('readonly', function (st) { return st.getAll(); }).then(function (all) {
      return (all || []).filter(function (r) { return r && r.app === app; }).sort(function (a, b) { return b.at - a.at; });
    });
  }
  function recentPut(app, name, bytes, thumb) {
    if (!bytes || bytes.byteLength > RECENT_MAX_BYTES) return Promise.resolve();
    // คัดลอกทันที: ผู้เรียก (send) โอน ArrayBuffer ไปให้ iframe ต่อจากนี้ — ถ้าคัดลอกหลัง await จะได้ buffer ที่ถูกโอนไปแล้ว
    var copy = bytes.slice(0);
    var id = app + '|' + name;
    return recentList(app).then(function (list) {
      var old = list.filter(function (r) { return r.id === id; })[0];
      var drop = list.filter(function (r) { return r.id !== id; }).slice(RECENT_KEEP - 1);
      return recentTx('readwrite', function (st) {
        st.put({ id: id, app: app, name: name, at: Date.now(), size: copy.byteLength, bytes: copy, thumb: thumb || (old && old.thumb) || '' });
        drop.forEach(function (r) { st.delete(r.id); });
      });
    });
  }
  function recentThumb(app, name, thumb) {
    var id = app + '|' + name;
    return recentTx('readwrite', function (st) {
      var g = st.get(id);
      g.onsuccess = function () { if (g.result) { g.result.thumb = thumb; st.put(g.result); } };
    });
  }
  function recentDelete(id) { return recentTx('readwrite', function (st) { st.delete(id); }); }

  /* ── กู้งานอัตโนมัติ: แถวเดียวต่อแอป id '<prefix>|autosave' (app:'autosave' จึงไม่ขึ้นในรายการไฟล์ล่าสุด) ในฐานเดียวกับไฟล์ล่าสุด
     เก็บเฉพาะในเครื่อง ไม่ทับไฟล์ที่ผู้ใช้เปิดจากเครื่อง · ลบเมื่อบันทึก/ส่งออกไฟล์งานแล้ว · เกิน RECENT_MAX_BYTES ไม่เก็บ */
  function autosaveId(prefix) { return prefix + '|autosave'; }
  /* doc (multiDoc) = ชื่อเอกสารในแอป → แถว '<prefix>|autosave|<doc>' · drop = id แถวเก่าที่แทนด้วยแถวนี้ */
  function autosavePut(prefix, name, bytes, doc, drop) {
    if (!bytes || bytes.byteLength > RECENT_MAX_BYTES) return Promise.resolve(false);
    var id = autosaveId(prefix) + (doc ? '|' + doc : '');
    return recentTx('readwrite', function (st) {
      if (drop && drop !== id) st.delete(drop);
      st.put({ id: id, app: 'autosave', of: prefix, name: name, at: Date.now(), size: bytes.byteLength, bytes: bytes, thumb: '' });
    }).then(function () { return true; });
  }
  function autosaveGet(prefix) { return recentTx('readonly', function (st) { return st.get(autosaveId(prefix)); }).then(function (r) { return r && r.bytes ? r : null; }); }
  function autosaveDrop(prefix) { return recentDelete(autosaveId(prefix)); }
  function autosaveAll(prefix) {
    return recentTx('readonly', function (st) { return st.getAll(); }).then(function (all) {
      return (all || []).filter(function (r) { return r && r.app === 'autosave' && r.of === prefix && r.bytes; }).sort(function (a, b) { return b.at - a.at; });
    });
  }
  /* keep = {ชื่อเอกสาร: 1} ที่ยังต้องเก็บสำเนา */
  function autosaveDropAll(prefix, keep) {
    return autosaveAll(prefix).then(function (rows) { return recentTx('readwrite', function (st) { rows.forEach(function (r) { if (!keep || !keep[r.id.slice(autosaveId(prefix).length + 1)]) st.delete(r.id); }); }); });
  }

  /* ภาพย่อ ~320px JPEG จาก PNG base64 ของ screenshot() */
  function shrinkPng(b64) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var w = 320, h = Math.max(1, Math.round(img.height * w / Math.max(1, img.width)));
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        try { resolve(c.toDataURL('image/jpeg', 0.7)); } catch (e) { resolve(''); }
      };
      img.onerror = function () { resolve(''); };
      img.src = 'data:image/png;base64,' + b64;
    });
  }

  var FRAME = 'craft-frame.html';
  /* WebGPU ที่มี adapter แต่สร้าง device ไม่ได้ (ไดรเวอร์/headless บางเครื่อง) ทำให้ eframe ค้างไม่ถอยไป WebGL เอง
     → ลองสร้าง device ก่อน ล้ม = ส่ง ?webgl ให้แอปใช้ WebGL2 (ไม่มี navigator.gpu เลย wgpu ถอยเองอยู่แล้ว) */
  function gpuBroken() {
    var gpu = typeof navigator !== 'undefined' && navigator.gpu;
    if (!gpu || !gpu.requestAdapter) return Promise.resolve(false);
    var probe = gpu.requestAdapter().then(function (a) {
      if (!a) return false;
      return a.requestDevice().then(function (d) { try { d.destroy(); } catch (e) {} return false; }, function () { return true; });
    }, function () { return false; });
    var late = new Promise(function (r) { setTimeout(function () { r(true); }, 4000); });
    return Promise.race([probe, late]).catch(function () { return false; });
  }

  function create(o) {
    var C = G.TanotCraft;
    var frame = o.frame;
    var prefix = o.prefix;
    var ext = o.ext || '';
    var mime = o.mime || 'application/octet-stream';
    var emit = typeof o.onState === 'function' ? o.onState : function () {};
    var mimes = o.mimes || {};
    function mimeOf(name) {
      var m = /\.[A-Za-z0-9]{1,8}$/.exec(name);
      return (m && mimes[m[0].toLowerCase()]) || mime;
    }
    /* window.<prefix> ของแอปใน iframe (craft-web-api) — ไม่มี = null */
    function appApi() {
      try { var a = frame.contentWindow && frame.contentWindow[prefix]; return a && typeof a.execute === 'function' ? a : null; } catch (e) { return null; }
    }
    function isDark() {
      return G.OmeTheme && typeof G.OmeTheme.get === 'function' ? G.OmeTheme.get('theme') === 'dark' : document.documentElement.getAttribute('data-theme') === 'dark';
    }
    function pushTheme() {
      var a = o.liveTheme && ready && appApi();
      if (!a) return;
      var v = isDark() ? 'dark' : 'light', tc = o.themeCmd, args = {};
      if (tc) args[tc[1]] = v; else args = { theme: v, value: v };
      try { Promise.resolve(a.execute(tc ? tc[0] : 'ui.theme', args)).catch(function () {}); } catch (e) {}
    }
    if (o.liveTheme && G.OmeTheme && typeof G.OmeTheme.onChange === 'function') G.OmeTheme.onChange(pushTheme);
    function webLang() {
      try { return G.OME_LANG && G.OME_LANG.get() === 'en' ? 'en' : 'th'; } catch (e) { return 'th'; }
    }
    function pushLang() {
      var a = o.liveLang && ready && appApi();
      if (!a) return;
      var lc = o.langCmd, args = {};
      if (lc) args[lc[1]] = webLang(); else args = { lang: webLang(), value: webLang() };
      try { Promise.resolve(a.execute(lc ? lc[0] : 'ui.language', args)).catch(function () {}); } catch (e) {}
    }
    if (o.liveLang && G.OME_LANG && typeof G.OME_LANG.onChange === 'function') G.OME_LANG.onChange(pushLang);
    /* จอแคบ (≤ narrowRibbon px): หุบริบบอนของแอปเหลือแถบชื่อแท็บ (แตะแท็บ = กาง, แตะแท็บเดิม = หุบ) ให้ตารางได้พื้นที่
       ผ่านช่องควบคุมของแอป ui.set {ribbonCollapsed} · กลับมากว้าง = กางคืนเฉพาะที่หน้าหุบเอง (ค่าที่ผู้ใช้ตั้งในแอปไม่ถูกแตะ) */
    var narrowed = false;
    function fitRibbon() {
      var a = o.narrowRibbon && ready && appApi();
      if (!a || typeof a.request !== 'function') return;
      var narrow = (G.innerWidth || 0) <= o.narrowRibbon;
      if (narrow === narrowed) return;
      narrowed = narrow;
      try { Promise.resolve(a.request('ui.set', { ribbonCollapsed: narrow })).catch(function () {}); } catch (e) {}
    }
    if (o.narrowRibbon) G.addEventListener('resize', fitRibbon);
    /* จอแคบ: ตั้งค่าหน้าจอของแอปตาม narrowUi · ค่าที่ผู้ใช้ตั้งไว้ (was) คืนเมื่อจอกว้าง และแอปบันทึกลงเครื่องเป็นค่าเดิมเสมอ
       ไม่งั้นเปิดครั้งหน้าบนจอกว้างแผงจะหายไป */
    var was = {}, fitting = null;
    function keepSaved() {
      var P = frame.contentWindow.Storage.prototype, set = P.setItem;
      P.setItem = function (k, v) {
        if (k.indexOf(prefix + '.') === 0 && Object.keys(was).length) {
          try {
            var d = JSON.parse(v), hit = false;
            Object.keys(was).forEach(function (f) { if (f in d) { d[f] = was[f]; hit = true; } });
            if (hit) v = JSON.stringify(d);
          } catch (e) {}
        }
        return set.call(this, k, v);
      };
    }
    function fitUi() {
      var a = o.narrowUi && ready && appApi();
      if (!a || typeof a.request !== 'function' || fitting) return;
      var w = G.innerWidth || 0, want = {}, next = {};
      o.narrowUi.forEach(function (r) { if (w <= r.max) Object.keys(r.set).forEach(function (f) { want[f] = r.set[f]; }); });
      fitting = Promise.resolve(a.uiInspect()).then(function (u) {
        Object.keys(want).forEach(function (f) { if (!(f in was)) { was[f] = u.ui[f]; next[f] = want[f]; } });
        Object.keys(was).forEach(function (f) { if (!(f in want)) { next[f] = was[f]; delete was[f]; } });
        return Object.keys(next).length ? a.request('ui.set', next) : null;
      }).catch(function () {}).then(function () { fitting = null; if ((G.innerWidth || 0) !== w) fitUi(); });
    }
    if (o.narrowUi) G.addEventListener('resize', fitUi);
    /* ภาพย่อของไฟล์ล่าสุด: ขอภาพจอจากแอป (ไม่มี screenshot() = ไม่มีภาพย่อ) */
    function snapThumb(name, delay) {
      if (!o.recent) return;
      setTimeout(function () {
        var a = appApi();
        if (!a || typeof a.screenshot !== 'function') return;
        Promise.resolve(a.screenshot()).then(function (r) {
          return r && typeof r.data === 'string' ? shrinkPng(r.data) : '';
        }).then(function (t) { if (t) return recentThumb(prefix, name, t).then(function () { emit('recent', {}); }); }).catch(function () {});
      }, delay);
    }
    function remember(name, bytes) {
      if (!o.recent) return;
      recentPut(prefix, name, bytes).then(function () { emit('recent', {}); }, function () {});
    }
    var origin = G.location.origin;
    var state = 'idle';
    var ready = false;
    var dirty = false;
    var started = false; // ส่ง glue + wasm ให้ iframe แล้ว (eframe เริ่มได้ครั้งเดียวต่อเอกสาร — ลองใหม่ = โหลดหน้าใหม่)
    var queue = [];
    var curName = ''; // ชื่อไฟล์ที่เปิด/บันทึกล่าสุด (ใช้ตั้งชื่อสำเนากู้งาน)
    var asTimer = 0, asBusy = false, holdDirty = false, appDirty = false; // appDirty = ที่แอปบอกล่าสุด (ไม่รวมงานที่กู้มา)
    var held = Object.create(null); // multiDoc: เอกสารที่กู้มาแล้วยังไม่บันทึก — แอปถือว่าสะอาด จึงต้องจำเองทีละชื่อ (holdDirty = ยังมีเหลือ)
    var frameReady = null;
    var frameLoaded = null;

    function set(s, info) { state = s; emit(s, info || {}); }
    function fail(err, stage) {
      var e = err && err.craft ? err : (C ? C.CraftError('init', o.lib, '', err) : err);
      if (C) C.report(e, { lib: o.lib, stage: stage });
      set('error', { err: e, reload: started });
    }
    function post(msg, transfer) { frame.contentWindow.postMessage(msg, origin, transfer || []); }

    // ฟังเฉพาะ iframe ของเราเอง บน origin เดียวกัน (bridge ?host=parent ของต้นฉบับก็ตอบเฉพาะ parent origin เดียวกัน)
    G.addEventListener('message', function (ev) {
      if (ev.origin !== origin || !frame.contentWindow || ev.source !== frame.contentWindow) return;
      var d = ev.data || {};
      if (d.type === 'craft:frame-ready') { if (frameLoaded) frameLoaded(); return; }
      if (d.type === 'craft:boot-failed') { fail(C ? C.CraftError('init', o.lib, o.wasm) : new Error('boot'), 'init'); return; }
      if (d.type === prefix + ':ready') {
        ready = true;
        set('ready');
        pushTheme();
        pushLang();
        fitRibbon();
        if (o.narrowUi) { try { keepSaved(); } catch (e) {} fitUi(); }
        var q = queue; queue = [];
        q.forEach(send);
      } else if (d.type === prefix + ':save') {
        if (!d.bytes) return;
        var name = safeName(d.name, ext);
        // ไฟล์งานของแอป (ext) เก็บเป็นไฟล์ล่าสุดด้วย — ไฟล์ส่งออกอื่น (pdf/png/svg) ไม่เก็บ
        if (ext && name.toLowerCase().slice(-ext.length) === ext) { remember(name, d.bytes); snapThumb(name, 0); curName = name; if (!o.multiDoc) holdDirty = false; if (o.autosave) savedDoc(name); }
        download(d.bytes, name, mimeOf(name));
        emit('saved', { name: name });
      } else if (d.type === prefix + ':dirty') {
        var was = appDirty;
        appDirty = !!d.dirty;
        dirty = appDirty || holdDirty;
        if (o.multiDoc && o.autosave && was && !appDirty) autosaveDropAll(prefix, held).catch(function () {}); // ทุกเอกสารบันทึก/ปิดแล้ว เว้นที่กู้มาและยังไม่บันทึก
        if (o.autosave) { if (dirty) autosaveStart(); else autosaveStop(); }
        emit('dirty', { dirty: dirty });
      } else if (d.type === prefix + ':tool') {
        emit('tool', { id: String(d.id || '') }); // แอปขอเปิดเครื่องมือของหน้า (pdf-pro-tools.js: ocr / speak)
      } else if (d.type === prefix + ':failed') {
        // d.error เป็นข้อความเทคนิคของแอป (เช่นไม่มี WebGL) — ไม่ลง log ทั้งก้อน เก็บแค่รหัส
        fail(C ? C.CraftError('unsupported', o.lib, '') : new Error('failed'), 'app-failed');
      }
    });
    G.addEventListener('beforeunload', function (e) {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '';
    });

    /* กู้งานอัตโนมัติ (o.autosave): ขณะมีการแก้ไขที่ยังไม่บันทึก ส่งออกสำเนาด้วยคำสั่ง export ลง IndexedDB ทุก AUTOSAVE_MS
       และทันทีที่แท็บถูกซ่อน/ปิด (iOS ฆ่าแท็บเบื้องหลังได้) · ไม่แตะไฟล์ที่ผู้ใช้เปิดจากเครื่อง ไม่เปลี่ยนสถานะ dirty ของแอป */
    function savedDoc(name) {
      if (!o.multiDoc) { autosaveStop(); autosaveDrop(prefix).catch(function () {}); return; }
      recentDelete(autosaveId(prefix) + '|' + name).catch(function () {});
      delete held[name];
      holdDirty = Object.keys(held).length > 0;
      // งานที่กู้มาแล้วบันทึกโดยไม่ได้แก้ต่อ: แอปไม่ส่ง dirty อีก จึงปิดสถานะเอง
      if (dirty && !appDirty && !holdDirty) { dirty = false; autosaveStop(); autosaveDropAll(prefix).catch(function () {}); emit('dirty', { dirty: false }); }
    }
    function autosaveNow() {
      if (!o.autosave || !dirty || asBusy || !ready) return Promise.resolve();
      asBusy = true;
      return exportBytes().then(function (f) {
        if (o.multiDoc) return f.dirty === false ? null : autosavePut(prefix, f.name, f.bytes, f.title || f.name).then(function (ok) { if (ok) emit('autosaved', { name: f.name }); });
        return autosavePut(prefix, curName || f.name, f.bytes).then(function (ok) { if (ok) emit('autosaved', { name: curName || f.name }); });
      }).catch(function () {}).then(function () { asBusy = false; });
    }
    function autosaveStart() { if (!asTimer) asTimer = setInterval(autosaveNow, AUTOSAVE_MS); }
    function autosaveStop() { if (asTimer) { clearInterval(asTimer); asTimer = 0; } }
    if (o.autosave) {
      document.addEventListener('visibilitychange', function () { if (document.hidden) autosaveNow(); });
      G.addEventListener('pagehide', autosaveNow);
    }

    /* multiDoc: เอกสารใหม่ขึ้นมาบังเอกสารที่แก้ค้าง → เก็บสำเนาของเอกสารนั้นก่อน (รอบเก็บปกติเก็บเฉพาะเอกสารที่เปิดอยู่) */
    function send(f) {
      if (o.multiDoc && appDirty) autosaveNow().then(function () { sendNow(f); });
      else sendNow(f);
    }
    function sendNow(f) {
      curName = f.name;
      if (o.autosave && !o.multiDoc && !f.restore) { autosaveStop(); autosaveDrop(prefix).catch(function () {}); }
      // กู้งานแล้ว: สำเนายังเก็บอยู่จนกว่าจะบันทึกจริง และถือว่ายังไม่บันทึก (เตือนก่อนปิดหน้า)
      if (f.restore) { if (o.multiDoc) { held[f.name] = 1; autosavePut(prefix, f.name, f.bytes.slice(0), f.name, f.row).catch(function () {}); } holdDirty = true; dirty = true; emit('dirty', { dirty: true }); autosaveStart(); }
      else { if (!o.multiDoc) holdDirty = false; if (!f.fresh) remember(f.name, f.bytes); }
      if (!f.fresh) snapThumb(f.name, 1500);
      post({ type: prefix + ':open', name: f.name, bytes: f.bytes }, [f.bytes]);
      try { frame.focus(); } catch (e) {}
    }

    /* ส่งออกแบบที่เปิดอยู่เป็นไบต์ด้วยคำสั่ง export ของแอป (craft-web-api) — ไม่ดาวน์โหลด ไม่เปลี่ยนชื่อ/สถานะ dirty ของเอกสารในแอป
       → {name, bytes: ArrayBuffer} · reject .code = 'unavailable' (แอปยังไม่พร้อม) | 'empty' (ไม่มีแบบเปิดอยู่) | 'failed' */
    function exportBytes() {
      var a = ready && appApi();
      var fail = function (code) { var e = new Error('export:' + code); e.code = code; return e; };
      if (!a || !ext) return Promise.reject(fail('unavailable'));
      var xc = o.exportCmd; // Table: ['file.saveBytes','format'] (ไม่ใส่ = คำสั่ง export ของ craft-web-api)
      var xa = {}; xa[xc ? xc[1] : 'format'] = ext.slice(1);
      return Promise.resolve(a.execute(xc ? xc[0] : 'export', xa)).then(function (r) {
        if (r && typeof r.base64 === 'string' && typeof r.data !== 'string') r = { data: r.base64 };
        if (!r || typeof r.data !== 'string') throw fail('failed');
        var bin = G.atob(r.data), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return Promise.resolve(typeof a.docInspect === 'function' ? a.docInspect().catch(function () { return null; }) : null).then(function (d) {
          var title = String((d && d.title) || '').replace(/\.[A-Za-z0-9]{1,8}$/, '');
          return { name: safeName(title, '') + ext, bytes: bytes.buffer, title: String((d && d.title) || ''), dirty: d ? d.dirty : undefined };
        });
      }, function (e) {
        throw fail(/no drawing|not available/i.test(String(e && e.message || e)) ? 'empty' : 'failed');
      });
    }

    /* ส่งออก PDF ด้วยคำสั่ง o.pdfCmd ของแอป (คืน {base64, pages}) แล้วดาวน์โหลด — ไม่ผ่านกล่องพิมพ์ของเบราว์เซอร์
       → {name, pages} · reject .code = 'unavailable' | 'failed' */
    function exportPdf() {
      var a = ready && appApi();
      var fail = function (code) { var e = new Error('pdf:' + code); e.code = code; return e; };
      if (!a || !o.pdfCmd) return Promise.reject(fail('unavailable'));
      return Promise.resolve(a.execute(o.pdfCmd, {})).then(function (r) {
        if (!r || typeof r.base64 !== 'string') throw fail('failed');
        var bin = G.atob(r.base64), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return Promise.resolve(typeof a.docInspect === 'function' ? a.docInspect().catch(function () { return null; }) : null).then(function (d) {
          var title = String((d && d.title) || curName || '').replace(/\.[A-Za-z0-9]{1,8}$/, '');
          var name = safeName(title, '') + '.pdf';
          download(bytes, name, 'application/pdf');
          emit('saved', { name: name });
          return { name: name, pages: r.pages || 0 };
        });
      }, function () { throw fail('failed'); });
    }

    /* คำสั่งของแอปจากเครื่องมือของหน้า (word-pro-tools: document.text, document.selection, edit.paste {text}) ผ่าน craft-web-api
       → ผลของคำสั่ง · reject .code = 'unavailable' (ยังไม่พร้อม) | 'failed' | 'timeout' */
    /* แท็บที่ถูกซ่อน = เบราว์เซอร์หยุด requestAnimationFrame แอปไม่รันคำสั่ง → รอให้กลับมาเห็นก่อนส่ง
       (ส่งเลย = หมดเวลา แล้วแอปรันทีหลัง: ผู้ใช้กดซ้ำได้ข้อความซ้ำ) */
    function whenVisible() {
      if (!document.hidden) return Promise.resolve();
      return new Promise(function (resolve) {
        document.addEventListener('visibilitychange', function f() {
          if (document.hidden) return;
          document.removeEventListener('visibilitychange', f); resolve();
        });
      });
    }
    function hostCommand(id, text, ms) {
      var err = function (code) { var e = new Error('command'); e.code = code; return e; };
      if (!ready || !appApi()) return Promise.reject(err('unavailable'));
      return whenVisible().then(function () { return new Promise(function (resolve, reject) {
        setTimeout(function () { reject(err('timeout')); }, ms || 15000);
        var params = text == null ? {} : typeof text === 'object' ? text : { text: String(text) }; // object = พารามิเตอร์ของคำสั่งทั้งก้อน
        Promise.resolve(appApi().execute(id, params)).then(resolve, function (e) { var f = err('failed'); f.reason = String((e && e.message) || e || ''); reject(f); });
      }); });
    }

    /* iframe ว่าง (craft-frame.html) — ตั้ง src ตอนเริ่มเท่านั้น (มือถือ/หน้าที่ยังไม่กดเปิดต่อไม่โหลดอะไร) */
    function loadFrame() {
      if (!frameReady) {
        frameReady = new Promise(function (resolve) { frameLoaded = resolve; });
        /* fonts:true = แอปที่ไม่ฝังฟอนต์ไทย (Table) ดึงจากโฟลเดอร์ของไลบรารีเอง: ?fonts=/<dir ใน manifest>/ */
        var fontDir = o.fonts ? C.manifest().then(function (m) { var L = libOf(m, o.lib); return L && L.dir ? '/' + String(L.dir).replace(/^\/+|\/+$/g, '') + '/' : ''; }, function () { return ''; }) : Promise.resolve('');
        Promise.all([gpuBroken(), fontDir]).then(function (r) {
          frame.src = FRAME + '?id=' + encodeURIComponent(prefix) + '&host=parent' + (o.canvas ? '&canvas=' + encodeURIComponent(o.canvas) : '') + (r[0] ? '&webgl' : '') + (r[1] ? '&fonts=' + encodeURIComponent(r[1]).replace(/%2F/g, '/') : '');
        });
      }
      return frameReady;
    }

    function start() {
      if (started || state === 'loading') return;
      if (!C) { fail(new Error('craft-loader'), 'loader'); return; }
      if (typeof WebAssembly !== 'object') { fail(C.CraftError('unsupported', o.lib, o.wasm, 'WebAssembly'), 'unsupported'); return; }
      set('loading', { got: 0, total: 0 });
      Promise.all([
        C.fetchFile(o.lib, o.glue),
        loadWasm(o.lib, o.wasm, function (got, total) { if (!started) emit('progress', { got: got, total: total }); }),
        loadFrame()
      ]).then(function (r) {
        started = true;
        set('starting');
        var lang = webLang();
        post({ type: 'craft:boot', glue: r[0], wasm: r[1], theme: isDark() ? 'Dark' : 'Light', lang: lang, prefs: o.prefs !== false, touch: o.touch || false }, [r[0], r[1]]);
      }).catch(function (err) { fail(err, 'load'); });
    }

    /* เปิดไฟล์ของผู้ใช้ (File จาก input/ลากวาง) — ยังไม่พร้อม = เข้าคิวรอ ready */
    function open(file) {
      if (!file) return Promise.resolve();
      return file.arrayBuffer().then(function (bytes) { openBytes(file.name, bytes); });
    }
    /* opt.fresh = เอกสารที่หน้าเว็บสร้างให้ (แม่แบบ/งานเดิม) ไม่ใช่ไฟล์ของผู้ใช้ → ไม่ลงไฟล์ล่าสุดจนกว่าจะบันทึก */
    /* เปิดจากไบต์ (ไฟล์ล่าสุด) — ส่งสำเนา เพราะ postMessage โอน ArrayBuffer ไปแล้วใช้ซ้ำไม่ได้ */
    function openBytes(name, bytes, opt) {
      var f = { name: String(name || '').slice(0, MAX_NAME) || 'document', bytes: bytes.slice(0), restore: !!(opt && opt.restore), row: opt && opt.row, fresh: !!(opt && opt.fresh) };
      if (ready) send(f); else { queue.push(f); start(); }
    }

    return {
      start: start,
      open: open,
      openBytes: openBytes,
      recent: function () { return o.recent ? recentList(prefix) : Promise.resolve([]); },
      forget: function (id) { return recentDelete(id).then(function () { emit('recent', {}); }); },
      hasQueue: function () { return queue.length > 0; },
      exportBytes: exportBytes,
      exportPdf: exportPdf,
      command: hostCommand,
      remember: remember,
      autosaved: function () { return o.autosave ? autosaveGet(prefix) : Promise.resolve(null); },
      autosavedRows: function () { return !o.autosave ? Promise.resolve([]) : o.multiDoc ? autosaveAll(prefix) : autosaveGet(prefix).then(function (r) { return r ? [r] : []; }); },
      autosaveDrop: function () { return o.multiDoc ? autosaveDropAll(prefix) : autosaveDrop(prefix); },
      autosaveNow: autosaveNow,
      state: function () { return state; },
      isDirty: function () { return dirty; },
      isReady: function () { return ready; }
    };
  }

  /* ไฟล์ wasm รุ่นนี้อยู่ในแคชของ sw.js แล้วครบทุกส่วน (tanot-craft-v1) */
  function cachedOf(lib) {
    if (!G.caches || !G.TanotCraft) return Promise.resolve(false);
    return G.TanotCraft.manifest().then(function (m) {
      var L = libOf(m, lib), parts = (L && L.wasm && L.wasm.parts) || [];
      return G.caches.open('tanot-craft-v1').then(function (c) {
        return Promise.all(parts.map(function (f) { return c.match(new URL(L.dir + '/' + f, G.location.href).href); }));
      }).then(function (hit) { return hit.length > 0 && hit.every(Boolean); });
    }).catch(function () { return false; });
  }

  /* ขนาดดาวน์โหลดของแอปจาก manifest (ไบต์ดิบของ glue + wasm · packed = หลังบีบอัดที่เครือข่ายส่งจริง) — สำหรับป้ายบนหน้า */
  function sizeOf(lib, files, packed) {
    var C = G.TanotCraft;
    if (!C) return Promise.resolve(0);
    return C.manifest().then(function (m) {
      var L = libOf(m, lib), W = L && L.wasm;
      var n = 0;
      (files || []).forEach(function (f) {
        if (W && W.parts && W.parts.length && /\.wasm$/.test(f)) n += (packed && W.brotli) || W.bytes || 0;
        else if (L && L.files && L.files[f]) n += (packed && L.files[f].brotli) || L.files[f].bytes || 0;
      });
      return n;
    }, function () { return 0; });
  }

  /* ── ส่วน DOM ของหน้าแม่แบบ (id ขึ้นต้น cra — ดู pdf-pro.html) ──
     cfg = {lib, glue, wasm, prefix, ext, mime, …ตัวเลือกของ create} · หน้าให้แค่ config + ข้อความชื่อหน้าใน dictionary ของตัวเอง
     ส่วนที่มีเฉพาะบางหน้า (ไม่มี element = ข้าม): #craSimple (ลิงก์หน้าแบบง่ายบนมือถือ), #craGateHint (หมุนจอ),
     #craRecentBtn + <dialog #craRecent> (ไฟล์ล่าสุด), #craFull (เต็มจอ: Fullscreen API บน .cra-stage — ไม่รองรับ = ซ่อนปุ่ม, Esc ออก) */
  var TXT = {
    th: {
      ready: 'พร้อมใช้', starting: 'กำลังเปิดโปรแกรม…', saved: 'ดาวน์โหลด {name} แล้ว', unsaved: 'มีการแก้ไขที่ยังไม่ได้บันทึก', unsavedShort: 'ยังไม่บันทึก',
      mb: '{got} / {total} MB', gate: 'เหมาะกับคอมพิวเตอร์ · ดาวน์โหลด {mb} MB', gateNoSize: 'เหมาะกับคอมพิวเตอร์', gateTouch: 'ดาวน์โหลดครั้งแรกประมาณ {mb} MB',
      reload: 'โหลดหน้าใหม่', retry: 'ลองใหม่', go: 'เปิดต่อ', loading: 'กำลังโหลดโปรแกรม',
      goFull: 'เปิดโปรแกรมเต็มต่อ ({mb} MB)', rotate: 'หมุนจอเป็นแนวนอนจะใช้ง่ายกว่า',
      full: 'เต็มจอ', fullExit: 'ออกจากเต็มจอ',
      recent: 'ล่าสุด', recentEmpty: 'ยังไม่มีไฟล์', open: 'เปิด', del: 'ลบ {name} ออกจากรายการ', close: 'ปิด',
      xferEmpty: 'ยังไม่มีแบบให้ส่ง', xferBig: 'แบบใหญ่เกิน {mb} MB ส่งข้ามหน้าไม่ได้ — บันทึกเป็นไฟล์แล้วเปิดเอง',
      xferFail: 'ส่งแบบไม่สำเร็จ — ลองใหม่อีกครั้ง', pdfFail: 'ส่งออก PDF ไม่สำเร็จ — ลองใหม่อีกครั้ง'
    },
    en: {
      ready: 'Ready', starting: 'Starting…', saved: 'Downloaded {name}', unsaved: 'Unsaved changes', unsavedShort: 'Unsaved',
      mb: '{got} / {total} MB', gate: 'Best on a computer · {mb} MB download', gateNoSize: 'Best on a computer', gateTouch: 'About {mb} MB to download the first time',
      reload: 'Reload page', retry: 'Try again', go: 'Open anyway', loading: 'Loading the app',
      goFull: 'Open the full app ({mb} MB)', rotate: 'Turn the screen sideways for more room',
      full: 'Full screen', fullExit: 'Exit full screen',
      recent: 'Recent', recentEmpty: 'No files yet', open: 'Open', del: 'Remove {name} from the list', close: 'Close',
      xferEmpty: 'Nothing to send yet', xferBig: 'The drawing is over {mb} MB, too big to hand over. Save it as a file and open it there',
      xferFail: "Couldn't send the drawing. Try again", pdfFail: "Couldn't export the PDF. Try again"
    }
  };

  function page(cfg) {
    var I = G.OME_I18N, L = G.OME_LANG;
    var T = I && I.scope ? I.scope('craftapp', TXT) : function (k, v) {
      return String(TXT.th[k] || '').replace(/\{(\w+)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; });
    };
    var $ = function (id) { return document.getElementById(id); };
    var over = $('craOver'), load = $('craLoad'), gate = $('craGate'), errBox = $('craErr');
    var status = $('craStatus'), openBtn = $('craOpen'), input = $('craFile');
    var lastErr = null, reloadNeeded = false, total = 0, shown = 'idle';
    function mb(n) { return (n / 1048576).toFixed(1); }
    function live(el, fn) { if (I && I.live) I.live(el, fn); else el.textContent = fn ? fn() : ''; }
    function show(which) {
      shown = which;
      over.hidden = which === 'none';
      load.hidden = which !== 'load';
      gate.hidden = which !== 'gate';
      errBox.hidden = which !== 'err';
    }

    var recentDlg = $('craRecent'), recentBtn = $('craRecentBtn'), recentShown = false, opened = false;
    var app = create({
      lib: cfg.lib, glue: cfg.glue, wasm: cfg.wasm, prefix: cfg.prefix, ext: cfg.ext, mime: cfg.mime,
      canvas: cfg.canvas, fonts: cfg.fonts, exportCmd: cfg.exportCmd, pdfCmd: cfg.pdfCmd, autosave: !!(cfg.autosave && $('craRestore')), multiDoc: cfg.multiDoc, prefs: cfg.prefs, touch: cfg.touch, liveTheme: cfg.liveTheme, liveLang: cfg.liveLang, themeCmd: cfg.themeCmd, langCmd: cfg.langCmd, narrowRibbon: cfg.narrowRibbon, narrowUi: cfg.narrowUi, mimes: cfg.mimes, recent: !!(cfg.recent && recentDlg),
      frame: $('craFrame'),
      onState: function (s, info) {
        if (s === 'recent') { if (recentDlg && recentDlg.open) drawRecent(); return; }
        if (s === 'tool') { if (cfg.onTool) cfg.onTool(info.id); return; }
        if (s === 'loading' || s === 'progress') {
          show('load');
          var got = info.got || 0, tot = info.total || total;
          var pct = tot ? Math.min(100, Math.round(got / tot * 100)) : 0;
          var meter = $('craLoadMeter');
          meter.firstElementChild.style.width = pct + '%';
          meter.setAttribute('aria-valuenow', String(pct));
          live($('craLoadVal'), function () { return tot ? T('mb', { got: mb(got), total: mb(tot) }) : ''; });
          live(status, null); status.textContent = '';
        } else if (s === 'starting') {
          show('none');
          live(status, function () { return T('starting'); });
        } else if (s === 'ready') {
          show('none');
          openBtn.disabled = false;
          document.querySelectorAll('[data-cra-ready]').forEach(function (b) { b.disabled = false; }); // ปุ่มเฉพาะหน้าที่ใช้ได้เมื่อแอปพร้อม
          if (recentBtn && recentDlg) { recentBtn.hidden = false; recentBtn.disabled = false; }
          if (sendBtn) sendBtn.hidden = false;
          if (pdfBtn) { pdfBtn.hidden = false; pdfBtn.disabled = false; }
          if (fullBtn && (canFs || soft)) fullBtn.hidden = false; // ปุ่มเต็มจอแสดงเมื่อแอปพร้อม (ก่อนนั้นไม่มีอะไรให้ขยาย)
          live(status, function () { return T('ready'); });
          if (cfg.onReady) { try { cfg.onReady(app); } catch (e) {} } // หน้าที่มีเครื่องมือเสริมนอกแอป (word-pro-tools.js)
          var incoming = xferIn;
          var asked = askRestore();
          if (incoming) takeIn(); // เอาของที่ส่งมาตอนแอปพร้อมเท่านั้น (มือถือ: หลังกดเปิดต่อ) ไม่ให้ openBytes ไปสั่งโหลด wasm เอง
          // หน้าเริ่ม: มีไฟล์ล่าสุดและยังไม่ได้เปิดไฟล์ใด = แสดงรายการครั้งเดียว
          if (recentDlg && !incoming && !opened && !app.hasQueue() && !recentShown) {
            asked.then(function (found) { return found ? [] : app.recent(); }).then(function (l) { if (l.length && !opened && !recentShown) openRecent(); }, function () {});
          }
        } else if (s === 'dirty') {
          live(status, function () { return info.dirty ? T(cfg.touch && mq('(max-width: 700px)') ? 'unsavedShort' : 'unsaved') : T('ready'); });
        } else if (s === 'saved') {
          live(status, function () { return T('saved', { name: info.name }); });
        } else if (s === 'error') {
          lastErr = info.err;
          reloadNeeded = !!info.reload;
          show('err');
          live($('craErrText'), function () { return G.TanotCraft ? G.TanotCraft.message(lastErr) : String(lastErr); });
          live($('craRetry').lastElementChild, function () { return reloadNeeded ? T('reload') : T('retry'); });
          live(status, null); status.textContent = '';
        }
      }
    });

    function openFile(f) { opened = true; return app.open(f); }
    openBtn.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (f) openFile(f);
    });
    // ลากไฟล์มาวางบนหน้า (นอก iframe — ในแอปเองแอปรับไฟล์ที่วางได้อยู่แล้ว)
    document.addEventListener('dragover', function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1) e.preventDefault();
    });
    document.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault();
      if (recentDlg && recentDlg.open) recentDlg.close();
      openFile(f);
    });

    /* ไฟล์ล่าสุด: <dialog class="dialog"> รายการ (ภาพย่อ ชื่อ วันที่) + เปิด/ลบ */
    function fmtDate(ms) {
      try { return I && I.date ? I.date(new Date(ms), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : new Date(ms).toLocaleString(); } catch (e) { return ''; }
    }
    function drawRecent() {
      var list = $('craRecentList');
      app.recent().then(function (rows) {
        list.textContent = '';
        $('craRecentEmpty').hidden = rows.length > 0;
        rows.forEach(function (r) {
          var li = document.createElement('li');
          li.className = 'list-row cra-rec';
          var th = document.createElement(r.thumb ? 'img' : 'span');
          th.className = 'cra-thumb';
          if (r.thumb && /^data:image\/jpeg;base64,/.test(r.thumb)) { th.src = r.thumb; th.alt = ''; }
          var body = document.createElement('span');
          body.className = 'cra-rec-body';
          var nm = document.createElement('span'); nm.className = 'cra-rec-name'; nm.textContent = r.name; nm.setAttribute('data-i18n-skip', '');
          var dt = document.createElement('span'); dt.className = 'cra-rec-meta'; dt.textContent = fmtDate(r.at) + ' · ' + (r.size / 1048576).toFixed(1) + ' MB';
          body.appendChild(nm); body.appendChild(dt);
          var go = document.createElement('button');
          go.type = 'button'; go.className = 'btn sm'; go.textContent = T('open');
          go.addEventListener('click', function () { opened = true; recentDlg.close(); app.openBytes(r.name, r.bytes); });
          var del = document.createElement('button');
          del.type = 'button'; del.className = 'btn sm ghost icon';
          del.setAttribute('aria-label', T('del', { name: r.name }));
          del.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-trash-2"/></svg>';
          del.addEventListener('click', function () { app.forget(r.id); });
          li.appendChild(th); li.appendChild(body); li.appendChild(go); li.appendChild(del);
          list.appendChild(li);
        });
      }, function () { list.textContent = ''; $('craRecentEmpty').hidden = false; });
    }
    function openRecent() {
      recentShown = true;
      drawRecent();
      if (!recentDlg.open) recentDlg.showModal();
    }
    if (recentDlg && recentBtn) {
      recentBtn.addEventListener('click', openRecent);
      $('craRecentClose').addEventListener('click', function () { recentDlg.close(); });
      recentDlg.addEventListener('click', function (e) { if (e.target === recentDlg) recentDlg.close(); });
      if (L && L.onChange) L.onChange(function () { if (recentDlg.open) drawRecent(); });
    }
    /* กู้งานอัตโนมัติ: เจอสำเนาที่ยังไม่ได้บันทึกตอนแอปพร้อม = ถามกู้คืน/ทิ้ง (ไม่เปิดเองเงียบๆ) */
    var restoreDlg = $('craRestore'), restoreChecked = false;
    function askRestore() {
      if (!restoreDlg || restoreChecked) return Promise.resolve(false);
      restoreChecked = true;
      return app.autosavedRows().then(function (rows) {
        if (!rows.length || opened || app.hasQueue()) return false;
        var size = rows.reduce(function (n, r) { return n + r.size; }, 0);
        $('craRestoreName').textContent = rows.map(function (r) { return r.name; }).join(', ');
        live($('craRestoreMeta'), function () { return fmtDate(rows[0].at) + ' · ' + (size / 1048576).toFixed(1) + ' MB'; });
        $('craRestoreYes').onclick = function () { opened = true; restoreDlg.close(); rows.forEach(function (r) { app.openBytes(r.name, r.bytes, { restore: true, row: r.id }); }); };
        $('craRestoreNo').onclick = function () { restoreDlg.close(); app.autosaveDrop(); };
        if (!restoreDlg.open) restoreDlg.showModal();
        return true;
      }, function () { return false; });
    }
    $('craGo').addEventListener('click', function () { app.start(); });
    $('craRetry').addEventListener('click', function () {
      if (reloadNeeded) { location.reload(); return; }
      app.start();
    });
    if (L && L.onChange) G.OME_PAGE_LIVE_LANG = true;

    // เต็มจอ: ขยาย .cra-stage (iframe ของแอป) ทั้งจอ — ไม่มีแถบเมนูของเว็บ
    var fullBtn = $('craFull'), stage = document.querySelector('.cra-stage');
    var fsEl = function () { return document.fullscreenElement || document.webkitFullscreenElement || null; };
    var canFs = !!(stage && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
    var rootEl = document.documentElement;
    var soft = !!(stage && cfg.touch && !canFs); // iPhone: ไม่มี Fullscreen API ให้หน้าเว็บ → ซ่อนแถบเมนูเว็บแทน
    function drawFull() {
      if (!fullBtn) return;
      var on = soft ? rootEl.classList.contains('cra-max') : fsEl() === stage;
      fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      fullBtn.querySelector('use').setAttribute('href', 'icons.svg#i-' + (on ? 'minimize-2' : 'maximize-2'));
      live(fullBtn.querySelector('span'), function () { return on ? T('fullExit') : T('full'); });
    }
    if (fullBtn && (canFs || soft)) {
      drawFull();
      fullBtn.addEventListener('click', function () {
        if (soft) { rootEl.classList.toggle('cra-max'); drawFull(); return; }
        if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
        var rq = stage.requestFullscreen || stage.webkitRequestFullscreen;
        Promise.resolve(rq.call(stage)).then(function () { try { $('craFrame').focus(); } catch (e) {} }, function () {});
      });
      document.addEventListener('fullscreenchange', drawFull);
      document.addEventListener('webkitfullscreenchange', drawFull);
    }

    // แป้นพิมพ์บนจอ: iOS ไม่ย่อหน้าให้ (แป้นทับครึ่งล่าง) → ย่อ body เท่าส่วนที่มองเห็น แอปวาดใหม่ให้เคอร์เซอร์อยู่ในจอ
    var vv = G.visualViewport;
    if (cfg.touch && vv) {
      var fit = function () {
        var kb = vv.scale < 1.05 && G.innerHeight - vv.height > 120;
        document.body.style.height = kb ? Math.round(vv.height) + 'px' : '';
        rootEl.classList.toggle('cra-kb', kb);
        if (kb) G.scrollTo(0, 0);
      };
      vv.addEventListener('resize', fit);
    }

    // ส่งไฟล์ข้ามหน้าในเครื่อง (craft-xfer.js): ปุ่ม #craSend ส่งแบบที่เปิดอยู่ไปหน้า cfg.xfer.href · เปิดหน้านี้ด้วย ?from=… = รับของที่ส่งมา
    var pdfBtn = cfg.pdfCmd ? $('craPdf') : null;
    if (pdfBtn) pdfBtn.addEventListener('click', function () {
      pdfBtn.disabled = true;
      app.exportPdf().catch(function () { if (G.tanotToast) G.tanotToast(T('pdfFail'), 'err'); }).then(function () { pdfBtn.disabled = false; });
    });
    var X = cfg.xfer && G.TanotCraftXfer;
    var sendBtn = X ? $('craSend') : null;
    var xferIn = false;
    try { xferIn = !!(X && cfg.xfer.from && new URLSearchParams(G.location.search).get('from') === cfg.xfer.from); } catch (e) {}
    function takeIn() {
      xferIn = false;
      try { var u = new URL(G.location.href); u.searchParams.delete('from'); G.history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) {}
      X.take().then(function (f) { if (f) { opened = true; app.openBytes(f.name, f.bytes); } }, function () {});
    }
    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        sendBtn.disabled = true;
        app.exportBytes().then(function (f) {
          app.remember(f.name, f.bytes); // เก็บเข้าไฟล์ล่าสุดด้วย — กลับมาหน้านี้แล้วยังได้แบบเดิม
          return X.put(f.name, f.bytes).then(function () {
            G.location.href = cfg.xfer.href;
            setTimeout(function () { sendBtn.disabled = false; }, 1500); // ผู้ใช้กด "อยู่ต่อ" ตอนเตือนก่อนออกจากหน้า = ยังส่งซ้ำได้
          });
        }).catch(function (e) {
          sendBtn.disabled = false;
          var c = e && e.code;
          if (G.tanotToast) G.tanotToast(T(c === 'empty' ? 'xferEmpty' : c === 'size' ? 'xferBig' : 'xferFail', { mb: Math.round(X.MAX_BYTES / 1048576) }), 'err');
        });
      });
    }

    // ขนาดจอ: ≤ phoneMax (700) = ไม่โหลดเอง (+ ลิงก์หน้าแบบง่ายถ้ามี) · ≤ tabletMax = บอก MB + กดเปิดต่อ (+ แนะนำหมุนจอถ้าแนวตั้ง)
    var phone = cfg.phoneMax ? mq('(max-width: ' + cfg.phoneMax + 'px)') : isSmallScreen();
    var tablet = !phone && cfg.tabletMax && mq('(max-width: ' + cfg.tabletMax + 'px)');
    function mq(q) { try { return G.matchMedia(q).matches; } catch (e) { return false; } }
    var simple = $('craSimple'), hint = $('craGateHint');
    function gateText() {
      live($('craGateText'), function () { return cfg.touch ? (simple && phone ? '' : total ? T('gateTouch', { mb: Math.ceil(total / 1048576) }) : '') : total ? T('gate', { mb: mb(total) }) : T('gateNoSize'); });
      // มีลิงก์หน้าแบบง่าย = ปุ่มเปิดต่อบอกขนาดในตัว
      if (simple) live($('craGo'), function () { return phone && total ? T('goFull', { mb: mb(total) }) : T('go'); });
    }
    sizeOf(cfg.lib, [cfg.glue, cfg.wasm], cfg.touch).then(function (n) {
      total = n;
      if (shown === 'gate') gateText();
    });
    if (phone || tablet) {
      if (cfg.touch) cachedOf(cfg.lib).then(function (hit) { if (hit && shown === 'gate') app.start(); });
      show('gate');
      if (simple && phone) simple.hidden = false;
      else $('craGo').classList.add('primary');
      if (hint && !cfg.touch && tablet && mq('(orientation: portrait)')) { hint.hidden = false; live(hint, function () { return T('rotate'); }); }
      gateText();
    } else {
      app.start();
    }
    G.__craftApp = app; // ให้เทสต์/ตัวตรวจอ่านสถานะ
    return app;
  }

  return { create: create, page: page, safeName: safeName, isSmallScreen: isSmallScreen, sizeOf: sizeOf };
});
