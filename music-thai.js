/* music-thai.js — ด่านดนตรีไทยของ music.html: ระนาดเอก (ทำนอง โน้ตไทย) และจังหวะไทย (ฉิ่ง กลองแขก) ไม่แตะ DOM · กฎ: docs/rules/music.md
   โน้ตไทย: ห้องละ 4 ช่อง คั่นด้วยเว้นวรรค ช่องสุดท้าย = จังหวะตก · ' = เสียงสูง · , = เสียงต่ำ · ~ = กรอ (แตะค้าง) · + = คู่แปด (ตีลูกที่ต่ำลง 7 ลูกพร้อมกัน) · - = ลากเสียง
   ที่มาของทำนอง (เพลงเก่า หมดลิขสิทธิ์): "รวมโน้ตชมรมดนตรีไทย ชสว." note.warut.net ทางขลุ่ยเพียงออ เทียบกับทางซออู้/ซอด้วงของแหล่งเดียวกัน
     แขกบรเทศ สองชั้น (ของเก่า) · ค้างคาวกินกล้วย (ของเก่า) · ลาวดวงเดือน สองชั้น ท่อน 1 (กรมหมื่นพิไชยมหินทโรดม สิ้นพระชนม์ พ.ศ. 2452)
   ที่มาของหน้าทับ: ปรบไก่ + ตำแหน่งฉิ่ง–ฉับ = อานุภาพ คำมา, วารสารดนตรีรังสิต 13(2) 2561 น. 148–149 (อ้างคู่มือของกรมศิลปากร 2538) · สองไม้ ลาว = note.warut.net/basic/drums.html
   ความถี่: ตารางเสียงกรมศิลป์ note.warut.net/tools/freq.html (คู่แปดแบ่ง 7 เสียงเท่ากัน) · แบบฝึกที่ไม่มีชื่อเพลงแต่งเอง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicThai = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LET = 'ดรมฟซลท', BARS = 22, DO = 10, BASE = 188.9; // ลูกที่ 1 = ลาต่ำ 188.9 Hz … ลูกที่ 22 = ลาสูง · ด กลาง = ลูกที่ 10
  var MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRASE = 16; // วรรค = 4 ห้อง
  var KB1 = "---ซ -ลลล ---ด' -ลลล -ซซซ -ล-ซ ---ม -มมม -ลซม ซมรด --มร ดร-ม -ซ-ล ด'ลซม ---ร ซมรด";
  var KB2 = "-ม'ม'ม' -ร'-ด' -ร'-ด' -ซ-ล -ซซซ รมซล -ด'ด'ด' ซลด'ร' -ลซม ซมรด --มร ดร-ม -ซ-ล ด'ลซม ---ร ซมรด";
  var BAT1 = "-ล-ซ ซซ-ม' --ซ'ม' --ร'ม' --ซ'ม' --ร'ม' ซ'ม'ร'ด' -ร'-ม' -ล-ซ ซซ-ม' --ซ'ม' --ร'ม' --ซ'ม' --ร'ม' ซ'ม'ร'ด' -ร'-ด'";
  var BAT2 = "---- -ร'-ร' --ม'ร' ด'ร'-- ม'ร'ด'ร' ม'ร'ด'ท ลซลท ลทด'ร' ---- -ร'-ร' --ม'ร' ด'ร'-- ม'ร'ด'ร' ม'ด'ร'ม' ซ'ม'ร'ด' -ท-ล";
  var BAT3 = "---- -ล-ล --ด'ล ซม-ซ -ม-ล ซม-ซ ลซมซ ลด'-ล ---- -ล-ล --ด'ล ซม-ซ -ม-ล ซม-ซ -ม'-ร' ซ'ม'ม'ม'";
  var LAO = "---- ---- -ดรม -ซ-ด' ---ด' -ด'ด'ด' ซลด'ล ซม-ซ ---ซ -ซซซ -มซม ซลด'ล --ด'ล -ซ-ม รมซม รด-ร ---ร -รรร ซลซด' -ร'-ม' -ซ'-- -ด-ร -มซร มรดล ---- -ด'-ม ---- -ซ-ล --ด'ล ซมซล -ด'ร'ม' -ร'-ด'";
  // id ห้ามเปลี่ยน (เป็นคีย์ของความคืบหน้าใน tanot:music:play) · ms = เวลาต่อหนึ่งช่องตอนฟัง
  var RANAT = [
    { id: 'r01', th: 'ด ร ม', en: 'Do Re Mi', ms: 230, tune: '---ด ---ร ---ม ---ร ---ด ---ร ---ม ---ด -ด-ร -ม-ร -ด-ร ---ม -ม-ร -ด-ร -ม-ร ---ด' },
    { id: 'r02', th: 'เพิ่ม ซ ล', en: 'Add Sol and La', ms: 230, tune: '---ด -ร-ม ---ซ ---ล ---ซ -ม-ร ---ม ---ด -ด-ร -ม-ซ -ล-ซ ---ม -ซ-ล -ซ-ม -ร-ม ---ด' },
    { id: 'r03', th: 'ขึ้นเสียงสูง', en: 'High notes', ms: 230, tune: "---ซ ---ล ---ด' ---ล ---ซ ---ล ---ร' ---ด' -ซ-ล -ด'-ร' -ม'-ร' ---ด' -ร'-ด' -ล-ซ -ม-ร ---ด" },
    { id: 'r04', th: 'กรอ', en: 'Rolls', ms: 230, tune: '---ซ~ ---- ---ล~ ---- ---ซ~ ---- ---ม~ ---- ---ร~ ---- ---ม~ ---- -ซ-ล -ซ-ม -ร-ม ---ด~' },
    { id: 'r05', th: 'แขกบรเทศ ท่อน 1', en: 'Khaek Borathet, part 1', ms: 230, tune: KB1, song: true },
    { id: 'r06', th: 'แขกบรเทศ ท่อน 2', en: 'Khaek Borathet, part 2', ms: 230, tune: KB2, song: true },
    { id: 'r07', th: 'คู่แปด', en: 'Octaves', ms: 250, tune: '---ด+ ---ร+ ---ม+ ---ซ+ ---ม+ ---ร+ ---ม+ ---ด+ -ด+-ร+ -ม+-ร+ -ด+-ร+ ---ม+ -ซ+-ม+ -ร+-ม+ -ซ+-ร+ ---ด+' },
    { id: 'r08', th: 'ค้างคาวกินกล้วย ท่อน 1', en: 'Khang Khao Kin Kluai, part 1', ms: 190, tune: BAT1, song: true },
    { id: 'r09', th: 'ค้างคาวกินกล้วย ท่อน 2–3', en: 'Khang Khao Kin Kluai, parts 2–3', ms: 190, tune: BAT2 + ' ' + BAT3, song: true },
    { id: 'r10', th: 'ลาวดวงเดือน ท่อน 1', en: 'Lao Duang Duean, part 1', ms: 260, tune: LAO, song: true }
  ];
  function rep(b, n) { var o = []; while (n--) o = o.concat(b); return o; }
  /* จังหวะไทย: รูปแบบเดียวกับ music-beat.js แต่หนึ่งแถว = 2 ห้องไทย · i ฉิ่ง a ฉับ T ติง M ทั่ม J โจ๊ะ Y จ๊ะ · จังหวะตกอยู่ช่องคู่ (up)
     ching = ฉิ่งที่เล่นคลอให้: 1 = ชั้นเดียว (ห้องละฉิ่ง–ฉับ) · 2 = สองชั้น (ฉิ่ง–ฉับ คนละห้อง) */
  var BEATS = [
    { id: 't01', th: 'ฉิ่ง–ฉับ สองชั้น', en: 'Ching–chap, medium', bpm: 84, bars: rep(['. . . i . . . a'], 6) },
    { id: 't02', th: 'ฉิ่ง–ฉับ ชั้นเดียว', en: 'Ching–chap, fast', bpm: 84, bars: rep(['. i . a . i . a'], 4) },
    { id: 't03', th: 'ฉิ่ง–ฉับ สามชั้น', en: 'Ching–chap, slow', bpm: 92, bars: rep(['. . . . . . . i', '. . . . . . . a'], 4) },
    { id: 't04', th: 'ติง ทั่ม', en: 'Ting and thum', bpm: 76, bars: rep(['. T . M . T . M'], 4), ching: 1 },
    { id: 't05', th: 'โจ๊ะ จ๊ะ', en: 'Jo and ja', bpm: 72, bars: rep(['. . J Y . T . M'], 4), ching: 1 },
    { id: 't06', th: 'สองไม้ ชั้นเดียว', en: 'Song Mai, fast', bpm: 72, bars: rep(['. . J Y T T . M'], 4), ching: 1, song: true },
    { id: 't07', th: 'สองไม้ สองชั้น', en: 'Song Mai, medium', bpm: 72, bars: rep(['. . J Y T T . T', '. . J Y T T . M'], 2), ching: 2, song: true },
    { id: 't08', th: 'หน้าทับลาว', en: 'Lao pattern', bpm: 76, bars: rep(['. T . J . T . T', '. . T M . T . M'], 3), ching: 2, song: true },
    { id: 't09', th: 'ปรบไก่ ชั้นเดียว', en: 'Prop Kai, fast', bpm: 72, bars: rep(['. . T M . T . .', 'T M . T . M T M'], 3), ching: 1, song: true },
    { id: 't10', th: 'ปรบไก่ สองชั้น', en: 'Prop Kai, medium', bpm: 76, bars: rep(['. . M T . J . Y', '. J . Y . J . Y', '. T . M . T . T', '. M . T . T . M'], 2), ching: 2, song: true }
  ];
  BEATS.forEach(function (s) { s.up = .5; });
  /** ฉิ่งที่คลอตรงจังหวะที่ t (หน่วยเดียวกับ music-beat) → 'ching' | 'chap' | '' */
  function ching(s, t) { var k = Math.round((t - .5) / s.ching); return !s.ching || k < 0 ? '' : s.ching === 2 && Math.round(t - .5) % 2 === 0 ? '' : (s.ching === 2 ? (Math.round(t - .5) - 1) / 2 : k) % 2 ? 'chap' : 'ching'; }

  /** → [{m, at, d, roll, oct}] m = ลูกที่ 1–22 · at = ช่องที่ · d = จำนวนช่องถึงโน้ตถัดไป */
  function parse(tune) {
    var out = [], at = 0;
    tune.split(' ').forEach(function (room) {
      (room.match(/-|[ดรมฟซลท][',]?[~+]?/g) || []).forEach(function (c) {
        if (c !== '-') out.push({ m: DO + LET.indexOf(c[0]) + (c.indexOf("'") > 0 ? 7 : c.indexOf(',') > 0 ? -7 : 0), at: at, roll: c.indexOf('~') > 0, oct: c.indexOf('+') > 0 });
        at++;
      });
    });
    out.forEach(function (n, i) { n.d = (i + 1 < out.length ? out[i + 1].at : at) - n.at || 1; });
    return out;
  }
  /** วรรคที่มีโน้ตพลาด เป็นชุดโน้ตพร้อมซ้อม */
  function missed(notes, bad) {
    var on = {}; bad.forEach(function (i) { on[Math.floor(notes[i].at / PHRASE)] = 1; });
    return Object.keys(on).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return notes.filter(function (n) { return Math.floor(n.at / PHRASE) === k; }); });
  }
  /** ช่วงลูกที่ใช้ (อย่างน้อย 9 ลูก) ใช้จัดกล้อง */
  function span(notes) {
    var a = BARS, b = 1; notes.forEach(function (n) { a = Math.min(a, n.oct ? n.m - 7 : n.m); b = Math.max(b, n.m); });
    while (b - a < 8) { if (b < BARS) b++; if (b - a < 8 && a > 1) a--; } return [a, b];
  }
  var letter = function (m) { return LET[(m - DO + 14) % 7]; }, level = function (m) { return Math.floor((m - DO) / 7); }; // level: -1 ต่ำ 0 กลาง 1 สูง
  /** เลขโน้ต MIDI (มีเศษ) ของลูกที่ m · west = บันไดเสียงสากล (ด = B♭) */
  function midi(m, west) { return west ? 70 + 12 * level(m) + MAJOR[(m - DO + 14) % 7] : 69 + 12 * Math.log2(BASE * Math.pow(2, (m - 1) / 7) / 440); }
  return { BARS: BARS, PHRASE: PHRASE, RANAT: RANAT, BEATS: BEATS, ching: ching, parse: parse, missed: missed, span: span, letter: letter, level: level, midi: midi };
});
