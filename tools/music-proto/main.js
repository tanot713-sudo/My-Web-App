/* ต้นแบบ: ห้องซ้อม 3D — กล้อง, การแตะ, ปุ่ม */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './models.js';
import * as S from './sound.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new T.Vector3(x, y, z), msg = $('msg');
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { msg.textContent = 'เครื่องนี้เปิดภาพ 3 มิติไม่ได้'; throw e; }
document.body.prepend(R.domElement); const cv = R.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', 'เครื่องดนตรี 3 มิติ');
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .3, 200), calm = matchMedia('(prefers-reduced-motion: reduce)');
{ const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .55; p.dispose(); }
const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(), spot = new T.SpotLight('#ffe2b8', 4.4, 0, .36, .55, 0), rim = new T.DirectionalLight('#ffb9a0', 1.3);
sun.position.set(-11, 26, 15); spot.position.set(-9, 40, 20); rim.position.set(14, 16, -22); scene.add(hemi, sun, sun.target, spot, spot.target, rim);
for (const l of [sun, spot]) { l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0003; l.shadow.normalBias = .025; l.shadow.radius = 4; }
spot.shadow.camera.near = 12; spot.shadow.camera.far = 80;

/* ── ฉาก 3 แบบ: ห้องซ้อม · เวทีคอนเสิร์ต · สว่าง (สีของเว็บ) ── */
const floorTex = () => M.tex(1024, 1024, (g) => { for (let i = 0; i < 8; i++) { let y = -Math.random() * 500; while (y < 1024) { const h = 380 + Math.random() * 420; g.fillStyle = `hsl(${27 + Math.random() * 6},${38 + Math.random() * 10}%,${40 + Math.random() * 9}%)`; g.fillRect(i * 128, y, 128, h); g.strokeStyle = '#4a2c14'; for (let k = 0; k < 16; k++) { g.globalAlpha = .1 + Math.random() * .14; g.lineWidth = 1 + Math.random() * 2; const x = i * 128 + Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 8 - 4, y + h); g.stroke(); } g.globalAlpha = .55; g.lineWidth = 2; g.strokeRect(i * 128, y, 128, h); g.globalAlpha = 1; y += h; } } }, [15, 15]);
const vgrad = (g, stops) => { const l = g.createLinearGradient(0, 0, 0, 512); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, g.canvas.width, 512); };
let planks; const disc = (r, y, mat) => { const m = new T.Mesh(new T.CircleGeometry(r, 96).rotateX(-Math.PI / 2), mat); m.position.y = y; m.receiveShadow = true; return m; };
const around = (map, more) => { const m = new T.Mesh(new T.CylinderGeometry(90, 90, 90, 64, 1, true), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, ...more })); m.position.y = 45; return m; };
const LOOKS = {
  room: { hemi: ['#fff3de', '#5a4a38', .7], sun: ['#ffe9c8', 2.6], env: .55, exp: 1.02, build: () => [disc(92, 0, M.std('#ffffff', .82, 0, { map: planks || (planks = floorTex()) })), around(M.tex(64, 512, (g) => { vgrad(g, [[0, '#1f4541'], [.62, '#3f7d74'], [.86, '#4a8a80']]); g.fillStyle = '#24504a'; g.fillRect(0, 462, 64, 50); g.fillStyle = '#e8d9b8'; g.fillRect(0, 458, 64, 4); })), disc(12.6, .03, M.std('#ffffff', 1, 0, { map: M.tex(1024, 1024, (g) => { [[512, '#d9c7a0'], [490, '#8c3b2e'], [430, '#d9c7a0'], [418, '#264d49'], [250, '#d9c7a0'], [240, '#8c3b2e']].forEach(([r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(512, 512, r, 0, 7); g.fill(); }); }) }))] },
  stage: { hemi: ['#ffcfc0', '#4a1518', .42], spot: 1, env: .42, exp: 1.05, build: () => [disc(92, 0, M.std('#a8705c', .62, 0, { map: planks || (planks = floorTex()) })), around(M.tex(256, 512, (g) => { vgrad(g, [[0, '#2a060b'], [.5, '#6d121c'], [.85, '#a01f2b'], [1, '#7d1620']]); const f = g.createLinearGradient(0, 0, 256, 0); [[0, .62], [.18, .1], [.34, 0], [.52, .3], [.66, .7], [.8, .25], [1, .62]].forEach(([p, o]) => f.addColorStop(p, `rgba(24,2,6,${o})`)); g.fillStyle = f; g.fillRect(0, 0, 256, 512); g.fillStyle = '#c4944a'; g.fillRect(0, 497, 256, 3); g.fillRect(0, 504, 256, 8); }, [44, 1]))] },
  light: { hemi: ['#ffffff', '#dfe5ea', 1.5], sun: ['#ffffff', 2], env: .75, exp: 1.12, fog: '#e6eaee', build: () => [disc(140, 0, M.std('#e9edf0', .9)), around(M.tex(16, 512, (g) => vgrad(g, [[0, '#cfd9df'], [.75, '#e3e8ec'], [1, '#e6eaee']])), { toneMapped: false }), disc(12.6, .03, M.std('#8fc4bd', 1))] }
};
let look = 'room';
function dress(n) {
  look = n; const L = LOOKS[n]; if (!L.set) { L.set = new T.Group(); L.set.add(...L.build()); scene.add(L.set); }
  for (const k in LOOKS) if (LOOKS[k].set) LOOKS[k].set.visible = k === n;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.visible = sun.castShadow = !L.spot; spot.visible = spot.castShadow = rim.visible = !!L.spot; if (L.sun) { sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; }
  scene.environmentIntensity = L.env; R.toneMappingExposure = L.exp; scene.fog = L.fog ? new T.Fog(L.fog, 85, 150) : null; document.documentElement.dataset.look = n;
}

await Promise.race([document.fonts.load('600 40px "IBM Plex Sans Thai"', 'โด').catch(() => 0), new Promise((r) => setTimeout(r, 1500))]);
const made = {}, make = { piano: M.piano, guitar: M.guitar, drums: M.drums };
const CENTER = { piano: V(0, 0, -5), guitar: V(0, 0, 0), drums: V(-.3, 0, -.4) };
function box(o, skip = []) { const was = skip.map((s) => s.visible), b = new T.Box3(); o.traverse((m) => { if (m.isMesh && !skip.some((s) => { let q = m; while (q) { if (q === s) return true; q = q.parent; } return false; })) b.expandByObject(m); }); skip.forEach((s, i) => (s.visible = was[i])); return b; }
const corners = (b) => { const r = []; for (let i = 0; i < 8; i++) r.push(V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); return r; };

/* ── กล้อง ── */
let mode = 'home', step = 0, W = 1, H = 1, kind = '', playing = false, low = 23, names = 'th', chord = 0, tw = null, until = 0, raf = 0, last = 0;
const orbit = new OrbitControls(cam, cv); orbit.enablePan = false; orbit.enableDamping = true; orbit.dampingFactor = .09; orbit.maxPolarAngle = 1.52; orbit.addEventListener('change', () => kick());
const pad = () => { let t = 0, b = 0; document.querySelectorAll('[data-t]').forEach((e) => { const q = e.getBoundingClientRect(); if (q.height) t = Math.max(t, q.bottom + 8); }); document.querySelectorAll('[data-b]').forEach((e) => { const q = e.getBoundingClientRect(); if (q.height) b = Math.max(b, H - q.top + 8); }); return { t: t / H, b: b / H }; };
const wide = () => W > H * 1.05, whites = () => (W < 560 ? 8 : W < 900 ? 11 : 15);
function view() {
  const o = made[kind]; let pts, dir, up = V(0, 1, 0), at;
  if (!playing) { pts = corners(o.box); dir = { piano: V(.62, .36, 1), guitar: V(.42, .1, 1), drums: V(-.42, .3, -1) }[kind]; if (kind === 'drums' && W < H) dir = V(-.3, .32, -1); }
  else if (kind === 'piano') { const a = o.x0 + (low - .55) * o.W, b = o.x0 + (low + whites() - .45) * o.W; pts = [V(a, 7.4, .12), V(b, 7.4, .12), V(a, 7.4, -1.5), V(b, 7.4, -1.5)]; if (W >= 560 && mode !== 'song') pts.push(V(a, 9, -1.6), V(b, 9, -1.6)); dir = W < 560 ? V(0, 1.5, 1) : V(0, 1.05, 1); }
  else if (kind === 'guitar') { const y = o.g.position.y; dir = V(0, 0, 1); if (wide()) { up = V(1, 0, 0); pts = [V(-.62, y - 2, .2), V(.62, y - 2, .2), V(-.62, y + 5, .2), V(.62, y + 5, .2)]; } else pts = [V(-.42, y - 1, .2), V(.42, y - 1, .2), V(-.42, y + .7, .2), V(.42, y + .7, .2)]; }
  else { pts = [V(-7, 8, 1), V(7.5, 9.3, -2), V(-4, 11.6, -4), V(4, 11, -4), V(-2.1, 6, 3.6), V(5.6, 5.4, 3), V(0, 1, 2.6)]; dir = V(0, W < H ? 1.5 : 1.1, 1); }
  if (playing && kind !== 'guitar') pts.forEach((s) => s.add(o.g.position));
  dir.normalize(); const p = pad(), c = new T.Box3().setFromPoints(pts).getCenter(V(0, 0, 0)), q = cam.clone(), v = V(0, 0, 0); q.clearViewOffset(); q.up.copy(up);
  const my = 1 - p.t - p.b; let d = 1.2, box2;
  at = c.clone();
  for (let k = 0; k < 9; k++) { // หาระยะที่พอดีจอ แล้วเลื่อนจุดมองให้อยู่กลาง
    for (d = 1.2; d < 90; d *= 1.02) { q.position.copy(at).addScaledVector(dir, d); q.lookAt(at); q.updateMatrixWorld(); box2 = [9, -9, 9, -9]; let ok = true; for (const s of pts) { v.copy(s).applyMatrix4(q.matrixWorldInverse); if (v.z > -.35) { ok = false; break; } v.applyMatrix4(q.projectionMatrix); box2 = [Math.min(box2[0], v.x), Math.max(box2[1], v.x), Math.min(box2[2], v.y), Math.max(box2[3], v.y)]; } if (ok && box2[1] - box2[0] < 1.92 && box2[3] - box2[2] < 2 * my * .98) break; }
    const hh = Math.tan(q.fov * Math.PI / 360) * d, r = V(1, 0, 0).applyQuaternion(q.quaternion), u = V(0, 1, 0).applyQuaternion(q.quaternion); at.addScaledVector(r, (box2[0] + box2[1]) / 2 * hh * q.aspect).addScaledVector(u, (box2[2] + box2[3]) / 2 * hh);
  }
  return { pos: at.clone().addScaledVector(dir, d), at, up, off: (p.t - p.b) / 2 };
}
let off = 0; const applyOff = () => cam.setViewOffset(W, H, 0, -off * H, W, H);
function go(jump) {
  const n = view(), a = { pos: cam.position.clone(), at: orbit.target.clone(), up: cam.up.clone(), off }; orbit.enabled = false;
  const set = (k) => { const at = a.at.clone().lerp(n.at, k); const d = a.pos.distanceTo(a.at) * (1 - k) + n.pos.distanceTo(n.at) * k, r = a.pos.clone().sub(a.at).normalize().lerp(n.pos.clone().sub(n.at).normalize(), k); if (r.lengthSq() < .02) r.x += .3; r.normalize(); cam.position.copy(at).addScaledVector(r, d); cam.up.copy(a.up).lerp(n.up, k).normalize(); cam.lookAt(at); orbit.target.copy(at); off = a.off + (n.off - a.off) * k; applyOff(); };
  const end = () => { set(1); cam.up.copy(n.up); tw = null; if (!playing) { cam.up.set(0, 1, 0); const d = cam.position.distanceTo(orbit.target); orbit.minDistance = d * .3; orbit.maxDistance = Math.min(84, d * 1.3); orbit.enabled = true; } kick(); };
  if (jump || calm.matches) end(); else { tw = { t: 0, set, end }; kick(); }
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
let slow = 0, ratio = Math.min(2, devicePixelRatio || 1);
function frame(now) {
  raf = 0; const gap = last ? now - last : 16, dt = Math.min(.05, gap / 1000); last = now; let busy = false;
  if (gap > 42 && gap < 300) { if (++slow === 20 && ratio > 1) { ratio = Math.max(1, ratio * .7); slow = 0; size(1); } } else if (slow) slow--;
  if (tw) { tw.t += dt / .75; const k = Math.min(1, tw.t), e = k * k * (3 - 2 * k); if (k < 1) tw.set(e); else tw.end(); busy = true; }
  if (orbit.enabled && orbit.update()) busy = true;
  if (made[kind] && made[kind].update(dt)) busy = true;
  R.render(scene, cam); if (busy || tw || now < until) kick(); else last = 0;
}
function size(keep) { W = innerWidth; H = innerHeight; cam.fov = W < H ? 40 : 32; R.setPixelRatio(ratio); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (!keep && kind) { if (playing) clampLow(); go(1); } else applyOff(); if (kind) { path(); if (mode === 'song') mark(); } }

/* ── หน้าจอ ── */
function clampLow() { low = Math.max(0, Math.min(52 - whites(), low)); }
function show(k) {
  kind = k; if (!made[k]) { const o = made[k] = make[k](); o.g.position.sub(CENTER[k]); o.seat = o.bench || o.throne || o.stand; scene.add(o.g); o.g.updateMatrixWorld(true); o.box = box(o.g, k === 'drums' ? [o.seat] : []); }
  for (const n in made) made[n].g.visible = n === k; const o = made[k], c = o.box.getCenter(V(0, 0, 0)), r = o.box.getSize(V(0, 0, 0)).length() * .62, s = sun.shadow.camera; sun.target.position.copy(c); spot.target.position.copy(c); s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 70; s.updateProjectionMatrix(); draw();
}
function draw() {
  const o = made[kind]; $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === kind));
  ['piano', 'guitar', 'drums'].forEach((k) => ($('c-' + k).hidden = mode !== 'free' || !playing || k !== kind)); $('go').textContent = playing ? 'หมุนดู' : 'เล่น';
  $('top').hidden = $('bottom').hidden = mode !== 'free'; $('looks').hidden = $('home').hidden = mode !== 'home'; $('song').hidden = mode !== 'song'; $('done').hidden = mode !== 'done'; $('back').hidden = mode === 'home' || mode === 'done';
  o.seat.visible = !playing || kind === 'guitar'; cv.style.cursor = playing ? 'pointer' : 'grab';
  if (kind === 'piano') { o.names(!playing || (mode === 'song' && step === 2) ? '' : names); $('names').textContent = { th: 'โด เร มี', en: 'C D E', no: 'ซ่อนชื่อ' }[names]; }
  if (kind === 'guitar') { o.chord(playing ? CH[chord][1] : null); $('c-guitar').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === chord)); }
}
const prep = () => { if (kind === 'piano') { const o = made.piano, a = o.keys.filter((k) => k.white && k.w >= low && k.w < low + whites()); if (a.length) S.prepare('piano', o.keys.filter((k) => k.m >= a[0].m && k.m <= a[a.length - 1].m).map((k) => k.m)); } else if (kind === 'guitar') S.prepare('guitar', TUNE.map((n, i) => n + Math.max(0, CH[chord][1][i]))); else S.prepare('drum', Object.keys(made.drums.parts)); };
const x = -1, TUNE = [40, 45, 50, 55, 59, 64], CH = [['C', [x, 3, 2, 0, 1, 0]], ['G', [3, 2, 0, 0, 0, 3]], ['Am', [x, 0, 2, 2, 1, 0]], ['F', [1, 3, 3, 2, 1, 1]], ['Em', [0, 2, 2, 0, 0, 0]], ['D', [x, x, 0, 2, 3, 2]]];
CH.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.id = 'ch-' + n; b.onclick = () => { chord = i; draw(); prep(); kick(); }; $('c-guitar').append(b); });
$('tabs').onclick = (e) => { const k = e.target.dataset.k; if (!k || k === kind) return; letGo(); show(k); go(1); S.unlock(); if (playing) prep(); };
$('go').onclick = () => { S.unlock(); letGo(); playing = !playing; draw(); go(); if (playing) setTimeout(prep, 300); };
const shift = (d) => { letGo(); low += d * 7; clampLow(); go(); prep(); }; $('lo').onclick = () => shift(-1); $('hi').onclick = () => shift(1);
$('names').onclick = () => { names = { th: 'en', en: 'no', no: 'th' }[names]; draw(); kick(); };

