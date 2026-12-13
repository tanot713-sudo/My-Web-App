// scrub.mjs <wasm> — ชื่อแบรนด์ที่มาจากไลบรารี craft-libs (อยู่ใน cargo git แก้ซอร์สไม่ได้) และหัวไฟล์คำแปล: แทนในส่วนข้อมูลของ wasm ด้วยความยาวเท่าเดิม
// ทุกจุดต้องเจอพอดีตามจำนวนที่บอก ไม่งั้นล้ม (อัปรุ่นแล้วข้อความเปลี่ยน = ต้องมาดูใหม่)
import fs from 'node:fs';
const FIX = [
  ['% Written by WordCraft (https://getartcraft.com/apps/wordcraft).', '% Written by this app.'], // หัวไฟล์ .tex ที่ส่งออก (craft-latex)
  ['"name": "ArtCraft"', '"name": "Standard"'],                                             // ชื่อธีมในตัวเลือก (craft-theme)
  ['(TanotPDF build)', ''],                                                                    // หมายเหตุหัวไฟล์ th/wordcraft.tsv
];
const f = process.argv[2];
const b = fs.readFileSync(f);
for (const [from, to] of FIX) {
  const a = Buffer.from(from), n = Buffer.alloc(a.length, ' ');
  n.write(to);
  const at = b.indexOf(a);
  if (at < 0 || b.indexOf(a, at + 1) >= 0) throw new Error('scrub: ต้องเจอ 1 จุดพอดี: ' + from);
  n.copy(b, at);
}
fs.writeFileSync(f, b);
