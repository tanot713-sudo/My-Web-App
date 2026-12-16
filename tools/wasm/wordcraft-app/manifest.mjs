// ลงทะเบียนโปรแกรมเอกสารแบบเต็ม (libs["wordcraft-app"]) ใน vendor/craft/manifest.json — ดู CLAUDE.md "ไลบรารี wasm ตระกูล *Craft"
// sha256 + ขนาดของทุกไฟล์ในโฟลเดอร์ + ที่มา · tests/repo-guards.mjs ตรวจให้ตรง และห้ามแก้ไฟล์ใต้ path เดิม (เปลี่ยนรุ่น = โฟลเดอร์ใหม่)
// node manifest.mjs <root> <libDir> <wasm ทั้งก้อน> <rev> <fontsRev> <i18nRev> <version> <rustc> <wasm-bindgen> [wasm-opt]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [root, out, whole, rev, fontsRev, i18nRev, version, rustc, wbg, opt] = process.argv.slice(2);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const wb = fs.readFileSync(whole);
const parts = fs.readdirSync(out).filter((f) => /^wordcraft_app_bg\.\d+\.wasm$/.test(f)).sort((a, b) => parseInt(a.split('.')[1], 10) - parseInt(b.split('.')[1], 10));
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
man.libs['wordcraft-app'] = {
  name: 'WordCraft',
  dir: path.relative(root, out).split(path.sep).join('/'),
  source: 'https://github.com/storytold/wordcraft',
  sourceDir: 'apps/wordcraft-web',
  commit: rev,
  version,
  license: 'MIT OR Apache-2.0',
  licenseFile: 'LICENSE-MIT',
  patches: fs.readdirSync(path.join(root, 'tools/wasm/wordcraft-app/patches')).filter((f) => /\.patch(\.gz)?$/.test(f)).sort(),
  buildLabel: 'tanot',
  fonts: { source: 'https://github.com/storytold/craft-fonts', commit: fontsRev, license: 'OFL-1.1' },
  i18n: { source: 'https://github.com/storytold/craft-i18n', commit: i18nRev, license: 'MIT OR Apache-2.0' },
  fork: { source: 'https://github.com/chanonss/kruboffice-desktop', commit: '363a7030d8e08f51b8d801d3149b7017e3f2a1a0', parts: 'stamps, official templates, krub-drive' },
  wrapper: 'tools/wasm/wordcraft-app',
  rustc,
  wasmBindgen: wbg,
  wasmOpt: opt || null,
  ...(parts.length ? { wasm: { parts, sha256: sha(wb), bytes: wb.length, brotli: br(wb) } } : {}),
  files,
};
fs.writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
