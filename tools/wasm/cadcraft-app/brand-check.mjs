// brand-check.mjs <wasm> <glue> — ล้มถ้ายังมีชื่อ/ลิงก์ต้นทางในข้อความที่ขึ้นจอได้ หรือ wasm ไม่มีฟอนต์ไทย
// อ่านทั้งไฟล์เป็นไบต์ (grep ของ Git Bash ทิ้งบรรทัดยาวเงียบๆ)
// ยกเว้น CADCraft: ชื่อฟอนต์ในไฟล์แบบ ("CADCraft Stroke") · โฟลเดอร์ค่าตั้ง · บรรทัดคอมเมนต์ # หัวไฟล์คำแปล (.tsv ฝังทั้งไฟล์)
// · ชุดสีภายในของ craft-theme (id/name ใน JSON — แอปใช้แค่สว่าง/มืด ไม่แสดงชื่อ)
// · ข้อความ error เมื่อ DXF เกิน 8 ล้านรหัสกลุ่ม (crates/io — ขึ้นจอได้จริง แต่แพตช์ต้องชุดเดียวกับโปรแกรมในคอม จึงรอแก้ที่นั่นก่อน)
import fs from 'node:fs';
const BRAND = /artcraft|discord\.gg|CADCraft/gi;
const KEEP = /CADCraft Stroke|Application Support\/CADCraft|^#.*$|# CADCraft (Korean interface catalog|Polish localization)|"id": "craft\.artcraft",\s+"name": "ArtCraft"|craft\.artcraft|artcraft(?=\{\s+"schema": "craft-design-theme")|CADCraft reads \(set CADCRAFT_MAX_DXF_TAGS/gm;
let bad = 0;
const [wasm] = process.argv.slice(2);
for (const f of process.argv.slice(2)) {
  const text = fs.readFileSync(f).toString('utf8').replace(KEEP, '');
  for (const m of text.matchAll(BRAND)) {
    if (m[0].toLowerCase() === 'cadcraft' && m[0] !== 'CADCraft') continue; // ตัวเล็ก = ชื่อโปรโตคอล/คีย์
    if (++bad <= 40) console.error(`…${text.slice(Math.max(0, m.index - 60), m.index + 50).replace(/[^\x20-\x7e]/g, '.')}…`);
  }
}
const b = fs.readFileSync(wasm);
if (!b.includes('Noto Sans Thai')) { console.error('wasm ไม่มีฟอนต์ไทย (CRAFT_FONTS_DIR)'); bad++; }
if (!b.includes('จัดการคุณสมบัติเลเยอร์')) { console.error('wasm ไม่มีเมนูไทย'); bad++; }
if (bad) { console.error(`brand-check ไม่ผ่าน ${bad} จุด`); process.exit(1); }
