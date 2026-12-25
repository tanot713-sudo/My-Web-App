/* Tanot — แผนที่วงเดินทางของหน้าประเมินราคา (window.EstMap) · SVG จาก thai-provinces.js ไม่โหลดแผนที่ออนไลน์ ไม่ส่งพิกัดออกนอกเครื่อง
   EstMap.mount(el, data, pick) วาดและวาดใหม่เมื่อกล่องเปลี่ยนขนาด · pick = เลขวงที่เลือก, null = ทุกวง
   ตำแหน่ง/ลำดับ/การหลบกันของหมุดคิดใน est-calc.js · จังหวัดเป็นพื้นหลัง ห้ามใช้บอกว่าสถานีอยู่จังหวัดไหน (เส้นขอบเป็นแบบย่อ) */
(function () {
  'use strict';
  var C = window.EstCalc, R = 13, HUES = [1, 2, 3, 7, 8, 6, 5, 4];
  var T = OME_I18N.scope('estmap', {
    th: { map: 'แผนที่ที่ตั้งงานและวงเดินทาง', km: '{v} กม.' },
    en: { map: 'Map of work sites and travel loops', km: '{v} km' }
  });
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(v) { return OME_I18N.number(Math.round(v)); }
  function hue(i) { return '--h:var(--ome-chart-' + HUES[i % HUES.length] + ')'; }
  function ic(n, x, y, s) { return '<use href="icons.svg#i-' + n + '" x="' + (x - s / 2) + '" y="' + (y - s / 2) + '" width="' + s + '" height="' + s + '"/>'; }

  /* เส้นขอบจังหวัดโหลดครั้งแรกที่ใช้ · โหลดไม่ได้ = แผนที่ยังมีหมุดกับเส้นทาง */
  var loading = null;
  function provinces() {
    if (window.THAI_PROVINCES) return Promise.resolve();
    return loading = loading || new Promise(function (ok) {
      var s = document.createElement('script');
      s.src = 'thai-provinces.js'; s.onload = ok; s.onerror = function () { loading = null; ok(); };
      document.head.appendChild(s);
    });
  }

  function draw(el, d, pick) {
    var W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    var loops = d.circuits.map(function (c, i) { return { c: c, i: i, st: C.stops(d, c) }; }).filter(function (l) { return pick == null || l.i === pick; });
    var free = pick == null ? d.places.filter(function (p) { return !p.circuit && p.lat != null && p.lng != null; }) : [];
    var pts = [C.xy(d.hq.lat, d.hq.lng)];
    loops.forEach(function (l) { l.at = pts.length; l.st.forEach(function (s) { pts.push(C.xy(s.lat, s.lng)); }); });
    var f0 = pts.length;
    free.forEach(function (p) { pts.push(C.xy(p.lat, p.lng)); });
    var f = C.fit(pts, W, H, 40), P = C.spread(pts.map(f.at), 2 * R + 3, W, H, R + 6), hq = P[0];

    var taken = P.map(function (p) { return [p[0] - 18, p[1] - 18, p[0] + 18, p[1] + 18]; });
    function put(x, y, w) { // วางป้ายได้ไหม: อยู่ในกรอบและไม่ทับหมุดหรือป้ายก่อนหน้า
      var b = [x - w / 2, y - 14, x + w / 2, y + 5];
      if (b[0] < 6 || b[2] > W - 6 || b[1] < 6 || b[3] > H - 6 || taken.some(function (t) { return b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]; })) return false;
      return taken.push(b);
    }
    var hqW = Math.min(String(d.hq.name).length * 8, 160), hqY = [hq[1] + 33, hq[1] - 22].filter(function (y) { return put(hq[0], y, hqW); })[0];
    var kms = pick == null ? '' : loops.map(function (l) {
      return l.c.legs.map(function (g, n) {
        var a = n ? P[l.at + n - 1] : hq, b = n < l.st.length ? P[l.at + n] : hq, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 + 4;
        return put(x, y, 48) ? '<text class="km" x="' + x + '" y="' + y + '">' + T('km', { v: num(g.km) }) + '</text>' : '';
      }).join('');
    }).join('');
    var land = window.THAI_PROVINCES || [], en = OME_LANG.get() === 'en';
    var names = land.map(function (p) {
      var a = f.at(C.xy(p[4], p[5])), n = p[en ? 1 : 0];
      return put(a[0], a[1], n.length * 8) ? '<text class="pn" x="' + a[0] + '" y="' + a[1] + '">' + esc(n) + '</text>' : '';
    }).join('');

    /* หมุดแตะ/คลิกได้ ส่วนคีย์บอร์ดกับโปรแกรมอ่านจอใช้รายการสถานีข้างแผนที่ (เปิดกล่องเดียวกัน) · วงแตะ 40px อยู่ใต้หมุดทุกตัว จึงไม่บังหมุดข้างๆ */
    var hits = '';
    function pin(p, xy, n) {
      var id = ' data-place="' + d.places.indexOf(p) + '"';
      hits += '<circle class="hit"' + id + ' cx="' + xy[0] + '" cy="' + xy[1] + '" r="20"/>';
      return '<g class="pt"' + id + '><title>' + esc(p.name) + '</title><circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="' + (n ? R : 8) + '"/>' + (n ? '<text x="' + xy[0] + '" y="' + (xy[1] + 4.5) + '">' + n + '</text>' : '') + '</g>';
    }
    var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var lines = '', cars = '', pins = '';
    loops.forEach(function (l) {
      var q = [hq].concat(P.slice(l.at, l.at + l.st.length), [hq]), path = 'M' + q.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), s = Math.min(40, Math.max(10, l.c.km / 6)).toFixed(1);
      lines += '<g class="es-k" style="' + hue(l.i) + '"><path class="rt0" d="' + path + '"/><path class="rt" d="' + path + '"/></g>';
      if (!still) cars += '<g class="es-k car" style="' + hue(l.i) + '"><circle r="11"/>' + ic('car', 0, 0, 15) + '<animateMotion dur="' + s + 's" begin="-' + (l.i % 5) + 's" repeatCount="indefinite" path="' + path + '"/></g>';
      pins += '<g class="es-k" style="' + hue(l.i) + '">' + l.st.map(function (p, n) { return pin(p, P[l.at + n], n + 1); }).join('') + '</g>';
    });
    pins += free.map(function (p, n) { return pin(p, P[f0 + n], 0); }).join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(T('map')) + '" data-i18n-skip><g transform="translate(' + f.x + ' ' + f.y + ') scale(' + f.k + ')">' + land.map(function (p) { return '<path class="pv" d="' + p[6] + '"/>'; }).join('') + '</g>' + names + lines + kms + cars + hits + pins +
      '<g class="hq"><rect x="' + (hq[0] - 15) + '" y="' + (hq[1] - 15) + '" width="30" height="30" rx="9"/>' + ic('building-2', hq[0], hq[1], 18) + (hqY == null ? '' : '<text x="' + hq[0] + '" y="' + hqY + '">' + esc(d.hq.name) + '</text>') + '</g></svg>';
  }

  var ro = new ResizeObserver(function (es) { es.forEach(function (e) { if (e.target.__map) e.target.__map(); }); });
  function mount(el, d, pick) {
    el.__map = function () { draw(el, d, pick); };
    ro.disconnect(); ro.observe(el); // หนึ่งแผนที่ต่อหน้า
    provinces().then(function () { if (el.isConnected) el.__map(); });
  }
  window.EstMap = { mount: mount, hue: hue };
})();
