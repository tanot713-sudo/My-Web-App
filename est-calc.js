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

  /* ผลจริงเทียบประเมิน: a = {labor, outsource, materials, running} เท่าที่กรอก · ยอดรวม/กำไรจริงมีเมื่อครบทุกหมวดเท่านั้น (null = ยังไม่ครบ) */
  function actual(d, a) {
    var p = price(d), rows = p.groups.map(function (g) { var r = a && isFinite(a[g.key]) && a[g.key] != null ? +a[g.key] : null; return { key: g.key, est: g.amount, real: r, diff: r == null ? null : r - g.amount }; });
    var full = rows.every(function (r) { return r.real != null; }), cost = full ? sum(rows.map(function (r) { return r.real; })) : null;
    return { rows: rows, est: p, cost: cost, profit: full ? p.exVat - cost : null, margin: full && p.exVat > 0 ? (p.exVat - cost) / p.exVat : null };
  }
  /* เทียบ 2 งาน → [{key, head?, rows}] เฉพาะบรรทัดที่ต่างตามความละเอียดที่เห็นบนจอ · a/b = null เมื่องานนั้นไม่มีบรรทัดนี้
     up: 1 = มากขึ้นดี, -1 = มากขึ้นแย่, 0 = เป็นกลาง · รายการย่อยเรียงตามผลต่างมากสุด */
  function diff(x, y) {
    var p = price(x), q = price(y), out = [];
    function row(key, a, b, up, o) { return Object.assign({ key: key, a: a, b: b, up: up }, o); }
    function differs(r) { var z = r.pct ? 1000 : 1; return (r.a == null) !== (r.b == null) || Math.round(r.a * z) !== Math.round(r.b * z) || r.ca !== r.cb; }
    function big(r) { return Math.abs((r.b || 0) - (r.a || 0)); }
    function match(A, B, up) { // [{key|name, v, n?}] จับคู่ด้วยชื่อ ชื่อซ้ำในงานเดียวกันรวมยอด
      var m = {}, order = [];
      [A, B].forEach(function (L, i) {
        L.forEach(function (l) {
          var id = l.key ? 'k:' + l.key : 'n:' + l.name, s = i ? 'b' : 'a', r = m[id];
          if (!r) { r = m[id] = row(l.key, null, null, up, { name: l.name }); order.push(r); }
          r[s] = (r[s] || 0) + l.v; if (l.n != null) r['c' + s] = (r['c' + s] || 0) + l.n;
        });
      });
      return order.filter(differs).sort(function (r, s) { return big(s) - big(r); });
    }
    function put(key, rows, head) { if (rows.length || (head && differs(head))) out.push({ key: key, head: head || null, rows: rows }); }
    var s = travel(x), t = travel(y);
    put('sum', [row('exVat', p.exVat, q.exVat, 0), row('cost', p.cost, q.cost, -1), row('profit', p.profit, q.profit, 1), row('margin', p.margin, q.margin, 1, { pct: true }), row('term', x.job.months, y.job.months, 0),
      row('hours', sum(months(x)), sum(months(y)), 0), row('places', x.places.length, y.places.length, 0), row('out', s.rounds, t.rounds, 0), row('dist', s.km, t.km, 0)].filter(differs));
    p.groups.forEach(function (g) {
      var h = q.groups.filter(function (k) { return k.key === g.key; })[0], L = function (k) { return k.lines.map(function (l) { return { key: l.key, name: l.name, v: l.amount, n: g.key === 'labor' ? l.count : null }; }); };
      put(g.key, match(L(g), L(h), -1), row(g.key, g.amount, h.amount, -1));
    });
    function sys(d) { return d.hours.systems.map(function (k) { return { name: k.name, v: sum(k.months) }; }); }
    function site(d) { return d.places.map(function (k) { return { name: k.name, v: k.day + k.night }; }); }
    put('bySystem', match(sys(x), sys(y), 0)); put('bySite', match(site(x), site(y), 0));
    return out;
  }

  function months(d) { return d.hours.day.map(function (v, i) { return v + d.hours.night[i]; }); }

  /* เดือนที่งานมากสุด · flat = ต่างจากเดือนน้อยสุดไม่เกิน 10% ของค่าเฉลี่ย (หัวสไลด์เขียนว่า "ใกล้กันทุกเดือน" ได้) */
  function peak(d) {
    var m = months(d), hi = Math.max.apply(null, m), avg = sum(m) / m.length;
    return { avg: avg, max: hi, at: m.indexOf(hi), flat: hi - Math.min.apply(null, m) <= avg * 0.1 };
  }

  /* ── แผนที่และการเดินทาง ── */
  /* พิกัด → จุดบนภาพของ thai-provinces.js (สูตรเดียวกับที่ใช้สร้างเส้นขอบ) */
  function xy(lat, lng) { return [(lng - 97.2) * 97.4, (20.6 - lat) * 100]; }
  /* สถานีของวงตามลำดับที่วิ่งจริง (legs เรียงแล้ว ช่วงสุดท้าย = กลับสำนักงาน) */
  function stops(d, c) {
    return c.legs.slice(0, -1).map(function (l) { return d.places.filter(function (p) { return p.name === l.to; })[0]; });
  }
  /* ย่อ/ขยายให้ทุกจุดอยู่ในกรอบ W×H เว้นขอบ pad · จุดเดียวหรือจุดชิดกันมาก = ขยายไม่เกิน MAXK */
  var MAXK = 24;
  function fit(pts, W, H, pad) {
    var X = pts.map(function (p) { return p[0]; }), Y = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, X), x1 = Math.max.apply(null, X), y0 = Math.min.apply(null, Y), y1 = Math.max.apply(null, Y);
    var k = Math.min(MAXK, (W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)), x = W / 2 - k * (x0 + x1) / 2, y = H / 2 - k * (y0 + y1) / 2;
    return { k: k, x: x, y: y, at: function (p) { return [x + k * p[0], y + k * p[1]]; } };
  }
  /* ขยับจุดที่ทับกันให้ห่างอย่างน้อย min พิกเซล (จุดแรก = สำนักงาน อยู่กับที่) · ไม่ออกนอกกรอบ */
  function spread(pts, min, W, H, pad) {
    var P = pts.map(function (p) { return p.slice(); });
    for (var n = 0, hit = true, push; hit && n < 200; n++) {
      hit = false;
      for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
        var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], r = Math.sqrt(dx * dx + dy * dy);
        if (r >= min - 0.01) continue;
        hit = true;
        if (r < 0.01) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); r = 1; push = min; } else push = min - r;
        var a = i ? push / 2 : 0, b = push - a;
        P[i][0] -= dx / r * a; P[i][1] -= dy / r * a; P[j][0] += dx / r * b; P[j][1] += dy / r * b;
      }
      for (i = 1; i < P.length; i++) { P[i][0] = Math.min(W - pad, Math.max(pad, P[i][0])); P[i][1] = Math.min(H - pad, Math.max(pad, P[i][1])); }
    }
    return P;
  }
  /* รัศมีจุดบนแผนที่: พื้นที่จุดตามชั่วโมงงาน PM ใหญ่สุด 14 เล็กสุด 6 */
  function dot(h, mx) { return Math.max(6, 14 * Math.sqrt(mx > 0 ? h / mx : 0)); }
  /* วิ่งหนึ่งรอบ s = 'day' | 'night' · at = นาทีขับสะสมเมื่อถึงแต่ละจุด (ความเร็วเดียวทั้งรอบตาม routing.py จึงแบ่งตามกิโลเมตรได้ ตัวสุดท้าย = กลับถึงสำนักงาน)
     shift/drive/work = ชั่วโมงของกะ ปัดทศนิยม 1 ให้บวกกันพอดี · งานที่ประเมินก่อนมีช่อง shift = null · full = เกณฑ์เดียวกับ plan_year() */
  function trip(d, c, s) {
    var m = s === 'night' ? c.minNight : c.minDay, tot = sum(c.legs.map(function (l) { return l.km; })), a = 0, S = d.shift ? d.shift[s] : null, r = Math.round(m / 6) / 10;
    return { at: c.legs.map(function (l) { a += l.km; return tot ? a / tot * m : 0; }), shift: S, drive: r, work: S == null ? null : Math.max(0, Math.round((S - r) * 10) / 10), full: S != null && S - m / 60 <= 0.25 };
  }
  /* ยอดเดินทางทั้งปี · budget = ยอดที่กรอกในไฟล์ตลอดสัญญา ไม่ได้คิดจากกิโลเมตร */
  function travel(d) {
    var t = { rounds: 0, km: 0, hours: 0, budget: 0 };
    d.circuits.forEach(function (c) { t.rounds += sum(c.rounds); t.km += c.roundKm; t.hours += c.travelH; });
    each(d, function (l) { if (l.key === 'travel') t.budget = l.amount; });
    return t;
  }

  return { sum: sum, price: price, actual: actual, diff: diff, priceFor: priceFor, range: range, cellValue: cellValue, mismatch: mismatch, low: low, wins: wins, months: months, peak: peak, xy: xy, stops: stops, fit: fit, spread: spread, dot: dot, trip: trip, travel: travel };
});
