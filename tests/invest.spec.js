// @ts-check
// ยุบรวมหน้าลงทุน (docs/invest-consolidation-design.md) — ROADMAP Phase 6
// ส่วนที่ 1 (node ล้วน, หัวข้อ 8.1 ข้อ 1–4): invest-calc.js เทียบกับ tests/fixtures/invest-original.js (สำเนาฟังก์ชันเดิม ห้ามแก้)
// และ known-answer ของมูลค่าสินทรัพย์/วันที่ไทย/snapshot/สมุดเทรด
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const { prepare } = require('./helpers');

const C = require(path.join(__dirname, '..', 'invest-calc.js'));
const O = require('./fixtures/invest-original.js');

/* ── ชุดราคาสังเคราะห์ (ผลคงที่): ขาขึ้น / ขาลง / แกว่ง / สั้น (ข้อมูลไม่พอสำหรับ EMA50/ADX) / แบน ── */
function lcg(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
function makeSeries(kind, n) {
  const rnd = lcg(kind.length * 7919 + n);
  const times = [], opens = [], highs = [], lows = [], closes = [], vols = [];
  let price = 100;
  for (let i = 0; i < n; i++) {
    let ret;
    if (kind === 'up') ret = 0.004 + (rnd() - 0.5) * 0.02;
    else if (kind === 'down') ret = -0.004 + (rnd() - 0.5) * 0.02;
    else if (kind === 'flat') ret = 0;
    else ret = Math.sin(i / 6) * 0.012 + (rnd() - 0.5) * 0.02;
    const open = price, close = Math.max(1, open * (1 + ret));
    times.push('2026-01-' + String((i % 28) + 1).padStart(2, '0'));
    opens.push(+open.toFixed(4)); closes.push(+close.toFixed(4));
    highs.push(+(Math.max(open, close) * (1 + rnd() * 0.01)).toFixed(4));
    lows.push(+(Math.min(open, close) * (1 - rnd() * 0.01)).toFixed(4));
    vols.push(Math.round(1e6 + rnd() * 5e6));
    price = close;
  }
  return { times, opens, highs, lows, closes, vols, series: { closes, highs, lows } };
}
const SETS = [['up', 140], ['down', 140], ['wave', 140], ['wave', 40], ['up', 20], ['flat', 80]].map(([k, n]) => ({ name: k + n, d: makeSeries(k, n) }));

/* รหัสเหตุผลของ calc → คีย์ข้อความเดิมของแต่ละหน้า (ฝั่ง + / −) */
const WHY = {
  th: { pro: { cheapRange: 'whyCheap', rsiLow: 'whySellEase', momUp: 'whyMomUp', uptrend: 'whyUptrend', bbLow: 'whyLowerBand' },
        con: { expensiveRange: 'whyExpensive', rsiHigh: 'whyHot', momDn: 'whyMomDn', downtrend: 'whyDowntrend', bbHigh: 'whyUpperBand' }, neutral: 'whyMidRange' },
  us: { pro: { cheapRange: 'whyCheapRange', rsiLow: 'whyRsiLow', momUp: 'whyMomUp', uptrend: 'whyUptrend', bbLow: 'whyBbLow' },
        con: { expensiveRange: 'whyExpensiveRange', rsiHigh: 'whyRsiHigh', momDn: 'whyMomDn', downtrend: 'whyDowntrend', bbHigh: 'whyBbHigh' }, neutral: 'whyNeutral' },
  btc: { pro: { cheapRange: 'proCheapRange', rsiLow: 'proRsiLow', momUp: 'proMomUp', uptrend: 'proUptrend', bbLow: 'proBbLow' },
         con: { expensiveRange: 'conExpRange', rsiHigh: 'conRsiHigh', momDn: 'conMomDn', downtrend: 'conDowntrend', bbHigh: 'conBbHigh' }, neutral: 'whyNeutral' },
};
WHY.gold = WHY.us; WHY.comm = WHY.us;
const VERDICT = { th: ['vGood', 'vWait', 'vBad'], us: ['vInteresting', 'vWait', 'vCareful'], btc: ['verdictGreen', 'verdictYellow', 'verdictRed'], gold: ['vInterestingGold', 'vMidGold', 'vCarefulGold'], comm: ['vInteresting', 'vMid', 'vCareful'] };
const PSAR = { th: true, us: true, btc: true, gold: false, comm: false };

function sameNum(a, b, msg) {
  if (Number.isNaN(a)) expect(Number.isNaN(b), msg).toBe(true);
  else expect(a, msg).toBe(b);
}
/** เทียบ object ที่มีตัวเลข/NaN ซ้อนกัน แบบตรงทุกหลัก (ใช้ toEqual — NaN เท่ากับ NaN) */
function eq(a, b, msg) { expect(a, msg).toEqual(b); }

test.describe('known-answer: invest-calc.js เทียบฟังก์ชันเดิม', () => {
  for (const s of SETS) {
    test('อินดิเคเตอร์ตรงทุกหลัก — ' + s.name, () => {
      const d = s.d, c = d.closes;
      for (const page of ['th', 'us', 'btc']) {
        const f = O[page];
        for (const n of [5, 14, 20, 50]) {
          sameNum(C.sma(c, n), f.sma(c, n), page + ' sma ' + n);
          eq(C.smaSeries(c, n), f.smaSeries(c, n), page + ' smaSeries ' + n);
          eq(C.emaSeries(c, n), f.emaSeries(c, n), page + ' emaSeries ' + n);
          sameNum(C.emaLast(c, n), f.emaLast(c, n), page + ' emaLast ' + n);
        }
        sameNum(C.rsi(c, 14), f.rsi(c, 14), page + ' rsi');
        eq(C.rsiSeries(c, 14), f.rsiSeries(c, 14), page + ' rsiSeries');
        eq(C.macd(c), f.macd(c), page + ' macd');
        eq(C.bollinger(c, 20, 2), f.bollinger(c, 20, 2), page + ' bollinger');
        sameNum(C.atr(d.highs, d.lows, c, 14), f.atr(d.highs, d.lows, c, 14), page + ' atr');
        eq(C.supRes(d.highs, d.lows, 20), f.supRes(d.highs, d.lows, 20), page + ' supRes');
        sameNum(C.adx(d.highs, d.lows, c, 14), f.adx(d.highs, d.lows, c, 14), page + ' adx');
        eq(C.psar(d.highs, d.lows), f.psar(d.highs, d.lows), page + ' psar');
        eq(C.toSeries(d.times, d.opens, d.highs, d.lows, c, d.vols), f.toSeries(d.times, d.opens, d.highs, d.lows, c, d.vols), page + ' toSeries');
      }
      // ทอง/สินค้าโภคภัณฑ์เดิมไม่มี PSAR และ toSeries แบบเบา — เทียบเฉพาะที่มี
      for (const page of ['gold', 'comm']) {
        const f = O[page];
        sameNum(C.rsi(c, 14), f.rsi(c, 14), page + ' rsi');
        eq(C.macd(c), f.macd(c), page + ' macd');
        sameNum(C.adx(d.highs, d.lows, c, 14), f.adx(d.highs, d.lows, c, 14), page + ' adx');
        eq(C.bollinger(c, 20, 2), f.bollinger(c, 20, 2), page + ' bollinger');
      }
      const ts = C.toSeries(d.times, d.opens, d.highs, d.lows, c, d.vols), gs = O.gold.toSeries(d.times, d.opens, d.highs, d.lows, c, d.vols);
      eq(ts.ohlc, gs.ohlc, 'gold ohlc'); eq(ts.closes, gs.closes, 'gold closes');
    });

    test('analyzeSeries + sellVerdict ตรงของเดิม (ไฟ/คะแนน/เหตุผล/ระดับราคา) — ' + s.name, () => {
      for (const page of ['th', 'us', 'btc', 'gold', 'comm']) {
        const f = O[page], d = s.d.series, W = WHY[page];
        const o = f.analyzeSeries(d), n = C.analyzeSeries(d, { psar: PSAR[page] });
        expect(n.light, page).toBe(o.light);
        expect(n.score, page).toBe(o.score);
        expect(o.verdict, page).toBe(VERDICT[page][o.light === 'green' ? 0 : o.light === 'yellow' ? 1 : 2]);
        eq(n.pros.map((c) => W.pro[c]), o.pros, page + ' pros');
        eq(n.cons.map((c) => W.con[c]), o.cons, page + ' cons');
        expect(W.pro[n.why] || W.con[n.why] || (n.why === 'neutral' ? W.neutral : undefined), page + ' why').toBe(o.why);
        eq(n.reasons.filter((r) => r.sign > 0).map((r) => r.code), n.pros, page + ' reasons+'); eq(n.reasons.filter((r) => r.sign < 0).map((r) => r.code), n.cons, page + ' reasons-');
        for (const k of ['price', 'suggestStop', 'resistance', 'uptrend', 'rsi', 'adx']) sameNum(n[k], o[k], page + ' ' + k);
        for (const k of Object.keys(o.det)) {
          if (k === 'psar') eq(n.det.psar, o.det.psar, page + ' det.psar');
          else sameNum(n.det[k], o.det[k], page + ' det.' + k);
        }
        if (PSAR[page]) eq(n.psar, o.psar, page + ' psar');
      }
      // ควรขาย? (หุ้นไทย/นอก/BTC)
      const SELL = {
        th: { head: { sarDown: 'sellSarDn', belowTrend: 'sellBelowTrend', hotRsi: 'sellHotRsi', nearResist: 'sellNearResist', hold: 'sellHold' },
              reason: { sarNoData: 'sarNoData', sarUp: 'sarUpReason', sarDown: 'sarDnReason', stopNoData: 'noData', stopReason: 'stopRiskReason', ema20NoData: 'noData', ema20: 'ema20Reason', resistNoData: 'noData', resist: 'resistReason' } },
        btc: { head: { sarDown: 'sellVerdictSar', belowTrend: 'sellVerdictTrend', hotRsi: 'sellVerdictRsi', nearResist: 'sellVerdictResist', hold: 'sellVerdictGo' },
               reason: { sarNoData: 'lvSarReasonNoData', sarUp: 'lvSarReasonUp', sarDown: 'lvSarReasonDown', stopNoData: 'lvStopReasonNoData', stopReason: 'lvStopReason', ema20NoData: 'lvEma20ReasonNoData', ema20: 'lvEma20Reason', resistNoData: 'lvResistReasonNoData', resist: 'lvResistReason' } },
      };
      SELL.us = SELL.th;
      for (const page of ['th', 'us', 'btc']) {
        const f = O[page], M = SELL[page];
        const oa = f.analyzeSeries(s.d.series), na = C.analyzeSeries(s.d.series);
        // วนหลายสถานการณ์ของราคาปัจจุบัน เพื่อให้ทุกกิ่งของ sellVerdict ถูกเดิน
        const variants = [{}, { rsi: 75 }, { uptrend: false }, { price: (oa.resistance || 1) * 0.99 }, { price: (oa.resistance || 1) * 0.5 },
          { det: { psar: { sar: 90, up: false } } }, { det: { psar: { sar: 90, up: true } } }, { det: { psar: null } }, { suggestStop: NaN }, { resistance: NaN }];
        for (const v of variants) {
          const a1 = Object.assign({}, oa, v, { det: Object.assign({}, oa.det, v.det || {}) });
          const a2 = Object.assign({}, na, v, { det: Object.assign({}, na.det, v.det || {}) });
          if (v.det && 'psar' in v.det) { a1.det.psar = v.det.psar; a2.det.psar = v.det.psar; }
          const o = f.sellVerdict(a1), n = C.sellVerdict(a2);
          expect(n.cls, page).toBe(o.cls);
          expect(M.head[n.code], page + ' headline').toBe(o.headline);
          expect(n.levels.length).toBe(o.levels.length);
          n.levels.forEach((lv, i) => {
            expect(lv.key).toBe(o.levels[i].key); expect(lv.type).toBe(o.levels[i].type);
            sameNum(lv.price, o.levels[i].price, page + ' level ' + lv.key);
            const orig = o.levels[i].reason;
            let want = M.reason[lv.reasonCode];
            if (lv.reasonCode === 'stopReason' && page === 'btc' && isFinite(lv.atr)) want += 'lvStopAtrSuffix';
            expect(want, page + ' ' + lv.key + ' reason').toBe(orig);
          });
        }
      }
    });
  }

  test('analyzeSimple ตรงของเดิม', () => {
    for (const page of ['th', 'us', 'btc', 'gold']) {
      for (const [p, hi, lo] of [[10, 20, 5], [19, 20, 5], [12, 20, 5], [7, 7, 7]]) {
        const o = O[page].analyzeSimple(p, hi, lo), n = C.analyzeSimple(p, hi, lo);
        expect(n.light).toBe(o.light);
        for (const k of ['price', 'suggestStop', 'resistance']) sameNum(n[k], o[k], k);
        sameNum(n.det.posRange, o.det.posRange, 'posRange'); expect(n.pct).toBe(Math.round(o.det.posRange * 100));
        expect(n.simple).toBe(true);
      }
    }
  });

  test('riskCalc 4+1 แบบ ตรงของเดิมทุกหลัก', () => {
    const NOTE = { th: { minLot: 'minLotNote', capitalLimit: 'capitalLimitNote' }, us: { minShare: 'minShareNote', capitalLimit: 'capitalLimitNote' }, btc: { capitalLimit: 'riskCapLimitedNote' }, gold: { capitalLimit: 'rcCapLimitedNote' }, comm: { capitalLimit: 'rcCapLimitedNote' } };
    const ERR = { th: 'stopMustBeLower', us: 'stopMustBeLower', btc: 'riskErrStop', gold: 'rcErrStop', comm: 'rcErrStop' };
    const cases = [
      { capital: 300000, riskPct: 2, entry: 35.5, stop: 33, comm: 0.157, commMin: 50, resistance: 40 },
      { capital: 100000, riskPct: 1, entry: 250, stop: 240, comm: 0.1, commMin: 100, resistance: 270 },
      { capital: 5000, riskPct: 2, entry: 120, stop: 100, comm: 0.2, commMin: NaN, resistance: NaN },
      { capital: 1000, riskPct: 5, entry: 500, stop: 490, comm: 0.1, resistance: 510 },
      { capital: 300000, riskPct: 2, entry: 100, stop: 100, comm: 0.157, resistance: 110 },
      { capital: 300000, riskPct: 2, entry: 100, stop: 110, comm: 0.157, resistance: 110 },
      { capital: 250000, riskPct: 1, entry: 45000, stop: 43000, comm: 0.1, resistance: 50000, usdPrice: 2400, usdResistance: 2600 },
      { capital: 20000, riskPct: 2, entry: 42000, stop: 41000, comm: 0.1, resistance: 44000, usdPrice: 2400, usdResistance: 2300 },
    ];
    for (const page of ['th', 'us', 'btc', 'gold', 'comm']) {
      const fn = page === 'comm' ? 'markets' : page;
      for (const c of cases) {
        const o = O[page].riskCalc(c), n = C.riskCalc[fn](c);
        if (o.error) { expect(n.error, page).toBe('stopMustBeLower'); expect(o.error).toBe(ERR[page]); continue; }
        const nn = Object.assign({}, n), oo = Object.assign({}, o);
        expect(nn.note === '' ? '' : NOTE[page][nn.note], page + ' note').toBe(oo.note);
        delete nn.note; delete oo.note;
        eq(nn, oo, page + ' ' + JSON.stringify(c));
      }
    }
  });

  test('checklist.* ตรงของเดิม (ok + ข้อความ) ทุกหน้า', () => {
    const TXT = {
      th: { trendUp: 'trendUpAdx', trendDn: 'trendNotUpAdx', adxStrong: 'adxStrongTxt', adxWeak: 'adxWeakTxt', noChase: 'notChasing', chasing: 'chasing', trendNeedData: 'needChartFirst', rsiOk: 'rsiOk', rsiHot: 'rsiHot', rsiNeedData: 'rsiNeedChart', stopSet: 'stopSetOk', stopUnset: 'stopNotSet', riskOk: 'riskOk', riskHigh: 'riskHigh', rrOk: 'rrOk', rrLow: 'rrLow', rrNeedData: 'rrNeedInfo' },
      us: { trendUp: 'chkTrendUp', trendDn: 'chkTrendDn', adxStrong: 'chkAdxStrong', adxWeak: 'chkAdxWeak', noChase: 'chkNoChase', chasing: 'chkChasing', trendNeedData: 'chkTrendUnknown', rsiOk: 'chkRsiOk', rsiHot: 'chkRsiHot', rsiNeedData: 'chkRsiUnknown', stopSet: 'chkStopSet', stopUnset: 'chkStopUnset', riskOk: 'chkRiskOk', riskHigh: 'chkRiskHigh', rrOk: 'chkRrOk', rrLow: 'chkRrLow', rrNeedData: 'chkRrUnknown' },
      btc: { trendUp: 'chkTrendUp', trendDn: 'chkTrendDn', adxStrong: 'chkAdxSuffix', adxWeak: 'chkAdxSuffix', noChase: 'chkNoChase', chasing: 'chkChasing', trendNeedData: 'chkTrendNeedData', rsiOk: 'chkRsiOk', rsiHot: 'chkRsiHot', rsiNeedData: 'chkRsiNeedData', stopSet: 'chkStopSet', stopUnset: 'chkStopUnset', riskOk: 'chkRiskOk', riskHigh: 'chkRiskHigh', rrOk: 'chkRrOk', rrLow: 'chkRrLow', rrNeedData: 'chkRrNeedData', leverageYes: 'chkLeverageYes', leverageNo: 'chkLeverageNo', leverageUnknown: 'chkLeverageUnknown' },
    };
    TXT.gold = Object.assign({}, TXT.btc, { spotYes: 'chkSpotYes', spotNo: 'chkSpotNo', spotUnknown: 'chkSpotUnknown' });
    TXT.comm = TXT.btc;
    const IDS = { th: ['entry', 'stop', 'riskPct'], us: ['entry', 'stop', 'riskPct'], btc: ['entry', 'stop', 'riskPct'], gold: ['rcEntry', 'rcStop', 'rcRiskPct'], comm: ['rcEntry', 'rcStop', 'rcRiskPct'] };
    const inputs = [[100, 95, 1], [100, 95, 2], [100, 95, 3], [100, 105, 1], [NaN, NaN, NaN], [150, 90, 2], [100, 95, 0.5]];
    for (const page of ['th', 'us', 'btc', 'gold', 'comm']) {
      const f = O.fresh[page](), fn = page === 'comm' ? 'markets' : page, W = TXT[page], ids = IDS[page];
      for (const s of SETS) {
        const oa = f.analyzeSeries(s.d.series), na = C.analyzeSeries(s.d.series, { psar: PSAR[page] });
        for (const [entry, stop, riskPct] of inputs) for (const answer of ['yes', 'no', null]) for (const useA of [true, false]) {
          const inp = {}; inp[ids[0]] = isFinite(entry) ? entry : ''; inp[ids[1]] = isFinite(stop) ? stop : ''; inp[ids[2]] = isFinite(riskPct) ? riskPct : '';
          f.__set(useA ? oa : null, inp, answer);
          const o = f.checklistChecks();
          const n = C.checklist[fn]({ a: useA ? na : null, entry, stop, riskPct, answer });
          expect(n.length, page).toBe(o.length);
          n.forEach((it, i) => {
            expect(it.ok, page + ' #' + i).toBe(o[i].ok);
            let txt = W[it.code];
            expect(txt, page + ' มีคีย์ข้อความสำหรับ ' + it.code).toBeTruthy();
            if (it.code === 'trendUp' || it.code === 'trendDn') {
              if (isFinite(it.vars.adx)) txt += it.vars.adxStrong ? W.adxStrong : W.adxWeak;
            }
            expect(txt, page + ' #' + i + ' ' + it.code).toBe(o[i].txt);
          });
        }
      }
    }
    expect(C.checklistVerdict([{ ok: true }, { ok: null }])).toEqual({ fails: 0, unknowns: 1, verdict: 'unknown' });
    expect(C.checklistVerdict([{ ok: false }, { ok: null }]).verdict).toBe('fail');
    expect(C.checklistVerdict([{ ok: true }]).verdict).toBe('go');
  });

  test('DCA ทอง/BTC/กองทุน + เติมไม้ตอนย่อ ตรงของเดิม', () => {
    const o1 = O.btc.simulateBtcDCA(5000, 60000, 12, 36), n1 = C.simulateDCA(5000, 60000, 12, 36);
    const o2 = O.gold.simulateGoldDCA(3000, 42000, 8, 24), n2 = C.simulateDCA(3000, 42000, 8, 24);
    eq({ qty: n1.qty, price: n1.price, value: n1.value, contrib: n1.contrib, series: n1.series.map((r) => ({ month: r.month, price: r.price, qty: r.qty, value: r.value, contrib: r.contrib })) }, o1, 'btc dca');
    eq({ weight: n2.weight, price: n2.price, value: n2.value, contrib: n2.contrib, series: n2.series.map((r) => ({ month: r.month, price: r.price, weight: r.weight, value: r.value, contrib: r.contrib })) }, o2, 'gold dca');
    for (const f of [O.thfund, O.gfund]) {
      for (const p of [{ years: 10, cagr: 8, fee: 1.5, dy: 3, accM: 5000, divM: 5000 }, { years: 0.5, cagr: 0, fee: 0, dy: 0, accM: 1000, divM: 0 }, { years: 20, cagr: 10, fee: 0.5, dy: 4, accM: 0, divM: 8000 }]) {
        eq(C.fundPlan(p), f.plan(p), 'fundPlan');
      }
      eq(C.simulateFund(1000, 6, 12, 2), f.simulate(1000, 6, 12, 2), 'simulateFund');
    }
    expect(C.drawdown(85, 100)).toMatchObject({ mult: 1.25, zone: 'tier' });
    expect(C.drawdown(65, 100).mult).toBe(2); expect(C.drawdown(75, 100).mult).toBe(1.5);
    expect(C.drawdown(99.5, 100).zone).toBe('nearAth');
    expect(C.drawdown(95, 100).zone).toBe('normal');
    expect(C.drawdown(NaN, 100)).toBeNull();
  });

  test('กองทุนไทย: วันพร้อมขาย (HOLD_RULES) ตรงของเดิม', () => {
    const y = (yr) => new Date(yr, 5, 1).getTime();
    for (const cat of ['ssf', 'esg', 'rmf']) {
      for (const first of [2022, 2024, 2026, 2027, 2033]) for (const by of [null, 1990]) {
        const purchases = [{ ts: y(first + 1) }, { ts: y(first) }];
        const o = O.thfund.eligibilityFor(cat, purchases.map((p) => ({ ts: p.ts })), by), n = C.eligibilityFor(cat, purchases, by);
        expect(n.readyYear).toBe(o.readyYear);
        expect(!!n.needsBirthYear).toBe(!!o.needsBirthYear);
      }
    }
    expect(C.eligibilityFor('ssf', [], null)).toBeNull();
    expect(C.eligibilityFor('general', [{ ts: 1 }], null)).toBeNull();
    for (const yr of [2023, 2024, 2026, 2027, 2032, 2040]) expect(C.esgHoldRule(yr).holdYears).toBe(O.thfund.esgRuleForYear(yr).holdYears);
    // ตารางปีถือครองต้องไม่มีเพดาน/ขั้นภาษี (อ่านจาก tax-rules เท่านั้น)
    expect(JSON.stringify(C.HOLD_RULES)).not.toMatch(/cap|bracket/i);
  });

  test('พันธบัตร: PV/YTM/ตารางดอกเบี้ย/เทียบเงินฝาก ตรงของเดิม', () => {
    const B = O.bond;
    expect(C.bondPV(1500, 100000, 10, 0.015)).toBe(B.bondPV(1500, 100000, 10, 0.015));
    for (const [price, face, cpn, freq, yrs] of [[98000, 100000, 3, 2, 5], [100000, 100000, 2.5, 1, 3], [105000, 100000, 4, 4, 2], [NaN, 100000, 3, 2, 5], [100000, 100000, 3, 2, 0]]) {
      sameNum(C.solveYTM(price, face, cpn, freq, yrs), B.solveYTM(price, face, cpn, freq, yrs), 'ytm');
    }
    for (const [pd, md, freq] of [['2025-01-31', '2030-01-31', 2], ['2025-03-15', '2028-03-15', 1], ['2025-01-01', '2026-01-01', 4], ['2025-06-30', '2025-06-30', 2], ['2025-01-10', '2025-12-20', 2]]) {
      const a = C.couponSchedule(C.parseYMD(pd), C.parseYMD(md), freq, 100000, 3), b = B.couponSchedule(B.parseYMD(pd), B.parseYMD(md), freq, 100000, 3);
      eq(a.map((r) => ({ d: r.date.getTime(), c: r.coupon, p: r.principal, t: r.total })), b.map((r) => ({ d: r.date.getTime(), c: r.coupon, p: r.principal, t: r.total })), 'couponSchedule');
    }
    eq(C.compareDeposit(100000, 5, 3000, 1.5), B.compareDeposit(100000, 5, 3000, 1.5), 'compareDeposit');
    expect(C.addMonths(C.parseYMD('2025-01-31'), 1).getTime()).toBe(B.addMonths(B.parseYMD('2025-01-31'), 1).getTime());
    expect(C.parseYMD('')).toBeNull();
  });

  test('สลากออมสิน/ธ.ก.ส./สลากกินแบ่ง ตรงของเดิม', () => {
    const tiers = [{ label: 'รางวัลที่ 1', amount: 1000000, winners: 5, totalUnits: 1000000 }, { label: 'รางวัลที่ 2', amount: 10000, winners: 300, totalUnits: 1000000 }, { label: 'x', amount: 0, winners: 0, totalUnits: 0 }];
    for (const L of [O.gsb, O.baac]) {
      expect(C.evPerUnitPerDraw(tiers)).toBe(L.evPerUnitPerDraw(tiers));
      sameNum(C.probAtLeastOnePerDraw(tiers, 200), L.probAtLeastOnePerDraw(tiers, 200), 'prob');
      expect(C.expectedTotalPrize(tiers, 200, 36)).toBe(L.expectedTotalPrize(tiers, 200, 36));
      expect(C.guaranteedRedemption(20000, 1.5, 3)).toBe(L.guaranteedRedemption(20000, 1.5, 3));
      for (const ex of [true, false]) eq(C.totalExpectedReturn(20000, 1.5, 3, tiers, 200, 36, ex), L.totalExpectedReturn(20000, 1.5, 3, tiers, 200, 36, ex), 'totalExpectedReturn');
      sameNum(C.annualizedExpectedReturnPct(1500, 20000, 3), L.annualizedExpectedReturnPct(1500, 20000, 3), 'ann');
      sameNum(C.annualizedExpectedReturnPct(1500, 0, 3), L.annualizedExpectedReturnPct(1500, 0, 3), 'ann0');
      const ex = C.totalExpectedReturn(20000, 1.5, 3, tiers, 200, 36, false);
      eq(C.compareLotteryVsDeposit(20000, 3, ex, 1.5), L.compareLotteryVsDeposit(20000, 3, ex, 1.5), 'vsDeposit');
      expect(C.parseDrawDays('1,16')).toEqual(L.parseDrawDays('1,16')); expect(C.parseDrawDays('')).toEqual(L.parseDrawDays(''));
      for (const [pd, md, days] of [['2025-01-01', '2028-01-01', [16]], ['2025-01-15', '2026-02-28', [1, 16]], ['2025-01-31', '2025-06-30', [31]]]) {
        const a = C.drawSchedule(C.parseYMD(pd), C.parseYMD(md), days), b = L.drawSchedule(L.parseYMD(pd), L.parseYMD(md), days);
        eq(a.map((r) => r.date.getTime()), b.map((r) => r.date.getTime()), 'drawSchedule');
      }
      expect(C.ymd(new Date(2026, 9, 3))).toBe(L.ymd(new Date(2026, 9, 3)));
    }
    // สลากกินแบ่ง
    const txt = 'https://example\nFIRST 123456\nSECOND 111111 222222\nTHIRD 333333\nTHREE_FIRST 123 456\nTHREE_LAST 789 012\nTWO 34\nNEAR_FIRST 123455 123457\nFOURTH 444444\nFIFTH 555555\nUNKNOWN 1';
    const L = O.lottery;
    eq(C.parseDrawText(txt, '2026-10-01'), L.parseDrawText(txt, '2026-10-01'), 'parseDrawText');
    expect(C.parseDrawText('', 'x')).toBeNull();
    for (const [a, b] of [['2020-01-01', '2020-12-31'], ['2015-04-20', '2016-01-31'], ['2024-11-01', '2025-02-28']]) {
      eq(C.candidateDrawDates(new Date(a + 'T00:00:00'), new Date(b + 'T00:00:00')), L.candidateDrawDates(new Date(a + 'T00:00:00'), new Date(b + 'T00:00:00')), 'candidateDrawDates');
    }
    const draw = C.parseDrawText(txt, '2026-10-01');
    const cache = { '2026-10-01': draw, '2026-09-16': Object.assign({}, draw, { date: '2026-09-16', twoDigit: '12' }) };
    eq(C.drawsInWindow(cache, new Date(2026, 8, 1), new Date(2026, 9, 30)), L.drawsInWindow(cache, new Date(2026, 8, 1), new Date(2026, 9, 30)), 'drawsInWindow');
    const draws = C.drawsInWindow(cache, new Date(2026, 8, 1), new Date(2026, 9, 30));
    for (const f of ['twoDigit', 'threeFirst', 'threeLast']) eq(C.frequencyTable(draws, f), L.frequencyTable(draws, f), 'freq ' + f);
    for (const tr of ['first', 'second']) eq(C.digitPositionFrequency(draws, tr), L.digitPositionFrequency(draws, tr), 'digit ' + tr);
    const CODE = { first: 'hitFirst', second: 'hitSecond', third: 'hitThird', nearFirst: 'hitNearFirst', fourth: 'hitFourth', fifth: 'hitFifth', threeFront: 'hitThreeFront', threeBack: 'hitThreeBack', twoDigit: 'hitTwoDigit' };
    for (const tk of ['123456', '111111', '999034', '123789', '000012', '12345', 'abc']) {
      const o = L.checkTicket(tk, draw), n = C.checkTicket(tk, draw);
      if (!o) { expect(n).toBeNull(); continue; }
      expect(n.hits.map((h) => CODE[h])).toEqual(o.hits); expect(n.ticket).toBe(o.ticket); expect(n.drawDate).toBe(o.drawDate);
    }
  });

  test('parseYahoo/parseQuoteLite/parseGoldTH/parseFxRate/parseFng/parsePaste ตรงของเดิม', () => {
    const t0 = 1767225600; // 2026-01-01
    const j = { chart: { result: [{ timestamp: Array.from({ length: 30 }, (_, i) => t0 + i * 86400), meta: { regularMarketPrice: 36.5, previousClose: 36.1 },
      indicators: { quote: [{ open: Array.from({ length: 30 }, (_, i) => 30 + i * 0.1), high: Array.from({ length: 30 }, (_, i) => 31 + i * 0.1), low: Array.from({ length: 30 }, (_, i) => 29 + i * 0.1), close: Array.from({ length: 30 }, (_, i) => (i === 7 ? null : 30.5 + i * 0.1)), volume: Array.from({ length: 30 }, (_, i) => i * 1000) }] } }] } };
    for (const page of ['th', 'us', 'btc']) eq(C.parseYahoo(j), O[page].parseYahoo(j), page + ' parseYahoo');
    expect(() => C.parseYahoo({})).toThrow(); expect(() => C.parseYahoo({ chart: { result: [{ timestamp: [1, 2], indicators: { quote: [{ close: [1, 2] }] } }] } })).toThrow();
    const q = C.parseQuoteLite(j), oq = O.gold.parseQuoteLite(JSON.stringify(j));
    expect(q.price).toBe(oq.price); expect(q.prevClose).toBe(oq.prevClose); expect(q.prev).toBe(36.1); expect(q.spark.length).toBe(29);
    expect(() => C.parseQuoteLite({})).toThrow();
    expect(C.parseFxRate(j)).toBe(O.btc.parseFxRate(JSON.stringify(j))); expect(C.parseFxRate({ chart: { result: [{ meta: {}, indicators: { quote: [{ close: [null, 35.2, null] }] } }] } })).toBe(35.2);
    expect(() => C.parseFxRate({ chart: { result: [{ meta: { regularMarketPrice: 0 } }] } })).toThrow();
    const g = { response: { update_date: '3 ต.ค. 2569', update_time: '09:00', price: { gold_bar: { buy: '42,000.00', sell: '42,100.00' }, gold: { buy: '41,000.00', sell: '41,500.00' } } } };
    eq(C.parseGoldTH(g), O.gold.parseGoldTH(JSON.stringify(g)), 'parseGoldTH');
    expect(() => C.parseGoldTH({ response: {} })).toThrow();
    const f = { data: [{ value: '55', value_classification: 'Greed', timestamp: '1767225600' }] };
    eq(C.parseFng(f), O.btc.parseFng(JSON.stringify(f)), 'parseFng');
    expect(() => C.parseFng({ data: [] })).toThrow();
    const NOW = new Date('2026-10-03T03:00:00Z').getTime();
    const pp = C.parsePaste('10 11 12 13 14 15 16', NOW), po = O.th.parsePaste('10 11 12 13 14 15 16');
    expect(pp.closes).toEqual(po.closes); expect(pp.highs).toEqual(po.highs); expect(pp.lows).toEqual(po.lows);
    expect(C.parsePaste('1 2', NOW)).toBeNull();
  });
});

/* ── ตัวอย่างหัวข้อ 6.4 (now = 2026-10-03T03:00:00Z = 10:00 เวลาไทย) ── */
const NOW = new Date('2026-10-03T03:00:00Z').getTime();
function sample() {
  const data = {
    thstock: [{ sym: 'PTT', shares: 200, cost: 32, ts: 1 }, { sym: 'PTT', shares: 100, cost: 36, ts: 2 }, { sym: 'AOT', shares: 500, cost: 60, ts: 3, cur: 58 }],
    globalstock: [{ sym: 'AAPL', shares: 3, cost: 150, ts: 4 }],
    btc: [{ qty: 0.01, cost: 60000, ts: 5 }],
    gold: [{ type: 'bar', unit: 'baht', amt: 40000, price: 40000, weight: 1, ts: 6 }, { type: 'jewelry', unit: 'gram', amt: 21000, price: 2770.45, weight: 7.58, ts: 7 }],
    thaifund: [{ fund: 'K-RMF', cat: 'rmf', amt: 10000, nav: 10, units: 1000, ts: 8 }],
    spfund: [{ cls: 'สะสมมูลค่า', amt: 5000, nav: 20, units: 250, ts: 9 }],
    govbond: [{ name: 'LB30', purchDate: '2025-01-01', maturity: '2030-01-01', face: 100000, coupon: 3, freq: 2, ts: 10 }, { name: 'LB26', purchDate: '2024-01-01', maturity: '2026-01-01', face: 50000, coupon: 2.5, freq: 2, ts: 11 }],
    gsblottery: [{ name: 'ออมสิน 3 ปี', purchDate: '2025-01-01', maturity: '2028-01-01', unitPrice: 100, units: 200, drawFreq: '16', evPerDraw: 0, results: {}, ts: 12 }],
    baaclottery: [],
  };
  const store = {
    'tanot:invest:cache:PTT': { ts: NOW, c: [30, 31, 32, 34.5] },
    'tanot:invest:cache:q:AAPL': { ts: NOW, price: 200 },
    'tanot:invest:cache:q:BTC-USD': { ts: NOW, price: 100000 },
    'tanot:invest:fxcache': { ts: NOW, rate: 36.5 },
    'tanot:invest:cache:gold:th': { barSellPrice: 42000, jewelrySellPrice: 41000, ts: NOW },
    'tanot:invest:nav': { 'th:K-RMF': { nav: 11, d: '2026-10-02' } },
  };
  return { data, store };
}
const readOf = (store) => (k) => (k in store ? store[k] : null);
const near2 = (a, b) => expect(Math.abs(a - b)).toBeLessThan(0.005);

test.describe('known-answer: มูลค่าสินทรัพย์ลงทุน (หัวข้อ 6.4)', () => {
  test('ตัวอย่างครบทุก class + เงินสมมติไม่ถูกนับ', () => {
    const { data, store } = sample();
    data.portfolio = { cash: 1000000, startCash: 1000000, holdings: [{ sym: 'PTT', shares: 1000, avgCost: 30 }], tx: [] };
    const p = C.collectPrices(readOf(store), data);
    expect(p.fx).toBe(36.5);
    const nw = C.netWorth(data, p, p.fx, NOW);
    const want = { stockTh: [39350, 40000], stockUs: [21900, 16425], crypto: [36500, 21900], gold: [62500, 61000], fundTh: [11000, 10000], fundGlobal: [5000, 5000], bond: [100000, 100000], savingsLottery: [20000, 20000] };
    for (const c of C.CLASSES) { near2(nw.byClass[c].value, want[c][0]); near2(nw.byClass[c].cost, want[c][1]); }
    near2(nw.total, 296250); near2(nw.cost, 274325); near2(nw.pl, 21925);
    expect(nw.plPct.toFixed(2)).toBe('7.99');
    expect(nw.missingFx).toBe(false); expect(nw.maturedCount).toBe(1); expect(nw.stale).toBe(false);
    expect(C.CLASSES).toEqual(['stockTh', 'stockUs', 'crypto', 'gold', 'fundTh', 'fundGlobal', 'bond', 'savingsLottery']);
    // แหล่งราคาของแต่ละแถว
    const src = (cls, key) => nw.rows.find((r) => r.cls === cls && r.key === key).src;
    expect(src('stockTh', 'PTT')).toBe('market'); expect(src('stockTh', 'AOT')).toBe('manual'); expect(src('stockUs', 'AAPL')).toBe('market');
    expect(src('gold', 'bar')).toBe('market'); expect(src('fundTh', 'K-RMF')).toBe('manual'); expect(src('fundGlobal', 'สะสมมูลค่า')).toBe('cost');
    expect(src('bond', 'LB30')).toBe('cost');
    // ทองรูปพรรณ: 7.58 กรัม / 15.16 = 0.5 บาททองคำ ใช้ราคารับซื้อรูปพรรณ
    const jew = nw.rows.find((r) => r.cls === 'gold' && r.key === 'jewelry');
    near2(jew.qty, 0.5); near2(jew.valueCcy, 20500);
  });

  test('ไม่มีอัตราแลกเปลี่ยน: ไม่นับแถว USD และไม่เดาอัตรา', () => {
    const { data, store } = sample();
    delete store['tanot:invest:fxcache'];
    const p = C.collectPrices(readOf(store), data);
    expect(p.fx).toBeNull();
    const nw = C.netWorth(data, p, p.fx, NOW);
    near2(nw.total, 237850); near2(nw.cost, 236000);
    expect(nw.missingFx).toBe(true); expect(nw.fx).toBeNull();
    const usd = nw.rows.filter((r) => r.ccy === 'USD'); expect(usd.length).toBe(2);
    for (const r of usd) { expect(r.valueThb).toBeNull(); expect(r.costThb).toBeNull(); }
    near2(nw.byClass.stockUs.value, 0); near2(nw.byClass.crypto.value, 0);
    // quote THB=X ในแคช quote ใช้แทนได้
    store['tanot:invest:cache:q:THB=X'] = { ts: NOW, price: 35 };
    const p2 = C.collectPrices(readOf(store), data); expect(p2.fx).toBe(35);
  });

  test('ราคาเก่า → stale · cur ใช้เมื่อไม่มีแคช · แคช q ใหม่กว่า series → ใช้ q · ไม่มีอะไรเลย → ต้นทุน', () => {
    const { data, store } = sample();
    // PTT: series ใหม่ (34.5 @ NOW) แต่มี q เก่ากว่า → ใช้ series; แล้วลองให้ q ใหม่กว่า
    store['tanot:invest:cache:q:PTT.BK'] = { ts: NOW - 1000, price: 99 };
    let nw = C.netWorth(data, C.collectPrices(readOf(store), data), 36.5, NOW);
    near2(nw.rows.find((r) => r.key === 'PTT').price, 34.5);
    store['tanot:invest:cache:q:PTT.BK'] = { ts: NOW + 1000, price: 40 };
    nw = C.netWorth(data, C.collectPrices(readOf(store), data), 36.5, NOW);
    near2(nw.rows.find((r) => r.key === 'PTT').valueCcy, 300 * 40);
    // แคชเก่า > 3 วัน → stale แต่ยังใช้
    store['tanot:invest:cache:PTT'] = { ts: NOW - 4 * 86400000, c: [30, 31, 32, 34.5] }; delete store['tanot:invest:cache:q:PTT.BK'];
    nw = C.netWorth(data, C.collectPrices(readOf(store), data), 36.5, NOW);
    const ptt = nw.rows.find((r) => r.key === 'PTT'); expect(ptt.stale).toBe(true); expect(ptt.src).toBe('market'); expect(nw.stale).toBe(true);
    // ไม่มีแคช/cur ของหุ้นเลย → ต้นทุนเฉลี่ย
    delete store['tanot:invest:cache:PTT'];
    nw = C.netWorth(data, C.collectPrices(readOf(store), data), 36.5, NOW);
    const p2 = nw.rows.find((r) => r.key === 'PTT'); expect(p2.src).toBe('cost'); near2(p2.valueCcy, 10000);
    // cur: ใช้ของแถวที่ ts ใหม่สุดที่มี cur
    const d2 = JSON.parse(JSON.stringify(data)); d2.thstock = [{ sym: 'XYZ', shares: 10, cost: 5, ts: 1, cur: 6 }, { sym: 'XYZ', shares: 10, cost: 5, ts: 2, cur: 7 }, { sym: 'XYZ', shares: 10, cost: 5, ts: 3 }];
    nw = C.netWorth(d2, C.collectPrices(readOf({}), d2), 36.5, NOW);
    const x = nw.rows.find((r) => r.key === 'XYZ'); near2(x.price, 7); expect(x.src).toBe('manual'); near2(x.valueCcy, 210);
    // ไม่มีข้อมูลเลย
    nw = C.netWorth({}, C.collectPrices(readOf({}), {}), null, NOW);
    expect(nw.n).toBe(0); expect(nw.total).toBe(0); expect(Number.isNaN(nw.plPct)).toBe(true);
  });

  test('พันธบัตร/สลากครบกำหนดแล้วไม่นับ · วันนี้ตามเวลาไทย', () => {
    const { data, store } = sample();
    // 2026-10-02 17:00Z = 3 ต.ค. 00:00 ไทย; พันธบัตรครบ 2026-10-03 = ครบแล้ว, 2026-10-04 ยังไม่ครบ
    const d = JSON.parse(JSON.stringify(data));
    d.govbond = [{ name: 'A', maturity: '2026-10-03', face: 1000, ts: 1 }, { name: 'B', maturity: '2026-10-04', face: 2000, ts: 2 }];
    d.gsblottery = []; d.baaclottery = [{ name: 'C', maturity: '2026-10-03', unitPrice: 100, units: 5, ts: 3 }, { name: 'D', maturity: '2027-01-01', unitPrice: 100, units: 7, ts: 4 }];
    const nw = C.netWorth(d, C.collectPrices(readOf(store), d), 36.5, new Date('2026-10-02T17:00:00Z').getTime());
    near2(nw.byClass.bond.value, 2000); near2(nw.byClass.savingsLottery.value, 700); expect(nw.maturedCount).toBe(2);
    const nw2 = C.netWorth(d, C.collectPrices(readOf(store), d), 36.5, new Date('2026-10-02T16:59:59Z').getTime());
    near2(nw2.byClass.bond.value, 3000); expect(nw2.maturedCount).toBe(0);
  });
});

test.describe('known-answer: วันที่ไทย + snapshot', () => {
  test('thaiDate', () => {
    expect(C.thaiDate(new Date('2026-10-02T17:00:00Z').getTime())).toBe('2026-10-03');
    expect(C.thaiDate(new Date('2026-10-02T16:59:59Z').getTime())).toBe('2026-10-02');
    expect(C.thaiDate(NOW)).toBe('2026-10-03');
  });
  test('snapshotRow + shouldWriteSnapshot ทุกกิ่ง', () => {
    const { data, store } = sample();
    const nw = C.netWorth(data, C.collectPrices(readOf(store), data), 36.5, NOW);
    const row = C.snapshotRow(nw, NOW);
    expect(row).toMatchObject({ d: '2026-10-03', v: 296250, c: 274325, fx: 36.5, n: nw.n, ts: NOW });
    expect(Object.keys(row.parts)).toEqual(C.CLASSES);
    expect(row.parts.gold).toBe(62500);
    // ยังไม่มีแถวของวันนั้น → เขียน
    expect(C.shouldWriteSnapshot(undefined, row, NOW)).toBe(true);
    expect(C.shouldWriteSnapshot({ d: '2026-10-02', v: 296250, ts: NOW - 1 }, row, NOW)).toBe(true);
    // มีแล้ว ค่าเท่าเดิม → ไม่เขียน
    expect(C.shouldWriteSnapshot(Object.assign({}, row, { ts: NOW - 7200000 }), row, NOW)).toBe(false);
    // เปลี่ยน ≥ 0.1% แต่ห่างไม่ถึง 1 ชม. → ไม่เขียน · ครบ 1 ชม. → เขียน
    const moved = Object.assign({}, row, { v: row.v * 1.002 });
    expect(C.shouldWriteSnapshot(Object.assign({}, row, { ts: NOW - 1800000 }), moved, NOW)).toBe(false);
    expect(C.shouldWriteSnapshot(Object.assign({}, row, { ts: NOW - 3600000 }), moved, NOW)).toBe(true);
    // เปลี่ยน < 0.1% → ไม่เขียน
    const tiny = Object.assign({}, row, { v: row.v * 1.0005 });
    expect(C.shouldWriteSnapshot(Object.assign({}, row, { ts: NOW - 7200000 }), tiny, NOW)).toBe(false);
    // prev.v = 0
    expect(C.shouldWriteSnapshot({ d: row.d, v: 0, ts: NOW - 7200000 }, row, NOW)).toBe(true);
    // ไม่มีสินทรัพย์เลย → ไม่เขียน
    const empty = C.snapshotRow(C.netWorth({}, C.collectPrices(readOf({}), {}), null, NOW), NOW);
    expect(empty.n).toBe(0); expect(C.shouldWriteSnapshot(undefined, empty, NOW)).toBe(false);
    // ปัดเศษ 2 ตำแหน่งตอนเก็บ ไม่ปัดระหว่างคำนวณ
    const odd = { total: 100.005, cost: 1 / 3, fx: null, n: 1, byClass: Object.fromEntries(C.CLASSES.map((c) => [c, { value: 1 / 3, cost: 0, n: 0 }])) };
    const r2 = C.snapshotRow(odd, NOW); expect(r2.v).toBe(100.01); expect(r2.c).toBe(0.33); expect(r2.parts.gold).toBe(0.33);
  });
  test('คีย์ series/quote ตามตาราง 3.5', () => {
    expect(C.seriesKey('PTT.BK')).toBe('tanot:invest:cache:PTT');
    expect(C.seriesKey('BTC-USD')).toBe('tanot:invest:cache:btc:BTC-USD');
    expect(C.seriesKey('GC=F')).toBe('tanot:invest:cache:gold:GC=F');
    expect(C.seriesKey('CL=F')).toBe('tanot:invest:cache:comm:s:CL=F');
    expect(C.seriesKey('THB=X')).toBe('tanot:invest:cache:comm:s:THB=X');
    expect(C.seriesKey('DX-Y.NYB')).toBe('tanot:invest:cache:comm:s:DX-Y.NYB');
    expect(C.seriesKey('AAPL')).toBe('tanot:invest:cache:us:AAPL');
    expect(C.quoteKey('PTT.BK')).toBe('tanot:invest:cache:q:PTT.BK');
  });
});

test.describe('known-answer: สมุดเทรดรวม', () => {
  const th = [{ sym: 'PTT', en: 30, ex: 33, sh: 100, pl: 300, ts: 3 }, { sym: 'AOT', en: 60, ex: 55, sh: 100, pl: -500, ts: 1 }];
  const us = [{ sym: 'AAPL', en: 100, ex: 110, sh: 2, pl: 20, ts: 2 }];
  const btc = [{ en: 60000, ex: 66000, qty: 0.01, pl: 60, ts: 4 }, { en: 70000, ex: 69000, qty: 0.01, pl: -10, ts: 5 }];
  test('journalRows normalize 3 คีย์ (แถว BTC ไม่มี sym)', () => {
    const rows = C.journalRows(th, us, btc);
    expect(rows.length).toBe(5);
    expect(rows[0]).toEqual({ market: 'th', key: 'thjournal', ts: 3, sym: 'PTT', entry: 30, exit: 33, qty: 100, pl: 300, ccy: 'THB' });
    expect(rows[2]).toEqual({ market: 'us', key: 'globaljournal', ts: 2, sym: 'AAPL', entry: 100, exit: 110, qty: 2, pl: 20, ccy: 'USD' });
    expect(rows[3]).toEqual({ market: 'btc', key: 'btcjournal', ts: 4, sym: 'BTC', entry: 60000, exit: 66000, qty: 0.01, pl: 60, ccy: 'USD' });
    expect(C.journalRows(null, undefined, [])).toEqual([]);
  });
  test('journalStats สูตรเดิม (ชนะ = pl > 0, expectancy)', () => {
    const rows = C.journalRows(th, us, btc);
    const s = C.journalStats(rows.filter((r) => r.market === 'th'));
    expect(s).toEqual({ n: 2, wins: 1, losses: 1, winRate: 50, total: -200, avgWin: 300, avgLoss: 500, expectancy: 0.5 * 300 - 0.5 * 500 });
    const b = C.journalStats(rows.filter((r) => r.market === 'btc'));
    expect(b.n).toBe(2); expect(b.total).toBe(50); expect(b.winRate).toBe(50); expect(b.expectancy).toBe(0.5 * 60 - 0.5 * 10);
    expect(C.journalStats([])).toEqual({ n: 0, wins: 0, losses: 0, winRate: 0, total: 0, avgWin: 0, avgLoss: 0, expectancy: 0 });
    // pl = 0 นับเป็นไม่ชนะ (เหมือน renderJournal เดิม)
    expect(C.journalStats([{ pl: 0 }]).wins).toBe(0);
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 2: invest-core.js + หน้าข่าว (ขั้น 2)
   ═══════════════════════════════════════════════════════════════════ */
const FORBIDDEN_HOSTS = /allorigins|codetabs|cors\.eu\.org|cors\.workers\.dev|cors\.lol|rss2json|tanot-cors-proxy/;
const FONT_HOSTS = /^fonts\.(googleapis|gstatic)\.com$/;

/** เก็บชื่อโฮสต์ของทุกคำขอที่ออกนอก localhost (ที่ prepare() บล็อกไว้) */
function trackExternal(page) {
  const hosts = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return;
    hosts.push(u.hostname);
  });
  return hosts;
}
/** จำลอง /api/proxy ของเว็บ: handler(urlปลายทาง) คืน {status, body, contentType} หรือ null = 502 */
async function mockProxy(page, handler) {
  const seen = [];
  await page.addInitScript(() => { window.TANOT_PROXY = { enabled: true }; });
  await page.route('**/api/proxy?*', (route) => {
    const target = new URL(route.request().url()).searchParams.get('url');
    seen.push(target);
    const r = handler(target);
    if (!r) return route.fulfill({ status: 502, body: 'down' });
    return route.fulfill({ status: r.status || 200, contentType: r.contentType || 'application/json', body: typeof r.body === 'string' ? r.body : JSON.stringify(r.body) });
  });
  return seen;
}
/* กล่องลงรายการซื้อ (invest-buy.js): vals = { date, maturity, sym, name, … ตาม id #buy<Name> } */
async function pickDay(page, d) {
  await page.selectOption('#buyYear', String(+d.slice(0, 4))); await page.selectOption('#buyMon', String(+d.slice(5, 7)));
  await page.click('#buyDlg [data-d="' + d + '"]');
}
async function fillBuy(page, vals) {
  for (const k of Object.keys(vals)) {
    const id = '#buy' + ({ sym: 'Symbol', date: 'On' }[k] || k[0].toUpperCase() + k.slice(1)), el = page.locator(id), tag = await el.evaluate((e) => e.tagName);
    if (tag === 'BUTTON') { if (await el.getAttribute('aria-expanded') !== 'true') await el.click(); await pickDay(page, vals[k]); }
    else if (tag === 'SELECT') await el.selectOption(String(vals[k]));
    else { await el.fill(String(vals[k])); await el.dispatchEvent('change'); }
  }
}
async function buy(page, opener, vals) { await page.locator(opener).filter({ visible: true }).click(); await fillBuy(page, vals); await page.click('#buySave'); await expect(page.locator('#buyDlg')).toBeHidden(); }
function rssXml(items) {
  return '<?xml version="1.0"?><rss><channel>' + items.map((i) => `<item><title>${i.title}</title><link>${i.link}</link><pubDate>${i.pub}</pubDate><source>${i.src}</source></item>`).join('') + '</channel></rss>';
}
function yahooChart(n, base) {
  const t0 = 1767225600;
  const ts = Array.from({ length: n }, (_, i) => t0 + i * 86400);
  const mk = (f) => Array.from({ length: n }, (_, i) => +(base + i * 0.1 + f).toFixed(2));
  return { chart: { result: [{ timestamp: ts, meta: { regularMarketPrice: base + n * 0.1, previousClose: base + n * 0.1 - 0.5 },
    indicators: { quote: [{ open: mk(0), high: mk(0.5), low: mk(-0.5), close: mk(0.1), volume: ts.map((_, i) => 1000 + i) }] } }] } };
}
/* กางของที่พับไว้ทั้งหน้า (เครื่องมือ/รายการที่ซื้อ) */
const unfold = (page, box = 'main') => page.evaluate((b) => { document.querySelectorAll(b + ' details.disclosure').forEach((d) => { d.open = true; }); }, box);
const NEWS_ITEMS = [{ title: 'ตลาดหุ้นไทยปิดบวก', link: 'https://example.com/a', pub: 'Fri, 02 Oct 2026 08:00:00 GMT', src: 'สำนักข่าว A' }, { title: 'SET พุ่ง <b>แรง</b>', link: 'https://example.com/b', pub: 'Fri, 02 Oct 2026 07:00:00 GMT', src: 'B' }];

test.describe('invest-core + หน้าข่าว', () => {
  test('ข่าวผ่าน /api/proxy เท่านั้น: แสดงรายการ + เขียนแคช newscache:q: + ไม่ออกโฮสต์อื่น + มีแถบหมวดย่อย', async ({ page }) => {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    const seen = await mockProxy(page, (u) => (u.startsWith('https://news.google.com/rss/search') ? { contentType: 'application/xml', body: rssXml(NEWS_ITEMS) } : null));
    await page.clock.setFixedTime(new Date('2026-10-03T03:00:00Z'));
    await page.goto('/invest-news.html');
    await expect(page.locator('.news-item')).toHaveCount(2);
    await expect(page.locator('.news-item').first()).toContainText('ตลาดหุ้นไทยปิดบวก');
    await expect(page.locator('.news-item .src').first()).toHaveText('สำนักข่าว A');
    // หัวข้อที่มี HTML ในข้อความต้องไม่กลายเป็นแท็กจริง
    await expect(page.locator('.news-item b')).toHaveCount(0);
    expect(seen.length).toBe(1);
    expect(decodeURIComponent(seen[0])).toContain('q=');
    const key = 'tanot:invest:newscache:q:ตลาดหุ้นไทย OR SET Index';
    const cached = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    expect(cached.items).toHaveLength(2);
    // เมนู 4 หมวด: ข่าวอยู่ใน "หาตัวใหม่" และหน้านี้ active
    await expect(page.locator('.iv-rooms a')).toHaveText(['พอร์ต', 'หาตัวใหม่', 'วางแผน', 'บันทึก']);
    await expect(page.locator('.iv-rooms a.on')).toHaveText('หาตัวใหม่');
    await expect(page.locator('#ivSubRow a.on')).toHaveText('ข่าวหุ้น');
    expect(hosts.filter((h) => !FONT_HOSTS.test(h))).toEqual([]);
    expect(hosts.filter((h) => FORBIDDEN_HOSTS.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('ข่าว: ดึงไม่ได้แต่มีแคช = ใช้ที่บันทึกไว้ · ไม่มีแคช = ลิงก์ค้นเอง (ไม่ใช่ error แข็ง)', async ({ page }) => {
    const errors = await prepare(page);
    await mockProxy(page, () => null);
    await page.addInitScript(() => {
      localStorage.setItem('tanot:invest:newscache:q:ตลาดหุ้นไทย OR SET Index', JSON.stringify({ ts: Date.now() - 5 * 3600e3, items: [{ title: 'ข่าวเก่าที่บันทึกไว้', link: 'https://example.com/x', pubDate: '', source: 'S' }] }));
    });
    await page.goto('/invest-news.html');
    await expect(page.locator('.news-item')).toHaveCount(1);
    await expect(page.locator('#srcBadge')).toContainText('ใช้ข่าวที่บันทึกไว้');
    // ข่าวแรกอยู่จอแรก · ปฏิทิน Opportunity Day อยู่กับหมวดของมัน
    expect((await page.locator('.news-item').first().boundingBox()).y).toBeLessThan(420);
    await expect(page.locator('#oppLink')).toBeHidden(); await page.locator('.chip[data-key="oppday"]').click();
    await expect(page.locator('#oppLink')).toHaveAttribute('href', 'https://www.set.or.th/oppday'); await expect(page.locator('#oppLink')).toBeVisible();
    // เปลี่ยนชิปที่ไม่มีแคช → ข้อความ + ลิงก์ Google News
    await page.locator('.chip[data-key="econ"]').click();
    await expect(page.locator('.news-empty a')).toHaveAttribute('href', /news\.google\.com\/search/);
    expect(errors.filter((e) => !/502|Failed to load resource/.test(e))).toEqual([]);
  });

  test('InvestCore: series/quote/fx/ทองไทย/กลัว-โลภ เขียนแคชตามชื่อเดิม · ดึงไม่ได้ = คืนแคช stale · ไม่มีแคช = reject', async ({ page }) => {
    await prepare(page);
    const hosts = trackExternal(page);
    let down = false;
    const seen = await mockProxy(page, (u) => {
      if (down) return null;
      if (/finance\.yahoo\.com\/v8\/finance\/chart\/THB%3DX|chart\/THB=X/.test(u)) return { body: { chart: { result: [{ meta: { regularMarketPrice: 36.1 }, indicators: { quote: [{ close: [36, 36.1] }] } }] } } };
      if (/range=1y/.test(u)) return { body: yahooChart(40, 30) };
      if (/range=5d/.test(u)) return { body: yahooChart(5, 100) };
      if (/chnwt\.dev/.test(u)) return { body: { response: { update_date: 'x', update_time: 'y', price: { gold_bar: { buy: '42,000.00', sell: '42,100.00' }, gold: { buy: '41,000.00', sell: '41,500.00' } } } } };
      if (/alternative\.me/.test(u)) return { body: { data: [{ value: '61', value_classification: 'Greed', timestamp: '1' }] } };
      return null;
    });
    await page.goto('/invest-news.html');
    await page.waitForFunction(() => window.InvestCore);
    const r = await page.evaluate(async () => {
      const IC = window.InvestCore, out = {};
      out.series = (await IC.series('PTT.BK')).series.closes.length;
      out.us = (await IC.series('AAPL')).series.closes.length;
      out.quote = await IC.quote('BTC-USD', { force: true });
      out.fx = await IC.fx('USD');
      out.gold = await IC.thaiGold();
      out.fng = await IC.fng();
      out.keys = ['tanot:invest:cache:PTT', 'tanot:invest:cache:us:AAPL', 'tanot:invest:cache:q:BTC-USD', 'tanot:invest:fxcache', 'tanot:invest:cache:gold:th', 'tanot:invest:cache:fng'].map((k) => [k, !!localStorage.getItem(k)]);
      out.shape = Object.keys(JSON.parse(localStorage.getItem('tanot:invest:cache:PTT'))).sort();
      out.qshape = Object.keys(JSON.parse(localStorage.getItem('tanot:invest:cache:q:BTC-USD'))).sort();
      return out;
    });
    expect(r.series).toBe(40); expect(r.us).toBe(40);
    expect(r.quote).toMatchObject({ stale: false }); expect(r.quote.spark.length).toBe(5);
    expect(r.fx).toMatchObject({ rate: 36.1, stale: false });
    expect(r.gold).toMatchObject({ barBuyPrice: 42100, barSellPrice: 42000, jewelrySellPrice: 41000, stale: false });
    expect(r.fng).toMatchObject({ value: 61, classification: 'Greed', stale: false });
    expect(r.keys.every(([, ok]) => ok), JSON.stringify(r.keys)).toBe(true);
    expect(r.shape).toEqual(['c', 'h', 'l', 'o', 't', 'ts', 'v']); expect(r.qshape).toEqual(['prev', 'price', 'spark', 'ts']);
    // ทองไทยลองตรงก่อน (ถูกบล็อก) แล้วค่อย proxy
    expect(hosts).toContain('api.chnwt.dev'); expect(hosts).toContain('api.alternative.me');
    expect(hosts.filter((h) => FORBIDDEN_HOSTS.test(h))).toEqual([]);
    expect(seen.some((u) => /chnwt\.dev/.test(u))).toBe(true);
    // เซิร์ฟเวอร์ล่ม → แคชเดิมพร้อม stale · สัญลักษณ์ที่ไม่เคยมีแคช → reject
    down = true;
    const r2 = await page.evaluate(async () => {
      const IC = window.InvestCore, out = {};
      out.series = (await IC.series('PTT.BK')).stale;
      out.quote = (await IC.quote('BTC-USD', { force: true })).stale;
      out.fx = (await IC.fx('USD', { force: true })).stale;
      out.gold = (await IC.thaiGold({ force: true })).stale;
      out.fng = (await IC.fng({ force: true })).stale;
      out.noCache = await IC.series('ZZZZ.BK').then(() => 'ok', () => 'rejected');
      out.noFx = (localStorage.removeItem('tanot:invest:fxcache'), await IC.fx('USD', { force: true }).then(() => 'ok', () => 'rejected'));
      return out;
    });
    expect(r2).toEqual({ series: true, quote: true, fx: true, gold: true, fng: true, noCache: 'rejected', noFx: 'rejected' });
  });

  test('ล้างแคชเก่า: แคชที่ไม่ใช้แล้วหาย · คีย์ข้อมูลผู้ใช้ไม่หายสักคีย์ · ทำครั้งเดียวต่อเครื่อง', async ({ page }) => {
    await prepare(page);
    await mockProxy(page, () => null);
    const USER = {
      'tanot:invest:thstock': [{ sym: 'PTT', shares: 1, cost: 1, ts: 1 }], 'tanot:invest:thjournal': [{ sym: 'A', en: 1, ex: 2, sh: 1, pl: 1, ts: 2 }],
      'tanot:invest:globalstock': [{ sym: 'AAPL', shares: 1, cost: 1, ts: 3 }], 'tanot:invest:globaljournal': [], 'tanot:invest:btc': [{ qty: 1, cost: 1, ts: 4 }], 'tanot:invest:btcjournal': [],
      'tanot:invest:gold': [{ type: 'bar', unit: 'baht', amt: 1, price: 1, weight: 1, ts: 5 }], 'tanot:invest:thaifund': [{ fund: 'K', cat: 'rmf', amt: 1, nav: 1, units: 1, ts: 6 }],
      'tanot:invest:thaifund:birthyear': '1990', 'tanot:invest:spfund': [], 'tanot:invest:govbond': [], 'tanot:invest:gsblottery': [], 'tanot:invest:gsblottery:tiers': { unitPrice: '100' },
      'tanot:invest:baaclottery': [], 'tanot:invest:baaclottery:tiers': {}, 'tanot:invest:bizplan': [], 'tanot:invest:portfolio': { cash: 1, startCash: 1, holdings: [], tx: [] },
      'tanot:invest:lottery:spins': [], 'tanot:invest:lottery:budget': '100', 'tanot:invest:hub:watch:thai': ['PTT'], 'tanot:invest:hub:history': [{ d: '2026-10-01', v: 1 }],
      'tanot:invest:driveConnected': '1', 'tanot:invest:gold:driveConnected': '1', 'tanot:aiChat:noBigModel': '1', 'tanot:market:live-config:v1': { provider: 'yahoo', apiKey: 'k' },
    };
    const OLD = ['tanot:invest:cache:hub:q:bk:PTT', 'tanot:invest:cache:hub:fng', 'tanot:invest:cache:comm:q:CL=F', 'tanot:invest:newscache:PTT', 'tanot:invest:newscache:us:AAPL', 'tanot:invest:newscache:hub:ปันผล',
      'tanot:invest:cache:comm:thaigold', 'tanot:invest:cache:btc:fng', 'tanot:invest:cache:gold:dxy', 'tanot:invest:cache:gold:tnx'];
    const KEEP_CACHE = ['tanot:invest:newscache:q:x', 'tanot:invest:cache:PTT', 'tanot:invest:cache:us:AAPL', 'tanot:invest:cache:gold:th', 'tanot:invest:fxcache', 'tanot:invest:cache:comm:s:CL=F'];
    await page.addInitScript(([user, old, keep]) => {
      if (localStorage.getItem('tanot:invest:ui')) return; // ครั้งเดียว: โหลดซ้ำไม่ seed ทับ
      Object.entries(user).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
      old.concat(keep).forEach((k) => localStorage.setItem(k, '{"ts":1}'));
    }, [USER, OLD, KEEP_CACHE]);
    await page.goto('/invest-news.html');
    await page.waitForFunction(() => window.InvestCore && JSON.parse(localStorage.getItem('tanot:invest:ui') || '{}').cleaned === 1);
    const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
    for (const k of OLD) expect(after[k], k).toBeUndefined();
    for (const k of KEEP_CACHE) expect(after[k], k).toBeDefined();
    for (const [k, v] of Object.entries(USER)) expect(after[k], k).toBe(typeof v === 'string' ? v : JSON.stringify(v));
    // รอบสอง: แคชเก่าที่โผล่มาใหม่ไม่ถูกลบซ้ำ (ธงตั้งแล้ว)
    await page.evaluate(() => localStorage.setItem('tanot:invest:cache:hub:fng', '{"ts":2}'));
    await page.reload();
    await page.waitForFunction(() => window.InvestCore);
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:cache:hub:fng'))).toBe('{"ts":2}');
  });

  test('คีย์ใหม่อยู่ใน registry: ui = local, nav = sync map, networth = sync list (id d) · แคชเป็น cache', async ({ page }) => {
    await prepare(page);
    await page.goto('/invest-news.html');
    const c = await page.evaluate(() => ['tanot:invest:ui', 'tanot:invest:nav', 'tanot:invest:networth', 'tanot:invest:cache:q:PTT.BK', 'tanot:invest:newscache:q:x', 'tanot:market:live-config:v1'].map((k) => [k, window.TanotRegistry.classify(k)]));
    expect(c[0][1]).toMatchObject({ kind: 'local' });
    expect(c[1][1]).toMatchObject({ kind: 'sync', mode: 'map' });
    expect(c[2][1]).toMatchObject({ kind: 'sync', mode: 'list', idField: 'd' });
    expect(c[3][1].kind).toBe('cache'); expect(c[4][1].kind).toBe('cache'); expect(c[5][1].kind).toBe('local');
  });

  test('proxy.js: api.chnwt.dev อยู่ใน allowlist · โฮสต์นอกรายการยัง 403 (ไม่เป็น open proxy)', async () => {
    // functions/api/proxy.js เป็น ESM แต่ไม่มี package.json type=module — รันซอร์สจริงด้วย Function โดยตัดคำว่า export
    const src = require('fs').readFileSync(path.join(__dirname, '..', 'functions', 'api', 'proxy.js'), 'utf8').replace('export async function onRequestGet', 'async function onRequestGet');
    const realFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (u) => { calls.push(String(u)); return new Response('{"ok":1}', { status: 200, headers: { 'Content-Type': 'application/json' } }); };
    const onRequestGet = new Function(src + '; return onRequestGet;')();
    try {
      const ok = await onRequestGet({ request: new Request('https://x.pages.dev/api/proxy?url=' + encodeURIComponent('https://api.chnwt.dev/thai-gold-api/latest')) });
      expect(ok.status).toBe(200); expect(calls).toEqual(['https://api.chnwt.dev/thai-gold-api/latest']);
      for (const bad of ['https://api.allorigins.win/raw', 'https://evil.example/x', 'http://api.chnwt.dev/x']) {
        const r = await onRequestGet({ request: new Request('https://x.pages.dev/api/proxy?url=' + encodeURIComponent(bad)) });
        expect(r.status, bad).toBe(403);
      }
      expect(calls.length).toBe(1);
    } finally { globalThis.fetch = realFetch; }
  });
});

/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 3: การ์ด "สินทรัพย์ลงทุน" บนหน้าวันนี้ + snapshot (ขั้น 3, หัวข้อ 8.1 ข้อ 8)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('การ์ดสินทรัพย์ลงทุน (หน้าวันนี้)', () => {
  /** เปิดหน้าวันนี้ด้วยข้อมูลตัวอย่าง 6.4 ณ NOW (10:00 เวลาไทย) */
  async function open(page, { withFx = true, init } = {}) {
    const errors = await prepare(page);
    const s = sample();
    await page.addInitScript((payload) => {
      if (localStorage.getItem('__seeded')) return; // โหลดซ้ำ/รีโหลดไม่ seed ทับ
      const S = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      Object.keys(payload.data).forEach((k) => S('tanot:invest:' + k, payload.data[k]));
      Object.keys(payload.store).forEach((k) => { if (payload.withFx || k !== 'tanot:invest:fxcache') S(k, payload.store[k]); });
      S('tanot:invest:portfolio', { cash: 1000000, startCash: 1000000, holdings: [{ sym: 'PTT', shares: 1000, avgCost: 30 }], tx: [] });
      if (payload.init) Object.keys(payload.init).forEach((k) => S(k, payload.init[k]));
      localStorage.setItem('__seeded', '1');
    }, { data: s.data, store: s.store, withFx, init });
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/index.html', { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    return errors;
  }
  const nwRows = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:networth') || '[]'));

  test('ยอดรวม ฿296,250 · P/L +฿21,925 (7.99%) · แถวละประเภท · เขียน snapshot 1 แถวของวันนี้ (เวลาไทย)', async ({ page }) => {
    const errors = await open(page);
    const inv = page.locator('#investBody');
    await expect(inv.locator('[data-i=total]')).toHaveText('฿296,250');
    await expect(inv.locator('[data-i=pl]')).toContainText('+฿21,925');
    await expect(inv.locator('[data-i=pl]')).toContainText('7.99%');
    await expect(inv.locator('[data-i=nofx]')).toHaveCount(0);
    // หน้าแรกแบบใหม่: ไม่มีแถบสัดส่วน/รายการสูงสุดแล้ว (อยู่ที่หน้าการลงทุน) · มี snapshot แถวเดียว → ยังไม่มีกราฟ 30 วัน/เปลี่ยนแปลงวันนี้
    await expect(inv.locator('.alloc')).toHaveCount(0);
    await expect(inv.locator('.spark')).toHaveCount(0);
    await expect(inv.locator('[data-i=today]')).toHaveText('2 ต.ค. +฿750 (+7.81%)'); // เสาร์: PTT 300 × (34.5 − 32) ของรอบวันศุกร์ ตัวเดียวที่มีราคารายวัน
    // snapshot: 1 แถว d = 2026-10-03 (10:00 ไทย) พร้อม parts ครบ 8 ประเภท
    const rows = await nwRows(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ d: '2026-10-03', v: 296250, c: 274325, fx: 36.5 });
    expect(Object.keys(rows[0].parts)).toEqual(C.CLASSES);
    // เปิดซ้ำวันเดียวกัน (ค่าเท่าเดิม) ไม่เพิ่มแถว
    await page.reload(); await page.waitForSelector('#investBody [data-i=total]');
    expect(await nwRows(page)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('พอร์ตจำลองไม่ถูกนับ (เปลี่ยนเงินสมมติแล้วยอดไม่ขยับ)', async ({ page }) => {
    await open(page, { init: { 'tanot:invest:portfolio': { cash: 99999999, startCash: 1, holdings: [{ sym: 'PTT', shares: 99999, avgCost: 1 }], tx: [] } } });
    await expect(page.locator('#investBody [data-i=total]')).toHaveText('฿296,250');
  });

  test('ไม่มีอัตราแลกเปลี่ยน → ฿237,850 + ป้ายเตือน ไม่เดาอัตรา · snapshot บันทึกยอดที่นับได้ fx = null', async ({ page }) => {
    await open(page, { withFx: false });
    await expect(page.locator('#investBody [data-i=total]')).toHaveText('฿237,850');
    await expect(page.locator('#investBody [data-i=nofx]')).toContainText('ไม่รวมสินทรัพย์ USD');
    const rows = await nwRows(page);
    expect(rows[0]).toMatchObject({ d: '2026-10-03', v: 237850, c: 236000, fx: null });
  });

  test('เปลี่ยนแปลง 30 วัน: เทียบแถว snapshot ล่าสุดที่เก่า ≥ 30 วัน · แถวเก่าไม่ถูกแตะ/ลบ', async ({ page }) => {
    const old = [{ d: '2026-08-20', v: 200000, c: 190000, parts: {}, fx: 36, n: 8, ts: 1 }, { d: '2026-09-03', v: 250000, c: 240000, parts: {}, fx: 36, n: 8, ts: 2 }, { d: '2026-09-20', v: 280000, c: 260000, parts: {}, fx: 36, n: 8, ts: 3 }];
    await open(page, { init: { 'tanot:invest:networth': old } });
    // 3 ต.ค. − 30 วัน = 3 ก.ย. → ใช้แถว 2026-09-03 (250,000) → +18.5%
    await expect(page.locator('#investBody [data-i=change]')).toContainText('+18.5%');
    const rows = await nwRows(page);
    expect(rows).toHaveLength(4);
    expect(rows.slice(0, 3)).toEqual(old);
    expect(rows[3].d).toBe('2026-10-03');
  });

  test('วันเดียวกัน: ค่าเปลี่ยน ≥ 0.1% แต่ห่างไม่ถึง 1 ชม. ไม่เขียน · ครบ 1 ชม. เขียนทับแถวเดิม (ไม่เพิ่มแถว)', async ({ page }) => {
    // แถววันนี้เขียนไว้เมื่อ 30 นาทีก่อนด้วยมูลค่าต่างไป 1%
    const prev = { d: '2026-10-03', v: 293000, c: 274325, parts: {}, fx: 36.5, n: 8, ts: NOW - 1800000 };
    await open(page, { init: { 'tanot:invest:networth': [prev] } });
    await expect(page.locator('#investBody [data-i=total]')).toHaveText('฿296,250');
    expect(await nwRows(page)).toEqual([prev]);
    // ผ่านไป 2 ชม. → เขียนทับแถว d เดิม
    await page.clock.setFixedTime(new Date(NOW + 2 * 3600e3));
    await page.reload(); await page.waitForSelector('#investBody [data-i=total]');
    const rows = await nwRows(page);
    expect(rows).toHaveLength(1); expect(rows[0].v).toBe(296250); expect(rows[0].ts).toBe(NOW + 2 * 3600e3);
  });

  test('เส้นใต้แท็บห้องเลื่อนจากแท็บเดิมไปแท็บที่กด · เปิดหน้า/สลับภาษาไม่เลื่อน · ลดการเคลื่อนไหว = ไม่เลื่อน', async ({ page }) => {
    await prepare(page);
    await page.addInitScript(() => {
      const w = /** @type {any} */ (window), an = Element.prototype.animate; w.__tab = [];
      Element.prototype.animate = function (f, o) { if (this.closest('.iv-rooms')) w.__tab.push(f[0].transform); return an.call(this, f, o); };
    });
    const moves = () => page.evaluate(() => /** @type {any} */ (window).__tab);
    await page.goto('/invest.html'); await page.waitForSelector('.iv-rooms a.on');
    await page.evaluate(() => /** @type {any} */ (window).OME_LANG.set('en')); await page.evaluate(() => /** @type {any} */ (window).OME_LANG.set('th'));
    expect(await moves()).toEqual([]);
    await page.click('.iv-rooms [data-room=log]'); await expect(page.locator('.iv-rooms a.on')).toHaveText('บันทึก');
    const m = await moves(); expect(m).toHaveLength(1); expect(parseFloat(m[0].slice(11))).toBeLessThan(-100);
    await page.click('#room-log a[href^="invest-trade-journal"]'); await page.waitForURL(/journal/); await expect(page.locator('.iv-rooms a.on')).toHaveText('บันทึก');
    expect(await moves()).toEqual([]); // ข้ามหน้าแต่ห้องเดิม
    await page.click('.iv-rooms [data-room=port]'); await page.waitForURL(/invest\.html$/); await expect(page.locator('.iv-rooms a.on')).toHaveText('พอร์ต');
    const x = await moves(); expect(x).toHaveLength(1); expect(parseFloat(x[0].slice(11))).toBeGreaterThan(100); // ข้ามหน้าไปห้องอื่น
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.click('.iv-rooms [data-room=log]'); await expect(page.locator('.iv-rooms a.on')).toHaveText('บันทึก');
    expect(await moves()).toHaveLength(1);
  });

  test('แถบบนสุด = สีปกผืนเดียวกับเมนูหมวด และตรงกับสีแถบสถานะของมือถือ ทั้งสว่าง/มืด', async ({ page }) => {
    await prepare(page);
    const read = (t) => page.evaluate((th) => {
      /** @type {any} */ (window).OmeTheme.set('theme', th);
      const bg = (s) => { const e = document.querySelector(s); return e && getComputedStyle(e).backgroundColor; };
      return { nav: bg('nav.ome-nav'), sub: bg('.subnav'), meta: document.querySelector('meta[name="theme-color"]').getAttribute('content') };
    }, t);
    const rgb = (h) => 'rgb(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ') + ')';
    for (const url of ['/invest.html', '/invest-stock.html#paper']) {
      await page.goto(url); await page.waitForSelector('nav.ome-nav'); await page.waitForSelector('.subnav');
      for (const th of ['light', 'dark']) { const c = await read(th); expect(c.nav).toBe(c.sub); expect(c.nav).toBe(rgb(c.meta)); }
    }
    await page.goto('/budget.html'); await page.waitForSelector('nav.ome-nav'); // หน้าอื่นยังเป็นสีพื้นเดิม
    expect((await read('light')).meta).toBe('#F0F1F3');
  });

  test('ไม่มีสินทรัพย์ → empty state ไม่เขียน snapshot', async ({ page }) => {
    const errors = await prepare(page);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/index.html'); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#investBody .empty.compact')).toContainText('ยังไม่มีสินทรัพย์ลงทุน');
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:networth'))).toBeNull();
    expect(errors).toEqual([]);
  });
});

/* ═══ ซิงก์ 2 เครื่อง (เซิร์ฟเวอร์ 8138 มี /__reset — ทั้งกลุ่มรันต่อเนื่อง) ═══ */
const SRV = 'http://localhost:8138';
test.describe('ซิงก์ 2 เครื่อง', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get(SRV + '/__reset'); });
  const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
  const store = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);
  async function device(browser, p, { data, caches, nowMs }) {
    const ctx = await browser.newContext({ baseURL: SRV });
    const page = await ctx.newPage();
    const errors = await prepare(page);
    await page.addInitScript(({ data, caches }) => {
      window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
      if (localStorage.getItem('__seeded')) return;
      Object.keys(data).forEach((k) => localStorage.setItem(k, JSON.stringify(data[k])));
      Object.keys(caches || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(caches[k])));
      localStorage.setItem('__seeded', '1');
    }, { data, caches });
    await page.clock.setFixedTime(new Date(nowMs));
    await page.goto(p, { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    return { ctx, page, errors };
  }

  test('snapshot วันเดียวกันจาก 2 เครื่อง = 1 แถว (เครื่องที่เขียนทีหลังชนะ) · ข้อมูลหุ้นรวมกันได้', async ({ browser }) => {
    const s = sample();
    const base = { 'tanot:invest:thstock': s.data.thstock };
    // A มีราคาตลาดในแคช (PTT 34.5) · B ไม่มีแคช (ใช้ต้นทุน) → ยอดต่างกัน
    const A = await device(browser, '/index.html', { data: base, caches: { 'tanot:invest:cache:PTT': { ts: NOW, c: [30, 31, 32, 34.5] } }, nowMs: NOW });
    const B = await device(browser, '/index.html', { data: base, caches: {}, nowMs: NOW + 120000 });
    await expect(A.page.locator('#investBody [data-i=total]')).toBeVisible(); await expect(B.page.locator('#investBody [data-i=total]')).toBeVisible();
    const ra = await store(A.page, 'tanot:invest:networth'), rb = await store(B.page, 'tanot:invest:networth');
    expect(ra).toHaveLength(1); expect(rb).toHaveLength(1);
    expect(ra[0].d).toBe('2026-10-03'); expect(rb[0].d).toBe('2026-10-03');
    expect(ra[0].v).not.toBe(rb[0].v);
    for (let i = 0; i < 2; i++) { await sync(A.page); await sync(B.page); }
    for (const d of [A, B]) {
      const rows = await store(d.page, 'tanot:invest:networth');
      expect(rows, 'หนึ่งแถวต่อวัน').toHaveLength(1);
      expect(rows[0].d).toBe('2026-10-03');
      expect(rows[0].v).toBe(rb[0].v); // B เขียนทีหลัง (นาฬิกาเดินหน้า 2 นาที)
      expect((await store(d.page, 'tanot:invest:thstock')).length).toBe(3);
    }
    for (const d of [A, B]) expect(d.errors).toEqual([]);
    await A.ctx.close(); await B.ctx.close();
  });
});

/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 4: หน้าภาพรวม invest.html (ขั้น 4, หัวข้อ 6.7)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้าภาพรวม invest.html', () => {
  const row = (page, t) => page.locator('#assetsBody .iv-row', { hasText: t });
  async function openHub(page, { withFx = true, init, proxy, hash = '' } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    const seen = proxy ? await mockProxy(page, proxy) : [];
    const s = sample();
    await page.addInitScript((payload) => {
      if (localStorage.getItem('__seeded')) return;
      const S = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      Object.keys(payload.data).forEach((k) => S('tanot:invest:' + k, payload.data[k]));
      Object.keys(payload.store).forEach((k) => { if (payload.withFx || k !== 'tanot:invest:fxcache') S(k, payload.store[k]); });
      S('tanot:invest:portfolio', { cash: 1000000, startCash: 1000000, holdings: [{ sym: 'PTT', shares: 1000, avgCost: 30 }], tx: [] });
      if (payload.init) Object.keys(payload.init).forEach((k) => S(k, payload.init[k]));
      localStorage.setItem('__seeded', '1');
    }, { data: s.data, store: s.store, withFx, init });
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest.html' + hash, { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts, seen };
  }

  test('ยอดเดียวกับหน้าวันนี้ ฿296,250 · P/L · ตาราง 8+ แถวพร้อมแหล่งราคา · พอร์ตจำลองไม่นับ · ไม่มีฟีเจอร์ที่ตัดออก', async ({ page }) => {
    const { errors } = await openHub(page);
    await expect(page.locator('#kValue')).toHaveText('฿296,250');
    await expect(page.locator('#kPl')).toHaveText('กำไรสะสม +฿21,925 (+7.99%)');
    await expect(page.locator('#kCount')).toHaveText('10 รายการ · ครบกำหนดแล้ว 1 (ไม่นับ)'); // PTT AOT AAPL BTC แท่ง รูปพรรณ กองทุนไทย กองทุนต่างประเทศ LB30 สลาก
    const rows = page.locator('#assetsBody .iv-row');
    await expect(rows).toHaveCount(10);
    await expect(page.locator('#assetsBody .iv-sec').first()).toHaveText('หุ้นไทย฿39,350');
    await expect(row(page, 'AOT')).toContainText('กรอกเอง');
    await expect(row(page, 'K-RMF')).toContainText('กรอกเอง');
    await expect(row(page, 'สะสมมูลค่า')).toContainText('ราคาทุน');
    await expect(page.locator('#allocBody .allocrow')).toHaveCount(8);
    // ตัดแล้ว: AI ลอย, ป๊อปอัพ iframe, ช่องค้นหา, Health, รายการที่ต้องทำ, เครื่องมือด่วน
    for (const sel of ['#aiFab', '#toolModalFrame', '#heroSearch', '#healthRing', '#tasksBody', '.qbtn', 'iframe']) await expect(page.locator(sel)).toHaveCount(0);
    // แตะแถว = หน้าของตัวนั้น
    await expect(row(page, 'LB30')).toHaveAttribute('href', 'invest-gov-bond.html');
    await expect(row(page, 'PTT')).toHaveAttribute('href', 'invest-stock.html?sym=PTT#th');
    expect(errors).toEqual([]);
    // หน้าวันนี้ยอดเดียวกัน
    await page.goto('/index.html'); await page.waitForSelector('#investBody [data-i=total]');
    await expect(page.locator('#investBody [data-i=total]')).toHaveText('฿296,250');
  });

  test('กราฟแผนออม: แท่งละปี · เงินที่ใส่+กำไร · ปีที่ขาดทุนเป็นกรอบประ · แตะอ่านค่า · ปีไม่เต็มก็มีแท่ง', async ({ page }) => {
    await openHub(page);
    const r = await page.evaluate(() => {
      const el = document.createElement('div'); el.className = 'iv-chart'; el.style.width = '300px'; document.querySelector('main').appendChild(el);
      const m = Array.from({ length: 30 }, (_, i) => ({ cost: (i + 1) * 100, value: (i + 1) * (i < 12 ? 80 : 150) }));
      window.InvestCore.planChart(el, m, { cost: 'ใส่', gain: 'กำไร' });
      const h = (c) => [...el.querySelectorAll('rect.' + c)].map((x) => +x.getAttribute('height'));
      const b = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { clientX: b.left + 1, clientY: b.top + 50 }));
      return { cost: h('cost'), gain: h('gain'), loss: h('loss'), tip: el.querySelector('.tip').textContent };
    });
    expect([r.cost.length, r.gain.length, r.loss.length]).toEqual([3, 2, 1]);
    expect(r.loss[0] / r.cost[0]).toBeCloseTo(0.25, 1); // ปีแรก ใส่ 1,200 เหลือ 960
    expect(r.gain[1] / r.cost[2]).toBeCloseTo(0.5, 1); // ปีสุดท้าย ใส่ 3,000 ได้ 4,500
    expect(r.tip).toContain('฿960'); expect(r.tip).toContain('฿1,200'); expect(r.tip).toContain('−฿240');
  });

  test('กราฟมูลค่า: ตัวเลขตามช่วงที่เลือก · เส้นประเงินที่ลง · ป้ายเดือนบอกปี · แตะเห็นวันที่เต็มกับกำไร · ข้อมูลไม่มีต้นทุน = เส้นเดียว', async ({ page }) => {
    const day = (n) => new Date(Date.parse('2026-10-03') - n * 864e5).toISOString().slice(0, 10);
    const hist = Array.from({ length: 364 }, (_, i) => ({ d: day(364 - i), v: 200000 + i * 100, c: i < 350 ? 190000 : 200000, parts: {}, fx: 36.5, n: 8, ts: i }));
    await openHub(page, { init: { 'tanot:invest:networth': hist, 'tanot:invest:ui': { chartRange: '1y' } } });
    await expect(page.locator('#kChange')).toHaveText('1 ปี +฿96,250 (+48.1%)'); // 296,250 − 200,000
    await expect(page.locator('#chartBody .iv-key')).toHaveText('มูลค่าเงินที่ลง +฿84,325'); await expect(page.locator('#chartBody .paid')).toHaveCount(2);
    const lab = () => page.locator('#chartBody text:not(.amt)').allTextContents();
    expect(await lab()).toEqual(['ม.ค. 69', 'เม.ย.', 'ก.ค.', 'ต.ค.']);
    await page.locator('#rangeSeg [data-r="30d"]').click();
    await expect(page.locator('#kChange')).toContainText('30 วัน +฿'); expect(await lab()).toEqual(['3 ก.ย.', '13 ก.ย.', '23 ก.ย.', '3 ต.ค.']);
    await page.locator('#chartBody svg').hover({ position: { x: 5, y: 100 } });
    await expect(page.locator('#chartBody .tip')).toHaveText('3 ก.ย. 2569฿233,400กำไร +฿43,400 (+22.8%)');
    const one = await page.evaluate(() => { const el = document.createElement('div'); el.className = 'iv-chart'; el.style.width = '300px'; document.querySelector('main').appendChild(el);
      window.InvestCore.lineChart(el, [{ t: 0, v: 10 }, { t: 864e5, v: 12 }], { aria: 'x', value: 'a', cost: 'b', gain: 'c' }); return [el.querySelectorAll('.paid').length, el.nextElementSibling.textContent]; });
    expect(one).toEqual([0, '']);
  });

  test('ไม่มี FX → ฿237,850 + ป้าย · ช่วงกราฟจำใน ui.chartRange · เขียน snapshot เดียวกับหน้าวันนี้', async ({ page }) => {
    await openHub(page, { withFx: false, init: { 'tanot:invest:networth': [{ d: '2026-09-10', v: 200000, c: 190000, parts: {}, fx: 36, n: 8, ts: 1 }, { d: '2026-09-25', v: 220000, c: 190000, parts: {}, fx: 36, n: 8, ts: 2 }] } });
    await expect(page.locator('#kValue')).toHaveText('฿237,850');
    await expect(page.locator('[data-i=nofx]')).toBeVisible();
    await expect(row(page, 'AAPL')).toContainText('ไม่มีอัตรา');
    // กราฟ: ค่าเริ่ม 90 วัน = 3 จุด (09-10, 09-25, วันนี้) → มีเส้น · 30 วัน = ตัดแถว 09-10 ออก
    await expect(page.locator('#chartBody polyline')).toHaveCount(1);
    await page.locator('#rangeSeg [data-r="30d"]').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:ui')).chartRange)).toBe('30d');
    await expect(page.locator('#rangeSeg [data-r="30d"]')).toHaveAttribute('aria-pressed', 'true');
    const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:networth')));
    expect(rows.map((r) => r.d)).toEqual(['2026-09-10', '2026-09-25', '2026-10-03']);
    await page.reload(); // จำช่วงที่เลือก
    await expect(page.locator('#rangeSeg [data-r="30d"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('รีเฟรชราคา: ดึง quote ของทุกสินทรัพย์ที่ถือ + FX + ทองไทย ผ่าน /api/proxy แล้วยอดเปลี่ยนตามราคาสด · ไม่ออกโฮสต์อื่น', async ({ page }) => {
    const { hosts, seen, errors } = await openHub(page, {
      proxy: (u) => {
        if (/chart\/PTT\.BK/.test(u)) return { body: yahooChart(5, 40) };       // ราคา ~40.5
        if (/chart\/THB%3DX|chart\/THB=X/.test(u)) return { body: { chart: { result: [{ meta: { regularMarketPrice: 40 }, indicators: { quote: [{ close: [40] }] } }] } } };
        if (/chnwt\.dev/.test(u)) return { body: { response: { update_date: 'x', update_time: 'y', price: { gold_bar: { buy: '50,000.00', sell: '50,100.00' }, gold: { buy: '45,000.00', sell: '45,500.00' } } } } };
        if (/range=5d/.test(u)) return { body: yahooChart(5, 100) };
        return null;
      },
    });
    await page.click('#refreshBtn');
    await expect(page.locator('#refreshBtn')).toBeEnabled();
    await expect.poll(async () => (await row(page, 'PTT').textContent()) || '').toContain('฿12,150');
    // ทองใช้ราคาใหม่: แท่ง 1 × 50,000 + รูปพรรณ 0.5 × 45,000
    const gold = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:cache:gold:th')));
    expect(gold.barSellPrice).toBe(50000);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:fxcache')).rate)).toBe(40);
    expect(seen.some((u) => /chart\/PTT\.BK/.test(u))).toBe(true);
    expect(hosts.filter((h) => !FONT_HOSTS.test(h) && h !== 'api.chnwt.dev' && h !== 'api.alternative.me')).toEqual([]);
    expect(hosts.filter((h) => FORBIDDEN_HOSTS.test(h))).toEqual([]);
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });

  test('ตลาด 3 กลุ่ม: ใช้ราคาแคช/quote · ฟันเฟืองบันทึกคีย์ hub:watch:* เดิม · ลิงก์หุ้นไปหน้าใหม่ ?sym=', async ({ page }) => {
    await openHub(page, { hash: '#find', proxy: (u) => (/range=5d/.test(u) ? { body: yahooChart(5, 100) } : null) });
    await expect(page.locator('#mkGrid-thai .ticker')).toHaveCount(6);
    await expect(page.locator('#mkGrid-commod .ticker b').first()).toHaveText('ทองคำ');
    await expect(page.locator('#mkGrid-thai a.ticker').first()).toHaveAttribute('href', /invest-stock\.html\?sym=(PTT|AOT)#th/);
    await page.locator('.gear-btn[data-group="global"]').click();
    await page.locator('#gearPanel-global .gp-check', { hasText: 'Tesla' }).click();
    await page.locator('#gearPanel-global .gp-save').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:hub:watch:global')));
    expect(saved).toContain('TSLA');
    await expect(page.locator('#mkGrid-global .ticker', { hasText: 'TSLA' })).toHaveCount(1);
    // ข้อมูลเก่าที่ปล่อยไว้ไม่ถูกแตะ
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:hub:history'))).toBeNull();
  });

  test('ข่าว 3 ข่าว + กลัว-โลภ ผ่าน core · คีย์ hub:history เดิมที่มีอยู่ไม่ถูกอ่าน/ลบ', async ({ page }) => {
    const hist = [{ d: '2026-09-01', v: 1234567 }];
    const { errors } = await openHub(page, {
      hash: '#find', init: { 'tanot:invest:hub:history': hist },
      proxy: (u) => {
        if (u.startsWith('https://news.google.com/rss/search')) return { contentType: 'application/xml', body: rssXml([1, 2, 3, 4].map((i) => ({ title: 'ข่าว ' + i, link: 'https://example.com/' + i, pub: 'Fri, 02 Oct 2026 08:00:00 GMT', src: 'S' }))) };
        if (/alternative\.me/.test(u)) return { body: { data: [{ value: '25', value_classification: 'Fear', timestamp: '1' }] } };
        return null;
      },
    });
    await expect(page.locator('#newsBody .newsitem')).toHaveCount(3);
    await expect(page.locator('#fngLabel')).toContainText('กลัว');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:hub:history')))).toEqual(hist);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:networth')).length)).toBe(1); // ไม่ต่อกราฟจาก hub:history
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });

  test('วันนี้บนปก = ผลรวมของแถว = หน้าแรกของเว็บ · ตัวที่ไม่มีราคารายวันเป็น — และบอกจำนวน · สลับกำไร/สัดส่วนจำไว้', async ({ page }) => {
    await openHub(page, { init: { 'tanot:invest:networth': [{ d: '2026-10-02', v: 100000, c: 1, parts: {}, fx: 36, n: 1, ts: 1 }], 'tanot:invest:cache:q:BTC-USD': { ts: NOW, price: 100000, prev: 99000 },
      'tanot:invest:cache:gold:th': { barSellPrice: 42000, jewelrySellPrice: 41000, ts: NOW, prev: { bar: 41900, jewelry: 41000, d: '2026-10-02' } } } });
    // เสาร์: PTT 300 × (34.5 − 32) = 750 (รอบวันศุกร์) · BTC 0.01 × 1,000 × 36.5 = 365 · ทองแท่ง 100 · รูปพรรณ 0 — AAPL ไม่มีราคาปิดก่อนหน้า
    await expect(page.locator('#kDay')).toHaveText('รอบล่าสุด +฿1,215');
    await expect(page.locator('#kDaySub')).toHaveText('ไม่รวม 6 รายการที่ไม่มีราคารายวัน');
    await expect(row(page, 'PTT').locator('.d')).toHaveText('+฿750');
    for (const k of ['AAPL', 'AOT', 'K-RMF', 'LB30']) await expect(row(page, k).locator('.d')).toHaveText('—');
    await page.locator('#colSeg [data-c=pl]').click();
    await expect(row(page, 'PTT').locator('.d')).toHaveText('+฿350 (+3.5%)');
    await expect(row(page, 'LB30').locator('.d')).toHaveText('—');
    await page.locator('#colSeg [data-c=share]').click();
    await page.reload(); await expect(row(page, 'LB30').locator('.d')).toHaveText('33.8%');
    await page.goto('/index.html');
    await expect(page.locator('#investBody [data-i=today]')).toContainText('รอบล่าสุด +฿1,215');
  });

  test('แตะบรรทัด "ไม่รวม n รายการ" → กรอก NAV ทุกกองในกล่องเดียว: บันทึกเฉพาะช่องที่แก้ ยอดพอร์ตเปลี่ยนทันที · ค่าผิดไม่บันทึก', async ({ page }) => {
    const old = { nav: 11, d: '2026-09-01', ts: 5 };
    await openHub(page, { init: { 'tanot:invest:thaifund': [{ fund: 'K-RMF', cat: 'rmf', amt: 10000, nav: 10, units: 1000, ts: 1 }, { fund: 'K-SET50', cat: 'general', amt: 5000, nav: 10, units: 500, ts: 2 }], 'tanot:invest:spfund': [{ cls: 'ปันผล', amt: 1000, nav: 10, units: 100, ts: 3 }], 'tanot:invest:nav': { 'th:K-RMF': old } } });
    const total = () => page.locator('#kValue').textContent().then((s) => Number(s.replace(/[^\d]/g, ''))), before = await total();
    const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:nav')));
    await page.click('#kDaySub'); const dlg = page.locator('#navDlg');
    await expect(dlg.locator('.field label')).toHaveCount(3); await expect(dlg.locator('.field label').last()).toContainText('K-RMF'); // ที่ยังไม่มี NAV ขึ้นก่อน
    await expect(dlg.locator('.disclosure a.iv-row').first()).toBeHidden();
    await dlg.locator('[data-k="th:K-SET50"]').fill('-3'); await page.click('#navSave');
    await expect(page.locator('#navMsg')).toHaveText('NAV ต้องมากกว่า 0'); expect(await store()).toEqual({ 'th:K-RMF': old });
    await dlg.locator('[data-k="th:K-SET50"]').fill('12'); await dlg.locator('[data-k="global:ปันผล"]').fill('15'); await page.click('#navSave');
    await expect(dlg).toBeHidden(); expect(await total()).toBe(before + 1000 + 500);
    const s = await store(); expect(s['th:K-RMF']).toEqual(old); expect(s['th:K-SET50']).toMatchObject({ nav: 12, d: '2026-10-03' }); expect(s['global:ปันผล'].nav).toBe(15);
    await page.goto('/invest-fund.html#th'); await expect(page.locator('[data-nav="K-SET50"]')).toHaveValue('12');
  });

  test('แถบดัชนีกรองชนิด · 4 หมวด: ทุกลิงก์เปิดได้ ปุ่มย้อนกลับใช้ได้', async ({ page }) => {
    const { errors } = await openHub(page);
    await page.locator('#clsIdx [data-idx=gold]').click();
    await expect(page.locator('#assetsBody .iv-row .nm')).toHaveText(['Bitcoin', 'ทองแท่ง', 'ทองรูปพรรณ']);
    await page.locator('#clsIdx [data-idx=all]').click();
    // หน้าเดิมทุกแท็บเข้าถึงได้จากหน้านี้
    const links = await page.locator('main a[href]').evaluateAll((e) => [...new Set(e.map((a) => a.getAttribute('href')))]);
    const plain = links.map((h) => h.replace(/\?go=\w+/, ''));
    for (const u of ['invest-stock.html#th', 'invest-stock.html#us', 'invest-stock.html#scan', 'invest-stock.html#paper', 'invest-fund.html#th', 'invest-fund.html#global', 'invest-gold.html#gold', 'invest-gold.html#markets', 'invest-bitcoin.html', 'invest-gov-bond.html', 'invest-lottery.html#gsb', 'invest-lottery.html#govt', 'invest-trade-journal.html#all', 'invest-news.html', 'invest-business.html']) expect(plain, u).toContain(u);
    for (const [k, id] of [['หาตัวใหม่', 'find'], ['วางแผน', 'plan'], ['บันทึก', 'log']]) {
      await page.locator('.iv-rooms a', { hasText: k }).click();
      await expect(page.locator('#room-' + id)).toBeVisible(); await expect(page.locator('#room-port')).toBeHidden();
      await expect(page.locator('.iv-rooms a.on')).toHaveText(k);
    }
    await page.goBack(); await expect(page.locator('#room-plan')).toBeVisible();
    // ?go= ทุกตัวต้องเจอหัวข้อบนหน้าปลายทาง และหัวข้ออยู่ในจอ
    for (const h of links.filter((x) => /\?go=/.test(x))) {
      await page.goto('/' + h);
      const key = /go=(\w+)/.exec(h)[1], main = page.locator('details[data-plan=main]:has(> summary[data-i18n="' + key + '"]):visible');
      const plan = await main.count(); // หมวดวางแผน: ช่องแรกของเครื่องคิดเลขอยู่จอแรก และไม่มีการ์ดอื่น
      await expect(plan ? main.first().locator('input,select').first() : page.locator('[data-i18n="' + key + '"]:visible').first(), h).toBeInViewport();
      if (plan) expect(await page.locator('main .card:visible').count(), h).toBe(1);
    }
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });

  test('หมวดของหน้าย่อยตามแท็บ: #scan = หาตัวใหม่, #paper = บันทึก, #us/#global/#baac = พอร์ต', async ({ page }) => {
    await prepare(page);
    for (const [u, room, item] of [['invest-stock.html#scan', 'หาตัวใหม่', 'สแกนหุ้น'], ['invest-stock.html#paper', 'บันทึก', 'พอร์ตจำลอง'], ['invest-stock.html#us', 'พอร์ต', 'หุ้น'], ['invest-fund.html#global', 'พอร์ต', 'กองทุน'], ['invest-lottery.html#baac', 'พอร์ต', 'สลากออมทรัพย์'],
      ['invest-lottery.html', 'บันทึก', 'สลากกินแบ่ง'], ['invest-gold.html#markets', 'หาตัวใหม่', 'ค่าเงินและวัตถุดิบ'], ['invest-gold.html?go=dcaTitle#gold', 'วางแผน', 'ออมทอง (DCA)'], ['invest-trade-journal.html#btc', 'บันทึก', 'สมุดเทรด'], ['invest-business.html', 'วางแผน', 'ลงทุนทำธุรกิจ']]) {
      await page.goto('about:blank'); await page.evaluate(() => 0); await page.goto('/' + u); await page.waitForSelector('nav.ome-nav');
      if (u === 'invest-lottery.html') { await page.evaluate(() => localStorage.removeItem('tanot:invest:ui')); await page.reload(); }
      await expect(page.locator('.iv-rooms a.on'), u).toHaveText(room); await expect(page.locator('#ivSubRow a.on'), u).toHaveText(item);
    }
    // สลับแท็บในหน้า → หมวดตามทันที
    await page.goto('/invest-stock.html#th'); await page.click('#goScan');
    await expect(page.locator('.iv-rooms a.on')).toHaveText('หาตัวใหม่');
  });

  test('ไม่มีสินทรัพย์ → empty state · 390px ไม่ล้นแนวนอน', async ({ page }) => {
    const errors = await prepare(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest.html'); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#assetsBody .empty-hint')).toContainText('ยังไม่มีสินทรัพย์ลงทุน');
    await expect(page.locator('#kDay')).toHaveText('ยังไม่มีสินทรัพย์ลงทุน');
    await expect(page.locator('#kValue')).toHaveText('฿0');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});

