/* Tanot — แผนที่วงเดินทางของหน้าประเมินราคา (window.EstMap) · SVG จาก thai-provinces.js ไม่โหลดแผนที่ออนไลน์ ไม่ส่งพิกัดออกนอกเครื่อง
   EstMap.mount(el, data, pick, at, o) วาดและวาดใหม่เมื่อกล่องเปลี่ยนขนาด · pick = เลขวงที่เลือก, null = จุดอย่างเดียวไม่มีเส้น · at = สถานที่ที่เลือก (เลขใน places)
   จุดใหญ่ตามชั่วโมงงาน PM · เลือกวงแล้ว = เส้นทางกับเลขลำดับของวงนั้น จุดอื่นจาง ตำแหน่งไม่ขยับ
   o.car = จุดที่รถอยู่ (0 = สำนักงาน, n = จุดที่ n, ตัวสุดท้าย = กลับถึง) · o.zoom = ขยายตัวอักษรกับหมุดตามขนาดจอนำเสนอ · EstMap.drive(el, k) = รถวิ่งไปจุด k · load()+draw() = วาดครั้งเดียว ไม่เฝ้าขนาด (est-out.js)
   ตำแหน่ง/ลำดับ/การหลบกันของหมุดคิดใน est-calc.js · จังหวัดเป็นพื้นหลัง ห้ามใช้บอกว่าสถานีอยู่จังหวัดไหน (เส้นขอบเป็นแบบย่อ) */
