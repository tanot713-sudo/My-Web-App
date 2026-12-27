/* music-3d.js — ฉาก 3D ของ music.html (Three.js): เปียโน กีตาร์ กลองชุด ระนาดเอก ฉิ่ง+กลองแขก, ฉาก 360°, กล้อง, การแตะบนเครื่องดนตรี · กฎ: docs/rules/music.md
   create(host, on) คืนเวทีที่หน้าเรียกใช้ · เปิด WebGL ไม่ได้ = โยน error แล้วหน้าใช้คีย์ 2 มิติแทน
   วาดเฉพาะตอนมีอะไรขยับ · เงาคำนวณใหม่เฉพาะตอนเปลี่ยนเครื่อง/ฉาก */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './music-models.js';
import * as M2 from './music-models2.js';
import * as M3 from './music-models3.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
/** on: key(midi หรือลูกระนาด, id) · bow(id, x, y) = นิ้วที่ลากเป็นคันชัก · drum(name) · string(index, fret|null) · up(id) */
export function create(host, on) {
const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
if (!gl) throw new Error('no webgl2');
{ const info = gl.getExtension('WEBGL_debug_renderer_info'); // ไม่มีการ์ดจอ = วาดด้วย CPU หน้าค้าง → คีย์ 2 มิติ
  if (!window.MUSIC_3D && info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { gl.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error('software gl'); } }
const R = new T.WebGLRenderer({ canvas, context: gl, antialias: true }), cv = canvas; cv.className = 'mu-3d'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .3, 400), calm = matchMedia('(prefers-reduced-motion: reduce)');
{ const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(new RoomEnvironment(), .03).texture; p.dispose(); }
const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(), spot = new T.SpotLight('#ffe2b8', 4.4, 0, .36, .55, 0), rim = new T.DirectionalLight('#ffb9a0', 1.3);
sun.position.set(-11, 26, 15); spot.position.set(-9, 40, 20); rim.position.set(14, 16, -22); scene.add(hemi, sun, sun.target, spot, spot.target, rim);
for (const l of [sun, spot]) { l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0003; l.shadow.normalBias = .025; l.shadow.radius = 4; }
spot.shadow.camera.near = 12; spot.shadow.camera.far = 80;

/* ── ฉาก ── สถานที่ = ภาพ 360° assets/music/scenes/<ฉาก>-<คนดู>.webp (tools/music/scenes/) ฉายลงพื้น + ผนังโค้งรอบเครื่อง
   พื้นในภาพจึงอยู่ใต้เครื่องจริง เงาตกได้ และเดินกล้องได้ · ภาพเดียวกันเป็นแสงสะท้อนบนเครื่อง */
const EYE = V(0, 15, 16); // จุดที่เรนเดอร์ภาพ ต้องตรงกับ EYE ใน tools/music/scenes/scenes.py (1 หน่วย = 10 ซม.)
const vgrad = (g, stops) => { const l = g.createLinearGradient(0, 0, 0, 512); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, g.canvas.width, 512); };
const disc = (r, y, mat) => { const m = new T.Mesh(new T.CircleGeometry(r, 96).rotateX(-Math.PI / 2), mat); m.position.y = y; m.receiveShadow = true; return m; };
const wall = (stops) => { const m = new T.Mesh(new T.CylinderGeometry(90, 90, 90, 64, 1, true), new T.MeshBasicMaterial({ map: M.tex(16, 512, (g) => vgrad(g, stops)), side: T.BackSide, fog: false, toneMapped: false })); m.position.y = 45; return m; };
const mat = () => { const m = new T.Mesh(new T.PlaneGeometry(20, 14).rotateX(-Math.PI / 2), M.std('#ffffff', .95, 0, { map: M.tex(1024, 716, (g, w, h) => { g.fillStyle = '#c9ae84'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 12; x < w; x += 24) { g.fillStyle = 'rgba(96,66,34,.16)'; g.fillRect(x, y, 12, 7); } g.strokeStyle = '#5b3a28'; g.lineWidth = 28; g.strokeRect(14, 14, w - 28, h - 28); }) })); m.position.y = .04; m.receiveShadow = true; return m; };
/* ผนังโค้งต่อเนื่องกับพื้นแบบสตูดิโอ: สีผนังล่าง = สีหมอก พื้นจึงกลืนหายไม่มีเส้นขอบ · plain = ระหว่างโหลดภาพหรือโหลดไม่ได้ */
const PLAIN = { hemi: ['#ffe9d6', '#2a2320', .55], spot: ['#ffe2b8', 4.4], env: .5, exp: 1.08, fog: ['#3b3430', 14, 62], build: () => [disc(92, 0, M.std('#6a5d55', .55)), wall([[0, '#181513'], [.6, '#2a2522'], [1, '#3b3430']])] };
const LOOKS = {
  stage: { photo: true, hemi: ['#fff0de', '#5a4030', .5], spot: ['#ffeedb', 4.4], env: 1, exp: 1.05, shade: .5 },
  room: { photo: true, hemi: ['#fff6ea', '#a08a70', .8], sun: ['#fff0d8', 2.1, [-15, 18, 6]], env: 1.2, exp: 1.02, shade: .34 },
  party: { photo: true, hemi: ['#ffe2cc', '#4a3428', .55], spot: ['#ffe6cc', 3.8], env: 1.5, exp: 1.04, shade: .45 },
  park: { photo: true, hemi: ['#eaf3ff', '#8a8578', 1], sun: ['#fff1da', 2.6, [-14, 24, 10]], env: 1.1, exp: 1.02, shade: .42 },
  show: { photo: true, hemi: ['#d8d4ff', '#2a2438', .5], spot: ['#fff0e2', 4.6], env: 1.3, exp: 1.04, shade: .5 },
  thai: { photo: true, hemi: ['#ffe0cc', '#3d2a20', .55], spot: ['#ffe4c4', 3.8], env: 1.5, exp: 1.02, shade: .45, build: () => [mat()] },
  light: { hemi: ['#ffffff', '#dfe5ea', 1.5], sun: ['#ffffff', 2], env: .75, exp: 1.12, fog: ['#e6e8ea', 30, 80], build: () => [disc(140, 0, M.std('#e9ebed', .9)), wall([[0, '#d3d7db'], [.75, '#e2e5e7'], [1, '#e6e8ea']])] }
};
const studio = scene.environment, bowl = (() => { // ชาม: พื้นเรียบถึงแนวคนดูแถวหน้า (~5 ม.) แล้วโค้งขึ้นเป็นผนัง · ใหญ่พอให้กล้องหมุนรอบเครื่องได้ไม่ทะลุ
  const p = [[0, 0], [30, 0], [60, 0], [85, 0], [88, .5], [91, 2], [93, 5], [95, 12], [97, 30], [97, 70], [88, 105], [64, 135], [32, 150], [0, 154]]; return new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 96).translate(0, 0, 35);
})(), floor = disc(84, .02, new T.ShadowMaterial({ opacity: .4 })); floor.position.z = 35; floor.renderOrder = -1; floor.visible = false; scene.add(floor);
/* ตอนเล่นกล้องก้มมองเครื่อง จะไม่เห็นคนดู → ภาพฉากใช้กล้องของตัวเองที่มองตรงไปหาคนดู (ตั้งตรงเสมอแม้จอนอนหมุนกีตาร์)
   lift = (ขอบฟ้าอยู่สูงเท่าไรบนจอ −1..1, tan มุมตั้ง, tan มุมนอน, 0 = ตามกล้องจริง 1 = เงยหาคนดู) · twin = เลื่อนตาซ้ายขวาของแว่น 3D */
