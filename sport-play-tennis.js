/* sport-play-tennis.js — เกมเทนนิส: คันบังคับวิ่ง ปุ่มเลือกลูก 3 แบบ (ท็อปสปิน สไลซ์ ลูกโด่ง) กดค้าง = เล็งด้วยคันบังคับและเพิ่มแรง
   ตีเองเมื่อลูกมาถึงตัว ไม่มีจังหวะให้กด · วงบนสนามฝั่งตรงข้าม = ที่ที่ลูกจะตก เส้นทึบ = ลงแน่นอน เส้นประ = มีสิทธิ์ออก · แต้มและเส้นตัดสินด้วย sport-rules.js */
import { rnd } from './sport-play.js';
import { Rally } from './sport-play-rally.js';
import { T, zone3d, whoOf, lerp, clamp } from './sport-3d.js';
const SR = window.SportRules, W = 4.115, L = 11.885, BOX = 6.4, NET = .914, G = 9.8, R0 = .055;
const RUN = 5.9, REACH = 1.15, DIVE = 2.5, TOP = 2.65, AHEAD = .55, HOLD = .18, HELP = .45; // วิ่ง (ม./วิ), เอื้อมถึง, พุ่งถึง, ตีสูงสุด, จุดตีอยู่หน้าตัว (ม.), กดนานกว่านี้ = ค้าง (วิ), ระบบขยับตัวให้ได้ไม่เกินนี้ต่อลูก (ม.)
/* คู่แข่งตามระดับ: ความเร็ว โอกาสพลาด เล็งชิดเส้นแค่ไหน โอกาสหันหลอก เวลาก่อนออกตัว ความเร็วลูก เวลาลอยของลูกปิดเกมเมื่อเราตีลูกเบา พลาดเพิ่มต่อลูกในแรลลี่ยาว โอกาสตบลูกโด่ง ตีแรงเมื่อสุ่มเกินค่านี้ (atk น้อย = บุกบ่อย) */
const AI = [{ v: 3.9, err: .09, wide: .72, fake: 0, rt: .5, k: .86, kill: .78, tire: .015, over: .1, atk: .86 }, { v: 4.2, err: .04, wide: .8, fake: .15, rt: .44, k: 1.08, kill: .6, tire: .014, over: .35, atk: .83 }, { v: 4.6, err: .015, wide: .9, fake: .3, rt: .38, k: 1.25, kill: .54, tire: .016, over: .75, atk: .72 }];
/* การเด้ง: [แนวตั้ง, แนวราบ] */
const BOUNCE = { drop: [.55, .42], lob: [.72, .6], slice: [.56, .82] }, BASE = [.72, .74];
const BTN = [{ id: 'T', th: 'ท็อปสปิน', en: 'Topspin', key: 'KeyJ', main: 1, pos: 'tn-t' }, { id: 'S', th: 'สไลซ์', en: 'Slice', key: 'KeyK', pos: 'tn-s' }, { id: 'O', th: 'ลูกโด่ง', en: 'Lob', key: 'KeyL', pos: 'tn-o' }];

