/* report-dashboard.fin.js — แบบรายงานรายรับ-รายจ่ายใน "นำเสนอรายงาน" (window.ReportFin): ภาพรวม · รายจ่าย · งบ · เงินสด (รอรับและรอจ่าย/เงินในบัญชี) · ภาษีและเอกสาร
   ตัวเลขมาจาก report-dashboard.model.js (fin*) · รายการที่ยังไม่ได้รับ/จ่ายจริงไม่นับเป็นรายรับรายจ่าย (x.wait)
   สถานะหน้าจอใน state.rv: bg = { หมวด: งบต่อเดือน } ที่ผู้ใช้ตั้ง, bp = 'all' งบในไฟล์เป็นของทั้งช่วง (ไม่มี = ต่อเดือน), mon = เดือนที่เลือก, push = เตือนเข้าเครื่อง */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, W = w.ReportLaw, L = K.L, esc = K.esc, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, B = X.B, item = W.item, sub = W.sub;
  K.TERM.regular = ['รายการชื่อเดียวกันที่จ่ายเดือนละครั้ง ติดกันอย่างน้อย 3 เดือน ยอดใกล้เคียงกัน', 'The same item paid once a month for at least 3 months in a row, for a similar amount'];
  K.TERM.after = ['เงินในบัญชีลบบิลทุกใบที่ครบกำหนดภายใน 30 วันและที่เลยกำหนดแล้ว ไม่รวมเงินที่รอรับ', 'Balance minus every bill due within 30 days or overdue. Money still to come in is not counted'];
  K.TERM.vatd = ['ภาษีขายลบภาษีซื้อตามไฟล์', 'Output VAT minus input VAT, as in the file'];
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function exp(x) { return x.exp; } function wt(x) { return x.wait; }
  function month() { var m = K.m(), b = rv().mon && K.perList().filter(function (q) { return K.iso(q.from) === rv().mon && q.u === 'm'; })[0]; return b ? b.from : m.dated ? new Date(m.last.getFullYear(), m.last.getMonth(), 1) : null; }
  function mname(d) { return d ? K.bLabel({ u: 'm', from: d }, 1) : ''; }
  function running(d) { return d.getFullYear() === now().getFullYear() && d.getMonth() === now().getMonth(); }
  function waits(s) { return all().filter(function (x) { return x.wait && (!s || x.side === s); }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity); }); }
  function late(x) { return M.overdue(x, now()); }
  function budgets(d) { return M.finBudget(all(), d || month(), rv().bg, rv().bp === 'all'); }
  function hasB() { return K.m().rows.some(function (x) { return x.budget > 0; }) || Object.keys(rv().bg || {}).length > 0; }

  function secs() {
    var m = K.m(), S = [['ov', L('ภาพรวม', 'Overview')]], has = function (f) { return m.rows.some(f); };
    if (has(exp) && m.span > 1) S.push(['ex', L('รายจ่าย', 'Expenses')]);
    if (m.roles.cat && has(exp)) S.push(['bg', L('งบ', 'Budget')]);
    if (has(wt)) S.push(['du', L('รอรับและรอจ่าย', 'To receive and pay'), 'cash']);
    if (M.finAccounts(m.rows).length) S.push(['ca', L('เงินในบัญชี', 'Accounts'), 'cash']);
    if (has(function (x) { return x.vat || x.wht; }) || m.roles.doc && has(exp)) S.push(['tx', L('ภาษีและเอกสาร', 'Tax and documents')]);
    return S.length > 1 ? S : [];
  }
  function empty() { return K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')); }

  /* ── ภาพรวม ── */
  function wli(x) { return item(x, esc(x.t), sub([esc(x.who !== x.t ? x.who : ''), B(x.wait)]), x.due ? W.left({ d: x.due }) : pill('', L('ไม่มีกำหนด', 'No due date'))); }
  K.CARD.fdue = function () { var a = waits(); if (!K.m().rows.some(wt)) return null; return [6, L('รอรับและรอจ่าย', 'To receive and pay') + tag(a.length), scr(a.map(function (x) { return item(x, esc(x.t), sub([x.side === 'in' ? L('รอรับ', 'To receive') : L('รอจ่าย', 'To pay'), B(x.wait)]), x.due ? W.left({ d: x.due }) : ''); }), 5) || K.none(L('ไม่มีรายการค้าง', 'Nothing outstanding'))]; };
  function gapT(v, l) { return v > l ? L('เกิน ' + big(v - l) + ' จากงบ ' + big(l), big(v - l) + ' over ' + big(l)) : L('เหลือ ' + big(l - v) + ' จากงบ ' + big(l), big(l - v) + ' left of ' + big(l)); }
  function brow(q) { var o = q.lim != null && q.v > q.lim; return K.row(q.k, big(q.v), q.lim ? 100 * q.v / q.lim : 0, { attr: ' data-dim="cat" data-val="' + esc(q.k) + '"', cls: o ? 'bad' : '', bar: o ? 'er' : '', sub: q.lim == null ? L('ยังไม่ได้ตั้งงบ', 'No budget set') : gapT(q.v, q.lim) }); }
  function bspan() { return rv().bp === 'all' && !Object.keys(rv().bg || {}).length ? '' : ' ' + mname(month()); }
  /* งบทั้งปีงบ: แต่ละไตรมาสเทียบงบของไตรมาสนั้น · ขีดบนแถบ = เวลาที่ผ่านไปของปี */
  K.CARD.fyear = function () {
    var m = K.m(), z = /^y(\d+)/.exec(rv().per || ''), g = m.y0 && m.dated && !(rv().bp === 'all' && !Object.keys(rv().bg || {}).length) ? M.finYear(m, all(), z ? +z[1] : M.yrOf(m.last, m.y0), rv().bg) : null; if (!g) return null;
    var D = function (k) { return new Date(Math.floor(k / 12), k % 12, 1); }, a = D(g.a), b = D(g.a + 12), n = now(), t = n < b ? Math.floor(100 * (n - a) / (b - a)) : null, p = Math.round(100 * g.v / g.l), bl = function (l, v, lim, end, o) { var ov = v > lim; o.cls = ov ? 'bad' : ''; o.bar = ov ? 'er' : ''; o.sub = o.sub || (ov ? L('เกิน ', 'Over by ') : end ? L('ไม่ได้ใช้ ', 'Unused ') : L('เหลือ ', 'Left ')) + big(Math.abs(lim - v)) + L(' จากงบ ', ' of ') + big(lim); return K.row(l, o.v || big(v), 100 * v / lim, o); };
    return [12, L('งบ', 'Budget ') + K.yearT(g.y).replace(/^ปีงบ/, 'ปี'), '<div class="rv-bars">' + bl(L('ใช้ไป ' + big(g.v) + ' จาก ' + big(g.l) + ' บาท', big(g.v) + ' of ' + big(g.l) + ' THB'), g.v, g.l, false, { v: num(p) + '%', mark: t, sub: (t == null ? '' : L('เวลาผ่านไป ' + num(t) + '%', num(t) + '% of the year gone') + ' · ') + (g.v > g.l ? L('เกินงบ ', 'Over by ') : L('เหลือ ', 'Left ')) + big(Math.abs(g.l - g.v)) }) +
      g.q.map(function (q, i) { return D(q.a) > n || !q.l ? '' : bl(L('ไตรมาส ', 'Q') + (i + 1) + ' ' + K.bLabel({ u: 'm', from: D(q.a) }) + '–' + K.bLabel({ u: 'm', from: D(q.a + 2) }), q.v, q.l, D(q.a + 3) <= n, {}); }).join('') + '</div>'];
  };
  K.CARD.budget = function () { if (!hasB()) return null; var a = budgets().filter(function (q) { return q.lim != null; }); return [6, L('ใช้จริงเทียบงบ', 'Spending against budget') + bspan(), a.length ? '<div class="rv-bars">' + scr(a.map(brow), 5) + '</div>' : empty()]; };

  /* ── รายจ่าย ── */
  K.SEC.ex = function () {
    var m = K.m(), d = month(), c = M.finChange(m, all(), d), g = M.finRegular(m, all()), t = M.sum(g, function (q) { return q.v; }), cur = M.sum(c.a, function (q) { return q.v; }), av = M.sum(c.a, function (q) { return q.p; }), run = running(d), z = cur - av, tm = M.sum(all().filter(function (x) { return x.d && K.iso(x.d).slice(0, 7) === K.iso(d).slice(0, 7); }), exp);
    var who = K.per1(K.memo().now.filter(exp), function (x) { return x.who; }).map(function (q) { return { k: q.k, v: M.sum(q.r, exp), sub: num(q.r.length) + L(' ครั้ง', ' payments') }; }).sort(function (a, b) { return b.v - a.v; });
    return K.strip([[L('จ่ายใน ', 'Spent in ') + mname(d), big(tm), L('บาท', 'THB'), run ? L('ยังไม่จบเดือน', 'Month not finished') : ''], c.n && [L('เฉลี่ย ' + num(c.n) + ' เดือนก่อน', 'Average of ' + num(c.n) + ' months before'), big(av), L('บาท', 'THB'), run || Math.abs(z) < 1 ? '' : z > 0 ? L('เดือนนี้มากกว่า ', 'Up ') + big(z) : L('เดือนนี้น้อยกว่า ', 'Down ') + big(-z)], g.length && [L('จ่ายประจำต่อเดือน', 'Regular per month'), big(t), L('บาท', 'THB'), num(g.length) + L(' รายการ', ' items'), '', K.tip('regular')]]) +
      K.grid([c.a.length ? [g.length ? 7 : 12, L('เปลี่ยนจากเดือนเฉลี่ย', 'Change from the average month') + tag(c.a.length), scr(c.a.map(function (q) { var s = Math.abs(q.z) < 1 ? 0 : q.z; return '<button type="button" class="rv-li list-row" data-dim="cat" data-val="' + esc(q.k) + '"><span class="grow"><b>' + esc(q.k) + '</b><small>' + big(q.p) + ' → ' + big(q.v) + '</small></span>' + pill(run ? '' : s > 0 ? 'warn' : s < 0 ? 'ok' : '', s ? (s > 0 ? L('เพิ่ม ', 'Up ') : L('ลด ', 'Down ')) + big(Math.abs(s)) : L('เท่าเดิม', 'No change')) + '</button>'; }), 7)] : null,
        g.length && [c.a.length ? 5 : 12, L('จ่ายประจำ', 'Regular payments') + tag(g.length), scr(g.map(function (q) { return item(q.x, esc(q.k), sub([L('ล่าสุด ', 'Last ') + day(q.x.d, false), Math.abs(q.ups) >= 1 ? (q.ups > 0 ? L('เพิ่ม ', 'up ') : L('ลด ', 'down ')) + num(Math.abs(q.ups)) : '']), '<b class="amt">' + num(q.v) + '</b>'); }), 7), K.tip('regular')],
        who.length > 1 && [12, L('จ่ายให้ใครมากที่สุด', 'Largest payees'), K.plain(who, big), '', '', 1]]) || empty();
  };

  /* ── งบ ── */
  K.SEC.bg = function () {
    var m = K.m(), d = month(), a = budgets(), s = a.filter(function (q) { return q.lim != null; }), u = M.sum(s, function (q) { return q.v; }), t = M.sum(s, function (q) { return q.lim; }), ov = s.filter(function (q) { return q.v > q.lim; }).length, file = m.rows.some(function (x) { return x.budget > 0; }), whole = rv().bp === 'all';
    var dl = d && running(d) && !s.some(function (q) { return q.whole; }) ? M.gapDays(new Date(d.getFullYear(), d.getMonth() + 1, 0), now()) : null;
    /* เดือนอื่นๆ: ใช้เทียบงบของเดือนนั้น */
    var ms = s.length && !s.some(function (q) { return q.whole; }) ? K.perList().filter(function (b) { return b.u === 'm'; }).map(function (b) { var r = budgets(b.from).filter(function (q) { return q.lim != null; }); return { b: b, v: M.sum(r, function (q) { return q.v; }), l: M.sum(r, function (q) { return q.lim; }) }; }).reverse() : [];
    var set = '<button type="button" class="btn ghost sm" data-a="bg">' + L('ตั้งงบ', 'Set budget') + '</button>', sg = file && m.span > 1 ? '<div class="segmented rl-sg" role="group" aria-label="' + L('งบในไฟล์', 'Budget in the file') + '">' + [['', L('งบต่อเดือน', 'Monthly budget')], ['all', L('งบทั้งช่วง', 'Whole period')]].map(function (q) { return '<button type="button" data-a="bp" data-val="' + q[0] + '" aria-pressed="' + (whole === !!q[0]) + '">' + q[1] + '</button>'; }).join('') + '</div>' : '';
    return (s.length ? K.strip([[L('ใช้ไป', 'Spent'), big(u), L('บาท', 'THB'), t ? num(100 * u / t) + L('% ของงบ', '% of budget') : ''], [u > t ? L('เกินงบรวม', 'Over in total') : L('เหลือ', 'Left'), big(Math.abs(t - u)), L('บาท', 'THB'), dl != null ? L('อีก ' + num(dl) + ' วันสิ้นเดือน', num(dl) + ' days to month end') : '', u > t ? 'bad' : ''], [L('หมวดที่เกินงบ', 'Over budget'), num(ov), L('จาก ', 'of ') + num(s.length), '', ov ? 'bad' : '']]) : '') +
      K.grid([[ms.length > 1 ? 7 : 12, (s.length ? L('ใช้จริงเทียบงบ', 'Spending against budget') : L('ใช้ไปตามหมวด', 'Spending by category')) + (whole && s.length === a.length ? '' : ' ' + mname(d)) + set, sg + (a.length ? '<div class="rv-bars">' + scr(a.map(brow), 7) + '</div>' : empty())],
        ms.length > 1 && [5, L('แต่ละเดือน', 'By month'), '<div class="rv-bars">' + scr(ms.map(function (q) { var o = q.v > q.l; return K.row(mname(q.b.from), big(q.v), q.l ? 100 * q.v / q.l : 0, { sub: gapT(q.v, q.l), attr: ' data-a="fm" data-val="' + K.iso(q.b.from) + '" aria-pressed="' + (d && +q.b.from === +d) + '"', cls: o ? 'bad' : '', bar: o ? 'er' : '' }); }), 7) + '</div>']]);
  };
  function budgetDlg() {
    var F = X.fld, own = rv().bg || {}, C = K.uniq(K.m().rows.filter(exp).map(function (x) { return x.dim.cat; }).concat(Object.keys(own))).sort(function (a, b) { return a.localeCompare(b, 'th'); }), fl = {};
    M.finBudget(K.m().rows, month(), null, false).forEach(function (q) { if (q.lim != null) fl[q.k] = q.lim; });
    X.dlg(L('งบต่อเดือน (บาท)', 'Monthly budget (THB)'), C.map(function (c, i) { return F('b' + i, esc(c), own[c] || '', 'number', 'min="0" step="any" inputmode="decimal"' + (fl[c] ? ' placeholder="' + num(fl[c]) + '"' : '')); }).join(''), function (d) {
      var o = {}, bad = 0; C.forEach(function (c, i) { var e = d.querySelector('#rm-b' + i), v = e.value.trim(); if (e.validity.badInput || v && !(+v > 0)) bad = 1; else if (v) o[c] = +v; });
      if (bad) return L('งบต้องเป็นตัวเลขมากกว่า 0 หรือเว้นว่าง', 'A budget must be more than 0, or left blank'); if (Object.keys(o).length) rv().bg = o; else delete rv().bg;
    });
  }

  /* ── เงินสด ── */
  function accounts() { return M.finAccounts(all()); }
  K.SEC.du = function () {
    var i = waits('in'), o = waits('out'), l = i.concat(o).filter(late), ac = accounts(), bal = M.sum(ac, function (q) { return q.v; }), soon = M.sum(o.filter(function (x) { return x.due && M.gapDays(x.due, now()) <= 30; }), wt), af = bal - soon;
    var cu = K.per1(i.filter(late), function (x) { return x.who; }).map(function (q) { var x = q.r.reduce(function (a, b) { return a.due < b.due ? a : b; }); return { k: q.k, v: M.sum(q.r, wt), sub: L('เลยนานสุด ' + num(-M.gapDays(x.due, now())) + ' วัน', 'Oldest ' + num(-M.gapDays(x.due, now())) + ' days late') }; }).sort(function (a, b) { return b.v - a.v; });
    return K.strip([i.length && [L('รอรับ', 'To receive'), big(M.sum(i, wt)), L('บาท', 'THB'), num(i.length) + L(' รายการ', ' items')], o.length && [L('รอจ่าย', 'To pay'), big(M.sum(o, wt)), L('บาท', 'THB'), num(o.length) + L(' รายการ', ' items')], [L('เลยกำหนด', 'Overdue'), num(l.length), L('รายการ', 'items'), l.length ? B(M.sum(l, wt)) : '', l.length ? 'bad' : ''], ac.length && o.length && [L('เหลือหลังจ่ายบิล 30 วัน', 'Left after 30-day bills'), big(af), L('บาท', 'THB'), '', af < 0 ? 'bad' : '', K.tip('after')]]) +
      K.grid([o.length && [6, L('รอจ่าย', 'To pay') + tag(o.length) + X.bell(), scr(o.map(wli), 7)], i.length && [6, L('รอรับ', 'To receive') + tag(i.length) + (o.length ? '' : X.bell()), scr(i.map(wli), 7)], !i.length && !o.length && [12, L('รอรับและรอจ่าย', 'To receive and pay'), K.none(L('ไม่มีรายการค้าง', 'Nothing outstanding'))], cu.length && [12, L('ใครค้างจ่ายเรา', 'Who owes us'), K.plain(cu, big), '', '', 1]]);
  };
  K.SEC.ca = function () {
    var a = accounts(), t = M.sum(a, function (q) { return q.v; }), mx = Math.max.apply(null, a.map(function (q) { return Math.abs(q.v); }).concat(1e-9)), neg = a.filter(function (q) { return q.v < 0; }).length;
    var ms = K.perList().map(function (b) { var r = M.finAccounts(all(), b.to); return r.length ? { b: b, v: M.sum(r, function (q) { return q.v; }) } : null; }).filter(Boolean), mm = Math.max.apply(null, ms.map(function (q) { return Math.abs(q.v); }).concat(1e-9)), p = ms.length > 1 ? t - ms[ms.length - 2].v : null; ms.reverse();
    if (!a.length) return '<div class="card">' + empty() + '</div>';
    return K.strip([[L('เงินในบัญชีรวม', 'Total in accounts'), big(t), L('บาท', 'THB'), L('ข้อมูลล่าสุด ', 'As of ') + day(a.reduce(function (z, q) { return z > q.x.d ? z : q.x.d; }, a[0].x.d)), t < 0 ? 'bad' : ''], p != null && [L('เทียบ ', 'Since ') + K.bLabel(ms[1].b, 1), (p > 0 ? '+' : '') + big(p), L('บาท', 'THB'), '', p < 0 ? 'bad' : p > 0 ? 'good' : ''], neg && [L('บัญชีที่ติดลบ', 'Accounts below zero'), num(neg), L('บัญชี', 'accounts'), '', 'bad']]) +
      K.grid([[ms.length > 1 ? 6 : 12, L('แต่ละบัญชี', 'By account') + tag(a.length), '<div class="rv-bars">' + scr(a.map(function (q) { return K.row(q.k || L('ไม่ได้ระบุบัญชี', 'No account name'), big(q.v), 100 * Math.abs(q.v) / mx, { cls: q.v < 0 ? 'bad' : '', bar: q.v < 0 ? 'er' : '', sub: L('ณ ', 'As of ') + day(q.x.d), attr: ' data-row="' + q.x.i + '"' }); }), 7) + '</div>'],
        ms.length > 1 && [6, { m: L('ยอดสิ้นเดือน', 'Month-end balance'), d: L('ยอดสิ้นวัน', 'End-of-day balance'), y: L('ยอดสิ้นปี', 'Year-end balance') }[ms[0].b.u], '<div class="rv-bars">' + scr(ms.map(function (q) { return K.row(K.bLabel(q.b, 1), big(q.v), 100 * Math.abs(q.v) / mm, { cls: q.v < 0 ? 'bad' : '', bar: q.v < 0 ? 'er' : '' }); }), 7) + '</div>']]);
  };

  /* ── ภาษีและเอกสาร ── ตามที่ไฟล์ระบุ ไม่คำนวณภาษีให้ */
  function taxRows() { var f = function (r) { var s = function (k, d) { return M.sum(r, function (x) { return x.side === d ? Math.abs(x[k] || 0) : 0; }); }; return { vo: s('vat', 'in'), vi: s('vat', 'out'), wi: s('wht', 'in'), wo: s('wht', 'out') }; }, o = f(K.memo().now); o.m = K.perList().map(function (b) { var q = f(all().filter(function (x) { return x.d && x.d >= b.from && x.d <= b.to; })); q.b = b; return q; }).filter(function (q) { return q.vo || q.vi || q.wi || q.wo; }).reverse(); return o; }
  function noDoc() { return K.m().roles.doc ? K.memo().now.filter(function (x) { return x.exp && !x.doc; }).sort(function (a, b) { return b.exp - a.exp; }) : []; }
  K.SEC.tx = function () {
    var t = taxRows(), nd = noDoc(), doc = K.m().roles.doc, g = function (q, k) { return k === 'vd' ? q.vo - q.vi : q[k]; };
    var V = t.vo || t.vi ? [['vo', L('ภาษีขาย', 'Output VAT')], ['vi', L('ภาษีซื้อ', 'Input VAT')]].concat(t.vo && t.vi ? [['vd', L('ต่าง', 'Difference')]] : []) : [], H = [t.wi && ['wi', L('ลูกค้าหักเรา', 'Withheld from us')], t.wo && ['wo', L('เราหักผู้ขาย', 'We withheld')]].filter(Boolean);
    var tb = function (C) { var r = t.m.filter(function (q) { return C.some(function (c) { return g(q, c[0]); }); }); return C.length && r.length ? '<div class="rv-x"><table class="rv-slt rf-t"><thead><tr><th></th>' + C.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + r.map(function (q) { return '<tr><th scope="row">' + K.bLabel(q.b, 1) + '</th>' + C.map(function (c) { return '<td>' + num(g(q, c[0])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : null; };
    var vt = tb(V), ht = tb(H), S = V.concat(V.length ? [] : H);
    return K.strip(S.map(function (c) { return [c[1], big(g(t, c[0])), L('บาท', 'THB'), '', '', c[0] === 'vd' ? K.tip('vatd') : '']; }).concat([doc && [L('จ่ายแล้วไม่มีเลขเอกสาร', 'Paid with no document no.'), num(nd.length), L('รายการ', 'items'), nd.length ? B(M.sum(nd, exp)) : '', nd.length ? 'bad' : '']])) +
      K.grid([[doc ? 7 : 12, L('ภาษีมูลค่าเพิ่ม (บาท)', 'VAT (THB)'), vt], doc && [vt ? 5 : 12, L('จ่ายแล้วไม่มีเลขเอกสาร', 'Paid with no document no.') + tag(nd.length), scr(nd.map(function (x) { return item(x, esc(x.t), sub([x.d ? day(x.d) : '', esc(x.who !== x.t ? x.who : '')]), '<b class="amt">' + num(x.exp) + '</b>'); }), 7) || K.none(L('มีเลขเอกสารครบ', 'Every payment has a document no.'))],
        [12, L('ภาษีหัก ณ ที่จ่าย (บาท)', 'Withholding tax (THB)'), ht, '', '', vt || doc ? 1 : 0]]) || '<div class="card">' + empty() + '</div>';
  };

  /* ── เตือนก่อนครบกำหนด ── 3 วันและ 1 วันก่อน เวลา 9:00
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนกฎหมาย */
  var wait = 0;
  function alerts() {
    var o = []; K.m().rows.forEach(function (x) { if (!x.wait || !x.due) return; [3, 1].forEach(function (q) { var z = M.plus(x.due, -q); z.setHours(9, 0, 0, 0); if (z > now()) o.push({ id: x.i + '|' + q, title: L(q === 1 ? 'พรุ่งนี้: ' : 'อีก 3 วัน: ', q === 1 ? 'Tomorrow: ' : 'In 3 days: ') + x.t, body: sub([x.side === 'in' ? L('รอรับ', 'To receive') : L('รอจ่าย', 'To pay'), day(x.due)]), url: 'report-dashboard.html', due_at: +z, kind: 'push' }); }); });
    return o.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'finance' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-fin', alerts());
  }
  function act(a, v) {
    if (a === 'bg') { budgetDlg(); return true; }
    if (a === 'bp') { if (v) rv().bp = v; else delete rv().bp; } else if (a === 'fm') rv().mon = v;
    else if (a === 'bell') { rv().push = !rv().push; if (!rv().push) w.TanotPush.setReminders('report-fin', []); else { var c = alerts().length; w.tanotToast(c ? L('ตั้งเตือนแล้ว ' + num(c) + ' ครั้ง', num(c) + ' alerts set') : L('ยังไม่มีวันที่ต้องเตือน', 'No upcoming date to alert'), 'ok'); } }
    else return false;
    K.changed(); return true;
  }
  w.ReportFin = { secs: secs, act: act, sync: sync, waits: waits, budgets: function () { return hasB() ? budgets().filter(function (q) { return q.lim != null; }) : []; }, bspan: bspan, accounts: accounts, late: late };
})(window);
