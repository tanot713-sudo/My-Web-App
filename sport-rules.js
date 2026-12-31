/* sport-rules.js — กติกานับคะแนนของทุกกีฬา ไม่แตะ DOM (window.SportRules / require) · เกมใน sport-play.js ใช้ชุดนี้ชุดเดียว
   ทุกตัวนับรับฝ่าย 0 = เรา, 1 = คู่แข่ง · เทสต์ค่ารู้คำตอบ: tests/sports.spec.js · ที่มาของกติกา: docs/rules/sports.md */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SportRules = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var other = function (s) { return 1 - s; };

  /* ── เทนนิส: 0 15 30 40 ดิวซ์ ได้เปรียบ · ชนะ games เกมก่อน ── */
  function tennis(games) {
    var s = { sport: 'tennis', pts: [0, 0], games: [0, 0], server: 0, winner: null, to: games || 2 };
    s.point = function (w) {
      s.pts[w]++; var a = s.pts[w], b = s.pts[other(w)];
      if (a >= 4 && a - b >= 2) { s.games[w]++; s.pts = [0, 0]; s.server = other(s.server); if (s.games[w] >= s.to) { s.winner = w; return 'match'; } return 'game'; }
      if (a >= 3 && b >= 3) return a === b ? 'deuce' : 'adv';
      return 'point';
    };
    s.label = function (i) { var a = s.pts[i], b = s.pts[other(i)]; if (a >= 3 && b >= 3) return a > b ? 'AD' : '40'; return ['0', '15', '30', '40'][a]; };
    s.side = function () { return (s.pts[0] + s.pts[1]) % 2 === 0 ? 'R' : 'L'; }; // รวมแต้มคู่ = ขวา
    return s;
  }

  /* ── นับทุกลูก (แรลลี่พอยต์): แบดมินตัน ปิงปอง วอลเลย์บอล ── */
  var RALLY = { badminton: { to: 15, by: 2, cap: 21 }, 'table-tennis': { to: 11, by: 2, cap: 0 }, volleyball: { to: 25, by: 2, cap: 0 } };
  function rally(sport, to) {
    var R = RALLY[sport], n = to || R.to, cap = R.cap ? n + (R.cap - R.to) : 0;
    var s = { sport: sport, pts: [0, 0], server: 0, winner: null, to: n, cap: cap, rot: [0, 0] };
    s.point = function (w) {
      s.pts[w]++; var a = s.pts[w], b = s.pts[other(w)], out = 'point';
      if (sport === 'table-tennis') { var t = a + b, late = s.pts[0] >= n - 1 && s.pts[1] >= n - 1; if (late || t % 2 === 0) { s.server = other(s.server); out = 'swap'; } }
      else if (s.server !== w) { s.server = w; s.rot[w]++; out = 'sideout'; }
      if ((a >= n && a - b >= R.by) || (cap && a >= cap)) { s.winner = w; return 'match'; }
      return a >= n - 1 && a === b ? 'deuce' : out;
    };
    s.label = function (i) { return String(s.pts[i]); };
    s.side = function () { return s.pts[s.server] % 2 === 0 ? 'R' : 'L'; }; // แบดฯ: แต้มของคนเสิร์ฟเป็นคู่ = ขวา
    return s;
  }

  /* ── ลูกลงในสนามไหม (เมตร, ลูกแตะเส้น = ดี) · r = รัศมีลูก ── */
  var COURT = { tennis: { w: 4.115, l: 11.885, box: 6.4, net: .914 }, badminton: { w: 2.59, l: 6.7, short: 1.98, net: 1.524 }, 'table-tennis': { w: .7625, l: 1.37, net: .9125 }, volleyball: { w: 4.5, l: 9, net: 2.43 } };
  function inCourt(sport, x, z, r) { var c = COURT[sport]; r = r || 0; return Math.abs(x) <= c.w + r && Math.abs(z) <= c.l + r; }
  /** ลูกเสิร์ฟลงถูกช่องไหม · side = ช่องที่ผู้เสิร์ฟยืน (มองจากผู้เสิร์ฟ) · จุดตกอยู่ฝั่งผู้รับ ผู้เสิร์ฟอยู่ฝั่ง z เครื่องหมาย sz */
  function serveIn(sport, side, sz, x, z, r) {
    var c = COURT[sport]; r = r || 0; if (z * sz > 0 || !inCourt(sport, x, z, r)) return false;
    if (sport === 'table-tennis' || sport === 'volleyball') return true;
    var sx = (side === 'R' ? 1 : -1) * sz; // ผู้เสิร์ฟหันเข้าเน็ต: ที่ z บวก มือขวาคือ x บวก
    if (x * sx > r) return false; // ต้องลงช่องทแยง
    return sport === 'tennis' ? Math.abs(z) <= c.box + r : Math.abs(z) >= c.short - r;
  }

  /* ── ฟุตบอล: ดวลจุดโทษ 5 คน แล้วตัดสินทีละคู่ ── */
  function shootout() {
    var s = { sport: 'football', kicks: [[], []], turn: 0, winner: null };
    s.goals = function (i) { return s.kicks[i].filter(Boolean).length; };
    s.kick = function (goal) {
      s.kicks[s.turn].push(!!goal); s.turn = other(s.turn);
      var a = s.goals(0), b = s.goals(1), la = s.kicks[0].length, lb = s.kicks[1].length;
      if (la <= 5 && lb <= 5) { if (a > b + (5 - lb)) s.winner = 0; else if (b > a + (5 - la)) s.winner = 1; else if (la === 5 && lb === 5 && a === b) return 'sudden'; }
      else if (la === lb && a !== b) s.winner = a > b ? 0 : 1;
      return s.winner == null ? 'next' : 'match';
    };
    return s;
  }

  /* ── บาสเกตบอล ── */
  var HOOP = 1.575; // ห่วงห่างเส้นหลัง 1.575 ม.
  /** แต้มของลูกที่ยิงจาก (dx, dz) วัดจากห่วง · dz = ระยะเข้าหากลางสนาม · เหยียบเส้น = 2 */
  function shotValue(dx, dz) { var corner = dz < 1.425; return (corner ? Math.abs(dx) > 6.6 : Math.hypot(dx, dz) > 6.75) ? 3 : 2; }
  function basketball(poss) {
    var s = { sport: 'basketball', pts: [0, 0], fouls: [0, 0], left: (poss || 5) * 2, turn: 0, winner: null, ot: false };
    s.add = function (i, n) { s.pts[i] += n; };
    s.foul = function (i) { s.fouls[i]++; return s.fouls[i] >= 5; }; // ครบ 5 ในควอเตอร์ = ลูกโทษ
    s.next = function () { s.left--; s.turn = other(s.turn); if (s.left <= 0) { if (s.pts[0] === s.pts[1]) { s.left = 2; s.ot = true; return 'overtime'; } s.winner = s.pts[0] > s.pts[1] ? 0 : 1; return 'match'; } return 'next'; };
    return s;
  }

  /* ── มวยสากล / มวยไทย: 10 แต้มต่อยก ── */
  function boxing(rounds) {
    var s = { sport: 'boxing', rounds: rounds || 3, cards: [], hits: [0, 0], downs: [0, 0], winner: null, by: '' };
    s.hit = function (i, w) { s.hits[i] += w == null ? 1 : w; };
    s.down = function (i) { s.downs[i]++; if (s.downs[i] >= 3) { s.winner = other(i); s.by = 'tko'; return 'tko'; } return 'down'; };
    s.ko = function (i) { s.winner = other(i); s.by = 'ko'; };
    s.bell = function () {
      var w = s.downs[0] !== s.downs[1] ? (s.downs[0] < s.downs[1] ? 0 : 1) : Math.abs(s.hits[0] - s.hits[1]) < .01 ? -1 : s.hits[0] > s.hits[1] ? 0 : 1, c = [10, 10];
      if (w >= 0) c[other(w)] = Math.max(7, 9 - s.downs[other(w)] + (s.downs[w] ? s.downs[w] : 0));
      if (w >= 0 && c[other(w)] > 9) c[other(w)] = 9;
      s.cards.push(c); s.hits = [0, 0]; s.downs = [0, 0];
      if (s.cards.length >= s.rounds) { var t = s.total(); s.winner = t[0] === t[1] ? -1 : t[0] > t[1] ? 0 : 1; s.by = 'pts'; return 'match'; }
      return 'round';
    };
    s.total = function () { return s.cards.reduce(function (t, c) { return [t[0] + c[0], t[1] + c[1]]; }, [0, 0]); };
    return s;
  }
  /* น้ำหนักอาวุธมวยไทย: แข้ง/เข่าที่มีผลมากกว่าหมัดเบา (ค่าของเกม ไม่ใช่ตัวเลขในกติกา) */
  var THAI = { cross: 1, elbow: 2, knee: 3, round: 3, teep: 2 };

  /* ── เทควันโด: ชนะ 2 ใน 3 ยก · ห่าง 15 จบยก ── */
  var TKD = { cross: 1, round: 2, head: 3, spin: 4, axe: 3, spinHead: 6 };
  function taekwondo() {
    var s = { sport: 'taekwondo', pts: [0, 0], jeom: [0, 0], wins: [0, 0], tech: [0, 0], winner: null };
    var gap = function () { return Math.abs(s.pts[0] - s.pts[1]) >= 15 ? 'gap' : 'point'; };
    s.hit = function (i, move) { s.pts[i] += TKD[move]; if (/spin/.test(move)) s.tech[i] += TKD[move]; return gap(); };
    s.gamjeom = function (i) { s.jeom[i]++; s.pts[other(i)]++; return s.jeom[i] >= 5 ? 'dsq' : gap(); }; // ครบ 5 ในยก = แพ้ยก
    s.bell = function () {
      var w = s.jeom[0] >= 5 ? 1 : s.jeom[1] >= 5 ? 0 : s.pts[0] !== s.pts[1] ? (s.pts[0] > s.pts[1] ? 0 : 1) : s.tech[0] !== s.tech[1] ? (s.tech[0] > s.tech[1] ? 0 : 1) : -1;
      if (w < 0) w = s.jeom[0] <= s.jeom[1] ? 0 : 1;
      s.wins[w]++; s.last = w; s.pts = [0, 0]; s.jeom = [0, 0]; s.tech = [0, 0]; if (s.wins[w] >= 2) { s.winner = w; return 'match'; } return 'round';
    };
    return s;
  }

  /* ── ยูโด (IJF 2025–2028) ── */
  function holdScore(sec) { return sec >= 20 ? 'ippon' : sec >= 10 ? 'waza' : sec >= 5 ? 'yuko' : ''; }
  function judo() {
    var s = { sport: 'judo', ippon: [0, 0], waza: [0, 0], yuko: [0, 0], shido: [0, 0], golden: false, winner: null, by: '' };
    var win = function (i, by) { s.winner = i; s.by = by; return 'match'; };
    s.score = function (i, k) {
      if (!k) return ''; if (k === 'ippon') { s.ippon[i] = 1; return win(i, 'ippon'); }
      s[k][i]++; if (k === 'waza' && s.waza[i] >= 2) { s.ippon[i] = 1; return win(i, 'awasete'); }
      return s.golden ? win(i, 'golden') : k;
    };
    s.penalty = function (i) { s.shido[i]++; return s.shido[i] >= 3 ? win(other(i), 'hansoku') : 'shido'; };
    s.time = function () { var a = s.waza[0] * 100 + s.yuko[0], b = s.waza[1] * 100 + s.yuko[1]; if (a !== b) return win(a > b ? 0 : 1, 'pts'); s.golden = true; return 'golden'; };
    return s;
  }

  /* ── บราซิลเลียนยิวยิตสู (IBJJF): ค้าง 3 วินาทีได้แต้ม ── */
  var BJJ = { takedown: 2, sweep: 2, knee: 2, pass: 3, mount: 4, back: 4 };
  function bjj() {
    var s = { sport: 'bjj', pts: [0, 0], adv: [0, 0], winner: null, by: '' };
    s.score = function (i, k) { s.pts[i] += BJJ[k]; return BJJ[k]; };
    s.submit = function (i) { s.winner = i; s.by = 'sub'; return 'match'; };
    s.time = function () { s.by = 'pts'; s.winner = s.pts[0] !== s.pts[1] ? (s.pts[0] > s.pts[1] ? 0 : 1) : s.adv[0] !== s.adv[1] ? (s.adv[0] > s.adv[1] ? 0 : 1) : -1; return 'match'; };
    return s;
  }

  /* ── ว่ายน้ำ: ออกตัวก่อนสัญญาณ = ออกจากการแข่ง · ใต้น้ำได้ 15 ม. (ยกเว้นกบ) ── */
  var UNDER = 15;
  function swimStart(react) { return react < 0 ? 'dsq' : 'ok'; }
  function swimUnder(style, m) { return style !== 'breast' && m > UNDER ? 'dsq' : 'ok'; }
  /* ── กรีฑา: ปฏิกิริยาเร็วกว่า 0.100 วิ = ฟาวล์สตาร์ต ── */
  var REACT = .1;
  function sprintStart(react) { return react < REACT ? 'dsq' : 'ok'; }
  /** กระโดดไกล: over = เท้าเลยขอบกระดานกี่เมตร (บวก = ฟาวล์) · ระยะวัดจากขอบกระดาน ปัดลงเป็นเซนติเมตร · เสมอดูครั้งที่ดีรองลงมา */
  function longJump(tries) {
    var s = { sport: 'athletics', marks: [[], []], winner: null, n: tries || 3 }, sorted = function (i) { return s.marks[i].filter(function (x) { return x != null; }).sort(function (a, b) { return b - a; }); };
    s.jump = function (i, over, dist) { var m = over > 0 ? null : Math.floor((dist + 1e-9) * 100) / 100; s.marks[i].push(m); if (s.marks[0].length >= s.n && s.marks[1].length >= s.n) s.winner = s.rank(); return m; };
    s.best = function (i) { return sorted(i)[0] || 0; };
    s.rank = function () { var a = sorted(0), b = sorted(1); for (var k = 0; k < s.n; k++) { var x = a[k] || 0, y = b[k] || 0; if (x !== y) return x > y ? 0 : 1; } return -1; };
    return s;
  }

  /* ── จักรยานถนน: เวลาของกลุ่มเดียวกัน = เวลาคนแรกของกลุ่ม · ห่างกันเกิน gap วินาที = คนละกลุ่ม ── */
  function groupTimes(times, gap) { var t = times.slice().sort(function (a, b) { return a - b; }), out = {}, head = t[0]; t.forEach(function (x, i) { if (i && x - t[i - 1] >= gap) head = x; out[x] = head; }); return times.map(function (x) { return out[x]; }); }

  /* ── กอล์ฟ: นับทุกครั้งที่ตี + โทษ ── */
  function golf(pars) {
    var s = { sport: 'golf', pars: pars, card: [[], []], hole: 0, strokes: 0, winner: null };
    s.stroke = function () { return ++s.strokes; };
    s.penalty = function (n) { s.strokes += n == null ? 1 : n; return s.strokes; };
    s.holed = function (rival) { s.card[0].push(s.strokes); s.card[1].push(rival); s.strokes = 0; s.hole++; if (s.hole >= pars.length) { var t = s.total(); s.winner = t[0] === t[1] ? -1 : t[0] < t[1] ? 0 : 1; return 'match'; } return 'next'; };
    s.total = function () { return s.card.map(function (c) { return c.reduce(function (a, b) { return a + b; }, 0); }); };
    s.toPar = function (i) { return s.card[i].reduce(function (a, b, k) { return a + b - pars[k]; }, 0); };
    return s;
  }
  function golfName(strokes, par) { return strokes === 1 ? 'ace' : { '-3': 'albatross', '-2': 'eagle', '-1': 'birdie', 0: 'par', 1: 'bogey', 2: 'double' }[strokes - par] || 'over'; }

  /* ── ยิงปืนยาวอัดลม 10 ม.: วง 10 กว้าง 0.5 มม. วงถัดไปห่างวงละ 2.5 มม. กระสุน 4.5 มม. · ทศนิยมสูงสุด 10.9 ── */
  function ringScore(mm) { var v = 10.9 - Math.floor(Math.max(0, mm) / .25 + 1e-9) * .1; return v < 1 ? 0 : Math.round(v * 10) / 10; } // mm = ระยะศูนย์กระสุนถึงศูนย์เป้า
  /** รอบชิง 8 คน: ยิงครบช่วงแรกแล้วคัดคนคะแนนรวมต่ำสุดออกทีละคน เสมอที่ท้าย = ยิงตัดสิน */
  function shootFinal(n, first) {
    var s = { sport: 'shooting', tot: [], out: [], shots: 0, first: first, winner: null }; for (var i = 0; i < n; i++) s.tot.push(0);
    s.alive = function () { return s.tot.map(function (x, i) { return i; }).filter(function (i) { return s.out.indexOf(i) < 0; }); };
    s.round = function (v) { s.shots++; s.alive().forEach(function (i) { s.tot[i] = Math.round((s.tot[i] + v[i]) * 10) / 10; }); if (s.shots < s.first) return { drop: -1, tie: [] }; var a = s.alive(), lo = Math.min.apply(null, a.map(function (i) { return s.tot[i]; })), t = a.filter(function (i) { return s.tot[i] === lo; }); if (t.length > 1) return { drop: -1, tie: t }; return { drop: s.drop(t[0]), tie: [] }; };
    s.drop = function (i) { s.out.push(i); var a = s.alive(); if (a.length === 1) s.winner = a[0]; return i; };
    s.place = function (i) { var k = s.out.indexOf(i); return k < 0 ? 1 : s.tot.length - k; };
    return s;
  }

  /* ── ยกน้ำหนัก: 3 ครั้งต่อท่า ลดน้ำหนักที่ขอไม่ได้ กรรมการ 2 ใน 3 · เสียครบ 3 ครั้ง = ไม่มีผลรวม ── */
  function lifting() {
    var s = { sport: 'weightlifting', lift: 0, tries: [[], []], last: 0 };
    s.min = function () { var t = s.tries[s.lift], q = t[t.length - 1]; return q ? q.kg + (q.ok ? 1 : 0) : 1; };
    s.judge = function (lights) { return lights.filter(Boolean).length >= 2; };
    s.attempt = function (kg, ok) { if (kg < s.min()) return 'low'; var t = s.tries[s.lift]; t.push({ kg: kg, ok: !!ok }); if (t.length < 3) return 'next'; if (!s.best(s.lift)) return 'bomb'; if (s.lift === 0) { s.lift = 1; return 'jerk'; } return 'match'; };
    s.best = function (l) { return s.tries[l].reduce(function (m, x) { return x.ok ? Math.max(m, x.kg) : m; }, 0); };
    s.total = function () { return s.best(0) && s.best(1) ? s.best(0) + s.best(1) : 0; };
    return s;
  }

  /* ── มวยปล้ำฟรีสไตล์: ห่าง 10 = ชนะขาด · เสมอดูแต้มใหญ่กว่า แล้วดูแต้มสุดท้าย ── */
  var WRES = { out: 1, takedown: 2, reversal: 1, expose: 2, danger: 4, grand: 5 };
  function wrestling(gap) {
    var s = { sport: 'wrestling', pts: [0, 0], log: [[], []], last: -1, winner: null, by: '', gap: gap || 10 };
    s.score = function (i, k) { var v = WRES[k]; s.pts[i] += v; s.log[i].push(v); s.last = i; if (s.pts[i] - s.pts[other(i)] >= s.gap) { s.winner = i; s.by = 'sup'; return 'match'; } return v; };
    s.fall = function (i) { s.winner = i; s.by = 'fall'; return 'match'; };
    s.time = function () {
      s.by = 'pts'; if (s.pts[0] !== s.pts[1]) { s.winner = s.pts[0] > s.pts[1] ? 0 : 1; return 'match'; } s.by = 'crit';
      for (var v = 5; v > 0; v--) { var a = s.log[0].filter(function (x) { return x === v; }).length, b = s.log[1].filter(function (x) { return x === v; }).length; if (a !== b) { s.winner = a > b ? 0 : 1; return 'match'; } }
      s.winner = s.last; return 'match';
    };
    return s;
  }

  /* ── ยิมนาสติก: คะแนน = D + E(เริ่ม 10) − โทษ ── */
  var GYM = { small: .1, medium: .3, large: .5, fall: 1, line: .1 };
  function gymScore(d, faults, pen) { var e = Math.max(0, 10 - faults.reduce(function (a, k) { return a + GYM[k]; }, 0)); return { d: d, e: Math.round(e * 1000) / 1000, total: Math.round((d + e - (pen || 0)) * 1000) / 1000 }; }

  /* ── ลีลาศ: 4 ด้าน ด้านละ 1–10 รวมเต็ม 40 ── */
  var DANCE = ['TQ', 'MM', 'PS', 'CP'];
  function danceScore(c) { return Math.round(DANCE.reduce(function (a, k) { return a + Math.max(1, Math.min(10, c[k])); }, 0) * 100) / 100; }

  /* ── เบสบอล: 3 สไตรก์ 4 บอล 3 เอาต์ · เบส [1,2,3] ── */
  function baseball(innings) {
    var s = { sport: 'baseball', runs: [0, 0], inning: 1, half: 0, b: 0, k: 0, outs: 0, on: [0, 0, 0], winner: null, n: innings || 9 };
    var clear = function () { s.b = s.k = 0; }, end = function () { s.outs = 0; s.on = [0, 0, 0]; clear(); if (s.half === 0) { s.half = 1; if (s.inning >= s.n && s.runs[1] > s.runs[0]) { s.winner = 1; return 'match'; } return 'half'; } if (s.inning >= s.n && s.runs[0] !== s.runs[1]) { s.winner = s.runs[0] > s.runs[1] ? 0 : 1; return 'match'; } s.half = 0; s.inning++; if (s.inning > s.n) s.on = [0, 1, 0]; return 'half'; };
    var run = function (n) { s.runs[s.half] += n; return s.half === 1 && s.inning >= s.n && s.runs[1] > s.runs[0]; };
    s.out = function (n) { clear(); s.outs += n || 1; return s.outs >= 3 ? end() : 'out'; };
    s.strike = function () { s.k++; return s.k >= 3 ? s.out() : 'strike'; };
    s.foul = function () { if (s.k < 2) s.k++; return 'foul'; }; // ฟาวล์นับเป็นสไตรก์ได้ถึงสไตรก์ที่สอง
    s.ball = function () { s.b++; return s.b >= 4 ? s.walk() : 'ball'; };
    s.walk = function () { clear(); var r = 0; if (s.on[0]) { if (s.on[1]) { if (s.on[2]) r = 1; s.on[2] = 1; } s.on[1] = 1; } s.on[0] = 1; if (run(r)) { s.winner = 1; return 'match'; } return 'walk'; };
    s.hit = function (n) { clear(); var r = 0, on = [0, 0, 0]; for (var i = 2; i >= 0; i--) if (s.on[i]) { if (i + n >= 3) r++; else on[i + n] = 1; } if (n >= 4) r++; else on[n - 1] = 1; s.on = on; s.rbi = r; if (run(r)) { s.winner = 1; return 'match'; } return 'hit'; };
    return s;
  }

  return { tennis: tennis, rally: rally, RALLY: RALLY, COURT: COURT, inCourt: inCourt, serveIn: serveIn, shootout: shootout, HOOP: HOOP, shotValue: shotValue, basketball: basketball, boxing: boxing, THAI: THAI, TKD: TKD, taekwondo: taekwondo, holdScore: holdScore, judo: judo, BJJ: BJJ, bjj: bjj,
    UNDER: UNDER, swimStart: swimStart, swimUnder: swimUnder, sprintStart: sprintStart, longJump: longJump, groupTimes: groupTimes, golf: golf, golfName: golfName, ringScore: ringScore, shootFinal: shootFinal, lifting: lifting, WRES: WRES, wrestling: wrestling, GYM: GYM, gymScore: gymScore, DANCE: DANCE, danceScore: danceScore, baseball: baseball };
});
