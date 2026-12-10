/* เนื้อหาที่อิงแหล่งภายนอกซึ่งไม่เก็บใน repo (public) — อ่านจาก R2 `FILES` ตาม id ที่อนุญาตเท่านั้น
   ผ่าน _middleware.js (Access) มาแล้ว · GET อย่างเดียว · id นอกรายการ = 404 (ไม่ใช่ตัวอ่าน R2 ทั่วไป)
   อัปโหลด/อัปเดตเนื้อหา: เจ้าของวางไฟล์ JSON ที่คีย์ตามตาราง (ดู content-private/README ในเครื่อง) */
const ITEMS = {
  'coding-extra': 'content/coding-extra.json',
};

function err(status, code) {
  return new Response(JSON.stringify({ error: code, code }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!Object.prototype.hasOwnProperty.call(ITEMS, id)) return err(404, 'unknown');
  if (!env.FILES) return err(503, 'storage');
  const obj = await env.FILES.get(ITEMS[id]);
  if (!obj) return err(404, 'missing');
  return new Response(obj.body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
