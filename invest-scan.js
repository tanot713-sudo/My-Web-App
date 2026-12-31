/* ══════════════════════════════════════════════════════════════════
   Tanot — สแกนเนอร์ (แท็บ #scan ของ invest-stock.html) — ยุบรวมหน้าลงทุน ขั้น 7
   สแกน SET50 (50 ตัว) หรือหุ้นดังสหรัฐฯ (~45 ตัว) → ไฟจราจรจาก InvestCalc.analyzeSeries (สูตรเดียวกับหน้าหุ้น)
   ดึง series เต็มผ่าน InvestCore.series() (เขียนแคชชื่อเดิมครบทุกฟิลด์ — ไม่ทับข้อมูลหน้าหุ้นด้วยข้อมูลย่ออีกแล้ว) คลิกแถว → invest-stock.html?sym=X#th|#us
   หมายเหตุ: ตัวช่วยคิด ไม่ใช่คำแนะนำซื้อ
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var IC = window.InvestCore, Calc = window.InvestCalc;
  var $ = function (id) { return document.getElementById(id); };
  var SETS = {
    // SET50 รอบ 1 ม.ค.–30 มิ.ย. 2570 — ไฟล์ ตลท. SET50-SET100-H1-2027.pdf (ปรับปรุง 15 ธ.ค. 2026)
    th: ['ADVANC', 'AOT', 'AWC', 'BANPU', 'BBL', 'BCP', 'BDMS', 'BEM', 'BH', 'BJC',
      'CBG', 'CCET', 'CENTEL', 'COM7', 'CPALL', 'CPF', 'CPN', 'CRC', 'DELTA', 'EGCO',
      'GPSC', 'GULF', 'HMPRO', 'IRPC', 'IVL', 'KBANK', 'KCE', 'KKP', 'KTB', 'KTC',
      'MINT', 'MTC', 'OR', 'PTT', 'PTTEP', 'PTTGC', 'RATCH', 'SCB', 'SCC', 'SCGP',
      'SPRC', 'TCAP', 'TFG', 'THAI', 'TISCO', 'TOP', 'TRUE', 'TTB', 'TU', 'WHA'],
    us: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'NVDA', 'TSLA', 'AVGO', 'AMD', 'CRM',
      'JPM', 'BAC', 'V', 'MA', 'GS', 'MS', 'JNJ', 'UNH', 'PFE', 'ABBV', 'LLY',
      'PG', 'KO', 'PEP', 'WMT', 'COST', 'MCD', 'NKE', 'SBUX', 'HD', 'DIS', 'NFLX',
      'XOM', 'CVX', 'COP', 'BA', 'CAT', 'GE', 'UPS', 'HON']
  };
  var L = IC.i18n({
    th: { scanBtn: 'หาหุ้นน่าสนใจ', scanBtnStop: 'หยุด', greenOnlyLabel: 'เฉพาะน่าสนใจ', thSym: 'หุ้น', thLast: 'ราคา', thChg: '+/−', thPct: '%', thSig: 'สัญญาณ',
      scanNone: 'ไม่มีตัวที่น่าสนใจตอนนี้', restHead: 'ยังไม่ได้สแกน ({n})', showAll: 'ดูทั้งหมด ({n})', showLess: 'ย่อ', mkTh: 'SET50', mkUs: 'หุ้นดังสหรัฐฯ',
      scanDone: 'สแกนสำเร็จ {ok}/{total} ตัว · น่าสนใจ {green} ตัว (ไม่ใช่คำแนะนำซื้อ)', scanProgress: 'กำลังสแกน {idx}/{total} ({sym})…' },
    en: { scanBtn: 'Find interesting', scanBtnStop: 'Stop', greenOnlyLabel: 'Interesting only', thSym: 'Stock', thLast: 'Price', thChg: '+/−', thPct: '%', thSig: 'Signal',
      scanNone: 'Nothing interesting right now', restHead: 'Not scanned yet ({n})', showAll: 'Show all ({n})', showLess: 'Show less', mkTh: 'SET50', mkUs: 'US large caps',
      scanDone: 'Scanned {ok}/{total} · found {green} interesting (not a buy recommendation)', scanProgress: 'Scanning {idx}/{total} ({sym})…' }
  });
  var t = L.t;
  var inited = false, set = 'th', rows = {}, scanning = false, all = false, SHOW = 10;

  function suffix(s) { return s === 'th' ? '.BK' : ''; }
  function rankOf(l) { return l === 'green' ? 0 : l === 'yellow' ? 1 : l === 'red' ? 2 : 9; }
  function dataFromSeries(s) {
    if (!s || s.closes.length < 2) return null;
    var last = s.closes[s.closes.length - 1], prev = s.closes[s.closes.length - 2], light = '';
    if (s.closes.length >= 20) { try { light = Calc.analyzeSeries(s).light; } catch (e) {} }
    return { last: last, chg: last - prev, pct: prev ? (last - prev) / prev * 100 : 0, light: light };
  }
  function href(sym) { return 'invest-stock.html?sym=' + encodeURIComponent(sym) + '#' + set; }
  function fillRow(tr, sym, d) {
    if (!d) { tr.innerHTML = ''; tr.setAttribute('data-rank', 9); tr.setAttribute('data-light', ''); return; }
    var cls = d.chg >= 0 ? 'up' : 'dn', sign = d.chg >= 0 ? '+' : '−';
    tr.innerHTML = '<td class="c-sym"><a href="' + href(sym) + '">' + sym + '</a></td><td>' + IC.fmt(d.last) + '</td><td class="c-chg ' + cls + '">' + sign + IC.fmt(Math.abs(d.chg)) + '</td>' +
      '<td class="' + cls + '">' + sign + IC.fmt(Math.abs(d.pct), 2) + '%</td><td class="c-sig">' + (IC.signalHtml(d.light) || '–') + '</td>';
    tr.setAttribute('data-rank', d.light ? rankOf(d.light) : 3); tr.setAttribute('data-light', d.light || '');
  }
  function renderTable() {
    var body = $('scanBody'); body.innerHTML = ''; rows = {};
    SETS[set].forEach(function (sym) {
      var tr = document.createElement('tr'); tr.setAttribute('data-sym', sym);
      fillRow(tr, sym, dataFromSeries(IC.loadSeries(sym + suffix(set))));
      tr.addEventListener('click', function (e) { if (!e.target.closest('a')) location.href = href(sym); });
      body.appendChild(tr); rows[sym] = tr;
    });
    draw();
  }
  function sortTable() {
    var body = $('scanBody'), list = [].slice.call(body.querySelectorAll('tr'));
    list.sort(function (a, b) { var ra = +a.getAttribute('data-rank'), rb = +b.getAttribute('data-rank'); if (ra !== rb) return ra - rb; return a.getAttribute('data-sym') < b.getAttribute('data-sym') ? -1 : 1; });
    list.forEach(function (r) { body.appendChild(r); });
    return list;
  }
  /* แถวที่มีราคาแล้ว (น่าสนใจก่อน, 10 แถวแรก) · ตัวที่ยังไม่สแกนพับไว้เป็นรายชื่อ ไม่ใช่แถวขีดว่าง */
  function draw() {
    var go = $('greenOnly').checked, list = sortTable(), rest = [], n = 0, scanned = 0;
    list.forEach(function (tr) {
      if (tr.getAttribute('data-rank') === '9') { rest.push(tr.getAttribute('data-sym')); tr.hidden = true; return; }
      scanned++;
      var ok = !go || tr.getAttribute('data-light') === 'green'; if (ok) n++;
      tr.hidden = !ok || (!go && !all && n > SHOW);
    });
    $('scanWrap').hidden = !n; $('greenBox').hidden = !scanned; $('scanNone').hidden = !(go && scanned && !n);
    $('scanTools').hidden = !scanned && !$('scanStatus').textContent;
    $('scanAll').hidden = go || n <= SHOW; $('scanAll').textContent = all ? t('showLess') : t('showAll', { n: n }); $('scanAll').setAttribute('aria-expanded', String(all));
    $('scanRest').hidden = !rest.length; $('scanRestHead').textContent = t('restHead', { n: rest.length });
    $('scanRestBox').innerHTML = rest.map(function (sym) { return '<a class="chip" href="' + href(sym) + '">' + sym + '</a>'; }).join('');
  }
  /* เก็บเป็นฟังก์ชันเพื่อเขียนใหม่ตอนสลับภาษา */
  var said = null;
  function say(fn) { said = fn; $('scanStatus').textContent = fn ? fn() : ''; }
  function doScan() {
    if (scanning) { scanning = false; return; }
    var list = SETS[set], mine = set, idx = 0, ok = 0, green = 0;
    scanning = true; $('scanBtn').textContent = t('scanBtnStop');
    function fin() {
      scanning = false; $('scanBtn').textContent = t('scanBtn');
      say(function () { return t('scanDone', { ok: ok, total: list.length, green: green }); });
      if (mine === set) draw();
    }
    (function step() {
      if (!scanning || idx >= list.length || mine !== set) { fin(); return; }
      var sym = list[idx++];
      say(function () { return t('scanProgress', { idx: idx, total: list.length, sym: sym }); }); $('scanTools').hidden = false;
      IC.series(sym + suffix(set), { maxAge: 6 * 3600000 }).then(function (r) { return r.series; }, function () { return IC.loadSeries(sym + suffix(set)); }).then(function (s) {
        var d = dataFromSeries(s);
        if (d) { ok++; if (d.light === 'green') green++; if (rows[sym]) fillRow(rows[sym], sym, d); }
        if (idx % 5 === 0) draw();
        setTimeout(step, 150);
      });
    })();
  }
  function setMarket(m) {
    if (m === set && inited && $('scanBody').children.length) return;
    scanning = false; set = m;
    [].forEach.call($('scanSeg').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set') === m ? 'true' : 'false'); });
    $('scanBtn').textContent = t('scanBtn'); say(null); all = false;
    renderTable();
  }
  /* key = 'th' | 'us' — ตลาดที่เลือกตอนเปิดแท็บ (จำค่าเดิมถ้าไม่ส่ง) */
  function init(key) {
    if (!inited) {
      inited = true;
      L.apply($('panelScan'));
      $('scanBtn').addEventListener('click', doScan);
      $('greenOnly').addEventListener('change', draw);
      $('scanAll').addEventListener('click', function () { all = !all; draw(); });
      $('scanSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setMarket(b.getAttribute('data-set')); });
      IC.onLang(function () { L.apply($('panelScan')); $('scanBtn').textContent = t(scanning ? 'scanBtnStop' : 'scanBtn'); say(said); renderTable(); });
      if (window.TanotData && window.TanotData.onChange) window.TanotData.onChange(function () { if (!scanning && !$('panelScan').hidden) renderTable(); });
    }
    setMarket(key || set);
  }
  window.InvestScan = { init: init, SETS: SETS };
})();
