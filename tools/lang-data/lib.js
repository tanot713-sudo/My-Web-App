// ตรรกะล้วนของตัวสร้างชุดข้อมูลภาษา (ROADMAP แถว 21 / docs/languages-design.md L0) — ไม่มี DOM/เครือข่าย/ไฟล์
// UMD แบบเรียบ: ใช้ได้จาก Node (`require`) เท่านั้น เพราะเป็นเครื่องมือที่เจ้าของรันเอง ไม่ได้โหลดในหน้าเว็บ
// ค่า LEVEL_BANDS ต้องตรงกับ LangCalc.LEVEL_BANDS ที่ L1 จะเพิ่มใน lang-calc.js (ที่เดียวในหน้าเว็บ)
'use strict';
var crypto = require('crypto');
var zlib = require('zlib');

// [อันดับสูงสุดของช่วง, ระดับ] — อันดับเกินช่วงสุดท้าย = ระดับ 6 (A1–C2)
var LEVEL_BANDS = [[500, 1], [1200, 2], [2500, 3], [5000, 4], [8000, 5]];
var DEFAULT_CAPS = { words: 3000, sentences: 3000 };
var MAX_WORDS_LATIN = 12;
var MAX_CHARS_CJK = 25;
var CJK = { ja: 1, zh: 1, yue: 1 };
// ภาษาที่ไม่ใช้อักษรละติน: คำที่เป็นอักษรละติน (ชื่อ/คำอังกฤษปนในซับไตเติล) ไม่เอาเข้าชุดคำ
var NON_LATIN = { ja: 1, zh: 1, yue: 1, ko: 1, hi: 1, ar: 1, ru: 1, my: 1, km: 1, lo: 1 };
var MIN_SENTENCES = 300; // น้อยกว่านี้ = ข้อมูลไม่พอใช้ → build.mjs ไม่สร้าง pack (ใช้ --min-sentences ปรับ)
// gloss ที่อธิบายตัวอักษร/ส่วนประกอบอักษร ไม่ใช่ความหมายของคำ (ใช้กับภาษาที่ไม่ใช่ละตินเท่านั้น)
var GLOSS_LETTER = /^(the\s+)?((hiragana|katakana|hangul|cyrillic|arabic|devanagari|latin|greek)\s+)?(syllable|syllabic|letter|character)\b|\b(letter|syllable|character) of the\b|^(a |the )?(kangxi |chinese |kanji |han )?(radical|stroke)\b|\bhiragana (syllable|character|letter)|\bkatakana (syllable|character|letter)|^(alternative|obsolete|archaic) (form|spelling) of/i;
var KANA_ONE = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]$/u;
var LATIN_ANY = /\p{Script=Latin}/u;
var SEGMENTED = { ja: 1, zh: 1, yue: 1, km: 1, lo: 1, my: 1 };

function levelOfRank(r) {
  for (var i = 0; i < LEVEL_BANDS.length; i++) if (r <= LEVEL_BANDS[i][0]) return LEVEL_BANDS[i][1];
  return 6;
}

function norm(s) { return String(s).normalize('NFC').toLowerCase(); }

// FrequencyWords: "คำ จำนวน" ต่อบรรทัด เรียงมากไปน้อย → อันดับ = ลำดับบรรทัดที่ใช้ได้
function parseFreq(lines) {
  var list = [], rank = new Map();
  for (var i = 0; i < lines.length; i++) {
    var line = String(lines[i]).trim();
    if (!line) continue;
    var sp = line.lastIndexOf(' ');
    if (sp <= 0) continue;
    var count = Number(line.slice(sp + 1));
    if (!isFinite(count) || !/^\d+$/.test(line.slice(sp + 1))) continue;
    var id = norm(line.slice(0, sp).trim());
    if (!id || rank.has(id)) continue;
    list.push({ id: id, count: count });
    rank.set(id, list.length);
  }
  return { list: list, rank: rank };
}

var WORD_RE = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;

function tokenize(text, code) {
  var t = String(text).normalize('NFC');
  var out = [], i;
  if (SEGMENTED[code] && typeof Intl !== 'undefined' && Intl.Segmenter) {
    var seg = new Intl.Segmenter(code, { granularity: 'word' });
    var it = seg.segment(t);
    for (var s of it) if (s.isWordLike && /[\p{L}\p{M}]/u.test(s.segment)) out.push(norm(s.segment));
    return out;
  }
  var m = t.match(WORD_RE) || [];
  for (i = 0; i < m.length; i++) out.push(norm(m[i]).replace(/’/g, "'"));
  return out;
}

