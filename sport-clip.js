/* sport-clip.js — ตัวสร้าง/ตัวเล่นคลิปสอนกีฬา: ทุกอย่างเป็นฟังก์ชันของเวลา จึงหยุด เลื่อน และเปลี่ยนความเร็วได้เหมือนวิดีโอ
   บทของแต่ละคลิปอยู่ใน sport-clips-ball.js (ลูกบอล/ไม้) และ sport-clips-fight.js (ต่อสู้) · กฎ: docs/rules/sports.md */
import { T, Athlete, makeBall, label3d, zone3d, ring3d, path3d, kitOf, POSES, MOVES, COURTS, REF, glide, gait, lerp, clamp, smooth, TURN } from './sport-3d.js';

export const Y = '#ffd21f', RED = '#ff4d4d', BLUE = '#4da3ff', GREEN = '#35d07f', WHITE = '#ffffff';
const N = POSES.idle.length;

class Act {
  constructor(c, o, x, z, yaw, pose) { this.c = c; this.a = new Athlete(o); c.group.add(this.a.root); this.mv = [{ t: 0, x, z }]; this.yw = [{ t: 0, v: yaw || 0 }]; this.ps = [{ t: 0, p: POSES[pose || 'idle'] }]; this.jp = []; this.x = x; this.z = z; this.yaw = yaw || 0; this.rest = pose || 'idle'; this.show = [0, 1e9]; this.sp = []; }
  /** เดิน/วิ่งไป (x,z) เริ่มที่ t ใช้เวลา d · yaw ไม่ใส่ = หันตามทางวิ่ง · yaw 'keep' = หันทางเดิม */
  go(t, x, z, d, yaw) {
    const dist = Math.hypot(x - this.x, z - this.z); d = d == null ? Math.max(.2, dist / 3.6) : d;
    if (yaw == null && dist > .25) yaw = Math.atan2(x - this.x, z - this.z) * 180 / Math.PI;
    if (yaw != null && yaw !== 'keep') this.face(t, yaw, Math.min(.3, d));
    this.mv.push({ t, x: this.x, z: this.z }, { t: t + d, x, z }); this.x = x; this.z = z; return this;
  }
  face(t, yaw, d) { let w = yaw; while (w - this.yaw > 180) w -= 360; while (w - this.yaw < -180) w += 360; this.yw.push({ t, v: this.yaw }, { t: t + (d || .3), v: w }); this.yaw = w; return this; }
  pose(t, name, d) { const l = this.ps[this.ps.length - 1]; d = d == null ? .3 : d; if (t > l.t) this.ps.push({ t, p: l.p }); this.ps.push({ t: Math.max(t, l.t) + d, p: POSES[name] }); this.rest = name; return this; }
  /** ทำท่าเป็นชุดโดยให้จังหวะปะทะตรงเวลา t พอดี */
  hit(t, name) {
    const m = MOVES[name]; let h = 0; for (let i = 0; i <= m.hit; i++) h += m.seq[i][1]; let k = t - h; const t0 = k;
    this.ps = this.ps.filter((q) => q.t <= k); const l = this.ps[this.ps.length - 1]; this.ps.push({ t: k, p: l.p });
    m.seq.forEach(([p, d]) => { k += d; this.ps.push({ t: k, p: POSES[p] }); }); if (m.spin) this.sp.push([t0, k]); return this;
  }
  jump(t, h, d) { this.jp.push([t, h, d || .7]); return this; }
  vis(a, b) { this.show = [a, b]; return this; }
  /** ท่าคำนวณสด t0–t1: fn(วินาทีที่ผ่านไป, สัดส่วน 0-1) → { p: ท่า, x, z, yaw, air หรือ hip } */
  live(t0, t1, fn) { (this.lv = this.lv || []).push([t0, t1, fn]); return this; }
  at(t) {
    this.a.root.visible = t >= this.show[0] && t < this.show[1]; this.a.hip = null;
    const L = this.lv && this.lv.find((q) => t >= q[0] && t < q[1]); if (L) { const o = L[2](t - L[0], (t - L[0]) / (L[1] - L[0])); this.a.hip = o.hip == null ? null : o.hip; this.a.set(o.p, o.x == null ? this.x : o.x, o.z == null ? this.z : o.z, o.yaw == null ? this.yaw : o.yaw, o.air || 0); return; }
    let i = seg(this.mv, t), A = this.mv[i], B = this.mv[i + 1], x = A.x, z = A.z, sp = 0, k;
    if (B && B.t > A.t && t < B.t) { k = (t - A.t) / (B.t - A.t); const D = Math.hypot(B.x - A.x, B.z - A.z), e = smooth(k); x = lerp(A.x, B.x, e); z = lerp(A.z, B.z, e); sp = D / (B.t - A.t) * 6 * k * (1 - k) * .9; }
    let yaw = val(this.yw, t); const dirx = B ? B.x - A.x : 0, dirz = B ? B.z - A.z : 0;
    i = seg(this.ps, t); const P = this.ps[i], Q = this.ps[i + 1]; let a = P.p;
    if (Q && Q.t > P.t && Q.p !== P.p) { const O = this.ps[i - 1], S = this.ps[i + 2]; a = glide(O && O.p, P.p, Q.p, S && S.p, O && P.t - O.t, Q.t - P.t, S && S.t - Q.t, (t - P.t) / (Q.t - P.t), this.b1 || (this.b1 = new Array(N))); }
    if (sp > .4) a = gait(a, t * (2.2 + Math.min(sp, 6) * 1.15) * 2.1, clamp(sp / 4, 0, 1), Math.cos(Math.atan2(dirx, dirz) - yaw * Math.PI / 180), this.b2 || (this.b2 = new Array(N)));
    else { const b = this.b2 || (this.b2 = new Array(N)); for (let j = 0; j < N; j++) b[j] = a[j]; b[2] += Math.sin(t * 2.4 + this.x) * 1.3; a = b; }
    let air = 0; this.jp.forEach((j) => { const u = (t - j[0]) / j[2] + .5; if (u > 0 && u < 1) air = Math.max(air, 4 * u * (1 - u) * j[1]); });
    this.sp.forEach((s) => { if (t > s[0] && t < s[1]) yaw += 360 * smooth((t - s[0]) / (s[1] - s[0])); });
    const y0 = val(this.yw, t), chest = this.lift ? 0 : clamp(val(this.yw, t + .07) - y0, -TURN.max[0], TURN.max[0]), head = this.lift ? 0 : clamp(val(this.yw, t + .18) - y0 - chest, -TURN.max[1], TURN.max[1]); // หัวหันก่อน อกตาม
    this.a.set(a, x, z, yaw, air + (this.lift ? val(this.lift, t) : 0), chest, head);
  }
  /** ยกตัวค้าง (เช่น ตอนถูกทุ่มอยู่บนหลัง) */
  up(t, h, d) { if (!this.lift) this.lift = [{ t: 0, v: 0 }]; const l = this.lift[this.lift.length - 1]; this.lift.push({ t, v: l.v }, { t: t + (d || .2), v: h }); return this; }
}
function seg(a, t) { let i = a.length - 1; while (i > 0 && a[i].t > t) i--; return i; }
function val(a, t) { const i = seg(a, t), A = a[i], B = a[i + 1]; return B && B.t > A.t ? lerp(A.v, B.v, smooth((t - A.t) / (B.t - A.t))) : A.v; }

