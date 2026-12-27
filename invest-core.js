/* ══════════════════════════════════════════════════════════════════
   Tanot — ส่วนกลางฝั่งเบราว์เซอร์ของโซนลงทุน (ยุบรวมหน้าลงทุน, docs/invest-consolidation-design.md หัวข้อ 5.2)
   window.InvestCore — ดึงราคา/ข่าว/อัตราแลกเปลี่ยน (ผ่าน /api/proxy ของเว็บเองอย่างเดียว) + แคช + Live Gateway + AI คลาวด์ + UI กลาง
   โหลดหลัง invest-calc.js และ data-registry.js · ทุกฟังก์ชันที่ดึงเน็ต: สำเร็จ → เขียนแคช · ล้มเหลว → คืนแคชพร้อม stale:true ·
   ไม่มีแคช → reject (หน้าแสดงช่องกรอกเอง ห้ามแสดง error แข็ง)
   ห้ามเพิ่ม public CORS proxy กลับมา (ตัดแล้ว 2026-10) · ตัวช่วยคิด ไม่ใช่คำแนะนำการลงทุน
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var Calc = window.InvestCalc;
  var P = 'tanot:invest:';
  var YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/';

  /* ═══ ตัวช่วยทั่วไป ═══ */
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function fmt(n, d) { d = d == null ? 2 : d; return isFinite(n) ? n.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; }
  function money(n, ccy, d) {
    if (!isFinite(n)) return '—';
    var neg = n < 0, v = Math.abs(n), sym = ccy === 'USD' ? '$' : '฿';
    if (d == null) d = ccy === 'USD' ? 2 : 0;
    return (neg ? '−' : '') + sym + v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function pct(n, d) { return isFinite(n) ? fmt(n, d == null ? 2 : d) + '%' : '—'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsJson(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } }
  /* NAV ล่าสุดที่กรอกเอง (หน้ากองทุน + กล่องราคาที่ขาดของหน้าพอร์ต) · key = 'th:<กอง>' | 'global:<ชนิด>' · ค่าว่าง/ไม่ถูก = ลบ */
  function setNavs(vals) {
    var k = window.InvestCalc.NAV_KEY, o = lsJson(k), now = Date.now(); if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
    Object.keys(vals).forEach(function (n) { var v = vals[n]; if (isFinite(v) && v > 0) o[n] = { nav: v, d: window.InvestCalc.thaiDate(now), ts: now }; else delete o[n]; });
    return lsSet(k, o);
  }
  function getLang() { return lsGet('ome:lang') === 'en' ? 'en' : 'th'; }
  /* วันที่/เวลาตามภาษา — ใช้ตัวจัดรูปแบบกลางของ i18n.js (ไทย = พ.ศ. th-TH, อังกฤษ = en-GB) · ไม่มี i18n.js = ไทยแบบเดิม */
  function dateFmt(d, opts) { var I = window.OME_I18N; if (I && I.date) return I.date(d, opts); return d.toLocaleDateString('th-TH', opts); }

  /* ═══ ภาษา (ไทย/English) — อ่าน ome:lang จุดกลางเดียว · ฟังการสลับผ่าน OME_LANG.onChange (i18n.js) — ทั้งจากแผงตั้งค่าและหน้าที่เขียนคีย์เอง ═══ */
  var langListeners = [];
  function onLang(fn) { langListeners.push(fn); }
  function fireLang() { langListeners.forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }); }
  if (window.OME_LANG && window.OME_LANG.onChange) window.OME_LANG.onChange(fireLang);
  else window.omeApplyLang = fireLang; // สำรอง: ไม่มี i18n.js (ไม่เกิดบนหน้าจริง — ทุกหน้าโหลด i18n.js ใน <head>)
  /* วันที่จาก thai-gold-api มาเป็นข้อความไทย "3 ต.ค. 2569" — โหมดอังกฤษแปลงเป็น "3 Oct 2026" (รูปแบบอื่น/ไทย = ข้อความเดิม) */
  var TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  function apiDate(str) {
    if (getLang() !== 'en' || !str) return str;
    var m = /^\s*(\d{1,2})\s+(\S+?)\s+(\d{4})\s*$/.exec(String(str)), mo = m ? TH_MON.indexOf(m[2]) : -1;
    if (mo < 0) return str;
    var y = +m[3]; if (y > 2400) y -= 543;
    return dateFmt(new Date(y, mo, +m[1]), { day: 'numeric', month: 'short', year: 'numeric' });
  }
  /* i18n(dict) → { t(key, vars), apply(root?) } — dict = { th: {...}, en: {...} } · data-i18n (ข้อความ) / data-i18n-html / data-i18n-placeholder */
  function i18n(dict) {
    function t(key, vars) {
      var s = (dict[getLang()] || dict.th || {})[key];
      if (s == null) s = (dict.th && dict.th[key] != null) ? dict.th[key] : key;
      if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
      return s;
    }
    function apply(root) {
      root = root || document;
      [].forEach.call(root.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
      [].forEach.call(root.querySelectorAll('[data-i18n-html]'), function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
      [].forEach.call(root.querySelectorAll('[data-i18n-placeholder]'), function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
      [].forEach.call(root.querySelectorAll('[data-i18n-aria-label]'), function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label'))); });
      [].forEach.call(root.querySelectorAll('[data-i18n-title]'), function (el) { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); });
    }
    return { t: t, apply: apply };
  }
  var CORE = i18n({
    th: { agoNow: 'เมื่อสักครู่', agoMin: '{n} นาทีก่อน', agoHr: '{n} ชม.ก่อน', agoDay: '{n} วันก่อน',
      roomsAria: 'หมวดการลงทุน',
      liveTitle: 'ข้อมูลตลาดแบบสด', liveProvider: 'แหล่งข้อมูล', liveGateway: 'Tanot Data Gateway (แนะนำ)', liveTwelve: 'Twelve Data', liveYahoo: 'Yahoo / ย้อนหลัง',
      liveGatewayUrl: 'ที่อยู่ Gateway', liveKey: 'Twelve Data API Key (เก็บในเครื่องเท่านั้น)', liveKeyPh: 'ใส่เมื่อมี API key', liveEvery: 'รีเฟรชทุก', liveSec: '{n} วินาที',
      liveSave: 'บันทึก', liveClearKey: 'ล้าง API Key', liveClose: 'ปิด', liveSaved: 'บันทึกการตั้งค่าแล้ว', liveKeyCleared: 'ล้าง API Key แล้ว',
      aiUnavailable: 'สรุปด้วย AI ใช้ได้เฉพาะบน pages.dev',
      checkDone: 'ผ่าน', checkFail: 'ไม่ผ่าน', checkUnknown: 'ยังไม่ทราบ' },
    en: { agoNow: 'just now', agoMin: '{n} min ago', agoHr: '{n} hr ago', agoDay: '{n} days ago',
      roomsAria: 'Investing sections',
      liveTitle: 'Live market data', liveProvider: 'Data source', liveGateway: 'Tanot Data Gateway (recommended)', liveTwelve: 'Twelve Data', liveYahoo: 'Yahoo / historical',
      liveGatewayUrl: 'Gateway address', liveKey: 'Twelve Data API key (stored on this device only)', liveKeyPh: 'Enter if you have an API key', liveEvery: 'Refresh every', liveSec: '{n} sec',
      liveSave: 'Save', liveClearKey: 'Clear API key', liveClose: 'Close', liveSaved: 'Settings saved', liveKeyCleared: 'API key cleared',
      aiUnavailable: 'AI summary is available only on pages.dev',
      checkDone: 'Pass', checkFail: 'Fail', checkUnknown: 'Unknown' }
  });
  function ago(ts) {
    if (!ts) return '';
    var mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 1) return CORE.t('agoNow');
    if (mins < 60) return CORE.t('agoMin', { n: mins });
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return CORE.t('agoHr', { n: hrs });
    return CORE.t('agoDay', { n: Math.round(hrs / 24) });
  }

  /* ═══ ui (tanot:invest:ui — local): แท็บล่าสุด/ช่วงกราฟ/ธงล้างแคช · อ่านสด → แก้ → เขียนเสมอ ═══ */
  var UI_KEY = P + 'ui';
  var ui = {
    get: function () { var o = lsJson(UI_KEY); return (o && typeof o === 'object') ? o : {}; },
    set: function (patch) {
      var o = ui.get();
      Object.keys(patch).forEach(function (k) {
        if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) && o[k] && typeof o[k] === 'object') {
          Object.keys(patch[k]).forEach(function (kk) { o[k][kk] = patch[k][kk]; });
        } else o[k] = patch[k];
      });
      lsSet(UI_KEY, o);
      return o;
    }
  };

  /* ═══ เครือข่าย — /api/proxy ของเว็บเองอย่างเดียว (+ fetch ตรงเฉพาะ API ที่เปิด CORS เอง) ═══ */
  function proxied(url) { return '/api/proxy?url=' + encodeURIComponent(url); }
  /* /api/proxy มีเฉพาะ *.pages.dev (python3 -m http.server / GitHub Pages ไม่มี) — นอกนั้นไม่ยิงเน็ตเลย ได้แคช/กรอกเอง
     เทสต์เปิดด้วย window.TANOT_PROXY = { enabled: true } (แบบเดียวกับ TANOT_AI / TANOT_SYNC) */
  function netEnabled() {
    if (window.TANOT_PROXY && typeof window.TANOT_PROXY.enabled === 'boolean') return window.TANOT_PROXY.enabled;
    return /\.pages\.dev$/.test(location.hostname);
  }
  function fetchOnce(url, timeout) {
    if (!netEnabled()) return Promise.reject(new Error('network disabled'));
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var to = ctrl ? setTimeout(function () { ctrl.abort(); }, timeout || 8000) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal, credentials: 'same-origin' } : undefined)
      .then(function (r) { if (to) clearTimeout(to); if (!r.ok) throw new Error('http ' + r.status); return r.text(); },
        function (e) { if (to) clearTimeout(to); throw e; });
  }
  /* direct:true = ลองตรงก่อนแล้วค่อย proxy (API ที่เปิด CORS เอง เช่น alternative.me, api.chnwt.dev) */
  function fetchText(url, opts) {
    opts = opts || {};
    var t = opts.timeout || 8000;
    var viaProxy = function () { return fetchOnce(proxied(url), t); };
    return opts.direct ? fetchOnce(url, t).catch(viaProxy) : viaProxy();
  }
  function fetchParsed(url, parser, opts) {
    return fetchText(url, opts).then(function (txt) { return parser(JSON.parse(txt)); });
  }
  /* คำขอสัญลักษณ์เดียวกันที่ยิงพร้อมกันใช้ promise เดียว */
  var inflight = {};
  function dedupe(key, fn) {
    if (inflight[key]) return inflight[key];
    var p = fn().then(function (v) { delete inflight[key]; return v; }, function (e) { delete inflight[key]; throw e; });
    inflight[key] = p;
    return p;
  }
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /* ยิงเป็นชุดทีละตัว หน่วง gap ms ระหว่างตัว (ไม่รัวใส่ proxy) → Promise<[ผลหรือ null]> */
  function sequence(items, fn, gap) {
    var out = [], i = 0;
    function next() {
      if (i >= items.length) return Promise.resolve(out);
      var idx = i++;
      return Promise.resolve().then(function () { return fn(items[idx], idx); }).then(function (v) { out[idx] = v; }, function () { out[idx] = null; })
        .then(function () { return idx < items.length - 1 ? delay(gap == null ? 260 : gap) : null; }).then(next);
    }
    return next();
  }

  function seriesKey(sym) { return Calc.seriesKey(sym); }
  function quoteKey(sym) { return Calc.quoteKey(sym); }

  /* series เต็ม (กราฟ + วิเคราะห์) — แคช {ts, t, o, h, l, c, v} ที่ seriesKey() */
  function saveSeries(sym, s) {
    lsSet(seriesKey(sym), { ts: Date.now(), t: s.times, o: s.ohlc.map(function (b) { return b.open; }), h: s.highs, l: s.lows, c: s.closes, v: s.vol.map(function (b) { return b.value; }) });
  }
  function loadSeries(sym) {
    var o = lsJson(seriesKey(sym));
    if (!o || !o.c || o.c.length < 5) return null;
    var s = Calc.toSeries(o.t, o.o || o.c, o.h, o.l, o.c, o.v); s.cachedAt = o.ts;
    return s;
  }
  /* สัญญาณของหุ้นจากกราฟในแคช (สูตรเดียวกับหน้ารายตัว) · เก่ากว่า 3 วัน = ไม่บอก */
  function signal(sym) {
    var s = loadSeries(sym);
    if (!s || s.closes.length < 20 || !(Date.now() - s.cachedAt < 3 * 864e5)) return '';
    try { return Calc.analyzeSeries(s).light; } catch (e) { return ''; }
  }
  var SIG = { green: ['น่าสนใจ', 'Interesting'], yellow: ['รอก่อน', 'Wait'], red: ['ระวัง', 'Careful'] };
  function signalHtml(light) { return SIG[light] ? '<span class="sig"><span class="sigdot ' + light + '"></span>' + SIG[light][getLang() === 'en' ? 1 : 0] + '</span>' : ''; }
  /* opts.range ('1y' ค่าเริ่ม) · opts.maxAge ms = ถ้าแคชใหม่กว่านี้ใช้เลยไม่ยิงเน็ต */
  function series(sym, opts) {
    opts = opts || {};
    var cached = loadSeries(sym);
    if (cached && opts.maxAge && Date.now() - cached.cachedAt < opts.maxAge) return Promise.resolve({ series: cached, stale: false, cachedAt: cached.cachedAt });
    return dedupe('s:' + sym + ':' + (opts.range || '1y'), function () {
      return fetchParsed(YAHOO + encodeURIComponent(sym) + '?range=' + (opts.range || '1y') + '&interval=1d', Calc.parseYahoo, { timeout: 9000 }).then(function (s) {
        saveSeries(sym, s); s.cachedAt = Date.now();
        return { series: s, stale: false, cachedAt: s.cachedAt };
      }, function (e) {
        if (cached) return { series: cached, stale: true, cachedAt: cached.cachedAt };
        throw e;
      });
    });
  }

  /* quote ย่อ 5 วัน — แคช {ts, price, prev, spark, mt?} ที่ quoteKey() · ตลาดปิดแน่ๆ + มีแคช = ไม่ยิงซ้ำ (force ข้าม) */
  function marketLikelyOpen(sym) {
    if (/-USD$/.test(sym) || /=F$/.test(sym) || /=X$/.test(sym) || sym === 'DX-Y.NYB') return true;
    return Calc.marketOpen(/^\^SET/.test(sym) ? 'SET.BK' : sym, Date.now());
  }
  /* แคชที่เก็บระหว่างตลาดเปิดแล้วตลาดปิดไปแล้ว = ยังไม่ใช่ราคาปิด ต้องดึงอีกครั้ง */
  function settled(sym, ts) { return !marketLikelyOpen(sym) && !Calc.tradedSince(/^\^SET/.test(sym) ? 'SET.BK' : sym, ts, Date.now()); }
  function quote(sym, opts) {
    opts = opts || {};
    var o = lsJson(quoteKey(sym)), cached = (o && isFinite(o.price)) ? o : null;
    var maxAge = opts.maxAge != null ? opts.maxAge : 3600000;
    if (cached && !opts.force && (Date.now() - cached.ts < maxAge || settled(sym, cached.ts))) return Promise.resolve({ price: cached.price, prev: cached.prev, spark: cached.spark || [], ts: cached.ts, stale: false });
    return dedupe('q:' + sym, function () {
      return fetchParsed(YAHOO + encodeURIComponent(sym) + '?range=5d&interval=1d', Calc.parseQuoteLite, { timeout: 7000 }).then(function (q) {
        var rec = { ts: Date.now(), price: q.price, prev: q.prev, spark: q.spark, mt: q.mt }; // mt = เวลาซื้อขายล่าสุดของตลาด
        lsSet(quoteKey(sym), rec);
        return { price: q.price, prev: q.prev, spark: q.spark, ts: rec.ts, stale: false };
      }, function (e) {
        if (cached) return { price: cached.price, prev: cached.prev, spark: cached.spark || [], ts: cached.ts, stale: true };
        throw e;
      });
    });
  }

  /* อัตราแลกเปลี่ยน USD→THB — ไม่มีอัตรา = reject (ห้ามใช้ค่าเดา) */
  function fx(ccy, opts) {
    opts = opts || {};
    var o = lsJson(Calc.FX_KEY), cached = (o && isFinite(o.rate) && o.rate > 0) ? o : null;
    if (cached && !opts.force && Date.now() - cached.ts < 3600000) return Promise.resolve({ rate: cached.rate, ts: cached.ts, stale: false });
    return dedupe('fx', function () {
      return fetchParsed(YAHOO + 'THB%3DX?range=5d&interval=1d', Calc.parseFxRate, { timeout: 7000 }).then(function (rate) {
        var rec = { ts: Date.now(), rate: rate }; lsSet(Calc.FX_KEY, rec);
        return { rate: rate, ts: rec.ts, stale: false };
      }, function (e) {
        if (cached) return { rate: cached.rate, ts: cached.ts, stale: true };
        throw e;
      });
    });
  }

  /* ราคาทองไทย (thai-gold-api) — API เปิด CORS เอง: ลองตรงก่อนแล้วค่อย proxy */
  function thaiGold(opts) {
    opts = opts || {};
    var o = lsJson(Calc.GOLD_TH_KEY), cached = (o && isFinite(o.barBuyPrice)) ? o : null;
    if (cached && !opts.force && Date.now() - cached.ts < 600000) { var c0 = Object.assign({}, cached); c0.stale = false; return Promise.resolve(c0); }
    return dedupe('goldth', function () {
      return fetchParsed('https://api.chnwt.dev/thai-gold-api/latest', Calc.parseGoldTH, { timeout: 7000, direct: true }).then(function (g) {
        g.ts = Date.now(); g.prev = Calc.goldPrev(cached, g.ts); lsSet(Calc.GOLD_TH_KEY, g); g.stale = false;
        return g;
      }, function (e) {
        if (cached) { var c1 = Object.assign({}, cached); c1.stale = true; return c1; }
        throw e;
      });
    });
  }

  /* ดัชนีความกลัว-ความโลภ (alternative.me) */
  var FNG_KEY = P + 'cache:fng';
  function fng(opts) {
    opts = opts || {};
    var o = lsJson(FNG_KEY), cached = (o && isFinite(o.value)) ? o : null;
    if (cached && !opts.force && Date.now() - cached.ts < 3600000) return Promise.resolve({ value: cached.value, classification: cached.classification, ts: cached.ts, stale: false });
    return dedupe('fng', function () {
      return fetchParsed('https://api.alternative.me/fng/?limit=1&format=json', Calc.parseFng, { timeout: 7000, direct: true }).then(function (r) {
        var rec = { ts: Date.now(), value: r.value, classification: r.classification }; lsSet(FNG_KEY, rec);
        return { value: r.value, classification: r.classification, ts: rec.ts, stale: false };
      }, function (e) {
        if (cached) return { value: cached.value, classification: cached.classification, ts: cached.ts, stale: true };
        throw e;
      });
    });
  }

  /* ข่าว Google News RSS — แสดงเฉพาะหัวข้อ+ที่มา+เวลา+ลิงก์ (ไม่ดึงเนื้อหาเต็ม) · แคช newscache:q:<query> {ts, items≤20} */
  function parseNewsRss(txt) {
    var xml = new DOMParser().parseFromString(txt, 'text/xml');
    if (xml.querySelector('parsererror')) throw new Error('parse error');
    var items = [].slice.call(xml.querySelectorAll('item')).slice(0, 20).map(function (it) {
      var title = it.querySelector('title'), link = it.querySelector('link'), pub = it.querySelector('pubDate'), src = it.querySelector('source');
      return { title: title ? title.textContent : '', link: link ? link.textContent : '#', pubDate: pub ? pub.textContent : '', source: src ? src.textContent : '' };
    }).filter(function (n) { return n.title; });
    if (!items.length) throw new Error('no items');
    return items;
  }
  function newsUrl(query) { return 'https://news.google.com/rss/search?q=' + encodeURIComponent(query) + '&hl=th&gl=TH&ceid=TH:th'; }
  function newsSearchUrl(query) { return 'https://news.google.com/search?q=' + encodeURIComponent(query) + '&hl=th&gl=TH&ceid=TH:th'; }
  function news(query, opts) {
    opts = opts || {};
    var key = P + 'newscache:q:' + query;
    var o = lsJson(key), cached = (o && o.items) ? o : null;
    var limit = opts.limit || 20, maxAge = opts.maxAge != null ? opts.maxAge : 2 * 3600000;
    function out(items, stale, ts) { return { items: items.slice(0, limit), stale: stale, cachedAt: ts }; }
    if (cached && !opts.force && Date.now() - cached.ts < maxAge) return Promise.resolve(out(cached.items, false, cached.ts));
    return dedupe('n:' + query, function () {
      return fetchText(newsUrl(query), { timeout: 8000 }).then(parseNewsRss).then(function (items) {
        var ts = Date.now(); lsSet(key, { ts: ts, items: items });
        return out(items, false, ts);
      }, function (e) {
        if (cached) return out(cached.items, true, cached.ts);
        throw e;
      });
    });
  }
  function newsDate(pubDate, t) {
    var d = pubDate ? new Date(pubDate) : null;
    if (!d || isNaN(d)) return '';
    var mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 60) return mins <= 1 ? CORE.t('agoNow') : CORE.t('agoMin', { n: mins });
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return CORE.t('agoHr', { n: hrs });
    return dateFmt(d, { day: 'numeric', month: 'short', year: hrs > 24 * 300 ? '2-digit' : undefined });
  }

  /* ═══ Live Gateway / Twelve Data (เก็บไว้ตามที่เจ้าของเลือก — คีย์เดิม tanot:market:live-config:v1 เก็บในเครื่องเท่านั้น) ═══ */
  var LIVE_KEY = 'tanot:market:live-config:v1';
  var liveTimer = null, liveBusy = false, liveDlg = null;
  function liveCfg() {
    var d = { provider: 'gateway', gateway: '', apiKey: '', interval: 5 };
    var x = lsJson(LIVE_KEY) || {};
    Object.keys(d).forEach(function (k) { if (x[k] != null) d[k] = x[k]; });
    return d;
  }
  function liveSave(c) { lsSet(LIVE_KEY, c); }
  function fetchJson(url, timeout) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var to = ctrl ? setTimeout(function () { ctrl.abort(); }, timeout || 6000) : null;
    return fetch(url, Object.assign({ headers: { 'Accept': 'application/json' } }, ctrl ? { signal: ctrl.signal } : {})).then(function (r) {
      if (to) clearTimeout(to);
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!r.ok) throw new Error((j && (j.message || j.error)) || ('HTTP ' + r.status));
        return j || {};
      });
    }, function (e) { if (to) clearTimeout(to); throw e; });
  }
  function normalizeLiveQuote(j, sym) {
    var q = j && (j.quote || j.data || j.result || j); q = q && (q.data || q.quote || q);
    var price = Number(q && (q.price != null ? q.price : (q.close != null ? q.close : q.last)));
    if (!isFinite(price)) throw new Error('quote price missing');
    var prev = Number(q.previous_close != null ? q.previous_close : (q.prev_close != null ? q.prev_close : q.previousClose));
    var ch = Number(q.change), pc = Number(q.percent_change != null ? q.percent_change : q.percentChange);
    if (!isFinite(ch) && isFinite(prev)) ch = price - prev;
    if (!isFinite(pc) && isFinite(prev) && prev) pc = ch / prev * 100;
    return { sym: sym, price: price, previous: prev, change: ch, pct: pc, volume: Number(q.volume), timestamp: Number(q.timestamp || q.last_quote_at || Date.now() / 1000) * 1000, marketOpen: q.is_market_open !== false, source: q.source || 'gateway' };
  }
  /* market: 'th' (ชื่อย่อไม่มี .BK, exchange=SET) | 'us' | 'btc' (BTC-USD; Twelve Data ใช้ BTC/USD) → quote สด หรือ reject (provider = yahoo/ไม่ได้ตั้งค่า) */
  function liveQuote(sym, market) {
    var c = liveCfg();
    if (c.provider === 'twelvedata') {
      if (!c.apiKey) return Promise.reject(new Error('Twelve Data API key missing'));
      var tdSym = market === 'btc' ? sym.replace('-', '/') : sym;
      var u = 'https://api.twelvedata.com/quote?symbol=' + encodeURIComponent(tdSym) + (market === 'th' ? '&exchange=SET' : '') + '&apikey=' + encodeURIComponent(c.apiKey);
      return fetchJson(u).then(function (j) { if (j && j.status === 'error') throw new Error(j.message || 'Twelve Data error'); var q = normalizeLiveQuote(j, sym); q.source = 'Twelve Data'; return q; });
    }
    if (c.provider === 'gateway') {
      var base = (c.gateway || '').replace(/\/$/, '');
      if (!base) return Promise.reject(new Error('gateway not configured'));
      return fetchJson(base + '/quote?symbol=' + encodeURIComponent(sym)).then(function (j) { var q = normalizeLiveQuote(j, sym); q.source = 'Tanot Gateway'; return q; });
    }
    return Promise.reject(new Error('historical'));
  }
  function liveStop() { if (liveTimer) { clearInterval(liveTimer); liveTimer = null; } }
  /* getSym() คืนสัญลักษณ์ปัจจุบัน (หน้าหุ้นเปลี่ยนตัวได้) · onQuote(q) / onError(err) · provider = yahoo → ไม่ทำอะไร (คืน false) */
  function liveStart(getSym, market, onQuote, onError) {
    liveStop();
    var c = liveCfg();
    if (c.provider === 'yahoo') return false;
    function tick() {
      if (liveBusy) return;
      var sym = typeof getSym === 'function' ? getSym() : getSym;
      if (!sym) return;
      liveBusy = true;
      liveQuote(sym, market).then(onQuote, function (e) { if (onError) onError(e); }).then(function () { liveBusy = false; }, function () { liveBusy = false; });
    }
    liveTimer = setInterval(tick, Math.max(5, Number(c.interval) || 5) * 1000);
    window.addEventListener('beforeunload', liveStop);
    tick();
    return true;
  }
  /* กล่องตั้งค่าเดียวใช้ทุกหน้าที่มีราคาสด — <dialog class="dialog"> สร้างครั้งแรกที่เปิด · onSaved() หลังบันทึก */
  function liveOpenSettings(onSaved, note) {
    if (typeof HTMLDialogElement === 'undefined') return;
    if (!liveDlg) {
      var dlg = document.createElement('dialog');
      dlg.className = 'dialog'; dlg.id = 'investLiveDialog'; dlg.setAttribute('aria-modal', 'true');
      dlg.innerHTML =
        '<div class="dialog-head"><h2 data-core="liveTitle"></h2></div>' +
        '<div class="dialog-body stack">' +
          '<div class="field"><label for="ilProvider" data-core="liveProvider"></label><select id="ilProvider"><option value="gateway" data-core="liveGateway"></option><option value="twelvedata" data-core="liveTwelve"></option><option value="yahoo" data-core="liveYahoo"></option></select></div>' +
          '<div class="field"><label for="ilGateway" data-core="liveGatewayUrl"></label><input class="input" id="ilGateway" type="url" inputmode="url" autocomplete="off" placeholder="https://"></div>' +
          '<div class="field"><label for="ilKey" data-core="liveKey"></label><input class="input" id="ilKey" type="password" autocomplete="off" data-core-ph="liveKeyPh"></div>' +
          '<div class="field"><label for="ilEvery" data-core="liveEvery"></label><select id="ilEvery"><option value="5"></option><option value="10"></option><option value="30"></option></select></div>' +
          '<div class="status" id="ilStatus" role="status"></div>' +
        '</div>' +
        '<div class="dialog-foot"><button type="button" class="btn ghost" id="ilClear" data-core="liveClearKey"></button><button type="button" class="btn" id="ilClose" data-core="liveClose"></button><button type="button" class="btn primary" id="ilSave" data-core="liveSave"></button></div>';
      document.body.appendChild(dlg);
      liveDlg = dlg;
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
      dlg.querySelector('#ilClose').addEventListener('click', function () { dlg.close(); });
      dlg.querySelector('#ilSave').addEventListener('click', function () {
        var c = liveCfg();
        liveSave({ provider: dlg.querySelector('#ilProvider').value, gateway: dlg.querySelector('#ilGateway').value.trim(), apiKey: dlg.querySelector('#ilKey').value.trim() || c.apiKey, interval: Number(dlg.querySelector('#ilEvery').value) || 5 });
        dlg.querySelector('#ilKey').value = '';
        dlg.querySelector('#ilStatus').textContent = CORE.t('liveSaved');
        if (dlg._onSaved) dlg._onSaved();
      });
      dlg.querySelector('#ilClear').addEventListener('click', function () {
        var c = liveCfg(); c.apiKey = ''; liveSave(c);
        dlg.querySelector('#ilKey').value = ''; dlg.querySelector('#ilStatus').textContent = CORE.t('liveKeyCleared');
        if (dlg._onSaved) dlg._onSaved();
      });
    }
    var d = liveDlg;
    [].forEach.call(d.querySelectorAll('[data-core]'), function (el) { el.textContent = CORE.t(el.getAttribute('data-core')); });
    [].forEach.call(d.querySelectorAll('[data-core-ph]'), function (el) { el.setAttribute('placeholder', CORE.t(el.getAttribute('data-core-ph'))); });
    [].forEach.call(d.querySelectorAll('#ilEvery option'), function (o) { o.textContent = CORE.t('liveSec', { n: o.value }); });
    var c = liveCfg();
    d.querySelector('#ilProvider').value = c.provider; d.querySelector('#ilGateway').value = c.gateway || '';
    d.querySelector('#ilKey').value = ''; d.querySelector('#ilEvery').value = String(c.interval || 5);
    d.querySelector('#ilStatus').textContent = note || '';
    d._onSaved = onSaved || null;
    if (!d.open) d.showModal();
  }

  /* ═══ AI คลาวด์อย่างเดียว (ตัดโมเดลในเบราว์เซอร์ออกจากหน้าลงทุนแล้ว — ห้ามสร้าง ai-chat-worker จากหน้าลงทุน) ═══ */
  function aiAvailable() { return !!(window.AiClient && window.AiClient.available && window.AiClient.available()); }
  /* โมเดลเล็ก/ใหญ่บางครั้ง "พูดตาม" ข้อความ system/reminder ที่สั่งห้ามทำนี่นั่นออกมาเป็นเนื้อหาจริง — กรองบรรทัดที่ขึ้นต้น "ห้าม"/"Never" ทิ้ง */
  function stripLeaked(text) {
    return (text || '').split('\n').filter(function (line) { return !/^\s*(ห้าม|Never\b)/i.test(line); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /* task = ป้ายแคช D1 เดิม (o.onResult(r) = เรียกกับผลดิบ {text, cached} ก่อนคืนข้อความ ไว้ให้หน้าบอก "จากแคช")  ·   (stock:thaistock, stock:globalstock, stock:bitcoin, stock:gold, stock:commodities) → Promise<text> (ผ่าน stripLeaked แล้ว)
     ไม่ใช่ pages.dev → reject code 'unavailable' · ล้มเหลว → reject (หน้าแสดง AiClient.friendlyMessage(err)) — ไม่ถอยไปโมเดลในเบราว์เซอร์ */
  function summarize(o) {
    if (!aiAvailable()) { var e = new Error(CORE.t('aiUnavailable')); e.code = 'unavailable'; return Promise.reject(e); }
    return window.AiClient.summarize({ task: o.task, messages: o.messages }).then(function (r) { if (o.onResult) o.onResult(r); return stripLeaked(r.text); });
  }
  function aiMessage(err) { return (window.AiClient && window.AiClient.friendlyMessage) ? window.AiClient.friendlyMessage(err) : ((err && err.message) || ''); }

  /* ═══ UI กลาง ═══ */
  /* tabs — กติกาหัวข้อ 2: hash → แท็บที่จำไว้ใน ui.tabs[page] → ค่าเริ่ม · สลับด้วย history.replaceState (ไม่เพิ่มประวัติ back) + ฟัง hashchange
     โหลดแท็บครั้งแรกที่เปิดเท่านั้น (onShow(key, first)) — แท็บที่ไม่ได้เปิดไม่ยิงเน็ต · tabs: [{key, label}] หรือ labelKey+t
     menu: true = แท็บนี้มีรายการของตัวเองในแถบ 4 หมวดแล้ว ไม่วาดปุ่มซ้ำในหน้า (hash/ลิงก์เดิมยังเปิดได้) · เหลือให้เลือกน้อยกว่า 2 = ซ่อนทั้งแถว
     also: ['us'] = hash อื่นที่ใช้แท็บปุ่มเดียวกัน (หน้าหุ้น: #th/#us อยู่ใต้ "หุ้นของฉัน") — onShow ได้ key จริง */
  function tabs(o) {
    var el = o.el, owner = {}, shown = {}, cur = null;
    o.tabs.forEach(function (x) { owner[x.key] = x.key; (x.also || []).forEach(function (k) { owner[k] = x.key; }); });
    var keys = Object.keys(owner);
    el.className = (el.className ? el.className + ' ' : '') + 'tabs';
    el.setAttribute('role', 'tablist');
    function labelOf(x) { return x.labelKey && o.t ? o.t(x.labelKey) : x.label; }
    var own = o.tabs.filter(function (x) { return !x.menu; });
    function mark() {
      el.hidden = own.length < 2 || !own.some(function (x) { return x.key === owner[cur]; });
      [].forEach.call(el.children, function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === owner[cur])); });
    }
    function render() {
      el.innerHTML = own.map(function (x) {
        return '<button type="button" class="tab" role="tab" id="tab-' + esc(x.key) + '" data-tab="' + esc(x.key) + '" aria-selected="false">' + esc(labelOf(x)) + '</button>';
      }).join('');
      mark();
    }
    function pick() {
      var h = (location.hash || '').replace(/^#/, '');
      if (keys.indexOf(h) >= 0) return h;
      var saved = (ui.get().tabs || {})[o.page];
      if (keys.indexOf(saved) >= 0) return saved;
      return o.def || keys[0];
    }
    function show(key, fromHash) {
      if (keys.indexOf(key) < 0) return;
      var first = !shown[key]; shown[key] = true; cur = key;
      var patch = { tabs: {} }; patch.tabs[o.page] = key; ui.set(patch);
      if (!fromHash) {
        var h = '#' + key;
        if (location.hash !== h) { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { location.hash = h; } }
      }
      mark();
      if (o.onShow) o.onShow(key, first);
      navTab = key; if (navBuild) navBuild();
    }
    render();
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.tab'); if (!b) return;
      var k = b.getAttribute('data-tab'); show(owner[cur] === k ? cur : k, false);
    });
    window.addEventListener('hashchange', function () {
      var h = (location.hash || '').replace(/^#/, '');
      if (keys.indexOf(h) >= 0 && h !== cur) show(h, true);
    });
    cur = pick(); render(); show(cur, true);
    onLang(render); // ป้ายแท็บเปลี่ยนตามภาษาทันที (หน้าไม่ต้องเรียก rerender เอง)
    return { show: function (k) { show(k, false); }, current: function () { return cur; }, rerender: function () { render(); } };
  }

  /* ── เมนู 4 หมวดของการลงทุน (docs/invest-redesign.md หัวข้อ 4) — นิยามที่เดียว ใช้ทั้งแถบบนทุกหน้าและรายการในห้องของ invest.html
     รายการ: [คีย์, ลิงก์, ไทย, อังกฤษ, คีย์หัวข้อของเครื่องที่ไปด้วยกัน (หมวดวางแผน)] · ?go=<คีย์ data-i18n ของหัวข้อ> = เลื่อนไปหัวข้อนั้น (goTo) */
  var ROOMS = [
    { key: 'port', th: 'พอร์ต', en: 'Portfolio', items: [
      ['stock', 'invest-stock.html#th', 'หุ้น', 'Stocks'], ['fund', 'invest-fund.html#th', 'กองทุน', 'Funds'], ['gold', 'invest-gold.html#gold', 'ทอง', 'Gold'],
      ['bitcoin', 'invest-bitcoin.html', 'Bitcoin', 'Bitcoin'], ['gov-bond', 'invest-gov-bond.html', 'พันธบัตร', 'Bonds'], ['lottery', 'invest-lottery.html#gsb', 'สลากออมทรัพย์', 'Savings lottery']] },
    { key: 'find', th: 'หาตัวใหม่', en: 'Discover', items: [
      ['search', 'invest-stock.html?go=findHead#th', 'ค้นหาและติดตามหุ้น', 'Search and watch stocks'], ['scan', 'invest-stock.html#scan', 'สแกนหุ้น', 'Stock scanner'],
      ['markets', 'invest-gold.html#markets', 'ค่าเงินและวัตถุดิบ', 'FX and commodities'], ['news', 'invest-news.html', 'ข่าวหุ้น', 'Market news']] },
    { key: 'plan', th: 'วางแผน', en: 'Plan', items: [
      ['fund-dca', 'invest-fund.html?go=dcaTitle#th', 'ออมกองทุน (DCA)', 'Fund DCA', 'ddTitle'], ['fund-tax', 'invest-fund.html?go=taxTitle#th', 'ลดหย่อนภาษีกองทุน', 'Fund tax deduction'],
      ['gold-dca', 'invest-gold.html?go=dcaTitle#gold', 'ออมทอง (DCA)', 'Gold DCA', 'ddTitle'], ['btc-dca', 'invest-bitcoin.html?go=dcaTitle', 'ออม Bitcoin (DCA)', 'Bitcoin DCA'],
      ['bond-calc', 'invest-gov-bond.html?go=calcTitle', 'ผลตอบแทนพันธบัตร', 'Bond yield', 'cmpTitle'], ['lottery-calc', 'invest-lottery.html?go=tiersCardTitle#gsb', 'ผลตอบแทนสลาก', 'Savings lottery return', 'cmpTitle'],
      ['business', 'invest-business.html', 'ลงทุนทำธุรกิจ', 'Business plan']] },
    { key: 'log', th: 'บันทึก', en: 'Records', items: [
      ['pay', 'invest.html#log', 'วันรับเงิน', 'Payout dates'], ['journal', 'invest-trade-journal.html#all', 'สมุดเทรด', 'Trade journal'], ['paper', 'invest-stock.html#paper', 'พอร์ตจำลอง', 'Paper portfolio'],
      ['govt', 'invest-lottery.html#govt', 'สลากกินแบ่ง', 'Government lottery']] }
  ];
  function roomLabel(x) { return Array.isArray(x) ? x[getLang() === 'en' ? 3 : 2] : x[getLang() === 'en' ? 'en' : 'th']; }
  function urlParts(u) { var m = /^([^?#]*?)(?:\.html)?(?:\?go=([^#]*))?(?:#(.*))?$/.exec(u); return { f: m[1], go: m[2] || '', h: m[3] || '' }; }
  /* หน้า + แท็บ + ?go ตอนนี้ → { room, item } · แท็บลูกที่ไม่มีรายการของตัวเอง (#us #global #baac) = รายการแรกของหน้านั้น */
  function whereAmI(hash) {
    var f = location.pathname.split('/').pop().replace(/\.html$/, ''), go = new URLSearchParams(location.search).get('go') || '', best = null, score = 0;
    ROOMS.forEach(function (r) {
      r.items.forEach(function (it) {
        var p = urlParts(it[1]); if (p.f !== f || (p.go && p.go !== go)) return;
        var s = 1 + (p.go ? 4 : 0) + (p.h && p.h === hash ? 2 : 0);
        if (s > score) { score = s; best = { room: r, item: it }; }
      });
    });
    return best;
  }
  var navBuild = null, navTab = null;
  /* หมวดวางแผน: เครื่องคิดเลขอยู่ในหน้าสินทรัพย์เดิม · เข้าด้วย ?go= = ทั้งหน้าเหลือแค่เครื่องนั้น (theme.css [data-iv-plan]) · เข้าแบบปกติ = แถวลิงก์แทนเครื่อง
     เรียกจาก build() ทุกครั้ง: เปิดหน้า สลับแท็บ (แผงสร้างทีหลัง) สลับภาษา */
  function planTools(at, hash) {
    var here = at && at.room.key === 'plan' ? at.item : null, body = document.body, head = document.querySelector('.page-head.plan');
    function boxes(k) { return [].map.call(document.querySelectorAll('main .card details > summary[data-i18n="' + k + '"]'), function (s) { return s.parentNode; }); }
    var on = here && urlParts(here[1]).go && boxes(urlParts(here[1]).go).some(function (d) { return !d.parentNode.closest('[hidden]'); });
    if (on) body.setAttribute('data-iv-plan', here[0]); else body.removeAttribute('data-iv-plan');
    if (on && !head) { head = document.createElement('div'); head.className = 'page-head plan'; head.innerHTML = '<h1></h1>'; document.querySelector('main').insertBefore(head, document.querySelector('main').firstChild); }
    if (head) head.firstChild.textContent = on ? roomLabel(here) : '';
    ROOMS[2].items.forEach(function (it) {
      var p = urlParts(it[1]), mine = on && it === here;
      if (!p.go || p.f !== location.pathname.split('/').pop().replace(/\.html$/, '')) return;
      [p.go].concat(it[4] || []).forEach(function (k, i) {
        boxes(k).forEach(function (d) {
          d.hidden = !mine;
          if (mine) { d.setAttribute('data-plan', i ? 'more' : 'main'); d.closest('.card').setAttribute('data-plan', 'card'); if (!i) d.open = true; }
          if (i || on) return;
          var a = d.previousElementSibling;
          if (!a || !a.classList.contains('iv-golink')) { a = document.createElement('a'); a.className = 'iv-golink'; d.parentNode.insertBefore(a, d); }
          a.href = it[1].replace(/#.*/, '') + (p.h ? '#' + (hash || p.h) : '');
          a.innerHTML = '<span>' + esc(roomLabel(it)) + '</span><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-right"/></svg>';
        });
      });
    });
  }
  /* แถบบนของหน้าลงทุน: 4 หมวด + หน้าในหมวดนั้น · invest.html (activeKey 'overview') มีแต่ 4 หมวด หมวดอยู่ใน hash ของหน้าเอง */
  function subnav(el, activeKey) {
    var again = !!el._ivSubnav, hub = activeKey === 'overview'; el._ivSubnav = true; // หน้าเรียกซ้ำตอนสลับภาษา — ไม่ลงทะเบียน listener เพิ่ม (กันสะสม)
    var sub = el.parentNode, top = sub.parentNode.querySelector('.iv-rooms');
    if (!top) { top = document.createElement('div'); top.className = 'iv-rooms'; sub.parentNode.insertBefore(top, sub); }
    sub.parentNode.setAttribute('aria-label', CORE.t('roomsAria'));
    /* เส้นใต้แท็บเลื่อนจากห้องก่อนหน้า — จำใน sessionStorage เพราะห้องส่วนใหญ่อยู่คนละหน้า · มาจากนอกหมวดลงทุน = ไม่เลื่อน */
    var lastRoom = null;
    try { if (document.referrer && /^\/(.*\/)?invest[^/]*$/.test(new URL(document.referrer).pathname)) lastRoom = sessionStorage.getItem('tanot:invest:room'); } catch (e) {}
    function slideTab(room) {
      var link = function (k) { return ROOMS.some(function (r) { return r.key === k; }) ? top.querySelector('[data-room="' + k + '"]') : null; };
      var was = link(lastRoom), now = link(room), dx = was && now ? was.offsetLeft - now.offsetLeft : 0;
      if (dx && now.animate && !calm()) now.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::after' });
      if (room) { lastRoom = room; try { sessionStorage.setItem('tanot:invest:room', room); } catch (e) {} }
    }
    function build() {
      var h = (location.hash || '').replace(/^#/, ''), at = hub ? { room: ROOMS.filter(function (r) { return r.key === h; })[0] || ROOMS[0] } : whereAmI(navTab || h);
      sub.parentNode.setAttribute('aria-label', CORE.t('roomsAria'));
      top.innerHTML = ROOMS.map(function (r) {
        return '<a href="' + (hub ? '#' + r.key : 'invest.html' + (r.key === 'port' ? '' : '#' + r.key)) + '" data-room="' + r.key + '"' + (at && at.room === r ? ' class="on"' + (hub ? ' aria-current="page"' : ' aria-current="true"') : '') + '>' + esc(roomLabel(r)) + '</a>';
      }).join('');
      slideTab(at && at.room.key);
      sub.hidden = hub || !at; if (!hub) planTools(at, navTab || h);
      el.innerHTML = sub.hidden ? '' : at.room.items.map(function (it) {
        return '<a href="' + esc(it[1]) + '"' + (it === at.item ? ' class="on" aria-current="page"' : '') + '>' + esc(roomLabel(it)) + '</a>';
      }).join('');
      var on = el.querySelector('a.on'); if (on && el.scrollWidth > el.clientWidth) { try { el.scrollLeft = Math.max(0, on.offsetLeft - 40); } catch (e) {} }
    }
    navBuild = build; build();
    if (!again) { onLang(build); window.addEventListener('hashchange', build); }
  }
  /* ?go=<คีย์ data-i18n> จากเมนู → เลื่อนไปหัวข้อนั้น (แท็บสร้าง DOM ทีหลังจึงรอ) · เลื่อนซ้ำหลังโหลดครบเพราะกราฟ/ราคาดันหน้า หยุดเมื่อผู้ใช้แตะเอง */
  function goTo() {
    var go = new URLSearchParams(location.search).get('go'), n = 0, touched = false;
    if (!/^\w+$/.test(go || '')) return;
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (e) { window.addEventListener(e, function () { touched = true; }, { once: true, passive: true }); });
    (function step() {
      if (touched) return;
      var h = [].filter.call(document.querySelectorAll('[data-i18n="' + go + '"]'), function (x) { return x.getClientRects().length; })[0];
      if (h) { var d = h.closest('details'); if (d) d.open = true; var box = h.closest('.card,details') || h, y = box.getBoundingClientRect().top;
        if (y < 0 || y > innerHeight * 0.4) { box.style.scrollMarginTop = 'calc(var(--ome-nav-h) + 12px)'; box.scrollIntoView({ block: 'start' }); } } // อยู่จอแรกแล้วไม่ต้องเลื่อน
      if (n++ < 6) setTimeout(step, 250);
    })();
  }
  if (document.readyState === 'complete') goTo(); else window.addEventListener('load', goTo);

  /* ช่องหนึ่งของ .strip (ที่ถืออยู่) · v/s = HTML ที่ escape แล้ว */
  function cell(k, v, s, cls) { return '<div class="strip-cell"><span class="k">' + esc(k) + '</span><span class="v ' + (cls || '') + '">' + v + '</span><span class="s">' + (s || '') + '</span></div>'; }
  /* แถว "น่าซื้อไหม" ของทุกหน้ารายตัว: กดแล้วกางเหตุผล (aria-controls) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.verdict-row[aria-controls]'); if (!b) return;
    var open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open)); document.getElementById(b.getAttribute('aria-controls')).hidden = !open;
  });

  /* เช็กลิสต์ — checks = ผลของ InvestCalc.checklist.* · textFn(item) → ข้อความของรายการ (หน้าแปลงรหัส → ข้อความเอง) */
  function renderChecklist(el, checks, textFn) {
    el.innerHTML = checks.map(function (c) {
      var ic = c.ok === true ? 'check' : c.ok === false ? 'x' : 'minus';
      return '<li class="' + (c.ok === false ? 'fail' : 'pass') + '"><span class="ic"><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + ic + '"/></svg></span><span>' + esc(textFn(c)) + '</span></li>';
    }).join('');
  }

  /* ═══ ล้างแคชเก่าที่ไม่มีใครใช้แล้ว (หัวข้อ 3.5) — ครั้งเดียวต่อเครื่อง · ก่อนลบทุกคีย์ต้องเป็น kind 'cache' ตาม registry ไม่ใช่ห้ามลบ ═══ */
  function cleanupLegacyCache() {
    var R = window.TanotRegistry;
    if (!R || !R.classify) return 0;
    if (ui.get().cleaned) return 0;
    var prefixes = [P + 'cache:hub:', P + 'cache:comm:q:', P + 'newscache:'];
    var keepPrefix = P + 'newscache:q:';
    var exact = [P + 'cache:comm:thaigold', P + 'cache:btc:fng', P + 'cache:gold:dxy', P + 'cache:gold:tnx'];
    var del = [], i, k;
    try {
      for (i = 0; i < localStorage.length; i++) {
        k = localStorage.key(i);
        if (!k) continue;
        if (exact.indexOf(k) >= 0) del.push(k);
        else if (k.indexOf(keepPrefix) !== 0 && prefixes.some(function (p) { return k.indexOf(p) === 0; })) del.push(k);
      }
      var n = 0;
      del.forEach(function (key) {
        var kind = R.classify(key).kind;
        if (kind === 'cache') { localStorage.removeItem(key); n++; }
      });
      ui.set({ cleaned: 1 });
      return n;
    } catch (e) { return 0; }
  }

  /* อ่านข้อมูลผู้ใช้ — อ่านสด (ไม่ถืออาร์เรย์ค้าง) · rows(key) = list ของคีย์ tanot:invest:<key> */
  function rows(key) { var a = lsJson(P + key); return Array.isArray(a) ? a : []; }

  /* ══ กราฟแบบสมุดบัญชี: เส้นบรรทัดแนวนอน ตัวเลขอยู่คอลัมน์ขวา สีมาจากคลาส .iv-chart ใน theme.css (สลับธีมไม่ต้องวาดใหม่)
     วาดตามความกว้างจริงของกล่อง ตัวหนังสือจึงไม่ถูกย่อ/ยืด · แตะหรือชี้เพื่ออ่านค่า ══ */
  function ticks(lo, hi) {
    var raw = (hi - lo) / 3 || Math.abs(hi) / 3 || 1, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), r = raw / mag;
    var step = (r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1) * mag, a = [], v;
    for (v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) a.push(v);
    return a;
  }
  /* ตัวเลขย่อบนแกนกราฟ (95,000 → 95K) · ค่าเต็มอยู่ในกล่องตอนแตะ/ชี้ */
  function short(v) {
    var a = Math.abs(v), u = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e4 ? [1e3, 'K'] : [1, ''];
    return (v < 0 ? '−' : '') + (a / u[0]).toLocaleString('en-US', { maximumFractionDigits: a < 1 ? 4 : 2 }) + u[1];
  }
  function paper(el, spec) {
    var sym = spec.money(0).replace(/[\d.,]+/g, ''), axis = function (v) { return (v < 0 ? '−' : '') + sym + short(Math.abs(v)); };
    function draw() {
      var W = el.clientWidth; if (!W) return;
      var tk = ticks(spec.lo, spec.hi), H = 210, top = 22, base = H - 24, a = tk[0], b = tk[tk.length - 1];
      var y = function (v) { return base - (v - a) / (b - a) * (base - top); };
      var colW = Math.max.apply(null, tk.map(function (v) { return axis(v).length; })) * 8 + 10, w = W - colW;
      var g = spec.draw(w, y, base);
      el.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(spec.aria) + '">' +
        tk.map(function (v, i) { return '<line class="' + (i ? 'rule' : 'base') + '" x1="0" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="amt" x="' + W + '" y="' + (y(v) - 5) + '">' + esc(axis(v)) + '</text>'; }).join('') +
        g.svg + g.labels.map(function (l) { return '<text class="' + (l.end ? 'amt' : l.mid ? 'mid' : '') + '" x="' + l.x + '" y="' + (H - 6) + '">' + esc(l.t) + '</text>'; }).join('') +
        '<line class="cur" y1="' + top + '" y2="' + base + '" visibility="hidden"/></svg><div class="tip" hidden></div>';
      var tip = el.querySelector('.tip'), cur = el.querySelector('.cur');
      el.onpointermove = el.onpointerdown = function (e) {
        var px = e.clientX - el.getBoundingClientRect().left, k = 0;
        g.xs.forEach(function (x, i) { if (Math.abs(x - px) < Math.abs(g.xs[k] - px)) k = i; });
        cur.setAttribute('x1', g.xs[k]); cur.setAttribute('x2', g.xs[k]); cur.setAttribute('visibility', 'visible');
        tip.hidden = false; tip.innerHTML = spec.tip(k);
        var tw = tip.offsetWidth, x = g.xs[k]; tip.style.left = Math.max(0, Math.min(W - tw, x < W / 2 ? x + 10 : x - tw - 10)) + 'px'; // ข้างนิ้ว ไม่ทับจุดที่อ่าน
      };
      el.onpointerleave = function () { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); };
    }
    el.ivDraw = draw; draw();
    if (!el.ivObs && 'ResizeObserver' in window) {
      var last = el.clientWidth;
      el.ivObs = new ResizeObserver(function () { if (el.clientWidth !== last) { last = el.clientWidth; el.ivDraw(); } });
      el.ivObs.observe(el);
    }
  }
  function bahtInt(n) { return (n < 0 ? '−' : '') + '฿' + Math.round(Math.abs(n)).toLocaleString('en-US'); }
  /* ป้ายวันที่ใต้กราฟ 3–4 จุด: ช่วง ≤ ~3 เดือน = วันที่ห่างเท่ากัน · ยาวกว่า = ต้นเดือน/ต้นปี บอกปีที่จุดแรกและเมื่อขึ้นปีใหม่ */
  function dateTicks(t0, t1) {
    var out = [], i, day = 864e5, days = (t1 - t0) / day, D = function (t, o) { return dateFmt(new Date(t), o); };
    if (days <= 100) {
      var n = Math.min(3, Math.max(1, Math.round(days)));
      for (i = 0; i <= n; i++) out.push({ t: t0 + (t1 - t0) * i / n, s: D(t0 + (t1 - t0) * i / n, { day: 'numeric', month: 'short' }) });
      return out;
    }
    var a = new Date(t0), m = a.getFullYear() * 12 + a.getMonth() + 1, e = new Date(t1), end = e.getFullYear() * 12 + e.getMonth(), step = [1, 2, 3, 4, 6, 12, 24, 60, 120].filter(function (x) { return Math.floor(end / x) - Math.ceil(m / x) + 1 <= 4; })[0] || 240, yr = null;
    for (i = Math.ceil(m / step) * step; i <= end; i += step) {
      var y = Math.floor(i / 12), d = new Date(y, i % 12, 1);
      out.push({ t: d.getTime(), s: D(d, step >= 12 ? { year: 'numeric' } : y !== yr ? { month: 'short', year: '2-digit' } : { month: 'short' }) }); yr = y;
    }
    return out;
  }
  /* เส้นมูลค่าตามวันที่ + เส้นประของเงินที่ลง (ถ้าทุกจุดมี c) — pts: [{ t: ms, v, c }] · o = { aria, value, cost, gain } ชื่อในคำอธิบายสี/กล่องค่า */
  function lineChart(el, pts, o) {
    var vs = pts.map(function (p) { return p.v; }), n = pts.length, t0 = pts[0].t, span = pts[n - 1].t - t0 || 1;
    var two = !!o.cost && pts.every(function (p) { return isFinite(p.c) && p.c > 0; }), all = two ? vs.concat(pts.map(function (p) { return p.c; })) : vs;
    paper(el, { lo: Math.min.apply(null, all), hi: Math.max.apply(null, all), money: bahtInt, aria: o.aria,
      tip: function (k) {
        var p = pts[k], g = p.v - p.c;
        return '<span>' + esc(dateFmt(new Date(p.t), { day: 'numeric', month: 'short', year: 'numeric' })) + '</span><b>' + esc(bahtInt(p.v)) + '</b>' + (two ? '<span>' + esc(o.gain + ' ' + (g > 0 ? '+' : '') + bahtInt(g) + ' (' + (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g / p.c * 100).toFixed(1) + '%)') + '</span>' : '');
      },
      draw: function (w, y, base) {
        var X = function (t) { return 5 + (t - t0) / span * (w - 14); }, xs = pts.map(function (p) { return X(p.t); });
        var line = function (k) { return pts.map(function (p, i) { return xs[i].toFixed(1) + ',' + y(p[k]).toFixed(1); }).join(' '); };
        return { xs: xs, labels: dateTicks(t0, t0 + span).map(function (l) { var x = X(l.t); return x < 22 ? { x: 0, t: l.s } : { x: x, t: l.s, mid: 1 }; }),
          svg: '<path class="area" d="M' + xs[0].toFixed(1) + ',' + base + ' L' + line('v') + ' L' + xs[n - 1].toFixed(1) + ',' + base + 'Z"/>' + (two ? '<path class="paid" d="M' + line('c') + '"/>' : '') +
            '<polyline class="ln" points="' + line('v') + '"/><circle class="dot" r="4.5" cx="' + xs[n - 1] + '" cy="' + y(vs[n - 1]) + '"/>' };
      } });
    chartKey(el, two ? [['value', o.value], ['paid', o.cost]] : []);
  }
  function chartKey(el, items) {
    var key = el.nextElementSibling;
    if (!key || !key.classList.contains('iv-key')) { key = document.createElement('div'); key.className = 'iv-key'; el.after(key); }
    key.innerHTML = items.map(function (x) { return '<span><i class="' + x[0] + '"></i>' + esc(x[1]) + '</span>'; }).join('');
  }
  /* แผนออม: แท่งละปี เงินที่ใส่ (โปร่ง) + กำไร (ทึบ) · ขาดทุน = แท่งมูลค่าโปร่งในกรอบประของเงินที่ใส่ — months: [{ cost, value }] รายเดือน */
  function planChart(el, months, o) {
    var ys = [], i, money = o.money || bahtInt, en = getLang() === 'en';
    for (i = 11; i < months.length; i += 12) ys.push(months[i]);
    if (months.length % 12) ys.push(months[months.length - 1]);
    if (!ys.length) { el.innerHTML = ''; return; }
    var n = ys.length, name = function (k) { return (en ? 'Year ' : 'ปี ') + (k + 1); };
    paper(el, { lo: 0, hi: Math.max.apply(null, ys.map(function (r) { return Math.max(r.cost, r.value); })), money: money,
      aria: name(n - 1) + ' ' + o.cost + ' ' + money(ys[n - 1].cost) + ' ' + o.gain + ' ' + money(ys[n - 1].value - ys[n - 1].cost),
      tip: function (k) { var r = ys[k]; return '<b>' + esc(name(k) + ' ' + money(r.value)) + '</b><span>' + esc(o.cost + ' ' + money(r.cost)) + '</span><span>' + esc(o.gain + ' ' + money(r.value - r.cost)) + '</span>'; },
      draw: function (w, y, base) {
        var pitch = w / n, bw = Math.max(2, Math.min(30, pitch - Math.max(2, pitch * 0.3))), every = Math.ceil(n / 6);
        var xs = ys.map(function (r, k) { return pitch * (k + 0.5); });
        function bar(cls, k, from, to) { return '<rect class="' + cls + '" x="' + (xs[k] - bw / 2).toFixed(1) + '" width="' + bw.toFixed(1) + '" y="' + y(to).toFixed(1) + '" height="' + Math.max(0, y(from) - y(to)).toFixed(1) + '"/>'; }
        return { xs: xs, labels: xs.map(function (x, k) { return { x: x, t: String(k + 1), mid: 1 }; }).filter(function (l, k) { return k === n - 1 ? true : k % every === 0 && n - 1 - k >= every / 2; }),
          svg: ys.map(function (r, k) { return r.value >= r.cost ? bar('cost', k, 0, r.cost) + bar('gain', k, r.cost, r.value) : bar('cost', k, 0, r.value) + bar('loss', k, r.value, r.cost); }).join('') };
      } });
    chartKey(el, [['cost', o.cost], ['gain', o.gain]]);
  }
  /* กราฟราคา (Lightweight Charts) หน้าตาเดียวกัน: มีแต่เส้นบรรทัดแนวนอน · แท่งขึ้นโปร่ง แท่งลงทึบ */
  function paperChart() {
    var CT = window.OmeChartTheme, c = CT.get(), o = CT.lightweight();
    o.grid.vertLines.visible = o.grid.horzLines.visible = false; // เส้นแนวนอนวาดเองใน paperAxis
    o.crosshair.horzLine.labelVisible = false;
    o.rightPriceScale.borderVisible = false;
    o.rightPriceScale.entireTextOnly = true; // ตัวเลขบนสุดไม่โดนตัดครึ่ง
    o.timeScale.borderColor = c.text;
    o.layout.fontSize = 13;
    return o;
  }
  function paperCandles() { var CT = window.OmeChartTheme, o = CT.candles(); o.upColor = CT.get().surface; o.borderVisible = true; o.lastValueVisible = o.priceLineVisible = false; return o; }
  /* แกนราคาของกราฟแท่งเทียน/เส้น: เลขย่อ 2–4 ตัวตามช่วงที่เห็น + กล่องค่าเต็มตอนแตะ/ชี้
     o.ticks = แกนคงที่ (RSI 30/70) · คืนฟังก์ชันวาดใหม่ (เรียกหลังเปลี่ยนชุดข้อมูลหรือธีม) */
  function paperAxis(chart, series, el, o) {
    o = o || {};
    var tk = [], lines = [], tip = document.createElement('div'), ts = chart.timeScale();
    tip.className = 'iv-tip'; tip.hidden = true; el.appendChild(tip);
    chart.applyOptions({ localization: { locale: 'en-US', priceFormatter: function (p) { return tk.some(function (v) { return Math.abs(v - p) <= Math.abs(v) * 1e-6; }) ? short(p) : ''; } } });
    function draw() {
      var d = series.data(), r = ts.getVisibleLogicalRange(), next = o.ticks;
      if (!next) {
        if (r) d = d.slice(Math.max(0, Math.ceil(r.from)), Math.max(1, Math.floor(r.to) + 1));
        if (!d.length) return;
        var lo = Math.min.apply(null, d.map(function (x) { return x.low == null ? x.value : x.low; })), hi = Math.max.apply(null, d.map(function (x) { return x.high == null ? x.value : x.high; }));
        next = ticks(lo, hi).filter(function (v) { return v >= lo && v <= hi; });
      }
      tk = next; lines.forEach(function (l) { series.removePriceLine(l); });
      var c = window.OmeChartTheme.get();
      lines = tk.map(function (v) { return series.createPriceLine({ price: v, color: c.grid, lineWidth: 1, lineStyle: o.ticks ? 2 : 0, axisLabelVisible: true, axisLabelColor: c.surface, axisLabelTextColor: c.textMuted, title: '' }); });
    }
    function show(p) {
      var v = p && p.time && p.point && p.seriesData && p.seriesData.get(series);
      tip.hidden = !v; if (!v) return;
      var t = p.time, d = dateFmt(t.year ? new Date(t.year, t.month - 1, t.day) : new Date(t), { day: 'numeric', month: 'short', year: '2-digit' }), en = getLang() === 'en';
      var f = function (n) { return esc(fmt(n, o.dp)); }, ohlc = v.close != null;
      tip.innerHTML = '<b>' + f(ohlc ? v.close : v.value) + '</b><span>' + esc(d) + '</span>' + (ohlc ? '<span>' + (en ? 'High ' : 'สูง ') + f(v.high) + '</span><span>' + (en ? 'Low ' : 'ต่ำ ') + f(v.low) + '</span><span>' + (en ? 'Open ' : 'เปิด ') + f(v.open) + '</span>' : '');
      tip.style.left = p.point.x > ts.width() / 2 ? '0' : Math.max(0, ts.width() - tip.offsetWidth) + 'px'; // อยู่ฝั่งตรงข้ามนิ้ว ไม่บังจุดที่ชี้
    }
    chart.subscribeCrosshairMove(show); chart.subscribeClick(function (p) { var v = p.time && p.seriesData.get(series); if (v) chart.setCrosshairPosition(v.close == null ? v.value : v.close, p.time, series); show(p); }); // จอสัมผัส: แตะครั้งเดียวก็ได้ค่า
    ts.subscribeVisibleLogicalRangeChange(draw);
    draw(); return draw;
  }

  /* ตาราง .ledger ในกล่อง → ป้ายกำกับแต่ละช่องจากหัวตาราง (จอแคบ theme.css วางเป็นแถวสมุด) · สองช่องแรกไม่ต้องมีป้าย */
  /* ตัวเลขนับขึ้นตอนเปิดหน้า (วันรับเงิน สมุดเทรด) — ไม่เล่นเมื่อเครื่องตั้งลดการเคลื่อนไหว · จบที่ค่าจริงเสมอ */
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function countUp(el, to, format) {
    if (!el || calm() || document.hidden) return;
    var i = 0, id = setInterval(function () { i++; if (i >= 24 || !el.isConnected) { clearInterval(id); el.textContent = format(to); return; } el.textContent = format(to * (1 - Math.pow(1 - i / 24, 3))); }, 25);
    el.textContent = format(0);
  }
  function ledger(box) {
    [].forEach.call(box.querySelectorAll('.table.ledger'), function (tb) {
      var th = [].map.call(tb.querySelectorAll('thead th'), function (e) { return e.textContent; });
      [].forEach.call(tb.querySelectorAll('tbody tr'), function (tr) { [].forEach.call(tr.children, function (td, i) { if (i >= (+tb.dataset.heads || 2) && th[i] && td.colSpan < 2) td.setAttribute('data-l', th[i]); }); });
    });
  }

  window.InvestCore = {
    signal: signal, signalHtml: signalHtml,
    ledger: ledger, calm: calm, countUp: countUp,
    lineChart: lineChart, planChart: planChart, paperChart: paperChart, paperAxis: paperAxis, short: short, paperCandles: paperCandles,
    num: num, fmt: fmt, money: money, pct: pct, esc: esc, ago: ago, newsDate: newsDate, delay: delay, rows: rows,
    lsJson: lsJson, lsSet: lsSet, setNavs: setNavs, getLang: getLang,
    i18n: i18n, onLang: onLang, ui: ui, date: dateFmt, apiDate: apiDate,
    proxied: proxied, netEnabled: netEnabled, fetchText: fetchText, dedupe: dedupe, sequence: sequence, marketLikelyOpen: marketLikelyOpen,
    cell: cell, series: series, loadSeries: loadSeries, quote: quote, fx: fx, thaiGold: thaiGold, fng: fng, news: news, parseNewsRss: parseNewsRss, newsSearchUrl: newsSearchUrl,
    seriesKey: seriesKey, quoteKey: quoteKey,
    live: { cfg: liveCfg, save: liveSave, quote: liveQuote, start: liveStart, stop: liveStop, openSettings: liveOpenSettings },
    aiAvailable: aiAvailable, summarize: summarize, stripLeaked: stripLeaked, aiMessage: aiMessage,
    tabs: tabs, subnav: subnav, navRefresh: function () { if (navBuild) navBuild(); }, rooms: ROOMS, roomLabel: roomLabel, renderChecklist: renderChecklist, cleanupLegacyCache: cleanupLegacyCache
  };

  /* ล้างแคชเก่าตอนโหลด (ครั้งเดียวต่อเครื่อง) */
  cleanupLegacyCache();
})();
