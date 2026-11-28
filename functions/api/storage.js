/* /api/storage — พื้นที่ R2 ที่ใช้ (อ่านอย่างเดียว · ROADMAP แถว 9h, หน้า data.html)
   GET /api/storage → { ns: [{ ns, files, bytes }], total: { files, bytes } }
   นับจากดัชนี D1 ตาราง files (ไฟล์ที่ยังไม่ลบ) — ไม่ list bucket (ไม่เปลือง Class B) · ไม่รวมสำรอง D1 (backups/d1/) ที่ scheduler เขียนลง R2 ตรง
   ด่าน Access JWT อยู่ที่ _middleware.js แล้ว */

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ env }) {
  if (!env.DB) return json(500, { error: 'D1 binding DB missing' });
  const r = await env.DB.prepare(
    "SELECT COALESCE(ns, '') AS ns, COUNT(*) AS files, COALESCE(SUM(size), 0) AS bytes FROM files WHERE deleted = 0 GROUP BY ns ORDER BY bytes DESC"
  ).all();
  const ns = (r.results || []).map((x) => ({ ns: String(x.ns), files: +x.files || 0, bytes: +x.bytes || 0 }));
  const total = ns.reduce((t, x) => ({ files: t.files + x.files, bytes: t.bytes + x.bytes }), { files: 0, bytes: 0 });
  return json(200, { ns, total });
}