/* ── ด่าน ── ตัวอักษร = โน้ต (C = โดสูง) ตัวเลข = จำนวนจังหวะ */
const MARY = 'e d c d e e e2 d d d2 e g g2 e d c d e e e e d d e d c4', ODE = 'e e f g g f e d c c d e e2 d2 e e f g g f e d c c d e d2 c2', STAR = 'c c g g a a g2 f f e e d d c2 g g f f e e d2 g g f f e e d2 c c g g a a g2 f f e e d d c2';
const STAGES = [['โด เร', 'c c d d c d c2 d d c c d d c2'], ['โด เร มี', 'c d e e d d c2 e d c d e e e2'], ['Mary Had a Little Lamb', MARY, 1], ['ฟา', 'e f g2 g f e2 f f e e d d c2'], ['Ode to Joy', ODE, 1], ['ลา', 'g a g2 g a g2 a g f e d d c2'], ['Twinkle Twinkle', STAR, 1], ['ไล่เสียง', 'c d e f g a b C C b a g f e d c'], ['กระโดดโน้ต', 'c e g C g e c2 d f a C a f d2'], ['สามเพลงต่อกัน', MARY + ' ' + ODE + ' ' + STAR, 1]];
const PITCH = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71, C: 72 }, STEP = { c: -2, d: -1, e: 0, f: 1, g: 2, a: 3, b: 4, C: 5 }, NAMES = { th: { c: 'โด', d: 'เร', e: 'มี', f: 'ฟา', g: 'ซอล', a: 'ลา', b: 'ที', C: 'โดสูง' }, en: { c: 'C', d: 'D', e: 'E', f: 'F', g: 'G', a: 'A', b: 'B', C: 'C' } };
let stage = 0, notes = [], cur = 0, miss = 0, bad = new Set(), timers = []; const best = {};
const lines = (w, y0, gap) => [0, 1, 2, 3, 4].map((i) => `<path d="M0 ${y0 + i * gap}H${w}"/>`).join('');
/* หน้าแรก: ด่านเรียงเป็นตัวโน้ตบนบรรทัด 5 เส้น */
function path() {
  const gx = Math.max(74, Math.min(104, (innerWidth - 150) / 10)), w = 78 + gx * 10, at = [-2, 0, 2, 1, 3, 2, 4, 3, 5, 6];
  $('path').innerHTML = `<svg width="${Math.max(w, innerWidth * (innerHeight < 481 ? 1.26 : 1))}" height="128"><g class="ln">${lines(Math.max(w, innerWidth * (innerHeight < 481 ? 1.26 : 1)), 40, 14)}</g><text class="clef" x="8" y="98">𝄞</text></svg>` + STAGES.map((q, i) => { const y = 96 - at[i] * 7; return `<button id="s-${i}" class="nt${q[2] ? ' big' : ''}${best[i] ? ' ok' : ''}" style="left:${78 + gx * (i + .5)}px;top:${y}px" data-i="${i}" aria-pressed="${i === stage}" aria-label="ด่าน ${i + 1} ${q[0]}"><b>${i + 1}</b></button>`; }).join('');
  $('st-n').textContent = 'ด่าน ' + (stage + 1); $('st-t').textContent = STAGES[stage][0];
}
$('path').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; stage = +b.dataset.i; path(); $('s-' + stage).focus({ preventScroll: true }); };
/* บรรทัด 5 เส้นตอนเล่น */
let xs = [];
function score() {
  let x = 74, beat = 0, out = ''; xs = [];
  notes.forEach((n, i) => { const y = 84 - STEP[n.p] * 7, up = STEP[n.p] < 4, long = n.d > 1; xs.push(x);
    out += `<g class="n" id="n${i}">${n.p === 'c' ? `<path class="ld" d="M${x - 13} 98H${x + 13}"/>` : ''}<ellipse cx="${x}" cy="${y}" rx="8.6" ry="6.3" transform="rotate(-20 ${x} ${y})"${long ? ' class="ho"' : ''}/>${n.d < 4 ? `<path class="sm" d="M${up ? x + 7.6 : x - 7.6} ${y}v${up ? -42 : 42}"/>` : ''}</g>`;
    beat += n.d; x += 34 + n.d * 14; if (beat % 4 === 0) { out += `<path class="br" d="M${x - 22} 28V84"/>`; } });
  $('staff').innerHTML = `<svg height="124" width="100%"><g class="ln">${lines(4000, 28, 14)}</g><g id="roll">${out}</g><rect class="mask" width="58" height="124"/><g class="ln">${lines(58, 28, 14)}</g><text class="clef" x="8" y="86">𝄞</text></svg>`; mark();
}
function mark() {
  notes.forEach((n, i) => { const e = $('n' + i); e.classList.toggle('past', i < cur); e.classList.toggle('now', i === cur); e.classList.toggle('bad', bad.has(i)); });
  const view = $('staff').clientWidth, x0 = xs[Math.min(cur, notes.length - 1)]; $('roll').style.transform = `translateX(${Math.min(0, Math.max(view * .38 - x0, view - xs[xs.length - 1] - 40))}px)`;
  $('step').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === step));
  made.piano.guide(mode === 'song' && cur < notes.length && (step === 1 || (step === 2 && miss > 1)) ? PITCH[notes[cur].p] : 0); kick();
}
function stop() { timers.forEach(clearTimeout); timers = []; free('auto'); }
function begin(k) {
  stop(); step = k; cur = miss = 0; bad.clear(); draw(); score(); prep(); if (k) return;
  let t = 900; notes.forEach((n, i) => { const len = n.d * 520; timers.push(setTimeout(() => { cur = i; mark(); note(made.piano.keys[PITCH[n.p] - 21], 'auto'); }, t), setTimeout(() => free('auto'), t + len * .86)); t += len; }); timers.push(setTimeout(() => begin(1), t + 700));
}
function judge(m) {
  if (mode !== 'song' || !step) return; const n = notes[cur]; if (!n) return;
  if (PITCH[n.p] !== m) { miss++; bad.add(cur); mark(); return; }
  cur++; miss = 0; mark(); if (cur === notes.length) timers.push(setTimeout(finish, 900));
}
function finish() {
  letGo(); const good = notes.length - bad.size, pass = good / notes.length >= .8; if (step === 2 && pass) best[stage] = 1; mode = 'done'; made.piano.guide(0);
  $('d-t').textContent = step === 1 ? 'เล่นตามครบแล้ว' : pass ? 'ผ่านด่าน ' + (stage + 1) : 'อีกนิดเดียว'; $('d-n').textContent = good + '/' + notes.length;
  const m = [...new Set([...bad].map((i) => notes[i].p))]; $('d-m').textContent = m.length ? 'พลาด ' + m.map((p) => NAMES[names === 'en' ? 'en' : 'th'][p]).join(' ') : ''; $('d-m').hidden = !m.length;
  $('d-go').textContent = step === 1 ? 'อ่านเอง' : pass && stage < 9 ? 'ด่านต่อไป' : 'เล่นอีกครั้ง'; draw(); $('d-go').focus();
}
function open(i) { stage = i; notes = STAGES[i][1].split(' ').map((q) => ({ p: q[0], d: +q.slice(1) || 1 })); mode = 'song'; playing = true; low = 23; if (kind !== 'piano') show('piano'); begin(0); go(); }
function home() { stop(); letGo(); mode = 'home'; playing = false; if (kind !== 'piano') show('piano'); made.piano.guide(0); path(); draw(); go(); }
$('start').onclick = () => { S.unlock(); open(stage); }; $('free').onclick = () => { S.unlock(); mode = 'free'; playing = true; draw(); go(); setTimeout(prep, 300); }; $('back').onclick = home; $('d-home').onclick = home;
$('d-go').onclick = () => { const next = step === 2 && best[stage] && stage < 9; if (next) open(stage + 1); else { mode = 'song'; begin(2); } };
$('step').onclick = (e) => { const b = e.target.closest('button'); if (b) begin(+b.dataset.k); };
$('looks').onclick = (e) => { const k = e.target.dataset.k; if (!k) return; dress(k); $('looks').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); kick(); };

