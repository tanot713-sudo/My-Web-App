/* บทเรียนใช้เครื่องครัว: แตะจุดบนภาพ · เลือกวิธี · หมุนไฟ · หั่นให้เท่ากัน */
(function (w) {
  'use strict';
  var I = 'assets/cooking/', $ = function (id) { return document.getElementById(id); };
  var ic = function (n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; };
  /* s = [ภาพ, ซ้าย%, บน%, กว้าง%, หมุน] บนเวทีจัตุรัส */
  var KN = [['g-knife', 3, 38, 94, 0]], BD = ['g-cutboard', 2, 20, 96, 0], PAN = [['stove', -42, -42, 160, 0], ['pan', -42, -42, 160, 0]], MT = [['mortar', -30, -26, 160, 0], ['pestle', 38, -4, 52, 0]], PT = [['g-pot', 8, 14, 84, 0]];
  var GEAR = [
    { id: 'knife', end: 'จับมีดเป็นแล้ว', s: KN, t: [
      { k: 'spot', q: 'จับมีดตรงไหนถึงคุมได้ดี', s: KN, o: [[63, 47, 1, 'ใช่เลย หนีบโคนใบมีดด้วยนิ้วโป้งกับนิ้วชี้ อีกสามนิ้วกำด้าม', 'โคนใบมีด'], [91, 42, 0, 'จับท้ายด้าม ปลายมีดจะแกว่ง ขยับมาใกล้ใบมีดอีก', 'ท้ายด้าม'], [35, 45, 0, 'วางนิ้วบนสันมีดแล้วมีดจะส่าย ถอยมาที่โคนใบ', 'สันมีด']] },
      { k: 'pick', q: 'อีกมือจับผักแบบไหน', s: [BD, ['g-cuke', 14, 42, 72, 0]], o: [['งุ้มปลายนิ้วเข้า ให้ข้อนิ้วแนบใบมีด', 1, 'ถูกต้อง ข้อนิ้วเป็นรั้วกั้น ปลายนิ้วไม่มีทางโดนคม'], ['เหยียดนิ้วกดผักไว้', 0, 'ปลายนิ้วอยู่ใต้คมมีดพอดี งุ้มนิ้วเข้าก่อน']] },
      { k: 'slice', q: 'หั่นแตงกวาให้หนาเท่ากัน' },
      { k: 'pick', q: 'มีดหลุดมือ ทำอย่างไร', s: KN, o: [['ปล่อยให้ตก แล้วถอยเท้า', 1, 'ใช่ มีดบิ่นซ่อมได้ นิ้วซ่อมยาก'], ['รีบคว้าไว้', 0, 'ห้ามคว้าเด็ดขาด มีดที่กำลังตกอาจหันคมเข้ามือ']] }] },
    { id: 'board', end: 'ใช้เขียงปลอดภัยแล้ว', s: [BD], t: [
      { k: 'pick', q: 'เขียงลื่นไปมา แก้อย่างไร', s: [BD], o: [['รองผ้าหมาดไว้ข้างใต้', 1, 'ใช่ ผ้าหมาดยึดเขียงกับโต๊ะ หั่นได้มั่นคง'], ['ใช้มืออีกข้างดันขอบเขียง', 0, 'มือนั้นต้องจับผัก รองผ้าหมาดแทน']] },
      { k: 'pick', q: 'หั่นหมูดิบเสร็จ จะหั่นผักสดต่อ', s: [BD, ['g-knife', 20, 38, 66, 8]], o: [['เปลี่ยนเขียง หรือล้างด้วยน้ำยาล้างจานก่อน', 1, 'ถูกต้อง ล้างมีดกับมือด้วย เชื้อจากหมูดิบจะได้ไม่ติดผัก'], ['ล้างน้ำเปล่าแล้วใช้ต่อ', 0, 'น้ำเปล่าล้างคราบมันกับเชื้อไม่หมด ต้องใช้น้ำยา'], ['เช็ดด้วยกระดาษ', 0, 'เช็ดแล้วเชื้อยังอยู่ ต้องล้างด้วยน้ำยา']] },
      { k: 'pick', q: 'ใช้เสร็จแล้วเก็บเขียงไม้อย่างไร', s: [BD], o: [['ล้าง เช็ด แล้วตั้งผึ่งให้แห้ง', 1, 'ใช่ ลมผ่านสองด้าน ไม่ขึ้นรา'], ['แช่น้ำทิ้งไว้', 0, 'ไม้อมน้ำแล้วจะบวมและแตก']] }] },
    { id: 'stove', end: 'คุมไฟได้แล้ว', s: [['stove', -22, -22, 144, 0]], t: [
      { k: 'heat', q: 'ตั้งไฟกลางสำหรับเจียวกระเทียม', r: [1.6, 2.35], ok: 'พอดี ไฟกลางให้เวลากระเทียมเหลืองโดยไม่ไหม้' },
      { k: 'heat', q: 'เร่งไฟแรงสำหรับผัด', r: [2.65, 3], ok: 'ใช่ ไฟแรงทำให้น้ำระเหยทัน ของผัดไม่แฉะ' },
      { k: 'heat', q: 'ลดเป็นไฟอ่อนสำหรับเคี่ยว', r: [.5, 1.35], ok: 'ดี ไฟอ่อนเดือดเบาๆ เนื้อนุ่ม น้ำไม่แห้งเร็ว' },
      { k: 'pick', q: 'ได้กลิ่นแก๊สในครัว', s: [['stove', -22, -22, 144, 0]], o: [['ปิดวาล์ว เปิดประตูหน้าต่าง แล้วออกไปข้างนอก', 1, 'ถูกต้อง และห้ามจุดไฟหรือแตะสวิตช์ใดๆ จนกลิ่นหมด'], ['เปิดพัดลมดูดอากาศ', 0, 'สวิตช์ไฟอาจเกิดประกาย ห้ามแตะ ให้เปิดหน้าต่างแทน']] }] },
    { id: 'pan', end: 'คุมกระทะอยู่มือแล้ว', s: [['pan', -36, -40, 160, 0]], t: [
      { k: 'spot', q: 'ยกกระทะร้อน จับตรงไหน', s: PAN, o: [[86, 63, 1, 'ใช่ จับกลางด้าม ถ้าหนักให้ใช้อีกมือถือผ้าช่วยประคอง', 'ด้ามไม้'], [14, 14, 0, 'ขอบกระทะร้อนเท่าก้นกระทะ จับที่ด้ามเท่านั้น', 'ขอบกระทะ'], [65, 52, 0, 'โคนด้ามเป็นเหล็ก ร้อนมาก เลื่อนออกมาที่ด้ามไม้', 'โคนด้าม']] },
      { k: 'pick', q: 'วางกระทะบนเตา หันด้ามไปทางไหน', s: PAN, o: [['หันเข้าด้านข้างเตา ไม่ยื่นออกมา', 1, 'ถูกต้อง เดินผ่านแล้วไม่เกี่ยว เด็กเอื้อมไม่ถึง'], ['หันออกมาหาตัว จะได้หยิบง่าย', 0, 'ตัวไปชนด้ามแล้วกระทะคว่ำได้ หันไปด้านข้าง']] },
      { k: 'pick', q: 'น้ำมันในกระทะไฟลุก', s: PAN, o: [['ปิดเตา แล้วเอาฝาครอบกระทะ', 1, 'ใช่ ไฟขาดอากาศก็ดับ ทิ้งไว้จนเย็นค่อยเปิดฝา'], ['ราดน้ำดับไฟ', 0, 'ห้ามเด็ดขาด น้ำทำให้น้ำมันลุกพุ่งใส่ตัว'], ['ยกกระทะไปที่อ่างล้าง', 0, 'น้ำมันติดไฟจะหกใส่ตัว อย่าขยับกระทะ']] }] },
    { id: 'mortar', end: 'โขลกได้ไม่กระเด็นแล้ว', s: [['mortar', -30, -26, 160, 0]], t: [
      { k: 'pick', q: 'โขลกน้ำพริก ใส่อะไรก่อน', s: MT, o: [['ของแห้งและแข็ง เช่น เกลือ พริกแห้ง', 1, 'ใช่ ของแข็งละเอียดก่อน แล้วค่อยใส่ของที่มีน้ำ'], ['ของฉ่ำน้ำ เช่น หอมแดง กระเทียม', 0, 'พอมีน้ำแล้วของแห้งจะลื่นหนีสาก ใส่ทีหลัง']] },
      { k: 'pick', q: 'โขลกอย่างไรไม่ให้พริกเข้าตา', s: MT, o: [['ใช้มืออีกข้างป้องปากครก', 1, 'ถูกต้อง โขลกเบาๆ ก่อนจนพริกแตก แล้วค่อยลงแรง'], ['ก้มดูใกล้ๆ', 0, 'น้ำพริกกระเด็นเข้าตาพอดี ถอยหน้าออกแล้วป้องปากครก']] }] },
    { id: 'pot', end: 'ต้มได้ปลอดภัยแล้ว', s: PT, t: [
      { k: 'pick', q: 'ใส่น้ำแกงได้แค่ไหน', s: PT, o: [['ไม่เกินสามในสี่ของหม้อ', 1, 'ใช่ เหลือที่ให้ฟองตอนเดือด น้ำไม่ล้นดับไฟ'], ['เต็มถึงขอบ', 0, 'พอเดือดน้ำจะล้นลงเตา เหลือที่ไว้หนึ่งในสี่']] },
      { k: 'pick', q: 'เปิดฝาหม้อที่กำลังเดือด', s: PT, o: [['เอียงฝา ให้ไอน้ำออกด้านตรงข้ามตัว', 1, 'ถูกต้อง ไอน้ำลวกได้แรงกว่าน้ำเดือด'], ['ยกฝาขึ้นตรงๆ แล้วก้มดู', 0, 'ไอน้ำพุ่งใส่หน้าทันที เอียงฝาบังตัวไว้']] },
      { k: 'spot', q: 'ยกหม้อร้อน จับตรงไหน', s: PT, o: [[11, 46, 1, 'ใช่ จับหูทั้งสองข้างพร้อมกัน โดยมีผ้าหนาแห้งรอง', 'หูหม้อ'], [50, 18, 0, 'ขอบหม้อร้อนจัด จับที่หูเท่านั้น', 'ขอบหม้อ'], [50, 78, 0, 'ตัวหม้อร้อนเท่าน้ำเดือด จับที่หู', 'ตัวหม้อ']] }] }];
  var G = null, raf = 0, sc = null;
  function pics(s) { return s.map(function (p) { return '<img alt="" src="' + I + p[0] + '.webp" style="left:' + p[1] + '%;top:' + p[2] + '%;width:' + p[3] + '%' + (p[4] ? ';transform:rotate(' + p[4] + 'deg)' : '') + '">'; }).join(''); }
  function tiles() { return GEAR.map(function (g) { return '<button class="gr" type="button" data-gear="' + g.id + '"><span class="sq" aria-hidden="true">' + pics(g.s) + '</span><span class="nm">' + CkT('g_' + g.id) + (CkHome.gearDone()[g.id] ? '<span class="ck1" role="img" aria-label="' + CkT('learned') + '">' + ic('check') + '</span>' : '') + '</span></button>'; }).join(''); }
  function open(id) { G = { g: GEAR.filter(function (x) { return x.id === id; })[0], i: 0 }; $('gear').showModal(); draw(); }
  function stop() { cancelAnimationFrame(raf); raf = 0; sc = null; }
  function close() { stop(); G = null; $('gear').close(); }
  function draw() {
    stop(); var g = G.g, n = g.t.length, t = g.t[G.i], h, body; G.sel = -1; G.ok = false;
    if (!t) CkHome.gearSave(g.id);
    var head = '<header><button class="btn icon" type="button" data-gx aria-label="' + CkT('quitGear') + '">' + ic('x') + '</button><div class="prog" role="img" aria-label="' + CkT('qN', { n: Math.min(n, G.i + 1), m: n }) + '">' + g.t.map(function (_, j) { return '<i class="' + (j <= G.i ? 'on' : '') + '"></i>'; }).join('') + '</div></header>';
    if (!t) { h = '<div class="gst end">' + CkArt.chef('joy', 1) + '</div>'; body = '<h2 tabindex="-1" data-i18n-skip>' + g.end + '</h2><div class="gf"><button class="btn primary lg" type="button" data-gx>' + CkT('other') + '</button></div>'; }
    else {
      h = '<div class="gst"><div class="sq' + (t.s && t.s[0][0] === 'stove' ? ' clip' : '') + '" id="gsq">' + (t.k === 'slice' || t.k === 'heat' ? '<canvas id="gcv"></canvas>' : pics(t.s)) + (t.k === 'spot' ? t.o.map(function (o, j) { return '<button class="hot" type="button" data-i18n-skip data-ga="' + j + '" style="left:' + o[0] + '%;top:' + o[1] + '%" aria-label="' + o[4] + '"></button>'; }).join('') : '') + '</div></div>';
      body = '<h2 tabindex="-1" data-i18n-skip>' + t.q + '</h2><div id="gout" aria-live="polite"></div><div id="gact"></div>';
    }
    $('gear').innerHTML = head + h + '<div class="paper gp2">' + body + '</div>';
    if (t) { act(); if (t.k === 'heat') heat(); if (t.k === 'slice') slice(); }
    $('gear').querySelector('h2').focus({ preventScroll: true });
  }
  function say(ok, m) { $('gout').innerHTML = '<div class="say">' + CkArt.chef(ok ? 'joy' : 'shock') + '<p data-i18n-skip>' + m + '</p></div>'; }
  function act() {
    var t = G.g.t[G.i], h = '';
    if (G.ok) h = '<div class="gf"><button class="btn primary lg" type="button" data-gn>' + (G.i === G.g.t.length - 1 ? CkT('finish') : CkT('cont')) + '</button></div>';
    else if (t.k === 'pick') h = '<div class="opts">' + t.o.map(function (o, j) { return '<button type="button" class="opt' + (G.sel === j ? ' no' : '') + '" data-ga="' + j + '" data-i18n-skip>' + o[0] + '</button>'; }).join('') + '</div>';
    else if (t.k === 'heat') h = '<div class="knob"><span>' + ic('flame') + '</span><input type="range" id="gh" min="0" max="3" step="0.05" value="' + (G.v || 0) + '" aria-label="' + CkT('heatLv') + '"><span class="big">' + ic('flame') + '</span></div><div class="gf"><button class="btn primary lg" type="button" data-gh>' + CkT('thisHeat') + '</button></div>';
    else if (t.k === 'slice') h = '<div class="gf"><button class="btn primary lg" type="button" data-gc>' + CkT('cut') + '</button></div>';
    $('gact').innerHTML = h;
  }
  function answer(j) { var t = G.g.t[G.i], o = t.o[j]; if (G.ok) return; var ok = t.k === 'spot' ? o[2] : o[1]; G.sel = j; G.ok = !!ok; say(ok, t.k === 'spot' ? o[3] : o[2]);
    if (t.k === 'spot') $('gear').querySelectorAll('.hot').forEach(function (b, i) { if (i === j) b.className = 'hot ' + (ok ? 'yes' : 'no'); else if (ok) b.hidden = true; }); act(); }
  function heat() {
    var my = G, last = performance.now(); if (G.v == null) G.v = 0;
    CkScene.load().then(function () { if (G !== my || !$('gcv')) return; sc = CkScene.make($('gcv')); sc.vessel = 'pan'; sc.bg = 'stove'; sc.shot = 8.4; sc.cy = .5; sc.oil = .5; sc.heat = G.v; sc.size();
      (function f(n) { if (!sc) return; sc.heat = G.v; sc.step(Math.min(.04, (n - last) / 1000 || .016)); last = n; sc.draw(); raf = requestAnimationFrame(f); })(last); });
  }
  function heatOk() { var t = G.g.t[G.i], v = G.v; if (v >= t.r[0] && v <= t.r[1]) { G.ok = true; say(1, t.ok); act(); } else say(0, v < .3 ? 'ยังไม่ได้เปิดไฟเลย' : v < t.r[0] ? 'ไฟเบาไป เปลวยังสั้น เร่งอีกหน่อย' : 'ไฟแรงไป เปลวยาวเกิน หรี่ลงหน่อย'); }
  /* หั่น: มีดเลื่อนไปทางขวาเอง แตะเพื่อหั่น วัดความหนาแต่ละชิ้น */
  var S = null;
  function slice() {
    var c = $('gcv'), x = c.getContext('2d'), my = G, im = {}, left = 3, last = 0;
    S = { p: .02, cuts: [], d: 0, on: true };
    ['g-cutboard', 'g-cuke', 'g-knifeup'].forEach(function (n) { var i = new Image(); i.onload = function () { if (!--left && G === my) raf = requestAnimationFrame(f); }; i.src = I + n + '.webp'; im[n] = i; });
    c.onpointerdown = cut;
    function f(n) {
      if (G !== my || !$('gcv')) return; var dt = Math.min(.04, last ? (n - last) / 1000 : 0); last = n;
      var r = c.getBoundingClientRect(), D = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * D); if (c.width !== W) { c.width = W; c.height = W; }
      if (S.on) { S.p += dt * .13; if (S.p > .97) finish(); } S.d = Math.max(0, S.d - dt * 5);
      x.clearRect(0, 0, W, W); var b = im['g-cutboard'], bw = W * .98, k = im['g-cuke'], X0 = W * .13, KW = W * .7, kh = KW * k.height / k.width, y = W * .47, gap = W * .009, nC = S.cuts.length;
      x.drawImage(b, W * .01, W * .2, bw, bw * b.height / b.width);
      var e = [0].concat(S.cuts, [1]); x.shadowColor = 'rgba(40,18,8,.5)'; x.shadowBlur = 9 * D; x.shadowOffsetY = 5 * D;
      for (var i = 0; i < e.length - 1; i++) { var a = e[i], q = e[i + 1]; if (q - a > .001) x.drawImage(k, a * k.width, 0, (q - a) * k.width, k.height, X0 + a * KW - (nC - i) * gap, y - kh / 2, (q - a) * KW, kh); }
      x.shadowColor = 'transparent';
      if (S.on) { var v = im['g-knifeup'], vh = W * .62, vw = vh * v.width / v.height, up = (1 - S.d) * W * .035; x.shadowColor = 'rgba(40,18,8,.45)'; x.shadowBlur = 10 * D; x.shadowOffsetX = up * .8; x.shadowOffsetY = up * 1.4; x.drawImage(v, X0 + S.p * KW - vw * .27, y - vh * .3 - up, vw, vh); x.shadowColor = 'transparent'; x.shadowOffsetX = x.shadowOffsetY = 0; }
      raf = requestAnimationFrame(f);
    }
  }
  function cut() { if (!S || !S.on || G.ok) return; var l = S.cuts[S.cuts.length - 1] || 0; if (S.p - l < .02) return; S.cuts.push(S.p); S.d = 1; if (navigator.vibrate) navigator.vibrate(12); }
  function finish() {
    S.on = false; var c = S.cuts, wd = c.slice(1).map(function (v, i) { return v - c[i]; }), m = wd.reduce(function (a, b) { return a + b; }, 0) / (wd.length || 1), sd = Math.sqrt(wd.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (wd.length || 1)) / m;
    if (c.length >= 5 && sd < .32) { G.ok = true; say(1, sd < .15 ? 'เท่ากันแทบทุกชิ้น ลงกระทะแล้วสุกพร้อมกัน' : 'ใช้ได้ หนาใกล้กัน ฝึกอีกนิดจะเท่ากันหมด'); act(); return; }
    say(0, c.length < 5 ? 'ชิ้นหนาไป หั่นให้ถี่ขึ้น อย่างน้อย 5 ครั้ง' : 'หนาบางไม่เท่ากัน ชิ้นบางจะเละก่อน แตะเป็นจังหวะคงที่');
    $('gact').innerHTML = '<div class="gf"><button class="btn primary lg" type="button" data-gr>' + CkT('recut') + '</button></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.gear) open(d.gear); else if (!G) return; else if ('gx' in d) close(); else if ('ga' in d) answer(+d.ga); else if ('gn' in d) { G.i++; draw(); } else if ('gh' in d) heatOk(); else if ('gc' in d) cut(); else if ('gr' in d) draw();
  });
  document.addEventListener('input', function (e) { if (G && e.target.id === 'gh') { G.v = +e.target.value; if (!G.ok) $('gout').innerHTML = ''; } });
  document.addEventListener('cancel', function (e) { if (e.target.id === 'gear') { stop(); G = null; } }, true);
  w.CkGear = { tiles: tiles, open: open, total: GEAR.length, ids: GEAR.map(function (g) { return g.id; }), _s: function () { return S; } };
})(window);
