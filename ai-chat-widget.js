/* ══════════════════════════════════════════════════════════════════
   วิดเจ็ตแชท AI ลอย — ปุ่ม 💬 มุมขวาล่างทุกหน้า (ฉีดโดย shell.js) กดแล้วเปิดแผงแชทได้จากทุกที่ในเว็บ
   ไม่ต้องไปหน้าแยกอีกต่อไป (เดิมเป็น ai-chat.html หน้าเดี่ยว — ย้ายมาเป็นวิดเจ็ตลอยแทนตามที่ผู้ใช้ขอ)

   3 โหมดในแผงเดียว:
   1) พิมพ์คุย — เหมือนแชทบอททั่วไป ตอบแบบสตรีมทีละคำ
   2) 🎤 เปิดไมค์คุย — แตะไมค์ พูดคำถาม แตะอีกทีเพื่อหยุด ถอดเสียงเป็นข้อความอัตโนมัติแล้วส่งเลย
      (บังคับพูดคำตอบกลับด้วยเสียงเสมอในโหมดนี้ ให้ความรู้สึกเหมือนคุยด้วยเสียงจริงๆ)
   3) 🔊 "พูดคำตอบด้วยเสียง" (checkbox ค้างค่าไว้ใน localStorage) — เปิดไว้ให้พิมพ์คุยแต่ได้ยินเสียงตอบด้วย

   ทุกโมเดล AI (แชท/ถอดเสียง/สังเคราะห์เสียง) รันแยกเธรดใน Web Worwork คนละไฟล์ (ai-chat-worker.js,
   asr-worker.js, tts-worker.js — ตัวหลังใช้ไฟล์เดิมของหน้า text-to-speech.html ได้เลย โปรโตคอล
   message ตรงกันพอดีเพราะออกแบบมาให้ส่งได้ทีละ 1 ท่อน (batch ขนาด 1) อยู่แล้ว) กันหน้าเว็บค้าง — ไม่โหลด
   อะไรหนักตอนหน้าเว็บเปิด/ตอนกดเปิดแผงด้วยซ้ำ โหลดโมเดลจริงตอนกดส่งข้อความ/ใช้ไมค์ครั้งแรกเท่านั้น */