/* ── เล่น ── */
const ray = new T.Raycaster(), ptr = new Map(), held = new Map(); let down = null;
const aim = (e) => { cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); };
function note(k, id) { made.piano.press(k, true); held.set(id, { k, stop: S.play('piano', k.m, .95, k.pan) }); kick(); if (id !== 'auto') judge(k.m); }
function free(id) { const h = held.get(id); if (!h) return; held.delete(id); if (![...held.values()].some((o) => o.k === h.k)) made.piano.press(h.k, false); h.stop(.16); kick(); }
function letGo() { [...held.keys()].forEach(free); ptr.clear(); }
const ring = []; function pluck(i, fret, vol = .9) { if (fret < 0) return; if (ring[i]) ring[i](.03); ring[i] = S.play('guitar', TUNE[i] + fret, vol, (i - 2.5) * .06); made.guitar.pluck(i); kick(); }
function strum(up) { const f = CH[chord][1]; (up ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]).forEach((i, n) => setTimeout(() => pluck(i, f[i], .75), n * 16)); }
function hit(id, at) { made.drums.hit(id, at); S.play('drum', id, 1, { hihat: -.35, crash: -.3, snare: -.1, tom1: -.12, tom2: .15, floor: .3, ride: .35 }[id] || 0); kick(); }
const plane = new T.Plane(), pt = V(0, 0, 0);
function onGuitar(e) { const o = made.guitar; plane.setFromNormalAndCoplanarPoint(V(0, 0, 1), o.g.localToWorld(V(0, 0, o.plane))); if (!ray.ray.intersectPlane(plane, pt)) return null; const p = o.g.worldToLocal(pt.clone()); if (p.y > M.NUT + .1 || p.y < M.SADDLE - .5) return null; let fr = null; if (p.y > M.fretY(12)) { fr = 1; while (fr < 12 && M.fretY(fr) > p.y) fr++; } return { x: p.x, y: p.y, fr }; }
const gap = (o, y) => o.sx(1, y) - o.sx(0, y);
function start(e) {
  aim(e);
  if (kind === 'piano') { const h = ray.intersectObjects(made.piano.hits, false)[0]; if (h) note(h.object.userData.k, e.pointerId); return !!h; }
  if (kind === 'drums') { const h = ray.intersectObjects(made.drums.hits, false)[0]; if (h) hit(h.object.userData.d, h.point); return !!h; }
  const p = onGuitar(e), o = made.guitar; if (!p || Math.abs(p.x) > 1.2) return false; const st = { x: p.x }; ptr.set(e.pointerId, st);
  for (let i = 0; i < 6; i++) if (Math.abs(p.x - o.sx(i, p.y)) < gap(o, p.y) * .5) { pluck(i, p.fr === null ? CH[chord][1][i] : p.fr); break; } return true;
}
function move(e) {
  if (kind === 'piano') { if (!held.has(e.pointerId)) return; aim(e); const h = ray.intersectObjects(made.piano.hits, false)[0], k = h && h.object.userData.k, cur = held.get(e.pointerId).k; if (k && k !== cur) { free(e.pointerId); note(k, e.pointerId); } return; }
  if (kind !== 'guitar') return; const st = ptr.get(e.pointerId); if (!st) return;
  for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { aim(c); const p = onGuitar(c), o = made.guitar; if (!p) continue; const f = CH[chord][1]; const n = [0, 1, 2, 3, 4, 5].filter((i) => { const s = o.sx(i, p.y); return (st.x < s) !== (p.x < s); }); if (p.x < st.x) n.reverse(); n.forEach((i, j) => { const go = () => pluck(i, p.fr === null ? f[i] : p.fr, .75); j ? setTimeout(go, j * 7) : go(); }); st.x = p.x; }
}
cv.addEventListener('pointerdown', (e) => { S.unlock(); if (tw || mode === 'done') return; if (playing) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ } start(e); } else down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
cv.addEventListener('pointermove', (e) => { if (playing) move(e); });
const upE = (e) => { free(e.pointerId); ptr.delete(e.pointerId); if (!playing && down && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 350) { start(e); setTimeout(() => free(e.pointerId), 350); ptr.delete(e.pointerId); } down = null; };
cv.addEventListener('pointerup', upE); cv.addEventListener('pointercancel', upE); cv.addEventListener('contextmenu', (e) => e.preventDefault());
$('kick').addEventListener('pointerdown', (e) => { e.preventDefault(); hit('kick'); }); $('kick').onclick = (e) => { if (!e.detail) hit('kick'); };
/* คีย์บอร์ดคอม: ใช้ตำแหน่งปุ่ม จึงใช้ได้ทั้งแป้นไทยและอังกฤษ */
const ROW = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'], KIT = { Space: 'kick', KeyS: 'snare', KeyA: 'hihat', KeyD: 'tom1', KeyF: 'tom2', KeyG: 'floor', KeyQ: 'crash', KeyE: 'ride' };
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !playing || mode === 'done' || (e.code === 'Space' && e.target.tagName === 'BUTTON')) return; S.unlock();
  if (kind === 'piano') { const i = ROW.indexOf(e.code); if (i < 0) return; const c = made.piano.keys.find((k) => k.white && k.w >= low && k.wi === 0), k = made.piano.keys[c.m - 21 + i]; if (k) note(k, e.code); }
  else if (kind === 'drums') { const d = KIT[e.code]; if (!d) return; hit(d); }
  else if (/^Digit[1-6]$/.test(e.code)) { const i = 6 - e.code[5]; pluck(i, CH[chord][1][i]); } else if (e.code === 'Space' || e.code === 'ArrowDown') strum(); else if (e.code === 'ArrowUp') strum(1); else { const i = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH'].indexOf(e.code); if (i < 0) return; chord = i; draw(); prep(); kick(); return; }
  e.preventDefault();
});
addEventListener('keyup', (e) => free(e.code)); addEventListener('blur', letGo); addEventListener('resize', () => size());
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else kick(); });

dress('room'); path(); show('piano'); draw(); size(); msg.remove();
window.__proto = { made, show, held, get tw() { return tw; }, info: () => R.info.render, at: (o) => { const v = o.getWorldPosition(V(0, 0, 0)).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
