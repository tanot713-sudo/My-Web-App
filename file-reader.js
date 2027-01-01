/* ══════════════════════════════════════════════════════════════════
   Tanot — file-reader.js
   ตัวอ่าน "ไฟล์เอกสารทั่วไป → ข้อความล้วน" ใช้ร่วมกันได้หลายหน้า (ตอนนี้ใช้ใน
   text-to-speech.html; แพทเทิร์นเดียวกับที่ doc-check.js เคยเขียนไว้ใช้เองอยู่
   ก่อนแล้วสำหรับ .txt/.docx/.pdf/รูปภาพ — ไฟล์นี้เขียนแยกใหม่ให้ไม่ผูกกับ UI
   ของหน้าไหนหน้าหนึ่ง (คืนข้อความล้วนอย่างเดียว ไม่มีแนวคิด "หน้า" แบบ doc-check)
   เผื่อเอาไปใช้กับหน้าอื่นเพิ่มในอนาคตได้ตรงๆ โดยไม่ต้องเขียนซ้ำ

   ประมวลผลทุกอย่างในเบราว์เซอร์ล้วนๆ ไม่มีไฟล์ถูกส่งขึ้นเซิร์ฟเวอร์ไหนเลย —
   ไลบรารีที่พึ่งพา (โหลดจาก CDN โดยหน้าที่เรียกใช้ไฟล์นี้ ก่อนไฟล์นี้ทำงานจริง):
   pdfjsLib (window.pdfjsLib), mammoth (window.mammoth), Tesseract (window.Tesseract),
   XLSX/SheetJS (window.XLSX), JSZip (window.JSZip) — ถ้าไลบรารีที่ต้องใช้ยังไม่โหลด
   (เช่น เน็ตช้า/ถูกบล็อก) จะโยน error ข้อความชัดเจนแทนที่จะพังเงียบๆ */

/* error ของไฟล์นี้พก key ไว้ (err.frKey/frVars) — หน้าที่แสดงข้อความค้างบนจอเรียก TanotFileReader.errorText(err) เพื่อแปลซ้ำตามภาษาปัจจุบันตอนสลับภาษาสด */
function frError(key, vars) { var e = new Error(FR_T(key, vars)); e.frKey = key; e.frVars = vars; return e; }
function frErrorText(err) { return err && err.frKey ? FR_T(err.frKey, err.frVars) : (err && err.message ? err.message : String(err)); }

/* ข้อความที่ผู้ใช้เห็น (error + ตัวแทนหน้าที่อ่านไม่ได้/หัวชีต/สไลด์ในข้อความที่ดึงได้) — ภาษาตาม UI ตอนอ่านไฟล์ (ไม่เกี่ยวกับภาษาของเนื้อหาในไฟล์) */
var FR_T = (window.OME_I18N ? window.OME_I18N.scope : function (ns, d) { return function (k, v) { return d.th[k].replace(/\{(\w+)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; }); }; })('fr', {
  th: {
    libFail: 'โหลดไลบรารีสำหรับอ่านไฟล์ชนิดนี้ไม่สำเร็จ ({name}) — เช็คอินเทอร์เน็ตแล้วลองรีเฟรชหน้าใหม่',
    sheet: 'ชีต: {name}',
    noSlides: 'ไม่พบสไลด์ในไฟล์นี้ (อาจไม่ใช่ไฟล์ .pptx ที่ถูกต้อง)',
    slideNum: 'สไลด์ {n}',
    slideEmpty: ' (ไม่มีข้อความ)',
    scanned: '(หน้า {n}: ดูเหมือนเป็นภาพสแกน ไม่มีเลเยอร์ข้อความ — เปิด "ใช้ OCR" แล้วลองใหม่ถ้าต้องการอ่านหน้านี้ด้วย)',
    ocrNone: '(หน้า {n}: OCR อ่านแล้วแต่ไม่พบข้อความ)',
    ppt: 'ไฟล์ .ppt (PowerPoint รุ่นเก่า) ไม่รองรับ — เปิดไฟล์ใน PowerPoint แล้ว "บันทึกเป็น" ชนิด .pptx ก่อน',
    unsupported: 'ไม่รองรับไฟล์ชนิดนี้ — รองรับ .txt/.docx/.xlsx/.xls/.csv/.pptx/.pdf/รูปภาพ',
    paddleMissing: 'อ่านแบบใหม่ไม่ได้ — ไม่พบไฟล์โมเดลบนเซิร์ฟเวอร์',
    paddleNetwork: 'อ่านแบบใหม่ไม่ได้ — โหลดโมเดลไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่',
    paddleMemory: 'อ่านแบบใหม่ไม่ได้ — หน่วยความจำของเครื่องไม่พอ',
    paddleOther: 'อ่านแบบใหม่ไม่สำเร็จ',
    paddleNoWorker: 'อ่านแบบใหม่ไม่ได้ — เบราว์เซอร์นี้ไม่รองรับ'
  },
  en: {
    libFail: 'Could not load the library needed to read this file type ({name}) — check your connection and reload the page',
    sheet: 'Sheet: {name}',
    noSlides: 'No slides found in this file (it may not be a valid .pptx)',
    slideNum: 'Slide {n}',
    slideEmpty: ' (no text)',
    scanned: '(Page {n}: looks like a scanned image with no text layer — turn on "Use OCR" and try again to read this page)',
    ocrNone: '(Page {n}: OCR ran but found no text)',
    ppt: '.ppt files (old PowerPoint) are not supported — open the file in PowerPoint and "Save as" .pptx first',
    unsupported: 'This file type is not supported — supported: .txt/.docx/.xlsx/.xls/.csv/.pptx/.pdf/images',
    paddleMissing: 'The new reader is unavailable — the model files were not found on the server',
    paddleNetwork: 'The new reader is unavailable — the model did not download. Check your connection and try again',
    paddleMemory: 'The new reader is unavailable — this device ran out of memory',
    paddleOther: 'The new reader could not read this file',
    paddleNoWorker: 'The new reader is unavailable in this browser'
  }
});

