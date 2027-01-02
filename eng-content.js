/* บทเรียนวิศวกรรมใน R2 ns eng (docs/rules/engineering.md) — เนื้อหาไม่อยู่ใน repo
   อ่าน/เขียนผ่าน /api/files หลัง Cloudflare Access — ใช้ได้บน *.pages.dev หรือเมื่อเทสต์ตั้ง window.TANOT_FILES = { enabled: true }
   ดัชนี: GET /api/files?ns=eng&latest=index → id ของ index.json.gz ล่าสุด (จำใน tanot:eng:content — kind cache — ใช้ตอนออฟไลน์)
   ไฟล์: GET /api/files?id=<id>&eng=1 → gzip (sw.js เก็บใน tanot-eng-v1 แบบ cache-first: อัปโหลดใหม่ = id ใหม่)
   window.TanotEng: index() · pack(id) · questions(keys) · upload(ชุดเนื้อหา, cb) · keyOf/listOf (ฟังก์ชันล้วน)
   คีย์ความคืบหน้า/การ์ด = '<หมวด>:<หัวข้อ>[:<ลำดับข้อ>]' (หมวด engineering | elec-maint | eng-foundation | eng-subject) — ห้ามเปลี่ยน id ห้ามสลับ/ลบข้อสอบ
   ล้ม = reject err.code: 'off' (ไม่ใช่ pages.dev) · 'none' (ยังไม่อัปโหลด) · 'offline' · 'bad' (ไฟล์เสีย) · 'unsupported' */
