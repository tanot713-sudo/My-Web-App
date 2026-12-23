(function () {
  'use strict';
  var recipes = {}; CookPlan.seedRecipes(0).forEach(function (r) { recipes[r.id] = r; });
  var K = function (s) { return 'seed-' + s; }, $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var ic = function (n) { return '<svg class="ome-icon" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var STAGES = [['คุมไฟ', ['omelet']], ['ต้มและปรุงรส', ['tomjued']], ['ผัดไฟแรง', ['morningglory', 'friedrice']], ['โขลก ผัด ทอดไข่', ['kaprao']],
    ['ทอดให้สุกพอดี', ['garlicpork']], ['สมดุลรส', ['yumwoonsen']], ['เคี่ยวและแตกมัน', ['palo', 'greencurry']], ['รวมทุกทักษะ', ['tomyum', 'padthai']]];
  /* ข้อมูลตัวอย่าง */
  var log = {}; log[K('omelet')] = { ok: 2 }; log[K('tomjued')] = { ok: 2 }; log[K('morningglory')] = { ok: 2 }; log[K('friedrice')] = { ok: 2 };
  log[K('kaprao')] = { ok: 1, note: 'ใบกะเพราดำ ครั้งหน้าปิดไฟก่อนใส่' };
  var pork = ['#b0653a', '#c97f4c', '#944d2a'], gr = ['#35a04a', '#4fbb55', '#278040'];
  var garlic = ['bit', ['#f3cd74', '#e6b04a', '#f8dfa0'], 34, 6], chil = ['chili', '#d6322b', 12, 7];
  /* t = เวลา (วินาที) · use = วัตถุดิบที่ใช้ในขั้นนี้ · ok/bad = [ข้อความ, ภาพ] */
  var GUIDE = {}; GUIDE[K('kaprao')] = [
    { title: 'โขลกพริกกับกระเทียม', heat: null, use: ['พริกขี้หนู', 'กระเทียม'], ok: ['แหลกหยาบ ยังเห็นเป็นชิ้น', { mortar: 1, R: 70, bits: [['bit', ['#f6ecd0', '#e9d9ae'], 40, 8], ['chili', '#d6322b', 16, 8]] }],
      bad: ['ละเอียดเป็นเนื้อครีม จะไหม้เร็ว ตอนผัดให้ลดเป็นไฟอ่อน', { mortar: 1, R: 70, bits: [['bit', ['#e2a184', '#d98a6c', '#ecc0a4'], 260, 5]] }] },
    { title: 'ทอดไข่ดาว', heat: 2, t: 120, use: ['ไข่ไก่', 'น้ำมันพืช'], ok: ['ขอบกรอบสีทอง ไข่ขาวสุกทั้งแผ่น ตักพักไว้', { oil: 96, egg: ['#d99a42'] }], bad: ['ขอบไหม้แต่ไข่ขาวยังใส ให้ลดไฟ แล้วตักน้ำมันราดหน้าไข่', { oil: 96, egg: ['#4a2a14'] }] },
    { title: 'ผัดพริกกระเทียมให้หอม', heat: 2, t: 30, use: [], ok: ['กระเทียมเหลืองอ่อน หอมขึ้นมา ใส่หมูได้เลย', { oil: 84, R: 70, bits: [garlic, chil] }], bad: ['กระเทียมน้ำตาลเข้มจะขม ตักทิ้งแล้วเริ่มขั้นนี้ใหม่', { oil: 84, R: 70, bits: [['bit', ['#4b2b14', '#33200f', '#6a3d1a'], 34, 6], ['chili', '#6b1d16', 12, 7]] }] },
    { title: 'ใส่หมูสับ ผัดให้ร่วน', heat: 3, t: 180, use: ['หมูสับ'], ok: ['หมูร่วนเป็นเม็ด ไม่เหลือสีชมพู', { bits: [['bit', pork, 170, 9], garlic, chil] }], bad: ['น้ำออกท่วม หมูซีด ให้เร่งไฟแล้วรอจนน้ำงวดก่อนปรุงรส', { oil: 100, bits: [['bit', ['#e2a79b', '#d9978b', '#c9a08a'], 110, 10], chil] }] },
    { title: 'ปรุงรส', heat: 3, t: 60, use: ['น้ำปลา', 'ซีอิ๊วดำ', 'น้ำตาลทราย'], ok: ['ซอสเคลือบหมูเป็นเงา ก้นกระทะไม่มีน้ำ ชิมก่อนใส่ใบ', { bits: [['bit', ['#8f4a22', '#a85d2e', '#743816'], 170, 9], chil] }], bad: ['เค็มไป เติมน้ำเปล่าทีละช้อนโต๊ะ แล้วผัดให้งวด', { bits: [['bit', ['#3a1d0d', '#4a2813', '#2c150a'], 170, 9], chil] }] },
    { title: 'ปิดไฟ แล้วใส่ใบกะเพรา', heat: 0, t: 15, use: ['ใบกะเพรา'], ok: ['ใบเพิ่งสลด ยังเขียว ตักเสิร์ฟทันที', { bits: [['bit', ['#8f4a22', '#a85d2e', '#743816'], 170, 9], chil], over: [['leaf', gr, 24, 19]] }], bad: ['ใบดำและเหี่ยว แปลว่าไฟยังแรง ยกกระทะออกจากเตาเลย', { bits: [['bit', ['#8f4a22', '#a85d2e', '#743816'], 170, 9], chil], over: [['leaf', ['#1c2417', '#2b3120', '#141a10'], 24, 14]] }] }];
  GUIDE[K('kaprao')].forEach(function (s, i) { s.ok[1].img = 's' + (i + 1) + '-ok'; s.bad[1].img = 's' + (i + 1) + '-bad'; });
  var HEAT = ['ปิดไฟ', 'ไฟอ่อน', 'ไฟกลาง', 'ไฟแรง'];
  function stepsOf(id) { return GUIDE[id] || recipes[id].steps.map(function (s) { return { title: s, use: [] }; }); }
  function qty(i, k) { var q = i.qty * k; return (Math.round(q * 100) / 100) + ' ' + i.unit; }
  function okOf(id) { return (log[id] || {}).ok || 0; }
  function passed(st) { return st[1].every(function (d) { return okOf(K(d)) >= 2; }); }
  function nextId() { for (var i = 0; i < STAGES.length; i++) for (var j = 0; j < STAGES[i][1].length; j++) if (okOf(K(STAGES[i][1][j])) < 2) return K(STAGES[i][1][j]); return K('padthai'); }
  function dots(id) { var n = okOf(id); return '<span class="dots2" role="img" aria-label="ทำได้ดี ' + n + ' จาก 2 ครั้ง"><i class="' + (n > 0 ? 'on' : '') + '"></i><i class="' + (n > 1 ? 'on' : '') + '"></i></span>'; }
  function tile(id) { return '<button class="dish" type="button" data-dish="' + id + '"><span class="pic">' + CkArt.dish(id, '') + '</span><span class="nm">' + esc(recipes[id].name) + '</span>' + dots(id) + '</button>'; }

  /* ── หน้าหลัก ── */
  var tab = 'learn';
  function render() {
    document.querySelectorAll('#tabs .tab').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === tab); });
    var h = '';
    if (tab === 'learn') {
      var id = nextId(), r = recipes[id], L = log[id] || {}, done = STAGES.filter(passed).length, cur = STAGES.filter(function (s) { return !passed(s); })[0];
      h = '<section class="hero"><div class="hero-pic">' + CkArt.kitchen(id) + '</div><div class="hero-tx"><p class="muted">' + (okOf(id) ? 'ทำอีกจานเดียวก็ผ่าน' : 'จานต่อไป') + '</p><h2>' + esc(r.name) + '</h2>' +
        (L.note ? '<p class="note">' + ic('notebook-pen') + '<span>' + esc(L.note) + '</span></p>' : '') +
        '<div class="hero-act"><button class="btn primary lg" type="button" data-cook="' + id + '">' + ic('flame') + 'ลงครัว</button>' + (GUIDE[id] ? '<button class="btn lg" type="button" data-play="' + id + '">' + ic('gamepad-2') + 'เล่น</button>' : '') + '<button class="btn lg ghost" type="button" data-dish="' + id + '">ดูสูตร</button></div></div></section>' +
        '<div class="cols"><section class="group gear"><div class="gh"><h2>รู้จักเครื่องครัว</h2><span class="muted">เรียนแล้ว ' + CkGear.count() + ' ชิ้น</span></div><div class="grs">' + CkGear.tiles() + '</div></section><section class="group"><div class="gh"><h2>ไต่ขั้นเป็นเชฟ</h2><span class="muted">ผ่าน ' + done + ' จาก ' + STAGES.length + ' ด่าน</span></div><ol class="path">' +
        STAGES.map(function (s, i) { var p = passed(s); return '<li class="' + (p ? 'done' : s === cur ? 'cur' : '') + '"><span class="node">' + (p ? ic('check') : i + 1) + '</span><div class="st"><h3>' + s[0] + '</h3><div class="dishes">' + s[1].map(function (d) { return tile(K(d)); }).join('') + '</div></div></li>'; }).join('') + '</ol></section>' +
        '<section class="group"><div class="gh"><h2>ลับฝีมือ</h2></div><div class="games"><button class="card game" type="button" data-game="order"><span class="gp" style="background-image:url(img/s1-ok.webp)"></span><span class="gt"><b>เรียงขั้นตอน</b><small>' + esc(recipes[K('kaprao')].name) + '</small></span></button>' +
        '<button class="card game" type="button" data-game="taste"><span class="gp w">' + CkArt.dish(K('yumwoonsen'), '') + '</span><span class="gt"><b>แก้รส</b><small>ยำที่เค็มเกินไป</small></span></button></div></section></div>';
    } else if (tab === 'recipes') h = '<div class="gallery">' + Object.keys(recipes).map(tile).join('') + '</div>';
    else h = '<div class="card empty compact">' + ic(tab === 'plan' ? 'calendar' : 'list-checks') + '<p>ส่วนนี้ใช้ของเดิมในเว็บ ไม่เปลี่ยน</p></div>';
    $('view').innerHTML = h;
  }

  /* ── หน้าสูตร ── */
  function openDish(id) {
    var r = recipes[id], L = log[id] || {};
    $('dish').innerHTML = '<div class="dialog-head"><h2>' + esc(r.name) + '</h2><button class="btn ghost icon" type="button" data-x aria-label="ปิด">' + ic('x') + '</button></div><div class="dialog-body dbody"><div class="dpic">' + CkArt.dish(id, r.name) + '</div><div>' +
      (L.note ? '<p class="note">' + ic('notebook-pen') + '<span>' + esc(L.note) + '</span></p>' : '') +
      '<h3>วัตถุดิบสำหรับ ' + r.servings + ' ที่</h3><ul class="ing">' + r.ingredients.map(function (i) { return '<li><span>' + esc(i.name) + '</span><span>' + qty(i, 1) + '</span></li>'; }).join('') + '</ul><h3>ขั้นตอน</h3><ol class="stp">' + stepsOf(id).map(function (s) { return '<li>' + esc(s.title) + '</li>'; }).join('') + '</ol></div></div><div class="dialog-foot">' + (GUIDE[id] ? '<button class="btn lg" type="button" data-play="' + id + '">' + ic('gamepad-2') + 'เล่น</button>' : '') + '<button class="btn primary lg" type="button" data-cook="' + id + '">' + ic('flame') + 'ลงครัว</button></div>';
    $('dish').showModal();
  }

  /* ── โหมดทำจริง ── */
  var C = null, timers = [], tick = null, lock = null;
  ['smile', 'joy', 'shock', 'think'].forEach(function (m) { new Image().src = 'img/chef-' + m + '.webp'; });
  function startCook(id) { [1, 2, 3, 4, 5, 6].forEach(function (i) { ['ok', 'bad'].forEach(function (k) { new Image().src = 'img/s' + i + '-' + k + '.webp'; }); });
    if ($('dish').open) $('dish').close();
    C = { id: id, i: -1, serv: recipes[id].servings, got: {}, bad: false, rate: {}, photo: '' }; timers = [];
    $('cook').showModal(); drawCook();
    try { navigator.wakeLock.request('screen').then(function (l) { lock = l; }, function () {}); } catch (e) {}
  }
  function endCook() { C = null; timers = []; clearInterval(tick); tick = null; try { speechSynthesis.cancel(); } catch (e) {} if (lock) { lock.release(); lock = null; } $('cook').close(); }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function drawCook() {
    var r = recipes[C.id], S = stepsOf(C.id), k = C.serv / r.servings, n = S.length, h, foot;
    var prog = '<div class="prog" role="img" aria-label="ขั้นที่ ' + Math.max(0, C.i + 1) + ' จาก ' + n + '">' + S.map(function (_, j) { return '<i class="' + (j < C.i ? 'on' : j === C.i ? 'now' : '') + '"></i>'; }).join('') + '</div>';
    if (C.i < 0) {
      var left = r.ingredients.filter(function (_, j) { return !C.got[j]; }).length;
      h = '<div class="prep paper"><div class="gh"><h2>เตรียมของให้ครบก่อนเปิดไฟ</h2><div class="serv"><button class="btn icon" type="button" data-serv="-1" aria-label="ลดจำนวนที่">' + ic('minus') + '</button><b>' + C.serv + ' ที่</b><button class="btn icon" type="button" data-serv="1" aria-label="เพิ่มจำนวนที่">' + ic('plus') + '</button></div></div><div class="ticks">' +
        r.ingredients.map(function (i, j) { return '<label class="' + (C.got[j] ? 'got' : '') + '"><input type="checkbox" id="g' + j + '" data-got="' + j + '"' + (C.got[j] ? ' checked' : '') + '><span>' + esc(i.name) + '</span><b>' + qty(i, k) + '</b></label>'; }).join('') + '</div></div>';
      foot = left ? '<button class="btn lg wide" type="button" data-go="1">ติดเตาเลย (ขาด ' + left + ')</button>' : '<button class="btn primary lg wide" type="button" data-go="1">ของครบ ติดเตา</button>';
    } else if (C.i >= n) {
      h = '<div class="fin paper"><label class="photo">' + (C.photo ? '<img alt="รูปจานที่ทำ" src="' + C.photo + '">' : '<span class="dim">' + CkArt.dish(C.id, '') + '</span><span class="btn">' + ic('camera') + 'ใส่รูปจานนี้</span>') + '<input type="file" id="ph" accept="image/*" aria-label="ใส่รูปจานนี้"></label><div><h2>ชิมแล้วเป็นไง</h2>' +
        [['taste', 'รสชาติ'], ['done', 'ความสุก'], ['look', 'หน้าตา']].map(function (q) { return '<div class="rate"><span>' + q[1] + '</span><div class="segmented" role="group" aria-label="' + q[1] + '">' + ['ต้องแก้', 'พอได้', 'ดี'].map(function (t, v) { return '<button type="button" data-rate="' + q[0] + '" data-v="' + v + '" aria-pressed="' + (C.rate[q[0]] === v) + '">' + t + '</button>'; }).join('') + '</div></div>'; }).join('') +
        '<div class="field"><label for="nt">ครั้งหน้าจะแก้อะไร</label><textarea id="nt" class="textarea" rows="2">' + esc(C.note || '') + '</textarea></div></div></div>';
      foot = '<button class="btn primary lg wide" type="button" data-save' + (Object.keys(C.rate).length < 3 ? ' disabled' : '') + '>บันทึก</button>';
    } else {
      var s = S[C.i], side = C.bad ? s.bad : s.ok, use = s.use.map(function (nm) { return r.ingredients.filter(function (i) { return i.name === nm; })[0]; }).filter(Boolean), run = timers.some(function (t) { return t.i === C.i; });
      var pic = side ? CkArt.scene(Object.assign({ heat: s.heat || 0, bad: C.bad }, side[1]), side[0]) : CkArt.dish(C.id, r.name);
      h = '<div class="ckstep"><div class="scene">' + pic + (s.heat != null ? '<span class="heat h' + s.heat + '">' + (s.heat ? '<span class="fs">' + [1, 2, 3].map(function (n) { return ic('flame').replace('ome-icon', 'ome-icon' + (n <= s.heat ? ' on' : '')); }).join('') + '</span>' : '') + HEAT[s.heat] + '</span>' : '') + '</div><div class="tx paper"><h2 tabindex="-1">' + esc(s.title) + '</h2>' +
        (use.length ? '<ul class="use">' + use.map(function (i) { return '<li>' + esc(i.name) + ' <b>' + qty(i, k) + '</b></li>'; }).join('') + '</ul>' : '') +
        (side ? '<div class="see"><div class="segmented" role="group" aria-label="ดูภาพเทียบ"><button type="button" data-bad="0" aria-pressed="' + !C.bad + '">ได้ที่แล้ว</button><button type="button" data-bad="1" aria-pressed="' + C.bad + '">ถ้าพลาด</button></div><div class="say">' + CkArt.chef(C.bad ? 'shock' : 'joy') + '<p>' + side[0] + '</p></div></div>' : '') + '</div></div>';
      foot = '<button class="btn lg icon" type="button" data-go="-1" aria-label="ขั้นก่อนหน้า">' + ic('chevron-left') + '</button>' + (s.t ? '<button class="btn lg" type="button" data-timer' + (run ? ' disabled' : '') + '>' + ic('clock') + 'จับเวลา ' + mmss(s.t) + '</button>' : '') + '<button class="btn primary lg wide" type="button" data-go="1">' + (C.i === n - 1 ? 'ตักขึ้นจาน' : 'ขั้นต่อไป') + '</button>';
    }
    $('cook').innerHTML = '<header><button class="btn ghost icon" type="button" data-quit aria-label="ออกจากโหมดทำอาหาร">' + ic('x') + '</button>' + prog + '<button class="btn ghost icon" type="button" data-say aria-label="อ่านออกเสียง">' + ic('volume-2') + '</button></header><div class="tms" id="tms" aria-live="polite"></div><div class="cbody">' + h + '</div><footer>' + foot + '</footer>';
    drawTimers();
  }
  function drawTimers() {
    var el = $('tms'); if (!el) return;
    el.innerHTML = timers.map(function (t, j) { var l = (t.end - Date.now()) / 1000; return '<button class="tm' + (l <= 0 ? ' up' : '') + '" type="button" data-kill="' + j + '" aria-label="ปิดนาฬิกา ' + esc(t.name) + '"><span>' + esc(t.name) + '</span><b>' + (l <= 0 ? 'ครบเวลา' : mmss(l)) + '</b>' + ic('x') + '</button>'; }).join('');
  }
  function beep() { try { var a = new (window.AudioContext || window.webkitAudioContext)(); [0, .3, .6].forEach(function (d) { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .2; o.connect(g); g.connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + .18); }); } catch (e) {} if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  function addTimer() { var s = stepsOf(C.id)[C.i]; timers.push({ i: C.i, name: s.title, end: Date.now() + s.t * 1000 }); if (!tick) tick = setInterval(function () { timers.forEach(function (t) { if (!t.rang && t.end <= Date.now()) { t.rang = 1; beep(); } }); drawTimers(); }, 500); drawCook(); }
  function say() { var t = C.i < 0 ? 'เตรียมของให้ครบก่อนเปิดไฟ' : C.i >= stepsOf(C.id).length ? 'ชิมแล้วเป็นไง' : (function (s) { return s.title + ' ' + (s.heat != null ? HEAT[s.heat] : '') + ' ' + (s.ok ? s.ok[0] : ''); })(stepsOf(C.id)[C.i]); try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = 'th-TH'; speechSynthesis.speak(u); } catch (e) {} }
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 3200); }
  function save() {
    var C0 = C.id;
    var good = Object.keys(C.rate).every(function (k) { return C.rate[k] > 0; }), L = log[C.id] || (log[C.id] = { ok: 0 }), st = STAGES.filter(function (s) { return s[1].some(function (d) { return K(d) === C.id; }); })[0], was = st && passed(st);
    if (good) L.ok = Math.min(2, (L.ok || 0) + 1); L.note = C.note || ''; endCook(); tab = 'learn'; render(); window.scrollTo(0, 0);
    if (st && !was && passed(st)) clear(st[0], C0); else toast( good ? 'บันทึกแล้ว ทำได้ดี ' + L.ok + ' จาก 2 ครั้ง' : 'บันทึกแล้ว ลองแก้อีกครั้ง');
  }

  /* ── เกมสั้น ── */
  var G = null, TASTE = ['เค็ม', 'เปรี้ยว', 'หวาน', 'เผ็ด'];
  var ACT = [['น้ำมะนาว', [0, 2, 0, 0]], ['น้ำตาล', [0, -1, 2, -1]], ['น้ำปลา', [2, 0, 0, 0]], ['พริก', [0, 0, 0, 2]], ['วุ้นเส้นเพิ่ม', [-1, -1, -1, -1]]];
  function openGame(k) {
    if (k === 'order') { var a = GUIDE[K('kaprao')].map(function (s, i) { return i; }); G = { k: k, order: [3, 0, 5, 2, 4, 1], at: 0, miss: 0, wrong: -1 }; }
    else G = { k: k, v: [8, 5, 4, 6], hist: [] };
    drawGame(); if (!$('game').open) $('game').showModal();
  }
  function face(m) { return '<span class="face">' + CkArt.chef(m) + '</span>'; }
  function clear(name, id) {
    $('clear').innerHTML = '<div class="cbg" aria-hidden="true"></div><div class="cshow" aria-hidden="true">' + CkArt.chef('joy', 1) + '<div class="cdish">' + CkArt.dish(id, '') + '<i class="cst"></i><i class="cst"></i><i class="cst"></i></div></div><div class="cl"><p>ผ่านด่าน</p><h2>' + name + '</h2><button class="gbtn main" type="button" data-x>ไปจานต่อไป</button></div>';
    $('clear').showModal();
  }
  function drawGame() {
    var h, S = GUIDE[K('kaprao')], win;
    if (G.k === 'order') {
      win = G.at === S.length;
      h = '<div class="gpic">' + (G.at ? CkArt.scene(Object.assign({ heat: S[G.at - 1].heat || 0 }, S[G.at - 1].ok[1]), '') : CkArt.dish(K('kaprao'), '')) + '</div><div><h3 class="q">' + face(win ? 'joy' : G.wrong >= 0 ? 'shock' : 'think') + (win ? (G.miss ? 'ครบแล้ว พลาด ' + G.miss + ' ครั้ง' : 'ถูกทุกขั้น') : G.at ? 'ทำอะไรต่อ' : 'เริ่มจากอะไร') + '</h3><div class="opts">' + G.order.map(function (i) { var d = i < G.at; return '<button type="button" class="opt' + (d ? ' ok' : G.wrong === i ? ' no' : '') + '" data-pick="' + i + '"' + (d ? ' disabled' : '') + '><span class="node">' + (d ? i + 1 : '') + '</span>' + S[i].title + '</button>'; }).join('') + '</div></div>';
    } else {
      win = G.v.every(function (x) { return x >= 4 && x <= 6; });
      h = '<div class="gpic">' + CkArt.dish(K('yumwoonsen'), 'ยำวุ้นเส้น') + '</div><div><h3 class="q" aria-live="polite">' + face(win ? 'joy' : G.v.some(function (x) { return x > 8 || x < 2; }) ? 'shock' : 'think') + '<span>' + (win ? 'กลมกล่อมแล้ว ใช้ ' + G.hist.length + ' ครั้ง' : G.v.map(function (x, i) { return x > 6 ? TASTE[i] + 'ไป' : x < 4 ? TASTE[i] + 'น้อยไป' : ''; }).filter(Boolean).join(' · ')) + '</span></h3><div class="bars">' + G.v.map(function (x, i) { return '<div class="bar"><span>' + TASTE[i] + '</span><div class="trk" role="img" aria-label="' + TASTE[i] + ' ' + x + ' จาก 10"><i class="zone"></i><i class="dot' + (x < 4 || x > 6 ? ' off' : '') + '" style="left:' + x * 10 + '%"></i></div></div>'; }).join('') + '</div><div class="acts">' + ACT.map(function (a, i) { return '<button class="btn" type="button" data-act="' + i + '"' + (win ? ' disabled' : '') + '>' + ic('plus') + a[0] + '</button>'; }).join('') + '</div></div>';
    }
    $('game').innerHTML = '<div class="dialog-head"><h2>' + (G.k === 'order' ? 'เรียงขั้นตอน' : 'แก้รส') + '</h2><button class="btn ghost icon" type="button" data-x aria-label="ปิด">' + ic('x') + '</button></div><div class="dialog-body dbody">' + h + '</div><div class="dialog-foot">' + (G.k === 'taste' && G.hist.length && !win ? '<button class="btn" type="button" data-undo>' + ic('undo-2') + 'ย้อน</button>' : '') + (win ? (G.k === 'order' ? '<button class="btn" type="button" data-game="order">เล่นอีกครั้ง</button><button class="btn primary" type="button" data-cook="' + K('kaprao') + '">ไปทำจริง</button>' : '<button class="btn primary" type="button" data-game="taste">เล่นอีกครั้ง</button>') : '') + '</div>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { if (e.target.tagName === 'DIALOG' && e.target.id !== 'cook' && e.target.id !== 'play') e.target.close(); return; }
    var d = b.dataset;
    if (d.tab) { tab = d.tab; render(); }
    else if (d.dish) openDish(d.dish);
    else if (d.play) { if ($('dish').open) $('dish').close(); CkPlay.start(GUIDE[d.play]); }
    else if (d.cook) { if ($('game').open) $('game').close(); if ($('play').open) CkPlay.stop(); startCook(d.cook); }
    else if (d.game) openGame(d.game);
    else if ('x' in d) b.closest('dialog').close();
    else if (d.go) { C.i += +d.go; C.bad = false; drawCook(); var h = $('cook').querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
    else if (d.bad) { C.bad = d.bad === '1'; drawCook(); $('cook').querySelector('[data-bad="' + d.bad + '"]').focus(); }
    else if (d.serv) { C.serv = Math.min(12, Math.max(1, C.serv + +d.serv)); drawCook(); }
    else if ('timer' in d) addTimer();
    else if (d.kill) { timers.splice(+d.kill, 1); drawCook(); }
    else if ('say' in d) say();
    else if ('quit' in d) endCook();
    else if (d.rate) { C.rate[d.rate] = +d.v; drawCook(); $('cook').querySelector('[data-rate="' + d.rate + '"][data-v="' + d.v + '"]').focus(); }
    else if ('save' in d) save();
    else if (d.pick) { if (+d.pick === G.at) { G.at++; G.wrong = -1; } else { G.miss++; G.wrong = +d.pick; } drawGame(); }
    else if (d.act) { G.hist.push(G.v.slice()); G.v = G.v.map(function (x, i) { return Math.max(0, Math.min(10, x + ACT[+d.act][1][i])); }); drawGame(); }
    else if ('undo' in d) { G.v = G.hist.pop(); drawGame(); }
  });
  document.addEventListener('change', function (e) { var g = e.target.dataset.got; if (g) { C.got[g] = e.target.checked; var y = $('cook').querySelector('.cbody').scrollTop; drawCook(); $('cook').querySelector('.cbody').scrollTop = y; $('g' + g).focus({ preventScroll: true }); } else if (e.target.id === 'ph' && e.target.files[0]) { C.photo = URL.createObjectURL(e.target.files[0]); drawCook(); } });
  document.addEventListener('input', function (e) { if (e.target.id === 'nt') C.note = e.target.value; });
  $('cook').addEventListener('cancel', function (e) { e.preventDefault(); endCook(); });
  render();
  window.CkApp = { render: function () { if (tab === 'learn') render(); } };
})();
