/* ══════════════════════════════════════════════════════════════════
   Tanot — พันธบัตรรัฐบาล · คำนวณผลตอบแทน (YTM) + ตารางจ่ายดอกเบี้ย + เทียบเงินฝากประจำ
   หมายเหตุ: ไม่มีราคา/ผลตอบแทนตลาดสด (ไม่มี API ฟรีไม่ต้องขอ key) — กรอกข้อมูลเองทั้งหมด
   ยุบรวมหน้าลงทุน ขั้น 12: ใช้ InvestCore/InvestCalc (สูตร YTM/ตารางดอกเบี้ย/เทียบเงินฝากย้ายไป InvestCalc ตรงตัว) · สมุด tanot:invest:govbond
   รูปแบบเดิม อ่านสด→แก้→เขียน ลบด้วย ts (เดิมใช้ดัชนี) · วาดใหม่เองตอน TanotData.onChange
   ตัวช่วยคิด ไม่ใช่คำแนะนำการลงทุนหรือคำแนะนำภาษี
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var IC = window.InvestCore, Calc = window.InvestCalc;
  var $ = function (id) { return document.getElementById(id); };
  var LOG_KEY = 'tanot:invest:govbond';

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function fmt0(n) { return isFinite(n) ? Math.round(n).toLocaleString('th-TH') : '—'; }
  function fmt(n, d) { d = d == null ? 2 : d; return isFinite(n) ? n.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; }
  function baht(n) { return '฿' + fmt0(n); }

  var L = IC.i18n({
    th: {
      delTitle: 'ลบ',
      navInvest: 'การลงทุน', pageTitleShort: 'พันธบัตรรัฐบาล',
      pageTitle: 'พันธบัตรรัฐบาล',
      calcTitle: 'ผลตอบแทนพันธบัตร',
      lblFace: 'มูลค่าหน้าตั๋ว (บาท)', lblCoupon: 'ดอกเบี้ยหน้าตั๋ว/ปี (%)',
      lblFreq: 'ความถี่จ่ายดอกเบี้ย', freq4: 'ทุก 3 เดือน', freq4Short: 'ทุก 3 เดือน', freq2: 'ทุก 6 เดือน', freq1: 'ทุกปี',
      lblPrice: 'ราคาที่ซื้อ (บาท)', lblYears: 'อีกกี่ปีครบกำหนด',
      calcBtn: 'คำนวณ',
      lblCouponAnnual: 'ดอกเบี้ย/ปี ก่อนภาษี', lblCouponAfterTax: 'ดอกเบี้ย/ปี หลังภาษี 15%',
      lblYtm: 'ผลตอบแทนจนครบกำหนด (YTM)',
      subAtPar: 'ซื้อที่ราคาพาร์',
      subBelowPar: 'ซื้อต่ำกว่าพาร์',
      subAbovePar: 'ซื้อสูงกว่าพาร์',
      cmpTitle: 'เทียบเงินฝากประจำ', lblDepRate: 'ดอกเบี้ยเงินฝาก (%)', cmpBtn: 'เทียบ',
      cmpColBond: 'พันธบัตร', cmpColDeposit: 'เงินฝากประจำ',
      cmpPrincipal: 'เงินต้น', cmpGross: 'ดอกเบี้ยรวมก่อนภาษี', cmpNet: 'ดอกเบี้ยรวมหลังหักภาษี 15%', cmpSummary: 'สรุป',
      cmpDiffBondWins: 'พันธบัตรได้มากกว่า {v} หลังหักภาษี ตลอด {n} ปี',
      cmpDiffDepWins: 'เงินฝากประจำได้มากกว่า {v} หลังหักภาษี ตลอด {n} ปี',
      lgTitle: 'สมุดพันธบัตร', toolsHead: 'เพิ่มเติม', buyBtn: 'ซื้อ',
      nextPay: 'ดอกเบี้ยรอบหน้า {d} · อีก {n} วัน', nextPayBack: 'ดอกเบี้ยและเงินต้น {d} · อีก {n} วัน', heldFace: 'เงินต้น', heldYear: 'ดอกเบี้ยต่อปี', heldEnd: 'ครบกำหนด', lotDates: 'ซื้อ {a} · ครบกำหนด {b}',
      lgEmptyDefault: 'ยังไม่มีรายการ',
      groupSummary: '{face} · {coupon}%/ปี จ่าย{freq}',
      schedOpen: 'ตารางดอกเบี้ย', schedThDate: 'วันจ่าย', schedThAmt: 'จำนวนเงิน', schedThStatus: 'สถานะ',
      principalIncluded: '(รวมเงินต้นคืน)', statusGot: 'ได้รับแล้ว', statusWait: 'รอรับ',
      alertFace: 'กรอกมูลค่าหน้าตั๋วให้ถูกต้อง', alertPrice: 'กรอกราคาที่ซื้อให้ถูกต้อง', alertYears: 'กรอกจำนวนปีจนครบกำหนดให้ถูกต้อง',
      alertCalcFirst: 'กดคำนวณผลตอบแทนพันธบัตรก่อน', alertDepRate: 'กรอกอัตราดอกเบี้ยเงินฝากประจำให้ถูกต้อง',
    },
    en: {
      delTitle: 'Delete',
      navInvest: 'Investing', pageTitleShort: 'Government Bonds',
      pageTitle: 'Government bonds',
      calcTitle: 'Bond return',
      lblFace: 'Face value (THB)', lblCoupon: 'Coupon/yr (%)',
      lblFreq: 'Coupon frequency', freq4: 'Every 3 months', freq4Short: 'Every 3 months', freq2: 'Every 6 months', freq1: 'Every year',
      lblPrice: 'Purchase price (THB)', lblYears: 'Years to maturity',
      calcBtn: 'Calculate',
      lblCouponAnnual: 'Interest/yr before tax', lblCouponAfterTax: 'Interest/yr after 15% tax',
      lblYtm: 'Yield to maturity (YTM)',
      subAtPar: 'Bought at par',
      subBelowPar: 'Bought below par',
      subAbovePar: 'Bought above par',
      cmpTitle: 'Versus fixed deposit', lblDepRate: 'Deposit rate (%)', cmpBtn: 'Compare',
      cmpColBond: 'Bond', cmpColDeposit: 'Fixed Deposit',
      cmpPrincipal: 'Principal', cmpGross: 'Total interest before tax', cmpNet: 'Total interest after 15% tax', cmpSummary: 'Summary',
      cmpDiffBondWins: 'The bond earns {v} more after tax over {n} years',
      cmpDiffDepWins: 'The fixed deposit earns {v} more after tax over {n} years',
      lgTitle: 'Bond log', toolsHead: 'More', buyBtn: 'Buy',
      nextPay: 'Next interest {d}, in {n} days', nextPayBack: 'Interest and principal {d}, in {n} days', heldFace: 'Principal', heldYear: 'Interest a year', heldEnd: 'Matures', lotDates: 'Bought {a} · matures {b}',
      lgEmptyDefault: 'No entries yet',
      groupSummary: '{face} · {coupon}%/year · {freq}',
      schedOpen: 'Interest schedule', schedThDate: 'Payment date', schedThAmt: 'Amount', schedThStatus: 'Status',
      principalIncluded: '(includes principal repayment)', statusGot: 'Received', statusWait: 'Pending',
      alertFace: 'Enter a valid face value', alertPrice: 'Enter a valid purchase price', alertYears: 'Enter a valid number of years to maturity',
      alertCalcFirst: 'Calculate the bond return first', alertDepRate: 'Enter a valid fixed-deposit interest rate',
    }
  });
  var t = L.t;
  function applyStaticI18n() { L.apply(); }

  /* สูตรล้วนอยู่ใน InvestCalc (ย้ายตรงตัวจากไฟล์เดิม) */
  var solveYTM = Calc.solveYTM, parseYMD = Calc.parseYMD, couponSchedule = Calc.couponSchedule, compareDeposit = Calc.compareDeposit;

  /* ── คำนวณผลตอบแทนพันธบัตร ── */
  var lastCalc = null;

  function doCalc() {
    var face = num($('bfFace').value), couponPct = num($('bfCoupon').value),
        freq = num($('bfFreq').value), price = num($('bfPrice').value), years = num($('bfYears').value);
    if (!isFinite(face) || face <= 0) { alert(t('alertFace')); return; }
    if (!isFinite(price) || price <= 0) { alert(t('alertPrice')); return; }
    if (!isFinite(years) || years <= 0) { alert(t('alertYears')); return; }
    if (!isFinite(couponPct) || couponPct < 0) couponPct = 0;

    var annualCoupon = face * couponPct / 100;
    var afterTax = annualCoupon * (1 - 0.15);
    var ytm = solveYTM(price, face, couponPct, freq, years);

    $('bfOut').style.display = 'block';
    $('bfCouponAnnual').textContent = baht(annualCoupon);
    $('bfCouponAfterTax').textContent = baht(afterTax);
    $('bfYtm').textContent = isFinite(ytm) ? fmt(ytm, 2) + '%' : '—';

    var sub;
    if (Math.abs(price - face) < 0.01) sub = t('subAtPar');
    else if (price < face) sub = t('subBelowPar');
    else sub = t('subAbovePar');
    $('bfYtmSub').innerHTML = sub;

    lastCalc = { face: face, couponPct: couponPct, freq: freq, price: price, years: years, annualCoupon: annualCoupon };
  }

  /* ── เทียบกับเงินฝากประจำ ── */
  function doCompare() {
    if (!lastCalc) { alert(t('alertCalcFirst')); return; }
    var depRate = num($('cmpDepRate').value);
    if (!isFinite(depRate) || depRate < 0) { alert(t('alertDepRate')); return; }
    var r = compareDeposit(lastCalc.price, lastCalc.years, lastCalc.annualCoupon, depRate);
    $('cmpOut').style.display = 'block';
    $('cmpBondPrincipal').textContent = baht(r.principal);
    $('cmpBondGross').textContent = baht(r.bondGross);
    $('cmpBondNet').textContent = baht(r.bondAfterTax);
    $('cmpDepPrincipal').textContent = baht(r.principal);
    $('cmpDepGross').textContent = baht(r.depGross);
    $('cmpDepNet').textContent = baht(r.depAfterTax);
    var diff = r.bondAfterTax - r.depAfterTax;
    $('cmpDiff').textContent = t(diff >= 0 ? 'cmpDiffBondWins' : 'cmpDiffDepWins', { v: baht(Math.abs(diff)), n: fmt0(r.years) });
  }

  /* ── สมุดพันธบัตรของฉัน (localStorage) ─────────────────────────── */
  function loadLog() { var a = IC.lsJson(LOG_KEY); return Array.isArray(a) ? a : []; }
  function editLog(fn) { var a = loadLog(); fn(a); IC.lsSet(LOG_KEY, a); }

  var FREQ_KEY = { 1: 'freq1', 2: 'freq2', 4: 'freq4Short' };
  function freqLabel(freq) { var k = FREQ_KEY[freq]; return k ? t(k) : ''; }


  var openSched = {}, schedFirst = /[?&]go=lgTitle\b/.test(location.search) ? ' open' : ''; // เมนู "ตารางดอกเบี้ย" เปิดตารางให้เลย
  function dStr(d) { return IC.date(d, { day: 'numeric', month: 'short', year: '2-digit' }); }
  /* จอแรก: เงินที่จะได้รอบถัดไป (รุ่นที่จ่ายวันเดียวกันรวมกัน) + ที่ถือเฉพาะรุ่นที่ยังไม่ครบกำหนด */
  function renderNext(log, today) {
    var next = null, face = 0, year = 0, end = null;
    log.forEach(function (r) {
      var row = couponSchedule(parseYMD(r.purchDate), parseYMD(r.maturity), r.freq, r.face, r.coupon).filter(function (x) { return x.date > today; })[0], m = parseYMD(r.maturity);
      if (!row) return;
      face += +r.face; year += r.face * r.coupon / 100; if (!end || m < end) end = m;
      if (!next || row.date < next.date) next = { date: row.date, total: row.total, back: !!row.principal };
      else if (+row.date === +next.date) { next.total += row.total; next.back = next.back || !!row.principal; }
    });
    $('nextBox').hidden = $('heldStrip').hidden = !next; if (!next) return;
    $('nextBox').innerHTML = '<span class="big">' + baht(next.total) + '</span><div class="mini">' + IC.esc(t(next.back ? 'nextPayBack' : 'nextPay', { d: dStr(next.date), n: Math.ceil((next.date - today) / 86400000) })) + '</div>';
    $('heldStrip').innerHTML = IC.cell(t('heldFace'), baht(face)) + IC.cell(t('heldYear'), baht(year)) + IC.cell(t('heldEnd'), IC.esc(dStr(end)));
  }
  function renderLog() {
    var log = loadLog(), box = $('lgBox'), today = new Date(), html = '', esc = IC.esc;
    renderNext(log, today);
    if (!log.length) { box.innerHTML = '<div class="log-empty">' + t('lgEmptyDefault') + '</div>'; return; }
    log.forEach(function (r) {
      var sched = couponSchedule(parseYMD(r.purchDate), parseYMD(r.maturity), r.freq, r.face, r.coupon);
      html += '<div class="iv-hold"><div class="log-group-hd">' + esc(r.name) + '</div><button class="btn sm ghost icon log-del" type="button" aria-label="' + esc(t('delTitle')) + '" data-ts="' + esc(r.ts) + '"><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-x"/></svg></button>';
      html += '<div class="log-group-sub">' + esc(t('groupSummary', { face: baht(r.face), coupon: fmt(r.coupon, 2), freq: freqLabel(r.freq) })) + '</div><div class="log-group-sub">' + esc(t('lotDates', { a: dStr(parseYMD(r.purchDate)), b: dStr(parseYMD(r.maturity)) })) + '</div>';
      html += '<details class="disclosure" data-sched="' + IC.esc(r.ts) + '"' + (openSched[r.ts] !== undefined ? openSched[r.ts] : schedFirst) + '><summary>' + t('schedOpen') + '</summary><div class="table-wrap"><table class="table right"><thead><tr><th>' + t('schedThDate') + '</th><th>' + t('schedThAmt') + '</th><th>' + t('schedThStatus') + '</th></tr></thead><tbody>';
      sched.forEach(function (row) {
        var got = row.date <= today;
        html += '<tr><td>' + IC.date(row.date, { day: 'numeric', month: 'short', year: '2-digit' }) + '</td>' +
          '<td>' + baht(row.total) + (row.principal ? ' <span class="sub" style="color:var(--ome-text-2);font-size:var(--ome-fs-xs)">' + t('principalIncluded') + '</span>' : '') + '</td>' +
          '<td><span class="badge ' + (got ? 'ok">' + t('statusGot') : '">' + t('statusWait')) + '</span></td></tr>';
      });
      html += '</tbody></table></div></details></div>';
    });
    box.innerHTML = html; IC.ledger(box);
    [].forEach.call(box.querySelectorAll('.log-del'), function (b) {
      b.addEventListener('click', function () {
        var ts = +b.getAttribute('data-ts');
        editLog(function (a) { for (var i = a.length - 1; i >= 0; i--) if (a[i] && a[i].ts === ts) a.splice(i, 1); });
        renderLog();
      });
    });
  }

  /* ── autocomplete ชื่อพันธบัตรจากประวัติของผู้ใช้เอง (ไม่ hardcode รุ่นจริง — รุ่น/อัตราดอกเบี้ยเปลี่ยนทุกไม่กี่เดือน กรอกผิดกระทบเงินจริง) ── */

  function init() {
    applyStaticI18n();
    IC.subnav($('ivSubRow'), 'gov-bond');
    $('bfCalcBtn').addEventListener('click', doCalc);
    $('cmpBtn').addEventListener('click', doCompare);
    document.addEventListener('invest:buy', renderLog);
    $('lgBox').addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.sched && d.isConnected) openSched[d.dataset.sched] = d.open ? ' open' : ''; }, true);
    renderLog();
    doCalc(); /* แสดงผลตั้งต้นทันที */
    IC.onLang(function () {
      applyStaticI18n(); IC.subnav($('ivSubRow'), 'gov-bond');
      doCalc();
      if ($('cmpOut').style.display !== 'none') doCompare();
      renderLog();
    });
    if (window.TanotData && window.TanotData.onChange) window.TanotData.onChange(function () { renderLog(); });
  }
  init();
})();
