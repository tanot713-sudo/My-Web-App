/* sport-play-box.js — เกมมวยสากล: จอโล่ง ปุ่มชกปุ่มเดียว แถบเดิน กล้องซูม และฉากชนะ
   กติกา แรงหมัด และคู่ชกอยู่ที่ Strike (sport-play-fight.js) ไฟล์นี้ห้ามเปลี่ยนสมดุล · กฎ: docs/rules/sports.md */
import { icon } from './sport-play.js';
import { Strike, KEYS } from './sport-play-fight.js';
import { lerp, clamp, smooth, addPoses } from './sport-3d.js';

const SWIPE = 22, HOLD = 200;                    // พิกเซลที่นับเป็นปัด · กดนิ่งนานเท่านี้ (มิลลิวินาที) = แย็บ ไม่ต้องรอปล่อยนิ้ว
const ZOOM = .2, WIN = { wait: 1.5, len: 1.9, d: 1.2, tall: .95, side: 14 };
addPoses({ champ: { s: [-2, 0, 0], h: [2, 0], L: [165, 15, 0, 16], R: [165, 15, 0, 16], l: [6, 12, 6, 8], r: [-2, 12, 6, 8] } }); // เหมือน cheer แต่หน้าตรง ไม่เงย เห็นรอยยิ้มและแขนไม่บังหน้า