test.describe('รื้อหน้าลงทุน รอบ 0: บั๊กที่พบตอนสำรวจ', () => {
  test('เปิด #global / #markets ตรงๆ: ชื่อหน้าตรงกับแท็บ', async ({ page }) => {
    await prepare(page);
    for (const [url, h] of [['invest-fund.html#global', /ต่างประเทศ|S&P/], ['invest-gold.html#markets', /ค่าเงิน/]]) {
      await page.goto('/' + url); await page.waitForSelector('nav.ome-nav');
      await expect(page.locator('#pageTitle')).toHaveText(h);
    }
  });
  test('Bitcoin: ทุก data-i18n มีข้อความ ไม่โผล่ชื่อคีย์ ทั้งไทย/อังกฤษ', async ({ page }) => {
    await prepare(page);
    await page.goto('/invest-bitcoin.html'); await page.waitForSelector('nav.ome-nav');
    for (const l of ['th', 'en']) {
      await page.evaluate((x) => /** @type {any} */ (window).OME_LANG.set(x), l);
      expect(await page.locator('[data-i18n]').evaluateAll((e) => e.filter((x) => x.textContent === x.getAttribute('data-i18n')).map((x) => x.textContent))).toEqual([]);
    }
  });
  test('ภาพรวม: แตะหุ้นไปหุ้นตัวนั้น', () => {
    const { data, store } = sample(), p = C.collectPrices(readOf(store), data);
    const href = (k) => C.netWorth(data, p, p.fx, NOW).rows.find((r) => r.key === k).href;
    expect(href('PTT')).toBe('invest-stock.html?sym=PTT#th'); expect(href('AAPL')).toBe('invest-stock.html?sym=AAPL#us');
  });
});

