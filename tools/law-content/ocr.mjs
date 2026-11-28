#!/usr/bin/env node
// OCR หน้าที่ไม่มีข้อความ (หน้าสแกน/รูป/glyph เพี้ยน) ของผล build.mjs ด้วย Claude Vision ผ่าน Message Batches API (ROADMAP แถว 9h)
// ไม่รันใน CI · อ่าน --src อย่างเดียว · ผลอยู่นอก repo: <out>/ocr/<sha16>/<หน้า>.txt แล้วรัน build.mjs ซ้ำเพื่อใส่ผลกลับเข้าข้อความ
// กฎเนื้อหา (docs/law-classroom-design.md 5.0): ถอดครบทุกตัวอักษร ห้ามสรุป — ใช้ prompt ถอดข้อความเดิมของ functions/api/ocr.js ตรงตัว
// ใช้:
//   ประเมินก่อน (ไม่เรียกเครือข่าย): node tools/law-content/ocr.mjs --src E:\law --out E:\law-build --estimate
//   ลองบางหน้า:                     ANTHROPIC_API_KEY=... node tools/law-content/ocr.mjs --src E:\law --out E:\law-build --limit 20
//   ทั้งหมด:                         ANTHROPIC_API_KEY=... node tools/law-content/ocr.mjs --src E:\law --out E:\law-build
// รันซ้ำได้: หน้าที่มีผลแล้วไม่ส่งซ้ำ · ชุดที่ส่งไปแล้ว (<out>/ocr/batches.json) ถูกตามผลต่อ ไม่ส่งใหม่ · กด Ctrl+C แล้วรันใหม่ได้
// Batch API ราคาครึ่งหนึ่งของปกติ ผลได้ภายใน 24 ชม. (ส่วนใหญ่ไม่กี่นาทีถึงชั่วโมง)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { glitchPages, ocrTargets, ocrKey, cleanOcrText, packBatches } from './lib.mjs';
import { readBytes } from './extract.mjs';

function die(msg) { process.stderr.write(msg + '\n'); process.exit(1); }
const args = {};
const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) {
  const k = av[i];
  if (k === '--estimate') { args.estimate = true; continue; }
  if (!k.startsWith('--') || av[i + 1] === undefined) die('อาร์กิวเมนต์ไม่ถูกต้อง: ' + k);
  args[k.slice(2)] = av[++i];
}
if (!args.src || !fs.existsSync(args.src)) die('ไม่พบ --src');
if (!args.out || !fs.existsSync(path.join(args.out, 'manifest.json'))) die('ไม่พบ <out>/manifest.json — รัน build.mjs ก่อน');
const SRC = path.resolve(args.src), OUT = path.resolve(args.out);
const OCR = path.join(OUT, 'ocr');
const LIMIT = args.limit ? Math.max(1, parseInt(args.limit, 10) || 0) : Infinity;

// รุ่นที่ใช้ได้ + การปิด thinking ของแต่ละรุ่น — ชุดเดียวกับ MODELS ใน functions/api/ocr.js
const MODELS = {
  'claude-sonnet-5-5': { type: 'between_tools' },
  'claude-sonnet-5': { type: 'disabled' },
  'claude-haiku-5-5': { type: 'disabled' },
};
const MODEL = args.model || 'claude-sonnet-5-5';
if (!MODELS[MODEL]) die('--model ต้องเป็น ' + Object.keys(MODELS).join(' | '));
// ราคา $/1M token (Anthropic first-party, cached 2026-11-03) × 0.5 ของ Batch API — ใช้แค่รายงานค่าใช้จ่ายโดยประมาณ
const PRICE = { 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] }[MODEL];

