/* sport-play-rally.js — เกมข้ามเน็ต: เทนนิส แบดมินตัน ปิงปอง (Rally) และวอลเลย์บอล 6 คน (Volley)
   ตัวเราวิ่งเข้าหาลูกเอง ผู้เล่นคุมจังหวะ ทิศ และความลึกด้วยการปัด · ลูกแตะเส้น/เสิร์ฟผิดช่อง/แตะเกิน 3 ตัดสินด้วย sport-rules.js */
import { Game, rnd, LV } from './sport-play.js';
import { T, makeBall, zone3d, ring3d, lerp, clamp } from './sport-3d.js';
const SR = window.SportRules, V = (a) => new T.Vector3(a[0], a[1], a[2]);

/* ลูกลอยเป็นช่วงๆ: แต่ละช่วงเป็นพาราโบลาจาก a ถึง b ใช้ T วินาที สูงเพิ่มกลางทาง h */
const at = (g, u) => [lerp(g.a[0], g.b[0], u), lerp(g.a[1], g.b[1], u) + 4 * u * (1 - u) * g.h, lerp(g.a[2], g.b[2], u)];
/** ความสูงเพิ่มที่น้อยที่สุดซึ่งพ้นเน็ต */
function overNet(a, b, net, m, hmin) { const u = (0 - a[2]) / (b[2] - a[2]); if (!(u > .02 && u < .98)) return hmin; return Math.max(hmin, (net + m - lerp(a[1], b[1], u)) / (4 * u * (1 - u))); }

const C = {
  tennis: { fov: 27, cam: [[0, 6.6, 26.5], [0, .75, 0]], me: 11.7, r: .05, y0: .055, run: 6.2, ai: [4.6, 5.6, 6.6], off: .75, up: 1.75, bounce: 1, bT: .95, bd: .3, bh: 1.15, win: [.32, .25, .2], v: { drive: 17, slice: 13, drop: 12, smash: 26, serve: 25 }, h: { drive: .55, slice: .25, drop: .9, smash: 0, serve: 0 }, near: 1.2 },
  badminton: { fov: 31, cam: [[0, 4.3, 14], [0, 1.25, 0]], me: 3.6, r: .03, y0: .04, run: 5, ai: [3.4, 4.2, 5], off: .75, up: 1.7, win: [.3, .24, .19], T: { clear: 1.55, drop: 1.05, smash: .55, drive: .72, serve: 1.25, net: .9 }, h: { clear: 2.6, drop: .25, smash: 0, drive: .1, serve: .9, net: .3 }, near: .9 },
  'table-tennis': { fov: 36, cam: [[0, 3.15, 4.5], [0, .78, .12]], me: 2.02, r: .02, y0: .79, run: 3.4, ai: [2.3, 2.8, 3.3], off: .42, up: 9, bounce: 1, bT: .62, bd: .66, bh: .3, win: [.26, .2, .16], T: { drive: .58, push: .78, smash: .36, serve: .62 }, h: { drive: .1, push: .2, smash: 0, serve: .12 }, near: .25 }
};

