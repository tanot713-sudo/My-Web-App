// known-answer ของ tools/law-content/lib.mjs ส่วนข้อความเพี้ยนจากฟอนต์ PDF (แถว 9z) — ข้อความสมมุติ ไม่ใช่เนื้อหาจริง
const { test, expect } = require('@playwright/test');

let L;
test.beforeAll(async () => { L = await import('../tools/law-content/lib.mjs'); });

test('fixGlyphText: นิคหิตที่ไม่มีรหัส + า = ำ (มีวรรณยุกต์คั่นได้) · อย่างอื่นไม่แตะ', () => {
  expect(L.fixGlyphText('อ�านาจ')).toBe('อำนาจ');
  expect(L.fixGlyphText('น�้า ค�่า')).toBe('น้ำ ค่ำ');
  expect(L.fixGlyphText('ก� า')).toBe('ก� า'); // มีช่องว่างคั่น = ไม่แน่ใจ ไม่แก้
  expect(L.fixGlyphText('�า')).toBe('�า'); // ไม่มีพยัญชนะนำ
  expect(L.fixGlyphText('ข้อความปกติ ทำ')).toBe('ข้อความปกติ ทำ');
  expect(L.fixGlyphText(null)).toBe('');
});

test('fixGlyphText: PUA ไทยของ Microsoft (U+F700–F71A) → อักษรจริง · U+F0xx (Symbol/Wingdings) ไม่แตะ', () => {
  expect(L.fixGlyphText('เปน ฟอง หนา อยู ตน เปด ปจจุบน')).toBe('เป็น ฟ้อง หน้า อยู่ ตน์ เปิด ปัจจุบัน');
  expect(L.fixGlyphText('วิญูชน ป ฝก ฝน ฝาย')).toBe('วิญญูชน ปี ฝึก ฝืน ฝ่าย');
  expect(L.fixGlyphText('กา น้า')).toBe('กำ น้ำ');
  expect(L.fixGlyphText(' หัวข้อ')).toBe(' หัวข้อ');
});

test('glitchPages: หน้าที่มี U+0000 / U+FFFD เหลือ / ละตินแทนวรรณยุกต์ ≥ 3', () => {
  const pages = [
    'หน้าปกติ มาตรา 5(1) ทำได้', // 1: ไม่เพี้ยน
    'อ�านาจ', // 2: แก้ได้แน่นอน → ไม่ต้อง OCR
    'ก� า', // 3: FFFD เหลือ
    'ป\u0000น', // 4: NUL
    'ไม8แน8นอน ทรัพย)ซึ่ง', // 5: ละติน 3 จุด
    'ร)ใ ง+ร', // 6: ละติน 2 จุด = ยังไม่นับ
  ];
  expect(L.glitchPages(pages.join('\f'))).toEqual([3, 4, 5]);
  expect(L.glitchPages(pages.join('\f'), { latinMin: 2 })).toEqual([3, 4, 5, 6]);
  expect(L.glitchPages('')).toEqual([]);
  expect(L.glitchPages('ลายน้ำ\u0001\u0002\fปกติ\fเปน\f')).toEqual([1, 4]);
});

test('ocrTargets รวมหน้าว่าง + หน้าเพี้ยน เรียง ไม่ซ้ำ', () => {
  expect(L.ocrTargets('pdf', [4, 1], [3, 4])).toEqual([1, 3, 4]);
  expect(L.ocrTargets('image', [], [])).toEqual([1]);
});
