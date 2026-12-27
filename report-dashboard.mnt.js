/* report-dashboard.mnt.js — ส่วนเพิ่มของแบบซ่อมบำรุงใน "นำเสนอรายงาน" (window.ReportMnt): สัญญา · เครื่อง (ประกัน/อายุ/เสียซ้ำ) · ตรวจตามกฎหมาย · ใบอนุญาต · การเดินทาง · เตือนก่อนเกิน SLA
   ตัวเลขมาจาก report-dashboard.model.js · เพิ่มหมวดผ่าน ReportView.kit.SEC / CARD
   ที่ผู้ใช้กรอกเองอยู่ใน state.rv: ct = { s, e วันเริ่ม/จบสัญญา, hrs '24'|'biz', from, to, sat, pm จำนวนครั้ง, inc อะไหล่ที่รวม, boss } · fx[รหัสเครื่อง] = { c สาเหตุ, x วิธีป้องกัน } · push = เตือนเข้าเครื่อง */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, L = K.L, esc = K.esc, ic = K.ic, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr;
  var B = function (v) { return big(v) + L(' บาท', ' THB'); };
  Object.assign(K.TERM, {
    replace: ['เครื่องที่เกินอายุใช้งาน หรือค่าซ่อมรวมถึงครึ่งหนึ่งของราคาเครื่อง', 'Past its useful life, or repairs have cost at least half its price'],
    claim: ['ค่าอะไหล่และค่าจ้างซ่อมของงานที่เสียตอนเครื่องยังมีประกัน', 'Parts and outside repair cost of failures that happened under warranty'],
    trip: ['ช่างคนเดียวไปที่เดียวในวันเดียวหลายงาน นับเป็นเที่ยวเดียว', 'Several jobs by one person at one place on one day count as one trip'],
    est: ['ประมาณจากค่าเดินทางเฉลี่ยต่อเที่ยวของสถานที่นั้น คูณจำนวนวันที่มี PM รออยู่', 'Average cost per trip to that place times the days with PM still to do']
  });
  function rv() { return K.rv(); } function ct() { return rv().ct || {}; } function now() { return K.m().now; }
  function left(d) { return Math.round((M.dayStart(d) - M.dayStart(now())) / M.DAY); }
  function pill(c, t) { return '<span class="pill ' + c + '">' + t + '</span>'; }
  function dl(d, warn) { var n = left(d); return n < 0 ? ['err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')] : n === 0 ? ['warn', L('วันนี้', 'Today')] : [n <= warn ? 'warn' : '', L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days')]; }
  function hh(s, d) { var q = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return q ? +q[1] + q[2] / 60 : d; }

  /* ── สัญญา ── */
  function cal(r) { var c = r.ct || {}; if (c.hrs !== 'biz') return null; return { from: hh(c.from, 8), to: hh(c.to, 17), off: function (d) { var o = K.offDay(d); return c.sat && o === 1 && d.getDay() === 6 ? false : !!o; } }; }
  function inc() { return (ct().inc || '').split(/[\n,]+/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean); }
  /* คอลัมน์ในไฟล์ชนะ · ไม่มีคอลัมน์ = เทียบชื่ออะไหล่กับรายการที่รวมในสัญญา · ไม่รู้ = null */
  function extra(x) { if (x.extra != null) return x.extra; var a = inc(); return a.length && x.part ? !a.some(function (p) { return x.part.toLowerCase().indexOf(p) >= 0; }) : null; }
  function terms(money) {
    var c = ct(), a = [], d;
    if (c.e) { d = M.date(c.e); a.push([L('หมดสัญญา', 'Ends'), day(d)]); }
    if (c.hrs) a.push([L('รับแจ้ง', 'Service hours'), c.hrs === '24' ? L('24 ชั่วโมง ทุกวัน', '24 hours, every day') : (c.sat ? L('จันทร์–เสาร์ ', 'Mon–Sat ') : L('จันทร์–ศุกร์ ', 'Mon–Fri ')) + (c.from || '08:00') + '–' + (c.to || '17:00')]);
    if (c.pm > 0) { var s = c.s && M.date(c.s), e = c.e && M.dayEnd(M.date(c.e)), n = K.rowsAll().filter(function (x) { var t = x.end || x.d; return x.pm === true && x.open === false && t && (!s || t >= s) && (!e || t <= e); }).length; a.push([L('PM ตามสัญญา', 'PM in contract'), L('ทำแล้ว ' + num(n) + ' จาก ' + num(c.pm) + ' ครั้ง', num(n) + ' of ' + num(c.pm) + ' done')]); }
    if (c.inc) a.push([L('อะไหล่ที่รวม', 'Parts included'), esc(c.inc.split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean).join(', '))]);
    var X = money ? K.memo().now.filter(function (x) { return extra(x) === true; }) : [], v = M.sum(X, function (x) { return (x.cp || 0) + (x.co || 0); });
    if (v > 0) a.push([L('คิดเพิ่มได้', 'Billable extra'), B(v) + ' (' + num(X.length) + L(' งาน', ' jobs') + ')']);
    if (money) { v = fines(K.memo().now); if (v[0]) a.push([L('ค่าปรับ SLA ช่วงนี้', 'SLA penalties this period'), '<span class="bad">' + B(v[0]) + '</span> (' + num(v[1]) + L(' งาน', ' jobs') + ')']); }
    return a;
  }
  /* [บาท, จำนวนงานที่ถูกปรับ] */
  function fines(r) { var c = ct(), k = K.memo().cal, t = 0, n = 0; if (c.pen > 0) r.forEach(function (x) { var v = M.fine(x, rv().sla || {}, now(), c.pen, c.pu, k ? k.to - k.from : 24); if (v) { t += v; n++; } }); return [t, n]; }
  K.CARD.contract = function () {
    var a = terms(1), c = ct(); if (!a.length) return null; var n = c.e ? left(M.date(c.e)) : null;
    return [4, L('สัญญา', 'Contract') + (n == null ? '' : ' ' + (n < 0 ? pill('err', L('หมดแล้ว', 'Ended')) : pill(n <= 60 ? 'warn' : '', L('เหลือ ' + num(n) + ' วัน', num(n) + ' days left')))) + (rv().ct ? '<button type="button" class="btn ghost sm" data-a="ct">' + L('แก้', 'Edit') + '</button>' : ''), K.kvl(a), '', '', !(n != null && n <= 60) && !fines(K.memo().now)[0]];
  };

  /* ── กล่องกรอก ── */
  function dlg(t, body, ok, foot) {
    var d = document.createElement('dialog'); d.className = 'dialog dialog-form kp-d'; d.setAttribute('aria-labelledby', 'rmT');
    d.innerHTML = '<div class="dialog-head"><h2 id="rmT">' + t + '</h2><button type="button" class="btn ghost icon sm" data-x aria-label="' + L('ปิด', 'Close') + '">' + ic('x') + '</button></div><div class="dialog-body" data-i18n-skip>' + body + '<p class="form-msg" role="alert"></p></div><div class="dialog-foot">' + (foot || '<button type="button" class="btn" data-x>' + L('ยกเลิก', 'Cancel') + '</button>') + '<button type="button" class="btn primary" data-ok>' + L('บันทึก', 'Save') + '</button></div>';
    d.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) d.close(); else if (e.target.closest('[data-ok]')) { var er = ok(d); if (er) { d.querySelector('.form-msg').textContent = er; return; } d.close(); K.changed(); } });
    d.addEventListener('close', function () { d.remove(); }); document.body.appendChild(d); d.showModal(); return K.lines(d);
  }
  function fld(id, l, v, type, x) { return '<div class="field"><label for="rm-' + id + '">' + l + '</label>' + (type === 'area' ? '<textarea class="textarea" id="rm-' + id + '" rows="3">' + esc(v) + '</textarea>' : '<input class="input" id="rm-' + id + '" type="' + (type || 'text') + '" value="' + esc(v) + '" ' + (x || '') + '>') + '</div>'; }
  function val(d, id) { return d.querySelector('#rm-' + id).value.trim(); }
  function editContract() {
    var c = ct(), d = dlg(L('สัญญา', 'Contract'), '<div class="frow">' + fld('s', L('เริ่มสัญญา', 'Starts'), c.s, 'date') + fld('e', L('หมดสัญญา', 'Ends'), c.e, 'date') + '</div>' +
      '<div class="field"><label for="rm-hrs">' + L('เวลารับแจ้ง', 'Service hours') + '</label><select class="select" id="rm-hrs">' + [['', L('ไม่ระบุ', 'Not set')], ['24', L('24 ชั่วโมง ทุกวัน', '24 hours, every day')], ['biz', L('เฉพาะเวลาทำการ', 'Business hours only')]].map(function (q) { return '<option value="' + q[0] + '"' + ((c.hrs || '') === q[0] ? ' selected' : '') + '>' + q[1] + '</option>'; }).join('') + '</select></div>' +
      '<div data-biz><div class="frow">' + fld('from', L('ตั้งแต่', 'From'), c.from || '08:00', 'time') + fld('to', L('ถึง', 'To'), c.to || '17:00', 'time') + '</div><label class="check"><input type="checkbox" id="rm-sat"' + (c.sat ? ' checked' : '') + '> ' + L('ทำงานวันเสาร์', 'Open on Saturday') + '</label></div>' +
      fld('pm', L('จำนวนครั้ง PM ตลอดสัญญา', 'PM visits in the contract'), c.pm || '', 'number', 'min="0" step="1" inputmode="numeric"') +
      '<div class="frow">' + fld('pen', L('ค่าปรับเมื่อเกิน SLA (บาท)', 'SLA penalty (THB)'), c.pen || '', 'number', 'min="0" step="any" inputmode="decimal"') + '<div class="field"><label for="rm-pu">' + L('คิดเป็น', 'Charged') + '</label><select class="select" id="rm-pu">' + [['job', L('ต่อครั้ง', 'per job')], ['hour', L('ต่อชั่วโมงที่เกิน', 'per hour over')], ['day', L('ต่อวันที่เกิน', 'per day over')]].map(function (q) { return '<option value="' + q[0] + '"' + (c.pu === q[0] ? ' selected' : '') + '>' + q[1] + '</option>'; }).join('') + '</select></div></div>' + fld('inc', L('อะไหล่ที่รวมในสัญญา (คั่นด้วยจุลภาค)', 'Parts included (comma separated)'), c.inc, 'area') + fld('boss', L('หัวหน้าที่ต้องแจ้งเมื่อใกล้เกิน SLA', 'Manager to tell before an SLA is missed'), c.boss), function (d) {
      var o = {}; ['s', 'e', 'hrs', 'inc', 'boss'].forEach(function (k) { if (val(d, k)) o[k] = val(d, k); }); if (+val(d, 'pm') > 0) o.pm = +val(d, 'pm'); if (+val(d, 'pen') > 0) { o.pen = +val(d, 'pen'); o.pu = val(d, 'pu'); }
      if (o.s && o.e && o.e < o.s) return L('วันหมดสัญญาต้องอยู่หลังวันเริ่ม', 'The end date must be after the start date');
      if (o.hrs === 'biz') { o.from = val(d, 'from') || '08:00'; o.to = val(d, 'to') || '17:00'; if (o.to <= o.from) return L('เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม', 'The end time must be after the start time'); o.sat = d.querySelector('#rm-sat').checked; }
      if (Object.keys(o).length) rv().ct = o; else delete rv().ct;
    });
    var h = d.querySelector('#rm-hrs'), b = d.querySelector('[data-biz]'); (h.onchange = function () { b.hidden = h.value !== 'biz'; })();
  }

  /* ── เครื่อง ── */
  function hasUnits(m) { return !!m.roles.eqno && (m.rows.some(function (x) { return x.war || x.inst || x.price; }) || reps(m.rows).length > 0); }
  function reps(rows) { return K.per1(rows.filter(function (x) { return x.pm === false; }), function (x) { return x.eqno; }).filter(function (q) { return q.r.length > 1; }); }
  function top(r, f) { var g = K.per1(r, f)[0]; return g ? g.k : ''; }
  function latest(r, f) { return r.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); }).map(function (x) { return x[f]; }).filter(Boolean)[0] || ''; }
  function fix(k, r) { var f = (rv().fx || {})[k] || {}; return { c: f.c || top(r, function (x) { return x.dim.fail; }), x: f.x || latest(r, 'prev') }; }
  function ub(u, s, p) { return '<button type="button" class="rv-li list-row" data-a="unit" data-val="' + esc(u.k) + '"><span class="grow"><b>' + esc(u.k) + '</b><small>' + s + '</small></span>' + (p ? pill(p[0], p[1]) : '') + '</button>'; }
  K.SEC.eq = function () {
    var U = M.units(K.memo().all, now()), W = U.filter(function (u) { return u.war && (left(u.war) >= 0 || u.claim); }).sort(function (a, b) { return (left(a.war) < 0) - (left(b.war) < 0) || a.war - b.war; }), live = W.filter(function (u) { return left(u.war) >= 0; }), cl = M.sum(W, function (u) { return u.claim; });
    var R = U.filter(function (u) { return u.why.length; }).sort(function (a, b) { return (b.price ? b.rep / b.price : 0) - (a.price ? a.rep / a.price : 0); }), P = reps(K.memo().now), no = P.filter(function (q) { return !fix(q.k, q.r).x; }), hasW = U.some(function (u) { return u.war; }), hasR = U.some(function (u) { return u.life && u.inst || u.price; });
    return K.strip([hasW && [L('ยังมีประกัน', 'Under warranty'), num(live.length), L('เครื่อง', 'units')], cl > 0 && [L('ค่าซ่อมช่วงมีประกัน', 'Repairs under warranty'), big(cl), L('บาท', 'THB'), L('ตรวจสิทธิ์เคลม', 'Check for a claim'), '', K.tip('claim')], hasR && [L('ควรเปลี่ยนแทนซ่อม', 'Replace, not repair'), num(R.length), L('เครื่อง', 'units'), '', R.length ? 'bad' : '', K.tip('replace')], P.length && [L('เสียซ้ำ ยังไม่มีวิธีป้องกัน', 'Repeat, no prevention'), num(no.length), L('เครื่อง', 'units'), L('จาก ', 'of ') + num(P.length), no.length ? 'bad' : '']]) +
      K.grid([hasW && [12, L('ประกันเครื่อง', 'Warranty') + tag(W.length), scr(W.map(function (u) { var n = left(u.war); return ub(u, [esc(u.ty), u.claim ? L('ซ่อมช่วงมีประกัน ', 'Repairs covered ') + B(u.claim) : ''].filter(Boolean).join(' · '), n < 0 ? ['', L('หมดแล้ว', 'Expired')] : [n <= 60 ? 'warn' : 'ok', L('เหลือ ' + num(n) + ' วัน', num(n) + ' days left')]); })) || K.none(L('ไม่มีเครื่องที่ยังมีประกัน', 'Nothing under warranty')), '', '', P.length || R.length],
        hasR && [6, L('ควรเปลี่ยนแทนซ่อม', 'Replace, not repair') + tag(R.length), scr(R.map(function (u) { return ub(u, [u.why.indexOf('age') >= 0 && L('ใช้มา ' + num(u.age, 1) + ' ปี จากอายุ ' + num(u.life) + ' ปี', num(u.age, 1) + ' of ' + num(u.life) + ' years'), u.why.indexOf('cost') >= 0 && L('ซ่อมไป ', 'Repairs ') + B(u.rep)].filter(Boolean).join(' · '), u.why.indexOf('cost') >= 0 ? ['err', L(num(100 * u.rep / u.price) + '% ของราคา', num(100 * u.rep / u.price) + '% of price')] : ['warn', L('เกินอายุ', 'Past life')]); })) || K.none(L('ไม่มีเครื่องที่ถึงเกณฑ์เปลี่ยน', 'Nothing to replace')), K.tip('replace'), '', !R.length],
        P.length && [6, L('เสียซ้ำ', 'Repeat failures') + tag(P.length), scr(P.map(function (q) { var f = fix(q.k, q.r); return ub({ k: q.k }, f.x ? esc(f.x) : [esc(f.c), L('ยังไม่มีวิธีป้องกัน', 'No prevention yet')].filter(Boolean).join(' · '), [q.r.length > 3 ? 'err' : 'warn', num(q.r.length) + L(' ครั้ง', ' times')]); }))]]);
  };
  function unit(k) {
    var u = M.units(K.m().rows, now()).filter(function (q) { return q.k === k; })[0]; if (!u) return; var f = fix(k, u.cm), r = u.cm.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); });
    var d = dlg(esc(k), K.kvl([u.ty && [L('ประเภท', 'Type'), esc(u.ty)], [L('เสีย', 'Failures'), num(r.length) + L(' ครั้ง', '')], u.rep > 0 && [L('ค่าซ่อมรวม', 'Repair cost'), B(u.rep)], u.price && [L('ราคาเครื่อง', 'Price'), B(u.price)], u.age != null && [L('ใช้งานมา', 'Age'), num(u.age, 1) + L(' ปี', ' years')], u.war && [L('ประกันถึง', 'Warranty until'), day(u.war)]].filter(Boolean)) +
      (r.length ? '<h3 class="sub-head">' + L('ประวัติการเสีย', 'Failure history') + '</h3>' + scr(r.map(function (x) { return K.still(esc(x.dim.fail || x.t), day(x.d), x.cost ? '<span class="amt">' + B(x.cost) + '</span>' : ''); }), 4) + fld('c', L('สาเหตุจริง', 'Root cause'), f.c) + fld('x', L('วิธีป้องกัน', 'How to prevent it'), f.x, 'area') : ''), function (d) {
      if (!r.length) return; var o = { c: val(d, 'c'), x: val(d, 'x') }; rv().fx = rv().fx || {}; if (o.c || o.x) rv().fx[k] = o; else delete rv().fx[k];
    }, '<button type="button" class="btn" data-only>' + ic('filter') + L('ดูเฉพาะเครื่องนี้', 'Show only this unit') + '</button>');
    d.querySelector('[data-only]').onclick = function () { d.close(); K.setDim('eqno', k); rv().sec = 'cm'; K.changed(); };
  }

  /* ── ตรวจตามกฎหมาย/สอบเทียบ ── */
  function lawName(x) { return x.law || L('ตรวจตามรอบ', 'Periodic check'); }
  K.SEC.law = function () {
    var a = M.inspections(K.memo().all), late = a.filter(function (q) { return left(q.d) < 0; }), soon = a.filter(function (q) { var n = left(q.d); return n >= 0 && n <= 30; });
    return K.strip([[L('รายการที่ต้องตรวจ', 'Checks to keep'), num(a.length), L('รายการ', 'items')], [L('เลยกำหนด', 'Overdue'), num(late.length), L('รายการ', 'items'), '', late.length ? 'bad' : ''], [L('ครบใน 30 วัน', 'Due in 30 days'), num(soon.length), L('รายการ', 'items')]]) +
      K.grid([[12, L('วันครบกำหนด', 'Due dates') + tag(a.length), scr(a.map(function (q) { var x = q.x; return '<button type="button" class="rv-li list-row" data-row="' + x.i + '"><span class="grow"><b>' + esc(lawName(x)) + '</b><small>' + [esc(x.eqno || x.t), day(q.d)].filter(Boolean).join(' · ') + '</small></span>' + pill.apply(null, dl(q.d, 30)) + '</button>'; }), 8) || K.none(L('ไม่มีวันครบกำหนดในไฟล์', 'No due dates in the file'))]]);
  };

  /* ── ใบอนุญาตเข้าทำงาน ── เฉพาะงานที่ยังไม่เสร็จ */
  function permit(x) { if (!x.permit && !x.pexp) return K.m().roles.permit || K.m().roles.pexp ? [0, 'err', L('ยังไม่มีใบอนุญาต', 'No permit')] : [3, '', L('ไม่มีข้อมูลใบอนุญาต', 'Permit not listed')]; if (!x.pexp) return [3, 'ok', L('มีแล้ว', 'In place')]; var n = left(x.pexp); return n < 0 ? [1, 'err', L('หมดอายุแล้ว', 'Expired')] : [2, n <= 7 ? 'warn' : 'ok', n ? L('เหลือ ' + num(n) + ' วัน', num(n) + ' days left') : L('หมดวันนี้', 'Ends today')]; }
  K.SEC.pt2 = function () {
    var a = K.memo().all.filter(function (x) { return x.open !== false && (x.haz || x.permit || x.pexp); }).map(function (x) { return [x, permit(x)]; }).sort(function (p, q) { return p[1][0] - q[1][0] || (p[0].pexp || 0) - (q[0].pexp || 0); }), n = function (k) { return a.filter(function (q) { return q[1][0] === k; }).length; }, bad = n(0) + n(1), hz = K.per1(a.map(function (q) { return q[0]; }), function (x) { return x.haz; });
    return K.strip([[L('งานที่ต้องมีใบอนุญาต', 'Jobs needing a permit'), num(a.length), L('งาน', 'jobs')], [L('ยังไม่มี', 'Missing'), num(n(0)), L('งาน', 'jobs'), '', n(0) ? 'bad' : ''], [L('หมดอายุ', 'Expired'), num(n(1)), L('งาน', 'jobs'), '', n(1) ? 'bad' : '']]) +
      K.grid([[12, (bad ? L('ห้ามเริ่มงาน ' + num(bad) + ' งาน', num(bad) + ' jobs must not start') : L('ใบอนุญาต', 'Permits')) + tag(a.length), scr(a.map(function (q) { return K.li(q[0], [q[1][1], q[1][2]], [esc(q[0].haz), esc(q[0].permit) || esc(M.placeOf(q[0]))].filter(Boolean).join(' · ')); }), 7) || K.none(L('ไม่มีงานค้างที่ต้องใช้ใบอนุญาต', 'No open job needs a permit'))],
        hz.length && [4, L('ประเภทงานเสี่ยง', 'High-risk work'), K.plain(hz.map(function (q) { return { k: q.k, v: q.r.length }; })), '', '', 1]]);
  };

  /* ── การเดินทาง ── */
  K.SEC.tr = function () {
    var prj = K.m().tpl !== 'maintenance', near = prj ? 3 : 7, all = K.memo().all.concat(K.memo().xt), plan = function (x) { return (x.kd === 'trip' || x.kd === 'hear') && x.open === true; }, r = K.memo().now.concat(K.memo().xt).filter(function (x) { return (x.tv || x.km) && !plan(x); }), nx = all.filter(plan).sort(function (a, b) { return a.due - b.due; });
    var c = function (a) { return M.sum(a, function (x) { return x.tv; }); }, km = M.sum(r, function (x) { return x.km; }), n = M.trips(r), t = c(r), money = t > 0, g = K.per1(r, M.placeOf), pm = r.filter(function (x) { return x.pm === true; }), cm = r.filter(function (x) { return x.pm === false; }), st = M.sum(r, function (x) { return x.cs; });
    var f = money ? c : function (a) { return M.sum(a, function (x) { return x.km; }); }, list = g.map(function (q) { var k = M.sum(q.r, function (x) { return x.km; }), z = M.trips(q.r); return { k: q.k, v: f(q.r), sub: num(z) + L(' เที่ยว', ' trips') + (money && k ? ' · ' + num(k) + L(' กม.', ' km') : '') }; }).sort(function (a, b) { return b.v - a.v; });
    /* ค่า PM ที่เหลือ: เฉลี่ยต่อเที่ยวของที่นั้น (ไม่มีประวัติ = เฉลี่ยทั้งหมด) × จำนวนวันที่มี PM ค้าง */
    var days = {}, est = 0, paid = K.memo().all.filter(function (x) { return x.tv; }), av = {}; K.per1(paid, M.placeOf).forEach(function (q) { av[q.k] = c(q.r) / M.trips(q.r); });
    K.memo().all.forEach(function (x) { if (x.pm === true && x.open === true && !x.tv && x.due) days[M.placeOf(x) + '|' + K.iso(x.due)] = M.placeOf(x); }); Object.keys(days).forEach(function (k) { est += av[days[k]] || (paid.length ? c(paid) / M.trips(paid) : 0); });
    var to = M.together(nx.length ? nx : K.memo().all, near), who = K.per1(r, function (x) { return x.who; }), pl2 = function (a) { return K.plain(a.map(function (q) { return { k: q[0], v: q[1], sub: q[2] }; })); };
    return K.strip([money && [L('ค่าเดินทาง', 'Travel cost'), big(t), L('บาท', 'THB'), n ? L('เฉลี่ย ' + num(t / n) + ' ต่อเที่ยว', num(t / n) + ' per trip') : ''], [L('จำนวนเที่ยว', 'Trips'), num(n), L('เที่ยว', 'trips'), km > 0 ? num(km) + L(' กม.', ' km') : '', '', K.tip('trip')],
      est > 0 && [L('PM ที่เหลือ ใช้อีกราว', 'PM still to do, about'), big(est), L('บาท', 'THB'), num(Object.keys(days).length) + L(' เที่ยว', ' trips'), '', K.tip('est')], nx.length && [L('เที่ยวที่วางแผนไว้', 'Planned trips'), num(M.trips(nx)), L('เที่ยว', 'trips'), c(nx) ? L('อีก ', '') + B(c(nx)) : '']]) +
      K.grid([[to.length || nx.length ? 7 : 12, money ? L('ค่าเดินทางแต่ละที่ (บาท)', 'Travel cost by place (THB)') : L('ระยะทางแต่ละที่ (กม.)', 'Distance by place (km)'), K.plain(list)],
        to.length && [5, L('ไปเที่ยวเดียวกันได้', 'Can share one trip') + tag(to.length), scr(to.map(function (q) { var p = q.r.filter(function (x) { return x.pm; }).length, z = q.r[q.r.length - 1]; return K.still(esc(q.k), day(q.r[0].due, false) + (K.iso(q.r[0].due) === K.iso(z.due) ? '' : ' – ' + day(z.due, false)) + (p ? ' · PM ' + num(p) + L(' งาน', '') : ''), pill('', num(q.r.length) + (nx.length ? L(' เที่ยว', ' trips') : L(' งาน', ' jobs')))); }))],
        nx.length && [12, L('เที่ยวถัดไป', 'Next trips') + tag(nx.length), scr(nx.map(function (x) { return K.li(x, ['', day(x.due, false)], [esc(M.placeOf(x)), x.tv ? B(x.tv) : ''].filter(Boolean).join(' · ')); })), '', '', to.length],
        money && !prj && [6, L('ใช้กับงานอะไร (บาท)', 'What it was for (THB)'), pl2([['PM', c(pm), num(M.trips(pm)) + L(' เที่ยว', ' trips')], [L('งานซ่อม (CM)', 'Repairs (CM)'), c(cm), num(M.trips(cm)) + L(' เที่ยว', ' trips')]].filter(function (q) { return q[1]; })), '', '', 1],
        st > 0 && [6, L('จ่ายเป็นค่าอะไร (บาท)', 'What was paid (THB)'), pl2([[L('ค่ารถและตั๋ว', 'Fares and fuel'), t - st], [L('ที่พักและเบี้ยเลี้ยง', 'Lodging and allowance'), st]].filter(function (q) { return q[1]; })), '', '', 1],
        who.length > 1 && [12, money ? L('ค่าเดินทางแต่ละคน (บาท)', 'Travel cost by person (THB)') : L('ระยะทางแต่ละคน (กม.)', 'Distance by person (km)'), pl2(who.map(function (q) { return [q.k, f(q.r)]; }).sort(function (a, b) { return b[1] - a[1]; })), '', '', 1]]);
  };

  /* ── เตือนก่อนเกิน SLA ── เว็บมีผู้ใช้คนเดียว จึงเตือนเข้าเครื่องเจ้าของว่าต้องตามใคร แล้วส่งข้อความต่อจากรายละเอียดงาน
     shortcut: scope เดียว = เตือนได้ทีละรายงาน (รายงานที่เปิดล่าสุดและกดเปิดไว้), แยก scope ต่อรายงานเมื่อมีคนใช้หลายไฟล์พร้อมกัน */
  var KIND = { arrive: ['ถึงหน้างาน', 'Arrive'], restore: ['ระบบกลับมา', 'Restore'], fix: ['ซ่อมเสร็จ', 'Repair'] }, wait = 0;
  function on() { return !!(w.TanotPush && w.TanotPush.enabled()); }
  function hm(d) { return day(d, false) + ' ' + d.toLocaleTimeString(K.loc(), { hour: '2-digit', minute: '2-digit' }); }
  function alerts() { return M.slaAlerts(K.m().rows, rv().sla || {}, now(), K.memo().cal).slice(0, 150); }
  function items() {
    return alerts().map(function (q) { var x = q.x, who = q.lv === 2 ? ct().boss || L('หัวหน้า', 'the manager') : x.who || L('ช่าง', 'the technician'); return { id: x.id + '|' + q.kind + '|' + q.lv, title: (q.lv === 2 ? L('ใกล้เกิน SLA มาก: ', 'SLA nearly missed: ') : L('ใกล้ครบ SLA: ', 'SLA due soon: ')) + x.t, body: L('แจ้ง' + who + ' · ' + L(KIND[q.kind]) + 'ภายใน ' + hm(q.end), 'Tell ' + who + ' · ' + L(KIND[q.kind]) + ' by ' + hm(q.end)), url: 'report-dashboard.html', due_at: +q.at, kind: 'push' }; });
  }
  function bell() { return on() ? '<button type="button" class="btn ghost sm" data-a="bell" aria-pressed="' + !!rv().push + '">' + ic('bell') + (rv().push ? L('เตือนอยู่', 'Alerts on') : L('เตือน', 'Alert me')) + '</button>' : ''; }
  function sync() {
    if (K.m().tpl !== 'maintenance' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (on()) w.TanotPush.setReminders('report-sla', items());
  }
  function share(d, x) {
    if (K.m().tpl !== 'maintenance' || x.open !== true) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.innerHTML = ic('send') + L('ส่งข้อความตามงาน', 'Send a reminder');
    b.onclick = function () {
      var q = M.slaOf(x, rv().sla || {}, now()).filter(function (s) { return !s.done; }).sort(function (a, c) { return a.left - c.left; })[0], h = q && num(Math.abs(q.left), 1), t = [x.t, [x.eqno, M.placeOf(x), x.floor && L('ชั้น ', 'Floor ') + x.floor, x.room].filter(Boolean).join(' · '), q ? L(KIND[q.kind]) + (q.left < 0 ? L(' เกินเวลาแล้ว ' + h + ' ชม.', ' overdue by ' + h + ' h') : L(' เหลือเวลา ' + h + ' ชม.', ' due in ' + h + ' h')) : x.due ? L('กำหนด ', 'Due ') + day(x.due) : '', x.st].filter(Boolean).join('\n');
      if (navigator.share) navigator.share({ text: t }).catch(function () {}); else navigator.clipboard.writeText(t).then(function () { w.tanotToast(L('คัดลอกข้อความแล้ว', 'Message copied'), 'ok'); }, function () { w.tanotToast(L('คัดลอกไม่ได้', 'Could not copy'), 'err'); });
    };
    d.querySelector('.dialog-foot').appendChild(b);
  }
  /* คืน true = จัดการเองแล้ว ไม่ต้องวาดใหม่ */
  function act(a, v) {
    if (a === 'ct') editContract(); else if (a === 'unit') unit(v);
    else if (a === 'bell') { rv().push = !rv().push; if (!rv().push) w.TanotPush.setReminders('report-sla', []); else { var n = alerts().length; w.tanotToast(n ? L('ตั้งเตือนแล้ว ' + num(n) + ' ครั้ง', num(n) + ' alerts set') : L('ยังไม่มีงานที่ใกล้ครบเวลา', 'No job is close to its limit yet'), 'ok'); } K.changed(); }
    else return false;
    return true;
  }
  w.ReportMnt = { cal: cal, hasUnits: hasUnits, bell: bell, act: act, share: share, sync: sync, terms: terms, items: items, lawName: lawName, dlg: dlg, fld: fld, val: val, pill: pill, left: left, B: B, fines: fines, fixes: function () { return reps(K.memo().now).map(function (q) { var f = fix(q.k, q.r); return f.x ? { t: q.k, c: f.c, x: f.x } : null; }).filter(Boolean); } };
})(window);
