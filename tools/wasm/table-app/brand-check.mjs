// brand-check.mjs <ไฟล์>... — ล้มถ้าไฟล์ที่ส่งให้ผู้ใช้ (wasm/glue/index.html) ยังมีชื่อแบรนด์ของต้นทางหรือพาธของเครื่อง build
// อ่านทั้งไฟล์เป็นไบต์ (sed/grep ของ Git Bash ทิ้งบรรทัดยาวหลายสิบ MB เงียบๆ จึงใช้ไม่ได้กับ wasm)
//
// ข้อยกเว้น (เจาะจงข้อความ + จำนวนครั้ง — เจอมากหรือน้อยกว่าที่ระบุ = ล้ม เพื่อให้คนมาดูเมื่ออัปซอร์ส):
//  1. บรรทัดให้เครดิตในกล่อง About (ภาษาอังกฤษ) — KhitKrub / GridCraft / ArtCraft ตามใบอนุญาต MIT/Apache
//  2. "not a GridCraft JSON workbook: " ในสตริงดิบของ crate craft-gridcraft-format (git dependency ที่เราไม่แพตช์) —
//     ผู้ใช้ไม่เห็นข้อความนี้เพราะ engine::io::rebrand แทนชื่อตอนรัน (ตรวจแล้วที่ W1: ลากไฟล์ .json ผิดรูปแบบ → "not a Table JSON workbook")
//  3. URI ของ namespace ส่วนขยายในไฟล์ .xlsx (kruboffice.app/ns/khitkrub/2026) — ไม่แสดงต่อผู้ใช้ และต้องคงไว้ให้ไฟล์ที่บันทึกจากโปรแกรมบนเครื่องเปิดได้เหมือนกัน
//  4. ตัวระบุภายในตัวพิมพ์เล็ก "gridcraft" (คีย์คำแปล gridcraft.xxx, ชื่อ crate gridcraft_engine, appName ของไฟล์ xlsx, ชื่อคีย์ผลคำสั่ง) —
//     ไม่ขึ้นหน้าจอ; ชื่อโปรโตคอล window.gridcraft / gridcraft:ready ค้างไว้ให้ W3 ตัดสิน; ข้อความช่วยเหลือเครื่องมือบรรทัดคำสั่ง
//     (gridcraft-cli mcp / gridcraft --control) เป็นของส่วน MCP ที่เว็บไม่มี
//  ชื่อ GridCraft ตัวพิมพ์ใหญ่ที่นอกจากข้อ 1–2 = ล้มเสมอ
import fs from 'node:fs';

const BAN = /khitkrub|kruboffice|artcraft|krubcraft|getartcraft|discord\.gg|chanonss|เขียนครับ/gi;
const PATHS = /Users[\\/]|[A-Za-z]:\\(?:Users|Documents and Settings|Program Files)|\.cargo|\.rustup|\/home\/[a-z]|\/root\//gi;
// [ชื่อ, regex, จำนวนที่ต้องเจอ] — ตัดออกจากข้อความก่อนตรวจ
const EXEMPT = [
  ['credit line', /Based on KhitKrub by Chanon Sarasuk, which is based on GridCraft by the ArtCraft team\. MIT OR Apache-2\.0\. Copyright \(c\) 2026 ArtCraft Team and the GridCraft contributors\. Modifications copyright \(c\) 2026 Chanon Sarasuk\.https:\/\/github\.com\/storytold\/gridcraft/g, 1],
  ['craft-gridcraft-format error', /not a GridCraft JSON workbook: /g, 1],
  ['xlsx extension namespace', /https:\/\/kruboffice\.app\/ns\/khitkrub\/2026/g, 1],
];
// ตัวระบุภายในตัวพิมพ์เล็ก: gridcraft ตามด้วย . _ : - หรืออยู่ในเครื่องหมายคำพูด / คำสั่งบรรทัดคำสั่ง
const INTERNAL = /gridcraft(?=[._:-]|"| --control| mcp)|(?<=["`'\0])gridcraft(?=["`'\0])/g;

let bad = 0;
const show = (f, text, i) => { bad++; if (bad <= 12) console.error(`${f}: …${text.slice(Math.max(0, i - 50), i + 60).replace(/[^\x20-\x7e]/g, '.')}…`); };
for (const f of process.argv.slice(2)) {
  let text = fs.readFileSync(f).toString('latin1'); // 1 ไบต์ = 1 อักขระ: ชื่อแบรนด์เป็น ASCII ล้วน
  for (const [name, re, want] of EXEMPT) {
    const n = (text.match(re) || []).length;
    if (/\.wasm$/.test(f)) {
      if (n !== want) { console.error(`${f}: ข้อยกเว้น "${name}" ต้องเจอ ${want} จุด แต่เจอ ${n}`); bad++; }
    } else if (n) { console.error(`${f}: เจอข้อยกเว้น "${name}" ในไฟล์ที่ไม่ควรมี`); bad++; }
    text = text.replace(re, ' '.repeat(8));
  }
  text = text.replace(INTERNAL, '________');
  for (const m of text.matchAll(BAN)) show(f, text, m.index);
  for (const m of text.matchAll(/gridcraft/gi)) show(f, text, m.index);
  for (const m of text.matchAll(PATHS)) show(f, text, m.index);
}
if (bad) { console.error(`brand-check: ${bad} จุดที่ไม่ผ่าน`); process.exit(1); }
console.log('brand-check: ผ่าน');
