/* report-dashboard.hr.js — แบบรายงานบุคคลใน "นำเสนอรายงาน" (window.ReportHr): ภาพรวม · กำลังคน (เข้าและออก/ตำแหน่งว่าง) · วันลา · อบรม · ครบกำหนด
   ตัวเลขมาจาก report-dashboard.model.js (hr*) · ชนิดแถวดูจากคอลัมน์ "ประเภทรายการ" (ไม่มีคอลัมน์ = ทุกแถวเป็นพนักงาน)
   ข้อมูลส่วนบุคคล: ฉบับลูกค้าไม่มีชื่อพนักงานจนกว่าจะติ๊ก และไม่มีเหตุผลลาออกหรือวันลารายคน · เงินเดือนไม่นำมาแสดงในกล่องใด (เห็นเฉพาะในรายละเอียดของคนนั้นถ้าไฟล์มี)
   สถานะหน้าจอใน state.rv: push = เตือนเข้าเครื่อง · hw = ผลที่กดในเว็บ (ใบลา/ครบกำหนด) · hd = วันหยุดบริษัท (rv.hr เป็นของแบบกฎหมาย ห้ามใช้) */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, W = w.ReportLaw, L = K.L, esc = K.esc, num = K.num, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, item = W.item, sub = W.sub, YEAR = 365.25 * M.DAY;
  K.TERM.turn = ['คนที่ลาออกใน 12 เดือน เทียบกับจำนวนพนักงานเฉลี่ยในช่วงเดียวกัน', 'People who left in 12 months against the average headcount'];
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function xt(k) { return K.memo().xt.filter(function (x) { return x.kd === k; }); }
  function empty() { return K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')); }
  function here() { return all().filter(function (x) { return M.hrIn(x, now()); }); }
  function ppl(n) { return num(n) + L(' คน', n === 1 ? ' person' : ' people'); }
  function dept(x) { return esc(x.dept); }
  function bars(g) { return K.plain(g.map(function (q) { return { k: q.k, v: q.r.length }; })); }

  function dues() { return M.hrDue(all(), K.memo().xt, now()); }
  function left(q) { return M.gapDays(q.d, now()); }
  function dueName(q) { return { prob: L('ครบทดลองงาน', 'Probation ends'), cend: L('หมดสัญญา', 'Contract ends'), exp: esc(q.x.item) || L('เอกสารหมดอายุ', 'Document expires') }[q.k]; }
  function dueP(q) { var n = left(q); return n < 0 ? pill('err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')) : pill(n <= 30 ? 'warn' : '', n ? L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days') : L('วันนี้', 'Today')); }
  function dli(q) { return item(q.x, esc(q.x.t), sub([dueName(q), dept(q.x)]), dueP(q)); }
  function leaves() { return xt('lv').filter(function (x) { return x.d && !x.no; }).sort(function (a, b) { return a.d - b.d; }); }
  function took() { var r = K.rng(); return leaves().filter(function (x) { return !x.wait && x.d <= now() && (!r || M.inRange(x, r)); }); }
  function away(d) { return leaves().filter(function (x) { return !x.wait && x.d <= d && M.dayEnd(x.to) >= d; }); }
  function jobs() { return xt('job').filter(function (x) { return x.open; }).sort(function (a, b) { return (a.d || Infinity) - (b.d || Infinity); }); }
  function jobP(x) { return x.due ? W.left({ d: x.due }) : x.d ? pill('', L('เปิดมา ' + num(Math.max(0, M.gapDays(now(), x.d))) + ' วัน', num(Math.max(0, M.gapDays(now(), x.d))) + ' days open')) : ''; }
  function gaps() { return M.hrGap(all(), K.memo().xt, now()); }
  function gapP(q) { return q.z < 0 ? pill('warn', L('ขาด ', 'Short ') + num(-q.z)) : q.z ? pill('', L('เกิน ', 'Over ') + num(q.z)) : pill('ok', L('ครบ', 'Full')); }
  function turn(back) { return M.hrTurn(all(), now(), back); }
  /* แถวอบรมรายหลักสูตรถ้ามี ไม่มีใช้คอลัมน์สถานะการอบรมของพนักงาน */
  function trains() { var a = xt('tr').filter(function (x) { return x.ok != null && !(x.of && !M.hrIn(x.of, now())); }); return a.length ? a : here().filter(function (x) { return x.train; }).map(function (x) { return { x: x, ok: M.trained(x.train), dept: x.dept }; }); }
  function pct(a) { return 100 * a.filter(function (x) { return x.ok; }).length / a.length; }
  function trainBy() { return K.per1(trains(), function (x) { return x.dept; }).map(function (q) { return { k: q.k, v: pct(q.r), n: q.r.length }; }).sort(function (a, b) { return a.v - b.v; }); }
  /* ── เป้า ── เก็บที่เดียวกับ "ตั้งเกณฑ์" ของฉบับผู้บริหาร (rv.client.tg) */
  function goal(k) { var g = ((rv().client || {}).tg || {})[k]; return g == null ? null : g; }
  function goalS(k, v) { var g = goal(k), lo = k === 'turn'; return g == null ? null : [(lo ? L('เป้าไม่เกิน ', 'Target at most ') : L('เป้า ', 'Target ')) + num(g, 1) + '%', (lo ? v <= g : v >= g) ? 'good' : 'bad']; }
  function goals() {
    var F = w.ReportClient.form(K.app()), f = function (id, l) { var g = F.tg[id]; return F.fld('g-' + id, l, g == null ? '' : g, 'number', 'min="0" max="100" step="any" inputmode="decimal"'); };
    F.dlg(L('ตั้งเป้า', 'Set targets'), f('turn', L('อัตราลาออก 12 เดือน ไม่เกิน (%)', '12-month turnover, at most (%)')) + f('train', L('อบรมครบ ไม่น้อยกว่า (%)', 'Training done, at least (%)')), function (d) {
      var v = ['turn', 'train'].map(function (k) { return F.val(d, 'g-' + k); }); if (v.some(function (q) { return q !== '' && !(+q >= 0 && +q <= 100); })) return L('ใส่ตัวเลข 0 ถึง 100', 'Enter a number from 0 to 100');
      ['turn', 'train'].forEach(function (k, i) { if (v[i] === '') delete F.tg[k]; else F.tg[k] = +v[i]; });
    });
  }
  function goalB() { return '<button type="button" class="btn ghost sm" data-a="goal">' + L('ตั้งเป้า', 'Set targets') + '</button>'; }
  /* ── สิทธิวันลา ── rv.le = {ประเภท: วันต่อปีปฏิทิน} ใช้กับทุกคน · คงเหลือ = สิทธิ − ที่อนุมัติแล้วในปีของใบนั้น (นับตามวันที่เริ่มลา)
     shortcut: สิทธิเท่ากันทุกคน ไม่ยกยอดข้ามปี · ต้องต่างกันรายคนเมื่อไรค่อยเพิ่มสิทธิรายคน */
  function ent() { return rv().le || {}; }
  function yr(d) { return M.yrOf(d, K.m().y0); }
  function used(x, t, y, not) { return M.sum(x.subs.filter(function (q) { return q !== not && q.kd === 'lv' && q.d && !q.no && !q.wait && q.ltype === t && yr(q.d) === y; }), function (q) { return q.days; }); }
  function over(x) { var n = ent()[x.ltype]; return x.wait && x.of && x.d && n != null ? used(x.of, x.ltype, yr(x.d), x) + x.days - n : 0; }
  function lefts(x) { var y = yr(now()), E = ent(); return Object.keys(E).map(function (t) { var u = used(x, t, y); return { t: t, n: E[t], u: u, z: E[t] - u }; }); }
  function entitle() {
    var E = ent(), T = K.uniq(K.m().xt.map(function (x) { return x.kd === 'lv' && x.ltype; }).filter(Boolean).concat(Object.keys(E))), F = w.ReportClient.form(K.app()); if (!T.length) T = [L('ลาป่วย', 'Sick leave'), L('ลากิจ', 'Personal leave'), L('ลาพักร้อน', 'Annual leave')];
    F.dlg(L('สิทธิวันลาต่อปี', 'Leave allowance per year'), T.map(function (t, i) { return F.fld('e' + i, esc(t) + L(' (วัน)', ' (days)'), E[t] == null ? '' : E[t], 'number', 'min="0" max="366" step="0.5" inputmode="decimal"'); }).join(''), function (d) {
      var o = {}, bad = false; T.forEach(function (t, i) { var v = F.val(d, 'e' + i); if (v === '') return; if (!(+v >= 0 && +v <= 366)) bad = true; o[t] = +v; }); if (bad) return L('ใส่จำนวนวัน 0 ถึง 366', 'Enter 0 to 366 days'); rv().le = o;
    });
  }
  function lefT(P) {
    var T = Object.keys(ent()); if (!T.length || !P.length) return null;
    return '<div class="rv-x rv-calx" tabindex="0" role="region" aria-label="' + L('วันลาคงเหลือ', 'Leave left') + '"><table class="rv-cal rv-sk" style="min-width:' + (130 + T.length * 84) + 'px"><thead><tr><th></th>' + T.map(function (t) { return '<th>' + esc(t) + '</th>'; }).join('') + '</tr></thead><tbody>' + P.map(function (x) { return '<tr><th scope="row"><button type="button" class="tile" data-row="' + x.i + '">' + esc(x.t) + '</button></th>' + lefts(x).map(function (q) { return '<td><span class="' + (q.z < 0 ? 'er' : q.z ? 'z' : 'wa') + '" title="' + L('ใช้ ' + num(q.u, 1) + ' จาก ' + num(q.n, 1) + ' วัน', num(q.u, 1) + ' of ' + num(q.n, 1) + ' days used') + '">' + num(q.z, 1) + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  /* ── รับคนใหม่และคนออก ── rv.hc = {in|out: [รายการ], dn: {'ck|รหัส|in': {รายการ: วันที่ติ๊ก}}} อยู่นอกตารางจึงไม่หายตอนอัปเดตด้วยไฟล์ใหม่ */
  function steps(io) { return (rv().hc || {})[io] || (io === 'in' ? [L('เซ็นสัญญาจ้าง', 'Sign contract'), L('รับเอกสารส่วนตัว', 'Collect documents'), L('ส่งมอบอุปกรณ์', 'Hand over equipment'), L('เปิดสิทธิ์เข้าระบบ', 'Set up accounts'), L('แจ้งเข้าประกันสังคม', 'Register social security'), L('ปฐมนิเทศ', 'Orientation')] : [L('ส่งมอบงาน', 'Hand over work'), L('คืนอุปกรณ์', 'Return equipment'), L('ปิดสิทธิ์เข้าระบบ', 'Close accounts'), L('แจ้งออกประกันสังคม', 'Deregister social security'), L('จ่ายเงินงวดสุดท้าย', 'Final pay')]); }
  function ckKey(x, io) { return M.hrKey(x, 'ck') + '|' + io; }
  function ticks(x, io) { return ((rv().hc || {}).dn || {})[ckKey(x, io)] || {}; }
  function io(x) { var n = now(), nr = function (d) { return d && d >= M.plus(n, -60); }, r = x.gone || x.end ? 'out' : 'in', d = r === 'out' ? x.end : x.start; return x.kd === 'emp' && (nr(d) || Object.keys(ticks(x, r)).length) ? r : ''; }
  function moves() { return all().map(function (x) { var r = io(x), s = r && steps(r), t = r && ticks(x, r), n = r && s.filter(function (q) { return t[q]; }).length; return r && n < s.length ? { x: x, r: r, n: n, of: s.length, d: r === 'in' ? x.start : x.end } : null; }).filter(Boolean).sort(function (a, b) { return (a.d || 0) - (b.d || 0); }); }
  function moveB() { var a = moves(); return a.length ? scr(a.map(function (q) { return item(q.x, esc(q.x.t), sub([q.r === 'in' ? L('เข้าใหม่', 'Joining') : L('ออก', 'Leaving'), q.d ? day(q.d) : '']), pill(q.d <= now() ? 'warn' : '', L('ทำแล้ว ' + num(q.n) + ' จาก ' + num(q.of), num(q.n) + ' of ' + num(q.of) + ' done'))); }), 6) : null; }
  function checks(x) { var r = io(x); return r ? W.sec(r === 'in' ? L('รับคนใหม่', 'Joining') : L('คนออก', 'Leaving'), '<div class="stack rv-ck">' + steps(r).map(function (s) { var t = ticks(x, r)[s]; return '<label class="check"><input type="checkbox" data-ck="' + esc(s) + '"' + (t ? ' checked' : '') + '> <span>' + esc(s) + '</span>' + (t ? '<small class="rv-n">' + day(M.date(t)) + '</small>' : '') + '</label>'; }).join('') + '</div>') : ''; }
  function editSteps() {
    var F = w.ReportClient.form(K.app()), ln = function (d, k) { return K.uniq(F.val(d, k).split('\n').map(function (q) { return q.trim(); }).filter(Boolean)); };
    F.dlg(L('รายการงาน (บรรทัดละเรื่อง)', 'Checklist (one per line)'), F.fld('si', L('รับคนใหม่', 'Joining'), steps('in').join('\n'), 'area') + F.fld('so', L('คนออก', 'Leaving'), steps('out').join('\n'), 'area'), function (d) { var h = rv().hc = rv().hc || {}; ['in', 'out'].forEach(function (k) { var a = ln(d, k === 'in' ? 'si' : 'so'); if (a.length) h[k] = a; else delete h[k]; }); });
  }
  function days(a) { return M.sum(a, function (x) { return x.days; }); }
  function byDays(a, f) { return K.per1(a, f).map(function (q) { return { k: q.k, v: days(q.r) }; }).filter(function (q) { return q.v; }).sort(function (p, q) { return q.v - p.v; }); }
  function leaveTypes() { return byDays(took(), function (x) { return x.ltype; }); }

  function secs() {
    var m = K.m(), emp = m.rows[0].kd === 'emp', S = emp ? [['ov', L('ภาพรวม', 'Overview')]] : [], k = function (q) { return m.xt.some(function (x) { return x.kd === q; }); };
    if (emp && m.rows.some(function (x) { return x.end || io(x); })) S.push(['hmv', L('เข้าและออก', 'Joiners and leavers'), 'staff']);
    if (k('job') || k('plan')) S.push(['hjb', L('ตำแหน่งว่าง', 'Open positions'), 'staff']);
    if (k('lv') || m.rows.some(function (x) { return x.bal != null; })) S.push(['hlv', L('วันลา', 'Leave')]);
    if (m.rows.some(function (x) { return x.train; }) || m.xt.some(function (x) { return x.kd === 'tr' && x.ok != null; })) S.push(['htr', L('อบรม', 'Training')]);
    if (M.hrDue(m.rows, m.xt, m.now).length) S.push(['hdl', L('ครบกำหนด', 'Due dates')]);
    return S.length > 1 || !emp ? S : [];
  }

  /* ── ภาพรวม ── เรื่องที่ต้องตัดสินใจ: ครบกำหนดใน 30 วัน + ใบลาที่รออนุมัติ + ตำแหน่งที่เลยวันที่ต้องการ */
  K.CARD.hrtodo = function () {
    var a = dues().filter(function (q) { return left(q) <= 30; }).map(function (q) { return [q.d, dli(q)]; }).concat(leaves().filter(function (x) { return x.wait; }).map(function (x) { return [x.d, lli(x)]; }), jobs().filter(function (x) { return x.due && left({ d: x.due }) < 0; }).map(function (x) { return [x.due, item(x, L('หา', 'Hire ') + esc(x.t), dept(x), jobP(x))]; }));
    if (!a.length && !dues().length && !leaves().length && !xt('job').length) return null;
    return [8, L('ต้องทำก่อน', 'Do first') + tag(a.length), scr(a.sort(function (p, q) { return p[0] - q[0]; }).map(function (q) { return q[1]; }), 6) || K.none(L('ไม่มีเรื่องที่ต้องตัดสินใจใน 30 วันนี้', 'Nothing to decide in the next 30 days'))];
  };

  /* ── เข้าและออก ── */
  K.SEC.hmv = function () {
    var a = all(), n = now(), t = turn(), p = turn(1), out = a.filter(function (x) { return x.end && x.end <= n; }).sort(function (x, y) { return y.end - x.end; }), soon = a.filter(function (x) { return x.start > n || x.end > n; }).sort(function (x, y) { return (x.start > n ? x.start : x.end) - (y.start > n ? y.start : y.end); }), h = here().filter(function (x) { return x.start; }), age = function (x) { return (n - x.start) / YEAR; };
    var r = K.rng(), ot = out.filter(function (x) { return !r || M.inRange(x, r, 'end'); }), why = K.per1(ot, function (x) { return x.why; }), dt = K.per1(a, function (x) { return x.dept; }).map(function (q) { var z = M.hrTurn(q.r, n); return z && z.n ? { k: q.k, v: z.r, sub: L('ออก ', 'Left ') + ppl(z.n) } : null; }).filter(Boolean).sort(function (x, y) { return y.v - x.v; });
    var B = [[0, 1, L('ไม่ถึง 1 ปี', 'Under 1 year')], [1, 3, L('1–3 ปี', '1–3 years')], [3, 5, L('3–5 ปี', '3–5 years')], [5, 1e9, L('5 ปีขึ้นไป', '5 years or more')]].map(function (b) { return { k: b[2], v: h.filter(function (x) { return age(x) >= b[0] && age(x) < b[1]; }).length }; }), d = t && p && p.n ? t.r - p.r : null, g = t && goalS('turn', t.r), mv = moveB();
    return K.strip([t && [L('อัตราลาออก 12 เดือน', '12-month turnover'), num(t.r, 1), '%', g ? g[0] : d == null ? ppl(t.n) : Math.abs(d) < .05 ? L('เท่ากับ 12 เดือนก่อน', 'Same as the 12 months before') : L('12 เดือนก่อน ', '12 months before: ') + num(p.r, 1) + '%', g ? g[1] : d > .05 ? 'bad' : d < -.05 ? 'good' : '', K.tip('turn')], t && [L('ออกภายในปีแรก', 'Left within a year'), num(t.early), L('คน', 'people'), L('จาก ', 'of ') + num(t.n)], h.length && [L('อายุงานเฉลี่ย', 'Average service'), num(M.sum(h, age) / h.length, 1), L('ปี', 'years')], soon.length && [L('กำลังจะเข้าหรือออก', 'Joining or leaving soon'), num(soon.length), L('คน', 'people')]]) +
      K.grid([mv && [12, L('รับคนใหม่และคนออก', 'Joiner and leaver checklist') + tag(moves().length) + '<button type="button" class="btn ghost sm" data-a="steps">' + L('แก้รายการ', 'Edit list') + '</button>', mv], out.length && [why.length ? 7 : 12, L('ลาออกล่าสุด', 'Latest leavers') + tag(ot.length) + (t ? goalB() : ''), scr(ot.map(function (x) { return item(x, esc(x.t), sub([dept(x), x.start ? L('อยู่ ' + num((x.end - x.start) / YEAR, 1) + ' ปี', num((x.end - x.start) / YEAR, 1) + ' years') : '']), pill('', day(x.end))); }), 7) || empty()],
        why.length && [5, L('เหตุผลที่ลาออก', 'Why they left'), bars(why)],
        soon.length && [12, L('กำลังจะเข้าหรือออก', 'Joining or leaving soon'), scr(soon.map(function (x) { var j = x.start > n; return item(x, esc(x.t), sub([j ? L('เข้าใหม่', 'Joining') : L('ออก', 'Leaving'), dept(x)]), pill('', day(j ? x.start : x.end))); }))],
        dt.length && [6, L('อัตราลาออกแต่ละแผนก (%)', 'Turnover by department (%)'), K.plain(dt, function (v) { return num(v, 1); }), '', '', 1], h.length && [6, L('อายุงาน', 'Length of service'), K.plain(B), '', '', 1]]);
  };

  /* ── ตำแหน่งว่าง ── */
  K.SEC.hjb = function () {
    var j = jobs(), g = gaps(), sh = M.sum(g, function (q) { return Math.max(0, -q.z); }), o = j.filter(function (x) { return x.d; }), nc = j.filter(function (x) { return x.cand === 0; }).length, J = K.m().xt.some(function (x) { return x.kd === 'job'; });
    return K.strip([J && [L('ตำแหน่งที่เปิดรับ', 'Open positions'), num(j.length), L('ตำแหน่ง', 'positions')], g.length && [L('ขาดจากอัตรา', 'Below approved'), num(sh), L('คน', 'people'), '', sh ? 'bad' : ''], o.length && [L('เปิดนานที่สุด', 'Longest open'), num(M.gapDays(now(), o[0].d)), L('วัน', 'days')], j.some(function (x) { return x.cand != null; }) && [L('ยังไม่มีผู้สมัคร', 'No candidates yet'), num(nc), L('ตำแหน่ง', 'positions'), '', nc ? 'bad' : '']]) +
      K.grid([J && [g.length ? 7 : 12, L('ที่เปิดรับอยู่', 'Hiring now') + tag(j.length), scr(j.map(function (x) { return item(x, esc(x.t), sub([dept(x), x.cand != null ? L('ผู้สมัคร ' + num(x.cand) + ' คน', num(x.cand) + ' candidates') : '']), jobP(x)); }), 7) || K.none(L('ไม่มีตำแหน่งว่าง', 'No open positions'))],
        g.length && [J ? 5 : 12, L('คนจริงเทียบอัตราที่อนุมัติ', 'Actual against approved'), '<div class="rv-bars">' + scr(g.map(function (q) { return K.row(q.k, num(q.v) + ' / ' + num(q.n), q.n ? 100 * q.v / q.n : 100, { cls: q.z < 0 ? 'bad' : '', sub: q.z < 0 ? L('ขาด ', 'Short ') + ppl(-q.z) : q.z ? L('เกิน ', 'Over ') + ppl(q.z) : '' }); }), 7) + '</div>']]);
  };

  /* ── วันลา ── */
  function span(x) { return day(x.d) + (x.to && +M.dayStart(x.to) !== +M.dayStart(x.d) ? ' – ' + day(x.to) : ''); }
  /* แผนกเดียวกันที่ลาทับช่วงเดียวกัน (ไม่นับใบของคนเดียวกัน) */
  function clash(x) { return x.d && x.wait ? leaves().filter(function (q) { return q !== x && q.of !== x.of && q.dept && q.dept === x.dept && q.d <= M.dayEnd(x.to) && M.dayEnd(q.to) >= x.d; }) : []; }
  function lli(x) {
    if (!x.wait) return lli1(x); var c = clash(x).length, o = over(x);
    return '<div class="rv-la">' + item(x, esc(x.t), sub([esc(x.ltype), span(x), c ? '<span class="bad">' + L('ลาชนกัน ' + num(c) + ' คน', num(c) + ' also away') + '</span>' : '', o > 0 ? '<span class="bad">' + L('เกินสิทธิ ' + num(o, 1) + ' วัน', num(o, 1) + ' days over') + '</span>' : '']), '') + '<button type="button" class="btn sm" data-a="lvok" data-val="' + x.i + '" aria-label="' + L('อนุมัติใบลาของ ', 'Approve leave for ') + esc(x.t) + '">' + L('อนุมัติ', 'Approve') + '</button></div>';
  }
  function lli1(x) { return item(x, esc(x.t), sub([esc(x.ltype), span(x)]), x.no ? pill('err', L('ไม่อนุมัติ', 'Declined')) : x.d <= now() && M.dayEnd(x.to) >= now() ? pill('info', L('ลาอยู่', 'Away')) : pill('', L(num(x.days, 1) + ' วัน', num(x.days, 1) + ' days'))); }
  K.SEC.hlv = function () {
    var a = took(), n = now(), aw = away(n), wt = leaves().filter(function (x) { return x.wait; }), nx = leaves().filter(function (x) { return !x.wait && M.dayEnd(x.to) >= n && x.d <= M.plus(n, 30); }), up = wt.concat(nx), dn = xt('lv').filter(function (x) { return x.web; }).sort(function (p, q) { return q.d - p.d; }), bl = here().filter(function (x) { return x.bal != null && !Object.keys(ent()).length; }).sort(function (p, q) { return q.bal - p.bal; }), V = K.m().xt.some(function (x) { return x.kd === 'lv'; }), who = byDays(a, function (x) { return x.t; }), pc = K.uniq(a.map(function (x) { return x.t; })).length;
    return K.strip([V && [L('ลาวันนี้', 'Away today'), num(K.uniq(aw.map(function (x) { return x.t; })).length), L('คน', 'people')], V && [L('รออนุมัติ', 'To approve'), num(wt.length), L('ใบ', 'requests'), '', wt.length ? 'bad' : ''], V && [L('ลาไปแล้ว', 'Taken'), num(days(a), 1), L('วัน', 'days'), ppl(pc)], bl.length && [L('วันลาคงเหลือรวม', 'Leave left'), num(M.sum(bl, function (x) { return x.bal; }), 1), L('วัน', 'days')]]) +
      K.grid([V && [7, L('รออนุมัติและลาใน 30 วัน', 'To approve and next 30 days') + tag(up.length) + '<button type="button" class="btn ghost sm" data-a="hd">' + K.ic('calendar') + L('วันหยุดบริษัท', 'Holidays') + '</button>', scr(up.map(lli), 7) || K.none(L('ไม่มีใครลาใน 30 วันนี้', 'No leave in the next 30 days'))],
        V && [5, L('ปฏิทินวันลา', 'Leave calendar'), month()],
        a.length && [6, L('วันลาตามประเภท', 'Leave days by type'), K.plain(leaveTypes(), function (v) { return num(v, 1); }), '', '', 1],
        V && [a.length ? 6 : 12, L('วันลาคงเหลือตามสิทธิ', 'Leave left by type') + (K.m().y0 ? ' ' + K.yearT(yr(n)) : '') + '<button type="button" class="btn ghost sm" data-a="ent">' + L('ตั้งสิทธิ', 'Set allowance') + '</button>', lefT(here()) || K.none(L('ยังไม่ได้ตั้งสิทธิวันลา', 'No allowance set')), '', '', 1],
        dn.length && [12, L('ใบลาที่ตัดสินในเว็บ', 'Decided here') + tag(dn.length), scr(dn.map(lli)), '', '', 1],
        who.length && [6, L('วันลาของแต่ละคน', 'Leave days each'), K.plain(who, function (v) { return num(v, 1); }), '', '', 1],
        bl.length && [V ? 6 : 12, L('วันลาคงเหลือ', 'Leave left each'), K.plain(bl.map(function (x) { return { k: x.t, v: x.bal }; }), function (v) { return num(v, 1); }), '', '', V ? 1 : 0]]);
  };

  /* ── ปฏิทินวันลา ── เข้มตามจำนวนคนที่ลาวันนั้น (รวมใบที่รออนุมัติ) แตะวันเพื่อดูชื่อ · เดือนและวันที่เลือกอยู่แค่ในหน้านี้ ไม่บันทึก */
  var cal = 0, pick = '';
  function month() {
    var n = now(), a = new Date(n.getFullYear(), n.getMonth() + cal, 1), off = M.hrOff(rv().hd, K.hols.fix, K.hols.lunar), D = [], q = a, lv = leaves(), mx = 1;
    for (; q.getMonth() === a.getMonth(); q = M.plus(q, 1)) { var o = off(q), r = o ? [] : lv.filter(function (x) { return x.d <= M.dayEnd(q) && M.dayEnd(x.to) >= q; }), p = K.uniq(r.map(function (x) { return x.t; })).length; D.push({ d: q, o: o, r: r, n: p }); mx = Math.max(mx, p); }
    var sel = D.filter(function (z) { return K.iso(z.d) === (pick || K.iso(n)); })[0], nav = function (v, i, t) { return '<button type="button" class="btn ghost icon sm" data-a="cal" data-val="' + v + '" aria-label="' + t + '">' + K.ic(i) + '</button>'; };
    return '<div class="rv-pmh"><div class="rv-pmn">' + nav(-1, 'chevron-left', L('เดือนก่อน', 'Previous month')) + '<b>' + a.toLocaleDateString(K.loc(), { month: 'long', year: 'numeric' }) + '</b>' + nav(1, 'chevron-right', L('เดือนถัดไป', 'Next month')) + '</div></div><div class="rv-mo">' +
      [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<span>' + new Date(2026, 1, 1 + i).toLocaleDateString(K.loc(), { weekday: 'narrow' }) + '</span>'; }).join('') +
      D.map(function (z, i) { return '<button type="button" data-a="day" data-val="' + K.iso(z.d) + '" class="tile' + (z.o ? ' off' : '') + (K.iso(z.d) === K.iso(n) ? ' nw' : '') + '" aria-pressed="' + (z === sel) + '" aria-label="' + day(z.d) + (z.o ? L(' วันหยุด', ', day off') : z.n ? ' ' + L('ลา ', 'away: ') + ppl(z.n) : '') + '" style="' + (i ? '' : 'grid-column:' + (z.d.getDay() + 1) + ';') + '--p:' + Math.round(z.n ? 14 + 46 * z.n / mx : 0) + '%"><i>' + z.d.getDate() + '</i>' + (z.n ? '<b>' + num(z.n) + '</b>' : '') + '</button>'; }).join('') + '</div>' +
      (sel ? W.sec(day(sel.d), sel.r.length ? scr(sel.r.map(function (x) { return x.wait ? lli(x) : item(x, esc(x.t), sub([esc(x.ltype), span(x)]), ''); }), 5) : '<p class="rv-n">' + (sel.o ? L('วันหยุด', 'Day off') : L('ไม่มีคนลา', 'Nobody away')) + '</p>') : '');
  }
  /* ── เพิ่มใบลา ── เป็นแถวใหม่ในตาราง (app.addRecord) จึงไม่หายตอนอัปเดตด้วยไฟล์ใหม่ */
  function addLeave() {
    var R = K.m().roles, F = w.ReportClient.form(K.app()), f = F.fld, A = K.m().rows.filter(function (x) { return x.kd === 'emp' && (!x.gone || x.end > now()); }).sort(function (a, b) { return a.t.localeCompare(b.t, 'th', { numeric: true }); }), T = K.uniq(K.m().xt.map(function (x) { return x.kd === 'lv' && x.ltype; }).filter(Boolean).concat(L('ลาป่วย', 'Sick leave'), L('ลากิจ', 'Personal leave'), L('ลาพักร้อน', 'Annual leave')));
    F.dlg(L('เพิ่มใบลา', 'Add leave'), '<div class="field"><label for="rc-em">' + L('พนักงาน', 'Employee') + '</label><select class="select" id="rc-em"><option value="">' + L('เลือก', 'Choose') + '</option>' + A.map(function (x) { return '<option value="' + x.i + '">' + sub([esc(x.t), dept(x)]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="rc-ty">' + L('ประเภทการลา', 'Leave type') + '</label><select class="select" id="rc-ty">' + T.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('') + '</select></div><div class="frow">' + f('a', L('วันที่เริ่มลา', 'First day'), K.iso(now()), 'date') + f('b', L('วันสุดท้ายที่ลา', 'Last day'), K.iso(now()), 'date') + '</div>' +
      '<label class="check"><input type="checkbox" id="rc-hf"> ' + L('ลาครึ่งวัน', 'Half day') + '</label><label class="check"><input type="checkbox" id="rc-ok"> ' + L('อนุมัติแล้ว', 'Already approved') + '</label>',
    function (d) {
      var x = A.filter(function (q) { return String(q.i) === F.val(d, 'em'); })[0], ty = F.val(d, 'ty'), a = M.date(F.val(d, 'a')), b = M.date(F.val(d, 'b')), hf = d.querySelector('#rc-hf').checked, c = [];
      if (!x) return L('เลือกพนักงาน', 'Choose an employee'); if (!a || !b) return L('ใส่วันที่ลา', 'Enter the dates'); if (b < a) return L('วันสุดท้ายต้องไม่ก่อนวันที่เริ่มลา', 'The last day cannot be before the first'); if (hf && +a !== +b) return L('ลาครึ่งวันต้องเป็นวันเดียวกัน', 'A half day must start and end on the same day');
      var old = K.m().xt.concat(x.subs).filter(function (q) { return q.kd === 'lv' && q.of === x && q.d && (q.no ? q.ltype === ty && K.iso(q.d) === K.iso(a) : q.d <= M.dayEnd(b) && M.dayEnd(q.to) >= a && !(hf && q.days < 1 && q.ltype !== ty)); })[0]; if (old) return L('มีใบลาช่วงนี้อยู่แล้ว ', 'Already has leave: ') + sub([old.ltype, span(old), old.no ? L('ไม่อนุมัติ', 'declined') : '']);
      if (!hf && !M.hrDays({ d: a, to: b }, M.hrOff(rv().hd, K.hols.fix, K.hols.lunar))) return L('ช่วงนี้เป็นวันหยุดทั้งหมด', 'These are all days off');
      var add = function (r, l, v, type, id) { if (v !== '' && v != null) c.push({ key: R[r] && R[r].key, label: l, type: type, value: v, id: id }); };
      add('kind', L('ประเภทรายการ', 'Row Type'), L('ใบลา', 'Leave'), 'text', 1); if (!x.nid) add('id', L('รหัสพนักงาน', 'Employee ID'), x.id, 'text', 1); add('t', L('ชื่อพนักงาน', 'Employee Name'), x.nm, 'text', x.nid ? 1 : 0); add('dept', L('แผนก', 'Department'), x.dept);
      add('ltype', L('ประเภทการลา', 'Leave Type'), ty, 'text', 1); add('lvs', L('วันที่เริ่มลา', 'Leave Start'), a, 'date', 1); add('lve', L('วันที่สิ้นสุดลา', 'Leave End'), b, 'date'); if (hf) add('days', L('จำนวนวันลา', 'Leave Days'), .5, 'number');
      add('status', L('สถานะ', 'Status'), d.querySelector('#rc-ok').checked ? L('อนุมัติแล้ว', 'Approved') : L('รออนุมัติ', 'Pending')); K.app().addRecord(c, Date.now().toString(36));
      pick = K.iso(a); cal = (a.getFullYear() - now().getFullYear()) * 12 + a.getMonth() - now().getMonth(); w.tanotToast(L('เพิ่มใบลาแล้ว', 'Leave added'), 'ok');
    }, function (d) { d.querySelector('#rc-a').onchange = function () { var b = d.querySelector('#rc-b'); if (b.value < this.value) b.value = this.value; }; });
  }

  /* ── ทักษะและใบรับรอง ── คน × หลักสูตร/ใบอนุญาต หลายแถวของเรื่องเดียวกันใช้ใบที่ยังใช้ได้นานที่สุด */
  function skills() {
    var n = now(), P = here().map(function (x) { return { x: x, s: x.subs.filter(function (q) { return (q.kd === 'tr' && q.ok != null || q.kd === 'doc') && q.item && !q.drop; }) }; }).filter(function (p) { return p.s.length; }), C = K.per1([].concat.apply([], P.map(function (p) { return p.s; })), function (q) { return q.item; }).map(function (q) { return q.k; });
    if (!C.length) return null;
    var st = function (q) { var e = q.exp ? M.gapDays(q.exp, n) : 1e6; return q.ok === false ? [-1e7, 'er', 'x', L('ยังไม่ผ่าน', 'Not done')] : e < 0 ? [e, 'er', 'clock', L('หมดอายุ ', 'Expired ') + day(q.exp)] : [e, e <= 30 ? 'wa' : 'ok', 'check', q.exp ? L('ถึง ', 'Until ') + day(q.exp) : L('ผ่าน', 'Done')]; };
    return K.key([['sq ok', L('ใช้ได้', 'Valid')], ['sq wa', L('หมดใน 30 วัน', 'Expires in 30 days')], ['sq er', L('หมดอายุหรือยังไม่ผ่าน', 'Expired or not done')]]) + '<div class="rv-x rv-calx" tabindex="0" role="region" aria-label="' + L('ทักษะและใบรับรอง', 'Skills and certificates') + '"><table class="rv-cal rv-sk" style="min-width:' + (130 + C.length * 96) + 'px"><thead><tr><th></th>' + C.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      P.map(function (p) { return '<tr><th scope="row"><button type="button" class="tile" data-row="' + p.x.i + '">' + esc(p.x.t) + '</button></th>' + C.map(function (c) { var b = p.s.filter(function (q) { return q.item === c; }).map(st).sort(function (u, v) { return v[0] - u[0]; })[0]; return b ? '<td><span class="' + b[1] + '" role="img" aria-label="' + b[3] + '" title="' + b[3] + '">' + K.ic(b[2]) + '</span></td>' : '<td><span class="z"></span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ── อบรม ── */
  K.SEC.htr = function () {
    var a = trains(), no = a.filter(function (x) { return !x.ok; }), rows = xt('tr').some(function (x) { return x.ok != null; }), d = trainBy(), c = rows ? K.per1(a, function (x) { return x.item; }).map(function (q) { return { k: q.k, v: pct(q.r), sub: num(q.r.filter(function (x) { return x.ok; }).length) + L(' จาก ', ' of ') + num(q.r.length) }; }).sort(function (p, q) { return p.v - q.v; }) : [], f = function (v) { return num(v) + '%'; }, P = function (l) { return '<div class="rv-bars">' + scr(l.map(function (q) { return K.row(q.k, f(q.v), q.v, { sub: q.sub }); }), 7) + '</div>'; };
    if (!a.length) return '<div class="card">' + empty() + '</div>'; var gl = goalS('train', pct(a));
    return K.strip([[L('อบรมครบ', 'Training done'), num(pct(a)), '%', gl ? gl[0] : num(a.length - no.length) + L(' จาก ', ' of ') + num(a.length), gl ? gl[1] : ''], [L('ยังไม่ครบ', 'Not done'), num(no.length), rows ? L('รายการ', 'items') : L('คน', 'people'), '', no.length ? 'bad' : ''], c.length && [L('หลักสูตร', 'Courses'), num(c.length), '']]) +
      K.grid([[7, L('ยังไม่ครบ', 'Not done') + tag(no.length) + goalB(), scr(no.map(function (q) { var x = q.x || q; return item(x, esc(x.t), sub([esc(x.item), dept(x)]), pill('warn', esc(x.train || x.st))); }), 8) || K.none(L('อบรมครบทุกคน', 'Everyone is up to date'))],
        c.length && [5, L('แต่ละหลักสูตร', 'By course'), P(c)], [12, L('ทักษะและใบรับรอง', 'Skills and certificates'), skills()], d.length > 1 && [c.length ? 12 : 5, L('แต่ละแผนก', 'By department'), P(d), '', '', c.length ? 1 : 0]]);
  };

  /* ── ครบกำหนด ── */
  K.SEC.hdl = function () {
    var a = dues(), n = function (lo, hi) { return a.filter(function (q) { return left(q) >= lo && left(q) <= hi; }).length; }, l = n(-1e9, -1), g = K.per1(a.filter(function (q) { return left(q) <= 90; }), dueName);
    return K.strip([[L('เลยกำหนด', 'Overdue'), num(l), L('เรื่อง', 'items'), '', l ? 'bad' : ''], [L('ใน 30 วัน', 'Within 30 days'), num(n(0, 30)), L('เรื่อง', 'items')], [L('ใน 31–90 วัน', 'In 31–90 days'), num(n(31, 90)), L('เรื่อง', 'items')]]) +
      K.grid([[g.length > 1 ? 7 : 12, L('ต้องตัดสินใจหรือต่ออายุ', 'To decide or renew') + tag(a.length) + X.bell(), scr(a.map(dli), 8) || empty()], g.length > 1 && [5, L('เรื่องที่ครบใน 90 วัน', 'Due within 90 days'), '<div class="rv-bars">' + scr(g.map(function (q) { return K.row(q.r[0].k === 'exp' ? q.r[0].x.item || q.k : q.k, num(q.r.length), 100 * q.r.length / g[0].r.length); }), 7) + '</div>']]);
  };

  /* ── รายละเอียด ── */
  function extra(x) {
    if (x.kd !== 'emp') {
      var c = x.kd === 'lv' ? clash(x) : [];
      return (x.kd === 'lv' && x.d ? '<p>' + (x.no ? pill('err', L('ไม่อนุมัติ', 'Declined')) : x.wait ? pill('warn', L('รออนุมัติ', 'To approve')) : pill('ok', L('อนุมัติแล้ว', 'Approved'))) + ' ' + sub([esc(x.ltype), span(x), num(x.days, 1) + L(' วัน', ' days'), x.wait && x.of && x.of.bal != null && !Object.keys(ent()).length ? L('คงเหลือ ', 'Left: ') + num(x.of.bal, 1) + L(' วัน', ' days') : '']) + '</p>' + (x.no && x.web && x.web.n ? '<p>' + esc(x.web.n) + '</p>' : '') : '') +
        W.sec(L('แผนกเดียวกันลาช่วงนี้', 'Same department, same days'), c.map(lli).join('')) + (x.exp && !x.drop ? W.sec(L('ครบกำหนด', 'Due dates'), K.still(dueName({ k: 'exp', x: x }), day(x.exp), dueP({ d: x.exp }))) : '') + hist(x) + (x.of ? W.sec(L('พนักงาน', 'Employee'), item(x.of, esc(x.of.t), sub([esc(x.of.who), dept(x.of)]), '')) : '');
    }
    var y = x.start && x.start <= now() ? ((x.end && x.end < now() ? x.end : now()) - x.start) / YEAR : null, lv = x.subs.filter(function (q) { return q.kd === 'lv' && q.d && !q.no && yr(q.d) === yr(now()); }).sort(function (a, b) { return b.d - a.d; }), D = dues().filter(function (q) { return q.x === x || q.x.of === x; }), tr = x.subs.filter(function (q) { return q.kd === 'tr' && q.ok != null; });
    var kv = [x.dept && [L('แผนก', 'Department'), dept(x)], x.who && [L('ตำแหน่ง', 'Position'), esc(x.who)], y != null && [L('อายุงาน', 'Service'), num(y, 1) + L(' ปี', ' years')], x.bal != null && !Object.keys(ent()).length && [L('วันลาคงเหลือ', 'Leave left'), num(x.bal, 1) + L(' วัน', ' days')], x.end && [x.end > now() ? L('วันสุดท้าย', 'Last day') : L('ออกเมื่อ', 'Left on'), day(x.end)]].filter(Boolean);
    if (M.hrIn(x, now())) lefts(x).forEach(function (q) { kv.push([esc(q.t) + L(' เหลือ', ' left'), (q.z < 0 ? '<span class="bad">' + num(q.z, 1) + '</span>' : num(q.z, 1)) + L(' จาก ', ' of ') + num(q.n, 1) + L(' วัน', ' days')]); });
    return K.kvl(kv) + checks(x) + W.sec(L('ครบกำหนด', 'Due dates'), D.map(function (q) { return q.x === x ? K.still(dueName(q), day(q.d), dueP(q)) : item(q.x, dueName(q), day(q.d), dueP(q)); }).join('')) + hist(x) + W.sec(K.m().y0 ? L('วันลา', 'Leave in ') + K.yearT(yr(now())) : L('วันลาปีนี้', 'Leave this year'), lv.map(lli1).join('')) + W.sec(L('อบรม', 'Training'), tr.map(function (q) { return K.still(esc(q.item), '', q.ok ? pill('ok', L('ผ่าน', 'Done')) : pill('warn', esc(q.train || q.st))); }).join(''));
  }

  /* ── กดในเว็บ ── */
  var DUE = { prob: ['ผลทดลองงาน', 'Probation result', [['pass', 'ผ่านทดลองงาน', 'Passed'], ['ext', 'ขยายเวลาทดลองงาน', 'Extended'], ['no', 'ไม่ผ่านทดลองงาน', 'Did not pass']]], cend: ['เรื่องสัญญา', 'Contract', [['ext', 'ต่อสัญญา', 'Renewed'], ['no', 'ไม่ต่อสัญญา', 'Not renewed']]], exp: ['ต่ออายุ', 'Renewal', [['ext', 'ต่ออายุแล้ว', 'Renewed'], ['no', 'เลิกใช้แล้ว', 'No longer needed']]] };
  function did(k, r) { var q = DUE[k][2].filter(function (z) { return z[0] === r; })[0]; return L(q[1], q[2]); }
  function hist(x) { return W.sec(L('ประวัติที่บันทึก', 'History'), x.hist.slice().reverse().map(function (q) { var e = q.e; return K.still(did(q.k, e.r), sub([day(M.date(e.d)), esc(e.n || '')]), e.nx ? pill('', (e.r === 'ext' ? L('ถึง ', 'Until ') : L('วันสุดท้าย ', 'Last day ')) + day(M.date(e.nx))) : ''); }).join('')); }
  function web(k) { var h = rv().hw = rv().hw || {}; return h[k] = h[k] || {}; }
  function setLeave(x, s, n) { var l = web('lv'), k = M.hrKey(x, 'lv'); if (s) { l[k] = { s: s, d: K.iso(now()) }; if (n) l[k].n = n; } else delete l[k]; }
  function decide(x, k, then) {
    var F = X.fld, t = K.iso(now()), A = web('due'), key = M.hrKey(x, k), H = A[key] || [], last = H[H.length - 1], live = last && last.fr === x.fr[k], q = DUE[k];
    var d0 = X.dlg(L(q[0], q[1]), '<p class="rl-w">' + sub([esc(x.t), k === 'exp' ? esc(x.item) : '']) + '</p><div class="field"><label for="rm-r">' + L('ผล', 'Result') + '</label><select class="select" id="rm-r">' + q[2].map(function (z) { return '<option value="' + z[0] + '">' + L(z[1], z[2]) + '</option>'; }).join('') + '</select></div><div data-nx>' + F('nx', '', '', 'date') + '</div>' + F('n', L('หมายเหตุ', 'Note'), '', 'area'), function (d) {
      var r = X.val(d, 'r'), nx = X.val(d, 'nx'), o = { d: t, r: r, fr: x.fr[k] }, old = x[k] && K.iso(x[k]);
      if (r === 'ext') { if (!nx) return L('ใส่วันครบกำหนดใหม่', 'Enter the new date'); if (old && nx <= old) return L('วันใหม่ต้องอยู่หลัง ' + day(x[k]), 'The new date must be after ' + day(x[k])); }
      if (r === 'no' && k !== 'exp') { if (!nx) return L('ใส่วันสุดท้ายที่ทำงาน', 'Enter the last working day'); if (x.start && nx < K.iso(x.start)) return L('วันสุดท้ายต้องไม่ก่อนวันที่เริ่มงาน', 'The last day cannot be before the start date'); }
      if (nx && (r === 'ext' || r === 'no' && k !== 'exp')) o.nx = nx; if (X.val(d, 'n')) o.n = X.val(d, 'n'); A[key] = H.concat([o]); if (then) setTimeout(then, 0);
    }, (live ? '<button type="button" class="btn ghost danger" data-rmr>' + L('ลบครั้งล่าสุด', 'Delete last') + '</button>' : '') + '<button type="button" class="btn" data-x>' + L('ยกเลิก', 'Cancel') + '</button>');
    var sel = d0.querySelector('#rm-r'), box = d0.querySelector('[data-nx]'), up = function () { var r = sel.value; box.hidden = r === 'pass' || r === 'no' && k === 'exp'; box.querySelector('label').textContent = r === 'ext' ? L('ครบกำหนดใหม่', 'New date') : L('วันสุดท้ายที่ทำงาน', 'Last working day'); }; sel.onchange = up; up();
    if (live) d0.querySelector('[data-rmr]').onclick = function () { w.tanotConfirmDelete(did(k, last.r) + ' ' + day(M.date(last.d))).then(function (y) { if (!y) return; A[key] = H.slice(0, -1); if (!A[key].length) delete A[key]; d0.close(); K.changed(); if (then) then(); }); };
  }
  function foot(d, x, show) {
    var again = function () { var y = K.m().rows.concat(K.m().xt).filter(function (q) { return q.i === x.i; })[0]; if (y) show(y); }, add = function (c, i, t, f) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + c; b.innerHTML = K.ic(i) + t; b.onclick = f; d.querySelector('.dialog-foot').appendChild(b); };
    d.querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = function () { b.parentNode.textContent = b.getAttribute('data-sv'); }; });
    d.querySelectorAll('[data-ck]').forEach(function (c) { c.onchange = function () { var h = rv().hc = rv().hc || {}, D = h.dn = h.dn || {}, k = ckKey(x, io(x)), o = D[k] = D[k] || {}; if (c.checked) o[c.getAttribute('data-ck')] = K.iso(now()); else delete o[c.getAttribute('data-ck')]; if (!Object.keys(o).length) delete D[k]; K.changed(); }; });
    var set = function (s) { return function () { setLeave(x, s); K.changed(); again(); }; };
    if (x.kd === 'lv' && x.wait) {
      add('', 'x', L('ไม่อนุมัติ', 'Decline'), function () { d.close(); X.dlg(L('ไม่อนุมัติใบลา', 'Decline leave'), '<p class="rl-w">' + sub([esc(x.t), span(x)]) + '</p>' + X.fld('n', L('เหตุผล', 'Reason'), '', 'area'), function (q) { setLeave(x, 'no', X.val(q, 'n')); setTimeout(again, 0); }); });
      add('primary', 'check', L('อนุมัติ', 'Approve'), set('ok'));
    } else if (x.kd === 'lv' && x.web) add('', 'undo-2', L('กลับเป็นรออนุมัติ', 'Undo decision'), set(''));
    var on = !x.gone || x.end > now(); ['prob', 'cend', 'exp'].forEach(function (k) {
      var h = x.hist.some(function (q) { return q.k === k && q.e.fr === x.fr[k]; }), p = k === 'prob' ? x.prob && (x.onprob || M.dayEnd(x.prob) >= now()) : k === 'cend' ? x.cend : x.exp && !x.drop;
      if ((k === 'exp' ? x.kd === 'tr' || x.kd === 'doc' : x.kd === 'emp') && (p && on || h)) add(p ? 'primary' : '', p ? 'check' : 'pencil', L(DUE[k][0], DUE[k][1]), function () { d.close(); decide(x, k, again); });
    });
  }

  /* ── ข้อมูลส่วนตัว ── ปิดไว้ในรายละเอียด กดดูทีละช่อง */
  var SECRET = /เงินเดือน|ค่าจ้าง|ค่าตอบแทน|รายได้|salary|wage|payroll|compensation|บัตรประชาชน|บัตร ?ปชช|เลขประจำตัว(?!พนักงาน)|national id|citizen|id card|passport|หนังสือเดินทาง|เลข(ที่)?บัญชี|bank account|account n|ประกันสังคม|social security|ผู้เสียภาษี|tax id/i;
  function guard(F) { return F.map(function (q) { return SECRET.test(q[0]) ? [q[0], '<button type="button" class="btn ghost sm" data-sv="' + q[1].replace(/"/g, '&quot;') + '" aria-label="' + L('แสดง', 'Show ') + q[0].replace(/"/g, '&quot;') + '">' + K.ic('eye') + L('แสดง', 'Show') + '</button>'] : q; }); }

  /* ── วันหยุดบริษัท ── */
  function holidays() {
    var h = rv().hd || {}, no = Object.assign({}, h.no), add = Object.assign({}, h.add), y = now().getFullYear(), H = K.hols, dt = function (k) { var p = k.split('-'); return new Date(y, p[p.length - 2] - 1, p[p.length - 1]); };
    var A = Object.keys(H.fix).concat(Object.keys(H.lunar).filter(function (k) { return +k.split('-')[0] === y; })).sort(function (a, b) { return dt(a) - dt(b); });
    var d = X.dlg(L('วันหยุดบริษัท', 'Company holidays'), '<label class="check"><input type="checkbox" id="rm-sat"' + (h.sat ? ' checked' : '') + '> ' + L('ทำงานวันเสาร์', 'Work on Saturdays') + '</label><details class="disclosure"><summary>' + L('วันหยุดราชการ', 'Public holidays') + ' <span class="rv-n" data-hc></span></summary><div class="disclosure-body stack">' + A.map(function (k) { var n = H.fix[k] || H.lunar[k]; return '<label class="check"><input type="checkbox" data-hk="' + k + '"' + (no[k] ? '' : ' checked') + '> ' + day(dt(k)) + ' ' + esc(L(n[0], n[1])) + '</label>'; }).join('') + '</div></details>' +
      '<h3 class="sub-head">' + L('วันหยุดเพิ่ม', 'Extra days off') + '</h3><div class="file-list" data-ad></div><div class="frow">' + X.fld('hd', L('วันที่', 'Date'), '', 'date') + X.fld('hn', L('ชื่อวันหยุด', 'Name'), '') + '</div><button type="button" class="btn" data-hp>' + K.ic('plus') + L('เพิ่มวันหยุด', 'Add') + '</button>', function (q) {
      if (X.val(q, 'hd')) put(); no = {}; q.querySelectorAll('[data-hk]').forEach(function (c) { if (!c.checked) no[c.getAttribute('data-hk')] = 1; }); rv().hd = { no: Object.assign({}, keep, no), add: add, sat: q.querySelector('#rm-sat').checked ? 1 : 0 };
    });
    /* วันพระใหญ่ของปีอื่นที่เคยติ๊กออกไว้ ไม่อยู่ในรายการของปีนี้ ต้องไม่หาย */
    var keep = {}; Object.keys(no).forEach(function (k) { if (A.indexOf(k) < 0) keep[k] = 1; });
    function put() { var v = X.val(d, 'hd'); if (!v) { d.querySelector('.form-msg').textContent = L('ใส่วันที่ของวันหยุด', 'Enter the date'); return; } d.querySelector('.form-msg').textContent = ''; add[v] = X.val(d, 'hn'); d.querySelector('#rm-hd').value = d.querySelector('#rm-hn').value = ''; list(); }
    function list() { d.querySelector('[data-ad]').innerHTML = Object.keys(add).sort().map(function (k) { return '<div class="file-row"><span class="grow">' + day(M.date(k)) + ' ' + esc(add[k]) + '</span><button type="button" class="btn ghost icon sm" data-hx="' + k + '" aria-label="' + L('ลบ ', 'Remove ') + day(M.date(k)) + '">' + K.ic('x') + '</button></div>'; }).join(''); }
    d.querySelector('[data-hp]').onclick = put; d.querySelector('[data-ad]').onclick = function (e) { var b = e.target.closest('[data-hx]'); if (b) { delete add[b.getAttribute('data-hx')]; list(); } }; list();
    var cnt = function () { d.querySelector('[data-hc]').textContent = L('หยุด ', 'Off ') + d.querySelectorAll('[data-hk]:checked').length + L(' จาก ', ' of ') + A.length + L(' วัน', ' days'); }; d.addEventListener('change', cnt); cnt();
  }

  /* ── เตือน ── ทดลองงาน 14 วันและ 3 วันก่อน · สัญญาและเอกสาร 30 วันและ 7 วันก่อน เวลา 9:00
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนกฎหมาย */
  var wait = 0;
  function alerts() {
    var m = K.m(), o = [];
    M.hrDue(m.rows, m.xt, m.now).forEach(function (q) { (q.k === 'prob' ? [14, 3] : [30, 7]).forEach(function (n) { var z = M.plus(q.d, -n); z.setHours(9, 0, 0, 0); if (z > now()) o.push({ id: q.x.i + '|' + q.k + n, title: L('อีก ' + n + ' วัน: ', 'In ' + n + ' days: ') + (q.k === 'exp' ? q.x.item || q.x.t : q.k === 'prob' ? L('ครบทดลองงาน', 'Probation ends') : L('หมดสัญญา', 'Contract ends')), body: sub([q.x.t, day(q.d)]), url: 'report-dashboard.html', due_at: +z, kind: 'push' }); }); });
    return o.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'hr' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-hr', alerts());
  }
  /* ── ค้นหาพนักงาน ── */
  function bar(sec) { return (sec === 'ov' || sec === 'hlv') && K.m().rows[0].kd === 'emp' ? '<div class="rc-bar rc-ed"><button type="button" class="btn" data-a="lvadd">' + K.ic('plus') + L('เพิ่มใบลา', 'Add leave') + '</button><button type="button" class="btn" data-a="find">' + K.ic('search') + L('ค้นหาพนักงาน', 'Find an employee') + '</button></div>' : ''; }
  function find() {
    var A = K.m().rows.slice().sort(function (a, b) { return !!a.gone - !!b.gone || a.t.localeCompare(b.t, 'th', { numeric: true }); }), F = w.ReportClient.form(K.app());
    F.dlg(L('ค้นหาพนักงาน', 'Find an employee'), '<div class="field"><label for="rc-q">' + L('ชื่อ รหัส แผนก หรือตำแหน่ง', 'Name, ID, department or position') + '</label><input class="input" type="search" id="rc-q" autocomplete="off"></div><div data-fl></div>', null, function (d) {
      var q = d.querySelector('#rc-q'), box = d.querySelector('[data-fl]'), draw = function () {
        var s = q.value.trim().toLowerCase().split(/\s+/), r = A.filter(function (x) { var t = [x.t, x.nid ? '' : x.id, x.dept, x.who].join(' ').toLowerCase(); return s.every(function (p) { return t.indexOf(p) >= 0; }); });
        box.innerHTML = r.slice(0, 50).map(function (x) { return item(x, esc(x.t), sub([dept(x), esc(x.who)]), x.gone && !(x.end > now()) ? pill('', L('ออกแล้ว', 'Left')) : ''); }).join('') + (r.length > 50 ? '<p class="rc-more">' + L('และอีก ' + num(r.length - 50) + ' คน', 'and ' + num(r.length - 50) + ' more') + '</p>' : '') || K.none(L('ไม่พบพนักงาน', 'No employee found'));
      };
      q.oninput = draw; box.onclick = function (e) { var b = e.target.closest('[data-row]'); if (!b) return; d.close(); K.detail(A.filter(function (x) { return x.i === +b.getAttribute('data-row'); })[0]); }; draw(); q.focus();
    });
  }
  function act(a, v) {
    var G = { goal: goals, ent: entitle, steps: editSteps }[a]; if (G) { G(); return true; }
    if (a === 'find') { find(); return true; } if (a === 'lvadd') { addLeave(); return true; }
    if (a === 'cal') { cal += +v; pick = ''; K.app().rerender(); return true; } if (a === 'day') { pick = v; K.app().rerender(); return true; }
    if (a === 'lvok') { var l = xt('lv').filter(function (x) { return x.i === +v; })[0]; if (l) { setLeave(l, 'ok'); w.tanotToast(L('อนุมัติใบลาของ ' + l.t + ' แล้ว', 'Approved leave for ' + l.t), 'ok'); K.changed(); } return true; }
    if (a === 'hd') { holidays(); return true; } if (a !== 'bell') return false; rv().push = !rv().push;
    if (!rv().push) w.TanotPush.setReminders('report-hr', []); else { var c = alerts().length; w.tanotToast(c ? L('ตั้งเตือนแล้ว ' + num(c) + ' ครั้ง', num(c) + ' alerts set') : L('ยังไม่มีวันที่ต้องเตือน', 'No upcoming date to alert'), 'ok'); }
    K.changed(); return true;
  }
  /* ── ไฟล์ตัวอย่าง ── ชื่อสมมติ วันที่นับจากวันที่ดาวน์โหลด เปิดกลับเข้าเว็บแล้วขึ้นครบทุกหมวด */
  function sample(en) {
    var H = [['Row Type', 'ประเภทรายการ'], ['Employee ID', 'รหัสพนักงาน'], ['Employee Name', 'ชื่อพนักงาน'], ['Department', 'แผนก'], ['Position', 'ตำแหน่ง'], ['Join Date', 'วันที่เริ่มงาน'], ['Exit Date', 'วันที่ลาออก'], ['Exit Reason', 'เหตุผลที่ลาออก'], ['Employment Status', 'สถานะ'], ['Employment Type', 'ประเภทการจ้าง'], ['Probation End', 'วันครบทดลองงาน'], ['Contract End', 'วันสิ้นสุดสัญญา'], ['Course', 'หลักสูตร'], ['Expiry Date', 'วันหมดอายุ'], ['Leave Type', 'ประเภทการลา'], ['Leave Start', 'วันที่เริ่มลา'], ['Leave End', 'วันที่สิ้นสุดลา'], ['Leave Days', 'จำนวนวันลา'], ['Leave Balance', 'วันลาคงเหลือ'], ['Approved Headcount', 'อัตราที่อนุมัติ'], ['Date Opened', 'วันที่เปิดรับ'], ['Needed By', 'วันที่ต้องการ'], ['Candidates', 'จำนวนผู้สมัคร']];
    var t = new Date(), D = function (n) { return new Date(t.getFullYear(), t.getMonth(), t.getDate() + n); }, T = function (a, b) { return en ? b : a; }, E = T('พนักงาน', 'Employee'), V = T('ใบลา', 'Leave'), R = T('อบรม', 'Training'), S = T('ฝ่ายผลิต', 'Production'), O = T('ฝ่ายขาย', 'Sales'), P = T('ประจำ', 'Permanent'), ON = T('ทำงานอยู่', 'Active'), nm = function (n) { return T('พนักงานตัวอย่าง ', 'Sample Employee ') + n; };
    var e = function (i, dp, ps, st, o) { return Object.assign({ 0: E, 1: 'E00' + i, 2: nm(i), 3: dp, 4: ps, 5: D(st), 8: ON, 9: P }, o); }, op = T('พนักงานปฏิบัติการ', 'Operator'), sl = T('พนักงานขาย', 'Sales officer');
    var r = [e(1, S, T('หัวหน้างาน', 'Supervisor'), -1500, { 18: 6 }), e(2, S, op, -700, { 18: 4 }), e(3, O, sl, -430, { 9: T('สัญญาจ้าง', 'Contract'), 11: D(45), 18: 5 }), e(4, O, sl, -60, { 8: T('ทดลองงาน', 'Probation'), 10: D(20), 18: 0 }), e(5, S, op, -600, { 6: D(-90), 7: T('ได้งานใหม่', 'New job'), 8: T('ลาออก', 'Resigned') }),
      { 0: V, 1: 'E001', 2: nm(1), 8: T('อนุมัติแล้ว', 'Approved'), 14: T('ลาพักร้อน', 'Annual leave'), 15: D(-7), 16: D(-6) }, { 0: V, 1: 'E003', 2: nm(3), 8: T('รออนุมัติ', 'Pending'), 14: T('ลากิจ', 'Personal leave'), 15: D(7), 16: D(8) },
      { 0: R, 1: 'E001', 2: nm(1), 8: T('ผ่าน', 'Passed'), 12: T('ดับเพลิงขั้นต้น', 'Basic fire fighting'), 13: D(25) }, { 0: R, 1: 'E002', 2: nm(2), 8: T('ยังไม่อบรม', 'Not done'), 12: T('ดับเพลิงขั้นต้น', 'Basic fire fighting') }, { 0: T('ใบอนุญาต', 'Licence'), 1: 'E002', 2: nm(2), 12: T('ใบขับขี่รถยก', 'Forklift licence'), 13: D(200) },
      { 0: T('ตำแหน่งว่าง', 'Vacancy'), 3: S, 4: T('ช่างไฟฟ้า', 'Electrician'), 20: D(-20), 21: D(30), 22: 3 }, { 0: T('อัตรากำลัง', 'Headcount'), 3: S, 19: 4 }, { 0: T('อัตรากำลัง', 'Headcount'), 3: O, 19: 2 }];
    return [H.map(function (h) { return h[en ? 0 : 1]; })].concat(r.map(function (o) { return H.map(function (h, i) { return o[i] == null ? null : o[i]; }); }));
  }
  w.ReportHr = { sample: sample, secs: secs, act: act, sync: sync, extra: extra, foot: foot, guard: guard, bar: bar, turn: turn, gaps: gaps, gapP: gapP, jobs: jobs, jobP: jobP, dues: dues, left: left, dueName: dueName, dueP: dueP, leaveTypes: leaveTypes, trainBy: trainBy, trained: function () { var a = trains(); return a.length ? pct(a) : null; } };
})(window);
