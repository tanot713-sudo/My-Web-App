/* report-dashboard.kpi.js — แบบรายงานตัวชี้วัดใน "นำเสนอรายงาน" (window.ReportKpi): ภาพรวม · ตัวชี้วัด · แนวโน้ม · หมวดและผู้ดูแล
   ตัวเลขมาจาก report-dashboard.model.js (kp*) · ช่วงสีของเกจและวิธีคิดผลทั้งปี ผู้ใช้ตั้งเอง ไม่มีค่าให้ล่วงหน้า
   rv.kp = {at: งวดที่ดู, z: {y เริ่มเหลือง, g เริ่มเขียว}, a: {ตัวชี้วัด: 'sum'|'avg'|'last'}, p: {ตัวชี้วัด: {c สาเหตุ, x แผนแก้, d กำหนด, h: แผนที่ทำเสร็จแล้ว}}}
   ผลที่ใส่ในเว็บ = เพิ่มแถวในตาราง (app.addRecord) จึงส่งออก Excel ได้และไม่หายตอนอัปเดตไฟล์ · ไฟล์มีผลของเดือนนั้นแล้ว = ใช้ของไฟล์ */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, L = K.L, esc = K.esc, num = K.num, tag = K.tag, scr = K.scr, pill = X.pill;
  K.TERM.kloss = ['น้ำหนักของตัวนั้นคูณกับส่วนที่ขาดจากเป้า', 'The KPI’s weight times how far it is below target'];
  function rv() { return K.rv(); } function kp() { return rv().kp || {}; } function put() { return rv().kp = rv().kp || {}; }
  function S() { return K.m().ctx.kp; } function dated() { return K.m().kpDated; } function cur() { var d = K.m().now; return d.getFullYear() * 12 + d.getMonth(); }
  function dt(k) { return new Date(Math.floor(k / 12), k % 12, 1); }
  function ml(k) { return K.bLabel({ u: 'm', from: dt(k) }); } function mly(k) { return K.bLabel({ u: 'm', from: dt(k) }, 1); }
  function yl(y) { return K.bLabel({ u: 'y', from: new Date(y, 0, 1) }); }
  function when() { var s = S(); return !dated() ? '' : s.y != null ? L('ปี ' + yl(s.y) + ' ถึง ' + ml(s.c), yl(s.y) + ' to ' + ml(s.c)) : mly(s.c); }
  function val(q, n) { return n == null ? '–' : num(n, 2) + (q.unit === '%' ? '%' : ''); }
  function un(q, n) { return val(q, n) + (q.unit && q.unit !== '%' ? ' ' + esc(q.unit) : ''); }
  function goal(q, n) { return n == null ? L('ยังไม่มีเป้า', 'No target') : (q.low ? L('เป้าไม่เกิน ', 'Target at most ') : L('เป้า ', 'Target ')) + un(q, n); }
  function st(r) { return r >= 100 ? 'ok' : r >= 95 ? 'warn' : 'err'; }
  /* ปัดลงเมื่อยังไม่ถึงเป้า ไม่งั้น 94.8 ขึ้นเป็น 95 แต่สีแดง */
  function fl(n) { return num(n < 100 ? Math.floor(n + 1e-9) : Math.min(n, 999)); }
  function ink(c) { return { ok: 'good', err: 'bad', warn: 'kp-w' }[c] || ''; }
  /* ตัวชี้วัดตามตัวกรอง + ผลของงวดที่ดู */
  function list(rows) { return M.kpNow(rows || K.memo().all, K.m().ctx).map(function (z) { var q = z.q, s = S(), c = s.c, k; q.x = z.x; q.r = z.r; q.wt = q.w == null ? 1 : q.w; q.run = 0; q.p = null; if (dated()) { q.p = q.h[c] ? M.kpAt(q, c - q.step) : null; for (k = c; (z = M.kpAt(q, k)) && z.r != null && z.r < 100; k = z.mo - q.step) q.run++; } return q; }); }
  function mode(q) { return M.kpMode(q, kp().a); }
  function sc(A, c) { return M.kpScore(A.map(function (q) { var x = c == null ? q.x : M.kpAt(q, c); return { w: q.w, r: x ? x.r : null }; })); }
  /* เดือนที่เพิ่งใส่ผลได้บางตัว: คะแนนยังเทียบกับเดือนอื่นไม่ได้ จึงไม่ตัดสินสีและไม่ลงกราฟ */
  function got(A, c) { return A.filter(function (q) { var x = M.kpAt(q, c); return x && x.r != null; }).length; }
  /* มีตัวที่ดึงผลมาตอนเดือนยังไม่จบ = ยังตัดสินไม่ได้ (ค่าใช้จ่ายครึ่งเดือนดูดีเกินจริง) */
  function early(A, k) { var n = A.filter(function (q) { return w.ReportKpiSrc.part(q, k); }).length; return n ? L('ผลยังไม่ครบเดือน ' + num(n) + ' ตัว', num(n) + ' not a full month yet') : ''; }
  function part(A) { if (!dated() || S().y != null) return ''; var Ms = months(), n = got(A, S().c), e = early(A, S().c); return e ? e : Ms.length > 1 && n < got(A, Ms[Ms.length - 2]) ? L('คิดจาก ' + num(n) + ' ใน ' + num(A.length) + ' ตัวที่มีผลแล้ว', 'From the ' + num(n) + ' of ' + num(A.length) + ' KPIs with results') : ''; }
  function months() { return M.kpList(K.memo().all).M.filter(function (k) { return k <= S().c; }); }
  function plan(q) { var p = (kp().p || {})[q.k]; if (p && p.x) return p; if (p && p.off) return null; var z = q.last; return z.plan ? { c: z.cause, x: z.plan, d: z.pdue ? K.iso(z.pdue) : '' } : null; }

  /* ── ช่วงสี ── */
  function Z() { var z = kp().z; return z && z.y > 0 && z.g > z.y ? z : null; }
  function zc(v) { var z = Z(); return !z || v == null ? '' : v >= z.g ? 'ok' : v >= z.y ? 'warn' : 'err'; }
  function zn(c) { return { ok: L('ดี', 'Good'), warn: L('เฝ้าดู', 'Watch'), err: L('ต้องแก้', 'Act now') }[c]; }
  /* สเกลเริ่มที่ 50 ให้เห็นเข็มขยับ · มีค่าหรือช่วงสีต่ำกว่านั้น = เริ่มที่ 0 */
  function lo(vs) { var z = Z(); return z && z.y <= 50 || vs.some(function (v) { return v != null && v < 50; }) ? 0 : 50; }
  function pc(v, l) { return 100 * (Math.max(l, Math.min(100, v)) - l) / (100 - l); }
  function gauge(v, sub, wait) {
    if (v == null) return K.none(L('ยังไม่มีผลให้คิดคะแนน', 'No results to score yet'));
    var l = lo([v]), z = Z(), c = wait ? '' : zc(v), pt = function (n, R) { var a = Math.PI * (1 - pc(n, l) / 100); return [(130 + R * Math.cos(a)).toFixed(1), (126 - R * Math.sin(a)).toFixed(1)]; }, g = (100 - l) * .007,
      arc = function (a, b, k) { return '<path class="z ' + k + '" d="M' + pt(a, 100).join(' ') + 'A100 100 0 0 1 ' + pt(b, 100).join(' ') + '"/>'; };
    return '<svg class="kp-g" viewBox="-10 -6 280 146" role="img" aria-label="' + L('คะแนนรวม ', 'Total score ') + num(v, 1) + '%' + (c ? ' ' + zn(c) : '') + '">' + (z ? arc(l, z.y - g, 'err') + arc(z.y + g, z.g - g, 'warn') + arc(z.g + g, 100, 'ok') : arc(l, 100, '')) +
      (z ? [l, z.y, z.g, 100] : [l, 100]).map(function (n) { var p = pt(n, 122); return '<text x="' + p[0] + '" y="' + (+p[1] + 4) + '" text-anchor="middle">' + num(n, 1) + '</text>'; }).join('') + '<g transform="rotate(' + (pc(v, l) * 1.8 - 90).toFixed(1) + ' 130 126)"><path class="n" d="M126 126L129 46h2L134 126z"/></g><circle class="n" cx="130" cy="126" r="8"/></svg><div class="kp-gv"><b>' + num(v, 1) + '%</b>' + (c ? pill(c, zn(c)) : '') + (wait || sub ? '<small>' + (wait || sub) + '</small>' : '') + '</div>';
  }
  function zones(a) {
    var l = lo(a.map(function (q) { return q.v; })), z = Z(); a = a.filter(function (q) { return q.v != null; }).sort(function (p, q) { return p.v - q.v; }); if (!z) return '<div class="rv-bars">' + a.map(function (q) { return K.row(q.k, fl(q.v) + '%', q.v, { sub: q.sub }); }).join('') + '</div>';
    return a.map(function (q) { var y = pc(z.y, l), g = pc(z.g, l); return '<div class="kp-z"><div><span>' + esc(q.k) + '</span><b class="' + ink(zc(q.v)) + '">' + fl(q.v) + '%</b></div><div class="b"><i class="err" style="width:' + y + '%"></i><i class="warn" style="width:' + (g - y) + '%"></i><i class="ok" style="width:' + (100 - g) + '%"></i><u style="left:' + pc(q.v, l).toFixed(1) + '%"></u></div>' + (q.sub ? '<small>' + q.sub + '</small>' : '') + '</div>'; }).join('');
  }
  function groups(A, f, sub) { return zones(K.per1(A.filter(function (q) { return q.r != null; }), f).map(function (g) { var b = g.r.filter(function (q) { return q.r < 95; }).length; return { k: g.k, v: sc(g.r), sub: sub ? num(g.r.length) + L(' ตัว', ' KPIs') + (b ? ' · ' + L('ต่ำกว่าเป้า ' + num(b), num(b) + ' off target') : '') : '' }; })); }
  function stack(A) {
    var n = function (c) { return A.filter(function (q) { return q.r != null && st(q.r) === c; }).length; }, a = [['ok', L('ถึงเป้า', 'On target')], ['warn', L('ขาดไม่เกิน 5%', 'Within 5%')], ['err', L('ต่ำกว่าเป้า', 'Off target')]].map(function (q) { return [q[0], q[1], n(q[0])]; }), no = A.filter(function (q) { return q.r == null; }).length;
    if (no) a.push(['no', L('ยังไม่มีผล', 'No result'), no]);
    return '<div class="kp-st">' + a.map(function (q) { return q[2] ? '<i class="' + q[0] + '" style="flex:' + q[2] + '"></i>' : ''; }).join('') + '</div><div class="kp-sl">' + a.map(function (q) { return '<span><i class="' + q[0] + '"></i>' + q[1] + ' <b>' + num(q[2]) + '</b></span>'; }).join('') + '</div>';
  }

  /* ── กราฟเส้น ── */
  function path(P, x, y) { return 'M' + P.map(function (n, i) { return x(i).toFixed(1) + ' ' + y(n).toFixed(1); }).join('L'); }
  function spark(q) {
    var P = Object.keys(q.h).map(Number).filter(function (k) { return k <= S().c; }).sort(function (a, b) { return a - b; }).slice(-6).map(function (k) { return q.h[k]; }); if (P.length < 2) return '';
    var V = P.map(function (x) { return x.act; }), T = P[P.length - 1].tg, a = Math.min.apply(null, T == null ? V : V.concat(T)), b = Math.max.apply(null, T == null ? V : V.concat(T)), y = function (n) { return b > a ? 22 - 18 * (n - a) / (b - a) : 13; };
    return '<svg class="kp-s" viewBox="0 0 72 26" aria-hidden="true">' + (T == null ? '' : '<line x1="0" x2="72" y1="' + y(T).toFixed(1) + '" y2="' + y(T).toFixed(1) + '"/>') + '<path d="' + path(V, function (i) { return 2 + i * 66 / (V.length - 1); }, y) + '"/><circle cx="68" cy="' + y(V[V.length - 1]).toFixed(1) + '" r="3"/></svg>';
  }
  function xt(P, x, y) { var s = Math.ceil(P.length / 6), z = P.length - 1; return P.map(function (k, i) { return (z - i) % s ? '' : '<text x="' + x(i).toFixed(1) + '" y="' + y + '" text-anchor="' + (i === z ? 'end' : i ? 'middle' : 'start') + '">' + ml(k) + '</text>'; }).join(''); }
  function scoreLine(A, Ms) {
    if (part(A) || Ms.length && early(A, Ms[Ms.length - 1])) Ms = Ms.slice(0, -1); Ms = Ms.slice(-12); var V = Ms.map(function (k) { return sc(A, k); }); if (V.filter(function (v) { return v != null; }).length < 2) return null; Ms = Ms.filter(function (_, i) { return V[i] != null; }); V = V.filter(function (v) { return v != null; });
    var a = Math.max(0, Math.min(95, Math.floor((Math.min.apply(null, V) - 1) / 5) * 5)), stp = Math.ceil((100 - a) / 5 / 4) * 5, z = V.length - 1, x = function (i) { return 30 + i * 318 / z; }, y = function (n) { return 172 - 150 * (n - a) / (100 - a); }, g = '', t; for (t = 100; t >= a; t -= stp) g += '<line x1="30" x2="348" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '"/><text x="0" y="' + (y(t) + 4).toFixed(1) + '">' + t + '</text>';
    return '<svg class="kp-l" viewBox="0 0 360 200" role="img" aria-label="' + L('คะแนนรวมแต่ละเดือน', 'Total score by month') + ': ' + Ms.map(function (k, i) { return ml(k) + ' ' + num(V[i], 1); }).join(', ') + '">' + g + '<path class="a" d="' + path(V, x, y) + '"/><circle cx="348" cy="' + y(V[z]).toFixed(1) + '" r="4"/><text class="v" x="356" y="' + (V[z] < V[z - 1] ? y(V[z]) + 20 : y(V[z]) - 9).toFixed(1) + '" text-anchor="end">' + num(V[z], 1) + '</text>' + xt(Ms, x, 196) + '</svg>';
  }
  function chart(q) {
    var P = Object.keys(q.h).map(Number).filter(function (k) { return k <= S().c; }).sort(function (a, b) { return a - b; }).slice(-12); if (P.length < 2) return '';
    var V = P.map(function (k) { return q.h[k].act; }), T = P.map(function (k) { return q.h[k].tg; }), al = V.concat(T.filter(function (t) { return t != null; })), a = Math.min.apply(null, al), b = Math.max.apply(null, al), d = b - a || 1, z = P.length - 1, x = function (i) { return 8 + i * 322 / z; }, y; a -= d * .15; b += d * .15; y = function (n) { return 118 - 100 * (n - a) / (b - a); };
    var t0 = T.every(function (t) { return t != null; });
    return '<svg class="kp-l" viewBox="0 0 340 142" role="img" aria-label="' + esc(P.map(function (k, i) { return ml(k) + ' ' + num(V[i], 2); }).join(', ')) + '">' + (t0 ? '<path class="t" d="' + path(T, x, y) + '"/>' : '') + '<path class="a" d="' + path(V, x, y) + '"/><circle cx="330" cy="' + y(V[z]).toFixed(1) + '" r="4"/>' + xt(P, x, 138) + '</svg>';
  }

  /* ── หน้า ── */
  function secs() {
    var A = [['kv', L('ภาพรวม', 'Overview')], ['kl', L('ตัวชี้วัด', 'KPIs')]], Q = M.kpList(K.m().rows);
    if (Q.M.length > 1) A.push(['kt', L('แนวโน้ม', 'Trends')]); if (Q.A.some(function (q) { return q.cat || q.who; })) A.push(['kg', !Q.A.some(function (q) { return q.who; }) ? L('หมวด', 'Categories') : Q.A.some(function (q) { return q.cat; }) ? L('หมวดและผู้ดูแล', 'Categories and owners') : L('ผู้ดูแล', 'Owners')]); return A;
  }
  function entryMonth() { var Q = M.kpList(K.m().rows), l = S().latest, d = M.kpDue(Q, l); return l < cur() && !d.some(function (q) { return !M.kpAt(q, l); }) ? l + 1 : l; }
  function bar(s) {
    if (!dated()) return ''; var Q = M.kpList(K.m().rows), v = S().y != null ? 'y' + S().y : 'm' + S().c, ys = K.uniq(Q.M.map(function (k) { return String(Math.floor(k / 12)); })).reverse(), o = function (k, t) { return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + t + '</option>'; };
    return '<div class="rc-bar rc-ed kp-bar"><select class="select" data-kpat aria-label="' + L('งวดที่ดู', 'Period') + '">' + '<optgroup label="' + L('ทั้งปี', 'Full year') + '">' + ys.map(function (y) { return o('y' + y, L('ทั้งปี ', 'All of ') + yl(+y)); }).join('') + '</optgroup><optgroup label="' + L('รายเดือน', 'Monthly') + '">' + Q.M.slice().reverse().map(function (k) { return o('m' + k, mly(k)); }).join('') + '</optgroup></select>' +
      (s === 'kv' || s === 'kl' ? '<button type="button" class="btn" data-a="kpin">' + K.ic('plus') + L('ใส่ผล ', 'Add ') + ml(entryMonth()) + L('', ' results') + '</button>' : '') + '</div>';
  }
  function change(el) { if (!el.hasAttribute('data-kpat')) return false; var v = el.value; if (v === 'm' + S().latest) delete put().at; else put().at = v; K.changed(); return true; }
  function pt(q) { return dated() && S().y == null ? w.ReportKpiSrc.part(q, S().c) : ''; }
  function lk(q) { var G = w.ReportKpiSrc, p = pt(q); return (p ? ' · ' + p : '') + (G.on(q) ? '\u00a0' + K.ic('link') : ''); }
  function li(q, sub, end, sp) { return '<button type="button" class="rv-li list-row" data-a="kp" data-val="' + esc(q.k) + '"><span class="grow"><b>' + esc(q.t) + '</b><small>' + sub + '</small></span>' + (sp || '') + end + '</button>'; }
  function why(q) { return q.r == null ? '' : K.uniq([esc(q.who), q.run > 1 && S().y == null ? L('ต่ำกว่าเป้า ' + num(q.run) + ' งวดติดกัน', 'Below target ' + num(q.run) + ' periods in a row') : '']).join(' · ') || esc(q.cat); }
  /* ขึ้นเฉพาะตอนมีเรื่องที่ทำให้คะแนนเพี้ยนหรือไม่ครบ */
  function notes() {
    var Q = M.kpList(K.m().rows), s = S(), a = [], add = function (t, k, b) { a.push('<div class="rv-li st"><span class="grow"><b>' + t + '</b></span>' + (k ? '<button type="button" class="btn sm" data-a="' + k + '">' + b + '</button>' : '') + '</div>'); }, W = Q.A.filter(function (q) { return q.w != null && q.w > 0; }), t = M.sum(W, function (q) { return q.w; }), full = t <= 1.5 ? 1 : 100;
    if (dated() && s.y == null) { var d = M.kpDue(Q, s.c), n = d.filter(function (q) { return M.kpAt(q, s.c); }).length; if (n < d.length) add(ml(s.c) + L(' ใส่ผลแล้ว ' + num(n) + ' จาก ' + num(d.length) + ' ตัว', ': ' + num(n) + ' of ' + num(d.length) + ' results in'), 'kpin:' + s.c, L('ใส่ผล', 'Add results')); }
    w.ReportKpiSrc.changes(Q.A).slice(0, 3).forEach(function (c) { var id = esc(c.q.k + '|' + c.k); a.push('<div class="rv-li st"><span class="grow"><b>' + esc(c.q.t) + ' ' + ml(c.k) + '</b><small>' + L('ในรายงาน ', 'In report ') + val(c.q, c.z.v) + ' · ' + L('ตอนนี้ใช้ ', 'using ') + val(c.q, c.x.act) + '</small></span><button type="button" class="btn sm" data-a="kpuse" data-val="' + id + '">' + L('ใช้ค่าใหม่', 'Use new') + '</button><button type="button" class="btn ghost icon sm" data-a="kpkeep" data-val="' + id + '" aria-label="' + L('ใช้ค่าเดิมต่อ', 'Keep current value') + '">' + K.ic('x') + '</button></div>'); });
    if (s.y != null) { var no = Q.A.filter(function (q) { return !mode(q); }).length; if (no) add(L('อีก ' + num(no) + ' ตัวยังไม่ได้เลือกวิธีคิดผลทั้งปี จึงไม่นับ', num(no) + ' KPIs have no full-year method and are left out'), 'kpset', L('เลือก', 'Choose')); }
    if (W.length && Math.abs(t - full) > full * .005) add(L('น้ำหนักรวมได้ ' + num(t * 100 / full, 1) + '% ไม่ครบ 100%', 'Weights add up to ' + num(t * 100 / full, 1) + '%, not 100%')); else if (W.length && Q.A.some(function (q) { return q.w == null; })) add(L('มี ' + num(Q.A.filter(function (q) { return q.w == null; }).length) + ' ตัวไม่มีน้ำหนัก', num(Q.A.filter(function (q) { return q.w == null; }).length) + ' KPIs have no weight'));
    return a.length ? '<div class="card kp-al" role="status">' + a.join('') + '</div>' : '';
  }
  K.SEC.kv = function () {
    var A = list(), s = S(), R = A.filter(function (q) { return q.r != null; }), W = M.sum(R, function (q) { return q.wt; }), v = sc(A), Ms = months(), pv = s.y == null && dated() && Ms.length > 1 ? Ms[Ms.length - 2] : null, p = pv == null ? null : sc(A, pv), d = p == null || v == null ? null : v - p, loss = function (q) { return W ? q.wt * (100 - Math.max(0, q.r)) / W : 0; };
    var B = R.filter(function (q) { return q.r < 100; }).sort(function (a, b) { return loss(b) - loss(a); }), no = B.filter(function (q) { return q.r < 95 && !plan(q); }), on = A.filter(function (q) { return plan(q) && plan(q).x && !(q.r >= 100); }).sort(function (a, b) { return (plan(a).d || '9') < (plan(b).d || '9') ? -1 : 1; });
    return notes() + K.grid([[5, L('คะแนนรวม ', 'Total score ') + when() + '<button type="button" class="btn ghost sm" data-a="kpset">' + L('ตั้งค่า', 'Set up') + '</button>', gauge(v, d == null ? '' : (Math.abs(d) < .05 ? L('เท่ากับ ', 'Same as ') : d > 0 ? L('เพิ่มขึ้น ' + num(d, 1) + ' จาก ', 'Up ' + num(d, 1) + ' from ') : L('ลดลง ' + num(-d, 1) + ' จาก ', 'Down ' + num(-d, 1) + ' from ')) + ml(pv), part(A)), K.tip('score')],
      [7, L('สถานะตัวชี้วัด ' + num(A.length) + ' ตัว', 'Status of ' + num(A.length) + ' KPIs'), stack(A) + (A.some(function (q) { return q.cat; }) ? '<div class="kp-zz">' + groups(A, function (q) { return q.cat; }) + '</div>' : '')]]) +
      K.grid([[6, L('ดึงคะแนนลงมากที่สุด', 'Pulling the score down most') + tag(B.length), scr(B.map(function (q) { return li(q, L('ได้ ', 'Got ') + val(q, q.x.act) + ' · ' + goal(q, q.x.tg), pill(st(q.r), L('หาย ' + num(loss(q), 1) + ' คะแนน', '−' + num(loss(q), 1) + ' pts'))); })) || K.none(R.length < A.length ? L('ยังไม่มีตัวที่ต่ำกว่าเป้า', 'None below target so far') : L('ถึงเป้าทุกตัว', 'All on target')), K.tip('kloss')],
        dated() && s.y == null && [6, L('คะแนนรวมแต่ละเดือน', 'Total score by month'), scoreLine(A, Ms)],
        (no.length || on.length) && [12, L('แผนแก้', 'Action plans') + X.bell(), scr(no.map(function (q) { return li(q, why(q), '<span class="btn sm">' + L('ใส่แผนแก้', 'Add a plan') + '</span>'); }).concat(on.map(function (q) { var e = plan(q), n = e.d && M.date(e.d) ? X.left(M.date(e.d)) : null; return li(q, esc(e.x), n == null ? '' : pill(n < 0 ? 'err' : n < 8 ? 'warn' : '', n < 0 ? L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late') : n ? L('อีก ' + num(n) + ' วัน', 'in ' + num(n) + ' days') : L('วันนี้', 'Today'))); })))]]);
  };
  K.SEC.kl = function () {
    var A = list(), row = function (q) { return li(q, (q.x ? goal(q, q.x.tg) : L('ยังไม่มีผล', 'No result')) + lk(q), '<b class="kp-v ' + (q.r == null || pt(q) ? '' : ink(st(q.r))) + '">' + (q.x ? val(q, q.x.act) : '–') + '</b>', spark(q)); }, G = K.per1(A, function (q) { return q.cat || ' '; }); if (!A.length) return '<div class="card">' + K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')) + '</div>';
    return notes() + K.grid(G.map(function (g) { return [G.length > 1 ? 6 : 12, g.k === ' ' ? G.length > 1 ? L('ไม่มีหมวด', 'No category') : L('ตัวชี้วัด', 'KPIs') : esc(g.k), scr(g.r.sort(function (a, b) { return b.wt - a.wt; }).map(row), 12)]; }));
  };
  K.SEC.kt = function () {
    var A = list(), Ms = months().slice(-6), c = S().c, ch = A.map(function (q) { return [q, q.p && q.h[c] && q.p.r != null && q.h[c].r != null ? q.h[c].r - q.p.r : 0]; }), dn = ch.filter(function (z) { return z[1] <= -1; }).sort(function (a, b) { return a[1] - b[1]; }), up = ch.filter(function (z) { return z[1] >= 1; }).sort(function (a, b) { return b[1] - a[1]; }), run = A.filter(function (q) { return q.run > 1; }).sort(function (a, b) { return b.run - a.run; });
    var hm = A.length && '<table class="kp-hm"><thead><tr><td></td>' + Ms.map(function (k) { return '<th scope="col">' + ml(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + A.map(function (q) { return '<tr><th scope="row"><span class="rv-cut">' + esc(q.t) + '</span></th>' + Ms.map(function (k) { var x = q.h[k]; return x && x.r != null ? '<td class="' + st(x.r) + '">' + fl(Math.max(0, x.r)) + '</td>' : '<td></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    var f = function (z) { var q = z[0], n = Math.min(999, Math.abs(z[1])); return li(q, ml(q.p.mo) + ' ' + val(q, q.p.act) + ' · ' + ml(c) + ' ' + val(q, q.h[c].act), pill(z[1] > 0 ? 'ok' : 'err', (z[1] > 0 ? L('ดีขึ้น ', 'Up ') : L('แย่ลง ', 'Down ')) + num(n) + L(' จุด', ' pts'))); };
    return K.grid([[run.length ? 7 : 12, L('ผลเทียบเป้า ' + num(Ms.length) + ' เดือน (%)', 'Result against target, ' + num(Ms.length) + ' months (%)'), hm || K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter'))], run.length && [5, L('ต่ำกว่าเป้าติดกัน', 'Below target in a row') + tag(run.length), scr(run.map(function (q) { return li(q, K.uniq([esc(q.cat), esc(q.who)]).join(' · '), pill(q.run > 2 ? 'err' : 'warn', num(q.run) + (q.step === 1 ? L(' เดือน', ' months') : L(' งวด', ' periods')))); }), 7)],
      dn.length && [6, L('แย่ลงจากงวดก่อน', 'Worse than last period') + tag(dn.length), scr(dn.map(f))], up.length && [6, L('ดีขึ้นจากงวดก่อน', 'Better than last period') + tag(up.length), scr(up.map(f)), '', '', dn.length ? 1 : false]]);
  };
  K.SEC.kg = function () {
    var A = list(), hc = A.some(function (q) { return q.cat; }), hw = A.some(function (q) { return q.who; }), T = K.per1(A, function (q) { return q.cat; }).map(function (g) { return { k: g.k, v: M.sum(g.r, function (q) { return q.w; }) }; }).sort(function (a, b) { return b.v - a.v; }), t = M.sum(T, function (q) { return q.v; });
    return K.grid([hc && [6, L('คะแนนตามหมวด', 'Score by category'), groups(A, function (q) { return q.cat; }, 1) || K.none(L('ยังไม่มีผล', 'No results'))], hw && [6, L('คะแนนตามผู้ดูแล', 'Score by owner'), groups(A, function (q) { return q.who; }, 1) || K.none(L('ยังไม่มีผล', 'No results'))], hc && t > 0 && [12, L('น้ำหนักของแต่ละหมวด', 'Weight by category'), K.plain(T, function (n) { return num(100 * n / t) + '%'; }), '', '', 1]]);
  };

  /* ── รายละเอียดของตัวชี้วัด + สาเหตุและแผนแก้ ── */
  function detail(k, U) { // U = ที่พิมพ์ค้างไว้ตอนออกไปเลือกที่มาของผล
    var q = list(K.m().rows).filter(function (z) { return z.k === k; })[0]; if (!q) return; var F = w.ReportClient.form(K.app()), s = S(), x = q.x, y = dated() ? M.kpYear(q, s.y != null ? s.y : Math.floor(s.c / 12), s.c, mode(q)) : null, p = (kp().p || {})[k] || {}, e = plan(q), ed = q.r != null && q.r < 100 || !!e, yb = dated() && s.y == null && q.h[s.c - 12], kv = [];
    if (y) kv.push([L('ทั้งปี ', 'Full year ') + yl(s.y != null ? s.y : Math.floor(s.c / 12)) + (y.r == null ? '' : ' (' + fl(Math.max(0, y.r)) + '%)'), val(q, y.act) + ' / ' + un(q, y.tg)]);
    if (y && y.full != null) kv.push([L('เป้าเต็มปี', 'Full-year target') + (y.est ? L(' (ประมาณ)', ' (estimated)') : ''), un(q, y.full)]);
    if (y && y.full != null && y.left > 0) kv.push(q.low ? [y.need >= 0 ? L('ใช้ได้อีกไม่เกิน', 'Room left') : L('เกินเป้าเต็มปีแล้ว', 'Over the full-year target'), un(q, Math.abs(y.need))] : y.need > 0 ? [L('ต้องทำอีก', 'Still needed'), un(q, y.need)] : [L('เป้าเต็มปี', 'Full-year target'), L('ถึงแล้ว', 'Already met')]);
    if (y && y.full != null && y.left > 0 && !q.low && y.need > 0) kv.push([L('เฉลี่ยต่องวด (เหลือ ' + num(y.left) + ' งวด)', 'Per period (' + num(y.left) + ' left)'), un(q, y.need / y.left)]);
    if (yb) kv.push([mly(s.c - 12), un(q, yb.act)]); if (q.cat) kv.push([L('หมวด', 'Category'), esc(q.cat)]); if (q.who) kv.push([L('ผู้ดูแล', 'Owner'), esc(q.who)]); if (q.w != null) kv.push([L('น้ำหนัก', 'Weight'), num(q.w, 2)]);
    F.dlg(esc(q.t), (q.r == null ? '' : '<p>' + pill(st(q.r), q.r >= 100 ? L('ถึงเป้า', 'On target') : s.y == null && q.run > 1 ? L('ต่ำกว่าเป้า ' + num(q.run) + ' งวดติดกัน', 'Below target ' + num(q.run) + ' periods in a row') : L('ต่ำกว่าเป้า', 'Off target')) + '</p>') + '<div class="kp-k"><span><i class="a"></i>' + L('ผลจริง ', 'Result ') + (x ? un(q, x.act) : '–') + '</span>' + (x && x.tg != null ? '<span><i class="t"></i>' + goal(q, x.tg) + '</span>' : '') + (when() ? '<span>' + when() + '</span>' : '') + '</div>' + chart(q) + (dated() ? w.ReportKpiSrc.box(q) : '') + K.kvl(kv) +
      (ed ? F.fld('c', L('สาเหตุ', 'Cause'), U ? U.c : e && e.c || '', 'area') + F.fld('x', L('แผนแก้', 'Action plan'), U ? U.x : e && e.x || '', 'area') + F.fld('d', L('เสร็จภายใน', 'Done by'), U ? U.d : e && e.d || '', 'date') + (e ? '<label class="check"><input type="checkbox" id="rc-ok"> ' + L('แก้เสร็จแล้ว', 'Plan finished') + '</label>' : '') : '') + ((p.h || []).length ? '<div class="sub-head">' + L('แผนที่ทำเสร็จแล้ว', 'Finished plans') + '</div>' + p.h.map(function (z) { return '<div class="rv-li st"><span class="grow"><b>' + esc(z.x) + '</b><small>' + [esc(z.c), K.day(M.date(z.ok))].filter(Boolean).join(' · ') + '</small></span></div>'; }).join('') : ''),
    ed ? function (d) {
      var c = F.val(d, 'c'), t = F.val(d, 'x'), u = F.val(d, 'd'), ok = d.querySelector('#rc-ok'), P = put().p = put().p || {}, o = P[k] || {}; if (!t && (c || u)) return L('ใส่แผนแก้ด้วย', 'Enter the action plan');
      if (!t) { o = { h: o.h, off: !!q.last.plan }; } else if (ok && ok.checked) o = { h: (o.h || []).concat({ c: c, x: t, d: u, ok: K.iso(K.m().now) }), off: true }; else o = { h: o.h, c: c, x: t, d: u };
      if (!o.h) delete o.h; if (!o.off) delete o.off; if (Object.keys(o).length) P[k] = o; else delete P[k];
    } : null, function (d) {
      d.classList.add('kp-d'); [].forEach.call(d.querySelectorAll('textarea'), function (t) { t.rows = 1; t.placeholder = L('แตะเพื่อพิมพ์', 'Tap to type'); var f = function () { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; t.addEventListener('input', f); setTimeout(f, 0); });
      d.addEventListener('click', function (e) { if (!e.target.closest('[data-src]')) return; var u = ed ? { c: F.val(d, 'c'), x: F.val(d, 'x'), d: F.val(d, 'd') } : null; d.addEventListener('close', function () { setTimeout(function () { w.ReportKpiSrc.link(q, function () { detail(k, u); }); }, 0); }); d.close(); });
    });
  }

  /* ── ใส่ผลประจำเดือน ── */
  function stamp(q, k) { // เดือนของแถวใหม่ เขียนแบบเดียวกับที่ไฟล์ใช้
    var R = K.m().roles, v = q.last.raw[R.mo.key], y = Math.floor(k / 12), mo = k % 12, d = M.date(v), n = new Date(y, mo + 1, 0).getDate(), z;
    if (d) { z = new Date(y, mo, d.getDate() >= 28 ? n : d.getDate(), d.getHours(), d.getMinutes()); return v instanceof Date ? z : K.iso(z); }
    if (/^\d{4}-\d{1,2}$/.test(v)) return y + '-' + ('0' + (mo + 1)).slice(-2); if (/^\d{1,2}$/.test(String(v).trim()) && R.yr) return mo + 1; z = /[ก-ฮ]/.test(v); return dt(k).toLocaleDateString(z ? 'th-TH' : 'en-GB', { month: 'short' }) + (R.yr ? '' : ' ' + (z ? y + 543 : y));
  }
  /* พิมพ์ในบรรทัดของตัวนั้น ไม่มีกล่องกรอก · D = ที่พิมพ์ค้างไว้ {เดือน: {ตัวชี้วัด: ข้อความ}} ตัวที่ดึงจากรายงานบันทึกเฉพาะเดือนที่เปิดอยู่ */
  function enter(k0, D) {
    var F = w.ReportClient.form(K.app()), G = w.ReportKpiSrc, R = K.m().roles, k = k0, Q = M.kpList(K.m().rows).A, lo = Math.min(cur() - 11, k0); D = D || {};
    var due = function (k) { return Q.filter(function (q) { return ((k % 12 + 1) % q.step === 0 || q.h[k]) && !(q.h[k] && !q.h[k].raw.__add); }).sort(function (a, b) { return a.who.localeCompare(b.who, 'th') || a.cat.localeCompare(b.cat, 'th'); }); };
    var tg = function (q, k) { var t = q.tgs[k]; if (t == null) Object.keys(q.tgs).map(Number).filter(function (z) { return z < k; }).sort(function (a, b) { return a - b; }).forEach(function (z) { t = q.tgs[z]; }); return t; };
    var pull = function (q, k) { return G.on(q) && !q.h[k] ? G.at(q, k) : null; }, txt = function (q, k, z) { var d = (D[k] || {})[q.k]; return d != null ? d : q.h[k] ? String(q.h[k].act) : z ? String(z.v) : ''; };
    var line = function (q) {
      var i = Q.indexOf(q), z = pull(q, k), t = tg(q, k), p = Object.keys(q.h).map(Number).filter(function (n) { return n < k; }).sort(function (a, b) { return b - a; })[0], sub = G.on(q) ? G.note(q, k, z || G.at(q, k)) : [p != null ? ml(p) + ' ' + val(q, q.h[p].act) : '', t == null ? '' : (q.low ? L('เป้าไม่เกิน ', 'Target at most ') : L('เป้า ', 'Target ')) + val(q, t)].filter(Boolean).join(' · ');
      return '<label class="kp-e"><span class="grow"><b>' + esc(q.t) + '</b><small id="rc-s' + i + '">' + sub + '</small></span><input class="input" id="rc-k' + i + '" data-q="' + i + '" type="text" inputmode="decimal" autocomplete="off" aria-label="' + esc(q.t) + '" aria-describedby="rc-s' + i + '" placeholder="' + L('ใส่ผล', 'Add') + '" value="' + esc(txt(q, k, z)) + '">' + (q.unit ? '<span class="u">' + esc(q.unit) + '</span>' : '') + '</label>';
    };
    var draw = function (d) {
      var N = due(k), a = N.filter(function (q) { return !G.on(q) || txt(q, k, pull(q, k)) === ''; }), b = N.filter(function (q) { return a.indexOf(q) < 0; }), hd = function (t) { return '<div class="kp-eh">' + t + '</div>'; }, f = document.activeElement && document.activeElement.id;
      d.querySelector('[data-mo]').textContent = mly(k); d.querySelector('[data-mv="-1"]').disabled = k <= lo; d.querySelector('[data-mv="1"]').disabled = k >= cur();
      d.querySelector('[data-f]').innerHTML = (N.length ? (a.length ? '<div>' + (b.length ? hd(L('ต้องใส่เอง ' + num(a.length) + ' ตัว', num(a.length) + ' to fill in')) : '') + a.map(line).join('') + '</div>' : '') + (b.length ? '<div>' + hd(K.ic('link') + L('ดึงจากรายงานแล้ว ' + num(b.length) + ' ตัว', num(b.length) + ' from reports')) + b.map(line).join('') + '</div>' : '') : K.none(L('ไฟล์มีผลของเดือนนี้ครบแล้ว', 'The file already has every result for this month'))) +
        (Q.some(function (q) { return !G.on(q); }) ? '<button type="button" class="rv-li kp-o" data-auto>' + K.ic('link') + '<span class="grow"><b>' + L('ดึงผลจากรายงานอื่น', 'Take results from other reports') + '</b></span>' + K.ic('chevron-right') + '</button>' : ''); f = f && /^rc-k/.test(f) && d.querySelector('#' + f); if (f) f.focus();
    };
    F.dlg(L('ใส่ผลประจำเดือน', 'Add monthly results'), '<div class="kp-mo"><button type="button" class="btn ghost icon" data-mv="-1" aria-label="' + L('เดือนก่อน', 'Previous month') + '">' + K.ic('chevron-left') + '</button><b data-mo aria-live="polite"></b><button type="button" class="btn ghost icon" data-mv="1" aria-label="' + L('เดือนถัดไป', 'Next month') + '">' + K.ic('chevron-right') + '</button></div><div data-f class="stack"></div>', function (d) {
      var W = [], had = false, bad = null, n = 0, ms = K.uniq(Object.keys(D).concat(k).map(String)).map(Number); ms.sort(function (a, b) { return (b === k) - (a === k); });
      ms.forEach(function (mo) { due(mo).forEach(function (q) { var z = pull(q, mo), t = mo === k ? txt(q, mo, z) : (D[mo] || {})[q.k]; if (t == null) return; t = t.replace(/[,\s%]/g, ''); if (t !== '' && !/^-?\d*\.?\d+$/.test(t)) { bad = bad || [mo, q]; return; } if (q.h[mo]) had = true; W.push([q, mo, t === '' ? null : +t]); }); });
      if (bad) { if (bad[0] !== k) { k = bad[0]; draw(d); } d.querySelector('#rc-k' + Q.indexOf(bad[1])).focus(); return bad[1].t + L(': ใส่เป็นตัวเลข', ': enter a number'); }
      if (!had && !W.some(function (x) { return x[2] != null; })) return L('ใส่ผลอย่างน้อยหนึ่งตัว', 'Enter at least one result');
      W.forEach(function (o, i) {
        var q = o[0], k = o[1], v = o[2], s = G.at(q, k), x = q.h[k] || K.m().rows.filter(function (z) { return z.kk === q.k && z.mo === k && z.raw.__add; })[0], c = []; if (v == null || !(q.h[k] && q.h[k].act === v)) G.mark(q, k, s && s.v === v ? s : null);
        if (x) { x.raw[R.act.key] = v; if (v != null) n++; return; } if (v == null) return; n++;
        Object.keys(R).forEach(function (r) { var o = R[r]; if (!o || ['cause', 'plan', 'pdue'].indexOf(r) >= 0) return; var u = r === 'act' ? v : r === 'mo' ? stamp(q, k) : r === 'yr' ? (function (z) { return z > 2400 ? Math.floor(k / 12) + 543 : Math.floor(k / 12); })(parseInt(q.last.raw[o.key], 10)) : r === 'tg' ? tg(q, k) : q.last.raw[o.key]; if (u != null && u !== '') c.push({ key: o.key, label: o.label, value: u, id: r === 't' || r === 'mo' || r === 'act' }); });
        K.app().addRecord(c, 'kp' + Date.now().toString(36) + i);
      });
      w.tanotToast(ms.length > 1 ? L('บันทึกผลแล้ว ' + num(n) + ' ตัว', num(n) + ' results saved') : L('บันทึกผล ' + mly(k) + ' แล้ว ' + num(n) + ' ตัว', num(n) + ' results saved for ' + mly(k)), 'ok');
    }, function (d) {
      d.classList.add('kp-d'); draw(d); if (Q.some(G.on)) G.load().then(function () { if (d.isConnected) draw(d); });
      d.addEventListener('input', function (e) { var q = Q[e.target.getAttribute('data-q')]; if (q) (D[k] = D[k] || {})[q.k] = e.target.value; });
      d.addEventListener('click', function (e) { var b = e.target.closest('[data-mv]'); if (b) { k += +b.getAttribute('data-mv'); draw(d); } else if (e.target.closest('[data-auto]')) { var z = k; d.addEventListener('close', function () { setTimeout(function () { G.auto(Q, function () { enter(z, D); }); }, 0); }); d.close(); } });
    });
  }

  /* ── ตั้งค่า: ช่วงสี + วิธีคิดผลทั้งปี ── */
  function setup() {
    var F = w.ReportClient.form(K.app()), z = kp().z || {}, Q = dated() ? M.kpList(K.m().rows).A : [], O = [['', L('ยังไม่เลือก', 'Not chosen')], ['sum', L('บวกทุกงวด', 'Add up')], ['avg', L('เฉลี่ย', 'Average')], ['last', L('ใช้ค่าล่าสุด', 'Latest value')]], nm = 'min="0" max="100" step="any" inputmode="decimal" placeholder="' + L('ใส่ค่า', 'Add') + '"';
    F.dlg(L('ตั้งค่าตัวชี้วัด', 'KPI settings'), '<div class="sub-head">' + L('สีของคะแนน (%)', 'Score colours (%)') + '</div><div class="frow">' + F.fld('y', L('สีเหลืองตั้งแต่', 'Amber from'), z.y == null ? '' : z.y, 'number', nm) + F.fld('g', L('สีเขียวตั้งแต่', 'Green from'), z.g == null ? '' : z.g, 'number', nm) + '</div>' + (Q.length ? '<div class="sub-head">' + L('วิธีคิดผลทั้งปี', 'Full-year method') + '</div>' + Q.map(function (q, i) { var v = mode(q); return '<div class="field"><label for="rc-a' + i + '">' + esc(q.t) + '</label><select class="select" id="rc-a' + i + '">' + O.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'; }).join('') : ''), function (d) {
      var y = F.val(d, 'y'), g = F.val(d, 'g'), a = {}; if ((y === '') !== (g === '')) return L('ใส่ให้ครบทั้งสองช่อง หรือเว้นว่างทั้งคู่', 'Fill in both numbers, or leave both empty'); if (y !== '' && !(+y > 0 && +g > +y && +g <= 100)) return L('สีเขียวต้องมากกว่าสีเหลือง และไม่เกิน 100', 'Green must be above amber and at most 100');
      if (y === '') delete put().z; else put().z = { y: +y, g: +g }; Q.forEach(function (q, i) { var v = F.val(d, 'a' + i); if (v && v !== q.agg) a[q.k] = v; }); if (Object.keys(a).length) put().a = a; else delete put().a;
    }).classList.add('kp-d');
  }

  /* ── เตือน ── 9:00 ของวันก่อนกำหนดแผนแก้ · shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนงานซ่อมบำรุง */
  var wait = 0;
  function alerts() { return list(K.m().rows).map(function (q) { var e = plan(q), d = e && e.d && M.date(e.d), z; if (!d || q.r >= 100) return null; z = M.plus(d, -1); z.setHours(9, 0, 0, 0); return z > K.m().now ? { id: 'kp|' + q.k, title: L('พรุ่งนี้ครบกำหนดแผนแก้: ', 'Plan due tomorrow: ') + q.t, body: e.x, url: 'report-dashboard.html', due_at: +z, kind: 'push' } : null; }).filter(Boolean).sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150); }
  function sync() {
    if (K.m().tpl !== 'kpidashboard') return; w.ReportKpiSrc.sync(function () { return M.kpList(K.m().rows).A; }); if (!rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-kpi', alerts());
  }
  function act(a, v) {
    if (a === 'kp') { detail(v); return true; } if (a === 'kpset') { setup(); return true; } if (a === 'kpuse' || a === 'kpkeep') { w.ReportKpiSrc.settle(M.kpList(K.m().rows).A, v, a === 'kpuse'); return true; } if (/^kpin/.test(a)) { enter(+a.split(':')[1] || entryMonth()); return true; }
    if (a !== 'bell') return false; rv().push = !rv().push;
    if (!rv().push) w.TanotPush.setReminders('report-kpi', []); else { var n = alerts().length; w.tanotToast(n ? L('ตั้งเตือนแล้ว ' + num(n) + ' ครั้ง', num(n) + ' alerts set') : L('ยังไม่มีแผนที่มีกำหนดเสร็จ', 'No plan has a due date yet'), 'ok'); }
    K.changed(); return true;
  }

  /* ── ฉบับผู้บริหาร ── */
  function client(add, line, names) {
    var A = list(), B = A.filter(function (q) { return q.r != null && q.r < 95; }).sort(function (a, b) { return a.r - b.r; }), ct = A.some(function (q) { return q.cat; }), sl = dated() && S().y == null && scoreLine(A, months());
    add('kpg', 5, L('คะแนนรวม ', 'Total score ') + when(), gauge(sc(A), '', part(A)) + '<div class="kp-zz">' + stack(A) + '</div>');
    add('miss', 7, L('ตัวที่ต่ำกว่าเป้า', 'Off target') + ' <small class="rv-n">' + num(B.length) + '</small>', B.slice(0, 8).map(function (q) { var e = plan(q); return line(esc(q.t), [names ? esc(q.who) : '', e ? L('แผนแก้: ', 'Plan: ') + esc(e.x) + (e.d ? ' (' + K.day(M.date(e.d)) + ')' : '') : L('ยังไม่มีแผนแก้', 'No plan yet')].filter(Boolean).join(' · '), pill('err', val(q, q.x.act) + ' / ' + val(q, q.x.tg))); }).join('') + (B.length > 8 ? '<p class="rc-more">' + L('และอีก ' + num(B.length - 8) + ' ตัว', 'and ' + num(B.length - 8) + ' more') + '</p>' : '') || K.none(L('ไม่มีตัวที่ต่ำกว่าเป้า', 'None off target')));
    if (ct) add('kpc', sl ? 6 : 12, L('คะแนนตามหมวด', 'Score by category'), groups(A, function (q) { return q.cat; }, 1)); if (sl) add('kpl', ct ? 6 : 12, L('คะแนนรวมแต่ละเดือน', 'Total score by month'), sl);
  }
  function sum() {
    var A = list(), a = [], v = sc(A), R = A.filter(function (q) { return q.r != null; }), B = R.filter(function (q) { return q.r < 95; }).sort(function (p, q) { return q.wt * (100 - q.r) - p.wt * (100 - p.r); }), pt = part(A), c = pt ? '' : zc(v), n = B.filter(function (q) { return !plan(q); }).length;
    if (v != null) a.push(L('คะแนนรวม ', 'Total score ') + (when() ? when() + ' ' : '') + num(v, 1) + '%' + (c ? ' (' + zn(c) + ')' : pt ? ' (' + pt + ')' : '')); a.push(L('ถึงเป้า ' + num(R.filter(function (q) { return q.r >= 100; }).length) + ' จาก ' + num(A.length) + ' ตัว', num(R.filter(function (q) { return q.r >= 100; }).length) + ' of ' + num(A.length) + ' KPIs on target'));
    if (B.length) a.push(L('ดึงคะแนนลงมากที่สุด: ', 'Pulling the score down most: ') + B.slice(0, 3).map(function (q) { return q.t; }).join(', ')); if (n) a.push(L('ต่ำกว่าเป้าและยังไม่มีแผนแก้ ' + num(n) + ' ตัว', num(n) + ' off target with no plan')); return a;
  }

  /* ── ไฟล์ตัวอย่างใน "แม่แบบไฟล์" ── 4 เดือนล่าสุดที่จบแล้ว */
  function sample(en) {
    var T = function (a, b) { return en ? b : a; }, now = new Date(), H = T(['ตัวชี้วัด', 'หมวด', 'เดือน', 'เป้าหมาย', 'ผลจริง', 'หน่วย', 'น้ำหนัก', 'ทิศทาง', 'ความถี่', 'ผู้รับผิดชอบ', 'วิธีคิดผลทั้งปี'], ['KPI Name', 'Category', 'Month', 'Target', 'Actual', 'Unit', 'Weight', 'Direction', 'Frequency', 'Owner', 'Aggregation']), hi = T('มากยิ่งดี', 'Higher'), lw = T('น้อยยิ่งดี', 'Lower'), O = [H];
    [[T('ยอดขาย', 'Sales'), T('การเงิน', 'Finance'), 5, [4.8, 5.1, 5.2, 4.6], T('ล้านบาท', 'M THB'), 40, hi, T('ผู้ดูแล ก', 'Owner A'), T('บวก', 'Sum')], [T('ความพึงพอใจลูกค้า', 'Customer satisfaction'), T('ลูกค้า', 'Customers'), 90, [88, 90, 91, 92], '%', 25, hi, T('ผู้ดูแล ข', 'Owner B'), T('เฉลี่ย', 'Average')], [T('ข้อร้องเรียน', 'Complaints'), T('ลูกค้า', 'Customers'), 8, [7, 8, 9, 10], T('เรื่อง', 'cases'), 15, lw, T('ผู้ดูแล ข', 'Owner B'), T('บวก', 'Sum')], [T('อบรมครบ', 'Training done'), T('คน', 'People'), 95, [80, 88, 93, 96], '%', 20, hi, T('ผู้ดูแล ค', 'Owner C'), T('ล่าสุด', 'Latest')]].forEach(function (q) { q[3].forEach(function (v, i) { O.push([q[0], q[1], new Date(now.getFullYear(), now.getMonth() - 4 + i, 1), q[2], v, q[4], q[5], q[6], T('รายเดือน', 'Monthly'), q[7], q[8]]); }); });
    return O;
  }
  w.ReportKpi = { sample: sample, secs: secs, bar: bar, change: change, act: act, sync: sync, client: client, sum: sum, when: when, sig: function () { return [S(), kp().z, kp().p, list().map(function (q) { return [q.k, q.r]; })]; } };
})(window);
