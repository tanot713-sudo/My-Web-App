/* sport-play-fight.js — เกมต่อสู้: ยืนชก (มวยไทย มวยสากล เทควันโด) และจับทุ่ม (ยูโด BJJ)
   ท่าคู่ของการจับใช้ตาราง GRIPS เดียวกับคลิป · แต้มนับด้วย sport-rules.js */
import { Game, rnd, LV } from './sport-play.js';
import { T, REF, kitOf, lerp, clamp, smooth } from './sport-3d.js';
import { GRIPS } from './sport-clips-fight.js';
const SR = window.SportRules;

/* ท่า: r = ระยะไกลสุดที่ถึง · d = แรง · s = แรงที่เสีย · b = เป้าลำตัว */
const M = {
  boxing: [['jab', 'แย็บ', 'Jab', 1.12, 5, 7], ['cross', 'หมัดตรง', 'Cross', 1.12, 9, 12], ['hook', 'ฮุก', 'Hook', .96, 11, 15], ['upper', 'อัปเปอร์คัต', 'Uppercut', .86, 13, 17]],
  'muay-thai': [['cross', 'หมัด', 'Punch', 1.1, 7, 9], ['elbow', 'ศอก', 'Elbow', .82, 13, 15], ['knee', 'เข่า', 'Knee', .82, 13, 15, 1], ['round', 'เตะ', 'Kick', 1.3, 12, 16, 1], ['teep', 'ถีบ', 'Teep', 1.5, 6, 9, 1]],
  taekwondo: [['cross', 'หมัด', 'Punch', 1.05, 0, 8, 1], ['round', 'เตะตัว', 'Body kick', 1.32, 0, 12, 1], ['head', 'เตะหัว', 'Head kick', 1.3, 0, 18], ['spin', 'หมุนเตะ', 'Turning kick', 1.34, 0, 22, 1]]
};
const KEYS = ['KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyI'];

/* หมัดเด็ด (เฉพาะเกมที่มี duel): ง้างให้เห็นก่อน · แรงและแรงที่เสียเหมือนตาราง M */
const FIN = ['finish', 'หมัดเด็ด', 'Finisher', 1.16, 30, 8];

