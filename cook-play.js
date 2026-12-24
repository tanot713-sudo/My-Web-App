/* โหมดเล่น: 6 ขั้นต่อเนื่องในฉากเดียว ตัดสินจากความสุกจริงของชิ้นอาหาร */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, ic = function (n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }, cl = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var G = null, sc = null, raf = 0, last = 0, au = null, mute = false, D = $('play'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function avg(t, fn) { var n = 0, s = 0; sc.F.forEach(function (f) { if (f.t === t) { n++; s += fn(f); } }); return n ? s / n : 0; }
  function cook(t, rate, dt) { sc.F.forEach(function (f) { if (f.t !== t || f.wait > 0) return; f.c = cl(f.c + rate * dt * f.k * (f.l < .45 ? 1.2 : .72), 0, 2); }); }
  var STEPS = [
    { cue: 'แตะในครกให้พอแหลก', stop: 'พอแล้ว', zone: [50, 72], init: function () { sc.vessel = 'mortar'; sc.bg = 'board'; for (var i = 0; i < 5; i++) sc.put({ t: 'whole', v: i % 4, x: Math.cos(i * 1.26) * .75, y: Math.sin(i * 1.26) * .7, z: 2 + i * .4, s: .95 }); for (i = 0; i < 9; i++) sc.put({ t: 'whole', v: 4 + i % 4, x: Math.cos(i * 2.4) * .85, y: Math.sin(i * 2.4) * .8, z: 3 + i * .3, s: 1.2 }); sc.tool = { k: 'pestle', x: .5, y: .1, h: 1, hit: 0 }; },
      tick: function (dt) { sc.paste = cl((G.v - 72) / 20, 0, 1); }, tap: function (x, y) { var r = Math.hypot(x, y); if (r > 1.1) { x *= 1.1 / r; y *= 1.1 / r; } sc.hit(x, y); G.v = cl(G.v + 5.2, 0, 100); thud(); } },
    { cue: 'คุมไฟ แล้วตักตอนขอบเหลืองทอง', stop: 'ตักขึ้น', zone: [58, 76], heat: 2, init: function () { sc.F = []; sc.paste = 0; sc.vessel = 'pan'; sc.bg = 'stove'; sc.oil = 1; sc.eggC = 0; sc.egg = { x: 0, y: 0, vx: 0, vy: 0, t: -.5 }; sc.tool = null; },
      tick: function (dt) { G.v = cl(G.v + [0, 4, 9, 19][sc.heat] * dt, 0, 100); sc.eggC = G.v / 100 * 3; sc.burn = cl((G.v - 78) / 20, 0, 1); } },
    { cue: 'ลากตะหลิวคนให้ทั่ว', stop: 'หอมแล้ว', zone: [46, 66], heat: 2, init: function () { sc.eggC = -1; sc.oil = 1; sc.burn = 0; sc.drop('garlic', 60, .42, 1.5, 2.6, .012); sc.drop('chili', 26, .6, 1.6, 3, .02); },
      tick: function (dt) { var s = sc.stir > 0; cook('garlic', s ? .085 : .15, dt); cook('chili', s ? .06 : .1, dt); G.v = avg('garlic', function (f) { return f.c; }) * 50; sc.burn = cl((G.v - 66) / 25, 0, 1); }, zoneOf: 1 },
    { cue: 'ลากให้ทั่ว อย่าหยุดมือ', stop: 'สุกแล้ว', zone: [84, 100], heat: 3, init: function () { sc.drop('pork', 190, .54, 1.05, 2.4, .004, { bind: 1 }); sc.oil = .5; },
      tick: function (dt) { var n = 0, ok = 0, br = 0; sc.F.forEach(function (f) { if (f.t !== 'pork' || f.wait > 0) return; f.c = cl(f.c + dt * f.k * (f.bind ? .03 : f.l < .45 ? .22 : .07) * (sc.stir ? (f.c > .85 ? .22 : 1.25) : 1), 0, 2); n++; if (f.c > .72) ok++; if (f.c > 1.55) br++; if (sc.stir && f.bind) f.bind = Math.max(0, f.bind - dt * .12); }); G.v = n ? ok / n * 100 : 0; G.br = n ? br / n : 0; sc.burn = G.br * 2; if (n > 150 && G.br > .4) finish(); } },
    { cue: 'กดค้างเพื่อเท แล้วคลุกให้เข้ากัน', stop: 'ชิมแล้ว', heat: 2, pour: [['น้ำปลา', 62], ['ซีอิ๊วดำ', 40], ['น้ำตาล', 40]], init: function () { G.pour = [0, 0, 0]; sc.oil = .3; sc.burn = 0; },
      tick: function (dt) { var a = 0, o = 0; if (G.hold >= 0) G.pour[G.hold] = Math.min(100, G.pour[G.hold] + 28 * dt); sc.pourK = G.hold; STEPS[4].pour.forEach(function (p, k) { a += Math.min(1, G.pour[k] / p[1]) / 3; o = Math.max(o, (G.pour[k] - p[1] - 10) / 40); var e = $('pr' + k); if (e) e.style.setProperty('--p', G.pour[k] + '%'); }); sc.sauce = a; sc.over = cl(o, 0, 1); } },
    { cue: 'ปิดไฟก่อน แล้วค่อยใส่ใบ', stop: 'ตักเสิร์ฟ', heat: 3, zone: [30, 58], init: function () { G.leaf = G.hot = false; },
      tick: function (dt) { if (!G.leaf) return; sc.F.forEach(function (f) { if (f.t === 'leaf' && !(f.wait > 0)) f.c = cl(f.c + dt * f.k * (sc.heat ? .75 : .15), 0, 2); }); G.v = avg('leaf', function (f) { return f.c; }) * 50; sc.burn = G.hot ? .6 : 0; } }];

  function audio() { if (au) { au.c.resume(); return; } try { var c = new (window.AudioContext || window.webkitAudioContext)(), n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .012 ? 1 : .3); var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; f.type = 'highpass'; f.frequency.value = 2600; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); au = { c: c, g: g }; } catch (e) {} }
  function sizzle(x) { if (au) au.g.gain.setTargetAtTime(mute ? 0 : x, au.c.currentTime, .15); }
  function tone(fr, t, d, type, v) { if (!au || mute) return; var o = au.c.createOscillator(), g = au.c.createGain(), n = au.c.currentTime + (t || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(fr, n); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v || .14, n + .015); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(au.c.destination); o.start(n); o.stop(n + d); }
  function thud() { tone(95 + Math.random() * 25, 0, .13, 'sine', .4); tone(420, 0, .04, 'triangle', .07); }

  function start(guide) {
    G = { guide: guide, i: -1, res: [], v: 0, hold: -1 }; audio();
    D.innerHTML = '<canvas id="cv" aria-label="' + CkT('scene') + '"></canvas><header><button class="gb" type="button" data-end aria-label="' + CkT('quitGame') + '">' + ic('x') + '</button><div class="prog" id="pg"></div><button class="gb" type="button" data-mute aria-pressed="' + mute + '" aria-label="' + CkT('mute') + '">' + ic('volume-2') + '</button></header><div class="ph" id="ph" data-i18n-skip></div><div class="talk" id="talk" data-i18n-skip role="status"></div><div class="ctl" id="ctl"></div>';
    D.showModal(); $('ph').innerHTML = '<p>' + CkT('loading') + '</p>';
    var my = G; CkScene.load().then(function () { if (G !== my) return; sc = CkScene.make($('cv')); last = performance.now(); raf = requestAnimationFrame(loop); go(0); }, function () { $('ph').innerHTML = '<p>' + CkT('loadFail') + '</p>'; });
  }
  function stop() { cancelAnimationFrame(raf); sizzle(0); G = null; sc = null; D.close(); D.innerHTML = ''; }
  function go(i) {
    G.i = i; G.v = 0; G.hold = -1; G.busy = false; G.br = 0; var S = STEPS[i]; sc.heat = S.heat || 0; sc.zt = 1; sc.pourK = -1; S.init();
    $('pg').innerHTML = STEPS.map(function (_, k) { return '<i class="' + (k <= i ? 'on' : '') + '"></i>'; }).join('');
    $('ph').innerHTML = '<h2>' + G.guide[i].title + '</h2><p id="cue">' + S.cue + '</p>'; $('ph').classList.remove('in'); void $('ph').offsetWidth; $('ph').classList.add('in');
    $('ctl').innerHTML = (S.zone ? '<div class="line"><i class="z" style="left:' + S.zone[0] + '%;width:' + (S.zone[1] - S.zone[0]) + '%"></i><i class="p" id="pin"></i></div>' : '') +
      '<div class="row2">' + (S.heat && i === 1 ? '<div class="hs" role="group" aria-label="' + CkT('heatLv') + '">' + CkT('hs').map(function (t, k) { return '<button type="button" data-heat="' + (k + 1) + '" aria-pressed="' + (k === 1) + '">' + ic('flame') + t + '</button>'; }).join('') + '</div>' : '') +
      (S.pour ? S.pour.map(function (p, k) { return '<button class="pr" id="pr' + k + '" type="button" data-pour="' + k + '" style="--a:' + (p[1] - 10) + '%;--b:' + (p[1] + 10) + '%"><span data-i18n-skip>' + p[0] + '</span></button>'; }).join('') : '') +
      (i === 5 ? '<button class="gbtn" type="button" data-off>' + ic('flame') + CkT('off') + '</button><button class="gbtn" type="button" data-leaf>' + CkT('leaf') + '</button>' : '') + '<button class="gbtn main" type="button" data-stop data-i18n-skip>' + S.stop + '</button></div>';
  }
  function loop(now) {
    if (!G) return; var dt = Math.min(.034, (now - last) / 1000), S = STEPS[G.i]; last = now;
    if (S && !G.busy) { S.tick(dt); if ($('pin')) $('pin').style.left = G.v + '%'; if (G.v >= 99.9 && G.i !== 3) finish(); }
    if (sc.anim) sc.anim(dt); sc.step(dt); sc.draw(); sizzle(G.over ? 0 : sc.vessel === 'pan' ? sc.fl * .035 + (sc.stir ? .035 : 0) : 0); raf = requestAnimationFrame(loop);
  }
  function score() {
    var S = STEPS[G.i], z = S.zone, off;
    if (S.pour) { off = 0; S.pour.forEach(function (p, k) { off = Math.max(off, Math.abs(G.pour[k] - p[1]) - 10); }); return off <= 0 ? 3 : off < 14 ? 2 : 1; }
    if (G.i === 5 && (!G.leaf || G.hot)) return 1; if (G.i === 3 && G.br > .12) return G.br > .28 ? 1 : 2;
    off = G.v < z[0] ? z[0] - G.v : G.v > z[1] ? G.v - z[1] : 0; return off <= 0 ? 3 : off < 13 ? 2 : 1;
  }
  function slide(mid, done) { var t = 0, sw = false; if (calm) { mid(); done(); return; } sc.anim = function (dt) { t += dt / .42; if (t < 1) sc.slide = -t * t; else { if (!sw) { sw = true; mid(); } sc.slide = Math.pow(1 - Math.min(1, t - 1), 3); } if (t >= 2) { sc.anim = null; sc.slide = 0; done && done(); } }; }
  function finish() {
    if (G.busy) return; G.busy = true; G.hold = -1; sc.pourK = -1; var s = score(), my = G, i = G.i; G.res.push(s); if (i === 1) G.egg = sc.eggC;
    if (s === 3) { [523, 659, 784, 1047].forEach(function (f, k) { tone(f, k * .07, .5, 'sine', .1); }); sc.spark(34); sc.zt = calm ? 1 : 1.07; } else if (s === 2) { tone(523, 0, .3); tone(587, .1, .4); } else { tone(247, 0, .3); tone(208, .14, .5); }
    var side = s === 3 ? G.guide[i].ok : i === 5 && G.hot ? G.guide[5].bad : G.guide[i].ok;
    $('talk').innerHTML = '<span class="av">' + CkArt.chef(s === 3 ? 'joy' : s === 2 ? 'smile' : 'shock') + '</span><div><b>' + ['', 'พลาดไปนิด', 'เกือบแล้ว', 'พอดี!'][s] + '</b><p>' + side + '</p></div>'; $('talk').className = 'talk in';
    $('ctl').innerHTML = ''; if (i !== 3) sc.heat = Math.min(sc.heat, 1);
    setTimeout(function () { if (G !== my) return; $('talk').className = 'talk'; if (i === 5) return end(); if (i <= 1) slide(function () { if (G === my) go(i + 1); }); else go(i + 1); }, 2100);
  }
  function end() {
    G.over = true; var my = G, sum = G.res.reduce(function (a, b) { return a + b; }, 0), st = sum >= 17 ? 3 : sum >= 13 ? 2 : 1; $('ph').innerHTML = ''; $('pg').innerHTML = '';
    slide(function () { sc.F = []; sc.vessel = 'plate'; sc.bg = 'board'; sc.oil = 0; sc.heat = sc.fl = 0; sc.burn = 0; sc.steam = true; sc.eggC = Math.max(.9, G.egg || 2); sc.zt = 1.06; }, function () { if (G !== my) return; sc.spark(40);
      $('ctl').innerHTML = '<div class="card2"><div class="stars" role="img" aria-label="' + CkT('stars', { n: st }) + '">' + [1, 2, 3].map(function (k) { return '<i class="' + (k <= st ? 'on' : '') + '">' + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.900 5.900 6.500.950-4.700 4.600 1.100 6.450L12 17.450 6.200 20.500l1.100-6.450-4.700-4.600 6.500-.950Z" fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/></svg>' + '</i>'; }).join('') + '</div><h2 data-i18n-skip>' + ['', 'ลองใหม่อีกที', 'เกือบเป๊ะแล้ว', 'กะเพราจานนี้สุดยอด'][st] + '</h2><ul data-i18n-skip>' + G.res.map(function (s, k) { return s < 3 ? '<li><b>' + G.guide[k].title + '</b> ' + G.guide[k].ok + '</li>' : ''; }).join('') + '</ul><div class="row2"><button class="gbtn" type="button" data-again>' + CkT('again') + '</button><button class="gbtn main" type="button" data-cook="seed-kaprao">' + CkT('realCook') + '</button></div></div>'; });
  }
  D.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !G) return; var d = b.dataset;
    if ('end' in d) stop(); else if ('mute' in d) { mute = !mute; b.setAttribute('aria-pressed', mute); }
    else if ('again' in d) { var g = G.guide; stop(); start(g); }
    else if (d.heat) { sc.heat = +d.heat; D.querySelectorAll('[data-heat]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }
    else if ('off' in d) { sc.heat = 0; b.disabled = true; tone(300, 0, .12); }
    else if ('leaf' in d) { G.leaf = true; G.hot = sc.heat > 0; b.disabled = true; sc.drop('leaf', 24, 1.02, 1.75, 3.2, .035); $('cue').textContent = G.hot ? 'ไฟยังแรง ใบจะดำ' : 'คลุกแล้วรีบตัก'; }
    else if ('stop' in d) finish();
  });
  var pt = null;
  function tool(p, r) { if (sc.vessel === 'pan') sc.tool = { k: 'spatula', x: p[0], y: p[1], r: r || 0 }; }
  D.addEventListener('pointerdown', function (e) { if (!G || !sc) return; var b = e.target.closest('[data-pour]'); if (b) { if (!G.busy) G.hold = +b.dataset.pour; e.preventDefault(); return; } if (e.target.id !== 'cv' || G.over) return; var p = sc.at(e.clientX, e.clientY); if (STEPS[G.i] && STEPS[G.i].tap) { if (!G.busy) STEPS[G.i].tap(p[0], p[1]); return; } pt = [p, performance.now()]; tool(p); });
  D.addEventListener('pointermove', function (e) { if (!G || !sc || !pt) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? [e] : [e]).forEach(function (q) { var p = sc.at(q.clientX, q.clientY), n = performance.now(), r = Math.hypot(p[0], p[1]); if (r > 2.3) { p[0] *= 2.3 / r; p[1] *= 2.3 / r; } sc.push(p[0], p[1], cl(p[0] - pt[0][0], -.6, .6), cl(p[1] - pt[0][1], -.6, .6), cl((n - pt[1]) / 1000, .008, .05)); tool(p, cl((p[0] - pt[0][0]) * .5, -.25, .25)); pt = [p, n]; }); });
  ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function () { if (!G) return; G.hold = -1; pt = null; if (sc && sc.tool && sc.tool.k === 'spatula') sc.tool = null; }); });
  D.addEventListener('keydown', function (e) { if (!G || !sc) return; var p = e.target.dataset && e.target.dataset.pour; if (p && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!G.busy) G.hold = +p; } else if (/^Arrow/.test(e.key) && !G.busy && !G.over) { e.preventDefault(); if (STEPS[G.i].tap) { if (!e.repeat) STEPS[G.i].tap(Math.random() - .5, Math.random() - .5); } else { var a = performance.now() / 160; sc.push(Math.cos(a) * 1.1, Math.sin(a) * 1.1, -Math.sin(a) * .35, Math.cos(a) * .35, .03); } } });
  D.addEventListener('keyup', function () { if (G) G.hold = -1; });
  D.addEventListener('cancel', function (e) { e.preventDefault(); stop(); });
  window.addEventListener('resize', function () { if (sc) sc.size(); });
  window.CkPlay = { start: start, stop: stop, _s: function () { return { g: G, sc: sc }; } };
})();