(function () {
'use strict';

/* ตรวจว่าข้อความที่ดึงมาดูเหมือนตัวอักษรเพี้ยน (font พิเศษที่ไม่ใช่ Unicode มาตรฐาน) หรือไม่
   คัดลอกมาจาก doc-check.js (เกณฑ์เดียวกัน) — ใช้ตัดสินว่าหน้า PDF นี้มีเลเยอร์ข้อความจริงใช้ได้
   หรือเป็นแค่ font สัญลักษณ์/embed แปลกๆ ที่ควรถือว่า "ไม่มีข้อความใช้ได้" แล้วไป OCR แทน */
function isGarbledText(text) {
  var stripped = text.replace(/\s+/g, '');
  if (stripped.length < 10) return false;
  var garbled = (stripped.match(/[\-ÿ‘-‟]/g) || []).length;
  var normal = (stripped.match(/[฀-๿a-zA-Z0-9.,!?]/g) || []).length;
  return garbled / stripped.length > 0.2 && garbled > normal;
}

/* บั๊กที่พบบ่อยกับ PDF ภาษาไทยบางไฟล์ (โดยเฉพาะเอกสารราชการ/สัญญาที่แปลงมาจากโปรแกรมบางตัว):
   font วาง glyph แยกตำแหน่งทีละตัวอักษรแทนที่จะเป็นคำ ทำให้ pdf.js คืน TextItem แยกทีละตัว แล้ว
   readPdfFile ต่อข้อความด้วยช่องว่างระหว่างทุก item (บรรทัดล่างนี้) จึงได้ข้อความไทยที่ถูกแยกด้วย
   ช่องว่างทุกตัวอักษร เช่น "ค ู ่ ฉบับ" แทนที่จะเป็น "คู่ฉบับ" — อ่านไม่รู้เรื่องเลย
   วิธีแก้: ตรวจจับรูปแบบนี้แล้วลบช่องว่างที่ "คั่นกลางระหว่างอักษรไทยสองตัว" ออก (ภาษาไทยไม่มีช่องว่าง
   คั่นกลางตัวอักษรในคำอยู่แล้วโดยธรรมชาติ) เช็คด้วย looksLikeSpacedThaiText() ก่อนเสมอ เพื่อไม่ให้ไป
   ลบช่องว่างจริงของข้อความไทยที่ดึงมาถูกต้องอยู่แล้ว (ซึ่งบางทีก็มีช่องว่างคั่นประโยค/วรรคตอนจริงๆ) */
var THAI_CHAR_RE = /[ก-ฺเ-๎๐-๙]/;

function isThaiCharAt(str, i) {
  return i >= 0 && i < str.length && THAI_CHAR_RE.test(str[i]);
}

function looksLikeSpacedThaiText(text) {
  var tokens = text.split(/ /).filter(Boolean);
  if (tokens.length < 15) return false;
  var thaiShortTokens = 0;
  tokens.forEach(function (tok) {
    if (tok.length <= 2 && THAI_CHAR_RE.test(tok) && !/[^฀-๿]/.test(tok)) thaiShortTokens++;
  });
  return (thaiShortTokens / tokens.length) > 0.35;
}

function collapseSpacedThaiText(text) {
  var out = '';
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (ch === ' ' && isThaiCharAt(text, i - 1) && isThaiCharAt(text, i + 1)) continue;
    out += ch;
  }
  return out;
}

function fixSpacedThaiIfNeeded(text) {
  if (text && looksLikeSpacedThaiText(text)) return collapseSpacedThaiText(text);
  return text;
}

/* ── เตรียมภาพให้ Tesseract อ่านแม่นกว่าเดิม ─────────────────────────────────────────
   Tesseract (เหมือน OCR engine ทั่วไป) แม่นยำขึ้นมากถ้าได้ภาพที่: (1) ตัวอักษรสูงพอ
   (ภาพถ่ายมือถือความละเอียดต่ำ/ครอปมาเล็กๆ มักมีตัวอักษรเตี้ยเกินไป) (2) ขาวดำ ตัดกันชัดระหว่าง
   ตัวอักษรกับพื้นหลัง (ภาพสีมีเงา/แสงไม่สม่ำเสมอทำให้ engine สับสน) — ฟังก์ชันนี้ทำ 3 ขั้นตอน
   มาตรฐานที่ใช้กันทั่วไปก่อนป้อนเข้า OCR:
     1) ขยายภาพขึ้นถ้าด้านที่ยาวกว่ายังเล็กกว่า MIN_DIM (ไม่ย่อภาพที่ใหญ่อยู่แล้วลง — เสี่ยงเสียราย
        ละเอียด) กันเคสถ่ายรูปเอกสารมาไกล/ครอปมาเล็ก ตัวอักษรเตี้ยเกินจน engine อ่านไม่ออก
     2) แปลงเป็นสีเทาแล้วยืดคอนทราสต์ (min-max normalize) ให้เต็มช่วง 0-255 — ภาพถ่ายจริงมักไม่ได้
        ใช้ช่วงความสว่างเต็มสเปกตรัม (เช่น เงาทำให้มืดสุดไม่ถึง 0, แสงสะท้อนทำให้สว่างสุดไม่ถึง 255)
     3) แปลงเป็นขาวดำล้วน (binarize) ด้วยเกณฑ์ Otsu (คำนวณ threshold ที่แยกสองกลุ่มพิกเซลได้ดีที่สุด
        จากฮิสโตแกรมของภาพเอง แทนค่าคงที่ตายตัว) — Tesseract ได้รับการยืนยันจากผู้พัฒนาเองว่าทำงานดี
        ที่สุดกับภาพขาวดำสองสี ไม่ใช่ grayscale/สีเต็ม
   ใช้ได้กับทั้งภาพที่ผู้ใช้อัปโหลดตรงๆ และหน้า PDF ที่ render เป็น canvas แล้วก่อนส่งเข้า OCR */
function preprocessForOcr(srcCanvas) {
  var MIN_DIM = 1800;
  var longSide = Math.max(srcCanvas.width, srcCanvas.height);
  var scale = longSide < MIN_DIM ? MIN_DIM / longSide : 1;
  var outW = Math.max(1, Math.round(srcCanvas.width * scale));
  var outH = Math.max(1, Math.round(srcCanvas.height * scale));

  var canvas = document.createElement('canvas');
  canvas.width = outW; canvas.height = outH;
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, 0, 0, outW, outH);

  var imgData = ctx.getImageData(0, 0, outW, outH);
  var d = imgData.data;
  var n = outW * outH;
  var gray = new Uint8ClampedArray(n);
  var min = 255, max = 0;
  for (var i = 0, p = 0; p < n; i += 4, p++) {
    var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    gray[p] = g;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  var range = (max - min) || 1;
  var hist = new Array(256).fill(0);
  for (p = 0; p < n; p++) {
    var v = Math.round((gray[p] - min) * 255 / range);
    gray[p] = v;
    hist[v]++;
  }
  /* Otsu's method — หา threshold ที่ทำให้ variance ระหว่างสองกลุ่ม (พิกเซลมืด/สว่าง) มากที่สุด */
  var sum = 0;
  for (var t = 0; t < 256; t++) sum += t * hist[t];
  var sumB = 0, wB = 0, wF, varMax = 0, threshold = 127;
  for (t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    wF = n - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    var mB = sumB / wB, mF = (sum - sumB) / wF;
    var varBetween = wB * wF * (mB - mF) * (mB - mF);
    if (varBetween > varMax) { varMax = varBetween; threshold = t; }
  }
  for (p = 0, i = 0; p < n; p++, i += 4) {
    var bw = gray[p] >= threshold ? 255 : 0;
    d[i] = d[i + 1] = d[i + 2] = bw;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function requireLib(globalName, humanName) {
  if (!window[globalName]) {
    throw frError('libFail', { name: humanName });
  }
  return window[globalName];
}

/* ── ตัวเรียก Tesseract ที่ตั้งค่าจริงจัง (ไม่ใช้ Tesseract.recognize() แบบสะดวกที่ตั้งค่าได้จำกัด) ──
   วิจัยแล้วพบข้อเท็จจริงสำคัญ: Tesseract.js เองตั้งค่าเริ่มต้น PSM (Page Segmentation Mode — วิธีมอง
   โครงสร้างภาพก่อนอ่าน) เป็น "SINGLE_BLOCK" (6, มองทั้งภาพเป็นก้อนข้อความเดียวก้อนเดียว ไม่วิเคราะห์
   เค้าโครงหน้าเลย) ต่างจาก Tesseract CLI ที่ใช้ "AUTO" (3, วิเคราะห์เค้าโครงหน้าเองก่อนว่ามีย่อหน้า/
   คอลัมน์/ขอบภาพยังไง) เป็นค่าเริ่มต้น — AUTO มักแม่นกว่าเห็นชัดสำหรับรูปถ่ายเอกสารเต็มหน้าที่มีขอบ/
   หลายย่อหน้า เพราะ SINGLE_BLOCK อาจพยายามอ่านขอบภาพ/พื้นหลังปนเป็นข้อความไปด้วย ส่วนข้อความสั้นๆ
   บรรทัดเดียว (เช่น เขียนด้วยมือในแบบฝึกหัด) ใช้ SINGLE_LINE (7) เหมาะกว่าทั้งสองแบบ เพราะรู้อยู่แล้วว่า
   เป็นบรรทัดเดียวไม่ต้องเดาโครงสร้าง — ต้องใช้ worker.setParameters() ตั้งค่านี้ได้ ซึ่ง Tesseract.recognize()
   แบบสะดวก (สร้าง worker ใหม่ทุกครั้งแล้ว terminate ทิ้งเอง) ไม่เปิดช่องให้ตั้งก่อนอ่านได้เลย

   ยังตั้ง user_defined_dpi ไว้ด้วย (300) เพราะรูปที่ผ่าน preprocessForOcr() มาแล้วมักมีความละเอียดสูงกว่า
   ที่ Tesseract เดาเองจากภาพเปล่าๆ (ไม่มี DPI metadata ติดมากับ canvas/รูปทั่วไป) เดาผิดพลาดได้ ทำให้
   ตัดสินใจสเกลตัวอักษรภายในผิด — ระบุตรงๆ ให้ engine ไม่ต้องเดา

   ใช้ worker เดียวใช้ซ้ำได้ตลอดอายุหน้าเว็บ (ไม่ terminate ทิ้งหลังอ่านแต่ละครั้งเหมือน Tesseract.recognize()
   แบบสะดวก) เพื่อไม่ต้องโหลด/init โมเดลภาษาใหม่ทุกครั้งที่มีคนกด OCR ซ้ำในหน้าเดียวกัน */
/* ใช้ worker เดียวต่อหน้า (ข้อมูลภาษาที่ Tesseract.js โหลดให้เอง @tesseract.js-data 4.0.0_best_int) — โหมด "แม่นยำ" (tessdata_best) เอาออกแล้ว:
   วัดจริงบน 20 ภาพ CER เท่ากับโหมดปกติ (45.5%) แต่ต้องโหลดเพิ่ม ~23 MB */
var ocrWorker = null;
function getOcrWorker() {
  if (!ocrWorker) {
    var Tesseract = requireLib('Tesseract', 'Tesseract.js');
    /* OEM_LSTM_ONLY (1) — ตรงกับชุดข้อมูลภาษาที่ Tesseract.js โหลดมาให้เป็นค่าเริ่มต้นอยู่แล้ว */
    ocrWorker = Tesseract.createWorker('eng+tha', 1);
  }
  return ocrWorker;
}

/* ล้างข้อมูลภาษา tessdata_best ที่โหมดแม่นยำเคยแคชไว้ใน IndexedDB (Tesseract.js ใช้ idb-keyval: db 'keyval-store' store 'keyval',
   คีย์ '<cachePath>/<lang>.traineddata') — ทำครั้งเดียวต่อเครื่อง เงียบๆ · ลบเฉพาะคีย์ที่ขึ้นต้น 'tessdata_best_4.1.0/' (แคชโหมดปกติใช้ cachePath อื่น ไม่แตะ)
   · ไม่มี db/store = ยกเลิกทรานแซกชันตอน upgrade (ไม่สร้าง db เปล่าทิ้งไว้) */
var LEGACY_BEST_PREFIX = 'tessdata_best_4.1.0/', LEGACY_CLEAN_KEY = 'tanot:ocr:bestcleaned';
function cleanLegacyBestCache() {
  try {
    if (localStorage.getItem(LEGACY_CLEAN_KEY) || !window.indexedDB) return;
    var req = indexedDB.open('keyval-store');
    var existed = true;
    req.onupgradeneeded = function () { existed = false; req.transaction.abort(); };
    req.onerror = function () { try { localStorage.setItem(LEGACY_CLEAN_KEY, '1'); } catch (e) {} };
    req.onsuccess = function () {
      var db = req.result;
      function done() { try { db.close(); } catch (e) {} try { localStorage.setItem(LEGACY_CLEAN_KEY, '1'); } catch (e) {} }
      if (!existed || !db.objectStoreNames.contains('keyval')) return done();
      var tx = db.transaction('keyval', 'readwrite'), st = tx.objectStore('keyval');
      st.openCursor().onsuccess = function (ev) {
        var c = ev.target.result;
        if (!c) return;
        if (typeof c.key === 'string' && c.key.indexOf(LEGACY_BEST_PREFIX) === 0) c.delete();
        c.continue();
      };
      tx.oncomplete = done; tx.onerror = done; tx.onabort = done;
    };
  } catch (e) { /* ล้างไม่ได้ก็ข้าม */ }
}
/* Tesseract เขียน "ำ" (U+0E33) เป็น "ํ"+"า" (U+0E4D U+0E32) และวรรณยุกต์ซ้ำติดกัน ("น้้า") — แก้เฉพาะผลของ OCR ฟรี
   (ไม่ใช้กับ Claude Vision หรือข้อความจากเลเยอร์ข้อความของ PDF) */
function fixThaiOcr(text) {
  return String(text == null ? '' : text)
    .replace(/([\u0E48-\u0E4B])\1+/g, '$1')
    .replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, '$1\u0E33'); // ํ + (วรรณยุกต์) + า → (วรรณยุกต์) + ำ
}
/* ตัวอ่านภาษาอื่น (ลายมือหน้า languages: opts.lang = ชุดภาษาของ Tesseract) — แยกจาก worker หลัก eng+tha และถือทีละภาษา */
var langWorker = null; // { lang, p }
function getLangWorker(lang) {
  if (!langWorker || langWorker.lang !== lang) {
    var old = langWorker;
    langWorker = { lang: lang, p: requireLib('Tesseract', 'Tesseract.js').createWorker(lang, 1) };
    if (old) old.p.then(function (w) { return w.terminate(); }).catch(function () {});
  }
  return langWorker;
}
var PSM_AUTO = '3', PSM_SINGLE_LINE = '7';
/* opts: { psm: PSM_AUTO|PSM_SINGLE_LINE, lang?: ชุดภาษา (ไม่ระบุ = eng+tha) } — คืนข้อความล้วน (trim แล้ว)
   image = canvas / Blob / ImageBitmap ที่ Tesseract.js รับได้ */
async function recognizeText(image, opts) {
  opts = opts || {};
  var lw = null;
  try {
    if (opts.lang) lw = getLangWorker(opts.lang);
    var worker = await (lw ? lw.p : getOcrWorker());
    await worker.setParameters({
      tessedit_pageseg_mode: opts.psm || PSM_AUTO,
      user_defined_dpi: '300'
    });
    var result = await worker.recognize(image);
    return fixThaiOcr((result.data.text || '').trim());
  } catch (e) {
    /* Worker ของ Tesseract พัง/โหลดภาษาไม่ได้ → ทิ้งตัวเดิม ครั้งหน้าสร้างใหม่ + บันทึกปัญหา (data.html: เฉพาะขนาดภาพ ไม่เก็บภาพ/ข้อความ) */
    if (!opts.lang) ocrWorker = null;
    else if (lw && langWorker === lw) langWorker = null;
    var dim = image && image.width ? image.width + 'x' + image.height : '';
    if (window.TanotMedia) window.TanotMedia.logError('ocr', e, { stage: 'tesseract', engine: 'local', model: 'tesseract ' + (opts.lang || 'eng+tha'), file: { type: image && image.size != null ? 'blob' : (dim ? 'canvas ' + dim : 'image'), size: image && image.size != null ? image.size : 0 } });
    throw e;
  }
}

/* ── เตรียมภาพ (ขยาย/แก้เอียง/ขาวดำรายพื้นที่) ใน Worker แล้วค่อยส่ง Tesseract — ตรรกะอยู่ใน ocr-prep.js ──
   getBitmap() ต้องคืน Promise<ImageBitmap> "ใหม่ทุกครั้งที่เรียก" (ส่งให้ Worker แบบ transfer แล้วใช้ต่อไม่ได้ — ถ้า Worker ล้มจะเรียกอีกรอบเพื่อทำบนเธรดหลักแทน)
   popts: { source:'photo'|'pdf' } · คืน Blob PNG (จาก Worker) หรือ canvas (เธรดหลัก) */
var PREP_URL = 'ocr-prep.js', PREP_WORKER_URL = 'ocr-prep-worker.js', PREP_TIMEOUT_MS = 90000;
var prepWorker = null, prepSeq = 0, prepPending = {}, prepLoadP = null;
function dropPrepWorker(reason) {
  var w = prepWorker; prepWorker = null;
  if (w) { try { w.terminate(); } catch (e) {} }
  var p = prepPending; prepPending = {};
  Object.keys(p).forEach(function (id) { clearTimeout(p[id].timer); p[id].reject(new Error(reason || 'prep worker closed')); });
}
function prepViaWorker(getBitmap, popts) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.reject(new Error('no worker'));
  return getBitmap().then(function (bmp) {
    return new Promise(function (resolve, reject) {
      try {
        if (!prepWorker) {
          prepWorker = new Worker(PREP_WORKER_URL);
          prepWorker.onmessage = function (ev) {
            var m = ev.data || {}, p = prepPending[m.id];
            if (!p) return;
            delete prepPending[m.id]; clearTimeout(p.timer);
            if (m.error) p.reject(new Error(m.error)); else p.resolve(m.blob);
          };
          prepWorker.onerror = function () { dropPrepWorker('prep worker error'); };
        }
      } catch (e) { reject(e); return; }
      var id = ++prepSeq;
      var timer = setTimeout(function () { dropPrepWorker('prep worker timeout'); }, PREP_TIMEOUT_MS);
      prepPending[id] = { resolve: resolve, reject: reject, timer: timer };
      try { prepWorker.postMessage({ id: id, bitmap: bmp, opts: popts }, [bmp]); }
      catch (e) { delete prepPending[id]; clearTimeout(timer); reject(e); }
    });
  });
}
function ensurePrep() {
  if (window.TanotOcrPrep) return Promise.resolve(window.TanotOcrPrep);
  if (!prepLoadP) {
    prepLoadP = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PREP_URL;
      s.onload = function () { resolve(window.TanotOcrPrep); };
      s.onerror = function () { prepLoadP = null; reject(new Error('ocr-prep.js')); };
      document.head.appendChild(s);
    });
  }
  return prepLoadP;
}
function prepareOcrImage(getBitmap, popts) {
  return prepViaWorker(getBitmap, popts).catch(function () {
    return Promise.all([ensurePrep(), getBitmap()]).then(function (r) {
      var bmp = r[1];
      var out = r[0].prepare(bmp, bmp.width, bmp.height, popts, function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
      if (bmp.close) bmp.close();
      return out.canvas;
    });
  });
}

/* ── อ่านแบบใหม่ (ทดลอง): PaddleOCR PP-OCRv5 ไทย ใน ocr-paddle-worker.js (Module Worker เสมอ) ──
   ตรรกะล้วน (ตาราง/URL โมเดล, ตัดสินใจคลี่หน้า, EXIF, เรียงบรรทัด) อยู่ใน ocr-paddle-calc.js — โหลดตอนใช้ครั้งแรก
   • ภาพย่อด้านยาว ≤ 2000px บนเธรดหลัก (เคารพ EXIF orientation) แล้วส่งพิกเซล RGBA (transfer) ให้ Worker
   • คลี่หน้า (หมุนหน้า + UVDoc) เฉพาะภาพถ่าย: JPEG/HEIC ที่มี EXIF กล้อง หรือภาพที่แสงไม่เท่ากัน (unevenness > 28 ของ ocr-prep.js)
     · PNG (ภาพหน้าจอ) / หน้า PDF ที่เรนเดอร์ = ข้าม
   • WASM เป็นหลัก · WebGPU เมื่อ TanotMedia.webgpuPlan() ใช้ได้และไม่เคยล้มใน 3 วัน (tanot:ocr:gpubad) — ล้มแล้ว Worker ทำซ้ำบน WASM เอง
   • โหลด/รันไม่สำเร็จ = โยน error ที่ err.paddle = true (+ frKey ข้อความชัดเจน) — หน้าแสดงข้อความ + ปุ่ม "อ่านด้วยแบบเดิม" เอง
     **ห้ามสลับไป Tesseract เงียบๆ ในไฟล์นี้**
   • opts.onProgress({stage:'model', loaded, total}) ตอนดาวน์โหลดโมเดลครั้งแรก (ไบต์) · ({stage:'paddle', step, i, n, page, total}) ตอนอ่าน
   • problem log: error → logError('ocr', …, {stage:'paddle-load'|'paddle-run'}) · สำเร็จ → logNote สถิติเวลา (ไม่มีข้อความ/ชื่อไฟล์) */
var PADDLE_CALC_URL = 'ocr-paddle-calc.js', PADDLE_WORKER_URL = 'ocr-paddle-worker.js';
var PADDLE_GPU_BAD_KEY = 'tanot:ocr:gpubad', PADDLE_GPU_BAD_MS = 3 * 24 * 3600 * 1000;
var paddleCalcP = null, paddle = { w: null, seq: 0, pending: {} };
function ensurePaddleCalc() {
  if (window.TanotPaddleCalc) return Promise.resolve(window.TanotPaddleCalc);
  if (!paddleCalcP) {
    paddleCalcP = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PADDLE_CALC_URL;
      s.onload = function () { resolve(window.TanotPaddleCalc); };
      s.onerror = function () { paddleCalcP = null; reject(new Error(PADDLE_CALC_URL)); };
      document.head.appendChild(s);
    });
  }
  return paddleCalcP;
}
function paddleGpuBad() { try { var t = +localStorage.getItem(PADDLE_GPU_BAD_KEY); return t > 0 && Date.now() - t < PADDLE_GPU_BAD_MS; } catch (e) { return false; } }
function paddleDevice() {
  if (paddleGpuBad() || !window.TanotMedia || !window.TanotMedia.webgpuPlan) return Promise.resolve('wasm');
  return window.TanotMedia.webgpuPlan().then(function (p) { return p && p.ok ? 'webgpu' : 'wasm'; }, function () { return 'wasm'; });
}
function paddleError(code, cause, stage) {
  var key = { missing: 'paddleMissing', network: 'paddleNetwork', memory: 'paddleMemory', noWorker: 'paddleNoWorker' }[code] || 'paddleOther';
  var e = frError(key);
  e.paddle = true; e.code = 'paddle-' + code; e.stage = stage || 'run';
  if (cause) { e.causeName = cause.name || ''; e.causeMessage = cause.message || String(cause); }
  return e;
}
function paddleKill(reason) {
  var w = paddle.w, p = paddle.pending;
  paddle.w = null; paddle.pending = {};
  if (w) { try { w.terminate(); } catch (e) {} }
  if (window.TanotMedia && TanotMedia.budget) TanotMedia.budget.release('ocr-paddle');
  Object.keys(p).forEach(function (id) { p[id].reject(paddleError(reason === 'memory' ? 'memory' : 'other', { name: 'WorkerError', message: reason || 'worker closed' }, 'run')); });
}
function paddleWorker() {
  if (paddle.w) return paddle.w;
  /* มือถือ: โมเดลในเบราว์เซอร์ได้ทีละตัว (ปิด Whisper/TTS/แชทที่ค้างอยู่) */
  if (window.TanotMedia && TanotMedia.budget) TanotMedia.budget.acquire('ocr-paddle', function () { paddleKill('evicted'); });
  var w;
  try { w = new Worker(PADDLE_WORKER_URL, { type: 'module' }); }
  catch (e) { if (window.TanotMedia && TanotMedia.budget) TanotMedia.budget.release('ocr-paddle'); throw paddleError('noWorker', e, 'load'); }
  w.onmessage = function (ev) {
    var m = ev.data || {}, job = paddle.pending[m.id];
    if (!job) return;
    if (m.type === 'progress') { if (job.onMsg) job.onMsg(m); return; }
    if (m.type === 'fallback') {
      try { localStorage.setItem(PADDLE_GPU_BAD_KEY, String(Date.now())); } catch (e) {}
      if (window.TanotMedia) TanotMedia.logError('ocr', { name: m.name || 'Error', message: m.message || 'webgpu failed' }, { stage: 'paddle-webgpu-' + (m.stage || 'run'), engine: 'paddle', model: 'PP-OCRv5 th', device: 'webgpu' });
      return;
    }
    delete paddle.pending[m.id];
    if (m.type === 'result') job.resolve(m);
    else job.reject(paddleError(m.code, { name: m.name, message: m.message }, m.stage));
  };
  /* Worker พังทั้งตัว (เช่น หน่วยความจำหมดบน iPhone) = ทิ้งตัวเดิม ครั้งหน้าสร้างใหม่ */
  w.onerror = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); paddleKill(/memory/i.test(String(ev && ev.message)) ? 'memory' : 'crash'); };
  paddle.w = w;
  return w;
}
/* source: ImageBitmap / canvas · info: { source:'photo'|'pdf', mime, name, exifCamera, file } → Promise<{ text, items, … }> */
function paddleRun(source, info, opts) {
  opts = opts || {};
  return Promise.all([ensurePaddleCalc(), paddleDevice()]).then(function (r) {
    var C = r[0], device = r[1];
    var sw = source.width, sh = source.height, fit = C.fitSize(sw, sh);
    var cv = document.createElement('canvas');
    cv.width = fit.w; cv.height = fit.h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, fit.w, fit.h);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, fit.w, fit.h);
    var px = ctx.getImageData(0, 0, fit.w, fit.h);
    cv.width = cv.height = 0;
    /* window.TANOT_PADDLE = { unwarp:'yes'|'no' } = บังคับคลี่/ไม่คลี่ทุกภาพ — ใช้เฉพาะวัดผล (tools/media-eval ocr:paddle-unwarp / ocr:paddle-flat) */
    var force = window.TANOT_PADDLE && window.TANOT_PADDLE.unwarp;
    var plan = force === 'yes' || force === 'no' ? force : C.unwarpPlan(info);
    var w = paddleWorker(), id = ++paddle.seq, model = opts.rec ? C.modelOf('rec:' + opts.rec).id : 'PP-OCRv5 th';
    var boxes = opts.boxes && opts.boxes.map(function (b) { return { x: Math.floor(b.x * fit.scale), y: Math.floor(b.y * fit.scale), width: Math.floor(b.width * fit.scale), height: Math.floor(b.height * fit.scale) }; });
    return new Promise(function (resolve, reject) {
      paddle.pending[id] = {
        resolve: resolve, reject: reject,
        onMsg: function (m) {
          if (!opts.onProgress) return;
          if (m.stage === 'download') opts.onProgress({ stage: 'model', loaded: m.loaded, total: m.total });
          else opts.onProgress({ stage: 'paddle', step: m.stage, i: m.i, n: m.n, page: info.page || 1, total: info.pages || 1 });
        }
      };
      w.postMessage({ type: 'run', id: id, img: { width: px.width, height: px.height, data: px.data }, plan: plan, device: device, rec: opts.rec, boxes: boxes }, [px.data.buffer]);
    }).then(function (res) {
      var ms = res.ms || {};
      if (window.TanotMedia && TanotMedia.logNote) {
        TanotMedia.logNote('ocr', { stage: 'paddle', engine: 'paddle', model: model, device: res.device },
          'ms load=' + (ms.load || 0) + ' orient=' + (ms.orient || 0) + ' unwarp=' + (ms.unwarp || 0) + ' det=' + (ms.detect || 0) + ' rec=' + (ms.recognize || 0) + ' total=' + (ms.total || 0) +
          ' size=' + (res.size || []).join('x') + ' boxes=' + (res.boxes || 0) + ' unwarped=' + (res.unwarped ? 1 : 0) + ' angle=' + (res.angle || 0) + ' src=' + (info.source || ''));
      }
      return { text: fixThaiOcr(res.text || ''), items: res.items, unwarped: res.unwarped, angle: res.angle, device: res.device, ms: ms, size: res.size };
    });
  }).catch(function (e) {
    var err = e && e.paddle ? e : paddleError('other', e, 'load');
    if (window.TanotMedia) TanotMedia.logError('ocr', err, { stage: 'paddle-' + (err.stage || 'run'), engine: 'paddle', model: 'PP-OCRv5 ' + (opts.rec || 'th'), file: info.file || null });
    err.mediaLogged = true;
    throw err;
  });
}
/* ลายมือบนกระดาน (canvas พื้นขาวเส้นเข้ม) → [ข้อความต่อบรรทัด]
   reader = LangCalc.hand.readerOf(langId) · boxes = LangCalc.hand.lines(…) · opts.onProgress เหมือน paddleRun */
