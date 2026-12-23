// @ts-check
// cad-legacy.js — แปลงแบบ 2 มิติของ cad.html (tanot:cad:autosave) เป็น DXF ของโปรแกรมเต็ม · ฟังก์ชันล้วน ไม่เปิดเบราว์เซอร์
// (เปิดในแอปจริง + คีย์เดิมไม่ถูกแตะ: tests/cad-pro.spec.js "เปิดงานเดิม")
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const L = require('../cad-legacy.js');
const { SAVED } = require('./cad-legacy-sample.js');

const pairs = (text) => { const a = text.split('\r\n'); const o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([Number(a[i]), a[i + 1]]); return o; };
const records = (text) => { const out = []; for (const [c, v] of pairs(text)) { if (c === 0) out.push({ type: v, g: [] }); else out[out.length - 1].g.push([c, v]); } return out; };
const val = (r, c) => { const x = r.g.find((p) => p[0] === c); return x && x[1]; };
const esc = (s) => [...s].map((c) => (c.charCodeAt(0) > 127 ? '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') : c)).join('');

test('hasWork: ว่าง/รูปแบบเสีย = ไม่มีงาน', () => {
  for (const v of [null, undefined, 'x', {}, { entities: [] }, { entities: 'x' }]) expect(L.hasWork(v)).toBe(false);
  expect(L.hasWork(SAVED)).toBe(true);
});

test('ทุกชนิดของ cad.js แปลงได้ · ของเสีย/ชนิดไม่รู้จักถูกนับ ไม่ทิ้งทั้งแบบ', () => {
  const types = new Set([...fs.readFileSync(path.join(__dirname, '..', 'cad.js'), 'utf8').matchAll(/type:\s*'([a-z]+)',\s*layer/g)].map((m) => m[1]));
  const have = new Set(SAVED.entities.map((e) => e.type));
  expect(types.size).toBeGreaterThan(8);
  expect([...types].filter((t) => !have.has(t))).toEqual([]);
  const r = L.toDxf(SAVED);
  expect([r.count, r.skipped]).toEqual([SAVED.entities.length, 0]);
  const bad = L.toDxf({ ...SAVED, entities: [...SAVED.entities, { type: 'zzz', layer: '0' }, { type: 'line', layer: '0', p1: { x: NaN, y: 0 }, p2: { x: 1, y: 1 } }, null] });
  expect([bad.count, bad.skipped]).toEqual([SAVED.entities.length, 3]);
  expect(bad.text).toBe(r.text);
});

test('ข้อความล้วน ASCII · ไทย = \\U+ · ขึ้นบรรทัดในข้อความไม่ทำให้โครงไฟล์พัง', () => {
  const { text } = L.toDxf({ entities: [{ type: 'text', layer: '0', p: { x: 0, y: 0 }, height: 3, text: 'น้ำ\r\n0\nEOF 😀' }] });
  expect(text).toMatch(/^[\x20-\x7e\r\n]*$/);
  const t = records(text).filter((r) => r.type === 'TEXT');
  expect(t).toHaveLength(1);
  expect(val(t[0], 1)).toBe(esc('น้ำ') + ' 0 EOF ?');
});

test('เลเยอร์: ชื่อ สี ปิด ล็อก · โฟลเดอร์ส่งต่อให้ลูก · ชื่อซ้ำแยกได้', () => {
  const rows = records(L.toDxf({
    layers: { 0: { name: 'เลเยอร์ 0', color: null, visible: true }, a: { name: 'ผนัง/1', color: '#2554c7', visible: true, parentId: 'f' }, b: { name: 'ผนัง_1', color: '#cc0000', visible: false }, f: { name: 'กลุ่ม', isFolder: true, visible: true, locked: true } },
    entities: [{ type: 'line', layer: 'b', p1: { x: 0, y: 0 }, p2: { x: 1, y: 0 } }],
  }).text);
  const ly = rows.filter((r) => r.type === 'LAYER').map((r) => [val(r, 2), val(r, 70), val(r, 62), val(r, 420)]);
  expect(ly).toEqual([['0', '0', '7', undefined], [esc('ผนัง_1'), '4', '7', String(0x2554c7)], [esc('ผนัง_1_2'), '0', '-7', String(0xcc0000)]]);
  expect(val(rows.find((r) => r.type === 'LINE'), 8)).toBe(esc('ผนัง_1_2'));
});

test('สปไลน์ตรงกับเส้นที่ cad.js วาด (Catmull-Rom → เบซิเยร์)', () => {
  const P = [{ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 70, y: -10 }, { x: 100, y: 20 }];
  const rec = records(L.toDxf({ entities: [{ type: 'spline', layer: '0', points: P, closed: false }] }).text).find((r) => r.type === 'SPLINE');
  const xs = rec.g.filter((p) => p[0] === 10).map((p) => +p[1]);
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (const i of [0, 1, 2]) for (const t of [0.25, 0.5, 0.9]) {
    const [b0, b1, b2, b3] = xs.slice(i * 3, i * 3 + 4), u = 1 - t;
    const bez = u * u * u * b0 + 3 * u * u * t * b1 + 3 * u * t * t * b2 + t * t * t * b3;
    expect(bez).toBeCloseTo(cr(P[Math.max(0, i - 1)].x, P[i].x, P[i + 1].x, P[Math.min(3, i + 2)].x, t), 4);
  }
});

test('บล็อกสำเร็จรูปตรงกับ BLOCK_LIBRARY ใน cad.js', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'cad.js'), 'utf8');
  const at = src.indexOf('BLOCK_LIBRARY = ');
  const lib = new Function('return (' + src.slice(at + 16, src.indexOf('\n  };', at) + 4) + ')')();
  expect(Object.keys(L.BLOCKS)).toEqual(Object.keys(lib));
  const flat = (v) => JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x));
  for (const k of Object.keys(lib)) expect(JSON.parse(flat(L.BLOCKS[k].entities)), k).toEqual(JSON.parse(flat(lib[k].entities)));
});
