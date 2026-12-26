/* music-thai.js — ด่านดนตรีไทยของ music.html: ระนาดเอก ฆ้องวงใหญ่ ขิม (ทำนอง โน้ตไทย) จังหวะไทย (ฉิ่ง กลองแขก) และวงคลอ ไม่แตะ DOM · กฎ: docs/rules/music.md
   โน้ตไทย: ห้องละ 4 ช่อง คั่นด้วยเว้นวรรค ช่องสุดท้าย = จังหวะตก · ' = เสียงสูง · , = เสียงต่ำ · ~ = กรอ (แตะค้าง) · /N = คู่ N (มือซ้ายตีลูกที่ต่ำลง N−1 ลูกพร้อมกัน) · + = /8 · - = ลากเสียง
   ที่มาของทำนอง (เพลงเก่า หมดลิขสิทธิ์): "รวมโน้ตชมรมดนตรีไทย ชสว." note.warut.net ทางขลุ่ยเพียงออ เทียบกับทางซออู้/ซอด้วงของแหล่งเดียวกัน
     แขกบรเทศ สองชั้น (ของเก่า) · ค้างคาวกินกล้วย (ของเก่า) · ลาวดวงเดือน สองชั้น ท่อน 1 (กรมหมื่นพิไชยมหินทโรดม สิ้นพระชนม์ พ.ศ. 2452)
   ทางฆ้องวงใหญ่ (รวมคู่ 4 5 6 8 ของมือซ้าย): ลาวดวงเดือน ท่อน 1 และ 3 = note.warut.net/short-song/lao_duang_duen.html (คู่หนึ่งจุดที่ต้นฉบับพิมพ์ "3/6" แล้วมีดาวต่อท้าย อ่านเป็น ม สูง คู่ 6)
     ฉิ่งมุล่ง (ของเก่า เพลงฝึกมือ) = note.warut.net/exercise/mulong.html ตัดมาเฉพาะวรรคที่ไม่มีโน้ตสะบัด · ทางขิม แขกบรเทศ ชั้นเดียว/สองชั้น = note.warut.net/basic/khim.html
   ทางจะเข้: note.warut.net/basic/jake.html (แขกบรเทศ ชั้นเดียว ท่อน 1 · ลาวจ้อย สองชั้น · ลาวเสี่ยงเทียน สองชั้น ท่อน 2 · ลาวดวงเดือน สองชั้น ท่อน 1) ตัดเครื่องหมายไม้ดีดและเลขนิ้วออก โน้ตและห้องตามต้นฉบับ
     สายจะเข้: สายเอก = ด สายทุ้ม = ซ ต่ำ สายลวด = ด ต่ำ นม 11 อัน เลื่อนนมละหนึ่งเสียง (สายเอกสุดที่ ซ สูง ตรงกับโน้ตจะเข้ที่มี ดํ–ซํ)
   โปงลาง: เต้ยธรรมดา (เพลงพื้นบ้านอีสาน) = note.warut.net/school-event/openhouse67.html (เลข 8 9 ในต้นฉบับ = ด ร สูง) · 12 ลูก ม ซ ล ด ร ม ซ ล ด ร ม ซ จากต่ำไปสูง = ศูนย์สารนิเทศอีสานสิรินธร isancenter.msu.ac.th/?p=1077 (อ่านจากผลค้นหา)
   ลำดับลูก: ระนาดเอก 22 ลูก ต่ำสุด ซ · ฆ้องวงใหญ่ 16 ลูก ต่ำสุด ม = freq.html ด้านล่าง ตรงกับขจรศิษฎ์ ชุมพร, วิทยานิพนธ์ สถาบันบัณฑิตพัฒนศิลป์ 2566 น. 4 (ใช้ชื่อเสียงคนละทาง: เพียงออบน = ลูกที่ 13)
   แถวเสียงขิม: อ่านจากโน้ตขิม 3 บรรทัด note.warut.net/basic/khim1.html (ขวา ด–ม และ ล ต่ำ · กลาง ฟ–ท · ซ้าย ด สูง–ล สูง) สายที่ไม่มีในโน้ตเติมจากหย่องซ้ายแบ่งสาย 2:3 (ซ้ายสูงกว่ากลางคู่ห้า) — ยังไม่ได้เทียบกับขิมจริง
   ที่มาของหน้าทับ: ปรบไก่ + ตำแหน่งฉิ่ง–ฉับ = อานุภาพ คำมา, วารสารดนตรีรังสิต 13(2) 2561 น. 148–149 (อ้างคู่มือของกรมศิลปากร 2538) · สองไม้ ลาว = note.warut.net/basic/drums.html
   ความถี่: ตารางเสียงกรมศิลป์ note.warut.net/tools/freq.html (คู่แปดแบ่ง 7 เสียงเท่ากัน) · แบบฝึกที่ไม่มีชื่อเพลงแต่งเอง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicThai = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LET = 'ดรมฟซลท', BARS = 22, DO = 11, BASE = 171.1; // เลขเสียง m = ลูกระนาด: 1 = ซ ต่ำ 171.1 Hz · 11 = ด กลาง · 22 = ซ สูง (ฆ้องและขิมใช้เลขเดียวกัน)
  /* เครื่องทำนองไทย: ช่วงเสียงที่มี · ขิมเสียงต่ำกว่าระนาดหนึ่งช่วงคู่แปด */
  var TUNED = { ranat: { lo: 1, hi: BARS }, khong: { lo: 6, hi: 21 }, khim: { lo: 9, hi: 23, shift: -12 },
    jakhe: { lo: 4, hi: 22, shift: -12, keys: [4, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] }, pong: { lo: 6, hi: 22, shift: 2, west: true, keys: [6, 8, 9, 11, 12, 13, 15, 16, 18, 19, 20, 22] } }; // keys = เสียงที่มีจริง (ไม่ใส่ = ครบ) · โปงลางเทียบสากลเสมอ (ด = โด)
  var KHIM = [9, 13, 17]; // เสียงของสายใกล้ตัวที่สุดในแถวขวา กลาง ซ้าย (แถวละ 7 สาย)
  var MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRASE = 16; // วรรค = 4 ห้อง
  var KB1 = "---ซ -ลลล ---ด' -ลลล -ซซซ -ล-ซ ---ม -มมม -ลซม ซมรด --มร ดร-ม -ซ-ล ด'ลซม ---ร ซมรด";
  var KB2 = "-ม'ม'ม' -ร'-ด' -ร'-ด' -ซ-ล -ซซซ รมซล -ด'ด'ด' ซลด'ร' -ลซม ซมรด --มร ดร-ม -ซ-ล ด'ลซม ---ร ซมรด";
  var BAT1 = "-ล-ซ ซซ-ม' --ซ'ม' --ร'ม' --ซ'ม' --ร'ม' ซ'ม'ร'ด' -ร'-ม' -ล-ซ ซซ-ม' --ซ'ม' --ร'ม' --ซ'ม' --ร'ม' ซ'ม'ร'ด' -ร'-ด'";
  var BAT2 = "---- -ร'-ร' --ม'ร' ด'ร'-- ม'ร'ด'ร' ม'ร'ด'ท ลซลท ลทด'ร' ---- -ร'-ร' --ม'ร' ด'ร'-- ม'ร'ด'ร' ม'ด'ร'ม' ซ'ม'ร'ด' -ท-ล";
  var BAT3 = "---- -ล-ล --ด'ล ซม-ซ -ม-ล ซม-ซ ลซมซ ลด'-ล ---- -ล-ล --ด'ล ซม-ซ -ม-ล ซม-ซ -ม'-ร' ซ'ม'ม'ม'";
  var LAO = "---- ---- -ดรม -ซ-ด' ---ด' -ด'ด'ด' ซลด'ล ซม-ซ ---ซ -ซซซ -มซม ซลด'ล --ด'ล -ซ-ม รมซม รด-ร ---ร -รรร ซลซด' -ร'-ม' -ซ'-- -ด-ร -มซร มรดล ---- -ด'-ม ---- -ซ-ล --ด'ล ซมซล -ด'ร'ม' -ร'-ด'";
  var MU1 = "---ล/4 -ดด'ด' -ม'+ร'+ด'+ -ล/4-ด'+ -ล/4-ด ด'ด'-ร'+ -ม'+ร'+ด'+ -ล+-ซ+ ด'ลซฟ ซฟมร มรดร มฟซล+"; // ต้นฉบับเล่นสองเที่ยว
  var MU3 = "-ด/4-ด -ร/4-ร มรดท, ล,ท,ดร มดรม รมฟซ ฟมรด มรดซ, -ด/4-ด -ร/4-ร มรดท, ล,ท,ดร -ดรม ฟรมฟ ซมฟซ ลฟซล";
  var LK1 = "---- ---- -ดรม -ซ/4-ด'+ ---- ---- ซลด'ล ซม-ซ/4 ---- ---- -มซม -ด'+-ล+ --ด'+ล+ -ซ+-ม/4 รมซม รด-ร/4 ---- ---- ซลซด'+ -ร'+-ม'+ -ม'/6-- -ด'+-ร'+ -ม'+-ร'+ -ด'+-ล/4 ---- -ด'+-ม/4 ---- -ซ+-ล+ --ด'ล ซมซล ซลด'ล -ซ,ซซ+";
  var LK3 = "---- ---- -ด'-ม ซลซด'+ ---- ---- ซลซด' ซลซม/4 --รม ซลซด' --ซด' ซลซม --ซด' ซลซม ซมรม ซล-ซ/4";
  var LK3B = "---- ---- -ด'-ม ซลซ,ซ/5 ---- -ด'+-ล+ -ซ+-ม/4 -ร/4-ด/4 ---- ดรมซ+ -ล+-ซ+ -มรด -ลด'ร' ด'ลด'ซ ลซมซ/4 -ล/4-ด'+";
  var KM0 = "ด'ลลล ด'ลลล ด'ซซซ ด'ลซม ซมรด ซดรม ซลซม ซมรด ซลด'ร' ม'ร'ด'ล ซมซล ซลด'ร' ซมรด ซดรม ซลซม ซมรด";
  var KM1 = "---ซ ลลลล ---ด' ลลลล -ซซซ -ล-ซ ---ม -มมม ซลซม ซมรด ซลซด ด'รร'ม รมซล ด'ลซม ซลซม ซมรด";
  var KM2 = "ซดรม ซมรด ซลทด' ร'ด'ทล ด'ซซ'ซ ด'ลล'ล ร'ดด'ด ม'รร'ร ซลซม ซมรด ซลซด ด'รร'ม รมซล ด'ลซม ซลซม ซมรด";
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
    { id: 'r10', th: 'ลาวดวงเดือน ท่อน 1', en: 'Lao Duang Duean, part 1', ms: 260, tune: LAO, song: true, lao: true }
  ];
  var KHONG = [
    { id: 'g01', th: 'ด ร ม', en: 'Do Re Mi', ms: 240, tune: RANAT[0].tune },
    { id: 'g02', th: 'เพิ่ม ซ ล', en: 'Add Sol and La', ms: 240, tune: RANAT[1].tune },
    { id: 'g03', th: 'ลงเสียงต่ำ', en: 'Low notes', ms: 240, tune: '---ด ---ล, ---ซ, ---ล, ---ด ---ร ---ล, ---ด -ร-ด -ล,-ซ, -ล,-ด ---ร -ม-ร -ด-ล, -ซ,-ล, ---ด' },
    { id: 'g04', th: 'คู่แปด', en: 'Octaves', ms: 260, tune: '---ซ+ ---ล+ ---ด\'+ ---ล+ ---ซ+ ---ล+ ---ร\'+ ---ด\'+ -ซ+-ล+ -ด\'+-ร\'+ -ม\'+-ร\'+ ---ด\'+ -ร\'+-ด\'+ -ล+-ซ+ -ล+-ซ+ ---ด\'+' },
    { id: 'g05', th: 'คู่สี่', en: 'Fourths', ms: 260, tune: '---ด/4 ---ร/4 ---ม/4 ---ร/4 ---ม/4 ---ซ/4 ---ล/4 ---ซ/4 -ม/4-ร/4 -ด/4-ร/4 -ม/4-ซ/4 ---ล/4 -ซ/4-ม/4 -ร/4-ม/4 -ร/4-ด/4 ---ด\'+' },
    { id: 'g06', th: 'ฉิ่งมุล่ง ท่อน 1', en: 'Ching Mulong, part 1', ms: 220, tune: MU1 + ' ' + MU1, song: true },
    { id: 'g07', th: 'ฉิ่งมุล่ง ท่อน 3', en: 'Ching Mulong, part 3', ms: 220, tune: MU3, song: true },
    { id: 'g08', th: 'ลาวดวงเดือน ท่อน 1', en: 'Lao Duang Duean, part 1', ms: 260, tune: LK1, song: true, lao: true },
    { id: 'g09', th: 'ลาวดวงเดือน ท่อน 3', en: 'Lao Duang Duean, part 3', ms: 260, tune: LK3, song: true, lao: true },
    { id: 'g10', th: 'ลาวดวงเดือน ท่อน 3 ตอนท้าย', en: 'Lao Duang Duean, part 3 ending', ms: 260, tune: LK3B, song: true, lao: true }
  ];
  var KHIMS = [
    { id: 'k01', th: 'แถวขวา ด ร ม', en: 'Right row: Do Re Mi', ms: 240, tune: RANAT[0].tune },
    { id: 'k02', th: 'แถวกลาง ซ ล', en: 'Middle row: Sol and La', ms: 240, tune: '---ซ ---ล ---ซ ---ล ---ฟ ---ซ ---ล ---ซ -ฟ-ซ -ล-ซ -ล-ท ---ล -ซ-ฟ -ซ-ล -ท-ล ---ซ' },
    { id: 'k03', th: "แถวซ้าย เสียงสูง", en: 'Left row: high notes', ms: 240, tune: "---ด' ---ร' ---ม' ---ร' ---ด' ---ม' ---ซ' ---ม' -ร'-ด' -ร'-ม' -ซ'-ม' ---ร' -ม'-ร' -ด'-ร' -ม'-ร' ---ด'" },
    { id: 'k04', th: 'สลับสามแถว', en: 'All three rows', ms: 240, tune: "---ด ---ซ ---ด' ---ซ ---ร ---ล ---ร' ---ล -ม-ซ -ล-ด' -ร'-ด' ---ล -ซ-ล -ซ-ม -ร-ม ---ด" },
    { id: 'k05', th: 'กรอ', en: 'Rolls', ms: 230, tune: "---ซ~ ---- ---ด'~ ---- ---ล~ ---- ---ซ~ ---- ---ม~ ---- ---ร~ ---- -ม-ซ -ล-ซ -ม-ร ---ด~" },
    { id: 'k06', th: 'แขกบรเทศ ชั้นเดียว', en: 'Khaek Borathet, fast', ms: 230, tune: KM0, song: true },
    { id: 'k07', th: 'แขกบรเทศ ท่อน 1', en: 'Khaek Borathet, part 1', ms: 230, tune: KM1, song: true },
    { id: 'k08', th: 'แขกบรเทศ ท่อน 2', en: 'Khaek Borathet, part 2', ms: 230, tune: KM2, song: true },
    { id: 'k09', th: 'ค้างคาวกินกล้วย ท่อน 1', en: 'Khang Khao Kin Kluai, part 1', ms: 200, tune: BAT1, song: true },
    { id: 'k10', th: 'ลาวดวงเดือน ท่อน 1', en: 'Lao Duang Duean, part 1', ms: 260, tune: LAO, song: true, lao: true }
  ];
  var JOI1 = "---ด รมซร ---- -ม-ร ---ด รมซร มรดร -ม-ซ ---ม ซลด'ซ ---ม รดรม --ซล -ด'-ร' ม'ร'ด'ล ด'ซซซ", JOI2 = "---ซ -ซซซ -ซ-ล ด'ร'ม'ล ---- -ซ-ล -ลซล ด'ซซซ ---ซ -ซซซ ซมรด -ร-ม ---- ซลด'ร' ม'ร'ด'ร' -ม'-ด'";
  var TIAN = "ซลซม ซรมซ ---- ---- ซลซม รด-ร ---- ----", TIAN2 = "-ม'-ร' -ด'-ม' --ด'ร' ม'ร'ด'ล --ด'ล ซมซล -ด'ร'ม' -ร'-ด'";
  var LJ = "---- ---- -ดรม -ซ-ด' ---ด' -ด'ด'ด' ซลด'ล ซม-ซ ---ซ -ซซซ -มซม ซลด'ล --ด'ล -ซ-ม รมซม รด-ร ---ร -รรร ซ,ล,ซ,ด -ดรม -ซ-- -ด-ร -มซร มรดล, ---- -ด'-ม ---- -ซ-ล --ด'ล ซมซล -ด'ร'ม' -ร'-ด'";
  var JAKHE = [
    { id: 'j01', th: 'สายเอก ด ร ม', en: 'First string: Do Re Mi', ms: 240, tune: RANAT[0].tune },
    { id: 'j02', th: 'ไล่นมขึ้นไป', en: 'Up the frets', ms: 240, tune: RANAT[1].tune },
    { id: 'j03', th: 'นมเสียงสูง', en: 'High frets', ms: 240, tune: KHIMS[2].tune },
    { id: 'j04', th: 'สายทุ้ม', en: 'Second string', ms: 240, tune: KHONG[2].tune },
    { id: 'j05', th: 'รัว', en: 'Tremolo', ms: 230, tune: RANAT[3].tune },
    { id: 'j06', th: 'แขกบรเทศ ชั้นเดียว', en: 'Khaek Borathet, fast', ms: 230, tune: "ด'ลลล ด'ลลล ด'ซซซ ด'ลซม ซมรด ซดรม ซลซม ซมรด", song: true },
    { id: 'j07', th: 'ลาวจ้อย ตอนต้น', en: 'Lao Joi, first half', ms: 250, tune: JOI1, song: true, lao: true },
    { id: 'j08', th: 'ลาวจ้อย ตอนท้าย', en: 'Lao Joi, second half', ms: 250, tune: JOI2, song: true, lao: true },
    { id: 'j09', th: 'ลาวเสี่ยงเทียน ท่อน 2', en: 'Lao Siang Thian, part 2', ms: 240, tune: TIAN + ' ' + TIAN + ' ' + TIAN2 + ' ' + TIAN2, song: true, lao: true },
    { id: 'j10', th: 'ลาวดวงเดือน ท่อน 1', en: 'Lao Duang Duean, part 1', ms: 260, tune: LJ, song: true, lao: true }
  ];
  var TOEI1 = '---ล -ด-ร -มรด -ล-ล ---ล -ด-ร -มรด -ล-ล ---- -ซมซ -ซ-ด -ดรม ---- -ล-ม -ล-ม -ล-ม', TOEI2 = '--ซร -ดลด -ด-ร -ม-ซ ---ด -ร-ม -ซมร -ดลด ---ซ -ม-ร -มรด -ล-ซ ---ซ -ม-ร -ด-ร มซ-ล';
  var PONG = [
    { id: 'p01', th: 'ล ด ร ม', en: 'La Do Re Mi', ms: 240, tune: '---ล, ---ด ---ร ---ด ---ล, ---ด ---ร ---ม -ร-ด -ร-ม -ร-ด ---ล, -ล,-ด -ร-ม -ร-ด ---ล,' },
    { id: 'p02', th: 'เพิ่ม ซ ล', en: 'Add Sol and La', ms: 240, tune: '---ม ---ซ ---ล ---ซ ---ม ---ร ---ม ---ซ -ล-ซ -ม-ร -ม-ซ ---ล -ซ-ม -ร-ม -ร-ด ---ล,' },
    { id: 'p03', th: 'ลูกเสียงสูง', en: 'Short high bars', ms: 240, tune: "---ล ---ด' ---ร' ---ด' ---ล ---ด' ---ม' ---ร' -ด'-ร' -ม'-ซ' -ม'-ร' ---ด' -ร'-ด' -ล-ซ -ล-ด' ---ล" },
    { id: 'p04', th: 'สองมือ คู่แปด', en: 'Two hands: octaves', ms: 260, tune: "---ล+ ---ด'+ ---ร'+ ---ด'+ ---ล+ ---ซ+ ---ม+ ---ซ+ -ล+-ซ+ -ม+-ซ+ -ล+-ด'+ ---ร'+ -ด'+-ล+ -ซ+-ม+ -ซ+-ม+ ---ล+" },
    { id: 'p05', th: 'มือซ้ายเสียงยืน', en: 'Left hand drone', ms: 260, tune: '---ด/3 ---ร/4 ---ม/5 ---ร/4 ---ม/5 ---ซ/7 ---ล/8 ---ซ/7 -ม/5-ร/4 -ม/5-ซ/7 -ล/8-ซ/7 ---ม/5 -ซ/7-ม/5 -ร/4-ด/3 -ร/4-ด/3 ---ล/8' },
    { id: 'p06', th: 'เต้ยธรรมดา ตอนต้น', en: 'Toei Thammada, first half', ms: 230, tune: TOEI1, song: true, lao: true },
    { id: 'p07', th: 'เต้ยธรรมดา ตอนท้าย', en: 'Toei Thammada, second half', ms: 230, tune: TOEI2, song: true, lao: true },
    { id: 'p08', th: 'เต้ยธรรมดา ทั้งเพลง', en: 'Toei Thammada, whole tune', ms: 200, tune: TOEI1 + ' ' + TOEI2, song: true, lao: true }
  ];
  function has(kit, m) { var t = TUNED[kit]; return m >= t.lo && m <= t.hi && (!t.keys || t.keys.indexOf(m) >= 0); }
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

  /* วงคลอ: เล่นถูกติดกันถึงเกณฑ์ เครื่องถัดไปเข้ามาร่วม · พลาด = เงียบหมดแล้วเริ่มนับใหม่ */
  var JOIN = [4, 8, 16], WORD = { T: 'ting', M: 'thum', J: 'jo', Y: 'ja' }, HAND = { mai: BEATS[6].bars[0] + ' ' + BEATS[6].bars[1], lao: BEATS[7].bars[0] + ' ' + BEATS[7].bars[1] };
  /** เสียงที่วงเล่นตรงช่อง k เมื่อเล่นถูกติดกัน streak ตัว → ['ching', 'ting', …] · ฉิ่งสองชั้น + หน้าทับสองไม้ หรือลาว */
  function band(s, k, streak) {
    var out = [], d = WORD[HAND[s.lao ? 'lao' : 'mai'].split(' ')[k % 16]];
    if (streak >= JOIN[0] && k % 4 === 3) out.push((k - 3) / 4 % 2 ? 'chap' : 'ching');
    if (streak >= JOIN[1] && d) out.push(d); return out;
  }

  /** → [{m, at, d, roll, low}] m = เสียงที่ (เลขลูกระนาด) · low = เสียงที่มือซ้ายตีคู่กัน (0 = ไม่มี) · at = ช่องที่ · d = จำนวนช่องถึงโน้ตถัดไป */
  function parse(tune) {
    var out = [], at = 0;
    tune.split(' ').forEach(function (room) {
      (room.match(/-|[ดรมฟซลท][',]?(?:[~+]|\/\d)?/g) || []).forEach(function (c) {
        var m = DO + LET.indexOf(c[0]) + (c.indexOf("'") > 0 ? 7 : c.indexOf(',') > 0 ? -7 : 0), p = c.indexOf('+') > 0 ? 8 : +(c.split('/')[1] || 0);
        if (c !== '-') out.push({ m: m, at: at, roll: c.indexOf('~') > 0, low: p ? m - p + 1 : 0 });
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
  function span(notes, kit) {
    var t = TUNED[kit || 'ranat'], a = t.hi, b = t.lo; notes.forEach(function (n) { a = Math.min(a, n.low || n.m); b = Math.max(b, n.m); });
    while (b - a < 8) { if (b < t.hi) b++; if (b - a < 8 && a > t.lo) a--; } return [a, b];
  }
  var letter = function (m) { return LET[(m - DO + 14) % 7]; }, level = function (m) { return Math.floor((m - DO) / 7); }; // level: -1 ต่ำ 0 กลาง 1 สูง
  /** แถวของขิมที่ควรตีเสียง m: 0 ขวา 1 กลาง 2 ซ้าย (ด–ม ขวา · ฟ–ท กลาง · ด สูงขึ้นไป ซ้าย) */
  function row(m) { return m < DO + 3 ? 0 : m < DO + 7 ? 1 : 2; }
  /** เลขโน้ต MIDI (มีเศษ) ของเสียงที่ m · west = บันไดเสียงสากล (ด = B♭) */
  function midi(m, west, kit) { var t = TUNED[kit] || {}; return (t.shift || 0) + (west || t.west ? 70 + 12 * level(m) + MAJOR[(m - DO + 14) % 7] : 69 + 12 * Math.log2(BASE * Math.pow(2, (m - 1) / 7) / 440)); }
  return { BARS: BARS, PHRASE: PHRASE, DO: DO, TUNED: TUNED, KHIM: KHIM, JOIN: JOIN, RANAT: RANAT, KHONG: KHONG, KHIMS: KHIMS, JAKHE: JAKHE, PONG: PONG, has: has, band: band, row: row, BEATS: BEATS, ching: ching, parse: parse, missed: missed, span: span, letter: letter, level: level, midi: midi };
});