test.describe('วันรับเงิน (รอบ 7)', () => {
  test('known-answer: ดอกเบี้ย คืนเงินต้น ออกรางวัล ถูกรางวัล · ล็อตซ้ำวันเดียวกันรวมแถว', () => {
    const bond = { name: 'LB', purchDate: '2026-01-31', maturity: '2027-01-31', face: 100000, coupon: 3, freq: 2 };
    const lot = { name: 'GSB', purchDate: '2026-01-10', maturity: '2026-03-20', unitPrice: 100, units: 50, drawFreq: '16', results: { '2026-02-16': 150, '2026-01-16': 0 } };
    expect(C.payDates({ govbond: [bond, bond, null], gsblottery: [lot], baaclottery: [] }).map((e) => [e.d, e.kind, e.amount])).toEqual([
      ['2026-01-16', 'draw', null], ['2026-02-16', 'prize', 150], ['2026-03-16', 'draw', null], ['2026-03-20', 'principal', 5000],
      ['2026-07-31', 'coupon', 3000], ['2027-01-31', 'principal', 200000], ['2027-01-31', 'coupon', 3000]]);
    expect(C.payDates({})).toEqual([]);
    expect(C.payDates({ govbond: [{ name: 'X' }], gsblottery: [{}] })).toEqual([]); // แถวไม่ครบ = ข้าม ไม่ล้ม
  });
  test('หน้า: เงินก้อนถัดไป · แตะวันดูเฉพาะวัน · เปลี่ยนเดือน/ปี · สลับภาษา · ไม่เขียนข้อมูลของผู้ใช้', async ({ page }) => {
    const errors = await prepare(page), { data } = sample();
    await page.addInitScript((d) => ['govbond', 'gsblottery'].forEach((k) => localStorage.setItem('tanot:invest:' + k, JSON.stringify(d[k]))), data);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest.html#log'); await page.waitForSelector('nav.ome-nav');
    // LB30: 3% ปีละ 2 งวด ของ 100,000 = 1,500 · งวดถัดไป 1 ม.ค. 2027
    await expect(page.locator('.pay-next b')).toHaveText('฿1,500'); await expect(page.locator('.pay-next')).toContainText('LB30');
    await expect(page.locator('#payMon')).toHaveValue('1'); await expect(page.locator('#payYear')).toHaveValue('2027');
    await expect(page.locator('#payBox .iv-h')).toContainText('฿3,000');
    await expect(page.locator('#payList .iv-row')).toHaveCount(2); // ดอกเบี้ย + ออกรางวัลออมสิน 16 ม.ค.
    await page.click('#payCal [data-d="2027-01-16"]');
    await expect(page.locator('#payCal [data-d="2027-01-16"]')).toBeFocused();
    await expect(page.locator('#payList .iv-row')).toHaveCount(1); await expect(page.locator('#payList')).toContainText('ออกรางวัล');
    await page.click('#payCal [data-d="2027-01-16"]'); await expect(page.locator('#payList .iv-row')).toHaveCount(2);
    await page.click('#payCal [data-mon="-1"]');
    await expect(page.locator('#payMon')).toHaveValue('12'); await expect(page.locator('#payYear')).toHaveValue('2026');
    await page.selectOption('#payYear', '2030'); await page.selectOption('#payMon', '1');
    await expect(page.locator('#payList')).toContainText('฿100,000'); await expect(page.locator('#payList')).toContainText('คืนเงินต้น');
    await page.evaluate(() => /** @type {any} */ (window).OME_LANG.set('en'));
    await expect(page.locator('#payList')).toContainText('Principal back');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:govbond')))).toEqual(data.govbond);
    await page.locator('#payList .iv-row').first().click(); await expect(page.locator('details[data-sched][open]').first()).toBeVisible(); // ลิงก์ตารางดอกเบี้ยเดิม
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });
  test('ลูกเล่น: ยอดนับขึ้นจบที่ค่าจริง · แถบรอ · เครื่องตั้งลดการเคลื่อนไหว = ไม่ขยับเลย', async ({ page }) => {
    await prepare(page); const { data } = sample();
    await page.addInitScript((d) => {
      localStorage.setItem('tanot:invest:govbond', JSON.stringify(d.govbond));
      localStorage.setItem('tanot:invest:thjournal', JSON.stringify([{ sym: 'PTT', en: 30, ex: 33, sh: 100, pl: 300, ts: 3 }]));
      const w = /** @type {any} */ (window), an = Element.prototype.animate; w.__moves = 0;
      Element.prototype.animate = function () { w.__moves++; return an.apply(this, arguments); };
      w.__seen = []; new MutationObserver(() => document.querySelectorAll('.pay-next b,[data-k=plthb]').forEach((e) => w.__seen.push(e.textContent))).observe(document, { childList: true, subtree: true });
    }, data);
    await page.clock.setFixedTime(new Date(NOW));
    const seen = () => page.evaluate(() => [...new Set(/** @type {any} */ (window).__seen)]);
    const pages = [['/invest.html#log', '.pay-next b', '฿1,500'], ['/invest-trade-journal.html#all', '[data-k=plthb]', '+฿300']];
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const [u, sel, v] of pages) { await page.goto(u); await expect(page.locator(sel)).toHaveText(v); await expect.poll(async () => (await seen()).length).toBeGreaterThan(5); expect(await page.locator(sel).textContent()).toBe(v); }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [u, sel, v] of pages) { await page.goto(u); await expect(page.locator(sel)).toHaveText(v); expect(await seen()).toEqual([v]); }
    await page.goto(pages[0][0]); await page.click('#payCal [data-mon="1"]');
    expect(await page.evaluate(() => /** @type {any} */ (window).__moves)).toBe(0);
    // 1 ก.ค. → 1 ม.ค. = 184 วัน ผ่านมาแล้ว 94 (NOW = 3 ต.ค. 2026)
    expect(await page.locator('.pay-bar i').getAttribute('style')).toBe('width:51%');
  });
  test('ไม่มีพันธบัตร/สลาก = บอกว่าว่าง ไม่มีปฏิทิน', async ({ page }) => {
    await prepare(page); await page.goto('/invest.html#log');
    await expect(page.locator('#payBox .empty-hint')).toBeVisible(); await expect(page.locator('#payCal')).toHaveCount(0);
  });
  test('จอ 390: สมุดเทรด/พอร์ตจำลองไม่ต้องเลื่อนตารางข้าง · กำไรมาก่อนจำนวนไม้', async ({ page }) => {
    await prepare(page); await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem('tanot:invest:btcjournal', JSON.stringify([{ en: 60000, ex: 66000, qty: 0.012345, pl: 74.07, ts: 1790000000000 }]));
      localStorage.setItem('tanot:invest:portfolio', JSON.stringify({ cash: 900000, startCash: 1000000, holdings: [{ sym: 'PTT', shares: 1000, avgCost: 30 }], tx: [{ ts: 1700000000000, type: 'sell', sym: 'PTT', shares: 1000, price: 30, amount: 30000, realizedPl: -500 }] }));
    });
    for (const [u, sel] of [['invest-trade-journal.html#all', '#jBox .table-wrap'], ['invest-stock.html#paper', '#holdTable'], ['invest-stock.html#paper', '#txTable']]) {
      await page.goto('/' + u); await page.waitForSelector(sel + ' tbody tr');
      expect(await page.locator(sel).evaluate((e) => { const w = e.closest('.table-wrap'); return w.scrollWidth - w.clientWidth; }), sel).toBeLessThanOrEqual(1);
    }
    await page.goto('/invest-trade-journal.html#all');
    await expect(page.locator('#jStats .kpi-value').first()).toHaveAttribute('data-k', 'plusd');
  });
});

/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 5: สมุดเทรดรวม (ขั้น 5, หัวข้อ 3.3)
   ═══════════════════════════════════════════════════════════════════ */