(function () {
  'use strict';

  var SYSTEM_PROMPT = 'คุณเป็นผู้ช่วย AI ที่ตอบเป็นภาษาไทยเสมอ (เว้นแต่ผู้ใช้ถามเป็นภาษาอื่นชัดเจน) ' +
    'ตอบให้กระชับ ตรงประเด็น สุภาพ ถ้าไม่แน่ใจคำตอบให้บอกตามตรงว่าไม่แน่ใจ แทนที่จะเดาส่ง';

  /* ── สรุปบทเรียน (แนวคิดจาก claude-cookbooks: capabilities/summarization/guide.ipynb —
     "guided summarization" คือกำหนดโครงสร้างหัวข้อตายตัวให้โมเดลกรอกตาม แทนที่จะปล่อยให้สรุปแบบ
     ร้อยแก้วอิสระ) ทำให้อ่านง่าย/สม่ำเสมอ และช่วยโมเดลเล็ก 0.5B ที่ไม่ค่อยรู้ว่าควรสรุปยาวแค่ไหนเองได้ดี
     ขึ้นด้วย — คุกบุ๊กต้นฉบับใช้ assistant-preamble + stop sequence ของ Anthropic API บังคับให้ขึ้นต้น
     ที่เนื้อหาทันที (ไม่มีคำนำ) แต่ pipeline ท้องถิ่นตัวนี้ (transformers.js) ไม่รองรับการ prefill
     ข้อความฝั่ง assistant แบบนั้น จึงใช้สิ่งที่มีอยู่แล้วในไฟล์นี้แทน (ดู langHint ด้านล่างใน
     sendMessage) คือ "ย้ำ" คำสั่งท้ายสุดก่อน generate ทุกครั้ง ช่วยลดปัญหาโมเดลเล็กขึ้นต้นด้วยคำนำ
     เกริ่นทั้งที่สั่งห้ามแล้วในระดับหนึ่ง — เป็นคำขอครั้งเดียวไม่ผูกกับบทสนทนาหลัก (messages) จึงไม่ใช้
     trimMessages() ตรงนี้ ส่ง [system, user] สั้นๆ ตรงๆ ทุกครั้ง (ตรงกับแนวคิด "just-in-time context"
     จาก context_engineering — ไม่ต้องยัดเข้า context หลักที่ใช้คุยต่อเนื่อง) */
  var SUMMARY_SYSTEM_PROMPT = 'คุณเป็นผู้ช่วยสรุปบทเรียนภาษาให้ผู้เรียนชาวไทย จะได้รับเนื้อหาบางส่วนของ' +
    'หน้าเว็บที่ผู้เรียนกำลังดูอยู่ สรุปเนื้อหานั้นให้กระชับ อ่านง่าย ตามโครงสร้างนี้เท่านั้น ' +
    '(ห้ามขึ้นต้นด้วยคำนำหรือคำอธิบายใดๆ ก่อน ให้เริ่มที่ "หัวข้อหลัก:" ทันที):\n\n' +
    'หัวข้อหลัก: (หน้านี้เกี่ยวกับอะไร สั้นๆ 1 บรรทัด)\n' +
    'ประเด็นสำคัญ:\n- (ข้อละบรรทัด ไม่เกิน 5 ข้อ)\n' +
    'คำศัพท์/สำนวนที่ควรจำ:\n- (คำหรือสำนวนเด่นในเนื้อหานี้ ถ้ามี ไม่เกิน 5 คำ)\n\n' +
    'ถ้าเนื้อหาที่ได้รับสั้นเกินไปหรือไม่มีสาระให้สรุป ให้ตอบแค่ว่า "เนื้อหาในหน้านี้สั้นเกินไปที่จะสรุปได้"';
  var SUMMARY_REMINDER = 'ย้ำ: ตอบตามโครงสร้าง 3 หัวข้อที่กำหนดเท่านั้น เริ่มที่ "หัวข้อหลัก:" ทันที ' +
    'ห้ามขึ้นต้นด้วยคำนำ คำทักทาย หรือคำอธิบายอื่นก่อนหน้านั้นเด็ดขาด';
  /* เจอจริงว่าถ้าผู้ใช้ถามเป็นอังกฤษ โมเดลแชทจะตอบเป็นอังกฤษกลับ (ตาม system prompt) แล้วป้อนข้อความ
     อังกฤษเข้าโมเดลเสียงไทยล้วน (โมเดลเสียงไทยค่าเริ่มต้น) ทำให้ tokenize/คำนวณ tensor พังจริง
     ("Tensor shape.Size() must be >= 0") — ต้องเลือกโมเดลเสียงตามภาษาจริงของข้อความที่จะพูด ไม่ใช่ตายตัว
     ตัวเดียว เช็คแค่ "มีตัวอักษรไทยอยู่ไหม" ก็พอ (ระบบตอบเต็มประโยคเป็นภาษาเดียวเสมอ ไม่สลับภาษากลางคำตอบ) */
  function pickTtsModel(text) {
    return /[฀-๿]/.test(text) ? ((window.TanotMediaModels && window.TanotMediaModels.TTS_DEFAULT_VOICE) || 'Tanotfin/mms-thai-jori-f5-onnx') : 'Xenova/mms-tts-eng';
  }
  /* ⚠️ 2026-08-10: มีรายงานยืนยันจริงจากผู้ใช้ (iPhone 14 Pro Max, Safari) ว่าพิมพ์ถามแค่คำเดียว
     ("สวัสดี") แล้วหน้าเว็บรีเฟรชเองระหว่างที่โมเดลแชทยังโหลดไม่ถึงครึ่ง (เห็น progress ~11% ค้าง
     แล้วแอปกลับไปหน้าแรก) — เกิดขึ้นแม้จะบังคับให้ใช้โมเดลเล็ก (0.5B, q4) แล้วก็ตาม (ดูเงื่อนไข
     navigator.deviceMemory ใน ai-chat-worker.js ที่แก้ไปรอบก่อนหน้า) แปลว่าปัญหาไม่ได้อยู่ที่ขนาด
     โมเดลอย่างเดียว แต่เป็นเพดานหน่วยความจำต่อแท็บของ WebKit บน iOS เอง (ทุกเบราว์เซอร์บน iOS ต้องใช้
     เอนจิน WebKit ตัวเดียวกันหมดตามนโยบาย App Store ของ Apple ไม่ว่าจะเรียกตัวเองว่า Safari/Chrome/
     Firefox บน iOS ก็ตาม) ซึ่งเข้มงวดกว่า Chrome บน desktop/Android มาก — ยังไม่มีทางแก้ที่ยืนยันแล้ว
     ว่าเสถียรจริงสำหรับรันโมเดล AI ขนาดนี้ในเบราว์เซอร์บน iOS จึงปิดฟีเจอร์นี้ไปก่อนบน iOS ทั้งหมด
     (กันหน้าเว็บรีเฟรช/เสียข้อมูลที่กำลังทำอยู่หน้าอื่นซ้ำอีก) ดีกว่าปล่อยให้ลองแล้วพังไม่แน่นอน —
     iPad ที่รายงานตัวเป็น "Mac" ตั้งแต่ iPadOS 13 ต้องเช็กแยกด้วย maxTouchPoints เพราะ userAgent
     เดียวกับ Mac จริงเป๊ะ ไม่มี "iPad" ในสตริงให้ตรวจแบบตรงไปตรงมาเหมือนเดิม */
  function isIOS() {
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  }

  /* ⚠️ 2026-08-13: มีรายงานยืนยันจริงจากผู้ใช้ (เดสก์ท็อป ไม่ใช่ iOS รอบนี้) ว่าเจอ
     "Can't create a session... ERROR_MESSAGE: std::bad_alloc" ตอนพิมพ์ถามแค่คำเดียว — คือกรณีเดียวกับ
     ที่คอมเมนต์ใน ai-chat-worker.js เคยเจอตอนลองโมเดล 1.5B ตรงๆ แต่ครั้งนี้เกิดแม้จะถอยไปใช้โมเดลเล็กสุด
     (0.5B, q4) แล้วก็ตาม — สรุปคือ WASM linear memory เต็มได้จากหลายสาเหตุที่ไม่เกี่ยวกับขนาดโมเดลเลย
     (แท็บ/โปรแกรมอื่นกินแรมเยอะ, เบราว์เซอร์บางตัวจำกัด WASM heap ไว้ต่ำ ฯลฯ) ข้อความ error ดิบเป็นภาษา
     C++ ที่คนทั่วไปอ่านไม่รู้เรื่องและทำอะไรต่อไม่ถูก จึงแปลงเป็นคำอธิบาย+คำแนะนำที่เข้าใจง่ายแทนก่อนแสดงผล
     (ai-chat-worker.js เองก็แก้คู่กันให้ล้าง pipeline cache ทิ้งเมื่อโหลดพัง เพื่อให้ลองใหม่ได้ในครั้งถัดไป
     แทนที่จะติด error เดิมค้างตลอดเซสชัน) */
  /* ⚠️ เพิ่ม 2026-09-18: มีรายงานว่าเจอข้อความ error ดิบเกี่ยวกับ "พื้นที่ไม่พอ" ทั้งที่ไม่ได้เปิดโปรแกรม
     อื่นในเครื่องเลย — คนละกรณีกับ bad_alloc ด้านบน (นั่นคือ "แรม" ไม่พอตอนรันโมเดล) นี่คือ QuotaExceededError
     ของ Cache Storage/IndexedDB ที่เบราว์เซอร์ใช้เก็บไฟล์โมเดลที่ดาวน์โหลดมาแล้ว (จะได้ไม่ต้องโหลดซ้ำทุกครั้ง)
     — เกิดได้แม้ RAM เหลือเยอะ ถ้า "พื้นที่ดิสก์" เครื่องเหลือน้อย หรือเบราว์เซอร์ตั้งเพดาน storage ต่อเว็บไซต์
     ไว้ต่ำ (ไม่เกี่ยวกับโปรแกรม/แท็บอื่นที่เปิดอยู่เลย ตรงตามที่ผู้ใช้รายงาน) แยกข้อความอธิบายออกจากกันให้ชัดว่า
     เป็นคนละปัญหา (ดิสก์ vs แรม) เพื่อให้ผู้ใช้แก้ถูกจุด */
  function friendlyChatError(rawMessage) {
    var msg = rawMessage || '';
    if (/bad_alloc|Can't create a session|out of memory/i.test(msg)) {
      return 'โหลดโมเดล AI ไม่สำเร็จ เพราะหน่วยความจำที่เบราว์เซอร์เหลือให้ใช้ไม่พอ (มักเกิดถ้าเปิดแท็บ/' +
        'โปรแกรมอื่นพร้อมกันเยอะ) ลองปิดแท็บ/โปรแกรมอื่นแล้วพิมพ์ถามใหม่อีกครั้ง';
    }
    if (/QuotaExceededError|quota.{0,20}exceeded|not enough.{0,10}(space|storage)|no space left/i.test(msg)) {
      return 'บันทึกไฟล์โมเดล AI ไม่สำเร็จ เพราะพื้นที่จัดเก็บของเบราว์เซอร์สำหรับเว็บไซต์นี้เต็ม (คนละเรื่อง' +
        'กับโปรแกรม/แท็บอื่นที่เปิดอยู่ — เป็นพื้นที่ดิสก์ที่เบราว์เซอร์กันไว้ให้เว็บนี้โดยเฉพาะ) ลองล้างข้อมูล' +
        'เว็บไซต์นี้ (ตั้งค่าเบราว์เซอร์ > ความเป็นส่วนตัว > ล้างข้อมูลเว็บไซต์ เลือกเฉพาะเว็บนี้) หรือเพิ่มพื้นที่' +
        'ว่างในดิสก์ แล้วลองใหม่อีกครั้ง';
    }
    return msg;
  }

  /* ── CSS (ฉีดครั้งเดียว ใช้ตัวแปรสี --ome-* จาก theme.css ที่โหลดอยู่แล้วทุกหน้า จึงสลับมืด/สว่าง
     อัตโนมัติตาม data-theme โดยไม่ต้องกำหนด token สีเองซ้ำแบบหน้าเครื่องมือทั่วไป) ────────────────── */
  var css = ''
    + '.ome-ai-fab{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px) + var(--ome-tb-h,0px));width:56px;height:56px;border-radius:50%;'
    + 'background:var(--ome-brand);color:var(--ome-on-accent);border:none;font-size:25px;cursor:pointer;z-index:170;'
    + 'display:grid;place-items:center;box-shadow:var(--ome-shadow-2);font-family:var(--ome-f)}'
    + '.ome-ai-fab .ome-icon{width:24px;height:24px}'
    + '.ome-ai-fab:hover{filter:brightness(1.06)}'
    + '.ome-ai-panel{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(82px + env(safe-area-inset-bottom,0px) + var(--ome-tb-h,0px));width:360px;max-width:92vw;height:520px;'
    + 'max-height:min(72vh,calc(100dvh - 92px - env(safe-area-inset-bottom,0px) - var(--ome-tb-h,0px)));background:var(--ome-card);border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.22);'
    + 'z-index:170;display:none;flex-direction:column;overflow:hidden;font-family:var(--ome-f);'
    + 'border:1px solid var(--ome-line)}'
    + '.ome-ai-panel.open{display:flex}'
    /* จอเล็ก: ปุ่มลอยเดิม (56px ชิดขวา-ล่าง 16px) ทับเนื้อหาสำคัญของบางหน้าได้ง่าย (เช่นการ์ดสรุปตัวเลข/
       ปุ่มลบตัวกรองท้ายตาราง) เพราะพื้นที่จอแคบทำให้เนื้อหาเลื่อนมาอยู่ตรงมุมขวาล่างบ่อยกว่าจอใหญ่ ย่อขนาด
       ลงเล็กน้อยให้บังพื้นที่น้อยลง โดยยังคงแตะง่าย (46px ยังเกินเกณฑ์พื้นที่แตะขั้นต่ำ 44px) */
    + '@media(max-width:480px){.ome-ai-fab{width:46px;height:46px;font-size:20px;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px) + var(--ome-tb-h,0px))}}'
    + '@media(max-width:480px){.ome-ai-panel{right:calc(8px + env(safe-area-inset-right,0px));left:calc(8px + env(safe-area-inset-left,0px));bottom:calc(68px + env(safe-area-inset-bottom,0px) + var(--ome-tb-h,0px));width:auto;max-width:none;height:auto;max-height:calc(100dvh - 100px - env(safe-area-inset-bottom,0px) - var(--ome-tb-h,0px))}}'
    /* รอบ 9 — ปุ่มลอยไม่บังเนื้อหาบนมือถือ (≤ 700px): (1) เว้นที่ท้ายหน้า = padding-bottom ของฟุตเตอร์กลาง (body ถูก theme.css บังคับ 0) เท่าปุ่ม + ระยะ + safe-area
       (หน้า data-layout="app" ที่สูงเท่าจอซ่อนฟุตเตอร์ — เว้นที่ให้ .page แทน ในกฎด้านล่าง) (2) เลื่อนลง = ปุ่มหลบลงไปนอกจอ เลื่อนขึ้น/ถึงบนสุด = กลับมา
       (3) ช่องพิมพ์ในแผง 16px กัน iOS ซูมตอนแตะ */
    + '@media(max-width:700px){html.ome-has-fab{--ome-fab-space:calc(46px + 10px + 6px + env(safe-area-inset-bottom,0px))}'
    + 'html.ome-has-fab.ome-tb{--ome-fab-space:62px}' /* แถบเมนูล่างเว้น safe-area ให้แล้ว */
    + 'html.ome-has-fab body[data-layout="app"] .page{padding-bottom:var(--ome-fab-space)}'
    + 'html.ome-has-fab .ome-footer{padding-bottom:calc(var(--ome-fab-space) + 8px)}'
    + '.ome-ai-fab{transition:transform .2s ease,opacity .2s ease}'
    + '.ome-ai-fab.ome-ai-fab-hide{transform:translateY(calc(100% + 24px + env(safe-area-inset-bottom,0px)));opacity:0;pointer-events:none}'
    + '.ome-ai-inputrow textarea{font-size:16px}}'
    + '@media(prefers-reduced-motion:reduce){.ome-ai-fab{transition:none}}'
    + '.ome-ai-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;'
    + 'border-bottom:1px solid var(--ome-line);flex-shrink:0}'
    + '.ome-ai-head b{font-size:14px;color:var(--ome-ink)}'
    + '.ome-ai-close{width:28px;height:28px;border-radius:9px;border:none;background:transparent;'
    + 'color:var(--ome-muted);cursor:pointer;font-size:16px}'
    + '.ome-ai-close:hover{background:var(--ome-bg);color:var(--ome-ink)}'
    + '.ome-ai-log{flex:1;overflow-y:auto;padding:8px 12px;display:flex;flex-direction:column;gap:9px}'
    + '.ome-ai-row{display:flex}'
    + '.ome-ai-row.me{justify-content:flex-end}'
    + '.ome-ai-bubble{max-width:82%;padding:9px 12px;border-radius:13px;font-size:13.5px;line-height:1.55;'
    + 'white-space:pre-wrap;word-break:break-word;color:var(--ome-ink)}'
    + '.ome-ai-row.me .ome-ai-bubble{background:var(--ome-brand);color:var(--ome-on-accent);border-bottom-right-radius:4px}'
    + '.ome-ai-row.bot .ome-ai-bubble{background:var(--ome-bg);border:1px solid var(--ome-line);border-bottom-left-radius:4px}'
    + '.ome-ai-status{font-size:11.5px;color:var(--ome-muted);padding:2px 14px;min-height:1.3em;flex-shrink:0}'
    + '.ome-ai-status.err{color:var(--ome-err)}'
    + '.ome-ai-inputwrap{padding:8px 12px 10px;border-top:1px solid var(--ome-line);flex-shrink:0}'
    + '.ome-ai-inputrow{display:flex;gap:6px;align-items:flex-end}'
    + '.ome-ai-inputrow textarea{flex:1;font-family:inherit;font-size:14px;padding:8px 10px;border-radius:10px;'
    + 'border:1.5px solid var(--ome-line);background:var(--ome-bg);color:var(--ome-ink);resize:none;'
    + 'line-height:1.5;max-height:80px;-webkit-appearance:none}'
    + '.ome-ai-inputrow textarea:focus{outline:none;border-color:var(--ome-brand)}'
    + '.ome-ai-btn{border:none;border-radius:10px;cursor:pointer;font-size:15px;flex-shrink:0;'
    + 'width:38px;height:38px;display:grid;place-items:center;background:var(--ome-bg);color:var(--ome-ink)}'
    + '.ome-ai-btn.send{background:var(--ome-brand);color:var(--ome-on-accent);width:auto;padding:0 14px;font-size:13.5px;font-weight:700}'
    + '.ome-ai-btn:disabled{opacity:.5;cursor:default}'
    + '.ome-ai-btn.mic.recording{background:var(--ome-err-fill);color:var(--ome-on-err);animation:ome-ai-pulse 1.1s infinite}'
    + '@keyframes ome-ai-pulse{0%,100%{opacity:1}50%{opacity:.55}}'
    + '.ome-ai-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap}'
    + '.ome-ai-speak-lbl{display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ome-muted);cursor:pointer}'
    + '.ome-ai-speak-lbl input{accent-color:var(--ome-brand)}'
    + '.ome-ai-footbtns{display:flex;gap:12px;flex-shrink:0}'
    + '.ome-ai-newbtn,.ome-ai-sumbtn{border:none;background:transparent;color:var(--ome-muted);font-size:11.5px;'
    + 'cursor:pointer;font-family:inherit;font-weight:600}'
    + '.ome-ai-newbtn:hover,.ome-ai-sumbtn:hover{color:var(--ome-brand-dk)}'
    + '.ome-ai-sumbtn:disabled{opacity:.5;cursor:default}';
  var styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ── DOM ────────────────────────────────────────────────────────── */
  /* ข้อความของวิดเจ็ต (ไทย/อังกฤษ) ผ่าน OME_I18N — data-ome-t/data-i18n-attr แปลใหม่เองตอนสลับภาษา */
  var I18N = window.OME_I18N || null;
  if (I18N) I18N.add('aichat', {
    th: { title: 'ผู้ช่วย AI ถาม-ตอบ', close: 'ปิด', mic: 'เปิดไมค์คุย', placeholder: 'พิมพ์คำถาม…', send: 'ส่ง',
      speak: 'พูดคำตอบด้วยเสียง', summarize: 'สรุปหน้านี้', newChat: 'เริ่มแชทใหม่', speakFail: 'พูดคำตอบไม่สำเร็จ: ' },
    en: { title: 'AI assistant', close: 'Close', mic: 'Talk with microphone', placeholder: 'Type a question…', send: 'Send',
      speak: 'Read answers aloud', summarize: 'Summarize this page', newChat: 'New chat', speakFail: 'Could not read the answer aloud: ' }
  });
  function tx(k, th) { return I18N ? I18N.t('aichat.' + k) : th; }
  var fab = document.createElement('button');
  fab.className = 'ome-ai-fab'; fab.type = 'button';
  fab.setAttribute('data-i18n-attr', 'title:aichat.title,aria-label:aichat.title');
  fab.title = tx('title', 'ผู้ช่วย AI ถาม-ตอบ');
  fab.setAttribute('aria-label', fab.title);
  fab.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="' + location.pathname.replace(/[^/]*$/, '') + 'icons.svg#i-message-circle"/></svg>';

  var panel = document.createElement('div');
  panel.className = 'ome-ai-panel';
  panel.innerHTML =
    '<div class="ome-ai-head"><b data-ome-t="aichat.title">ผู้ช่วย AI ถาม-ตอบ</b><button class="ome-ai-close" type="button" title="ปิด" data-i18n-attr="title:aichat.close,aria-label:aichat.close" aria-label="ปิด">✕</button></div>' +
    '<div class="ome-ai-log"></div>' +
    '<div class="ome-ai-status"></div>' +
    '<div class="ome-ai-inputwrap">' +
      '<div class="ome-ai-inputrow">' +
        '<button class="ome-ai-btn mic" type="button" title="เปิดไมค์คุย" aria-label="เปิดไมค์คุย" data-i18n-attr="title:aichat.mic,aria-label:aichat.mic">🎤</button>' +
        '<textarea rows="1" placeholder="พิมพ์คำถาม…" data-i18n-attr="placeholder:aichat.placeholder"></textarea>' +
        '<button class="ome-ai-btn send" type="button" data-ome-t="aichat.send">ส่ง</button>' +
      '</div>' +
      '<div class="ome-ai-foot">' +
        '<label class="ome-ai-speak-lbl"><input type="checkbox"><span data-ome-t="aichat.speak">พูดคำตอบด้วยเสียง</span></label>' +
        '<div class="ome-ai-footbtns">' +
          '<button class="ome-ai-sumbtn" type="button" data-ome-t="aichat.summarize">สรุปหน้านี้</button>' +
          '<button class="ome-ai-newbtn" type="button" data-ome-t="aichat.newChat">เริ่มแชทใหม่</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  /* เลื่อนลง (ตัวเลื่อนไหนก็ได้ รวมกล่องที่เลื่อนในตัวของหน้า app) → ซ่อนปุ่ม · เลื่อนขึ้น หรืออยู่ใกล้บนสุด → แสดง
     ใช้ capture เพราะ scroll ไม่ bubble · แผงเปิดอยู่ไม่ซ่อน · CSS ซ่อนเฉพาะ ≤ 700px (ด้านบน) */
  function watchScroll() {
    var last = new WeakMap(), acc = 0, accDir = 0;
    document.addEventListener('scroll', function (e) {
      var t = e.target === document ? document.scrollingElement : e.target;
      if (!t || (t.closest && t.closest('.ome-ai-panel'))) return;
      var y = t.scrollTop || 0, prev = last.has(t) ? last.get(t) : y;
      last.set(t, y);
      var d = y - prev;
      if (!d) return;
      var dir = d > 0 ? 1 : -1;
      if (dir !== accDir) { accDir = dir; acc = 0; }
      acc += Math.abs(d);
      if (panel.classList.contains('open')) { fab.classList.remove('ome-ai-fab-hide'); return; }
      if (dir > 0 && y > 80 && acc > 24) fab.classList.add('ome-ai-fab-hide');
      else if (dir < 0 && acc > 8 || y < 60) fab.classList.remove('ome-ai-fab-hide');
    }, { capture: true, passive: true });
  }
  function ready() {
    document.documentElement.classList.add('ome-has-fab');
    document.body.appendChild(fab);
    document.body.appendChild(panel);
    wire();
    watchScroll();
  }
  if (document.body) ready();
  else document.addEventListener('DOMContentLoaded', ready);

  /* ── เนื้อหาหน้าเว็บปัจจุบัน (ให้ผู้ช่วยเข้าใจบริบทหน้าที่ผู้ใช้เปิดอยู่ได้) ───────────────────
     ดึงครั้งเดียวตอนวิดเจ็ตเริ่มทำงาน ไม่ดึงซ้ำทุกครั้งที่ส่งข้อความ (ประหยัด token ของโมเดลเล็ก และ
     เนื้อหาหน้าเว็บปกติไม่เปลี่ยนระหว่างที่เปิดแชทอยู่) — เดินผ่านเฉพาะ direct children ของ body แล้ว
     ข้าม fab/panel ของวิดเจ็ตเอง (สร้างไว้แล้วด้านบน แม้ยังไม่ถูก appendChild เข้า DOM จริงตอนนี้ก็ตาม)
     กันไม่ให้ดึงข้อความของวิดเจ็ตเองปนเข้ามาเป็นบริบทหน้าเว็บ ⚠️ ข้อจำกัด: หน้าที่เนื้อหาโหลด/render
     แบบ async (เช่นหน้า React บางหน้า) เนื้อหาที่ยังไม่ขึ้นตอนนี้จะไม่ถูกดึงไปด้วย */
  function getPageContextText() {
    try {
      var parts = [];
      Array.prototype.forEach.call(document.body.childNodes, function (node) {
        if (node === fab || node === panel) return;
        var t = node.innerText || node.textContent || '';
        if (t) parts.push(t);
      });
      var text = parts.join(' ').replace(/\s+/g, ' ').trim();
      if (text.length > 3000) text = text.slice(0, 3000) + '…';
      return text;
    } catch (e) { return ''; }
  }
  function buildInitialMessages() {
    var msgs = [{ role: 'system', content: SYSTEM_PROMPT }];
    var pageText = getPageContextText();
    if (pageText) {
      msgs.push({
        role: 'system',
        content: 'นี่คือเนื้อหาบางส่วนของหน้าเว็บที่ผู้ใช้กำลังเปิดอยู่ตอนนี้ (ชื่อหน้า: "' + document.title +
          '") ใช้ข้อมูลนี้ช่วยตอบคำถามที่เกี่ยวกับหน้านี้ได้ ถ้าคำถามไม่เกี่ยวกับหน้านี้ก็ตอบตามปกติ ' +
          'ไม่ต้องพูดถึงเนื้อหานี้เองถ้าไม่มีใครถาม:\n\n' + pageText
      });
    }
    return msgs;
  }

  /* ── ตัวแปรสถานะ + worker (สร้างแบบ lazy ตอนใช้จริงครั้งแรกเท่านั้น) ──────────────── */
  var chatWorker = null, ttsWorker = null;
  var jobSeq = 0;
  var isBusy = false;
  var isRecording = false;
  var messages = buildInitialMessages();
  var mediaStream = null, mediaRecorder = null, recordedChunks = [];
  var sharedAudioCtx = null;

  /* ⚠️ จัดการบริบทยาว (แนวคิดจาก claude-cookbooks: tool_use/context_engineering — "context rot" และ
     primitive แบบ clearing/compaction) ปรับใช้แบบง่ายที่สุดที่เหมาะกับที่นี่: primitive จริงของ Anthropic
     API (compact_20260112, clear_tool_uses_20250919) ใช้ไม่ได้ตรงๆ เพราะที่นี่ไม่ได้เรียก Anthropic API
     เลย เป็นโมเดลเล็ก (0.5B/1.5B) รันในเครื่องผ่าน transformers.js ที่ไม่มี KV-cache ข้ามรอบ (generator()
     ประมวลผล messages ทั้งก้อนใหม่ทุกครั้ง ไม่ต่างจากการ "ไม่มี clearing" เลยของ cookbook) แปลว่ายิ่งแชท
     ยาวเท่าไหร่ ยิ่งช้าลงเรื่อยๆ แบบ O(n²) สะสม (ไม่ใช่แค่ context rot ด้านคุณภาพเหมือนโมเดลใหญ่) และมี
     รายงานจริงจากผู้ใช้มาแล้วว่าหน่วยความจำ WASM เต็ม (bad_alloc)/หน้าเว็บรีเฟรชเองตอนใช้งานต่อเนื่องนาน
     (ดูคอมเมนต์ ai-chat-worker.js) — ตัดบริบทเก่าทิ้งแบบ sliding window ตรงๆ ง่ายกว่า "compaction" จริง
     (ที่ต้องเรียกโมเดลสรุปเพิ่มอีกรอบ ซึ่งเสี่ยงพังเองถ้าโมเดลเล็กสรุปไม่แม่นด้วย) เก็บเฉพาะ system
     message(s) ตั้งต้น (system prompt + บริบทหน้าเว็บ) ไว้เสมอ + คู่ถาม-ตอบล่าสุดไม่เกิน MAX_HISTORY_TURNS
     คู่ — ตัดเฉพาะสิ่งที่ "ส่งเข้าโมเดล" เท่านั้น ไม่กระทบข้อความที่แสดงในหน้าแชท (log DOM เก็บแยกอยู่แล้ว) */
  var MAX_HISTORY_TURNS = 6;
  function trimMessages() {
    var leadEnd = 0;
    while (leadEnd < messages.length && messages[leadEnd].role === 'system') leadEnd++;
    var lead = messages.slice(0, leadEnd);
    var convo = messages.slice(leadEnd);
    var maxConvo = MAX_HISTORY_TURNS * 2;
    if (convo.length > maxConvo) convo = convo.slice(convo.length - maxConvo);
    messages = lead.concat(convo);
  }

  var chatWorkerRacePromise = null;
  function spawnProbedWorker(modelKind) {
    return new Promise(function (resolve, reject) {
      var w = new Worker('./ai-chat-worker.js', { type: 'module' });
      var probeId = 'probe-' + modelKind + '-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      function onMsg(e) {
        var msg = e.data;
        if (!msg || msg.jobId !== probeId || msg.type !== 'probe-result') return;
        w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr);
        if (msg.ok) resolve(w);
        else { try { w.terminate(); } catch (err) {} reject(new Error(msg.message || 'probe failed')); }
      }
      function onErr(e) {
        w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr);
        try { w.terminate(); } catch (err) {}
        reject(e);
      }
      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.postMessage({ type: 'probe', jobId: probeId, modelId: modelKind });
    });
  }
  /* คืน Promise<Worker> — เครื่องมี WebGPU+แรมพอ จะสร้าง worker แยกกันคนละตัวลองโมเดลใหญ่/เล็กพร้อมกัน
     (คนละ WASM memory จริงๆ ไม่แชร์กัน ต่างจากที่เคยพังมาก่อน) ตัวไหนพร้อมก่อนก็ใช้ตัวนั้น ตัวใหญ่พัง
     ไม่กระทบตัวเล็กเลยเพราะคนละ worker — ดูรายละเอียดที่คอมเมนต์หัวไฟล์ ai-chat-worker.js
     ⚠️ 2026-09-19: จำผลไว้ใน localStorage ด้วยว่าโมเดลใหญ่เคยพังบนเบราว์เซอร์นี้ไหม (เจอจริงจากผู้ใช้ที่
     navigator.gpu รายงานว่ารองรับแต่โหลดจริงพังทุกครั้ง) — ถ้าเคยพังแล้ว "ไม่ลองอีกเลย" ในครั้งถัดๆ ไป
     กันไม่ให้เสียแบนด์วิดท์/ซีพียูไปกับการดาวน์โหลดโมเดลใหญ่ที่รู้อยู่แล้วว่าจะพังซ้ำๆ ทุกครั้งที่แชท
     ซึ่งทำให้โมเดลเล็ก (ตัวที่ใช้งานได้จริง) โหลดช้าลงไปด้วยเพราะแย่งแบนด์วิดท์กัน — ใช้คีย์เดียวกับ
     invest-*.js ทุกหน้า (ค้นพบว่าพังบนหน้าไหนก็ไม่ต้องลองซ้ำบนหน้าอื่นของเว็บเดียวกันอีก) */
  var AI_BIG_MODEL_BLOCKLIST_KEY = 'tanot:aiChat:noBigModel';
  /* งบหน่วยความจำ (media-core.js): บนมือถือมีโมเดลในเบราว์เซอร์ได้ครั้งละ 1 ตัว — เดิมวิดเจ็ตนี้มี LLM (แชท) + Whisper (ไมค์) +
     MMS-TTS (พูดคำตอบ) อยู่ในหน่วยความจำพร้อมกันได้ 3 ตัว แท็บมือถือแครช · acquire() ปิด Worker โมเดลตัวอื่นก่อนโหลดตัวใหม่
     (ครั้งหน้าที่ใช้ตัวที่ถูกปิดจะโหลดจากแคชใหม่ — ช้าลงแต่ไม่แครช) · มือถือไม่แข่ง 2 โมเดลแชทพร้อมกัน (ใหญ่/เล็ก) */
  var TM = window.TanotMedia || null;
  function claim(id, release) { if (TM) { TM.budget.acquire(id, release); TM.persistOnce(); } }
  function isMobileDevice() { return TM ? TM.isMobile() : /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || ''); }
  function releaseChatWorker() { if (chatWorker) { try { chatWorker.terminate(); } catch (e) {} } chatWorker = null; }
  function getChatWorkerAsync() {
    if (chatWorker) return Promise.resolve(chatWorker);
    if (chatWorkerRacePromise) return chatWorkerRacePromise;
    claim('chat', releaseChatWorker);
    var mem = (typeof navigator !== 'undefined') ? navigator.deviceMemory : undefined;
    var noBig = false;
    try { noBig = localStorage.getItem(AI_BIG_MODEL_BLOCKLIST_KEY) === '1'; } catch (e) {}
    var canTryBig = !noBig && !isMobileDevice() && typeof navigator !== 'undefined' && !!navigator.gpu && mem && mem >= 4;
    var candidates;
    if (canTryBig) {
      var bigP = spawnProbedWorker('big').catch(function (err) {
        try { localStorage.setItem(AI_BIG_MODEL_BLOCKLIST_KEY, '1'); } catch (e2) {}
        throw err;
      });
      candidates = [bigP, spawnProbedWorker('small')];
    } else {
      candidates = [spawnProbedWorker('small')];
    }
    chatWorkerRacePromise = Promise.any(candidates).then(function (winner) {
      chatWorker = winner; chatWorkerRacePromise = null;
      candidates.forEach(function (p) { p.then(function (w) { if (w !== winner) { try { w.terminate(); } catch (err) {} } }, function () {}); });
      return winner;
    }, function () {
      chatWorkerRacePromise = null;
      var w = new Worker('./ai-chat-worker.js', { type: 'module' });
      chatWorker = w;
      return w;
    });
    return chatWorkerRacePromise;
  }
  function getTtsWorker() {
    if (!ttsWorker) {
      claim('tts-widget', function () { if (ttsWorker) { try { ttsWorker.terminate(); } catch (e) {} } ttsWorker = null; });
      ttsWorker = new Worker('./tts-worker.js', { type: 'module' });
    }
    return ttsWorker;
  }
  function logMedia(kind, err, ctx) { if (TM) TM.logError(kind, err, ctx); }
  /* ต้องสร้าง/ปลดล็อก AudioContext "ในจังหวะคลิกของผู้ใช้โดยตรง" เท่านั้น (synchronous ในตัว event
     handler) ไม่งั้นเบราว์เซอร์ (autoplay policy) จะสั่ง suspended ค้างไว้ — ที่ผ่านมาสร้าง AudioContext
     ใหม่ตอน playPcm() ซึ่งรันหลัง worker ตอบกลับมา (async, ห่างจาก click event ไปหลายวินาที) จึงโดนบล็อก
     เสียงไม่ออกเลยแม้ synthesize สำเร็จ — แก้โดยเรียกฟังก์ชันนี้ตั้งแต่ตอน click ปุ่มส่ง/ไมค์/เปิดแผง
     (ดูจุดเรียกด้านล่าง) แล้วใช้ context เดียวกันซ้ำตอนเล่นเสียงจริงทีหลัง */
  function unlockAudioCtx() {
    if (isIOS()) unlockNativeSpeech();
    if (!sharedAudioCtx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
    return sharedAudioCtx;
  }

  /* คลาวด์ (Workers AI ผ่าน ai-client.js) ก่อน — โมเดลในเบราว์เซอร์เป็นตัวสำรองเมื่อออฟไลน์/โควตาเต็ม/ล็อกอินหมดอายุ (ไม่รวม iOS) */
  function cloudOn() { return !!(window.AiClient && AiClient.available()); }
  /* iOS ให้ speechSynthesis พูดได้เฉพาะหลังมีการสั่งพูด "ในจังหวะแตะของผู้ใช้" ครั้งแรก — ปลดล็อกด้วยประโยคว่างตอนแตะ */
  var nativeSpeechUnlocked = false;
  function unlockNativeSpeech() {
    if (nativeSpeechUnlocked || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    nativeSpeechUnlocked = true;
    try { window.speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch (e) {}
  }

  function wire() {
    var logEl = panel.querySelector('.ome-ai-log');
    var statusEl = panel.querySelector('.ome-ai-status');
    var inputEl = panel.querySelector('.ome-ai-inputrow textarea');
    var sendBtn = panel.querySelector('.ome-ai-btn.send');
    var micBtn = panel.querySelector('.ome-ai-btn.mic');
    var closeBtn = panel.querySelector('.ome-ai-close');
    var speakChk = panel.querySelector('.ome-ai-speak-lbl input');
    var newBtn = panel.querySelector('.ome-ai-newbtn');
    var sumBtn = panel.querySelector('.ome-ai-sumbtn');

    try { speakChk.checked = localStorage.getItem('ome:aiChatSpeak') === 'on'; } catch (e) {}
    speakChk.addEventListener('change', function () {
      try { localStorage.setItem('ome:aiChatSpeak', speakChk.checked ? 'on' : 'off'); } catch (e) {}
    });

    fab.addEventListener('click', function () {
      unlockAudioCtx(); // ปลดล็อกไว้ตั้งแต่กดเปิดแผง กันปัญหา autoplay policy ตอนเล่นเสียงตอบทีหลัง
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) inputEl.focus();
    });
    closeBtn.addEventListener('click', function () { panel.classList.remove('open'); });

    /* ไม่มีคลาวด์ (GitHub Pages) + iOS → ปิดฟีเจอร์ เพราะโมเดลในเครื่องรันบน iOS ไม่ได้ (ดูเหตุผลที่คอมเมนต์ isIOS() ด้านบน)
       ยังเปิด/ปิดแผงได้ แค่พิมพ์/อัดเสียงส่งไม่ได้ — บน pages.dev ผ่านด่านนี้ไปใช้คลาวด์ตามปกติ */
    if (isIOS() && !cloudOn()) {
      statusEl.textContent = 'ใช้ไม่ได้บน iPhone/iPad ผ่านหน้านี้ (AI รันในเครื่อง) — เปิดที่ my-web-app-5w2.pages.dev แทน';
      statusEl.className = 'ome-ai-status err';
      inputEl.placeholder = 'ใช้งานไม่ได้บน iPhone/iPad ตอนนี้';
      inputEl.disabled = true; sendBtn.disabled = true; micBtn.disabled = true;
      newBtn.style.display = 'none'; sumBtn.style.display = 'none'; speakChk.parentElement.style.display = 'none';
      return; // ข้าม wiring ปุ่มส่ง/ไมค์/ฯลฯ ทั้งหมดด้านล่าง กันกดแล้วหลุดไปโหลดโมเดลอยู่ดี
    }

    function setStatus(text, cls) {
      statusEl.textContent = text || '';
      statusEl.className = 'ome-ai-status' + (cls ? ' ' + cls : '');
    }
    function setBusy(b) {
      isBusy = b;
      inputEl.disabled = b; sendBtn.disabled = b; micBtn.disabled = b; sumBtn.disabled = b;
    }
    function scrollBottom() { logEl.scrollTop = logEl.scrollHeight; }
    /* คลาวด์: สตรีมคำตอบลงบับเบิลทีละท่อน คืน Promise<ข้อความเต็ม>; ui.bubble = บับเบิลที่สร้างขึ้น (ให้ผู้เรียกลบเมื่อพลาด) */
    function cloudReply(msgs, maxTokens, ui) {
      return AiClient.chat({
        messages: msgs, model: 'main', maxTokens: maxTokens,
        onToken: function (piece, full) {
          if (!ui.bubble) { setStatus('', ''); ui.bubble = appendBubble('assistant', ''); }
          ui.bubble.textContent = full; scrollBottom();
        }
      }).then(function (r) { return r.text; });
    }
    function appendBubble(role, text) {
      var row = document.createElement('div');
      row.className = 'ome-ai-row ' + (role === 'user' ? 'me' : 'bot');
      var b = document.createElement('div');
      b.className = 'ome-ai-bubble';
      b.textContent = text;
      row.appendChild(b);
      logEl.appendChild(row);
      scrollBottom();
      return b;
    }

    /* ── สังเคราะห์เสียงพูดคำตอบ (ใช้ tts-worker.js ตัวเดียวกับหน้าแปลงข้อความเป็นเสียง ส่ง batch
       ขนาด 1 ท่อน) ─────────────────────────────────────────────────────────────────── */
    /* เล่นต่อท้ายท่อนก่อนหน้าแบบไม่เว้นช่องว่างเกินจำเป็น: speakNextAt = เวลาที่ท่อนก่อนหน้าจบ + ความเงียบหลังท่อน (ประโยค ~0.12 วิ / ย่อหน้า ~0.4 วิ จาก TanotTtsNorm.plan)
       → ท่อนแรกเสร็จก็เริ่มพูดเลย ไม่ต้องรอทั้งคำตอบ */
    var speakSources = [], speakNextAt = 0, speakGain = null, speakLowpass = false;
    /* ปรับความดังก่อนเล่น (audio-gain.js): gain วัดจากท่อนแรกของคำตอบแล้วใช้กับทุกท่อน (ความดังไม่กระโดดระหว่างท่อน) · แต่ละท่อนยังถูกจำกัด peak ≤ −1 dBFS */
    function levelPcm(samples, sampleRate) {
      var G = window.TanotAudioGain;
      if (!G) return;
      if (speakLowpass && G.lowpass) G.lowpass(samples, sampleRate); // ลดเสียงแหลมก่อนวัด/ปรับความดัง (เฉพาะ sampleRate > 16 kHz — โมเดล 16 kHz ไม่ถูกแตะ)
      var m = G.measure(samples, sampleRate);
      if (speakGain === null && m.active) speakGain = G.gainFor(m);
      var g = speakGain === null ? 1 : speakGain;
      if (m.peak > 0) g = Math.min(g, Math.pow(10, G.PEAK_DB / 20) / m.peak);
      if (g !== 1) for (var i = 0; i < samples.length; i++) samples[i] *= g;
    }
    function playPcm(samples, sampleRate, gapAfterSec) {
      try {
        levelPcm(samples, sampleRate);
        var ctx = unlockAudioCtx();
        if (!ctx) { setStatus('เบราว์เซอร์นี้ไม่รองรับ AudioContext', 'err'); return; }
        var buf = ctx.createBuffer(1, samples.length, sampleRate);
        buf.getChannelData(0).set(samples);
        var src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        var at = Math.max(ctx.currentTime, speakNextAt);
        src.start(at);
        speakNextAt = at + buf.duration + (gapAfterSec || 0);
        speakSources.push(src);
        src.onended = function () { var k = speakSources.indexOf(src); if (k >= 0) speakSources.splice(k, 1); speakFinished(); };
      } catch (e) { setStatus('เล่นเสียงไม่ได้: ' + (e && e.message ? e.message : e), 'err'); }
    }
    var speakJob = null; // { w, cleanup } ของงานสังเคราะห์ที่ยังไม่จบ
    var speakOnEnd = null; // เรียกครั้งเดียวเมื่อพูดจบเอง (สังเคราะห์ครบ + เล่นหมด) — หยุดเอง/error ไม่เรียก
    function speakFinished() {
      if (speakJob || speakSources.length || !speakOnEnd) return;
      var f = speakOnEnd; speakOnEnd = null; f();
    }
    /* หยุดเสียงที่กำลังเล่น/คิวอยู่ + ยกเลิกงานสังเคราะห์ที่ค้าง (Worker รับได้ทีละงาน — งานใหม่มาซ้อนต้องปิดตัวเดิม) */
    function stopSpeaking() {
      speakSources.slice().forEach(function (src) { try { src.onended = null; src.stop(); } catch (e) {} });
      speakSources = []; speakNextAt = 0; speakGain = null; speakOnEnd = null;
      if (speakJob) {
        var j = speakJob; speakJob = null;
        j.cleanup();
        try { j.w.terminate(); } catch (e) {}
        if (ttsWorker === j.w) ttsWorker = null;
        if (TM) TM.budget.release('tts-widget');
      }
    }
    /* say(ข้อความ, cls) = ที่แสดงสถานะ (ไม่ส่ง = บรรทัดสถานะของแผงแชท) — โปรแกรมเอกสารส่งของตัวเองผ่าน window.TanotSpeak */
    function speakText(text, say, onEnd) {
      var end = typeof onEnd === 'function' ? function () { onEnd(); } : null; // ฟังก์ชันใหม่ทุกครั้ง — เหตุการณ์ค้างของรอบก่อนไม่จบรอบนี้
      var nothing = function () { if (end) end(); };
      if (!text) return nothing();
      if (typeof say !== 'function') say = setStatus;
      var N = window.TanotTtsNorm;
      if (!N) return nothing(); // tts-normalize.js โหลดไม่ได้ — ไม่ส่งข้อความดิบเข้าโมเดล (เลขนอก vocab ทำให้ ONNX พัง)
      /* iOS รันโมเดลเสียงพูดในเครื่องไม่ได้ (หน่วยความจำ) → ใช้เสียงของระบบ (forNative: ล้าง markdown/อีโมจิ/URL + ขยายตัวย่อ) */
      if (isIOS() && window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var spoken = N.forNative(text);
        if (!spoken) return nothing();
        var u = new SpeechSynthesisUtterance(spoken);
        u.lang = /[฀-๿]/.test(spoken) ? 'th-TH' : 'en-US';
        speakOnEnd = end;
        u.onend = u.onerror = function () { if (speakOnEnd === end) speakFinished(); };
        window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
        return;
      }
      var thai = /[฀-๿]/.test(text), modelId = pickTtsModel(text);
      /* "คำอ่านของฉัน" (tanot:tts:lexicon — ตั้งที่หน้า text-to-speech) + ตัวเลือกข้ามอังกฤษในวงเล็บ (tanot:tts:opts) ใช้กับเสียงพูดของวิดเจ็ตด้วย · อ่านผิดพลาด = พูดโดยไม่ใช้ */
      var nopts = { lang: thai ? 'th' : 'en' };
      try {
        var lexv = window.TanotData ? window.TanotData.read('tanot:tts:lexicon', null) : null;
        if (lexv && typeof lexv.text === 'string' && lexv.text) nopts.lexicon = N.compileLexicon(lexv.text);
        var topts = JSON.parse(localStorage.getItem('tanot:tts:opts') || '{}');
        if (topts && topts.skipParen === false) nopts.skipParen = false;
      } catch (e3) { /* ไม่มีคำอ่าน/ตัวเลือกเสียหาย — ใช้ค่าเริ่มต้น */ }
      /* "ลดเสียงแหลม": ผู้ใช้ตั้งเองที่หน้า text-to-speech (tanot:tts:opts.lowpass) · ไม่ตั้ง = ค่าเริ่มต้นของเสียงนี้ (หญิง ทั่วไป เปิด) · เสียงอังกฤษไม่ใช้ */
      speakLowpass = false;
      try {
        if (thai) {
          var lp = JSON.parse(localStorage.getItem('tanot:tts:opts') || '{}');
          speakLowpass = lp && typeof lp.lowpass === 'boolean' ? lp.lowpass : !!(window.TanotMediaModels && window.TanotMediaModels.ttsLowpassDefault && window.TanotMediaModels.ttsLowpassDefault(modelId));
        }
      } catch (e4) { speakLowpass = false; }
      var plan = N.plan(text, nopts); // แปลงเป็นข้อความที่อยู่ใน vocab ของโมเดลก่อนแล้วค่อยตัดท่อน ≤ MAX_CHUNK ตัวอักษร
      if (!plan.chunks.length) return nothing(); // แปลงแล้วว่าง (เช่นมีแต่อีโมจิ) = ไม่พูด ไม่ใช่ error
      stopSpeaking();
      speakOnEnd = end;
      var w = getTtsWorker();
      var jobId = ++jobSeq, doneN = 0;
      function onMsg(e) {
        var msg = e.data;
        if (!msg || msg.jobId !== jobId) return;
        if (msg.type === 'model-progress') {
          var pct = msg.progress != null ? Math.round(msg.progress) + '%' : '';
          say('⏳ กำลังโหลดเสียงพูด (ครั้งแรกเท่านั้น) ' + msg.file + ' ' + pct, '');
        } else if (msg.type === 'item-done') {
          say('', '');
          playPcm(msg.audio, msg.samplingRate, plan.gaps[msg.i]);
          if (++doneN >= plan.chunks.length) { cleanup(); speakJob = null; speakFinished(); }
        } else if (msg.type === 'item-error') {
          cleanup(); speakJob = null;
          var cause = { name: msg.name || 'Error', message: msg.message || '' };
          if (msg.loadFail && TM && TM.ttsLoadError) { // โหลดเสียงไม่ได้ — ไม่ถอยไปเสียงอื่น หยุดแล้วบอกชื่อเสียง
            var le = TM.ttsLoadError(msg.loadFail, msg.modelId || modelId, cause);
            logMedia('tts', le, { stage: 'model-load', engine: 'local', model: msg.modelId || modelId });
            say(tx('speakFail', 'พูดคำตอบไม่สำเร็จ: ') + TM.errorText(le), 'err');
            return;
          }
          logMedia('tts', cause, { stage: 'synth', engine: 'local', model: modelId });
          if (TM && TM.isMemoryError(cause)) { try { w.terminate(); } catch (e2) {} if (ttsWorker === w) ttsWorker = null; if (TM) TM.budget.release('tts-widget'); }
          say(tx('speakFail', 'พูดคำตอบไม่สำเร็จ: ') + (TM && (TM.isMemoryError(cause) || TM.isSessionError(cause)) ? TM.errorText(cause) : msg.message), 'err');
        }
      }
      function onErr(e) {
        cleanup(); speakJob = null;
        if (e && e.preventDefault) e.preventDefault();
        try { w.terminate(); } catch (e2) {}
        if (ttsWorker === w) ttsWorker = null;
        if (TM) TM.budget.release('tts-widget');
        logMedia('tts', { name: 'WorkerError', message: (e && e.message) || 'worker crashed', code: 'crash' }, { stage: 'worker', engine: 'local', model: modelId });
        say(tx('speakFail', 'พูดคำตอบไม่สำเร็จ: ') + (TM ? TM.errorText(TM.error('crash')) : (e.message || '')), 'err');
      }
      function cleanup() { w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr); }
      speakJob = { w: w, cleanup: cleanup };
      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.postMessage({ type: 'synthesize-batch', jobId: jobId, items: plan.chunks.map(function (t, i) { return { i: i, text: thai ? N.padMms(t) : t }; }), modelId: modelId });
    }
    /* ให้หน้าอื่นใช้เสียงพูดชุดเดียวกัน (word-pro-tools.js: อ่านออกเสียงเอกสาร) — Worker/งบหน่วยความจำ/คำอ่านของฉัน ตัวเดียวกับวิดเจ็ต */
    window.TanotSpeak = { speak: function (text, say, onEnd) { unlockAudioCtx(); speakText(text, say, onEnd); },
      stop: function () { stopSpeaking(); if (isIOS() && window.speechSynthesis) window.speechSynthesis.cancel(); } };

    /* ── ส่งข้อความแชท (ใช้ทั้งตอนพิมพ์และตอนถอดเสียงจากไมค์เสร็จ) ───────────────────────── */
    function sendMessage(forceSpeak) {
      if (isBusy) return;
      var text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = '';
      appendBubble('user', text);
      messages.push({ role: 'user', content: text });
      trimMessages();

      setBusy(true);
      setStatus('กำลังเตรียมคำตอบ… (ครั้งแรกอาจต้องโหลดโมเดล ~350MB ก่อน)', '');

      /* โมเดลเล็ก (0.5B) เชื่อฟัง system prompt ตัวเดียวตอนต้นบทสนทนาได้ไม่แน่นอน — เจอจริงว่าถามเป็นไทย
         แล้วยังตอบอังกฤษกลับบ่อยๆ แก้ด้วยการ "ย้ำ" คำสั่งภาษาแทรกไว้ท้ายสุดก่อน generate ทุกรอบ (ไม่บันทึก
         ลง messages ถาวร แค่ใช้ครั้งเดียวตอนส่งคำขอนี้) โมเดลเล็กมักเชื่อฟังคำสั่งที่อยู่ใกล้จุดเริ่มตอบ
         มากกว่าคำสั่งจากตอนต้นบทสนทนาที่ไกลออกไปแล้ว (recency bias) */
      var wantThai = /[฀-๿]/.test(text);
      var langHint = wantThai
        ? 'ย้ำ: ตอบข้อความล่าสุดนี้เป็นภาษาไทยเท่านั้น ห้ามตอบเป็นภาษาอังกฤษเด็ดขาด'
        : 'Reminder: respond to this latest message in English only.';
      var payloadMessages = messages.concat([{ role: 'system', content: langHint }]);

      if (cloudOn()) {
        var ui = { bubble: null };
        setStatus('กำลังเตรียมคำตอบ…', '');
        cloudReply(payloadMessages, 800, ui).then(function (text) {
          messages.push({ role: 'assistant', content: text });
          trimMessages();
          if (forceSpeak || speakChk.checked) speakText(text);
          setBusy(false); inputEl.focus();
        }, function (err) {
          if (ui.bubble) ui.bubble.remove();
          if (AiClient.canFallback(err) && !isIOS()) {
            setStatus('☁️ ' + AiClient.friendlyMessage(err) + ' — ใช้โมเดลในเครื่องแทน (ครั้งแรกอาจต้องโหลดโมเดล ~350MB)', '');
            runLocalChat();
            return;
          }
          messages.pop();
          setStatus('ตอบไม่สำเร็จ: ' + AiClient.friendlyMessage(err), 'err');
          setBusy(false); inputEl.focus();
        });
        return;
      }
      runLocalChat();

      function runLocalChat() {
      var jobId = ++jobSeq;
      var replyBubble = null, replyText = '';

      getChatWorkerAsync().then(function (w) {
        function onMsg(e) {
          var msg = e.data;
          if (!msg || msg.jobId !== jobId) return;
          if (msg.type === 'model-progress') {
            var pct = msg.progress != null ? Math.round(msg.progress) + '%' : '';
            setStatus('กำลังโหลดโมเดล (ครั้งแรกเท่านั้น) ' + msg.file + ' ' + pct, '');
          } else if (msg.type === 'fallback') {
            setStatus('' + msg.message, ''); // จะถูกทับด้วยสถานะถัดไปเองเมื่อโหลดตัวสำรองเสร็จ
          } else if (msg.type === 'model-info') {
            console.info('[ai-chat] ใช้โมเดล', msg.modelId, 'บน', msg.device);
          } else if (msg.type === 'token') {
            if (!replyBubble) { setStatus('', ''); replyBubble = appendBubble('assistant', ''); }
            replyText += msg.token;
            replyBubble.textContent = replyText;
            scrollBottom();
          } else if (msg.type === 'done') {
            cleanup();
            if (replyText) {
              messages.push({ role: 'assistant', content: replyText });
              trimMessages();
              if (forceSpeak || speakChk.checked) speakText(replyText);
            } else setStatus('ไม่ได้คำตอบกลับมา ลองอีกครั้ง', 'err');
            setBusy(false); inputEl.focus();
          } else if (msg.type === 'error') {
            cleanup();
            resetWorkerOnError();
            logMedia('chat', { name: 'Error', message: msg.message || '' }, { stage: 'chat', engine: 'local' });
            if (replyBubble) replyBubble.remove();
            messages.pop();
            setStatus('ตอบไม่สำเร็จ: ' + friendlyChatError(msg.message), 'err');
            setBusy(false); inputEl.focus();
          }
        }
        function onErr(e) {
          cleanup();
          resetWorkerOnError();
          if (replyBubble) replyBubble.remove();
          messages.pop();
          setStatus('ตอบไม่สำเร็จ: ' + friendlyChatError(e.message || 'ไม่ทราบสาเหตุ'), 'err');
          setBusy(false); inputEl.focus();
        }
        function cleanup() { w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr); }
        function resetWorkerOnError() { try { w.terminate(); } catch (e) {} chatWorker = null; if (TM) TM.budget.release('chat'); }
        w.addEventListener('message', onMsg);
        w.addEventListener('error', onErr);
        w.postMessage({ type: 'chat', jobId: jobId, messages: payloadMessages });
      });
      }
    }
    sendBtn.addEventListener('click', function () { unlockAudioCtx(); sendMessage(false); });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); unlockAudioCtx(); sendMessage(false); }
    });

    /* ── สรุปบทเรียนหน้านี้ — คำขอเดี่ยว ไม่ผูกกับ messages หลัก (ดูเหตุผลที่คอมเมนต์
       SUMMARY_SYSTEM_PROMPT ด้านบนไฟล์) ───────────────────────────────────────────── */
    function summarizePage() {
      if (isBusy) return;
      var pageText = getPageContextText();
      if (!pageText || pageText.replace(/\s+/g, '').length < 40) {
        setStatus('เนื้อหาในหน้านี้สั้นเกินไปที่จะสรุปได้', 'err');
        return;
      }
      appendBubble('user', 'สรุปเนื้อหาหน้านี้ให้หน่อย');
      setBusy(true);
      setStatus('กำลังสรุปเนื้อหาหน้านี้… (ครั้งแรกอาจต้องโหลดโมเดล ~350MB ก่อน)', '');

      var summaryMessages = [
        { role: 'system', content: SUMMARY_SYSTEM_PROMPT },
        { role: 'user', content: pageText },
        { role: 'system', content: SUMMARY_REMINDER }
      ];

      if (cloudOn()) {
        var ui = { bubble: null };
        setStatus('กำลังสรุปเนื้อหาหน้านี้…', '');
        cloudReply(summaryMessages, 700, ui).then(function (text) {
          if (speakChk.checked) speakText(text);
          setBusy(false); inputEl.focus();
        }, function (err) {
          if (ui.bubble) ui.bubble.remove();
          if (AiClient.canFallback(err) && !isIOS()) {
            setStatus('☁️ ' + AiClient.friendlyMessage(err) + ' — ใช้โมเดลในเครื่องแทน (ครั้งแรกอาจต้องโหลดโมเดล ~350MB)', '');
            runLocalSummary();
            return;
          }
          setStatus('สรุปไม่สำเร็จ: ' + AiClient.friendlyMessage(err), 'err');
          setBusy(false); inputEl.focus();
        });
        return;
      }
      runLocalSummary();

      function runLocalSummary() {
      var jobId = ++jobSeq;
      var replyBubble = null, replyText = '';

      getChatWorkerAsync().then(function (w) {
        function onMsg(e) {
          var msg = e.data;
          if (!msg || msg.jobId !== jobId) return;
          if (msg.type === 'model-progress') {
            var pct = msg.progress != null ? Math.round(msg.progress) + '%' : '';
            setStatus('กำลังโหลดโมเดล (ครั้งแรกเท่านั้น) ' + msg.file + ' ' + pct, '');
          } else if (msg.type === 'fallback') {
            setStatus('' + msg.message, '');
          } else if (msg.type === 'model-info') {
            console.info('[ai-chat] ใช้โมเดล', msg.modelId, 'บน', msg.device);
          } else if (msg.type === 'token') {
            if (!replyBubble) { setStatus('', ''); replyBubble = appendBubble('assistant', ''); }
            replyText += msg.token;
            replyBubble.textContent = replyText;
            scrollBottom();
          } else if (msg.type === 'done') {
            cleanup();
            if (!replyText) setStatus('สรุปไม่สำเร็จ ลองอีกครั้ง', 'err');
            else if (speakChk.checked) speakText(replyText);
            setBusy(false); inputEl.focus();
          } else if (msg.type === 'error') {
            cleanup();
            resetWorkerOnError();
            if (replyBubble) replyBubble.remove();
            setStatus('สรุปไม่สำเร็จ: ' + friendlyChatError(msg.message), 'err');
            setBusy(false); inputEl.focus();
          }
        }
        function onErr(e) {
          cleanup();
          resetWorkerOnError();
          if (replyBubble) replyBubble.remove();
          setStatus('สรุปไม่สำเร็จ: ' + friendlyChatError(e.message || 'ไม่ทราบสาเหตุ'), 'err');
          setBusy(false); inputEl.focus();
        }
        function cleanup() { w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr); }
        function resetWorkerOnError() { try { w.terminate(); } catch (e) {} chatWorker = null; if (TM) TM.budget.release('chat'); }
        w.addEventListener('message', onMsg);
        w.addEventListener('error', onErr);
        w.postMessage({ type: 'chat', jobId: jobId, messages: summaryMessages, maxNewTokens: 400 });
      });
      }
    }
    sumBtn.addEventListener('click', function () { unlockAudioCtx(); summarizePage(); });

    /* ── โหมดเปิดไมค์คุย: แตะเริ่มอัด แตะอีกทีหยุด → ถอดเสียงเป็นข้อความ → ส่งอัตโนมัติ →
       บังคับพูดคำตอบกลับด้วยเสียงเสมอ (ไม่ต้องพึ่ง checkbox) ให้ความรู้สึกเหมือนคุยด้วยเสียงจริง ── */
    /* ถอดรหัสเสียงที่อัดที่ 16kHz ตั้งแต่แรก (TanotMedia.decode16k — ฟังก์ชันเดียวกับหน้า text-to-speech) */
    function decodeBlobToPcm(blob) {
      return blob.arrayBuffer().then(function (buf) {
        if (TM) return TM.decode16k(buf).then(function (dec) { return dec.mono(); });
        var AudioCtx = window.AudioContext || window.webkitAudioContext, ctx = new AudioCtx();
        return ctx.decodeAudioData(buf).then(function (ab) {
          ctx.close();
          var off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(ab.duration * 16000), 16000);
          var src = off.createBufferSource(); src.buffer = ab; src.connect(off.destination); src.start(0);
          return off.startRendering().then(function (r) { return r.getChannelData(0); });
        });
      }).catch(function (e) {
        logMedia('asr', e, { stage: 'decode', engine: 'local', file: { type: blob.type, size: blob.size } });
        throw new Error('ถอดเสียงที่อัดไม่ได้ ลองอัดใหม่อีกครั้ง');
      });
    }
    /* คลาวด์ (Whisper large-v3-turbo ผ่าน /api/asr) ก่อน — ใช้ได้บน iPhone; ถอยมา Whisper ในเครื่องเมื่อคลาวด์ใช้ไม่ได้ (ไม่รวม iOS) */
    function transcribe(pcm) {
      if (!cloudOn()) return transcribeLocal(pcm);
      return AiClient.asr({ pcm: pcm, sampleRate: 16000, language: 'th', domain: AiClient.asrDomain() === 'general' ? undefined : AiClient.asrDomain() }).then(function (r) { return r.text; }, function (err) {
        if (AiClient.canFallback(err) && !isIOS()) return transcribeLocal(pcm);
        logMedia('asr', err, { stage: 'cloud', engine: 'cloud' });
        throw new Error(AiClient.friendlyMessage(err));
      });
    }
    /* Whisper ในเครื่อง — asr-worker.js ผ่าน TanotMedia.transcribeLocal (Worker ตัวเดียวกับหน้า text-to-speech, ลงทะเบียนงบหน่วยความจำ)
       บังคับ lang: 'thai' ตรงๆ ไม่ปล่อยให้ Whisper เดาภาษาเอง (lang: 'auto') — เจอจริงว่า
       whisper-tiny (โมเดลเล็กสุด) เดาภาษาผิดง่ายโดยเฉพาะเสียงพูดสั้นๆ พอเดาว่าเป็นอังกฤษ จะถอด
       เสียงไทยออกมาเป็นข้อความอังกฤษเพี้ยนแทน ทำให้แชทเข้าใจผิดว่าถามเป็นอังกฤษแล้วตอบอังกฤษกลับ
       ตามไปด้วย — โหมดไมค์ของหน้านี้ตั้งใจไว้สำหรับพูดไทยอยู่แล้ว บังคับเลยตัดปัญหาการเดาผิดทิ้งไปเลย */
    function transcribeLocal(pcm) {
      return TM.transcribeLocal({
        pcm: pcm, modelId: 'Xenova/whisper-tiny', lang: 'thai',
        onProgress: function (p) {
          if (p.stage === 'model' && p.file) setStatus('⏳ กำลังโหลดโมเดลถอดเสียง (ครั้งแรกเท่านั้น) ' + p.file + ' ' + (p.progress != null ? Math.round(p.progress) + '%' : ''), '');
        }
      }).catch(function (err) {
        logMedia('asr', err, { stage: 'transcribe', engine: 'local', model: 'Xenova/whisper-tiny', lang: 'thai', file: { type: 'audio/pcm', size: pcm.length * 4, dur: pcm.length / 16000 } });
        throw new Error(TM.errorText(err));
      });
    }
    function startRecording() {
      return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        mediaStream = stream;
        recordedChunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.addEventListener('dataavailable', function (e) { if (e.data && e.data.size) recordedChunks.push(e.data); });
        mediaRecorder.start();
      });
    }
    function stopRecording() {
      return new Promise(function (resolve) {
        mediaRecorder.addEventListener('stop', function () {
          mediaStream.getTracks().forEach(function (t) { t.stop(); });
          resolve(new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' }));
        }, { once: true });
        mediaRecorder.stop();
      });
    }
    micBtn.addEventListener('click', function () {
      unlockAudioCtx();
      if (isBusy && !isRecording) return;
      if (!isRecording) {
        if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) {
          setStatus('เบราว์เซอร์นี้ไม่รองรับการอัดเสียงผ่านไมค์', 'err'); return;
        }
        isRecording = true;
        micBtn.classList.add('recording'); micBtn.textContent = '⏹️';
        inputEl.disabled = true; sendBtn.disabled = true; // เว้น micBtn ไว้ให้กดหยุดได้ (setBusy จะปิดหมดรวม mic)
        setStatus('กำลังฟัง… แตะไมค์อีกครั้งเพื่อหยุด', '');
        startRecording().catch(function (err) {
          isRecording = false;
          micBtn.classList.remove('recording'); micBtn.textContent = '🎤';
          inputEl.disabled = false; sendBtn.disabled = false;
          setStatus('เปิดไมค์ไม่สำเร็จ: ' + (err && err.message ? err.message : 'ตรวจสอบสิทธิ์ไมโครโฟน'), 'err');
        });
      } else {
        isRecording = false;
        micBtn.classList.remove('recording'); micBtn.textContent = '🎤';
        setBusy(true);
        setStatus('⏳ กำลังถอดเสียงเป็นข้อความ…', '');
        stopRecording().then(decodeBlobToPcm).then(transcribe).then(function (text) {
          text = (text || '').trim();
          setBusy(false);
          if (!text) { setStatus('ไม่ได้ยินคำพูด ลองพูดใหม่อีกครั้ง', 'err'); return; }
          setStatus('', '');
          inputEl.value = text;
          sendMessage(true); // true = บังคับพูดคำตอบกลับด้วยเสียงเสมอในโหมดไมค์
        }).catch(function (err) {
          setBusy(false);
          setStatus('ถอดเสียงไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'err');
        });
      }
    });

    newBtn.addEventListener('click', function () {
      messages = buildInitialMessages(); // ดึงเนื้อหาหน้าเว็บใหม่ด้วย เผื่อเปลี่ยนหน้า/เนื้อหาเปลี่ยนไปแล้ว
      logEl.innerHTML = '';
      setStatus('', '');
      inputEl.focus();
      /* ไม่ terminate() worker ทิ้ง — ปล่อย pipeline ที่แคชไว้แล้วอยู่ต่อ กันต้องโหลดโมเดลใหม่ทุกครั้งที่
         กดเริ่มแชทใหม่ (messages array รีเซ็ตพอแล้ว ไม่มี state อื่นค้างอยู่ใน worker) */
    });
  }
})();