class Ball {
  constructor(c, kind, x, y, z) { this.o = makeBall(kind); c.group.add(this.o); this.k = [{ t: 0, p: [x, y, z] }]; this.show = [0, 1e9]; }
  last() { return this.k[this.k.length - 1]; }
  /** ลอยเป็นโค้งไปจุด p ถึงเวลา t1 · peak = ความสูงเพิ่มกลางทาง */
  fly(t0, t1, p, peak) { this.k.push({ t: t0, fly: 1, t1, p, h: peak || 0 }); return this; }
  put(t, p) { this.k.push({ t, p }); return this; }
  hold(t, act, hand) { this.k.push({ t, act, hand: hand || 'R' }); return this; }
  dribble(t, act) { this.k.push({ t, act, drib: 1 }); return this; }
  feet(t, act) { this.k.push({ t, act, feet: 1 }); return this; }
  vis(a, b) { this.show = [a, b]; return this; }
  pos(i, t, v) {
    const q = this.k[i];
    if (q.fly) { const s = this.pos(i - 1, q.t, new T.Vector3()), u = clamp((t - q.t) / (q.t1 - q.t), 0, 1); return v.set(lerp(s.x, q.p[0], u), lerp(s.y, q.p[1], u) + 4 * u * (1 - u) * q.h, lerp(s.z, q.p[2], u)); }
    if (q.act) {
      const a = q.act; a.at(t);
      if (q.feet) { const y = a.a.root.rotation.y; return v.set(a.a.root.position.x + Math.sin(y) * .5, this.o.userData.r, a.a.root.position.z + Math.cos(y) * .5); }
      if (q.hand === 'LR') { const l = a.a.hand('L'), r = a.a.hand('R'); v.copy(l).add(r).multiplyScalar(.5); const f = a.a.root.rotation.y; v.x += Math.sin(f) * .07; v.z += Math.cos(f) * .07; return v; }
      a.a.hand(q.hand, v); if (q.drib) { const u = Math.abs(Math.sin(t * 6.2)), f = a.a.root.rotation.y; v.x += Math.sin(f) * .1; v.z += Math.cos(f) * .1; v.y = lerp(.125, v.y - .1, u); } else if (this.o.userData.r > .08) v.y += .1; return v;
    }
    return v.set(...q.p);
  }
  at(t) { this.o.visible = t >= this.show[0] && t < this.show[1]; const i = seg(this.k, t), v = this._v || (this._v = new T.Vector3()), w = this._w || (this._w = new T.Vector3()); this.pos(i, t, v); if (this.o.userData.shuttle && this.k[i].fly) { this.pos(i, t + .02, w); w.sub(v); if (w.lengthSq() > 1e-7) this.o.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), w.normalize()); } else if (this.k[i].fly || this.k[i].feet) this.o.rotation.set(t * 9, t * 3, 0); this.o.position.copy(v); }
}

