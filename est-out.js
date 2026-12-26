/* Tanot — ส่งออกงานนำเสนอประเมินราคา (window.EstOut) · EstOut.pdf(job, ชิ้นส่วน) / pptx(job, ชิ้นส่วน)
   สไลด์มาจาก EstShow.sheets ชุดเดียวกับโหมดนำเสนอ วาดนอกจอที่ 1280×720 ธีมสว่างเสมอ
   PDF = พิมพ์กระดาษ 16:9 · PowerPoint = อ่านตำแหน่ง/สีจากสไลด์ที่วาดแล้ว: ข้อความและแท่งแก้ได้ แผนที่กับแถบไล่สีเป็นภาพ (PptxGenJS โหลดตอนกด) */
(function () {
  'use strict';
  var W = 1280, H = 720, IN = 13.333 / W, PT = 0.75, FONT = 'Tahoma', LIB = 'vendor/pptxgenjs/pptxgen.bundle.js'; // Tahoma: เครื่องคนรับมีภาษาไทยแน่ (แบบเดียวกับ slides)
  var root = document.documentElement, busy = false;

  function build(job, U) {
    var el = document.createElement('div');
    el.className = 'es-show es-paper'; el.setAttribute('aria-hidden', 'true'); el.inert = true;
    var list = window.EstShow.sheets(job, U);
    el.innerHTML = list.map(function (s) { return '<section class="sheet">' + s.html + '</section>'; }).join('');
    document.body.appendChild(el);
    [].forEach.call(el.children, function (s, i) {
      var m = s.querySelector('.es-map'), r = s.querySelector('.es-ride');
      if (m) window.EstMap.draw(m, job.data, list[i].loop, null, { zoom: function () { return W / 1100; } });
      if (!r) return;
      [].forEach.call(r.children, function (li) { li.className = 'gone'; });
      if (r.clientHeight < r.scrollHeight * 0.7) { r.classList.add('two'); r.style.setProperty('--n', Math.ceil(r.children.length / 2)); r.children[Math.ceil(r.children.length / 2) - 1].classList.add('end'); }
      for (var z = 1; z > 0.3 && r.scrollHeight > r.clientHeight + 1; z -= 0.03) r.style.zoom = z; // วงยาว: สองคอลัมน์แล้วย่อให้ครบทุกสถานี กระดาษเลื่อนไม่ได้
    });
    return el;
  }
  function light() { // กระดาษเป็นธีมสว่างเสมอ · คืนค่าเดิมด้วยฟังก์ชันที่ได้กลับไป
    var was = root.getAttribute('data-theme'); root.setAttribute('data-theme', 'light');
    return function () { root.setAttribute('data-theme', was); };
  }
  function name(job) { return String(job.data.job.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 80) || 'estimate'; }
  function once(run) {
    if (busy) return Promise.resolve();
    busy = true;
    return Promise.all([window.EstMap.load(), document.fonts.ready]).then(run).finally(function () { busy = false; });
  }

  /* ── PDF ── */
  var undo = null;
  function clean() { if (undo) { undo(); undo = null; } }
  window.addEventListener('afterprint', clean);
  function pdf(job, U) {
    return once(function () {
      clean();
      var back = light(), title = document.title, el = build(job, U), page = document.createElement('style');
      page.textContent = '@page{size:13.333in 7.5in;margin:0}'; el.appendChild(page);
      document.title = name(job); // ชื่อไฟล์ที่เบราว์เซอร์เสนอ
      undo = function () { el.remove(); document.title = title; back(); };
      window.print();
    });
  }

  /* ── PowerPoint ── */
  var dot = null;
  function rgba(c) { // สีทุกรูปแบบของเบราว์เซอร์ (color-mix, color(srgb …)) → [r,g,b,a]
    dot = dot || Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    dot.clearRect(0, 0, 1, 1); dot.fillStyle = '#000'; dot.fillStyle = c; dot.fillRect(0, 0, 1, 1);
    return dot.getImageData(0, 0, 1, 1).data;
  }
  function hex(p) { return [p[0], p[1], p[2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); }
  function fill(p) { return { color: hex(p), transparency: Math.round((1 - p[3] / 255) * 100) }; }
  function canvas(w, h, z) { var c = document.createElement('canvas'); c.width = Math.round(w * z); c.height = Math.round(h * z); var x = c.getContext('2d'); x.scale(z, z); return x; }

  function band(el, w, h) { // แถบสีแบบเดียวกับ --deco + linear-gradient ใน est-show.css
    var x = canvas(w, h, 1.5), p = document.createElement('i'), u = W / 100, q = (w + h) / 4, g = x.createLinearGradient(w / 2 - q, h / 2 - q, w / 2 + q, h / 2 + q);
    p.style.color = 'var(--hd)'; el.appendChild(p); var c = rgba(getComputedStyle(p).color); p.remove();
    g.addColorStop(0, 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(c[i] * 0.58); }) + ')'); g.addColorStop(1, 'rgb(' + [c[0], c[1], c[2]] + ')');
    x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 1;
    for (var r = u * 3.45; r < (w + h) * 1.2; r += u * 3.6) { x.beginPath(); x.arc(w * 1.04, h * 1.12, r, 0, 7); x.stroke(); }
    return x.canvas.toDataURL('image/png');
  }
  var KEEP = ['fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'opacity', 'paint-order', 'vector-effect', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'color'];
  function freeze(svg, w, h) { // SVG ที่อยู่ได้ลำพัง: สีจาก CSS ฝังในตัว · ไอคอนจาก icons.svg ใส่ทีหลัง (paint)
    var c = svg.cloneNode(true), a = svg.querySelectorAll('*'), b = c.querySelectorAll('*');
    [].forEach.call(b, function (n, i) { var s = getComputedStyle(a[i]); n.setAttribute('style', KEEP.map(function (k) { return k + ':' + s.getPropertyValue(k); }).join(';')); });
    [].forEach.call(c.querySelectorAll('.hit,title'), function (n) { n.remove(); });
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', w * 2); c.setAttribute('height', h * 2);
    if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', '0 0 24 24');
    c.style.color = getComputedStyle(svg).color;
    return c;
  }
  function paint(c, w, h, bg, r, icons) {
    [].forEach.call(c.querySelectorAll('use'), function (n) {
      var y = icons.getElementById(n.getAttribute('href').split('#')[1]), g = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ['x', 'y', 'width', 'height'].forEach(function (k) { if (n.hasAttribute(k)) g.setAttribute(k, n.getAttribute(k)); });
      ['viewBox', 'stroke-linecap', 'stroke-linejoin'].forEach(function (k) { g.setAttribute(k, y.getAttribute(k)); });
      g.setAttribute('style', 'fill:none;stroke:currentColor;stroke-width:2;color:' + n.style.color);
      [].forEach.call(y.childNodes, function (k) { g.appendChild(document.importNode(k, true)); });
      n.replaceWith(g);
    });
    var img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
    return img.decode().then(function () {
      var x = canvas(w, h, 2);
      if (bg) { x.beginPath(); if (r && x.roundRect) { x.roundRect(0, 0, w, h, r); x.clip(); } x.fillStyle = bg; x.fillRect(0, 0, w, h); }
      x.drawImage(img, 0, 0, w, h);
      return x.canvas.toDataURL('image/png');
    });
  }

  /* อ่านสไลด์ที่วาดแล้วเป็นรายการชิ้น [{t:'rect'|'text'|'img', x, y, w, h (px), …}] ตามลำดับซ้อน */
  function read(sheet) {
    var o = sheet.getBoundingClientRect(), out = [];
    function box(e) { var r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
    function text(e, s, z) {
      var runs = [], low = 0, g = document.createRange();
      (function go(n) {
        [].forEach.call(n.childNodes, function (k) {
          if (k.nodeType === 3) {
            var t = k.nodeValue.replace(/\s+/g, ' '), c = getComputedStyle(n); if (!t.trim() && !runs.length) return;
            g.selectNodeContents(k); var q = g.getClientRects(), br = low && q.length && q[0].top > low - 2; if (q.length) low = q[q.length - 1].bottom; // ขึ้นบรรทัดใหม่ตามที่เห็นบนสไลด์
            if (br) runs[runs.length - 1].text = runs[runs.length - 1].text.trimEnd();
            runs.push({ text: t, br: !!br, size: parseFloat(c.fontSize) * z * PT, bold: +c.fontWeight >= 600, color: hex(rgba(c.color)) });
          } else if (k.nodeType === 1) go(k);
        });
      })(e);
      var b = box(e), wrap = e.tagName === 'H2' || (!runs.some(function (r) { return r.br; }) && b.h > parseFloat(s.fontSize) * z * 2.3);
      var al = e.matches('.es-cols small,.es-ride i') ? 'center' : /end|right/.test(s.textAlign) || e.matches('.es-ride small,.es-wf em') ? 'right' : 'left', more = wrap ? 0 : b.w * 0.4 + 8; // ฟอนต์ปลายทางกว้างไม่เท่ากัน: เผื่อที่ด้านที่ว่าง
      out.push(Object.assign(b, { t: 'text', runs: runs, align: al, top: e.tagName === 'H2', x: b.x - (al === 'right' ? more : al === 'center' ? more / 2 : 0), w: b.w + more }));
    }
    (function walk(e, z) {
      var s = getComputedStyle(e), b = box(e); if (s.display === 'none' || !b.w || !b.h) return;
      z *= +e.style.zoom || 1;
      if (e.tagName === 'svg') { out.push(Object.assign(b, { t: 'img', svg: freeze(e, b.w, b.h) })); return; }
      if (e.classList.contains('es-map')) { out.push(Object.assign(b, { t: 'img', svg: freeze(e.querySelector('svg'), b.w, b.h), bg: s.backgroundColor, r: parseFloat(s.borderRadius) || 0, alt: e.querySelector('svg').getAttribute('aria-label') })); return; }
      if (/gradient/.test(s.backgroundImage)) out.push(Object.assign({}, b, { t: 'img', data: band(e, b.w, b.h) }));
      else {
        var c = rgba(s.backgroundColor), line = parseFloat(s.borderTopWidth) && rgba(s.borderTopColor);
        if (c[3] || (line && line[3])) out.push(Object.assign({}, b, { t: 'rect', c: c, line: line && line[3] ? line : null, r: Math.min(parseFloat(s.borderTopLeftRadius) * (/%/.test(s.borderTopLeftRadius) ? b.w / 100 : z) || 0, b.w / 2, b.h / 2), lift: e.classList.contains('pane') }));
      }
      if (e.matches('.es-ride li:not(:last-child)') && getComputedStyle(e, '::before').display !== 'none') { // เส้นต่อสถานี (::before)
        var i = box(e.querySelector('i')), j = box(e.nextElementSibling.querySelector('i'));
        out.push({ t: 'rect', x: i.x + i.w / 2 - 2 * z, y: i.y + i.h / 2, w: 4 * z, h: Math.max(1, j.y - i.y), c: rgba(getComputedStyle(e, '::before').backgroundColor), r: 0 });
      }
      if ([].some.call(e.childNodes, function (k) { return k.nodeType === 3 && k.nodeValue.trim(); })) text(e, s, z);
      else [].forEach.call(e.children, function (k) { walk(k, z); });
    })(sheet.firstElementChild, 1);
    return out;
  }
  function lib() {
    if (window.PptxGenJS) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = LIB; s.onload = ok;
      s.onerror = function () { s.remove(); no(new Error('offline')); };
      document.head.appendChild(s);
    });
  }
  function icons() { return fetch('icons.svg').then(function (r) { if (!r.ok) throw new Error('offline'); return r.text(); }).then(function (t) { return new DOMParser().parseFromString(t, 'image/svg+xml'); }); }

  function pptx(job, U) {
    return once(function () {
      return Promise.all([icons(), lib()]).then(function (got) {
        var back = light(), el = null, slides;
        try { el = build(job, U); slides = [].map.call(el.children, read); } finally { if (el) el.remove(); back(); } // วาด อ่าน เก็บ ในจังหวะเดียว จอไม่กะพริบ
        return Promise.all([].concat.apply([], slides).filter(function (s) { return s.svg; }).map(function (s) {
          return paint(s.svg, s.w, s.h, s.bg, s.r, got[0]).then(function (d) { s.data = d; });
        })).then(function () { return write(job, slides); });
      });
    });
  }
  function write(job, slides) {
    var p = new window.PptxGenJS(); p.layout = 'LAYOUT_WIDE'; p.title = job.data.job.name; p.theme = { headFontFace: FONT, bodyFontFace: FONT };
    slides.forEach(function (list) {
      var s = p.addSlide();
      list.forEach(function (q) {
        var at = { x: q.x * IN, y: q.y * IN, w: q.w * IN, h: q.h * IN };
        if (q.t === 'img') s.addImage(Object.assign(at, { data: q.data, altText: q.alt || '' }));
        else if (q.t === 'rect') s.addShape(q.r ? p.ShapeType.roundRect : p.ShapeType.rect, Object.assign(at, { fill: q.c[3] ? fill(q.c) : { type: 'none' }, line: q.line ? { color: hex(q.line), width: 0.75 } : { type: 'none' } }, q.r ? { rectRadius: q.r * IN } : {}, q.lift ? { shadow: { type: 'outer', color: '000000', opacity: 0.12, blur: 8, offset: 2, angle: 90 } } : {}));
        else s.addText(q.runs.map(function (r, i) {
          return { text: r.text, options: { fontSize: Math.round(r.size * 10) / 10, bold: r.bold, color: r.color, breakLine: !!(q.runs[i + 1] && q.runs[i + 1].br), lang: 'th-TH' } };
        }), Object.assign(at, { fontFace: FONT, margin: 0, align: q.align, valign: q.top ? 'top' : 'middle', fit: 'none' }));
      });
    });
    return p.write({ outputType: 'blob', compression: true }).then(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name(job) + '.pptx';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    });
  }
  window.EstOut = { pdf: pdf, pptx: pptx };
})();
