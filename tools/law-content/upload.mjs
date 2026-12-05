#!/usr/bin/env node
// อัปโหลดผลของ build.mjs เข้า R2 ns law ผ่าน /api/files (ROADMAP แถว 9h) แล้วอัปโหลดดัชนี index.json.gz (ref 'index') เป็นไฟล์สุดท้าย
// ค่าเริ่มต้น = R2 จำลองของ tests/sync-server.mjs ในเครื่องเท่านั้น · ปลายทางที่ไม่ใช่ localhost ต้องใส่ --real (เจ้าของรันเองหลังด่าน 9z — ดู README)
// ใช้: node tools/law-content/upload.mjs --build E:\law-build [--base http://localhost:8151] [--prune]
//      ของจริง: TANOT_ACCESS_COOKIE=<ค่าคุกกี้ CF_Authorization> node tools/law-content/upload.mjs --build E:\law-build --base https://my-web-app-5w2.pages.dev --real
// รันซ้ำได้: ไฟล์ที่ขึ้นแล้ว (ตามเนื้อ) ไม่อัปโหลดซ้ำ — จำไว้ใน <build>/upload-<host>.json · --prune ลบไฟล์รุ่นก่อนที่ดัชนีใหม่ไม่อ้างถึง
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { buildIndex, subjectOf } from './lib.mjs';

function die(msg) { process.stderr.write(msg + '\n'); process.exit(1); }
const args = {};
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) {
  const k = av[i];
  if (k === '--prune' || k === '--real') { args[k.slice(2)] = true; continue; }
  if (!k.startsWith('--') || av[i + 1] === undefined) die('อาร์กิวเมนต์ไม่ถูกต้อง: ' + k);
  args[k.slice(2)] = av[++i];
}
const BUILD = path.resolve(args.build || '');
if (!args.build || !fs.existsSync(path.join(BUILD, 'manifest.json'))) die('ไม่พบ <build>/manifest.json — รัน build.mjs ก่อน');
const base = new URL(args.base || 'http://localhost:8151');
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname);
if (!local && !args.real) die('ปลายทางไม่ใช่เครื่องนี้ — อัปโหลด R2 จริงต้องใส่ --real (เจ้าของรันเองหลังด่าน 9z)');
if (!local && base.protocol !== 'https:') die('ปลายทางจริงต้องเป็น https');
const cookie = process.env.TANOT_ACCESS_COOKIE || '';
if (!local && !cookie) die('ต้องตั้ง TANOT_ACCESS_COOKIE (ค่าคุกกี้ CF_Authorization ของเว็บหลังเข้าสู่ระบบ)');

const headers = (extra) => ({ Origin: base.origin, ...(cookie ? { Cookie: 'CF_Authorization=' + cookie } : {}), ...extra });
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const statePath = path.join(BUILD, 'upload-' + base.host.replace(/[^A-Za-z0-9.-]/g, '_') + '.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { files: {} };
const save = () => fs.writeFileSync(statePath, JSON.stringify(state, null, 1));

async function put(ref, name, gz, type = 'application/gzip') {
  const url = new URL('/api/files', base);
  // ภาพประกอบบทเรียน (แถว 9g13) ไป ns images — ns law รับเฉพาะข้อความบีบ (เจ้าของเลือก)
  url.searchParams.set('ns', type === 'application/gzip' ? 'law' : 'images'); url.searchParams.set('ref', ref); url.searchParams.set('name', name);
  const r = await fetch(url, { method: 'POST', headers: headers({ 'Content-Type': type }), body: gz, redirect: 'manual' });
  if (r.status >= 300 && r.status < 400) die('ถูกส่งไปหน้าเข้าสู่ระบบ — คุกกี้ Access หมดอายุ/ไม่ถูกต้อง');
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) die(`อัปโหลด ${name} ไม่สำเร็จ: HTTP ${r.status} ${j.error || ''}`);
  return j.id;
}
async function del(id) {
  const r = await fetch(new URL('/api/files?id=' + encodeURIComponent(id), base), { method: 'DELETE', headers: headers(), redirect: 'manual' });
  return r.ok || r.status === 404;
}

