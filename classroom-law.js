/* ══════════════════════════════════════════════════════════════════
   เตรียมสอบเนติบัณฑิต / ตั๋วทนาย / อัยการ / ผู้พิพากษา
   โน้ต+flashcard (spaced repetition แบบขั้นบันได) / ฝึกเขียนตอบจับเวลา /
   นับถอยหลังสนามสอบ (วันที่ผู้ใช้กรอกเอง — ไม่มี API ราชการ) /
   ถ่ายรูป→OCR (Tesseract.js)→ตรวจทาน→บันทึกโน้ต
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function icon(name) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + name + '"/></svg>'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var DAY_MS = 86400000;
  /* ข้อความสถานะที่ค้างบนจอ: แปลสดตอนสลับภาษา (OME_I18N.live) — fn() คืนข้อความตามภาษาปัจจุบัน */
  function liveStatus(el, fn, cls) {
    if (!el) return;
    if (cls !== undefined) el.className = cls;
    OME_I18N.live(el, fn);
    if (!fn) el.textContent = ''; // live(el, null) เลิกผูกอย่างเดียว ไม่ลบข้อความ
  }
  function dateStr(d, opts) { return OME_I18N.date(d, opts || { day: 'numeric', month: 'short', year: 'numeric' }); }
  /* ภาษา UI (ไทย/อังกฤษ) — ชื่อวิชา/ตัวบท/บทเรียน/ข้อสอบ/โน้ตของผู้ใช้เป็นเนื้อหา ไม่แปล (data-i18n-skip) */
  var T = OME_I18N.scope('cl', {
    th: {
      navDocs: 'เอกสารเรียน', ldSubj: 'วิชา', ldFile: 'ไฟล์', ldPickFile: 'เลือกไฟล์', ldRoot: 'ทั่วไป', ldPages: '{n} หน้า', ldPage: 'หน้า {n}',
      ldEmptyPage: 'หน้านี้ไม่มีข้อความ', ldMore: 'แสดงต่อ (เหลือ {n} หน้า)', ldNone: 'ยังไม่มีเอกสารในพื้นที่ส่วนตัว', ldFileError: 'เปิดไฟล์นี้ไม่สำเร็จ',
      ldGoPage: 'ไปหน้า', ldSize: 'ขนาดตัวอักษร', ldSmaller: 'ตัวเล็กลง', ldBigger: 'ตัวใหญ่ขึ้น', ldListen: 'ฟัง', ldListenPage: 'ฟังหน้า {n}',
      noThaiVoice: 'เครื่องนี้ไม่มีเสียงอ่านภาษาไทย',
      noThaiVoiceTip: 'เบราว์เซอร์นี้ไม่มีเสียงอ่านภาษาไทย — เปิดหน้านี้ใน Edge หรือบนมือถือ/iPad',
      lrBack: 'กลับ', lrToc: 'สารบัญ', lrFind: 'ค้นในวิชานี้', lrAa: 'ตัวอักษรและเสียงอ่าน', lrAaTitle: 'การแสดงผล', lrLh: 'ระยะบรรทัด', lrTight: 'ชิด', lrMid: 'ปกติ', lrLoose: 'ห่าง',
      lrW: 'ความกว้าง', lrNarrow: 'แคบ', lrWide: 'กว้าง', lrFull: 'เต็มจอ', lrLeft: 'อีก {n} นาทีในหัวข้อนี้', lrLeftLt: 'ไม่ถึง 1 นาทีในหัวข้อนี้', lrStart: 'เริ่มอ่าน', lrContinue: 'อ่านต่อ', close: 'ปิด',
      lrBm: 'คั่นหน้า', lrBmAdd: 'คั่นหน้าแล้ว', lrBmDel: 'เอาคั่นหน้าออกแล้ว', lrProgSw: 'สลับการแสดงความคืบหน้า', lrLeftAll: 'อีก {t} ในวิชานี้', lrLeftAllLt: 'ไม่ถึง 1 นาทีในวิชานี้',
      lrHm: '{h} ชม. {m} นาที', lrM: '{m} นาที', lrPos: 'หัวข้อ {i}/{n} · {p}%', lrPosPg: 'หัวข้อ {i}/{n} · หน้า {a}/{b}', lrTp: 'หัวข้อ {i}/{n}', lrPg: 'หน้า {a}/{b}',
      lrFlow: 'การอ่าน', lrPaper: 'รูปแบบ', lrPp0: 'ขาว', lrPp1: 'ครีม', lrPp2: 'เทา', lrPp3: 'ดำ', lrScrollMode: 'เลื่อนลง', lrPageMode: 'พลิกหน้า', lrPen: 'ปากกา', lrTool: 'เครื่องมือ', lrInkMk: 'ปากกาไฮไลต์', lrInkEr: 'ยางลบ',
      lrInkColor: 'สี', lrPc0: 'สีเข้ม', lrPc1: 'แดง', lrPc2: 'น้ำเงิน', lrDone: 'เสร็จ', lrInkClear: 'ล้างลายมือหน้านี้', lrInkClearAsk: 'ลบลายมือ {n} เส้นในหัวข้อนี้? (กดเลิกทำได้)', lrInkClearOk: 'ล้าง', inkClearAll: 'ล้างลายมือทั้งวิชา', inkClearAllAsk: 'ลบลายมือทั้งหมด {n} เส้นของวิชา {s}? กู้คืนไม่ได้', lrPdfTopic: 'หัวข้อนี้', lrPdfFile: 'ทั้งไฟล์', lrPdfSubj: 'ทั้งวิชา', lrRet: 'กลับไปจุดเดิม', lrSelBar: 'ข้อความที่เลือก', lrFix: 'แก้คำ', fixFrom: 'คำเดิม', fixTo: 'คำที่ถูก', fixScope: 'แก้ที่', fixPart: 'หัวข้อนี้', fixAll: 'ทั้งวิชา', fixSave: 'บันทึก', fixList: 'คำที่แก้ในวิชานี้', fixEmpty: 'ยังไม่มีคำที่แก้', fixNone: 'หาคำนี้ในต้นฉบับไม่เจอ — ลองเลือกให้สั้นลง', fixDone: 'แก้คำแล้ว {n} ที่', fixUndo: 'เลิกแก้', fixUndone: 'เลิกแก้แล้ว', fixGone: '(ลบ)', fixAllTag: 'ทั้งวิชา',
      lrHl: 'ไฮไลต์', lrCopy: 'คัดลอก', lrCopied: 'คัดลอกแล้ว', lrMarks: 'คั่นหน้า·ไฮไลต์', lrFindMk: 'ค้นไฮไลต์และโน้ต', lrColor: 'หมวด', lrC0: 'สำคัญ', lrC1: 'หลักกฎหมาย', lrC2: 'ตัวอย่าง',
      lrRange: 'ช่วง', lrGrowS: 'ขยายต้น', lrShrinkS: 'หดต้น', lrShrinkE: 'หดท้าย', lrGrowE: 'ขยายท้าย', lrDel: 'ลบไฮไลต์', lrDeleted: 'ลบไฮไลต์แล้ว', lrUndo: 'เลิกทำ',
      lrMkCard: 'ทำเป็นการ์ดทบทวน', lrMkCarded: 'มีการ์ดทบทวนแล้ว', lrMkCardDel: 'เอาการ์ดนี้ออก? การ์ดทบทวนไปแล้ว {n} ครั้ง', lrMkCardRm: 'เอาการ์ดออก',
      lrMkNone: 'ยังไม่มีคั่นหน้าหรือไฮไลต์', lrMkCount: '{n} รายการ', lrExport: 'ส่งออก .md', lrLost: 'หาตำแหน่งไม่พบ', lrMdTitle: 'ไฮไลต์และโน้ต — เรียนกฎหมาย', lrMdBm: 'คั่นหน้า',
      navLessons: 'บทเรียน', lsTopic: 'หัวข้อ', lsCont: '{t} (ต่อ)', lsPreface: 'ส่วนนำ', lsPrev: 'หัวข้อก่อนหน้า', lsNext: 'หัวข้อถัดไป',
      lsSource: 'ดูต้นฉบับ หน้า {n}', lsNone: 'ยังไม่มีบทเรียนในพื้นที่ส่วนตัว', lsError: 'เปิดบทเรียนนี้ไม่สำเร็จ', lsTopics: '{n} หัวข้อ',
      navStatutes: 'ตัวบท', stReview: 'ทบทวน {n} ใบ', stStars: 'ติดดาว', stCards: 'การ์ด',
      stPack: 'เปลี่ยนกฎหมาย', stAll_book: 'ทุกบรรพ', stAll_part: 'ทุกภาค', stAll_ch: 'ทุกหมวด', stSearch: 'ค้นเลขมาตราหรือคำ', stStarOnly: 'เฉพาะที่ติดดาว',
      stPlayStars: 'ฟังที่ติดดาว', stMeta: '{n} มาตรา · ฉบับ {d}', stMetaNoDate: '{n} มาตรา', stLoading: 'กำลังโหลดตัวบท…',
      stLoadFail: 'โหลดชุดตัวบทไม่ได้ — ตรวจอินเทอร์เน็ตแล้วลองใหม่', stNoGzip: 'เบราว์เซอร์นี้เปิดไฟล์ชุดตัวบทไม่ได้ — อัปเดตเบราว์เซอร์แล้วลองใหม่',
      stRetry: 'ลองใหม่', stNoPack: 'ยังไม่มีชุดตัวบท', stNoHit: 'ไม่พบ “{q}”', stNoStar: 'ยังไม่ได้ติดดาวมาตราในชุดนี้',
      stMore: 'แสดงต่อ ({n})', stStar: 'ติดดาว {s}', stUnstar: 'เอาดาวออก {s}', stListen: 'ฟัง {s}',
      stUnstarAsk: 'เอาดาวออกจาก {s}? การ์ดท่องและประวัติทบทวนของมาตรานี้จะถูกลบ', stUnstarOk: 'เอาดาวออก',
      stStarred: 'ติดดาวแล้ว — เพิ่มการ์ด {n} ใบ', stUnstarred: 'เอาดาวออกแล้ว',
      figPick: 'เลือกรูป', figText: 'ตาราง/แผนภูมิ', figChange: 'เปลี่ยนรูป', figRemove: 'เอารูปออก', figTitle: 'เลือกรูปจากคลังสร้างภาพ', figNone: 'ยังไม่มีรูปในคลังสร้างภาพ',
      lcLoading: 'กำลังโหลดเนื้อหา…', lcOff: 'เนื้อหาวิชานี้เปิดได้บนเว็บหลังเข้าสู่ระบบ', lcNone: 'ยังไม่มีเนื้อหาวิชานี้ในพื้นที่ส่วนตัว',
      lcError: 'โหลดเนื้อหาไม่สำเร็จ', lcRetry: 'ลองใหม่', 
      noLesson: 'ยังไม่มีเนื้อหาสรุปสำหรับวิชานี้ครับ — จะทยอยเพิ่มทีละวิชาในเวอร์ชันถัดๆ ไป ระหว่างนี้ใช้สมุดโน้ตด้านล่างจดสรุปเองไปพลางก่อนได้',
      readProg: 'อ่านแล้ว {r}/{n} หัวข้อ ({p}%)',
      playAll: 'เล่นทั้งวิชาต่อเนื่อง',
      prev: 'ก่อนหน้า',
      pause: 'พัก',
      next: 'ถัดไป',
      stop: 'หยุด',
      noTts: 'เบราว์เซอร์นี้ไม่รองรับเสียงอ่านสด (Web Speech API) — ลองเปิดด้วย Chrome',
      listen: 'ฟัง',
      noteBtn: 'โน้ต',
      readDone: 'อ่านแล้ว',
      lessonNotePh: 'จดโน้ตส่วนตัวของหัวข้อนี้ — เช่น จุดที่ยังไม่แม่น หรือคำถามที่จะไปถามอาจารย์',
      noVoice: '(ยังไม่พบเสียง — บางเบราว์เซอร์โหลดช้า ลองกด "เล่น" อีกครั้ง)',
      voice: 'เสียงอ่าน',
      voiceTh: 'เสียงไทย',
      voiceEn: 'เสียงอังกฤษ',
      speed: 'ความเร็ว',
      reading: 'กำลังอ่าน: ',
      resume: 'เล่นต่อ',
      topicN: 'หัวข้อ ',
      noSample: 'ยังไม่มีข้อสอบตัวอย่างสำหรับวิชานี้ครับ — จะทยอยเพิ่มทีหลัง',
      exSearchPh: 'ค้นคำหรือเลขมาตรา',
      allTopics: 'ทุกหัวข้อ',
      qNo: 'ข้อ {n}. ',
      listenQ: 'ฟังโจทย์',
      seeAnswer: 'ดูแนวคำตอบ', hideAnswer: 'ซ่อนแนวคำตอบ', nQs: '{n} ข้อ', mxOn: 'ทำค้าง', exFind: 'ค้นข้อสอบ',
      exEmpty: 'ไม่พบข้อสอบที่ตรงกับคำค้นครับ ลองคำอื่นหรือล้างตัวกรองดู',
      examLabel: 'ข้อสอบ ข้อ {n}',
      mockQ: 'ข้อที่ {i}/{n}',
      mockNext: 'ข้อต่อไป',
      cancel: 'ยกเลิก',
      mockAgain: 'ทำชุดใหม่',
      drillDone: 'ทำไป {t} ข้อ ตอบถูก {c} ข้อ ({p}%)',
      reveal: 'ดูเฉลย',
      wrong: 'ตอบผิด',
      right: 'ตอบถูก',
      
      drillRight: 'ถูก {c}/{t}',
      min2: 'พิมพ์อย่างน้อย 2 ตัวอักษรครับ',
      noResult: 'ไม่พบผลลัพธ์สำหรับ', noHits: 'ไม่พบผลลัพธ์',
      sampleQ: 'ข้อสอบตัวอย่าง ข้อ {n}',
      kindExam: 'ข้อสอบ',
      kindLesson: 'บทเรียน',
      goSee: 'ไปดู', stFound: 'พบ {n} มาตรา', lrPgPrev: 'หน้าก่อนหน้า', lrPgNext: 'หน้าถัดไป',
      wrAgainAsk: 'เริ่มจับเวลาใหม่แล้วล้างคำตอบที่เขียนไว้?', wrAgainOk: 'เริ่มใหม่', wrMine: 'คำตอบของคุณ', wrSaveFail: 'บันทึกไม่สำเร็จ คำตอบยังอยู่ในช่อง',
      moreHits: 'พบทั้งหมด {n} จุด แสดง 40 จุดแรก — ลองพิมพ์คำที่เจาะจงขึ้นเพื่อกรองผลลัพธ์ให้แคบลง',
      confirm: 'ยืนยัน',
      ok: 'ตกลง',
      inDays: 'อีก {n} วัน', inDay1: 'อีก 1 วัน',
      today: 'วันนี้!',
      daysAgo: 'ผ่านไปแล้ว {n} วัน',
      applyStart: 'เปิดรับสมัคร',
      applyEnd: 'ปิดรับสมัคร',
      examDate: 'วันสอบ',
      prepSum: 'ของที่เตรียม / ต้องห้าม (แนวทางทั่วไป)',
      officialLink: 'ประกาศทางการ',
      cNetiBase: 'เนติบัณฑิตแล้ว (คุณสมบัติพื้นฐานสนามใหญ่)',
      cJudgeNoNeti: 'ยังไม่จบเนติบัณฑิต (จำเป็นสำหรับสนามใหญ่)',
      cJudgeExp: 'มีประสบการณ์ทำงานกฎหมาย {n} ปี (เข้าเกณฑ์ขั้นต่ำทั่วไปของสนามใหญ่)',
      cJudgeLowExp: 'ประสบการณ์ทำงานกฎหมายยังน้อย (สนามใหญ่มักกำหนดขั้นต่ำ ~2 ปีขึ้นไป แล้วแต่ประเภทงาน)',
      cJudgeMasterTh: 'มีวุฒิปริญญาโท/เอกกฎหมายในประเทศ (อาจเข้าเกณฑ์สนามเล็กบางสถาบัน)',
      cJudgeMasterIntl: 'มีวุฒิปริญญาโทกฎหมายต่างประเทศ (อาจเข้าเกณฑ์ "สนามจิ๋ว")',
      cNoNeti: 'ยังไม่จบเนติบัณฑิต',
      cProsExp: 'มีประสบการณ์ทำงานกฎหมาย {n} ปี',
      cProsLowExp: 'ประสบการณ์ทำงานกฎหมายยังน้อย (สนามใหญ่มักกำหนดขั้นต่ำ ~2 ปีขึ้นไป)',
      cProsMaster: 'มีวุฒิปริญญาโท/เอกกฎหมาย (อาจเข้าเกณฑ์สนามเล็กบางสถาบัน)',
      cHasLicense: 'มีตั๋วทนายความแล้ว — สมัครงานสำนักงานกฎหมายได้เลย',
      cLawyerNeti: 'เนติบัณฑิตแล้ว — สมัครอบรมวิชาว่าความ (ตั๋วรุ่น) กับสภาทนายความได้',
      cLawyerNoNeti: 'ยังไม่จบเนติบัณฑิต — ไม่กระทบเส้นทางทนายความ ใช้ปริญญาตรีนิติศาสตร์และเป็นสมาชิกเนติบัณฑิตยสภา',
      cLawyerNoLicense: 'ยังไม่มีตั๋วทนายความ — ตั๋วรุ่น: อบรมภาคทฤษฎีไม่น้อยกว่า 90 ชั่วโมงและภาคปฏิบัติไม่น้อยกว่า 6 เดือน · ตั๋วปี: ฝึกหัดงานในสำนักงานทนายความไม่น้อยกว่า 1 ปี',
      pickSubject: 'เลือกวิชาก่อนครับ (กดจากเมนูหัวเรื่อง)',
      noHighlights: 'ไม่พบคำศัพท์หรือคำที่ขีดเน้น (==...==) ในบทเรียนวิชานี้',
      madeCards: 'สร้างการ์ดใหม่ {a} ใบจาก {n} คำทั้งหมด (ข้ามที่มีอยู่แล้ว)',
      noNewTerms: 'ไม่มีคำใหม่ — สร้างการ์ดจากคำทั้งหมดไปแล้วก่อนหน้านี้',
      saveEdit: 'บันทึกการแก้ไข', needQ: 'ใส่คำถามก่อนบันทึก',
      noStorageInfo: 'เบราว์เซอร์นี้ไม่รองรับการแสดงพื้นที่จัดเก็บ',
      storageUsed: 'พื้นที่จัดเก็บที่ใช้ในเว็บนี้ (ทุกเครื่องมือรวมกัน): {u} MB จากโควตาที่เบราว์เซอร์ให้ ~{q} MB',
      exSeg: 'แบบฝึก', exWrite: 'ฝึกเขียน', wrHist: 'ที่เขียนไว้', wrNoQ: 'ไม่ได้ใส่โจทย์', wrNew: 'ตั้งโจทย์เอง', dueLbl: 'ถึงกำหนดวันนี้', noteAdd: 'เพิ่มโน้ต', noteSave: 'บันทึก', noteDrop: 'ทิ้งสิ่งที่แก้ไว้ไหม', noteDropOk: 'ทิ้งที่แก้', noteEditBtn: 'แก้ไข', dueNow: 'วันนี้', ocrTextLbl: 'ข้อความที่แปลงได้',
      noNotes: 'ยังไม่มีโน้ต',
      noSubj: 'ไม่ระบุวิชา',
      nNotes: '{n} โน้ต',
      delAllSubj: 'ลบทั้งหมดในวิชานี้',
      editNote: 'แก้ไขโน้ต',
      nextReview: 'ทบทวนรอบถัดไป: ',
      confirmDelAll: 'ลบโน้ตทั้งหมด {n} รายการในวิชา "{s}" ใช่หรือไม่? กู้คืนไม่ได้',
      delWhole: 'ลบทั้งวิชา',
      allReviewed: 'ทบทวนครบทุกการ์ดของวันนี้แล้ว',
      fsAgain: 'ลืม', fsHard: 'ยาก', fsGood: 'ดี', fsEasy: 'ง่าย',
      noExtra: '(ไม่มีเนื้อหาเพิ่มเติม)',
      cardNo: 'การ์ดที่ {i} / {n}',
      chkMatra: 'อ้างมาตราที่เกี่ยวข้องแม่นยำ',
      chkDika: 'อ้างฎีกาที่เกี่ยวข้อง (ถ้าจำเป็น)',
      chkComplete: 'ตอบครบทุกประเด็นที่โจทย์ถาม',
      nMin: '{n} นาที',
      del: 'ลบ',
      cleaned: 'ล้างข้อความไม่ต้องการออกจาก {n} โน้ตแล้ว',
      nothingToClean: 'ไม่พบข้อความที่ต้องล้างในโน้ตที่มีอยู่ตอนนี้',
      ocrDone: 'แปลงข้อความเสร็จแล้ว — ตรวจทานให้ดีก่อนบันทึก (โดยเฉพาะเลขมาตรา/เลขฎีกา)',
      section: 'มาตรา ',
      foundSections: 'พบ {n} มาตรา — ติ๊กออกได้ถ้ามีจุดที่แบ่งผิด (เช่น ข้อความอ้างอิงมาตราอื่นในเนื้อหา) แล้วตรวจทานอีกครั้งก่อนบันทึก',
      ocrBusy: 'กำลังแปลงข้อความ (OCR)… อาจใช้เวลาสักครู่',
      ocrLoadFail: 'โหลดตัวแปลงข้อความไม่สำเร็จ ลองรีเฟรชหน้าแล้วลองใหม่',
      ocrPct: 'กำลังแปลงข้อความ… {p}%',
      ocrFail: 'แปลงข้อความไม่สำเร็จ: ',
      savedAsNote: 'บันทึกเป็นโน้ตแล้ว',
      noSections: 'ไม่พบรูปแบบ "มาตรา <เลข>" อย่างน้อย 2 มาตราขึ้นไปในข้อความนี้ — ลองกด "บันทึกเป็นโน้ตเดียว" แทน',
      savedSplit: 'บันทึกแยกเป็นโน้ตแล้ว {n} มาตรา',
      ePdfLib: 'โหลดตัวอ่าน PDF ไม่สำเร็จ ลองรีเฟรชหน้าแล้วลองใหม่',
      noIdb: 'เบราว์เซอร์นี้ไม่รองรับ IndexedDB',
      pageTitle: 'เรียนกฎหมาย | Tanot',
      title: 'เรียนกฎหมาย',
      navHome: 'วิชาของฉัน',
      navReview: 'ทบทวนการ์ด',
      navSettings: 'ตั้งค่า',
      navNotes: 'โน้ตทั้งหมด',
      subjTabs: 'ส่วนของวิชา',
      picView: 'ดูภาพขนาดเต็ม',
      tabLesson: 'บทเรียน', tabScope: 'ขอบเขตสอบ', scNo: 'ข้อ {n}', scImp: 'มาตราสำคัญ', scHot: 'ออกบ่อย', scImpOnly: 'เฉพาะมาตราสำคัญ',
      scSt: 'ตัวบท {s}', scOther: 'บทเรียนวิชา{s}', scLessons: 'หัวข้อบทเรียน ({n})', scRead: 'อ่านแล้ว {r}/{n}',
      tabStatutes: 'ตัวบท',
      tabExam: 'ข้อสอบ',
      tabNotes: 'โน้ต',
      exSet: 'ตั้งวันสอบ', exApply: 'รับสมัคร {d}', exApplyFrom: 'รับสมัครตั้งแต่ {d}', exApplyTo: 'รับสมัครถึง {d}', exDays: 'วัน', exDay1: 'วัน', exMore: 'รายละเอียด', qMet: 'มี', qMiss: 'ขาด', qNeti: 'เนติบัณฑิต', qExp: 'งาน ~2 ปี',
      exn_neti1: 'เนติบัณฑิต ภาค 1',
      pxExamCard: 'บัตรประจำตัวสอบ',
      pxIdCard: 'บัตรประชาชน',
      pxPen: 'ปากกา/ดินสอตามที่ระเบียบกำหนด',
      pxQual: 'เอกสารรับรองคุณสมบัติตามประกาศรับสมัคร',
      pxTrain: 'ใบสมัครอบรม/หลักฐานฝึกงานตามเส้นทางที่เลือก (ตั๋วรุ่น/ตั๋วปี)',
      pxBooks: 'ตำรา/เอกสารกฎหมายทุกชนิด',
      pxPhone: 'อุปกรณ์สื่อสาร/นาฬิกาอัจฉริยะ',
      pxCalc: 'เครื่องคำนวณ (เว้นข้อสอบระบุอนุญาต)',
      exn_neti2: 'เนติบัณฑิต ภาค 2',
      exn_judge: 'ผู้ช่วยผู้พิพากษา',
      exn_prosecutor: 'อัยการผู้ช่วย',
      exn_lawyer: 'ตั๋วทนายความ',
      planTitle: 'วันนี้ทำอะไร',
      noContentN: 'ยังไม่มีเนื้อหา ({n})',
      reviewOf: 'ทบทวน {n} จาก {t} ใบ',
      reviewN: 'ทบทวน {n} ใบ',
      
      more: 'เพิ่มเติม',
      planWeak: 'มาตราที่ยังอ่อน',
      planLearn: 'มาตราสำคัญ', dayReview: 'ทบทวน',
      planOf: '{n} จาก {t} มาตรา',
      planParts: 'วันนี้อ่าน {n} หัวข้อ (เหลือ {t})', planPartsAll: 'เหลือ {n} หัวข้อ',
      mxRun: 'ข้อสอบที่ทำค้าง: {t}',
      mxLeft: 'เหลือเวลา {t}',
      mxGo: 'ทำต่อ',
      mxSet: 'ชุดข้อสอบ',
      mxMin: 'เวลา (นาที)',
      mxExam: 'ข้อสอบ ({n} ข้อ)',
      mxAllOf: '{g} — ทั้งชุด ({n} ข้อ)',
      mxAns: 'คำตอบ',
      ansWay: 'วิธีตอบ', ansInk: 'เขียนมือ', ansType: 'แป้นพิมพ์', ansNo: 'คำตอบข้อ {n}', inkPage: 'กระดาษคำตอบหน้า {n}', inkFail: 'บันทึกลายมือลงเครื่องไม่สำเร็จ — พื้นที่เครื่องอาจเต็ม',
      mxPrev: 'ข้อก่อนหน้า',
      mxPause: 'หยุดพัก',
      mxClosing: 'หมดเวลา — กำลังบันทึก…',
      mxPaused: 'หยุดพักอยู่ — เหลือเวลา {t}',
      mxUnans: 'ยังไม่ได้ตอบ {n} ข้อ ส่งเลยไหม',
      mxSubmit: 'ส่งคำตอบ',
      mxDrop: 'ยกเลิกชุดนี้และลบคำตอบที่เขียนไว้ไหม',
      mxDropOk: 'ลบชุดนี้',
      mxTimeout: 'หมดเวลา — ตอบ {a} จาก {n} ข้อ',
      mxDone: 'ส่งแล้ว — ตอบ {a} จาก {n} ข้อ ใช้เวลา {t}',
      mxMine: 'คำตอบของฉัน',
      mxNoAns: 'ไม่ได้ตอบ',
      mxGone: 'โจทย์ข้อนี้ไม่มีในชุดวิชาตอนนี้',
      mxHist: 'ครั้งก่อน ({n})',
      fbAsk: 'ขอความเห็น AI',
      fbAgain: 'ขอความเห็นใหม่',
      fbBusy: 'กำลังตรวจ…',
      fbTitle: 'ความเห็น AI',
      fbTrial: 'ทดลอง',
      fbCard: 'ความเห็น AI ต่อข้อเขียน',
      fbUse: 'เปิดใช้',
      fbMiss: 'มาตราในแนวคำตอบที่ไม่ได้อ้าง',
      fb_have: 'มี',
      fb_partial: 'ไม่ครบ',
      fb_missing: 'ขาด',
      fb_unsure: 'ยืนยันไม่ได้',
      fbCut: 'ตัดออก {n} จุดที่ตรวจกับโจทย์ ตัวบท หรือคำตอบแล้วไม่พบ',
      fbStale: 'คำตอบหรือแนวคำตอบเปลี่ยนไปหลังความเห็นนี้',
      fbNoInk: 'ไม่รวมส่วนที่เขียนด้วยลายมือ',
      fbRate: 'ประเมินความเห็นนี้',
      fbOk: 'ใช้ได้',
      fbBad: 'ผิด',
      fbLong: 'คำตอบยาว {n} ตัวอักษร เกิน {m} ที่ส่งได้ ยังไม่ได้ส่ง',
      fbTotal: 'โจทย์ แนวคำตอบ และตัวบทรวมกันยาวเกินที่ส่งได้ ยังไม่ได้ส่ง',
      fbMock: 'กำลังจับเวลาทำข้อสอบอยู่ ขอความเห็นได้หลังปิดรอบ',
      fbFail: 'AI ตอบไม่ได้ตอนนี้ ลองใหม่ได้',
      fbBadOut: 'ผลจาก AI ตรวจไม่ผ่าน จึงไม่แสดง ลองใหม่ได้',
      fbPack: 'โหลดตัวบทไม่ได้ ยังไม่ได้ส่ง ลองใหม่ได้',
      fbSave: 'บันทึกความเห็นลงเครื่องไม่ได้',
      fbRated: 'ตรวจแล้ว {n} ข้อ (ใช้ได้ {a} · ผิด {b})',
      mxView: 'ดู',
      mxDel: 'ลบ {t}',
      readCont: 'อ่านต่อ',
      readStart: 'เริ่มอ่าน',
      grpOther: 'วิชาอื่น',
      lsFull: 'บทเรียนเต็ม',
      home: 'หน้าหลัก',
      examField: 'สนามสอบ',
      career3: 'คุณสมบัติของฉัน',
      netiQ: 'เนติบัณฑิต',
      netiNo: 'ยังไม่จบ',
      netiYes: 'จบแล้ว',
      expQ: 'งานกฎหมาย (ปี)',
      masterQ: 'ปริญญาโท/เอก',
      masterNo: 'ไม่มี',
      masterTh: 'มี (ในประเทศ)',
      masterIntl: 'มี (ต่างประเทศ)',
      lawyerQ: 'ตั๋วทนายความ',
      lawyerNo: 'ยังไม่มี',
      lawyerYes: 'มีแล้ว',
      refSearch: 'ค้นหามาตรา/ฎีกา (ทุกวิชา)',
      refPh: 'ค้นมาตรา/ฎีกา เช่น ม.150',
      lessonSum: 'บทเรียน',
      exportPdf: 'ส่งออก PDF ทั้งวิชา',
      sampleExam: 'ข้อสอบตัวอย่าง',
      mockTitle: 'ข้อสอบจำลอง',
      qCount: 'จำนวนข้อ',
      mockStart: 'เริ่มทำข้อสอบจำลอง',
      drillTitle: 'ท่องเลขมาตรา',
      
      
      writePick: 'โจทย์',
      writePts: '{n} คะแนน',
      writeDraft: 'คำตอบของคุณ',
      writeAns: 'แนวคำตอบ',
      writePrintAll: 'สั่งพิมพ์โจทย์และแบบฟอร์ม',
      writePrintTask: 'สั่งพิมพ์แบบฟอร์มข้อนี้',
      writeForm: 'แบบฟอร์มเปล่า',
      writePrintBlank: 'สั่งพิมพ์แบบฟอร์ม',
      writePopup: 'เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาตป๊อปอัปแล้วลองอีกครั้ง',
      subjCat: 'วิชา/หมวด',
      subjPh: 'เช่น ป.พ.พ. บรรพ 1',
      cardQ: 'คำถาม',
      cardQPh: 'เช่น มาตรา 420 ว่าด้วยเรื่องอะไร',
      cardA: 'คำตอบ',
      cancelEdit: 'ยกเลิกการแก้ไข',
      autoFlash: 'จากคำที่เน้นในบทเรียน',
      subject: 'วิชา',
      wrSubjPh: 'เช่น อาญา',
      timeMin: 'เวลา (นาที)',
      wrStart: 'เริ่มจับเวลา',
      wrAnswerPh: 'เขียนคำตอบที่นี่…',
      wrSave: 'บันทึกผลฝึก',
      thChk: 'เช็กลิสต์ผ่าน',
      noWrHist2: 'ยังไม่มีประวัติการฝึกเขียนตอบ',
      ocrDrop: 'จากรูปเอกสาร',
      ocrPreview: 'ตัวอย่างรูปที่เลือก',
      ocrSubjPh: 'เช่น เนติภาค 1 ปี 2568',
      ocrSave: 'บันทึกเป็นโน้ตเดียว',
      splitMatra: 'แบ่งเป็นรายมาตรา',
      matraSave: 'บันทึกมาตราที่เลือกเป็นโน้ตแยก',
      cleanTitle: 'คำที่ไม่ต้องการในโน้ต',
      cleanBtn: 'ล้าง'
    },
    en: {
      navDocs: 'Study files', ldSubj: 'Subject', ldFile: 'File', ldPickFile: 'Choose a file', ldRoot: 'General', ldPages: '{n} pages', ldPage: 'Page {n}',
      ldEmptyPage: 'No text on this page', ldMore: 'Show more ({n} pages left)', ldNone: 'No study files in private storage yet', ldFileError: 'Could not open this file',
      ldGoPage: 'Go to page', ldSize: 'Text size', ldSmaller: 'Smaller text', ldBigger: 'Larger text', ldListen: 'Listen', ldListenPage: 'Listen to page {n}',
      noThaiVoice: 'This device has no Thai voice',
      noThaiVoiceTip: 'This browser has no Thai voice — open this page in Edge or on a phone/iPad',
      lrBack: 'Back', lrToc: 'Contents', lrFind: 'Search this subject', lrAa: 'Text and voice', lrAaTitle: 'Display', lrLh: 'Line spacing', lrTight: 'Tight', lrMid: 'Normal', lrLoose: 'Loose',
      lrW: 'Width', lrNarrow: 'Narrow', lrWide: 'Wide', lrFull: 'Full', lrLeft: '{n} min left in topic', lrLeftLt: 'Under 1 min left in topic', lrStart: 'Start reading', lrContinue: 'Continue', close: 'Close',
      lrBm: 'Bookmark', lrBmAdd: 'Bookmarked', lrBmDel: 'Bookmark removed', lrProgSw: 'Switch progress display', lrLeftAll: '{t} left in subject', lrLeftAllLt: 'Under 1 min left in subject',
      lrHm: '{h} h {m} min', lrM: '{m} min', lrPos: 'Topic {i}/{n} · {p}%', lrPosPg: 'Topic {i}/{n} · page {a}/{b}', lrTp: 'Topic {i}/{n}', lrPg: 'Page {a}/{b}',
      lrFlow: 'Reading', lrPaper: 'Paper', lrPp0: 'White', lrPp1: 'Cream', lrPp2: 'Grey', lrPp3: 'Black', lrScrollMode: 'Scroll', lrPageMode: 'Pages', lrPen: 'Pen', lrTool: 'Tool', lrInkMk: 'Highlighter', lrInkEr: 'Eraser',
      lrInkColor: 'Colour', lrPc0: 'Dark', lrPc1: 'Red', lrPc2: 'Blue', lrDone: 'Done', lrInkClear: 'Clear handwriting on this page', lrInkClearAsk: 'Delete {n} handwriting strokes in this topic? (Undo works)', lrInkClearOk: 'Clear', inkClearAll: 'Clear handwriting in this subject', inkClearAllAsk: 'Delete all {n} handwriting strokes in {s}? This cannot be undone.', lrPdfTopic: 'This topic', lrPdfFile: 'Whole file', lrPdfSubj: 'Whole subject', lrRet: 'Back to where you were', lrSelBar: 'Selected text', lrFix: 'Fix text', fixFrom: 'Original', fixTo: 'Correct text', fixScope: 'Apply to', fixPart: 'This topic', fixAll: 'Whole subject', fixSave: 'Save', fixList: 'Fixes in this subject', fixEmpty: 'No fixes yet', fixNone: 'This text is not in the source — try a shorter selection', fixDone: 'Fixed {n} places', fixUndo: 'Undo fix', fixUndone: 'Fix removed', fixGone: '(removed)', fixAllTag: 'Whole subject',
      lrHl: 'Highlight', lrCopy: 'Copy', lrCopied: 'Copied', lrMarks: 'Bookmarks & highlights', lrFindMk: 'Find highlights and notes', lrColor: 'Category', lrC0: 'Key point', lrC1: 'Legal rule', lrC2: 'Example',
      lrRange: 'Range', lrGrowS: 'Extend start', lrShrinkS: 'Shrink start', lrShrinkE: 'Shrink end', lrGrowE: 'Extend end', lrDel: 'Delete highlight', lrDeleted: 'Highlight deleted', lrUndo: 'Undo',
      lrMkCard: 'Make a review card', lrMkCarded: 'Review card made', lrMkCardDel: 'Remove this card? It has been reviewed {n} times', lrMkCardRm: 'Remove card',
      lrMkNone: 'No bookmarks or highlights yet', lrMkCount: '{n} items', lrExport: 'Export .md', lrLost: 'Position not found', lrMdTitle: 'Highlights and notes — Law study', lrMdBm: 'Bookmark',
      navLessons: 'Lessons', lsTopic: 'Topic', lsCont: '{t} (cont.)', lsPreface: 'Opening', lsPrev: 'Previous topic', lsNext: 'Next topic',
      lsSource: 'Source, page {n}', lsNone: 'No lessons in private storage yet', lsError: 'Could not open this lesson', lsTopics: '{n} topics',
      navStatutes: 'Statutes', stReview: 'Review {n} cards', stStars: 'Starred', stCards: 'Cards',
      stPack: 'Change statute', stAll_book: 'All books', stAll_part: 'All parts', stAll_ch: 'All chapters', stSearch: 'Search a section number or word', stStarOnly: 'Starred only',
      stPlayStars: 'Listen to starred', stMeta: '{n} sections · as of {d}', stMetaNoDate: '{n} sections', stLoading: 'Loading statutes…',
      stLoadFail: "Couldn't load the statutes — check your connection and try again", stNoGzip: "This browser can't open the statute file — update it and try again",
      stRetry: 'Try again', stNoPack: 'No statutes yet', stNoHit: 'No match for “{q}”', stNoStar: 'No starred sections in this statute',
      stMore: 'Show more ({n})', stStar: 'Star {s}', stUnstar: 'Unstar {s}', stListen: 'Listen to {s}',
      stUnstarAsk: 'Unstar section {n}? Its memorisation cards and review history will be deleted.', stUnstarOk: 'Unstar',
      stStarred: 'Starred — added {n} cards', stUnstarred: 'Unstarred',
      figPick: 'Choose image', figText: 'Table / diagram', figChange: 'Change image', figRemove: 'Remove image', figTitle: 'Choose an image from the image library', figNone: 'No images in the library yet',
      lcLoading: 'Loading content…', lcOff: 'Content for this subject opens on the signed-in site', lcNone: 'No content for this subject in private storage yet',
      lcError: 'Could not load the content', lcRetry: 'Try again', 
      noLesson: 'No summary content for this subject yet — more will be added over time. Meanwhile, use the notebook below to write your own summary.',
      readProg: 'Read {r}/{n} topics ({p}%)',
      playAll: 'Play whole subject',
      prev: 'Previous',
      pause: 'Pause',
      next: 'Next',
      stop: 'Stop',
      noTts: 'This browser does not support live read-aloud (Web Speech API) — try Chrome',
      listen: 'Listen',
      noteBtn: 'Note',
      readDone: 'Read',
      lessonNotePh: 'Your private note for this topic — e.g. weak points or questions for your teacher',
      noVoice: '(No voices found yet — some browsers load them slowly, try Play again)',
      voice: 'Voice',
      voiceTh: 'Thai voice',
      voiceEn: 'English voice',
      speed: 'Speed',
      reading: 'Reading: ',
      resume: 'Resume',
      topicN: 'Topic ',
      noSample: 'No sample exam for this subject yet — more will be added later',
      exSearchPh: 'Keyword or section',
      allTopics: 'All topics',
      qNo: 'Q{n}. ',
      listenQ: 'Listen to question',
      seeAnswer: 'Show model answer', hideAnswer: 'Hide model answer', nQs: '{n} questions', mxOn: 'In progress', exFind: 'Find a question',
      exEmpty: 'No questions match your search — try other words or clear the filter',
      examLabel: 'Exam question {n}',
      mockQ: 'Question {i}/{n}',
      mockNext: 'Next question',
      cancel: 'Cancel',
      mockAgain: 'New set',
      drillDone: 'Answered {t} questions, {c} correct ({p}%)',
      reveal: 'Show answer',
      wrong: 'Wrong',
      right: 'Correct',
      
      drillRight: 'Correct {c}/{t}',
      min2: 'Type at least 2 characters',
      noResult: 'No results for', noHits: 'No results',
      sampleQ: 'Sample exam question {n}',
      kindExam: 'exam',
      kindLesson: 'lesson',
      goSee: 'Go', stFound: '{n} sections found', lrPgPrev: 'Previous page', lrPgNext: 'Next page',
      wrAgainAsk: 'Restart the timer and clear the answer you wrote?', wrAgainOk: 'Restart', wrMine: 'Your answer', wrSaveFail: 'Could not save. Your answer is still in the box',
      moreHits: '{n} matches in total, showing the first 40 — try a more specific term',
      confirm: 'Confirm',
      ok: 'OK',
      inDays: '{n} days left', inDay1: '1 day left',
      today: 'Today!',
      daysAgo: '{n} days ago',
      applyStart: 'Applications open',
      applyEnd: 'Applications close',
      examDate: 'Exam date',
      prepSum: 'Bring / prohibited (general guide)',
      officialLink: 'Official notice',
      cNetiBase: 'Passed the Thai Bar (baseline for the main exam round)',
      cJudgeNoNeti: 'Thai Bar not completed yet (required for the main round)',
      cJudgeExp: '{n} years of legal work experience (meets the usual minimum for the main round)',
      cJudgeLowExp: 'Little legal work experience so far (the main round usually requires ~2+ years, depending on the type of work)',
      cJudgeMasterTh: 'Domestic master’s/doctoral law degree (may qualify for some institutions’ smaller rounds)',
      cJudgeMasterIntl: 'Foreign master’s law degree (may qualify for the "mini round")',
      cNoNeti: 'Thai Bar not completed yet',
      cProsExp: '{n} years of legal work experience',
      cProsLowExp: 'Little legal work experience so far (the main round usually requires ~2+ years)',
      cProsMaster: 'Master’s/doctoral law degree (may qualify for some institutions’ smaller rounds)',
      cHasLicense: 'Already hold a lawyer’s licence — you can apply to law firms right away',
      cLawyerNeti: 'Passed the Thai Bar — you can apply for the Lawyers Council training course (cohort licence)',
      cLawyerNoNeti: 'Thai Bar not completed yet — this does not affect the lawyer route, which needs a bachelor of laws and membership of the Thai Bar Association',
      cLawyerNoLicense: 'No lawyer’s licence yet — cohort licence: at least 90 hours of theory and at least 6 months of practice training · annual licence: at least 1 year of internship at a law office',
      pickSubject: 'Pick a subject first (from the menu)',
      noHighlights: 'No vocabulary or highlighted terms (==...==) found in this subject’s lessons',
      madeCards: 'Created {a} new cards from {n} terms (existing ones skipped)',
      noNewTerms: 'No new terms — cards for all terms were already created',
      saveEdit: 'Save changes', needQ: 'Enter a question first',
      noStorageInfo: 'This browser cannot show storage usage',
      storageUsed: 'Storage used by this site (all tools combined): {u} MB of the ~{q} MB the browser allows',
      exSeg: 'Practice type', exWrite: 'Writing', wrHist: 'My written answers', wrNoQ: 'No question given', wrNew: 'Own question', dueLbl: 'Due today', noteAdd: 'Add note', noteSave: 'Save', noteDrop: 'Discard your changes?', noteDropOk: 'Discard', noteEditBtn: 'Edit', dueNow: 'Today', ocrTextLbl: 'Converted text',
      noNotes: 'No notes yet',
      noSubj: 'No subject',
      nNotes: '{n} notes',
      delAllSubj: 'Delete all in this subject',
      editNote: 'Edit note',
      nextReview: 'Next review: ',
      confirmDelAll: 'Delete all {n} notes in "{s}"? This cannot be undone.',
      delWhole: 'Delete whole subject',
      allReviewed: 'All of today’s cards are reviewed',
      fsAgain: 'Again', fsHard: 'Hard', fsGood: 'Good', fsEasy: 'Easy',
      noExtra: '(no additional content)',
      cardNo: 'Card {i} / {n}',
      chkMatra: 'Cite the relevant sections accurately',
      chkDika: 'Cite relevant Supreme Court rulings (if needed)',
      chkComplete: 'Answer every issue the question asks',
      nMin: '{n} min',
      del: 'Delete',
      cleaned: 'Removed unwanted text from {n} notes',
      nothingToClean: 'No text to clean in the current notes',
      ocrDone: 'Text converted — review it carefully before saving (especially section and case numbers)',
      section: 'Section ',
      foundSections: 'Found {n} sections — untick any wrongly split (e.g. text that merely cites another section) and review again before saving',
      ocrBusy: 'Converting text (OCR)… this may take a moment',
      ocrLoadFail: 'Could not load the text converter — refresh the page and try again',
      ocrPct: 'Converting text… {p}%',
      ocrFail: 'Text conversion failed: ',
      savedAsNote: 'Saved as a note',
      noSections: 'No "Section <number>" pattern (at least 2 sections) found in this text — try "Save as a single note" instead',
      savedSplit: 'Saved {n} sections as separate notes',
      ePdfLib: 'Could not load the PDF reader — refresh the page and try again',
      noIdb: 'This browser does not support IndexedDB',
      pageTitle: 'Law study | Tanot',
      title: 'Law study',
      navHome: 'My subjects',
      navReview: 'Review cards',
      navSettings: 'Settings',
      navNotes: 'All notes',
      subjTabs: 'Subject sections',
      picView: 'View full image',
      tabLesson: 'Lessons', tabScope: 'Exam scope', scNo: 'Item {n}', scImp: 'Key section', scHot: 'Often tested', scImpOnly: 'Key sections only',
      scSt: 'Statute {s}', scOther: 'Lessons in {s}', scLessons: 'Lesson topics ({n})', scRead: 'Read {r}/{n}',
      tabStatutes: 'Statutes',
      tabExam: 'Exams',
      tabNotes: 'Notes',
      exSet: 'Set exam date', exApply: 'Apply {d}', exApplyFrom: 'Apply from {d}', exApplyTo: 'Apply by {d}', exDays: 'days', exDay1: 'day', exMore: 'Details', qMet: 'Have', qMiss: 'Missing', qNeti: 'Thai Bar', qExp: '~2 yrs work',
      exn_neti1: 'Thai Bar, term 1',
      pxExamCard: 'Exam admission card',
      pxIdCard: 'National ID card',
      pxPen: 'Pens or pencils allowed by the rules',
      pxQual: 'Proof of qualifications listed in the announcement',
      pxTrain: 'Training application or internship evidence for your route (cohort/annual licence)',
      pxBooks: 'Any law books or legal documents',
      pxPhone: 'Phones, communication devices and smartwatches',
      pxCalc: 'Calculators (unless the paper allows them)',
      exn_neti2: 'Thai Bar, term 2',
      exn_judge: 'Assistant judge',
      exn_prosecutor: 'Assistant prosecutor',
      exn_lawyer: 'Lawyer licence',
      planTitle: 'What to do today',
      noContentN: 'No content yet ({n})',
      reviewOf: 'Review {n} of {t} cards',
      reviewN: 'Review {n} cards',
      
      more: 'More',
      planWeak: 'Weak sections',
      planLearn: 'Key sections', dayReview: 'Review',
      planOf: '{n} of {t} sections',
      planParts: 'Read {n} today ({t} left)', planPartsAll: '{n} left',
      mxRun: 'Exam in progress: {t}',
      mxLeft: '{t} left',
      mxGo: 'Continue',
      mxSet: 'Exam set',
      mxMin: 'Time (minutes)',
      mxExam: 'Exam questions ({n})',
      mxAllOf: '{g} — full set ({n} questions)',
      mxAns: 'Answer',
      ansWay: 'Answer by', ansInk: 'Handwriting', ansType: 'Keyboard', ansNo: 'Answer {n}', inkPage: 'Answer sheet, page {n}', inkFail: 'Handwriting was not saved on this device — storage may be full',
      mxPrev: 'Previous question',
      mxPause: 'Pause',
      mxClosing: 'Time is up — saving…',
      mxPaused: 'Paused — {t} left',
      mxUnans: '{n} questions are unanswered. Submit now?',
      mxSubmit: 'Submit answers',
      mxDrop: 'Cancel this set and delete the answers you wrote?',
      mxDropOk: 'Delete this set',
      mxTimeout: 'Time is up — answered {a} of {n} questions',
      mxDone: 'Submitted — answered {a} of {n} questions in {t}',
      mxMine: 'My answer',
      mxNoAns: 'Not answered',
      mxGone: 'This question is no longer in the subject set',
      mxHist: 'Past attempts ({n})',
      fbAsk: 'Ask AI for feedback',
      fbAgain: 'Ask again',
      fbBusy: 'Checking…',
      fbTitle: 'AI feedback',
      fbTrial: 'Trial',
      fbCard: 'AI feedback on written answers',
      fbUse: 'Turn on',
      fbMiss: 'Sections in the model answer you did not cite',
      fb_have: 'Covered',
      fb_partial: 'Partial',
      fb_missing: 'Missing',
      fb_unsure: 'Unverified',
      fbCut: 'Removed {n} parts not found in the question, statutes or your answer',
      fbStale: 'Your answer or the model answer changed after this feedback',
      fbNoInk: 'Handwriting not included',
      fbRate: 'Rate this feedback',
      fbOk: 'Useful',
      fbBad: 'Wrong',
      fbLong: 'Your answer has {n} characters, over the {m} limit. Nothing was sent',
      fbTotal: 'The question, model answer and statutes are too long together. Nothing was sent',
      fbMock: 'A timed exam is running. Ask for feedback after it ends',
      fbFail: 'The AI could not answer right now. You can try again',
      fbBadOut: 'The AI output failed the checks and is not shown. You can try again',
      fbPack: 'Could not load the statutes. Nothing was sent. You can try again',
      fbSave: 'Could not save the feedback on this device',
      fbRated: '{n} checked ({a} useful · {b} wrong)',
      mxView: 'View',
      mxDel: 'Delete {t}',
      readCont: 'Continue reading',
      readStart: 'Start reading',
      grpOther: 'Other subjects',
      lsFull: 'Full lessons',
      home: 'Home',
      examField: 'Exam dates',
      career3: 'My qualifications',
      netiQ: 'Thai Bar',
      netiNo: 'Not yet',
      netiYes: 'Passed',
      expQ: 'Legal work (years)',
      masterQ: 'Postgraduate law',
      masterNo: 'None',
      masterTh: 'Yes (domestic)',
      masterIntl: 'Yes (foreign)',
      lawyerQ: 'Lawyer licence',
      lawyerNo: 'Not yet',
      lawyerYes: 'Yes',
      refSearch: 'Search sections / rulings (all subjects)',
      refPh: 'Search sections, e.g. s.150',
      lessonSum: 'Lessons',
      exportPdf: 'Export whole subject as PDF',
      sampleExam: 'Sample exam',
      mockTitle: 'Mock exam',
      qCount: 'Number of questions',
      mockStart: 'Start mock exam',
      drillTitle: 'Section number drill',
      
      
      writePick: 'Exercise',
      writePts: '{n} points',
      writeDraft: 'Your answer',
      writeAns: 'Model answer',
      writePrintAll: 'Print exercise + forms',
      writePrintTask: 'Print form for this task',
      writeForm: 'Blank form',
      writePrintBlank: 'Print form',
      writePopup: 'The browser blocked the new window — allow pop-ups and try again',
      subjCat: 'Subject / category',
      subjPh: 'e.g. Civil Code, Book 1',
      cardQ: 'Question',
      cardQPh: 'e.g. What does Section 420 cover?',
      cardA: 'Answer',
      cancelEdit: 'Cancel editing',
      autoFlash: 'From highlighted lesson terms',
      subject: 'Subject',
      wrSubjPh: 'e.g. Criminal',
      timeMin: 'Time (minutes)',
      wrStart: 'Start timer',
      wrAnswerPh: 'Write your answer here…',
      wrSave: 'Save practice result',
      thChk: 'Checklist passed',
      noWrHist2: 'No written practice history yet',
      ocrDrop: 'From a document photo',
      ocrPreview: 'Preview of the selected image',
      ocrSubjPh: 'e.g. Thai Bar Part 1, 2025',
      ocrSave: 'Save as a single note',
      splitMatra: 'Split by section',
      matraSave: 'Save selected sections as separate notes',
      cleanTitle: 'Unwanted text in notes',
      cleanBtn: 'Clean up'
    }
  });
  window.OME_PAGE_LIVE_LANG = true;

  /* ══════════════════ วิชาที่ใช้สอบจริง (ขับเคลื่อนพาเนล hamburger + กรองเครื่องมือรายวิชา) ══════════════════
     จับคู่กับโน้ต/ฝึกเขียนโดยเทียบว่าข้อความวิชาที่ผู้ใช้กรอก (subj) มีคำว่า label อยู่หรือไม่
     (substring) — ไม่บังคับให้พิมพ์ตรงเป๊ะ เช่น "ป.พ.พ. บรรพ 1" ยังจัดเข้าอยู่ในกลุ่ม "ป.พ.พ." */
  var SUBJECTS = [
    { id: 'civil', label: 'ป.พ.พ.', full: 'ประมวลกฎหมายแพ่งและพาณิชย์' },
    { id: 'criminal', label: 'ป.อ.', full: 'ประมวลกฎหมายอาญา' },
    { id: 'civpro', label: 'ป.วิ.พ.', full: 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง' },
    { id: 'crimpro', label: 'ป.วิ.อ.', full: 'ประมวลกฎหมายวิธีพิจารณาความอาญา' },
    { id: 'evidence', label: 'พยาน', full: 'กฎหมายลักษณะพยาน' },
    { id: 'court', label: 'ระบบศาล', full: 'พระธรรมนูญศาลยุติธรรม / ระบบศาล' },
    { id: 'constitution', label: 'รัฐธรรมนูญ', full: 'รัฐธรรมนูญแห่งราชอาณาจักรไทย' },
    { id: 'lawyer-act', label: 'พ.ร.บ.ทนายความ', full: 'พ.ร.บ.ทนายความ (สายทนายความ)' },
    { id: 'jkoa', label: 'ระเบียบ ก.ต./ก.อ.', full: 'ระเบียบ ก.ต./ก.อ. (สายผู้พิพากษา/อัยการ)' }
  ];
  var currentSubjectFilter = null; // null = ไม่กรอง (โน้ตทั้งหมด/แดชบอร์ด) — subject object = กรองเฉพาะพาเนลวิชานั้น
  function subjectById(id) {
    for (var i = 0; i < SUBJECTS.length; i++) { if (SUBJECTS[i].id === id) return SUBJECTS[i]; }
    return null;
  }
  function noteMatchesSubject(rec, subject) {
    return (rec.subj || '').indexOf(subject.label) !== -1;
  }

  /* ══════════════════ รายวิชากฎหมาย (เนื้อหาจากการเรียนจริงของผู้ใช้ — แยกจาก "วิชาที่ใช้สอบจริง" ด้านบน)
     ใช้ renderLessonContent()/renderExamQuestions() ชุดเดียวกัน เพราะรับแค่ object ที่มี .id/.label/.full
     exam = สนามสอบของวิชา (คีย์ EXAM_TYPES) ใช้จัดกลุ่มในหน้าแรก — ใส่เฉพาะที่เจ้าของ/เอกสารขอบเขตยืนยันแล้ว (ROADMAP 9g5 9g9 9g11 9g12 9g15 47) ไม่มี = กลุ่ม "วิชาอื่น" ห้ามเดา */
  var COURSE_SUBJECTS = [
    // นิติกรรมสัญญา — เนื้อหาเต็มไม่ย่อ (kind full) แทนฉบับสรุปเดิม · id เดิม (โน้ต/การ์ด/ตำแหน่งอ่านเดิมยังอยู่)
    { id: 'nitikam', label: 'นิติกรรมสัญญา', full: '', exam: 'neti2' },
    // วิ.แพ่ง — เนื้อหาเต็มไม่ย่อ (kind full) แทนฉบับสรุปเดิม · id เดิม (โน้ต/การ์ด/ตำแหน่งอ่านเดิมยังอยู่)
    { id: 'vipaeng', label: 'วิ.แพ่ง', full: '', exam: 'neti2' },
    { id: 'lawyer474', label: 'วิชาชีพทนายความ', full: 'วิชาชีพให้คำปรึกษาด้านกฎหมายและทนายความ (น.474)', exam: 'lawyer' },
    // วิชาทนาย — เนื้อหาเต็มไม่ย่อ (kind full) + สอบเขียน · ไม่มีบรรทัดรอง (ไม่ใส่ชื่อสถาบัน/คอร์ส — เจ้าของสั่ง)
    { id: 'tanai', label: 'วิชาทนาย', full: '', exam: 'lawyer' },
    // วิชาพยาน (กฎหมายลักษณะพยาน) — เนื้อหาเต็มไม่ย่อแบบเดียวกับวิชาทนาย
    { id: 'phayan', label: 'พยาน', full: '', exam: 'neti2' },
    // วิ.อาญา (วิธีพิจารณาความอาญา) — เนื้อหาเต็มไม่ย่อแบบเดียวกับวิชาทนาย
    { id: 'viaya', label: 'วิ.อาญา', full: '', exam: 'neti2' },
    // ล้มละลาย (พ.ร.บ.ล้มละลาย คดีล้มละลาย + ฟื้นฟูกิจการ — ขอบเขตสอบ วิ.แพ่ง ข้อ 8–9) — เนื้อหาเต็มไม่ย่อ · ตัวบท bankrupt + bkcourt
    { id: 'lomlalai', label: 'ล้มละลาย', full: '', exam: 'neti2' },
    // ภาษาอังกฤษสำหรับนักกฎหมาย (เนติ ขอบเขตข้อ 10 — แถว 9g11) — เนื้อหาเต็มไม่ย่อ · ไม่มีชุดตัวบท (ไม่อยู่ใน SUBJ_PACKS) · คู่คำศัพท์ในเอกสาร = course.cards
    { id: 'english', label: 'ภาษาอังกฤษกฎหมาย', full: '', exam: 'neti2' },
    // ว่าความ (เนติ ขอบเขตข้อ 9 — แถว 9g12): ไม่มีบทเรียน · ชุดวิชาใน R2 มีแต่ write = โจทย์ร่างเอกสารจากทุกวิชา จัดกลุ่มตาม 5 ประเภทร่าง (สร้างตอน build นอก repo)
    { id: 'wakwam', label: 'ว่าความ', full: '', exam: 'neti2' }
  ];
  function courseSubjectById(id) {
    for (var i = 0; i < COURSE_SUBJECTS.length; i++) { if (COURSE_SUBJECTS[i].id === id) return COURSE_SUBJECTS[i]; }
    return null;
  }

  /* ══════════════════ สรุปเนื้อหาบทเรียน (เนื้อหากฎหมายจริง — ทยอยเพิ่มทีละวิชา/ทีละบรรพ) ══════════════════
     markdown-lite แบบเดียวกับที่ classroom-business.html/classroom-engineering.html ใช้ (พอร์ตมาเป็น ES5
     เพราะไฟล์นี้เป็น vanilla JS ไม่ใช่ React) — esc() มีอยู่แล้วด้านบนของไฟล์ ใช้ escape ก่อนแปลง markdown
     เสมอกัน XSS จากเนื้อหาที่อาจมีเครื่องหมาย <, >, & ปนอยู่ */
  function mdInline(t) {
    return t
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/==([^=]+)==/g, '<mark>$1</mark>');
  }
  function mdToHtml(src) {
    var html = '', inUl = false, inOl = false;
    function closeLists() {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (inOl) { html += '</ol>'; inOl = false; }
    }
    esc(src || '').split('\n').forEach(function (raw) {
      var l = raw.replace(/\s+$/, '');
      if (/^###\s/.test(l)) { closeLists(); html += '<h4>' + mdInline(l.slice(4)) + '</h4>'; }
      else if (/^##\s/.test(l)) { closeLists(); html += '<h3>' + mdInline(l.slice(3)) + '</h3>'; }
      else if (/^#\s/.test(l)) { closeLists(); html += '<h2>' + mdInline(l.slice(2)) + '</h2>'; }
      else if (/^[-*]\s/.test(l)) {
        if (!inUl) { closeLists(); html += '<ul>'; inUl = true; }
        html += '<li>' + mdInline(l.slice(2)) + '</li>';
      }
      else if (/^\d+\.\s/.test(l)) {
        if (!inOl) { closeLists(); html += '<ol>'; inOl = true; }
        html += '<li>' + mdInline(l.replace(/^\d+\.\s/, '')) + '</li>';
      }
      else if (l === '') closeLists();
      // บรรทัดเส้นจุดล้วน (≥ 10 จุด) = เว้นให้เขียน — วาดเป็นเส้นว่าง (ไม่ล้นจอเหมือนจุดยาว)
      else if (/^[.…_\s]+$/.test(l) && (l.match(/[.…_]/g) || []).length >= 10) { closeLists(); html += '<div class="write-line" aria-hidden="true"></div>'; }
      else { closeLists(); html += '<p>' + mdInline(l) + '</p>'; }
    });
    closeLists();
    return html;
  }

  /* ── ช่องรูปประกอบ (บรรทัด @image ในเนื้อหา — ตรรกะอยู่ law-figure-calc.js) · ไม่มีรูปที่ผูก = ไม่แสดงอะไร
     (ยกเว้นปุ่มเลือกรูปเมื่ออัปโหลด/คลังใช้ได้) · การผูกเก็บใน tanot:law:figures (sync map, เก็บแค่ ref ของไฟล์ใน R2) */
  var FIG = window.LawFigureCalc, FIG_KEY = 'tanot:law:figures', IMG_KEY = 'tanot:images:items';
  function figCanPick() { return /\.pages\.dev$/.test(location.hostname) || !!(window.TANOT_FILES && window.TANOT_FILES.enabled); }
  function figMap() { var m = window.TanotData ? TanotData.read(FIG_KEY, {}) : {}; return m && typeof m === 'object' ? m : {}; }
  // ช่องรูป 1 ช่อง: ผูกแล้ว = รูป (+ ปุ่มเปลี่ยน/เอาออกเมื่อเลือกได้) · ยังไม่ผูก = ปุ่มเลือกรูปเมื่อเลือกได้ ไม่งั้นไม่แสดงอะไร
  function figSlotHtml(map, subjectId, key, caption) {
    var pick = figCanPick(), b = FIG.clean(map[FIG.mapKey(subjectId, key)]);
    var k = esc(key), cap = esc(caption);
    if (b) {
      return '<figure class="lfig"><img src="' + esc(FIG.fileUrl(b.id)) + '" alt="' + cap + '" loading="lazy">' +
        (cap ? '<figcaption>' + cap + '</figcaption>' : '') +
        (pick ? '<div class="lfig-act"><button type="button" class="btn sm ghost" data-figpick="' + k + '">' + esc(T('figChange')) + '</button>' +
          '<button type="button" class="btn sm ghost" data-figdel="' + k + '">' + esc(T('figRemove')) + '</button></div>' : '') + '</figure>';
    }
    return pick ? '<div class="lfig-slot"><button type="button" class="btn sm" data-figpick="' + k + '">' + icon('image') + ' ' + esc(T('figPick')) + (cap ? ' — ' + cap : '') + '</button></div>' : '';
  }
  /* ภาพประกอบบทเรียน (แถว 9g13): "@image img-…" + course.pics (ภาพจาก R2 ns law) · ไม่มีข้อมูลภาพ = ไม่แสดงอะไร (ไม่มีช่องว่าง/ปุ่มเลือกรูป)
     ภาพโหลดไม่ได้ (ไฟล์หาย) = ซ่อนทั้งภาพ (ตัวจัดการ error ด้านล่าง) · กดภาพ = ดูเต็มใน dialog · Export PDF ใช้ FIG.strip จึงไม่มีภาพ */
  function coursePic(subjectId, key) {
    var e = LESSON_CONTENT[subjectId];
    return e && e.pics && Object.prototype.hasOwnProperty.call(e.pics, key) ? e.pics[key] : null;
  }
  function picHtml(subjectId, key) {
    var pc = coursePic(subjectId, key);
    if (!pc) return '';
    var dim = pc.w && pc.h ? ' width="' + pc.w + '" height="' + pc.h + '"' : '';
    return '<figure class="lfig lpic"><button type="button" class="lpic-open" data-picview="' + esc(subjectId + '|' + key) + '" aria-label="' + esc(T('picView')) + '">' +
      '<img src="' + esc(FIG.fileUrl(pc.id)) + '" alt="' + esc(pc.alt) + '"' + dim + ' loading="lazy" decoding="async"></button>' +
      (pc.cap ? '<figcaption data-i18n-skip>' + esc(pc.cap) + '</figcaption>' : '') + '</figure>';
  }
  function picView(subjectId, key) {
    var pc = coursePic(subjectId, key);
    if (!pc) return;
    var dlg = document.createElement('dialog');
    dlg.className = 'dialog lpic-dlg';
    dlg.innerHTML = '<div class="dialog-body"><img src="' + esc(FIG.fileUrl(pc.id)) + '" alt="' + esc(pc.alt) + '">' +
      (pc.cap ? '<p class="mini" data-i18n-skip>' + esc(pc.cap) + '</p>' : '') + '</div>' +
      '<div class="dialog-foot"><button type="button" class="btn sm" data-x>' + esc(T('close')) + '</button></div>';
    document.body.appendChild(dlg);
    function close() { if (dlg.open) dlg.close(); dlg.remove(); }
    dlg.addEventListener('click', function (e) { if (e.target === dlg || (e.target.closest && e.target.closest('[data-x]'))) close(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.showModal();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-picview]');
    if (!b) return;
    var v = b.getAttribute('data-picview').split('|');
    picView(v[0], v[1]);
  });
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (img && img.tagName === 'IMG' && img.closest && img.closest('.lpic')) img.closest('.lpic').hidden = true;
  }, true);
  /* ตาราง/แผนภูมิของเนื้อหาวิชา (course.figs[key] = โครง { w, h, p: [[d, fill, stroke, sw]], r: [[x, y, size, bold, w, text]] } จาก PDF ผ่าน LawCalc.cleanCourse)
     วาดใหม่เป็น SVG ด้วยสี/ฟอนต์ของธีม (ไม่ใช่รูปจากเอกสาร) · ผู้ใช้ผูกรูปเองแล้วใช้รูปของผู้ใช้ · ไม่มีโครง = ข้อความในภาพเป็นข้อความธรรมดา
     ข้อความระหว่าง @image … @endimage อยู่ใน SVG แล้ว จึงไม่แสดงซ้ำ (เสียงอ่าน/ค้นหายังใช้จาก FIG.strip) */
  function courseFig(subjectId, key) {
    var e = LESSON_CONTENT[subjectId];
    return e && e.figs && Object.prototype.hasOwnProperty.call(e.figs, key) ? e.figs[key] : null;
  }
  var VEC_CLS = { s: 'f-s', a: 'f-a', k: 'f-k' }, VEC_LINE = { k: 's-k', l: 's-l' };
  function vecHtml(f, caption) {
    var svg = f.p.map(function (p) {
      var c = [VEC_CLS[p[1]] || '', VEC_LINE[p[2]] || ''].join(' ').trim();
      return '<path d="' + p[0] + '"' + (c ? ' class="' + c + '"' : '') + (p[2] ? ' stroke-width="' + Math.min(p[3], 1.5) + '"' : '') + '/>';
    }).join('') + f.r.map(function (r) {
      // ไม่บีบตัวอักษรด้วย textLength (สระ ำ/วรรณยุกต์แยกจากตัว) — vecFit ย่อขนาดเฉพาะช่วงที่ยาวเกินความกว้างในเอกสาร (data-w)
      return '<text x="' + r[0] + '" y="' + r[1] + '" font-size="' + Math.round(r[2] * 0.72 * 10) / 10 + '"' + (r[3] ? ' font-weight="700"' : '') +
        (r[4] > 4 ? ' data-w="' + r[4] + '"' : '') + '>' + esc(r[5]) + '</text>';
    }).join('');
    return '<figure class="lfig lvec"><div class="lvec-wrap"><svg viewBox="0 0 ' + f.w + ' ' + f.h + '" style="min-width:' + Math.min(Math.round(f.w * 0.82), 640) + 'px;max-width:' + Math.round(f.w * 1.3) + 'px"' +
      ' role="img" aria-label="' + esc(caption || T('figText')) + '">' + svg + '</svg></div></figure>';
  }
  function vecFit(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('.lvec text[data-w]'), function (t) {
      var w = +t.getAttribute('data-w'), len = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      if (!len) return; // ยังไม่แสดง (ซ่อนอยู่) — วัดใหม่ตอนแสดง
      t.removeAttribute('data-w');
      if (len > w * 1.04) t.setAttribute('font-size', Math.round(+t.getAttribute('font-size') * w / len * 100) / 100);
    });
  }
  // วาดตอนซ่อนอยู่ = วัดไม่ได้ → ResizeObserver วัดใหม่เมื่อภาพได้ขนาด (แสดงทีหลังโดยไม่มีโหนดใหม่)
  var vecRO = window.ResizeObserver ? new ResizeObserver(function (es) {
    es.forEach(function (e) {
      if (!e.contentRect.width) return;
      vecFit(e.target);
      if (!e.target.querySelector('text[data-w]')) vecRO.unobserve(e.target);
    });
  }) : null;
  if (window.MutationObserver) new MutationObserver(function (ms) {
    if (ms.some(function (m) { return Array.prototype.some.call(m.addedNodes, function (n) { return n.nodeType === 1 && (n.matches('.lvec, .lvec *') || n.querySelector('.lvec')); }); })) {
      requestAnimationFrame(function () {
        vecFit(document);
        if (vecRO) Array.prototype.forEach.call(document.querySelectorAll('.lvec'), function (f) { if (f.querySelector('text[data-w]')) vecRO.observe(f); });
      });
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  // fixes = คำที่แก้ (LCALC.fixesFor) แทนเฉพาะส่วนข้อความ ไม่แตะบรรทัดรูป
  function figuresHtml(subjectId, md, fixes) {
    var map = figMap();
    return FIG.split(md).map(function (seg) {
      if (seg.type === 'md') return mdToHtml(fixes && fixes.length ? LCALC.applyFixes(seg.text, fixes) : seg.text);
      var alt = seg.alt || '', vf = !FIG.clean(map[FIG.mapKey(subjectId, seg.key)]) && courseFig(subjectId, seg.key);
      if (vf) return vecHtml(vf, seg.caption);
      if (/^img-/.test(seg.key)) return picHtml(subjectId, seg.key);
      return figSlotHtml(map, subjectId, seg.key, seg.caption) + (alt ? mdToHtml(alt) : '');
    }).join('');
  }
  // ข้อความของหัวข้อหลังแก้คำ (tanot:law:fix) — ทุกที่ที่ใช้ข้อความโดยไม่วาดผ่าน figuresHtml (เสียงอ่าน · ค้น · การ์ด)
  function partMd(sid, p, fixes) {
    var t = FIG.strip(p.md);
    return fixes.length ? LCALC.applyFixes(t, LCALC.fixesFor(fixes, sid, p.title)) : t;
  }
  function figBind(subjectId, key, ref) {
    TanotData.update(FIG_KEY, function (m) {
      m = m && typeof m === 'object' ? m : {};
      if (ref) m[FIG.mapKey(subjectId, key)] = ref; else delete m[FIG.mapKey(subjectId, key)];
      return m;
    });
  }
  function figPicker(subjectId, key, done) {
    var dlg = document.createElement('dialog');
    dlg.className = 'dialog';
    var items = (TanotData.read(IMG_KEY, []) || []).filter(function (x) { return x && FIG.clean(x); })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }).slice(0, 60);
    dlg.innerHTML = '<div class="dialog-head"><h2>' + esc(T('figTitle')) + '</h2></div><div class="dialog-body">' +
      (items.length ? '<div class="lfig-grid">' + items.map(function (x, i) {
        return '<button type="button" class="lfig-th" data-i="' + i + '" aria-label="' + esc(x.name || x.prompt || '') + '"><img src="' + esc(FIG.fileUrl(x.id)) + '" alt="" loading="lazy"></button>';
      }).join('') + '</div>' : '<p class="mini">' + esc(T('figNone')) + '</p>') +
      '</div><div class="dialog-foot"><button type="button" class="btn sm" data-x>' + esc(T('cancel')) + '</button></div>';
    document.body.appendChild(dlg);
    function close() { if (dlg.open) dlg.close(); dlg.remove(); }
    dlg.addEventListener('click', function (e) {
      var th = e.target.closest && e.target.closest('.lfig-th');
      if (th) { figBind(subjectId, key, FIG.clean(items[+th.getAttribute('data-i')])); close(); done(); }
      else if (e.target === dlg || (e.target.closest && e.target.closest('[data-x]'))) close();
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.showModal();
  }

  /* เนื้อหาวิชา (สรุปบทเรียน/ข้อสอบตัวอย่าง/ฝึกเลขมาตรา) ไม่อยู่ใน repo แล้ว (ROADMAP แถว 9h — repo public, เนื้อหามาจากเอกสารเรียนที่มีลิขสิทธิ์)
     โหลดจาก R2 ns law ผ่าน law-content.js (TanotLawContent.course) ตอนเปิดวิชาใน COURSE_SUBJECTS → เติมลง 4 ตารางนี้ แล้ววาดใหม่ (ensureCourse) */
  var LESSON_CONTENT = {};
  var courseState = {}; // sid → 'loading' | 'ok' | 'off' | 'none' | 'error'
  function isCourse(subject) { return !!(subject && courseSubjectById(subject.id) === subject); }
  function ensureCourse(subject) {
    if (!isCourse(subject)) return;
    var sid = subject.id, st = courseState[sid];
    if (st === 'ok' || st === 'loading' || st === 'off' || st === 'none') return;
    if (!window.TanotLawContent || !TanotLawContent.enabled()) { courseState[sid] = 'off'; return; }
    courseState[sid] = 'loading';
    TanotLawContent.course(sid).then(function (c) {
      LESSON_CONTENT[sid] = { groups: c.lesson.groups, parts: c.lesson.parts, kind: c.kind, figs: c.figs || {}, cards: c.cards || [], scope: c.scope || null, pics: c.pics || {} };
      saveImp(sid);
      EXAM_QUESTIONS[sid] = c.exam;
      DRILL_QUESTIONS[sid] = c.drill;
      WRITE_TASKS[sid] = c.write || [];
      COURSE_TOPIC_LABEL[sid] = c.topics;
      courseState[sid] = 'ok';
    }, function (e) {
      courseState[sid] = e && (e.code === 'off' || e.code === 'none') ? e.code : 'error';
    }).then(function () {
      if (lr.want && lr.want.mode === 'course' && lr.want.sid === sid && currentSubjectFilter && currentSubjectFilter.id === sid) lrWantCourse();
      var cur = currentSubjectFilter;
      if (cur && cur.id === sid && $('viewNotes').style.display !== 'none') {
        renderLessonContent(cur);
        renderExamQuestions(cur);
        renderMockCard(cur);
        renderDrillCard(cur);
        renderWriteCard(cur);
        renderScope(cur);
      }
      if (cur && cur.id === sid) applySubjTab();
      if (route.view === 'home') renderHome();
      if ($('clRefSearch') && $('clRefSearch').value) renderRefSearchResults($('clRefSearch').value);
    });
  }
  // ข้อความสถานะแทนเนื้อหาระหว่างโหลด/โหลดไม่ได้ ('' = ไม่ใช่วิชาจาก R2 หรือโหลดแล้ว)
  function courseStatusHtml(subject) {
    var st = isCourse(subject) ? (courseState[subject.id] || 'loading') : '';
    if (!st || st === 'ok') return '';
    var key = { loading: 'lcLoading', off: 'lcOff', none: 'lcNone', error: 'lcError' }[st];
    return '<p class="mini" role="status">' + esc(T(key)) + '</p>' +
      (st === 'error' ? '<button type="button" class="btn sm" data-lcretry>' + esc(T('lcRetry')) + '</button>' : '');
  }
  // หน้าแรก: ลองโหลดใหม่ทีละวิชา หรือทุกวิชาที่ล้ม ('' )
  function retryHome(sid) {
    COURSE_SUBJECTS.forEach(function (s) {
      if (courseState[s.id] !== 'error' || (sid && s.id !== sid)) return;
      delete courseState[s.id];
      ensureCourse(s);
    });
    renderHome();
  }
  function retryCourse(e) {
    if (!e.target.closest || !e.target.closest('[data-lcretry]') || !currentSubjectFilter) return;
    delete courseState[currentSubjectFilter.id];
    ensureCourse(currentSubjectFilter);
    renderLessonContent(currentSubjectFilter);
    renderExamQuestions(currentSubjectFilter);
  }
  /* ── สารบัญ chip / จัดกลุ่มเป็น "ภาค" / ติ๊กว่าอ่านแล้ว + progress bar ──
     เก็บสถานะ "อ่านแล้ว" ต่อวิชาโดยใช้ชื่อหัวข้อ (title) เป็นคีย์ (คงที่แม้ลำดับ/ดัชนีจะเปลี่ยนภายหลัง) */
  var LESSON_READ_KEY = 'tanot:barprep:lessonread';
  function getLessonReadMap(subjectId) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem(LESSON_READ_KEY)) || {}; } catch (e) {}
    return all[subjectId] || {};
  }
  function setLessonRead(subjectId, partTitle, val) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem(LESSON_READ_KEY)) || {}; } catch (e) {}
    if (!all[subjectId]) all[subjectId] = {};
    if (val) { all[subjectId][partTitle] = 1; } else { delete all[subjectId][partTitle]; }
    try { localStorage.setItem(LESSON_READ_KEY, JSON.stringify(all)); } catch (e) {}
  }
  function lessonChipLabel(title) {
    var i = title.indexOf(':');
    return i > 0 ? title.slice(0, i).trim() : title;
  }
  /* ── ไฮไลต์/จดโน้ตส่วนตัวลงในเนื้อหาบทเรียนโดยตรง (แยกจากสมุดโน้ต+flashcard การ์ดใหญ่ด้านล่าง —
     อันนี้เป็นโน้ตสั้นๆ ผูกกับหัวข้อบทเรียนแต่ละหัวข้อโดยเฉพาะ ลดขั้นตอนเทียบกับต้องสลับไปเปิดการ์ดแยก) */
  var LESSON_NOTE_KEY = 'tanot:barprep:lessonnote';
  function getLessonNoteMap(subjectId) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem(LESSON_NOTE_KEY)) || {}; } catch (e) {}
    return all[subjectId] || {};
  }
  function setLessonNote(subjectId, partTitle, text) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem(LESSON_NOTE_KEY)) || {}; } catch (e) {}
    if (!all[subjectId]) all[subjectId] = {};
    if (text && text.trim()) { all[subjectId][partTitle] = text; } else { delete all[subjectId][partTitle]; }
    try { localStorage.setItem(LESSON_NOTE_KEY, JSON.stringify(all)); } catch (e) {}
  }
  // ขีดความคืบหน้า: ไม่เกิน 24 ขีด = หนึ่งขีดต่อข้อ · มากกว่านั้น = แถบเดียว (on = จริง/เท็จต่อข้อ)
  function ticksHtml(on) {
    var n = on.filter(Boolean).length;
    return '<span class="ticks" aria-hidden="true">' + (on.length > 24 ? '<i class="bar"><b style="width:' + (n / on.length * 100) + '%"></b></i>' : on.map(function (x) { return '<i' + (x ? ' class="on"' : '') + '></i>'; }).join('')) + '</span>';
  }
  function ticksTo(i, n) { for (var a = [], k = 0; k < n; k++) a.push(k <= i); return ticksHtml(a); }
  // แถวนำ: ป้ายเล็ก + ชื่อใหญ่ + ปุ่มเล่นกลม (ทั้งแถว = ปุ่มเดียว)
  function leadHtml(attr, label, title) {
    return '<button type="button" class="list-row lt-go" ' + attr + '><span class="grow"><small>' + esc(label) + '</small><b data-i18n-skip>' + esc(title) + '</b></span><span class="go">' + icon('play') + '</span></button>';
  }
  // การ์ดสรุปเนื้อหา: ความคืบหน้า + อ่านต่อ + สารบัญชื่อหัวข้อจริง (จัดกลุ่มตามภาค) → แตะ = เปิดโหมดอ่านเต็มจอ (crsOpen)
  function renderLessonContent(subject) {
    var card = $('clLessonCard'), body = $('clLessonBody');
    if (!card || !body) return;
    if ($('clExportPdfStatus')) liveStatus($('clExportPdfStatus'), null, '');
    if (!subject) { card.style.display = 'none'; return; }
    var entry = LESSON_CONTENT[subject.id], full = lsNewer(subject); // อ่านบทเรียนเต็มค้างไว้ใหม่กว่า = อ่านต่อที่นั่น
    var fullHtml = full ? leadHtml('data-lcont', T('lrContinue'), full.label || full.part) : '';
    card.style.display = '';
    if (!entry || !entry.parts || !entry.parts.length) {
      body.innerHTML = '<div class="card">' + (courseStatusHtml(subject) || '<p class="mini">' + esc(T('noLesson')) + '</p>') + (full ? fullHtml : '') + '</div>';
      return;
    }
    var parts = entry.parts, readMap = getLessonReadMap(subject.id), readCount = 0;
    parts.forEach(function (p) { if (readMap[p.title]) readCount++; });
    var last = crsLast(subject.id), firstUnread = -1;
    parts.forEach(function (p, i) { if (firstUnread < 0 && !readMap[p.title]) firstUnread = i; });
    var resume = last >= 0 && last < parts.length ? last : Math.max(0, firstUnread);
    var lead = full ? fullHtml : leadHtml('data-lopen="' + resume + '"', T(last >= 0 || readCount ? 'lrContinue' : 'lrStart'), parts[resume].title);
    var prog = '<div class="lt-prog" role="img" aria-label="' + esc(T('readProg', { r: readCount, n: parts.length, p: Math.round(readCount / parts.length * 100) })) + '">' +
      ticksHtml(parts.map(function (p) { return !!readMap[p.title]; })) + '</div>';
    var groups = entry.groups && entry.groups.length ? entry.groups : [{ label: '', count: parts.length }], at = 0;
    var tocHtml = groups.map(function (g) {
      var from = at, list = parts.slice(at, at + g.count), nums = LCALC.tocNums(list.map(function (p) { return p.title; }));
      at += g.count;
      return (g.label ? '<h2 class="lgroup-hd" data-i18n-skip>' + esc(g.label) + '</h2>' : '') +
        '<div class="list plain lt-list' + (nums ? ' num' : '') + '">' + list.map(function (p, k) {
          var i = from + k, read = readMap[p.title];
          // แผ่นเลขบอกสถานะ: ทึบ = อ่านค้าง · สีอ่อน = อ่านแล้ว · เทา = ยังไม่อ่าน
          return '<button type="button" class="list-row' + (i === last ? ' on' : '') + '" data-lopen="' + i + '"' + (i === last ? ' aria-current="true"' : '') + '>' + (nums ? '<span class="no' + (read ? ' done' : '') + '" data-i18n-skip>' + esc(nums[k].no) + '</span>' : '') +
            '<span class="lt-t" data-i18n-skip>' + esc(nums ? nums[k].t : p.title) + '</span>' + (nums ? (read ? '<span class="sr-only">' + esc(T('readDone')) + '</span>' : '') : lrTick(read)) + '</button>';
        }).join('') + '</div>';
    }).join('');
    body.innerHTML = '<div class="card lt-lead">' + lead + prog + '</div><div class="card lt-toc">' + tocHtml + '</div>';
    renderTtsBar();
  }

  // PDF ทั้งวิชา = เส้นทางพิมพ์เดียวกับหน้าอ่าน (lrPrintSecs) · เนื้อหายังไม่พร้อม = บอกสถานะ
  function exportSubjectPdf(subject) {
    var e = LESSON_CONTENT[subject.id], st = courseState[subject.id];
    if (e && e.parts && e.parts.length) { liveStatus($('clExportPdfStatus'), null, ''); lrPrintSecs(crsPdfSections(subject, e, -1), 'course', subject.id, subject.label); return; }
    liveStatus($('clExportPdfStatus'), function () { return T({ off: 'lcOff', none: 'lcNone', error: 'lcError' }[st] || 'lcLoading'); });
  }

  /* ══════════════════ 🔊 เสียงอ่าน (Text-to-Speech) — ฟังเนื้อหาบทเรียนได้ เหมาะเปิดฟังตอนออกกำลัง/เดินทาง
     ══════════════════
     ใช้ Web Speech API ของเบราว์เซอร์เอง (window.speechSynthesis — เล่นสดได้ทันที ไม่ต้องดาวน์โหลดโมเดล)
     ต่างจากการ์ด "สร้างไฟล์เสียง" ในหน้า text-to-speech.html ที่ใช้โมเดล MMS-TTS แบบกำหนดเอง (ต้องรอ
     สร้างไฟล์เสียงก่อนถึงจะฟังได้ ไม่เหมาะกับ "ฟังทันที") — เลือกทางนี้เพราะ (1) เล่นได้ทันทีไม่ต้องรอ
     เหมาะกับ "ฟังตอนออกกำลัง/เดินทาง" ตามที่ต้องการจริงๆ (2) หลีกเลี่ยงบั๊ก "หน้าเว็บรีเฟรชเอง" ที่สงสัยว่า
     เกี่ยวข้องกับเสียง "หญิง (โทนพอดแคสต์)" ของโมเดล MMS-TTS ไปได้เลยตั้งแต่ต้น เพราะเป็นคนละระบบเสียงกัน
     ไม่ได้เรียกใช้โมเดลนั้นแต่อย่างใด (บั๊กนั้นยังไม่ได้แก้ ถูกเลื่อนไว้ทำหลังสุดตามที่ขอไว้แต่ต้น) —
     ค่าเริ่มต้นเลือกเสียงภาษาไทยทั่วไปของเบราว์เซอร์/อุปกรณ์เอง (ไม่ใช่เสียงโทนพอดแคสต์ที่มีปัญหาอยู่แล้ว
     เพราะเป็นคนละชุดเสียงกันตั้งแต่แรก) ผู้ใช้เลือกเสียงอื่นที่มีในเครื่องได้เองจาก dropdown */
  var TTS_VOICE_KEY = 'tanot:barprep:ttsvoice', TTS_VOICE_EN_KEY = 'tanot:barprep:ttsvoiceen';
  var ttsVoicesCache = [];
  function loadTtsVoicesCache() {
    ttsVoicesCache = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    ['ldVoice', 'ldVoiceEn', 'lsVoice', 'lsVoiceEn'].forEach(function (id) { if ($(id)) fillVoiceSelect($(id)); });
  }
  function allVoices() { return ttsVoicesCache.length ? ttsVoicesCache : (window.speechSynthesis ? window.speechSynthesis.getVoices() : []); }
  /* เสียงให้เลือก = เสียงไทย + เสียงอังกฤษของเครื่อง (Edge มีหลายร้อยเสียงทุกภาษา — อังกฤษเอาเฉพาะ en-US/en-GB)
     อ่านสองภาษา: แต่ละท่อนแบ่งเป็นช่วงไทย/อังกฤษด้วย LawCalc.speechRuns แล้วเล่นต่อกันด้วยเสียงของภาษานั้น */
  function thaiVoices(voices) {
    var seen = {};
    return voices.filter(function (v) {
      if (!/^th/i.test(v.lang) || seen[v.name]) return false;
      seen[v.name] = 1; return true;
    });
  }
  function voiceLabel(v) {
    return v.name.replace(/^Microsoft\s+/i, '').replace(/\s+Online\s*\(Natural\)/i, '').replace(/\s+-\s+.*$/, '').trim() || v.name;
  }
  function enVoices(voices) {
    var seen = {}, en = voices.filter(function (v) { if (!/^en/i.test(v.lang) || seen[v.name]) return false; seen[v.name] = 1; return true; });
    var main = en.filter(function (v) { return /^en[-_](US|GB)/i.test(v.lang); });
    var list = main.length ? main : en, good = function (v) { return /natural|enhanced|premium|google/i.test(v.name) ? 0 : 1; };
    return list.slice().sort(function (a, b) { return good(a) - good(b) || (/^en[-_]US/i.test(b.lang) ? 1 : 0) - (/^en[-_]US/i.test(a.lang) ? 1 : 0); });
  }
  function englishVoice(voices) {
    var pref = ''; try { pref = localStorage.getItem(TTS_VOICE_EN_KEY) || ''; } catch (e) {}
    var list = enVoices(voices);
    return list.filter(function (v) { return v.name === pref; })[0] || list[0] || null;
  }
  // เติมตัวเลือกเสียง (data-vlang="en" = เสียงอังกฤษ) · มีไม่ถึง 2 เสียง = ซ่อน (ไม่มีอะไรให้เลือก) · คืนจำนวนเสียง
  function fillVoiceSelect(sel) {
    var all = allVoices(), en = sel.getAttribute('data-vlang') === 'en';
    var vs = en ? enVoices(all) : thaiVoices(all), cur = en ? englishVoice(all) : ttsSelectedVoice(all);
    sel.innerHTML = vs.map(function (v) { return '<option value="' + esc(v.name) + '">' + esc(voiceLabel(v)) + '</option>'; }).join('');
    if (cur) sel.value = cur.name;
    sel.hidden = vs.length < 2;
    return vs.length;
  }
  if (window.speechSynthesis) {
    loadTtsVoicesCache();
    window.speechSynthesis.onvoiceschanged = loadTtsVoicesCache;
  }
  function getPreferredTtsVoiceName() {
    try { return localStorage.getItem(TTS_VOICE_KEY) || ''; } catch (e) { return ''; }
  }
  function setPreferredTtsVoiceName(name) {
    try { localStorage.setItem(TTS_VOICE_KEY, name); } catch (e) {}
  }
  function setPreferredEnVoiceName(name) {
    try { localStorage.setItem(TTS_VOICE_EN_KEY, name); } catch (e) {}
  }
  function pickDefaultThaiVoice(voices) {
    var thaiVoices = voices.filter(function (v) { return /^th/i.test(v.lang); });
    if (!thaiVoices.length) return null;
    var normal = thaiVoices.filter(function (v) { return !/podcast|พอดแคสต์/i.test(v.name); });
    return normal[0] || thaiVoices[0];
  }
  function ttsSelectedVoice(voices) {
    var preferred = getPreferredTtsVoiceName();
    if (preferred) {
      var found = voices.filter(function (v) { return v.name === preferred; })[0];
      if (found && /^th/i.test(found.lang)) return found;
    }
    return pickDefaultThaiVoice(voices);
  }
  /* แปลง markdown-lite ของเว็บนี้ให้เหลือแต่ข้อความอ่านลื่นๆ (ตัดตัวเน้น, หัวข้อ, โค้ด, บูลเลต, เลขข้อออก) */
  function mdToSpeechText(md) {
    return md
      .replace(/`([^`]+)`/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/^[-•]\s+/gm, '')
      .replace(/^\d+\.\s+/gm, '')
      .replace(/[—–]/g, ', ')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }
  /* ตัดข้อความยาวเป็นท่อนสั้นๆ (ไม่เกิน ~220 ตัวอักษร/ท่อน) แล้วเล่นต่อกันเป็นทอดๆ แทนการส่งข้อความ
     ยาวเดียวเข้า SpeechSynthesisUtterance ท่อนเดียว — กันบั๊กที่รู้จักกันดีของ Chrome ที่ utterance ยาวๆ
     มักเงียบ/ค้างกลางคันหลังเล่นไปสักพัก (ไม่ใช้ lookbehind regex เพื่อให้ยังทำงานได้บน iOS Safari รุ่นเก่า) */
  function splitToSpeechChunks(text) {
    var lines = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var chunks = [];
    lines.forEach(function (line) {
      if (line.length <= 220) { chunks.push(line); return; }
      var buf = '';
      for (var i = 0; i < line.length; i++) {
        buf += line[i];
        var atPunct = /[,.!?ๆฯ]/.test(line[i]) && (i === line.length - 1 || line[i + 1] === ' ');
        if ((atPunct && buf.length > 40) || buf.length >= 220) { chunks.push(buf.trim()); buf = ''; }
      }
      if (buf.trim()) chunks.push(buf.trim());
    });
    return chunks;
  }
  var ttsState = null; // { rate, chunks, chunkIdx, paused, label, playlist:{parts,idxs,cur}|null }
  var ttsGen = 0;
  function renderTtsBar() {
    ['clTts', 'clStTts', 'ldTts', 'lsTts'].forEach(function (p) { // แถบของบทเรียน + แถบของแท็บตัวบท (เห็นทีละมุมมอง)
      var controls = $(p + 'Controls');
      if (!controls) return; // อาจสลับหน้าไปแล้ว ไม่มีแถบให้อัปเดต
      if (!ttsState) { controls.style.display = 'none'; return; }
      controls.style.display = '';
      var nowEl = $(p + 'Now'); if (nowEl) nowEl.innerHTML = esc(T('reading')) + '<span data-i18n-skip>' + esc(ttsState.label) + '</span>';
      var pauseBtn = $(p + 'PauseBtn'); if (pauseBtn) pauseBtn.innerHTML = ttsState.paused ? icon('play') + ' ' + esc(T('resume')) : icon('pause') + ' ' + esc(T('pause'));
      var prevBtn = $(p + 'Prev'), nextBtn = $(p + 'Next'), stopBtn = $(p + 'StopBtn');
      if (prevBtn) { prevBtn.innerHTML = icon('chevron-left') + ' ' + esc(T('prev')); prevBtn.style.display = ttsState.playlist ? '' : 'none'; }
      if (nextBtn) { nextBtn.innerHTML = esc(T('next')) + ' ' + icon('chevron-right'); nextBtn.style.display = ttsState.playlist ? '' : 'none'; }
      if (stopBtn) stopBtn.innerHTML = icon('square') + ' ' + esc(T('stop'));
    });
  }
  function stopTts() {
    ttsGen++;
    if (ttsState && ttsState.onPart) ttsState.onPart(-1);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    ttsState = null;
    renderTtsBar();
  }
  function playCurrentChunk() {
    if (!ttsState || !window.speechSynthesis) return;
    var myGen = ttsGen;
    var text = ttsState.chunks[ttsState.chunkIdx];
    var voices = allVoices(), thV = ttsSelectedVoice(voices), enV = englishVoice(voices);
    // ช่วงไทยอ่านด้วยเสียงไทย ช่วงอังกฤษอ่านด้วยเสียงอังกฤษ (ไม่มีเสียงอังกฤษ = เสียงไทยอ่านทั้งท่อนแบบเดิม)
    var runs = enV ? LCALC.speechRuns(text) : [];
    if (!runs.length) runs = [{ lang: 'th', text: text }];
    runs.forEach(function (r, i) {
      var u = new SpeechSynthesisUtterance(r.text), v = r.lang === 'en' ? enV : thV;
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = r.lang === 'en' ? 'en-US' : 'th-TH'; }
      u.rate = ttsState.rate || 1;
      if (i === runs.length - 1) {
        u.onend = function () { if (myGen !== ttsGen) return; ttsAdvance(); };
        u.onerror = function (e) {
          if (myGen !== ttsGen) return;
          if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
          ttsAdvance();
        };
      }
      window.speechSynthesis.speak(u);
    });
    renderTtsBar();
  }
  function loadPlaylistPart() {
    var pl = ttsState.playlist;
    var p = pl.parts[pl.idxs[pl.cur]];
    ttsState.chunks = splitToSpeechChunks(mdToSpeechText(pl.sid ? partMd(pl.sid, p, readFixes()) : FIG.strip(p.md)));
    ttsState.chunkIdx = 0;
    ttsState.label = lessonChipLabel(p.title) + ' (' + (pl.cur + 1) + '/' + pl.idxs.length + ')';
    if (ttsState.onPart) ttsState.onPart(pl.idxs[pl.cur]);
  }
  function ttsAdvance() {
    if (!ttsState) return;
    ttsState.chunkIdx++;
    if (ttsState.chunkIdx >= ttsState.chunks.length) {
      if (ttsState.playlist && ttsState.playlist.cur < ttsState.playlist.idxs.length - 1) {
        ttsState.playlist.cur++;
        loadPlaylistPart();
        playCurrentChunk();
      } else {
        stopTts();
      }
      return;
    }
    playCurrentChunk();
  }
  function ttsSkip(delta) {
    if (!ttsState || !ttsState.playlist) return;
    var pl = ttsState.playlist;
    var newCur = pl.cur + delta;
    if (newCur < 0 || newCur >= pl.idxs.length) return;
    ttsGen++;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    pl.cur = newCur;
    loadPlaylistPart();
    playCurrentChunk();
  }
  function toggleTtsPause() {
    if (!window.speechSynthesis || !ttsState) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause(); ttsState.paused = true;
    } else if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume(); ttsState.paused = false;
    }
    renderTtsBar();
  }
  // เบราว์เซอร์ไม่มีเสียงไทย (เช่น Chrome บน Windows) = บอกตอนกดฟัง ไม่ปล่อยให้เงียบ/อ่านไทยด้วยเสียงอังกฤษเงียบๆ
  function warnNoThaiVoice() {
    var vs = allVoices();
    if (vs.length && !ttsSelectedVoice(vs) && window.tanotToast) window.tanotToast(T('noThaiVoiceTip'), 'err');
  }
  function speakPlaylist(parts, startIdx, rate, onPart, sid) { // sid = วิชาของบทสรุป (ใช้คำที่แก้ไว้)
    if (!window.speechSynthesis) return;
    stopTts();
    warnNoThaiVoice();
    var idxs = [];
    for (var i = (startIdx || 0); i < parts.length; i++) idxs.push(i);
    if (!idxs.length) return;
    ttsState = { rate: rate || 1, chunks: [], chunkIdx: 0, paused: false, label: '', playlist: { parts: parts, idxs: idxs, cur: 0, sid: sid || '' }, onPart: onPart || null };
    loadPlaylistPart();
    playCurrentChunk();
  }
  function speakRaw(label, text, rate) {
    if (!window.speechSynthesis) return;
    stopTts();
    if (/[฀-๿]/.test(text)) warnNoThaiVoice();
    ttsState = { rate: rate || 1, chunks: splitToSpeechChunks(mdToSpeechText(text)), chunkIdx: 0, paused: false, label: label, playlist: null };
    playCurrentChunk();
  }

  var COURSE_TOPIC_LABEL = {}; // วิชา → { เลขหัวข้อ → ชื่อ } (จากชุดวิชาใน R2: topics)
  var EXAM_QUESTIONS = {};
  function examTopicLabel(sid, t) {
    return (COURSE_TOPIC_LABEL[sid] || {})[t] || (T('topicN') + t);
  }
  function renderExamQuestions(subject) {
    var card = $('clExamCard'), body = $('clExamBody');
    if (!card || !body) return;
    if (!subject) { card.style.display = 'none'; return; }
    var list = EXAM_QUESTIONS[subject.id];
    card.style.display = '';
    // วิชาที่มีแต่โจทย์เขียน (ไม่มีข้อสอบตัวอย่าง) ไม่แสดงการ์ดว่างเหนือการ์ดสอบเขียน
    if ((!list || !list.length) && courseState[subject.id] === 'ok' && (WRITE_TASKS[subject.id] || []).length) { card.style.display = 'none'; return; }
    if (!list || !list.length) {
      body.innerHTML = courseStatusHtml(subject) || '<p class="mini">' + esc(T('noSample')) + '</p>';
      return;
    }
    if (exAt[subject.id] == null && isPlainObj(lawUi().exat)) exAt[subject.id] = lawUi().exat[subject.id];
    var at = Math.max(0, Math.min(list.length - 1, exAt[subject.id] | 0)), it = list[at];
    body.innerHTML = '<div class="fx-q"><div class="fx-hd"><span class="no">' + (at + 1) + '</span>' + (it.topic ? '<span class="sub" data-i18n-skip>' + esc(examTopicLabel(subject.id, it.topic)) + '</span>' : '') +
      (window.speechSynthesis ? '<button type="button" class="btn ghost icon tts-playbtn" data-ttsexam="' + at + '" aria-label="' + esc(T('listenQ')) + '">' + icon('headphones') + '</button>' : '') + '</div>' +
      '<div class="prose" data-i18n-skip>' + mdToHtml(it.q) + '</div>' +
      '<div class="prose fx-a" id="exqAns" data-i18n-skip hidden>' + mdToHtml(it.a) + '</div></div>' +
      '<div class="fx-bot">' + ticksTo(at, list.length) + '<div class="fx-row">' + fxStep('data-exstep="-1"', 'mxPrev', 'chevron-left', !at) +
      '<button type="button" class="btn primary" id="exqShow" aria-expanded="false" aria-controls="exqAns">' + esc(T('seeAnswer')) + '</button>' + fxStep('data-exstep="1"', 'mockNext', 'chevron-right', at === list.length - 1) + '</div></div>';
    exFindFill(subject, list);
  }
  var exAt = {}; // sid → ข้อที่เปิดอยู่ (จำต่อเครื่องใน tanot:law:ui.exat)
  function fxStep(attr, key, ic, off) { return '<button type="button" class="btn icon" ' + attr + ' aria-label="' + esc(T(key)) + '"' + (off ? ' disabled' : '') + '>' + icon(ic) + '</button>'; }
  function exStep(i) {
    var s = currentSubjectFilter; if (!s) return;
    stopTts();
    exAt[s.id] = i; saveLawUi({ exat: exAt });
    renderExamQuestions(s);
    $('viewNotes').scrollTop = 0;
  }
  // กล่องค้นข้อสอบ: คำ/เลขมาตรา (โจทย์ + แนวคำตอบ) + หัวข้อ → แตะ = ไปข้อนั้น
  function exFindFill(subject, list) {
    var topics = [];
    list.forEach(function (it) { if (it.topic && topics.indexOf(it.topic) < 0) topics.push(it.topic); });
    topics.sort(function (a, b) { return a - b; });
    var sel = $('exqTopicFilter'), was = $('exqList').getAttribute('data-sid') === subject.id ? sel.value : '';
    $('exqList').setAttribute('data-sid', subject.id);
    sel.hidden = !topics.length;
    sel.innerHTML = '<option value="">' + esc(T('allTopics')) + '</option>' + topics.map(function (t) { return '<option value="' + esc(t) + '" data-i18n-skip>' + esc(examTopicLabel(subject.id, t)) + '</option>'; }).join('');
    sel.value = was;
    var row = function (i) { return '<button type="button" class="list-row examq" id="exq-' + i + '" data-exq="' + i + '"><span class="no">' + (i + 1) + '</span><span class="lsum-txt" data-i18n-skip>' + esc(cutText(list[i].q, 60)) + '</span></button>'; };
    var idx = list.map(function (it, i) { return i; });
    $('exqList').innerHTML = topics.length ? topics.map(function (t) {
      return '<h3 class="exgroup-hd" data-i18n-skip data-exgrp="' + esc(t) + '">' + esc(examTopicLabel(subject.id, t)) + '</h3>' + idx.filter(function (i) { return list[i].topic === t; }).map(row).join('');
    }).join('') + idx.filter(function (i) { return !list[i].topic; }).map(row).join('') : idx.map(row).join('');
    exFindRun();
  }
  function exFindRun() {
    var s = currentSubjectFilter, list = s && EXAM_QUESTIONS[s.id] || [], q = $('exqSearch').value.trim().toLowerCase(), t = $('exqTopicFilter').value, seen = {}, any = false;
    list.forEach(function (it, i) {
      var el = $('exq-' + i), show = (!q || (it.q + ' ' + it.a).toLowerCase().indexOf(q) >= 0) && (!t || String(it.topic) === t);
      if (!el) return;
      el.hidden = !show;
      if (show) { any = true; seen[it.topic] = 1; }
    });
    Array.prototype.forEach.call($('exqList').querySelectorAll('[data-exgrp]'), function (hd) { hd.hidden = !seen[hd.getAttribute('data-exgrp')]; });
    $('exqEmpty').hidden = any;
  }
  function bindExam() {
    $('clExamBody').addEventListener('click', function (e) {
      var b = e.target.closest('button'), s = currentSubjectFilter; if (!b || !s) return;
      if (b.hasAttribute('data-exstep')) exStep((exAt[s.id] | 0) + +b.getAttribute('data-exstep'));
      else if (b.hasAttribute('data-ttsexam')) {
        if (ttsState) { stopTts(); return; } // แตะซ้ำ = หยุดฟัง
        var i = +b.getAttribute('data-ttsexam');
        speakRaw(T('examLabel', { n: i + 1 }), EXAM_QUESTIONS[s.id][i].q, 1);
      } else if (b.id === 'exqShow') {
        var a = $('exqAns'), open = a.hidden;
        a.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.textContent = T(open ? 'hideAnswer' : 'seeAnswer');
        if (open) a.scrollIntoView({ block: 'nearest' });
      }
    });
    $('exqSearch').addEventListener('input', exFindRun);
    $('exqTopicFilter').addEventListener('change', exFindRun);
    $('exqList').addEventListener('click', function (e) { var b = e.target.closest('[data-exq]'); if (b) { $('clExFind').close(); exStep(+b.getAttribute('data-exq')); } });
  }

  /* ══════════════════ ข้อสอบจำลอง (Mock Exam) — สุ่มจากธนาคาร EXAM_QUESTIONS ของวิชาที่เลือก จับเวลาเอง ══════════════════
     ต่างจากการ์ด "ข้อสอบตัวอย่าง" ด้านบนตรงที่ไม่เปิดเฉลยทีละข้อระหว่างทำ — ต้องทำให้ครบชุดก่อนถึงจะเห็น
     แนวคำตอบทั้งหมดพร้อมเวลารวมที่ใช้ จำลองบรรยากาศห้องสอบจริงได้ใกล้เคียงกว่า */
  function shuffleIndexes(n) {
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    for (var i2 = a.length - 1; i2 > 0; i2--) {
      var j = Math.floor(Math.random() * (i2 + 1));
      var tmp = a[i2]; a[i2] = a[j]; a[j] = tmp;
    }
    return a;
  }
  /* ข้อสอบจับเวลาเต็มชุด — ตรรกะใน law-exam-calc.js · แต่ละครั้ง = แถวใน tanot:law:mock (เขียนด้วย TanotData.update เฉพาะแถวนั้น) · คำตอบ = tanot:law:mockans
     วิชาหนึ่งทำค้างได้ทีละชุด · ครั้งที่ส่งแล้วเปิดดูย้อนหลังได้ */
  var LX = window.LawExam, MOCK_KEY = 'tanot:law:mock', MOCK_ANS = 'tanot:law:mockans';
  var mock = { view: '', sig: '', ticker: null, saveT: null, pend: null, tried: 0, syncing: false }; // view = id ครั้งที่เปิดดูผล · pend = {id, key, text} รอบันทึก
  function mockRows() { return LX.cleanAll(TanotData.read(MOCK_KEY, []), TanotData.read(MOCK_ANS, {})).map(function (a) {
    a.ink = {};
    a.q.forEach(function (k) { if (hasInk('m|' + a.id + '|' + k)) a.ink[k] = true; });
    return a;
  }); }
  function mockById(id) { return mockRows().filter(function (a) { return a.id === id; })[0] || null; }
  function mockActive(sid) { return mockRows().filter(function (a) { return a.sid === sid && a.doneAt == null; })[0] || null; }
  // fn(แถวสดที่ clean แล้ว) → แถวใหม่ | null = ลบแถว (แถวอื่นไม่แตะ)
  function mockPatch(id, fn) {
    TanotData.update(MOCK_KEY, function (list) {
      return (Array.isArray(list) ? list : []).map(function (r) {
        if (!r || r.id !== id) return r;
        var c = LX.clean(r), n = c && fn(c);
        return n === null && c ? null : c ? LX.row(Object.assign({}, r, n)) : r; // ฟิลด์ที่รุ่นนี้ไม่รู้จักอยู่ครบ
      }).filter(function (r) { return r !== null; });
    });
  }
  function mockFlush() {
    clearTimeout(mock.saveT); mock.saveT = null;
    var p = mock.pend; mock.pend = null;
    if (!p || !mockById(p.id)) return; // ชุดถูกลบไปแล้วจากอีกแท็บ/เครื่อง
    TanotData.update(MOCK_ANS, function (m) {
      m = isPlainObj(m) ? m : {};
      if (p.text) m[LX.ansKey(p.id, p.key)] = p.text; else delete m[LX.ansKey(p.id, p.key)];
      return m;
    });
  }
  function mockDrop(id) {
    mock.pend = null;
    penDrop('m|' + id);
    mockPatch(id, function () { return null; });
    TanotData.update(MOCK_ANS, function (m) {
      m = isPlainObj(m) ? m : {};
      Object.keys(m).forEach(function (k) { if (k.indexOf(id + '|') === 0) delete m[k]; });
      return m;
    });
    fbDrop('m|' + id + '|');
  }
  function mockFinish(id) {
    mockFlush(); penFlush();
    var was = mockById(id);
    if (!was || was.doneAt != null) return;
    mockPatch(id, function (a) { return LX.finish(a, Date.now()); });
    logActivity('mockexam');
    fbPaint(); // ปุ่มขอความเห็นในการ์ดสอบเขียนกลับมากดได้
  }
  // เครื่องนี้ยังไม่ได้ซิงก์ตั้งแต่เวลาหมด = อีกเครื่องอาจหยุดพัก/ทำต่ออยู่ → ซิงก์ก่อน (ไม่เกิน 8 วิ) แล้ววาดใหม่ · ออฟไลน์/ซิงก์ไม่ได้ = ปิดรอบตามเครื่องนี้
  function mockNeedSync(a) {
    if (!TanotData.enabled || !navigator.onLine || TanotData.status().lastSyncAt >= LX.endsAt(a) || mock.tried >= LX.endsAt(a)) return false;
    if (mock.syncing) return true;
    mock.syncing = true;
    var over = false, done = function () {
      if (over) return;
      over = true; mock.syncing = false; mock.tried = Date.now();
      if (route.view === 'home') renderHome(); else if (route.view === 'notes') renderMockCard(currentSubjectFilter);
    };
    TanotData.syncNow().then(done, done);
    setTimeout(done, 8000);
    return true;
  }
  // ชุดที่หมดเวลา (เปิดอยู่ ระหว่างปิดหน้า หรืออยู่หน้าอื่น) = ปิดรอบ คำตอบอยู่ครบ
  function mockSettle() {
    if (!pen.ready) return; // รอรู้ว่าข้อไหนเขียนด้วยปากกา (bindPen วาดใหม่ให้)
    mockRows().forEach(function (a) {
      if (!LX.expired(a, Date.now()) || mockNeedSync(a)) return;
      mock.view = a.id; // เปิดแท็บข้อสอบของวิชา = เห็นผลของชุดนี้เลย
      mockFinish(a.id);
      a = mockById(a.id);
      if (a && window.tanotToast) tanotToast(a.title + ': ' + T('mxTimeout', { a: a.q.length - LX.unanswered(a), n: a.q.length }));
    });
  }
  function mockExamKey(item) { return 'e|' + LCALC.hash53(item.q); }
  // คีย์โจทย์ → {facts?, q, a, points?} จากเนื้อหาวิชาที่โหลดอยู่ (ไม่มีแล้ว = null)
  function mockItem(sid, key) {
    var p = key.split('|');
    if (p[0] === 'e') return (EXAM_QUESTIONS[sid] || []).filter(function (x) { return mockExamKey(x) === key; })[0] || null;
    var w = (WRITE_TASKS[sid] || []).filter(function (x) { return x.id === p[1]; })[0], t = w && w.tasks[+p[2]];
    return t ? { facts: w.title + '\n\n' + w.facts, q: t.title, a: t.answer, points: t.points } : null;
  }
  // ชุดที่เลือกได้: ข้อสอบ · สอบเขียนทั้งกลุ่ม (กลุ่มที่มี ≥ 2 โจทย์) · สอบเขียนทีละโจทย์ (ทุกข้อในโจทย์)
  function mockSets(sid) {
    var ex = EXAM_QUESTIONS[sid] || [], ws = WRITE_TASKS[sid] || [], out = [], groups = {};
    var keys = function (w) { return w.tasks.map(function (t, i) { return 'w|' + w.id + '|' + i; }); };
    if (ex.length) out.push({ v: 'e', label: T('mxExam', { n: ex.length }), title: T('sampleExam'), q: ex.map(mockExamKey).filter(function (k, i, a) { return a.indexOf(k) === i; }) });
    ws.forEach(function (w) { (groups[w.group || ''] = groups[w.group || ''] || []).push(w); });
    Object.keys(groups).forEach(function (g) {
      if (!g || groups[g].length < 2) return;
      var q = groups[g].reduce(function (a, w) { return a.concat(keys(w)); }, []);
      out.push({ v: 'g|' + g, label: T('mxAllOf', { g: g, n: q.length }), title: g, q: q });
    });
    ws.forEach(function (w) { out.push({ v: 'w|' + w.id, label: w.title, title: w.title, q: keys(w) }); });
    return out;
  }
  function mockSetupSync() {
    var v = $('clMockSel').value, m = lawUi().mockMin || {}, exam = v === 'e';
    $('clMockCountF').hidden = !exam;
    $('clMockMin').value = LX.minutes(exam ? m.e : m.w, exam ? 240 : 60);
  }
  function mockStop() { clearInterval(mock.ticker); mock.ticker = null; }
  function mockTick() {
    var a = mock.run, el = $('clMockTimer');
    if (!a || !el) { mockStop(); return; }
    var now = Date.now(), l = LX.left(a, now);
    if (l <= 0) { renderMockCard(currentSubjectFilter); return; } // mockSettle ปิดรอบ
    el.textContent = LX.clock(l, true);
    el.classList.toggle('warn', l <= 10 * 60000 && l <= a.limit / 4);
  }
  function mockSig(a) { return a ? [a.id, a.idx, a.used, a.runAt, a.doneAt].join('/') : ''; }
  function renderMockCard(subject) {
    var card = $('clMockCard');
    mockFlush(); penFlush(); mockStop(); mock.run = null;
    $('viewNotes').removeAttribute('data-mock');
    if ($('clMockMenu').open) $('clMockMenu').close();
    if (!subject) { card.style.display = 'none'; return; }
    mockSettle();
    var sid = subject.id, a = mockActive(sid), done = mockRows().filter(function (r) { return r.sid === sid && r.doneAt != null; });
    var view = !a && done.filter(function (r) { return r.id === mock.view; })[0], sets = mockSets(sid);
    mock.sig = mockSig(a);
    card.style.display = a || sets.length || done.length ? '' : 'none';
    $('clMockSetup').hidden = !!a || !!view || !sets.length;
    $('clMockArea').innerHTML = a ? mockRunHtml(a) : view ? mockResultHtml(view) : '';
    penMount($('clMockArea'));
    $('clMockHist').innerHTML = a || view || !done.length ? '' : mockHistHtml(done);
    exSync();
    if (a) {
      $('viewNotes').setAttribute('data-mock', '1');
      if (a.runAt != null && !LX.expired(a, Date.now())) { mock.run = a; mockTick(); if (mock.run) mock.ticker = setInterval(mockTick, 1000); }
      return;
    }
    var was = $('clMockSel').value;
    $('clMockSel').innerHTML = sets.map(function (s) { return '<option value="' + esc(s.v) + '"' + (s.v === was ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('');
    if (sets.length) { $('clMockCount').max = sets[0].q.length; mockSetupSync(); }
  }
  function mockQHtml(sid, key) {
    var it = mockItem(sid, key);
    if (!it) return '<p class="mini">' + esc(T(courseState[sid] === 'ok' ? 'mxGone' : 'lcLoading')) + '</p>';
    return it.facts != null
      ? '<div class="wr-facts" data-i18n-skip>' + esc(it.facts) + '</div><h3><span data-i18n-skip>' + esc(it.q) + '</span>' + (it.points ? ' <span class="badge">' + esc(T('writePts', { n: it.points })) + '</span>' : '') + '</h3>'
      : '<div class="mock-q" data-i18n-skip>' + mdToHtml(it.q) + '</div>';
  }
  function mockRunHtml(a) {
    var btn = function (act, key, cls, id) { return '<button class="btn' + (cls || '') + '" type="button" data-mx="' + act + '"' + (id ? ' id="' + id + '"' : '') + '>' + esc(T(key)) + '</button>'; };
    if (a.runAt == null) {
      return '<p role="status">' + esc(T('mxPaused', { t: LX.clock(LX.left(a, Date.now()), true) })) + '</p><div class="mock-act">' +
        btn('resume', 'mxGo', ' primary', 'clMockResume') + btn('drop', 'cancel', ' ghost', 'clMockDrop') + '</div>';
    }
    if (LX.expired(a, Date.now())) return '<p role="status">' + esc(T('mxClosing')) + '</p>'; // รอซิงก์ (mockNeedSync)
    var last = a.idx === a.q.length - 1, key = a.q[a.idx];
    return '<div class="mock-top"><div class="fx-top"><button type="button" class="btn ghost icon" data-fxback aria-label="' + esc(T('lrBack')) + '">' + icon('x') + '</button>' +
      '<span class="mock-timer" id="clMockTimer" role="timer"></span><button type="button" class="btn ghost icon" id="clMockMore" aria-haspopup="dialog" aria-label="' + esc(T('more')) + '">' + icon('ellipsis') + '</button></div>' + ansBarHtml() + '</div>' +
      '<div class="fx-q"><div class="fx-hd"><span class="no">' + (a.idx + 1) + '</span><span class="sr-only mock-progress">' + esc(T('mockQ', { i: a.idx + 1, n: a.q.length })) + '</span></div>' + mockQHtml(a.sid, key) +
      ansBoxHtml('m|' + a.id + '|' + key, a.ans[key] || '', '<textarea class="textarea mock-ans" id="clMockAns" data-id="' + esc(a.id) + '" data-key="' + esc(key) + '" aria-label="' + esc(T('mxAns')) + '" placeholder="' + esc(T('mxAns')) + '" data-i18n-skip>' + esc(a.ans[key] || '') + '</textarea>') + '</div>' +
      '<div class="fx-bot">' + ticksTo(a.idx, a.q.length) + '<div class="fx-row">' + (a.idx ? fxStep('data-mx="prev" id="clMockPrev"', 'mxPrev', 'chevron-left') : '') +
      (last ? btn('submit', 'mxSubmit', ' primary', 'clMockDone') : btn('next', 'mockNext', ' primary', 'clMockNext')) + '</div></div>';
  }
  function mockResultHtml(a) {
    var n = a.q.length, v = { a: n - LX.unanswered(a), n: n, t: LX.clock(a.used) };
    return '<div class="callout ' + (a.end === 'timeout' ? 'warn' : 'ok') + '" role="status">' + esc(T(a.end === 'timeout' ? 'mxTimeout' : 'mxDone', v)) + '</div>' +
      a.q.map(function (key, i) {
        var it = mockItem(a.sid, key), q = it ? it.q : '';
        return '<details class="lesson disclosure"><summary><span class="grow">' + esc(T('qNo', { n: i + 1 })) + '<span data-i18n-skip>' + esc(cutText(q, 60)) + '</span></span></summary>' +
          '<div class="disclosure-body">' + mockQHtml(a.sid, key) + '<div class="sub-head">' + esc(T('mxMine')) + '</div>' +
          (a.ans[key] ? '<div class="mock-my" data-i18n-skip>' + esc(a.ans[key]) + '</div>' : '') + (a.ink[key] ? inkHtml('m|' + a.id + '|' + key, true) : a.ans[key] ? '' : '<p class="mini">' + esc(T('mxNoAns')) + '</p>') +
          (!it ? '' : fbOn() ? fbBox('m|' + a.id + '|' + key) : fbKeyHtml(it, 'seeAnswer')) +
          '</div></details>';
      }).join('') + '<div class="mock-act"><button class="btn" type="button" data-mx="again" id="clMockAgain">' + esc(T('mockAgain')) + '</button></div>';
  }
  function mockHistHtml(rows) {
    return '<details class="disclosure"><summary>' + esc(T('mxHist', { n: rows.length })) + '</summary><div class="disclosure-body"><div class="list plain">' + rows.map(function (a) {
      var name = a.title + ' · ' + OME_I18N.date(new Date(a.at));
      return '<div class="list-row"><div class="grow"><div class="title" data-i18n-skip title="' + esc(a.title) + '">' + esc(a.title) + '</div><div class="meta">' + esc(OME_I18N.date(new Date(a.at)) + ' · ' + (a.q.length - LX.unanswered(a)) + '/' + a.q.length + ' · ' + LX.clock(a.used)) + '</div></div>' +
        '<div class="end"><button class="btn sm" type="button" data-mx="view" data-id="' + esc(a.id) + '">' + esc(T('mxView')) + '</button>' +
        '<button class="btn ghost icon sm" type="button" data-mx="del" data-id="' + esc(a.id) + '" aria-label="' + esc(T('mxDel', { t: name })) + '">' + icon('trash-2') + '</button></div></div>';
    }).join('') + '</div></div></details>';
  }
  function startMockExam(subject) {
    var set = mockSets(subject.id).filter(function (s) { return s.v === $('clMockSel').value; })[0];
    if (!set || mockActive(subject.id)) { renderMockCard(subject); return; }
    var q = set.q, exam = set.v === 'e', min = LX.minutes($('clMockMin').value, exam ? 240 : 60), ui = Object.assign({}, lawUi().mockMin);
    if (exam) q = shuffleIndexes(q.length).slice(0, Math.max(1, Math.min(parseInt($('clMockCount').value, 10) || 10, q.length))).map(function (i) { return set.q[i]; });
    ui[exam ? 'e' : 'w'] = min;
    saveLawUi({ mockMin: ui });
    var a = LX.begin({ sid: subject.id, title: set.title, q: q, minutes: min, rnd: Math.random().toString(36).slice(2, 8) || '0' }, Date.now());
    TanotData.update(MOCK_KEY, function (list) { return (Array.isArray(list) ? list : []).concat([LX.row(a)]); });
    mock.view = '';
    renderMockCard(subject);
  }
  function mockAct(act, id) {
    var s = currentSubjectFilter, a = s && mockActive(s.id), now = Date.now();
    mockFlush();
    var patch = function (fn) { if (a) mockPatch(a.id, fn); renderMockCard(s); };
    if (act === 'view') { mock.view = id; renderMockCard(s); }
    else if (act === 'again') { mock.view = ''; renderMockCard(s); }
    else if (act === 'del') {
      var row = mockById(id);
      if (row) tanotConfirmDelete(row.title + ' · ' + OME_I18N.date(new Date(row.at))).then(function (ok) {
        if (ok) { mockDrop(id); renderMockCard(currentSubjectFilter); }
      });
    }
    else if (!a) renderMockCard(s);
    else if (act === 'pause') patch(function (r) { return LX.expired(r, now) ? r : LX.pause(r, now); }); // หมดเวลาพอดี = mockSettle ปิดรอบ
    else if (act === 'resume') patch(function (r) { return LX.resume(r, now); });
    else if (act === 'prev' || act === 'next') {
      patch(function (r) { r.idx = Math.max(0, Math.min(r.q.length - 1, r.idx + (act === 'next' ? 1 : -1))); return r; });
      $('viewNotes').scrollTop = 0;
    }
    else if (act === 'drop') tanotConfirm(T('mxDrop'), { danger: true, okLabel: T('mxDropOk') }).then(function (ok) {
      if (!ok) return;
      var cur = mockById(a.id);
      if (cur && cur.doneAt == null) mockDrop(a.id); // ส่งไปแล้วระหว่างถาม = เก็บไว้
      renderMockCard(currentSubjectFilter);
    });
    else if (act === 'submit') {
      a = mockById(a.id);
      var n = LX.unanswered(a), go = function () { mock.view = a.id; mockFinish(a.id); renderMockCard(currentSubjectFilter); };
      if (!n) go(); else tanotConfirm(T('mxUnans', { n: n }), { okLabel: T('mxSubmit') }).then(function (ok) { if (ok) go(); });
    }
  }
  function bindMock() {
    $('clMockSel').addEventListener('change', mockSetupSync);
    $('clMockStart').addEventListener('click', function () { if (currentSubjectFilter) startMockExam(currentSubjectFilter); });
    $('clMockCard').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-mx]');
      if (b) mockAct(b.getAttribute('data-mx'), b.getAttribute('data-id'));
      else if (e.target.closest && e.target.closest('#clMockMore')) $('clMockMenu').showModal();
    });
    $('clMockMenu').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mx]'); if (!b) return;
      this.close(); mockAct(b.getAttribute('data-mx'));
    });
    $('clMockArea').addEventListener('input', function (e) {
      if (e.target.id !== 'clMockAns') return;
      mock.pend = { id: e.target.getAttribute('data-id'), key: e.target.getAttribute('data-key'), text: e.target.value };
      clearTimeout(mock.saveT);
      mock.saveT = setTimeout(mockFlush, 400);
    });
    window.addEventListener('pagehide', mockFlush);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') mockFlush();
      else if (mock.run) mockTick();
      else if (route.view === 'home') renderHome(); // เปิดค้างข้ามวัน = วันที่เหลือ/แผนของวันนี้
    });
    // อีกแท็บ/เครื่องหยุดพัก ส่ง หรือเปลี่ยนข้อ = วาดใหม่ (คำตอบอย่างเดียวเปลี่ยน = ไม่แตะช่องที่กำลังพิมพ์)
    TanotData.onChange(function (keys) {
      if (keys.length && keys.indexOf(MOCK_KEY) < 0 && keys.indexOf(MOCK_ANS) < 0) return;
      var s = currentSubjectFilter, a = s && route.view === 'notes' && mockActive(s.id), el = $('clMockAns');
      if (!s || route.view !== 'notes') return;
      if (mockSig(a || null) !== mock.sig) { renderMockCard(s); return; }
      // คำตอบข้อนี้จากอีกเครื่อง: ใส่ให้เมื่อไม่ได้กำลังพิมพ์ในช่อง
      if (a && el && document.activeElement !== el && !mock.pend) el.value = a.ans[el.getAttribute('data-key')] || '';
    });
  }

  /* ══════════════════ ฝึกสอบเขียน — ร่างคำฟ้อง/คำร้อง/หนังสือ จากชุดวิชาใน R2 (write) ══════════════════
     ร่างคำตอบ = tanot:law:writedraft (sync map '<วิชา>|<โจทย์>|<ข้อ>' → ข้อความ; ว่าง = ลบ) เขียนด้วย TanotData.update */
  var WRITE_TASKS = {};
  var WRITE_DRAFT_KEY = 'tanot:law:writedraft';
  var writeSel = {}; // sid → id โจทย์ที่เลือก (หน่วยความจำ)
  var writePend = {}, writeTimer = null; // คีย์ → ข้อความที่รอบันทึก
  function readWriteDrafts() {
    var m = window.TanotData ? TanotData.read(WRITE_DRAFT_KEY, {}) : {};
    return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  }
  function saveWriteDraft(key, text) {
    writePend[key] = text;
    clearTimeout(writeTimer);
    writeTimer = setTimeout(writeFlush, 400);
  }
  function writeFlush() {
    clearTimeout(writeTimer); writeTimer = null;
    var p = writePend, ks = Object.keys(p);
    writePend = {};
    if (!ks.length || !window.TanotData) return;
    TanotData.update(WRITE_DRAFT_KEY, function (m) {
      m = m && typeof m === 'object' && !Array.isArray(m) ? m : {};
      ks.forEach(function (k) { if (p[k]) m[k] = p[k]; else delete m[k]; });
      return m;
    });
  }
  function renderWriteCard(subject) {
    var card = $('clWriteCard');
    if (!card) return;
    writeFlush(); penFlush();
    var list = subject && WRITE_TASKS[subject.id];
    if (!list || !list.length) { card.style.display = 'none'; return; }
    card.style.display = '';
    var sid = subject.id;
    var cur = list.filter(function (w) { return w.id === writeSel[sid]; })[0] || list[0];
    writeSel[sid] = cur.id;
    var groups = [];
    list.forEach(function (w) {
      var g = groups.filter(function (x) { return x.name === w.group; })[0];
      if (!g) groups.push(g = { name: w.group, items: [] });
      g.items.push(w);
    });
    $('clWriteSel').innerHTML = groups.map(function (g) {
      var opts = g.items.map(function (w) { return '<option value="' + esc(w.id) + '"' + (w.id === cur.id ? ' selected' : '') + '>' + esc(w.title) + '</option>'; }).join('');
      return g.name ? '<optgroup label="' + esc(g.name) + '">' + opts + '</optgroup>' : opts;
    }).join('');
    var drafts = readWriteDrafts();
    $('clWriteArea').innerHTML = '<div class="wr-facts" data-i18n-skip>' + esc(cur.facts) + '</div>' +
      '<div class="wr-tools"><button type="button" class="btn" data-wprint="all">' + icon('printer') + ' ' + esc(T('writePrintAll')) + '</button></div>' + ansBarHtml() +
      cur.tasks.map(function (t, i) {
        var key = sid + '|' + cur.id + '|' + i;
        return '<div class="wr-task"><h3><span data-i18n-skip>' + esc(taskTitle(t, i)) + '</span>' + (t.points ? ' <span class="badge">' + esc(T('writePts', { n: t.points })) + '</span>' : '') + '</h3>' +
          ansBoxHtml('d|' + key, typeof drafts[key] === 'string' ? drafts[key] : '', '<textarea class="textarea" rows="10" data-wkey="' + esc(key) + '" aria-label="' + esc(T('writeDraft')) + '" placeholder="' + esc(T('writeDraft')) + '">' + esc(typeof drafts[key] === 'string' ? drafts[key] : '') + '</textarea>') +
          (fbOn() ? fbBox('d|' + key) : '<div class="wr-tools">' + writePrintBtn(i) + '</div>' + fbKeyHtml({ facts: '', a: t.answer }, 'writeAns')) + '</div>';
      }).join('');
    penMount($('clWriteArea'));
    fillFormSel();
  }
  // ชื่อข้อย่อยที่เป็นหัวข้อเฉลย ("ตัวอย่างคำตอบ", "ธงคำตอบ", "เฉลย") ไม่ใช้เป็นหัวช่องตอบ
  function taskTitle(t, i) { return /^\s*(?:ตัวอย่าง|ธง|แนว(?:ทาง)?(?:การ)?)?\s*(?:คำตอบ|เฉลย|ตอบ)/.test(t.title) ? T('ansNo', { n: i + 1 }) : t.title; }
  function writePrintBtn(i) { return '<button type="button" class="btn sm ghost" data-wprint="' + i + '">' + esc(T('writePrintTask')) + '</button>'; }
  function fillFormSel() {
    var sel = $('clFormSel');
    if (!sel || !window.LawForm) return;
    var v = sel.value || 'crim', en = OME_LANG.get() === 'en';
    sel.innerHTML = LawForm.IDS.map(function (id) { return '<option value="' + id + '"' + (id === v ? ' selected' : '') + '>' + esc(LawForm.label(id, en ? 'en' : 'th')) + '</option>'; }).join('');
  }
  // เปิดแบบฟอร์มในแท็บใหม่ (Blob URL ภายใน click — iOS ก็เปิดได้) แล้วหน้านั้นสั่งพิมพ์เอง → พิมพ์หรือบันทึกเป็น PDF
  function openPrint(opts) {
    if (!window.LawForm) return;
    var url = URL.createObjectURL(new Blob([LawForm.html(opts)], { type: 'text/html' }));
    var win = window.open(url, '_blank');
    if (!win && window.tanotToast) tanotToast(T('writePopup'), 'warn');
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function printWrite(which) {
    var s = currentSubjectFilter, list = s && WRITE_TASKS[s.id];
    var cur = list && list.filter(function (w) { return w.id === writeSel[s.id]; })[0];
    if (!cur) return;
    if (which === 'all') {
      openPrint({ title: cur.title, facts: cur.facts, tasks: cur.tasks.map(taskTitle),
        forms: cur.tasks.map(function (t, i) { return { form: t.form || 'blank', caption: cur.title + ' — ' + taskTitle(t, i) }; }) });
    } else {
      var t = cur.tasks[+which], name = t && cur.title + ' — ' + taskTitle(t, +which);
      if (t) openPrint({ title: name, forms: [{ form: t.form || 'blank', caption: name }] });
    }
  }
  function bindWrite() {
    $('clWriteArea').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-wprint]');
      if (b) printWrite(b.getAttribute('data-wprint'));
    });
    $('clFormPrint').addEventListener('click', function () {
      var id = $('clFormSel').value;
      if (window.LawForm) openPrint({ title: LawForm.label(id), forms: [{ form: id }] });
    });
    $('clWriteSel').addEventListener('change', function () {
      if (!currentSubjectFilter) return;
      writeSel[currentSubjectFilter.id] = this.value;
      renderWriteCard(currentSubjectFilter);
    });
    $('clWriteArea').addEventListener('input', function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-wkey');
      if (k) { saveWriteDraft(k, e.target.value); fbTouch('d|' + k); }
    });
  }

  /* ══════════════════ ความเห็น AI ต่อคำตอบข้อเขียน (แผน B7) ══════════════════
     ปิดอยู่จนกว่าจะเปิดในตั้งค่า (tanot:law:ui.aiFb, ต่อเครื่อง) · ตรวจผลทุกครั้งใน law-feedback-calc.js · แสดงคู่แนวคำตอบจริงเสมอ
     คีย์คำตอบ = คีย์เดียวกับลายมือ: 'd|<วิชา>|<โจทย์>|<ข้อ>' (ฝึกสอบเขียน) · 'm|<id ครั้ง>|<คีย์โจทย์>' (ข้อสอบจับเวลาที่ปิดรอบแล้ว)
     ลายมือ: เพิ่มทีหลังโดยให้ fbOf คืนข้อความที่อ่านจากลายมือซึ่งผู้ใช้ตรวจแล้ว ส่วนอื่นใช้ร่วมกันได้ */
  var FB = window.LawFeedback, FB_KEY = 'tanot:law:aifb', FB_RATES = 'tanot:law:airates';
  var fb = { busy: {}, msg: {} }; // คีย์คำตอบ → กำลังตรวจ / ฟังก์ชันคืนข้อความสถานะ
  function fbOn() { return lawUi().aiFb === 1 && !!window.AiClient && AiClient.available(); }
  function fbLocked() { return mockRows().some(function (a) { return a.doneAt == null && a.runAt != null; }); }
  function fbMap() { var m = TanotData.read(FB_KEY, {}); return isPlainObj(m) ? m : {}; }
  function fbRates() { var l = TanotData.read(FB_RATES, []); return Array.isArray(l) ? l : []; }
  function fbDrop(prefix) {
    if (!Object.keys(fbMap()).some(function (k) { return k.indexOf(prefix) === 0; })) return;
    TanotData.update(FB_KEY, function (m) { Object.keys(m).forEach(function (k) { if (k.indexOf(prefix) === 0) delete m[k]; }); return m; });
  }
  // คีย์คำตอบ → {sid, qk, it, text} | null (โจทย์/ครั้งที่ทำไม่มีแล้ว หรือยังไม่ปิดรอบ)
  function fbOf(key) {
    var p = key.split('|'), sid, mk, text;
    if (p[0] === 'd') {
      var dk = p.slice(1).join('|'), d = dk in writePend ? writePend[dk] : readWriteDrafts()[dk];
      sid = p[1]; mk = 'w|' + p[2] + '|' + p[3]; text = typeof d === 'string' ? d : '';
    } else {
      var a = mockById(p[1]);
      if (!a || a.doneAt == null) return null;
      sid = a.sid; mk = p.slice(2).join('|'); text = a.ans[mk] || '';
    }
    var it = mockItem(sid, mk);
    return it ? { sid: sid, qk: sid + '|' + mk, it: it, text: text } : null;
  }
  function fbKeyBody(it) { return it.facts != null ? esc(it.a) : mdToHtml(it.a); }
  function fbKeyHtml(it, label) {
    return '<details class="disclosure"><summary>' + esc(T(label)) + '</summary><div class="disclosure-body ' + (it.facts != null ? 'wr-ans' : 'prose') + '" data-i18n-skip>' + fbKeyBody(it) + '</div></details>';
  }
  function fbBox(key) { return '<div class="fb" data-fb="' + esc(key) + '">' + fbHtml(key) + '</div>'; }
  // ชื่อกฎหมายครั้งเดียวต่อกลุ่ม ชิปเหลือเลขมาตรา · refs = [{c, n}] · bare = ไม่ขึ้นชื่อ (บอกไว้ข้างบนแล้ว)
  function fbRefs(refs, bare) {
    var laws = [];
    refs.forEach(function (r) { if (laws.indexOf(r.c) < 0) laws.push(r.c); });
    return laws.map(function (c) {
      var ci = codeInfo(c);
      return '<div class="refs" data-i18n-skip>' + (ci && !bare ? '<span class="law">' + esc(ci.short) + '</span>' : '') + refs.filter(function (r) { return r.c === c; }).map(function (r) {
        return ci ? '<button type="button" class="chip" data-fbst="' + esc(c + '|' + r.n) + '" aria-label="' + esc(LCALC.secLabel(c, r.n)) + '">' + esc(LCALC.secLabel(c, r.n, true).replace(/^มาตรา /, 'ม.')) + '</button>'
          : '<span class="chip">' + esc('ม.' + r.n) + '</span>';
      }).join('') + '</div>';
    }).join('');
  }
  function fbHtml(key) {
    var o = fbOf(key), draft = key.charAt(0) === 'd', rec = o && FB.cleanRec(fbMap()[key]), busy = !!fb.busy[key], has = o && !!o.text.trim();
    if (!o) return '';
    var ask = has || (draft && ansMode() === 'type'), msg = fb.msg[key];
    var h = '<div class="wr-tools">' + (draft ? writePrintBtn(key.split('|')[3]) : '') +
      (ask ? '<button type="button" class="btn sm" data-fbgo' + (busy ? ' aria-disabled="true"' : !has || fbLocked() ? ' disabled' : '') + '>' + esc(T(busy ? 'fbBusy' : rec ? 'fbAgain' : 'fbAsk')) + '</button>' : '') + '</div>' +
      '<p class="fb-msg" role="status">' + (msg ? esc(msg()) : '') + '</p>';
    if (!rec) return h + fbKeyHtml(o.it, draft ? 'writeAns' : 'seeAnswer');
    var PILL = { have: 'ok', partial: 'warn', missing: 'err', unsure: '' }, rid = FB.rateId(key, rec), rate = fbRates().filter(function (r) { return r && r.id === rid; })[0];
    // ทั้งความเห็นมีกฎหมายเดียวและขึ้นชื่อในมาตราที่ขาดแล้ว = ในประเด็นเหลือเลขมาตรา
    var laws = rec.miss.map(function (m) { return m.c; }), bare = !!laws[0] && laws.concat.apply(laws, rec.items.map(function (x) { return x.r.map(function (id) { return id.split(':')[0]; }); })).every(function (c) { return c === laws[0]; });
    var rb = function (v, k) { return '<button type="button" data-fbrate="' + v + '" aria-pressed="' + (!!rate && rate.v === v) + '">' + esc(T(k)) + '</button>'; };
    return h + '<div class="fb-pair"><section class="fb-ai"><div class="sub-head">' + esc(T('fbTitle')) + ' <span class="badge">' + esc(T('fbTrial')) + '</span></div>' +
      '<p class="fb-stale"' + (FB.stale(rec, o.it, o.text) ? '' : ' hidden') + '>' + esc(T('fbStale')) + '</p>' +
      (hasInk(key) ? '<p class="fb-note">' + esc(T('fbNoInk')) + '</p>' : '') +
      (rec.miss.length ? '<div class="fb-miss"><span class="fb-lbl">' + esc(T('fbMiss')) + '</span>' + fbRefs(rec.miss) + '</div>' : '') +
      '<div class="list plain">' + rec.items.map(function (x) {
        return '<div class="list-row" data-s="' + x.s + '"><span class="pill ' + PILL[x.s] + '">' + esc(T('fb_' + x.s)) + '</span><div class="grow"><p class="fb-pt" data-i18n-skip>' + esc(x.t) + '</p>' +
          (x.q ? '<blockquote data-i18n-skip>“' + esc(x.q) + '”</blockquote>' : '') + (x.n ? '<p class="fb-note" data-i18n-skip>' + esc(x.n) + '</p>' : '') +
          fbRefs(x.r.map(function (id) { var c = id.split(':'); return { c: c[0], n: c[1] }; }), bare) + '</div></div>';
      }).join('') + '</div>' + (rec.cut ? '<p class="fb-note" data-cut>' + esc(T('fbCut', { n: rec.cut })) + '</p>' : '') +
      '<div class="fb-rate"><span class="fb-lbl" aria-hidden="true">' + esc(T('fbRate')) + '</span><div class="segmented" role="group" aria-label="' + esc(T('fbRate')) + '">' + rb('ok', 'fbOk') + rb('bad', 'fbBad') + '</div></div></section>' +
      '<section class="fb-key"><div class="sub-head">' + esc(T('writeAns')) + '</div><div class="' + (o.it.facts != null ? 'wr-ans' : 'prose') + '" data-i18n-skip>' + fbKeyBody(o.it) + '</div></section></div>';
  }
  function fbEls(key) { return Array.prototype.filter.call(document.querySelectorAll('[data-fb]'), function (el) { return key == null || el.getAttribute('data-fb') === key; }); }
  function fbPaint(key) {
    fbEls(key).forEach(function (el) {
      var d = el.querySelector('details'), open = d && d.open, f = el.contains(document.activeElement) && document.activeElement;
      var sel = f && (f.hasAttribute('data-fbrate') ? '[data-fbrate="' + f.getAttribute('data-fbrate') + '"]' : f.hasAttribute('data-fbgo') ? '[data-fbgo]' : '');
      el.innerHTML = fbHtml(el.getAttribute('data-fb'));
      if (open && el.querySelector('details')) el.querySelector('details').open = true;
      if (sel && el.querySelector(sel)) el.querySelector(sel).focus({ preventScroll: true });
    });
  }
  // กำลังพิมพ์: ไม่วาดใหม่ แค่ปุ่มกับป้ายว่าความเห็นเก่าแล้ว
  function fbTouch(key) {
    fbEls(key).forEach(function (el) {
      var o = fbOf(key), b = el.querySelector('[data-fbgo]'), s = el.querySelector('.fb-stale'), rec = o && FB.cleanRec(fbMap()[key]);
      if (b && !fb.busy[key]) b.disabled = !o || !o.text.trim() || fbLocked();
      if (s && rec) s.hidden = !FB.stale(rec, o.it, o.text);
    });
  }
  function fbAsk(key) {
    if (!fbOn() || fb.busy[key]) return;
    writeFlush();
    var o = fbOf(key), say = function (fn) { delete fb.busy[key]; fb.msg[key] = fn; fbPaint(key); };
    if (!o) return;
    if (fbLocked()) { say(function () { return fbLocked() ? T('fbMock') : ''; }); return; }
    var N = OME_I18N.number, refs = FB.refs(o.it, SUBJ_PACKS[o.sid]), stop = function (b) {
      if (b.err) say(b.err === 'long' ? function () { return T('fbLong', { n: N(b.n), m: N(b.max) }); } : b.err === 'total' ? function () { return T('fbTotal'); } : null);
      return !!b.err;
    };
    if (stop(FB.build({ it: o.it, answer: o.text, sections: [] }))) return; // ยาวเกินรู้ก่อนโหลดตัวบท
    var codes = refs.all.map(function (r) { return r.code; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }), was = FB.cleanRec(fbMap()[key]);
    fb.busy[key] = true; delete fb.msg[key]; fbPaint(key);
    Promise.all(codes.map(function (c) { return LPACKS.load(c); })).then(function (packs) {
      var secs = [];
      refs.all.forEach(function (r) {
        var s = r.code && LCALC.findSection(packs[codes.indexOf(r.code)], r.n);
        if (s) secs.push({ id: r.code + ':' + r.n, name: LCALC.secLabel(r.code, r.n), text: s.t });
      });
      var b = FB.build({ it: o.it, answer: o.text, sections: secs });
      if (stop(b)) return;
      var ctx = { it: o.it, answer: o.text, ids: secs.map(function (s) { return s.id; }), all: refs.all };
      // แคช D1 ตอบซ้ำของเดิม: ขอใหม่ทั้งที่คำตอบเดิม หรือของในแคชตรวจไม่ผ่าน = ข้ามแคช
      var run = function (refresh) {
        return AiClient.summarize({ task: 'law:feedback', messages: b.messages, model: 'main', maxTokens: 2048, temperature: 0.1, refresh: refresh }).then(function (r) {
          return FB.check(r.text, ctx) || (r.cached ? run(true) : null);
        });
      };
      return run(!!was && !FB.stale(was, o.it, o.text)).then(function (res) {
        if (!res) { say(function () { return T('fbBadOut'); }); return; }
        if (!fbOf(key)) { delete fb.busy[key]; return; } // ครั้งที่ทำถูกลบระหว่างรอ
        var rec = FB.record(res, { it: o.it, answer: o.text, key: refs.key }, Date.now());
        try { TanotData.update(FB_KEY, function (m) { m = isPlainObj(m) ? m : {}; m[key] = rec; return m; }); } catch (e) { say(function () { return T('fbSave'); }); return; }
        say(null);
      }, function (e) {
        say(function () { return ['quota', 'offline', 'network', 'auth'].indexOf(e && e.code) >= 0 ? AiClient.friendlyMessage(e) : T('fbFail'); });
      });
    }, function () { say(function () { return T('fbPack'); }); });
  }
  // กดซ้ำค่าเดิม = ยกเลิกการประเมิน
  function fbRate(key, v) {
    var o = fbOf(key), rec = o && FB.cleanRec(fbMap()[key]);
    if (!rec) return;
    var id = FB.rateId(key, rec), q = o.it.facts != null ? o.it.facts.split('\n')[0] + ' — ' + o.it.q : o.it.q;
    TanotData.update(FB_RATES, function (l) {
      l = Array.isArray(l) ? l : [];
      var old = l.filter(function (r) { return r && r.id === id; })[0], rest = l.filter(function (r) { return !r || r.id !== id; });
      return old && old.v === v ? rest : rest.concat([{ id: id, k: o.qk, t: cutText(q, 80), v: v, at: Date.now() }]);
    });
    fbPaint(key);
  }
  function renderFbCard() {
    var card = $('clFbCard'), t = FB.tally(fbRates());
    card.hidden = !window.AiClient || !AiClient.available();
    $('clFbOn').checked = lawUi().aiFb === 1;
    $('clFbSum').innerHTML = !t.rows.length ? '' : '<details class="disclosure"><summary>' + esc(T('fbRated', { n: t.rows.length, a: t.ok, b: t.bad })) + '</summary><div class="disclosure-body"><div class="list plain">' + t.rows.map(function (r) {
      return '<div class="list-row"><div class="grow"><div class="title" data-i18n-skip title="' + esc(r.t || '') + '">' + esc(r.t || '') + '</div><div class="meta">' + esc(OME_I18N.date(new Date(r.at))) + '</div></div>' +
        '<div class="end"><span class="pill ' + (r.v === 'ok' ? 'ok' : 'err') + '">' + esc(T(r.v === 'ok' ? 'fbOk' : 'fbBad')) + '</span></div></div>';
    }).join('') + '</div></div></details>';
  }
  function bindFb() {
    ['clMockCard', 'clWriteCard'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-fbgo],[data-fbrate],[data-fbst]');
        if (!b) return;
        var key = b.closest('[data-fb]').getAttribute('data-fb');
        if (b.hasAttribute('data-fbst')) { var v = b.getAttribute('data-fbst').split('|'); stGoto(v[0], v[1]); }
        else if (b.hasAttribute('data-fbrate')) fbRate(key, b.getAttribute('data-fbrate'));
        else fbAsk(key);
      });
    });
    $('clFbOn').addEventListener('change', function () { saveLawUi({ aiFb: this.checked ? 1 : 0 }); });
    TanotData.onChange(function (keys) {
      if (keys.length && keys.indexOf(FB_KEY) < 0 && keys.indexOf(FB_RATES) < 0) return;
      if (route.view === 'settings') renderFbCard(); else if (route.view === 'notes') fbPaint();
    });
  }

  /* ══════════════════ เขียนคำตอบด้วยปากกา (ฝึกสอบเขียน + ข้อสอบจับเวลา) ══════════════════
     กระดาษมีเส้นบรรทัด หน้าใหม่ต่อท้ายเองเมื่อเริ่มเขียนหน้าสุดท้าย · ปากกา/เมาส์เขียน นิ้วเลื่อนหน้า
     เก็บใน IndexedDB tanot-law-ink/pages (รูปแบบ + ตรรกะใน law-calc.js) · เขียนลงเป็นชุดทุก ~3 วิ และตอนพับหน้า/เปลี่ยนข้อ/ส่ง
     ansMode ใน tanot:law:ui (ต่อเครื่อง) = 'ink'|'type' — ยังไม่เลือก: จอสัมผัสกว้างตั้งแต่ 700px = เขียน */
  var INK_DB = 'tanot-law-ink';
  var pen = { keys: {}, ready: false, tool: 'pen', st: null, q: {}, timer: null, undo: [], pages: {}, seq: 0, db: null, saves: 0, late: false, redraw: null };
  // มือถือ = จอสัมผัสที่ด้านสั้นของเครื่อง < 600px (iPhone ทุกรุ่น ทุกแนว · iPad mini = 744) — ไม่ขึ้นกับความกว้างหน้าต่าง
  function isPhone() { return Math.min(screen.width, screen.height) < 600 && window.matchMedia('(any-pointer: coarse)').matches; }
  function ansMode() {
    var m = lawUi().ansMode;
    return m === 'ink' || m === 'type' ? m : !isPhone() && window.matchMedia('(any-pointer: coarse) and (min-width: 700px)').matches ? 'ink' : 'type';
  }
  function penDb() {
    return pen.db || (pen.db = new Promise(function (resolve, reject) {
      var r = indexedDB.open(INK_DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('pages')) r.result.createObjectStore('pages', { keyPath: 'id' }); };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); pen.db = null; }; resolve(r.result); };
      r.onerror = function () { pen.db = null; reject(r.error); };
    }));
  }
  function penTx(mode, fn) {
    return penDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('pages', mode), out = {};
        fn(tx.objectStore('pages'), out);
        tx.oncomplete = function () { resolve(out); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  function penRange(key) { return IDBKeyRange.bound(key + '|', key + '|\uffff'); }
  function hasInk(key) { return Object.keys(pen.keys).some(function (id) { return LCALC.inkPageOf(id).key === key; }); }
  // รู้ว่าข้อไหนมีลายมือ (id หน้าเท่านั้น ไม่โหลดเส้น)
  function penLoadKeys() {
    return penTx('readonly', function (os, out) { os.getAllKeys().onsuccess = function (e) { out.k = e.target.result; }; }).then(function (o) {
      pen.keys = {};
      o.k.forEach(function (id) { pen.keys[id] = 1; });
      Object.keys(pen.q).forEach(function (id) { if (pen.q[id].add.length) pen.keys[id] = 1; });
    }, function () {}).then(function () { pen.ready = true; });
  }
  function penQueue(id, add, del) {
    var q = pen.q[id] || (pen.q[id] = { add: [], del: {} });
    add.forEach(function (k) { delete q.del[k.i]; q.add.push(k); });
    del.forEach(function (i) { q.del[i] = true; q.add = q.add.filter(function (k) { return k.i !== i; }); });
    if (pen.pages[id] && pen.pages[id].length) pen.keys[id] = 1; else delete pen.keys[id];
    if (!pen.timer) pen.timer = setTimeout(function () { penSave(); }, 3000);
  }
  // จบเส้นที่ค้างแล้วบันทึก — เฉพาะตอนพับหน้า/เปลี่ยนข้อ/สลับโหมด/หมดเวลา/ส่ง
  function penFlush() { penEnd(); return penSave(); }
  // บันทึกเฉพาะเส้นที่จบแล้ว ไม่แตะเส้นที่ปากกายังลากอยู่ (ตัวจับเวลา + วาดใหม่ตอนซิงก์ใช้ตัวนี้)
  function penSave() {
    var q = pen.q, ids = Object.keys(q);
    clearTimeout(pen.timer); pen.timer = null;
    if (!ids.length) return Promise.resolve();
    pen.q = {}; pen.saves++;
    return penTx('readwrite', function (os) {
      ids.forEach(function (id) {
        os.get(id).onsuccess = function (e) {
          var s = LCALC.mergePage(e.target.result, q[id].add, q[id].del);
          if (s.length) os.put({ id: id, v: 1, at: Date.now(), s: s }); else if (e.target.result) os.delete(id);
        };
      });
    }).catch(function () { // เขียนลงเครื่องไม่ได้: เส้นยังอยู่บนจอและในคิว ลองใหม่รอบหน้า
      ids.forEach(function (id) {
        var n = pen.q[id] || { add: [], del: {} };
        pen.q[id] = { add: q[id].add.filter(function (k) { return !n.del[k.i]; }).concat(n.add), del: Object.assign({}, q[id].del, n.del) };
      });
      if (window.tanotToast) tanotToast(T('inkFail'), 'err');
    });
  }
  function penDrop(key) {
    Object.keys(pen.q).concat(Object.keys(pen.keys)).forEach(function (id) { if (id.indexOf(key + '|') === 0) { delete pen.q[id]; delete pen.keys[id]; } });
    penTx('readwrite', function (os) { os.delete(penRange(key)); }).catch(function () {});
  }
  // แถบเลือก เขียน/พิมพ์ + เครื่องมือปากกา (1 แถบต่อการ์ด)
  function ansBarHtml() {
    var ink = ansMode() === 'ink', b = function (attr, v, on, key, ic) {
      return '<button type="button" ' + attr + '="' + v + '" aria-pressed="' + on + '"' + (ic ? ' aria-label="' + esc(T(key)) + '" title="' + esc(T(key)) + '">' + icon(ic) : '>' + esc(T(key))) + '</button>';
    };
    return '<div class="ans-bar"><div class="segmented" role="group" aria-label="' + esc(T('ansWay')) + '">' + b('data-ansm', 'ink', ink, 'ansInk') + b('data-ansm', 'type', !ink, 'ansType') + '</div>' +
      (ink ? '<div class="segmented" role="group" aria-label="' + esc(T('lrTool')) + '">' + b('data-pent', 'pen', pen.tool === 'pen', 'lrPen', 'pen-tool') + b('data-pent', 'er', pen.tool === 'er', 'lrInkEr', 'eraser') + '</div>' +
        '<button type="button" class="btn icon" data-penundo aria-label="' + esc(T('lrUndo')) + '" title="' + esc(T('lrUndo')) + '" disabled>' + icon('undo-2') + '</button>' : '') + '</div>';
  }
  function inkHtml(key, ro) { return '<div class="ans-ink" data-ik="' + esc(key) + '"' + (ro ? ' data-ro' : '') + '></div>'; }
  // ช่องตอบของข้อ: โหมดเขียน = กระดาษ (ข้อความที่พิมพ์ไว้ขึ้นก่อน) · โหมดพิมพ์ = ช่องพิมพ์ (ลายมือที่มีอยู่ต่อท้าย)
  function ansBoxHtml(key, typed, textarea) {
    return ansMode() === 'ink' ? (typed ? '<div class="mock-my" data-i18n-skip>' + esc(typed) + '</div>' : '') + inkHtml(key) : textarea + (hasInk(key) ? inkHtml(key, true) : '');
  }
  function penPath(k) { return '<path data-i="' + esc(k.i) + '" d="' + lrPathD(LCALC.unpackStroke(k.p)) + '"/>'; }
  function penRules() { for (var d = '', y = 202; y < LCALC.PAGE_H; y += 101) d += 'M0 ' + y + 'H' + LCALC.PAGE_W; return d; }
  function penPageHtml(key, n) {
    return '<svg class="ans-page" viewBox="0 0 ' + LCALC.PAGE_W + ' ' + LCALC.PAGE_H + '" data-p="' + esc(key + '|' + n) + '" role="img" aria-label="' + esc(T('inkPage', { n: n })) + '"><path class="rule" d="' + penRules() + '"/><g></g></svg>';
  }
  function penDraw(svg) { svg.querySelector('g').innerHTML = (pen.pages[svg.getAttribute('data-p')] || []).map(penPath).join(''); }
  function penMount(root) {
    penSave();
    var saves = pen.saves;
    Array.prototype.forEach.call(root.querySelectorAll('.ans-ink'), function (el) {
      var key = el.getAttribute('data-ik'), ro = el.hasAttribute('data-ro'), recs = [];
      penTx('readonly', function (os) {
        os.openCursor(penRange(key)).onsuccess = function (e) { var c = e.target.result; if (c) { recs.push(c.value); c.continue(); } };
      }).catch(function () {}).then(function () {
        if (!el.isConnected) return;
        if (pen.st && el.contains(pen.st.svg)) { pen.late = true; return; } // วาดใหม่หลังยกปากกา
        if (saves !== pen.saves) { penMount(root); return; } // มีเส้นบันทึกหลังเริ่มอ่าน = ที่อ่านมาเก่าแล้ว
        var last = 0;
        Object.keys(pen.pages).forEach(function (id) { if (id.indexOf(key + '|') === 0) pen.pages[id] = []; });
        recs.forEach(function (r) { pen.pages[r.id] = LCALC.pageStrokes(r); });
        Object.keys(pen.q).forEach(function (id) { if (id.indexOf(key + '|') === 0) pen.pages[id] = LCALC.mergePage({ s: pen.pages[id] }, pen.q[id].add, pen.q[id].del); }); // เขียนระหว่างรออ่าน
        Object.keys(pen.pages).forEach(function (id) { if (id.indexOf(key + '|') === 0 && pen.pages[id].length) last = Math.max(last, LCALC.inkPageOf(id).n); });
        if (!ro) last++;
        while (el.children.length > last) el.removeChild(el.lastChild);
        while (el.children.length < last) el.insertAdjacentHTML('beforeend', penPageHtml(key, el.children.length + 1));
        Array.prototype.forEach.call(el.children, penDraw);
      });
    });
    penUndoSync();
  }
  function penUndoSync() { Array.prototype.forEach.call(document.querySelectorAll('[data-penundo]'), function (b) { b.disabled = !penLast(b.closest('.card')); }); }
  // การเขียน/ลบล่าสุดที่อยู่ในการ์ดนี้
  function penLast(card) {
    for (var i = pen.undo.length - 1; i >= 0; i--) if (card && card.querySelector('.ans-ink:not([data-ro]) [data-p="' + CSS.escape(pen.undo[i].id) + '"]')) return pen.undo[i];
    return null;
  }
  function penApply(id, add, del) {
    pen.pages[id] = LCALC.mergePage({ s: pen.pages[id] || [] }, add, del.reduce(function (m, i) { m[i] = true; return m; }, {}));
    penQueue(id, add, del);
    var svg = document.querySelector('.ans-ink:not([data-ro]) [data-p="' + CSS.escape(id) + '"]'), g = svg && svg.querySelector('g');
    if (!g) return;
    del.forEach(function (i) { var p = g.querySelector('[data-i="' + CSS.escape(i) + '"]'); if (p) g.removeChild(p); });
    add.forEach(function (k) { g.insertAdjacentHTML('beforeend', penPath(k)); });
    if (add.length && !svg.nextElementSibling) { var o = LCALC.inkPageOf(id); svg.parentNode.insertAdjacentHTML('beforeend', penPageHtml(o.key, o.n + 1)); }
  }
  function penPos(e) { var r = pen.st.box; return [(e.clientX - r.left) * LCALC.PAGE_W / r.width, (e.clientY - r.top) * LCALC.PAGE_H / r.height]; }
  function penErase(e) {
    var p = penPos(e), id = pen.st.id, hit = (pen.pages[id] || []).filter(function (k) { return LCALC.strokeHit(LCALC.unpackStroke(k.p), p[0], p[1], 24); });
    if (!hit.length) return;
    pen.st.gone = pen.st.gone.concat(hit);
    penApply(id, [], hit.map(function (k) { return k.i; }));
  }
  function penDown(e) {
    var svg = e.target.closest && e.target.closest('.ans-ink:not([data-ro]) .ans-page');
    if (!svg || e.button > 0 || e.pointerType === 'touch' || pen.st) return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
    // ปลายยางลบของปากกา (buttons 32) = ลบเสมอ
    pen.st = { svg: svg, id: svg.getAttribute('data-p'), pid: e.pointerId, box: svg.getBoundingClientRect(), er: pen.tool === 'er' || e.buttons === 32, pts: [], gone: [], path: null };
    if (pen.st.er) { penErase(e); return; }
    pen.st.pts = penPos(e);
    pen.st.path = document.createElementNS(SVGNS, 'path');
    pen.st.path.setAttribute('d', lrPathD(pen.st.pts));
    svg.appendChild(pen.st.path);
  }
  function penMove(e) {
    var st = pen.st;
    if (!st || e.pointerId !== st.pid) return;
    e.preventDefault();
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    (evs.length ? evs : [e]).forEach(function (v) { if (st.er) penErase(v); else Array.prototype.push.apply(st.pts, penPos(v)); });
    if (st.path) st.path.setAttribute('d', lrPathD(st.pts));
  }
  // จบเส้น (ยกปากกา / ระบบขัดจังหวะ / หมดเวลา) = เก็บส่วนที่เขียนแล้วเสมอ
  function penEnd(e) {
    var st = pen.st;
    if (!st || (e && e.pointerId !== st.pid)) return;
    pen.st = null;
    if (st.path) {
      if (st.path.parentNode) st.path.parentNode.removeChild(st.path);
      var k = { i: Date.now().toString(36) + (pen.seq++).toString(36) + Math.random().toString(36).slice(2, 5), p: LCALC.packStroke(st.pts) };
      penApply(st.id, [k], []);
      pen.undo.push({ id: st.id, add: [], del: [k.i] });
    } else if (st.gone.length) pen.undo.push({ id: st.id, add: st.gone, del: [] });
    penUndoSync();
    if (pen.late) { pen.late = false; Promise.resolve().then(pen.redraw); }
  }
  function bindPen() {
    ['clMockCard', 'clWriteCard', 'clWrCard'].forEach(function (cid) {
      var card = $(cid);
      card.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-ansm],[data-pent],[data-penundo]');
        if (!b) return;
        if (b.hasAttribute('data-ansm')) {
          mockFlush(); writeFlush(); penFlush();
          saveLawUi({ ansMode: b.getAttribute('data-ansm') });
          renderMockCard(currentSubjectFilter); renderWriteCard(currentSubjectFilter); wrAns();
          var n = card.querySelector('[data-ansm][aria-pressed="true"]');
          if (n) n.focus({ preventScroll: true });
        } else if (b.hasAttribute('data-pent')) {
          pen.tool = b.getAttribute('data-pent');
          Array.prototype.forEach.call(document.querySelectorAll('[data-pent]'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-pent') === pen.tool)); });
        } else {
          var u = penLast(card);
          if (!u) return;
          pen.undo.splice(pen.undo.indexOf(u), 1);
          penApply(u.id, u.add, u.del); penUndoSync();
        }
      });
      card.addEventListener('pointerdown', penDown);
      card.addEventListener('pointermove', penMove);
      card.addEventListener('pointerup', penEnd);
      card.addEventListener('pointercancel', penEnd);
      // ปากกาไม่เลื่อนจอ และฝ่ามือที่แตะระหว่างเขียนไม่ขยับหน้า
      var hold = function (e) {
        var t = e.touches && e.touches[0], on = e.target.closest && e.target.closest('.ans-ink:not([data-ro])');
        if (on && e.cancelable && (pen.st || (t && t.touchType === 'stylus'))) e.preventDefault();
      };
      card.addEventListener('touchstart', hold, { passive: false });
      card.addEventListener('touchmove', hold, { passive: false });
    });
    window.addEventListener('pagehide', function () { writeFlush(); penFlush(); wrKeep(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { writeFlush(); penFlush(); wrKeep(); } });
    var redraw = pen.redraw = function () {
      if (pen.st) { pen.late = true; return; }
      var s = currentSubjectFilter;
      if (route.view === 'home') { renderHome(); return; }
      if (route.view === 'notes') penMount($('bpWrInk'));
      if (!s || route.view !== 'notes') return;
      if (mockActive(s.id) && !LX.expired(mockActive(s.id), Date.now())) penMount($('clMockArea')); else renderMockCard(s);
      penMount($('clWriteArea'));
    };
    penLoadKeys().then(function () { wrRestore(); redraw(); });
    TanotData.onChange(function (keys) { if (keys.indexOf('idb:' + INK_DB + '/pages') >= 0) penLoadKeys().then(redraw); });
  }

  /* ══════════════════ ฝึกจำเลขมาตรา (drill สั้นๆ) — โจทย์สั้น ทายมาตรา ให้คะแนนตัวเอง (ชุดโจทย์จากชุดวิชาใน R2: drill) ══════════════════ */
  var DRILL_QUESTIONS = {};
  var drillState = null; // { bank, queue, idx, correct, total }
  function renderDrillCard(subject) {
    var card = $('clDrillCard');
    if (!card) return;
    var bank = subject && DRILL_QUESTIONS[subject.id];
    if (!subject || !bank || !bank.length) { card.style.display = 'none'; return; }
    card.style.display = '';
    if (!drillState) $('clDrillArea').innerHTML = '';
  }
  function stopDrill() {
    var d = drillState;
    drillState = null;
    $('clDrillArea').innerHTML = '';
    if (!d || !d.total) return;
    logActivity('drill');
    if (window.tanotToast) tanotToast(T('drillDone', { t: d.total, c: d.correct, p: Math.round(d.correct / d.total * 100) }), 'ok');
  }
  function startDrill(subject) {
    var bank = DRILL_QUESTIONS[subject.id] || [];
    if (!bank.length) return;
    drillState = { bank: bank, queue: shuffleIndexes(bank.length), idx: 0, correct: 0, total: 0 };
    renderDrillQuestion();
  }
  function renderDrillQuestion() {
    var area = $('clDrillArea');
    if (drillState.idx >= drillState.queue.length) {
      drillState.queue = drillState.queue.concat(shuffleIndexes(drillState.bank.length)); // วนซ้ำไม่รู้จบ ทำได้หลายรอบต่อวัน
    }
    var item = drillState.bank[drillState.queue[drillState.idx]];
    $('clFxR').textContent = drillState.total ? drillState.correct + '/' + drillState.total : '';
    $('clFxR').setAttribute('aria-label', T('drillRight', { c: drillState.correct, t: drillState.total }));
    area.innerHTML =
      '<div class="drill-card fx-card" id="clDrillCardBox"><div class="drill-scenario" data-i18n-skip>' + esc(item.scenario) + '</div>' +
      '<div class="drill-ans" data-i18n-skip>' + esc(item.answer) + '</div><div class="drill-why" data-i18n-skip>' + esc(item.why) + '</div></div>' +
      '<div class="fx-bot"><div class="fx-row" id="clDrillPreAnswer"><button class="btn primary" id="clDrillReveal" type="button">' + esc(T('reveal')) + '</button></div>' +
      '<div class="fx-row even" id="clDrillPostAnswer" hidden><button class="btn" id="clDrillWrong" type="button">' + esc(T('wrong')) + '</button>' +
      '<button class="btn primary" id="clDrillRight" type="button">' + esc(T('right')) + '</button></div></div>';
    $('clDrillReveal').addEventListener('click', function () {
      $('clDrillCardBox').classList.add('show');
      $('clDrillPreAnswer').hidden = true;
      $('clDrillPostAnswer').hidden = false;
    });
    $('clDrillWrong').addEventListener('click', function () { answerDrill(false); });
    $('clDrillRight').addEventListener('click', function () { answerDrill(true); });
  }
  function answerDrill(correct) {
    drillState.total++;
    if (correct) drillState.correct++;
    drillState.idx++;
    renderDrillQuestion();
  }

  /* ══════════════════ ดัชนีค้นมาตรา/ฎีกา รวมทุกวิชา — พิมพ์เลขมาตราหรือเลขฎีกา/คำสำคัญ แล้วเจอทุกจุด
     ที่เคยพูดถึงในสรุปเนื้อหาบทเรียนและข้อสอบตัวอย่าง ข้ามทุกวิชา (ดัชนีค้นมาตรา + คลังฎีการวมในกล่องเดียวกัน
     เพราะเป็นการค้นข้อความแบบเดียวกันทั้งคู่ ต่างกันแค่สิ่งที่พิมพ์ค้น — เลขมาตรา หรือ เลขฎีกา/คำสำคัญ) ══════════════════ */
  function buildReferenceHaystack() {
    var out = [];
    var hashOf = {}, fixes = readFixes();
    SUBJECTS.forEach(function (s) { hashOf[s.id] = 'subject-' + s.id; });
    COURSE_SUBJECTS.forEach(function (s) { hashOf[s.id] = 'course-' + s.id; });
    SUBJECTS.concat(COURSE_SUBJECTS).forEach(function (s) {
      var entry = LESSON_CONTENT[s.id];
      if (entry && entry.parts) {
        entry.parts.forEach(function (p, i) {
          out.push({ sid: s.id, subjLabel: s.label, hash: hashOf[s.id], loc: p.title, kind: 'lesson', text: partMd(s.id, p, fixes), jumpIdx: i });
        });
      }
      var qs = EXAM_QUESTIONS[s.id];
      if (qs) {
        qs.forEach(function (item, i) {
          out.push({ sid: s.id, subjLabel: s.label, hash: hashOf[s.id] + '/exam', loc: 'exam:' + (i + 1), kind: 'exam', text: item.q + '\n' + item.a, jumpIdx: i });
        });
      }
    });
    return out;
  }
  function renderRefSearchResults(query) {
    var box = $('clRefResults');
    if (!box) return;
    query = (query || '').trim();
    if (query.length < 2) { box.innerHTML = query ? '<p class="mini">' + esc(T('min2')) + '</p>' : ''; return; }
    var find = LCALC.matcher(query), results = [];
    buildReferenceHaystack().forEach(function (h) {
      var m = find(h.text);
      if (!m) return;
      h.snippetHtml = snipHtml(h.text, m);
      results.push(h);
    });
    var secs = refSections(query); // มาตราจากคลังตัวบท (null = กำลังโหลด แล้ววาดใหม่เอง)
    if (!results.length && !secs) { box.innerHTML = '<p class="mini" role="status">' + esc(T('stLoading')) + '</p>'; return; }
    secs = secs || [];
    if (!results.length && !secs.length) { box.innerHTML = '<p class="mini">' + esc(T('noResult')) + ' "<span data-i18n-skip>' + esc(query) + '</span>"</p>'; return; }
    var shown = results.slice(0, 40);
    box.innerHTML = secs.map(function (x) {
      return '<div class="refres-item"><div class="refres-loc"><span data-i18n-skip>' + esc(LCALC.secLabel(x.code, x.sec.n)) + '</span>' +
        ' <button type="button" class="btn sm lnote-btn" data-refst="' + esc(x.code + ':' + x.sec.n) + '" style="margin-left:6px">' + esc(T('goSee')) + '</button></div>' +
        '<div class="refres-snip" data-i18n-skip>' + esc(cutText(x.sec.t, 140)) + '</div></div>';
    }).join('') + shown.map(function (r, i) {
      var loc = /^exam:/.test(r.loc) ? T('sampleQ', { n: r.loc.slice(5) }) : r.loc;
      return '<div class="refres-item"><div class="refres-loc"><span data-i18n-skip>' + esc(r.subjLabel) + '</span> — ' + (/^exam:/.test(r.loc) ? esc(loc) : '<span data-i18n-skip>' + esc(loc) + '</span>') + ' (' + esc(r.kind === 'exam' ? T('kindExam') : T('kindLesson')) + ')' +
        ' <button type="button" class="btn sm lnote-btn" data-refjump="' + i + '" style="margin-left:6px">' + esc(T('goSee')) + '</button></div>' +
        '<div class="refres-snip" data-i18n-skip>' + r.snippetHtml + '</div></div>';
    }).join('') + (results.length > 40 ? '<p class="mini" style="margin-top:6px">' + esc(T('moreHits', { n: results.length })) + '</p>' : '');
    refShown = shown;
  }
  var refShown = [], refGo = null, refPacks = null, refPacksP = null, refFail = false;
  function refClick(e) {
    var b = e.target.closest && e.target.closest('[data-refjump],[data-refst]');
    if (!b) return;
    if (b.hasAttribute('data-refst')) { planGoto(b.getAttribute('data-refst')); return; }
    refGo = refShown[+b.getAttribute('data-refjump')]; // เปิดต่อใน navigate() หลังวาดวิชาเสร็จ
    location.hash = '#' + refGo.hash;
  }
  function refOpen(subject) {
    var r = refGo;
    refGo = null;
    if (!r || !subject || subject.id !== r.sid) return;
    if (r.kind === 'lesson') { crsOpen(subject, r.jumpIdx); return; }
    var el = $('exq-' + r.jumpIdx);
    if (!el) return;
    fxOpen('ex');
    exStep(r.jumpIdx);
  }
  // ข้อความรอบจุดที่เจอ (~55 ตัวอักษรสองข้าง) + ทำเครื่องหมายคำที่ค้น
  function snipHtml(text, m) {
    var clean = function (t) { return esc(t.replace(/[#*`=\n]+/g, ' ').replace(/\s+/g, ' ')); }, end = m.at + m.len;
    return (m.at > 55 ? '…' : '') + clean(text.slice(Math.max(0, m.at - 55), m.at)).replace(/^\s+/, '') + '<mark>' + clean(text.slice(m.at, end)) + '</mark>' +
      clean(text.slice(end, end + 55)).replace(/\s+$/, '') + (end + 55 < text.length ? '…' : '');
  }
  // ค้นเป็นเลขมาตรา ("ม.150", "ป.พ.พ. 150") → [{code, sec}] จากทุกชุด/ชุดที่ระบุ · ค้นคำ = [] · ชุดยังไม่โหลด = null
  function refSections(query) {
    var sq = LCALC.secQuery(query), ref = sq || (query.length <= 40 && LCALC.parseSectionRef(query));
    if (!ref || (!sq && !ref.code)) return [];
    if (!refPacks) {
      if (!refPacksP) refPacksP = LPACKS.index().then(function (l) {
        return Promise.all(l.map(function (p) { return LPACKS.load(p.code).catch(function () { return null; }); }));
      }).catch(function () { return [null]; }).then(function (ps) {
        refPacks = ps.filter(Boolean); refPacksP = null;
        refFail = refPacks.length < ps.length; // บางชุดโหลดไม่ได้ = ลองใหม่เมื่อพิมพ์ครั้งหน้า
        if ($('clRefSearch').value) renderRefSearchResults($('clRefSearch').value);
      });
      return null;
    }
    return refPacks.filter(function (p) { return sq || p.code === ref.code; })
      .map(function (p) { return { code: p.code, sec: LCALC.findSection(p, ref.n) }; }).filter(function (x) { return x.sec; });
  }

  /* ══════════════════ log กิจกรรม (สำหรับกราฟ 30 วันในแดชบอร์ดเท่านั้น ไม่ใช่แหล่งข้อมูลหลัก) ══════════════════ */
  var ACTIVITY_KEY = 'tanot:barprep:activity';
  function loadActivity() {
    var a = [];
    try { a = JSON.parse(localStorage.getItem(ACTIVITY_KEY)) || []; } catch (e) {}
    return a;
  }
  function logActivity(type) {
    var a = loadActivity();
    a.push({ t: type, ts: Date.now() });
    if (a.length > 500) a = a.slice(a.length - 500);
    try { localStorage.setItem(ACTIVITY_KEY, JSON.stringify(a)); } catch (e) {}
  }

  /* ══════════════════ กล่องยืนยัน/แจ้งเตือนของเว็บเอง (แทน confirm()/alert() ของเบราว์เซอร์) ══════════════════ */
  function showModal(opts) {
    return new Promise(function (resolve) {
      var dlg = $('bpModal');
      $('bpModalTitle').textContent = opts.title || '';
      $('bpModalMsg').textContent = opts.message || '';
      var btnsEl = $('bpModalBtns');
      btnsEl.innerHTML = '';
      var cancelVal = opts.cancelValue !== undefined ? opts.cancelValue : null;
      var done = false;
      function close(val) {
        if (done) return;
        done = true;
        dlg.onclick = null;
        dlg.oncancel = null;
        if (dlg.open) dlg.close();
        resolve(val);
      }
      (opts.buttons || []).forEach(function (b) {
        var btn = document.createElement('button');
        btn.className = 'btn sm' + (b.primary ? ' primary' : '');
        btn.type = 'button';
        btn.textContent = b.label;
        btn.addEventListener('click', function () { close(b.value); });
        btnsEl.appendChild(btn);
      });
      dlg.onclick = function (e) { if (e.target === dlg) close(cancelVal); };
      dlg.oncancel = function (e) { e.preventDefault(); close(cancelVal); };
      dlg.showModal();
    });
  }
  function bpConfirm(message, title) {
    return showModal({
      title: title || T('confirm'),
      message: message,
      cancelValue: false,
      buttons: [
        { label: T('cancel'), value: false },
        { label: T('ok'), value: true, primary: true }
      ]
    }).then(function (v) { return v === true; });
  }

  /* ══════════════════ สนามสอบ & นับถอยหลัง ══════════════════ */
  // ชื่อ = exn_<key> · prep/banned = คีย์ i18n
  var EXAM_TYPES = [
    { key: 'neti1', url: 'https://www.thethaibar.or.th/thaibarweb/', prep: ['pxExamCard', 'pxIdCard', 'pxPen'], banned: ['pxBooks', 'pxPhone', 'pxCalc'] },
    { key: 'neti2', url: 'https://www.thethaibar.or.th/thaibarweb/', prep: ['pxExamCard', 'pxIdCard', 'pxPen'], banned: ['pxBooks', 'pxPhone', 'pxCalc'] },
    { key: 'judge', url: 'https://ojc.coj.go.th/', prep: ['pxExamCard', 'pxIdCard', 'pxQual'], banned: ['pxBooks', 'pxPhone'] },
    { key: 'prosecutor', url: 'https://www3.ago.go.th/', prep: ['pxExamCard', 'pxIdCard', 'pxQual'], banned: ['pxBooks', 'pxPhone'] },
    { key: 'lawyer', url: 'https://lawyerscouncil.or.th/', prep: ['pxExamCard', 'pxIdCard', 'pxTrain'], banned: ['pxBooks', 'pxPhone'] }
  ];
  var EXAM_KEY = 'tanot:barprep:examdates';
  function loadExamDates() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(EXAM_KEY)) || {}; } catch (e) {}
    return d;
  }
  function saveExamDates(d) {
    try { localStorage.setItem(EXAM_KEY, JSON.stringify(d)); } catch (e) {}
  }
  function daysUntil(dateStr) { return window.LawExam.daysLeft(dateStr, Date.now()); }
  function examDay(v) { return v ? dateStr(v + 'T00:00:00') || v : ''; }
  function examCountText(days) { // หน้าแรก
    if (days == null) return T('exSet');
    var n = OME_I18N.number(Math.abs(days));
    return days > 0 ? T(days === 1 ? 'inDay1' : 'inDays', { n: n }) : days === 0 ? T('today') : T('daysAgo', { n: n });
  }
  // ช่วงรับสมัคร — ขึ้นเฉพาะตอนที่ต้องลงมือ: ใกล้เปิด (≤ 30 วัน) = ช่วงวัน · เปิดอยู่ = ถึงวันไหน · นอกนั้นไม่แสดง
  function examApplyText(d) {
    var a = daysUntil(d.applyStart), z = daysUntil(d.applyEnd), SOON = 30, S = { day: 'numeric', month: 'short' };
    var f = function (v, o) { return dateStr(v + 'T00:00:00', o || S); };
    if (a == null && z == null || z != null && z < 0 || a > SOON) return '';
    if (z == null) return T('exApplyFrom', { d: f(d.applyStart) });
    if (a == null || a <= 0) return T('exApplyTo', { d: f(d.applyEnd) });
    return T('exApply', { d: (d.applyStart.slice(0, 7) === d.applyEnd.slice(0, 7) ? f(d.applyStart, { day: 'numeric' }) : f(d.applyStart)) + '–' + f(d.applyEnd) });
  }
  // คุณสมบัติหลักของสนามใหญ่แบบสั้น (ข้อความเต็มอยู่ใน "รายละเอียด")
  function examNeedHtml(key, o) {
    if (!o || key !== 'judge' && key !== 'prosecutor') return '';
    return [[o.neti === 'yes', 'qNeti'], [o.exp >= 2, 'qExp']].map(function (x) {
      return '<span class="' + (x[0] ? 'met' : 'miss') + '">' + icon(x[0] ? 'circle-check' : 'circle-x') + '<span class="sr-only">' + esc(T(x[0] ? 'qMet' : 'qMiss')) + ' </span>' + esc(T(x[1])) + '</span>';
    }).join('');
  }
  // หัวแถว — วาดแยกจากช่องกรอก ช่องวันที่จึงไม่หลุดโฟกัสระหว่างพิมพ์
  function examInfoHtml(key, d) {
    var days = daysUntil(d.examDate), at = d.examDate + 'T00:00:00', ap = days != null && days < 0 ? '' : examApplyText(d);
    return (days == null ? '<span class="exam-leaf none">' + icon('plus') + '<span class="sr-only">' + esc(T('exSet')) + '</span></span>' :
      '<span class="exam-leaf" aria-hidden="true"><i>' + esc(dateStr(at, { month: 'short' })) + '</i><b>' + esc(dateStr(at, { day: 'numeric' })) + '</b></span>') +
      '<span class="exam-hd"><span class="name">' + esc(T('exn_' + key)) + '</span>' + (days == null ? '' : '<span class="sr-only">' + esc(examDay(d.examDate)) + '</span>') +
      (ap ? '<span class="sub">' + esc(ap) + '</span>' : '') + '</span>' +
      (days == null ? '' : '<span class="exam-cd">' + (days > 0 ? '<b>' + esc(OME_I18N.number(days)) + '</b> ' + esc(T(days === 1 ? 'exDay1' : 'exDays')) : esc(examCountText(days))) + '</span>');
  }
  function examQualHtml(key, career) {
    var r = career && evalCareer(career)[key];
    if (!r) return '';
    return [['met', 'circle-check'], ['missing', 'circle-alert'], ['note', 'info']].map(function (k) {
      return (r[k[0]] || []).map(function (m) { return '<li class="' + (k[0] === 'missing' ? 'miss' : k[0]) + '">' + icon(k[1]) + '<span>' + esc(m) + '</span></li>'; }).join('');
    }).join('');
  }
  // หัวแถว + ผลคุณสมบัติของทุกสนาม (เรียกตอนวันที่หรือคุณสมบัติเปลี่ยน — ไม่แตะช่องกรอก ไม่สลับลำดับ)
  function examSync() {
    var dates = loadExamDates(), career = localStorage.getItem(CAREER_KEY) ? readCareer() : null, near = LX.nearest(LX.countdown(dates, EXAM_TYPES.map(function (e) { return e.key; }), [], Date.now()));
    Array.prototype.forEach.call($('bpExamList').children, function (card) {
      var key = card.dataset.key, sum = card.querySelector('[data-exinfo]');
      sum.innerHTML = examInfoHtml(key, dates[key] || {});
      sum.classList.toggle('near', !!near && near.key === key);
      card.querySelector('.exam-need').innerHTML = examNeedHtml(key, career);
      card.querySelector('.exam-q').innerHTML = examQualHtml(key, career);
    });
  }
  var exGo = ''; // สนามที่กดมาจากหน้าแรก = เปิดแถวนั้นให้เลย
  // ลำดับ: สนามที่ตั้งวันแล้วใกล้สุดก่อน → ยังไม่ตั้ง → สอบไปแล้ว
  function renderExams(openKey) {
    var dates = loadExamDates(), wrap = $('bpExamList');
    var opened = Array.prototype.map.call(wrap.querySelectorAll('.exam-card[open]'), function (c) { return c.dataset.key; }).concat(openKey || []);
    var li = function (cls) { return function (k) { return '<li' + cls + '>' + esc(T(k)) + '</li>'; }; };
    var rank = function (k) { var n = daysUntil((dates[k] || {}).examDate); return n == null ? 1e6 : n < 0 ? 1e7 - n : n; };
    wrap.innerHTML = EXAM_TYPES.slice().sort(function (a, b) { return rank(a.key) - rank(b.key); }).map(function (ex) {
      var d = dates[ex.key] || {};
      var inp = function (f) { return '<div class="field"><label for="ex-' + ex.key + '-' + f + '">' + esc(T(f)) + '</label><input type="date" id="ex-' + ex.key + '-' + f + '" data-f="' + f + '" value="' + esc(d[f] || '') + '"></div>'; };
      return '<details class="exam-card" data-key="' + ex.key + '"' + (opened.indexOf(ex.key) >= 0 ? ' open' : '') + '><summary class="list-row" data-exinfo></summary>' +
        '<div class="exam-body"><div class="exam-edit">' + inp('examDate') + inp('applyStart') + inp('applyEnd') + '</div><p class="exam-need"></p>' +
        '<details class="exam-prep disclosure"><summary>' + esc(T('exMore')) + '</summary><ul class="exam-q"></ul>' +
          '<p class="sub-head">' + esc(T('prepSum')) + '</p><ul>' + ex.prep.map(li('')).join('') + ex.banned.map(li(' class="ban"')).join('') + '</ul></details>' +
        '<a class="btn sm exam-link" href="' + ex.url + '" target="_blank" rel="noopener">' + icon('external-link') + ' ' + esc(T('officialLink')) + '</a></div>' +
      '</details>';
    }).join('');
    examSync();
  }
  function examChange(e) {
    var f = e.target.getAttribute('data-f'), card = e.target.closest('.exam-card');
    if (!f || !card) return;
    var dates = loadExamDates(), key = card.dataset.key;
    dates[key] = dates[key] || {};
    dates[key][f] = e.target.value;
    saveExamDates(dates);
    examSync();
  }

  /* ══════════════════ เช็กเส้นทาง 3 สายอาชีพ ══════════════════ */
  var CAREER_KEY = 'tanot:barprep:career';
  function evalCareer(o) {
    var out = {};
    var netiOk = o.neti === 'yes';

    // ผู้พิพากษา
    var judge = { met: [], missing: [] };
    if (netiOk) judge.met.push(T('cNetiBase')); else judge.missing.push(T('cJudgeNoNeti'));
    if (o.exp >= 2) judge.met.push(T('cJudgeExp', { n: o.exp }));
    else judge.missing.push(T('cJudgeLowExp'));
    if (o.master === 'th') judge.met.push(T('cJudgeMasterTh'));
    if (o.master === 'intl') judge.met.push(T('cJudgeMasterIntl'));
    judge.verdict = (netiOk && o.exp >= 2) ? 'go' : (netiOk || o.master !== 'no') ? 'warn' : 'no';

    // อัยการ
    var prosecutor = { met: [], missing: [] };
    if (netiOk) prosecutor.met.push(T('cNetiBase')); else prosecutor.missing.push(T('cNoNeti'));
    if (o.exp >= 2) prosecutor.met.push(T('cProsExp', { n: o.exp }));
    else prosecutor.missing.push(T('cProsLowExp'));
    if (o.master !== 'no') prosecutor.met.push(T('cProsMaster'));
    prosecutor.verdict = (netiOk && o.exp >= 2) ? 'go' : (netiOk || o.master !== 'no') ? 'warn' : 'no';

    // ทนายความ — พ.ร.บ.ทนายความ ม.35 (3): ปริญญาตรีนิติศาสตร์ + สมาชิกเนติบัณฑิตยสภา (ไม่ต้องจบเนติบัณฑิต) · ม.38: ผ่านอบรม หรือฝึกหัดงาน ≥ 1 ปี
    // note = ข้อมูลประกอบ ไม่นับเป็นข้อที่ขาด
    var lawyer = { met: [], missing: [], note: [] };
    if (o.lawyer === 'yes') { lawyer.met.push(T('cHasLicense')); }
    else {
      if (netiOk) lawyer.met.push(T('cLawyerNeti'));
      else lawyer.note.push(T('cLawyerNoNeti'));
      lawyer.missing.push(T('cLawyerNoLicense'));
    }
    lawyer.verdict = o.lawyer === 'yes' ? 'go' : 'warn';

    out.judge = judge; out.prosecutor = prosecutor; out.lawyer = lawyer;
    return out;
  }
  // คุณสมบัติเปลี่ยน = เก็บและแสดงผลที่สนามสอบทันที
  function careerChange() {
    var o = {
      neti: $('bpNeti').value,
      exp: parseFloat($('bpExp').value) || 0,
      master: $('bpMaster').value,
      lawyer: $('bpLawyer').value
    };
    try { localStorage.setItem(CAREER_KEY, JSON.stringify(o)); } catch (e) {}
    careerVals(); examSync();
  }
  function careerVals() {
    Array.prototype.forEach.call(document.querySelectorAll('#clProfile [data-v]'), function (v) { var s = $(v.getAttribute('data-v')); v.textContent = s.options[s.selectedIndex].text; });
  }
  function readCareer() { var o = {}; try { o = JSON.parse(localStorage.getItem(CAREER_KEY)) || {}; } catch (e) {} return o; }
  function loadCareerIntoForm() {
    var o = readCareer();
    if (o.neti) $('bpNeti').value = o.neti;
    if (o.exp != null) $('bpExp').value = o.exp;
    if (o.master) $('bpMaster').value = o.master;
    if (o.lawyer) $('bpLawyer').value = o.lawyer;
    careerVals();
  }

  /* ══════════════════ สมุดโน้ต + Flashcard (spaced repetition ขั้นบันได) ══════════════════
     เก็บใน IndexedDB แทน localStorage (โควตาใหญ่กว่ามาก — หลักร้อย MB ขึ้นไป เทียบกับ
     localStorage ที่มักจำกัดแค่ ~5-10MB ต่อเว็บ) เพราะถ้าผู้ใช้แยกทั้งประมวลกฎหมายหลายฉบับ
     เป็นรายมาตรา ข้อมูลรวมอาจเข้าใกล้เพดานเดิมได้ — ใช้แคชในหน่วยความจำ (notesCache) คู่กัน
     เพื่อให้ loadNotes()/saveNotes() ยังเรียกแบบ synchronous ได้เหมือนเดิมทุกจุดในโค้ด
     (IndexedDB เองเป็น async ล้วน) ลดความเสี่ยงจากการรื้อโค้ดทุกจุดที่แตะโน้ต */
  var NOTES_KEY = 'tanot:barprep:notes'; // ใช้ตรวจ/ย้ายข้อมูลเก่าจาก localStorage ครั้งเดียวเท่านั้น ไม่ใช่แหล่งเก็บหลักอีกต่อไป
  var IDB_NAME = 'tanot-barprep', IDB_VERSION = 1, IDB_STORE = 'notes';
  var notesCache = null;
  var idbOpenPromise = null;
  function openNotesDb() {
    if (idbOpenPromise) return idbOpenPromise;
    idbOpenPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error(T('noIdb'))); return; }
      var req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function (e) { resolve(e.target.result); };
      req.onerror = function () { reject(req.error); };
    });
    return idbOpenPromise;
  }
  function idbGetAllNotes() {
    return openNotesDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function idbReplaceAllNotes(notes) {
    return openNotesDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        var store = tx.objectStore(IDB_STORE);
        store.clear();
        notes.forEach(function (n) { store.put(n); });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  /* ย้ายข้อมูลเก่าจาก localStorage เข้า IndexedDB อัตโนมัติครั้งเดียวตอนเปิดหน้าแรกหลังอัปเดต
     (ถ้ามี) แล้วลบ key เก่าทิ้ง — ผู้ใช้ไม่ต้องทำอะไรเอง โน้ตที่มีอยู่ก่อนหน้าจะยังอยู่ครบ */
  function migrateNotesFromLocalStorage() {
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(NOTES_KEY)); } catch (e) {}
    if (!legacy || !legacy.length) return Promise.resolve();
    return idbGetAllNotes().then(function (existing) {
      if (existing.length) return; // มีข้อมูลใน IndexedDB อยู่แล้ว (เช่นย้ายไปรอบก่อนหน้า) ไม่ต้องย้ายซ้ำ
      return idbReplaceAllNotes(legacy).then(function () {
        try { localStorage.removeItem(NOTES_KEY); } catch (e) {}
      });
    });
  }
  var notesReady = migrateNotesFromLocalStorage().then(function () {
    return idbGetAllNotes();
  }).then(function (all) {
    notesCache = all;
  }).catch(function (e) {
    console.error('เปิด IndexedDB สำหรับสมุดโน้ตไม่สำเร็จ ใช้ localStorage เป็นสำรองชั่วคราว:', e);
    try { notesCache = JSON.parse(localStorage.getItem(NOTES_KEY)) || []; } catch (e2) { notesCache = []; }
  });
  function loadNotes() {
    return notesCache || [];
  }
  function saveNotes(a) {
    notesCache = a;
    idbReplaceAllNotes(a).catch(function (e) { console.error('บันทึกโน้ตลง IndexedDB ไม่สำเร็จ:', e); });
  }
  function noteMsg(key) {
    liveStatus($('bpNoteMsg'), function () { return key ? T(key) : ''; });
    if (key) $('bpNoteQ').setAttribute('aria-invalid', 'true'); else $('bpNoteQ').removeAttribute('aria-invalid');
  }
  function saveNoteForm() {
    var subj = $('bpNoteSubj').value, q = $('bpNoteQ').value, a = $('bpNoteA').value;
    if (!q.trim()) { noteMsg('needQ'); $('bpNoteQ').focus(); return; }
    noteMsg('');
    if (editingNoteId) { updateNote(editingNoteId, subj, q, a); return; }
    addNote(subj, q, a);
    $('bpNoteQ').value = ''; $('bpNoteA').value = '';
    $('clNoteDlg').close();
  }
  /* กล่องเพิ่ม/แก้โน้ต — ปิดระหว่างเพิ่ม = ข้อความที่พิมพ์ค้างยังอยู่ · ปิดระหว่างแก้ = ถามก่อนทิ้งสิ่งที่แก้ */
  function noteOpen() {
    var s = currentSubjectFilter;
    if (!editingNoteId) { if (s) $('bpNoteSubj').value = s.label; noteLabels(); }
    if (!$('clNoteDlg').open) $('clNoteDlg').showModal();
  }
  function noteLabels() {
    $('clNoteDlgHd').textContent = T(editingNoteId ? 'editNote' : 'noteAdd');
    $('bpNoteAdd').textContent = T(editingNoteId ? 'saveEdit' : 'noteSave');
    $('bpNoteCancelEdit').style.display = editingNoteId ? '' : 'none';
    $('clNoteSrc').hidden = !!editingNoteId;
  }
  function noteDirty() {
    var n = editingNoteId && loadNotes().filter(function (x) { return x.id === editingNoteId; })[0];
    return !!n && ($('bpNoteSubj').value !== (n.subj || '') || $('bpNoteQ').value !== (n.q || '') || $('bpNoteA').value !== (n.a || ''));
  }
  function noteClose() {
    var done = function () { if (editingNoteId) cancelEditNote(); $('clNoteDlg').close(); };
    if (!noteDirty()) { done(); return; }
    tanotConfirm(T('noteDrop'), { danger: true, okLabel: T('noteDropOk') }).then(function (ok) { if (ok) done(); });
  }
  function addNote(subj, q, a) {
    if (!q || !q.trim()) return;
    var notes = loadNotes();
    notes.unshift({ id: 'n' + Date.now() + Math.floor(Math.random() * 1000), subj: subj || '', q: q, a: a || '',
      createdAt: Date.now(), srsIdx: -1, dueAt: Date.now() });
    saveNotes(notes);
    logActivity('note');
    renderNoteList();
    renderReviewCount();
  }
  /* ── Auto-flashcard: ดึงคำ/วลีที่ทำ ==เน้น== ไว้ในสรุปเนื้อหาบทเรียนของวิชาหนึ่ง มาเป็นการ์ดหน้า-หลัง
     (หน้าการ์ด = คำที่เน้น, หลังการ์ด = ประโยค/บรรทัดที่คำนั้นปรากฏ ตัด markdown ออกให้อ่านง่าย) */
  function extractHighlightFlashcards(subjectId) {
    var entry = LESSON_CONTENT[subjectId];
    var out = [];
    if (!entry || !entry.parts) return out;
    // คู่คำศัพท์ที่เอกสารให้ไว้ (course.cards — วิชาภาษาอังกฤษ แถว 9g11) = หน้าการ์ดคำอังกฤษ หลังการ์ดคำแปลตามเอกสาร
    (entry.cards || []).forEach(function (c) { out.push({ term: c.q, context: c.a, part: '' }); });
    var fixes = readFixes();
    entry.parts.forEach(function (p) {
      partMd(subjectId, p, fixes).split('\n').forEach(function (line) {
        var re = /==([^=]+)==/g, m;
        while ((m = re.exec(line)) !== null) {
          var term = m[1].trim();
          if (!term) continue;
          var context = line.replace(/^[-*\d.]+\s*/, '').replace(/==/g, '').replace(/\*\*/g, '')
            .replace(/`/g, '').replace(/^#+\s*/, '').trim();
          out.push({ term: term, context: context, part: p.title });
        }
      });
    });
    return out;
  }
  function autoFlashFromHighlights(subject) {
    var status = $('bpAutoFlashStatus');
    if (!subject) { liveStatus(status, function () { return T('pickSubject'); }, 'status err'); return; }
    var items = extractHighlightFlashcards(subject.id);
    if (!items.length) { liveStatus(status, function () { return T('noHighlights'); }, 'status'); return; }
    var notes = loadNotes();
    var existingKeys = {};
    notes.forEach(function (n) { existingKeys[(n.subj || '') + '|' + n.q] = 1; });
    var added = 0;
    items.forEach(function (it) {
      var key = subject.label + '|' + it.term;
      if (existingKeys[key]) return;
      notes.unshift({ id: 'n' + Date.now() + Math.floor(Math.random() * 100000), subj: subject.label,
        q: it.term, a: it.context, createdAt: Date.now(), srsIdx: -1, dueAt: Date.now() });
      existingKeys[key] = 1;
      added++;
    });
    if (added) { saveNotes(notes); logActivity('note'); renderNoteList(); renderReviewCount(); }
    liveStatus(status, function () {
      return added ? T('madeCards', { a: added, n: items.length }) : T('noNewTerms');
    }, 'status ok');
  }
  function deleteNote(id) {
    var n = loadNotes().filter(function (x) { return x.id === id; })[0];
    if (n) tanotConfirmDelete(cutText(n.q, 60)).then(function (ok) {
      if (!ok) return;
      saveNotes(loadNotes().filter(function (x) { return x.id !== id; }));
      if (editingNoteId === id) cancelEditNote();
      renderNoteList();
      renderReviewCount();
    });
  }
  /* เรียงลำดับตามเลขมาตราที่แยกได้จากคำถาม (รองรับเลขไทย/เลขอารบิก, มาตราย่อยแบบ "9/1",
     และมาตราแทรกท้าย ทวิ/ตรี/จัตวา/... ) — โน้ตที่ไม่ได้อยู่ในรูปแบบ "มาตรา <เลข>" เรียงไว้ท้ายกลุ่ม
     ตามลำดับเดิม (ไม่ปนกับมาตราที่เรียงเลขได้) */
  var MATRA_SUFFIX_ORDER = { '': 0, 'ทวิ': 1, 'ตรี': 2, 'จัตวา': 3, 'เบญจ': 4, 'ฉ': 5, 'สัตต': 6, 'อัฏฐ': 7, 'นว': 8, 'ทศ': 9 };
  var THAI_DIGIT_MAP = { '๐': '0', '๑': '1', '๒': '2', '๓': '3', '๔': '4', '๕': '5', '๖': '6', '๗': '7', '๘': '8', '๙': '9' };
  function thaiDigitsToArabic(s) {
    return String(s).replace(/[๐-๙]/g, function (c) { return THAI_DIGIT_MAP[c]; });
  }
  function matraSortKey(q) {
    var m = /มาตรา\s*([0-9๐-๙]+)(?:\s*\/\s*([0-9๐-๙]+))?(?:\s*(ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ))?/.exec(q || '');
    if (!m) return null;
    var main = parseInt(thaiDigitsToArabic(m[1]), 10) || 0;
    var sub = m[2] ? parseInt(thaiDigitsToArabic(m[2]), 10) : 0;
    var suf = MATRA_SUFFIX_ORDER[m[3] || ''] || 0;
    return main * 100000 + sub * 100 + suf;
  }
  var editingNoteId = null;
  function startEditNote(id) {
    var n = loadNotes().filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    editingNoteId = id;
    noteMsg('');
    $('bpNoteSubj').value = n.subj || '';
    $('bpNoteQ').value = n.q || '';
    $('bpNoteA').value = n.a || '';
    noteLabels();
    ocrShow(false);
    noteOpen();
  }
  function cancelEditNote() {
    editingNoteId = null;
    noteMsg('');
    $('bpNoteQ').value = ''; $('bpNoteA').value = '';
    if (currentSubjectFilter) $('bpNoteSubj').value = currentSubjectFilter.label; // วิชาของโน้ตที่เพิ่งแก้ไม่ค้างไปโน้ตใหม่
    noteLabels();
  }
  function updateNote(id, subj, q, a) {
    if (!q || !q.trim()) return;
    var notes = loadNotes();
    var n = notes.filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    n.subj = subj || ''; n.q = q; n.a = a || '';
    saveNotes(notes);
    cancelEditNote();
    $('clNoteDlg').close();
    renderNoteList();
    renderReviewCount();
  }
  /* แสดงพื้นที่จัดเก็บจริงที่เว็บนี้ใช้ในเบราว์เซอร์ (ตัวเลขจริงจาก browser ไม่ใช่ค่าประมาณ)
     ผ่าน Storage API — ครอบคลุมทั้ง IndexedDB/localStorage/cache รวมกันทั้ง origin นี้ */
  function renderStorageInfo() {
    var el = $('bpStorageInfo');
    if (!el) return;
    if (!navigator.storage || !navigator.storage.estimate) {
      el.textContent = T('noStorageInfo');
      return;
    }
    navigator.storage.estimate().then(function (est) {
      var fmtMB = function (bytes) { return (bytes / 1048576).toFixed(bytes < 1048576 ? 2 : 1); };
      el.textContent = T('storageUsed', { u: fmtMB(est.usage || 0), q: fmtMB(est.quota || 0) });
    }).catch(function () { el.textContent = ''; });
  }
  // ปีเดียวกับวันนี้ = ไม่แสดงปี
  function shortDate(t) { return dateStr(t, { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : '2-digit' }); }
  function renderNoteList() {
    var notes = loadNotes();
    if (currentSubjectFilter) notes = notes.filter(function (n) { return noteMatchesSubject(n, currentSubjectFilter); });
    var el = $('bpNoteList');
    if (!notes.length) { el.innerHTML = '<p class="note-empty">' + esc(T('noNotes')) + '</p>'; renderStorageInfo(); return; }
    /* จัดกลุ่มตามวิชา/หมวด เพื่อให้มีปุ่ม "ลบทั้งหมด" ต่อกลุ่ม — สำคัญมากเมื่อเพิ่งใช้
       "แบ่งเป็นรายมาตรา" แล้วได้โน้ตทีเดียวหลายสิบรายการในวิชาเดียวกัน */
    var groups = [], byKey = {};
    notes.forEach(function (n) {
      var key = n.subj || '';
      if (!byKey[key]) { byKey[key] = { subj: key, items: [] }; groups.push(byKey[key]); }
      byKey[key].items.push(n);
    });
    groups.forEach(function (g) {
      /* decorate-sort-undecorate: ห่อด้วย wrapper แยกต่างหาก ไม่แตะ object โน้ตตัวจริงเลย —
         สำคัญเพราะตอนนี้ loadNotes() คืน object เดียวกับที่แคชไว้ (ไม่ใช่ parse ใหม่ทุกครั้ง
         แบบตอนใช้ localStorage) ถ้าไปเติมฟิลด์ลง object ตรงๆ จะรั่วไหลลง IndexedDB ถาวรได้ */
      var decorated = g.items.map(function (n, i) { return { n: n, i: i, k: matraSortKey(n.q) }; });
      decorated.sort(function (a, b) {
        if (a.k === null && b.k === null) return a.i - b.i;
        if (a.k === null) return 1;
        if (b.k === null) return -1;
        return a.k - b.k || (a.i - b.i);
      });
      g.items = decorated.map(function (d) { return d.n; });
    });
    var now = Date.now(), only = groups.length === 1 && currentSubjectFilter && groups[0].subj === currentSubjectFilter.label;
    noteOrder = [];
    // จุดหน้าแถว = ถึงกำหนดทบทวน · แตะ = เปิดโน้ตเต็มหน้า (วันทบทวนและปุ่มลบอยู่ในนั้น)
    el.innerHTML = groups.map(function (g) {
      return (only ? '' : '<li class="note-group-hd"><h3' + (g.subj ? ' data-i18n-skip' : '') + '>' + esc(g.subj || T('noSubj')) + '</h3><span class="mini">' + esc(T('nNotes', { n: g.items.length })) + '</span></li>') +
      g.items.map(function (n) {
        noteOrder.push(n.id);
        var due = n.dueAt <= now;
        return '<li class="note-item" data-id="' + n.id + '"><button type="button" class="list-row note-open" data-nopen="' + n.id + '"><i class="due' + (due ? ' on' : '') + '" aria-hidden="true"></i><span class="q" data-i18n-skip>' + esc(n.q) + '</span>' +
          (due ? '<span class="sr-only">' + esc(T('dueLbl')) + '</span>' : '') + '</button></li>';
      }).join('');
    }).join('');
    renderStorageInfo();
    if (fx.mode === 'note') renderNoteView();
  }
  var noteOrder = [], noteAt = ''; // ลำดับโน้ตตามรายการ · id ที่เปิดอยู่
  function renderNoteView() {
    var n = loadNotes().filter(function (x) { return x.id === noteAt; })[0], i = noteOrder.indexOf(noteAt);
    if (!n || i < 0) { fxClose(true); return; }
    $('clNoteBody').innerHTML = '<div class="fx-q"><h2 class="note-h" data-i18n-skip>' + esc(n.q) + '</h2>' + (n.a ? '<div class="txt" data-i18n-skip>' + esc(n.a) + '</div>' : '') +
      '<p class="sub">' + esc(n.dueAt <= Date.now() ? T('dueLbl') : T('nextReview') + shortDate(n.dueAt)) + '</p></div>' +
      '<div class="fx-bot"><div class="fx-row">' + fxStep('data-nstep="-1"', 'prev', 'chevron-left', !i) + '<button type="button" class="btn note-edit" data-edit="' + n.id + '">' + esc(T('noteEditBtn')) + '</button>' +
      fxStep('data-nstep="1"', 'next', 'chevron-right', i === noteOrder.length - 1) + '</div></div>';
    $('clNoteDelAll').hidden = loadNotes().filter(function (x) { return (x.subj || '') === (n.subj || ''); }).length < 2;
  }
  function bindNotes() {
    $('bpNoteList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-nopen]'); if (!b) return;
      noteAt = b.getAttribute('data-nopen'); fxOpen('note');
    });
    $('clNoteBody').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-edit')) startEditNote(b.getAttribute('data-edit'));
      else { noteAt = noteOrder[noteOrder.indexOf(noteAt) + +b.getAttribute('data-nstep')]; renderNoteView(); $('viewNotes').scrollTop = 0; }
    });
    $('clNoteMenu').addEventListener('click', function (e) {
      var b = e.target.closest('[data-nact]'); if (!b) return;
      this.close();
      if (b.getAttribute('data-nact') === 'del') { deleteNote(noteAt); return; }
      var n = loadNotes().filter(function (x) { return x.id === noteAt; })[0];
      if (n) deleteNotesBySubject(n.subj || '');
    });
  }
  function deleteNotesBySubject(subj) {
    var notes = loadNotes();
    var match = notes.filter(function (n) { return (n.subj || '') === subj; });
    if (!match.length) return;
    var label = subj || T('noSubj');
    bpConfirm(T('confirmDelAll', { n: match.length, s: label }), T('delWhole')).then(function (ok) {
      if (!ok) return;
      if (editingNoteId && match.some(function (n) { return n.id === editingNoteId; })) cancelEditNote();
      saveNotes(loadNotes().filter(function (n) { return (n.subj || '') !== subj; }));
      renderNoteList();
      renderReviewCount();
    });
  }
  function dueNotes() {
    var now = Date.now();
    var notes = loadNotes();
    if (currentSubjectFilter) notes = notes.filter(function (n) { return noteMatchesSubject(n, currentSubjectFilter); });
    return notes.filter(function (n) { return n.dueAt <= now; });
  }
  function renderReviewCount() {
    var n = dueNotes().length, card = $('clRevCard');
    $('bpReviewBtn').innerHTML = n ? '<b data-i18n-skip>' + esc(dueNotes()[0].q) + '</b><span class="rv-row"><small>' + esc(T('reviewN', { n: OME_I18N.number(n) })) + '</small><span class="go">' + icon('play') + '</span></span>' : '';
    card.toggleAttribute('data-more', n > 1);
    card.hidden = !n && fx.mode !== 'review'; // ไม่มีการ์ดถึงกำหนด = ไม่มีกล่อง
  }
  /* ══════════════════ ตารางทบทวน — โมเดล FSRS ══════════════════
     ตัวคำนวณอยู่ใน fsrs.js (ไฟล์กลาง ใช้ร่วมกับหน้าภาษาและหน้าทบทวนวันนี้) — ชื่อฟังก์ชันเดิมคงไว้ให้โค้ดส่วนอื่นเรียกได้เหมือนเดิม */
  function fsrsSchedule(n, rating) { return window.TanotFSRS.schedule(n, rating); }
  var reviewQueue = [], reviewIdx = 0;
  function startReview() {
    reviewQueue = dueNotes();
    reviewIdx = 0;
    if (!reviewQueue.length) { renderReviewCount(); return; } // ทบทวนไปแล้วจากหน้าอื่น
    fxOpen('review');
    renderReviewCard();
    renderReviewCount();
    if ($('bpFlashCard')) $('bpFlashCard').focus({ preventScroll: true });
  }
  function renderReviewCard() {
    var area = $('bpReviewArea');
    if (reviewIdx >= reviewQueue.length) {
      area.innerHTML = '<div class="fx-card rv-done" role="status">' + icon('circle-check') + '<b>' + esc(T('allReviewed')) + '</b></div>';
      $('clFxT').innerHTML = $('clFxR').textContent = '';
      reviewQueue = []; reviewIdx = 0;
      renderReviewCount(); renderNoteList();
      return;
    }
    var n = reviewQueue[reviewIdx];
    // ปุ่มให้คะแนนขึ้นหลังเปิดคำตอบ (CSS .flash-card.show + .flash-btns) · ค่า 1–4 = FSRS เดิม
    $('clFxT').innerHTML = ticksTo(reviewIdx, reviewQueue.length);
    $('clFxR').textContent = (reviewIdx + 1) + '/' + reviewQueue.length;
    $('clFxR').setAttribute('aria-label', T('cardNo', { i: reviewIdx + 1, n: reviewQueue.length }));
    area.innerHTML =
      '<div class="stat-card flash-card fx-card" id="bpFlashCard" role="button" tabindex="0" aria-expanded="false" data-i18n-skip><div class="q">' + esc(n.q) + '</div>' +
      '<div class="a">' + esc(n.a || T('noExtra')) + '</div></div>' +
      '<div class="fx-bot"><div class="fx-row"><button class="btn primary" id="bpFlashShow" type="button">' + esc(T('reveal')) + '</button></div>' +
      '<div class="fx-row even flash-btns">' + ['Again', 'Hard', 'Good', 'Easy'].map(function (k) {
        return '<button class="btn' + (k === 'Good' ? ' primary' : '') + '" id="bpFlash' + k + '" type="button">' + esc(T('fs' + k)) + '</button>';
      }).join('') + '</div></div>';
    var card = $('bpFlashCard'), flip = function () { card.setAttribute('aria-expanded', String(card.classList.toggle('show'))); };
    card.addEventListener('click', flip);
    $('bpFlashShow').addEventListener('click', function () { flip(); card.focus({ preventScroll: true }); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) flip(); } });
    ['Again', 'Hard', 'Good', 'Easy'].forEach(function (k, i) { $('bpFlash' + k).addEventListener('click', function () { answerCard(n, i + 1); }); });
  }
  function answerCard(n, rating) {
    var notes = loadNotes();
    var rec = null;
    for (var i = 0; i < notes.length; i++) { if (notes[i].id === n.id) { rec = notes[i]; break; } }
    if (rec) {
      var upd = fsrsSchedule(rec, rating);
      rec.stability = upd.stability; rec.difficulty = upd.difficulty; rec.reps = upd.reps;
      rec.lapses = upd.lapses; rec.lastReview = upd.lastReview; rec.dueAt = upd.dueAt; rec.srsIdx = upd.srsIdx;
      saveNotes(notes);
      logActivity('review');
      if (window.LearnCore) window.LearnCore.award('law', window.LearnCore.XP_PER_REVIEW);
    }
    reviewIdx++;
    renderReviewCard();
    if ($('bpFlashCard')) $('bpFlashCard').focus({ preventScroll: true });
  }

  /* ══════════════════ ฝึกเขียนตอบจับเวลา ══════════════════ */
  var WRITING_KEY = 'tanot:barprep:writing';
  function loadWriting() {
    var a = [];
    try { a = JSON.parse(localStorage.getItem(WRITING_KEY)) || []; } catch (e) {}
    return a;
  }
  function saveWriting(a) {
    try { localStorage.setItem(WRITING_KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
  }
  // ตัดข้อความให้สั้นโดยไม่ตัดกลางคำ (Intl.Segmenter · ไม่มี = ช่องว่างล่าสุด แล้วเลี่ยงสระ/วรรณยุกต์)
  function cutText(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    var at = 0;
    if (window.Intl && Intl.Segmenter) {
      var it = new Intl.Segmenter('th', { granularity: 'word' }).segment(s.slice(0, n + 40))[Symbol.iterator](), x;
      while (!(x = it.next()).done && x.value.index <= n) at = x.value.index;
    } else at = s.lastIndexOf(' ', n);
    if (at < n / 2) { at = n; while (at > 1 && /[ัิ-ฺ็-๎]/.test(s.charAt(at))) at--; }
    return s.slice(0, at).trim() + '…';
  }
  function subjCell(subj) { return subj && subj !== '(ไม่ระบุวิชา)' ? '<span data-i18n-skip>' + esc(subj) + '</span>' : esc(T('noSubj')); }
  var wrTimer = null, wrTotalSec = 0, wrRemainSec = 0, wrStartTs = 0, wrStopTs = 0, wrId = ''; // wrId = คีย์ลายมือของรอบนี้ 'w|<id>' และ id ของแถวประวัติ · wrStopTs 0 = ยังจับเวลาอยู่
  function fmtClock(sec) {
    var neg = sec < 0; sec = Math.abs(sec);
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (neg ? '+' : '') + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function wrElapsed() { return Math.max(0, Math.round(((wrStopTs || Date.now()) - wrStartTs) / 1000)); }
  function wrForm(open) { $('bpWrForm').hidden = !open; $('bpWrNew').setAttribute('aria-expanded', String(open)); }
  function startWriting() {
    if (!$('bpWrAnswer').value.trim() && !(wrId && hasInk('w|' + wrId))) { beginWriting(); return; }
    tanotConfirm(T('wrAgainAsk'), { danger: true, okLabel: T('wrAgainOk') }).then(function (ok) { if (ok) beginWriting(); });
  }
  function beginWriting() {
    var mins = parseFloat($('bpWrMin').value) || 15;
    penEnd();
    if (wrId && hasInk('w|' + wrId)) penDrop('w|' + wrId); // ยืนยันล้างแล้วใน startWriting
    wrTotalSec = mins * 60; wrRemainSec = wrTotalSec; wrStartTs = Date.now(); wrStopTs = 0;
    wrId = 'w' + wrStartTs;
    $('bpWrAnswer').value = '';
    wrOpenBox();
    wrKeep();
    $('bpWrStart').disabled = true; $('bpWrStop').disabled = false;
    tickWriting();
    wrTimer = setInterval(tickWriting, 1000);
  }
  // รอบที่ยังไม่บันทึกอยู่ใน tanot:law:ui.wr (ต่อเครื่อง) — ปิดหน้าไปแล้วคำตอบกับลายมือยังกลับมาบันทึกได้
  function wrKeep() {
    if (!wrId) return;
    saveLawUi({ wr: { id: wrId, at: wrStartTs, stop: wrStopTs || Date.now(), min: wrTotalSec / 60, subj: $('bpWrSubj').value, q: $('bpWrPrompt').value, a: $('bpWrAnswer').value } });
  }
  function wrRestore() {
    var w = lawUi().wr;
    if (wrId || !w || typeof w !== 'object' || !/^w\d+$/.test(w.id) || !(w.at > 0)) return;
    if (!String(w.a || '').trim() && !hasInk('w|' + w.id)) { saveLawUi({ wr: null }); return; }
    wrId = w.id; wrStartTs = w.at; wrStopTs = Math.max(w.at, +w.stop || 0); wrTotalSec = (+w.min || 15) * 60;
    $('bpWrMin').value = wrTotalSec / 60; $('bpWrPrompt').value = w.q || ''; $('bpWrAnswer').value = w.a || '';
    $('bpWrSubj').value = w.subj || '';
    wrOpenBox(); wrForm(true); tickWriting(); wrSubjSync();
  }
  function wrSubjSync() {
    var s = currentSubjectFilter;
    if (!wrId) $('bpWrSubj').value = s ? s.label : '';
    $('bpWrSubjF').hidden = !!s && $('bpWrSubj').value === s.label;
  }
  // ช่องตอบ: เขียนมือ/แป้นพิมพ์ ใช้กระดาษและเครื่องมือชุดเดียวกับข้อสอบ
  function wrAns() {
    if (!wrId) return;
    var ink = ansMode() === 'ink', key = 'w|' + wrId, typed = $('bpWrAnswer').value;
    $('bpWrBar').innerHTML = ansBarHtml();
    $('bpWrAnswer').hidden = ink;
    $('bpWrInk').innerHTML = ansBoxHtml(key, typed.trim() ? typed : '', '');
    penMount($('bpWrInk'));
  }
  function wrOpenBox() {
    $('bpWrTimerBox').style.display = '';
    wrAns();
    $('bpWrChecklist').innerHTML =
      '<li><label><input type="checkbox" id="bpChkMatra"> ' + esc(T('chkMatra')) + '</label></li>' +
      '<li><label><input type="checkbox" id="bpChkDika"> ' + esc(T('chkDika')) + '</label></li>' +
      '<li><label><input type="checkbox" id="bpChkComplete"> ' + esc(T('chkComplete')) + '</label></li>';
  }
  function tickWriting() {
    wrRemainSec = wrTotalSec - wrElapsed();
    var el = $('bpWrTimerNum');
    el.textContent = fmtClock(wrRemainSec);
    el.className = 'timer-num' + (wrRemainSec < 0 ? ' over' : wrRemainSec < wrTotalSec * 0.2 ? ' warn' : '');
  }
  function stopWriting() {
    if (wrTimer) { clearInterval(wrTimer); wrStopTs = Date.now(); wrTimer = null; wrKeep(); }
    $('bpWrStart').disabled = false; $('bpWrStop').disabled = true;
  }
  function saveWritingResult() {
    stopWriting();
    penFlush();
    var checklist = {
      matra: !!($('bpChkMatra') && $('bpChkMatra').checked),
      dika: !!($('bpChkDika') && $('bpChkDika').checked),
      complete: !!($('bpChkComplete') && $('bpChkComplete').checked)
    };
    var rec = {
      id: wrId || 'w' + Date.now(), subj: $('bpWrSubj').value || '(ไม่ระบุวิชา)', prompt: $('bpWrPrompt').value,
      answer: $('bpWrAnswer').value, minutes: parseFloat($('bpWrMin').value) || 15,
      elapsedSec: wrElapsed(), checklist: checklist, ts: Date.now()
    };
    var all = loadWriting(); all.unshift(rec);
    if (!saveWriting(all)) { tanotToast(T('wrSaveFail'), 'err'); return; } // เก็บไม่ได้ = คำตอบยังอยู่ในช่อง
    logActivity('writing');
    wrId = ''; saveLawUi({ wr: null }); wrSubjSync();
    $('bpWrAnswer').value = ''; $('bpWrInk').innerHTML = '';
    $('bpWrTimerBox').style.display = 'none';
    wrForm(false);
    renderWritingHistory();
  }
  function wrName(w) { return cutText(w.prompt, 60) || (w.subj && w.subj !== '(ไม่ระบุวิชา)' ? w.subj + ' · ' : '') + dateStr(w.ts); }
  function deleteWriting(id) {
    var w = loadWriting().filter(function (x) { return x.id === id; })[0];
    if (w) tanotConfirmDelete(wrName(w)).then(function (ok) {
      if (!ok) return;
      saveWriting(loadWriting().filter(function (x) { return x.id !== id; }));
      penDrop('w|' + id);
      renderWritingHistory();
    });
  }
  function wrTime(w) { return fmtClock(w.elapsedSec).replace('+', '') + ' / ' + T('nMin', { n: w.minutes }); }
  // เนื้อในแถวประวัติ: โจทย์ + คำตอบที่พิมพ์ + ลายมือ (วาดตอนเปิดแถว)
  function wrFill(row) {
    var id = row.getAttribute('data-wview'), w = loadWriting().filter(function (x) { return x.id === id; })[0], c = w && w.checklist || {}, ink = hasInk('w|' + id);
    if (!w) return;
    var body = row.querySelector('.disclosure-body');
    body.innerHTML = '<p class="mini">' + (currentSubjectFilter ? '' : subjCell(w.subj) + ' · ') + esc(wrTime(w) + ' · ' + T('thChk') + ' ' + [c.matra, c.dika, c.complete].filter(Boolean).length + '/3') + '</p>' +
      (w.prompt ? '<h3 class="sub-head">' + esc(T('writePick')) + '</h3><p class="wr-txt" data-i18n-skip>' + esc(w.prompt) + '</p>' : '') +
      '<h3 class="sub-head">' + esc(T('wrMine')) + '</h3>' + (w.answer || !ink ? '<p class="wr-txt" data-i18n-skip>' + esc(w.answer || '—') + '</p>' : '') + (ink ? inkHtml('w|' + id, true) : '') +
      '<div class="note-actions"><button type="button" class="btn sm ghost note-del" data-wdel="' + esc(id) + '">' + icon('trash-2') + ' ' + esc(T('del')) + '</button></div>';
    penMount(body);
  }
  function renderWritingHistory() {
    var all = loadWriting();
    if (currentSubjectFilter) all = all.filter(function (w) { return (w.subj || '').indexOf(currentSubjectFilter.label) !== -1; });
    $('bpWrEmpty').hidden = !!all.length;
    $('bpWrList').innerHTML = all.map(function (w) {
      return '<details class="note-row disclosure" data-wview="' + esc(w.id) + '"><summary><span class="q"' + (w.prompt ? ' data-i18n-skip' : '') + '>' + esc(cutText(w.prompt, 60) || T('wrNoQ')) + '</span>' +
        '<span class="due">' + esc(shortDate(w.ts)) + '</span></summary><div class="disclosure-body"></div></details>';
    }).join('');
  }

  /* ══════════════════ นำเข้าข้อความ (ถ่ายรูป OCR หรือไฟล์จาก Drive) → ตรวจทาน → บันทึกโน้ต ══════════════════
     ใช้ชุด element เดียวกัน (#bpOcrText/#bpOcrSubj/#bpOcrSave) ไม่ว่าข้อความจะมาจากไหน
     เพื่อให้ผู้ใช้ตรวจทานก่อนบันทึกเป็นโน้ตเสมอ (สำคัญมากกับเลขมาตรา/เลขฎีกา) */
  /* ตัดข้อความหัวกระดาษ/ลายน้ำ/บล็อกลงนามที่ไม่ใช่เนื้อหากฎหมายจริงออกก่อนให้ตรวจทาน —
     "สำนักงานคณะกรรมการกฤษฎีกา" แทรกซ้ำแทบทุกบรรทัดในเอกสารจาก krisdika.go.th (ทั้งสะกด
     แบบสระอำผสมและสระอำ+นิคหิตแยกตัว) และท้ายแต่ละฉบับมักมี "ผู้รับสนองพระบรมราชโองการ
     <ชื่อนายกฯ> นายกรัฐมนตรี" ซึ่งชื่อเปลี่ยนไปตามแต่ละฉบับ ไม่ใช่เนื้อหามาตราที่ต้องท่องจำ */
  function stripBoilerplate(text) {
    if (!text) return text;
    var out = text;
    out = out.replace(/ส(?:ำ|ํา)นักงานคณะกรรมการกฤษฎีกา/g, ' ');
    out = out.replace(/ผู้รับสนองพระบรมราชโองการ[\s\S]{0,60}?นายกรัฐมนตรี/g, ' ');
    /* เลขหน้าที่เหลืออยู่โดดๆ บนบรรทัดของตัวเอง (เช่น "- ๘ -") หลังตัดลายน้ำออกแล้ว —
       จำกัดเฉพาะบรรทัดที่มีแค่รูปแบบนี้ล้วนๆ กันไปเผลอตัดเนื้อหาจริงที่บังเอิญมีขีดคั่น */
    out = out.replace(/(^|\n)[ \t]*[-–—][ \t]*[๐-๙0-9]+[ \t]*[-–—][ \t]*(?=\n|$)/g, '$1');
    out = out.replace(/[ \t]+/g, ' ');
    out = out.replace(/^[ \t]+|[ \t]+$/gm, ''); // เทรนช่องว่างที่เหลือต้น/ท้ายบรรทัดก่อน — ทำให้บรรทัดที่เหลือแค่ช่องว่าง (จากลายน้ำที่ตัดไปแล้ว) กลายเป็นบรรทัดว่างจริงๆ
    out = out.replace(/\n{3,}/g, '\n\n'); // จากนั้นยุบบรรทัดว่างติดกันตั้งแต่ 3 บรรทัดขึ้นไปให้เหลือ 1 บรรทัดว่างคั่น
    return out.trim();
  }
  /* ล้างข้อความหัวกระดาษ/ลายน้ำ/เลขหน้าออกจากโน้ตที่บันทึกไว้แล้วก่อนหน้านี้ (ก่อนที่ระบบ
     จะตัดให้อัตโนมัติตอนนำเข้า) — ผู้ใช้กดเองทีเดียว ไม่รันอัตโนมัติเพราะแก้ข้อมูลที่มีอยู่แล้ว */
  function cleanExistingNotes() {
    var notes = loadNotes();
    var changed = 0;
    notes.forEach(function (n) {
      var q2 = stripBoilerplate(n.q), a2 = stripBoilerplate(n.a);
      if (q2 !== n.q || a2 !== n.a) { n.q = q2; n.a = a2; changed++; }
    });
    saveNotes(notes);
    renderNoteList();
    renderReviewCount();
    var status = $('bpCleanNotesStatus');
    liveStatus(status, function () { return changed ? T('cleaned', { n: changed }) : T('nothingToClean'); });
  }
  function ocrShow(on) {
    $('clOcrForm').hidden = !on; $('clNoteForm').hidden = on;
    if (on) return;
    liveStatus($('bpOcrStatus'), null, '');
    $('bpOcrPreview').style.display = 'none';
  }
  function showTextForReview(text, subjHint, statusMsg) {
    text = stripBoilerplate(text);
    liveStatus($('bpOcrStatus'), function () { return statusMsg || T('ocrDone'); }, 'status ok');
    if (subjHint && !$('bpOcrSubj').value) $('bpOcrSubj').value = subjHint;
    $('bpOcrText').value = text || '';
    $('bpMatraSplitWrap').style.display = 'none';
    ocrShow(true);
    if (route.view === 'notes') noteOpen(); // อ่านเสร็จหลังปิดกล่อง = เปิดให้ตรวจทาน
  }

  /* ══════════════════ แบ่งข้อความยาว (เช่น ทั้งประมวลกฎหมาย) ออกเป็นรายมาตรา ══════════════════
     หา "มาตรา <เลข>" ทุกจุดในข้อความ แล้วตัดเป็นช่วงๆ ระหว่างจุดที่พบ — ใช้ได้ดีกับข้อความ
     ที่แยกมาจากตัวบทกฎหมายจริง แต่ถ้าเนื้อหาในมาตราหนึ่งอ้างอิงถึงเลขมาตราอื่น (เช่น
     "ตามมาตรา 420") จุดอ้างอิงนั้นจะถูกนับเป็นจุดแบ่งไปด้วย — ต้องให้ผู้ใช้เลือก/ตรวจทาน
     ก่อนบันทึกเสมอ ไม่บันทึกอัตโนมัติ */
  function splitByMatra(text) {
    var numPart = '([๐-๙0-9]+(?:\\s*\\/\\s*[๐-๙0-9]+)?(?:\\s*(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ))?)';
    function toSections(hits) {
      var out = [];
      for (var i = 0; i < hits.length; i++) {
        var start = hits[i].idx;
        var end = i + 1 < hits.length ? hits[i + 1].idx : text.length;
        var chunk = text.slice(start, end).trim();
        if (chunk) out.push({ num: hits[i].num, text: chunk });
      }
      return out;
    }
    /* โหมดเข้มงวด: นับเฉพาะ "มาตรา" ที่ขึ้นต้นบรรทัดใหม่ (หรือต้นข้อความ) — เอกสารกฎหมายจริง
       ขึ้นบรรทัด/ย่อหน้าใหม่ทุกมาตราเสมอ ส่วนการอ้างอิงมาตราอื่นกลางเนื้อหา (เช่น รายการ
       "(๑) มาตรา ๙ ... ให้แก้เป็น ...") จะไม่ได้อยู่ต้นบรรทัด จึงกรองออกไปเองโดยไม่ต้องเดา */
    var lineStartRe = new RegExp('(^|\\n)[ \\t]*มาตรา\\s*' + numPart, 'g');
    var strictHits = [], m;
    while ((m = lineStartRe.exec(text))) {
      strictHits.push({ idx: m.index + m[0].indexOf('มาตรา'), num: m[2].replace(/\s+/g, '') });
    }
    if (strictHits.length >= 2) return toSections(strictHits);
    /* โหมดกว้าง (สำรอง): ใช้เมื่อข้อความไม่มีการขึ้นบรรทัดใหม่เลย (เช่น ข้อความที่ดึงจาก PDF
       บางไฟล์ที่ไม่มีข้อมูลตำแหน่งบรรทัดชัดเจน) — สแกนหาทุกจุดที่มีคำว่า "มาตรา"+เลข แทน
       แม่นยำน้อยกว่าโหมดเข้มงวด ต้องตรวจทานพรีวิวก่อนบันทึกเสมอ */
    var looseRe = new RegExp('มาตรา\\s*' + numPart, 'g');
    var looseHits = [], m2;
    while ((m2 = looseRe.exec(text))) looseHits.push({ idx: m2.index, num: m2[1].replace(/\s+/g, '') });
    if (looseHits.length < 2) return [];
    return toSections(looseHits);
  }
  var matraSections = [];
  function renderMatraPreview(sections) {
    matraSections = sections;
    var list = $('bpMatraList');
    list.innerHTML = sections.map(function (s, i) {
      var snip = s.text.replace(/^มาตรา\s*[๐-๙0-9\/\s]+(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ)?\s*/, '').slice(0, 70);
      return '<li><label><input type="checkbox" checked data-mi="' + i + '">' +
        '<span class="mnum" data-i18n-skip>' + esc(T('section')) + esc(s.num) + '</span> <span class="msnip" data-i18n-skip title="' + esc(snip) + '">' + esc(snip) + (s.text.length > 70 ? '…' : '') + '</span>' +
        '</label></li>';
    }).join('');
    liveStatus($('bpMatraSplitStatus'), function () { return T('foundSections', { n: sections.length }); });
    $('bpMatraSplitWrap').style.display = '';
    $('bpMatraSplitWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function bindOcr() {
    $('bpOcrDrop').addEventListener('click', function () { $('bpOcrFile').click(); });
    $('bpOcrCancel').addEventListener('click', function () { resetOcrUi(null); });
    $('bpOcrFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f);
      var img = $('bpOcrPreview'); img.src = url; img.style.display = '';
      var status = $('bpOcrStatus');
      liveStatus(status, function () { return T('ocrBusy'); }, 'status');
      if (!window.Tesseract) { liveStatus(status, function () { return T('ocrLoadFail'); }, 'status err'); return; }
      /* ใช้ TanotFileReader.readImageFile() (file-reader.js) แทนเรียก Tesseract ตรงๆ — เตรียมภาพก่อน
         OCR (ขยายภาพเล็ก, ยืดคอนทราสต์, แปลงขาวดำด้วย Otsu, เคารพ EXIF orientation) ช่วยให้อ่านแม่นขึ้น */
      var ocrPromise = window.TanotFileReader
        ? window.TanotFileReader.readImageFile(f, { onProgress: function () {
            liveStatus(status, function () { return T('ocrBusy'); });
          } })
        : window.Tesseract.recognize(f, 'tha+eng', {
            logger: function (m) {
              if (m.status === 'recognizing text') {
                status.textContent = T('ocrPct', { p: Math.round((m.progress || 0) * 100) });
              }
            }
          }).then(function (result) { return (result.data && result.data.text) || ''; });
      ocrPromise.then(function (text) {
        showTextForReview(text || '');
      }).catch(function (err) {
        liveStatus(status, function () { return T('ocrFail') + (err && err.frKey && window.TanotFileReader && TanotFileReader.errorText ? TanotFileReader.errorText(err) : (err && err.message ? err.message : err)); }, 'status err');
      });
    });
    $('bpOcrSave').addEventListener('click', function () {
      var text = $('bpOcrText').value;
      if (!text.trim()) return;
      addNote($('bpOcrSubj').value, text.split('\n')[0].slice(0, 80) || 'โน้ตที่นำเข้า', text);
      resetOcrUi(function () { return T('savedAsNote'); });
    });
    $('bpMatraSplitBtn').addEventListener('click', function () {
      var text = $('bpOcrText').value;
      var sections = splitByMatra(text);
      if (!sections.length) {
        $('bpMatraSplitWrap').style.display = 'none';
        liveStatus($('bpOcrStatus'), function () { return T('noSections'); }, 'status err');
        return;
      }
      renderMatraPreview(sections);
    });
    $('bpMatraCancelBtn').addEventListener('click', function () {
      $('bpMatraSplitWrap').style.display = 'none';
    });
    $('bpMatraSaveBtn').addEventListener('click', function () {
      var subj = $('bpOcrSubj').value;
      var boxes = $('bpMatraList').querySelectorAll('input[type=checkbox]');
      var n = 0;
      Array.prototype.forEach.call(boxes, function (b) {
        if (!b.checked) return;
        var s = matraSections[parseInt(b.dataset.mi, 10)];
        if (!s) return;
        addNote(subj, 'มาตรา ' + s.num, s.text);
        n++;
      });
      if (!n) return;
      $('bpMatraSplitWrap').style.display = 'none';
      resetOcrUi(function () { return T('savedSplit', { n: n }); });
    });
  }
  function resetOcrUi(msg) { // msg = ฟังก์ชันคืนข้อความตามภาษาปัจจุบัน
    $('bpOcrText').value = '';
    $('bpMatraSplitWrap').style.display = 'none';
    $('bpOcrFile').value = '';
    ocrShow(false);
    if (!msg) return;
    $('clNoteDlg').close();
    tanotToast(msg(), 'ok');
  }

  /* ต่อข้อความจาก PDF ทีละบรรทัดจริงตามที่ pdf.js รายงาน (แต่ละชิ้นข้อความมี hasEOL บอกว่า
     จบบรรทัดในต้นฉบับหรือไม่) แทนการรวมทั้งหน้าเป็นบรรทัดเดียวแบบเดิม — ทำให้ splitByMatra
     ด้านบนใช้ตำแหน่งขึ้นบรรทัดใหม่แยกจุดเริ่มมาตราจริงจากการอ้างอิงมาตราอื่นกลางเนื้อหาได้ */
  function pdfItemsToLines(items) {
    var lines = [], cur = '';
    for (var i = 0; i < items.length; i++) {
      var s = items[i].str || '';
      if (cur && s && !/\s$/.test(cur) && !/^\s/.test(s)) cur += ' ';
      cur += s;
      if (items[i].hasEOL) { lines.push(cur); cur = ''; }
    }
    if (cur) lines.push(cur);
    return lines.join('\n');
  }
  function extractPdfText(arrayBuffer) {
    if (!window.pdfjsLib) return Promise.reject(new Error(T('ePdfLib')));
    return window.pdfjsLib.getDocument({ data: arrayBuffer }).promise.then(function (doc) {
      var pages = [], chain = Promise.resolve();
      var _loop = function (i) {
        chain = chain.then(function () {
          return doc.getPage(i).then(function (page) {
            return page.getTextContent().then(function (content) {
              pages[i - 1] = pdfItemsToLines(content.items);
            });
          });
        });
      };
      for (var i = 1; i <= doc.numPages; i++) _loop(i);
      return chain.then(function () { return pages.join('\n\n'); });
    });
  }
  function extractImageText(arrayBuffer, mime) {
    if (!window.Tesseract) return Promise.reject(new Error(T('ocrLoadFail')));
    var blob = new Blob([arrayBuffer], { type: mime || 'image/jpeg' });
    /* ใช้ TanotFileReader.readImageFile() (file-reader.js) แทนเรียก Tesseract ตรงๆ — เตรียมภาพก่อน OCR
       (ขยายภาพเล็ก, ยืดคอนทราสต์, แปลงขาวดำด้วย Otsu) ช่วยให้อ่านแม่นขึ้นชัดเจน */
    if (window.TanotFileReader) return window.TanotFileReader.readImageFile(blob);
    return window.Tesseract.recognize(blob, 'tha+eng').then(function (result) {
      return (result.data && result.data.text) || '';
    });
  }

  /* ══════════════════ hamburger pane ══════════════════ */
  function openHamburger() {
    $('clHbPanel').classList.add('open');
    $('clHbBackdrop').classList.add('open');
    $('clHbToggle').setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', hbEsc);
  }
  function closeHamburger() {
    $('clHbPanel').classList.remove('open');
    $('clHbBackdrop').classList.remove('open');
    $('clHbToggle').setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', hbEsc);
  }
  function hbEsc(e) { if (e.key === 'Escape') { closeHamburger(); $('clHbToggle').focus(); } }


  /* ══════════════════ ตัวบท + ท่องมาตรา (ROADMAP แถว 9d/9e · docs/law-classroom-design.md 5.1–5.5) ══════════════════
     ชุดตัวบทจาก law-packs/ ผ่าน TanotLawPacks (law-pack-load.js) — แสดงข้อความเต็มทุกตัวอักษร (กฎ 5.0 ห้ามย่อ)
     ติดดาว = tanot:law:stars (sync map) + การ์ด 3 แบบใน tanot:law:cards (LawCalc.starCards) → ทบทวนใน review.html#law
     เขียนด้วย TanotData.update (อ่านสด → แก้ → เขียน, ไม่ถือคีย์) · ข้อมูลที่ซิงก์มาผ่าน LawCalc.clean* ทุกครั้ง */
  var LCALC = window.LawCalc, LPACKS = window.TanotLawPacks;
  var STARS_KEY = 'tanot:law:stars', LAW_CARDS_KEY = 'tanot:law:cards', LAW_UI_KEY = 'tanot:law:ui', ST_PAGE = 100;
  var st = { packs: null, code: '', pack: null, err: null, q: '', starOnly: false, impOnly: false, go: null, root: '', shown: ST_PAGE, started: false, top: null, tops: null };
  function isPlainObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function readStars() { return LCALC.cleanStars(TanotData.read(STARS_KEY, {})); }
  function readStCards() {
    var a = TanotData.read(LAW_CARDS_KEY, []);
    return (Array.isArray(a) ? a : []).map(LCALC.cleanCard).filter(function (c) { return c && c.kind === 'st'; });
  }
  function lawUi() { try { var u = JSON.parse(localStorage.getItem(LAW_UI_KEY) || '{}'); return isPlainObj(u) ? u : {}; } catch (e) { return {}; } }
  function saveLawUi(patch) { try { localStorage.setItem(LAW_UI_KEY, JSON.stringify(Object.assign(lawUi(), patch))); } catch (e) {} }

  function renderMemo() {
    var stars = readStars(), cards = readStCards(), now = Date.now();
    var due = cards.filter(function (c) { return c.dueAt <= now; }).length;
    $('stMemo').hidden = !Object.keys(stars).length && !cards.length;
    $('stMemo').textContent = T('stStars') + ' ' + OME_I18N.number(Object.keys(stars).length) + ' · ' + T('stCards') + ' ' + OME_I18N.number(cards.length);
    $('stReviewLbl').textContent = OME_I18N.number(due);
    $('stReviewBtn').setAttribute('aria-label', T('stReview', { n: OME_I18N.number(due) }));
    $('stReviewBtn').hidden = !due;
  }

  function stLoadingMsg(on) { liveStatus($('stStatus'), on ? function () { return T('stLoading'); } : function () { return ''; }); }
  function stStart() {
    if (st.started) { var jump = !!st.go; stRender(); if (st.pack && !jump) stToHead(); return; }
    st.started = true; st.err = null;
    stLoadingMsg(true);
    LPACKS.index().then(function (list) {
      st.packs = list;
      if (!list.length) { stLoadingMsg(false); stRender(); return; }
      var want = lawUi().pack, has = function (c) { return list.some(function (p) { return p.code === c; }); };
      // แท็บตัวบทของวิชา: ชุดล่าสุดไม่ใช่ของวิชานี้ = ชุดแรกของวิชา
      if (st.prefer && st.prefer.length && st.prefer.indexOf(want) < 0 && st.prefer.filter(has).length) { want = st.prefer.filter(has)[0]; saveLawUi({ pack: want }); }
      if (st.go && has(st.go.code)) want = st.go.code; // ไปมาตราจากแท็บขอบเขตสอบ = ชุดของมาตรานั้น (หลังกฎชุดของวิชา)
      st.code = has(want) ? want : list[0].code;
      $('stPack').innerHTML = list.map(function (p) { return '<option value="' + esc(p.code) + '">' + esc(p.name) + '</option>'; }).join('');
      $('stPack').value = st.code;
      stLoad();
    }, function () { st.started = false; st.err = 'net'; stLoadingMsg(false); stRender(); });
  }
  // บรรพที่เปิดอยู่ (st.top, null = หน้าบรรพ) จำใน history.state — ปุ่มย้อนกลับ/ปัดกลับ = หน้าบรรพ · โหลดหน้าใหม่ = บรรพเดิม
  function stFromHistory() {
    var h = history.state && history.state.st;
    st.top = h && h.code === st.code && h.top != null ? h.top : null;
  }
  function stSetTop(i, push) {
    st.top = i; st.shown = ST_PAGE;
    var was = history.state && history.state.st, s = i == null ? null : { st: { code: st.code, top: i, back: push || !!(was && was.back) } };
    try { history[push ? 'pushState' : 'replaceState'](s, ''); } catch (e) {}
  }
  function stFiltering() { return !!(st.q.trim() || st.starOnly || st.impOnly); }
  function stLoad() {
    stFromHistory();
    st.pack = null; st.err = null; st.shown = ST_PAGE; st.tops = null;
    stLoadingMsg(true);
    stRender();
    var code = st.code;
    LPACKS.load(code).then(function (p) {
      if (code !== st.code) return;
      st.pack = p; st.err = p ? null : 'net';
      stLoadingMsg(false); stRender();
    }, function (e) {
      if (code !== st.code) return;
      st.err = e && e.code === 'unsupported' ? 'gzip' : 'net';
      stLoadingMsg(false); stRender();
    });
  }
  function stSecHtml(sec, r, starred, iv) {
    var label = LCALC.secLabel(st.code, sec.n), t = sec.t;
    var body = r && r.len ? esc(t.slice(0, r.at)) + '<mark>' + esc(t.substr(r.at, r.len)) + '</mark>' + esc(t.slice(r.at + r.len)) : esc(t);
    return '<article class="st-sec' + (r && r.exact ? ' hit' : '') + '" data-n="' + esc(sec.n) + '">' +
      '<div class="st-hd"><span class="st-no">' + esc(LCALC.secLabel(st.code, sec.n, true)) + '</span>' +
      (iv ? '<span class="badge' + (iv === 2 ? ' warn' : ' info') + '" data-imp="' + iv + '">' + esc(T(iv === 2 ? 'scHot' : 'scImp')) + '</span>' : '') + '<span class="st-act">' +
      (window.speechSynthesis ? '<button class="btn ghost icon sm" type="button" data-stplay="' + esc(sec.n) + '" aria-label="' + esc(T('stListen', { s: label })) + '">' + icon('play') + '</button>' : '') +
      '<button class="btn ghost icon sm" type="button" data-star="' + esc(sec.n) + '" aria-pressed="' + starred + '" aria-label="' +
        esc(T(starred ? 'stUnstar' : 'stStar', { s: label })) + '">' + icon('star') + '</button></span></div>' +
      '<p class="st-t">' + body + '</p>' +
      (sec.f || []).map(function (f) { return '<p class="st-f">' + esc(f) + '</p>'; }).join('') +
      '</article>';
  }
  function stTopColor(r) { return r && r.c ? '--c:var(--ome-chart-' + r.c + ')' : ''; }
  // ส่วนของชุดที่เปิดอยู่ + ลำดับสี (เฉพาะส่วนที่มีเลข)
  function stTops() {
    if (!st.tops) {
      st.tops = LCALC.packTops(st.pack);
      var c = 0;
      st.tops.rows.forEach(function (r) { if (r.no) r.c = c++ % 8 + 1; });
      st.tops.tabs = c >= 3 && c <= 8;
    }
    return st.tops;
  }
  function stRange(r) { var s = st.pack.s, a = s[r.a].n, z = s[r.z].n; return a === z ? a : a + '–' + z; }
  // หัว (ชื่อกฎหมาย) · ปุ่มกลับหน้าบรรพ · แท็บริมจอ — วาดทุกครั้งที่ stRender
  function stChrome(tops, home) {
    var pk = (st.packs || []).filter(function (p) { return p.code === st.code; })[0], name = pk ? pk.name : '', one = !tops || tops.rows.length < 2;
    $('stName').innerHTML = stTitleHtml(name);
    $('stName').classList.toggle('long', name.length > 36);
    st.root = one || home ? '' : 'stAll_' + ({ 'บรรพ': 'book', 'ภาค': 'part' }[tops.kind] || 'ch'); // ไม่ว่าง = อ่านอยู่ ย้อนกลับไปหน้าบรรพได้
    stBackLabel();
    $('viewStatutes').toggleAttribute('data-tabs', !!(tops && tops.tabs));
    var box = $('stIdx');
    box.hidden = !tops || !tops.tabs || home || stFiltering();
    box.innerHTML = box.hidden ? '' : tops.rows.map(function (r, i) {
      return r.no ? '<button type="button" class="btn" data-top="' + i + '" style="' + stTopColor(r) + '" aria-label="' + esc(r.t) + '" title="' + esc(r.t) + '"' + (i === st.top ? ' aria-current="true"' : '') + '>' + esc(r.no) + '</button>' : '';
    }).join('');
  }
  function stTitleHtml(s) { return esc(s).replace(/ล้มละลาย/g, '<span class="st-nb">$&</span>'); } // เบราว์เซอร์ตัดบรรทัดกลางคำนี้
  function stBackLabel() { $('clSubjBack').setAttribute('aria-label', T(route.tab === 'statutes' && st.root || 'navHome')); }
  // ลูกศรหน้าชื่อวิชา / แตะแท็บตัวบทซ้ำ ระหว่างอ่าน = กลับหน้าบรรพ (true = จัดการแล้ว)
  function stToRoot() {
    if (route.tab !== 'statutes' || !st.root) return false;
    if (stFiltering()) { st.q = ''; $('stSearch').value = ''; st.starOnly = st.impOnly = false; }
    if (st.top != null && history.state && history.state.st && history.state.st.back) { history.back(); return true; } // popstate วาดต่อ
    stSetTop(null); stRender(); stToHead();
    return true;
  }
  function stBooksHtml(tops) {
    return '<ul class="st-books' + (tops.kind ? ' nums' : '') + '">' + tops.rows.map(function (r, i) {
      var rg = r.x == null ? stRange(r) : '';
      return '<li><button type="button" class="btn" data-top="' + i + '" style="' + stTopColor(r) + '">' + (tops.kind ? '<i aria-hidden="true">' + (r.no ? esc(r.no) : icon('file-text')) + '</i>' : '') +
        '<b>' + (r.no ? '<span class="sr-only">' + esc(tops.kind + ' ' + r.no) + ' </span>' : '') + stTitleHtml(r.name || LCALC.secLabel(st.code, rg, true)) + '</b><span>' + (r.name ? esc(rg) : '') + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function stRender() {
    var list = $('stList'), meta = $('stMeta');
    stChrome(null, true);
    $('stStarOnly').setAttribute('aria-pressed', String(st.starOnly));
    $('stTocBtn').disabled = !st.pack;
    if (st.err || !st.pack) { $('stPlayStars').hidden = true; $('stImpOnly').hidden = true; }
    if (st.err) {
      meta.textContent = '';
      list.innerHTML = '<div class="callout err"><span>' + esc(T(st.err === 'gzip' ? 'stNoGzip' : 'stLoadFail')) + '</span> ' +
        '<button class="btn sm" type="button" data-stretry>' + icon('refresh-cw') + ' ' + esc(T('stRetry')) + '</button></div>';
      return;
    }
    if (st.packs && !st.packs.length) { meta.textContent = ''; list.innerHTML = '<p class="empty compact">' + esc(T('stNoPack')) + '</p>'; return; }
    if (!st.pack) { meta.textContent = ''; list.innerHTML = ''; return; }
    var p = st.pack;
    if (p.asOf) meta.innerHTML = T('stMeta', { n: OME_I18N.number(p.s.length), d: dateStr(new Date(p.asOf + 'T00:00:00')) }).split(' · ').map(function (x) { return '<span class="st-nb">' + esc(x) + '</span>'; }).join(' · ');
    else meta.textContent = T('stMetaNoDate', { n: OME_I18N.number(p.s.length) });
    var stars = readStars(), q = st.q.trim(), rows, imp = impMap(), pre = st.code + ':';
    var hasImp = Object.keys(imp).some(function (k) { return k.indexOf(pre) === 0; });
    $('stImpOnly').hidden = !hasImp;
    if (!hasImp) st.impOnly = false;
    $('stPlayStars').hidden = !window.speechSynthesis || !st.starOnly || !p.s.some(function (sec) { return stars[pre + sec.n]; });
    $('stImpOnly').setAttribute('aria-pressed', String(st.impOnly));
    var go = st.go && st.go.code === st.code ? st.go : null;
    var tops = stTops();
    if (go) { st.q = ''; q = ''; $('stSearch').value = ''; st.starOnly = false; st.impOnly = false; $('stStarOnly').setAttribute('aria-pressed', 'false'); $('stImpOnly').setAttribute('aria-pressed', 'false');
      var gi = go.x != null ? -1 : p.s.map(function (x) { return x.n; }).indexOf(go.n), ti = tops.rows.findIndex(function (r) { return go.x != null ? r.x === go.x : r.x == null && gi >= r.a && gi <= r.z; });
      if (ti >= 0) { stSetTop(ti, !!go.toc && st.top == null); if (gi - tops.rows[ti].a >= st.shown) st.shown = gi - tops.rows[ti].a + ST_PAGE; } }
    var filtering = stFiltering(), one = tops.rows.length < 2, top = one ? null : tops.rows[st.top] || null, home = !one && !top && !filtering;
    if (!top) st.top = null;
    stChrome(tops, home);
    if (home) { list.innerHTML = stBooksHtml(tops); return; }
    if (q) rows = LCALC.searchPack(p, q, { limit: Infinity }).map(function (r) { return { sec: LCALC.findSection(p, r.n), r: r }; });
    else rows = (filtering || one ? p.s : top.x != null ? [] : p.s.slice(top.a, top.z + 1)).map(function (sec) { return { sec: sec, r: null }; });
    if (st.starOnly) rows = rows.filter(function (x) { return stars[st.code + ':' + x.sec.n]; });
    if (st.impOnly) rows = rows.filter(function (x) { return imp[pre + x.sec.n]; });
    if (q || st.starOnly || st.impOnly) meta.textContent = T('stFound', { n: OME_I18N.number(rows.length) });
    if (!rows.length && filtering) {
      list.innerHTML = '<p class="empty compact">' + esc(q ? T('stNoHit', { q: q }) : T('stNoStar')) + '</p>';
      return;
    }
    var more = rows.length > st.shown ? rows.length - st.shown : 0, lastB = null, html = '';
    function tabColor(b) { var r = tops.rows.filter(function (x) { return x.c && (b === x.t || b.indexOf(x.t + ' › ') === 0); })[0]; return r ? ' style="' + stTopColor(r) + '"' : ''; }
    rows.slice(0, more ? st.shown : rows.length).forEach(function (x) {
      if (x.sec.b && x.sec.b !== lastB) html += '<h3 class="sub-head"' + tabColor(x.sec.b) + '>' + esc(x.sec.b) + '</h3>';
      lastB = x.sec.b;
      html += stSecHtml(x.sec, x.r, !!stars[st.code + ':' + x.sec.n], imp[pre + x.sec.n]);
    });
    if (more) html += '<button class="btn sm st-more" type="button" data-stmore>' + esc(T('stMore', { n: OME_I18N.number(more) })) + '</button>';
    else if (!filtering) (p.x || []).forEach(function (e, i) { if (one || top.x === i) html += '<h3 class="sub-head" data-x="' + i + '">' + esc(e.h) + '</h3><p class="st-t">' + esc(e.t) + '</p>'; });
    var next = !more && top && !filtering ? tops.rows[st.top + 1] : null;
    if (next) html += '<button class="btn st-next" type="button" data-top="' + (st.top + 1) + '">' + esc(next.t || stRange(next)) + ' ' + icon('chevron-right') + '</button>';
    list.innerHTML = html;
    if (go) {
      st.go = null;
      var el = [].filter.call(list.querySelectorAll('.st-sec'), function (a) { return a.getAttribute('data-n') === go.n; })[0];
      // มาจากสารบัญ = เลื่อนไปที่หัวข้อเหนือมาตราแรก ไม่ต้องเน้นมาตรา
      if (go.toc) {
        if (go.x != null || top && gi === top.a) { stToHead(); return; } // ต้นบรรพ = เห็นหัว (ชื่อกฎหมาย) ด้วย
        if (el && el.previousElementSibling && el.previousElementSibling.classList.contains('sub-head')) el = el.previousElementSibling;
      } else if (el) el.classList.add('hit');
      if (el) stLand(el);
    }
  }
  // ไปที่มาตรา/หัวข้อ แล้วไปซ้ำเมื่อฟอนต์โหลดเสร็จ — ความสูงของพันมาตราข้างบนเปลี่ยนตอนสลับฟอนต์ จุดหมายหลุดจอไปหลายหมื่น px
  // ผู้ใช้เลื่อน/กดเองระหว่างรอ = ไม่ดึงกลับ
  function stLand(el) {
    el.scrollIntoView({ block: 'start' });
    if (!document.fonts || document.fonts.status !== 'loading') return;
    var evs = ['wheel', 'touchstart', 'pointerdown', 'keydown'], moved = false;
    function stop() { moved = true; evs.forEach(function (n) { window.removeEventListener(n, stop, true); }); }
    evs.forEach(function (n) { window.addEventListener(n, stop, { capture: true, passive: true }); });
    document.fonts.ready.then(function () {
      if (!moved && el.isConnected) el.scrollIntoView({ block: 'start' });
      stop();
    });
  }
  // หัวของตัวบทหลุดขึ้นไปใต้แถบค้นแล้ว = เลื่อนกลับมาให้เห็น (ยังเห็นอยู่ = ไม่ขยับหน้า)
  function stToHead() {
    if ($('stCard').getBoundingClientRect().top < $('stBar').getBoundingClientRect().bottom - 1) $('stCard').scrollIntoView({ block: 'start' });
  }
  // ค้น/กรองจากกลางตัวบท (แถบติดขอบบน) = กลับไปเริ่มที่ผลแรก
  function stFilter() { st.shown = ST_PAGE; stRender(); stToHead(); }
  // เปิดบรรพ: จากหน้าบรรพ = เพิ่มประวัติ (ย้อนกลับได้) · สลับบรรพระหว่างอ่าน = แทนที่
  function stOpenTop(i) { stSetTop(i, st.top == null); stRender(); stToHead(); }
  // ลำดับ (ใน p.s) ของมาตราบนสุดที่มองเห็นใต้แถบค้น (แถวปัจจุบันของสารบัญ)
  function stTopIndex() {
    var a = $('stList').getElementsByClassName('st-sec'), top = $('stBar').getBoundingClientRect().bottom + 20, lo = 0, hi = a.length;
    while (lo < hi) { var m = (lo + hi) >> 1; if (a[m].getBoundingClientRect().bottom > top) hi = m; else lo = m + 1; }
    if (!a[lo]) return -1;
    var n = a[lo].getAttribute('data-n');
    return st.pack.s.findIndex(function (x) { return x.n === n; });
  }
  function stGo(b) { // ปุ่มในสารบัญ: data-a = มาตราแรกของหัวข้อ · data-x = ส่วนท้ายชุด
    st.go = b.hasAttribute('data-x') ? { code: st.code, x: +b.getAttribute('data-x'), toc: true } : { code: st.code, n: st.pack.s[+b.getAttribute('data-a')].n, toc: true };
    stRender();
  }
  function stOpenToc() {
    if (!st.pack) return;
    var p = st.pack, rows = LCALC.packToc(p), cur = -1, ai = stTopIndex();
    rows.forEach(function (r, i) { if (ai >= r.a && ai <= r.z) cur = i; }); // แถวลึกสุดที่ครอบมาตราที่กำลังอ่าน
    $('stTocList').innerHTML = '<div class="st-toc">' + rows.map(function (r, i) {
      var a = p.s[r.a].n, z = p.s[r.z].n, up = rows[i + 1] && rows[i + 1].lv > r.lv, rg = a === z ? a : a + '–' + z;
      return '<button type="button" class="btn' + (up ? ' up' : '') + '" data-a="' + r.a + '" style="--lv:' + r.lv + '"' + (i === cur ? ' aria-current="true"' : '') + '><span>' +
        esc(r.t || LCALC.secLabel(st.code, a, true) + (a === z ? '' : '–' + z)) + '</span>' + (r.t ? '<span class="rg">' + esc(rg) + '</span>' : '') + '</button>';
    }).join('') + (p.x || []).map(function (e, i) { return '<button type="button" class="btn" data-x="' + i + '"><span>' + esc(e.h) + '</span></button>'; }).join('') + '</div>';
    $('stTocDlg').showModal();
    var c = $('stTocList').querySelector('[aria-current]');
    if (c) c.scrollIntoView({ block: 'center' }); else $('stTocList').scrollTop = 0;
  }
  function stToggleStar(n) {
    var sec = st.pack && LCALC.findSection(st.pack, n);
    if (!sec) return;
    var code = st.code, key = code + ':' + sec.n, label = LCALC.secLabel(code, sec.n);
    if (readStars()[key]) {
      var reviewed = readStCards().some(function (c) { return c.ref === key && c.reps > 0; });
      (reviewed ? window.tanotConfirm(T('stUnstarAsk', { s: label, n: sec.n }), { danger: true, okLabel: T('stUnstarOk') }) : Promise.resolve(true)).then(function (ok) {
        if (!ok) return;
        TanotData.update(STARS_KEY, function (m) { m = isPlainObj(m) ? m : {}; delete m[key]; return m; });
        TanotData.update(LAW_CARDS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.ref === key); }); });
        stAfterChange();
        window.tanotToast(T('stUnstarred'), 'ok');
      });
      return;
    }
    var now = Date.now(), added = 0;
    TanotData.update(STARS_KEY, function (m) { m = isPlainObj(m) ? m : {}; m[key] = { at: now }; return m; });
    TanotData.update(LAW_CARDS_KEY, function (a) {
      a = Array.isArray(a) ? a.slice() : [];
      var at = {}, ex = {};
      a.forEach(function (c, i) { if (c && typeof c.id === 'string') { at[c.id] = i; ex[c.id] = c; } });
      LCALC.starCards(code, sec, now, ex).forEach(function (c) {
        if (at[c.id] != null) a[at[c.id]] = c; else { a.push(c); added++; }
      });
      return a;
    });
    stAfterChange();
    window.tanotToast(T('stStarred', { n: OME_I18N.number(added) }), 'ok');
  }
  function stAfterChange() {
    renderMemo();
    if (st.pack) stRender();
  }
  function stRate() { return parseFloat($('clStTtsRate').value) || 1; }
  function stPlay(n) {
    var sec = st.pack && LCALC.findSection(st.pack, n);
    if (sec) speakRaw(LCALC.secLabel(st.code, sec.n), sec.t, stRate());
  }
  function stPlayStars() {
    if (!st.pack) return;
    var stars = readStars();
    var parts = st.pack.s.filter(function (sec) { return stars[st.code + ':' + sec.n]; })
      .map(function (sec) { return { title: LCALC.secLabel(st.code, sec.n), md: sec.t }; });
    if (!parts.length) { window.tanotToast(T('stNoStar')); return; }
    speakPlaylist(parts, 0, stRate());
  }
  function bindStatutes() {
    var searchTimer = 0;
    $('clStTtsRate').addEventListener('change', function () {
      var r = stRate();
      $('stRateLbl').textContent = this.options[this.selectedIndex].text;
      $('stRateBox').style.setProperty('--a', Math.round((r - 1) * 200) + 'deg');
      if (ttsState) ttsState.rate = r; // กำลังฟังอยู่ = ใช้ตั้งแต่ประโยคถัดไป
    });
    $('clSubjBack').addEventListener('click', function (e) { if (stToRoot()) e.preventDefault(); });
    $('clSubjTabs').addEventListener('click', function (e) { if (e.target.closest('[data-tab="statutes"]') && stToRoot()) e.preventDefault(); });
    window.addEventListener('popstate', function () {
      if (!st.pack || route.tab !== 'statutes' || location.hash !== '#' + navHash) return; // ไปหน้าอื่น = navigate() จัดการ
      stFromHistory(); st.shown = ST_PAGE; stRender(); stToHead();
    });
    $('stPack').addEventListener('change', function () {
      st.code = this.value; st.q = ''; $('stSearch').value = '';
      saveLawUi({ pack: st.code });
      stSetTop(null);
      stLoad(); stToHead();
    });
    $('stSearch').addEventListener('input', function () {
      var v = this.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { st.q = v; stFilter(); }, 200);
    });
    $('stStarOnly').addEventListener('click', function () { st.starOnly = !st.starOnly; stFilter(); });
    $('stTocBtn').addEventListener('click', stOpenToc);
    $('stTocX').addEventListener('click', function () { $('stTocDlg').close(); });
    $('stTocList').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !st.pack) return;
      $('stTocDlg').close();
      stGo(b);
    });
    $('stIdx').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && st.pack) stOpenTop(+b.getAttribute('data-top')); });
    $('stImpOnly').addEventListener('click', function () { st.impOnly = !st.impOnly; stFilter(); });
    if (window.speechSynthesis) {
      $('stPlayStars').addEventListener('click', stPlayStars);
      $('clStTtsPauseBtn').addEventListener('click', toggleTtsPause);
      $('clStTtsStopBtn').addEventListener('click', stopTts);
      $('clStTtsPrev').addEventListener('click', function () { ttsSkip(-1); });
      $('clStTtsNext').addEventListener('click', function () { ttsSkip(1); });
    } else {
      $('stPlayStars').hidden = true; $('stRateBox').hidden = true;
    }
    $('stList').addEventListener('click', function (e) {
      if (e.target.classList.contains('st-no')) { stToggleStar(e.target.closest('.st-sec').getAttribute('data-n')); return; }
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-star')) stToggleStar(b.getAttribute('data-star'));
      else if (b.hasAttribute('data-top')) stOpenTop(+b.getAttribute('data-top'));
      else if (b.hasAttribute('data-stplay')) stPlay(b.getAttribute('data-stplay'));
      else if (b.hasAttribute('data-stmore')) { st.shown += ST_PAGE; stRender(); }
      else if (b.hasAttribute('data-stretry')) { if (st.packs && st.packs.length) stLoad(); else stStart(); }
    });
    if (TanotData.onChange) TanotData.onChange(function (keys) {
      if (keys.length && !keys.some(function (k) { return k === STARS_KEY || k === LAW_CARDS_KEY; })) return;
      if ($('viewStatutes').style.display !== 'none') stAfterChange();
    });
  }

  /* ══════════════════ เอกสารเรียน: ข้อความเต็มของไฟล์ใน R2 ns law (แถว 9z) ══════════════════
     วิชา (subjects[].name = โฟลเดอร์ชั้นแรก) → ไฟล์ → ข้อความทุกหน้าตามลำดับ (คั่นหน้าด้วย \f) แสดงทีละ LD_STEP หน้า
     ข้อความอยู่ในหน่วยความจำของหน้าเท่านั้น (แคชไฟล์ = sw.js tanot-law-v1) · ห้ามย่อ/ตัด — แสดงครบทุกตัวอักษร */
  var LD_STEP = 30, LD_FS = [15, 16, 17, 19, 21, 24];
  var ld = { idx: null, state: '', subj: -1, fileId: '', pages: null, shown: 0, seq: 0, page: 0, obs: null, goAt: 0 };
  function ldFiles() { return ld.idx && ld.idx.subjects[ld.subj] ? ld.idx.subjects[ld.subj].files : []; }
  function ldFileLabel(f, subjName) {
    var name = subjName && f.src.indexOf(subjName + '/') === 0 ? f.src.slice(subjName.length + 1) : f.src;
    return name + ' · ' + T('ldPages', { n: f.pages });
  }
  function ldStatus(key) {
    $('ldRetry').hidden = key !== 'lcError' && key !== 'ldFileError';
    liveStatus($('ldStatus'), key ? function () { return T(key); } : function () { return ''; });
  }
  // จำตำแหน่งที่อ่านค้างในเครื่องนี้ (tanot:law:ui — local): วิชา (ชื่อ) · ไฟล์ · หน้า · ขนาดตัวอักษร
  function ldUi() { var u = lawUi().docs; return isPlainObj(u) ? u : {}; }
  function ldSave(patch) { saveLawUi({ docs: Object.assign(ldUi(), patch) }); }
  function ldFsIdx() { var i = ldUi().fs; return typeof i === 'number' && LD_FS[i] ? i : 2; }
  function ldApplyFs() {
    var i = ldFsIdx();
    $('ldText').style.setProperty('--ld-fs', LD_FS[i] + 'px');
    var b = document.querySelectorAll('[data-ldfs]');
    b[0].disabled = i === 0; b[1].disabled = i === LD_FS.length - 1;
  }
  function ldRenderPicks() {
    var subs = ld.idx ? ld.idx.subjects : [];
    $('ldSubj').innerHTML = subs.map(function (s, i) {
      return '<option value="' + i + '"' + (i === ld.subj ? ' selected' : '') + '>' + esc(s.name || T('ldRoot')) + ' (' + s.files.length + ')</option>';
    }).join('');
    var name = subs[ld.subj] ? subs[ld.subj].name : '';
    $('ldFile').innerHTML = '<option value="">' + esc(T('ldPickFile')) + '</option>' + ldFiles().map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (f.id === ld.fileId ? ' selected' : '') + '>' + esc(ldFileLabel(f, name)) + '</option>';
    }).join('');
    $('ldSubj').disabled = $('ldFile').disabled = !subs.length;
  }
  function ldRenderBar() {
    $('ldBar').hidden = !ld.pages;
    if (!ld.pages) return;
    $('ldPage').innerHTML = ld.pages.map(function (_, i) {
      return '<option value="' + (i + 1) + '">' + esc(T('ldPage', { n: i + 1 })) + '</option>';
    }).join('');
    $('ldPage').value = String(ld.page || 1);
    var hasTts = !!window.speechSynthesis;
    $('ldPlay').hidden = $('ldRate').hidden = !hasTts;
    if (hasTts) {
      fillVoiceSelect($('ldVoiceEn'));
      var n = fillVoiceSelect($('ldVoice'));
      ldStatus(n || !allVoices().length ? '' : 'noThaiVoice');
    } else $('ldVoice').hidden = $('ldVoiceEn').hidden = true;
    ldApplyFs();
  }
  function ldPageHtml(i) {
    var t = ld.pages[i].replace(/^\n+|\s+$/g, '');
    var play = t && window.speechSynthesis
      ? '<button class="btn ghost icon sm" type="button" data-ldplay="' + i + '" aria-label="' + esc(T('ldListenPage', { n: i + 1 })) + '">' + icon('play') + '</button>' : '';
    return '<section class="ld-page" id="ldp-' + (i + 1) + '" data-p="' + (i + 1) + '"><div class="ld-ph"><h3 class="sub-head">' + esc(T('ldPage', { n: i + 1 })) + '</h3>' + play + '</div>' +
      (t ? '<p class="ld-t">' + esc(t) + '</p>' : '<p class="mini">' + esc(T('ldEmptyPage')) + '</p>') + '</section>';
  }
  // until = ต้องแสดงถึงหน้านี้อย่างน้อย (ไปหน้า / กลับมาอ่านต่อ)
  function ldRenderText(append, until) {
    var box = $('ldText'), more = $('ldMore');
    if (!ld.pages) { box.innerHTML = ''; more.hidden = true; ldWatch(); return; }
    var from = append ? ld.shown : 0;
    var to = Math.min(ld.pages.length, Math.max(append ? ld.shown + LD_STEP : Math.max(ld.shown, LD_STEP), until || 0));
    var html = '';
    for (var i = from; i < to; i++) html += ldPageHtml(i);
    if (append) box.insertAdjacentHTML('beforeend', html); else box.innerHTML = html;
    ld.shown = to;
    var left = ld.pages.length - to;
    more.hidden = left <= 0;
    more.textContent = left > 0 ? T('ldMore', { n: left }) : '';
    ldWatch();
  }
  // หน้าที่อยู่บนจอ → ตัวเลือก "ไปหน้า" + จำตำแหน่ง
  function ldWatch() {
    if (ld.obs) { ld.obs.disconnect(); ld.obs = null; }
    if (!ld.pages || typeof IntersectionObserver === 'undefined') return;
    var timer = 0;
    ld.obs = new IntersectionObserver(function (ents) {
      var top = null;
      ents.forEach(function (e) { if (e.isIntersecting && (!top || e.boundingClientRect.top < top.boundingClientRect.top)) top = e; });
      // หลังสั่งไปหน้า (เลื่อนอัตโนมัติ) ไม่ให้หน้าข้างเคียงทับเลขที่เลือก — หน้าท้ายไฟล์เลื่อนขึ้นบนสุดไม่ได้
      if (!top || Date.now() - ld.goAt < 1200) return;
      ld.page = +top.target.getAttribute('data-p');
      $('ldPage').value = String(ld.page);
      clearTimeout(timer);
      timer = setTimeout(function () { ldSave({ file: ld.fileId, page: ld.page }); }, 600);
    }, { rootMargin: '-80px 0px -60% 0px' });
    Array.prototype.forEach.call($('ldText').querySelectorAll('.ld-page'), function (el) { ld.obs.observe(el); });
  }
  function ldGo(p, smooth) {
    if (!ld.pages) return;
    p = Math.max(1, Math.min(ld.pages.length, p));
    if (p > ld.shown) ldRenderText(true, p);
    var el = $('ldp-' + p);
    ld.goAt = Date.now();
    if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    ld.page = p;
    $('ldPage').value = String(p);
    ldSave({ file: ld.fileId, page: p });
  }
  // ฟังต่อเนื่องตั้งแต่หน้า i (ข้ามหน้าว่าง) · หน้าที่กำลังอ่านไฮไลต์ + เลื่อนตาม
  function ldPlayFrom(i) {
    if (!ld.pages) return;
    var parts = [];
    ld.pages.forEach(function (t, k) {
      if (k >= i && t.trim()) parts.push({ title: T('ldPage', { n: k + 1 }), md: t, page: k + 1 });
    });
    if (!parts.length) return;
    var v = $('ldVoice').value;
    if (v) setPreferredTtsVoiceName(v);
    speakPlaylist(parts, 0, parseFloat($('ldRate').value) || 1, function (k) {
      Array.prototype.forEach.call($('ldText').querySelectorAll('.ld-page.now'), function (el) { el.classList.remove('now'); });
      if (k < 0 || !parts[k]) return;
      ldGo(parts[k].page, true);
      var el = $('ldp-' + parts[k].page);
      if (el) el.classList.add('now');
    });
  }
  function ldOpenFile(id, page) {
    if (ttsState && ttsState.onPart) stopTts();
    ld.fileId = id; ld.pages = null; ld.shown = 0; ld.page = 0;
    var seq = ++ld.seq;
    ldRenderText(); ldRenderBar();
    if (!id) { ldStatus(''); return; }
    ldSave({ subj: ld.idx.subjects[ld.subj].name, file: id, page: page || 1 });
    ldStatus('lcLoading');
    TanotLawContent.text(id).then(function (t) {
      if (seq !== ld.seq) return;
      ld.pages = String(t).replace(/\r\n?/g, '\n').split('\f');
      ld.page = Math.min(page || 1, ld.pages.length);
      ldStatus('');
      ldRenderText(false, ld.page);
      ldRenderBar();
      if (ld.page > 1) ldGo(ld.page);
    }, function () {
      if (seq !== ld.seq) return;
      ldStatus('ldFileError');
    });
  }
  function ldStart() {
    if (ld.state === 'ok' || ld.state === 'loading') return;
    if (!window.TanotLawContent || !TanotLawContent.enabled()) { ld.state = 'off'; ldRenderPicks(); ldStatus('lcOff'); return; }
    ld.state = 'loading';
    ldRenderPicks();
    ldStatus('lcLoading');
    TanotLawContent.index().then(function (idx) {
      ld.idx = idx; ld.subj = idx.subjects.length ? 0 : -1; ld.state = 'ok';
      // กลับไปที่อ่านค้าง (เฉพาะเมื่อไฟล์ยังอยู่ในดัชนี)
      var u = ldUi(), resume = '';
      idx.subjects.forEach(function (s, i) {
        if (s.name !== u.subj) return;
        ld.subj = i;
        if (s.files.some(function (f) { return f.id === u.file; })) resume = u.file;
      });
      ldRenderPicks();
      ldStatus(idx.subjects.length ? '' : 'ldNone');
      if (resume) { $('ldFile').value = resume; ldOpenFile(resume, +u.page || 1); }
    }, function (e) {
      ld.state = e && e.code === 'none' ? 'none' : (e && e.code === 'off' ? 'off' : '');
      ldRenderPicks();
      ldStatus(e && e.code === 'none' ? 'ldNone' : e && e.code === 'off' ? 'lcOff' : 'lcError');
    });
  }
  function bindDocs() {
    $('ldRetry').addEventListener('click', function () { if (ld.state === 'ok') ldOpenFile(ld.fileId, +ldUi().page || 1); else ldStart(); });
    $('ldSubj').addEventListener('change', function () { ld.subj = +this.value; ldOpenFile(''); ldRenderPicks(); });
    $('ldFile').addEventListener('change', function () { ldOpenFile(this.value); });
    $('ldMore').addEventListener('click', function () { ldRenderText(true); });
    $('ldPage').addEventListener('change', function () { ldGo(+this.value); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ldfs]'), function (b) {
      b.addEventListener('click', function () {
        var i = Math.max(0, Math.min(LD_FS.length - 1, ldFsIdx() + (+b.getAttribute('data-ldfs'))));
        ldSave({ fs: i });
        ldApplyFs();
      });
    });
    $('ldVoice').addEventListener('change', function () { setPreferredTtsVoiceName(this.value); });
    $('ldVoiceEn').addEventListener('change', function () { setPreferredEnVoiceName(this.value); });
    $('ldPlay').addEventListener('click', function () { ldPlayFrom(Math.max(0, (ld.page || 1) - 1)); });
    $('ldText').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ldplay]');
      if (b) ldPlayFrom(+b.getAttribute('data-ldplay'));
    });
    if (window.speechSynthesis) {
      $('ldTtsPauseBtn').addEventListener('click', toggleTtsPause);
      $('ldTtsStopBtn').addEventListener('click', stopTts);
      $('ldTtsPrev').addEventListener('click', function () { ttsSkip(-1); });
      $('ldTtsNext').addEventListener('click', function () { ttsSkip(1); });
    }
  }
  function ldLang() { ldRenderPicks(); if (ld.pages) { ldRenderText(false, ld.page); ldRenderBar(); } }
  // เปิดเอกสารเรียนที่ไฟล์/หน้า (จากปุ่ม "ดูต้นฉบับ" ของบทเรียน)
  function ldOpenAt(subjName, fileId, page) {
    ldSave({ subj: subjName, file: fileId, page: page });
    if (ld.state !== 'ok') return; // ldStart จะกลับไปที่จำไว้เอง
    ld.idx.subjects.forEach(function (s, i) { if (s.name === subjName) ld.subj = i; });
    ldRenderPicks();
    if (ld.fileId === fileId && ld.pages) ldGo(page); else { $('ldFile').value = fileId; ldOpenFile(fileId, page); }
  }

  /* ══════════════════ โหมดอ่าน (แถว 9g2 S1) — ชั้นเต็มจอ #viewLessons ใช้ 2 แบบ ══════════════════
     lessons = บทเรียนตามหัวข้อ (ด่าน A, route #lessons): วิชา → ไฟล์ → บท → หัวข้อ → ย่อหน้า จาก tools/law-content/lessons.mjs
       (ข้อความครบทุกตัวอักษร ตัดเฉพาะซ้ำ 100%) · จำตำแหน่งใน tanot:law:ui.lessons (local)
     course  = บทสรุปของวิชาใน COURSE_SUBJECTS (เปิดจากการ์ดสรุปเนื้อหา ไม่เปลี่ยน hash — pushState ให้ปุ่มย้อนกลับปิดได้)
     แถบบน กลับ·ชื่อหัวข้อ·สารบัญ·ค้น·Aa · แถบล่าง % ของวิชา + เวลาที่เหลือในหัวข้อ · ก่อน/ถัดไป · ฟัง · แตะเนื้อหา = ซ่อน/แสดงแถบ
     Aa = tanot:law:ui.read {fs, lh, w} (local · fs เดิมของ lessons.fs ใช้เป็นค่าเริ่มต้น) ตามธีมเว็บ ไม่มีสีของตัวเอง
     อ่านแล้ว: บทสรุป = tanot:barprep:lessonread[วิชา][ชื่อหัวข้อ] (เดิม) · บทเรียน = คีย์เดียวกัน วิชา 'ls:<ชื่อวิชา>' หัวข้อ '<ไฟล์>|<หัวข้อ>'
       ติ๊กเองท้ายหัวข้อ หรือกด "ถัดไป" = อ่านแล้ว */
  var LR_LH = [1.6, 1.85, 2.15], LR_W = ['34em', '42em', '60em', 'min(calc(100vw - 96px), 100em)'], LR_CPM = 500; // ตัวอักษรไทยต่อนาที (ประมาณ)
  var lr = { mode: '', course: null, backHash: 'home', pushed: false, raf: 0 };
  function rdUi() { var u = lawUi().read; return isPlainObj(u) ? u : {}; }
  function rdSave(p) { saveLawUi({ read: Object.assign(rdUi(), p) }); }
  function rdPick(v, arr, d) { return typeof v === 'number' && arr[v] != null ? v : d; }
  function lrFsIdx() { var r = rdUi(); return rdPick(typeof r.fs === 'number' ? r.fs : lsUi().fs, LD_FS, 2); }
  // ความกว้างที่ยังไม่ได้เลือกเอง = "ปกติ" (แถว 47: บรรทัดไม่เกิน ~72ch ทุกจอ) · หัวข้อที่มีลายมือเก่า (lr.old) = ตามจอแบบเดิม เส้นจึงทับข้อความเดิม
  function lrDefW() { var vw = window.innerWidth || 0; return !lr.old ? 1 : vw >= 1200 ? 3 : vw >= 900 ? 2 : 1; }
  /* ลายมือยึดกับบรรทัดที่เห็นตอนเขียน — ฟอนต์/ความกว้างของหน้าอ่านแบบหนังสือทำให้บรรทัดตัดคนละที่
     หัวข้อที่มีลายมือเขียนก่อนเครื่องนี้ใช้หน้าอ่านแบบใหม่ (tanot:law:ui.readAt, local) จึงคงฟอนต์/ความกว้างเดิมทั้งหัวข้อ */
  function lrCheckOld() {
    var at = lawUi().readAt, sid = lrReadKey(), part = lrPartKey();
    if (typeof at !== 'number') { at = Date.now(); saveLawUi({ readAt: at }); }
    lr.old = !!part && readInks().some(function (k) { return k.mode === lr.mode && k.sid === sid && k.part === part && k.createdAt < at; });
    if (lr.old !== $('viewLessons').hasAttribute('data-inkold')) { $('viewLessons').toggleAttribute('data-inkold', lr.old); lrApplyAa(); }
  }
  function lrApplyAa() {
    var fs = lrFsIdx(), lh = rdPick(rdUi().lh, LR_LH, 1), w = rdPick(rdUi().w, LR_W, lrDefW());
    $('lsText').style.setProperty('--ld-fs', LD_FS[fs] + 'px');
    $('viewLessons').style.setProperty('--ld-fs', LD_FS[fs] + 'px');
    $('viewLessons').toggleAttribute('data-book', w === 1 && !lr.old);
    $('lsText').style.setProperty('--lr-lh', LR_LH[lh]);
    $('viewLessons').style.setProperty('--lr-w', LR_W[w]);
    var b = document.querySelectorAll('[data-lsfs]');
    b[0].disabled = fs === 0; b[1].disabled = fs === LD_FS.length - 1;
    $('lrFsVal').textContent = LD_FS[fs];
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrlh]'), function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-lrlh') === lh)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrw]'), function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-lrw') === w)); });
    // กระดาษ: ขาว/ครีม = ธีมสว่าง · เทา/ดำ = ธีมมืด (เลือกแล้วเปลี่ยนธีมเว็บ) · ครีม/เทา ทับ token เฉพาะโหมดอ่าน
    var dark = document.documentElement.getAttribute('data-theme') === 'dark', pp = rdUi().paper;
    var paper = dark ? (pp === 2 ? 2 : 3) : (pp === 1 ? 1 : 0);
    if (paper === 1 || paper === 2) $('viewLessons').setAttribute('data-paper', String(paper)); else $('viewLessons').removeAttribute('data-paper');
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrpp]'), function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-lrpp') === paper)); });
    var pg = rdUi().pg === 1;
    if (pg) $('viewLessons').setAttribute('data-pg', ''); else { $('viewLessons').removeAttribute('data-pg'); $('lsBody').style.transform = ''; lr.pg = 0; }
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrpg]'), function (x) { x.setAttribute('aria-pressed', String((+x.getAttribute('data-lrpg') === 1) === pg)); });
  }
  function lrShow(mode) {
    var v = $('viewLessons');
    lr.mode = mode;
    v.setAttribute('data-mode', mode);
    lrNo(null);
    v.style.display = '';
    v.classList.remove('lr-hide');
    document.documentElement.classList.add('lr-on');
    lrApplyAa();
    var hasTts = !!window.speechSynthesis;
    $('lsPlay').hidden = $('lsRate').parentNode.hidden = !hasTts;
    $('lsVoice').parentNode.hidden = !hasTts || fillVoiceSelect($('lsVoice')) < 2;
    $('lsVoiceEn').parentNode.hidden = !hasTts || fillVoiceSelect($('lsVoiceEn')) < 2;
  }
  function lrHide() {
    if (lr.posTimer) lrSavePos();
    lrStopOwnTts();
    ['lrMoreDlg', 'lrTocDlg', 'lrAaDlg', 'lrMkDlg', 'lrFixDlg'].forEach(function (id) { if ($(id).open) $(id).close(); });
    lrSelHide(); lrHideRet(); lr.ret = null;
    lrInkSet(false);
    document.documentElement.classList.remove('lr-on');
    lr.mode = '';
  }
  function lrStopOwnTts() { if (ttsState && (ttsState.onPart === lsOnPart || ttsState.onPart === crsOnPart)) stopTts(); }
  function lrReadKey() { return lr.mode === 'course' ? lr.course.subject.id : 'ls:' + ls.subj; }
  function lrPartKey() {
    if (lr.mode === 'course') { var p = lr.course.entry.parts[lr.course.idx]; return p ? p.title : ''; }
    return ls.file && ls.topicId ? (ls.file.k || ls.file.id) + '|' + ls.topicId : '';
  }
  function lrSetRead(v) { var k = lrPartKey(); if (k) setLessonRead(lrReadKey(), k, v); }
  function lrRenderEnd() {
    var k = lrPartKey(), sid = lrReadKey();
    $('lrRead').checked = !!(k && getLessonReadMap(sid)[k]);
    var course = lr.mode === 'course', note = course && k ? (getLessonNoteMap(sid)[k] || '') : '';
    $('lrNoteBtn').hidden = !course;
    $('lrNoteBtn').classList.toggle('on', !!note);
    $('lrNote').value = note;
    $('lrNote').hidden = !note;
  }
  // ความคืบหน้า: แถบ/% = ส่วนที่เห็นแล้วของหัวข้อนี้ · ข้อความ = หัวข้อที่เท่าไรของวิชา (พลิกหน้า = หน้าที่เท่าไรของหัวข้อ) · เวลาที่เหลือ = ตัวอักษรที่ยังไม่ถึง ÷ LR_CPM
  // แตะแถบความคืบหน้า = สลับ หัวข้อ i/n / เวลาที่เหลือในหัวข้อ / เวลาที่เหลือทั้งวิชา (tanot:law:ui.read.pm) · ซ่อนแถบ = บรรทัดตำแหน่งเล็ก (#lrPos)
  function lrProgress() {
    lr.raf = 0;
    var at = -1, n = 0, chars = 0, after = 0;
    if (lr.mode === 'course' && lr.course) {
      var parts = lr.course.entry.parts, p = parts[lr.course.idx];
      at = lr.course.idx; n = parts.length; chars = p ? FIG.strip(p.md).length : 0;
      for (var j = at + 1; j < n; j++) after += FIG.strip(parts[j].md).length;
    } else if (lr.mode === 'lessons' && ls.file) {
      var flat = lsFlat(), o = lsTopicObj(), fc = lsFileChars(), per = {};
      flat.forEach(function (x, i) { per[x.f.id] = (per[x.f.id] || 0) + 1; if (x.f.id === ls.file.id && x.t.id === ls.topicId) at = i; });
      n = flat.length; if (o) o.t.paras.forEach(function (q) { chars += q.t.length; });
      flat.forEach(function (x, i) { if (i > at) after += (fc[x.f.text] || 0) / per[x.f.id]; });
    }
    var show = at >= 0 && n > 0 && !$('lsBody').hidden;
    $('lrPct').hidden = !show;
    if (!show) { $('lrBar').style.width = '0'; $('lrPos').textContent = ''; lrMarkBtn(); return; }
    var sc = $('lrScroll'), tx = $('lsText'), seen, pg = lrPgOn() ? lrPgGeom() : null;
    if (pg) {
      if (lr.pg > pg.n - 1) { lrGoPage(pg.n - 1); return; }
      seen = (lr.pg + 1) / pg.n;
    } else {
      var top = tx.getBoundingClientRect().top - sc.getBoundingClientRect().top;
      seen = Math.max(0, Math.min(1, (sc.clientHeight - top) / (tx.offsetHeight || 1)));
    }
    lr.fr = lrFrac();
    if (seen >= 0.99) lr.endKey = lrReadKey() + '|' + lrPartKey(); // เห็นถึงท้ายหัวข้อนี้แล้ว
    // ชื่อหัวข้อบนแถบขึ้นเมื่อชื่อในหน้าเลื่อนพ้นแล้ว (ไม่ซ้ำสองที่ในจอเดียว)
    $('viewLessons').classList.toggle('lr-attop', pg ? !lr.pg : $('lsTitle').getBoundingClientRect().bottom > sc.getBoundingClientRect().top + 56);
    var pct = Math.round(seen * 100), min = Math.ceil(chars * (1 - seen) / LR_CPM), all = Math.ceil((chars * (1 - seen) + after) / LR_CPM);
    var pm = rdPick(rdUi().pm, [0, 1, 2], 0);
    $('lrBar').style.width = pct + '%';
    if (lr.tk !== at + '/' + n) lrTicks(at, n);
    liveStatus($('lrPct'), function () {
      if (pm === 1) return min < 1 ? T('lrLeftLt') : T('lrLeft', { n: min });
      if (pm === 2) return all < 1 ? T('lrLeftAllLt') : T('lrLeftAll', { t: all >= 60 ? T('lrHm', { h: Math.floor(all / 60), m: all % 60 }) : T('lrM', { m: all }) });
      return pg ? T('lrPg', { a: lr.pg + 1, b: pg.n }) : T('lrTp', { i: at + 1, n: n });
    });
    liveStatus($('lrPos'), function () { return pg ? T('lrPosPg', { i: at + 1, n: n, a: lr.pg + 1, b: pg.n }) : T('lrPos', { i: at + 1, n: n, p: pct }); });
    lrMarkBtn();
    lrNavSync();
    if (!$('lrSel').hidden) lrSelPlace();
    lrQueuePos();
  }
  // ขีดบนแถบล่าง: หนึ่งขีดต่อหัวข้อ ขีดปัจจุบันเติมตามที่อ่าน (#lrBar) · เกิน 24 หัวข้อ = แถบเดียวของหัวข้อนี้
  function lrTicks(at, n) {
    var box = $('lrTicks'), bar = $('lrBar'), one = n > 24;
    lr.tk = at + '/' + n;
    box.textContent = '';
    for (var k = 0; k < (one ? 1 : n); k++) {
      var i = document.createElement('i');
      if (!one && k < at) i.className = 'on';
      if (one || k === at) i.appendChild(bar);
      box.appendChild(i);
    }
  }
  function lsFileChars() {
    var s = ls.idx && ls.idx.subjects.filter(function (x) { return x.name === ls.subj; })[0], out = {};
    if (s) s.files.forEach(function (f) { out[f.id] = f.chars || 0; });
    return out;
  }
  function lrQueue() { if (!lr.raf) lr.raf = requestAnimationFrame(lrProgress); }
  function lrTop() { $('lrScroll').scrollTop = 0; if (lr.pg) { lr.pg = 0; $('lsBody').style.transform = ''; lrQueue(); } }

  /* ── ไฮไลต์ + คั่นหน้า + ตำแหน่งอ่านค้าง (แถว 9g2 S4) ──
     tanot:law:marks (sync list) = ชั้นแยกจากต้นฉบับ: ยึดตำแหน่งด้วยข้อความที่อ้าง + ข้อความก่อน/หลัง (LawCalc.anchorOf/locate)
       หาไม่เจอ = ไม่วาด + ป้าย "หาตำแหน่งไม่พบ" ในรายการ (ไม่ลบ) · ไฮไลต์ทับกัน = รวมเป็นช่วงเดียว
     ไฮไลต์ → การ์ดใน tanot:law:cards (LawCalc.hlCard, id ตายตัว, แก้แล้วไม่ล้าง FSRS) → review.html แหล่ง law
     tanot:law:pos (sync map) sid → {part, frac, label, at} = ตำแหน่งอ่านค้างข้ามเครื่อง (frac = สัดส่วนที่เลื่อนใน #lrScroll)
     ข้อความของหัวข้อ = text node ใน #lsText ยกเว้น LR_SKIP · ขึ้นบล็อกใหม่ (ย่อหน้า/หัวข้อ/รายการ) = '\n' หนึ่งตัว */
  var MARKS_KEY = 'tanot:law:marks', POS_KEY = 'tanot:law:pos';
  var LR_SKIP = '.ls-pg,.lfig-slot,figure,button,.lr-bmi,svg', LR_BLOCK = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,td,th,dd,dt';
  lr.ranges = {}; lr.lost = {}; lr.pending = null; lr.want = null; lr.ret = null; lr.sel = null; lr.edit = '';
  lr.tab = 'toc'; lr.retTimer = 0; lr.posTimer = 0; lr.posLast = null; lr.noteTimer = 0; lr.selTimer = 0; lr.words = null;
  function readMarks() { return LCALC.cleanMarks(TanotData.read(MARKS_KEY, [])); }
  function readPos() { return LCALC.cleanPos(TanotData.read(POS_KEY, {})); }
  function findMark(id) { return readMarks().filter(function (m) { return m.id === id; })[0] || null; }
  function lrSubjLabel() { return lr.mode === 'course' ? lr.course.subject.label : ls.subj; }
  /* ── แก้คำในบทเรียน (แถว 9g16) ── tanot:law:fix (sync list) แทนคำตอนแสดง (figuresHtml) ไม่แตะต้นฉบับใน R2
     เฉพาะโหมดบทสรุปวิชา (course) · ตรวจว่าคำเดิมมีในต้นฉบับของหัวข้อ/วิชาก่อนบันทึก */
  var FIX_KEY = 'tanot:law:fix';
  lr.fixAll = false;
  function readFixes() { return LCALC.cleanFixes(TanotData.read(FIX_KEY, [])); }
  function lrFixParts() {
    var c = lr.course, parts = c ? c.entry.parts : [];
    return lr.fixAll ? parts : parts.filter(function (p, i) { return i === c.idx; });
  }
  function lrFixScope() {
    $('lrFixPart').setAttribute('aria-pressed', String(!lr.fixAll));
    $('lrFixAll').setAttribute('aria-pressed', String(lr.fixAll));
  }
  function lrFixCheck() {
    var from = $('lrFixFrom').value, to = $('lrFixTo').value;
    $('lrFixSave').disabled = !from.trim() || from === to;
  }
  function lrFixList() {
    var c = lr.course, mine = c ? readFixes().filter(function (f) { return f.sid === c.subject.id; }) : [];
    $('lrFixList').innerHTML = mine.length ? mine.map(function (f) {
      var lab = f.from + ' → ' + (f.to || T('fixGone'));
      return '<div class="list-row"><div class="grow"><div class="title" data-i18n-skip title="' + esc(lab) + '">' + esc(lab) + '</div>' +
        '<div class="meta" data-i18n-skip>' + esc(f.part || T('fixAllTag')) + '</div></div>' +
        '<div class="end"><button class="btn sm ghost" type="button" data-fxdel="' + esc(f.id) + '">' + esc(T('fixUndo')) + '</button></div></div>';
    }).join('') : '<p class="empty compact">' + esc(T('fixEmpty')) + '</p>';
  }
  function lrFixOpen(text) {
    if (lr.mode !== 'course' || !lr.course) return;
    var from = String(text || '').split('\n')[0].trim().slice(0, LCALC.MAX_FIX);
    $('lrFixFrom').value = from; $('lrFixTo').value = from; $('lrFixMsg').textContent = '';
    lr.fixAll = false; lrFixScope(); lrFixCheck(); lrFixList();
    lrClearSel();
    $('lrFixDlg').showModal();
    $('lrFixTo').focus(); $('lrFixTo').select();
  }
  function lrFixSave() {
    var c = lr.course, from = $('lrFixFrom').value, to = $('lrFixTo').value;
    if (!c || !from.trim() || from === to) return;
    var n = lrFixParts().reduce(function (a, p) { return a + LCALC.countFix(p.md, from); }, 0);
    if (!n) { $('lrFixMsg').textContent = T('fixNone'); $('lrFixFrom').focus(); return; }
    var sid = c.subject.id, part = lr.fixAll ? '' : c.entry.parts[c.idx].title, now = Date.now();
    var fx = LCALC.cleanFix({ id: LCALC.fixId(now, Math.random()), sid: sid, part: part, from: from, to: to, createdAt: now });
    if (!fx) return;
    TanotData.update(FIX_KEY, function (a) {
      return LCALC.cleanFixes(a).filter(function (f) { return !(f.sid === sid && f.part === part && f.from === from); }).concat([fx]);
    });
    $('lrFixDlg').close();
    crsRender();
    tanotToast(T('fixDone', { n: n }), 'ok');
  }
  function lrFixDel(id) {
    TanotData.update(FIX_KEY, function (a) { return LCALC.cleanFixes(a).filter(function (f) { return f.id !== id; }); });
    lrFixList();
    if (lr.mode === 'course') crsRender();
    tanotToast(T('fixUndone'), 'ok');
  }
  function lrTextModel(root) {
    root = root || $('lsText');
    var nodes = [], text = '', last = null;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      for (var p = n.parentNode; p && p !== root; p = p.parentNode) if (p.nodeType === 1 && p.matches(LR_SKIP)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    } });
    for (var n = w.nextNode(); n; n = w.nextNode()) {
      var blk = n.parentNode.closest ? n.parentNode.closest(LR_BLOCK) : null;
      if (nodes.length && blk !== last) text += '\n';
      last = blk;
      nodes.push({ n: n, s: text.length });
      text += n.nodeValue;
    }
    return { nodes: nodes, text: text };
  }
  // จุด DOM → ตำแหน่งในข้อความ · จุดที่ไม่ใช่ text node ของแบบจำลอง = ต้นของ text node ถัดไป
  function lrOffsetOf(model, node, off) {
    var i, r;
    for (i = 0; i < model.nodes.length; i++) if (model.nodes[i].n === node) return model.nodes[i].s + Math.min(off, node.nodeValue.length);
    r = document.createRange(); r.setStart(node, off); r.collapse(true);
    for (i = 0; i < model.nodes.length; i++) if (r.comparePoint(model.nodes[i].n, 0) >= 0) return model.nodes[i].s;
    return model.text.length;
  }
  function lrUnpaint() {
    var root = $('lsText');
    Array.prototype.forEach.call(root.querySelectorAll('.lr-bmi'), function (el) { el.parentNode.removeChild(el); });
    Array.prototype.forEach.call(root.querySelectorAll('mark.lr-hl'), function (el) {
      while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el);
      el.parentNode.removeChild(el);
    });
    root.normalize();
  }
  // วาดไฮไลต์/คั่นหน้าของหัวข้อที่เปิดอยู่ (ไม่แตะข้อความต้นฉบับ — ห่อด้วย <mark>/แทรกไอคอนเท่านั้น)
  function lrPaint() {
    lr.ranges = {}; lr.words = null;
    if (!lr.mode) return;
    var sid = lrReadKey(), part = lrPartKey();
    if (!part || $('lsBody').hidden) return;
    var mine = readMarks().filter(function (m) { return m.sid === sid && m.part === part && m.mode === lr.mode; });
    lrPaintIn($('lsText'), mine, function (m, r) { if (!r) lr.lost[m.id] = 1; else { delete lr.lost[m.id]; lr.ranges[m.id] = r; } });
  }
  // วาดไฮไลต์/คั่นหน้าชุดหนึ่งลงในกล่องข้อความใดก็ได้ (หน้าจออ่าน หรือส่วนของ PDF) · found(m, ช่วง|null)
  function lrPaintIn(root, mine, found) {
    var model = lrTextModel(root), text = model.text, ops = [];
    var hls = [];
    mine.forEach(function (m) {
      var r = LCALC.locate(text, m);
      found(m, r);
      if (!r) return;
      if (m.type === 'hl') hls.push({ m: m, s: r.start, e: r.end });
      else if (!ops.some(function (o) { return o.s === r.start; })) ops.push({ m: m, s: r.start, e: r.start }); // คั่นหน้าซ้ำจุดเดียวกัน = ไอคอนเดียว
    });
    hls.sort(function (a, b) { return a.s - b.s; });
    var end = 0;
    hls.forEach(function (h) { var s = Math.max(h.s, end); if (s < h.e) { ops.push({ m: h.m, s: s, e: h.e }); end = h.e; } });
    var per = [];
    ops.forEach(function (o) {
      for (var i = 0; i < model.nodes.length; i++) {
        var x = model.nodes[i], len = x.n.nodeValue.length, ns = x.s, ne = ns + len;
        if (o.s === o.e ? (o.s >= ns && o.s < ne) : (o.s < ne && o.e > ns)) {
          (per[i] = per[i] || []).push({ m: o.m, a: Math.max(o.s, ns) - ns, b: Math.min(o.e, ne) - ns });
          if (o.s === o.e) break;
        }
      }
    });
    per.forEach(function (list, i) {
      if (!list) return;
      var node = model.nodes[i].n;
      list.sort(function (p, q) { return q.a - p.a || (q.b - q.a) - (p.b - p.a); }).forEach(function (o) {
        var mid = node.splitText(o.a), el;
        if (o.a === o.b) {
          el = document.createElement('span');
          el.className = 'lr-bmi'; el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-mk', o.m.id);
          el.innerHTML = icon('bookmark');
          mid.parentNode.insertBefore(el, mid);
          return;
        }
        mid.splitText(o.b - o.a);
        el = document.createElement('mark');
        el.className = 'lr-hl' + (o.m.note ? ' has-note' : '');
        el.setAttribute('data-mk', o.m.id); el.setAttribute('data-c', String(o.m.color || 0)); el.tabIndex = 0;
        mid.parentNode.insertBefore(el, mid);
        el.appendChild(mid);
      });
    });
  }
  function lrRepaint() { lrUnpaint(); lrPaint(); lrInkPaint(); if (lr.edit) lrMarkOn(lr.edit); lrMarkBtn(); }
  function lrMarkOn(id) {
    Array.prototype.forEach.call($('lsText').querySelectorAll('mark.lr-hl'), function (el) { el.classList.toggle('on', el.getAttribute('data-mk') === id); });
  }
  /* ตัวบทในบทเรียน (แถว 47): ย่อหน้าที่ข้อความตรงกับชุดตัวบทของวิชา (LawCalc.lawQuotes) = เยื้องเข้า + เลขมาตราเด่น
     เพิ่มแค่คลาส/ห่อเลขมาตราในย่อหน้าเดิม ไม่แตะข้อความ → ตำแหน่งไฮไลต์/โน้ตไม่เลื่อน · ชุดยังไม่โหลด = วาดเป็นคำอธิบายไปก่อนแล้วเติมทีหลังโดยคงบรรทัดที่อ่านอยู่ */
  function lrLawSubj() { return lr.mode === 'course' ? lr.course.subject.id : (COURSE_SUBJECTS.filter(function (s) { return subjLsName(s) && subjLsName(s) === ls.subj; })[0] || {}).id; }
  function lrMarkLaw() {
    var root = $('lsText'), key = lrReadKey() + '|' + lrPartKey(), codes = SUBJ_PACKS[lrLawSubj()] || [], seq = lr.lawSeq = (lr.lawSeq || 0) + 1;
    var els = Array.prototype.filter.call(root.querySelectorAll('p,li,h2,h3,h4'), function (el) { return !el.closest('figure'); });
    if (!codes.length || !els.some(function (el) { return /^\s*["“]?มาตรา/.test(el.textContent); })) return;
    var packs = codes.map(function (c) { return lr.packs[c]; });
    if (packs.every(Boolean)) { lrLawApply(els, packs); return; }
    Promise.all(codes.map(function (c) { return TanotLawPacks.load(c).then(function (p) { if (p) lr.packs[c] = p; return p; }, function () { return null; }); })).then(function (ps) {
      ps = ps.filter(Boolean);
      if (!ps.length || seq !== lr.lawSeq || !lr.mode || key !== lrReadKey() + '|' + lrPartKey() || !els[0].isConnected) return;
      if (lr.sel || lr.stroke) return; // กำลังเลือกข้อความ/เขียนอยู่ — ครั้งหน้าที่เปิดหัวข้อนี้ชุดโหลดแล้ว
      var sc = $('lrScroll'), y = sc.getBoundingClientRect().top, fr = lrFrac(), at = els.filter(function (el) { return el.getBoundingClientRect().bottom > y; })[0], t0 = at && at.getBoundingClientRect().top;
      lrUnpaint();
      lrLawApply(els, ps);
      if (lrPgOn()) lrGoPage(Math.round(fr * (lrPgGeom().n - 1))); else if (at && sc.scrollTop > 0) sc.scrollTop += at.getBoundingClientRect().top - t0;
      lrRepaint();
      lrQueue();
    });
  }
  function lrLawApply(els, packs) {
    LCALC.lawQuotes(els.map(function (el) { return { t: el.textContent, h: /^H/.test(el.tagName) }; }), packs).forEach(function (q, i) {
      if (!q) return;
      var el = els[i];
      el.classList.add('law-q');
      if (!q.len) return;
      var n = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
      if (!n || n.data.length < q.len) return; // เลขมาตราคร่อมหลาย node = ไม่ห่อ
      if (n.data.length > q.len) n.splitText(q.len);
      var b = document.createElement('b');
      b.className = 'law-no';
      n.parentNode.insertBefore(b, n);
      b.appendChild(n);
    });
  }
  // หลังวาดหัวข้อ: วาดชั้นไฮไลต์ แล้วเลื่อนไปจุดที่รอ (ไฮไลต์/คั่นหน้า · ตำแหน่งเดิม · ตำแหน่งอ่านค้าง) ในเฟรมถัดไป (หลัง lrTop ของผู้เรียก)
  // พลิกหน้าย้อนจากต้นหัวข้อ (lr.toEnd) = ลงหน้าสุดท้ายของหัวข้อก่อนหน้า
  function lrAfterRender() {
    lrSelHide();
    lrCheckOld();
    lrMarkLaw();
    lrPaint();
    lrInkPaint();
    var p = lr.pending, toEnd = lr.toEnd;
    if (p && (p.sid !== lrReadKey() || p.part !== lrPartKey())) p = null; else lr.pending = null;
    lr.toEnd = false;
    if (!p && !toEnd) return;
    if (p && p.frac != null) lr.posLast = { sid: p.sid, part: p.part, frac: p.frac }; // ไม่เขียนทับตำแหน่งที่ซิงก์มาด้วย 0 ก่อนเลื่อนเสร็จ
    requestAnimationFrame(function () {
      var sc = $('lrScroll'), pg = lrPgOn();
      lrInkPaint();
      if (!p) { if (pg) lrGoPage(1e6); else sc.scrollTop = sc.scrollHeight; }
      else if (p.mark) {
        var el = $('lsText').querySelector('[data-mk="' + p.mark + '"]');
        if (!el) window.tanotToast(T('lrLost'));
        else if (pg) lrGoPage(lrPageOf(el));
        else el.scrollIntoView({ block: 'center' });
      } else if (pg) lrGoPage(Math.round((p.frac != null ? p.frac : p.rf || 0) * (lrPgGeom().n - 1)));
      else if (p.top != null) sc.scrollTop = p.top;
      else if (p.frac != null) sc.scrollTop = p.frac * Math.max(0, sc.scrollHeight - sc.clientHeight);
      lrQueue();
    });
  }
  function lrFrac() {
    if (lrPgOn()) { var g = lrPgGeom(); return g.n > 1 ? Math.min(1, lr.pg / (g.n - 1)) : 0; }
    var sc = $('lrScroll'), d = sc.scrollHeight - sc.clientHeight; return d > 0 ? Math.max(0, Math.min(1, sc.scrollTop / d)) : 0;
  }

  /* คั่นหน้า: ยึดที่ย่อหน้าแรกที่เห็นในจอ · ปุ่มกดค้างเมื่อมีคั่นหน้าของหัวข้อนี้อยู่ในจอ (กดอีกครั้ง = เอาออก) */
  function lrVisibleBms() {
    var sc = $('lrScroll').getBoundingClientRect(), top = sc.top + ($('viewLessons').classList.contains('lr-hide') ? 0 : 56);
    return Array.prototype.filter.call($('lsText').querySelectorAll('.lr-bmi'), function (el) {
      var r = lrBmRect(el);
      return r.bottom > top - 4 && r.top < sc.bottom && r.right > sc.left && r.left < sc.right;
    }).map(function (el) { return el.getAttribute('data-mk'); });
  }
  // ตำแหน่งของคั่นหน้า = ตัวอักษรแรกหลังไอคอน (ไอคอนแบบ inline ที่ต้นบรรทัดอาจไปค้างท้ายบรรทัดก่อน/หน้าก่อน)
  function lrBmRect(el) {
    var n = el.nextSibling;
    if (n && n.nodeType === 3 && n.nodeValue.length) {
      var rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, 1);
      var rs = rg.getClientRects();
      if (rs.length) return rs[rs.length - 1];
    }
    return el.getBoundingClientRect();
  }
  function lrMarkBtn() {
    var b = $('lrMark'), on = !!lr.mode && !!lrPartKey() && !$('lsBody').hidden && lrVisibleBms().length > 0;
    b.disabled = !lr.mode || !lrPartKey() || $('lsBody').hidden;
    b.setAttribute('aria-pressed', String(on));
  }
  function lrToggleBm() {
    if (!lr.mode || !lrPartKey()) return;
    var vis = lrVisibleBms();
    if (vis.length) {
      TanotData.update(MARKS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (m) { return !(m && vis.indexOf(m.id) >= 0); }); });
      lrRepaint();
      window.tanotToast(T('lrBmDel'), 'ok');
      return;
    }
    var model = lrTextModel(), sc = $('lrScroll').getBoundingClientRect(), top = sc.top + ($('viewLessons').classList.contains('lr-hide') ? 0 : 56), s = 0;
    for (var i = 0; i < model.nodes.length; i++) {
      if (lrPgOn()) { var off = lrNodeOnPage(model.nodes[i].n, sc, top); if (off >= 0) { s = model.nodes[i].s + off; break; } continue; }
      var r = model.nodes[i].n.parentNode.getBoundingClientRect();
      if (r.bottom > top) { s = model.nodes[i].s; break; }
    }
    var a = LCALC.anchorOf(model.text, s, Math.min(model.text.length, s + 60)), now = Date.now();
    if (!a.quote.trim()) return;
    lrWriteMark({ v: 1, id: LCALC.markId(now), type: 'bm', mode: lr.mode, sid: lrReadKey(), part: lrPartKey(), subj: lrSubjLabel(),
      label: $('lsTitle').textContent, crumb: $('lsCrumb').textContent, quote: a.quote, pre: a.pre, post: a.post, at: a.at,
      frac: lrFrac(), createdAt: now, updatedAt: now });
    lrRepaint();
    window.tanotToast(T('lrBmAdd'), 'ok');
  }
  function lrWriteMark(m, drop) {
    drop = drop || [];
    TanotData.update(MARKS_KEY, function (a) {
      a = (Array.isArray(a) ? a : []).filter(function (x) { return !(x && (x.id === m.id || drop.indexOf(x.id) >= 0)); });
      a.push(m);
      return a;
    });
  }
  function lrPatchMark(id, patch) {
    var out = null;
    TanotData.update(MARKS_KEY, function (a) {
      a = Array.isArray(a) ? a.slice() : [];
      for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === id) { out = a[i] = Object.assign({}, a[i], patch, { updatedAt: Date.now() }); break; }
      return out ? a : undefined;
    });
    if (out) lrSyncCard(out);
    return out ? LCALC.cleanMark(out) : null;
  }
  function lrCardOf(id) { var cid = LCALC.hlCardId(id); return (TanotData.read(LAW_CARDS_KEY, []) || []).filter(function (c) { return c && c.id === cid; })[0] || null; }
  // มีการ์ดของไฮไลต์นี้อยู่แล้ว → แก้หน้าการ์ดตาม (ไม่ล้าง FSRS)
  function lrSyncCard(m) {
    var cid = LCALC.hlCardId(m.id);
    if (!lrCardOf(m.id)) return;
    TanotData.update(LAW_CARDS_KEY, function (a) {
      a = Array.isArray(a) ? a.slice() : [];
      for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === cid) { var c = LCALC.hlCard(m, Date.now(), a[i]); if (c) a[i] = c; return a; }
      return undefined;
    });
  }

  /* แถบเลือกข้อความ: วางใต้ช่วงที่เลือก (เมนูของ iOS อยู่เหนือช่วง) · ไม่มีที่ค่อยวางเหนือ */
  function lrSelHide() { $('lrSel').hidden = true; lr.sel = null; }
  function lrSelUpdate() {
    if (!lr.mode || document.querySelector('dialog[open]')) { lrSelHide(); return; }
    var sel = window.getSelection && window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) { lrSelHide(); return; }
    var rg = sel.getRangeAt(0), root = $('lsText');
    if (!root.contains(rg.startContainer) || !root.contains(rg.endContainer)) { lrSelHide(); return; }
    var model = lrTextModel(), s = lrOffsetOf(model, rg.startContainer, rg.startOffset), e = lrOffsetOf(model, rg.endContainer, rg.endOffset);
    while (s < e && /\s/.test(model.text.charAt(s))) s++;
    while (e > s && /\s/.test(model.text.charAt(e - 1))) e--;
    if (e <= s) { lrSelHide(); return; }
    lr.sel = { s: s, e: e, text: model.text.slice(s, e) };
    lrSelPlace(rg);
  }
  function lrSelPlace(rg) {
    var bar = $('lrSel');
    if (!rg) { var sel = window.getSelection(); if (!lr.sel || !sel.rangeCount) { lrSelHide(); return; } rg = sel.getRangeAt(0); }
    var rects = rg.getClientRects();
    if (!rects.length) { lrSelHide(); return; }
    bar.querySelector('[data-lrsel="fix"]').hidden = lr.mode !== 'course';
    bar.hidden = false;
    var first = rects[0], last = rects[rects.length - 1], w = bar.offsetWidth, h = bar.offsetHeight;
    var botLimit = window.innerHeight - ($('viewLessons').classList.contains('lr-hide') ? 8 : 120);
    var top = last.bottom + 10;
    if (top + h > botLimit) top = first.top - h - 10;
    top = Math.max(8, Math.min(window.innerHeight - h - 8, top));
    var left = Math.max(8, Math.min(window.innerWidth - w - 8, (last.left + last.right) / 2 - w / 2));
    bar.style.top = top + 'px'; bar.style.left = left + 'px';
  }
  function lrClearSel() { try { window.getSelection().removeAllRanges(); } catch (e) {} lrSelHide(); }
  function lrCopyText(s) {
    var done = function () { window.tanotToast(T('lrCopied'), 'ok'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(done, function () { if (document.execCommand('copy')) done(); });
    else if (document.execCommand('copy')) done();
  }
  // ไฮไลต์ช่วงที่เลือก (1 แตะ) · ทับไฮไลต์เดิม = รวมเป็นช่วงเดียว (โน้ตต่อกัน, การ์ดเดิมย้ายตาม) · withNote = เปิดแผ่นแก้ที่ช่องโน้ต
  function lrHlCreate(withNote) {
    var sl = lr.sel, part = lrPartKey(), sid = lrReadKey();
    if (!sl || !part) return;
    var s = sl.s, e = sl.e, all = readMarks(), now = Date.now();
    var over = all.filter(function (m) { var r = lr.ranges[m.id]; return m.type === 'hl' && m.sid === sid && m.part === part && r && r.start < e && r.end > s; })
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
    over.forEach(function (m) { s = Math.min(s, lr.ranges[m.id].start); e = Math.max(e, lr.ranges[m.id].end); });
    var model = lrTextModel(), a = LCALC.anchorOf(model.text, s, e), keep = over[0];
    var notes = over.map(function (m) { return m.note || ''; }).filter(function (x) { return x.trim(); });
    var m = { v: 1, id: keep ? keep.id : LCALC.markId(now), type: 'hl', mode: lr.mode, sid: sid, part: part, subj: lrSubjLabel(),
      label: $('lsTitle').textContent, crumb: $('lsCrumb').textContent, quote: a.quote, pre: a.pre, post: a.post, at: a.at,
      color: keep ? keep.color : rdPick(rdUi().hc, [0, 1, 2], 0), createdAt: keep ? keep.createdAt : now, updatedAt: now };
    if (notes.length) m.note = notes.join('\n');
    var drop = over.slice(1).map(function (x) { return x.id; });
    lrWriteMark(m, drop);
    if (drop.length) {
      var dropC = drop.map(LCALC.hlCardId);
      TanotData.update(LAW_CARDS_KEY, function (c) { return (Array.isArray(c) ? c : []).filter(function (x) { return !(x && dropC.indexOf(x.id) >= 0); }); });
    }
    lrSyncCard(LCALC.cleanMark(m));
    lrClearSel();
    lrRepaint();
    if (withNote) lrOpenSheet(m.id, true);
    return { id: m.id, before: over };
  }

  /* แผ่นแก้ไฮไลต์: หมวด (สี) · ขยาย/หดช่วงทีละคำ · โน้ต · การ์ดทบทวน · คัดลอก · ลบ (เลิกทำได้) */
  function lrWords(text) {
    if (lr.words && lr.words.text === text) return lr.words;
    var starts = [], ends = [];
    if (window.Intl && Intl.Segmenter) {
      var seg = new Intl.Segmenter('th', { granularity: 'word' });
      for (var it = seg.segment(text)[Symbol.iterator](), r = it.next(); !r.done; r = it.next()) {
        if (/\S/.test(r.value.segment)) { starts.push(r.value.index); ends.push(r.value.index + r.value.segment.length); }
      }
    } else {
      var re = /\S+/g, mm;
      while ((mm = re.exec(text))) { starts.push(mm.index); ends.push(mm.index + mm[0].length); }
    }
    lr.words = { text: text, starts: starts, ends: ends };
    return lr.words;
  }
  function lrSheetFill(m) {
    $('lrMkQ').textContent = m.quote;
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrc]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-lrc') === m.color)); });
    var has = !!lr.ranges[m.id];
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrn]'), function (b) { b.disabled = !has; });
    var card = !!lrCardOf(m.id);
    $('lrMkCard').setAttribute('aria-pressed', String(card));
    $('lrMkCardLbl').textContent = T(card ? 'lrMkCarded' : 'lrMkCard');
  }
  function lrOpenSheet(id, focusNote) {
    var m = findMark(id);
    if (!m || m.type !== 'hl') return;
    lrSelHide();
    lr.edit = id;
    lrSheetFill(m);
    $('lrMkNote').value = m.note || '';
    lrMarkOn(id);
    if (!$('lrMkDlg').open) $('lrMkDlg').showModal();
    if (focusNote) $('lrMkNote').focus();
  }
  function lrNoteFlush() {
    if (!lr.noteTimer) return;
    clearTimeout(lr.noteTimer); lr.noteTimer = 0;
    var id = lr.edit, v = $('lrMkNote').value;
    if (!id) return;
    var m = lrPatchMark(id, { note: v });
    if (m) Array.prototype.forEach.call($('lsText').querySelectorAll('mark.lr-hl[data-mk="' + id + '"]'), function (el) { el.classList.toggle('has-note', !!m.note); });
  }
  function lrNudge(edge, dir) {
    var id = lr.edit, r = lr.ranges[id];
    if (!id || !r) return;
    var model = lrTextModel(), w = lrWords(model.text), n = LCALC.nudge(r.start, r.end, edge, dir, w.starts, w.ends);
    if (n.start === r.start && n.end === r.end) return;
    var a = LCALC.anchorOf(model.text, n.start, n.end);
    var m = lrPatchMark(id, { quote: a.quote, pre: a.pre, post: a.post, at: a.at });
    lrRepaint();
    if (m) lrSheetFill(m);
  }
  function lrToggleCard() {
    var id = lr.edit, m = id && findMark(id), ex = id && lrCardOf(id);
    if (!m) return;
    var cid = LCALC.hlCardId(id);
    if (ex) {
      (ex.reps > 0 ? window.tanotConfirm(T('lrMkCardDel', { n: ex.reps }), { danger: true, okLabel: T('lrMkCardRm') }) : Promise.resolve(true)).then(function (ok) {
        if (!ok) return;
        TanotData.update(LAW_CARDS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.id === cid); }); });
        var cur = findMark(id); if (cur) lrSheetFill(cur);
      });
      return;
    }
    TanotData.update(LAW_CARDS_KEY, function (a) {
      a = Array.isArray(a) ? a.slice() : [];
      var i = -1; a.forEach(function (c, k) { if (c && c.id === cid) i = k; });
      var c = LCALC.hlCard(m, Date.now(), i >= 0 ? a[i] : null);
      if (!c) return undefined;
      if (i >= 0) a[i] = c; else a.push(c);
      return a;
    });
    lrSheetFill(m);
    window.tanotToast(T('lrMkCarded'), 'ok');
  }
  function lrDeleteMark() {
    var id = lr.edit, m = id && findMark(id);
    if (!m) return;
    var raw = (TanotData.read(MARKS_KEY, []) || []).filter(function (x) { return x && x.id === id; })[0], card = lrCardOf(id);
    TanotData.update(MARKS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && x.id === id); }); });
    if (card) TanotData.update(LAW_CARDS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.id === card.id); }); });
    lr.edit = '';
    $('lrMkDlg').close();
    lrRepaint();
    var t = window.tanotToast(T('lrDeleted'));
    if (t && raw) {
      var u = document.createElement('button');
      u.type = 'button'; u.className = 'btn sm ghost'; u.textContent = T('lrUndo');
      u.addEventListener('click', function () {
        lrWriteMark(raw);
        if (card) TanotData.update(LAW_CARDS_KEY, function (a) { a = (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.id === card.id); }); a.push(card); return a; });
        if (t.parentNode) t.parentNode.removeChild(t);
        if (lr.mode) lrRepaint();
        lrRenderMarks();
      });
      t.appendChild(u);
    }
    lrRenderMarks();
  }

  /* ลิ้นชัก แท็บ "คั่นหน้า·ไฮไลต์": วิชาที่เปิดอยู่ก่อน แล้วใหม่สุดก่อน · ค้นข้อความ/โน้ต/ชื่อหัวข้อ · แตะ = ไปที่ตำแหน่ง · ส่งออก .md */
  function lrSetTab(t) {
    lr.tab = t === 'mk' ? 'mk' : 'toc';
    $('lrTabToc').setAttribute('aria-selected', String(lr.tab === 'toc'));
    $('lrTabMk').setAttribute('aria-selected', String(lr.tab === 'mk'));
    $('lsTree').hidden = lr.tab !== 'toc';
    $('lrMkList').hidden = lr.tab !== 'mk';
    var ph = T(lr.tab === 'mk' ? 'lrFindMk' : 'lrFind');
    $('lrQ').placeholder = ph; $('lrQ').setAttribute('aria-label', ph);
  }
  function lrRenderMarks() {
    if (lr.tab !== 'mk' || !$('lrTocDlg').open) return;
    var q = $('lrQ').value.trim().toLowerCase(), sid = lr.mode ? lrReadKey() : '', all = readMarks();
    var list = all.filter(function (m) { return !q || (m.quote + '\n' + (m.note || '') + '\n' + m.label + '\n' + m.subj).toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return ((b.sid === sid) - (a.sid === sid)) || b.updatedAt - a.updatedAt; });
    var head = '<div class="lr-mk-head"><span class="mini">' + esc(T('lrMkCount', { n: OME_I18N.number(list.length) })) + '</span>' +
      (all.length ? '<button class="btn sm ghost" type="button" data-mkexport>' + icon('download') + ' ' + esc(T('lrExport')) + '</button>' : '') + '</div>';
    if (!all.length) { $('lrMkList').innerHTML = '<div class="empty compact"><p>' + esc(T('lrMkNone')) + '</p></div>'; return; }
    var rows = list.slice(0, 300).map(function (m) {
      var lead = m.type === 'bm' ? icon('bookmark') : '<span class="lr-sw" data-c="' + m.color + '"></span>';
      var title = m.type === 'bm' ? m.label || m.quote : m.quote;
      var meta = [m.subj, m.type === 'bm' ? '' : m.label].filter(Boolean).join(' · ');
      return '<button type="button" class="list-row" data-mkgo="' + esc(m.id) + '"><span class="lead">' + lead + '</span><span class="grow" data-i18n-skip>' +
        '<span class="title">' + esc(title) + '</span>' + (m.note ? '<span class="meta lr-mk-note">' + esc(m.note) + '</span>' : '') +
        '<span class="meta">' + esc(meta) + '</span></span>' + (lr.lost[m.id] ? '<span class="badge warn">' + esc(T('lrLost')) + '</span>' : '') + '</button>';
    }).join('');
    $('lrMkList').innerHTML = head + (rows ? '<div class="list lr-mk-list">' + rows + '</div>' : '<p class="mini">' + esc(T('noHits')) + '</p>');
  }
  function lrExportMd() {
    var md = LCALC.marksMd(readMarks(), { title: T('lrMdTitle'), bookmark: T('lrMdBm'), note: T('noteBtn') });
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    a.download = 'law-highlights-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.md';
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  // จุดเดิมก่อนกระโดด (สารบัญ/ค้น/รายการไฮไลต์) — ปุ่ม "กลับไปจุดเดิม" 15 วินาที เฉพาะกระโดดในวิชาเดิม
  function lrRemember() {
    if (!lr.mode || !lrPartKey()) { lr.ret = null; return; }
    lr.ret = { mode: lr.mode, sid: lrReadKey(), part: lrPartKey(), top: $('lrScroll').scrollTop, rf: lrFrac() };
  }
  function lrShowRet() {
    clearTimeout(lr.retTimer);
    var r = lr.ret, show = !!r && r.mode === lr.mode && r.sid === lrReadKey() && r.part !== lrPartKey();
    $('lrRet').hidden = !show;
    if (show) lr.retTimer = setTimeout(function () { $('lrRet').hidden = true; }, 15000);
  }
  function lrHideRet() { clearTimeout(lr.retTimer); $('lrRet').hidden = true; }
  function lrOpenPart(mode, sid, part, pending) {
    if (mode === 'course') {
      var idx = lr.course.entry.parts.map(function (p) { return p.title; }).indexOf(part);
      if (idx < 0) return false;
      lr.pending = pending; crsGo(idx);
      return true;
    }
    var cut = part.lastIndexOf('|'), fk = part.slice(0, cut), tp = part.slice(cut + 1);
    var f = ls.outline && ls.outline.files.filter(function (x) { return x.k === fk || x.id === fk; })[0];
    if (!f) return false;
    lr.pending = pending; lsOpen(f.id, tp, true);
    return true;
  }
  function lrBack() {
    var r = lr.ret;
    lrHideRet();
    if (!r || r.mode !== lr.mode || r.sid !== lrReadKey()) return;
    lr.ret = null;
    lrOpenPart(r.mode, r.sid, r.part, { sid: r.sid, part: r.part, top: r.top, rf: r.rf });
  }
  // ไปที่ไฮไลต์/คั่นหน้า: หัวข้อเดิม = เลื่อน · วิชาเดิม = เปิดหัวข้อ · ข้ามวิชา/ข้ามโหมด = lr.want (เปิดเมื่อโหลดวิชาเสร็จ)
  function lrGoMark(id) {
    var m = findMark(id);
    if (!m) return;
    $('lrTocDlg').close();
    if (lr.lost[m.id] && m.sid === lrReadKey() && m.part === lrPartKey()) { if (m.type === 'hl') lrOpenSheet(m.id); else window.tanotToast(T('lrLost')); return; }
    var pend = { sid: m.sid, part: m.part, mark: m.id };
    if (m.mode === lr.mode && m.sid === lrReadKey()) {
      if (m.part === lrPartKey()) { lr.pending = pend; lrAfterRender(); return; }
      lrRemember();
      if (!lrOpenPart(m.mode, m.sid, m.part, pend)) { lr.pending = null; window.tanotToast(T('lrLost')); return; }
      lrShowRet();
      return;
    }
    lr.want = pend; lr.want.mode = m.mode;
    if (m.mode === 'course') {
      if (!courseSubjectById(m.sid)) { lr.want = null; window.tanotToast(T('lrLost')); return; }
      if (lr.mode === 'course') { lr.pushed = false; lrHide(); $('viewLessons').style.display = 'none'; lr.course = null; }
      if (location.hash === '#course-' + m.sid) lrWantCourse(); else location.hash = '#course-' + m.sid;
    } else if (lr.mode === 'lessons') lrWantLessons();
    else { if (lr.mode === 'course') { lr.pushed = false; lr.course = null; } location.hash = '#lessons'; }
  }
  function lrWantCourse() {
    var w = lr.want;
    if (!w || w.mode !== 'course') return;
    var subj = courseSubjectById(w.sid), entry = LESSON_CONTENT[w.sid];
    if (!subj || !entry) { if (courseState[w.sid] && courseState[w.sid] !== 'loading') { lr.want = null; window.tanotToast(T('lrLost')); } return; }
    lr.want = null;
    var idx = entry.parts.map(function (p) { return p.title; }).indexOf(w.part);
    if (idx < 0) { window.tanotToast(T('lrLost')); return; }
    lr.pending = { sid: w.sid, part: w.part, mark: w.mark };
    crsOpen(subj, idx);
  }
  function lrWantLessons() {
    var w = lr.want;
    if (!w || w.mode !== 'lessons' || ls.state !== 'ok') return false;
    lr.want = null;
    var name = w.sid.slice(3), cut = w.part.lastIndexOf('|');
    if (!lsSubjects().some(function (s) { return s.name === name; })) { window.tanotToast(T('lrLost')); return true; }
    if (!w.part) { lr.pending = null; if (ls.subj === name && ls.outline) lsRenderTopic(); else lsSelectSubject(name, null); return true; } // เปิดวิชาจากแท็บบทเรียน (ยังไม่เคยอ่าน)
    lr.pending = { sid: w.sid, part: w.part, mark: w.mark, frac: w.frac };
    var resume = { file: w.part.slice(0, cut), topic: w.part.slice(cut + 1) };
    if (ls.subj === name && ls.outline) { if (!lrOpenPart('lessons', w.sid, w.part, lr.pending)) window.tanotToast(T('lrLost')); }
    else lsSelectSubject(name, resume);
    return true;
  }
  // ตำแหน่งอ่านค้าง (ซิงก์): เปลี่ยนหัวข้อ = เขียนทันที · เลื่อนเกิน 2% = หน่วง 1.5 วิ (ค่าคำนวณตอนเขียนจริง) · ปิด/ซ่อนหน้า = เขียนที่ค้าง
  function lrSavePos() {
    clearTimeout(lr.posTimer); lr.posTimer = 0;
    if (!lr.mode || !lrPartKey() || $('lsBody').hidden) return;
    var sid = lrReadKey(), part = lrPartKey(), frac = Math.round(lrFrac() * 1000) / 1000, l = lr.posLast;
    if (l && l.sid === sid && l.part === part && Math.abs(l.frac - frac) < 0.02) return;
    lr.posLast = { sid: sid, part: part, frac: frac };
    var label = $('lsTitle').textContent;
    TanotData.update(POS_KEY, function (m) { m = LCALC.cleanPos(m); m[sid] = { part: part, frac: frac, label: label, at: Date.now() }; return m; });
  }
  function lrQueuePos() {
    if (!lr.mode || !lrPartKey() || $('lsBody').hidden) return;
    var l = lr.posLast;
    if (!l || l.sid !== lrReadKey() || l.part !== lrPartKey()) { lrSavePos(); return; }
    if (!lr.posTimer) lr.posTimer = setTimeout(lrSavePos, 1500);
  }

  /* ── พลิกหน้าแบบหนังสือ · ปากกา · PDF (แถว 9g3) ──
     พลิกหน้า: tanot:law:ui.read.pg = 1 → #lsBody เป็นคอลัมน์ CSS สูงเท่าจอ (จอกว้างได้หน้าคู่ตาม --lr-w) เลื่อนด้วย translateX ทีละ "หน้า"
       (ความกว้าง + ช่องคอลัมน์) · แตะขอบซ้าย/ขวา 30% · ปัดนิ้ว · ลูกศร = พลิก · สุดหัวข้อ = ไปหัวข้อถัดไป/ก่อนหน้า (ย้อนกลับลงหน้าสุดท้าย)
     ปากกา: tanot:law:ink (sync list) = เส้นลายมือ ชั้นแยกจากต้นฉบับ ยึดกับย่อหน้า (ลำดับ blk + ข้อความต้นย่อหน้า bq)
       พิกัดตามการไหลของย่อหน้า หน่วย em ของย่อหน้านั้น (LawCalc.inkFlow/inkPos/inkFrag) → ขนาดตัวอักษร/พลิกหน้า/เลื่อน เส้นตามย่อหน้า
       เปลี่ยนความกว้างแล้วบรรทัดตัดต่างไป เส้นอาจคลาดจากคำเดิม · ปากกา/เมาส์เขียน นิ้วยังเลื่อน/พลิกได้ (Apple Pencil = touchType stylus)
       ปากกาไฮไลต์ = ลากทับข้อความ → ไฮไลต์จริงของ S4 · ยางลบ = ลบเส้น/ไฮไลต์ที่แตะ · เลิกทำได้ทีละขั้นในรอบที่เปิดปากกา
     PDF: ประกอบเนื้อหาเต็ม (หัวข้อนี้ / ทั้งไฟล์ / ทั้งวิชา) พร้อมไฮไลต์ + ลายมือใน #lrPrint แล้ว window.print() → "บันทึกเป็น PDF" */
  var INK_KEY = 'tanot:law:ink', SVGNS = 'http://www.w3.org/2000/svg';
  lr.packs = {}; lr.old = false;
  lr.pg = 0; lr.fr = 0; lr.toEnd = false; lr.ink = false; lr.undo = []; lr.stroke = null; lr.inkPaths = []; lr.touch = null; lr.swiped = 0; lr.endKey = ''; lr.hasPrev = lr.hasNext = false;
  function readInks() { return LCALC.cleanInks(TanotData.read(INK_KEY, [])); }
  function lrPgOn() { return !!lr.mode && rdUi().pg === 1; }
  function lrPgGeom() {
    var b = $('lsBody'), gap = parseFloat(getComputedStyle(b).columnGap) || 0, step = b.clientWidth + gap, bl = b.getBoundingClientRect().left, right = 0;
    Array.prototype.forEach.call(b.children, function (el) {
      if (el.id === 'lrInk') return;
      var r = el.getBoundingClientRect();
      if (r.width || r.height) right = Math.max(right, r.right - bl);
    });
    return { step: step, n: step > 0 ? Math.max(1, Math.ceil((right - 1) / step)) : 1 };
  }
  function lrGoPage(i) {
    var g = lrPgGeom();
    lr.pg = Math.max(0, Math.min(g.n - 1, i | 0));
    $('lsBody').style.transform = lr.pg ? 'translateX(' + (-lr.pg * g.step) + 'px)' : '';
    lrQueue();
  }
  function lrPageOf(el) {
    var r = el.classList.contains('lr-bmi') ? lrBmRect(el) : el.getBoundingClientRect(), b = $('lsBody').getBoundingClientRect();
    return Math.max(0, Math.floor((r.left - b.left + 1) / (lrPgGeom().step || 1)));
  }
  function lrTurn(d) {
    if (!lrPgOn() || $('lsBody').hidden) return;
    var g = lrPgGeom(), to = lr.pg + d;
    lrClearSel();
    if (to >= 0 && to < g.n) { lrGoPage(to); return; }
    if (d > 0 && lr.hasNext) lrStep(1);
    else if (d < 0 && lr.hasPrev) { lr.toEnd = true; lrStep(-1); }
  }
  /* ปุ่ม < > ของแถบล่าง: ปกติ = เปลี่ยนหัวข้อ · พลิกหน้าบนจอแคบ (ปุ่มเหลือแต่ลูกศร) = พลิกทีละหน้า */
  var lrNarrow = window.matchMedia('(max-width:700px)');
  function lrPgBtns() { return lrPgOn() && lrNarrow.matches; }
  function lrNavSync() {
    var pg = lrPgBtns(), n = pg ? lrPgGeom().n : 1;
    $('lsPrev').disabled = !lr.hasPrev && !(pg && lr.pg > 0);
    $('lsNext').disabled = !lr.hasNext && !(pg && lr.pg < n - 1);
    $('lsPrev').setAttribute('aria-label', T(pg ? 'lrPgPrev' : 'lsPrev'));
    $('lsNext').setAttribute('aria-label', T(pg ? 'lrPgNext' : 'lsNext'));
  }
  function lrNav(d) { if (lrPgBtns()) lrTurn(d); else lrStep(d); }
  // หลังเปลี่ยนโหมด/Aa/ขนาดจอ: คงตำแหน่งตามสัดส่วน (fr) แล้ววาดลายมือใหม่ · keep = โหมดเลื่อนไม่ต้องตั้ง scrollTop
  function lrRelayout(fr, keep) {
    if (!lr.mode) return;
    if (lrPgOn()) lrGoPage(Math.round(fr * (lrPgGeom().n - 1)));
    else if (!keep) { var sc = $('lrScroll'); sc.scrollTop = fr * Math.max(0, sc.scrollHeight - sc.clientHeight); }
    lrInkPaint();
    if (!$('lrSel').hidden) lrSelPlace();
    lrQueue();
  }
  function lrCaret(x, y) {
    if (document.caretRangeFromPoint) { var r = document.caretRangeFromPoint(x, y); return r ? { node: r.startContainer, off: r.startOffset } : null; }
    if (document.caretPositionFromPoint) { var p = document.caretPositionFromPoint(x, y); return p ? { node: p.offsetNode, off: p.offset } : null; }
    return null;
  }
  // ตำแหน่งตัวอักษรแรกของ text node ที่อยู่บนหน้าที่เห็น (-1 = ไม่อยู่บนหน้านี้)
  function lrNodeOnPage(n, sc, top) {
    var rg = document.createRange(); rg.selectNodeContents(n);
    var rs = rg.getClientRects();
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (r.width > 0 && r.bottom > top && r.top < sc.bottom && r.right > sc.left + 1 && r.left < sc.right - 1) {
        var c = lrCaret(r.left + 1, r.top + r.height / 2);
        return c && c.node === n ? c.off : 0;
      }
    }
    return -1;
  }

  /* ลายมือ: ย่อหน้า = LR_BLOCK ในกล่องข้อความ + เส้นเว้นให้เขียน (.write-line — เขียนบนเส้นไหนยึดกับเส้นนั้น) · ลำดับเดียวกันทุกครั้งที่วาด เพราะ HTML สร้างจากข้อมูลชุดเดียว */
  function lrBlocks(root) { return root.querySelectorAll(LR_BLOCK + ',.write-line'); }
  // เส้นเว้นให้เขียนไม่มีข้อความ → ป้ายคงที่ '…' · ลายมือเก่าที่เกาะบรรทัดจุด (<p> จุดล้วน) นับเป็นเส้นเดียวกัน
  function lrBq(el) { return el.classList && el.classList.contains('write-line') ? '…' : (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24); }
  function lrBqKey(bq) { return /^[.…_\s]+$/.test(bq || '') ? '…' : bq; }
  function lrInkBlock(blocks, k) {
    var b = blocks[k.blk], q = lrBqKey(k.bq);
    if (b && (!q || lrBq(b) === q)) return b;
    if (!q) return null;
    for (var d = 1; d < blocks.length; d++) {
      if (blocks[k.blk - d] && lrBq(blocks[k.blk - d]) === q) return blocks[k.blk - d];
      if (blocks[k.blk + d] && lrBq(blocks[k.blk + d]) === q) return blocks[k.blk + d];
    }
    return null;
  }
  function lrFs(el) { return parseFloat(getComputedStyle(el).fontSize) || 16; }
  function lrFrags(el, base, fs) {
    var br = base.getBoundingClientRect();
    return Array.prototype.map.call(el.getClientRects(), function (r) {
      return { left: (r.left - br.left) / fs, top: (r.top - br.top) / fs, width: r.width / fs, height: r.height / fs };
    }).filter(function (f) { return f.width > 0 && f.height > 0; });
  }
  // เส้นที่เก็บ → จุดเป็น px เทียบมุมซ้ายบนของ base
  function lrInkPoints(k, blk, base) {
    var fs = lrFs(blk), fr = lrFrags(blk, base, fs);
    if (!fr.length) return null;
    var kk = LCALC.inkFrag(k.pts[1], fr), out = [];
    for (var i = 0; i < k.pts.length; i += 2) { var p = LCALC.inkPos(k.pts[i], k.pts[i + 1], kk, fr); out.push(p.x * fs, p.y * fs); }
    return { pts: out, w: k.w * fs };
  }
  function lrPathD(pts) {
    var r = function (v) { return Math.round(v * 10) / 10; }, d = 'M' + r(pts[0]) + ' ' + r(pts[1]);
    if (pts.length < 4) return d + 'l0.01 0';
    for (var i = 2; i < pts.length; i += 2) d += 'L' + r(pts[i]) + ' ' + r(pts[i + 1]);
    return d;
  }
  function lrInkPath(svg, pts, w, c, cls, id) {
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', lrPathD(pts)); p.setAttribute('stroke-width', String(Math.round(w * 100) / 100)); p.setAttribute('data-c', String(c || 0));
    if (cls) p.setAttribute('class', cls);
    if (id) p.setAttribute('data-ik', id);
    svg.appendChild(p);
    return p;
  }
  function lrInkPaint() {
    var svg = $('lrInk');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    lr.inkPaths = [];
    if (!lr.mode || !lrPartKey() || $('lsBody').hidden) return;
    var sid = lrReadKey(), part = lrPartKey(), blocks = lrBlocks($('lsText')), base = $('lsBody');
    readInks().forEach(function (k) {
      if (k.mode !== lr.mode || k.sid !== sid || k.part !== part) return;
      var b = lrInkBlock(blocks, k), g = b && lrInkPoints(k, b, base);
      if (!g) return;
      lrInkPath(svg, g.pts, g.w, k.c, '', k.id);
      lr.inkPaths.push({ id: k.id, pts: g.pts, w: g.w });
    });
  }
  function lrInkTool() { var t = rdUi().it; return t === 'mk' || t === 'er' ? t : 'pen'; }
  function lrInkColor(tool) { return rdPick(tool === 'mk' ? rdUi().hc : rdUi().ic, [0, 1, 2], 0); }
  function lrInkSet(on) {
    var v = $('viewLessons');
    lr.ink = !!on && !!lr.mode;
    if (lr.ink) v.setAttribute('data-ink', ''); else v.removeAttribute('data-ink');
    $('lrPen').setAttribute('aria-pressed', String(lr.ink));
    $('lrInkBar').hidden = !lr.ink;
    lr.stroke = null;
    if (lr.ink) { lrClearSel(); v.classList.remove('lr-hide'); lrInkBarSync(); } else { lr.undo = []; inkClearAllSync(); }
  }
  function lrInkBarSync() {
    var t = lrInkTool(), c = lrInkColor(t);
    Array.prototype.forEach.call(document.querySelectorAll('[data-ink]'), function (b) { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.getAttribute('data-ink') === t)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-inkc]'), function (b) {
      var i = +b.getAttribute('data-inkc');
      b.setAttribute('aria-pressed', String(i === c));
      b.disabled = t === 'er';
      b.setAttribute('aria-label', T((t === 'mk' ? 'lrC' : 'lrPc') + i));
      b.querySelector('.lr-sw').classList.toggle('pen', t !== 'mk');
    });
    $('lrInkUndo').disabled = !lr.undo.length;
    $('lrInkClear').disabled = !lrPageInks().length;
  }
  // ลายมือของหัวข้อที่เปิดอยู่ (เส้นปากกา — ไฮไลต์เป็นของ S4 ไม่ล้างที่นี่)
  function lrPageInks() {
    if (!lr.mode) return [];
    var sid = lrReadKey(), part = lrPartKey();
    return readInks().filter(function (k) { return k.sid === sid && k.part === part; });
  }
  function lrInkClearPage() {
    var ks = lrPageInks();
    if (!ks.length) return;
    window.tanotConfirm(T('lrInkClearAsk', { n: ks.length }), { danger: true, okLabel: T('lrInkClearOk') }).then(function (ok) {
      if (!ok) return;
      var ids = ks.map(function (k) { return k.id; });
      TanotData.update(INK_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && ids.indexOf(x.id) >= 0); }); });
      lr.undo.push({ t: 'inks', ks: ks });
      lrInkPaint(); lrInkBarSync();
    });
  }
  // ล้างลายมือทั้งวิชา (หน้าวิชา): บทสรุปของวิชา (sid = id วิชา) + บทเรียนเต็ม ('ls:<ชื่อวิชา>')
  function subjInks(s) {
    var sids = [s.id], ln = subjLsName(s);
    if (ln) sids.push('ls:' + ln);
    return readInks().filter(function (k) { return sids.indexOf(k.sid) >= 0; });
  }
  function inkClearAllSync() { var b = $('clInkClearAll'); if (b) b.hidden = !(route.subject && subjInks(route.subject).length); }
  function inkClearAll() {
    var s = route.subject, ks = s ? subjInks(s) : [];
    if (!ks.length) return;
    window.tanotConfirm(T('inkClearAllAsk', { n: ks.length, s: s.label }), { danger: true, okLabel: T('lrInkClearOk') }).then(function (ok) {
      if (!ok) return;
      var ids = ks.map(function (k) { return k.id; });
      TanotData.update(INK_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && ids.indexOf(x.id) >= 0); }); });
      inkClearAllSync();
    });
  }
  function lrLocal(e) { var br = $('lsBody').getBoundingClientRect(); return [e.clientX - br.left, e.clientY - br.top]; }
  function lrInkDown(e) {
    if (!lr.ink || e.button > 0 || e.pointerType === 'touch' || $('lsBody').hidden) return; // นิ้ว = เลื่อน/พลิกตามเดิม
    if (e.target.closest && e.target.closest('button,a,input,textarea,select,label,summary,.lfig-slot')) return;
    e.preventDefault();
    try { $('lrScroll').setPointerCapture(e.pointerId); } catch (x) {}
    var tool = lrInkTool(), fs = parseFloat(getComputedStyle($('lsText')).getPropertyValue('--ld-fs')) || 17;
    lr.stroke = { tool: tool, id: e.pointerId, pts: lrLocal(e), x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, path: null };
    if (tool === 'er') { lrErase(e); return; }
    lr.stroke.path = lrInkPath($('lrInk'), lr.stroke.pts, tool === 'mk' ? fs * 1.15 : fs * 0.12, lrInkColor(tool), tool === 'mk' ? 'mk' : '', '');
  }
  function lrInkMove(e) {
    var st = lr.stroke;
    if (!st || e.pointerId !== st.id) return;
    e.preventDefault();
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    if (!evs.length) evs = [e];
    evs.forEach(function (ev) {
      if (st.tool === 'er') { lrErase(ev); return; }
      var p = lrLocal(ev);
      st.pts.push(p[0], p[1]); st.x1 = ev.clientX; st.y1 = ev.clientY;
    });
    if (st.path) st.path.setAttribute('d', lrPathD(st.pts));
  }
  function lrInkUp(e) {
    var st = lr.stroke;
    if (!st || e.pointerId !== st.id) return;
    lr.stroke = null;
    if (st.path && st.path.parentNode) st.path.parentNode.removeChild(st.path);
    if (e.type === 'pointercancel' || st.tool === 'er') { lrInkBarSync(); return; }
    if (st.tool === 'mk') lrMkEnd(st); else lrPenEnd(st);
    lrInkBarSync();
  }
  // จุดแรกของเส้น → ย่อหน้าที่ใกล้ที่สุด (กล่องย่อในคอลัมน์เดียวกันก่อน) แล้วเก็บทุกจุดเทียบกล่องนั้น
  function lrPenEnd(st) {
    var pts = LCALC.inkSimplify(st.pts, 0.75), base = $('lsBody'), best = null, bd = Infinity;
    Array.prototype.forEach.call(lrBlocks($('lsText')), function (b, i) {
      var fs = lrFs(b), fr = lrFrags(b, base, fs);
      if (!fr.length) return;
      var x = pts[0] / fs, y = pts[1] / fs, f = LCALC.inkFlow(x, y, fr), g = fr[f.k];
      var dx = x < g.left ? g.left - x : x > g.left + g.width ? x - g.left - g.width : 0;
      var dy = y < g.top ? g.top - y : y > g.top + g.height ? y - g.top - g.height : 0;
      var d = (dx * 4 + dy) * fs;
      if (d < bd) { bd = d; best = { i: i, b: b, fs: fs, g: g, cum: f.y - (y - g.top) }; }
    });
    if (!best) return;
    var out = [];
    for (var i = 0; i < pts.length; i += 2) out.push(pts[i] / best.fs - best.g.left, best.cum + (pts[i + 1] / best.fs - best.g.top));
    var now = Date.now(), k = LCALC.cleanInk({ id: LCALC.inkId(now), mode: lr.mode, sid: lrReadKey(), part: lrPartKey(), blk: best.i, bq: lrBq(best.b),
      c: lrInkColor('pen'), w: 0.12, pts: out, createdAt: now });
    if (!k) return;
    TanotData.update(INK_KEY, function (a) { a = Array.isArray(a) ? a.slice() : []; a.push(k); return a; });
    lr.undo.push({ t: 'ink', id: k.id });
    lrInkPaint();
  }
  // ปากกาไฮไลต์: ต้นเส้น → ปลายเส้น ขยายให้เต็มคำ แล้วสร้างไฮไลต์แบบเดียวกับแถบเลือกข้อความ
  function lrMkEnd(st) {
    var a = lrCaret(st.x0, st.y0), b = lrCaret(st.x1, st.y1), root = $('lsText');
    if (!a || !b || !root.contains(a.node) || !root.contains(b.node)) return;
    var model = lrTextModel(), text = model.text, s = lrOffsetOf(model, a.node, a.off), e = lrOffsetOf(model, b.node, b.off);
    if (e < s) { var t = s; s = e; e = t; }
    var w = lrWords(text), i;
    for (i = 0; i < w.starts.length; i++) if (w.starts[i] <= s && s < w.ends[i]) { s = w.starts[i]; break; }
    for (i = 0; i < w.starts.length; i++) if (w.starts[i] < e && e <= w.ends[i]) { e = w.ends[i]; break; }
    if (e === s) for (i = 0; i < w.starts.length; i++) if (w.starts[i] <= s && s < w.ends[i]) { e = w.ends[i]; break; }
    while (s < e && /\s/.test(text.charAt(s))) s++;
    while (e > s && /\s/.test(text.charAt(e - 1))) e--;
    if (e <= s) return;
    lr.sel = { s: s, e: e, text: text.slice(s, e) };
    var r = lrHlCreate(false);
    if (r) lr.undo.push({ t: 'hl', id: r.id, before: r.before });
  }
  function lrErase(ev) {
    var p = lrLocal(ev), hit = '';
    lr.inkPaths.some(function (q) {
      for (var i = 0; i < q.pts.length; i += 2) if (Math.abs(q.pts[i] - p[0]) + Math.abs(q.pts[i + 1] - p[1]) < 14 + q.w) { hit = q.id; return true; }
      return false;
    });
    if (hit) {
      var k = readInks().filter(function (x) { return x.id === hit; })[0];
      TanotData.update(INK_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && x.id === hit); }); });
      if (k) lr.undo.push({ t: 'unink', k: k });
      lrInkPaint(); lrInkBarSync();
      return;
    }
    var el = document.elementFromPoint(ev.clientX, ev.clientY), hl = el && el.closest && el.closest('mark.lr-hl'), id = hl && hl.getAttribute('data-mk');
    var raw = id && (TanotData.read(MARKS_KEY, []) || []).filter(function (x) { return x && x.id === id; })[0];
    if (!raw) return;
    var card = lrCardOf(id);
    TanotData.update(MARKS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && x.id === id); }); });
    if (card) TanotData.update(LAW_CARDS_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.id === card.id); }); });
    lr.undo.push({ t: 'unhl', m: raw, card: card });
    lrRepaint(); lrInkBarSync();
  }
  function lrInkUndo() {
    var u = lr.undo.pop();
    if (!u) return;
    if (u.t === 'inks') TanotData.update(INK_KEY, function (a) { var ids = u.ks.map(function (k) { return k.id; }); return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && ids.indexOf(x.id) >= 0); }).concat(u.ks); });
    else if (u.t === 'ink') TanotData.update(INK_KEY, function (a) { return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && x.id === u.id); }); });
    else if (u.t === 'unink') TanotData.update(INK_KEY, function (a) { a = (Array.isArray(a) ? a : []).filter(function (x) { return !(x && x.id === u.k.id); }); a.push(u.k); return a; });
    else if (u.t === 'hl') TanotData.update(MARKS_KEY, function (a) {
      var ids = u.before.map(function (m) { return m.id; }).concat(u.id);
      return (Array.isArray(a) ? a : []).filter(function (x) { return !(x && ids.indexOf(x.id) >= 0); }).concat(u.before);
    });
    else if (u.t === 'unhl') {
      lrWriteMark(u.m);
      if (u.card) TanotData.update(LAW_CARDS_KEY, function (a) { a = (Array.isArray(a) ? a : []).filter(function (c) { return !(c && c.id === u.card.id); }); a.push(u.card); return a; });
    }
    lrRepaint(); lrInkBarSync();
  }

  /* PDF: ประกอบส่วนละหัวข้อ (ข้อความเต็มจากข้อมูลชุดเดียวกับหน้าจอ) + ไฮไลต์ + ลายมือ (svg ต่อย่อหน้า พิมพ์ไม่ฉีกย่อหน้านั้น)
     ธีมมืด → พิมพ์ด้วยธีมสว่างชั่วคราว (คืนค่าเมื่อปิดหน้าพิมพ์) · ชื่อไฟล์ = document.title ชั่วคราว */
  function lrPdfLabel() {
    $('lrPdfAllLbl').textContent = T(lr.mode === 'course' ? 'lrPdfSubj' : 'lrPdfFile');
    var off = !lr.mode || $('lsBody').hidden;
    $('lrPdfTopic').disabled = off;
    $('lrPdfAll').disabled = off || (lr.mode === 'lessons' && !ls.lesson);
  }
  // หัวข้อของบทสรุปวิชา: idx < 0 = ทุกหัวข้อ
  function crsPdfSections(subject, entry, idx) {
    var out = [], fixes = readFixes();
    entry.parts.forEach(function (p, i) {
      if (idx >= 0 && i !== idx) return;
      var g = crsGroupOf(entry, i);
      out.push({ part: p.title, crumb: subject.label + (g ? ' · ' + g : ''), title: p.title, html: '<div class="prose">' + figuresHtml(subject.id, p.md, LCALC.fixesFor(fixes, subject.id, p.title)) + '</div>' });
    });
    return out;
  }
  function lrPdfSections(all) {
    var out = [];
    if (lr.mode === 'course') return crsPdfSections(lr.course.subject, lr.course.entry, all ? -1 : lr.course.idx);
    if (lr.mode === 'lessons' && ls.file && ls.lesson) {
      var labs = lsTopicLabels(ls.file), fk = ls.file.k || ls.file.id;
      ls.lesson.chapters.forEach(function (ch) {
        ch.topics.forEach(function (t) {
          if (!all && t.id !== ls.topicId) return;
          out.push({ part: fk + '|' + t.id, crumb: lsFileLabel(ls.file) + (ch.t ? ' · ' + ch.t : ''), title: labs[t.id] || '', html: lsParasHtml(t, false),
            fig: figSlotHtml(figMap(), 'ls-' + fk, 't' + t.id, '') }); // รูปของหัวข้อ (อยู่นอกกล่องข้อความเหมือนหน้าจอ → ลำดับย่อหน้าของลายมือตรงกัน)
        });
      });
    }
    return out;
  }
  function lrPdf(all) {
    if (!lr.mode || $('lsBody').hidden) return;
    var secs = lrPdfSections(all);
    if (!secs.length) return;
    if ($('lrAaDlg').open) $('lrAaDlg').close();
    lrPrintSecs(secs, lr.mode, lrReadKey(), all ? lrSubjLabel() + (lr.mode === 'lessons' ? ' - ' + lsFileLabel(ls.file).replace(/\.pdf$/i, '') : '') : lrSubjLabel() + ' - ' + secs[0].title);
  }
  function lrPrintSecs(secs, mode, sid, name) {
    var old = $('lrPrint');
    if (old) old.parentNode.removeChild(old);
    var html = document.documentElement, dark = html.getAttribute('data-theme') === 'dark', t0 = document.title;
    var box = document.createElement('div');
    box.id = 'lrPrint'; box.className = 'lr-print'; box.setAttribute('data-i18n-skip', ''); box.setAttribute('aria-hidden', 'true');
    box.innerHTML = secs.map(function (x) {
      return '<section class="lp-sec"><p class="lp-crumb">' + esc(x.crumb) + '</p><h1 class="ls-title">' + esc(x.title) + '</h1>' + (x.fig || '') + '<div class="ld-reader lp-text">' + x.html + '</div></section>';
    }).join('');
    document.body.appendChild(box);
    var marks = readMarks(), inks = readInks();
    Array.prototype.forEach.call(box.querySelectorAll('.lp-sec'), function (sec, i) {
      var part = secs[i].part, root = sec.querySelector('.lp-text');
      lrPaintIn(root, marks.filter(function (m) { return m.mode === mode && m.sid === sid && m.part === part; }), function () {});
      var blocks = lrBlocks(root);
      inks.forEach(function (k) {
        if (k.mode !== mode || k.sid !== sid || k.part !== part) return;
        var b = lrInkBlock(blocks, k), g = b && lrInkPoints(k, b, b);
        if (!g) return;
        var svg = b.querySelector('svg.lr-ink');
        if (!svg) {
          svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'lr-ink'); svg.setAttribute('aria-hidden', 'true');
          b.classList.add('lp-blk'); b.insertBefore(svg, b.firstChild);
        }
        lrInkPath(svg, g.pts, g.w, k.c, '', '');
      });
    });
    document.title = name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (dark) html.setAttribute('data-theme', 'light');
    html.classList.add('lr-printing');
    var mq = window.matchMedia ? window.matchMedia('print') : null, printing = false;
    var done = function () {
      if (!box) return;
      window.removeEventListener('afterprint', done);
      if (mq && mq.removeListener) mq.removeListener(onMq);
      html.classList.remove('lr-printing');
      if (dark) html.setAttribute('data-theme', 'dark');
      document.title = t0;
      if (box.parentNode) box.parentNode.removeChild(box);
      box = null;
    };
    var onMq = function (q) { if (q.matches) printing = true; else if (printing) done(); };
    window.addEventListener('afterprint', done);
    if (mq && mq.addListener) mq.addListener(onMq);
    window.print();
  }

  /* ── บทสรุปวิชา (course) ── */
  function crsGroupOf(entry, idx) {
    var at = 0, g = (entry.groups || []).filter(function (x) { var hit = idx >= at && idx < at + x.count; at += x.count; return hit; })[0];
    return g ? g.label : '';
  }
  // หัวข้อล่าสุด: ตำแหน่งอ่านค้างที่ซิงก์ (tanot:law:pos) ก่อน แล้วค่อยของเครื่องนี้ (tanot:law:ui.course)
  function crsLast(sid) {
    var p = readPos()[sid], e = LESSON_CONTENT[sid];
    if (p && e && e.parts) {
      var i = e.parts.map(function (x) { return x.title; }).indexOf(p.part); if (i >= 0) return i;
      // ตำแหน่งที่ซิงก์ชี้หัวข้อที่ไม่มีแล้ว (เนื้อหาวิชาเปลี่ยนชุด เช่น วิ.แพ่ง ฉบับสรุป → เต็ม) = เลขหัวข้อที่จำในเครื่องก็เป็นของชุดเก่า → เริ่มหัวข้อแรก
      if (p.part) return -1;
    }
    var u = lawUi().course; return isPlainObj(u) && typeof u[sid] === 'number' ? u[sid] : -1;
  }
  function crsOpen(subject, idx) {
    var entry = subject && LESSON_CONTENT[subject.id];
    if (!entry || !entry.parts || !entry.parts.length) return;
    lrStopOwnTts();
    lr.course = { subject: subject, entry: entry, idx: Math.max(0, Math.min(entry.parts.length - 1, idx | 0)), hash: location.hash.replace(/^#/, '') };
    lrShow('course');
    if (!lr.pushed) { try { history.pushState({ lawReader: 1 }, ''); lr.pushed = true; } catch (e) {} }
    var pos = readPos()[subject.id], pt = entry.parts[lr.course.idx].title;
    if (!lr.pending && pos && pos.part === pt) lr.pending = { sid: subject.id, part: pt, frac: pos.frac };
    crsRender();
  }
  function crsRender() {
    var c = lr.course, sid = c.subject.id, p = c.entry.parts[c.idx];
    $('lsStatus').textContent = '';
    $('lsBody').hidden = false;
    $('lsCrumb').textContent = c.subject.label + (crsGroupOf(c.entry, c.idx) ? ' · ' + crsGroupOf(c.entry, c.idx) : '');
    $('lrName').textContent = $('lsTitle').textContent = p.title;
    lrNo(c.entry, c.idx);
    $('lsSource').hidden = true;
    $('lsFig').innerHTML = '';
    $('lsText').innerHTML = '<div class="prose" data-i18n-skip>' + figuresHtml(sid, p.md, LCALC.fixesFor(readFixes(), sid, p.title)) + '</div>';
    lr.hasPrev = c.idx > 0;
    lr.hasNext = c.idx < c.entry.parts.length - 1;
    lrNavSync();
    var u = lawUi().course; u = isPlainObj(u) ? u : {}; u[sid] = c.idx; saveLawUi({ course: u });
    lrRenderEnd();
    lrRenderToc();
    lrAfterRender();
    lrQueue();
  }
  // แผ่นเลขบทบนแถบบน (นอก .lr-page — ชื่อในหน้าต้องตัดบรรทัดเหมือนเดิม ลายมือเก่าผูกอยู่)
  function lrNo(entry, idx) {
    var at = 0, no = '';
    (entry && entry.groups && entry.groups.length ? entry.groups : entry ? [{ count: entry.parts.length }] : []).forEach(function (g) {
      if (idx >= at && idx < at + g.count) { var t = LCALC.tocNums(entry.parts.slice(at, at + g.count).map(function (p) { return p.title; })); no = t ? t[idx - at].no : ''; }
      at += g.count;
    });
    $('lrNo').textContent = no; $('lrNo').hidden = !no;
  }
  function crsGo(i, keepTts) {
    var c = lr.course;
    if (!c || i < 0 || i >= c.entry.parts.length) return;
    if (!keepTts) lrStopOwnTts();
    c.idx = i; crsRender(); lrTop();
  }
  function crsOnPart(k) {
    if (k >= 0 && lr.mode === 'course' && lr.course && k !== lr.course.idx) crsGo(k, true);
    var pr = $('lsText').querySelector('.prose');
    if (pr) pr.classList.toggle('now', k >= 0);
  }
  function crsClose(viaUi) {
    if (lr.mode !== 'course') return;
    if (viaUi && lr.pushed) { history.back(); return; } // popstate ปิดต่อ
    lr.pushed = false;
    lrHide();
    $('viewLessons').style.display = 'none';
    lr.course = null;
    renderLessonContent(currentSubjectFilter);
  }

  /* ── สารบัญ (ลิ้นชัก) + ค้นหัวข้อ ── */
  function lrTick(read) { return read ? icon('circle-check') + '<span class="sr-only">' + esc(T('readDone')) + '</span>' : ''; }
  function lrSnip(text, m) { return m ? '<span class="ls-snip">' + snipHtml(text, m) + '</span>' : ''; } // ข้อความรอบคำที่เจอ ใต้ชื่อหัวข้อ
  function lrRenderToc() {
    if (lr.tab === 'mk') { lrRenderMarks(); return; }
    var q = $('lrQ').value.trim(), find = LCALC.matcher(q);
    if (lr.mode === 'course' && lr.course) {
      var c = lr.course, rm = getLessonReadMap(c.subject.id), at = 0, html = '';
      var row = function (p, i, snip) {
        var cur = i === c.idx;
        return '<button type="button" class="ls-tp' + (cur ? ' on' : '') + '" data-crs="' + i + '"' + (cur ? ' aria-current="true"' : '') + '><span>' + esc(p.title) + (snip || '') + '</span>' + lrTick(rm[p.title]) + '</button>';
      };
      if (q) {
        var fixes = readFixes();
        html = c.entry.parts.map(function (p, i) {
          var t = partMd(c.subject.id, p, fixes), m = find(t);
          return m || find(p.title) ? row(p, i, lrSnip(t, m)) : '';
        }).join('');
      } else {
        var groups = c.entry.groups && c.entry.groups.length ? c.entry.groups : [{ label: '', count: c.entry.parts.length }];
        groups.forEach(function (g) {
          html += (g.label ? '<div class="ls-ch">' + esc(g.label) + '</div>' : '') + c.entry.parts.slice(at, at + g.count).map(function (p, j) { return row(p, at + j); }).join('');
          at += g.count;
        });
      }
      $('lsTree').innerHTML = html || '<p class="mini">' + esc(T('noHits')) + '</p>';
      return;
    }
    if (q && ls.outline) { $('lsTree').innerHTML = lsSearchHtml(find) || '<p class="mini">' + esc(T('noHits')) + '</p>'; return; }
    lsRenderTree();
  }
  function lrOpenToc(find, tab) {
    if (find || (tab || 'toc') !== lr.tab) $('lrQ').value = '';
    lrSetTab(tab || 'toc');
    $('lrTocDlg').showModal();
    lrRenderToc();
    if (find) $('lrQ').focus();
    else { var cur = $('lsTree').querySelector('[aria-current="true"]'); if (cur && lr.tab === 'toc') cur.scrollIntoView({ block: 'center' }); }
  }

  /* ── บทเรียนตามหัวข้อ (lessons) ── */
  var ls = { idx: null, state: '', subj: '', outline: null, oseq: 0, seq: 0, file: null, lesson: null, topicId: '', open: {} };
  function lsUi() { var u = lawUi().lessons; return isPlainObj(u) ? u : {}; }
  function lsSave(patch) { saveLawUi({ lessons: Object.assign(lsUi(), patch) }); }
  function lsStatus(key) { $('lsRetry').hidden = key !== 'lcError' && key !== 'lsError'; liveStatus($('lsStatus'), key ? function () { return T(key); } : function () { return ''; }); }
  function lsSubjects() { return ls.idx ? ls.idx.subjects.filter(function (s) { return s.outline; }) : []; }
  function lsFileLabel(f) { return ls.subj && f.src.indexOf(ls.subj + '/') === 0 ? f.src.slice(ls.subj.length + 1) : f.src; }
  // ชื่อหัวข้อที่แสดง: ชื่อจริง · หัวข้อต่อ = ชื่อหัวข้อก่อนหน้า (ต่อ) · ไม่มีชื่อ = หน้าเริ่ม
  function lsTopicLabels(f) {
    var out = {}, last = '';
    f.ch.forEach(function (c) {
      c.tp.forEach(function (t) {
        var base = t.t || T('ldPage', { n: t.p });
        out[t.id] = t.c ? T('lsCont', { t: last || T('ldPage', { n: t.p }) }) : base;
        if (!t.c) last = base;
      });
    });
    return out;
  }
  // หัวข้อทั้งวิชาเรียงตามไฟล์ → บท → หัวข้อ (ปุ่มก่อนหน้า/ถัดไปข้ามไฟล์ได้)
  function lsFlat() {
    var out = [];
    if (ls.outline) ls.outline.files.forEach(function (f) { f.ch.forEach(function (c) { c.tp.forEach(function (t) { out.push({ f: f, t: t }); }); }); });
    return out;
  }
  function lsTpBtn(f, t, label, rm, snip) {
    var cur = ls.file && ls.file.id === f.id && ls.topicId === t.id;
    return '<button type="button" class="ls-tp' + (cur ? ' on' : '') + '" data-lstp="' + esc(f.id + '|' + t.id) + '"' + (cur ? ' aria-current="true"' : '') + '><span>' + esc(label) + (snip || '') + '</span>' +
      lrTick(rm[(f.k || f.id) + '|' + t.id]) + '</button>';
  }
  function lsRenderTree() {
    var subs = lsSubjects();
    var html = subs.map(function (s) {
      var on = s.name === ls.subj;
      var h = '<button type="button" class="ls-subj' + (on ? ' on' : '') + '" data-lssubj="' + esc(s.name) + '" aria-expanded="' + on + '">' + esc(s.name || T('ldRoot')) + '</button>';
      if (on && ls.outline) {
        h += '<div class="ls-files">' + ls.outline.files.map(function (f) {
          var open = !!ls.open[f.id] || (ls.file && ls.file.id === f.id);
          var n = f.ch.reduce(function (a, c) { return a + c.tp.length; }, 0);
          return '<details class="ls-file" data-lsfile="' + esc(f.id) + '"' + (open ? ' open' : '') + '><summary>' + esc(lsFileLabel(f)) +
            ' <span class="mini">' + esc(T('lsTopics', { n: n })) + '</span></summary>' + (open ? lsTopicsHtml(f) : '') + '</details>';
        }).join('') + '</div>';
      }
      return h;
    }).join('');
    $('lsTree').innerHTML = html;
  }
  function lsTopicsHtml(f) {
    var lab = lsTopicLabels(f), rm = getLessonReadMap('ls:' + ls.subj);
    return f.ch.map(function (c) {
      return (c.t ? '<div class="ls-ch">' + esc(c.t) + '</div>' : '') + c.tp.map(function (t) { return lsTpBtn(f, t, lab[t.id], rm); }).join('');
    }).join('');
  }
  // ค้น: ชื่อหัวข้อทุกไฟล์ของวิชา + ข้อความในไฟล์ที่เปิดอยู่ (ไฟล์อื่นยังไม่ได้โหลด)
  function lsSearchHtml(find) {
    var rm = getLessonReadMap('ls:' + ls.subj), inText = {};
    if (ls.lesson && ls.file) ls.lesson.chapters.forEach(function (c) {
      c.topics.forEach(function (t) { t.paras.some(function (p) { var m = find(p.t); if (m) inText[t.id] = lrSnip(p.t, m); return !!m; }); });
    });
    var out = '', n = 0;
    ls.outline.files.forEach(function (f) {
      var lab = lsTopicLabels(f), rows = '';
      f.ch.forEach(function (c) { c.tp.forEach(function (t) {
        if (n >= 200) return;
        var snip = ls.file && ls.file.id === f.id && inText[t.id] || '';
        if (snip || find(String(lab[t.id])) || find(String(c.t || ''))) { rows += lsTpBtn(f, t, lab[t.id], rm, snip); n++; }
      }); });
      if (rows) out += '<div class="ls-ch">' + esc(lsFileLabel(f)) + '</div>' + rows;
    });
    return out;
  }
  function lsFigId() { return 'ls-' + (ls.file.k || ls.file.id); }
  function lsRenderFig() {
    $('lsFig').innerHTML = lr.mode === 'lessons' && ls.file && ls.topicId ? figSlotHtml(figMap(), lsFigId(), 't' + ls.topicId, '') : '';
  }
  function lsTopicObj() {
    if (!ls.lesson) return null;
    for (var i = 0; i < ls.lesson.chapters.length; i++) {
      var c = ls.lesson.chapters[i];
      for (var j = 0; j < c.topics.length; j++) if (c.topics[j].id === ls.topicId) return { c: c, t: c.topics[j] };
    }
    return null;
  }
  function lsParasHtml(t, ids) {
    var html = '', lastP = 0;
    t.paras.forEach(function (p, k) {
      if (p.p !== lastP) { html += '<div class="ls-pg">' + esc(T('ldPage', { n: p.p })) + '</div>'; lastP = p.p; }
      html += '<p class="ls-p"' + (ids ? ' id="lsp-' + k + '"' : '') + '>' + esc(p.t) + '</p>';
    });
    return html;
  }
  function lsRenderTopic() {
    if (lr.mode !== 'lessons') return;
    var o = lsTopicObj(), body = $('lsBody');
    body.hidden = !o;
    if (!o) { lrQueue(); return; }
    var lab = lsTopicLabels(ls.file)[ls.topicId] || '';
    $('lsCrumb').textContent = lsFileLabel(ls.file) + (o.c.t ? ' · ' + o.c.t : '');
    $('lrName').textContent = $('lsTitle').textContent = lab;
    $('lsText').innerHTML = lsParasHtml(o.t, true);
    $('lsSource').hidden = !ls.file.text;
    $('lsSource').innerHTML = icon('file-text') + ' ' + esc(T('lsSource', { n: o.t.p }));
    var flat = lsFlat(), at = -1;
    flat.forEach(function (x, i) { if (x.f.id === ls.file.id && x.t.id === ls.topicId) at = i; });
    lr.hasPrev = at > 0;
    lr.hasNext = at >= 0 && at < flat.length - 1;
    lrNavSync();
    if (window.speechSynthesis) lsStatus(fillVoiceSelect($('lsVoice')) || !allVoices().length ? '' : 'noThaiVoice');
    lrRenderEnd();
    lsRenderFig();
    lrAfterRender();
    lrQueue();
  }
  function lsOnPart(k) {
    Array.prototype.forEach.call($('lsText').querySelectorAll('.ls-p.now'), function (el) { el.classList.remove('now'); });
    var el = k >= 0 && $('lsp-' + k);
    if (el) { el.classList.add('now'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function lsPlay() {
    var rate = parseFloat($('lsRate').value) || 1, v = $('lsVoice').value;
    if (v) setPreferredTtsVoiceName(v);
    if (lr.mode === 'course') { speakPlaylist(lr.course.entry.parts, lr.course.idx, rate, crsOnPart, lr.course.subject.id); return; }
    var o = lsTopicObj();
    if (!o || !o.t.paras.length) return;
    var lab = $('lsTitle').textContent;
    speakPlaylist(o.t.paras.map(function (p) { return { title: lab, md: p.t }; }), 0, rate, lsOnPart);
  }
  // เปิดหัวข้อ: โหลดบทเรียนของไฟล์ (ครั้งแรก) แล้ววาด · topicId ว่าง = หัวข้อแรก
  function lsOpen(fileId, topicId, scroll) {
    var f = ls.outline && ls.outline.files.filter(function (x) { return x.id === fileId; })[0];
    lrStopOwnTts();
    if (!f) { ls.file = null; ls.lesson = null; ls.topicId = ''; lsRenderTree(); lsRenderTopic(); return; }
    var first = f.ch[0] && f.ch[0].tp[0];
    if (!f.ch.some(function (c) { return c.tp.some(function (t) { return t.id === topicId; }); })) topicId = first ? first.id : '';
    var same = ls.file && ls.file.id === f.id && ls.lesson;
    ls.file = f; ls.topicId = topicId; ls.open[f.id] = 1;
    lsSave({ subj: ls.subj, file: f.k || f.id, topic: topicId });
    lsRenderTree();
    var done = function () { lsRenderTopic(); if (scroll) lrTop(); };
    if (same) { lsStatus(''); done(); return; }
    ls.lesson = null; $('lsBody').hidden = true;
    var seq = ++ls.seq;
    lsStatus('lcLoading');
    TanotLawContent.lesson(f.id).then(function (l) {
      if (seq !== ls.seq) return;
      ls.lesson = l; lsStatus(''); done();
    }, function () { if (seq === ls.seq) lsStatus('lsError'); });
  }
  function lsSelectSubject(name, resume) {
    lrStopOwnTts();
    ls.subj = name; ls.outline = null; ls.file = null; ls.lesson = null; ls.topicId = ''; ls.open = {};
    $('lsBody').hidden = true;
    $('lsCrumb').textContent = name; $('lrName').textContent = '';
    lsRenderTree();
    ls.resume = resume; // ใช้ตอนกดลองใหม่
    var seq = ++ls.oseq;
    lsStatus('lcLoading');
    TanotLawContent.outline(name).then(function (o) {
      if (seq !== ls.oseq) return;
      ls.outline = o; lsStatus('');
      var f = resume && o.files.filter(function (x) { return x.k === resume.file || x.id === resume.file; })[0];
      if (f) lsOpen(f.id, resume.topic); else lsOpen(o.files[0].id, '');
    }, function () { if (seq === ls.oseq) lsStatus('lsError'); });
  }
  // ที่อ่านค้างของบทเรียน: ตำแหน่งที่ซิงก์ใหม่สุดของวิชา 'ls:*' ก่อน แล้วค่อยของเครื่องนี้ (tanot:law:ui.lessons)
  function lsResume() {
    var pos = readPos(), best = null;
    Object.keys(pos).forEach(function (k) { if (k.indexOf('ls:') === 0 && (!best || pos[k].at > pos[best].at)) best = k; });
    if (!best) return lsUi();
    var p = pos[best], cut = p.part.lastIndexOf('|');
    lr.pending = { sid: best, part: p.part, frac: p.frac };
    return { subj: best.slice(3), file: p.part.slice(0, cut), topic: p.part.slice(cut + 1) };
  }
  // กลับเข้า #lessons (หน้าไม่ได้โหลดใหม่): อีกเครื่องอ่านไปที่อื่นหลังจากนี้ = ตามไปที่นั่น
  function lsFollowPos() {
    var pos = readPos(), best = null;
    Object.keys(pos).forEach(function (k) { if (k.indexOf('ls:') === 0 && (!best || pos[k].at > pos[best].at)) best = k; });
    if (!best || (best === lrReadKey() && pos[best].part === lrPartKey())) return false;
    var p = pos[best], name = best.slice(3), cut = p.part.lastIndexOf('|');
    if (!lsSubjects().some(function (s) { return s.name === name; })) return false;
    var pend = { sid: best, part: p.part, frac: p.frac };
    if (name === ls.subj && ls.outline) return lrOpenPart('lessons', best, p.part, pend);
    lr.pending = pend;
    lsSelectSubject(name, { file: p.part.slice(0, cut), topic: p.part.slice(cut + 1) });
    return true;
  }
  function lsStart() {
    if (ls.state === 'ok') { if (!lrWantLessons() && !lsFollowPos()) lsRenderTopic(); return; }
    if (ls.state === 'loading') return;
    $('lsBody').hidden = true;
    if (!window.TanotLawContent || !TanotLawContent.enabled()) { ls.state = 'off'; lsStatus('lcOff'); lrQueue(); return; }
    ls.state = 'loading';
    lsStatus('lcLoading');
    TanotLawContent.index().then(function (idx) {
      ls.idx = idx; ls.state = 'ok';
      var subs = lsSubjects();
      if (!subs.length) { lsRenderTree(); lsStatus('lsNone'); lrQueue(); return; }
      if (lrWantLessons()) return;
      var u = lsResume(), s = subs.filter(function (x) { return x.name === u.subj; })[0];
      if (!s) lr.pending = null;
      lsSelectSubject((s || subs[0]).name, s ? u : null);
    }, function (e) {
      ls.state = '';
      lsStatus(e && e.code === 'none' ? 'lsNone' : e && e.code === 'off' ? 'lcOff' : 'lcError');
    });
  }
  function lsStep(d) {
    var flat = lsFlat(), at = -1;
    flat.forEach(function (x, i) { if (ls.file && x.f.id === ls.file.id && x.t.id === ls.topicId) at = i; });
    var x = flat[at + d];
    if (x) lsOpen(x.f.id, x.t.id, true);
  }
  function lrStep(d) {
    lrHideRet();
    if (d > 0) {
      if (lr.raf) { cancelAnimationFrame(lr.raf); lrProgress(); } // ตำแหน่งล่าสุดก่อนตัดสินว่าอ่านถึงท้ายหรือยัง
      if (lr.endKey === lrReadKey() + '|' + lrPartKey()) lrSetRead(true); // ไม่ถึงท้าย = ไม่ติ๊ก (และไม่ล้างที่ติ๊กไว้)
    }
    if (lr.mode === 'course') crsGo(lr.course.idx + d); else lsStep(d);
  }
  function lsRetry() {
    if (ls.state !== 'ok') lsStart();
    else if (!ls.outline) lsSelectSubject(ls.subj, ls.resume);
    else if (ls.file) lsOpen(ls.file.id, ls.topicId);
  }
  function bindLessons() {
    $('lsRetry').addEventListener('click', lsRetry);
    $('lrBack').addEventListener('click', function () {
      if (lr.mode === 'course') crsClose(true); else location.hash = '#' + (lr.backHash || 'home');
    });
    // มือถือ: ปุ่มบนแถบบนรวมอยู่ในเมนู ⋯ (แถว = กดปุ่มตัวจริง)
    $('lrMore').addEventListener('click', function () {
      var d = $('lrMoreDlg'), go = function (id) { return d.querySelector('[data-lrgo="' + id + '"]'); };
      go('lrMark').setAttribute('aria-pressed', $('lrMark').getAttribute('aria-pressed'));
      go('lrPen').hidden = isPhone();
      go('lrNoteBtn').hidden = $('lrNoteBtn').hidden;
      d.showModal();
    });
    $('lrMoreDlg').addEventListener('click', function (e) { var b = e.target.closest('[data-lrgo]'); if (b) { this.close(); $(b.getAttribute('data-lrgo')).click(); } });
    $('lrToc').addEventListener('click', function () { lrOpenToc(false); });
    $('lrFind').addEventListener('click', function () { lrOpenToc(true); });
    $('lrAa').addEventListener('click', function () { lrApplyAa(); lrPdfLabel(); $('lrAaDlg').showModal(); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrpp]'), function (b) {
      b.addEventListener('click', function () {
        var v = +b.getAttribute('data-lrpp');
        rdSave({ paper: v });
        if (window.OmeTheme && OmeTheme.set) OmeTheme.set('theme', v >= 2 ? 'dark' : 'light');
        lrApplyAa();
      });
    });
    if (window.OmeTheme && OmeTheme.onChange) OmeTheme.onChange(function () { if (lr.mode) lrApplyAa(); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrpg]'), function (b) {
      b.addEventListener('click', function () {
        var fr = lrFrac();
        rdSave({ pg: +b.getAttribute('data-lrpg') === 1 ? 1 : 0 });
        lrApplyAa(); lrRelayout(fr);
      });
    });
    $('lrPdfTopic').addEventListener('click', function () { lrPdf(false); });
    $('lrPdfAll').addEventListener('click', function () { lrPdf(true); });
    $('lrPen').addEventListener('click', function () { lrInkSet(!lr.ink); });
    $('lrInkDone').addEventListener('click', function () { lrInkSet(false); });
    $('lrInkUndo').addEventListener('click', lrInkUndo);
    $('lrInkClear').addEventListener('click', lrInkClearPage);
    $('clInkClearAll').addEventListener('click', inkClearAll);
    Array.prototype.forEach.call(document.querySelectorAll('#lrInkBar [data-ink]'), function (b) {
      b.addEventListener('click', function () { rdSave({ it: b.getAttribute('data-ink') }); lrInkBarSync(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-inkc]'), function (b) {
      b.addEventListener('click', function () { var c = +b.getAttribute('data-inkc'); rdSave(lrInkTool() === 'mk' ? { hc: c } : { ic: c }); lrInkBarSync(); });
    });
    // ปากกา: pointer events (ปากกา/เมาส์) · Apple Pencil ห้ามเลื่อนจอระหว่างเขียน (touchType stylus) · นิ้ว = ปัดพลิกหน้าในโหมดพลิกหน้า
    var sc0 = $('lrScroll');
    sc0.addEventListener('pointerdown', lrInkDown);
    sc0.addEventListener('pointermove', lrInkMove);
    sc0.addEventListener('pointerup', lrInkUp);
    sc0.addEventListener('pointercancel', lrInkUp);
    var stylus = function (e) { var t = e.touches && e.touches[0]; return !!(lr.ink && t && t.touchType === 'stylus'); };
    sc0.addEventListener('touchstart', function (e) {
      if (stylus(e)) { e.preventDefault(); lr.touch = null; return; }
      var t = e.touches[0];
      lr.touch = e.touches.length === 1 && lrPgOn() ? { x: t.clientX, y: t.clientY, at: Date.now() } : null;
    }, { passive: false });
    sc0.addEventListener('touchmove', function (e) { if (stylus(e)) e.preventDefault(); }, { passive: false });
    sc0.addEventListener('touchend', function (e) {
      var st = lr.touch, t = e.changedTouches && e.changedTouches[0];
      lr.touch = null;
      if (!st || !t) return;
      var dx = t.clientX - st.x, dy = t.clientY - st.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - st.at < 800) { lr.swiped = Date.now(); lrTurn(dx < 0 ? 1 : -1); }
    });
    ['lrMoreDlg', 'lrTocDlg', 'lrAaDlg', 'lrMkDlg'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target === this || (e.target.closest && e.target.closest('[data-lrx]'))) this.close();
      });
    });
    $('lrQ').addEventListener('input', lrRenderToc);
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrtab]'), function (b) {
      b.addEventListener('click', function () { $('lrQ').value = ''; lrSetTab(b.getAttribute('data-lrtab')); lrRenderToc(); $('lrTocDlg').querySelector('.dialog-body').scrollTop = 0; });
    });
    $('lrMkList').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-mkgo')) lrGoMark(b.getAttribute('data-mkgo'));
      else if (b.hasAttribute('data-mkexport')) lrExportMd();
    });
    $('lrMark').addEventListener('click', lrToggleBm);
    $('lrProg').addEventListener('click', function () { rdSave({ pm: (rdPick(rdUi().pm, [0, 1, 2], 0) + 1) % 3 }); lrQueue(); });
    $('lrRet').addEventListener('click', lrBack);
    // แถบเลือกข้อความ: ปุ่มไม่ดึงโฟกัส/ไม่ล้างช่วงที่เลือก
    document.addEventListener('selectionchange', function () {
      if (!lr.mode) return;
      clearTimeout(lr.selTimer);
      lr.selTimer = setTimeout(lrSelUpdate, 160);
    });
    $('lrSel').addEventListener('pointerdown', function (e) { e.preventDefault(); });
    $('lrSel').addEventListener('mousedown', function (e) { e.preventDefault(); });
    $('lrSel').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lrsel]'), k = b && b.getAttribute('data-lrsel');
      if (!k || !lr.sel) return;
      if (k === 'copy') { lrCopyText(lr.sel.text); lrClearSel(); }
      else if (k === 'fix') lrFixOpen(lr.sel.text);
      else lrHlCreate(k === 'note');
    });
    $('lrFixFrom').addEventListener('input', function () { $('lrFixMsg').textContent = ''; lrFixCheck(); });
    $('lrFixTo').addEventListener('input', lrFixCheck);
    $('lrFixTo').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !$('lrFixSave').disabled) { e.preventDefault(); lrFixSave(); } });
    $('lrFixPart').addEventListener('click', function () { lr.fixAll = false; lrFixScope(); });
    $('lrFixAll').addEventListener('click', function () { lr.fixAll = true; lrFixScope(); });
    $('lrFixSave').addEventListener('click', lrFixSave);
    $('lrFixDlg').addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-lrx]')) this.close(); });
    $('lrFixList').addEventListener('click', function (e) { var b = e.target.closest('[data-fxdel]'); if (b) lrFixDel(b.getAttribute('data-fxdel')); });
    $('lsText').addEventListener('keydown', function (e) {
      var hl = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('mark.lr-hl');
      if (hl) { e.preventDefault(); lrOpenSheet(hl.getAttribute('data-mk')); }
    });
    $('lrMkDlg').addEventListener('close', function () { lrNoteFlush(); lr.edit = ''; lrMarkOn(''); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrc]'), function (b) {
      b.addEventListener('click', function () {
        var c = +b.getAttribute('data-lrc'), id = lr.edit, m = id && lrPatchMark(id, { color: c });
        if (!m) return;
        rdSave({ hc: c });
        Array.prototype.forEach.call($('lsText').querySelectorAll('mark.lr-hl[data-mk="' + id + '"]'), function (el) { el.setAttribute('data-c', String(c)); });
        lrSheetFill(m);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrn]'), function (b) {
      b.addEventListener('click', function () { var v = b.getAttribute('data-lrn'); lrNudge(v.charAt(0), +v.slice(1)); });
    });
    $('lrMkNote').addEventListener('input', function () { clearTimeout(lr.noteTimer); lr.noteTimer = setTimeout(lrNoteFlush, 500); });
    $('lrMkCard').addEventListener('click', lrToggleCard);
    $('lrMkCopy').addEventListener('click', function () { var m = lr.edit && findMark(lr.edit); if (m) lrCopyText(m.quote); });
    $('lrMkDel').addEventListener('click', lrDeleteMark);
    $('lsTree').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-crs')) { $('lrTocDlg').close(); lrRemember(); crsGo(+b.getAttribute('data-crs')); lrShowRet(); }
      else if (b.hasAttribute('data-lssubj')) { var n = b.getAttribute('data-lssubj'); if (n !== ls.subj) { $('lrQ').value = ''; lsSelectSubject(n); } }
      else if (b.hasAttribute('data-lstp')) { var v = b.getAttribute('data-lstp').split('|'); $('lrTocDlg').close(); lrRemember(); lsOpen(v[0], v[1], true); lrShowRet(); }
    });
    // ไฟล์ที่กางครั้งแรกค่อยวาดรายการหัวข้อ (บางไฟล์มีหลายร้อยหัวข้อ)
    $('lsTree').addEventListener('toggle', function (e) {
      var d = e.target;
      if (!d.matches || !d.matches('details.ls-file')) return;
      var id = d.getAttribute('data-lsfile');
      if (d.open) {
        ls.open[id] = 1;
        if (!d.querySelector('.ls-tp')) {
          var f = ls.outline && ls.outline.files.filter(function (x) { return x.id === id; })[0];
          if (f) d.insertAdjacentHTML('beforeend', lsTopicsHtml(f));
        }
      } else delete ls.open[id];
    }, true);
    $('lsPrev').addEventListener('click', function () { lrNav(-1); });
    $('lsNext').addEventListener('click', function () { lrNav(1); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lsfs]'), function (b) {
      b.addEventListener('click', function () {
        var fr = lrFrac();
        rdSave({ fs: Math.max(0, Math.min(LD_FS.length - 1, lrFsIdx() + (+b.getAttribute('data-lsfs')))) });
        lrApplyAa(); lrRelayout(fr, !lrPgOn());
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lrlh],[data-lrw]'), function (b) {
      b.addEventListener('click', function () {
        var fr = lrFrac();
        if (b.hasAttribute('data-lrlh')) rdSave({ lh: +b.getAttribute('data-lrlh') }); else rdSave({ w: +b.getAttribute('data-lrw') });
        lrApplyAa(); lrRelayout(fr, !lrPgOn());
      });
    });
    $('lsVoice').addEventListener('change', function () { setPreferredTtsVoiceName(this.value); });
    $('lsVoiceEn').addEventListener('change', function () { setPreferredEnVoiceName(this.value); });
    $('lsPlay').addEventListener('click', lsPlay);
    $('lrRead').addEventListener('change', function () { lrSetRead(this.checked); });
    $('lrNoteBtn').addEventListener('click', function () { $('lrNote').hidden = false; $('lrNote').focus(); });
    $('lrNote').addEventListener('input', function () {
      if (lr.mode !== 'course') return;
      setLessonNote(lr.course.subject.id, lrPartKey(), this.value);
      $('lrNoteBtn').classList.toggle('on', !!this.value.trim());
    });
    $('lsSource').addEventListener('click', function () {
      var o = lsTopicObj();
      if (lr.mode !== 'lessons' || !o || !ls.file.text) return;
      lrStopOwnTts();
      ldOpenAt(ls.subj, ls.file.text, o.t.p);
      location.hash = '#docs';
    });
    $('lsFig').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !ls.file) return;
      if (b.hasAttribute('data-figpick')) figPicker(lsFigId(), b.getAttribute('data-figpick'), lsRenderFig);
      else if (b.hasAttribute('data-figdel')) { figBind(lsFigId(), b.getAttribute('data-figdel'), null); lsRenderFig(); }
    });
    // รูปประกอบในบทสรุป (@image) + แตะเนื้อหา (ไม่ใช่ปุ่ม/ลิงก์/ช่อง และไม่ได้เลือกข้อความ) = ซ่อน/แสดงแถบ
    $('lrScroll').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (b && lr.mode === 'course' && $('lsText').contains(b)) {
        var sid = lr.course.subject.id;
        if (b.hasAttribute('data-figpick')) figPicker(sid, b.getAttribute('data-figpick'), crsRender);
        else if (b.hasAttribute('data-figdel')) { figBind(sid, b.getAttribute('data-figdel'), null); crsRender(); }
        return;
      }
      if (e.target.closest && e.target.closest('a,button,input,textarea,select,label,summary,figure,.lfig-slot')) return;
      if (window.getSelection && String(window.getSelection())) return;
      if (lr.ink || Date.now() - lr.swiped < 500) return;
      var hl = e.target.closest && e.target.closest('mark.lr-hl');
      if (hl) { lrOpenSheet(hl.getAttribute('data-mk')); return; }
      if (lrPgOn()) {
        var w = window.innerWidth;
        if (e.clientX < w * 0.3) { lrTurn(-1); return; }
        if (e.clientX > w * 0.7) { lrTurn(1); return; }
      }
      $('viewLessons').classList.toggle('lr-hide');
    });
    $('lrScroll').addEventListener('scroll', lrQueue, { passive: true });
    window.addEventListener('pagehide', function () { if (lr.posTimer) lrSavePos(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && lr.posTimer) lrSavePos(); });
    var rzT = 0;
    window.addEventListener('resize', function () {
      if (!lr.mode) return;
      var fr = lr.fr;
      clearTimeout(rzT); rzT = setTimeout(function () { if (typeof rdUi().w !== 'number') lrApplyAa(); lrRelayout(fr, true); }, 120);
      lrQueue();
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (lr.mode) lrRelayout(lr.fr, true); });
    window.addEventListener('popstate', function () { if (lr.mode === 'course') { lr.pushed = false; crsClose(false); } });
    document.addEventListener('keydown', function (e) {
      if (!lr.mode || e.defaultPrevented || $('lrTocDlg').open || $('lrAaDlg').open || document.querySelector('dialog[open]')) return;
      if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'Escape' && lr.mode === 'course') crsClose(true);
      else if (lrPgOn() && (e.key === 'ArrowRight' || e.key === 'PageDown')) { e.preventDefault(); lrTurn(1); }
      else if (lrPgOn() && (e.key === 'ArrowLeft' || e.key === 'PageUp')) { e.preventDefault(); lrTurn(-1); }
      else if (e.key === 'ArrowRight' && lr.hasNext) lrStep(1);
      else if (e.key === 'ArrowLeft' && lr.hasPrev) lrStep(-1);
    });
    if (window.speechSynthesis) {
      $('lsTtsPauseBtn').addEventListener('click', toggleTtsPause);
      $('lsTtsStopBtn').addEventListener('click', stopTts);
      $('lsTtsPrev').addEventListener('click', function () { ttsSkip(-1); });
      $('lsTtsNext').addEventListener('click', function () { ttsSkip(1); });
    }
    if (TanotData.onChange) TanotData.onChange(function (keys) {
      if (keys.length && keys.indexOf(FIG_KEY) < 0) return;
      if (lr.mode === 'lessons') lsRenderFig();
      else if (lr.mode === 'course') crsRender();
    });
    // ไฮไลต์/การ์ดจากเครื่องอื่น/แท็บอื่น → วาดชั้นไฮไลต์ใหม่ (ไม่วาดหัวข้อใหม่ ตำแหน่งเลื่อนไม่หลุด)
    if (TanotData.onChange) TanotData.onChange(function (keys) {
      var mk = !keys.length || keys.indexOf(MARKS_KEY) >= 0, cd = !keys.length || keys.indexOf(LAW_CARDS_KEY) >= 0;
      if (!mk && lr.mode && keys.indexOf(INK_KEY) >= 0) { lrCheckOld(); lrInkPaint(); } // ลายมือจากเครื่องอื่น
      if (!mk && !cd) return;
      if (mk && lr.mode) { lrRepaint(); lrRenderMarks(); }
      if ($('lrMkDlg').open && lr.edit) { var m = findMark(lr.edit); if (m) lrSheetFill(m); else $('lrMkDlg').close(); }
    });
  }
  function lsLang() {
    if ($('lrTocDlg').open) lrSetTab(lr.tab);
    if ($('lrAaDlg').open) lrPdfLabel();
    if (lr.ink) lrInkBarSync();
    if ($('lrMkDlg').open && lr.edit) { var em = findMark(lr.edit); if (em) lrSheetFill(em); }
    if (lr.mode === 'lessons' && $('lrTocDlg').open && lr.tab === 'mk') lrRenderMarks();
    if (lr.mode === 'course' && lr.course) { crsRender(); return; }
    if (ls.outline) lsRenderTree();
    if (ls.lesson) lsRenderTopic();
    else if (ls.state === 'off') lsStatus('lcOff');
  }

  /* ══════════════════ ขอบเขตสอบ + มาตราสำคัญ (แถว 9g10) ══════════════════
     course.scope (LawCalc.cleanScope) โหลดมากับเนื้อหาวิชาจาก R2 (เอกสารของสถาบันกวดวิชา ไม่อยู่ใน repo) · ไม่มี = ไม่มีแท็บ
     แต่ละข้อ: ขอบเขต · ปุ่มไปช่วงมาตราในแท็บตัวบท · หัวข้อบทเรียนที่ตรง (LawCalc.scopeMatch — จับจากเลขมาตราในเนื้อหา) + แถบอ่านแล้ว
       · มาตราสำคัญ (ป้าย "ออกบ่อย") กดแล้วไปมาตรานั้นในแท็บตัวบท
     มาตราสำคัญของทุกวิชาที่โหลดแล้ว → ป้าย/ตัวกรองในแท็บตัวบท และ tanot:law:imp (cache) ให้ review.html ติดป้ายการ์ดท่องมาตรา */
  var IMP_KEY = 'tanot:law:imp';
  function scopeOf(sid) { var e = LESSON_CONTENT[sid]; return (e && e.scope) || null; }
  function impMap() { return LCALC.scopeImportant(Object.keys(LESSON_CONTENT).map(scopeOf)); }
  function saveImp(sid) {
    try {
      var m = JSON.parse(localStorage.getItem(IMP_KEY) || '{}');
      if (!isPlainObj(m)) m = {};
      var sc = scopeOf(sid);
      if (sc) m[sid] = LCALC.scopeImportant([sc]); else delete m[sid];
      localStorage.setItem(IMP_KEY, JSON.stringify(m));
    } catch (e) {}
  }
  function codeInfo(code) { return LCALC.CODES.filter(function (c) { return c.code === code; })[0] || null; }
  function scChip(k) {
    var lbl = esc(k.l || k.n) + (k.h ? ' <span class="badge warn">' + esc(T('scHot')) + '</span>' : '');
    return codeInfo(k.c) ? '<button type="button" class="chip" data-scst="' + esc(k.c + '|' + k.n) + '" data-i18n-skip>' + lbl + '</button>'
      : '<span class="chip" data-i18n-skip>' + lbl + '</span>';
  }
  function stGoto(code, n) {
    var s = route.subject;
    if (!s || !codeInfo(code)) return;
    st.go = { code: code, n: n };
    var h = '#' + subjBase(s) + '/statutes';
    if (location.hash !== h) location.hash = h;
    else if (st.packs) { stForSubject(s); stRender(); }
  }
  function renderScope(s) {
    var box = $('clScopeBody'), e = LESSON_CONTENT[s.id], sc = scopeOf(s.id);
    if (!box) return;
    if (!sc || !e) { box.innerHTML = ''; return; }
    var m = LCALC.scopeMatch(e.parts, sc.items), rm = getLessonReadMap(s.id);
    box.innerHTML = sc.items.map(function (it, ii) {
      var idx = m[ii], read = idx.filter(function (i) { return rm[e.parts[i].title]; }).length, pct = idx.length ? Math.round(read / idx.length * 100) : 0;
      var h = '<section class="sc-item" data-scope="' + esc(it.no) + '"><h3><span class="sc-no">' + esc(T('scNo', { n: it.no })) + '</span> <span data-i18n-skip>' + esc(it.t) + '</span></h3>';
      if (it.d.length) h += '<p class="meta" data-i18n-skip>' + it.d.map(esc).join('<br>') + '</p>';
      var act = it.r.filter(function (r) { return codeInfo(r.c); }).map(function (r) {
        var ci = codeInfo(r.c), whole = LCALC.secOrd(r.b)[0] >= 900;
        return '<button type="button" class="btn sm" data-scst="' + esc(r.c + '|' + r.a) + '">' + icon('book-open') + ' <span data-i18n-skip>' +
          esc(T('scSt', { s: ci.short + (whole ? '' : ' ม.' + r.a + '–' + r.b) })) + '</span></button>';
      });
      var other = it.s && courseSubjectById(it.s);
      if (other) act.push('<a class="btn sm" href="#' + subjBase(other) + '">' + icon('graduation-cap') + ' <span data-i18n-skip>' + esc(T('scOther', { s: other.label })) + '</span></a>');
      if (act.length) h += '<div class="row">' + act.join('') + '</div>';
      if (idx.length) {
        h += '<div class="meter-row"><span class="name">' + esc(T('scRead', { r: read, n: idx.length })) + '</span><span class="v">' + pct + '%</span>' +
          '<div class="meter" role="progressbar" aria-label="' + esc(T('scNo', { n: it.no }) + ' ' + pct + '%') + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div></div>' +
          '<details class="disclosure"><summary>' + esc(T('scLessons', { n: idx.length })) + '</summary><div class="list lt-list">' +
          idx.map(function (i) { return '<button type="button" class="list-row" data-lopen="' + i + '"><span class="lt-t" data-i18n-skip>' + esc(e.parts[i].title) + '</span>' + lrTick(rm[e.parts[i].title]) + '</button>'; }).join('') +
          '</div></details>';
      }
      if (it.tp) h += '<div class="sc-tps">' + it.tp.map(function (t) {
        var hot = !!t.x;
        return '<div class="sc-tp"><span data-i18n-skip>' + esc(t.t) + '</span> <span class="sc-keys">' + t.k.map(function (k) { return scChip(hot ? { c: k.c, n: k.n, l: k.l, h: 1 } : k); }).join(' ') + '</span>' +
          (t.x ? '<span class="mini" data-i18n-skip>' + esc(t.x) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
      else if (it.k.length) h += '<div class="sc-keys"><span class="name">' + esc(T('scImp')) + '</span> ' + it.k.map(scChip).join(' ') + '</div>';
      return h + '</section>';
    }).join('');
  }

  /* ══════════════════ router (hash → มุมมอง .view) ══════════════════
     home = วิชาของฉัน (ค้นมาตรา/ฎีกา + ถึงกำหนดทบทวน + การ์ดต่อวิชา) · settings = เป้าหมาย + เครื่องมือรวม · docs · lessons (โหมดอ่านบทเรียนเต็ม)
     course-<id>[/<แท็บ>] / subject-<id>[/<แท็บ>] = หน้าวิชา แท็บ lesson · statutes · exam · notes (แท็บที่ไม่มีข้อมูลซ่อน)
     hash เก่า: dashboard → home · goals/tools → settings · statutes → แท็บตัวบทของวิชาที่ตรงชุดล่าสุด · allnotes = โน้ตทุกวิชา */
  var VIEW_IDS = { home: 'viewHome', settings: 'viewSettings', notes: 'viewNotes', docs: 'viewDocs', lessons: 'viewLessons' };
  var SUBJ_PACKS = { nitikam: ['ppk'], vipaeng: ['pvp', 'court', 'ppk'], lawyer474: ['lawyer', 'ethics'], tanai: ['lawyer', 'ethics', 'pvp', 'pva', 'ppk', 'court', 'pa'], civil: ['ppk'], criminal: ['pa'],
    civpro: ['pvp'], crimpro: ['pva'], court: ['court'], 'lawyer-act': ['lawyer', 'ethics'],
    phayan: ['pvp', 'pva', 'ppk'],
    viaya: ['pva', 'pa', 'court'],
    lomlalai: ['bankrupt', 'bkcourt'] };
  var TAB_KEYS = { lesson: 'tabLesson', scope: 'tabScope', statutes: 'tabStatutes', exam: 'tabExam', notes: 'tabNotes' };
  var route = { view: '', subject: null, want: '', tab: '' };
  var homeCont = '';
  function subjLsName(s) { return String(s.full || '').replace(/\s*\([^)]*\)\s*$/, ''); }
  function subjBase(s) { return (isCourse(s) ? 'course-' : 'subject-') + s.id; }
  // แบบในแท็บข้อสอบที่วิชานี้มี — "ฝึกเขียน" มีเสมอ (ตั้งโจทย์เอง + ที่เขียนไว้) จึงมีแท็บข้อสอบทุกวิชา
  function exModes(s) {
    var id = s.id, m = [];
    if ((EXAM_QUESTIONS[id] || []).length || /^(loading|error)$/.test(courseState[id] || '')) m.push('ex');
    if ($('clMockCard').style.display !== 'none') m.push('mock');
    m.push('write');
    if ((DRILL_QUESTIONS[id] || []).length) m.push('drill');
    return m;
  }
  // หน้ารวมของแท็บข้อสอบ: หนึ่งแถวต่อแบบ แตะ = เปิดเต็มจอ (fxOpen)
  function exSync() {
    var s = currentSubjectFilter, hub = $('clExSeg');
    hub.hidden = !s;
    if (!s) return;
    var ms = exModes(s), run = mockActive(s.id), n = { ex: (EXAM_QUESTIONS[s.id] || []).length, write: (WRITE_TASKS[s.id] || []).length, drill: (DRILL_QUESTIONS[s.id] || []).length };
    Array.prototype.forEach.call(hub.children, function (b) {
      var m = b.getAttribute('data-exm');
      b.hidden = ms.indexOf(m) < 0;
      b.querySelector('.n').textContent = m === 'mock' ? T(run ? 'mxOn' : 'lrM', { m: (lawUi().mockMin || {}).e || 240 }) : m === 'write' && wrId && $('bpWrSubj').value === s.label ? T('mxOn') : n[m] ? T('nQs', { n: OME_I18N.number(n[m]) }) : '';
    });
  }

  /* ── หน้าข้างใน (โครงเดียวทุกแบบ): ชั้นเต็มจอทับแท็บ — แถบบน กลับ/ชื่อ/เมนู · เนื้อหา · แถบล่าง .fx-bot
     ex ข้อสอบตัวอย่าง · mock ข้อสอบจำลอง · write ฝึกเขียน · drill ท่องเลขมาตรา · review ทบทวนโน้ต · note เปิดโน้ต
     เปิด = pushState {fx} (ปุ่มย้อนกลับปิดชั้นนี้ ไม่ออกจากวิชา) · โหลดหน้าใหม่ = เปิดแบบเดิมต่อ */
  var fx = { mode: '', from: null, y: 0 };
  var FX_T = { ex: 'sampleExam', mock: 'mockTitle', write: 'exWrite', drill: 'drillTitle', note: 'tabNotes' };
  function fxHead() {
    var m = fx.mode;
    $('clFxT').textContent = FX_T[m] ? T(FX_T[m]) : '';
    $('clFxR').textContent = '';
    $('clFxFind').hidden = m !== 'ex' || !(EXAM_QUESTIONS[currentSubjectFilter.id] || []).length;
    $('clFxMore').hidden = m !== 'note';
    $('clFxBack').innerHTML = icon(/^(mock|drill|review)$/.test(m) ? 'x' : 'arrow-left');
  }
  function fxShow(mode) {
    fx.mode = mode;
    $('viewNotes').setAttribute('data-fx', mode);
    document.documentElement.classList.add('fx-on');
    $('viewNotes').scrollTop = 0;
    fxHead();
    if (mode === 'drill') startDrill(currentSubjectFilter);
    else if (mode === 'note') renderNoteView();
  }
  function fxOpen(mode) {
    if (fx.mode === mode) return;
    if (!fx.mode) { fx.from = document.activeElement; fx.y = window.scrollY; }
    try { history[fx.mode ? 'replaceState' : 'pushState']({ fx: mode }, ''); } catch (e) {}
    fxShow(mode);
    $('clFxBack').focus({ preventScroll: true });
  }
  function fxClose(viaUi, leaving) {
    if (!fx.mode) return;
    if (viaUi && history.state && history.state.fx) { history.back(); return; } // popstate ปิดต่อ
    var m = fx.mode, from = fx.from;
    fx.mode = ''; fx.from = null;
    $('viewNotes').removeAttribute('data-fx');
    document.documentElement.classList.remove('fx-on');
    stopTts();
    if (m === 'drill') stopDrill();
    if (m === 'mock' && mock.view) { mock.view = ''; renderMockCard(currentSubjectFilter); } // ดูผลแล้ว ครั้งหน้าเริ่มที่หน้าตั้งชุด
    if (m === 'review') { reviewQueue = []; reviewIdx = 0; $('bpReviewArea').innerHTML = ''; renderReviewCount(); }
    if (leaving) return; // ไปหน้าอื่นแล้ว
    exSync();
    window.scrollTo(0, fx.y);
    if (from && from.isConnected && from.getClientRects().length) from.focus({ preventScroll: true });
  }
  // เข้าหน้าวิชา: โหลดหน้าใหม่ = เปิดแบบเดิมต่อ · มีชุดจับเวลาค้าง/เพิ่งหมดเวลา = เปิดชุดนั้นเลย
  function fxEnter(s) {
    var was = history.state && history.state.fx;
    if (route.want === 'exam' && s && (mockActive(s.id) || mockById(mock.view) && mockById(mock.view).sid === s.id)) { if (was) fxShow('mock'); else fxOpen('mock'); }
    else if (was === 'mock' || was === 'write' || was === 'ex') fxShow(was);
    else if (was) { try { history.replaceState(null, ''); } catch (e) {} }
  }
  function bindFx() {
    $('clExSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-exm]'); if (b) fxOpen(b.getAttribute('data-exm')); });
    $('viewNotes').addEventListener('click', function (e) { if (e.target.closest('[data-fxback]')) fxClose(true); });
    ['clExFind', 'clMockMenu', 'clNoteMenu'].forEach(function (id) {
      $(id).addEventListener('click', function (e) { if (e.target === this || e.target.closest('[data-moreclose]')) this.close(); });
    });
    $('clFxFind').addEventListener('click', function () { $('clExFind').showModal(); });
    $('clFxMore').addEventListener('click', function () { $('clNoteMenu').showModal(); });
    window.addEventListener('popstate', function () { if (fx.mode && !lr.mode && !(history.state && history.state.fx)) fxClose(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fx.mode && !lr.mode && !document.querySelector('dialog[open]')) fxClose(true); });
  }
  // ชุดวิชาที่โหลดแล้วไม่มีหัวข้อบทเรียน (ว่าความ) = ไม่มีแท็บบทเรียน เปิดที่แท็บแรกที่มี (ข้อสอบ)
  function noLesson(s) { var e = LESSON_CONTENT[s.id]; return courseState[s.id] === 'ok' && !!e && !(e.parts || []).length; }
  function subjTabs(s) {
    var t = [];
    if (isCourse(s) && !noLesson(s)) t.push('lesson');
    if (courseState[s.id] === 'ok' && scopeOf(s.id)) t.push('scope');
    if (SUBJ_PACKS[s.id]) t.push('statutes');
    t.push('exam');
    t.push('notes');
    return t;
  }
  function defTab(s) { return isCourse(s) ? (noLesson(s) ? subjTabs(s)[0] : 'lesson') : 'notes'; } // วิชาสอบเดิม (subject-*) ไม่มีบทเรียน — เปิดที่โน้ต
  function tabHref(s, t) { return '#' + subjBase(s) + (t === defTab(s) ? '' : '/' + t); }
  function renderSubjHead() {
    var s = route.subject, head = $('clSubjHead');
    head.hidden = !s;
    if (!s) return;
    $('clSubjTitle').textContent = s.label;
    $('clMoreBtn').hidden = route.tab !== 'lesson';
    stBackLabel();
    $('clSubjTabs').innerHTML = subjTabs(s).map(function (t) {
      var on = t === route.tab;
      return '<a class="tab' + (on ? ' on' : '') + '" href="' + tabHref(s, t) + '" data-tab="' + t + '"' + (on ? ' aria-current="page"' : '') + '>' + esc(T(TAB_KEYS[t])) + '</a>';
    }).join('');
  }
  // แท็บที่ขอ (จาก hash) ไม่มีข้อมูล = แท็บแรกที่มี · วิชาโหลดเนื้อหาเสร็จ = เรียกซ้ำ (แท็บข้อสอบโผล่)
  function applySubjTab() {
    var s = route.subject;
    if (!s || route.view !== 'notes') return;
    var tabs = subjTabs(s), t = tabs.indexOf(route.want) >= 0 ? route.want : tabs[0], was = route.tab;
    route.tab = t;
    renderSubjHead();
    $('viewNotes').setAttribute('data-tab', t);
    $('viewNotes').style.display = t === 'statutes' ? 'none' : '';
    $('viewStatutes').style.display = t === 'statutes' ? '' : 'none';
    if (t === 'statutes' && was !== 'statutes') { stForSubject(s); if (st.pack) stFromHistory(); renderMemo(); stStart(); }
    if (t === 'lesson' && was !== 'lesson') lsFullBtn(s);
    if (t === 'scope') renderScope(s);
    inkClearAllSync();
  }
  // ตัวบทของวิชา: ชุดที่เปิดอยู่ไม่ใช่ของวิชานี้ = สลับเป็นชุดแรกของวิชา (เลือกชุดอื่นเองได้เหมือนเดิม)
  function stForSubject(s) {
    var codes = SUBJ_PACKS[s.id] || [];
    st.prefer = codes;
    // ไปมาตราจากแท็บขอบเขตสอบ (st.go) = ใช้ชุดของมาตรานั้น แม้ไม่ใช่ชุดของวิชา (เช่น วิ.อาญา ข้อ 7 = ป.วิ.พ.)
    if (st.go && st.packs && st.packs.some(function (p) { return p.code === st.go.code; })) {
      if (st.code !== st.go.code) { st.code = st.go.code; st.q = ''; $('stSearch').value = ''; $('stPack').value = st.code; saveLawUi({ pack: st.code }); stLoad(); }
      return;
    }
    if (!st.packs || !codes.length || codes.indexOf(st.code) >= 0) return;
    var c = codes.filter(function (x) { return st.packs.some(function (p) { return p.code === x; }); })[0];
    if (!c) return;
    st.code = c; st.q = ''; $('stSearch').value = ''; $('stPack').value = c;
    saveLawUi({ pack: c });
    stLoad();
  }
  // ปุ่ม "บทเรียนเต็ม" ในแท็บบทเรียน — เฉพาะวิชาที่มีโครงบทเรียน (ด่าน A) ในดัชนี
  function lsFullBtn(s) {
    var b = $('clLsFull');
    b.hidden = true;
    if (!window.TanotLawContent || !TanotLawContent.enabled()) return;
    var name = subjLsName(s);
    TanotLawContent.index().then(function (idx) {
      if (route.subject !== s) return;
      b.hidden = !idx.subjects.some(function (x) { return x.name === name && x.outline; });
    }, function () {});
  }
  function openLessonsFor(name) {
    var p = readPos()['ls:' + name];
    lr.want = { mode: 'lessons', sid: 'ls:' + name, part: p ? p.part : '', frac: p ? p.frac : undefined };
    if (lr.mode === 'lessons') lrWantLessons(); else location.hash = '#lessons';
  }
  // อ่านต่อ: ตำแหน่งที่ซิงก์ใหม่สุดระหว่างบทสรุปของวิชา (sid) กับบทเรียนเต็ม ('ls:<ชื่อ>') · ไม่เคยอ่าน = หัวข้อแรกที่ยังไม่อ่าน
  function lsNewer(s) {
    var P = readPos(), pc = P[s.id], pl = P['ls:' + subjLsName(s)];
    return pl && (!pc || pl.at > pc.at) ? pl : null;
  }
  function contRead(s) {
    if (lsNewer(s)) { openLessonsFor(subjLsName(s)); return; }
    if (!LESSON_CONTENT[s.id]) return;
    if (location.hash === '#' + subjBase(s)) { crsOpen(s, contIdx(s)); return; }
    homeCont = s.id;
    location.hash = '#' + subjBase(s);
  }
  function contIdx(s) {
    var e = LESSON_CONTENT[s.id], i = crsLast(s.id);
    if (i >= 0 && i < e.parts.length) return i;
    var rm = (TanotData.read(LESSON_READ_KEY, {}) || {})[s.id] || {};
    for (var k = 0; k < e.parts.length; k++) if (!rm[e.parts[k].title]) return k;
    return 0;
  }
  function lawDueToday() {
    var now = Date.now();
    if (window.LearnCore && LearnCore.dueCounts) return LearnCore.dueCounts(loadNotes(), now).law;
    return loadNotes().filter(function (n) { return n.dueAt <= now; }).length;
  }
  /* ── หน้าแรก: นับถอยหลัง + วันนี้ทำอะไร (law-exam-calc.js) ── */
  var EXAM_ALWAYS = ['lawyer', 'neti2']; // สองสนามที่เตรียมสอบ — แสดงแม้ยังไม่ตั้งวัน (วันสอบมาจากที่ผู้ใช้กรอกเท่านั้น)
  function renderCountdown() {
    var rows = LX.countdown(TanotData.read(EXAM_KEY, {}), EXAM_TYPES.map(function (e) { return e.key; }), EXAM_ALWAYS, Date.now()), near = LX.nearest(rows);
    $('clExamRows').innerHTML = rows.map(function (r) {
      var at = r.date + 'T00:00:00';
      return '<div class="cl-cd' + (r === near ? ' near' : r.days == null || r.days < 0 ? ' none' : '') + '" data-exam="' + r.key + '"><a href="#settings">' +
        (r.date ? '<span class="exam-leaf" aria-hidden="true"><i>' + esc(dateStr(at, { month: 'short' })) + '</i><b>' + esc(dateStr(at, { day: 'numeric' })) + '</b></span>' : '<span class="exam-leaf none">' + icon('plus') + '</span>') +
        '<span class="cd"><span class="title">' + esc(T('exn_' + r.key).replace(/ (?=\d)/, '\u00a0')) + '</span><span class="' + (r.date ? 'd' : 'sr-only') + '">' + esc(examCountText(r.days)) + '</span>' +
        (r.date ? '<span class="sr-only">' + esc(OME_I18N.date(new Date(at))) + '</span>' : '') + '</span></a></div>';
    }).join('');
    return rows;
  }
  function readingRows() {
    var P = readPos(), readAll = TanotData.read(LESSON_READ_KEY, {}) || {};
    return COURSE_SUBJECTS.map(function (s) {
      var e = LESSON_CONTENT[s.id], pl = lsNewer(s), p = pl || P[s.id];
      if (!p) return null;
      if (pl) return { sid: s.id, label: p.label || p.part, at: p.at, left: null };
      if (!e || !e.parts || !e.parts.some(function (x) { return x.title === p.part; })) return null;
      var rm = readAll[s.id] || {};
      return { sid: s.id, label: p.label || p.part, at: p.at, left: e.parts.filter(function (x) { return !rm[x.title]; }).length };
    }).filter(Boolean);
  }
  // วิชาที่อ่านล่าสุดและเปิดอ่านได้ (ยังไม่เคยอ่าน = วิชาแรกที่มีเนื้อหา) · ไม่มี = null
  function nowSubject() {
    var P = readPos(), best = null, at = -1;
    COURSE_SUBJECTS.forEach(function (s) {
      var e = LESSON_CONTENT[s.id], pl = lsNewer(s), p = pl || P[s.id];
      if (!pl && !(e && e.parts && e.parts.length)) return;
      if ((p ? p.at : 0) > at) { at = p ? p.at : 0; best = s; }
    });
    return best;
  }
  // หัวกล่องวันนี้ = แถวนำแบบเดียวกับแท็บบทเรียน · read = แถวอ่านค้างของวิชานี้จากแผน (โควตาวันนี้อยู่ใน aria-label)
  function quotaTxt(r) { var N = OME_I18N.number; return r && r.n ? ' · ' + T(r.total > r.n ? 'planParts' : 'planPartsAll', { n: N(r.n), t: N(r.total) }) : ''; }
  function readOf(s) { // หัวข้อที่อ่านแล้ว/ยังไม่อ่านของวิชา ตามลำดับบท
    var e = LESSON_CONTENT[s.id], rm = (TanotData.read(LESSON_READ_KEY, {}) || {})[s.id] || {};
    return (e && e.parts || []).map(function (x) { return !!rm[x.title]; });
  }
  function renderNow(s, read) {
    $('clNow').innerHTML = '';
    if (!s) return;
    var pl = lsNewer(s), e = LESSON_CONTENT[s.id], i = pl ? -1 : contIdx(s), p = readPos()[s.id], on = pl ? [] : readOf(s);
    var started = !!pl || crsLast(s.id) >= 0 || on.some(Boolean);
    var title = pl ? pl.label || pl.part : p && p.part === e.parts[i].title && p.label ? p.label : e.parts[i].title;
    $('clNow').innerHTML = leadHtml('data-cont="' + esc(s.id) + '" title="' + esc(title) + '" aria-label="' + esc(T(started ? 'readCont' : 'readStart') + ' · ' + s.label + ' · ' + title + quotaTxt(read)) + '"', s.label, title).replace('<small>', '<small data-i18n-skip>') + (on.length ? ticksHtml(on) : '');
  }
  // แถวงานในกล่องวันนี้: ไอคอน · เรื่อง · จำนวน (ทั้งแถว = ปุ่ม/ลิงก์เดียว) · t = HTML ที่ escape แล้ว
  function dayRow(tag, attr, ic, t, v, label) {
    return '<' + tag + (tag === 'button' ? ' type="button"' : '') + ' class="list-row" ' + attr + ' aria-label="' + esc(label) + '">' + icon(ic) + '<span class="grow">' + t + '</span>' +
      (v ? '<span class="v">' + esc(v) + '</span>' : '') + icon('chevron-right') + '</' + tag + '>';
  }
  var planRefs = {}; // มาตราของแถว weak/learn → กล่องเลือกมาตรา
  function renderPlan(days) {
    var now = Date.now(), day0 = LX.dayStart(now), all = TanotData.read(LAW_CARDS_KEY, []);
    var imp = LX.mergeImp(TanotData.read(IMP_KEY, {}));
    Object.keys(imp).forEach(function (k) { if (!codeInfo(k.split(':')[0])) delete imp[k]; }); // ไม่มีชุดตัวบท = เปิดไม่ได้
    var due = lawDueToday();
    var rows = LX.plan({ now: now, days: days, due: due,
      reviewedToday: loadNotes().concat(Array.isArray(all) ? all : []).filter(function (c) { return c && c.lastReview >= day0; }).length,
      cards: readStCards(), stars: readStars(), imp: imp, newPerDay: LCALC.cleanTrack(TanotData.read('tanot:law:track', {})).newPerDay, reading: readingRows() });
    var N = OME_I18N.number, rv = rows.filter(function (r) { return r.t === 'review'; })[0];
    var now0 = nowSubject(), nowRead = now0 && rows.filter(function (r) { return r.t === 'read' && r.sid === now0.id; })[0];
    renderNow(now0, nowRead);
    planRefs = {};
    $('clPlan').innerHTML = (due ? dayRow('a', 'data-due href="review.html#law"', 'layers', esc(T('dayReview')), N(rv ? rv.n : due),
      rv && rv.n < due ? T('reviewOf', { n: N(rv.n), t: N(due) }) : T('reviewN', { n: N(due) })) : '') + rows.map(function (r) {
      if (r.t === 'review' || r === nowRead) return ''; // ขึ้นแล้วข้างบน
      if (r.t === 'read') {
        var s = courseSubjectById(r.sid), on = r.total == null ? [] : readOf(s);
        return dayRow('button', 'data-plan="read" data-cont="' + esc(r.sid) + '"', 'book-open', '<span data-i18n-skip>' + esc(s.label) + '</span>', on.length ? on.filter(Boolean).length + '/' + on.length : '',
          T('readCont') + ' · ' + s.label + ' · ' + r.label + quotaTxt(r));
      }
      planRefs[r.t] = r;
      var t = T(r.t === 'weak' ? 'planWeak' : 'planLearn');
      return dayRow('button', 'data-plan="' + r.t + '" aria-haspopup="dialog"', r.t === 'weak' ? 'circle-alert' : 'scale', esc(t), N(r.refs.length), t + ' · ' + T('planOf', { n: N(r.refs.length), t: N(r.total) }));
    }).join('');
  }
  // กล่องเลือกมาตรา: ชื่อกฎหมายครั้งเดียวต่อกลุ่ม (ลำดับกฎหมายตามมาตราที่ควรทำก่อน) ชิปเหลือเลขมาตรา · ชื่อเต็มใน aria-label
  function planOpen(t) {
    var r = planRefs[t], laws = [], N = OME_I18N.number;
    if (!r) return;
    r.refs.forEach(function (k) { var c = k.split(':')[0]; if (laws.indexOf(c) < 0) laws.push(c); });
    $('clSecHd').textContent = T(t === 'weak' ? 'planWeak' : 'planLearn');
    $('clSecBody').innerHTML = (r.total > r.refs.length ? '<p class="meta">' + esc(T('planOf', { n: N(r.refs.length), t: N(r.total) })) + '</p>' : '') + laws.map(function (c) {
      return '<div class="refs" data-i18n-skip><span class="law">' + esc(codeInfo(c).short) + '</span>' + r.refs.filter(function (k) { return k.split(':')[0] === c; }).map(function (k) {
        var n = k.split(':')[1];
        return '<button type="button" class="chip" data-ref="' + esc(k) + '" aria-label="' + esc(LCALC.secLabel(c, n)) + '">' + esc(LCALC.secLabel(c, n, true).replace(/^มาตรา /, 'ม.')) + '</button>';
      }).join('') + '</div>';
    }).join('');
    $('clSecDlg').showModal();
  }
  function renderMockRows() {
    mockSettle();
    $('clMockRows').innerHTML = mockRows().filter(function (a) { return a.doneAt == null && courseSubjectById(a.sid); }).map(function (a) {
      var left = LX.clock(LX.left(a, Date.now()), true);
      return dayRow('a', 'href="#course-' + esc(a.sid) + '/exam"', a.runAt == null ? 'pause' : 'clock', '<span data-i18n-skip>' + esc(a.title) + '</span>', left,
        T('mxRun', { t: a.title }) + ' · ' + T(a.runAt == null ? 'mxPaused' : 'mxLeft', { t: left }));
    }).join('');
  }
  // มาตราจากแผนวันนี้ → แท็บตัวบทของวิชาที่มีชุดนั้น (ชุดหลักของวิชาก่อน)
  function planGoto(ref) {
    var p = ref.split(':'), has = COURSE_SUBJECTS.filter(function (s) { return (SUBJ_PACKS[s.id] || []).indexOf(p[0]) >= 0; });
    var s = has.filter(function (x) { return SUBJ_PACKS[x.id][0] === p[0]; })[0] || has[0] || COURSE_SUBJECTS[0];
    st.go = { code: p[0], n: p[1] };
    location.hash = '#' + subjBase(s) + '/statutes';
  }
  function renderHome() {
    var exams = renderCountdown(), near = LX.nearest(exams);
    renderMockRows();
    renderPlan(near ? near.days : null);
    var readAll = TanotData.read(LESSON_READ_KEY, {}) || {}; // อ่านอย่างเดียว ไม่ถือคีย์
    // กลุ่มตามสนามสอบ เรียงเหมือนกล่องนับถอยหลัง (ใกล้สุดก่อน) · วิชาที่ไม่มี exam = กลุ่มท้าย
    var groups = exams.map(function (r) { return { t: T('exn_' + r.key), s: COURSE_SUBJECTS.filter(function (s) { return s.exam === r.key; }) }; });
    groups.push({ t: T('grpOther'), s: COURSE_SUBJECTS.filter(function (s) { return !exams.some(function (r) { return r.key === s.exam; }); }) });
    // ทุกวิชาไม่มีเนื้อหาด้วยเหตุเดียวกัน (ยังไม่เข้าสู่ระบบ/กำลังโหลด) = บอกครั้งเดียวบนสุด
    var stOf = function (s) { return courseState[s.id] || 'loading'; }, st0 = stOf(COURSE_SUBJECTS[0]);
    var same = st0 !== 'ok' && COURSE_SUBJECTS.every(function (s) { return stOf(s) === st0 && !LESSON_CONTENT[s.id]; });
    var stTxt = function (v) { return '<p class="meta" role="status">' + esc(T({ off: 'lcOff', none: 'lcNone', error: 'lcError' }[v] || 'lcLoading')) + '</p>'; };
    var retryBtn = function (sid, label) { return '<button type="button" class="btn sm" data-homeretry="' + esc(sid) + '"' + (label ? ' aria-label="' + esc(T('lcRetry') + ' ' + label) + '"' : '') + '>' + esc(T('lcRetry')) + '</button>'; };
    // ยังไม่มีเนื้อหาในที่เก็บ = พับรวมท้ายกล่อง (ตัวบท/โน้ตของวิชายังเปิดได้)
    var empty = same ? [] : COURSE_SUBJECTS.filter(function (s) { return /^(none|off)$/.test(stOf(s)) && !lsNewer(s); });
    var wasOpen = !!document.querySelector('#clSubjGrid details[open]');
    $('clSubjGrid').innerHTML = (same ? stTxt(st0) + (st0 === 'error' ? retryBtn('') : '') : '') + groups.map(function (g) {
      var l = g.s.filter(function (s) { return empty.indexOf(s) < 0; });
      return l.length ? '<section class="cl-grp"><h2>' + esc(g.t) + '</h2><div class="list plain">' + l.map(subjRow).join('') + '</div></section>' : '';
    }).join('') + (empty.length ? '<details class="disclosure"' + (wasOpen ? ' open' : '') + '><summary>' + esc(T('noContentN', { n: OME_I18N.number(empty.length) })) + '</summary><div class="list plain">' + empty.map(subjRow).join('') + '</div></details>' : '');
    // ทั้งแถว = ลิงก์เข้าวิชา (a::after คลุมแถว)
    function subjRow(s) {
      var e = LESSON_CONTENT[s.id], n = e && e.parts ? e.parts.length : 0, rm = readAll[s.id] || {}, fail = stOf(s) === 'error' && !same;
      var v = n ? e.parts.filter(function (p) { return rm[p.title]; }).length : 0;
      return '<div class="list-row cl-subj" data-sid="' + esc(s.id) + '"><div class="grow"><h3 class="title"><a href="#' + subjBase(s) + '" data-i18n-skip>' + esc(s.label) + '</a></h3>' + (fail ? stTxt('error') : '') + '</div>' +
        '<div class="end">' + (n ? '<span class="v" aria-label="' + esc(T('readProg', { r: v, n: n, p: Math.round(v / n * 100) })) + '" role="img">' + v + '/' + n + '</span>' : fail ? retryBtn(s.id, s.label) : '') + icon('chevron-right') + '</div></div>';
    }
  }
  var notesFor = null; // วิชาที่หน้าโน้ตแสดงอยู่ ('' = โน้ตทั้งหมด)
  var navHash = null;
  function navigate(hash) {
    hash = String(hash || '').replace(/^#/, '') || 'home';
    // ตัวบทเดิม (#statutes) = แท็บตัวบทของวิชาที่ใช้ชุดล่าสุด
    if (hash === 'statutes') {
      var pk = lawUi().pack, ss = COURSE_SUBJECTS.filter(function (s) { return (SUBJ_PACKS[s.id] || []).indexOf(pk) >= 0; })[0] || COURSE_SUBJECTS[0];
      hash = subjBase(ss) + '/statutes';
      try { history.replaceState(history.state, '', '#' + hash); } catch (e) {}
    }
    if (hash !== 'lessons') lr.backHash = hash;
    var m = /^(subject|course)-([^/]+)(?:\/(lesson|scope|statutes|exam|notes))?$/.exec(hash);
    var subject = m ? (m[1] === 'subject' ? subjectById(m[2]) : courseSubjectById(m[2])) : null;
    var viewName;
    if (subject || hash === 'allnotes') viewName = 'notes';
    else if (hash === 'goals' || hash === 'tools' || hash === 'settings') viewName = 'settings';
    else if (hash === 'docs' || hash === 'lessons') viewName = hash;
    else viewName = 'home';
    currentSubjectFilter = subject;
    route.view = viewName; route.subject = subject; route.tab = '';
    route.want = m && m[3] || (subject ? defTab(subject) : '');
    var fresh = false;
    if (navHash !== hash) { // วาดหน้าเดิมซ้ำ (เนื้อหาโหลดเสร็จ) ไม่ปิดกล่องที่กำลังพิมพ์
      navHash = hash;
      if (editingNoteId) cancelEditNote();
      if ($('clNoteDlg').open) $('clNoteDlg').close();
      fresh = true;
      fxClose(false, true);
    }

    Object.keys(VIEW_IDS).forEach(function (v) {
      var el = $(VIEW_IDS[v]);
      if (el) el.style.display = (v === viewName) ? '' : 'none';
    });
    $('viewStatutes').style.display = 'none';
    $('clSubjHead').hidden = true;
    var navKey = viewName === 'home' || viewName === 'settings' || viewName === 'docs' ? viewName : '';
    Array.prototype.forEach.call(document.querySelectorAll('.clhb-list a'), function (a) {
      a.classList.toggle('active', !!navKey && a.getAttribute('href') === '#' + navKey);
    });
    // โหมดอ่าน: #lessons = เต็มจอ · บทสรุปวิชาที่เปิดค้าง (ไม่เปลี่ยน hash) อยู่ต่อเมื่อวาดมุมมองเดิมซ้ำ (notesReady)
    if (viewName === 'lessons') lrShow('lessons');
    else if (lr.mode === 'course' && lr.course && lr.course.hash === hash) $('viewLessons').style.display = '';
    else if (lr.mode) { lr.course = null; lr.pushed = false; lrHide(); }

    if (viewName === 'notes') {
      $('viewNotes').setAttribute('data-tab', 'notes');
      $('viewNotes').toggleAttribute('data-all', !subject);
      $('clAllNotes').hidden = !subject;
      if (notesFor !== (subject ? subject.id : '')) { // เปลี่ยนวิชา = การ์ดทบทวน/สถานะสร้างการ์ดของวิชาเดิมไม่ค้าง
        notesFor = subject ? subject.id : '';
        reviewQueue = []; reviewIdx = 0; $('bpReviewArea').innerHTML = '';
        liveStatus($('bpAutoFlashStatus'), null, '');
      }
      $('bpAutoFlashWrap').hidden = !subject;
      ['bpNoteSubj', 'bpWrSubj', 'bpOcrSubj'].forEach(function (id) {
        if (id === 'bpWrSubj' && wrId) { wrSubjSync(); return; } // รอบที่ยังไม่บันทึกเป็นของวิชาเดิม
        $(id).closest('.field').hidden = !!subject; // ในหน้าวิชา = วิชานั้นเสมอ
        if (subject) { if (id !== 'bpNoteSubj' || !editingNoteId) $(id).value = subject.label; }
        else if ($(id).readOnly) $(id).value = ''; // ชื่อที่ใส่ให้จากวิชาก่อนหน้า
        $(id).readOnly = !!subject;
      });
      ensureCourse(subject);
      renderLessonContent(subject);
      renderExamQuestions(subject);
      renderMockCard(subject);
      renderDrillCard(subject);
      renderWriteCard(subject);
      renderNoteList();
      renderReviewCount();
      renderWritingHistory();
      exSync();
      applySubjTab();
      if (fresh) fxEnter(subject);
      else if (fx.mode) fxHead();
    } else if (viewName === 'home') {
      COURSE_SUBJECTS.forEach(ensureCourse);
      renderHome();
    } else if (viewName === 'settings') {
      renderFbCard();
      renderExams(exGo);
      if (exGo) { document.querySelector('.exam-card[data-key="' + exGo + '"]').scrollIntoView({ block: 'center' }); exGo = ''; }
    } else if (viewName === 'docs') {
      ldStart();
    } else if (viewName === 'lessons') {
      lsStart();
    }
    if (viewName === 'notes' && subject && lr.want && lr.want.mode === 'course' && lr.want.sid === subject.id) lrWantCourse();
    if (homeCont && subject && subject.id === homeCont && LESSON_CONTENT[subject.id]) { homeCont = ''; crsOpen(subject, contIdx(subject)); }
    if (refGo) refOpen(subject);
    closeHamburger();
  }

  /* ══════════════════ init ══════════════════ */
  function init() {
    $('lrPen').classList.toggle('no-phone', isPhone());
    // จอมือถือ (ไม่มีปุ่มปากกา) = แถบบน/ขอบ/ย่อหน้าตัวบทแบบแคบ — จอที่เขียนลายมือได้ห้ามได้คลาสนี้ บรรทัดจะตัดคนละที่กับเส้นที่เขียนไว้
    var ph = [window.matchMedia('(max-width:420px)'), window.matchMedia('(max-width:500px)')];
    var phSync = function () { $('viewLessons').classList.toggle('lr-ph', ph[0].matches || (isPhone() && ph[1].matches)); };
    phSync(); ph.forEach(function (m) { m.addEventListener('change', phSync); });
    renderExams();
    loadCareerIntoForm();
    ['change', 'input'].forEach(function (t) { $('clProfile').addEventListener(t, careerChange); });
    $('bpExamList').addEventListener('change', examChange);

    $('bpNoteAdd').addEventListener('click', saveNoteForm);
    $('bpNoteQ').addEventListener('input', function () { if (this.value.trim()) noteMsg(''); });
    $('bpNoteCancelEdit').addEventListener('click', noteClose);
    $('clNoteX').addEventListener('click', noteClose);
    $('clNoteDlg').addEventListener('cancel', function (e) { if (e.target === this) { e.preventDefault(); noteClose(); } });
    $('clNoteNew').addEventListener('click', noteOpen);
    $('bpWrNew').addEventListener('click', function () { wrForm($('bpWrForm').hidden); });
    bindFx(); bindExam(); bindNotes();
    noteLabels();
    $('bpAutoFlash').addEventListener('click', function () { autoFlashFromHighlights(currentSubjectFilter); });
    $('bpReviewBtn').addEventListener('click', startReview);
    $('clExportPdf').addEventListener('click', function () { if (currentSubjectFilter) exportSubjectPdf(currentSubjectFilter); });
    var refSearchTimer = null;
    $('clLessonBody').addEventListener('click', retryCourse);
    $('clLessonBody').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-lopen]');
      if (b && currentSubjectFilter) crsOpen(currentSubjectFilter, +b.getAttribute('data-lopen'));
      if (e.target.closest('[data-lcont]') && currentSubjectFilter) contRead(currentSubjectFilter);
    });
    $('clExamBody').addEventListener('click', retryCourse);
    $('clScopeBody').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-scst],[data-lopen]');
      if (!b || !currentSubjectFilter) return;
      if (b.hasAttribute('data-lopen')) { crsOpen(currentSubjectFilter, +b.getAttribute('data-lopen')); return; }
      var v = b.getAttribute('data-scst').split('|');
      stGoto(v[0], v[1]);
    });
    // เมนู "…" ของแท็บบทเรียน: กดรายการแล้วปิดเมนูก่อน (ตัวกดจริงทำงานใน listener ของปุ่ม)
    $('clMoreBtn').addEventListener('click', function () { $('clMore').showModal(); });
    $('clMore').addEventListener('click', function (e) { if (e.target === this || e.target.closest('button')) this.close(); }, true);
    $('clToday').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cont],[data-plan],[data-exam] a');
      if (!b) return;
      if (b.tagName === 'A') { examSet(b.parentNode.getAttribute('data-exam')); return; }
      if (!b.hasAttribute('data-cont')) planOpen(b.getAttribute('data-plan'));
      else contRead(courseSubjectById(b.getAttribute('data-cont')));
    });
    $('clSecDlg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ref]');
      if (b || e.target === this || e.target.closest('[data-moreclose]')) this.close();
      if (b) planGoto(b.getAttribute('data-ref'));
    });
    function examSet(key) {
      location.hash = '#settings';
      setTimeout(function () { var c = document.querySelector('.exam-card[data-key="' + key + '"]'); if (c) c.scrollIntoView({ block: 'center' }); }, 0); // หลัง hashchange วาดหน้าตั้งค่า
    }
    $('clSubjGrid').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-homeretry]');
      if (b) retryHome(b.getAttribute('data-homeretry'));
    });
    $('clLsFull').addEventListener('click', function () { if (currentSubjectFilter) openLessonsFor(subjLsName(currentSubjectFilter)); });
    // ตำแหน่งอ่านค้าง/อ่านแล้ว/การ์ดจากเครื่องอื่น → วาดหน้าวิชาของฉันใหม่
    if (TanotData.onChange) TanotData.onChange(function (keys) {
      if (route.view !== 'home') return;
      if (!keys.length || keys.some(function (k) { return k === POS_KEY || k === LESSON_READ_KEY || k === LAW_CARDS_KEY || k === EXAM_KEY || k === MOCK_KEY || k === STARS_KEY || k === 'tanot:law:track'; })) renderHome();
    });
    $('clRefSearch').addEventListener('input', function () {
      var val = this.value;
      COURSE_SUBJECTS.forEach(ensureCourse); // ค้นข้ามวิชาต้องมีเนื้อหาของวิชาจาก R2 ด้วย (วาดผลใหม่เมื่อโหลดเสร็จ)
      if (refFail) { refPacks = null; refFail = false; }
      clearTimeout(refSearchTimer);
      refSearchTimer = setTimeout(function () { renderRefSearchResults(val); }, 200);
    });
    $('clRefResults').addEventListener('click', refClick);
    $('bpCleanNotesBtn').addEventListener('click', cleanExistingNotes);

    $('bpWrStart').addEventListener('click', startWriting);
    $('bpWrStop').addEventListener('click', stopWriting);
    $('bpWrSave').addEventListener('click', saveWritingResult);
    $('bpWrList').addEventListener('click', function (e) {
      var d = e.target.closest('[data-wdel]');
      if (d) deleteWriting(d.getAttribute('data-wdel'));
    });
    $('bpWrList').addEventListener('toggle', function (e) { if (e.target.open) wrFill(e.target); }, true);

    bindOcr();
    bindStatutes();
    bindDocs();
    bindLessons();
    bindWrite();
    bindMock();
    bindPen();
    bindFb();

    document.title = T('pageTitle');
    OME_LANG.onChange(function () {
      document.title = T('pageTitle');
      renderExams();
      careerVals();
      renderLessonContent(currentSubjectFilter);
      renderExamQuestions(currentSubjectFilter);
      renderMockCard(currentSubjectFilter);
      if (drillState) renderDrillQuestion();
      renderWriteCard(currentSubjectFilter);
      noteLabels();
      renderNoteList();
      renderReviewCount();
      if (reviewQueue.length && reviewIdx < reviewQueue.length) renderReviewCard();
      renderWritingHistory();
      if (route.view === 'home') renderHome();
      if (route.view === 'settings') renderFbCard();
      renderSubjHead();
      renderTtsBar();
      if ($('clRefSearch').value) renderRefSearchResults($('clRefSearch').value);
      if ($('viewStatutes').style.display !== 'none') { renderMemo(); stRender(); }
      ldLang();
      lsLang();
    });
    $('clHbToggle').addEventListener('click', function () {
      if ($('clHbPanel').classList.contains('open')) closeHamburger(); else openHamburger();
    });
    $('clHbBackdrop').addEventListener('click', closeHamburger);
    $('clExamRows').addEventListener('click', function (e) { if (e.target.closest('a')) exGo = e.target.closest('[data-exam]').getAttribute('data-exam'); });
    window.addEventListener('hashchange', function () { navigate(location.hash); });
    navigate(location.hash);
    /* มุมมองที่พึ่งพาสมุดโน้ต (แดชบอร์ด/โน้ตทั้งหมด/รายวิชา) ต้องรอ notesReady ก่อน
       (โหลด/ย้ายข้อมูลจาก IndexedDB เสร็จ) — เรียก navigate() ซ้ำอีกครั้งเพื่อวาดใหม่ด้วยข้อมูลจริง
       หลังจากนั้นแคชอุ่นแล้ว ปุ่ม/การนำทางถัดไปเรียกได้ทันทีแบบเดิม */
    notesReady.then(function () { navigate(location.hash); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__barprep = {
    evalCareer: evalCareer, daysUntil: daysUntil, fmtClock: fmtClock,
    splitByMatra: splitByMatra, pdfItemsToLines: pdfItemsToLines, stripBoilerplate: stripBoilerplate,
    showTextForReview: showTextForReview, cleanExistingNotes: cleanExistingNotes,
    matraSortKey: matraSortKey, notesReady: notesReady, idbGetAllNotes: idbGetAllNotes,
    renderStorageInfo: renderStorageInfo,
    SUBJECTS: SUBJECTS, navigate: navigate, loadActivity: loadActivity, statutes: st,
    getCurrentSubjectFilter: function () { return currentSubjectFilter; }
  };
})();
