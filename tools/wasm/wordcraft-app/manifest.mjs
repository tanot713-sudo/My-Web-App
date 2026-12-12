// ลงทะเบียนโปรแกรมเอกสารแบบเต็ม (libs["wordcraft-app"]) ใน vendor/craft/manifest.json — ดู CLAUDE.md "ไลบรารี wasm ตระกูล *Craft"
// sha256 + ขนาดของทุกไฟล์ในโฟลเดอร์ + ที่มา · tests/repo-guards.mjs ตรวจให้ตรง และห้ามแก้ไฟล์ใต้ path เดิม (เปลี่ยนรุ่น = โฟลเดอร์ใหม่)
// fonts = ไฟล์ฟอนต์เอกสารข้างแอป (ไม่อยู่ใน wasm) ที่ craft-app.js โหลดแล้วส่งให้แอปตอนเริ่ม — เรียง Sarabun (เมนูไทย) ก่อน
// node manifest.mjs <root> <libDir> <wasm ทั้งก้อน> <rev> <wcRev> <fontsRev> <gfontsRev> <version> <rustc> <wasm-bindgen> [wasm-opt]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [root, out, whole, rev, wcRev, fontsRev, gfontsRev, version, rustc, wbg, opt] = process.argv.slice(2);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const wb = fs.readFileSync(whole);
const parts = fs.readdirSync(out).filter((f) => /^wordcraft_app_bg\.\d+\.wasm$/.test(f)).sort((a, b) => parseInt(a.split('.')[1], 10) - parseInt(b.split('.')[1], 10));
const files = {};
for (const f of fs.readdirSync(out).sort()) {
  const b = fs.readFileSync(path.join(out, f));
  const e = { sha256: sha(b), bytes: b.length };
  if (/\.(wasm|js|ttf)$/.test(f)) e.brotli = br(b);
  files[f] = e;
}
const fonts = Object.keys(files).filter((f) => f.endsWith('.ttf')).sort((a, b) => (b.startsWith('Sarabun-') - a.startsWith('Sarabun-')) || a.localeCompare(b));
const manPath = path.join(root, 'vendor', 'craft', 'manifest.json');
let man = { v: 1, libs: {} };
try { man = JSON.parse(fs.readFileSync(manPath, 'utf8')); } catch (e) {}
man.libs = man.libs || {};
man.libs['wordcraft-app'] = {
  name: 'WordCraft (KhianKrub)',
  dir: path.relative(root, out).split(path.sep).join('/'),
  source: 'https://github.com/chanonss/kruboffice-desktop',
  sourceDir: 'sources/khiankrub',
  commit: rev,
  version,
  license: 'MIT OR Apache-2.0',
  licenseFile: 'LICENSE-MIT',
  upstream: { source: 'https://github.com/storytold/wordcraft', commit: wcRev, tag: 'v0.12.0', app: 'apps/wordcraft-web' },
  patches: fs.readdirSync(path.join(root, 'tools/wasm/wordcraft-app/patches')).filter((f) => f.endsWith('.patch')).sort(),
  buildLabel: 'tanot',
  fonts: { source: 'https://github.com/storytold/craft-fonts', commit: fontsRev, license: 'OFL-1.1' },
  docFonts: {
    files: fonts,
    sarabun: { source: 'https://github.com/google/fonts/tree/' + gfontsRev + '/ofl/sarabun', license: 'OFL-1.1' },
    ...(fonts.some((f) => f.startsWith('THSarabunNew')) ? { thSarabunNew: { source: 'https://www.f0nt.com/release/th-sarabun-new/', license: 'GPL-2.0-or-later WITH Font-exception-2.0' } } : {}),
  },
  wrapper: 'tools/wasm/wordcraft-app',
  rustc,
  wasmBindgen: wbg,
  wasmOpt: opt || null,
  ...(parts.length ? { wasm: { parts, sha256: sha(wb), bytes: wb.length, brotli: br(wb) } } : {}),
  files,
};
fs.writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
