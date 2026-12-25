/* Tanot — ตรรกะของแดชบอร์ดประเมินราคา (run.html?tool=est-cost) · UMD window.EstCalc ไม่มี DOM/storage
   ข้อมูลเข้า = JSON ของ tool/est-cost/summary.py · หน่วยเป็นบาท
   สูตรตามชีต Summary Cost: C5 = ราคารวม VAT × 100/107 · C6 = ผลรวม 4 หมวด · C7 = C5 − C6
   เงินสำรอง (I14, I17, I18) = อัตรา × C5 จึงเปลี่ยนตามราคาที่ลอง — ที่อื่นห้ามเขียนสูตรนี้ซ้ำ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EstCalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VAT = 7;

  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function each(d, fn) { d.cost.groups.forEach(function (g) { g.lines.forEach(fn); }); }
  function base(d) { return d.job.valueVat * 100 / (100 + VAT); }
  function parts(d) { // ต้นทุนคงที่ + อัตราเงินสำรองรวม
    var fixed = 0, rate = 0;
    each(d, function (l) { if (l.reserve != null) rate += l.reserve; else fixed += l.amount; });
    return { fixed: fixed, rate: rate };
  }

  /* exVat = ราคาก่อน VAT ที่จะคิด (ไม่ใส่ = ราคาในไฟล์) · margin/share = สัดส่วนของราคา, null เมื่อราคาเป็น 0 */
  function price(d, exVat) {
    var ex = exVat == null ? base(d) : exVat, p = parts(d), share = function (v) { return ex > 0 ? v / ex : null; };
    var groups = d.cost.groups.map(function (g) {
      var lines = g.lines.map(function (l) { return Object.assign({}, l, { amount: l.reserve != null ? l.reserve * ex : l.amount }); });
      var a = sum(lines.map(function (l) { return l.amount; }));
      return { key: g.key, lines: lines, amount: a, share: share(a) };
    });
    var cost = sum(groups.map(function (g) { return g.amount; }));
    return { exVat: ex, vat: ex * (100 + VAT) / 100, fixed: p.fixed, groups: groups, cost: cost, profit: ex - cost, margin: share(ex - cost) };
  }

  function stepOf(v) { return Math.pow(10, Math.max(0, Math.floor(Math.log(Math.max(v, 1)) / Math.LN10) - 3)); } // 10 ล้าน → 10,000
  /* ราคาก่อน VAT ที่ได้กำไรอย่างน้อย margin (0.15 = 15%) ปัดขึ้น */
  function priceFor(d, margin) {
    var p = parts(d), x = p.fixed / (1 - p.rate - margin), s = stepOf(x);
    return Math.ceil(x / s - 1e-9) * s;
  }
  /* ช่วงของแถบเลื่อนราคา: ±30% ของราคาในไฟล์ และครอบราคาเท่าทุนถึงกำไร 20% (หรือกำไรขั้นต่ำ min ถ้าสูงกว่า) */
  function range(d, min) {
    var ex = base(d), lo = priceFor(d, 0), hi = Math.max(priceFor(d, 0.2), min ? priceFor(d, min) : 0), s = stepOf(ex > 0 ? ex : hi);
    return { min: Math.floor((ex > 0 ? Math.min(ex * 0.7, lo) : lo) / s) * s, max: Math.ceil(Math.max(ex * 1.3, hi) / s) * s, step: s };
  }

  /* ค่าตัวเลขของเซลล์ใน XML ของชีต · ไม่มีค่า/ไม่ใช่ตัวเลข = null */
  function cellValue(xml, ref) {
    var m = new RegExp('<c\\b[^>]*\\br="' + ref + '"[^>]*?(/>|>([\\s\\S]*?)</c>)').exec(xml), v = m && m[2] && /<v>([^<]+)<\/v>/.exec(m[2]);
    return v && isFinite(+v[1]) ? +v[1] : null;
  }
  /* เทียบกับช่อง C5/C6/C7 ของ Excel → รายชื่อช่องที่ต่างเกิน 1 บาท · null = Excel ยังไม่มีค่า เทียบไม่ได้ */
  function mismatch(d, cells) {
    var p = price(d), want = { C5: p.exVat, C6: p.cost, C7: p.profit }, k = Object.keys(want);
    if (k.some(function (c) { return cells[c] == null; })) return null;
    return k.filter(function (c) { return Math.abs(cells[c] - want[c]) > 1; });
  }

  /* กำไรต่ำกว่าเกณฑ์ไหม (สัดส่วนของราคา 0.15 = 15%) · เทียบที่ทศนิยม 1 ตำแหน่งของ % ให้ตรงกับที่เห็นบนจอ · ไม่มีราคา/ไม่ได้ตั้งเกณฑ์ = ไม่เตือน */
  function low(margin, min) { return margin != null && min > 0 && Math.round(margin * 1000) < Math.round(min * 1000); }
  /* อัตราได้งาน: คิดเฉพาะงานที่รู้ผล (won/lost) · ยังไม่มี = null */
  function wins(jobs) {
    var w = jobs.filter(function (j) { return j.status === 'won'; }).length, n = w + jobs.filter(function (j) { return j.status === 'lost'; }).length;
    return n ? { won: w, known: n, rate: w / n } : null;
  }

  function months(d) { return d.hours.day.map(function (v, i) { return v + d.hours.night[i]; }); }

  return { sum: sum, price: price, priceFor: priceFor, range: range, cellValue: cellValue, mismatch: mismatch, low: low, wins: wins, months: months };
});
