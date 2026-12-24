# หน้ากีฬา (`sports.html`) — คลิป 3 มิติ + เกมตามกติกาจริง

เจ้าของสั่ง 2026-12-23: ธีมกีฬา · เปลี่ยนคำอธิบายยาวเป็นวิดีโอสั้น · เล่นเป็นเกมเพื่อเข้าใจกติกา
"วิดีโอ" ในหน้านี้คือฉาก 3 มิติที่วาดสดด้วย three.js ไม่ใช่ไฟล์วิดีโอ/ภาพถ่ายจริง (ไม่มีไฟล์ให้โหลด หยุด/เลื่อน/ช้าลงได้ คำบรรยายสองภาษา)

## ไฟล์
| ไฟล์ | หน้าที่ |
|---|---|
| `sports.html` / `sports.js` | หน้า + เส้นทาง (`#football`, `#football/3`, `#football/play`) + ความคืบหน้า |
| `sports-data.js` | เนื้อหาบทเรียนฉบับเต็ม `TRACKS` 21 กีฬา 125 บท (อยู่ใน "อ่านฉบับเต็ม") |
| `sport-rules.js` | กติกา/คะแนน/ขนาดสนาม UMD ไม่แตะ DOM — เกมห้ามเขียนกติกาเอง |
| `sport-3d.js` | สนาม คน (ท่า `POSES`/`MOVES`) ลูก ป้าย และ `Stage` (WebGL ตัวเดียวใช้ทั้งคลิปและเกม) |
| `sport-human.js` + `assets/sports/human.bin` + `human-{m,f}.webp` | ร่างคน: ตาข่าย MakeHuman (CC0) ชาย/หญิง หุ้มกระดูก 16 ชิ้น + 8 ชิ้นครึ่งทางที่ไหล่/ศอก/สะโพก/เข่า · หน้า ผม ผิวจากรูปของเจ้าของ (alpha 1 = ผิว ย้อม `cA`, .78 = ผม ย้อม `cB`) · ชุด = เปลือกอีกชั้นที่พองจากร่างตาม `BODY.wear` ตัดขอบระดับพิกเซลด้วย `cut` · หมวก/เฮดการ์ด/ผ้าคาด = `hat()` หุ้มจากทรงหัวจริง · คนเล็กบนจอใช้ตาข่ายหยาบ (`userData.lod`) |
| `tools/sports/human.py` | สร้างสามไฟล์ข้างบน: `python3 tools/sports/human.py <clone makehumancommunity/makehuman>/makehuman/data <โฟลเดอร์รูป>` (รัน `body.py` ก่อน) |
| `sport-body.js` (สร้างอัตโนมัติ) | หน้าตัดของชุดที่วัดจากรูป |
| `tools/sports/body.py` | ชุดกีฬา (อาร์กิวเมนต์ที่สอง = ทำเฉพาะบางชุด) รันใหม่แล้วรัน `thumbs.mjs` ต่อ: วางรูปชื่อ `boxing football basketball badminton table-tennis tennis taekwondo judo bjj muay-thai` (หญิง) และชื่อเดียวกันต่อท้าย `-m` (ชาย) + `fs`/`ms` (ตัวเปล่าหญิง/ชายไว้ทำขอบตัว) `.jpg` ในโฟลเดอร์เดียวกัน (ทุกใบ 3 มุม ขนาด/ตำแหน่งเท่า `ft`) → `assets/sports/wear-*.webp` + `BODY.wear` |
| `sport-clip.js` + `sport-clips-ball.js` + `sport-clips-fight.js` | บทของคลิป 75 ตัวแรก ทุกอย่างเป็นฟังก์ชันของเวลา · `GRIPS` = ท่าคู่ของยูโด/BJJ ใช้ร่วมกับเกม |
| `sport-3d-more.js` + `sport-clips-more.js` + `sport-play-more.js` | 10 กีฬาที่เพิ่ม 2026-12-24 (ว่ายน้ำ กรีฑา จักรยาน กอล์ฟ ยิงปืน ยกน้ำหนัก มวยปล้ำ ยิมนาสติก ลีลาศ เบสบอล): สนาม+ท่า+อุปกรณ์ · คลิป 50 ตัว (`MORE`) · เกม 10 เกม (`GAMES`) · ของที่เคลื่อนที่ไกลใช้ `clip.track` (กล้องเกาะคน) + `clip.tag` (ป้ายตามหัว) ห้ามใช้ `cam` ที่มี `d` ไล่ตามคนวิ่ง เพราะกล้องผ่อนหัวท้ายแต่คนวิ่งคงที่ คนจะหลุดจอ · `clip.zone` รับ `[x0, z0, x1, z1]` |
| `sport-view.js` | จอคลิป จอเกม เสียงสังเคราะห์ (ไม่มีไฟล์เสียง) |
| `sport-play.js` (+ `-rally`, `-fight`) | เกม: จุดโทษ, บาส 1–1, เทนนิส/แบด/ปิงปอง, วอลเลย์ 6–6, มวย/มวยไทย/เทควันโด, ยูโด, BJJ |
| `tools/sports/thumbs.mjs` | เรนเดอร์ภาพปก `assets/sports/<id>.webp` จากโมเดลเดียวกัน |

