/* music-sound.js — เสียงของ music.html: เสียงอัดจริงจาก assets/music/ (โหลดไม่ได้/ยังไม่ทัน = เสียงสังเคราะห์ในไฟล์นี้) · กฎ: docs/rules/music.md */
let ctx, out; const bufs = new Map(), files = new Map(), real = new Map();
const freq = (m) => 440 * 2 ** ((m - 69) / 12);

/* ทางเดินเสียง: ระดับรวม + เสียงก้องของห้อง → ตัวกันเสียงแตก */
function chain(c) {
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(c.destination);
  const g = c.createGain(); g.gain.value = .8; g.connect(comp);
  const n = c.sampleRate * 1.3 | 0, ir = c.createBuffer(2, n, c.sampleRate);
  for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += .35 * (Math.random() * 2 - 1 - l); d[i] = l * Math.exp(-5.5 * i / n); } }
  const rv = c.createConvolver(), wet = c.createGain(); rv.buffer = ir; wet.gain.value = .22; g.connect(rv); rv.connect(wet); wet.connect(comp); return g;
}
/* เสียงปรบมือ: คนละจังหวะ คนละความแหลม ซ้อนกันแล้วค่อยๆ ซา */
let claps;
function applause(sr) {
  const sec = 4.6, d = new Float32Array(sr * sec | 0);
  for (let p = 0; p < 70; p++) {
    const gap = .19 + Math.random() * .13, w = 2 * Math.PI * (900 + Math.random() * 1500) / sr, r = Math.exp(-w / 3.2), c1 = 2 * r * Math.cos(w), c2 = -r * r, far = .25 + Math.random() * .75, stop = 2.4 + Math.random() * 2, len = sr * .035 | 0;
    for (let t = Math.random() * .7; t < stop; t += gap * (.9 + Math.random() * .2)) { let a = 0, b = 0; const at = t * sr | 0, v = far * Math.min(1, (stop - t) / 1.2); for (let i = 0; i < len && at + i < d.length; i++) { const y = (Math.random() * 2 - 1) * Math.exp(-i / sr * 190) + c1 * a + c2 * b; b = a; a = y; d[at + i] += y * v; } }
  }
  return norm(d, .6);
}
/** ปรบมือตอนจบเพลง · many = คนดูเยอะ (สองชุดซ้อนซ้ายขวา) */
export function clap(many) {
  if (!unlock()) return; if (!claps) { claps = ctx.createBuffer(1, ctx.sampleRate * 4.6 | 0, ctx.sampleRate); claps.copyToChannel(applause(ctx.sampleRate), 0); }
  for (const [pan, rate, v] of many ? [[-.6, 1, .34], [.6, .93, .34], [0, 1.08, .24]] : [[0, 1.04, .16]]) { const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner && ctx.createStereoPanner(); s.buffer = claps; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); s.start(ctx.currentTime + .25); }
}
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* Safari เก่า */ }
    ctx = new AC({ latencyHint: 'interactive' });
    out = chain(ctx);
  }
  if (ctx.state !== 'running') ctx.resume();
  return true;
}
function norm(d, peak) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return d; }

