/* Tanot — นำเสนองานประเมินราคาเต็มจอ (window.EstShow) · EstShow.open(job, ชิ้นส่วนจาก est-view.js) / close() · sheets() = หน้าเดียวกันสำหรับ PDF/PowerPoint (est-out.js)
   ตัวเลขทุกตัวมาจาก est-calc.js เหมือนแดชบอร์ด หัวสไลด์เขียนจากตัวเลข · หน้าที่ไม่มีข้อมูลไม่ถูกสร้าง (ไม่มีราคา ไม่มีวง ไม่มีชั่วโมง)
   หน้าการเดินทาง: "ถัดไป" = รถวิ่งทีละสถานี ครบวงแล้วจึงเปลี่ยนหน้า · เต็มจอใช้กล่องใน dialog (dialog เองขอเต็มจอไม่ได้) เครื่องที่ไม่มีเต็มจอ = คลุมหน้าเว็บ */
(function () {
  'use strict';
  var C = window.EstCalc, CUTS = [0, 0.05, 0.1, 0.15], ROWS = 4;
  var T = OME_I18N.scope('estshow', {
    th: {
      show: 'นำเสนอ', prev: 'ก่อนหน้า', next: 'ถัดไป', pages: 'เลือกหน้าที่จะแสดง', exit: 'ปิดการนำเสนอ', at: 'หน้า {a} จาก {b}',
      cover: 'ปก', sites: 'ที่ตั้งงาน', price: 'ราคาและกำไร', plan: 'แผน PM', walk: 'การเดินทาง', sum: 'สรุป', by: 'ประเมินราคา {d}',
      hSites: 'ดูแล {n} แห่ง', hLoops: 'ดูแล {n} แห่ง ใน {m} วงเดินทาง', equip: 'อุปกรณ์', hours: 'ชั่วโมง PM ต่อปี', team: 'คนในทีม',
      hProfit: 'ราคาก่อน VAT {v} <span class="n">เหลือกำไร {p}</span>', hLoss: 'ราคาก่อน VAT {v} <span class="n">ขาดทุน {p}</span>', profit: 'กำไรขั้นต้น', loss: 'ขาดทุน',
      hFlat: 'งาน PM <span class="n">เดือนละ {v} ชั่วโมง</span> <span class="n">ใกล้กันทุกเดือน</span>', hPeak: 'งาน PM มากสุดเดือน{m} <span class="n">{v} ชั่วโมง</span>', others: 'อีก {n} ระบบ',
      hWalk: 'ออกพื้นที่<span class="n">ปีละ {n} รอบ</span> <span class="n">รวม {k} กม.</span>', loops: 'วงเดินทาง', line: 'ลำดับสถานีและเวลาขับรถสะสม', leave: 'ออกรถ', mins: '{v} นาที', home: 'กลับสำนักงาน',
      hSum: 'เสนอราคา {v} <span class="n">รวม VAT</span>', even: 'เท่าทุนที่ {v} ก่อน VAT', ifP: 'กำไรถ้าลดราคา', full: 'ตามที่เสนอ', cut: 'ลด {p}'
    },
    en: {
      show: 'Presentation', prev: 'Previous', next: 'Next', pages: 'Choose slides', exit: 'Close presentation', at: 'Slide {a} of {b}',
      cover: 'Cover', sites: 'Work sites', price: 'Price and profit', plan: 'PM plan', walk: 'Travel', sum: 'Summary', by: 'Estimate, {d}',
      hSites: '{n} sites covered', hLoops: '{n} sites covered in {m} travel loops', equip: 'equipment items', hours: 'PM hours a year', team: 'people on the team',
      hProfit: '{v} before VAT leaves {p} profit', hLoss: '{v} before VAT loses {p}', profit: 'Gross profit', loss: 'Loss',
      hFlat: 'PM takes about {v} hours every month', hPeak: 'PM peaks in {m} at {v} hours', others: '{n} more systems',
      hWalk: '{n} site trips a year, {k} km in total', loops: 'Travel loops', line: 'Stops and driving time so far', leave: 'Leave', mins: '{v} min', home: 'Back at the office',
      hSum: 'Our price is {v} with VAT', even: 'Break even at {v} before VAT', ifP: 'Profit at a lower price', full: 'As proposed', cut: '{p} lower'
    }
  });
  var job = null, d, U, P, pages = [], off = {}, at = 0, loop = 0, step = 0, box = null, touch = null, paper = false;
  function $(i) { return document.getElementById(i); }
  function cash(v) { return '<span class="n">' + U.money(v).join(' ') + '</span>'; }
  function flat() { return pages.filter(function (k) { return !off[k]; }); }
  function here() { return flat()[at]; }
  /* side = แถบสีซ้าย (หัวเรื่อง + ตัวเลขเด่น) · top = แถบสีบน · more = ตัวเลขในแถบสี */
  function stage(cls, h, more, b) { return '<div class="es-stage ' + cls + '"><div class="hd"><h2>' + h + '</h2>' + more + '</div><div class="f">' + b + '</div></div>'; }
  function red() { return P.profit < 0 ? ' red' : ''; }
  function profit(sub) {
    var m = U.money(Math.abs(P.profit));
    return '<div class="big"><span>' + T(P.profit < 0 ? 'loss' : 'profit') + '</span><b class="mega">' + m[0] + ' <small>' + m[1] + '</small></b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>';
  }
  function hue(i) { return '--h:var(--ome-' + (i < ROWS ? 'chart-' + (i + 1) : 'text-3') + ')'; }
  function columns(a) { // แท่งต่อเดือน แบ่งสีตามระบบ สูงเทียบเดือนที่มากสุด
    var tot = C.months(d), hi = C.peak(d).max;
    return '<div class="pane es-cols' + (hi >= 999.5 ? ' wide' : '') + '">' + tot.map(function (v, m) {
      return '<div style="--i:' + m + '"><small class="v">' + U.num(v) + '</small><span><u style="height:' + v / hi * 100 + '%">' + a.map(function (x, i) { return '<i style="' + hue(i) + ';flex-grow:' + x.months[m] + '"></i>'; }).join('') + '</u></span><small>' + OME_I18N.months('short')[m] + '</small></div>';
    }).join('') + '</div>';
  }
  function shares(a) {
    var all = C.sum(C.months(d)), top = Math.max.apply(null, a.map(function (x) { return C.sum(x.months); }));
    return '<ul class="pane es-bars">' + a.map(function (x, i) {
      var v = C.sum(x.months);
      return '<li style="' + hue(i) + '"><span' + (i < ROWS ? ' data-i18n-skip' : '') + '>' + U.esc(x.name) + '</span><b>' + U.num(v) + '</b><em>' + U.num(v / all * 100) + '%</em><u aria-hidden="true"><i style="width:' + v / top * 100 + '%"></i></u></li>';
    }).join('') + '</ul>';
  }
  function systems() { // แถวที่เกินจอรวมเป็นแถวเดียว ยอดรวมจึงยังครบ
    var a = d.hours.systems.slice().sort(function (x, y) { return C.sum(y.months) - C.sum(x.months); });
    if (a.length <= ROWS + 1) return a;
    var rest = a.slice(ROWS);
    return a.slice(0, ROWS).concat({ name: T('others', { n: rest.length }), months: rest[0].months.map(function (_, m) { return C.sum(rest.map(function (s) { return s.months[m]; })); }) });
  }
  function stops() {
    var c = d.circuits[loop], t = C.trip(d, c, 'day'), n = c.legs.length;
    function li(k, mark, name, own, m) { return '<li><button type="button" class="list-row" data-step="' + k + '">' + mark + '<b' + (own ? ' data-i18n-skip' : '') + '>' + U.esc(name) + '</b><small>' + m + '</small></button></li>'; }
    var hq = '<i class="h">' + U.ic('building-2') + '</i>';
    return li(0, hq, d.hq.name, 1, T('leave')) + c.legs.map(function (l, i) {
      var m = T('mins', { v: U.num(t.at[i]) });
      return i === n - 1 ? li(n, hq, T('home'), 0, m) : li(i + 1, '<i aria-hidden="true">' + (i + 1) + '</i>', l.to, 1, m);
    }).join('');
  }
  var MAP = '<div class="es-map"></div>', S = {
    cover: function () {
      return '<div class="es-stage cover"><div><h2 data-i18n-skip>' + U.esc(d.job.name) + '</h2><p>' + T('by', { d: U.esc(OME_I18N.date(new Date(job.at), { day: 'numeric', month: 'long', year: 'numeric' })) }) + '</p></div>' + (d.circuits.length ? MAP : '') + '</div>';
    },
    sites: function () {
      var out = d.places.some(function (p) { return !p.circuit; });
      return stage('side map', T(out ? 'hSites' : 'hLoops', { n: U.num(d.places.length), m: d.circuits.length }), '<div class="nums">' + [
        ['equip', C.sum(d.hours.systems.map(function (s) { return s.qty; }))], ['hours', C.sum(C.months(d))], ['team', U.heads(d)]].map(function (q) { return '<div><b>' + U.num(q[1]) + '</b><span>' + T(q[0]) + '</span></div>'; }).join('') + '</div>', MAP);
    },
    price: function () { return stage('side' + red(), T(P.profit < 0 ? 'hLoss' : 'hProfit', { v: cash(P.exVat), p: U.pct(Math.abs(P.margin)) }), profit(), '<div class="pane">' + U.waterfall(P) + '</div>'); },
    plan: function () {
      var k = C.peak(d), a = systems();
      return stage('top plan', k.flat ? T('hFlat', { v: U.num(k.avg) }) : T('hPeak', { m: OME_I18N.months('long')[k.at], v: U.num(k.max) }), '', columns(a) + shares(a));
    },
    walk: function () {
      var t = C.travel(d);
      return stage('top walk', T('hWalk', { n: U.num(t.rounds), k: U.num(t.km) }), '', MAP + '<div class="pane es-loop es-k" style="' + EstMap.hue(loop) + '">' + (d.circuits.length > 1 ? '<div class="es-loops" role="group" aria-label="' + U.esc(T('loops')) + '">' + d.circuits.map(function (c, i) {
        return paper && i !== loop ? '' : '<button type="button" class="chip es-k" style="' + EstMap.hue(i) + '" data-walk="' + i + '" aria-pressed="' + (i === loop) + '"><i></i><span data-i18n-skip>' + U.esc(c.id) + '</span></button>';
      }).join('') + '</div>' : '') + '<ol class="es-ride" aria-label="' + U.esc(T('line')) + '">' + stops() + '</ol></div>');
    },
    sum: function () {
      var top = Math.max.apply(null, CUTS.map(function (c) { return Math.abs(C.price(d, P.exVat * (1 - c)).profit); })) || 1;
      return stage('side' + red(), T('hSum', { v: cash(P.vat) }), profit(T('even', { v: cash(C.priceFor(d, 0)) })), '<div class="pane"><h3>' + T('ifP') + '</h3><ul class="es-bars">' + CUTS.map(function (c) {
        var x = C.price(d, P.exVat * (1 - c)), neg = x.profit < 0;
        return '<li' + (neg ? ' class="bad"' : '') + '><span>' + (c ? T('cut', { p: OME_I18N.number(c * 100) + '%' }) : T('full')) + '</span><b>' + (neg ? '−' : '') + cash(Math.abs(x.profit)) + '</b><em>' + (x.margin < 0 ? '−' : '') + U.pct(Math.abs(x.margin)) + '</em><u aria-hidden="true"><i style="width:' + Math.abs(x.profit) / top * 100 + '%"></i></u></li>';
      }).join('') + '</ul></div>');
    }
  };

  function zoom() { var e = $('estSlide'); return Math.max(1, e.clientWidth / (e.clientHeight > e.clientWidth ? 620 : 1100)); }
  /* ลูกเล่นตอนเข้าหน้า (เจ้าของสั่ง 2026-12-25): CSS ขยับแท่ง/หมุดเมื่อมี .in · ตัวเลขเด่นนับขึ้นแล้วคืนข้อความเดิมทุกตัวอักษร */
  function count(e) {
    var t = e.firstChild, full = t.nodeValue, n = parseFloat(full.replace(/,/g, '')), dp = (full.trim().split('.')[1] || '').length, t0 = 0;
    if (!(n > 0)) return;
    function f(now) {
      if (!e.isConnected) return;
      t0 = t0 || now; var k = Math.min(1, (now - t0) / 700);
      t.nodeValue = k === 1 ? full : OME_I18N.number(n * (1 - Math.pow(1 - k, 3)), { minimumFractionDigits: dp, maximumFractionDigits: dp }) + (/ $/.test(full) ? ' ' : '');
      if (k < 1) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  function enter(dir) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var s = $('estSlide').firstChild; s.style.setProperty('--dir', dir); s.classList.add('in');
    [].forEach.call(s.querySelectorAll('.mega,.nums b'), count);
  }
  function draw(dir) {
    var v = flat(); at = Math.max(0, Math.min(at, v.length - 1));
    var k = here(); $('estSlide').innerHTML = S[k]();
    var m = $('estSlide').querySelector('.es-map');
    if (m) EstMap.mount(m, d, k === 'walk' ? loop : null, null, { zoom: zoom, car: k === 'walk' ? step : null });
    mark();
    if (dir) enter(dir);
  }
  /* สถานะของปุ่มกับเส้นเวลา — ไม่วาดหน้าใหม่ รถจึงวิ่งต่อจากจุดเดิม */
  function mark() {
    var v = flat(), last = at === v.length - 1, w = here() === 'walk';
    $('estPos').textContent = (at + 1) + '/' + v.length;
    $('estPos').setAttribute('aria-label', T('at', { a: at + 1, b: v.length }));
    $('estPrev').disabled = !at && !(w && step); $('estNext').disabled = last && !(w && step < ends());
    if (!w) return;
    [].forEach.call($('estSlide').querySelectorAll('[data-step]'), function (b) {
      var n = +b.dataset.step;
      b.parentNode.className = n < step ? 'gone' : n === step ? 'now' : '';
      if (n === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    var l = $('estSlide').querySelector('.now'), o = l.parentNode;
    o.scrollTop = l.offsetTop - o.offsetTop - (o.clientHeight - l.offsetHeight) / 2;
  }
  function ends() { return d.circuits[loop].legs.length; }
  function drive(n) { step = n; EstMap.drive($('estSlide').querySelector('.es-map'), n); mark(); }
  function go(by) {
    if (here() === 'walk' && step + by >= 0 && step + by <= ends()) return drive(step + by);
    if (at + by < 0 || at + by >= flat().length) return;
    at += by;
    if (by > 0 && here() === 'walk') step = 0; // เข้าหน้าเดินทางจากข้างหน้า = เริ่มที่สำนักงาน · ย้อนกลับมา = ค้างที่เดิม
    draw(by);
  }
  function picker() {
    var v = flat();
    $('estPick').innerHTML = pages.map(function (k) { return '<label class="check"><input type="checkbox" data-page="' + k + '"' + (off[k] ? '' : ' checked') + (v.length === 1 && v[0] === k ? ' disabled' : '') + '>' + T(k) + '</label>'; }).join('');
  }
  function togglePick(on) { $('estPick').hidden = !on; $('estPages').setAttribute('aria-expanded', String(on)); if (on) picker(); }

  function btn(id, icon, key) { return '<button type="button" class="btn ghost icon" id="' + id + '" aria-label="' + U.esc(T(key)) + '"' + (id === 'estPages' ? ' aria-expanded="false" aria-controls="estPick"' : '') + '>' + U.ic(icon) + '</button>'; }
  function build() {
    box = document.createElement('dialog'); box.id = 'estShow'; box.className = 'es-show';
    document.body.appendChild(box);
    box.addEventListener('close', function () {
      var f = document.fullscreenElement || document.webkitFullscreenElement;
      if (f) { var r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (r && r.catch) r.catch(function () {}); }
      box.innerHTML = '';
      $('estPresent').focus();
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'estPrev') go(-1); else if (b.id === 'estNext') go(1); else if (b.id === 'estExit') close(); else if (b.id === 'estPages') togglePick($('estPick').hidden);
      else if (b.dataset.step) drive(+b.dataset.step);
      else if (b.dataset.walk) { loop = +b.dataset.walk; step = 0; draw(); box.querySelector('[data-walk="' + loop + '"]').focus(); }
    });
    box.addEventListener('change', function (e) {
      var k = e.target.dataset.page, was = here(); if (!k) return;
      off[k] = !e.target.checked; at = flat().indexOf(was); if (at < 0) at = 0;
      draw(); picker(); $('estPick').querySelector('[data-page="' + k + '"]').focus();
    });
    box.addEventListener('keydown', function (e) {
      var n = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (n) { e.preventDefault(); go(n); }
    });
    box.addEventListener('touchstart', function (e) { touch = e.touches.length > 1 ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (!touch) return;
      var x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; touch = null;
      if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) go(x < 0 ? 1 : -1);
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { // Esc ตอนเต็มจอ เบราว์เซอร์ออกจากเต็มจออย่างเดียว
      document.addEventListener(n, function () { if (!(document.fullscreenElement || document.webkitFullscreenElement)) close(); });
    });
  }
  function use(j, parts) {
    U = parts;
    if (!job || job.id !== j.id) { off = {}; loop = 0; }
    job = j; d = j.data; P = C.price(d); at = step = 0;
    var way = d.circuits.length > 0, paid = P.exVat > 0;
    if (loop >= d.circuits.length) loop = 0;
    pages = ['cover'].concat(way ? 'sites' : [], paid ? 'price' : [], C.peak(d).max > 0 ? 'plan' : [], way ? 'walk' : [], paid ? 'sum' : []);
    if (!flat().length) off = {};
  }
  function sheets(j, parts) { // กระดาษกดเลือกวงไม่ได้: หนึ่งวง = หนึ่งหน้า · หน้าที่ปิดไว้ตอนนำเสนอไม่ออก
    use(j, parts);
    var keep = loop, out = [];
    paper = true;
    flat().forEach(function (k) {
      if (k !== 'walk') return out.push({ html: S[k](), loop: null });
      d.circuits.forEach(function (_, i) { loop = i; out.push({ html: S.walk(), loop: i }); });
    });
    paper = false; loop = keep;
    return out;
  }
  function open(j, parts) {
    if (!box) build();
    use(j, parts);
    box.setAttribute('aria-label', T('show'));
    box.innerHTML = '<div class="full"><div id="estSlide"></div><div class="pick" id="estPick" hidden></div><div class="ctl">' + btn('estPrev', 'chevron-left', 'prev') + '<span id="estPos" role="status"></span>' + btn('estNext', 'chevron-right', 'next') + btn('estPages', 'list-checks', 'pages') + btn('estExit', 'x', 'exit') + '</div></div>';
    box.showModal(); draw(1); $('estNext').focus();
    var f = box.firstChild, rq = f.requestFullscreen || f.webkitRequestFullscreen;
    if (rq) try { var r = rq.call(f); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  function close() { if (box && box.open) box.close(); }
  window.EstShow = { open: open, close: close, sheets: sheets };
})();
