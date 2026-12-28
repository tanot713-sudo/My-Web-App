// @ts-check
// lang-strokes.js — รูปแบบข้อมูล จำนวนตัว และจำนวนขีดที่ถอดจากแหล่งอ้างอิง (ไม่มี DOM/เครือข่าย)
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
require(path.join(ROOT, 'lang-strokes.js'));
/** @type {Record<string, Record<string, {points: number[][]}[]>>} */
const S = /** @type {any} */ (globalThis).LANG_STROKES;
const HTML = fs.readFileSync(path.join(ROOT, 'languages.html'), 'utf8');
// ตัวอักษรที่หน้านี้สอน; ภาษาที่การ์ดเป็นคู่ "Aa" แยกเป็นตัวเดี่ยว
const taught = (id, pair) => {
  const m = HTML.match(new RegExp('<script id="' + id + '-script-data"[^>]*>([\\s\\S]*?)</script>'));
  return [...new Set(JSON.parse(/** @type {any} */ (m)[1]).characters.flatMap((c) => (pair ? [...c.char] : [c.char])))];
};
// ตัวที่ไม่มีหลักฐานลำดับขีด: ต้องไม่มีในไฟล์ (หน้าเว็บใช้แบบลากตามเงาแทน)
const PAIRS = { en: '', my: '', de: '', fr: '', it: '', es: '', pt: '', ru: '' };
const SINGLES = { kr: ['kr', ''], vn: ['vn', ''], in: ['hi', ''], ar: ['ar', ''], mm: ['mm', ''], la: ['la', ''], kh: ['kh', ''] };

test('ทุกขีดเป็นเส้นในกรอบ 0–100 ไม่มีจุดซ้ำติดกัน', () => {
  const bad = [];
  for (const [lang, set] of Object.entries(S)) for (const [ch, strokes] of Object.entries(set)) {
    if (!strokes.length) bad.push(lang + ' ' + ch + ' ไม่มีขีด');
    strokes.forEach((s, k) => {
      const ok = Object.keys(s).join() === 'points' && s.points.length > 1 && s.points.every((p, i) =>
        p.length === 2 && p.every((v) => Number.isFinite(v) && v >= 0 && v <= 100) && !(i && p.join() === s.points[i - 1].join()));
      if (!ok) bad.push(lang + ' ' + ch + ' ขีด ' + (k + 1));
    });
  }
  expect(bad).toEqual([]);
});

test('ครบทุกตัวที่หน้านี้สอน ยกเว้นตัวที่ไม่มีหลักฐาน', () => {
  const check = (lang, chars, missing) => {
    const have = S['lang-' + lang];
    expect(chars.filter((c) => !have[c]).sort().join(''), lang).toBe([...missing].sort().join(''));
    expect(Object.keys(have).filter((c) => !chars.includes(c)), lang).toEqual([]);
  };
  for (const [lang, missing] of Object.entries(PAIRS)) check(lang, taught(lang, true), missing);
  for (const [lang, [id, missing]] of Object.entries(SINGLES)) check(lang, taught(id, false), missing);
});

test('จำนวนขีดตรงกับแหล่งอ้างอิง', () => {
  const n = (lang, spec) => spec.split(' ').forEach((t) => expect(S['lang-' + lang][t.slice(0, -1)].length, lang + ' ' + t).toBe(Number(t.slice(-1))));
  n('en', 'a1 b1 c1 d1 e1 f2 g1 h1 i2 j2 k2 l1 m1 n1 o1 p1 q1 r1 s1 t2 u1 v1 w1 x2 y2 z1');
  n('en', 'A3 B3 C1 D2 E4 F3 G2 H3 I1 J1 K2 L1 M1 N1 O1 P2 Q2 R2 S1 T2 U1 V1 W1 X2 Y2 Z1');
  n('fr', 'é2 ê2 ç2 œ2 É5 Œ5');
  n('de', 'ä3 ö3 Ä5 ß1');
  n('vn', 'a2 ă3 â3 d2 đ3 g2 q2 ê2 ô2 ơ2 ư2');
  n('ru', 'а1 в3 г2 д6 е1 ё3 ж3 з1 и3 й4 И3 Й4 к3 л3 м3 н3 о1 п3 р2 с1 т2 у2 ф2 х2 ц3 ч2 ш4 щ4 ъ3 ы3 ь2 э2 ю3 я3');
  n('kr', 'ㄱ1 ㄴ1 ㄷ2 ㄹ3 ㅁ3 ㅂ4 ㅅ2 ㅇ1 ㅈ2 ㅊ3 ㅋ2 ㅌ3 ㅍ4 ㅎ3 ㄲ2 ㄸ4 ㅃ8 ㅆ4 ㅉ4 ㅏ2 ㅑ3 ㅓ2 ㅕ3 ㅗ2 ㅛ3 ㅜ2 ㅠ3 ㅡ1 ㅣ1 ㅐ3 ㅒ4 ㅔ3 ㅖ4 ㅘ4 ㅙ5 ㅚ3 ㅝ4 ㅞ5 ㅟ3 ㅢ2');
  n('in', 'अ3 आ4 इ2 ई3 उ2 ऊ3 ऋ4 ए3 ऐ4 ओ5 औ6 अं4 अः5 क3 ख3 ग3 घ2 ङ3 च3 छ3 ज4 झ4 ञ4 ट2 ठ2 ड2 ढ2 ण3 त3 थ3 द2 ध3 न3 प3 फ3 ब4 भ4 म3 य3 र2 ल4 व3 श3 ष4 स4 ह3');
  n('ar', 'ا1 ب2 ت3 ث4 ج2 ح1 خ2 د1 ذ2 ر1 ز2 س1 ش4 ط2 ظ3 ع1 غ2 ف2 ق3 ك2 ل1 ن2 و1 ي3 ص1 ض2 م1 ه1');
  n('la', Object.keys(S['lang-la']).map((c) => c + '1').join(' ')); // ลาวเขียนขีดเดียวทุกตัว
  n('kh', 'ក2 ខ1 គ3 ឃ2 ង1 ច2 ឆ2 ជ2 ឈ2 ញ3 ដ2 ឋ1 ឌ1 ឍ1 ណ1 ត2 ថ2 ទ1 ធ2 ន1 ប3 ផ2 ព1 ភ2 ម4 យ2 រ1 ល1 វ1 ស2 ហ2 ឡ2 អ3');
  n('mm', 'က2 ခ1 ဂ1 ဃ2 င1 စ2 ဆ2 ဇ1 ဈ3 ဋ1 ဌ1 ဍ1 ဎ1 တ2 ထ2 ဒ1 ဓ2 န1 ပ1 ဖ1 ဘ2 ယ2 ရ1 လ1 ဝ1 သ2 ဠ1 အ2 ည2 ဏ3 ဗ3 မ3 ဟ3');
});