const JN = {
  'tanot:invest:thjournal': [{ sym: 'PTT', en: 30, ex: 33, sh: 100, pl: 300, ts: 3, extra: 'keep-me' }, { sym: 'AOT', en: 60, ex: 55, sh: 100, pl: -500, ts: 1 }],
  'tanot:invest:globaljournal': [{ sym: 'AAPL', en: 100, ex: 110, sh: 2, pl: 20, ts: 2 }],
  'tanot:invest:btcjournal': [{ en: 60000, ex: 66000, qty: 0.01, pl: 60, ts: 4 }, { en: 70000, ex: 69000, qty: 0.01, pl: -10, ts: 5 }],
};
test.describe('สมุดเทรดรวม', () => {
  async function openJournal(page, hash = '', { fx = false } = {}) {
    const errors = await prepare(page);
    await page.addInitScript(([jn, fx]) => {
      if (localStorage.getItem('__seeded')) return;
      Object.keys(jn).forEach((k) => localStorage.setItem(k, JSON.stringify(jn[k])));
      if (fx) localStorage.setItem('tanot:invest:fxcache', JSON.stringify({ ts: Date.now(), rate: 36.5 }));
      localStorage.setItem('__seeded', '1');
    }, [JN, fx]);
    await page.goto('/invest-trade-journal.html' + hash, { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav');
    return errors;
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);

  test('#all: รวม 5 ไม้ · P/L แยกสกุล · ≈ บาทเมื่อมีอัตรา · แท็บเดี่ยว: สถิติในสกุลของตลาดนั้น + คาดหวัง/ไม้', async ({ page }) => {
    const errors = await openJournal(page, '', { fx: true });
    await expect(page.locator('#jBox tbody tr')).toHaveCount(5);
    await expect(page.locator('[data-k=n]')).toHaveText('5');
    await expect(page.locator('[data-k=win]')).toHaveText('60%'); // 3 ชนะ (300, 20, 60) จาก 5
    await expect(page.locator('[data-k=plthb]')).toHaveText('−฿200');
    await expect(page.locator('[data-k=plusd]')).toHaveText('+$70');
    await expect(page.locator('[data-k=approx]')).toContainText('฿2,355'); // −200 + 70 × 36.5
    await page.locator('#jTabs [data-tab="th"]').click();
    await expect(page).toHaveURL(/#th$/);
    await expect(page.locator('#jBox tbody tr')).toHaveCount(2);
    await expect(page.locator('[data-k=pl]')).toHaveText('−฿200');
    await expect(page.locator('[data-k=exp]')).toContainText('−฿100'); // 0.5×300 − 0.5×500
    await page.locator('#jTabs [data-tab="btc"]').click();
    await expect(page.locator('#jBox tbody tr')).toHaveCount(2);
    await expect(page.locator('#jBox tbody tr').first()).toContainText('BTC');
    await expect(page.locator('[data-k=pl]')).toHaveText('+$50');
    expect(errors).toEqual([]);
  });

  test('ไม่มีอัตรา USD/THB → ไม่แสดงบรรทัดรวมเป็นบาท', async ({ page }) => {
    await openJournal(page);
    await expect(page.locator('[data-k=plusd]')).toBeVisible();
    await expect(page.locator('[data-k=approx]')).toHaveCount(0);
  });

  test('เพิ่มไม้แต่ละตลาด: เขียนรูปแบบเดิมของคีย์นั้นตรงตัว · แถวเดิมไม่ถูกแตะ (ฟิลด์แปลกปลอมคงอยู่) · BTC ไม่มี sym', async ({ page }) => {
    await openJournal(page, '#all');
    await page.click('#jForm summary');
    const add = async (market, sym, en, ex, qty) => {
      await page.selectOption('#jMarket', market);
      if (sym) await page.fill('#jSym', sym);
      await page.fill('#jEntry', en); await page.fill('#jExit', ex); await page.fill('#jQty', qty);
      await page.click('#jAdd');
    };
    await add('th', 'ptt', '34', '36', '300');
    await add('us', 'msft', '400', '390', '2');
    await add('btc', '', '60000', '63000', '0.5');
    const th = await get(page, 'tanot:invest:thjournal'), us = await get(page, 'tanot:invest:globaljournal'), btc = await get(page, 'tanot:invest:btcjournal');
    expect(th.slice(0, 2)).toEqual(JN['tanot:invest:thjournal']);
    expect(us.slice(0, 1)).toEqual(JN['tanot:invest:globaljournal']);
    expect(btc.slice(0, 2)).toEqual(JN['tanot:invest:btcjournal']);
    expect(Object.keys(th[2]).sort()).toEqual(['en', 'ex', 'pl', 'sh', 'sym', 'ts']);
    expect(th[2]).toMatchObject({ sym: 'PTT', en: 34, ex: 36, sh: 300, pl: 600 });
    expect(Object.keys(us[1]).sort()).toEqual(['en', 'ex', 'pl', 'sh', 'sym', 'ts']);
    expect(us[1]).toMatchObject({ sym: 'MSFT', pl: -20 });
    expect(Object.keys(btc[2]).sort()).toEqual(['en', 'ex', 'pl', 'qty', 'ts']); // ไม่มี sym
    expect(btc[2]).toMatchObject({ en: 60000, ex: 63000, qty: 0.5, pl: 1500 });
    for (const r of [th[2], us[1], btc[2]]) expect(Number.isInteger(r.ts) && r.ts > 1e12).toBe(true);
    await expect(page.locator('#jBox tbody tr')).toHaveCount(8);
  });

  test('ฟอร์ม: ค่าเริ่ม = แท็บที่เปิด (#all → หุ้นไทย) · BTC ซ่อนช่องชื่อ · ข้อมูลไม่ครบ = ไม่บันทึก', async ({ page }) => {
    await openJournal(page, '#us');
    await expect(page.locator('#jMarket')).toHaveValue('us');
    await page.goto('/invest-trade-journal.html#btc');
    await expect(page.locator('#jMarket')).toHaveValue('btc'); await expect(page.locator('#jSymField')).toHaveCSS('display', 'none');
    await page.goto('/invest-trade-journal.html#all');
    await expect(page.locator('#jMarket')).toHaveValue('th');
    await page.click('#jForm summary'); await page.fill('#jEntry', '10');
    await page.click('#jAdd');
    await expect(page.locator('dialog.dialog')).toBeVisible();
    await page.locator('dialog.dialog .btn').click();
    expect((await get(page, 'tanot:invest:thjournal')).length).toBe(2);
  });

  test('ลบด้วย ts ในคีย์ต้นทาง: แถวที่โผล่จากอีกเครื่องระหว่างนั้นไม่ถูกลบผิดแถว · ไม่มีปุ่ม Drive', async ({ page }) => {
    await openJournal(page);
    await expect(page.locator('#driveConnectBtn')).toHaveCount(0);
    // อีกเครื่องเพิ่มไม้ใหม่เข้าคีย์เดียวกัน "หลังจากหน้านี้วาดแล้ว" (ลำดับแถวในหน่วยความจำของหน้าเก่าเลื่อน)
    await page.evaluate(() => {
      const k = 'tanot:invest:thjournal', a = JSON.parse(localStorage.getItem(k));
      a.unshift({ sym: 'NEW', en: 1, ex: 2, sh: 1, pl: 1, ts: 99 });
      localStorage.setItem(k, JSON.stringify(a));
    });
    await page.locator('#jBox tbody tr[data-ts="1"] .jdel').click(); // ลบ AOT (ts 1)
    const th = await get(page, 'tanot:invest:thjournal');
    expect(th.map((r) => r.ts)).toEqual([99, 3]);
    expect(th[1].extra).toBe('keep-me');
    // ลบแถวใน us ไม่กระทบ th
    await page.locator('#jBox tbody tr[data-key="globaljournal"] .jdel').click();
    expect(await get(page, 'tanot:invest:globaljournal')).toEqual([]);
    expect((await get(page, 'tanot:invest:thjournal')).length).toBe(2);
  });
});

test.describe('สมุดเทรด ซิงก์ 2 เครื่อง', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get('http://localhost:8138/__reset'); });
  test('A ลบไม้ (ตาม ts) ขณะ B เพิ่มไม้ใหม่ → ทั้งสองเครื่องได้ผลเดียวกัน และแถวที่ลบไม่กลับมา', async ({ browser }) => {
    const SRV = 'http://localhost:8138';
    const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
    const store = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);
    async function dev(nowMs) {
      const ctx = await browser.newContext({ baseURL: SRV });
      const page = await ctx.newPage();
      const errors = await prepare(page);
      await page.addInitScript((jn) => {
        window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
        if (localStorage.getItem('__seeded')) return;
        Object.keys(jn).forEach((k) => localStorage.setItem(k, JSON.stringify(jn[k])));
        localStorage.setItem('__seeded', '1');
      }, JN);
      await page.clock.setFixedTime(new Date(nowMs));
      await page.goto('/invest-trade-journal.html'); await page.waitForSelector('nav.ome-nav');
      return { ctx, page, errors };
    }
    const A = await dev(NOW), B = await dev(NOW);
    for (let i = 0; i < 2; i++) { await sync(A.page); await sync(B.page); }
    // A ลบ AOT (ts 1) ที่เวลาหลังสุด · B เพิ่มไม้ BTC ใหม่ผ่าน UI
    await A.page.clock.setFixedTime(new Date(NOW + 120000));
    await A.page.locator('#jBox tbody tr[data-ts="1"] .jdel').click();
    await B.page.clock.setFixedTime(new Date(NOW + 60000));
    await B.page.click('#jForm summary'); await B.page.selectOption('#jMarket', 'btc');
    await B.page.fill('#jEntry', '100'); await B.page.fill('#jExit', '110'); await B.page.fill('#jQty', '2');
    await B.page.click('#jAdd');
    for (let i = 0; i < 3; i++) { await sync(A.page); await sync(B.page); }
    for (const d of [A, B]) {
      expect((await store(d.page, 'tanot:invest:thjournal')).map((r) => r.ts)).toEqual([3]);
      const btc = await store(d.page, 'tanot:invest:btcjournal');
      expect(btc.length).toBe(3); expect(btc.map((r) => r.pl)).toContain(20);
      await expect(d.page.locator('#jBox tbody tr')).toHaveCount(5); // วาดใหม่เองโดยไม่ต้องรีโหลด: th 1 + us 1 + btc 3
    }
    for (const d of [A, B]) expect(d.errors).toEqual([]);
    await A.ctx.close(); await B.ctx.close();
  });
});

test('InvestCalc เวลาตลาด: วันซื้อขายตามเขตเวลาตลาด · DST สหรัฐฯ · มีการซื้อขายหลังดึงหรือไม่', () => {
  const at = (s) => Date.parse(s);
  expect([C.usDst(at('2026-03-08T06:59:00Z')), C.usDst(at('2026-03-08T07:00:00Z')), C.usDst(at('2026-11-01T05:59:00Z')), C.usDst(at('2026-11-01T06:00:00Z'))]).toEqual([false, true, true, false]);
  expect(C.exDay('PTT.BK', at('2026-10-01T18:00:00Z'))).toBe('2026-10-02');
  expect(C.exDay('AAPL', at('2026-10-02T03:00:00Z'))).toBe('2026-10-01');
  expect(C.marketOpen('PTT.BK', at('2026-10-02T03:00:00Z'))).toBe(true); expect(C.marketOpen('PTT.BK', at('2026-10-03T03:00:00Z'))).toBe(false);
  expect(C.marketOpen('AAPL', at('2026-10-02T13:30:00Z'))).toBe(true); expect(C.marketOpen('AAPL', at('2026-10-02T13:29:00Z'))).toBe(false);
  expect(C.marketOpen('AAPL', at('2026-12-01T13:30:00Z'))).toBe(false); expect(C.marketOpen('AAPL', at('2026-12-01T14:30:00Z'))).toBe(true);
  // ดึงระหว่างวันศุกร์ → เย็นศุกร์ต้องดึงใหม่ · ดึงหลังปิดศุกร์ → เสาร์/อาทิตย์/ก่อนเปิดจันทร์ไม่ต้อง · จันทร์เปิดแล้วต้อง
  expect(C.tradedSince('PTT.BK', at('2026-10-02T05:00:00Z'), at('2026-10-02T12:00:00Z'))).toBe(true);
  for (const now of ['2026-10-03T03:00:00Z', '2026-10-04T12:00:00Z', '2026-10-05T02:00:00Z']) expect(C.tradedSince('PTT.BK', at('2026-10-02T11:00:00Z'), at(now)), now).toBe(false);
  expect(C.tradedSince('PTT.BK', at('2026-10-02T11:00:00Z'), at('2026-10-05T03:30:00Z'))).toBe(true);
});
test('InvestCalc.parseQuoteLite: ไม่มี previousClose → ปิดวันก่อนจากแท่ง ไม่ใช่ chartPreviousClose ของ 5 วันก่อน', () => {
  const T = (d) => Date.parse(d + 'T03:00:00Z') / 1000;
  const j = (close, mt) => ({ chart: { result: [{ meta: { regularMarketPrice: 34, chartPreviousClose: 28, regularMarketTime: mt }, timestamp: ['2026-09-30', '2026-10-01', '2026-10-02'].map(T), indicators: { quote: [{ close }] } }] } });
  expect(C.parseQuoteLite(j([31, 33, 34], T('2026-10-02')))).toMatchObject({ price: 34, prev: 33, mt: T('2026-10-02') * 1000 });
  expect(C.parseQuoteLite(j([31, 33, null], T('2026-10-02'))).prev).toBe(33); // แท่งวันนี้ยังว่าง
  expect(C.parseQuoteLite(j([null, null, null], T('2026-10-02'))).prev).toBe(28);
});
test('InvestCalc.stockBook: ยอดตรงกับ netWorth · แยกสกุล · ไม่มีต้นทุน/ไม่มีอัตรา/ราคาเก่า ไม่ถูกแต่งเป็นกำไร', () => {
  const day = (p, prev, d, ts) => ({ price: p, ts: ts == null ? NOW - 3600000 : ts, src: 'market', prev, day: d });
  const data = { thstock: [{ sym: 'PTT', shares: 200, cost: 32, ts: 1 }, { sym: 'PTT', shares: 100, cost: 35, ts: 2 }, { sym: 'NOC', shares: 10, ts: 3 }], globalstock: [{ sym: 'AAPL', shares: 3, cost: 150, ts: 4 }] };
  const prices = (fx) => ({ quotes: { 'PTT.BK': day(34, 33, '2026-10-02'), 'NOC.BK': day(100, 100, '2026-10-02'), AAPL: day(200, 198, '2026-10-02') }, nav: {}, fx, fxTs: NOW });
  const b = C.stockBook(data, prices(36), NOW), nw = C.netWorth(data, prices(36), 36, NOW);
  expect(b.total).toBe(10200 + 1000 + 21600); expect(b.total).toBe(nw.total); expect(b.pl).toBe(nw.pl);
  expect(b.pl).toBe(300 + 5400); expect(b.plPct).toBeCloseTo(5700 / (9900 + 16200) * 100, 9);
  expect(b.rows.map((r) => r.sym)).toEqual(['AAPL', 'PTT', 'NOC']);
  expect(b.rows[1]).toMatchObject({ qty: 300, avg: 33, pl: 300, dayPl: 300, ccy: 'THB' }); expect(b.rows[2]).toMatchObject({ avg: null, pl: null, plPct: null });
  expect(b.day).toMatchObject({ pl: 300 + 216, n: 3, when: '2026-10-02' });
  expect(b.markets.us).toMatchObject({ value: 600, pl: 150, ccy: 'USD' });
  const n = C.stockBook(data, prices(null), NOW);
  expect(n).toMatchObject({ total: 11200, missingFx: true }); expect(n.rows.find((r) => r.sym === 'AAPL')).toMatchObject({ valueThb: null, value: 600, pl: 150 });
  // ราคาค้างจากวันพุธ (มีการซื้อขายหลังจากนั้น) = ไม่นับในกำไรวันล่าสุด
  const old = prices(36); old.quotes['PTT.BK'] = day(34, 33, '2026-09-30', Date.parse('2026-09-30T05:00:00Z'));
  expect(C.stockBook(data, old, NOW)).toMatchObject({ total: b.total, day: { pl: 216, n: 2 } });
  expect(C.stockBook({ thstock: [], globalstock: [] }, prices(36), NOW)).toMatchObject({ rows: [], total: 0, day: null, plPct: null });
});
test('InvestCalc.dayBook: วันนี้ของทุกชนิด · ไม่มีราคารายวัน = null ไม่ใช่ 0 · ซื้อวันนี้ใช้ราคาซื้อ', () => {
  const NOW2 = Date.parse('2026-10-02T09:00:00Z'); // ศุกร์ 16:00 ไทย (ตลาดไทยเปิด, นิวยอร์กยังไม่เปิด = รอบล่าสุดคือพฤหัส)
  const T = (s) => Date.parse(s);
  const data = {
    thstock: [{ sym: 'PTT', shares: 200, cost: 30, ts: 1 }, { sym: 'PTT', shares: 100, cost: 34.2, ts: T('2026-10-02T04:00:00Z') }, { sym: 'AOT', shares: 100, cost: 20, ts: T('2026-10-02T04:00:00Z') }, { sym: 'OLD', shares: 10, cost: 5, ts: 1 }, { sym: 'MAN', shares: 10, cost: 5, cur: 6, ts: 1 }],
    globalstock: [{ sym: 'AAPL', shares: 2, cost: 150, ts: 1 }], btc: [{ qty: 0.01, cost: 60000, ts: 1 }],
    gold: [{ type: 'bar', unit: 'baht', amt: 40000, weight: 1, ts: 1 }, { type: 'bar', unit: 'baht', amt: 42100, weight: 1, ts: T('2026-10-02T03:00:00Z') }, { type: 'jewelry', unit: 'gram', amt: 21000, weight: 7.58, ts: 1 }],
    thaifund: [{ fund: 'K', amt: 100, units: 10, ts: 1 }], govbond: [{ name: 'LB', maturity: '2030-01-01', face: 1000, ts: 1 }],
  };
  const q = (price, prev, ts) => ({ price, prev, ts });
  const store = { 'tanot:invest:fxcache': { ts: NOW2, rate: 36 }, 'tanot:invest:cache:q:PTT.BK': q(35, 34, NOW2), 'tanot:invest:cache:q:AOT.BK': q(60, 61, NOW2),
    'tanot:invest:cache:q:OLD.BK': q(9, 8, T('2026-09-20T04:00:00Z')), 'tanot:invest:cache:q:AAPL': q(200, 198, NOW2), 'tanot:invest:cache:q:BTC-USD': q(100000, 99000, NOW2),
    'tanot:invest:cache:gold:th': { barSellPrice: 42000, jewelrySellPrice: 41000, ts: NOW2, prev: { bar: 41900, jewelry: 40800, d: '2026-10-01' } } };
  const run = (st, now = NOW2) => { const p = C.collectPrices(readOf(st), data), nw = C.netWorth(data, p, p.fx, now); return { nw, d: C.dayBook(data, p, nw, now) }; };
  const { nw, d } = run(store), at = (r, k) => r.d.rows[r.nw.rows.findIndex((x) => x.key === k)];
  const g = (k) => at({ nw, d }, k);
  near2(g('PTT').pl, 200 * 1 + 100 * 0.8);   // ล็อตเก่าเทียบปิด 34 · ล็อตวันนี้เทียบราคาซื้อ 34.2
  near2(g('AOT').pl, -100);                  // บันทึกวันนี้แต่ทุน 20 (ห่างเกิน 30%) = ลงย้อนหลัง → เทียบปิด 61 ไม่ใช่กำไร 4,000
  near2(g('AAPL').pl, 2 * 2 * 36); expect(g('AAPL').day).toBe('2026-10-01');
  near2(g('BTC').pl, 0.01 * 1000 * 36);
  near2(g('bar').pl, 100 - 100);             // เก่า +100 · ซื้อวันนี้ 42,100 ขายคืนได้ 42,000 = −100
  near2(g('jewelry').pl, 0.5 * 200);
  for (const k of ['OLD', 'MAN', 'K', 'LB']) expect(g(k), k).toBeNull();
  near2(d.pl, 280 - 100 + 144 + 360 + 0 + 100); expect([d.n, d.un, d.when]).toEqual([6, 4, 'mixed']);
  near2(d.pct, d.pl / (200 * 34 + 100 * 34.2 + 6100 + 2 * 198 * 36 + 990 * 36 + 41900 + 42100 + 20400) * 100);
  // ไม่มีอัตราแลกเปลี่ยน / ไม่มีราคาทองวันก่อน / ราคาทองวันก่อนเก่าเกินวัน = ไม่นับ
  const s2 = { ...store, 'tanot:invest:fxcache': null, 'tanot:invest:cache:gold:th': { ...store['tanot:invest:cache:gold:th'], prev: { bar: 1, jewelry: 1, d: '2026-09-28' } } };
  const r2 = run(s2); for (const k of ['AAPL', 'BTC', 'bar', 'jewelry']) expect(at(r2, k), k).toBeNull();
  expect(r2.d.when).toBe('today'); near2(r2.d.pl, 180);
  // ไม่มีตัวไหนมีราคารายวันเลย = null
  expect(run({}).d).toMatchObject({ n: 0, pl: null, pct: null, when: null });
  // จันทร์เทียบเสาร์ได้ แต่อังคารเทียบอาทิตย์-1 ไม่ได้
  const mon = T('2026-10-05T04:00:00Z'), gm = (d0) => ({ 'tanot:invest:cache:gold:th': { barSellPrice: 42000, jewelrySellPrice: 41000, ts: mon, prev: { bar: 41900, jewelry: 40800, d: d0 } } });
  near2(at(run(gm('2026-10-03'), mon), 'jewelry').pl, 100); expect(at(run(gm('2026-10-02'), mon), 'jewelry')).toBeNull();
  // goldPrev: วันใหม่ = เลื่อนราคาเดิมไปเป็นวันก่อน · วันเดิม = คงของเดิม
  const c1 = { barSellPrice: 1, jewelrySellPrice: 2, ts: NOW2 - 86400000 };
  expect(C.goldPrev(c1, NOW2)).toEqual({ bar: 1, jewelry: 2, d: '2026-10-01' }); expect(C.goldPrev({ ...c1, ts: NOW2 - 1000, prev: { d: 'x' } }, NOW2)).toEqual({ d: 'x' }); expect(C.goldPrev(null, NOW2)).toBeNull();
});

test('InvestCalc.closes5: 5 ราคาปิดท้ายจากแคชตัวที่ใหม่กว่า · ไม่มีข้อมูล = ว่าง', () => {
  const m = { [C.quoteKey('PTT.BK')]: { ts: 2, spark: [1, null, 2, 3] }, [C.seriesKey('PTT.BK')]: { ts: 1, c: [9, 9] }, [C.seriesKey('AAPL')]: { ts: 1, c: [1, 2, 3, 4, 5, 6, 7] } };
  const read = (k) => m[k] || null;
  expect(C.closes5(read, 'PTT.BK')).toEqual([1, 2, 3]); expect(C.closes5(read, 'AAPL')).toEqual([3, 4, 5, 6, 7]); expect(C.closes5(read, 'X')).toEqual([]);
});
test('InvestCalc.stockWatch: เฉพาะหุ้น ไม่ซ้ำ ไม่รวมตัวที่ถือ', () => {
  expect(C.stockWatch(['SET', 'ptt', 'TOP', 'top', 'BTC-USD', 'GC=F', '^GSPC', 'DX-Y.NYB', 'BRK-B', ''], ['PTT', undefined])).toEqual(['TOP', 'BRK-B']);
  expect(C.stockWatch(null)).toEqual([]);
});

/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 6: หน้าหุ้น #th / #us (ขั้น 6) + หน้า redirect
   ═══════════════════════════════════════════════════════════════════ */
/** หน้า redirect → [ปลายทางพร้อม hash] (ขยายทุกขั้นที่หน้าเดิมกลายเป็น stub) */
const STUBS = {
  'invest-thai-stock.html': 'invest-stock.html#th',
  'invest-global-stock.html': 'invest-stock.html#us',
  'invest-set50-scanner.html': 'invest-stock.html#scan',
  'invest-portfolio.html': 'invest-stock.html#paper',
  'invest-thai-fund.html': 'invest-fund.html#th',
  'invest-global-fund.html': 'invest-fund.html#global',
  'invest-commodities.html': 'invest-gold.html#markets',
  'invest-gsb-lottery.html': 'invest-lottery.html#gsb',
  'invest-baac-lottery.html': 'invest-lottery.html#baac',
};
test.describe('หน้า redirect ของ URL เดิม', () => {
  for (const [from, to] of Object.entries(STUBS)) {
    test(from + ' → ' + to + ' (ส่ง ?sym= ต่อ · มี meta refresh · ปลายทางอยู่ใน PRECACHE)', async ({ page }) => {
      const errors = await prepare(page);
      await page.goto('/' + from + '?sym=PTT');
      await page.waitForURL(new RegExp(to.split('#')[0].replace('.', '\\.') + '\\?sym=PTT#' + to.split('#')[1] + '$'));
      await page.waitForSelector('nav.ome-nav');
      const meta = await page.evaluate(async (f) => { const h = await (await fetch('/' + f)).text(); return /http-equiv="refresh" content="0; url=([^"]+)"/.exec(h)[1]; }, from);
      expect(meta).toBe(to);
      const sw = require('fs').readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
      expect(sw).toContain("'./" + from + "'"); expect(sw).toContain("'./" + to.split('#')[0] + "'");
      expect(errors.filter((e) => !/Failed to load resource|ERR_/.test(e))).toEqual([]);
    });
  }
  test('invest-thai-stock.html?sym=PTT → ช่องสัญลักษณ์เป็น PTT บนแท็บหุ้นไทย', async ({ page }) => {
    await prepare(page);
    await mockProxy(page, (u) => (/range=1y/.test(u) ? { body: yahooChart(60, 30) } : null));
    await page.goto('/invest-thai-stock.html?sym=PTT');
    await expect(page.locator('#sym')).toHaveValue('PTT');
    await expect(page.locator('#ivSubRow a.on')).toHaveText('หุ้น'); await expect(page.locator('#stockTabs')).toBeHidden();
  });
});

