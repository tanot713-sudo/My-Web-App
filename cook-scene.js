/* ฉากทำอาหารแบบเรียลไทม์: อาหารเป็นชิ้นแยก มีแรง มีความสุกของตัวเอง (หน่วย = หน่วยโลกของภาพเรนเดอร์) */
(function (w) {
  'use strict';
  var SY = Math.sin(Math.PI / 3), CZ = .5, FR = 13.6, T = Math.PI * 2, R = Math.random;
  var cl = function (x, a, b) { return x < a ? a : x > b ? b : x; }, lerp = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { return 1 - Math.pow(1 - t, 3); };
  var IM = {}, NAMES = ['sheet', 'egg', 'pan', 'mortar', 'stove', 'board', 'plate', 'pestle', 'spatula'];
  function load() { return Promise.all(NAMES.map(function (n) { return IM[n] ? 0 : new Promise(function (ok, no) { var i = new Image(); i.onload = function () { IM[n] = i; ok(); }; i.onerror = no; i.src = 'assets/cooking/' + n + '.webp'; }); })); }
  function soft(stops) { var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
  function tongue(a, b, e) { var c = document.createElement('canvas'); c.width = 48; c.height = 128; var x = c.getContext('2d'); [[22, .35], [15, .55], [8, .8]].forEach(function (q) { var g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, e); g.addColorStop(.12, a); g.addColorStop(.45, b); g.addColorStop(1, e); x.globalAlpha = q[1]; x.fillStyle = g; x.beginPath(); x.moveTo(24, 0); x.bezierCurveTo(24 + q[0] * .5, 50, 24 + q[0], 80, 24 + q[0] * .7, 112); x.quadraticCurveTo(24, 134, 24 - q[0] * .7, 112); x.bezierCurveTo(24 - q[0], 80, 24 - q[0] * .5, 50, 24, 0); x.fill(); }); return c; }
  var P = {}; function pre() { if (P.sh) return;
    P.sh = soft([[0, 'rgba(12,4,0,.62)'], [.55, 'rgba(12,4,0,.3)'], [1, 'rgba(12,4,0,0)']]); P.st = soft([[0, 'rgba(255,248,238,.17)'], [.5, 'rgba(255,246,235,.07)'], [1, 'rgba(255,246,235,0)']]); P.sm = soft([[0, 'rgba(70,62,62,.26)'], [.5, 'rgba(70,62,62,.1)'], [1, 'rgba(60,54,58,0)']]);
    P.gl = soft([[0, 'rgba(255,190,110,.5)'], [1, 'rgba(255,140,60,0)']]);
    P.bu = soft([[0, 'rgba(255,226,150,.10)'], [.6, 'rgba(255,214,120,.16)'], [.86, 'rgba(255,236,180,.42)'], [1, 'rgba(255,220,140,0)']]); var bx = P.bu.getContext('2d'); bx.fillStyle = 'rgba(255,255,255,.9)'; bx.beginPath(); bx.ellipse(23, 20, 6, 4, -.6, 0, T); bx.fill();
    P.fb = tongue('rgba(150,205,255,.9)', 'rgba(60,120,255,.75)', 'rgba(40,60,230,0)'); P.fo = tongue('rgba(190,215,255,.85)', 'rgba(255,160,50,.85)', 'rgba(255,90,10,0)'); P.sp = soft([[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,245,210,.8)'], [1, 'rgba(255,220,140,0)']]); }
  /* แถวใน sheet ของแต่ละชนิด: [ดิบ, สุก, ไหม้] */
  var ROW = { pork: [0, 1, 3], garlic: [4, 5, 6], chili: [7, 7, 8], leaf: [9, 10, 11], whole: [12, 12, 12] };

  function Scene(cv) {
    var c = cv.getContext('2d'), S = 60, W, H, cx, cy, dpr = 1, me = this, bgc = null, bgk = '';
    me.F = []; me.heat = 0; me.fl = 0; me.vessel = 'mortar'; me.bg = 'board'; me.oil = 0; me.sauce = 0; me.over = 0; me.eggC = -1; me.egg = { x: 0, y: 0, vx: 0, vy: 0, t: 0 }; me.pourK = -1; me.tool = null; me.t = 0; me.slide = 0; me.zoom = 1; me.zt = 1; me.flash = 0; me.dirty = 0;
    var fx = [], bub = [], st = [], rip = [];
    me.size = function () { dpr = Math.min(2, w.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; cx = W * (me.shot && me.cx || .5); cy = H * (me.shot ? me.cy || .5 : H > W ? .445 : .43); var need = Math.max(W, 2 * Math.max(cy, H - cy)) / FR; S = me.shot ? W / me.shot : need; bgk = ''; };
    function X(x) { return cx + x * S; } function Y(y, z) { return cy - (y * SY + (z || 0) * CZ) * S; }
    me.at = function (px, py) { var b = cv.getBoundingClientRect(); return [(px - b.left - cx) / S, -(py - b.top - cy) / S / SY]; };
    me.put = function (o) { o.vx = o.vx || 0; o.vy = o.vy || 0; o.vz = o.vz || 0; o.z = o.z || 0; o.c = o.c || 0; o.l = o.l == null ? R() : o.l; o.g = 0; o.v = o.v == null ? R() * 8 | 0 : o.v; o.k = .75 + R() * .5; me.F.push(o); return o; };
    me.drop = function (type, n, s, rad, h, gap, extra) { for (var i = 0; i < n; i++) { var a = i * 2.39996, q = Math.sqrt((i + .5) / n) * rad; me.put(Object.assign({ t: type, x: Math.cos(a) * q + (R() - .5) * .1, y: Math.sin(a) * q + (R() - .5) * .1, z: h + R() * h * .5, s: s * (.8 + R() * .45), wait: i * gap }, extra || {})); } };

    me.push = function (x, y, dx, dy, dt) { // ตะหลิวดันอาหาร
      var sp = Math.hypot(dx, dy) / Math.max(dt, .008); me.stir = .3; me.dirty += Math.hypot(dx, dy);
      if (me.eggC >= 0) { var e = me.egg; if (Math.hypot(e.x - x, e.y - y) < 1.6) { e.vx += dx * 3; e.vy += dy * 3; } return; }
      me.F.forEach(function (f) { var ax = f.x - x, ay = f.y - y, d = Math.hypot(ax, ay); if (d > .85 || f.z > 1) return; var k = 1 - d / .85, n = 1 / (d + .1);
        f.vx += (dx / dt * .55 + ax * n * sp * .3) * k; f.vy += (dy / dt * .55 + ay * n * sp * .3) * k; if (sp > 4 && f.z < .1 && R() < .35) f.vz += Math.min(3.4, sp * .22) * R(); if (R() < .3) f.l = R(); f.bind = 0; });
    };
    me.hit = function (x, y) { // สากกระแทก
      me.tool = { k: 'pestle', x: x, y: y, h: 1, hit: 1 }; me.kick = 1; var nw = [];
      me.F = me.F.filter(function (f) { var d = Math.hypot(f.x - x, f.y - y); if (d > 1.25) return true; var a = R() * T, k = (1.4 - d); f.vx += Math.cos(a) * 2.6 * k; f.vy += Math.sin(a) * 2.6 * k; f.vz += 1.2 + R() * 1.6;
        if (f.t === 'whole') { f.hp = (f.hp || 2) - 1; if (f.hp <= 0) { nw.push([f, f.v < 4 ? 'garlic' : 'chili', f.v < 4 ? 7 : 4]); return false; } } else f.s = Math.max(.16, f.s * .94); return true; });
      nw.forEach(function (q) { for (var i = 0; i < q[2]; i++) me.put({ t: q[1], x: q[0].x + (R() - .5) * .4, y: q[0].y + (R() - .5) * .4, vz: 1 + R() * 2, vx: (R() - .5) * 4, vy: (R() - .5) * 4, s: q[1] === 'garlic' ? .44 + R() * .2 : .6 + R() * .15 }); });
      for (var i = 0; i < 6; i++) fx.push({ x: x, y: y, z: .2, vx: (R() - .5) * 5, vy: (R() - .5) * 5, vz: 2 + R() * 2, t: 0, d: .4, s: .07, im: 'sp' });
    };
    me.spark = function (n) { for (var i = 0; i < n; i++) { var a = R() * T, q = 1 + R() * 2; fx.push({ x: Math.cos(a) * q, y: Math.sin(a) * q, z: .3, vx: Math.cos(a) * .7, vy: Math.sin(a) * .7, vz: 1.5 + R() * 2, t: -R() * .3, d: .9 + R() * .5, s: .1 + R() * .12, im: 'sp', g: .5 }); } me.flash = 1; };

    me.step = function (dt) {
      me.t += dt; me.stir = Math.max(0, (me.stir || 0) - dt); me.fl += (me.heat - me.fl) * Math.min(1, dt * 5); me.zoom += (me.zt - me.zoom) * Math.min(1, dt * 4); me.flash = Math.max(0, me.flash - dt * 1.1); me.kick = Math.max(0, (me.kick || 0) - dt * 7);
      if (me.tool && me.tool.k === 'pestle') me.tool.h = Math.min(1, me.tool.h + dt * 5), me.tool.hit = Math.max(0, me.tool.hit - dt * 8);
      var F = me.F, n = F.length, mort = me.vessel === 'mortar', Rm = mort ? 1.25 : 2.22, i, j, f;
      for (i = 0; i < n; i++) { f = F[i]; if (f.wait > 0) { f.wait -= dt; continue; }
        var r = Math.hypot(f.x, f.y) + 1e-4; f.vz -= 12 * dt; f.z += f.vz * dt;
        if (f.z <= 0) { if (f.vz < -2.5 && !f.landed) { f.landed = 1; if (me.fl > .3) for (j = 0; j < 2; j++) bubble(f.x + (R() - .5) * .3, f.y + (R() - .5) * .3, .16); } f.z = 0; f.vz = f.vz < -1.6 ? -f.vz * .22 : 0; }
        var fr = f.z > .02 ? .6 : 7; f.vx -= f.vx * Math.min(1, fr * dt); f.vy -= f.vy * Math.min(1, fr * dt);
        if (mort) { f.vx -= f.x * 7 * dt; f.vy -= f.y * 7 * dt; }
        if (r > Rm * .72) { var p = (r - Rm * .72) * (mort ? 22 : 9); f.vx -= f.x / r * p * dt; f.vy -= f.y / r * p * dt; }
        if (f.bind) { var bd = f.bind * 3; if (r > 1.0) { f.vx -= f.x * bd * dt; f.vy -= f.y * bd * dt; } }
        if (me.fl > .8 && f.z === 0) { f.vx += (R() - .5) * me.fl * .55; f.vy += (R() - .5) * me.fl * .55; } // เต้นเบาๆ ตามแรงเดือด
        var v = Math.hypot(f.vx, f.vy); if (v > 7) { f.vx *= 7 / v; f.vy *= 7 / v; }
        f.x += f.vx * dt; f.y += f.vy * dt; r = Math.hypot(f.x, f.y); if (r > Rm) { f.x *= Rm / r; f.y *= Rm / r; }
        for (j = i + 1; j < n; j++) { var g = F[j]; if (g.t === 'leaf' !== (f.t === 'leaf')) continue; var dx = f.x - g.x, dy = f.y - g.y, m = f.t === 'leaf' ? .42 : (f.s + g.s) * (f.bind ? .13 : .215), d2 = dx * dx + dy * dy; if (d2 < m * m && d2 > 1e-6) { var d = Math.sqrt(d2), q = (m - d) / d * .16; f.x += dx * q; f.y += dy * q; g.x -= dx * q; g.y -= dy * q; } }
        var zt = mort ? f.l * .5 * (1 - r / 1.6) : f.t === 'leaf' ? .5 * (1 - r * r / 5.4) + .1 + f.l * .12 : (f.bind ? 1.15 : .52) * f.l * (1 - r * r / (f.bind ? 2.6 : 5.6)); if (!f.bind && !mort && n < 90) zt *= .15; f.h = lerp(f.h || 0, Math.max(0, zt), Math.min(1, dt * 5));
      }
      if (me.eggC >= 0) { var e = me.egg; e.t += dt; e.vx -= e.x * 9 * dt; e.vy -= e.y * 9 * dt; e.vx *= 1 - 2.4 * dt; e.vy *= 1 - 2.4 * dt; e.x = cl(e.x + e.vx * dt, -.7, .7); e.y = cl(e.y + e.vy * dt, -.7, .7); }
      // ฟอง ไอน้ำ
      if (me.fl > .25 && !mort) { var rate = me.fl * (me.eggC >= 0 ? 50 : 20) * dt; while (rate > R()) { rate--; if (me.eggC >= 0) { var a = R() * T, q2 = 1.42 + .12 * Math.sin(3 * a + 1) + .25 + R() * .16; bubble(me.egg.x + Math.cos(a) * q2, me.egg.y + Math.sin(a) * q2, .03 + R() * .07); } else if (n) { f = F[R() * n | 0]; if (!(f.wait > 0)) bubble(f.x + (R() - .5) * .5, f.y + (R() - .5) * .5, .025 + R() * .05); } } }
      if ((me.fl > .5 || me.steam) && !mort && st.length < 22 && R() < dt * 7) st.push({ x: (R() - .5) * 2.6, y: (R() - .5) * 2, t: 0, d: 2.2 + R() * 1.4, s: .7 + R() * .8, p: R() * T, k: me.burn > .4 && R() < me.burn });
      [bub, st, fx, rip].forEach(function (A) { for (var i = A.length; i--;) { A[i].t += dt; if (A[i].t > A[i].d) A.splice(i, 1); } });
      fx.forEach(function (o) { if (o.t < 0) return; o.vz -= (o.g || 9) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.z < 0) { o.z = 0; o.vz = 0; } });
      if (me.pourK >= 0) { var px = .25 * Math.sin(me.t * 2.4), py = .2 * Math.cos(me.t * 1.7); if (me.pourK === 2) for (i = 0; i < 5; i++) fx.push({ x: px + .9 + (R() - .5) * .2, y: py + 2.6, z: 1.8, vx: -1.3 + (R() - .5) * .9, vy: -4 + (R() - .5), vz: .2, t: 0, d: .66, s: .05 + R() * .04, im: 'sp', g: 8 }); else if (R() < dt * 14) rip.push({ x: px, y: py, t: 0, d: .6 });
        F.forEach(function (f) { var d = Math.hypot(f.x - px, f.y - py); f.g = cl(f.g + dt * (d < .9 ? .9 : .22), 0, me.sauce); }); } else F.forEach(function (f) { f.g += (me.sauce - f.g) * dt * (me.stir ? 2.4 : .5); });
    };
    function bubble(x, y, s) { if (bub.length < 90) bub.push({ x: x, y: y, s: s, t: 0, d: .25 + R() * .45 }); }

    function spr(f, row, al) { if (al <= .01) return; var s = f.s * 1.2 * S, z = f.z + (f.h || 0); c.globalAlpha = al; c.drawImage(IM.sheet, f.v * 128, row * 128, 128, 128, X(f.x) - s / 2, Y(f.y, z) - s / 2, s, s); }
    me.draw = function () {
      var G = c, i, o; G.setTransform(dpr, 0, 0, dpr, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over';
      var b = FR * S, z = me.zoom; if (bgk !== me.bg) { bgk = me.bg; bgc = document.createElement('canvas'); bgc.width = W * dpr; bgc.height = H * dpr; var q = bgc.getContext('2d'); q.scale(dpr, dpr); q.imageSmoothingQuality = 'high'; q.drawImage(IM[me.bg], cx - b / 2, cy - b / 2, b, b); var v = q.createRadialGradient(cx, cy, S * 2.4, cx, cy, Math.max(W, H) * .72); v.addColorStop(0, 'rgba(20,6,0,0)'); v.addColorStop(1, 'rgba(20,6,0,.62)'); q.fillStyle = v; q.fillRect(0, 0, W, H); }
      if (z !== 1) { G.translate(cx, cy); G.scale(z, z); G.translate(-cx, -cy); } G.drawImage(bgc, 0, 0, W, H);
      G.save(); G.translate(me.slide * W * 1.15, 0); var k = me.kick || 0; if (k) G.translate(0, k * 3);
      // เปลวแก๊ส
      if (me.fl > .04 && me.vessel === 'pan') { G.globalCompositeOperation = 'lighter'; G.globalAlpha = Math.min(.8, me.fl * .26); var gs = 9 * S; G.drawImage(me.fl > 2.2 ? P.gl : P.gl, cx - gs / 2, cy - gs * .43, gs, gs * .86); var N = 46, hot = cl(me.fl - 2, 0, 1);
        for (i = 0; i < N; i++) { var a = i / N * T, n1 = Math.sin(me.t * 11 + i * 5.1) * .5 + Math.sin(me.t * 19 + i * 2.3) * .5, L = (.4 + me.fl * .2) * (1 + n1 * .3 + .16 * Math.sin(i * 7.7)) * S, fw = .62 * S, ax = X(Math.cos(a) * 2.5), ay = Y(Math.sin(a) * 2.5, -.12); G.save(); G.translate(ax, ay); G.rotate(Math.atan2(Math.cos(a), Math.sin(a) * SY + .25) + n1 * .09); G.globalAlpha = Math.min(1, me.fl) * (.8 - hot * .5); G.drawImage(P.fb, -fw / 2, -L, fw, L * 1.1); if (hot) { G.globalAlpha = hot * .62; G.drawImage(P.fo, -fw * .55, -L * 1.12, fw * 1.1, L * 1.22); } G.restore(); }
        G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; }
      var pl = me.vessel === 'plate'; G.globalAlpha = .75; var ss = (pl ? 7.6 : 7) * S; G.drawImage(P.sh, cx - ss * .48, cy - ss * .36, ss, ss * .86); G.globalAlpha = 1;
      if (pl) { var pw = 6.4 * S * .92, ph = 5.7 * S * .92; G.drawImage(IM.plate, cx - pw / 2, cy - ph / 2, pw, ph); if (me.eggC >= 0) eggDraw(-.74, .78, .92, .92); }
      else G.drawImage(IM[me.vessel], cx - b / 2, cy - b / 2, b, b);
      if (me.oil > .01) { G.globalAlpha = me.oil; var or = 2.18 * S, g = G.createRadialGradient(cx - or * .3, cy - or * .35, or * .1, cx, cy, or); g.addColorStop(0, 'rgba(255,214,110,.5)'); g.addColorStop(.75, 'rgba(205,130,30,.36)'); g.addColorStop(.96, 'rgba(255,205,110,.4)'); g.addColorStop(1, 'rgba(255,200,100,0)'); G.fillStyle = g; G.beginPath(); G.ellipse(cx, cy, or, or * SY, 0, 0, T); G.fill(); G.globalCompositeOperation = 'lighter'; for (i = 0; i < 9; i++) { var aa = i * 1.9 + Math.sin(me.t * .5 + i) * .5, qq = (.5 + (i % 4) * .4); G.globalAlpha = me.oil * (.1 + .08 * Math.sin(me.t * 2.2 + i * 2)); var lw = (.5 + (i % 3) * .3) * S; G.drawImage(P.sp, X(Math.cos(aa) * qq) - lw, Y(Math.sin(aa) * qq) - lw * .22, lw * 2, lw * .44); } G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; }
      rip.forEach(function (o) { var u = o.t / o.d; G.globalAlpha = (1 - u) * .5; G.strokeStyle = '#e8a552'; G.lineWidth = 1.6; G.beginPath(); G.ellipse(X(o.x), Y(o.y, .3), u * .9 * S, u * .9 * SY * S, 0, 0, T); G.stroke(); });
      if (me.eggC >= 0 && !pl) { var e = me.egg, u = ease(cl(e.t / .5, 0, 1)), wb = 1 + Math.sin(me.t * 9) * .006 * me.fl; G.globalAlpha = .7; var es = 4 * S * u; G.drawImage(P.sh, X(e.x) - es * .47, Y(e.y) - es * .38, es, es * .86); eggDraw(e.x, e.y, 1.72 * u * wb, 1.72 * u / wb); }
      if (!pl) {
        if (me.paste) for (i = 0; i < 150; i++) { var pa = i * 2.39996, pq = Math.sqrt((i + .5) / 150) * 1.15, pz = (.42 + (i * 37 % 11) * .02) * S, pr = i % 5 < 3 ? 4 : i % 5 === 3 ? 1 : 0; G.globalAlpha = me.paste * (.9 - pq * .15); G.drawImage(IM.sheet, (i * 5 % 8) * 128, pr * 128, 128, 128, X(Math.cos(pa) * pq) - pz / 2, Y(Math.sin(pa) * pq, .3 * (1.2 - pq)) - pz / 2, pz, pz * .8); if (i % 3 === 0) { pz *= .8; G.drawImage(IM.sheet, (i % 8) * 128, 7 * 128, 128, 128, X(Math.cos(pa) * pq) - pz / 2, Y(Math.sin(pa) * pq, .3) - pz / 2, pz, pz); } }
        var A = me.F.filter(function (f) { return !(f.wait > 0); }).sort(function (p, q) { return (q.y - q.h * .55 - (q.t === 'leaf' ? 9 : 0)) - (p.y - p.h * .55 - (p.t === 'leaf' ? 9 : 0)); });
        A.forEach(function (f) { var s = f.s * 1.5 * S; G.globalAlpha = f.t === 'leaf' ? .42 : .55 / (1 + f.z * 2); G.drawImage(P.sh, X(f.x) - s * .44, Y(f.y, f.h) - s * .3, s, s * .8);
          var w = ROW[f.t], k = cl(f.c, 0, 2), al = f.z > 1.4 ? cl((4.4 - f.z) / 1.6, 0, 1) : 1; if (k <= 1) { spr(f, w[0], al); if (w[1] !== w[0]) spr(f, w[1], al * k); } else { spr(f, w[1], al); spr(f, w[2], al * (k - 1)); } if (f.t === 'pork' && f.g > .02) { spr(f, 2, Math.min(1, f.g) * al * (k > 1 ? 2 - k : 1)); if (me.over) spr(f, 3, me.over * .75); } });
      }
      G.globalAlpha = 1; bub.forEach(function (o) { var u = o.t / o.d, s = o.s * S * (1 + u * .8); G.globalAlpha = u < .85 ? .9 : (1 - u) * 6; G.drawImage(P.bu, X(o.x) - s, Y(o.y, .06) - s, s * 2, s * 2); });
      if (me.pourK >= 0 && me.pourK < 2) { var px = X(.25 * Math.sin(me.t * 2.4)), py = Y(.2 * Math.cos(me.t * 1.7), .3), tx = px + S * 1.1, ty = py - S * 5; var lg = G.createLinearGradient(tx, ty, px, py); lg.addColorStop(0, me.pourK ? 'rgba(40,14,4,0)' : 'rgba(214,120,30,0)'); lg.addColorStop(.35, me.pourK ? '#2b0f05' : '#d2741e'); lg.addColorStop(1, me.pourK ? '#4a1c0a' : '#f2a648'); G.globalAlpha = .95; G.strokeStyle = lg; G.lineCap = 'round'; G.lineWidth = S * .13; G.beginPath(); G.moveTo(tx, ty); G.quadraticCurveTo(px + S * .12, py - S * 3, px, py); G.stroke(); G.strokeStyle = 'rgba(255,240,210,.65)'; G.lineWidth = S * .03; G.beginPath(); G.moveTo(tx - 2, ty + S); G.quadraticCurveTo(px + S * .09, py - S * 3, px - S * .02, py - S * .1); G.stroke(); }
      if (me.tool) { var q3 = me.tool, im = IM[q3.k], sc = S / 110, up = q3.k === 'pestle' ? (.25 + .9 * ease(q3.h) * (1 - q3.hit)) : .18, an = q3.k === 'pestle' ? [99, 397] : [220, 378]; G.globalAlpha = .4; var ts = 1.7 * S; G.drawImage(P.sh, X(q3.x) - ts * .5, Y(q3.y) - ts * .36, ts, ts * .8); G.globalAlpha = 1; G.save(); G.translate(X(q3.x), Y(q3.y, up)); G.rotate(q3.r || 0); var big = q3.k === 'pestle' ? 1.25 : 1.15; G.scale(sc * big, sc * big); G.drawImage(im, -an[0], -an[1]); G.restore(); }
      fx.forEach(function (o) { if (o.t < 0) return; var u = o.t / o.d, s = o.s * S; G.globalAlpha = 1 - u * u; G.globalCompositeOperation = 'lighter'; G.drawImage(P[o.im], X(o.x) - s, Y(o.y, o.z) - s, s * 2, s * 2); }); G.globalCompositeOperation = 'source-over';
      st.forEach(function (o) { var u = o.t / o.d, s = o.s * S * (1 + u * 2.4); G.globalAlpha = Math.sin(u * Math.PI) * (o.k ? .7 : .8); G.drawImage(o.k ? P.sm : P.st, X(o.x + Math.sin(o.p + u * 4) * .4 * u) - s, Y(o.y, .3 + u * 6.5) - s, s * 2, s * 2.3); });
      G.restore(); G.setTransform(dpr, 0, 0, dpr, 0, 0); G.globalAlpha = 1;
      if (me.flash > 0) { G.globalCompositeOperation = 'lighter'; G.globalAlpha = me.flash * .55; var fs = Math.max(W, H) * 1.3; G.drawImage(P.gl, cx - fs / 2, cy - fs / 2, fs, fs); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; }
    };
    function eggDraw(x, y, sx, sy) { var k = cl(me.eggC, 0, 2.999), a = k | 0, u = k - a, W1 = 2.5 * S * sx, H1 = 2.5 * S * sy; [[a, 1], [a + 1, u]].forEach(function (q) { if (q[1] < .01 || q[0] > 3) return; c.globalAlpha = q[1]; c.drawImage(IM.egg, q[0] * 575, 0, 575, 575, X(x) - W1 / 2, Y(y, .05) - H1 / 2, W1, H1); }); c.globalAlpha = 1; }
    pre(); me.size();
  }
  w.CkScene = { load: load, make: function (cv) { return new Scene(cv); } };
})(window);
