/* report-dashboard.safe.js — แบบรายงานความปลอดภัยใน "นำเสนอรายงาน" (window.ReportSafe): ภาพรวม · เหตุการณ์ · การแก้ไข · สถิติ · ตรวจและอบรม (ผลตรวจ/วันหมดอายุ)
   ตัวเลขมาจาก report-dashboard.model.js (safe*) · ไฟล์เดียวมีได้หลายชนิดแถว ดูจากคอลัมน์ "ประเภทรายการ" (ไม่มีคอลัมน์ = ทุกแถวเป็นเหตุการณ์)
   ชื่อผู้บาดเจ็บเป็นข้อมูลสุขภาพ: เห็นได้ในรายละเอียดของเหตุการณ์เท่านั้น ไม่ขึ้นในรายการและไม่ออกฉบับลูกค้า
   แจ้งเหตุจากในเว็บ = เพิ่มแถวในตาราง (app.addRecord) · ปิดงานและรูปก่อน/หลังอยู่ใน rv.client.ev (report-dashboard.client.js)
   สถานะหน้าจอใน state.rv: sb = 'osha' อัตราต่อ 200,000 ชั่วโมง (ไม่มี = ต่อ 1,000,000), push = เตือนเข้าเครื่อง */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, W = w.ReportLaw, L = K.L, esc = K.esc, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, item = W.item, sub = W.sub, SOON = 60;
  K.TERM.ltifr = ['จำนวนครั้งที่บาดเจ็บถึงขั้นหยุดงาน เทียบกับชั่วโมงทำงานของทุกคน (LTIFR)', 'Lost-time injuries against total hours worked (LTIFR)'];
  K.TERM.trir = ['จำนวนครั้งที่ต้องให้แพทย์รักษาหรือหยุดงาน เทียบกับชั่วโมงทำงานของทุกคน (TRIR)', 'Medical-treatment and lost-time cases against total hours worked (TRIR)'];
  K.TERM.sevr = ['จำนวนวันหยุดงานเพราะบาดเจ็บ เทียบกับชั่วโมงทำงานของทุกคน', 'Days lost to injury against total hours worked'];
  K.TERM.near = ['เหตุที่เกือบทำให้บาดเจ็บหรือเสียหาย แจ้งมากช่วยให้แก้ก่อนเกิดจริง', 'An event that almost caused harm. Reporting more of them helps fix hazards early'];
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function xt(k) { return K.memo().xt.filter(function (x) { return x.kd === k; }); }
  function empty() { return K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')); }
  function late(x) { return M.overdue(x, now()); }
  function acts() { return M.safeActs(all(), K.memo().xt); }
  function todo() { return acts().filter(function (x) { return x.open; }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity) || (a.d || 0) - (b.d || 0); }); }
  function lost() { return M.sum(K.memo().now, function (x) { return x.lost; }); }
  function tier(x) { return x.tier == null ? '' : [pill('', L('เกือบเกิดเหตุ', 'Near miss')), pill('', L('ปฐมพยาบาล', 'First aid')), pill('warn', L('พบแพทย์', 'Medical')), pill('err', x.lost ? L('หยุดงาน ' + num(x.lost) + ' วัน', num(x.lost) + ' days lost') : L('หยุดงาน', 'Lost time'))][x.tier]; }
  function base() { return rv().sb === 'osha' ? 200000 : 1000000; }
  function rates() { return M.safeRates(all(), K.memo().xt, base(), now()); }
  function exps() { return M.safeExp(K.memo().xt); }
  function gap(x) { return M.gapDays(x.exp, now()); }
  function expP(x) { var n = gap(x); return n < 0 ? pill('err', L('หมดอายุแล้ว ' + num(-n) + ' วัน', 'Expired ' + num(-n) + ' days ago')) : pill(n <= SOON ? 'warn' : '', n ? L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days') : L('วันนี้', 'Today')); }

  function secs() {
    var m = K.m(), inc = m.rows[0].kd === 'inc', S = inc ? [['ov', L('ภาพรวม', 'Overview')]] : [], k = function (q) { return m.xt.some(function (x) { return x.kd === q; }); };
    if (inc && m.rows.some(function (x) { return x.cause || x.body || x.area || x.lost; })) S.push(['in', L('เหตุการณ์', 'Incidents')]);
    if (M.safeActs(inc ? m.rows : [], m.xt).length) S.push(['fx', L('การแก้ไข', 'Fixes')]);
    if (inc && m.xt.some(function (x) { return x.kd === 'hrs' && x.hrs > 0 && x.d && x.d <= m.now; })) S.push(['rt', L('สถิติ', 'Rates')]);
    if (k('chk')) S.push(['ck', L('ผลตรวจ', 'Inspections'), 'check']);
    if (M.safeExp(m.xt).length) S.push(['ex2', L('วันหมดอายุ', 'Expiry dates'), 'check']);
    return S.length > 1 || !inc ? S : [];
  }

  /* ── แจ้งเหตุ ── */
  function bar(sec) { return (sec === 'ov' || sec === 'in') && K.m().rows[0].kd === 'inc' ? '<div class="rc-bar rc-ed"><button type="button" class="btn" data-a="new">' + K.ic('plus') + L('แจ้งเหตุ', 'Report an incident') + '</button></div>' : ''; }
  var TY = [['0', 'เกือบเกิดเหตุ', 'Near miss'], ['1', 'ปฐมพยาบาล', 'First aid'], ['2', 'รักษาโดยแพทย์', 'Medical treatment'], ['3', 'บาดเจ็บหยุดงาน', 'Lost-time injury'], ['', 'ทรัพย์สินเสียหาย', 'Property damage']];
  function report() {
    var m = K.m(), R = m.roles, F = w.ReportClient.form(K.app()), f = F.fld, o = {}, t = K.iso(now()), inc = m.rows;
    var pick = function (id, k) { var a = K.uniq(inc.map(function (x) { return k === 'who' ? x.who : x[k]; })).slice(0, 60); return a.length ? '<datalist id="rcl-' + id + '">' + a.map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>' : ''; }, ls = function (id) { return 'list="rcl-' + id + '"'; };
    F.dlg(L('แจ้งเหตุ', 'Report an incident'), f('t', L('เกิดอะไรขึ้น', 'What happened'), '', 'area') + '<div class="frow">' + f('d', L('วันที่', 'Date'), t, 'date', 'max="' + t + '"') + f('area', L('ที่ไหน', 'Where'), '', '', ls('area')) + '</div>' +
      '<div class="field"><label for="rc-ty">' + L('ระดับ', 'Level') + '</label><select class="select" id="rc-ty"><option value="">' + L('เลือก', 'Choose') + '</option>' + TY.map(function (q, i) { return '<option value="' + (i + 1) + '">' + L(q[1], q[2]) + '</option>'; }).join('') + '</select></div>' + F.photo('b', L('รูป', 'Photo')) +
      '<details class="disclosure"><summary>' + L('รายละเอียดเพิ่ม', 'More details') + '</summary><div class="disclosure-body stack"><div class="frow">' + f('dept', L('แผนก', 'Department'), '', '', ls('dept')) + f('cause', L('สาเหตุ', 'Cause'), '', '', ls('cause')) + '</div><div class="frow">' + f('per', L('ผู้บาดเจ็บ', 'Injured person'), '') + f('lost', L('วันหยุดงาน', 'Days lost'), '', 'number', 'min="0" step="1" inputmode="numeric"') + '</div>' + f('fix', L('การแก้ไข', 'Fix'), '') + '<div class="frow">' + f('who', L('ผู้รับผิดชอบ', 'Responsible'), '', '', ls('who')) + f('due', L('กำหนดแก้ไข', 'Fix due'), '', 'date') + '</div></div></details>' + pick('area', 'area') + pick('dept', 'dept') + pick('cause', 'cause') + pick('who', 'who'),
    function (d) {
      var v = function (k) { return F.val(d, k); }, ty = TY[v('ty') - 1], dt = v('d') && M.date(v('d')), lost = v('lost');
      if (!v('t')) return L('ใส่ว่าเกิดอะไรขึ้น', 'Say what happened'); if (!dt || dt > now()) return L('ใส่วันที่เกิดเหตุ ไม่เกินวันนี้', 'Enter a date, today or earlier'); if (!ty) return L('เลือกระดับของเหตุ', 'Choose a level'); if (lost && !(+lost >= 0)) return L('วันหยุดงานต้องเป็นตัวเลข', 'Days lost must be a number');
      /* ใช้คำที่ไฟล์ใช้อยู่แล้วสำหรับระดับเดียวกัน ไม่งั้นกราฟตามประเภทจะแยกเป็นสองแท่ง */
      var old = ty[0] !== '' && inc.filter(function (x) { return x.tier === +ty[0] && x.dim.ty; })[0], c = [], add = function (r, l, val, type, id) { if (val !== '' && val != null) c.push({ key: R[r] && R[r].key, label: l, type: type, value: val, id: id }); };
      add('start', L('วันที่เกิดเหตุ', 'Incident Date'), dt, 'date', 1); add('t', L('รายละเอียด', 'Description'), v('t'), 'text', 1); add('ty', L('ประเภทเหตุการณ์', 'Incident Type'), old && M.safeTier(old.dim.ty) === old.tier ? old.dim.ty : L(ty[1], ty[2])); add('status', L('สถานะ', 'Status'), L('เปิด', 'Open'));
      add('area', L('จุดเกิดเหตุ', 'Location'), v('area')); add('dept', L('แผนก', 'Department'), v('dept')); add('cause', L('สาเหตุ', 'Cause'), v('cause')); add('per', L('ผู้บาดเจ็บ', 'Injured Person'), v('per')); add('lost', L('จำนวนวันหยุดงาน', 'Lost Days'), lost === '' ? '' : +lost, 'number');
      add('fix', L('การแก้ไข', 'Corrective Action'), v('fix')); add('who', L('ผู้รับผิดชอบ', 'Responsible'), v('who')); add('due', L('กำหนดแก้ไข', 'Due Date'), v('due') ? M.date(v('due')) : '', 'date');
      var id = Date.now().toString(36); K.app().addRecord(c, id); if (o.b) F.ev('ev|' + id, { b: o.b }); w.tanotToast(L('เพิ่มเหตุแล้ว', 'Incident added'), 'ok');
    }, function (d) { F.wirePhotos(d, o, 1280, 'image/jpeg'); d.querySelector('#rc-t').rows = 3; });
  }

  /* ── ภาพรวม ── */
  function ali(x) { return item(x, esc(x.kd === 'inc' && x.fix || x.t), sub([esc(x.of ? x.of.t : x.kd === 'inc' && x.fix ? x.t : x.dept), esc(x.who)]), x.due ? W.left({ d: x.due }) : pill('', L('ไม่มีกำหนด', 'No due date'))); }
  var todo0 = K.CARD.todo;
  K.CARD.todo = function () {
    var m = K.m(); if (m.tpl !== 'safety') return todo0(); if (!M.safeActs(m.rows, m.xt).length) return null; var o = todo();
    return [8, L(m.spec.todo) + tag(o.length), scr(o.map(ali), 6) || K.none(L('แก้ครบแล้ว', 'All fixed'))];
  };

  /* ── เหตุการณ์ ── */
  function ili(x) { return item(x, esc(x.t), sub([x.d ? day(x.d) : '', esc(x.area || x.dept)]), tier(x)); }
  function by(r, f) { return K.per1(r, f).map(function (q) { var l = M.sum(q.r, function (x) { return x.lost; }); return { k: q.k, v: q.r.length, sub: l ? L('หยุดงาน ' + num(l) + ' วัน', num(l) + ' days lost') : '' }; }); }
  K.SEC['in'] = function () {
    var r = K.memo().now.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); }), c = by(r, function (x) { return x.cause; }), ar = by(r, function (x) { return x.area; }), bd = by(r, function (x) { return x.body; }), n = function (t) { return r.filter(function (x) { return x.tier === t; }).length; }, has = function (t) { return K.m().rows.some(function (x) { return x.tier === t; }); };
    var rp = K.per1(r, function (x) { return x.cause && x.area ? x.cause + ' · ' + x.area : ''; }).filter(function (q) { return q.r.length > 1; });
    return K.strip([has(3) && [L('ถึงขั้นหยุดงาน', 'Lost-time cases'), num(n(3)), L('ครั้ง', 'events'), '', n(3) ? 'bad' : ''], K.m().roles.lost && [L('วันหยุดงานรวม', 'Days lost'), num(lost()), L('วัน', 'days'), '', lost() ? 'bad' : ''], has(0) && [L('เกือบเกิดเหตุ', 'Near misses'), num(n(0)), L('ครั้ง', 'events'), '', '', K.tip('near')], K.m().roles.cause && K.m().roles.area && [L('เกิดซ้ำที่เดิม', 'Repeated'), num(rp.length), L('จุด', 'spots'), '', rp.length ? 'bad' : '']]) +
      K.grid([[c.length ? 7 : 12, L('เหตุการณ์ล่าสุด', 'Latest incidents') + tag(r.length), scr(r.map(ili), 7) || empty()],
        c.length && [5, L('สาเหตุ', 'Cause'), K.plain(c)],
        rp.length && [6, L('เกิดซ้ำที่เดิมด้วยสาเหตุเดิม', 'Same cause, same place'), K.plain(rp.map(function (q) { return { k: q.k, v: q.r.length }; })), '', '', 1],
        ar.length && [6, L('จุดที่เกิดเหตุ', 'Where it happened'), K.plain(ar), '', '', 1], bd.length && [6, L('ส่วนที่บาดเจ็บ', 'Injured part'), K.plain(bd), '', '', 1]]);
  };

  /* ── การแก้ไข ── */
  K.SEC.fx = function () {
    var A = acts(), o = todo(), l = o.filter(late), d = A.filter(function (x) { return x.open === false && x.end; }), od = d.filter(function (x) { return x.due; }), ok = od.filter(function (x) { return x.end <= M.dayEnd(x.due); }).length, nb = all().filter(function (x) { return x.bare && x.open !== false; }).sort(function (a, b) { return (b.tier || 0) - (a.tier || 0) || (b.d || 0) - (a.d || 0); }), g = K.per1(o, function (x) { return x.who; });
    return K.strip([[L('เลยกำหนด', 'Overdue'), num(l.length), L('เรื่อง', 'items'), '', l.length ? 'bad' : ''], [L('แก้เสร็จแล้ว', 'Fixed'), num(A.length - o.length), L('จาก ', 'of ') + num(A.length)], od.length && [L('เสร็จทันกำหนด', 'Fixed on time'), num(100 * ok / od.length), '%', num(ok) + L(' จาก ', ' of ') + num(od.length)], all().some(function (x) { return x.bare != null; }) && [L('ยังไม่มีการแก้ไข', 'No fix planned'), num(nb.length), L('เหตุการณ์', 'incidents'), '', nb.length ? 'bad' : '']]) +
      K.grid([[nb.length || g.length ? 7 : 12, L('ที่ต้องแก้', 'To fix') + tag(o.length) + X.bell(), scr(o.map(ali), 7) || K.none(L('แก้ครบแล้ว', 'All fixed'))],
        nb.length && [5, L('เหตุการณ์ที่ยังไม่มีการแก้ไข', 'Incidents with no fix planned') + tag(nb.length), scr(nb.map(ili), 7)],
        g.length && [nb.length ? 12 : 5, L('งานในมือแต่ละคน', 'Open items each'), K.plain(g.map(function (q) { var n = q.r.filter(late).length; return { k: q.k, v: q.r.length, sub: n ? '<span class="bad">' + L('เลยกำหนด ' + num(n), num(n) + ' overdue') + '</span>' : '' }; })), '', '', nb.length ? 1 : 0]]);
  };

  /* ── สถิติ ── */
  function rcols() { var a = rates(); return a && [['lr', L('อัตราบาดเจ็บหยุดงาน', 'Lost-time rate'), 'ltifr', a.l, L('ครั้ง', 'cases')]].concat(K.m().rows.some(function (x) { return x.tier === 2; }) ? [['rr', L('อัตราบาดเจ็บที่พบแพทย์', 'Recordable rate'), 'trir', a.r, L('ครั้ง', 'cases')]] : [], K.m().roles.lost ? [['daysr', L('อัตราวันหยุดงาน', 'Severity rate'), 'sevr', a.days, L('วัน', 'days')]] : []); }
  function per() { return base() === 200000 ? L('ต่อ 200,000 ชั่วโมงทำงาน', 'per 200,000 hours worked') : L('ต่อ 1 ล้านชั่วโมงทำงาน', 'per 1 million hours worked'); }
  function span(a) { return K.bLabel({ u: 'm', from: a.m[a.m.length - 1].d }, 1) + (a.n > 1 ? ' – ' + K.bLabel({ u: 'm', from: a.m[0].d }, 1) : ''); }
  K.SEC.rt = function () {
    var a = rates(), C = rcols(), lo = K.m().roles.lost; if (!a) return '<div class="card">' + empty() + '</div>';
    return K.strip(C.map(function (c) { var p = a.p && a.p[c[0]], v = a[c[0]], z = p == null ? null : v - p; return [c[1], num(v, 2), '', z == null ? num(c[3]) + ' ' + c[4] : Math.abs(z) < .005 ? L('เท่ากับ 12 เดือนก่อน', 'Same as the 12 months before') : L('12 เดือนก่อน ', '12 months before: ') + num(p, 2), z > .005 ? 'bad' : z < -.005 ? 'good' : '', K.tip(c[2])]; }).concat([[L('ชั่วโมงทำงาน', 'Hours worked'), big(a.h), L('ชม.', 'h'), num(a.n) + L(' เดือน', ' months')]])) +
      K.grid([[12, L('แต่ละเดือน', 'By month') + ' ' + span(a), '<div class="segmented rl-sg" role="group" aria-label="' + L('ฐานของอัตรา', 'Rate base') + '">' + [['', L('ต่อ 1 ล้านชั่วโมง', 'Per 1 million hours')], ['osha', L('ต่อ 200,000 ชั่วโมง', 'Per 200,000 hours')]].map(function (q) { return '<button type="button" data-a="sb" data-val="' + q[0] + '" aria-pressed="' + ((rv().sb || '') === q[0]) + '">' + q[1] + '</button>'; }).join('') + '</div><div class="rv-x"><table class="rv-slt rf-t"><thead><tr><th></th><th>' + L('ชั่วโมงทำงาน', 'Hours') + '</th><th>' + L('หยุดงาน (ครั้ง)', 'Lost-time cases') + '</th>' + (lo ? '<th>' + L('วันหยุดงาน', 'Days lost') + '</th>' : '') + '</tr></thead><tbody>' +
        a.m.map(function (q) { return '<tr><th scope="row">' + K.bLabel({ u: 'm', from: q.d }, 1) + '</th><td>' + num(q.h) + '</td><td' + (q.l ? ' class="bad"' : '') + '>' + num(q.l) + '</td>' + (lo ? '<td>' + num(q.days) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>']]);
  };

  /* ── ตรวจและอบรม ── */
  /* กล่องนับมีประโยชน์เมื่อมีชื่อที่เกิดมากกว่าหนึ่งครั้ง ไม่งั้นซ้ำกับรายการข้างๆ */
  function many(g) { return g.length && g[0].r.length > 1 ? g : []; }
  K.SEC.ck = function () {
    var r = K.rng(), a = xt('chk').filter(function (x) { return !r || M.inRange(x, r); }).sort(function (p, q) { return (q.d || 0) - (p.d || 0); }), j = a.filter(function (x) { return x.ok != null; }), f = j.filter(function (x) { return !x.ok; }), g = many(K.per1(f, function (x) { return x.t; }));
    return K.strip([[L('ตรวจแล้ว', 'Inspections'), num(a.length), L('ครั้ง', 'times')], j.length && [L('ผ่าน', 'Passed'), num(100 * (j.length - f.length) / j.length), '%', num(j.length - f.length) + L(' จาก ', ' of ') + num(j.length)], j.length && [L('ไม่ผ่าน', 'Failed'), num(f.length), L('ครั้ง', 'times'), '', f.length ? 'bad' : '']]) +
      K.grid([[g.length ? 7 : 12, L('ผลตรวจล่าสุด', 'Latest inspections') + tag(a.length), scr(a.map(function (x) { return item(x, esc(x.t), sub([x.d ? day(x.d) : '', esc(x.dept || x.who)]), x.ok == null ? '' : x.ok ? pill('ok', L('ผ่าน', 'Passed')) : pill('err', L('ไม่ผ่าน', 'Failed'))); }), 7) || empty()], g.length && [5, L('รายการที่ไม่ผ่าน', 'What failed'), K.plain(g.map(function (q) { return { k: q.k, v: q.r.length }; }))]]);
  };
  function eli(x) { return item(x, esc(x.t), sub([esc(x.per || x.who), esc(x.dept)]) || day(x.exp), expP(x)); }
  K.SEC.ex2 = function () {
    var a = exps(), o = a.filter(function (x) { return gap(x) < 0; }), s = a.filter(function (x) { return gap(x) >= 0 && gap(x) <= SOON; }), g = many(K.per1(o.concat(s), function (x) { return x.t; }));
    return K.strip([[L('หมดอายุแล้ว', 'Expired'), num(o.length), L('รายการ', 'items'), '', o.length ? 'bad' : ''], [L('หมดใน ' + SOON + ' วัน', 'Within ' + SOON + ' days'), num(s.length), L('รายการ', 'items')], [L('ยังใช้ได้', 'Valid'), num(a.length - o.length), L('จาก ', 'of ') + num(a.length)]]) +
      K.grid([[g.length ? 7 : 12, L('ต้องต่ออายุ', 'To renew') + tag(a.length) + X.bell(), scr(a.map(eli), 8) || empty()], g.length && [5, L('หมดอายุหรือใกล้หมด', 'Expired or expiring'), K.plain(g.map(function (q) { return { k: q.k, v: q.r.length }; }))]]);
  };

  /* ── รายละเอียด ── */
  function extra(x) {
    if (x.of) return W.sec(L('เหตุการณ์', 'Incident'), ili(x.of)); if (x.kd === 'exp' && x.exp) return '<p>' + expP(x) + '</p>'; if (x.kd !== 'inc') return '';
    return (x.tier == null ? '' : ' ' + tier(x)) + W.sec(L('การแก้ไข', 'Fixes'), x.acts.map(function (a) { return item(a, esc(a.t), sub([esc(a.who)]), a.open ? a.due ? W.left({ d: a.due }) : pill('', L('ไม่มีกำหนด', 'No due date')) : pill('ok', L('เสร็จแล้ว', 'Done'))); }).join(''));
  }

  /* ── เตือน ── งานแก้ไข 7 วันและ 1 วันก่อนครบกำหนด · ของหมดอายุ 30 วันและ 7 วันก่อน เวลา 9:00
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนกฎหมาย */
  var wait = 0;
  function alerts() {
    var m = K.m(), o = [], add = function (x, d, q, b) { q.forEach(function (n) { var z = M.plus(d, -n); z.setHours(9, 0, 0, 0); if (z > now()) o.push({ id: x.i + '|' + n, title: L(n === 1 ? 'พรุ่งนี้: ' : 'อีก ' + n + ' วัน: ', n === 1 ? 'Tomorrow: ' : 'In ' + n + ' days: ') + x.t, body: sub([b, day(d)]), url: 'report-dashboard.html', due_at: +z, kind: 'push' }); }); };
    M.safeActs(m.rows, m.xt).forEach(function (x) { if (x.open && x.due) add(x, x.due, [7, 1], L('ครบกำหนดแก้ไข', 'Fix due')); }); M.safeExp(m.xt).forEach(function (x) { add(x, x.exp, [30, 7], L('หมดอายุ', 'Expires')); });
    return o.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'safety' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-safety', alerts());
  }
  function act(a, v) {
    if (a === 'new') { report(); return true; }
    if (a === 'sb') { if (v) rv().sb = v; else delete rv().sb; }
    else if (a === 'bell') { rv().push = !rv().push; if (!rv().push) w.TanotPush.setReminders('report-safety', []); else { var c = alerts().length; w.tanotToast(c ? L('ตั้งเตือนแล้ว ' + num(c) + ' ครั้ง', num(c) + ' alerts set') : L('ยังไม่มีวันที่ต้องเตือน', 'No upcoming date to alert'), 'ok'); } }
    else return false;
    K.changed(); return true;
  }
  w.ReportSafe = { secs: secs, bar: bar, act: act, sync: sync, extra: extra, todo: todo, late: late, rates: rates, rcols: rcols, per: per, span: span, tier: tier, exps: function () { return exps().filter(function (x) { return gap(x) <= SOON; }); }, expP: expP };
})(window);