/* สายเปียโน: ฮาร์มอนิกยืดตามความแข็งของสาย หายเร็วไม่เท่ากัน + เสียงค้อนกระทบ */
function piano(m, sr) {
  const f = freq(m), len = Math.min(4.5, 1.2 + 3.6 * (108 - m) / 70), n = sr * len | 0, d = new Float32Array(n), B = .00018 * 2 ** ((m - 48) / 14);
  const life = 5.5 * 2 ** (-(m - 45) / 20), parts = Math.min(18, Math.floor(sr * .42 / f));
  for (let p = 1; p <= parts; p++) {
    const fp = f * p * Math.sqrt(1 + B * p * p); if (fp > sr * .45) break;
    const amp = (Math.abs(Math.sin(Math.PI * p / 7.6)) + .06) / p ** 1.05 * Math.exp(-fp / 5200), tau = life / (1 + .32 * (p - 1));
    for (const det of [-.00022, .00025]) {
      const w = 2 * Math.PI * fp * (1 + det) / sr, k = 2 * Math.cos(w); let a = 0, b = Math.sin(w), e1 = amp * .62, e2 = amp * .38;
      const q1 = Math.exp(-1 / (sr * tau * .22)), q2 = Math.exp(-1 / (sr * tau));
      for (let i = 0; i < n; i++) { d[i] += b * (e1 + e2); const c = k * b - a; a = b; b = c; e1 *= q1; e2 *= q2; }
    }
  }
  norm(d, 1); let l = 0; const hn = sr * .035 | 0, ka = sr * .002, tail = sr * .08;
  for (let i = 0; i < hn; i++) { l += .16 * (Math.random() * 2 - 1 - l); d[i] = d[i] * Math.min(1, i / ka) + l * .5 * Math.exp(-6 * i / hn); }
  for (let i = 0; i < tail; i++) d[n - 1 - i] *= i / tail;
  return norm(d, .5);
}
/* ลูกระนาด: แท่งไม้ เสียงหลักกับเสียงคู่ที่หายเร็ว + เสียงไม้กระทบ */
function ranat(m, sr) {
  const f = freq(m), n = sr * 1.1 | 0, d = new Float32Array(n), life = 9 + (m - 54) * .28;
  for (const [k, a, q] of [[1, 1, 1], [2.76, .34, 3.2], [5.4, .16, 6]]) for (let i = 0; i < n; i++) d[i] += a * Math.sin(2 * Math.PI * f * k * i / sr) * Math.exp(-i / sr * life * q);
  for (let i = 0; i < n; i++) d[i] = (d[i] + (Math.random() * 2 - 1) * .3 * Math.exp(-i / sr * 420)) * Math.min(1, i / 30) * Math.min(1, (n - i) / (sr * .05)); return norm(d, .6);
}
/* ลูกฆ้อง: โลหะมีปุ่ม เสียงหลักยาว เสียงคู่หายเร็ว (ใช้เมื่อโหลดเสียงอัดไม่ได้) */
function khong(m, sr) {
  const f = freq(m), n = sr * 2.2 | 0, d = new Float32Array(n);
  for (const [k, a, q] of [[1, 1, 2.2], [2.02, .3, 4], [2.74, .22, 7], [4.1, .1, 12]]) for (let i = 0; i < n; i++) d[i] += a * Math.sin(2 * Math.PI * f * k * i / sr) * Math.exp(-i / sr * q);
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / 60) * Math.min(1, (n - i) / (sr * .1)); return norm(d, .55);
}
/* สายกีตาร์: Karplus–Strong ดีดห่างจากหย่อง + เสียงสะท้อนในกล่อง */
function guitar(m, sr) {
  const f = freq(m), n = sr * 3 | 0, d = new Float32Array(n), P = sr / f - .5, N = Math.floor(P), fr = P - N, r = new Float32Array(N + 1); let l = 0;
  for (let i = 0; i <= N; i++) { l += .55 * (Math.random() * 2 - 1 - l); r[i] = l; }
  const ex = r.slice(), pk = Math.max(1, N * .2 | 0); for (let i = 0; i <= N; i++) r[i] = ex[i] - ex[(i + N + 1 - pk) % (N + 1)];
  const damp = .9985 - .0022 * (m - 40) / 40; let j = 0, y1 = 0, b1 = 0, b2 = 0; const w = 2 * Math.PI * 105 / sr, R = .994, c1 = 2 * R * Math.cos(w), c2 = -R * R;
  for (let i = 0; i < n; i++) {
    const a = r[j], b = r[(j + 1) % (N + 1)], v = a * (1 - fr) + b * fr, y = damp * (.5 * v + .5 * y1); y1 = v; r[j] = y; j = (j + 1) % (N + 1);
    const body = v * .02 + c1 * b1 + c2 * b2; b2 = b1; b1 = body; d[i] = v + body * .5;
  }
  const tail = sr * .1; for (let i = 0; i < tail; i++) d[n - 1 - i] *= i / tail;
  return norm(d, .5);
}
/* เครื่องสี เครื่องเป่า: เสียงที่ลากได้ไม่จบ · ไฟล์และเสียงสังเคราะห์มีหัวเสียง .5 วิ แล้ววนช่วง LOOP วิ (tools/music/build-samples.py) */
const LOOP = 1.2, FROM = .75, HOLD = { violin: 1, duang: 1, khlui: 1, khaen: 1 };
const drone = (parts) => (m, sr) => { // ปัดความถี่ให้ครบรอบพอดีในช่วงที่วน
  const n = sr * 3 | 0, d = new Float32Array(n), f = Math.round(freq(m) * LOOP) / LOOP; parts.forEach((a, k) => { if (f * (k + 1) < sr * .45) for (let i = 0; i < n; i++) d[i] += a * Math.sin(2 * Math.PI * f * (k + 1) * i / sr); });
  for (let i = 0; i < sr * .06; i++) d[i] *= i / (sr * .06); return norm(d, .45);
}, violin = drone([1, .7, .55, .4, .32, .2, .14, .1]), duang = drone([.5, .8, 1, .7, .5, .35, .2]), khlui = drone([1, .28, .12, .03]), khaen = drone([1, .8, .7, .55, .45, .35, .25, .2, .15]);
const DRUM = {
  kick: (t, s) => Math.sin(2 * Math.PI * (48 * t + 5.2 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 8) + s.n * .35 * Math.exp(-t * 260),
  snare: (t, s) => (Math.sin(2 * Math.PI * 187 * t) * .55 + Math.sin(2 * Math.PI * 331 * t) * .3) * Math.exp(-t * 24) + s.hp(.35) * .75 * Math.exp(-t * 17),
  tom1: (t, s) => Math.sin(2 * Math.PI * (156 * t + 1.5 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 7.5) + s.n * .16 * Math.exp(-t * 90),
  tom2: (t, s) => Math.sin(2 * Math.PI * (120 * t + 1.5 * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 6.2) + s.n * .16 * Math.exp(-t * 90),
  floor: (t, s) => Math.sin(2 * Math.PI * (82 * t + 1.6 * (1 - Math.exp(-t * 18)))) * Math.exp(-t * 4.6) + s.n * .14 * Math.exp(-t * 80),
  hihat: (t, s) => s.hp(.8) * (Math.exp(-t * 42) + .12 * Math.exp(-t * 14)) + s.metal(t, 430) * .22 * Math.exp(-t * 40),
  crash: (t, s) => s.hp(.6) * (.75 * Math.exp(-t * 2.6) + .5 * Math.exp(-t * 14)) + s.metal(t, 310) * .2 * Math.exp(-t * 2.2),
  ride: (t, s) => s.hp(.8) * (.18 * Math.exp(-t * 1.9) + .5 * Math.exp(-t * 60)) + s.metal(t, 520) * .3 * Math.exp(-t * 2.4),
  // ฉิ่ง: ฝาโลหะเปิดกังวาน · ฉับ: ประกบปิดเสียง · กลองแขก (ใช้เมื่อโหลดเสียงอัดไม่ได้)
  ching: (t, s) => cup(t, 1.5) + s.hp(.8) * .25 * Math.exp(-t * 200),
  chap: (t, s) => cup(t, 28) * .8 + s.hp(.7) * .5 * Math.exp(-t * 70),
  ting: (t, s) => Math.sin(2 * Math.PI * (235 * t + .6 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 13) + s.n * .2 * Math.exp(-t * 180),
  thum: (t, s) => Math.sin(2 * Math.PI * (128 * t + .9 * (1 - Math.exp(-t * 25)))) * Math.exp(-t * 7) + s.n * .16 * Math.exp(-t * 120),
  jo: (t, s) => Math.sin(2 * Math.PI * 340 * t) * .7 * Math.exp(-t * 30) + s.hp(.4) * .5 * Math.exp(-t * 60),
  ja: (t, s) => Math.sin(2 * Math.PI * 270 * t) * .7 * Math.exp(-t * 26) + s.hp(.3) * .5 * Math.exp(-t * 50)
};
const cup = (t, q) => [[2350, 1, 1], [2362, .7, 1.1], [5480, .5, 1.8], [8930, .28, 3]].reduce((a, [f, v, k]) => a + v * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * q * k), 0);
/* เมโทรนอม: 1 = จังหวะแรกของห้อง */
const click = (id, sr) => { const n = sr * .06 | 0, d = new Float32Array(n), f = id ? 1660 : 1110; for (let i = 0; i < n; i++) d[i] = Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / sr * 90) * Math.min(1, i / 40); return norm(d, .5); };
const LEN = { kick: .7, snare: .45, tom1: .8, tom2: .9, floor: 1.2, hihat: .35, crash: 2.4, ride: 2.4, ching: 2.2, chap: .3, ting: .5, thum: .8, jo: .3, ja: .3 };
function drum(id, sr) {
  const n = sr * LEN[id] | 0, d = new Float32Array(n); let lp = 0;
  const s = { n: 0, hp(k) { lp += k * (s.n - lp); return s.n - lp; }, metal: (t, f) => [1, 1.342, 1.4, 1.827, 2.43, 3.17].reduce((a, r) => a + Math.sign(Math.sin(2 * Math.PI * f * r * t)), 0) / 6 };
  for (let i = 0; i < n; i++) { s.n = Math.random() * 2 - 1; d[i] = DRUM[id](i / sr, s) * Math.min(1, (n - i) / (sr * .04)); }
  return norm(d, id === 'kick' ? .95 : .7);
}
function buf(kind, id) {
  const k = kind + id; if (bufs.has(k)) return bufs.get(k);
  const data = { piano, guitar, khim: guitar, uke: guitar, jakhe: guitar, bass: guitar, ranat, marimba: ranat, khong, violin, duang, khlui, khaen, drum, click }[kind](id, ctx.sampleRate), b = ctx.createBuffer(1, data.length, ctx.sampleRate); b.getChannelData(0).set(data); bufs.set(k, b); return b;
}
/* เสียงอัดจริง: เปียโน/กีตาร์มีไฟล์ทุก 3 ครึ่งเสียง โน้ตระหว่างนั้นเปลี่ยนความเร็วจากไฟล์ที่ใกล้สุด */
const near = (m, lo, hi) => Math.max(lo, Math.min(hi, lo + 3 * Math.round((m - lo) / 3)));
const base = (kind, id) => (kind === 'piano' ? near(id, 21, 108) : kind === 'guitar' ? near(id, 40, 79) : kind === 'ranat' ? near(id, 54, 90) : kind === 'khong' ? near(id, 60, 87) : kind === 'khim' ? near(id, 51, 78) : kind === 'uke' ? near(id, 60, 78) : kind === 'marimba' ? near(id, 48, 93) : kind === 'jakhe' ? near(id, 45, 78) : kind === 'bass' ? near(id, 28, 49) : kind === 'violin' ? near(id, 55, 82) : kind === 'duang' ? near(id, 64, 82) : kind === 'khlui' ? near(id, 69, 87) : kind === 'khaen' ? near(id, 55, 79) : id), synth = (kind, id) => id === 'ching' || id === 'chap' || kind === 'click'; // ฉิ่งกับเมโทรนอมไม่มีไฟล์ ใช้เสียงสังเคราะห์
function bytes(k) {
  if (!files.has(k)) files.set(k, fetch(`assets/music/${k}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { files.delete(k); return null; }));
  return files.get(k);
}
async function sample(k) {
  if (real.has(k)) return true;
  const raw = await bytes(k); if (!raw || !ctx) return false;
  try {
    const b = await new Promise((ok, no) => { ctx.decodeAudioData(raw.slice(0), ok, no); }), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .004) i++; // บางเบราว์เซอร์ถอด MP3 แล้วมีช่วงเงียบหน้าเสียง
    real.set(k, { b, at: Math.max(0, i / b.sampleRate - .001) }); files.delete(k); return true;
  } catch (e) { return false; }
}
/* เตรียมเสียงล่วงหน้า ให้กดครั้งแรกแล้วดังทันที · ก่อนแตะครั้งแรกโหลดไฟล์รอไว้ */
let queue = [], busy = 0;
const alias = (k) => (k === 'pong' ? 'marimba' : k); // โปงลางใช้เสียงแท่งไม้ของมาริมบา
export function prepare(kind, ids) {
  kind = alias(kind);
  const own = ids.filter((i) => synth(kind, i)); if (ctx) own.forEach((i) => buf(kind, i)); ids = ids.filter((i) => !synth(kind, i));
  const all = [...new Set(ids.map((i) => kind + '-' + base(kind, i)))];
  if (!ctx) { all.forEach(bytes); return; }
  all.forEach((k) => sample(k).then((ok) => { if (ok) return; queue.push(...ids.filter((i) => kind + '-' + base(kind, i) === k).map((i) => [kind, i])); if (!busy) { busy = 1; next(); } }));
}
function next() { const q = queue.shift(); if (!q) { busy = 0; return; } buf(...q); setTimeout(next, 4); }
export const ready = () => real.size; // จำนวนเสียงจริงที่พร้อม (เทสต์)
/* เวลาเสียง (วินาที) ตอนเกิดเหตุการณ์แตะ · แตะแล้วโค้ดได้รับช้ากี่ ms หักคืนให้ */
export const now = (e) => (ctx ? ctx.currentTime - (e && e.timeStamp ? Math.max(0, Math.min(.2, (performance.now() - e.timeStamp) / 1000)) : 0) : 0);
/* เสียงที่สั่งไปแล้วกว่าจะออกลำโพงช้าเท่าไร (เครื่องบอกเอง) */
export const delay = () => (ctx && (ctx.outputLatency || ctx.baseLatency)) || 0;
function voice(c, to, kind, id, vol, pan, when, until) {
  const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, k = base(kind, id), q = real.get(kind + '-' + k); s.buffer = q ? q.b : buf(kind, id); if (q && kind !== 'drum') s.playbackRate.value = 2 ** ((id - k) / 12);
  if (HOLD[kind]) { s.loop = true; s.loopStart = FROM; s.loopEnd = FROM + LOOP; }
  g.gain.value = vol; s.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(when, q ? q.at : 0); if (until) { g.gain.setTargetAtTime(0, until, .04); s.stop(until + .3); } return { s, g };
}
/** อัดรายการเสียงทั้งเพลงลง Float32 โมโน (ไฟล์ WAV ของหน้าแต่งเพลง) · รอเสียงจริงโหลดครบก่อน */
export const RATE = 44100;
export async function render(ev, sec) {
  if (!unlock()) throw new Error('no audio'); const list = ev.filter((e) => e.id);
  await Promise.all([...new Set(list.filter((e) => !synth(e.kind, e.id)).map((e) => alias(e.kind) + '-' + base(alias(e.kind), e.id)))].map(sample));
  const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(sec * RATE), RATE), to = chain(c); list.forEach((e) => voice(c, to, alias(e.kind), e.id, e.vol, e.pan, e.t, e.end));
  return (await c.startRendering()).getChannelData(0);
}
/** when = เวลาเสียงที่ให้เริ่ม (0 = ทันที) · until = เวลาที่ให้หยุดเอง · คืนฟังก์ชันหยุด */
export function play(kind, id, vol = 1, pan = 0, when = 0, until = 0) {
  if (!unlock()) return () => {}; const { s, g } = voice(ctx, out, alias(kind), id, vol, pan, when, until);
  return (sec = .12) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.setTargetAtTime(0, t, sec / 3); s.stop(t + sec * 3); };
}

/** เสียงค้างของเครื่องสี/เครื่องเป่า: คืน {level(0–1), stop(วิ)} · level = น้ำหนักคันชักหรือลม เปลี่ยนได้ระหว่างที่ดัง */
export function hold(kind, id, vol) {
  if (!unlock()) return { level() {}, stop() {} }; const { s, g } = voice(ctx, out, kind, id, 0, 0, 0, 0), set = (v, sec) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.setTargetAtTime(v, t, sec); }; set(vol, .02);
  return { level: (v) => set(v, .035), stop(sec = .1) { set(0, sec / 3); s.stop(ctx.currentTime + sec * 3); } };
}
/* ── ไมค์: ฟังเสียงเครื่องจริง ไม่อัด ไม่เก็บ ไม่ส่งออก ── */
let mic = null;
/** cb({hz, vol, t}) ราว 30 ครั้งต่อวินาที · ไม่ได้รับอนุญาต/ไม่มีไมค์ = โยน error */
export async function listen(cb) {
  if (!unlock()) throw new Error('no audio'); deafen(); const own = mic = {}, md = navigator.mediaDevices; if (!md || !md.getUserMedia) { mic = null; throw new Error('no mic'); }
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* Safari เก่า */ }
  try {
    const s = await md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (mic !== own) return s.getTracks().forEach((t) => t.stop());
    const src = ctx.createMediaStreamSource(s), an = ctx.createAnalyser(), d = new Float32Array(an.fftSize = 4096); src.connect(an); own.s = s; own.src = src; await ctx.resume();
    own.id = setInterval(() => { an.getFloatTimeDomainData(d); cb(Object.assign(window.MusicPitch.detect(d, ctx.sampleRate), { t: performance.now() })); }, 33);
  } catch (e) { if (mic === own) deafen(); throw e; }
}
export function deafen() { if (!mic) return; clearInterval(mic.id); if (mic.src) mic.src.disconnect(); if (mic.s) mic.s.getTracks().forEach((t) => t.stop()); mic = null; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* Safari เก่า */ } }
