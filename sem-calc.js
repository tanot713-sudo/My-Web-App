/* ══════════════════════════════════════════════════════════════════
   sem-calc.js — ตรรกะล้วนของ "ค้นตามความหมาย" ใน palette (Ctrl/⌘+K) · UMD window.SemCalc ไม่มี DOM/storage — require() ได้ใน test
   (ROADMAP แถว 17 · runtime = sem-index.js · UI = palette.js · เทสต์ tests/semantic.spec.js)

   ข้อมูลที่ค้น (อ่านอย่างเดียว ผู้เรียกอ่านด้วย TanotData.read):
     tanot:books:notes    { id, bookId, page, text, q }   ไฮไลต์หนังสือ   → books.html#note=<id>
     tanot:books:items    { id, title }                    ชื่อหนังสือ (ใส่หน้านำของไฮไลต์)
     tanot:lecture:notes  { id, title, subject, summary, points[] }       → lecture.html#<id>
   ข้อความของผู้ใช้ถูกส่งไป /api/ai/embed (bge-m3) เฉพาะ "ชิ้นที่แฮชเปลี่ยน" — เวกเตอร์เก็บในเครื่อง (IndexedDB tanot-sem) ไม่ซิงก์
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SemCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CHUNK_MAX = 700, MAX_CHUNKS_PER_DOC = 4, MAX_DOCS = 500, BATCH = 32, MIN_QUERY = 2;
  var DEFAULT_K = 6, DEFAULT_MIN = 0.45;
  var VERSION = 'bge-m3:1'; // เปลี่ยนเมื่อสูตรตัดชิ้น/โมเดลเปลี่ยน → ทุกชิ้นถูกทำเวกเตอร์ใหม่

  function str(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function list(v) { return Array.isArray(v) ? v : []; }

  /* FNV-1a 32 บิต (hex 8 ตัว) ผสม VERSION — ใช้เทียบว่าชิ้นนี้ทำเวกเตอร์ไปแล้วหรือยัง ไม่ใช่เรื่องความปลอดภัย */
  function hash(text) {
    var s = VERSION + '|' + String(text), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  /* ตัดข้อความยาวเป็นชิ้น ≤ max ที่ขอบประโยค/ช่องว่าง (ไทยไม่มีช่องว่างระหว่างคำ → ตัดตรงๆ ที่ max); ไม่เกิน MAX_CHUNKS_PER_DOC */
  function chunks(text, max) {
    max = max || CHUNK_MAX;
    var s = str(text, max * MAX_CHUNKS_PER_DOC * 2), out = [];
    while (s.length > max && out.length < MAX_CHUNKS_PER_DOC - 1) {
      var cut = -1, sp = -1, win = s.slice(0, max), m, re = /[.!?…。]\s|\s/g;
      while ((m = re.exec(win))) { sp = m.index + m[0].length; if (m[0].length > 1) cut = sp; } // ชอบขอบประโยค ถ้าไม่มีใช้ช่องว่างสุดท้าย
      if (cut < max * 0.5) cut = sp;
      if (cut < max * 0.5) cut = max;
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (s) out.push(s.slice(0, max));
    return out;
  }

  /* แหล่งข้อมูล → เอกสาร {id, kind:'hl'|'lec', label, group, href, text}  (group = ป้ายใต้ชื่อผลลัพธ์, labels = ป้ายชนิดตามภาษา) */
  function docs(src, labels) {
    var lb = labels || {}, out = [], titles = {};
    list(src && src.books).forEach(function (b) { if (b && b.id) titles[b.id] = str(b.title, 120); });
    list(src && src.highlights).forEach(function (n) {
      var text = str(n && n.text, 2000);
      if (!text || !n.id) return;
      var title = titles[n.bookId] || '', page = Math.floor(Number(n.page)) > 0 ? Math.floor(Number(n.page)) : 0;
      out.push({ id: 'hl:' + n.id, kind: 'hl', label: str(text, 90), href: 'books.html#note=' + encodeURIComponent(n.id),
        group: [lb.highlight || 'Highlight', title].filter(Boolean).join(' · '),
        text: [title, str(n.q, 300), text].filter(Boolean).join('\n') });
    });
    list(src && src.notes).forEach(function (n) {
      var title = str(n && n.title, 120);
      if (!n || !n.id || !title) return;
      var pts = list(n.points).map(function (p) { return str(p, 300); }).filter(Boolean).join('\n');
      var body = [title, str(n.subject, 80), str(n.summary, 3000), pts].filter(Boolean).join('\n');
      out.push({ id: 'lec:' + n.id, kind: 'lec', label: title, href: 'lecture.html#' + encodeURIComponent(n.id),
        group: [lb.note || 'Lecture note', str(n.subject, 80)].filter(Boolean).join(' · '), text: body });
    });
    return out.slice(0, MAX_DOCS);
  }

  /* เอกสาร → ชิ้นที่ต้องมีเวกเตอร์ [{id:'<doc>#<i>', docId, text, h}] */
  function pieces(documents) {
    var out = [];
    documents.forEach(function (d) {
      chunks(d.text).forEach(function (t, i) { out.push({ id: d.id + '#' + i, docId: d.id, text: t, h: hash(t) }); });
    });
    return out;
  }

  /* have = { <id ชิ้น>: <แฮชที่เก็บไว้> } → { need: ชิ้นที่ต้อง embed, drop: id ที่ไม่มีในข้อมูลแล้ว } */
  function plan(wanted, have) {
    var need = [], seen = {};
    wanted.forEach(function (p) { seen[p.id] = 1; if (!have || have[p.id] !== p.h) need.push(p); });
    var drop = Object.keys(have || {}).filter(function (id) { return !seen[id]; });
    return { need: need, drop: drop };
  }

  function batches(items, size) {
    size = size || BATCH;
    var out = [];
    for (var i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
  }

  /* ปรับให้ความยาว 1 → cosine = dot product; เวกเตอร์ศูนย์/ผิดรูป = null */
  function unit(vec) {
    if (!vec || !vec.length) return null;
    var s = 0, i;
    for (i = 0; i < vec.length; i++) { var x = Number(vec[i]); if (!isFinite(x)) return null; s += x * x; }
    if (!s) return null;
    var n = Math.sqrt(s), out = new Float32Array(vec.length);
    for (i = 0; i < vec.length; i++) out[i] = vec[i] / n;
    return out;
  }
  function dot(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }
  function cosine(a, b) { return dot(unit(a), unit(b)); }

  /* ค้น: entries = [{id, docId, v(unit)}] → [{docId, score}] ดีที่สุดต่อเอกสาร, ≥ min, เรียงมาก→น้อย, ≤ k */
  function rank(qv, entries, opts) {
    var k = (opts && opts.k) || DEFAULT_K, min = opts && opts.min != null ? opts.min : DEFAULT_MIN;
    var q = unit(qv), best = {};
    if (!q) return [];
    list(entries).forEach(function (e) {
      var s = dot(q, e.v);
      if (s >= min && (best[e.docId] == null || s > best[e.docId])) best[e.docId] = s;
    });
    return Object.keys(best).map(function (id) { return { docId: id, score: best[id] }; })
      .sort(function (a, b) { return b.score - a.score || (a.docId < b.docId ? -1 : 1); }).slice(0, k);
  }

  /* ผลที่ค้นตรงคำแล้ว (palette items) + ผลตามความหมาย → รายการผลตามความหมายที่ยังไม่อยู่ในผลตรงคำ (ตามคะแนน) */
  function extra(exactHrefs, hits, byDoc) {
    var taken = {};
    list(exactHrefs).forEach(function (h) { taken[h] = 1; });
    var out = [];
    list(hits).forEach(function (h) {
      var d = byDoc[h.docId];
      if (d && !taken[d.href]) { taken[d.href] = 1; out.push(d); }
    });
    return out;
  }

  function validQuery(q) { return str(q, 200).length >= MIN_QUERY; }

  return {
    VERSION: VERSION, BATCH: BATCH, MAX_DOCS: MAX_DOCS, MIN_QUERY: MIN_QUERY, DEFAULT_MIN: DEFAULT_MIN,
    hash: hash, chunks: chunks, docs: docs, pieces: pieces, plan: plan, batches: batches,
    unit: unit, dot: dot, cosine: cosine, rank: rank, extra: extra, validQuery: validQuery, str: str
  };
});
