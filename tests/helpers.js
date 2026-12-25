// ตัวช่วยร่วมของ smoke.spec.js / visual.spec.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

/** ดึงทุกหน้าที่เมนูใน shell.js ลิงก์ไป (+ index.html, soon.html) โดยอ่านจาก MENU ตรงๆ ไม่ต้องดูแลลิสต์ซ้ำ */
function menuPages() {
  const src = fs.readFileSync(path.join(ROOT, 'shell.js'), 'utf8');
  const start = src.indexOf('var MENU = [');
  const end = src.indexOf('exposeInvestCats');
  const block = src.slice(start, end);
  const pages = new Set(['index.html']);
  let m;
  const hrefRe = /href:\s*'([^']+)'/g;
  while ((m = hrefRe.exec(block))) pages.add(m[1]);
  const soonRe = /soonHref\('([^']+)'\)/g;
  while ((m = soonRe.exec(block))) pages.add('soon.html?label=' + encodeURIComponent(m[1]));
  // ตัด hash ออก (legal.html#plaint ฯลฯ เป็นหน้าเดียวกัน) แล้ว dedupe
  const out = new Map();
  for (const p of pages) {
    const noHash = p.split('#')[0];
    if (!out.has(noHash)) out.set(noHash, noHash);
  }
  return [...out.values()].filter((p) => fs.existsSync(path.join(ROOT, p.split('?')[0])));
}

// หน้าตัวแทนของแต่ละประเภท layout (tool / app / reader / dashboard / hub) — หน้าที่พึ่งเน็ต/เวลาจริงไม่เลือก — ชุดของ visual.spec.js
const VISUAL_PAGES = [
  'index.html',
  'invest.html',
  'invest-gold.html',
  'invest-bitcoin.html',
  'invest-fund.html',
  'invest-gov-bond.html',
  'invest-lottery.html',
  'invest-news.html',
  'invest-business.html',
  'invest-trade-journal.html',
  'electrical.html',
  'tax.html',
  'insurance.html',
  'health.html',
  'receipts.html',
  'car.html',
  'maintenance.html',
  'compare.html',
  'slides.html',
  'image-gen.html',
  'budget.html',
  'cad.html',
  'sim-objects.html',
  'classroom-law.html',
  'classroom-business.html',
  'classroom-engineering.html',
  'languages.html',
  'review.html',
  'music.html',
  'music-theory.html',
  'sports.html',
  'cooking.html',
  'coding.html',
  'typing.html',
  'books.html',
  'doc-check.html',
  'doc-check-file.html',
  'extract-text.html',
  'text-to-speech.html',
  'report-dashboard.html',
  'soon.html?label=demo',
  'credits.html',
  'notifications.html',
  'apps.html',
  'area.html?a=edu',
];

/** ชุดของ theme-audit.spec.js: ทุกหน้าในเมนู + หน้าลูกของ doc-check + ตัวนับวันสอบของ Homeward + งาน Excel (ถ้าไม่อยู่ในเมนู) */
function themePages() {
  return [...new Set([...menuPages(), 'doc-check-file.html', 'excel-pro.html', 'codespace-make.html', 'music-theory.html'])];
}

/** กรองชุดหน้าตาม AFFECTED_PAGES (ชื่อไฟล์คั่นด้วยเว้นวรรค จาก affected-pages.js) — ไม่ตั้ง/ว่าง = ครบทุกหน้า · ชื่อที่ไม่มีในชุด = error ไม่ตรวจน้อยลงเงียบๆ */
function selectPages(list) {
  const want = (process.env.AFFECTED_PAGES || '').split(/\s+/).filter(Boolean);
  if (!want.length) return list;
  const unknown = want.filter((w) => !list.some((p) => p.split('?')[0] === w));
  if (unknown.length) throw new Error('AFFECTED_PAGES ไม่อยู่ในชุดนี้: ' + unknown.join(' '));
  return list.filter((p) => want.includes(p.split('?')[0]));
}

/** error ที่รู้สาเหตุและไม่ใช่บั๊ก — ใส่เหตุผลกำกับทุกรายการ อย่าเพิ่มโดยไม่มีเหตุผล */
const KNOWN_NOISE = [
  // run.html ลอง /tools/tools.json ก่อนแล้ว fallback ไป /tool/tools.json โดยตั้งใจ (404 แรกเป็นปกติ)
  { re: /Failed to load resource.*404/, url: /\/tools\/tools\.json/ },
  // coding.html และตัวนับวันสอบ (codespace-make.html + การ์ดบน codespace.html) รันโค้ดผู้ใช้ใน iframe sandbox (ไม่มี allow-same-origin) ซึ่ง shell.js ในกรอบนั้นเข้าถึง serviceWorker ไม่ได้
  { re: /Failed to read the 'serviceWorker' property/, page: /(coding|codespace|codespace-make)\.html/ },
];
function isKnownNoise(text, loc, pageUrl) {
  return KNOWN_NOISE.some((n) => n.re.test(text) && (!n.url || n.url.test(loc || text)) && (!n.page || n.page.test(pageUrl)));
}

/**
 * เตรียมหน้าให้ทดสอบได้แบบออฟไลน์/ไม่ต้องล็อกอิน:
 * - localStorage: ผ่าน auth gate + ตั้งธีม
 * - บล็อกทุก request ที่ไม่ใช่ localhost (จำลองปิดเน็ต)
 * คืน array ของ error ที่เก็บได้ (console error / pageerror ที่มาจาก origin ของเราเอง)
 */
async function prepare(page, { theme = 'light' } = {}) {
  const errors = [];
  await page.addInitScript((t) => {
    try {
      localStorage.setItem('tanot:auth', '1');
      localStorage.setItem('ome:theme', t);
    } catch (e) {}
  }, theme);
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') {
      return route.continue();
    }
    return route.abort('internetdisconnected');
  });
  page.on('pageerror', (e) => { if (!isKnownNoise(e.message, '', page.url())) errors.push('pageerror: ' + e.message); });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const loc = msg.location().url || '';
    if (isKnownNoise(msg.text(), loc, page.url())) return;
    // error จากการโหลดทรัพยากรภายนอกที่เราตั้งใจบล็อกเอง ไม่นับ
    if (loc && !/^https?:\/\/(localhost|127\.0\.0\.1)/.test(loc)) return;
    if (/ERR_INTERNET_DISCONNECTED/.test(msg.text())) return;
    errors.push('console.error: ' + msg.text() + (loc ? ' @ ' + loc : ''));
  });
  return errors;
}

/** หน้าที่ซ่อนแถบเว็บโดยตั้งใจ (ไตเติลเกมเต็มจอ — docs/rules/games.md): แถบยังถูกสร้างแต่มองไม่เห็น หน้ามีปุ่มกลับ/สลับภาษาของตัวเอง
 *  { page: { back: selector ของทางออก, lang: selector ของปุ่มสลับภาษา } } */
const NO_NAV = { 'rpg.html': { back: '#rpg-start a[href="games.html"]', lang: '#rpg-lang' },
  'music.html': { back: '#home' }, // ภาษาอยู่ในกล่องตั้งค่า (#uiLang)
  'typing.html': { back: '#home' }, // ภาษาอยู่ในกล่องตั้งค่าของหน้า (#uiLang)
  'codespace-make.html': { back: '#mk-back' } }; // ในด่านเหมือน codespace.html — ภาษา/ธีมเลือกจากหน้าฐาน (ไม่มีปุ่มภาษา เทสต์สลับผ่าน OME_LANG)

module.exports = { ROOT, NO_NAV, VISUAL_PAGES, menuPages, prepare, selectPages, themePages };
