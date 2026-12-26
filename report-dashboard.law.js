/* report-dashboard.law.js — แบบรายงานกฎหมายใน "นำเสนอรายงาน" (window.ReportLaw): ภาพรวม · ขั้นตอนคดี · นัดและกำหนด · เงิน · ทีม (+ การเดินทาง)
   ตัวเลขมาจาก report-dashboard.model.js (lawLink ผูกแถวย่อยเข้ากับคดีด้วยเลขคดี) · ไฟล์เดียวมีได้หลายชนิดแถว ดูจากคอลัมน์ "ประเภทรายการ" (ไม่มีคอลัมน์ = ทุกแถวเป็นคดี)
   กำหนดยื่นและอายุความใช้วันที่จากไฟล์เท่านั้น ห้ามคำนวณเอง · สถานะหน้าจอใน state.rv: lm = เดือนในปฏิทิน 'ปปปป-ดด', ld = วันที่เลือก, push = เตือนเข้าเครื่อง, dv = court|cal, cd = วันไปศาลที่ดูอยู่
   ข้อมูลที่ผู้ใช้จด: rv.hr = ห้อง/ของที่ต้องเตรียม/ผลของนัด (รูปแบบอยู่ที่ lawNotes ใน model), rv.tel = { ลูกความ: เบอร์ } */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, L = K.L, esc = K.esc, ic = K.ic, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, B = X.B;
  Object.assign(K.TERM, {
    owe: ['ยอดที่วางบิลแล้วแต่ยังไม่ได้รับเงิน', 'Billed but not paid yet'],
    wip: ['งานที่ทำไปแล้วแต่ยังไม่ได้วางบิล', 'Work done but not billed yet'],
    lbud: ['ยอดที่วางบิลแล้วรวมกับงานที่ยังไม่วางบิล เทียบกับงบของคดี', 'Billed plus unbilled work, against the budget of the matter'],
    trust: ['เงินที่ลูกความฝากไว้ใช้จ่ายในคดี', 'Money the client left with the firm for case expenses'],
    lplan: ['นับจากวันที่เปิดคดีรวมกับจำนวนวันตามแผนของทุกขั้นจนถึงขั้นนี้', 'Open date plus the planned days of every step up to this one']
  });
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function sub(a) { return a.filter(Boolean).join(' · '); }
  function has(f) { return K.m().rows.some(f); }
  function xt(k) { return K.memo().xt.filter(function (x) { return x.kd === k; }); }
  function open(x) { return x.open !== false; }
  function key(a) { return '<div class="rv-key">' + a.map(function (q) { return '<span><i class="' + q[0] + '"></i>' + q[1] + '</span>'; }).join('') + '</div>'; }
  function kind(k) { return L({ hear: ['นัดศาล', 'Hearing'], dl: ['กำหนดยื่น', 'Filing deadline'], lim: ['ครบอายุความ', 'Limitation date'], task: ['งานที่ต้องทำ', 'To do'] }[k]); }
  function left(q) { var n = M.gapDays(q.d, now()); return q.done ? pill('', L('ผ่านแล้ว', 'Past')) : n < 0 ? pill('err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')) : pill(n <= 7 ? 'warn' : '', n ? L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days') : L('วันนี้', 'Today')); }
  function item(x, b, s, end) { return '<button type="button" class="rv-li list-row" data-row="' + x.i + '"' + (x.kd === 'case' || x.kd === 'risk' ? '' : ' data-xt') + '><span class="grow"><b>' + b + '</b><small>' + s + '</small></span>' + end + '</button>'; }
  function hm(d) { return d.getHours() || d.getMinutes() ? ' ' + d.toLocaleTimeString(K.loc(), { hour: '2-digit', minute: '2-digit' }) : ''; }
  /* แถวของวันนัด: แถวย่อยใช้ชื่อเรื่องนำ · วันที่จากแถวคดีใช้ชื่อคดีนำ */
  function dli(q, inCase) { var kid = q.x !== q.c, nm = kid ? q.x.t || kind(q.k) : inCase ? kind(q.k) : q.c.t; return item(q.x, esc(nm), sub([inCase ? '' : kid ? esc(q.c.t) : kind(q.k), day(q.d, q.d.getFullYear() !== now().getFullYear() ? undefined : false) + hm(q.d)]), left(q)); }
  function todo() { return M.lawDates(all()).filter(function (q) { return !q.done; }); }

  function secs() {
    var S = [['ov', L('ภาพรวม', 'Overview')]], m = K.m();
    if (m.stages.length || has(function (x) { return x.hold; })) S.push(['st', L('ขั้นตอนคดี', 'Case steps')]);
    if (m.lawDated) S.push(['dt', L('นัดและกำหนด', 'Dates')]);
    if (has(function (x) { return x.billed || x.wip || x.exp || x.trust != null || x.budget; })) S.push(['lmo', L('เงิน', 'Money')]);
    if (has(function (x) { return x.who; })) S.push(['lpp', L('ทีม', 'Team'), 'res']);
    if (m.rows.concat(m.xt).some(function (x) { return x.tv || x.km; })) S.push(['tr', L('การเดินทาง', 'Travel'), 'res']);
    return S.length > 1 ? S : [];
  }

  /* ── ภาพรวม ── */
  var todo0 = K.CARD.todo;
  K.CARD.todo = function () {
    if (K.m().tpl !== 'legal' || !K.m().lawDated) return todo0();
    var a = todo(); return [7, L(K.m().spec.todo) + tag(a.length), scr(a.map(function (q) { return dli(q); })) || K.none(L('ไม่มีนัดหรือกำหนดที่รออยู่', 'No upcoming dates'))];
  };
  function why(r) {
    var n = r[2];
    return { miss: L('เลยกำหนดมา ' + num(n) + ' วัน', num(n) + ' days past a deadline'), plan: L('ช้ากว่าแผน ' + num(n) + ' วัน', num(n) + ' days behind plan'), over: L('เกินงบ ' + num(n) + '%', num(n) + '% over budget'), owe: L('บิลเลยกำหนด ' + B(n), B(n) + ' overdue'),
      trust: L('เงินทดรองหมด', 'Client funds used up'), near: L('ใช้งบไป ' + num(n) + '%', num(n) + '% of budget used'), quiet: L('ยังไม่มีนัดถัดไป', 'No next date') }[r[0]];
  }
  K.CARD.watch = function () {
    var a = all().map(function (c) { return [c, M.lawWatch(K.m(), c)]; }).filter(function (q) { return q[1].length; }).sort(function (p, q) { return q[1][0][1] - p[1][0][1] || q[1].length - p[1].length || q[1][0][2] - p[1][0][2]; });
    if (!a.length) return null;
    return [5, L('คดีที่ต้องดู', 'Matters to look at') + tag(a.length), scr(a.map(function (q) { return item(q[0], esc(q[0].t), q[1].slice(0, 2).map(why).join(' · '), '<i class="rv-lv ' + (q[1][0][1] > 1 ? 'err' : 'warn') + '" role="img" aria-label="' + (q[1][0][1] > 1 ? L('เร่งด่วน', 'Urgent') : L('ควรดู', 'Check')) + '"></i>'); }))];
  };

  /* ── ขั้นตอนคดี ── */
  K.SEC.st = function () {
    var m = K.m(), o = all().filter(open), pl = o.filter(function (x) { return x.late != null; }), lt = pl.filter(function (x) { return x.late > 0; }).sort(function (a, b) { return b.late - a.late; }), wt = o.filter(function (x) { return x.at != null && x.since; }).map(function (x) { return [x, M.gapDays(now(), x.since)]; }).sort(function (a, b) { return b[1] - a[1]; });
    var hd = K.per1(o, function (x) { return x.hold; }), tm = M.stepTimes(m, all()), mx = Math.max.apply(null, tm.map(function (q) { return Math.max(q.avg, q.plan || 0); }).concat(1)), nm = function (x) { return esc(x.steps[x.at].s.n + '. ' + x.steps[x.at].s.l); }, st = K.CARD.stages();
    return K.strip([pl.length && [L('ช้ากว่าแผน', 'Behind plan'), num(lt.length), L('คดี', 'matters'), L('จาก ', 'of ') + num(pl.length), lt.length ? 'bad' : '', K.tip('lplan')], wt.length && [L('อยู่ขั้นเดิมนานสุด', 'Longest at one step'), num(wt[0][1]), L('วัน', 'days'), esc(wt[0][0].t)], hd.length && [L('รอคนอื่นอยู่', 'Waiting on someone'), num(M.sum(hd, function (q) { return q.r.length; })), L('คดี', 'matters')]]) +
      K.grid([st && (st[0] = 6, st), wt.length && [6, lt.length ? L('คดีที่ช้ากว่าแผน', 'Behind plan') + tag(lt.length) : L('อยู่ขั้นนี้มานานสุด', 'Longest at the current step') + tag(wt.length), scr(lt.length ? lt.map(function (x) { return item(x, esc(x.t), nm(x), pill('err', L('ช้า ' + num(x.late) + ' วัน', num(x.late) + ' days late'))); }) : wt.map(function (q) { return item(q[0], esc(q[0].t), nm(q[0]), pill('', num(q[1]) + L(' วัน', ' days'))); }), 6)],
        hd.length && [6, L('รอใครอยู่', 'Who they are waiting on'), '<div class="rv-bars">' + scr(hd.map(function (q) { return K.row(q.k, num(q.r.length) + L(' คดี', ''), 100 * q.r.length / hd[0].r.length); }), 7) + '</div>', '', '', st ? 1 : 0],
        tm.length && [hd.length ? 6 : 12, L('เวลาจริงของแต่ละขั้น (วัน)', 'Actual time per step (days)'), (tm.some(function (q) { return q.plan != null; }) ? key([['sq c1', L('เฉลี่ยจริง', 'Actual average')], ['mk', L('แผน', 'Plan')]]) : '') + '<div class="rv-bars">' + scr(tm.map(function (q) { var o = q.plan != null && Math.round(q.avg) > Math.round(q.plan); return K.row(q.s.n + '. ' + q.s.l, num(q.avg), 100 * q.avg / mx, { mark: q.plan == null ? null : 100 * q.plan / mx, cls: o ? 'bad' : '', bar: o ? 'er' : '' }); }), 7) + '</div>', '', '', 1]]);
  };

  /* ── นัดและกำหนด ── */
  function cal(D) {
    var a = /^\d{4}-\d{2}$/.test(rv().lm || '') ? rv().lm.split('-') : [now().getFullYear(), now().getMonth() + 1], f = new Date(+a[0], a[1] - 1, 1), at = {}, h = '', ym = function (n) { return K.iso(new Date(f.getFullYear(), f.getMonth() + n, 1)).slice(0, 7); };
    D.forEach(function (q) { var k = K.iso(q.d); (at[k] = at[k] || []).push(q); });
    for (var i = 0; i < (f.getDay() + 6) % 7; i++) h += '<span></span>';
    for (var d = new Date(f); d.getMonth() === f.getMonth(); d = M.plus(d, 1)) {
      var k = K.iso(d), z = at[k] || [], o = K.offDay(d), c = (o ? o === 1 ? 'we' : 'hol' : '') + (k === K.iso(now()) ? ' nw' : ''), t = day(d) + (o && o !== 1 ? ' ' + L(o) : '') + (z.length ? ' ' + num(z.length) + L(' เรื่อง', ' items') : '');
      var dot = z.slice(0, 3).map(function (q) { return '<i class="' + (q.done ? 'dn' : q.late ? 'er' : q.k === 'hear' ? 'c1' : 'c2') + '"></i>'; }).join('');
      h += z.length ? '<button type="button" class="tile ' + c + '" data-a="ld" data-val="' + k + '" aria-pressed="' + (rv().ld === k) + '" aria-label="' + esc(t) + '"><b>' + d.getDate() + '</b><em>' + dot + '</em></button>' : '<span class="' + c + '" title="' + esc(t) + '">' + d.getDate() + '</span>';
    }
    var wd = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<small>' + new Date(2024, 0, n).toLocaleDateString(K.loc(), { weekday: K.loc() === 'th-TH' ? 'narrow' : 'short' }) + '</small>'; }).join('');
    var nv = function (n, i, l) { return '<button type="button" class="btn ghost icon sm" data-a="lm" data-val="' + ym(n) + '" aria-label="' + l + '">' + ic(i) + '</button>'; };
    return '<div class="rv-pmn rv-mon">' + nv(-1, 'chevron-left', L('เดือนก่อน', 'Previous month')) + '<b>' + f.toLocaleDateString(K.loc(), { month: 'long', year: 'numeric' }) + '</b>' + nv(1, 'chevron-right', L('เดือนถัดไป', 'Next month')) + '</div><div class="rv-mg">' + wd + h + '</div>' + key([['dt c1', L('นัดศาล', 'Hearing')], ['dt c2', L('กำหนดและงาน', 'Deadline, to do')], ['dt er', L('เลยกำหนด', 'Overdue')], ['sq hol', L('วันหยุด', 'Holiday')]]);
  }
  /* ── วันไปศาล: หนึ่งวันต่อหน้า เวลา ศาล ห้อง ของที่ต้องเตรียม ── */
  var RES = { ok: ['เสร็จตามนัด', 'Done as set'], post: ['เลื่อน', 'Postponed'], deal: ['ตกลงกันได้', 'Settled'] };
  function hears() { return M.lawDates(all()).filter(function (q) { return q.k === 'hear'; }); }
  function byKey(k) { return M.lawDates(K.m().rows).filter(function (q) { return q.nk === k; })[0]; }
  function hname(q) { return q.x !== q.c && q.x.t || kind(q.k); }
  function gear(q) { return q.e.it || String(q.x.bring || '').split(/[\n;,•]+/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function tel(q) { return (rv().tel || {})[q.c.client] || q.x.tel || q.c.tel || ''; }
  function isPast(q) { return M.gapDays(q.d, now()) <= 0; }
  function note(q) { var H = rv().hr = rv().hr || {}, e = H[q.nk] = H[q.nk] || {}; e.c = M.lawId(q.c); e.k = q.k; e.t = q.x === q.c ? '' : q.x.t; e.d = K.iso(q.d); return e; }
  function court(q) {
    var e = q.e, it = gear(q), ok = e.ok || {}, n = it.filter(function (s) { return ok[s]; }).length, rm = e.rm || q.x.room, ct = q.x.court || q.c.court, no = q.c.nid ? '' : q.c.id, ph = tel(q), t = hm(q.d).trim(), k = esc(q.nk);
    var kv = [ct && [L('ศาล', 'Court'), ct], rm && [L('ห้องพิจารณา', 'Courtroom'), rm], no && [L('เลขคดี', 'Case no.'), no], q.c.client && [L('ลูกความ', 'Client'), q.c.client]].filter(Boolean);
    return '<section class="card rl-ct"><div class="rl-tm"><b>' + (t || esc(hname(q))) + '</b>' + (e.r ? '' : '<button type="button" class="btn ghost sm" data-a="prep" data-val="' + k + '">' + L('แก้', 'Edit') + '</button>') + '</div>' + (t ? '<h3>' + esc(hname(q)) + '</h3>' : '') + '<button type="button" class="btn ghost sm rl-case" data-row="' + q.c.i + '">' + esc(q.c.t) + ic('chevron-right') + '</button>' +
      (kv.length ? '<dl class="rl-kv">' + kv.map(function (p) { return '<div><dt>' + p[0] + '</dt><dd>' + esc(p[1]) + '</dd></div>'; }).join('') + '</dl>' : '') +
      (e.r ? '<div class="rl-sh"><span>' + L('ผลของนัด', 'Result') + '</span><span>' + L(RES[e.r]) + '</span></div>' + (e.o ? '<p class="rl-o">' + esc(e.o) + '</p>' : '')
        : it.length ? '<div class="rl-sh"><span>' + L('สิ่งที่ต้องเตรียม', 'To bring') + '</span><span>' + (n === it.length ? L('พร้อมครบ', 'All ready') : L('พร้อม ' + num(n) + ' จาก ' + num(it.length), num(n) + ' of ' + num(it.length) + ' ready')) + '</span></div>' + it.map(function (s) { return '<label class="check' + (ok[s] ? ' on' : '') + '"><input type="checkbox" data-a="ck" data-val="' + k + '::' + esc(s) + '"' + (ok[s] ? ' checked' : '') + '> ' + esc(s) + '</label>'; }).join('') : '') +
      '<div class="rl-ac">' + (isPast(q) ? '<button type="button" class="btn' + (e.r ? '' : ' primary') + '" data-a="res" data-val="' + k + '">' + ic('notebook-pen') + (e.r ? L('แก้ผลของนัด', 'Edit result') : L('บันทึกผล', 'Record result')) + '</button>' : !it.length ? '<button type="button" class="btn" data-a="prep" data-val="' + k + '">' + ic('list-checks') + L('เตรียมตัว', 'Prepare') + '</button>' : '') +
      (ct && !q.done ? '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ct) + '">' + ic('map-pin') + L('นำทาง', 'Directions') + '</a>' : '') + (ph ? '<a class="btn" href="tel:' + esc(ph.replace(/[^\d+]/g, '')) + '">' + ic('phone') + L('โทรหาลูกความ', 'Call client') + '</a>' : '') + '</div></section>';
  }
  function dayView(H) {
    var D = K.uniq(H.map(function (q) { return K.iso(q.d); })), t = K.iso(now()), up = D.filter(function (d) { return d >= t; })[0], cur = D.indexOf(rv().cd) >= 0 ? rv().cd : up || D[D.length - 1], i = D.indexOf(cur), z = H.filter(function (q) { return K.iso(q.d) === cur; }), d = M.date(cur), n = M.gapDays(d, now()), o = K.offDay(d);
    var nv = function (v, c, l) { return '<button type="button" class="btn ghost icon" data-a="cd" data-val="' + (v || '') + '"' + (v ? '' : ' disabled') + ' aria-label="' + l + '">' + ic(c) + '</button>'; };
    return '<div class="rl-dy">' + nv(D[i - 1], 'chevron-left', L('วันไปศาลก่อนหน้า', 'Previous court day')) + '<div><b>' + d.toLocaleDateString(K.loc(), { weekday: 'long' }) + ' ' + day(d) + '</b><small>' + sub([n === 0 ? L('วันนี้', 'Today') : n === 1 ? L('พรุ่งนี้', 'Tomorrow') : n > 0 ? L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days') : L(num(-n) + ' วันก่อน', num(-n) + ' days ago'), o && o !== 1 ? L(o) : z.length > 1 ? L('ไปศาล ' + num(z.length) + ' นัด', num(z.length) + ' hearings') : '']) + '</small></div>' + nv(D[i + 1], 'chevron-right', L('วันไปศาลถัดไป', 'Next court day')) + '</div><div class="rl-g">' + z.map(court).join('') + '</div>';
  }
  function ckb(id, l, on) { return '<label class="check"><input type="checkbox" id="rm-' + id + '"' + (on ? ' checked' : '') + '> ' + l + '</label>'; }
  function prepDlg(q) {
    var F = X.fld, it = gear(q);
    X.dlg(esc(hname(q)), F('rm', L('ห้องพิจารณา', 'Courtroom'), q.e.rm || q.x.room || '') + F('it', L('สิ่งที่ต้องเตรียม (บรรทัดละอย่าง)', 'To bring (one per line)'), it.join('\n'), 'area') + (q.c.client ? F('tel', L('เบอร์โทรลูกความ', 'Client phone'), tel(q), 'tel', 'autocomplete="off"') : ''), function (d) {
      var e = note(q), a = K.uniq(X.val(d, 'it').split('\n').map(function (s) { return s.trim(); }).filter(Boolean)), rm = X.val(d, 'rm'), ph;
      if (a.join('\n') !== it.join('\n')) e.it = a; if (rm !== (q.e.rm || q.x.room || '')) e.rm = rm;
      if (q.c.client) { ph = X.val(d, 'tel'); if (ph !== tel(q)) { rv().tel = rv().tel || {}; rv().tel[q.c.client] = ph; } }
    });
  }
  function resDlg(q, then) {
    var F = X.fld, e = q.e;
    var d0 = X.dlg(L('ผลของนัด', 'Result'), '<p class="rl-w">' + sub([esc(hname(q)), day(q.d) + hm(q.d), esc(q.c.t)]) + '</p><div class="field"><label for="rm-r">' + L('ผลของนัด', 'Result') + '</label><select class="select" id="rm-r">' + Object.keys(RES).map(function (k) { return '<option value="' + k + '"' + (e.r === k ? ' selected' : '') + '>' + L(RES[k]) + '</option>'; }).join('') + '</select></div>' + F('o', L('ศาลสั่งว่า', 'Court order'), e.o || q.x.out || '', 'area') +
      '<div class="frow">' + F('n', L('ต้องทำต่อ', 'To do next'), e.n || '') + F('nd', L('ภายในวันที่', 'By'), e.nd || '', 'date') + '</div><div class="frow">' + F('nx', L('นัดถัดไป', 'Next hearing'), e.nx || '', 'datetime-local') + F('nt', L('นัดเพื่อ', 'Purpose'), e.nt || '') + '</div>' + ckb('show', L('แสดงในฉบับลูกค้า', 'Show in the client copy'), e.r ? e.show : true), function (d) {
      var g = function (k) { return X.val(d, k); }, nx = M.date(g('nx'));
      if (nx && nx <= q.d) return L('นัดถัดไปต้องอยู่หลังนัดนี้', 'The next hearing must be after this one'); if (g('nd') && !g('n')) return L('ใส่เรื่องที่ต้องทำต่อ', 'Enter what to do next');
      var o = note(q); if (g('n') !== (o.n || '')) delete o.dn; ['r', 'o', 'n', 'nd', 'nx', 'nt'].forEach(function (k) { if (g(k)) o[k] = g(k); else delete o[k]; }); o.show = d.querySelector('#rm-show').checked; if (then) setTimeout(then, 0);
    }, (e.r ? '<button type="button" class="btn ghost danger" data-rmr>' + L('ลบผล', 'Delete result') + '</button>' : '') + '<button type="button" class="btn" data-x>' + L('ยกเลิก', 'Cancel') + '</button>');
    if (e.r) d0.querySelector('[data-rmr]').onclick = function () { w.tanotConfirmDelete(L('ผลของนัดนี้', 'this result')).then(function (y) { if (!y) return; ['r', 'o', 'n', 'nd', 'nx', 'nt', 'dn', 'show'].forEach(function (k) { delete e[k]; }); d0.close(); K.changed(); }); };
  }
  /* ผลของนัดที่ผ่านมาของคดี: จดในหน้านี้ + คอลัมน์ผลของนัดในไฟล์ (นัดเดียวกันใช้ที่จด) */
  function past(c) {
    var a = (c.notes || []).filter(function (p) { return p[1].r; }).map(function (p) { return { d: M.date(p[1].d), t: p[1].t, e: p[1] }; });
    c.dates.forEach(function (q) { if (q.k === 'hear' && q.x.out && !(q.e && q.e.r)) a.push({ d: q.d, t: q.x === c ? '' : q.x.t, e: { o: q.x.out } }); });
    return a.sort(function (x, y) { return y.d - x.d; });
  }
  function pastH(c) {
    return past(c).map(function (h) { var e = h.e, nd = M.date(e.nd); return '<div class="rl-r"><div><b>' + esc(h.t || kind('hear')) + '</b><small>' + day(h.d) + '</small></div>' + (e.o || e.r && e.r !== 'ok' ? '<p>' + sub([e.r && e.r !== 'ok' ? L(RES[e.r]) : '', esc(e.o || '')]) + '</p>' : '') + (e.n ? '<p><span>' + L('ทำต่อ', 'Next') + '</span> ' + esc(e.n) + ' ' + (e.dn ? pill('ok', L('ทำแล้ว', 'Done')) : nd ? left({ d: nd }) : '') + '</p>' : '') + '</div>'; }).join('');
  }
  /* ปุ่มท้ายกล่องรายละเอียด: นัดที่ถึงวันแล้ว = บันทึกผล · งานที่จดจากผลของนัด = ทำแล้ว */
  function foot(d, x, show) {
    var D = (x.kd === 'case' ? x : x.of || { dates: [] }).dates, q = x.kd === 'case' ? D.filter(function (p) { return p.k === 'hear' && isPast(p) && !p.e.r; }).pop() : D.filter(function (p) { return p.x === x; })[0], b = document.createElement('button'), again = function (y) { var v = K.m().rows.filter(function (c) { return c.i === y; })[0]; if (v) show(v); };
    if (!q) return; b.type = 'button'; b.className = 'btn primary';
    if (q.k === 'hear' && isPast(q)) { b.innerHTML = ic('notebook-pen') + (q.e.r ? L('แก้ผลของนัด', 'Edit result') : L('บันทึกผลของนัด', 'Record result')); b.onclick = function () { d.close(); resDlg(q, function () { again(q.c.i); }); }; }
    else if (x.nt && q.k === 'task') { b.innerHTML = ic(x.open ? 'check' : 'undo-2') + (x.open ? L('ทำแล้ว', 'Mark done') : L('ยังไม่ได้ทำ', 'Not done')); b.onclick = function () { rv().hr[x.nt].dn = x.open ? 1 : 0; d.close(); K.changed(); again(q.c.i); }; }
    else return;
    d.querySelector('.dialog-foot').appendChild(b);
  }

  K.SEC.dt = function () {
    var H = hears(), v = rv().dv || (H.some(function (q) { return !q.done; }) ? 'court' : 'cal'); if (!H.length) v = 'cal';
    return (H.length ? '<div class="segmented rl-sg" role="group" aria-label="' + L('มุมมอง', 'View') + '">' + [['court', L('วันไปศาล', 'Court days')], ['cal', L('ปฏิทิน', 'Calendar')]].map(function (p) { return '<button type="button" data-a="dv" data-val="' + p[0] + '" aria-pressed="' + (v === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div>' : '') + (v === 'court' ? dayView(H) : calView());
  };
  function calView() {
    var D = M.lawDates(all()), a = D.filter(function (q) { return !q.done; }), lt = a.filter(function (q) { return q.late; }).length, wk = a.filter(function (q) { return q.next && M.gapDays(q.d, now()) <= 7; }).length, qt = all().filter(function (c) { return c.open === true && !c.due; }), pick = rv().ld && D.filter(function (q) { return K.iso(q.d) === rv().ld; });
    var hol = a.filter(function (q) { return q.next && q.k !== 'hear' && K.offDay(q.d); });
    if (!pick || !pick.length) pick = null;
    return K.strip([[L('เลยกำหนด', 'Overdue'), num(lt), L('เรื่อง', 'items'), '', lt ? 'bad' : ''], [L('ใน 7 วัน', 'Within 7 days'), num(wk), L('เรื่อง', 'items')], [L('ยังไม่มีนัดถัดไป', 'No next date'), num(qt.length), L('คดี', 'matters')]]) +
      K.grid([[5, L('ปฏิทิน', 'Calendar') + X.bell(), cal(D)], [7, pick ? day(M.date(rv().ld)) + '<button type="button" class="btn ghost sm" data-a="ld" data-val="">' + L('ดูทั้งหมด', 'Show all') + '</button>' : L('ที่ต้องทำต่อไป', 'Coming up') + tag(a.length), scr((pick || a).map(function (q) { return dli(q); }), 7) || K.none(L('ไม่มีนัดหรือกำหนดที่รออยู่', 'No upcoming dates'))],
        qt.length && [hol.length ? 6 : 12, L('คดีที่ยังไม่มีนัดถัดไป', 'Matters with no next date') + tag(qt.length), scr(qt.map(function (x) { return K.li(x, null, x.at != null ? esc(x.steps[x.at].s.n + '. ' + x.steps[x.at].s.l) : K.sub2(x)); })), '', '', 1],
        hol.length && [6, L('กำหนดที่ตรงวันหยุด', 'Deadlines on days off') + tag(hol.length), scr(hol.map(function (q) { return dli(q); })), '', '', 1]]);
  }

  /* ── เงิน ── */
  K.SEC.lmo = function () {
    var c = all(), s = function (f) { return M.sum(c, function (x) { return x[f]; }); }, any = function (f) { return c.some(function (x) { return x[f] != null; }); }, bl = xt('bill'), un = bl.filter(function (x) { return x.left > 0; }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity); }), g = M.aging(bl, now()), late = g[1] + g[2] + g[3] + g[4];
    var oc = c.filter(function (x) { return x.owe > 0; }).sort(function (a, b) { return b.owe - a.owe; }), bd = c.filter(function (x) { return x.over != null; }).sort(function (a, b) { return b.over - a.over; }), wp = c.filter(function (x) { return x.wip > 0; }).sort(function (a, b) { return b.wip - a.wip; }), ex = xt('exp').filter(function (x) { return x.exp; }).sort(function (a, b) { return b.exp - a.exp; }), tr = c.filter(function (x) { return x.trust != null; }).sort(function (a, b) { return a.trust - b.trust; });
    var pl = function (r, f, v) { return K.plain(r.map(function (x) { return { k: x.t, v: x[f] }; })); }, G = [L('ยังไม่ถึงกำหนด', 'Not due yet'), L('เลย 1–30 วัน', '1–30 days late'), L('เลย 31–60 วัน', '31–60 days late'), L('เลย 61–90 วัน', '61–90 days late'), L('เลยเกิน 90 วัน', 'Over 90 days late'), L('ไม่มีวันครบกำหนด', 'No due date')], gx = Math.max.apply(null, g.concat(1)), exo = !ex.length && c.filter(function (x) { return x.exp > 0; }).sort(function (a, b) { return b.exp - a.exp; });
    var low = tr.some(function (x) { return x.trust <= 0 && open(x); }), od = un.length && un.some(function (x) { return x.due; });
    return K.strip([any('owe') && [L('ค้างรับ', 'Outstanding'), big(s('owe')), L('บาท', 'THB'), late > 0 ? L('เลยกำหนด ', '') + big(late) + L('', ' overdue') : '', late > 0 ? 'bad' : '', K.tip('owe')], any('wip') && [L('ยังไม่วางบิล', 'Unbilled'), big(s('wip')), L('บาท', 'THB'), '', '', K.tip('wip')], any('billed') && any('got') && s('billed') > 0 && [L('เก็บเงินได้', 'Collected'), num(100 * s('got') / s('billed')), '%', big(s('got')) + L(' จาก ', ' of ') + big(s('billed')), '', K.tip('coll')], any('exp') && [L('ค่าใช้จ่ายคดี', 'Case expenses'), big(s('exp')), L('บาท', 'THB')]]) +
      K.grid([un.length ? [7, L('บิลที่ยังไม่ได้รับเงิน', 'Unpaid bills') + tag(un.length), scr(un.map(function (x) { return item(x, esc(x.of ? x.of.t : x.t || x.client), sub([B(x.left), x.of && x.t ? esc(x.t) : '']), x.due ? left({ d: x.due }) : ''); }), 6)] : oc.length && [7, L('ค้างรับแต่ละคดี (บาท)', 'Outstanding by matter (THB)'), pl(oc, 'owe')],
        od && [5, L('ค้างมานานแค่ไหน (บาท)', 'How long unpaid (THB)'), '<div class="rv-bars">' + g.map(function (v, i) { return v ? K.row(G[i], big(v), 100 * v / gx, { bar: i > 0 && i < 5 ? 'er' : '' }) : ''; }).join('') + '</div>'],
        bd.length && [od ? low ? 6 : 12 : 5, L('ใช้ไปเทียบงบ', 'Used against budget'), '<div class="rv-bars">' + scr(bd.map(function (x) { return K.row(x.t, num(x.over) + '%', x.over, { attr: ' data-row="' + x.i + '"', bar: x.over > 100 ? 'er' : '', cls: x.over > 100 ? 'bad' : '', sub: L(big(x.used) + ' จากงบ ' + big(x.budget), big(x.used) + ' of ' + big(x.budget)) }); }), 5) + '</div>', K.tip('lbud')],
        wp.length && [6, L('ยังไม่วางบิลแต่ละคดี (บาท)', 'Unbilled by matter (THB)'), pl(wp, 'wip'), K.tip('wip'), '', 1],
        ex.length ? [6, L('ค่าใช้จ่ายคดี', 'Case expenses') + tag(ex.length), scr(ex.map(function (x) { return item(x, esc(x.t || (x.of || {}).t), sub([x.t && x.of ? esc(x.of.t) : '', x.due ? day(x.due) : '']), '<span class="amt">' + B(x.exp) + '</span>'); })), '', '', 1] : exo && exo.length && [6, L('ค่าใช้จ่ายแต่ละคดี (บาท)', 'Expenses by matter (THB)'), pl(exo, 'exp'), '', '', 1],
        tr.length && [6, L('เงินทดรองของลูกความ', 'Client funds held'), scr(tr.map(function (x) { return item(x, esc(x.t), esc(x.t.indexOf(x.client) < 0 ? x.client : ''), '<span class="amt' + (x.trust <= 0 ? ' bad' : '') + '">' + B(x.trust) + '</span>'); })), K.tip('trust'), '', !low]]);
  };

  /* ── ทีม ── */
  K.SEC.lpp = function () {
    var o = all().filter(open), t = M.dayStart(now()), mo = M.plus(t, -((t.getDay() + 6) % 7)), wk = [0, 1, 2, 3, 4, 5].map(function (i) { return M.plus(mo, 7 * i); }), D = todo().filter(function (q) { return q.next; }), who = {};
    var g = K.per1(o, function (x) { return x.who; }), tk = xt('time').filter(function (x) { return x.hours; }), hr = K.per1((tk.length ? tk.concat(all().filter(function (c) { return c.hours && !c.kids.some(function (x) { return x.hours != null; }); })) : all()).filter(function (x) { return x.hours; }), function (x) { return x.who; }).map(function (q) { return { k: q.k, v: M.sum(q.r, function (x) { return x.hours; }) }; }).sort(function (a, b) { return b.v - a.v; }), nw = o.filter(function (x) { return !x.who; });
    D.forEach(function (q) { var n = q.x.who || q.c.who, i = Math.floor(M.gapDays(q.d, mo) / 7); if (n && i < 6) (who[n] = who[n] || [0, 0, 0, 0, 0, 0])[i]++; });
    var ns = Object.keys(who).sort(function (a, b) { return Math.max.apply(null, who[b]) - Math.max.apply(null, who[a]); });
    return K.strip([g.length && [L('คดีในมือมากสุด', 'Most open matters'), esc(g[0].k), '', num(g[0].r.length) + L(' คดี', ' matters')], hr.length && [L('ชั่วโมงทำงานรวม', 'Total hours'), num(M.sum(hr, function (q) { return q.v; })), L('ชม.', 'h')], K.m().roles.who && nw.length && [L('ยังไม่มีทนายความ', 'No attorney'), num(nw.length), L('คดี', 'matters'), '', 'bad']]) +
      K.grid([ns.length && [12, L('นัดและกำหนดแต่ละสัปดาห์', 'Dates per week'), '<div class="rv-x"><table class="rv-ht"><thead><tr><th></th>' + wk.map(function (d, i) { return '<th>' + (i && d.getMonth() === wk[i - 1].getMonth() ? d.getDate() : day(d, false)) + '</th>'; }).join('') + '</tr></thead><tbody>' + ns.map(function (n) { return '<tr><th scope="row"><span class="rv-cut">' + esc(n) + '</span></th>' + who[n].map(function (v) { return '<td><span style="--n:' + Math.min(v, 4) + '">' + (v || '') + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'],
        g.length && [6, L('คดีที่เปิดอยู่', 'Open matters'), K.plain(g.map(function (q) { var l = q.r.filter(function (c) { return c.dates.some(function (d) { return d.late; }); }).length; return { k: q.k, v: q.r.length, sub: l ? '<span class="bad">' + L('มีเรื่องเลยกำหนด ' + num(l) + ' คดี', num(l) + ' with overdue items') + '</span>' : '' }; }))], hr.length && [6, L('ชั่วโมงทำงาน', 'Hours'), K.plain(hr)]]);
  };

  /* ── รายละเอียดคดี: นัด บิล และเงินของคดีนี้ · แถวย่อยมีทางไปที่คดี ── */
  function sec(t, h) { return h ? '<section class="rv-lx"><h3 class="sub-head">' + t + '</h3>' + h + '</section>' : ''; }
  function extra(x) {
    if (x.kd !== 'case') return x.of ? sec(L('คดี', 'Matter'), item(x.of, esc(x.of.t), K.sub2(x.of), '')) : '';
    var D = x.dates.slice().sort(function (a, b) { return a.done - b.done || (a.done ? b.d - a.d : a.d - b.d); }), bl = x.bills.slice().sort(function (a, b) { return b.left - a.left; });
    var kv = [x.owe != null && [L('ค้างรับ', 'Outstanding'), B(x.owe)], x.over != null && [L('ใช้ไปเทียบงบ', 'Used against budget'), '<span class="' + (x.over > 100 ? 'bad' : '') + '">' + num(x.over) + '%</span>']].filter(Boolean);
    return sec(L('ผลของนัดที่ผ่านมา', 'Past hearings'), pastH(x)) + sec(L('นัดและกำหนด', 'Dates'), D.filter(function (q) { return !q.e.r; }).map(function (q) { return dli(q, 1); }).join('')) + sec(L('เงิน', 'Money'), (kv.length ? K.kvl(kv) : '') + bl.map(function (b) { return item(b, esc(b.t || L('บิล', 'Bill')), B(b.billed || 0), b.left > 0 ? b.due ? left({ d: b.due }) : pill('', L('ยังไม่รับเงิน', 'Unpaid')) : pill('ok', L('รับเงินแล้ว', 'Paid'))); }).join(''));
  }

  /* ── เตือน ── กำหนดยื่น/อายุความ/งาน: 7 วันและ 1 วันก่อน · นัด: 1 วันก่อน เวลา 9:00
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือน SLA ของงานซ่อม */
  var wait = 0;
  function alerts() {
    var o = []; M.lawDates(K.m().rows).filter(function (q) { return q.next; }).forEach(function (q) {
      (q.k === 'hear' ? [1] : [7, 1]).forEach(function (n) { var d = M.plus(q.d, -n); d.setHours(9); if (d > now()) o.push({ id: q.c.id + '|' + q.x.i + '|' + q.k + '|' + n, title: L((n === 1 ? 'พรุ่งนี้: ' : 'อีก ' + n + ' วัน: '), (n === 1 ? 'Tomorrow: ' : 'In ' + n + ' days: ')) + (q.x !== q.c && q.x.t || kind(q.k)), body: sub([q.c.t, day(q.d) + hm(q.d), q.x.court || q.c.court]), url: 'report-dashboard.html', due_at: +d, kind: 'push' }); });
    });
    return o.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'legal' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-law', alerts());
  }
  function act(a, v) {
    if (a === 'lm') { rv().lm = v; rv().ld = null; } else if (a === 'ld') rv().ld = v && rv().ld !== v ? v : null; else if (a === 'dv') rv().dv = v; else if (a === 'cd') rv().cd = v;
    else if (a === 'prep' || a === 'res') { var q = byKey(v); if (q) (a === 'prep' ? prepDlg : resDlg)(q); return true; }
    else if (a === 'ck') { var i = v.lastIndexOf('::'), p = byKey(v.slice(0, i)), s = v.slice(i + 2), e; if (!p) return true; e = note(p); e.ok = e.ok || {}; if (e.ok[s]) delete e.ok[s]; else e.ok[s] = 1; }
    else if (a === 'bell') { rv().push = !rv().push; if (!rv().push) w.TanotPush.setReminders('report-law', []); else { var n = alerts().length; w.tanotToast(n ? L('ตั้งเตือนแล้ว ' + num(n) + ' ครั้ง', num(n) + ' alerts set') : L('ยังไม่มีนัดที่ต้องเตือน', 'No upcoming date to alert'), 'ok'); } }
    else return false;
    K.changed(); return true;
  }
  w.ReportLaw = { secs: secs, act: act, sync: sync, extra: extra, kind: kind, todo: todo, left: left, foot: foot, past: past, hname: hname, RES: RES, item: item, key: key, sec: sec, sub: sub };
})(window);
