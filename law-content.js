/* เนื้อหาเรียนกฎหมายส่วนตัวใน R2 ns law (ROADMAP แถว 9h · docs/law-classroom-design.md 5.6)
   อ่านผ่าน /api/files หลัง Cloudflare Access เท่านั้น — ใช้ได้บน *.pages.dev หรือเมื่อเทสต์ตั้ง window.TANOT_FILES = { enabled: true }
   ดัชนี: GET /api/files?ns=law&latest=index → id ของ index.json.gz ล่าสุด (จำ id ไว้ใน tanot:law:content — kind cache — ใช้ตอนออฟไลน์)
   ไฟล์: GET /api/files?id=<id>&law=1 → gzip (sw.js เก็บใน tanot-law-v1 แบบ cache-first: id ใหม่ทุกครั้งที่อัปโหลด = เนื้อไม่เปลี่ยน)
   window.TanotLawContent: enabled() · index() → Promise<ดัชนีที่ผ่าน LawCalc.cleanContentIndex>
     course(sid) → Promise<ชุดวิชาที่ผ่าน LawCalc.cleanCourse> · text(id) → Promise<ข้อความ>
   ล้ม = reject err.code: 'off' (ไม่ใช่ pages.dev) · 'none' (ยังไม่อัปโหลด/ไม่มีวิชานี้) · 'offline' · 'bad' (ไฟล์เสีย) · 'unsupported' (ไม่มี DecompressionStream) */
(function () {
  'use strict';
  var L = window.LawCalc, KEY = 'tanot:law:content', CACHE_NAME = 'tanot-law-v1';
  var indexP = null, courses = {};

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function enabled() {
    return /\.pages\.dev$/.test(location.hostname) || !!(window.TANOT_FILES && window.TANOT_FILES.enabled);
  }
  function remembered() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v.id === 'string' ? v.id : ''; } catch (e) { return ''; }
  }
  function remember(id) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, id: id, at: Date.now() })); } catch (e) {} }

  function gunzipText(buf) {
    var bytes = new Uint8Array(buf);
    if (!L.isGzip(bytes)) return Promise.resolve(new TextDecoder().decode(bytes));
    if (typeof DecompressionStream === 'undefined') return Promise.reject(err('unsupported'));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  function file(id) {
    return fetch('/api/files?id=' + encodeURIComponent(id) + '&law=1', { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 404) throw err('none');
      if (!r.ok) throw err('offline', 'HTTP ' + r.status);
      return r.arrayBuffer();
    }, function () { throw err('offline'); }).then(gunzipText);
  }
  function json(id) {
    return file(id).then(function (t) { try { return JSON.parse(t); } catch (e) { throw err('bad'); } });
  }
  // ลบไฟล์ในแคชที่ดัชนีปัจจุบันไม่อ้างถึงแล้ว (อัปโหลดใหม่ = id ใหม่) — ไม่สำเร็จก็ไม่เป็นไร
  function prune(idx, indexId) {
    if (typeof caches === 'undefined') return;
    var keep = {}; keep[indexId] = 1;
    Object.keys(idx.courses).forEach(function (s) { var c = idx.courses[s]; if (c.summary) keep[c.summary] = 1; if (c.full) keep[c.full] = 1; });
    idx.subjects.forEach(function (s) { s.files.forEach(function (f) { keep[f.id] = 1; }); });
    caches.open(CACHE_NAME).then(function (c) {
      return c.keys().then(function (reqs) {
        reqs.forEach(function (q) { var id = new URL(q.url).searchParams.get('id'); if (id && !keep[id]) c.delete(q); });
      });
    }).catch(function () {});
  }

  function index() {
    if (!enabled()) return Promise.reject(err('off'));
    if (!indexP) {
      indexP = fetch('/api/files?ns=law&latest=index', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
        if (r.status === 404) return '';
        if (!r.ok) throw err('offline', 'HTTP ' + r.status);
        return r.json().then(function (j) { return j && typeof j.id === 'string' ? j.id : ''; });
      }).catch(function (e) {
        var id = remembered();
        if (!id) throw e && e.code ? e : err('offline');
        return id;
      }).then(function (id) {
        if (!id) throw err('none');
        return json(id).then(function (raw) {
          var idx = L.cleanContentIndex(raw);
          if (!idx) throw err('bad');
          if (id !== remembered()) { remember(id); prune(idx, id); }
          return idx;
        });
      });
      indexP.catch(function () { indexP = null; });
    }
    return indexP;
  }
  function course(sid) {
    if (!courses[sid]) {
      courses[sid] = index().then(function (idx) {
        var c = idx.courses[sid];
        var id = c && (c.full || c.summary);
        if (!id) throw err('none');
        return json(id).then(function (raw) {
          var out = L.cleanCourse(raw, sid);
          if (!out) throw err('bad');
          return out;
        });
      });
      courses[sid].catch(function () { delete courses[sid]; });
    }
    return courses[sid];
  }
  window.TanotLawContent = { enabled: enabled, index: index, course: course, text: file };
})();