function lengthOk(text, code) {
  if (CJK[code]) return String(text).replace(/[\s\p{P}\p{S}]/gu, '').length <= MAX_CHARS_CJK;
  return tokenize(text, code).length <= MAX_WORDS_LATIN;
}

// kaikki.org: หนึ่งบรรทัด JSON = หนึ่งรายการคำ (en.wiktionary แยกเป็น JSON)
function parseKaikkiLine(line) {
  var o;
  try { o = JSON.parse(line); } catch (e) { return null; }
  if (!o || typeof o.word !== 'string' || !o.word) return null;
  var th = '', ipa = '', gloss = '', i, j;
  var tr = Array.isArray(o.translations) ? o.translations : [];
  for (i = 0; i < tr.length && !th; i++) if (tr[i] && tr[i].code === 'th' && typeof tr[i].word === 'string') th = tr[i].word.trim();
  var so = Array.isArray(o.sounds) ? o.sounds : [];
  for (i = 0; i < so.length && !ipa; i++) if (so[i] && typeof so[i].ipa === 'string') ipa = so[i].ipa.trim();
  var se = Array.isArray(o.senses) ? o.senses : [];
  for (i = 0; i < se.length && !gloss; i++) {
    var g = se[i] && se[i].glosses;
    if (Array.isArray(g)) for (j = 0; j < g.length && !gloss; j++) if (typeof g[j] === 'string') gloss = g[j].trim();
  }
  return { id: norm(o.word), th: th, ipa: ipa, gloss: gloss };
}

// หลายรายการของคำเดียวกัน (ต่างชนิดคำ) — เก็บค่าแรกที่ไม่ว่างของแต่ละช่อง
function mergeKaikki(map, e) {
  var cur = map.get(e.id);
  if (!cur) { map.set(e.id, { id: e.id, th: e.th, ipa: e.ipa, gloss: e.gloss }); return; }
  if (!cur.th && e.th) cur.th = e.th;
  if (!cur.ipa && e.ipa) cur.ipa = e.ipa;
  if (!cur.gloss && e.gloss) cur.gloss = e.gloss;
}

// Tatoeba (ไฟล์ .tsv/.csv คั่นด้วยแท็บ)
function parseSentenceLine(line) {
  var p = String(line).replace(/\r$/, '').split('\t');
  if (p.length < 3 || !/^\d+$/.test(p[0]) || !p[1]) return null;
  return { id: Number(p[0]), lang: p[1], text: p.slice(2).join('\t') };
}
function parseLinkLine(line) {
  var p = String(line).replace(/\r$/, '').split('\t');
  if (p.length < 2 || !/^\d+$/.test(p[0]) || !/^\d+$/.test(p[1])) return null;
  return [Number(p[0]), Number(p[1])];
}
// sentences_with_audio: sentence_id, audio_id, username, license, attribution_url
// ใช้เฉพาะ license ที่ระบุ CC BY / CC BY-SA / CC0 (ไม่มี NC/ND) — ว่างหรือไม่รู้จัก = ไม่ใช้
function parseAudioLine(line) {
  var p = String(line).replace(/\r$/, '').split('\t');
  if (p.length < 4 || !/^\d+$/.test(p[0])) return null;
  var lic = p[3].trim().toUpperCase();
  if (!/^CC( BY(-SA)?|0)\b/.test(lic) || /-N[CD]\b/.test(lic)) return null;
  return Number(p[0]);
}

// OpenCC TSCharacters.txt: "ตัวเต็ม⇥ตัวย่อ [ตัวย่อ2 …]" — ตัวเต็ม "เฉพาะ" = ตัวที่รูปของมันเองไม่อยู่ในรายการค่า
// (乾 → 干 乾 ใช้ร่วมกับตัวย่อได้ จึงไม่นับ)
function parseTsChars(text) {
  var out = new Set(), lines = String(text).split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (!l || l.charAt(0) === '#') continue;
    var p = l.split('\t');
    if (p.length < 2 || !p[0]) continue;
    if (p[1].trim().split(/\s+/).indexOf(p[0]) === -1) out.add(p[0]);
  }
  return out;
}
function hasAny(text, set) {
  for (var ch of String(text)) if (set.has(ch)) return true;
  return false;
}

