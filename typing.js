/* ══════════════════════════════════════════════════════════════════
   Tanot — typing.js
   ผังแป้น บทเรียน และที่เก็บความคืบหน้าของหน้าสอนพิมพ์ (ไม่แตะ DOM) — กติกาเมืองอยู่ typing-town.js,
   หน้าจออยู่ typing-game.js, ฉาก 3D อยู่ typing-3d.js + typing-people.js · กฎ: docs/rules/typing.md

   ขอบเขต: ผังแป้นพิมพ์ไทยเกษมณี (Kedmanee, มอก. 820-2538) ครบทั้ง 2 ชั้น (ไม่กด Shift / กด Shift)
   คู่กับผัง QWERTY ชั้นเดียวกัน — บทเรียนเดิมทุกบท (id ขึ้นต้น en-home … th-sentences) ใช้เฉพาะชั้นไม่กด
   Shift และไม่ถูกแก้เลย ส่วนบทชั้น Shift เป็น track ใหม่ (`en-shift*`, `th-shift-*`, ตั้ง `shift: true`)
   ความคืบหน้าผูกกับ `<trackId>::<ลำดับบท>` จึงห้ามเปลี่ยน id/ลำดับบทที่มีอยู่แล้ว เพิ่มได้เฉพาะต่อท้าย

   ตรวจคำตอบจาก "ตัวอักษรที่ได้จริง" (ค่าในช่องพิมพ์ / event.key) ไม่ใช้ keyCode — ใช้ได้ไม่ว่าเครื่องตั้งแป้นไทย
   เกษมณีหรือสลับภาษาผ่าน IME; ถ้าบทภาษาไทยได้ตัวอักษรละติน (event.key) จะขึ้นสถานะเตือนสั้นๆ ว่าแป้นไม่ใช่ภาษาไทย

   ผังแป้นทั้งสองชั้น (ตรวจทานได้ที่นี่ — tests/typing.spec.js อ่านตารางนี้เทียบกับ KB_ROWS ทุกปุ่ม)
   รูปแบบ: R<แถว> <ชั้น>: ตามลำดับปุ่มซ้าย→ขวา คั่นด้วยช่องว่าง (อักขระผสม เช่น ุ ็ แสดงเดี่ยวๆ ได้)
   R1 en  : ` 1 2 3 4 5 6 7 8 9 0 - =
   R1 EN^ : ~ ! @ # $ % ^ & * ( ) _ +
   R1 th  : _ ๅ / - ภ ถ ุ ึ ค ต จ ข ช
   R1 TH^ : % + ๑ ๒ ๓ ๔ ู ฿ ๕ ๖ ๗ ๘ ๙
   R2 en  : q w e r t y u i o p [ ] \
   R2 EN^ : Q W E R T Y U I O P { } |
   R2 th  : ๆ ไ ำ พ ะ ั ี ร น ย บ ล ฃ
   R2 TH^ : ๐ " ฎ ฑ ธ ํ ๊ ณ ฯ ญ ฐ , ฅ
   R3 en  : a s d f g h j k l ; '
   R3 EN^ : A S D F G H J K L : "
   R3 th  : ฟ ห ก ด เ ้ ่ า ส ว ง
   R3 TH^ : ฤ ฆ ฏ โ ฌ ็ ๋ ษ ศ ซ .
   R4 en  : z x c v b n m , . /
   R4 EN^ : Z X C V B N M < > ?
   R4 th  : ผ ป แ อ ิ ื ท ม ใ ฝ
   R4 TH^ : ( ) ฉ ฮ ฺ ์ ? ฒ ฬ ฦ
   (ตัวที่มักสลับ: ฃ ฅ ฦ ๅ ฯ — ฃ ๅ อยู่ชั้นไม่กด Shift · ฅ ฯ ฦ อยู่ชั้น Shift · เลขไทย ๑–๙ อยู่ชั้น Shift ของปุ่ม 2–0 - =
   ส่วน ๐ อยู่ชั้น Shift ของปุ่ม q)
   ══════════════════════════════════════════════════════════════════ */