หน่วยเป็นเมตร แกน z = ความยาวสนาม yaw 0 หันไป +z · เพิ่มไฟล์ใหม่ต้องลง `PRECACHE` ใน `sw.js`

## กฎ
- ลำดับ/จำนวนบทใน `TRACKS` ห้ามเปลี่ยน: คีย์ความคืบหน้าคือ `'<id>-basics::<ลำดับ>'` · จำนวนคลิปต้องเท่าจำนวนบท (เทสต์ตรวจ)
- คลิปเล่นจบ = ผ่านบท (`passItem`, XP ครั้งเดียว) · ไม่มีการล็อกลำดับ
- แถบเลเวล/XP/เหรียญ **เจ้าของสั่งซ่อน (2026-11-19)** ห้ามแสดง แต่ยังเขียน `tanot:sports:xp|streak|badges` ต่อ
- `tanot:sports:best` (sync map) = `{กีฬา: {n, w, line, lv, d}}` · XP เกมวันละครั้งต่อกีฬา · `tanot:sports:mute` (local) · `tanot:sports:who` (local) = `m`/`f` นักกีฬาที่เลือก ไม่มีค่า = ตาม `WHO` ใน `sport-3d.js`
- ป้ายในเกมแสดงเฉพาะคำตัดสินและสิ่งที่รอให้ทำ (2 ครั้งแรกของแต่ละอย่าง) — ห้ามเพิ่มหน้าวิธีเล่น
- สีหน้าอยู่ใน `body.game.sport` ของ `game-theme.css` มีชุดสว่างด้วย · `--pl-*` = ของที่ทับบนสนาม มืดเสมอ · กฎ `.btn` ของหน้านี้ก็อยู่ไฟล์นั้น (theme-guards ห้ามในหน้า)
- เครื่องที่ไม่มี WebGL: เปิดข้อความฉบับเต็มแทน มีปุ่ม "เข้าใจแล้ว" ผ่านบทได้ ซ่อนปุ่มเกม
- ตัวละครมาจากรูปที่เจ้าของ gen ด้วย AI (ส่งมา 2026-12-24, ชาย 3 ใบ หญิง 3 ใบ) รูปต้นฉบับไม่อยู่ใน repo · ห้ามใช้รูปคนจริง (repo เป็น public)
- นักกีฬาชายและหญิงใส่ชุดจากรูปทุกกีฬา (`kitOf` → `w(ชุด, main, base)`; วอลเลย์บอลใช้ชุดปิงปอง; โนกีไม่มีรูปจึงใช้ตัวเดิม) · ชุดโหลดทีละกีฬาผ่าน `View.ready(กีฬา, เพศ)` ต้องเรียกก่อน `load`/`start` · รูปที่เป็นน้ำเงิน (`blue=1` ใน `body.py`) ถูกแปลงเป็นแดงก่อน · ในลายชุด แดง = สีทีม (`main`) เทาขาว = สีพื้น (`base`) แยกใน shader ของ `bodyMat` สีอื่นคงตามรูป

- ร่างใต้ชุดเรียบไม่มีรายละเอียด ห้ามแสดงตัวละครโดยไม่ใส่ชุด · ร่างพักแขนกาง 36° (`A36`) กระดูกของ `Athlete` ต้องตรงกับ `frames()` ใน `human.py`

## เกมที่ย่อจากของจริง (คะแนนย่อ กติกาไม่ย่อ)
เทนนิส 2 เกม · แบด 7 แต้ม · วอลเลย์ 7 แต้ม · ปิงปอง 11 · บาสฝ่ายละ 5 ครั้งบุก · มวย 3 ยก ยกละ 40 วิ · เทควันโดยกละ 30 วิ · ยูโด 80 วิ (เวลากดเดินเร็ว 2.2 เท่า) · BJJ 100 วิ · ว่ายน้ำ 50 ม. · กระโดดไกลคนละ 3 ครั้ง · จักรยานช่วงท้าย · กอล์ฟ 3 หลุม · ยิงปืนรอบชิงแบบย่อ · ยกน้ำหนักครบ 6 ครั้ง · ยิมนาสติกโต๊ะกระโดด 2 ครั้ง · เบสบอล 2 อินนิง