const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
const ids = {};
let sent = 0, skipped = 0, bytes = 0;
for (const m of manifest) {
  const gz = fs.readFileSync(path.join(BUILD, 'text', m.out));
  const key = 'text:' + sha(gz);
  if (!state.files[key]) { state.files[key] = await put(m.out.replace(/\.txt\.gz$/, ''), m.out, gz); sent++; bytes += gz.length; if (sent % 25 === 0) save(); }
  else skipped++;
  ids[m.out] = state.files[key];
}
// ชุดวิชา: <build>/course/<sid>.<summary|full>.json (เช่น nitikam.summary.json จาก export-nitikam.mjs)
const courses = {};
const cdir = path.join(BUILD, 'course');
for (const f of fs.existsSync(cdir) ? fs.readdirSync(cdir).sort() : []) {
  const m = /^([a-z][a-z0-9-]{0,31})\.(summary|full)\.json$/.exec(f);
  if (!m) continue;
  let raw = fs.readFileSync(path.join(cdir, f));
  // ภาพประกอบบทเรียน (แถว 9g13): course.pics[key].src = ชื่อไฟล์ใน <build>/images (มี images/webp/<ชื่อ>.webp = ใช้ไฟล์นั้นแทน)
  //   อัปขึ้น R2 ns law (ref 'pic') แล้วแทน src ด้วย id · ไฟล์หาย = ตัดภาพนั้นทิ้ง (หน้าเว็บไม่แสดงอะไร)
  const cj = JSON.parse(raw);
  if (cj.pics && typeof cj.pics === 'object') {
    for (const [k, pic] of Object.entries(cj.pics)) {
      const base = path.join(BUILD, 'images', path.basename(String(pic.src || '')));
      const webp = path.join(BUILD, 'images', 'webp', path.basename(base).replace(/\.png$/i, '.webp'));
      const fp = fs.existsSync(webp) ? webp : base;
      if (!pic.src || !fs.existsSync(fp)) { delete cj.pics[k]; continue; }
      const buf = fs.readFileSync(fp), type = fp.endsWith('.webp') ? 'image/webp' : 'image/png';
      const pkey = 'pic:' + sha(buf);
      if (!state.files[pkey]) { state.files[pkey] = await put('pic', path.basename(fp), buf, type); sent++; bytes += buf.length; }
      else skipped++;
      delete pic.src; pic.id = state.files[pkey];
    }
    raw = Buffer.from(JSON.stringify(cj));
  }
  const gz = zlib.gzipSync(raw, { level: 9 });
  const key = 'course:' + sha(gz);
  if (!state.files[key]) { state.files[key] = await put('course:' + m[1] + ':' + m[2], f + '.gz', gz); sent++; bytes += gz.length; }
  else skipped++;
  (courses[m[1]] = courses[m[1]] || {})[m[2]] = state.files[key];
}
// บทเรียน (ด่าน A — lessons.mjs): <build>/lesson/<sha16>.lesson.json.gz ต่อไฟล์ + โครงต่อวิชา (ref 'outline') ที่ดัชนีชี้ด้วย subjects[].outline
const outlines = {};
const lessonIds = [];
const dbPath = path.join(BUILD, 'lessons.json');
const ldb = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : { files: {} };
const bySubject = new Map();
for (const m of manifest) {
  const r = ldb.files[m.out];
  if (!r || !r.ok || !r.lesson || !fs.existsSync(path.join(BUILD, 'lesson', r.lesson))) continue;
  const gz = fs.readFileSync(path.join(BUILD, 'lesson', r.lesson));
  const key = 'lesson:' + sha(gz);
  if (!state.files[key]) { state.files[key] = await put('lesson:' + m.out.replace(/\.txt\.gz$/, ''), r.lesson, gz); sent++; bytes += gz.length; if (sent % 25 === 0) save(); }
  else skipped++;
  lessonIds.push(state.files[key]);
  const sub = subjectOf(m.src);
  if (!bySubject.has(sub)) bySubject.set(sub, []);
  // k = sha16 ของไฟล์ต้นฉบับ (คงที่ข้ามการอัปโหลด) — หน้าเว็บใช้ผูกรูปประกอบรายหัวข้อ
  bySubject.get(sub).push({ id: state.files[key], k: m.out.slice(0, 16), text: ids[m.out], src: m.src, ch: r.toc });
}
for (const [sub, files] of bySubject) {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, subject: sub, files })), { level: 9 });
  const key = 'outline:' + sha(gz);
  if (!state.files[key]) { state.files[key] = await put('outline', 'outline.json.gz', gz); sent++; bytes += gz.length; }
  else skipped++;
  outlines[sub] = state.files[key];
}
save();
const index = buildIndex(manifest, ids, courses, new Date().toISOString(), outlines);
const igz = zlib.gzipSync(Buffer.from(JSON.stringify(index)), { level: 9 });
const indexId = await put('index', 'index.json.gz', igz);
state.index = indexId;
save();

let pruned = 0;
if (args.prune) {
  const live = new Set([indexId, ...Object.values(ids), ...Object.values(courses).flatMap((c) => Object.values(c)), ...lessonIds, ...Object.values(outlines)]);
  for (const [k, id] of Object.entries(state.files)) if (!live.has(id) && await del(id)) { delete state.files[k]; pruned++; }
  for (const id of state.oldIndex || []) if (id !== indexId) await del(id);
  state.oldIndex = [];
} else state.oldIndex = [...new Set([...(state.oldIndex || []), indexId])].slice(-20);
save();
process.stdout.write(`อัปโหลด ${sent} ไฟล์ (${(bytes / 1048576).toFixed(1)} MB) · ข้าม ${skipped} (ขึ้นแล้ว) · ดัชนี ${indexId} · วิชา ${index.subjects.length} · ชุดวิชา ${Object.keys(courses).join(', ') || '-'} · บทเรียน ${Object.keys(outlines).length} วิชา${args.prune ? ' · ลบรุ่นเก่า ' + pruned : ''}\n`);
