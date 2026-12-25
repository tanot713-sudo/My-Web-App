/* report-dashboard.prj.js — แบบรายงานโครงการใน "นำเสนอรายงาน" (window.ReportPrj): ภาพรวม · แผนงาน · งวดเงินและงบ · ทีมและของ · พื้นที่/การเดินทาง
   ตัวเลขมาจาก report-dashboard.model.js (schedule/projects/billOf) · ไฟล์เดียวมีได้หลายชนิดแถว ดูจากคอลัมน์ "Row Type" (ไม่มีคอลัมน์ = ทุกแถวเป็นงาน)
   ที่ผู้ใช้กรอกเองอยู่ใน state.rv: pj[ชื่อโครงการ] = { val มูลค่าสัญญา, ret % เงินประกันผลงาน, war เดือนรับประกัน, pen ค่าปรับบาทต่อวัน } · gz = ขนาดแผนงาน */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, L = K.L, esc = K.esc, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, B = X.B;
  Object.assign(K.TERM, {
    slip: ['คาดจากงานที่เหลือและงานที่ต้องรอกัน เทียบกับวันส่งมอบตามสัญญา', 'Forecast from the work left and what waits on what, against the contract date'],
    cpi: ['เงินที่ใช้ไปหารด้วยมูลค่างานที่ทำเสร็จจริง เกิน 100% คือใช้เงินเร็วกว่างาน', 'Money spent divided by the value of work done. Above 100% means money runs ahead of work'],
    ret: ['เงินที่ผู้ว่าจ้างหักไว้จากงวดเงิน และคืนให้เมื่อพ้นช่วงรับประกัน', 'Money the client holds back from payments and returns after the warranty period']
  });
  function rv() { return K.rv(); } function now() { return K.m().now; }
  function xt(k) { return K.memo().xt.filter(function (x) { return x.kd === k; }); }
  function P() { return M.projects(K.memo().all); }
  function many() { return M.projects(K.m().rows).length > 1; }
  function has(f) { return K.m().rows.some(f); }
  function sub(a) { return a.filter(Boolean).join(' · '); }
  function bars(h) { return '<div class="rv-bars">' + h + '</div>'; }
  function key(a) { return '<div class="rv-key">' + a.map(function (q) { return '<span><i class="' + q[0] + '"></i>' + q[1] + '</span>'; }).join('') + '</div>'; }
  function slipPill(p) { return p.slip == null ? '' : p.done ? pill('ok', L('เสร็จแล้ว', 'Done')) : p.slip > 0 ? pill('err', L('ช้า ' + num(p.slip) + ' วัน', num(p.slip) + ' days late')) : pill('ok', L('ตามกำหนด', 'On time')); }
  function dueLeft(d, st) { var n = M.gapDays(d, now()); return n < 0 ? pill('err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')) : pill(n <= (st || 7) ? 'warn' : '', n ? L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days') : L('วันนี้', 'Today')); }

  function secs() {
    var S = [['ov', L('ภาพรวม', 'Overview')]], m = K.m(), all = m.xt, k = function (q) { return all.some(function (x) { return x.kd === q; }); };
    if (has(function (x) { return x.start && x.due; })) S.push(['gt', L('แผนงาน', 'Plan')]);
    if (k('bill') || k('cr') || has(function (x) { return x.w && x.cost; })) S.push(['mo', L('เงิน', 'Money')]);
    if (has(function (x) { return x.who && x.start && x.due; })) S.push(['ppl', L('กำลังคน', 'Team'), 'res']);
    if (k('buy')) S.push(['buy', L('ของที่สั่ง', 'Materials'), 'res']);
    if (k('doc')) S.push(['doc', L('เอกสาร', 'Documents'), 'res']);
    if (has(function (x) { return x.province || x.region || x.site || x.building || x.floor || x.lat != null; })) S.push(['pl', L('พื้นที่', 'Places'), 'place']);
    if (k('def')) S.push(['df', L('งานแก้', 'Defects'), 'place']);
    if (all.concat(m.rows).some(function (x) { return x.tv || x.km; })) S.push(['tr', L('การเดินทาง', 'Travel'), 'place']);
    return S.length > 1 ? S : [];
  }

  /* ── ภาพรวม ── */
  function wt(x) { return x.w || (K.m().rows.some(function (q) { return q.w; }) ? 0 : 1); }
  K.CARD.scurve = function () {
    var r = K.memo().all.filter(function (x) { return x.start && x.due && x.act != null && wt(x); }); if (r.length < 2) return null;
    var a = M.wavg(r, function (x) { return x.act; }), p = M.wavg(r, function (x) { return x.pl; }), g = Math.round(p - a);
    return [8, g > 0 ? L('ทำได้ต่ำกว่าแผน ' + num(g) + ' จุด', num(g) + ' points behind plan') : g < 0 ? L('ทำได้เร็วกว่าแผน ' + num(-g) + ' จุด', num(-g) + ' points ahead of plan') : L('ทำได้ตามแผน', 'On plan'), key([['dt', L('ทำได้จริงวันนี้', 'Actual today')], ['ln p', L('แผน', 'Plan')]]) + '<div class="rv-plot rv-sc"></div>'];
  };
  K.CARD.projs = function () {
    var a = P(); if (!many() || a.length < 2 || a.every(function (p) { return p.act == null; })) return a.length === 1 && K.memo().all.some(function (x) { return x.dim.phase; }) ? phases() : null;
    return [4, L('แต่ละโครงการ', 'Projects') + tag(a.length), scr(a.sort(function (x, y) { return (y.slip || 0) - (x.slip || 0); }).map(function (p) { return '<button type="button" class="rv-row list-row rv-pj" data-dim="project" data-val="' + esc(p.n) + '"><span class="rv-rl"><span class="rv-cut">' + esc(p.n) + '</span>' + slipPill(p) + '</span><span class="rv-tr"><i style="width:' + Math.min(100, p.act || 0).toFixed(1) + '%"></i>' + (p.pl != null ? '<u style="left:' + Math.min(100, p.pl).toFixed(1) + '%"></u>' : '') + '</span><small>' + L('ได้ ', 'Done ') + num(p.act) + '%' + (p.pl != null ? L(' แผน ', ' plan ') + num(p.pl) + '%' : '') + '</small></button>'; }), 4)];
  };
  function phases() { return [4, L('แต่ละช่วงงาน', 'Phases'), bars(K.per1(K.memo().all, function (x) { return x.dim.phase; }).map(function (q) { var a = M.wavg(q.r, function (x) { return x.act; }), p = M.wavg(q.r, function (x) { return x.pl; }); return K.row(q.k, num(a) + '%', a || 0, { mark: p, cls: p != null && a < p - .5 ? 'bad' : '' }); }).join(''))]; }
  K.CARD.first = function () {
    var r = K.memo().all.filter(function (x) { return x.open !== false && (M.overdue(x, now()) || x.act != null && x.pl != null && x.pl - x.act > 1); }).sort(function (a, b) { return b.nx - a.nx || (a.due || Infinity) - (b.due || Infinity); });
    if (!r.length) return K.CARD.todo(); var mp = many() && P().length > 1;
    return [12, L('แก้ก่อน', 'Fix first') + tag(r.length), scr(r.map(function (x) { return K.li(x, K.pillDue(x), sub([mp ? esc(x.project) : esc(x.who), x.nx ? L('มี ' + num(x.nx) + ' งานรออยู่', num(x.nx) + ' waiting') : ''])); }))];
  };
  K.CARD.stuck = function () { var g = K.per1(K.memo().all.filter(function (x) { return x.open !== false; }), function (x) { return x.hold; }); return g.length ? [4, L('ติดอะไรอยู่', 'What is blocking'), K.plain(g.map(function (q) { return { k: q.k, v: q.r.length, sub: esc(q.r.map(function (x) { return x.t; }).slice(0, 3).join(', ')) }; }))] : null; };

  /* ── แผนงาน ── แถบ = แผน เติมตามที่ทำได้ · เส้นประ = คาดว่าจะยืด · เส้นโยง = งานที่ต้องรอกัน */
  var H = 44;
  K.SEC.gt = function () {
    var R = K.memo().all.filter(function (x) { return x.start && x.due && x.due >= x.start; }), W = rv().gz === 'd' ? 18 : 4, D = M.DAY; if (!R.length) return K.grid([[12, L('แผนงาน', 'Plan'), K.none(L('ไม่มีงานที่มีวันเริ่มและกำหนดเสร็จ', 'No tasks with start and finish dates'))]]);
    var max = 200, bills = K.memo().xt.filter(function (x) { return x.kd === 'bill' && x.due; }), a = new Date(Math.min.apply(null, R.map(function (x) { return +x.start; }))), A = new Date(a.getFullYear(), a.getMonth(), 1), Z = M.plus(new Date(Math.max.apply(null, R.map(function (x) { return Math.max(+x.due, +(x.fe || 0)); }).concat(bills.map(function (x) { return +x.due; })))), W > 10 ? 6 : 24), X0 = function (d) { return M.gapDays(d, A) * W; }, rows = [], y = {}, g = '', we = '', d;
    /* หลายโครงการ: กางเฉพาะโครงการที่ช้าสุดก่อน กดชื่อเพื่อกาง/พับ */
    var ps = P(), wo = ps.slice().sort(function (a, b) { return (b.slip || 0) - (a.slip || 0); })[0], open = function (n) { var o = (rv().go || {})['$' + n]; return ps.length < 2 || (o == null ? n === wo.n : o); };
    ps.forEach(function (p) { var k = p.r.filter(function (x) { return R.indexOf(x) >= 0; }).sort(function (a, b) { return a.start - b.start || a.due - b.due; }); if (!k.length) return; if (p.n) rows.push({ p: p }); if (!p.n || open(p.n)) k.forEach(function (x) { rows.push({ x: x }); }); });
    var cut = rows.length - max; rows = rows.slice(0, max); rows.forEach(function (r, i) { if (r.x) y[r.x.i] = H * (i + 1); });
    var wd = Math.max(X0(Z), 300), hh = H * (rows.length + 1), en = K.app().lang() === 'en', TH = function (d, f) { return f ? d.toLocaleDateString(K.loc(), { month: 'short', year: '2-digit' }) : d.toLocaleDateString(K.loc(), { month: 'short' }); };
    for (d = new Date(A); d < Z; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) g += '<line class="ln" x1="' + X0(d) + '" x2="' + X0(d) + '" y1="0" y2="' + hh + '"/><text class="mo" data-x="' + X0(d) + '" x="' + (X0(d) + 6) + '" y="18">' + TH(d, +d === +A || !d.getMonth()) + '</text>';
    if (W > 10) for (d = new Date(A); d < Z; d = M.plus(d, 1)) { if (K.offDay(d)) we += '<rect class="we" x="' + X0(d) + '" y="' + H + '" width="' + W + '" height="' + (hh - H) + '"/>'; if (d.getDay() === 1) g += '<text x="' + (X0(d) + 2) + '" y="37">' + d.getDate() + '</text>'; }
    rows.forEach(function (r, i) { g += '<line class="ln" x1="0" x2="' + wd + '" y1="' + (H * (i + 1) - .5) + '" y2="' + (H * (i + 1) - .5) + '"/>'; });
    rows.forEach(function (r) { if (r.x) r.x.pre.forEach(function (f) { if (y[f.i] == null || !f.due) return; var x1 = X0(M.plus(f.due, 1)), x2 = X0(r.x.start), y1 = y[f.i] + 22, y2 = y[r.x.i] + 22, c = f.open !== false && f.fe > f.due ? ' er' : '', back = x2 < x1 + 12; g += '<path class="dp' + c + '" d="M' + x1 + ' ' + y1 + 'h5V' + (back ? (y2 > y1 ? y2 - 14 : y2 + 14) : y2) + (back ? 'H' + (x2 - 7) + 'V' + y2 : '') + 'H' + (x2 - 1) + 'm-4 -3.5l4 3.5l-4 3.5"/>'; }); });
    rows.forEach(function (r, i) {
      var Y = H * (i + 1); if (r.p) { var p = r.p, s = X0(new Date(Math.min.apply(null, p.r.map(function (x) { return x.start || Infinity; })))), e = X0(M.plus(p.end, 1)); g += '<rect class="sm" x="' + s + '" y="' + (Y + 19) + '" width="' + Math.max(2, e - s) + '" height="6" rx="3"/>' + bills.filter(function (b) { return b.project === p.n; }).map(function (b) { return '<path class="ms" d="M' + X0(M.plus(b.due, 1)) + ' ' + (Y + 13) + 'l9 9l-9 9l-9 -9z"><title>' + esc(b.t) + ' ' + day(b.due) + '</title></path>'; }).join(''); return; }
      var x = r.x, l = X0(x.start), b = (M.gapDays(x.due, x.start) + 1) * W, done = x.open === false, late = M.overdue(x, now());
      g += '<g data-row="' + x.i + '" class="' + (done ? 'dn' : late ? 'er' : '') + '"><rect class="bg" x="' + l + '" y="' + (Y + 14) + '" width="' + b + '" height="16" rx="4"/><rect class="fg" x="' + l + '" y="' + (Y + 14) + '" width="' + b * (done ? 1 : Math.min(100, x.act || 0) / 100) + '" height="16" rx="4"/>' + (!done && x.fe > x.due ? '<rect class="fc" x="' + (l + b + 1) + '" y="' + (Y + 15) + '" width="' + Math.max(2, X0(M.plus(x.fe, 1)) - l - b - 2) + '" height="14" rx="3"/>' : '') + '</g>';
    });
    if (now() >= A && now() <= Z) g += '<line class="td" x1="' + X0(now()) + '" x2="' + X0(now()) + '" y1="' + (W > 10 ? 24 : 42) + '" y2="' + hh + '"/><text class="tt" x="' + X0(now()) + '" y="' + (W > 10 ? 18 : 38) + '" text-anchor="middle">' + L('วันนี้', 'Today') + '</text>';
    return '<section class="card" data-c="gt"><div class="rv-pmh">' + key([['sq ok2', L('เสร็จ', 'Done')], ['sq c1', L('ทำอยู่', 'Active')], ['sq er2', L('เลยกำหนด', 'Overdue')], ['sq fc2', L('คาดว่าจะยืด', 'Forecast delay')]].concat(bills.length ? [['sq ms2', L('งวดเงิน', 'Payment')]] : [])) + '<div class="segmented" role="group" aria-label="' + L('ขนาด', 'Scale') + '">' + [['m', L('เดือน', 'Months')], ['d', L('วัน', 'Days')]].map(function (q) { return '<button type="button" data-a="gz" data-val="' + q[0] + '" aria-pressed="' + ((rv().gz || 'm') === q[0]) + '">' + q[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="rv-g2"><div class="rv-gn"><div></div>' + rows.map(function (r) { return r.p ? (ps.length > 1 ? '<button type="button" class="pj" data-a="go" data-val="' + esc(r.p.n) + '" aria-expanded="' + !!open(r.p.n) + '">' + K.ic('chevron-down') : '<div class="pj">') + '<b>' + esc(r.p.n) + '</b><small>' + (r.p.slip > 0 && !r.p.done ? '<span class="bad">' + L('คาดช้า ' + num(r.p.slip) + ' วัน', num(r.p.slip) + ' days late') + '</span>' : L('ส่ง ', 'Due ') + day(r.p.end)) + '</small>' + (ps.length > 1 ? '</button>' : '</div>') : '<button type="button" data-row="' + r.x.i + '"><b>' + esc(r.x.t) + '</b><small>' + sub([esc(r.x.who), r.x.act == null ? '' : num(r.x.act) + '%']) + '</small></button>'; }).join('') + '</div><div class="rv-x rv-gx" data-now="' + X0(now()) + '" tabindex="0" role="region" aria-label="' + L('แผนงาน เลื่อนซ้ายขวาได้', 'Plan, scroll sideways') + '"><svg width="' + wd + '" height="' + hh + '">' + we + g + '</svg></div></div>' + (cut > 0 ? '<p class="rv-ax">' + L('และอีก ' + num(cut) + ' งาน', 'and ' + num(cut) + ' more') + '</p>' : '') + '</section>';
  };

  /* ── งวดเงินและงบ ── */
  var ORD = ['can', 'billed', 'wait', 'paid'];
  K.SEC.mo = function () {
    var b = xt('bill').map(function (x) { return { x: x, s: M.billOf(x), a: x.val || x.budget || 0 }; }), v = function (s) { return M.sum(b.filter(function (q) { return q.s === s; }), function (q) { return q.a; }); }, tot = M.sum(b, function (q) { return q.a; }), can = b.filter(function (q) { return q.s === 'can'; }), pr = P(), mp = pr.length > 1;
    var wp = pr.filter(function (p) { return p.w && p.spent; }), mx = Math.max.apply(null, wp.map(function (p) { return Math.max(p.spent, p.ev); }).concat(1)), cr = xt('cr'), S = { paid: ['ok', L('รับเงินแล้ว', 'Paid')], billed: ['', L('วางบิลแล้ว', 'Billed')], can: ['warn', L('วางบิลได้', 'Ready to bill')], wait: ['', L('ยังไม่ถึง', 'Not yet')] };
    var pt = pr.map(function (p) { return [p, terms(p, b)]; }).filter(function (q) { return q[1].length; }), sp = M.sum(wp, function (p) { return p.spent; }), ev = M.sum(wp, function (p) { return p.ev; });
    return K.strip([tot && [L('วางบิลได้ตอนนี้', 'Ready to bill'), big(v('can')), L('บาท', 'THB'), can.length ? num(can.length) + L(' งวด', ' payments') : '', can.length ? 'good' : ''], tot && [L('วางบิลแล้ว รอรับ', 'Billed, waiting'), big(v('billed')), L('บาท', 'THB')], tot && [L('รับเงินแล้ว', 'Paid'), big(v('paid')), L('บาท', 'THB'), num(100 * v('paid') / tot) + '% ' + L('ของทั้งหมด', 'of the total')], sp > 0 && [L('ใช้เงินไป', 'Spent'), big(sp), L('บาท', 'THB'), ev ? (sp > ev ? L('เกินผลงาน ', 'Ahead of work by ') : L('ต่ำกว่าผลงาน ', 'Below work done by ')) + big(Math.abs(sp - ev)) : '', ev && sp > ev * 1.02 ? 'bad' : '', K.tip('cpi')]]) +
      K.grid([b.length && [7, L('งวดเงิน', 'Payments') + tag(b.length), scr(b.sort(function (p, q) { return ORD.indexOf(p.s) - ORD.indexOf(q.s) || (p.x.due || 0) - (q.x.due || 0); }).map(function (q) { var ln = q.x.pre.filter(function (p) { return p.open !== false && p.fe && p.due; }).map(function (p) { return M.gapDays(p.fe, p.due); }), s = Math.max.apply(null, [0].concat(ln)); return K.li(q.x, q.s === 'wait' && s > 0 ? ['err', L('คาดช้า ' + num(s) + ' วัน', num(s) + ' days late')] : S[q.s], sub([B(q.a), mp ? esc(q.x.project) : q.x.due ? day(q.x.due) : ''])); }), 6)],
        wp.length && [5, L('ใช้จริงเทียบผลงาน', 'Spend against work done'), key([['sq c1', L('ใช้จริง', 'Spent')], ['mk', L('ควรใช้ตามผลงาน', 'Work done')]]) + bars(wp.map(function (p) { var o = p.spent > p.ev * 1.02; return K.row(p.n || L('ทั้งหมด', 'All'), big(p.spent), 100 * p.spent / mx, { mark: 100 * p.ev / mx, bar: o ? 'er' : '', cls: o ? 'bad' : '', sub: o ? L('เกินผลงาน ', 'Ahead by ') + big(p.spent - p.ev) : L('งบ ', 'Budget ') + big(p.w) }); }).join(''))],
        cr.length && [12, L('งานเพิ่มลด', 'Change orders') + tag(cr.length), scr(cr.map(function (x) { var a = x.val || x.budget || 0; return K.li(x, /อนุมัติแล้ว|approved/i.test(x.st) || x.open === false ? ['ok', L('อนุมัติแล้ว', 'Approved')] : ['warn', x.st || L('รออนุมัติ', 'Waiting for approval')], sub([(a > 0 ? '+' : a < 0 ? '−' : '') + B(Math.abs(a)), x.addd ? L('ขอเพิ่ม ' + num(x.addd) + ' วัน', num(x.addd) + ' more days') : mp ? esc(x.project) : ''])); })), '', '', 1]].concat(pt.map(function (q) { return [pt.length > 1 ? 6 : 12, L('สัญญา ', 'Contract ') + (mp ? esc(q[0].n) : '') + '<button type="button" class="btn ghost sm" data-a="pj" data-val="' + esc(q[0].n) + '">' + L('แก้', 'Edit') + '</button>', K.kvl(q[1]), '', '', !(q[0].slip > 0 && ((rv().pj || {})[q[0].n] || {}).pen)]; })));
  };
  /* เงื่อนไขท้ายสัญญา: เงินประกันผลงานคิดจากมูลค่าสัญญา · คืนได้ = วันส่งมอบ (จริงหรือคาด) + เดือนรับประกัน · ค่าปรับ = วันที่ช้า × อัตรา */
  function terms(p, b) {
    var c = (rv().pj || {})[p.n], a = []; if (!c) return a; var v = c.val || M.sum(b.filter(function (q) { return q.x.project === p.n; }), function (q) { return q.a; }) || p.w, end = p.done ? new Date(Math.max.apply(null, p.r.map(function (x) { return +(x.end || x.due || 0); }))) : p.fe || p.end;
    if (v) a.push([L('มูลค่าสัญญา', 'Contract value'), B(v)]); if (p.end) a.push([L('วันส่งมอบ', 'Delivery'), day(p.end) + (p.slip > 0 ? ' ' + slipPill(p) : '')]);
    if (c.ret && v) a.push([L('เงินประกันผลงาน', 'Retention'), B(v * c.ret / 100) + ' (' + num(c.ret, 1) + '%)']);
    if (c.war && end) a.push([c.ret ? L('พ้นประกัน ขอเงินคืนได้', 'Warranty ends, claim retention') : L('พ้นช่วงรับประกัน', 'Warranty ends'), (p.done ? '' : L('ราว ', 'About ')) + day(new Date(end.getFullYear(), end.getMonth() + c.war, end.getDate()))]);
    if (c.pen && p.slip > 0) a.push([p.done ? L('ค่าปรับส่งช้า', 'Late penalty') : L('ค่าปรับถ้าช้าตามที่คาด', 'Penalty if it slips as forecast'), '<span class="bad">' + B(c.pen * p.slip) + '</span>']);
    return a;
  }
  function edit(n) {
    var a = M.projects(K.m().rows).map(function (p) { return p.n; }), cur = n != null && a.indexOf(n) >= 0 ? n : (P()[0] || {}).n || a[0], o = Object.assign({}, rv().pj), F = [['val', L('มูลค่าสัญญา (บาท)', 'Contract value (THB)')], ['ret', L('เงินประกันผลงาน (%)', 'Retention (%)')], ['war', L('รับประกันหลังส่งมอบ (เดือน)', 'Warranty after delivery (months)')], ['pen', L('ค่าปรับส่งช้า (บาทต่อวัน)', 'Late penalty (THB per day)')]];
    function take(d) { var c = {}; F.forEach(function (f) { var v = +X.val(d, f[0]); if (v > 0) c[f[0]] = f[0] === 'war' ? Math.round(v) : v; }); if (Object.keys(c).length) o[cur] = c; else delete o[cur]; }
    var c = o[cur] || {}, d = X.dlg(L('สัญญา', 'Contract'), (a.length > 1 ? '<div class="field"><label for="rm-pj">' + L('โครงการ', 'Project') + '</label><select class="select" id="rm-pj">' + a.map(function (q, i) { return '<option value="' + i + '"' + (q === cur ? ' selected' : '') + '>' + esc(q) + '</option>'; }).join('') + '</select></div>' : '') + F.map(function (f) { return X.fld(f[0], f[1], c[f[0]] || '', 'number', 'min="0" step="any" inputmode="decimal"'); }).join(''), function (d) { take(d); if (+X.val(d, 'ret') > 100) return L('เงินประกันผลงานต้องไม่เกิน 100%', 'Retention cannot be more than 100%'); rv().pj = o; });
    var s = d.querySelector('#rm-pj'); if (s) s.onchange = function () { take(d); cur = a[+s.value]; F.forEach(function (f) { d.querySelector('#rm-' + f[0]).value = (o[cur] || {})[f[0]] || ''; }); };
  }

  /* ── ทีมและของ ── */
  K.SEC.ppl = function () {
    var o = K.memo().all.filter(function (x) { return x.open !== false && x.who && x.start && x.due; }), t = M.dayStart(now()), mo = M.plus(t, -((t.getDay() + 6) % 7)), wk = [0, 1, 2, 3, 4, 5].map(function (i) { return M.plus(mo, 7 * i); }), who = K.per1(o, function (x) { return x.who; }), on = function (x, d) { return x.start < M.plus(d, 7) && (x.fe || x.due) >= d; };
    who.forEach(function (q) { q.c = wk.map(function (d) { return q.r.filter(function (x) { return on(x, d); }).length; }); q.m = Math.max.apply(null, q.c); }); who = who.filter(function (q) { return q.m; }).sort(function (a, b) { return b.m - a.m; }); var top = who[0], act = o.filter(function (x) { return x.start <= now(); });
    return K.strip([top && [L('งานซ้อนมากสุด', 'Busiest'), esc(top.k), '', L(num(top.m) + ' งานในสัปดาห์เดียว', num(top.m) + ' tasks in one week')], [L('งานที่ทำอยู่', 'Active tasks'), num(act.length), L('งาน', 'tasks')]]) +
      K.grid([[12, L('งานในมือแต่ละสัปดาห์', 'Tasks per week'), who.length ? '<div class="rv-x"><table class="rv-ht"><thead><tr><th></th>' + wk.map(function (d, i) { return '<th>' + (i && d.getMonth() === wk[i - 1].getMonth() ? d.getDate() : day(d, false)) + '</th>'; }).join('') + '</tr></thead><tbody>' + who.map(function (q) { return '<tr><th scope="row"><span class="rv-cut">' + esc(q.k) + '</span></th>' + q.c.map(function (n) { return '<td><span class="' + (n > 2 ? 'ov' : '') + '" style="--n:' + Math.min(n, 3) + '">' + (n || '') + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : K.none(L('ไม่มีงานค้าง', 'Nothing open'))]]);
  };
  function got(x) { return /ถึงแล้ว|รับแล้ว|ได้รับ|arrived|received|delivered/i.test(x.st) || x.open === false; }
  K.SEC.buy = function () {
    var b = xt('buy').map(function (x) { return { x: x, g: got(x), gap: x.eta && x.due ? M.gapDays(x.eta, x.due) : null }; }).sort(function (p, q) { return p.g - q.g || (q.gap || 0) - (p.gap || 0) || (p.x.due || 0) - (q.x.due || 0); }), w8 = b.filter(function (q) { return !q.g; }), lt = w8.filter(function (q) { return q.gap > 0; });
    return K.strip([[L('ของที่ยังไม่ถึง', 'Not arrived'), num(w8.length), L('รายการ', 'items')], [L('ถึงช้ากว่าวันใช้', 'Later than needed'), num(lt.length), L('รายการ', 'items'), '', lt.length ? 'bad' : '']]) +
      K.grid([[12, L('ของที่สั่งไว้', 'Ordered materials') + tag(b.length), scr(b.map(function (q) { var x = q.x; return K.li(x, q.g ? ['ok', L('ถึงแล้ว', 'Arrived')] : q.gap > 0 ? ['err', L('ช้า ' + num(q.gap) + ' วัน', num(q.gap) + ' days late')] : x.eta ? ['', L('ถึง ', 'Arrives ') + day(x.eta, false)] : ['', x.st || L('ยังไม่มีวันส่ง', 'No date yet')], sub([esc(x.pre[0] ? x.pre[0].t : x.project), x.due ? L('ใช้ ', 'Needed ') + day(x.due, false) : ''])); }), 8)]]);
  };
  K.SEC.doc = function () { return dated('doc', L('เอกสารที่ใกล้หมดอายุ', 'Documents by expiry'), 30); };
  K.SEC.df = function () { return dated('def', L('งานแก้หลังตรวจ', 'Defects to fix'), 7); };
  function dated(k, h, warn) {
    var a = xt(k), o = a.filter(function (x) { return k === 'doc' || x.open !== false; }).sort(function (p, q) { return (p.due || Infinity) - (q.due || Infinity); }), lt = o.filter(function (x) { return x.due && M.gapDays(x.due, now()) < 0; }).length;
    return K.strip([[k === 'doc' ? L('เอกสาร', 'Documents') : L('ยังไม่ได้แก้', 'Still to fix'), num(o.length), L('รายการ', 'items'), k === 'def' && a.length > o.length ? L('แก้แล้ว ', 'Fixed ') + num(a.length - o.length) : ''], [k === 'doc' ? L('หมดอายุแล้ว', 'Expired') : L('เลยกำหนด', 'Overdue'), num(lt), L('รายการ', 'items'), '', lt ? 'bad' : '']]) +
      K.grid([[12, h + tag(o.length), scr(o.map(function (x) { return '<button type="button" class="rv-li list-row" data-row="' + x.i + '"><span class="grow"><b>' + esc(x.t) + '</b><small>' + sub([esc(x.project), x.floor ? L('ชั้น ', 'Floor ') + esc(x.floor) : x.due ? day(x.due) : '']) + '</small></span>' + (x.due ? dueLeft(x.due, warn) : '') + '</button>'; }), 8) || K.none(L('ไม่มีรายการค้าง', 'Nothing open'))]]);
  }

  /* ชื่อเดือนเกาะขอบซ้ายตอนเลื่อน และไม่ขึ้นแบบโดนตัด (ที่เหลือของเดือนแคบกว่าชื่อ = ซ่อน) */
  function months(gx) {
    var a = [].slice.call(gx.querySelectorAll('.mo')), l = gx.scrollLeft, r = l + gx.clientWidth, t = gx.querySelector('.tt'), tb = t && t.getAttribute('y') === '18' ? t.getBBox() : null;
    a.forEach(function (m, i) {
      var x0 = +m.getAttribute('data-x'), end = a[i + 1] ? +a[i + 1].getAttribute('data-x') : +gx.firstChild.getAttribute('width'), w = m.getComputedTextLength(), x = Math.max(x0, l) + 6;
      if (tb && x < tb.x + tb.width + 8 && x + w > tb.x - 8) x = tb.x + tb.width + 8; // มุมมองวัน: "วันนี้" อยู่แถวเดียวกัน
      m.setAttribute('x', x); m.style.visibility = x + w > Math.min(end, r) ? 'hidden' : '';
    });
  }
  /* วาดหลังวางหน้า: เส้นแผนสะสม + จุดที่ทำได้จริงวันนี้ (ไฟล์มีแค่ค่าปัจจุบัน จึงไม่วาดเส้นย้อนหลัง) */
  function draw(same) {
    var gx = document.querySelector('#rdView .rv-gx'); if (gx && !same) gx.scrollLeft = +gx.getAttribute('data-now') - gx.clientWidth * .4;
    if (gx) { months(gx); gx.addEventListener('scroll', function () { months(gx); }); }
    var el = document.querySelector('#rdView .rv-sc'); if (!el || !el.clientWidth) return;
    var r = K.memo().all.filter(function (x) { return x.start && x.due && x.act != null && wt(x); }), T = M.sum(r, wt), a = Math.min.apply(null, r.map(function (x) { return +x.start; })), z = Math.max.apply(null, r.map(function (x) { return +x.due; })), W = el.clientWidth, HH = el.clientHeight, X1 = function (d) { return 42 + (W - 56) * (d - a) / Math.max(1, z - a); }, Y = function (v) { return 10 + (HH - 40) * (1 - v / 100); };
    var pl = function (d) { return M.sum(r, function (x) { return wt(x) * Math.max(0, Math.min(1, (M.gapDays(d, x.start) + 1) / (M.gapDays(x.due, x.start) + 1))); }) / T * 100; }, g = [0, 50, 100].map(function (v) { return '<line class="gr" x1="42" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="34" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '%</text>'; }).join('');
    var n = Math.round((z - a) / M.DAY / 30.4), step = Math.max(1, Math.ceil(n / (W < 460 ? 4 : 8))), c = 0, f = new Date(a), d, pts = [], ac = M.wavg(r, function (x) { return x.act; }), tn = Math.min(Math.max(+now(), a), z), pn = pl(new Date(tn));
    for (d = new Date(f.getFullYear(), f.getMonth() + 1, 1); d < z; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) if (c++ % step === 0 && X1(d) < W - 24) g += '<text x="' + X1(d) + '" y="' + (HH - 4) + '" text-anchor="middle">' + d.toLocaleDateString(K.loc(), { month: 'short' }) + '</text>';
    for (var i = 0; i <= 60; i++) { d = new Date(a + (z - a) * i / 60); pts.push(X1(d).toFixed(1) + ',' + Y(pl(d)).toFixed(1)); }
    var x = X1(tn), rt = x > W - 110; el.innerHTML = '<svg role="img" aria-label="' + L('ทำได้จริง ', 'Actual ') + num(ac) + '% ' + L('แผน ', 'plan ') + num(pn) + '%">' + g + '<polyline class="pv" points="' + pts.join(' ') + '"/><line class="cx" x1="' + x + '" x2="' + x + '" y1="10" y2="' + (HH - 30) + '"/>' + (Math.abs(ac - pn) > 1 ? '<line class="gp ' + (ac < pn ? 'er' : 'ok') + '" x1="' + x + '" x2="' + x + '" y1="' + Y(ac) + '" y2="' + Y(pn) + '"/>' : '') + '<circle class="dt" cx="' + x + '" cy="' + Y(ac) + '" r="6"/><text class="tn" x="' + (x + (rt ? -12 : 12)) + '" y="' + (Y(ac) + (ac < pn ? 18 : -8)) + '" text-anchor="' + (rt ? 'end' : 'start') + '">' + L('วันนี้ ', 'Today ') + num(ac) + '%</text></svg>';
  }
  function act(a, v) { if (a === 'ct') edit(); else if (a === 'pj') edit(v); else if (a === 'gz') { rv().gz = v; K.changed(); draw(); } else if (a === 'go') { var b = document.querySelector('#rdView .rv-gn [data-val="' + CSS.escape(v) + '"]'), o = rv().go = rv().go || {}; o['$' + v] = b.getAttribute('aria-expanded') !== 'true'; K.changed(); draw(); } else return false; return true; }
  w.ReportPrj = { secs: secs, act: act, draw: draw };
})(window);
