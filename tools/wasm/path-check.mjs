// path-check.mjs <ไฟล์>... — ล้ม (exit 1) ถ้าไฟล์ที่จะ commit (wasm/js/…) มีพาธของเครื่อง build
// รูปแบบทั่วไปเท่านั้น (ไม่มีชื่อผู้ใช้จริงในไฟล์ใดของ repo): C:\Users\…, /Users/…, /home/<ชื่อ>, /root/, .cargo, .rustup
// อ่านทั้งไฟล์เป็นไบต์ (grep/sed ของ Git Bash ทิ้งบรรทัดยาวเงียบๆ)
import fs from 'node:fs';
export const MACHINE_PATHS = /[A-Za-z]:\\+(?:Users|Documents and Settings)|\/Users\/[^/\s]|\/home\/[a-z_][^/\s]*\/|\/root\/|\.cargo[\\/]|\.rustup[\\/]/g;
export function findMachinePaths(file) {
  const text = fs.readFileSync(file).toString('latin1');
  const hits = [];
  for (const m of text.matchAll(MACHINE_PATHS)) hits.push(text.slice(Math.max(0, m.index - 20), m.index + 40).replace(/[^\x20-\x7e]/g, '.'));
  return hits;
}
if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('path-check.mjs')) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    const hits = findMachinePaths(f);
    bad += hits.length;
    // แสดงเฉพาะตำแหน่ง ไม่พิมพ์เนื้อพาธ (กันชื่อผู้ใช้ไปโผล่ใน log ที่แชร์)
    if (hits.length) console.error(`${f}: พาธของเครื่อง build ${hits.length} จุด`);
  }
  if (bad) { console.error('ล้ม: wasm/glue มีพาธเครื่อง build — ตรวจ --remap-path-prefix ใน build.sh (tools/wasm/remap-paths.sh)'); process.exit(1); }
}
