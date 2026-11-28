#!/usr/bin/env node
// ด่าน 9z: เปิดเว็บในเครื่องพร้อมเนื้อหากฎหมายจริงใน R2 จำลอง (ไม่แตะ Cloudflare จริง)
// 1) รัน tests/sync-server.mjs ด้วย SYNC_DATA_DIR=<build>/local-site (D1 + R2 เก็บลงดิสก์ นอก repo) + SYNC_SITE=1 (เปิดซิงก์/ไฟล์บน localhost/LAN)
// 2) รอเซิร์ฟเวอร์พร้อม แล้วรัน upload.mjs ไปที่ localhost — ทางเดียวกับที่เจ้าของจะอัปโหลดขึ้นเว็บจริง (ไฟล์ที่ขึ้นแล้วไม่อัปซ้ำ)
// 3) พิมพ์ URL ของเครื่องนี้ + ในวง LAN (มือถือ)
// ใช้: node tools/law-content/local-site.mjs [--build E:\law-build] [--port 8151]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = { build: 'E:/law-build', port: '8151' };
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i += 2) {
  if (!av[i].startsWith('--') || av[i + 1] === undefined) { console.error('อาร์กิวเมนต์ไม่ถูกต้อง: ' + av[i]); process.exit(1); }
  args[av[i].slice(2)] = av[i + 1];
}
const BUILD = path.resolve(args.build);
const PORT = +args.port;
if (!fs.existsSync(path.join(BUILD, 'manifest.json'))) { console.error('ไม่พบ ' + path.join(BUILD, 'manifest.json') + ' — รัน build.mjs ก่อน'); process.exit(1); }
const DATA = path.join(BUILD, 'local-site');
// R2 จำลองถูกลบแต่บันทึกการอัปโหลดยังอยู่ = id ในบันทึกชี้ไฟล์ที่ไม่มีแล้ว → เริ่มอัปโหลดใหม่ทั้งหมด
const state = path.join(BUILD, `upload-localhost_${PORT}.json`);
if (!fs.existsSync(path.join(DATA, 'r2')) && fs.existsSync(state)) fs.unlinkSync(state);
fs.mkdirSync(DATA, { recursive: true });

const server = spawn(process.execPath, [path.join(ROOT, 'tests', 'sync-server.mjs'), String(PORT)], {
  cwd: ROOT, stdio: 'inherit', env: { ...process.env, SYNC_DATA_DIR: DATA, SYNC_SITE: '1' },
});
server.on('exit', (code) => process.exit(code || 0));
const stop = () => { server.kill(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

const base = `http://localhost:${PORT}`;
for (let i = 0; ; i++) {
  try { if ((await fetch(base + '/api/session')).ok) break; } catch (e) { /* ยังไม่พร้อม */ }
  if (i > 100) { console.error('เซิร์ฟเวอร์ไม่ตอบ'); stop(); }
  await new Promise((r) => setTimeout(r, 200));
}
const up = spawn(process.execPath, [path.join(ROOT, 'tools', 'law-content', 'upload.mjs'), '--build', BUILD, '--base', base], { cwd: ROOT, stdio: 'inherit' });
const code = await new Promise((r) => up.on('exit', r));
if (code) console.error('อัปโหลดเข้า R2 จำลองไม่สำเร็จ — หน้าเว็บยังเปิดได้ แต่ไม่มีเนื้อหาจาก R2');

const lan = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${PORT}/classroom-law.html`);
console.log('\nห้องเรียนกฎหมาย (เครื่องนี้): ' + base + '/classroom-law.html');
for (const u of lan) console.log('มือถือในวง LAN: ' + u);