// prompt ถอดข้อความเดิมของ functions/api/ocr.js (DEFAULT_PROMPT) — คัดลอกตรงตัว ห้ามแก้ (tests/ocr.spec.js ตรึงต้นฉบับด้วย sha256)
const PROMPT =
  'คุณเป็นระบบถอดข้อความ (OCR) มืออาชีพ ทำหน้าที่อ่านข้อความในภาพนี้ให้ตรงกับต้นฉบับที่สุด\n' +
  'กฎสำคัญ:\n' +
  '1. ถอดข้อความทุกตัวอักษรตามที่ปรากฏจริงในภาพ (รวมลายมือเขียนถ้ามี) ห้ามแก้คำผิด ไวยากรณ์ ' +
  'หรือการสะกดใดๆ แม้จะรู้ว่าผิด — ให้คงคำผิดนั้นไว้ตรงๆ เพราะข้อความนี้จะถูกนำไปตรวจคำผิดต่อในขั้นตอนถัดไป\n' +
  '2. เรียงข้อความตามลำดับที่ปรากฏในภาพจากบนลงล่าง ซ้ายไปขวา คงการขึ้นบรรทัดใหม่/ย่อหน้าตามต้นฉบับ\n' +
  '3. ห้ามแปล ห้ามสรุป ห้ามใส่คำอธิบายหรือความเห็นใดๆ ห้ามใส่ markdown หรือเครื่องหมายคำพูดครอบ\n' +
  '4. ถ้าบางจุดอ่านไม่ออกจริงๆ ให้ใส่ [อ่านไม่ออก] แทนที่จุดนั้นแล้วอ่านต่อ\n' +
  '5. ถ้าในภาพไม่มีข้อความเลยให้ตอบว่า "ไม่พบข้อความในภาพ" คำเดียว\n' +
  'พิมพ์เฉพาะข้อความที่ถอดได้เท่านั้น ไม่ต้องมีหัวข้อหรือคำนำใดๆ ก่อนเริ่มถอดข้อความ';

// ปลายทาง API — ANTHROPIC_BASE_URL ใช้ได้เฉพาะ localhost (ตัวหลอกตอนทดสอบ) กันคีย์รั่วไปโฮสต์อื่น
const base = (() => {
  const b = process.env.ANTHROPIC_BASE_URL;
  if (b && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(b)) return b.replace(/\/$/, '');
  return 'https://api.anthropic.com';
})();
const KEY = process.env.ANTHROPIC_API_KEY || '';
const H = { 'x-api-key': KEY, 'anthropic-version': '2026-10-21', 'content-type': 'application/json' };

const req = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PDFLib = (() => { try { return req(path.join(root, 'tests', 'node_modules', 'pdf-lib')); } catch { return null; } })();
if (!PDFLib) die('ไม่พบ pdf-lib — รัน `cd tests && npm ci` ก่อน');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const IMG = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

// ── รายการหน้าที่ต้อง OCR: ไฟล์ที่เก็บ (มีข้อความ = manifest, ไม่มีข้อความ = report.noText) ──
const manifest = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(OUT, 'report.json'), 'utf8'));
const state = JSON.parse(fs.readFileSync(path.join(OUT, 'state.json'), 'utf8'));
const files = [];
for (const m of manifest) {
  if (m.kind !== 'pdf' && m.kind !== 'image') continue; // สไลด์ว่างของ .pptx (มีแต่รูป) ยังไม่ทำ — แปลงสไลด์เป็นภาพไม่ได้ในสคริปต์นี้
  const text = zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'text', m.out))).toString('utf8');
  // ocr ใน state = หน้าว่างของการดึงครั้งแรก (manifest อาจลดลงหลังใส่ผล OCR แล้ว) — นับจาก state เพื่อให้หน้าที่ OCR แล้วยังเป็นเป้า (ข้ามด้วยแคช)
  const st = state[m.sha256] || m;
  files.push({ src: m.src, sha256: m.sha256, kind: m.kind, pages: m.pages, targets: ocrTargets(m.kind, st.ocr, glitchPages(text)), nul: glitchPages(text).filter((p) => !(st.ocr || []).includes(p)).length });
}
for (const n of report.noText) {
  if (n.kind !== 'pdf' && n.kind !== 'image') continue; // .ppt ฯลฯ ไม่รองรับ
  if (n.kind === 'image' && !IMG[path.extname(n.src).toLowerCase()]) continue;
  const h = sha(readBytes(path.join(SRC, n.src)));
  const st = state[h] || {};
  files.push({ src: n.src, sha256: h, kind: n.kind, pages: st.pages || n.pages || 1, targets: ocrTargets(n.kind, st.ocr, []), nul: 0 });
}

fs.mkdirSync(OCR, { recursive: true });
const cachePath = (key) => path.join(OCR, key + '.txt');
const batchesPath = path.join(OCR, 'batches.json');
const batches = fs.existsSync(batchesPath) ? JSON.parse(fs.readFileSync(batchesPath, 'utf8')) : [];
const saveBatches = () => fs.writeFileSync(batchesPath, JSON.stringify(batches, null, 1));
const failPath = path.join(OCR, 'failed.json');
const failed = fs.existsSync(failPath) ? JSON.parse(fs.readFileSync(failPath, 'utf8')) : {};
const inFlight = new Set(batches.filter((b) => !b.done).flatMap((b) => b.keys));

