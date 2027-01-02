/* /api/files — เก็บไฟล์แนบใน R2 (bucket tanot-files, binding FILES) + ดัชนีใน D1 ตาราง files (migrations/0001_init.sql)
   POST   /api/files?ns=<ns>&ref=<รหัสรายการเจ้าของ>&name=<ชื่อไฟล์>   body = ไบต์ของไฟล์ (Content-Type = mime)  → { id, name, size, mime }
   GET    /api/files?id=<id>                                          → ตัวไฟล์ (?download=1 บังคับดาวน์โหลด)
   DELETE /api/files?id=<id>                                          → { ok:true }  (ลบจาก R2 + ตั้ง deleted=1)
   GET    /api/files?ns=law&latest=<ref>                              → { id, name, size, mime, created_at } ของไฟล์ล่าสุดที่ ref นั้น (เฉพาะ ns ใน LATEST_NS)
   ns ที่รองรับ: insurance, maintenance, health, receipts, compare, slides, recipes, car, images (ภาพจาก /api/ai/image) · ชนิดไฟล์: PDF และรูปภาพ · ขนาดสูงสุด 15 MiB
   ns law (ROADMAP แถว 9h — เนื้อหาเรียนกฎหมายส่วนตัว, docs/law-classroom-design.md 5.6): รับเฉพาะข้อความที่บีบแล้ว application/gzip
     · ns eng = เนื้อหาห้องเรียนวิศวกรรม (docs/rules/engineering.md) กฎเดียวกับ law
     (ตรวจไบต์ 1f 8b ด้วย) — ไม่รับ PDF/รูป (เจ้าของเลือกขึ้นแค่ข้อความ) · ns อื่นไม่รับ gzip · ส่งกลับเป็น gzip ตามที่เก็บ (เบราว์เซอร์แตกเอง)
   ns business: ชุดเนื้อหาห้องเรียนธุรกิจ (ref 'pack', อัปโหลดจากปุ่มนำเข้าใน classroom-business.html — biz-content.js) กติกา gzip เดียวกับ law
   ด่าน Access JWT อยู่ที่ _middleware.js แล้ว — ที่นี่ไม่เชื่อชื่อไฟล์/ชนิดจากผู้ใช้เกินจำเป็น:
   key ใน R2 สร้างจาก ns + uuid เอง (ไม่เอาชื่อไฟล์ไปต่อเป็นพาธ), ชนิดต้องอยู่ใน allowlist, ตอนส่งกลับใส่ nosniff + CSP sandbox */

import { putFile } from '../_lib/files.js';

const MAX_BYTES = 15 * 1024 * 1024;
const NAMESPACES = ['insurance', 'maintenance', 'health', 'receipts', 'compare', 'slides', 'recipes', 'car', 'images', 'law', 'business', 'eng'];
const MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'];
// ns ที่มีชุดชนิดไฟล์ของตัวเอง (แทน MIMES ไม่ใช่เพิ่ม) — law/business/eng = ข้อความบีบ .json.gz / .txt.gz เท่านั้น
const NS_MIMES = { law: ['application/gzip'], business: ['application/gzip'], eng: ['application/gzip'] };
// ns ที่ถามหาไฟล์ล่าสุดตาม ref ได้ (?latest=) — law/eng ใช้หาไฟล์ดัชนี (ref 'index') ที่สคริปต์ในเครื่องอัปโหลด
const LATEST_NS = ['law', 'business', 'eng'];
const isGzip = (b) => b.byteLength > 2 && b[0] === 0x1f && b[1] === 0x8b;

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function ready(env, request) {
  // คำขอเขียน/ลบต้องมาจากหน้าของเราเอง (Origin ตรงโดเมน) — กัน CSRF จากเว็บอื่นที่อาศัยคุกกี้ Access ของผู้ใช้
  const origin = request.headers.get('Origin');
  if (request.method !== 'GET' && origin && origin !== new URL(request.url).origin) return json(403, { error: 'Forbidden origin' });
  if (!env.FILES) return json(500, { error: 'R2 binding FILES missing' });
  if (!env.DB) return json(500, { error: 'D1 binding DB missing' });
  return null;
}

