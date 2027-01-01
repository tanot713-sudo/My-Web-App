/* sport-play.js — แกนของเกมกีฬา (จอคะแนน เสียงกรรมการ การแตะ/ปัด/คีย์บอร์ด) + ดวลจุดโทษ + บาสตัวต่อตัว
   ตีโต้ข้ามเน็ตอยู่ที่ sport-play-rally.js (เทนนิส: sport-play-tennis.js) · ยืนชก/จับทุ่มอยู่ที่ sport-play-fight.js (มวยสากล: sport-play-box.js) · แต้มทุกแต้มนับด้วย sport-rules.js · กฎ: docs/rules/sports.md */
import { faceReady } from './sport-face.js';
import { T, Athlete, makeBall, COURTS, kitOf, whoOf, REF, ring3d, label3d, lerp, clamp } from './sport-3d.js';
const SR = window.SportRules;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const icon = (n) => '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>';
export const rnd = (a, b) => a + Math.random() * (b - a);
export const LV = (lv, a, b, c) => [a, b, c][lv];

/* มุมมองบนมือถือ (ดู Stage.draw): [ความกว้างที่ต้องเห็นบนจอแนวตั้ง, เลื่อนฉากขึ้น, เลื่อนซ้ายบนจอแนวนอน] */
const VIEW = { football: [.9, .05], basketball: [.74, .06], volleyball: [1.4, .08], tennis: [.92, .09], badminton: [1.12, .06], 'table-tennis': [1.24, .1], boxing: [1.02, .08, .05], 'muay-thai': [1.02, .08, .05], taekwondo: [1.02, .08, .05], judo: [.78, .06], bjj: [.82, .06], wrestling: [.78, .06], swimming: [.95, .05], athletics: [.9, .06], cycling: [.8, .06], golf: [.85, .08], shooting: [1.055, .04], weightlifting: [.86, .08], gymnastics: [1.055, .06], dance: [.85, .06], baseball: [1.055, .06] };
/* จังหวะเป๊ะ + เกจพลัง + ท่าไม้ตาย: เปิดเฉพาะกีฬาในตารางนี้ (ธงเดียว) กีฬาอื่น this.duel = null และเดินทางเดิมทุกอย่าง
   ท่าไม้ตาย [ไทย, อังกฤษ] */