(function (root) {
  'use strict';
  var KEY = 'tanot:eng:content', CACHE_NAME = 'tanot-eng-v1';
  var CATS = { engineering: 1, 'elec-maint': 1, 'eng-foundation': 1, 'eng-subject': 1 };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 400) : ''; }
  function strs(v, max) { return (Array.isArray(v) ? v : []).filter(function (x) { return typeof x === 'string' && x; }).map(function (x) { return x.slice(0, max || 400); }); }
  function isId(v) { return typeof v === 'string' && v.length <= 120 && /^[a-z0-9][a-z0-9/-]*$/.test(v); }
  function https(v) { return typeof v === 'string' && /^https:\/\//.test(v) ? v.slice(0, 1000) : ''; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* ── ล้างข้อมูลจากไฟล์ภายนอก ── */
  function cleanIndex(x) {
    if (!isObj(x) || x.v !== 1 || !isObj(x.topics) || !Array.isArray(x.branches) || !Array.isArray(x.groups)) return null;
    var out = { v: 1, checked: str(x.checked, 20), groups: [], branches: [], topics: {}, packs: {} };
    Object.keys(x.topics).forEach(function (id) {
      var t = x.topics[id];
      if (isId(id) && isObj(t) && t.t && own(CATS, t.c) && isId(t.k)) out.topics[id] = { id: id, t: str(t.t), c: t.c, k: t.k, q: Math.max(0, t.q | 0), p: strs(t.p).filter(isId) };
    });
    x.branches.forEach(function (b) {
      if (!isObj(b) || !isId(b.id) || !b.th || !Array.isArray(b.items)) return;
      var ref = isObj(b.ref) ? { program: str(b.ref.program), year: str(b.ref.year, 20), credits: str(b.ref.credits, 20), url: https(b.ref.url), status: str(b.ref.status) } : null;
      out.branches.push({
        id: b.id, th: str(b.th), summary: str(b.summary, 1000), status: str(b.status), unit: b.unit === 'year' || b.unit === 'step' ? b.unit : '', ref: ref,
        groups: (Array.isArray(b.groups) ? b.groups : []).filter(isObj).map(function (g) { return { th: str(g.th), items: strs(g.items) }; }),
        items: b.items.filter(function (i) { return isObj(i) && isId(i.id) && i.th; }).map(function (i) {
          return { id: i.id, th: str(i.th), y: Math.min(6, Math.max(0, i.y | 0)), kind: str(i.kind, 20), p: strs(i.p).filter(isId), lesson: out.topics[i.lesson] ? i.lesson : null, related: out.topics[i.related] ? i.related : null };
        })
      });
    });
    if (!out.branches.length) return null;
    var has = {}; out.branches.forEach(function (b) { has[b.id] = 1; });
    x.groups.forEach(function (g) { if (isObj(g) && g.th) out.groups.push({ th: str(g.th), ids: strs(g.ids).filter(function (id) { return has[id]; }) }); });
    if (isObj(x.packs)) Object.keys(x.packs).forEach(function (k) { if (isId(k) && typeof x.packs[k] === 'string') out.packs[k] = x.packs[k]; });
    return out;
  }
  function cleanTopic(t) {
    if (!isObj(t) || !isId(t.id) || !t.title) return null;
    var list = function (v, fn) { return (Array.isArray(v) ? v : []).filter(isObj).map(fn).filter(Boolean); };
    return {
      id: t.id, title: str(t.title), overview: str(t.overview, 3000), keyConcepts: strs(t.keyConcepts, 1000), lesson: str(t.lesson, 60000), prereqs: strs(t.prereqs).filter(isId), sims: strs(t.sims, 60),
      // ข้อที่ผิดรูปเป็น null ไม่ตัดทิ้ง — ลำดับข้อเป็นส่วนหนึ่งของคีย์การ์ด
      quiz: (Array.isArray(t.quiz) ? t.quiz : []).map(function (q) {
        return isObj(q) && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length > 1 && q.options.every(function (o) { return typeof o === 'string'; }) && own(q.options, q.answer) ? { q: q.q, options: q.options.slice(), answer: q.answer | 0 } : null;
      }),
      labs: list(t.labs, function (l) { return l.title ? { title: str(l.title), where: str(l.where, 20), todo: str(l.todo, 2000), gear: str(l.gear, 1000), safety: str(l.safety, 1000) } : null; }),
      links: list(t.links, function (l) { return https(l.url) ? { title: str(l.title), url: https(l.url) } : null; }),
      sources: list(t.sources, function (l) { return https(l.url) ? { title: str(l.title), url: https(l.url), license: str(l.license), note: str(l.note) } : null; })
    };
  }
  function cleanPack(x, id) {
    if (!isObj(x) || x.v !== 1 || x.id !== id || !Array.isArray(x.topics)) return null;
    var out = { id: id, topics: {} };
    x.topics.forEach(function (t) { var c = cleanTopic(t); if (c) out.topics[c.id] = c; });
    return out;
  }
  /* ชุดเนื้อหาที่เจ้าของอัปโหลด (tools/eng-content/build.mjs) — คืนข้อความผิดพลาด หรือ '' เมื่อใช้ได้ */
  function checkBundle(b) {
    if (!isObj(b) || b.kind !== 'tanot-eng' || !isObj(b.packs)) return 'kind';
    var idx = cleanIndex(b.index);
    if (!idx) return 'index';
    var bad = Object.keys(idx.topics).filter(function (id) {
      var t = idx.topics[id], p = b.packs[t.k], x = p && cleanPack(p, t.k);
      return !x;
    });
    return bad.length ? 'pack' : '';
  }

  /* ── ฟังก์ชันล้วนบนดัชนี ── */
  function keyOf(idx, id) { var t = idx.topics[id]; return t ? t.c + ':' + id : ''; }
  function branch(idx, id) { return idx.branches.filter(function (b) { return b.id === id; })[0] || null; }
  /* หัวข้อที่เรียนได้ของสาขาตามลำดับหลักสูตร (ภาพรวมสาขามาก่อน) */
  function listOf(idx, branchId) {
    var b = branch(idx, branchId), seen = {}, out = [];
    function add(id) { if (id && idx.topics[id] && !seen[id]) { seen[id] = 1; out.push(id); } }
    add(branchId);
    if (b) b.items.forEach(function (i) { add(i.lesson); });
    return out;
  }
  function homeOf(idx, id) { var t = idx.topics[id]; return t ? t.k : ''; }

  var pure = { cleanIndex: cleanIndex, cleanPack: cleanPack, checkBundle: checkBundle, keyOf: keyOf, branch: branch, listOf: listOf, homeOf: homeOf };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ── โหลด ── */
  var indexP = null, packs = {};
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function enabled() { return /\.pages\.dev$/.test(location.hostname) || !!(root.TANOT_FILES && root.TANOT_FILES.enabled); }
  function remembered() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v.id === 'string' ? v.id : ''; } catch (e) { return ''; } }
  function remember(id) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, id: id, at: Date.now() })); } catch (e) { /* เต็ม: ออฟไลน์ครั้งหน้าเปิดไม่ได้เท่านั้น */ } }
  function json(id) {
    return fetch('/api/files?id=' + encodeURIComponent(id) + '&eng=1', { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 404) throw err('none');
      if (!r.ok) throw err('offline', 'HTTP ' + r.status);
      return r.arrayBuffer();
    }, function () { throw err('offline'); }).then(function (buf) {
      var b = new Uint8Array(buf);
      if (!(b[0] === 0x1f && b[1] === 0x8b)) return new TextDecoder().decode(b);
      if (typeof DecompressionStream === 'undefined') throw err('unsupported');
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    }).then(function (t) { try { return JSON.parse(t); } catch (e) { throw err('bad'); } });
  }
  function prune(idx, indexId) {
    if (typeof caches === 'undefined') return;
    var keep = {}; keep[indexId] = 1;
    Object.keys(idx.packs).forEach(function (k) { keep[idx.packs[k]] = 1; });
    caches.open(CACHE_NAME).then(function (c) {
      return c.keys().then(function (reqs) { reqs.forEach(function (q) { if (!keep[new URL(q.url).searchParams.get('id')]) c.delete(q); }); });
    }).catch(function () {});
  }
  function index() {
    if (!enabled()) return Promise.reject(err('off'));
    if (!indexP) {
      indexP = fetch('/api/files?ns=eng&latest=index', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
        if (r.status === 404) return '';
        if (!r.ok) throw err('offline', 'HTTP ' + r.status);
        return r.json().then(function (j) { return j && typeof j.id === 'string' ? j.id : ''; });
      }).catch(function () {
        var id = remembered();
        if (!id) throw err('offline');
        return id;
      }).then(function (id) {
        if (!id) throw err('none');
        return json(id).then(function (raw) {
          var idx = cleanIndex(raw);
          if (!idx) throw err('bad');
          if (id !== remembered()) { remember(id); prune(idx, id); }
          return idx;
        });
      });
      indexP.catch(function () { indexP = null; });
    }
    return indexP;
  }
  function pack(id) {
    if (!packs[id]) {
      packs[id] = index().then(function (idx) {
        if (!idx.packs[id]) throw err('none');
        return json(idx.packs[id]).then(function (raw) { var p = cleanPack(raw, id); if (!p) throw err('bad'); return p; });
      });
      packs[id].catch(function () { delete packs[id]; });
    }
    return packs[id];
  }
  /* คีย์การ์ด → { คีย์: {q, a, options, answer, topic, id, i} } — ข้ามคีย์ที่ไม่มีในเนื้อหา · ชุดที่โหลดไม่ได้ = ไม่มีคีย์นั้น (ล้มเฉพาะเมื่อดัชนีโหลดไม่ได้) */
  function questions(keys) {
    return index().then(function (idx) {
      var want = [], need = {};
      (keys || []).forEach(function (k) {
        var m = /^([^:]+):([^:]+):(\d+)$/.exec(k), t = m && own(idx.topics, m[2]) ? idx.topics[m[2]] : null;
        if (!t || t.c !== m[1]) return;
        want.push([k, t, +m[3]]); need[t.k] = 1;
      });
      return Promise.all(Object.keys(need).map(function (id) { return pack(id).then(function (p) { need[id] = p; }, function () { need[id] = null; }); })).then(function () {
        var out = {};
        want.forEach(function (w) {
          var p = need[w[1].k], t = p && p.topics[w[1].id], q = t && t.quiz[w[2]];
          if (q) out[w[0]] = { q: q.q, a: q.options[q.answer], options: q.options, answer: q.answer, topic: t.title, id: t.id, i: w[2] };
        });
        return out;
      });
    });
  }

  /* ── อัปโหลด: ชุดทั้งหมดก่อน ดัชนีเป็นไฟล์สุดท้าย — ค้างกลางทาง = เว็บยังใช้ดัชนีเดิมครบ
     shortcut: ไม่ลบไฟล์รุ่นเก่าใน R2 (~1.5 MB ต่อครั้ง) เครื่องที่เปิดค้างอยู่จึงยังอ่านได้ — ถ้าอัปโหลดบ่อยค่อยทำตัวลบ ── */
  function gzip(v) { return new Response(new Blob([JSON.stringify(v)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); }
  function put(ref, name, v) {
    return gzip(v).then(function (buf) {
      return fetch('/api/files?ns=eng&ref=' + encodeURIComponent(ref) + '&name=' + encodeURIComponent(name + '.json.gz'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/gzip' }, body: buf });
    }).then(function (r) {
      if (!r.ok) throw err('offline', 'HTTP ' + r.status);
      return r.json();
    }).then(function (j) { if (!j || typeof j.id !== 'string') throw err('offline'); return j.id; });
  }
  function upload(bundle, onProgress) {
    if (!enabled()) return Promise.reject(err('off'));
    if (typeof CompressionStream === 'undefined') return Promise.reject(err('unsupported'));
    var bad = checkBundle(bundle);
    if (bad) return Promise.reject(err('bad', bad));
    var ids = Object.keys(bundle.packs).filter(isId), map = {}, done = 0;
    return ids.reduce(function (p, id) {
      return p.then(function () { return put('pack:' + id, id, bundle.packs[id]); }).then(function (fid) {
        map[id] = fid; done++;
        if (onProgress) onProgress(done, ids.length + 1);
      });
    }, Promise.resolve()).then(function () {
      return put('index', 'index', Object.assign({}, bundle.index, { packs: map }));
    }).then(function () { indexP = null; packs = {}; return index(); });
  }
  root.TanotEng = Object.assign({ enabled: enabled, index: index, pack: pack, questions: questions, upload: upload }, pure);
})(typeof window === 'object' ? window : globalThis);