## ที่มาของกติกาที่เพิ่งเปลี่ยน (ตรวจซ้ำเมื่อสหพันธ์แก้กติกา)
- แบดมินตัน 3×15 เพดาน 21 มีผล 4 ม.ค. 2027: https://bwfbadminton.com/news-single/2026/04/26/key-changes-under-the-3x15-scoring-system
- ยูโด 2025–28 (ยูโกะกลับมา, กด 5/10/20 วิ): https://www.ijf.org/news/show/new-rules-what-to-remember
- เทควันโด WT 1 มิ.ย. 2026 (หมุนเตะหัว 6, ห่าง 15 จบยก): https://usercontent.one/wp/www.svenskataekwondounionen.se/wp-content/uploads/2026/09/WT-Competition-Rulles-Interpretation-June-1-2026.pdf

### 10 กีฬาที่เพิ่ม 2026-12-24
เปิดเอกสารกติกาฉบับทางการ (PDF ของสหพันธ์) ไม่ได้จากเครื่องที่ทำ — ยืนยันจากผลค้นหา/หน้าเว็บต่อไปนี้เท่านั้น
- มวยปล้ำ แต้ม 5/4/2/1 ชนะขาด 10 (เกรโก 8): https://olympics.com/en/news/what-how-freestyle-wrestling-style-rules-scoring-techniques-olympics · https://en.wikipedia.org/wiki/Technical_fall
- ยิงปืน รอบชิง 8 คน 24 นัด รอบคัดเลือก 60 นัด 1:15 ชม.: https://www.issf-sports.org/news/5086 · https://en.wikipedia.org/wiki/ISSF_10_meter_air_rifle
- ยิมนาสติก D+E ล้ม 1.0: https://www.insidegymnastics.com/news-features/breaking-down-the-2028-code-mens-gymnastics-olympics/
- ยกน้ำหนัก 3+3 ครั้ง กรรมการ 2 ใน 3: https://www.nbcolympics.com/news/weightlifting-101-rules
- เบสบอล จบก่อนเมื่อแต้มขาด ต่อเวลามีคนเบสสอง นาฬิกาขว้าง 15/18 วิ: https://www.nbclosangeles.com/news/sports/mlb/world-baseball-classic-rule-guide/ · https://worldbaseball.com/news/wbsc-official-rules-of-baseball-new-edition-published-for-2025-2026-season
- ลีลาศ 5+5 จังหวะ ความเร็วเพลง 4 ด้าน: https://en.wikipedia.org/wiki/List_of_DanceSport_dances · https://www.worlddancesport.org/News/System-2.0--In-A-Nutshell-1131
- กอล์ฟ เขตโทษ/ลูกเล่นไม่ได้: https://www.randa.org/rog/the-rules-of-golf/rule-17 · จักรยาน 3 กม. ขยายได้ 5 กม. และเกณฑ์ 3 วิ: https://www.uci.org/pressrelease/the-uci-introduces-new-measures-to-promote-safety-at-road-races/2yeZpcND1F42EPkuML6VWo
- กระโดดไกลยังใช้กระดาน 20 ซม.: https://www.irishexaminer.com/sport/othersport/arid-41753544.html

**ใส่จากความรู้ทั่วไป ยังไม่ได้ยืนยันกับแหล่งใด** (ตรวจเมื่อเปิดเอกสารได้): กรีฑา 0.1 วิ, เขตส่งไม้ 30 ม., ลม 2.0 ม./วิ, สิทธิ์คนเก็บไม้ผลัด (กติกาผลัดแก้ 1 พ.ย. 2025) · มวยปล้ำ 2×3 นาที พัก 30 วิ · ยกน้ำหนัก 1/2 นาที และเพรสเอาต์ · กอล์ฟ 14 ไม้ และ 3 นาที · ยิมนาสติก คานขึ้นใหม่ใน 10 วิ และโทษออกเส้น · ว่ายน้ำ 15 ม.

## เทสต์
`tests/sports.spec.js` — กติกา known-answer, คลิปทุกบทสองภาษา, บอท (`tests/sport-bots.js`) เล่นทั้ง 21 เกมจนจบแบบเร่งเวลา, อินพุตเมาส์/นิ้ว/คีย์บอร์ดจริง, ปุ่มย้อนกลับ, ไม่มี WebGL · `hobby-audit` ตรวจหน้าตา · บันทึกออกกำลังกาย (`sports-log.js`) อยู่ใน `health.spec.js`