function readHandwriting(canvas, reader, boxes, opts) {
  if (reader.engine === 'paddle') {
    return paddleRun(canvas, { source: 'pad', mime: 'image/png' }, { rec: reader.rec, boxes: boxes, onProgress: opts && opts.onProgress }).then(function (res) {
      return res.items.slice().sort(function (a, b) { return a.poly[0][1] - b.poly[0][1]; }).map(function (x) { return x.text; });
    });
  }
  var out = [], chain = Promise.resolve();
  boxes.forEach(function (b) {
    chain = chain.then(function () {
      var c = document.createElement('canvas');
      c.width = b.width; c.height = b.height;
      c.getContext('2d').drawImage(canvas, -b.x, -b.y);
      return recognizeText(preprocessForOcr(c), { psm: PSM_SINGLE_LINE, lang: reader.data });
    }).then(function (t) { out.push(t); });
  });
  return chain.then(function () { return out; });
}
/* อ่านไฟล์รูปด้วย PaddleOCR — EXIF กล้องดูจาก 128 KB แรกของไฟล์ */
function paddleReadImage(file, opts) {
  return Promise.all([ensurePaddleCalc(), file.slice(0, 131072).arrayBuffer(), createImageBitmap(file, { imageOrientation: 'from-image' })]).then(function (r) {
    var bmp = r[2];
    return paddleRun(bmp, { source: 'photo', mime: file.type, name: file.name, exifCamera: r[0].readExifCamera(new Uint8Array(r[1])), file: file }, opts)
      .then(function (res) { if (bmp.close) bmp.close(); return res; }, function (e) { if (bmp.close) bmp.close(); throw e; });
  });
}