export async function onRequestPost({ request, env }) {
  const bad = ready(env, request);
  if (bad) return bad;
  const url = new URL(request.url);
  const ns = url.searchParams.get('ns') || '';
  const ref = (url.searchParams.get('ref') || '').slice(0, 128);
  if (!NAMESPACES.includes(ns)) return json(400, { error: 'ns ไม่ถูกต้อง' });
  if (!ref) return json(400, { error: 'ต้องระบุ ref' });
  const mime = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const gz = !!NS_MIMES[ns];
  if (!(NS_MIMES[ns] || MIMES).includes(mime)) return json(415, { error: gz ? 'รองรับเฉพาะข้อความที่บีบแล้ว (.gz)' : 'รองรับเฉพาะ PDF และรูปภาพ' });
  const declared = parseInt(request.headers.get('Content-Length') || '0', 10);
  if (declared > MAX_BYTES) return json(413, { error: 'ไฟล์ใหญ่เกิน 15 MB' });

  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) return json(400, { error: 'ไฟล์ว่าง' });
  if (bytes.byteLength > MAX_BYTES) return json(413, { error: 'ไฟล์ใหญ่เกิน 15 MB' });
  if (gz && !isGzip(new Uint8Array(bytes))) return json(415, { error: 'รองรับเฉพาะข้อความที่บีบแล้ว (.gz)' });

  try {
    return json(200, await putFile(env, { ns, ref, name: url.searchParams.get('name'), mime, bytes }));
  } catch (e) {
    return json(500, { error: 'บันทึกดัชนีไฟล์ไม่สำเร็จ' });
  }
}

async function findRow(env, id) {
  if (!id) return null;
  return env.DB.prepare('SELECT id, r2_key, name, mime, size FROM files WHERE id = ?1 AND deleted = 0').bind(id).first();
}

export async function onRequestGet({ request, env }) {
  const bad = ready(env, request);
  if (bad) return bad;
  const url = new URL(request.url);
  if (url.searchParams.has('latest')) {
    const ns = url.searchParams.get('ns') || '', ref = url.searchParams.get('latest') || '';
    if (!LATEST_NS.includes(ns) || !ref || ref.length > 128) return json(400, { error: 'ns/ref ไม่ถูกต้อง' });
    const r = await env.DB.prepare(
      'SELECT id, name, size, mime, created_at FROM files WHERE ns = ?1 AND ref_id = ?2 AND deleted = 0 ORDER BY created_at DESC, rowid DESC LIMIT 1'
    ).bind(ns, ref).first();
    return r ? json(200, r) : json(404, { error: 'ไม่พบไฟล์' });
  }
  const row = await findRow(env, url.searchParams.get('id'));
  if (!row) return json(404, { error: 'ไม่พบไฟล์' });
  const obj = await env.FILES.get(row.r2_key);
  if (!obj) return json(404, { error: 'ไม่พบไฟล์' });
  const disp = url.searchParams.get('download') === '1' ? 'attachment' : 'inline';
  return new Response(obj.body, {
    headers: {
      'Content-Type': row.mime || 'application/octet-stream',
      'Content-Length': String(row.size),
      'Content-Disposition': disp + "; filename*=UTF-8''" + encodeURIComponent(row.name),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
      'Cache-Control': 'private, max-age=0, must-revalidate',
    },
  });
}

export async function onRequestDelete({ request, env }) {
  const bad = ready(env, request);
  if (bad) return bad;
  const row = await findRow(env, new URL(request.url).searchParams.get('id'));
  if (!row) return json(404, { error: 'ไม่พบไฟล์' });
  await env.FILES.delete(row.r2_key);
  await env.DB.prepare('UPDATE files SET deleted = 1 WHERE id = ?1').bind(row.id).run();
  return json(200, { ok: true });
}