const DUEL = { badminton: ['ไม้ตาย', 'Power'], boxing: ['หมัดเด็ด', 'Finisher'] };
/** แรงปะทะ 3 ระดับ: [หยุดภาพ (วินาทีจริง), กล้องสั่น, ขนาดประกาย] */
const HIT = [[.05, .03, .55], [.085, .06, .85], [.12, .11, 1.35]];
/** แฉกประกาย: รูปเดียวใช้ซ้ำทั้งเกม */
function burst() { const v = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = i % 2 ? .34 : .28, r1 = i % 2 ? .72 : 1, w = .05, c = Math.cos(a), s = Math.sin(a), m = (r0 + r1) * .42; v.push(c * r0, s * r0, 0, c * m - s * w, s * m + c * w, 0, c * m + s * w, s * m - c * w, 0, c * r1, s * r1, 0, c * m + s * w, s * m - c * w, 0, c * m - s * w, s * m + c * w, 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.renderOrder = 9; m.visible = false; return m; }
export class Game {
  /** o: { lang, level 0-2, sound(name), end(result), reduce } */
  constructor(stage, root, sport, o) {
    this.stage = stage; this.root = root; this.sport = sport; this.o = o; this.lang = o.lang; this.lv = o.level; this.t = 0; this.jobs = []; this.men = []; this.over = false; this.keys = {}; this.paused = false;
    stage.court(sport); stage.clear(); const V = VIEW[sport]; stage.view = V ? { fit: V[0], up: V[1], left: V[2] } : null; this.w = stage.world; root.innerHTML = '';
    const el = (cls, tag, html) => { const e = document.createElement(tag || 'div'); e.className = cls; if (html) e.innerHTML = html; root.appendChild(e); return e; };
    this.$score = el('pl-score'); this.$call = el('pl-call'); this.$call.setAttribute('role', 'status'); this.$tip = el('pl-tip'); this.$cue = el('pl-cue', 'div', '<i></i><b></b>'); this.$meter = el('pl-meter', 'div', '<i></i><b></b>'); this.$pad = el('pl-pad', 'div', '<i></i>'); this.$btns = el('pl-btns');
    [this.$cue, this.$meter, this.$pad, this.$tip].forEach((e) => { e.hidden = true; });
    this.duel = DUEL[sport] ? { g: [0, 0], run: 0, arm: false, stop: 0, slow: 0, rate: 1, fx: 0, fd: .3 } : null; root.classList.toggle('pow', !!this.duel); root.classList.toggle('box', sport === 'boxing'); if (this.duel) this.duelUI(el);
    this.bind();
  }
  tx(th, en) { return this.lang === 'en' ? en : th; }
  /* ── เวลา ── */
  after(d, f) { this.jobs.push({ t: this.t + d, f }); }
  frame(dt) { if (this.paused || this.over) return; if (this.duel) dt = this.warp(dt); this.t += dt; const j = this.jobs.filter((x) => x.t <= this.t); if (j.length) { this.jobs = this.jobs.filter((x) => x.t > this.t); j.forEach((x) => x.f()); } if (!this.over) this.step(dt); }
  /* ── จังหวะเป๊ะ เกจพลัง ไม้ตาย (เฉพาะ DUEL) ── */
  duelUI(el) {
    const d = this.duel, b = d.el = el('pl-pow'); [['เกจพลังเรา', 'Your power'], ['เกจพลังคู่แข่ง', 'Rival power']].forEach((n) => { const e = document.createElement('div'); e.setAttribute('role', 'meter'); e.setAttribute('aria-label', this.tx(...n)); e.setAttribute('aria-valuemin', 0); e.setAttribute('aria-valuemax', 100); e.setAttribute('aria-valuenow', 0); e.innerHTML = '<i></i>' + icon('zap'); b.appendChild(e); });
    const fit = () => { b.style.setProperty('--w', this.$score.offsetWidth + 'px'); this.root.style.setProperty('--ph', this.$score.offsetHeight + 'px'); b.style.setProperty('--h', this.$score.offsetHeight + 'px'); }; d.ro = new ResizeObserver(fit); d.ro.observe(this.$score); // กว้างเท่าป้ายคะแนนเสมอ อยู่นอก $score เพราะ score() เขียน innerHTML ทับ
    d.fxm = burst(); this.w.add(d.fxm);
  }
  /** เวลาจริง → เวลาเกม: หยุดภาพแวบ แล้วภาพช้า ทั้งคู่นับด้วยเวลาจริง อินพุตยังเข้าได้ตลอด */
  warp(dt) { const d = this.duel, m = d.fxm; if (m.visible) { d.fx += dt; const k = d.fx / d.fd; if (k >= 1) m.visible = false; else { m.scale.setScalar(d.fs * (.35 + .65 * (1 - (1 - k) * (1 - k)))); m.material.opacity = 1 - k * k; m.quaternion.copy(this.stage.cam.quaternion); m.rotateZ(d.fr); } }
    let out = 0; const a = Math.min(dt, d.stop); d.stop -= a; out += a * .05; dt -= a; const b = Math.min(dt, d.slow); d.slow -= b; return out + b * d.rate + dt - b; }
  slow(sec, rate) { const d = this.duel; d.slow = Math.max(d.slow, sec); d.rate = rate; }
  /** แรงปะทะระดับ n 1–3 ที่จุด v · kind: ok | bad | '' · ลดการเคลื่อนไหว = ไม่สั่น ไม่มีประกาย */
  impact(n, v, kind) {
    const d = this.duel, h = HIT[n - 1]; d.stop = Math.max(d.stop, h[0]); this.o.sound('impact' + n); if (n === 3) this.o.sound('cheer'); if (this.o.reduce) return;
    this.stage.shake = Math.max(this.stage.shake, h[1]); d.fx = 0; d.fs = h[2] * (this.sport === 'boxing' ? .45 : 1); d.fr = rnd(0, 1); const m = d.fxm; m.position.copy(v); m.material.color.set(kind === 'bad' ? '#ff6a5a' : kind === 'ok' ? '#8dffc0' : '#fff0a8'); m.material.opacity = 1; m.scale.setScalar(d.fs * .35); m.quaternion.copy(this.stage.cam.quaternion); m.visible = true;
  }
  full(i) { return !!this.duel && this.duel.g[i] >= 100; }
  /** เติมเกจฝ่าย i (0 = เรา) */
  gain(i, n) { const d = this.duel, a = d.g[i]; if (this.done || a >= 100) return; d.g[i] = Math.min(100, a + n); if (d.g[i] >= 100) { this.o.sound('ready'); if (!i) this.powerTip(); } this.duelShow(i); }
  spend(i) { this.duel.g[i] = 0; this.duelShow(i); }
  duelShow(i) { const d = this.duel, e = d.el.children[i], v = Math.round(d.g[i]); e.style.setProperty('--p', v + '%'); e.classList.toggle('full', v >= 100); e.setAttribute('aria-valuenow', v); if (!i) this.powerBtn(); }
  powerTip() { /* ลูกคลาสกำหนด */ }
  /** ปุ่มไม้ตาย: pos = ที่วาง (มวยวางตายตัวตั้งแต่ต้น) */
  powerDef(pos) { const n = DUEL[this.sport]; return { id: 'power', th: n[0], en: n[1], key: 'KeyP', pos: 'pow ' + (pos || '') }; }
  powerBtn() { const b = this.$btns.querySelector('[data-act="power"]'); if (!b) return; const f = this.full(0); b.classList.toggle('full', f); b.classList.toggle('arm', this.duel.arm); b.setAttribute('aria-disabled', String(!f)); }
  /* ── คน ── */
  man(o, x, z, yaw, rest) { const a = new Athlete(typeof o === 'string' ? kitOf(this.sport, o, this.men.length) : o); this.w.add(a.root); a.x = x; a.z = z; a.yaw = yaw; a.rest = rest || 'idle'; a.vx = a.vz = 0; a.set(a.cur, x, z, yaw, 0); this.men.push(a); return a; }
  stepMen(dt) { this.men.forEach((a) => { if (!a.root.visible) return; if (a.goal) this.walk(a, dt); a.step(dt * (a.rate || 1), a.rest); if (a.rate && !a.busy) a.rate = 0; }); }
  /** เดินไป goal {x,z,v,yaw?} */
  walk(a) { const g = a.goal, dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz); if (d < .06) { a.vx = a.vz = 0; a.goal = null; if (g.yaw != null) a.yaw = g.yaw; if (g.done) g.done(); return; } const v = Math.min(g.v || 4, d * 9); a.vx = dx / d * v; a.vz = dz / d * v; if (g.turn) this.face(a, Math.atan2(dx, dz) * 180 / Math.PI, .25); }
  face(a, yaw, k) { let w = yaw - a.yaw; w = ((w + 540) % 360 + 360) % 360 - 180; a.yaw += w * (k || 1); }
  /** ทำท่าให้จังหวะปะทะเกิดในอีก d วินาที */
  hitIn(a, move, d, f) { a.play(move); a.rate = clamp(a.hitTime(move) / Math.max(.05, d), .35, 4); a.onHit = f || null; }
  /* ── จอ ── */
  score(l, r, mid, sub) { const n = [this.tx('เรา', 'You'), this.tx('คู่แข่ง', 'Rival')], h = '<span class="n a">' + n[0] + '</span><b>' + esc(l) + '</b><span class="m">' + (mid ? '<em>' + esc(mid) + '</em>' : '') + (sub ? '<small>' + sub + '</small>' : '') + '</span><b>' + esc(r) + '</b><span class="n b">' + n[1] + '</span>'; if (h !== this._sc) { const o = this._lr, q = [String(l), String(r)]; this._sc = h; this._lr = q; this.$score.innerHTML = h; if (o) this.$score.querySelectorAll(':scope > b').forEach((b, i) => { if (o[i] !== q[i]) b.classList.add('up'); }); } }
  /** คำตัดสินของกรรมการ · kind: ok | bad | '' */
  call(th, en, kind, d) { this.$call.textContent = this.tx(th, en); this.$call.className = 'pl-call on ' + (kind || ''); const n = this._cn = (this._cn || 0) + 1; this.last = this.tx(th, en); this.after(d || 2.1, () => { if (this._cn === n) this.$call.classList.remove('on'); }); }
  /** สิ่งที่รอให้ทำตอนนี้: ไม่ขึ้นข้อความบนจอ เก็บไว้ให้ปุ่มลำโพง (#gSay) อ่านเมื่อผู้เล่นกด · tip() = หมดเรื่องที่รอ แต่ยังกดฟังเรื่องล่าสุดซ้ำได้ */
  tip(key, th, en) { this.root.dataset.tip = key || ''; if (key) this.hint = this.tx(th, en); }
  /** เครื่องที่อ่านออกเสียงไม่ได้: ขึ้นข้อความชั่วครู่หลังกดปุ่มลำโพง */
  showTip() { this.$tip.textContent = this.hint; this.$tip.hidden = false; const n = this._tn = (this._tn || 0) + 1; this.after(6, () => { if (this._tn === n) this.$tip.hidden = true; }); }
  /** วงบอกจังหวะที่จุดในสนาม · k 1→0 วงหดเข้าหาเป้า · dir = มุมลูกศร หรือ null */
  cue(v, k, dir, cls) { const c = this.$cue; if (!v) { c.hidden = true; return; } const s = v.isVector3 ? this.stage.screen(v) : v; c.hidden = false; c.className = 'pl-cue ' + (cls || '') + (dir == null ? '' : ' arrow'); c.style.transform = 'translate(' + clamp(s[0], 44, this.stage.w - 44) + 'px,' + clamp(s[1], 96, this.stage.h - 60) + 'px)'; c.style.setProperty('--k', clamp(k, 0, 1.6)); if (dir != null) c.style.setProperty('--dir', dir + 'deg'); }
  /** แท่งจังหวะ: v ตำแหน่งเข็ม 0-1 · a-b ช่วงเขียว */
  meter(v, a, b) { const m = this.$meter; this.root.classList.toggle('met', v != null); if (v == null) { m.hidden = true; return; } m.hidden = false; m.style.setProperty('--v', clamp(v, 0, 1)); m.style.setProperty('--a', clamp(a, 0, 1)); m.style.setProperty('--b', clamp(b, 0, 1)); }
  /** ปุ่ม: [{ id, th, en, key, main, hold, icon }] */
  buttons(list) {
    const sig = list.map((b) => b.id).join(); if (sig === this._bt) return; this._bt = sig; this.$btns.innerHTML = '';
    list.forEach((b) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'btn' + (b.main ? ' primary' : '') + (b.pos ? ' ' + b.pos : ''); e.dataset.act = b.id; e.innerHTML = b.icon ? icon(b.icon) : esc(this.tx(b.th, b.en)); if (b.icon) e.setAttribute('aria-label', this.tx(b.th, b.en));
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); try { e.setPointerCapture(ev.pointerId); } catch (x) { void x; } e._on = 1; this.act(b.id, true); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => e.addEventListener(n, () => { if (e._on) { e._on = 0; this.act(b.id, false); } }));
      e.addEventListener('click', (ev) => { if (ev.detail === 0) { this.act(b.id, true); setTimeout(() => this.act(b.id, false), 90); } }); this.$btns.appendChild(e); });
    this.bl = list;
  }
  act(id, down) { if (!this.paused && !this.over) this.press(id, down); }
  press() { /* ลูกคลาสกำหนด */ } swipe() { /* " */ } tap() { /* " */ } aimAt() { /* " */ }
  /* ── อินพุต ── */
  bind() {
    const r = this.root; let p = null; this.stick = { x: 0, y: 0 };
    const pos = (e) => { const b = r.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    this.un = []; const on = (t, n, f, o) => { t.addEventListener(n, f, o); this.un.push(() => t.removeEventListener(n, f, o)); };
    on(r, 'pointerdown', (e) => { if (e.target.closest('button') || this.paused) return; const [x, y] = pos(e); if (this.useStick && x < this.stage.w * .5 && !this.js) { this.js = { id: e.pointerId, x, y }; this.$pad.hidden = false; this.$pad.classList.remove('rest'); this.$pad.style.transform = 'translate(' + x + 'px,' + y + 'px)'; this.$pad.firstChild.style.transform = ''; return; } p = { id: e.pointerId, x, y, t: this.t, sent: 0 }; this.aimAt(x, y, 'down'); });
    on(window, 'pointermove', (e) => { const [x, y] = pos(e); if (this.js && this.js.id === e.pointerId) { let dx = (x - this.js.x) / 46, dy = (y - this.js.y) / 46; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } this.stick.x = dx; this.stick.y = dy; this.$pad.firstChild.style.transform = 'translate(' + dx * 34 + 'px,' + dy * 34 + 'px)'; return; }
      if (!p || p.id !== e.pointerId) return; p.lx = x; p.ly = y; this.aimAt(x, y, 'move'); if (!p.sent && Math.hypot(x - p.x, y - p.y) > 26) { p.sent = 1; const q = p; this.swipeStart(); this.after(.09, () => { if (q.done) return; q.done = 1; this.fling(q); }); } });
    const up = (e) => { if (this.js && this.js.id === e.pointerId) { this.js = null; this.stick.x = this.stick.y = 0; this.padRest(); return; } if (!p || p.id !== e.pointerId) return; const q = p, [x, y] = pos(e); p = null; q.lx = x; q.ly = y; this.aimAt(x, y, 'up'); if (q.sent) { if (!q.done) { q.done = 1; this.fling(q); } } else if (!this.paused && !this.over) this.tap(x, y); };
    on(window, 'pointerup', up); on(window, 'pointercancel', up);
    const K = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
    on(window, 'keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || this.paused || this.over || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = K[e.code]; if (k) { e.preventDefault(); if (!this.keys[k]) { this.keys[k] = 1; this.arrow(k, true); } return; } const b = (this.bl || []).find((q) => q.key === e.code); if (b) { e.preventDefault(); if (!e.repeat) this.act(b.id, true); } else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.space(true); } });
    on(window, 'keyup', (e) => { const k = K[e.code]; if (k) { this.keys[k] = 0; this.arrow(k, false); return; } const b = (this.bl || []).find((q) => q.key === e.code); if (b) this.act(b.id, false); else if (e.code === 'Space') this.space(false); });
    on(window, 'blur', () => { this.keys = {}; });
  }
  /** คันบังคับตอนไม่ได้แตะ: จอสัมผัสวางรอไว้มุมล่างซ้าย เมาส์/คีย์บอร์ดซ่อน */
  padRest() { const p = this.$pad; p.hidden = !this.useStick || !matchMedia('(pointer: coarse)').matches; p.classList.add('rest'); p.style.transform = p.firstChild.style.transform = ''; }
  fling(q) { if (this.paused || this.over) return; const s = Math.min(this.stage.w, this.stage.h, 620); this.swipe((q.lx - q.x) / s, (q.ly - q.y) / s); }
  swipeStart() { /* จังหวะที่เริ่มปัด */ } arrow() { /* ปุ่มลูกศร */ } space() { /* เว้นวรรค */ }
  axis() { const k = this.keys; return { x: clamp(this.stick.x + (k.r ? 1 : 0) - (k.l ? 1 : 0), -1, 1), y: clamp(this.stick.y + (k.d ? 1 : 0) - (k.u ? 1 : 0), -1, 1) }; }
  pop(v, s, kind) { const D = this.duel, me = {}; if (D) D.pop = me; const l = label3d(s, { size: D ? .5 : .3, bg: kind === 'bad' ? '#ff4d4d' : kind === 'ok' ? '#35d07f' : '#ffd21f', color: kind === 'bad' ? '#ffffff' : '#101a2e' }); l.position.copy(v); this.w.add(l); const t0 = this.t, up = () => { const k = (this.t - t0) / 1.1; if (k >= 1 || this.over || (D && D.pop !== me)) { l.removeFromParent(); l.material.map.dispose(); l.material.dispose(); return; } l.position.y = v.y + k * .35; l.material.opacity = 1 - k * k; this.after(0, up); }; const y = v.y; v = { y }; up(); }
  finish(win, line) { if (this.over) return; this.after(1.7, () => { this.over = true; this.o.end({ win, line, last: this.last }); }); this.done = true; this.buttons([]); this.cue(null); this.meter(null); this.tip(null); }
  dispose() { this.over = true; this.root.classList.remove('met', 'pow', 'box'); if (this.duel) { this.duel.ro.disconnect(); this.duel.fxm.geometry.dispose(); this.duel.fxm.material.dispose(); } this.un.forEach((f) => f()); this.root.innerHTML = ''; this.stage.clear(); }
}

