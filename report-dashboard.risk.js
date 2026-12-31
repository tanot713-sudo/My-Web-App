/* report-dashboard.risk.js — แบบรายงานความเสี่ยงใน "นำเสนอรายงาน" (window.ReportRisk): ภาพรวม · แผนรับมือ · ก่อนและหลัง · ติดตาม (สัญญาณเตือน/เหตุที่เกิด/ทบทวน)
   ตัวเลขมาจาก report-dashboard.model.js (riskLink) · ไฟล์เดียวมีได้หลายชนิดแถว ดูจากคอลัมน์ "ประเภทรายการ" (ไม่มีคอลัมน์ = ทุกแถวเป็นความเสี่ยง)
   สถานะหน้าจอใน state.rv: rk = { hi, md } เกณฑ์ระดับสูง/ปานกลาง, rr = การทบทวนที่จด (รูปแบบอยู่ที่ riskReviews ใน model), mx = 'after' ตารางหลังมีมาตรการ, cell = ช่องที่เลือก, push = เตือนเข้าเครื่อง */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, X = w.ReportMnt, W = w.ReportLaw, L = K.L, esc = K.esc, num = K.num, big = K.big, day = K.day, tag = K.tag, scr = K.scr, pill = X.pill, B = X.B, item = W.item, sub = W.sub;
  K.TERM.kri = ['ค่าที่คอยดูเพื่อรู้ตัวก่อนความเสี่ยงจะเกิดจริง', 'A number watched to spot a risk before it happens'];
  K.TERM.rs = ['คะแนนความเสี่ยงที่ยังเหลืออยู่หลังใช้มาตรการ', 'The score that remains once the measures are in place'];
  function rv() { return K.rv(); } function now() { return K.m().now; } function all() { return K.memo().all; }
  function open(x) { return x.open !== false; }
  function xt(k) { return K.memo().xt.filter(function (x) { return x.kd === k; }); }
  function lv(z) { return z >= K.m().hi ? 'err' : z >= K.m().md ? 'warn' : 'ok'; }
  function pts(z) { return pill(lv(z), num(z) + L(' คะแนน', ' pts')); }
  function dot(z) { return pill(lv(z), num(z)); }
  function due(a) { return a.due ? W.left({ d: a.due, done: a.open === false }) : ''; }
  function by(f) { return function (a, b) { return (f(a) || Infinity) - (f(b) || Infinity); }; }
  function n(v, x) { return num(v, 2) + (x.unitT ? (x.unitT === '%' ? '' : ' ') + esc(x.unitT) : ''); }

  function secs() {
    var m = K.m(), S = [['ov', L('ภาพรวม', 'Overview')]], k = function (q) { return m.xt.some(function (x) { return x.kd === q; }); };
    K.TERM.high = ['คะแนนความเสี่ยงตั้งแต่ ' + m.hi + ' ขึ้นไป', 'Risk score of ' + m.hi + ' or more'];
    if (m.rows[0].kd !== 'risk') return [];
    if (M.riskActs(m.rows, m.xt).length) S.push(['ac', L('แผนรับมือ', 'Action plan')]);
    if (m.rows.some(function (x) { return x.rs != null && x.score; })) S.push(['rs', L('ก่อนและหลัง', 'Before and after')]);
    if (M.riskKris(m.xt).length) S.push(['kr', L('สัญญาณเตือน', 'Warning signs'), 'track']);
    if (k('ev')) S.push(['ev', L('เหตุที่เกิด', 'Events'), 'track']);
    if (m.rows.some(function (x) { return x.review || x.hist.length; })) S.push(['rw', L('ทบทวน', 'Reviews'), 'track']);
    return S.length > 1 ? S : [];
  }

  /* ── ภาพรวม ── */
  function grid5(r, a, b, live) {
    var N = [1, 2, 3, 4, 5], c = rv().cell;
    return '<div class="rv-mx"><span class="ax">' + L('โอกาสเกิด', 'Likelihood') + '</span>' + N.slice().reverse().map(function (l) {
      return '<b>' + l + '</b>' + N.map(function (s) {
        var q = r.filter(function (x) { return x[a] === s && x[b] === l; }).length, k = s + '-' + l, cl = 'tile ' + { err: 'e', warn: 'w', ok: 'g' }[lv(s * l)];
        return live ? '<button type="button" data-cell="' + k + '" class="' + cl + (c && c !== k ? ' off' : '') + '" aria-pressed="' + (c === k) + '" aria-label="' + L('ความรุนแรง ' + s + ' โอกาส ' + l + ' มี ' + q + ' เรื่อง', 'Severity ' + s + ', likelihood ' + l + ': ' + q) + '">' + (q || '') + '</button>' : '<span class="' + cl + '">' + (q || '') + '</span>';
      }).join('');
    }).join('') + '<b></b>' + N.map(function (s) { return '<b>' + s + '</b>'; }).join('') + '</div><p class="rv-ax">' + L('ความรุนแรง', 'Severity') + '</p>';
  }
  function matrix(live) {
    var m = K.m(), two = m.rows.some(function (x) { return x.rsev && x.rlike; }), af = two && rv().mx === 'after', a = af ? 'rsev' : 'sev', b = af ? 'rlike' : 'like';
    if (!m.rows.some(function (x) { return x.sev && x.like; })) return null;
    return (two && live ? '<div class="segmented rl-sg" role="group" aria-label="' + L('มุมมอง', 'View') + '">' + [['', L('ก่อนมีมาตรการ', 'Before measures')], ['after', L('หลังมีมาตรการ', 'After measures')]].map(function (q) { return '<button type="button" data-a="mx" data-val="' + q[0] + '" aria-pressed="' + (af === !!q[0]) + '">' + q[1] + '</button>'; }).join('') + '</div>' : '') + grid5((live ? K.rowsAll('cell') : all()).filter(open), a, b, live);
  }
  K.CARD.matrix = function () { var h = matrix(1); return h && [5, L('โอกาสเกิดและความรุนแรง', 'Likelihood and severity') + '<button type="button" class="btn ghost sm" data-a="rk">' + L('ตั้งเกณฑ์', 'Set levels') + '</button>', h]; };
  function why(r) {
    return { kri: L('สัญญาณเตือนเกินที่รับได้', 'Warning sign over its limit'), late: L('มาตรการเลยกำหนด ' + num(r[2]) + ' วัน', 'Action ' + num(r[2]) + ' days late'), bare: L('ยังไม่มีมาตรการ', 'No mitigation'), up: L('คะแนนเพิ่มขึ้น ' + num(r[2]) + ' จากครั้งก่อน', 'Up ' + num(r[2]) + ' since last review'), rev: L('เลยวันทบทวน ' + num(r[2]) + ' วัน', 'Review ' + num(r[2]) + ' days late'), still: L('หลังมีมาตรการยังสูง', 'Still high after measures'), warn: L('สัญญาณเตือนใกล้เกิน', 'Warning sign close to its limit') }[r[0]];
  }
  var todo0 = K.CARD.todo;
  K.CARD.todo = function () {
    var m = K.m(); if (m.tpl !== 'risk') return todo0(); if (m.rows[0].kd !== 'risk' || !m.rows.some(function (x) { return x.score; })) return null;
    var r = all().filter(function (x) { return open(x) && x.score; }).map(function (x) { return [x, M.riskWatch(m, x)]; }).sort(function (a, b) { return b[0].score - a[0].score || b[1].length - a[1].length; });
    return [7, L(m.spec.todo) + tag(r.length), scr(r.map(function (q) { var s = q[1].slice(0, 2).map(why); return item(q[0], esc(q[0].t), s.length ? s.join(' · ') : K.sub2(q[0]), pts(q[0].score)); }), 6) || K.none(L('ปิดครบแล้ว', 'All closed'))];
  };

  /* ── แผนรับมือ ── */
  function acts() { return M.riskActs(all(), K.memo().xt); }
  K.SEC.ac = function () {
    var A = acts(), o = A.filter(open).sort(by(function (x) { return x.due; })), late = o.filter(function (x) { return x.due && M.dayEnd(x.due) < now(); }), c = M.sum(A, function (x) { return x.cost; }), nr = all().filter(function (x) { return open(x) && x.bare; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); }), g = K.per1(o, function (x) { return x.who; });
    return K.strip([[L('เลยกำหนด', 'Overdue'), num(late.length), L('เรื่อง', 'items'), '', late.length ? 'bad' : ''], [L('ทำเสร็จแล้ว', 'Done'), num(A.length - o.length), L('จาก ', 'of ') + num(A.length)], all().some(function (x) { return x.bare != null; }) && [L('ยังไม่มีมาตรการ', 'No mitigation'), num(nr.length), L('ความเสี่ยง', 'risks'), '', nr.length ? 'bad' : ''], c > 0 && [L('งบมาตรการ', 'Cost of measures'), big(c), L('บาท', 'THB')]]) +
      K.grid([[7, L('มาตรการที่ต้องทำ', 'Actions to finish') + tag(o.length) + X.bell(), scr(o.map(function (x) { return item(x, esc(x.kd === 'act' ? x.t : x.mit || x.t), sub([esc(x.of ? x.of.t : x.kd === 'risk' && x.mit ? x.t : x.who), x.prog != null ? L('ทำแล้ว ', 'Done ') + num(x.prog) + '%' : '']), due(x)); }), 7) || K.none(L('ทำครบแล้ว', 'All done'))],
        nr.length ? [5, L('ความเสี่ยงที่ยังไม่มีมาตรการ', 'Risks with no mitigation') + tag(nr.length), scr(nr.map(function (x) { return item(x, esc(x.t), K.sub2(x), x.score ? pts(x.score) : ''); }), 7)] : null,
        g.length && [nr.length ? 12 : 5, L('มาตรการในมือแต่ละคน', 'Open actions each'), K.plain(g.map(function (q) { var l = q.r.filter(function (x) { return late.indexOf(x) >= 0; }).length; return { k: q.k, v: q.r.length, sub: l ? '<span class="bad">' + L('เลยกำหนด ' + num(l), num(l) + ' overdue') + '</span>' : '' }; })), '', '', nr.length ? 1 : 0]]);
  };

  /* ── ก่อนและหลังมีมาตรการ ── */
  function pairsOf() { return all().filter(function (x) { return open(x) && x.rs != null && x.score; }).sort(function (a, b) { return b.rs - a.rs || b.score - a.score; }); }
  function ba(x) { var c = lv(x.rs), up = x.rs > x.score; return K.row(x.t, num(x.score) + ' → ' + num(x.rs), 4 * x.rs, { mark: 4 * x.score, bar: c === 'err' ? 'er' : '', cls: c === 'err' || up ? 'bad' : '', sub: up ? L('สูงกว่าก่อนมีมาตรการ', 'Higher than before') : x.rs === x.score ? L('คะแนนไม่ลดลง', 'No reduction') : '' }); }
  K.SEC.rs = function () {
    var r = pairsOf(), a = function (f) { return M.avg(r, function (x) { return x[f]; }); }, h = r.filter(function (x) { return x.rs >= K.m().hi; }).length, no = r.filter(function (x) { return x.rs >= x.score; }).length;
    if (!r.length) return '<div class="card">' + K.none(L('ไม่มีความเสี่ยงที่เปิดอยู่', 'No open risks')) + '</div>';
    return K.strip([[L('คะแนนเฉลี่ย', 'Average score'), num(a('rs'), 1), L('จากเดิม ', 'from ') + num(a('score'), 1), '', '', K.tip('rs')], [L('ยังอยู่ระดับสูง', 'Still high'), num(h), L('เรื่อง', 'risks'), '', h ? 'bad' : '', K.tip('high')], [L('คะแนนไม่ลดลง', 'No reduction'), num(no), L('เรื่อง', 'risks'), '', no ? 'bad' : '']]) +
      K.grid([[12, L('คะแนนก่อนและหลังมีมาตรการ', 'Score before and after measures') + tag(r.length), W.key([['sq c1', L('หลังมีมาตรการ', 'After')], ['mk', L('ก่อนมีมาตรการ', 'Before')]]) + '<div class="rv-bars">' + scr(r.map(ba), 8) + '</div>', K.tip('rs')]]);
  };

  /* ── ติดตาม ── */
  function kst(s) { return s === 2 ? pill('err', L('เกินที่รับได้', 'Over limit')) : s === 1 ? pill('warn', L('เฝ้าระวัง', 'Watch')) : s === 0 ? pill('ok', L('ปกติ', 'Normal')) : ''; }
  function ksub(q) { var x = q.x; return sub([L('ตอนนี้ ', 'Now ') + n(x.v, x) + (q.p != null && q.p !== x.v ? L(' (ครั้งก่อน ', ' (was ') + num(q.p, 2) + ')' : ''), x.lim != null ? L(q.dn ? 'ต้องไม่ต่ำกว่า ' : 'ต้องไม่เกิน ', q.dn ? 'at least ' : 'at most ') + num(x.lim, 2) : x.warn != null ? L('เฝ้าระวังที่ ', 'watch at ') + num(x.warn, 2) : '']); }
  function kli(q) { return item(q.x, esc(q.x.t), ksub(q), kst(q.s)); }
  K.SEC.kr = function () {
    var a = M.riskKris(K.memo().xt), c = function (s) { return a.filter(function (q) { return q.s === s; }).length; };
    return K.strip([[L('เกินที่รับได้', 'Over limit'), num(c(2)), L('ตัว', 'signs'), '', c(2) ? 'bad' : ''], [L('เฝ้าระวัง', 'Watch'), num(c(1)), L('ตัว', 'signs')], [L('ปกติ', 'Normal'), num(c(0)), L('ตัว', 'signs')]]) + K.grid([[12, L('สัญญาณเตือน', 'Warning signs') + tag(a.length), scr(a.map(kli), 8) || K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter')), K.tip('kri')]]);
  };
  function eli(x, self) { return item(x, esc(x.t), sub([x.d ? day(x.d) : '', !self && x.of && x.of.t !== x.t ? esc(x.of.t) : '']), x.loss ? '<span class="amt">' + B(x.loss) + '</span>' : ''); }
  function evs() { return xt('ev').sort(function (a, b) { return (b.d || 0) - (a.d || 0); }); }
  K.SEC.ev = function () {
    var a = evs(), ls = M.sum(a, function (x) { return x.loss; }), g = K.per1(a, function (x) { return x.of && x.of.t; }), rp = g.filter(function (q) { return q.r.length > 1; }).length, y = M.plus(now(), -365), r = a.filter(function (x) { return x.d && x.d >= y; });
    return K.strip([[L('เกิดขึ้นใน 12 เดือน', 'In the last 12 months'), num(r.length), L('ครั้ง', 'events')], ls > 0 && [L('ความเสียหายรวม', 'Total loss'), big(ls), L('บาท', 'THB')], g.length && [L('ความเสี่ยงที่เกิดซ้ำ', 'Risks that recurred'), num(rp), L('เรื่อง', 'risks'), '', rp ? 'bad' : '']]) +
      K.grid([[g.length ? 7 : 12, L('เหตุที่เกิดจริง', 'What happened') + tag(a.length), scr(a.map(function (x) { return eli(x); }), 7) || K.none(L('ไม่มีข้อมูลตามตัวกรองนี้', 'Nothing matches this filter'))],
        g.length && [5, L('เกิดจากความเสี่ยงไหน', 'Which risk it came from'), K.plain(g.map(function (q) { var l = M.sum(q.r, function (x) { return x.loss; }); return { k: q.k, v: q.r.length, sub: l ? big(l) + L(' บาท', ' THB') : '' }; }))]]);
  };
  function reviews() { return all().filter(function (x) { return open(x) && x.review; }).sort(by(function (x) { return x.review; })); }
  K.SEC.rw = function () {
    var a = reviews(), g = function (x) { return M.gapDays(x.review, now()); }, l = a.filter(function (x) { return g(x) < 0; }).length, no = all().filter(function (x) { return open(x) && !x.review; }), ch = all().filter(function (x) { return x.dz != null; }).sort(function (p, q) { return q.dz - p.dz; }), up = ch.filter(function (x) { return x.dz > 0; }).length;
    return K.strip([[L('เลยวันทบทวน', 'Overdue'), num(l), L('เรื่อง', 'risks'), '', l ? 'bad' : ''], [L('ใน 30 วัน', 'Within 30 days'), num(a.filter(function (x) { return g(x) >= 0 && g(x) <= 30; }).length), L('เรื่อง', 'risks')], ch.length && [L('คะแนนเพิ่มขึ้น', 'Score went up'), num(up), L('เรื่อง', 'risks'), '', up ? 'bad' : ''], [L('ยังไม่มีวันทบทวน', 'No review date'), num(no.length), L('เรื่อง', 'risks')]]) +
      K.grid([[no.length || ch.length ? 7 : 12, L('ต้องทบทวน', 'To review') + tag(a.length) + X.bell(), scr(a.map(function (x) { return item(x, esc(x.t), sub([day(x.review), esc(x.who)]), W.left({ d: x.review })); }), 7) || K.none(L('ไม่มีเรื่องที่ต้องทบทวน', 'Nothing to review'))],
        ch.length && [5, L('เปลี่ยนจากครั้งก่อน', 'Change since last review') + tag(ch.length), scr(ch.map(function (x) { return item(x, esc(x.t), step(x), move(x.dz)); }), 7)],
        no.length && [ch.length ? 12 : 5, L('ยังไม่มีวันทบทวน', 'No review date') + tag(no.length), scr(no.map(function (x) { return item(x, esc(x.t), K.sub2(x), x.score ? pts(x.score) : ''); }), 7), '', '', ch.length ? 1 : 0]]);
  };

  function step(x) { var a = x.pts.slice(-2); return num(a[0].z) + ' → ' + num(a[1].z); }
  function move(z) { return z > 0 ? pill('err', L('เพิ่ม ', 'Up ') + num(z)) : z < 0 ? pill('ok', L('ลด ', 'Down ') + num(-z)) : pill('', L('เท่าเดิม', 'No change')); }
  /* ให้คะแนนใหม่ที่ช่อง "หลังมีมาตรการ" ถ้าเรื่องนั้นมี ไม่งั้นที่คะแนนหลัก · จดวันเดิมซ้ำ = แก้ของวันนั้น */
  function reviewDlg(x, then) {
    var F = X.fld, a = x.rs != null, R = rv().rr = rv().rr || {}, key = M.riskKey(x), H = R[key] || [], last = H[H.length - 1], t = K.iso(now()), e = last && last.d === t ? last : null, s = a ? x.rsev : x.sev, l = a ? x.rlike : x.like;
    var pick = function (id, lb, v) { return '<div class="field"><label for="rm-' + id + '">' + lb + '</label><select class="select" id="rm-' + id + '"><option value="">–</option>' + [1, 2, 3, 4, 5].map(function (n2) { return '<option' + (n2 === v ? ' selected' : '') + '>' + n2 + '</option>'; }).join('') + '</select></div>'; };
    var d0 = X.dlg(L('ทบทวนความเสี่ยง', 'Risk review'), '<p class="rl-w">' + esc(x.t) + '</p>' + (a ? '<h3 class="sub-head">' + L('คะแนนหลังมีมาตรการ', 'Score after measures') + '</h3>' : '') + '<div class="frow">' + pick('s', L('ความรุนแรง', 'Severity'), s) + pick('l', L('โอกาสเกิด', 'Likelihood'), l) + '</div>' + F('n', L('เหตุผล', 'Reason'), e && e.n || '', 'area') +
      '<div class="frow">' + F('d', L('วันที่ทบทวน', 'Reviewed on'), t, 'date', 'max="' + t + '"') + F('nx', L('ทบทวนครั้งหน้า', 'Next review'), e && e.nx || '', 'date') + '</div>', function (d) {
      var g = function (k) { return X.val(d, k); }, s1 = +g('s'), l1 = +g('l'), dd = g('d'), o;
      if (!s1 !== !l1) return L('เลือกความรุนแรงและโอกาสเกิดให้ครบ', 'Choose both severity and likelihood'); if (!dd || dd > t) return L('วันที่ทบทวนต้องไม่เกินวันนี้', 'The review date cannot be in the future'); if (last && dd < last.d) return L('ต้องไม่ก่อนการทบทวนครั้งล่าสุด (' + day(M.date(last.d)) + ')', 'Must not be before the last review (' + day(M.date(last.d)) + ')'); if (g('nx') && g('nx') <= dd) return L('ทบทวนครั้งหน้าต้องอยู่หลังวันที่ทบทวน', 'The next review must be after this one');
      o = { d: dd, a: a ? 1 : 0, p: last && last.d === dd ? last.p : M.riskNow(x) || null, f: x.fk, fr: x.fr }; if (s1) { o.s = s1; o.l = l1; o.z = s1 * l1; } if (g('n')) o.n = g('n'); if (g('nx')) o.nx = g('nx');
      R[key] = (last && last.d === dd ? H.slice(0, -1) : H).concat([o]); if (then) setTimeout(then, 0);
    }, (last ? '<button type="button" class="btn ghost danger" data-rmr>' + L('ลบครั้งล่าสุด', 'Delete last') + '</button>' : '') + '<button type="button" class="btn" data-x>' + L('ยกเลิก', 'Cancel') + '</button>');
    if (last) d0.querySelector('[data-rmr]').onclick = function () { w.tanotConfirmDelete(L('การทบทวนวันที่ ' + day(M.date(last.d)), 'the review of ' + day(M.date(last.d)))).then(function (y) { if (!y) return; R[key] = H.slice(0, -1); if (!R[key].length) delete R[key]; d0.close(); K.changed(); if (then) then(); }); };
  }
  function foot(d, x, show) {
    if (x.kd !== 'risk' || x.open === false) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary'; b.innerHTML = K.ic('check') + L('ทบทวนแล้ว', 'Reviewed');
    b.onclick = function () { d.close(); reviewDlg(x, function () { var y = K.m().rows.filter(function (q) { return q.i === x.i; })[0]; if (y) show(y); }); }; d.querySelector('.dialog-foot').appendChild(b);
  }
  function hist(x) { return x.hist.slice().reverse().map(function (e) { return '<div class="rl-r"><div><b>' + (e.z == null ? L('คะแนนเท่าเดิม', 'Score unchanged') : (e.p != null && e.p !== e.z ? num(e.p) + ' → ' : '') + num(e.z) + L(' คะแนน', ' pts')) + '</b><small>' + day(M.date(e.d)) + '</small></div>' + (e.n ? '<p>' + esc(e.n) + '</p>' : '') + '</div>'; }).join(''); }

  /* ── รายละเอียด ── */
  function extra(x) {
    if (x.kd !== 'risk') return x.of ? W.sec(L('ความเสี่ยง', 'Risk'), item(x.of, esc(x.of.t), K.sub2(x.of), x.of.score ? pts(x.of.score) : '')) : '';
    var kv = [x.score && [L('คะแนน', 'Score'), dot(x.score)], x.rs != null && [L('หลังมีมาตรการ', 'After measures'), dot(x.rs)], x.review && [L('ทบทวนครั้งหน้า', 'Next review'), day(x.review)]].filter(Boolean);
    return (kv.length ? K.kvl(kv) : '') + W.sec(L('ประวัติการทบทวน', 'Review history'), hist(x)) + W.sec(L('มาตรการ', 'Actions'), x.acts.slice().sort(by(function (a) { return a.open === false ? Infinity : a.due; })).map(function (a) { return item(a, esc(a.t), sub([esc(a.who), a.prog != null ? num(a.prog) + '%' : '']), a.open === false ? pill('ok', L('เสร็จแล้ว', 'Done')) : due(a)); }).join('')) +
      W.sec(L('สัญญาณเตือน', 'Warning signs'), M.riskKris(x.kris).map(kli).join('')) + W.sec(L('เหตุที่เกิดจริง', 'What happened'), x.evs.map(function (e) { return eli(e, 1); }).join(''));
  }

  /* ── เกณฑ์ระดับและการเตือน ── เตือนวันครบกำหนดมาตรการและวันทบทวน 7 วันและ 1 วันก่อน เวลา 9:00
     shortcut: scope เดียว = เตือนได้ทีละรายงาน เหมือนกฎหมาย */
  function levels() {
    var m = K.m(), F = X.fld, at = 'min="2" max="25" step="1" inputmode="numeric"';
    X.dlg(L('เกณฑ์ระดับความเสี่ยง', 'Risk levels'), '<div class="frow">' + F('hi', L('สูง ตั้งแต่ (คะแนน)', 'High from (points)'), m.hi, 'number', at) + F('md', L('ปานกลาง ตั้งแต่ (คะแนน)', 'Medium from (points)'), m.md, 'number', at) + '</div>', function (d) {
      var h = +X.val(d, 'hi'), k = +X.val(d, 'md'); if (!(k >= 2 && h > k && h <= 25)) return L('ระดับสูงต้องมากกว่าระดับปานกลาง และไม่เกิน 25', 'High must be above medium, and at most 25'); rv().rk = { hi: h, md: k };
    });
  }
  var wait = 0;
  function alerts() {
    var m = K.m(), o = [], add = function (x, d, k, t) { [7, 1].forEach(function (q) { var z = M.plus(d, -q); z.setHours(9, 0, 0, 0); if (z > now()) o.push({ id: x.i + '|' + k + '|' + q, title: L(q === 1 ? 'พรุ่งนี้: ' : 'อีก 7 วัน: ', q === 1 ? 'Tomorrow: ' : 'In 7 days: ') + t, body: sub([x.of ? x.of.t : x.t, day(d)]), url: 'report-dashboard.html', due_at: +z, kind: 'push' }); }); };
    M.riskActs(m.rows, m.xt).filter(function (x) { return open(x) && x.due; }).forEach(function (x) { add(x, x.due, 'act', x.kd === 'act' ? x.t : x.mit || x.t); });
    m.rows.forEach(function (x) { if (open(x) && x.review) add(x, x.review, 'rev', L('ทบทวนความเสี่ยง', 'Risk review')); });
    return o.sort(function (a, b) { return a.due_at - b.due_at; }).slice(0, 150);
  }
  function sync() {
    if (K.m().tpl !== 'risk' || !rv().push) return;
    if (!w.TanotPush) { if (!wait) wait = setTimeout(function () { wait = 0; if (w.TanotPush && K.m()) sync(); }, 4000); return; }
    if (w.TanotPush.enabled()) w.TanotPush.setReminders('report-risk', alerts());
  }
  function act(a, v) {
    if (a === 'mx') { rv().mx = v; rv().cell = null; } else if (a === 'rk') { levels(); return true; }
    else if (a === 'bell') { rv().push = !rv().push; if (!rv().push) w.TanotPush.setReminders('report-risk', []); else { var c = alerts().length; w.tanotToast(c ? L('ตั้งเตือนแล้ว ' + num(c) + ' ครั้ง', num(c) + ' alerts set') : L('ยังไม่มีวันที่ต้องเตือน', 'No upcoming date to alert'), 'ok'); } }
    else return false;
    K.changed(); return true;
  }
  w.ReportRisk = { foot: foot, secs: secs, act: act, sync: sync, extra: extra, matrix: matrix, dot: dot, acts: acts, ksub: ksub, kst: kst, evs: evs };
})(window);
