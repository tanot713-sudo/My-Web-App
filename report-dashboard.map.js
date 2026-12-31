/* report-dashboard.map.js — หมวด "พื้นที่" ของแดชบอร์ดซ่อมบำรุง (window.ReportMap) โหลดเมื่อเปิดหมวดนี้เท่านั้น
   เจาะลงทีละชั้นตามคอลัมน์ที่ไฟล์มีจริง: ภาค → จังหวัด → จุด → อาคาร → ชั้น → ห้อง → อุปกรณ์ (ระดับที่ไม่มีคอลัมน์ข้ามไป)
   จุดบนแผนที่ขึ้นเฉพาะที่มีพิกัด/จังหวัด · ห้องในอาคารวางเรียงกันเอง ไฟล์ไม่ได้บอกผังจริง */
(function (w) {
  'use strict';
  var KEYS = ['region', 'province', 'site', 'building', 'floor', 'room'], el = null, c = null, U = [], P = null, lastPins = null;
  var L, esc, num;
  function norm(s) { return String(s || '').toLowerCase().replace(/จังหวัด|จ\.|province|ภาค|region|\s|\./g, ''); }
  function prov(s) {
    if (!P) { P = {}; (w.THAI_PROVINCES || []).forEach(function (p) { P[norm(p[0])] = P[norm(p[1])] = p; }); ['กรุงเทพ', 'กรุงเทพฯ', 'กทม', 'bkk', 'bangkokmetropolis'].forEach(function (k) { P[k] = P[norm('กรุงเทพมหานคร')]; }); P['อยุธยา'] = P['ayutthaya'] = P[norm('พระนครศรีอยุธยา')]; P['โคราช'] = P[norm('นครราชสีมา')]; }
    return P[norm(s)] || null;
  }
  function xy(lat, lng) { return [(lng - 97.2) * 97.4, (20.6 - lat) * 100]; }
  function uniq(a) { var s = {}; return a.filter(function (v) { return v && !s['$' + v] && (s['$' + v] = 1); }); }
  function avg(a) { return [a.reduce(function (s, p) { return s + p[0]; }, 0) / a.length, a.reduce(function (s, p) { return s + p[1]; }, 0) / a.length]; }

  /* แถวงาน → อุปกรณ์ (เลขเครื่อง หรือประเภท+ห้องเมื่อไม่มีเลข) */
  function units(rows) {
    var g = {};
    rows.forEach(function (x) {
      var p = prov(x.province), o = { province: x.province || '', site: x.site || '', building: x.building || '', floor: String(x.floor || '').replace(/^\s*(ชั้นที่|ชั้น|floor)\s*/i, ''), room: x.room || '' };
      o.region = x.region || (p ? L(p[2], p[3]) : ''); if (!KEYS.some(function (k) { return o[k]; }) && x.lat == null) return;
      var n = x.dim.eqtype || x.t, k = [x.eqno || n].concat(KEYS.map(function (q) { return o[q]; })).join('|'), u = g[k];
      if (!u) { u = g[k] = o; o.n = n; o.no = x.eqno && x.eqno !== n ? x.eqno : ''; o.jobs = []; o.pv = p; o.id = Object.keys(g).length - 1; }
      if (x.lat != null && x.lng != null) u.ll = [x.lat, x.lng]; u.jobs.push(x);
    });
    return Object.keys(g).map(function (k) {
      var u = g[k], o = u.jobs.filter(function (x) { return x.open === true; }), cm = o.filter(function (x) { return !x.pm; }), now = c.m.now;
      u.st = c.m.tpl === 'project' ? (o.some(function (x) { return w.ReportModel.overdue(x, now); }) ? ['err', L('เลยกำหนด', 'Overdue')] : o.some(function (x) { return x.hold; }) ? ['warn', L('ติดอยู่', 'Blocked')] : o.length ? ['', L('ทำอยู่', 'Active')] : ['ok', L('เสร็จแล้ว', 'Done')]) : cm.length ? ['err', cm[0].wait ? L('รออะไหล่', 'Waiting for parts') : cm[0].out ? L('ส่งซ่อม', 'Sent out') : L('รอซ่อม', 'Needs repair')] : o.some(function (x) { return w.ReportModel.overdue(x, now); }) ? ['warn', L('PM เลยกำหนด', 'PM overdue')] : o.length ? ['', L('รอตรวจ', 'PM due')] : ['ok', L('ปกติ', 'OK')];
      return u;
    });
  }
  function prj() { return c.m.tpl === 'project'; }
  function bad(a) { return a.filter(function (u) { return u.st[0] === 'err'; }).length; }
  function badP(a) { var n = bad(a), p = a.filter(function (u) { return u.st[0] === 'warn'; }).length; return n ? '<span class="pill err">' + (prj() ? L('เลยกำหนด ' + n, n + ' overdue') : L('รอซ่อม ' + n, n + ' to repair')) + '</span>' : p ? '<span class="pill warn">' + (prj() ? L('ติดอยู่ ' + p, p + ' blocked') : L('PM เลยกำหนด ' + p, p + ' PM overdue')) + '</span>' : '<span class="pill ok">' + L('ปกติ', 'OK') + '</span>'; }
  function has(k) { return U.some(function (u) { return u[k]; }); }
  function sel(f, upto) { return U.filter(function (u) { return KEYS.every(function (k, i) { return i >= upto || !f[k] || u[k] === f[k]; }); }); }
  function nameOf(k, v) { return k === 'floor' ? L('ชั้น ', 'Floor ') + v : v; }
  function floorNo(f) { var b = /^b\.?\s*(\d*)/i.exec(f), n = /\d+/.exec(f); return b ? -(+b[1] || 1) : n ? +n[0] : /^g|ล่าง|ใต้ถุน/i.test(f) ? 0 : 999; }
  function floors(a) { return uniq(a.map(function (u) { return u.floor; })).sort(function (x, y) { return floorNo(x) - floorNo(y) || (x < y ? -1 : 1); }); }

  /* ระดับถัดไปจากเส้นทางที่เลือก: ข้ามระดับที่ไม่มีคอลัมน์ */
  function state() {
    var f = c.rv.pl = c.rv.pl || {}, i, lv = 0; KEYS.forEach(function (k, j) { if (f[k]) lv = j + 1; });
    if (lv && !sel(f, 6).length) { f = c.rv.pl = {}; lv = 0; }
    for (i = lv; i < 6; i++) if (sel(f, 6).some(function (u) { return u[KEYS[i]]; })) return { f: f, next: KEYS[i], lv: lv, u: sel(f, 6) };
    return { f: f, next: null, lv: lv, u: sel(f, 6) };
  }
  function geo(a) { a = a.filter(function (u) { return u.ll; }); return a.length ? xy.apply(null, avg(a.map(function (u) { return u.ll; }))) : null; }
  function pinAt(k, a) {
    if (k === 'site') return geo(a); var p = uniq(a.map(function (u) { return u.pv && u.pv[0]; })).map(prov);
    if (!p.length && k === 'region') p = (w.THAI_PROVINCES || []).filter(function (q) { return norm(q[2]) === norm(a[0].region) || norm(q[3]) === norm(a[0].region); });
    return p.length ? avg(p.map(function (q) { return xy(q[4], q[5]); })) : geo(a);
  }
  function box(s, pins) {
    var a = pins.filter(function (p) { return p.at; }).map(function (p) { return p.at; }), m = s.lv <= 1 && s.next === 'province' ? 70 : 22; if (!s.f.region && !s.f.province && !s.f.site) return [0, 0, 840, 1510];
    if (!a.length) { a = [pinAt(s.f.site && geo(s.u) ? 'site' : 'province', s.u)].filter(Boolean); m = 45; } if (!a.length) return [0, 0, 840, 1510];
    var X = a.map(function (p) { return p[0]; }), Y = a.map(function (p) { return p[1]; }), x = Math.min.apply(null, X) - m, y = Math.min.apply(null, Y) - m; return [x, y, Math.max.apply(null, X) + m - x, Math.max.apply(null, Y) + m - y];
  }

  function render(host, ctx) {
    el = host; c = ctx; L = c.L; esc = c.esc; num = c.num;
    if (!w.THAI_PROVINCES) { host.innerHTML = '<div class="card rv-none"><span class="spinner"></span></div>'; var s0 = document.createElement('script'); s0.src = 'thai-provinces.js'; s0.onload = function () { if (el && el.isConnected) render(el, c); }; s0.onerror = function () { w.THAI_PROVINCES = []; if (el && el.isConnected) render(el, c); }; document.head.appendChild(s0); return; }
    U = units(c.rows);
    var s = state(), f = s.f, crumbs = [[L('ทุกพื้นที่', 'All places'), 0]]; KEYS.forEach(function (k, i) { if (f[k]) crumbs.push([nameOf(k, f[k]), i + 1]); });
    var up = crumbs.length > 1 ? crumbs[crumbs.length - 2][1] : null, zo = up == null ? '' : '<button type="button" class="btn icon" data-up="' + up + '" aria-label="' + L('ถอยออกหนึ่งระดับ', 'Zoom out') + '" title="' + L('ถอยออกหนึ่งระดับ', 'Zoom out') + '">' + c.ic('minus') + '</button>';
    /* อาคาร: เมื่อเลือกอาคารแล้ว หรือไฟล์ไม่มีอาคารแต่มีชั้น/ห้อง และเลือกจุดแล้ว (หรือไม่มีจุดให้เลือก) */
    var inB = (f.building || !s.next || s.next === 'floor' || s.next === 'room') && s.u.some(function (u) { return u.floor || u.room; }), kids = [];
    if (s.next) uniq(s.u.map(function (u) { return u[s.next]; })).forEach(function (v) { var a = s.u.filter(function (u) { return u[s.next] === v; }); kids.push({ k: s.next, v: v, u: a, at: inB || s.next === 'building' ? null : pinAt(s.next, a), pv: uniq(a.map(function (u) { return u.pv && u.pv[0]; })) }); });
    if (s.next === 'floor') kids.sort(function (a, b) { return floorNo(b.v) - floorNo(a.v); }); else kids.sort(function (a, b) { return bad(b.u) - bad(a.u) || b.u.length - a.u.length; });
    var sub = { region: 'province', province: 'site', site: 'building', building: 'floor', floor: 'room' }, un = { province: ['จังหวัด', 'provinces'], site: ['จุด', 'sites'], building: ['อาคาร', 'buildings'], floor: ['ชั้น', 'floors'], room: ['ห้อง', 'rooms'], region: ['ภาค', 'regions'] };
    var cnt = function (n, k) { return num(n) + ' ' + L(un[k][0], un[k][1]); }, eqs = function (n) { return num(n) + (prj() ? L(' งาน', ' tasks') : L(' อุปกรณ์', ' units')); };
    var list = kids.map(function (q) { var k2 = sub[q.k], n = k2 ? uniq(q.u.map(function (u) { return u[k2]; })).length : 0; return '<button type="button" class="rv-li list-row" data-go="' + q.k + '" data-val="' + esc(q.v) + '"><span class="grow"><b>' + esc(nameOf(q.k, q.v)) + '</b><small>' + (n > 1 ? cnt(n, k2) + ' · ' : '') + eqs(q.u.length) + '</small></span>' + badP(q.u) + '</button>'; });
    var showU = !s.next || s.next === 'room', loose = s.next && !showU ? s.u.filter(function (u) { return !u[s.next]; }) : [];
    var ulist = (showU ? s.u : loose).slice().sort(function (a, b) { return 'err,warn,,ok'.split(',').indexOf(a.st[0]) - 'err,warn,,ok'.split(',').indexOf(b.st[0]); }).map(function (u) { return '<button type="button" class="rv-li list-row" data-u="' + u.id + '"><span class="grow"><b>' + esc(u.n + (u.no ? ' ' + u.no : '')) + '</b><small>' + (esc([u.floor && !f.floor ? nameOf('floor', u.floor) : '', !f.room ? u.room : ''].filter(Boolean).join(' · ')) || L(num(u.jobs.length) + ' งาน', num(u.jobs.length) + ' jobs')) + '</small></span><span class="pill ' + u.st[0] + '">' + u.st[1] + '</span></button>'; });
    var ll = f.site && s.u.filter(function (u) { return u.ll; })[0], dest = ll ? ll.ll.join(',') : f.site && f.province ? f.site + ' ' + f.province : '', gm = dest ? '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) + '">' + c.ic('map-pin') + L('นำทาง', 'Directions') + '</a>' : '';
    var onMap = (has('province') || has('region') || U.some(function (u) { return u.ll; })) && w.THAI_PROVINCES.length, lit = {}; s.u.forEach(function (u) { if (u.pv) lit[u.pv[0]] = 1; });
    var left = inB ? '<div class="rv-b3" role="group" aria-label="' + L('อาคาร 3 มิติ', '3D building') + '"><div class="rv-bc">' + zo + '<button type="button" class="btn icon" data-b="turn" aria-label="' + L('หมุน', 'Rotate') + '" title="' + L('หมุน', 'Rotate') + '">' + c.ic('rotate-cw') + '</button><button type="button" class="btn icon" data-b="flat" aria-pressed="' + !!B.flat + '" aria-label="' + L('ดูเป็นผัง', 'Floor plan') + '" title="' + L('ดูเป็นผัง', 'Floor plan') + '">' + c.ic('layout-grid') + '</button>' + (f.floor ? '' : '<button type="button" class="btn icon" data-b="sep" aria-pressed="' + !B.shut + '" aria-label="' + L('แยกชั้น', 'Separate floors') + '" title="' + L('แยกชั้น', 'Separate floors') + '">' + c.ic('layers') + '</button>') + '</div>' + ftabs(f, s) + '<svg class="rv-is" aria-hidden="true"></svg></div>'
      : onMap ? '<div class="rv-zm" role="group" aria-label="' + L('แผนที่', 'Map') + '"><svg preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + w.THAI_PROVINCES.map(function (p) { return '<path class="' + (lit[p[0]] ? 'on' : '') + '" d="' + p[6] + '"/>'; }).join('') + '</svg>' + kids.filter(function (q) { return q.at; }).map(function (q) { var n = q.k === 'site' ? 0 : uniq(q.u.map(function (u) { return u.site; })).length || q.u.length, b = bad(q.u); return '<button type="button" class="rv-zp tile' + (n ? '' : ' dot') + (b ? ' er' : '') + '" data-go="' + q.k + '" data-val="' + esc(q.v) + '" aria-label="' + esc(q.v) + ' ' + eqs(q.u.length) + (b ? (prj() ? L(' เลยกำหนด ', ' overdue ') : L(' รอซ่อม ', ' to repair ')) + b : '') + '"><i>' + (n || '') + '</i>' + (n && b ? '<em>' + b + '</em>' : '') + '<small>' + esc(q.v) + '</small></button>'; }).join('') + (f.site && ll ? '<span class="rv-zp dot" data-here><i></i></span>' : '') + (zo ? '<div class="rv-bc">' + zo + '</div>' : '') + '</div>' : '';
    var keep = host.querySelector('.rv-zm svg'); lastPins = null;
    var head = showU || !kids.length ? eqs(s.u.length) : cnt(kids.length, s.next) + ' · ' + eqs(s.u.length);
    var act = document.activeElement, back = act && host.contains(act);
    host.innerHTML = '<section class="card rv-c" data-c="place"><nav class="rv-crumb" aria-label="' + L('ระดับที่ดูอยู่', 'Current place') + '">' + crumbs.map(function (q, i) { return i === crumbs.length - 1 ? '<b aria-current="true">' + esc(q[0]) + '</b>' : '<button type="button" class="tab" data-up="' + q[1] + '">' + esc(q[0]) + '</button>' + c.ic('chevron-right'); }).join('') + '</nav><div class="rv-zw' + (left ? '' : ' one') + '">' + left + '<div class="rv-zl"><p>' + head + '</p>' + c.scr(showU ? ulist : list.concat(ulist)) + gm + '</div></div></section>';
    if (!keep) ZV = null;
    if (!host.__w) { host.__w = 1; host.addEventListener('click', click); drag(host); }
    if (back) { var t = host.querySelector('.rv-crumb [aria-current]'); t.tabIndex = -1; t.focus({ preventScroll: true }); }
    S = s; if (inB) { startB(); } else { B.key = ''; if (onMap) { lastPins = kids.filter(function (q) { return q.at; }); if (f.site && ll) lastPins.push({ at: geo(s.u) }); Z = box(s, kids); drawZ(); } }
  }
  function ftabs(f, s) {
    if (!f.floor) return ''; var base = {}, a; KEYS.slice(0, 4).forEach(function (k) { base[k] = f[k]; }); a = sel(base, 4); var fl = floors(a); if (fl.length < 2) return '';
    return '<div class="rv-fts" role="group" aria-label="' + L('เลือกชั้น', 'Choose floor') + '">' + fl.map(function (k) { return '<button type="button" class="tab" data-fl="' + esc(k) + '" aria-pressed="' + (f.floor === k) + '" aria-label="' + esc(nameOf('floor', k)) + '">' + esc(fl.length > 4 ? k : nameOf('floor', k)) + (bad(a.filter(function (u) { return u.floor === k; })) ? '<em></em>' : '') + '</button>'; }).join('') + '</div>';
  }
  function go() { c.persist(); render(el, c); }
  function click(e) {
    var t = e.target.closest('[data-go],[data-up],[data-u],[data-fl],[data-b],[data-room]'), f = c.rv.pl, v; if (!t) return;
    if ((v = t.getAttribute('data-u')) != null) return unit(+v);
    if ((v = t.getAttribute('data-b'))) { if (v === 'turn') { B.ty += Math.PI / 2; startB(); } else { if (v === 'flat') B.flat = !B.flat; else B.shut = !B.shut; t.setAttribute('aria-pressed', String(v === 'flat' ? B.flat : !B.shut)); startB(); } return; }
    if ((v = t.getAttribute('data-up')) != null) KEYS.forEach(function (k, i) { if (i >= +v) delete f[k]; });
    else if ((v = t.getAttribute('data-fl')) != null) { f.floor = v; delete f.room; }
    else if ((v = t.getAttribute('data-room')) != null) { if (f.room === v) delete f.room; else f.room = v; }
    else f[t.getAttribute('data-go')] = t.getAttribute('data-val');
    /* ระดับถัดไปที่มีตัวเลือกเดียวไม่ต้องให้กดซ้ำ (ยกเว้นห้อง) */
    if (t.hasAttribute('data-go')) for (var i = 0, s = state(); i < 5 && s.next && s.next !== 'room'; i++, s = state()) { var o = uniq(s.u.map(function (u) { return u[s.next]; })); if (o.length !== 1 || s.u.some(function (u) { return !u[s.next]; })) break; f[s.next] = o[0]; }
    go();
  }
  function unit(id) {
    var u = U.filter(function (x) { return x.id === id; })[0]; if (!u) return; if (u.jobs.length === 1) return c.detail(u.jobs[0]);
    var j = u.jobs.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); }), M = w.ReportModel, cost = M.sum(j, function (x) { return x.cost; }), n = j.filter(function (x) { return x.pm === false && x.open === false; }).length, pm = j.filter(function (x) { return x.pm === true && x.open === false; }).length;
    var ui = w.TanotReportUtils.modal(u.n + (u.no ? ' ' + u.no : ''), '<div data-i18n-skip><span class="pill ' + u.st[0] + '">' + u.st[1] + '</span><dl class="rv-kv">' + [[L('ที่อยู่', 'Location'), esc([u.site || u.province, u.building, u.floor && nameOf('floor', u.floor), u.room].filter(Boolean).join(' · '))], n && [L('ซ่อมแล้ว', 'Repaired'), num(n) + L(' ครั้ง', ' times')], pm && [L('ตรวจตามแผนแล้ว', 'Planned checks done'), num(pm) + L(' ครั้ง', ' times')], cost > 0 && [L('ค่าใช้จ่ายรวม', 'Total cost'), num(cost) + L(' บาท', ' THB')]].filter(Boolean).map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('') + '</dl><div id="rvJobs">' + c.scr(j.map(function (x) { return c.li(x, c.pillDue(x), c.sub2(x)); })) + '</div></div>');
    ui.el.addEventListener('click', function (e) { var b = e.target.closest('[data-row]'); if (!b) return; ui.close(); c.detail(j.filter(function (x) { return x.i === +b.getAttribute('data-row'); })[0]); });
  }

  /* ── แผนที่: ซูมด้วย viewBox + ย้ายหมุด ── */
  var Z = null, ZV = null, zr = 0, S = null;
  function still() { return w.matchMedia('(prefers-reduced-motion:reduce)').matches; }
  function drawZ() {
    var m = el && el.querySelector('.rv-zm'); cancelAnimationFrame(zr); if (!m || !Z || !m.clientWidth) return;
    var W = m.clientWidth, H = m.clientHeight, sv = m.querySelector('svg'), pn = [].slice.call(m.querySelectorAll('.rv-zp')), k = Math.max(Z[2] / W, Z[3] / H), to = [Z[0] + Z[2] / 2 - k * W / 2, Z[1] + Z[3] / 2 - k * H / 2, k * W, k * H], from = ZV || to, t0 = performance.now(), D = ZV && !still() && ZV.some(function (v, i) { return Math.abs(v - to[i]) > 1e-6; }) ? 480 : 0;
    function put(v) { ZV = v; sv.setAttribute('viewBox', v.join(' ')); pn.forEach(function (b, i) { var p = lastPins[i].at; b.style.left = (p[0] - v[0]) / v[2] * W + 'px'; b.style.top = (p[1] - v[1]) / v[3] * H + 'px'; }); }
    var at = lastPins.map(function (q) { return [(q.at[0] - to[0]) / to[2] * W, (q.at[1] - to[1]) / to[3] * H]; }), hit = function (a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }, bx = at.map(function (a, i) { var r = pn[i].classList.contains('dot') ? 12 : 19; return [a[0] - r, a[1] - r, a[0] + r, a[1] + r]; }); bx.push([W - 60, 0, W, 60]);
    pn.forEach(function (e, i) {
      var s = e.querySelector('small'); if (!s) return; var tw = s.offsetWidth, x = at[i][0], y = at[i][1], r = e.classList.contains('dot') ? 13 : 20, O = { r: [x + r, y - 10, x + r + tw, y + 10], l: [x - r - tw, y - 10, x - r, y + 10], b: [x - tw / 2, y + r, x + tw / 2, y + r + 20], t: [x - tw / 2, y - r - 20, x + tw / 2, y - r] };
      var ok = ['r', 'l', 'b', 't'].filter(function (q) { var o = O[q]; return o[0] > 4 && o[1] > 4 && o[2] < W - 4 && o[3] < H - 4 && !bx.some(function (z, j) { return j !== i && hit(o, z); }); })[0]; e.classList.add(ok || 'x'); if (ok) bx.push(O[ok]);
    });
    (function step(n) { var q = D ? Math.min(1, Math.max(0, (n - t0) / D)) : 1, e = q < .5 ? 2 * q * q : 1 - Math.pow(2 - 2 * q, 2) / 2; put(q === 1 ? to : from.map(function (v, i) { return v + (to[i] - v) * e; })); if (q < 1) zr = requestAnimationFrame(step); })(t0);
  }

  /* ── อาคาร 3 มิติ: กล่อง 12×9 ต่อชั้น · ลากหมุน · กดชั้น/ห้อง/เครื่อง ── */
  var B = { key: '', yaw: -.7, ty: -.7, sep: 1, fo: 0, kf: 0, top: 0, shut: false, flat: false }, br = 0, WH = 2.1;
  /* รูปทรงเครื่อง: กล่อง [x, y, z, กว้าง, ลึก, สูง] เลือกจากชื่อ */
  var SHAPE = [[/ปั๊ม|pump/i, [[-.8, -.4, 0, 1.6, .8, .16], [-.65, -.3, .16, .8, .6, .65], [.2, -.2, .16, .4, .4, .45], [.32, -.08, .61, .16, .16, .7]]], [/แอร์|ปรับอากาศ|air ?con|chiller|ahu|hvac/i, [[-.9, -.4, 0, 1.8, .8, .1], [-.8, -.35, .1, 1.6, .7, 1.1], [-.55, .35, .3, .7, .06, .7]]],
    [/ปั่นไฟ|กำเนิดไฟ|generator|compressor|อัดลม/i, [[-1.1, -.55, 0, 2.2, 1.1, .18], [-1, -.48, .18, 2, .96, .95], [.5, -.12, 1.13, .24, .24, .55]]], [/กล้อง|cctv|camera|sensor|เซนเซอร์/i, [[-.08, -.08, 0, .16, .16, 1.5], [-.18, -.35, 1.5, .36, .8, .36]]], [/ลิฟต์|lift|elevator|ประตู|door/i, [[-.6, -.45, 0, 1.2, .9, 1.9], [-.03, .45, .1, .06, .05, 1.6]]], [/./, [[-.5, -.35, 0, 1, .7, 1.4], [-.3, .35, .8, .6, .06, .35]]]];
  function rooms(a) {
    var n = uniq(a.map(function (u) { return u.room; })).sort(), o = []; if (a.some(function (u) { return !u.room; }) || !n.length) n.push(''); if (n.length === 1) return [[n[0], 0, 0, 12, 9]];
    var top = Math.ceil(n.length / 2), bot = n.length - top; n.forEach(function (v, i) { var t = i < top, q = 12 / (t ? top : bot); o.push([v, (t ? i : i - top) * q, t ? 0 : 5.3, q, 3.7]); }); return o;
  }
  function data() {
    var f = c.rv.pl, base = {}, a; KEYS.slice(0, 4).forEach(function (k) { base[k] = f[k]; }); a = sel(base, 4); if (a.some(function (u) { return u.floor; })) a = a.filter(function (u) { return u.floor; });
    var fl = floors(a); if (!fl.length) fl = ['']; return { a: a, fl: fl, f: f, k: Math.max(0, fl.indexOf(f.floor)), one: fl.length === 1 };
  }
  function startB() {
    cancelAnimationFrame(br); if (!el.querySelector('.rv-is')) return; var q = data(), key = KEYS.slice(0, 4).map(function (k) { return q.f[k] || ''; }).join('|'), foc = q.f.floor || q.one ? 1 : 0;
    if (B.key !== key) { B.key = key; B.yaw = 1.5; B.ty = 2.45; B.sep = 0; B.fo = 0; B.kf = q.k; B.top = 0; }
    if (foc && B.fo < .05) B.kf = q.k;
    var ks = ['yaw', 'sep', 'fo', 'kf', 'top'], a = {}, ty = B.flat ? Math.round(B.ty / Math.PI / 2) * Math.PI * 2 : B.ty, b = { yaw: ty, sep: q.one || B.shut && !foc ? 0 : 1, fo: foc, kf: foc ? q.k : B.kf, top: B.flat ? 1 : 0 }; ks.forEach(function (k) { a[k] = B[k]; });
    var D = still() || ks.every(function (k) { return Math.abs(a[k] - b[k]) < 1e-4; }) ? 0 : 800, t0 = performance.now();
    (function step(n) { var z = D ? Math.min(1, Math.max(0, (n - t0) / D)) : 1, e = 1 - Math.pow(1 - z, 3); ks.forEach(function (k) { B[k] = a[k] + (b[k] - a[k]) * e; }); paint(); if (z < 1) br = requestAnimationFrame(step); })(t0);
  }
  function paint() {
    var sv = el && el.querySelector('.rv-is'); if (!sv || !sv.clientWidth) return; var q = data(), f = q.f, n = q.fl.length, W = sv.clientWidth, H = sv.clientHeight, mix = function (a, b, t) { return a + (b - a) * t; };
    var P0 = mix(.5 + (W < 500 ? .38 : .14) * B.fo, Math.PI / 2, B.top), sp = Math.sin(P0), cp = Math.cos(P0), per = Math.min(7.6, 30 / Math.max(1, n - 1)), S0 = Math.min((W - 120) / 15, (H - 40) / (15 * sp + (per * (n - 1) + WH) * cp)), gap = mix(2.35, per < 2.35 ? 2.35 : per, B.sep), ca = Math.cos(B.yaw), sa = Math.sin(B.yaw), lp = function (a, b) { return mix(a, b, B.fo); };
    var fit = B.top > .5 ? Math.min((W - 24) / 12.4, (H - 130) / 9.4) : Math.min((W - 24) / 14.2, (H - 90) / (15 * sp + WH * cp)), K = lp(S0, fit), mid = lp((gap * (n - 1) + WH) / 2, gap * B.kf + WH / 2), cy = H / 2 + lp(0, 14);
    var R = function (x, y) { return [(x - 6) * ca - (y - 4.5) * sa, (x - 6) * sa + (y - 4.5) * ca]; }, pr = function (x, y, h) { var a = R(x, y); return [W / 2 + lp(24, 0) + a[0] * K, cy + (a[1] * sp - (h - mid) * cp) * K]; }, face = function (x, y) { return x * sa + y * ca > 0; };
    var pg = function (cl, p, at) { return '<polygon class="' + cl + '"' + (at || '') + ' points="' + p.map(function (v) { return pr(v[0], v[1], v[2]).map(function (m) { return m.toFixed(1); }).join(','); }).join(' ') + '"/>'; };
    var bx = function (cl, x, y, h, ww, d, t) { return [[face(0, 1), 'f1', [x, y + d], [x + ww, y + d]], [face(0, -1), 'f1', [x, y], [x + ww, y]], [face(1, 0), 'f2', [x + ww, y], [x + ww, y + d]], [face(-1, 0), 'f2', [x, y], [x, y + d]]].filter(function (z) { return z[0]; }).map(function (z) { var a = z[2], b = z[3]; return pg(cl + z[1], [[a[0], a[1], h], [b[0], b[1], h], [b[0], b[1], h + t], [a[0], a[1], h + t]]); }).join('') + pg(cl + 'f3', [[x, y, h + t], [x + ww, y, h + t], [x + ww, y + d, h + t], [x, y + d, h + t]]); };
    var out = '', tags = [], outer = [[0, -1, [0, 0], [12, 0]], [0, 1, [0, 9], [12, 9]], [-1, 0, [0, 0], [0, 9]], [1, 0, [12, 0], [12, 9]]], order = q.fl.map(function (v, i) { return i; });
    order.forEach(function (i) {
      var o = lp(1, Math.max(0, 1 - Math.abs(i - B.kf) * 1.7)); if (o < .02 || B.top > .9 && B.fo < .5 && i < n - 1 && B.shut) return;
      var fl = q.fl[i], h0 = gap * i, F = q.a.filter(function (u) { return (u.floor || '') === fl; }), on = f.floor === fl || q.one, G = rooms(F), wall = function (cl, a, b, t) { return pg(cl, [[a[0], a[1], h0], [b[0], b[1], h0], [b[0], b[1], h0 + t], [a[0], a[1], h0 + t]]); };
      var g = bx('sb ', 0, 0, h0 - .3, 12, 9, .3), items = [];
      G.forEach(function (r) {
        var V = F.filter(function (u) { return u.room === r[0]; }), x = r[1], y = r[2], ww = r[3], d = r[4]; g += pg('ro has' + (bad(V) ? ' er' : '') + (f.room && f.room === r[0] ? ' on' : '') + (on && r[0] ? ' rr' : ''), [[x + .1, y + .1, h0], [x + ww - .1, y + .1, h0], [x + ww - .1, y + d - .1, h0], [x + .1, y + d - .1, h0]], on && r[0] ? ' data-room="' + esc(r[0]) + '"' : '');
        if (G.length > 1) [[[x, y], [x + ww, y]], [[x, y + d], [x + ww, y + d]], [[x, y], [x, y + d]], [[x + ww, y], [x + ww, y + d]]].forEach(function (z) { if (z[0][0] === z[1][0] ? z[0][0] > .01 && z[0][0] < 11.99 : z[0][1] > .01 && z[0][1] < 8.99) items.push([R((z[0][0] + z[1][0]) / 2, (z[0][1] + z[1][1]) / 2)[1] - .4, wall('iw', z[0], z[1], .55)]); });
        var per2 = Math.max(1, Math.ceil(Math.sqrt(V.length * ww / d))), rw = Math.ceil(V.length / per2), sc = Math.min(1, ww / per2 / 2.1, d / rw / 1.7);
        V.forEach(function (u, j) {
          var cx = x + ww * ((j % per2) + .5) / Math.min(per2, V.length), yy = y + d * (Math.floor(j / per2) + .5) / rw, s = u.st[0], e = pr(cx, yy, h0), dim = f.room && f.room !== u.room, shp = SHAPE.filter(function (z) { return z[0].test(u.n); })[0][1];
          items.push([R(cx, yy)[1], '<g class="dv ' + s + (dim ? ' dim' : '') + '"' + (on ? ' data-u="' + u.id + '"' : '') + '><ellipse class="ring" cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" rx="' + (K * 1.35 * sc).toFixed(1) + '" ry="' + (K * 1.35 * sc * sp).toFixed(1) + '"/>' + shp.map(function (z) { return bx('', cx + z[0] * sc, yy + z[1] * sc, h0 + z[2] * sc, z[3] * sc, z[4] * sc, z[5] * sc); }).join('') + '</g>']);
          if (s === 'err' || B.fo > .6 && on && F.length <= 14) { var t = pr(cx, yy, h0 + 1.9 * sc); tags.push([t[0], t[1], (u.no && F.length > 3 ? u.no : u.n).slice(0, 16), s, u.id, dim, o]); }
        });
      });
      g += outer.filter(function (z) { return !face(z[0], z[1]); }).map(function (z) { return wall('gw', z[2], z[3], WH); }).join('') + items.sort(function (a, b) { return a[0] - b[0]; }).map(function (z) { return z[1]; }).join('') + outer.filter(function (z) { return face(z[0], z[1]); }).map(function (z) { return wall('gf', z[2], z[3], .35); }).join('');
      if (B.fo > .6 && on && G.length > 1) G.forEach(function (r) { var z = pr(r[1] + r[3] / 2, r[2] < 1 ? r[2] + .7 : r[2] + r[4] - .5, h0); g += '<text class="rn" x="' + z[0].toFixed(1) + '" y="' + z[1].toFixed(1) + '" text-anchor="middle">' + esc((r[0] || L('ไม่ระบุห้อง', 'No room')).slice(0, Math.max(4, Math.floor(r[3] * K / 8)))) + '</text>'; });
      if (n > 1 && B.fo < .5) { var cn = [[0, 0], [12, 0], [12, 9], [0, 9]].map(function (z) { return pr(z[0], z[1], h0); }).sort(function (a, b) { return a[0] - b[0]; })[0]; g += '<text x="' + (cn[0] - 10).toFixed(1) + '" y="' + (cn[1] + 4).toFixed(1) + '" text-anchor="end">' + esc(nameOf('floor', fl)) + '</text>'; }
      out += '<g class="' + (on ? 'ls' : 'ly') + '"' + (on ? '' : ' data-go="floor" data-val="' + esc(fl) + '"') + ' opacity="' + o.toFixed(2) + '">' + g + '</g>';
    });
    var used = [];
    out += tags.sort(function (a, b) { return b[1] - a[1]; }).map(function (t) { var tw = t[2].length * 7.4 + 22, x = Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, t[0])), v = t[1] - 22; while (used.some(function (z) { return Math.abs(z[0] - x) < (z[2] + tw) / 2 + 4 && Math.abs(z[1] - v) < 28; })) v -= 28; v = Math.max(14, v); used.push([x, v, tw]); return '<g class="tg ' + t[3] + (t[5] ? ' dim' : '') + '" opacity="' + t[6].toFixed(2) + '"' + (B.fo > .6 ? ' data-u="' + t[4] + '"' : '') + '><line x1="' + x + '" x2="' + x + '" y1="' + (v + 12) + '" y2="' + (t[1] + 4) + '"/><rect x="' + (x - tw / 2) + '" y="' + (v - 13) + '" width="' + tw + '" height="26" rx="13"/><text x="' + x + '" y="' + (v + 5) + '" text-anchor="middle">' + esc(t[2]) + '</text></g>'; }).join('');
    sv.setAttribute('viewBox', '0 0 ' + W + ' ' + H); sv.innerHTML = out;
  }
  function drag(host) {
    var d0 = null, moved = false;
    host.addEventListener('pointerdown', function (e) { moved = false; if (e.target.closest('.rv-is')) d0 = [e.clientX, B.yaw, e.pointerId]; });
    document.addEventListener('pointermove', function (e) { if (!d0 || e.pointerId !== d0[2]) return; var d = e.clientX - d0[0]; if (!moved && Math.abs(d) < 6) return; if (!moved) { moved = true; cancelAnimationFrame(br); } B.yaw = B.ty = d0[1] - d * .009; paint(); });
    ['pointerup', 'pointercancel'].forEach(function (k) { document.addEventListener(k, function () { d0 = null; }); });
    host.addEventListener('click', function (e) { if (moved && e.target.closest('.rv-b3')) { e.stopImmediatePropagation(); e.preventDefault(); } moved = false; }, true);
  }
  w.ReportMap = { render: render, redraw: function () { if (el && el.isConnected) { drawZ(); paint(); } } };
})(window);
