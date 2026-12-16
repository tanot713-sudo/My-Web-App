/* ══════════════════════════════════════════════════════════════════
   sem-index.js — runtime ของ "ค้นตามความหมาย" (window.TanotSem) · palette.js โหลดตอนเปิดค้นหาครั้งแรกบน pages.dev เท่านั้น
   ตรรกะทั้งหมดอยู่ใน sem-calc.js (SemCalc) — ไฟล์นี้มีแค่ IndexedDB + เรียก AiClient.embed

   ที่เก็บ: IndexedDB tanot-sem / store vec (keyPath id) = { id '<doc>#<i>', docId, h (แฮชข้อความ+รุ่น), v (Float32Array หน่วย) }
     เป็นแคชที่สร้างใหม่ได้ → ไม่ลงทะเบียนใน data-registry.js ตั้งใจ (ไม่ซิงก์ ไม่เข้าสำรอง/ย้าย; tanot-data ไม่แตะ DB ที่ไม่อยู่ใน registry)
   ส่งขึ้น /api/ai/embed เฉพาะชิ้นที่แฮชเปลี่ยน (ครั้งละ ≤ 32 ชิ้น, ≤ SYNC_CAP ชิ้นต่อรอบ) + ข้อความค้น 1 ครั้งต่อคำค้น
   ไม่มีคลาวด์/โควตาหมด/ผิดพลาด = enabled() เป็น false หรือผลว่าง — ผู้เรียกถอยไปค้นตรงคำเงียบๆ
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.TanotSem) return;

  var C = window.SemCalc;
  var DB = 'tanot-sem', STORE = 'vec', SYNC_CAP = 192;
  var dbp = null, mem = null, inflight = null, off = false, qcache = {};

  function enabled() {
    return !!(C && !off && window.AiClient && window.AiClient.available && window.AiClient.available() && window.indexedDB);
  }
  function open() {
    if (!dbp) {
      dbp = new Promise(function (resolve, reject) {
        var rq = indexedDB.open(DB, 1);
        rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE, { keyPath: 'id' }); };
        rq.onsuccess = function () { resolve(rq.result); };
        rq.onerror = function () { dbp = null; reject(rq.error); };
      });
    }
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode), st = t.objectStore(STORE), res = fn(st);
        t.oncomplete = function () { resolve(res && res.result !== undefined ? res.result : res); };
        t.onerror = t.onabort = function () { reject(t.error); };
      });
    });
  }
  function all() { return tx('readonly', function (st) { return st.getAll(); }); }

  /* ข้อผิดพลาดที่ไม่ควรลองอีกในหน้านี้ (โควตา/ไม่ได้ล็อกอิน/ไม่มี AI) */
  function fatal(err) { return !!err && /^(quota|auth|unavailable|pin_)/.test(String(err.code || '')); }

  /* sync(docs) → ทำเวกเตอร์ให้ชิ้นที่ขาด/เปลี่ยน แล้วลบชิ้นที่ไม่มีในข้อมูลแล้ว · เรียกซ้อน = ใช้งานเดิม */
  function sync(documents) {
    if (!enabled()) return Promise.resolve(false);
    if (inflight) return inflight;
    var wanted = C.pieces(documents);
    inflight = all().then(function (rows) {
      var have = {};
      rows.forEach(function (r) { have[r.id] = r.h; });
      var p = C.plan(wanted, have), todo = p.need.slice(0, SYNC_CAP);
      var done = Promise.resolve();
      C.batches(todo).forEach(function (b) {
        done = done.then(function () {
          return window.AiClient.embed(b.map(function (x) { return x.text; })).then(function (res) {
            var vecs = res && res.vectors, puts = [];
            b.forEach(function (x, i) { var v = C.unit(vecs && vecs[i]); if (v) puts.push({ id: x.id, docId: x.docId, h: x.h, v: v }); });
            return tx('readwrite', function (st) { puts.forEach(function (r) { st.put(r); }); });
          });
        });
      });
      return done.then(function () {
        return p.drop.length ? tx('readwrite', function (st) { p.drop.forEach(function (id) { st.delete(id); }); }) : null;
      }).then(function () { mem = null; return true; });
    }).catch(function (err) { if (fatal(err)) off = true; return false; })
      .then(function (ok) { inflight = null; return ok; });
    return inflight;
  }

  /* search(query, docs) → รายการเอกสาร (จาก docs) เรียงตามความใกล้ — [] เมื่อใช้ไม่ได้/ล้ม */
  function search(query, documents, opts) {
    if (!enabled() || !C.validQuery(query)) return Promise.resolve([]);
    var q = C.str(query, 200), byDoc = {};
    documents.forEach(function (d) { byDoc[d.id] = d; });
    var qv = qcache[q] ? Promise.resolve(qcache[q]) : window.AiClient.embed(q).then(function (r) {
      var v = r && r.vectors && C.unit(r.vectors[0]);
      if (v) { var ks = Object.keys(qcache); if (ks.length > 20) delete qcache[ks[0]]; qcache[q] = v; }
      return v;
    });
    // กำลัง sync อยู่ = รอให้เสร็จก่อนอ่าน (ไม่งั้นอ่านได้ชุดว่างแล้วจำไว้)
    var rows = (inflight || Promise.resolve()).then(function () { return mem || all().then(function (r) { mem = r; return r; }); });
    return Promise.all([qv, rows]).then(function (x) {
      if (!x[0]) return [];
      var entries = x[1].filter(function (e) { return byDoc[e.docId]; });
      return C.extra([], C.rank(x[0], entries, opts), byDoc);
    }).catch(function (err) { if (fatal(err)) off = true; return []; });
  }

  window.TanotSem = { enabled: enabled, sync: sync, search: search, _reset: function () { mem = null; qcache = {}; off = false; } };
})();
