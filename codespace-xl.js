/* codespace-xl.js — ชุด Excel ของเกม Homeward: ตารางของยาน · ผู้เล่นเขียนสูตร หนึ่งบรรทัดต่อหนึ่งช่อง (หรือหนึ่งช่วงที่ลากลง) · กฎ: docs/rules/codespace.md
   ตัวคิดสูตร (calc/fill/judge) ไม่แตะ DOM ไม่ใช้ eval มีแค่ฟังก์ชันใน FN ผลต้องตรงกับ Excel/LibreOffice */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceXl = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  /* [id, [ตารางที่เห็น, อีกชุด (ดาวที่ 2)] แถวแรก = แถว 1 ของชีต, ช่องที่ต้องเติม (บรรทัดละช่อง/ช่วง), เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว] */
  var LEVELS = [
    ['e1', [[['item', 'crates', 'price', 'total'], ['water', 12, 5, null], ['fish', 5, 20, 100]], [['item', 'crates', 'price', 'total'], ['milk', 7, 9, null], ['fish', 5, 20, 100]]], ['D2'], '=B2*C2', ['=', 'B2', '*', 'C2'], '=', 1],
    ['e2', [[['item', 'crates'], ['water', 12], ['fish', 5], ['fuel', 30], ['milk', 3], ['total', null]], [['item', 'crates'], ['water', 2], ['fish', 8], ['fuel', 41], ['milk', 6], ['total', null]]], ['B6'], '=SUM(B2:B5)', ['=SUM(', 'B2:B5', ')'], 'SUM', 1],
    ['e3', [[['item', 'price', 'with tax', '', 'tax'], ['water', 100, null, '', 1.07], ['fish', 200, null], ['fuel', 50, null]], [['item', 'price', 'with tax', '', 'tax'], ['water', 10, null, '', 1.1], ['fish', 70, null], ['fuel', 300, null]]], ['C2:C4'], '=B2*$E$2', ['=', 'B2', '*', '$E$2'], '$', 2],
    ['e4', [[['item', 'crates', 'plan'], ['water', 12, null], ['fish', 5, null], ['fuel', 30, null], ['milk', 3, null]], [['item', 'crates', 'plan'], ['water', 10, null], ['fish', 9, null], ['fuel', 0, null], ['milk', 44, null]]], ['C2:C5'], '=IF(B2<10,"buy","ok")', ['=IF(', 'B2<10', ',', '"buy"', ',', '"ok"', ')'], 'IF', 2],
    ['e5', [[['job', 'status', '', 'late jobs'], ['pump', 'done', '', null], ['fan', 'late'], ['lift', 'late'], ['door', 'done'], ['light', 'late']], [['job', 'status', '', 'late jobs'], ['pump', 'late', '', null], ['fan', 'done'], ['lift', 'done'], ['door', 'done'], ['light', 'done']]], ['D2'], '=COUNTIF(B2:B6,"late")', ['=COUNTIF(', 'B2:B6', ',', '"late"', ')'], 'COUNTIF', 3],
    ['e6', [[['planet', 'crates', '', 'planet', 'total'], ['Moon', 25, '', 'Mars', null], ['Mars', 40, '', 'Moon', null], ['Mars', 60, '', 'Venus', null], ['Venus', 10], ['Moon', 35]], [['planet', 'crates', '', 'planet', 'total'], ['Moon', 5, '', 'Mars', null], ['Moon', 15, '', 'Moon', null], ['Venus', 8, '', 'Venus', null], ['Mars', 70], ['Moon', 1]]], ['E2:E4'], '=SUMIF($A$2:$A$6,D2,$B$2:$B$6)', ['=SUMIF(', '$A$2:$A$6', ',', 'D2', ',', '$B$2:$B$6', ')'], 'SUMIF', 3],
    ['e7', [[['trip', 'hours', '', 'usual'], [1, 6, '', null], [2, 5], [3, 7], [4, 6], [5, 90]], [['trip', 'hours', '', 'usual'], [1, 80, '', null], [2, 4], [3, 3], [4, 5], [5, 4]]], ['D2'], '=MEDIAN(B2:B6)', ['=MEDIAN(', 'B2:B6', ')'], 'MEDIAN', 4],
    ['e8', [[['typed', 'clean'], [' pump-01', null], ['Fan-02 ', null], ['PUMP-01', null]], [['typed', 'clean'], ['door-04  ', null], [' lift-03', null], ['Lift-03', null]]], ['B2:B4'], '=UPPER(TRIM(A2))', ['=UPPER(', 'TRIM(', 'A2', ')', ')'], 'TRIM', 4],
    ['e9', [[['code', 'name', '', 'code', 'name'], ['M1', null, '', 'M1', 'Mars'], ['X9', null, '', 'V2', 'Venus'], ['V2', null, '', 'I3', 'Io']], [['code', 'name', '', 'code', 'name'], ['I3', null, '', 'M1', 'Mars'], ['V2', null, '', 'V2', 'Venus'], ['Z0', null, '', 'I3', 'Io']]], ['B2:B4'], '=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4,"none")', ['=XLOOKUP(', 'A2', ',', '$D$2:$D$4', ',', '$E$2:$E$4', ',', '"none"', ')'], 'XLOOKUP', 4],
    ['e10', [[['month', 'crates', 'change'], ['Jan', 40, ''], ['Feb', 50, null], ['Mar', 40, null], ['Apr', 60, null]], [['month', 'crates', 'change'], ['Jan', 10, ''], ['Feb', 5, null], ['Mar', 20, null], ['Apr', 20, null]]], ['C3:C5'], '=(B3-B2)/B2', ['=(', 'B3', '-', 'B2', ')', '/', 'B2'], '%', 5],
    ['e11', [[['planet', 'status', 'crates', '', 'Mars done'], ['Mars', 'done', 40, '', null], ['Mars', 'late', 60], ['Moon', 'done', 25], ['Mars', 'done', 20], ['Moon', 'late', 35]], [['planet', 'status', 'crates', '', 'Mars done'], ['Moon', 'done', 11, '', null], ['Mars', 'done', 7], ['Mars', 'done', 2], ['Mars', 'late', 90], ['Moon', 'done', 3]]], ['E2'], '=SUMIFS(C2:C6,A2:A6,"Mars",B2:B6,"done")', ['=SUMIFS(', 'C2:C6', ',', 'A2:A6', ',', '"Mars"', ',', 'B2:B6', ',', '"done"', ')'], 'SUMIFS', 5],
    ['e12', [[['planet', 'status', 'crates', '', 'report'], ['Mars', 'done', 40, 'total', null], ['Moon', 'late', 25, 'late', null], ['Venus', 'done', 10, 'top', null], ['Io', 'late', 75]], [['planet', 'status', 'crates', '', 'report'], ['Mars', 'done', 90, 'total', null], ['Moon', 'done', 20, 'late', null], ['Venus', 'late', 30, 'top', null], ['Io', 'done', 60]]], ['E2', 'E3', 'E4'], '=SUM(C2:C5)\n=COUNTIF(B2:B5,"late")/COUNTA(B2:B5)\n=XLOOKUP(MAX(C2:C5),C2:C5,A2:A5)', ['=SUM(|', 'C2:C5', ')', '=COUNTIF(|', 'B2:B5', ',', '"late"', ')', '/', 'COUNTA(', 'B2:B5', ')', '=XLOOKUP(|', 'MAX(', 'C2:C5', ')', ',', 'C2:C5', ',', 'A2:A5', ')'], 'report', 5]
  ].map(function (r, i, all) { return { id: r[0], web: true, xl: true, kind: 'xl', sheets: r[1], cells: r[2], starter: '', solution: r[3], keys: r[4].filter(function (k, n, a) { return a.indexOf(k) === n; }), type: r[4], tag: r[5], planet: r[6], par: count(r[3]), boss: i === all.length - 1 }; });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }

  function oops(why, v, n) { return { why: why, v: v, n: n }; }
  function Err(c) { this.code = c; } // ค่า error ในช่อง เช่น #N/A
  function plain(s) { return String(s).replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' '); } // iPhone เปลี่ยน " เป็นตัวโค้ง
  function lex(s) {
    var out = [], m, i = 0, re = /\s+|"((?:[^"]|"")*)"|(\d+\.?\d*|\.\d+)|(\$?[A-Za-z]{1,2}\$?\d+)(?![\w(])|([A-Za-z][A-Za-z.]*)(?=\s*\()|(TRUE|FALSE)\b|(<>|<=|>=|[-+*\/^&=<>%(),:;])/iy;
    while (i < s.length) {
      re.lastIndex = i; m = re.exec(s); if (!m) throw s[i] === '"' ? oops('equote') : /[A-Za-z]/.test(s[i]) ? oops('eword', /^[\w.]+/.exec(s.slice(i))[0]) : oops('echar', s[i]);
      i = re.lastIndex; if (m[1] != null) out.push({ t: 's', v: m[1].replace(/""/g, '"') }); else if (m[2]) out.push({ t: 'n', v: +m[2] }); else if (m[3]) out.push({ t: 'r', v: m[3].toUpperCase() }); else if (m[4]) out.push({ t: 'f', v: m[4].toUpperCase() }); else if (m[5]) out.push({ t: 'b', v: m[5].toUpperCase() === 'TRUE' }); else if (m[6]) out.push({ t: 'o', v: m[6] });
    } return out;
  }
  function count(code) { // ฟังก์ชัน + เครื่องหมายคำนวณ อย่างน้อยบรรทัดละ 1
    return plain(code).split('\n').filter(function (l) { return l.trim(); }).reduce(function (n, l) { var k = 0; try { k = lex(l.trim().replace(/^=/, '')).filter(function (t) { return t.t === 'f' || t.t === 'o' && /[-+*\/^&=<>]/.test(t.v); }).length; } catch (e) { k = 1; } return n + Math.max(1, k); }, 0);
  }
  function pos(r) { var m = /^(\$?)([A-Z]+)(\$?)(\d+)$/.exec(r), c = 0; m[2].split('').forEach(function (x) { c = c * 26 + x.charCodeAt(0) - 64; }); return { c: c - 1, r: +m[4] - 1, fc: !!m[1], fr: !!m[3] }; }
  function name(c, r) { return String.fromCharCode(65 + c) + (r + 1); }
  function num(v) { if (v instanceof Err) throw v; if (v == null || v === '') return 0; if (typeof v === 'boolean') return +v; if (typeof v === 'number') return v; if (v.trim() && !isNaN(v)) return +v; throw new Err('#VALUE!'); }
  function str(v) { if (v instanceof Err) throw v; return v == null ? '' : typeof v === 'boolean' ? String(v).toUpperCase() : String(v); }
  function cmp(a, b) { [a, b].forEach(function (v) { if (v instanceof Err) throw v; }); if (a == null) a = typeof b === 'string' ? '' : 0; if (b == null) b = typeof a === 'string' ? '' : 0; var k = function (v) { return typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2; }; if (k(a) !== k(b)) return k(a) - k(b); if (typeof a === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); } return a < b ? -1 : a > b ? 1 : 0; }
  function fits(v, c) { // เงื่อนไขของ COUNTIF/SUMIF
    var m = typeof c === 'string' && /^(<>|<=|>=|<|>|=)?([\s\S]*)$/.exec(c), op = m && m[1] || '=', x = m ? m[2] !== '' && !isNaN(m[2]) ? +m[2] : m[2] : c, d; if (v instanceof Err) return false; if (v == null && op !== '<>') return x === '' ; if (typeof v !== typeof x) return op === '<>';
    if (typeof x === 'string' && /[*?]/.test(x) && /^(=|<>)$/.test(op)) return new RegExp('^' + x.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i').test(v) === (op === '='); d = cmp(v, x); return op === '=' ? !d : op === '<>' ? !!d : op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0;
  }
  function nums(a) { var o = []; a.forEach(function (x) { if (x && x.range) x.range.forEach(function (v) { if (v instanceof Err) throw v; if (typeof v === 'number') o.push(v); }); else o.push(num(x)); }); return o; }
  function rng(x, f) { if (!x || !x.range) throw oops('erange', f); return x.range; }
  function same(a, b) { if (a.length !== b.length) throw oops('esize'); return a; }
  function sum(a) { return a.reduce(function (p, q) { return p + q; }, 0); }
  function mean(a) { if (!a.length) throw new Err('#DIV/0!'); return sum(a) / a.length; }
  function pick(pairs, n) { return Array.from({ length: n }, function (_, i) { return i; }).filter(function (i) { return pairs.every(function (p) { return fits(p[0][i], p[1]); }); }); }
  function pairs(a, f) { if (a.length % 2 || !a.length) throw oops('eargs', f); var o = []; for (var i = 0; i < a.length; i += 2) { rng(a[i], f); if (i) same(a[i].range, a[0].range); o.push([a[i].range, one(a[i + 1])]); } return o; }
  function one(v) { if (v && v.range) { if (v.range.length === 1) return v.range[0]; throw oops('emany'); } return v; }
  var at = function (r, ix) { return ix.map(function (i) { return r[i]; }).filter(function (v) { return typeof v === 'number'; }); };
  /* [น้อยสุด, มากสุด, ทำ] */
  var FN = {
    SUM: [1, 99, function (a) { return sum(nums(a)); }], AVERAGE: [1, 99, function (a) { return mean(nums(a)); }], MIN: [1, 99, function (a) { a = nums(a); return a.length ? Math.min.apply(0, a) : 0; }], MAX: [1, 99, function (a) { a = nums(a); return a.length ? Math.max.apply(0, a) : 0; }],
    MEDIAN: [1, 99, function (a) { a = nums(a).sort(function (p, q) { return p - q; }); if (!a.length) throw new Err('#NUM!'); var h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; }],
    COUNT: [1, 99, function (a) { return a.reduce(function (n, x) { return n + (x && x.range ? x.range.filter(function (v) { return typeof v === 'number'; }).length : typeof x === 'number' ? 1 : 0); }, 0); }], COUNTA: [1, 99, function (a) { return a.reduce(function (n, x) { return n + (x && x.range ? x.range.filter(function (v) { return v != null; }).length : 1); }, 0); }],
    COUNTIF: [2, 2, function (a) { return pick(pairs(a, 'COUNTIF'), rng(a[0]).length).length; }], COUNTIFS: [2, 20, function (a) { return pick(pairs(a, 'COUNTIFS'), a[0].range.length).length; }],
    SUMIF: [2, 3, function (a) { var r = rng(a[0], 'SUMIF'), s = a[2] ? same(rng(a[2], 'SUMIF'), r) : r; return sum(at(s, pick([[r, one(a[1])]], r.length))); }], SUMIFS: [3, 21, function (a) { var s = rng(a[0], 'SUMIFS'), p = pairs(a.slice(1), 'SUMIFS'); same(p[0][0], s); return sum(at(s, pick(p, s.length))); }],
    AVERAGEIF: [2, 3, function (a) { var r = rng(a[0], 'AVERAGEIF'), s = a[2] ? same(rng(a[2], 'AVERAGEIF'), r) : r; return mean(at(s, pick([[r, one(a[1])]], r.length))); }],
    ROUND: [2, 2, function (a) { var p = Math.pow(10, num(one(a[1]))), x = num(one(a[0])); return Math.sign(x) * Math.round(+(Math.abs(x) * p).toPrecision(14)) / p; }], ABS: [1, 1, function (a) { return Math.abs(num(one(a[0]))); }],
    AND: [1, 99, function (a) { return a.every(function (x) { return !!num(one(x)); }); }], OR: [1, 99, function (a) { return a.some(function (x) { return !!num(one(x)); }); }], NOT: [1, 1, function (a) { return !num(one(a[0])); }],
    TRIM: [1, 1, function (a) { return str(one(a[0])).replace(/ +/g, ' ').replace(/^ | $/g, ''); }], UPPER: [1, 1, function (a) { return str(one(a[0])).toUpperCase(); }], LOWER: [1, 1, function (a) { return str(one(a[0])).toLowerCase(); }], LEN: [1, 1, function (a) { return str(one(a[0])).length; }],
    LEFT: [1, 2, function (a) { return str(one(a[0])).slice(0, a.length > 1 ? num(one(a[1])) : 1); }], RIGHT: [1, 2, function (a) { var n = a.length > 1 ? num(one(a[1])) : 1; return n ? str(one(a[0])).slice(-n) : ''; }],
    XLOOKUP: [3, 4, function (a) { var k = one(a[0]), r = rng(a[1], 'XLOOKUP'), s = same(rng(a[2], 'XLOOKUP'), r); for (var i = 0; i < r.length; i++) if (r[i] != null && typeof r[i] === typeof k && !cmp(r[i], k)) return s[i]; if (a.length > 3) return one(a[3]); throw new Err('#N/A'); }]
  };
  function calc(src, get, dc, dr) { // สูตรหนึ่งช่อง → ค่า | Err · get(คอลัมน์, แถว) → ค่า · dc/dr = ระยะที่ลาก
    var ts = lex(src), i = 0;
    function peek(v) { return ts[i] && ts[i].t === 'o' && ts[i].v === v; } function need(v) { if (!peek(v)) throw ts[i] ? oops('enear', ts[i].v) : oops(v === ')' ? 'eparen' : 'eend'); i++; }
    function ref(r) { var p = pos(r), c = p.c + (p.fc ? 0 : dc), w = p.r + (p.fr ? 0 : dr); if (c < 0 || w < 0) throw new Err('#REF!'); return { c: c, r: w }; }
    function atom() {
      var t = ts[i++]; if (!t) throw oops('eend'); if (t.t === 'n' || t.t === 's' || t.t === 'b') return t.v;
      if (t.t === 'r') { var a = ref(t.v), b = a; if (peek(':')) { i++; var e = ts[i++]; if (!e || e.t !== 'r') throw oops('erng'); b = ref(e.v); } else return { range: [get(a.c, a.r)] }; var o = []; for (var y = Math.min(a.r, b.r); y <= Math.max(a.r, b.r); y++) for (var x = Math.min(a.c, b.c); x <= Math.max(a.c, b.c); x++) o.push(get(x, y)); return { range: o }; }
      if (t.t === 'f') return call(t.v); if (t.v === '(') { var v = expr(0); need(')'); return v; } if (t.v === '-') return -num(one(expr(6))); if (t.v === '+') return expr(6); throw oops('enear', t.v);
    }
    function call(f) {
      need('('); var a = [], bad = []; if (!peek(')')) for (;;) { try { a.push(peek(',') || peek(')') ? null : expr(0)); bad.push(null); } catch (e) { if (!(e instanceof Err)) throw e; bad.push(e); a.push(e); skip(); } if (peek(',')) { i++; continue; } if (peek(';')) throw oops('esemi'); break; } need(')');
      if (f === 'IFERROR') { if (a.length !== 2) throw oops('eargs', f); var v = a[0] instanceof Err ? a[0] : one(a[0]); return v instanceof Err ? one(a[1]) : v; }
      if (f === 'IF') { if (a.length < 2 || a.length > 3) throw oops('eargs', f); if (bad[0]) throw bad[0]; var k = num(one(a[0])) ? 1 : 2; if (bad[k]) throw bad[k]; return k < a.length ? one(a[k]) : false; }
      if (!Object.prototype.hasOwnProperty.call(FN, f)) throw oops('efn', f); if (a.length < FN[f][0] || a.length > FN[f][1]) throw oops('eargs', f); bad.forEach(function (e) { if (e) throw e; }); return FN[f][2](a);
    }
    function skip() { var d = 0; for (; i < ts.length; i++) { if (ts[i].v === '(' && ts[i].t === 'o' || 0) d++; else if (peek(')')) { if (!d) return; d--; } else if (peek(',') && !d) return; } }
    var LV = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
    function expr(min) {
      var l = atom(); while (peek('%')) { i++; l = num(one(l)) / 100; }
      while (ts[i] && ts[i].t === 'o' && LV[ts[i].v] && LV[ts[i].v] > min) { var o = ts[i++].v, r = expr(LV[o]), d; l = one(l); r = one(r); if (LV[o] === 1) { d = cmp(l, r); l = o === '=' ? !d : o === '<>' ? !!d : o === '<' ? d < 0 : o === '>' ? d > 0 : o === '<=' ? d <= 0 : d >= 0; } else if (o === '&') l = str(l) + str(r); else { l = num(l); r = num(r); if (o === '/' && !r) throw new Err('#DIV/0!'); l = o === '+' ? l + r : o === '-' ? l - r : o === '*' ? l * r : o === '/' ? l / r : Math.pow(l, r); } }
      return l;
    }
    try { var v = one(expr(0)); if (i < ts.length) throw ts[i].v === ';' ? oops('esemi') : oops('enear', ts[i].v); return v == null ? 0 : v; } catch (e) { if (e instanceof Err) return e; throw e; }
  }
  function span(c) { var p = c.split(':').map(pos), a = p[0], b = p[1] || a, o = []; for (var r = a.r; r <= b.r; r++) for (var x = a.c; x <= b.c; x++) o.push([x, r]); return o; }
  function fill(lv, code, sheet) { // → {ช่อง: ค่า} · โยน {why, v, line} เมื่อสูตรเขียนผิด
    var g = sheet.map(function (r) { return r.slice(); }), out = {}, rows = plain(code).split('\n').map(function (l, i) { return { s: l.trim(), n: i + 1 }; }).filter(function (l) { return l.s; }), busy = {}, plan = {};
    if (rows.length > lv.cells.length) throw Object.assign(oops('elines', '', lv.cells.length), { line: rows[lv.cells.length].n });
    rows.forEach(function (l, i) { var s = span(lv.cells[i]); s.forEach(function (p) { plan[name(p[0], p[1])] = { s: l.s, n: l.n, dc: p[0] - s[0][0], dr: p[1] - s[0][1] }; }); });
    function get(c, r) { var k = name(c, r); if (k in plan) return val(k); var v = (g[r] || [])[c]; return v === '' || v === undefined ? null : v; }
    function val(k) { if (k in out) return out[k]; var p = plan[k]; if (busy[k]) throw Object.assign(oops('eloop', k), { line: p.n }); busy[k] = true; if (p.s[0] !== '=') throw Object.assign(oops('eeq'), { line: p.n }); try { out[k] = calc(p.s.slice(1), get, p.dc, p.dr); } catch (e) { if (e.why && !e.line) e.line = p.n; throw e; } return out[k]; }
    Object.keys(plan).forEach(val); return out;
  }
  function show(v) { return v instanceof Err ? v.code : typeof v === 'number' ? String(+v.toFixed(4)) : typeof v === 'boolean' ? String(v).toUpperCase() : v == null ? '' : v; }
  function judge(lv, code, i) { // → {bad, got}
    var want = fill(lv, lv.solution, lv.sheets[i]), got, k, a, b; try { got = fill(lv, code, lv.sheets[i]); } catch (e) { if (!e.why) throw e; return { bad: e, got: null }; }
    for (k in want) { a = want[k]; b = got[k]; if (!(k in got)) return { bad: { why: 'enone', v: k }, got: got }; if (b instanceof Err) return { bad: { why: { '#DIV/0!': 'ediv', '#N/A': 'ena', '#VALUE!': 'evalue' }[b.code] || 'eerr', v: k, n: b.code }, got: got }; if (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a)) : a !== b) return { bad: { why: k === name.apply(0, span(lv.cells[0])[0]) || lv.cells.length > 1 ? 'ediff' : 'efill', v: k, n: show(a), got: show(b) }, got: got }; }
    return { bad: null, got: got };
  }

  function stage(host, lv) {
    function grid(got, off) { // ชีต: หัวคอลัมน์ A B C, เลขแถว, ช่องที่ต้องเติม = ? (หลายบรรทัด = ?1 ?2)
      var s = lv.sheets[0], w = Math.max.apply(0, s.map(function (r) { return r.length; })), q = {}; lv.cells.forEach(function (c, i) { span(c).forEach(function (p) { q[name(p[0], p[1])] = lv.cells.length > 1 ? '?' + (i + 1) : '?'; }); });
      return { grid: true, cols: [''].concat(Array.from({ length: w }, function (_, i) { return String.fromCharCode(65 + i); })), rows: s.map(function (r, y) { return [y + 1].concat(Array.from({ length: w }, function (_, x) { var k = name(x, y); return got && k in got ? show(got[k]) : q[k] || show(r[x]); })); }), hot: Object.keys(q), off: off };
    }
    return root.CodeSpaceScreen(host, {
      pages: ['sheet'], label: function () { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].esheet; }, page: function () { return grid(); }, out: TEXT, outKey: 'eresult', noneKey: 'eresult', gift: '',
      check: async function (code) {
        if (!code.trim()) return { pass: false, stars: 0, commands: 0, bad: { why: 'eempty' } };
        var n = count(code), r = judge(lv, code, 0); return { pass: !r.bad, commands: n, bad: r.bad, stars: r.bad ? 0 : 1 | (judge(lv, code, 1).bad ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.got ? grid(r.got, r.bad && r.bad.v) : null };
      }
    });
  }

  var TEXT = {
    th: {
      setxl: 'Excel', esheet: 'ตาราง', eresult: 'ผลลัพธ์', gXl: 'ค่าถูกทุกช่อง', winXl: 'รายงานพร้อมส่งกัปตัน',
      e1: 'สูตรแรก', e2: 'รวมทั้งคอลัมน์', e3: 'ลากลงแล้วไม่เพี้ยน', e4: 'ให้ตารางตัดสินใจ', e5: 'นับงานที่ช้า', e6: 'รวมทีละดาว', e7: 'ค่าปกติคือเท่าไร', e8: 'ชื่อพิมพ์มั่ว', e9: 'รหัสนี้คืออะไร', e10: 'โตขึ้นกี่เปอร์เซ็นต์', e11: 'กรองสองเงื่อนไข', e12: 'รายงานหน้าเดียว',
      e1b: 'แต่ละช่องมีชื่อจากคอลัมน์กับแถว เช่น `B2` สูตรเริ่มด้วย `=` เสมอ หาราคารวมของน้ำในช่อง `D2` โดยเอาจำนวนคูณราคา',
      e2b: '`SUM()` บวกทุกช่องในช่วงที่บอก `B2:B5` แปลว่าตั้งแต่ B2 ถึง B5 ใส่ผลรวมใน `B6`',
      e3b: 'สูตรนี้จะลากจาก `C2` ลงไปถึง `C4` พอลากแล้วชื่อช่องเลื่อนตาม ใส่ `$` หน้าตัวที่ห้ามเลื่อน เอาราคาคูณภาษีที่ `E2`',
      e4b: '`IF()` มีสามส่วน: เงื่อนไข ค่าถ้าใช่ ค่าถ้าไม่ใช่ ถ้าของเหลือน้อยกว่า 10 ให้ขึ้น `buy` ไม่อย่างนั้นขึ้น `ok` ลากลงถึง `C5`',
      e5b: 'กัปตันอยากรู้ว่างานช้ากี่งาน `COUNTIF()` นับช่องที่ตรงกับเงื่อนไข นับคำว่า `late` ในคอลัมน์ B',
      e6b: '`SUMIF()` บวกเฉพาะแถวที่ตรง บอกช่วงที่ใช้หา สิ่งที่หา แล้วช่วงที่จะบวก สรุปจำนวนลังของแต่ละดาว ลากลงถึง `E4`',
      e7b: 'เที่ยวหนึ่งยานเสียเลยใช้ไป 90 ชั่วโมง ค่าเฉลี่ยจึงสูงเกินจริง `MEDIAN()` เอาค่าตรงกลางหลังเรียง บอกเวลาปกติได้ดีกว่า',
      e8b: 'รหัสเดียวกันแต่พิมพ์ไม่เหมือนกัน จะนับรวมกันไม่ได้ `TRIM()` ตัดช่องว่างหัวท้าย `UPPER()` ทำเป็นตัวใหญ่ ใช้ซ้อนกันได้ ลากลงถึง `B4`',
      e9b: '`XLOOKUP()` เอารหัสไปหาในคอลัมน์หนึ่ง แล้วตอบจากอีกคอลัมน์ หาชื่อดาวจากตารางขวา ถ้าไม่เจอให้ขึ้น `none` ลากลงถึง `B4`',
      e10b: 'เทียบกับเดือนก่อน: เอาเดือนนี้ลบเดือนก่อน แล้วหารด้วยเดือนก่อน ได้ 0.25 แปลว่าเพิ่ม 25% เริ่มที่ `C3` ลากลงถึง `C5`',
      e11b: '`SUMIFS()` กรองได้หลายเงื่อนไข เริ่มด้วยช่วงที่จะบวก แล้วตามด้วยช่วงกับค่าทีละคู่ รวมลังของ `Mars` ที่ `done` แล้ว',
      e12b: 'เขียนสามสูตร บรรทัดละช่อง: ลังทั้งหมด, งาน `late` คิดเป็นเท่าไรของทั้งหมด (หารด้วย `COUNTA()` ที่นับทุกงาน), ดาวที่ลังเยอะสุด (`MAX()` หาค่ามากสุด)',
      e1h1: 'จำนวนอยู่ B2 ราคาอยู่ C2 คูณใช้ *', e1h2: '=B2*C2', e2h1: 'ช่วงเขียนด้วย : คั่นช่องแรกกับช่องสุดท้าย', e2h2: '=SUM(B2:B5)', e3h1: 'B2 ต้องเลื่อน แต่ภาษีต้องอยู่ที่เดิม', e3h2: '=B2*$E$2', e4h1: 'ข้อความอยู่ใน " " คั่นแต่ละส่วนด้วยจุลภาค', e4h2: '=IF(B2<10,"buy","ok")', e5h1: 'ช่วงก่อน แล้วค่อยคำที่หา', e5h2: '=COUNTIF(B2:B6,"late")', e6h1: 'สองช่วงต้องล็อกด้วย $ แต่ D2 ต้องเลื่อน', e6h2: '=SUMIF($A$2:$A$6,D2,$B$2:$B$6)',
      e7h1: 'ใช้เหมือน SUM', e7h2: '=MEDIAN(B2:B6)', e8h1: 'ใส่ TRIM ไว้ในวงเล็บของ UPPER', e8h2: '=UPPER(TRIM(A2))', e9h1: 'ลำดับ: หาอะไร, หาที่ไหน, ตอบจากไหน, ถ้าไม่เจอ', e9h2: '=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4,"none")', e10h1: 'ใส่วงเล็บครอบการลบ ไม่งั้นจะหารก่อน', e10h2: '=(B3-B2)/B2', e11h1: 'ช่วงที่บวกมาก่อน ต่างจาก SUMIF', e11h2: '=SUMIFS(C2:C6,A2:A6,"Mars",B2:B6,"done")', e12h1: 'บรรทัดสามใช้ XLOOKUP หาค่าที่ MAX บอก', e12h2: '=SUM(C2:C5) แล้ว =COUNTIF(B2:B5,"late")/COUNTA(B2:B5) แล้ว =XLOOKUP(MAX(C2:C5),C2:C5,A2:A5)',
      weempty: 'ยังไม่มีสูตร', weeq: 'สูตรต้องเริ่มด้วย =', wequote: 'เครื่องหมาย " ไม่ครบคู่', weword: 'ไม่รู้จัก {v} ถ้าเป็นข้อความให้ใส่ใน " "', wechar: 'อ่าน {v} ไม่ออก', wenear: 'สูตรผิดแถว {v}', weparen: 'ยังไม่ได้ปิดวงเล็บ', weend: 'สูตรยังเขียนไม่จบ', werng: 'หลัง : ต้องเป็นชื่อช่อง', wesemi: 'คั่นแต่ละส่วนด้วยจุลภาค ไม่ใช่ ;', weargs: '{v} มีจำนวนส่วนในวงเล็บไม่ถูก', wefn: 'ไม่มีฟังก์ชัน {v} ในด่านนี้', werange: '{v} ต้องใช้ช่วง เช่น B2:B6', wesize: 'สองช่วงต้องยาวเท่ากัน', wemany: 'ตรงนี้ใช้ได้ทีละช่อง ไม่ใช่ทั้งช่วง', weloop: '{v} ใช้ค่าของตัวเอง', welines: 'มีสูตรเกินมา ต้องการแค่ {n}', wenone: 'ช่อง {v} ยังว่าง', wediv: 'ช่อง {v} หารด้วยศูนย์', wena: 'ช่อง {v} หาไม่เจอ', wevalue: 'ช่อง {v} เอาข้อความไปคำนวณ', weerr: 'ช่อง {v} ได้ {n}', wediff: '{v} ต้องได้ {n} แต่ได้ {got}', wefill: 'ช่องแรกถูก แต่พอลากลง {v} ต้องได้ {n} กลับได้ {got} ดูว่าช่องไหนควรมี $'
    },
    en: {
      setxl: 'Excel', esheet: 'Sheet', eresult: 'Result', gXl: 'Every cell is right', winXl: 'The report is ready for the captain',
      e1: 'The first formula', e2: 'Add a column', e3: 'Fill down safely', e4: 'Buy or not', e5: 'Late jobs', e6: 'Planet totals', e7: 'What is usual', e8: 'Messy names', e9: 'What is this code', e10: 'Up or down', e11: 'Two rules', e12: 'The report',
      e1b: 'Each cell is named by its column and row, like `B2`. A formula always starts with `=`. Find the total for water in `D2`: crates times price.',
      e2b: '`SUM()` adds every cell in a range. `B2:B5` means from B2 to B5. Put the total in `B6`.',
      e3b: 'This formula is filled from `C2` down to `C4`. When it is filled, the cell names move too. Put `$` before the parts that must not move. Multiply the price by the tax in `E2`.',
      e4b: '`IF()` has three parts: the test, the value if true, the value if false. If there are fewer than 10 crates show `buy`, if not show `ok`. It fills down to `C5`.',
      e5b: 'The captain asks how many jobs are late. `COUNTIF()` counts the cells that match. Count the word `late` in column B.',
      e6b: '`SUMIF()` adds only the rows that match. Give the range to look in, what to look for, then the range to add. Find the crates for each planet. It fills down to `E4`.',
      e7b: 'On one trip the ship broke and it took 90 hours, so the average is too high. `MEDIAN()` takes the middle value after sorting. It shows the usual time better.',
      e8b: 'The same code is typed in different ways, so it cannot be counted together. `TRIM()` cuts spaces from the ends and `UPPER()` makes capital letters. Put one inside the other. It fills down to `B4`.',
      e9b: '`XLOOKUP()` finds a code in one column and answers from another. Find the planet names from the table on the right. If there is no match show `none`. It fills down to `B4`.',
      e10b: 'Compare with the month before: this month minus last month, divided by last month. 0.25 means 25% more. Start at `C3` and fill down to `C5`.',
      e11b: '`SUMIFS()` can use many rules. Start with the range to add, then give a range and a value for each rule. Add the crates for `Mars` that are `done`.',
      e12b: 'Write three formulas, one line for each cell: all the crates; what part of the jobs is `late` (divide by `COUNTA()`, which counts every job); the planet with the most crates (`MAX()` finds the biggest).',
      e1h1: 'Crates are in B2 and the price is in C2. Use * to multiply.', e1h2: '=B2*C2', e2h1: 'Write a range with : between the first and last cell.', e2h2: '=SUM(B2:B5)', e3h1: 'B2 must move, but the tax must stay.', e3h2: '=B2*$E$2', e4h1: 'Text goes inside " ". Put commas between the parts.', e4h2: '=IF(B2<10,"buy","ok")', e5h1: 'The range first, then the word.', e5h2: '=COUNTIF(B2:B6,"late")', e6h1: 'Lock both ranges with $, but D2 must move.', e6h2: '=SUMIF($A$2:$A$6,D2,$B$2:$B$6)',
      e7h1: 'It works like SUM.', e7h2: '=MEDIAN(B2:B6)', e8h1: 'Put TRIM inside the brackets of UPPER.', e8h2: '=UPPER(TRIM(A2))', e9h1: 'The order: what to find, where to look, where to answer from, and what to show if missing.', e9h2: '=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4,"none")', e10h1: 'Put brackets around the minus part, or it will divide first.', e10h2: '=(B3-B2)/B2', e11h1: 'The range to add comes first. SUMIF is different.', e11h2: '=SUMIFS(C2:C6,A2:A6,"Mars",B2:B6,"done")', e12h1: 'On line three, use XLOOKUP to find the value MAX gives.', e12h2: '=SUM(C2:C5) then =COUNTIF(B2:B5,"late")/COUNTA(B2:B5) then =XLOOKUP(MAX(C2:C5),C2:C5,A2:A5)',
      weempty: 'There is no formula yet.', weeq: 'A formula must start with =', wequote: 'A " mark is missing.', weword: '{v} is not known. If it is text, put it inside " ".', wechar: '{v} cannot be read here.', wenear: 'Something is wrong near {v}.', weparen: 'A bracket is not closed.', weend: 'The formula is not finished.', werng: 'After : there must be a cell name.', wesemi: 'Put commas between the parts, not ;', weargs: '{v} has the wrong number of parts in its brackets.', wefn: 'There is no function {v} in this level.', werange: '{v} needs a range, like B2:B6.', wesize: 'Both ranges must be the same length.', wemany: 'Use one cell here, not a whole range.', weloop: '{v} uses its own value.', welines: 'There are too many formulas. You need {n}.', wenone: 'Cell {v} is still empty.', wediv: 'Cell {v} divides by zero.', wena: 'Cell {v} found no match.', wevalue: 'Cell {v} does maths with text.', weerr: 'Cell {v} shows {n}.', wediff: '{v} should be {n}, but it is {got}.', wefill: 'The first cell is right, but after filling down {v} should be {n} and it is {got}. Check which cell needs $.'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, FN: FN, level: level, count: count, calc: calc, fill: fill, judge: judge, show: show, name: name, stage: stage };
});