const lift = { value: new T.Vector4(.4, .7, 1, 0) }, twin = { value: 0 }, front = new T.Plane(V(0, 0, 1), 0);
const painted = (map) => new T.ShaderMaterial({
  uniforms: { map: { value: map }, eye: { value: EYE }, a: { value: 0 }, bend: lift, side: twin }, side: T.DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec3 w; varying vec4 c; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; c = gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: 'uniform sampler2D map; uniform vec3 eye; uniform float a; uniform vec4 bend; uniform float side; varying vec3 w; varying vec4 c; void main(){ vec2 s = c.xy / c.w; vec3 up = normalize(vec3((s.x - side) * bend.z, (s.y - bend.x) * bend.y, -1.)), d = normalize(mix(normalize(w - eye), up, bend.w)); gl_FragColor = vec4(texture2D(map, vec2(atan(d.x, -d.z) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5)).rgb, a);\n#include <colorspace_fragment>\n}'
});
const loader = new T.TextureLoader(), url = (n, crowd) => `assets/music/scenes/${n}-${crowd}.webp`; let sky = null, old = null, want = '', haze = null; // haze: หมอกเริ่มหลังเครื่องเสมอ ไม่ว่ากล้องถอยไกลแค่ไหน (จอแคบ)
/* แสงสะท้อนใช้ภาพย่อ 1024×512: ใช้ภาพเต็มจะกินหน่วยความจำการ์ดจอราว 100 MB และค้างตอนเปลี่ยนฉาก */
function glow(img) { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; c.getContext('2d').drawImage(img, 0, 0, 1024, 512); const t = new T.CanvasTexture(c), p = new T.PMREMGenerator(R); t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; const env = p.fromEquirectangular(t); p.dispose(); t.dispose(); return env; }
function drop(o) { if (!o) return; scene.remove(o.m); o.m.material.dispose(); o.map.dispose(); o.env.dispose(); }
function lights(L, env) {
  for (const k of [PLAIN, ...Object.values(LOOKS)]) if (k !== L && k.set) k.set.visible = false; if (L.build && !L.set) { L.set = new T.Group(); L.set.add(...L.build()); scene.add(L.set); } if (L.set) L.set.visible = true;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.visible = sun.castShadow = !L.spot; spot.visible = spot.castShadow = rim.visible = !!L.spot; if (L.sun) { sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; sun.position.set(...L.sun[2] || [-11, 26, 15]); } if (L.spot) { spot.color.set(L.spot[0]); spot.intensity = L.spot[1]; }
  haze = L.fog; scene.fog = L.fog ? new T.Fog(L.fog[0]) : null; scene.environment = env || studio; scene.environmentIntensity = L.env; R.toneMappingExposure = L.exp; floor.visible = !!env; floor.material.opacity = L.shade || .4; R.shadowMap.needsUpdate = true; kick();
}
/** n = ฉาก · crowd = none/some/full · ภาพเดิมอยู่จนภาพใหม่พร้อม แล้วค่อยจางเข้า */
function dress(n, crowd = 'full') {
  const L = LOOKS[n] || LOOKS.stage, id = L.photo ? url(n in LOOKS ? n : 'stage', crowd) : n; if (id === want) return; want = id;
  if (!L.photo) { drop(old); drop(sky); old = sky = null; return lights(L); }
  if (!sky) lights(PLAIN);
  loader.load(id, (map) => {
    if (want !== id) return map.dispose(); map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = T.LinearFilter; map.wrapS = T.RepeatWrapping;
    const env = glow(map.image); drop(old); old = sky; sky = { id, map, env, m: new T.Mesh(bowl, painted(map)) }; sky.m.renderOrder = -2; if (old) old.m.renderOrder = -3; sky.m.frustumCulled = false; if (calm.matches || !old) sky.m.material.uniforms.a.value = 1; scene.add(sky.m); lights(L, env.texture);
  }, undefined, () => { if (want === id && !sky) lights(PLAIN); });
}
/** โหลดฉากถัดไปไว้ก่อน (เข้าแคชของเบราว์เซอร์) */
const warm = (n, crowd) => { if (LOOKS[n] && LOOKS[n].photo) new Image().src = url(n, crowd); };

