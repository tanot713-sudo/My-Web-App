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
      payTitle: 'วันรับเงิน', payYear: 'ดอกเบี้ย {y} {v}', payNone: 'ยังไม่มีพันธบัตรหรือสลากออมทรัพย์', payDone: 'ไม่มีเงินเข้ารอบหน้า', payMonth: 'เดือนนี้ไม่มีเงินเข้า', payIn: 'อีก {n} วัน', payNow: 'วันนี้',
      pay_coupon: 'ดอกเบี้ย', pay_principal: 'คืนเงินต้น', pay_draw: 'ออกรางวัล', pay_prize: 'ถูกรางวัล', prevM: 'เดือนก่อนหน้า', nextM: 'เดือนถัดไป', month: 'เดือน', year: 'ปี',
      heroTitle: 'สมุดลงทุน', refreshBtn: 'รีเฟรชราคา',
      dayToday: 'วันนี้', dayOn: '{d}', dayMixed: 'รอบล่าสุด', plAll: 'กำไรสะสม', uncounted: 'ไม่รวม {n} รายการที่ไม่มีราคารายวัน',
      navTitle: 'ราคากองทุน', navTitleNone: 'ไม่มีราคารายวัน', navOn: 'NAV วันที่ {d}', navOthers: 'รายการอื่น {n}', navSave: 'บันทึก', navClose: 'ปิด', navBad: 'NAV ต้องมากกว่า 0', navFail: 'บันทึกไม่สำเร็จ พื้นที่เก็บข้อมูลเต็ม', navSaved: 'บันทึกราคาแล้ว',
      kValueEmpty: 'ยังไม่มีสินทรัพย์ลงทุน', chSince: 'ตั้งแต่ {d}', chValue: 'มูลค่า', chCost: 'เงินที่ลง', chGain: 'กำไร', kCount: '{n} รายการ', kMatured: 'ครบกำหนดแล้ว {n} (ไม่นับ)',
      warnNoFx: 'ไม่รวมสินทรัพย์ USD (ยังไม่มีอัตราแลกเปลี่ยน)', warnStale: 'ราคา ณ {d}',
      chartTitle: 'มูลค่าย้อนหลัง', range30d: '30 วัน', range90d: '90 วัน', range1y: '1 ปี', rangeAll: 'ทั้งหมด', chartEmpty: 'ยังมีข้อมูลไม่ถึง 2 วัน',
      assetsTitle: 'รายการ', assetsEmpty: 'ยังไม่มีสินทรัพย์ลงทุน', clsEmpty: 'ยังไม่มีรายการในหมวดนี้', addRow: 'ลงรายการซื้อ',
      colAria: 'ตัวเลขใต้มูลค่า', colDay: 'วันนี้', colPl: 'กำไร', colShare: 'สัดส่วน',
      idxAria: 'ชนิดสินทรัพย์', idxAll: 'ทั้งหมด', idxStock: 'หุ้น', idxFund: 'กองทุน', idxGold: 'ทอง คริปโต', idxFixed: 'พันธบัตร สลาก',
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
      payTitle: 'Payout dates', payYear: '{y} interest {v}', payNone: 'No bonds or savings lottery yet', payDone: 'No payout coming up', payMonth: 'Nothing this month', payIn: 'in {n} days', payNow: 'Today',
      pay_coupon: 'Interest', pay_principal: 'Principal back', pay_draw: 'Prize draw', pay_prize: 'Prize won', prevM: 'Previous month', nextM: 'Next month', month: 'Month', year: 'Year',
      heroTitle: 'Investment book', refreshBtn: 'Refresh prices',
      dayToday: 'Today', dayOn: '{d}', dayMixed: 'Latest session', plAll: 'Total gain', uncounted: 'Leaves out {n} holdings with no daily price',
      navTitle: 'Fund prices', navTitleNone: 'No daily price', navOn: 'NAV on {d}', navOthers: 'Other holdings {n}', navSave: 'Save', navClose: 'Close', navBad: 'NAV must be above 0', navFail: 'Could not save, storage is full', navSaved: 'Prices saved',
      kValueEmpty: 'No investment assets yet', chSince: 'Since {d}', chValue: 'Value', chCost: 'Money in', chGain: 'Gain', kCount: '{n} holdings', kMatured: '{n} matured (not counted)',
      warnNoFx: 'USD assets excluded (no exchange rate yet)', warnStale: 'Prices as of {d}',
      chartTitle: 'Value over time', range30d: '30 days', range90d: '90 days', range1y: '1 year', rangeAll: 'All', chartEmpty: 'Less than 2 days of data so far',
      assetsTitle: 'Holdings', assetsEmpty: 'No investment assets yet', clsEmpty: 'Nothing in this section yet', addRow: 'Record a purchase',
      colAria: 'Figure under the value', colDay: 'Today', colPl: 'Gain', colShare: 'Share',
      idxAria: 'Asset type', idxAll: 'All', idxStock: 'Stocks', idxFund: 'Funds', idxGold: 'Gold, crypto', idxFixed: 'Bonds, lottery',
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
    $('kDaySub').hidden = !(has && d.un);
    $('kDaySub').innerHTML = has && d.un ? esc(t('uncounted', { n: d.un })) + '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-right"/></svg>' : '';
    $('kCount').textContent = has || nw.maturedCount ? [has ? t('kCount', { n: nw.rows.length }) : '', nw.maturedCount ? t('kMatured', { n: nw.maturedCount }) : ''].filter(Boolean).join(' · ') : '';
    var warn = [];
    if (nw.missingFx) warn.push('<span class="badge warn" data-i="nofx">' + esc(t('warnNoFx')) + '</span>');
    if (nw.stale) {
      var old = nw.rows.filter(function (r) { return r.stale && r.priceTs; }).sort(function (a, b) { return a.priceTs - b.priceTs; })[0];
      if (old) warn.push('<span class="badge warn" data-i="stale">' + esc(t('warnStale', { d: dateShort(old.priceTs) })) + '</span>');
    }
    $('warnRow').innerHTML = warn.join(''); $('warnRow').hidden = !warn.length;
  }

  /* ── ตัวที่ไม่มีราคารายวัน: กรอก NAV ทุกกองในกล่องเดียว บันทึกครั้งเดียว (เฉพาะช่องที่แก้) · ตัวอื่นกรอกเองไม่ได้ พับไว้เป็นลิงก์ ── */
  var navDlg = null;
  function openNavs() {
    if (!cur) return;
    if (!navDlg) {
      navDlg = document.createElement('dialog'); navDlg.className = 'dialog dialog-form buy-dlg'; navDlg.id = 'navDlg'; navDlg.setAttribute('aria-labelledby', 'navTitle'); document.body.appendChild(navDlg);
      navDlg.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) navDlg.close(); });
      navDlg.addEventListener('input', function () { $('navMsg').textContent = ''; });
      navDlg.addEventListener('submit', saveNavs);
    }
    var funds = [], rest = [];
    cur.nw.rows.forEach(function (r, i) { if (!cur.day.rows[i]) (/^fund/.test(r.cls) ? funds : rest).push(r); });
    funds.sort(function (a, b) { return (a.price != null) - (b.price != null); }); // ที่ยังไม่มี NAV ขึ้นก่อน
    navDlg.innerHTML = '<form method="dialog" novalidate><div class="dialog-head"><h2 id="navTitle" tabindex="-1" autofocus>' + esc(t(funds.length ? 'navTitle' : 'navTitleNone')) + '</h2></div><div class="dialog-body"><div class="buy-fields" data-i18n-skip>' +
      funds.map(function (r, i) {
        return '<div class="field"><label for="nav' + i + '">' + esc(Calc.rowLabel(r, lang())) + (r.price != null && r.priceTs ? '<small>' + esc(t('navOn', { d: dateShort(r.priceTs) })) + '</small>' : '') + '</label>' +
          '<input type="number" inputmode="decimal" step="any" min="0" id="nav' + i + '" data-k="' + esc((r.cls === 'fundTh' ? 'th:' : 'global:') + r.key) + '" placeholder="NAV" value="' + (r.price == null ? '' : r.price) + '"></div>';
      }).join('') + '</div>' +
      (rest.length ? '<details class="disclosure buy-more"' + (funds.length ? '' : ' open') + '><summary>' + esc(t('navOthers', { n: rest.length })) + '</summary>' + rest.map(function (r) {
        return '<a class="iv-row" href="' + esc(r.href) + '"><span class="nm">' + esc(Calc.rowLabel(r, lang())) + '</span><span class="v">' + (r.valueThb == null ? esc(t('noFxCell')) : baht(r.valueThb)) + '</span><span class="m">' + esc(metaText(r)) + '</span></a>';
      }).join('') + '</details>' : '') +
      '</div><p class="form-msg" id="navMsg" role="alert"></p><div class="dialog-foot"><button type="button" class="btn" data-close>' + esc(t('navClose')) + '</button>' + (funds.length ? '<button type="submit" class="btn primary" id="navSave">' + esc(t('navSave')) + '</button>' : '') + '</div></form>';
    navDlg.showModal();
  }
  function saveNavs(e) {
    e.preventDefault();
    var out = {}, bad = null;
    [].forEach.call(navDlg.querySelectorAll('[data-k]'), function (el) {
      var v = IC.num(el.value);
      if (el.validity.badInput || (el.value !== '' && !(v > 0))) bad = bad || el; else if (el.value !== el.defaultValue) out[el.getAttribute('data-k')] = v;
    });
    if (bad) { $('navMsg').textContent = t('navBad'); return bad.focus(); }
    if (Object.keys(out).length) {
      if (!IC.setNavs(out)) { $('navMsg').textContent = t('navFail'); return; }
      renderAll(); window.tanotToast(t('navSaved'), 'ok');
    }
    navDlg.close();
  }

  /* ── รายการ: แยกตามชนิด มีผลรวมย่อย แตะแถว = หน้าของตัวนั้น · ตัวเลขบรรทัดสองเลือกได้ วันนี้/กำไร/สัดส่วน ── */
  var IDX = [['all', 'idxAll', null], ['stock', 'idxStock', ['stockTh', 'stockUs']], ['fund', 'idxFund', ['fundTh', 'fundGlobal']], ['gold', 'idxGold', ['gold', 'crypto']], ['fixed', 'idxFixed', ['bond', 'savingsLottery']]];
  var CLS_PAGE = { stockTh: 'invest-stock.html#th', stockUs: 'invest-stock.html#us', crypto: 'invest-bitcoin.html', gold: 'invest-gold.html#gold', fundTh: 'invest-fund.html#th', fundGlobal: 'invest-fund.html#global', bond: 'invest-gov-bond.html', savingsLottery: 'invest-lottery.html#gsb' };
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
    Calc.CLASSES.forEach(function (k) {
      if (want && want.indexOf(k) < 0) return;
      var rows = nw.rows.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) { return x.r.cls === k; }).sort(function (a, b) { return (b.r.valueThb || 0) - (a.r.valueThb || 0); });
      if (!rows.length) return;
      html += '<h2 class="iv-sec"><a href="' + CLS_PAGE[k] + '">' + '<span>' + esc(Calc.classLabel(k, lang())) + '</span><span class="n">' + (nw.byClass[k].n ? baht(nw.byClass[k].value) : '—') + '</span></a></h2>' + rows.map(function (x) {
        var r = x.r, f = figure(c, r, x.i), nm = Calc.rowLabel(r, lang());
        return '<a class="iv-row" href="' + esc(r.href) + '"><span class="nm" title="' + esc(nm) + '">' + esc(nm) + '</span><span class="v">' + (r.valueThb == null ? esc(t('noFxCell')) : baht(r.valueThb)) + '</span><span class="m">' + esc(metaText(r)) + '</span><span class="d ' + f.c + '">' + f.x + '</span></a>';
      }).join('');
    });
    /* ชนิดที่ยังไม่ได้ถือ: เหลือแค่ทางเข้าไปหน้าของมัน */
    var none = Calc.CLASSES.filter(function (k) { return (!want || want.indexOf(k) >= 0) && !nw.rows.some(function (r) { return r.cls === k; }); });
    $('assetsBody').innerHTML = (html || '<p class="empty-hint">' + esc(t(nw.rows.length ? 'clsEmpty' : 'assetsEmpty')) + '</p>') +
      (none.length ? '<nav class="iv-none">' + none.map(function (k) { return '<a class="btn" href="' + CLS_PAGE[k] + '">' + esc(Calc.classLabel(k, lang())) + '</a>'; }).join('') + '</nav>' : '');
  }

  /* ── สัดส่วนตามประเภท: แถวละชนิด แถบสีเดียวเรียงมากไปน้อย ── */
  function renderAlloc(c) {
    var body = $('allocBody'), nw = c.nw;
    var parts = Calc.CLASSES.filter(function (k) { return nw.byClass[k].value > 0; }).sort(function (a, b) { return nw.byClass[b].value - nw.byClass[a].value; });
    if (!parts.length || !(nw.total > 0)) { body.innerHTML = '<p class="empty-hint">' + esc(t('allocEmpty')) + '</p>'; return; }
    body.innerHTML = parts.map(function (k) {
      var p = (nw.byClass[k].value / nw.total * 100).toFixed(1) + '%';
      return '<div class="allocrow"><span>' + esc(Calc.classLabel(k, lang())) + '</span><span class="v">' + p + '</span><i style="width:' + p + '"></i></div>';
    }).join('');
  }

  /* ── กราฟ snapshot ── */
  var RANGE_DAYS = { '30d': 30, '90d': 90, '1y': 365 };
  function renderChart(c) {
    var body = $('chartBody'), range = IC.ui.get().chartRange || '90d';
    [].forEach.call($('rangeSeg').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-r') === range ? 'true' : 'false'); });
    var hist = (Array.isArray(c.hist) ? c.hist : []).filter(function (r) { return r && typeof r.d === 'string' && isFinite(r.v); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (RANGE_DAYS[range]) { var cutoff = Calc.thaiDate(c.now - RANGE_DAYS[range] * 86400000); hist = hist.filter(function (r) { return r.d >= cutoff; }); }
    if (hist.length < 2) { $('kChange').innerHTML = ''; body.innerHTML = '<p class="empty-hint">' + esc(t('chartEmpty')) + '</p>'; return; }
    if (!body.querySelector('.iv-chart')) body.innerHTML = '<div class="iv-chart"></div>';
    var at = function (r) { return new Date(r.d + 'T12:00:00').getTime(); }, a = hist[0], z = hist[hist.length - 1], dv = z.v - a.v, dc = a.c > 0 && z.c > 0 ? Math.round(z.c - a.c) : 0;
    /* ข้อมูลยังไม่ครบช่วงที่เลือก = บอกวันเริ่มจริง · เงินที่ลงเปลี่ยนก็บอก เพราะมูลค่าที่เพิ่มอาจเป็นเงินใส่เอง */
    var full = RANGE_DAYS[range] && (at(a) - (c.now - RANGE_DAYS[range] * 864e5)) / 864e5 < 4;
    $('kChange').innerHTML = esc(full ? t('range' + range) : t('chSince', { d: IC.date(new Date(at(a)), { day: 'numeric', month: 'short', year: '2-digit' }) })) + ' <b class="' + dir(dv) + '">' + signed(dv) + (a.v > 0 ? ' (' + pctText(dv / a.v * 100, 1) + ')' : '') + '</b>';
    IC.lineChart(body.firstChild, hist.map(function (r) { return { t: at(r), v: r.v, c: r.c }; }), { aria: t('chartTitle'), value: t('chValue'), cost: t('chCost') + (dc ? ' ' + signed(dc) : ''), gain: t('chGain') });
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
      $('tkStatus').textContent = live === syms.length ? '' : live ? t('marketLive', { live: live, n: syms.length }) : t('marketNoLive');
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

  $('kDaySub').addEventListener('click', openNavs);
  $('clsIdx').addEventListener('click', function (e) {
    var b = e.target.closest('[data-idx]'); if (!b || !cur) return;
    idx = b.getAttribute('data-idx'); renderAssets(cur); $('clsIdx').querySelector('[data-idx="' + idx + '"]').focus();
  });
  $('colSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b && cur) { IC.ui.set({ hubCol: b.getAttribute('data-c') }); renderAssets(cur); } });

  /* ── ปฏิทินวันรับเงิน (หมวดบันทึก) · m = 'YYYY-MM' ที่เปิดอยู่ · day = วันที่กดดู (null = ทั้งเดือน) ── */
  var pay = { m: null, day: null };
  function at(d) { return new Date(d + 'T12:00:00'); }
  /* ลูกเล่น (เจ้าของสั่ง 2026-12-26): ยอดถัดไปนับขึ้นตอนเข้าหมวด · เดือนเลื่อนตามทิศที่กด · จุดเด้งตอนแตะ — ปิดหมดเมื่อเครื่องตั้งลดการเคลื่อนไหว */
  function move(el, frames, ms, pseudo) { if (el && el.animate && !IC.calm()) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: pseudo || null }); }
  function slide(dir) {
    [$('payCal') && $('payCal').querySelector('.buy-days + .buy-days'), $('payList')].forEach(function (el) { move(el, [{ transform: 'translateX(' + dir * 24 + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 280); });
  }
  function renderPay(focus, enter) {
    var all = Calc.payDates(readData()), box = $('payBox'), today = Calc.thaiDate(Date.now());
    if (!all.length) { box.innerHTML = '<div class="iv-h"><h2>' + esc(t('payTitle')) + '</h2></div><p class="empty-hint">' + esc(t('payNone')) + '</p>'; return; }
    function left(d) { var n = Math.round((at(d) - at(today)) / 864e5); return n < 0 ? '' : n ? t('payIn', { n: n.toLocaleString('th-TH') }) : t('payNow'); }
    function dm(d) { return IC.date(at(d), { day: 'numeric', month: 'short', year: '2-digit' }); }
    function two(n) { return (n < 10 ? '0' : '') + n; }
    var next = all.filter(function (e) { return e.d >= today && e.amount; })[0];
    var prev = all.filter(function (e) { return e.d < today && e.amount; }).pop(); // แถบรอ = จากเงินก้อนก่อนถึงก้อนถัดไป · ไม่มีก้อนก่อน = ไม่มีแถบ
    var wait = next && prev ? Math.round((at(today) - at(prev.d)) / (at(next.d) - at(prev.d)) * 100) : null;
    if (!pay.m) pay.m = (next ? next.d : today).slice(0, 7);
    var y = +pay.m.slice(0, 4), m = +pay.m.slice(5), y0 = Math.min(+all[0].d.slice(0, 4), +today.slice(0, 4), y), y1 = Math.max(+all[all.length - 1].d.slice(0, 4), +today.slice(0, 4), y);
    var inMonth = all.filter(function (e) { return e.d.slice(0, 7) === pay.m; }), marks = {}, i, html = '', years = [], months = [];
    inMonth.forEach(function (e) { (marks[e.d] = marks[e.d] || []).push(e); });
    if (!marks[pay.day]) pay.day = null;
    for (i = y0; i <= y1; i++) years.push([i, IC.date(new Date(i, 5, 1), { year: 'numeric' })]);
    for (i = 1; i <= 12; i++) months.push([i, IC.date(new Date(2026, i - 1, 1), { month: 'long' })]);
    function pick(id, opts, val) { return '<select class="select" id="' + id + '" aria-label="' + esc(t(id === 'payMon' ? 'month' : 'year')) + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
    function step(n) { var off = n < 0 ? y === y0 && m === 1 : y === y1 && m === 12; return '<button type="button" class="btn ghost icon" data-mon="' + n + '" aria-label="' + esc(t(n < 0 ? 'prevM' : 'nextM')) + '"' + (off ? ' disabled' : '') + '><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-' + (n < 0 ? 'left' : 'right') + '"/></svg></button>'; }
    for (i = (new Date(y, m - 1, 1).getDay() + 6) % 7; i > 0; i--) html += '<i></i>';
    for (i = 1; i <= new Date(y, m, 0).getDate(); i++) {
      var d = pay.m + '-' + two(i), ev = marks[d], cur1 = d === today ? ' aria-current="date"' : '';
      html += ev ? '<button type="button" data-d="' + d + '" class="mark' + (ev.some(function (e) { return e.amount; }) ? '' : ' draw') + '" aria-pressed="' + (d === pay.day) + '"' + cur1 + ' aria-label="' + esc(IC.date(at(d), { day: 'numeric', month: 'long', year: 'numeric' }) + ' ' + ev.map(function (e) { return t('pay_' + e.kind); }).join(', ')) + '">' + i + '</button>' : '<span' + cur1 + '>' + i + '</span>';
    }
    var sum = all.reduce(function (s, e) { return s + (e.kind === 'coupon' && +e.d.slice(0, 4) === y ? e.amount : 0); }, 0);
    var list = pay.day ? marks[pay.day] : inMonth;
    box.innerHTML = '<div class="iv-h"><h2>' + esc(t('payTitle')) + '</h2>' + (sum ? '<span>' + esc(t('payYear', { y: IC.date(new Date(y, 5, 1), { year: 'numeric' }), v: baht(sum) })) + '</span>' : '') + '</div>' +
      '<div class="pay-next">' + (next ? '<b>' + baht(next.amount) + '</b><span>' + esc(next.name + ' · ' + t('pay_' + next.kind)) + '</span><span>' + esc(dm(next.d) + ' · ' + left(next.d)) + '</span>' + (wait == null ? '' : '<div class="pay-bar"><i style="width:' + wait + '%"></i></div>') : '<span>' + esc(t('payDone')) + '</span>') + '</div>' +
      '<div class="pay-grid"><div id="payCal"><div class="buy-mon">' + step(-1) + pick('payMon', months, m) + pick('payYear', years, y) + step(1) + '</div><div class="buy-days" aria-hidden="true">' +
      [1, 2, 3, 4, 5, 6, 7].map(function (k) { return '<span>' + esc(IC.date(new Date(2026, 5, k), { weekday: lang() === 'en' ? 'short' : 'narrow' })) + '</span>'; }).join('') + '</div><div class="buy-days">' + html + '</div></div><div id="payList">' +
      (list.length ? list.map(function (e) { return '<a class="iv-row pay-row" href="' + esc(e.href) + '"><span class="d">' + esc(IC.date(at(e.d), { day: 'numeric', month: 'short' })) + '</span><span class="nm">' + esc(e.name) + '</span><span class="v"><small>' + esc(t('pay_' + e.kind)) + '</small>' + (e.amount ? ' ' + baht(e.amount) : '') + '</span></a>'; }).join('') : '<p class="empty-hint">' + esc(t('payMonth')) + '</p>') + '</div></div>';
    if (enter && next) { IC.countUp(box.querySelector('.pay-next b'), next.amount, baht); move(box.querySelector('.pay-bar i'), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 700); }
    if (focus) { var f = box.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
  }
  $('payBox').addEventListener('click', function (e) {
    var b = e.target.closest('[data-mon],[data-d]'); if (!b) return;
    if (b.dataset.d) { pay.day = pay.day === b.dataset.d ? null : b.dataset.d; renderPay('[data-d="' + b.dataset.d + '"]');
      move(document.activeElement, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.5)' }, { transform: 'none' }], 380, '::after');
      move($('payList'), [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240); return; }
    var k = +pay.m.slice(0, 4) * 12 + +pay.m.slice(5) - 1 + +b.dataset.mon;
    pay.m = Math.floor(k / 12) + '-' + ('0' + (k % 12 + 1)).slice(-2); pay.day = null; renderPay('[data-mon="' + b.dataset.mon + '"]'); slide(+b.dataset.mon);
  });
  $('payBox').addEventListener('change', function (e) {
    var was = pay.m; pay.m = $('payYear').value + '-' + ('0' + $('payMon').value).slice(-2); pay.day = null; renderPay('#' + e.target.id); slide(pay.m < was ? -1 : 1);
  });

  /* ── 4 หมวดตาม hash (แถบเมนูอยู่ใน InvestCore.subnav) ── */
  var found = false;
  function renderRooms() {
    IC.rooms.forEach(function (m) {
      var h = document.querySelector('h1[data-room="' + m.key + '"]'), ul = document.querySelector('[data-tools="' + m.key + '"]');
      if (h) h.innerHTML = '<span>' + esc(IC.roomLabel(m)) + '</span>';
      if (ul) ul.innerHTML = m.items.filter(function (it) { return it[1] !== 'invest.html#' + m.key; }).map(function (it) { return '<li><a href="' + esc(it[1]) + '">' + esc(IC.roomLabel(it)) + '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-right"/></svg></a></li>'; }).join('');
    });
  }
  function showRoom() {
    var key = (location.hash || '').slice(1), room = IC.rooms.filter(function (m) { return m.key === key; })[0] || IC.rooms[0];
    IC.rooms.forEach(function (m) { $('room-' + m.key).hidden = m !== room; });
    if (room.key === 'log') renderPay(null, true);
    if (room.key === 'find' && !found) { found = true; loadAllMarkets(false); loadNews(); loadFng(); }
  }
  window.addEventListener('hashchange', function () { showRoom(); window.scrollTo(0, 0); });

  function applyLang() {
    L.apply(); renderRooms(); if (!$('room-log').hidden) renderPay();
    if (cur) { renderCover(cur); renderAssets(cur); renderAlloc(cur); renderChart(cur); }
    ['thai', 'global', 'commod'].forEach(renderMarketGroup);
    if (lastFng) renderFng(lastFng);
    if (newsFailed) renderNewsError();
  }
  IC.onLang(applyLang);
  window.OmeChartTheme.onChange(function () { if (cur) { renderAlloc(cur); renderChart(cur); } });
  if (TD && TD.onChange) TD.onChange(function () { renderAll(); if (!$('room-log').hidden) renderPay(); ['thai'].forEach(renderMarketGroup); });

  document.addEventListener('invest:buy', function () { renderAll(); if (!$('room-log').hidden) renderPay(); refreshPrices(false); });

  L.apply();
  IC.subnav($('ivSubRow'), 'overview');
  renderRooms();
  renderAll();
  ['thai', 'global', 'commod'].forEach(renderMarketGroup);
  refreshPrices(false);
  showRoom();
})();