async function readTxtFile(file) {
  return (await file.text()).trim();
}

async function readDocxFile(file) {
  var mammoth = requireLib('mammoth', 'mammoth.js');
  var buf = await file.arrayBuffer();
  var result = await mammoth.extractRawText({ arrayBuffer: buf });
  return (result.value || '').trim();
}

/* .xlsx / .xls / .csv ผ่าน SheetJS — แปลงทุกชีตเป็นข้อความ เรียงเซลล์แต่ละแถวด้วยช่องว่าง
   (แทน comma แบบ CSV ตรงๆ) เพราะจะเอาไปอ่านออกเสียงต่อ ฟังลื่นกว่าอ่านเครื่องหมายจุลภาคทุกเซลล์ */
async function readXlsxFile(file) {
  var XLSX = requireLib('XLSX', 'SheetJS');
  var buf = await file.arrayBuffer();
  var wb = XLSX.read(buf, { type: 'array' });
  var sections = [];
  wb.SheetNames.forEach(function (name) {
    var ws = wb.Sheets[name];
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
    var lines = rows.map(function (row) {
      return row.map(function (cell) { return String(cell).trim(); }).filter(Boolean).join(' ');
    }).filter(Boolean);
    if (lines.length) sections.push(FR_T('sheet', { name: name }) + '\n' + lines.join('\n'));
  });
  return sections.join('\n\n').trim();
}