/* ═════════ ฟุตบอล: ดวลจุดโทษ ═════════ */
const GZ = -52.5, SPOT = -41.5, KEEP = { kit: '#ffb020', shorts: '#16181f', sock: '#ffb020', shoe: '#16181f', trim: '#16181f' };
class Penalty extends Game {
  constructor(...a) {
    super(...a); this.r = SR.shootout(); this.ball = makeBall('football'); this.w.add(this.ball);
    this.kA = this.man('a', .9, -39, 200, 'idle'); this.kB = this.man('b', .9, -39, 200, 'idle'); this.gA = this.man(Object.assign(kitOf('football', 'a', 3), KEEP), 0, GZ + .15, 0, 'ready'); this.gB = this.man(Object.assign(kitOf('football', 'b', 4), KEEP, { kit: '#35d07f', sock: '#35d07f' }), 0, GZ + .15, 0, 'ready'); const ref = this.man(REF, 7.5, -44, -70, 'idle'); void ref;
    this.mark = ring3d(0, 0, .34, '#ffd21f'); this.mark.rotation.set(0, 0, 0); this.mark.material.depthTest = false; this.w.add(this.mark); this.mark.visible = false; this.stage.aim([0, 2.05, -34.9], [0, 1.45, -52]); this.setup();
  }
  board() { const r = this.r, d = (i) => { const k = r.kicks[i], n = Math.max(5, k.length + (r.winner == null && r.turn === i && k.length >= 5 ? 1 : 0)); let s = ''; for (let j = Math.max(0, n - 5); j < n; j++) s += '<i class="' + (k[j] == null ? '' : k[j] ? 'g' : 'x') + '"></i>'; return '<span class="dots">' + s + '</span>'; }; this.score(r.goals(0), r.goals(1), '', d(0) + d(1)); }
  setup() {
    if (this.done) return; const me = this.r.turn === 0; this.me = me; this.shooter = me ? this.kA : this.kB; this.keeper = me ? this.gB : this.gA; [this.kA, this.kB, this.gA, this.gB].forEach((a) => { a.root.visible = a === this.shooter || a === this.keeper; a.q = []; a.vx = a.vz = 0; a.goal = null; a.air = 0; });
    Object.assign(this.shooter, { x: .95, z: -39.2, yaw: 202 }); Object.assign(this.keeper, { x: 0, z: GZ + .15, yaw: 0, rest: 'ready' }); this.keeper.to('ready', .01); this.shooter.to('idle', .01); this.ball.position.set(0, .115, SPOT); this.fl = null; this.dive = null; this.aim = null; this.early = false; this.mark.visible = false; this.board();
    if (me) { this.ph = 'aim'; this.pow = null; this.aim = { x: 0, y: 1.2 }; this.tip('shoot', 'กดค้างที่มุมประตู ปล่อยเมื่อเข็มอยู่ในช่องเขียว', 'Hold on a corner, release in the green'); }
    else { this.ph = 'wait'; this.tip('save', 'แตะทางที่จะพุ่งรับหลังเขาเตะ', 'Tap where to dive once they kick'); this.after(rnd(1, 1.7), () => this.run()); }
  }
  aimAt(x, y, k) {
    const q = this.root.getBoundingClientRect(), p = this.stage.pick(x + q.left, y + q.top, 'z', GZ); if (!p) return;
    if (this.ph === 'aim') { if (k === 'up') { if (this.pow != null) this.release(); return; } this.aim = { x: clamp(p.x, -3.9, 3.9), y: clamp(p.y, .15, 2.7) }; if (k === 'down' && this.pow == null) this.pow = 0; } else if (!this.me && k === 'down' && (this.ph === 'run' || this.ph === 'fly')) this.jump(p.x, p.y);
  }
  arrow(k, d) { if (!d || this.me) return; if (this.ph === 'run' || this.ph === 'fly') this.jump(k === 'l' ? -2.6 : k === 'r' ? 2.6 : 0, this.keys.u || k === 'u' ? 1.9 : .7); }
  space(d) { if (this.ph !== 'aim') return; if (d && this.pow == null) this.pow = 0; else if (!d && this.pow != null) this.release(); }
  release() {
    const v = this.val(); this.pow = null; this.meter(null); this.tip(null); this.ph = 'run'; const g = v > .55 && v < .82, off = g ? .12 : v >= .82 ? .35 + (v - .82) * 3 : .3; this.shot = { x: this.aim.x + rnd(-off, off), y: Math.max(.12, this.aim.y + rnd(-off, off) * .7 + (v >= .82 ? (v - .82) * 7 : 0)), T: lerp(1.02, .5, Math.min(v, .9)) };
    const read = Math.random() < LV(this.lv, .3, .46, .6), side = read ? Math.sign(this.shot.x) * (Math.abs(this.shot.x) < .7 ? 0 : 1) : [-1, 0, 1, -1, 1][Math.floor(Math.random() * 5)]; this.plan = { x: side * rnd(1.9, 2.9), y: read ? this.shot.y + rnd(-.4, .4) : rnd(.3, 2) }; this.run();
  }
  val() { const u = (this.pow % 1.5) / 1.5; return u < .5 ? u * 2 : 2 - u * 2; }
  run() {
    this.ph = 'run'; if (!this.me) { const s = Math.random() < .5 ? -1 : 1, c = Math.random() < .1, wild = Math.random() < LV(this.lv, .16, .1, .06); this.shot = { x: c ? rnd(-.4, .4) : s * (wild ? rnd(3.8, 4.4) : rnd(1.5, 3.3)), y: rnd(.2, LV(this.lv, 1.5, 1.9, 2.25)), T: LV(this.lv, .82, .7, .6) }; this.shooter.yaw = 200 - Math.sign(this.shot.x) * (Math.random() < .75 ? 14 : -8); }
    this.shooter.goal = { x: .26, z: SPOT + .52, v: 3.4, done: () => this.hitIn(this.shooter, 'kick', .32, () => this.kick()) };
  }
  kick() {
    this.o.sound('kick'); this.ph = 'fly'; const s = this.shot; this.fl = { t0: this.t, T: s.T }; if (this.me) this.after(LV(this.lv, .13, .08, .04), () => this.jump(this.plan.x, this.plan.y));
    else if (this.dive && Math.sign(this.dive.x) === Math.sign(s.x) && Math.random() < .5) s.x = -s.x;
  }
  jump(x, y) {
    if (this.dive) return; const k = this.keeper; this.dive = { x: Math.abs(x) < .7 ? 0 : clamp(x, -3.4, 3.4), y: clamp(y, .3, 2.3), t0: this.t }; if (!this.me && this.ph === 'run') this.early = true; k.q = []; const d = this.dive; if (!d.x) { k.rest = d.y > 1.3 ? 'catch' : 'ready'; k.to(k.rest, .2); return; } k.rest = d.x < 0 ? 'diveR' : 'diveL'; k.to(k.rest, .28);
  }
  hand(t) { const d = this.dive; if (!d) return { x: 0, y: 1.1, r: .62 }; const u = Math.max(0, t - d.t0), h = Math.min(Math.abs(d.x), 6.4 * u); return { x: Math.sign(d.x) * h, y: lerp(1.1, d.y, Math.min(1, u / .35)), r: .78 }; }
  resolve() {
    const s = this.shot, h = this.hand(this.t), inP = Math.abs(s.x) < 3.6 && s.y < 2.38, post = !inP && Math.abs(s.x) < 3.8 && s.y < 2.58, body = Math.abs(s.x - h.x * .55) < .55 && s.y < 1.9; const saved = inP && ((Math.abs(s.x - h.x) < h.r && Math.abs(s.y - h.y) < .95) || body); this.ph = 'end';
    let goal = false; if (saved) { this.o.sound('tap'); this.bounce(rnd(-3, 3), 4); } else if (post) { this.o.sound('rim'); this.bounce(-s.x * .6, 6); } else { goal = inP; if (goal) this.o.sound('net'); this.fl = { t0: this.t, T: .35, a: [s.x, s.y, GZ], b: [s.x * 1.05, goal ? .115 : s.y + .3, GZ - (goal ? 1.3 : 5)] }; }
    if (saved && this.early) { this.call('ผู้รักษาประตูออกตัวก่อนเตะ: เตะใหม่', 'Keeper moved off the line early: retake', 'bad', 2.4); this.o.sound('whistle'); this.after(2.5, () => this.setup()); return; }
    if (goal) this.call('ประตู', 'Goal', this.me ? 'ok' : 'bad'); else if (saved) this.call('เซฟได้', 'Saved', this.me ? 'bad' : 'ok'); else if (post) this.call('ชนเสา', 'Off the post', this.me ? 'bad' : 'ok'); else this.call('ออกนอกกรอบ', 'Off target', this.me ? 'bad' : 'ok');
    this.shooter.rest = goal ? 'cheer' : 'sad'; this.after(1.9, () => { this.shooter.rest = 'idle'; }); if (goal) this.o.sound('cheer');
    const k = this.r.kick(goal); this.board(); if (k === 'match') { const w = this.r.winner === 0; this.after(1.4, () => { this.o.sound('whistle'); this.call(w ? 'ชนะดวลจุดโทษ' : 'แพ้ดวลจุดโทษ', w ? 'You win the shootout' : 'You lose the shootout', w ? 'ok' : 'bad', 3); }); this.finish(w, this.r.goals(0) + ' – ' + this.r.goals(1)); return; }
    if (k === 'sudden') this.after(1.9, () => this.call('เสมอครบ 5 คน ตัดสินทีละคู่', 'Level after five: sudden death', '', 2)); this.after(k === 'sudden' ? 3.4 : 2, () => this.setup());
  }
  bounce(x, z) { const p = this.ball.position; this.fl = { t0: this.t, T: .8, a: p.toArray(), b: [p.x + x, .115, p.z + z], h: .5 }; }
  step(dt) {
    if (this.ph === 'aim') { const k = this.keys; if (k.l || k.r || k.u || k.d) { this.aim.x = clamp(this.aim.x + ((k.r || 0) - (k.l || 0)) * dt * 4.5, -3.9, 3.9); this.aim.y = clamp(this.aim.y + ((k.u || 0) - (k.d || 0)) * dt * 3, .15, 2.7); } if (this.pow != null) { this.pow += dt; this.meter(this.val(), .55, .82); } this.mark.visible = true; this.mark.position.set(this.aim.x, this.aim.y, GZ + .1); } else this.mark.visible = false;
    const f = this.fl, b = this.ball; if (f) { const u = clamp((this.t - f.t0) / f.T, 0, 1); if (f.a) b.position.set(lerp(f.a[0], f.b[0], u), lerp(f.a[1], f.b[1], u) + 4 * u * (1 - u) * (f.h || 0), lerp(f.a[2], f.b[2], u)); else { const s = this.shot; b.position.set(s.x * u, lerp(.115, s.y, u) + 4 * u * (1 - u) * .25, lerp(SPOT, GZ, u)); if (u >= 1) this.resolve(); } b.rotation.x -= dt * 14; }
    if (this.dive && this.dive.x) { const k = this.keeper, h = this.hand(this.t); k.x = h.x * .5; k.air = Math.max(0, (h.y - .75) * .7) * Math.max(0, 1 - Math.max(0, this.t - this.dive.t0 - .42) * 2.4); } this.stepMen(dt);
  }
}