test('ทิศขีดที่ข้อมูลเดิมผิด: วงกลมทวนเข็ม เสาลากลง ตัว T เริ่มต่างกันตามภาษา', () => {
  const area = (p) => p.reduce((a, q, i) => a + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0); // แกน y ชี้ลง: ลบ = ทวนเข็ม
  const P = (lang, c, i = 0) => S['lang-' + lang][c][i].points;
  for (const [l, c, i] of /** @type {[string, string, number][]} */ ([['en', 'o', 0], ['en', 'O', 0], ['en', 'Q', 0], ['ru', 'О', 0], ['ru', 'ф', 0], ['ru', 'ю', 2], ['kr', 'ㅇ', 0], ['kr', 'ㅎ', 2]])) expect(area(P(l, c, i)), l + c).toBeLessThan(0);
  for (const [l, c] of [['en', 'B'], ['ru', 'Б'], ['ru', 'В'], ['ru', 'я']]) expect(P(l, c)[0][1], l + c).toBeLessThan(P(l, c).slice(-1)[0][1] - 20);
  for (const c of 'ဂငဝထ') expect(area(P('mm', c)), c).toBeGreaterThan(0); // พม่า: วงตามเข็ม
  for (const c of 'ပဖ') expect(area(P('mm', c)), c).toBeLessThan(0);      // ยกเว้นกลุ่มที่เปิดด้านบน
  const tall = (p) => Math.abs(p[0][1] - p.slice(-1)[0][1]) > 20;
  expect(tall(P('en', 'T'))).toBe(true);   // ละติน: เสาก่อน
  expect(tall(P('ru', 'Т'))).toBe(false);  // รัสเซีย: คานก่อน
  for (const c of 'ИиЙй') { // เสา เสา แล้วเส้นเฉียงขึ้นจากซ้ายล่าง
    const q = P('ru', c, 2);
    expect(q[0][0] < q[1][0] && q[0][1] > q[1][1], c).toBe(true);
  }
  const dot = (q) => q.length === 2 && Math.abs(q[0][0] - q[1][0]) < 1 && Math.abs(q[0][1] - q[1][1]) < 1;
  const head = Object.keys(S['lang-in']).filter((c) => { // ฮินดี: เส้นบนเป็นขีดสุดท้าย (ก่อนจุด) ซ้ายไปขวา
    const p = S['lang-in'][c].map((s) => s.points).filter((q) => !dot(q)).slice(-1)[0];
    return !(p.length === 2 && p[0][1] === p[1][1] && p[1][0] - p[0][0] > 15);
  });
  expect(head).toEqual([]);
  // จุดเขียนหลังตัวเสมอ (ฮินดี อาหรับ)
  const early = ['in', 'ar'].flatMap((l) => Object.keys(S['lang-' + l]).filter((c) => {
    const d = S['lang-' + l][c].map((s) => dot(s.points));
    return d.includes(true) && d.slice(d.indexOf(true)).includes(false);
  }));
  expect(early).toEqual([]);
  // ลาว: ทิศหัว (วงแรก) และเขมร: ขาซ้ายของ ក ลากขึ้น หยักบนเป็นขีดหลัง
  const ring = (c) => area(P('la', c).slice(0, 9));
  for (const c of 'ກຂຄງຈສຊດຕຖທນບປພຟລຫ') expect(ring(c), c).toBeGreaterThan(0);
  for (const c of 'ຍຜຢມຣວອຮ') expect(ring(c), c).toBeLessThan(0);
  expect(P('kh', 'ក')[0][1]).toBeGreaterThan(P('kh', 'ក', 1)[0][1] + 20);
  for (const c of 'فقو') expect(area(P('ar', c).slice(0, P('ar', c).length >> 1)), c).toBeGreaterThan(0); // หัวตามเข็ม
  for (const c of 'بتثدرسلني') expect(P('ar', c)[0][0], c).toBeGreaterThan(P('ar', c).slice(-1)[0][0]); // ขวาไปซ้าย
});
