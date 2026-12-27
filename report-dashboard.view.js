/* report-dashboard.view.js — หน้าจอแดชบอร์ดของ "นำเสนอรายงาน" (window.ReportView)
   core เรียก ReportView.render(app) ทุกครั้งที่ข้อมูล/ตัวกรองเปลี่ยน · ตัวเลขทั้งหมดมาจาก report-dashboard.model.js
   app = { state, lang(), persist(), rerender(), matches(row), valueKey(v), popover(html, anchor, wire), setTemplate(id), showRow(row) }
   สถานะของหน้าจออยู่ใน state.rv (บันทึกไปกับรายงาน) · ตัวกรองใช้ state.dashboardFilters / dashboardDate* เดิม รายงานเก่าจึงเปิดได้เหมือนเดิม
   กล่องไหนไม่มีข้อมูลรองรับ ฟังก์ชันของกล่องนั้นคืน null แล้วกล่องจะไม่ขึ้น */
(function (w) {
  'use strict';
  var M = w.ReportModel, app = null, m = null, st = null, rv = null, memo = null;
  var $ = function (id) { return document.getElementById(id); };
  function L(th, en) { return Array.isArray(th) ? th[app.lang() === 'en' ? 1 : 0] : app.lang() === 'en' ? en : th; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }
  function loc() { return app.lang() === 'en' ? 'en-GB' : 'th-TH'; }
  function num(v, dg) { return v == null || !isFinite(v) ? '–' : (Math.abs(v) < 1e-9 ? 0 : v).toLocaleString(loc(), { maximumFractionDigits: dg || 0 }); }
  function big(v, dg) { return Math.abs(v) >= 1e7 ? num(v / 1e6, 1) + L(' ล้าน', 'M') : num(v, dg); }
  function day(d, y) { return d ? d.toLocaleDateString(loc(), y === false ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' }) : ''; }
  function mon(d, y) { return d.toLocaleDateString(loc(), y ? { month: 'short', year: '2-digit' } : { month: 'short' }); }
  function bLabel(b, y) { return b.u === 'y' ? new Date(M.yrOf(b.from, m && m.y0), 0, 1).toLocaleDateString(loc(), { year: 'numeric' }).replace(/[^\d]/g, '') : b.u === 'd' ? day(b.from, false) : mon(b.from, y); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function none(t) { return '<p class="rv-none">' + t + '</p>'; }
  function uniq(a) { var s = {}; return a.filter(function (v) { return v && !s['$' + v] && (s['$' + v] = 1); }); }
  function tag(n) { return n > 5 ? ' <small class="rv-n">' + num(n) + '</small>' : ''; }
  /* รายการยาวกว่า 5 แถวเลื่อนในกล่อง · วาดไม่เกิน 200 แถว (ที่เหลืออยู่ในแท็บตาราง) */
  function scr(a, max) { return a.length > (max || 5) ? '<div class="rv-scr" tabindex="0" role="region" aria-label="' + L('รายการ เลื่อนดูได้', 'Scrollable list') + '">' + a.slice(0, 200).join('') + '</div>' : a.join(''); }

  /* ── คำอธิบายคำยาก (เจ้าของสั่ง 2026-12: ชี้หรือแตะแล้วมีคำอธิบาย) ── */
  var TERM = {
    down: ['เวลารวมที่เครื่องใช้งานไม่ได้เพราะเสียหรือรอซ่อม', 'Total time equipment could not be used'], pmok: ['งานตรวจตามแผนที่เสร็จไม่เกินวันครบกำหนด เทียบกับงานที่ถึงกำหนดแล้วทั้งหมด', 'Planned work finished by its due date, out of all planned work already due'],
    fix_maintenance: ['เฉลี่ยจากเริ่มลงมือซ่อมจนซ่อมเสร็จ ไม่รวมงานตรวจตามแผน', 'Average from start to finish of a repair, planned work excluded'], fix_itops: ['เฉลี่ยจากวันที่แจ้งจนถึงวันที่ปิดเรื่อง', 'Average from opened to closed'],
    behind: ['งานที่ทำได้จริงน้อยกว่าที่วางแผนไว้ ณ ตอนนี้', 'Tasks whose actual progress is below plan'], coll: ['เงินที่เก็บได้จริง เทียบกับยอดที่เรียกเก็บ', 'Amount collected out of the amount billed'],
    score_risk: ['ความรุนแรง (1–5) คูณโอกาสเกิด (1–5) สูงสุด 25', 'Severity (1–5) times likelihood (1–5), at most 25'], high: ['คะแนนความเสี่ยงตั้งแต่ 15 ขึ้นไป', 'Risk score of 15 or more'],
    since: ['นับจากอุบัติเหตุถึงขั้นหยุดงานครั้งล่าสุดในไฟล์', 'Days since the latest lost-time incident in the file'], score_kpidashboard: ['เฉลี่ยผลเทียบเป้าของทุกตัวตามน้ำหนัก แต่ละตัวนับไม่เกิน 100%', 'Weighted average of result against target, each capped at 100%'],
    pm: ['PM คือการตรวจและบำรุงตามแผนก่อนเสีย', 'PM: planned checks done before anything breaks'], cm: ['CM คือการซ่อมเมื่อเสียแล้ว', 'CM: repairs after something has broken'], sla: ['SLA คือเวลาที่สัญญากำหนดว่าต้องทำให้เสร็จภายในกี่ชั่วโมง นับจากเวลาแจ้ง', 'SLA: hours allowed by contract, counted from the report time'],
    arrive: ['จากเวลาแจ้งจนช่างถึงหน้างาน', 'From report to arrival on site'], restore: ['จากเวลาแจ้งจนระบบใช้งานได้อีกครั้ง', 'From report until service is back'], fix: ['จากเวลาแจ้งจนซ่อมเสร็จ', 'From report until the repair is finished']
  };
  function tip(k) { var t = TERM[k + '_' + m.tpl] || TERM[k]; return t ? ' data-tip="' + esc(L(t)) + '"' : ''; }
  var hint = null, ht = 0;
  function unhint() { clearTimeout(ht); if (hint) hint.remove(); hint = null; }
  function showHint(e) {
    unhint(); var el = e && e.closest && e.closest('#rdView [data-tip],#rdView .rv-cut,#rdView .rv-li b,#rdView .rv-li small'); if (!el) return;
    var t = el.getAttribute('data-tip') || '', cut = el.scrollWidth > el.clientWidth + 1 ? el.textContent.trim() : ''; if (!t && !cut) return;
    hint = document.createElement('div'); hint.className = 'rv-hint'; hint.setAttribute('role', 'tooltip'); hint.textContent = t || cut; document.body.appendChild(hint);
    var b = el.getBoundingClientRect(), h = hint.offsetHeight;
    hint.style.left = Math.max(8, Math.min(b.left, innerWidth - hint.offsetWidth - 8)) + 'px'; hint.style.top = (b.top - h - 8 > 4 ? b.top - h - 8 : b.bottom + 8) + 'px';
  }
  document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; clearTimeout(ht); ht = setTimeout(function () { showHint(e.target); }, 200); });
  document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches(':focus-visible')) showHint(e.target); });
  document.addEventListener('focusout', unhint);
  document.addEventListener('scroll', unhint, { passive: true, capture: true });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') unhint(); });

  /* ── ตัวกรอง ── */
  function stageOf(x) { return x.at == null ? x.steps ? 'end' : '' : String(x.steps[x.at].s.n); }
  function stageName(n) { var s = m.stages.filter(function (q) { return String(q.n) === n; })[0]; return s ? s.n + '. ' + s.l : L('จบแล้ว', 'Finished'); }
  function colOf(dim) { return dim === 'st' ? m.roles.status && m.roles.status.key : m.roles[dim] ? m.roles[dim].key : dim; }
  function curFilter(dim) { var f = st.dashboardFilters[colOf(dim)]; return f && f.length ? f : null; }
  function dimOn(x, dim) { var f = curFilter(dim); return !f || f.indexOf(app.valueKey(x.raw[colOf(dim)])) >= 0; }
  function pass(x, skip) {
    var f = st.dashboardFilters, sk = skip && colOf(skip);
    for (var k in f) if (k !== sk && f[k] && f[k].length && f[k].indexOf(app.valueKey(x.raw[k])) < 0) return false;
    if (rv.stage && skip !== 'stage' && m.stages.length && stageOf(x) !== rv.stage) return false;
    if (rv.cell && skip !== 'cell' && (rv.mx === 'after' ? x.rsev + '-' + x.rlike : x.sev + '-' + x.like) !== rv.cell) return false;
    if (st.dashboardDateCol && (st.dashboardDateFrom || st.dashboardDateTo)) {
      var d = x.raw[st.dashboardDateCol]; if (!(d instanceof Date)) return false;
      if (st.dashboardDateFrom && d < new Date(st.dashboardDateFrom + 'T00:00:00') || st.dashboardDateTo && d > new Date(st.dashboardDateTo + 'T23:59:59.999')) return false;
    }
    return app.matches(x.raw);
  }
  function per() { return rv.per && M.perOk(m, rv.per) ? rv.per : M.defaultPer(m); }
  /* ชื่อปีและชื่อช่วงเวลา: ปี 2569 / ปีงบ 2570 / ไตรมาส 2 ปีงบ 2570 / 6 เดือน */
  function yearT(y) { var n = bLabel({ u: 'y', from: new Date(y, 0, 1) }); return m.y0 ? L('ปีงบ ', 'FY ') + n : L('ปี ', '') + n; }
  function perT() { var z = /^y(\d+)(?:\.(\d))?$/.exec(per()); return z ? (z[2] ? L('ไตรมาส ', 'Q') + z[2] + ' ' : '') + yearT(+z[1]) : per() === 'all' ? L('ทั้งหมด', 'All dates') : L(per() + ' เดือน', per() + ' months'); }
  function yp() { return /^y/.test(per()); }
  /* ชื่อคอลัมน์อังกฤษติดกับคำไทย → เว้นวรรค */
  function gap(t) { return t.replace(/([A-Za-z0-9)])(?=[ก-๙])/g, '$1 ').replace(/([ก-๙])(?=[A-Za-z(])/g, '$1 '); }
  function perList() { return M.buckets(m, per()); }
  function monB() { if (!rv.mon) return null; return perList().filter(function (b) { return iso(b.from) === rv.mon; })[0] || null; }
  function rng(p) {
    if (m.spec.still || !m.dated) return null;
    var b = monB();
    if (!b) return per() === 'all' ? null : M.range(m, per(), p);
    if (!p) return [b.from, b.to];
    var f = b.from, s = b.u === 'd' ? new Date(+f - M.DAY) : b.u === 'y' ? new Date(f.getFullYear() - 1, f.getMonth(), 1) : new Date(f.getFullYear(), f.getMonth() - 1, 1), e = new Date(f - 1);
    return e < m.first ? null : [s, e];
  }
  function rowsAll(skip) { return m.rows.filter(function (x) { return pass(x, skip); }); }                       // ไม่ตัดช่วงเวลา (งานค้าง ณ วันนี้)
  function rowsIn(skip, dt) { var r = rng(); return rowsAll(skip).filter(function (x) { return !r || M.inRange(x, r, dt); }); }
  function kpi() { return m.kpis.filter(function (k) { return k.id === rv.kpi; })[0] || m.kpis[0]; }
  function kv(k, rows, r) { return M.value(m, k, rows, r); }
  function kf(k, v) { return v == null ? '–' : big(v, k.dg); }
  function unit(k) { return L(k.u); }
  /* k.y1 (เข้าใหม่/ลาออก): ดู "ทั้งหมด" = นับ 12 เดือนล่าสุด ไม่งั้นได้จำนวนคนที่เคยเข้ามาทุกคน */
  function y1(k) { return !!k.y1 && m.dated && per() === 'all' && !monB(); }
  function delta(k) {
    var c = kv(k, memo.all, y1(k) ? M.range(m, 12) : rng()), prev = y1(k) ? M.range(m, 12, 1) : !k.snap && !m.spec.still && (per() !== 'all' || monB()) ? rng(1) : null, p = prev ? kv(k, memo.all, prev) : null, d = c == null || p == null ? null : k.pct ? c - p : p ? 100 * (c - p) / Math.abs(p) : null;
    var z = d != null && Math.abs(d) < .5;
    return { c: c, p: p, z: z, d: d, cls: d == null || z || !k.good ? '' : d * k.good > 0 ? 'good' : 'bad', s: d == null ? '' : z ? L('เท่าเดิม', 'No change') : (d > 0 ? L('เพิ่มขึ้น ', 'Up ') : L('ลดลง ', 'Down ')) + num(Math.max(1, Math.abs(d))) + (k.pct ? L(' จุด', ' pts') : '%') };
  }
  function spanText() { var b = monB(); return b ? (b.u === 'm' ? L('เดือนก่อน', 'the month before') : b.u === 'y' ? L('ปีก่อน', 'the year before') : L('วันก่อน', 'the day before')) : yp() ? m.y0 ? L('ช่วงเดียวกันปีงบก่อน', 'the same period last fiscal year') : L('ช่วงเดียวกันปีก่อน', 'the same period last year') : L(per() + ' เดือนก่อน', 'the previous ' + per() + ' months'); }

  /* ── ชิ้นส่วนที่ใช้ซ้ำ ── */
  function pillDue(x) {
    if (x.open !== true) return x.open === false ? ['ok', L('เสร็จแล้ว', 'Done')] : ['', x.st || '–'];
    if (!x.due) { var a = x.d ? Math.floor((m.now - x.d) / M.DAY) : null; return a == null || a < 0 ? ['', x.st || L('ยังไม่เสร็จ', 'Open')] : ['', L('ค้าง ' + num(a) + ' วัน', num(a) + ' days open')]; }
    var n = Math.round((M.dayStart(x.due) - M.dayStart(m.now)) / M.DAY);
    return n < 0 ? ['err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')] : n === 0 ? ['warn', L('ครบวันนี้', 'Due today')] : [n <= 7 ? 'warn' : '', L('อีก ' + num(n) + ' วัน', 'In ' + num(n) + ' days')];
  }
  function li(x, p, sub) { return '<button type="button" class="rv-li list-row" data-row="' + x.i + '"><span class="grow"><b>' + esc(x.t) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (p ? '<span class="pill ' + p[0] + '">' + esc(p[1]) + '</span>' : '') + '</button>'; }
  function still(b, s, end) { return '<div class="rv-li st"><span class="grow"><b>' + b + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span>' + (end || '') + '</div>'; }
  function sub2(x) { var a = [x.who]; m.dims.forEach(function (d) { a.push(x.dim[d[0]]); }); return uniq(a).filter(function (v) { return v !== x.t && x.t.indexOf(v) < 0; }).slice(0, 2).map(esc).join(' · '); }
  function row(l, v, pc, o) {
    o = o || {}; var t = o.attr ? 'button type="button"' : 'div';
    return '<' + t + ' class="rv-row list-row' + (o.off ? ' off' : '') + (o.attr ? '' : ' st') + '"' + (o.attr || '') + '><span class="rv-rl"><span class="rv-cut">' + esc(l) + '</span><b class="' + (o.cls || '') + '">' + v + '</b></span><span class="rv-tr"><i class="' + (o.bar || '') + '" style="width:' + Math.max(0, Math.min(100, pc)).toFixed(1) + '%"></i>' + (o.mark != null ? '<u style="left:' + Math.min(100, o.mark).toFixed(1) + '%"></u>' : '') + '</span>' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</' + (o.attr ? 'button' : 'div') + '>';
  }
  function bars(vals, k, dim) {
    if (!vals.length) return none(L('ไม่มีข้อมูลในช่วงนี้', 'No data in this period'));
    var mx = Math.max.apply(null, vals.map(function (v) { return Math.abs(v.v); }).concat(1e-9)), f = curFilter(dim);
    return '<div class="rv-bars">' + scr(vals.map(function (v) { var on = f && dimOn(v.rows[0], dim); return row(v.k, kf(k, v.v), 100 * Math.abs(v.v) / mx, { off: f && !on, attr: ' data-dim="' + esc(dim) + '" data-val="' + esc(v.k) + '" aria-pressed="' + !!on + '"' }); }), 7) + '</div>';
  }
  function kvl(a) { return '<dl class="rv-kv">' + a.map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('') + '</dl>'; }
  function key(a) { return '<div class="rv-key">' + a.map(function (q) { return '<span><i class="' + q[0] + '"></i>' + q[1] + '</span>'; }).join('') + '</div>'; }
  /* แท่งคู่ต่อช่วงเวลา: rows = [[ป้าย, a, b], …] */
  function pairs(list, la, lb, f) {
    var mx = Math.max.apply(null, [1e-9].concat(list.map(function (q) { return Math.max(q[1], q[2]); }))), lab = list.length <= 7 && !f;
    return key([['sq c1', la], ['sq c3', lb]]) + '<div class="rv-pair">' + list.map(function (q, i) {
      return '<div><div class="cols">' + [1, 2].map(function (j) { return '<i class="c' + (j * 2 - 1) + '" style="height:' + (86 * q[j] / mx).toFixed(1) + '%" title="' + esc((j === 1 ? la : lb) + ' ' + (f || num)(q[j])) + '">' + (lab ? '<b>' + num(q[j]) + '</b>' : '') + '</i>'; }).join('') + '</div><small>' + ((list.length - 1 - i) % Math.ceil(list.length / 12) ? '&nbsp;' : q[0]) + '</small></div>';
    }).join('') + '</div>';
  }
  function countB(rows, dt) { return perList().map(function (b) { return rows.filter(function (x) { return x[dt] && x[dt] >= b.from && x[dt] <= b.to; }).length; }); }
  function strip(a) {
    a = a.filter(Boolean); if (!a.length) return '';
    return '<div class="card rv-kpis" style="--k:' + a.length + '">' + a.map(function (q) { return '<div class="rv-kpi st"' + (q[5] || '') + '><span>' + q[0] + '</span><b class="' + (q[4] || '') + '">' + q[1] + '<small>' + (q[2] || '') + '</small></b><span>' + (q[3] || '&nbsp;') + '</span></div>'; }).join('') + '</div>';
  }
  /* จัดกล่องให้เต็มแถวเสมอเมื่อบางกล่องไม่มีข้อมูล: กล่องเท่ากันแบ่งเท่ากัน ไม่งั้นกล่องใหญ่ยืด */
  /* คำตอบหลักของหน้าขึ้นก่อน กล่องที่เหลือ (ลำดับเกิน keep หรือ q[5]) อยู่ใน "ดูเพิ่ม" — เจ้าของสั่ง 2026-12-25 ไม่ให้ดูเยอะ */
  function grid(a, keep) {
    a = a.filter(function (x) { return x && x[2] != null; }); var hd = a.filter(function (x, i) { return x[5] || keep && i >= keep && x[5] !== false; });
    if (hd.length && hd.length < a.length) return grid1(a.filter(function (x) { return hd.indexOf(x) < 0; })) + '<details class="disclosure rv-more"' + ((rv.more || {})[rv.sec || 'ov'] ? ' open' : '') + '><summary><b>' + L('ดูเพิ่ม', 'More') + '</b><span class="rv-cut">' + hd.map(function (x) { return x[1].replace(/<[^>]*>[^<]*<\/[^>]*>/g, '').replace(/<[^>]+>/g, '').replace(/\s*\(.*\)\s*$/, '').trim(); }).join(' · ') + '</span></summary>' + grid1(hd) + '</details>';
    return grid1(a);
  }
  function grid1(a) {
    var out = [], r = [], sum = 0;
    function end() { if (r.length && sum < 12) { var same = r.every(function (x) { return x.w === r[0].w; }); if (same) r.forEach(function (x) { x.w = 12 / r.length; }); else r.reduce(function (p, x) { return x.w > p.w ? x : p; }).w += 12 - sum; } r = []; sum = 0; }
    a.filter(function (x) { return x && x[2] != null; }).forEach(function (q) { var x = { w: q[0], h: q[1], b: q[2], t: q[3] || '', c: q[4] || '' }; if (sum + x.w > 12) end(); r.push(x); sum += x.w; out.push(x); });
    end();
    return out.length ? '<div class="rv-grid">' + out.map(function (x) { return '<section class="card rv-c w' + x.w + '" data-c="' + x.c + '"><div class="rv-hd"><h2' + x.t + '>' + x.h + '</h2></div>' + x.b + '</section>'; }).join('') + '</div>' : '';
  }

  /* ── กล่องของแต่ละแบบรายงาน: คืน [กว้าง, หัว, เนื้อ] หรือ null ── */
  function dimVals(i, k) {
    var d = m.dims[i]; if (!d) return null;
    var alt = { net: 'exp', save: 'exp', since: 'jobs' }[k.id]; if (alt) k = m.kpis.filter(function (q) { return q.id === alt; })[0] || k;
    if (k.id === 'since') return null;
    var r = y1(k) ? M.range(m, 12) : rng(), v = M.group(rowsAll(d[0]), d[0], function (a) { return kv(k, a, r); }).filter(function (q) { return q.v != null && (k.pct || q.v); });
    if (v.length < 2) return null;
    var worst = (k.pct || !k.add) && k.good; v.sort(function (a, b) { return worst ? (a.v - b.v) * k.good : b.v - a.v; });
    return { k: k, v: v, h: esc(gap(L(k.l) + (app.lang() === 'en' ? ' by ' : 'ตาม') + L(d[1]))) };
  }
  function dimCard(i) { var q = dimVals(i, kpi()); return q && [4, q.h, bars(q.v, q.k, m.dims[i][0])]; }
  var CARD = {
    main: function () {
      if (!m.dated || perList().length < 2) return null; var k = kpi(), d = delta(k), h; if (k.flat) return null;
      if (k.snap && !perList().some(function (b) { return k.c(memo.all.filter(function (x) { return x.d && x.d >= b.from && x.d <= b.to; }), { now: m.now }); })) return null;
      if (k.snap) h = L(k.l) + (app.lang() === 'en' ? ': ' + kf(k, d.c) : ' ' + kf(k, d.c) + ' ' + unit(k));
      else if (d.s && !y1(k)) h = app.lang() === 'en' ? L(k.l) + ': ' + d.s.toLowerCase() + ' from ' + spanText() : L(k.l) + (d.z ? 'เท่ากับ' : d.s + ' จาก') + (monB() || yp() ? '' : ' ') + spanText();
      else h = L(k.l) + { m: L('รายเดือน', ' by month'), y: L('รายปี', ' by year'), d: L('รายวัน', ' by day') }[perList()[0].u];
      var pv = !k.snap && per() !== 'all' && M.range(m, per(), 1);
      h = gap(h); return [8, h, (k.at ? '' : k.snap ? key([['sq c1', L('แยกตามวันที่เริ่ม', 'By start date')]]) : pv && yp() ? key([['ln', perT()], ['ln p', m.y0 ? L('ปีงบก่อน', 'Last fiscal year') : L('ปีก่อน', 'Last year')]]) : pv ? key([['ln', L(per() + ' เดือนนี้', 'Last ' + per() + ' months')], ['ln p', L(per() + ' เดือนก่อน', 'Previous ' + per())]]) : '') + '<div class="rv-plot"></div>'];
    },
    hold: function () {
      var o = memo.all.filter(function (x) { return x.open === true; }), who = !!m.roles.who, g = { pm: [], nw: [], wk: [], pt: [], out: [] };
      if (!memo.hasOpen) return null;
      o.forEach(function (x) { g[x.pm ? 'pm' : x.wait ? 'pt' : x.out ? 'out' : who && !x.who ? 'nw' : 'wk'].push(x); });
      var a = [['pm', L('ตรวจตามแผนที่ยังไม่ได้ทำ', 'Planned work not done'), 'pm'], ['nw', L('รอมอบหมาย', 'Not assigned'), 'hr'], ['wk', L('กำลังซ่อม', 'Being repaired'), 'cm'], ['pt', L('รออะไหล่', 'Waiting for parts'), 'pt'], ['out', L('ส่งซ่อมภายนอก', 'Sent out'), 'out']].filter(function (q) { return g[q[0]].length; });
      var mx = Math.max.apply(null, a.map(function (q) { return g[q[0]].length; }).concat(1)), on = secs().map(function (s) { return s[0]; });
      return [4, L('งานค้าง ' + num(o.length) + ' งาน อยู่ที่ไหน', 'Where the ' + num(o.length) + ' open jobs are'), a.length ? '<div class="rv-bars">' + a.map(function (q) { return row(q[1], num(g[q[0]].length), 100 * g[q[0]].length / mx, on.indexOf(q[2]) >= 0 ? { attr: ' data-sec="' + q[2] + '"' } : {}); }).join('') + '</div>' : none(L('ไม่มีงานค้าง', 'Nothing open'))];
    },
    todo: function () {
      var T = m.spec.todo, r, t;
      if (!memo.hasOpen) return null;
      r = memo.all.filter(function (x) { return x.open === true; }).sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity) || (a.d || 0) - (b.d || 0); });
      t = T || (m.rows.some(function (x) { return x.due; }) ? [L('ต้องทำก่อน'), 'Do first'] : ['ยังไม่เสร็จ', 'Not finished']);
      return [8, L(t) + tag(r.length), scr(r.map(function (x) { return li(x, pillDue(x), x.at != null ? esc(stageName(stageOf(x))) : sub2(x)); })) || none(L('ไม่มีงานค้าง', 'Nothing open'))];
    },
    cost: function () {
      if (!m.rows.some(function (x) { return x.cost; })) return null;
      var r = memo.now, a = [[L('ค่าแรง', 'Labour'), 'cl'], [L('อะไหล่และวัสดุ', 'Parts'), 'cp'], [L('จ้างซ่อมนอก', 'Outside repair'), 'co'], [L('ค่าเดินทาง', 'Travel'), 'ct'], [L('ที่พักและเบี้ยเลี้ยง', 'Lodging and allowance'), 'cs']].map(function (q) { return [q[0], M.sum(r, function (x) { return x[q[1]]; })]; }).filter(function (q) { return q[1]; });
      var mx = Math.max.apply(null, a.map(function (q) { return q[1]; }).concat(1)), c = function (f) { return M.sum(r.filter(f), function (x) { return x.cost; }); }, hasPm = memo.pm && memo.cm;
      return [4, L('ค่าใช้จ่าย (บาท)', 'Cost (THB)'), a.length ? '<div class="rv-bars">' + a.map(function (q) { return row(q[0], big(q[1]), 100 * q[1] / mx); }).join('') + '</div>' + kvl((hasPm ? [['PM', big(c(function (x) { return x.pm === true; }))], ['CM', big(c(function (x) { return x.pm === false; }))]] : []).concat([[L('รวม', 'Total'), big(M.sum(a, function (q) { return q[1]; }))]])) : none(L('ไม่มีข้อมูลในช่วงนี้', 'No data in this period'))];
    },
    dim0: function () { return dimCard(0); }, dim1: function () { return dimCard(1); }, dim2: function () { return dimCard(2); },
    gantt: function () {
      var o = memo.all.filter(function (x) { return x.start && x.due && x.due >= x.start && x.open !== false; }).sort(function (a, b) { return a.due - b.due; });
      if (!m.rows.some(function (x) { return x.start && x.due; })) return null; if (!o.length) return [8, L('กำหนดเวลางานที่ยังไม่เสร็จ', 'Schedule of open tasks'), none(L('ไม่มีงานค้าง', 'Nothing open'))];
      var a = Math.min.apply(null, o.map(function (x) { return +x.start; })), z = Math.max.apply(null, o.map(function (x) { return +x.due; }));
      if (m.now > a && m.now < z + 60 * M.DAY) z = Math.max(z, +m.now);
      var X = function (d) { return 100 * (d - a) / Math.max(1, z - a); }, nowOn = m.now >= a && m.now <= z;
      return [8, L('กำหนดเวลางานที่ยังไม่เสร็จ', 'Schedule of open tasks') + tag(o.length), '<div class="rv-gt">' + (nowOn ? '<div class="now" style="--x:' + X(m.now).toFixed(1) + '%"><span>' + L('วันนี้', 'Today') + '</span></div>' : '') + scr(o.map(function (x) {
        var p = pillDue(x), s = X(x.start), wd = Math.max(1.5, X(x.due) - s);
        return '<button type="button" class="rv-gl list-row" data-row="' + x.i + '"><span class="n"><b class="rv-cut">' + esc(x.t) + '</b><small class="rv-cut">' + (x.project && x.project !== x.t ? esc(x.project) : day(x.start, false) + ' – ' + day(x.due, false)) + '</small></span><span class="tr"><i class="bg" style="left:' + s.toFixed(1) + '%;width:' + wd.toFixed(1) + '%"></i><i class="' + p[0] + '" style="left:' + s.toFixed(1) + '%;width:' + (wd * (x.act == null ? 1 : x.act / 100)).toFixed(1) + '%"></i></span><span class="pill ' + p[0] + '">' + p[1] + '</span></button>';
      }), 7) + '</div>'];
    },
    planact: function () {
      var r = memo.all.filter(function (x) { return x.gap != null && x.open !== false; }).sort(function (a, b) { return a.gap - b.gap; }); if (!r.length) return null;
      return [4, L('ทำได้จริงเทียบแผน', 'Actual against plan'), key([['sq c1', L('ทำได้จริง', 'Actual')], ['mk', L('แผน', 'Plan')]]) + '<div class="rv-bars">' + scr(r.map(function (x) { return row(x.t, num(x.act) + '%', x.act, { attr: ' data-row="' + x.i + '"', mark: x.plan, cls: x.gap < -.5 ? 'bad' : '' }); }), 6) + '</div>'];
    },
    stages: function () {
      if (!m.stages.length) return null; var c = {}, r = rowsAll('stage'), k = m.stages.map(function (q) { return String(q.n); }).concat('end');
      r.forEach(function (x) { c[stageOf(x)] = (c[stageOf(x)] || 0) + 1; }); k = k.filter(function (n) { return c[n]; }); if (!k.length) return null;
      var mx = M.sum(k, function (n) { return c[n]; });
      return [8, L('คดีอยู่ขั้นไหน', 'Current step of each matter'), '<div class="rv-bars">' + scr(k.map(function (n) { var on = rv.stage === n; return row(stageName(n), num(c[n]) + L(' คดี', ''), 100 * c[n] / mx, { off: rv.stage && !on, attr: ' data-stage="' + n + '" aria-pressed="' + on + '"' }); }), 7) + '</div>'];
    },
    pair: function () {
      var P = m.spec.pair; if (!P || perList().length < 2 || !m.rows.some(function (x) { return x.end; })) return null;
      var a = countB(memo.all, 'start'), b = countB(memo.all, 'end');
      return [8, L(P[0]) + L('และ', ' and ') + L(P[1]), pairs(perList().map(function (q, i) { return [bLabel(q), a[i], b[i]]; }), L(P[0]), L(P[1]))];
    },
    inout: function () {
      if (perList().length < 2 || !m.rows.some(function (x) { return x.inc; }) || !m.rows.some(function (x) { return x.exp; })) return null;
      return [8, L('รายรับและรายจ่าย', 'Income and expenses'), pairs(perList().map(function (b) { var r = memo.all.filter(function (x) { return x.d && x.d >= b.from && x.d <= b.to; }); return [bLabel(b), M.sum(r, function (x) { return x.inc; }), M.sum(r, function (x) { return x.exp; })]; }), L('รายรับ', 'Income'), L('รายจ่าย', 'Expenses'), big)];
    },
    top: function () {
      var T = m.spec.top; if (!T) return null; var r = memo.now.filter(function (x) { return x[T[2]]; }).sort(function (a, b) { return b[T[2]] - a[T[2]]; }).slice(0, 20); if (!r.length) return null;
      return [4, esc(L(T)), scr(r.map(function (x) { return '<button type="button" class="rv-li list-row" data-row="' + x.i + '"><span class="grow"><b>' + esc(x.t) + '</b><small>' + (x.d ? day(x.d) : sub2(x)) + '</small></span><b class="amt">' + num(x[T[2]], 2) + '</b></button>'; }))];
    },
    pyramid: function () {
      if (!m.rows.some(function (x) { return x.tier != null; })) return null; var l = [L('เกือบเกิดเหตุ', 'Near miss'), L('ปฐมพยาบาล', 'First aid'), L('รักษาโดยแพทย์', 'Medical treatment'), L('หยุดงาน', 'Lost time')];
      return [4, L('ความรุนแรงของเหตุ', 'How serious they were'), '<div class="rv-pyr">' + [3, 2, 1, 0].map(function (t, i) { return '<div style="width:' + (46 + i * 18) + '%;--a:' + (100 - i * 22) + '%"><b>' + num(memo.now.filter(function (x) { return x.tier === t; }).length) + '</b><span>' + l[t] + '</span></div>'; }).join('') + '</div>'];
    },
    bullets: function () {
      var r = memo.all.filter(function (x) { return x.r != null; }).sort(function (a, b) { return (b.w || 0) - (a.w || 0); }); if (!r.length) return null;
      return [8, L('ผลเทียบเป้า', 'Result against target'), key([['sq c1', L('ผลจริง', 'Result')], ['mk', L('เป้า', 'Target')]]) + '<div class="rv-bars">' + scr(r.map(function (x) { return row(x.t, num(x.act, 2) + (x.unit ? ' ' + esc(x.unit) : ''), x.r / 1.2, { attr: ' data-row="' + x.i + '"', mark: 100 / 1.2, cls: x.r >= 100 ? 'good' : x.r < 95 ? 'bad' : '', sub: L('เป้า ', 'Target ') + (x.low ? '≤ ' : '≥ ') + num(x.tg, 2) + (x.w ? L(' · น้ำหนัก ', ' · weight ') + num(x.w, 2) : '') }); }), 7) + '</div>'];
    },
    gap: function () {
      var r = memo.all.filter(function (x) { return x.r != null && x.r < 100; }).sort(function (a, b) { return a.r - b.r; }); if (!memo.all.some(function (x) { return x.r != null; })) return null;
      return [4, L('ห่างเป้าที่สุด', 'Furthest from target') + tag(r.length), scr(r.map(function (x) { return li(x, [x.r < 95 ? 'err' : 'warn', L('ขาด ', '') + num(100 - x.r, 1) + '%' + L('', ' short')], sub2(x)); })) || none(L('ถึงเป้าทุกตัว', 'All on target'))];
    }
  };

  /* ── หมวดของงานซ่อมบำรุง (มีข้อมูลหมวดไหน ขึ้นหมวดนั้น) ── */
  function secs() {
    if (m.tpl === 'project' && w.ReportPrj) return w.ReportPrj.secs();
    if (m.tpl === 'legal' && w.ReportLaw) return w.ReportLaw.secs();
    if (m.tpl === 'risk' && w.ReportRisk) return w.ReportRisk.secs();
    if (m.tpl === 'finance' && w.ReportFin) return w.ReportFin.secs();
    if (m.tpl === 'safety' && w.ReportSafe) return w.ReportSafe.secs();
    if (m.tpl === 'hr' && w.ReportHr) return w.ReportHr.secs();
    if (m.tpl === 'itops' && w.ReportIt) return w.ReportIt.secs();
    if (m.tpl === 'kpidashboard' && w.ReportKpi) return w.ReportKpi.secs();
    if (m.tpl === 'organizational' && w.ReportOrg) return w.ReportOrg.secs();
    if (m.tpl !== 'maintenance') return [];
    var a = m.rows, has = function (f) { return a.some(f); }, S = [['ov', L('ภาพรวม', 'Overview')]];
    var X = w.ReportMnt; if (memo.pm) S.push(['pm', 'PM', 'plan']); if (X && has(function (x) { return x.law || x.next; })) S.push(['law', L('ตรวจตามกฎหมาย', 'Required checks'), 'plan']);
    if (memo.cm) S.push(['cm', L('งานซ่อม', 'Repairs'), 'fix']);
    if (has(function (x) { return x.arr != null || x.fix != null || x.back2 != null; })) S.push(['sla', 'SLA', 'fix']);
    if (has(function (x) { return x.out; })) S.push(['out', L('ส่งซ่อม', 'Sent out'), 'fix']);
    if (X && X.hasUnits(m)) S.push(['eq', L('เครื่อง', 'Machines'), 'fix']);
    if (has(function (x) { return x.who; })) S.push(['hr', L('กำลังคน', 'Team'), 'res']);
    if (has(function (x) { return x.part || x.wait || x.stock != null; })) S.push(['pt', L('อะไหล่', 'Parts'), 'res']);
    if (X && has(function (x) { return x.permit || x.haz || x.pexp; })) S.push(['pt2', L('ใบอนุญาต', 'Permits'), 'res']);
    if (has(function (x) { return x.province || x.region || x.site || x.building || x.floor || x.lat != null; })) S.push(['pl', L('พื้นที่', 'Places'), 'place']);
    if (X && has(function (x) { return x.tv || x.km; })) S.push(['tr', L('การเดินทาง', 'Travel'), 'place']);
    return S.length > 1 ? S : [];
  }
  /* แถบบนมีไม่เกิน 5 หมวด (เจ้าของสั่งลดความเยอะ 2026-12): หมวดในกลุ่มเดียวกันสลับกันในหน้า ไม่มีจุดเตือนบนแถบ — เรื่องด่วนอยู่ในภาพรวม */
  function secBtn(id, l, on, k) { return '<button type="button" class="tab" data-sec="' + id + '" aria-pressed="' + on + '"' + tip(k) + '>' + l + '</button>'; }
  function secNav(S, cur) {
    var G = { plan: L('แผนตรวจ', 'Plans'), place: L('พื้นที่', 'Places'), fix: L('งานซ่อม', 'Repairs'), res: m.tpl === 'legal' ? L('ทีม', 'Team') : m.tpl === 'project' ? L('ทีมและของ', 'Team') : L('ทีมและอะไหล่', 'Team'), money: L('เงิน', 'Money'), track: L('ติดตาม', 'Monitor'), cash: L('เงินสด', 'Cash'), check: L('ตรวจและอบรม', 'Checks and training'), staff: L('กำลังคน', 'Staffing') }, done = {};
    return '<nav class="rv-secs" aria-label="' + L('หมวดของรายงาน', 'Report sections') + '">' + S.map(function (q) {
      if (!q[2]) return secBtn(q[0], q[1], q === cur, q[0]); if (done[q[2]]) return ''; done[q[2]] = 1;
      return secBtn(q[0], S.filter(function (p) { return p[2] === q[2]; }).length > 1 ? G[q[2]] : q[1], cur[2] === q[2], '');
    }).join('') + '</nav>';
  }
  function subNav(S, cur) {
    var g = cur && cur[2] ? S.filter(function (q) { return q[2] === cur[2]; }) : []; if (g.length < 2) return '';
    return '<div class="segmented rv-sub" role="group">' + g.map(function (q) { return secBtn(q[0], q[0] === 'cm' ? 'CM' : q[0] === 'pl' ? L('แผนที่', 'Map') : q[1], q === cur, q[0]); }).join('') + '</div>';
  }
  function per1(r, f) { var g = {}; r.forEach(function (x) { var k = f(x); if (k) (g[k] = g[k] || []).push(x); }); return Object.keys(g).map(function (k) { return { k: k, r: g[k] }; }).sort(function (a, b) { return b.r.length - a.r.length; }); }
  function plain(list, f) { var mx = Math.max.apply(null, list.map(function (q) { return q.v; }).concat(1e-9)); return list.length ? '<div class="rv-bars">' + scr(list.map(function (q) { return row(q.k, (f || num)(q.v), 100 * q.v / mx, { sub: q.sub }); }), 7) + '</div>' : none(L('ไม่มีข้อมูลในช่วงนี้', 'No data in this period')); }
  var LATE = function (x) { return M.overdue(x, m.now); }, OPEN = function (x) { return x.open === true; }, dueSort = function (a, b) { return (a.due || Infinity) - (b.due || Infinity); };
  var SEC = {
    pm: function () {
      var all = memo.all.filter(function (x) { return x.pm === true; }), r = memo.now.filter(function (x) { return x.pm === true; }), ok = M.pmOnTime(r, m.now), dn = r.filter(function (x) { return x.open === false; }), lt = all.filter(LATE), op = all.filter(OPEN).sort(dueSort);
      var hz = op.filter(function (x) { return x.due && x.due >= M.dayStart(m.now) && offDay(x.due); });
      return strip([ok != null && [L('ตรวจตรงเวลา', 'On time'), num(ok, 1), '%', ok >= 95 ? L('ถึงเป้า 95%', 'Meets 95%') : L('ยังไม่ถึงเป้า 95%', 'Below 95%'), ok >= 95 ? 'good' : 'bad', tip('pmok')], [L('ตรวจแล้ว', 'Done'), num(dn.length), L('จาก ', 'of ') + num(r.length)], memo.hasOpen && [L('เลยกำหนด', 'Overdue'), num(lt.length), L('งาน', 'jobs'), '', lt.length ? 'bad' : ''], M.sum(r, function (x) { return x.tv; }) > 0 && [L('ค่าเดินทาง PM', 'PM travel'), big(M.sum(r, function (x) { return x.tv; })), L('บาท', 'THB'), num(M.trips(r)) + L(' เที่ยว', ' trips')]]) +
        grid([[12, L('แผน PM', 'PM plan'), pmCal(all), '', 'cal'], [12, L('PM ที่ยังไม่ได้ทำ', 'PM not done yet') + tag(op.length), memo.hasOpen ? scr(op.map(function (x) { return li(x, pillDue(x), sub2(x)); })) || none(L('ทำครบแล้ว', 'All done')) : null],
          hz.length && [5, L('แผนที่ตรงวันหยุด', 'Planned on days off') + tag(hz.length), scr(hz.map(function (x) { var o = offDay(x.due); return li(x, ['warn', day(x.due, false)], o === 1 ? L('เสาร์-อาทิตย์', 'Weekend') : esc(L(o))); })), '', '', 1]]);
    },
    cm: function () {
      var all = memo.all.filter(function (x) { return x.pm === false; }), r = memo.now.filter(function (x) { return x.pm === false; }), op = all.filter(OPEN).sort(dueSort), late = op.filter(LATE).length, h = M.avg(r, function (x) { return x.h; });
      var rep = per1(r, function (x) { return x.eqno; }).filter(function (q) { return q.r.length > 1; }), cs = per1(r, function (x) { return x.dim.fail; }), a = countB(all, 'd'), b = countB(all, 'end');
      return strip([[L('แจ้งซ่อม', 'Reported'), num(r.length), L('งาน', 'jobs')], memo.hasOpen && [L('ยังไม่เสร็จ', 'Open'), num(op.length), L('งาน', 'jobs'), late ? L('เลยกำหนด ' + num(late), num(late) + ' overdue') : ''], h != null && [L('เวลาซ่อมเฉลี่ย', 'Average repair'), num(h, 1), L('ชม.', 'h'), '', '', tip('fix')], m.roles.eqno && [L('เครื่องที่เสียซ้ำ', 'Repeat failures'), num(rep.length), L('เครื่อง', 'units'), '', rep.length ? 'bad' : '']]) +
        grid([perList().length > 1 && m.roles.end && [8, L('แจ้งซ่อมและซ่อมเสร็จ', 'Reported and repaired'), pairs(perList().map(function (q, i) { return [bLabel(q), a[i], b[i]]; }), L('แจ้งซ่อม', 'Reported'), L('ซ่อมเสร็จ', 'Repaired'))],
          cs.length && [4, L('สาเหตุ', 'Cause'), plain(cs.map(function (q) { return { k: q.k, v: q.r.length }; })), '', '', perList().length > 1 && m.roles.end && memo.hasOpen],
          memo.hasOpen && [8, L('งานซ่อมที่ยังไม่เสร็จ', 'Open repairs') + tag(op.length), scr(op.map(function (x) { return li(x, pillDue(x), sub2(x)); })) || none(L('ไม่มีงานค้าง', 'Nothing open'))]]);
    },
    sla: function () {
      var K = [['arrive', L('ถึงหน้างาน', 'Arrive')], ['restore', L('ระบบกลับมา', 'Restore')], ['fix', L('ซ่อมเสร็จ', 'Repair')]].filter(function (q) { return m.rows.some(function (x) { return x[{ arrive: 'arr', restore: 'back2', fix: 'fix' }[q[0]]] != null; }); });
      var P = uniq(m.rows.map(function (x) { return x.pri; })).slice(0, 8), S = rv.sla || {}, any = Object.keys(S).some(function (p) { return Object.keys(S[p]).some(function (k) { return S[p][k] > 0; }); }); if (!P.length) P = ['*'];
      var ev = memo.now.map(function (x) { return [x, M.slaOf(x, S, m.now)]; }), hit = function (k, p) { var a = ev.filter(function (e) { return !p || p === '*' || e[0].pri === p; }).map(function (e) { return e[1].filter(function (q) { return q.kind === k && q.done; })[0]; }).filter(Boolean); return a.length ? [a.filter(function (q) { return q.ok; }).length, a.length] : null; };
      var lh = function (h) { return h < 1 ? num(h * 60) + L(' นาที', ' min') : h >= 48 && !memo.cal ? num(h / 24, 1) + L(' วัน', ' d') : num(h, 1) + L(' ชม.', ' h'); };
      var avgs = K.map(function (q) { return M.avg(memo.now, function (x) { return x[{ arrive: 'arr', restore: 'back2', fix: 'fix' }[q[0]]]; }); });
      var table = '<div class="rv-x"><table class="rv-slt"><thead><tr><th>' + (P[0] === '*' ? '' : L('ความสำคัญ', 'Priority')) + '</th>' + K.map(function (q) { return '<th' + tip(q[0]) + '>' + q[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + P.map(function (p) {
        return '<tr><th scope="row">' + (p === '*' ? L('ทุกงาน', 'All jobs') : esc(p)) + '</th>' + K.map(function (q) {
          var t = M.slaTarget(S, p, q[0]), h = hit(q[0], p), pc = h && 100 * h[0] / h[1];
          return rv.slaEdit ? '<td><input class="input" type="number" min="0" step="0.5" inputmode="decimal" data-sla="' + esc(p) + '|' + q[0] + '" value="' + (S[p] && S[p][q[0]] || '') + '" aria-label="' + esc((p === '*' ? '' : p + ' ') + q[1]) + L(' ชั่วโมง', ' hours') + '"></td>' : '<td><b class="' + (pc == null ? '' : pc >= 95 ? 'good' : pc < 85 ? 'bad' : '') + '">' + (pc == null ? '–' : num(pc) + '%') + '</b>' + (t ? '<small>' + L('ภายใน ', 'within ') + lh(t) + '</small>' : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
      var live = memo.all.filter(OPEN).map(function (x) { return [x, M.slaOf(x, S, m.now).filter(function (q) { return !q.done; }).sort(function (a, b) { return a.left - b.left; })[0]]; }).filter(function (q) { return q[1]; }).sort(function (a, b) { return a[1].left - b[1].left; });
      var miss = ev.map(function (e) { return [e[0], e[1].filter(function (q) { return q.done && !q.ok; }).pop()]; }).filter(function (q) { return q[1]; }).sort(function (a, b) { return (b[0].d || 0) - (a[0].d || 0); }), nmK = function (k) { return K.filter(function (q) { return q[0] === k; })[0][1]; };
      return strip(K.map(function (q, i) { var h = hit(q[0]), pc = h && 100 * h[0] / h[1]; return pc != null ? [q[1] + L('ทัน', ' on time'), num(pc, 1), '%', h[1] - h[0] ? L('เกิน ' + num(h[1] - h[0]) + ' จาก ' + num(h[1]) + ' งาน', num(h[1] - h[0]) + ' of ' + num(h[1]) + ' late') : L('ทันทุกงาน', 'All on time'), pc >= 95 ? 'good' : pc < 85 ? 'bad' : '', tip(q[0])] : avgs[i] != null && [q[1] + L('เฉลี่ย', ' (average)'), lh(avgs[i]).replace(/ .*/, ''), lh(avgs[i]).replace(/^\S+ /, ''), '', '', tip(q[0])]; }).concat([w.ReportMnt && (function (v) { return v[0] ? [L('ค่าปรับ', 'Penalties'), big(v[0]), L('บาท', 'THB'), num(v[1]) + L(' งาน', ' jobs'), 'bad'] : null; })(w.ReportMnt.fines(memo.now))])) +
        grid([[any && live.length + miss.length ? 7 : 12, L('เกณฑ์ตามสัญญา', 'Contract targets') + (w.ReportMnt ? '<button type="button" class="btn ghost sm" data-a="ct">' + L('สัญญา', 'Contract') + '</button>' : '') + '<button type="button" class="btn ghost sm" data-a="slaedit">' + (rv.slaEdit ? L('เสร็จ', 'Done') : L('ตั้งเกณฑ์', 'Set targets')) + '</button>', table, tip('sla')],
          any && memo.hasOpen && [5, L('งานที่ยังนับเวลาอยู่', 'Clock still running') + tag(live.length) + (w.ReportMnt ? w.ReportMnt.bell() : ''), scr(live.map(function (q) { var l = q[1].left; return li(q[0], [l < 0 ? 'err' : l < q[1].target * .25 ? 'warn' : '', l < 0 ? L('เกิน ', '') + lh(-l) + L('', ' over') : L('เหลือ ', '') + lh(l) + L('', ' left')], nmK(q[1].kind) + (q[0].pri ? ' · ' + esc(q[0].pri) : '')); })) || none(L('ไม่มีงานค้าง', 'Nothing open'))],
          any && [12, L('งานที่เกิน SLA', 'Missed SLA') + tag(miss.length), scr(miss.map(function (q) { return li(q[0], ['err', L('ช้า ', '') + lh(q[1].used - q[1].target) + L('', ' late')], nmK(q[1].kind) + ' · ' + day(q[0].d)); })) || none(L('ไม่มีงานที่เกิน SLA', 'No missed SLA'))]]);
    },
    out: function () {
      var all = memo.all.filter(function (x) { return x.out; }), o = all.filter(OPEN).sort(function (a, b) { return (a.back || Infinity) - (b.back || Infinity); }), late = o.filter(function (x) { return x.back && M.dayEnd(x.back) < m.now; }), c = M.sum(memo.now.filter(function (x) { return x.out; }), function (x) { return x.co; });
      var v = per1(memo.now.filter(function (x) { return x.vendor; }), function (x) { return x.vendor; });
      return strip([memo.hasOpen && [L('อยู่ที่ร้าน', 'At the shop'), num(o.length), L('งาน', 'jobs')], m.roles.back && [L('เลยวันนัดรับ', 'Past return date'), num(late.length), L('งาน', 'jobs'), '', late.length ? 'bad' : ''], c > 0 && [L('ค่าจ้างซ่อม', 'Outside repair cost'), big(c), L('บาท', 'THB')]]) +
        grid([memo.hasOpen && [8, L('ของที่ส่งซ่อม', 'Items sent out') + tag(o.length), scr(o.map(function (x) { var n = x.back ? Math.round((M.dayStart(x.back) - M.dayStart(m.now)) / M.DAY) : null; return li(x, n == null ? pillDue(x) : n < 0 ? ['err', L('เลย ' + num(-n) + ' วัน', num(-n) + ' days late')] : ['', L('รับ ', 'Back ') + day(x.back, false)], esc(x.vendor) + (x.co ? ' · ' + big(x.co) + L(' บาท', ' THB') : '')); })) || none(L('ไม่มีของที่ส่งซ่อม', 'Nothing sent out'))],
          v.length && [4, L('ผลงานแต่ละร้าน', 'Repair shops'), '<div class="rv-bars">' + scr(v.map(function (q) { var d = M.avg(q.r, function (x) { return x.h == null ? null : x.h / 24; }), e = q.r.filter(function (x) { return x.back && x.end; }), t = e.filter(function (x) { return x.end <= M.dayEnd(x.back); }).length; return row(q.k, num(q.r.length) + L(' งาน', ''), 100 * q.r.length / v[0].r.length, { sub: [d != null && L('เฉลี่ย ' + num(d, 1) + ' วัน', num(d, 1) + ' days on average'), e.length && L('ตรงนัด ', 'On time ') + num(100 * t / e.length) + '%'].filter(Boolean).join(' · ') }); }), 6) + '</div>']]);
    },
    pt: function () {
      var wt = memo.all.filter(function (x) { return x.wait; }).sort(dueSort), u = memo.now.filter(function (x) { return x.part; }), g = per1(u, function (x) { return x.part; }), q = m.roles.qty && u.some(function (x) { return x.qty; }), cp = M.sum(memo.now, function (x) { return x.cp; });
      var use = g.map(function (p) { return { k: p.k, v: q ? M.sum(p.r, function (x) { return x.qty; }) : p.r.length, c: M.sum(p.r, function (x) { return x.cp; }) }; }).sort(function (a, b) { return b.v - a.v; });
      var sk = M.stockOf(m.rows), lw = sk.filter(function (p) { return p.low; }).length;
      return strip([sk.length && [L('ต้องสั่งเพิ่ม', 'To reorder'), num(lw), L('รายการ', 'items'), '', lw ? 'bad' : ''], memo.hasOpen && [L('งานที่รออะไหล่', 'Jobs waiting'), num(wt.length), L('งาน', 'jobs')], g.length && [L('อะไหล่ที่ใช้', 'Parts used'), num(q ? M.sum(use, function (p) { return p.v; }) : g.length), q ? L('ชิ้น', 'pcs') : L('รายการ', 'items')], cp > 0 && [L('ค่าอะไหล่', 'Parts cost'), big(cp), L('บาท', 'THB')]]) +
        grid([sk.length && [7, L('อะไหล่ในคลัง', 'Parts in stock') + tag(sk.length), scr(sk.map(function (p) { return still(esc(p.k), p.min == null ? '' : L('สั่งเมื่อเหลือ ', 'Reorder at ') + num(p.min), '<span class="pill ' + (p.low ? 'err' : '') + '">' + (p.n > 0 ? L('เหลือ ' + num(p.n), num(p.n) + ' left') : L('หมด', 'None left')) + '</span>'); }))], g.length && [memo.hasOpen ? 7 : 12, L('อะไหล่ที่ใช้มากที่สุด', 'Most used parts'), plain(use.map(function (p) { return { k: p.k, v: p.v, sub: p.c ? big(p.c) + L(' บาท', ' THB') : '' }; })), '', '', sk.length && memo.hasOpen], memo.hasOpen && [5, L('งานที่รออะไหล่', 'Jobs waiting for parts') + tag(wt.length), scr(wt.map(function (x) { return li(x, pillDue(x), x.part ? esc(x.part) : sub2(x)); })) || none(L('ไม่มีงานที่รออะไหล่', 'No jobs waiting'))]]);
    },
    hr: function () {
      var ce = M.certs(m.rows), bad = ce.filter(function (q) { return M.gapDays(q.d, m.now) <= 60; }).length;
      var g = per1(memo.now.filter(function (x) { return x.who; }), function (x) { return x.who; }), o = memo.all.filter(OPEN), nw = o.filter(function (x) { return !x.who; }).sort(dueSort), og = per1(o.filter(function (x) { return x.who; }), function (x) { return x.who; }), hrs = M.sum(memo.now, function (x) { return x.h; });
      return strip([[L('ช่างที่มีงาน', 'Technicians with work'), num(uniq(memo.now.map(function (x) { return x.who; })).length), L('คน', 'people')], g.length && [L('งานต่อคน', 'Jobs per person'), num(M.avg(g, function (q) { return q.r.length; }), 1), L('งาน', 'jobs')], hrs > 0 && [L('ชั่วโมงซ่อมรวม', 'Repair hours'), num(hrs), L('ชม.', 'h')], memo.hasOpen && [L('รอมอบหมาย', 'Not assigned'), num(nw.length), L('งาน', 'jobs'), '', nw.length ? 'bad' : '']]) +
        grid([[6, L('งานในช่วงนี้', 'Jobs in this period'), plain(g.map(function (q) { var h = M.sum(q.r, function (x) { return x.h; }); return { k: q.k, v: q.r.length, sub: h ? num(h, 1) + L(' ชม.', ' h') : '' }; }))], memo.hasOpen && [6, L('งานค้างในมือ', 'Open jobs each'), plain(og.map(function (q) { var l = q.r.filter(LATE).length; return { k: q.k, v: q.r.length, sub: l ? '<span class="bad">' + L('เลยกำหนด ' + num(l), num(l) + ' overdue') + '</span>' : '' }; }))],
          ce.length && [12, L('ใบรับรองช่าง', 'Technician certificates') + tag(ce.length), scr(ce.map(function (q) { var n = M.gapDays(q.d, m.now); return still(esc(q.who), esc(q.c), '<span class="pill ' + (n < 0 ? 'err' : n <= 60 ? 'warn' : '') + '">' + (n < 0 ? L('หมดอายุแล้ว', 'Expired') : n ? L('เหลือ ' + num(n) + ' วัน', num(n) + ' days left') : L('หมดวันนี้', 'Ends today')) + '</span>'); })), '', '', !bad],
          nw.length && [12, L('งานรอมอบหมาย', 'Waiting to be assigned') + tag(nw.length), scr(nw.map(function (x) { return li(x, pillDue(x), sub2(x)); }))]]);
    },
    pl: function () { return '<div class="rv-place" id="rvPlace"></div>'; }
  };

  /* ── ปฏิทิน PM ── วันหยุดราชการที่วันที่ตายตัว + ชดเชยวันจันทร์
     shortcut: วันพระใหญ่ (จันทรคติ) มีเฉพาะปี 2026, เพิ่มใน LUNAR เมื่อ ครม. ประกาศปีถัดไป */
  var FIX = { '1-1': ['วันขึ้นปีใหม่', 'New Year'], '4-6': ['วันจักรี', 'Chakri Day'], '4-13': ['วันสงกรานต์', 'Songkran'], '4-14': ['วันสงกรานต์', 'Songkran'], '4-15': ['วันสงกรานต์', 'Songkran'], '5-1': ['วันแรงงาน', 'Labour Day'], '5-4': ['วันฉัตรมงคล', 'Coronation Day'], '6-3': ['วันเฉลิมฯ พระราชินี', "Queen's Birthday"], '7-28': ['วันเฉลิมฯ ร.10', "King's Birthday"], '8-12': ['วันแม่แห่งชาติ', "Mother's Day"], '10-13': ['วันนวมินทรมหาราช', 'Navamindra Maharaj Day'], '10-23': ['วันปิยมหาราช', 'Chulalongkorn Day'], '12-5': ['วันพ่อแห่งชาติ', "Father's Day"], '12-10': ['วันรัฐธรรมนูญ', 'Constitution Day'], '12-31': ['วันสิ้นปี', "New Year's Eve"] };
  var LUNAR = { '2026-3-3': ['วันมาฆบูชา', 'Makha Bucha'], '2026-6-1': ['ชดเชยวันวิสาขบูชา', 'Visakha Bucha (in lieu)'], '2026-7-29': ['วันอาสาฬหบูชา', 'Asarnha Bucha'] };
  function md(d) { return (d.getMonth() + 1) + '-' + d.getDate(); }
  function holiday(d) {
    var h = FIX[md(d)] || LUNAR[d.getFullYear() + '-' + md(d)]; if (h) return h;
    if (d.getDay() === 1) for (var i = 1; i <= 2; i++) { h = FIX[md(new Date(+d - i * M.DAY))]; if (h) return ['ชดเชย' + h[0], h[1] + ' (in lieu)']; }
    return null;
  }
  function offDay(d) { return holiday(d) || (d.getDay() % 6 === 0 ? 1 : null); }
  function pmDate(x) { return x.due || x.pstart || x.d; }
  function pmCal(all) {
    all = all.filter(pmDate); if (!all.length) return null;
    var ys = uniq(all.map(function (x) { return M.yrOf(pmDate(x), m.y0); })).sort(), nowY = M.yrOf(m.now, m.y0), v = /^\d{4}(-\d{1,2})?$/.test(rv.pm || '') ? rv.pm.split('-') : [ys.indexOf(nowY) >= 0 ? nowY : ys[ys.length - 1]], y = +v[0], mo = v[1] == null ? -1 : +v[1];
    var nm = function (x) { return x.dim.eqtype || x.eqno || x.t; }, eq = per1(all, nm).map(function (q) { return q.k; }).sort(), at = {}; all.forEach(function (x) { var d = pmDate(x); if ((mo < 0 ? M.yrOf(d, m.y0) : d.getFullYear()) !== y) return; [nm(x) + '|' + d.getMonth(), nm(x) + '|' + d.getMonth() + '|' + d.getDate()].forEach(function (k) { (at[k] = at[k] || []).push(x); }); });
    var yr = mo < 0, days = []; if (!yr) for (var d = new Date(y, mo, 1); d.getMonth() === mo; d = new Date(y, mo, d.getDate() + 1)) days.push(d);
    var cell = function (z) {
      if (!z) return '<td><span class="z"></span></td>'; var dn = z.filter(function (x) { return x.open === false; }).length, lt = z.some(LATE), t = L('ทำแล้ว ' + dn + ' จาก ' + z.length + ' งาน', dn + ' of ' + z.length + ' done');
      return '<td><span class="' + (dn === z.length ? 'ok' : lt ? 'er' : 'fu') + '" title="' + t + '">' + (dn === z.length || !dn ? z.length : dn + '/' + z.length) + '</span></td>';
    };
    var ym = function (yy, mm) { var q = new Date(yy, mm, 1); return q.getFullYear() + '-' + q.getMonth(); }, prev = yr ? ys[ys.indexOf(y) - 1] : ym(y, mo - 1), next = yr ? ys[ys.indexOf(y) + 1] : ym(y, mo + 1), J = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (j) { return (j + 12 - m.y0) % 12; }), jy = function (j) { return m.y0 && j > 11 - m.y0 ? y - 1 : y; }, title = yr ? m.y0 ? yearT(y) : bLabel({ u: 'y', from: new Date(y, 0, 1) }) : mon(new Date(y, mo, 1), 1);
    var head = '<div class="rv-pmh"><div class="rv-pmn"><button type="button" class="btn ghost icon sm" data-pm="' + (prev || '') + '"' + (prev ? '' : ' disabled') + ' aria-label="' + L('ก่อนหน้า', 'Previous') + '">' + ic('chevron-left') + '</button><b>' + title + '</b><button type="button" class="btn ghost icon sm" data-pm="' + (next || '') + '"' + (next ? '' : ' disabled') + ' aria-label="' + L('ถัดไป', 'Next') + '">' + ic('chevron-right') + '</button></div>' +
      key([['sq ok', L('ทำครบ', 'Done')], ['sq er', L('เลยกำหนด', 'Overdue')], ['sq fu', L('ตามแผน', 'Planned')]].concat(yr ? [] : [['sq hol', L('วันหยุด', 'Holiday')], ['sq we', L('เสาร์-อาทิตย์', 'Weekend')]])) +
      '<div class="segmented" role="group"><button type="button" data-pm="' + (yr ? y : M.yrOf(new Date(y, mo, 1), m.y0)) + '" aria-pressed="' + yr + '">' + L('ทั้งปี', 'Year') + '</button><button type="button" data-pm="' + (yr ? ym(m.now.getFullYear(), m.now.getMonth()) : y + '-' + mo) + '" aria-pressed="' + !yr + '">' + L('รายวัน', 'Days') + '</button></div></div>';
    var isNow = function (q) { return iso(q) === iso(m.now); };
    var th = yr ? J.map(function (j) { return '<th class="' + (y === nowY && j === m.now.getMonth() ? 'nw' : '') + '"><button type="button" class="tile" data-pm="' + jy(j) + '-' + j + '">' + mon(new Date(jy(j), j, 1)) + '</button></th>'; }).join('')
      : days.map(function (q) { var h = holiday(q); return '<th class="' + (isNow(q) ? 'nw ' : '') + (h ? 'hd' : q.getDay() % 6 === 0 ? 'we' : '') + '"' + (h ? ' title="' + esc(L(h)) + '"' : '') + '>' + q.toLocaleDateString(loc(), { weekday: 'narrow' }) + '<br>' + q.getDate() + '</th>'; }).join('');
    var tb = eq.map(function (a) {
      return '<tr><th scope="row" class="rv-cut">' + esc(a) + '</th>' + (yr ? J.map(function (j) { return cell(at[a + '|' + j]); }).join('') : days.map(function (q) { var z = at[a + '|' + mo + '|' + q.getDate()], h = holiday(q); return z ? cell(z) : h ? '<td class="hol"><span title="' + esc(L(h)) + '"></span></td>' : q.getDay() % 6 === 0 ? '<td class="we"><span></span></td>' : cell(); }).join('')) + '</tr>';
    }).join('');
    return head + '<div class="rv-x rv-calx" tabindex="0" role="region" aria-label="' + L('แผน PM', 'PM plan') + '"><table class="rv-cal ' + (yr ? 'yr' : 'dy') + '"><thead><tr><th></th>' + th + '</tr></thead><tbody>' + tb + '</tbody></table></div>';
  }

  /* ── กราฟหลัก (SVG) ── */
  function draw() {
    var el = document.querySelector('#rdView .rv-plot:not(.rv-sc)'); if (!el) return;
    var k = kpi(), W = el.clientWidth, H = el.clientHeight, B = perList(), n = B.length; if (!W) return;
    var rows = memo.all, val = function (b) { if (!b) return null; if (!k.snap) return kv(k, rows, [b.from, b.to]); if (k.at) return b.from > m.now ? null : k.at(rows, b.to < m.now ? b.to : m.now); return k.c(rows.filter(function (x) { return x.d && x.d >= b.from && x.d <= b.to; }), m.ctx); };
    var cur = B.map(val), pr = !k.snap && per() !== 'all' ? M.range(m, per(), 1) : null, prev = pr ? B.map(function (b) { var f = new Date(b.from.getFullYear(), b.from.getMonth() - (yp() ? 12 : per()), 1); return val({ from: f, to: new Date(f.getFullYear(), f.getMonth() + 1, 0, 23, 59, 59, 999) }); }) : [];
    var all = cur.concat(prev, k.goal ? [k.goal] : []).filter(function (v) { return v != null; }); if (!all.length) { el.innerHTML = none(L('ไม่มีข้อมูลในช่วงนี้', 'No data in this period')); return; }
    var hi = Math.max.apply(null, all), lo = Math.min.apply(null, all.concat(0)), mn = Math.min.apply(null, all); if (k.pct && mn > 50) lo = Math.floor((mn - 5) / 10) * 10; if (hi <= lo) hi = lo + 4;
    var raw = (hi - lo) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(function (x) { return x * p; }).filter(function (x) { return x >= raw - 1e-9; })[0]; if (k.add && !k.dg && k.u[1] !== 'THB') step = Math.max(1, Math.ceil(step));
    hi = Math.ceil(hi / step - 1e-9) * step; if (k.pct && k.id !== 'save') hi = Math.min(hi, 100); lo = Math.floor(lo / step + 1e-9) * step;
    var fm = function (v) { return Math.abs(v) >= 1e6 ? num(v / 1e6, 1) + 'M' : Math.abs(v) >= 1e4 ? num(v / 1e3) + 'k' : num(v, step % 1 ? 1 : 0); }, Lf = Math.max(fm(hi).length, fm(lo).length) * 8 + 10, B0 = 26, T = 12, bw = (W - Lf - 8) / n, X = function (i) { return Lf + bw * (i + .5); }, Y = function (v) { return T + (H - B0 - T) * (1 - (v - lo) / (hi - lo)); }, z = Y(Math.max(lo, 0));
    var seg = function (a) { var o = [], c = null; a.forEach(function (v, i) { if (v == null) { c = null; return; } if (!c) o.push(c = []); c.push([X(i), Y(v)]); }); return o; }, path = function (s) { return s.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(''); }, g = '';
    for (var v = lo; v <= hi + 1e-9; v += step) g += '<line class="gr" x1="' + Lf + '" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (Lf - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + fm(v) + '</text>';
    var sk = Math.max(1, Math.ceil(46 / bw)), lab = B[0].u === 'm' && n > 12; B.forEach(function (b, i) { if ((n - 1 - i) % sk === 0) g += '<text x="' + X(i) + '" y="' + (H - 4) + '" text-anchor="middle">' + bLabel(b, lab) + '</text>'; });
    var mb = monB(), mi = mb ? B.indexOf(mb) : -1; B.forEach(function (b, i) { if (mb && iso(b.from) === iso(mb.from)) mi = i; }); if (mi >= 0) g += '<rect class="sel" x="' + (X(mi) - bw / 2) + '" y="' + T + '" width="' + bw + '" height="' + (H - B0 - T) + '"/>';
    if (k.snap && !k.at) { var bb = Math.min(34, bw * .6); cur.forEach(function (v2, i) { if (v2) g += '<rect class="bar" x="' + (X(i) - bb / 2) + '" y="' + Y(v2) + '" width="' + bb + '" height="' + Math.max(1, z - Y(v2)) + '" rx="3"/>'; }); }
    else {
      seg(prev).forEach(function (s) { g += '<path class="pv" d="' + path(s) + '"/>'; });
      seg(cur).forEach(function (s) { if (s.length > 1) g += '<path class="ar" d="' + path(s) + 'L' + s[s.length - 1][0] + ' ' + z + 'L' + s[0][0] + ' ' + z + 'Z"/>'; });
      seg(cur).forEach(function (s) { g += s.length > 1 ? '<path class="cu" d="' + path(s) + '"/>' : '<circle class="dt" cx="' + s[0][0] + '" cy="' + s[0][1] + '" r="3.5"/>'; });
      if (cur[n - 1] != null) g += '<circle class="dt" cx="' + X(n - 1) + '" cy="' + Y(cur[n - 1]) + '" r="4.5"/>';
    }
    if (k.goal) g += '<line class="go" x1="' + Lf + '" x2="' + W + '" y1="' + Y(k.goal) + '" y2="' + Y(k.goal) + '"/><text class="gt" x="' + (Lf + 6) + '" y="' + (Y(k.goal) - 6) + '">' + L('เป้า ', 'Target ') + k.goal + '</text>';
    el.innerHTML = '<svg role="img" aria-label="' + esc(L(k.l)) + ': ' + esc(B.map(function (b, i) { return bLabel(b, 1) + ' ' + kf(k, cur[i]); }).slice(-12).join(', ')) + '">' + g + '<line class="cx" y1="' + T + '" y2="' + (H - B0) + '" visibility="hidden"/></svg><div class="rv-tip" hidden></div>';
    var at = function (e) { return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - el.getBoundingClientRect().left - Lf) / bw))); }, tp = el.querySelector('.rv-tip'), cx = el.querySelector('.cx');
    el.onpointermove = function (e) { var i = at(e); cx.setAttribute('x1', X(i)); cx.setAttribute('x2', X(i)); cx.setAttribute('visibility', 'visible'); tp.hidden = false; tp.innerHTML = '<b>' + bLabel(B[i], 1) + ' · ' + kf(k, cur[i]) + ' ' + esc(unit(k)) + '</b>' + (prev.length ? '<span>' + L('ช่วงก่อน ', 'Before: ') + kf(k, prev[i]) + '</span>' : ''); var tw = tp.offsetWidth; tp.style.left = Math.max(0, X(i) + 14 + tw > W ? X(i) - 14 - tw : X(i) + 14) + 'px'; };
    el.onpointerleave = function () { tp.hidden = true; cx.setAttribute('visibility', 'hidden'); };
    el.onclick = function (e) { var d = iso(B[at(e)].from); rv.mon = rv.mon === d ? null : d; changed(); };
  }

  /* ── ประกอบหน้า ── */
  function kpiRow() {
    var cur = kpi();
    return '<div class="card rv-kpis" role="group" aria-label="' + L('ตัวเลขหลัก', 'Key figures') + '" style="--k:' + m.kpis.length + '">' + m.kpis.map(function (k) {
      var d = delta(k), nt = '', cls = '', q = k.note && k.note(k.snap || m.spec.still ? memo.all : memo.now);
      if (k.goal && d.c != null) { var ok = (d.c - k.goal) * k.good >= 0; nt = (ok ? L('ถึงเป้า ', 'Meets ') : L('ยังไม่ถึงเป้า ', 'Below ')) + k.goal + '%'; cls = ok ? 'good' : 'bad'; }
      else if (q) nt = L(q[0]) + big(q[1]) + q[2]; else if (k.snap && m.dated) nt = L('ณ วันนี้', 'As of today'); else { nt = d.s; cls = d.cls; }
      return '<button type="button" class="rv-kpi tile" data-k="' + k.id + '" aria-pressed="' + (k === cur) + '"' + tip(k.id) + '><span>' + esc(L(k.l)) + (y1(k) ? L(' 12 เดือน', ', 12 months') : '') + '</span><b class="' + (k.bad0 && d.c > 0 ? 'bad' : '') + '">' + kf(k, d.c) + '<small>' + esc(unit(k)) + '</small></b><span class="' + cls + '">' + (nt || '&nbsp;') + '</span></button>';
    }).join('') + '</div>';
  }
  function chips() {
    var a = [], f = st.dashboardFilters, b = monB();
    Object.keys(f).forEach(function (k) { if (!f[k] || !f[k].length) return; var c = m.columns.filter(function (q) { return q.key === k; })[0]; if (c) a.push([' data-unf="' + esc(k) + '"', f[k].length > 2 ? c.label + ' (' + f[k].length + ')' : f[k].join(', ')]); });
    if (rv.stage && m.stages.length) a.push([' data-unf="@stage"', stageName(rv.stage)]);
    if (rv.cell) a.push([' data-unf="@cell"', L('รุนแรง ' + rv.cell[0] + ' โอกาส ' + rv.cell[2], 'Severity ' + rv.cell[0] + ', likelihood ' + rv.cell[2])]);
    if (b) a.push([' data-unf="@mon"', bLabel(b, 1)]);
    if (st.dashboardDateCol && (st.dashboardDateFrom || st.dashboardDateTo)) a.push([' data-unf="@date"', (st.dashboardDateFrom ? day(new Date(st.dashboardDateFrom + 'T00:00')) : '…') + ' – ' + (st.dashboardDateTo ? day(new Date(st.dashboardDateTo + 'T00:00')) : '…')]);
    return a.length ? '<div class="rv-chips">' + a.map(function (q) { return '<button type="button" class="chip on"' + q[0] + ' aria-label="' + L('เอาตัวกรองออก ', 'Remove filter ') + esc(q[1]) + '">' + esc(q[1]) + ic('x') + '</button>'; }).join('') + '<button type="button" class="btn ghost sm" data-a="clear">' + L('ล้าง', 'Clear') + '</button></div>' : '';
  }
  function filterCount() { var f = st.dashboardFilters; return Object.keys(f).filter(function (k) { return f[k] && f[k].length; }).length; }
  function changed() { app.persist(); app.rerender(); }
  function openFilter(btn) {
    var dims = m.dims.filter(function (d) { return M.group(m.rows, d[0], function () { return 0; }).length <= 80; });
    var pers = m.spec.still || !m.dated ? [] : [3, 6, 12].filter(function (n) { return m.unit !== 'd' && m.span > n; }).concat('all');
    var tpl = $('dashboardTemplateSel'), Y = [], O = function (v, t) { return '<option value="' + v + '"' + (String(per()) === String(v) ? ' selected' : '') + '>' + t + '</option>'; };
    if (pers.length && m.unit !== 'd') for (var y = M.yrOf(m.last, m.y0); y >= M.yrOf(m.first, m.y0); y--) Y.push(y);
    app.popover('<div class="rv-flt kp-d">' + (m.kpDated || m.dated && !m.spec.still && (Y.length || /^(maintenance|hr)$/.test(m.tpl)) ? '<div class="field"><span>' + L('นับปี', 'Year') + '</span><div class="segmented" role="group" aria-label="' + L('นับปี', 'Year') + '">' + [[0, L('ปีปฏิทิน', 'Calendar')], [3, L('ปีงบ', 'Fiscal')]].map(function (q) { return '<button type="button" data-fy="' + q[0] + '" aria-pressed="' + (m.y0 === q[0]) + '">' + q[1] + '</button>'; }).join('') + '</div></div>' : '') +
      (Y.length ? '<label class="field"><span>' + L('ช่วงเวลา', 'Period') + '</span><select data-per>' + pers.reverse().map(function (n) { return O(n, n === 'all' ? L('ทั้งหมด', 'All') : L(n + ' เดือนล่าสุด', 'Last ' + n + ' months')); }).join('') + Y.map(function (y) { return '<optgroup label="' + yearT(y) + '">' + O('y' + y, yearT(y)) + [1, 2, 3, 4].map(function (q) { var k = 'y' + y + '.' + q, z = M.yPer(m, k); return M.perOk(m, k) ? O(k, L('ไตรมาส ', 'Q') + q + ' (' + mon(new Date(Math.floor(z[0] / 12), z[0] % 12, 1)) + '–' + mon(new Date(Math.floor(z[1] / 12), z[1] % 12, 1)) + ')') : ''; }).join('') + '</optgroup>'; }).join('') + '</select></label>' : '') +
      dims.map(function (d) { var f = curFilter(d[0]), g = M.group(m.rows, d[0], function () { return 0; }).map(function (q) { return q.k; }).sort(function (a, b) { return a.localeCompare(b, 'th', { numeric: true }); }); return '<label class="field"><span>' + esc(L(d[1])) + '</span><select data-fd="' + esc(d[0]) + '"><option value="">' + L('ทั้งหมด', 'All') + '</option>' + g.map(function (v) { return '<option' + (f && f.length === 1 && f[0] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>'; }).join('') +
      '<label class="field"><span>' + L('แบบรายงาน', 'Report type') + '</span><select data-tpl>' + tpl.innerHTML + '</select></label></div>', btn, function (el, close) {
      el.querySelector('[data-tpl]').value = tpl.value;
      el.onchange = function (e) { var d = e.target.getAttribute('data-fd'); if (d) { setDim(d, e.target.value); changed(); } else if (e.target.hasAttribute('data-per')) { d = e.target.value; rv.per = /^\d+$/.test(d) ? +d : d; rv.mon = null; changed(); close(); } else if (e.target.hasAttribute('data-tpl')) { rv.kpi = rv.stage = rv.cell = rv.mon = rv.per = null; rv.sec = 'ov'; app.setTemplate(e.target.value); close(); } };
      el.onclick = function (e) { var b = e.target.closest('[data-fy]'); if (!b || +b.getAttribute('data-fy') === m.y0) return; if (m.y0) delete rv.fy; else rv.fy = 1; rv.per = m.y0 || !Y.length ? null : 'y' + M.yrOf(m.last, 3); rv.mon = null; delete rv.pm; changed(); close(); };
    });
  }
  function setDim(d, v) {
    var c = colOf(d), o = {}; if (!c) return; if (!v) { delete st.dashboardFilters[c]; return; }
    m.rows.forEach(function (x) { if (x.dim[d] === v || d === 'eqno' && x.eqno === v) o[app.valueKey(x.raw[c])] = 1; }); st.dashboardFilters[c] = Object.keys(o);
  }
  /* เส้นขั้นตอนของคดี: ขั้นที่เพิ่งเสร็จ → ขั้นที่อยู่ → ขั้นถัดไป · ทุกขั้นอยู่ในกล่องพับ */
  function steps(x) {
    var S = x.steps || [], n = S.filter(function (q) { return q.done; }).length; if (!S.length || !n && x.open === false) return '';
    var at = x.at == null ? S.length : x.at, last = -1, wait = x.since ? Math.floor((m.now - x.since) / M.DAY) : null; S.forEach(function (q, i) { if (q.done) last = i; });
    function one(i) {
      var q = S[i], c = q.done ? 'ok' : i === at ? 'on' : i < last ? 'sk' : '', t = q.d ? (q.done ? '' : L('นัด ', 'Set for ')) + day(q.d) : i === at ? (wait != null ? L('อยู่ขั้นนี้ ' + num(wait) + ' วัน', num(wait) + ' days at this step') : '') : c === 'sk' ? L('ไม่มีวันที่', 'No date') : q.plan ? L('แผน ' + num(q.plan) + ' วัน', num(q.plan) + ' days planned') : '';
      return '<li class="' + c + '"' + (i === at ? ' aria-current="step"' : '') + '><span>' + esc(q.s.n + '. ' + q.s.l) + (i === at && x.late > 0 ? ' <span class="pill err">' + L('ช้ากว่าแผน ' + num(x.late) + ' วัน', num(x.late) + ' days behind plan') + '</span>' : '') + '</span><small>' + t + '</small></li>';
    }
    var near = [last, at, at + 1].filter(function (i, k, a) { return i >= 0 && i < S.length && a.indexOf(i) === k; });
    if (x.at == null) near = last >= 0 ? [last] : [];
    return '<section class="rv-stp"><h3 class="sub-head">' + L('ขั้นตอนคดี', 'Case steps') + '</h3><ol>' + near.map(one).join('') + '</ol><details class="disclosure"><summary>' + L('ทุกขั้น เสร็จ ' + n + ' จาก ' + S.length, 'All steps, ' + n + ' of ' + S.length + ' done') + '</summary><ol>' + S.map(function (q, i) { return one(i); }).join('') + '</ol></details></section>';
  }
  function detail(x) {
    var p = x.open == null || m.tpl === 'itops' && x.open || m.tpl === 'risk' && x.open && !x.due ? null : pillDue(x), d = $('rvSide'), seen = {};
    if (m.stages.length) m.stages.forEach(function (q) { seen[q.key] = 1; if (q.plan) seen[q.plan] = 1; });
    (x.ov || []).forEach(function (k) { seen[k] = 1; });
    if (!d) { d = document.createElement('dialog'); d.id = 'rvSide'; d.className = 'dialog rv-side'; d.setAttribute('aria-labelledby', 'rvSideT'); document.body.appendChild(d); d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-x]')) d.close(); }); }
    var F = m.columns.filter(function (c) { return x.raw[c.key] != null && x.raw[c.key] !== '' && !seen[c.key]; }).map(function (c) { var v = x.raw[c.key], t = v instanceof Date ? v.getHours() || v.getMinutes() : 0; return [esc(c.label), v instanceof Date ? day(v) + (t ? ' ' + v.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) : '') : typeof v === 'number' ? num(v, 2) : esc(v)]; });
    if (m.tpl === 'hr' && w.ReportHr) F = w.ReportHr.guard(F);
    d.innerHTML = '<div class="dialog-head"><h2 id="rvSideT">' + esc(x.t) + '</h2><button type="button" class="btn ghost icon sm" data-x aria-label="' + L('ปิด', 'Close') + '">' + ic('x') + '</button></div><div class="dialog-body" data-i18n-skip>' + (p ? '<span class="pill ' + p[0] + '">' + esc(p[1]) + '</span>' : '') + steps(x) + (m.tpl === 'legal' && w.ReportLaw ? w.ReportLaw.extra(x) : '') + (m.tpl === 'risk' && w.ReportRisk ? w.ReportRisk.extra(x) : '') + (m.tpl === 'safety' && w.ReportSafe ? w.ReportSafe.extra(x) : '') + (m.tpl === 'hr' && w.ReportHr ? w.ReportHr.extra(x) : '') + (m.tpl === 'itops' && w.ReportIt ? w.ReportIt.extra(x) : '') + (m.tpl === 'organizational' && w.ReportOrg ? w.ReportOrg.extra(x) : '') + ((m.tpl === 'hr' || m.tpl === 'organizational') && F.length ? '<details class="disclosure rv-raw"><summary>' + L('ข้อมูลจากไฟล์', 'From the file') + '</summary><div class="disclosure-body">' + kvl(F) + '</div></details>' : kvl(F)) + '</div><div class="dialog-foot"><button type="button" class="btn" data-tb>' + ic('table') + L('เปิดในตาราง', 'Open in table') + '</button></div>';
    if (w.ReportMnt) w.ReportMnt.share(d, x); if (w.ReportClient) w.ReportClient.job(d, x, app, function () { detail(m.rows.concat(m.xt).filter(function (q) { return q.i === x.i; })[0] || x); }); if (m.tpl === 'legal' && w.ReportLaw) w.ReportLaw.foot(d, x, detail); if (m.tpl === 'risk' && w.ReportRisk) w.ReportRisk.foot(d, x, detail); if (m.tpl === 'hr' && w.ReportHr) w.ReportHr.foot(d, x, detail); if (m.tpl === 'itops' && w.ReportIt) w.ReportIt.foot(d, x, detail); if (m.tpl === 'organizational' && w.ReportOrg) w.ReportOrg.foot(d, x, detail); d.onclick = function (e) { var b = e.target.closest('[data-row]'), v = b && m.rows.concat(m.xt).filter(function (q) { return q.i === +b.getAttribute('data-row'); }); if (v && v.length) detail(b.hasAttribute('data-xt') ? v[v.length - 1] : v[0]); }; d.querySelector('[data-tb]').onclick = function () { d.close(); var y = x.nt ? x.of : x; app.showRow(y.raw, y.t); };
    if (!d.open) d.showModal(); d.querySelector('.dialog-body').scrollTop = 0;
  }
  function onClick(e) {
    if (e.pointerType === 'touch') { var g = e.target; if (g.closest('[data-tip]') && !g.closest('.rv-secs')) setTimeout(function () { var k = g.closest('[data-k]'); showHint(k ? document.querySelector('#rdView [data-k="' + k.getAttribute('data-k') + '"]') : g); ht = setTimeout(unhint, 4000); }, 60); }
    var b = e.target.closest('[data-k],[data-dim],[data-row],[data-sec],[data-cell],[data-stage],[data-unf],[data-pm],[data-a]'); if (!b || b.disabled || b.id === 'rdView') return;
    var a = function (n) { return b.getAttribute('data-' + n); }, v;
    if (a('row') != null) { v = m.rows.concat(m.xt).filter(function (x) { return x.i === +a('row'); })[0]; if (v) detail(v); return; }
    if (a('k')) rv.kpi = a('k');
    else if (a('dim')) { v = curFilter(a('dim')); setDim(a('dim'), v && b.getAttribute('aria-pressed') === 'true' ? '' : a('val')); if (a('dim') === 'eqno') rv.sec = 'cm'; }
    else if (a('sec')) rv.sec = a('sec');
    else if (a('stage')) rv.stage = rv.stage === a('stage') ? null : a('stage');
    else if (a('cell')) rv.cell = rv.cell === a('cell') ? null : a('cell');
    else if (a('pm') != null) rv.pm = a('pm');
    else if (a('unf')) { v = a('unf'); if (v === '@cell') rv.cell = null; else if (v === '@stage') rv.stage = null; else if (v === '@mon') rv.mon = null; else if (v === '@date') st.dashboardDateFrom = st.dashboardDateTo = ''; else delete st.dashboardFilters[v]; }
    else if (a('a') === 'clear') { st.dashboardFilters = {}; st.dashboardDateFrom = st.dashboardDateTo = ''; rv.cell = rv.mon = rv.stage = null; }
    else if (a('a') === 'slaedit') rv.slaEdit = !rv.slaEdit;
    else if (w.ReportPrj && m.tpl === 'project' && w.ReportPrj.act(a('a'), a('val'))) return;
    else if (w.ReportLaw && m.tpl === 'legal' && w.ReportLaw.act(a('a'), a('val'))) return;
    else if (w.ReportRisk && m.tpl === 'risk' && w.ReportRisk.act(a('a'), a('val'))) return;
    else if (w.ReportFin && m.tpl === 'finance' && w.ReportFin.act(a('a'), a('val'))) return;
    else if (w.ReportSafe && m.tpl === 'safety' && w.ReportSafe.act(a('a'), a('val'))) return;
    else if (w.ReportHr && m.tpl === 'hr' && w.ReportHr.act(a('a'), a('val'))) return;
    else if (w.ReportKpi && m.tpl === 'kpidashboard' && w.ReportKpi.act(a('a'), a('val'))) return;
    else if (w.ReportOrg && m.tpl === 'organizational' && w.ReportOrg.act(a('a'), a('val'))) return;
    else if (w.ReportIt && m.tpl === 'itops' && w.ReportIt.act(a('a'), a('val'))) return;
    else if (w.ReportMnt && w.ReportMnt.act(a('a'), a('val'))) return;
    changed();
  }
  function onChange(e) {
    if (m.tpl === 'kpidashboard' && w.ReportKpi && w.ReportKpi.change(e.target)) return;
    var s = e.target.getAttribute('data-sla'); if (!s) return; s = s.split('|'); rv.sla = rv.sla || {}; var o = rv.sla[s[0]] = rv.sla[s[0]] || {}, v = parseFloat(e.target.value);
    if (v > 0) o[s[1]] = v; else { delete o[s[1]]; e.target.value = ''; } app.persist();
  }

  var W0 = 0, ro = null, mapWait = null;
  function placeMap() {
    var el = $('rvPlace'); if (!el) return;
    if (w.ReportMap) { w.ReportMap.render(el, { m: m, rows: memo.all, rv: rv, L: L, esc: esc, ic: ic, num: num, scr: scr, li: li, none: none, grid: grid, sub2: sub2, pillDue: pillDue, detail: detail, persist: app.persist }); return; }
    el.innerHTML = '<div class="card rv-none"><span class="spinner"></span></div>'; if (mapWait) return;
    mapWait = document.createElement('script'); mapWait.src = 'report-dashboard.map.js'; mapWait.onload = placeMap; mapWait.onerror = function () { mapWait = null; var q = $('rvPlace'); if (q) q.innerHTML = '<div class="card">' + none(L('โหลดแผนที่ไม่ได้ ลองใหม่เมื่อมีอินเทอร์เน็ต', 'Could not load the map. Try again when online.')) + '</div>'; }; document.head.appendChild(mapWait);
  }
  /* หน้าต่างกรอกทุกอันไม่มีกล่อง: ค่าอยู่ในบรรทัด ช่องว่างบอกว่าแตะได้ ช่องข้อความสูงตามที่พิมพ์ · เรียกซ้ำได้หลังวาดแถวใหม่ */
  function lines(d) {
    var grow = function (t) { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + 'px'; };
    /* ข้อความยาวย้ายลงใต้ชื่อ ไม่โดนตัด · วันที่ว่างบน iPhone ไม่แสดงอะไรเลย จึงต้องเขียนเอง */
    var set = function (i) { var f = i.closest('.field'); if (!f) return; if (/^(date|time|datetime-local)$/.test(i.type)) { i.classList.toggle('mt', !i.value && !i.validity.badInput); f.setAttribute('data-ph0', L('แตะเพื่อเลือก', 'Tap to choose')); } else if (i.type === 'text') f.classList.toggle('long', i.value.length > 22); };
    var all = function () { d.querySelectorAll('.field input').forEach(set); };
    if (!d.kpLines) { d.kpLines = true; ['change', 'click'].forEach(function (n) { d.addEventListener(n, all); }); /* ทุกช่อง: บางหน้าต่างเติมหรือล้างอีกช่องให้เองจากโค้ด */ d.addEventListener('input', function (e) { if (e.target.tagName === 'TEXTAREA') grow(e.target); }); d.addEventListener('toggle', function () { d.querySelectorAll('textarea').forEach(grow); }, true); }
    d.querySelectorAll('.field :is(textarea,input:not([type=date],[type=time],[type=file],[type=checkbox]))').forEach(function (i) { var t = i.tagName === 'TEXTAREA'; if (!i.placeholder) { i.placeholder = t ? L('แตะเพื่อพิมพ์', 'Tap to type') : L('แตะเพื่อใส่', 'Tap to add'); i.classList.add('tp'); } if (t) { i.rows = 1; grow(i); } });
    all(); return d;
  }
  /* โมเดลของรายงาน + สิ่งที่กดไว้ในเว็บ · ไม่แตะรายงานที่เปิดอยู่ (ใช้คำนวณรายงานอื่นที่บันทึกไว้ด้วย: report-dashboard.kpisrc.js) */
  function model(st, rv) {
    var m = M.build(st.columns, st.rows, st.domainOverride || '', null, rv.fy ? 3 : 0); if (!m.rows.length) return m; if (m.tpl === 'legal') M.lawNotes(m, rv.hr); if (m.tpl === 'risk') { M.riskLevels(m, rv.rk); M.riskReviews(m, rv.rr); } if (m.tpl === 'safety') M.safeClose(m, (rv.client || {}).ev); if (m.tpl === 'hr') M.hrWeb(m, rv.hw, M.hrOff(rv.hd, FIX, LUNAR)); if (m.tpl === 'itops') M.itWeb(m, rv.iw); if (m.tpl === 'kpidashboard') M.kpSet(m, rv.kp);
    m.cal = (m.tpl === 'maintenance' || m.tpl === 'itops') && w.ReportMnt ? w.ReportMnt.cal(rv) : null; if (m.cal) { M.clock(m.rows, m.cal, m.now); if (m.tpl === 'itops') m.rows.forEach(function (x) { x.h = x.fix; }); }
    m.ctx.all = m.rows; m.ctx.xt = m.xt; return m;
  }
  /* เตรียมโมเดล + แถวตามตัวกรอง (ใช้ร่วมกับ report-dashboard.client.js) · คืน false = ไม่มีข้อมูล */
  function prep(a) {
    app = a; st = app.state; rv = st.rv = st.rv || {}; st.dashboardFilters = st.dashboardFilters || {};
    m = model(st, rv); if (!m.rows.length) return false;
    memo = { all: null, now: null, cal: m.cal }; memo.all = rowsAll(); memo.now = rowsIn(); memo.xt = m.xt.filter(function (x) { return pass(x.of || x); }); m.ctx.all = memo.all; m.ctx.xt = memo.xt;
    memo.hasOpen = m.rows.some(function (x) { return x.open != null; }); memo.pm = m.rows.some(function (x) { return x.pm === true; }); memo.cm = m.rows.some(function (x) { return x.pm === false; });
    return true;
  }
  function render(a) {
    var host = $('rdView'); unhint();
    if (!host.__wired) { host.__wired = 1; host.addEventListener('click', onClick); $('rdSecs').addEventListener('click', onClick); host.addEventListener('change', onChange); host.addEventListener('toggle', function (e) { if (!e.target.classList.contains('rv-more')) return; rv.more = rv.more || {}; var k = rv.sec || 'ov'; if (!!rv.more[k] === e.target.open) return; rv.more[k] = e.target.open; app.persist(); }, true); if (w.ResizeObserver) { ro = new ResizeObserver(function () { var x = host.clientWidth; if (x && x !== W0) { W0 = x; draw(); if (w.ReportPrj && m.tpl === 'project') w.ReportPrj.draw(true); if (w.ReportMap) w.ReportMap.redraw(); } }); ro.observe(host); } }
    if (!prep(a)) { host.innerHTML = '<div class="card">' + none(L('ไฟล์นี้ยังไม่มีข้อมูล', 'This file has no data yet')) + '</div>'; syncBar(); return; }
    var S = secs(), cs = S.filter(function (q) { return q[0] === rv.sec; })[0] || S[0], sec = cs ? cs[0] : 'ov', nav = $('rdSecs'), keep = [].map.call(host.querySelectorAll('.rv-scr,.rv-x'), function (q) { return [q.className, q.scrollLeft, q.scrollTop]; }), same = host.getAttribute('data-sec') === sec, act = document.activeElement, sel = act && (host.contains(act) || nav.contains(act)) && ['k', 'dim', 'sec', 'pm', 'cell', 'a'].filter(function (n) { return act.getAttribute('data-' + n) != null; })[0], sv = sel && act.getAttribute('data-' + sel), dv = act && act.getAttribute && act.getAttribute('data-val');
    host.setAttribute('data-sec', sec); var nx = nav.firstChild ? nav.firstChild.scrollLeft : 0; nav.innerHTML = S.length ? secNav(S, cs) : '';
    host.innerHTML = subNav(S, cs) +
      (m.tpl === 'safety' && w.ReportSafe ? w.ReportSafe.bar(sec) : '') + (m.tpl === 'hr' && w.ReportHr ? w.ReportHr.bar(sec) : '') + (m.tpl === 'itops' && w.ReportIt ? w.ReportIt.bar(sec) : '') + (m.tpl === 'kpidashboard' && w.ReportKpi ? w.ReportKpi.bar(sec) : '') + (m.tpl === 'organizational' && w.ReportOrg ? w.ReportOrg.bar(sec) : '') + chips() + (sec !== 'ov' ? SEC[sec]() : kpiRow() + grid(m.spec.cards.map(function (c) { var r = CARD[c] && CARD[c](); if (r) { r[3] = r[3] || ''; r[4] = c; } return r; }), m.spec.keep || 3));
    if (same) [].forEach.call(host.querySelectorAll('.rv-scr,.rv-x'), function (q, i) { if (keep[i] && keep[i][0] === q.className) { q.scrollLeft = keep[i][1]; q.scrollTop = keep[i][2]; } });
    var on = nav.querySelector('[aria-pressed="true"]'); if (on) on.parentNode.scrollLeft = same ? nx : on.offsetLeft - on.parentNode.offsetLeft - 40;
    if (sel) [].some.call(document.querySelectorAll('#rdSecs [data-' + sel + '],#rdView [data-' + sel + ']'), function (q) { if (q.getAttribute('data-' + sel) === sv && q.getAttribute('data-val') === dv) { q.focus({ preventScroll: true }); return true; } });
    syncBar(); draw(); if (sec === 'pl') placeMap(); if (w.ReportMnt) w.ReportMnt.sync(); if (w.ReportLaw) w.ReportLaw.sync(); if (w.ReportRisk) w.ReportRisk.sync(); if (w.ReportFin) w.ReportFin.sync(); if (w.ReportSafe) w.ReportSafe.sync(); if (w.ReportHr) w.ReportHr.sync(); if (w.ReportIt) w.ReportIt.sync(); if (w.ReportKpi) w.ReportKpi.sync(); if (w.ReportOrg) w.ReportOrg.sync(); if (w.ReportPrj && m.tpl === 'project') w.ReportPrj.draw(same);
  }
  function syncBar() {
    var ct = document.querySelector('#viewTabs [data-view="client"]'); if (ct && w.ReportClient) ct.textContent = w.ReportClient.name();
    var b = $('rdFilterBtn'); if (!b) return; var n = filterCount(), t = m.spec.still || !m.dated ? L('ตัวกรอง', 'Filter') : perT();
    t += n ? ' (' + n + ')' : ''; b.querySelector('span').textContent = t; b.setAttribute('aria-label', L('ตัวกรอง', 'Filter') + ' ' + t); b.onclick = function () { openFilter(b); };
  }

  /* ก่อนแคปภาพ: html2canvas อ่าน var()/color-mix() ใน SVG และค่าสีแบบ color() ไม่ได้ → เขียนค่าที่คำนวณแล้วเป็น rgb ลงไปตรงๆ (render ใหม่หลังแคปเสร็จ) */
  function bake(root) {
    [].forEach.call(root.querySelectorAll('.rv-more'), function (d) { d.open = true; }); // ไฟล์ส่งออกต้องครบทุกกล่อง
    var cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), fix = function (c) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + (d[3] / 255).toFixed(3) + ')'; };
    [].forEach.call(root.querySelectorAll('*'), function (el) {
      var c = getComputedStyle(el), svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
      if (svg) ['fill', 'stroke'].forEach(function (p) { if (c[p] && c[p] !== 'none') el.style[p] = fix(c[p]); });
      if (svg) ['strokeWidth', 'strokeDasharray', 'opacity', 'fontSize', 'fontFamily', 'fontWeight'].forEach(function (p) { el.style[p] = c[p]; });
      ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor'].forEach(function (p) { if (/color\(/.test(c[p])) el.style[p] = fix(c[p]); });
      if (/color\(/.test(c.boxShadow)) el.style.boxShadow = 'none'; if (/color\(/.test(c.backgroundImage)) el.style.backgroundImage = 'none';
      if (el.classList && el.classList.contains('rv-scr')) { el.style.maskImage = el.style.webkitMaskImage = 'none'; }
    });
  }
  /* สรุปเป็นข้อความ/ตัวเลขสำหรับกล่องในแท็บกำหนดเองและไฟล์ส่งออก */
  function summary() { return m ? m.kpis.map(function (k) { var d = delta(k); return { id: k.id, label: L(k.l), value: kf(k, d.c), unit: unit(k), note: d.s }; }) : []; }

  w.ReportView = { render: render, draw: draw, bake: bake, summary: summary, model: function () { return m; }, hasData: function () { return !!m; },
    kit: { prep: prep, model: model, lines: lines, m: function () { return m; }, memo: function () { return memo; }, rv: function () { return rv; }, L: L, esc: esc, ic: ic, loc: loc, num: num, day: day, iso: iso, none: none, uniq: uniq, gap: gap, perList: perList, rng: rng, rowsAll: rowsAll, spanText: spanText, yearT: yearT, perT: perT, yp: yp, bLabel: bLabel, kpi: kpi, kf: kf, unit: unit, delta: delta, dimVals: dimVals, pillDue: pillDue, SEC: SEC, CARD: CARD, TERM: TERM, big: big, tag: tag, scr: scr, li: li, still: still, key: key, kvl: kvl, strip: strip, plain: plain, tip: tip, offDay: offDay, detail: detail, y1: y1, hols: { fix: FIX, lunar: LUNAR }, changed: changed, app: function () { return app; }, setDim: setDim, sub2: sub2, row: row, per1: per1, grid: grid, syncBar: syncBar } };
})(window);