/** วงจุดตกบนพื้น: เส้นหนาเท่าเดิมทุกขนาด · set(…, ok) ok = เส้นทึบ ไม่ ok = เส้นประ */
function aimRing() {
  const N = 64, p = new Float32Array(N * 18), g = new T.BufferGeometry(), M = (o) => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }, o)), a = new T.BufferAttribute(p, 3); g.setAttribute('position', a);
  const line = new T.Mesh(g, M({})), fill = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), M({ opacity: .24 })), m = new T.Group(); line.frustumCulled = false; m.add(fill, line); m.visible = false;
  m.set = (x, z, r, w, ok, color) => { m.position.set(x, .03, z); fill.scale.setScalar(r); line.material.color.set(color); fill.material.color.set(color); fill.material.opacity = ok ? .24 : .5; for (let i = 0, k = 0; i < N; i++) { const q = !ok && i % 8 > 4 ? r : r + w, c0 = Math.cos(i / N * 2 * Math.PI), s0 = Math.sin(i / N * 2 * Math.PI), c1 = Math.cos((i + 1) / N * 2 * Math.PI), s1 = Math.sin((i + 1) / N * 2 * Math.PI); for (const [c, s, d] of [[c0, s0, r], [c0, s0, q], [c1, s1, r], [c1, s1, r], [c0, s0, q], [c1, s1, q]]) { p[k++] = c * d; p[k++] = 0; p[k++] = s * d; } } a.needsUpdate = true; m.visible = true; };
  return m;
}
/** ตำแหน่งลูกที่เวลา t (คิดจากสูตร ไม่สะสม จึงเหมือนกันทุกอัตราเฟรม) */
function pos(b, t) { let s = b.segs[0]; for (const q of b.segs) if (t >= q.t0) s = q; const u = Math.max(0, t - s.t0); return [s.p[0] + s.v[0] * u, Math.max(R0, s.p[1] + s.v[1] * u - .5 * G * u * u), s.p[2] + s.v[2] * u]; }

