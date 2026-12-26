/* report-dashboard.client.js — แท็บ "ฉบับลูกค้า" ของ "นำเสนอรายงาน" (window.ReportClient)
   ตัวเลขทั้งหมดมาจาก ReportView.kit (โมเดลและช่วงเวลาเดียวกับแดชบอร์ด) · ข้อความ/รูป/ลายเซ็นที่ผู้ใช้ใส่อยู่ใน state.rv.client จึงบันทึกไปกับรายงาน
   rv.client = { ti หัวรายงาน, cu ลูกค้า, no สัญญา, by ผู้จัดทำ, logo, names, money, hide{ส่วน}, tg{เกณฑ์ต่อตัวเลข}, ev{งาน: {b,a รูป, r ผล, w ผู้รับงาน, s ลายเซ็น, d วันที่เซ็น, c วันที่แก้เสร็จ (ความปลอดภัย)}}, inj แสดงชื่อผู้บาดเจ็บ, hn ชื่ออื่นที่ต้องซ่อน,
                 p{'ปปปป-ดด': {sum[], ask[], plan[], prom[], bill[], sa, sb}} }   — ข้อความแยกตามเดือนสุดท้ายของงวด งวดใหม่จึงไม่ติดข้อความงวดเก่า
   ของที่มีไว้แก้บนจอใส่คลาส rc-ed แล้วจะไม่ติดไปในไฟล์/กระดาษ */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, app = null, C = null, P = null, host = null, avail = [], jobs = {};
  var L = K.L, esc = K.esc, ic = K.ic, num = K.num, day = K.day;
  var EVT = { maintenance: 1, project: 1, itops: 1, safety: 1 }, SLK = { arrive: 'arr', restore: 'back2', fix: 'fix' };

  /* ── ข้อความที่ผู้ใช้เขียนเอง: [ช่อง, ป้าย, ชนิด] ── */
  function lists() {
    if (org()) return {};
    var o = {
      ask: { t: law() ? L('สิ่งที่ลูกความต้องทำ', 'What we need from you') : exec() ? L('ขอให้ตัดสินใจ', 'Decisions needed') : L('ขอให้ลูกค้าตัดสินใจ', 'Decisions needed'), f: [['t', L('เรื่อง', 'Item')], ['n', L('เหตุผล', 'Reason')], ['d', L('ภายใน', 'By'), 'date']] },
      plan: { t: L('สาเหตุและแผนแก้', 'Causes and fixes'), f: [['t', L('ปัญหา', 'Problem')], ['c', L('สาเหตุ', 'Cause')], ['x', L('วิธีแก้', 'Fix')], ['w', L('ผู้รับผิดชอบ', 'Owner')], ['d', L('เสร็จ', 'Done by'), 'date']] },
      prom: { t: L('สิ่งที่รับปากไว้งวดก่อน', 'Promised last period'), f: [['t', L('เรื่อง', 'Item')], ['ok', L('ทำแล้ว', 'Done'), 'checkbox']] },
      bill: { t: L('ยอดเรียกเก็บงวดนี้', 'Billing this period'), f: [['t', L('รายการ', 'Item')], ['a', L('จำนวนเงิน (บาท)', 'Amount (THB)'), 'number']] }
    };
    if (exec() && !items('bill').length) delete o.bill; return o; // ฉบับผู้บริหารไม่มียอดเรียกเก็บ (ที่เคยกรอกไว้ยังอยู่)
  }
  function pkey() { var r = K.rng(), d = r ? r[1] : K.m().dated ? K.m().last : K.m().now; return K.iso(d).slice(0, 7); }
  /* งวดใหม่ที่ยังไม่มีอะไร: แผนแก้ที่รับปากไว้ในงวดก่อนหน้ามาเป็นรายการให้ติดตาม */
  function carried() { var k = pkey(), o = Object.keys(C.p).filter(function (q) { return q < k && (C.p[q].plan || []).length; }).sort().pop(); return o ? C.p[o].plan.map(function (x) { return { t: x.x || x.t, ok: false }; }) : []; }
  function items(id) { return P[id] || (id === 'prom' ? carried() : id === 'plan' && w.ReportMnt && K.m().tpl === 'maintenance' ? w.ReportMnt.fixes() : id === 'ask' && law() ? waits() : []); } // แผนแก้: ยังไม่ได้เขียน = วิธีป้องกันของเครื่องที่เสียซ้ำ
  /* กฎหมาย: เรื่องที่ไฟล์บอกว่ารอลูกความอยู่ ขึ้นเป็นรายการขอให้ลูกค้าทำ */
  var RXC = /ลูกความ|ลูกค้า|client/i;
  function waits() { return K.memo().all.concat(K.memo().xt).filter(function (x) { return x.open !== false && RXC.test(x.hold || '') && !(x.kids || []).some(function (q) { return q.open && RXC.test(q.hold); }); }).map(function (x) { return { t: x.of ? x.t || w.ReportLaw.kind(x.kd) || '' : x.t, n: x.of ? x.of.t : '', d: x.of && x.due ? K.iso(x.due) : '' }; }); }
  function dt(s) { return s ? day(M.date(s)) : ''; }

  /* ── ตัวเลขเทียบเกณฑ์ ── */
  function hits(kind, rows) { var S = K.rv().sla || {}, n = 0, ok = 0; rows.forEach(function (x) { M.slaOf(x, S, K.m().now).forEach(function (q) { if (q.kind === kind && q.done) { n++; if (q.ok) ok++; } }); }); return n ? [ok, n] : null; }
  function slaNm(k) { return { arrive: L('ถึงหน้างาน', 'Arrive'), restore: L('ระบบกลับมา', 'Restore'), fix: it() ? L('แก้เสร็จ', 'Fixed') : L('ซ่อมเสร็จ', 'Repair') }[k]; }
  /* แดชบอร์ดตัดเหลือไม่กี่ตัว ค่าใช้จ่ายอาจไม่อยู่ใน m.kpis จึงหาจาก spec */
  function costK() { return (K.m().spec.kpis || []).filter(function (k) { return k.id === 'cost' && (!k.on || k.on(K.m().rows)); })[0]; }
  var INT = { cost: 1, soon: 1 }, LAWINT = { owe: 1, coll: 1, billed: 1, hours: 1 }; // ตัวเลขภายใน: ไม่ออกจนกว่าจะติ๊ก
  /* กฎหมาย: หัวกระดาษของสำนักงานใช้ร่วมทุกรายงาน */
  var FIRM = 'tanot:report:firm';
  function firm() { return law() && w.TanotData && w.TanotData.read(FIRM, null) || {}; }
  function logo() { return C.logo || firm().logo || ''; }
  function shown(f) { var a = K.uniq(K.memo().all.map(function (x) { return x[f]; })); return a.length === 1 ? a[0] : ''; }
  function nexts() { return w.ReportLaw.todo().filter(function (q) { return q.next && !q.x.priv; }); }
  function heard() { var r = K.rng(), a = []; K.memo().all.forEach(function (c) { w.ReportLaw.past(c).forEach(function (h) { if (h.e.show && (!r || h.d >= r[0] && h.d < M.plus(M.dayStart(r[1]), 1))) a.push([h, c]); }); }); return a.sort(function (p, q) { return q[0].d - p[0].d; }); }
  function risk() { return K.m().tpl === 'risk' && !!w.ReportRisk && K.m().rows[0].kd === 'risk'; }
  function fin() { return K.m().tpl === 'finance' && !!w.ReportFin; }
  function safe() { return K.m().tpl === 'safety' && !!w.ReportSafe; }
  function it() { return K.m().tpl === 'itops' && !!w.ReportIt; }
  function exec() { return hr() || it() || kp(); }
  function kp() { return K.m().tpl === 'kpidashboard' && !!w.ReportKpi; } // ส่งผู้บริหารภายใน ไม่ใช่ลูกค้า
  function org() { return K.m().tpl === 'organizational' && !!w.ReportOrg; } // ผังแผ่นเดียว
  function hr() { return K.m().tpl === 'hr' && !!w.ReportHr; }
  function law() { return K.m().tpl === 'legal' && !!w.ReportLaw; }
  function kpis() { var c = C.money && costK(); return K.m().kpis.filter(function (k) { return !INT[k.id] && (C.money || !law() || !LAWINT[k.id]); }).concat(c ? [c] : []); }
  function mainKpi() { var a = kpis().filter(function (k) { return !k.snap; }), k = K.kpi(); return a.indexOf(k) >= 0 ? k : a[0]; }
  function results() {
    if (org()) return [];
    var pr = K.rng(1), prev = pr && K.rowsAll().filter(function (x) { return M.inRange(x, pr); });
    var out = kpis().map(function (k) { var d = K.delta(k), g = C.tg[k.id] != null ? C.tg[k.id] : k.goal; return { id: k.id, l: K.gap(L(k.l)), c: d.c, v: K.kf(k, d.c), p: d.p == null ? '' : K.kf(k, d.p), u: K.unit(k), good: k.good || 0, g: k.good && g != null ? g : null }; });
    Object.keys(SLK).forEach(function (s) {
      var h = hits(s, K.memo().now), b = prev && hits(s, prev); if (!h) return;
      var c = 100 * h[0] / h[1]; out.push({ id: 'sla_' + s, l: it() ? L('แก้ทันเวลา', 'Fixed on time') : L(slaNm(s) + 'ทันตาม SLA', slaNm(s) + ' within SLA'), c: c, v: num(c, 1), p: b ? num(100 * b[0] / b[1], 1) : '', u: '%', good: 1, g: C.tg['sla_' + s] != null ? C.tg['sla_' + s] : it() ? null : 95 });
    });
    if (it() && !out.some(function (r) { return r.id === 'fix'; })) { var fh = w.ReportIt.avg(); if (fh != null) out.push({ id: 'fix', l: L('เวลาแก้เฉลี่ย', 'Average fix time'), c: fh, v: num(fh, 1), p: '', u: L('ชม.', 'h'), good: -1, g: C.tg.fix != null ? C.tg.fix : null }); }
    if (hr()) {
      var H = w.ReportHr, tu = H.turn(), tn = H.trained(), goal = function (id) { return C.tg[id] != null ? C.tg[id] : null; };
      if (tu) out.push({ id: 'turn', l: L('อัตราลาออก 12 เดือน', '12-month turnover'), c: tu.r, v: num(tu.r, 1), p: '', u: '%', good: -1, g: goal('turn') });
      if (tn != null && !out.some(function (r) { return r.id === 'train'; })) out.push({ id: 'train', l: L('อบรมครบ', 'Training done'), c: tn, v: num(tn), p: '', u: '%', good: 1, g: goal('train') });
    }
    out.forEach(function (r) { r.ok = r.g == null || r.c == null ? null : (r.c - r.g) * r.good >= -1e-9; });
    return out.filter(function (r) { return r.c != null; });
  }

  /* ── หลักฐานส่งงาน ── */
  function ek(x) { return safe() ? M.safeKey(x) : it() && x.raw.__ev ? M.itKey(x) : K.m().roles.id ? x.id : x.t + '|' + (x.d ? +x.d : ''); }
  function ev(x) { return C.ev[ek(x)] || {}; }
  function doneJobs() {
    if (!EVT[K.m().tpl]) return [];
    var r = K.rng(); return (safe() ? M.safeActs(K.memo().all, K.memo().xt) : K.memo().all).filter(function (x) { return x.open === false && (!r || M.inRange(x, r, x.end ? 'end' : null)); }).sort(function (a, b) { return (b.end || b.d || 0) - (a.end || a.d || 0); });
  }
  function hm(d) { return d ? day(d, false) + (d.getHours() || d.getMinutes() ? ' ' + d.toLocaleTimeString(K.loc(), { hour: '2-digit', minute: '2-digit' }) : '') : ''; }
  function where(x) { var a = []; K.m().dims.forEach(function (d) { if (d[0] !== 'who') a.push(x.dim[d[0]]); }); return K.uniq(a).filter(function (v) { return x.t.indexOf(v) < 0; }).slice(0, 2).map(esc).join(' · '); }
  /* ลายเซ็นเป็นได้ 2 แบบในช่องเดียวกัน: เส้นที่วาดบนจอ (path) หรือรูปที่แนบ (data:image) */
  function isPic(p) { return /^data:image\//.test(p || ''); }
  function ink(p) { if (isPic(p)) return '<img class="rc-ink" src="' + esc(p) + '" alt="' + L('ลายเซ็น', 'Signature') + '">'; return '<svg class="rc-ink" viewBox="0 0 300 110" role="img" aria-label="' + L('ลายเซ็น', 'Signature') + '"><path d="' + esc(p) + '"/></svg>'; }

  /* ── ตาราง: จอแคบเรียงเป็นบล็อก ใช้ data-l เป็นป้าย ── */
  function table(cls, head, rows) {
    return '<table class="rc-t ' + cls + '"><thead><tr>' + head.map(function (h) { return '<th class="' + (h[1] || '') + '">' + h[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      return '<tr>' + r.map(function (c, i) { return c === '' && i ? '<td class="em"></td>' : '<td class="' + (head[i][1] || '') + '" data-l="' + (i ? head[i][0] : '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function pill(c, t) { return '<span class="pill ' + c + '">' + t + '</span>'; }
  function line(b, s, end) { return '<div class="rv-li st"><span class="grow"><b>' + b + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span>' + (end || '') + '</div>'; }
  /* บนจอเลื่อนในกล่อง · พิมพ์/ส่งไฟล์กางครบ (.rc-paper) */
  function box(h, l) { return h && '<div class="rc-scr" tabindex="0" role="region" aria-label="' + l + '">' + h + '</div>'; }
  function edit(a, t) { return '<button type="button" class="btn ghost sm rc-ed" data-a="' + a + '">' + (t || L('แก้', 'Edit')) + '</button>'; }

  /* ── สรุป 4 เรื่องที่ไม่ซ้ำกัน: ผ่านเกณฑ์กี่ข้อ · ตัวเลขหลัก · จุดที่มากสุด · งานค้าง ── */
  function autoSum(R) {
    if (hr()) return hrSum(R); if (it()) return itSum(R); if (kp()) return w.ReportKpi.sum(); var a = [], j = R.filter(function (r) { return r.ok != null; }), bad = j.filter(function (r) { return !r.ok; }), k = mainKpi(), m = K.m(), en = app.lang() === 'en';
    if (j.length) a.push(bad.length ? L('ผ่านเกณฑ์ ' + (j.length - bad.length) + ' จาก ' + j.length + ' ข้อ ที่ยังไม่ผ่านคือ ', (j.length - bad.length) + ' of ' + j.length + ' targets met. Not met: ') + bad.map(function (r) { return r.l; }).join(', ') : L('ผ่านเกณฑ์ครบ ' + j.length + ' ข้อ', 'All ' + j.length + ' targets met'));
    if (k && !risk()) { var d = K.delta(k); if (d.c != null) a.push(K.gap(L(k.l)) + ' ' + K.kf(k, d.c) + ' ' + K.unit(k) + (d.s ? ' ' + (en ? d.s.toLowerCase() + ' from ' : d.z ? 'เท่ากับ ' : d.s + ' จาก ') + K.spanText() : '')); }
    var q = k && dims(k)[0]; if (q && k.add && !(q.v[1] && q.v[1].v === q.v[0].v)) a.push(K.gap((fin() && k.id !== 'inc' ? L('จ่ายมากที่สุดคือ ', 'Largest expense: ') : en ? 'Highest: ' : 'มากที่สุดคือ ') + q.v[0].k + ' ') + K.kf(k, q.v[0].v) + ' ' + K.unit(k));
    if (K.memo().hasOpen) { var o = K.memo().all.filter(function (x) { return x.open === true; }), l = o.filter(function (x) { return M.overdue(x, m.now); }).length; if (law()) { var nx = nexts()[0]; a.push(L('คดีที่เปิดอยู่ ' + num(o.length) + ' คดี', num(o.length) + ' open matters')); if (nx) a.push(L('วันนัดถัดไป ', 'Next date: ') + day(nx.d) + ' ' + (nx.x !== nx.c && nx.x.t || w.ReportLaw.kind(nx.k)) + ' · ' + nx.c.t); } else if (fin()) { [['in', L('รอรับ ', 'To receive: ')], ['out', L('รอจ่าย ', 'To pay: ')]].forEach(function (q) { var r = w.ReportFin.waits(q[0]), n = r.filter(w.ReportFin.late).length; if (r.length) a.push(q[1] + K.big(M.sum(r, function (x) { return x.wait; })) + L(' บาท', ' THB') + (n ? L(' เลยกำหนด ' + num(n) + ' รายการ', ', ' + num(n) + ' overdue') : '')); }); } else if (hr()) { } else if (safe()) { var sd = w.ReportSafe.todo(), sl = sd.filter(w.ReportSafe.late).length; if (sd.length) a.push(L('ต้องแก้ ' + num(sd.length) + ' เรื่อง', num(sd.length) + ' items to fix') + (sl ? L(' เลยกำหนด ' + num(sl) + ' เรื่อง', ', ' + num(sl) + ' overdue') : '')); } else if (risk()) a.push(L('ความเสี่ยงที่เปิดอยู่ ' + num(o.length) + ' เรื่อง ระดับสูง ' + num(o.filter(function (x) { return x.score >= m.hi; }).length) + ' เรื่อง', num(o.length) + ' open risks, ' + num(o.filter(function (x) { return x.score >= m.hi; }).length) + ' high')); else a.push(o.length ? L('ยังไม่เสร็จ ' + num(o.length) + ' งาน' + (l ? ' เลยกำหนด ' + num(l) + ' งาน' : ''), num(o.length) + ' not finished' + (l ? ', ' + num(l) + ' overdue' : '')) : L('ไม่มีงานค้าง', 'Nothing open')); }
    return a;
  }
  function itSum(R) {
    var I = w.ReportIt, a = [], v = function (id) { return R.filter(function (r) { return r.id === id; })[0]; }, j = v('jobs'), d = v('done'), s = v('sla_fix'), o = I.open(), n = o.filter(I.late).length, rp = I.reps()[0], bad = R.filter(function (r) { return r.ok === false; });
    if (j) a.push(L('แจ้งเข้ามา ' + j.v + ' เรื่อง', j.v + ' tickets reported') + (d ? L(' ปิดแล้ว ' + d.v + ' เรื่อง', ', ' + d.v + ' closed') : '')); if (s) a.push(L('แก้ทันเวลา ', 'Fixed on time: ') + s.v + '%');
    if (K.memo().hasOpen) a.push(o.length ? L('ยังไม่ปิด ' + num(o.length) + ' เรื่อง', num(o.length) + ' still open') + (n ? L(' เกินเวลาแล้ว ' + num(n) + ' เรื่อง', ', ' + num(n) + ' late') : '') : L('ไม่มีงานค้าง', 'Nothing open'));
    if (rp) a.push(L('เสียซ้ำมากที่สุดใน 30 วัน: ', 'Most repeated in 30 days: ') + rp.sys + ' ' + rp.cat + ' ' + num(rp.r.length) + L(' ครั้ง', ' times')); if (bad.length) a.push(L('ยังไม่ถึงเกณฑ์: ', 'Targets not met: ') + bad.map(function (r) { return r.l; }).join(', '));
    return a;
  }
  function hrSum(R) {
    var H = w.ReportHr, a = [], v = function (id) { return R.filter(function (r) { return r.id === id; })[0]; }, h = v('head'), i = v('hire'), o = v('exit'), t = H.turn(), g = H.gaps().filter(function (q) { return q.z < 0; }), n = H.dues().filter(function (q) { return H.left(q) <= 60; }).length, bad = R.filter(function (r) { return r.ok === false; });
    if (h) a.push(L('พนักงาน ' + h.v + ' คน', h.v + ' employees') + (i || o ? ' (' + [i && L('เข้าใหม่ ', 'joined ') + i.v, o && L('ลาออก ', 'left ') + o.v].filter(Boolean).join(L(' ', ', ')) + ')' : ''));
    if (t) a.push(L('อัตราลาออก 12 เดือน ', '12-month turnover ') + num(t.r, 1) + '%');
    if (g.length) a.push(L('คนน้อยกว่าอัตราที่อนุมัติ ', 'Below approved headcount by ') + num(-M.sum(g, function (q) { return q.z; })) + L(' คน มากที่สุดคือ', ', most in ') + g[0].k + ' ' + num(-g[0].z) + L(' คน', ''));
    if (n) a.push(L('ครบกำหนดใน 60 วัน ' + num(n) + ' เรื่อง', num(n) + ' items due within 60 days')); if (bad.length) a.push(L('ยังไม่ถึงเกณฑ์: ', 'Targets not met: ') + bad.map(function (r) { return r.l; }).join(', '));
    return a;
  }
  function dims(k) { return K.m().dims.map(function (d, i) { return C.names || d[0] !== 'who' ? K.dimVals(i, k) : null; }).filter(Boolean).slice(0, 2); }

  /* ── ส่วนของเอกสาร: คืน [กว้าง, หัว, เนื้อ, ปุ่มแก้] หรือ null ── */
  function sections(R) {
    var m = K.m(), memo = K.memo(), D = lists(), O = [], add = function (id, w2, t, b, e) { if (b) O.push([id, w2, t, b, e || '']); };
    if (org()) { w.ReportOrg.client(add, C, edit('ogph', L('แนบรูป', 'Add photos'))); return O; }
    var S = P.sum || autoSum(R), ask = items('ask');
    add('sum', ask.length ? 7 : it() ? 5 : 12, risk() ? L('สรุป', 'Summary') : L('สรุปงวดนี้', 'This period'), '<ul class="rc-sum">' + S.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>', edit('sum'));
    add('ask', 5, D.ask.t, ask.map(function (x) { return line(esc(x.t), esc(x.n), x.d ? pill('warn', L('ภายใน ', 'By ') + dt(x.d)) : ''); }).join(''), edit('l:ask'));
    var g = R.some(function (r) { return r.g != null; }), pv = R.some(function (r) { return r.p; });
    var hasMx = risk() && w.ReportRisk.matrix(); add('res', hasMx ? 6 : it() && !ask.length ? 7 : 12, g ? L('ผลเทียบเกณฑ์', 'Results against targets') : L('ตัวเลขหลัก', 'Key figures'), table('rc-res', [[L('รายการ', 'Item')], g && [L('เกณฑ์', 'Target'), 'num'], [risk() ? L('ตอนนี้', 'Now') : L('งวดนี้', 'This period'), 'num'], pv && [L('งวดก่อน', 'Previous'), 'num pv'], g && [L('ผล', 'Result'), 'num']].filter(Boolean), R.map(function (r) {
      return [esc(r.l), g && (r.g == null ? '' : (r.good > 0 ? '≥ ' : '≤ ') + num(r.g, 2) + ' ' + esc(r.u)), '<b>' + r.v + '</b> ' + esc(r.u), pv && r.p, g && (r.ok == null ? '' : r.ok ? pill('ok', L('ผ่าน', 'Met')) : pill('err', L('ไม่ผ่าน', 'Not met')))].filter(function (c) { return c !== false; });
    })), R.some(function (r) { return r.good; }) ? edit('tg', L('ตั้งเกณฑ์', 'Set targets')) : '');
    if (m.tpl === 'maintenance' && w.ReportMnt) {
      var ct = w.ReportMnt.terms(0), lw = M.inspections(memo.all).slice(0, 15); add('terms', lw.length ? 5 : 12, L('ขอบเขตสัญญา', 'Contract scope'), ct.length && '<dl class="rv-kv">' + ct.map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('') + '</dl>');
      add('law', ct.length ? 7 : 12, L('ตรวจตามกฎหมายและสอบเทียบ', 'Required checks and calibration'), box(lw.map(function (q) { var n = Math.round((M.dayStart(q.d) - M.dayStart(m.now)) / M.DAY); return line(esc(w.ReportMnt.lawName(q.x)), esc(q.x.eqno || q.x.t), pill(n < 0 ? 'err' : n <= 30 ? 'warn' : '', (n < 0 ? L('เลยกำหนด ', 'Overdue since ') : L('ครบ ', 'Due ')) + day(q.d))); }).join(''), L('ตรวจตามกฎหมายและสอบเทียบ', 'Required checks and calibration')));
    }
    if (memo.pm && memo.cm) add('work', 12, L('งานตามแผนและงานซ่อม', 'Planned work and repairs'), table('rc-sm', [[L('งาน', 'Work')], [L('ทั้งหมด', 'All'), 'num'], [L('เสร็จ', 'Done'), 'num'], [L('ค้าง', 'Open'), 'num']], [[true, L('ตรวจตามแผน (PM)', 'Planned (PM)')], [false, L('ซ่อม (CM)', 'Repairs (CM)')]].map(function (q) { var r = memo.now.filter(function (x) { return x.pm === q[0]; }), c = function (v) { return num(r.filter(function (x) { return x.open === v; }).length); }; return [q[1], num(r.length), c(false), c(true)]; })));
    var o = memo.all.filter(function (x) { return x.open === true; }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity); });
    if (law()) {
      var hs = o.some(function (x) { return x.at != null; }), nd = nexts(), hd = heard();
      add('cases', 12, L('สถานะคดี', 'Status of each matter'), o.length && table('', [[L('คดี', 'Matter')], hs && [L('ขั้นที่อยู่', 'Current step')], !hs && [L('สถานะ', 'Status')], [L('นัดถัดไป', 'Next date'), 'num']].filter(Boolean), o.map(function (x) { var n = x.dates.filter(function (q) { return q.next && !q.x.priv; })[0]; return ['<b>' + esc(x.t) + '</b>', hs && x.at != null ? esc(x.steps[x.at].s.l) : esc(x.st), n ? day(n.d) : '']; })));
      add('heard', 12, L('ผลของนัดที่ผ่านมา', 'Past hearings'), hd.map(function (q) { var e = q[0].e; return '<div class="rl-r"><div><b>' + esc(q[0].t || w.ReportLaw.kind('hear')) + '</b><small>' + day(q[0].d) + '</small></div><p><span>' + esc(q[1].t) + '</span></p>' + (e.o || e.r !== 'ok' ? '<p>' + [e.r !== 'ok' ? L(w.ReportLaw.RES[e.r]) : '', esc(e.o || '')].filter(Boolean).join(' · ') + '</p>' : '') + (e.n ? '<p><span>' + L('ทำต่อ', 'Next') + '</span> ' + esc(e.n) + (e.dn ? ' ' + pill('ok', L('ทำแล้ว', 'Done')) : e.nd ? ' ' + pill('', L('ภายใน ', 'By ') + dt(e.nd)) : '') + '</p>' : '') + '</div>'; }).join(''));
      add('dates', 12, L('นัดและกำหนดที่จะถึง', 'Upcoming dates'), box(nd.slice(0, 15).map(function (q) { var kid = q.x !== q.c; return line(esc(kid ? q.x.t || w.ReportLaw.kind(q.k) : w.ReportLaw.kind(q.k)), esc([q.c.t, q.x.court || q.c.court].filter(Boolean).join(' · ')), pill('', day(q.d))); }).join(''), L('นัดและกำหนดที่จะถึง', 'Upcoming dates')));
    } else if (risk()) {
      var rk = w.ReportRisk, rr = memo.all.filter(function (x) { return x.open !== false; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); }), af = rr.some(function (x) { return x.rs != null; }), T5 = rr.slice(0, 15), kr = M.riskKris(memo.xt).filter(function (q) { return q.s; }), es = rk.evs().slice(0, 15), ac = rk.acts().filter(function (x) { return x.open !== false; }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity); }).slice(0, 15);
      var mt = function (x) { return x.mit || x.acts.map(function (a) { return a.t; }).join(', '); };
      add('mx', 6, L('โอกาสเกิดและความรุนแรง', 'Likelihood and severity'), hasMx);
      add('risks', 12, L('ความเสี่ยงสำคัญ', 'Main risks') + ' <small class="rv-n">' + num(rr.length) + '</small>', T5.length && table('', [[L('ความเสี่ยง', 'Risk')], T5.some(mt) && [L('มาตรการ', 'Mitigation')], [L('คะแนน', 'Score'), 'num'], af && [L('หลังมีมาตรการ', 'After'), 'num']].filter(Boolean), T5.map(function (x) { return ['<b>' + esc(x.t) + '</b>', T5.some(mt) && esc(mt(x)), x.score ? rk.dot(x.score) : '', af && (x.rs == null ? '' : rk.dot(x.rs))].filter(function (c) { return c !== false; }); })) + (rr.length > 15 ? '<p class="rc-more">' + L('และอีก ' + num(rr.length - 15) + ' เรื่อง', 'and ' + num(rr.length - 15) + ' more') + '</p>' : ''));
      add('acts', kr.length ? 7 : 12, L('มาตรการที่กำลังทำ', 'Actions under way'), ac.map(function (x) { var l = x.due && M.dayEnd(x.due) < m.now; return line(esc(x.kd === 'act' ? x.t : x.mit || x.t), x.of ? esc(x.of.t) : '', x.due ? pill(l ? 'err' : '', (l ? L('เลยกำหนด ', 'Overdue since ') : L('ภายใน ', 'By ')) + day(x.due)) : ''); }).join(''));
      add('kris', ac.length ? 5 : 12, L('สัญญาณเตือน', 'Warning signs'), kr.map(function (q) { return line(esc(q.x.t), rk.ksub(q), rk.kst(q.s)); }).join(''));
      add('evs', 12, L('เหตุที่เกิดจริง', 'What happened'), es.map(function (x) { return line(esc(x.t), [x.d ? day(x.d) : '', x.of && x.of.t !== x.t ? esc(x.of.t) : ''].filter(Boolean).join(' · '), C.money && x.loss ? '<b class="amt">' + num(x.loss) + L(' บาท', ' THB') + '</b>' : ''); }).join(''));
    } else if (fin()) {
      var F = w.ReportFin, bd = F.budgets(), wa = F.waits(), ba = C.money ? F.accounts() : [];
      add('bud', 12, L('ใช้จริงเทียบงบ', 'Spending against budget') + F.bspan(), bd.length && table('', [[L('หมวด', 'Category')], [L('งบ (บาท)', 'Budget (THB)'), 'num'], [L('ใช้จริง', 'Spent'), 'num'], [L('คงเหลือ', 'Left'), 'num']], bd.map(function (q) { var z = q.lim - q.v; return ['<b>' + esc(q.k) + '</b>', num(q.lim), num(q.v), z < 0 ? pill('err', L('เกิน ', 'Over ') + num(-z)) : num(z)]; })));
      add('due', 12, L('รอรับและรอจ่าย', 'To receive and pay') + ' <small class="rv-n">' + num(wa.length) + '</small>', wa.length && table('', [[L('รายการ', 'Item')], [''], [L('ครบกำหนด', 'Due'), 'num'], [L('บาท', 'THB'), 'num']], wa.slice(0, 15).map(function (x) { return ['<b>' + esc(x.t) + '</b>', x.side === 'in' ? L('รอรับ', 'To receive') : L('รอจ่าย', 'To pay'), !x.due ? '' : F.late(x) ? pill('err', day(x.due)) : day(x.due), num(x.wait, 2)]; })) + (wa.length > 15 ? '<p class="rc-more">' + L('และอีก ' + num(wa.length - 15) + ' รายการ', 'and ' + num(wa.length - 15) + ' more') + '</p>' : ''));
      add('bals', 12, L('เงินในบัญชี', 'Accounts'), ba.length && table('rc-sm', [[L('บัญชี', 'Account')], [L('บาท', 'THB'), 'num']], ba.map(function (q) { return [esc(q.k || L('ไม่ได้ระบุบัญชี', 'No account name')), num(q.v, 2)]; })));
    } else if (hr()) {
      var H = w.ReportHr, tn = H.turn(), gp = H.gaps(), jb = H.jobs(), du = H.dues().filter(function (q) { return H.left(q) <= 60; }), lt = H.leaveTypes(), tb = H.trainBy();
      add('turn', gp.length ? 5 : 12, L('คนออกใน 12 เดือน', 'Leavers in 12 months'), tn && table('rc-sm', [[''], ['', 'num']], [[L('ลาออก', 'Left'), num(tn.n) + L(' คน', '')], [L('พนักงานเฉลี่ย', 'Average headcount'), num(tn.avg, 1) + L(' คน', '')], [L('ออกภายในปีแรก', 'Left within a year'), num(tn.early) + L(' คน', '')]]));
      add('gap', tn ? 7 : 12, L('อัตราที่อนุมัติเทียบคนจริง', 'Approved and actual headcount'), gp.map(function (q) { return line(esc(q.k), L('มีจริง ' + num(q.v) + ' จาก ' + num(q.n) + ' คน', num(q.v) + ' of ' + num(q.n)), H.gapP(q)); }).join(''));
      add('jobs', 12, L('ตำแหน่งที่เปิดรับ', 'Open positions') + ' <small class="rv-n">' + num(jb.length) + '</small>', jb.slice(0, 15).map(function (x) { return line(esc(x.t), [esc(x.dept), x.cand != null ? L('ผู้สมัคร ' + num(x.cand) + ' คน', num(x.cand) + ' candidates') : ''].filter(Boolean).join(' · '), H.jobP(x)); }).join(''));
      add('lvt', tb.length ? 6 : 12, L('วันลาตามประเภท', 'Leave days by type'), lt.map(function (q) { return K.row(q.k, num(q.v, 1), 100 * q.v / lt[0].v); }).join(''));
      add('trn', lt.length ? 6 : 12, L('อบรมครบตามแผนก (%)', 'Training done by department (%)'), tb.map(function (q) { return K.row(q.k, num(q.v), q.v); }).join(''));
      /* ไม่ติ๊กแสดงชื่อ = นับตามเรื่อง ไม่มีรายคน */
      add('dues', 12, L('ครบกำหนดใน 60 วัน', 'Due within 60 days') + ' <small class="rv-n">' + num(du.length) + '</small>', C.names ? du.slice(0, 15).map(function (q) { return line(esc(q.x.t), [H.dueName(q), esc(q.x.dept)].filter(Boolean).join(' · '), H.dueP(q)); }).join('') : K.per1(du, H.dueName).map(function (q) { return line(q.k, '', pill('', num(q.r.length) + L(' คน', ''))); }).join(''));
    } else if (safe()) {
      var Z = w.ReportSafe, td = Z.todo(), rt = Z.rates(), ep = Z.exps(), sv = memo.now.filter(function (x) { return x.tier >= 2; }).sort(function (a, b) { return b.tier - a.tier || (b.d || 0) - (a.d || 0); });
      add('sev', 12, L('เหตุที่ต้องพบแพทย์หรือหยุดงาน', 'Medical-treatment and lost-time cases') + ' <small class="rv-n">' + num(sv.length) + '</small>', sv.slice(0, 15).map(function (x) { return line(esc(x.t), [x.d ? day(x.d) : '', esc(x.area || x.dept), esc(x.cause)].filter(Boolean).join(' · '), Z.tier(x)); }).join(''));
      add('rates', 12, L('อัตราการบาดเจ็บ ', 'Injury rates ') + (rt ? Z.span(rt) : ''), rt && table('rc-sm', [[Z.per()], [L('จำนวน', 'Count'), 'num'], [L('อัตรา', 'Rate'), 'num']], Z.rcols().map(function (c) { return [c[1], num(c[3]) + ' ' + c[4], '<b>' + num(rt[c[0]], 2) + '</b>']; }).concat([[L('ชั่วโมงทำงาน', 'Hours worked'), num(rt.h), '']])));
      add('fixes', ep.length ? 7 : 12, L('ที่ต้องแก้', 'To fix') + ' <small class="rv-n">' + num(td.length) + '</small>', td.slice(0, 15).map(function (x) { var l = Z.late(x); return line(esc(x.kd === 'inc' && x.fix || x.t), [x.of ? esc(x.of.t) : '', C.names ? esc(x.who) : ''].filter(Boolean).join(' · '), x.due ? pill(l ? 'err' : '', (l ? L('เลยกำหนด ', 'Overdue since ') : L('ภายใน ', 'By ')) + day(x.due)) : ''); }).join('') + (td.length > 15 ? '<p class="rc-more">' + L('และอีก ' + num(td.length - 15) + ' เรื่อง', 'and ' + num(td.length - 15) + ' more') + '</p>' : ''));
      add('exps', td.length ? 5 : 12, L('หมดอายุหรือใกล้หมด', 'Expired or expiring') + ' <small class="rv-n">' + num(ep.length) + '</small>', ep.slice(0, 15).map(function (x) { return line(esc(x.t), [C.names ? esc(x.per || x.who) : '', esc(x.dept)].filter(Boolean).join(' · '), Z.expP(x)); }).join(''));
    } else if (kp()) { w.ReportKpi.client(add, line, C.names);
    } else if (it()) {
      var I = w.ReportIt, ht = I.hot(), rs = I.reps(), top = function (a, n, f) { return a.slice(0, n).map(f).join('') + (a.length > n ? '<p class="rc-more">' + L('และอีก ' + num(a.length - n) + ' เรื่อง', 'and ' + num(a.length - n) + ' more') + '</p>' : ''); };
      add('open', rs.length ? 7 : 12, L('เรื่องที่ต้องเร่ง', 'Needs attention') + ' <small class="rv-n">' + num(ht.length) + '</small>', top(ht, 6, function (x) { return line(esc(x.t), [esc(x.pri), C.names ? esc(x.who) : ''].filter(Boolean).join(' · '), I.clk(x)); }));
      add('reps', ht.length ? 5 : 12, L('เสียซ้ำใน 30 วัน', 'Repeated in 30 days'), top(rs, 6, function (q) { return line(esc(q.sys), esc(q.cat), pill('warn', num(q.r.length) + L(' ครั้ง', ' times'))); }));
    } else if (o.length) add('open', 12, L('งานที่ยังไม่เสร็จ', 'Not finished yet') + ' <small class="rv-n">' + num(o.length) + '</small>', box(o.slice(0, 15).map(function (x) { var p = K.pillDue(x); return line(esc(x.t), [where(x), esc(x.st)].filter(Boolean).join(' · '), pill(p[0], esc(p[1]))); }).join(''), L('งานที่ยังไม่เสร็จ', 'Not finished yet')) + (o.length > 15 ? '<p class="rc-more">' + L('และอีก ' + num(o.length - 15) + ' งาน', 'and ' + num(o.length - 15) + ' more') + '</p>' : ''));
    var T = K.rv().sla || {}, ks = Object.keys(SLK).filter(function (s) { return hits(s, memo.now); });
    if (ks.length) { var pr = K.uniq(m.rows.map(function (x) { return x.pri; })).slice(0, 8); if (!pr.length) pr = [undefined]; if (it()) pr.sort(function (a, b) { return M.itRank(a) - M.itRank(b); }); add('sla', it() ? 6 : 12, it() ? L('แก้ทันเวลาตามความสำคัญ', 'Fixed on time by priority') : L('เวลาตาม SLA', 'Response times (SLA)'), table('', [[pr[0] ? L('ความสำคัญ', 'Priority') : '']].concat(ks.map(function (s) { return [slaNm(s)]; })), pr.map(function (p) { return [p ? esc(p) : L('ทุกงาน', 'All jobs')].concat(ks.map(function (s) { var t = M.slaTarget(T, p, s), h = hits(s, memo.now.filter(function (x) { return !p || x.pri === p; })); return t && h ? L('ใน ' + num(t, 1) + ' ชม. ทัน ' + num(h[0]) + ' จาก ' + num(h[1]) + ' งาน', num(h[0]) + ' of ' + num(h[1]) + ' within ' + num(t, 1) + ' h') : ''; })); }))); }
    var k = hr() ? m.kpis.filter(function (q) { return q.id === 'head'; })[0] : mainKpi(), B = k && m.dated && !hr() ? K.perList() : [], ds = k ? dims(k).slice(0, exec() ? 1 : 2) : []; if (kp()) ds = [];
    /* งานไอที: แจ้งตามระบบอยู่ข้างตารางเวลาแก้ ให้จบในหน้าเดียว */
    var dimsAdd = function () { ds.forEach(function (q, i) { add('dim' + i, it() && ks.length ? 6 : 12 / ds.length, q.h, q.v.slice(0, it() ? 5 : 7).map(function (x) { return K.row(x.k, K.kf(k, x.v), 100 * Math.abs(x.v) / Math.max.apply(null, q.v.map(function (y) { return Math.abs(y.v); }).concat(1e-9))); }).join('')); }); }; if (it()) dimsAdd();
    if (B.length > 1) {
      var v = B.map(function (b) { return M.value(m, k, memo.all, [b.from, b.to]); }), mx = Math.max.apply(null, v.map(function (q) { return Math.abs(q || 0); }).concat(1e-9)), st = Math.ceil(B.length / 12);
      if (v.some(function (q) { return q; })) add('trend', 12, K.gap(L(k.l)) + ' (' + esc(K.unit(k)) + ')', '<div class="rc-cols">' + B.map(function (b, i) { var s = (B.length - 1 - i) % st; return '<div><b>' + (s || v[i] == null ? '&nbsp;' : K.kf(k, v[i])) + '</b><i style="height:' + (110 * Math.abs(v[i] || 0) / mx).toFixed(1) + 'px"></i><small>' + (s ? '&nbsp;' : K.bLabel(b)) + '</small></div>'; }).join('') + '</div>');
    }
    if (!it()) dimsAdd();
    var rep = m.roles.eqno ? K.per1(memo.now.filter(function (x) { return x.pm === false; }), function (x) { return x.eqno; }).filter(function (q) { return q.r.length > 1; }).slice(0, 6) : [];
    add('rep', 12, L('เครื่องที่เสียซ้ำ', 'Repeat failures'), rep.map(function (q) { var x = q.r[0]; return line(esc(q.k), K.uniq([x.dim.eqtype, x.site || x.building, x.dim.fail]).slice(0, 2).map(esc).join(' · '), pill(q.r.length > 3 ? 'err' : 'warn', num(q.r.length) + L(' ครั้ง', ' times'))); }).join(''));
    var pl = items('plan'); add('plan', 12, D.plan.t, pl.length && table('', D.plan.f.filter(function (f) { return f[0] !== 'w' || C.names; }).map(function (f) { return [f[1], f[0] === 'd' ? 'num' : '']; }), pl.map(function (x) { return [('<b>' + esc(x.t) + '</b>'), esc(x.c), esc(x.x)].concat(C.names ? [esc(x.w)] : [], [dt(x.d)]); })), edit('l:plan'));
    var pm = items('prom'), bl = items('bill');
    add('prom', bl.length ? 6 : 12, D.prom.t, pm.map(function (x) { return line(esc(x.t), '', x.ok ? pill('ok', L('ทำแล้ว', 'Done')) : pill('warn', L('กำลังทำ', 'In progress'))); }).join(''), edit('l:prom'));
    if (D.bill) add('bill', pm.length ? 6 : 12, D.bill.t, bl.length && table('rc-sm', [[L('รายการ', 'Item')], [L('บาท', 'THB'), 'num']], bl.map(function (x) { return [esc(x.t), num(x.a, 2)]; }).concat([['<b>' + L('รวม', 'Total') + '</b>', '<b>' + num(M.sum(bl, function (x) { return x.a; }), 2) + '</b>']])), edit('l:bill'));
    add('sign', 12, L('ลงนาม', 'Signatures'), '<div class="rc-sign">' + [['sa', L('ผู้จัดทำ', 'Prepared by'), C.by], ['sb', L('ผู้ตรวจรับ', 'Accepted by'), '']].map(function (q) {
      var s = P[q[0]], old = s && s.f !== print(); if (old) s = null;
      return '<div><div class="ln">' + (s ? ink(s.s) : '') + '</div><b>' + esc(s && s.n || q[2] || q[1]) + '</b><small>' + (s && s.n || q[2] ? q[1] + ' · ' : '') + L('วันที่ ', 'Date ') + (s ? dt(s.d) : '____ / ____ / ____') + '</small>' + (old ? '<small class="bad rc-ed">' + L('ข้อมูลเปลี่ยนหลังเซ็น ต้องเซ็นใหม่', 'Data changed after signing. Sign again.') + '</small>' : '') + '<button type="button" class="btn sm rc-ed" data-a="s:' + q[0] + '">' + ic('pencil') + (s ? L('เซ็นใหม่', 'Sign again') : L('เซ็น', 'Sign')) + '</button></div>';
    }).join('') + '</div>');
    evidence(add); // ท้ายสุดเป็นเอกสารแนบ: ยาวตามจำนวนงาน ไม่ดันหน้าลงนามออกไป
    return O;
  }
  function proof(x) { var e = ev(x); return '<div class="rc-ph">' + [['b', L('ก่อน', 'Before')], ['a', L('หลัง', 'After')]].map(function (q) { return e[q[0]] ? '<figure><img src="' + esc(e[q[0]]) + '" alt="' + esc(q[1] + ' ' + x.t) + '"><figcaption>' + q[1] + '</figcaption></figure>' : ''; }).join('') + (e.s ? '<figure class="sg">' + ink(e.s) + '<figcaption>' + esc(e.w || L('ผู้รับงาน', 'Accepted by')) + ' · ' + dt(e.d) + '</figcaption></figure>' : '') + '</div>'; }
  function evidence(add) {
    var J = doneJobs(); jobs = {}; if (!J.length) return; J.forEach(function (x) { jobs[ek(x)] = x; }); if (it()) { J = J.filter(function (x) { var e = ev(x); return e.b || e.a || e.s; }); if (!J.length) return; } // ฉบับผู้บริหารหน้าเดียว: เฉพาะเรื่องที่แนบหลักฐานไว้
    var has = function (f) { return J.some(function (x) { return f(x); }); }, res = function (x) { return ev(x).r || x.res || ''; }, rc = function (x) { return ev(x).w || x.recv || ''; };
    var H = [[safe() ? L('เรื่อง', 'Item') : L('งาน', 'Job')], has(function (x) { return x.rep; }) && [L('แจ้ง', 'Reported'), '', function (x) { return hm(x.rep); }], !it() && has(function (x) { return x.rep && x.start; }) && [L('ถึงหน้างาน', 'Arrived'), '', function (x) { return hm(x.start); }], has(function (x) { return x.end; }) && [L('เสร็จ', 'Finished'), '', function (x) { return hm(x.end); }],
      C.names && has(function (x) { return x.who; }) && [L('ผู้ทำ', 'Done by'), '', function (x) { return esc(x.who); }], has(res) && [L('ผลงาน', 'Result'), '', function (x) { return esc(res(x)); }], has(function (x) { return rc(x) || ev(x).s; }) && [L('ผู้รับงาน', 'Accepted by'), '', function (x) { return esc(rc(x) || (ev(x).s ? L('เซ็นแล้ว', 'Signed') : '')); }]].filter(Boolean);
    var full = J.filter(function (x) { var e = ev(x); return e.b || e.a || e.s; });
    add('ev', 12, (safe() ? L('ที่แก้เสร็จแล้ว', 'Fixed') : L('งานที่ส่งมอบ', 'Delivered work')) + ' <small class="rv-n">' + num(J.length) + '</small>',
      '<div class="rc-scr">' + table('', H, J.slice(0, 200).map(function (x) { return H.map(function (h, i) { return i ? h[2](x) : '<b>' + esc(x.t) + '</b><small>' + [K.m().roles.id && x.id !== x.t ? esc(x.id) : '', where(x)].filter(Boolean).join(' · ') + '</small>'; }); })) + '</div>' + (J.length > 200 ? '<p class="rc-more">' + L('และอีก ' + num(J.length - 200) + ' งาน', 'and ' + num(J.length - 200) + ' more') + '</p>' : '') +
      (full.length ? '<div class="rc-jobs">' + full.map(function (x) {
        return '<div class="rc-job"><div class="rc-jh"><b>' + esc(x.t) + '</b><button type="button" class="btn ghost sm rc-ed" data-job="' + esc(ek(x)) + '">' + L('แก้', 'Edit') + '</button></div>' + proof(x) + '</div>';
      }).join('') + '</div>' : ''), edit('ev', L('แนบหลักฐาน', 'Add evidence')));
  }
  /* ลายเซ็นท้ายเอกสารผูกกับข้อมูลที่เซ็น: ข้อมูล/ข้อความ/เกณฑ์เปลี่ยน = ลายเซ็นไม่ขึ้นจนกว่าจะเซ็นใหม่ */
  function print() {
    var s = JSON.stringify([K.memo().now.map(function (x) { return [x.t, x.st, x.end ? +x.end : 0, x.cost, x.down, x.act]; }), P.sum, P.ask, items('plan'), P.prom, P.bill, C.tg, C.no, C.cu, K.rv().sla, K.rv().ct, K.rv().pj].concat(kp() ? [w.ReportKpi.sig()] : it() ? [w.ReportIt.open().map(function (x) { return [x.t, x.pri]; })] : [])), h = 5381, hd = law() ? heard() : []; if (fin()) s += JSON.stringify([K.memo().now.map(function (x) { return [x.inc, x.exp]; }), w.ReportFin.waits().map(function (x) { return [x.i, x.wait, x.due ? +x.due : 0]; }), w.ReportFin.budgets().map(function (q) { return [q.k, q.lim, q.v]; }), C.money && w.ReportFin.accounts().map(function (q) { return [q.k, q.v]; })]); if (hr()) s += JSON.stringify([C.names, K.memo().all.concat(K.memo().xt).map(function (x) { return [x.kd, x.t, x.dept, x.start, x.end, x.gone, x.train, x.prob, x.cend, x.exp, x.days, x.ltype, x.n, x.open, x.cand, x.wait, x.no, x.drop]; })]); if (safe()) s += JSON.stringify([K.rv().sb, C.names, C.inj, C.hn, K.memo().all.concat(K.memo().xt).map(function (x) { return [x.kd, x.t, x.tier, x.lost, x.hrs, x.open, x.cause, x.d ? +x.d : 0, x.due ? +x.due : 0, x.exp ? +x.exp : 0]; })]); if (risk()) s += JSON.stringify(K.memo().all.concat(K.memo().xt).map(function (x) { return [x.score, x.rs, x.mit, x.v, x.loss, x.prog, x.due ? +x.due : 0]; })); if (hd.length) s += JSON.stringify(hd.map(function (q) { var e = q[0].e; return [+q[0].d, q[0].t, q[1].t, e.r, e.o, e.n, e.nd]; }));
    for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h;
  }

  /* ความลับลูกความ: ฉบับลูกค้าของกฎหมายควรมีลูกความรายเดียว — มีหลายรายขึ้นเตือนพร้อมช่องเลือก */
  function oneClient() {
    if (!law()) return ''; var a = K.uniq(K.m().rows.map(function (x) { return x.client; })).sort(), n = K.uniq(K.memo().all.map(function (x) { return x.client; })); if (a.length < 2) return '';
    return '<label class="rc-one' + (n.length > 1 ? ' bad' : '') + '"><span>' + (n.length > 1 ? L('มีข้อมูลลูกความ ' + num(n.length) + ' ราย', 'Shows ' + num(n.length) + ' clients') : L('ลูกความ', 'Client')) + '</span><select class="select" data-one><option value="">' + L('ทุกราย', 'All clients') + '</option>' + a.map(function (v) { return '<option' + (n.length === 1 && n[0] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>';
  }
  function title() { var m = K.m(); return C.ti || (org() ? L('ผังองค์กร', 'Org chart') : law() ? L('รายงานความคืบหน้าคดี', 'Case progress report') : m.tpl && m.spec.l && M.SPEC[m.tpl] ? L('รายงาน' + L(m.spec.l), L(m.spec.l) + ' report') : app.state.reportName || L('รายงาน', 'Report')); }
  function load(a) { app = a; C = a.state.rv.client || {}; ['hide', 'tg', 'ev', 'p'].forEach(function (k) { C[k] = C[k] || {}; }); P = C.p[pkey()] || {}; }
  /* หัวกระดาษแบบสำนักงานกฎหมาย: ช่องที่ไม่มีข้อมูลไม่แสดง · รายงานคดีเดียวขึ้นเลขคดีและศาลแทนจำนวนคดี */
  function letter(span) {
    var f = firm(), lg = logo(), A = K.memo().all, c = A.length === 1 && A[0], cu = C.cu || shown('client'), by = C.by || shown('who');
    var kv = [cu && [L('เสนอ', 'For'), cu], by && [L('ทนายความผู้รับผิดชอบ', 'Attorney'), by], c ? !c.nid && [L('เลขคดี', 'Case no.'), c.id] : [L('คดีในรายงาน', 'Matters'), num(A.length) + L(' คดี', '')], c && c.court && [L('ศาล', 'Court'), c.court], P.rn && [L('เลขที่รายงาน', 'Report no.'), P.rn], C.no && [L('สัญญา', 'Contract'), C.no]].filter(Boolean);
    return (f.nm || f.ad || lg ? '<div class="rl-hd">' + (lg ? '<img src="' + esc(lg) + '" alt="' + L('โลโก้', 'Logo') + '">' : '') + '<div>' + (f.nm ? '<b>' + esc(f.nm) + '</b>' : '') + (f.ad ? '<small>' + esc(f.ad) + '</small>' : '') + '</div></div>' : '') +
      '<div class="rl-ti"><h2>' + esc(title()) + '</h2><span>' + (span ? day(span[0]) + ' – ' + day(span[1]) : day(K.m().now)) + '</span></div><dl class="rl-kv">' + kv.map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + esc(q[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function render(a) {
    app = a; host = document.getElementById('rcView');
    if (!host.__wired) { host.__wired = 1; host.addEventListener('click', onClick); host.addEventListener('change', function (e) { if (e.target.hasAttribute('data-one')) { K.setDim('client', e.target.value); K.changed(); } }); }
    if (!K.prep(a)) { host.innerHTML = '<div class="card">' + K.none(L('ไฟล์นี้ยังไม่มีข้อมูล', 'This file has no data yet')) + '</div>'; return; }
    load(a);
    var R = results(), O = sections(R), r = K.rng(), m = K.m(), j = R.filter(function (q) { return q.ok != null; }), ok = j.filter(function (q) { return q.ok; }).length, D = lists();
    avail = O.map(function (q) { return [q[0], q[2].replace(/ <small.*/, '')]; });
    var span = risk() || kp() || org() ? null : r || (m.dated ? [m.first, m.last] : null), kv = [kp() && w.ReportKpi.when() ? [L('งวด', 'Period'), w.ReportKpi.when()] : [span ? L('งวด', 'Period') : L('ข้อมูล ณ วันที่', 'As of'), span ? (r && K.yp() ? K.perT() + ' · ' : '') + day(span[0]) + ' – ' + day(span[1]) : day(m.now)], C.no && [L('สัญญา', 'Contract'), esc(C.no)], C.by && [L('ผู้จัดทำ', 'Prepared by'), esc(C.by)]].filter(Boolean);
    var miss = Object.keys(D).filter(function (k) { return !items(k).length && !C.hide[k]; });
    host.innerHTML = '<div class="rc-bar rc-ed"><button type="button" class="btn" data-a="set">' + ic('sliders-horizontal') + L('เลือกสิ่งที่ส่ง', 'Choose what to send') + '</button>' + oneClient() + '</div>' +
      '<section class="card rc-cover' + (law() ? ' rl-cv' : '') + '">' + (law() ? letter(span) : '<div class="rc-top">' + (C.logo ? '<img src="' + esc(C.logo) + '" alt="' + L('โลโก้', 'Logo') + '">' : '') + '<div class="grow"><h2>' + esc(title()) + '</h2>' + (C.cu ? '<p>' + L('เสนอ ', 'For ') + esc(C.cu) + '</p>' : '') + '</div><dl>' + kv.map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>'; }).join('') + '</dl></div>') +
      (j.length ? '<div class="rc-score"><b>' + ok + '/' + j.length + '</b><span>' + L('ผ่านเกณฑ์', 'targets met') + '</span><div aria-hidden="true">' + j.slice().sort(function (x, y) { return y.ok - x.ok; }).map(function (q) { return '<i class="' + (q.ok ? 'ok' : 'er') + '"></i>'; }).join('') + '</div></div>' : '') + '</section>' +
      K.grid(O.filter(function (q) { return !C.hide[q[0]]; }).map(function (q) { return [q[1], q[2] + q[4], q[3], '', q[0]]; })) +
      (miss.length ? '<div class="rc-add rc-ed">' + miss.map(function (k) { return '<button type="button" class="btn ghost" data-a="l:' + k + '">' + ic('plus') + D[k].t + '</button>'; }).join('') + '</div>' : '');
    names(); K.syncBar();
  }
  function save() { C.p[pkey()] = P; app.state.rv.client = C; app.persist(); app.rerender(); }

  /* ── ซ่อนชื่อผู้บาดเจ็บ ── ชื่อจากคอลัมน์ผู้บาดเจ็บ + ที่ผู้ใช้พิมพ์เพิ่ม แทนในทุกข้อความของฉบับลูกค้า (รวมไฟล์ที่ส่งออก เพราะส่งออกจากหน้านี้)
     shortcut: ชื่อที่ไม่ได้อยู่ในคอลัมน์จับได้เฉพาะที่มีคำนำหน้าและเตือนให้พิมพ์เอง ภาษาไทยไม่เว้นวรรคจึงแทนให้อัตโนมัติไม่ได้ */
  var PRE = '(?:นางสาว|นาย|นาง|น\\.ส\\.|คุณ|Mrs?\\.?|Ms\\.?)', JOB = /^(พนักงาน|คนงาน|หัวหน้า|ช่าง|ลูกจ้าง|แม่บ้าน|ผู้รับเหมา|ผู้บาดเจ็บ|worker|employee|staff|operator)/i;
  function hidden() {
    var o = {}, a = K.m().rows.map(function (x) { return x.kd === 'inc' && x.per || ''; }).concat(C.hn || '').join('\n').split(/[,;\/\n]+|\sและ\s/);
    a.forEach(function (n) { n = n.trim().replace(new RegExp('^' + PRE + '\\s*', 'i'), ''); if (n.length < 2 || /^(ไม่มี|ไม่ระบุ|none|n\/?a|-+|\d+)$/i.test(n)) return; o[n] = 1; var f = n.split(/\s+/)[0]; if (f !== n && f.length > 3 && !JOB.test(f)) o[f] = 1; });
    return Object.keys(o).sort(function (p, q) { return q.length - p.length; });
  }
  function rx(a) { return new RegExp('(?:' + PRE + '\\s*)?(?:' + a.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'); }).join('|') + ')', 'gi'); }
  function mask(root) {
    var a = hidden(), n = 0; if (!a.length || C.inj) return 0; var r = rx(a), to = L('ผู้บาดเจ็บ', 'the injured person'), sub = function (s) { return s.replace(r, function () { n++; return to; }); }, tw = document.createTreeWalker(root, 4), t;
    while ((t = tw.nextNode())) { var v = sub(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v; }
    [].forEach.call(root.querySelectorAll('[alt],[title],[aria-label]'), function (e) { ['alt', 'title', 'aria-label'].forEach(function (k) { var v = e.getAttribute(k); if (v && r.test(v)) { r.lastIndex = 0; e.setAttribute(k, v.replace(r, to)); } r.lastIndex = 0; }); }); return n;
  }
  function maybe(root) { var q = new RegExp('(?:^|[\\s(,:])((?:' + PRE.slice(3, -1) + ')(?!ผู้บาดเจ็บ|จ้าง|ช่าง|หน้า|แพทย์|พยาบาล|ภาพ|สมบัติ|ลักษณะ|ค่า|the injured)\\s?[ก-๙A-Za-z]{2,14})', 'i').exec(root.textContent); return q ? q[1] : ''; }
  function names() {
    if (!safe()) return; var b = host.querySelector('.rc-bar'), n = mask(host), g = C.inj ? '' : [].map.call(host.querySelectorAll('.rv-li b,.rv-li small,.rc-t td,.rc-sum li,.rc-job b'), maybe).filter(Boolean)[0]; if (!n && !g) return;
    b.insertAdjacentHTML('afterend', '<div class="callout ' + (g ? 'warn' : '') + ' rc-ed" role="status">' + [n ? L('ซ่อนชื่อผู้บาดเจ็บแล้ว ' + num(n) + ' จุด', 'Injured person hidden in ' + num(n) + (n === 1 ? ' place' : ' places')) : '', g ? L('อาจยังมีชื่อคน: ', 'May still contain a name: ') + esc(g) : ''].filter(Boolean).join(' · ') + ' <button type="button" class="btn ghost sm" data-a="set">' + L('ตั้งค่าชื่อ', 'Name settings') + '</button></div>');
  }

  /* ── กล่องแก้ไข ── */
  function dlg(t, body, ok, wire) {
    var d = document.createElement('dialog'); d.className = 'dialog dialog-form kp-d'; d.setAttribute('aria-labelledby', 'rcDlgT');
    d.innerHTML = '<div class="dialog-head"><h2 id="rcDlgT">' + t + '</h2><button type="button" class="btn ghost icon sm" data-x aria-label="' + L('ปิด', 'Close') + '">' + ic('x') + '</button></div><div class="dialog-body" data-i18n-skip>' + body + '<p class="form-msg" role="alert"></p></div>' + (ok ? '<div class="dialog-foot"><button type="button" class="btn" data-x>' + L('ยกเลิก', 'Cancel') + '</button><button type="button" class="btn primary" data-ok>' + L('บันทึก', 'Save') + '</button></div>' : '');
    d.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) d.close(); else if (e.target.closest('[data-ok]')) { var er = ok(d); if (er) { d.querySelector('.form-msg').textContent = er; return; } d.close(); save(); } });
    d.addEventListener('close', function () { d.remove(); }); document.body.appendChild(d); if (wire) wire(d); d.showModal(); return K.lines(d);
  }
  function fld(id, l, v, type, x) { return '<div class="field"><label for="rc-' + id + '">' + l + '</label>' + (type === 'area' ? '<textarea class="textarea" id="rc-' + id + '" rows="5">' + esc(v) + '</textarea>' : '<input class="input" id="rc-' + id + '" type="' + (type || 'text') + '" value="' + esc(v) + '" ' + (x || '') + '>') + '</div>'; }
  function chk(attr, l, on) { return '<label class="check"><input type="checkbox" ' + attr + (on ? ' checked' : '') + '> ' + l + '</label>'; }
  function val(d, id) { return d.querySelector('#rc-' + id).value.trim(); }
  /* ย่อรูปก่อนเก็บ: รูปจากมือถือหลาย MB ต่อใบจะทำให้รายงานบันทึกไม่ลง */
  function shrink(f, max, type) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), i = new Image(); i.onerror = function () { URL.revokeObjectURL(u); no(); };
      i.onload = function () { var s = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * s)); c.height = Math.max(1, Math.round(i.naturalHeight * s)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL(type, .82)); }; i.src = u;
    });
  }
  function photo(id, l, src) { return '<div class="field"><label for="rc-' + id + '">' + l + '</label><div class="rc-pick" data-ph="' + id + '">' + (src ? '<img src="' + esc(src) + '" alt="' + l + '">' : '') + '<input class="sr-only" type="file" accept="image/*" id="rc-' + id + '"><label class="btn ghost sm" for="rc-' + id + '">' + ic('image') + L('แนบรูป', 'Add photo') + '</label><button type="button" class="btn ghost sm" data-rm="' + id + '"' + (src ? '' : ' hidden') + '>' + L('เอาออก', 'Remove') + '</button></div></div>'; }
  function wirePhotos(d, o, max, type, cut) { // cut = ตัวย่อรูปของแบบรายงานเอง (รูปหน้าคน)
    d.addEventListener('change', function (e) {
      var b = e.target.closest('[data-ph]'), f = b && e.target.files && e.target.files[0]; if (!f) return; var ok = d.querySelector('[data-ok]'); ok.disabled = true; d.querySelector('.form-msg').textContent = '';
      (cut ? cut(f) : shrink(f, max, type)).then(function (u) { o[b.getAttribute('data-ph')] = u; var i = b.querySelector('img') || b.insertBefore(document.createElement('img'), b.firstChild); i.src = u; i.alt = ''; b.querySelector('[data-rm]').hidden = false; }, function () { d.querySelector('.form-msg').textContent = L('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG', 'Could not open this image. Try JPG or PNG.'); }).then(function () { ok.disabled = false; e.target.value = ''; });
    });
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; delete o[b.getAttribute('data-rm')]; var i = b.parentNode.querySelector('img'); if (i) i.remove(); b.hidden = true; });
  }
  /* รูปถ่ายลายเซ็นบนกระดาษ: ปรับกระดาษ (รวมเงา) ให้ขาวแล้วตัดขอบว่าง · แยกหมึกไม่ออก = ใช้รูปเดิมทั้งรูป */
  function cleanSign(u) {
    return new Promise(function (ok, no) {
      var im = new Image(); im.onerror = no; im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, G = 12, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
        g.fillStyle = 'white'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0); // PNG พื้นใสกลายเป็นพื้นขาว
        var D = g.getImageData(0, 0, w, h), p = D.data, bg = [], top = 0, n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, x, y, i;
        function lum(i) { return p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; }
        function cell(x, y) { return Math.floor(y * G / h) * G + Math.floor(x * G / w); }
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = cell(x, y); bg[i] = Math.max(bg[i] || 0, lum((y * w + x) * 4)); top = Math.max(top, bg[i]); }
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
          i = (y * w + x) * 4; var a = Math.max(0, Math.min(1, (.8 - lum(i) / Math.max(bg[cell(x, y)] || 0, top * .5, 1)) / .25));
          for (var k = 0; k < 3; k++) p[i + k] = 255 - (255 - p[i + k]) * a;
          if (a > .5) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        }
        if (n < 20 || n > w * h * .4) return ok(u);
        g.putImageData(D, 0, 0); var m = 6, o = document.createElement('canvas'); x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); o.width = Math.min(w, x1 + m + 1) - x0; o.height = Math.min(h, y1 + m + 1) - y0;
        o.getContext('2d').drawImage(c, -x0, -y0); ok(o.toDataURL('image/png'));
      }; im.src = u;
    });
  }
  function pad(v) { return '<div class="field"><span class="rc-lb">' + L('ลายเซ็น', 'Signature') + '</span><div class="rc-pad"><div data-ink>' + ink(v || '') + '</div><input type="file" accept="image/*" hidden aria-label="' + L('แนบรูปลายเซ็น', 'Attach signature image') + '"><div class="rc-pick"><button type="button" class="btn sm" data-att>' + ic('image') + L('แนบรูปลายเซ็น', 'Attach image') + '</button><button type="button" class="btn ghost sm" data-clr>' + L('ล้าง', 'Clear') + '</button></div></div></div>'; }
  function wirePad(d, o) {
    var box = d.querySelector('[data-ink]'), file = d.querySelector('.rc-pad input'), msg = d.querySelector('.form-msg'), on = false;
    function at(e) { var q = new DOMPoint(e.clientX, e.clientY).matrixTransform(box.firstChild.getScreenCTM().inverse()); return q.x.toFixed(1) + ' ' + q.y.toFixed(1); }
    function put(t) { o.s = (o.s || '') + t; box.querySelector('path').setAttribute('d', o.s); }
    box.addEventListener('pointerdown', function (e) { if (isPic(o.s)) return; e.preventDefault(); on = true; box.setPointerCapture(e.pointerId); put('M' + at(e)); });
    box.addEventListener('pointermove', function (e) { if (on) put('L' + at(e)); });
    ['pointerup', 'pointercancel'].forEach(function (n) { box.addEventListener(n, function () { on = false; }); });
    d.querySelector('[data-clr]').onclick = function () { o.s = ''; box.innerHTML = ink(''); };
    d.querySelector('[data-att]').onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files[0], ok = d.querySelector('[data-ok]'); if (!f) return; ok.disabled = true; msg.textContent = '';
      shrink(f, 900, 'image/png').then(cleanSign).then(function (u) { o.s = u; box.innerHTML = ink(u); }).catch(function () { msg.textContent = L('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG', 'Could not open this image. Try JPG or PNG.'); }).then(function () { ok.disabled = false; file.value = ''; });
    };
  }

  function editList(id) {
    var D = lists()[id], a = items(id).map(function (x) { return Object.assign({}, x); }); if (!a.length) a.push({});
    function rowH(x, i) { return '<fieldset class="rc-er"><legend>' + (i + 1) + '</legend>' + D.f.map(function (f) { return f[2] === 'checkbox' ? chk('data-f="ok"', f[1], x.ok) : '<div class="field"><label for="rc-' + i + f[0] + '">' + f[1] + '</label><input class="input" id="rc-' + i + f[0] + '" data-f="' + f[0] + '" type="' + (f[2] || 'text') + '"' + (f[2] === 'number' ? ' step="any" inputmode="decimal"' : '') + ' value="' + esc(x[f[0]]) + '"></div>'; }).join('') + '<button type="button" class="btn ghost sm" data-del="' + i + '">' + L('ลบรายการนี้', 'Remove item') + '</button></fieldset>'; }
    function read(d) { return [].map.call(d.querySelectorAll('.rc-er'), function (r) { var o = {}; [].forEach.call(r.querySelectorAll('[data-f]'), function (i) { o[i.getAttribute('data-f')] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value.trim(); }); return o; }); }
    dlg(D.t, '<div data-rows></div><button type="button" class="btn" data-new>' + ic('plus') + L('เพิ่มรายการ', 'Add item') + '</button>', function (d) { P[id] = read(d).filter(function (x) { return x.t; }); }, function (d) {
      var box = d.querySelector('[data-rows]'), draw = function () { box.innerHTML = a.map(rowH).join(''); }; draw();
      d.addEventListener('click', function (e) { var x = e.target.closest('[data-del]'), n = e.target.closest('[data-new]'); if (!x && !n) return; a = read(d); if (x) a.splice(+x.getAttribute('data-del'), 1); else a.push({}); draw(); K.lines(d); if (n) box.lastChild.querySelector('input').focus(); });
    });
  }
  function settings() {
    var lw = law(), f0 = firm(), o = { logo: logo() || undefined }, lg0 = o.logo, cost = costK() || fin() && w.ReportFin.accounts().length || risk() && K.m().xt.some(function (x) { return x.kd === 'ev' && x.loss; }) || law() && K.m().kpis.some(function (k) { return LAWINT[k.id]; });
    dlg(L('เลือกสิ่งที่ส่ง', 'Choose what to send'), (lw ? fld('nm', L('ชื่อสำนักงาน', 'Firm name'), f0.nm) + fld('ad', L('ที่อยู่และเบอร์โทร', 'Address and phone'), f0.ad) + photo('logo', L('โลโก้', 'Logo'), o.logo) : '') + fld('ti', L('หัวรายงาน', 'Title'), title()) + fld('cu', exec() ? L('ผู้รับรายงาน', 'Reader') : L('ชื่อลูกค้า', 'Client'), C.cu) + (hr() ? '<input type="hidden" id="rc-no" value="' + esc(C.no) + '">' : fld('no', L('เลขที่สัญญา', 'Contract no.'), C.no)) + (lw ? fld('rn', L('เลขที่รายงาน', 'Report no.'), P.rn) : '') + fld('by', lw ? L('ทนายความผู้รับผิดชอบ', 'Attorney') : L('ผู้จัดทำ', 'Prepared by'), C.by) + (lw ? '' : photo('logo', L('โลโก้', 'Logo'), C.logo)) +
      (safe() ? fld('hn', L('ชื่ออื่นที่ต้องซ่อน (คั่นด้วยจุลภาค)', 'Other names to hide (comma separated)'), C.hn) : '') + '<div class="rc-cks">' + chk('data-c="names"', L('แสดงชื่อพนักงาน', 'Show staff names'), org() ? C.names !== false : C.names) + (org() ? chk('data-c="pho"', L('แสดงรูป', 'Show photos'), C.pho !== false) : '') + (safe() ? chk('data-c="inj"', L('แสดงชื่อผู้บาดเจ็บ', 'Show injured people\'s names'), C.inj) : '') + (cost ? chk('data-c="money"', fin() ? L('แสดงเงินในบัญชี', 'Show account balances') : law() ? L('แสดงยอดเงินและชั่วโมง', 'Show amounts and hours') : L('แสดงค่าใช้จ่ายภายใน', 'Show internal costs'), C.money) : '') + '</div><div class="rc-cks">' + (org() ? [] : avail).map(function (q) { return chk('data-h="' + q[0] + '"', q[1], !C.hide[q[0]]); }).join('') + '</div>', function (d) {
      var ti = val(d, 'ti'); if (ti !== title()) C.ti = ti; ['cu', 'no', 'by'].concat(safe() ? 'hn' : []).forEach(function (k) { C[k] = val(d, k); }); if (!lw) C.logo = o.logo; else {
        var nf = { nm: val(d, 'nm'), ad: val(d, 'ad') }; if (o.logo !== lg0) delete C.logo; nf.logo = o.logo !== lg0 ? o.logo : f0.logo; if (val(d, 'rn')) P.rn = val(d, 'rn'); else delete P.rn;
        if (nf.nm !== (f0.nm || '') || nf.ad !== (f0.ad || '') || nf.logo !== f0.logo) { try { localStorage.setItem(FIRM, JSON.stringify(nf)); } catch (e) { w.tanotToast(L('พื้นที่เก็บข้อมูลเต็ม ยังไม่ได้บันทึกหัวกระดาษ', 'Storage is full. The letterhead was not saved.'), 'err'); } }
      }
      [].forEach.call(d.querySelectorAll('[data-c]'), function (i) { C[i.getAttribute('data-c')] = i.checked; }); [].forEach.call(d.querySelectorAll('[data-h]'), function (i) { C.hide[i.getAttribute('data-h')] = !i.checked; });
    }, function (d) { wirePhotos(d, o, 480, 'image/png'); });
  }
  function targets() {
    var R = results().filter(function (r) { return r.good; });
    dlg(L('ตั้งเกณฑ์', 'Set targets'), R.map(function (r) { return fld('g-' + r.id, esc(r.l) + ' ' + (r.good > 0 ? L('ไม่น้อยกว่า', 'at least') : L('ไม่เกิน', 'at most')) + ' (' + esc(r.u) + ')', r.g == null ? '' : r.g, 'number', 'step="any" min="0" inputmode="decimal"'); }).join(''), function (d) { R.forEach(function (r) { var v = val(d, 'g-' + r.id); if (v === '') delete C.tg[r.id]; else C.tg[r.id] = +v; }); });
  }
  function pickJob() {
    dlg(L('แนบหลักฐาน', 'Add evidence'), '<div class="rc-pickl">' + Object.keys(jobs).slice(0, 200).map(function (k) { var x = jobs[k], e = ev(x), n = [e.b && L('รูปก่อน', 'Before'), e.a && L('รูปหลัง', 'After'), e.s && L('ลายเซ็น', 'Signature')].filter(Boolean); return '<button type="button" class="rv-li list-row" data-job="' + esc(k) + '"><span class="grow"><b>' + esc(x.t) + '</b><small>' + [where(x), day(x.end || x.d)].filter(Boolean).join(' · ') + '</small></span>' + (n.length ? pill(n.length === 3 ? 'ok' : '', n.length === 3 ? L('ครบ', 'Complete') : n.join(' · ')) : '') + '</button>'; }).join('') + '</div>', null, function (d) { d.addEventListener('click', function (e) { var b = e.target.closest('[data-job]'); if (b) { d.close(); editJob(b.getAttribute('data-job')); } }); });
  }
  function editJob(k, then) {
    var x = jobs[k]; if (!x) return; if (safe()) return editFix(k, x, then); var o = Object.assign({}, ev(x)), s0 = o.s;
    dlg(esc(x.t), photo('b', L('รูปก่อน', 'Before photo'), o.b) + photo('a', L('รูปหลัง', 'After photo'), o.a) + fld('r', L('ผลงาน', 'Result'), o.r || x.res, 'area') + fld('w', L('ผู้รับงาน', 'Accepted by'), o.w || x.recv) + pad(o.s), function (d) {
      o.r = val(d, 'r'); o.w = val(d, 'w'); if (o.r === (x.res || '')) delete o.r; if (o.w === (x.recv || '')) delete o.w; if (o.s !== s0) o.d = K.iso(new Date()); if (!o.s) { delete o.s; delete o.d; }
      if (Object.keys(o).some(function (q) { return o[q]; })) C.ev[k] = o; else delete C.ev[k]; if (then) setTimeout(then, 0);
    }, function (d) { wirePhotos(d, o, 1280, 'image/jpeg'); wirePad(d, o); });
  }
  /* ความปลอดภัย: รูปก่อน/หลัง + ปิดเรื่อง · ไฟล์บอกว่าปิดแล้ว = แก้ได้แค่รูปและผล */
  function editFix(k, x, then) {
    var o = Object.assign({}, ev(x)), file = x.open === false && !o.c, t = K.iso(K.m().now);
    dlg(esc(x.t), (file ? '' : '<label class="check"><input type="checkbox" id="rc-done" checked> ' + L('แก้เสร็จแล้ว', 'Fixed') + '</label>' + fld('c', L('วันที่แก้เสร็จ', 'Date fixed'), o.c || t, 'date', 'max="' + t + '"')) + photo('b', L('รูปก่อน', 'Before photo'), o.b) + photo('a', L('รูปหลัง', 'After photo'), o.a) + fld('r', L('แก้อย่างไร', 'What was done'), o.r, 'area'), function (d) {
      o.r = val(d, 'r'); if (!file) { if (!d.querySelector('#rc-done').checked) delete o.c; else { o.c = val(d, 'c'); if (!o.c || o.c > t) return L('ใส่วันที่แก้เสร็จ ไม่เกินวันนี้', 'Enter a date, today or earlier'); } }
      if (Object.keys(o).some(function (q) { return o[q]; })) C.ev[k] = o; else delete C.ev[k]; if (then) setTimeout(then, 0);
    }, function (d) { wirePhotos(d, o, 1280, 'image/jpeg'); });
  }
  /* รายละเอียดของงานที่เสร็จแล้ว (เปิดจากแดชบอร์ด): รูปก่อน/หลัง + เซ็นรับงานหน้างาน · เก็บที่เดียวกับหลักฐานในฉบับลูกค้า */
  function job(d, x, a, again) {
    /* เหตุที่ยังมีงานแก้ไขค้าง ปิดที่งานแก้ไขก่อน */
    if (!EVT[K.m().tpl] || (safe() ? x.kd !== 'act' && x.kd !== 'inc' : x.open !== false)) return; load(a); var k = ek(x), e = ev(x), b = document.createElement('button'); jobs[k] = x;
    if (e.b || e.a || e.s) d.querySelector('.rv-kv').insertAdjacentHTML('beforebegin', proof(x)); if (safe() && (x.acts || []).some(function (q) { return q.open; })) return;
    b.type = 'button'; b.className = 'btn primary'; b.innerHTML = safe() ? ic('check') + (x.open === false ? L('แก้รูปและผล', 'Edit photos and result') : L('ปิดเรื่องนี้', 'Mark as fixed')) : ic('pen-tool') + (e.s ? L('แก้การรับงาน', 'Edit sign-off') : L('แนบรูปและเซ็นรับงาน', 'Add photos and sign'));
    b.onclick = function () { d.close(); editJob(k, again); }; d.querySelector('.dialog-foot').appendChild(b);
  }
  function signDoc(k) {
    var o = {}; dlg(k === 'sa' ? L('ผู้จัดทำ', 'Prepared by') : L('ผู้ตรวจรับ', 'Accepted by'), fld('n', L('ชื่อ', 'Name'), P[k] && P[k].n || (k === 'sa' ? C.by : '')) + pad(''), function (d) { if (o.s) P[k] = { s: o.s, n: val(d, 'n'), d: K.iso(new Date()), f: print() }; else delete P[k]; }, function (d) { wirePad(d, o); });
  }
  function onClick(e) {
    var j = e.target.closest('[data-job]'), b = e.target.closest('[data-a]'), a = b && b.getAttribute('data-a');
    if (j) return editJob(j.getAttribute('data-job')); if (!a) return;
    if (a === 'set') settings(); else if (a === 'tg') targets(); else if (a === 'ogph') w.ReportOrg.photos(); else if (a === 'ev') pickJob(); else if (a.slice(0, 2) === 'l:') editList(a.slice(2)); else if (a.slice(0, 2) === 's:') signDoc(a.slice(2));
    else if (a === 'sum') dlg(L('สรุปงวดนี้', 'This period'), fld('sum', L('บรรทัดละเรื่อง', 'One point per line'), (P.sum || autoSum(results())).join('\n'), 'area'), function (d) { var v = val(d, 'sum'), s = v.split('\n').map(function (q) { return q.trim(); }).filter(Boolean); if (!v || v === autoSum(results()).join('\n')) delete P.sum; else P.sum = s; });
  }

  /* กระดาษเป็นสีสว่างเสมอ ไม่ว่าจอใช้ธีมไหน · fixed = กว้างคงที่ตอนแคปเป็น PDF/รูป (มือถือได้หน้าเท่ากับคอม) */
  var was = null;
  function paper(on, fixed) {
    var r = document.documentElement, el = document.getElementById('rcView');
    if (on) { if (was == null) was = r.getAttribute('data-theme') || ''; r.setAttribute('data-theme', 'light'); } else if (was != null) { r.setAttribute('data-theme', was); was = null; }
    el.classList.toggle('rc-paper', !!on); el.classList.toggle('rc-fixed', !!(on && fixed));
  }
  /* กล่องกรอกของไฟล์นี้ให้แบบรายงานอื่นใช้ (มีแนบรูปและบันทึกลง rv.client ให้) */
  function form(a) { load(a); return { dlg: dlg, fld: fld, val: val, photo: photo, wirePhotos: wirePhotos, ev: function (k, v) { C.ev[k] = v; }, tg: C.tg }; }
  /* ชื่อแท็บและไฟล์ที่ส่งออก: รายงานบุคคลส่งผู้บริหาร ไม่ใช่ลูกค้า */
  function name() { return K.m() && exec() ? L('ฉบับผู้บริหาร', 'Executive') : L('ฉบับลูกค้า', 'Client'); }
  w.ReportClient = { name: name, form: form, render: render, job: job, paper: paper, title: function () { return title(); } };
})(window);
