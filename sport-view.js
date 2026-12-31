/* sport-view.js — จอคลิป + จอเกมของหน้ากีฬา (ES module โหลดเมื่อเปิดกีฬาครั้งแรกโดย sports.js)
   ใช้ WebGL ตัวเดียว: canvas ย้ายไปมาระหว่างจอคลิปกับจอเกม · กฎ: docs/rules/sports.md */
import { propsReady } from './sport-props.js';
import { Stage, bodyReady, kitOf, setWho, whoOf } from './sport-3d.js';
import { Clip } from './sport-clip.js';
import * as ball from './sport-clips-ball.js';
import * as fight from './sport-clips-fight.js';
import { MORE } from './sport-clips-more.js';
import { createGame } from './sport-play.js';

export const CLIPS = { football: ball.football, basketball: ball.basketball, volleyball: ball.volleyball, badminton: ball.badminton, tennis: ball.tennis, 'table-tennis': ball.tabletennis, 'muay-thai': fight.muaythai, taekwondo: fight.taekwondo, boxing: fight.boxing, judo: fight.judo, bjj: fight.bjj, ...MORE };

/* ── เสียงสังเคราะห์ (ไม่มีไฟล์เสียง) ── [ชนิด, ความถี่เริ่ม, ความถี่จบ, วินาที, ความดัง] · n = เสียงซ่าผ่านตัวกรอง */
const SFX = {
  whistle: [['square', 2350, 2250, .1, .05], ['square', 2500, 2350, .32, .05, .12]], bell: [['triangle', 880, 870, 1.1, .16], ['sine', 1320, 1310, .8, .08]], kick: [['sine', 150, 55, .13, .5], ['n', 900, 300, .05, .22]], hit: [['n', 1900, 700, .06, .4], ['triangle', 420, 190, .07, .22]],
  tap: [['triangle', 980, 720, .045, .22]], tick: [['square', 1250, 1250, .03, .04]], smash: [['n', 3200, 700, .1, .55], ['triangle', 520, 150, .09, .3]], net: [['n', 1500, 420, .2, .22]], rim: [['triangle', 640, 590, .22, .22]], punch: [['n', 700, 200, .08, .6], ['sine', 130, 60, .1, .5]],
  kickhit: [['n', 1300, 260, .1, .65], ['sine', 110, 45, .14, .55]], whoosh: [['n', 480, 1500, .15, .1]], thud: [['sine', 95, 38, .24, .8], ['n', 320, 90, .14, .45]], block: [['n', 520, 260, .06, .36]], cheer: [['n', 900, 1300, 1.3, .13], ['n', 1700, 1500, 1, .07]], dribble: [['sine', 135, 70, .08, .36], ['n', 420, 160, .035, .14]],
  // จังหวะเป๊ะและไม้ตาย (Game.impact / gain)
  impact1: [['sine', 170, 62, .1, .5], ['n', 2600, 900, .05, .3]], impact2: [['sine', 140, 45, .18, .7], ['n', 1800, 380, .1, .5]], impact3: [['sine', 120, 32, .42, .9], ['n', 2400, 200, .22, .65], ['triangle', 300, 60, .2, .3]],
  perfect: [['triangle', 1320, 1330, .12, .12], ['triangle', 1980, 1990, .2, .1, .06]], ready: [['triangle', 660, 670, .1, .13], ['triangle', 880, 890, .1, .13, .09], ['triangle', 1320, 1330, .26, .13, .18]], charge: [['sine', 180, 720, .34, .16], ['n', 400, 2400, .34, .12]]
};
let ac = null, noise = null;
function sound(k, mute) {
  const L = SFX[k]; if (mute || !L) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  if (!ac) { ac = new A(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume().catch(() => {}); if (ac.state !== 'running') return;
  L.forEach(([w, f0, f1, d, v, at]) => { const t = ac.currentTime + (at || 0), g = ac.createGain(); let s, f; if (w === 'n') { s = ac.createBufferSource(); s.buffer = noise; s.loop = true; f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8; s.connect(f); f.connect(g); f = f.frequency; } else { s = ac.createOscillator(); s.type = w; s.connect(g); f = s.frequency; } f.setValueAtTime(f0, t); f.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(ac.destination); s.start(t); s.stop(t + d + .02); });
}
/** เรียกในจังหวะที่ผู้ใช้แตะ: Safari เปิดเสียงได้เฉพาะตอนนั้น */
export function unlock() { sound('tick', false); }

export class View {
  /** o: { screen, gameBox, hud, mute(), onTime(t,len), onCap(text), onEnd(), onState(playing) } */
  constructor(o) {
    this.o = o; this.cv = document.createElement('canvas'); this.cv.setAttribute('aria-hidden', 'true'); this.stage = new Stage(this.cv); this.rate = 1; this.t = 0; this.playing = false; this.clip = null; this.game = null; this.reduce = matchMedia('(prefers-reduced-motion:reduce)').matches; this.last = 0; this.on = false;
    this.loop = (n) => { if (!this.on) return; const dt = Math.max(0, Math.min(.05, (n - this.last) / 1000 || 0)); this.last = n; this.tick(dt); requestAnimationFrame(this.loop); };
    window.addEventListener('resize', () => { if (!this.playing) this.dirty = true; });
  }
  /** เลือกนักกีฬา ('m'/'f'/'' = ตามกีฬา) แล้วโหลดชุดของกีฬานี้ก่อนวาดเฟรมแรก → คืนเพศที่ใช้จริง */
  async ready(sport, who) { setWho(who); const pr = propsReady(sport); await bodyReady(sport === 'dance' ? ['m', 'f'].map((g) => kitOf(sport, 'a', 0, g).wear) : [kitOf(sport, 'a').wear]); await pr; return whoOf(sport); }
  run() { if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(this.loop); } }
  stop() { this.on = false; this.playing = false; }
  load(sport, i, lang) {
    this.quit(); if (this.cv.parentNode !== this.o.screen) this.o.screen.prepend(this.cv); if (this.clip) this.clip.dispose(); this.stage.clear(); this.stage.shake = 0; this.stage.court(sport); this.clip = new Clip(sport, CLIPS[sport][i], lang); this.stage.world.add(this.clip.group); this.t = 0; this.si = 0; this.playing = false; this.snd = this.clip.snd.slice().sort((a, b) => a.t - b.t); this.seek(0); this.run(); this.warm(sport); return this.clip.len;
  }
  seek(t) { if (!this.clip) return; this.t = Math.max(0, Math.min(this.clip.len, t)); this.si = this.snd.findIndex((s) => s.t >= this.t); if (this.si < 0) this.si = this.snd.length; this.dirty = true; }
  play(p) { if (!this.clip) return; if (p && this.t >= this.clip.len) this.seek(0); this.playing = p; this.o.onState(p); }
  tick(dt) {
    if (this.warming) return; if (this.game) { this.game.frame(dt); if (this.game) this.stage.draw(); return; }
    const c = this.clip; if (!c || (!this.playing && !this.dirty)) return; this.dirty = false;
    if (this.playing) { this.t += dt * this.rate; while (this.si < this.snd.length && this.snd[this.si].t <= this.t) sound(this.snd[this.si++].s, this.o.mute()); }
    const end = this.t >= c.len; if (end) this.t = c.len; c.at(this.t, this.stage); this.stage.draw(); this.o.onTime(this.t, c.len); this.o.onCap(c.cap(Math.min(this.t, c.len - .01))); if (end && this.playing) { this.playing = false; this.o.onState(false); this.o.onEnd(); }
  }
  async start(sport, level, lang, end) {
    this.playing = false; this.quit(); if (this.clip) { this.clip.dispose(); this.clip = null; } if (this.cv.parentNode !== this.o.gameBox) this.o.gameBox.prepend(this.cv); this.stage.shake = 0;
    const g = await createGame(this.stage, this.o.hud, sport, { lang, level, reduce: this.reduce, sound: (k) => sound(k, this.o.mute()), end }); this.game = g; this.run(); await this.warm(sport); return g;
  }
  pause(p) { if (this.game) { this.game.paused = p; this.game.keys = {}; } }
  /** มวยสากล: เตรียมเชเดอร์ก่อนวาดเฟรมแรก ระหว่างนั้นเกม/คลิปรอ แต่หน้าไม่ค้าง · โหลดฉากอื่นทับ = เลิกรอทันที */
  warm(sport) { if (sport !== 'boxing') { this.warming = null; return null; } const w = this.warming = this.stage.warm(() => this.warming === w).then(() => { if (this.warming === w) { this.warming = null; this.dirty = true; } }); return w; }
  quit() { this.warming = null; if (this.game) { this.game.dispose(); this.game = null; } }
}
