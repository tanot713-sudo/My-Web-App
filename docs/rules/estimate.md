# ประเมินราคา PM/CM (`run.html?tool=est-cost`)

แบบที่อนุมัติ + ลำดับขั้น: `docs/estimate-dashboard-design.md` · ผู้ชมคือผู้บริหาร เห็นต้นทุนและกำไรครบ ไม่มีฉบับลูกค้า

- **ทางเดินข้อมูล**: เลือกไฟล์ → `tool_run.dashboard()` (`tool/est-cost/summary.py`) คืน JSON → `est-calc.js` (UMD `EstCalc`, ไม่มี DOM) คิดยอด → `est-view.js` (`EstView`) วาด. เปิดใช้เมื่อเครื่องมือใน `tool/tools.json` มี `"dashboard": true` — เครื่องมืออื่นของ `run.html` ใช้หน้าเดิม (ปุ่มสร้างเอกสาร)
- **ยอดเงินทุกตัวมาจาก `EstCalc.price()`** และต้องเท่ากับสูตรในชีต `Summary Cost` ของ Excel. แก้สูตรใน `generate_v5.py` = แก้ `summary.py`/`est-calc.js` ด้วย (`est-cost.spec.js` เทียบ C5/C6/C7 + ยอด 4 หมวด). ตอนสร้าง Excel หน้าเว็บอ่าน C5/C6/C7 กลับมาเทียบอีกครั้ง: ต่างเกิน 1 บาท = เตือนและไม่ดาวน์โหลดเอง
- **`Summary Cost!I33/I34` (ฝ่ายบริหาร, หัวหน้าโครงการ) ไม่คูณจำนวนคน** — หน้าเว็บคิดตาม Excel และเตือน `headcount`. ห้ามแก้สูตรจนกว่าเจ้าของจะตัดสิน
- `summary.py` คืน `errors` (ไม่เปิดแดชบอร์ด ไม่บันทึก) หรือ `warnings` (เปิดได้) เป็น `{kind, items}` — ข้อความไทย/อังกฤษอยู่ใน `est-view.js` (`e_*`, `w_*`) ห้ามส่งข้อความจาก Python ขึ้นจอ
- **ที่เก็บ**: IndexedDB `tanot-est` (`data-registry.js`): `jobs` `{id, at, updatedAt, fileName, hash, data}` = ซิงก์ · `files` `{id, name, bytes}` = เครื่องนี้เท่านั้น (ห้ามซิงก์ ไฟล์ใหญ่). ไฟล์เดิม (SHA-256 ตรงกัน) = เปิดงานเดิมไม่คำนวณซ้ำ. เครื่องที่ไม่มีไฟล์ต้นฉบับดูแดชบอร์ดได้ แต่ต้องเลือกไฟล์เดิมก่อนสร้าง Excel
- งานที่เปิดอยู่ = `#job=<id>` · ผลที่คำนวณเสร็จหลังผู้ใช้เปิดงานอื่นต้องถูกทิ้ง (`pickSeq`, `isOpen(job)`)
- "ลองปรับราคา" ไม่บันทึกลงงาน · ชื่อโครงการ/ระบบ/รายการจัดจ้างเป็นข้อมูลผู้ใช้: escape + `data-i18n-skip`
- repo เป็น public: เทสต์ใช้ข้อมูลที่แต่งใน `tests/est-cost-input.py` เท่านั้น ห้ามใส่เงินเดือน/ราคาจริง
- Tests: `tests/est-cost.spec.js` (พอร์ต 8171, ต้องมี `python3` + `openpyxl` + `Pillow`): Python เทียบ Excel, `est-calc`, หน้าเว็บกับ Pyodide ปลอม, ซิงก์ 2 เครื่อง · `tests/est-cost-dash.json` = ผลของกรณี `headcount` ที่ `compare.spec.js` และ `eng-fixtures.js` ใช้ (แก้ `summary.py` แล้วต้องสร้างใหม่ — มีเทสต์จับ)