const strung = () => kind === 'guitar' || kind === 'uke', H7 = window.MusicThai, tuned = () => !!H7.TUNED[kind], AIR = ['violin', 'duang', 'khlui', 'khaen'], air = () => AIR.includes(kind), bowed = () => kind === 'violin' || kind === 'duang', struck = () => tuned() || kind === 'marimba' || kind === 'violin'; // เครื่องทำนองไทย: ระนาด ฆ้อง ขิม
const made = {}, make = { piano: M.piano, guitar: () => M.guitar(), uke: () => M.guitar(true), drums: M.drums, ranat: M.ranat, khong: M.khong, khim: () => M.khim(H7.KHIM, H7.row), thai: M.jangwa, marimba: M2.marimba, pong: () => M2.pong(H7.TUNED.pong.keys), jakhe: M2.jakhe, bass: M2.bass, violin: M3.violin, duang: M3.duang, khlui: M3.khlui, khaen: () => M3.khaen(H7.PIPES) };
const CENTER = { piano: V(0, 0, -5), guitar: V(0, 0, 0), uke: V(0, 0, 0), drums: V(-.3, 0, -.4), ranat: V(0, 0, 0), khong: V(0, 0, 0), khim: V(0, 0, 0), thai: V(0, 0, 1) }, ORIGIN = V(0, 0, 0);
function box(o, skip) { const b = new T.Box3(), under = (m) => { for (let q = m; q; q = q.parent) if (q === skip) return true; return false; }; o.traverse((m) => { if (m.isMesh && !under(m)) b.expandByObject(m); }); return b; }
const corners = (b) => { const r = []; for (let i = 0; i < 8; i++) r.push(V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); return r; };

