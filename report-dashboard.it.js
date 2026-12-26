/* report-dashboard.it.js — แบบรายงานงานไอทีใน "นำเสนอรายงาน" (window.ReportIt): ภาพรวม · งานค้าง · เวลาแก้ · ระบบที่มีปัญหา
   ตัวเลขมาจาก report-dashboard.model.js (it*, slaOf) · เวลาที่ต้องแก้ใช้ rv.sla / rv.ct (เวลาทำการ) ชุดเดียวกับงานซ่อมบำรุง ผู้ใช้ตั้งเอง ไม่มีค่าให้ล่วงหน้า
   แจ้งปัญหาในเว็บ = เพิ่มแถวในตาราง (app.addRecord) · รับงาน/ปิดงานอยู่ใน rv.iw = {ชื่อผูก: {w ผู้รับ, f ผู้รับในไฟล์ตอนที่กดรับ, c เวลาปิด, r วิธีแก้}} นอกตาราง จึงไม่หายตอนอัปเดตด้วยไฟล์ใหม่ */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, W = w.ReportLaw, L = K.L, esc = K.esc, num = K.num, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, item = W.item, sub = W.sub, HR = 36e5, REP = 3, SPAN = 30;
  K.TERM.itfix = ['นับจากเวลาที่แจ้งจนปิดงาน', 'From the time it was reported until it was closed'];
  K.TERM.itrep = ['ระบบเดิมมีปัญหาเดิมตั้งแต่ ' + REP + ' ครั้งขึ้นไปใน ' + SPAN + ' วัน', 'The same system had the same problem ' + REP + ' times or more in ' + SPAN + ' days'];
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function goal() { var t = (rv().client || {}).tg || {}; return t.sla_fix != null ? t.sla_fix : null; }
  function fixT(p) { return M.slaTarget(rv().sla, p, 'fix'); }
  function sl(x) { return M.slaOf(x, rv().sla || {}, now()).filter(function (q) { return q.kind === 'fix'; })[0]; }
  function lh(h) { var n = Math.round(h * 60); return n < 60 ? num(n) + L(' นาที', ' min') : h >= 48 && !K.memo().cal ? num(h / 24) + L(' วัน', ' d') : num(h, h < 10 ? 1 : 0) + L(' ชม.', ' h'); }
  /* เวลาที่เหลือของเรื่องที่ยังไม่ปิด: ตามเวลาที่ตั้งไว้ก่อน ไม่มีจึงใช้วันกำหนดเสร็จในไฟล์ */
  function tl(x) { var q = sl(x); if (q) return { l: q.left, n: q.left < q.target * .25 }; if (!x.due) return null; var l = (M.dayEnd(x.due) - now()) / HR; return { l: l, n: l < 24 }; }
  function late(x) { var t = tl(x); return !!t && t.l < 0; }
  function near(x) { var t = tl(x); return !!t && t.l >= 0 && t.n; }
  function lv(x) { return late(x) ? 2 : near(x) || x.crit ? 1 : 0; }
  function open() { return all().filter(function (x) { return x.open === true; }).sort(function (a, b) { var p = tl(a), q = tl(b); return lv(b) - lv(a) || M.itRank(a.pri) - M.itRank(b.pri) || (p ? p.l : 1e9) - (q ? q.l : 1e9) || (a.d || 0) - (b.d || 0); }); }
  function hot() { return open().filter(lv); }
  function age(x) { return x.start ? Math.max(0, (now() - x.start) / HR / 24) : null; }
  function clk(x) { var t = tl(x), a = age(x); return t ? t.l < 0 ? pill('err', L('เกิน ', '') + lh(-t.l) + L('', ' over')) : pill(t.n ? 'warn' : '', L('เหลือ ', '') + lh(t.l) + L('', ' left')) : a == null ? '' : pill(x.crit ? 'err' : '', a < 1 ? L('วันนี้', 'Today') : L('ค้าง ' + num(Math.floor(a)) + ' วัน', num(Math.floor(a)) + ' days open')); }
  function hasWho() { return !!K.m().roles.who || K.m().rows.some(function (x) { return x.who; }); }
  function nobody() { return L('ยังไม่มีคนรับ', 'Unassigned'); }
  function li(x) { return item(x, esc(x.t), sub([esc(x.pri), hasWho() ? esc(x.who) || nobody() : esc(x.dim.sys)]), clk(x)); }
  function empty() { return K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')); }
  function done(r) { return r.map(function (x) { return [x, sl(x)]; }).filter(function (q) { return q[1] && q[1].done; }); }
  function rate(a) { return a.length ? 100 * a.filter(function (q) { return q[1].ok; }).length / a.length : null; }
  function gcls(v) { var g = goal(); return v == null || g == null ? '' : v >= g ? 'good' : 'bad'; }
  /* ระบบเดิมปัญหาเดิม: นับย้อนจากวันนี้ ไม่ขึ้นกับช่วงเวลาที่เลือก */
  function reps() { return K.per1(all().filter(function (x) { return x.start && x.start <= now() && now() - x.start <= SPAN * 24 * HR; }), function (x) { return x.dim.sys && x.cat ? x.dim.sys + '\n' + x.cat : ''; }).filter(function (q) { return q.r.length >= REP; }).map(function (q) { var k = q.k.split('\n'); return { k: q.k, sys: k[0], cat: k[1], r: q.r.sort(function (a, b) { return b.start - a.start; }) }; }); }

  function secs() {
    var R = K.m().rows, S = [['ov', L('ภาพรวม', 'Overview')]], has = function (f) { return R.some(f); };
    if (has(function (x) { return x.open === true; })) S.push(['tk', L('งานค้าง', 'Open')]);
    if (has(function (x) { return x.fix != null; })) S.push(['ft', L('เวลาแก้', 'Fix time')]);
    if (has(function (x) { return x.dim.sys || x.cat; })) S.push(['sy', L('ระบบที่มีปัญหา', 'Problem systems')]);
    return S.length > 1 ? S : [];
  }
  function bar(s) { return s === 'ov' || s === 'tk' ? '<div class="rc-bar rc-ed"><button type="button" class="btn" data-a="new">' + K.ic('plus') + L('แจ้งปัญหา', 'Report a problem') + '</button></div>' : ''; }

  /* ── ภาพรวม ── */
  var todo0 = K.CARD.todo, pair0 = K.CARD.pair;
  K.CARD.todo = function () {
    if (K.m().tpl !== 'itops') return todo0(); if (!K.memo().hasOpen) return null;
    var o = open(), h = o.filter(lv), rank = h.length || o.some(tl), a = rank ? h : o;
    return [6, (rank ? L('ต้องรีบทำก่อน', 'Do first') : L('งานที่ยังไม่ปิด', 'Open tickets')) + tag(a.length), scr(a.map(li)) || K.none(o.length ? L('ไม่มีเรื่องที่เกินหรือใกล้เกินเวลา', 'Nothing is late or close to it') : L('ไม่มีงานค้าง', 'Nothing open'))];
  };
  K.CARD.pair = function () { var r = pair0(); if (r && K.m().tpl === 'itops') r[0] = 6; return r; };

  /* ── งานค้าง ── */
  K.SEC.tk = function () {
    var o = open(), n = o.filter(late).length, wh = hasWho(), no = o.filter(function (x) { return !x.who; }).length, ag = o.filter(function (x) { return x.start; }).sort(function (a, b) { return a.start - b.start; }), ot = ag[0];
    var B = [[L('ไม่ถึง 1 วัน', 'Under 1 day'), 0, 1], [L('1–3 วัน', '1–3 days'), 1, 4], [L('4–7 วัน', '4–7 days'), 4, 8], [L('เกิน 7 วัน', 'Over 7 days'), 8, Infinity]].map(function (q) { return { k: q[0], v: ag.filter(function (x) { return age(x) >= q[1] && age(x) < q[2]; }).length }; });
    return K.strip([[L('ยังไม่ปิด', 'Open'), num(o.length), L('เรื่อง', 'tickets')], o.some(tl) && [L('เกินเวลาแล้ว', 'Late'), num(n), L('เรื่อง', 'tickets'), '', n ? 'bad' : ''], wh && [nobody(), num(no), L('เรื่อง', 'tickets'), '', no ? 'bad' : ''], ot && [L('ค้างนานสุด', 'Longest open'), num(Math.floor(age(ot))), L('วัน', 'days'), K.m().roles.id && !/^#/.test(ot.id) ? esc(ot.id) : '']]) +
      K.grid([[wh && o.length ? 7 : 12, L('งานที่ยังไม่ปิด', 'Open tickets') + tag(o.length) + X.bell(), scr(o.map(li), 7) || K.none(L('ไม่มีงานค้าง', 'Nothing open'))],
        wh && o.length && [5, L('ใครถืออยู่', 'Who has them'), K.plain(K.per1(o, function (x) { return x.who || nobody(); }).map(function (q) { var z = q.r.filter(late).length; return { k: q.k, v: q.r.length, sub: z ? '<span class="bad">' + L('เกินเวลา ' + num(z), num(z) + ' late') + '</span>' : '' }; }))],
        ag.length && [12, L('ค้างมานานแค่ไหน', 'How long they have been open'), K.plain(B), '', '', 1]]);
  };

  /* ── เวลาแก้ ── */
  function pris() { var P = K.uniq(K.m().rows.map(function (x) { return x.pri; })).sort(function (a, b) { return M.itRank(a) - M.itRank(b); }).slice(0, 8); return P.length ? P : ['*']; }
  function pn(p) { return p === '*' ? L('ทุกเรื่อง', 'All tickets') : esc(p); }
  K.SEC.ft = function () {
    var r = K.memo().now.filter(function (x) { return x.fix != null; }), D = done(r), v = rate(D), bad = D.filter(function (q) { return !q[1].ok; }).sort(function (a, b) { return (b[0].d || 0) - (a[0].d || 0); }), nr = open().filter(near), any = D.length > 0, g = goal(), h = M.avg(r, function (x) { return x.fix; });
    var tb = '<div class="rv-x"><table class="rv-slt ri-t"><thead><tr><th>' + (pris()[0] === '*' ? '' : L('ความสำคัญ', 'Priority')) + '</th><th>' + L('ต้องแก้ภายใน', 'Fix within') + '</th><th>' + L('แก้ทัน', 'On time') + '</th><th>' + L('ใช้จริงเฉลี่ย', 'Average') + '</th></tr></thead><tbody>' + pris().map(function (p) {
      var a = r.filter(function (x) { return p === '*' || x.pri === p; }), d = done(a), t = fixT(p), z = rate(d), m = M.avg(a, function (x) { return x.fix; });
      return '<tr><th scope="row">' + pn(p) + '</th><td>' + (t ? lh(t) : '–') + '</td><td><b class="' + gcls(z) + '">' + (z == null ? '–' : num(z) + '%') + '</b>' + (d.length ? '<small>' + num(d.filter(function (q) { return q[1].ok; }).length) + L(' จาก ', ' of ') + num(d.length) + '</small>' : '') + '</td><td>' + (m == null ? '–' : lh(m)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    var mo = any && K.perList().length > 1 ? K.perList().map(function (b) { var z = rate(D.filter(function (q) { return q[0].d >= b.from && q[0].d <= b.to; })); return z == null ? '' : K.row(K.bLabel(b), num(z) + '%', z, { mark: g }); }).join('') : '';
    return K.strip([any && [L('แก้ทันเวลา', 'Fixed on time'), num(v), '%', g != null ? L('เป้า ' + num(g) + '%', 'Target ' + num(g) + '%') : num(D.length - bad.length) + L(' จาก ', ' of ') + num(D.length), gcls(v)], h != null && [L('เวลาแก้เฉลี่ย', 'Average fix time'), num(h, 1), L('ชม.', 'h'), '', '', K.tip('itfix')], open().some(tl) && [L('ใกล้เกินเวลา', 'Nearly late'), num(nr.length), L('เรื่อง', 'tickets')]]) +
      K.grid([[mo ? 7 : 12, L('เวลาแก้ตามความสำคัญ', 'Fix time by priority') + '<button type="button" class="btn ghost sm" data-a="itset">' + L('ตั้งเวลา', 'Set times') + '</button>', r.length ? tb : empty()], mo && [5, L('แก้ทันเวลาแต่ละเดือน', 'Fixed on time by month'), '<div class="rv-bars">' + mo + '</div>'],
        nr.length && [6, L('ใกล้เกินเวลา', 'Nearly late') + tag(nr.length) + X.bell(), scr(nr.map(li))],
        any && [nr.length ? 6 : 12, L('เรื่องที่แก้ช้ากว่ากำหนด', 'Fixed late') + tag(bad.length), scr(bad.map(function (q) { return item(q[0], esc(q[0].t), sub([esc(q[0].pri), q[0].d ? day(q[0].d) : '']), pill('err', L('ช้า ', '') + lh(q[1].used - q[1].target) + L('', ' late'))); })) || K.none(L('แก้ทันทุกเรื่อง', 'All fixed on time'))]]);
  };
  function times() {
    var S = rv().sla || {}, c = rv().ct || {}, P = pris(), F = w.ReportClient.form(K.app()), f = F.fld, nm = 'type="number"';
    F.dlg(L('ตั้งเวลา', 'Set times'), '<div class="sub-head">' + L('ต้องแก้ให้เสร็จภายใน (ชั่วโมง)', 'Fix within (hours)') + '</div>' + P.map(function (p, i) { return f('p' + i, pn(p), S[p] && S[p].fix || '', 'number', 'min="0" step="any" inputmode="decimal"'); }).join('') + f('g', L('เป้าแก้ทันเวลา (%)', 'On-time target (%)'), goal() == null ? '' : goal(), 'number', 'min="0" max="100" step="any" inputmode="decimal"') +
      '<div class="field"><label for="rc-hrs">' + L('นับเวลา', 'Count') + '</label><select class="select" id="rc-hrs"><option value="24">' + L('ตลอด 24 ชั่วโมง', '24 hours a day') + '</option><option value="biz"' + (c.hrs === 'biz' ? ' selected' : '') + '>' + L('เฉพาะเวลาทำการ', 'Working hours only') + '</option></select></div><div data-biz><div class="frow">' + f('from', L('ตั้งแต่', 'From'), c.from || '08:00', 'time') + f('to', L('ถึง', 'To'), c.to || '17:00', 'time') + '</div><label class="check"><input type="checkbox" id="rc-sat"' + (c.sat ? ' checked' : '') + '> ' + L('ทำงานวันเสาร์', 'Open on Saturday') + '</label></div>',
    function (d) {
      var v = P.map(function (p, i) { return F.val(d, 'p' + i); }), g = F.val(d, 'g'), b = F.val(d, 'hrs') === 'biz', a = F.val(d, 'from') || '08:00', z = F.val(d, 'to') || '17:00';
      if (v.some(function (q) { return q !== '' && !(+q > 0); })) return L('ชั่วโมงต้องมากกว่า 0', 'Hours must be more than 0'); if (g !== '' && !(+g >= 0 && +g <= 100)) return L('เป้าต้องอยู่ระหว่าง 0 ถึง 100', 'The target must be from 0 to 100'); if (b && z <= a) return L('เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม', 'The end time must be after the start time');
      var s = rv().sla = rv().sla || {}; P.forEach(function (p, i) { s[p] = s[p] || {}; if (v[i] === '') delete s[p].fix; else s[p].fix = +v[i]; }); if (g === '') delete F.tg.sla_fix; else F.tg.sla_fix = +g;
      rv().ct = Object.assign({}, c, b ? { hrs: 'biz', from: a, to: z, sat: d.querySelector('#rc-sat').checked } : { hrs: '24' });
    }, function (d) { var h = d.querySelector('#rc-hrs'), z = d.querySelector('[data-biz]'); (h.onchange = function () { z.hidden = h.value !== 'biz'; })(); });
  }

  /* ── ระบบที่มีปัญหา ── */
  /* วันที่แจ้งไม่มีเวลา (เที่ยงคืนพอดี) ไม่รู้ช่วงเวลา จึงไม่นับ · มีเวลาไม่ถึงครึ่งของไฟล์ = ไม่แสดง */
  function heat(r) {
    var a = r.filter(function (x) { return x.start && (x.start.getHours() || x.start.getMinutes()); }); if (a.length < 5 || a.length * 2 < r.length) return '';
    var D = L('จ. อ. พ. พฤ. ศ. ส. อา.', 'Mon Tue Wed Thu Fri Sat Sun').split(' '), T = [[L('ก่อน 9', 'Before 9'), 0, 9], ['9–12', 9, 12], ['12–15', 12, 15], ['15–18', 15, 18], [L('หลัง 18', 'After 18'), 18, 24]];
    var G = T.map(function (t) { return D.map(function (_, i) { return a.filter(function (x) { var h = x.start.getHours(); return (x.start.getDay() + 6) % 7 === i && h >= t[1] && h < t[2]; }).length; }); }), mx = Math.max.apply(null, [].concat.apply([], G));
    return '<table class="ri-hm"><thead><tr><td></td>' + D.map(function (d) { return '<th scope="col">' + d + '</th>'; }).join('') + '</tr></thead><tbody>' + G.map(function (g, i) { return '<tr><th scope="row">' + T[i][0] + '</th>' + g.map(function (v) { return '<td' + (v ? ' style="--v:' + Math.round(10 + 50 * v / mx) + '%"' : '') + '>' + (v || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  K.SEC.sy = function () {
    var r = K.memo().now, s = K.per1(r, function (x) { return x.dim.sys; }), c = K.per1(r, function (x) { return x.cat; }), rp = reps(), both = K.m().rows.some(function (x) { return x.dim.sys && x.cat; }), hm = heat(r), n = L(' เรื่อง', ' tickets'); if (!r.length) return '<div class="card">' + empty() + '</div>';
    return K.strip([s[0] && [L('ระบบที่แจ้งมากสุด', 'Most reported system'), '<span class="ri-w">' + esc(s[0].k) + '</span>', '', num(s[0].r.length) + n], c[0] && [L('ปัญหาที่พบบ่อยสุด', 'Most common problem'), '<span class="ri-w">' + esc(c[0].k) + '</span>', '', num(c[0].r.length) + n], both && [L('เสียซ้ำใน ' + SPAN + ' วัน', 'Repeated in ' + SPAN + ' days'), num(rp.length), L('จุด', 'spots'), '', rp.length ? 'bad' : '', K.tip('itrep')]]) +
      K.grid([rp.length && [6, L('เสียซ้ำใน ' + SPAN + ' วัน', 'Repeated in ' + SPAN + ' days') + tag(rp.length), scr(rp.map(function (q) { return '<button type="button" class="rv-li list-row" data-a="itrep" data-val="' + esc(q.k) + '"><span class="grow"><b>' + esc(q.sys) + '</b><small>' + sub([esc(q.cat), L('ล่าสุด ', 'latest ') + day(q.r[0].start, false)]) + '</small></span>' + pill(q.r.length > REP ? 'err' : 'warn', num(q.r.length) + L(' ครั้ง', ' times')) + '</button>'; })), K.tip('itrep')],
        hm && [6, L('แจ้งเข้ามาช่วงไหน', 'When tickets come in'), hm], s.length && [6, L('แจ้งตามระบบ', 'By system'), K.plain(s.map(function (q) { var o = q.r.filter(function (x) { return x.open === true; }).length; return { k: q.k, v: q.r.length, sub: o ? L('ค้าง ' + num(o), num(o) + ' open') : '' }; }))], c.length && [6, L('แจ้งตามปัญหา', 'By problem'), K.plain(c.map(function (q) { return { k: q.k, v: q.r.length }; }))]]);
  };
  function repList(k) {
    var q = reps().filter(function (z) { return z.k === k; })[0]; if (!q) return;
    w.ReportClient.form(K.app()).dlg(esc(q.sys + ' · ' + q.cat), q.r.map(function (x) { return item(x, esc(x.t), sub([day(x.start), esc(x.who)]), x.open === true ? clk(x) : pill('ok', L('ปิดแล้ว', 'Closed'))); }).join(''), null, function (d) { d.addEventListener('click', function (e) { var b = e.target.closest('[data-row]'); if (!b) return; d.close(); K.detail(q.r.filter(function (x) { return x.i === +b.getAttribute('data-row'); })[0]); }); });
  }

  /* ── แจ้งปัญหา รับงาน ปิดงาน ── */
  function loc(d) { return K.iso(d) + 'T' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function at(s) { var d = s ? new Date(s) : null; return d && !isNaN(d) ? d : null; }
  function names(k) { return K.uniq(K.m().rows.map(function (x) { return k === 'sys' ? x.dim.sys : x[k]; })).slice(0, 60); }
  function list(id, k) { return '<datalist id="ril-' + id + '">' + names(k).map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>'; }
  function report() {
    var R = K.m().roles, F = w.ReportClient.form(K.app()), f = F.fld, o = {}, P = names('pri').sort(function (a, b) { return M.itRank(a) - M.itRank(b); }); if (!P.length) P = [L('ด่วนมาก', 'Critical'), L('สูง', 'High'), L('ปานกลาง', 'Medium'), L('ต่ำ', 'Low')];
    F.dlg(L('แจ้งปัญหา', 'Report a problem'), f('t', L('เรื่องอะไร', 'What is wrong'), '', 'area') + '<div class="frow">' + f('sys', L('ระบบหรืออุปกรณ์', 'System or device'), '', '', 'list="ril-sys"') + f('cat', L('ประเภทปัญหา', 'Problem type'), '', '', 'list="ril-cat"') + '</div><div class="field"><label for="rc-pri">' + L('ความสำคัญ', 'Priority') + '</label><select class="select" id="rc-pri"><option value="">' + L('เลือก', 'Choose') + '</option>' + P.map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('') + '</select></div>' + F.photo('b', L('รูป', 'Photo')) +
      '<details class="disclosure"><summary>' + L('รายละเอียดเพิ่ม', 'More details') + '</summary><div class="disclosure-body stack">' + f('d', L('เวลาที่แจ้ง', 'Reported at'), loc(now()), 'datetime-local', 'max="' + loc(now()) + '"') + f('who', L('ผู้รับผิดชอบ', 'Assignee'), '', '', 'list="ril-who"') + '</div></details>' + list('sys', 'sys') + list('cat', 'cat') + list('who', 'who'),
    function (d) {
      var v = function (k) { return F.val(d, k); }, t = at(v('d')), c = [], id = Date.now().toString(36); if (!v('t')) return L('ใส่ว่าเรื่องอะไร', 'Say what is wrong'); if (!v('pri')) return L('เลือกความสำคัญ', 'Choose a priority'); if (!t || t > new Date()) return L('ใส่เวลาที่แจ้ง ไม่เกินตอนนี้', 'Enter a time, now or earlier');
      var add = function (r, l, val, type, k) { if (val !== '') c.push({ key: R[r] && R[r].key, label: l, type: type, value: val, id: k }); };
      add('start', L('วันที่แจ้ง', 'Opened Date'), t, 'date', 1); add('t', L('หัวข้อ', 'Subject'), v('t'), 'text', 1); add('status', L('สถานะ', 'Status'), L('เปิด', 'Open')); add('pri', L('ความสำคัญ', 'Priority'), v('pri')); add('sys', L('ระบบ', 'System'), v('sys')); add('cat', L('ประเภทปัญหา', 'Issue Type'), v('cat')); add('who', L('ผู้รับผิดชอบ', 'Assignee'), v('who'));
      K.app().addRecord(c, id); if (o.b) F.ev('ev|' + id, { b: o.b }); w.tanotToast(L('แจ้งปัญหาแล้ว', 'Problem reported'), 'ok');
    }, function (d) { F.wirePhotos(d, o, 1280, 'image/jpeg'); d.querySelector('#rc-t').rows = 3; });
  }
  function put(x, f) { var W1 = rv().iw = rv().iw || {}, k = M.itKey(x), e = Object.assign({}, W1[k]); f(e); if (Object.keys(e).length) W1[k] = e; else delete W1[k]; }
  function take(x, again) {
    var F = w.ReportClient.form(K.app());
    F.dlg(esc(x.t), F.fld('who', L('ผู้รับผิดชอบ', 'Assignee'), x.who, '', 'list="ril-who"') + list('who', 'who'), function (d) { var v = F.val(d, 'who'); if (!v) return L('ใส่ชื่อผู้รับผิดชอบ', 'Enter a name'); put(x, function (e) { if (v === x.who0) { delete e.w; delete e.f; } else { e.w = v; e.f = x.who0; } }); setTimeout(again, 0); }, function (d) { d.querySelector('#rc-who').focus(); });
  }
  function shut(x, again) {
    var F = w.ReportClient.form(K.app()), t = new Date();
    F.dlg(esc(x.t), F.fld('c', L('เวลาที่แก้เสร็จ', 'Fixed at'), loc(t), 'datetime-local', 'max="' + loc(t) + '"') + F.fld('r', L('แก้อย่างไร', 'What was done'), '', 'area'), function (d) {
      var c = at(F.val(d, 'c')), r = F.val(d, 'r'); if (!c || c > new Date() || x.start && c < x.start) return L('ใส่เวลาที่แก้เสร็จ หลังเวลาที่แจ้งและไม่เกินตอนนี้', 'Enter a time after it was reported, now or earlier'); put(x, function (e) { e.c = c.toISOString(); if (r) e.r = r; else delete e.r; }); w.tanotToast(L('ปิดงานแล้ว', 'Ticket closed'), 'ok'); setTimeout(again, 0);
    }, function (d) { d.querySelector('#rc-r').rows = 3; });
  }
  function extra(x) { var q = sl(x), e = x.web; return (x.open === true ? '<p>' + clk(x) + '</p>' : q && q.done && !q.ok ? '<p>' + pill('err', L('ช้า ', '') + lh(q.used - q.target) + L('', ' late')) + '</p>' : '') + (e ? K.kvl([e.w && x.who === e.w && [L('รับงานแล้ว', 'Assigned to'), esc(e.w)], e.c && x.shut && [L('ปิดในเว็บ', 'Closed here'), day(x.end) + ' ' + x.end.toLocaleTimeString(K.loc(), { hour: '2-digit', minute: '2-digit' })], e.r && x.shut && [L('แก้อย่างไร', 'What was done'), esc(e.r)]].filter(Boolean)) : ''); }
  function foot(d, x, detail) {
    var fresh = function () { var y = K.m().rows.filter(function (q) { return q.i === x.i; })[0]; if (y) detail(y); }, btn = function (t, i, c, f) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + c; b.innerHTML = K.ic(i) + t; b.onclick = f; d.querySelector('.dialog-foot').appendChild(b); };
    if (x.open === true) { btn(x.who ? L('เปลี่ยนคนรับ', 'Reassign') : L('รับงาน', 'Assign'), 'user', '', function () { d.close(); take(x, fresh); }); btn(L('ปิดงาน', 'Close'), 'check', ' primary', function () { d.close(); shut(x, fresh); }); }
    else if (x.shut) btn(L('เปิดงานใหม่', 'Reopen'), 'rotate-ccw', '', function () { put(x, function (e) { delete e.c; delete e.r; }); K.changed(); fresh(); });
  }

  /* ── เตือน ── ใช้เวลาไป 75% และ 90% ของเวลาที่ตั้งไว้ · ไม่ได้ตั้งเวลา = 9:00 ของวันก่อนกำหนดเสร็จ
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนงานซ่อมบำรุง */
  var wait = 0;
  function hm(d) { return day(d, false) + ' ' + d.toLocaleTimeString(K.loc(), { hour: '2-digit', minute: '2-digit' }); }
  function alerts() {
    var m = K.m(), who = function (x) { return x.who || nobody(); }, a = M.slaAlerts(m.rows, rv().sla || {}, m.now, K.memo().cal).filter(function (q) { return q.kind === 'fix'; }).map(function (q) { return { id: M.itKey(q.x) + '|' + q.lv, title: (q.lv === 2 ? L('ใกล้เกินเวลามาก: ', 'Almost late: ') : L('ใกล้ครบเวลา: ', 'Due soon: ')) + q.x.t, body: who(q.x) + ' · ' + L('แก้ภายใน ', 'Fix by ') + hm(q.end), url: 'report-dashboard.html', due_at: +q.at, kind: 'push' }; });
    m.rows.forEach(function (x) { if (x.open !== true || !x.due || sl(x)) return; var z = M.plus(x.due, -1); z.setHours(9, 0, 0, 0); if (z > m.now) a.push({ id: M.itKey(x) + '|d', title: L('พรุ่งนี้: ', 'Tomorrow: ') + x.t, body: who(x) + ' · ' + L('กำหนด ', 'Due ') + day(x.due), url: 'report-dashboard.html', due_at: +z, kind: 'push' }); });
    return a.sort(function (p, q) { return p.due_at - q.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'itops' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-it', alerts());
  }
  function act(a, v) {
    if (a === 'new') { report(); return true; } if (a === 'itset') { times(); return true; } if (a === 'itrep') { repList(v); return true; }
    if (a !== 'bell') return false; rv().push = !rv().push;
    if (!rv().push) w.TanotPush.setReminders('report-it', []); else { var n = alerts().length; w.tanotToast(n ? L('ตั้งเตือนแล้ว ' + num(n) + ' ครั้ง', num(n) + ' alerts set') : L('ยังไม่มีเรื่องที่ต้องเตือน', 'Nothing to alert yet'), 'ok'); }
    K.changed(); return true;
  }

  /* ── ไฟล์ตัวอย่างใน "แม่แบบไฟล์" ── */
  function sample(en) {
    var T = function (a, b) { return en ? b : a; }, t = new Date(), D = function (n, h) { return new Date(t.getFullYear(), t.getMonth(), t.getDate() - n, h, 0); }, C = T('ปิดแล้ว', 'Closed'), O = T('เปิด', 'Open'), P = [T('ด่วนมาก', 'Critical'), T('สูง', 'High'), T('ปานกลาง', 'Medium'), T('ต่ำ', 'Low')], N = T('อินเทอร์เน็ต', 'Internet'), Q = T('เครื่องพิมพ์', 'Printer'), B = T('ระบบบัญชี', 'Accounting'), a = T('ผู้ดูแล ก', 'Agent A'), b = T('ผู้ดูแล ข', 'Agent B'), x = T('เชื่อมต่อไม่ได้', 'Cannot connect'), y = T('พิมพ์ไม่ออก', 'Does not print'), z = T('เข้าใช้ไม่ได้', 'Cannot sign in');
    return [T(['เลขที่แจ้ง', 'ระบบ', 'ประเภทปัญหา', 'ความสำคัญ', 'สถานะ', 'วันที่แจ้ง', 'วันที่ปิด', 'ผู้รับผิดชอบ', 'หัวข้อ'], ['Ticket ID', 'System', 'Issue Type', 'Priority', 'Status', 'Opened Date', 'Closed Date', 'Assignee', 'Subject']),
      ['IT-001', N, x, P[1], C, D(24, 9), D(24, 13), a, T('ชั้น 2 ใช้อินเทอร์เน็ตไม่ได้', 'No internet on floor 2')], ['IT-002', Q, y, P[2], C, D(20, 10), D(19, 11), b, T('พิมพ์ใบส่งของไม่ออก', 'Delivery notes do not print')], ['IT-003', N, x, P[1], C, D(12, 14), D(12, 17), a, T('ห้องประชุมต่อ Wi-Fi ไม่ได้', 'No Wi-Fi in the meeting room')], ['IT-004', B, z, P[0], C, D(8, 8), D(8, 10), b, T('เข้าโปรแกรมบัญชีไม่ได้', 'Cannot open the accounting program')], ['IT-005', N, x, P[2], O, D(2, 15), null, a, T('อินเทอร์เน็ตหลุดบ่อย', 'Internet keeps dropping')], ['IT-006', Q, y, P[3], O, D(1, 11), null, null, T('หมึกจาง', 'Print is faint')]];
  }
  w.ReportIt = { sample: sample, secs: secs, bar: bar, act: act, sync: sync, extra: extra, foot: foot, open: open, hot: hot, late: late, clk: clk, reps: reps, rate: function () { return rate(done(K.memo().now)); }, avg: function () { return M.avg(K.memo().now, function (x) { return x.fix; }); } };
})(window);
