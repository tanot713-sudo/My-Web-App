/* law-form.js — แบบฟอร์มกระดาษสำหรับฝึกสอบเขียน (ห้องเรียนกฎหมาย) · UMD window.LawForm ไม่มี DOM
   html({forms, title?, facts?, tasks?}) → เอกสาร HTML ขนาด A4 พร้อมพิมพ์ (บรรทัดว่างให้เขียนด้วยมือ)
   ข้อความบนแบบฟอร์มเป็นภาษาไทยเสมอ (เป็นเอกสารศาลไทย) · ไม่พิมพ์เลขแบบพิมพ์ทางราชการ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LawForm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ชนิดแบบฟอร์ม: doc = ชื่อหัวกระดาษ, ask = หน้า "คำขอท้าย…" (เฉพาะคำฟ้อง), civil = มีช่องทุนทรัพย์
  var FORMS = {
    crim: { th: 'คำฟ้องและคำขอท้ายคำฟ้องคดีอาญา', en: 'Criminal complaint + prayer', doc: 'คำฟ้อง', kind: 'อาญา', ask: 'คำขอท้ายคำฟ้องอาญา' },
    civil: { th: 'คำฟ้องและคำขอท้ายคำฟ้องคดีแพ่ง', en: 'Civil complaint + prayer', doc: 'คำฟ้อง', kind: 'แพ่ง', ask: 'คำขอท้ายคำฟ้อง', civil: true },
    motion: { th: 'คำร้อง', en: 'Motion', doc: 'คำร้อง' },
    request: { th: 'คำขอ', en: 'Request', doc: 'คำขอ' },
    statement: { th: 'คำแถลง', en: 'Statement', doc: 'คำแถลง' },
    answer: { th: 'คำให้การ', en: 'Answer (defence)', doc: 'คำให้การ', kind: 'แพ่ง' },
    letter: { th: 'หนังสือ (ทวงถาม / บอกกล่าว / ร้องทุกข์)', en: 'Letter', letter: true },
    blank: { th: 'กระดาษเปล่ามีเส้น', en: 'Lined paper', blank: true }
  };
  var IDS = ['crim', 'civil', 'motion', 'request', 'statement', 'answer', 'letter', 'blank'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(id) { return Object.prototype.hasOwnProperty.call(FORMS, id) ? id : 'blank'; }
  function label(id, lang) { var f = FORMS[norm(id)]; return lang === 'en' ? f.en : f.th; }

  var D = '<span class="d"></span>'; // ช่องเว้นให้เขียน (เส้นจุด ยืดเต็มที่ว่าง)
  function row(parts) { return '<div class="r">' + parts.join('') + '</div>'; }
  function t(s) { return '<span class="t">' + esc(s) + '</span>'; }
  function w(mm) { return '<span class="d" style="flex:0 0 ' + mm + 'mm"></span>'; }

  function courtHead(doc, kind, civil) {
    return '<div class="hd">' + row([t('คดีหมายเลขดำที่'), w(30), t('/25'), w(10)]) +
      '<div class="doc">' + esc(doc) + '</div></div>' +
      row([t('ศาล'), D]) +
      row([t('วันที่'), w(14), t('เดือน'), w(32), t('พุทธศักราช 25'), w(10)]) +
      row([t('ความ' + (kind || '')), D]) +
      (civil || kind === 'อาญา' ? row([t('ข้อหาหรือฐานความผิด'), D]) : '') +
      (civil ? row([t('จำนวนทุนทรัพย์'), D, t('บาท'), w(16), t('สตางค์')]) : '') +
      '<div class="pt">' + row([D, t('โจทก์')]) + '<div class="c">ระหว่าง</div>' + row([D, t('จำเลย')]) + '</div>';
  }
  function sign(doc, who) {
    return '<div class="sg">' + row([t('ลงชื่อ'), w(60), t(who || '')]) +
      row([t(doc + 'ฉบับนี้ ข้าพเจ้า'), D, t('เป็นผู้เรียงและเขียน')]) +
      row([t('ลงชื่อ'), w(60), t('ผู้เรียงและเขียน')]) + '</div>';
  }
  function page(inner, cls) { return '<section class="pg' + (cls ? ' ' + cls : '') + '">' + inner + '</section>'; }
  // บรรทัดเขียน = div มีเส้นล่างจริง (gradient หายบางเส้นตอนย่อ/พิมพ์) · เกินพื้นที่หน้าถูกตัดด้วย overflow
  var RULE = new Array(31).join('<i></i>');
  function lines(first) { return '<div class="ln">' + (first ? '<span class="lt">' + esc(first) + '</span>' : '') + RULE + '</div>'; }
  function cont(caption, tail) { return page('<div class="cap">' + esc(caption) + ' (ต่อ)</div>' + lines('') + (tail || ''), 'flex'); }

  // หน้าของแบบฟอร์มหนึ่งชุด · caption = ชื่อข้อของโจทย์ (มุมบน ไม่ใช่ส่วนของแบบฟอร์ม)
  function formPages(id, caption) {
    var f = FORMS[norm(id)];
    var cap = caption ? '<div class="cap">' + esc(caption) + '</div>' : '';
    if (f.blank) return page(cap + lines(''), 'flex') + cont(caption || f.th);
    if (f.letter) {
      return page(cap +
        '<div class="lh">' + row([t('ทำที่'), D]) + row([t('วันที่'), D]) + '</div>' +
        row([t('เรื่อง'), D]) + row([t('เรียน'), D]) + row([t('สิ่งที่ส่งมาด้วย'), D]) +
        lines(''), 'flex') +
        cont(caption || f.th, '<div class="sg lh"><div class="c">ขอแสดงความนับถือ</div>' + row([t('ลงชื่อ'), D]) + row([t('('), D, t(')')]) + '</div>');
    }
    var who = f.doc === 'คำฟ้อง' ? 'โจทก์' : '';
    var out = page(cap + courtHead(f.doc, f.kind, f.civil) + lines('ข้อ 1.'), 'flex') + cont(caption || f.doc, f.ask ? '' : sign(f.doc, who));
    if (f.ask) {
      out += page(cap + courtHead(f.ask, f.kind, f.civil) + lines('') +
        '<div class="sg">' + row([t('ลงชื่อ'), w(60), t('โจทก์')]) +
        row([t('คำฟ้องและคำขอท้ายคำฟ้องนี้ ข้าพเจ้า'), D, t('เป็นผู้เรียงและเขียน')]) +
        row([t('ลงชื่อ'), w(60), t('ผู้เรียงและเขียน')]) + '</div>', 'flex');
    }
    return out;
  }

  var CSS = '@page{size:A4;margin:16mm 18mm}' +
    '*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#000}' +
    'body{font-family:"Sarabun","TH Sarabun New","Tahoma",sans-serif;font-size:15px;line-height:1.5}' +
    '.bar{position:sticky;top:0;display:flex;gap:8px;justify-content:center;padding:10px;background:#f2f2f2;border-bottom:1px solid #ccc}' +
    '.bar button{font:inherit;padding:8px 18px;border:1px solid #888;border-radius:6px;background:#fff;cursor:pointer;min-height:40px}' +
    '.pg{width:174mm;height:262mm;margin:8mm auto;padding:0;display:flex;flex-direction:column;overflow:hidden;page-break-after:always;break-after:page}' +
    '.pg:last-child{page-break-after:auto;break-after:auto}' +
    '@media screen{.pg{box-shadow:0 0 0 1px #ccc;padding:6mm;width:186mm;height:274mm}}' +
    '.cap{font-size:12px;color:#444;margin-bottom:2mm}' +
    '.hd{position:relative;text-align:center;margin-bottom:2mm}.hd .doc{font-size:24px;font-weight:700;letter-spacing:.05em}' +
    '.hd .r{width:66mm;margin-left:auto;font-size:13px;min-height:6mm}' +
    '.r{display:flex;align-items:flex-end;gap:2mm;min-height:8.5mm}.t{white-space:nowrap}' +
    '.d{flex:1 1 auto;border-bottom:1px dotted #000;height:6mm;min-width:8mm}' +
    '.pt{margin:2mm 0 2mm 40mm}.c{text-align:center;margin:1mm 0}' +
    '.lh{margin-left:90mm}.sg{margin-top:3mm;margin-left:24mm}' +
    '.ln{flex:1 1 0;position:relative;min-height:30mm;margin-top:2mm;overflow:hidden}' +
    '.ln i{display:block;height:9mm;border-bottom:1px solid #777}' +
    '.lt{position:absolute;left:0;top:3mm}' +
    '.fx h1{font-size:20px;margin:0 0 4mm}.fx .facts{white-space:pre-wrap;line-height:1.7}.fx ol{margin:4mm 0 0;padding-left:6mm}' +
    '@media print{.bar{display:none}.pg{margin:0;box-shadow:none;padding:0;width:auto;height:262mm}}' +
    '.pg.auto,.pg.auto.flex{height:auto;min-height:0;overflow:visible}'; // หน้าข้อเท็จจริงยาวได้หลายหน้า ห้ามตัด

  // opts: {forms:[{form, caption}], title, facts, tasks:[ชื่อข้อ]}
  function html(opts) {
    opts = opts || {};
    var body = '';
    if (opts.facts) {
      body += page('<div class="fx"><h1>' + esc(opts.title || '') + '</h1><div class="facts">' + esc(opts.facts) + '</div>' +
        (opts.tasks && opts.tasks.length ? '<ol>' + opts.tasks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '') + '</div>', 'auto');
    }
    (opts.forms || []).forEach(function (f) { body += formPages(f.form, f.caption); });
    var title = opts.title || (opts.forms && opts.forms[0] ? label(opts.forms[0].form) : 'แบบฟอร์ม');
    return '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc(title) + '</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap">' +
      '<style>' + CSS + '</style></head><body>' +
      '<div class="bar"><button type="button" onclick="print()">พิมพ์ / บันทึกเป็น PDF</button></div>' + body +
      '<script>(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){setTimeout(function(){print()},300)});<\/script>' +
      '</body></html>';
  }

  return { FORMS: FORMS, IDS: IDS, norm: norm, label: label, html: html };
});