/* ── กล้อง ── */
let W = 1, H = 1, kind = '', playing = false, song = false, facing = false, low = 23, bars = [1, 22], tw = null, raf = 0, last = 0, pads = () => ({ t: 0, b: 0 });
const orbit = new OrbitControls(cam, cv); orbit.enablePan = false; orbit.enableDamping = true; orbit.dampingFactor = .09; orbit.maxPolarAngle = 1.52; orbit.addEventListener('change', () => kick());
const wide = () => W > H * 1.05, whites = () => Math.max(need, W < 560 ? 8 : W < 900 ? 11 : 15); const phone = () => Math.min(W, H) < 560; let use = null; // use = ช่วงเสียงของเพลง [ต่ำสุด, สูงสุด] หรือชื่อกลองที่ใช้
let need = 0; // need = คีย์ขาวที่เพลงต้องใช้ (สองมือ)
function view() {
  if (facing) { const t = made[kind].box, p = pads(), y = Math.max(15, t.max.y + 3), at = V(0, y - 3.4, -60); return { pos: V(0, y, Math.max(6, t.max.z * .5)), at, up: V(0, 1, 0), off: 0, lift: new T.Vector4(p.b - p.t + .24 * (1 - p.t - p.b), W < H ? .72 : .5, (W < H ? .72 : .5) * W / H, 1) }; } // จบเพลง: ผู้เล่นเงยหน้ามองคนดู
  const o = made[kind]; let pts, dir, up = V(0, 1, 0), at;
  if (!playing) { pts = corners(o.box); dir = { piano: V(.5, .22, 1), guitar: V(.3, .1, 1), uke: V(.3, .1, 1), drums: V(-.42, .22, -1), ranat: V(.26, .16, 1), khong: V(.16, .4, 1), khim: V(.26, .36, 1), thai: V(.36, .2, 1), marimba: V(.28, .24, 1), pong: V(.3, .1, 1), jakhe: V(.14, .32, 1), bass: V(.3, .1, 1), violin: V(.34, .1, 1), duang: V(.4, .16, 1), khlui: V(.3, .12, 1), khaen: V(.42, .1, 1) }[kind]; if (kind === 'drums' && W < H) dir = V(-.3, .32, -1); }
  else if (kind === 'piano') { const a = o.x0 + (low - .55) * o.W, b = o.x0 + (low + whites() - .45) * o.W; pts = [V(a, 7.4, .12), V(b, 7.4, .12), V(a, 7.4, -1.5), V(b, 7.4, -1.5)]; if (W >= 560 && !song) pts.push(V(a, 9, -1.6), V(b, 9, -1.6)); dir = W < 560 ? V(0, 1.5, 1) : V(0, 1.05, 1); }
  else if (strung()) { const y = o.g.position.y, u = kind === 'uke' ? 1.35 : 1; dir = V(0, 0, 1); if (wide()) { up = V(-1, 0, 0); pts = [V(-.62 * u, y - 2, .2), V(.62 * u, y - 2, .2), V(-.62 * u, y + 5, .2), V(.62 * u, y + 5, .2)]; } else { const a = song ? -1.1 : -1.5, b = song ? .4 : .7; if (song) up = V(-1, 0, 0); pts = [V(-.42 * u, y + a, .2), V(.42 * u, y + a, .2), V(-.42 * u, y + b, .2), V(.42 * u, y + b, .2)]; } } // สายต่ำอยู่บน: ลูกศรลง = ปาดลงจริง
  else if (kind === 'ranat') { pts = []; bars.forEach((m, i) => { const q = o.bars[m - 1], x = q.b.position.x + (i ? .32 : -.32), z = q.L / 2 + .1; pts.push(V(x, q.y, z), V(x, q.y, -z)); }); dir = V(0, W < 560 ? 1.9 : 1.25, 1); }
  else if (kind === 'marimba') { pts = o.frame(...bars.map((m) => 7 * Math.floor((m - 48) / 12) + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12])); dir = V(0, W < H ? 2.2 : 1.4, 1); }
  else if (kind === 'pong') { o.turn(wide()); pts = o.frame(H < 500); dir = o.dir.clone(); if (wide()) { up = V(1, 0, 0); dir = V(0, 1.2, 1); } } // จอนอน: ลูกต่ำอยู่ซ้าย มองกดลงไม่ให้เห็นฉากหลังตะแคง
  else if (kind === 'jakhe') { o.turn(!wide()); pts = o.frame(); if (wide()) dir = V(0, 3, 1); else { dir = V(-.25, 1, 0); up = V(1, 0, 0); } } // จอตั้ง: ไล่นมขึ้นไปหาเสียงสูง
  else if (kind === 'bass') { o.turn(wide()); pts = o.frame(); dir = V(0, 0, 1); if (wide()) up = V(1, 0, 0); } // จอนอน: เรียงสายตรงกับ TAB
  else if (air()) { o.turn(wide()); pts = o.frame(); dir = V(0, 0, 1); if (wide()) up = V(o.flip ? -1 : 1, 0, 0); } // จอนอน: เสียงสูงไปทางขวา
  else if (tuned()) { pts = o.frame(); dir = kind === 'khong' ? V(0, W < H ? 2.6 : 1.7, 1) : V(0, W < H ? 4 : 2, 1); }
  else if (kind === 'thai') { pts = [V(-3.1, 2.7, -2.1), V(3.1, 2.7, -2.1), V(-3.1, 1.2, 1.4), V(3.1, 1.2, 1.4), V(-2.3, .1, 5.6), V(2.3, .1, 5.6)]; dir = V(0, W < H ? 1.5 : 1.15, 1); }
  else { pts = [V(-7, 8, 1), V(7.5, 9.3, -2), V(-4, 11.6, -4), V(4, 11, -4), V(-2.1, 6, 3.6), V(5.6, 5.4, 3), V(0, 1, 2.6)]; dir = V(0, W < H ? 1.5 : 1.1, 1); }
  if (playing && !strung()) pts.forEach((s) => s.add(o.g.position));
  if (playing && phone()) { const near = close(o); if (near) pts = near; if (wide() && kind === 'khim') dir = V(0, 4, 1); if (wide() && kind === 'marimba') dir = V(0, .8, 1); if (wide() && kind === 'khong') dir = V(0, song ? 1.2 : .9, 1); }
  dir.normalize(); const p = pads(), c = new T.Box3().setFromPoints(pts).getCenter(V(0, 0, 0)), q = cam.clone(), v = V(0, 0, 0); q.clearViewOffset(); q.up.copy(up);
  const my = 1 - p.t - p.b; let d = 1.2, box2;
  at = c.clone();
  for (let k = 0; k < 9; k++) { // หาระยะที่พอดีจอ แล้วเลื่อนจุดมองให้อยู่กลาง
    for (d = 1.2; d < 90; d *= 1.02) { q.position.copy(at).addScaledVector(dir, d); q.lookAt(at); q.updateMatrixWorld(); box2 = [9, -9, 9, -9]; let ok = true; for (const s of pts) { v.copy(s).applyMatrix4(q.matrixWorldInverse); if (v.z > -.35) { ok = false; break; } v.applyMatrix4(q.projectionMatrix); box2 = [Math.min(box2[0], v.x), Math.max(box2[1], v.x), Math.min(box2[2], v.y), Math.max(box2[3], v.y)]; } if (ok && box2[1] - box2[0] < 1.92 && box2[3] - box2[2] < 2 * my * .98) break; }
    const hh = Math.tan(q.fov * Math.PI / 360) * d, r = V(1, 0, 0).applyQuaternion(q.quaternion), u = V(0, 1, 0).applyQuaternion(q.quaternion); at.addScaledVector(r, (box2[0] + box2[1]) / 2 * hh * q.aspect).addScaledVector(u, (box2[2] + box2[3]) / 2 * hh);
  }
  const off = (p.t - p.b) / 2, tall = W < H, tan = tall ? .72 : .5; let hor = .1;
  if (playing && !strung() && kind !== 'bass' && !air()) { // คนดูอยู่ในช่องว่างระหว่างแผงบนกับขอบบนของเครื่อง
    q.position.copy(at).addScaledVector(dir, d); q.lookAt(at); q.updateMatrixWorld(); const b = o.box.clone(); if (kind === 'piano') { const z = o.g.position.z; b.min.set(-3, 7, z + FALL); b.max.set(3, 7.6, z); } const top = Math.max(...corners(b).map((s) => s.project(q).y)) - 2 * off, roof = 1 - 2 * p.t; hor = Math.max(-.1, Math.min(roof - .06, (Math.min(top, roof) + roof) / 2 + .1));
  }
  return { pos: at.clone().addScaledVector(dir, d), at, up, off, lift: new T.Vector4(hor, tan, tan * W / H, playing ? 1 : 0) };
}
const FALL = -1.48; // เปียโนตอนเล่น: ตัดส่วนหลังฝาคีย์ออก ให้เห็นคนดูเหนือคีย์
let off = 0; const applyOff = () => cam.setViewOffset(W, H, 0, -off * H, W, H);
function go(jump) {
  const n = view(), a = { pos: cam.position.clone(), at: orbit.target.clone(), up: cam.up.clone(), off, lift: lift.value.clone() }; orbit.enabled = false;
  const set = (k) => { const at = a.at.clone().lerp(n.at, k); const d = a.pos.distanceTo(a.at) * (1 - k) + n.pos.distanceTo(n.at) * k, r = a.pos.clone().sub(a.at).normalize().lerp(n.pos.clone().sub(n.at).normalize(), k); if (r.lengthSq() < .02) r.x += .3; r.normalize(); cam.position.copy(at).addScaledVector(r, d); cam.up.copy(a.up).lerp(n.up, k).normalize(); cam.lookAt(at); orbit.target.copy(at); off = a.off + (n.off - a.off) * k; lift.value.lerpVectors(a.lift, n.lift, k); applyOff(); };
  const end = () => { set(1); cam.up.copy(n.up); tw = null; if (!playing) { cam.up.set(0, 1, 0); const d = cam.position.distanceTo(orbit.target); orbit.minDistance = d * .3; orbit.maxDistance = Math.min(84, d * 1.3); orbit.enabled = true; } kick(); };
  if (jump || calm.matches) end(); else { tw = { t: 0, set, end }; kick(); }
}
/* แว่น 3D: วาดสองตาเคียงกัน · ระยะห่างตาคิดเป็นสัดส่วนของระยะกล้อง (depth) จุดที่ไม่เหลื่อมอยู่หน้าเครื่องเล็กน้อย ปุ่มจึงลอยอยู่หน้าสุดเสมอ */
let eyes = 1, depth = .03; const eyeCam = new T.PerspectiveCamera(); eyeCam.matrixAutoUpdate = eyeCam.matrixWorldAutoUpdate = false;
function render() {
  if (eyes === 1) { twin.value = 0; R.render(scene, cam); return; }
  cam.updateMatrixWorld(); const d = cam.position.distanceTo(orbit.target), P = cam.projectionMatrix;
  for (const i of [0, 1]) {
    const s = (i ? 1 : -1) * d * depth / 2; twin.value = s * P.elements[0] / (d * .8); eyeCam.matrixWorld.copy(cam.matrixWorld).multiply(new T.Matrix4().makeTranslation(s, 0, 0)); eyeCam.matrixWorldInverse.copy(eyeCam.matrixWorld).invert();
    eyeCam.projectionMatrix.copy(P); eyeCam.projectionMatrix.elements[8] -= s * P.elements[0] / (d * .8); eyeCam.projectionMatrixInverse.copy(eyeCam.projectionMatrix).invert();
    R.setViewport(i * W, 0, W, H); R.setScissor(i * W, 0, W, H); R.setScissorTest(true); R.render(scene, eyeCam);
  }
  R.setScissorTest(false);
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
let slow = 0, ratio = window.MUSIC_3D === 'low' ? .4 : Math.min(2, devicePixelRatio || 1); // 'low' = เทสต์บนเครื่องไม่มีการ์ดจอ: จุดภาพน้อยลง ตำแหน่งแตะเท่าเดิม
function frame(now) {
  raf = 0; const gap = last ? now - last : 16, dt = Math.min(.05, gap / 1000); last = now; let busy = false;
  if (gap > 42 && gap < 300) { if (++slow === 20 && ratio > 1) { ratio = Math.max(1, ratio * .7); slow = 0; size(true); } } else if (slow) slow--; // เครื่องช้า = ลดความละเอียด
  if (tw) { tw.t += dt / .75; const k = Math.min(1, tw.t), e = k * k * (3 - 2 * k); if (k < 1) tw.set(e); else tw.end(); busy = true; }
  if (orbit.enabled && orbit.update()) busy = true;
  if (made[kind] && made[kind].update(dt)) busy = true;
  if (sky && sky.m.material.uniforms.a.value < 1) { const u = sky.m.material.uniforms.a; u.value = Math.min(1, u.value + dt / .6); busy = true; } else if (old) { drop(old); old = null; }
  if (scene.fog && haze) { const d = cam.position.distanceTo(orbit.target); scene.fog.near = d + haze[1]; scene.fog.far = d + haze[2]; }
  R.clippingPlanes = kind === 'piano' && playing && !facing && sky && !tw ? [front] : []; front.constant = -FALL - made.piano.g.position.z; floor.position.z = R.clippingPlanes.length ? 84 - front.constant : 35; render(); if (busy || tw) kick(); else last = 0;
}
function size(keep) { W = (host.clientWidth || 1) / eyes; H = host.clientHeight || 1; cam.fov = W < H ? 40 : 32; R.setPixelRatio(ratio); R.setSize(W * eyes, H, false); R.setViewport(0, 0, W * eyes, H); cam.aspect = W / H; cam.updateProjectionMatrix(); if (!keep && kind) { shift(0); go(true); } else applyOff(); kick(); }
function shift(d) { low = Math.max(0, Math.min(52 - whites(), low + d)); }

function show(k) {
  if (!made[k]) { const o = made[k] = make[k](); o.g.position.sub(CENTER[k] || ORIGIN); o.seat = o.bench || o.throne || o.stand; scene.add(o.g); o.g.updateMatrixWorld(true); o.box = box(o.g, k === 'drums' ? o.seat : o.play || null); }
  kind = k; for (const n in made) made[n].g.visible = n === k;
  const o = made[k], c = o.box.getCenter(V(0, 0, 0)), r = o.box.getSize(V(0, 0, 0)).length() * .62, s = sun.shadow.camera; sun.target.position.copy(c); spot.target.position.copy(c); s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 70; s.updateProjectionMatrix(); seat();
}
function seat() { if (made[kind].play) made[kind].play.visible = playing; made[kind].seat.visible = !playing || strung() || kind === 'bass'; cv.style.cursor = playing ? 'pointer' : 'grab'; R.shadowMap.needsUpdate = true; }

/* ── จอมือถือ: กล้องเข้าใกล้เฉพาะลูกที่ใช้ และช่วยเล็งให้นิ้ว ── */
const TIP = 48, MISS = 38; // px: ช่องของโน้ตที่รออยู่กว้างอย่างน้อย TIP · แตะพลาดไม่เกิน MISS = ลูกที่ใกล้ที่สุด
const CLOSE = { ranat: [.95, .97], marimba: [.95, .95], pong: [.8, .42], khong: [1, 1], khim: [1, 1], jakhe: [1, 1], drums: [0, 1], thai: [0, 1] }; // ส่วนของความยาวลูกที่ต้องเห็น [จอตั้ง, จอนอน] · 0 = ใช้มุมเดิม
const cube = (h, k = 1) => { const G0 = h.geometry; if (!G0.boundingBox) G0.computeBoundingBox(); const b = G0.boundingBox.clone(), z = b.getSize(V(0, 0, 0)), a = z.x >= z.y && z.x >= z.z ? 'x' : z.y >= z.z ? 'y' : 'z', cut = z[a] * (1 - k) / 2; b.min[a] += cut; b.max[a] -= cut; h.updateWorldMatrix(true, false); return corners(b).map((s) => s.applyMatrix4(h.matrixWorld)); };
function close(o) {
  const c = CLOSE[kind], k = c && c[wide() ? 1 : 0]; if (!k) return null; let list = o.hits;
  if (kind === 'drums' || kind === 'thai') { if (!song || !use) return null; list = list.filter((h) => use.includes(h.userData.d)); }
  else {
    const all = [...new Set(list.map((h) => h.userData.m))].sort((a, b) => a - b).filter((m) => kind !== 'marimba' || [0, 2, 4, 5, 7, 9, 11].includes(m % 12)); let a = all[0], b = all[all.length - 1];
    if (song && use) { let i = all.findIndex((m) => m >= use[0] - (kind === 'marimba' ? 1 : 0)), j = all.length - 1; while (j > i && all[j - 1] >= use[1]) j--; for (let q = 0; j - i < 6 && j - i < all.length - 1; q++) { if (q % 2 && i > 0) i--; else if (j < all.length - 1) j++; } a = all[i]; b = all[j]; } // อย่างน้อย 7 ลูก ให้ยังต้องเลือกเอง
    else if (kind === 'ranat' || kind === 'marimba') [a, b] = bars;
    list = list.filter((h) => h.userData.m >= a && h.userData.m <= b && (!song || o.spot(h.userData.m) === h.parent));
  }
  return list.length ? list.flatMap((h) => cube(h, k)) : null;
}
/** ช่องแตะที่ควรนับ: ตรงลูก = ลูกนั้น · เฉียดโน้ตที่รออยู่ = โน้ตนั้น · ตกช่องว่าง = ลูกที่ใกล้ที่สุด (เฉพาะนิ้ว ไม่ใช่เมาส์) */
function finger(e, hit) {
  if (e.pointerType === 'mouse' || !e.pointerType) return hit; const id = (h) => (h.userData.k ? h.userData.k.m : h.userData.m), goal = on.goal ? on.goal() : []; if (hit && (!goal.length || goal.includes(id(hit)))) return hit;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) % W, y = e.clientY - r.top; let best = hit, far = MISS, mid = 1e9;
  const gap = (h, min) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; cube(h).forEach((s) => { s.project(cam); const X = (s.x + 1) / 2 * W, Y = (1 - s.y) / 2 * H; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); d = Math.max(d, Y); }); const w = Math.max(0, min - b + a) / 2, t = Math.max(0, min - d + c) / 2; return [Math.hypot(Math.max(0, a - w - x, x - b - w), Math.max(0, c - t - y, y - d - t)), Math.hypot((a + b) / 2 - x, (c + d) / 2 - y)]; };
  const list = made[kind].hits, wait = goal.length ? list.filter((h) => goal.includes(id(h))).map((h) => [h, ...gap(h, TIP)]).filter((q) => q[1] === 0).sort((p, q) => p[2] - q[2])[0] : null; if (wait) return wait[0]; if (hit || bowed()) return hit;
  list.forEach((h) => { const [d, m] = gap(h, 0); if (d < far || (d === far && d < MISS && m < mid)) { best = h; far = d; mid = m; } }); return best;
}

