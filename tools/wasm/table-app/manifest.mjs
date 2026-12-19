// ลงทะเบียนโปรแกรมตารางคำนวณ (libs["table"]) ใน vendor/craft/manifest.json — ดู docs/rules/craft.md
// sha256 + ขนาดของทุกไฟล์ในโฟลเดอร์ + ที่มา · tests/repo-guards.mjs ตรวจให้ตรง และห้ามแก้ไฟล์ใต้ path เดิม (เปลี่ยนรุ่น = โฟลเดอร์ใหม่)
// node manifest.mjs <root> <libDir> <wasm ทั้งก้อน> <khit rev> <fontsRev> <sarabunRev> <rustc> <wasm-bindgen> [wasm-opt]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [root, out, whole, rev, fontsRev, sarabunRev, rustc, wbg, opt] = process.argv.slice(2);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const wb = fs.readFileSync(whole);
const parts = fs.readdirSync(out).filter((f) => /^table-web_bg\.\d+\.wasm$/.test(f)).sort((a, b) => parseInt(a.split('.')[1], 10) - parseInt(b.split('.')[1], 10));
const files = {};
for (const f of fs.readdirSync(out).sort()) {
  const b = fs.readFileSync(path.join(out, f));
  const e = { sha256: sha(b), bytes: b.length };
  if (/\.(wasm|js)$/.test(f)) e.brotli = br(b);
  files[f] = e;
}
const manPath = path.join(root, 'vendor', 'craft', 'manifest.json');
let man = { v: 1, libs: {} };
try { man = JSON.parse(fs.readFileSync(manPath, 'utf8')); } catch (e) {}
man.libs = man.libs || {};
man.libs.table = {
  name: 'Table',
  dir: path.relative(root, out).split(path.sep).join('/'),
  source: 'https://github.com/chanonss/kruboffice-desktop',
  sourceDir: 'sources/khitkrub (apps/table-web from the patches)',
  commit: rev,
  license: 'MIT OR Apache-2.0',
  licenseFile: 'LICENSE-MIT',
  patches: fs.readdirSync(path.join(root, 'tools/wasm/table-app/patches')).filter((f) => /\.patch(\.gz)?$/.test(f)).sort(),
  upstream: { source: 'https://github.com/storytold/gridcraft', note: 'KhitKrub is a modified build of GridCraft' },
  fonts: { source: 'https://github.com/storytold/craft-fonts', commit: fontsRev, license: 'OFL-1.1 and similar' },
  thaiFace: { source: 'https://github.com/google/fonts', commit: sarabunRev, dir: 'ofl/sarabun', license: 'OFL-1.1' },
  wrapper: 'tools/wasm/table-app',
  rustc,
  wasmBindgen: wbg,
  wasmOpt: opt || null,
  ...(parts.length ? { wasm: { parts, sha256: sha(wb), bytes: wb.length, brotli: br(wb) } } : {}),
  files,
};
fs.writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