test.describe('หน้าหุ้น invest-stock.html', () => {
  const TH = [{ sym: 'PTT', shares: 200, cost: 32, ts: 1, cur: 33, extra: 'keep' }, { sym: 'AOT', shares: 500, cost: 60, ts: 3 }];
  const US = [{ sym: 'AAPL', shares: 3, cost: 150, ts: 4 }];
  async function openStock(page, hash = '#th', { proxy, ai = false, init } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    const seen = await mockProxy(page, proxy || ((u) => {
      if (/range=1y/.test(u)) return { body: yahooChart(120, /AAPL/.test(u) ? 150 : 32) };
      if (/THB%3DX|THB=X/.test(u)) return { body: { chart: { result: [{ meta: { regularMarketPrice: 36 }, indicators: { quote: [{ close: [36] }] } }] } } };
      if (u.startsWith('https://news.google.com/rss/search')) return { contentType: 'application/xml', body: rssXml([{ title: 'ข่าวหุ้น', link: 'https://example.com/n', pub: 'Fri, 02 Oct 2026 08:00:00 GMT', src: 'S' }]) };
      return null;
    }));
    await page.addInitScript(([th, us, ai, init]) => {
      window.__workers = 0;
      window.Worker = function () { window.__workers++; throw new Error('no worker'); };
      if (ai) window.TANOT_AI = { enabled: true };
      if (localStorage.getItem('__seeded')) return;
      localStorage.setItem('tanot:invest:thstock', JSON.stringify(th)); localStorage.setItem('tanot:invest:globalstock', JSON.stringify(us));
      Object.keys(init || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(init[k])));
      localStorage.setItem('__seeded', '1');
    }, [TH, US, ai, init]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-stock.html' + hash);
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts, seen };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
  const openTools = (page) => page.evaluate(() => document.querySelectorAll('#toolsCard details').forEach((d) => { d.open = true; }));
  const row = (page, sym) => page.locator(`#holdRows [data-sym="${sym}"]`);
  async function fetchSym(page, sym) { await page.fill('#sym', sym); await page.click('#fetchBtn'); await page.waitForSelector('#shead[style*="flex"]'); await expect(page.locator('#chartCard')).toBeVisible(); }

  test('#th: ดึงราคา → หัวหุ้น/ไฟจราจร/กราฟ/รายละเอียด/ข่าว · คุมเงินแบบล็อต 100 + ค่าคอมขั้นต่ำ · เช็กลิสต์', async ({ page }) => {
    const { errors, hosts, seen } = await openStock(page);
    await expect(page.locator('#ivSubRow a.on')).toHaveText('หุ้น'); await expect(page.locator('#stockTabs')).toBeHidden();
    await fetchSym(page, 'ptt');
    await expect(page).toHaveURL(/\?sym=PTT#th$/);
    await openTools(page);
    await expect(page.locator('#commMinField')).toBeVisible();
    await expect(page.locator('#stkName')).toContainText('ปตท.');
    await expect(page.locator('#verdictTxt')).not.toHaveText('สัญญาณ —');
    expect(seen.some((u) => /chart\/PTT\.BK/.test(decodeURIComponent(u)) || /PTT\.BK/.test(u))).toBe(true);
    await expect(page.locator('#detailsBox')).toBeVisible();
    await expect(page.locator('#stockNewsCard')).toBeVisible();
    await expect(page.locator('#stockNewsBlock .news-list li')).toHaveCount(1);
    await expect(page.locator('#stockNewsBlock .news-date')).toContainText('S · '); // แหล่งข่าว · เวลา
    const key = await page.evaluate(() => Object.keys(localStorage).filter((k) => /^tanot:invest:cache:PTT$/.test(k)));
    expect(key).toEqual(['tanot:invest:cache:PTT']);
    await page.fill('#capital', '100000'); await page.fill('#riskPct', '2'); await page.fill('#entry', '35'); await page.fill('#stop', '33');
    await page.click('#calcBtn');
    // 100000×2% = 2000 / 2 = 1000 หุ้น → ล็อต 100 พอดี · ค่าคอม max(35000×0.157%, 50) = 54.95 ต่อขา
    await expect(page.locator('#riskHeadline')).toContainText('1,000 หุ้น');
    await expect(page.locator('#riskHeadline')).toContainText('10 ล็อต');
    await expect(page.locator('#riskKv')).toContainText('ค่าคอมฯ');
    await page.click('#checkBtn');
    await expect(page.locator('#chkList li')).toHaveCount(6);
    await expect(page.locator('#checkVerdict')).toBeVisible();
    expect(hosts.filter((h) => !FONT_HOSTS.test(h) && h !== 'api.chnwt.dev' && h !== 'api.alternative.me')).toEqual([]);
    expect(hosts.filter((h) => FORBIDDEN_HOSTS.test(h))).toEqual([]);
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });

  test('#us: USD · ไม่ปัดล็อต · ไม่มีช่องค่าคอมขั้นต่ำ · แปลงบาท ≈ ฿ ตามอัตรา · พอร์ตใช้คีย์ globalstock', async ({ page }) => {
    const { errors } = await openStock(page, '#us');
    await expect(page.locator('#ivSubRow a.on')).toHaveText('หุ้น'); await expect(page.locator('#stockTabs')).toBeHidden(); // #us อยู่ใต้แท็บ "หุ้นของฉัน"
    await expect(page.locator('#mktSeg [data-mkt="us"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#sym')).toHaveAttribute('placeholder', 'AAPL');
    await expect(page.locator('#capital')).toHaveValue('10000');
    await fetchSym(page, 'AAPL');
    await page.locator('#calcBox summary').click();
    await expect(page.locator('#commMinField')).toBeHidden();
    expect(await page.evaluate(() => Object.keys(localStorage).includes('tanot:invest:cache:us:AAPL'))).toBe(true);
    await page.locator('#fxBox summary').click();
    await page.fill('#fxRate', '36'); await page.check('#fxShowChk');
    await page.fill('#capital', '10000'); await page.fill('#riskPct', '1'); await page.fill('#entry', '150'); await page.fill('#stop', '145'); await page.fill('#comm', '0.2');
    await page.click('#calcBtn');
    // 10000×1% = 100 / 5 = 20 หุ้น · ใช้เงิน $3,000 ≈ ฿108,000
    await expect(page.locator('#riskHeadline')).toContainText('20 หุ้น');
    await expect(page.locator('#riskHeadline')).toContainText('$3,000');
    await expect(page.locator('#riskHeadline .fx-sub')).toContainText('฿108,000');
    // ที่ถืออยู่ของ AAPL = ล็อตเดียวจากคีย์ globalstock เป็นดอลลาร์
    await expect(page.locator('#pfBox [data-ts]')).toHaveCount(1); await expect(page.locator('#pfBox .pf-del')).toHaveCount(1);
    await expect(page.locator('#heldStrip')).toContainText('$150.00');
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });

  test('พอร์ต: เพิ่ม/ลบ ใช้คีย์เดิมรูปแบบเดิม · ลบด้วย ts ไม่ลบผิดแถวเมื่อมีแถวใหม่โผล่ · บันทึกจากผลคำนวณขนาดไม้', async ({ page }) => {
    await openStock(page, '#th');
    await expect(page.locator('#holdRows .stock-row')).toHaveCount(3); // รวมสองตลาด
    await page.click('#pfOpen');
    await expect(page.locator('#buyDlg [data-kind]')).toHaveCount(2); await page.click('#buyDlg [data-kind=stockUs]'); // หน้าหุ้นให้เลือกเฉพาะหุ้น
    await page.click('#buySave'); await expect(page.locator('#buyMsg')).not.toBeEmpty(); // ยังไม่กรอก = เตือนในกล่อง ไม่ปิด
    await fillBuy(page, { sym: 'scb.bk', qty: 100, price: 110.5 }); await page.click('#buySave'); // .BK ในช่องหุ้นนอก = หุ้นไทย
    await expect(page.locator('#buyDlg')).toBeHidden(); await expect(row(page, 'SCB')).toBeVisible();
    let th = await get(page, 'tanot:invest:thstock');
    expect(th.slice(0, 2)).toEqual(TH);
    expect(Object.keys(th[2]).sort()).toEqual(['cost', 'shares', 'sym', 'ts']);
    expect(th[2]).toMatchObject({ sym: 'SCB', shares: 100, cost: 110.5 });
    // อีกเครื่องเพิ่มแถวเข้าคีย์ระหว่างนั้น แล้วลบ PTT (ts 1) → ต้องลบถูกแถว
    await row(page, 'PTT').click();
    await expect(page.locator('#chartCard')).toBeVisible();
    await page.evaluate(() => { const k = 'tanot:invest:thstock', a = JSON.parse(localStorage.getItem(k)); a.unshift({ sym: 'NEW', shares: 1, cost: 1, ts: 99 }); localStorage.setItem(k, JSON.stringify(a)); });
    await page.click('#lotBox summary'); await page.locator('#pfBox [data-ts="1"] .pf-del').click();
    await page.locator('dialog[open] .btn.danger').click();
    await expect(page.locator('#heldCard')).toBeHidden();
    th = await get(page, 'tanot:invest:thstock');
    expect(th.map((r) => r.sym)).toEqual(['NEW', 'AOT', 'SCB']);
    // บันทึกจากผลคุมเงินเข้าพอร์ต
    await page.locator('#calcBox summary').click();
    await page.fill('#entry', '35'); await page.fill('#stop', '33'); await page.click('#calcBtn'); await page.click('#saveBtn');
    th = await get(page, 'tanot:invest:thstock');
    expect(th[th.length - 1]).toMatchObject({ sym: 'PTT', shares: 1000, cost: 35 });
    await expect(page.locator('#heldCard')).toBeVisible();
    for (const sel of ['#jBox', '#jAdd', '#driveConnectBtn', '#eBtn', '#eResult']) await expect(page.locator(sel)).toHaveCount(0);
    await expect(page.locator('#journalLink')).toHaveAttribute('href', 'invest-trade-journal.html#th');
  });

  test('ควรขาย? ของหุ้นที่ถือ: ดึงซีรีส์ → คำตัดสิน + ระดับราคา + ข้อมูลบริษัท(ไทย) · อัปเดต cur คงฟิลด์อื่น', async ({ page }) => {
    await openStock(page, '?sym=PTT#th');
    await expect(page.locator('#chartCard')).toBeVisible();
    await page.click('#sellCheckBtn');
    await expect(page.locator('#sellBox .sell-verdict')).toBeVisible();
    await expect(page.locator('#sellBox .sell-levels li')).toHaveCount(4);
    await expect(page.locator('#stkName')).toContainText('ปตท'); await expect(page.locator('#companyBox .cbiz')).toContainText('ก๊าซ');
    const th = await get(page, 'tanot:invest:thstock');
    expect(th.find((r) => r.ts === 1)).toEqual({ ...TH[0], cur: expect.any(Number) }); expect(th.find((r) => r.ts === 1).cur).toBeGreaterThan(40);
    expect(th.find((r) => r.ts === 3)).toEqual(TH[1]); // หุ้นอื่นไม่ถูกแตะ
  });

  test('ไป-กลับ: แตะหุ้น → ปุ่มย้อนกลับของเครื่อง/ปุ่มหุ้นของฉัน → หน้ารวม · ตลาดจำใน ui.tabs.stock · แตะแท็บล้าง ?sym=', async ({ page }) => {
    await openStock(page, '#th');
    await row(page, 'AAPL').click();
    await expect(page).toHaveURL(/\?sym=AAPL#us$/); await expect(page.locator('#px')).toHaveText(/^\$/);
    await page.goBack();
    await expect(page.locator('#viewHome')).toBeVisible(); await expect(page.locator('#viewStock')).toBeHidden(); await expect(page).toHaveURL(/html#th$/);
    await expect(page.locator('#mktSeg [data-mkt="th"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await expect(page.locator('#stkSym')).toHaveText('AAPL');
    await page.click('#backBtn'); await expect(page.locator('#viewHome')).toBeVisible(); await expect(page.locator('#sym')).toHaveValue('');
    await page.click('#mktSeg [data-mkt="us"]');
    expect((await get(page, 'tanot:invest:ui')).tabs.stock).toBe('us');
    await page.goto('/invest-stock.html'); // ไม่มี hash → ตลาดล่าสุด
    await expect(page.locator('#mktSeg [data-mkt="us"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/invest-stock.html?sym=PTT#th'); // เปิดจากหน้าอื่น: ปุ่มกลับไปหน้ารวม ไม่ออกจากหน้า
    await expect(page.locator('#chartCard')).toBeVisible();
    await page.goto('/invest-stock.html#scan');
    await page.goBack(); await expect(page.locator('#stkSym')).toHaveText('PTT');
    await page.locator('#ivSubRow a.on').click();
    await expect(page.locator('#viewHome')).toBeVisible(); await expect(page).toHaveURL(/html#th$/);
  });

  test('ไม่มีหุ้นเลย: ข้อความว่าง + ปุ่มเพิ่ม + ค้นหาใช้ได้ ไม่ยิงเน็ต', async ({ page }) => {
    const { errors, seen } = await openStock(page, '#th', { init: { 'tanot:invest:thstock': [], 'tanot:invest:globalstock': [] } });
    await expect(page.locator('#holdBody .empty')).toBeVisible(); await expect(page.locator('#pfOpen')).toBeVisible();
    await expect(page.locator('#holdTotal')).toHaveCount(0); await expect(page.locator('#watchBox')).toBeHidden();
    await page.click('#fetchBtn'); await expect(page.locator('#findMsg')).not.toBeEmpty();
    expect(seen).toEqual([]); expect(errors).toEqual([]);
  });

  test('หุ้น 1 ตัว: ตัวเลขทุกช่องคำนวณมือได้ · ตลาดปิด (เสาร์) = วันซื้อขายล่าสุด ไม่ใช่ "วันนี้" และไม่ดึงซ้ำเมื่อมีราคาปิดแล้ว', async ({ page }) => {
    // ราคาปิดศุกร์ 2 ต.ค. 34 จาก 33 → วันนั้น +200, รวม (34−32)×200 = +400 = +6.25%
    const { seen } = await openStock(page, '#th', { init: { 'tanot:invest:thstock': [TH[0]], 'tanot:invest:globalstock': [], 'tanot:invest:cache:q:PTT.BK': { ts: Date.parse('2026-10-02T11:00:00Z'), price: 34, prev: 33, spark: [33, 34], mt: Date.parse('2026-10-02T09:38:00Z') } } });
    await expect(page.locator('#holdTotal')).toHaveText('฿6,800');
    const cells = page.locator('#holdSum .strip-cell'); await expect(cells).toHaveCount(2);
    await expect(cells.nth(0)).toContainText('2 ต.ค.'); await expect(cells.nth(0)).toContainText('+฿200');
    await expect(cells.nth(1)).toContainText('+฿400');
    await expect(row(page, 'PTT')).toHaveText(/^PTT34\.00\+3\.03%\+400\+6\.3%$/); // สกุลเงินอยู่ที่หัวกลุ่ม ไม่ซ้ำในแถว
    await expect(page.locator('#holdRows .stock-group')).toContainText('ไทย (฿)'); await expect(row(page, 'PTT').locator('.spark')).toHaveCount(1);
    expect(seen).toEqual([]);
  });

  test('หุ้น 20 ตัว: เรียงมูลค่ามาก→น้อย · ตัดที่ 8 แถว + ดูทั้งหมด (20) จำไว้ในเครื่อง · 390px ไม่ล้น', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const many = Array.from({ length: 20 }, (_, i) => ({ sym: 'S' + (i + 1), shares: (i + 1) * 100, cost: 40, ts: i + 1 }));
    await openStock(page, '#th', { init: { 'tanot:invest:thstock': many, 'tanot:invest:globalstock': [] }, proxy: (u) => (/range=5d/.test(u) ? { body: yahooChart(5, 40) } : null) });
    await expect(page.locator('#holdRows .stock-row')).toHaveCount(8);
    await expect(page.locator('#holdRows .stock-row').first()).toHaveAttribute('data-sym', 'S20');
    await expect(page.locator('#holdAll')).toHaveText('ดูทั้งหมด (20)');
    await page.click('#holdAll'); await expect(page.locator('#holdRows .stock-row')).toHaveCount(20);
    await expect(page.locator('#holdNote')).toContainText('อัปเดต'); await expect(page.locator('#holdNote .badge')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload(); await expect(page.locator('#holdRows .stock-row')).toHaveCount(20);
  });

  test('แถวหุ้นไม่รก: ชื่อยาว/ยอดหลักล้าน/สองสกุล — กราฟและตัวเลขตรงคอลัมน์ทุกแถว ≤ 2 บรรทัด · 360px กราฟหายก่อน', async ({ page }) => {
    const Q = (p) => ({ ts: NOW - 3600000, price: p, prev: p * 0.98, spark: [p * 0.97, p, p * 0.95, p * 0.98, p], mt: Date.parse('2026-10-02T09:38:00Z') });
    await openStock(page, '#th', { init: { 'tanot:invest:thstock': [{ sym: 'PTT', shares: 1, cost: 30, ts: 1 }, { sym: 'KKPETF-W123', shares: 90000, cost: 1200.5, ts: 2 }], 'tanot:invest:cache:q:PTT.BK': Q(34), 'tanot:invest:cache:q:KKPETF-W123.BK': Q(1234.5), 'tanot:invest:cache:q:AAPL': Q(200), [C.FX_KEY]: { ts: NOW, rate: 36 } } });
    await expect(page.locator('#holdRows .spark')).toHaveCount(3);
    for (const width of [390, 375, 360]) {
      await page.setViewportSize({ width, height: 844 });
      const m = await page.evaluate(() => {
        const R = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)].join(); };
        const uniq = (sel) => new Set([...document.querySelectorAll('#holdRows ' + sel)].filter((e) => e.offsetParent).map(R)).size;
        return { spark: uniq('.spark'), nums: uniq('.nums'), rowH: Math.max(...[...document.querySelectorAll('#holdRows .stock-row')].map((e) => e.offsetHeight)),
          clip: [...document.querySelectorAll('#holdRows .nums > *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent), over: document.documentElement.scrollWidth - innerWidth };
      });
      expect(m, String(width)).toEqual({ spark: width >= 375 ? 1 : 0, nums: 1, rowH: expect.any(Number), clip: [], over: 0 });
      expect(m.rowH).toBeLessThanOrEqual(66);
    }
  });

  test('ไม่มีต้นทุน: ไม่แต่งกำไร · ตัวอื่นยังคิดกำไรรวมได้', async ({ page }) => {
    const Q = (price, prev) => ({ ts: NOW - 3600000, price, prev, spark: [prev, price], mt: Date.parse('2026-10-02T09:38:00Z') });
    await openStock(page, '#th', { init: { 'tanot:invest:thstock': [{ sym: 'PTT', shares: 100, ts: 1 }, { sym: 'AOT', shares: 100, cost: 50, ts: 2 }], 'tanot:invest:globalstock': [], 'tanot:invest:cache:q:PTT.BK': Q(30, 30), 'tanot:invest:cache:q:AOT.BK': Q(55, 54) } });
    await expect(page.locator('#holdTotal')).toHaveText('฿8,500');
    await expect(page.locator('#holdSum .strip-cell').nth(1)).toContainText('+฿500');
    await expect(row(page, 'PTT')).toContainText('ไม่มีต้นทุน');
    await row(page, 'PTT').click(); await expect(page.locator('#heldStrip')).toContainText('ไม่มีต้นทุน');
  });

  test('ดึงราคาไม่ได้: ใช้แคช + เวลา · ไม่มีแคช = กรอกเองแล้วเข้าสูตรพอร์ต (cur) · ไม่มี error ทั้งหน้า', async ({ page }) => {
    const { errors } = await openStock(page, '#th', { proxy: () => null, init: { 'tanot:invest:cache:q:PTT.BK': { ts: NOW - 3 * 86400000, price: 34, prev: 33, spark: [33, 34] } } });
    await expect(page.locator('#holdNote')).toContainText('อัปเดตราคาไม่ได้ 3 ตัว'); await expect(page.locator('#holdNote')).toContainText('3 วันก่อน');
    await expect(row(page, 'PTT')).toContainText('34.00'); await expect(row(page, 'PTT')).toContainText('30 ก.ย.'); // ราคาเก่า = บอกวันที่ ไม่โชว์ % เป็นของวันนี้
    await expect(row(page, 'AOT')).toContainText('ไม่มีราคา'); await expect(row(page, 'AOT').locator('.spark')).toHaveCount(0); // ไม่มีข้อมูล = ไม่แต่งเส้น
    await expect(page.locator('#holdNote')).toContainText('อัตราแลกเปลี่ยน');
    await row(page, 'AOT').click();
    await expect(page.locator('#fetchStatus')).toContainText('ไม่พบข้อมูล'); await expect(page.locator('#manualBox')).toHaveAttribute('open', '');
    await page.fill('#price', '62'); await page.fill('#hi', '70'); await page.fill('#lo', '50'); await page.click('#analyzeBtn');
    await expect(page.locator('#px')).toHaveText('฿62.00'); await expect(page.locator('#verdictChip')).toBeVisible();
    await expect(page.locator('#heldStrip')).toContainText('+฿1,000');
    expect((await get(page, 'tanot:invest:thstock')).find((r) => r.ts === 3)).toEqual({ ...TH[1], cur: 62 });
    await page.click('#backBtn'); await expect(row(page, 'AOT')).toContainText('62.00'); await expect(row(page, 'AOT')).toContainText('กรอกเอง');
    expect(errors.filter((e) => !/502|Failed to load resource/.test(e))).toEqual([]);
  });

  test('คนละสกุล: แถว/ยอดย่อยเป็นสกุลของตลาด ยอดรวมเป็นบาท · ตรงกับกล่องพอร์ตหน้าแรก', async ({ page }) => {
    const Q = (price, prev) => ({ ts: NOW - 3600000, price, prev, spark: [prev, price], mt: Date.parse('2026-10-02T09:38:00Z') });
    await openStock(page, '#th', { init: { 'tanot:invest:cache:q:PTT.BK': Q(34, 33), 'tanot:invest:cache:q:AOT.BK': Q(58, 59), 'tanot:invest:cache:q:AAPL': { ...Q(200, 198), mt: Date.parse('2026-10-02T20:00:00Z') }, [C.FX_KEY]: { ts: NOW, rate: 36 } } });
    // 6,800 + 29,000 + 600×36 = 57,400 · ทุน 6,400 + 30,000 + 450×36 = 52,600 → +4,800
    await expect(page.locator('#holdTotal')).toHaveText('฿57,400');
    const c = page.locator('#holdSum .strip-cell'); await expect(c).toHaveCount(2);
    await expect(c.nth(1)).toContainText('+฿4,800'); await expect(page.locator('#holdMarkets')).toHaveText('ไทย ฿35,800 · ต่างประเทศ $600.00');
    await expect(c.nth(0)).toContainText('−฿84'); // 200 − 500 + 6×36
    const g = page.locator('#holdRows .stock-group'); await expect(g.nth(0)).toContainText('ไทย (฿)'); await expect(g.nth(1)).toContainText('ต่างประเทศ ($)');
    await expect(row(page, 'AAPL')).toContainText('200.00'); await expect(row(page, 'AAPL')).toContainText('+150.00');
    await page.goto('/index.html');
    await expect(page.locator('body')).toContainText('฿57,400');
  });

  test('หาหุ้น: พิมพ์หุ้นนอกบนตลาดไทย → สลับตลาดเอง (รู้จักชื่อ หรือตลาดเดิมตอบ 404) · ติดตามใช้คีย์เดิม ไม่แตะดัชนี/คริปโต · ซ่อนตัวที่ถือ', async ({ page }) => {
    await openStock(page, '#th', { proxy: (u) => (/chart\/ABNB\.BK/.test(u) ? { status: 404, body: '' } : /range=/.test(u) ? { body: yahooChart(120, 150) } : null),
      init: { 'tanot:invest:hub:watch:thai': ['SET', 'PTT', 'TOP'], 'tanot:invest:hub:watch:global': ['BTC-USD'] } });
    await expect(page.locator('#watchList .stock-row')).toHaveCount(1); // PTT ถืออยู่ · SET/BTC ไม่ใช่หุ้น
    await fetchSym(page, 'msft'); await expect(page).toHaveURL(/\?sym=MSFT#us$/);
    await page.click('#watchBtn'); await expect(page.locator('#watchBtn')).toHaveAttribute('aria-pressed', 'true');
    expect(await get(page, 'tanot:invest:hub:watch:global')).toEqual(['BTC-USD', 'MSFT']);
    await page.click('#backBtn'); await expect(page.locator('#watchList [data-sym="MSFT"]')).toBeVisible();
    await page.locator('#watchList [data-sym="MSFT"]').click(); await page.click('#watchBtn');
    expect(await get(page, 'tanot:invest:hub:watch:global')).toEqual(['BTC-USD']);
    expect(await get(page, 'tanot:invest:hub:watch:thai')).toEqual(['SET', 'PTT', 'TOP']);
    await page.click('#backBtn'); await page.click('#mktSeg [data-mkt="th"]');
    await fetchSym(page, 'ABNB'); await expect(page).toHaveURL(/\?sym=ABNB#us$/);
  });

  test('เปลี่ยนหุ้นเร็ว: ผลของหุ้นตัวเก่าที่มาช้าไม่ทับหุ้นที่ดูอยู่', async ({ page }) => {
    await openStock(page, '#th');
    let release; const gate = new Promise((r) => { release = r; });
    await page.route(/api\/proxy\?.*SCB/, async (route) => { await gate; await route.fulfill({ contentType: 'application/json', body: JSON.stringify(yahooChart(120, 900)) }); });
    await page.fill('#sym', 'SCB'); await page.click('#fetchBtn'); await expect(page.locator('#stkSym')).toHaveText('SCB');
    await page.click('#backBtn'); await fetchSym(page, 'PTT');
    const px = await page.locator('#px').textContent(), hi = await page.locator('#rngHi').textContent(); // hi = ค่าจากชุดราคาที่กราฟวาด
    release(); await expect.poll(() => page.evaluate(() => !!localStorage.getItem('tanot:invest:cache:SCB'))).toBe(true);
    await page.waitForTimeout(150);
    await expect(page.locator('#px')).toHaveText(px); await expect(page.locator('#rngHi')).toHaveText(hi); await expect(page.locator('#stkSym')).toHaveText('PTT');
  });

  test('กราฟตัวอย่าง · วางราคาเอง · ตั้งค่าข้อมูลตลาด ยังใช้ได้', async ({ page }) => {
    await openStock(page, '#th');
    await page.click('#demoBtn'); await expect(page.locator('#chartCard')).toBeVisible(); await expect(page.locator('#chartSource')).toContainText('ข้อมูลตัวอย่าง');
    await expect(page.locator('#heldCard')).toBeHidden(); await expect(page.locator('#watchBtn')).toBeHidden();
    await page.click('#manualBox summary'); await page.fill('#pasteBox', '30 31 32 33 34 35'); await page.click('#pasteBtn');
    await expect(page.locator('#chartSource')).toContainText('6 วัน'); await expect(page.locator('#px')).toHaveText('฿35.00');
    await page.click('#marketSettings'); await expect(page.locator('#investLiveDialog')).toBeVisible();
  });

  test('ข้อมูลสดต่อไม่ได้: หน้าไม่มีข้อความเทคนิค รายละเอียดอยู่ในกล่องตั้งค่า · หลายล็อตยังเห็นรายล็อต · จอ 390x844 เห็นหุ้น ≥ 4 แถว', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const th = ['PTT', 'AOT', 'SCB', 'BBL', 'CPF'].map((sym, i) => ({ sym, shares: 10, cost: 10, ts: i + 1 })).concat({ sym: 'PTT', shares: 5, cost: 20, ts: 9 });
    await openStock(page, '#th', { init: { 'tanot:invest:thstock': th, 'tanot:market:live-config:v1': { provider: 'gateway', gateway: '', apiKey: '', interval: 5 } } });
    const rows = page.locator('#holdRows .stock-row'); await expect(rows).toHaveCount(6); await expect(page.locator('#holdMarkets')).toBeVisible();
    expect(await rows.evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().bottom + scrollY <= innerHeight).length)).toBeGreaterThanOrEqual(4);
    await row(page, 'PTT').click(); await expect(page.locator('#pfBox [data-ts]')).toHaveCount(2); await expect(page.locator('#pfBox')).toContainText('5 หุ้น × ฿20.00');
    await expect(page.locator('#marketLiveMeta')).toHaveText('ใช้ราคาย้อนหลัง');
    await page.click('#marketSettings'); await expect(page.locator('#ilStatus')).toHaveText('gateway not configured');
  });

  test('AI: ไม่ใช่ pages.dev = ซ่อนการ์ด · เปิด = ส่ง task เดิม (stock:thaistock/globalstock) ผ่าน /api/ai/summarize และไม่สร้าง Worker', async ({ page }) => {
    let calls = [];
    await openStock(page, '#th', { ai: true });
    await page.route('**/api/ai/summarize', (route) => { calls.push(JSON.parse(route.request().postData())); return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: 'สรุปภาพรวม: ทดสอบ', cached: false, model: 'm' }) }); });
    await fetchSym(page, 'PTT');
    await expect(page.locator('#aiSumCard')).toBeVisible();
    await page.click('#aiSumBtn');
    await expect(page.locator('#aiSumOut')).toContainText('สรุปภาพรวม');
    expect(calls[0].task).toBe('stock:thaistock');
    await page.click('#backBtn'); await page.click('#mktSeg [data-mkt="us"]');
    await fetchSym(page, 'AAPL'); await page.click('#aiSumBtn');
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[1].task).toBe('stock:globalstock');
    expect(await page.evaluate(() => window.__workers)).toBe(0);
  });
  test('AI ล่ม: แสดงข้อความผิดพลาดชัด ไม่ถอยไปโมเดลในเบราว์เซอร์ · ไม่ใช่ pages.dev ซ่อนการ์ด', async ({ page, browser }) => {
    await openStock(page, '#th', { ai: true });
    await page.route('**/api/ai/summarize', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'down' }) }));
    await fetchSym(page, 'PTT'); await page.click('#aiSumBtn');
    await expect(page.locator('#aiSumStatus')).toContainText(/down|ไม่สำเร็จ|ผิดพลาด/);
    expect(await page.evaluate(() => window.__workers)).toBe(0);
    const p2 = await browser.newPage(); await openStock(p2, '#th');
    await fetchSym(p2, 'PTT');
    await expect(p2.locator('#aiSumCard')).toBeHidden();
    await p2.close();
  });
});

/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 7: แท็บ #scan (SET50 + US) และ #paper (ขั้น 7)
   ═══════════════════════════════════════════════════════════════════ */
test('InvestCalc.parseHistoricalClose: ราคาปิดล่าสุดที่ใช้ได้ ข้าม null', () => {
  const j = { chart: { result: [{ timestamp: [1, 2, 3], indicators: { quote: [{ close: [10, 11, null] }] } }] } };
  expect(C.parseHistoricalClose(j)).toEqual({ price: 11, ts: 2000 });
  expect(() => C.parseHistoricalClose({ chart: { result: [{ timestamp: [1], indicators: { quote: [{ close: [null] }] } }] } })).toThrow();
  expect(() => C.parseHistoricalClose({})).toThrow();
});

