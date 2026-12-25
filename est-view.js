/* Tanot — แดชบอร์ดประเมินราคา (window.EstView) · ใช้ใน run.html เมื่อเครื่องมือใน tools.json มี "dashboard": true
   ข้อมูล = JSON ของ tool/est-cost/summary.py · ยอดเงินทุกตัวมาจาก est-calc.js · หน้าตาใช้ report-dashboard.view.css + est-view.css
   เก็บใน IndexedDB tanot-est (data-registry.js): jobs = ผลสรุป ซิงก์ทุกเครื่อง · files = ไฟล์ต้นฉบับ เครื่องนี้เท่านั้น
   ที่อยู่ของงานที่เปิด = #job=<id> (รีเฟรช/ปุ่มย้อนกลับทำงาน) · กฎ: docs/rules/estimate.md */
(function () {
  'use strict';
  window.TANOT_NO_RELOAD_BAR = true; // รายการงานวาดใหม่เองเมื่อข้อมูลมาจากเครื่องอื่น

  var T = OME_I18N.scope('est', {
    th: {
      status: 'สถานะงาน', s_draft: 'ร่าง', s_sent: 'ยื่นแล้ว', s_won: 'ได้งาน', s_lost: 'ไม่ได้งาน', wins: 'ได้งาน {p} จาก {n} งานที่รู้ผล', min: 'กำไรขั้นต่ำ', low: 'ต่ำกว่าขั้นต่ำ {p}',
      jobs: 'งานประเมินของฉัน', back: 'กลับไปงานประเมินของฉัน', tryIt: 'ลองปรับราคา', excel: 'สร้าง Excel', del: 'ลบ {n}',
      secs: 'หมวด', over: 'ภาพรวม', cost: 'ต้นทุน', pm: 'แผน PM', area: 'พื้นที่', team: 'ทีมงาน',
      sites: 'ที่ตั้งงานและเส้นทาง', map: 'แผนที่', go: 'การเดินทาง', loops: 'วงเดินทาง', siteH: 'ชั่วโมง PM แต่ละแห่ง', hrs: '{v} ชม.', off: 'ไม่อยู่ในเส้นทาง', order: 'ลำดับและระยะทาง', byLoop: 'จำนวนรอบแต่ละเดือน', loopAria: 'จำนวนรอบแต่ละวงรายเดือน เลื่อนได้',
      out: 'ออกพื้นที่', dist: 'ระยะทาง', kmU: 'กม./ปี', road: 'เวลาบนถนน', budget: 'งบเดินทาง', budgetN: 'งบเดินทาง {n} เดือน', perTrip: '{k} กม. · {h} ชม. ต่อรอบ',
      loop: 'วงเดินทาง', nth: 'จุดที่ {a} จาก {b}', prev: 'จากจุดก่อนหน้า', close: 'ปิด',
      profit: 'กำไรขั้นต้น', loss: 'ขาดทุน', profitS: 'กำไร', ofPrice: '{p} ของราคา', noPct: 'ไม่มีราคาในไฟล์',
      costN: 'ต้นทุน {n} เดือน', mil: 'ล้านบาท', baht: 'บาท', milS: '{v} ล้าน', bahtS: '{v} บาท',
      hours: 'งาน PM', hoursU: 'ชม./ปี', places: 'ที่ตั้งงาน', placesU: 'แห่ง', offRoute: '{n} แห่งไม่อยู่ในเส้นทาง', 
      trips: 'เดินทาง', tripsU: 'รอบ/ปี', km: '{v} กม.',
      where: 'ราคาไปอยู่ที่ไหน', exVat: 'ราคาก่อน VAT', month12: 'ชั่วโมง PM ทั้งปี', day: 'กลางวัน {v} ชม.', night: 'กลางคืน {v} ชม.',
      teamN: 'ทีมงาน {n} คน', salary: '{v} บาท/เดือน', check: 'ต้องดูก่อนยื่น', more: 'อีก {n}',
      lines: 'รายการต้นทุน', bySystem: 'ชั่วโมงแต่ละระบบ', total: 'รวม', heatAria: 'ชั่วโมงแต่ละระบบรายเดือน เลื่อนได้', 
      labor: 'ค่าแรง', outsource: 'จัดจ้าง', materials: 'วัสดุและอุปกรณ์', running: 'ค่าดำเนินโครงการ',
      management_group: 'ฝ่ายบริหารและสนับสนุน', project_leader: 'หัวหน้าโครงการ', supervisor: 'หัวหน้างาน', engineer: 'วิศวกร', technician: 'ช่างเทคนิค', admin: 'ธุรการ',
      tools: 'เครื่องมือช่าง', spares: 'อะไหล่และวัสดุสิ้นเปลือง', telephone: 'โทรศัพท์', report: 'รายงานประจำเดือน', travel: 'เดินทาง', meeting: 'ประชุมและตรวจรับ',
      reserveSpare: 'สำรองซื้ออะไหล่', reserveOutsource: 'สำรองจัดจ้าง', reserveRepair: 'สำรองซ่อมอุปกรณ์หมุนเวียน',
      people: '{c} คน × {r} × {m} เดือน', lump: '{r} × {m} เดือน', items: '{n} รายการ', 
      w_noPrice: 'ไฟล์ไม่มีราคาโครงการ', w_headcount: 'เกิน 1 คน แต่ Excel คิดค่าแรงคนเดียว', w_zeroQty: 'จำนวนอุปกรณ์เป็น 0',
      w_orphan: 'มีในแผน PM แต่ไม่มีในรายการอุปกรณ์', w_noActivitySheet: 'ไม่มีรายละเอียดกิจกรรม PM', w_noActivity: 'รหัสที่ไม่มีข้อความกิจกรรม PM',
      w_noTools: 'ไม่มีรายการเครื่องมือช่าง', w_noSpares: 'ไม่มีรายการอะไหล่', w_noOutsource: 'ไม่มีรายการจัดจ้าง', w_farCircuit: 'วงที่เดินทางนานเกือบทั้งกะ จำนวนรอบสูงเกินจริง',
      fix: 'ต้องแก้ในไฟล์ก่อน', e_sheet: 'ไม่มีชีต', e_empty: 'ชีต EQUIPMENT ไม่มีรายการ', e_missing: 'ชีต PROJECT ยังไม่ได้กรอก',
      e_noPlan: 'รหัสที่ไม่มีในชีต PM_PLAN', e_coords: 'สถานีในชีต ROUTE ไม่มีพิกัด', e_read: 'อ่านไฟล์ไม่ได้',
      now: 'ตอนนี้', next: 'ราคาใหม่', withVat: 'ราคารวม VAT', margin: 'กำไร %', target: 'กำไร {p}', even: 'เท่าทุน', same: 'ราคาเดิม',
      saveFail: 'บันทึกงานไม่ได้ เครื่องนี้ไม่มีที่ว่างหรือปิดการเก็บข้อมูล', noFile: 'เครื่องนี้ไม่มีไฟล์ {f} เลือกไฟล์นี้อีกครั้งเพื่อสร้าง Excel', pickFile: 'เลือกไฟล์'
    },
    en: {
      status: 'Status', s_draft: 'Draft', s_sent: 'Submitted', s_won: 'Won', s_lost: 'Lost', wins: 'Won {p} of {n} decided', min: 'Minimum profit', low: 'Below the {p} minimum',
      jobs: 'My estimates', back: 'Back to my estimates', tryIt: 'Try a price', excel: 'Create Excel', del: 'Delete {n}',
      secs: 'Sections', over: 'Overview', cost: 'Cost', pm: 'PM plan', area: 'Sites', team: 'Team',
      sites: 'Work sites and routes', map: 'Map', go: 'Travel', loops: 'Travel loops', siteH: 'PM hours by site', hrs: '{v} h', off: 'Not on a route', order: 'Order and distance', byLoop: 'Trips each month', loopAria: 'Trips by loop and month, scrollable',
      out: 'Site trips', dist: 'Distance', kmU: 'km/year', road: 'Time on the road', budget: 'Travel budget', budgetN: 'Travel budget, {n} months', perTrip: '{k} km · {h} h per trip',
      loop: 'Travel loop', nth: 'Stop {a} of {b}', prev: 'From previous stop', close: 'Close',
      profit: 'Gross profit', loss: 'Loss', profitS: 'Profit', ofPrice: '{p} of price', noPct: 'No price in the file',
      costN: 'Cost, {n} months', mil: 'M THB', baht: 'THB', milS: '{v}M', bahtS: '{v} THB',
      hours: 'PM work', hoursU: 'h/year', places: 'Work sites', placesU: 'sites', offRoute: '{n} not on a route', 
      trips: 'Travel', tripsU: 'trips/year', km: '{v} km',
      where: 'Where the price goes', exVat: 'Price before VAT', month12: 'PM hours over the year', day: 'Day {v} h', night: 'Night {v} h',
      teamN: 'Team of {n}', salary: '{v} THB/month', check: 'Review before submitting', more: '{n} more',
      lines: 'Cost items', bySystem: 'Hours by system', total: 'Total', heatAria: 'Hours by system and month, scrollable', 
      labor: 'Labour', outsource: 'Outsourcing', materials: 'Tools and materials', running: 'Project running costs',
      management_group: 'Management and support', project_leader: 'Project leader', supervisor: 'Supervisor', engineer: 'Engineer', technician: 'Technician', admin: 'Admin',
      tools: 'Tools', spares: 'Spares and consumables', telephone: 'Telephone', report: 'Monthly report', travel: 'Travel', meeting: 'Meetings and handover',
      reserveSpare: 'Spare parts reserve', reserveOutsource: 'Outsourcing reserve', reserveRepair: 'Repair reserve',
      people: '{c} × {r} × {m} months', lump: '{r} × {m} months', items: '{n} items', 
      w_noPrice: 'The file has no project price', w_headcount: 'More than 1 person, but Excel counts one salary', w_zeroQty: 'Equipment quantity is 0',
      w_orphan: 'In the PM plan but not in the equipment list', w_noActivitySheet: 'No PM activity details', w_noActivity: 'Codes without PM activity text',
      w_noTools: 'No tools listed', w_noSpares: 'No spares listed', w_noOutsource: 'No outsourced work listed', w_farCircuit: 'Loops where driving fills the shift, so trips are overstated',
      fix: 'Fix these in the file first', e_sheet: 'Missing sheet', e_empty: 'The EQUIPMENT sheet is empty', e_missing: 'Not filled in on the PROJECT sheet',
      e_noPlan: 'Codes missing from the PM_PLAN sheet', e_coords: 'Stations on the ROUTE sheet without coordinates', e_read: 'Could not read the file',
      now: 'Now', next: 'New price', withVat: 'Price with VAT', margin: 'Profit %', target: '{p} profit', even: 'Break even', same: 'Original price',
      saveFail: 'Could not save this estimate. This device is out of space or storage is off', noFile: 'This device does not have {f}. Choose it again to create the Excel file', pickFile: 'Choose file'
    }
  });
  var C = window.EstCalc, SPEC = TanotRegistry.idbSpec('tanot-est'), SHOW = 8, MIN = 'tanot:est:min', PILL = { sent: 'info', won: 'ok', lost: 'off' };
  var list = [], cur = null, sec = 'over', sub = 'map', pick = null, openGroup = null, tryAt = null, errs = null, cb = {};
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }
  function num(v) { return OME_I18N.number(Math.round(v) || 0); }
  function dec(v, n) { return OME_I18N.number(v, { minimumFractionDigits: n, maximumFractionDigits: n }); }
  function pct(v) { return v == null ? '–' : dec(v * 100, 1) + '%'; }
  function money(v) { return Math.abs(v) >= 1e6 ? [dec(v / 1e6, 2), T('mil')] : [num(v), T('baht')]; } // [ตัวเลข, หน่วย]
  function short(v) { return Math.abs(v) >= 1e6 ? T('milS', { v: dec(v / 1e6, 2) }) : T('bahtS', { v: num(v) }); }

  /* ── IndexedDB ── */
  var dbp = null;
  function db() {
    return dbp || (dbp = new Promise(function (ok, no) {
      var q = indexedDB.open(SPEC.db, SPEC.version);
      q.onupgradeneeded = function () { Object.keys(SPEC.stores).forEach(function (s) { if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s, { keyPath: SPEC.stores[s].keyPath }); }); };
      q.onsuccess = function () { q.result.onversionchange = function () { q.result.close(); dbp = null; }; ok(q.result); };
      q.onerror = function () { dbp = null; no(q.error); };
    }));
  }
  function tx(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(store, mode), r = fn(t.objectStore(store));
        t.oncomplete = function () { ok(r && r.result); };
        t.onerror = t.onabort = function () { no(t.error); };
      });
    });
  }
  function load() {
    return tx('jobs', 'readonly', function (s) { return s.getAll(); }).then(function (a) {
      list = (a || []).filter(function (j) { return j && j.data && j.data.cost; }).sort(function (x, y) { return y.at - x.at; });
    }, function () {});
  }
  function getFile(id) { return tx('files', 'readonly', function (s) { return s.get(id); }).catch(function () { return null; }); }
  function putFile(id, name, bytes) { return tx('files', 'readwrite', function (s) { return s.put({ id: id, name: name, bytes: bytes }); }).catch(function () {}); }
  function add(o) { // {name, hash, bytes, data} → งานที่บันทึก · บันทึกไม่ได้ = ยังเปิดดูได้จนปิดหน้า
    var now = Date.now(), old = byHash(o.hash);
    var j = Object.assign({ id: crypto.randomUUID(), at: now }, old, { updatedAt: now, fileName: o.name, hash: o.hash, data: o.data });
    list = [j].concat(list.filter(function (x) { return x.id !== j.id; })).sort(function (x, y) { return y.at - x.at; });
    return tx('jobs', 'readwrite', function (s) { return s.put(j); }).then(function () { return putFile(j.id, o.name, o.bytes); }, function () { tanotToast(T('saveFail'), 'err'); }).then(function () { return j; });
  }
  /* สถานะ: draft (ไม่มีช่องนี้ = ร่าง) / sent / won / lost · อ่านสดแล้วแก้ช่องเดียวใน transaction เดียว ไม่ทับข้อมูลที่เพิ่งซิงก์มา */
  function statusOf(j) { return PILL[j.status] ? j.status : 'draft'; }
  function setStatus(j, v) {
    return tx('jobs', 'readwrite', function (s) {
      var q = s.get(j.id);
      q.onsuccess = function () { if (q.result) s.put(Object.assign(q.result, { status: v, updatedAt: Date.now() })); };
    }).then(function () { j.status = v; }, function () { tanotToast(T('saveFail'), 'err'); }).then(draw);
  }
  /* กำไรขั้นต่ำ เก็บเป็น % · คืนสัดส่วน (15 → 0.15) · ไม่ได้ตั้ง = 0 */
  function minM() { var v = parseFloat(localStorage.getItem(MIN)); return v > 0 && v <= 50 ? v / 100 : 0; }
  function minPct() { return OME_I18N.number(minM() * 100, { maximumFractionDigits: 1 }) + '%'; }
  function byHash(h) { return list.filter(function (j) { return j.hash === h; })[0] || null; }
  function remove(j) {
    return tanotConfirmDelete(j.data.job.name).then(function (yes) {
      if (!yes) return;
      return Promise.all([tx('jobs', 'readwrite', function (s) { return s.delete(j.id); }), tx('files', 'readwrite', function (s) { return s.delete(j.id); })])
        .then(load).then(drawList);
    });
  }

  /* ── หน้ารวม ── */
  function drawList() {
    $('jobCard').hidden = !list.length;
    var w = C.wins(list), min = minM();
    $('jobWins').hidden = !w;
    $('jobWins').textContent = w ? T('wins', { p: Math.round(w.rate * 100) + '%', n: num(w.known) }) : '';
    if (document.activeElement !== $('estMin')) $('estMin').value = min ? min * 100 : '';
    $('jobList').innerHTML = list.map(function (j, i) {
      var s = statusOf(j), p = C.price(j.data), lo = p.profit >= 0 && C.low(p.margin, min), c = p.cost / Math.max(p.cost, p.exVat, 1) * 100;
      return '<div class="es-job"><button type="button" class="list-row" data-open="' + i + '"><span class="es-t"><b data-i18n-skip>' + esc(j.data.job.name) + '</b><small>' + esc(OME_I18N.date(new Date(j.at), { day: 'numeric', month: 'short', year: 'numeric' })) + ' · <span class="n">' + short(p.exVat) + '</span></small></span>' +
        '<u aria-hidden="true"><i style="width:' + c + '%"></i>' + (p.profit > 0 ? '<i class="pf"></i>' : '') + '</u><span class="r"><b class="' + (p.profit < 0 ? 'bad' : lo ? 'low' : '') + '"' + (lo ? ' title="' + esc(T('low', { p: minPct() })) + '"' : '') + '>' + (lo ? ic('circle-alert') : '') + pct(p.margin) + '</b>' + (s === 'draft' ? '' : '<span class="pill ' + PILL[s] + '">' + T('s_' + s) + '</span>') + '</span></button>' +
        '<button type="button" class="btn ghost icon" data-i18n-skip data-del="' + i + '" aria-label="' + esc(T('del', { n: j.data.job.name })) + '">' + ic('trash-2') + '</button></div>';
    }).join('');
  }
  function drawErrs() {
    $('estErrs').hidden = !errs;
    if (!errs) return;
    $('estErrs').innerHTML = '<div class="card-head"><h2>' + T('fix') + '</h2></div><div class="list plain">' + errs.map(function (e) {
      return '<div class="list-row"><span class="grow"><span class="title">' + T('e_' + e.kind) + '</span>' + itemsText(e.items, e.items.length) + '</span></div>';
    }).join('') + '</div>';
  }
  function itemsText(a, n, max) {
    if (!a.length) return '';
    var s = a.slice(0, max || SHOW);
    return '<small class="meta"><span data-i18n-skip>' + esc(s.join(', ')) + '</span>' + (n > s.length ? ' ' + T('more', { n: n - s.length }) : '') + '</small>';
  }

  /* ── ชิ้นส่วนของแดชบอร์ด ── */
  function card(w, h, b, x) { return '<section class="card rv-c w' + w + '"' + (x || '') + '><div class="rv-hd"><h2>' + h + '</h2></div>' + b + '</section>'; }
  function grid() { return '<div class="rv-grid">' + [].join.call(arguments, '') + '</div>'; }
  function name(l) { return l.key ? T(l.key) : '<span data-i18n-skip>' + esc(l.name) + '</span>'; }
  function byAmount(a) { return a.slice().sort(function (x, y) { return y.amount - x.amount; }); }
  function months() { return OME_I18N.months('short'); }

  function strip(a) {
    return '<div class="card rv-kpis" style="--k:' + a.length + '">' + a.map(function (q, i) {
      return '<div class="rv-kpi st' + (i ? '' : ' lead') + '" data-kpi="' + q.k + '"><span>' + q.t + '</span><b class="' + (q.c || '') + '">' + q.v + '<small>' + q.u + '</small></b>' + (q.s ? '<span>' + q.s + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  /* แท่งราคา: เริ่มจากราคา หักทีละหมวดจนเหลือกำไร · ขาดทุน = แกนเลื่อนให้ส่วนที่เกินราคาอยู่ซ้ายของศูนย์ ความยาวแท่งจึงตรงกับเงินเสมอ */
  function waterfall(p) {
    var left = p.exVat, lo = Math.min(0, p.profit), span = Math.max(p.exVat - lo, 1), bad = p.profit < 0;
    function row(tag, attr, cls, t, v, from, w) {
      return '<' + tag + attr + ' class="' + cls + '"><span class="tx"><b>' + t + '</b><em>' + v + '</em></span><u aria-hidden="true"><i style="left:' + (from - lo) / span * 100 + '%;width:' + w / span * 100 + '%"></i></u></' + tag + '>';
    }
    return '<div class="es-wf">' + row('div', '', 'all', T('exVat'), num(p.exVat), 0, p.exVat) + byAmount(p.groups).map(function (g) {
      left -= g.amount;
      return row('button', ' type="button" data-cost="' + g.key + '"', 'list-row', T(g.key), '−' + num(g.amount), left, g.amount);
    }).join('') + row('div', '', bad ? 'ls' : 'pf', T(bad ? 'loss' : 'profit'), num(Math.abs(p.profit)), lo, Math.abs(p.profit)) + '</div>';
  }
  function twelve(d) {
    var h = d.hours, tot = C.months(d), mx = Math.max.apply(null, tot.concat(1)), M = months();
    return '<div class="rv-key"><span><i class="sq" style="background:var(--c1)"></i>' + T('day', { v: num(C.sum(h.day)) }) + '</span><span><i class="sq" style="background:var(--ome-chart-7)"></i>' + T('night', { v: num(C.sum(h.night)) }) + '</span></div>' +
      '<div class="es-mo">' + M.map(function (m, i) { return '<div><small>' + (i === tot.indexOf(mx) ? num(tot[i]) : '&nbsp;') + '</small><i class="ng" style="height:' + h.night[i] / mx * 76 + '%"></i><i style="height:' + h.day[i] / mx * 76 + '%"></i><small>' + m + '</small></div>'; }).join('') + '</div>';
  }
  function crew(d) { return d.cost.groups.filter(function (g) { return g.key === 'labor'; })[0].lines; }
  function heads(d) { return C.sum(crew(d).map(function (l) { return l.count; })); }
  function people(d, pay) {
    return '<div class="es-ppl">' + crew(d).filter(function (l) { return l.count > 0; }).map(function (l) {
      return '<div><span>' + T(l.key) + (pay ? ' <small>' + T('salary', { v: num(l.rate) }) + '</small>' : '') + '</span><b>' + num(l.count) + '</b>' + (l.count <= 40 ? '<span class="p" aria-hidden="true">' + ic('user').repeat(l.count) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function heat(S, tot, aria) { // S = [{name, months[12], hue?}]
    var mx = Math.max.apply(null, [1].concat.apply([1], S.map(function (s) { return s.months; })));
    return '<div class="es-heat" tabindex="0" role="region" aria-label="' + esc(aria) + '"><table><thead><tr><td></td>' + months().map(function (m) { return '<th scope="col">' + m + '</th>'; }).join('') + '<th scope="col">' + T('total') + '</th></tr></thead><tbody>' +
      S.map(function (s) { return '<tr' + (s.hue ? ' class="es-k" style="' + s.hue + '"' : '') + '><th scope="row" data-i18n-skip>' + esc(s.name) + '</th>' + s.months.map(function (v) { return '<td style="--v:' + (v > 0 ? Math.round(6 + v / mx * 40) : 0) + '">' + num(v) + '</td>'; }).join('') + '<td class="t">' + num(C.sum(s.months)) + '</td></tr>'; }).join('') +
      '<tr><th scope="row">' + T('total') + '</th>' + tot.map(function (v) { return '<td class="t m">' + num(v) + '</td>'; }).join('') + '<td class="t">' + num(C.sum(tot)) + '</td></tr></tbody></table></div>';
  }
  function detail(l) {
    if (l.reserve != null) return T('ofPrice', { p: pct(l.reserve) });
    if (l.key === 'tools' || l.key === 'spares') return T('items', { n: num(l.count) });
    if (l.count != null) return T('people', { c: num(l.count), r: num(l.rate), m: l.months });
    return l.months != null ? T('lump', { r: num(l.rate), m: l.months }) : '';
  }
  function costLines(p) {
    var top = byAmount(p.groups)[0], g0 = openGroup || top.key, mx = Math.max(1, top.amount);
    return byAmount(p.groups).map(function (g) {
      return '<details class="es-cost" data-group="' + g.key + '"' + (g.key === g0 ? ' open' : '') + '><summary class="list-row">' + ic('chevron-right') + '<b>' + T(g.key) + '</b><u aria-hidden="true"><i style="width:' + g.amount / mx * 100 + '%"></i></u><small>' + (g.share == null ? '' : pct(g.share)) + '</small><span class="n">' + num(g.amount) + '</span></summary><ul>' + g.lines.map(function (l) {
        var s = detail(l); return '<li><span>' + name(l) + '</span><small>' + s + '</small><span class="n">' + num(l.amount) + '</span></li>';
      }).join('') + '</ul></details>';
    }).join('');
  }
  function warns(d) {
    return '<div class="es-duo">' + d.warnings.map(function (w) {
      var it = w.kind === 'headcount' ? w.items.map(function (k) { return T(k); }) : w.items;
      var s = w.kind === 'headcount' ? '<small class="meta">' + it.join(', ') + '</small>' : itemsText(it, w.n, 4);
      return '<div class="rv-li es-warn" data-warn="' + w.kind + '"><span class="grow"><b>' + T('w_' + w.kind) + '</b>' + s + '</span></div>';
    }).join('') + '</div>';
  }
  /* ── พื้นที่: แผนที่ + การเดินทาง (มีเมื่อไฟล์มีวงใน ROUTE) ── */
  function mapBox(d) {
    return (d.circuits.length > 1 ? '<div class="es-loops" role="group" aria-label="' + esc(T('loops')) + '">' + d.circuits.map(function (c, i) {
      return '<button type="button" class="chip es-k" style="' + EstMap.hue(i) + '" data-loop="' + i + '" aria-pressed="' + (pick === i) + '"><i></i><span data-i18n-skip>' + esc(c.id) + '</span></button>';
    }).join('') + '</div>' : '') + '<div class="es-map" id="estMap"></div>';
  }
  function hoursOf(q) { return T('hrs', { v: num(q.day + q.night) }); }
  function siteRow(d, q, i, n) {
    return '<button type="button" class="rv-li list-row es-k" style="' + (n ? EstMap.hue(i) : '') + '" data-place="' + d.places.indexOf(q) + '">' + (n ? '<i class="es-no" aria-hidden="true">' + n + '</i>' : '') + '<span class="grow"><b data-i18n-skip title="' + esc(q.name) + '">' + esc(q.name) + '</b></span><span class="amt">' + hoursOf(q) + '</span></button>';
  }
  function siteList(d) {
    var off = pick == null ? d.places.filter(function (q) { return !q.circuit; }) : [];
    return '<div class="rv-scr es-sites" tabindex="0" role="region" aria-label="' + esc(T('siteH')) + '">' + d.circuits.map(function (c, i) {
      return pick != null && pick !== i ? '' : C.stops(d, c).map(function (q, n) { return siteRow(d, q, i, n + 1); }).join('');
    }).join('') + (off.length ? '<h3 class="sub-head">' + T('off') + '</h3>' + off.map(function (q) { return siteRow(d, q); }).join('') : '') + '</div>';
  }
  function travel(d, p) {
    var t = C.travel(d), hq = ic('building-2');
    return strip([
      { k: 'out', t: T('out'), v: num(t.rounds), u: T('tripsU') },
      { k: 'dist', t: T('dist'), v: num(t.km), u: T('kmU') },
      { k: 'road', t: T('road'), v: num(t.hours), u: T('hoursU') },
      { k: 'budget', t: d.job.months === 12 ? T('budget') : T('budgetN', { n: d.job.months }), v: num(t.budget), u: T('baht'), s: p.exVat > 0 ? T('ofPrice', { p: pct(t.budget / p.exVat) }) : '' }]) +
      grid(card(12, T('order'), d.circuits.map(function (c, i) {
        var R = C.sum(c.rounds), h = R ? c.travelH / R : c.minDay / 60;
        return '<div class="es-ride es-k" style="' + EstMap.hue(i) + '"><div class="hd"><b data-i18n-skip><i></i>' + esc(c.id) + '</b><span>' + T('perTrip', { k: num(c.km), h: dec(h, 1) }) + '</span></div><div class="ln" tabindex="0" role="region" aria-label="' + esc(c.id) + '"><ol><li><i class="h">' + hq + '</i>' + (i ? '' : '<b data-i18n-skip title="' + esc(d.hq.name) + '">' + esc(d.hq.name) + '</b>') + '</li>' + c.legs.map(function (l, n) {
          var last = n === c.legs.length - 1;
          return '<li style="--f:' + Math.max(l.km, 1) + '"><i' + (last ? ' class="h">' + hq : '>' + (n + 1)) + '</i>' + (last ? '' : '<b data-i18n-skip title="' + esc(l.to) + '">' + esc(l.to) + '</b>') + '<small>' + T('km', { v: num(l.km) }) + '</small></li>';
        }).join('') + '</ol></div></div>';
      }).join('')), card(12, T('byLoop'), heat(d.circuits.map(function (c, i) { return { name: c.id, months: c.rounds, hue: EstMap.hue(i) }; }), months().map(function (_, m) { return C.sum(d.circuits.map(function (c) { return c.rounds[m]; })); }), T('loopAria'))));
  }
  function showPlace(q) {
    var d = cur.data, i = -1, n = -1;
    d.circuits.forEach(function (c, x) { var k = C.stops(d, c).indexOf(q); if (k >= 0 && (i < 0 || x === pick)) { i = x; n = k; } });
    var c = d.circuits[i], S = Object.keys(q.systems).map(function (k) { return { name: k, amount: q.systems[k] }; }), mx = Math.max.apply(null, [1].concat(S.map(function (s) { return s.amount; })));
    var kv = c ? [[T('loop'), '<span data-i18n-skip>' + esc(c.id) + '</span> · ' + T('nth', { a: n + 1, b: c.legs.length - 1 })], [T('prev'), T('km', { v: num(c.legs[n].km) })]] : [];
    $('estDlg').innerHTML = '<div class="dialog-head"><h2 id="estDlgT" data-i18n-skip>' + esc(q.name) + '</h2><button type="button" class="btn ghost icon" data-close aria-label="' + esc(T('close')) + '">' + ic('x') + '</button></div><div class="dialog-body"><dl class="rv-kv">' + kv.concat([[T('hours'), num(q.day + q.night) + ' ' + T('hoursU')]]).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' + byAmount(S).map(function (s) {
      return '<div class="rv-row st"><span class="rv-rl"><span data-i18n-skip>' + esc(s.name) + '</span><b>' + T('hrs', { v: num(s.amount) }) + '</b></span><span class="rv-tr"><i style="width:' + s.amount / mx * 100 + '%"></i></span></div>';
    }).join('') + '</div>';
    if (!$('estDlg').open) $('estDlg').showModal();
  }
  var V = {
    over: function (d, p) {
      var m = money(Math.abs(p.profit)), c = money(p.cost), off = d.circuits.length ? d.places.filter(function (q) { return !q.circuit; }).length : 0, t = C.travel(d), warn = d.warnings.length, H = C.sum(C.months(d));
      var k = [
        { k: 'profit', t: T(p.profit < 0 ? 'loss' : 'profit'), v: m[0], u: m[1], s: p.margin == null ? T('noPct') : T('ofPrice', { p: pct(Math.abs(p.margin)) }) + (p.profit >= 0 && C.low(p.margin, minM()) ? '<br><span class="low">' + T('low', { p: minPct() }) + '</span>' : ''), c: p.profit < 0 ? 'bad' : 'good' },
        { k: 'cost', t: d.job.months === 12 ? T('cost') : T('costN', { n: d.job.months }), v: c[0], u: c[1] },
        { k: 'hours', t: T('hours'), v: num(H), u: T('hoursU') },
        { k: 'places', t: T('places'), v: num(d.places.length), u: T('placesU'), s: off ? T('offRoute', { n: num(off) }) : '' }];
      if (d.circuits.length) k.push({ k: 'trips', t: T('trips'), v: num(t.rounds), u: T('tripsU'), s: T('km', { v: num(t.km) }) });
      if (d.circuits.length) return strip(k) + grid(card(7, T('sites'), mapBox(d)), card(5, T('where'), waterfall(p)), card(7, T('month12'), twelve(d)), card(5, T('teamN', { n: num(heads(d)) }), people(d)), warn ? card(12, T('check'), warns(d)) : '');
      return strip(k) + grid(card(5, T('where'), waterfall(p)), card(7, T('month12'), twelve(d)), card(warn ? 5 : 12, T('teamN', { n: num(heads(d)) }), people(d)), warn ? card(7, T('check'), warns(d)) : '');
    },
    cost: function (d, p) { return grid(card(12, T('lines'), costLines(p))); },
    pm: function (d) { return grid(card(12, T('bySystem'), heat(d.hours.systems, C.months(d), T('heatAria')))); },
    area: function (d, p) {
      return '<div class="segmented es-sub" role="group" aria-label="' + esc(T('area')) + '">' + ['map', 'go'].map(function (k) { return '<button type="button" data-sub="' + k + '" class="' + (sub === k ? 'active' : '') + '" aria-pressed="' + (sub === k) + '">' + T(k) + '</button>'; }).join('') + '</div>' +
        (sub === 'map' ? grid(card(8, T('places'), mapBox(d)), card(4, T('siteH'), siteList(d))) : travel(d, p));
    },
    team: function (d) { return grid(card(12, T('teamN', { n: num(heads(d)) }), people(d, 1))); }
  };

  /* ── ลองปรับราคา (tryAt = ราคาก่อน VAT ที่ลอง, null = ปิดอยู่) — ไม่บันทึกลงงาน ── */
  function drawTry() {
    $('tryBox').hidden = tryAt == null;
    $('estTry').setAttribute('aria-expanded', String(tryAt != null));
    if (tryAt == null) { $('tryBox').innerHTML = ''; return; }
    var min = minM(), r = C.range(cur.data, min), goals = min && min !== 0.15 ? (min === 0.2 ? [0.2] : [min, 0.2]) : [0.15, 0.2];
    $('tryBox').innerHTML = '<div><label for="tryRange">' + T('exVat') + '</label><div class="now"><span id="tryPrice"></span> <small>' + T('baht') + '</small></div><input type="range" id="tryRange" min="' + r.min + '" max="' + r.max + '" step="' + r.step + '">' +
      '<div class="row">' + goals.map(function (m) { return '<button type="button" class="btn sm" data-m="' + m + '">' + T('target', { p: OME_I18N.number(m * 100, { maximumFractionDigits: 1 }) + '%' }) + '</button>'; }).join('') + '<button type="button" class="btn sm" data-m="0">' + T('even') + '</button><button type="button" class="btn sm ghost" data-m="same">' + T('same') + '</button></div></div><div id="tryOut"></div>';
    $('tryRange').value = tryAt;
    tryOut();
  }
  function tryOut() {
    var a = C.price(cur.data), b = C.price(cur.data, tryAt), lo = b.profit >= 0 && C.low(b.margin, minM()), bad = b.profit < 0 ? 'bad' : lo ? 'low' : 'good';
    $('tryPrice').textContent = num(tryAt);
    $('tryOut').innerHTML = '<table class="es-tb"><thead><tr><td></td><th scope="col">' + T('now') + '</th><th scope="col">' + T('next') + '</th></tr></thead><tbody>' + [['vat', 'withVat', num(a.vat), num(b.vat), ''], ['profit', 'profit', num(a.profit), num(b.profit), bad], ['margin', 'margin', pct(a.margin), pct(b.margin), bad]].map(function (q) {
      return '<tr data-try="' + q[0] + '"><th scope="row">' + T(q[1]) + '</th><td>' + q[2] + '</td><td class="' + q[4] + '">' + q[3] + '</td></tr>';
    }).join('') + '</tbody></table>' + (lo && tryAt !== a.exVat ? '<p class="low">' + T('low', { p: minPct() }) + '</p>' : '');
  }

  function drawSec() {
    [].forEach.call($('rdSecs').querySelectorAll('[data-sec]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.sec === sec)); });
    $('rdView').innerHTML = V[sec](cur.data, C.price(cur.data));
    if ($('estMap')) EstMap.mount($('estMap'), cur.data, pick);
    [].forEach.call(document.querySelectorAll('[data-est-sec]'), function (x) { x.hidden = x.dataset.estSec !== sec; });
  }
  function draw() {
    drawList(); drawErrs();
    if (!cur) return;
    $('estName').textContent = cur.data.job.name;
    $('estStatusSel').value = statusOf(cur);
    $('rdSecs').innerHTML = '<nav class="rv-secs" aria-label="' + esc(T('secs')) + '">' + ['over', 'cost', 'pm'].concat(cur.data.circuits.length ? 'area' : [], 'team').map(function (k) { return '<button type="button" class="tab" data-sec="' + k + '">' + T(k) + '</button>'; }).join('') + '</nav>';
    drawSec(); drawTry();
    if ($('estDlg').open) $('estDlg').close(); // ภาษา/ข้อมูลเปลี่ยนใต้กล่อง
  }

  /* ── เปิด/ปิดงานตาม #job=<id> ── */
  function route() {
    var m = /^#job=(.+)$/.exec(location.hash), j = m && list.filter(function (x) { return x.id === m[1]; })[0] || null;
    if (j === cur && !$('home').hidden === !j) return;
    cur = j; sec = 'over'; sub = 'map'; pick = null; openGroup = null;
    if ($('estDlg').open) $('estDlg').close(); tryAt = null;
    $('home').hidden = !!j; $('dash').hidden = !j;
    draw(); window.scrollTo(0, 0);
    if (cb.onOpen) cb.onOpen(j);
  }
  function open(j) { errs = null; if (location.hash === '#job=' + j.id) route(); else location.hash = 'job=' + j.id; }
  function refresh() { // ข้อมูลจากเครื่องอื่น: วาดรายการใหม่ · งานที่เปิดอยู่ไม่ถูกปิดใต้มือ
    var id = cur && cur.id;
    return load().then(function () { if (id) cur = list.filter(function (x) { return x.id === id; })[0] || cur; draw(); });
  }

  function start(o) {
    cb = o || {};
    document.body.classList.add('est');
    $('jobCard').addEventListener('click', function (e) {
      var a = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
      if (a) open(list[+a.dataset.open]); else if (d) remove(list[+d.dataset.del]);
    });
    $('estBack').addEventListener('click', function () { location.hash = ''; });
    $('estStatusSel').addEventListener('change', function (e) { setStatus(cur, e.target.value); });
    $('estMin').addEventListener('change', function (e) {
      var v = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
      if (v) localStorage.setItem(MIN, String(v)); else localStorage.removeItem(MIN);
      e.target.value = v || ''; drawList();
    });
    $('estExcel').addEventListener('click', function () { if (cb.onExcel) cb.onExcel(cur); });
    $('estTry').addEventListener('click', function () { tryAt = tryAt == null ? C.price(cur.data).exVat : null; drawTry(); });
    $('tryBox').addEventListener('input', function (e) { if (e.target.id === 'tryRange') { tryAt = +e.target.value; tryOut(); } });
    $('tryBox').addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      tryAt = b.dataset.m === 'same' ? C.price(cur.data).exVat : C.priceFor(cur.data, +b.dataset.m);
      $('tryRange').value = tryAt; tryOut();
    });
    $('rdSecs').addEventListener('click', function (e) { var b = e.target.closest('[data-sec]'); if (b) { sec = b.dataset.sec; openGroup = pick = null; drawSec(); } });
    $('rdView').addEventListener('click', function (e) {
      var b = e.target.closest('[data-place]');
      if (b) return showPlace(cur.data.places[+b.dataset.place]);
      if ((b = e.target.closest('[data-loop]'))) { var i = +b.dataset.loop; pick = pick === i ? null : i; drawSec(); return $('rdView').querySelector('[data-loop="' + i + '"]').focus(); }
      if ((b = e.target.closest('[data-sub]'))) { sub = b.dataset.sub; pick = null; drawSec(); return $('rdView').querySelector('[data-sub="' + sub + '"]').focus(); }
      b = e.target.closest('[data-cost]'); if (!b) return;
      sec = 'cost'; openGroup = b.dataset.cost; drawSec();
      $('rdView').querySelector('[data-group="' + openGroup + '"] summary').focus();
    });
    $('estDlg').addEventListener('click', function (e) { if (e.target.closest('[data-close]')) $('estDlg').close(); });
    window.addEventListener('hashchange', route);
    OME_LANG.onChange(draw);
    TanotData.onChange(function (keys) { if (keys.indexOf('idb:tanot-est/jobs') !== -1 || keys.indexOf(MIN) !== -1) refresh(); });
    return load().then(function () { draw(); route(); });
  }

  window.EstView = {
    start: start, open: open, add: add, byHash: byHash, getFile: getFile, putFile: putFile,
    current: function () { return cur; },
    errors: function (a) { errs = a && a.length ? a : null; drawErrs(); },
    noFileText: function (f) { return T('noFile', { f: f }); }, pickText: function () { return T('pickFile'); }
  };
})();
