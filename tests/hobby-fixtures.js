// ข้อมูลตัวอย่าง + สถานะที่เปิดของ hobby-audit.spec.js (งานแก้ธีม รอบ 7B: งานอดิเรก + ตั้งค่า)
//   music · sports · cooking · coding · typing · image-gen · notifications · data · credits
// targets(h) คืน [{ page, seed, init, route, wait, user, skipSel, overlay, states, ignoreErrors }] — โครงเดียวกับ edu-fixtures.js
// ทุก selector ในสถานะต้องไม่พึ่งข้อความไทย (spec รันซ้ำด้วย ome:lang=en) — ใช้ id / class / data-*
const ALLOW = [
  // หน้าทำอาหารมีธีมโต๊ะไม้ของตัวเอง (เจ้าของสั่ง 2026-12-23, docs/rules/cooking.md): ปุ่มที่เป็นภาพ/จุดแตะบนภาพ และหัวข้อฟอนต์ป้าย Pattaya
  { page: /^cooking\.html$/, metric: 'nonCentral', sel: /button\.(gr|dish|card\.game|tm|hot|opt)\b/ },
  { page: /^cooking\.html$/, metric: 'mobileFont', sel: /(> h[12]|#[rs]DlgTitle)$/ },
  // แถบผลตรวจ+ปุ่มของหน้าบทเรียนโค้ดตรึงล่างจอ (แบบที่เจ้าของเลือก 2027-01-02) — ช่องโค้ดจึงเลื่อนลอดใต้แถบได้ ไม่ใช่ปุ่มชิดกัน
  { page: /^coding\.html/, metric: 'mobileCrowd', sel: /#codeTextarea.*#(run|next|hint|solution)Btn/ }
];
const NOW = new Date('2026-10-03T03:00:00Z').getTime();
const DAY = 86400000;

/* ───────── หน้าเรียนแบบแทร็ก (sports · cooking · coding) ───────── */
const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
/* PNG RGB w×h: พื้นสีเรียบ + สี่เหลี่ยมกลาง (ภาพไอคอนสำหรับ "พื้นโปร่ง"/"ลบพื้นหลัง") — เข้ารหัสเองด้วย zlib */
function iconPng(w, h) {
  const zlib = require('zlib');
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inside = x > w / 4 && x < w * 3 / 4 && y > h / 4 && y < h * 3 / 4, o = y * (w * 3 + 1) + 1 + x * 3;
    raw[o] = inside ? 250 : 42; raw[o + 1] = inside ? 200 : 111; raw[o + 2] = inside ? 20 : 219;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/* transformers.js ตัวหลอกของ "ลบพื้นหลัง" — โหมดถามจาก /__cutmode ทุกครั้งที่สร้าง pipeline (ok | missing) · ผล = ครึ่งซ้ายโปร่ง */
const FAKE_BG = `
export const env = { backends: { onnx: { wasm: {} } } };
export class RawImage {
  constructor(d, w, h, c) { this.data = d; this.width = w; this.height = h; this.channels = c; }
  static async fromBlob(b) { const bmp = await createImageBitmap(b); const c = new OffscreenCanvas(bmp.width, bmp.height); const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return new RawImage(g.getImageData(0, 0, bmp.width, bmp.height).data, bmp.width, bmp.height, 4); }
}
export async function pipeline(task, model, o) {
  const mode = await (await fetch('/__cutmode')).text();
  if (mode === 'missing') throw new Error('Could not locate file: "onnx/model.onnx" (404)');
  if (o.progress_callback) { o.progress_callback({ status: 'progress', file: 'onnx/model.onnx', loaded: 60e6, total: 224e6 }); await new Promise((r) => setTimeout(r, 300)); }
  return async (img) => { const d = new Uint8ClampedArray(img.data); for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width / 2; x++) d[(y * img.width + x) * 4 + 3] = 0; return new RawImage(d, img.width, img.height, 4); };
}`;

/** เติมความคืบหน้าทุกบท + XP/สตรีค/เหรียญตรา แล้วโหลดหน้าใหม่ — ใช้ฟังก์ชัน global ของหน้า (TRACKS/progressKey/saveProgress) */
function lessonWait(prefix, opts) {
  return async (p) => {
    await p.evaluate(([prefix, opts]) => {
      const prog = {};
      TRACKS.forEach((tr, ti) => {
        const n = opts.coding ? tr.exercises.length + 1 : tr.items.length;
        for (let i = 0; i < n; i++) if (opts.leave == null || ti !== opts.leave.track || i < opts.leave.item) prog[progressKey(tr.id, i)] = 1;
      });
      saveProgress(prog);
      localStorage.setItem('tanot:' + prefix + ':xp', '1450');
      localStorage.setItem('tanot:' + prefix + ':streak', JSON.stringify({ count: 9, lastDate: '2026-10-03' }));
      localStorage.setItem('tanot:' + prefix + ':badges', JSON.stringify(typeof BADGE_DEFS !== 'undefined' ? BADGE_DEFS.map((b) => b.id) : []));
    }, [prefix, opts || {}]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('nav.ome-nav', { timeout: 30000 });
    await p.waitForTimeout(600);
  };
}

/** เลือกแทร็กที่ index (จากรายการในเมนู) */
const pickTrack = (h, idx) => async (p) => {
  await h.dom(p, '#trackMenuBtn'); await h.settle(p, 150);
  await p.evaluate((i) => { document.querySelectorAll('#trackMenuList button')[i].click(); }, idx);
  await h.settle(p, 250);
};
const pickItem = (h, j) => async (p) => {
  await p.evaluate((i) => { const b = document.querySelector('#itemNav [data-item="' + i + '"]'); if (b) b.click(); }, j);
  await h.settle(p, 250);
};

function lessonStates(h, tracks, itemsOf) {
  const states = [['base', async () => {}], ['menu-open', async (p) => { await h.dom(p, '#trackMenuBtn'); await h.settle(p, 200); }]];
  tracks.forEach((ti) => {
    states.push([`track-${ti}`, pickTrack(h, ti)]);
    (itemsOf(ti) || [1]).forEach((j) => states.push([`track-${ti}-item-${j}`, pickItem(h, j)]));
  });
  states.push(['menu-open-2', async (p) => { await h.dom(p, '#trackMenuBtn'); await h.settle(p, 200); }]);
  states.push(['close', async (p) => { await p.mouse.click(5, 300).catch(() => {}); await h.settle(p, 150); }]);
  return states;
}

function musicGame(h) {
  const C = require('../music-core.js'), CODE = { c: 'KeyA', d: 'KeyS', e: 'KeyD', f: 'KeyF', g: 'KeyG', a: 'KeyH', b: 'KeyJ', C: 'KeyK' };
  const go = (k) => async (p) => { await h.closeAll(p); await p.evaluate((x) => { location.hash = x; }, k); await h.settle(p, 250); };
  const keys = (codes) => (p) => p.evaluate((list) => { for (const code of list) { document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } }, codes);
  const tune = C.parse(C.STAGES[1].tune).map((n) => CODE[n.p]), read = async (p) => { await go('')(p); await go('s02')(p); await h.dom(p, '#skip'); await h.dom(p, '#steps [data-v=read]'); await h.settle(p, 200); };
  const states = [['home', async () => {}], ['home-pick', async (p) => { await h.dom(p, '.mu-st[data-i="4"]'); await h.settle(p, 150); }], ['settings', async (p) => { await h.dom(p, '#settings'); await h.settle(p, 200); }]];
  ['room', 'light', 'stage'].forEach((l) => { states.push(['look-' + l, async (p) => { await go('')(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 250); }]); states.push(['free-' + l, go('free')]); states.push(['settings-' + l, async (p) => { await h.dom(p, '#settings'); await h.settle(p, 200); }]);
    states.push(['done-' + l, async (p) => { await read(p); await keys(['KeyK', ...tune])(p); await h.settle(p, 1100); }]); });
  states.push(['warmup', async (p) => { await go('')(p); await go('s03')(p); }], ['listen', async (p) => { await read(p); await h.dom(p, '#steps [data-v=listen]'); await h.settle(p, 300); }], ['follow', async (p) => { await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }]);
  states.push(['read-wrong', async (p) => { await read(p); await keys(['KeyA', 'KeyK', 'KeyK'])(p); await h.settle(p, 200); }], ['failed', async (p) => { await read(p); await keys(tune.flatMap((c) => ['KeyK', c]))(p); await h.settle(p, 1100); }], ['drill', async (p) => { await h.dom(p, '#dDrill'); await h.settle(p, 250); }], ['quick', go('quick')]);
  const track = (k) => async (p) => { await go('')(p); await h.dom(p, `#kinds [data-v=${k}]`); await h.settle(p, 200); };
  ['room', 'light', 'stage'].forEach((l) => { states.push(['drums-home-' + l, async (p) => { await track('drums')(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], ['drums-follow-' + l, async (p) => { await go('d01')(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }], ['drums-free-' + l, async (p) => { await go('free')(p); await h.dom(p, '#metroOn'); await h.settle(p, 200); }], ['lag-' + l, async (p) => { await h.dom(p, '#settings'); await h.dom(p, '#goLag'); await h.settle(p, 200); }]); });
  states.push(['kinds-open', async (p) => { await go('')(p); await h.dom(p, '#kindBtn'); await h.settle(p, 200); }]);
  ['thai', 'light', 'stage', 'room'].forEach((l) => { states.push(['ranat-home-' + l, async (p) => { await track('ranat')(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], ['ranat-follow-' + l, async (p) => { await go('r01')(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 200); }], ['ranat-free-' + l, go('free')], ['ranat-settings-' + l, async (p) => { await h.dom(p, '#settings'); await h.settle(p, 200); }],
    ['thai-home-' + l, track('thai')], ['thai-follow-' + l, async (p) => { await go('t01')(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }], ['thai-free-' + l, go('free')]); });
  ['khong', 'khim'].forEach((k) => ['thai', 'light'].forEach((l) => { states.push([k + '-home-' + l, async (p) => { await track(k)(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], [k + '-follow-' + l, async (p) => { await go(k === 'khim' ? 'k01' : 'g01')(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 200); }], [k + '-free-' + l, go('free')]); }));
  ['guitar', 'uke'].forEach((k) => ['light', 'stage'].forEach((l) => { states.push([k + '-home-' + l, async (p) => { await track(k)(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], [k + '-follow-' + l, async (p) => { await go(k === 'uke' ? 'u01' : 'c01')(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }], [k + '-free-' + l, go('free')], [k + '-ear-' + l, go('ear')]); }));
  [['piano2', 'h06'], ['marimba', 'm07'], ['pong', 'p04'], ['jakhe', 'j05'], ['bass', 'b02']].forEach(([k, id]) => ['light', k === 'pong' || k === 'jakhe' ? 'thai' : 'stage'].forEach((l) => { states.push([k + '-home-' + l, async (p) => { await track(k)(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], [k + '-follow-' + l, async (p) => { await go(id)(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }]); if (k !== 'piano2') states.push([k + '-free-' + l, go('free')]); }));
  [['violin', 'v03'], ['duang', 'x02'], ['khlui', 'f02'], ['khaen', 'n05']].forEach(([k, id]) => ['light', k === 'violin' ? 'stage' : 'thai'].forEach((l) => { states.push([k + '-home-' + l, async (p) => { await track(k)(p); await h.dom(p, `#sLook [data-v=${l}]`); await h.settle(p, 200); }], [k + '-follow-' + l, async (p) => { await go(id)(p); await h.dom(p, '#steps [data-v=follow]'); await h.settle(p, 300); }], [k + '-free-' + l, go('free')], [k + '-settings-' + l, async (p) => { await h.dom(p, '#settings'); await h.settle(p, 200); }]); if (k === 'violin' || k === 'duang') states.push([k + '-tune-' + l, async (p) => { await h.dom(p, '#goTune'); await h.settle(p, 250); }]); }));
  [['piano', 'light'], ['piano', 'stage'], ['ranat', 'thai'], ['ranat', 'light']].forEach(([k, l]) => { states.push([`make-${k}-${l}`, async (p) => { await track(k)(p); await h.dom(p, `#sLook [data-v=${l}]`); await go('make')(p); await keys(['KeyS', 'KeyD', 'KeyF'])(p); await h.settle(p, 200); }], [`songs-${k}-${l}`, async (p) => { await h.dom(p, '#mSongs'); await h.settle(p, 200); }]); });
  states.push(['takes', async (p) => { await go('free')(p); await h.dom(p, '#takes'); await h.settle(p, 200); }]);
  states.push(['ranat-octave', async (p) => { await track('ranat')(p); await go('r07')(p); await h.settle(p, 200); }], ['piano-again', track('piano')]);
  return { page: 'music.html', states, seed: { 'tanot:music:play': { s01: { good: 14, total: 14, pass: true, at: NOW - DAY }, s02: { good: 12, total: 13, pass: true, at: NOW - DAY }, ...Object.fromEntries('r01 r02 r03 r04 r05 r06 h01 h02 h03 h04 h05 m01 m02 m03 m04 m05 m06 p01 p02 p03 j01 j02 j03 j04 b01 v01 v02 x01 f01 n01 n02 n03 n04'.split(' ').map((k) => [k, { good: 9, total: 10, pass: true, at: NOW - DAY }])), quick: { n: 21, day: '2026-10-02', at: NOW - DAY } }, 'tanot:music:takes': [{ id: 'a1', kind: 'piano', at: NOW - DAY, len: 75, ev: [[0, 60], [300, -60]] }, { id: 'a2', kind: 'guitar', at: NOW, len: 34, ev: [[0, 103]] }], 'tanot:music:notes': { e: { hit: 6, miss: 9, at: NOW - DAY } } } };
}

function sports(h) {
  const log = [
    { id: 'sports:w1', at: NOW - 2 * 3600e3, date: '2026-10-03', kind: 'วิ่ง', minutes: 35, kcal: 320, distanceKm: 5.2, source: 'sports', ref: 'w1' },
    { id: 'sports:w2', at: NOW - DAY, date: '2026-10-02', kind: 'Football', minutes: 60, kcal: 540, source: 'sports', ref: 'w2' },
    { id: 'sports:w3', at: NOW - 2 * DAY, date: '2026-10-01', kind: 'Pickleball', minutes: 45, source: 'sports', ref: 'w3' }
  ];
  const at = (hash, wait) => async (p) => { await p.evaluate((x) => { location.hash = x; }, hash); await p.waitForSelector(wait, { timeout: 30000 }); await h.settle(p, 400); };
  const states = ['football', 'judo/4', 'tennis/2'].map((x) => [x, at(x, '#screen.ready')]);
  states.push(['text', async (p) => { await p.evaluate(() => { document.getElementById('fullText').open = true; }); await h.settle(p, 200); }]);
  states.push(['game', async (p) => { await h.dom(p, '#playBtn'); await h.settle(p, 300); await h.dom(p, '#gGo'); await p.waitForSelector('.pl-score', { timeout: 30000 }); await p.waitForFunction(() => document.getElementById('gPanel').hidden); await h.dom(p, '#gPause'); await h.settle(p, 200); }]);
  states.push(['hub', at('', '#hub .sp-card')]);
  states.push(['log-edit', async (p) => { await p.evaluate(() => document.querySelector('#logList .list-row').click()); await h.settle(p, 300); }]);
  states.push(['log-error', async (p) => { await p.fill('#logMin', ''); await h.dom(p, '#logSave'); await h.settle(p, 250); }]);
  states.push(['log-other', async (p) => { await p.selectOption('#logKind', 'other').catch(() => {}); await h.settle(p, 250); }]);
  states.push(['log-cancel', async (p) => { await h.dom(p, '#logCancel'); await h.settle(p, 250); }]);
  return {
    page: 'sports.html', overlay: '#game:not([hidden])',
    seed: { 'tanot:health:workouts': log, 'tanot:health:vitals': [{ id: 'v1', at: NOW - DAY, date: '2026-10-02', kind: 'weight', value: 70 }] },
    wait: async (p) => { await p.waitForSelector('#hub .sp-card'); }, states
  };
}

function codingProgress() {
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'coding.js'), 'utf8');
  const a = src.indexOf('var TRACKS = ['), b = src.indexOf('\n];', a) + 3;
  const TR = new Function(src.slice(a, b) + '; return TRACKS;')(), prog = {};
  TR.forEach((tr) => { for (let i = 0; i <= tr.exercises.length; i++) prog[tr.id + '::' + i] = 1; });
  return prog;
}

function coding(h) {
  const states = lessonStates(h, [0, 6, 11, 19], () => [0, 1, 2]);
  states.push(['run-js', async (p) => { await pickTrack(h, 0)(p); await pickItem(h, 1)(p); await h.dom(p, '#runBtn'); await h.settle(p, 900); }]);
  states.push(['run-html', async (p) => { await pickTrack(h, 6)(p); await pickItem(h, 1)(p); await h.dom(p, '#runBtn'); await h.settle(p, 900); }]);
  /* รันไม่ผ่าน 3 ครั้ง → ปุ่ม "ดูเฉลย" โผล่ข้างแถวปุ่ม */
  states.push(['solution-btn', async (p) => { await pickTrack(h, 0)(p); await pickItem(h, 1)(p); for (let i = 0; i < 3; i++) { await h.dom(p, '#runBtn'); await h.settle(p, 500); } }]);
  return {
    page: 'coding.html', overlay: '#trackMenuPanel.open', states,
    seed: { 'tanot:coding:progress': codingProgress(), 'tanot:coding:xp': '1450', 'tanot:coding:streak': { count: 9, lastDate: '2026-10-03' } },
    ignoreErrors: /Failed to read the 'serviceWorker'|codemirror|Failed to load resource/
  };
}

function cooking(h) {
  const WEEK = '2026-09-28';
  const ing = (name, qty, unit, cat) => ({ name, qty, unit, cat });
  const recipes = [
    { id: 'r1', name: 'Pad Kra Pao', servings: 2, ingredients: [ing('Chicken mince', 300, 'g', 'meat'), ing('Holy basil', 1, 'cup', 'veg'), ing('Soy sauce', 2, 'tbsp', 'sauce'), ing('Rice', 400, 'g', 'dry')], steps: ['Stir-fry garlic and chilli.', 'Add chicken and sauces.', 'Toss in basil.'], tags: ['quick', 'spicy'], photo: null, createdAt: NOW - 9 * DAY, updatedAt: NOW - 9 * DAY },
    { id: 'r2', name: 'Omelette Rice', servings: 1, ingredients: [ing('Egg', 3, 'pcs', 'meat'), ing('Rice', 200, 'g', 'dry'), ing('Ketchup', 1, 'tbsp', 'sauce')], steps: ['Beat eggs.', 'Cook and serve over rice.'], tags: ['breakfast'], photo: null, createdAt: NOW - 8 * DAY, updatedAt: NOW - 8 * DAY },
    { id: 'r3', name: 'Green Salad', servings: 2, ingredients: [ing('Lettuce', 1, 'head', 'veg'), ing('Tomato', 2, 'pcs', 'veg'), ing('Olive oil', 1, 'tbsp', 'sauce')], steps: ['Chop and toss.'], tags: ['light'], photo: null, createdAt: NOW - 7 * DAY, updatedAt: NOW - 7 * DAY }
  ];
  const plan = { id: 'week-' + WEEK, week: WEEK, slots: {
    '0:b': { recipeId: 'r2', servings: 1 }, '0:l': { recipeId: 'r3', servings: 2 }, '0:d': { recipeId: 'r1', servings: 2 },
    '1:l': { recipeId: 'r1', servings: 2 }, '2:d': { recipeId: 'r3', servings: 2 }, '4:b': { recipeId: 'r2', servings: 1 }, '5:d': { recipeId: 'r1', servings: 4 }
  }, done: { '0:b': NOW - 5 * DAY }, awarded: { '0:b': NOW - 5 * DAY }, updatedAt: NOW - DAY };
  const shop = { id: 'shop-' + WEEK, week: WEEK, name: 'Week', lines: [
    { id: 'l1', name: 'Chicken mince', qty: 900, unit: 'g', cat: 'meat' }, { id: 'l2', name: 'Rice', qty: 1.2, unit: 'kg', cat: 'dry' },
    { id: 'l3', name: 'Lettuce', qty: 2, unit: 'head', cat: 'veg' }, { id: 'l4', name: 'Soy sauce', qty: 6, unit: 'tbsp', cat: 'sauce' }, { id: 'l5', name: 'Egg', qty: 6, unit: 'pcs', cat: 'meat' }
  ], createdAt: NOW - DAY, updatedAt: NOW - DAY };
  const ticks = { id: 'shop-' + WEEK + '|t|dev1', kind: 'ticks', listId: 'shop-' + WEEK, dev: 'dev1', lines: { l1: { c: [true, NOW], p: [120, NOW] }, l2: { p: [65, NOW] }, l3: { c: [true, NOW] } } };
  const tab = (m) => async (p) => { await h.dom(p, `#planTabs [data-mode="${m}"]`); await h.settle(p, 350); };
  const act = (a, extra) => async (p) => { await p.evaluate(([a, extra]) => { const e = document.querySelector(`#planRoot [data-act="${a}"]${extra || ''}`); if (e) e.click(); }, [a, extra]); await h.settle(p, 350); };
  const closeDlg = async (p) => { await h.closeAll(p); await h.settle(p, 200); };
  const ck = (sel) => async (p) => { await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); }, sel); await h.settle(p, 350); };
  const states = [
    ['kitchen', async () => {}], ['kitchen-dish', ck('[data-dish="seed-kaprao"]')], ['kitchen-dish-close', ck('#dish [data-x]')],
    ['cook-prep', ck('.hero [data-cook]')], ['cook-step', ck('#cook [data-go="1"]')], ['cook-quit', ck('#cook [data-quit]')],
    ['cook-guide-open', ck('[data-dish="seed-kaprao"]')], ['cook-guide-prep', ck('#dish [data-cook]')], ['cook-guide-1', ck('#cook [data-go="1"]')], ['cook-guide-2', ck('#cook [data-go="1"]')], ['cook-guide-timer', ck('#cook [data-timer]')], ['cook-guide-bad', ck('#cook [data-bad="1"]')],
    ['cook-fin', async (p) => { for (let i = 0; i < 5; i++) await ck('#cook footer [data-go="1"]')(p); }], ['cook-fin-quit', ck('#cook [data-quit]')],
    ['gear', ck('[data-gear="pan"]')], ['gear-no', ck('#gear [data-ga="1"]')], ['gear-ok', ck('#gear [data-ga="0"]')], ['gear-pick', ck('#gear [data-gn]')], ['gear-quit', ck('#gear [data-gx]')],
    ['game-order', ck('[data-game="order"]')], ['game-order-no', ck('#game [data-pick="3"]')], ['game-order-close', ck('#game [data-x]')], ['game-taste', ck('[data-game="taste"]')], ['game-taste-mix', ck('#game [data-mix="0"]')], ['game-taste-close', ck('#game [data-x]')],
    ['tab-lessons-open', tab('lessons')], ['reel-pause', async (p) => { await p.click('.reel [data-r="0"]'); await h.settle(p, 200); }], ['reel-tags', async (p) => { for (let i = 0; i < 5; i++) await p.click('.reel [data-r="1"]'); await h.settle(p, 400); }], ['reel-full', async (p) => { await p.click('#instructionsBox summary'); await h.settle(p, 200); }]
  ].concat(lessonStates(h, [0, 1], () => [0, 1, 2]));
  states.push(['conv-open', async (p) => { await h.dom(p, '#convBtn'); await h.settle(p, 250); }]);
  states.push(['conv-edit', async (p) => { await p.fill('#convVolIn', '3').catch(() => {}); await h.settle(p, 200); }]);
  states.push(['conv-close', async (p) => { await p.mouse.click(5, 300).catch(() => {}); await h.settle(p, 150); }]);
  states.push(['step-mode', async (p) => { await h.dom(p, '#stepModeBtn'); await h.settle(p, 300); await h.dom(p, '#stepNextBtn'); await h.settle(p, 250); }]);
  states.push(['step-off', async (p) => { await h.dom(p, '#stepModeBtn'); await h.settle(p, 250); }]);
  states.push(['notes', async (p) => { await p.fill('#notesBox', 'Use less salt next time.'); await h.settle(p, 700); }]);
  states.push(['mark-read', async (p) => { await h.dom(p, '#markReadBtn'); await h.settle(p, 300); }]);
  states.push(['tab-recipes', tab('recipes')]);
  states.push(['recipes-filter', async (p) => { await p.fill('#cpQ', 'rice').catch(() => {}); await h.settle(p, 250); await p.fill('#cpQ', '').catch(() => {}); await h.settle(p, 200); }]);
  states.push(['recipes-none', async (p) => { await p.fill('#cpQ', 'zzzzzz').catch(() => {}); await h.settle(p, 250); await p.fill('#cpQ', '').catch(() => {}); await h.settle(p, 200); }]);
  states.push(['recipe-edit', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="edit"][data-id="r1"]').click()); await h.settle(p, 300); await h.dom(p, '#dish [data-editr]'); await h.settle(p, 400); }]);
  states.push(['recipe-ing-open', async (p) => { await h.dom(p, '#rIngs [data-open]'); await h.settle(p, 200); }]);
  states.push(['recipe-ing-add', async (p) => { await h.dom(p, '#rAddIng'); await h.settle(p, 250); }]);
  states.push(['recipe-error', async (p) => { await p.fill('#rName', ''); await h.dom(p, '#rSave'); await h.settle(p, 300); }]);
  states.push(['recipe-close', closeDlg]);
  states.push(['recipe-new-paste', async (p) => { await act('addPaste')(p); await p.fill('#rPaste', 'Fried egg: 2 eggs, 1 tbsp oil. Heat oil, fry eggs.'); await h.dom(p, '#rParse'); await h.settle(p, 500); }]);
  states.push(['recipe-new-close', closeDlg]);
  states.push(['tab-plan', tab('plan')]);
  states.push(['plan-slot', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="slot"][data-slot="0:l"]').click()); await h.settle(p, 400); }]);
  states.push(['plan-slot-close', closeDlg]);
  states.push(['plan-empty-slot', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="slot"][data-slot="3:b"]').click()); await h.settle(p, 400); }]);
  states.push(['plan-empty-close', closeDlg]);
  states.push(['plan-done', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="done"][data-slot="0:l"]').click()); await h.settle(p, 3200); }]);
  states.push(['plan-undone', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="done"][data-slot="0:l"]').click()); await h.settle(p, 400); }]);
  states.push(['plan-prev-week', async (p) => { await act('wprev')(p); }]);
  states.push(['plan-next-week', async (p) => { await act('wnext')(p); }]);
  states.push(['plan-fill', async (p) => { await act('fill')(p); }]);
  states.push(['tab-shop', tab('shop')]);
  states.push(['shop-add', async (p) => { await p.fill('#aName', 'Lime'); await p.fill('#aQty', '4'); await p.fill('#aUnit', 'pcs'); await act('addItem')(p); }]);
  states.push(['shop-tick', async (p) => { await p.evaluate(() => document.querySelector('#planRoot [data-act="tick"]').click()); await h.settle(p, 350); }]);
  states.push(['shop-price', async (p) => { await p.evaluate(() => { const e = document.querySelector('#planRoot [data-act="price"]'); e.value = '88'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await h.settle(p, 300); }]);
  states.push(['shop-budget', async (p) => { await act('budget')(p); }]);
  states.push(['shop-delete-asks', async (p) => { p.once('dialog', (d) => d.dismiss()); await act('delShop')(p); }]);
  states.push(['shop-next-week-empty', async (p) => { await act('wnext')(p); }]);
  states.push(['tab-kitchen', tab('')]);
  return {
    page: 'cooking.html', overlay: '#trackMenuPanel.open, #convPanel.open', wait: lessonWait('cooking'), states,
    init: 'window.TANOT_FILES = { enabled: true }; window.TANOT_AI = { enabled: false };',
    seed: {
      'tanot:cooking:recipes': recipes, 'tanot:cooking:plans': [plan], 'tanot:cooking:shopping': [shop, ticks],
      'budget:categories': [{ id: 'c1', name: 'Food', type: 'expense', color: 'chart-1' }],
      'tanot:cooking:notes': {},
      'tanot:cooking:log': [{ id: 'c1', recipeId: 'seed-kaprao', name: 'x', at: NOW - DAY, serv: 2, rate: { taste: 1, done: 2, look: 2 }, good: true, note: 'Less fish sauce', photo: null }, { id: 'gear-knife', kind: 'gear', at: NOW - DAY }]
    }
  };
}

function typing(h) {
  const T = require('../typing.js');
  const prog = {};
  T.TRACKS.forEach((tr, ti) => tr.lessons.forEach((l, i) => { if (i < tr.lessons.length - 1 && ti % 3 !== 2) prog[tr.id + '::' + i] = { wpm: 28 + ti * 3 + i, acc: 92 - i, at: NOW - i * DAY }; }));
  const go = (k) => async (p) => { await p.evaluate((x) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); location.hash = x; }, k); await h.settle(p, 250); };
  const lang = (l) => async (p) => { await p.evaluate((x) => /** @type {any} */ (document.querySelector(`#practice [data-v="${x}"]`)).click(), l); await h.settle(p, 250); };
  const station = (id, i) => async (p) => { await go('train')(p); await lang(T.trackById(id).lang)(p); await h.dom(p, '#act'); await p.evaluate(([t, k]) => /** @type {any} */ (document.querySelectorAll(`[data-track="${t}"] .ty-stop`)[k]).click(), [id, i]); await h.settle(p, 250); };
  const type = (s) => (p) => p.evaluate((t) => { for (const key of t) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); }, s);
  const text = (id, i) => T.trackById(id).lessons[i].text;
  const states = [['town', async () => {}], ['town-typo', type('~')], ['shop', async (p) => { await h.dom(p, '#act'); await h.settle(p, 250); }], ['settings', async (p) => { await go('town')(p); await h.dom(p, '#settings'); await h.settle(p, 250); }],
    ['fingers-off', async (p) => { await h.dom(p, '#fingerColorToggle'); await h.dom(p, '#setDlg [data-close]'); await h.settle(p, 250); }], ['fingers-on', async (p) => { await h.dom(p, '#fingerColorToggle'); await h.settle(p, 250); }],
    ['map-th', async (p) => { await go('train')(p); await lang('th')(p); await h.dom(p, '#act'); await h.settle(p, 250); }]];
  T.TRACKS.forEach((t) => states.push([`ride-${t.id}`, async (p) => { await station(t.id, 0)(p); await type(text(t.id, 0).slice(0, 12))(p); await h.settle(p, 200); }]));
  states.push(['thai-warning', async (p) => { await station('th-home', 0)(p); await type('a')(p); await h.settle(p, 200); }]);
  states.push(['arrived', async (p) => { await station('en-home', 0)(p); await type(text('en-home', 0))(p); await h.settle(p, 300); }]);
  states.push(['not-passed', async (p) => { await station('en-full', 0)(p); await type([...text('en-full', 0)].map((c) => '~' + c).join(''))(p); await h.settle(p, 300); }]);
  states.push(['market', async (p) => { await go('market')(p); await h.settle(p, 250); }]);
  states.push(['sprint', async (p) => { await h.dom(p, '#act'); await type('th')(p); await h.settle(p, 250); }]);
  states.push(['cast', go('cast')]);
  return {
    page: 'typing.html', states,
    seed: { 'tanot:typing:progress': prog, 'tanot:typing:town': { 'earn:x': 500, 'own:trees': { price: 60, at: NOW } }, 'tanot:typing:sprint': { en: { wpm: 44, acc: 95, at: NOW - DAY }, th: { wpm: 31, acc: 90, at: NOW - 2 * DAY } } }
  };
}

function imageGen(h) {
  const items = [];
  const presets = ['background', 'icon', 'free'];
  for (let i = 0; i < 7; i++) {
    const preset = presets[i % 3];
    items.push({ id: 'img' + i, preset, mode: preset === 'background' ? (i % 2 ? 'dark' : 'light') : null, model: i % 2 ? 'quality' : 'fast', modelId: 'flux', seed: 100 + i,
      prompt: 'Calm mountain lake at dawn, soft light ' + i, fullPrompt: 'Calm mountain lake at dawn, soft light ' + i + ', wide composition, quiet mood', name: 'img' + i + '.png', mime: 'image/png', w: 1024, h: preset === 'background' ? 576 : 1024, createdAt: NOW - i * 3600e3 });
  }
  items.push({ id: 'imgq', preset: 'free', mode: null, model: 'quality', modelId: 'flux2', seed: 4294967295, prompt: 'ภาพวาดทะเลสาบยามเช้า mountain lake ' + 'verylongunbrokenprompt'.repeat(12), fullPrompt: 'x', name: 'q.png', mime: 'image/png', w: 576, h: 1024, createdAt: NOW + 1000 });
  items.push({ id: 'imgq2', preset: 'free', mode: null, model: 'quality', modelId: 'flux2', seed: 42, prompt: 'Calm mountain lake at dawn, soft light 0', fullPrompt: 'x', name: 'q2.png', mime: 'image/png', w: 1024, h: 576, createdAt: NOW + 2000 });
  let failImage = false, cutMode = 'ok';
  const PNG = iconPng(96, 96);
  const route = async (page) => {
    await page.route('**/vendor/transformers/transformers.web.min.js', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_BG }));
    await page.route('**/__cutmode', (r) => r.fulfill({ contentType: 'text/plain', body: cutMode }));
    await page.route('**/api/**', (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === '/api/files' && route.request().method() === 'POST') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'img-cut' + Date.now(), name: 'cut.png', size: 900, mime: 'image/png' }) });
      if (u.pathname === '/api/files') return route.request().method() === 'DELETE' ? route.fulfill({ status: 200, body: '{}' }) : route.fulfill({ contentType: 'image/png', body: PNG });
      if (u.pathname === '/api/ai/usage') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ day: '2026-10-03', limit: 10000, used: 8200, remaining: 1800, byKind: [] }) });
      if (u.pathname === '/api/ai/image' && failImage) return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'quota', code: 'quota' }) });
      if (u.pathname === '/api/ai/image') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'img-new' + Date.now(), name: 'n.png', mime: 'image/png', size: 70, model: 'flux', seed: 5, width: 1024, height: 576, preset: 'background', mode: 'light', prompt: 'x, full' }) });
      if (u.pathname === '/api/ai/chat') return route.fulfill({ contentType: 'text/event-stream', body: 'data:{"t":"A calm lake at dawn"}\n\ndata:{"done":true}\n\n' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
  };
  const seg = (id, v) => async (p) => { await p.evaluate(([id, v]) => document.querySelector('#' + id + ' [data-v="' + v + '"]').click(), [id, v]); await h.settle(p, 250); };
  const states = [
    ['base', async () => {}],
    ['preset-icon', seg('preset', 'icon')], ['preset-free', seg('preset', 'free')], ['preset-bg', seg('preset', 'background')],
    ['mode-both', seg('mode', 'both')], ['model-quality', seg('model', 'quality')], ['count-3', seg('count', '3')],
    ['filter-icon', seg('filter', 'icon')], ['filter-all', seg('filter', 'all')],
    ['translate', async (p) => { await p.fill('#prompt', 'ทะเลสาบยามเช้า'); await h.dom(p, '#trBtn'); await h.settle(p, 500); }],
    ['generate', async (p) => { await p.fill('#prompt', 'A quiet lake'); await h.dom(p, '#genBtn'); await h.settle(p, 900); }],
    ['empty-prompt', async (p) => { await p.fill('#prompt', ''); await h.dom(p, '#genBtn'); await h.settle(p, 300); }],
    ['view', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item').click()); await h.settle(p, 400); }],
    ['view-close', async (p) => { await h.dom(p, '#vClose'); await h.settle(p, 250); }],
    ['view-again', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item').click()); await h.settle(p, 300); await h.dom(p, '#vAgain'); await h.settle(p, 300); }],
    ['view-delete', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item').click()); await h.settle(p, 300); await h.dom(p, '#vDel'); await h.settle(p, 400); }],
    ['confirm-ok', async (p) => { await p.evaluate(() => { const b = [...document.querySelectorAll('dialog[open] .btn.danger, dialog[open] .btn.primary')].pop(); if (b) b.click(); }); await h.settle(p, 900); }],
    ['view-copy', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item[data-id="imgq"]').click()); await h.settle(p, 300); await h.dom(p, '#vCopy'); await h.settle(p, 400); }],
    ['view-long-close', async (p) => { await h.dom(p, '#vClose'); await h.settle(p, 250); }],
    ['recent-open', async (p) => { await p.evaluate(() => { document.getElementById('recentBox').open = true; }); await h.settle(p, 250); }],
    ['seed-chip', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item[data-id="imgq"]').click()); await h.settle(p, 300); await h.dom(p, '#vAgain'); await h.settle(p, 300); }],
    ['ratio-free-quality', async (p) => { await p.evaluate(() => document.querySelector('#ratio [data-v="9:16"]').click()); await h.settle(p, 250); }],
    ['fail-card', async (p) => { failImage = true; await p.fill('#prompt', 'A quiet lake'); await p.evaluate(() => { document.getElementById('count').querySelector('[data-v="3"]').click(); }); await h.dom(p, '#genBtn'); await h.settle(p, 700); }],
    ['fail-retry-fails', async (p) => { await h.dom(p, '.ig-fail [data-act="retry"]'); await h.settle(p, 700); }],
    ['fail-retry-ok', async (p) => { failImage = false; await h.dom(p, '.ig-fail [data-act="retry"]'); await h.settle(p, 900); }],
    ['fail-dismiss', async (p) => { failImage = true; await h.dom(p, '#genBtn'); await h.settle(p, 700); await h.dom(p, '.ig-fail [data-act="dismiss"]'); await h.settle(p, 300); failImage = false; }],
    ['seed-chip-remove', async (p) => { await h.dom(p, '#seedDel'); await h.settle(p, 250); }],
    // พื้นโปร่ง / ลบพื้นหลัง (กล่อง #cut)
    ['view-icon', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item[data-id="img1"]').click()); await h.settle(p, 300); }],
    ['transparent', async (p) => { await h.dom(p, '#vTrans'); await h.settle(p, 800); }],
    ['transparent-tol', async (p) => { await p.evaluate(() => { const r = document.getElementById('cTol'); r.value = '40'; r.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('cSoft').click(); }); await h.settle(p, 600); }],
    ['transparent-save', async (p) => { await h.dom(p, '#cSave'); await h.settle(p, 800); }],
    ['view-derived', async (p) => { await p.evaluate(() => document.querySelector('#grid .ig-item[data-kind]').click()); await h.settle(p, 300); }],
    ['cutout-fail', async (p) => { cutMode = 'missing'; await h.dom(p, '#vCutout'); await h.settle(p, 1500); }],
    ['cutout-retry-ok', async (p) => { cutMode = 'ok'; await h.dom(p, '#cRetry'); await h.settle(p, 1500); }],
    ['cutout-cancel', async (p) => { await h.dom(p, '#cCancel'); await h.settle(p, 300); }]
  ];
  return {
    page: 'image-gen.html', overlay: '', route, states,
    init: 'window.TANOT_AI = { enabled: true }; window.TANOT_FILES = { enabled: true };',
    seed: { 'tanot:images:items': items },
    // state fail-card จำลอง 429 ของ /api/ai/image — Chromium log "Failed to load resource" เองทุกครั้งที่ fetch ได้ 4xx (ไม่ใช่ error ของโค้ด)
    ignoreErrors: /status of 429 .*\/api\/ai\/image/,
    user: /Calm mountain|A quiet lake|A calm lake|ภาพวาดทะเลสาบยามเช้า|mountain lake/
  };
}

function notifications(h) {
  const items = [
    { id: 'a', source: 'insurance', title: 'ประกันรถยนต์ใกล้ต่ออายุ', body: 'Policy 123', url: 'insurance.html', due_at: NOW + 3 * DAY, kind: 'push', sent_at: null },
    { id: 'b', source: 'tax', title: 'Tax filing deadline', body: '', url: 'tax.html', due_at: NOW + 9 * DAY, kind: 'push', sent_at: NOW - DAY },
    { id: 'c', source: 'maintenance', title: 'PM digest', body: '3 due', url: 'maintenance.html', due_at: NOW + DAY, kind: 'digest', sent_at: null },
    { id: 'd', source: 'car', title: 'Car tax', body: '', url: 'car.html', due_at: NOW + 20 * DAY, kind: 'push', sent_at: null }
  ];
  const set = (st, list, listErr) => async (p) => {
    await p.evaluate(([st, list, listErr]) => {
      const P = window.TanotPush;
      P.state = () => Promise.resolve(st);
      P.listReminders = () => (listErr ? Promise.reject(Object.assign(new Error('x'), { code: listErr })) : Promise.resolve(list));
      document.dispatchEvent(new Event('visibilitychange'));
    }, [st, list, listErr || '']);
    await h.settle(p, 400);
  };
  const OFF = { support: 'ok', permission: 'default', subscribed: false, vapid: 'ok', subs: 1, lastOkAt: NOW - DAY };
  const ON = { support: 'ok', permission: 'granted', subscribed: true, vapid: 'ok', subs: 2, lastOkAt: NOW - 3600e3 };
  const stub = (fn) => async (p) => { await p.evaluate(fn); };
  return {
    page: 'notifications.html', init: 'window.TANOT_PUSH = { enabled: true };',
    skipSel: '#ntList',
    states: [
      ['base', async () => {}],
      ['off', set(OFF, items)],
      ['on-click', async (p) => {
        await p.evaluate(() => { window.TanotPush.subscribe = () => Promise.resolve(); });
        await h.dom(p, '#ntOn'); await h.settle(p, 500);
      }],
      ['on', set(ON, items)],
      ['test', async (p) => { await p.evaluate(() => { window.TanotPush.test = () => Promise.resolve({ sent: 1 }); }); await h.dom(p, '#ntTest'); await h.settle(p, 500); }],
      ['test-fail', async (p) => { await p.evaluate(() => { window.TanotPush.test = () => Promise.resolve({ sent: 0 }); }); await h.dom(p, '#ntTest'); await h.settle(p, 500); }],
      ['off-click', async (p) => { await p.evaluate(() => { window.TanotPush.unsubscribe = () => Promise.resolve(); }); await h.dom(p, '#ntOff'); await h.settle(p, 500); }],
      ['empty', set(ON, [])],
      ['ios', set({ support: 'ios-install' }, [])],
      ['denied', set({ support: 'denied' }, [])],
      ['browser', set({ support: 'browser' }, [])],
      ['vapid', set(Object.assign({}, OFF, { vapid: 'missing' }), items)],
      ['state-error', set(Object.assign({}, OFF, { error: 'offline' }), items, 'auth')],
      ['reminders-offline', set(ON, items, 'offline')],
      ['back', set(ON, items)]
    ]
  };
}

function data(h) {
  const status = (d) => async (p) => { await p.evaluate((d) => window.dispatchEvent(new CustomEvent('tanot:sync-status', { detail: d })), d); await h.settle(p, 300); };
  const historyRows = [
    { at: NOW - DAY, key: 'tanot:notes:one', id: 'tanot:notes:one', data: 'Local value that was replaced by another device ' + 'x'.repeat(60), reason: 'replaced-by-remote' },
    { at: NOW - 2 * DAY, key: 'tanot:books:items', id: 'b1', data: '{"title":"Atomic Habits"}', reason: 'replaced-by-remote' }
  ];
  const route = async (page) => {
    await page.route('**/api/sync**', (route) => route.fulfill({ contentType: 'application/json', body: route.request().method() === 'GET' ? '{"docs":[],"rev":0,"max":0,"more":false}' : '{"results":[],"rejected":[]}' }));
  };
  const importFile = (mutate) => async (p) => {
    await p.evaluate(async (mutate) => {
      const snap = await window.TanotData.snapshot();
      snap.ls = snap.ls || {};
      const keys = Object.keys(snap.ls);
      if (keys.length) snap.ls[keys[0]] = typeof snap.ls[keys[0]] === 'string' ? snap.ls[keys[0]] + ' (imported)' : snap.ls[keys[0]];
      snap.ls['tanot:audit:new'] = '{"a":1}';
      snap.ls['tanot:notes:one'] = 'Imported different value';
      const f = new File([JSON.stringify(snap)], 'tanot-backup.json', { type: 'application/json' });
      const dt = new DataTransfer(); dt.items.add(f);
      const inp = document.getElementById('dtFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, mutate);
    await h.settle(p, 900);
  };
  return {
    page: 'data.html', route, init: 'window.TANOT_SYNC = { enabled: true };',
    seed: {
      'tanot:notes:one': 'Local value', 'tanot:audit:keep': '{"k":1}',
      // บันทึกปัญหาเสียง/OCR (media-core.js) — 2 แถว ให้ตัวตรวจวัดรายการตอนมีข้อมูล
      'tanot:media:log': JSON.stringify([
        { at: NOW - DAY, kind: 'asr', stage: 'transcribe', engine: 'local', model: 'Xenova/whisper-base', lang: 'auto', code: 'oom', name: 'RangeError', msg: 'Out of memory', page: 'text-to-speech.html',
          ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36', mem: 4, cores: 8, online: true, file: { type: 'audio/mp4', ext: 'm4a', size: 48211234, dur: 3125 } },
        { at: NOW - 600e3, kind: 'ocr', stage: 'tesseract', engine: 'local', model: 'tesseract eng+tha', lang: '', code: 'other', name: 'Error', msg: 'Failed to fetch', page: 'receipts.html',
          ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)', mem: null, cores: null, online: false, file: { type: 'image/jpeg', ext: '', size: 812345, dur: null } }
      ])
    },
    skipSel: '#dtPlan .imp-key, #dtHistory .dt-key, .dt-key, .dt-log .meta span, .dt-err-msg',
    wait: async (p) => {
      await p.evaluate((rows) => new Promise((res) => {
        const r = indexedDB.open('tanot-data', 1);
        r.onsuccess = () => { const tx = r.result.transaction('history', 'readwrite'); rows.forEach((x) => tx.objectStore('history').add(x)); tx.oncomplete = () => res(); };
        r.onerror = () => res();
      }), historyRows);
      await p.evaluate(() => window.dispatchEvent(new CustomEvent('tanot:data')));
      await h.settle(p, 500);
    },
    states: [
      ['base', async () => {}],
      ['status-ok', status({ state: 'ok', lastSyncAt: NOW - 600e3, pending: 3, lastError: '', skipped: [] })],
      ['status-syncing', status({ state: 'syncing', lastSyncAt: NOW - 600e3, pending: 0, lastError: '', skipped: ['tanot:big:key'] })],
      ['status-error', status({ state: 'error', lastSyncAt: 0, pending: 12, lastError: 'HTTP 500', skipped: [] })],
      ['status-offline', status({ state: 'offline', lastSyncAt: NOW - DAY, pending: 1, lastError: '', skipped: [] })],
      ['status-auth', status({ state: 'auth', lastSyncAt: NOW - DAY, pending: 1, lastError: '', skipped: [] })],
      ['sync-now', async (p) => { await h.dom(p, '#dtSyncNow'); await h.settle(p, 500); }],
      ['log-copy', async (p) => { await h.dom(p, '#dtLogCopy'); await h.settle(p, 300); }],
      ['drive-list-empty', async (p) => { await p.evaluate(() => { window.DriveBackup = Object.assign(window.DriveBackup || {}, { lastBackupAt: () => 0, list: () => Promise.resolve([]) }); }); await h.dom(p, '#dtDriveList'); await h.settle(p, 400); }],
      ['drive-list', async (p) => { await p.evaluate(() => { DriveBackup.list = () => Promise.resolve([{ id: 'f1', name: 'tanot-backup-2026-10-02-dev1.json' }, { id: 'f2', name: 'tanot-backup-2026-10-01-dev1.json' }]); }); await h.dom(p, '#dtDriveList'); await h.settle(p, 400); }],
      ['drive-list-fail', async (p) => { await p.evaluate(() => { DriveBackup.list = () => Promise.reject(new Error('โหลด Google Identity Services ไม่ได้')); }); await h.dom(p, '#dtDriveList'); await h.settle(p, 400); }],
      ['drive-backup', async (p) => { await p.evaluate(() => { DriveBackup.backupNow = () => Promise.resolve({ name: 'tanot-backup-2026-10-03-dev1.json', keys: 42 }); }); await h.dom(p, '#dtDriveBackup'); await h.settle(p, 400); }],
      ['drive-backup-fail', async (p) => { await p.evaluate(() => { DriveBackup.backupNow = () => Promise.reject(new Error('quota')); }); await h.dom(p, '#dtDriveBackup'); await h.settle(p, 400); }],
      ['drive-last', async (p) => { await p.evaluate(([t]) => { DriveBackup.lastBackupAt = () => t; }, [NOW]); await h.settle(p, 100); }],
      ['import-plan', importFile()],
      ['import-all-incoming', async (p) => { await p.evaluate(() => { const b = document.querySelector('#dtPlan [data-act="all-incoming"]'); if (b) b.click(); }); await h.settle(p, 300); }],
      ['import-run', async (p) => { await p.evaluate(() => document.querySelector('#dtPlan [data-act="import"]').click()); await h.settle(p, 1200); }],
      ['history-restore', async (p) => { await p.evaluate(() => { const b = document.querySelector('#dtHistory button[data-n]'); if (b) b.click(); }); await h.settle(p, 600); }]
    ]
  };
}

function credits(h) {
  return { page: 'credits.html', skipSel: '', states: [['base', async () => {}], ['bottom', async (p) => { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await h.settle(p, 200); }]] };
}

module.exports = { targets(h) { return [musicGame(h), sports(h), coding(h), cooking(h), typing(h), imageGen(h), notifications(h), data(h), credits(h)]; }, ALLOW, NOW };