class Strike extends Game {
  constructor(...a) {
    super(...a); const s = this.sport; this.tkd = s === 'taekwondo'; this.r = this.tkd ? SR.taekwondo() : SR.boxing(3); this.mv = M[s]; this.gd = s === 'muay-thai' ? 'guardThai' : this.tkd ? 'stance' : 'guard'; this.lim = this.tkd ? 4 : 2.45;
    const who = (k, i) => s === 'boxing' ? Object.assign(kitOf(s, k, i), { face: i + 1 }) : k; this.me = this.man(who('a', 0), -.8, 0, 90, this.gd); this.ai = this.man(who('b', 1), .8, 0, -90, this.gd); this.ref = this.man(s === 'boxing' ? Object.assign({ hem: '#191a1e' }, REF) : REF, 0, -1.7, 0, 'idle'); this.F = [this.me, this.ai]; this.F.forEach((f, i) => { f.i = i; f.hp = 100; f.kd = 0; }); this.cx = 0; this.rn = 0; this.round();
  }
  board() { const r = this.r, t = Math.max(0, Math.ceil(this.clock || 0)), c = '0:' + (t < 10 ? '0' : '') + t; let l, q; if (this.tkd) { l = r.pts[0]; q = r.pts[1]; } else { const z = r.total(); l = z[0]; q = z[1]; } const bar = (f) => '<span class="bars"><i style="--p:' + (this.tkd ? f.st : f.hp) + '%"></i>' + (this.tkd ? '' : '<i class="st" style="--p:' + f.st + '%"></i>') + '</span>'; this.score(l, q, c, bar(this.me) + '<span>' + (this.tkd ? this.tx('ยก ', 'R') + this.rn + ' · ' + r.wins.join('–') : this.tx('ยก ', 'R') + this.rn + '/3') + '</span>' + bar(this.ai)); }
  btns() { this.buttons(this.mv.map((m, i) => ({ id: m[0], th: m[1], en: m[2], key: KEYS[i], main: i === (this.tkd ? 1 : 0) })).concat([{ id: 'guard', th: 'การ์ด', en: 'Guard', key: 'Space' }], this.sport === 'boxing' ? [{ id: 'slip', th: 'หลบ', en: 'Slip', key: 'KeyO' }] : [], [{ id: 'bk', th: 'ถอย', en: 'Back', icon: 'arrow-left', pos: 'left1' }, { id: 'fw', th: 'เข้า', en: 'Forward', icon: 'arrow-right', pos: 'left2' }], this.duel ? [this.powerDef('left3')] : [])); if (this.duel) this.powerBtn(); }
  round() {
    if (this.done) return; this.rn++; this.clock = this.tkd ? 30 : 40; this.F.forEach((f, i) => { Object.assign(f, { x: i ? .85 : -.85, z: 0, yaw: i ? -90 : 90, rest: this.gd, st: 100, vx: 0, vz: 0, stun: 0, open: 0, act: null, grd: false, slip: 0, air: 0, cb: 0, fr: 0 }); this.buf = null; f.hp = Math.min(100, f.hp + 25); f.q = []; f.to(this.gd, .2); }); this.nx = this.t + 1.6; this.ph = 'ready'; this.board(); this.btns(); this.dir = { bk: 0, fw: 0 };
    this.call('ยก ' + this.rn, 'Round ' + this.rn, '', 1.1); this.after(1.1, () => { this.ph = 'fight'; this.o.sound('bell'); this.call('ชก', 'Fight', '', .7); this.tip('fight', 'เข้าให้ถึงระยะแล้วกดอาวุธ เห็นวงแดงให้กดการ์ดค้าง', 'Step into range and strike. Hold guard on a red ring'); if (this.full(0)) this.powerTip(); });
  }
  press(id, d) {
    if (id === 'bk' || id === 'fw') { this.dir[id] = d ? 1 : 0; return; } if (this.ph === 'count' && d && this.cn === this.me) { this.cp++; this.cue([this.stage.w / 2, this.stage.h * .5], 1 - this.cp / this.need, null, 'hot'); return; } if (this.ph !== 'fight') return;
    if (id === 'guard') { if (this.duel) { if (d) this.me.gt = this.t - (this.me.gu0 || -9) < .28 ? -9 : this.t; else this.me.gu0 = this.t; } this.me.grd = d; return; } if (id === 'slip') { if (d && !this.me.act && this.t > (this.me.ls || 0)) { this.me.slip = this.t + .42; this.me.ls = this.t + .75; this.me.to('slip', .1); this.after(.4, () => { if (!this.me.act) this.me.to(this.gd, .16); }); } return; } if (this.duel) { if (d) this.want1(id === 'power' ? FIN : this.mv.find((m) => m[0] === id)); return; } if (d) this.go(this.me, this.mv.find((m) => m[0] === id));
  }
  /* ── คอมโบ การ์ดเป๊ะ หมัดเด็ด (มวยสากล) ── */
  /** กดระหว่างออกหมัด: จำไว้หนึ่งหมัดแล้วออกทันทีที่ว่าง (ดู step) · ตอนเซไม่จำ ไม่งั้นหมัดที่กดรัวจะสวนทันทีที่หายเซและตัดคอมโบคู่ชกทุกครั้ง */
  get finisher() { return FIN; }
  want1(m) { const a = this.me; if (m === FIN && !this.full(0)) return; if (a.act) this.buf = { m, t: this.t + .6 }; else this.go(a, m); }
  powerTip() { this.tip('power', 'เกจเต็มแล้ว กดหมัดเด็ดตอนคู่ชกพลาดหรือเซ', 'Meter full. Throw the finisher when they miss or stagger'); }
  /** เริ่มง้างหมัดเด็ด: เสียเกจทันที · คู่แข่งที่ว่างอยู่มีสิทธิ์อ่านออก */
  windup(f, o) {
    const my = !f.i; this.spend(f.i); this.o.sound('charge'); this.slow(.4, .45); this.call(my ? 'หมัดเด็ด' : 'หมัดเด็ดคู่แข่ง', my ? 'Finisher' : 'Rival finisher', my ? 'ok' : 'bad', .5); if (!my || o.act || o.stun > this.t || this.tl) return;
    const q = Math.random(), a = LV(this.lv, .12, .2, .28); if (q < a) { o.fr = this.t + 1; o.grd = true; o.gu = this.t + 1; } else if (q < a + LV(this.lv, .22, .32, .42)) { o.grd = true; o.gu = this.t + 1; }
  }
  /** ป้ายคำเด้งอยู่ข้างไหล่ด้านนอก ไม่บังหัวและไม่ไปซ้อนป้ายคะแนนบนจอเตี้ย */
  pop(v, s, k) { if (this.duel) { v = v.clone(); v.x += v.x < (this.me.x + this.ai.x) / 2 ? -.5 : .5; v.y -= .5; if (this.tl && this.tl.m === FIN) v.x = this.me.x - .5; } super.pop(v, s, k); }
  /** หมัดไม่เข้าเป้าเต็มๆ · คืน true = จบแล้ว ไม่ต้องคิดแรง */
  parry(f, o, m) {
    const my = !f.i, at = o.headTop().add(new T.Vector3(0, .25, 0)), fin = m === FIN; const kd = my ? 'bad' : 'ok';
    if (o.slip > this.t) { f.cb = 0; this.pop(at, this.tx('หลบได้', 'Slipped'), kd); this.gain(o.i, 12); o.ctr = this.t + 1.1; if (fin) f.stun = this.t + .55; return true; }
    if (!o.grd || o.act) return false; f.cb = 0; const v = o.headTop().lerp(f.headTop(), .4); v.y -= .16;
    if (o.i ? fin && o.fr > this.t : this.t - o.gt <= .18) { this.pop(at, this.tx('การ์ดเป๊ะ!', 'Perfect guard!'), kd); this.gain(o.i, 18); o.ctr = this.t + 1.1; f.q = []; f.act = null; f.to('hurt', .1); f.stun = this.t + (fin ? .8 : .55); this.after(.4, () => { if (this.ph === 'fight' && !f.act) f.to(this.gd, .2); }); this.o.sound('block'); this.o.sound('perfect'); this.impact(fin ? 2 : 1, v, kd); return true; }
    this.o.sound('block'); this.pop(at, this.tx('บังได้', 'Blocked'), kd); o.hp = Math.max(1, o.hp - m[4] * (fin ? .4 : .15)); f.stun = this.t + (fin ? .4 : .12); if (fin) this.impact(1, v, ''); return true;
  }
  /** เข้าเป้า: นับคอมโบ เติมเกจ และแรงปะทะตามน้ำหนักหมัด */
  clean(f, o, m, ctr) {
    f.cb = this.t < (f.ct || 0) ? f.cb + 1 : 1; f.ct = this.t + 1.5; o.cb = 0; if (!o.i) this.buf = null; const fin = m === FIN, v = o.headTop().lerp(f.headTop(), .18); v.y -= .14; if (!fin) this.gain(f.i, (4 + 3 * Math.min(f.cb - 1, 3) + (ctr ? 7 : 0)) * (f.i ? LV(this.lv, 1.3, 1.7, 2) : 1)); this.impact(fin ? 3 : ctr || m[4] > 10 ? 2 : 1, v, f.i ? 'bad' : 'ok');
    return fin ? this.tx('เข้าเต็ม!', 'Flush!') : f.cb > 1 ? this.tx('คอมโบ', 'Combo') + ' ×' + f.cb : ctr ? this.tx('สวน', 'Counter') : this.tx('เข้าเป้า', 'Clean');
  }
  tap() { if (this.ph === 'count') this.press('x', true); } space(d) { if (this.ph === 'count') this.press('x', d); }
  gap() { return this.ai.x - this.me.x; }
  go(f, m) {
    if (f.act || f.stun > this.t || f.st < m[5] * .6) return; const o = this.F[1 - f.i], tired = f.st < 25; f.st = Math.max(0, f.st - m[5]); f.act = m; f.grd = false; this.o.sound('whoosh'); if (m === FIN) this.windup(f, o); else if (o === this.ai && !o.act && o.stun < this.t && Math.random() < LV(this.lv, .24, .4, .54) + (this.duel ? Math.min(f.cb * .12, .36) : 0)) { o.grd = true; o.gu = this.t + .55; }
    f.play(m[0], () => { f.act = null; f.open = this.t + .22; }); f.rate = tired ? .75 : 1; f.onHit = () => this.land(f, o, m, tired); f.open = this.t + 2;
  }
  land(f, o, m, tired) {
    if (this.ph !== 'fight') return; const g = this.gap(), my = f === this.me; if (g > m[3]) { if (my) this.pop(new T.Vector3(f.x + .5, 1.9, 0), this.tx('ไม่ถึง', 'Short'), ''); if (this.duel) { f.cb = 0; if (m === FIN) f.stun = this.t + .4; } return; } if (this.duel && this.parry(f, o, m)) return; if (o.slip > this.t) { this.pop(o.headTop().add(new T.Vector3(0, .25, 0)), this.tx('หลบได้', 'Slipped'), my ? 'bad' : 'ok'); o.ctr = this.t + 1.1; return; }
    if (o.grd && !o.act && !(m[0] === 'teep' && !this.tkd)) { this.o.sound('block'); this.pop(o.headTop().add(new T.Vector3(0, .25, 0)), this.tx('บังได้', 'Blocked'), my ? 'bad' : 'ok'); o.hp = Math.max(1, o.hp - m[4] * .15); f.stun = this.t + .12; return; }
    const ctr = f.ctr > this.t || (o.act && o.open > this.t); f.ctr = 0; let k = m[4] * (tired ? .6 : 1) * (ctr && m !== FIN ? 1.5 : 1) * (my ? 1 : LV(this.lv, .7, .95, 1.15)); this.o.sound(/cross|jab|hook|upper|elbow/.test(m[0]) || m === FIN ? 'punch' : 'kickhit'); const tag = this.duel && this.clean(f, o, m, ctr); if (!this.o.reduce && !this.duel) this.stage.shake = .02 + k * .003; o.q = []; o.act = null; o.to(m[6] ? 'hurtBody' : 'hurt', .08); o.stun = this.t + (m[0] === 'teep' ? .35 : m === FIN ? .6 : .22); this.after(m === FIN ? .5 : .24, () => { if (this.ph === 'fight' && !o.act) o.to(this.gd, .2); }); o.x += (my ? 1 : -1) * (m[0] === 'teep' ? .42 : m === FIN ? .3 : .09); const at = o.headTop().add(new T.Vector3(0, .28, 0));
    if (this.tkd) { const hd = m[0] === 'spin' && ctr, mv = hd ? 'spinHead' : m[0], e = this.r.hit(f.i, mv); this.pop(at, '+' + SR.TKD[mv], my ? 'ok' : 'bad'); const nm = { cross: ['หมัดเข้าเกราะ', 'Punch to the trunk'], round: ['เตะลำตัว', 'Trunk kick'], head: ['เตะศีรษะ', 'Head kick'], spin: ['หมุนตัวเตะลำตัว', 'Turning trunk kick'], spinHead: ['หมุนตัวเตะศีรษะ', 'Turning head kick'] }[mv]; this.call(nm[0] + ' ' + SR.TKD[mv] + ' แต้ม', nm[1] + ': ' + SR.TKD[mv], my ? 'ok' : 'bad', 1.1); if (e === 'gap') { this.after(.5, () => this.end('ห่าง 15 แต้ม จบยก', '15-point gap ends the round')); this.ph = 'dead'; } this.board(); return; }
    o.hp -= k * .7; this.r.hit(f.i, this.sport === 'muay-thai' ? SR.THAI[m[0]] : 1); this.pop(at, tag || (ctr ? this.tx('สวน', 'Counter') : this.tx('เข้าเป้า', 'Clean')), my ? 'ok' : 'bad'); if (o.hp <= 0) this.down(o); this.board();
  }
  down(o) {
    this.ph = 'count'; this.buf = null; this.cue(null); o.hp = 0; o.act = null; o.to('down', .5); o.rest = 'down'; o.kd++; this.o.sound('thud'); const f = this.F[1 - o.i]; f.goal = { x: f.x + (f.i ? 1.2 : -1.2) * .8, z: -.6, v: 1.4 }; f.act = null; f.rest = this.gd; const k = this.r.down(o.i); this.cn = o; this.cp = 0; this.need = 7 + o.kd * 5 + LV(this.lv, 0, 2, 4); this.ref.goal = { x: o.x + .5, z: -.9, v: 2, yaw: 10 };
    if (k === 'tko') { this.after(1, () => { this.ref.rest = 'arms'; this.o.sound('bell'); this.over_(o.i, 'ล้มครบ 3 ครั้งในยก: ทีเคโอ', 'Three knockdowns in a round: TKO'); }); return; } if (o === this.me) this.tip('up', 'แตะรัวๆ เพื่อลุก', 'Tap fast to get up'); const up = o === this.ai ? (Math.random() < [.85, .5, .2][Math.min(2, o.kd - 1)] ? Math.floor(rnd(5, 9)) : 99) : 0;
    const tick = (n) => { if (this.ph !== 'count') return; if (n > 10) { this.r.ko(o.i); this.ref.rest = 'arms'; this.o.sound('bell'); this.over_(o.i, 'นับครบ 10: น็อก', 'Counted out: knockout'); return; } this.call(String(n), String(n), 'bad', .8); this.o.sound('tick'); this.ref.rest = n % 2 ? 'pointUp' : 'idle'; const ok = o === this.me ? this.cp >= this.need : n >= up; if (ok && n >= 8) { this.tip(null); this.cue(null); o.hp = 48 - o.kd * 6; o.rest = this.gd; o.to(this.gd, .6); this.call('ลุกทัน นับถึง 8 ชกต่อ', 'Up at eight: fight on', '', 1.2); this.after(1, () => { this.ref.rest = 'idle'; this.ref.goal = { x: 0, z: -1.7, v: 2, yaw: 0 }; this.F.forEach((q) => { q.goal = { x: q.i ? .85 : -.85, z: 0, v: 2 }; }); this.after(.9, () => { this.ph = 'fight'; this.nx = this.t + 1; }); }); return; } this.after(.72, () => tick(n + 1)); }; this.after(.8, () => tick(1));
  }
  over_(loser, th, en) { this.ph = 'dead'; const w = loser === 1; this.r.winner = 1 - loser; this.call(th, en, w ? 'ok' : 'bad', 3); this.F[1 - loser].rest = 'cheer'; if (w) this.o.sound('cheer'); this.finish(w, this.tx(th.split(': ').pop(), en.split(': ').pop())); }
  end(th, en) {
    this.ph = 'dead'; this.cue(null); this.o.sound('bell'); this.F.forEach((f) => { f.act = null; f.grd = false; f.vx = 0; }); const k = this.r.bell(); this.board(); if (this.tkd) { const w = this.r.last === 0; this.call((th ? th + ' · ' : '') + (w ? 'ชนะยก' : 'แพ้ยก'), (en ? en + ' · ' : '') + (w ? 'Round won' : 'Round lost'), w ? 'ok' : 'bad', 2.2); }
    else { const c = this.r.cards[this.r.cards.length - 1]; this.call('จบยก ' + c[0] + ' – ' + c[1], 'Round ' + c[0] + ' – ' + c[1], c[0] > c[1] ? 'ok' : c[0] < c[1] ? 'bad' : '', 2.2); }
    if (k === 'match') { const w = this.r.winner, m = w === 0; if (w >= 0) this.F[w].rest = 'cheer'; this.after(1.5, () => this.call(w < 0 ? 'เสมอ' : m ? 'ชนะคะแนน' : 'แพ้คะแนน', w < 0 ? 'Draw' : m ? 'You win on points' : 'You lose on points', m ? 'ok' : w < 0 ? '' : 'bad', 3)); this.finish(w < 0 ? null : m, this.tkd ? this.r.wins.join(' – ') : this.r.total().join(' – ')); return; } this.after(2.4, () => this.round());
  }
  step(dt) {
    const me = this.me, ai = this.ai, live = this.ph === 'fight';
    if (live) {
      if (this.buf) { if (this.t > this.buf.t) this.buf = null; else if (!me.act && me.stun <= this.t) { const m = this.buf.m; this.buf = null; this.go(me, m); } } this.clock -= dt; const ax = this.keys, g = this.gap(), mv = (this.dir.fw || ax.r ? 1 : 0) - (this.dir.bk || ax.l ? 1 : 0); me.vx = me.act || me.stun > this.t ? 0 : mv * (me.grd ? .7 : 1.5); if (g < .62) { const p = (.62 - g) / 2; me.x -= p; ai.x += p; } this.brain(dt, g);
      this.F.forEach((f) => { if (!f.act) f.st = Math.min(100, f.st + dt * (f.grd ? 11 : 19)); const w = f.grd ? 'cover' : this.gd; if (f.rest !== w) f.rest = w; if (f === ai && f.grd && this.t > (f.gu || 0)) f.grd = false; });
      if (this.tkd) this.F.forEach((f) => { if (Math.abs(f.x) > this.lim) { const e = this.r.gamjeom(f.i); this.o.sound('whistle'); this.call('ออกนอกเขต คัมจอม อีกฝ่ายได้ 1', 'Out of the area: gam-jeom, 1 to them', f === me ? 'bad' : 'ok', 1.8); this.ph = 'break'; this.board(); this.F.forEach((q) => { q.act = null; q.vx = 0; }); this.after(1.2, () => { if (e !== 'point') { this.end(e === 'gap' ? 'ห่าง 15 แต้ม จบยก' : 'คัมจอมครบ 5', e === 'gap' ? '15-point gap' : 'Five gam-jeom'); return; } me.x = -.85; ai.x = .85; this.ph = 'fight'; this.nx = this.t + 1; }); } });
      else this.F.forEach((f) => { f.x = clamp(f.x, -this.lim, this.lim); }); if (this.gap() < .6) { if (me.x <= -this.lim + .01) ai.x = me.x + .62; else me.x = ai.x - .62; }
      if (this.clock <= 0 && this.ph === 'fight') this.end(); else if (this.t > (this.bt || 0)) { this.bt = this.t + .12; this.board(); }
    } else if (!me.goal) { me.vx = 0; if (!ai.goal) ai.vx = 0; }
    if (me.face) this.moods(dt); this.stepMen(dt); const m = (me.x + ai.x) / 2, g = Math.max(1.2, this.gap()); this.cx = lerp(this.cx, m, 1 - Math.exp(-dt * 5)); this.stage.aim([this.cx, 1.55, 3.15 + g * .55], [this.cx, .98, 0]);
  }
  /** สีหน้าตามเหตุการณ์ (มวยสากล): ล้ม/โดนชก = เจ็บ · ชนะ = ดีใจ · ง้างและชก = ออกแรงตามน้ำหนักหมัด */
  moods(dt) {
    this.F.forEach((f, i) => { const c = f.face, m = f.act || (f === this.ai && this.tl && this.tl.m); if (f.rest === 'down') c.want('hurt', 1, .3); else if (f.rest === 'cheer') c.want('happy', 1); else if (f.pose === 'hurt' && !f.act) c.want('hurt', .95, .4); else if (m) c.want('effort', m === FIN ? 1 : .45 + m[4] * .025, .12); else c.want(''); c.step(dt, this.o.reduce, this.F[1 - i].face.blinking); });
  }
  brain(dt, g) {
    const a = this.ai, me = this.me; a.vx = 0; if (a.stun > this.t) { if (this.tl) { this.tl = null; this.cue(null); } return; } if (a.act && !this.tl) return; if (this.tl) { const k = (this.tl.t - this.t) / this.tl.d; const at = a.headTop().add(new T.Vector3(-.1, .1, 0)); if (this.duel) at.set(a.x + .12, 1.02, 0); this.cue(at, Math.max(0, k) * (this.tl.m === FIN ? .8 : 1.4), null, this.tl.m === FIN ? 'danger big' : 'danger'); if (this.tl.m === FIN) this.tip('block', 'วงแดงใหญ่คือหมัดเด็ด กดการ์ดก่อนวงหดถึงกลาง หรือกดหลบ', 'The big red ring is a finisher. Guard just before it closes, or slip'); if (this.tl.go) { if (k <= 0 || !a.act) { this.tl = null; this.cue(null); } } else if (this.tl.t - this.t <= a.hitTime(this.tl.m[0])) { const m = this.tl.m; this.tl.go = 1; this.go(a, m); if (!a.act) { this.tl = null; this.cue(null); } this.nx = this.t + rnd(...LV(this.lv, [1.1, 2.1], [.75, 1.5], [.45, 1.05])); if (Math.random() < LV(this.lv, .1, .3, .45)) this.nx = this.t + .5; } return; }
    const w = this.duel && this.full(1) ? FIN : this.want || (this.want = this.mv[Math.floor(Math.random() * this.mv.length)]), far = w[3] - .1; if (g > far) a.vx = -LV(this.lv, .9, 1.15, 1.35); else if (g < .7 && w[3] > 1.2) a.vx = .9; if (me.open > this.t + 1 && g < 1 && Math.random() < dt) a.vx = 1.2; if (this.t > this.nx && g <= far && a.st > 25) { const d = (w === FIN ? LV(this.lv, .5, .4, .32) : LV(this.lv, .5, .38, .28)) + a.hitTime(w[0]); this.tl = { t: this.t + d, d, m: w }; this.want = null; if (w === FIN) this.duel.pop = null; }
  }
}