export class Tennis extends Rally {
  constructor(...a) {
    super(...a); this.useStick = true; this.root.classList.add('tn'); this.root.classList.toggle('tn-m', whoOf('tennis') === 'm'); this.buttons(BTN);
    const f = () => { this.stick.x = this.stick.y = 0; if (this.hold) this.press(this.hold, false); }; window.addEventListener('blur', f); this.un.push(() => window.removeEventListener('blur', f));
  }
  dispose() { this.root.classList.remove('tn', 'tn-m'); super.dispose(); }
  frame(dt) { if (this.slo > 0 && !this.paused) { this.slo -= dt; dt *= .25; } super.frame(dt); }
  /** ของที่ใช้ทั้งเกม สร้างตอนเสิร์ฟแรก (คลาสแม่เรียก serve() ก่อน constructor ของเราจบ) */
  init() {
    this.v = AI[this.lv]; this.hoop = aimRing(); this.w.add(this.hoop); this.aim = { x: 0, z: -8 }; this.stat = { shots: 0, safe: 0, safeOut: 0 };
    const g = new T.SphereGeometry(.07, 8, 6); this.tail = [...Array(9)].map((_, i) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, opacity: .42 * (1 - i / 9), depthWrite: false })); m.scale.setScalar(1 - i / 11); m.visible = false; this.w.add(m); return m; });
  }
  /* ── เสิร์ฟ ── */
  serve() {
    if (this.done) return; if (!this.hoop) this.init(); const r = this.r, m = r.server === 0, sz = m ? 1 : -1, side = this.side = r.side(), sx = (side === 'R' ? 1 : -1) * sz; this.box = -sx; this.srv = m ? this.me : this.ai; this.sh = null; this.soft = 0; this.ph = 'serve'; this.toss = null; this.go = 0; this.mk.visible = false; this.board(); this.clear();
    this.put(this.srv, sx * 1.1, sz * (L + .3)); this.put(m ? this.ai : this.me, -sx * 2.9, -sz * (L + .5)); [this.me, this.ai].forEach((a) => { a.rest = 'racket'; a.dive = 0; a.tg = null; a.fast = 0; a.air = 0; }); this.me.yaw = 180; this.ai.yaw = 0;
    if (this.zn) this.zn.removeFromParent(); this.zn = zone3d(0, -sz * .05, this.box * W, -sz * BOX, '#ffd21f', .3); this.w.add(this.zn);
    if (m) { this.aim = { x: this.box * 2.05, z: -4.3 }; this.tip('serve', 'กดปุ่มตีค้างไว้ โยกคันบังคับเลือกจุดในช่องสีเหลือง แล้วปล่อยเพื่อเสิร์ฟ', 'Hold a shot button, steer the circle inside the yellow box, then let go to serve'); }
    else { this.play1(); this.after(1.3, () => this.throwUp(this.ai, .92, () => { const v = this.v, second = this.faults, bad = Math.random() < (second ? .03 : v.err * 1.6); this.strike(this.ai, { x: this.box * rnd(.7, lerp(3, 3.8, v.wide)), z: bad ? rnd(6.8, 7.5) : rnd(4.4, 6) }, second ? .95 : .8 / v.k, 'serve'); })); }
  }
  play1() { this.tip('hit', 'โยกคันบังคับวิ่งไปหาลูก กดปุ่มเลือกลูกที่จะตี กดค้างไว้เพื่อเล็งและเพิ่มแรง ถ้าวงเป็นเส้นทึบ ลูกลงแน่นอน', 'Steer to run to the ball and press a button to choose the shot. Hold it to aim and add power. A solid circle always lands in'); }
  /** โยนลูกแล้วตีในอีก d วินาที */
  throwUp(a, d, f) { this.hitIn(a, 'serve', d); a.rest = 'racket'; this.toss = { a, t0: this.t, d }; this.after(d, () => { this.toss = null; f(); }); }
  top(a) { const k = a === this.me ? 1 : -1; return [a.x + .37 * k, 2.42, a.z - .2 * k]; }
  /* ── อินพุต ── */
  tap() { /* แตะสนามไม่มีผล */ } swipe() { /* " */ } swipeStart() { /* " */ } space(d) { this.act('T', d); }
  act(id, d) { if (!d) this.press(id, false); else super.act(id, d); } // ปล่อยปุ่มระหว่างพักเกมต้องนับด้วย ไม่งั้นค้าง
  press(id, d) {
    if (!d) { if (this.hold !== id) return; this.hold = null; if (this.mine()) this.go = 1; return; }
    if (this.done || this.toss || this.go || this.ph === 'dead' || (this.ph === 'serve' && this.srv === this.ai)) return;
    this.shot = this.hold = id; this.ht = this.t; this.pow = 0; this.steered = 0; this.sd = -(Math.sign(Math.abs(this.ai.x) > .3 ? this.ai.x : this.me.x) || 1); if (this.coming()) this.aim = { x: 0, z: -8 }; this.lit();
  }
  clear() { this.pow = 0; this.shot = this.hold = null; this.lit(); }
  lit() { this.$btns.querySelectorAll('[data-act]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.act === this.shot))); }
  mine() { return this.ph === 'serve' && this.srv === this.me && !this.toss; }
  coming() { return this.ph === 'play' && !!this.sh && this.sh.by === this.ai && !this.sh.dead; }
  held() { return !!this.hold && this.t - this.ht > HOLD; }
  /* ── วงจุดตก: กว้างขึ้นเมื่อวิ่งหรือเพิ่มแรง ── */
  spread() { const p = this.pow; if (this.ph === 'serve') return .45 + .6 * p; return .42 + (this.hold ? .6 : .95) * (this.me.fast || 0) + .6 * p + (this.shot === 'O' ? .15 : this.shot === 'S' ? -.06 : 0); }
  safe(r) { const a = this.aim; return this.ph === 'serve' ? a.x * this.box - r >= 0 && a.x * this.box + r <= W && -a.z + r <= BOX : Math.abs(a.x) + r <= W && -a.z + r <= L; }
  /** กดค้าง = คันบังคับชี้จุดตก · แตะ = เล็งที่ว่างให้ โดยทั้งวงอยู่ในเส้น */
  steer(dt, q) {
    const sv = this.ph === 'serve' && this.srv === this.me; if (!sv && !(this.coming() && this.shot)) { this.hoop.visible = false; return; } const r = this.spread(), on = this.held() && Math.hypot(q.x, q.y) > .2; let x, z;
    if (sv) { x = this.box * 2.05; z = -4.3; if (on) { x += q.x * 1.95; z += q.y * 1.9; } if (this.go) { x = this.aim.x; z = this.aim.z; } }
    else if (on) { x = q.x * (W - .15); z = -8 + q.y * (q.y < 0 ? 3.6 : 5.2); this.steered = 1; } else if (this.steered && !this.hold) { x = this.aim.x; z = this.aim.z; } else { x = this.sd * Math.min(W * .5, W - r - .1); z = -Math.min({ T: 8.8, S: 7.4, O: 9.8 }[this.shot], L - r - .1); }
    const k = 1 - Math.exp(-dt * 13); this.aim.x += (x - this.aim.x) * k; this.aim.z += (z - this.aim.z) * k; const ok = this.safe(r); this.hoop.set(this.aim.x, this.aim.z, r, (ok ? .09 : .17) + this.pow * .07, ok, ok ? (this.pow > .55 ? '#ffd21f' : '#ffffff') : '#ff5a36');
  }
  land(r) { const u = Math.random() * 2 * Math.PI, q = Math.sqrt(Math.random()) * r; this.stat.shots++; this.sure = this.safe(r); if (this.sure) this.stat.safe++; return { x: this.aim.x + Math.cos(u) * q, z: this.aim.z + Math.sin(u) * q }; }
  /* ── ลูก ── */
  strike(by, to, D, kind, weak) {
    const me = by === this.me, a = kind === 'serve' ? this.top(by) : pos(this.sh, this.t); a[1] = clamp(a[1], .35, TOP); let vy; for (; D < 4; D += .02) { vy = (R0 - a[1] + .5 * G * D * D) / D; const u = a[2] / (a[2] - to.z); if (u <= 0 || u >= 1) break; if (a[1] + vy * u * D - .5 * G * u * u * D * D > NET + .17) break; }
    const [ev, eh] = BOUNCE[kind] || BASE, v = [(to.x - a[0]) / D, vy, (to.z - a[2]) / D], up = (G * D - vy) * ev, d2 = 2 * up / G, p2 = [to.x + v[0] * eh * d2, R0, to.z + v[2] * eh * d2], t0 = this.t;
    const b = this.sh = { by, kind, weak, to, n: 0, sure: me && this.sure, late: me ? this.pow * .2 : 0, segs: [{ p: a, v, t0 }, { p: [to.x, R0, to.z], v: [v[0] * eh, up, v[2] * eh], t0: t0 + D }, { p: p2, v: [v[0] * eh * .7, up * .6, v[2] * eh * .7], t0: t0 + D + d2 }, { p: [p2[0] + v[0] * eh * .7 * up * 1.2 / G, R0, p2[2] + v[2] * eh * .7 * up * 1.2 / G], v: [0, 0, 0], t0: t0 + D + d2 + up * 1.2 / G }] }; this.sure = false; b.path = []; for (let t = 0; t < D + d2; t += .02) b.path.push([t0 + t, ...pos(b, t0 + t), t < D ? 0 : 1]);
    b.in = kind === 'serve' ? SR.serveIn('tennis', this.side, me ? 1 : -1, to.x, to.z, this.c.r) : SR.inCourt('tennis', to.x, to.z, this.c.r) && to.z * (me ? 1 : -1) < 0;
    const h = by.toolHead(new T.Vector3()).sub(new T.Vector3(...a)); b.off = h.length() < 1.1 ? h : null; this.ph = 'play'; this.hits = kind === 'serve' ? 1 : this.hits + 1; if (this.zn) { this.zn.removeFromParent(); this.zn = null; }
    const hot = kind === 'smash' || kind === 'heavy'; b.hot = hot; this.o.sound(hot ? 'smash' : 'hit'); if (hot && !this.o.reduce) this.stage.shake = Math.max(this.stage.shake, .07); this.tail.forEach((m) => { m.material.color.set(hot ? '#ffb020' : '#ffffff'); m.visible = false; });
    this.mk.visible = !me && this.lv < 2; this.mk.position.set(to.x, .025, to.z); this.plan(b);
  }
  /** จุดยืนที่ไม้ตรงลูก (โฟร์แฮนด์ แบ็คแฮนด์ เหนือหัว) */
  stand(a, x, y) { const k = a === this.me ? 1 : -1, d = (x - a.x) * k; return x - k * (y > 1.75 ? .37 : d > -.1 ? .88 : -.5); }
  move1(a, p) { return p[1] > 1.75 ? 'over' : (p[0] - a.x) * (a === this.me ? 1 : -1) > -.1 ? 'fore' : 'back'; }
  /** คู่แข่งหาจุดรับที่ไปทัน แล้วออกตัวหลังเวลาตอบสนอง (ลูกที่เราเพิ่มแรงทำให้ออกตัวช้าลง = late) */
  plan(b) {
    const o = this.ai, v = this.v, rt = v.rt + b.late; o.tg = null; if (b.by === o) { this.after(.45, () => { if (this.sh === b) o.tg = { x: o.x * .4, z: -L - .2, v: 3.2 }; }); return; }
    b.leave = !b.in && Math.random() < .85; if (b.leave) return; const ov = b.kind === 'lob' && Math.random() < v.over; let best = null, last = null; for (const p of b.path) { if (p[4]) last = p; if (p[2] > 2.5 || p[2] < .3 || p[3] > -.8 || (b.kind === 'serve' && !p[4])) continue; const need = Math.max(0, Math.hypot(p[1] - o.x, p[3] - o.z) - REACH * .8) / v.v + rt; if (p[0] - this.t < need) continue; const q = (p[4] ? 0 : 1.2) + Math.abs(p[2] - 1.05) + (p[3] > -9 && p[4] ? .15 : 0) - (ov && !p[4] && p[2] > 2.1 ? 3 : 0); if (!best || q < best.q) best = { q, p }; }
    const p = best ? best.p : last; if (!p) return; b.pt = p[0]; this.after(rt, () => { if (this.sh === b) o.tg = { x: this.stand(o, p[1], p[2]), z: p[3] - AHEAD, v: v.v }; });
  }
  choose(b) {
    const v = this.v, m = this.me, far = m.z < 7, away = -(Math.sign(m.x) || (Math.random() < .5 ? 1 : -1)), sd = Math.random() < .68 ? away : -away, u = Math.random(); let k = 'drive', z = rnd(8, 10.9), x = sd * rnd(.35, v.wide) * W * 1.05, D = 1.18 / v.k;
    if (far) { if (u < .45) { k = 'lob'; D = 2.1; z = rnd(8.8, 10.8); x = rnd(-2.4, 2.4); } else { x = sd * rnd(.6, .9) * W; D = 1 / v.k; } } else if (u < .13) { k = 'drop'; z = rnd(2.2, 3.6); D = 1.15; } else if (b.weak) { k = 'heavy'; x = away * rnd(.82, .96) * W; z = rnd(5, 7.6); D = v.kill; } else if (u > v.atk - .02 * this.long()) { k = 'heavy'; D = .92 / v.k; }
    return { k, x, z, D: k === 'lob' || k === 'drop' ? D : D * (1 - .024 * this.long()), tell: Math.random() < v.fake ? -Math.sign(x) : Math.sign(x) };
  }
  /** แรลลี่ยาวเกิน 5 ลูก: คู่แข่งตีแรงขึ้นและพลาดมากขึ้น แต้มจึงไม่ยืด */
  long() { return Math.min(12, Math.max(0, this.hits - 5)); }
  aiTurn() {
    const b = this.sh, o = this.ai; if (!b || b.by === o || this.ph !== 'play' || b.leave || !b.pt) return; const d = b.pt - this.t, c = b.pl || (b.pl = this.choose(b)), p = pos(b, b.pt), at = Math.hypot(p[0] - o.x, p[2] - o.z);
    if (d < .5) o.yaw = c.tell * 24; if (d < .13 && !b.sw && at < REACH * 1.6) { b.sw = 1; this.hitIn(o, this.move1(o, p), Math.max(.03, d)); } if (d > .005) return; b.pt = 0; this.after(.3, () => { o.yaw = 0; }); if (at > REACH * 1.35 || p[1] > TOP) return;
    const run = Math.min(1, Math.hypot(o.vx, o.vz) / this.v.v), hard = b.hot ? .2 : b.kind === 'slice' ? .08 : b.weak ? -1 : 0; if (p[1] > 1.95 && p[2] > (b.kind === 'lob' ? -10.5 : -8)) { c.k = 'smash'; c.D = .75; c.z = rnd(7, 10); } let { x, z } = c; if (Math.random() < this.v.err + this.long() * this.v.tire + run * .13 + hard) { if (Math.random() < .5) x = Math.sign(x) * (W + rnd(.2, .9)); else z = L + rnd(.25, 1.2); }
    this.strike(o, { x, z }, c.D, c.k); this.play1();
  }
  /** เวลาที่ลูกผ่านระนาบไม้ของเรา */
  when(b) { const z = this.me.z - AHEAD; for (const p of b.path) if (p[0] >= this.t && p[3] >= z) return p; return null; }
  /** จุดที่ควรไปยืนรับ (ใช้ตอนกดค้าง เพราะคันบังคับกำลังเล็ง) */
  meet(b) { const m = this.me; let best = null; for (const p of b.path) { if (p[0] < this.t || p[3] < 1 || p[2] > 1.95 || p[2] < .3 || (b.kind === 'serve' && !p[4])) continue; const x = this.stand(m, p[1], p[2]), z = p[3] + AHEAD, q = Math.max(0, Math.hypot(x - m.x, z - m.z) / (RUN * .92) - (p[0] - this.t)) * 9 + Math.abs(p[2] - 1.05); if (!best || q < best.q) best = { q, x, z }; } return best; }
  myTurn(q) {
    const b = this.sh, m = this.me; if (!this.coming() || m.dive > this.t) return; const c = b.hit1 = this.when(b); if (!c || (b.kind === 'serve' && !c[4]) || c[2] > TOP || (!c[4] && !b.in && m.z > 8)) return; const d = c[0] - this.t, gap = c[1] - m.x, far = Math.abs(gap), p = c.slice(1, 4);
    if (d < .13 && !b.sw && far <= REACH) { b.sw = 1; this.hitIn(m, this.move1(m, p), Math.max(.03, d)); } if (d > .025) return; let r = this.spread();
    if (far > REACH) { if (far > DIVE || q.x * Math.sign(gap) < .35 || this.hold) return; r += 1; m.dive = this.t + .75; m.dx = Math.sign(gap); m.to(m.dx > 0 ? 'diveR' : 'diveL', .14); m.rest = 'racket'; this.slo = .2; }
    const net = m.z < 6.2, w = this.shot, pw = this.pow; let k = 'drive', D, z = -this.aim.z;
    if (!w) { /* ไม่กดปุ่ม = ลูกเบากลางสนาม ติดกันหลายลูกเริ่มออกหลัง */ this.aim = { x: rnd(-1.2, 1.2), z: -rnd(6, 7) }; z = -this.aim.z; r = Math.min(r, 1.2); D = 1.5; } else if (w === 'O') { k = 'lob'; D = 2.2; } else if (p[1] > 1.85 && (net || pw > .5)) { k = 'smash'; D = .72; } else if (z < 5 && pw < .5) { k = 'drop'; D = 1.12; } else if (w === 'S') { k = 'slice'; D = lerp(1.1, .92, pw); } else { D = net ? lerp(.95, .78, pw) : lerp(1.2, .84, pw); if (pw > .55) k = 'heavy'; }
    if (k !== 'lob') D *= lerp(.72, 1, clamp((m.z + z) / 20, 0, 1)); const to = this.land(r); this.soft = w ? 0 : (this.soft || 0) + 1; if (!w && Math.random() < .1 * (this.soft - 1)) { this.sure = false; to.z = -L - rnd(.3, 1); } this.strike(m, to, D, k, !w); this.clear(); this.tip(null);
  }
  /* ── ตัดสิน ── */
  point(w, th, en) { this.clear(); this.go = 0; super.point(w, th, en); }
  fault(by, th, en) { if (this.faults) { this.point(by === this.me ? 1 : 0, 'ดับเบิลฟอลต์', 'Double fault'); return; } this.sh.dead = 1; this.faults = 1; this.ph = 'dead'; this.mk.visible = false; this.clear(); this.call('ฟอลต์: ' + th + ' เสิร์ฟลูกสอง', 'Fault: ' + en + '. Second serve', by === this.me ? '' : 'bad', 1.9); this.after(2, () => this.serve()); }
  judge(b) {
    const i = b.by === this.me ? 0 : 1, sv = b.kind === 'serve';
    if (!b.n && this.t >= b.segs[1].t0) { b.n = 1; this.o.sound('tap'); this.mk.visible = false; if (!b.in) { if (b.sure) this.stat.safeOut++; if (sv) this.fault(b.by, 'ไม่ลงช่องทแยง', 'wrong box'); else this.point(1 - i, 'ออก', 'Out'); return; } }
    if (b.n === 1 && this.t >= b.segs[2].t0) { b.n = 2; this.o.sound('tap'); this.point(i, sv ? 'เสิร์ฟได้แต้ม' : 'เด้งสองครั้ง', sv ? 'Ace' : 'Double bounce'); }
  }
  /* ── เดินเกม ── */
  drive(a, x, z, v, dt) { const k = 1 - Math.exp(-dt * 11); a.vx += (x * v - a.vx) * k; a.vz += (z * v - a.vz) * k; }
  runMe(dt, q) {
    const m = this.me, b = this.coming() ? this.sh : null; let help = 0; if (m.goal) return; let { x, y } = q; if (this.ph !== 'play') { x = this.ph === 'serve' && this.srv === this.ai ? x * .5 : 0; y = 0; } const h = Math.hypot(x, y); if (h > 1) { x /= h; y /= h; }
    if (b && this.held()) { x = y = 0; const g = b.help >= HELP ? null : this.meet(b); if (g) { const dx = g.x - m.x, dz = Math.abs(dx) > .15 ? 0 : g.z - m.z, d = Math.hypot(dx, dz); /* ด้านข้างก่อน ไม่งั้นระยะช่วยหมดไปกับการเดินหน้าหลัง */ if (d > .06) { const k = Math.min(1, d * 2.5) * .92 / d; x = dx * k; y = dz * k; help = k * d * RUN; } } }
    if (m.dive > this.t) { x = m.dx * (m.dive - this.t > .5 ? 1.25 : 0); y = 0; m.air = 0; } this.drive(m, x, y, RUN, dt); m.fast = (m.fast || 0) + (clamp(Math.hypot(m.vx, m.vz) / RUN, 0, 1) - (m.fast || 0)) * (1 - Math.exp(-dt * 7));
    const c = b && !(m.dive > this.t) && b.hit1; if (c && c[0] >= this.t) { const t = c[0] - this.t, g = this.stand(m, c[1], c[2]) - m.x, idle = !h || this.held(); if (t < (idle ? .75 : .32) && (idle ? !(b.help >= HELP) : Math.abs(g) < 1.4)) { const w = g / Math.max(t, .08), mx = Math.max(idle ? 3.2 : 2.6, w * m.vx > 0 ? Math.abs(m.vx) : 0); m.vx = lerp(m.vx, clamp(w, -mx, mx), idle ? 1 : .5); if (idle) help = Math.max(help, Math.abs(m.vx)); } } if (b) b.help = (b.help || 0) + help * dt; // ขยับให้ไม้ตรงลูกเองช่วงสุดท้าย (ไม่เบรกคนที่กำลังวิ่งไปหาลูก)
    if ((m.x > 7 && m.vx > 0) || (m.x < -7 && m.vx < 0)) m.vx = 0; if ((m.z > L + 3 && m.vz > 0) || (m.z < .9 && m.vz < 0)) m.vz = 0;
  }
  runAi(dt) { const o = this.ai, g = o.tg; if (o.goal) return; let x = 0, z = 0; if (g && this.ph === 'play') { const dx = g.x - o.x, dz = g.z - o.z, d = Math.hypot(dx, dz); if (d > .06) { const k = Math.min(1, d * 2.5) / d; x = dx * k; z = dz * k; } } this.drive(o, x, z, g ? g.v : 3.6, dt); }
  coil() {
    const b = this.sh; if (this.ph !== 'play' || !b) { [this.me, this.ai].forEach((m) => { m.rest = 'racket'; }); return; }
    [[this.me, b.by === this.ai && b.hit1 && b.hit1[0], b.hit1 && b.hit1.slice(1, 4)], [this.ai, b.by === this.me && b.pt, b.pt && pos(b, b.pt)]].forEach(([m, t, p]) => { const d = t ? t - this.t : 9; m.rest = d > 0 && d < .5 && Math.abs(p[0] - m.x) < 1.6 ? { over: d < .16 ? 'overBack' : 'overTurn', fore: 'foreBack', back: 'backBack' }[this.move1(m, p)] : 'racket'; });
  }
  show() {
    const b = this.sh, s = this.toss, v = this.ball.position; if (b) { v.fromArray(pos(b, this.t)); if (b.off) v.addScaledVector(b.off, Math.exp(-(this.t - b.segs[0].t0) * 16)); this.tail.forEach((m, i) => { const t = this.t - (i + 1) * .022; m.visible = t > b.segs[0].t0 && !b.dead; if (m.visible) m.position.fromArray(pos(b, t)); }); return; }
    this.tail.forEach((m) => { m.visible = false; }); const a = this.srv; a.hand('L', v); v.y += .05; if (s) { const u = (this.t - s.t0) / s.d, k = clamp((u - .45) / .55, 0, 1); if (k > 0) { if (!s.p) s.p = v.toArray(); const e = this.top(a); v.set(lerp(s.p[0], e[0], k), lerp(s.p[1], e[1], k) + 4 * k * (1 - k) * .75, lerp(s.p[2], e[2], k)); } }
  }
  step(dt) {
    const q = this.axis(); if (this.held() && (this.coming() || this.mine())) this.pow = Math.min(1, this.pow + dt / .75);
    if (this.go && this.mine() && !this.me.goal) { const D = lerp(.98, .68, this.pow), r = this.spread(); this.tip(null); this.throwUp(this.me, .6, () => { this.go = 0; const p = this.land(r); this.strike(this.me, p, D, 'serve'); this.clear(); }); }
    this.steer(dt, q); this.runMe(dt, q); this.runAi(dt); this.stepMen(dt); if (this.ph === 'play' && this.sh) this.myTurn(q); this.aiTurn(); if (this.ph === 'play' && this.sh && !this.sh.dead) this.judge(this.sh); this.coil(); this.show();
    const tall = this.stage.w < this.stage.h, c = tall ? [9.8, 27, 1.2] : [8.9, 28.6, .9]; this.cx = lerp(this.cx, this.me.x * (tall ? .7 : .45), 1 - Math.exp(-dt * 3)); this.cz = lerp(this.cz || 0, Math.max(0, this.me.z - 12.2), 1 - Math.exp(-dt * 4)); this.stage.aim([this.cx, c[0], c[1]], [this.cx * .7, .4, c[2] + this.cz * 1.3]); this.stage.fov = this.c.fov + this.cz * 2.4; // ถอยลึก = มุมกว้างขึ้น (หลังกล้องเป็นผนังอัฒจันทร์ ถอยกล้องไม่ได้)
  }
}
export const GAMES = { tennis: Tennis };
