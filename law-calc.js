/* ══════════════════════════════════════════════════════════════════
   law-calc.js — ตรรกะล้วนของห้องเรียนกฎหมายแบบใหม่ (UMD, window.LawCalc, ไม่มี DOM/storage, require() ได้ใน test)
   แบบ: docs/law-classroom-design.md หัวข้อ 5.2 ท่องมาตรา · 5.3 ฎีกา · 5.5 โครงข้อมูล (ROADMAP แถว 9b)
   ชุดตัวบท law-packs (แถว 9c): packFile / isGzip / preparePack / findSection / searchPack — ไม่ตัดข้อความ
   เนื้อหาส่วนตัวใน R2 ns law (แถว 9h): cleanContentIndex / cleanCourse
   กฎเนื้อหา 5.0: ห้ามย่อ — parseDeka คืนข้อความเต็มเดิม, cleanDeka ตัดแค่เพดาน MAX_DEKA_TEXT

   คีย์ (ลงทะเบียนใน data-registry.js เหนือ {prefix:'tanot:'}):
     tanot:law:stars  sync map   '<code>:<มาตรา>' → {at}                          (ผ่าน cleanStars)
     tanot:law:cards  sync list  { id 'st-<code>-<มาตรา>-<a|b|c>' | 'dk-…', kind 'st'|'dk', ref, front?, cloze?[≤3],
                                   createdAt } + ฟิลด์ FSRS (stability difficulty reps lapses lastReview dueAt srsIdx)
                                   — makeCard(…, existing) สร้างซ้ำไม่ล้าง FSRS (แบบ books-calc.js)  (ผ่าน cleanCard)
     tanot:law:deka   sync list  { v:1, id, no, year, court 'ฎีกา'|'รธน'|'ปค', issue, rule, sections ['ppk:150'],
                                   subject, text (ข้อความเต็ม บังคับ), url, tags[], createdAt, updatedAt } (ผ่าน cleanDeka)
     tanot:law:track  sync blob  { v:1, exam 'neti1'|'neti2'|'lawyer'|'', newPerDay 1–50 }            (ผ่าน cleanTrack)
     tanot:law:ui     local      แท็บ/วิชาที่เปิดล่าสุด
   id ของฎีกา: 'dk-<เลข>-<ปี>' (ศาลฎีกา) · 'dk-rtn-…' (ศาลรัฐธรรมนูญ) · 'dk-pk-…' (ศาลปกครอง) · ไม่มีเลข = 'dk-h<แฮชข้อความ>'
   ══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LawCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ตารางเดียวของประมวล/กฎหมาย — รหัสเป็นส่วนของคีย์ดาว/การ์ด ห้ามเปลี่ยน (เพิ่มได้ต่อท้าย)
  // subject = id ใน SUBJECTS ของ classroom-law.js
  var CODES = [
    { code: 'ppk', name: 'ประมวลกฎหมายแพ่งและพาณิชย์', short: 'ป.พ.พ.', subject: 'civil',
      alias: ['ป.พ.พ.', 'ประมวลกฎหมายแพ่งและพาณิชย์'] },
    { code: 'pa', name: 'ประมวลกฎหมายอาญา', short: 'ป.อ.', subject: 'criminal',
      alias: ['ป.อ.', 'ประมวลกฎหมายอาญา'] },
    { code: 'pvp', name: 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง', short: 'ป.วิ.พ.', subject: 'civpro',
      alias: ['ป.วิ.พ.', 'ป.วิ.แพ่ง', 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง'] },
    { code: 'pva', name: 'ประมวลกฎหมายวิธีพิจารณาความอาญา', short: 'ป.วิ.อ.', subject: 'crimpro',
      alias: ['ป.วิ.อ.', 'ป.วิ.อาญา', 'ประมวลกฎหมายวิธีพิจารณาความอาญา'] },
    { code: 'lawyer', name: 'พระราชบัญญัติทนายความ พ.ศ. 2528', short: 'พ.ร.บ.ทนายความ', subject: 'lawyer-act',
      alias: ['พ.ร.บ.ทนายความ', 'พระราชบัญญัติทนายความ'] },
    { code: 'ethics', name: 'ข้อบังคับสภาทนายความว่าด้วยมรรยาททนายความ พ.ศ. 2529', short: 'มรรยาททนายความ', subject: 'lawyer-act', unit: 'ข้อ',
      alias: ['ข้อบังคับสภาทนายความว่าด้วยมรรยาททนายความ', 'ข้อบังคับว่าด้วยมรรยาททนายความ', 'ข้อบังคับมรรยาททนายความ', 'มรรยาททนายความ'] },
    { code: 'court', name: 'พระธรรมนูญศาลยุติธรรม', short: 'พระธรรมนูญศาลยุติธรรม', subject: 'court',
      alias: ['พระธรรมนูญศาลยุติธรรม'] },
    // แถว 9g9: ตัวบทของวิชาล้มละลาย (ขอบเขตสอบ วิ.แพ่ง ข้อ 8–9) — สร้างจาก PDF ที่เจ้าของให้ (tools/law-data)
    { code: 'bankrupt', name: 'พระราชบัญญัติล้มละลาย พุทธศักราช 2483', short: 'พ.ร.บ.ล้มละลาย', subject: 'civpro',
      alias: ['พ.ร.บ.ล้มละลาย', 'พรบ.ล้มละลาย', 'พระราชบัญญัติล้มละลาย'] },
    { code: 'bkcourt', name: 'พระราชบัญญัติจัดตั้งศาลล้มละลายและวิธีพิจารณาคดีล้มละลาย พ.ศ. 2542', short: 'พ.ร.บ.จัดตั้งศาลล้มละลายฯ', subject: 'civpro',
      alias: ['พ.ร.บ.จัดตั้งศาลล้มละลายและวิธีพิจารณาคดีล้มละลาย', 'พระราชบัญญัติจัดตั้งศาลล้มละลายและวิธีพิจารณาคดีล้มละลาย'] }
  ];
  var CODE_IDS = CODES.map(function (c) { return c.code; });
  var SUBJECT_IDS = ['civil', 'criminal', 'civpro', 'crimpro', 'evidence', 'court', 'constitution', 'lawyer-act', 'jkoa'];
  var COURTS = { 'ฎีกา': '', 'รธน': 'rtn', 'ปค': 'pk' };
  var EXAMS = ['neti1', 'neti2', 'lawyer'];
  var MAX_DEKA_TEXT = 200000, MAX_NOTE = 20000, MAX_FRONT = 2000, MAX_CLOZE = 3;

  var THAI = '\\u0E01-\\u0E4E';
  var SUFFIX = 'ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|อัฎฐ|นว|ทศ';
  // "172 ทวิ/1" (ป.วิ.อ.) = มาตราที่แทรกหลัง 172 ทวิ → canon "172ทวิ/1"
  var N_SRC = '(\\d{1,4}(?:\\s*\\/\\s*\\d{1,3})?)(?:\\s*(' + SUFFIX + ')(?![' + THAI + '])(?:\\s*\\/\\s*(\\d{1,3}))?)?';
  var N_CANON = '\\d{1,4}(?:\\/\\d{1,3})?(?:(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ)(?:\\/\\d{1,3})?)?';
  var CODE_ALT = CODE_IDS.join('|');
  var REF_RE = new RegExp('^(' + CODE_ALT + '):(' + N_CANON + ')$');
  var ST_RE = new RegExp('^st-(' + CODE_ALT + ')-(' + N_CANON + ')-([abc])$');
  var DK_RE = /^dk-(?:(?:rtn|pk)-)?\d{1,6}-\d{4}$|^dk-h[0-9a-z]{1,16}$/;
  var MK_RE = /^mk-([0-9a-z]{6,24})$/, HL_RE = /^hl-([0-9a-z]{6,24})$/; // ไฮไลต์/คั่นหน้า (แถว 9g2 S4) · การ์ดไฮไลต์
  var MAX_QUOTE = 5000;

  function str(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  // เลขไทย → อารบิก (ความยาวเท่าเดิม ตำแหน่งในข้อความจึงตรงกับต้นฉบับ)
  function arabic(s) { return String(s).replace(/[๐-๙]/g, function (d) { return String(d.charCodeAt(0) - 0x0E50); }); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  function isThai(ch) { return !!ch && ch >= 'ก' && ch <= '๎'; }

  // ชื่อย่อมีจุด (ป.พ.พ.) → ไม่บังคับจุด/เว้นวรรค · ชื่อย่อสั้นต้องไม่อยู่กลางคำไทย ("โรคปอด" ไม่ใช่ ป.อ.)
  function aliasSrc(a) {
    if (a.indexOf('.') < 0) return esc(a).replace(/\s+/g, '\\s*');
    var toks = a.split('.').map(function (t) { return t.trim(); }).filter(Boolean);
    var src = toks.map(esc).join('\\.?\\s*');
    return toks[toks.length - 1].length <= 3 ? src + '(?:\\.|(?![' + THAI + ']))' : src + '\\.?';
  }
  var ALIASES = [];
  CODES.forEach(function (c) {
    c.alias.forEach(function (a) {
      ALIASES.push({ code: c.code, src: aliasSrc(a), len: a.length });
    });
  });
  ALIASES.sort(function (x, y) { return y.len - x.len; });
  ALIASES.forEach(function (a) { a.re = new RegExp('^(?:' + a.src + ')'); });
  var ALIAS_ALT = ALIASES.map(function (a) { return a.src; }).join('|');
  var TOKEN_SRC = '(' + ALIAS_ALT + ')|(มาตรา|ม\\.)|(ข้อ)';

  function aliasAt(t) { // ชื่อประมวลที่ต้นข้อความ → {code, len} | null
    for (var i = 0; i < ALIASES.length; i++) {
      var m = ALIASES[i].re.exec(t);
      if (m) return { code: ALIASES[i].code, len: m[0].length };
    }
    return null;
  }

  function normalizeCode(s) {
    if (typeof s !== 'string') return '';
    var t = arabic(s).trim(), low = t.toLowerCase();
    if (CODE_IDS.indexOf(low) >= 0) return low;
    var a = aliasAt(t);
    if (!a) return '';
    return /^\s*(?:พ\.?\s*ศ\.?\s*\d{4})?\s*$/.test(t.slice(a.len)) ? a.code : '';
  }

  function canonN(m) {
    var n = m[1].replace(/\s+/g, '');
    if (m[2]) n += m[2] === 'อัฎฐ' ? 'อัฏฐ' : m[2];
    if (m[2] && m[3]) n += '/' + m[3];
    return n;
  }
  var NUM_AT = new RegExp('^\\s*' + N_SRC);
  var SUBPART = /^\s*(?:\([0-9ก-ฮ]{1,3}\)|วรรค(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|แรก|ท้าย|\s*\d+)|อนุมาตรา\s*\(?\d+\)?)/;
  var SEP_NUM = new RegExp('^\\s*(?:,|และ|หรือ|ถึง|–|-)\\s*(?:(?:มาตรา|ม\\.)\\s*)?' + N_SRC);
  var TRAIL = /^\s*(แห่ง|ของ|ตาม|ใน)?\s*/;

  // รายการเลขมาตราที่ตำแหน่ง pos: "150, 151 และ 154 วรรคหนึ่ง" / "142 (5) และมาตรา 55" → {ns, end} | null
  function parseList(t, pos) {
    var m = NUM_AT.exec(t.slice(pos));
    if (!m) return null;
    var ns = [canonN(m)];
    pos += m[0].length;
    for (;;) {
      var s;
      while ((s = SUBPART.exec(t.slice(pos)))) pos += s[0].length;
      var n = SEP_NUM.exec(t.slice(pos));
      if (!n) break;
      ns.push(canonN(n));
      pos += n[0].length;
    }
    return { ns: ns, end: pos };
  }

  // ทุกมาตราที่อ้างในข้อความ ตามลำดับ ไม่ซ้ำ → [{code, n}] (code '' = ไม่รู้ประมวล)
  function extractSections(text) {
    var t = arabic(text == null ? '' : String(text)), out = [], seen = {}, cur = '';
    var re = new RegExp(TOKEN_SRC, 'g'), m;
    function add(code, ns) {
      ns.forEach(function (n) {
        var k = code + ':' + n;
        if (!seen[k]) { seen[k] = 1; out.push({ code: code, n: n }); }
      });
    }
    while ((m = re.exec(t))) {
      var at = m.index, end = at + m[0].length, list = null, code = cur;
      if (m[1]) {
        var al = aliasAt(m[0]);
        // ชื่อย่อไม่มีจุดที่ติดท้ายคำไทย ("สปอ") ไม่ใช่ชื่อประมวล
        if (!al || (isThai(t.charAt(at - 1)) && m[0].indexOf('.') < 0 && m[0].length <= 8)) { re.lastIndex = at + 1; continue; }
        cur = code = al.code;
        list = parseList(t, end); // "ปพพ 150"
      } else if (m[2]) {
        if (m[2] === 'ม.' && isThai(t.charAt(at - 1))) { re.lastIndex = at + 1; continue; }
        list = parseList(t, end);
      } else {
        if (cur !== 'ethics') continue;
        list = parseList(t, end);
      }
      if (!list) continue;
      // ประมวลที่ตามหลัง: "มาตรา 150 แห่ง ป.พ.พ." / "ม.150 ปพพ" (ไม่มีคำเชื่อมใช้ได้เฉพาะเมื่อยังไม่รู้ประมวล)
      var tr = TRAIL.exec(t.slice(list.end)), after = aliasAt(t.slice(list.end + tr[0].length));
      if (after && (tr[1] || !cur)) cur = code = after.code;
      add(code, list.ns);
      re.lastIndex = list.end;
    }
    return out;
  }

  function parseSectionRef(text, dflt) {
    if (typeof text !== 'string') return null;
    var d = CODE_IDS.indexOf(dflt) >= 0 ? dflt : '';
    var list = extractSections(text);
    if (list.length) return { code: list[0].code || d, n: list[0].n };
    var m = new RegExp('^' + N_SRC + '\\s*$').exec(arabic(text).trim());
    return m ? { code: d, n: canonN(m) } : null;
  }
  function refKey(r) { return r && CODE_IDS.indexOf(r.code) >= 0 && new RegExp('^' + N_CANON + '$').test(r.n) ? r.code + ':' + r.n : ''; }

  /* ── ฎีกา ── */
  var DEKA_NO = [
    { court: 'ฎีกา', re: /(?:คำพิพากษา(?:ศาล)?ฎีกา|ฎีกา|ฎ\.)\s*(?:ที่)?\s*(\d{1,6})\s*\/\s*(\d{4})/ },
    { court: 'รธน', re: /คำวินิจฉัยศาลรัฐธรรมนูญ\s*(?:ที่)?\s*(\d{1,6})\s*\/\s*(\d{4})/ },
    { court: 'ปค', re: /(?:คำสั่ง|คำพิพากษา)ศาลปกครอง(?:สูงสุด)?\s*(?:ที่)?\s*(?:[อฟ]\.\s*)?(\d{1,6})\s*\/\s*(\d{4})/ }
  ];
  function validYear(y) { return /^\d{4}$/.test(y) && +y >= 2400 && +y <= 2700; }
  function dekaId(no, year, court) {
    if (!/^\d{1,6}$/.test(String(no)) || !validYear(String(year))) return '';
    var p = COURTS[court || 'ฎีกา'];
    return p == null ? '' : 'dk-' + (p ? p + '-' : '') + no + '-' + year;
  }
  // แฮช 53 บิต (cyrb53) → base36 — สูตรเดียวกับ lang-calc.js
  function hash53(s) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  // ข้อความฎีกาที่วาง → ช่องให้ผู้ใช้ตรวจก่อนบันทึก · text = ข้อความเดิมทุกตัวอักษร (ไม่ตัด ไม่ย่อ)
  function parseDeka(text) {
    var orig = text == null ? '' : String(text), t = arabic(orig);
    var best = null;
    DEKA_NO.forEach(function (p) {
      var m = p.re.exec(t);
      if (m && validYear(m[2]) && (!best || m.index < best.at)) best = { at: m.index, no: m[1], year: m[2], court: p.court };
    });
    var secs = extractSections(t), keys = [], bare = [], count = {}, first = {};
    secs.forEach(function (s, i) {
      if (!s.code) { if (bare.indexOf(s.n) < 0) bare.push(s.n); return; }
      keys.push(s.code + ':' + s.n);
      count[s.code] = (count[s.code] || 0) + 1;
      if (first[s.code] == null) first[s.code] = i;
    });
    var top = '';
    Object.keys(count).forEach(function (c) {
      if (!top || count[c] > count[top] || (count[c] === count[top] && first[c] < first[top])) top = c;
    });
    var norm = t.replace(/\s+/g, ' ').trim();
    var id = best ? dekaId(best.no, best.year, best.court) : (norm ? 'dk-h' + hash53(norm) : '');
    return {
      no: best ? best.no : '', year: best ? best.year : '', court: best ? best.court : 'ฎีกา', id: id,
      sections: keys, bare: bare, subject: top ? CODES[CODE_IDS.indexOf(top)].subject : '', text: orig
    };
  }

  function cleanDeka(d) {
    if (!isObj(d) || typeof d.id !== 'string' || !DK_RE.test(d.id)) return null;
    if (typeof d.text !== 'string' || !d.text.trim()) return null;
    var secs = [];
    (Array.isArray(d.sections) ? d.sections : []).forEach(function (s) {
      if (typeof s === 'string' && REF_RE.test(s) && secs.indexOf(s) < 0 && secs.length < 300) secs.push(s);
    });
    var tags = [];
    (Array.isArray(d.tags) ? d.tags : []).forEach(function (g) {
      var s = str(g, 50);
      if (s && tags.indexOf(s) < 0 && tags.length < 30) tags.push(s);
    });
    var url = str(d.url, 2000);
    return {
      v: 1, id: d.id,
      no: /^\d{1,6}$/.test(d.no) ? d.no : '', year: validYear(d.year) ? d.year : '',
      court: Object.prototype.hasOwnProperty.call(COURTS, d.court) ? d.court : 'ฎีกา',
      issue: str(d.issue, MAX_NOTE), rule: str(d.rule, MAX_NOTE), sections: secs,
      subject: SUBJECT_IDS.indexOf(d.subject) >= 0 ? d.subject : '',
      text: d.text.slice(0, MAX_DEKA_TEXT), url: /^https?:\/\//i.test(url) ? url : '', tags: tags,
      createdAt: num(d.createdAt) || 0, updatedAt: num(d.updatedAt) || 0
    };
  }

  /* ── เติมคำ (cloze) ── */
  var NUMW = '(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ยี่|เอ็ด|ร้อย|พัน|หมื่น|แสน|ล้าน)+';
  var UNIT = '(?:ปี|เดือน|สัปดาห์|วัน|ชั่วโมง|นาที)';
  var DIGITS = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
  var KINDS = [
    { kind: 'time', src: '(?:' + DIGITS + '\\s*|' + NUMW + '\\s*)' + UNIT },
    { kind: 'num', src: DIGITS + '(?:\\s*(?:บาท|เท่า|คน|ครั้ง))?' },
    { kind: 'void', src: 'โมฆียะ|โมฆะ', word: true },
    { kind: 'modal', src: 'ต้อง|อาจ', word: true }
  ];
  function wordBounds(t, opts) {
    if ((opts && opts.noSegmenter) || typeof Intl === 'undefined' || !Intl.Segmenter) return null;
    var b = {};
    try {
      var it = new Intl.Segmenter('th', { granularity: 'word' }).segment(t);
      var arr = Array.from ? Array.from(it) : [];
      arr.forEach(function (s) { b[s.index] = 1; b[s.index + s.segment.length] = 1; });
    } catch (e) { return null; }
    return b;
  }
  // ใช้ทั้งมี/ไม่มีตัวตัดคำ (ICU ตัด "ถูกต้อง" เป็น ถูก|ต้อง): คำต้องไม่ต่อด้วยสระตาม/วรรณยุกต์ (อาจารย์) และ "ต้อง" ไม่อยู่ใน "ถูกต้อง"
  function fallbackWord(t, i, len) {
    if (/[ะ-ฺๅ-๎]/.test(t.charAt(i + len))) return false;
    return !(t.substr(i, len) === 'ต้อง' && t.slice(Math.max(0, i - 3), i) === 'ถูก');
  }

  // คำที่ควรซ่อน เรียง ระยะเวลา > ตัวเลข > โมฆะ/โมฆียะ > ต้อง/อาจ แล้วตามตำแหน่ง · ไม่ซ้อนกัน → [{t, i, kind}]
  function clozeCandidates(text, opts) {
    var orig = text == null ? '' : String(text), t = arabic(orig), bounds = wordBounds(t, opts), taken = [], out = [];
    KINDS.forEach(function (k) {
      var re = new RegExp(k.src, 'g'), m;
      while ((m = re.exec(t))) {
        var i = m.index, len = m[0].length;
        if (k.word && (!fallbackWord(t, i, len) || (bounds && !(bounds[i] && bounds[i + len])))) continue;
        if (taken.some(function (r) { return i < r[1] && i + len > r[0]; })) continue;
        taken.push([i, i + len]);
        out.push({ t: orig.substr(i, len), i: i, kind: k.kind });
      }
    });
    return out;
  }

  // ซ่อน 1–3 คำ: คำที่ผู้ใช้ไฮไลต์ (opts.words) ก่อน แล้วเติมจาก clozeCandidates → {cloze, parts, masked} | null
  function clozeCard(text, opts) {
    opts = opts || {};
    var t = text == null ? '' : String(text);
    var max = Math.max(1, Math.min(MAX_CLOZE, Math.round(+opts.max) || MAX_CLOZE)), picks = [];
    function free(i, len) { return !picks.some(function (p) { return i < p.i + p.t.length && i + len > p.i; }); }
    (Array.isArray(opts.words) ? opts.words : []).forEach(function (w) {
      if (typeof w !== 'string' || !w || picks.length >= max) return;
      var i = t.indexOf(w);
      if (i >= 0 && free(i, w.length)) picks.push({ t: w, i: i });
    });
    clozeCandidates(t, opts).forEach(function (c) {
      if (picks.length < max && free(c.i, c.t.length)) picks.push({ t: c.t, i: c.i });
    });
    if (!picks.length) return null;
    picks.sort(function (a, b) { return a.i - b.i; });
    var parts = [], pos = 0;
    picks.forEach(function (p, g) {
      if (p.i > pos) parts.push({ t: t.slice(pos, p.i) });
      parts.push({ gap: g, t: p.t });
      pos = p.i + p.t.length;
    });
    if (pos < t.length) parts.push({ t: t.slice(pos) });
    return {
      cloze: picks.map(function (p) { return p.t; }), parts: parts,
      masked: parts.map(function (p) { return p.gap != null ? '[___]' : p.t; }).join('')
    };
  }

  /* ── การ์ด ── */
  // {code, n, type:'a'|'b'|'c'} → 'st-ppk-150-a' · {no, year, court?} → 'dk-1234-2560' · ผิดรูปแบบ = ''
  function cardId(o) {
    if (!isObj(o)) return '';
    if (o.no != null) return dekaId(String(o.no), String(o.year), o.court);
    var k = refKey(o);
    return k && /^[abc]$/.test(o.type) ? 'st-' + o.code + '-' + o.n + '-' + o.type : '';
  }
  function cleanCloze(a) {
    return Array.isArray(a) ? a.filter(function (w) { return typeof w === 'string' && w.trim(); })
      .map(function (w) { return w.slice(0, 200); }).slice(0, MAX_CLOZE) : [];
  }
  // ใหม่ = ยังไม่มีฟิลด์ FSRS, dueAt = ตอนสร้าง · สร้างซ้ำ/แก้หน้าการ์ด → ส่งการ์ดเดิมเข้า existing (ไม่ล้างตารางทบทวน)
  function makeCard(spec, now, existing) {
    var id = cardId(spec);
    if (!id) return null;
    var c = Object.assign({}, existing || {}), dk = id.indexOf('dk-') === 0;
    c.id = id; c.kind = dk ? 'dk' : 'st'; c.ref = dk ? id : spec.code + ':' + spec.n;
    var front = str(spec.front, MAX_FRONT), cloze = cleanCloze(spec.cloze);
    if (front) c.front = front;
    if (cloze.length) c.cloze = cloze;
    if (!existing) { c.createdAt = now; c.dueAt = now; }
    return c;
  }
  function cleanCard(c) {
    if (!isObj(c) || typeof c.id !== 'string') return null;
    var st = ST_RE.exec(c.id), hl = HL_RE.exec(c.id), kind = st ? 'st' : hl ? 'hl' : DK_RE.test(c.id) ? 'dk' : '';
    if (!kind || c.kind !== kind || c.ref !== (st ? st[1] + ':' + st[2] : hl ? 'mk-' + hl[1] : c.id) || num(c.dueAt) == null) return null;
    var o = { id: c.id, kind: kind, ref: c.ref };
    var front = str(c.front, MAX_FRONT), cloze = cleanCloze(c.cloze);
    if (front) o.front = front;
    if (cloze.length) o.cloze = cloze;
    if (hl) {
      var back = txt(c.back, MAX_QUOTE), sub = str(c.sub, 600);
      if (!front || !back.trim()) return null;
      o.back = back;
      if (sub) o.sub = sub;
    }
    ['createdAt', 'stability', 'difficulty', 'lastReview', 'dueAt'].forEach(function (k) { if (num(c[k]) != null) o[k] = c[k]; });
    ['reps', 'lapses', 'srsIdx'].forEach(function (k) { if (num(c[k]) != null && c[k] >= 0 && c[k] % 1 === 0) o[k] = c[k]; });
    return o;
  }

  function cleanStars(m) {
    var o = {};
    if (!isObj(m)) return o;
    Object.keys(m).forEach(function (k) {
      var v = m[k];
      if (REF_RE.test(k) && isObj(v) && num(v.at) != null) o[k] = { at: v.at };
    });
    return o;
  }
  function cleanTrack(t) {
    t = isObj(t) ? t : {};
    var n = Math.round(Number(t.newPerDay));
    return { v: 1, exam: EXAMS.indexOf(t.exam) >= 0 ? t.exam : '', newPerDay: isFinite(n) && t.newPerDay != null ? Math.max(1, Math.min(50, n)) : 10 };
  }

  // ── ชุดตัวบท law-packs (ROADMAP แถว 9c · แบบ 5.4/5.5) ─────────────────────────────────────────
  // ไฟล์ law-packs/<code>-<hash>.json.gz จาก tools/law-data: {v:1, code, name, src, asOf, s:[{n, b, t, f?}], x?:[{h, t}]}
  // f = เชิงอรรถของมาตรา (ประวัติการแก้ไข) · x = ส่วนท้าย (บัญชี/อัตราท้ายพระราชบัญญัติ — เป็นตัวบท)
  // กฎ 5.0 ห้ามย่อ: preparePack ไม่ตัดข้อความ — รายการที่ผิดรูปแบบหรือยาวเกินเพดานถูกทิ้งทั้งรายการ ไม่ถูกตัดสั้น
  var MAX_PACK_SECTIONS = 6000, MAX_SECTION_TEXT = 100000, MAX_PACK_HEAD = 500, MAX_PACK_SRC = 500;
  var N_ONLY = new RegExp('^' + N_CANON + '$');

  // ชื่อไฟล์จาก index.json ใช้ได้เฉพาะรูป <code>-<hex>.json(.gz) ของรหัสนั้น (กันข้อมูลชี้ไปที่อื่น)
  function packFile(index, code) {
    if (CODE_IDS.indexOf(code) < 0) return null;
    var p = index && isObj(index.packs) && Object.prototype.hasOwnProperty.call(index.packs, code) ? index.packs[code] : null;
    var f = p && typeof p.file === 'string' ? p.file : '';
    return new RegExp('^' + code + '-[0-9a-f]{6,64}\\.json(\\.gz)?$').test(f) ? 'law-packs/' + f : null;
  }
  function isGzip(bytes) { return !!bytes && bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b; }

  function textOk(v, max) { return typeof v === 'string' && v.length > 0 && v.length <= max; }
  // ข้อมูลภายนอก → ชุดที่ใช้ได้ หรือ null (รุ่น/รหัสไม่ตรง/ไม่มีมาตราที่ใช้ได้)
  // ชื่อมาจาก CODES (ไม่เชื่อชื่อในไฟล์) · มาตราซ้ำเก็บตัวแรก · ลำดับคงตามไฟล์ · byN = ดัชนีเลขมาตรา → ลำดับใน s
  function preparePack(raw, code) {
    if (!isObj(raw) || raw.v !== 1 || CODE_IDS.indexOf(raw.code) < 0 || (code && raw.code !== code) || !Array.isArray(raw.s)) return null;
    var c = CODES[CODE_IDS.indexOf(raw.code)];
    var s = [], byN = Object.create(null);
    for (var i = 0; i < raw.s.length && s.length < MAX_PACK_SECTIONS; i++) {
      var r = raw.s[i];
      if (!isObj(r) || typeof r.n !== 'string' || !N_ONLY.test(r.n) || byN[r.n] != null || !textOk(r.t, MAX_SECTION_TEXT)) continue;
      var o = { n: r.n, b: typeof r.b === 'string' ? r.b.slice(0, MAX_PACK_HEAD) : '', t: r.t };
      if (Array.isArray(r.f)) {
        var f = r.f.filter(function (x) { return textOk(x, MAX_NOTE); });
        if (f.length) o.f = f;
      }
      byN[r.n] = s.length;
      s.push(o);
    }
    if (!s.length) return null;
    var pack = { v: 1, code: c.code, name: c.name, src: str(raw.src, MAX_PACK_SRC),
      asOf: /^\d{4}-\d{2}-\d{2}$/.test(raw.asOf) ? raw.asOf : '', s: s, byN: byN };
    if (Array.isArray(raw.x)) {
      var x = raw.x.filter(function (e) { return isObj(e) && textOk(e.h, MAX_PACK_HEAD) && textOk(e.t, MAX_SECTION_TEXT); })
        .map(function (e) { return { h: e.h, t: e.t }; });
      if (x.length) pack.x = x;
    }
    return pack;
  }

  // ข้อความค้นที่เป็นเลขมาตราล้วน ("150", "ม. 150", "มาตรา ๑๕๐", "ข้อ 21", "s.150", "section 150") → {n, word: มีคำนำหน้า} | null
  var SEC_WORD = 'มาตรา|ม\\.?|ข้อ|sections?|sec\\.?|s\\.?';
  var SEC_Q = new RegExp('^\\s*(' + SEC_WORD + ')?\\s*' + N_SRC + '\\s*$', 'i');
  function secQuery(q) {
    var m = typeof q === 'string' ? SEC_Q.exec(arabic(q)) : null;
    return m ? { n: canonN(m.slice(1)), word: !!m[1] } : null;
  }
  /* ตัวค้นคำที่ใช้ร่วมทุกช่องค้นของหน้าเรียนกฎหมาย: matcher(คำค้น) → fn(ข้อความ) → {at, len} | null (คำค้นว่าง = null)
     เลขไทย = อารบิก ไม่สนตัวพิมพ์/จำนวนช่องว่าง · เลขต้น/ท้ายคำค้นตรงทั้งเลข (150 ≠ 1505)
     เลขมาตรามีคำนำหน้า = ทุกจุดที่อ้างมาตรานั้น ไม่ว่าเขียนแบบไหน รวมในรายการ ("มาตรา 149, 150") · ไม่ใช่ 150/1 หรือ 150 ทวิ */
  var SEC_AT = new RegExp('(^|[^a-z' + THAI + '])(มาตรา|ม\\.|ข้อ|sections?|sec\\.|s\\.)|มาตรา|ข้อ', 'gi');
  function matcher(q) {
    if (typeof q !== 'string' || !q.trim()) return null;
    var fold = function (t) { return arabic(t).toLowerCase(); }, sq = secQuery(q);
    if (sq && sq.word) return function (text) {
      var t = fold(text), m;
      SEC_AT.lastIndex = 0;
      while ((m = SEC_AT.exec(t))) {
        var end = m.index + m[0].length, list = parseList(t, end);
        if (!list) continue;
        if (list.ns.indexOf(sq.n) >= 0) { var at = m.index + (m[1] || '').length; return { at: at, len: list.end - at }; }
        SEC_AT.lastIndex = list.end;
      }
      return null;
    };
    var src = sq ? sq.n.replace(/([ก-๎]+)/, ' $1').replace('/', ' / ').trim().split(/\s+/).map(esc).join('\\s*') : fold(q).trim().split(/\s+/).map(esc).join('\\s+');
    var lead = /^\s*[0-9]/.test(arabic(q)) ? '(^|[^0-9.,]|[^0-9][.,])' : '()';
    // เลขเดี่ยว: ไม่ใช่ส่วนของจำนวนเงิน (150,000) หรือมาตราอื่น (150/1, 150 ทวิ) แต่เป็นเลขฎีกาได้ (150/2550)
    var tail = /[0-9]\s*$/.test(arabic(q)) ? '(?![0-9]|[.,][0-9]' + (sq && /^\d+$/.test(sq.n) ? '|\\s*\\/\\s*\\d{1,3}(?!\\d)|\\s*(?:' + SUFFIX + ')(?![' + THAI + '])' : '') + ')' : '';
    var re = new RegExp(lead + '(' + src + ')' + tail);
    return function (text) {
      var m = re.exec(fold(text));
      return m ? { at: m.index + m[1].length, len: m[2].length } : null;
    };
  }

  // เลขที่ผู้ใช้พิมพ์ ("๑๕๐", "150 / 1", "7 ทวิ", "มาตรา 52", "ข้อ 21") → เลขแบบ canon หรือ ''
  function packN(q, code) {
    if (typeof q !== 'string') return '';
    var r = parseSectionRef(q, code) || secQuery(q);
    return r && (!r.code || r.code === code) && N_ONLY.test(r.n) ? r.n : '';
  }
  function findSection(pack, n) {
    if (!pack || !pack.byN) return null;
    var k = packN(String(n == null ? '' : n), pack.code);
    return k && pack.byN[k] != null ? pack.s[pack.byN[k]] : null;
  }

  /* ย่อหน้าไหนในบทเรียนเป็น "ตัวบท" (แถว 47) — ตัดสินจากข้อความที่ตรงกับชุดตัวบทเท่านั้น ไม่เดาจากคำว่า "มาตรา"
     blocks = [{t: ข้อความ, h: เป็นหัวข้อ}] เรียงตามเนื้อหา · packs = ชุดของวิชา → ลำดับเดียวกัน: null | {code, n, len}
       len = จำนวนตัวอักษรของ "มาตรา N" ต้นย่อหน้า (0 = วรรคต่อ) · หัวข้อ "มาตรา N" ไม่ถูกทำเครื่องหมาย แต่เปิดทางให้ย่อหน้าถัดไป
     เทียบแบบไม่สนช่องว่าง/เลขไทย-อารบิก/เครื่องหมายคำพูด · ไม่ตรง = คำอธิบาย (null) */
  var LAW_HEAD = new RegExp('^\\s*["“]?(มาตรา\\s*' + N_SRC + ')');
  function lawNorm(s) { return arabic(s).replace(/[\s"“”\u200b]/g, ''); }
  function lawQuotes(blocks, packs) {
    var out = blocks.map(function () { return null; }), cur = null, wait = -1; // wait = ย่อหน้าที่มีแต่เลขมาตรา รอข้อความบรรทัดถัดไป
    blocks.forEach(function (b, i) {
      var m = LAW_HEAD.exec(arabic(b.t)), n = m ? canonN(m.slice(1)) : '', body = lawNorm(m ? b.t.slice(m[0].length) : b.t);
      if (m) {
        var secs = packs.map(function (p) { var s = findSection(p, n); return s && { code: p.code, n: n, t: lawNorm(s.t) }; }).filter(Boolean);
        wait = -1;
        if (b.h || !body) { cur = secs; if (!b.h) wait = i; return; }
        cur = secs.filter(function (s) { return s.t === body || (body.length >= 15 && s.t.indexOf(body) >= 0); });
        if (cur.length) out[i] = { code: cur[0].code, n: n, len: m[0].length };
        return;
      }
      if (b.h || !cur || !cur.length) { cur = null; wait = -1; return; }
      cur = cur.filter(function (s) { return s.t === body || (body.length >= 8 && s.t.indexOf(body) >= 0); });
      if (cur.length) {
        out[i] = { code: cur[0].code, n: cur[0].n, len: 0 };
        if (wait >= 0) out[wait] = { code: cur[0].code, n: cur[0].n, len: LAW_HEAD.exec(arabic(blocks[wait].t))[0].length };
      }
      wait = -1;
    });
    return out;
  }

  // ค้นในชุด: เลขมาตรา (ถ้าพิมพ์เป็นเลข) ขึ้นก่อน แล้วค้นคำในข้อความ/หัวหมวด
  // เลขไทย/อารบิกเทียบกันได้ ไม่สนช่องว่างซ้ำ/ตัวพิมพ์ละติน → [{n, b, exact?, at, len, pre, hit, post}] ≤ limit
  function searchPack(pack, q, opts) {
    var out = [];
    if (!pack || !pack.s || typeof q !== 'string' || !q.trim()) return out;
    var limit = opts && opts.limit > 0 ? opts.limit : 50, ctx = opts && opts.ctx > 0 ? opts.ctx : 40;
    // เลขอย่างเดียว ("52", "มาตรา ๕๒", "ข้อ 21") — ข้อความยาวที่มีคำว่ามาตราอยู่กลางประโยคเป็นการค้นคำ
    var hit = q.length <= 24 && (secQuery(q) || /^\s*(?:มาตรา|ม\.|ข้อ)?\s*[0-9๐-๙]/.test(q)) ? findSection(pack, q) : null;
    if (hit) out.push({ n: hit.n, b: hit.b, exact: true, at: 0, len: 0, pre: '', hit: '', post: hit.t.slice(0, ctx * 2) });
    var find = matcher(q.normalize('NFC'));
    for (var i = 0; i < pack.s.length && out.length < limit; i++) {
      var sec = pack.s[i];
      if (hit && sec === hit) continue;
      var t = sec.t, m = find(t); // arabic() เปลี่ยนเลขทีละตัว — ตำแหน่งตรงกับข้อความเดิม
      if (!m) {
        if (find(sec.b)) out.push({ n: sec.n, b: sec.b, at: 0, len: 0, pre: '', hit: '', post: t.slice(0, ctx * 2) });
        continue;
      }
      out.push({ n: sec.n, b: sec.b, at: m.at, len: m.len,
        pre: t.slice(Math.max(0, m.at - ctx), m.at), hit: t.substr(m.at, m.len), post: t.substr(m.at + m.len, ctx) });
    }
    return out;
  }

  // ── ท่องมาตรา (ROADMAP แถว 9d/9e · แบบ 5.2) ─────────────────────────────────────────────────────
  var DAY = 86400000;
  // 'lawyer','52' → 'พ.ร.บ.ทนายความ มาตรา 52' (bare = 'มาตรา 52') · ข้อบังคับใช้ "ข้อ" · รหัสไม่รู้จัก = ''
  function secLabel(code, n, bare) {
    var c = CODES[CODE_IDS.indexOf(code)];
    return c ? (bare ? '' : c.short + ' ') + (c.unit || 'มาตรา') + ' ' + n : '';
  }
  // มาตราที่ติดดาว → การ์ด ก (เลข→หลัก) · ข (เติมคำ — เฉพาะเมื่อมีคำให้ซ่อน) · ค (หลัก→เลข)
  // ถึงกำหนดทยอยวันละแบบ (ไม่ให้ 3 ใบของมาตราเดียวโผล่ติดกัน) · existing = {id: การ์ดเดิม} → ไม่ล้างตารางทบทวน
  function starCards(code, sec, now, existing) {
    if (!sec || typeof sec.t !== 'string' || CODE_IDS.indexOf(code) < 0) return [];
    var out = [], ex = isObj(existing) ? existing : {}, cz = clozeCard(sec.t);
    ['a', 'b', 'c'].forEach(function (type, i) {
      if (type === 'b' && !cz) return;
      var spec = { code: code, n: sec.n, type: type, cloze: type === 'b' ? cz.cloze : null };
      var id = cardId(spec), old = id && Object.prototype.hasOwnProperty.call(ex, id) ? ex[id] : null;
      var c = makeCard(spec, now, old || null);
      if (!c) return;
      if (!old) c.dueAt = now + i * DAY;
      out.push(c);
    });
    return out;
  }
  // หน้าการ์ดมาตรา (review.html) จากชุดตัวบท — ข้อความเต็มไม่ตัด · ไม่มีมาตรานั้นในชุด = null
  function cardFace(card, pack) {
    var st = card && typeof card.id === 'string' ? ST_RE.exec(card.id) : null;
    if (!st || !pack || pack.code !== st[1]) return null;
    var sec = findSection(pack, st[2]);
    if (!sec) return null;
    var label = secLabel(st[1], sec.n), t = sec.t, sub = sec.b || '';
    if (st[3] === 'a') return { front: label, back: t, sub: sub };
    if (st[3] === 'c') return { front: card.front || t, back: label, sub: sub };
    var words = (card.cloze || []).filter(function (w) { return t.indexOf(w) >= 0; });
    var cz = clozeCard(t, { words: words, max: words.length || MAX_CLOZE }) || clozeCard(t);
    if (!cz) return { front: label, back: t, sub: sub };
    return { front: cz.masked, back: cz.cloze.join(' · ') + '\n\n' + t, sub: sub };
  }

  /* ── เนื้อหาส่วนตัวใน R2 ns law (แถว 9h · docs/law-classroom-design.md 5.6) — ข้อมูลจากเซิร์ฟเวอร์ผ่าน clean ก่อนใช้เสมอ
     ไม่ตัด/ย่อข้อความ (กฎ 5.0) — ทิ้งเฉพาะรายการที่รูปแบบผิด
     ดัชนี (index.json.gz, ref 'index'): { v:1, at, courses:{ <sid>: { summary?: id, full?: id } },
                                       subjects:[{ name, files:[{ id, src, pages, chars, ocr:[หน้า] }] }] }
     ชุดวิชา (<sid>.json.gz): { v:1, subject, kind:'summary'|'full', lesson:{ groups:[{label,count}], parts:[{title,md}] },
                              topics:{ เลขหัวข้อ: ชื่อ }, exam:[{ topic?, q, a }], drill:[{ scenario, answer, why }],
                              write?:[{ id, group, title, facts, tasks:[{ title, points?, answer }] }] } (สอบเขียน) */
  var FILE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/, SID_RE = /^[a-z][a-z0-9-]{0,31}$/;
  function str(v) { return typeof v === 'string' ? v : ''; }
  function nat(v) { return typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0; }
  function cleanContentIndex(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
    var courses = {};
    if (raw.courses && typeof raw.courses === 'object') Object.keys(raw.courses).forEach(function (sid) {
      var c = raw.courses[sid];
      if (!SID_RE.test(sid) || !c || typeof c !== 'object') return;
      var o = {};
      if (FILE_ID_RE.test(str(c.summary))) o.summary = c.summary;
      if (FILE_ID_RE.test(str(c.full))) o.full = c.full;
      if (o.summary || o.full) courses[sid] = o;
    });
    var subjects = (Array.isArray(raw.subjects) ? raw.subjects : []).filter(function (s) { return s && typeof s === 'object'; }).map(function (s) {
      var o = {
        name: str(s.name),
        files: (Array.isArray(s.files) ? s.files : []).filter(function (f) { return f && FILE_ID_RE.test(str(f.id)) && str(f.src); }).map(function (f) {
          return { id: f.id, src: f.src, pages: nat(f.pages), chars: nat(f.chars), ocr: (Array.isArray(f.ocr) ? f.ocr : []).filter(function (n) { return nat(n) > 0; }) };
        })
      };
      if (FILE_ID_RE.test(str(s.outline))) o.outline = s.outline; // โครงบทเรียนของวิชา (ด่าน A)
      return o;
    }).filter(function (s) { return s.files.length; });
    return { v: 1, at: str(raw.at), courses: courses, subjects: subjects };
  }
  function cleanCourse(raw, sid) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || raw.subject !== sid) return null;
    var L = raw.lesson && typeof raw.lesson === 'object' ? raw.lesson : {};
    var parts = (Array.isArray(L.parts) ? L.parts : []).filter(function (p) { return p && str(p.title) && str(p.md); })
      .map(function (p) { return { title: p.title, md: p.md }; });
    var groups = (Array.isArray(L.groups) ? L.groups : []).filter(function (g) { return g && str(g.label) && nat(g.count) > 0; })
      .map(function (g) { return { label: g.label, count: nat(g.count) }; });
    var topics = {};
    if (raw.topics && typeof raw.topics === 'object') Object.keys(raw.topics).forEach(function (k) {
      if (/^\d{1,3}$/.test(k) && str(raw.topics[k])) topics[k] = raw.topics[k];
    });
    var exam = (Array.isArray(raw.exam) ? raw.exam : []).filter(function (q) { return q && str(q.q) && str(q.a); }).map(function (q) {
      var o = { q: q.q, a: q.a };
      if (nat(q.topic) > 0) o.topic = nat(q.topic);
      return o;
    });
    var drill = (Array.isArray(raw.drill) ? raw.drill : []).filter(function (d) { return d && str(d.scenario) && str(d.answer); })
      .map(function (d) { return { scenario: d.scenario, answer: d.answer, why: str(d.why) }; });
    var seen = {};
    var write = (Array.isArray(raw.write) ? raw.write : []).map(function (w) {
      if (!w || !/^[a-z0-9-]{1,40}$/.test(str(w.id)) || seen[w.id] || !str(w.title) || !str(w.facts)) return null;
      var tasks = (Array.isArray(w.tasks) ? w.tasks : []).filter(function (t) { return t && str(t.title) && str(t.answer); }).map(function (t) {
        var o = { title: t.title, answer: t.answer };
        if (nat(t.points) > 0) o.points = nat(t.points);
        if (/^[a-z]{2,12}$/.test(str(t.form))) o.form = t.form;
        return o;
      });
      if (!tasks.length) return null;
      seen[w.id] = 1;
      return { id: w.id, group: str(w.group), title: w.title, facts: w.facts, tasks: tasks };
    }).filter(Boolean);
    // ตาราง/แผนภูมิของวิชา: { key (ตรง @image ในเนื้อหา): { w, h, p: [[d, fill, stroke, sw]], r: [[x, y, size, bold, w, text]] } }
    // หน้าเว็บวาดเป็น SVG — d ต้องเป็นคำสั่ง M/L/C/Z กับตัวเลขเท่านั้น (ใส่ลง attribute ตรงๆ) · สี = รหัสในชุดที่กำหนด · ผิดรูปแบบ = ทิ้งทั้งภาพ
    var figs = {};
    var num = function (v) { return typeof v === 'number' && isFinite(v) && v >= -100 && v <= 5000; };
    if (raw.figs && typeof raw.figs === 'object' && !Array.isArray(raw.figs)) Object.keys(raw.figs).forEach(function (k) {
      var f = raw.figs[k];
      if (!/^[a-z0-9_-]{1,40}$/.test(k) || !f || typeof f !== 'object' || !num(f.w) || !num(f.h) || f.w <= 0 || f.h <= 0 || !Array.isArray(f.p) || !Array.isArray(f.r)) return;
      var okP = f.p.every(function (p) {
        return Array.isArray(p) && typeof p[0] === 'string' && /^[MLCZ0-9. -]{1,20000}$/.test(p[0]) && /^[sak]?$/.test(str(p[1])) && /^[kl]?$/.test(str(p[2])) && num(p[3]);
      });
      var okR = f.r.every(function (r) {
        return Array.isArray(r) && num(r[0]) && num(r[1]) && num(r[2]) && (r[3] === 0 || r[3] === 1) && num(r[4]) && str(r[5]) && r[5].length <= 500;
      });
      if (okP && okR) figs[k] = { w: f.w, h: f.h, p: f.p.map(function (p) { return [p[0], str(p[1]), str(p[2]), p[3]]; }), r: f.r.map(function (r) { return r.slice(0, 6); }) };
    });
    // คู่คำศัพท์จากเอกสาร (วิชาภาษาอังกฤษ — แถว 9g11): [{ q: คำอังกฤษ, a: คำแปล }] → ปุ่มสร้าง flashcard เดิม (สมุดโน้ต) · ยาวเกิน/ว่าง = ทิ้งรายการ
    var cards = (Array.isArray(raw.cards) ? raw.cards : []).filter(function (c) {
      return c && str(c.q).trim() && str(c.a).trim() && c.q.length <= 300 && c.a.length <= 600;
    }).map(function (c) { return { q: c.q, a: c.a }; });
    var out = { v: 1, subject: sid, kind: raw.kind === 'full' ? 'full' : 'summary', lesson: { groups: groups, parts: parts }, topics: topics, exam: exam, drill: drill, write: write, figs: figs, cards: cards };
    var scope = cleanScope(raw.scope);
    if (scope) out.scope = scope;
    // ภาพประกอบบทเรียน (แถว 9g13): pics[img-…] = { id (ไฟล์ R2 ns law), alt, cap, w, h } — ตรง "@image img-…" ในเนื้อหา · ไม่มี id/ผิดรูป = ทิ้ง
    var pics = {};
    if (raw.pics && typeof raw.pics === 'object' && !Array.isArray(raw.pics)) Object.keys(raw.pics).forEach(function (k) {
      var x = raw.pics[k];
      if (!/^img-[a-z0-9-]{1,36}$/.test(k) || !x || typeof x !== 'object' || !/^[A-Za-z0-9_-]{8,64}$/.test(str(x.id))) return;
      var w = nat(x.w), h = nat(x.h);
      pics[k] = { id: x.id, alt: str(x.alt).slice(0, 200), cap: str(x.cap).slice(0, 200), w: w > 0 && w <= 8000 ? w : 0, h: h > 0 && h <= 8000 ? h : 0 };
    });
    if (Object.keys(pics).length) out.pics = pics;
    return out;
  }
  /* ขอบเขตสอบ + มาตราสำคัญ (แถว 9g10) — course.scope มาจากเอกสารของสถาบันกวดวิชา จึงอยู่นอก repo (R2 กับเนื้อหาวิชา)
     { v:1, src, note, items:[{ no, t, d:[บรรทัดขอบเขต], r:[{c, a, b}] ช่วงมาตราในแท็บตัวบท, s? วิชาอื่นที่มีบทเรียนข้อนี้,
       k:[{c, n, l?, h?}] มาตราสำคัญ (h = ออกข้อสอบบ่อย), tp?:[{t, k:[{c, n, l?}], x?}] หัวข้อย่อย (x = ข้อสอบเก่าที่อ้าง) }] }
     ผิดรูปแบบ = ทิ้งเฉพาะรายการนั้น · ไม่มีข้อใดเหลือ = null (หน้าเว็บซ่อนแท็บขอบเขตสอบ) */
  var SCOPE_N = new RegExp('^' + N_CANON + '$'), SCOPE_C = /^[a-z][a-z0-9]{1,11}$/;
  function scopeKeys(a, withH) {
    return (Array.isArray(a) ? a : []).filter(function (k) { return k && SCOPE_C.test(str(k.c)) && SCOPE_N.test(str(k.n)); }).slice(0, 400).map(function (k) {
      var o = { c: k.c, n: k.n };
      if (str(k.l) && k.l.length <= 60) o.l = k.l;
      if (withH && k.h === 1) o.h = 1;
      return o;
    });
  }
  function cleanScope(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.items)) return null;
    var items = raw.items.slice(0, 20).map(function (it) {
      if (!it || !str(it.no) || it.no.length > 10 || !str(it.t) || it.t.length > 200) return null;
      var o = { no: it.no, t: it.t,
        d: (Array.isArray(it.d) ? it.d : []).filter(function (x) { return str(x) && x.length <= 400; }).slice(0, 12),
        r: (Array.isArray(it.r) ? it.r : []).filter(function (x) { return x && SCOPE_C.test(str(x.c)) && SCOPE_N.test(str(x.a)) && SCOPE_N.test(str(x.b)); })
          .slice(0, 4).map(function (x) { return { c: x.c, a: x.a, b: x.b }; }),
        k: scopeKeys(it.k, true) };
      if (/^[a-z0-9-]{1,32}$/.test(str(it.s))) o.s = it.s;
      var tp = (Array.isArray(it.tp) ? it.tp : []).filter(function (t) { return t && str(t.t) && t.t.length <= 200; }).slice(0, 60).map(function (t) {
        var x = { t: t.t, k: scopeKeys(t.k, false) };
        if (str(t.x) && t.x.length <= 300) x.x = t.x;
        return x;
      });
      if (tp.length) o.tp = tp;
      return o;
    }).filter(Boolean);
    if (!items.length) return null;
    var out = { v: 1, items: items };
    if (str(raw.src) && raw.src.length <= 300) out.src = raw.src;
    if (str(raw.note) && raw.note.length <= 300) out.note = raw.note;
    return out;
  }
  // ลำดับเลขมาตรา: "83อัฏฐ" → [83, 0, 8, 0] · "169/3" → [169, 3, 0, 0] · "172ทวิ/1" → [172, 0, 2, 1]
  var SUF_RANK = { 'ทวิ': 2, 'ตรี': 3, 'จัตวา': 4, 'เบญจ': 5, 'ฉ': 6, 'สัตต': 7, 'อัฏฐ': 8, 'อัฎฐ': 8, 'นว': 9, 'ทศ': 10 };
  function secOrd(n) {
    var m = /^(\d{1,4})(?:\/(\d{1,3}))?(ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|อัฎฐ|นว|ทศ)?(?:\/(\d{1,3}))?$/.exec(str(n));
    return m ? [+m[1], +(m[2] || 0), m[3] ? SUF_RANK[m[3]] : 0, +(m[4] || 0)] : null;
  }
  function secCmp(a, b) { for (var i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }
  function inSecRange(n, a, b) {
    var x = secOrd(n), lo = secOrd(a), hi = secOrd(b);
    return !!(x && lo && hi && secCmp(x, lo) >= 0 && secCmp(x, hi) <= 0);
  }
  // มาตราสำคัญรวมจากขอบเขตของทุกวิชาที่โหลดแล้ว → { 'pvp:4ทวิ': 2 (ออกบ่อย) | 1 }
  function scopeImportant(scopes) {
    var out = {};
    (scopes || []).forEach(function (sc) {
      if (sc && sc.items) sc.items.forEach(function (it) { it.k.forEach(function (k) { var id = k.c + ':' + k.n; out[id] = Math.max(out[id] || 0, k.h ? 2 : 1); }); });
    });
    return out;
  }
  // หัวข้อบทเรียนของแต่ละข้อ: นับเลขมาตราที่อ้างในหัวข้อ ("มาตรา ๑๗๒", "ม.172") ที่อยู่ในช่วงของข้อ (ไม่ดูชื่อประมวล — เนื้อหาไม่ระบุทุกครั้ง)
  //   หัวข้อหนึ่งอยู่ข้อเดียว = ข้อที่อ้างมากที่สุด (≥ 3 ครั้ง; เท่ากัน = ช่วงแคบกว่า) · ข้อที่มีบทเรียนอยู่วิชาอื่น (s) ไม่จับคู่ → [[ดัชนีหัวข้อ], …] ตามลำดับข้อ
  function scopeMatch(parts, items) {
    var out = (items || []).map(function () { return []; });
    (parts || []).forEach(function (p, pi) {
      var t = String(p && p.md || '').replace(/[๐-๙]/g, function (c) { return String(c.charCodeAt(0) - 0x0e50); });
      var ns = [], re = /(?:มาตรา|ม\.)\s*(\d{1,4}(?:\s*\/\s*\d{1,3})?(?:\s*(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|อัฎฐ|นว|ทศ))?)/g, m;
      while ((m = re.exec(t))) ns.push(m[1].replace(/\s+/g, ''));
      var best = -1, bestN = 2, bestSpan = 0, cand = [];
      (items || []).forEach(function (it, ii) {
        if (it.s || !it.r.length) return;
        // ช่วงทั้งฉบับ (ถึงมาตรา ≥ 900 เช่นพระธรรมนูญฯ) นับเลขไม่ได้ (เลขซ้ำกับทุกประมวล) → จับจากชื่อหัวข้อที่มีชื่อข้อ
        if (it.r.some(function (r) { return secOrd(r.b)[0] >= 900; })) { if (String(p && p.title || '').indexOf(it.t) >= 0) { best = ii; bestN = 1e9; } return; }
        var c = ns.filter(function (n) { return it.r.some(function (r) { return inSecRange(n, r.a, r.b); }); }).length;
        var span = it.r.reduce(function (a, r) { return a + secOrd(r.b)[0] - secOrd(r.a)[0]; }, 0);
        cand.push({ ii: ii, c: c, span: span });
      });
      // ข้อที่มีช่วงแคบกว่า (ข้อย่อยในช่วงของข้อใหญ่ เช่น วิ.อาญา ข้อ 6 ม.52–119 ทวิ ใน ข้อ 1–3 ม.1–156) ชนะเมื่ออ้าง ≥ 60% ของข้อที่อ้างมากสุด
      if (bestN < 1e9) {
        var top = cand.reduce(function (a, x) { return x.c > a ? x.c : a; }, 0);
        cand.filter(function (x) { return x.c >= 3 && x.c >= 0.6 * top; }).forEach(function (x) { if (best < 0 || x.span < bestSpan) { best = x.ii; bestSpan = x.span; } });
      }
      if (best >= 0) out[best].push(pi);
    });
    return out;
  }

  /* บทเรียนตามหัวข้อ (ด่าน A — tools/law-content/lessons.mjs) — ทิ้งทั้งรายการที่รูปแบบผิด ไม่ตัดข้อความ
     โครงวิชา (outline.json.gz, subjects[].outline): { v:1, subject, files:[{ id (บทเรียน), k (sha16 ต้นฉบับ), text (ข้อความรายหน้า), src, ch:[{ t, tp:[[id, t, p, c]] }] }] }
     บทเรียนต่อไฟล์ (<sha16>.lesson.json.gz): { v:1, pn:{ หน้า: เลขที่พิมพ์ }, chapters:[{ t, topics:[{ id, t, p, c?, paras:[{ t, p }] }] }] } */
  var TOPIC_ID_RE = /^[a-z0-9-]{1,32}$/;
  function cleanOutline(raw, subject) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || str(raw.subject) !== subject) return null;
    var files = (Array.isArray(raw.files) ? raw.files : []).filter(function (f) { return f && FILE_ID_RE.test(str(f.id)) && str(f.src) && Array.isArray(f.ch); }).map(function (f) {
      var seen = {};
      var ch = f.ch.filter(function (c) { return c && typeof c === 'object' && Array.isArray(c.tp); }).map(function (c) {
        return {
          t: str(c.t),
          tp: c.tp.filter(function (t) {
            if (!Array.isArray(t) || !TOPIC_ID_RE.test(str(t[0])) || seen[t[0]] || nat(t[2]) < 1) return false;
            seen[t[0]] = 1;
            return true;
          }).map(function (t) { return { id: t[0], t: str(t[1]), p: nat(t[2]), c: t[3] === 1 ? 1 : 0 }; })
        };
      }).filter(function (c) { return c.tp.length; });
      return { id: f.id, k: /^[0-9a-f]{16}$/.test(str(f.k)) ? f.k : '', text: FILE_ID_RE.test(str(f.text)) ? f.text : '', src: f.src, ch: ch };
    }).filter(function (f) { return f.ch.length; });
    return files.length ? { v: 1, subject: subject, files: files } : null;
  }
  function cleanLesson(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.chapters)) return null;
    var pn = {};
    if (raw.pn && typeof raw.pn === 'object' && !Array.isArray(raw.pn)) Object.keys(raw.pn).forEach(function (k) {
      if (/^[1-9]\d{0,4}$/.test(k) && /^[0-9๐-๙]{1,4}$/.test(str(raw.pn[k]))) pn[k] = raw.pn[k];
    });
    var seen = {};
    var chapters = raw.chapters.filter(function (c) { return c && typeof c === 'object' && Array.isArray(c.topics); }).map(function (c) {
      return {
        t: str(c.t),
        topics: c.topics.filter(function (t) {
          if (!t || typeof t !== 'object' || !TOPIC_ID_RE.test(str(t.id)) || seen[t.id] || nat(t.p) < 1 || !Array.isArray(t.paras)) return false;
          seen[t.id] = 1;
          return true;
        }).map(function (t) {
          return {
            id: t.id, t: str(t.t), p: nat(t.p), c: t.c === 1 ? 1 : 0,
            paras: t.paras.filter(function (p) { return p && str(p.t) && nat(p.p) > 0; }).map(function (p) { return { t: p.t, p: nat(p.p) }; })
          };
        })
      };
    });
    return { v: 1, pn: pn, chapters: chapters };
  }

  /* ── ไฮไลต์ + คั่นหน้า + ตำแหน่งอ่านค้าง ของโหมดอ่าน (แถว 9g2 S4) — ชั้นแยก ไม่แก้ต้นฉบับ ──
     tanot:law:marks  sync list idField id — 1 ไฮไลต์/คั่นหน้า = 1 แถว:
       { v:1, id 'mk-<base36>', type 'hl'|'bm', mode 'course'|'lessons', sid (วิชาบทสรุป | 'ls:<ชื่อวิชา>'), part (ชื่อหัวข้อ | '<ไฟล์>|<หัวข้อ>'),
         subj, label, crumb (ป้ายตอนแสดง/ส่งออก), color 0|1|2 (hl: warn|info|ok), quote, pre, post (ข้อความก่อน/หลัง ≤ 32), at (ตำแหน่งโดยประมาณ),
         frac (bm: สัดส่วนที่เลื่อน 0–1), note, createdAt, updatedAt }
       ยึดตำแหน่งด้วยข้อความที่อ้าง (locate) ไม่ใช่ offset อย่างเดียว — เนื้อหาเปลี่ยนแล้วหาไม่เจอ = null (หน้าบอก "หาตำแหน่งไม่พบ" ไม่ลบ)
     tanot:law:cards  การ์ดไฮไลต์ { id 'hl-<base36 เดียวกับ mk>', kind 'hl', ref 'mk-…', front, back, sub? } + FSRS (hlCard ไม่ล้าง FSRS)
     tanot:law:pos    sync map  sid → { part, frac, label, at } (ตำแหน่งอ่านค้างข้ามเครื่อง · คีย์เดิม tanot:law:ui ไม่เปลี่ยน) */
  var CTX = 32, MAX_MARKS = 3000;
  function txt(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function cut(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; } // str() ถูกประกาศซ้ำด้านล่าง (ไม่ตัดความยาว) — ส่วนนี้ใช้ตัวนี้แทน
  function goodKey(k) { return typeof k === 'string' && k.length > 0 && k.length <= 400 && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'; }
  function markId(now, rnd) {
    var r = Math.floor((num(rnd) == null ? Math.random() : rnd) * 1679616).toString(36);
    while (r.length < 4) r = '0' + r;
    return 'mk-' + Math.floor(num(now) || 0).toString(36) + r;
  }
  function cleanMark(m) {
    if (!isObj(m) || typeof m.id !== 'string' || !MK_RE.test(m.id)) return null;
    var type = m.type === 'bm' ? 'bm' : m.type === 'hl' ? 'hl' : '';
    var mode = m.mode === 'course' || m.mode === 'lessons' ? m.mode : '';
    if (!type || !mode || !goodKey(m.sid) || !goodKey(m.part)) return null;
    var quote = txt(m.quote, type === 'hl' ? MAX_QUOTE : 200);
    if (type === 'hl' && !quote.trim()) return null;
    var o = { v: 1, id: m.id, type: type, mode: mode, sid: m.sid, part: m.part,
      subj: cut(m.subj, 300), label: cut(m.label, 300), crumb: cut(m.crumb, 300),
      quote: quote, pre: txt(m.pre, CTX), post: txt(m.post, CTX), at: num(m.at) != null && m.at >= 0 ? Math.floor(m.at) : 0 };
    if (type === 'hl') o.color = m.color === 1 || m.color === 2 ? m.color : 0;
    else o.frac = num(m.frac) != null ? Math.max(0, Math.min(1, m.frac)) : 0;
    var note = txt(m.note, MAX_NOTE);
    if (note.trim()) o.note = note;
    o.createdAt = num(m.createdAt) || 0;
    o.updatedAt = num(m.updatedAt) || o.createdAt;
    return o;
  }
  function cleanMarks(a) {
    var seen = {}, out = [];
    (Array.isArray(a) ? a : []).forEach(function (m) { var c = cleanMark(m); if (c && !seen[c.id]) { seen[c.id] = 1; out.push(c); } });
    return out.slice(0, MAX_MARKS);
  }
  /* แก้คำในบทเรียน (แถว 9g16) — tanot:law:fix (sync list) = ชั้นแยกจากต้นฉบับใน R2 แทนคำตอนแสดงเท่านั้น
     { v, id 'fx-…', sid, part ('' = ทั้งวิชา), from (คำเดิม ไม่ว่าง), to ('' = ลบคำ), createdAt } · หนึ่งบรรทัด ≤ MAX_FIX ตัว */
  var MAX_FIX = 200, MAX_FIXES = 3000;
  function fixId(now, rnd) { return 'fx-' + markId(now, rnd).slice(3); }
  function cleanFix(x) {
    if (!isObj(x) || typeof x.id !== 'string' || !/^fx-[0-9a-z]{4,20}$/.test(x.id)) return null;
    var sid = typeof x.sid === 'string' ? x.sid : '', part = typeof x.part === 'string' ? x.part : '';
    var from = typeof x.from === 'string' ? x.from : '', to = typeof x.to === 'string' ? x.to : '';
    if (!sid || sid.length > 200 || sid === '__proto__' || part.length > 300) return null;
    if (!from.trim() || from.length > MAX_FIX || to.length > MAX_FIX || /\n/.test(from + to) || from === to) return null;
    return { v: 1, id: x.id, sid: sid, part: part, from: from, to: to, createdAt: num(x.createdAt) || 0 };
  }
  function cleanFixes(a) {
    var seen = {}, out = [];
    (Array.isArray(a) ? a : []).forEach(function (f) { var c = cleanFix(f); if (c && !seen[c.id]) { seen[c.id] = 1; out.push(c); } });
    return out.slice(0, MAX_FIXES);
  }
  // คำที่ใช้กับหัวข้อนี้ (ของหัวข้อ + ทั้งวิชา) เรียงคำยาวก่อน — คำสั้นที่อยู่ในคำยาวจะไม่แทนก่อน
  function fixesFor(list, sid, part) {
    return cleanFixes(list).filter(function (f) { return f.sid === sid && (f.part === '' || f.part === part); })
      .sort(function (a, b) { return b.from.length - a.from.length || a.createdAt - b.createdAt; });
  }
  // แทนทุกจุด · ส่วนที่แทนแล้วไม่ถูกคำถัดไปแทนซ้ำ
  function applyFixes(text, fixes) {
    var segs = [{ s: typeof text === 'string' ? text : '', done: false }];
    (Array.isArray(fixes) ? fixes : []).forEach(function (f) {
      var out = [];
      segs.forEach(function (g) {
        if (g.done || g.s.indexOf(f.from) < 0) { out.push(g); return; }
        g.s.split(f.from).forEach(function (s, i) { if (i) out.push({ s: f.to, done: true }); if (s) out.push({ s: s, done: false }); });
      });
      segs = out;
    });
    return segs.map(function (g) { return g.s; }).join('');
  }
  function countFix(text, from) { return typeof text === 'string' && typeof from === 'string' && from ? text.split(from).length - 1 : 0; }

  // ช่วง [s, e) ของข้อความ → ตัวยึด { quote, pre, post, at }
  function anchorOf(text, s, e) {
    text = typeof text === 'string' ? text : '';
    s = Math.max(0, Math.min(text.length, s | 0)); e = Math.max(s, Math.min(text.length, e | 0));
    return { quote: text.slice(s, e), pre: text.slice(Math.max(0, s - CTX), s), post: text.slice(e, e + CTX), at: s };
  }
  function sameTail(a, b) { var n = 0; while (n < a.length && n < b.length && a.charAt(a.length - 1 - n) === b.charAt(b.length - 1 - n)) n++; return n; }
  function sameHead(a, b) { var n = 0; while (n < a.length && n < b.length && a.charAt(n) === b.charAt(n)) n++; return n; }
  // หาตำแหน่งของตัวยึดในข้อความ: ทุกจุดที่ข้อความอ้างตรงกัน → ให้คะแนนจากข้อความก่อน/หลัง → เสมอกันเลือกจุดใกล้ at ที่สุด · ไม่เจอ = null
  function locate(text, a) {
    if (typeof text !== 'string' || !isObj(a) || typeof a.quote !== 'string' || !a.quote) return null;
    var q = a.quote, pre = typeof a.pre === 'string' ? a.pre : '', post = typeof a.post === 'string' ? a.post : '', at = num(a.at) || 0;
    var best = -1, bestScore = -1, bestDist = Infinity, i = text.indexOf(q), n = 0;
    while (i >= 0 && n < 2000) {
      var score = sameTail(text.slice(Math.max(0, i - pre.length), i), pre) + sameHead(text.slice(i + q.length, i + q.length + post.length), post);
      var dist = Math.abs(i - at);
      if (score > bestScore || (score === bestScore && dist < bestDist)) { best = i; bestScore = score; bestDist = dist; }
      i = text.indexOf(q, i + 1); n++;
    }
    return best < 0 ? null : { start: best, end: best + q.length };
  }
  // ขยาย/หดไฮไลต์ทีละคำ: edge 's'|'e', dir -1|1, starts/ends = จุดเริ่ม/จบของคำ (เรียงน้อย→มาก) · ช่วงต้องไม่ว่าง
  function nudge(s, e, edge, dir, starts, ends) {
    var r = { start: s, end: e }, list = edge === 's' ? starts : ends, ref = edge === 's' ? s : e, v = -1, k;
    if (!Array.isArray(list)) return r;
    if (dir < 0) { for (k = list.length - 1; k >= 0; k--) if (list[k] < ref) { v = list[k]; break; } }
    else { for (k = 0; k < list.length; k++) if (list[k] > ref) { v = list[k]; break; } }
    if (v < 0) return r;
    if (edge === 's') { if (v < e) r.start = v; } else if (v > s) r.end = v;
    return r;
  }
  function hlCardId(id) { var m = MK_RE.exec(typeof id === 'string' ? id : ''); return m ? 'hl-' + m[1] : ''; }
  // ไฮไลต์ → การ์ดทบทวน: หน้า = โน้ต (ถ้ามี) ไม่งั้นที่มา · หลัง = ข้อความที่ไฮไลต์ (ครบ) · existing = การ์ดเดิม → ไม่ล้าง FSRS
  function hlCard(mark, now, existing) {
    var m = cleanMark(mark);
    if (!m || m.type !== 'hl') return null;
    var where = [m.subj, m.label].filter(Boolean).join(' · ');
    var c = Object.assign({}, existing || {});
    c.id = hlCardId(m.id); c.kind = 'hl'; c.ref = m.id;
    c.front = cut(m.note, MAX_FRONT) || where || m.quote.slice(0, MAX_FRONT);
    c.back = m.quote;
    var sub = m.note ? where : m.crumb;
    if (sub) c.sub = sub; else delete c.sub;
    if (!existing) { c.createdAt = now; c.dueAt = now; }
    return c;
  }
  // ส่งออก Markdown: วิชา → หัวข้อ (ตามลำดับที่เจอ) → เรียงตามตำแหน่ง · lab = {title, bookmark, note}
  function marksMd(list, lab) {
    lab = isObj(lab) ? lab : {};
    var groups = [], idx = {};
    cleanMarks(list).forEach(function (m) {
      var g = idx[m.sid];
      if (!g) { g = idx[m.sid] = { name: m.subj || m.sid, parts: [], pidx: {} }; groups.push(g); }
      var p = g.pidx[m.part];
      if (!p) { p = g.pidx[m.part] = { label: m.label || m.part, crumb: m.crumb, items: [] }; g.parts.push(p); }
      p.items.push(m);
    });
    var quote = function (s) { return s.replace(/\r\n?/g, '\n').split('\n').map(function (l) { return '> ' + l; }).join('\n'); };
    var out = ['# ' + (lab.title || 'Highlights'), ''];
    groups.forEach(function (g) {
      out.push('## ' + g.name, '');
      g.parts.forEach(function (p) {
        out.push('### ' + p.label, '');
        if (p.crumb) out.push('*' + p.crumb + '*', '');
        p.items.sort(function (a, b) { return a.at - b.at || a.createdAt - b.createdAt; }).forEach(function (m) {
          if (m.type === 'bm') out.push('- ' + (lab.bookmark || 'Bookmark') + (m.quote.trim() ? ': ' + m.quote.replace(/\s+/g, ' ').trim() : ''), '');
          else out.push(quote(m.quote), '');
          if (m.note) out.push((lab.note || 'Note') + ': ' + m.note, '');
        });
      });
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  function cleanPos(m) {
    var o = {};
    if (!isObj(m)) return o;
    Object.keys(m).forEach(function (k) {
      var v = m[k];
      if (!goodKey(k) || !isObj(v) || !goodKey(v.part) || num(v.at) == null) return;
      o[k] = { part: v.part, frac: num(v.frac) != null ? Math.max(0, Math.min(1, v.frac)) : 0, label: cut(v.label, 300), at: v.at };
    });
    return o;
  }

  /* ── ลายมือปากกา (แถว 9g3) ──
     tanot:law:ink  sync list 1 เส้น = 1 แถว { v, id 'ik-<base36>', mode, sid, part, blk (ลำดับย่อหน้าในหัวข้อ), bq (ต้นข้อความของย่อหน้า ≤ 24 ไว้ตรวจว่าย่อหน้ายังเป็นอันเดิม),
       c 0|1|2 (สี: ตัวอักษร/แดง/น้ำเงิน), w (ความหนา em), pts [x0,y0,x1,y1,…] (em จากมุมซ้ายบนของย่อหน้า · y นับตามการไหลของย่อหน้าข้ามคอลัมน์), createdAt }
     หน่วย em = ตามขนาดตัวอักษรของโหมดอ่าน → เปลี่ยนขนาดตัวอักษรแล้วลายมือขยายตาม · เปลี่ยนความกว้าง = ข้อความไหลใหม่ ลายมืออยู่ที่ย่อหน้าเดิม (ตำแหน่งในย่อหน้าอาจคลาด) */
  var IK_RE = /^ik-[0-9a-z]{6,24}$/, MAX_INK = 5000, MAX_PTS = 4000;
  function inkId(now, rnd) { return 'ik' + markId(now, rnd).slice(2); }
  function cleanInk(k) {
    if (!isObj(k) || typeof k.id !== 'string' || !IK_RE.test(k.id)) return null;
    var mode = k.mode === 'course' || k.mode === 'lessons' ? k.mode : '';
    if (!mode || !goodKey(k.sid) || !goodKey(k.part) || !Array.isArray(k.pts)) return null;
    var blk = num(k.blk);
    if (blk == null || blk < 0 || blk > 1e5) return null;
    var pts = k.pts.slice(0, MAX_PTS * 2);
    if (pts.length % 2) pts.pop();
    if (pts.length < 2 || pts.some(function (v) { return num(v) == null || Math.abs(v) > 1e4; })) return null;
    var w = num(k.w);
    return { v: 1, id: k.id, mode: mode, sid: k.sid, part: k.part, blk: Math.floor(blk), bq: txt(k.bq, 24),
      c: k.c === 1 || k.c === 2 ? k.c : 0, w: w != null && w >= 0.02 && w <= 2 ? w : 0.12,
      pts: pts.map(function (v) { return Math.round(v * 100) / 100; }), createdAt: num(k.createdAt) || 0 };
  }
  function cleanInks(a) {
    var seen = {}, out = [];
    (Array.isArray(a) ? a : []).forEach(function (k) { var c = cleanInk(k); if (c && !seen[c.id]) { seen[c.id] = 1; out.push(c); } });
    return out.slice(0, MAX_INK);
  }
  // ตัดจุดที่ห่างจากจุดที่เก็บล่าสุดน้อยกว่า min (คงจุดสุดท้ายเสมอ) · pts แบนเป็นคู่
  function inkSimplify(pts, min) {
    if (!Array.isArray(pts) || pts.length < 4) return Array.isArray(pts) ? pts.slice() : [];
    var out = [pts[0], pts[1]], lx = pts[0], ly = pts[1], n = pts.length;
    for (var i = 2; i < n - 2; i += 2) {
      if (Math.hypot(pts[i] - lx, pts[i + 1] - ly) >= min) { out.push(pts[i], pts[i + 1]); lx = pts[i]; ly = pts[i + 1]; }
    }
    out.push(pts[n - 2], pts[n - 1]);
    return out;
  }
  // จุดบนจอ → ตำแหน่งตามการไหลของย่อหน้า: frags = กล่องย่อของย่อหน้า (getClientRects ตามลำดับ) [{left, top, width, height}]
  // เลือกกล่องที่อยู่ในคอลัมน์เดียวกันก่อน แล้วใกล้ที่สุด · คืน { k, x, y } (y = ความสูงของกล่องก่อนหน้า + ระยะจากบนกล่อง k)
  function inkFlow(x, y, frags) {
    if (!Array.isArray(frags) || !frags.length) return null;
    var best = 0, bestD = Infinity, cum = 0, cums = [];
    frags.forEach(function (f, k) {
      cums.push(cum); cum += f.height;
      var dx = x < f.left ? f.left - x : x > f.left + f.width ? x - f.left - f.width : 0;
      var dy = y < f.top ? f.top - y : y > f.top + f.height ? y - f.top - f.height : 0;
      var d = dx * 4 + dy; // ข้ามคอลัมน์แพงกว่าห่างแนวตั้ง
      if (d < bestD) { bestD = d; best = k; }
    });
    return { k: best, x: x - frags[best].left, y: cums[best] + (y - frags[best].top) };
  }
  // ตรงข้ามกับ inkFlow: ใช้กล่อง k (กล่องของจุดแรกของเส้น) กับทุกจุดในเส้น → เส้นไม่กระโดดข้ามคอลัมน์
  function inkPos(fx, fy, k, frags) {
    if (!Array.isArray(frags) || !frags.length) return null;
    k = Math.max(0, Math.min(frags.length - 1, k | 0));
    var cum = 0;
    for (var i = 0; i < k; i++) cum += frags[i].height;
    return { x: frags[k].left + fx, y: frags[k].top + (fy - cum) };
  }
  // กล่องที่เส้นเริ่ม (จาก y ตามการไหลของจุดแรก)
  function inkFrag(fy, frags) {
    var cum = 0;
    for (var i = 0; i < frags.length; i++) { if (fy < cum + frags[i].height) return i; cum += frags[i].height; }
    return Math.max(0, frags.length - 1);
  }

  /* ── คำตอบเขียนด้วยปากกา (สอบเขียน/ข้อสอบจับเวลา) ──
     1 หน้ากระดาษ = 1 แถวใน IndexedDB tanot-law-ink/pages { id '<คีย์คำตอบ>|<หน้า>', v:1, at, s:[{ i: id เส้น, p: 'x y dx dy …' }] }
     คีย์คำตอบ: 'd|<วิชา>|<โจทย์>|<ข้อ>' (ฝึกสอบเขียน) · 'm|<id ครั้ง>|<คีย์โจทย์>' (จับเวลา)
     พิกัดเป็นจำนวนเต็มบนกระดาษกว้าง PAGE_W สูง PAGE_H (สัดส่วน A4) → ทุกจอเห็นเหมือนกัน · จุดถัดไปเก็บเป็นส่วนต่าง */
  var PAGE_W = 2000, PAGE_H = 2828;
  function packStroke(pts) {
    var s = inkSimplify(pts, 3), out = [], x = 0, y = 0;
    for (var i = 0; i + 1 < s.length; i += 2) {
      var a = Math.round(Math.max(0, Math.min(PAGE_W, s[i]))), b = Math.round(Math.max(0, Math.min(PAGE_H, s[i + 1])));
      if (i && a === x && b === y) continue;
      out.push(a - x, b - y); x = a; y = b;
    }
    return out.join(' ');
  }
  function unpackStroke(p) {
    var v = typeof p === 'string' && /^\d+ \d+( -?\d+ -?\d+)*$/.test(p) ? p.split(' ') : [], out = [], x = 0, y = 0;
    for (var i = 0; i + 1 < v.length; i += 2) { x += +v[i]; y += +v[i + 1]; out.push(x, y); }
    return out;
  }
  // เส้นของหน้าจาก storage (เส้นผิดรูป/id ซ้ำทิ้ง)
  function pageStrokes(rec) {
    var seen = {};
    return (isObj(rec) && Array.isArray(rec.s) ? rec.s : []).filter(function (k) {
      if (!isObj(k) || typeof k.i !== 'string' || !k.i || seen['$' + k.i] || !unpackStroke(k.p).length) return false;
      return (seen['$' + k.i] = true);
    });
  }
  // รวมการเขียน/ลบเข้ากับแถวสด: add = เส้นใหม่, del = {id: true}
  function mergePage(rec, add, del) {
    var have = {}, s = pageStrokes(rec).concat(add).filter(function (k) { if (del[k.i] || have['$' + k.i]) return false; return (have['$' + k.i] = true); });
    return s;
  }
  function inkPageOf(id) { var k = id.lastIndexOf('|'); return { key: id.slice(0, k), n: parseInt(id.slice(k + 1), 10) || 0 }; }
  // ยางลบโดนเส้นไหม: ระยะจากจุดถึงช่วงเส้น ≤ r
  function strokeHit(pts, x, y, r) {
    for (var i = 0; i < pts.length; i += 2) {
      var j = i + 2 < pts.length ? i + 2 : i, dx = pts[j] - pts[i], dy = pts[j + 1] - pts[i + 1], l = dx * dx + dy * dy;
      var t = l ? Math.max(0, Math.min(1, ((x - pts[i]) * dx + (y - pts[i + 1]) * dy) / l)) : 0;
      if (Math.hypot(pts[i] + t * dx - x, pts[i + 1] + t * dy - y) <= r) return true;
    }
    return false;
  }

  /* ── เสียงอ่านสองภาษา (หน้าเรียน): แบ่งข้อความเป็นช่วงตามภาษา → [{lang:'th'|'en', text}]
     อักษรไทย = th · อักษรละติน = en · ที่เหลือ (ช่องว่าง ตัวเลข วรรคตอน) เป็นกลาง ติดไปกับช่วงที่มาก่อน (ต้นข้อความ = ช่วงแรก)
     ตัดช่องว่างที่ขอบช่วง · ช่วงที่ไม่มีตัวอักษร/ตัวเลขทิ้ง (เช่น ")" เดี่ยว) */
  function speechRuns(text) {
    var s = typeof text === 'string' ? text : '', runs = [], cur = null, lead = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), lang = /[฀-๿]/.test(ch) ? 'th' : /[A-Za-z]/.test(ch) ? 'en' : '';
      if (!lang) { if (cur) cur.text += ch; else lead += ch; continue; }
      if (!cur || cur.lang !== lang) { cur = { lang: lang, text: runs.length ? '' : lead }; runs.push(cur); }
      cur.text += ch;
    }
    return runs.map(function (r) { return { lang: r.lang, text: r.text.trim() }; })
      .filter(function (r) { return /[0-9A-Za-z฀-๿]/.test(r.text); });
  }

  // เลขหน้าสารบัญ: ทุกชื่อขึ้นต้นด้วยเลข ("บทที่ 1 ชื่อ", "2. ชื่อ") = แยกเลขออก · ไม่มีเลขเลยสักชื่อ = เลขลำดับ · ปนกันหรือไม่มีชื่อตามหลัง = null (แสดงชื่อเต็ม)
  function tocNums(titles) {
    var hit = titles.map(function (t) { return /^(?:(?:บทที่|ครั้งที่|หัวข้อที่)\s*)?([0-9๐-๙]+(?:\.[0-9๐-๙]+)*)(?:\s*[:.)–—-]\s*|\s+)(\S.*)$/.exec(t); });
    if (titles.length && hit.every(Boolean)) return hit.map(function (m) { return { no: m[1], t: m[2] }; });
    if (titles.some(function (t) { return /^[^:]*[0-9๐-๙][^:]*:|^\S*\s*[0-9๐-๙]/.test(t); })) return null;
    return titles.map(function (t, i) { return { no: String(i + 1), t: t }; });
  }

  // สารบัญของชุดตัวบท: เส้นทางหัวข้อ "บรรพ › ลักษณะ › หมวด" ที่เรียงตามมาตรา → แถว {t, lv, a, z} (a/z = ลำดับมาตราแรก/สุดท้ายใน p.s, รวมหัวข้อย่อย)
  // มาตราที่ไม่มีหัวข้อ (ก่อนหมวดแรก) = แถว t ว่าง · ชื่อหัวข้อไม่ย่อ
  function packToc(p) {
    var out = [], open = [], last = null;
    (p && p.s || []).forEach(function (sec, i) {
      var b = sec.b || '';
      if (b !== last) {
        var path = b ? b.split(' › ') : [''], k = 0;
        while (last && b && k < open.length && k < path.length - 1 && open[k].t === path[k]) k++;
        open.length = k;
        for (; k < path.length; k++) { var row = { t: path[k], lv: k, a: i, z: i }; open.push(row); out.push(row); }
        last = b;
      }
      open.forEach(function (r) { r.z = i; });
    });
    return out;
  }

  // หน้าแรกของตัวบท: ส่วนชั้นบนสุดของชุด (บรรพ/ภาค/หมวด) + ส่วนท้ายชุด (x = ลำดับใน p.x)
  // kind = คำนำหน้าที่ทุกส่วนใช้ตรงกัน ('' = ปนกัน หรือไม่มีเลข) — ตรงกันเท่านั้นจึงแยกเลขไปไว้ในแผ่นสีได้
  function packTops(p) {
    var kinds = [], rows = packToc(p).filter(function (r) { return !r.lv; }).map(function (r) {
      var m = /^(บรรพ|ภาค|ลักษณะ|หมวด|ส่วนที่|ส่วน)\s*([๐-๙]+)(?![๐-๙]|\s*และ\s)\s*(.*)$/.exec(r.t);
      if (m && kinds.indexOf(m[1]) < 0) kinds.push(m[1]);
      return { t: r.t, no: m ? m[2] : '', name: m && m[3] || r.t, a: r.a, z: r.z };
    });
    var kind = kinds.length === 1 ? kinds[0] : '';
    if (!kind) rows.forEach(function (r) { r.no = ''; r.name = r.t; });
    (p && p.x || []).forEach(function (e, i) { rows.push({ t: e.h, no: '', name: e.h, x: i }); });
    return { kind: kind, rows: rows };
  }

  return {
    tocNums: tocNums, packToc: packToc, packTops: packTops,
    speechRuns: speechRuns, hash53: hash53,
    PAGE_W: PAGE_W, PAGE_H: PAGE_H, packStroke: packStroke, unpackStroke: unpackStroke, pageStrokes: pageStrokes, mergePage: mergePage, inkPageOf: inkPageOf, strokeHit: strokeHit,
    inkId: inkId, cleanInk: cleanInk, cleanInks: cleanInks, inkSimplify: inkSimplify, inkFlow: inkFlow, inkPos: inkPos, inkFrag: inkFrag,
    fixId: fixId, cleanFix: cleanFix, cleanFixes: cleanFixes, fixesFor: fixesFor, applyFixes: applyFixes, countFix: countFix, MAX_FIX: MAX_FIX,
    markId: markId, cleanMark: cleanMark, cleanMarks: cleanMarks, anchorOf: anchorOf, locate: locate, nudge: nudge,
    hlCardId: hlCardId, hlCard: hlCard, marksMd: marksMd, cleanPos: cleanPos, MAX_QUOTE: MAX_QUOTE,
    cleanContentIndex: cleanContentIndex, cleanCourse: cleanCourse, cleanScope: cleanScope, secOrd: secOrd, inSecRange: inSecRange, scopeImportant: scopeImportant, scopeMatch: scopeMatch, cleanOutline: cleanOutline, cleanLesson: cleanLesson,
    secLabel: secLabel, starCards: starCards, cardFace: cardFace,
    packFile: packFile, isGzip: isGzip, preparePack: preparePack, findSection: findSection, lawQuotes: lawQuotes, searchPack: searchPack, matcher: matcher, secQuery: secQuery,
    MAX_SECTION_TEXT: MAX_SECTION_TEXT,
    CODES: CODES, SUBJECT_IDS: SUBJECT_IDS, EXAMS: EXAMS, MAX_DEKA_TEXT: MAX_DEKA_TEXT,
    normalizeCode: normalizeCode, parseSectionRef: parseSectionRef, extractSections: extractSections, refKey: refKey,
    parseDeka: parseDeka, dekaId: dekaId, cleanDeka: cleanDeka,
    clozeCandidates: clozeCandidates, clozeCard: clozeCard,
    cardId: cardId, makeCard: makeCard, cleanCard: cleanCard, cleanStars: cleanStars, cleanTrack: cleanTrack
  };
});
