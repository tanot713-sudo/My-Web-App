// ภาพ 3 มิติของแล็บห้องเรียนวิศวกรรม (ES module; eng-sims.js โหลดเมื่อกด "3 มิติ") — โมเดลใน assets/eng/glb จาก tools/eng-models
// SET[id แบบจำลอง](m, v, o) ขยับโมเดลจากค่าที่ปรับ v และผลของสูตร o · เพิ่มแบบจำลองใหม่: เพิ่มที่นี่ + D3 ใน eng-sims.js + PRECACHE
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DIR = './assets/eng/glb/', INK = '#dff6ee', CH1 = '#ffd54a', CH2 = '#4fd8ff', GRID = '#2c4a50';
const num = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
// ระยะยืดที่แสดง (สัดส่วนของช่วงวัด): ช่วงยืดหยุ่นขยายให้มองเห็น · เกินจุดครากแล้วคอด ไม่ขาด เพราะสูตรไม่มีค่าความแข็งแรงสูงสุด
export const stretch = r => r <= 1 ? 0.05 * r : 0.05 + Math.min(0.3, (r - 1) * 0.6);
// เวลาต่อช่องของจอ 10 ช่อง (ลำดับ 1-2-5) ที่เห็นคลื่นราว 2 ลูกขึ้นไป
export const timeDiv = f => { const t = 2 / f / 10, p = 10 ** Math.floor(Math.log10(t)); return [1, 2, 5, 10].find(k => k * p >= t * 0.999) * p; };

export const SET = {
  tensile(m, v, o) {
    const r = o.s / v.Y, neck = r > 1, e = stretch(r), L = m.info.gauge_length, w = Math.min(1.4, Math.max(0.7, v.d / 10)) / Math.sqrt(1 + e);
    m.move('pull', e * L / m.info.moves.pull.crosshead.slide[1]);
    m.part.gauge.visible = !neck; m.part.neck.visible = m.part.neck_top.visible = neck;
    for (const k of ['gauge', 'neck', 'neck_top']) m.part[k].scale.set(w, 1 + e, w);
    m.screen('force', (g, W, H) => { g.fillStyle = INK; g.textAlign = 'right'; g.font = `600 ${H * .36}px sans-serif`; g.fillText(num(v.F, 1) + ' kN', W * .94, H * .42); g.font = `${H * .26}px sans-serif`; g.fillText(num(o.s, 1) + ' MPa', W * .94, H * .82); });
  },
  rlc(m, v, o) {
    const w = 2 * Math.PI * v.f, X = w * v.L / 1e3 - 1e6 / (w * v.C), lag = Math.atan2(X, v.R), dt = timeDiv(v.f);
    m.move('frequency', (v.f - 5) / 495);
    m.screen('generator', (g, W, H) => { g.fillStyle = INK; g.textAlign = 'right'; g.font = `600 ${H * .7}px sans-serif`; g.fillText(num(v.f) + ' Hz', W * .95, H * .76); });
    // ช่อง 1 = แรงดันแหล่งจ่าย · ช่อง 2 = แรงดันคร่อม R (ตามกระแส) สเกลเดียวกัน
    m.screen('scope', (g, W, H) => {
      const h = H * .86; g.strokeStyle = GRID; g.lineWidth = 2; g.beginPath();
      for (let i = 1; i < 10; i++) { g.moveTo(W * i / 10, 0); g.lineTo(W * i / 10, h); } for (let i = 1; i < 8; i++) { g.moveTo(0, h * i / 8); g.lineTo(W, h * i / 8); } g.stroke();
      for (const [c, a, p] of [[CH1, 1, 0], [CH2, o.p, lag]]) { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 400; i++) g.lineTo(W * i / 400, h / 2 - a * h * .42 * Math.sin(w * dt * 10 * i / 400 - p)); g.stroke(); }
      g.font = `${H * .1}px sans-serif`; g.textAlign = 'left'; g.fillStyle = CH1; g.fillText('CH1 V', W * .02, H * .97); g.fillStyle = CH2; g.fillText('CH2 VR', W * .32, H * .97);
      g.textAlign = 'right'; g.fillStyle = INK; g.fillText(+(dt * 1e3).toPrecision(2) + ' ms/div', W * .98, H * .97);
    });
  },
};

let infoP = null;
const info = () => infoP = infoP || fetch(DIR + 'parts.json').then(r => { if (!r.ok) throw new Error('parts ' + r.status); return r.json(); }).catch(e => { infoP = null; throw e; });
const vec = a => new T.Vector3(...a);
const free = scene => scene.traverse(n => { if (n.geometry) n.geometry.dispose(); for (const x of [].concat(n.material || [])) { if (x.map) x.map.dispose(); x.dispose(); } });