const COIL = ['racket', 'overTurn', 'overBack', 'foreBack', 'backBack'];
export class Rally extends Game {
  constructor(...a) {
    super(...a); const s = this.sport, c = this.c = C[s]; this.R = SR.COURT[s]; this.r = s === 'tennis' ? SR.tennis(2) : SR.rally(s, s === 'badminton' ? 7 : 11); this.stage.fov = c.fov; this.ball = makeBall({ tennis: 'tennis', badminton: 'shuttle' }[s] || 'tt'); this.w.add(this.ball);
    this.me = this.man('a', 0, c.me, 180, 'racket'); this.ai = this.man('b', 0, -c.me, 0, 'racket'); this.mk = ring3d(0, 0, s === 'table-tennis' ? .09 : .34, '#ffffff'); this.w.add(this.mk); this.mk.visible = false; this.cx = 0; this.faults = 0; this.serve();
  }
  board() { const r = this.r; this.score(r.label(0), r.label(1), '', this.sport === 'tennis' ? '<span>' + this.tx('เกม', 'Games') + ' ' + r.games[0] + '–' + r.games[1] + '</span>' : '<span>' + this.tx('ถึง ', 'To ') + r.to + '</span>'); this.$score.dataset.serve = r.server; }
  serve() {
    if (this.done) return; const s = this.sport, r = this.r, c = this.c, m = r.server === 0; this.srv = m ? this.me : this.ai; const rec = m ? this.ai : this.me, sz = m ? 1 : -1, side = this.side = s === 'table-tennis' ? 'R' : r.side(), sx = (side === 'R' ? 1 : -1) * sz; this.sh = null; this.ph = 'serve'; this.hits = 0; this.tossT = 0; this.mk.visible = false; this.board();
    const P = { tennis: [1.1, 12.05, 3.4, 12.2], badminton: [.75, 2.55, 1.2, 4], 'table-tennis': [.25, 1.95, 0, 2.05] }[s]; this.put(this.srv, sx * P[0], sz * P[1]); this.put(rec, -sx * P[2] , -sz * P[3]);
    if (this.zn) { this.zn.removeFromParent(); this.zn = null; } if (s !== 'table-tennis') { const w = this.R.w; this.zn = s === 'tennis' ? zone3d(0, -sz * .05, -sx * w, -sz * 6.4, '#ffd21f', .3) : zone3d(0, -sz * 1.98, -sx * w, -sz * 6.7, '#ffd21f', .3); this.w.add(this.zn); }
    if (m) { if (s === 'tennis') this.tip('toss', 'แตะเพื่อโยนลูก แล้วปัดขึ้นตอนลูกสูงสุด', 'Tap to toss, swipe up at the top'); else this.tip('serve', 'ปัดขึ้นเพื่อเสิร์ฟลงช่องสีเหลือง', s === 'badminton' ? 'Swipe up to serve into the yellow box' : 'Swipe up to serve'); if (s === 'table-tennis') this.tip('serve2', 'ปัดขึ้นเพื่อเสิร์ฟ', 'Swipe up to serve'); }
    else this.after(1.3, () => this.aiServe());
  }
  put(a, x, z) { a.goal = { x, z, v: 5 }; }
  /* ── อินพุต ── */
  swipeStart() { this.ts = this.t; } tap() { this.ts = this.t; this.swipe(0, -.28); } space(d) { if (!d) return; const k = this.keys; this.ts = this.t; this.swipe(((k.r || 0) - (k.l || 0)) * .2, k.d ? .14 : k.u ? -.4 : -.28); }
  swipe(dx, dy) {
    if (this.ph === 'serve' && this.srv === this.me) { this.myServe(dx, -dy); return; } const s = this.sh; if (this.ph !== 'play' || !s || s.by === this.me || s.sw || !s.c) return; const d = this.ts - s.c.t; if (d < -.6) return; if (d > this.c.win[this.lv] + .12) return; s.sw = { dx, up: -dy, d };
  }
  myServe(dx, L) {
    const s = this.sport, sx = this.side === 'R' ? 1 : -1; if (this.me.goal) return;
    if (s === 'tennis') { if (!this.tossT) { this.tossT = this.t; this.me.to('toss', .3); this.me.rest = 'toss'; this.after(.36, () => { if (this.tossT) { this.me.to('overBack', .3); this.me.rest = 'overBack'; } }); return; } const d = this.ts - this.tossT - .72; if (d < -.4) return; const q = clamp(1 - Math.abs(d) / (LV(this.lv, .34, .28, .22)), 0, 1); this.tossT = 0; this.ph = 'hit'; this.tip(null); this.hitIn(this.me, 'over', .07); this.me.rest = 'racket'; const e = 1 - q; this.after(.07, () => this.doServe(this.me, [-sx * 2.1 + dx * 9 + rnd(-1, 1) * e * 1.4, 0, -(4.7 + (L - .28) * 5 + rnd(-.2, 1) * e * 3.2)], q < .18 && d < 0)); return; }
    this.tip(null); this.srv = null; const lp = this.lv === 0 ? .7 : 1; this.hitIn(this.me, 'serveLow', .22, () => this.doServe(this.me, s === 'badminton' ? [-sx * 1.25 + dx * 5 * lp + rnd(-.1, .1), 0, -(1.6 + clamp(L, 0, .5) * 11.4)] : [clamp(dx * 2.6, -.8, .8), 0, -clamp(.35 + L * 2, .3, 1.5)], false));
  }
  aiServe() { const s = this.sport, sx = this.side === 'R' ? -1 : 1, go = () => { const bad = Math.random() < (s === 'tennis' ? (this.faults ? .05 : LV(this.lv, .3, .24, .18)) : .04), net = bad && Math.random() < .5; const t = s === 'tennis' ? [-sx * rnd(.7, 3.6), 0, bad ? rnd(6.8, 7.6) : rnd(4, 6)] : s === 'badminton' ? [-sx * rnd(.4, 2.2), 0, bad ? rnd(1.2, 1.8) : Math.random() < .5 ? rnd(2.2, 2.7) : rnd(5.6, 6.5)] : [rnd(-.55, .55), 0, bad ? 1.55 : rnd(.5, 1.15)]; this.doServe(this.ai, t, net); }; if (s === 'tennis') { this.ai.play('serve'); this.ai.onHit = go; } else { this.hitIn(this.ai, 'serveLow', .5, go); } }
  doServe(by, t, net) {
    this.ph = 'play'; this.srv = null; if (this.zn) { this.zn.removeFromParent(); this.zn = null; } const s = this.sport, h = by.toolHead(new T.Vector3()).toArray(); if (s === 'tennis') h[1] = Math.max(h[1], 2.5); if (s === 'badminton') h[1] = Math.min(h[1], 1.12); this.o.sound(s === 'tennis' ? 'hit' : 'tap'); this.isServe = true; this.launch(by, h, t, 'serve', net);
  }
  /* ── ตีลูกออกไป ── */
  /** o (เฉพาะไม้ตาย/เป๊ะ): { sup: ลูกไม้ตาย, T: เวลาลอย, k: ตัวคูณเวลา } */
  launch(by, from, to, kind, net, o) {
    const c = this.c, R = this.R, s = this.sport, sz = by === this.me ? 1 : -1, tt = s === 'table-tennis', serve = kind === 'serve', segs = []; const isIn = SR.inCourt(s, to[0], to[2], c.r); const good = serve ? SR.serveIn(s, this.side, sz, to[0], to[2], c.r) : isIn && to[2] * sz < 0; let a = from.slice(), t0 = this.t; const b = [to[0], tt && !isIn ? .03 : c.y0, to[2]];
    if (serve && tt) { const p = [lerp(a[0], b[0], .3), c.y0, sz * .85]; segs.push({ a, b: p, T: .24, h: .05, t0, own: 1 }); t0 += .24; a = p; }
    const D = Math.hypot(b[0] - a[0], b[2] - a[2]), T0 = (o && o.T) || (c.v ? D / c.v[kind] : c.T[kind]) * ((o && o.k) || 1); let h = overNet(a, b, R.net, kind === 'smash' ? .1 : .16, c.h[kind]); const let_ = serve && good && !net && s !== 'badminton' && Math.random() < .05;
    if (net) { const u = Math.abs(a[2]) / Math.abs(a[2] - b[2]); const n = [lerp(a[0], b[0], u), R.net - (tt ? .06 : rnd(.1, .3)), sz * .04]; segs.push({ a, b: n, T: T0 * u, h: .05, t0 }); segs.push({ a: n, b: [n[0], tt ? .79 : c.y0, sz * (tt ? .15 : .35)], T: .4, h: .02, t0: t0 + T0 * u, drop: 1 }); }
    else { if (let_) h = Math.max(.02, overNet(a, b, R.net, .03, 0)); segs.push({ a, b, T: T0, h, t0 }); }
    const sh = this.sh = { by, segs, i: 0, net, good, let: let_, serve, kind, to: b, out: !good && !net, sup: !!(o && o.sup) }; this.hits++; if (!net) this.plan(sh, sz); this.mk.visible = false; if (by === this.ai && !net && this.lv < 2) { this.mk.visible = true; this.mk.position.set(b[0], tt ? (isIn ? .772 : .03) : .025, b[2]); }
    const back = by === this.me ? this.me : this.ai; this.after(.35, () => { if (this.sh === sh) back.goal = { x: tt ? back.x * .4 : 0, z: sz * c.me, v: 4 }; });
  }
  /** จุดและเวลาที่ฝ่ายรับจะตี */
  plan(sh, sz) {
    const c = this.c, g = sh.segs[sh.segs.length - 1], rec = sh.by === this.me ? this.ai : this.me; let p, t;
    if (c.bounce) { const D = Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]), k = sh.kind === 'drop' ? .22 : c.bd, d = D * k, ux = (g.b[0] - g.a[0]) / D, uz = (g.b[2] - g.a[2]) / D, tt = this.sport === 'table-tennis', n = { a: g.b, b: [g.b[0] + ux * d * (tt ? 1.5 : 1), .055, g.b[2] + uz * d * (tt ? 1.5 : 1)], T: c.bT * (sh.kind === 'smash' ? .7 : sh.kind === 'drop' ? .85 : 1), h: c.bh * (sh.kind === 'drop' ? .7 : sh.kind === 'slice' ? .55 : 1), t0: g.t0 + g.T }; sh.next = n; let u = .58; if (tt) { const z = 1.37 + .28; for (u = .25; u < .75 && Math.abs(at(n, u)[2]) < z; u += .03); } p = at(n, u); t = n.t0 + n.T * u; }
    else { const hi = sh.kind === 'clear' || (sh.kind === 'serve' && Math.abs(g.b[2]) > 4.6), y = hi ? 2.45 : .95; let u = .97; for (; u > .5 && at(g, u)[1] < y; u -= .01); p = at(g, u); t = g.t0 + g.T * u; }
    const hi = p[1] > c.up, fwd = rec === this.me ? 1 : -1, fore = hi || (p[0] - rec.x) * fwd > -.15, x = p[0] - (hi ? .34 : fore ? c.off : -c.off) * fwd, z = p[2] + sz * -1 * (this.sport === 'table-tennis' ? .28 : .35); sh.c = { p, t, hi, fore, x, z: this.sport === 'table-tennis' ? -sz * Math.max(1.72, Math.abs(z)) : z };
    const far = Math.hypot(rec.x - x, rec.z - sh.c.z); if (this.duel && rec === this.ai) { if (sh.sup) sh.blk = Math.random() < Math.max(.08, LV(this.lv, .42, .58, .72) - far * .09); else sh.chg = this.full(1) && !sh.out && Math.random() < .75; }
    const go = () => { if (this.sh === sh && !sh.leave) rec.goal = { x: sh.c.x, z: sh.c.z, v: rec === this.me ? c.run : sh.blk ? 9 : c.ai[this.lv] }; }; if (rec === this.me) this.after(.12, go);
    else { sh.leave = sh.out && !c.bounce && Math.random() < .88; this.after(sh.blk ? .06 : LV(this.lv, .34, .24, .16), go); this.after(Math.max(.02, t - this.t - .02), () => this.aiHit(sh)); }
  }
  reach(a, c) { return Math.hypot(a.x - c.x, a.z - c.z) < this.c.near; }
  aiHit(sh) {
    if (this.sh !== sh || sh.leave || sh.dead || this.ph !== 'play') return; const c = sh.c, s = this.sport, w = this.R.w, l = this.R.l, a = this.ai, st = Math.hypot(a.x - c.x, a.z - c.z) / this.c.near; if (st > 1) return; const p = this.ball.position.toArray(); if (this.duel && (sh.sup || sh.chg)) { this.aiPower(sh, c, p); return; }
    const err = Math.random() < LV(this.lv, .13, .08, .045) + st * LV(this.lv, .26, .18, .12) + (sh.kind === 'smash' ? LV(this.lv, .3, .22, .15) : 0), away = -Math.sign(this.me.x || rnd(-1, 1)), x = (Math.random() < LV(this.lv, .4, .6, .75) ? away : -away) * rnd(.25, LV(this.lv, .6, .75, .88)) * w; let k, z;
    if (s === 'badminton') { const u = Math.random(); if (c.hi) { k = u < LV(this.lv, .18, .32, .42) ? 'smash' : u < .6 ? 'drop' : 'clear'; } else k = u < .3 ? 'net' : u < .5 ? 'drive' : 'clear'; z = { smash: rnd(3.6, 5.6), drop: rnd(1.4, 2.6), net: rnd(.7, 1.7), drive: rnd(3.5, 5.4), clear: rnd(5.4, 6.4) }[k]; }
    else if (s === 'tennis') { k = Math.random() < .1 ? 'drop' : Math.random() < .2 ? 'slice' : 'drive'; z = k === 'drop' ? rnd(3, 5) : rnd(7.4, 11.2); } else { k = Math.random() < .3 ? 'push' : 'drive'; z = rnd(.6, 1.22); }
    let net = false; const t = [x, 0, z]; if (err) { if (Math.random() < .5) net = true; else if (Math.random() < .5) t[2] = l + rnd(.12, .7) * (s === 'table-tennis' ? .4 : 1); else t[0] = Math.sign(x) * (w + rnd(.1, .6) * (s === 'table-tennis' ? .4 : 1)); } this.swing(a, c, s === 'table-tennis' && k === 'push' ? 'push' : null); this.sfx(k); this.isServe = false; if (this.duel && !err) this.gain(1, Math.random() < LV(this.lv, .22, .32, .42) ? 22 : 6); this.launch(a, p, t, k, net);
  }
  /* ── ไม้ตาย (แบดมินตัน) ── */
  /** คู่แข่งกันไม้ตายของเรา หรือปล่อยไม้ตายของเขา */
  aiPower(sh, c, p) {
    const a = this.ai, w = this.R.w; this.isServe = false; if (sh.sup) { this.swing(a, c); if (!sh.blk) return; this.call('คู่แข่งกันไม้ตายได้', 'Rival returns the power shot', 'bad', 1.2); this.gain(1, 15); this.impact(2, V(p), 'bad'); this.launch(a, p, [rnd(-.6, .6) * w, 0, rnd(3.4, 5.2)], 'clear'); return; }
    const T = LV(this.lv, .86, .76, .67), r = Math.min(1.9, this.c.run * (T - .3) * .8), s = this.me.x > w * .4 ? -1 : this.me.x < -w * .4 ? 1 : Math.random() < .5 ? -1 : 1; this.spend(1); this.call('ไม้ตายคู่แข่ง', 'Rival power shot', 'bad', 1.1); this.swing(a, c); this.sfx('smash'); this.impact(2, V(p), 'bad'); this.slow(.4, .4);
    this.launch(a, p, [clamp(this.me.x + s * rnd(.4, r), -w * .86, w * .86), 0, clamp(this.me.z + rnd(.5, 1.1), 3.4, 5.6)], c.hi ? 'smash' : 'drive', false, { sup: true, T });
  }
  press(id, d) { if (id !== 'power' || !d || !this.full(0) || this.duel.arm || this.done) return; this.duel.arm = true; this.o.sound('charge'); this.powerBtn(); this.powerTip(); }
  powerBtn() { if (this.done) return; this.buttons(this.full(0) ? [this.powerDef()] : []); super.powerBtn(); }
  powerTip() { if (this.duel.arm) this.tip('armed', 'ลูกถัดไปปัดตอนวงเป็นสีเขียว จะเป็นไม้ตาย', 'Swipe in the green on the next shot to unleash it'); else this.tip('power', 'เกจเต็มแล้ว กดปุ่มไม้ตาย แล้วตีลูกถัดไปให้ตรงจังหวะ', 'Meter full. Press Power, then time the next shot'); }
  /** ช่วงเป๊ะ (วินาที ก่อน/หลังจังหวะจริง) */
  perfect() { return LV(this.lv, .075, .06, .05); }
  /** ปัดกระชั้น = ตีจากท่าง้างที่รออยู่แล้ว (ข้ามท่าย่อยที่ไม่ทัน) · โดนลูกแล้ววงจบใช้ความเร็วปกติ */
  hitIn(a, move, d, f) { a.play(move); let h = a.hitTime(move); while (a.q.length > 1 && !a.q[0].hit && h > d * 1.7) h -= a.q.shift().d; a.rate = clamp(h / Math.max(.05, d), .35, 4); a.onHit = () => { a.rate = 0; if (f) f(); }; }
  /** หันตัวง้างรอตอนลูกใกล้ถึง */
  coil() {
    if (this.ph === 'serve' || this.tossT) return; const s = this.sh, c = s && this.ph === 'play' && !s.dead && !s.net && !s.leave && !s.used && s.c, d = c ? c.t - this.t : 9, r = s && (s.by === this.me ? this.ai : this.me);
    [this.me, this.ai].forEach((m) => { if (COIL.includes(m.rest)) m.rest = m === r && d < .55 && d > -.25 && this.reach(m, c) ? (c.hi ? (d < .16 ? 'overBack' : 'overTurn') : c.fore ? 'foreBack' : 'backBack') : 'racket'; });
  }
  swing(a, c, mv) { this.hitIn(a, mv || (c.hi ? 'over' : c.fore ? 'fore' : 'back'), .05); }
  sfx(k) { this.o.sound(k === 'smash' ? 'smash' : this.sport === 'tennis' ? 'hit' : 'tap'); }
  myHit(sh) {
    const s = sh.sw, c = sh.c, W = this.c.win[this.lv], sp = this.sport, w = this.R.w, l = this.R.l; sh.used = 1; if (!this.reach(this.me, c)) { if (this.duel) this.duel.run = 0; this.call('ไปไม่ถึงลูก', 'Out of reach', 'bad', 1); return; } const p = this.ball.position.toArray(), q = clamp(1 - Math.abs(s.d) / W, 0, 1), e = 1 - q, L = s.up; let k, z, net = false; const lim = LV(this.lv, .94, 1.03, 1.06), dep = clamp(L / .42, .1, lim);
    if (sp === 'badminton') { if (c.hi && L < -.03) { k = 'smash'; z = 5.2; } else if (L < .13) { k = c.hi ? 'drop' : 'net'; z = c.hi ? 2 : 1.3; } else if (!c.hi && L < .24) { k = 'drive'; z = 4.6; } else { k = 'clear'; z = 6.6 * Math.max(.78, dep); } if (!c.hi && L < -.03) { net = true; k = 'drive'; z = 4; } }
    else if (sp === 'tennis') { if (L < -.03) { k = p[1] > 1.7 ? 'smash' : 'slice'; z = 8; } else if (L < .11) { k = 'drop'; z = 4; } else { k = 'drive'; z = 5 + 7 * dep; } } else { k = L < -.03 ? 'push' : L > .4 ? 'smash' : 'drive'; z = k === 'push' ? .8 : .3 + 1.08 * dep; }
    let x = clamp(s.dx / .3, -lim * 1.02, lim * 1.02) * w * .98 + s.d / W * w * .22 * (c.fore ? 1 : -1) + rnd(-1, 1) * e * w * .16; z += rnd(-1, 1) * e * l * .08; if (Math.abs(s.d) > W) { net = s.d < 0; if (!net) z = l * 1.15; this.call(s.d < 0 ? 'ตีเร็วไป' : 'ตีช้าไป', s.d < 0 ? 'Too early' : 'Too late', 'bad', 1); } else if (!this.duel && (this.hits < 4 || q > .8)) this.pop(V(p).add(new T.Vector3(0, .35, 0)), q > .7 ? this.tx('จังหวะดี', 'Clean') : s.d < 0 ? this.tx('เร็วไปนิด', 'Early') : this.tx('ช้าไปนิด', 'Late'), q > .7 ? 'ok' : '');
    let ex; if (this.duel) { const r = this.judge(sh, c, p, k, q, net); net = r.net; ex = r.o; if (ex && ex.sup) { k = c.hi ? 'smash' : 'drive'; x = clamp(s.dx / .3, -.88, .88) * w; z = c.hi ? 5.1 : 4.8; } }
    this.tip(null); this.swing(this.me, c, sp === 'table-tennis' && k === 'push' ? 'push' : null); this.sfx(k); this.isServe = false; this.launch(this.me, p, [x, 0, -z], k, net, ex);
  }
  /** จังหวะของเรา: เป๊ะ/ดี/พลาด → เกจ แรงปะทะ และไม้ตายที่เตรียมไว้ · คืน { net, o: ตัวเลือกของ launch } */
  judge(sh, c, p, k, q, net) {
    const D = this.duel, d = sh.sw.d, a = Math.abs(d), P = this.perfect(), at = V(p), up = V(p).add(new T.Vector3(0, .35, 0)); let o = null;
    if (sh.sup) { if (a <= P * 1.8) { this.call('กันได้', 'Blocked', 'ok', 1.1); this.gain(0, 20); this.impact(2, at, 'ok'); } else { net = true; this.call('กันไม่อยู่', 'Too strong', 'bad', 1.1); } }
    const arm = D.arm; if (arm) { D.arm = false; this.spend(0); if (a <= P * 1.5) { net = false; o = { sup: true, T: c.hi ? .46 : .54 }; this.call('ไม้ตาย', 'Power shot', 'ok', 1.1); this.impact(3, at, 'ok'); this.slow(.35, .35); return { net, o }; } this.pop(up, this.tx('ไม้ตายหลุด', 'Power lost'), 'bad'); }
    if (a <= P && !net) { D.run++; if (!arm) this.gain(0, 18 + 5 * Math.min(D.run, 4)); this.pop(up, this.tx('เป๊ะ!', 'Perfect!') + (D.run > 1 ? ' ×' + D.run : ''), 'ok'); if (!sh.sup) this.impact(1, at, 'ok'); this.o.sound('perfect'); o = { k: .92 }; }
    else if (q > .6 && !net) { if (!arm) this.gain(0, 6); this.pop(up, this.tx('จังหวะดี', 'Clean'), ''); } else { D.run = 0; if (q > 0 && !net) this.pop(up, d < 0 ? this.tx('เร็วไปนิด', 'Early') : this.tx('ช้าไปนิด', 'Late'), ''); }
    return { net, o };
  }
  /** วงจังหวะของแบดมินตัน: หดถึงกลางตรงจังหวะจริง เขียว = ช่วงเป๊ะ เหลือง = ยังตีได้ แดงใหญ่ = ไม้ตายคู่แข่ง */
  ring(s, c, d, W) {
    const a = Math.abs(d), g = a <= this.perfect() * (s.sup ? 1.8 : this.duel.arm ? 1.5 : 1); this.cue(V(c.p), Math.max(0, d) * 1.75, null, g ? 'hot perf' : s.sup ? 'danger big' : a < W ? 'go' : '');
    if (s.sup) this.tip('block', 'ไม้ตายคู่แข่ง ปัดตอนวงเป็นสีเขียวเพื่อกัน', 'Rival power shot. Swipe in the green to block it'); else if (this.full(0)) this.powerTip(); else this.tip('hit', 'ปัดตอนวงหดถึงกลางเป็นสีเขียว ทิศที่ปัดคือทิศลูก', 'Swipe when the ring closes and turns green. Swipe direction aims the shot');
  }
  /** คู่แข่งเตรียมไม้ตาย: วงแดงที่ตัวเขาก่อนตี + ภาพช้า */
  warn(s) { const d = s.c.t - this.t; if (d < .7 && !s.cs) { s.cs = 1; this.o.sound('charge'); } if (d < .24 && s.cs === 1 && this.reach(this.ai, s.c)) { s.cs = 2; this.slow(.35, .4); } if (d < .7) this.cue(this.ai.headTop().add(new T.Vector3(0, .15, 0)), Math.max(0, d) * 1.75, null, 'danger big'); else this.cue(null); }
  /* ── ตัดสิน ── */
  point(w, th, en) { const s = this.sh; if (s) s.dead = 1; this.ph = 'dead'; this.faults = 0; const ok = w === 0, k = this.r.point(w); this.call(th, en, ok ? 'ok' : 'bad', 1.9); this.o.sound(ok ? 'cheer' : 'net'); this.board(); this.mk.visible = false; this.me.rest = 'racket'; this.wrap(k, w); }
  wrap(k, w) {
    const say = (th, en, kd) => this.after(1.5, () => this.call(th, en, kd || '', 1.5)); if (k === 'match') { const m = w === 0; this.after(1.1, () => { this.call(m ? 'ชนะการแข่งขัน' : 'แพ้การแข่งขัน', m ? 'You win the match' : 'You lose the match', m ? 'ok' : 'bad', 3); }); const r = this.r; this.finish(m, this.sport === 'tennis' ? r.games.join(' – ') : r.pts.join(' – ')); return; }
    let d = 2; if (k === 'game') { say(w ? 'เสียเกม' : 'ได้เกม', w ? 'Game, rival' : 'Game, you', w ? 'bad' : 'ok'); d = 3.2; } else if (k === 'deuce') { say('ดิวซ์ ต้องนำ 2 แต้ม', 'Deuce: win by two'); d = 3.2; } else if (k === 'adv') { say(w ? 'คู่แข่งได้เปรียบ' : 'เราได้เปรียบ', w ? 'Advantage rival' : 'Advantage you'); d = 3; } else if (k === 'swap') { say('เปลี่ยนคนเสิร์ฟ', 'Service change'); d = 3; } this.after(d, () => this.serve());
  }
  fault(by, th, en) { const m = by === this.me ? 0 : 1; if (this.sport === 'tennis' && !this.faults) { this.sh.dead = 1; this.faults = 1; this.ph = 'dead'; this.call('ฟอลต์: ' + th + ' เสิร์ฟลูกสอง', 'Fault: ' + en + '. Second serve', m ? '' : 'bad', 1.9); this.after(2, () => { const f = this.faults; this.serve(); this.faults = f; }); return; } this.point(1 - m, this.sport === 'tennis' ? 'ดับเบิลฟอลต์' : 'เสิร์ฟเสีย: ' + th, this.sport === 'tennis' ? 'Double fault' : 'Service fault: ' + en); }
  landed(sh, g) {
    const by = sh.by, m = by === this.me ? 0 : 1; if (g.own) { this.o.sound('tap'); return; }
    if (sh.net && !g.drop) { this.o.sound('net'); return; } if (sh.net) { if (sh.serve) this.fault(by, 'ติดเน็ต', 'into the net'); else this.point(1 - m, 'ติดเน็ต', 'Into the net'); return; }
    if (!sh.b1) { sh.b1 = 1; if (this.sport !== 'badminton') this.o.sound('tap'); if (sh.let) { sh.dead = 1; this.ph = 'dead'; this.call('เล็ต ลูกโดนเน็ตแต่ลงช่อง เสิร์ฟใหม่', 'Let: clipped the net and landed in. Serve again', '', 2); this.after(2.1, () => { const f = this.faults; this.serve(); this.faults = f; }); return; }
      if (!sh.good) { if (sh.serve) { const x = SR.inCourt(this.sport, sh.to[0], sh.to[2], this.c.r); this.fault(by, this.sport === 'badminton' && x && Math.abs(sh.to[2]) < 1.98 ? 'ไม่ถึงเส้นเสิร์ฟสั้น' : x ? 'ไม่ลงช่องทแยง' : 'ออก', this.sport === 'badminton' && x && Math.abs(sh.to[2]) < 1.98 ? 'short of the line' : x ? 'wrong box' : 'out'); } else this.point(1 - m, 'ออก', 'Out'); return; }
      if (sh.next && !sh.dead) { sh.segs.push(sh.next); return; } this.point(m, sh.serve ? 'เสิร์ฟได้แต้ม' : 'ลงในเส้น', sh.serve ? 'Ace' : 'In'); return; }
    this.point(m, this.sport === 'tennis' ? 'เด้งสองครั้ง' : 'รับไม่ได้', this.sport === 'tennis' ? 'Double bounce' : 'Missed');
  }
  step(dt) {
    const b = this.ball, s = this.sh; if (s) { const g = s.segs[s.i], u = clamp((this.t - g.t0) / g.T, 0, 1), p = at(g, u); if (b.userData.shuttle && u < 1) { const q = at(g, Math.min(1, u + .02)), d = V(q).sub(V(p)); if (d.lengthSq() > 1e-7) b.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize()); } b.position.fromArray(p); if (u >= 1 && !s.end) { if (this.ph === 'play' && !s.dead) this.landed(s, g); if (this.sh === s) { if (s.i < s.segs.length - 1) s.i++; else s.end = 1; } } }
    else if (this.tossT) { const u = (this.t - this.tossT) / 1.44; if (u > 1) { this.tossT = 0; this.me.rest = 'racket'; this.call('โยนแล้วไม่ตี โยนใหม่ได้', 'Not struck: you may toss again', '', 1.2); } b.position.set(this.me.x + .12, 1.3 + 4 * u * (1 - u) * 1.75, this.me.z - .42); } else if (this.ph === 'serve') { const a = this.srv || this.me; a.hand('L', b.position); b.position.y += .05; }
    if (s && this.ph === 'play' && s.by === this.ai && s.c && !s.net && !s.dead) { const c = s.c, W = this.c.win[this.lv], d = c.t - this.t; if (s.sw && !s.used && this.t >= Math.max(c.t - .02, this.ts + .05)) this.myHit(s); else if (!s.sw && d > -W && d < .9 && this.duel) this.ring(s, c, d, W); else if (!s.sw && d > -W && d < .9) { this.cue(V(c.p), 1 + Math.max(-1, d) / .9 * 1.4, null, Math.abs(d) < W ? 'hot' : ''); this.tip('hit', 'ปัดตอนวงหดถึงกลาง ทิศที่ปัดคือทิศลูก', 'Swipe when the ring closes. Swipe direction aims the shot'); } else this.cue(null); } else if (s && s.chg && this.ph === 'play' && s.by === this.me && !s.dead && !s.net) this.warn(s); else if (this.tossT) { const d = .72 - (this.t - this.tossT); this.cue(new T.Vector3(this.me.x + .12, 3.05, this.me.z - .42), 1 + d / .72 * 1.4, null, Math.abs(d) < .2 ? 'hot' : ''); } else this.cue(null);
    this.coil(); this.stepMen(dt); this.cx = lerp(this.cx, this.me.x * (this.stage.w < this.stage.h ? .8 : .45), 1 - Math.exp(-dt * 3)); const c = this.c.cam; this.stage.aim([this.cx, c[0][1], c[0][2]], [this.cx * .6, c[1][1], c[1][2]]);
  }
}