/* .pptx (ไฟล์ zip ที่ข้างในเป็น XML รายสไลด์) — แกะด้วย JSZip แล้วดึงข้อความจากแท็ก <a:t>
   ของแต่ละสไลด์ (ธรรมเนียม namespace prefix "a:" ของ DrawingML เสถียรมากในไฟล์ .pptx ทุกไฟล์
   ที่สร้างจาก PowerPoint/Google Slides/LibreOffice — ไม่ต้องแก้ปม namespace ให้ซับซ้อน) */
async function readPptxFile(file) {
  var JSZip = requireLib('JSZip', 'JSZip');
  var buf = await file.arrayBuffer();
  var zip = await JSZip.loadAsync(buf);
  var slideNames = Object.keys(zip.files)
    .filter(function (name) { return /^ppt\/slides\/slide\d+\.xml$/.test(name); })
    .sort(function (a, b) {
      var na = parseInt(a.match(/slide(\d+)\.xml/)[1], 10);
      var nb = parseInt(b.match(/slide(\d+)\.xml/)[1], 10);
      return na - nb;
    });
  if (!slideNames.length) throw frError('noSlides');
  var parts = [];
  for (var i = 0; i < slideNames.length; i++) {
    var xml = await zip.file(slideNames[i]).async('text');
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var nodes = doc.getElementsByTagName('a:t');
    var texts = [];
    for (var j = 0; j < nodes.length; j++) {
      var t = nodes[j].textContent;
      if (t) texts.push(t);
    }
    var slideText = texts.join(' ').replace(/\s+/g, ' ').trim();
    parts.push(FR_T('slideNum', { n: i + 1 }) + (slideText ? ': ' + slideText : FR_T('slideEmpty')));
  }
  return parts.join('\n\n').trim();
}

