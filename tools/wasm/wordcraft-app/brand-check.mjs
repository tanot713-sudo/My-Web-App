// brand-check.mjs <ไฟล์>... — ล้มถ้าไฟล์ (wasm/glue) ยังมีชื่อแบรนด์ของฟอร์ก/ต้นทาง
// อ่านทั้งไฟล์เป็นไบต์ (sed/grep ของ Git Bash ทิ้งบรรทัดยาวหลายสิบ MB เงียบๆ จึงใช้ไม่ได้กับ wasm)
// ยกเว้น: "artcraft" คำธรรมดาในพจนานุกรมตรวจคำสะกด (บรรทัดเดียวทั้งคำ) + รหัสธีม craft.artcraft ของ craft-libs (ไม่ขึ้นจอ)
import fs from 'node:fs';
import { findMachinePaths } from '../path-check.mjs'; // พาธเครื่อง build (C:\Users\…, .cargo, /home/…) ก็ล้มเหมือนกัน
const BRAND = /khiankrub|kruboffice|khitkrub|phutkrub|artcraft|tanotpdf|discord\.gg|chanonss|เขียนครับ/gi;
const KEEP = /\nartcraft\n|craft\.artcraft|artcraft(?=\{\s*"schema")/g;
let bad = 0;
for (const f of process.argv.slice(2)) {
  const text = fs.readFileSync(f).toString('utf8').replace(KEEP, '\n');
  for (const m of text.matchAll(BRAND)) {
    bad++;
    if (bad <= 10) console.error(`${f}: …${text.slice(Math.max(0, m.index - 40), m.index + 40).replace(/[^\x20-\x7e฀-๿]/g, '.')}…`);
  }
}
for (const f of process.argv.slice(2)) { const n = findMachinePaths(f).length; if (n) { bad += n; console.error(`${f}: พาธของเครื่อง build ${n} จุด`); } }
if (bad) { console.error(`ยังมีชื่อแบรนด์ ${bad} จุด`); process.exit(1); }