/* ═════════ วอลเลย์บอล 6 ต่อ 6 ═════════ */
const Z = [[3, 7], [3, 2.1], [0, 2.1], [-3, 2.1], [-3, 7], [0, 7]], SET = [1.1, 1.3], NET = 2.43;
export class Volley extends Game {
  constructor(...a) {
    super(...a); this.stage.fov = 33; this.r = SR.rally('volleyball', 7); this.ball = makeBall('volleyball'); this.w.add(this.ball); this.T = [[], []]; for (let i = 0; i < 6; i++) { this.T[0].push(this.man('a', Z[i][0], Z[i][1], 180, 'ready')); this.T[1].push(this.man('b', -Z[i][0], -Z[i][1], 0, 'ready')); }
    this.mk = ring3d(0, 0, .4, '#ffffff'); this.w.add(this.mk); this.mk.visible = false; this.cx = 0; this.serve();
  }
  board() { this.score(this.r.label(0), this.r.label(1), this.n && this.ph === 'play' ? this.n + '/3' : '', '<span>' + this.tx('ถึง ', 'To ') + this.r.to + '</span>'); this.$score.dataset.serve = this.r.server; }
  home(s) { this.T[s].forEach((m, i) => { m.goal = { x: Z[i][0] * (s ? -1 : 1), z: Z[i][1] * (s ? -1 : 1), v: 4.2 }; m.rest = 'ready'; }); }
  serve() {
    if (this.done) return; const s = this.r.server; this.ph = 'serve'; this.f = null; this.n = 0; this.tossT = 0; this.home(0); this.home(1); this.sv = this.T[s][0]; this.sv.goal = { x: (s ? -1 : 1) * 2.6, z: (s ? -1 : 1) * 9.45, v: 4.6 }; this.sv.rest = 'idle'; this.mk.visible = false; this.board();
    if (!s) this.tip('toss', 'แตะเพื่อโยนลูก แล้วปัดขึ้นตอนลูกสูงสุด', 'Tap to toss, swipe up at the top'); else this.after(1.7, () => { this.sv.play('serve'); this.sv.onHit = () => { const bad = Math.random() < LV(this.lv, .14, .1, .07); this.o.sound('hit'); this.send(1, this.sv, [rnd(-3.6, 3.6), 0, bad ? rnd(9.3, 10) : rnd(4.5, 8.4)], 1.45, 'serve'); }; });
  }
  swipeStart() { this.ts = this.t; } tap() { this.ts = this.t; this.swipe(0, -.28); } space(d) { if (!d) return; const k = this.keys; this.ts = this.t; this.swipe(((k.r || 0) - (k.l || 0)) * .2, k.d ? -.06 : k.u ? -.4 : -.28); }
  swipe(dx, dy) {
    if (this.ph === 'serve' && this.r.server === 0) { if (this.sv.goal) return; if (!this.tossT) { this.tossT = this.t; this.sv.to('toss', .3); this.sv.rest = 'toss'; this.after(.36, () => { if (this.tossT) { this.sv.to('overBack', .3); this.sv.rest = 'overBack'; } }); return; } const d = this.ts - this.tossT - .72; if (d < -.4) return; const e = clamp(Math.abs(d) / .34, 0, 1); this.tossT = 0; this.ph = 'hit'; this.tip(null); this.hitIn(this.sv, 'over', .06); this.sv.rest = 'ready'; this.after(.06, () => { this.o.sound('hit'); this.send(0, this.sv, [clamp(dx / .3, -1.05, 1.05) * 4.2 + rnd(-1, 1) * e, 0, -(4.2 + clamp(-dy / .42, .1, LV(this.lv, .95, 1.03, 1.08)) * 4.6 + e * rnd(-.4, 1.2))], 1.35, 'serve', e > .85); }); return; }
    const f = this.f; if (this.ph !== 'play' || !f || f.to !== 0 || f.sw) return; const d = this.ts - f.ct; if (d < -.6 || d > .4) return; f.sw = { dx, up: -dy, d };
  }
  fl(a, b, T_, h) { return { a, b, T: T_, h, t0: this.t }; }
  /** ลูกข้ามเน็ตไปฝั่งตรงข้าม */
  send(s, m, to, T_, kind, net) {
    this.ph = 'play'; const a = kind === 'serve' ? [m.x, 2.75, m.z] : this.ball.position.toArray(), b = [to[0], .115, to[2] * (s && to[2] > 0 ? 1 : 1)], g = this.fl(a, b, T_, overNet(a, b, NET, .16, kind === 'spike' ? 0 : .6)); this.n = 0; this.lastSide = s; this.lastM = null; if (net) { const u = Math.abs(a[2]) / Math.abs(a[2] - b[2]); g.b = [lerp(a[0], b[0], u), 2.1, (s ? -1 : 1) * .15]; g.T = T_ * u; g.h = .1; g.net = 1; }
    g.from = s; g.to = 1 - s; g.out = !SR.inCourt('volleyball', b[0], b[2], .11); g.kind = kind; this.f = g; if (!net) this.assign(g, .95); this.mk.visible = false; if (s === 1 && !net && this.lv < 2) { this.mk.visible = true; this.mk.position.set(b[0], .025, b[2]); } this.board();
  }
  /** เลือกคนรับลูกช่วงนี้ (คนที่เพิ่งแตะห้ามแตะซ้ำ) */
  assign(g, y) {
    let u = .98; for (; u > .5 && at(g, u)[1] < y; u -= .01); g.cp = at(g, u); g.ct = g.t0 + g.T * u; const L = this.T[g.to].filter((m) => m !== this.lastM), sg = g.to ? -1 : 1; let best = null, bd = 99; L.forEach((m) => { const d = Math.hypot(m.x - g.cp[0], m.z - g.cp[2]); if (d < bd) { bd = d; best = m; } }); g.m = best; best.goal = { x: g.cp[0], z: g.cp[2] + sg * .28, v: g.to ? LV(this.lv, 3.8, 4.6, 5.4) : 5.6 }; best.rest = y > 2.5 ? 'spikeBack' : y > 1.6 ? 'set' : 'dig';
  }
  /** ส่งต่อในทีม */
  pass(s, to, T_, h, y) { const g = this.fl(this.ball.position.toArray(), [to[0], .115, to[1]], T_, h); this.lastM = this.f.m; g.from = g.to = s; g.kind = 'pass'; g.out = !SR.inCourt('volleyball', to[0], to[1], .11); this.f = g; this.assign(g, y); this.mk.visible = false; this.board(); }
  touch(g) {
    const s = g.to, m = g.m, sg = s ? -1 : 1, d = Math.hypot(m.x - g.cp[0], m.z - g.cp[2] - sg * .28); g.used = 1; if (s === 1) { if (g.out && this.n === 0 && Math.random() < .85) return; const miss = d > 1.15 || Math.random() < (g.kind === 'spike' ? LV(this.lv, .42, .3, .2) : LV(this.lv, .12, .07, .04)); if (miss) { if (d < 1.6 && g.kind === 'spike') this.call('รับไม่อยู่', 'Shanked', 'ok', 1); return; } } else if (d > 1.3) { this.call('ไปไม่ถึงลูก', 'Out of reach', 'bad', 1); return; }
    this.n++; this.o.sound('tap'); const q = s ? 1 : clamp(1 - Math.abs(g.sw.d) / LV(this.lv, .34, .27, .21), 0, 1), e = 1 - q; if (!s && q <= 0) { this.call(g.sw.d < 0 ? 'แตะเร็วไป' : 'แตะช้าไป', g.sw.d < 0 ? 'Too early' : 'Too late', 'bad', 1); m.play('dig'); this.lastM = m; const b = this.ball.position; this.f = Object.assign(this.fl(b.toArray(), [b.x + rnd(-4, 4), .115, b.z + rnd(1, 3)], .8, .8), { from: 0, to: 0, kind: 'shank', used: 1 }); return; }
    if (this.n === 1) { this.hitIn(m, 'dig', .05); m.rest = 'ready'; if (!s) this.pop(V(g.cp).add(new T.Vector3(0, .6, 0)), this.tx('รับ', 'Pass'), 'ok'); this.pass(s, [sg * SET[0] + rnd(-1, 1) * (e * 2.2 + (s ? .4 : .1)), sg * (SET[1] + e * rnd(0, 2.4))], 1.45, 2.9, 2.05); }
    else if (this.n === 2) { this.hitIn(m, 'set', .05); m.rest = 'ready'; const dx = s ? [-.2, 0, .2][Math.floor(Math.random() * 3)] : g.sw.dx, x = Math.abs(dx) < .05 ? 0 : Math.sign(dx) * 3.1; if (!s) this.pop(V(g.cp).add(new T.Vector3(0, .5, 0)), this.tx('เซ็ต', 'Set'), 'ok'); this.pass(s, [x * (s ? 1 : 1) + rnd(-.3, .3) * e, sg * (.95 + e * .7)], 1.35, 2.6, 2.95); const k = this.f; this.after(Math.max(.01, k.ct - this.t - .2), () => { if (this.f === k) { k.m.jt = this.t; this.block(1 - s, k); } }); }
    else this.attack(s, m, g, e);
  }
  block(s, k) { if (s === 0) return; const fr = [1, 2, 3].map((i) => this.T[s][i]), want = Math.random() < LV(this.lv, .4, .6, .75) ? k.cp[0] : -k.cp[0]; const b = fr.sort((p, q) => Math.abs(p.x - want) - Math.abs(q.x - want))[0]; b.goal = null; b.vx = b.vz = 0; b.x = clamp(want, b.x - 1.6, b.x + 1.6); b.z = -.55; b.jt = this.t; b.to('wall', .15); b.rest = 'wall'; this.bk = b; this.after(.75, () => { b.rest = 'ready'; }); }
  attack(s, m, g, e) {
    this.hitIn(m, 'over', .05); m.rest = 'ready'; this.o.sound('smash'); const a = this.ball.position.toArray(); if (s) { const bad = Math.random() < LV(this.lv, .2, .14, .09), net = bad && Math.random() < .5; this.send(1, m, [bad ? rnd(4.7, 5.6) * (Math.random() < .5 ? -1 : 1) : rnd(-3.9, 3.9), 0, rnd(3.6, 8.5)], LV(this.lv, 1.05, .9, .78), 'spike', net); return; }
    const w = g.sw, L = clamp(w.up / .42, .1, LV(this.lv, .94, 1.04, 1.08)), tip = w.up < .1, x = clamp(w.dx / .3, -1.05, 1.05) * 4.35 + rnd(-1, 1) * e * .8, z = tip ? 2 : 3 + L * 6, net = e > .88, u = a[2] / (a[2] + z), nx = lerp(a[0], x, u), b = this.bk; this.pop(V(g.cp).add(new T.Vector3(0, .5, 0)), this.tx(tip ? 'หยอด' : 'ตบ', tip ? 'Tip' : 'Spike'), 'ok');
    if (b && b.jt && !tip && Math.abs(b.x - nx) < .5 && Math.random() < LV(this.lv, .45, .6, .7)) { this.o.sound('hit'); this.call('โดนบล็อก', 'Blocked', 'bad', 1.4); this.f = Object.assign(this.fl(a, [nx, .115, 1.6], .55, .1), { from: 1, to: 0, kind: 'block', used: 1, own: 1 }); return; } this.send(0, m, [x, 0, -z], tip ? .95 : .55, 'spike', net);
  }
  land(g) {
    if (g.net) { this.o.sound('net'); this.pt(g.from ? 0 : 1, g.kind === 'serve' ? 'เสิร์ฟติดเน็ต' : 'ติดเน็ต', g.kind === 'serve' ? 'Serve into the net' : 'Into the net'); return; } this.o.sound('tap');
    if (g.from !== g.to) { if (g.own) this.pt(1, 'บอลลงฝั่งเรา', 'Down on our side'); else if (g.out) this.pt(g.to, g.kind === 'serve' ? 'เสิร์ฟออก' : 'ออก', g.kind === 'serve' ? 'Serve out' : 'Out'); else this.pt(g.from, g.kind === 'serve' ? 'เสิร์ฟได้แต้ม' : 'ลงในเส้น', g.kind === 'serve' ? 'Ace' : 'In'); }
    else this.pt(1 - g.to, 'บอลลงพื้น', 'Ball down');
  }
  pt(w, th, en) {
    this.ph = 'dead'; const k = this.r.point(w), ok = w === 0; this.call(th, en, ok ? 'ok' : 'bad', 1.9); this.o.sound(ok ? 'cheer' : 'net'); this.n = 0; this.board(); this.mk.visible = false; const my = this.T[w].filter((m) => !m.busy); my.forEach((m) => { m.goal = null; m.rest = 'cheer'; }); if (k === 'match') { this.after(1.1, () => this.call(ok ? 'ชนะเซต' : 'แพ้เซต', ok ? 'Set won' : 'Set lost', ok ? 'ok' : 'bad', 3)); this.finish(ok, this.r.pts.join(' – ')); return; }
    if (this.r.rot[w] && k !== 'point' && k !== 'deuce') { const t = this.T[w]; t.push(t.shift()); this.after(1.5, () => this.call(w ? 'คู่แข่งได้สิทธิ์เสิร์ฟ หมุนตำแหน่ง' : 'ได้สิทธิ์เสิร์ฟ หมุนตามเข็มหนึ่งตำแหน่ง', w ? 'Side-out: they rotate' : 'Side-out: rotate one spot clockwise', '', 1.8)); this.after(3, () => this.serve()); return; } this.after(2, () => this.serve());
  }
  step(dt) {
    const b = this.ball, g = this.f; if (g && this.ph !== 'serve' && this.ph !== 'hit') { const u = clamp((this.t - g.t0) / g.T, 0, 1); b.position.fromArray(at(g, u)); b.rotation.x += dt * 5; if (this.ph === 'play') { if (!g.net && !g.used && (g.to === 1 ? this.t >= g.ct : g.sw && this.t >= Math.max(g.ct, this.ts + .04))) this.touch(g); else if (u >= 1) this.land(g); } }
    else if (this.tossT) { const u = (this.t - this.tossT) / 1.44; if (u > 1) { this.tossT = 0; this.sv.rest = 'idle'; } b.position.set(this.sv.x + .1, 1.35 + 4 * u * (1 - u) * 1.75, this.sv.z - .4); } else if (this.sv && this.ph === 'serve') { this.sv.hand('L', b.position); b.position.y += .12; }
    const f = this.f; if (this.ph === 'play' && f && f.to === 0 && !f.used && !f.net && !f.sw && f.cp) { const d = f.ct - this.t; if (d < 1 && d > -.34) { this.cue(V(f.cp), 1 + d * 1.4, null, Math.abs(d) < .24 ? 'hot' : ''); this.tip('v' + this.n, ['ปัดหรือแตะตอนวงหดถึงกลางเพื่อรับ', 'ปัดซ้ายหรือขวาเพื่อเลือกคนตบ', 'ปัดไปทางที่จะตบ'][this.n] || '', ['Tap when the ring closes to pass', 'Swipe left or right to pick the spiker', 'Swipe where to spike'][this.n] || ''); } else this.cue(null); } else if (this.tossT) { const d = .72 - (this.t - this.tossT); this.cue(new T.Vector3(this.sv.x + .1, 3.1, this.sv.z - .4), 1 + d / .72 * 1.4, null, Math.abs(d) < .2 ? 'hot' : ''); } else { this.cue(null); if (this.ph === 'play') this.tip(null); }
    this.T.forEach((L) => L.forEach((m) => { if (m.jt) { const u = (this.t - m.jt) / .7; m.air = u < 1 ? 4 * u * (1 - u) * .55 : 0; if (u >= 1) m.jt = 0; } })); this.stepMen(dt); this.cx = lerp(this.cx, b.position.x * .3, 1 - Math.exp(-dt * 2)); this.stage.aim([this.cx, 6.4, 18.6], [this.cx * .7, 1.5, .8]);
  }
}
export const GAMES = { tennis: Rally, badminton: Rally, 'table-tennis': Rally, volleyball: Volley };