/** วางโมเดลใน el · คืน { draw(v, o), explode(เปิด), dispose() } · WebGL หรือไฟล์ใช้ไม่ได้ = throw */
export async function open(el, id, glb, label) {
  const [all, gltf] = await Promise.all([info(), new GLTFLoader().loadAsync(DIR + glb + '.glb')]);
  const d = all[glb], R = new T.WebGLRenderer({ antialias: true, alpha: true }), S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1.7, 0.05, 60), C = R.domElement;
  R.setPixelRatio(Math.min(2, devicePixelRatio)); R.toneMapping = T.ACESFilmicToneMapping;
  const pm = new T.PMREMGenerator(R), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04); S.environment = env.texture; S.environmentIntensity = 0.45; room.dispose(); pm.dispose();
  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-2, 4, 3); S.add(sun, gltf.scene);

  const part = {}, home = {}, shift = {}, screens = {}; let far = 0, raf = 0;
  for (const n of [...gltf.scene.children]) { part[n.name] = n; home[n.name] = n.position.clone(); shift[n.name] = new T.Vector3(); }
  for (const k in d.hidden) part[k].visible = false;
  for (const k in d.screens) {
    const q = d.screens[k], c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * q.size[1] / q.size[0]);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const p = new T.Mesh(new T.PlaneGeometry(...q.size), new T.MeshBasicMaterial({ map, toneMapped: false })), t = T.MathUtils.degToRad(q.turn_y);
    p.rotation.y = t; p.position.copy(vec(q.center)).add(new T.Vector3(Math.sin(t), 0, Math.cos(t)).multiplyScalar(0.004)); part[q.object].add(p); screens[k] = { c, map };
  }
  const place = () => { for (const k in part) part[k].position.copy(home[k]).add(shift[(d.follow || {})[k] || k]).addScaledVector(vec(d.explode[k] || [0, 0, 0]), far); };
  const m = {
    info: d, part,
    move(name, x) { const q = d.moves[name]; for (const k in q) { if (q[k].slide) shift[k] = vec(q[k].slide).multiplyScalar(x); if (q[k].axis) part[k].quaternion.setFromAxisAngle(vec(q[k].axis), T.MathUtils.degToRad(q[k].deg * x)); } },
    screen(k, fn) { const { c, map } = screens[k], g = c.getContext('2d'); g.fillStyle = '#04161a'; g.fillRect(0, 0, c.width, c.height); fn(g, c.width, c.height); map.needsUpdate = true; },
  };
  const ctl = new OrbitControls(cam, C); ctl.enablePan = false; ctl.enableZoom = true;
  C.style.touchAction = 'pan-y'; // ปัดขึ้นลงยังเลื่อนหน้าได้ ปัดข้างหมุนโมเดล
  C.setAttribute('role', 'img'); C.setAttribute('aria-label', label);
  const paint = () => R.render(S, cam);
  // ถอยกล้องตามมุมที่มองอยู่จนเห็นครบทุกชิ้น
  const fit = () => {
    const box = new T.Box3().setFromObject(gltf.scene), mid = box.getCenter(new T.Vector3()), dir = cam.position.clone().sub(ctl.target).normalize();
    cam.position.copy(mid).add(dir); cam.lookAt(mid); cam.updateMatrixWorld();
    const inv = cam.quaternion.clone().invert(), ty = Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * 0.94, tx = ty * cam.aspect; let far1 = 0;
    for (let i = 0; i < 8; i++) { const p = new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid).applyQuaternion(inv); far1 = Math.max(far1, p.z + Math.max(Math.abs(p.x) / tx, Math.abs(p.y) / ty)); }
    ctl.target.copy(mid); cam.position.copy(mid).addScaledVector(dir, far1); ctl.minDistance = far1 * 0.3; ctl.maxDistance = far1 * 1.6; ctl.update();
  };
  const [az, up] = d.view.map(T.MathUtils.degToRad); cam.position.set(Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up));
  const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; R.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); paint(); };
  el.replaceChildren(C); ctl.addEventListener('change', paint); C.addEventListener('webglcontextrestored', paint);
  const ro = new ResizeObserver(size); ro.observe(el);
  return {
    draw(v, o) { SET[id](m, v, o); place(); paint(); },
    explode(on) {
      cancelAnimationFrame(raf); const a = far, b = on ? 1 : 0, still = matchMedia('(prefers-reduced-motion: reduce)').matches; let t0 = null;
      const step = t => { t0 = t0 == null ? t : t0; const x = still ? 1 : Math.min(1, (t - t0) / 450); far = a + (b - a) * x * x * (3 - 2 * x); place(); fit(); paint(); if (x < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); free(S); env.dispose(); R.dispose(); R.forceContextLoss(); C.remove(); },
  };
}