// --only <ไฟล์.json> = ส่งเฉพาะหน้าในรายการ (ผลของ ocr-flag.mjs: หน้าที่ OpenThai OCR น่าจะอ่านผิด)
const only = args.only ? new Set(JSON.parse(fs.readFileSync(args.only, 'utf8')).map((t) => t.sha16 + '/' + t.page)) : null;
// หน้า glyph เพี้ยนที่ OpenThai แทนแล้วไม่เหลือ \u0000 จึงหลุดจาก targets — เติมหน้าในรายการกลับเข้าไฟล์ของมัน
if (only) for (const f of files) {
  const s16 = f.sha256.slice(0, 16);
  for (const k of only) if (k.startsWith(s16 + '/')) { const p = +k.slice(17); if (!f.targets.includes(p)) f.targets.push(p); }
}
const todo = [];
for (const f of files) for (const p of f.targets) {
  const key = ocrKey(f.sha256, p);
  if (only && !only.has(key)) continue;
  if (fs.existsSync(cachePath(key)) || inFlight.has(key)) continue;
  todo.push({ f, page: p, key });
}
const allPages = files.reduce((s, f) => s + f.targets.length, 0);
const nulCount = files.reduce((s, f) => s + f.nul, 0);
// --targets <ไฟล์.json> = เขียนรายการหน้าที่ยังไม่มีผล Claude ให้ ocr-openthai.py แล้วจบ (ไม่เรียกเครือข่าย ไม่ต้องมีคีย์)
if (args.targets) {
  const list = todo.map((t) => ({ src: t.f.src, sha16: t.f.sha256.slice(0, 16), kind: t.f.kind, page: t.page, nul: !(state[t.f.sha256]?.ocr || []).includes(t.page) && t.f.kind === 'pdf' }));
  fs.writeFileSync(args.targets, JSON.stringify(list));
  process.stdout.write(`เขียน ${list.length} หน้า → ${args.targets}\n`);
  process.exit(0);
}
process.stdout.write(`หน้าที่ต้อง OCR ${allPages} (หน้าว่าง ${allPages - nulCount} · glyph เพี้ยน ${nulCount}) · มีผลแล้ว/กำลังทำ ${allPages - todo.length} · ต้องส่ง ${todo.length}${LIMIT < Infinity ? ' (ส่งแค่ ' + Math.min(LIMIT, todo.length) + ')' : ''}\n`);

// ── สร้างคำขอทีละหน้า: PDF = แยกเป็นไฟล์หน้าเดียวด้วย pdf-lib (ไม่แปลงเป็นรูป — Claude เห็นทั้งภาพและเลเยอร์ข้อความของหน้า) · รูป = ส่งตามเดิม ──
async function buildRequests(items) {
  const out = [];
  const byFile = new Map();
  for (const it of items) { if (!byFile.has(it.f)) byFile.set(it.f, []); byFile.get(it.f).push(it); }
  for (const [f, its] of byFile) {
    const bytes = readBytes(path.join(SRC, f.src));
    let block;
    if (f.kind === 'image') {
      for (const it of its) {
        block = { type: 'image', source: { type: 'base64', media_type: IMG[path.extname(f.src).toLowerCase()], data: bytes.toString('base64') } };
        out.push(reqOf(it, block));
      }
      continue;
    }
    let doc;
    try { doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); } catch (e) { process.stderr.write(`  เปิด ${f.src} ไม่ได้: ${e.message}\n`); continue; }
    for (const it of its) {
      if (it.page > doc.getPageCount()) continue;
      const one = await PDFLib.PDFDocument.create();
      const [pg] = await one.copyPages(doc, [it.page - 1]);
      one.addPage(pg);
      const b64 = Buffer.from(await one.save()).toString('base64');
      out.push(reqOf(it, { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64 } }));
    }
  }
  return out;
}
function reqOf(it, block) {
  const params = { model: MODEL, max_tokens: 16000, thinking: MODELS[MODEL], messages: [{ role: 'user', content: [block, { type: 'text', text: PROMPT }] }] };
  const body = JSON.stringify({ custom_id: it.key.replace('/', '_'), params });
  return { key: it.key, body, bytes: Buffer.byteLength(body) };
}

async function api(method, url, body) {
  const r = await fetch(url.startsWith('http') ? url : base + url, { method, headers: H, body });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`HTTP ${r.status} ${method} ${url.replace(/\?.*/, '')} ${t.slice(0, 300)}`);
  }
  return r;
}