/* ═════════ จับทุ่ม: อ่านแรงเขา แล้วปัดตามทิศที่เขาเสียหลัก ═════════ */
const DIR = { r: 0, d: 90, l: 180, u: 270 };
export class Grapple extends Game {
  constructor(...a) { super(...a); this.me = this.man('a', 0, -1.1, 0, 'ready'); this.ai = this.man('b', 0, 1.1, 180, 'ready'); this.ref = this.man(REF, -2.3, 0, 90, 'idle'); this.pr = [this.me, this.ai]; this.tw = []; this.evN = 0; this.ev = null; this.clock = this.sport === 'judo' ? 80 : 100; this.cz = [3.5, 1.5, .1, 0, .85, 0]; this.camTo = this.cz.slice(); this.begin(); }
  /** top ทำบทแรกของตาราง GRIPS, bot บทที่สอง */
  pose(top, bot, g, d) { [top, bot].forEach((m, i) => { const q = GRIPS[g][i]; let y = q[3]; while (y - m.yaw > 180) y -= 360; while (y - m.yaw < -180) y += 360; m.goal = null; m.vx = m.vz = 0; m.to(q[0], d); m.rest = q[0]; m.tw = { t0: this.t, d, a: [m.x, m.z, m.yaw, m.air], b: [q[1], q[2], y, q[4]] }; }); const low = /mount|side|hold|knee|back|armbar|guard|sweep|turtle/i.test(g); this.camTo = low ? [2.7, 1.55, -.5, 0, .45, .05] : [3.4, 1.5, .1, 0, .85, 0]; }
  seq(list) { let k = 0; list.forEach((q) => { this.after(k, () => this.pose(q[0], q[1], q[2], q[3])); k += q[3] + .03; }); return k; }
  /** เปิดช่องให้ปัด: dir ที่ถูก, win วินาที, ผลเมื่อถูก/พลาด */
  ask(dir, win, cls, ok, no, v) { this.ev = { dir, t0: this.t, win, cls, ok, no, v: v || new T.Vector3(0, 1.5, .1) }; }
  answer(d) { const e = this.ev; if (!e) return; const q = clamp(1.25 - (this.t - e.t0) / e.win, 0, 1); this.ev = null; this.cue(null); if (e.dir === 'tap' || d === e.dir) e.ok(q); else e.no('ผิดทิศ', 'Wrong way'); }
  swipe(dx, dy) { this.answer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'); } tap() { if (this.ev && this.ev.dir === 'tap') this.answer('tap'); } arrow(k, d) { if (d) this.answer(k); } space(d) { if (d) this.tap(); }
  baseStep(dt) {
    const e = this.ev; if (e) { const k = 1 - (this.t - e.t0) / e.win; this.cue(e.v, k * 1.3, e.dir === 'tap' ? null : DIR[e.dir], e.cls + (e.dir === 'tap' && k < .45 ? ' hot' : '')); if (k <= 0) { this.ev = null; this.cue(null); e.no('ช้าไป', 'Too slow'); } }
    this.pr.forEach((m) => { const w = m.tw; if (w) { const u = smooth((this.t - w.t0) / w.d); m.x = lerp(w.a[0], w.b[0], u); m.z = lerp(w.a[1], w.b[1], u); m.yaw = lerp(w.a[2], w.b[2], u); m.air = lerp(w.a[3], w.b[3], u); if (u >= 1) m.tw = null; } }); this.stepMen(dt); const k = 1 - Math.exp(-dt * 3.5); this.cz.forEach((v, i) => { this.cz[i] = lerp(v, this.camTo[i], k); }); this.stage.aim(this.cz.slice(0, 3), this.cz.slice(3));
  }
}

class Judo extends Grapple {
  begin() { this.r = SR.judo(); this.idle = [0, 0]; this.stand('ฮาจิเมะ เริ่ม', 'Hajime: begin'); }
  board() { const r = this.r, s = (i) => '<span class="jd">' + ['ippon', 'waza', 'yuko'].map((k) => '<i>' + r[k][i] + '</i>').join('') + '<em>' + '<u></u>'.repeat(r.shido[i]) + '</em></span>', t = Math.max(0, Math.ceil(this.clock)); this.score(r.ippon[0] ? 100 : r.waza[0] * 10 + r.yuko[0], r.ippon[1] ? 100 : r.waza[1] * 10 + r.yuko[1], r.golden ? this.tx('โกลเดน', 'Golden') : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), s(0) + s(1)); }
  stand(th, en) { if (this.done) return; this.ph = 'dead'; this.ev = null; this.cue(null); this.pose(this.me, this.ai, 'apart', .6); this.board(); if (th) this.call(th, en, '', 1); this.after(.9, () => { this.pose(this.me, this.ai, 'grip', .5); this.after(.6, () => { this.ph = 'grip'; this.nx = this.t + rnd(.5, 1.3); }); }); }
  step(dt) {
    if (this.ph === 'grip') { this.clock -= this.r.golden ? 0 : dt; if (this.clock <= 0 && !this.r.golden && !this.ev) { const k = this.r.time(); if (k === 'golden') { this.o.sound('whistle'); this.call('หมดเวลาเสมอ โกลเดนสกอร์: ใครได้ก่อนชนะ', 'Golden score: next score wins', '', 2); this.nx = this.t + 2; } else this.win(); this.board(); } else if (!this.ev && this.t > this.nx) this.event(); if (Math.ceil(this.clock) !== this.cs) { this.cs = Math.ceil(this.clock); this.board(); } }
    if (this.ph === 'hold') this.holding(dt); this.baseStep(dt);
  }
  event() {
    const w = LV(this.lv, 1.25, .98, .78), fwd = Math.random() < .5, mine = Math.random() < LV(this.lv, .66, .56, .48);
    if (mine) { const d = fwd ? 'r' : 'l'; this.pose(this.me, this.ai, fwd ? 'pull' : 'push', .3); this.me.to('grip', .2); this.me.rest = 'grip'; this.tip('kz', 'ปัดตามลูกศร ทางที่เขาเสียหลัก', 'Swipe with the arrow, the way they are falling'); this.ask(d, w, 'go', (q) => { this.idle[0] = 0; this.enter(this.me, this.ai, fwd, q); }, (th, en) => { this.idle[0]++; this.pose(this.me, this.ai, 'grip', .3); if (this.idle[0] >= 3) { this.idle[0] = 0; this.shido(0, 'ไม่ออกท่า', 'passivity'); } else { this.call(th, en, '', .8); this.nx = this.t + rnd(.7, 1.6); } }); }
    else { const d = fwd ? 'l' : 'r'; this.pose(this.ai, this.me, 'grip', .01); this.mirror(); this.tip('df', 'วงแดง: ปัดสวนตามลูกศรเพื่อทรงตัว', 'Red ring: swipe with the arrow to keep your balance'); this.me.to(fwd ? 'offBal' : 'offBack', .25); this.ask(d, w * .95, 'danger', () => { this.me.to('grip', .2); this.call('ทรงตัวได้', 'Balance kept', 'ok', .9); this.o.sound('tap'); this.nx = this.t + rnd(.6, 1.5); if (++this.idle[1] >= 6) { this.idle[1] = 0; this.shido(1, 'บุกไม่จริง', 'false attack'); } }, () => { this.tip(null); this.throw_(this.ai, this.me, fwd, rnd(.28, LV(this.lv, .72, .86, 1))); }); }
  }
  /* ตำแหน่งยืนเดิม: เราอยู่ -z เสมอ */
  mirror() { this.me.x = this.ai.x = 0; this.me.z = -.42; this.ai.z = .42; this.me.yaw = 0; this.ai.yaw = 180; this.me.tw = this.ai.tw = null; }
  enter(a, b, fwd, q) {
    this.call('คุซูชิ', 'Kuzushi', '', .7); this.o.sound('whoosh'); this.pose(a, b, fwd ? 'hipIn' : 'push', .32); const w = LV(this.lv, .95, .75, .6); this.tip('tk', 'แตะตอนวงหดถึงกลาง', 'Tap when the ring closes'); const T1 = this.t; this.ask('tap', w, 'go', () => { const k = Math.abs((this.t - T1) / w - .78); const p = clamp(1.15 - k * 2.2, 0, 1); this.call('สึคุริ', 'Tsukuri', '', .5); this.tip(null); this.throw_(a, b, fwd, q * .4 + p * .6 - rnd(0, LV(this.lv, .1, .28, .4))); }, () => { this.call('เข้าท่าไม่ทัน', 'Lost the entry', 'bad', 1); this.pose(this.me, this.ai, 'grip', .4); this.nx = this.t + 1.4; });
  }
  throw_(a, b, fwd, q) {
    this.ph = 'throw'; const my = a === this.me; if (q < .24) { this.pose(this.me, this.ai, 'grip', .4); this.call('ทุ่มไม่ขึ้น', 'No throw', '', 1); this.ph = 'grip'; this.nx = this.t + 1.2; return; } const s = q >= .82 ? 'ippon' : q >= .52 ? 'waza' : 'yuko'; const d = fwd ? this.seq([[a, b, 'hipIn', .22], [a, b, 'hipUp', .28], [a, b, 'hipLand', .26]]) : this.seq([[a, b, 'reap', .25], [a, b, s === 'yuko' ? 'side90' : 'reapLand', .34]]);
    this.after(d, () => { this.o.sound('thud'); if (!this.o.reduce) this.stage.shake = .05; const k = this.r.score(my ? 0 : 1, s), N = { ippon: ['อิปปง: ลงเต็มหลัง', 'Ippon: flat on the back'], waza: ['วาซาอาริ: เกือบเต็มหลัง', 'Waza-ari: almost flat'], yuko: ['ยูโกะ: ลงด้านข้าง', 'Yuko: landed on the side'] }[s]; this.board(); this.o.sound(my ? 'cheer' : 'net'); this.call(k === 'match' && this.r.by === 'awasete' ? 'วาซาอาริสองครั้ง = อิปปง' : N[0], k === 'match' && this.r.by === 'awasete' ? 'Two waza-ari make ippon' : N[1], my ? 'ok' : 'bad', 1.7); if (k === 'match') { this.win(); return; } this.after(1.3, () => this.pin(a, b)); });
  }
  pin(a, b) { this.pose(a, b, 'hold', .7); this.pa = a; this.ht = 0; this.hs = ''; this.after(.8, () => { this.ph = 'hold'; this.call('โอซาเอโกมิ เริ่มนับ', 'Osaekomi: hold on', '', 1); this.nx = this.t + .5; this.esc = 0; }); }
  holding(dt) {
    const my = this.pa === this.me; this.ht += dt * 2.2; const s = Math.floor(this.ht); if (s !== this.lh) { this.lh = s; this.call(s + this.tx(' วิ', ' s'), s + ' s', my ? 'ok' : 'bad', .7); } if (this.ht >= 20) { this.endHold(true); return; }
    if (!this.ev && this.t > this.nx) { const d = ['l', 'r', 'u', 'd'][Math.floor(Math.random() * 4)], w = LV(this.lv, 1.1, .9, .74); this.tip(my ? 'hd' : 'es', my ? 'ปัดตามทางที่เขาดิ้นเพื่อกดไว้' : 'ปัดตามลูกศรให้ครบเพื่อหลุด', my ? 'Swipe the way they squirm to keep the pin' : 'Follow the arrows to escape'); this.ask(d, w, my ? 'go' : 'danger', () => { this.o.sound('tap'); this.nx = this.t + rnd(.35, 1); if (!my && ++this.esc >= LV(this.lv, 2, 3, 4)) this.endHold(false); }, () => { this.nx = this.t + .4; if (my) this.endHold(false); }, new T.Vector3(0, .9, 0)); }
  }
  endHold(full) { const i = this.pa === this.me ? 0 : 1, s = SR.holdScore(full ? 20 : this.ht); this.ev = null; this.cue(null); this.ph = 'dead'; this.tip(null); this.o.sound('whistle'); const n = Math.floor(this.ht), k = s ? this.r.score(i, s) : '', nm = { ippon: ['อิปปง', 'ippon'], waza: ['วาซาอาริ', 'waza-ari'], yuko: ['ยูโกะ', 'yuko'] }[s]; this.call(s ? 'กดได้ ' + n + ' วินาที: ' + nm[0] : 'หลุดก่อน 5 วินาที ไม่ได้แต้ม', s ? 'Held ' + n + ' s: ' + nm[1] : 'Escaped before 5 s: no score', s ? (i ? 'bad' : 'ok') : '', 1.9); this.board(); if (k === 'match') { this.win(); return; } this.after(1.9, () => this.stand()); }
  shido(i, th, en) { this.o.sound('whistle'); this.ref.rest = 'point'; this.after(1.4, () => { this.ref.rest = 'idle'; }); const k = this.r.penalty(i); this.board(); this.ph = 'dead'; this.call(k === 'match' ? 'ชิโดครบ 3: แพ้ฟาวล์' : 'ชิโด: ' + th, k === 'match' ? 'Third shido: hansoku-make' : 'Shido: ' + en, i ? 'ok' : 'bad', 2); if (k === 'match') { this.win(); return; } this.after(1.8, () => { this.ph = 'grip'; this.nx = this.t + .8; }); }
  win() { this.ph = 'dead'; const w = this.r.winner === 0, B = { ippon: ['อิปปง', 'Ippon'], awasete: ['อิปปง', 'Ippon'], golden: ['โกลเดนสกอร์', 'Golden score'], hansoku: ['ชิโดครบ 3', 'Hansoku-make'], pts: ['คะแนน', 'Points'] }[this.r.by]; this.finish(w, this.tx(B[0], B[1])); }
}