function buildPack(o) {
  var caps = Object.assign({}, DEFAULT_CAPS, o.caps || {});
  var stop = o.stop || new Set();
  var kaikki = o.kaikki || null;
  var words = [], kept = new Map(), i;
  var list = o.freq.list;
  for (i = 0; i < list.length && words.length < caps.words; i++) {
    var id = list[i].id, r = i + 1;
    if (stop.has(id) || !/^[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*$/u.test(id)) continue;
    if (o.code === 'zh' && o.tradChars && hasAny(id, o.tradChars)) continue; // หน้าสอนจีนตัวย่อ — ตัดคำที่มีตัวเต็มเฉพาะ
    var nonLatin = !!NON_LATIN[o.code];
    if (nonLatin && LATIN_ANY.test(id)) continue;
    if (o.code === 'ja' && KANA_ONE.test(id)) continue; // คะนะตัวเดียว = เศษจากการตัดคำของไฟล์ความถี่
    var k = kaikki ? kaikki.get(id) : null;
    if (nonLatin && k && !k.th && k.gloss && GLOSS_LETTER.test(k.gloss)) continue;
    if (kaikki && !(k && (k.th || k.gloss))) continue;
    // รูปแบบ v2: ไม่เขียนช่องที่ว่าง · ไม่เขียน lv ของคำ (คิดจาก r ด้วย LEVEL_BANDS)
    var w = { id: id, r: r };
    if (k && k.th) w.th = k.th;
    else if (k && k.gloss) w.g = k.gloss;
    if (k && k.ipa) w.ipa = k.ipa;
    words.push(w);
    kept.set(id, r);
  }
  var cands = (o.candidates || []).slice().sort(function (a, b) { return a.id - b.id; });
  var seen = new Set(), buckets = [[], [], [], [], [], [], []];
  for (i = 0; i < cands.length; i++) {
    var c = cands[i], key = norm(c.text);
    if (seen.has(key) || !(c.en || c.th) || !lengthOk(c.text, o.code)) continue;
    if (o.code === 'zh' && o.tradChars && hasAny(c.text, o.tradChars)) continue;
    var toks = tokenize(c.text, o.code);
    if (!toks.length) continue;
    var lv = 1, ok = true;
    for (var j = 0; j < toks.length; j++) {
      var rr = kept.get(toks[j]);
      if (!rr) { ok = false; break; }
      var l = levelOfRank(rr);
      if (l > lv) lv = l;
    }
    if (!ok) continue;
    seen.add(key);
    var row = { id: c.id, t: c.text, lv: lv, n: toks.length };
    if (c.th) row.th = c.th;
    if (c.en && c.en !== c.text) row.en = c.en; // en = ข้อความเอง (ภาษาอังกฤษ) ไม่เขียนซ้ำ
    if (c.au) row.au = 1;
    buckets[lv].push(row);
  }
  // เลือกวนทีละระดับจนครบเพดาน (ประโยคสั้นก่อนในแต่ละระดับ) — ไม่ให้ระดับง่ายกินโควตาทั้งหมด
  var b, pos = [0, 0, 0, 0, 0, 0, 0], picked = [];
  for (b = 1; b <= 6; b++) buckets[b].sort(function (x, y) { return x.n - y.n || x.id - y.id; });
  var progress = true;
  while (picked.length < caps.sentences && progress) {
    progress = false;
    for (b = 1; b <= 6 && picked.length < caps.sentences; b++) {
      if (pos[b] < buckets[b].length) { picked.push(buckets[b][pos[b]++]); progress = true; }
    }
  }
  picked.sort(function (x, y) { return x.id - y.id; });
  for (i = 0; i < picked.length; i++) delete picked[i].n; // ช่องชั่วคราวสำหรับเรียงเท่านั้น — ไม่ลงไฟล์
  return { v: 2, lang: o.lang, src: o.src, w: words, s: picked };
}

// ── ชุดรุ่น 3 (ROADMAP แถว 49b): คำหลักจากรายการ CEFR + คำแปลไทย · รูปผันรวมไว้ที่คำหลัก · ประโยคเลือกให้ครอบคลุมคำก่อน ──
// ตอนนี้ใช้กับอังกฤษ (build.mjs --cefr) · ภาษาอื่นยังเป็นรุ่น 2 จาก buildPack
var CEFR_LV = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
var CEFR_WORD = /^[a-zé]+(?:'[a-z]+)*$/;
var CEFR_NOT_VARIANT = { shorts: 1 };           // "short/shorts" เป็นคนละคำ
var FORM_SKIP = /obsolete|archaic|misspelling|dialectal|nonstandard|dated|rare|pronunciation-spelling/;
var FORM_MAX_RANK = 50000;
// คำที่ทำให้ประโยคไม่เหมาะเป็นตัวอย่าง — ใช้เมื่อไม่มีประโยคอื่นของคำนั้น
var HEAVY = new Set('sex sexual rape raped suicide kill killed killing kills murder murdered die died dies dying dead death bomb drug drugs drunk nude naked virgin whore gun shot blood hell damn stupid idiot fat ugly hate hates hated balls boobs penis vagina thy thee thou gay terrorist nazi'.split(' '));
var FRAGMENT = { haven: 1 };                     // FrequencyWords ตัด haven't เป็น haven + 't — อันดับของคำนี้ใช้ไม่ได้
// ประโยคที่ไม่สอน — ของชุดเดิมติด h:1 (การ์ดเก่ายังเปิดได้) ของใหม่ไม่เอาเลย
var NEVER = /^(rape|rapes|raped|raping|rapist|rapists)$/;
var CAPS_V3 = { sentences: 11000 };

// olp-en-cefrj: headword,pos,CEFR,… · "colour/color" = ตัวแรกเป็นคำหลัก ที่เหลือเป็นรูปอื่นของคำเดียวกัน · หลายชนิดคำ = ระดับต่ำสุด
function parseCefr(texts) {
  var lv = new Map(), of = new Map();
  (Array.isArray(texts) ? texts : [texts]).forEach(function (text) {
    String(text).split(/\r?\n/).forEach(function (line) {
      var c = line.split(','), l = CEFR_LV[(c[2] || '').trim()];
      if (!l) return;
      var v = norm(c[0]).split('/').map(function (x) { return x.trim(); });
      if (!CEFR_WORD.test(v[0])) return;
      lv.set(v[0], Math.min(lv.get(v[0]) || 6, l));
      v.slice(1).forEach(function (x) { if (CEFR_WORD.test(x) && !CEFR_NOT_VARIANT[x] && x !== v[0]) of.set(x, v[0]); });
    });
  });
  of.forEach(function (head, x) {
    if (!lv.has(x)) return;
    lv.set(head, Math.min(lv.get(head), lv.get(x)));
    lv.delete(x);
  });
  return { lv: lv, of: of };
}

// "คำ=ค่า" ต่อบรรทัด (# = คอมเมนต์) · คำซ้ำ = โยน error เพราะแปลว่าไฟล์แก้ค้างไว้
function parseMap(text) {
  var m = new Map();
  String(text).split(/\r?\n/).forEach(function (line) {
    if (!line || line.charAt(0) === '#') return;
    var i = line.indexOf('=');
    if (i < 1) throw new Error('บรรทัดไม่ใช่ คำ=ค่า: ' + line);
    var k = norm(line.slice(0, i).trim());
    if (m.has(k)) throw new Error('คำซ้ำ: ' + k);
    m.set(k, line.slice(i + 1).trim());
  });
  return m;
}

// เสียงอ่านที่ใช้: อเมริกันก่อน (เสียงของหน้าเป็นอเมริกัน) · ไม่เอารูปลดเสียง
function ipaScore(ipa, tags) {
  var t = tags.join(',');
  if (/weak|unstressed|obsolete|archaic|dialectal|rare|nonstandard/i.test(t)) return 9;
  var weak = /[əɚ]/.test(ipa) && !/[aeiouæɑɒɔɛɜɝɪʊʌ]/.test(ipa); // มีแต่สระลดเสียง = รูปไม่เน้น
  return (/Southern|Northern|Northwestern/.test(t) ? 5 : /General-American|\bGA\b/.test(t) ? 0 : /\bUS\b/.test(t) ? 1 : !t || t === 'stressed' ? 2 : /Received|\bUK\b|\bRP\b/.test(t) ? 3 : 5) + (ipa.charAt(0) === '/' ? 0 : 1.5) + (weak ? 4 : 0);
}

// kaikki แบบละเอียดของรุ่น 3: {id, cap, th[], ipa, is, gloss, forms[]}
function parseKaikkiFull(line) {
  var o;
  try { o = JSON.parse(line); } catch (e) { return null; }
  if (!o || typeof o.word !== 'string' || !o.word) return null;
  var arr = function (x) { return Array.isArray(x) ? x : []; };
  var th = [], ipa = '', is = 99, gloss = '', forms = [];
  var tr = arr(o.translations);
  arr(o.senses).forEach(function (s) {
    if (!s) return;
    tr = tr.concat(arr(s.translations));
    if (!gloss) gloss = arr(s.glosses).filter(function (g) { return typeof g === 'string' && g.trim(); }).slice(-1)[0] || '';
    if (FORM_SKIP.test(arr(s.tags).join(','))) return;
    arr(s.form_of).forEach(function (f) { if (f && typeof f.word === 'string') forms.push([norm(f.word), o.pos || '']); });
  });
  tr.forEach(function (t) { if (t && (t.code === 'th' || t.lang_code === 'th') && typeof t.word === 'string') th.push(t.word.trim()); });
  arr(o.sounds).forEach(function (s) {
    if (!s || typeof s.ipa !== 'string' || !s.ipa.trim()) return;
    var sc = ipaScore(s.ipa.trim(), arr(s.tags));
    if (sc < is) { is = sc; ipa = s.ipa.trim().replace(/^(\/[^/]+\/|\[[^\]]+\]).*$/, '$1'); } // "/x/ [y]" เก็บตัวแรก
  });
  return { id: norm(o.word), cap: o.word !== norm(o.word), th: th, ipa: ipa, is: is, gloss: gloss.trim(), forms: forms };
}
// รายการตัวพิมพ์เล็กมาก่อนชื่อเฉพาะ (may ก่อน May) — ในกลุ่มเดียวกันเก็บค่าแรก
function mergeKaikkiFull(map, e) {
  var cur = map.get(e.id);
  if (cur && cur.cap && !e.cap && !e.ipa) e = Object.assign({}, e, { ipa: cur.ipa, is: cur.is }); // june (ไม่มีเสียงอ่าน) ใช้ของ June
  if (!cur || (cur.cap && !e.cap)) { map.set(e.id, { id: e.id, cap: e.cap, th: e.th.slice(), ipa: e.ipa, is: e.is, gloss: e.gloss, forms: e.forms.slice() }); return; }
  if (!cur.ipa && e.ipa) { cur.ipa = e.ipa; cur.is = e.is; }
  if (!cur.cap && e.cap) return;
  cur.th = cur.th.concat(e.th);
  if (!cur.gloss) cur.gloss = e.gloss;
  cur.forms = cur.forms.concat(e.forms);
}

// คำย่อ → คำที่ยึด: don't → do, we'll → we · ต้องตรงกับ contractionBase ใน lang-calc.js
var CONTRACTIONS = { "can't": 'can', "won't": 'will', "shan't": 'shall', "let's": 'let' };
function contractionBase(tok) {
  if (Object.prototype.hasOwnProperty.call(CONTRACTIONS, tok)) return CONTRACTIONS[tok];
  var m = /^(.+)n't$/.exec(tok) || /^(.+)'(?:s|re|ve|ll|d|m)$/.exec(tok);
  return m ? m[1] : '';
}

/* ตารางคำ: heads = [{id,r,lv,th,ts?,ipa?}] · forms = Map(คำหลัก → [รูปผัน]) · hidden = คำเก่าที่ไม่สอนแล้ว (ชื่อคน/เสียงอุทาน) · tokLv = Map(รูปในประโยค → ระดับ)
   คำทุกคำในชุดเดิม (o.prev) ต้องอยู่ในอย่างใดอย่างหนึ่ง — การ์ดเก่าต้องเปิดได้ */
function buildWordsV3(o) {
  var stop = o.stop || new Set(), rank = o.freq.rank, kaikki = o.kaikki || new Map();
  var lvOf = new Map();
  o.cefr.lv.forEach(function (lv, id) { if (!stop.has(id)) lvOf.set(id, lv); });
  o.th.forEach(function (t, id) { if (!lvOf.has(id) && !o.cefr.of.has(id) && !stop.has(id)) lvOf.set(id, levelOfRank(rank.get(id) || FORM_MAX_RANK)); });
  var heads = [], missing = [], at = new Map();
  var ids = Array.from(lvOf.keys()).sort();
  ids.forEach(function (id, i) {
    var k = kaikki.get(id), th = o.th.get(id) || '', w = { id: id, r: (!FRAGMENT[id] && rank.get(id)) || FORM_MAX_RANK + i + 1, lv: lvOf.get(id) };
    if (th) {
      w.th = th;
      if (k && th.split(/,\s*/).some(function (x) { return k.th.indexOf(x) >= 0; })) w.ts = 'w';
    } else { missing.push(id); if (k && k.gloss) w.g = k.gloss; }
    var ipa = (o.ipa && o.ipa.get(id)) || (k && k.ipa);
    if (ipa) w.ipa = ipa;
    heads.push(w);
    at.set(id, w);
  });
  o.cefr.of.forEach(function (head, x) { var w = at.get(head), k = kaikki.get(x); if (w && !w.ipa && k && k.ipa) w.ipa = k.ipa; }); // jewelry ใช้เสียงของ jewellery
  heads.sort(function (a, b) { return a.r - b.r || (a.id < b.id ? -1 : 1); });
  var forms = new Map(), lemma = new Map();
  function addForm(f, head) { lemma.set(f, head); if (!forms.has(head)) forms.set(head, []); forms.get(head).push(f); }
  // รูปผันของชุดเดิม (รุ่น 3) ใช้ต่อเมื่อ Wiktionary รอบนี้ไม่บอก
  var prevOf = new Map();
  ((o.prev && o.prev.f) || []).forEach(function (l) { var a = l.split(' '); a.slice(1).forEach(function (f) { prevOf.set(f, a[0]); }); });
  var prevIds = o.prev ? o.prev.w.map(function (w) { return norm(w.id); }).concat(Array.from(prevOf.keys())) : [];
  var tried = new Set();
  o.freq.list.slice(0, FORM_MAX_RANK).map(function (e) { return e.id; }).concat(Array.from(o.cefr.of.keys()), Array.from(o.of.keys()), prevIds).forEach(function (id) {
    if (tried.has(id) || lvOf.has(id)) return;
    tried.add(id);
    var head = '';
    if (o.of.has(id)) head = o.of.get(id);
    else if (o.cefr.of.has(id)) head = o.cefr.of.get(id);
    else {
      var k = kaikki.get(id);
      if (k && !k.cap) k.forms.forEach(function (f) {
        var h = lvOf.has(f[0]) ? f[0] : o.cefr.of.get(f[0]);
        if (h && lvOf.has(h) && (!head || (rank.get(h) || 1e9) < (rank.get(head) || 1e9))) head = h;
      });
    }
    if (!head && !o.of.has(id) && prevOf.has(id)) head = lemma.get(prevOf.get(id)) || prevOf.get(id);
    if (head && lvOf.has(head) && !(stop.has(id) && prevIds.indexOf(id) < 0)) addForm(id, head);
  });
  var hidden = [];
  (o.prev ? o.prev.w : []).forEach(function (w) {
    var id = norm(w.id);
    if (lvOf.has(id) || lemma.has(id)) return;
    var x = { id: id, r: w.r, h: 1 };
    if (w.th) x.th = w.th; else if (w.g) x.g = w.g;
    hidden.push(x);
  });
  // รูปผันเก่าที่คำหลักหายไปแล้ว ก็ยังต้องเปิดได้
  prevOf.forEach(function (head, f) {
    if (lvOf.has(f) || lemma.has(f)) return;
    var th = o.th.get(head) || (o.prev.w.filter(function (w) { return w.id === head; })[0] || {}).th, x = { id: f, r: FORM_MAX_RANK, h: 1 };
    if (th) x.th = th;
    hidden.push(x);
  });
  var tokLv = new Map(lvOf);
  lemma.forEach(function (h, f) { tokLv.set(f, lvOf.get(h)); });
  return { heads: heads, forms: forms, lemma: lemma, hidden: hidden, tokLv: tokLv, missing: missing };
}
// ระดับของรูปที่เจอในประโยค (0 = ไม่อยู่ในชุด)
function tokenLevel(table, tok) {
  return table.tokLv.get(tok) || table.tokLv.get(contractionBase(tok)) || 0;
}

function buildPackV3(o) {
  var T = o.table || buildWordsV3(o), cap = Object.assign({}, CAPS_V3, o.caps || {}).sentences, i;
  var lemmaOf = function (t) { var b = T.lemma.get(t) || (T.tokLv.has(t) ? t : ''); if (b) return b; b = contractionBase(t); return b ? T.lemma.get(b) || b : t; };
  var rows = [], seen = new Set(), byId = new Map(), idx = new Map();
  (o.candidates || []).slice().sort(function (a, b) { return a.id - b.id; }).forEach(function (c) {
    var key = norm(c.text), toks;
    if (seen.has(key) || !lengthOk(c.text, o.code) || !(toks = tokenize(c.text, o.code)).length) return;
    var lv = 0;
    for (var j = 0; j < toks.length; j++) { var l = NEVER.test(toks[j]) ? 0 : tokenLevel(T, toks[j]); if (!l) return; if (l > lv) lv = l; }
    seen.add(key);
    var row = { id: c.id, t: c.text, th: c.th || '', au: !!c.au, lv: lv, n: toks.length, heads: Array.from(new Set(toks.map(lemmaOf))), heavy: toks.some(function (t) { return HEAVY.has(t); }) };
    // ยิ่งน้อยยิ่งดี: มีคำแปลไทย → มีเสียงเจ้าของภาษา (ผ่านการอ่านทวน) → ยาวราว 7 คำ → ไม่มีคำหนัก
    row.s = (row.th ? 0 : 20) + (row.au ? 0 : 4) + Math.abs(row.n - 7) + (row.n < 3 ? 8 : 0) + (row.heavy ? 12 : 0) + (/^[A-Z"']/.test(row.t) && /[.?!"]$/.test(row.t) ? 0 : 6);
    byId.set(c.id, row);
    rows.push(row);
  });
  rows.forEach(function (r) { r.heads.forEach(function (h) { if (!idx.has(h)) idx.set(h, []); idx.get(h).push(r); }); });
  var picked = new Map(), have = new Map();
  function pick(r) { picked.set(r.id, r); (r.heads || []).forEach(function (h) { have.set(h, (have.get(h) || 0) + 1); }); }
  // 1) ประโยคของชุดเดิมทุกประโยค (คีย์การ์ด ::s:: ผูกกับ id) — หายจาก Tatoeba แล้วก็ใช้ข้อความเดิม
  (o.prev ? o.prev.s : []).forEach(function (p) {
    var r = byId.get(p.id);
    if (r && r.t === p.t) { if (!r.th && p.th) r.th = p.th; pick(r); return; }
    pick({ id: p.id, t: p.t, th: p.th || '', au: !!p.au, heads: Array.from(new Set(tokenize(p.t, o.code).map(lemmaOf))) });
  });
  // 2) ประโยคที่มีคำแปลไทยอยู่แล้ว — เฉพาะที่มีคำซึ่งยังมีไม่ถึง 2 ประโยค
  rows.filter(function (r) { return r.th && !picked.has(r.id) && !r.heavy; }).sort(function (a, b) { return a.s - b.s || a.id - b.id; }).forEach(function (r) { if (picked.size < cap && r.heads.some(function (h) { return (have.get(h) || 0) < 2; })) pick(r); });
  // 3) ครอบคลุมคำ: ระดับง่ายก่อน คำละ 2 ประโยค (A1–B1) หรือ 1 (B2 ขึ้นไป) — ประโยคที่คำอื่นไม่ยากเกินคำนั้น
  for (var round = 1; round <= 2; round++) {
    T.heads.slice().sort(function (a, b) { return a.lv - b.lv || a.r - b.r; }).forEach(function (w) {
      if (picked.size >= cap || (have.get(w.id) || 0) >= round || (round > 1 && w.lv > 3)) return;
      var best = null, bs = Infinity;
      (idx.get(w.id) || []).forEach(function (r) {
        if (picked.has(r.id)) return;
        var s = r.s + Math.max(0, r.lv - w.lv) * 6;
        if (s < bs) { bs = s; best = r; }
      });
      if (best) pick(best);
    });
  }
  var s = Array.from(picked.values()).sort(function (a, b) { return a.id - b.id; }).map(function (r) {
    var x = { id: r.id, t: r.t };
    if (r.th) x.th = r.th;
    if (r.au) x.au = 1;
    if (tokenize(r.t, o.code).some(function (t) { return NEVER.test(t); })) x.h = 1;
    return x;
  });
  var f = T.heads.filter(function (w) { return T.forms.has(w.id); }).map(function (w) { return [w.id].concat(T.forms.get(w.id)).join(' '); });
  return { v: 3, lang: o.lang, src: o.src, w: T.heads.concat(T.hidden), f: f, s: s };
}

// ไฟล์เก็บแบบ gzip (ระดับ 9) ต้นฉบับเดิมทุกไบต์เมื่อ build ซ้ำ: mtime = 0 (ค่าเริ่มต้นของ Node) และ OS byte ตายตัว = 3
function packBytes(pack) {
  var raw = Buffer.from(JSON.stringify(pack));
  var gz = zlib.gzipSync(raw, { level: 9 });
  gz[9] = 3;
  return { raw: raw, gz: gz };
}
// ชื่อไฟล์ตาม hash ของเนื้อหา (JSON ก่อนบีบ) — เนื้อเปลี่ยนชื่อเปลี่ยน
function packFileName(lang, pack) {
  var h = crypto.createHash('sha256').update(JSON.stringify(pack)).digest('hex').slice(0, 8);
  return lang + '-' + h + '.json.gz';
}

// รหัสต่อภาษา: freq = path ใน hermitdave/FrequencyWords (ตรวจด้วย HEAD ว่ามีไฟล์จริง 2026-11-26; null = repo ไม่มีไฟล์ → ไม่สร้าง pack) · tat = รหัส Tatoeba 3 ตัว (จากความรู้ ยังไม่ได้เปิดยืนยัน — sandbox เข้า tatoeba.org ไม่ได้)
var LANGS = {
  'lang-en': { code: 'en', freq: 'content/2018/en/en_50k.txt', tat: 'eng' },
  'lang-jp': { code: 'ja', freq: 'content/2016/ja/ja_50k.txt', tat: 'jpn' },
  'lang-cn': { code: 'zh', freq: 'content/2018/zh_cn/zh_cn_50k.txt', tat: 'cmn' },
  'lang-yue': { code: 'yue', freq: null, tat: 'yue' },
  'lang-kr': { code: 'ko', freq: 'content/2018/ko/ko_50k.txt', tat: 'kor' },
  'lang-de': { code: 'de', freq: 'content/2018/de/de_50k.txt', tat: 'deu' },
  'lang-in': { code: 'hi', freq: 'content/2016/hi/hi_50k.txt', tat: 'hin' },
  'lang-fr': { code: 'fr', freq: 'content/2018/fr/fr_50k.txt', tat: 'fra' },
  'lang-it': { code: 'it', freq: 'content/2018/it/it_50k.txt', tat: 'ita' },
  'lang-mm': { code: 'my', freq: null, tat: 'mya' },
  'lang-kh': { code: 'km', freq: null, tat: 'khm' },
  'lang-la': { code: 'lo', freq: null, tat: 'lao' },
  'lang-vn': { code: 'vi', freq: 'content/2018/vi/vi_50k.txt', tat: 'vie' },
  'lang-my': { code: 'ms', freq: 'content/2018/ms/ms_50k.txt', tat: 'zsm' },
  'lang-ar': { code: 'ar', freq: 'content/2018/ar/ar_50k.txt', tat: 'ara' },
  'lang-es': { code: 'es', freq: 'content/2018/es/es_50k.txt', tat: 'spa' },
  'lang-pt': { code: 'pt', freq: 'content/2018/pt/pt_50k.txt', tat: 'por' },
  'lang-ru': { code: 'ru', freq: 'content/2018/ru/ru_50k.txt', tat: 'rus' }
};

module.exports = {
  MIN_SENTENCES: MIN_SENTENCES,
  LEVEL_BANDS: LEVEL_BANDS, DEFAULT_CAPS: DEFAULT_CAPS, LANGS: LANGS,
  levelOfRank: levelOfRank, parseFreq: parseFreq, tokenize: tokenize, lengthOk: lengthOk,
  parseKaikkiLine: parseKaikkiLine, mergeKaikki: mergeKaikki,
  parseSentenceLine: parseSentenceLine, parseLinkLine: parseLinkLine, parseAudioLine: parseAudioLine,
  parseCefr: parseCefr, parseMap: parseMap, parseKaikkiFull: parseKaikkiFull, mergeKaikkiFull: mergeKaikkiFull,
  contractionBase: contractionBase, buildWordsV3: buildWordsV3, tokenLevel: tokenLevel, buildPackV3: buildPackV3,
  buildPack: buildPack, parseTsChars: parseTsChars, packFileName: packFileName, packBytes: packBytes
};