/* .pdf — ดึงข้อความจากเลเยอร์ข้อความก่อนเสมอ (เร็ว แม่นยำ) ถ้าหน้าไหนไม่มีเลเยอร์ข้อความใช้ได้จริง
   (สแกน/ภาพถ่ายเอกสาร) และเปิด opts.ocr ไว้ → วาดหน้านั้นลง canvas แล้วให้ Tesseract อ่านแทน
   opts.onProgress({stage:'pdf'|'ocr', page, total}) แจ้งความคืบหน้าเพราะ OCR ช้ามาก (หลักวินาที/หน้า) */
async function readPdfFile(file, opts) {
  opts = opts || {};
  var usePaddle = opts.engine === 'paddle';
  var pdfjsLib = requireLib('pdfjsLib', 'pdf.js');
  var buf = await file.arrayBuffer();
  var doc = await pdfjsLib.getDocument({ data: buf }).promise;
  var parts = [];
  for (var i = 1; i <= doc.numPages; i++) {
    if (opts.onProgress) opts.onProgress({ stage: 'pdf', page: i, total: doc.numPages });
    var page = await doc.getPage(i);
    var content = await page.getTextContent();
    var text = content.items.map(function (it) { return it.str; }).join(' ').replace(/\s+/g, ' ').trim();
    if (text && !isGarbledText(text)) { parts.push(text); continue; }

    if (!opts.ocr) { parts.push(FR_T('scanned', { n: i })); continue; }

    if (opts.onProgress) opts.onProgress(usePaddle ? { stage: 'paddle', step: 'load', page: i, total: doc.numPages } : { stage: 'ocr', page: i, total: doc.numPages });
    if (!usePaddle) requireLib('Tesseract', 'Tesseract.js'); // แค่เช็คว่าโหลดแล้ว — ตัวจริงเรียกผ่าน recognizeText()
    /* scale 3 (~216 DPI) แทน 2 เดิม (~144 DPI) — ยิ่งความละเอียดสูง ตัวอักษรยิ่งคมชัดตอน OCR อ่าน
       (preprocessForOcr ด้านล่างจะขยายเพิ่มอีกให้เองถ้าหน้านั้นยังเล็กกว่าเกณฑ์ขั้นต่ำ) */
    var viewport = page.getViewport({ scale: 3 });
    var canvas = document.createElement('canvas');
    canvas.width = viewport.width; canvas.height = viewport.height;
    var ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
    if (usePaddle) {
      /* อ่านแบบใหม่: หน้าที่เรนเดอร์ไม่คลี่หน้า (source:'pdf') · ไม่ผ่านขาวดำของ Tesseract (PaddleOCR อ่านภาพสีได้ดีกว่า) */
      var pres = await paddleRun(canvas, { source: 'pdf', mime: 'application/pdf', name: file.name, page: i, pages: doc.numPages, file: file }, opts);
      canvas.width = canvas.height = 0;
      parts.push(pres.text || FR_T('ocrNone', { n: i }));
      continue;
    }
    var pageImage;
    try { pageImage = await prepareOcrImage(function () { return createImageBitmap(canvas); }, { source: 'pdf' }); }
    catch (e) { pageImage = preprocessForOcr(canvas); } // เตรียมภาพแบบใหม่ไม่ได้ → ทางเดิม (Otsu บนเธรดหลัก)
    var ocrText = await recognizeText(pageImage, { psm: PSM_AUTO });
    parts.push(ocrText || FR_T('ocrNone', { n: i }));
  }
  return parts.join('\n\n').trim();
}

