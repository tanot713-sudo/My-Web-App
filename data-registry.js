/* ══════════════════════════════════════════════════════════════════
   Tanot data registry (ROADMAP Phase 1) — รายชื่อข้อมูลทั้งเว็บ: อะไรซิงก์ขึ้น D1 / อะไรย้ายจาก github.io / อะไรเป็นแคชทิ้งได้
   โหลดก่อน tanot-data.js ใน <head> ทุกหน้า

   kind:
     'sync'  = ซิงก์ข้ามเครื่อง + ย้าย + สำรอง
     'local' = ค่าเฉพาะเครื่อง (ไม่ซิงก์) แต่ย้าย/สำรองด้วย — เช่นธีม, API key ที่หน้าเว็บบอกว่า "เก็บในเครื่องเท่านั้น"
     'cache' = แคชราคา/ข่าว/สถานะชั่วคราว — ไม่ซิงก์ ไม่ย้าย ไม่สำรอง
   mode (เฉพาะ sync):
     'blob' = ทั้งคีย์เป็นก้อนเดียว (ค่าเริ่มต้น) — แก้ทีหลังชนะ
     'list' = JSON array ของ object ที่มี idField — แยกรายการย่อยเป็นคนละ doc บันทึกพร้อมกันหลายเครื่องไม่ทับกัน
     'map'  = JSON object — แต่ละ property เป็นคนละ doc
   กฎแรกที่ตรงชนะ; คีย์ที่ไม่ตรงกฎใดเลย = 'local' (ย้ายให้ แต่ไม่ซิงก์ — ปลอดภัยไว้ก่อน)
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var LS = [
    // ── ภายในระบบซิงก์เอง / ด่านรหัสผ่าน ──
    { prefix: 'tanot-sync:', kind: 'cache' },
    { key: 'tanot:auth', kind: 'cache' },
    { prefix: 'tanot:migrate:', kind: 'cache' },

    // ── แคช (ดึงใหม่ได้เสมอ) ──
    { prefix: 'tanot:invest:cache:', kind: 'cache' },
    { prefix: 'tanot:invest:newscache:', kind: 'cache' },
    { key: 'tanot:invest:fxcache', kind: 'cache' },
    { key: 'tanot:invest:lottery:cache', kind: 'cache' },
    { key: 'tanot:invest:lottery:latest', kind: 'cache' },
    { key: 'tanot:invest:comm:lastKey', kind: 'cache' },
    { key: 'tanot:invest:news:lastChip', kind: 'cache' },
    { prefix: 'tanot:learn:faces:', kind: 'cache' }, // หน้าการ์ดภาษาที่หน้าภาษาเขียนไว้ให้หน้าทบทวนวันนี้ — สร้างใหม่ได้ทุกครั้งที่เปิดหน้าภาษา

    // ── ค่าเฉพาะเครื่อง ──
    { prefix: 'ome:', kind: 'local' },
    { suffix: ':driveConnected', kind: 'local' },
    { key: 'tanot:aiChat:noBigModel', kind: 'local' },
    { key: 'tanot:asr:engine', kind: 'local' },
    { key: 'tanot:asr:timestamps', kind: 'local' }, // สวิตช์ "แสดงเวลา [hh:mm:ss]" ของผลถอดเสียง (text-to-speech.js)
    { key: 'tanot:asr:lang', kind: 'local' }, // ภาษาของการถอดเสียงที่ผู้ใช้เลือก (thai|english|auto) — ค่าเริ่มต้น thai (text-to-speech.js)
    { key: 'tanot:asr:domain', kind: 'local' }, // ประเภทเนื้อหาของคำศัพท์เฉพาะ (general|law|engineering|invest)
    { key: 'tanot:tts:gpubad', kind: 'cache' }, // เวลาที่ WebGPU ของเสียงพูด (MMS-TTS) ล้มล่าสุดบนเครื่องนี้ (media-core.js) — วินิจฉัยเฉพาะเครื่อง ไม่ซิงก์/ไม่สำรอง/ไม่ย้าย
    { key: 'tanot:tts:lexicon', kind: 'sync' }, // "คำอ่านของฉัน" ของเสียงพูด — blob {v:1, text:"คำ = คำอ่าน\n…"} (เฉพาะแถวที่ผ่านตรวจ vocab) ใช้ร่วมหน้า text-to-speech + วิดเจ็ตแชททุกหน้า · ซิงก์/สำรอง/ย้ายเหมือนข้อมูลอื่น (ฉบับที่แพ้อยู่ใน history ที่ data.html)
    { key: 'tanot:tts:misread', kind: 'sync', mode: 'map' }, // "บันทึกคำอ่านผิด" ของเสียงไทย (tts-misread.js) — 1 คำ = 1 doc {word,type:'skip'|'report',reading,count,first,last,voice,examples≤3} เพดาน 500 คำ · ซิงก์หลายเครื่องได้โดยไม่ทับกัน · ห้ามอยู่ใน problem log
    { key: 'tanot:tts:opts', kind: 'local' }, // ตัวเลือกสร้างไฟล์เสียงของเครื่องนี้ (text-to-speech.js): ข้ามอังกฤษในวงเล็บ · แบ่งไฟล์ตามตอน · ใช้ WebGPU · ลดเสียงแหลม (lowpass: มีเฉพาะเมื่อผู้ใช้ติ๊กเอง) · บันทึกคำอ่านผิดอัตโนมัติ (misread)
    { key: 'tanot:asr:gpubad', kind: 'cache' }, // เวลาที่ WebGPU ล้มล่าสุดบนเครื่องนี้ (media-core.js) — ข้อมูลวินิจฉัยเฉพาะเครื่อง ไม่ซิงก์/ไม่สำรอง/ไม่ย้าย
    { key: 'tanot:asrcloud:neuronUsage', kind: 'local' },
    { key: 'tanot:ocr:bestcleaned', kind: 'cache' }, // ธงว่าล้างแคช tessdata_best ของโหมดแม่นยำเก่าแล้ว (file-reader.js) — เฉพาะเครื่อง ไม่ซิงก์/ไม่สำรอง/ไม่ย้าย
    { key: 'tanot:media:log', kind: 'cache' }, // บันทึกปัญหาเสียง/OCR ของเครื่องนี้ (media-core.js, แสดงที่ data.html) — ข้อมูลวินิจฉัยเฉพาะเครื่อง ไม่ซิงก์/ไม่สำรอง/ไม่ย้าย
    { key: 'tanot:ocrengine', kind: 'local' },
    { key: 'tanot:coding:extra', kind: 'cache' }, // แทร็กเสริมจาก /api/content (R2) ที่จำไว้ให้เปิดออฟไลน์ได้ — โหลดใหม่ได้เสมอ ไม่ซิงก์/ไม่สำรอง
    { key: 'tanot:coding:tries', kind: 'local' }, // นับรันไม่ผ่าน/เปิดเฉลยต่อข้อ {'<แทร็ก>::<ข้อ>': {f, s}} — ตัดสินปุ่มดูเฉลยกับ XP ครึ่งเดียว (ต่อเครื่อง)
    { key: 'tanot:coding:cards', kind: 'sync', mode: 'list', idField: 'id' }, // การ์ดทบทวนข้อที่เคยทำไม่ผ่านของหน้า coding (review.html)
    { key: 'tanot:coding:ui', kind: 'local' }, // ข้อที่เปิดล่าสุดของหน้า coding {v:1, track, item} — เปิดหน้าใหม่กลับมาที่เดิม (ต่อเครื่อง)
    { key: 'tanot:ocr:paddle', kind: 'local' }, // ตัวเลือก "อ่านแบบใหม่ (ทดลอง)" = PaddleOCR ในเบราว์เซอร์ ('1'|'0') ของ extract-text / doc-check-file
    { key: 'tanot:ocr:gpubad', kind: 'cache' }, // เวลาที่ WebGPU ของอ่านแบบใหม่ (PaddleOCR) ล้มล่าสุดบนเครื่องนี้ (file-reader.js) — ไม่ซิงก์/ไม่สำรอง/ไม่ย้าย
    { key: 'tanot:market:live-config:v1', kind: 'local' }, // มี API key ที่ UI บอกว่าเก็บในเครื่องเท่านั้น — ห้ามส่งขึ้นเซิร์ฟเวอร์
    { key: 'tanot:barprep:ttsvoice', kind: 'local' },
    { key: 'tanot:barprep:ttsvoiceen', kind: 'local' }, // เสียงอังกฤษของหน้าเรียนกฎหมาย — เสียงต่างกันทุกเครื่อง จึงไม่ซิงก์
    { key: 'tanot:dashboardDensity', kind: 'local' },
    { key: 'tanot:tableSizes:v2', kind: 'local' },
    { key: 'tanot:elec:inputs', kind: 'local' }, // ค่าที่กรอกในเครื่องคำนวณไฟฟ้า — กระดาษทดของเครื่องนี้ ไม่ต้องซิงก์
    { key: 'tanot:tax:ui', kind: 'local' }, // ปี/แท็บที่เปิดค้างในหน้าภาษี
    // ── หน้าแรก/หน้าหมวด (รอบ 3): nav:last = วันที่เปิดแต่ละหน้าล่าสุดของเครื่องนี้ (shell.js เขียน — ใช้กับ "เรียนต่อ" และ "ใช้ล่าสุด") · home:layout = จัดหน้าแรกของเครื่องนี้ ·
    //    home:cache = ยอดรวมบท/วลีที่ดึงจากหน้าของวิชา (ดึงใหม่ได้เสมอ) ──
    { key: 'tanot:nav:last', kind: 'cache' }, // kind cache (ไม่ใช่ local) เพราะเป็นสถานะการใช้ของเครื่องนี้ที่สร้างใหม่เองเมื่อเปิดหน้า — local จะถูกสำรอง/ย้ายข้ามเว็บ (migrate.html) แล้วนับเป็น "ค่าชนกัน"
    { key: 'tanot:nav:tabs', kind: 'sync' }, // shell.js: 4 ปุ่มของแถบเมนูล่าง = [key ของ MENU × 4] ทั้งก้อน
    { key: 'tanot:home:layout', kind: 'local' },
    { key: 'tanot:home:cache', kind: 'cache' },
    { prefix: 'tanot:push:', kind: 'cache' }, // tanot-push.js: ชุดการแจ้งเตือนที่เครื่องนี้ส่งขึ้น D1 ล่าสุด (hash) — สร้างใหม่ได้เสมอ ข้อมูลจริงอยู่ในตาราง reminders

    // ── บันทึกงานบำรุงรักษา (maintenance.html) — ต้องอยู่เหนือกฎ 'tanot:' ทั้งก้อนด้านล่าง ──
    { key: 'tanot:mnt:device', kind: 'cache' }, // รหัสเครื่องสำหรับ id ใบตรวจ/event — ห้ามย้าย/สำรอง ไม่งั้นกู้ backup ลงอีกเครื่องแล้วรหัสชนกัน
    { key: 'tanot:mnt:ui', kind: 'local' },
    { key: 'tanot:mnt:draft', kind: 'local' },
    { key: 'tanot:mnt:sites', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:mnt:assets', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:mnt:plans', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:mnt:settings', kind: 'sync' },

    // ── สุขภาพ (health.html) — 1 การบันทึก = 1 แถว · intake id = ยา|วัน|เวลา (กดกินพร้อมกัน 2 เครื่อง = แถวเดียวกัน) ──
    // ── เปรียบเทียบข้อมูล (compare.html) — เฉพาะงานให้คะแนนใบเสนอราคา (1 งาน = 1 แถว) · ไฟล์ที่เทียบในแท็บตาราง/เอกสารไม่เก็บ ──
    { key: 'tanot:est:min', kind: 'sync' }, // ประเมินราคา: กำไรขั้นต่ำ (%)
    { key: 'tanot:compare:quotes', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:compare:ui', kind: 'local' },
    // ── งาน PowerPoint (slides.html) — 1 ชุดสไลด์ = 1 แถว (โครงเรื่อง+ธีม+ref รูปใน R2 ไม่มีไบนารี) · ui = ชุดที่เปิด/มุมมองต่อเครื่อง
    { key: 'tanot:slides:decks', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:slides:ui', kind: 'local' },
    // ── สร้างภาพ (image-gen.html) — ข้อมูลกำกับภาพ 1 ภาพ = 1 แถว (ตัวภาพอยู่ใน R2 ผ่าน /api/files?ns=images) · ui = ตัวกรอง/ค่าที่เลือกต่อเครื่อง
    { key: 'tanot:images:items', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:images:ui', kind: 'local' },
    // ── ภาพพื้นหลังที่ผู้ใช้ตั้งเอง (bg-custom.js) — กลุ่มภาพ → {id ไฟล์ใน R2 ns images, b สว่าง?, ts} · ไม่เก็บ Blob · ภาพที่โหลดแล้วอยู่ใน Cache Storage 'ome-bgc-v1' ต่อเครื่อง
    { key: 'tanot:bg:custom', kind: 'sync', mode: 'map' },

    // ── รูปประกอบบทเรียนกฎหมาย (classroom-law) — map '<วิชา>|<key>' → {id,name,mime} (ref ไฟล์ R2 ไม่เก็บ Blob)
    { key: 'tanot:law:figures', kind: 'sync', mode: 'map' },
    // ── ห้องเรียนกฎหมายแบบใหม่ (law-calc.js, docs/law-classroom-design.md 5.5) — ข้อมูลที่ซิงก์มาผ่าน LawCalc.clean* ทุกครั้ง
    { key: 'tanot:law:stars', kind: 'sync', mode: 'map' },                     // '<code>:<มาตรา>' → {at}
    { key: 'tanot:law:cards', kind: 'sync', mode: 'list', idField: 'id' },     // การ์ดมาตรา/ฎีกา + ฟิลด์ FSRS
    { key: 'tanot:law:deka', kind: 'sync', mode: 'list', idField: 'id' },      // ฎีกาที่เพิ่มเอง (ข้อความเต็ม)
    { key: 'tanot:law:track', kind: 'sync' },                                  // {v, exam, newPerDay}
    { key: 'tanot:law:writedraft', kind: 'sync', mode: 'map' },                // ร่างสอบเขียน '<วิชา>|<โจทย์>|<ข้อ>' → ข้อความ
    { key: 'tanot:law:mock', kind: 'sync', mode: 'list', idField: 'id' },      // ข้อสอบจับเวลาแต่ละครั้ง (เวลา + สถานะ) — law-exam-calc.js
    { key: 'tanot:law:mockans', kind: 'sync', mode: 'map' },                   // คำตอบข้อสอบจับเวลา '<id ครั้ง>|<คีย์โจทย์>' → ข้อความ
    { key: 'tanot:law:aifb', kind: 'sync', mode: 'map' },                      // ความเห็น AI ล่าสุดต่อคำตอบ — law-feedback-calc.js
    { key: 'tanot:law:airates', kind: 'sync', mode: 'list', idField: 'id' },   // ผู้ใช้ประเมินความเห็น AI: ใช้ได้/ผิด
    { key: 'tanot:law:marks', kind: 'sync', mode: 'list', idField: 'id' },     // ไฮไลต์/คั่นหน้าของโหมดอ่าน (ชั้นแยก ไม่แก้ต้นฉบับ)
    { key: 'tanot:law:pos', kind: 'sync', mode: 'map' },                       // ตำแหน่งอ่านค้างต่อวิชา sid → {part, frac, label, at}
    { key: 'tanot:law:ink', kind: 'sync', mode: 'list', idField: 'id' },        // ลายมือปากกาในโหมดอ่าน (ยึดกับย่อหน้า หน่วย em)
    { key: 'tanot:law:fix', kind: 'sync', mode: 'list', idField: 'id' },        // คำที่แก้ในบทเรียน (ชั้นแยก แทนคำตอนแสดง ไม่แก้ต้นฉบับใน R2)
    { key: 'tanot:law:ui', kind: 'local' },
    { key: 'tanot:law:imp', kind: 'cache' },                                   // มาตราสำคัญตามขอบเขตสอบ sid → {'<code>:<มาตรา>': 1|2} (สร้างใหม่จากเนื้อหาวิชาทุกครั้งที่โหลด)
    { key: 'tanot:law:content', kind: 'cache' },                              // {v, id, at} — id ดัชนีเนื้อหาส่วนตัวใน R2 ns law ล่าสุด (แถว 9h; ใช้ตอนออฟไลน์)
    { key: 'tanot:health:vitals', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:health:checkups', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:health:meds', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:health:intake', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:health:workouts', kind: 'sync', mode: 'list', idField: 'id' }, // หน้ากีฬา (sports-log.js) เขียน
    { key: 'tanot:health:ranges', kind: 'sync', mode: 'map' },
    { key: 'tanot:health:settings', kind: 'sync' },

    // ── ทำอาหาร stage 2 (cooking-plan.js) — สูตร 1 แถว · แผน 1 สัปดาห์ 1 แถว · รายการซื้อของ 1 รายการ 1 แถว + แถวติ๊ก/ราคาแยกรายเครื่อง ──
    // (ไม่ยุ่งกับ tanot:cooking:xp|streak|badges|progress|notes ของบทเรียนเดิม)
    { key: 'tanot:cooking:recipes', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:cooking:plans', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:cooking:shopping', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:cooking:log', kind: 'sync', mode: 'list', idField: 'id' },     // ทำจริง 1 ครั้ง / เรียนเครื่องครัว 1 ชิ้น = 1 แถว (cook-home.js)
    // ── คลังใบเสร็จ (receipts.html) — 1 ใบเสร็จ = 1 แถว · taxsummary = ยอดป้ายลดหย่อนต่อปีที่หน้าภาษีอ่าน (เขียนใหม่จากรายการได้เสมอ) ──
    { key: 'tanot:receipts:items', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:receipts:taxsummary', kind: 'sync' },

    // ── บันทึกรถ (car.html) — 1 คัน = 1 แถว · 1 ครั้งเข้าศูนย์/ซ่อม = 1 แถว (ผูกรถด้วย vehicleId) ──
    { key: 'tanot:car:vehicles', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:car:services', kind: 'sync', mode: 'list', idField: 'id' },

    // ── หนังสือ (books.html) — 1 เล่ม/1 บันทึกการอ่าน/1 ไฮไลต์/1 การ์ดทบทวน = 1 แถว · ui = local ──
    { key: 'tanot:books:items', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:books:logs', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:books:notes', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:books:cards', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:books:settings', kind: 'sync' },
    { key: 'tanot:books:ui', kind: 'local' },
    // ── โน้ตจากเสียงบรรยาย (lecture.html / text-to-speech) — 1 บทเรียน/1 การ์ด = 1 แถว ──
    { key: 'tanot:lecture:notes', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'tanot:lecture:cards', kind: 'sync', mode: 'list', idField: 'id' },

    // IndexedDB tanot-sem (เวกเตอร์ค้นตามความหมาย, sem-index.js) ไม่ลงทะเบียนตั้งใจ: แคชที่สร้างใหม่ได้ ไม่ซิงก์/ไม่เข้าสำรอง
    // ── การแจ้งเตือนที่ผู้ใช้ตั้งเองจากค้นหาด่วน (palette) — 1 เรื่อง = 1 แถว ส่งขึ้น reminders scope 'custom' ──
    { key: 'tanot:reminders:custom', kind: 'sync', mode: 'list', idField: 'id' },
    // ── นัดหมาย (appointments.html / appt-calc.js) — 1 นัด = 1 แถว ส่งขึ้น reminders scope 'appts' ──
    { key: 'tanot:appts:items', kind: 'sync', mode: 'list', idField: 'id' },

    // ── รายการที่เพิ่มได้จากหลายเครื่อง (แยกรายการย่อย) ──
    { key: 'tanot:insurance:policies', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'budget:records', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'budget:categories', kind: 'sync', mode: 'list', idField: 'id' },
    { key: 'budget:budgets', kind: 'sync', mode: 'map' },
    { key: 'tanot:invest:thstock', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:thjournal', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:globalstock', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:globaljournal', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:btc', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:btcjournal', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:otherjournal', kind: 'sync', mode: 'list', idField: 'ts' }, // ขายทอง/กองทุน
    { key: 'tanot:invest:gold', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:thaifund', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:spfund', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:govbond', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:gsblottery', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:baaclottery', kind: 'sync', mode: 'list', idField: 'ts' },
    { key: 'tanot:invest:bizplan', kind: 'sync', mode: 'list', idField: 'ts' },
    // ── ยุบรวมหน้าลงทุน (docs/invest-consolidation-design.md 3.2): ui = แท็บ/ช่วงกราฟล่าสุดต่อเครื่อง · nav = NAV ล่าสุดที่ผู้ใช้กรอกต่อกองทุน (1 กองทุน = 1 doc)
    //    · networth = snapshot มูลค่าสินทรัพย์วันละแถว (id = วันที่เวลาไทย — 2 เครื่องเขียนวันเดียวกัน = แถวเดียว) ──
    { key: 'tanot:invest:ui', kind: 'local' },
    { key: 'tanot:invest:nav', kind: 'sync', mode: 'map' },
    { key: 'tanot:invest:networth', kind: 'sync', mode: 'list', idField: 'd' },
    { key: 'lang-practice:srs', kind: 'sync', mode: 'map' },
    { key: 'lang-practice:progress', kind: 'sync', mode: 'map' },
    { key: 'lang-practice:notes', kind: 'sync', mode: 'map' },
    { key: 'lang-practice:wrong', kind: 'sync', mode: 'map' },
    // ภาษา E2: สมุดคำที่สะกดผิด — 1 คำ = 1 doc (`<langId>::<คำ>`) · LangCalc.spell เป็นเจ้าของรูปแบบ/ตัวล้าง
    { key: 'lang-practice:spell', kind: 'sync', mode: 'map' },
    // ภาษา L1 (docs/languages-design.md): หน้าการ์ดของการ์ด ::w::/::s:: (1 การ์ด = 1 doc) · คำแปลไทยจาก AI สร้างใหม่ได้ = cache
    { key: 'lang-practice:faces', kind: 'sync', mode: 'map' },
    { key: 'tanot:lang:th', kind: 'cache' },
    // ภาษา L9: ภาพประกอบคำศัพท์ — 1 concept = 1 doc {id (ไฟล์ R2 ns images), status pending|ok|no} · LangCalc.pics เป็นเจ้าของรูปแบบ/ตัวล้าง
    { key: 'tanot:lang:pics', kind: 'sync', mode: 'map' },
    // ภาษา L3: ร่างข้อความที่วางในแผง "อ่านจากข้อความ" (≤ 20,000 ตัวอักษร) — ข้อความส่วนตัว อยู่ในเครื่องเท่านั้น ไม่ซิงก์/ไม่สำรอง
    { key: 'lang-practice:reader', kind: 'local' },
    // ภาษา L7: ระดับโดยประมาณ + แผนรายวัน — 1 ภาษา = 1 doc · LangCalc.level เป็นเจ้าของรูปแบบ/ตัวล้าง
    { key: 'lang-practice:level', kind: 'sync', mode: 'map' },
    { key: 'lang-practice:plan', kind: 'sync', mode: 'map' },
    // ภาษา "เรียนต่อ": จุดที่ฝึกล่าสุด — 1 ภาษา = 1 doc · LangCalc.resume เป็นเจ้าของรูปแบบ/ตัวล้าง
    { key: 'lang-practice:last', kind: 'sync', mode: 'map' },
    { key: 'lang-practice:ttsvoice', kind: 'local' }, // L6 lang-tts.js: เสียงโมเดลที่เลือกต่อภาษา — เสียงที่เครื่องมีต่างกันทุกเครื่อง จึงไม่ซิงก์
    { key: 'tanot:eng:content', kind: 'cache' }, // {v, id, at} — id ดัชนีบทเรียนวิศวกรรมใน R2 ns eng ล่าสุด (eng-content.js; ใช้ตอนออฟไลน์)
    { key: 'lbe:engineering:last', kind: 'sync' }, // {b: สาขา, t: หัวข้อ, at} บทที่เปิดล่าสุดของห้องเรียนวิศวกรรม — เรียนต่อข้ามเครื่อง
    { key: 'lbe:engineering:lab', kind: 'sync', mode: 'map' }, // ผลทดลองที่บันทึก: 1 แบบจำลอง = 1 doc [ค่าที่ปรับ + m: ค่าที่วัดได้] ≤ 30 แถว · eng-sims.js cleanRows เป็นตัวล้าง
    { key: 'lbe:engineering:work', kind: 'sync', mode: 'map' }, // งานที่ลงมือทำต่อบท: {'<หมวด>:<หัวข้อ>': {c: คำนวณถูก, g: ปรับค่าได้, f: หาของเสียถูก}} นับครั้ง — ครบเกณฑ์ = เรียนครบ
    { key: 'lbe:engineering:homelab', kind: 'sync', mode: 'map' }, // ผลทดลองที่บ้านที่กรอกเอง: 1 การทดลอง = 1 doc {p: ค่าคงที่, r: [[x, y…]]} ≤ 40 แถว · eng-bench.js cleanHome เป็นตัวล้าง
    { prefix: 'lbe:', suffixes: [':srs', ':notes', ':written', ':completed', ':mastery', ':resume'], kind: 'sync', mode: 'map' },
    { prefix: 'lbe:', suffix: ':exams', kind: 'sync', mode: 'list', idField: 'date' },
    { key: 'legal:drafts', kind: 'sync', mode: 'map' },
    { key: 'legal:checked', kind: 'sync', mode: 'map' },
    { key: 'tanot:tax:years', kind: 'sync', mode: 'map' }, // หน้าภาษี: แต่ละปีภาษีเป็นคนละ doc
    { key: 'tanot:learn:xp', kind: 'sync', mode: 'list', idField: 'id' },     // learn-core.js: 1 แถวต่อ (วัน, เครื่อง, ที่มา)
    { key: 'tanot:learn:legacy', kind: 'sync', mode: 'list', idField: 'id' }, // learn-core.js: ยอดเดิมของแต่ละหน้า เครื่องละแถว
    { key: 'tanot:learn:settings', kind: 'sync' },                             // learn-core.js: เป้ารายวัน + วันพัก

    // ── เกม Himavanta (rpg-save.js) — เซฟตัวละครซิงก์ทั้งก้อน · ค่าตั้งเครื่อง/สำเนาสำรองอยู่เฉพาะเครื่อง ──
    { key: 'tanot:sports:best', kind: 'sync', mode: 'map' },                   // '<กีฬา>' → { n, w, line, lv, d } ผลเกมกีฬา (sports.js)
    { key: 'tanot:sports:mute', kind: 'local' },
    { key: 'tanot:sports:who', kind: 'local' },                                // 'm' | 'f' นักกีฬาในคลิป/เกม
    { key: 'tanot:rpg:save', kind: 'sync', mode: 'blob' },
    { key: 'tanot:rpg:settings', kind: 'local' },
    { key: 'tanot:rpg:backup', kind: 'local' },
    { key: 'tanot:codespace:save', kind: 'sync', mode: 'map' }, // เกมเขียนโค้ด codespace.html: {ด่าน: {stars: บิต 1 ผ่าน/2 แร่ครบ/4 โค้ดสั้น, at}} ด่านละ doc
    { key: 'tanot:codespace:mute', kind: 'local' }, // ปิดเสียงเกม codespace.html (ต่อเครื่อง)
    { key: 'tanot:codespace:works', kind: 'sync', mode: 'map' }, // ผลงานของฉัน codespace-make.html: {examdays: {step, code[], name, date, at}, 'examdays:data': {store, at}, flashcards: {step, code[]}, 'flashcards:data': {store: {cards}}}
    { key: 'tanot:codespace:workdrafts', kind: 'local' }, // โค้ดที่พิมพ์ค้างในขั้นสร้างของใช้ {examdays: {<ขั้น>: โค้ด}} (ต่อเครื่อง)
    { key: 'tanot:codespace:track', kind: 'local' }, // สายอาชีพที่เลือกในรายชื่อภาษา (front/back/ops/data/ai, ต่อเครื่อง)
    { key: 'tanot:codespace:drafts', kind: 'local' }, // โค้ดที่พิมพ์ค้างไว้ต่อด่าน (ต่อเครื่อง)

    { key: 'tanot:music:play', kind: 'sync', mode: 'map' }, // เกมดนตรี: {'<ด่าน s01… เปียโน / d01… กลอง / r01… ระนาด / t01… จังหวะไทย / c01… กีตาร์ / u01… อูคูเลเล่ / h01… เปียโนสองมือ / m01… มาริมบา / p01… โปงลาง / j01… จะเข้ / b01… เบส / v01… ไวโอลิน / x01… ซอด้วง / f01… ขลุ่ย / n01… แคน>': {good,total,pass,at}, quick: {n,day,at}, ear: {n,day,at}} ผลดีสุดต่อด่าน
    { key: 'tanot:music:notes', kind: 'sync', mode: 'map' }, // {'<โน้ต>': {hit, miss, at}} ความแม่นรายโน้ต ใช้เลือกวอร์มอัป/โน้ตด่วน
    { key: 'tanot:music:takes', kind: 'sync', mode: 'list', idField: 'id' }, // ที่อัดไว้ [{id, kind, at, len, ev: [[ms, เสียง]]}] เก็บเป็นการกด ไม่ใช่ไฟล์เสียง
    { key: 'tanot:music:songs', kind: 'sync', mode: 'list', idField: 'id' }, // เพลงที่แต่งเอง [{id, name, kind, bpm, at, notes: [[เสียง, ความยาว]]}]
    { key: 'tanot:music:view', kind: 'local' }, // ฉาก ชื่อโน้ต เครื่องที่เลือก ความเร็วเมโทรนอม ค่าชดเชยเสียงช้า และเคยต่อคีย์บอร์ด MIDI ของเครื่องนี้
    { key: 'tanot:typing:keys', kind: 'sync', mode: 'map' }, // เมืองแป้นพิมพ์: {ตัวอักษร: {hit, miss, at}} ความแม่นรายแป้น ตัวละ doc
    { key: 'tanot:typing:town', kind: 'sync', mode: 'map' }, // {'earn:<เครื่อง>': เหรียญที่ได้, 'own:<ของแต่ง>': {price, at}}
    { key: 'tanot:typing:view', kind: 'local' }, // ภาษาที่ฝึก/สายที่ค้าง/ปิดเสียง/ซ่อนแป้น (ต่อเครื่อง)

    { key: 'tanot:report:firm', kind: 'sync' }, // หัวกระดาษฉบับลูกค้าของรายงานกฎหมาย {nm ชื่อสำนักงาน, ad ที่อยู่และเบอร์, logo data:image} (report-dashboard.client.js) — ใช้ร่วมทุกรายงาน

    // ── ข้อมูลผู้ใช้อื่นๆ ทั้งก้อน ──
    { prefix: 'tanot:', kind: 'sync' },
    { prefix: 'tanot.', kind: 'sync' },
    { prefix: 'budget:', kind: 'sync' },
    { prefix: 'lang-practice:', kind: 'sync' },
    { prefix: 'lbe:', kind: 'sync' },
    { prefix: 'legal:', kind: 'sync' }
  ];

  /* IndexedDB ของหน้าเดิม — schema ต้องตรงกับโค้ดของหน้านั้น (ใช้สร้างฐานข้อมูลตอนรับข้อมูลจากเครื่องอื่น
     บนเครื่องที่ยังไม่เคยเปิดหน้านั้น) ทุก store ต้องมี keyPath */
  // ไม่อยู่ในรายการโดยตั้งใจ: 'tanot-audio' (ไฟล์เสียงที่อัด, rec-page.js) — ไฟล์สำรองแปลง Blob เป็น base64 ทั้งก้อน เสียงหลายชั่วโมงจะทำให้สำรองรายวันล้ม
  var IDB = [
    { db: 'tanot-barprep', version: 1, stores: { notes: { keyPath: 'id' } }, sync: ['notes'] },
    // reports ใช้ id แบบ autoIncrement — แต่ละเครื่องนับ 1,2,3… เอง รายงานคนละฉบับจากคนละเครื่องได้ id ซ้ำแล้วทับกัน → ย้าย/สำรองเท่านั้น
    // (ซิงก์ได้เมื่อหน้าเปลี่ยนไปใช้ id ที่ไม่ซ้ำข้ามเครื่อง) ห้ามใส่ store แบบ autoIncrement ใน sync
    { db: 'tanot-report-dashboard', version: 2,
      stores: { current: { keyPath: 'id' }, reports: { keyPath: 'id', autoIncrement: true } }, sync: [] },
    { db: 'tanot-sim3d', version: 1, stores: { models: { keyPath: 'id', autoIncrement: true } }, sync: [] }, // ไฟล์ 3D ไบนารี — ย้าย/สำรองเท่านั้น
    // บันทึกงานบำรุงรักษา: ใบสั่งงาน = header ที่ไม่แก้ (wo) + event ต่อท้าย (woev) — ดู docs/maintenance-design.md หัวข้อ 3.2
    // ไฟล์ล่าสุดของโปรแกรมเต็มตระกูล *Craft (craft-app.js, cad-pro.html) — ไบต์ของไฟล์ + ภาพย่อ ย้าย/สำรองเท่านั้น ไม่ซิงก์
    // (+ แถวเดียว id 'xfer|handoff' ของ craft-xfer.js = แบบที่กำลังส่งข้ามหน้า cad ↔ cad-pro อ่านแล้วลบ ≤ 10 นาที)
    { db: 'tanot-craft-recent', version: 1, stores: { files: { keyPath: 'id' } }, sync: [] },
    // คำตอบกฎหมายที่เขียนด้วยปากกา 1 แถวต่อหน้ากระดาษ (law-calc.js packStroke)
    { db: 'tanot-law-ink', version: 1, stores: { pages: { keyPath: 'id' } }, sync: ['pages'] },
    { db: 'tanot-mnt', version: 1, stores: { wo: { keyPath: 'id' }, woev: { keyPath: 'id' } }, sync: ['wo', 'woev'] },
    // งานประเมินราคา (est-view.js): jobs = ผลสรุป + สถานะงาน ซิงก์ทุกเครื่อง · files = ไฟล์ต้นฉบับ (ไบต์) อยู่เครื่องที่ประเมินเท่านั้น
    { db: 'tanot-est', version: 1, stores: { jobs: { keyPath: 'id' }, files: { keyPath: 'id' } }, sync: ['jobs'] }
  ];
  // ผลตรวจบำรุงรักษา: 1 ฐานข้อมูลต่อปีของรอบ — ซิงก์เฉพาะปีปัจจุบัน ±1 เพราะ tanot-data อ่านทั้ง store ทุกครั้งที่โหลดหน้า
  // ปีที่เก่ากว่านั้นเป็นย้าย/สำรองเท่านั้น (ทั้ง 2 เครื่องมีครบแล้วตอนที่ยังเป็นปีปัจจุบัน) และหน้าเว็บล็อกให้แก้ไม่ได้
  var MNT_Y = new Date().getFullYear();
  for (var y = 2026; y <= MNT_Y + 1; y++) {
    IDB.push({ db: 'tanot-mnt-' + y, version: 1, stores: { insp: { keyPath: 'id' } }, sync: y >= MNT_Y - 1 ? ['insp'] : [] });
  }

  function ruleMatches(r, k) {
    if (r.key) return k === r.key;
    if (r.prefix && k.indexOf(r.prefix) !== 0) return false;
    if (r.suffix && k.slice(-r.suffix.length) !== r.suffix) return false;
    if (r.suffixes && !r.suffixes.some(function (s) { return k.slice(-s.length) === s; })) return false;
    return !!(r.prefix || r.suffix);
  }

  var memo = Object.create(null);
  function classify(k) {
    if (memo[k]) return memo[k];
    var out = { kind: 'local', mode: null };
    for (var i = 0; i < LS.length; i++) {
      if (ruleMatches(LS[i], k)) {
        out = { kind: LS[i].kind, mode: LS[i].kind === 'sync' ? (LS[i].mode || 'blob') : null, idField: LS[i].idField || null };
        break;
      }
    }
    memo[k] = out;
    return out;
  }

  function idbSpec(db) { for (var i = 0; i < IDB.length; i++) if (IDB[i].db === db) return IDB[i]; return null; }
  function idbSynced(db, store) {
    var s = idbSpec(db);
    return !!(s && s.sync.indexOf(store) !== -1 && s.stores[store] && !s.stores[store].autoIncrement);
  }

  window.TanotRegistry = { version: 1, ls: LS, idb: IDB, classify: classify, idbSpec: idbSpec, idbSynced: idbSynced };
})();
