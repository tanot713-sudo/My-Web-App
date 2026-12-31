/* ══════════════════════════════════════════════════════════════════
   Tanot — การลงทุน · กล่องลงรายการซื้อ (ใช้ร่วม 9 ชนิด — docs/invest-redesign.md รอบ 2)
   • InvestBuy.open({ kind, sym }) — ไม่ส่ง kind = เลือกก่อนว่าซื้ออะไร (ตัวที่ถืออยู่ขึ้นก่อน · kinds = จำกัดชนิด) · ปุ่ม [data-buy="<ชนิด>"|"*"] เปิดให้เอง
   • เขียนคีย์เดิมรูปแบบเดิมทุกฟิลด์ผ่าน InvestCalc.buyRow: อ่านสด → เพิ่มท้าย → เขียน · เสร็จแล้วยิง event 'invest:buy' ที่ document
   • InvestBuy.sell({ mkt: 'th'|'us', sym }) หรือ ({ kind: 'crypto'|'gold'|'fundTh'|'fundGlobal', sym }) — กล่องขาย: ตัดจำนวนที่ถือ + ลงสมุดเทรด (สองคีย์ ไม่ครบคู่ = คืนของเดิม) สูตรอยู่ที่ InvestCalc.sellRow
   • ขายแล้วกดยกเลิกได้จากข้อความแจ้ง (undoSell): คืนสองคีย์เป็นข้อความเดิมทุกตัวอักษร เฉพาะเมื่อทั้งคู่ยังเท่ากับที่กล่องขายเขียนไว้
   • ราคาเติมจากราคาปิดของวันที่เลือก (หุ้น/บิตคอยน์จาก series 1 ปี · ทอง/NAV เฉพาะวันนี้) ไม่มีข้อมูล = เว้นว่าง · ค่าที่พิมพ์เองไม่ถูกทับ
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var IC = window.InvestCore, Calc = window.InvestCalc, P = 'tanot:invest:', esc = IC.esc;
  var L = IC.i18n({
    th: {
      pickTitle: 'ลงรายการซื้อ', held: 'ซื้อเพิ่ม', other: 'ซื้อตัวใหม่', titleOf: 'ซื้อ{x}', back: 'เลือกใหม่', cancel: 'ยกเลิก', save: 'บันทึก',
      stockTh: 'หุ้นไทย', stockUs: 'หุ้นต่างประเทศ', crypto: 'Bitcoin', gold: 'ทอง', fundTh: 'กองทุนไทย', fundGlobal: 'กองทุนต่างประเทศ', bond: 'พันธบัตร', gsb: 'สลากออมสิน', baac: 'สลาก ธ.ก.ส.',
      date: 'วันที่ซื้อ', maturity: 'วันครบกำหนด', choose: 'เลือกวัน', today: 'วันนี้', yrs: '{n} ปี', prevM: 'เดือนก่อนหน้า', nextM: 'เดือนถัดไป', month: 'เดือน', year: 'ปี', bought: 'มีรายการซื้อ',
      sym: 'ชื่อหุ้น', qty: 'จำนวนหุ้น', qtyBtc: 'จำนวน BTC', price: 'ราคาต่อหุ้น ({c})', priceBtc: 'ราคาต่อ 1 BTC ($)', priceBaht: 'ราคาต่อบาททอง (฿)', priceGram: 'ราคาต่อกรัม (฿)', nav: 'NAV ต่อหน่วย (฿)', amt: 'เงินที่จ่าย (฿)',
      type: 'ชนิดทอง', bar: 'ทองคำแท่ง', jewelry: 'ทองรูปพรรณ', unit: 'หน่วยของราคา', baht: 'บาททอง', gram: 'กรัม',
      fund: 'ชื่อกองทุน', cat: 'ประเภท', general: 'ทั่วไป', cls: 'ชนิดหน่วย', acc: 'สะสมมูลค่า', div: 'ปันผล',
      bondName: 'ชื่อรุ่น', lotName: 'ชื่อชุด', face: 'มูลค่าหน้าตั๋ว (฿)', coupon: 'ดอกเบี้ยต่อปี (%)', freq: 'จ่ายดอกเบี้ย', f4: 'ทุก 3 เดือน', f2: 'ทุก 6 เดือน', f1: 'ทุกปี',
      unitPrice: 'ราคาต่อหน่วย (฿)', units: 'จำนวนหน่วย', drawFreq: 'ออกรางวัล', d1: 'ทุกวันที่ 16', d2: 'วันที่ 1 และ 16', ev: 'ค่าคาดหวัง/หน่วย/งวด',
      same: 'เท่าครั้งก่อน {n}', pxClose: 'ราคาปิด {d}', pxNow: 'ราคาล่าสุด', pxLoad: 'กำลังหาราคา', pxNone: 'ไม่มีราคาของวันนี้ในระบบ', navSaved: 'NAV ที่บันทึกไว้',
      paid: 'รวมเงิน', newQty: 'ถือรวม', newAvg: 'ทุนเฉลี่ยใหม่', uShare: 'หุ้น', uUnit: 'หน่วย', uBaht: 'บาททอง',
      sellTitle: 'ขาย {x}', sellQty: 'จำนวนที่ขาย ({u})', sellPrice: 'ราคาขายต่อ{u} ({c})', sellAvg: 'ทุนเฉลี่ยต่อ{u} ({c})', sellAll: 'ทั้งหมด {n}', sellSave: 'บันทึกการขาย', got: 'ได้เงิน', gain: 'กำไร', loss: 'ขาดทุน', left: 'เหลือ', sold: 'ขาย {x} {n} {u}แล้ว · {r}', eOver: 'มีอยู่ {n} {u}', uGram: 'กรัม', pxOn: 'ราคาวันที่ {d}', eHalf: 'ลงสมุดเทรดแล้ว แต่จำนวนที่ถือยังไม่ลด พื้นที่ในเครื่องเต็ม', sellOn: 'วันที่ขาย', eBefore: 'วันที่ขายต้องไม่ก่อนวันที่ซื้อ {d}', undo: 'ยกเลิก', undone: 'ยกเลิกการขาย {x} แล้ว', eUndo: 'ยกเลิกไม่ได้ รายการเปลี่ยนไปหลังขาย', eUndoFull: 'ยกเลิกไม่ได้ พื้นที่ในเครื่องเต็ม', eUndoHalf: 'คืนจำนวนที่ถือแล้ว แต่ยังลบรายการขายในสมุดเทรดไม่ได้',
      eDate: 'เลือกวันที่ซื้อ', eSym: 'ใส่ชื่อหุ้น', eName: 'ใส่ชื่อ', eMaturity: 'วันครบกำหนดต้องอยู่หลังวันที่ซื้อ', eNum: 'ใส่{x}ให้มากกว่า 0', eCoupon: 'ใส่ดอกเบี้ยต่อปี', eWrite: 'บันทึกไม่ได้ พื้นที่ในเครื่องเต็ม', done: 'ลงแล้ว {x} · {d}'
    },
    en: {
      pickTitle: 'Record a purchase', held: 'Buy more', other: 'Buy something new', titleOf: 'Buy {x}', back: 'Choose again', cancel: 'Cancel', save: 'Save',
      stockTh: 'Thai stock', stockUs: 'Foreign stock', crypto: 'Bitcoin', gold: 'gold', fundTh: 'Thai fund', fundGlobal: 'Foreign fund', bond: 'bond', gsb: 'GSB lottery', baac: 'BAAC lottery',
      date: 'Bought on', maturity: 'Matures on', choose: 'Choose', today: 'Today', yrs: '{n} yr', prevM: 'Previous month', nextM: 'Next month', month: 'Month', year: 'Year', bought: 'purchase recorded',
      sym: 'Symbol', qty: 'Shares', qtyBtc: 'Amount of BTC', price: 'Price per share ({c})', priceBtc: 'Price per BTC ($)', priceBaht: 'Price per baht-weight (฿)', priceGram: 'Price per gram (฿)', nav: 'NAV per unit (฿)', amt: 'Amount paid (฿)',
      type: 'Gold type', bar: 'Gold bar', jewelry: 'Jewellery', unit: 'Price unit', baht: 'Baht-weight', gram: 'Gram',
      fund: 'Fund name', cat: 'Category', general: 'General', cls: 'Unit class', acc: 'Accumulating', div: 'Dividend',
      bondName: 'Series', lotName: 'Series', face: 'Face value (฿)', coupon: 'Interest per year (%)', freq: 'Interest every', f4: '3 months', f2: '6 months', f1: '12 months',
      unitPrice: 'Price per unit (฿)', units: 'Units', drawFreq: 'Prize draw', d1: 'The 16th', d2: 'The 1st, 16th', ev: 'Expected/unit/draw',
      same: 'Same as last: {n}', pxClose: 'Close on {d}', pxNow: 'Latest price', pxLoad: 'Finding the price', pxNone: 'No price on file for this day', navSaved: 'Saved NAV',
      paid: 'Total paid', newQty: 'You will hold', newAvg: 'New average cost', uShare: 'shares', uUnit: 'units', uBaht: 'baht-weight',
      sellTitle: 'Sell {x}', sellQty: 'Quantity to sell ({u})', sellPrice: 'Sale price, {u} ({c})', sellAvg: 'Average cost, {u} ({c})', sellAll: 'All {n}', sellSave: 'Record sale', got: 'You receive', gain: 'Profit', loss: 'Loss', left: 'Remaining', sold: 'Sold {n} {u} of {x} · {r}', eOver: 'You hold {n} {u}', uGram: 'grams', pxOn: 'Price on {d}', eHalf: 'The journal was updated but your holding was not: this device is out of storage', sellOn: 'Sold on', eBefore: 'The sale cannot be before the purchase on {d}', undo: 'Undo', undone: 'Sale of {x} undone', eUndo: 'Cannot undo: your records changed after this sale', eUndoFull: 'Cannot undo: this device is out of storage', eUndoHalf: 'Your holding is back, but the sale is still in the trade journal',
      eDate: 'Choose the purchase date', eSym: 'Enter the symbol', eName: 'Enter a name', eMaturity: 'Maturity must be after the purchase date', eNum: '{x} must be more than 0', eCoupon: 'Enter the yearly interest', eWrite: 'Could not save: this device is out of storage', done: 'Recorded {x} · {d}'
    }
  });
  var t = L.t, KINDS = ['stockTh', 'stockUs', 'fundTh', 'fundGlobal', 'gold', 'crypto', 'bond', 'gsb', 'baac'];
  var sell = null; // กล่องขายที่เปิดอยู่ (null = กล่องซื้อ)
  var dlg = null, kinds = KINDS, kind = null, vals = null, cal = null, touched = false, picked = false, priceSeq = 0;
  function $(id) { return dlg.querySelector('#' + id); }
  function icon(n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }
  function list(k) { var a = IC.lsJson(P + Calc.BUY_KEYS[k]); return Array.isArray(a) ? a : []; }
  function dt(s) { return Calc.parseYMD(s); }
  function dShort(s) { return IC.date(dt(s), { day: 'numeric', month: 'short', year: '2-digit' }); }
  function nice(n, d) { return isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: d }) : '—'; }
  function boxKind() { return sell ? sell.kind : kind; }
  function isStock(k) { return k === 'stockTh' || k === 'stockUs'; }
  function weekend(s) { var w = new Date(s + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6; }
  function today() { return Calc.thaiDate(Date.now()); }
  function lastWorkday() { var ms = Date.now(); while (weekend(Calc.thaiDate(ms))) ms -= 86400000; return Calc.thaiDate(ms); }

  /* ── หน้าแรกของกล่อง: ตัวที่ถืออยู่ → ชนิด ── */
  function heldItems() {
    var out = [];
    ['stockTh', 'stockUs', 'crypto', 'gold', 'fundTh', 'fundGlobal'].forEach(function (k) {
      if (kinds.indexOf(k) < 0) return;
      var seen = {};
      list(k).forEach(function (r) {
        if (!r) return;
        var o = isStock(k) ? { sym: r.sym, l: r.sym } : k === 'crypto' ? { l: 'Bitcoin' } : k === 'gold' ? { type: r.type === 'jewelry' ? 'jewelry' : 'bar', l: t(r.type === 'jewelry' ? 'jewelry' : 'bar') } :
          k === 'fundTh' ? { name: r.fund, l: r.fund } : { cls: r.cls, l: t('fundGlobal') + ' ' + (r.cls === 'ปันผล' ? t('div') : t('acc')) };
        if (!o.l || seen[o.l]) return;
        seen[o.l] = 1; o.kind = k; out.push(o);
      });
    });
    return out;
  }
  function drawPick() {
    var held = heldItems(); kind = null;
    var kindBtns = '<div class="buy-list">' + kinds.filter(function (k) { return k !== 'crypto' || !list(k).length; }).map(function (k) { return '<button type="button" class="list-row buy-item" data-kind="' + k + '">' + esc(cap(t(k))) + '</button>'; }).join('') + '</div>';
    dlg.innerHTML = '<div class="dialog-head"><h2 id="buyTitle">' + esc(t('pickTitle')) + '</h2></div><div class="dialog-body">' +
      (held.length ? '<h3>' + esc(t('held')) + '</h3><div class="buy-list" data-i18n-skip>' + held.map(function (o, i) { return '<button type="button" class="list-row buy-item" data-held="' + i + '">' + esc(o.l) + '</button>'; }).join('') + '</div>' +
        (kinds.length > 2 ? '<details class="disclosure buy-more"><summary>' + esc(t('other')) + '</summary>' + kindBtns + '</details>' : '<h3>' + esc(t('other')) + '</h3>' + kindBtns) : kindBtns) +
      '</div><div class="dialog-foot"><button type="button" class="btn" data-close>' + esc(t('cancel')) + '</button></div>';
    dlg._held = held;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ── ฟอร์ม ── */
  function field(id, label, input) { return '<div class="field"><label for="' + id + '">' + esc(label) + '</label>' + input + '</div>'; }
  function txt(id, label, v, listId, ph) { return field(id, label, '<input type="text" id="' + id + '" autocomplete="off" spellcheck="false" value="' + esc(v || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (listId ? ' list="' + listId + '"' : '') + (id === 'buySymbol' ? ' autocapitalize="characters"' : '') + '>'); }
  function numIn(id, label, v) { return field(id, label, '<input type="number" inputmode="decimal" step="any" min="0" id="' + id + '" value="' + (v == null ? '' : v) + '">'); }
  function sel(id, label, opts, v) { return field(id, label, '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'); }
  function dateRow(id, label) { return '<button type="button" class="buy-date" id="' + id + '" aria-expanded="false" aria-controls="buyCal"><span>' + esc(label) + '</span><b></b>' + icon('calendar') + '</button>'; }
  function datalist(id, a) { var seen = {}; return '<datalist id="' + id + '">' + a.filter(function (s) { if (!s || seen[s]) return false; seen[s] = 1; return true; }).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>'; }
  /* รางวัลคาดหวังต่องวดจากตารางรางวัลที่กรอกไว้ในหน้าสลาก (ค่าเดียวกับที่ฟอร์มเดิมเติมให้หลังกดคำนวณ) */
  function savedEv(k) { var s = IC.lsJson(P + Calc.BUY_KEYS[k] + ':tiers'), v = s && Array.isArray(s.tiers) ? Calc.evPerUnitPerDraw(s.tiers) : 0; return v > 0 ? Math.round(v * 1e4) / 1e4 : 0; }

  function drawForm(o) {
    kind = o.kind; touched = false;
    vals = { date: isStock(kind) ? lastWorkday() : today(), maturity: '' };
    var old = list(kind), h = dateRow('buyOn', t('date'));
    if (isStock(kind)) {
      var w = IC.lsJson(P + 'hub:watch:' + (kind === 'stockTh' ? 'thai' : 'global'));
      h += txt('buySymbol', t('sym'), o.sym, 'buySyms', kind === 'stockTh' ? 'PTT' : 'AAPL') + datalist('buySyms', old.map(function (r) { return r && r.sym; }).concat(Calc.stockWatch(w, []))) +
        numIn('buyQty', t('qty')) + '<div id="buySame"></div>' + numIn('buyPrice', t('price', { c: kind === 'stockTh' ? '฿' : '$' }));
    } else if (kind === 'crypto') {
      h += numIn('buyQty', t('qtyBtc')) + '<div id="buySame"></div>' + numIn('buyPrice', t('priceBtc'));
    } else if (kind === 'gold') {
      h += sel('buyType', t('type'), [['bar', t('bar')], ['jewelry', t('jewelry')]], o.type || 'bar') + numIn('buyAmt', t('amt')) + '<div id="buySame"></div>' + sel('buyUnit', t('unit'), [['baht', t('baht')], ['gram', t('gram')]], 'baht') + numIn('buyPrice', t('priceBaht'));
    } else if (kind === 'fundTh') {
      h += txt('buyName', t('fund'), o.name, 'buyNames', 'SCBRMS50') + datalist('buyNames', old.map(function (r) { return r && r.fund; })) +
        sel('buyCat', t('cat'), [['general', t('general')], ['rmf', 'RMF'], ['ssf', 'SSF'], ['esg', 'Thai ESG']], 'general') + numIn('buyAmt', t('amt')) + '<div id="buySame"></div>' + numIn('buyPrice', t('nav'));
    } else if (kind === 'fundGlobal') {
      h += sel('buyCls', t('cls'), [['สะสมมูลค่า', t('acc')], ['ปันผล', t('div')]], o.cls || 'สะสมมูลค่า') + numIn('buyAmt', t('amt')) + '<div id="buySame"></div>' + numIn('buyPrice', t('nav'));
    } else {
      h += dateRow('buyMaturity', t('maturity')) + '<div class="buy-chips">' + (kind === 'bond' ? [3, 5, 7, 10] : [1, 2, 3]).map(function (n) { return '<button type="button" class="chip" data-yrs="' + n + '">' + esc(t('yrs', { n: n })) + '</button>'; }).join('') + '</div>' +
        txt('buyName', t(kind === 'bond' ? 'bondName' : 'lotName'), o.name, 'buyNames') + datalist('buyNames', old.map(function (r) { return r && r.name; }));
      if (kind === 'bond') h += numIn('buyFace', t('face'), 100000) + numIn('buyCoupon', t('coupon'), 3) + sel('buyFreq', t('freq'), [[4, t('f4')], [2, t('f2')], [1, t('f1')]], 2);
      else h += numIn('buyUnitPrice', t('unitPrice'), 100) + numIn('buyUnits', t('units'), 100) + sel('buyDraw', t('drawFreq'), [['16', t('d1')], ['1,16', t('d2')]], '16') + numIn('buyEv', t('ev'), savedEv(kind));
    }
    /* แถวแรกหลังปุ่มวันที่คือปฏิทิน (จอแคบ: กางใต้ปุ่มที่กด · จอกว้าง: คอลัมน์ซ้าย เปิดค้าง) */
    dlg.innerHTML = '<form method="dialog" novalidate><div class="dialog-head">' + (picked ? '<button type="button" class="btn ghost icon" data-back aria-label="' + esc(t('back')) + '">' + icon('chevron-left') + '</button>' : '') +
      '<h2 id="buyTitle">' + esc(t('titleOf', { x: t(kind) })) + '</h2></div><div class="dialog-body buy-grid"><div class="buy-cal" id="buyCal" hidden></div><div class="buy-fields">' + h +
      '<p class="buy-px" id="buyPx" role="status"></p><div class="buy-sum" id="buySum"></div></div></div><p class="form-msg" id="buyMsg" role="alert"></p>' +
      '<div class="dialog-foot"><button type="button" class="btn" data-close>' + esc(t('cancel')) + '</button><button type="submit" class="btn primary" id="buySave">' + esc(t('save')) + '</button></div></form>';
    cal = null; dlg.classList.remove('picking');
    if (wide()) openCal('buyOn');
    drawDates(); itemChanged();
  }
  function wide() { return window.matchMedia('(min-width:760px)').matches; }
  function v(id) { var e = $(id); return e ? e.value : ''; }
  function read() {
    return { date: vals.date, maturity: vals.maturity, sym: v('buySymbol'), name: v('buyName'), qty: IC.num(v('buyQty')), price: IC.num(v('buyPrice')), amt: IC.num(v('buyAmt')), type: v('buyType'), unit: v('buyUnit'), cat: v('buyCat'), cls: v('buyCls'),
      face: IC.num(v('buyFace')), coupon: IC.num(v('buyCoupon')), freq: IC.num(v('buyFreq')), unitPrice: IC.num(v('buyUnitPrice')), units: IC.num(v('buyUnits')), drawFreq: v('buyDraw'), ev: IC.num(v('buyEv')) };
  }
  /* หุ้นที่ลงท้าย .BK = หุ้นไทยเสมอ (เหมือนฟอร์มเดิม) */
  function realKind() { return kind === 'stockUs' && /\.BK\s*$/i.test(v('buySymbol')) ? 'stockTh' : kind; }

  /* ── ปฏิทิน ── */
  function openCal(id) {
    var from = sell && Calc.sellFrom(sell.sym, IC.lsJson(sell.key), sell.kind, Date.now());
    var bounds = id === 'buyOn' ? { min: from > '1990-01-01' ? from : '1990-01-01', max: today() } : { min: nextDay(vals.date), max: (+today().slice(0, 4) + 50) + '-12-31' };
    var at = (id === 'buyOn' ? vals.date : vals.maturity) || bounds.min;
    cal = { id: id, y: +at.slice(0, 4), m: +at.slice(5, 7), min: bounds.min, max: bounds.max };
    var box = $('buyCal');
    if (!wide()) $(id).after(box); else dlg.querySelector('.buy-grid').prepend(box);
    box.hidden = false; dlg.classList.toggle('picking', !wide()); drawCal();
  }
  function closeCal() { cal = null; dlg.classList.remove('picking'); $('buyCal').hidden = true; drawDates(); }
  function nextDay(s) { return new Date(Date.parse(s) + 86400000).toISOString().slice(0, 10); }
  function iso(y, m, d) { return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; }
  function drawCal(focus) {
    var now = today(), sel0 = cal.id === 'buyOn' ? vals.date : vals.maturity, y = cal.y, m = cal.m, n = new Date(Date.UTC(y, m, 0)).getUTCDate(), pad = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    var html = '', i, months = [], years = [];
    for (i = 1; i <= 12; i++) months.push([i, IC.date(new Date(2026, i - 1, 1), { month: 'short' })]);
    for (i = +cal.max.slice(0, 4); i >= +cal.min.slice(0, 4); i--) years.push([i, IC.date(new Date(i, 5, 1), { year: 'numeric' })]);
    if (cal.id !== 'buyOn') years.reverse();
    function pick(id, lab, opts, val) { return '<select class="select" id="' + id + '" aria-label="' + esc(t(lab)) + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
    for (i = 0; i < pad; i++) html += '<span></span>';
    var tabbed = sel0 && sel0.slice(0, 7) === iso(y, m, 1).slice(0, 7) ? sel0 : null;
    for (i = 1; i <= n; i++) {
      var d = iso(y, m, i), off = d < cal.min || d > cal.max || (cal.id === 'buyOn' && isStock(boxKind()) && weekend(d));
      if (!tabbed && !off) tabbed = d;
      html += '<button type="button" data-d="' + d + '"' + (off ? ' disabled' : '') + ' tabindex="' + (d === tabbed ? 0 : -1) + '" aria-pressed="' + (d === sel0) + '"' + (d === now ? ' aria-current="date"' : '') +
        '>' + i + '</button>';
    }
    var lo = iso(y, m, 1) <= cal.min, hi = iso(y, m, n) >= cal.max;
    $('buyCal').innerHTML = '<div class="buy-mon"><button type="button" class="btn ghost icon" data-mon="-1" aria-label="' + esc(t('prevM')) + '"' + (lo ? ' disabled' : '') + '>' + icon('chevron-left') + '</button>' +
      pick('buyMon', 'month', months, m) + pick('buyYear', 'year', years, y) + '<button type="button" class="btn ghost icon" data-mon="1" aria-label="' + esc(t('nextM')) + '"' + (hi ? ' disabled' : '') + '>' + icon('chevron-right') + '</button></div>' +
      '<div class="buy-days" aria-hidden="true">' + [1, 2, 3, 4, 5, 6, 7].map(function (k) { return '<span>' + esc(IC.date(new Date(2026, 5, k), { weekday: IC.getLang() === 'en' ? 'short' : 'narrow' })) + '</span>'; }).join('') + '</div><div class="buy-days">' + html + '</div>';
    drawMarks(); drawDates();
    if (focus) { var b = dlg.querySelector('[data-d="' + focus + '"]'); if (b && !b.disabled) b.focus(); }
  }
  /* จุดวันที่เคยซื้อตัวนี้ — แก้บนปุ่มเดิม ไม่วาดใหม่ (ช่องชื่อเปลี่ยนตอนกดวันพอดี ปุ่มที่กำลังกดต้องไม่หาย) */
  function drawMarks() {
    var marks = {};
    if (cal.id === 'buyOn') (sell ? Calc.sellHeld(sell.sym, IC.lsJson(sell.key), sell.kind).lots : Calc.buyLots(realKind(), read(), list(realKind()))).forEach(function (l) { if (isFinite(l.ts)) marks[Calc.thaiDate(+l.ts)] = 1; });
    [].forEach.call(dlg.querySelectorAll('[data-d]'), function (b) {
      var d = b.dataset.d; b.classList.toggle('mark', !!marks[d]);
      b.setAttribute('aria-label', IC.date(dt(d), { day: 'numeric', month: 'long', year: 'numeric' }) + (marks[d] ? ' ' + t('bought') : ''));
    });
  }
  function moveMon(n) { var k = cal.y * 12 + cal.m - 1 + n; cal.y = Math.floor(k / 12); cal.m = k % 12 + 1; }
  function drawDates() {
    [['buyOn', vals.date], ['buyMaturity', vals.maturity]].forEach(function (x) {
      var b = $(x[0]); if (!b) return;
      b.querySelector('b').textContent = !x[1] ? t('choose') : (x[1] === today() ? t('today') + ' ' : '') + dShort(x[1]);
      b.setAttribute('aria-expanded', String(!!cal && cal.id === x[0]));
    });
  }
  function pickDay(d) {
    var id = cal.id;
    vals[id === 'buyOn' ? 'date' : 'maturity'] = d; $('buyMsg').textContent = '';
    if (wide()) drawCal(d); else { closeCal(); $(id).focus(); }
    if (id === 'buyOn') fillPrice();
    sum();
  }

  /* ── ราคา + ยอดหลังซื้อ ── */
  function setPx(text) { $('buyPx').textContent = text; }
  function put(p, d) { $('buyPrice').value = Math.round(p * Math.pow(10, d)) / Math.pow(10, d); sum(); }
  function fillPrice() {
    if (sell) return sellFill();
    if (!$('buyPrice') || touched) return;
    var seq = ++priceSeq, k = realKind(), f = read(), d = vals.date;
    $('buyPrice').value = ''; setPx('');
    function ok() { return seq === priceSeq && dlg.open && !touched; }
    if (isStock(k) || k === 'crypto') {
      var s = Calc.buySym(f.sym), sym = k === 'crypto' ? 'BTC-USD' : k === 'stockTh' ? s + '.BK' : s;
      if (k !== 'crypto' && !s) return;
      setPx(t('pxLoad'));
      IC.series(sym, { maxAge: 600000 }).then(function (r) {
        if (!ok()) return;
        var c = Calc.closeOn(r.series.times, r.series.closes, d);
        if (!c) return setPx(t('pxNone'));
        setPx(c.day === today() ? t('pxNow') : t('pxClose', { d: dShort(c.day) })); put(c.price, k === 'crypto' ? 0 : c.price < 1 ? 4 : 2);
      }, function () { if (ok()) setPx(t('pxNone')); });
    } else if (k === 'gold') {
      if (d !== today()) return setPx(t('pxNone'));
      setPx(t('pxLoad'));
      IC.thaiGold().then(function (g) {
        if (!ok()) return;
        var p = f.type === 'jewelry' ? g.jewelryBuyPrice : g.barBuyPrice;
        if (g.stale || Calc.thaiDate(g.ts) !== d || !(p > 0)) return setPx(t('pxNone'));
        setPx(t('pxNow')); put(f.unit === 'gram' ? p / Calc.GRAM_PER_BAHT[f.type] : p, f.unit === 'gram' ? 2 : 0);
      }, function () { if (ok()) setPx(t('pxNone')); });
    } else {
      var nav = (IC.lsJson(Calc.NAV_KEY) || {})[k === 'fundTh' ? 'th:' + String(f.name).trim() : 'global:' + f.cls];
      if (nav && nav.d === d && nav.nav > 0) { setPx(t('navSaved')); put(+nav.nav, 4); }
    }
  }
  /* ตัวที่ซื้อเปลี่ยน (ชื่อ/ชนิด/หน่วย) → หาราคาใหม่ + ปุ่ม "เท่าครั้งก่อน" + จุดบนปฏิทิน */
  function itemChanged() {
    var k = realKind(), f = read(), box = $('buySame'), last = null;
    if (isStock(k)) dlg.querySelector('label[for=buyPrice]').textContent = t('price', { c: k === 'stockTh' ? '฿' : '$' });
    if (k === 'gold') dlg.querySelector('label[for=buyPrice]').textContent = t(f.unit === 'gram' ? 'priceGram' : 'priceBaht');
    if (box) {
      list(k).forEach(function (r) { if (Calc.buyLots(k, f, [r]).length && (!last || r.ts > last.ts)) last = r; });
      var n = last && +(isStock(k) ? last.shares : k === 'crypto' ? last.qty : last.amt);
      box.innerHTML = n > 0 ? '<button type="button" class="chip" data-same="' + n + '">' + esc(t('same', { n: nice(n, 8) })) + '</button>' : '';
      if (k === 'fundTh' && last && last.cat) $('buyCat').value = last.cat;
    }
    if (cal) drawMarks();
    fillPrice(); sum();
  }
  function sum() {
    if (sell) return sellSum();
    var k = realKind(), f = read(), h = [], cur = k === 'stockUs' || k === 'crypto' ? '$' : '฿';
    function m(n, d) { return cur + nice(n, d); }
    if (k === 'gsb' || k === 'baac') { if (f.unitPrice > 0 && f.units > 0) h.push([t('paid'), m(f.unitPrice * f.units, 2)]); }
    else if (k !== 'bond') {
      var one = Calc.buyLots(k, f, [Calc.buyRow(k, f, [], Date.now()).row]), had = Calc.buyLots(k, f, list(k));
      if (one.length && one[0].q > 0) {
        var q = one[0].q, c = one[0].c, blank = had.some(function (l) { return l.q > 0 && !(l.c > 0); }); // มีล็อตที่ไม่ได้บันทึกต้นทุน = ไม่บอกทุนเฉลี่ย
        if (isStock(k) || k === 'crypto') h.push([t('paid'), m(c, 2)]);
        had.forEach(function (l) { q += l.q; c += l.c; });
        h.push([t('newQty'), nice(q, k === 'crypto' ? 8 : 4) + ' ' + (isStock(k) ? t('uShare') : k === 'crypto' ? 'BTC' : k === 'gold' ? t('uBaht') : t('uUnit'))]);
        if (had.length && !blank) h.push([t('newAvg'), m(c / q, /^fund/.test(k) ? 4 : 2)]);
      }
    }
    $('buySum').innerHTML = h.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('');
  }

  var ERR = { sym: ['buySymbol', 'eSym'], name: ['buyName', 'eName'], date: ['buyOn', 'eDate'], maturity: ['buyMaturity', 'eMaturity'], coupon: ['buyCoupon', 'eCoupon'], qty: ['buyQty'], price: ['buyPrice'], amt: ['buyAmt'], face: ['buyFace'], unitPrice: ['buyUnitPrice'], units: ['buyUnits'] };
  function save(e) {
    e.preventDefault();
    if (!dlg.open) return; // กดซ้ำหลังบันทึกแล้ว
    if (cal && !wide()) closeCal(); // ช่องที่ต้องแก้ถูกพับอยู่ใต้ปฏิทิน
    if (sell) return sellSave();
    var k = realKind(), a = list(k), r = Calc.buyRow(k, read(), a, Date.now());
    if (r.err) {
      var x = ERR[r.err], el = $(x[0]), lab = el.closest('.field') && el.closest('.field').querySelector('label').textContent.replace(/\s*\(.*\)$/, '');
      $('buyMsg').textContent = x[1] ? t(x[1]) : t('eNum', { x: lab }); el.focus(); return;
    }
    a.push(r.row);
    if (!IC.lsSet(P + Calc.BUY_KEYS[k], a)) { $('buyMsg').textContent = t('eWrite'); return; }
    var nm = r.row.sym || r.row.fund || r.row.name || t(kind === 'gold' ? r.row.type : k), d = dShort(vals.date);
    dlg.close();
    window.tanotToast(t('done', { x: nm, d: d }), 'ok');
    document.dispatchEvent(new CustomEvent('invest:buy', { detail: { kind: k, row: r.row } }));
  }

  /* ── ขาย ── */
  var SELL_JOURNAL = { stockTh: 'th', stockUs: 'us', crypto: 'btc', gold: 'other', fundTh: 'other', fundGlobal: 'other' };
  function sellRead() { return { kind: sell.kind, sym: sell.sym, date: vals.date, qty: IC.num(v('sellQty')), price: IC.num(v('sellPrice')), avg: IC.num(v('sellAvg')) }; }
  function plText(pl) { return (pl >= 0 ? '+' : '\u2212') + sell.cur + nice(Math.abs(Math.round(pl * 100) / 100), 2); }
  function qText(n) { return nice(n, isStock(sell.kind) || sell.kind === 'crypto' ? 8 : 4); }
  /* ราคาตั้งต้นที่มีในเครื่อง: { price, day } หรือ null · ทองใช้ราคาที่ร้านรับซื้อคืน */
  function sellQuote(k, sym, unit) {
    if (k === 'gold') {
      var g = IC.lsJson(P + 'cache:gold:th'), p = g && +g[sym === 'jewelry' ? 'jewelrySellPrice' : 'barSellPrice'];
      return p > 0 && g.ts > 0 ? { price: unit === 'gram' ? p / Calc.GRAM_PER_BAHT[sym] : p, day: Calc.thaiDate(g.ts), dp: unit === 'gram' ? 2 : 0 } : null;
    }
    if (/^fund/.test(k)) { var n = (IC.lsJson(Calc.NAV_KEY) || {})[(k === 'fundTh' ? 'th:' : 'global:') + sym]; return n && n.nav > 0 ? { price: +n.nav, day: n.d, dp: 4 } : null; }
    var q = Calc.cachedQuote(IC.lsJson, k === 'crypto' ? 'BTC-USD' : k === 'stockTh' ? sym + '.BK' : sym);
    return q ? { price: q.price, day: q.day, dp: k === 'crypto' ? 2 : 4, close: 1 } : null;
  }
  function drawSell(o) {
    var k = o.kind || (o.mkt === 'us' ? 'stockUs' : 'stockTh'), key = P + Calc.BUY_KEYS[k], rows = IC.lsJson(key) || [], sym = isStock(k) ? Calc.buySym(o.sym) : o.sym;
    var types = k === 'gold' ? ['bar', 'jewelry'].filter(function (x) { return Calc.sellHeld(x, rows, k).qty > 0; }) : [];
    if (k === 'gold' && types.indexOf(sym) < 0) sym = types[0];
    var h = Calc.sellHeld(sym, rows, k);
    if (!h.qty || h.tax) return false;
    kind = null; cal = null; touched = false; dlg.classList.remove('picking');
    sell = { kind: k, sym: sym, key: key, jkey: P + Calc.JOURNAL_KEYS[SELL_JOURNAL[k]], cur: k === 'stockUs' || k === 'crypto' ? '$' : '฿',
      name: k === 'crypto' ? 'Bitcoin' : k === 'gold' ? t(sym) : k === 'fundGlobal' ? t('fundGlobal') + ' ' + t(sym === 'ปันผล' ? 'div' : 'acc') : sym,
      unit: isStock(k) ? t('uShare') : k === 'crypto' ? 'BTC' : k === 'gold' ? t(h.unit === 'gram' ? 'uGram' : 'uBaht') : t('uUnit'), gu: h.unit, day0: isStock(k) ? lastWorkday() : today() };
    vals = { date: o.date || sell.day0, maturity: '' };
    var pu = { c: sell.cur, u: sell.unit };
    dlg.innerHTML = '<form method="dialog" novalidate><div class="dialog-head"><h2 id="buyTitle">' + esc(t('sellTitle', { x: types.length > 1 ? t('gold') : sell.name })) + '</h2></div><div class="dialog-body buy-grid"><div class="buy-cal" id="buyCal" hidden></div><div class="buy-fields">' + dateRow('buyOn', t('sellOn')) +
      (types.length > 1 ? sel('sellType', t('type'), types.map(function (x) { return [x, t(x)]; }), sym) : '') +
      numIn('sellQty', t('sellQty', pu)) + '<div><button type="button" class="chip" data-all="' + h.qty + '">' + esc(t('sellAll', { n: qText(h.qty) })) + '</button></div>' +
      numIn('sellPrice', t('sellPrice', pu)) + (h.avg == null ? numIn('sellAvg', t('sellAvg', pu)) : '') +
      '<p class="buy-px" id="buyPx" role="status"></p><div class="buy-sum" id="buySum"></div></div></div><p class="form-msg" id="buyMsg" role="alert"></p>' +
      '<div class="dialog-foot"><button type="button" class="btn" data-close>' + esc(t('cancel')) + '</button><button type="submit" class="btn primary" id="sellSave">' + esc(t('sellSave')) + '</button></div></form>';
    return true;
  }
  function sellReady() { if (wide()) openCal('buyOn'); drawDates(); sellFill(); } // หลัง showModal: sellFill เช็ก dlg.open
  /* ราคาของวันที่เลือก: วันตั้งต้น = ราคาล่าสุดในเครื่อง (บอกวันที่ของราคา) · วันอื่น = ราคาของวันนั้น หุ้น/Bitcoin ถอยได้ไม่เกิน 7 วันเหมือน closeOn */
  function sellFill() {
    if (touched) return;
    var seq = ++priceSeq, s = sell, d = vals.date, q = sellQuote(s.kind, s.sym, s.gu), px = isStock(s.kind) || s.kind === 'crypto';
    if (q && !(q.day <= d && (d === s.day0 || q.day === d || (q.close && Date.parse(d) - Date.parse(q.day) <= 7 * 86400000)))) q = null;
    function show(none) {
      $('sellPrice').value = q ? +q.price.toFixed(q.dp) : '';
      setPx(q ? (q.day === today() ? t('pxNow') : t(q.close ? 'pxClose' : 'pxOn', { d: dShort(q.day) })) : none); sum();
    }
    if (!px || (q && q.day === d)) return show(d === s.day0 ? '' : t('pxNone'));
    show(t('pxLoad'));
    function done(r) {
      if (seq !== priceSeq || sell !== s || !dlg.open || touched) return;
      var c = r && Calc.closeOn(r.series.times, r.series.closes, d);
      if (c && (!q || c.day > q.day)) q = { price: c.price, day: c.day, dp: s.kind === 'crypto' ? 2 : 4, close: 1 };
      show(t('pxNone'));
    }
    IC.series(s.kind === 'crypto' ? 'BTC-USD' : s.kind === 'stockTh' ? s.sym + '.BK' : s.sym, { maxAge: 600000 }).then(done, function () { done(null); });
  }
  function overText(have) { return t('eOver', { n: qText(have), u: sell.unit }); }
  function sellSum() {
    var f = sellRead(), r = Calc.sellRow(f, IC.lsJson(sell.key) || [], [], Date.now()), h = [];
    if (r.err === 'over') $('buyMsg').textContent = overText(r.have);
    if (!r.err) h = [[t('got'), sell.cur + nice(f.qty * f.price, 2)], [t(r.row.pl >= 0 ? 'gain' : 'loss'), plText(r.row.pl), r.row.pl >= 0 ? 'up' : 'dn'], [t('left'), qText(r.left) + ' ' + sell.unit]];
    $('buySum').innerHTML = h.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b' + (x[2] ? ' class="' + x[2] + '"' : '') + '>' + esc(x[1]) + '</b></div>'; }).join('');
  }
  /* สมุดเทรดก่อน (คีย์ที่โตขึ้น) แล้วค่อยลดที่ถือ — ขั้นที่สองไม่ผ่าน = คืนสมุดเทรดเป็นของเดิมทุกตัวอักษร */
  function sellSave() {
    var f = sellRead(), holds = IC.lsJson(sell.key), raw = localStorage.getItem(sell.jkey), jr = IC.lsJson(sell.jkey), rawH = localStorage.getItem(sell.key);
    if (!Array.isArray(holds)) holds = []; if (!Array.isArray(jr)) jr = [];
    var r = Calc.sellRow(f, holds, jr, Date.now()), msg = $('buyMsg');
    if (r.err === 'date') { msg.textContent = t('eBefore', { d: dShort(Calc.sellFrom(f.sym, holds, f.kind, Date.now()) || today()) }); $('buyOn').focus(); return; }
    if (r.err) {
      var el = $({ price: 'sellPrice', avg: 'sellAvg' }[r.err] || 'sellQty');
      msg.textContent = r.err === 'over' ? overText(r.have) : t('eNum', { x: el ? el.closest('.field').querySelector('label').textContent.replace(/\s*\(.*\)$/, '') : '' });
      if (el) el.focus(); return;
    }
    var u = { name: sell.name, key: sell.key, jkey: sell.jkey, h: rawH, j: raw, h2: JSON.stringify(r.holds), j2: JSON.stringify(jr.concat([r.row])) };
    if (!IC.lsSet(sell.jkey, u.j2)) { msg.textContent = t('eWrite'); return; }
    if (!IC.lsSet(sell.key, u.h2)) {
      var back = true;
      try { if (raw === null) localStorage.removeItem(sell.jkey); else localStorage.setItem(sell.jkey, raw); } catch (e) { back = false; }
      msg.textContent = t(back ? 'eWrite' : 'eHalf'); return;
    }
    dlg.close();
    window.tanotToast(t('sold', { x: sell.name, n: qText(f.qty), u: sell.unit, r: t(r.row.pl >= 0 ? 'gain' : 'loss') + ' ' + plText(r.row.pl) }), undoBtn(u, 'ok'));
    document.dispatchEvent(new CustomEvent('invest:buy', { detail: { sell: r.row } }));
  }
  /* ── ยกเลิกการขาย ── u = ข้อความของสองคีย์ก่อนขาย (h, j · null = ยังไม่มีคีย์) และที่กล่องขายเขียน (h2, j2)
     ของตอนนี้ไม่ตรงกับ h2/j2 = มีการซื้อขาย/แท็บอื่น/ซิงก์หลังจากนั้น ไม่เขียนทับ · คืนที่ถือก่อน แล้วค่อยเอาแถวขายออก ขั้นที่สองไม่ผ่าน = ถอยขั้นแรก
     ขายหมดแล้วซิงก์ไปแล้ว: แถวเดิมกลับมาด้วย ts เดิม tanot-data.js ส่งเป็นรายการใหม่ทับเครื่องหมายลบ (sync.spec.js) */
  function undoBtn(u, kind) { return { kind: kind, action: { label: t('undo'), run: function () { undoSell(u); } } }; }
  function undoSell(u) {
    if (localStorage.getItem(u.key) !== u.h2 || localStorage.getItem(u.jkey) !== u.j2) return window.tanotToast(t('eUndo'), 'err');
    if (!IC.lsSet(u.key, u.h)) return window.tanotToast(t('eUndoFull'), undoBtn(u, 'err'));
    var ok = true;
    try { if (u.j === null) localStorage.removeItem(u.jkey); else localStorage.setItem(u.jkey, u.j); } catch (e) { ok = false; }
    if (!ok && IC.lsSet(u.key, u.h2)) return window.tanotToast(t('eUndoFull'), undoBtn(u, 'err'));
    window.tanotToast(t(ok ? 'undone' : 'eUndoHalf', { x: u.name }), ok ? 'ok' : 'err');
    document.dispatchEvent(new CustomEvent('invest:buy', { detail: { undo: true } }));
  }

  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'dialog dialog-form buy-dlg'; dlg.id = 'buyDlg'; dlg.setAttribute('aria-labelledby', 'buyTitle');
    document.body.appendChild(dlg);
    dlg.addEventListener('submit', save);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.dataset;
      if ('close' in a) return dlg.close();
      if ('back' in a) { drawPick(); return dlg.querySelector('button').focus(); }
      if (a.held) return start(dlg._held[+a.held]);
      if (a.kind) return start({ kind: a.kind });
      if (b.classList.contains('buy-date')) { if (cal && cal.id === b.id) { if (!wide()) closeCal(); } else openCal(b.id); return; }
      if (a.mon) { moveMon(+a.mon); drawCal(); return dlg.querySelector('[data-mon="' + a.mon + '"]').focus(); }
      if (a.d) return pickDay(a.d);
      if (a.yrs) { vals.maturity = Calc.ymd(Calc.addMonths(dt(vals.date), 12 * a.yrs)); $('buyMsg').textContent = ''; if (cal && cal.id === 'buyMaturity') openCal('buyMaturity'); return drawDates(); }
      if (a.all) { $('sellQty').value = a.all; $('buyMsg').textContent = ''; return sum(); }
      if (a.same) { ($('buyQty') || $('buyAmt')).value = a.same; $('buyMsg').textContent = ''; return sum(); }
    });
    dlg.addEventListener('input', function (e) {
      $('buyMsg').textContent = '';
      if (e.target.id === 'buyPrice' || e.target.id === 'sellPrice') { touched = e.target.value !== ''; priceSeq++; setPx(''); }
      if (e.target.tagName === 'INPUT') sum();
    });
    dlg.addEventListener('change', function (e) {
      var id = e.target.id;
      if (id === 'buyMon' || id === 'buyYear') { cal[id === 'buyMon' ? 'm' : 'y'] = +e.target.value; drawCal(); return $(id).focus(); }
      if (id === 'sellType') { drawSell({ kind: 'gold', sym: e.target.value, date: vals.date }); sellReady(); return $('sellType').focus(); }
      if (id === 'buySymbol' || id === 'buyName' || id === 'buyType' || id === 'buyUnit' || id === 'buyCls') { if (id === 'buyUnit' || id === 'buyType') touched = false; itemChanged(); }
    });
    dlg.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], from = e.target.dataset && e.target.dataset.d; if (!step || !from) return;
      e.preventDefault();
      var d = from;
      do { d = new Date(Date.parse(d) + step * 86400000).toISOString().slice(0, 10); } while (cal.id === 'buyOn' && isStock(boxKind()) && weekend(d));
      if (d < cal.min || d > cal.max) return;
      cal.y = +d.slice(0, 4); cal.m = +d.slice(5, 7); drawCal(d);
    });
  }
  function start(o) {
    drawForm(o);
    var first = $(o.sym || o.type || o.cls || kind === 'crypto' ? ($('buyQty') ? 'buyQty' : 'buyAmt') : isStock(kind) ? 'buySymbol' : kind === 'gold' ? 'buyAmt' : o.name ? 'buyAmt' : 'buyName') || $('buyAmt');
    if (first && wide()) first.focus(); else $('buyOn').focus(); // จอสัมผัส: ไม่เด้งแป้นพิมพ์บังฟอร์ม
  }
  window.InvestBuy = {
    open: function (o) {
      o = o || {}; if (!dlg) build(); sell = null;
      picked = !o.kind; kinds = o.kinds || KINDS;
      if (o.kind) dlg.showModal(), start(o); else { drawPick(); dlg.showModal(); }
    },
    sell: function (o) {
      if (!dlg) build();
      if (drawSell(o)) { dlg.showModal(); sellReady(); (wide() ? $('sellQty') : dlg.querySelector('[data-all]')).focus(); }
    }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-buy]'); if (b) window.InvestBuy.open(b.dataset.buy === '*' ? null : { kind: b.dataset.buy });
  });
})();