async function readImageFile(file, opts) {
  opts = opts || {};
  if (opts.engine === 'paddle') {
    if (opts.onProgress) opts.onProgress({ stage: 'paddle', step: 'load', page: 1, total: 1 });
    return (await paddleReadImage(file, opts)).text;
  }
  requireLib('Tesseract', 'Tesseract.js'); // แค่เช็คว่าโหลดแล้ว — ตัวจริงเรียกผ่าน recognizeText()
  if (opts.onProgress) opts.onProgress({ stage: 'ocr', page: 1, total: 1 });
  /* imageOrientation:'from-image' ให้เคารพค่า EXIF orientation ของรูปที่ถ่ายจากมือถือ (ไม่งั้นรูป
     ที่ถือแนวตั้งแต่กล้องบันทึก orientation ไว้ใน metadata แทนที่จะหมุน pixel จริง จะกลายเป็นเอียง/
     คว่ำตอนวาดลง canvas ทำให้ OCR อ่านไม่ออกเลยทั้งที่ตาเรามองเห็นว่าตั้งตรงปกติ)
     เตรียมภาพ (ขยาย → แก้ภาพเอียง → ขาวดำ: Otsu ถ้าแสงสม่ำเสมอ / Sauvola ถ้ามีเงา-ไล่เฉด) ใน Worker — ล้มก็ทำบนเธรดหลัก ล้มอีกก็ทางเดิม */
  var image;
  try { image = await prepareOcrImage(function () { return createImageBitmap(file, { imageOrientation: 'from-image' }); }, { source: 'photo' }); }
  catch (e) {
    var bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    var rawCanvas = document.createElement('canvas');
    rawCanvas.width = bitmap.width; rawCanvas.height = bitmap.height;
    rawCanvas.getContext('2d').drawImage(bitmap, 0, 0);
    image = preprocessForOcr(rawCanvas);
  }
  return recognizeText(image, { psm: PSM_AUTO });
}

