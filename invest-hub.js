/* ══════════════════════════════════════════════════════════════════
   Tanot — การลงทุน · สมุดลงทุน (invest.html) — docs/invest-redesign.md รอบ 1 (เดิม: หน้าภาพรวม)
   • 4 หมวดในหน้าเดียวตาม hash: #port (ค่าเริ่ม) #find #plan #log — รายการของ 3 หมวดหลังมาจาก InvestCore.rooms · #find โหลดราคา/ข่าวเมื่อเปิดครั้งแรก
   • มูลค่า = InvestCalc.netWorth จากคีย์ผู้ใช้เดิมทุกตัว (อ่านผ่าน TanotData.read เท่านั้น) — ไม่นับพอร์ตจำลอง, ไม่เดาอัตราแลกเปลี่ยน
   • "วันนี้" = InvestCalc.dayBook ตัวเดียวกับการ์ดหน้าแรกของเว็บ · ตัวที่ไม่มีราคารายวันแสดง — และบอกจำนวนที่ไม่รวม
   • กราฟ = snapshot วันละแถวใน tanot:invest:networth (เขียนด้วย TanotData.update แบบเดียวกับหน้าวันนี้) สีจาก OmeChartTheme วาดใหม่ตอนเปลี่ยนธีม
   • คีย์ tanot:invest:hub:watch:* (รายการตลาด) คงเดิม · tanot:invest:hub:history (มีเงินสมมติปน) ไม่อ่าน ไม่ลบ
   หมายเหตุ: ตัวช่วยคิด ไม่ใช่คำแนะนำการลงทุน
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var IC = window.InvestCore, Calc = window.InvestCalc, TD = window.TanotData;
  var $ = function (id) { return document.getElementById(id); };
  var esc = IC.esc;
  var NW_KEY = 'tanot:invest:networth';
  var KEYS = ['thstock', 'globalstock', 'btc', 'gold', 'thaifund', 'spfund', 'govbond', 'gsblottery', 'baaclottery'];

  var L = IC.i18n({
    th: {
      heroTitle: 'สมุดลงทุน', refreshBtn: 'รีเฟรชราคา',
      dayToday: 'วันนี้', dayOn: '{d}', dayMixed: 'รอบล่าสุด', plAll: 'กำไรสะสม', uncounted: 'ไม่รวม {n} รายการที่ไม่มีราคารายวัน',
      kValueEmpty: 'ยังไม่มีสินทรัพย์ลงทุน', kChangeSub: '30 วัน {p}', kCount: '{n} รายการ', kMatured: 'ครบกำหนดแล้ว {n} (ไม่นับ)',
      warnNoFx: 'ไม่รวมสินทรัพย์ USD (ยังไม่มีอัตราแลกเปลี่ยน)', warnStale: 'ราคา ณ {d}',
      chartTitle: 'มูลค่าย้อนหลัง', range30d: '30 วัน', range90d: '90 วัน', range1y: '1 ปี', rangeAll: 'ทั้งหมด', chartEmpty: 'ยังมีข้อมูลไม่ถึง 2 วัน',
      assetsTitle: 'รายการ', assetsEmpty: 'ยังไม่มีสินทรัพย์ลงทุน', clsEmpty: 'ยังไม่มีรายการในหมวดนี้', addRow: 'ลงรายการซื้อ',
      colAria: 'ตัวเลขใต้มูลค่า', colDay: 'วันนี้', colPl: 'กำไร', colShare: 'สัดส่วน',
      idxAria: 'ชนิดสินทรัพย์', idxAll: 'ทั้งหมด', idxStock: 'หุ้น', idxFund: 'กองทุน', idxGold: 'ทอง คริปโต', idxFixed: 'พันธบัตร สลาก',
      buyGsb: 'สลากออมสิน', buyBaac: 'สลาก ธ.ก.ส.', buyBond: 'พันธบัตร',
      srcManual: 'กรอกเอง', srcCost: 'ราคาทุน', srcAsOf: 'ณ {d}', noFxCell: 'ไม่มีอัตรา',
      marketTitle: 'ตลาด', marketLive: '{live}/{n} ราคาล่าสุด', marketNoLive: 'ยังดึงราคาไม่ได้ — แสดงจากแคชหรือรอใหม่ภายหลัง',
      groupThai: 'หุ้นไทย', groupGlobal: 'หุ้นต่างประเทศ & Bitcoin', groupCommod: 'โภคภัณฑ์',
      gearLabel: 'เลือกสัญลักษณ์ที่แสดง', tickerEmpty: 'ยังไม่ได้เลือกสัญลักษณ์',
      gpExtraPh: 'เพิ่มเอง เช่น KTB, OR (คั่นด้วยจุลภาค)', gpSave: 'บันทึก', gpReset: 'ใช้ค่าเริ่มต้น',
      allocTitle: 'สัดส่วนตามประเภท', allocEmpty: 'ยังไม่มีข้อมูลสัดส่วน',
      newsTitle: 'ข่าวหุ้นล่าสุด', newsSeeAll: 'ดูทั้งหมด', newsLoading: 'กำลังโหลดข่าว…', newsError: 'ดึงข่าวไม่ได้ตอนนี้ — ลองใหม่ภายหลัง',
      fngTitle: 'ดัชนีความกลัว-โลภ (คริปโต)', fngLoading: 'กำลังโหลด…', fngError: 'ดึงข้อมูลไม่ได้ตอนนี้', fngCached: 'ค่าที่บันทึกไว้',
      fngExtremeFear: 'กลัวสุดขีด', fngFear: 'กลัว', fngNeutral: 'เป็นกลาง', fngGreed: 'โลภ', fngExtremeGreed: 'โลภสุดขีด',
      unitBaht: 'บาททองคำ', unitUnit: 'หน่วย', unitShare: 'หุ้น',
      candSET: 'ดัชนี SET', candADVANC: 'ADVANC (AIS)', candPTT: 'PTT', candCPALL: 'CPALL (7-Eleven)', candDELTA: 'DELTA', candBDMS: 'BDMS (รพ.กรุงเทพ)',
      candKBANK: 'KBANK', candSCB: 'SCB', candAOT: 'AOT (สนามบิน)', candBBL: 'BBL', candSCC: 'SCC (ปูนซิเมนต์ไทย)', candTRUE: 'TRUE',
      candGULF: 'GULF', candBANPU: 'BANPU', candIVL: 'IVL', candTOP: 'TOP', candPTTEP: 'PTTEP', candCPF: 'CPF', candBH: 'BH (รพ.บำรุงราษฎร์)', candHMPRO: 'HMPRO',
      candAAPL: 'Apple', candMSFT: 'Microsoft', candGOOGL: 'Google (Alphabet)', candAMZN: 'Amazon', candNVDA: 'NVIDIA', candMETA: 'Meta', candTSLA: 'Tesla',
      'candBTC-USD': 'Bitcoin', 'candETH-USD': 'Ethereum',
      'candGC=F': 'ทองคำ', 'candSI=F': 'เงิน (Silver)', 'candCL=F': 'น้ำมัน WTI', 'candBZ=F': 'น้ำมันดิบ Brent', 'candNG=F': 'ก๊าซธรรมชาติ',
      'candHG=F': 'ทองแดง', 'candHRC=F': 'เหล็ก (HRC)', 'candSB=F': 'น้ำตาลทราย', 'candKC=F': 'กาแฟ', 'candZR=F': 'ข้าว (Rough Rice)', 'candDX-Y.NYB': 'ดัชนีดอลลาร์'
    },
    en: {
      heroTitle: 'Investment book', refreshBtn: 'Refresh prices',
      dayToday: 'Today', dayOn: '{d}', dayMixed: 'Latest session', plAll: 'Total gain', uncounted: 'Leaves out {n} holdings with no daily price',
      kValueEmpty: 'No investment assets yet', kChangeSub: '30 days {p}', kCount: '{n} holdings', kMatured: '{n} matured (not counted)',
      warnNoFx: 'USD assets excluded (no exchange rate yet)', warnStale: 'Prices as of {d}',
      chartTitle: 'Value over time', range30d: '30 days', range90d: '90 days', range1y: '1 year', rangeAll: 'All', chartEmpty: 'Less than 2 days of data so far',
      assetsTitle: 'Holdings', assetsEmpty: 'No investment assets yet', clsEmpty: 'Nothing in this section yet', addRow: 'Record a purchase',
      colAria: 'Figure under the value', colDay: 'Today', colPl: 'Gain', colShare: 'Share',
      idxAria: 'Asset type', idxAll: 'All', idxStock: 'Stocks', idxFund: 'Funds', idxGold: 'Gold, crypto', idxFixed: 'Bonds, lottery',
      buyGsb: 'GSB lottery', buyBaac: 'BAAC lottery', buyBond: 'Bonds',
      srcManual: 'Manual', srcCost: 'At cost', srcAsOf: 'as of {d}', noFxCell: 'No rate',
      marketTitle: 'Market', marketLive: '{live}/{n} latest prices', marketNoLive: 'Couldn’t fetch prices yet — showing cache, try again later',
      groupThai: 'Thai Stocks', groupGlobal: 'Global Stocks & Bitcoin', groupCommod: 'Commodities',
      gearLabel: 'Choose symbols to show', tickerEmpty: 'No symbols selected',
      gpExtraPh: 'Add your own, e.g. KTB, OR (comma-separated)', gpSave: 'Save', gpReset: 'Reset to default',
      allocTitle: 'Allocation by type', allocEmpty: 'No allocation data yet',
      newsTitle: 'Latest Stock News', newsSeeAll: 'See all', newsLoading: 'Loading news…', newsError: 'Couldn’t fetch news right now — try again later',
      fngTitle: 'Fear & Greed Index (Crypto)', fngLoading: 'Loading…', fngError: 'Couldn’t fetch data right now', fngCached: 'Cached value',
      fngExtremeFear: 'Extreme Fear', fngFear: 'Fear', fngNeutral: 'Neutral', fngGreed: 'Greed', fngExtremeGreed: 'Extreme Greed',
      unitBaht: 'baht-gold', unitUnit: 'units', unitShare: 'shares',
      candSET: 'SET Index', candADVANC: 'ADVANC (AIS)', candPTT: 'PTT', candCPALL: 'CPALL (7-Eleven)', candDELTA: 'DELTA', candBDMS: 'BDMS (Bangkok Hospital)',
      candKBANK: 'KBANK', candSCB: 'SCB', candAOT: 'AOT (Airports of Thailand)', candBBL: 'BBL', candSCC: 'SCC (Siam Cement)', candTRUE: 'TRUE',
      candGULF: 'GULF', candBANPU: 'BANPU', candIVL: 'IVL', candTOP: 'TOP', candPTTEP: 'PTTEP', candCPF: 'CPF', candBH: 'BH (Bumrungrad Hospital)', candHMPRO: 'HMPRO',
      candAAPL: 'Apple', candMSFT: 'Microsoft', candGOOGL: 'Google (Alphabet)', candAMZN: 'Amazon', candNVDA: 'NVIDIA', candMETA: 'Meta', candTSLA: 'Tesla',
      'candBTC-USD': 'Bitcoin', 'candETH-USD': 'Ethereum',
      'candGC=F': 'Gold', 'candSI=F': 'Silver', 'candCL=F': 'WTI Crude Oil', 'candBZ=F': 'Brent Crude Oil', 'candNG=F': 'Natural Gas',
      'candHG=F': 'Copper', 'candHRC=F': 'Steel (HRC)', 'candSB=F': 'Sugar', 'candKC=F': 'Coffee', 'candZR=F': 'Rough Rice', 'candDX-Y.NYB': 'Dollar Index'
    }
  });
  var t = L.t;

  function rd(k, d) { return TD && TD.read ? TD.read(k, d) : (IC.lsJson(k) == null ? d : IC.lsJson(k)); }
  function lang() { return IC.getLang(); }
  function baht(n) { return (n < 0 ? '−฿' : '฿') + Math.abs(n).toLocaleString('th-TH', { maximumFractionDigits: 0 }); }
  function pctText(p, d) { return (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(d == null ? 1 : d) + '%'; }
  function dateShort(ts) { return IC.date(new Date(ts), { day: 'numeric', month: 'short' }); }
  function readData() {
    var data = {};
    KEYS.forEach(function (k) { var v = rd('tanot:invest:' + k, []); data[k] = Array.isArray(v) ? v : []; });
    return data;
  }

  /* ── คำนวณ + snapshot ── */
  var cur = null; /* ผล netWorth ล่าสุด */
  function compute() {
    var data = readData(), now = Date.now();
    var prices = Calc.collectPrices(function (k) { return rd(k, null); }, data);
    var nw = Calc.netWorth(data, prices, prices.fx, now);
    return { data: data, prices: prices, nw: nw, day: Calc.dayBook(data, prices, nw, now), now: now };
  }
  function writeSnapshot(nw, now) {
    var row = Calc.snapshotRow(nw, now), list = rd(NW_KEY, []);
    if (!Array.isArray(list)) list = [];
    var prev = null; list.forEach(function (r) { if (r && r.d === row.d) prev = r; });
    if (!Calc.shouldWriteSnapshot(prev, row, now)) return list;
    return TD.update(NW_KEY, function (c) {
      c = Array.isArray(c) ? c : [];
      var hit = -1; c.forEach(function (r, i) { if (r && r.d === row.d) hit = i; });
      if (hit >= 0) c[hit] = row; else c.push(row);
      return c;
    });
  }

  /* ── ปก: ยอดรวม วันนี้ กำไรสะสม + ป้ายเตือน ── */
  function signed(v) { return (Math.round(v) > 0 ? '+' : '') + baht(Math.round(v)); }
  function dir(v) { return Math.round(v) > 0 ? 'up' : Math.round(v) < 0 ? 'dn' : ''; }
  function dayName(d) { return d.when === 'today' || !d.when ? t('dayToday') : d.when === 'mixed' ? t('dayMixed') : t('dayOn', { d: dateShort(new Date(d.when + 'T12:00:00').getTime()) }); }
  function renderCover(c) {
    var nw = c.nw, d = c.day, has = nw.rows.length > 0;
    $('kValue').textContent = has ? baht(nw.total) : '฿0';
    $('kDay').innerHTML = has ? esc(dayName(d)) + ' ' + (d.n ? '<b class="' + dir(d.pl) + '">' + signed(d.pl) + '</b>' : '<b>—</b>') : esc(t('kValueEmpty'));
    $('kPl').innerHTML = has && nw.cost > 0 ? esc(t('plAll')) + ' <b class="' + dir(nw.pl) + '">' + signed(nw.pl) + (isFinite(nw.plPct) ? ' (' + pctText(nw.plPct, 2) + ')' : '') + '</b>' : '';
    $('kDaySub').textContent = has && d.n && d.un ? t('uncounted', { n: d.un }) : '';
    $('kCount').textContent = has || nw.maturedCount ? [has ? t('kCount', { n: nw.rows.length }) : '', nw.maturedCount ? t('kMatured', { n: nw.maturedCount }) : ''].filter(Boolean).join(' · ') : '';
    var cutoff = Calc.thaiDate(c.now - 30 * 86400000), base = null;
    (Array.isArray(c.hist) ? c.hist : []).forEach(function (r) { if (r && typeof r.d === 'string' && r.d <= cutoff && r.v > 0 && (!base || r.d > base.d)) base = r; });
    var p = base && nw.n > 0 ? (nw.total / base.v - 1) * 100 : null;
    $('kChange').innerHTML = p == null ? '' : t('kChangeSub', { p: '<b class="' + (p >= 0 ? 'up' : 'dn') + '">' + pctText(p, 1) + '</b>' });
    var warn = [];
    if (nw.missingFx) warn.push('<span class="badge warn" data-i="nofx">' + esc(t('warnNoFx')) + '</span>');
    if (nw.stale) {
      var old = nw.rows.filter(function (r) { return r.stale && r.priceTs; }).sort(function (a, b) { return a.priceTs - b.priceTs; })[0];
      if (old) warn.push('<span class="badge warn" data-i="stale">' + esc(t('warnStale', { d: dateShort(old.priceTs) })) + '</span>');
    }
    $('warnRow').innerHTML = warn.join(''); $('warnRow').hidden = !warn.length;
  }

  /* ── รายการ: แยกตามชนิด มีผลรวมย่อย แตะแถว = หน้าของตัวนั้น · ตัวเลขบรรทัดสองเลือกได้ วันนี้/กำไร/สัดส่วน ── */
  var IDX = [['all', 'idxAll', null], ['stock', 'idxStock', ['stockTh', 'stockUs']], ['fund', 'idxFund', ['fundTh', 'fundGlobal']], ['gold', 'idxGold', ['gold', 'crypto']], ['fixed', 'idxFixed', ['bond', 'savingsLottery']]];
  var CLS_PAGE = { stockTh: 'invest-stock.html#th', stockUs: 'invest-stock.html#us', crypto: 'invest-bitcoin.html', gold: 'invest-gold.html#gold', fundTh: 'invest-fund.html#th', fundGlobal: 'invest-fund.html#global', bond: 'invest-gov-bond.html', savingsLottery: 'invest-lottery.html#gsb' };
  var BUY = [['stockTh', 'invest-stock.html#th'], ['stockUs', 'invest-stock.html#us'], ['fundTh', 'invest-fund.html?go=logTitle#th'], ['fundGlobal', 'invest-fund.html?go=logTitle#global'], ['gold', 'invest-gold.html?go=logTitle#gold'], ['crypto', 'invest-bitcoin.html?go=pfTitle'],
    ['buyBond', 'invest-gov-bond.html?go=lgTitle'], ['buyGsb', 'invest-lottery.html?go=lgTitle#gsb'], ['buyBaac', 'invest-lottery.html?go=lgTitle#baac']];
  var idx = 'all';
  function col() { var c = IC.ui.get().hubCol; return c === 'pl' || c === 'share' ? c : 'day'; }
  function metaText(r) {
    var u = { gold: 'unitBaht', stockTh: 'unitShare', stockUs: 'unitShare', fundTh: 'unitUnit', fundGlobal: 'unitUnit', savingsLottery: 'unitUnit' }[r.cls];
    var qty = r.cls === 'bond' || !(r.qty > 0) ? '' : r.qty.toLocaleString('th-TH', { maximumFractionDigits: r.cls === 'crypto' || r.cls === 'gold' ? 4 : 2 }) + (u ? ' ' + t(u) : r.cls === 'crypto' ? ' BTC' : '');
    var src = r.src === 'manual' ? t('srcManual') : r.src === 'cost' ? t('srcCost') : r.stale && r.priceTs ? t('srcAsOf', { d: dateShort(r.priceTs) }) : '';
    return [qty, src].filter(Boolean).join(' · ');
  }
  function figure(c, r, i) {
    var k = col(), v = null;
    if (k === 'share') return { x: r.valueThb != null && c.nw.total > 0 ? (r.valueThb / c.nw.total * 100).toFixed(1) + '%' : '—', c: '' };
    if (k === 'day') v = c.day.rows[i] && c.day.rows[i].pl;
    else if (r.valueThb != null && r.costThb > 0 && !r.noCost && r.src !== 'cost') { v = r.valueThb - r.costThb; return { x: signed(v) + ' (' + pctText(v / r.costThb * 100, 1) + ')', c: dir(v) }; }
    return v == null ? { x: '—', c: '' } : { x: signed(v), c: dir(v) };
  }
  function renderAssets(c) {
    var nw = c.nw, want = IDX.filter(function (x) { return x[0] === idx; })[0][2], html = '';
    $('clsIdx').innerHTML = IDX.map(function (x) { return '<button type="button" class="chip" data-idx="' + x[0] + '" aria-pressed="' + (x[0] === idx) + '">' + esc(t(x[1])) + '</button>'; }).join('');
    [].forEach.call($('colSeg').children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-c') === col() ? 'true' : 'false'); });
    $('addPick').innerHTML = BUY.map(function (b) { return '<a class="btn" href="' + b[1] + '">' + esc(/^buy/.test(b[0]) ? t(b[0]) : Calc.classLabel(b[0], lang())) + '</a>'; }).join('');
    Calc.CLASSES.forEach(function (k) {
      if (want && want.indexOf(k) < 0) return;
      var rows = nw.rows.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) { return x.r.cls === k; }).sort(function (a, b) { return (b.r.valueThb || 0) - (a.r.valueThb || 0); });
      if (!rows.length) return;
      html += '<h2 class="iv-sec"><a href="' + CLS_PAGE[k] + '">' + '<span>' + esc(Calc.classLabel(k, lang())) + '</span><span class="n">' + (nw.byClass[k].n ? baht(nw.byClass[k].value) : '—') + '</span></a></h2>' + rows.map(function (x) {
        var r = x.r, f = figure(c, r, x.i), nm = Calc.rowLabel(r, lang());
        return '<a class="iv-row" href="' + esc(r.href) + '"><span class="nm" title="' + esc(nm) + '">' + esc(nm) + '</span><span class="v">' + (r.valueThb == null ? esc(t('noFxCell')) : baht(r.valueThb)) + '</span><span class="m">' + esc(metaText(r)) + '</span><span class="d ' + f.c + '">' + f.x + '</span></a>';
      }).join('');
    });
    $('assetsBody').innerHTML = html || '<p class="empty-hint">' + esc(t(nw.rows.length ? 'clsEmpty' : 'assetsEmpty')) + '</p>';
  }

  /* ── สัดส่วนตามประเภท (donut SVG สีจาก OmeChartTheme ตามลำดับ chart-1..8) ── */
  function renderAlloc(c) {
    var body = $('allocBody'), nw = c.nw;
    var parts = Calc.CLASSES.filter(function (k) { return nw.byClass[k].value > 0; });
    if (!parts.length || !(nw.total > 0)) { body.innerHTML = '<p class="empty-hint">' + esc(t('allocEmpty')) + '</p>'; return; }
    var C = window.OmeChartTheme.get(), R = 15.9155, off = 0;
    var arcs = parts.map(function (k) {
      var p = nw.byClass[k].value / nw.total * 100, s = '<circle cx="18" cy="18" r="' + R + '" fill="none" stroke="' + C.series[Calc.CLASSES.indexOf(k)] + '" stroke-width="6" stroke-dasharray="' + p.toFixed(3) + ' ' + (100 - p).toFixed(3) + '" stroke-dashoffset="' + (-off).toFixed(3) + '" transform="rotate(-90 18 18)"/>';
      off += p; return s;
    }).join('');
    var rows = parts.map(function (k) {
      return '<div class="allocrow"><span class="k"><i style="background:' + C.series[Calc.CLASSES.indexOf(k)] + '"></i>' + esc(Calc.classLabel(k, lang())) + '</span><span class="v">' + (nw.byClass[k].value / nw.total * 100).toFixed(1) + '%</span></div>';
    }).join('');
    body.innerHTML = '<div class="alloc"><svg viewBox="0 0 36 36" role="img" aria-label="' + esc(t('allocTitle')) + '">' + arcs + '</svg><div>' + rows + '</div></div>';
  }

  /* ── กราฟ snapshot ── */
  var RANGE_DAYS = { '30d': 30, '90d': 90, '1y': 365 };
  function renderChart(c) {
    var body = $('chartBody'), range = IC.ui.get().chartRange || '90d';
    [].forEach.call($('rangeSeg').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-r') === range ? 'true' : 'false'); });
    var hist = (Array.isArray(c.hist) ? c.hist : []).filter(function (r) { return r && typeof r.d === 'string' && isFinite(r.v); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (RANGE_DAYS[range]) { var cutoff = Calc.thaiDate(c.now - RANGE_DAYS[range] * 86400000); hist = hist.filter(function (r) { return r.d >= cutoff; }); }
    if (hist.length < 2) { body.innerHTML = '<p class="empty-hint">' + esc(t('chartEmpty')) + '</p>'; return; }
    var vals = hist.map(function (h) { return h.v; }), min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var rg = Math.max(1e-6, max - min), w = 620, h = 190, pad = 4, C = window.OmeChartTheme.get();
    var pts = hist.map(function (x, i) { return (pad + i / (hist.length - 1) * (w - pad * 2)).toFixed(1) + ',' + (pad + (1 - (x.v - min) / rg) * (h - pad * 2)).toFixed(1); });
    var first = hist[0], last = hist[hist.length - 1], day = function (r) { return esc(dateShort(new Date(r.d + 'T12:00:00').getTime())); };
    body.innerHTML = '<div class="chartwrap"><div><span>' + baht(max) + '</span></div><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(t('chartTitle')) + '">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + C.accent + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><div><span>' + baht(min) + '</span></div><div><span>' + day(first) + '</span><span>' + day(last) + '</span></div></div>';
  }

  function renderAll() {
    var c = compute();
    c.hist = c.nw.rows.length ? writeSnapshot(c.nw, c.now) : rd(NW_KEY, []);
    cur = c;
    renderCover(c); renderAssets(c); renderAlloc(c); renderChart(c);
  }

  /* ── ตลาด 3 กลุ่ม (คงคีย์ hub:watch:*) ── */
  var GROUPS = {
    thai: { defaultSyms: ['SET', 'ADVANC', 'PTT', 'CPALL', 'DELTA', 'BDMS'], allowCustom: true,
      candidates: ['SET', 'ADVANC', 'PTT', 'CPALL', 'DELTA', 'BDMS', 'KBANK', 'SCB', 'AOT', 'BBL', 'SCC', 'TRUE', 'GULF', 'BANPU', 'IVL', 'TOP', 'PTTEP', 'CPF', 'BH', 'HMPRO'] },
    global: { defaultSyms: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'BTC-USD'], candidates: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BTC-USD', 'ETH-USD'] },
    commod: { defaultSyms: ['GC=F', 'SI=F', 'CL=F', 'NG=F', 'HRC=F', 'HG=F'], candidates: ['GC=F', 'SI=F', 'CL=F', 'BZ=F', 'NG=F', 'HG=F', 'HRC=F', 'SB=F', 'KC=F', 'ZR=F', 'DX-Y.NYB'] }
  };
  function watchKey(g) { return 'tanot:invest:hub:watch:' + g; }
  function loadWatch(g) { var v = IC.lsJson(watchKey(g)); return (Array.isArray(v) && v.length) ? v : null; }
  function heldThai() { return readData().thstock.map(function (r) { return String(r.sym || '').toUpperCase(); }).filter(Boolean).filter(function (s, i, a) { return a.indexOf(s) === i; }); }
  function groupSyms(g) {
    var custom = loadWatch(g);
    if (custom) return custom;
    if (g === 'thai') { var out = heldThai().slice(0, 6); GROUPS.thai.defaultSyms.forEach(function (s) { if (out.length < 6 && out.indexOf(s) < 0) out.push(s); }); return out; }
    return GROUPS[g].defaultSyms;
  }
  function yahooOf(g, s) { return g === 'thai' ? (s === 'SET' ? '^SET.BK' : s + '.BK') : s; }
  function hrefOf(g, s) {
    if (g === 'thai') return s === 'SET' ? null : 'invest-stock.html?sym=' + encodeURIComponent(s) + '#th';
    if (g === 'global') return /^(BTC|ETH)-USD$/.test(s) ? (s === 'BTC-USD' ? 'invest-bitcoin.html' : null) : 'invest-stock.html?sym=' + encodeURIComponent(s) + '#us';
    return s === 'GC=F' ? 'invest-gold.html#gold' : 'invest-gold.html#markets';
  }
  var quotes = { thai: {}, global: {}, commod: {} };
  function renderMarketGroup(g) {
    var syms = groupSyms(g), grid = $('mkGrid-' + g);
    grid.innerHTML = syms.length ? syms.map(function (s) {
      var q = quotes[g][s], href = hrefOf(g, s), chg = q && isFinite(q.prev) && q.prev ? (q.price / q.prev - 1) * 100 : NaN;
      var inner = '<b>' + esc(/=F$|^DX-Y/.test(s) ? t('cand' + s) : s) + '</b><span class="px">' + (q ? q.price.toLocaleString('th-TH', { maximumFractionDigits: 2 }) : '—') + '</span><span class="chg ' + (isFinite(chg) ? (chg >= 0 ? 'up' : 'dn') : '') + '">' + (isFinite(chg) ? pctText(chg, 2) : '—') + '</span>';
      return href ? '<a class="ticker" href="' + esc(href) + '">' + inner + '</a>' : '<div class="ticker">' + inner + '</div>';
    }).join('') : '<p class="empty-hint">' + esc(t('tickerEmpty')) + '</p>';
    if (g === 'thai') {
      var live = syms.filter(function (s) { return quotes.thai[s]; }).length;
      $('tkStatus').textContent = live ? t('marketLive', { live: live, n: syms.length }) : t('marketNoLive');
    }
  }
  function loadMarketGroup(g, force) {
    var syms = groupSyms(g);
    return IC.sequence(syms, function (s) {
      return IC.quote(yahooOf(g, s), { force: force }).then(function (q) { quotes[g][s] = q; renderMarketGroup(g); });
    }, 260).then(function () { renderMarketGroup(g); });
  }
  function loadAllMarkets(force) { return Promise.all(['thai', 'global', 'commod'].map(function (g) { return loadMarketGroup(g, force); })); }

  [].forEach.call(document.querySelectorAll('.gear-btn'), function (btn) {
    var g = btn.getAttribute('data-group'), panel = $('gearPanel-' + g), meta = GROUPS[g];
    btn.addEventListener('click', function () {
      var open = panel.hidden;
      [].forEach.call(document.querySelectorAll('.gear-panel'), function (p) { p.hidden = true; });
      if (!open) return;
      panel.hidden = false;
      var current = groupSyms(g), extra = current.filter(function (s) { return meta.candidates.indexOf(s) < 0; });
      panel.innerHTML = '<div class="gp-check-grid">' + meta.candidates.map(function (s) {
        var on = current.indexOf(s) >= 0;
        return '<label class="gp-check' + (on ? ' on' : '') + '"><input type="checkbox" value="' + esc(s) + '"' + (on ? ' checked' : '') + '> ' + esc(t('cand' + s)) + '</label>';
      }).join('') + '</div>' +
        (meta.allowCustom ? '<input type="text" class="input gp-extra" value="' + esc(extra.join(', ')) + '" placeholder="' + esc(t('gpExtraPh')) + '" spellcheck="false">' : '') +
        '<div class="gp-actions"><button type="button" class="btn primary sm gp-save">' + esc(t('gpSave')) + '</button><button type="button" class="btn ghost sm gp-reset">' + esc(t('gpReset')) + '</button></div>';
      [].forEach.call(panel.querySelectorAll('.gp-check input'), function (c) { c.addEventListener('change', function () { c.closest('.gp-check').classList.toggle('on', c.checked); }); });
      panel.querySelector('.gp-save').addEventListener('click', function () {
        var checked = [].map.call(panel.querySelectorAll('.gp-check input:checked'), function (c) { return c.value; });
        var ex = panel.querySelector('.gp-extra'), extraSyms = ex ? ex.value.split(',').map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean) : [];
        var syms = checked.concat(extraSyms.filter(function (s) { return checked.indexOf(s) < 0; }));
        if (syms.length) IC.lsSet(watchKey(g), syms); else { try { localStorage.removeItem(watchKey(g)); } catch (e) {} }
        panel.hidden = true; renderMarketGroup(g); loadMarketGroup(g);
      });
      panel.querySelector('.gp-reset').addEventListener('click', function () { try { localStorage.removeItem(watchKey(g)); } catch (e) {} panel.hidden = true; renderMarketGroup(g); loadMarketGroup(g); });
    });
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('.gear-btn, .gear-panel')) return;
    [].forEach.call(document.querySelectorAll('.gear-panel'), function (p) { p.hidden = true; });
  });

  /* ── ข่าว 3 ข่าว + กลัว-โลภ ── */
  var NEWS_QUERY = 'ตลาดหุ้นไทย OR SET Index', newsFailed = false, lastFng = null;
  function renderNews(items) { $('newsBody').innerHTML = items.map(function (n) { return '<div class="newsitem"><a href="' + esc(n.link) + '" target="_blank" rel="noopener">' + esc(n.title) + '</a></div>'; }).join(''); }
  function renderNewsError() { $('newsBody').innerHTML = '<div class="newsitem"><span>' + esc(t('newsError')) + '</span></div>'; }
  function loadNews() { IC.news(NEWS_QUERY, { limit: 3 }).then(function (r) { newsFailed = false; renderNews(r.items); }, function () { newsFailed = true; renderNewsError(); }); }
  var FNG_KEY = { 'Extreme Fear': 'fngExtremeFear', 'Fear': 'fngFear', 'Neutral': 'fngNeutral', 'Greed': 'fngGreed', 'Extreme Greed': 'fngExtremeGreed' };
  function renderFng(f) {
    lastFng = f;
    $('fngNum').textContent = f.value;
    $('fngLabel').textContent = t(FNG_KEY[f.classification] || 'fngNeutral') + ' (' + f.value + '/100)';
    $('fngMarker').style.left = Math.max(0, Math.min(100, f.value)) + '%';
    var b = $('fngBadge'); if (f.stale) { b.style.display = 'inline'; b.textContent = t('fngCached'); } else b.style.display = 'none';
  }
  function loadFng() { IC.fng().then(renderFng, function () { $('fngLabel').textContent = t('fngError'); }); }

  /* ── รีเฟรชราคาของทุกสินทรัพย์ที่ถือ + FX + ทองไทย แล้ววาดใหม่ (+ snapshot) ── */
  function heldSymbols() {
    var d = readData(), out = [];
    d.thstock.forEach(function (r) { if (r && r.sym) out.push(String(r.sym).toUpperCase() + '.BK'); });
    d.globalstock.forEach(function (r) { if (r && r.sym) out.push(String(r.sym).toUpperCase()); });
    if (d.btc.length) out.push('BTC-USD');
    return out.filter(function (s, i, a) { return a.indexOf(s) === i; });
  }
  function refreshPrices(force) {
    var d = readData(), syms = heldSymbols();
    var jobs = [IC.sequence(syms, function (s) { return IC.quote(s, { force: force }); }, 260)];
    jobs.push(IC.fx('USD', { force: force }).catch(function () {}));
    if (d.gold.length) jobs.push(IC.thaiGold({ force: force }).catch(function () {}));
    return Promise.all(jobs).then(renderAll, renderAll);
  }

  [].forEach.call($('rangeSeg').querySelectorAll('button'), function (b) {
    b.addEventListener('click', function () { IC.ui.set({ chartRange: b.getAttribute('data-r') }); if (cur) renderChart(cur); });
  });
  $('refreshBtn').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    Promise.all([refreshPrices(true), found ? loadAllMarkets(true) : null]).then(function () { btn.disabled = false; }, function () { btn.disabled = false; });
  });

  $('clsIdx').addEventListener('click', function (e) {
    var b = e.target.closest('[data-idx]'); if (!b || !cur) return;
    idx = b.getAttribute('data-idx'); renderAssets(cur); $('clsIdx').querySelector('[data-idx="' + idx + '"]').focus();
  });
  $('colSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b && cur) { IC.ui.set({ hubCol: b.getAttribute('data-c') }); renderAssets(cur); } });

  /* ── 4 หมวดตาม hash (แถบเมนูอยู่ใน InvestCore.subnav) ── */
  var found = false;
  function renderRooms() {
    IC.rooms.forEach(function (m) {
      var h = document.querySelector('h1[data-room="' + m.key + '"]'), ul = document.querySelector('[data-tools="' + m.key + '"]');
      if (h) h.textContent = IC.roomLabel(m);
      if (ul) ul.innerHTML = m.items.map(function (it) { return '<li><a href="' + esc(it[1]) + '">' + esc(IC.roomLabel(it)) + '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-right"/></svg></a></li>'; }).join('');
    });
  }
  function showRoom() {
    var key = (location.hash || '').slice(1), room = IC.rooms.filter(function (m) { return m.key === key; })[0] || IC.rooms[0];
    IC.rooms.forEach(function (m) { $('room-' + m.key).hidden = m !== room; });
    if (room.key === 'find' && !found) { found = true; loadAllMarkets(false); loadNews(); loadFng(); }
  }
  window.addEventListener('hashchange', function () { showRoom(); window.scrollTo(0, 0); });

  function applyLang() {
    L.apply(); renderRooms();
    if (cur) { renderCover(cur); renderAssets(cur); renderAlloc(cur); renderChart(cur); }
    ['thai', 'global', 'commod'].forEach(renderMarketGroup);
    if (lastFng) renderFng(lastFng);
    if (newsFailed) renderNewsError();
  }
  IC.onLang(applyLang);
  window.OmeChartTheme.onChange(function () { if (cur) { renderAlloc(cur); renderChart(cur); } });
  if (TD && TD.onChange) TD.onChange(function () { renderAll(); ['thai'].forEach(renderMarketGroup); });

  L.apply();
  IC.subnav($('ivSubRow'), 'overview');
  renderRooms();
  renderAll();
  ['thai', 'global', 'commod'].forEach(renderMarketGroup);
  refreshPrices(false);
  showRoom();
})();