/* ── แตะเครื่องดนตรี ── */
const ray = new T.Raycaster(), ptr = new Map(), at = V(0, 0, 0), plane = new T.Plane(); let down = null;
const aim = (e) => { const r = cv.getBoundingClientRect(); cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) % W / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), cam); };
const key = (e) => { const q = ray.intersectObjects(made[kind].hits, false)[0], h = e ? finger(e, q && q.object) : q && q.object; if (h && made[kind].touched) made[kind].touched(h.userData.c, h); return h ? (struck() ? h.userData.m : h.userData.k.m) : 0; };
function onGuitar() { const o = made[kind]; plane.setFromNormalAndCoplanarPoint(V(0, 0, 1), o.g.localToWorld(V(0, 0, o.plane))); if (!ray.ray.intersectPlane(plane, at)) return null; const p = o.g.worldToLocal(at.clone()); if (p.y > o.NUT + .1 || p.y < o.SADDLE - .5) return null; let fr = null; if (p.y > o.fretY(12)) { fr = 1; while (fr < 12 && o.fretY(fr) > p.y) fr++; } return { x: p.x, y: p.y, fr }; }
function start(e) {
  aim(e); const id = e.pointerId;
  if (kind === 'piano' || struck()) { const m = key(e); if (m || bowed()) ptr.set(id, { m }); if (m) on.key(m, id); if (bowed()) on.bow(id, e.clientX, e.clientY); return; }
  if (kind === 'drums' || kind === 'thai' || kind === 'bass') { const q = ray.intersectObjects(made[kind].hits, false)[0], h = q ? q.object : finger(e); if (h) { made[kind].hit(h.userData.d, q ? q.point : h.getWorldPosition(V(0, 0, 0))); on.drum(h.userData.d, e); kick(); } return; }
  const p = onGuitar(), o = made[kind]; if (!p || Math.abs(p.x) > 1.4) return; ptr.set(id, { x: p.x, dir: 0, n: 0 });
  for (let i = 0; i < o.N; i++) if (Math.abs(p.x - o.sx(i, p.y)) < (o.sx(1, p.y) - o.sx(0, p.y)) * .5) { on.string(i, p.fr); break; }
}
function move(e) {
  const st = ptr.get(e.pointerId); if (!st) return; if (bowed()) return on.bow(e.pointerId, e.clientX, e.clientY);
  if (kind === 'piano' || struck()) { if (song) return; aim(e); const m = key(); if (m && m !== st.m) { st.m = m; on.up(e.pointerId); on.key(m, e.pointerId); } return; } // ในด่านไม่รูดคีย์ กันนิ้วเลื่อนแล้วนับผิด
  if (!strung()) return; const o = made[kind], list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of list.length ? list : [e]) { aim(c); const p = onGuitar(); if (!p) continue; const hit = o.strings.map((s) => s.i).filter((i) => { const s = o.sx(i, p.y); return (st.x < s) !== (p.x < s); }); if (p.x < st.x) hit.reverse(); hit.forEach((i, n) => (n ? setTimeout(() => on.string(i, p.fr), n * 7) : on.string(i, p.fr))); brush(st, p.x - st.x, hit.length, c, o.N); st.x = p.x; }
}
/* ปาด = ข้ามสายครบครึ่งหนึ่งในทิศเดียว นับเวลาจากสายแรก · กลับทิศ = เริ่มปาดใหม่ (ลากขึ้นลงต่อเนื่องได้) */
function brush(s, dx, n, e, N) { if (!n) return; const dir = dx > 0 ? 1 : -1; if (dir !== s.dir) { s.dir = dir; s.n = 0; s.e = { timeStamp: e.timeStamp }; } const was = s.n; s.n += n; if (was < N / 2 && s.n >= N / 2) on.strum(dir > 0 ? 'd' : 'u', s.e); }
cv.addEventListener('pointerdown', (e) => { on.wake(); if (tw || e.button > 0) return; if (playing) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ปล่อยไปแล้ว */ } start(e); } else down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
cv.addEventListener('pointermove', (e) => { if (playing) move(e); });
const up = (e) => { on.up(e.pointerId); ptr.delete(e.pointerId); if (!playing && down && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 350) { start(e); setTimeout(() => on.up(e.pointerId), 350); ptr.delete(e.pointerId); } down = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { R.shadowMap.needsUpdate = true; kick(); });
new ResizeObserver(() => { if (host.clientWidth / eyes !== W || host.clientHeight !== H) size(); }).observe(host);