/* ตรวจ PDF ว่าหน้าไหนไม่มีเลเยอร์ข้อความใช้ได้ (สแกน/ฟอนต์เพี้ยน) → { numPages, scanned:[เลขหน้า] } — ใช้ตัดสินว่าจะส่งทั้งไฟล์ให้ Claude Vision หรือไม่
   (เกณฑ์เดียวกับ readPdfFile) · ไม่ OCR ไม่ render จึงเร็ว */
async function inspectPdf(file) {
  var pdfjsLib = requireLib('pdfjsLib', 'pdf.js');
  var buf = await file.arrayBuffer();
  var doc = await pdfjsLib.getDocument({ data: buf }).promise;
  var scanned = [];
  for (var i = 1; i <= doc.numPages; i++) {
    var page = await doc.getPage(i);
    var content = await page.getTextContent();
    var text = content.items.map(function (it) { return it.str; }).join(' ').replace(/\s+/g, ' ').trim();
    if (!text || isGarbledText(text)) scanned.push(i);
  }
  var n = doc.numPages;
  if (doc.destroy) { try { doc.destroy(); } catch (e) {} }
  return { numPages: n, scanned: scanned };
}

/* ชนิดไฟล์ที่รองรับ — ใช้ทั้งตัดสินใจ dispatch ที่นี่ และใส่ใน <input accept="..."> ของหน้าที่เรียกใช้ */
var ACCEPT_ATTR = '.txt,.docx,.xlsx,.xls,.csv,.pptx,.pdf,.png,.jpg,.jpeg,.webp,.bmp';

/* opts: { ocr: boolean, engine: 'tesseract'(ค่าเริ่มต้น)|'paddle', onProgress: function({stage, page, total}) } — ocr มีผลกับ .pdf เท่านั้น
   (รูปภาพเดี่ยว .png/.jpg ฯลฯ ใช้ OCR เสมอเพราะไม่มีเลเยอร์ข้อความให้เลือกอยู่แล้ว) · engine 'paddle' = อ่านแบบใหม่ (ทดลอง) — ล้มแล้วโยน err.paddle ไม่ถอยเอง */
function readAnyFile(file, opts) {
  var name = file.name.toLowerCase();
  var promise;
  if (name.endsWith('.txt')) promise = readTxtFile(file);
  else if (name.endsWith('.docx')) promise = readDocxFile(file);
  else if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) promise = readXlsxFile(file);
  else if (name.endsWith('.pptx')) promise = readPptxFile(file);
  else if (name.endsWith('.ppt')) return Promise.reject(frError('ppt'));
  else if (name.endsWith('.pdf')) promise = readPdfFile(file, opts);
  else if (/\.(png|jpe?g|webp|bmp)$/.test(name)) promise = readImageFile(file, opts);
  else return Promise.reject(frError('unsupported'));
  return promise.then(fixSpacedThaiIfNeeded);
}

cleanLegacyBestCache();

window.TanotFileReader = {
  ACCEPT_ATTR: ACCEPT_ATTR,
  errorText: frErrorText,
  readAnyFile: readAnyFile,
  readTxtFile: readTxtFile,
  readDocxFile: readDocxFile,
  readXlsxFile: readXlsxFile,
  readPptxFile: readPptxFile,
  readPdfFile: readPdfFile,
  readImageFile: readImageFile,
  inspectPdf: inspectPdf,
  paddleReadImage: paddleReadImage,
  paddleRun: paddleRun,
  paddleModelBytes: function (unwarp) { return ensurePaddleCalc().then(function (C) { return C.setBytes(C.modelSet(!!unwarp)); }); },
  isPaddleError: function (err) { return !!(err && err.paddle); },
  prepareOcrImage: prepareOcrImage,
  fixThaiOcr: fixThaiOcr,
  preprocessForOcr: preprocessForOcr,
  recognizeText: recognizeText,
  readHandwriting: readHandwriting,
  PSM_AUTO: PSM_AUTO,
  PSM_SINGLE_LINE: PSM_SINGLE_LINE,
  isGarbledText: isGarbledText,
  looksLikeSpacedThaiText: looksLikeSpacedThaiText,
  collapseSpacedThaiText: collapseSpacedThaiText
};
})();
