/* craft-load.js — จอโหลดของโปรแกรมเต็ม (หน้าแม่แบบ craft-app.js): ไอคอนของแอปขยับตามจำนวนที่ดาวน์โหลดจริง
   ใส่เป็นตัวแรกใน <body> (ไม่ defer) + <link rel="expect" href="#craPage" blocking="render"> ใน <head> (= <main id="craPage"> ถัดจากสคริปต์) ให้มีไอคอนตั้งแต่เฟรมแรก เบราว์เซอร์จึงเลื่อนไอคอนจากหน้าเลือกแอปมาต่อกันได้ (View Transitions)
     <script src="craft-load.js" data-icon="plano" data-name="Plano"></script>
   อ่านสถานะจาก window.__craftApp กับแถบ #craLoadMeter/#craLoadVal ของ craft-app.js อย่างเดียว ไม่สั่งโหลดเอง (craft-continue.js สั่ง)
   ภาพขยับ = ชิ้นส่วนเดิมในไฟล์ docs/app-icons/<icon>.svg เรียงตามลำดับ <path> ในไฟล์ — ไม่มีรูปวาดซ้ำในไฟล์นี้ */
(function () {
  'use strict';
  var me = document.currentScript, icon = me.dataset.icon, NS = 'http://www.w3.org/2000/svg';
  var SRC = 'docs/app-icons/' + icon + '.svg';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var I = window.OME_I18N, layer = null, fill, val, art = null, app = null, raf = 0, shown = 0, full = false;
  I.add('craftload', { th: { back: 'เลือกแอป', opening: 'กำลังเปิด' }, en: { back: 'Apps', opening: 'Opening' } });

  var css = document.createElement('style');
  css.textContent =
    '.crl{position:fixed;inset:0;z-index:1200;display:grid;place-content:center;justify-items:center;gap:var(--ome-sp-4);background:var(--ome-bg);transition:opacity .2s}' +
    '.crl.out{opacity:0;pointer-events:none}' +
    '.crl-back{position:absolute;top:max(var(--ome-sp-2),env(safe-area-inset-top));left:var(--ome-sp-2);display:flex;align-items:center;gap:var(--ome-sp-1);min-height:44px;padding:0 var(--ome-sp-2);color:var(--ome-text-1);text-decoration:none}' +
    '.crl-art{width:112px;height:112px;view-transition-name:app-icon}.crl-art>*{width:100%;height:100%;display:block}' +
    '.crl-name{font-size:var(--ome-fs-lg);font-weight:600}.crl .meter{width:176px}.crl .meter i{transition:none}' +
    '.crl-val{min-height:1.5em;color:var(--ome-text-2);font-size:var(--ome-fs-sm);font-variant-numeric:tabular-nums}' +
    '.crl .g{opacity:.22}.crl .dr{stroke-dasharray:1 1;stroke-dashoffset:1}' +
    '.crl .pop{transform-box:fill-box;transform-origin:center;transform:scale(.4);opacity:0;transition:transform .28s cubic-bezier(.2,1.3,.4,1),opacity .15s}.crl .pop.on{transform:none;opacity:1}' +
    '.crl .arc{stroke-dasharray:1 1;stroke-dashoffset:1;transition:stroke-dashoffset .45s ease-out}.crl .full .arc{stroke-dashoffset:0}' +
    '.crl .full .hot{animation:crl-p 1s .5s ease-in-out infinite alternate}@keyframes crl-p{to{opacity:.45}}' +
    '::view-transition-group(app-icon){animation-duration:.35s;animation-timing-function:cubic-bezier(.2,.8,.2,1)}';
  document.head.appendChild(css);

  function show() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'crl';
    // แถบจริงที่โปรแกรมอ่านหน้าจอใช้คือ #craLoadMeter ใต้ชั้นนี้
    layer.innerHTML = '<a class="crl-back" href="apps.html"><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-chevron-left"/></svg><span></span></a>' +
      '<div class="crl-art" aria-hidden="true"><img alt=""></div><div class="crl-name" aria-hidden="true"></div>' +
      '<div class="meter" aria-hidden="true"><i style="width:0"></i></div><div class="crl-val" aria-hidden="true"></div>';
    layer.querySelector('img').src = SRC;
    layer.querySelector('.crl-name').textContent = me.dataset.name;
    I.live(layer.querySelector('.crl-back span'), function () { return I.t('craftload.back'); });
    fill = layer.querySelector('.meter i'); val = layer.querySelector('.crl-val');
    shown = 0; full = false; art = null;
    document.body.appendChild(layer);
    if (!still) build(layer.querySelector('.crl-art'));
  }
  function hide(fade) {
    var l = layer;
    cancelAnimationFrame(raf); raf = 0; layer = null; art = null;
    if (!l) return;
    if (!fade) { l.remove(); return; }
    l.classList.add('out');
    setTimeout(function () { l.remove(); }, 220);
  }

  /* ── ภาพขยับ: [พื้น, ชิ้นส่วน…] ของแต่ละไอคอน → ฟังก์ชันวาดตามสัดส่วน 0–1 ── */
  function el(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }
  function g(cls, kids) { return el('g', { 'class': cls }, kids); }
  function copy(n) { return n.cloneNode(true); }
  function part(p, a, b) { return Math.max(0, Math.min(1, (p - a) / (b - a))); }
  function stroke(n, cls) { n.setAttribute('class', cls); n.setAttribute('pathLength', '1'); return n; }
  var ART = {
    // เส้นข้อความยาวขึ้นทีละบรรทัด เคอร์เซอร์เหลืองตามท้ายเส้น
    verbo: function (svg, p) {
      var W = [600, 600, 308], rects = [], cur = g('hot', [p[4]]);
      svg.append(g('g', p.slice(1, 4).map(copy)));
      [282, 476, 670].forEach(function (y, i) {
        var r = el('rect', { x: 212, y: y, width: 0, height: 72 });
        rects.push(r);
        svg.append(el('clipPath', { id: 'crl' + i }, [r]), el('g', { 'clip-path': 'url(#crl' + i + ')' }, [p[i + 1]]));
      });
      svg.append(cur);
      return function (q) {
        var d = q * 1508, t = 0, row = 0, x = 0;
        rects.forEach(function (r, i) {
          var w = Math.max(0, Math.min(W[i], d - t));
          r.setAttribute('width', w);
          if (!i || d > t) { row = i; x = w; }
          t += W[i];
        });
        cur.setAttribute('transform', 'translate(' + (x - 308) + ' ' + [-401, -207, 0][row] + ')');
      };
    },
    // ขอบกระดาษวาดรอบแผ่น ครบแล้วมุมเหลืองพับลง
    pagino: function (svg, p) {
      var line = stroke(el('path', { d: 'M548 214H280V810H744V400', fill: 'none', stroke: '#fff', 'stroke-width': 76 }), 'dr');
      var r = el('rect', { x: 410, y: 600, width: 0, height: 80 }), fold = g('hot', [p[3]]);
      fold.style.opacity = 0;
      svg.append(g('g', [p[1], p[2], p[4]].map(copy)), el('mask', { id: 'crlm', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1024, height: 1024 }, [line]),
        el('clipPath', { id: 'crlc' }, [r]), el('g', { mask: 'url(#crlm)' }, [p[1], p[2]]), el('g', { 'clip-path': 'url(#crlc)' }, [p[4]]), fold);
      return function (q, done) {
        line.style.strokeDashoffset = 1 - part(q, 0, 0.86);
        r.setAttribute('width', 204 * part(q, 0.86, 1));
        if (!done) return;
        fold.style.opacity = '';
        var t0 = performance.now();
        (function f(t) {
          var k = Math.max(0, Math.min(1, (t - t0) / 420));
          fold.setAttribute('transform', 'translate(664 294) rotate(45) scale(1 ' + (1 - 2 * Math.pow(1 - k, 3)) + ') rotate(-45) translate(-664 -294)');
          if (k < 1) requestAnimationFrame(f);
        })(t0);
      };
    },
    // เส้นผนังวาดทีละด้าน ครบแล้ววงประตูเหลืองกวาดเปิด
    plano: function (svg, p) {
      var wall = p[2], ghost = g('g', [copy(wall)]);
      stroke(wall, 'dr').setAttribute('stroke-linecap', 'square');
      svg.append(ghost, g('hot', [stroke(p[1], 'arc')]), wall);
      return function (q) { wall.style.strokeDashoffset = 1 - q; };
    },
    // ช่องขึ้นทีละช่อง ช่องสุดท้ายสีเหลือง
    excel: function (svg, p) {
      svg.append(g('g', [copy(p[1])]));
      var cells = p[1].getAttribute('d').match(/M[^Z]*Z/g).map(function (d) { return el('path', { d: d, fill: p[1].getAttribute('fill'), 'class': 'pop' }); });
      cells.forEach(function (c) { svg.append(c); });
      p[2].setAttribute('class', 'pop');
      svg.append(g('hot', [p[2]]));
      return function (q, done) {
        cells.forEach(function (c, i) { c.classList.toggle('on', q >= (i + 0.6) / cells.length); });
        if (done) p[2].classList.add('on');
      };
    }
  };
  function build(box) {
    fetch(SRC).then(function (r) { if (!r.ok) throw new Error('icon'); return r.text(); }).then(function (t) {
      var svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true);
      var p = [].slice.call(svg.querySelectorAll(':scope > path'));
      p.slice(1).forEach(function (n) { n.remove(); });
      var draw = ART[icon](svg, p);
      draw(0);
      // รอให้ไอคอนเลื่อนมาถึงกลางจอก่อน แล้วจึงเริ่มขยับ
      setTimeout(function () {
        if (!box.isConnected || !layer) return;
        box.replaceChildren(svg);
        art = { svg: svg, draw: draw };
      }, 350);
    }).catch(function () {}); // ไม่ได้ไฟล์ไอคอน = เหลือชื่อกับแถบความคืบหน้า
  }

  function tick() {
    raf = 0;
    var s = app.state();
    if (s === 'loading' || s === 'starting') {
      show();
      var to = s === 'starting' ? 1 : (+document.getElementById('craLoadMeter').getAttribute('aria-valuenow') || 0) / 100;
      shown = Math.abs(to - shown) < 0.004 ? to : shown + (to - shown) * 0.14;
      fill.style.width = shown * 100 + '%';
      val.textContent = s === 'starting' ? I.t('craftload.opening') : document.getElementById('craLoadVal').textContent;
      if (art) {
        var done = s === 'starting' && shown === 1 && !full;
        if (!full) art.draw(shown, done);
        if (done) { full = true; art.svg.classList.add('full'); }
      }
      raf = requestAnimationFrame(tick);
    } else hide(s === 'ready'); // ผิดพลาด/รอกดเปิด = การ์ดเดิมของหน้าอยู่ข้างใต้
  }
  function wake() { if (!raf) tick(); }

  if (/^#(open$|file=)/.test(location.hash)) show(); // มาจากหน้าเลือกแอป
  document.addEventListener('DOMContentLoaded', function () {
    app = window.__craftApp;
    if (!app) { hide(); return; }
    new MutationObserver(wake).observe(document.getElementById('craOver'), { attributes: true, subtree: true, attributeFilter: ['hidden'] });
    // craft-continue.js อ่านไฟล์ล่าสุดก่อนสั่งโหลด — คงจอนี้ไว้จนสถานะเปลี่ยน (observer ปลุก)
    if (app.state() === 'loading' || app.state() === 'starting') wake();
  });
})();