W = (host.clientWidth || 1) / eyes; H = host.clientHeight || 1; show('piano');
const P = made.piano, keyOf = (m) => P.keys[m - 21];
return { has3d: true, dress, warm, whites, get place() { return sky ? sky.id : ''; }, get low() { return low; }, get still() { return !tw; }, parts: { T, R, scene, cam, made, LOOKS, show },
  /** o: {kind, playing, song, low} · pads() = ส่วนบน/ล่างของจอที่ถูกปุ่มบัง (0–1) */
  frame(o, fn, jump) { pads = fn; playing = o.playing; song = !!o.song; facing = !!o.bow && !!sky; need = o.need || 0; use = o.use || null; if (o.low !== undefined) low = o.low; if (o.bars) bars = o.bars; if (o.kind !== kind) { show(o.kind); jump = true; } else seat(); W = (host.clientWidth || 1) / eyes; H = host.clientHeight || 1; if (cv.width !== Math.floor(W * eyes * ratio) || cv.height !== Math.floor(H * ratio)) size(true); shift(0); go(jump); },
  octave(d) { shift(d * 7); go(); },
  /** แว่น 3D: k = ความลึก (0 = ปิด) */
  glass(k) { eyes = k ? 2 : 1; if (k) depth = k; size(); },
  key(m, down1) { P.press(keyOf(m), down1); kick(); }, guide(m) { if (struck()) made[kind].guide([].concat(m)); else P.guide([].concat(m)); kick(); }, names(...a) { made[kind].names(...a); kick(); },
  strike(m, hand) { made[kind].strike(m, hand); kick(); },
  /** เครื่องสี/เป่า: เสียง m ดังแรง lv · dx = จุดภาพที่คันชักขยับ (ไม่ใส่ = สีเอง) */
  air(m, lv, dx) { if (!air()) return; made[kind].air(m, lv, dx === undefined ? undefined : (wide() ? -dx[1] : dx[0]) * .011); kick(); },
  chord(f) { if (made[kind].chord) made[kind].chord(f); kick(); }, pluck(i) { if (made[kind].pluck) made[kind].pluck(i); kick(); }, drum(d) { made[kind].hit(d); kick(); },
  beat(ids) { ['drums', 'thai', 'bass'].forEach((k) => { if (made[k]) made[k].guide(ids); }); kick(); },
  release() { ptr.clear(); ['khim', 'jakhe'].forEach((k) => { if (made[k]) made[k].touched(); }); }, redraw: render,
  /** จุดเริ่มและจบของการปาดผ่านทุกสายบนจอ (เทสต์) */
  sweep() { const o = made[kind], r = cv.getBoundingClientRect(); cam.updateMatrixWorld(); return [-1, 1].map((s) => { const v = o.g.localToWorld(V(s * (kind === 'uke' ? .5 : .42), -.6, o.plane)).project(cam); return [r.left + (v.x + 1) / 2 * W, r.top + (1 - v.y) / 2 * H]; }); },
  drumAt(d) { const v = (made[kind].parts[d].tag || made[kind].parts[d].head || made[kind].parts[d].b).getWorldPosition(V(0, 0, 0)); cam.updateMatrixWorld(); v.project(cam); const r = cv.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * W, r.top + (1 - v.y) / 2 * H]; },
  at(m) { const v = struck() ? made[kind].spot(m).getWorldPosition(V(0, 0, 0)) : keyOf(m).lab ? keyOf(m).lab.getWorldPosition(V(0, 0, 0)) : keyOf(m).getWorldPosition(V(0, 0, 0)); cam.updateMatrixWorld(); v.project(cam); const r = cv.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * W, r.top + (1 - v.y) / 2 * H]; } };
}