export class Clip {
  constructor(sport, fn, lang) {
    this.sport = sport; this.lang = lang || 'th'; this.group = new T.Group(); this.acts = []; this.balls = []; this.caps = []; this.cams = []; this.fx = []; this.upd = []; this.len = 0; this.snd = [];
    fn(this); if (!this.cams.length) this.cams.push({ t: 0, p: COURTS[sport].cam[0], l: COURTS[sport].cam[1], d: 0 }); this.cams.sort((a, b) => a.t - b.t);
    this.v1 = [0, 0, 0]; this.v2 = [0, 0, 0];
  }
  tx(o) { return typeof o === 'string' ? o : this.lang === 'en' ? o[1] : o[0]; }
  /** หนึ่งช่วงของคลิป: คำบรรยาย + ความยาววินาที → คืนเวลาเริ่ม */
  beat(d, th, en) { const t = this.len; this.caps.push({ t, text: this.lang === 'en' ? en : th }); this.len += d; return t; }
  man(side, x, z, yaw, pose, o) { const a = new Act(this, typeof side === 'string' ? Object.assign(kitOf(this.sport, side, this.acts.length), o) : Object.assign({}, side, o), x, z, yaw, pose); this.acts.push(a); return a; }
  ref(x, z, yaw, pose) { return this.man(REF, x, z, yaw, pose); }
  ball(x, y, z, kind) { const b = new Ball(this, kind || COURTS[this.sport].ball, x, y, z); this.balls.push(b); return b; }
  /** ของประกอบฉากที่เกาะคน: fn(t, ของ) เรียกหลังวางคนทุกเฟรม */
  prop(o, fn) { this.group.add(o); if (fn) this.upd.push((t) => fn(t, o)); return o; }
  cam(t, p, l, d) { this.cams.push({ t, p, l, d: d || 0 }); return this; }
  /** กล้องเกาะคน (หรือ fn(t) → z) ตามแกน z: o = [x, y, z ห่างจากคน] · l = จุดมอง · lo/hi = ขอบเขต z ที่กล้องตามได้ */
  track(t, act, o, l, lo, hi) { const z = (s) => clamp(act.a ? act.a.root.position.z : act(s), lo == null ? -1e9 : lo, hi == null ? 1e9 : hi); this.cams.push({ t, d: 0, z, p: o, l }); return this; }
  show(t0, t1, o) { this.group.add(o); this.fx.push({ t0, t1, o, s: o.scale.clone() }); return o; }
  text(t0, t1, p, s, o) { const l = label3d(this.tx(s), o); l.position.set(...p); return this.show(t0, t1, l); }
  /** ป้ายที่ลอยตามหัวตัวละคร */
  tag(t0, t1, act, s, o) { const l = this.text(t0, t1, [0, 0, 0], s, o); this.fx[this.fx.length - 1].act = act; this.fx[this.fx.length - 1].dy = (o && o.dy) || .34; return l; }
  zone(t0, t1, r, c, op) { return this.show(t0, t1, zone3d(r[0], r[1], r[2], r[3], c || Y, op)); }
  ring(t0, t1, x, z, r, c) { return this.show(t0, t1, ring3d(x, z, r || .6, c || Y)); }
  path(t0, t1, pts, c, w) { return this.show(t0, t1, path3d(pts, c || Y, w)); }
  whistle(t) { this.snd.push({ t, s: 'whistle' }); return this; }
  sound(t, s) { this.snd.push({ t, s }); return this; }
  at(t, stage) {
    t = clamp(t, 0, this.len); this.balls.forEach((b) => b.at(t)); this.acts.forEach((a) => a.at(t)); this.tt = t; this.upd.forEach((f) => f(t)); // ลูกก่อน: ลูกที่ลอยจากมือถามท่าของคนในเวลาก่อนหน้า
    this.camera(t, stage); const px = 2 * Math.tan(stage.fov * Math.PI / 360) * Math.max(1, 1.5 / (stage.cam.aspect || 1.5)) / (stage.h || 360);
    this.fx.forEach((f) => { const on = t >= f.t0 && t < f.t1 && !(f.act && !f.act.a.root.visible); f.o.visible = on; if (!on) return; if (f.act) { f.act.a.headTop(f.o.position); f.o.position.y += f.dy; } const k = smooth((t - f.t0) / .22); if (f.o.isSprite) { const m = px * f.o.position.distanceTo(stage.pos); f.o.scale.copy(f.s).multiplyScalar((.6 + .4 * k) * clamp(f.s.y, 19 * m, Math.max(30, (stage.h || 360) * .16) * m) / f.s.y); } }); // ป้ายสูง 19px ขึ้นไปบนจอเสมอ
  }
  camera(t, stage) {
    const i = seg(this.cams, t), c = this.cams[i], b = this.cams[i - 1];
    if (c.z) { const z = c.z(t); this.v1[0] = c.p[0]; this.v1[1] = c.p[1]; this.v1[2] = c.p[2] + z; this.v2[0] = c.l[0]; this.v2[1] = c.l[1]; this.v2[2] = c.l[2] + z; stage.aim(this.v1, this.v2); return; }
    if (c.d && b && t < c.t + c.d) { const k = smooth((t - c.t) / c.d); for (let j = 0; j < 3; j++) { this.v1[j] = lerp(b.p[j], c.p[j], k); this.v2[j] = lerp(b.l[j], c.l[j], k); } stage.aim(this.v1, this.v2); } else stage.aim(c.p, c.l);
  }
  cap(t) { const i = seg(this.caps, t); return this.caps[i] ? this.caps[i].text : ''; }
  dispose() { this.group.traverse((o) => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); this.group.removeFromParent(); }
}