(function () {
  'use strict';
  var C = window.EstCalc, R = 13, HUES = [1, 2, 3, 7, 8, 6, 5, 4];
  var T = OME_I18N.scope('estmap', {
    th: { map: 'แผนที่ที่ตั้งงานและวงเดินทาง', tip: '{n} {h} ชม./ปี' },
    en: { map: 'Map of work sites and travel loops', tip: '{n}, {h} h/year' }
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

  function draw(el, d, pick, at, o) {
    var z = o.zoom ? o.zoom(el) : 1, W = el.clientWidth / z, H = el.clientHeight / z, car = '';
    if (!W || !H) return;
    var loops = d.circuits.map(function (c, i) { return { i: i, st: C.stops(d, c) }; });
    var free = d.places.filter(function (p) { return !p.circuit && p.lat != null && p.lng != null; });
    var pts = [C.xy(d.hq.lat, d.hq.lng)];
    loops.forEach(function (l) { l.at = pts.length; l.st.forEach(function (s) { pts.push(C.xy(s.lat, s.lng)); }); });
    var f0 = pts.length;
    free.forEach(function (p) { pts.push(C.xy(p.lat, p.lng)); });
    var f = C.fit(pts, W, H, 40), P = C.spread(pts.map(f.at), 2 * R + 3, W, H, R + 6), hq = P[0];

    var taken = P.map(function (p) { return [p[0] - 15, p[1] - 15, p[0] + 15, p[1] + 15]; });
    function wide(s) { return String(s).replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length * 7.5; } // สระบน/ล่างกับวรรณยุกต์ไม่กินที่
    function put(x, y, w) { // วางป้ายได้ไหม: อยู่ในกรอบและไม่ทับหมุดหรือป้ายก่อนหน้า
      var b = [x - w / 2, y - 14, x + w / 2, y + 5];
      if (b[0] < 6 || b[2] > W - 6 || b[1] < 6 || b[3] > H - 6 || taken.some(function (t) { return b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]; })) return false;
      return taken.push(b);
    }
    var hqY = pick == null ? [hq[1] + 33, hq[1] - 22].filter(function (y) { return put(hq[0], y, wide(d.hq.name)); })[0] : null; // เลือกวงแล้ว ชื่ออยู่บนเส้นเวลา
    var land = window.THAI_PROVINCES || [], en = OME_LANG.get() === 'en';
    var names = land.map(function (p) {
      var a = f.at(C.xy(p[4], p[5])), n = p[en ? 1 : 0];
      return put(a[0], a[1], wide(n)) ? '<text class="pn" x="' + a[0] + '" y="' + a[1] + '">' + esc(n) + '</text>' : '';
    }).join('');

    /* หมุดแตะ/คลิกได้ ส่วนคีย์บอร์ดกับโปรแกรมอ่านจอใช้ปุ่มวงกับเส้นเวลาใต้แผนที่ (ผลเดียวกัน) · วงแตะ 40px อยู่ใต้หมุดทุกตัว จึงไม่บังหมุดข้างๆ */
    var hits = '', mx = Math.max.apply(null, [].concat.apply(free, loops.map(function (l) { return l.st; })).map(function (p) { return p.day + p.night; }));
    function pin(p, xy, n, dim) {
      var x = d.places.indexOf(p), id = ' data-place="' + x + '"', h = p.day + p.night, r = n ? R : dim ? 6 : C.dot(h, mx);
      hits += '<circle class="hit"' + id + ' cx="' + xy[0] + '" cy="' + xy[1] + '" r="20"/>';
      return '<g class="pt' + (dim ? ' dim' : '') + (x === at ? ' on' : '') + '"' + id + '><title>' + esc(T('tip', { n: p.name, h: num(h) })) + '</title><circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="' + r.toFixed(1) + '"/>' + (n ? '<text x="' + xy[0] + '" y="' + (xy[1] + 4.5) + '">' + n + '</text>' : '') + '</g>';
    }
    var line = '', pins = free.map(function (p, n) { return pin(p, P[f0 + n], 0, pick != null); }).join('');
    loops.sort(function (a, b) { return (a.i === pick) - (b.i === pick); }).forEach(function (l) { // วงที่เลือกอยู่บนสุด
      var on = l.i === pick, q = [hq].concat(P.slice(l.at, l.at + l.st.length), [hq]), path = 'M' + q.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
      if (on) line = '<g class="es-k" style="' + hue(l.i) + '"><path class="rt0" d="' + path + '"/><path class="rt' + (o.car == null ? '' : ' ahead') + '" d="' + path + '"/>' + (o.car == null ? '' : '<path class="rt gone"/>') + '</g>';
      if (on && o.car != null) { el.__q = q; car = '<g class="car es-k" style="' + hue(l.i) + '"><g transform="translate(0 -27)"><circle r="13"/>' + ic('car', 0, 0, 17) + '</g></g>'; }
      pins += '<g class="es-k" style="' + hue(l.i) + '">' + l.st.map(function (p, n) { return pin(p, P[l.at + n], on ? n + 1 : 0, pick != null && !on); }).join('') + '</g>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(T('map')) + '" data-i18n-skip><g transform="translate(' + f.x + ' ' + f.y + ') scale(' + f.k + ')">' + land.map(function (p) { return '<path class="pv" d="' + p[6] + '"/>'; }).join('') + '</g>' + names + line + hits + pins +
      '<g class="hq"><rect x="' + (hq[0] - 15) + '" y="' + (hq[1] - 15) + '" width="30" height="30" rx="9"/>' + ic('building-2', hq[0], hq[1], 18) + (hqY == null ? '' : '<text x="' + hq[0] + '" y="' + hqY + '">' + esc(d.hq.name) + '</text>') + '</g>' + car + '</svg>';
    if (car) place(el, o.car);
  }
  function place(el, k) {
    var q = el.__q, c = el.querySelector('.car');
    c.style.transform = 'translate(' + q[k][0].toFixed(1) + 'px,' + q[k][1].toFixed(1) + 'px)';
    el.querySelector('.gone').setAttribute('d', 'M' + q.slice(0, k + 1).map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'));
  }

  var ro = new ResizeObserver(function (es) { es.forEach(function (e) { if (e.target.isConnected) e.target.__map(); else ro.unobserve(e.target); }); });
  function mount(el, d, pick, at, o) {
    el.__o = o = o || {};
    el.__map = function () { draw(el, d, pick, at, o); };
    ro.observe(el);
    provinces().then(function () { if (el.isConnected) el.__map(); });
  }
  function drive(el, k) { el.__o.car = k; if (el.querySelector('.car')) place(el, k); }
  window.EstMap = { mount: mount, hue: hue, drive: drive, load: provinces, draw: draw };
})();