/* ลำดับตำแหน่งของ BJJ จากต่ำไปสูง */
const LAD = { stand: { up: 'guardIn', k: 'takedown', th: 'เทกดาวน์', en: 'Takedown' }, guardIn: { up: 'side', k: 'pass', th: 'ผ่านการ์ด', en: 'Guard pass' }, side: { up: 'knee', k: 'knee', th: 'เข่ากดท้อง', en: 'Knee on belly' }, knee: { up: 'mount', k: 'mount', th: 'คร่อม', en: 'Mount' }, mount: { up: 'back', k: 'back', th: 'คุมหลัง', en: 'Back control' }, back: null };
const SUB = { side: 5, knee: 5, mount: 4, back: 3, guardIn: 5 };
class Bjj extends Grapple {
  begin() { this.r = SR.bjj(); this.pos = 'stand'; this.top = this.me; this.got = {}; this.call('เริ่ม', 'Fight', '', 1); this.pose(this.me, this.ai, 'grip', .8); this.ph = 'dead'; this.after(1, () => { this.ph = 'roll'; this.nx = this.t + .6; }); this.board(); }
  board() { const t = Math.max(0, Math.ceil(this.clock)); this.score(this.r.pts[0], this.r.pts[1], Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), '<span>' + this.tx({ stand: 'ยืน', guardIn: 'การ์ด', side: 'คุมข้าง', knee: 'เข่ากดท้อง', mount: 'คร่อม', back: 'คุมหลัง' }[this.pos], { stand: 'Standing', guardIn: 'Guard', side: 'Side control', knee: 'Knee on belly', mount: 'Mount', back: 'Back' }[this.pos]) + '</span>'); const my = this.pos !== 'stand' && this.ph === 'roll' && (this.top === this.me || this.pos === 'guardIn'); this.buttons(my ? [{ id: 'sub', th: 'ล็อก', en: 'Submit', key: 'KeyF', main: 1 }] : []); }
  press(id, d) { if (id === 'sub' && d && this.ph === 'roll' && !this.sb) { this.ev = null; this.cue(null); this.lock(this.me); } }
  step(dt) { if (this.ph === 'roll') { this.clock -= dt; if (this.hold3) this.keep(); if (this.clock <= 0 && !this.ev && !this.sb) { this.fin(); } else if (!this.ev && !this.sb && this.t > this.nx) this.event(); if (Math.ceil(this.clock) !== this.cs) { this.cs = Math.ceil(this.clock); this.board(); } } this.baseStep(dt); }
  bot() { return this.top === this.me ? this.ai : this.me; }
  v() { return new T.Vector3(0, this.pos === 'stand' ? 1.5 : 1.05, 0); }
  event() {
    const w = LV(this.lv, 1.2, .95, .76), my = this.pos === 'stand' ? Math.random() < LV(this.lv, .66, .56, .48) : this.top === this.me ? Math.random() < LV(this.lv, .66, .56, .46) : Math.random() < LV(this.lv, .56, .46, .38), dir = ['l', 'r', 'u', 'd'][Math.floor(Math.random() * 4)]; const wait = () => { this.nx = this.t + rnd(.6, 1.5); };
    if (my) { this.tip('bj', 'ปัดตามลูกศรเพื่อเปลี่ยนตำแหน่ง', 'Swipe with the arrow to improve position'); this.ask(dir, w, 'go', () => { this.o.sound('whoosh'); if (this.pos === 'stand') { this.top = this.me; this.climb(); } else if (this.top === this.me) { if (LAD[this.pos]) this.climb(); else { this.nx = this.t + 1.5; this.o.sound('tick'); } } else this.escape(this.me); }, (th, en) => { this.call(th, en, '', .7); wait(); }, this.v()); }
    else { this.tip('bd', 'วงแดง: ปัดตามลูกศรเพื่อกันไว้', 'Red ring: swipe with the arrow to defend'); this.ask(dir, w * .95, 'danger', () => { this.o.sound('tap'); wait(); }, () => { if (this.pos === 'stand') { this.top = this.ai; this.climb(); } else if (this.top === this.ai) { if (LAD[this.pos] && Math.random() < .75) this.climb(); else this.lock(this.ai); } else if (this.pos === 'guardIn' && Math.random() < .2) this.lock(this.ai); else this.escape(this.ai); }, this.v()); }
  }
  climb() { const a = this.top, b = this.bot(), n = LAD[this.pos], my = a === this.me; this.nx = this.t + 9; if (this.pos === 'stand') { this.seq([[a, b, 'shoot', .35], [a, b, 'shootLand', .35], [a, b, 'guardIn', .5]]); this.after(.72, () => this.o.sound('thud')); } else if (n.up === 'back') this.seq([[a, b, 'turtle', .5], [a, b, 'back', .6]]); else this.pose(a, b, n.up, .6); this.pos = n.up; const d = n.k === 'takedown' ? 1.2 : n.up === 'back' ? 1.1 : .65; this.after(d, () => { this.call(n.th + ': ค้าง 3 วินาที', n.en + ': hold 3 s', '', 1.2); this.hold3 = { t: this.t, k: n.k, i: my ? 0 : 1, n }; this.nx = this.t + rnd(1.2, 1.9); this.board(); }); }
  keep() { const h = this.hold3; if (this.t - h.t < 3) return; this.hold3 = null; const p = this.r.score(h.i, h.k); this.o.sound(h.i ? 'net' : 'cheer'); this.call(h.n.th + ' +' + p, h.n.en + ' +' + p, h.i ? 'bad' : 'ok', 1.4); this.board(); }
  /** คนล่างหลุดหรือพลิกขึ้นบน */
  escape(who) {
    const my = who === this.me, was = this.hold3; if (was) { this.hold3 = null; this.r.adv[was.i]++; } const top = this.top, bot = who; if (this.pos === 'guardIn') { this.top = bot; this.pose(bot, top, 'sweep', .7); this.call('สวีป พลิกขึ้นบน', 'Sweep: up to the top', my ? 'ok' : 'bad', 1.2); this.after(.75, () => { this.pose(bot, top, 'guardIn', .5); this.hold3 = { t: this.t, k: 'sweep', i: my ? 0 : 1, n: { th: 'สวีป', en: 'Sweep' } }; this.board(); }); } else { this.pos = 'guardIn'; this.pose(top, bot, 'guardIn', .6); this.call(was ? 'หลุดก่อนครบ 3 วินาที ไม่ได้แต้ม' : 'ดึงกลับเข้าการ์ด', was ? 'Escaped before 3 s: no points' : 'Back to guard', my ? 'ok' : 'bad', 1.3); } this.nx = this.t + 1.9; this.board();
  }
  lock(who) {
    const my = who === this.me, o = my ? this.ai : this.me, need = my ? SUB[this.pos] + LV(this.lv, -1, 0, 1) : LV(this.lv, 2, 3, 3); this.sb = { n: 0 }; this.hold3 = null; this.nx = 1e9; this.call(my ? 'เข้าล็อก' : 'โดนล็อก', my ? 'Going for the lock' : 'Caught in a lock', my ? 'ok' : 'bad', 1); if (this.pos !== 'back') this.pose(who, o, 'armbar', .6); this.buttons([]); this.tip(my ? 'sb' : 'sd', my ? 'ปัดตามลูกศรให้ครบเพื่อล็อกสุด' : 'ปัดตามลูกศรให้ครบเพื่อแก้ล็อก', my ? 'Follow every arrow to finish' : 'Follow every arrow to escape');
    const next = () => this.ask(['l', 'r', 'u', 'd'][Math.floor(Math.random() * 4)], LV(this.lv, 1, .82, .68), my ? 'go' : 'danger', () => { this.o.sound('tick'); if (++this.sb.n >= need) { if (my) this.tap_(0); else this.out(o, who); } else this.after(.12, next); }, () => { if (my) this.out(o, who); else this.tap_(1); }, this.v()); this.after(.8, next);
  }
  out(free, held) { this.sb = null; this.tip(null); const top = this.top; this.pos = 'guardIn'; this.pose(top, top === free ? held : free, 'guardIn', .7); this.r.adv[held === this.me ? 0 : 1]++; this.call('หลุดล็อก เสียตำแหน่ง', 'Escaped the lock: position lost', free === this.me ? 'ok' : 'bad', 1.4); this.nx = this.t + 1.8; this.after(.1, () => this.board()); }
  tap_(i) { this.r.submit(i); this.ph = 'dead'; const l = i ? this.me : this.ai; if (this.pos !== 'back') l.to('tapped', .1); this.o.sound('tap'); this.call('ตบยอมแพ้: จบทันที', 'Tap: match over', i ? 'bad' : 'ok', 3); this.o.sound(i ? 'whistle' : 'cheer'); this.finish(!i, this.tx('ซับมิชชัน', 'Submission')); }
  fin() { this.ph = 'dead'; this.r.time(); const w = this.r.winner; this.o.sound('whistle'); this.call(w < 0 ? 'หมดเวลา เสมอ' : w ? 'หมดเวลา แพ้คะแนน' : 'หมดเวลา ชนะคะแนน', w < 0 ? 'Time: draw' : w ? 'Time: you lose on points' : 'Time: you win on points', w < 0 ? '' : w ? 'bad' : 'ok', 3); this.finish(w < 0 ? null : w === 0, this.r.pts.join(' – ')); }
}
export const GAMES = { boxing: Strike, 'muay-thai': Strike, taekwondo: Strike, judo: Judo, bjj: Bjj };