/* ═════════ บาสเกตบอล: ตัวต่อตัวครึ่งสนาม ═════════ */
const HX = 0, HZ = -12.425, RIM = 3.05;
/** เขตที่ผู้เล่นเดินถึง: บอลหลุดต้องตกในเขตนี้ ไม่งั้นไม่มีใครเก็บได้และเกมค้าง */
const walkX = (x) => clamp(x, -8, 8), walkZ = (z) => clamp(z, -14.4, 1);
class Hoops extends Game {
  constructor(...a) {
    super(...a); this.useStick = true; this.r = SR.basketball(LV(this.lv, 5, 5, 5)); this.ball = makeBall('basketball'); this.w.add(this.ball); this.me = this.man('a', 0, -4.6, 180, 'ready'); this.ai = this.man('b', 0, -6.4, 0, 'ready'); this.cam = [0, 4, 3]; this.start();
  }
  board() { const c = Math.max(0, Math.ceil(this.clock)); this.score(this.r.pts[0], this.r.pts[1], (this.ph === 'live' || this.ph === 'loose') ? String(c) : '', '<span>' + this.tx('ฟาวล์ทีม', 'Team fouls') + ' ' + this.r.fouls[0] + '–' + this.r.fouls[1] + '</span>'); }
  btns() { this.buttons(this.ph === 'ft' ? [{ id: 'shoot', th: 'ยิง', en: 'Shoot', key: 'Space', main: 1 }] : this.off === this.me ? [{ id: 'shoot', th: 'ยิง', en: 'Shoot', key: 'Space', main: 1 }] : [{ id: 'steal', th: 'แย่ง', en: 'Steal', key: 'KeyF' }, { id: 'block', th: 'บล็อก', en: 'Block', key: 'Space', main: 1 }]); }
  start(clock) {
    if (this.done) return; const m = this.r.turn === 0; this.off = m ? this.me : this.ai; this.def = m ? this.ai : this.me; Object.assign(this.off, { x: 0, z: -4.4, yaw: 180, vx: 0, vz: 0, air: 0 }); Object.assign(this.def, { x: 0, z: -6.5, yaw: 0, vx: 0, vz: 0, air: 0 }); this.off.rest = 'dribble'; this.def.rest = 'guardUp'; [this.off, this.def].forEach((a) => { a.q = []; a.goal = null; a.jt = 0; }); this.ph = 'live'; this.clock = clock || 24; this.own = this.off; this.held = false; this.sh = null; this.fl = null; this.paint = 0; this.think = 0; this.plan = null; this.keyAt = 0; this.btns(); this.board();
    if (m) this.tip('move', 'ลากซ้ายจอเพื่อเลี้ยง กดยิงค้างแล้วปล่อยในช่องเขียว', 'Drag on the left to dribble. Hold shoot, release in the green'); else this.tip('def', 'ยืนขวางห่วง กระโดดบล็อกตอนเขายิง', 'Stay between them and the hoop, jump when they shoot');
  }
  dist(a) { return Math.hypot(a.x - HX, a.z - HZ); }
  gap() { return Math.hypot(this.me.x - this.ai.x, this.me.z - this.ai.z); }
  press(id, d) {
    if (this.ph === 'ft') { if (id === 'shoot') this.ftPress(d); return; } if (this.ph !== 'live') return;
    if (id === 'shoot') { if (d && !this.sh) this.gather(this.me); else if (!d && this.sh && this.sh.by === this.me) this.release(this.me, this.t - this.sh.t0); }
    if (id === 'block' && d) this.leap(this.me); if (id === 'steal' && d) this.steal(this.me);
  }
  gather(a) { if (this.held && a === this.me) { /* ถือบอลอยู่แล้ว ยิงได้เลย */ } this.held = true; this.hx = this.hx == null || !this.wasHeld ? a.x : this.hx; this.hz = !this.wasHeld ? a.z : this.hz; this.wasHeld = true; this.sh = { by: a, t0: this.t }; a.rest = 'shootSet'; a.to('shootSet', .22); this.face(a, Math.atan2(HX - a.x, HZ - a.z) * 180 / Math.PI); }
  width(a) { const o = a === this.me ? this.ai : this.me, c = clamp(1 - (this.gap() - .65) / 1.5, 0, 1) * (o.jt ? 1.25 : 1); return clamp((this.dist(a) < 1.9 ? .2 : .15 - this.dist(a) * .009) * (1 - c * .6), .025, .2); }
  release(a, held) {
    this.sh = null; if (held < .17) { this.call('หลอกยิง หยุดเลี้ยงแล้ว เลี้ยงต่อไม่ได้', 'Pump fake. Dribble is over', '', 1.4); a.rest = 'hold'; if (Math.random() < LV(this.lv, .7, .5, .3)) this.leap(this.ai); return; }
    const w = this.width(a), d = this.def, g = this.gap(), dt = Math.abs(held - .62), v = SR.shotValue(a.x - HX, a.z - HZ); this.meter(null); this.tip(null); a.play('shoot'); a.rest = 'idle'; a.jt = this.t; this.o.sound('tap');
    if (d.jt && this.t - d.jt < .5 && g < .62 && Math.random() < .6) { this.foulShot(a, v); return; }
    const blk = d === this.me ? (d.jt && this.t - d.jt < .42 && g < 1.25) : g < 1.05 && Math.random() < LV(this.lv, .1, .22, .34) + (held > .8 ? .2 : 0); if (blk && !d.jt) this.leap(d); this.ph = 'shot'; this.btns();
    if (blk) { this.after(.12, () => { this.o.sound('hit'); this.call('บล็อก', 'Blocked', d === this.me ? 'ok' : 'bad', 1.3); this.toss([a.x + rnd(-2, 2), .13, a.z + rnd(1, 2.4)], .8, .5, () => this.loose()); }); this.from = this.hands(a); return; }
    const make = dt < w ? true : Math.random() < clamp(.5 - (dt - w) * 2.6, .04, .5); this.after(.2, () => this.shoot(a, make, () => { if (make) { this.r.add(a === this.me ? 0 : 1, v); this.o.sound('net'); this.call(v === 3 ? 'นอกเส้น 3 แต้ม' : 'ในเส้น 2 แต้ม', v === 3 ? 'Behind the arc: 3' : 'Inside the arc: 2', a === this.me ? 'ok' : 'bad'); this.pop(new T.Vector3(0, 3.7, HZ), '+' + v, a === this.me ? 'ok' : 'bad'); this.next(); } else { this.o.sound('rim'); const q = Math.random() * 6.3, l = rnd(1.2, 3); this.toss([clamp(Math.cos(q) * l, -6, 6), .13, HZ + Math.abs(Math.sin(q)) * l + .6], .9, .7, () => this.loose()); } }));
  }
  shoot(a, make, f) { const p = this.hands(a), d = this.dist(a); this.from = null; this.fly(p, make ? [HX, RIM + .02, HZ] : [HX + rnd(-1, 1) * .26, RIM + .12, HZ + rnd(-.3, .3)], .62 + d * .055, .7 + d * .17, () => { if (make) this.fly([HX, RIM, HZ], [HX, .13, HZ + .2], .5, 0, null); f(); }); }
  hands(a) { const l = a.hand('L'), r = a.hand('R', new T.Vector3()); return l.add(r).multiplyScalar(.5).toArray(); }
  fly(p, q, T_, h, f) { this.fl = { t0: this.t, T: T_, a: p, b: q, h, f }; }
  toss(q, T_, h, f) { this.fly(this.ball.position.toArray(), [walkX(q[0]), q[1], walkZ(q[2])], T_, h, f); }
  /** บอลหลุดจากห่วง/บล็อก: ใครใกล้กว่าได้ */
  loose() {
    this.ph = 'loose'; this.lt = this.t; this.off.rest = this.def.rest = 'ready'; this.held = this.wasHeld = false;
  }
  grab(a) {
    this.o.sound('tap'); const off = a === this.off; this.own = a; a.jt = 0; if (off) { this.call('รีบาวด์รุก นาฬิกา 14 วินาที', 'Offensive board: 14 on the clock', a === this.me ? 'ok' : 'bad', 1.5); this.ph = 'live'; this.clock = 14; this.held = this.wasHeld = false; this.sh = null; this.paint = 0; a.rest = 'dribble'; this.def.rest = 'guardUp'; this.plan = null; this.btns(); }
    else { this.call(a === this.me ? 'รีบาวด์รับ' : 'เสียรีบาวด์', 'Defensive board', a === this.me ? 'ok' : 'bad', 1.4); a.rest = 'hold'; this.next(); }
  }
  next() { this.ph = 'dead'; this.sh = null; this.meter(null); this.held = this.wasHeld = false; const k = this.r.next(); this.board(); if (k === 'match') { const w = this.r.winner === 0; this.o.sound('whistle'); this.after(1, () => this.call(w ? 'หมดเวลา ชนะ' : 'หมดเวลา แพ้', w ? 'Final: you win' : 'Final: you lose', w ? 'ok' : 'bad', 3)); this.finish(w, this.r.pts[0] + ' – ' + this.r.pts[1]); return; } if (k === 'overtime') this.after(1.6, () => this.call('เสมอ ต่อเวลา', 'Tied: overtime', '', 1.8)); this.after(2, () => this.start()); }
  viol(th, en) { this.o.sound('whistle'); this.call(th, en, this.off === this.me ? 'bad' : 'ok', 2.4); this.off.vx = this.off.vz = this.def.vx = this.def.vz = 0; this.off.rest = 'hold'; this.next(); }
  leap(a) { if (a.jt) return; a.jt = this.t; a.to('block', .16); a.rest = 'block'; }
  steal(a) {
    if (this.t < (a.sc || 0)) return; a.sc = this.t + .9; a.to('push', .12); if (this.gap() > 1.25 || this.held) return; const p = Math.random();
    if (p < (a === this.me ? .38 : LV(this.lv, .16, .25, .34))) { this.o.sound('hit'); this.call('แย่งบอลได้', 'Steal', a === this.me ? 'ok' : 'bad', 1.5); this.own = a; a.rest = 'hold'; this.next(); }
    else if (p > .72) { const bonus = this.r.foul(a === this.me ? 0 : 1); this.o.sound('whistle'); if (bonus) { this.call('ฟาวล์ทีมครบ 5 ได้ลูกโทษ', 'Fifth team foul: free throws', a === this.me ? 'bad' : 'ok', 1.8); this.ft(2); } else { this.call('ฟาวล์ ตีมือ', 'Reach-in foul', a === this.me ? 'bad' : 'ok', 1.6); this.ph = 'dead'; this.board(); const c = Math.max(14, this.clock); this.after(1.6, () => this.start(c)); } }
  }
  foulShot(a, v) { this.o.sound('whistle'); this.r.foul(a === this.me ? 1 : 0); this.call('ฟาวล์ตอนยิง ได้ลูกโทษ ' + v + ' ลูก', 'Shooting foul: ' + v + ' free throws', a === this.me ? 'ok' : 'bad', 1.9); this.ft(v); }
  ft(n) { this.ph = 'dead'; this.sh = null; this.meter(null); this.after(1.5, () => { this.ph = 'ft'; this.fn = n; this.fc = 0; this.held = true; this.own = this.off; Object.assign(this.off, { x: 0, z: -8.15, yaw: 180, vx: 0, vz: 0, rest: 'shootSet', jt: 0, air: 0 }); Object.assign(this.def, { x: 3.1, z: -10.4, yaw: -90, vx: 0, vz: 0, rest: 'idle', jt: 0, air: 0 }); this.btns(); this.board(); this.ftNext(); }); }
  ftNext() { if (this.fc >= this.fn) { this.next(); return; } this.fp = null; this.own = this.off; this.fl = null; this.off.rest = 'shootSet'; if (this.off === this.ai) this.after(1.1, () => this.ftShoot(Math.random() < LV(this.lv, .6, .72, .82))); }
  ftPress(d) { if (this.off !== this.me || this.fc >= this.fn || this.fl) return; if (d && this.fp == null) this.fp = this.t; else if (!d && this.fp != null) { const h = this.t - this.fp; this.fp = null; this.meter(null); this.ftShoot(Math.abs(h - .62) < .1); } }
  ftShoot(make) { this.fc++; this.off.play('shoot'); this.off.rest = 'idle'; this.after(.3, () => this.shoot(this.off, make, () => { const i = this.off === this.me ? 0 : 1; if (make) { this.r.add(i, 1); this.o.sound('net'); this.pop(new T.Vector3(0, 3.7, HZ), '+1', i ? 'bad' : 'ok'); } else this.o.sound('rim'); this.board(); this.after(.9, () => this.ftNext()); })); }
  step(dt) {
    const me = this.me, ai = this.ai, off = this.off, ax = this.axis(), live = this.ph === 'live'; let v = { x: 0, z: 0 };
    if (live || this.ph === 'loose' || this.ph === 'shot') { const sp = me.jt ? 1 : this.sh && this.sh.by === me ? .5 : me === off ? 4.5 : 4.7; v = { x: ax.x * sp, z: ax.y * sp }; me.vx = lerp(me.vx, v.x, .25); me.vz = lerp(me.vz, v.z, .25); this.aiMove(dt); } else { me.vx *= .8; me.vz *= .8; ai.vx *= .8; ai.vz *= .8; }
    const look = (a, x, z, k) => this.face(a, Math.atan2(x - a.x, z - a.z) * 180 / Math.PI, k);
    if (live) {
      this.clock -= dt; look(off, HX, HZ, .12); look(this.def, off.x, off.z, .2); if (Math.ceil(this.clock) !== this.sc) { this.sc = Math.ceil(this.clock); if (this.sc <= 5 && this.sc > 0) this.o.sound('tick'); this.board(); }
      if (this.held && off === me) { if (Math.hypot(me.x - this.hx, me.z - this.hz) > .9) { this.viol('แทรเวลลิง: ถือบอลเดินเกิน', 'Travelling: moved without dribbling'); } }
      if (this.ph === 'live') { if (this.clock <= 0) this.viol('หมด 24 วินาที', 'Shot clock violation'); else if (Math.abs(off.x) > 7.5 || off.z < -14) this.viol('ออกนอกสนาม', 'Out of bounds'); else if (off.z > 0) this.viol('บอลกลับแดนหลัง', 'Backcourt violation'); else { if (Math.abs(off.x) < 2.45 && off.z < -8.2 && !this.sh) this.paint += dt; else this.paint = 0; if (this.paint > 3) this.viol('ยืนใต้ห่วงเกิน 3 วินาที', 'Three seconds in the key'); } }
      if (this.sh && this.sh.by === me && this.ph === 'live') { const h = this.t - this.sh.t0, w = this.width(me); this.meter(h / 1.1, (.62 - w) / 1.1, (.62 + w) / 1.1); if (h > 1.05) this.release(me, h); }
    }
    if (this.ph !== 'ft') { const g = this.gap(); if (g < .62 && g > .01) { const k = (.62 - g) / g * .5, dx = (me.x - ai.x) * k, dz = (me.z - ai.z) * k; me.x += dx; me.z += dz; ai.x -= dx; ai.z -= dz; }
    }
    if (this.ph === 'loose') { const p = this.ball.position, a = Math.hypot(me.x - p.x, me.z - p.z), b = Math.hypot(ai.x - p.x, ai.z - p.z); look(me, p.x, p.z, .2); look(ai, p.x, p.z, .2); if (Math.min(a, b) < .65) this.grab(a < b ? me : ai); }
    if (this.ph === 'ft' && this.fp != null) { const h = this.t - this.fp; this.meter(h / 1.1, .52 / 1.1, .72 / 1.1); if (h > 1.05) this.ftPress(false); }
    [me, ai].forEach((a) => { a.x = walkX(a.x); a.z = walkZ(a.z); if (a.jt) { const u = (this.t - a.jt) / .62; a.air = u < 1 ? 4 * u * (1 - u) * .5 : 0; if (u >= 1) { a.jt = 0; if (a.rest === 'block') a.rest = a === off ? 'idle' : 'guardUp'; } } }); this.stepMen(dt);
    const b = this.ball, f = this.fl; if (f) { const u = clamp((this.t - f.t0) / f.T, 0, 1); b.position.set(lerp(f.a[0], f.b[0], u), lerp(f.a[1], f.b[1], u) + 4 * u * (1 - u) * f.h, lerp(f.a[2], f.b[2], u)); b.rotation.x += dt * 9; if (u >= 1) { this.fl = null; if (f.f) f.f(); } } else if (this.ph !== 'loose' && (this.ph !== 'dead' || this.own.rest === 'hold') && (this.ph !== 'shot' || this.from !== null)) { const a = this.own; if (this.held || a.rest === 'hold') b.position.fromArray(this.hands(a)).add(new T.Vector3(Math.sin(a.yaw * Math.PI / 180) * .1, .05, Math.cos(a.yaw * Math.PI / 180) * .1)); else { a.hand('R', b.position); const u = Math.abs(Math.sin(this.t * 7)), y = a.yaw * Math.PI / 180; b.position.x += Math.sin(y) * .14; b.position.z += Math.cos(y) * .14; b.position.y = lerp(.125, b.position.y - .1, u); if (u < .12 && !this.bd) { this.bd = 1; this.o.sound('dribble'); } else if (u > .5) this.bd = 0; } }
    const c = this.cam, tz = Math.max(me.z, -9), k = 1 - Math.exp(-dt * 4); c[0] = lerp(c[0], me.x * .62, k); c[2] = lerp(c[2], tz + 6.6, k); this.stage.aim([c[0], 4.1, c[2]], [c[0] * .7, 1.75, c[2] - 9]);
  }
  aiMove(dt) {
    const a = this.ai, me = this.me, s = LV(this.lv, 3.3, 3.9, 4.4); let tx = a.x, tz = a.z, sp = s;
    if (this.ph === 'loose') { tx = this.ball.position.x; tz = this.ball.position.z; } else if (this.ph === 'shot') { tx = a.x; tz = a.z; } else if (this.off === me) { const d = Math.hypot(HX - me.x, HZ - me.z) || 1, g = Math.min(d * .5, this.held ? .72 : 1.05); tx = me.x + (HX - me.x) / d * g; tz = me.z + (HZ - me.z) / d * g; if (this.sh && !a.jt && this.t - this.sh.t0 > .5 && this.gap() < 1.3 && Math.random() < dt * LV(this.lv, .35, .8, 1.7)) this.leap(a); if (!this.held && this.gap() < 1.1 && Math.random() < dt * LV(this.lv, .12, .22, .32)) this.steal(a); }
    else { // บุก: เลี้ยงหาช่องแล้วยิง
      if (this.sh) { const h = this.t - this.sh.t0; sp = 0; if (h > this.sh.at) this.release(a, this.sh.at + rnd(-1, 1) * LV(this.lv, .16, .11, .08)); } else { if (!this.plan || this.t > this.plan.t || Math.hypot(this.plan.x - a.x, this.plan.z - a.z) < .4) { const in_ = Math.random() < .5; this.plan = { x: in_ ? rnd(-1.6, 1.6) : rnd(-6, 6), z: in_ ? rnd(-11.3, -9.6) : rnd(-9, -5), t: this.t + rnd(.9, 1.7) }; this.think++; } tx = this.plan.x; tz = this.plan.z; const g = this.gap(), d = this.dist(a); if ((this.think > 1 && (g > 1.7 || (d < 2 && this.think > 2) || this.think > 5)) || this.clock < 4) { this.gather(a); this.sh.at = .62; } }
    }
    const d = Math.hypot(tx - a.x, tz - a.z), v = Math.min(sp, d * 6) * (a.jt ? .3 : 1); a.vx = lerp(a.vx, d > .05 ? (tx - a.x) / d * v : 0, .18); a.vz = lerp(a.vz, d > .05 ? (tz - a.z) / d * v : 0, .18);
  }
}

const KIND = { football: Penalty, basketball: Hoops }, MORE = 'swimming athletics cycling golf shooting weightlifting wrestling gymnastics dance baseball'.split(' ');
export async function createGame(stage, root, sport, o) {
  if (!KIND[sport]) { const m = MORE.includes(sport) ? await import('./sport-play-more.js') : sport === 'tennis' ? await import('./sport-play-tennis.js') : COURTS[sport].ball ? await import('./sport-play-rally.js') : await import(sport === 'boxing' ? './sport-play-box.js' : './sport-play-fight.js'); Object.assign(KIND, m.GAMES); }
  if (sport === 'boxing' && whoOf(sport) === 'f') await faceReady('f'); const g = new KIND[sport](stage, root, sport, o); g.padRest(); return g;
}
