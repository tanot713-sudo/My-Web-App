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

  return { tennis: tennis, rally: rally, RALLY: RALLY, COURT: COURT, inCourt: inCourt, serveIn: serveIn, shootout: shootout, HOOP: HOOP, shotValue: shotValue, basketball: basketball, boxing: boxing, THAI: THAI, TKD: TKD, taekwondo: taekwondo, holdScore: holdScore, judo: judo, BJJ: BJJ, bjj: bjj };
});