const usage = { in: 0, out: 0 };
const notes = { truncated: [], refused: [], errored: [] };
async function collect(b) {
  const info = await (await api('GET', '/v1/messages/batches/' + b.id)).json();
  if (info.processing_status !== 'ended') { b.counts = info.request_counts; return false; }
  const text = await (await api('GET', info.results_url)).text();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    const key = r.custom_id.replace('_', '/');
    const res = r.result || {};
    if (res.type !== 'succeeded') { failed[key] = res.type + (res.error ? ' ' + JSON.stringify(res.error).slice(0, 200) : ''); notes.errored.push(key); continue; }
    const m = res.message;
    usage.in += (m.usage && m.usage.input_tokens) || 0;
    usage.out += (m.usage && m.usage.output_tokens) || 0;
    if (m.stop_reason === 'refusal') { failed[key] = 'refusal'; notes.refused.push(key); continue; }
    if (m.stop_reason === 'max_tokens') { failed[key] = 'max_tokens'; notes.truncated.push(key); continue; } // ถูกตัด = ไม่ครบ ไม่ยอมรับ
    const t = (m.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    fs.mkdirSync(path.dirname(cachePath(key)), { recursive: true });
    fs.writeFileSync(cachePath(key), cleanOcrText(t));
    delete failed[key];
  }
  b.done = true;
  fs.writeFileSync(failPath, JSON.stringify(failed, null, 1));
  return true;
}

if (args.estimate) {
  const sample = todo.slice(0, 40);
  const reqs = await buildRequests(sample);
  const avg = reqs.length ? reqs.reduce((s, r) => s + r.bytes, 0) / reqs.length : 0;
  const n = todo.length;
  // ประมาณ: หน้าละ ~2,000 token เข้า (ภาพ + prompt) · ~2,500 token ออก (ไทย) — วัดจริงจาก usage หลังลอง --limit
  const cost = n * (2000 * PRICE[0] + 2500 * PRICE[1]) / 1e6 * 0.5;
  process.stdout.write(`ขนาดคำขอเฉลี่ย ${(avg / 1024).toFixed(0)} KB/หน้า · รวม ~${(avg * n / 1048576).toFixed(0)} MB · ${packBatches(todo.map(() => ({ bytes: avg }))).length} ชุด · ค่าใช้จ่ายโดยประมาณ ~$${cost.toFixed(0)} (${MODEL}, Batch)\n`);
  process.exit(0);
}
if (!KEY) die('ต้องตั้ง ANTHROPIC_API_KEY');

// ส่งหน้าที่เหลือเป็นชุด (สร้างคำขอทีละ ~300 หน้า เพื่อไม่ถือ base64 ทั้งหมดในหน่วยความจำ)
const send = todo.slice(0, LIMIT);
for (let i = 0; i < send.length; i += 300) {
  const reqs = await buildRequests(send.slice(i, i + 300));
  for (const group of packBatches(reqs)) {
    const body = '{"requests":[' + group.map((r) => r.body).join(',') + ']}';
    const j = await (await api('POST', '/v1/messages/batches', body)).json();
    batches.push({ id: j.id, model: MODEL, at: new Date().toISOString(), keys: group.map((r) => r.key), done: false });
    saveBatches();
    process.stdout.write(`  ส่งชุด ${j.id} · ${group.length} หน้า · ${(body.length / 1048576).toFixed(1)} MB\n`);
  }
}

// ตามผลทุกชุดที่ยังไม่จบ (ทุก 60 วิ)
for (;;) {
  const open = batches.filter((b) => !b.done);
  if (!open.length) break;
  for (const b of open) { try { await collect(b); } catch (e) { process.stderr.write('  ' + e.message + '\n'); } }
  saveBatches();
  const left = batches.filter((b) => !b.done);
  if (!left.length) break;
  const c = left.reduce((s, b) => s + ((b.counts && b.counts.processing) || 0), 0);
  process.stdout.write(`  รอ ${left.length} ชุด (กำลังทำ ~${c} หน้า) …\n`);
  await new Promise((r) => setTimeout(r, 60000));
}

const cost = (usage.in * PRICE[0] + usage.out * PRICE[1]) / 1e6 * 0.5;
process.stdout.write(`เสร็จ · token เข้า ${usage.in.toLocaleString()} ออก ${usage.out.toLocaleString()} · ~$${cost.toFixed(2)} (รอบนี้)` +
  ` · ถูกตัด ${notes.truncated.length} · ปฏิเสธ ${notes.refused.length} · ผิดพลาด ${notes.errored.length} (ดู ocr/failed.json — รันซ้ำจะส่งหน้าที่ไม่สำเร็จใหม่)\n` +
  'ขั้นต่อไป: รัน build.mjs ซ้ำเพื่อใส่ผล OCR เข้าข้อความ\n');
