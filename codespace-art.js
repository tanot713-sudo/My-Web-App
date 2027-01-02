/* codespace-art.js — ภาพสำรองของ codespace.html เมื่อเปิด 3D (codespace-3d.js) ไม่ได้ เป็น SVG ล้วน (สีมาจากคลาส .f-* / .s-* ในหน้า ห้ามใส่สีตรงๆ)
   base(passed[]) = ฐานหน้าแรก ชิ้นที่ i ติดไฟเมื่อผ่านด่าน i · map(m) = แผนที่ด่าน ช่องละ 64 */
(function (root) {
  'use strict';
  var U = 64;
  function rnd(a, b) { var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); } // ตายตัว: ภาพเดิมทุกครั้ง
  function r(x, y, w, h, cls, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" class="' + cls + '"/>'; }
  function c(x, y, q, cls) { return '<circle cx="' + x + '" cy="' + y + '" r="' + q + '" class="' + cls + '"/>'; }
  function e(x, y, a, b, cls, more) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" class="' + cls + '"' + (more || '') + '/>'; }
  function p(d, cls, more) { return '<path d="' + d + '" class="' + cls + '"' + (more || '') + '/>'; }

  /* หุ่น Bolt มองจากบน หันขวา ศูนย์กลาง 0,0 */
  function bot() {
    return p('M20 -13L64 -26V26L20 13Z', 'f-gold', ' opacity=".22"') +
      r(-22, -25, 40, 11, 'f-dark', 5) + r(-22, 14, 40, 11, 'f-dark', 5) +
      r(-20, -18, 40, 36, 'f-hull-lo', 11) + r(-20, -18, 38, 32, 'f-hull', 11) +
      r(-14, -9, 13, 18, 'f-jade', 4) + r(4, -11, 13, 22, 'f-dark', 6) + c(11, -4, 3.2, 'f-jade') + c(11, 5, 3.2, 'f-jade') + c(-17, 0, 3, 'f-err');
  }
  function crystal(x, y) {
    return p('M' + x + ' ' + (y - 20) + 'l11 13l-4 19h-14l-4 -19Z', 'f-jade') + p('M' + x + ' ' + (y - 20) + 'l-11 13l4 19h7Z', 'f-white', ' opacity=".45"');
  }
  function rock(x, y, k, s) {
    var q = 13 + k * 10;
    return e(x, y + q * .55, q * 1.15, q * .5, 'f-rock-lo') + p('M' + (x - q) + ' ' + (y + q * .5) + 'l' + q * .3 + ' ' + -q * 1.1 + 'l' + q * .8 + ' ' + -q * .5 + 'l' + q * .7 + ' ' + q * .6 + 'l' + q * .3 + ' ' + q + 'Z', 'f-rock') +
      (s ? p('M' + (x - q * .7) + ' ' + (y - q * .6) + 'l' + q * .8 + ' ' + -q * .5 + 'l' + q * .1 + ' ' + q * .7 + 'Z', 'f-rock-hi') : '');
  }

  function map(m) {
    var W = m.w * U, H = m.h * U, g = '', x, y, C = root.CodeSpace;
    for (y = -13; y < m.h + 13; y++) for (x = -8; x < m.w + 8; x++) { // เกินขอบแผนที่ ให้จอทุกสัดส่วนเห็นพื้นเต็ม
      if (C.isOpen(m, x, y)) continue;
      var v = rnd(x + 9, y + 5), px = x * U + 32 + (rnd(y, x) - .5) * 14, py = y * U + 32 + (rnd(x, y + 3) - .5) * 14;
      if (v < .2) g += e(px, py, 20, 14, 'f-ground-lo') + e(px, py + 3, 16, 10, 'f-ground-hi', ' opacity=".45"');
      else if (v < .52) g += rock(px, py, rnd(x + 2, y + 8), v < .4);
      else if (v < .7) g += c(px, py, 3, 'f-ground-hi') + c(px + 13, py + 9, 2, 'f-ground-lo');
    }
    var lo = '', hi = '';
    for (y = 0; y < m.h; y++) for (x = 0; x < m.w; x++) if (C.isOpen(m, x, y)) {
      lo += r(x * U + 1, y * U + 8, U - 2, U - 1, 'f-tile-lo', 9);
      hi += r(x * U + 2, y * U + 2, U - 4, U - 4, (x + y) % 2 ? 'f-tile' : 'f-tile-hi', 8);
    }
    var gx = m.goal[0] * U + 32, gy = m.goal[1] * U + 32;
    var pad = '<g class="pad" id="cs-pad">' + c(gx, gy, 25, 'f-dark') + '<circle cx="' + gx + '" cy="' + gy + '" r="27" class="s-jade ring" stroke-width="3"/>' +
      c(gx, gy, 18, 'f-off') + p('M' + (gx + 3) + ' ' + (gy - 14) + 'l-12 16h8l-3 12l12 -16h-8Z', 'f-jade') + '</g>';
    var ore = m.ore.map(function (o) { return '<g class="ore">' + crystal(o[0] * U + 32, o[1] * U + 34) + '</g>'; }).join('');
    var met = (m.met || []).map(function (o) { return '<g class="ore met">' + rock(o[0] * U + 32, o[1] * U + 30, .9, true) + c(o[0] * U + 26, o[1] * U + 32, 5, 'f-err') + c(o[0] * U + 40, o[1] * U + 26, 3, 'f-err') + '</g>'; }).join('');
    function crate(x, y, k) { return '<g class="crate"' + (k ? ' style="opacity:0"' : '') + '>' + r(x - 15, y - 15, 30, 30, 'f-gold', 4) + r(x - 15, y - 3, 30, 6, 'f-gold-lo') + r(x - 3, y - 15, 6, 30, 'f-gold-lo') + '</g>'; }
    function rack(o) { return r(o[0] * U + 6, o[1] * U + 10, U - 12, U - 14, 'f-dark', 8) + r(o[0] * U + 10, o[1] * U + 8, U - 20, U - 20, 'f-hull-lo', 6); }
    var box = (m.box || []).map(function (o) { return rack(o) + '<g class="box">' + crate(o[0] * U + 32, o[1] * U + 30) + '</g>'; }).join('') + (m.slot || []).map(function (o) { return rack(o) + '<rect x="' + (o[0] * U + 17) + '" y="' + (o[1] * U + 15) + '" width="30" height="30" rx="4" class="s-jade" stroke-width="3" stroke-dasharray="5 4"/><g class="slot">' + crate(o[0] * U + 32, o[1] * U + 30, true) + '</g>'; }).join('');
    var sig = m.beacon.map(function (b) { // ป้ายสัญญาณลอยเหนือช่อง หุ่นยืนอยู่ก็ยังเห็นเลข
      var bx = b[0] * U + 32, by = b[1] * U - 22;
      var rows = window.CodeSpace.sign(b[2]), hw = Array.isArray(b[2]) ? 34 : 24;
      return '<g class="beacon">' + p('M' + bx + ' ' + (by + 14) + 'V' + (by + 32), 's-dark', ' stroke-width="5"') + r(bx - hw, by - (rows.length > 1 ? 40 : 18), hw * 2, rows.length > 1 ? 58 : 36, 'f-dark', 8) +
        '<text class="sig" x="' + bx + '" y="' + (by + (rows.length > 1 ? -2 : 9)) + '" data-x="' + bx + '">?</text></g>';
    }).join('');
    return '<svg viewBox="0 -44 ' + W + ' ' + (H + 60) + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      r(-8 * U, -13 * U, (m.w + 16) * U, (m.h + 26) * U, 'f-ground') + g + lo + hi + pad + box + ore + met +
      '<g class="look" id="cs-look">' + p('M20 0L70 -26V26Z', 'f-jade') + '</g><path class="zap" id="cs-zap" d="M22 0H58"/>' +
      '<g class="boom" id="cs-boom">' + p('M0 -26L7 -9L25 -12L12 1L22 17L4 11L-6 26L-9 9L-26 8L-12 -3L-18 -19L-3 -11Z', 'f-gold') + '</g>' +
      '<g class="bot" id="cs-bot"><g class="bot-turn" id="cs-turn"><g class="bot-body">' + bot() + '<g id="cs-held" style="opacity:0">' + r(20, -11, 22, 22, 'f-gold', 3) + r(29, -11, 4, 22, 'f-gold-lo') + '</g></g></g></g>' + sig + '</svg>';
  }

  /* ฐาน 1200×600 จุดสำคัญอยู่ช่วง x 330–870 เพราะจอแนวตั้งเห็นแค่กลางภาพ */
  function esc(t) { return String(t).replace(/[&<]/g, function (k) { return k === '&' ? '&amp;' : '&lt;'; }); }
  function base(on, n, n3, n4, n5, n6, n7, n8, n9, n10, n11, n12, n13, n14, n15, n16, n17, n18, n19, n20, n21) {
    var s = '', i;
    for (i = 0; i < 90; i++) s += '<circle cx="' + (rnd(i, 1) * 1200).toFixed(0) + '" cy="' + (rnd(i, 2) * 400).toFixed(0) + '" r="' + (1 + rnd(i, 3) * 1.8).toFixed(1) + '" class="f-white tw" opacity=".7"/>';
    var planet = '<g transform="translate(765 215) rotate(-16)">' + c(0, 0, 60, 'f-planet') + p('M0 -60a60 60 0 0 1 0 120a86 86 0 0 0 0 -120Z', 'f-planet-lo') + '<ellipse rx="100" ry="20" class="s-ring" stroke-width="6"/>' +
      p('M-60 0a60 60 0 0 1 120 0Z', 'f-planet') + p('M0 -60a60 60 0 0 1 60 60H22A86 86 0 0 0 0 -60Z', 'f-planet-lo') + '</g>';
    var hills = p('M0 420Q160 340 330 400T660 385T960 395T1200 370V600H0Z', 'f-ground-lo') + p('M0 470Q240 430 520 455T1200 440V600H0Z', 'f-ground');
    for (i = 0; i < 16; i++) hills += e(rnd(i, 7) * 1200, 520 + rnd(i, 8) * 70, 16 + rnd(i, 9) * 26, 6 + rnd(i, 9) * 6, i % 2 ? 'f-ground-lo' : 'f-ground-hi', ' opacity=".6"');
    function part(n, d) { return '<g class="' + (on[n] ? 'lit' : '') + '">' + d + '</g>'; }
    var lampPost = '';
    [360, 845].forEach(function (x) { lampPost += '<circle cx="' + x + '" cy="398" r="46" class="f-gold glow" opacity=".16" fill-opacity=".2"/>' + r(x - 3, 400, 6, 80, 'f-hull-lo') + c(x, 398, 10, 'lamp'); });
    var solar = '';
    [385, 455].forEach(function (x) { solar += r(x + 26, 470, 6, 34, 'f-hull-lo') + p('M' + x + ' 480l14 -40h50l-14 40Z', 'lamp j') + p('M' + (x + 7) + ' 460h50M' + (x + 25) + ' 480l14 -40', 's-dark', ' stroke-width="2"'); });
    function dome(x, w, wins) {
      var d = p('M' + (x - w) + ' 480a' + w + ' ' + w * .92 + ' 0 0 1 ' + 2 * w + ' 0Z', 'f-hull') + p('M' + (x + w * .3) + ' ' + (480 - w * .875) + 'A' + w + ' ' + w * .92 + ' 0 0 1 ' + (x + w) + ' 480h' + -w * .35 + 'Q' + (x + w * .62) + ' ' + (480 - w * .5) + ' ' + (x + w * .3) + ' ' + (480 - w * .875) + 'Z', 'f-hull-lo') + r(x - w - 6, 478, 2 * w + 12, 12, 'f-hull-lo', 4);
      wins.forEach(function (q) { d += r(x + q[0], 480 - q[1], q[2], q[3], 'lamp', 6); });
      return d;
    }
    var tower = p('M676 480L694 300L712 480M682 420H706M680 450H708M687 370H701', 's-hull', ' stroke-width="5"') + p('M664 292a32 32 0 0 0 56 -22Z', 'f-hull') + c(686, 268, 6, 'lamp j') +
      '<g class="glow"><path d="M660 262a36 36 0 0 1 20 -28M646 256a54 54 0 0 1 28 -40" class="s-jade" stroke-width="4" stroke-linecap="round"/></g>';
    var tube = r(612, 452, 160, 26, 'f-hull-lo', 10); for (i = 0; i < 6; i++) tube += r(624 + i * 24, 459, 14, 12, 'lamp', 4);
    var core = '<g class="glow"><path d="M556 470L520 40H640L604 470Z" class="f-jade" opacity=".16"/><circle cx="580" cy="500" r="120" class="f-jade" opacity=".12"/></g>' +
      r(540, 494, 80, 46, 'f-hull', 10) + r(540, 528, 80, 14, 'f-hull-lo', 6) + p('M585 500l-15 18h10l-4 14l15 -18h-10Z', 'lamp j');
    var ship = '<g transform="translate(980 470) rotate(-24)">' + p('M-90 24Q-40 -34 70 -20Q104 -10 112 6Q60 34 -90 24Z', 'f-hull') + p('M-90 24Q20 30 112 6Q60 34 -90 24Z', 'f-hull-lo') + p('M-84 20l-26 -46l44 22Z', 'f-err') + e(52, -4, 20, 9, 'f-dark') + '</g>' + e(985, 512, 150, 20, 'f-ground-hi');
    if (n5) ship = '<g class="rocket" transform="translate(985 505)">' + [e(0, 6, 92, 13, 'f-dark') + e(0, 3, 74, 9, 'f-ground-hi'), p('M-20 -8h40l-8 -22h-24Z', 'f-dark'), p('M-34 -62l-36 54l40 -14ZM34 -62l36 54l-40 -14Z', 'f-err'), p('M-30 -28h60l8 -52h-76Z', 'f-hull'), p('M-38 -80h76l-4 -58h-68Z', 'f-hull') + c(0, -108, 17, 'f-gold') + c(0, -108, 12, 'f-dark'), p('M-34 -138h68Q26 -186 0 -206Q-26 -186 -34 -138Z', 'f-err'), p('M0 -204V-226', 's-hull', ' stroke-width="4"') + c(0, -230, 6, 'f-gold')].slice(0, n5).map(function (g) { return '<g class="rk">' + g + '</g>'; }).join('') + '</g>'; // ดาว 5: ชิ้นส่วนละด่าน
    var gate = ''; if (n9) { gate = '<path d="M430 400A150 150 0 0 1 730 400H706A126 126 0 0 0 454 400Z" class="f-hull"/>' + (n9 > 9 ? '<path d="M454 400A126 126 0 0 1 706 400Z" class="f-jade" opacity=".35"/>' : ''); for (i = 0; i < 10; i++) { var ga = Math.PI * (1 - (i + .5) / 10); gate += '<circle cx="' + (580 + 138 * Math.cos(ga)).toFixed(1) + '" cy="' + (400 - 138 * Math.sin(ga)).toFixed(1) + '" r="8" class="' + (i < n9 ? 'gl f-gold' : 'f-off') + '"/>'; } } // ชุด Git: ประตูเวลา ด่านละหนึ่งดวง
    var birds = ''; for (i = 0; i < Math.min(n13 || 0, 10); i++) birds = '<g class="pg" transform="translate(' + (150 + (i % 5) * 40 + (i > 4 ? 20 : 0)) + ' ' + (i > 4 ? 524 : 556) + ')">' + e(0, 20, 17, 4, 'f-ground-lo') + e(0, -2, 15, 21, 'f-dark') + e(0, 4, 10, 14, 'f-hull') + c(-4, -13, 2.6, 'f-white') + c(4, -13, 2.6, 'f-white') + e(0, -7, 4, 2.6, 'f-gold') + e(-6, 19, 5, 2.4, 'f-gold') + e(6, 19, 5, 2.4, 'f-gold') + '</g>' + birds; // ชุด Linux: เพนกวินด่านละหนึ่งตัว
    var mind = '', mx = [660, 725, 790, 855], my = function (i) { return i < 3 ? 470 + i * 38 : i < 7 ? 450 + (i - 3) * 38 : i < 11 ? 450 + (i - 7) * 38 : 470 + (i - 11) * 38; }, mc = function (i) { return i < 3 ? 0 : i < 7 ? 1 : i < 11 ? 2 : 3; }; // ชุด AI: โครงข่าย ด่านละหนึ่งจุด
    if (n16) { for (i = 0; i < 14; i++) for (var k = 0; k < i; k++) if (mc(i) - mc(k) === 1 && Math.abs(my(i) - my(k)) < 40 && i < n16) mind += '<path d="M' + mx[mc(k)] + ' ' + my(k) + 'L' + mx[mc(i)] + ' ' + my(i) + '" class="s-gold" stroke-width="2" fill="none"/>'; for (i = 0; i < Math.min(n16, 14); i++) mind += '<circle class="nd ' + ['f-jade', 'f-hull', 'f-gold', 'f-planet'][mc(i)] + '" cx="' + mx[mc(i)] + '" cy="' + my(i) + '" r="11"/>'; }
    var bars = ''; if (n17) { bars = r(660, 572, 236, 8, 'f-dark', 4); for (i = 0; i < Math.min(n17, 12); i++) { var bh = [34, 52, 44, 70, 60, 84, 66, 96, 80, 112, 98, 130][i]; bars += '<g class="br">' + r(664 + i * 19, 572 - bh, 14, bh, ['f-jade', 'f-gold', 'f-hull'][i % 3], 4) + '</g>'; } } // ชุด Excel: กราฟแท่ง ด่านละหนึ่งแท่ง
    var jars = ''; for (i = 0; i < Math.min(n19 || 0, 14); i++) jars += '<g class="jr" transform="translate(' + (660 + (i % 7) * 36) + ' ' + (i > 6 ? 536 : 572) + ')">' + r(-13, -22, 26, 26, 'f-hull', 6) + e(0, -7, 8, 7, ['f-jade', 'f-gold', 'f-err'][i % 3]) + c(0, -14, 4, 'f-dark') + r(-10, -27, 20, 5, 'f-gold-lo', 2) + '</g>'; // ชุดเทสต์: บั๊กในโหล ด่านละหนึ่งโหล
    var tanks = ''; for (i = 0; i < Math.min(n21 || 0, 10); i++) tanks += '<g class="tk" transform="translate(' + (648 + (i % 5) * 50 + (i > 4 ? 22 : 0)) + ' ' + (i > 4 ? 520 : 556) + ')">' + e(0, 20, 19, 4, 'f-ground-lo') + r(-15, -30, 30, 50, 'f-hull', 13) + r(-15, -12, 30, 7, i % 2 ? 'f-jade' : 'f-gold', 0) + r(-5, -36, 10, 7, 'f-dark', 2) + r(-4, -1, 8, 16, 'f-dark', 4) + r(-2, 4, 4, 9, 'f-jade', 2) + '</g>'; // ชุด C++: ด่านละหนึ่งถัง
    var drones = ''; for (i = 0; i < Math.min(n20 || 0, 12); i++) drones += '<g class="dr" transform="translate(' + (640 + (i % 6) * 48 + (i > 5 ? 24 : 0)) + ' ' + (i > 5 ? 470 : 420) + ')">' + r(-18, -9, 14, 3, 'f-jade', 1.5) + r(4, -9, 14, 3, 'f-jade', 1.5) + r(-11, -6, 22, 14, i % 2 ? 'f-gold' : 'f-hull', 7) + r(-7, -2, 14, 7, 'f-dark', 3.5) + r(-6, 11, 12, 8, 'f-gold-lo', 2) + '</g>'; // ชุด Go: ด่านละหนึ่งลำ
    var orb = ''; if (n18) { orb = [34, 62, 90].map(function (q) { return '<ellipse cx="780" cy="500" rx="' + q + '" ry="' + q * .42 + '" fill="none" class="s-ring" stroke-width="2"/>'; }).join('') + c(780, 500, 14, 'f-gold'); for (i = 0; i < Math.min(n18, 10); i++) { var oq = [34, 62, 90][i % 3], oa = i * 2.2; orb += '<g class="og">' + c((780 + oq * Math.cos(oa)).toFixed(1), (500 + oq * .42 * Math.sin(oa)).toFixed(1), 6 + i % 3, ['f-jade', 'f-planet', 'f-hull'][(i + (i / 3 | 0)) % 3]) + '</g>'; } } // ชุดกราฟ: ดาวจำลอง ด่านละหนึ่งดวง
    var pods = ''; for (i = 0; i < Math.min(n15 || 0, 10); i++) pods += '<g class="pod" transform="translate(' + (646 + (i % 5) * 50 + (i > 4 ? 22 : 0)) + ' ' + (i > 4 ? 478 : 518) + ')">' + r(0, 0, 34, 48, 'f-hull', 15) + r(0, 28, 34, 9, ['f-jade', 'f-gold', 'f-planet'][i % 3], 0) + r(9, 10, 16, 12, 'f-dark', 6) + '</g>'; // ชุด Docker: ด่านละหนึ่งแคปซูล
    var wall = ''; for (i = 0; i < Math.min(n14 || 0, 10); i++) wall += '<g class="mn" transform="translate(' + (640 + (i % 5) * 50) + ' ' + (i > 4 ? 490 : 530) + ')">' + r(0, 0, 46, 36, 'f-hull', 7) + r(5, 5, 36, 26, 'f-dark', 4) + r(10, 10, 14 + (i * 7) % 12, 5, i % 2 ? 'f-gold' : 'f-jade', 2) + r(10, 19, 24 - (i * 5) % 11, 5, i % 2 ? 'f-jade' : 'f-gold', 2) + '</g>'; // ชุด React: ด่านละหนึ่งจอ
    var crewbots = ''; for (i = 0; i < Math.min(n12 || 0, 10); i++) { var bx = 640 + (i % 5) * 46 + (i > 4 ? 22 : 0); crewbots = '<g class="rb" transform="translate(' + bx + ' ' + (i > 4 ? 524 : 556) + ')">' + e(0, 20, 18, 4, 'f-ground-lo') + r(-13, -2, 26, 20, i % 2 ? 'f-gold' : 'f-jade', 7) + r(-15, -24, 30, 22, 'f-hull', 9) + r(-10, -19, 20, 12, 'f-dark', 6) + c(-4, -13, 2.2, 'f-gold') + c(4, -13, 2.2, 'f-gold') + '</g>' + crewbots; } // ชุด Java: ด่านละหนึ่งตัว
    var furnace = ''; for (i = 0; i < Math.min(n11 || 0, 10); i++) furnace += '<g class="rg">' + r(700 + i * 3, 556 - i * 15, 120 - i * 6, 13, i % 2 ? 'f-gold' : 'f-dark', 6) + '</g>'; if (n11 > 9) furnace += c(760, 398, 18, 'f-jade'); // ชุด Rust: เตาเครื่องยนต์ ด่านละหนึ่งวง ครบ 10 = ติดเครื่อง
    var pile = '', row = 0, col = 0; for (i = 0; i < Math.min(n10 || 0, 10); i++) { pile += '<g class="cr" transform="translate(' + (690 + row * 22 + col * 44) + ' ' + (540 - row * 38) + ')">' + r(0, 0, 40, 34, i % 3 ? i % 3 > 1 ? 'f-jade' : 'f-hull' : 'f-gold', 5) + r(16, 0, 8, 34, 'f-dark', 0) + '</g>'; if (++col === 4 - row) { col = 0; row++; } } // ชุด TypeScript: ด่านละหนึ่งกล่องที่ตรวจแล้ว
    var fleet = ''; for (i = 0; i < Math.min(n8 || 0, 10); i++) fleet += '<g class="fl" transform="translate(' + (400 + i * 40) + ' ' + (150 + Math.abs(i - 4.5) * 14) + ') scale(.5)">' + p('M-32 4Q-10 -18 30 -4Q38 0 30 6Q-6 20 -32 4Z', 'f-hull') + p('M-18 8L-30 24 2 12Z', i % 2 ? 'f-jade' : 'f-gold') + e(14, -5, 9, 5, 'f-dark') + c(-33, 4, 5, 'f-err') + '</g>'; // ชุด Node.js: ด่านละหนึ่งลำ
    var paws = ''; for (i = 0; i < Math.min(n7 || 0, 10); i++) paws += '<g class="pw" transform="translate(' + (850 - i * 26) + ' ' + (516 + (i % 2) * 13) + ') scale(.62)">' + e(0, 5, 9, 7, 'f-dark') + c(-9, -5, 3.6, 'f-dark') + c(0, -9, 3.6, 'f-dark') + c(9, -5, 3.6, 'f-dark') + '</g>'; // ชุด SQL: ด่านละหนึ่งรอยเท้า ครบ 10 = แมว
    if (n7 >= 10) paws += '<g class="cat" transform="translate(560 500)">' + r(-24, 8, 62, 20, 'f-gold', 5) + p('M-16 9C-16 -17 34 -17 34 9Z', 'f-hull') + c(-10, 0, 11, 'f-hull') + p('M-20 -4l1 -12 8 6ZM-8 -10l8 -6 0 12Z', 'f-hull') + p('M-16 1h5M-8 1h5', 's-dark') + '</g>';
    var snake = ''; for (i = Math.min(n6 || 0, 15) - 1; i >= 0; i--) snake += '<g class="sn">' + c(430 + i * 24, 574 + Math.round(7 * Math.sin(i * 1.05)) - (i ? 0 : 14), i ? 14 - i * .4 : 18, i % 2 ? 'f-gold' : 'f-jade') + (i ? '' : e(426, 560, 13, 8, 'f-dark') + c(421, 560, 2.6, 'f-jade') + c(430, 560, 2.6, 'f-jade')) + '</g>'; // ชุด Python: ข้อละด่าน
    var heap = [430, 700, 850, 520, 820, 640, 380].slice(0, n3 || 0).map(function (x, k) { return '<g class="heap">' + crystal(x, 562 - (k % 2) * 12) + '</g>'; }).join(''); // ดาว 3: ด่านละก้อน
    var crew = [410, 745, 545, 660, 805, 350, 600].slice(0, n4 || 0).map(function (x, k) { return '<g class="crew" transform="translate(' + x + ' ' + (572 - (k % 3) * 9) + ') scale(.62)">' + r(-26, 4, 52, 16, 'f-dark', 8) + r(-20, -28, 40, 36, k % 2 ? 'f-hull' : 'f-gold', 12) + r(-14, -20, 28, 16, 'f-dark', 7) + c(-6, -12, 3.4, 'f-jade') + c(6, -12, 3.4, 'f-jade') + c(0, -36, 4, 'f-err') + '</g>'; }).join(''); // ดาว 4: ด่านละตัว
    var sats = ''; for (i = 0; i < (n || 0); i++) sats += '<g class="sat" transform="translate(' + (345 + i * 82) + ' ' + (150 + Math.round(34 * Math.sin(i * 2.1))) + ') rotate(' + (-20 + i * 13) + ')">' + r(-22, -5, 14, 10, 'f-jade', 1) + r(8, -5, 14, 10, 'f-jade', 1) + r(-7, -7, 14, 14, 'f-hull', 3) + '</g>'; // ดาว 2: ด่านละดวง
    var botG = '<g class="bot" transform="translate(470 545)">' + e(0, 24, 40, 8, 'f-ground-lo') + r(-34, 6, 68, 18, 'f-dark', 9) + r(-26, -34, 52, 44, 'f-hull', 14) + r(-18, -25, 36, 20, 'f-dark', 9) + c(-7, -15, 4, 'f-jade') + c(8, -15, 4, 'f-jade') + p('M0 -34V-48', 's-hull', ' stroke-width="4"') + c(0, -51, 5, 'f-err') + '</g>';
    return '<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + '<defs><linearGradient id="cs-sky" x2="0" y2="1"><stop class="g-top"/><stop offset=".7" class="g-low"/></linearGradient></defs><rect width="1200" height="600" fill="url(#cs-sky)"/>' +
      s + planet + hills + (gate && '<g transform="translate(0 88)">' + gate + '</g>') + part(0, lampPost) + part(3, tower) + part(2, dome(570, 82, [[-44, 40, 24, 24], [-10, 40, 24, 24], [24, 40, 24, 24]])) + part(4, dome(780, 58, [[-26, 34, 20, 20], [6, 34, 20, 20]])) +
      part(5, tube) + part(1, solar) + part(6, core) + ship + botG + heap + crew + snake + paws + sats + fleet + pile + furnace + crewbots + birds + wall + pods + mind + bars + orb + jars + drones + tanks + '</svg>';
  }
  /* ฉาก SVG: ใช้เมื่อเครื่องเปิด 3D ไม่ได้ · หน้าตาเดียวกับ create() ใน codespace-3d.js (mount/map/step/win/base) */
  function svgStage() {
    var box = null, spin = 0, $ = function (id) { return document.getElementById(id); };
    function set(html) { var old = box.querySelector(':scope > svg'); if (old) old.remove(); box.insertAdjacentHTML('afterbegin', html); }
    function put(id, x, y) { $(id).style.transform = 'translate(' + (x * U + 32) + 'px,' + (y * U + 32) + 'px)'; }
    function face() { $('cs-turn').style.transform = 'rotate(' + spin * 90 + 'deg)'; }
    return {
      kind: 'svg',
      onTap: null, mood: function () { },
      mount: function (host, draw) { var me = this; box = host; host.onclick = function (e) { if (me.onTap && e.target.closest('.bot')) me.onTap(); }; draw(); },
      map: function (m) { set(map(m)); spin = m.start[2]; put('cs-bot', m.start[0], m.start[1]); face(); },
      base: function (passed, n, n3, n4, n5, n6, n7, n8, n9, n10, n11, n12, n13, n14, n15, n16, n17, n18, n19, n20, n21) { set(base(passed, n, n3, n4, n5, n6, n7, n8, n9, n10, n11, n12, n13, n14, n15, n16, n17, n18, n19, n20, n21)); },
      step: function (s, ms) {
        box.style.setProperty('--step', ms + 'ms');
        if (s.op === 'go') { put('cs-bot', s.x, s.y); if (s.ore != null) box.querySelectorAll('.ore:not(.met)')[s.ore].classList.add('got'); }
        else if (s.op === 'turn') { spin += s.by; face(); }
        else if (s.op === 'read') { var sg = box.querySelectorAll('.sig')[s.at], rw = window.CodeSpace.sign(s.v); sg.innerHTML = rw.length < 2 ? esc(rw[0]) : '<tspan x="' + sg.dataset.x + '" y="' + (sg.getAttribute('y') - 14) + '">' + esc(rw[0]) + '</tspan><tspan x="' + sg.dataset.x + '" dy="26">' + esc(rw[1]) + '</tspan>'; }
        else if (s.op === 'charge') $('cs-pad').classList.add('done');
        else if (s.op === 'scan' || s.op === 'zap') { // พัดเรดาร์/ลำแสงจากตัวหุ่น ชี้ตามทิศที่หัน
          var f = $(s.op === 'scan' ? 'cs-look' : 'cs-zap'), at = $('cs-bot').style.transform; f.style.transform = at + ' rotate(' + spin * 90 + 'deg)'; f.classList.add('on'); setTimeout(function () { f.classList.remove('on'); }, ms);
          if (s.op === 'zap' && s.at >= 0) box.querySelectorAll('.met')[s.at].classList.add('got');
        }
        else if (s.op === 'pick') { box.querySelectorAll('.box .crate')[s.at].style.opacity = 0; $('cs-held').style.opacity = 1; }
        else if (s.op === 'drop') { box.querySelectorAll('.slot .crate')[s.at].style.opacity = 1; $('cs-held').style.opacity = 0; }
        else if (s.op === 'crash') { put('cs-boom', s.x, s.y); $('cs-boom').classList.add('on'); $('cs-bot').classList.add('hit'); }
      },
      win: function () { $('cs-pad').classList.add('done'); return Promise.resolve(); }
    };
  }
  function mini(m) { // ภาพย่อของแผนที่บนการ์ดเลือกด่าน
    var o = '', x0 = 99, y0 = 99, x1 = 0, y1 = 0, C = root.CodeSpace, x, y;
    for (y = 0; y < m.h; y++) for (x = 0; x < m.w; x++) if (C.isOpen(m, x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); o += '<rect class="mt" x="' + (x + .06) + '" y="' + (y + .06) + '" width=".88" height=".88" rx=".24"/>'; }
    function dot(k, r, a) { return '<circle class="' + k + '" cx="' + (a[0] + .5) + '" cy="' + (a[1] + .5) + '" r="' + r + '"/>'; }
    m.ore.forEach(function (a) { o += dot('mo', .17, a); }); (m.met || []).forEach(function (a) { o += dot('mm', .32, a); });
    (m.box || []).concat(m.slot || []).forEach(function (a) { x0 = Math.min(x0, a[0]); y0 = Math.min(y0, a[1]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]); o += '<rect class="mb" x="' + (a[0] + .2) + '" y="' + (a[1] + .2) + '" width=".6" height=".6" rx=".12"/>'; });
    o += dot('mg', .32, m.goal) + dot('ms', .34, m.start) + '<rect class="mv" x="' + (m.start[0] + .28) + '" y="' + (m.start[1] + .4) + '" width=".44" height=".22" rx=".11"/>';
    var w = Math.max(x1 - x0 + 1, 5), h = Math.max(y1 - y0 + 1, 2.6); return '<svg viewBox="' + (x0 - (w - x1 + x0 - 1) / 2) + ' ' + (y0 - (h - y1 + y0 - 1) / 2) + ' ' + w + ' ' + h + '" aria-hidden="true">' + o + '</svg>';
  }
  root.CodeSpaceArt = { svgStage: svgStage, mini: mini };
})(window);