(function () {
'use strict';

/* ══════════════════════════════════════════════════════════════════
   ผังแป้นพิมพ์ (สำหรับวาดคีย์บอร์ดเสมือน + หาตำแหน่งปุ่มที่ต้องกดถัดไป)
   แต่ละปุ่ม = [en, th, enShift, thShift] — สองตัวแรกคืออักษรที่ได้เมื่อไม่กด Shift (ลำดับเดิม ห้ามสลับ
   เพราะโค้ดเก่าอ่าน key[0]/key[1]) สองตัวหลังคืออักษรเมื่อกด Shift ค้าง · ตรงกับตารางในคอมเมนต์หัวไฟล์
   ══════════════════════════════════════════════════════════════════ */
var KB_ROWS = [
  [['`','_','~','%'],['1','ๅ','!','+'],['2','/','@','๑'],['3','-','#','๒'],['4','ภ','$','๓'],['5','ถ','%','๔'],['6','ุ','^','ู'],['7','ึ','&','฿'],['8','ค','*','๕'],['9','ต','(','๖'],['0','จ',')','๗'],['-','ข','_','๘'],['=','ช','+','๙']],
  [['q','ๆ','Q','๐'],['w','ไ','W','"'],['e','ำ','E','ฎ'],['r','พ','R','ฑ'],['t','ะ','T','ธ'],['y','ั','Y','ํ'],['u','ี','U','๊'],['i','ร','I','ณ'],['o','น','O','ฯ'],['p','ย','P','ญ'],['[','บ','{','ฐ'],[']','ล','}',','],['\\','ฃ','|','ฅ']],
  [['a','ฟ','A','ฤ'],['s','ห','S','ฆ'],['d','ก','D','ฏ'],['f','ด','F','โ'],['g','เ','G','ฌ'],['h','้','H','็'],['j','่','J','๋'],['k','า','K','ษ'],['l','ส','L','ศ'],[';','ว',':','ซ'],["'",'ง','"','.']],
  [['z','ผ','Z','('],['x','ป','X',')'],['c','แ','C','ฉ'],['v','อ','V','ฮ'],['b','ิ','B','ฺ'],['n','ื','N','์'],['m','ท','M','?'],[',','ม','<','ฒ'],['.','ใ','>','ฬ'],['/','ฝ','?','ฦ']]
];
/* ชื่อบทเรียนภาษาอังกฤษ (ชื่อบทเป็น UI — ภาษาไทยเดิมอยู่ใน TRACKS ที่ tests/typing.spec.js อ่าน) · [[...]] = ตัวอักษรไทยที่เป็นเนื้อหาฝึก ไม่แปล */
var LESSON_EN = {
  'พื้นฐาน a s d f': 'Basics: a s d f', 'พื้นฐาน j k l ;': 'Basics: j k l ;', 'รวมสองมือ': 'Both hands', 'คำสั้นแถวกลาง': 'Short home-row words',
  'ประโยคแถวกลาง': 'Home-row sentences', 'แถวบน q-p': 'Top row q-p', 'แถวล่าง z-/': 'Bottom row z-/', 'รวมทุกแถว': 'All rows',
  'ฝึกความแม่นยำ': 'Accuracy practice', 'ฝึกความเร็ว': 'Speed practice',
  'คำศัพท์ชุด 1': 'Word set 1', 'คำศัพท์ชุด 2': 'Word set 2', 'คำศัพท์ชุด 3': 'Word set 3', 'คำศัพท์ชุด 4': 'Word set 4',
  'ประโยคที่ 1': 'Sentence 1', 'ประโยคที่ 2': 'Sentence 2', 'ประโยคที่ 3': 'Sentence 3', 'ประโยคที่ 4': 'Sentence 4', 'ประโยคที่ 5': 'Sentence 5', 'ประโยคที่ 6': 'Sentence 6',
  'พื้นฐาน ฟ ห ก ด': 'Basics: [[ฟ ห ก ด]]', 'พื้นฐาน ่ า ส ว': 'Basics: [[่ า ส ว]]', 'เติมแป้นชิด (เ ้ ง)': 'Adding nearby keys ([[เ ้ ง]])', 'ทบทวนแถวกลาง': 'Home-row review',
  'แถวบน': 'Top row', 'แถวล่าง': 'Bottom row', 'คำในชีวิตประจำวัน': 'Everyday words', 'คำสองพยางค์': 'Two-syllable words', 'ทบทวนทุกแถว': 'Review all rows',
  'ตัวใหญ่ มือซ้าย': 'Capitals: left hand', 'ตัวใหญ่ มือขวา': 'Capitals: right hand', 'ตัวใหญ่ ผสม': 'Capitals: mixed',
  'เครื่องหมาย ! @ # $ %': 'Symbols: ! @ # $ %', 'เครื่องหมาย ( ) : " ?': 'Symbols: ( ) : " ?', 'เครื่องหมายอื่นๆ': 'Other symbols',
  'ศ ซ โ': '[[ศ ซ โ]]', 'ธ ฉ ฮ': '[[ธ ฉ ฮ]]', 'ณ ญ ษ ฤ': '[[ณ ญ ษ ฤ]]', 'สระ ็ ู': 'Vowels [[็ ู]]', 'วรรณยุกต์ ๊ ๋ และ ์': 'Tone marks [[๊ ๋]] and [[์]]',
  'ตัวที่ใช้น้อย': 'Rarely used letters', 'อักษรโบราณ ฃ ฅ ฦ': 'Archaic letters [[ฃ ฅ ฦ]]',
  'เลขไทย ๑–๕': 'Thai digits [[๑–๕]]', 'เลขไทย ๖–๙ และ ๐': 'Thai digits [[๖–๙]] and [[๐]]', 'ตัวเลขในชีวิตจริง': 'Real-life numbers', 'เครื่องหมาย': 'Symbols'
};
var HOME_KEYS_EN = ['a','s','d','f','j','k','l',';'];

/* ตารางย้อนกลับ: อักษร -> ตำแหน่งปุ่ม {r,c,shift} — ใช้หาว่าอักษรถัดไปที่ต้องพิมพ์อยู่ปุ่มไหนและต้องกด Shift ไหม
   (ใส่ชั้นไม่กด Shift ก่อน ไม่ทับตัวที่มีอยู่แล้ว — tests/typing.spec.js ยืนยันว่าไม่มีอักษรซ้ำข้ามชั้น) */
function buildCharMap(baseIdx) {
  var map = {};
  [false, true].forEach(function (shift) {
    KB_ROWS.forEach(function (row, r) {
      row.forEach(function (key, c) {
        var ch = key[baseIdx + (shift ? 2 : 0)];
        if (!(ch in map)) map[ch] = { r: r, c: c, shift: shift };
      });
    });
  });
  map[' '] = { space: true };
  return map;
}
var EN_CHAR_MAP = buildCharMap(0);
var TH_CHAR_MAP = buildCharMap(1);

/* ══════════════════════════════════════════════════════════════════
   โซนสีนิ้ว (แนวทางเดียวกับแอปสอนพิมพ์มืออาชีพ เช่น RapidTyping/Typiq) — คำนวณจากตำแหน่งคอลัมน์
   ในแต่ละแถว (ไม่ผูกกับอักษร เพราะตำแหน่งนิ้วอ้างอิงตามตำแหน่งแป้นจริง ใช้ได้ทั้งผัง EN/TH)
   8 นิ้ว: ก้อยซ้าย(lp) นางซ้าย(lr) กลางซ้าย(lm) ชี้ซ้าย(li) ชี้ขวา(ri) กลางขวา(rm) นางขวา(rr) ก้อยขวา(rp)
   ══════════════════════════════════════════════════════════════════ */
function fingerFor(r, c) {
  if (r === 0) { /* ` 1 2 3 4 5 6 7 8 9 0 - = */
    if (c <= 1) return 'lp'; if (c === 2) return 'lr'; if (c === 3) return 'lm';
    if (c === 4 || c === 5) return 'li'; if (c === 6 || c === 7) return 'ri';
    if (c === 8) return 'rm'; if (c === 9) return 'rr'; return 'rp';
  }
  if (r === 1) { /* q w e r t y u i o p [ ] */
    if (c === 0) return 'lp'; if (c === 1) return 'lr'; if (c === 2) return 'lm';
    if (c === 3 || c === 4) return 'li'; if (c === 5 || c === 6) return 'ri';
    if (c === 7) return 'rm'; if (c === 8) return 'rr'; return 'rp';
  }
  if (r === 2) { /* a s d f g h j k l ; ' */
    if (c === 0) return 'lp'; if (c === 1) return 'lr'; if (c === 2) return 'lm';
    if (c === 3 || c === 4) return 'li'; if (c === 5 || c === 6) return 'ri';
    if (c === 7) return 'rm'; if (c === 8) return 'rr'; return 'rp';
  }
  /* r === 3: z x c v b n m , . / */
  if (c === 0) return 'lp'; if (c === 1) return 'lr'; if (c === 2) return 'lm';
  if (c === 3 || c === 4) return 'li'; if (c === 5 || c === 6) return 'ri';
  if (c === 7) return 'rm'; return c === 8 ? 'rr' : 'rp';
}
/* มือที่กดปุ่ม (l/r) และฝั่งปุ่ม Shift ที่ต้องกด — ตามหลักพิมพ์สัมผัสใช้ Shift ฝั่งตรงข้ามกับมือที่กดอักษร */
function handOf(r, c) { return fingerFor(r, c).charAt(0); }
function shiftSideFor(r, c) { return handOf(r, c) === 'l' ? 'r' : 'l'; }
var FINGER_NAMES = {
  lp: { th: 'ก้อยซ้าย', en: 'Left Pinky' }, lr: { th: 'นางซ้าย', en: 'Left Ring' },
  lm: { th: 'กลางซ้าย', en: 'Left Middle' }, li: { th: 'ชี้ซ้าย', en: 'Left Index' },
  ri: { th: 'ชี้ขวา', en: 'Right Index' }, rm: { th: 'กลางขวา', en: 'Right Middle' },
  rr: { th: 'นางขวา', en: 'Right Ring' }, rp: { th: 'ก้อยขวา', en: 'Right Pinky' },
  thumb: { th: 'โป้ง (เว้นวรรค)', en: 'Thumb (space)' }
};

/* ══════════════════════════════════════════════════════════════════
   บทเรียน — แบ่งเป็น track (ไทย/อังกฤษ x แถวกลาง/คีย์บอร์ดเต็ม/คำศัพท์/ประโยค)
   ══════════════════════════════════════════════════════════════════ */
var TRACKS = [
  {
    id: 'en-home', lang: 'en', label: 'แถวกลาง', labelEn: 'Home Row',
    desc: '',
    lessons: [
      { title: 'พื้นฐาน a s d f', text: 'asdf asdf asdf fdsa fdsa asdf jaaa' },
      { title: 'พื้นฐาน j k l ;', text: 'jkl; jkl; jkl; ;lkj ;lkj jkl; fjjj' },
      { title: 'รวมสองมือ', text: 'asdf jkl; asdf jkl; fj fj dk dk sl sl a; a;' },
      { title: 'คำสั้นแถวกลาง', text: 'ask fall lads salad flask alas add jak' },
      { title: 'ประโยคแถวกลาง', text: 'a sad lad asks a lass; a flask falls; add salad' }
    ]
  },
  {
    id: 'en-full', lang: 'en', label: 'คีย์บอร์ดเต็ม', labelEn: 'Full Keyboard',
    desc: '',
    lessons: [
      { title: 'แถวบน q-p', text: 'qwert yuiop qwert yuiop trewq poiuy' },
      { title: 'แถวล่าง z-/', text: 'zxcvb nm,./ zxcvb nm,./ bvcxz /.,mn' },
      { title: 'รวมทุกแถว', text: 'the quick brown fox jumps over the lazy dog' },
      { title: 'ฝึกความแม่นยำ', text: 'we type fast and accurate every single day' },
      { title: 'ฝึกความเร็ว', text: 'practice makes perfect when you type daily without looking down' }
    ]
  },
  {
    id: 'en-words', lang: 'en', label: 'คำศัพท์', labelEn: 'Common Words',
    desc: '',
    lessons: [
      { title: 'คำศัพท์ชุด 1', text: 'the of and a to in is you that it he was for on are' },
      { title: 'คำศัพท์ชุด 2', text: 'as with his they at be this from have or one had by word' },
      { title: 'คำศัพท์ชุด 3', text: 'but not what all were we when your can said there use each' }
    ]
  },
  {
    id: 'en-sentences', lang: 'en', label: 'ประโยค', labelEn: 'Sentences',
    desc: '',
    lessons: [
      { title: 'ประโยคที่ 1', text: 'Practice typing every day to become faster and more accurate.' },
      { title: 'ประโยคที่ 2', text: 'A good typist keeps their eyes on the screen, not the keyboard.' },
      { title: 'ประโยคที่ 3', text: 'Learning to touch type will save you time in the long run.' },
      { title: 'ประโยคที่ 4', text: 'Speed comes naturally once accuracy becomes a habit.' },
      { title: 'ประโยคที่ 5', text: 'Take a short break if your fingers start to feel tired.' }
    ]
  },
  {
    id: 'th-home', lang: 'th', label: 'แถวกลาง (ไทย)', labelEn: 'Home Row (Thai)',
    desc: '',
    lessons: [
      { title: 'พื้นฐาน ฟ ห ก ด', text: 'ฟหกด ฟหกด ฟหกด ดกหฟ ฟหกด' },
      { title: 'พื้นฐาน ่ า ส ว', text: 'ก่า ห่า ด่า ส่า ก่า ห่า ว่า ว่า' },
      { title: 'รวมสองมือ', text: 'ฟหกด ่าสว กา หา ดา ดาว หาก สาก ฟาก ว่า ด่า' },
      { title: 'เติมแป้นชิด (เ ้ ง)', text: 'เกา เดา เสา เงา ก้า ห้า ด้า ส้า' },
      { title: 'ทบทวนแถวกลาง', text: 'กา หา ดาว สาก ฟาก เกา เดา ก้า ห้า ว่า ด่า เงา' }
    ]
  },
  {
    id: 'th-full', lang: 'th', label: 'คีย์บอร์ดเต็ม (ไทย)', labelEn: 'Full Keyboard (Thai)',
    desc: '',
    lessons: [
      { title: 'แถวบน', text: 'ไป มา ไทย นก บาน รัก บัว ปี น้ำ' },
      { title: 'แถวล่าง', text: 'มือ ทะเล แดด ฝน ใจ อาหาร ปลา แปะ' },
      { title: 'คำในชีวิตประจำวัน', text: 'กิน ดี ไป น้ำ บ้าน รัก สวย หนัง อาหาร เพื่อน' },
      { title: 'คำสองพยางค์', text: 'ครอบครัว ทะเล แดดจ้า สวยงาม เพื่อนบ้าน หนังสือ' },
      { title: 'ทบทวนทุกแถว', text: 'วันนี้ฝนตก เพื่อนชวนไปกินอาหารทะเล ที่บ้านมีแมวสวย' }
    ]
  },
  {
    id: 'th-words', lang: 'th', label: 'คำศัพท์ (ไทย)', labelEn: 'Common Words (Thai)',
    desc: '',
    lessons: [
      { title: 'คำศัพท์ชุด 1', text: 'กิน นอน ดู ฟัง พูด เดิน วิ่ง ทำ มา ไป อยู่ ยืน นั่ง' },
      { title: 'คำศัพท์ชุด 2', text: 'บ้าน รถ น้ำ ไฟ ข้าว ปลา ผัก ผลไม้ เสื้อ กางเกง' },
      { title: 'คำศัพท์ชุด 3', text: 'พ่อ แม่ พี่ น้อง เพื่อน ครู หมอ ตำรวจ ทหาร คนขับรถ' }
    ]
  },
  {
    id: 'th-sentences', lang: 'th', label: 'ประโยค (ไทย)', labelEn: 'Sentences (Thai)',
    desc: '',
    lessons: [
      { title: 'ประโยคที่ 1', text: 'วันนี้อากาศดีมาก เหมาะแก่การไปเที่ยวทะเล' },
      { title: 'ประโยคที่ 2', text: 'ฝึกพิมพ์ดีดทุกวันจะช่วยให้พิมพ์ได้เร็วและแม่นยำขึ้น' },
      { title: 'ประโยคที่ 3', text: 'เพื่อนบ้านชวนไปกินอาหารทะเลที่ร้านใหม่ริมทะเล' },
      { title: 'ประโยคที่ 4', text: 'ครอบครัวของฉันชอบไปเที่ยวทะเลกันทุกปี' },
      { title: 'ประโยคที่ 5', text: 'อย่าลืมวางนิ้วบนแป้นกลางแล้วมองจอ ไม่ต้องมองแป้นพิมพ์' }
    ]
  },
  {
    id: 'en-shift', lang: 'en', shift: true, label: 'Shift (อังกฤษ)', labelEn: 'Shift Keys (English)',
    desc: '',
    lessons: [
      { title: 'ตัวใหญ่ มือซ้าย', text: 'Sam Ted Eve Ada Fred Greg Bart Cara Dave Zara' },
      { title: 'ตัวใหญ่ มือขวา', text: 'Kim Lily Paul Joy Holly Molly Neil Jill Uma Owen' },
      { title: 'ตัวใหญ่ ผสม', text: 'Mary and John met Paul in London and Paris' },
      { title: 'เครื่องหมาย ! @ # $ %', text: 'Wow! #1 $50 100% me@mail.com' },
      { title: 'เครื่องหมาย ( ) : " ?', text: 'Note: (ok) "Yes" or "No"?' },
      { title: 'เครื่องหมายอื่นๆ', text: 'Tom & Jerry: A+ * a_b {x} <y> a|b ~z ^w' }
    ]
  },
  {
    id: 'en-shift-sentences', lang: 'en', shift: true, label: 'Shift: ประโยค (อังกฤษ)', labelEn: 'Shift Sentences (English)',
    desc: '',
    lessons: [
      { title: 'ประโยคที่ 1', text: 'Hello! My name is Anna, and I live in Bangkok.' },
      { title: 'ประโยคที่ 2', text: 'Do you know where Tom works? He works in London.' },
      { title: 'ประโยคที่ 3', text: 'Wow! Thank you very much, Professor Smith.' },
      { title: 'ประโยคที่ 4', text: 'She said, "Practice makes perfect," and smiled.' },
      { title: 'ประโยคที่ 5', text: 'Email me at Jane@Example.com by 5:30 PM (Monday).' }
    ]
  },
  {
    id: 'th-shift-letters', lang: 'th', shift: true, label: 'Shift: อักษร (ไทย)', labelEn: 'Shift Letters (Thai)',
    desc: '',
    lessons: [
      { title: 'ศ ซ โ', text: 'ศาล ศอก ศาลา ซอง ซอย ซื้อ โรง โลก โมง โกง' },
      { title: 'ธ ฉ ฮ', text: 'ธง ธนู ธาตุ ฉาก ฉัน ฉลาด ฮา ฮีโร่ ธุรกิจ' },
      { title: 'ณ ญ ษ ฤ', text: 'คุณ เณร หญิง หญ้า ปัญญา ปรัชญา บุญ ญาติ พิษ ฤษี' },
      { title: 'สระ ็ ู', text: 'เด็ก เล็ก เห็น เป็น ก็ ดู ครู หมู ผู้ชาย ผู้หญิง' },
      { title: 'วรรณยุกต์ ๊ ๋ และ ์', text: 'โต๊ะ ก๋วยเตี๋ยว ศิลป์ จันทร์ ฟิล์ม ซอฟต์แวร์ โทรทัศน์' },
      { title: 'ตัวที่ใช้น้อย', text: 'ฆ่า ฆ้อง ฌาน กฎ ฎีกา ปฏิทิน มณฑล บัณฑิต ผู้เฒ่า กีฬา นาฬิกา จุฬา ฤดู ฤทธิ์ ฐาน ฐานะ' },
      { title: 'อักษรโบราณ ฃ ฅ ฦ', text: 'ฃ ฅ ฦ ฃ ฅ ฦ ฃ ฅ ฦ' }
    ]
  },
  {
    id: 'th-shift-numbers', lang: 'th', shift: true, label: 'Shift: เลขไทย/เครื่องหมาย', labelEn: 'Shift Numbers (Thai)',
    desc: '',
    lessons: [
      { title: 'เลขไทย ๑–๕', text: '๑ ๒ ๓ ๔ ๕ ๑๒ ๒๓ ๓๔ ๔๕ ๕๑ ๑๒๓ ๓๔๕' },
      { title: 'เลขไทย ๖–๙ และ ๐', text: '๖ ๗ ๘ ๙ ๐ ๖๗ ๗๘ ๘๙ ๙๐ ๐๖ ๖๗๘ ๘๙๐' },
      { title: 'ตัวเลขในชีวิตจริง', text: 'ราคา ๑๒๕ บาท ปี ๒๕๖๙ ๑๐ คน ๓๐ นาที ๕๐๐ กรัม ๗๗ จังหวัด' },
      { title: 'เครื่องหมาย', text: 'กรุงเทพฯ ลด ๕๐% ราคา ฿๙๙ (รวมภาษี) "สวัสดี" ใช่ไหม? ๑ + ๑ ได้ ๒' }
    ]
  },
  {
    id: 'th-shift-words', lang: 'th', shift: true, label: 'Shift: คำศัพท์ (ไทย)', labelEn: 'Shift Words (Thai)',
    desc: '',
    lessons: [
      { title: 'คำศัพท์ชุด 1', text: 'ศาลา ศาสนา ศึกษา ศิลปะ ศูนย์ ศัพท์ ศรี ศักดิ์' },
      { title: 'คำศัพท์ชุด 2', text: 'ธนาคาร ธรรมชาติ ธุรกิจ ธงชาติ ฉบับ ฉลาด ฉลอง โรงเรียน โรงพยาบาล โทรศัพท์' },
      { title: 'คำศัพท์ชุด 3', text: 'ซื้อของ ซักผ้า ซุปไก่ ผู้ใหญ่ หญิงสาว คุณครู ปัญหา สุขภาพ' },
      { title: 'คำศัพท์ชุด 4', text: 'วิทยาศาสตร์ คอมพิวเตอร์ อินเทอร์เน็ต ซอฟต์แวร์ โทรทัศน์ เครื่องมือ' }
    ]
  },
  {
    id: 'th-shift-sentences', lang: 'th', shift: true, label: 'Shift: ประโยค (ไทย)', labelEn: 'Shift Sentences (Thai)',
    desc: '',
    lessons: [
      { title: 'ประโยคที่ 1', text: 'ครูศิลปะสอนเด็กวาดรูปที่ศาลา' },
      { title: 'ประโยคที่ 2', text: 'คุณครูให้นักเรียนศึกษาธรรมชาติรอบโรงเรียน' },
      { title: 'ประโยคที่ 3', text: 'เด็กๆ ชอบเล่นกีฬาและดูโทรทัศน์ตอนเย็น' },
      { title: 'ประโยคที่ 4', text: 'ผู้เฒ่าเล่าว่าฤดูฝนปีนี้ฝนตกหนักมาก' },
      { title: 'ประโยคที่ 5', text: 'ธนาคารเปิดทำการเวลา ๘.๓๐ น. ถึง ๑๖.๓๐ น.' },
      { title: 'ประโยคที่ 6', text: 'เขาถามว่า "ไปด้วยกันไหม?" แล้วเราก็ยิ้ม' }
    ]
  }
];

function trackById(id) {
  for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
  return TRACKS[0];
}

/* ══════════════════════════════════════════════════════════════════
   บันทึกความคืบหน้า (WPM/ความแม่นยำที่ดีที่สุดต่อบทเรียน)
   ══════════════════════════════════════════════════════════════════ */
var PROGRESS_KEY = 'tanot:typing:progress';
function loadProgress() {
  try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch (e) { return {}; }
}
function saveProgress(p) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (e) {}
}
function progressKey(trackId, lessonIdx) { return trackId + '::' + lessonIdx; }

/* ปลดล็อกบทเรียนตามลำดับ: บทแรกของทุก track ปลดล็อกเสมอ บทถัดไปต้องทำบทก่อนหน้าให้ความแม่นยำ
   อย่างน้อย UNLOCK_MIN_ACC% ก่อน — ใช้ "ความแม่นยำ" ล้วนๆ ไม่ผูกกับ WPM เพราะความเร็วเป้าหมายที่
   เหมาะสมต่างกันมากระหว่างคนละคน/คนละภาษา (พิมพ์ไทยมักช้ากว่าอังกฤษโดยธรรมชาติเพราะตัวอักษร/
   วรรณยุกต์ซับซ้อนกว่า) แต่ความแม่นยำเป็นมาตรฐานเดียวที่ยุติธรรมกับทุก track */
var UNLOCK_MIN_ACC = 75;
var TYPING_XP_LESSON = 5;
var TYPING_XP_SPRINT = 10;
function isUnlocked(track, idx, progress) {
  if (idx === 0) return true;
  var prev = progress[progressKey(track.id, idx - 1)];
  return !!prev && prev.acc >= UNLOCK_MIN_ACC;
}

/* ══════════════════════════════════════════════════════════════════
   โหมดทดสอบจับเวลา 60 วินาที — สุ่มคำจากคลังคำศัพท์ของภาษานั้นๆ (ก็อปจาก track *-words ที่มีอยู่แล้ว)
   มาต่อกันเป็นข้อความยาวมากๆ (สลับหลายรอบ) ให้พอสำหรับพิมพ์ได้ตลอด 60 วิ ไม่มีใครพิมพ์ทันจริงๆ
   ══════════════════════════════════════════════════════════════════ */
var SPRINT_SECONDS = 60;
function buildSprintText(lang) {
  var words = [];
  TRACKS.forEach(function (tr) {
    if (tr.shift || tr.lang !== lang || tr.id.indexOf('-words') === -1) return; /* ชุดคำของรอบจับเวลาไม่รวมบทชั้น Shift */
    tr.lessons.forEach(function (l) { words = words.concat(l.text.split(/\s+/).filter(Boolean)); });
  });
  var pool = [];
  for (var rep = 0; rep < 20; rep++) {
    var shuffled = words.slice();
    for (var i = shuffled.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
    }
    pool = pool.concat(shuffled);
  }
  return pool.join(' ');
}

var SPRINT_KEY = 'tanot:typing:sprint';
function loadSprintBest() {
  try { return JSON.parse(localStorage.getItem(SPRINT_KEY)) || {}; } catch (e) { return {}; }
}
function saveSprintBest(b) { try { localStorage.setItem(SPRINT_KEY, JSON.stringify(b)); } catch (e) {} }

/* สีโซนนิ้วบนแป้นบนจอ (เปิดเป็นค่าเริ่มต้น) */
var FINGER_COLOR_KEY = 'tanot:typing:fingercolors';
function getFingerColorsOn() {
  try { return localStorage.getItem(FINGER_COLOR_KEY) !== '0'; } catch (e) { return true; }
}
function setFingerColorsOn(on) { try { localStorage.setItem(FINGER_COLOR_KEY, on ? '1' : '0'); } catch (e) {} }

var API = {
  LESSON_EN: LESSON_EN, TRACKS: TRACKS, KB_ROWS: KB_ROWS, EN_CHAR_MAP: EN_CHAR_MAP, TH_CHAR_MAP: TH_CHAR_MAP, HOME_KEYS_EN: HOME_KEYS_EN,
  FINGER_NAMES: FINGER_NAMES, fingerFor: fingerFor, shiftSideFor: shiftSideFor, buildSprintText: buildSprintText, trackById: trackById,
  loadProgress: loadProgress, saveProgress: saveProgress, progressKey: progressKey, isUnlocked: isUnlocked, UNLOCK_MIN_ACC: UNLOCK_MIN_ACC,
  TYPING_XP_LESSON: TYPING_XP_LESSON, TYPING_XP_SPRINT: TYPING_XP_SPRINT, SPRINT_SECONDS: SPRINT_SECONDS,
  loadSprintBest: loadSprintBest, saveSprintBest: saveSprintBest, getFingerColorsOn: getFingerColorsOn, setFingerColorsOn: setFingerColorsOn
};
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else window.TypingCore = API;
})();
