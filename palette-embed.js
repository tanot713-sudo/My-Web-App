/* ══════════════════════════════════════════════════════════════════
   palette-embed.js — ค้นตามความหมายด้วย /api/ai/embed (bge-m3) + แคชเวกเตอร์ใน IndexedDB ของเครื่อง
   โหลดเมื่อผู้ใช้สลับเข้าโหมด "ค้นความหมาย" ใน palette.js (ROADMAP แถว 17)
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.TanotSemantic) return;

  var DB_NAME = 'tanot-embed-cache';
  var STORE = 'vecs';
  var DB_VER = 1;
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    if (!window.indexedDB) return Promise.resolve(null);
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }

  function readAllVecs(db) {
    if (!db) return Promise.resolve({});
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE, 'readonly');
        var req = tx.objectStore(STORE).getAll();
        req.onsuccess = function () {
          var map = {};
          (req.result || []).forEach(function (r) { if (r && r.id) map[r.id] = r; });
          resolve(map);
        };
        req.onerror = function () { resolve({}); };
      } catch (e) { resolve({}); }
    });
  }

  function putVecs(db, rows) {
    if (!db || !rows.length) return Promise.resolve();
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE, 'readwrite');
        var st = tx.objectStore(STORE);
        rows.forEach(function (r) { st.put(r); });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (e) { resolve(); }
    });
  }

  function search(opts) {
    var C = window.PaletteCalc, AI = window.AiClient;
    if (!C || !AI || !AI.available()) return Promise.reject(new Error('unavailable'));
    var q = String(opts && opts.query || '').trim();
    if (!q) return Promise.resolve({ items: [], embedded: 0 });
    var docs = C.semanticDocs(opts.data || {}, opts.scope || 'all', opts.labels || {});
    if (!docs.length) return Promise.resolve({ items: [], embedded: 0 });

    return openDb().then(function (db) {
      return readAllVecs(db).then(function (cached) {
        var vecById = {}, missing = [];
        docs.forEach(function (d) {
          var hit = cached[d.id];
          if (hit && hit.hash === d.hash && hit.vec && hit.vec.length) vecById[d.id] = hit.vec;
          else missing.push(d);
        });
        var batches = C.chunkTexts(missing, 64);
        var chain = Promise.resolve();
        batches.forEach(function (batch) {
          chain = chain.then(function () {
            return AI.embed(batch.map(function (d) { return d.text; })).then(function (res) {
              var toSave = [], now = Date.now();
              batch.forEach(function (d, i) {
                var v = res && res.vectors && res.vectors[i];
                if (!v) return;
                vecById[d.id] = v;
                toSave.push({ id: d.id, hash: d.hash, vec: v, ts: now });
              });
              return putVecs(db, toSave);
            });
          });
        });
        return chain.then(function () {
          return AI.embed(q).then(function (qRes) {
            var qVec = qRes && qRes.vectors && qRes.vectors[0];
            if (!qVec) return { items: [], embedded: missing.length };
            return { items: C.rankSemantic(docs, qVec, vecById, 20), embedded: missing.length };
          });
        });
      });
    });
  }

  window.TanotSemantic = { search: search };
})();
