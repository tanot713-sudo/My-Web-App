/* ══════════════════════════════════════════════════════════════════
   Tanot — ภาษีเงินได้บุคคลธรรมดา (tax.html) · ส่วนแสดงผล
   ลำดับคำนวณอยู่ใน tax-calc.js (window.TaxCalc) · ตัวเลขกฎแยกปีอยู่ใน tax-rules/<ปี พ.ศ.>.json (+ index.json = รายการปี)
   หน้าตาตามแบบฟอร์มภาษี (สีอยู่ใน tax-theme.css)
   แท็บ "เงินเดือน" ใช้ tax-rules/sso.json (ช่วงวันที่) · แท็บ "VAT/หักภาษี" ใช้ tax-rules/biz-<ปี>.json — โหลดไม่ได้ก็ไม่กระทบภาษีทั้งปี

   ข้อมูลที่อ่าน (ผ่าน TanotData.read — ไม่นับว่าหน้านี้ "อ่านแล้ว" จึงไม่เด้งแถบรีโหลดเมื่อข้อมูลมาจากเครื่องอื่น):
     budget:records / budget:categories  → เงินได้ตามหมวด (type 'income', date 'YYYY-MM-DD') จับคู่หมวด → 40(1)/40(2)/40(8) ด้วย tanot:tax:catmap
     tanot:insurance:policies + InsuranceCalc.taxSummary (ถ้ามีหน้าประกัน) หรือ tanot:insurance:taxsummary { v:1, years:{ ค.ศ.: { raw } } }
     tanot:invest:thaifund               → ยอดซื้อ RMF/SSF/ThaiESG ในปี (cat 'rmf'|'ssf'|'esg', amt, ts)
     tanot:receipts:taxsummary           → { v:1, years:{ ค.ศ.: { eReceipt, eReceiptOtop, politic, donationEdu, donation } } } ป้ายลดหย่อนจากคลังใบเสร็จ (เติมเฉพาะช่องที่กฎของปีนั้นไม่ใช่ null)
   ข้อมูลที่เขียน:
     tanot:tax:years  (sync map)  { '<ปี พ.ศ.>': { v: { ช่อง: 'ค่าที่พิมพ์' }, sim: { ช่อง: 'ซื้อเพิ่ม' },
                                     net: { salary: 'บาท/เดือน', noSso: 1, basic: 1 } } } — ช่องว่าง = ใช้ค่าที่ดึงมา
     tanot:tax:catmap (sync blob) { categoryId: 'salary'|'service'|'other'|'none' }
     tanot:tax:ui     (local)     { year, tab, proj, biz: { amount, vat, type, ewht, contract } }
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var C = window.TaxCalc, TD = window.TanotData;
  var $ = function (id) { return document.getElementById(id); };
  var YEARS_KEY = 'tanot:tax:years', CATMAP_KEY = 'tanot:tax:catmap', UI_KEY = 'tanot:tax:ui';
  var REC_KEY = 'budget:records', CAT_KEY = 'budget:categories';
  var INS_SUM_KEY = 'tanot:insurance:taxsummary', INS_POL_KEY = 'tanot:insurance:policies', FUND_KEY = 'tanot:invest:thaifund', RCPT_SUM_KEY = 'tanot:receipts:taxsummary';

  function rd(k, d) {
    if (TD && TD.read) return TD.read(k, d);
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

  /* ══════ สองภาษา — คีย์กลาง 'ome:lang' + OME_LANG.onChange (i18n.js) · ข้อความของหน้าอยู่ในพจนานุกรมนี้ ══════ */
  function getUILang() { try { return localStorage.getItem('ome:lang') === 'en' ? 'en' : 'th'; } catch (e) { return 'th'; } }
  var I18N = {
    th: {
      title: 'ภาษีเงินได้บุคคลธรรมดา', tabCalc: 'ทั้งปี', tabNet: 'เงินเดือน', tabBiz: 'VAT/หักภาษี',
      cardSalary: 'เงินเดือน', ssoOn: 'เป็นผู้ประกันตน ม.33', 
      dedFilled: 'ใช้ลดหย่อนที่กรอกไว้', 
      nTax: 'ภาษี (ประมาณ)', 
      b_amount: 'ยอดเงิน', b_vat: 'VAT ของยอดนี้', vatAdd: 'ยังไม่รวม', vatIncl: 'รวมแล้ว', vatNone: 'ไม่มี',
      b_type: 'จ่ายค่าอะไร', b_contract: 'มูลค่าสัญญาก่อน VAT', b_date: 'วันที่จ่าย',
      w_rent: 'ค่าเช่า', w_professional: 'ค่าวิชาชีพ', w_hire: 'จ้างทำของ', w_service: 'ค่าบริการ', w_promo: 'ส่งเสริมการขาย', w_contest: 'ประกวด/ชิงโชค', w_ads: 'ค่าโฆษณา', w_transport: 'ค่าขนส่ง',
      bTransfer: 'ยอดโอนจริง', bBase: 'ยอดก่อน VAT', 
      bBelow: 'สัญญาไม่ถึง {v} ไม่ต้องหัก', bVatExpired: 'VAT {r}% มีผลถึง {d} — วันที่เลือกใช้อัตราตามกฎหมาย {s}%', bEwhtOut: 'e-Withholding Tax {r}% ใช้ได้ {a} – {b} — วันที่เลือกใช้อัตราปกติ',
      srcSalary: 'เงินเดือน',
      cardIncome: 'เงินได้', projRecorded: 'ที่บันทึก', projYear: 'ทั้งปี (ประมาณ)', catTitle: 'หมวดรายได้ใน budget',
      cardSim: 'ถ้าซื้อเพิ่มก่อนสิ้นปี', btnClear: 'ล้าง',
      yearLabel: 'ปี {y}', yearAria: 'ปีภาษี',
      f_salary: 'เงินเดือน/ค่าจ้าง 40(1)', f_service: 'รับจ้าง/ฟรีแลนซ์ 40(2)', f_other: 'เงินได้อื่น 40(8)', f_withheld: 'ภาษีหัก ณ ที่จ่าย',
      f_spouse: 'คู่สมรสไม่มีเงินได้', f_children: 'บุตร (คน)', f_children2561: 'บุตรคนที่ 2+ เกิดตั้งแต่ 2561 (คน)',
      f_parents: 'บิดามารดาอายุ 60+ (คน)', f_disabled: 'อุปการะผู้พิการ (คน)', f_prenatal: 'ฝากครรภ์/คลอดบุตร', f_socialSecurity: 'ประกันสังคม',
      f_lifeIns: 'เบี้ยประกันชีวิต', f_healthIns: 'เบี้ยประกันสุขภาพ', f_parentsHealth: 'ประกันสุขภาพบิดามารดา', f_spouseLife: 'ประกันชีวิตคู่สมรส',
      f_annuity: 'ประกันชีวิตแบบบำนาญ', f_pvd: 'กองทุนสำรองเลี้ยงชีพ/กองทุนครูเอกชน', f_gpf: 'กบข.', f_nsf: 'กอช.', f_rmf: 'RMF', f_ssf: 'SSF',
      f_thaiEsg: 'ThaiESG', f_thaiEsgxNew: 'ThaiESGX (เงินใหม่)', f_thaiEsgxLtf: 'ThaiESGX (สับเปลี่ยนจาก LTF)',
      f_homeLoan: 'ดอกเบี้ยเงินกู้ซื้อบ้าน', f_homeBuild: 'ค่าสร้างบ้านใหม่', f_eReceipt: 'Easy e-Receipt', f_eReceiptOtop: 'Easy e-Receipt (OTOP/วิสาหกิจชุมชน)',
      f_politic: 'บริจาคพรรคการเมือง', f_donationEdu: 'บริจาคการศึกษา/กีฬา/รพ.รัฐ', f_donation: 'บริจาคทั่วไป',
      optNo: 'ไม่มี', optYes: 'มี', srcBudget: 'budget', srcIns: 'ประกัน', srcFund: 'กองทุน', srcReceipts: 'ใบเสร็จ',
      usedCap: 'หักได้ {v}', usedAnnuity: 'เติมโควตาประกันชีวิต {a} · กลุ่มเกษียณ {b}',
      catSalary: '40(1) เงินเดือน', catService: '40(2) รับจ้าง', catOther: '40(8) อื่นๆ', catNone: 'ไม่นับ', catEmpty: 'ยังไม่มีหมวดรายรับใน budget',
      kTax: 'ภาษีที่ต้องเสีย', kTaxSub: 'เฉลี่ย {e}% ขั้นสูงสุด {m}%', kPay: 'ต้องจ่ายเพิ่ม', kRefund: 'ได้เงินคืน', kEven: 'หัก ณ ที่จ่ายพอดี',
      kDeadline: 'ยื่นออนไลน์ภายใน',
      kDeadlineLeft: 'อีก {n} วัน (แบบกระดาษ {p})', kDeadlinePast: 'เลยกำหนดแล้ว', kDeadlineToday: 'วันนี้',
      sNet: 'เงินได้สุทธิ', sProg: 'ภาษีตามขั้น', sMin: 'ภาษีขั้นต่ำ 0.5% ของ 40(2)–40(8)', sTax: 'ภาษีที่ต้องเสีย', 
      rUsed: 'ใช้ไป {u} จาก {c}', rLeft: 'เหลือ {v}', rFull: 'เต็มเพดาน', rToRetire: 'บำนาญ',
      thRange: 'เงินได้สุทธิ', thRate: 'อัตรา', thTax: 'ภาษี', over: 'เกิน {v}',
      simUsed: 'หักแล้ว {v}', simRoom: 'ซื้อได้อีก {v}', simRoomNone: 'เต็มสิทธิแล้ว', simUseful: 'ภาษีลดได้ถึงยอด {v}', simGain: 'ภาษีลด {v}', simFill: 'ใช้ยอดนี้',
      simDays: 'เหลือ {n} วันถึงสิ้นปี', simSpend: 'จ่ายเพิ่ม', simSaved: 'ภาษีลดลง', simAfter: 'ภาษีหลังซื้อเพิ่ม', simRatio: 'ได้คืนเป็นภาษี',
      simNet: 'เงินได้สุทธิ', simMarginal: 'อัตราขั้นสูงสุด', simBalance: 'ชำระเพิ่ม/ได้คืน',
      alertMin: 'ใช้ภาษีขั้นต่ำ {v} เพราะสูงกว่าภาษีตามขั้น', alertRules: 'โหลดกฎภาษีไม่ได้',
      lnIncome: 'เงินได้ทั้งปี', lnExp: 'หัก ค่าใช้จ่าย', lnFamily: 'หัก ครอบครัว', lnIns: 'หัก ประกัน', lnRetire: 'หัก เกษียณ', lnEsg: 'หัก ThaiESG', lnOther: 'หัก บ้านและอื่นๆ',
      lnDonate: 'หัก เงินบริจาค', lnTax: 'ภาษีทั้งปี', lnWithheld: 'ถูกหักไปแล้ว', lnSso: 'หัก ประกันสังคม', nHead: 'ได้จริงต่อเดือน', nYear: 'ได้จริงทั้งปี',
      lnVat: 'บวก VAT {r}%', lnVat0: 'บวก VAT', lnWht: 'หัก ณ ที่จ่าย {r}%', lnWht0: 'หัก ณ ที่จ่าย', ewhtOn: 'จ่ายผ่าน e-Withholding', w_goods: 'ซื้อสินค้า', noWht: 'ไม่หัก',
      fillMax: 'เติมเต็มสิทธิ {v}', undoFill: 'คืนค่าเดิม {v}', kAverage: 'อัตราภาษี', stepsAria: 'ขั้นภาษีสูงสุด {m}%'
    },
    en: {
      title: 'Personal Income Tax', tabCalc: 'Full year', tabNet: 'Salary', tabBiz: 'VAT / WHT',
      cardSalary: 'Salary', ssoOn: 'Insured under s.33', 
      dedFilled: 'Use my deductions', 
      nTax: 'Tax (est.)', 
      b_amount: 'Amount', b_vat: 'VAT on this amount', vatAdd: 'Not included', vatIncl: 'Included', vatNone: 'None',
      b_type: 'Paying for', b_contract: 'Contract before VAT', b_date: 'Payment date',
      w_rent: 'Rent', w_professional: 'Professional fee', w_hire: 'Hire of work', w_service: 'Service', w_promo: 'Sales promotion', w_contest: 'Contest / prize', w_ads: 'Advertising', w_transport: 'Transport',
      bTransfer: 'Amount to transfer', bBase: 'Before VAT', 
      bBelow: 'Contract under {v}, nothing to withhold', bVatExpired: 'The {r}% VAT rate runs to {d}. The statutory {s}% applies on this date', bEwhtOut: 'The {r}% e-Withholding rate covers {a} – {b}. Standard rates apply on this date',
      srcSalary: 'salary',
      cardIncome: 'Income', projRecorded: 'Recorded', projYear: 'Full year (est.)', catTitle: 'Budget income categories',
      cardSim: 'Buy more before year end', btnClear: 'Clear',
      yearLabel: 'Year {y}', yearAria: 'Tax year',
      f_salary: 'Salary 40(1)', f_service: 'Service/freelance 40(2)', f_other: 'Other income 40(8)', f_withheld: 'Tax withheld',
      f_spouse: 'Spouse without income', f_children: 'Children', f_children2561: '2nd+ children born 2018+',
      f_parents: 'Parents aged 60+', f_disabled: 'Disabled dependants', f_prenatal: 'Pregnancy/birth', f_socialSecurity: 'Social security',
      f_lifeIns: 'Life insurance', f_healthIns: 'Health insurance', f_parentsHealth: "Parents' health insurance", f_spouseLife: "Spouse's life insurance",
      f_annuity: 'Annuity insurance', f_pvd: 'Provident fund / private teacher fund', f_gpf: 'GPF', f_nsf: 'NSF', f_rmf: 'RMF', f_ssf: 'SSF',
      f_thaiEsg: 'ThaiESG', f_thaiEsgxNew: 'ThaiESGX (new money)', f_thaiEsgxLtf: 'ThaiESGX (switched from LTF)',
      f_homeLoan: 'Mortgage interest', f_homeBuild: 'New house construction', f_eReceipt: 'Easy e-Receipt', f_eReceiptOtop: 'Easy e-Receipt (OTOP/community)',
      f_politic: 'Political party donation', f_donationEdu: 'Education/sports/public hospital donation', f_donation: 'General donation',
      optNo: 'No', optYes: 'Yes', srcBudget: 'budget', srcIns: 'insurance', srcFund: 'funds', srcReceipts: 'receipts',
      usedCap: 'Deductible {v}', usedAnnuity: 'Fills life quota {a} · retirement group {b}',
      catSalary: '40(1) salary', catService: '40(2) service', catOther: '40(8) other', catNone: 'Exclude', catEmpty: 'No income categories in budget yet',
      kTax: 'Tax due', kTaxSub: 'Average {e}%, top bracket {m}%', kPay: 'To pay', kRefund: 'Refund', kEven: 'Withholding matches',
      kDeadline: 'File online by',
      kDeadlineLeft: '{n} days left (paper {p})', kDeadlinePast: 'Deadline passed', kDeadlineToday: 'Today',
      sNet: 'Net income', sProg: 'Progressive tax', sMin: 'Minimum tax 0.5% of 40(2)–40(8)', sTax: 'Tax due', 
      rUsed: '{u} used of {c}', rLeft: '{v} left', rFull: 'Cap reached', rToRetire: 'Annuity',
      thRange: 'Net income', thRate: 'Rate', thTax: 'Tax', over: 'Over {v}',
      simUsed: 'Deducted {v}', simRoom: '{v} more allowed', simRoomNone: 'Fully used', simUseful: 'Saves tax up to {v}', simGain: 'Tax −{v}', simFill: 'Use this',
      simDays: '{n} days to year end', simSpend: 'Extra spend', simSaved: 'Tax saved', simAfter: 'Tax after', simRatio: 'Returned as tax',
      simNet: 'Net income', simMarginal: 'Top bracket', simBalance: 'To pay / refund',
      alertMin: 'Minimum tax {v} applies (higher than progressive tax)', alertRules: 'Could not load tax rules',
      lnIncome: 'Income', lnExp: 'Less expenses', lnFamily: 'Less family', lnIns: 'Less insurance', lnRetire: 'Less retirement', lnEsg: 'Less ThaiESG', lnOther: 'Less home & other',
      lnDonate: 'Less donations', lnTax: 'Tax for the year', lnWithheld: 'Already withheld', lnSso: 'Less social security', nHead: 'Monthly take-home', nYear: 'Take-home, full year',
      lnVat: 'Plus VAT {r}%', lnVat0: 'Plus VAT', lnWht: 'Less WHT {r}%', lnWht0: 'Less WHT', ewhtOn: 'Paid via e-Withholding', w_goods: 'Goods', noWht: 'None',
      fillMax: 'Fill to limit {v}', undoFill: 'Restore {v}', kAverage: 'Tax rate', stepsAria: 'Top bracket {m}%'
    }
  };
  function t(key, vars) {
    var s = (I18N[getUILang()] || I18N.th)[key];
    if (s == null) s = I18N.th[key] != null ? I18N.th[key] : key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  function applyStaticI18n() {
    document.documentElement.lang = getUILang();
    [].forEach.call(document.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    [].forEach.call(document.querySelectorAll('[data-i18n-attr]'), function (el) {
      // เฉพาะคีย์ที่อยู่ในพจนานุกรมของหน้านี้ — shell/ส่วนกลางก็ใช้ data-i18n-attr (คีย์ 'shell.…') และจัดการเอง
      el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) { var a = pair.split(':'); if (I18N.th[a[1]] != null) el.setAttribute(a[0], t(a[1])); });
    });
  }

  /* ══════ ตัวช่วยจัดรูป ══════ */
  function locale() { return getUILang() === 'en' ? 'en-US' : 'th-TH'; }
  function fmt(n, d) { return isFinite(n) ? Number(n).toLocaleString(locale(), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }) : '—'; }
  function baht(n) { n = Math.round(n * 100) / 100; return '฿' + fmt(n, n % 1 ? 2 : 0); }
  function pct(r, d) { return fmt(r * 100, d == null ? 0 : d); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function parseYmd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function fmtDate(d) { return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }); }
  function daysUntil(d) {
    var n = new Date(), today = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    return Math.round((d - today) / 86400000);
  }
  /* ══════ ช่องกรอกจำนวนเงิน (data-num): ระหว่างพิมพ์ = ตัวเลขดิบ พอออกจากช่อง = มีจุลภาค · ที่เก็บเป็นตัวเลขดิบเสมอ ══════ */
  function rawNum(s) { // คง "" ไว้ (ช่องว่าง = ใช้ค่าที่ดึงมา)
    s = String(s).replace(/[^0-9.]/g, '');
    var i = s.indexOf('.');
    return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
  }
  function showNum(v) { // ค่าที่เก็บไว้ → ข้อความในช่องตอนไม่ได้พิมพ์
    var n = typedNum(v);
    return n == null ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 10 });
  }
  function setNum(el, v) { if (el !== document.activeElement) el.value = showNum(v); }

  /* ══════ ช่องตัวเลขแบบฟอร์ม: อย่างน้อย 7 หลัก จัดกลุ่มละ 3 · satang(n) = 0–99 ══════ */
  function digits(n) {
    var s = String(Math.floor(Math.abs(n) + 1e-6));
    while (s.length < 7) s = ' ' + s;
    return s;
  }
  function satang(n) { var a = Math.abs(n); return Math.round((a - Math.floor(a + 1e-6)) * 100); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function groups(s, cell) {
    var h = '', first = s.length % 3 || 3;
    for (var i = 0; i < s.length; i = i ? i + 3 : first) {
      h += '<span class="grp">' + s.slice(i, i ? i + 3 : first).split('').map(cell).join('') + '</span>';
    }
    return h;
  }
  function cells(key, n, sat) {
    var el = document.querySelector('[data-cells="' + key + '"]');
    el.innerHTML = '<span class="sr-only">' + baht(n) + '</span>' + groups(digits(sat ? n : Math.round(n)), function (d) { return '<i class="c' + (d === ' ' ? ' nil' : '') + '" aria-hidden="true">' + d.trim() + '</i>'; }) +
      (sat ? '<span class="tx-sat" aria-hidden="true"><b>.</b>' + p2(satang(n)).split('').map(function (d) { return '<i class="c">' + d + '</i>'; }).join('') + '</span>' : '');
  }
  /** ยอดใหญ่บนแผง: วงล้อ 0–9 ต่อหลัก เลื่อนไปหาเลขใหม่ · always = แสดงสตางค์แม้เป็น .00 */
  var REEL = '<span class="reel">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</span>';
  function setBig(label, n, always) {
    var box = $('txBig'), s = digits(n), st = satang(n), dec = always || st > 0;
    $('txHeadLabel').textContent = label;
    $('txSay').textContent = baht(n);
    if (box.querySelectorAll('.c').length !== s.length) box.innerHTML = groups(s, function () { return '<i class="c">' + REEL + '</i>'; }) + '<span class="tx-dec"></span>';
    box.style.setProperty('--n', s.length);
    box.style.setProperty('--dw', dec ? '52px' : '0px');
    [].forEach.call(box.querySelectorAll('.c'), function (c, i) {
      c.classList.toggle('nil', s[i] === ' ');
      c.firstChild.style.transform = 'translateY(-' + (+s[i]) * 10 + '%)';
      c.firstChild.style.transitionDelay = (s.length - 1 - i) * 60 + 'ms';
    });
    var d = box.lastChild;
    d.textContent = dec ? '.' + p2(st) : '';
    d.classList.toggle('zz', st === 0);
  }
  function callout(cls, html) { return '<div class="callout ' + cls + '">' + html + '</div>'; }

  /* ══════ ช่องกรอก ══════ */
  var FIELDS = {
    salary: 'money', service: 'money', other: 'money', withheld: 'money',
    spouse: 'bool', children: 'count', children2561: 'count', parents: 'count', disabled: 'count', prenatal: 'money', socialSecurity: 'money',
    lifeIns: 'money', healthIns: 'money', parentsHealth: 'money', spouseLife: 'money', annuity: 'money',
    pvd: 'money', gpf: 'money', nsf: 'money', rmf: 'money', ssf: 'money', thaiEsg: 'money', thaiEsgxNew: 'money', thaiEsgxLtf: 'money',
    homeLoan: 'money', homeBuild: 'money', eReceipt: 'money', eReceiptOtop: 'money', politic: 'money', donationEdu: 'money', donation: 'money'
  };
  var SIM_KEYS = ['rmf', 'thaiEsg', 'annuity', 'lifeIns', 'healthIns', 'parentsHealth', 'nsf', 'donationEdu', 'donation'];
  var FILL_KEYS = ['rmf', 'thaiEsg']; // ช่องที่มีปุ่มเติมเต็มสิทธิในแบบฟอร์ม
  var CAT_TYPES = ['salary', 'service', 'other', 'none'];
  var CAT_LABEL = { salary: 'catSalary', service: 'catService', other: 'catOther', none: 'catNone' };
  var SRC_LABEL = { budget: 'srcBudget', ins: 'srcIns', fund: 'srcFund', receipts: 'srcReceipts', salary: 'srcSalary' };

  /* ══════ สถานะ ══════ */
  var years = [], rules = {}, sso = null, biz = null, extraReady = false, ui = loadUi();
  function loadUi() {
    var u = null;
    try { u = JSON.parse(localStorage.getItem(UI_KEY) || 'null'); } catch (e) {}
    return isObj(u) ? u : {};
  }
  function saveUi() { write(UI_KEY, ui); }
  function R() { return rules[ui.year]; }
  function adYear() { return ui.year - 543; }
  function isCurrentYear() { return adYear() === new Date().getFullYear(); }

  function yearData() {
    var all = rd(YEARS_KEY, {}), d = isObj(all) ? all[ui.year] : null;
    if (!isObj(d)) d = {};
    if (!isObj(d.v)) d.v = {};
    if (!isObj(d.sim)) d.sim = {};
    if (!isObj(d.net)) d.net = {};
    return d;
  }
  function saveYearData(d) {
    var all = rd(YEARS_KEY, {});
    if (!isObj(all)) all = {};
    all[ui.year] = d;
    write(YEARS_KEY, all);
  }

  /* ══════ ข้อมูลจากหน้าอื่น ══════ */
  function catMap() {
    var m = rd(CATMAP_KEY, {});
    return isObj(m) ? m : {};
  }
  function catType(map, id) { return CAT_TYPES.indexOf(map[id]) >= 0 ? map[id] : id === 'cat-salary' ? 'salary' : 'none'; }

  function zeros() { return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; }

  function budgetIncome() {
    var recs = rd(REC_KEY, []), cats = rd(CAT_KEY, []), map = catMap(), y = String(adYear());
    if (!Array.isArray(recs)) recs = [];
    if (!Array.isArray(cats)) cats = [];
    var out = { salary: 0, service: 0, other: 0, cats: [], months: zeros() }, byCat = {}, lastMonth = 0;
    recs.forEach(function (r) {
      if (!r || r.type !== 'income' || typeof r.date !== 'string' || r.date.slice(0, 4) !== y) return;
      var amt = Number(r.amount) || 0;
      byCat[r.categoryId] = (byCat[r.categoryId] || 0) + amt;
      var tt = catType(map, r.categoryId);
      if (tt === 'none') return;
      out[tt] += amt;
      if (tt === 'salary') {
        var mo = parseInt(r.date.slice(5, 7), 10) || 0;
        lastMonth = Math.max(lastMonth, mo);
        if (mo >= 1 && mo <= 12) out.months[mo - 1] += amt;
      }
    });
    // ทั้งปี (ประมาณ): เงินเดือนเฉลี่ยต่อเดือนถึงเดือนล่าสุดที่บันทึก × 12 — เฉพาะ 40(1) ที่เข้าเป็นประจำ
    out.monthly = lastMonth > 0 ? out.months[lastMonth - 1] : 0; // เงินเดือนเดือนล่าสุด → แท็บเงินเดือนสุทธิ
    if (ui.proj && isCurrentYear() && lastMonth > 0 && lastMonth < 12) {
      out.salary = out.salary / lastMonth * 12;
      out.months = zeros().map(function () { return out.salary / 12; });
    }
    var seen = {};
    cats.forEach(function (c) {
      if (!c || c.type !== 'income') return;
      seen[c.id] = 1;
      out.cats.push({ id: c.id, name: c.name, amount: byCat[c.id] || 0, type: catType(map, c.id) });
    });
    Object.keys(byCat).forEach(function (id) {
      if (!seen[id]) out.cats.push({ id: id, name: id, amount: byCat[id], type: catType(map, id) });
    });
    return out;
  }

  var insLoading = false;
  function insuranceRaw() {
    var pol = rd(INS_POL_KEY, null), y = adYear();
    if (Array.isArray(pol) && pol.length) {
      if (window.InsuranceCalc) return window.InsuranceCalc.taxSummary(pol, y).raw;
      // มีกรมธรรม์แต่หน้านี้ยังไม่โหลดตัวคำนวณ — โหลด insurance-calc.js ครั้งเดียวแล้ววาดใหม่ (ระหว่างนี้ใช้สรุปที่หน้าประกันเขียนไว้)
      if (!insLoading) {
        insLoading = true;
        var s = document.createElement('script');
        s.src = 'insurance-calc.js';
        s.onload = function () { refresh(); };
        document.head.appendChild(s);
      }
    }
    var sum = rd(INS_SUM_KEY, null);
    var yr = isObj(sum) && isObj(sum.years) ? sum.years[y] : null;
    return isObj(yr) && isObj(yr.raw) ? yr.raw : null;
  }

  function fundSums() {
    var log = rd(FUND_KEY, []), y = adYear(), out = { rmf: 0, ssf: 0, thaiEsg: 0 };
    if (!Array.isArray(log)) return out;
    log.forEach(function (r) {
      if (!r || !isFinite(r.ts) || new Date(r.ts).getFullYear() !== y) return;
      var amt = Number(r.amt) || 0;
      if (r.cat === 'rmf') out.rmf += amt;
      else if (r.cat === 'ssf') out.ssf += amt;
      else if (r.cat === 'esg') out.thaiEsg += amt;
    });
    return out;
  }

  /* ป้ายลดหย่อนจากคลังใบเสร็จ { ช่อง: ยอด } ของปีนี้ — เฉพาะช่องที่กฎของปีนั้นยังมี (null = มาตรการหมดแล้ว ไม่เติม) */
  var RCPT_FIELDS = ['eReceipt', 'eReceiptOtop', 'politic', 'donationEdu', 'donation'];
  function receiptTags() {
    var sum = rd(RCPT_SUM_KEY, null), yr = isObj(sum) && isObj(sum.years) ? sum.years[adYear()] : null, out = {};
    if (!isObj(yr)) return out;
    RCPT_FIELDS.forEach(function (k) { if (Number(yr[k]) > 0 && C.available(R(), k)) out[k] = Number(yr[k]); });
    return out;
  }

  /** ค่าที่ดึงมา { key: { v, src } } */
  function pulled(d) {
    var p = {}, b = budgetIncome();
    function set(k, v, src) { if (v > 0) p[k] = { v: Math.round(v * 100) / 100, src: src }; }
    set('salary', b.salary, 'budget'); set('service', b.service, 'budget'); set('other', b.other, 'budget');
    var ins = insuranceRaw();
    if (ins) {
      set('lifeIns', ins.life, 'ins'); set('healthIns', ins.health, 'ins'); set('parentsHealth', ins.parentsHealth, 'ins');
      set('spouseLife', ins.spouseLife, 'ins'); set('annuity', ins.annuity, 'ins');
    }
    var f = fundSums();
    set('rmf', f.rmf, 'fund'); set('ssf', f.ssf, 'fund'); set('thaiEsg', f.thaiEsg, 'fund');
    var rt = receiptTags();
    Object.keys(rt).forEach(function (k) { set(k, rt[k], 'receipts'); });
    /* ประกันสังคมจากเงินเดือน: ช่องเงินเดือนทั้งปีที่พิมพ์ ÷ 12 > รายเดือนใน budget > เงินเดือนที่พิมพ์ในแท็บเงินเดือนสุทธิ */
    var annual = typedNum(d.v.salary), mine = typedNum(d.net.salary);
    if (sso && !d.net.noSso) {
      var each = annual != null ? annual / 12 : b.salary > 0 ? null : mine;
      set('socialSecurity', C.ssoYear(sso, each == null ? b.months : zeros().map(function () { return each; }), adYear()), 'salary');
    }
    p._monthly = annual != null ? Math.round(annual / 12 * 100) / 100 : b.monthly;
    p._cats = b.cats;
    return p;
  }

  function typedNum(s) { if (s == null || s === '') return null; var n = Number(s); return isFinite(n) ? n : null; }
  /** ค่าที่ใช้คำนวณ: พิมพ์เอง > ดึงมา > 0 */
  function inputs(d, pl) {
    var o = {};
    Object.keys(FIELDS).forEach(function (k) {
      var v = typedNum(d.v[k]);
      o[k] = v != null ? v : pl[k] ? pl[k].v : 0;
    });
    return o;
  }

  /* ══════ สร้างฟอร์มตามกฎของปี ══════ */
  function buildForm() {
    var rr = R();
    [].forEach.call(document.querySelectorAll('[data-fields]'), function (box) {
      box.innerHTML = box.getAttribute('data-fields').split(',').filter(function (k) { return C.available(rr, k); }).map(function (k) {
        var id = 'tx_' + k, kind = FIELDS[k], ctl;
        if (kind === 'bool') {
          ctl = '<select id="' + id + '" data-key="' + k + '"><option value="0">' + t('optNo') + '</option><option value="1">' + t('optYes') + '</option></select>';
        } else {
          ctl = '<input id="' + id + '" data-key="' + k + '" type="text" data-num autocomplete="off" inputmode="' + (kind === 'count' ? 'numeric' : 'decimal') + '">';
        }
        return '<div class="field"><label for="' + id + '">' + esc(t('f_' + k)) + '<span class="badge accent" data-src="' + k + '" hidden></span></label>' +
          ctl + '<div class="tx-used" data-used="' + k + '"></div>' +
          (FILL_KEYS.indexOf(k) >= 0 ? '<button class="btn primary" type="button" data-max="' + k + '" hidden></button>' : '') + '</div>';
      }).join('');
    });
  }

  function fillForm(d, pl) {
    var active = document.activeElement;
    [].forEach.call(document.querySelectorAll('#txForm [data-key]'), function (el) {
      var k = el.getAttribute('data-key');
      if (el.tagName !== 'INPUT') { if (el !== active) el.value = d.v[k] != null ? d.v[k] : '0'; return; }
      setNum(el, d.v[k]);
      el.placeholder = pl[k] ? fmt(pl[k].v, pl[k].v % 1 ? 2 : 0) : '0';
      el.classList.toggle('pulled', !!pl[k]);
    });
  }

  function renderCats(pl) {
    var cats = pl._cats || [];
    $('txCats').innerHTML = cats.length ? cats.map(function (c) {
      return '<div class="tx-cat"><span>' + esc(c.name) + '</span><span class="amt">' + baht(c.amount) + '</span>' +
        '<select class="select" data-cat="' + esc(c.id) + '" aria-label="' + esc(c.name) + '">' + CAT_TYPES.map(function (tt) {
          return '<option value="' + tt + '"' + (tt === c.type ? ' selected' : '') + '>' + t(CAT_LABEL[tt]) + '</option>';
        }).join('') + '</select></div>';
    }).join('') : '<div class="empty"><p>' + t('catEmpty') + '</p></div>';
  }

  /* ══════ วาดผล ══════ */
  function renderYearSeg() {
    $('txYear').innerHTML = years.map(function (y) {
      return '<option value="' + y + '"' + (y === ui.year ? ' selected' : '') + '>' + esc(t('yearLabel', { y: y })) + '</option>';
    }).join('');
    var proj = $('txProj');
    proj.hidden = !isCurrentYear();
    [].forEach.call(proj.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-proj') === (ui.proj ? 1 : 0))); });
  }

  function renderFieldNotes(d, pl, res) {
    [].forEach.call(document.querySelectorAll('[data-src]'), function (el) {
      var k = el.getAttribute('data-src'), use = pl[k] && typedNum(d.v[k]) == null;
      el.hidden = !use;
      el.textContent = use ? t(SRC_LABEL[pl[k].src]) : '';
    });
    [].forEach.call(document.querySelectorAll('[data-used]'), function (el) {
      var k = el.getAttribute('data-used'), it = res.items[k], msg = '';
      if (it && FIELDS[k] === 'money' && it.raw > 0) {
        if (k === 'annuity' && it.toLife > 0) msg = t('usedAnnuity', { a: baht(it.toLife), b: baht(it.toRetire) });
        else if (it.ded < it.raw - 0.005) msg = t('usedCap', { v: baht(it.ded) });
      }
      el.textContent = msg;
      el.classList.toggle('info', k === 'annuity' && msg !== '' && !(it.ded < it.raw - 0.005));
    });
  }

  /** ปุ่มเติมเต็มสิทธิ / คืนค่าเดิมหลังกดเติม (ค่าที่พิมพ์ไว้ก่อนต้องเรียกกลับได้) */
  var filled = {}; // { ช่อง: { year, prev: ข้อความเดิม | null, now } }
  function renderFill(d, inp) {
    [].forEach.call(document.querySelectorAll('[data-max]'), function (b) {
      var k = b.getAttribute('data-max'), u = filled[k], room = C.room(R(), inp, k);
      var undo = !!u && u.year === ui.year && d.v[k] === u.now, to = Math.floor(inp[k] + room);
      b.hidden = !undo && !(room >= 1);
      b.classList.toggle('primary', !undo);
      b.setAttribute('data-to', undo ? '' : to);
      b.textContent = undo ? t('undoFill', { v: fmt(u.shown) }) : t('fillMax', { v: fmt(to) });
      if (undo) return;
      b.setAttribute('data-shown', inp[k]);
    });
  }

  var STEP_TICK = '<span class="tick"><svg viewBox="0 0 20 20"><path d="M5 10.5l3.5 3.5L15 7"/></svg></span>';
  function renderPanel(res) {
    var rr = R(), b = res.balance, st = res.brackets;
    if (res.withheld > 0) setBig(b > 0 ? t('kPay') : b < 0 ? t('kRefund') : t('kEven'), Math.abs(b));
    else setBig(t('kTax'), res.tax);
    var box = $('txSteps');
    if (box.children.length !== st.length) {
      box.style.setProperty('--k', st.length);
      box.innerHTML = st.map(function (x, i) {
        return '<div class="tx-step" style="--sc:var(--tx-s' + Math.min(i + 1, 8) + ')"><span class="room"><span class="bar" style="height:' + Math.round(16 + i * 84 / Math.max(1, st.length - 1)) + '%"><span class="fil"></span></span></span>' + STEP_TICK + '<span></span></div>';
      }).join('');
    }
    [].forEach.call(box.children, function (el, i) {
      var x = st[i], width = x.upTo == null ? x.from : x.upTo - x.from; // ขั้นสุดท้ายไม่มีเพดาน: เต็มแท่งที่ 2 เท่าของจุดเริ่ม
      el.classList.toggle('on', x.taxable > 0);
      el.querySelector('.fil').style.height = Math.min(100, x.taxable / width * 100).toFixed(1) + '%';
      el.lastChild.textContent = pct(x.rate) + '%';
    });
    box.setAttribute('aria-label', t('stepsAria', { m: pct(res.marginalRate) }));
    var dl = rr.deadlines && parseYmd(rr.deadlines.online), dp = rr.deadlines && parseYmd(rr.deadlines.paper), n = dl ? daysUntil(dl) : 0;
    $('txDue').innerHTML = !dl ? '' : '<span>' + t('kDeadline') + '</span><b>' + fmtDate(dl) + '</b><small>' +
      (n < 0 ? t('kDeadlinePast') : n === 0 ? t('kDeadlineToday') : t('kDeadlineLeft', { n: fmt(n), p: dp ? fmtDate(dp) : '—' })) + '</small>';
    setAlerts(res.minTaxApplied ? [callout('info', t('alertMin', { v: baht(res.minTax) }))] : []);
  }
  function setAlerts(list) { $('txAlerts').innerHTML = list.join(''); $('txAlerts').hidden = !list.length; }

  function kvRow(k, v, cls, kcls) { return '<div class="k' + (kcls ? ' ' + kcls : '') + '">' + k + '</div><div class="v' + (cls ? ' ' + cls : '') + '">' + v + '</div>'; }
  function renderSummary(res) {
    var v = { income: res.assessable, expenses: res.expenses, net: res.net, tax: res.tax, withheld: res.withheld };
    C.GROUPS.forEach(function (g) { v[g.key] = res.groups[g.key]; });
    Object.keys(v).forEach(function (k) { cells(k, v[k]); }); // แถวทั้งปีปัดเป็นบาท (ยอดเต็มอยู่ในข้อความอ่านหน้าจอและแถวที่กาง)
    $('txTaxKv').innerHTML = kvRow(t('kAverage'), t('kTaxSub', { e: pct(res.effectiveRate, 1), m: pct(res.marginalRate) })) + kvRow(t('sProg'), baht(res.progressiveTax)) +
      (res.minTax > 0 ? kvRow(t('sMin'), baht(res.minTax)) : '');

    var used = res.retire.used, cap = res.retire.cap, full = used >= cap;
    var rows = C.RETIRE_ORDER.map(function (k) {
      var v = k === 'annuity' ? res.items.annuity.toRetire : res.items[k].ded;
      return v > 0 ? kvRow(esc(t('f_' + k)), baht(v)) : '';
    }).join('');
    $('txRetire').innerHTML =
      '<div class="row"><span>' + t('rUsed', { u: baht(used), c: baht(cap) }) + '</span><span class="badge ' + (full ? 'warn' : 'accent') + '">' +
      (full ? t('rFull') : t('rLeft', { v: baht(cap - used) })) + '</span></div>' +
      '<div class="tx-bar' + (full ? ' full' : '') + '"><span style="width:' + Math.min(100, cap ? used / cap * 100 : 0).toFixed(1) + '%"></span></div>' +
      (rows ? '<div class="kv">' + rows + '</div>' : '');

    var pick = -1;
    res.brackets.forEach(function (b, i) { if (res.net > b.from || (i === 0)) pick = i; });
    $('txBrackets').innerHTML = '<thead><tr><th>' + t('thRange') + '</th><th>' + t('thRate') + '</th><th>' + t('thTax') + '</th></tr></thead><tbody>' +
      res.brackets.map(function (b, i) {
        var range = b.upTo == null ? t('over', { v: fmt(b.from) }) : fmt(b.from === 0 ? 0 : b.from + 1) + '–' + fmt(b.upTo);
        return '<tr' + (i === pick ? ' class="pick"' : '') + '><td>' + range + '</td><td>' + pct(b.rate) + '%</td><td>' + (b.tax > 0 ? baht(b.tax) : '—') + '</td></tr>';
      }).join('') + '</tbody>';
  }

  /* ══════ ถ้าซื้อเพิ่ม ══════ */
  function simExtras(d, except) {
    var e = {};
    SIM_KEYS.forEach(function (k) { if (k !== except) { var v = typedNum(d.sim[k]); if (v > 0) e[k] = v; } });
    return e;
  }
  function addTo(inp, extra) {
    var o = {};
    Object.keys(inp).forEach(function (k) { o[k] = inp[k]; });
    Object.keys(extra).forEach(function (k) { o[k] = (Number(o[k]) || 0) + extra[k]; });
    return o;
  }

  function buildSim() {
    var rr = R();
    $('txSim').innerHTML = SIM_KEYS.filter(function (k) { return C.available(rr, k); }).map(function (k) {
      return '<div class="tx-sim-row" data-sim-row="' + k + '"><label class="nm" for="txs_' + k + '">' + esc(t('f_' + k)) + '</label>' +
        '<input class="input" id="txs_' + k + '" data-sim="' + k + '" type="text" data-num autocomplete="off" inputmode="decimal" placeholder="0">' +
        '<button class="btn sm" type="button" data-fill="' + k + '">' + t('simFill') + '</button>' +
        '<div class="meta"></div></div>';
    }).join('');
  }

  function renderSim(d, inp, res) {
    var rr = R();
    var all = simExtras(d);
    [].forEach.call(document.querySelectorAll('[data-sim-row]'), function (row) {
      var k = row.getAttribute('data-sim-row'), input = row.querySelector('input'), btn = row.querySelector('[data-fill]');
      setNum(input, d.sim[k]);
      var others = addTo(inp, simExtras(d, k));
      var rm = C.room(rr, others, k), use = C.useful(rr, others, k);
      var mine = all[k] || 0;
      var gain = mine > 0 ? C.simulate(rr, others, (function () { var e = {}; e[k] = mine; return e; })()).saved : 0;
      var meta = '<span class="badge">' + t('simUsed', { v: baht(res.items[k].ded) }) + '</span>' +
        '<span class="badge ' + (rm > 0 ? 'accent' : '') + '">' + (rm > 0 ? t('simRoom', { v: rm === Infinity ? '∞' : baht(rm) }) : t('simRoomNone')) + '</span>' +
        (rm > 0 && rm !== Infinity && use > 0 && use < rm - 0.5 ? '<span class="badge">' + t('simUseful', { v: baht(use) }) + '</span>' : '') +
        (gain > 0 ? '<span class="gain">' + t('simGain', { v: baht(gain) }) + '</span>' : '');
      row.querySelector('.meta').innerHTML = meta;
      var fill = rm === Infinity ? 0 : Math.ceil(use);
      btn.disabled = !(fill > 0) || Math.abs(mine - fill) < 0.01;
      btn.setAttribute('data-room', fill > 0 ? String(fill) : '');
    });

    var s = C.simulate(rr, inp, all);
    $('txSimHead').textContent = s.saved > 0 ? t('simGain', { v: baht(s.saved) }) : '';
    var h = kvRow(t('simSpend'), baht(s.spend)) + kvRow(t('simSaved'), baht(s.saved), s.saved > 0 ? 'tx-gain' : '') + kvRow(t('simAfter'), baht(s.after.tax), 'total') +
      kvRow(t('simRatio'), s.spend > 0 ? pct(s.ratio, 1) + '%' : '—') + kvRow(t('simNet'), baht(s.before.net) + ' → ' + baht(s.after.net)) +
      kvRow(t('simMarginal'), pct(s.before.marginalRate) + '% → ' + pct(s.after.marginalRate) + '%') +
      kvRow(t('sTax'), baht(s.before.tax) + ' → ' + baht(s.after.tax));
    if (s.after.withheld > 0) {
      var b0 = s.before.balance, b1 = s.after.balance;
      h += kvRow(t('simBalance'), (b0 > 0 ? '' : '+') + baht(-b0) + ' → ' + (b1 > 0 ? '' : '+') + baht(-b1), b1 > 0 ? 'risk' : '');
    }
    $('txSimKv').innerHTML = h;

    var badge = $('txDaysLeft');
    if (isCurrentYear()) {
      var n = new Date(), end = new Date(n.getFullYear(), 11, 31);
      badge.textContent = t('simDays', { n: fmt(daysUntil(end)) });
      badge.hidden = false;
    } else badge.hidden = true;
  }

  /* ══════ เงินเดือนสุทธิ / VAT + หัก ณ ที่จ่าย — ใช้แผงยอด (#txBig) และ #txAlerts ร่วมกัน วาดเฉพาะตอนแท็บนั้นเปิด ══════ */
  function ymd(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function press(box, attr, val) {
    [].forEach.call($(box).querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)); });
  }
  /** ไฟล์กฎของแท็บโหลดไม่ได้ → แจ้งแทนผล */
  function noRules(tab, label) {
    if (ui.tab !== tab) return;
    setBig(label, 0);
    setAlerts(extraReady ? [callout('err', t('alertRules'))] : []);
  }

  function renderNet(d, pl, inp) {
    $('txnSso').checked = !d.net.noSso;
    $('txnDed').checked = !d.net.basic;
    var el = $('txn_salary'), typed = typedNum(d.net.salary);
    setNum(el, d.net.salary);
    el.placeholder = fmt(pl._monthly || 0, pl._monthly % 1 ? 2 : 0);
    el.classList.toggle('pulled', pl._monthly > 0);
    var r = sso ? C.netPay(R(), sso, {
      monthly: typed != null ? typed : pl._monthly, noSso: !!d.net.noSso, deductions: d.net.basic ? {} : inp,
      date: isCurrentYear() ? ymd(new Date()) : adYear() + '-12-31'
    }) : { sso: 0, tax: 0, netYear: 0 };
    cells('nSso', r.sso, true); cells('nTax', r.tax, true); cells('nYear', r.netYear, true);
    if (!sso) return noRules('net', t('nHead'));
    if (ui.tab !== 'net') return;
    setBig(t('nHead'), r.net, true);
    setAlerts([]);
  }

  function bizUi() { if (!isObj(ui.biz)) ui.biz = {}; return ui.biz; }
  var TYPE_ORDER = ['service', 'hire', 'professional', 'rent', 'ads', 'transport', 'promo', 'contest']; // ประเภทใหม่ในไฟล์กฎที่ไม่อยู่ในนี้ = ต่อท้าย
  function typeRank(w) { var i = TYPE_ORDER.indexOf(w.key); return i < 0 ? 99 : i; }
  function buildBiz() {
    $('txbType').innerHTML = (biz ? biz.wht.slice().sort(function (a, b) { return typeRank(a) - typeRank(b); }).map(function (w) { return [w.key, 'w_' + w.key, pct(w.rate) + '%']; }) : []).concat([['none', 'w_goods', t('noWht')]]).map(function (x) {
      return '<button class="btn" type="button" data-type="' + x[0] + '"><span>' + esc(t(x[1])) + '</span><span>' + x[2] + '</span></button>';
    }).join('');
    if (!$('txb_date').value) $('txb_date').value = ymd(new Date());
  }
  function renderBiz() {
    var b = bizUi(), mode = b.vat === 'incl' || b.vat === 'none' ? b.vat : 'add';
    press('txbVat', 'data-vat', mode);
    $('txbEwht').checked = !!b.ewht;
    setNum($('txb_amount'), b.amount); setNum($('txb_contract'), b.contract);
    var type = biz && biz.wht.some(function (w) { return w.key === b.type; }) ? b.type : 'none';
    press('txbType', 'data-type', type);
    $('txbEwhtBox').hidden = type === 'none';
    var r = biz ? C.bizPay(biz, { amount: b.amount, vat: mode, type: type, ewht: !!b.ewht, contract: b.contract, date: $('txb_date').value || ymd(new Date()) }) : { base: 0, vat: 0, wht: 0 };
    $('txb_contract').placeholder = fmt(r.base, r.base % 1 ? 2 : 0);
    $('txbVatLb').textContent = mode === 'none' || !biz ? t('lnVat0') : t('lnVat', { r: pct(r.vatRate) });
    $('txbWhtLb').textContent = type === 'none' || r.belowMin ? t('lnWht0') : t('lnWht', { r: pct(r.whtRate) });
    cells('bBase', r.base, true); cells('bVat', r.vat, true); cells('bWht', r.wht, true);
    if (!biz) return noRules('biz', t('bTransfer'));
    if (ui.tab !== 'biz') return;
    setBig(t('bTransfer'), r.transfer, true);
    var day = function (s) { return fmtDate(parseYmd(s)); }, al = [];
    if (r.belowMin) al.push(callout('info', t('bBelow', { v: baht(biz.whtMin.amount) })));
    if (r.vatExpired) al.push(callout('warn', t('bVatExpired', { r: pct(biz.vat.rate), d: day(biz.vat.to), s: pct(biz.vat.statutoryRate) })));
    if (r.ewhtOut) al.push(callout('warn', t('bEwhtOut', { r: pct(biz.ewht.rate), a: day(biz.ewht.from), b: day(biz.ewht.to) })));
    setAlerts(al);
  }

  /* ══════ รวม ══════ */
  function render() {
    if (!R()) return;
    var d = yearData(), pl = pulled(d), inp = inputs(d, pl), res = C.compute(R(), inp);
    renderYearSeg();
    fillForm(d, pl);
    renderCats(pl);
    renderFieldNotes(d, pl, res);
    renderFill(d, inp);
    renderSummary(res);
    renderSim(d, inp, res);
    renderNet(d, pl, inp);
    renderBiz();
    if (ui.tab === 'calc') renderPanel(res);
  }
  function rebuild() { buildForm(); buildSim(); buildBiz(); render(); }
  function refresh() { render(); }

  /* #sim (ลิงก์จาก invest-fund.html, และ ui.tab ที่เก็บไว้จากหน้าเดิม) = แท็บทั้งปี + กางกล่อง "ถ้าซื้อเพิ่ม" */
  var TABS = ['calc', 'net', 'biz'];
  function hashTab() { var h = location.hash.slice(1); return h === 'sim' || TABS.indexOf(h) >= 0 ? h : null; }
  function openSim() { $('txSimBox').open = true; $('txSimBox').scrollIntoView({ block: 'start' }); }
  function showTab(tab) {
    var sim = tab === 'sim';
    if (TABS.indexOf(tab) < 0) tab = 'calc';
    ui.tab = tab;
    [].forEach.call(document.querySelectorAll('#txTabs .tab'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === tab)); });
    [].forEach.call(document.querySelectorAll('.tx-page [data-panel]'), function (p) { p.hidden = p.getAttribute('data-panel') !== tab; });
    $('txYear').hidden = tab === 'biz'; // VAT/หัก ณ ที่จ่ายขึ้นกับวันที่จ่าย ไม่ใช่ปีภาษี
    $('txSteps').hidden = $('txDue').hidden = tab !== 'calc';
    render();
    if (sim) openSim();
  }

  function onFormInput(e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-key');
    if (!k) return;
    var d = yearData();
    var v = FIELDS[k] === 'bool' ? el.value : rawNum(el.value);
    if (v === '' || (FIELDS[k] === 'bool' && v === '0')) delete d.v[k];
    else d.v[k] = v;
    saveYearData(d);
    render();
  }
  function onSimInput(e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-sim');
    if (!k) return;
    var d = yearData();
    var v = rawNum(el.value);
    if (v === '') delete d.sim[k]; else d.sim[k] = v;
    saveYearData(d);
    render();
  }

  function bind() {
    $('txYear').addEventListener('change', function () { ui.year = +this.value; saveUi(); rebuild(); });
    /* ช่องจำนวนเงิน: เข้าช่อง = ตัวเลขดิบ ออกจากช่อง = จัดรูปใหม่จากค่าที่เก็บ */
    document.querySelector('.tx-page').addEventListener('focusin', function (e) { var el = e.target; if (el.hasAttribute('data-num') && /,/.test(el.value)) { el.value = rawNum(el.value); el.select(); } }); // เปลี่ยนค่าแล้วส่วนที่เลือกไว้หาย → เลือกใหม่
    document.querySelector('.tx-page').addEventListener('focusout', function (e) { if (e.target.hasAttribute('data-num')) e.target.value = showNum(rawNum(e.target.value)); });
    $('txForm').addEventListener('click', function (e) {
      var b = e.target.closest('[data-max]'); if (!b) return;
      var k = b.getAttribute('data-max'), to = b.getAttribute('data-to'), d = yearData();
      if (to) {
        filled[k] = { year: ui.year, prev: d.v[k] != null ? d.v[k] : null, shown: +b.getAttribute('data-shown'), now: to };
        d.v[k] = to;
      } else {
        if (filled[k].prev == null) delete d.v[k]; else d.v[k] = filled[k].prev;
        delete filled[k];
      }
      saveYearData(d); render();
    });
    $('txProj').addEventListener('click', function (e) {
      var b = e.target.closest('[data-proj]'); if (!b) return;
      ui.proj = b.getAttribute('data-proj') === '1'; saveUi(); render();
    });
    $('txTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      showTab(b.getAttribute('data-tab')); saveUi();
    });
    $('txForm').addEventListener('input', onFormInput);
    $('txForm').addEventListener('change', function (e) {
      var sel = e.target.closest && e.target.closest('[data-cat]');
      if (sel) {
        var m = catMap(); m[sel.getAttribute('data-cat')] = sel.value; write(CATMAP_KEY, m); render(); return;
      }
      if (e.target.tagName === 'SELECT') onFormInput(e);
    });
    $('txSim').addEventListener('input', onSimInput);
    $('txSim').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fill]'); if (!b || b.disabled) return;
      var k = b.getAttribute('data-fill'), rm = b.getAttribute('data-room');
      if (!rm) return;
      var d = yearData(); d.sim[k] = rm; saveYearData(d); render();
    });
    $('txSimClear').addEventListener('click', function () { var d = yearData(); d.sim = {}; saveYearData(d); render(); });

    function onNet(fn) { var d = yearData(); fn(d.net); saveYearData(d); render(); }
    $('txn_salary').addEventListener('input', function () { var v = rawNum(this.value); onNet(function (n) { if (v === '') delete n.salary; else n.salary = v; }); });
    $('txnSso').addEventListener('change', function () { var on = this.checked; onNet(function (n) { if (on) delete n.noSso; else n.noSso = 1; }); });
    $('txnDed').addEventListener('change', function () { var on = this.checked; onNet(function (n) { if (on) delete n.basic; else n.basic = 1; }); });
    function onBiz(fn) { fn(bizUi()); saveUi(); render(); }
    document.querySelector('[data-panel="biz"]').addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-biz');
      if (k) onBiz(function (b) { b[k] = rawNum(e.target.value); });
      else if (e.target.id === 'txb_date') render();
    });
    $('txbType').addEventListener('click', function (e) { var b = e.target.closest('[data-type]'); if (b) onBiz(function (u) { u.type = b.getAttribute('data-type'); }); });
    $('txbVat').addEventListener('click', function (e) { var b = e.target.closest('[data-vat]'); if (b) onBiz(function (u) { u.vat = b.getAttribute('data-vat'); }); });
    $('txbEwht').addEventListener('change', function () { var on = this.checked; onBiz(function (u) { u.ewht = on; }); });

    var RELEVANT = /^(budget:|tanot:insurance:|tanot:invest:thaifund$|tanot:receipts:|tanot:tax:)/;
    if (TD && TD.onChange) TD.onChange(function (keys) {
      if (!keys.length || keys.some(function (k) { return RELEVANT.test(k); })) render();
    });
    window.addEventListener('tanot:quickadd', render);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') render(); });
    window.OME_PAGE_LIVE_LANG = true;
    window.OME_LANG.onChange(function () { applyStaticI18n(); rebuild(); });
  }

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }

  function init() {
    applyStaticI18n();
    showTab(hashTab() || ui.tab); // tax.html#sim = กล่อง "ถ้าซื้อเพิ่ม" (ลิงก์จาก invest-fund.html)
    bind();
    window.addEventListener('hashchange', function () { if (hashTab()) showTab(hashTab()); });
    var extras = Promise.all([
      getJSON('tax-rules/sso.json').then(function (r) { sso = r; }, function () {}),
      getJSON('tax-rules/biz-2569.json').then(function (r) { biz = r; }, function () {})
    ]).then(function () { extraReady = true; });
    getJSON('tax-rules/index.json').then(function (idx) {
      var ys = (idx && idx.years || []).filter(function (y) { return isFinite(y); });
      return Promise.all(ys.map(function (y) {
        return getJSON('tax-rules/' + y + '.json').then(function (r) { rules[y] = r; return y; }, function () { return null; });
      }));
    }).then(function (ys) { return extras.then(function () { return ys; }); }).then(function (ys) {
      years = ys.filter(function (y) { return y != null; }).sort(function (a, b) { return a - b; });
      if (!years.length) throw new Error('no rules');
      if (years.indexOf(ui.year) < 0) ui.year = C.defaultTaxYear(new Date(), years);
      rebuild();
      if (ui.tab === 'calc' && !(C.compute(R(), inputs(yearData(), pulled(yearData()))).assessable > 0)) document.querySelector('[data-line="income"]').open = true; // ยังไม่มีเงินได้ = เริ่มกรอกตรงนี้
      if (location.hash === '#sim') openSim();
      // กำหนดยื่นทุกปีในไฟล์กฎ → การแจ้งเตือน (tanot-push.js ส่งเฉพาะเมื่อชุดเปลี่ยน · ทำงานเฉพาะ pages.dev)
      if (window.TanotPush) window.TanotPush.setReminders('tax', C.reminders(rules, new Date()));
    }).catch(function () {
      $('txAlerts').innerHTML = callout('err', t('alertRules'));
      $('txAlerts').hidden = false;
    });
  }

  init();
})();
