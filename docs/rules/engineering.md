## ห้องเรียนวิศวกรรม (`classroom-engineering.html/.jsx`, `eng-content.js`, `eng-sims.js/css`, `tools/eng-content/`) — 2027-01

- **บทเรียนอยู่ใน R2 ns `eng` ห้าม commit เนื้อหาจริงเข้า repo** (repo เป็น public) · หน้า HTML ไม่มี `course-data` อีกแล้ว · `tests/eng-content-fixture.js` เป็นของแต่ง
- **ทางเข้าของเนื้อหา**: `node tools/eng-content/build.mjs --src <โฟลเดอร์ eng-*.json> --legacy <html เดิม> --out <ไฟล์นอก repo>` → `eng-content.json` ไฟล์เดียว → เจ้าของกด "อัปโหลดบทเรียน" / "อัปเดตบทเรียน" ในหน้า (pages.dev เท่านั้น) · `check-packs.mjs` ตรวจข้อสอบ/ลิงก์ก่อนรวม · `check-sims.mjs` ตรวจสูตรแบบจำลองกับค่าที่รู้คำตอบ (รันใน `eng-classroom.spec.js` ด้วย)
- **อัปโหลด**: ส่งชุดของแต่ละสาขา (gzip) ก่อน ดัชนีเป็นไฟล์สุดท้าย → ค้างกลางทางเว็บยังใช้ชุดเดิมครบ · id ใหม่ทุกครั้ง ไฟล์รุ่นเก่ายังอยู่ใน R2
- **อ่าน** (`window.TanotEng`): `index()` → `pack(id)` / `questions(keys)` · รหัสผิดพลาด `off/none/offline/bad/unsupported` · จำ id ดัชนีใน `tanot:eng:content` (cache) + `sw.js` เก็บ `&eng=1` ใน `tanot-eng-v1` แบบ cache-first → บทที่เคยเปิดใช้ออฟไลน์ได้
- **ลำดับวิชา** มาจาก `branches[].items` (ปี/ขั้น) ตามไฟล์หลักสูตรของเจ้าของ: `listOf(idx, สาขา)` = ภาพรวมสาขา → วิชาตามปี · วิชาใช้ร่วม (`eng-foundation`) มีความคืบหน้าชุดเดียวทุกสาขา · รายการที่ไม่มีบทเรียน (แล็บ/โครงงาน/วิชาเลือก) แสดงในผังแต่กดไม่ได้
- **คีย์เดิมห้ามเปลี่ยน**: `lbe:engineering:completed|srs|notes|exams|xp|written` · คีย์ความคืบหน้า `<หมวด>:<id หัวข้อ>` การ์ด `<หมวด>:<id>:<ลำดับข้อ>` — หมวด `engineering` (ภาพรวม 34 สาขา รวม 13 id เดิม), `elec-maint`, `eng-foundation`, `eng-subject` · ห้ามเปลี่ยน id หัวข้อหรือสลับลำดับข้อสอบ (เพิ่มต่อท้ายเท่านั้น; ข้อเสียให้เป็น `null`) · `written` ไม่ได้ใช้แล้วแต่เก็บไว้ · ใหม่: `lbe:engineering:last` `{b, t, at}` (sync)
- **XP**: ฝึกถูก +100, ทบทวนจำได้ +30, สอบถูก +20 — เรียก `LearnCore.award('eng', n)` ก่อนเขียน `:xp` เสมอ · บท "เรียนครบ" = ทำข้อฝึกครบทุกข้อ (ไม่ต้องถูกหมด)
- **เส้นทางอยู่ใน hash**: `#b=<สาขา>&t=<หัวข้อ>&v=lab|quiz`, `#v=review|exam|notes` · โน้ตเปิดได้แม้โหลดบทเรียนไม่ได้
- **หน้าอื่นที่อ่าน**: `review.js` (หน้าการ์ดวิศวกรรมจาก `TanotEng.questions`) · `index.js` `engTotals()` (ยอดบทของสาขาที่เรียนล่าสุด แคชใน `tanot:home:cache` ช่อง `eng` + `engB`)
- เอกลักษณ์ของหน้า: ผังหลักสูตร 4 คอลัมน์ ชี้/โฟกัสวิชาแล้ววิชาที่ต้องเรียนก่อนสว่างทั้งสาย · มือถือเลือกปีด้วย `.segmented`
- เทสต์: `eng-classroom.spec.js` (พอร์ต 8158 เพราะ `/__reset`), `learn.spec.js`, `home.spec.js`, `EDU_AUDIT_ONLY=engineering` ของ `edu-audit.spec.js`
