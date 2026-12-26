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
      jobs: 'งานประเมินของฉัน', back: 'กลับไปงานประเมินของฉัน', tryIt: 'ลองปรับราคา', exp: 'ส่งออก', close: 'ปิด', making: 'กำลังสร้าง PowerPoint', outFail: 'สร้างไฟล์ไม่ได้ ลองอีกครั้ง', outNet: 'ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', present: 'นำเสนอ', del: 'ลบ {n}',
      secs: 'หมวด', over: 'ภาพรวม', cost: 'ต้นทุน', pm: 'แผน PM', area: 'พื้นที่', team: 'ทีมงาน',
      sites: 'ที่ตั้งงานและปริมาณงาน PM', map: 'แผนที่', go: 'การเดินทาง', loops: 'วงเดินทาง', hrs: '{v} ชม.', off: 'ไม่อยู่ในเส้นทาง', byLoop: 'จำนวนรอบแต่ละเดือน', loopAria: 'จำนวนรอบแต่ละวงรายเดือน เลื่อนได้',
      out: 'ออกพื้นที่', dist: 'ระยะทาง', kmU: 'กม./ปี', road: 'เวลาบนถนน', budget: 'งบเดินทาง', budgetN: 'งบเดินทาง {n} เดือน',
      sitesKm: '{n} แห่ง · {k} กม.', when: 'ช่วงเวลาที่เดินทาง', dayT: 'กลางวัน', nightT: 'กลางคืน', left: 'เหลือทำงานต่อกะ', ofShift: 'จาก {s} ชม.', driveT: 'ขับรถต่อรอบ', hU: 'ชม.', drive: 'ขับรถ {v} ชม.', line: 'ลำดับสถานีและเวลาขับรถสะสม', go0: 'ออกรถ', mins: '{v} นาที', home: 'กลับสำนักงาน', prev: 'จากจุดก่อนหน้า',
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
      people: '{c} คน × {r} × {m} เดือน', lump: '{r} × {m} เดือน', flat: '{c} คน · เหมา {r} × {m} เดือน', flatPay: 'เหมา {v} บาท/เดือน', items: '{n} รายการ', 
      w_noPrice: 'ไฟล์ไม่มีราคาโครงการ', w_zeroQty: 'จำนวนอุปกรณ์เป็น 0',
      w_orphan: 'มีในแผน PM แต่ไม่มีในรายการอุปกรณ์', w_noActivitySheet: 'ไม่มีรายละเอียดกิจกรรม PM', w_noActivity: 'รหัสที่ไม่มีข้อความกิจกรรม PM',
      w_noTools: 'ไม่มีรายการเครื่องมือช่าง', w_noSpares: 'ไม่มีรายการอะไหล่', w_noOutsource: 'ไม่มีรายการจัดจ้าง', w_farCircuit: 'วงที่เดินทางนานเกือบทั้งกะ จำนวนรอบสูงเกินจริง',
      fix: 'ต้องแก้ในไฟล์ก่อน', e_sheet: 'ไม่มีชีต', e_empty: 'ชีต EQUIPMENT ไม่มีรายการ', e_missing: 'ชีต PROJECT ยังไม่ได้กรอก',
      e_noPlan: 'รหัสที่ไม่มีในชีต PM_PLAN', e_coords: 'สถานีในชีต ROUTE ไม่มีพิกัด', e_read: 'อ่านไฟล์ไม่ได้',
      now: 'ตอนนี้', next: 'ราคาใหม่', withVat: 'ราคารวม VAT', margin: 'กำไร %', target: 'กำไร {p}', even: 'เท่าทุน', same: 'ราคาเดิม',
      real: 'ผลจริงเทียบประเมิน', est: 'ประเมิน', realC: 'จริง', gap: 'ต่าง', realOf: 'ต้นทุนจริง {n}', realV: 'จริง {v}', badNum: 'ใส่เป็นตัวเลขบาท',
      vs: 'เทียบ 2 งาน', job1: 'งาน 1', job2: 'งาน 2', term: 'สัญญา (เดือน)', bySite: 'ชั่วโมงแต่ละสถานที่', allSame: 'ทั้งสองงานเหมือนกันทุกบรรทัด', ppl: '{a} → {b} คน', pts: '{v} จุด',
      saveFail: 'บันทึกงานไม่ได้ เครื่องนี้ไม่มีที่ว่างหรือปิดการเก็บข้อมูล', noFile: 'เครื่องนี้ไม่มีไฟล์ {f} เลือกไฟล์นี้อีกครั้งเพื่อสร้าง Excel', pickFile: 'เลือกไฟล์'
    },
    en: {
      status: 'Status', s_draft: 'Draft', s_sent: 'Submitted', s_won: 'Won', s_lost: 'Lost', wins: 'Won {p} of {n} decided', min: 'Minimum profit', low: 'Below the {p} minimum',
      jobs: 'My estimates', back: 'Back to my estimates', tryIt: 'Try a price', exp: 'Export', close: 'Close', making: 'Creating the PowerPoint file', outFail: 'Could not create the file, please try again', outNet: 'Connect to the internet and try again', present: 'Present', del: 'Delete {n}',
      secs: 'Sections', over: 'Overview', cost: 'Cost', pm: 'PM plan', area: 'Sites', team: 'Team',
      sites: 'Work sites and PM workload', map: 'Map', go: 'Travel', loops: 'Travel loops', hrs: '{v} h', off: 'Not on a route', byLoop: 'Trips each month', loopAria: 'Trips by loop and month, scrollable',
      out: 'Site trips', dist: 'Distance', kmU: 'km/year', road: 'Time on the road', budget: 'Travel budget', budgetN: 'Travel budget, {n} months',
      sitesKm: '{n} sites · {k} km', when: 'Time of travel', dayT: 'Day', nightT: 'Night', left: 'Left for work per shift', ofShift: 'of {s} h', driveT: 'Driving per trip', hU: 'h', drive: 'Driving {v} h', line: 'Stops and driving time so far', go0: 'Leave', mins: '{v} min', home: 'Back at the office', prev: 'From the previous stop',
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
      people: '{c} × {r} × {m} months', lump: '{r} × {m} months', flat: '{c} · flat {r} × {m} months', flatPay: 'flat {v} THB/month', items: '{n} items', 
      w_noPrice: 'The file has no project price', w_zeroQty: 'Equipment quantity is 0',
      w_orphan: 'In the PM plan but not in the equipment list', w_noActivitySheet: 'No PM activity details', w_noActivity: 'Codes without PM activity text',
      w_noTools: 'No tools listed', w_noSpares: 'No spares listed', w_noOutsource: 'No outsourced work listed', w_farCircuit: 'Loops where driving fills the shift, so trips are overstated',
      fix: 'Fix these in the file first', e_sheet: 'Missing sheet', e_empty: 'The EQUIPMENT sheet is empty', e_missing: 'Not filled in on the PROJECT sheet',
      e_noPlan: 'Codes missing from the PM_PLAN sheet', e_coords: 'Stations on the ROUTE sheet without coordinates', e_read: 'Could not read the file',
      now: 'Now', next: 'New price', withVat: 'Price with VAT', margin: 'Profit %', target: '{p} profit', even: 'Break even', same: 'Original price',
      real: 'Actual against estimate', est: 'Estimate', realC: 'Actual', gap: 'Difference', realOf: 'Actual cost, {n}', realV: 'Actual {v}', badNum: 'Enter an amount in baht',
      vs: 'Compare 2 estimates', job1: 'Estimate 1', job2: 'Estimate 2', term: 'Contract (months)', bySite: 'Hours by site', allSame: 'Both estimates are the same on every line', ppl: '{a} → {b} people', pts: '{v} pts',
      saveFail: 'Could not save this estimate. This device is out of space or storage is off', noFile: 'This device does not have {f}. Choose it again to create the Excel file', pickFile: 'Choose file'
    }
  });
  var C = window.EstCalc, SPEC = TanotRegistry.idbSpec('tanot-est'), SHOW = 8, MIN = 'tanot:est:min', PILL = { sent: 'info', won: 'ok', lost: 'off' };
  var list = [], cur = null, sec = 'over', sub = 'map', pick = null, at = null, shift = 'day', openGroup = null, tryAt = null, errs = null, vs = null, cb = {};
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
  function patch(j, fn) {
    return tx('jobs', 'readwrite', function (s) {
      var q = s.get(j.id);
      q.onsuccess = function () { if (q.result) { fn(q.result); q.result.updatedAt = Date.now(); s.put(q.result); } };
    }).then(function () { fn(j); }, function () { tanotToast(T('saveFail'), 'err'); });
  }
  function setStatus(j, v) { return patch(j, function (x) { x.status = v; }).then(draw); }
  function setReal(j, k, v) { return patch(j, function (x) { x.actual = Object.assign({}, x.actual); if (v == null) delete x.actual[k]; else x.actual[k] = v; }); } // v = null → ลบช่อง (ยังไม่กรอก)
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
    $('jobCard').hidden = !list.length; $('estVs').hidden = list.length < 2;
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
      return '<div><span>' + T(l.key) + (pay ? ' <small>' + T(flat(l) ? 'flatPay' : 'salary', { v: num(l.rate) }) + '</small>' : '') + '</span><b>' + num(l.count) + '</b>' + (l.count <= 40 ? '<span class="p" aria-hidden="true">' + ic('user').repeat(l.count) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function heat(S, tot, aria) { // S = [{name, months[12], hue?}]
    var mx = Math.max.apply(null, [1].concat.apply([1], S.map(function (s) { return s.months; })));
    return '<div class="es-heat" tabindex="0" role="region" aria-label="' + esc(aria) + '"><table><thead><tr><td></td>' + months().map(function (m) { return '<th scope="col">' + m + '</th>'; }).join('') + '<th scope="col">' + T('total') + '</th></tr></thead><tbody>' +
      S.map(function (s) { return '<tr' + (s.hue ? ' class="es-k" style="' + s.hue + '"' : '') + '><th scope="row" data-i18n-skip>' + esc(s.name) + '</th>' + s.months.map(function (v) { return '<td style="--v:' + (v > 0 ? Math.round(6 + v / mx * 40) : 0) + '">' + num(v) + '</td>'; }).join('') + '<td class="t">' + num(C.sum(s.months)) + '</td></tr>'; }).join('') +
      '<tr><th scope="row">' + T('total') + '</th>' + tot.map(function (v) { return '<td class="t m">' + num(v) + '</td>'; }).join('') + '<td class="t">' + num(C.sum(tot)) + '</td></tr></tbody></table></div>';
  }
  function flat(l) { return l.key === 'management_group' || l.key === 'project_leader'; } // เงินเดือนเหมาทั้งกลุ่ม ไม่คูณจำนวนคน (Summary Cost!I33/I34)
  function detail(l) {
    if (l.reserve != null) return T('ofPrice', { p: pct(l.reserve) });
    if (l.key === 'tools' || l.key === 'spares') return T('items', { n: num(l.count) });
    if (l.count != null) return T(flat(l) ? 'flat' : 'people', { c: num(l.count), r: num(l.rate), m: l.months });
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
  /* ── ผลจริงเทียบประเมิน (งานที่ได้แล้ว) และเทียบ 2 งาน: ตารางหน้าตาเดียวกัน ค่า · ค่า · ต่าง ── */
  function signed(v, t) { return v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + (t || num)(Math.abs(v)); }
  function tone(v, up) { return v && up ? (v * up > 0 ? 'good' : 'bad') : ''; }
  function vsHead(a, b) { return '<thead><tr><td></td><th scope="col">' + a + '</th><th scope="col">' + b + '</th><th scope="col">' + T('gap') + '</th></tr></thead>'; }
  function realBox() {
    var a = cur.actual || {};
    return '<table class="es-vs" id="estReal">' + vsHead(T('est'), T('realC')) + '<tbody>' + C.actual(cur.data, a).rows.map(function (r) {
      return '<tr data-real="' + r.key + '"><th scope="row">' + T(r.key) + '<u aria-hidden="true"><i></i><i class="ov"></i></u></th><td>' + num(r.est) + '</td><td><input class="input" inputmode="decimal" autocomplete="off" aria-label="' + esc(T('realOf', { n: T(r.key) })) + '" value="' + (r.real == null ? '' : num(r.real)) + '"></td><td class="d"></td></tr>';
    }).join('') + '</tbody><tbody class="t">' + [['cost', 'total'], ['profit', 'profit'], ['margin', 'margin']].map(function (q) { return '<tr data-real="' + q[0] + '"><th scope="row">' + T(q[1]) + '</th><td></td><td></td><td class="d"></td></tr>'; }).join('') + '</tbody></table>';
  }
  function realOut() { // เติมผลต่างโดยไม่แตะช่องกรอก โฟกัสจึงไม่หลุดตอนกด Tab
    var r = C.actual(cur.data, cur.actual), box = $('estReal'), mx = Math.max.apply(null, [1].concat(r.rows.map(function (q) { return Math.max(q.est, q.real || 0); })));
    function put(k, cells, v, up, f) { var c = box.querySelector('[data-real="' + k + '"]').cells; cells.forEach(function (t, i) { if (t != null) c[i + 1].textContent = t; }); c[3].textContent = signed(v, f); c[3].className = 'd ' + tone(v, up); return c[0]; }
    r.rows.forEach(function (q) {
      var d = q.diff == null ? null : Math.round(q.diff), i = put(q.key, [], d, -1).querySelectorAll('u i'), v = q.real || 0;
      i[0].style.width = Math.min(v, q.est) / mx * 100 + '%'; i[1].style.width = Math.max(0, v - q.est) / mx * 100 + '%'; i[0].parentNode.style.setProperty('--e', q.est / mx * 100 + '%');
    });
    function n(v) { return v == null ? '–' : num(v); }
    put('cost', [num(r.est.cost), n(r.cost)], r.cost == null ? null : r.cost - r.est.cost, -1);
    put('profit', [num(r.est.profit), n(r.profit)], r.profit == null ? null : r.profit - r.est.profit, 1);
    put('margin', [pct(r.est.margin), pct(r.margin)], r.margin == null ? null : r.margin - r.est.margin, 1, pts);
  }
  function pts(v) { return T('pts', { v: dec(v * 100, 1) }); }
  function drawVs() {
    var opt = function (on) { // วันที่นำหน้า: จอแคบตัดท้าย สองรุ่นของงานชื่อเดียวกันต้องยังแยกออก
      return list.map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === on.id ? ' selected' : '') + '>' + esc(OME_I18N.date(new Date(j.at), { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' · ' + j.data.job.name) + '</option>'; }).join(''); };
    $('vsA').innerHTML = opt(vs[0]); $('vsB').innerHTML = opt(vs[1]);
    function row(r, head) {
      var f = r.pct ? pct : function (v) { return v == null ? '–' : num(v); }, d = r.pct && (r.a == null || r.b == null) ? null : (r.b || 0) - (r.a || 0);
      return '<tr' + (head ? ' class="h"' : '') + ' data-vs="' + esc(r.key || r.name) + '"><th scope="row">' + name(r) + (r.ca !== r.cb ? '<small>' + T('ppl', { a: num(r.ca || 0), b: num(r.cb || 0) }) + '</small>' : '') + '</th><td>' + f(r.a) + '</td><td>' + f(r.b) + '</td><td class="' + tone(d, r.up) + '">' + signed(d, r.pct ? pts : null) + '</td></tr>';
    }
    var G = C.diff(vs[0].data, vs[1].data);
    $('vsOut').innerHTML = G.length ? '<table class="es-vs">' + vsHead(T('job1'), T('job2')) + G.map(function (g) {
      return '<tbody data-group="' + g.key + '">' + (g.head ? row(g.head, 1) : g.key === 'sum' ? '' : '<tr class="h"><th scope="rowgroup" colspan="4">' + T(g.key) + '</th></tr>') + g.rows.map(function (r) { return row(r); }).join('') + '</tbody>';
    }).join('') + '</table>' : '<p class="empty compact">' + T('allSame') + '</p>';
  }
  function warnsOf(d) { return d.warnings.filter(function (w) { return w.kind !== 'headcount'; }); } // งานที่บันทึกก่อน 2026-12-26 ยังมีคำเตือนที่เลิกใช้
  function warns(d) {
    return '<div class="es-duo">' + warnsOf(d).map(function (w) {
      var it = w.items;
      var s = itemsText(it, w.n, 4);
      return '<div class="rv-li es-warn" data-warn="' + w.kind + '"><span class="grow"><b>' + T('w_' + w.kind) + '</b>' + s + '</span></div>';
    }).join('') + '</div>';
  }
  /* ── พื้นที่: แผนที่ + การเดินทาง (มีเมื่อไฟล์มีวงใน ROUTE) ── */
  /* at = สถานที่ที่เลือก (เลขใน places) · ภาพรวม: ปุ่มวง/จุดพาไปหมวดพื้นที่ · หมวดพื้นที่: รายการข้างแผนที่เป็นทั้งคำอธิบายสีและตัวเลือก */
  function mapBox(d) {
    return (sec === 'area' ? '' : '<div class="es-loops" role="group" aria-label="' + esc(T('loops')) + '">' + d.circuits.map(function (c, i) {
      return '<button type="button" class="chip es-k" style="' + EstMap.hue(i) + '" data-loop="' + i + '"><i></i><span data-i18n-skip>' + esc(c.id) + '</span></button>';
    }).join('') + '</div>') + '<div class="es-map" id="estMap"></div>';
  }
  function seg(attr, keys, on, label, text) {
    return '<div class="segmented es-sub" role="group" aria-label="' + esc(label) + '">' + keys.map(function (k) { return '<button type="button" data-' + attr + '="' + k + '" class="' + (on === k ? 'active' : '') + '" aria-pressed="' + (on === k) + '">' + text(k) + '</button>'; }).join('') + '</div>';
  }
  function dec1(v) { return OME_I18N.number(v, { maximumFractionDigits: 1 }); }
  /* รายการวง: กดแล้วกางในที่เดิม → เวลาที่เหลือทำงาน + เส้นเวลา → กดสถานีกางรายละเอียดใต้ชื่อ */
  function loopList(d) {
    return d.circuits.map(function (c, i) {
      var on = pick === i;
      return '<div class="es-loop es-k" style="' + EstMap.hue(i) + '"><button type="button" class="list-row" data-loop="' + i + '" aria-expanded="' + on + '"><i></i><b data-i18n-skip title="' + esc(c.id) + '">' + esc(c.id) + '</b><small>' + T('sitesKm', { n: num(c.legs.length - 1), k: num(c.km) }) + '</small></button>' + (on ? timeline(d, c) : '') + '</div>';
    }).join('');
  }
  function timeline(d, c) {
    var t = C.trip(d, c, shift), st = C.stops(d, c), hq = '<i class="h">' + ic('building-2') + '</i>', end = c.legs.length - 1, S = t.shift != null;
    return '<div class="es-shift"><div class="hd"><div><span>' + T(S ? 'left' : 'driveT') + '</span><b' + (t.full ? ' class="low"' : '') + '>' + dec1(S ? t.work : t.drive) + ' <small>' + (S ? T('ofShift', { s: dec1(t.shift) }) : T('hU')) + '</small></b></div>' + seg('shift', ['day', 'night'], shift, T('when'), function (k) { return T(k + 'T'); }) + '</div>' +
      (S ? '<u aria-hidden="true"><i style="width:' + Math.min(100, t.drive / t.shift * 100) + '%"></i></u><span>' + T('drive', { v: dec1(t.drive) }) + '</span>' : '') + '</div>' +
      '<ol class="es-ride" aria-label="' + esc(T('line')) + '"><li><div>' + hq + '<b data-i18n-skip title="' + esc(d.hq.name) + '">' + esc(d.hq.name) + '</b><small>' + T('go0') + '</small></div></li>' + c.legs.map(function (l, n) {
        var x = d.places.indexOf(st[n]), m = '<small>' + T('mins', { v: num(t.at[n]) }) + '</small>';
        return '<li>' + (n === end ? '<div>' + hq + '<b>' + T('home') + '</b>' + m + '</div>' :
          '<button type="button" class="list-row" data-place="' + x + '" aria-expanded="' + (x === at) + '"><i aria-hidden="true">' + (n + 1) + '</i><b data-i18n-skip title="' + esc(l.to) + '">' + esc(l.to) + '</b>' + m + '</button>' + (x === at ? placeBox(d.places[x], l.km) : '')) + '</li>';
      }).join('') + '</ol>';
  }
  function offRoute(d) {
    var off = d.places.filter(function (q) { return !q.circuit; });
    return off.length ? '<h3 class="sub-head">' + T('off') + '</h3>' + off.map(function (q) {
      var x = d.places.indexOf(q);
      return '<div class="es-loop es-off"><button type="button" class="list-row" data-place="' + x + '" aria-expanded="' + (x === at) + '"><b data-i18n-skip title="' + esc(q.name) + '">' + esc(q.name) + '</b><small>' + T('hrs', { v: num(q.day + q.night) }) + '</small></button>' + (x === at ? placeBox(q) : '') + '</div>';
    }).join('') : '';
  }
  function placeBox(q, km) {
    return '<dl class="es-place" id="estPlace">' + (km == null ? '' : '<dt>' + T('prev') + '</dt><dd>' + T('km', { v: num(km) }) + '</dd><dt>' + T('hours') + '</dt><dd>' + num(q.day + q.night) + ' ' + T('hoursU') + '</dd>') + byAmount(Object.keys(q.systems).map(function (k) { return { name: k, amount: q.systems[k] }; })).map(function (s) {
      return '<dt class="s" data-i18n-skip>' + esc(s.name) + '</dt><dd class="s">' + num(s.amount) + '</dd>';
    }).join('') + '</dl>';
  }
  /* วงของสถานที่: วงที่เปิดอยู่ก่อน แล้วค่อยวงแรกที่แวะ · ไม่อยู่ในเส้นทาง = null */
  function loopOf(x) {
    var d = cur.data, L = d.circuits.map(function (_, i) { return i; }).filter(function (i) { return C.stops(d, d.circuits[i]).indexOf(d.places[x]) >= 0; });
    return L.indexOf(pick) >= 0 ? pick : L.length ? L[0] : null;
  }
  /* เลือกวง/สถานที่แล้วคืนโฟกัสให้ปุ่มของมัน · มาจากภาพรวม = เลื่อนไปหาด้วย */
  function show(i, x) {
    var stay = sec === 'area';
    sec = 'area'; sub = 'map'; pick = i; at = x; drawSec();
    $('rdView').querySelector(x == null ? '[data-loop="' + (i == null ? 0 : i) + '"]' : 'button[data-place="' + x + '"]').focus({ preventScroll: stay });
  }
  function travel(d, p) {
    var t = C.travel(d);
    return strip([
      { k: 'out', t: T('out'), v: num(t.rounds), u: T('tripsU') },
      { k: 'dist', t: T('dist'), v: num(t.km), u: T('kmU') },
      { k: 'road', t: T('road'), v: num(t.hours), u: T('hoursU') },
      { k: 'budget', t: d.job.months === 12 ? T('budget') : T('budgetN', { n: d.job.months }), v: num(t.budget), u: T('baht'), s: p.exVat > 0 ? T('ofPrice', { p: pct(t.budget / p.exVat) }) : '' }]) +
      grid(card(12, T('byLoop'), heat(d.circuits.map(function (c, i) { return { name: c.id, months: c.rounds, hue: EstMap.hue(i) }; }), months().map(function (_, m) { return C.sum(d.circuits.map(function (c) { return c.rounds[m]; })); }), T('loopAria'))));
  }
  var V = {
    over: function (d, p) {
      var m = money(Math.abs(p.profit)), c = money(p.cost), off = d.circuits.length ? d.places.filter(function (q) { return !q.circuit; }).length : 0, t = C.travel(d), won = statusOf(cur) === 'won' ? C.actual(d, cur.actual) : null, warn = warnsOf(d).length, H = C.sum(C.months(d));
      var k = [
        { k: 'profit', t: T(p.profit < 0 ? 'loss' : 'profit'), v: m[0], u: m[1], s: p.margin == null ? T('noPct') : T('ofPrice', { p: pct(Math.abs(p.margin)) }) + (p.profit >= 0 && C.low(p.margin, minM()) ? '<br><span class="low">' + T('low', { p: minPct() }) + '</span>' : ''), c: p.profit < 0 ? 'bad' : 'good' },
        { k: 'cost', t: d.job.months === 12 ? T('cost') : T('costN', { n: d.job.months }), v: c[0], u: c[1], s: won && won.cost != null ? '<span class="' + (Math.round(won.cost - p.cost) > 0 ? 'bad' : '') + '">' + T('realV', { v: short(won.cost) }) + '</span>' : '' },
        { k: 'hours', t: T('hours'), v: num(H), u: T('hoursU') },
        { k: 'places', t: T('places'), v: num(d.places.length), u: T('placesU'), s: off ? T('offRoute', { n: num(off) }) : '' }];
      if (d.circuits.length) k.push({ k: 'trips', t: T('trips'), v: num(t.rounds), u: T('tripsU'), s: T('km', { v: num(t.km) }) });
      if (d.circuits.length) return strip(k) + grid(card(7, T('sites'), mapBox(d)), card(5, T('where'), waterfall(p)), card(7, T('month12'), twelve(d)), card(5, T('teamN', { n: num(heads(d)) }), people(d)), warn ? card(12, T('check'), warns(d)) : '');
      return strip(k) + grid(card(5, T('where'), waterfall(p)), card(7, T('month12'), twelve(d)), card(warn ? 5 : 12, T('teamN', { n: num(heads(d)) }), people(d)), warn ? card(7, T('check'), warns(d)) : '');
    },
    cost: function (d, p) { return grid(statusOf(cur) === 'won' ? card(12, T('real'), realBox()) : '', card(12, T('lines'), costLines(p))); },
    pm: function (d) { return grid(card(12, T('bySystem'), heat(d.hours.systems, C.months(d), T('heatAria')))); },
    area: function (d, p) {
      return seg('sub', ['map', 'go'], sub, T('area'), T) +
        (sub === 'map' ? grid(card(7, T('sites'), mapBox(d)), card(5, T('loops'), loopList(d) + offRoute(d))) : travel(d, p));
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
    if ($('estReal')) realOut();
    if ($('estMap')) EstMap.mount($('estMap'), cur.data, pick, at);
    [].forEach.call(document.querySelectorAll('[data-est-sec]'), function (x) { x.hidden = x.dataset.estSec !== sec; });
  }
  function draw() {
    drawList(); drawErrs();
    if (vs) drawVs();
    if (!cur) return;
    $('estName').textContent = cur.data.job.name;
    $('estStatusSel').value = statusOf(cur);
    $('rdSecs').innerHTML = '<nav class="rv-secs" aria-label="' + esc(T('secs')) + '">' + ['over', 'cost', 'pm'].concat(cur.data.circuits.length ? 'area' : [], 'team').map(function (k) { return '<button type="button" class="tab" data-sec="' + k + '">' + T(k) + '</button>'; }).join('') + '</nav>';
    drawSec(); drawTry();
  }

  /* ── เปิด/ปิดงานตาม #job=<id> · เทียบ 2 งานตาม #vs=<id>,<id> ── */
  function byId(i) { return list.filter(function (x) { return x.id === i; })[0] || null; }
  function route() {
    var m = /^#job=(.+)$/.exec(location.hash), j = m && byId(m[1]), v = /^#vs=([^,]+),(.+)$/.exec(location.hash), two = v && [byId(v[1]), byId(v[2])];
    if (two && !(two[0] && two[1])) two = null;
    if (!two && !vs && j === cur && !$('home').hidden === !j) return;
    EstShow.close();
    cur = j; vs = two; sec = 'over'; sub = 'map'; pick = at = null; shift = 'day'; openGroup = null; tryAt = null;
    $('home').hidden = !!(j || vs); $('dash').hidden = !j; $('estVsBox').hidden = !vs;
    draw(); window.scrollTo(0, 0);
    if (cb.onOpen) cb.onOpen(j);
  }
  function open(j) { errs = null; go('job=' + j.id); }
  function go(h) { location.hash = h; route(); } // วาดทันที ไม่รอ hashchange (มาทีหลัง) ไม่งั้นงานเดิมค้างให้กดผิดงาน
  function refresh() { // ข้อมูลจากเครื่องอื่น: วาดรายการใหม่ · งานที่เปิดอยู่ไม่ถูกปิดใต้มือ
    return load().then(function () {
      if (cur) cur = byId(cur.id) || cur;
      if (vs) vs = vs.map(function (j) { return byId(j.id) || j; });
      var f = document.activeElement, r = f && f.closest('#estReal [data-real]'), k = r && r.dataset.real, t = r && f.value; // กำลังกรอกต้นทุนจริงอยู่: คืนช่องและตัวเลขที่พิมพ์ค้าง
      draw();
      if (k && $('estReal')) { f = $('estReal').querySelector('[data-real="' + k + '"] input'); f.focus({ preventScroll: true }); f.value = t; }
    });
  }

  function out(kind, parts) {
    var j = cur;
    function say(k) { if (cur === j) { OME_I18N.live($('estStatus'), k ? function () { return T(k); } : null); if (!k) $('estStatus').textContent = ''; } }
    say(kind === 'pptx' ? 'making' : '');
    EstOut[kind](j, parts).then(function () { say(''); }, function (e) { say(e && e.message === 'offline' ? 'outNet' : 'outFail'); });
  }
  function start(o) {
    cb = o || {};
    document.body.classList.add('est');
    $('jobCard').addEventListener('click', function (e) {
      var a = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
      if (a) open(list[+a.dataset.open]); else if (d) remove(list[+d.dataset.del]);
    });
    $('estVs').addEventListener('click', function () { // เริ่มที่งานล่าสุด คู่กับรุ่นก่อนของงานชื่อเดียวกัน (ไม่มี = งานก่อนหน้า) · งาน 1 = ที่เก่ากว่า
      var b = list[0], a = list.slice(1).filter(function (j) { return j.data.job.name === b.data.job.name; })[0] || list[1];
      go('vs=' + a.id + ',' + b.id);
    });
    $('vsBack').addEventListener('click', function () { go(''); });
    $('estVsBox').addEventListener('change', function (e) {
      var i = e.target.id === 'vsB' ? 1 : 0, j = byId(e.target.value);
      if (j.id === vs[1 - i].id) vs[1 - i] = vs[i]; // เลือกซ้ำกับอีกช่อง = สลับที่
      vs[i] = j; history.replaceState(history.state, '', '#vs=' + vs[0].id + ',' + vs[1].id); drawVs();
    });
    $('rdView').addEventListener('change', function (e) {
      var r = e.target.closest('#estReal [data-real]'); if (!r) return;
      var k = r.dataset.real, s = e.target.value.replace(/[,\s]/g, ''), j = cur, old = (cur.actual || {})[k];
      if (s && !/^\d+(\.\d+)?$/.test(s)) { e.target.value = old == null ? '' : num(old); return tanotToast(T('badNum'), 'err'); }
      e.target.value = s ? num(+s) : '';
      setReal(j, k, s ? +s : null).then(function () { if (cur === j && $('estReal')) realOut(); });
    });
    $('estBack').addEventListener('click', function () { go(''); });
    $('estStatusSel').addEventListener('change', function (e) { setStatus(cur, e.target.value); });
    $('estMin').addEventListener('change', function (e) {
      var v = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
      if (v) localStorage.setItem(MIN, String(v)); else localStorage.removeItem(MIN);
      e.target.value = v || ''; drawList();
    });
    var parts = { esc: esc, ic: ic, num: num, pct: pct, money: money, waterfall: waterfall, heads: heads };
    $('estOut').addEventListener('click', function () { $('estOutBox').showModal(); });
    $('estOutBox').addEventListener('click', function (e) { if (e.target === this || e.target.closest('button')) this.close(); });
    $('estExcel').addEventListener('click', function () { if (cb.onExcel) cb.onExcel(cur); });
    $('estPdf').addEventListener('click', function () { out('pdf', parts); });
    $('estPptx').addEventListener('click', function () { out('pptx', parts); });
    $('estPresent').addEventListener('click', function () { EstShow.open(cur, parts); });
    $('estTry').addEventListener('click', function () { tryAt = tryAt == null ? C.price(cur.data).exVat : null; drawTry(); });
    $('tryBox').addEventListener('input', function (e) { if (e.target.id === 'tryRange') { tryAt = +e.target.value; tryOut(); } });
    $('tryBox').addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      tryAt = b.dataset.m === 'same' ? C.price(cur.data).exVat : C.priceFor(cur.data, +b.dataset.m);
      $('tryRange').value = tryAt; tryOut();
    });
    $('rdSecs').addEventListener('click', function (e) { var b = e.target.closest('[data-sec]'); if (b) { sec = b.dataset.sec; openGroup = pick = at = null; drawSec(); } });
    $('rdView').addEventListener('click', function (e) {
      var b = e.target.closest('[data-place]'), x = b && +b.dataset.place;
      if (b) return show(loopOf(x), x === at ? null : x);
      if ((b = e.target.closest('[data-loop]'))) { var i = +b.dataset.loop; var off = pick === i; show(off ? null : i, null); return $('rdView').querySelector('[data-loop="' + i + '"]').focus({ preventScroll: true }); }
      if ((b = e.target.closest('[data-shift]'))) { shift = b.dataset.shift; drawSec(); return $('rdView').querySelector('[data-shift="' + shift + '"]').focus({ preventScroll: true }); }
      if ((b = e.target.closest('[data-sub]'))) { sub = b.dataset.sub; pick = at = null; drawSec(); return $('rdView').querySelector('[data-sub="' + sub + '"]').focus(); }
      b = e.target.closest('[data-cost]'); if (!b) return;
      sec = 'cost'; openGroup = b.dataset.cost; drawSec();
      $('rdView').querySelector('[data-group="' + openGroup + '"] summary').focus();
    });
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