class Boxing extends Strike {
  frame(dt) { this.rdt = dt; super.frame(dt); }
  /* ── จอ ── */
  board() {
    if (!this.$hp) {
      const side = (k, th, en) => '<div class="bx-side ' + k + '" role="meter" aria-valuemin="0" aria-valuemax="100" aria-label="' + this.tx(th, en) + '"><i></i><u></u></div>';
      this.$score.innerHTML = side('a', 'พลังชีวิตเรา', 'Your health') + '<div class="bx-mid"><b></b><small></small></div>' + side('b', 'พลังชีวิตคู่แข่ง', 'Rival health'); this.$hp = [...this.$score.querySelectorAll('.bx-side')]; this.$mid = this.$score.querySelector('.bx-mid'); this._hud = '';
    }
    const t = Math.max(0, Math.ceil(this.clock || 0)), v = this.F.map((f) => [Math.max(0, Math.round(f.hp)), Math.round(f.st)]), sig = [t, this.rn, v].join(); if (sig === this._hud) return; this._hud = sig;
    this.$hp.forEach((e, i) => { const [hp, st] = v[i]; e.style.setProperty('--p', hp / 100); e.style.setProperty('--s', st / 100); e.setAttribute('aria-valuenow', hp); e.classList.toggle('tired', st < 30); });
    this.$mid.firstChild.textContent = '0:' + String(t).padStart(2, '0'); this.$mid.lastChild.textContent = this.tx('ยก ', 'R') + this.rn + '/3';
  }
  btns() {
    this.buttons([{ id: 'punch', th: 'ชก', en: 'Punch', main: 1, pos: 'b-punch' }, { id: 'guard', th: 'การ์ด', en: 'Guard', pos: 'b-guard' }, { id: 'slip', th: 'หลบ', en: 'Slip', pos: 'b-slip' }, this.powerDef('b-pow')]);
    this.bl = this.mv.map((m, i) => ({ id: m[0], key: KEYS[i] })).concat([{ id: 'guard', key: 'Space' }, { id: 'slip', key: 'KeyO' }, { id: 'power', key: 'KeyP' }]); // คีย์บอร์ดยังมีครบทุกหมัด
    this.powerBtn(); if (!this.$walk) { this.punchPad(); this.walkBar(); }
  }
  /** คำเด้ง: ใช้ช่องประกาศช่องเดียวใต้แถบบน จึงขึ้นได้ทีละคำและไม่ทับหน้า · ขึ้นเฉพาะเรื่องสำคัญ (big) */
  pop(v, s, kind, big) { if (!big) return; const last = this.last; this.call(s, s, kind, .7); this.last = last; }
  round() { super.round(); this.stroll(this.wk || 0); }
  /** วิธีเล่นของปุ่มใหม่ บอกด้วยเสียงเมื่อกดลำโพงเท่านั้น */
  tip(key, th, en) { if (key === 'fight') { th = 'เลื่อนแถบซ้ายเพื่อเดินเข้าหรือถอย แตะชกคือแย็บ แตะซ้ำคือครอส ปัดข้างคือฮุก ปัดขึ้นคืออัปเปอร์คัต เห็นวงแดงให้กดการ์ดค้างหรือหลบ'; en = 'Slide the left bar to move. Tap punch to jab, tap again for a cross, swipe sideways to hook, swipe up for an uppercut. Hold guard or slip on a red ring'; } super.tip(key, th, en); }
  /* ── ปุ่มชก: แตะ = แย็บ แตะซ้ำ = ครอส ปัดข้าง = ฮุก ปัดขึ้น = อัปเปอร์คัต ── */
  punchPad() {
    const on = (n, f) => this.$btns.addEventListener(n, f, true), mine = (e) => this.pg && this.pg.id === e.pointerId, drop = () => { if (this.pg) clearTimeout(this.pg.tm); this.pg = null; };
    on('pointerdown', (e) => { if (this.pg || this.ph !== 'fight' || !e.target.closest('[data-act="punch"]')) return; const g = this.pg = { id: e.pointerId, x: e.clientX, y: e.clientY }; g.tm = setTimeout(() => this.throw_(g, 'tap'), HOLD); });
    on('pointermove', (e) => { if (!mine(e)) return; const dx = e.clientX - this.pg.x, dy = e.clientY - this.pg.y; if (Math.hypot(dx, dy) > SWIPE) this.throw_(this.pg, Math.abs(dx) > Math.abs(dy) ? 'hook' : dy < 0 ? 'upper' : 'tap'); });
    on('pointerup', (e) => { if (mine(e)) { this.throw_(this.pg, 'tap'); drop(); } }); ['pointercancel', 'lostpointercapture'].forEach((n) => on(n, (e) => { if (mine(e)) drop(); })); this.un.push(drop);
  }
  /** หนึ่งครั้งที่แตะ = หนึ่งหมัด */
  throw_(g, k) { if (g.done) return; g.done = 1; clearTimeout(g.tm); if (k === 'tap') { const two = this.t < (this.jt || 0); this.jt = two ? 0 : this.t + .9; k = two ? 'cross' : 'jab'; } this.act(k, true); }
  act(id, down) { if (id === 'guard' && !down) this.me.grd = false; super.act(id, down); } // ปล่อยการ์ดตอนหยุดพักหรือกรรมการนับ ต้องไม่ค้าง
  press(id, d) { if (id === 'punch') { if (this.ph === 'count') super.press(id, d); else if (d && !this.pg) this.throw_({}, 'tap'); return; } super.press(id, d); } // d โดยไม่มี pg = กดด้วย Enter/โปรแกรมอ่านจอ
  /* ── แถบเดิน ── */
  walkBar() {
    const e = this.$walk = document.createElement('div'); e.className = 'pl-walk'; e.tabIndex = 0; e.setAttribute('role', 'slider'); e.setAttribute('aria-label', this.tx('เดิน', 'Move')); e.setAttribute('aria-valuemin', -1); e.setAttribute('aria-valuemax', 1); e.innerHTML = icon('chevron-left') + '<i></i>' + icon('chevron-right'); this.root.appendChild(e); this.stroll(0);
    let id = null; const to = (ev) => { const b = e.getBoundingClientRect(), k = clamp((ev.clientX - b.left - b.width / 2) / (b.width / 2 - 28), -1, 1); e.style.setProperty('--x', k); this.stroll(Math.abs(k) < .2 ? 0 : Math.sign(k)); }, off = (ev) => { if (ev.pointerId !== id) return; id = null; e.classList.remove('on'); e.style.setProperty('--x', 0); this.stroll(0); };
    e.addEventListener('pointerdown', (ev) => { if (this.ph === 'count' || id != null || this.paused) return; ev.preventDefault(); ev.stopPropagation(); id = ev.pointerId; try { e.setPointerCapture(id); } catch (x) { void x; } e.classList.add('on'); to(ev); }); // ตอนกรรมการนับ ปล่อยผ่านไปเป็นการแตะเพื่อลุก
    e.addEventListener('pointermove', (ev) => { if (ev.pointerId === id) to(ev); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => e.addEventListener(n, off));
  }
  stroll(w) { this.wk = w; this.dir = { fw: w > 0 ? 1 : 0, bk: w < 0 ? 1 : 0 }; if (this.$walk) { this.$walk.setAttribute('aria-valuenow', w); this.$walk.setAttribute('aria-valuetext', w > 0 ? this.tx('เข้า', 'Forward') : w < 0 ? this.tx('ถอย', 'Back') : this.tx('หยุด', 'Still')); } }
  /* ── กล้อง: นับด้วยเวลาจริง และเดินหลังกติกาเสมอ จึงไม่มีผลต่อระยะชก ── */
  clean(f, o, m, ctr) { if (m === this.finisher || ctr) this.zt = .32; return super.clean(f, o, m, ctr); }
  down(o) { this.zt = .6; super.down(o); }
  step(dt) { super.step(dt); if (this.win) this.victory(this.rdt); else if (!this.o.reduce) this.lens(this.rdt); }
  /** ซูมสั้นๆ หลังหมัดหนักเข้าเป้า · คู่ชกเริ่มง้างเมื่อไร กล้องถอยกลับทันที */
  lens(dt) {
    this.zt = (this.zt || 0) - dt; const go = this.zt > 0 && !this.tl; this.zm = lerp(this.zm || 0, go ? 1 : 0, 1 - Math.exp(-dt * (go ? 18 : this.tl ? 16 : 7))); if (this.zm < .002) return;
    const s = this.stage, k = this.zm * ZOOM; s.pos.x = lerp(s.pos.x, this.cx, k); s.pos.y = lerp(s.pos.y, 1.3, k); s.pos.z *= 1 - k; s.look.y += .8 * k;
  }
  /* ── ฉากชนะ ── */
  finish(win, line) {
    if (!win) { super.finish(win, line); return; } if (this.done) return; this.done = true; this.buttons([]); this.cue(null); this.meter(null); this.tip(null);
    this.after(WIN.wait, () => { const end = () => { if (this.over) return; this.over = true; this.o.end({ win, line, last: this.last }); }, skip = (e) => { if (!this.paused && this.win.t > .25 && !(e.type === 'keydown' && (e.repeat || e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey))) end(); };
      this.win = { t: 0, end }; this.me.rest = 'champ'; this.stage.shake = 0; this.root.classList.add('win'); [[this.root, 'click'], [window, 'keydown']].forEach(([t, n]) => { t.addEventListener(n, skip); this.un.push(() => t.removeEventListener(n, skip)); }); });
  }
  victory(dt) {
    const w = this.win, me = this.me, s = this.stage; w.t += dt; this.face(me, WIN.side, 1 - Math.exp(-dt * 9)); if (w.t >= WIN.len) { w.end(); return; } if (this.o.reduce) return;
    const h = me.headTop(), k = smooth(clamp(w.t / .6, 0, 1)), a = WIN.side * Math.PI / 180, tall = this.root.clientHeight > this.root.clientWidth, d = tall ? WIN.tall : WIN.d, to = [h.x + Math.sin(a) * d, h.y - .1, h.z + Math.cos(a) * d]; s.pos.set(lerp(s.pos.x, to[0], k), lerp(s.pos.y, to[1], k), lerp(s.pos.z, to[2], k)); s.look.set(lerp(s.look.x, h.x, k), lerp(s.look.y, h.y - (tall ? .2 : .06), k), lerp(s.look.z, h.z, k));
  }
  dispose() { super.dispose(); this.root.classList.remove('win'); }
}
export const GAMES = { boxing: Boxing };