test.describe('แท็บ #scan', () => {
  test('รายชื่อ SET50 ครบ 50 ไม่ซ้ำ และทุกตัวมีข้อมูลบริษัท + ปัจจัยหมวดสองภาษา', () => {
    const read = (f) => require('fs').readFileSync(path.join(__dirname, '..', f), 'utf8');
    const stock = read('invest-stock.js');
    const obj = (name) => new Function('return {' + stock.split(`var ${name} = {`)[1].split('\n  };')[0] + '}')();
    const list = new Function('return ' + read('invest-scan.js').match(/th: (\[[^\]]*\])/)[1])();
    expect(new Set(list).size).toBe(50);
    expect(list.length).toBe(50);
    for (const [info, factors] of [['COMPANY_INFO', 'SECTOR_FACTORS'], ['COMPANY_INFO_EN', 'SECTOR_FACTORS_EN']]) {
      const c = obj(info), f = obj(factors);
      expect(list.filter((sym) => !c[sym] || !f[c[sym].sector])).toEqual([]);
    }
  });
  async function openScan(page, hash = '#scan') {
    const errors = await prepare(page);
    const seen = await mockProxy(page, (u) => {
      const m = /chart\/([^?]+)\?range=1y/.exec(decodeURIComponent(u));
      if (!m) return null;
      const sym = m[1];
      // PTT.BK ขาขึ้นแรงๆ → น่าจะเขียว ; AOT.BK ขาลง → ไม่เขียว ; ที่เหลือแกว่ง
      const n = 120, ts = Array.from({ length: n }, (_, i) => 1767225600 + i * 86400);
      const close = ts.map((_, i) => sym === 'PTT.BK' ? 30 + i * 0.05 : sym === 'AOT.BK' ? 60 - i * 0.1 : 100 + Math.sin(i / 5) * 3);
      const q = { open: close, high: close.map((c) => c + 0.3), low: close.map((c) => c - 0.3), close, volume: close.map(() => 1000) };
      return { body: { chart: { result: [{ timestamp: ts, meta: {}, indicators: { quote: [q] } }] } } };
    });
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-stock.html' + hash);
    await page.waitForSelector('nav.ome-nav');
    return { errors, seen };
  }
  test('SET50 50 แถว · สแกน → เติมราคา/สัญญาณ + เรียงเขียวขึ้นก่อน + กรองเฉพาะเขียว · เขียนแคชหุ้นไทยครบทุกฟิลด์', async ({ page }) => {
    const { errors, seen } = await openScan(page);
    await expect(page.locator('#panelScan')).toBeVisible(); await expect(page.locator('#panelAnalysis')).toBeHidden();
    await expect(page.locator('#scanBody tr')).toHaveCount(50);
    // ยังไม่สแกน = ไม่มีตารางขีดว่าง รายชื่อพับไว้และเปิดหุ้นได้
    await expect(page.locator('#scanWrap')).toBeHidden(); await expect(page.locator('#scanRestHead')).toHaveText('ยังไม่ได้สแกน (50)');
    await expect(page.locator('#scanRestBox a')).toHaveCount(50);
    await expect(page.locator('#scanRestBox a').first()).toHaveAttribute('href', 'invest-stock.html?sym=ADVANC#th');
    await page.click('#scanBtn');
    await expect(page.locator('#scanStatus')).toContainText('สแกนสำเร็จ 50/50', { timeout: 30000 });
    await expect(page.locator('#scanRest')).toBeHidden();
    await expect(page.locator('#scanBody tr:visible')).toHaveCount(10); await page.click('#scanAll');
    await expect(page.locator('#scanBody tr:visible')).toHaveCount(50);
    expect(seen.filter((u) => /range=1y/.test(u)).length).toBe(50);
    const first = page.locator('#scanBody tr').first();
    await expect(first).toHaveAttribute('data-light', 'green');
    await expect(page.locator('#scanBody tr[data-sym="PTT"]')).toContainText('+');
    const cache = await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:cache:PTT')));
    expect(Object.keys(cache).sort()).toEqual(['c', 'h', 'l', 'o', 't', 'ts', 'v']);
    await page.check('#greenOnly');
    const visible = await page.locator('#scanBody tr:visible').evaluateAll((trs) => trs.map((t) => t.getAttribute('data-light')));
    expect(visible.length).toBeGreaterThan(0); expect(visible.every((l) => l === 'green')).toBe(true);
    await page.uncheck('#greenOnly');
    await page.locator('#scanBody tr[data-sym="PTT"]').click();
    await page.waitForURL(/invest-stock\.html\?sym=PTT#th$/);
    await expect(page.locator('#sym')).toHaveValue('PTT');
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });
  test('หาตัวใหม่ > ค้นหาและติดตาม: กล่องหาหุ้น+ติดตามมาก่อนหุ้นที่ถือ มีสัญญาณจากแคชไม่เกิน 3 วัน · หน้าพอร์ตเรียงเดิม', async ({ page }) => {
    await prepare(page); await mockProxy(page, () => null);
    await page.addInitScript(() => {
      localStorage.setItem('tanot:invest:hub:watch:thai', JSON.stringify(['CPALL', 'KBANK', 'SCB']));
      const c = Array.from({ length: 60 }, (_, i) => 50 + i * 0.05), t = c.map((_, i) => 'd' + i), v = c.map(() => 1);
      const put = (s, days) => localStorage.setItem('tanot:invest:cache:' + s, JSON.stringify({ ts: Date.now() - days * 864e5, t, o: c, h: c, l: c, c, v }));
      put('CPALL', 1); put('KBANK', 5);
    });
    const order = () => page.evaluate(() => document.getElementById('findCard').getBoundingClientRect().top < document.getElementById('holdCard').getBoundingClientRect().top);
    await page.goto('/invest-stock.html?go=findHead#th');
    await expect(page.locator('#watchList .stock-row')).toHaveCount(3);
    expect(await order()).toBe(true);
    await expect(page.locator('#watchList [data-sym="CPALL"] .sig')).toHaveText(/น่าสนใจ|รอก่อน|ระวัง/);
    await expect(page.locator('#watchList [data-sym="KBANK"] .sig')).toHaveCount(0); await expect(page.locator('#watchList [data-sym="SCB"] .sig')).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.goto('/invest-stock.html#th'); await expect(page.locator('#watchList .stock-row')).toHaveCount(3);
    expect(await order()).toBe(false);
  });
  test('สลับเป็นหุ้นดังสหรัฐฯ: 40 แถว สแกนด้วยสัญลักษณ์ไม่มี .BK · คลิกไป #us', async ({ page }) => {
    const { seen } = await openScan(page);
    await page.click('#scanSeg [data-set="us"]');
    await expect(page.locator('#scanBody tr')).toHaveCount(40);
    await page.click('#scanBtn');
    await expect(page.locator('#scanStatus')).toContainText('สแกนสำเร็จ 40/40', { timeout: 30000 });
    expect(seen.some((u) => /chart\/AAPL\?range=1y/.test(decodeURIComponent(u)))).toBe(true);
    expect(await page.evaluate(() => !!localStorage.getItem('tanot:invest:cache:us:AAPL'))).toBe(true);
    await page.locator('#scanBody tr[data-sym="AAPL"]').click();
    await page.waitForURL(/invest-stock\.html\?sym=AAPL#us$/);
  });
  test('ไม่มีเน็ต/พร็อกซีล่ม: แสดงแถวจากแคชที่มี ไม่ error แข็ง · ยกเลิกสแกนได้', async ({ page }) => {
    const errors = await prepare(page);
    await mockProxy(page, () => null);
    await page.addInitScript(() => { localStorage.setItem('tanot:invest:cache:PTT', JSON.stringify({ ts: Date.now(), t: ['a', 'b', 'c', 'd', 'e'], o: [1, 2, 3, 4, 5], h: [2, 3, 4, 5, 6], l: [1, 1, 2, 3, 4], c: [1, 2, 3, 4, 5], v: [1, 1, 1, 1, 1] })); });
    await page.goto('/invest-stock.html#scan');
    await expect(page.locator('#scanBody tr[data-sym="PTT"]')).toContainText('5.00');
    await page.click('#scanBtn'); await page.click('#scanBtn'); // กดซ้ำ = หยุด
    await expect(page.locator('#scanBtn')).toHaveText('หาหุ้นน่าสนใจ', { timeout: 15000 });
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });
});

test.describe('แท็บ #paper (พอร์ตจำลอง)', () => {
  const PAPER = { cash: 900000, startCash: 1000000, holdings: [{ sym: 'PTT', shares: 1000, avgCost: 30 }], tx: [{ ts: 1700000000000, type: 'buy', sym: 'PTT', shares: 1000, price: 30, amount: 30000 }], extra: 'keep' };
  async function openPaper(page, { seed = true, price = 40 } = {}) {
    const errors = await prepare(page);
    const seen = await mockProxy(page, (u) => {
      const d = decodeURIComponent(u);
      if (/period1=/.test(d)) return { body: { chart: { result: [{ timestamp: [1760000000, 1760086400], indicators: { quote: [{ close: [35, null] }] } }] } } };
      if (/range=5d/.test(d)) return { body: { chart: { result: [{ meta: { regularMarketPrice: price, previousClose: price - 1 }, indicators: { quote: [{ close: [price] }] } }] } } };
      return null;
    });
    await page.addInitScript(([seed, p]) => { if (seed && !localStorage.getItem('__s')) { localStorage.setItem('tanot:invest:portfolio', JSON.stringify(p)); localStorage.setItem('__s', '1'); } }, [seed, PAPER]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-stock.html#paper');
    await page.waitForSelector('nav.ome-nav');
    return { errors, seen };
  }
  const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:portfolio')));
  test('แสดงพอร์ตเดิมจากคีย์เดิม · ซื้อที่ราคาจริง → เงินสด/ต้นทุนเฉลี่ย/ประวัติ เขียนทั้งก้อนรูปแบบเดิม คงฟิลด์อื่น', async ({ page }) => {
    const { errors } = await openPaper(page);
    await expect(page.locator('#sCash')).toHaveText('฿900,000');
    await expect(page.locator('#holdTable tbody tr')).toHaveCount(1);
    await page.fill('#buySym', 'ptt'); await page.fill('#buyShares', '500'); await page.click('#buyBtn');
    await expect(page.locator('#tradeStatus')).toContainText('ซื้อ PTT 500 หุ้น');
    const s = await state(page);
    expect(s.cash).toBe(900000 - 500 * 40);
    expect(s.holdings).toEqual([{ sym: 'PTT', shares: 1500, avgCost: (1000 * 30 + 500 * 40) / 1500 }]);
    expect(s.tx[0]).toMatchObject({ type: 'buy', sym: 'PTT', shares: 500, price: 40, amount: 20000 }); expect(s.tx).toHaveLength(2);
    expect(s.extra).toBe('keep'); expect(s.startCash).toBe(1000000);
    // ขาย → กำไรที่รับรู้
    await page.click('#tradeTabs [data-tab="sell"]');
    await page.selectOption('#sellSym', 'PTT'); await page.fill('#sellShares', '300'); await page.click('#sellBtn');
    await expect(page.locator('#tradeStatus')).toContainText('ขาย PTT 300 หุ้น');
    const s2 = await state(page);
    expect(s2.holdings[0].shares).toBe(1200);
    expect(s2.tx[0]).toMatchObject({ type: 'sell', shares: 300, price: 40 }); expect(s2.tx[0].realizedPl).toBeCloseTo((40 - s.holdings[0].avgCost) * 300, 6);
    expect(s2.cash).toBe(s.cash + 300 * 40);
    await expect(page.locator('#txTable tbody tr')).toHaveCount(3);
    expect(errors.filter((e) => !/502|Failed to load resource|ERR_/.test(e))).toEqual([]);
  });
  test('เงินสดไม่พอ = ไม่ซื้อ · ซื้อย้อนหลังใช้ราคาปิดวันนั้น · วันในอนาคตไม่ได้ · ซื้อไม่สำเร็จเมื่อดึงราคาไม่ได้', async ({ page }) => {
    await openPaper(page);
    await page.fill('#buySym', 'PTT'); await page.fill('#buyShares', '100000'); await page.click('#buyBtn');
    await expect(page.locator('#tradeStatus')).toContainText('เงินสดไม่พอ');
    expect((await state(page)).cash).toBe(900000);
    await page.fill('#buyShares', '10'); await page.fill('#buyDate', '2026-10-05'); await page.click('#buyBtn');
    await expect(page.locator('#tradeStatus')).toContainText('อนาคต');
    await page.fill('#buyDate', '2026-10-01'); await page.click('#buyBtn');
    await expect(page.locator('#tradeStatus')).toContainText('ราคาปิดวันที่');
    const s = await state(page);
    expect(s.tx[0]).toMatchObject({ price: 35, shares: 10, ts: 1760000000 * 1000 }); // ใช้แท่งล่าสุดที่ close ไม่ null
  });
  test('อ่านสดหลังรอราคา: อีกแท็บแก้เงินสด/ถือหุ้นระหว่างรอ → ผลซื้อไม่ทับของเขา', async ({ page }) => {
    await openPaper(page);
    await page.route('**/api/proxy?*', async (route) => {
      // หน่วงตอบ แล้วให้ "อีกแท็บ" เขียนพอร์ตก่อนคำตอบมาถึง
      await page.evaluate(() => { const k = 'tanot:invest:portfolio', s = JSON.parse(localStorage.getItem(k)); s.cash = 800000; s.holdings.push({ sym: 'AOT', shares: 10, avgCost: 60 }); localStorage.setItem(k, JSON.stringify(s)); });
      await route.fallback();
    });
    await page.fill('#buySym', 'SCB'); await page.fill('#buyShares', '100'); await page.click('#buyBtn');
    await expect(page.locator('#tradeStatus')).toContainText('ซื้อ SCB');
    const s = await state(page);
    expect(s.cash).toBe(800000 - 100 * 40);
    expect(s.holdings.map((h) => h.sym).sort()).toEqual(['AOT', 'PTT', 'SCB']);
  });
  test('แก้เงินสด · เริ่มพอร์ตใหม่ (ยืนยัน) · ไม่มีสำรอง Drive/โหมด embed', async ({ page }) => {
    await openPaper(page);
    await page.click('#cashEditBtn'); await page.fill('#cashEditInput', '123456'); await page.click('#cashEditSave');
    await expect(page.locator('#sCash')).toHaveText('฿123,456');
    expect((await state(page)).cash).toBe(123456);
    await page.click('#resetBtn');
    await page.locator('dialog.dialog .btn.danger').click();
    await expect(page.locator('#holdEmpty')).toBeVisible(); // ยืนยันเป็น promise — รอให้หน้าวาดใหม่ก่อนอ่านคีย์ (เดิมอ่านทันทีเลยสุ่มพลาด)
    expect(await state(page)).toEqual({ cash: 1000000, startCash: 1000000, holdings: [], tx: [] });
    await expect(page.locator('#driveConnectBtn')).toHaveCount(0);
  });
  test('เริ่มจากไม่มีคีย์: ค่าเริ่มต้น 1,000,000 และไม่เขียนคีย์จนกว่าจะทำรายการ', async ({ page }) => {
    await openPaper(page, { seed: false });
    await expect(page.locator('#sCash')).toHaveText('฿1,000,000');
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:portfolio'))).toBeNull();
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 7: หน้ากองทุน invest-fund.html (ขั้น 8)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้ากองทุน invest-fund.html', () => {
  const TFUND = [
    { fund: 'K-RMF', cat: 'rmf', amt: 10000, nav: 10, units: 1000, ts: Date.parse('2026-05-01T10:00:00+07:00'), extra: 'keep' },
    { fund: 'Y-ESG', cat: 'esg', amt: 60000, nav: 10, units: 6000, ts: Date.parse('2026-06-01T10:00:00+07:00') },
    { fund: 'Z-RMF', cat: 'rmf', amt: 99999, nav: 10, units: 9999.9, ts: Date.parse('2025-06-01T10:00:00+07:00') },
  ];
  const SPFUND = [{ cls: 'สะสมมูลค่า', amt: 5000, nav: 20, units: 250, ts: 9 }];
  async function openFund(page, hash = '#th', { seed = true } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    await page.addInitScript(([th, sp, seed]) => {
      if (localStorage.getItem('__seeded')) return;
      if (seed) { localStorage.setItem('tanot:invest:thaifund', JSON.stringify(th)); localStorage.setItem('tanot:invest:spfund', JSON.stringify(sp)); }
      localStorage.setItem('__seeded', '1');
    }, [TFUND, SPFUND, seed]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-fund.html' + hash);
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
  const money = (n) => '฿' + Math.round(n).toLocaleString('en-US');

  test('#th: แถวเดิมแสดงครบ · เพิ่มผ่าน UI ได้ชุดฟิลด์ตรงเดิม · ลบด้วย ts แล้วแถวเดิมอยู่ครบ · ไม่ออกเน็ตนอกที่อนุญาต', async ({ page }) => {
    const { errors, hosts } = await openFund(page);
    await unfold(page);
    await expect(page.locator('#fundTabs [data-tab="th"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#th_lgBox .log-group-hd')).toHaveCount(3);
    await expect(page.locator('#th_lgBox tbody tr')).toHaveCount(3);
    const before = await get(page, 'tanot:invest:thaifund');
    await buy(page, '[data-buy=fundTh]', { name: 'SCB-RMF', cat: 'rmf', amt: 10000, price: 12.5 });
    await expect(page.locator('#th_lgBox tbody tr')).toHaveCount(4);
    const after = await get(page, 'tanot:invest:thaifund');
    expect(after.slice(0, 3)).toEqual(before);
    expect(Object.keys(after[3]).sort()).toEqual(['amt', 'cat', 'fund', 'nav', 'ts', 'units']);
    expect(after[3]).toMatchObject({ fund: 'SCB-RMF', cat: 'rmf', amt: 10000, nav: 12.5, units: 800 });
    await page.locator('#th_lgBox .log-del[data-ts="' + after[3].ts + '"]').click();
    expect(await get(page, 'tanot:invest:thaifund')).toEqual(before);
    expect(hosts.filter((h) => !/^fonts\./.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('NAV ล่าสุด: พิมพ์แล้วบันทึกที่ tanot:invest:nav (th:<กองทุน>) + แสดงกำไร/ขาดทุน · ล้างช่อง = ลบคีย์ · ไม่แตะสมุดซื้อ', async ({ page }) => {
    await openFund(page);
    const before = await get(page, 'tanot:invest:thaifund');
    expect(await get(page, 'tanot:invest:nav')).toBeNull();
    await page.fill('#th_nav_K-RMF', '11');
    const nav = await get(page, 'tanot:invest:nav');
    expect(Object.keys(nav)).toEqual(['th:K-RMF']);
    expect(nav['th:K-RMF']).toMatchObject({ nav: 11, d: '2026-10-03' });
    expect(typeof nav['th:K-RMF'].ts).toBe('number');
    await expect(page.locator('[data-pl="K-RMF"]')).toContainText('฿11,000'); // 1000 หน่วย × 11
    await expect(page.locator('[data-pl="K-RMF"]')).toContainText('+฿1,000');
    await page.fill('#th_nav_K-RMF', '');
    expect(await get(page, 'tanot:invest:nav')).toEqual({});
    expect(await get(page, 'tanot:invest:thaifund')).toEqual(before);
    // เปิดใหม่ = ช่อง NAV กลับมาจากคีย์
    await page.fill('#th_nav_Y-ESG', '10.5');
    await page.reload(); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#th_nav_Y-ESG')).toHaveValue('10.5');
  });

  test('#global: แถว spfund เดิม · เพิ่ม/ลบผ่าน UI ตรงรูปแบบเดิม (cls ค่าไทยตายตัว) · NAV ของชนิดบันทึกที่ global:<ชนิด>', async ({ page }) => {
    await openFund(page, '#global');
    await unfold(page);
    await expect(page.locator('#fundTabs [data-tab="global"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#gl_lgBox tbody tr')).toHaveCount(1);
    await buy(page, '[data-buy=fundGlobal]', { cls: 'ปันผล', amt: 3000, price: 15 });
    const rows = await get(page, 'tanot:invest:spfund');
    expect(rows[0]).toEqual(SPFUND[0]);
    expect(Object.keys(rows[1]).sort()).toEqual(['amt', 'cls', 'nav', 'ts', 'units']);
    expect(rows[1]).toMatchObject({ cls: 'ปันผล', amt: 3000, nav: 15, units: 200 });
    await page.fill('#gl_nav_สะสมมูลค่า', '22');
    expect((await get(page, 'tanot:invest:nav'))['global:สะสมมูลค่า']).toMatchObject({ nav: 22, d: '2026-10-03' });
    await page.locator('#gl_lgBox .log-del[data-ts="' + rows[1].ts + '"]').click();
    expect(await get(page, 'tanot:invest:spfund')).toEqual(SPFUND);
  });

  test('แผน DCA ตรง InvestCalc.fundPlan · ตลาดย่อใช้ drawdown เดิม (−20% → ×1.5)', async ({ page }) => {
    await openFund(page);
    await page.goto('/invest-fund.html?go=dcaTitle#th'); await page.waitForSelector('nav.ome-nav'); await unfold(page);
    const pl = C.fundPlan({ accM: 3000, divM: 3000, years: 10, cagr: 6, fee: 1.5, dy: 2.5 });
    await expect(page.locator('#th_oValue')).toHaveText(money(pl.valueTotal));
    await expect(page.locator('#th_oContrib')).toHaveText(money(pl.contribTotal));
    await page.fill('#th_idxNow', '75'); await page.fill('#th_idxAth', '100'); await page.click('#th_ddBtn');
    await expect(page.locator('#th_tranche .tr-box[data-dd="20"]')).toHaveClass(/on/);
    await expect(page.locator('#th_ddOut')).toContainText('฿9,000'); // (3000+3000) × 1.5
  });

  test('การ์ดภาษี = TaxCalc.simulate ของปีเดียวกัน (กฎจาก tax-rules/*.json) · SSF ซ่อนเมื่อปีนั้นไม่มีสิทธิ', async ({ page }) => {
    await openFund(page);
    await page.goto('/invest-fund.html?go=taxTitle#th'); await page.waitForSelector('nav.ome-nav'); await unfold(page);
    const T = require(path.join(__dirname, '..', 'tax-calc.js'));
    const R69 = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'tax-rules', '2569.json'), 'utf8'));
    await expect(page.locator('#txYear')).toHaveValue('2569');
    await expect(page.locator('[data-row="ssf"]')).toBeHidden();
    await page.fill('#txIncome', '1000000'); await page.fill('#txRmf', '100000'); await page.fill('#txEsg', '50000'); await page.fill('#txOther', '20000');
    await page.click('#txBtn');
    const r = T.simulate(R69, { salary: 1000000, gpf: 20000 }, { rmf: 100000, thaiEsg: 50000 });
    expect(r.saved).toBeGreaterThan(0);
    await expect(page.locator('#txBefore')).toHaveText(money(r.before.tax));
    await expect(page.locator('#txAfter')).toHaveText(money(r.after.tax));
    await expect(page.locator('#txSaved')).toHaveText(money(r.saved));
    // แผนหลายปี: ปีแรก = เท่ากับ simulate ปีเดียวกัน
    await page.click('#txProjBtn');
    await expect(page.locator('#txProjTable tbody tr').first()).toContainText(money(r.saved));
    // ไม่มีเพดาน/ขั้นภาษีฝังในไฟล์ของหน้า
    const src = require('fs').readFileSync(path.join(__dirname, '..', 'invest-fund.js'), 'utf8');
    expect(src).not.toMatch(/\b(500000|300000|750000|2000000|5000000)\b/);
  });

  test('"ใช้ยอดจากสมุดซื้อปีนี้" เติม RMF/ESG ของปีภาษีที่เลือก · ปุ่มไป tax.html#sim เปิดแท็บ "ถ้าซื้อเพิ่ม"', async ({ page }) => {
    await openFund(page);
    await page.goto('/invest-fund.html?go=taxTitle#th'); await page.waitForSelector('nav.ome-nav'); await expect(page.locator('#txRmf')).toHaveValue('10000'); await page.fill('#txRmf', '1');
    await page.fill('#txIncome', '800000');
    await page.click('#txFromLogBtn');
    await expect(page.locator('#txRmf')).toHaveValue('10000');
    await expect(page.locator('#txEsg')).toHaveValue('60000');
    await page.click('#txSimLink');
    await page.waitForURL(/tax(\.html)?#sim$/);
    await expect(page.locator('#txTabs [data-tab="sim"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#txSim')).toBeVisible();
  });

  test('tax.html เติมยอดกองทุนจากการซื้อที่เพิ่มผ่านหน้ากองทุน · tax.html#sim เปิดแท็บ sim ตรงๆ', async ({ page }) => {
    await openFund(page, '#th', { seed: false });
    await buy(page, '[data-buy=fundTh]', { name: 'A-RMF', cat: 'rmf', amt: 50000, price: 10 });
    await buy(page, '[data-buy=fundTh]', { name: 'B-ESG', cat: 'esg', amt: 60000, price: 10 });
    await expect(page.locator('#th_lgBox tbody tr')).toHaveCount(2);
    await page.goto('/tax.html'); await page.waitForSelector('#txKpi .kpi');
    await expect(page.locator('#tx_rmf')).toHaveAttribute('placeholder', '50,000');
    await expect(page.locator('#tx_thaiEsg')).toHaveAttribute('placeholder', '60,000');
    await page.goto('/tax.html#sim'); await page.waitForSelector('#txKpi .kpi');
    await expect(page.locator('#txTabs [data-tab="sim"]')).toHaveAttribute('aria-selected', 'true');
  });

  test('วันพร้อมขาย: ใช้ InvestCalc.eligibilityFor · ปีเกิด ค.ศ./พ.ศ. ให้ผลเดียวกัน · เก็บปีเกิดที่คีย์เดิม', async ({ page }) => {
    await openFund(page);
    // RMF ไม้แรก 2025 → ครบ 5 ปี 2030 · อายุ 55 (เกิด 1990) → 2045 · ESG ไม้แรก 2026 → +5 = 2031
    await expect(page.locator('#elBox [data-cat="esg"]')).toContainText('1 ม.ค. 2031');
    await expect(page.locator('#elBox [data-cat="rmf"]')).toContainText('1 ม.ค. 2030');
    await page.fill('#elBirthYear', '1990');
    await expect(page.locator('#elBox [data-cat="rmf"]')).toContainText('1 ม.ค. 2045');
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:thaifund:birthyear'))).toBe('1990');
    await page.fill('#elBirthYear', '2533');
    await expect(page.locator('#elBox [data-cat="rmf"]')).toContainText('1 ม.ค. 2045');
  });

  test('แท็บ: hash เลือกแท็บ · ไม่มี hash ใช้แท็บล่าสุด · เปลี่ยนแท็บไม่เพิ่มประวัติ', async ({ page }) => {
    await openFund(page, '#global');
    await expect(page.locator('#panel-global')).toBeVisible(); await expect(page.locator('#panel-th')).toBeHidden();
    await page.click('#fundTabs [data-tab="th"]');
    expect(new URL(page.url()).hash).toBe('#th');
    await page.goto('/invest-fund.html#global'); await page.waitForSelector('nav.ome-nav');
    await page.goto('/invest-fund.html'); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#fundTabs [data-tab="global"]')).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('กองทุน ซิงก์ 2 เครื่อง', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ request }) => { await request.get('http://localhost:8138/__reset'); });
  test('A ลบแถวซื้อ (ตาม ts) ขณะ B เพิ่มแถวใหม่ → ผลเดียวกัน · NAV ของ B ซิงก์ไป A', async ({ browser }) => {
    const SRV = 'http://localhost:8138';
    const sync = (p) => p.evaluate(() => window.TanotData.syncNow().then((s) => s.state));
    const store = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);
    const seedRows = [{ fund: 'K-RMF', cat: 'rmf', amt: 10000, nav: 10, units: 1000, ts: 1 }, { fund: 'Y-ESG', cat: 'esg', amt: 6000, nav: 10, units: 600, ts: 2 }];
    async function dev(nowMs) {
      const ctx = await browser.newContext({ baseURL: SRV });
      const page = await ctx.newPage();
      const errors = await prepare(page);
      await page.addInitScript((rows) => {
        window.TANOT_SYNC = { enabled: true, initialDelay: 60000, interval: 1e9 };
        if (localStorage.getItem('__seeded')) return;
        localStorage.setItem('tanot:invest:thaifund', JSON.stringify(rows)); localStorage.setItem('__seeded', '1');
      }, seedRows);
      await page.clock.setFixedTime(new Date(nowMs));
      await page.goto('/invest-fund.html#th'); await page.waitForSelector('nav.ome-nav');
      return { ctx, page, errors };
    }
    const A = await dev(NOW), B = await dev(NOW);
    for (let i = 0; i < 2; i++) { await sync(A.page); await sync(B.page); }
    await A.page.clock.setFixedTime(new Date(NOW + 120000));
    await unfold(A.page); await A.page.locator('#th_lgBox .log-del[data-ts="1"]').click();
    await B.page.clock.setFixedTime(new Date(NOW + 60000));
    await buy(B.page, '[data-buy=fundTh]', { name: 'NEW-SSF', cat: 'ssf', amt: 5000, price: 10 });
    await B.page.fill('#th_nav_Y-ESG', '12');
    for (let i = 0; i < 3; i++) { await sync(A.page); await sync(B.page); }
    await B.page.evaluate(() => document.activeElement && document.activeElement.blur()); // ขณะโฟกัสช่อง NAV หน้าไม่วาดสมุดทับ
    for (let i = 0; i < 2; i++) { await sync(A.page); await sync(B.page); }
    for (const d of [A, B]) {
      const rows = await store(d.page, 'tanot:invest:thaifund');
      expect(rows.map((r) => r.fund).sort()).toEqual(['NEW-SSF', 'Y-ESG']);
      expect((await store(d.page, 'tanot:invest:nav'))['th:Y-ESG']).toMatchObject({ nav: 12 });
      await expect(d.page.locator('#th_lgBox tbody tr')).toHaveCount(2);
    }
    for (const d of [A, B]) expect(d.errors).toEqual([]);
    await A.ctx.close(); await B.ctx.close();
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 8: ทอง #gold + ค่าเงิน & วัตถุดิบ #markets (ขั้น 9)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้าทอง invest-gold.html', () => {
  const GOLD_TH = { response: { update_date: '3 ต.ค. 2569', update_time: '09:00', price: { gold_bar: { buy: '70,850', sell: '70,950' }, gold: { buy: '69,523', sell: '71,950' } } } };
  const GLOG = [{ type: 'bar', unit: 'baht', amt: 40000, price: 40000, weight: 1, ts: 6, extra: 'keep' }, { type: 'jewelry', unit: 'gram', amt: 21000, price: 2770.45, weight: 7.58, ts: 7 }];
  function proxy(u) {
    if (/thai-gold-api/.test(u)) return { body: GOLD_TH };
    if (/THB%3DX|THB=X/.test(decodeURIComponent(u)) || /JPY|CNY|EURUSD/.test(u)) return { body: yahooChart(120, 36) };
    if (/range=1y/.test(u)) return { body: yahooChart(120, 2000) };
    if (/range=5d/.test(u)) return { body: yahooChart(6, 100) };
    return null;
  }
  async function openGold(page, hash = '#gold', { seed = true, ai = false } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    const seen = await mockProxy(page, proxy);
    await page.addInitScript(([log, seed, ai]) => {
      if (ai) window.TANOT_AI = { enabled: true };
      if (localStorage.getItem('__seeded')) return;
      if (seed) localStorage.setItem('tanot:invest:gold', JSON.stringify(log));
      localStorage.setItem('__seeded', '1');
    }, [GLOG, seed, ai]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-gold.html' + hash);
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts, seen };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);

  test('#gold: ราคาทองไทยจาก thai-gold-api เข้าช่อง + แคช cache:gold:th รูปแบบเดิม · ไฟจราจร GC=F · ไม่มีสัดส่วนทอง/Drive · ไม่ออกเน็ตนอกที่อนุญาต', async ({ page }) => {
    const { errors, hosts, seen } = await openGold(page);
    await expect(page.locator('#ivSubRow a.on')).toHaveText('ทอง'); await expect(page.locator('#goldTabs')).toBeHidden();
    await expect(page.locator('#barBuy')).toHaveValue('70950.00');
    await expect(page.locator('#barSell')).toHaveValue('70850.00');
    await expect(page.locator('#jewelrySell')).toHaveValue('69523.00');
    const th = await get(page, 'tanot:invest:cache:gold:th');
    expect(th).toMatchObject({ barBuyPrice: 70950, barSellPrice: 70850, jewelryBuyPrice: 71950, jewelrySellPrice: 69523 });
    await expect(page.locator('#gVerdict')).not.toHaveText('กำลังโหลด…');
    await expect(page.locator('#gVerdict')).not.toHaveText('ยังไม่มีข้อมูล');
    expect(seen.some((u) => /GC%3DF|GC=F/.test(u))).toBe(true);
    await expect(page.locator('#alOut, #alBtn, #driveConnectBtn')).toHaveCount(0);
    expect(await page.evaluate(() => [...document.scripts].some((s) => /accounts\.google\.com/.test(s.src)))).toBe(false);
    expect(hosts.filter((h) => !/^fonts\.|^api\.chnwt\.dev$/.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('สมุดทอง: แถวเดิมแสดงถูก (แท่ง ใช้ราคารับซื้อแท่ง · รูปพรรณ 7.58 ก. ÷ 15.16 ใช้ราคารับซื้อรูปพรรณ) · เพิ่ม/ลบผ่าน UI ตรงรูปแบบเดิม', async ({ page }) => {
    await openGold(page);
    await unfold(page);
    await expect(page.locator('#lgBox tbody tr')).toHaveCount(2);
    // แท่ง 1 บาท × 70,850 = 70,850 (ต้นทุน 40,000) · รูปพรรณ 0.5 บาท × 69,523 = 34,762 (ต้นทุน 21,000)
    await expect(page.locator('#lgBox .log-group-sub').first()).toContainText('฿70,850');
    await expect(page.locator('#lgBox .log-group-sub').nth(1)).toContainText('฿34,762');
    await expect(page.locator('#lgBox .log-group-sub').nth(1)).toContainText('0.5000 บาททองคำ');
    const before = await get(page, 'tanot:invest:gold');
    await buy(page, '[data-buy=gold]', { type: 'jewelry', unit: 'gram', amt: 10000, price: 2500 });
    const after = await get(page, 'tanot:invest:gold');
    expect(after.slice(0, 2)).toEqual(before);
    expect(Object.keys(after[2]).sort()).toEqual(['amt', 'price', 'ts', 'type', 'unit', 'weight']);
    expect(after[2]).toMatchObject({ type: 'jewelry', unit: 'gram', amt: 10000, price: 2500, weight: 4 });
    await page.locator('#lgBox .log-del[data-ts="' + after[2].ts + '"]').click();
    expect(await get(page, 'tanot:invest:gold')).toEqual(before);
  });

  test('DCA/ตลาดย่อ/คุมเงิน/เช็กลิสต์ ตรง InvestCalc', async ({ page }) => {
    await openGold(page);
    await page.goto('/invest-gold.html?go=dcaTitle#gold'); await page.waitForSelector('nav.ome-nav'); await unfold(page);
    await expect(page.locator('#dcaOut')).toBeVisible();
    const r = C.simulateDCA(3000, 70950, 5, 120);
    await expect(page.locator('#dcaValue')).toHaveText('฿' + Math.round(r.value).toLocaleString('th-TH'));
    await page.fill('#gdAth', '100000'); await page.click('#gdBtn'); // 70,950 vs 100,000 → ย่อ 29% → ขั้น −20% (×1.5)
    await expect(page.locator('#gdTranche .tr-box[data-dd="20"]')).toHaveClass(/on/);
    await expect(page.locator('#gdOut')).toContainText('฿4,500');
    await page.goto('/invest-gold.html#gold'); await page.waitForFunction(() => document.getElementById('rcEntry') && document.getElementById('rcEntry').value); await unfold(page);
    await page.fill('#rcStop', '67000'); await page.click('#rcCalcBtn');
    const res = C.riskCalc.gold({ capital: 300000, riskPct: 2, entry: 70950, stop: 67000 });
    await expect(page.locator('#rcHeadline')).toContainText(res.qty.toFixed(4));
    await page.click('#chkForm .yn-btn[data-val="yes"]'); await page.click('#checkBtn');
    await expect(page.locator('#chkList li')).toHaveCount(7);
    await expect(page.locator('#chkList')).toContainText('ซื้อทองจริง');
  });

  test('#markets: แท็บเปิดตาม hash · การ์ดสถิติ+16 สินทรัพย์ · cross คำนวณจาก 2 ticker · ทองไทยใช้ราคาเดียวกับแท็บทอง', async ({ page }) => {
    const { errors, hosts } = await openGold(page, '#markets');
    await expect(page.locator('#panel-markets')).toBeVisible(); await expect(page.locator('#panel-gold')).toBeHidden();
    await expect(page.locator('#mk_statRow .stat-card')).toHaveCount(5);
    await expect(page.locator('#mk_pillRow .chip')).toHaveCount(16);
    await expect(page.locator('#mk_statRow .stat-card[data-key="goldbar"] .pr')).toHaveText('70,950');
    // รายการก่อน แตะแล้วเป็นหน้ารายตัว (?a=) · ปุ่มกลับ/back ของเบราว์เซอร์คืนรายการ
    await expect(page.locator('#mk_detail')).toBeHidden();
    await page.click('#mk_statRow .stat-card[data-key="gc"]');
    await expect(page).toHaveURL(/invest-gold\.html\?a=gc#markets$/);
    await expect(page.locator('h1:visible')).toHaveText('ทองคำ COMEX'); await expect(page.locator('#mk_list')).toBeHidden();
    await expect(page.locator('#mk_vVerdict')).not.toHaveText('กำลังโหลด…', { timeout: 15000 });
    await page.click('#mk_back');
    await expect(page.locator('#mk_list')).toBeVisible(); await expect(page.locator('h1:visible')).toHaveText('ค่าเงิน & วัตถุดิบ');
    await page.click('#mk_allBox summary'); await page.click('#mk_pillRow .chip[data-key="jpythb"]');
    await expect(page.locator('#mk_dName')).toHaveText('เยนเทียบบาท');
    await expect(page.locator('#mk_histTable tbody tr')).toHaveCount(30);
    // cross: THB=X ÷ JPY=X × 100 ของแท่งสุดท้าย (ทั้งคู่ใช้ชุดเดียวกัน → 100)
    await expect(page.locator('#mk_px')).toHaveText('100.000');
    await page.goBack(); await page.click('#mk_pillRow .chip[data-key="goldjew"]');
    await expect(page.locator('#mk_chartEmpty')).toContainText('ไม่มีข้อมูลย้อนหลัง');
    await expect(page.locator('#mk_goldLink')).toBeVisible(); await expect(page.locator('#mk_vBox')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('tanot:invest:comm:lastKey'))).toBe('goldjew');
    expect(hosts.filter((h) => !/^fonts\.|^api\.chnwt\.dev$/.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('#markets: คุมเงิน/เช็กลิสต์ตามหน่วยสินทรัพย์ · ไม่เรียก /api/ocr · สลับแท็บไม่เพิ่มประวัติ', async ({ page }) => {
    await openGold(page, '?a=gc#markets');
    await expect(page.locator('#mk_list')).toBeHidden(); // ลิงก์ตรงเข้าหน้ารายตัวได้
    await expect(page.locator('#mk_vVerdict')).not.toHaveText('กำลังโหลด…', { timeout: 15000 });
    await unfold(page, '#mk_toolsCard');
    await page.fill('#mk_rcStop', '1990'); await page.click('#mk_rcCalcBtn');
    await expect(page.locator('#mk_rcHeadline')).toContainText('หน่วย');
    await page.click('#mk_chkForm .yn-btn[data-val="no"]'); await page.click('#mk_checkBtn');
    await expect(page.locator('#mk_chkList li')).toHaveCount(7);
    await page.goto('/invest-gold.html#gold');
    expect(new URL(page.url()).hash).toBe('#gold');
    await expect(page.locator('#panel-gold')).toBeVisible();
  });

  test('แท็บเริ่มต้นเป็น #gold · จำแท็บล่าสุดเมื่อไม่มี hash', async ({ page }) => {
    await openGold(page, '#markets');
    await page.goto('/invest-gold.html'); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#ivSubRow a.on')).toHaveText('ค่าเงินและวัตถุดิบ');
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 9: Bitcoin (ขั้น 10)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้า Bitcoin invest-bitcoin.html', () => {
  const PF = [{ qty: 0.05, cost: 60000, ts: 5, cur: 62000, extra: 'keep' }, { qty: 0.1, cost: 55000, ts: 8 }];
  const BJ = [{ en: 60000, ex: 65000, qty: 0.1, pl: 500, ts: 11 }];
  async function openBtc(page, { ai = false } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    const seen = await mockProxy(page, (u) => {
      const d = decodeURIComponent(u);
      if (/alternative\.me/.test(d)) return { body: { data: [{ value: '72', value_classification: 'Greed', timestamp: '1' }] } };
      if (/THB=X|THB%3DX/.test(d)) return { body: { chart: { result: [{ meta: { regularMarketPrice: 36 }, indicators: { quote: [{ close: [36] }] } }] } } };
      if (/range=1y/.test(d)) return { body: yahooChart(120, 60000) };
      return null;
    });
    await page.addInitScript(([pf, bj, ai]) => {
      if (ai) window.TANOT_AI = { enabled: true };
      if (localStorage.getItem('__seeded')) return;
      localStorage.setItem('tanot:invest:btc', JSON.stringify(pf)); localStorage.setItem('tanot:invest:btcjournal', JSON.stringify(bj));
      localStorage.setItem('__seeded', '1');
    }, [PF, BJ, ai]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-bitcoin.html');
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts, seen };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);

  test('ดึงราคา → ไฟจราจร/กราฟ/กลัว-โลภ · แคชชื่อเดิม · ไม่มีสมุดเทรด/Expectancy/Drive · ลิงก์ไปสมุดเทรด #btc · ไม่ออกเน็ตนอกที่อนุญาต', async ({ page }) => {
    const { errors, hosts, seen } = await openBtc(page);
    await expect(page.locator('#fngNum')).toHaveText('72');
    await page.click('#fetchBtn');
    await expect(page.locator('#lightCard')).toBeVisible();
    await expect(page.locator('#chartCard')).toBeVisible();
    await expect(page.locator('#price')).not.toHaveValue('');
    expect(seen.some((u) => /BTC-USD/.test(decodeURIComponent(u)))).toBe(true);
    const cache = await get(page, 'tanot:invest:cache:btc:BTC-USD');
    expect(cache.c.length).toBeGreaterThan(60);
    expect((await get(page, 'tanot:invest:cache:fng')).value).toBe(72);
    await expect(page.locator('#jBox, #jAdd, #eBtn, #driveConnectBtn, #marketSettingsPanel')).toHaveCount(0);
    await expect(page.locator('#journalLink')).toHaveAttribute('href', 'invest-trade-journal.html#btc');
    expect(await page.evaluate(() => [...document.scripts].some((s) => /accounts\.google\.com/.test(s.src)))).toBe(false);
    expect(hosts.filter((h) => !/^fonts\.|^api\.alternative\.me$/.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('พอร์ต: แถวเดิมครบ · เพิ่ม/แก้ราคา/ลบด้วย ts ตรงรูปแบบเดิม · btcjournal ไม่ถูกแตะ', async ({ page }) => {
    await openBtc(page);
    await unfold(page);
    await expect(page.locator('#pfBox tr[data-ts]')).toHaveCount(2);
    await buy(page, '[data-buy=crypto]', { qty: 0.02, price: 70000 });
    const rows = await get(page, 'tanot:invest:btc');
    expect(rows.slice(0, 2)).toEqual(PF);
    expect(Object.keys(rows[2]).sort()).toEqual(['cost', 'qty', 'ts']);
    expect(rows[2]).toMatchObject({ qty: 0.02, cost: 70000 });
    await page.locator('#pfBox tr[data-ts="' + rows[2].ts + '"] .pf-price').fill('71000');
    expect((await get(page, 'tanot:invest:btc'))[2].cur).toBe(71000);
    await expect(page.locator('#pfBox tr[data-ts="' + rows[2].ts + '"] .pf-pl')).toContainText('+$20');
    await page.locator('#pfBox tr[data-ts="' + rows[2].ts + '"] .pf-del').click();
    expect(await get(page, 'tanot:invest:btc')).toEqual(PF);
    expect(await get(page, 'tanot:invest:btcjournal')).toEqual(BJ);
  });

  test('ควรขายไหม: ดึงชุดราคา → คำตัดสิน + 4 ระดับ · ราคาปัจจุบันบันทึกลงแถวเดิม', async ({ page }) => {
    await openBtc(page);
    await page.click('#lotBox > summary');
    await page.locator('#pfBox tr[data-ts="8"] .pf-sell').click();
    await expect(page.locator('#pfBox tr[data-sr="8"] .sell-verdict')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#pfBox tr[data-sr="8"] .sell-levels li')).toHaveCount(4);
    expect((await get(page, 'tanot:invest:btc')).find((r) => r.ts === 8).cur).toBeGreaterThan(0);
  });

  test('คุมเงิน/เช็กลิสต์/DCA/ตัวอย่างกราฟ ตรง InvestCalc (BTC เศษส่วน เสี่ยง ≤ 1%)', async ({ page }) => {
    await openBtc(page);
    await unfold(page, '#toolsCard'); await page.click('#demoBtn');
    await expect(page.locator('#chartSource')).toContainText('ข้อมูลตัวอย่าง');
    await page.fill('#entry', '50000'); await page.fill('#stop', '47500'); await page.fill('#riskPct', '1'); await page.fill('#capital', '10000'); await page.click('#calcBtn');
    const r = C.riskCalc.btc({ capital: 10000, riskPct: 1, entry: 50000, stop: 47500, comm: 0.25, resistance: NaN });
    await expect(page.locator('#riskHeadline')).toContainText(r.qty.toFixed(6));
    await expect(page.locator('#riskKv')).toContainText('$' + Math.round(r.riskUsd));
    await page.click('#saveBtn');
    expect((await get(page, 'tanot:invest:btc')).length).toBe(3);
    await page.click('#chkForm .yn-btn[data-val="yes"]'); await page.click('#checkBtn');
    await expect(page.locator('#chkList li')).toHaveCount(7);
    await expect(page.locator('#chkList')).toContainText('spot');
    const d = C.simulateDCA(100, +(await page.inputValue('#dcaStart')), 15, 60);
    await page.goto('/invest-bitcoin.html?go=dcaTitle'); await page.click('#dcaBtn');
    await expect(page.locator('#dcaValue')).toHaveText('$' + Math.round(d.value).toLocaleString('en-US'));
  });

  test('ตัวแปลงเป็นบาท: ดึงอัตรา → ≈ ฿ ใน headline · อัตราเก็บที่ fxcache เดิม', async ({ page }) => {
    await openBtc(page);
    await unfold(page, '#toolsCard'); await page.click('#demoBtn');
    await page.click('#fxFetchBtn');
    await expect(page.locator('#fxRate')).toHaveValue('36.00');
    expect((await get(page, 'tanot:invest:fxcache')).rate).toBe(36);
    await page.check('#fxShowChk');
    await page.fill('#capital', '10000'); await page.fill('#entry', '50000'); await page.fill('#stop', '47500'); await page.click('#calcBtn');
    await expect(page.locator('#riskHeadline .fx-sub')).toContainText('฿');
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 10: สลาก #gsb #baac #govt (ขั้น 11)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้าสลาก invest-lottery.html', () => {
  const GSB = [{ name: 'ออมสิน 3 ปี', purchDate: '2025-01-01', maturity: '2028-01-01', unitPrice: 100, units: 200, drawFreq: '16', evPerDraw: 0.5, results: { '2025-02-16': 300 }, ts: 12, extra: 'keep' }];
  const BAAC = [{ name: 'ธ.ก.ส. 2 ปี', purchDate: '2026-01-01', maturity: '2028-01-01', unitPrice: 100, units: 50, drawFreq: '1,16', evPerDraw: 0, results: {}, ts: 13 }];
  const TIERS_GSB = { unitPrice: '100', units: '200', purchDate: '2026-10-03', maturity: '2027-10-03', drawFreq: '16', guarRate: '0.5', taxExempt: true, tiers: [{ label: 'ที่ 1', amount: 1000, winners: 10, totalUnits: 1000 }, { label: 'ที่ 2', amount: 100, winners: 100, totalUnits: 1000 }] };
  async function openLottery(page, hash = '', { seed = true } = {}) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    await page.addInitScript(([g, b, ts, seed]) => {
      if (localStorage.getItem('__seeded')) return;
      if (seed) {
        localStorage.setItem('tanot:invest:gsblottery', JSON.stringify(g)); localStorage.setItem('tanot:invest:baaclottery', JSON.stringify(b));
        localStorage.setItem('tanot:invest:gsblottery:tiers', JSON.stringify(ts));
      }
      localStorage.setItem('__seeded', '1');
    }, [GSB, BAAC, TIERS_GSB, seed]);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-lottery.html' + hash);
    await page.waitForSelector('nav.ome-nav');
    return { errors, hosts };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);

  test('ไม่มี hash → #govt (สลากกินแบ่ง) · แท็บออมสิน/ธ.ก.ส. ไม่สร้างแผงและไม่ยิงเน็ต', async ({ page }) => {
    const { errors, hosts } = await openLottery(page);
    await expect(page.locator('#ivSubRow a.on')).toHaveText('สลากกินแบ่ง'); await expect(page.locator('#lotteryTabs')).toBeHidden();
    await expect(page.locator('#panelGovt')).toBeVisible();
    await expect(page.locator('#panelSavings')).toBeHidden();
    await expect(page.locator('#panelSavings .card')).toHaveCount(0);
    await page.click('#ltStats > summary');
    await expect(page.locator('#ltLoadBtn')).toBeVisible();
    expect(hosts.filter((h) => !/^fonts\./.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('#gsb: สมุดเดิมครบ · ค่าฟอร์มจากคีย์ :tiers · คำนวณ EV ตรง InvestCalc · เพิ่ม/บันทึกผล/ลบด้วย ts รูปแบบเดิม', async ({ page }) => {
    const { errors } = await openLottery(page, '#gsb');
    await expect(page.locator('#lotteryTabs [data-tab="gsb"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#gbGuarRate')).toHaveValue('0.5');
    await expect(page.locator('#tierBox tr[data-ti]')).toHaveCount(2);
    await expect(page.locator('#lgBox .log-group-hd')).toHaveText('ออมสิน 3 ปี');
    await page.goto('/invest-lottery.html?go=tiersCardTitle#gsb'); await unfold(page, '#toolsCard'); await page.click('#gbCalcBtn');
    const tiers = TIERS_GSB.tiers, drawsN = C.drawSchedule(new Date(2026, 9, 3), new Date(2027, 9, 3), [16]).length;
    const ev = C.evPerUnitPerDraw(tiers);
    await expect(page.locator('#gbDrawCount')).toHaveText(String(drawsN));
    await expect(page.locator('#gbEvUnit')).toHaveText('฿' + Math.round(ev).toLocaleString('th-TH'));
    const res = C.totalExpectedReturn(20000, 0.5, (new Date(2027, 9, 3) - new Date(2026, 9, 3)) / (365.25 * 86400000), tiers, 200, drawsN, true);
    await expect(page.locator('#gbTotalReturn')).toHaveText('฿' + Math.round(res.totalNet).toLocaleString('th-TH'));
    await page.fill('#cmpDepRate', '1.5'); await page.click('#cmpBtn');
    await expect(page.locator('#cmpOut')).toBeVisible();
    await page.goto('/invest-lottery.html#gsb'); await page.waitForSelector('#lgBox .log-group-hd');
    // บันทึก state ลงคีย์ :tiers รูปแบบเดิม
    const st = await get(page, 'tanot:invest:gsblottery:tiers');
    expect(Object.keys(st).sort()).toEqual(['drawFreq', 'guarRate', 'maturity', 'purchDate', 'taxExempt', 'tiers', 'unitPrice', 'units']);
    // สมุด: เพิ่ม → ฟิลด์ตรงเดิม · บันทึกผลงวดที่ผ่านแล้ว → results ของแถวนั้น · ลบด้วย ts
    const before = await get(page, 'tanot:invest:gsblottery');
    await buy(page, '[data-buy=gsb]', { name: 'ใหม่', date: '2026-01-01', maturity: '2027-01-01' });
    const after = await get(page, 'tanot:invest:gsblottery');
    expect(after[0]).toEqual(before[0]);
    expect(Object.keys(after[1]).sort()).toEqual(['drawFreq', 'evPerDraw', 'maturity', 'name', 'purchDate', 'results', 'ts', 'unitPrice', 'units']);
    const inp = page.locator('#lgBox .draw-input[data-ts="' + after[1].ts + '"]').first();
    await expect(inp).toBeHidden(); await page.locator('#lgBox [data-sched="' + after[1].ts + '"] summary').click();
    await inp.fill('250'); await inp.blur(); await expect(inp).toBeVisible(); // วาดใหม่แล้วตารางยังเปิดค้าง
    const withRes = await get(page, 'tanot:invest:gsblottery');
    expect(Object.values(withRes[1].results)).toEqual([250]);
    expect(withRes[0]).toEqual(before[0]);
    await page.locator('#lgBox .log-del[data-ts="' + after[1].ts + '"]').click();
    expect(await get(page, 'tanot:invest:gsblottery')).toEqual(before);
    expect(errors).toEqual([]);
  });

  test('สลากกินแบ่ง: งวดหน้า (วันที่เลื่อนได้บอกเป็นช่วง) · ตรวจแล้วเลขที่ถูกสว่างเฉพาะหลักที่ตรง · สุ่มไม่ไปแก้เลขที่ตรวจ', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tanot:invest:lottery:latest', JSON.stringify({ date: '2026-10-01', first: '111111', second: [], third: [], threeFirst: ['123', '999'], threeLast: ['000', '222'], twoDigit: '56' })));
    await openLottery(page, '#govt');
    await expect(page.locator('#ltNext')).toHaveText(/^งวดหน้า 16 ต\.ค\. (25)?69 · อีก 13 วัน$/);
    const nd = (y, m, d) => page.evaluate(([y, m, d]) => { const n = /** @type {any} */ (window).__lottery.nextDraw(new Date(y, m - 1, d)); return [n.a, n.b]; }, [y, m, d]);
    expect(await nd(2026, 10, 16)).toEqual(['2026-10-16', '2026-10-16']); // วันออกรางวัล = ยังเป็นงวดนี้
    expect(await nd(2026, 12, 26)).toEqual(['2026-12-30', '2027-01-02']);
    expect(await nd(2027, 1, 17)).toEqual(['2027-01-16', '2027-01-17']);
    expect(await nd(2027, 4, 20)).toEqual(['2027-05-01', '2027-05-02']);
    const lit = () => page.locator('#ltCheckOut .reel-digit').evaluateAll((e) => e.map((x) => (x.classList.contains('hit') ? x.textContent : '-')).join(''));
    for (const [n, want] of [['123456', '123-56'], ['999222', '999222'], ['111111', '111111'], ['345678', '------']]) {
      await page.fill('#ltTicket', n); await page.click('#ltCheckBtn');
      await expect(page.locator('#ltCheckOut .reel-digit')).toHaveCount(6); await expect.poll(lit).toBe(want);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.click('#ltSpinBtn'); await expect(page.locator('#ltSpinFull')).toHaveText(/^\d{6}$/);
    expect(await page.locator('#ltCheckOut .reel-digit').allTextContents()).toEqual(['3', '4', '5', '6', '7', '8']);
    await expect(page.locator('#ltReels .reel-digit')).toHaveCount(6);
  });

  test('#baac: ใช้คีย์ของ ธ.ก.ส. แยกจากออมสิน · สลับแท็บแล้วฟอร์ม/สมุดเปลี่ยนตามชนิด · ข้อความเฉพาะชนิด', async ({ page }) => {
    await openLottery(page, '#gsb');
    await expect(page.locator('#lgBox .log-group-hd')).toHaveText('ออมสิน 3 ปี');
    await page.click('#lotteryTabs [data-tab="baac"]');
    expect(new URL(page.url()).hash).toBe('#baac');
    await expect(page.locator('#lgBox .log-group-hd')).toHaveText('ธ.ก.ส. 2 ปี');
    await expect(page.locator('#gbGuarRate')).toHaveValue('0.1'); // ธ.ก.ส. ไม่มีค่าฟอร์มที่บันทึกไว้ = ค่าเริ่มต้น
    await expect(page.locator('h1')).toContainText('ธ.ก.ส.');
    await page.goto('/invest-lottery.html?go=tiersCardTitle#baac'); await expect(page.locator('#gbPurchDate')).not.toHaveValue(''); // ยังไม่เคยคำนวณ = เติมจากชุดแรกในสมุด
    await unfold(page, '#toolsCard'); await page.fill('#gbPurchDate', '2026-10-03'); await page.fill('#gbMaturity', '2027-10-03');
    await page.fill('#tierBox tr[data-ti="0"] .t-amount', '500'); await page.fill('#tierBox tr[data-ti="0"] .t-winners', '1'); await page.fill('#tierBox tr[data-ti="0"] .t-total', '100');
    await page.click('#gbCalcBtn');
    expect((await get(page, 'tanot:invest:baaclottery:tiers')).tiers[0]).toMatchObject({ amount: 500, winners: 1, totalUnits: 100 });
    expect((await get(page, 'tanot:invest:gsblottery:tiers')).guarRate).toBe('0.5'); // ของออมสินไม่ถูกแตะ
    await page.goto('/invest-lottery.html#baac'); await page.waitForSelector('#lgBox .log-group-hd');
    await page.click('#lotteryTabs [data-tab="gsb"]');
    await expect(page.locator('#lgBox .log-group-hd')).toHaveText('ออมสิน 3 ปี');
    await expect(page.locator('#gbGuarRate')).toHaveValue('0.5');
  });

  test('#govt เปิดครั้งแรก: ตรวจเลข/สุ่มเลข/ช่วงย้อนหลังทำงาน · สุ่มเลขเขียนคีย์เดิม', async ({ page }) => {
    const { errors } = await openLottery(page, '#govt');
    await expect(page.locator('#ltRangeNote')).toBeAttached();
    await page.click('#ltSpinBtn');
    await expect(page.locator('#ltSpinDerived')).toBeVisible({ timeout: 10000 });
    const spins = await get(page, 'tanot:invest:lottery:spins');
    expect(spins.length).toBe(1); expect(spins[0].n).toMatch(/^\d{6}$/);
    expect(errors).toEqual([]);
  });
});


/* ═══════════════════════════════════════════════════════════════════
   หน้า (Playwright) — ส่วนที่ 11: พันธบัตร + แผนธุรกิจ (ขั้น 12)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('หน้าพันธบัตร invest-gov-bond.html', () => {
  const BONDS = [{ name: 'LB30', purchDate: '2025-01-01', maturity: '2030-01-01', face: 100000, coupon: 3, freq: 2, ts: 10, extra: 'keep' }, { name: 'LB26', purchDate: '2024-01-01', maturity: '2026-01-01', face: 50000, coupon: 2.5, freq: 2, ts: 11 }];
  async function openBond(page) {
    const errors = await prepare(page);
    const hosts = trackExternal(page);
    await page.addInitScript((b) => { if (localStorage.getItem('__s')) return; localStorage.setItem('tanot:invest:govbond', JSON.stringify(b)); localStorage.setItem('__s', '1'); }, BONDS);
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto('/invest-gov-bond.html'); await page.waitForSelector('nav.ome-nav');
    return { errors, hosts };
  }
  const get = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
  test('สมุดเดิมครบ + ตารางดอกเบี้ย · YTM ตรง InvestCalc · เพิ่ม/ลบด้วย ts รูปแบบเดิม · ไม่ออกเน็ต', async ({ page }) => {
    const { errors, hosts } = await openBond(page);
    await expect(page.locator('#lgBox .log-group-hd')).toHaveCount(2);
    await page.goto('/invest-gov-bond.html?go=calcTitle'); await unfold(page, '#toolsCard'); await page.fill('#bfFace', '100000'); await page.fill('#bfCoupon', '3'); await page.selectOption('#bfFreq', '2'); await page.fill('#bfPrice', '98000'); await page.fill('#bfYears', '5'); await page.click('#bfCalcBtn');
    const y = C.solveYTM(98000, 100000, 3, 2, 5);
    await expect(page.locator('#bfYtm')).toHaveText(y.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%');
    await page.click('#cmpBtn'); await expect(page.locator('#cmpOut')).toBeVisible();
    await page.goto('/invest-gov-bond.html');
    const before = await get(page, 'tanot:invest:govbond');
    await buy(page, '[data-buy=bond]', { name: 'ใหม่', date: '2026-10-01', maturity: '2028-10-01' });
    const after = await get(page, 'tanot:invest:govbond');
    expect(after.slice(0, 2)).toEqual(before);
    expect(Object.keys(after[2]).sort()).toEqual(['coupon', 'face', 'freq', 'maturity', 'name', 'purchDate', 'ts']);
    await page.locator('#lgBox .log-del[data-ts="' + after[2].ts + '"]').click();
    expect(await get(page, 'tanot:invest:govbond')).toEqual(before);
    expect(hosts.filter((h) => !/^fonts\./.test(h))).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe('หน้าแผนธุรกิจ invest-business.html', () => {
  const PLANS = [{ name: 'ขายขนม', startup: 20000, fixed: 5000, price: 50, varCost: 20, vol: 300, profitPerUnit: 30, breakevenUnits: 166.7, paybackMonths: 2.3, monthlyProfitAtVol: 4000, ts: 21, extra: 'keep' }];
  test('บันทึกไอเดียเดิมครบ · จุดคุ้มทุนตรงสูตร · เพิ่ม/ลบด้วย ts รูปแบบเดิม · เช็กลิสต์ทำงาน', async ({ page }) => {
    const errors = await prepare(page);
    await page.addInitScript((p) => { if (localStorage.getItem('__s')) return; localStorage.setItem('tanot:invest:bizplan', JSON.stringify(p)); localStorage.setItem('__s', '1'); }, PLANS);
    await page.goto('/invest-business.html'); await page.waitForSelector('nav.ome-nav');
    await expect(page.locator('#bzLogBox tbody tr')).toHaveCount(1);
    await page.fill('#bzStartup', '30000'); await page.fill('#bzFixed', '6000'); await page.fill('#bzPrice', '100'); await page.fill('#bzVar', '40'); await page.fill('#bzVol', '200'); await page.click('#bzCalcBtn');
    await expect(page.locator('#bzBreakeven')).toContainText('100'); // 6000 ÷ (100−40)
    await expect(page.locator('#bzProfitUnit')).toContainText('60');
    const before = JSON.parse(await page.evaluate(() => localStorage.getItem('tanot:invest:bizplan')));
    await page.fill('#bzIdeaName', 'ไอเดียใหม่'); await page.click('#bzAddBtn');
    const after = JSON.parse(await page.evaluate(() => localStorage.getItem('tanot:invest:bizplan')));
    expect(after[0]).toEqual(before[0]);
    expect(Object.keys(after[1]).sort()).toEqual(['breakevenUnits', 'fixed', 'monthlyProfitAtVol', 'name', 'paybackMonths', 'price', 'profitPerUnit', 'startup', 'ts', 'varCost', 'vol']);
    expect(after[1]).toMatchObject({ name: 'ไอเดียใหม่', startup: 30000, breakevenUnits: 100, monthlyProfitAtVol: 6000 });
    await page.locator('#bzLogBox .log-del[data-ts="' + after[1].ts + '"]').click();
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tanot:invest:bizplan')))).toEqual(before);
    await unfold(page); await page.click('#bzChkBtn');
    await expect(page.locator('#bzChkResult')).toBeVisible();
    expect(errors).toEqual([]);
  });
});


/* ═══════════════════════════════════════════════════════════════════
   เมนู + ค้นหาด่วน + แคชเก่า (ขั้น 13)
   ═══════════════════════════════════════════════════════════════════ */
test.describe('เมนูการลงทุน 9 รายการ + แท็บ + palette', () => {
  test('invest.children = 9 รายการตามลำดับ · มี tabs ตามที่ออกแบบ · INVEST_CATS คงรูปแบบ {key,label,icon,page}', async ({ page }) => {
    await prepare(page);
    await page.goto('/invest.html'); await page.waitForSelector('nav.ome-nav');
    const info = await page.evaluate(() => {
      let inv = null; (function f(ns) { ns.forEach((n) => { if (n.key === 'invest') inv = n; else if (n.children) f(n.children); }); })(window.OME_MENU);
      return { keys: inv.children.map((c) => c.key), tabs: Object.fromEntries(inv.children.filter((c) => c.tabs).map((c) => [c.key, c.tabs.map((x) => x.hash)])), href: inv.children.map((c) => c.href), cats: window.INVEST_CATS.map((c) => Object.keys(c).sort().join(',')) };
    });
    expect(info.keys).toEqual(['stock', 'fund', 'gold', 'bitcoin', 'gov-bond', 'lottery', 'journal', 'news', 'business']);
    expect(info.tabs).toEqual({ stock: ['th', 'us', 'scan', 'paper'], fund: ['th', 'global'], gold: ['gold', 'markets'], lottery: ['gsb', 'baac', 'govt'] });
    expect(new Set(info.cats)).toEqual(new Set(['icon,key,label,page']));
    for (const h of info.href) expect(require('fs').existsSync(path.join(__dirname, '..', h.split('#')[0]))).toBe(true);
    // ไม่ลิงก์ไปหน้า redirect เดิม
    for (const h of info.href) expect(Object.keys(STUBS)).not.toContain(h.split('#')[0]);
  });
  test('หน้าที่มีแท็บ: เมนู active เมื่อ path ตรงโดยไม่สน hash (invest-stock.html#us ยังไฮไลต์ "หุ้น")', async ({ page }) => {
    await prepare(page);
    await page.goto('/invest-stock.html#us'); await page.waitForSelector('nav.ome-nav');
    const active = await page.evaluate(() => [...document.querySelectorAll('.ome-menu-link.active')].map((a) => a.textContent.trim()));
    expect(active).toContain('หุ้น');
    await page.goto('/invest-lottery.html#baac'); await page.waitForSelector('nav.ome-nav');
    expect(await page.evaluate(() => [...document.querySelectorAll('.ome-menu-link.active')].map((a) => a.textContent.trim()))).toContain('สลาก');
  });
  test('ค้นหาด่วน: พิมพ์ "ออมสิน" → แท็บสลากออมสิน → Enter ไป invest-lottery.html#gsb', async ({ page }) => {
    await prepare(page);
    await page.goto('/index.html'); await page.waitForSelector('nav.ome-nav');
    await page.keyboard.press('Control+k');
    await page.fill('.ome-pal-input', 'ออมสิน');
    await expect(page.locator('.ome-pal-row').first()).toContainText('สลากออมสิน');
    await page.keyboard.press('Enter');
    await page.waitForURL(/invest-lottery(\.html)?#gsb$/);
    await expect(page.locator('#lotteryTabs [data-tab="gsb"]')).toHaveAttribute('aria-selected', 'true');
  });
  test('ล้างแคชเก่าตอนโหลดหน้าลงทุน: แคช hub/comm/btc:fng หายครั้งเดียว · คีย์ข้อมูลผู้ใช้ไม่หายสักคีย์', async ({ page }) => {
    await prepare(page);
    const USER = { 'tanot:invest:thstock': [{ sym: 'PTT', shares: 1, cost: 1, ts: 1 }], 'tanot:invest:gold': [{ type: 'bar', unit: 'baht', amt: 1, price: 1, weight: 1, ts: 2 }], 'tanot:invest:portfolio': { cash: 1, startCash: 1, holdings: [], tx: [] }, 'tanot:invest:hub:history': [1], 'tanot:invest:nav': { 'th:X': { nav: 1 } } };
    await page.addInitScript((u) => {
      if (localStorage.getItem('__s')) return;
      Object.keys(u).forEach((k) => localStorage.setItem(k, JSON.stringify(u[k])));
      ['tanot:invest:cache:hub:q:bk:PTT', 'tanot:invest:cache:comm:q:CL=F', 'tanot:invest:cache:btc:fng', 'tanot:invest:cache:gold:dxy', 'tanot:invest:newscache:PTT', 'tanot:invest:cache:comm:thaigold'].forEach((k) => localStorage.setItem(k, '{"ts":1}'));
      localStorage.setItem('tanot:invest:newscache:q:PTT', '{"ts":1,"items":[]}'); // รูปแบบใหม่ ต้องอยู่
      localStorage.setItem('__s', '1');
    }, USER);
    await page.goto('/invest-news.html'); await page.waitForSelector('nav.ome-nav');
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => /cache/.test(k)));
    expect(left).toEqual(['tanot:invest:newscache:q:PTT']);
    for (const k of Object.keys(USER)) expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k)).toEqual(USER[k]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tanot:invest:ui')).cleaned)).toBe(1);
  });
});


test.describe('ไม่ออกเน็ตนอกที่อนุญาต (ทั้ง 10 หน้า + ทุกแท็บ)', () => {
  const PAGES = ['invest.html', 'invest-stock.html#th', 'invest-stock.html#us', 'invest-stock.html#scan', 'invest-stock.html#paper', 'invest-fund.html#th', 'invest-fund.html#global',
    'invest-gold.html#gold', 'invest-gold.html#markets', 'invest-bitcoin.html', 'invest-gov-bond.html', 'invest-lottery.html#gsb', 'invest-lottery.html#baac', 'invest-lottery.html#govt',
    'invest-trade-journal.html#all', 'invest-news.html', 'invest-business.html'];
  test('ทุกหน้า/แท็บ: ไม่มี host proxy สาธารณะ/rss2json/tanot-cors-proxy และไม่เรียก /api/ocr', async ({ page }) => {
    await prepare(page);
    const hosts = trackExternal(page), ocr = [];
    page.on('request', (r) => { if (/\/api\/ocr/.test(r.url())) ocr.push(r.url()); });
    await mockProxy(page, () => null);
    await page.clock.setFixedTime(new Date(NOW));
    for (const p of PAGES) {
      await page.goto('/' + p); await page.waitForSelector('nav.ome-nav');
      await page.waitForTimeout(400);
    }
    expect(hosts.filter((h) => FORBIDDEN_HOSTS.test(h))).toEqual([]);
    expect(hosts.filter((h) => !FONT_HOSTS.test(h) && !/^(api\.chnwt\.dev|api\.alternative\.me|raw\.githubusercontent\.com|openlibrary\.org)$/.test(h))).toEqual([]);
    expect(ocr).toEqual([]);
  });
});

/* ═══ ลงรายการซื้อแบบเดียวทุกชนิด (invest-buy.js) — แถวที่เขียนต้องเหมือนฟอร์มเดิมทุกฟิลด์ (fixture = แถวจริงที่ฟอร์มเดิมเขียนก่อนถูกถอด) ═══ */
const BUY_OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'invest-buy-rows.json'), 'utf8'));
const BUY_NOW = Date.parse('2026-10-03T05:00:00Z'); // เสาร์ 12:00 น. ไทย
const BUY_IN = {
  stockTh: ['stockTh', { sym: ' scb.bk ', qty: 100, price: 110.5 }], stockUs: ['stockUs', { sym: 'brk-b', qty: 0.5, price: 412.35 }], crypto: ['crypto', { qty: 0.0215, price: 70000.5 }],
  goldBar: ['gold', { type: 'bar', unit: 'baht', amt: 10000, price: 42050 }], goldGram: ['gold', { type: 'jewelry', unit: 'gram', amt: 10000, price: 2500.75 }],
  fundTh: ['fundTh', { name: ' SCB-RMF ', cat: 'rmf', amt: 10000, price: 12.3456 }], fundGlobal: ['fundGlobal', { cls: 'ปันผล', amt: 3000, price: 15.5 }],
  bond: ['bond', { name: ' ออมทดสอบ ', date: '2026-09-15', maturity: '2031-09-15', face: 50000, coupon: 2.75, freq: 4 }],
  gsb: ['gsb', { name: 'สลากทดสอบ', date: '2026-09-20', maturity: '2028-09-20', unitPrice: 20, units: 500, draw: '1,16', ev: 0.0123 }],
  baac: ['baac', { name: 'สลากเกษตร', date: '2026-09-20', maturity: '2029-09-20', unitPrice: 100, units: 10, draw: '16', ev: 0 }]
};
test.describe('ลงรายการซื้อ: สูตร', () => {
  test('ทุกชนิด: ซื้อวันนี้ = แถวเดิมทุกตัวอักษร (ชื่อฟิลด์ ลำดับ ค่า)', () => {
    expect(Object.keys(BUY_IN).sort()).toEqual(Object.keys(BUY_OLD).sort());
    for (const k of Object.keys(BUY_IN)) {
      const [kind, f] = BUY_IN[k];
      const r = C.buyRow(kind, Object.assign({ date: '2026-10-03', drawFreq: f.draw }, f), [], BUY_NOW);
      expect(JSON.stringify([r.row]), k).toBe(BUY_OLD[k].raw);
      expect('tanot:invest:' + C.BUY_KEYS[kind], k).toBe(BUY_OLD[k].key);
    }
  });
  test('วันที่ซื้อย้อนหลังอยู่ใน ts: วันเดียวกันทั้งไทย นิวยอร์ก UTC · ไม่ซ้ำ · สองเครื่องไม่ชนกัน', () => {
    const day = (ts, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(ts);
    for (const d of ['2024-02-29', '2026-01-01', '2026-07-31', '2026-12-31']) {
      for (const now of [BUY_NOW, BUY_NOW + 3599999]) {
        const ts = C.buyTs(d, now + 90 * 86400000, []);
        expect([C.thaiDate(ts), day(ts, 'America/New_York'), day(ts, 'UTC')]).toEqual([d, d, d]);
      }
    }
    const list = [];
    for (let i = 0; i < 5; i++) list.push({ ts: C.buyTs('2026-09-01', BUY_NOW, list) });
    expect(new Set(list.map((r) => r.ts)).size).toBe(5);
    expect(C.buyTs('2026-09-01', BUY_NOW, [])).not.toBe(C.buyTs('2026-09-01', BUY_NOW + 4321, []));
    expect(C.buyTs('2026-10-03', BUY_NOW, [{ ts: BUY_NOW }])).toBe(BUY_NOW + 1);
  });
  test('ค่าที่กรอกผิดบอกช่อง ไม่มีแถว · วันในอนาคตไม่รับ', () => {
    const f = { date: '2026-10-01', sym: 'PTT', qty: 1, price: 1, amt: 1, name: 'x', maturity: '2027-10-01', face: 1, coupon: 0, unitPrice: 1, units: 1 };
    const err = (k, o) => C.buyRow(k, Object.assign({}, f, o), [], BUY_NOW).err;
    expect([err('stockTh', { date: '2026-10-04' }), err('stockTh', { date: '' }), err('stockTh', { sym: ' ' }), err('stockUs', { qty: 0 }), err('crypto', { price: NaN }), err('gold', { amt: -1 }), err('fundTh', { name: ' ' }), err('fundGlobal', { price: 0 }),
      err('bond', { maturity: '2026-10-01' }), err('bond', { coupon: NaN }), err('bond', { face: 0 }), err('gsb', { units: 0 }), err('baac', { unitPrice: 0 }), err('bond', {})])
      .toEqual(['date', 'date', 'sym', 'qty', 'price', 'amt', 'name', 'price', 'maturity', 'coupon', 'face', 'units', 'unitPrice', undefined]);
  });
  test('ล็อตที่มีอยู่รวมเป็นตัวเดียวกัน · ราคาปิดของวันที่เลือก', () => {
    expect(C.buyLots('stockTh', { sym: 'ptt.bk' }, [{ sym: 'PTT', shares: 10, cost: 3, ts: 1 }, { sym: 'AOT', shares: 1, cost: 1, ts: 2 }, null])).toEqual([{ q: 10, c: 30, ts: 1 }]);
    const g = C.buyLots('gold', { type: 'bar' }, [{ type: 'bar', unit: 'gram', amt: 100, weight: 15.244, ts: 1 }, { type: 'jewelry', unit: 'baht', amt: 1, weight: 1, ts: 2 }]);
    expect(g.length).toBe(1); expect(g[0].q).toBeCloseTo(1, 3);
    const T = ['2026-09-25', '2026-10-01', '2026-10-02'], P = [10, 11, 12];
    expect([C.closeOn(T, P, '2026-10-02'), C.closeOn(T, P, '2026-10-03'), C.closeOn(T, P, '2026-09-28')]).toEqual([{ price: 12, day: '2026-10-02' }, { price: 12, day: '2026-10-02' }, { price: 10, day: '2026-09-25' }]);
    expect([C.closeOn(T, P, '2026-09-24'), C.closeOn(T, P, '2026-10-20'), C.closeOn([], [], '2026-10-01'), C.closeOn(['2026-10-01'], [null], '2026-10-01')]).toEqual([null, null, null, null]);
  });
});

test.describe('ลงรายการซื้อ: กล่อง', () => {
  async function open(page, url, opt = {}) {
    const errors = await prepare(page);
    if (opt.proxy) await mockProxy(page, opt.proxy);
    if (opt.data) await page.addInitScript((d) => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); Object.keys(d).forEach((k) => localStorage.setItem(k, JSON.stringify(d[k]))); }, opt.data);
    await page.clock.setFixedTime(new Date(BUY_NOW));
    await page.setViewportSize(opt.size || { width: 390, height: 844 });
    await page.goto('/' + url, { waitUntil: 'load' }); await page.waitForSelector('nav.ome-nav');
    return errors;
  }
  const rows = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), 'tanot:invest:' + key);

  for (const w of [390, 1100]) test('ทุกชนิดจากปุ่มเดียวในหน้าภาพรวม เขียนแถวเดียวกับฟอร์มเดิม · ' + w + 'px', async ({ page }) => {
    test.setTimeout(90000);
    const errors = await open(page, 'invest.html', { size: { width: w, height: 844 } });
    for (const k of Object.keys(BUY_IN)) {
      const [kind, f] = BUY_IN[k], stock = kind.startsWith('stock');
      await page.evaluate((key) => localStorage.removeItem(key), BUY_OLD[k].key);
      await page.click('.iv-add'); if (await page.locator('.buy-more').count()) await page.click('.buy-more summary');
      await page.click('#buyDlg [data-kind=' + kind + ']');
      await fillBuy(page, f); await page.click('#buySave'); await expect(page.locator('#buyDlg')).toBeHidden();
      const got = (await rows(page, BUY_OLD[k].key.slice(13))).pop(), want = JSON.parse(BUY_OLD[k].raw)[0];
      if (stock) { expect(C.thaiDate(got.ts), 'เสาร์ = ศุกร์ก่อนหน้า').toBe('2026-10-02'); want.ts = got.ts; }
      expect(JSON.stringify(got), k).toBe(JSON.stringify(want));
    }
    expect(errors).toEqual([]);
  });

  test('ซื้อเพิ่มตัวที่ถืออยู่ = 4 แตะ · ราคาเติมจากราคาปิดของวันที่เลือก · สมุดบัญชีเปลี่ยนทันที · แถวเดิมไม่ถูกแตะ', async ({ page }) => {
    const old = [{ sym: 'PTT', shares: 200, cost: 30, ts: BUY_NOW - 90 * 86400000, note: 'x' }];
    const errors = await open(page, 'invest.html', { data: { 'tanot:invest:thstock': old }, proxy: (u) => /PTT\.BK/.test(u) ? { body: yahooChart(275, 20) } : { body: yahooChart(275, 30) } });
    await page.click('.iv-add'); await page.click('#buyDlg [data-held="0"]'); await page.click('[data-same]');
    await expect(page.locator('#buyPrice')).not.toHaveValue('');
    const p1 = +await page.inputValue('#buyPrice'), i = Math.round((Date.parse('2026-10-02') - 1767225600000) / 86400000);
    expect(p1).toBeCloseTo(20 + i * 0.1 + 0.1, 2);
    await expect(page.locator('#buySum')).toContainText('400');
    await page.click('#buySave');
    const r = await rows(page, 'thstock');
    expect(r[0]).toEqual(old[0]); expect(r[1]).toMatchObject({ sym: 'PTT', shares: 200, cost: p1 }); expect(r.length).toBe(2);
    await expect(page.locator('.toast-region')).toContainText('PTT');
    await expect(page.locator('main')).toContainText('400 หุ้น');
    expect(errors).toEqual([]);
  });

  test('ปฏิทิน: เสาร์อาทิตย์กับอนาคตกดไม่ได้ · จุดวันที่เคยซื้อ · เปลี่ยนวัน = ราคาใหม่ แต่ราคาที่พิมพ์เองไม่ถูกทับ', async ({ page }) => {
    await open(page, 'invest-stock.html', { data: { 'tanot:invest:thstock': [{ sym: 'PTT', shares: 1, cost: 1, ts: Date.parse('2026-09-15T14:00:00+07:00') }] }, proxy: (u) => /PTT\.BK/.test(u) ? { body: yahooChart(275, 20) } : null });
    await page.click('#pfOpen'); await page.click('#buyDlg [data-held="0"]');
    await expect(page.locator('#buyPrice')).not.toHaveValue(''); const a = await page.inputValue('#buyPrice');
    await page.click('#buyOn'); await expect(page.locator('#buyPrice')).toBeHidden(); // จอแคบ: กางปฏิทินแล้วเห็นแค่วันที่กับปฏิทิน
    for (const d of ['2026-10-03', '2026-10-05', '2026-10-31']) await expect(page.locator('[data-d="' + d + '"]')).toBeDisabled();
    await page.selectOption('#buyMon', '9'); await expect(page.locator('[data-d="2026-09-15"]')).toHaveClass(/mark/); await expect(page.locator('[data-d="2026-09-19"]')).toBeDisabled();
    await page.click('[data-d="2026-09-10"]'); await expect(page.locator('#buyCal')).toBeHidden(); await expect(page.locator('#buyPrice')).toBeVisible();
    await expect(page.locator('#buyPrice')).not.toHaveValue(''); expect(await page.inputValue('#buyPrice')).not.toBe(a);
    await page.fill('#buyPrice', '33.33'); await page.click('#buyOn'); await page.click('[data-d="2026-09-11"]');
    await expect(page.locator('#buyPrice')).toHaveValue('33.33');
    await page.fill('#buyQty', '5'); await page.click('#buySave');
    const r = (await rows(page, 'thstock')).pop();
    expect([C.thaiDate(r.ts), r.cost]).toEqual(['2026-09-11', 33.33]);
  });

  test('ปุ่มลูกศรบนปฏิทินข้ามเดือนและวันหยุด · ก่อนวันที่มีข้อมูล = ไม่เดาราคา', async ({ page }) => {
    await open(page, 'invest-stock.html', { size: { width: 1100, height: 844 }, proxy: (u) => /PTT\.BK/.test(u) ? { body: yahooChart(275, 20) } : null });
    await page.click('#pfOpen'); await page.click('#buyDlg [data-kind=stockTh]'); await page.fill('#buySymbol', 'PTT'); await page.click('[data-d="2026-10-01"]'); // กดวันทันทีหลังพิมพ์ชื่อ ต้องติด
    await expect(page.locator('[data-d="2026-10-01"]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('[data-d="2026-10-01"]')).toBeFocused();
    await page.keyboard.press('ArrowUp'); await expect(page.locator('[data-d="2026-09-24"]')).toBeFocused();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(page.locator('[data-d="2026-09-28"]')).toBeFocused();
    await page.keyboard.press('Enter'); await expect(page.locator('[data-d="2026-09-28"]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#buyDlg')).toBeVisible();
    await pickDay(page, '2025-06-02'); await expect(page.locator('#buyPx')).toHaveText('ไม่มีราคาของวันนี้ในระบบ'); await expect(page.locator('#buyPrice')).toHaveValue('');
  });

  test('เครื่องเขียนไม่ได้ = กล่องไม่ปิด บอกว่าไม่ได้บันทึก ข้อมูลเดิมครบ', async ({ page }) => {
    const old = [{ qty: 1, cost: 1, ts: 5 }];
    await open(page, 'invest-bitcoin.html', { data: { 'tanot:invest:btc': old } });
    await page.locator('[data-buy=crypto]').click(); await fillBuy(page, { qty: 0.5, price: 60000 });
    await page.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'tanot:invest:btc') throw new DOMException('full', 'QuotaExceededError'); return s.apply(this, arguments); }; });
    await page.click('#buySave');
    await expect(page.locator('#buyMsg')).not.toBeEmpty(); await expect(page.locator('#buyDlg')).toBeVisible(); await expect(page.locator('#buyQty')).toHaveValue('0.5');
    expect(await rows(page, 'btc')).toEqual(old);
  });

  test('กองทุนลดหย่อนที่ลงย้อนหลังนับสิทธิ์จากวันที่ซื้อจริง · จอแคบตารางสมุดไม่ล้นข้าง', async ({ page }) => {
    await open(page, 'invest-fund.html');
    await buy(page, '[data-buy=fundTh]', { name: 'ESG-T', cat: 'esg', date: '2024-03-04', amt: 1000, price: 10 });
    await expect(page.locator('#th_lgBox')).toContainText('4 มี.ค. 67');
    const r = await rows(page, 'thaifund'); expect(C.thaiDate(r[0].ts)).toBe('2024-03-04');
    await unfold(page);
    const tb = page.locator('.table.ledger').first(); await expect(tb.locator('td[data-l]').first()).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll('.table.ledger')].every((t) => t.parentElement.scrollWidth <= t.parentElement.clientWidth))).toBe(true);
  });
});

/* ═══ ขายหุ้น (InvestCalc.sellRow + กล่องใน invest-buy.js) — เขียนสองคีย์: ที่ถือ + สมุดเทรด ═══ */
test.describe('ขายหุ้น: สูตร', () => {
  const H = [{ sym: 'PTT', shares: 100, cost: 30, ts: 1, note: 'keep', cur: 9 }, { sym: 'AOT', shares: 5, cost: 60, ts: 2 }, { sym: 'ptt.bk', shares: 300, cost: 40, ts: 3 }];
  const f = (o) => Object.assign({ sym: 'PTT', qty: 100, price: 50 }, o);
  const held = (rows) => C.sellHeld('PTT', rows);
  test('ขายบางส่วนจากหลายล็อต: ทุน = ทุนเฉลี่ยที่หน้าแสดง · ทุนเฉลี่ยที่เหลือเท่าเดิม · กำไรรวมไม่หาย · ฟิลด์อื่น/หุ้นอื่นคงเดิม', () => {
    const before = JSON.stringify(H), r = C.sellRow(f(), H, [], 777);
    expect(r.row).toEqual({ sym: 'PTT', en: 37.5, ex: 50, sh: 100, pl: 1250, ts: 777 }); // (100×30+300×40)/400 = 37.5
    expect(r.holds).toEqual([{ sym: 'PTT', shares: 75, cost: 30, ts: 1, note: 'keep', cur: 9 }, H[1], { sym: 'ptt.bk', shares: 225, cost: 40, ts: 3 }]);
    expect(held(r.holds)).toMatchObject({ qty: 300, avg: 37.5 }); expect(r.left).toBe(300);
    const un = (rows, p) => rows.filter((x) => /ptt/i.test(x.sym)).reduce((s, x) => s + (p - x.cost) * x.shares, 0);
    expect(r.row.pl + un(r.holds, 50)).toBeCloseTo(un(H, 50), 6);
    expect(JSON.stringify(H)).toBe(before);
  });
  test('ล็อตที่หารไม่ลงตัว/เศษหุ้น: รวมแล้วต้องเท่าที่เหลือพอดี ขายต่อจนหมดได้', () => {
    let rows = [1, 2, 3].map((i) => ({ sym: 'AAPL', shares: 0.1 * i, cost: 100 + i, ts: i })), j = [];
    for (const q of [0.07, 0.11, 0.2]) { const r = C.sellRow({ sym: 'AAPL', qty: q, price: 120 }, rows, j, 5); expect(r.err).toBeUndefined(); rows = r.holds; j.push(r.row); }
    const h = C.sellHeld('AAPL', rows); expect(h.qty).toBe(0.22); expect(h.avg).toBeCloseTo((0.1 * 101 + 0.2 * 102 + 0.3 * 103) / 0.6, 5);
    expect(C.sellRow({ sym: 'AAPL', qty: 0.22, price: 1 }, rows, j, 5)).toMatchObject({ holds: [], left: 0 });
    expect(new Set(j.map((x) => x.ts)).size).toBe(3);
  });
  test('ขายหมด = แถวหาย หุ้นอื่นอยู่ครบ · ขายเกิน/ค่าผิด = บอกช่อง · ล็อตไม่มีต้นทุน = ต้องใส่ทุนเอง', () => {
    expect(C.sellRow(f({ qty: 400 }), H, [], 1)).toMatchObject({ holds: [H[1]], left: 0 });
    const err = (o, h) => C.sellRow(f(o), h || H, [], 1).err;
    expect([err({ qty: 400.01 }), err({ qty: 0 }), err({ qty: NaN }), err({ price: 0 }), err({ price: NaN }), err({}, []), err({ qty: 100 }, [])]).toEqual(['over', 'qty', 'qty', 'price', 'price', 'over', 'over']);
    const blank = [{ sym: 'PTT', shares: 10, ts: 1 }];
    expect(err({ qty: 5 }, blank)).toBe('avg'); expect(C.sellRow(f({ qty: 5, avg: 20 }), blank, [], 1).row).toMatchObject({ en: 20, pl: 150 });
    expect(C.sellRow(f({ avg: 1 }), H, [], 1).row.en).toBe(37.5); // รู้ทุนจริงแล้วไม่ใช้ค่าที่ส่งมา
  });
});
test.describe('วันที่ขาย: สูตร', () => {
  const C = require('../invest-calc.js'), day = (d) => Date.parse(d + 'T14:10:00+07:00');
  const H = [{ sym: 'PTT', shares: 10, cost: 30, ts: day('2026-09-15') }, { sym: 'PTT', shares: 10, cost: 40, ts: day('2026-09-01') }];
  const run = (date, j = [], h = H) => C.sellRow({ sym: 'PTT', qty: 5, price: 50, date }, h, j, BUY_NOW + 4321);
  test('วันอยู่ใน ts แบบเดียวกับกล่องซื้อ ไม่ซ้ำกับแถวเดิม · ไม่ส่งวัน = ตอนนี้ · อนาคต/ก่อนล็อตแรก/รูปแบบผิด = date', () => {
    expect(run('2026-09-20').row.ts).toBe(C.buyTs('2026-09-20', BUY_NOW + 4321, [])); expect(C.thaiDate(run('2026-09-20').row.ts)).toBe('2026-09-20');
    const j = [run('2026-09-20').row]; expect(run('2026-09-20', j).row.ts).toBe(j[0].ts + 1);
    expect(run('2026-10-03').row.ts).toBe(BUY_NOW + 4321); expect(run(undefined).row.ts).toBe(BUY_NOW + 4321);
    expect(run('2026-09-01').err).toBeUndefined();
    for (const d of ['2026-08-31', '2026-10-04', '', '1/9/2026']) expect(run(d).err, d).toBe('date');
  });
  test('วันแรกที่ขายได้: หุ้นที่ลงไว้วันเสาร์ถอยไปวันศุกร์ · ทองไม่ถอย · มีล็อตที่ไม่รู้วัน = ไม่กัน · ts อนาคต = วันนี้', () => {
    expect(C.sellFrom('PTT', H, 'stockTh', BUY_NOW)).toBe('2026-09-01');
    expect(C.sellFrom('PTT', [{ sym: 'PTT', shares: 1, cost: 1, ts: BUY_NOW }], 'stockTh', BUY_NOW)).toBe('2026-10-02');
    expect(C.sellFrom('bar', [{ type: 'bar', weight: 1, amt: 1, ts: BUY_NOW }], 'gold', BUY_NOW)).toBe('2026-10-03');
    expect(C.sellFrom('bar', [{ type: 'bar', weight: 1, amt: 1, ts: BUY_NOW + 9e9 }], 'gold', BUY_NOW)).toBe('2026-10-03');
    expect(C.sellFrom('PTT', H.concat([{ sym: 'PTT', shares: 1, cost: 1 }]), 'stockTh', BUY_NOW)).toBeNull();
  });
});
test.describe('ขายหุ้น: กล่อง', () => {
  const FRI = Date.parse('2026-10-02T14:00:00+07:00'); // วันนี้เสาร์ → ขายหุ้นตั้งต้นที่วันศุกร์
  const HOLD = [{ sym: 'PTT', shares: 100, cost: 30, ts: 1, note: 'keep' }, { sym: 'AOT', shares: 5, cost: 60, ts: 2 }, { sym: 'PTT', shares: 300, cost: 40, ts: 3 }];
  const JR = [{ sym: 'AOT', en: 1, ex: 2, sh: 3, pl: 3, ts: 9, extra: 'x' }];
  async function open(page, data, url = '?sym=PTT#th') {
    const errors = await prepare(page);
    await mockProxy(page, (u) => (/range=/.test(u) ? { body: yahooChart(275, 20) } : /news\.google/.test(u) ? { body: '<rss><channel></channel></rss>' } : null));
    await page.addInitScript((d) => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); Object.keys(d).forEach((k) => localStorage.setItem('tanot:invest:' + k, JSON.stringify(d[k]))); }, data);
    await page.clock.setFixedTime(new Date(BUY_NOW)); await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/invest-stock.html' + url); await expect(page.locator('#chartCard')).toBeVisible();
    return errors;
  }
  const raw = (page, k) => page.evaluate((x) => localStorage.getItem('tanot:invest:' + x), k);
  const rows = async (page, k) => JSON.parse(await raw(page, k));
  const failOn = (page, k) => page.evaluate((key) => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (x) { if (x === key) throw new DOMException('full', 'QuotaExceededError'); return s.apply(this, arguments); }; }, 'tanot:invest:' + k);

  test('ขายบางส่วน: ราคาเติมให้ · ลดที่ถือ + แถวสมุดเทรดหน้าตาเดียวกับฟอร์มเดิม · กดซ้ำไม่ขายซ้ำ · สมุดเทรดเห็นไม้นี้', async ({ page }) => {
    const errors = await open(page, { thstock: HOLD, thjournal: JR });
    await page.click('#stkSell');
    await expect(page.locator('#sellPrice')).not.toHaveValue(''); await page.fill('#sellQty', '100'); await page.fill('#sellPrice', '50');
    await expect(page.locator('#buySum')).toContainText('฿5,000'); await expect(page.locator('#buySum')).toContainText('+฿1,250'); await expect(page.locator('#buySum')).toContainText('300 หุ้น');
    await page.evaluate(() => { const b = document.querySelector('#sellSave'); b.click(); b.click(); document.querySelector('#buyDlg form').requestSubmit(); });
    await expect(page.locator('#buyDlg')).toBeHidden(); await expect(page.locator('.toast-region')).toContainText('+฿1,250');
    const h = await rows(page, 'thstock'), j = await rows(page, 'thjournal');
    expect(h).toEqual([{ ...HOLD[0], shares: 75 }, HOLD[1], { ...HOLD[2], shares: 225 }]);
    expect(j.length).toBe(2); expect(j[0]).toEqual(JR[0]);
    expect(Object.keys(j[1])).toEqual(['sym', 'en', 'ex', 'sh', 'pl', 'ts']); expect(j[1]).toEqual({ sym: 'PTT', en: 37.5, ex: 50, sh: 100, pl: 1250, ts: FRI });
    await expect(page.locator('#heldStrip')).toContainText('300'); await expect(page.locator('#heldStrip')).toContainText('฿37.50');
    await page.goto('/invest-trade-journal.html#th'); await expect(page.locator('#jBox tr[data-ts="' + FRI + '"]')).toContainText('+฿1,250');
    expect(errors).toEqual([]);
  });
  test('ขายหมดด้วยปุ่มเดียว: หุ้นหายจากที่ถือ ปุ่มขายหาย · หุ้นนอกลงคีย์ globaljournal ที่ยังไม่มี', async ({ page }) => {
    await open(page, { globalstock: [{ sym: 'AAPL', shares: 0.5, cost: 150, ts: 4 }], thstock: HOLD }, '?sym=AAPL#us');
    await page.click('#stkSell'); await page.click('[data-all]'); await page.fill('#sellPrice', '140');
    await expect(page.locator('#buySum .dn')).toHaveText('\u2212$5'); await page.click('#sellSave');
    await expect(page.locator('#stkSell')).toBeHidden(); await expect(page.locator('#heldCard')).toBeHidden(); await expect(page.locator('#heldStrip')).toBeHidden(); await expect(page.locator('#pfAddThis')).toBeVisible();
    expect(await rows(page, 'globalstock')).toEqual([]); expect(await rows(page, 'globaljournal')).toEqual([{ sym: 'AAPL', en: 150, ex: 140, sh: 0.5, pl: -5, ts: FRI }]);
    expect(await rows(page, 'thstock')).toEqual(HOLD); expect(await raw(page, 'thjournal')).toBeNull();
  });
  test('ขายเกิน/ไม่ใส่จำนวน = ไม่บันทึกอะไร · อีกแท็บขายไปก่อน = ใช้จำนวนล่าสุดตอนกดบันทึก', async ({ page }) => {
    await open(page, { thstock: HOLD, thjournal: JR }); const a = [await raw(page, 'thstock'), await raw(page, 'thjournal')];
    await page.click('#stkSell'); await page.click('#sellSave'); await expect(page.locator('#buyMsg')).toHaveText('ใส่จำนวนที่ขายให้มากกว่า 0');
    await page.fill('#sellQty', '401'); await expect(page.locator('#buyMsg')).toHaveText('มีอยู่ 400 หุ้น'); await page.click('#sellSave'); await expect(page.locator('#buyDlg')).toBeVisible();
    expect([await raw(page, 'thstock'), await raw(page, 'thjournal')]).toEqual(a);
    await page.fill('#sellQty', '400'); await page.evaluate(() => localStorage.setItem('tanot:invest:thstock', JSON.stringify([{ sym: 'PTT', shares: 10, cost: 30, ts: 1 }])));
    await page.click('#sellSave'); await expect(page.locator('#buyMsg')).toHaveText('มีอยู่ 10 หุ้น'); expect(await raw(page, 'thjournal')).toBe(a[1]);
  });
  for (const j of [JR, null]) test('คีย์ที่สองเขียนไม่ได้ = คืนสมุดเทรดเป็นของเดิม (' + (j ? 'มีของเดิม' : 'ยังไม่เคยมี') + ')', async ({ page }) => {
    await open(page, Object.assign({ thstock: HOLD }, j && { thjournal: j })); const a = [await raw(page, 'thstock'), await raw(page, 'thjournal')];
    await page.click('#stkSell'); await page.fill('#sellQty', '100'); await page.fill('#sellPrice', '50');
    await failOn(page, 'thstock'); await page.click('#sellSave');
    await expect(page.locator('#buyMsg')).toContainText('บันทึกไม่ได้'); await expect(page.locator('#buyDlg')).toBeVisible(); await expect(page.locator('#sellQty')).toHaveValue('100');
    expect([await raw(page, 'thstock'), await raw(page, 'thjournal')]).toEqual(a);
  });
  test('คีย์แรกเขียนไม่ได้ = ไม่แตะที่ถือ · ล็อตไม่มีต้นทุน = ถามทุนก่อนขาย', async ({ page }) => {
    await open(page, { thstock: [{ sym: 'PTT', shares: 10, ts: 1 }], thjournal: JR }); const a = [await raw(page, 'thstock'), await raw(page, 'thjournal')];
    await page.click('#stkSell'); await page.click('[data-all]'); await page.fill('#sellPrice', '50'); await page.click('#sellSave');
    await expect(page.locator('#buyMsg')).toHaveText('ใส่ทุนเฉลี่ยต่อหุ้นให้มากกว่า 0'); await page.fill('#sellAvg', '20');
    await failOn(page, 'thjournal'); await page.click('#sellSave'); await expect(page.locator('#buyMsg')).toContainText('บันทึกไม่ได้');
    expect([await raw(page, 'thstock'), await raw(page, 'thjournal')]).toEqual(a);
  });
  const DAY = (d) => Date.parse(d + 'T14:10:00+07:00');
  const LOTS = [{ sym: 'PTT', shares: 100, cost: 30, ts: DAY('2026-09-02'), note: 'keep' }, { sym: 'AOT', shares: 5, cost: 60, ts: DAY('2026-08-03') }, { sym: 'PTT', shares: 300, cost: 40, ts: DAY('2026-09-16') }];
  const both = async (page, k = 'thstock', j = 'thjournal') => [await raw(page, k), await raw(page, j)];
  test('วันที่ขาย: ตั้งต้นวันทำการล่าสุด · เสาร์อาทิตย์/อนาคต/ก่อนล็อตแรกกดไม่ได้ · เปลี่ยนวัน = ราคาปิดของวันนั้น · ลง ts ของวันนั้น', async ({ page }) => {
    const errors = await open(page, { thstock: LOTS, thjournal: JR }); await page.click('#stkSell');
    const px = page.locator('#sellPrice'), lab = page.locator('#buyPx');
    await expect(page.locator('#buyOn b')).toHaveText('2 ต.ค. 69'); await expect(px).toHaveValue('47.5'); await expect(lab).toHaveText('ราคาปิด 2 ต.ค. 69');
    await page.click('#buyOn'); await expect(page.locator('#sellQty')).toBeHidden();
    await expect(page.locator('#buyDlg [data-d="2026-10-03"]')).toBeDisabled(); await expect(page.locator('#buyDlg [data-d="2026-10-05"]')).toBeDisabled();
    await page.click('#buyDlg [data-mon="-1"]'); await expect(page.locator('#buyDlg [data-mon="-1"]')).toBeDisabled();
    await expect(page.locator('#buyDlg [data-d="2026-09-01"]')).toBeDisabled(); await expect(page.locator('#buyDlg [data-d="2026-09-05"]')).toBeDisabled(); await expect(page.locator('#buyDlg [data-d="2026-09-02"]')).toBeEnabled();
    await expect(page.locator('#buyDlg .mark')).toHaveCount(2);
    await page.click('#buyDlg [data-d="2026-09-10"]'); await expect(page.locator('#buyOn')).toBeFocused();
    await expect(px).toHaveValue('45.3'); await expect(lab).toHaveText('ราคาปิด 10 ก.ย. 69');
    await page.fill('#sellQty', '100'); await page.click('#sellSave'); await expect(page.locator('#buyDlg')).toBeHidden();
    expect((await rows(page, 'thjournal'))[1]).toEqual({ sym: 'PTT', en: 37.5, ex: 45.3, sh: 100, pl: (45.3 - 37.5) * 100, ts: Date.parse('2026-09-10T14:00:00+07:00') });
    await page.goto('/invest-trade-journal.html#th'); await expect(page.locator('#jBox')).toContainText('10 ก.ย. 69'); expect(errors).toEqual([]);
  });
  test('พิมพ์ราคาเอง: ป้ายที่มาของราคาหาย เปลี่ยนวันแล้วไม่ทับ · ลบราคาทิ้งแล้วเปลี่ยนวัน = เติมให้ใหม่', async ({ page }) => {
    await open(page, { thstock: LOTS }); await page.click('#stkSell'); await expect(page.locator('#buyPx')).toHaveText('ราคาปิด 2 ต.ค. 69');
    await page.fill('#sellPrice', '50'); await expect(page.locator('#buyPx')).toHaveText('');
    const go = async (d) => { await page.click('#buyOn'); await page.click('#buyDlg [data-d="' + d + '"]'); };
    await go('2026-10-01'); await expect(page.locator('#sellPrice')).toHaveValue('50'); await expect(page.locator('#buyPx')).toHaveText('');
    await page.fill('#sellPrice', ''); await go('2026-10-02'); await expect(page.locator('#sellPrice')).toHaveValue('47.5'); await expect(page.locator('#buyPx')).toHaveText('ราคาปิด 2 ต.ค. 69');
  });
  test('ยกเลิกหลังขาย: ทั้งสองคีย์กลับเป็นข้อความเดิมทุกตัวอักษร หน้าวาดใหม่ · กดซ้ำไม่มีผลสองรอบ', async ({ page }) => {
    const errors = await open(page, { thjournal: JR }); // ข้อความเดิมมีเว้นวรรค/รูปแบบตัวเลขที่ JSON.stringify ไม่เขียนแบบนี้
    await page.evaluate((h) => localStorage.setItem('tanot:invest:thstock', JSON.stringify(h, null, 1).replace('"shares": 100', '"shares": 100.0')), LOTS);
    await page.reload(); await expect(page.locator('#stkSell')).toBeVisible(); const a = await both(page);
    await page.click('#stkSell'); await page.click('[data-all]'); await page.fill('#sellPrice', '50'); await page.click('#sellSave'); await expect(page.locator('#stkSell')).toBeHidden();
    await page.evaluate(() => { window.__w = 0; const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (/thstock|thjournal/.test(k)) window.__w++; return s.apply(this, arguments); }; const b = document.querySelector('.toast-act'); b.click(); b.click(); });
    await expect(page.locator('.toast')).toHaveText('ยกเลิกการขาย PTT แล้ว'); expect(await both(page)).toEqual(a); expect(await page.evaluate(() => window.__w)).toBe(2);
    await expect(page.locator('#stkSell')).toBeVisible(); await expect(page.locator('#heldStrip')).toContainText('400'); expect(errors).toEqual([]);
  });
  test('ยกเลิกด้วยคีย์บอร์ด: Enter ซ้ำตอนบันทึกไม่โดนปุ่ม · Tab ครั้งเดียวถึงปุ่ม · สมุดเทรดที่ยังไม่เคยมีกลับไปไม่มี', async ({ page }) => {
    await open(page, { thstock: LOTS }); const a = await both(page); expect(a[1]).toBeNull();
    await page.click('#stkSell'); await page.fill('#sellPrice', '50'); await page.fill('#sellQty', '100'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await expect(page.locator('.toast')).toContainText('ขาย PTT'); expect((await rows(page, 'thjournal')).length).toBe(1);
    await page.keyboard.press('Tab'); await expect(page.locator('.toast-act')).toBeFocused(); await page.keyboard.press('Enter');
    expect(await both(page)).toEqual(a); await expect(page.locator('#stkSell')).toBeFocused();
  });
  for (const [k, change] of [
    ['ซื้อเพิ่ม/แท็บอื่นแก้ที่ถือ', () => { const k = 'tanot:invest:thstock', x = JSON.parse(localStorage.getItem(k)); x.push({ sym: 'PTT', shares: 1, cost: 50, ts: 77 }); localStorage.setItem(k, JSON.stringify(x)); }],
    ['สมุดเทรดเปลี่ยน', () => localStorage.setItem('tanot:invest:thjournal', '[]')]])
    test('ยกเลิกหลัง' + k + ' = ไม่เขียนทับ บอกเหตุผล', async ({ page }) => {
      await open(page, { thstock: LOTS, thjournal: JR }); await page.click('#stkSell'); await page.fill('#sellQty', '100'); await page.fill('#sellPrice', '50'); await page.click('#sellSave');
      await expect(page.locator('.toast-act')).toBeVisible(); await page.evaluate(change); const now = await both(page);
      await page.click('.toast-act'); await expect(page.locator('.toast')).toHaveText('ยกเลิกไม่ได้ รายการเปลี่ยนไปหลังขาย'); await expect(page.locator('.toast-act')).toHaveCount(0); expect(await both(page)).toEqual(now);
    });
  for (const k of ['thstock', 'thjournal']) test('ยกเลิกแล้วเขียน ' + k + ' ไม่ได้ = ทั้งสองคีย์คงเป็นหลังขาย · พื้นที่ว่างแล้วกดใหม่ได้', async ({ page }) => {
    await open(page, { thstock: LOTS, thjournal: JR }); const a = await both(page);
    await page.click('#stkSell'); await page.fill('#sellQty', '100'); await page.fill('#sellPrice', '50'); await page.click('#sellSave'); await expect(page.locator('.toast-act')).toBeVisible();
    const sold = await both(page); await page.evaluate(() => { window.__s = Storage.prototype.setItem; }); await failOn(page, k);
    await page.click('.toast-act'); await expect(page.locator('.toast')).toContainText('ยกเลิกไม่ได้ พื้นที่ในเครื่องเต็ม'); expect(await both(page)).toEqual(sold);
    await page.evaluate(() => { Storage.prototype.setItem = window.__s; }); await page.click('.toast-act'); expect(await both(page)).toEqual(a);
  });
  test('ปุ่มยกเลิกอยู่ 12 วินาที ชี้/โฟกัสค้างไว้ไม่หาย · สูงพอให้นิ้วกด · ข้อความแจ้งอื่นยังหายเร็วเท่าเดิม', async ({ page }) => {
    await open(page, { thstock: LOTS }); await page.clock.install({ time: BUY_NOW });
    const sellOne = async () => { await page.click('#stkSell'); await page.fill('#sellQty', '1'); await page.fill('#sellPrice', '50'); await page.click('#sellSave'); };
    await sellOne(); const b = await page.locator('.toast-act').boundingBox(); expect(b.height).toBeGreaterThanOrEqual(40);
    await page.clock.runFor(11000); await expect(page.locator('.toast-act')).toBeVisible(); await page.clock.runFor(1500); await expect(page.locator('.toast')).toHaveCount(0);
    await sellOne(); await page.locator('.toast-act').focus(); await page.clock.runFor(30000); await expect(page.locator('.toast-act')).toBeVisible();
    await page.evaluate(() => document.activeElement.blur()); await page.clock.runFor(2500); await expect(page.locator('.toast')).toHaveCount(0);
    await page.evaluate(() => { window.tanotToast('x', 'ok'); }); await page.clock.runFor(2700); await expect(page.locator('.toast')).toHaveCount(0);
  });
  test('จอแรก 390px: ราคา คำตอบ ที่ถือ กำไร ปุ่มซื้อ/ขาย อยู่ครบก่อนแถบล่าง · เหตุผลพับไว้กดแล้วกาง', async ({ page }) => {
    await open(page, { thstock: HOLD });
    const top = 844 - 64; // แถบล่างของมือถือ
    for (const id of ['#stkSym', '#px', '#verdictChip', '#heldStrip', '#pfAddThis', '#stkSell']) { const b = await page.locator(id).boundingBox(); expect(b.y + b.height, id).toBeLessThan(top); }
    await expect(page.locator('#whyBox')).toBeHidden(); await page.click('#verdictChip'); await expect(page.locator('#whyBox')).toBeVisible();
  });
});

/* ═══ รอบ 4: ขาย Bitcoin / ทอง / กองทุน (กล่องเดียวกับหุ้น) + จอแรกของหน้ารายตัว ═══ */
test.describe('ขายทอง Bitcoin กองทุน: สูตร', () => {
  const run = (kind, sym, qty, price, rows, o) => C.sellRow({ kind, sym, qty, price, ...o }, rows, [], 777);
  test('Bitcoin: ตัดตามสัดส่วนทุกล็อต · แถวสมุดเทรดหน้าตาเดิม {en,ex,qty,pl,ts} · ฟิลด์อื่นคงเดิม', () => {
    const B = [{ qty: 0.05, cost: 60000, ts: 5, cur: 62000, extra: 'keep' }, { qty: 0.1, cost: 54000, ts: 8 }], r = run('crypto', 'BTC', 0.03, 70000, B);
    expect(Object.keys(r.row)).toEqual(['en', 'ex', 'qty', 'pl', 'ts']); expect(r.row).toMatchObject({ ex: 70000, qty: 0.03, ts: 777 }); expect(r.row.en).toBeCloseTo(56000, 6); expect(r.row.pl).toBeCloseTo(420, 6);
    expect(r.holds).toEqual([{ ...B[0], qty: 0.04 }, { ...B[1], qty: 0.08 }]); expect(r.left).toBe(0.12);
    const j = C.journalRows([], [], [r.row]); expect(j[0]).toMatchObject({ market: 'btc', ccy: 'USD', qty: 0.03 });
  });
  const G = [{ type: 'bar', unit: 'baht', amt: 40000, price: 40000, weight: 1, ts: 1, note: 'keep' }, { type: 'jewelry', unit: 'gram', amt: 21000, price: 2770, weight: 7.58, ts: 2 }, { type: 'bar', unit: 'gram', amt: 60000, price: 3936, weight: 15.244, ts: 3 }];
  test('ทอง: คนละชนิดไม่ปนกัน · ล็อตกรัม+บาทรวมเป็นบาททอง · น้ำหนักกับเงินที่จ่ายลดสัดส่วนเดียวกัน ราคาซื้อเท่าเดิม', () => {
    expect(C.sellHeld('bar', G, 'gold')).toMatchObject({ qty: 2, avg: 50000, unit: 'baht' });
    const r = run('gold', 'bar', 0.5, 70000, G);
    expect(r.row).toEqual({ kind: 'gold', sym: 'bar', unit: 'baht', en: 50000, ex: 70000, qty: 0.5, pl: 10000, ts: 777 });
    expect(r.holds[0]).toEqual({ ...G[0], weight: 0.75, amt: 30000 }); expect(r.holds[1]).toBe(G[1]); expect(r.holds[2]).toMatchObject({ unit: 'gram', price: 3936, amt: 45000 }); expect(r.holds[2].weight).toBeCloseTo(11.433, 9);
    expect(C.sellHeld('bar', r.holds, 'gold')).toMatchObject({ qty: 1.5, avg: 50000 });
  });
  test('ทองที่ซื้อเป็นกรัมทุกล็อต = ขายเป็นกรัม · ขายหมด = เหลือแต่ชนิดอื่น', () => {
    const h = C.sellHeld('jewelry', G, 'gold'); expect(h).toMatchObject({ qty: 7.58, unit: 'gram' }); expect(h.avg).toBeCloseTo(21000 / 7.58, 8);
    const r = run('gold', 'jewelry', 7.58, 4500, G); expect(r.holds).toEqual([G[0], G[2]]); expect(r.row).toMatchObject({ unit: 'gram', qty: 7.58 }); expect(r.row.pl).toBeCloseTo(4500 * 7.58 - 21000, 6);
  });
  test('กองทุน: ขายซ้ำจนหมดไม่มีเศษค้าง · กองลดหย่อนภาษี (แม้ปนล็อตเดียว) ขายไม่ได้ · กองอื่นไม่ถูกแตะ', () => {
    let F = [{ fund: 'A', cat: 'general', amt: 1000, nav: 7, units: 1000 / 7, ts: 1 }, { fund: 'T', cat: 'rmf', amt: 5000, nav: 10, units: 500, ts: 2 }, { fund: 'A', cat: 'general', amt: 2000, nav: 9, units: 2000 / 9, ts: 3 }];
    const avg = C.sellHeld('A', F, 'fundTh').avg;
    expect(run('fundTh', 'T', 1, 10, F)).toEqual({ err: 'tax' }); expect(run('fundTh', 'A', 1, 10, F.concat([{ ...F[0], cat: 'esg', ts: 9 }]))).toEqual({ err: 'tax' });
    for (const q of [100, 33.3333]) { const r = run('fundTh', 'A', q, 10, F); expect(r.err).toBeUndefined(); expect(r.holds[1]).toBe(F[1]); expect(r.holds[0].nav).toBe(7); F = r.holds; expect(C.sellHeld('A', F, 'fundTh').avg).toBeCloseTo(avg, 6); }
    const all = C.sellHeld('A', F, 'fundTh').qty, r = run('fundTh', 'A', all, 10, F); expect(r).toMatchObject({ left: 0 }); expect(r.holds).toEqual([F[1]]);
    expect(run('fundTh', 'A', all + 0.001, 10, F).err).toBe('over');
  });
  test('journalRows: ทอง/กองทุนเป็นเงินบาท คีย์ otherjournal · ไม่ส่งชุดที่ 4 = ผลเดิม', () => {
    const o = { kind: 'gold', sym: 'bar', unit: 'baht', en: 1, ex: 2, qty: 3, pl: 3, ts: 4 };
    expect(C.journalRows([], [], [], [o])).toEqual([{ market: 'other', key: 'otherjournal', ts: 4, sym: 'bar', kind: 'gold', unit: 'baht', entry: 1, exit: 2, qty: 3, pl: 3, ccy: 'THB' }]);
    expect(C.journalRows([], [], [])).toEqual([]);
  });
});
test.describe('ขายทอง Bitcoin กองทุน: หน้า', () => {
  const D = {
    btc: [{ qty: 0.05, cost: 60000, ts: 5, extra: 'keep' }, { qty: 0.1, cost: 54000, ts: 8 }], btcjournal: [{ en: 1, ex: 2, qty: 3, pl: 3, ts: 9 }],
    gold: [{ type: 'bar', unit: 'baht', amt: 40000, price: 40000, weight: 1, ts: 1 }, { type: 'jewelry', unit: 'gram', amt: 21000, price: 2770, weight: 7.58, ts: 2 }],
    thaifund: [{ fund: 'K-SET50', cat: 'general', amt: 10000, nav: 10, units: 1000, ts: 1 }, { fund: 'K-RMF', cat: 'rmf', amt: 50000, nav: 10, units: 5000, ts: 2 }], nav: { 'th:K-SET50': { nav: 12, d: '2026-10-01', ts: 1 } },
    spfund: [{ cls: 'สะสมมูลค่า', amt: 5000, nav: 20, units: 250, ts: 9 }],
    govbond: [{ name: 'LB30', purchDate: '2025-01-01', maturity: '2030-01-01', face: 100000, coupon: 3, freq: 2, ts: 1 }, { name: 'LB1', purchDate: '2020-01-01', maturity: '2021-01-01', face: 70000, coupon: 3, freq: 2, ts: 2 }],
    gsblottery: [{ name: 'ออมสิน 3 ปี', purchDate: '2025-01-01', maturity: '2028-01-01', unitPrice: 100, units: 200, drawFreq: '16', evPerDraw: 0.5, results: { '2025-02-16': 300 }, ts: 12 }],
  };
  async function open(page, url, data = D) {
    const errors = await prepare(page);
    await mockProxy(page, (u) => { const d = decodeURIComponent(u); return /range=/.test(d) ? { body: yahooChart(275, /BTC/.test(d) ? 60000 : 2400) } : /chnwt/.test(d) ? { body: { response: { update_date: '3 ต.ค. 2569', update_time: '09:00', price: { gold_bar: { buy: '70,850', sell: '70,950' }, gold: { buy: '69,523', sell: '71,950' } } } } } : /alternative/.test(d) ? { body: { data: [{ value: '30', value_classification: 'Fear', timestamp: '1759449600' }] } } : null; });
    await page.addInitScript((d) => { if (localStorage.getItem('__s')) return; localStorage.setItem('__s', '1'); Object.keys(d).forEach((k) => localStorage.setItem('tanot:invest:' + k, JSON.stringify(d[k]))); }, data);
    await page.clock.setFixedTime(new Date(BUY_NOW)); await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/' + url); await page.waitForSelector('nav.ome-nav');
    return errors;
  }
  const raw = (page, k) => page.evaluate((x) => localStorage.getItem('tanot:invest:' + x), k);
  const rows = async (page, k) => JSON.parse(await raw(page, k));
  const failOn = (page, k) => page.evaluate((key) => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (x) { if (x === key) throw new DOMException('full', 'QuotaExceededError'); return s.apply(this, arguments); }; }, 'tanot:invest:' + k);
  const twice = (page) => page.evaluate(() => { const b = document.querySelector('#sellSave'); b.click(); b.click(); document.querySelector('#buyDlg form').requestSubmit(); });
  const above = async (page, ids) => { for (const id of ids) { const b = await page.locator(id).first().boundingBox(); expect(b.y + b.height, id).toBeLessThan(844 - 64); } };

  test('Bitcoin: เปิดหน้าแล้วมีราคากับคำตอบเอง · จอแรกครบ · ขายบางส่วนลง btcjournal แบบเดิม · กดซ้ำไม่ขายซ้ำ', async ({ page }) => {
    const errors = await open(page, 'invest-bitcoin.html');
    await expect(page.locator('#px')).toContainText('$60,'); await above(page, ['#px', '#light', '#heldStrip', '[data-buy=crypto]', '#btcSell']);
    await expect(page.locator('#heldStrip')).toContainText('0.15'); await expect(page.locator('#heldStrip')).toContainText('$56,000');
    await expect(page.locator('#whyBox')).toBeHidden(); await page.click('#light'); await expect(page.locator('#why')).toBeVisible();
    await page.click('#btcSell'); await expect(page.locator('#sellPrice')).not.toHaveValue(''); await page.fill('#sellQty', '0.03'); await page.fill('#sellPrice', '70000');
    await expect(page.locator('#buySum')).toContainText('+$420'); await expect(page.locator('#buySum')).toContainText('0.12 BTC'); await twice(page);
    await expect(page.locator('#buyDlg')).toBeHidden(); await expect(page.locator('#heldStrip')).toContainText('0.12');
    expect(await rows(page, 'btc')).toEqual([{ ...D.btc[0], qty: 0.04 }, { ...D.btc[1], qty: 0.08 }]);
    const j = await rows(page, 'btcjournal'); expect(j.length).toBe(2); expect(j[0]).toEqual(D.btcjournal[0]); expect(Object.keys(j[1])).toEqual(['en', 'ex', 'qty', 'pl', 'ts']);
    expect(await raw(page, 'otherjournal')).toBeNull(); expect(errors).toEqual([]);
  });
  test('Bitcoin: พิมพ์ราคาเองระหว่างรอราคา = ราคาที่มาทีหลังไม่ทับ', async ({ page }) => {
    let go; const gate = new Promise((r) => { go = r; });
    await prepare(page); await page.route('**/api/proxy?*', async (r) => { await gate; await r.fulfill({ contentType: 'application/json', body: JSON.stringify(yahooChart(275, 60000)) }); });
    await page.goto('/invest-bitcoin.html'); await page.waitForSelector('nav.ome-nav');
    await page.click('#manualBox summary'); await page.fill('#price', '50000'); go();
    await expect(page.locator('#fetchBtn')).toBeEnabled(); await expect(page.locator('#price')).toHaveValue('50000'); await expect(page.locator('#px')).toHaveText('$50,000');
  });
  test('ทอง: จอแรกครบ · ถือสองชนิดเลือกชนิดในกล่อง ราคาร้านรับซื้อคืนตามหน่วย · ลง otherjournal · สมุดเทรดเห็นและลบได้', async ({ page }) => {
    const errors = await open(page, 'invest-gold.html#gold');
    await expect(page.locator('#px')).toHaveText('฿70,950'); await above(page, ['#px', '#gLight', '#heldStrip', '[data-buy=gold]', '#goldSell']);
    await expect(page.locator('#heldStrip')).toContainText('฿61,000'); await expect(page.locator('#heldStrip')).toContainText('฿105,612');
    await page.click('#goldSell'); await expect(page.locator('#sellPrice')).toHaveValue('70850');
    await page.selectOption('#sellType', 'jewelry'); await expect(page.locator('label[for=sellQty]')).toContainText('กรัม'); await expect(page.locator('#sellPrice')).toHaveValue('4585.95'); // 69,523 ÷ 15.16
    await page.selectOption('#sellType', 'bar'); await page.fill('#sellQty', '0.25'); await expect(page.locator('#buySum')).toContainText('0.75 บาททอง'); await twice(page);
    await expect(page.locator('#buyDlg')).toBeHidden();
    expect(await rows(page, 'gold')).toEqual([{ ...D.gold[0], weight: 0.75, amt: 30000 }, D.gold[1]]);
    expect(await rows(page, 'otherjournal')).toEqual([{ kind: 'gold', sym: 'bar', unit: 'baht', en: 40000, ex: 70850, qty: 0.25, pl: 7712.5, ts: BUY_NOW }]);
    await page.goto('/invest-trade-journal.html#other'); const tr = page.locator('#jBox tr[data-ts="' + BUY_NOW + '"]'); await expect(tr).toContainText('ทองคำแท่ง'); await expect(tr).toContainText('+฿7,713');
    await page.click('#jTabs [data-tab="all"]'); await expect(page.locator('#jBox tr[data-ts]')).toHaveCount(2); await tr.locator('.jdel').click();
    expect(await rows(page, 'otherjournal')).toEqual([]); expect(await rows(page, 'btcjournal')).toEqual(D.btcjournal); expect(errors).toEqual([]);
  });
  test('กองทุนไทย: กองลดหย่อนภาษีไม่มีปุ่มขาย · ขายหมดกองทั่วไป แถวกองภาษีไม่ถูกแตะ ยอดลดหย่อนเท่าเดิม', async ({ page }) => {
    await open(page, 'invest-fund.html#th');
    await expect(page.locator('#th_sum .big')).toHaveText('฿62,000'); await expect(page.locator('#th_sum')).toContainText('+฿2,000'); await expect(page.locator('#th_sum')).toContainText('1 กองยังไม่มี NAV');
    await expect(page.locator('#th_lgBox [data-sell]')).toHaveCount(1); await above(page, ['#th_sum', '[data-buy=fundTh]']);
    await page.click('[data-sell="K-SET50"]'); await expect(page.locator('#sellPrice')).toHaveValue('12'); await page.click('[data-all]'); await page.click('#sellSave');
    await expect(page.locator('#th_lgBox [data-sell]')).toHaveCount(0);
    expect(await rows(page, 'thaifund')).toEqual([D.thaifund[1]]); expect(await rows(page, 'otherjournal')).toEqual([{ kind: 'fundTh', sym: 'K-SET50', en: 10, ex: 12, qty: 1000, pl: 2000, ts: BUY_NOW }]);
    await page.goto('/invest-fund.html?go=taxTitle#th'); await page.click('#txFromLogBtn'); await expect(page.locator('#txEsg')).toHaveValue('0');
  });
  test('กองทุนต่างประเทศ: ขายบางส่วน หน่วยกับเงินลดเท่ากัน · ชื่อในสมุดเทรดเป็นคำอ่าน', async ({ page }) => {
    await open(page, 'invest-fund.html#global'); await page.click('#gl_lgBox [data-sell]'); await page.fill('#sellQty', '50'); await page.fill('#sellPrice', '18'); await expect(page.locator('#buySum .dn')).toHaveText('\u2212฿100'); await page.click('#sellSave');
    await expect(page.locator('#gl_lgBox')).toContainText('200 หน่วย'); expect(await rows(page, 'spfund')).toEqual([{ ...D.spfund[0], amt: 4000, units: 200 }]);
    await page.goto('/invest-trade-journal.html#other'); await expect(page.locator('#jBox')).toContainText('สะสมมูลค่า');
  });
  for (const [k, url, btn, hold, jr] of [['Bitcoin', 'invest-bitcoin.html', '#btcSell', 'btc', 'btcjournal'], ['ทอง', 'invest-gold.html#gold', '#goldSell', 'gold', 'otherjournal'], ['กองทุน', 'invest-fund.html#th', '[data-sell="K-SET50"]', 'thaifund', 'otherjournal']])
    test(k + ': เขียนที่ถือไม่ได้ = คืนสมุดเทรดของเดิม · ขายเกิน = ไม่บันทึก', async ({ page }) => {
      await open(page, url); const a = [await raw(page, hold), await raw(page, jr)];
      await page.click(btn); await page.fill('#sellQty', '99999'); await page.fill('#sellPrice', '50'); await expect(page.locator('#buyMsg')).toContainText('มีอยู่'); await page.click('#sellSave'); await expect(page.locator('#buyDlg')).toBeVisible();
      expect([await raw(page, hold), await raw(page, jr)]).toEqual(a);
      await page.click('[data-all]'); await failOn(page, hold); await page.click('#sellSave'); await expect(page.locator('#buyMsg')).toContainText('บันทึกไม่ได้');
      expect([await raw(page, hold), await raw(page, jr)]).toEqual(a);
    });
  for (const [k, url, btn, hold, jr] of [['Bitcoin', 'invest-bitcoin.html', '#btcSell', 'btc', 'btcjournal'], ['ทอง', 'invest-gold.html#gold', '#goldSell', 'gold', 'otherjournal'], ['กองทุนไทย', 'invest-fund.html#th', '[data-sell="K-SET50"]', 'thaifund', 'otherjournal'], ['กองทุนต่างประเทศ', 'invest-fund.html#global', '#gl_lgBox [data-sell]', 'spfund', 'otherjournal']])
    test(k + ': ตั้งต้นวันนี้ ลงวันเสาร์ย้อนหลังได้ · พิมพ์ราคาเอง = ป้ายหาย · ขายหมดแล้วยกเลิก = เหมือนก่อนขายทุกตัวอักษร', async ({ page }) => {
      const errors = await open(page, url); const a = [await raw(page, hold), await raw(page, jr)];
      await page.click(btn); await expect(page.locator('#buyOn b')).toHaveText('วันนี้ 3 ต.ค. 69');
      await page.fill('#sellPrice', '50'); await expect(page.locator('#buyPx')).toHaveText('');
      await page.click('#buyOn'); await expect(page.locator('#buyDlg [data-d="2026-10-04"]')).toBeDisabled(); await page.click('#buyDlg [data-mon="-1"]'); await page.click('#buyDlg [data-d="2026-09-26"]');
      await expect(page.locator('#sellPrice')).toHaveValue('50'); await page.click('[data-all]'); await page.click('#sellSave'); await expect(page.locator('#buyDlg')).toBeHidden();
      expect((await rows(page, jr)).pop().ts).toBe(Date.parse('2026-09-26T14:00:00+07:00'));
      await page.click('.toast-act'); expect([await raw(page, hold), await raw(page, jr)]).toEqual(a); await expect(page.locator(btn)).toBeVisible(); expect(errors).toEqual([]);
    });
  test('ทอง/กองทุนไม่มีราคาย้อนหลัง: เลือกวันอื่น = เว้นว่าง ไม่เดา · กลับมาวันนี้ = เติมให้ · เปลี่ยนชนิดทองแล้ววันที่เลือกยังอยู่', async ({ page }) => {
    await open(page, 'invest-gold.html#gold'); await page.click('#goldSell'); await expect(page.locator('#sellPrice')).toHaveValue('70850'); await expect(page.locator('#buyPx')).toHaveText('ราคาล่าสุด');
    const go = async (d) => { await page.click('#buyOn'); await page.click('#buyDlg [data-d="' + d + '"]'); };
    await go('2026-10-01'); await expect(page.locator('#sellPrice')).toHaveValue(''); await expect(page.locator('#buyPx')).toHaveText('ไม่มีราคาของวันนี้ในระบบ');
    await page.selectOption('#sellType', 'jewelry'); await expect(page.locator('#buyOn b')).toHaveText('1 ต.ค. 69'); await go('2026-10-03'); await expect(page.locator('#sellPrice')).toHaveValue('4585.95');
    await page.goto('/invest-fund.html#th'); await page.click('[data-sell="K-SET50"]'); await expect(page.locator('#buyPx')).toHaveText('ราคาวันที่ 1 ต.ค. 69');
    await go('2026-10-02'); await expect(page.locator('#sellPrice')).toHaveValue(''); await go('2026-10-01'); await expect(page.locator('#sellPrice')).toHaveValue('12');
  });
  test('พันธบัตร/สลาก: จอแรกบอกเงินรอบหน้า/งวดหน้า เงินต้นไม่รวมรุ่นที่ครบกำหนดแล้ว · ไม่มีปุ่มขาย', async ({ page }) => {
    await open(page, 'invest-gov-bond.html');
    await expect(page.locator('#nextBox .big')).toHaveText('฿1,500'); await expect(page.locator('#nextBox')).toContainText('1 ม.ค. 70'); await expect(page.locator('#heldStrip')).toContainText('฿100,000'); await expect(page.locator('#heldStrip')).toContainText('฿3,000');
    await above(page, ['#nextBox', '#heldStrip', '[data-buy=bond]']);
    await page.goto('/invest-lottery.html#gsb'); await expect(page.locator('#nextBox .big')).toHaveText('16 ต.ค. 69'); await expect(page.locator('#heldStrip')).toContainText('฿20,000'); await expect(page.locator('#heldStrip')).toContainText('฿300');
    await above(page, ['#nextBox', '#heldStrip', '#lgAdd']); await expect(page.locator('[data-sell], #stkSell')).toHaveCount(0);
  });
  test('ยังไม่มีข้อมูล: ทุกหน้ามีแค่ปุ่มซื้อ ไม่มีช่องที่ถือว่างๆ · ลิงก์วางแผนกางเครื่องมือที่พับไว้', async ({ page }) => {
    const errors = await open(page, 'invest-gold.html#gold', {});
    await expect(page.locator('#heldStrip')).toBeHidden(); await expect(page.locator('#goldSell')).toBeHidden(); await expect(page.locator('#lotBox')).toBeHidden();
    for (const u of ['invest-bitcoin.html', 'invest-gov-bond.html', 'invest-lottery.html#gsb']) { await page.goto('/' + u); await expect(page.locator('[data-buy]').first()).toBeVisible(); await expect(page.locator('#heldStrip')).toBeHidden(); }
    await page.goto('/invest-fund.html#th'); await expect(page.locator('#th_sum')).toBeHidden(); await expect(page.locator('#elCard')).toBeHidden();
    for (const [u, id] of [['invest-gold.html?go=dcaTitle#gold', '#dcaBtn'], ['invest-bitcoin.html?go=dcaTitle', '#dcaBtn'], ['invest-fund.html?go=taxTitle#th', '#txBtn'], ['invest-gov-bond.html?go=calcTitle', '#bfCalcBtn'], ['invest-lottery.html?go=tiersCardTitle#gsb', '#gbCalcBtn']]) { await page.goto('/' + u); await expect(page.locator(id), u).toBeVisible(); }
    expect(errors).toEqual([]);
  });
});

test.describe('หมวดวางแผน (รอบ 6)', () => {
  const PLAN = [['invest-fund.html?go=dcaTitle#th', 'ออมกองทุน (DCA)', '#th_calcBtn'], ['invest-fund.html?go=taxTitle#th', 'ลดหย่อนภาษีกองทุน', '#txBtn'], ['invest-gold.html?go=dcaTitle#gold', 'ออมทอง (DCA)', '#dcaBtn'], ['invest-bitcoin.html?go=dcaTitle', 'ออม Bitcoin (DCA)', '#dcaBtn'], ['invest-gov-bond.html?go=calcTitle', 'ผลตอบแทนพันธบัตร', '#bfCalcBtn'], ['invest-lottery.html?go=tiersCardTitle#gsb', 'ผลตอบแทนสลาก', '#gbCalcBtn']];
  test('ทุกเครื่องเปิดมาเจอเครื่องคิดเลขอย่างเดียว · หน้าปกติเหลือแถวลิงก์ไปหาเครื่อง · สลับแท็บ/ภาษาแล้วยังอยู่', async ({ page }) => {
    const errors = await prepare(page);
    await mockProxy(page, (u) => /range=/.test(decodeURIComponent(u)) ? { body: yahooChart(275, 60000) } : { body: {} });
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [u, name, btn] of PLAN) {
      await page.goto('/' + u); await expect(page.locator(btn), u).toBeVisible();
      await expect(page.locator('main .card:visible'), u).toHaveCount(1); await expect(page.locator('[data-buy]:visible'), u).toHaveCount(0);
      await expect(page.locator('h1:visible'), u).toHaveText(name); await expect(page.locator('.iv-rooms a.on')).toHaveText('วางแผน');
      expect(await page.evaluate(() => scrollY), u).toBe(0); expect(await page.evaluate(() => document.documentElement.scrollWidth), u).toBeLessThanOrEqual(390);
      // หน้าสินทรัพย์: ไม่มีเครื่องซ้ำ มีลิงก์ไปหา
      await page.goto('about:blank'); await page.goto('/' + u.replace(/\?go=\w+/, '')); await expect(page.locator(btn), u).toBeHidden();
      await expect(page.locator('main a.iv-golink:visible', { hasText: name }), u).toHaveAttribute('href', u);
    }
    await page.goto('about:blank'); await page.goto('/' + PLAN[0][0]); await page.click('#tab-global');
    await expect(page.locator('#gl_calcBtn')).toBeVisible(); await expect(page.locator('main .card:visible')).toHaveCount(1); await expect(page.locator('.iv-rooms a.on')).toHaveText('วางแผน');
    await page.evaluate(() => document.querySelector('.ome-nav') && window.OME_LANG.set('en')); await expect(page.locator('h1:visible')).toHaveText('Fund DCA'); await expect(page.locator('main .card:visible')).toHaveCount(1);
    await page.goto('about:blank'); await page.goto('/invest-fund.html#global'); await expect(page.locator('main a.iv-golink:visible')).toHaveAttribute('href', 'invest-fund.html?go=dcaTitle#global');
    expect(errors).toEqual([]);
  });
});

test.describe('กราฟไม่รก: เลขแกนย่อ แตะแล้วเห็นค่าเต็ม', () => {
  test('InvestCore.short · แกน Bitcoin/หุ้นไม่เกิน 4 ตัว · แตะ/ชี้ = กล่องราคาเต็ม · ออก = ซ่อน', async ({ page }) => {
    const errors = await prepare(page);
    await mockProxy(page, (u) => /range=/.test(decodeURIComponent(u)) ? { body: yahooChart(275, 60000) } : { body: { data: [{ value: '30', value_classification: 'Fear', timestamp: '1759449600' }] } });
    await page.goto('/invest-bitcoin.html'); await page.waitForSelector('#lwChart canvas');
    expect(await page.evaluate(() => [95000, 92500, 1234567, 2.5e9, 2400, 32.5, 0.0123, -50000, 0].map(window.InvestCore.short))).toEqual(['95K', '92.5K', '1.23M', '2.5B', '2,400', '32.5', '0.0123', '−50K', '0']);
    const tip = page.locator('#lwChart .iv-tip'); await expect(tip).toBeHidden();
    const b = await page.locator('#lwChart').boundingBox(); await page.locator('#lwChart').scrollIntoViewIfNeeded(); const c = await page.locator('#lwChart').boundingBox();
    await page.mouse.move(c.x + b.width / 2, c.y + 90); await expect(tip).toBeVisible(); await expect(tip).toContainText(/60,0\d\d\.\d\d/); await expect(tip).toContainText('สูง');
    await page.mouse.move(5, 5); await expect(tip).toBeHidden();
    expect(errors).toEqual([]);
  });
});
