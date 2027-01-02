/* codespace-3d.js — ฉาก 3D ของ codespace.html (Three.js): เกาะในด่าน, ฐาน, หุ่น Bolt · กฎ: docs/rules/codespace.md
   create() คืนฉากที่มีหน้าตาเดียวกับ svgStage() ใน codespace-art.js · เปิด WebGL ไม่ได้ = โยน error แล้วหน้าใช้ภาพ SVG แทน
   วาดเฉพาะตอนมีการเคลื่อนไหว (tweens ไม่ว่าง) ไม่มีลูปวาดตลอดเวลา */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* โทนสี: NIGHT = ฐานยังมืด, DAWN = ดาว 1 / ฐานติดไฟครบ — ฐานไล่จากมืดไปสว่างตามจำนวนด่านที่ผ่าน */
const NIGHT = { sky0: '#2b2163', sky1: '#141040', sky2: '#070719', ground: '#33286b', ground2: '#271d55', cliff: '#1b1440', rock: '#372c70', rock2: '#4a3d8c', plant: '#7a4f9c', cry: '#1597c9', planet: '#c9654c', key: '#a9a6ff', keyI: 1.15, amb: '#5a50d8', ambI: .75, rim: '#ff6fb5', star: 1 };
const DAWN = { sky0: '#ffb38a', sky1: '#f47c7c', sky2: '#6d4598', ground: '#d9683f', ground2: '#b54a34', cliff: '#8d3b3f', rock: '#b8513f', rock2: '#d9704f', plant: '#3fc7a0', cry: '#00a9b8', planet: '#ffe9c9', key: '#fff1d6', keyI: 3.2, amb: '#ff9f9a', ambI: 1.3, rim: '#8f7bff', star: .45 };
/* โหมดสว่างของเว็บ (data-theme="light"): EVE = เช้าหมอกม่วงอ่อน, DAY = กลางวันฟ้าใส — ไล่จากฐานดับไปติดครบแบบเดียวกัน */
const EVE = { sky0: '#e3d3f2', sky1: '#cdc6f4', sky2: '#b7bdf0', ground: '#8f7fc4', ground2: '#7566ad', cliff: '#5e5096', rock: '#8272ba', rock2: '#a294d3', plant: '#a67fd0', cry: '#1fa3cf', planet: '#f0a08c', key: '#fff3ea', keyI: 1.7, amb: '#c9c4ff', ambI: 1.35, rim: '#ffb3d6', star: 0 };
const DAY = { sky0: '#ffe9cf', sky1: '#cfe6ff', sky2: '#a5c9fb', ground: '#ef9a63', ground2: '#cf7348', cliff: '#a9563f', rock: '#d3764f', rock2: '#eb9a70', plant: '#35bd95', cry: '#00a2b5', planet: '#ffd9b8', key: '#fffaf0', keyI: 3.1, amb: '#e6efff', ambI: 1.5, rim: '#a9b6ff', star: 0 };
/* ดาว 2 เรดาร์ (ในด่าน m.planet = 2): ดาวน้ำแข็งสีเขียวฟ้า พืชชมพู */
const DAWN2 = { ...DAWN, sky0: '#a9ecd2', sky1: '#4aa3ad', sky2: '#2f3f86', ground: '#3d93a0', ground2: '#2c7386', cliff: '#25526f', rock: '#33788f', rock2: '#4f9fb0', plant: '#ff8fc0', cry: '#ffb52e', planet: '#ffc2a0', amb: '#9fe6e0', rim: '#c9a0ff' };
const DAY2 = { ...DAY, sky0: '#e6fbef', sky1: '#bfeaf0', sky2: '#93c9ee', ground: '#6cc3bd', ground2: '#4ba2a5', cliff: '#3b7f8d', rock: '#4b9fa8', rock2: '#7ccbc8', plant: '#f58ab8', cry: '#f0a010', planet: '#ffc9ad', amb: '#e2fbf6', rim: '#b9b0ff' };
/* ดาว 3 เหมืองแร่: ถ้ำม่วง คริสตัลเขียว */
const DAWN3 = { ...DAWN, sky0: '#f3a6c8', sky1: '#8a55b8', sky2: '#2f1f63', ground: '#8f57b5', ground2: '#6f3f98', cliff: '#4c2c74', rock: '#7a479f', rock2: '#a670c9', plant: '#ffb84d', cry: '#2fe08a', planet: '#9fe3ff', amb: '#d8a6ff', rim: '#7fe0ff' };
const DAY3 = { ...DAY, sky0: '#ffeaf3', sky1: '#e6d3fa', sky2: '#bfb4f2', ground: '#b98bdc', ground2: '#9a6cc2', cliff: '#77509f', rock: '#a477c9', rock2: '#cba6e6', plant: '#f0a040', cry: '#14b871', planet: '#a9dcf5', amb: '#f3e6ff', rim: '#a9d8ff' };
/* ดาว 4 โรงงานหุ่น: ป่าเขียว ฟ้าเหลือง คริสตัลชมพู */
const DAWN4 = { ...DAWN, sky0: '#ffe39a', sky1: '#6fc296', sky2: '#24506b', ground: '#4f9d63', ground2: '#3b7f58', cliff: '#2b5a50', rock: '#467f63', rock2: '#6bab7e', plant: '#ffd257', cry: '#ff6fae', planet: '#ffb59c', amb: '#c9f0b5', rim: '#ffd9a0' };
const DAY4 = { ...DAY, sky0: '#fff6d2', sky1: '#d3f2dc', sky2: '#a3dcd0', ground: '#86cf8e', ground2: '#65b07c', cliff: '#4c8a6e', rock: '#6aac83', rock2: '#9fdca4', plant: '#f2b93b', cry: '#ea4f92', planet: '#ffc7b0', amb: '#f1ffe6', rim: '#ffe2b0' };
/* ดาว 5 จรวดกลับบ้าน: ทะเลทรายทอง ฟ้าค่ำน้ำเงิน คริสตัลฟ้า */
const DAWN5 = { ...DAWN, sky0: '#ffc46b', sky1: '#7a6fc4', sky2: '#1c2461', ground: '#e0a848', ground2: '#c98a3a', cliff: '#8a5230', rock: '#b9803f', rock2: '#e6b762', plant: '#58d6c0', cry: '#4fc3ff', planet: '#d7b8ff', amb: '#ffe2ad', rim: '#ffd08a' };
const DAY5 = { ...DAY, sky0: '#fff0cf', sky1: '#d9e2ff', sky2: '#a9c0f5', ground: '#f3cb74', ground2: '#e0ac57', cliff: '#b87c46', rock: '#d6a35c', rock2: '#ffe0a0', plant: '#2fb8a2', cry: '#2f9fe8', planet: '#d9c6ff', amb: '#fff4dc', rim: '#ffe6b8' };
const WHITE = '#fbfaff', NAVY = '#2b3060', ORANGE = '#ff9b2f', GOLD = '#ffd35c', CYAN = '#6ff4ff', RED = '#ff5d5d', LAMP_OFF = '#1a1b3a', LAMP_ON = '#ffb52e';
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], YAW = .5, HALF = Math.PI / 2;
const EASE = { line: (k) => k, inout: (k) => k * k * (3 - 2 * k), out: (k) => 1 - (1 - k) ** 3, pop: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };

export function create() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) throw new Error('no webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info'); // ไม่มีการ์ดจอ = วาดด้วย CPU หน้าค้างหลายวินาที → ใช้ภาพ SVG (window.CODESPACE_3D = true บังคับ 3D ในเทสต์/ทำภาพปก)
  if (!window.CODESPACE_3D && info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { gl.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error('software gl'); }
  canvas.className = 'cs-3d'; canvas.setAttribute('aria-hidden', 'true');
  const R = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .86;
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const S = new T.Scene(), still = matchMedia('(prefers-reduced-motion: reduce)');
  const env = () => { const p = new T.PMREMGenerator(R); S.environment = p.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .22; p.dispose(); };
  env();

  /* ── เวลา: tween ที่กำลังวิ่ง = เหตุผลเดียวที่จะวาดเฟรมใหม่ ── */
  let tweens = [], raf = 0, last = 0, slow = 0;
  function frame(now) {
    raf = 0;
    if (last && now - last > 45) { if (++slow === 15) R.setPixelRatio(1); } else if (slow > 0 && slow < 15) slow--; // เครื่องช้า = ลดความละเอียด
    last = now;
    tweens = tweens.filter((t) => { if (t.t0 == null) t.t0 = now; const k = Math.min(1, (now - t.t0) / t.ms); if (k >= 0) t.fn(t.ease(Math.max(0, k)), k); if (k === 1 && t.ok) t.ok(); return k < 1; });
    R.render(S, cam);
    if (tweens.length) kick(); else last = 0;
  }
  function kick() { if (!raf && canvas.isConnected) raf = requestAnimationFrame(frame); }
  function tween(ms, fn, ease = EASE.inout) {
    if (still.matches || !canvas.isConnected) { fn(1, 1); kick(); return Promise.resolve(); }
    return new Promise((ok) => { tweens.push({ ms, fn, ease, ok }); kick(); });
  }

  /* ── ชิ้นส่วน ── */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: .75, ...o });
  const flat = (color, o) => new T.MeshBasicMaterial({ color, ...o });
  const M = { // วัสดุใช้ร่วมกันทั้งฉาก: paint() เปลี่ยนสีที่นี่ที่เดียว
    ground: mat(DAWN.ground, { roughness: .9 }), ground2: mat(DAWN.ground2, { roughness: .9, flatShading: true, side: T.DoubleSide }), cliff: mat(DAWN.cliff, { roughness: .9, flatShading: true, side: T.DoubleSide }),
    rock: mat(DAWN.rock, { flatShading: true }), rock2: mat(DAWN.rock2, { flatShading: true }), plant: mat(DAWN.plant, { emissive: DAWN.plant, emissiveIntensity: .3 }), cry: mat(DAWN.cry, { emissive: DAWN.cry, emissiveIntensity: .45, roughness: .2, flatShading: true }), planet: mat(DAWN.planet, { roughness: 1 }),
    tileA: mat('#ffe2ba', { roughness: .55 }), tileB: mat('#f7c48f', { roughness: .55 }), white: mat(WHITE, { roughness: .3 }), navy: mat(NAVY, { roughness: .45 }), orange: mat(ORANGE, { roughness: .4 }), visor: mat('#141833', { roughness: .08, metalness: .3 }),
    met: mat('#4a3350', { roughness: .8, flatShading: true, emissive: '#ff5a2a', emissiveIntensity: .22 }), eye: flat('#7ff6ff'), leaf: mat('#3fb56b', { roughness: .35 }), gold2: mat('#ffd257', { roughness: .4 }), red: flat(RED), gold: mat(GOLD, { emissive: '#ffae00', emissiveIntensity: .8 }), ring: flat(GOLD), panel: mat('#2466d6', { roughness: .15, metalness: .5, emissive: '#1b4fc0' }), stripe: flat('#c9d8ff'), sun: flat('#fff3cf', { toneMapped: false })
  };
  const mesh = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; p.add(o); return o; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const glowTex = canvasTex(128, 128, (g) => { const l = g.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.25, 'rgba(255,255,255,.45)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); });
  const beamTex = canvasTex(4, 64, (g) => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#000'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); });
  function glow(p, color, s, x, y, z, opacity, depthTest = false) { const g = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, depthWrite: false, depthTest, opacity })); g.scale.setScalar(s); g.position.set(x, y, z); p.add(g); return g; }
  function slab(w, h, d, r = .12, b = .05) { // กล่องมุมมน
    const s = new T.Shape(), x = w / 2 - b, y = d / 2 - b;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 }); g.rotateX(-HALF); g.translate(0, b, 0); return g;
  }
  function rock(p, x, y, z, s) {
    const g = new T.IcosahedronGeometry(s, 1), a = g.attributes.position, h = {};
    for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map((v) => v.toFixed(3)).join(); h[k] ??= .72 + rnd() * .5; a.setXYZ(i, a.getX(i) * h[k], a.getY(i) * h[k] * 1.15, a.getZ(i) * h[k]); }
    g.computeVertexNormals(); mesh(p, g, rnd() > .5 ? M.rock : M.rock2, x, y, z).rotation.y = rnd() * 6;
  }
  function crystal(p, x, y, z, s = 1) {
    const q = new T.Group(); q.position.set(x, y, z); q.scale.setScalar(s); p.add(q);
    for (const [dx, dz, h, tilt] of [[0, 0, .62, 0], [.15, .05, .36, -.4], [-.14, .06, .3, .42]]) {
      const one = new T.Group(), tip = new T.CylinderGeometry(.001, .11, h * .35, 6), low = new T.CylinderGeometry(.11, .075, h * .5, 6); tip.translate(0, h * .675, 0); low.translate(0, h * .25, 0);
      mesh(one, tip, M.cry); mesh(one, low, M.cry); one.position.set(dx, 0, dz); one.rotation.z = tilt; q.add(one);
    }
    glow(q, '#12c4e8', 1.4, 0, .3, 0, .26); return q;
  }
  function plant(p, x, z, s) { for (let i = 0; i < 3; i++) { const h = (.25 + rnd() * .35) * s, dx = (i - 1) * .14 * s; mesh(p, new T.CylinderGeometry(.02, .03, h, 6), M.cliff, x + dx, h / 2, z + (i % 2) * .1); mesh(p, new T.SphereGeometry(.085 * s, 12, 10), M.plant, x + dx, h + .04, z + (i % 2) * .1); } }
  function crater(p, x, z, s) { const t = mesh(p, new T.TorusGeometry(s, s * .22, 8, 24), M.ground2, x, 0, z); t.rotation.x = HALF; t.scale.z = .6; mesh(p, new T.CircleGeometry(s, 24), M.cliff, x, .012, z).rotation.x = -HALF; }
  const inside = (x, z, rx, rz) => (x / rx) ** 4 + (z / rz) ** 4 < .72;
  function island(p, rx, rz) { // ผิวโค้งมน + หน้าผาหินด้านล่าง
    const n = 64, ring = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (c ** 4 + s ** 4) ** -.25; return [c * q * rx * (1 + .03 * Math.sin(a * 5) + .025 * Math.sin(a * 9 + 1)), s * q * rz * (1 + .03 * Math.cos(a * 6) + .025 * Math.sin(a * 8))]; });
    const lv = [[1, 0], [1.015, -.22], [.95, -.7], [.8, -1.35], [.52, -2.2], [.2, -2.9]];
    const at = (j, L) => { const u = ring[j % n], k = L[0] * (L === lv[0] ? 1 : 1 + .08 * Math.sin((j % n) * 2.4 + L[1] * 5)); return [u[0] * k, L[1] + (L === lv[0] ? 0 : .12 * Math.sin((j % n) * 1.7)), u[1] * k]; };
    const v = [[], [], []];
    for (let i = 0; i < n; i++) {
      v[0].push(0, 0, 0, ...at(i + 1, lv[0]), ...at(i, lv[0]));
      for (let l = 0; l < 5; l++) v[l ? 2 : 1].push(...at(i, lv[l]), ...at(i + 1, lv[l]), ...at(i, lv[l + 1]), ...at(i + 1, lv[l]), ...at(i + 1, lv[l + 1]), ...at(i, lv[l + 1]));
    }
    v.forEach((a, i) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); mesh(p, g, [M.ground, M.ground2, M.cliff][i]); });
  }
  function bake(g) { // รวมชิ้นที่ไม่ขยับและใช้วัสดุเดียวกันเป็นก้อนเดียว ลดภาระการ์ดจอมือถือ
    const by = new Map(), out = new T.Group(); g.updateMatrixWorld(true);
    g.traverse((o) => { if (!o.isMesh) return; let q = o.geometry; if (q.index) q = q.toNonIndexed(); else q = q.clone(); q.applyMatrix4(o.matrixWorld); q.deleteAttribute('uv'); o.geometry.dispose(); by.set(o.material, (by.get(o.material) || []).concat(q)); });
    by.forEach((list, m) => { mesh(out, mergeGeometries(list), m); list.forEach((q) => q.dispose()); }); return out;
  }
  function wipe(g) { if (!g) return; g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isSprite || o.userData.own) { if (o.userData.own && o.material.map) o.material.map.dispose(); o.material.dispose(); } }); S.remove(g); }

  /* ── หุ่น Bolt: หน้าหันไปทาง +x ── */
  const bolt = (() => {
    const g = new T.Group(), body = new T.Group(), head = new T.Group(), wheels = [], eyes = [], arms = [], glad = [], brows = [], dizzy = new T.Group(); g.add(body); body.add(head);
    for (const k of [-1, 1]) {
      const w = new T.Group(); w.position.set(0, .13, k * .235); g.add(w); wheels.push(w);
      mesh(w, new T.CapsuleGeometry(.125, .3, 8, 16), M.navy).rotation.z = HALF;
      for (const u of [-.15, 0, .15]) mesh(w, new T.CylinderGeometry(.06, .06, .02, 16), M.orange, u, 0, k * .13).rotation.x = HALF;
      arms.push(mesh(body, new T.SphereGeometry(.075, 16, 12), M.white, .06, .34, k * .29));
      const e = mesh(head, new T.CapsuleGeometry(.036, .055, 6, 12), M.eye, .315, .015, k * .098); eyes.push(e); glow(e, '#5deaff', .24, .03, 0, 0, .4, true);
      mesh(head, new T.CylinderGeometry(.085, .085, .07, 20), M.orange, 0, 0, k * .345).rotation.x = HALF;
    }
    mesh(body, new T.SphereGeometry(.25, 28, 20), M.white, 0, .33, 0).scale.set(1, .8, 1);
    mesh(body, new T.TorusGeometry(.225, .028, 8, 32), M.orange, 0, .35, 0).rotation.x = HALF;
    head.position.y = .7;
    mesh(head, new T.SphereGeometry(.31, 32, 24), M.white).scale.set(.93, .82, 1.12);
    mesh(head, new T.SphereGeometry(.28, 32, 24), M.visor, .085, -.005, 0).scale.set(.86, .66, .98);
    mesh(head, new T.CylinderGeometry(.013, .013, .17, 8), M.navy, -.05, .32, 0); mesh(head, new T.SphereGeometry(.05, 14, 10), M.red, -.05, .42, 0);
    for (let i = 0; i < 3; i++) mesh(dizzy, new T.OctahedronGeometry(.07), M.gold, Math.cos(i * 2.1) * .4, .5, Math.sin(i * 2.1) * .4);
    dizzy.visible = false; head.add(dizzy);
    const arc = (r, x, y, z, flip) => { const o = mesh(head, new T.TorusGeometry(r, .014, 8, 16, Math.PI), M.eye, x, y, z); o.rotation.set(flip ? Math.PI : 0, HALF, 0); o.visible = false; return o; };
    for (const k of [-1, 1]) { glad.push(arc(.045, .315, 0, k * .1)); const b = mesh(head, new T.BoxGeometry(.016, .02, .105), M.red, .3, .085, k * .1); b.visible = false; brows.push(b); }
    const smile = arc(.04, .315, -.055, 0, true), frown = arc(.034, .305, -.095, 0), tear = mesh(head, new T.SphereGeometry(.026, 12, 10), M.cry, .315, -.03, .13); tear.visible = false;
    return { g, body, head, wheels, eyes, arms, glad, brows, smile, frown, tear, dizzy };
  })();
  let mood = 'calm';
  const EYE = { calm: 1, happy: 1, sad: .7, angry: .62, dizzy: .3 };
  function face(m) { // สีหน้า: calm happy sad angry dizzy
    const b = bolt; b.eyes.forEach((e) => { e.visible = m !== 'happy'; e.scale.y = EYE[m]; }); b.glad.forEach((e) => { e.visible = m === 'happy'; });
    b.brows.forEach((e, i) => { e.visible = m === 'sad' || m === 'angry'; e.material = m === 'angry' ? M.red : M.eye; e.rotation.x = (i ? 1 : -1) * (m === 'angry' ? -.5 : .5); });
    b.smile.visible = m === 'happy'; b.frown.visible = m === 'sad' || m === 'angry'; b.tear.visible = false; b.dizzy.visible = m === 'dizzy';
  }
  const armY = (y) => bolt.arms.forEach((a) => { a.position.y = y; });
  function pose() { for (const o of [bolt.body, bolt.head, ...bolt.wheels]) o.rotation.set(0, 0, 0); bolt.body.position.y = 0; bolt.head.position.y = .7; armY(.34); mood = 'calm'; face(mood); }
  function toCam() { const a = Math.atan2(cam.position.x, cam.position.z) - HALF - bolt.g.rotation.y; return Math.atan2(Math.sin(a), Math.cos(a)); } // หันแค่หัวเข้าหากล้อง ทิศของตัวยังบอกทางเดิน
  function look(to, ms = 260) { const a = bolt.head.rotation.y; return tween(ms, (k) => { bolt.head.rotation.y = a + (to - a) * k; }); }
  function feel(m) { // sad = แพ้ · angry = ปล่อยให้รอนาน (งอนแบบน่ารัก) · calm = กลับมาเล่น
    if (m === mood) return; mood = m; const b = bolt, e = epoch, ok = () => e === epoch && mood === m; b.head.rotation.x = b.head.rotation.z = 0; face(m); idle();
    if (m === 'calm') { look(0); armY(.34); b.head.position.y = .7; kick(); return; }
    look(toCam());
    if (m === 'sad') { armY(.27); tween(700, (k, t) => { if (!ok()) return; b.head.position.y = .7 - .05 * k; b.head.rotation.z = -.22 * k; b.body.rotation.x = Math.sin(t * Math.PI * 3) * .05 * (1 - t); }).then(() => { if (!ok() || still.matches) return; b.tear.visible = true; tween(1100, (k) => { b.tear.position.y = -.03 - .16 * k; b.tear.scale.setScalar(1.001 - k * .5); if (k === 1) b.tear.visible = false; }, EASE.line); }); }
    if (m === 'angry') stomp(6);
  }
  function stomp(n) {
    const b = bolt, e = epoch, y = toCam(); if (still.matches) return; armY(.4);
    for (const k of [-1, 1]) for (const wait of [0, 420]) setTimeout(() => { if (e === epoch && mood === 'angry') puff(k); }, wait);
    tween(n * 210, (k, t) => { if (e !== epoch || mood !== 'angry') return; b.body.position.y = Math.abs(Math.sin(t * n * Math.PI)) * .09; b.body.rotation.x = Math.sin(t * n * Math.PI) * .09; b.head.rotation.y = y + Math.sin(t * n * Math.PI) * .22; }, EASE.line).then(() => { if (e === epoch) b.body.rotation.x = 0; });
  }
  function puff(k) { const o = mesh(bolt.head, new T.SphereGeometry(.06, 12, 10), M.white, 0, .1, k * .4); tween(620, (q) => { o.position.set(0, .1 + .32 * q, k * (.4 + .18 * q)); o.scale.setScalar(Math.sin(Math.min(1, q + .15) * Math.PI) * 1.3 + .001); }, EASE.out).then(() => { bolt.head.remove(o); o.geometry.dispose(); }); }
  function hello() { // แตะโดน: ร้องชื่อ กระโดด ยกแขน
    const b = bolt, e = epoch, free = !tweens.length, was = mood === 'angry' ? 'calm' : mood; face('happy'); const y = toCam();
    tween(850, (k, t) => { if (e !== epoch) return; b.smile.scale.setScalar(1 + .5 * Math.abs(Math.sin(t * Math.PI * 2))); if (!free) return; b.body.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * .22; armY(.34 + .24 * Math.sin(t * Math.PI)); b.head.rotation.y = y * Math.min(1, t * 4); b.head.rotation.z = Math.sin(t * Math.PI * 4) * .12; }, EASE.line)
      .then(() => { if (e !== epoch) return; mood = was; face(was); if (free) { b.head.rotation.z = 0; look(was === 'calm' ? 0 : y); } });
  }
  function burst(p, x, y, z, m, n) { // เศษกระจาย
    if (still.matches) return;
    const bits = Array.from({ length: n }, (_, i) => { const o = mesh(p, new T.TetrahedronGeometry(.05 + (i % 3) * .02), m, x, y, z), a = i / n * 6.28; o.userData.v = [Math.cos(a) * (.5 + (i % 2) * .35), .7 + (i % 4) * .22, Math.sin(a) * (.5 + (i % 2) * .35)]; return o; });
    tween(620, (k) => bits.forEach((o) => { const v = o.userData.v; o.position.set(x + v[0] * k, y + v[1] * k * 1.8 - 1.9 * k * k, z + v[2] * k); o.rotation.set(k * 7, k * 9, 0); o.scale.setScalar(1.001 - k); }), EASE.line).then(() => bits.forEach((o) => { p.remove(o); o.geometry.dispose(); }));
  }

  /* ── ท้องฟ้าและแสง ── */
  const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256;
  const sky = new T.CanvasTexture(skyC); sky.colorSpace = T.SRGBColorSpace; S.background = sky;
  const key = new T.DirectionalLight(DAWN.key, 3), hemi = new T.HemisphereLight(DAWN.amb, DAWN.cliff, 1), rim = new T.DirectionalLight(DAWN.rim, 1.6);
  key.position.set(-3, 9, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 30 }); key.shadow.radius = 3; key.shadow.bias = -.0006; key.shadow.normalBias = .03; rim.position.set(6, 3, -8);
  S.add(key, hemi, rim, bolt.g);
  const stars = (() => { const a = []; for (let i = 0; i < 420; i++) { const t = rnd() * 6.28, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u) * 60; a.push(q * Math.cos(t), u * 60, q * Math.sin(t)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); return new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 1.8, sizeAttenuation: false, transparent: true })); })(); S.add(stars);
  const planet = new T.Group(); mesh(planet, new T.SphereGeometry(1, 40, 28), M.planet).receiveShadow = false; { const r = mesh(planet, new T.RingGeometry(1.35, 1.9, 64), flat('#ffd8ae', { side: T.DoubleSide, transparent: true, opacity: .55 })); r.rotation.set(1.95, .35, 0); } planet.children.forEach((o) => { o.castShadow = false; }); S.add(planet);
  const sun = new T.Group(); mesh(sun, new T.SphereGeometry(1, 32, 20), M.sun); glow(sun, '#ffd9a0', 7, 0, 0, 0, .8, true); S.add(sun);
  let hue = 1; const tone = () => document.documentElement.getAttribute('data-theme') === 'dark' ? [NIGHT, [DAWN, DAWN2, DAWN3, DAWN4, DAWN5][hue - 1]] : [EVE, [DAY, DAY2, DAY3, DAY4, DAY5][hue - 1]];
  let [lo, hi] = tone(), lit = 1;
  const ca = new T.Color(), cb = new T.Color(), mix = (n, t) => ca.set(lo[n]).lerp(cb.set(hi[n]), t), num = (n, t) => lo[n] + (hi[n] - lo[n]) * t;
  new MutationObserver(() => { const was = lo; [lo, hi] = tone(); if (lo !== was) { paint(lit); if (view) kick(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  function paint(t) {
    lit = t;
    for (const n of ['ground', 'ground2', 'cliff', 'rock', 'rock2', 'plant', 'cry', 'planet']) M[n].color.copy(mix(n, t));
    M.plant.emissive.copy(M.plant.color); M.cry.emissive.copy(M.cry.color);
    const g = skyC.getContext('2d'), l = g.createLinearGradient(0, 256, 0, 0); ['sky0', 'sky1', 'sky2'].forEach((n, i) => l.addColorStop(i / 2, '#' + mix(n, t).getHexString())); g.fillStyle = l; g.fillRect(0, 0, 4, 256); sky.needsUpdate = true;
    key.color.copy(mix('key', t)); key.intensity = num('keyI', t); hemi.color.copy(mix('amb', t)); hemi.groundColor.copy(mix('cliff', t)); hemi.intensity = num('ambI', t); rim.color.copy(mix('rim', t)); stars.material.opacity = num('star', t);
  }

  /* ── กล้อง: พอดีกับกล่องทุกสัดส่วนจอ ── */
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, -60, 140), persp = new T.PerspectiveCamera(30, 1, .1, 220);
  let cam = persp, view = null, level = null, base = null;
  const ex = new T.Vector3(), ey = new T.Vector3(), ez = new T.Vector3();
  function hang(o, x, y, far, s) { o.position.copy(cam.position).addScaledVector(ez, -far).addScaledVector(ex, x).addScaledVector(ey, y); o.scale.setScalar(s); } // แขวนไว้บนฟ้าตามพิกัดจอ
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !view) return;
    R.setSize(w, h, false); const a = w / h;
    if (view === 'level') {
      cam = ortho; cam.position.set(Math.sin(YAW) * 12, 11, Math.cos(YAW) * 12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(ex, ey, ez);
      const b = new T.Box2(); for (const p of level.fit) b.expandByPoint(new T.Vector2(p.dot(ex), p.dot(ey)));
      const c = b.getCenter(new T.Vector2()), s = b.getSize(new T.Vector2()), hh = Math.max(s.y / 2, s.x / 2 / a), hw = hh * a;
      Object.assign(cam, { left: c.x - hw, right: c.x + hw, top: c.y + hh, bottom: c.y - hh, zoom: 1 });
      hang(planet, c.x + hw * .74, c.y + hh * .8, 40, Math.min(hh, hw) * .16); sun.visible = false; planet.visible = true;
    } else {
      cam = persp; cam.aspect = a; const tall = Math.tan(cam.fov / 2 * Math.PI / 180), d = Math.max(4.1 / tall, 6.5 / tall / a);
      cam.position.set(.6, 1.2 + d * .32, d * .95); cam.lookAt(0, 1.05, 0); cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(ex, ey, ez);
      const H = tall * 70, W = H * a; hang(planet, W * (a < 1.7 ? .12 : .62), H * (a < 1.7 ? .68 : .56), 70, H * (a < 1.7 ? .12 : .17)); hang(sun, -W * .55, H * (base.day === 1 ? .3 : -.5), 75, H * .13); sun.visible = base.day === 1; planet.visible = true;
      base.sats.forEach((g, i) => { hang(g, W * (-.72 + i * .235), H * (.5 + .16 * Math.sin(i * 2.1)), 60, H * .034); g.rotation.set(.5, .6 + i, .3); });
    }
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(() => { fit(); kick(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { env(); sky.needsUpdate = true; fit(); kick(); });

  /* ── ในด่าน ── */
  let pos = [0, 0], dir = 0, moved = 0, epoch = 0;
  const px = (x) => x - (level.m.w - 1) / 2, pz = (y) => y - (level.m.h - 1) / 2;
  function screen(s, text) { s.g.fillStyle = '#10163a'; s.g.fillRect(0, 0, 128, 128); s.g.fillStyle = CYAN; const rows = window.CodeSpace.sign(text), px = rows.length > 1 || rows[0].length > 2 ? 56 : 96; s.g.font = `bold ${px}px ui-monospace,monospace`; s.g.textAlign = 'center'; rows.forEach((t, i) => s.g.fillText(t, 64, rows.length > 1 ? 56 + i * 56 : 64 + px * .36, 120)); s.tex.needsUpdate = true; }
  function crate(p, x, y, z, s) { const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g); mesh(g, slab(.46, .42, .46, .06, .03), M.orange); for (const d of [0, HALF]) mesh(g, new T.BoxGeometry(.48, .07, .1), M.white, 0, .22, 0).rotation.y = d; mesh(g, new T.BoxGeometry(.1, .02, .49), M.white, 0, .425, 0); return g; }
  function carry(on) { if (!bolt.load) { if (!on) return; bolt.load = crate(bolt.body, .36, .16, 0, .72); } bolt.load.visible = on; }
  function build(m) {
    wipe(level && level.g); const g = new T.Group(), stat = new T.Group(), C = window.CodeSpace; seed = m.w * 31 + m.h * 7 + m.goal[0]; level = { m, g, fit: [], ore: [], sig: [] }; S.add(g);
    const rx = m.w / 2 + .75, rz = m.h / 2 + .75; island(stat, rx, rz);
    const posts = m.beacon.map(([x, y, v]) => (Array.isArray(v) ? [[-1, 0], [0, -1], [0, 1], [1, 0]] : [[0, -1], [-1, 0], [0, 1], [1, 0]]).map((d) => [x + d[0], y + d[1], d]).find((c) => !C.isOpen(m, c[0], c[1])));
    for (let y = -1; y <= m.h; y++) for (let x = -1; x <= m.w; x++) {
      const X = px(x), Z = pz(y);
      if (C.isOpen(m, x, y)) { mesh(stat, slab(.94, .2, .94, .16), (x + y) % 2 ? M.tileA : M.tileB, X, 0, Z); level.fit.push(new T.Vector3(X - .95, -.3, Z + .95), new T.Vector3(X + .95, -.3, Z + .95), new T.Vector3(X - .95, 0, Z - .95), new T.Vector3(X + .95, 0, Z - .95), new T.Vector3(X, 1.5, Z)); continue; }
      if (posts.concat(m.box || [], m.slot || []).some((c) => c && c[0] === x && c[1] === y)) continue;
      const jx = X + (rnd() - .5) * .3, jz = Z + (rnd() - .5) * .3, q = rnd(); if (!inside(jx, jz, rx, rz)) continue;
      const near = DIRS.some((d) => C.isOpen(m, x + d[0], y + d[1])); // ช่องติดทางเดินเป็นหินเสมอ ตรงกับข้อความ "ชนหิน"
      if (near) rock(stat, X + (rnd() - .5) * .12, .1, Z + (rnd() - .5) * .12, .19 + rnd() * .13); else if (q < .4) rock(stat, jx, .12, jz, .22 + rnd() * .2); else if (q < .65) plant(stat, jx, jz, 1); else if (q < .85) crater(stat, jx, jz, .2 + rnd() * .12);
    }
    const gx = px(m.goal[0]), gz = pz(m.goal[1]);
    mesh(stat, new T.CylinderGeometry(.37, .42, .1, 32), M.navy, gx, .25, gz);
    if (m.need) for (const [dx, dz] of [[-.36, -.36], [.36, -.36], [.36, .36], [-.36, .36]]) { mesh(stat, new T.CylinderGeometry(.035, .05, .5, 10), M.navy, gx + dx, .45, gz + dz); mesh(stat, new T.SphereGeometry(.075, 14, 10), M.orange, gx + dx, .74, gz + dz); }
    g.add(bake(stat));
    level.ring = mesh(g, new T.TorusGeometry(.31, .03, 8, 36), M.ring, gx, .31, gz); level.ring.rotation.x = HALF;
    level.beam = new T.Mesh(new T.CylinderGeometry(.3, .3, 1.6, 28, 1, true), flat(GOLD, { transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, alphaMap: beamTex })); level.beam.geometry.translate(0, .8, 0); level.beam.position.set(gx, .3, gz); g.add(level.beam);
    const sh = new T.Shape(); [[.05, .22], [-.13, -.03], [-.01, -.03], [-.05, -.22], [.13, .05], [.01, .05]].forEach((v, i) => (i ? sh.lineTo(...v) : sh.moveTo(...v)));
    level.bolt = mesh(g, new T.ExtrudeGeometry(sh, { depth: .07, bevelSize: .015, bevelThickness: .015 }), M.gold, gx, .75, gz); level.bolt.rotation.y = YAW; level.halo = glow(g, '#ffc23d', 1.5, gx, .7, gz, .28);
    level.ore = m.ore.map((o) => crystal(g, px(o[0]), .2, pz(o[1])));
    level.met = (m.met || []).map(([x, y]) => { const o = new T.Group(); o.position.set(px(x), .2, pz(y)); g.add(o); rock(o, 0, .3, 0, .36); rock(o, .2, .12, .2, .16); rock(o, -.24, .1, .12, .13); o.children.forEach((c) => { c.material = M.met; }); glow(o, '#ff7a3a', 1.5, 0, .3, 0, .4); return o; });
    const rack = (o) => { const X = px(o[0]), Z = pz(o[1]); mesh(g, slab(.8, .22, .8, .1), M.navy, X, .02, Z); mesh(g, slab(.68, .05, .68, .08, .02), M.tileB, X, .24, Z); level.fit.push(new T.Vector3(X - .5, 0, Z + .5), new T.Vector3(X + .5, 0, Z - .5), new T.Vector3(X, .9, Z)); return [X, Z]; };
    level.box = (m.box || []).map((o) => { const [X, Z] = rack(o); return crate(g, X, .3, Z, 1); });
    level.slot = (m.slot || []).map((o) => { const [X, Z] = rack(o), q = mesh(g, new T.TorusGeometry(.2, .03, 8, 28), M.ring, X, .32, Z); q.rotation.x = HALF; return crate(g, X, .3, Z, 1); });
    level.sig = posts.map((c, i) => {
      const [, , d] = c, b = m.beacon[i], o = new T.Group(); o.position.set(px(b[0]) + d[0] * .74, 0, pz(b[1]) + d[1] * .74); g.add(o);
      mesh(o, new T.CylinderGeometry(.035, .05, .8, 10), M.navy, 0, .4, 0); const top = new T.Group(); top.position.y = 1.02; top.rotation.y = YAW; o.add(top); if (Array.isArray(b[2])) { o.position.x += d[0] * .2; top.scale.setScalar(1.6); top.position.y = 1.25; level.fit.push(new T.Vector3(o.position.x - .4, 1.7, o.position.z + .4), new T.Vector3(o.position.x, 1.75, o.position.z)); } // ป้ายรายการ: ใหญ่กว่า และไม่อยู่หลังหุ่น
      mesh(top, slab(.62, .54, .12, .05, .03), M.white, 0, -.27, 0);
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; const f = new T.Mesh(new T.PlaneGeometry(.48, .42), flat('#fff', { map: tex })); f.position.z = .065; f.userData.own = true; top.add(f); return { top, tex, g: cv.getContext('2d') };
    });
  }
  function map(m) {
    epoch++; tweens = []; if (base) base.g.visible = false;
    const same = level && JSON.stringify(level.m) === JSON.stringify(m); if (!same) build(m);
    level.g.visible = true; level.done = false; carry(false); level.box.forEach((o) => { o.visible = true; o.scale.setScalar(1); }); level.slot.forEach((o) => { o.visible = false; }); level.met.forEach((o) => { o.visible = true; o.scale.setScalar(1); }); level.ore.forEach((o) => { o.visible = true; o.scale.setScalar(1); }); level.sig.forEach((s) => screen(s, '?'));
    level.beam.material.opacity = .2; level.beam.scale.set(1, 1, 1); level.halo.material.opacity = .28; level.halo.scale.setScalar(1.5);
    pos = m.start.slice(0, 2); dir = m.start[2]; pose(); bolt.g.position.set(px(pos[0]), .2, pz(pos[1])); bolt.g.rotation.set(0, -dir * HALF, 0); bolt.g.scale.setScalar(1.12);
    hue = m.planet || 1; [lo, hi] = tone(); paint(1); view = canvas.dataset.view = 'level'; fit(); kick(); idle();
  }
  function done() {
    if (level.done) return; level.done = true; burst(level.g, level.ring.position.x, .5, level.ring.position.z, M.gold, 12);
    tween(500, (k) => { level.beam.material.opacity = .2 + .6 * k; level.beam.scale.y = 1 + k; level.halo.material.opacity = .28 + .5 * k; level.halo.scale.setScalar(1.5 + 1.6 * k); }, EASE.out);
  }
  function step(s, ms) {
    const b = bolt, e = epoch;
    if (s.op === 'go') {
      const [ax, ay] = pos; pos = [s.x, s.y]; moved++;
      const sway = moved % 2 ? 1 : -1;
      tween(ms, (k) => { b.g.position.x = px(ax + (s.x - ax) * k); b.g.position.z = pz(ay + (s.y - ay) * k); b.body.position.y = Math.sin(k * Math.PI) * .05; b.body.rotation.set(sway * Math.sin(k * Math.PI) * .06, 0, -.07); }, EASE.line).then(() => { if (e === epoch) b.body.rotation.set(0, 0, 0); });
      if (s.ore != null) setTimeout(() => { if (e !== epoch) return; const o = level.ore[s.ore]; burst(level.g, o.position.x, .5, o.position.z, M.cry, 10); tween(260, (k) => { o.scale.setScalar(1 + .5 * k); if (k === 1) o.visible = false; }, EASE.out); }, still.matches ? 0 : ms * .7);
    } else if (s.op === 'turn') {
      const a = dir; dir += s.by; tween(ms, (k) => { b.g.rotation.y = -(a + s.by * k) * HALF; b.head.rotation.y = -s.by * Math.sin(k * Math.PI) * .35; b.body.rotation.x = s.by * Math.sin(k * Math.PI) * .12; });
    } else if (s.op === 'read') {
      const o = level.sig[s.at]; screen(o, s.v);
      tween(ms * 2, (k) => { const q = Math.sin(k * Math.PI); o.top.scale.setScalar(1 + .3 * q); b.head.rotation.z = .3 * q; b.body.position.y = .04 * q; });
    } else if (s.op === 'scan') {
      const f = new T.Mesh(new T.CircleGeometry(.95, 20, -.42, .84), flat(s.v === 'clear' ? CYAN : s.v === 'meteor' ? RED : GOLD, { transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })), h = new T.Group();
      f.rotation.x = -HALF; h.position.set(px(pos[0]), .32, pz(pos[1])); h.rotation.y = -dir * HALF; h.add(f); level.g.add(h);
      tween(ms * 2, (k, t) => { f.material.opacity = .6 * Math.sin(t * Math.PI); f.scale.setScalar(.4 + .9 * k); b.head.rotation.z = -.16 * Math.sin(t * Math.PI); }).then(() => { h.removeFromParent(); f.geometry.dispose(); f.material.dispose(); });
    } else if (s.op === 'zap') {
      const l = mesh(level.g, new T.CylinderGeometry(.045, .045, 1, 10), M.red, px(pos[0]) + (s.x - pos[0]) * .55, .78, pz(pos[1]) + (s.y - pos[1]) * .55); l.rotation.set(0, -dir * HALF, HALF, 'YXZ'); const o = s.at < 0 ? null : level.met[s.at];
      if (o) setTimeout(() => { if (e !== epoch) return; burst(level.g, o.position.x, .5, o.position.z, M.met, 16); tween(260, (k) => { o.scale.setScalar(1.001 - k); if (k === 1) o.visible = false; }, EASE.out); }, still.matches ? 0 : ms * .3);
      tween(ms * .8, (k, t) => { l.scale.set(1.6 - 1.5 * t, 1, 1.6 - 1.5 * t); b.body.position.x = -.07 * Math.sin(t * Math.PI); }, EASE.line).then(() => { b.body.position.x = 0; l.removeFromParent(); l.geometry.dispose(); });
    } else if (s.op === 'pick') {
      const o = level.box[s.at]; tween(ms * .9, (k, t) => { o.position.y = .3 + .3 * k; o.scale.setScalar(1.001 - k); armY(.34 + .1 * Math.sin(t * Math.PI)); if (k === 1) { o.visible = false; o.position.y = .3; if (e === epoch) carry(true); } });
    } else if (s.op === 'drop') {
      const o = level.slot[s.at]; carry(false); o.visible = true; tween(ms * .9, (k) => { o.scale.setScalar(.6 + .4 * k); o.position.y = .3 + .35 * (1 - k); if (k === 1 && e === epoch) burst(level.g, o.position.x, .5, o.position.z, M.gold, 6); }, EASE.pop);
    } else if (s.op === 'charge') done();
    else if (s.op === 'crash') {
      const dx = s.x - pos[0], dz = s.y - pos[1], x = px(pos[0]), z = pz(pos[1]);
      setTimeout(() => { if (e === epoch) burst(level.g, x + dx * .6, .5, z + dz * .6, M.rock2, 10); }, still.matches ? 0 : 110);
      tween(420, (k) => { const q = k < .3 ? k / .3 : 1 - EASE.out((k - .3) / .7); b.g.position.x = x + dx * .3 * q; b.g.position.z = z + dz * .3 * q; b.body.rotation.z = .3 * (k < .3 ? -q : q); }, EASE.line);
      face('dizzy');
      tween(1100, (k) => { if (mood !== 'calm') return; b.dizzy.rotation.y = k * 9; b.head.rotation.x = Math.sin(k * 14) * .16 * (1 - k); }, EASE.line);
    }
  }
  function win() { // กระโดดหมุนตัว + ซูมเข้า แล้วค่อยขึ้นกล่องดาว
    done(); mood = 'happy'; face(mood); armY(.52); bolt.head.rotation.set(0, 0, 0); const b = bolt, y = b.g.rotation.y, front = YAW - HALF, turn = front - y + Math.PI * 2 * Math.ceil((y - front) / (Math.PI * 2) + .5);
    const wx = b.g.position.dot(ex) - (cam.left + cam.right) / 2, wy = b.g.position.dot(ey) - (cam.top + cam.bottom) / 2, box = [cam.left, cam.right, cam.top, cam.bottom], c = cam;
    if (still.matches) return Promise.resolve();
    return tween(1150, (k, t) => {
      const hop = Math.abs(Math.sin(t * Math.PI * 2)) * (t < .5 ? .75 : .4); b.g.position.y = .2 + hop; b.g.rotation.y = y + turn * EASE.out(Math.min(1, t * 2)); b.body.rotation.z = Math.sin(t * Math.PI * 2) * .1; armY(.46 + .12 * Math.sin(t * Math.PI * 8));
      const z = 1 - .16 * k; c.left = box[0] + wx * .25 * k; c.right = box[1] + wx * .25 * k; c.top = box[2] + wy * .25 * k; c.bottom = box[3] + wy * .25 * k; c.zoom = 1 / z; c.updateProjectionMatrix();
    });
  }

  /* ── ฐาน: ชิ้นที่ i ติดไฟเมื่อผ่านด่าน i ── */
  function buildBase() {
    const g = new T.Group(), lamps = [], glows = [], b = { g, lamps, glows, lit: [], day: 0 }; S.add(g); seed = 11;
    for (let i = 0; i < 7; i++) { lamps.push(mat(LAMP_OFF, { roughness: .3, emissive: LAMP_ON, emissiveIntensity: 0 })); glows.push([]); }
    const stat = new T.Group(), shine = (i, s, x, y, z, o) => glows[i].push(Object.assign(glow(g, '#ffb84d', s, x, y, z, 0, true), { userData: { o } })), P = (geo, m, x, y, z) => mesh(stat, geo, m, x, y, z);
    island(stat, 6.6, 4.3);
    for (const [x, z] of [[-1.9, 2.5], [.35, 2.95], [-4.4, 2.2]]) { P(new T.CylinderGeometry(.04, .07, 1.3, 10), M.navy, x, .65, z); P(new T.SphereGeometry(.16, 18, 14), lamps[0], x, 1.4, z); shine(0, 1.7, x, 1.4, z + .1, .6); }
    for (let i = 0; i < 3; i++) { const q = new T.Group(); q.position.set(-3.4 - i * .25, 0, -1.7 + i * 1.25); q.rotation.y = .5; stat.add(q); mesh(q, new T.CylinderGeometry(.05, .07, .7, 10), M.navy, 0, .35, 0); const p = mesh(q, slab(1.35, .06, .85, .05, .02), M.panel, 0, .7, 0); p.rotation.x = .55; for (const u of [-.33, 0, .33]) mesh(p, new T.BoxGeometry(.02, .01, .8), M.stripe, u, .065, 0); mesh(q, new T.SphereGeometry(.08, 14, 10), lamps[1], .55, .5, .42); }
    const dome = (i, x, z, r) => {
      P(new T.CylinderGeometry(r * 1.08, r * 1.14, .24, 40), M.navy, x, .12, z); P(new T.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, HALF), M.white, x, .22, z); P(new T.TorusGeometry(r * 1.005, .05, 8, 48), M.orange, x, .3, z).rotation.x = HALF;
      for (let k = -2; k <= 2; k++) { const a = .1 + k * .5, s = Math.sin(a), c = Math.cos(a); P(new T.SphereGeometry(r * .17, 18, 14), lamps[i], x + s * r * .86, .22 + r * .42, z + c * r * .86); shine(i, r * .8, x + s * r * 1.05, .22 + r * .42, z + c * r * 1.05, .3); }
    };
    dome(2, -.5, -1, 1.5); dome(4, 2.3, -1.3, .95);
    P(new T.CylinderGeometry(.06, .16, 2.6, 10), M.navy, 4.2, 1.3, -1.9); // เสาเรดาร์
    const dish = new T.Group(); dish.position.set(4.2, 2.75, -1.8); dish.rotation.set(1.05, 0, .35); stat.add(dish); { const s = new T.SphereGeometry(.85, 28, 12, 0, Math.PI * 2, 0, .95); s.scale(1, -1, 1); s.translate(0, .8, 0); s.index.array.reverse(); s.computeVertexNormals(); const d = mesh(dish, s, M.dish); d.castShadow = false; mesh(dish, new T.CylinderGeometry(.02, .02, .6, 8), M.navy, 0, .3, 0); mesh(dish, new T.SphereGeometry(.12, 16, 12), lamps[3], 0, .64, 0); } shine(3, 1.5, 4.0, 3.1, -1.1, .6);
    P(new T.CylinderGeometry(.34, .34, 1.6, 24), M.white, 1.1, .45, -1.1).rotation.z = HALF; for (const x of [.98, 1.18]) P(new T.TorusGeometry(.345, .045, 8, 28), lamps[5], x, .45, -1.1).rotation.y = HALF; shine(5, 1.2, 1.08, .55, -.7, .5);
    { const x = 1.75, z = .95; P(new T.CylinderGeometry(.5, .58, .22, 32), M.navy, x, .11, z); P(new T.CylinderGeometry(.3, .3, .8, 24), lamps[6], x, .6, z); P(new T.CylinderGeometry(.36, .36, .12, 24), M.white, x, 1.05, z); for (const k of [0, 1, 2]) P(new T.TorusGeometry(.33, .035, 8, 28), M.orange, x, .36 + k * .24, z).rotation.x = HALF; shine(6, 2.2, x, .7, z + .3, .5); }
    const sh = new T.Group(); sh.position.set(4.6, .35, 1.3); sh.rotation.set(0, .5, -.32); g.add(sh); b.ship = sh; // ยานที่ตก
    mesh(sh, new T.LatheGeometry(new T.SplineCurve([[0, -1.3], [.42, -1.2], [.6, -.4], [.55, .4], [.3, 1.05], [0, 1.35]].map((v) => new T.Vector2(...v))).getPoints(24), 32), M.white).rotation.z = -HALF; mesh(sh, new T.SphereGeometry(.3, 20, 14), M.visor, .55, .38, .12); for (const k of [-1, 1]) mesh(sh, slab(.7, .09, .7, .1, .03), M.orange, -.85, 0, k * .65).rotation.x = k * .4;
    crystal(g, -3.3, 0, 2.7, 1.1); crystal(g, 2.8, 0, 2.7, .95); crystal(g, 3.4, 0, 1.9, .7);
    for (let i = 0; i < 16; i++) { const a = i * 2.4; if (Math.sin(a) > .75) continue; rock(stat, Math.cos(a) * 5.4, .08, Math.sin(a) * 3.4, .18 + rnd() * .26); } for (const [x, z] of [[-5.3, .6], [3.5, .1], [-2.3, -3], [4.2, 2.8]]) plant(stat, x, z, 1.4); crater(stat, 1.6, 3, .3); crater(stat, -2.3, 1.1, .28);
    g.add(bake(stat)); return b;
  }
  function light(i, k) { base.lamps[i].emissiveIntensity = k * 1.15; base.lamps[i].color.set(LAMP_OFF).lerp(cb.set(LAMP_ON), k); base.glows[i].forEach((s) => { s.material.opacity = s.userData.o * k; }); if (i === 1) M.panel.emissiveIntensity = .05 + .6 * k; }
  let shown = null; // ชุดไฟที่เห็นครั้งก่อน: กลับมาพร้อมดาวใหม่จะเห็นไฟติดต่อหน้า
  function sats(n) { // ดาว 2: ผ่านด่านละหนึ่ง = ดาวเทียมขึ้นฟ้าหนึ่งดวง ครบ 7 = จานเรดาร์ยิงลำแสง
    if (!base.sats) {
      base.sats = Array.from({ length: 7 }, () => { const g = new T.Group(); base.g.add(g); mesh(g, new T.BoxGeometry(.7, .7, .7), M.white); for (const k of [-1, 1]) mesh(g, new T.BoxGeometry(1.3, .06, .8), M.panel, k * 1.1, 0, 0); mesh(g, new T.SphereGeometry(.2, 12, 10), M.gold, 0, .55, 0); g.traverse((o) => { o.castShadow = o.receiveShadow = false; }); return g; });
      const w = base.wave = new T.Mesh(new T.CylinderGeometry(1.5, .12, 6, 28, 1, true), flat(CYAN, { transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false, alphaMap: beamTex })); w.geometry.translate(0, 3.6, 0); w.position.set(4.2, 2.75, -1.8); w.rotation.set(.35, 0, .2); base.g.add(w);
    }
    base.sats.forEach((g, i) => { g.visible = i < n; }); base.wave.visible = n === 7; canvas.dataset.sats = n;
  }
  const HEAP = [[-2.9, 3.1, 1.5], [-5, 1.4, 1.7], [3.1, 3.2, 1.5], [-4.3, -2.6, 1.9], [5.6, -.4, 1.6], [.6, 3.5, 1.3], [-1.6, -3.3, 2.2]];
  function heap(n) { // ดาว 3: ผ่านด่านละหนึ่ง = แร่เขียวก้อนใหญ่หนึ่งก้อน
    if (!base.heap) { base.ore = mat('#1fcf80', { emissive: '#12b56c', emissiveIntensity: .5, roughness: .2, flatShading: true }); base.heap = HEAP.map(([x, z, s]) => { const g = crystal(base.g, x, 0, z, s); g.traverse((o) => { if (o.isMesh) o.material = base.ore; if (o.isSprite) o.material.color.set('#2fe08a'); }); return g; }); }
    base.heap.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.heap = n;
  }
  const CREW = [[-3, .9, 2.4], [2.9, 2.3, 3.6], [-3.9, 2.9, .4], [.9, 1.9, -.6], [3.6, -.3, 2.9], [-2.6, -.2, .9], [.2, 3.2, 1.6]];
  function crew(n) { // ดาว 4: ผ่านด่านละหนึ่ง = หุ่นช่วยงานหนึ่งตัว
    if (!base.crew) base.crew = CREW.map(([x, z, a], i) => {
      const q = new T.Group(); q.position.set(x, 0, z); q.rotation.y = -1.15 + Math.sin(a) * .5; q.scale.setScalar(1.15); base.g.add(q);
      mesh(q, new T.CapsuleGeometry(.1, .2, 6, 14), M.navy, 0, .1, .13).rotation.z = HALF; mesh(q, new T.CapsuleGeometry(.1, .2, 6, 14), M.navy, 0, .1, -.13).rotation.z = HALF;
      mesh(q, slab(.34, .3, .4, .1, .05), i % 2 ? M.white : M.orange, 0, .16, 0); const h = mesh(q, new T.SphereGeometry(.2, 24, 18), M.white, 0, .6, 0); h.scale.set(.95, .8, 1.1);
      mesh(q, new T.SphereGeometry(.17, 20, 16), M.visor, .07, .6, 0).scale.set(.85, .62, .95); for (const k of [-1, 1]) mesh(q, new T.SphereGeometry(.026, 10, 8), M.eye, .205, .61, k * .055);
      mesh(q, new T.CylinderGeometry(.01, .01, .14, 6), M.navy, 0, .8, 0); mesh(q, new T.SphereGeometry(.035, 10, 8), i % 2 ? M.red : M.gold, 0, .88, 0); return q;
    });
    base.crew.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.crew = n;
  }
  function rocket(n) { // ดาว 5: ผ่านด่านละหนึ่ง = จรวดได้ชิ้นส่วนหนึ่งชิ้นแทนยานที่ตก ครบ 7 = บินขึ้นแล้วกลับมาจอด
    if (!base.rocket) {
      const R = new T.Group(), fly = new T.Group(), P = []; R.position.set(4.5, 0, 1.2); base.g.add(R); R.add(fly); const part = (p = fly) => { const q = new T.Group(); p.add(q); P.push(q); return q; };
      let q = part(R); mesh(q, new T.CylinderGeometry(1, 1.1, .16, 40), M.navy, 0, .08, 0); mesh(q, new T.TorusGeometry(.82, .035, 8, 48), M.ring, 0, .18, 0).rotation.x = HALF;
      q = part(); mesh(q, new T.CylinderGeometry(.2, .34, .3, 28), M.navy, 0, .42, 0);
      q = part(); for (let k = 0; k < 3; k++) { const f = new T.Group(); f.rotation.y = k * Math.PI * 2 / 3 + .5; q.add(f); const w = mesh(f, slab(.5, .1, .7, .1, .03), M.orange, .52, .72, 0); w.rotation.set(HALF, 0, 0); w.position.z = -.05; }
      q = part(); mesh(q, new T.CylinderGeometry(.48, .36, .6, 36), M.white, 0, .86, 0);
      q = part(); mesh(q, new T.CylinderGeometry(.44, .48, .7, 36), M.white, 0, 1.5, 0); mesh(q, new T.TorusGeometry(.485, .04, 8, 40), M.orange, 0, 1.16, 0).rotation.x = HALF; const w = new T.Group(); w.rotation.y = YAW; q.add(w); mesh(w, new T.SphereGeometry(.2, 24, 18), M.visor, 0, 1.52, .36); mesh(w, new T.TorusGeometry(.2, .035, 10, 32), M.gold, 0, 1.52, .44);
      q = part(); mesh(q, new T.LatheGeometry(new T.SplineCurve([[.44, 0], [.36, .34], [.18, .66], [0, .82]].map((v) => new T.Vector2(...v))).getPoints(18), 36), M.orange, 0, 1.85, 0);
      q = part(); mesh(q, new T.CylinderGeometry(.015, .015, .3, 8), M.navy, 0, 2.75, 0); mesh(q, new T.SphereGeometry(.07, 14, 10), M.gold, 0, 2.92, 0);
      const fire = base.fire = new T.Group(); fly.add(fire); mesh(fire, new T.ConeGeometry(.24, .9, 20), M.gold, 0, -.18, 0).rotation.x = Math.PI; glow(fire, '#ffb84d', 2.4, 0, 0, 0, .8, true); fire.visible = false; base.rocket = P; base.fly = fly;
    }
    base.rocket.forEach((g, i) => { g.visible = i < n; }); base.ship.visible = !n; base.fly.position.y = 0; base.fire.visible = false; canvas.dataset.rocket = n;
    const go = n === 7 && base.had !== undefined && base.had < 7; base.had = n; if (!go || still.matches) return; const e = epoch;
    setTimeout(() => { if (e !== epoch) return; base.fire.visible = true; tween(4200, (k, t) => { if (e !== epoch) return; base.fly.position.y = 7 * Math.sin(t * Math.PI) ** 2; base.fire.scale.y = 1 + .25 * Math.sin(t * 90); if (t === 1) { base.fire.visible = false; burst(base.g, 4.5, .3, 1.2, M.gold, 14); } }, EASE.line); }, 900);
  }
  function snake(n) { // ชุด Python: ผ่านด่านละหนึ่ง = งูหุ่นยนต์ยาวขึ้นหนึ่งข้อ
    if (!base.snake) base.snake = Array.from({ length: 15 }, (_, i) => {
      const q = new T.Group(), x = -2.3 + i * .36, s = i ? 1 - i * .035 : 1.25; q.position.set(x, .2 * s, 3.62 + .16 * Math.sin(i * 1.05)); q.scale.setScalar(s); base.g.add(q);
      mesh(q, new T.SphereGeometry(.21, 24, 18), i % 2 ? M.gold2 : M.leaf); if (i) { mesh(q, new T.TorusGeometry(.2, .025, 8, 28), M.navy).rotation.y = HALF; return q; }
      q.position.y = .42; mesh(q, new T.CylinderGeometry(.1, .15, .3, 18), M.leaf, .1, -.2, 0); const v = mesh(q, new T.SphereGeometry(.17, 20, 16), M.visor, -.06, .02, .04); v.scale.set(.95, .62, .95); for (const k of [-.02, .11]) mesh(q, new T.SphereGeometry(.03, 10, 8), M.eye, k - .16, .03, .19 - Math.abs(k) * .3); mesh(q, new T.BoxGeometry(.16, .015, .04), M.red, -.26, -.09, .06); return q;
    });
    base.snake.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.snake = n;
  }
  function paws(n) { // ชุด SQL: ด่านละหนึ่งรอยเท้าแมว ครบ 10 = Nibs นอนกอดแบต
    if (!base.paws) {
      const f = part2(), pad = new T.CylinderGeometry(1, 1, .03, 18); base.paws = Array.from({ length: 10 }, (_, i) => { const q = new T.Group(); q.position.set(.35 + i * .28, .03, 2.75 + i * .035 + (i % 2) * .22); q.rotation.y = Math.PI - .1; f.add(q); for (const [x, z, s] of [[.03, 0, .085], [-.09, -.075, .036], [-.115, 0, .036], [-.09, .075, .036]]) { const m = mesh(q, pad, M.navy, x, 0, z); m.scale.set(s, 1, s); } return q; });
      const c = base.cat = part2(); c.position.set(3.75, 0, 3.2); c.scale.setScalar(1.7); c.rotation.y = .1; mesh(c, slab(.95, .3, .55, .1, .04), M.gold, 0, .15, 0); mesh(c, new T.CylinderGeometry(.09, .09, .1, 16), M.navy, .52, .16, 0).rotation.z = HALF;
      const y = mesh(c, new T.SphereGeometry(.3, 28, 20), M.white, .1, .42, 0); y.scale.set(1.25, .72, .85); const h = new T.Group(); h.position.set(-.27, .45, .14); c.add(h); mesh(h, new T.SphereGeometry(.18, 24, 18), M.white, 0, 0, 0);
      for (const k of [-1, 1]) { mesh(h, new T.ConeGeometry(.07, .15, 14), M.orange, k * .1, .17, 0).rotation.z = -k * .3; mesh(h, new T.BoxGeometry(.07, .014, .02), M.navy, k * .07, .01, .17); } mesh(h, new T.SphereGeometry(.022, 10, 8), M.red, 0, -.04, .18);
      const t = mesh(c, new T.TorusGeometry(.26, .055, 12, 28, Math.PI * .9), M.orange, .24, .33, .16); t.rotation.x = HALF; for (const x of [.02, .2]) mesh(c, new T.TorusGeometry(.215, .03, 8, 24, Math.PI), M.orange, x, .43, 0).rotation.y = HALF;
    }
    function part2() { const g = new T.Group(); base.g.add(g); return g; }
    base.paws.forEach((g, i) => { g.visible = i < n; }); base.cat.visible = n >= 10; canvas.dataset.paws = n;
  }
  function fleet(n) { // ชุด Node.js: ด่านละหนึ่งยานลำเล็กมาลอยเหนือฐาน
    if (!base.fleet) base.fleet = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(), a = (i - 4.5) / 4.5; q.position.set(a * 4.4, 4 - a * a * .8, -2.4); q.rotation.set(0, -.35, .06); q.scale.setScalar(.8); base.g.add(q);
      const b = mesh(q, new T.SphereGeometry(.3, 28, 18), M.white, 0, 0, 0); b.scale.set(1.35, .62, .8); const v = mesh(q, new T.SphereGeometry(.17, 20, 14), M.visor, .16, .1, .06); v.scale.set(1.1, .7, 1);
      for (const k of [-1, 1]) { const w = mesh(q, new T.BoxGeometry(.24, .04, .3), i % 2 ? M.leaf : M.orange, -.14, -.02, k * .3); w.rotation.y = k * .5; } mesh(q, new T.SphereGeometry(.08, 14, 10), M.gold, -.42, 0, 0); return q;
    });
    base.fleet.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.fleet = n;
  }
  function gate(n) { // ชุด Git: ประตูเวลาหลังฐาน ด่านละหนึ่งดวง ครบ 10 = ประตูเปิด
    if (!base.arch) {
      const q = base.arch = new T.Group(); q.position.set(-.3, .1, -3); base.g.add(q); mesh(q, new T.TorusGeometry(2.9, .2, 18, 64, Math.PI), M.white, 0, 0, 0);
      base.bulbs = Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (1 - (i + .5) / 10); return mesh(q, new T.SphereGeometry(.15, 20, 14), M.navy, Math.cos(a) * 2.9, Math.sin(a) * 2.9, .16); });
      base.warp = new T.Mesh(new T.CircleGeometry(2.72, 48, 0, Math.PI), flat(CYAN, { transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false })); q.add(base.warp);
    }
    base.arch.visible = n > 0; base.warp.visible = n >= 10; base.bulbs.forEach((l, i) => { l.material = i < n ? M.gold : M.navy; }); canvas.dataset.gate = n;
  }
  function pile(n) { // ชุด TypeScript: ด่านละหนึ่งกล่องที่ตรวจแล้ว เรียงเป็นพีระมิด 4-3-2-1
    if (!base.pile) {
      const q = new T.Group(); q.position.set(1.1, 0, 3); q.rotation.y = -.12; base.g.add(q); base.pile = [];
      for (let r = 0, i = 0; r < 4; r++) for (let c = 0; c < 4 - r; c++, i++) { const b = new T.Group(); b.position.set(c * .62 + r * .31, .02 + r * .54, 0); q.add(b); mesh(b, slab(.56, .5, .56, .07, .03), [M.gold, M.white, M.leaf][i % 3], 0, 0, 0); mesh(b, new T.BoxGeometry(.12, .52, .58), M.navy, 0, .25, 0); base.pile.push(b); }
    }
    base.pile.forEach((b, i) => { b.visible = i < n; }); canvas.dataset.pile = n;
  }
  function furnace(n) { // ชุด Rust: เตาเครื่องยนต์ ด่านละหนึ่งวง ครบ 10 = ติดเครื่อง
    if (!base.rings) {
      const q = new T.Group(); q.position.set(2.2, 0, 2.9); base.g.add(q);
      base.rings = Array.from({ length: 10 }, (_, i) => { const w = .78 - i * .035, g = mesh(q, new T.CylinderGeometry(w - .03, w, .2, 40), [M.navy, M.gold, M.white][i % 3], 0, .12 + i * .215, 0); return g; });
      base.spark = new T.Group(); base.spark.position.y = 2.5; q.add(base.spark); mesh(base.spark, new T.SphereGeometry(.3, 28, 20), mat(CYAN, { emissive: CYAN, emissiveIntensity: .9, roughness: .3 }), 0, 0, 0); mesh(base.spark, new T.TorusGeometry(.46, .05, 12, 40), M.gold, 0, 0, 0).rotation.x = HALF;
    }
    base.rings.forEach((g, i) => { g.visible = i < n; }); base.spark.visible = n >= 10; canvas.dataset.rings = n;
  }
  function robots(n) { // ชุด Java: หุ่นลูกทีมด่านละหนึ่งตัว ยืนสองแถว
    if (!base.team) base.team = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(), back = i > 4; q.position.set(.75 + (i % 5) * .82 + (back ? .4 : 0), 0, back ? 2.45 : 3.35); base.g.add(q);
      mesh(q, slab(.46, .36, .36, .1), i % 2 ? M.gold : M.leaf, 0, .14, 0); mesh(q, slab(.6, .44, .46, .14), M.white, 0, .53, 0); mesh(q, slab(.44, .25, .06, .01, .015), M.navy, 0, .63, .22);
      for (const x of [-.09, .09]) mesh(q, new T.SphereGeometry(.04, 12, 10), mat(CYAN, { emissive: CYAN, emissiveIntensity: 1 }), x, .76, .26);
      for (const x of [-.13, .13]) mesh(q, new T.CylinderGeometry(.09, .09, .1, 18), M.navy, x, .09, .05).rotation.z = HALF; return q;
    });
    base.team.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.robots = n;
  }
  function birds(n) { // ชุด Linux: เพนกวินด่านละหนึ่งตัว ยืนสองแถว
    if (!base.birds) base.birds = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(), back = i > 4, ball = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(q, new T.SphereGeometry(r, 20, 16), m, x, y, z); o.scale.set(sx, sy, sz); return o; }; q.position.set(.75 + (i % 5) * .82 + (back ? .4 : 0), 0, back ? 2.45 : 3.35); q.rotation.y = (i % 3 - 1) * .25; base.g.add(q);
      ball(.3, M.navy, 0, .42, 0, 1, 1.4, .95); ball(.25, M.white, 0, .36, .1, .92, 1.25, .85);
      for (const x of [-.1, .1]) { ball(.055, M.white, x, .68, .23, 1, 1, .7); ball(.026, M.navy, x, .68, .275, 1, 1, .7); ball(.09, M.gold, x * 1.1, .04, .14, 1, .4, 1.5); ball(.12, M.navy, x * 3, .42, 0, .4, 1.6, .9).rotation.z = x * 3; }
      ball(.06, M.gold, 0, .58, .3, 1, .55, 1.3); return q;
    });
    base.birds.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.birds = n;
  }
  function wall(n) { // ชุด React: แผงจอ ด่านละหนึ่งจอ สองแถว
    if (!base.wall) base.wall = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(); q.position.set(.8 + (i % 5) * .8, .42 + (i > 4 ? .66 : 0), 3 - (i > 4 ? .16 : 0)); q.rotation.x = -.24; base.g.add(q); mesh(q, slab(.74, .6, .12, .08), M.white, 0, -.3, 0); mesh(q, slab(.6, .46, .04, .05, .01), M.navy, 0, -.23, .07);
      [[.12, .2], [-.04, .34], [-.12, .26]].forEach(([y, w], k) => { mesh(q, new T.BoxGeometry(w + (i * k % 3) * .05, .05, .02), (i + k) % 3 ? mat(CYAN, { emissive: CYAN, emissiveIntensity: .8 }) : M.gold, -.05, y - .0, .11); }); return q;
    });
    base.wall.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.wall = n;
  }
  function pods(n) { // ชุด Docker: แคปซูลด่านละหนึ่งลำ ยืนสองแถว
    if (!base.pods) base.pods = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(), back = i > 4; q.position.set(.75 + (i % 5) * .82 + (back ? .4 : 0), 0, back ? 2.45 : 3.35); base.g.add(q);
      mesh(q, new T.CapsuleGeometry(.29, .42, 10, 28), M.white, 0, .6, 0); mesh(q, new T.CylinderGeometry(.305, .305, .14, 32), [M.leaf, M.gold, M.orange][i % 3], 0, .42, 0); mesh(q, new T.CylinderGeometry(.2, .27, .14, 24), M.navy, 0, .07, 0);
      mesh(q, new T.SphereGeometry(.15, 24, 16), M.visor, 0, .76, .19).scale.set(1, .85, .8); return q;
    });
    base.pods.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.pods = n;
  }
  function mind(n) { // ชุด AI: โครงข่าย 3-4-4-3 ด่านละหนึ่งจุด ต่อเส้นกับชั้นก่อนหน้า
    if (!base.mind) {
      const q = new T.Group(), at = []; q.position.set(1.15, 0, 3); q.rotation.y = -.1; base.g.add(q); base.mind = [];
      [3, 4, 4, 3].forEach((c, col) => { for (let r = 0; r < c; r++) at.push([col, new T.Vector3(col * .92, .32 + (r + (4 - c) / 2) * .56, (col % 2) * .12)]); });
      at.forEach(([col, p], i) => {
        const g = new T.Group(); q.add(g); mesh(g, new T.SphereGeometry(.19, 28, 20), [mat(CYAN, { emissive: CYAN, emissiveIntensity: .7, roughness: .3 }), M.white, M.gold, M.orange][col], p.x, p.y, p.z);
        at.slice(0, i).forEach(([c2, p2]) => { if (col - c2 !== 1 || Math.abs(p.y - p2.y) > .6) return; const d = p.clone().sub(p2), m = mesh(g, new T.CylinderGeometry(.018, .018, d.length(), 8), M.navy, (p.x + p2.x) / 2, (p.y + p2.y) / 2, (p.z + p2.z) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); });
        base.mind.push(g);
      });
    }
    base.mind.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.mind = n;
  }
  function bars(n) { // ชุด Excel: กราฟแท่ง ด่านละหนึ่งแท่ง ครบ 12 = เส้นแนวโน้มติด
    const H = [.5, .8, .65, 1.05, .9, 1.3, 1.05, 1.5, 1.25, 1.75, 1.55, 2.05];
    if (!base.bars) {
      const q = new T.Group(); q.position.set(.75, 0, 3.1); q.rotation.y = -.08; base.g.add(q); mesh(q, slab(4.05, .12, .7, .1, .03), M.navy, 1.8, 0, 0);
      base.bars = H.map((h, i) => { const g = new T.Group(); q.add(g); mesh(g, slab(.24, h, .3, .06, .03), [mat(CYAN, { emissive: CYAN, emissiveIntensity: .35, roughness: .35 }), M.gold, M.white][i % 3], i * .327, .12, 0); return g; });
      const l = base.trend = new T.Group(); q.add(l); H.forEach((h, i) => { const p = new T.Vector3(i * .327, .36 + h, 0); mesh(l, new T.SphereGeometry(.06, 16, 12), M.orange, p.x, p.y, 0); if (!i) return; const o = new T.Vector3((i - 1) * .327, .36 + H[i - 1], 0), d = p.clone().sub(o), m = mesh(l, new T.CylinderGeometry(.022, .022, d.length(), 8), M.orange, (p.x + o.x) / 2, (p.y + o.y) / 2, 0); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); });
    }
    base.bars.forEach((g, i) => { g.visible = i < n; }); base.bars[0].parent.visible = n > 0; base.trend.visible = n >= 12; canvas.dataset.bars = n;
  }
  function orbits(n) { // ชุดกราฟ: ดาวจำลองบนแท่น ด่านละหนึ่งดวง
    const R = [.62, 1.08, 1.54];
    if (!base.orbs) {
      const q = new T.Group(), g = new T.Group(); q.position.set(2.5, 0, 2.7); base.g.add(q); mesh(q, new T.CylinderGeometry(.5, .62, .16, 32), M.navy, 0, .08, 0); mesh(q, new T.CylinderGeometry(.05, .05, 1, 12), M.navy, 0, .6, 0); g.position.y = 1.25; g.rotation.set(.32, 0, -.12); q.add(g);
      mesh(g, new T.SphereGeometry(.3, 32, 24), M.gold); for (const r of R) mesh(g, new T.TorusGeometry(r, .014, 8, 72), M.white).rotation.x = HALF;
      const C = [mat(CYAN, { emissive: CYAN, emissiveIntensity: .5, roughness: .35 }), M.orange, M.white]; base.orbs = Array.from({ length: 10 }, (_, i) => mesh(g, new T.SphereGeometry(.1 + (i % 4) * .025, 24, 18), C[(i + (i / 3 | 0)) % 3], R[i % 3] * Math.cos(i * 2.2), 0, R[i % 3] * Math.sin(i * 2.2))); base.orrery = q;
    }
    base.orbs.forEach((o, i) => { o.visible = i < n; }); base.orrery.visible = n > 0; canvas.dataset.orbits = n;
  }
  function jars(n) { // ชุดเทสต์: บั๊กในโหล ด่านละหนึ่งโหล
    if (!base.jars) {
      const q = base.shelf = new T.Group(), glass = flat(CYAN, { transparent: true, opacity: .22, depthWrite: false }), C = [mat(CYAN, { roughness: .35 }), M.orange, M.gold]; q.position.set(.8, 0, 2.95); q.rotation.y = -.08; base.g.add(q);
      mesh(q, slab(4.2, .12, .62, .1, .03), M.navy, 1.8, 0, .3); mesh(q, slab(4.2, .62, .5, .1, .03), M.navy, 1.8, 0, -.3);
      base.jars = Array.from({ length: 14 }, (_, i) => { const g = new T.Group(), up = i > 6; g.position.set((i % 7) * .6, up ? .62 : .12, up ? -.3 : .32); q.add(g); mesh(g, new T.SphereGeometry(.13, 20, 16), C[i % 3], 0, .15, 0).scale.set(1, .8, 1.1); mesh(g, new T.SphereGeometry(.075, 16, 12), M.navy, 0, .2, .13); mesh(g, new T.CylinderGeometry(.22, .22, .44, 24), glass, 0, .24, 0); mesh(g, new T.CylinderGeometry(.19, .19, .08, 24), M.white, 0, .5, 0); return g; });
    }
    base.jars.forEach((g, i) => { g.visible = i < n; }); base.shelf.visible = n > 0; canvas.dataset.jars = n;
  }
  function drones(n) { // ชุด Go: โดรนหิ้วกล่องบินเป็นฝูง ด่านละหนึ่งลำ
    if (!base.drones) base.drones = Array.from({ length: 12 }, (_, i) => {
      const q = new T.Group(), back = i > 5; q.position.set(.55 + (i % 6) * .82 + (back ? .4 : 0), back ? 1.75 : .95, back ? 2.3 : 3.2); q.rotation.set(.12, -.1, 0); base.g.add(q);
      mesh(q, slab(.4, .22, .32, .1), i % 2 ? M.gold : M.white, 0, 0, 0); mesh(q, slab(.28, .13, .05, .01, .015), M.navy, 0, .05, .16); mesh(q, slab(.22, .18, .22, .03, .02), M.orange, 0, -.3, 0); mesh(q, new T.CylinderGeometry(.012, .012, .2, 8), M.navy, 0, -.06, 0);
      for (const x of [-.06, .06]) mesh(q, new T.SphereGeometry(.028, 12, 10), mat(CYAN, { emissive: CYAN, emissiveIntensity: 1 }), x, .115, .205);
      for (const x of [-.27, .27]) { mesh(q, new T.CylinderGeometry(.02, .02, .14, 8), M.navy, x * .8, .2, 0); mesh(q, new T.CylinderGeometry(.17, .17, .02, 28), M.leaf, x, .28, 0); } return q;
    });
    base.drones.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.drones = n;
  }
  function tanks(n) { // ชุด C++: ถังเชื้อเพลิงด่านละหนึ่งใบ ยืนสองแถว
    if (!base.tanks) base.tanks = Array.from({ length: 10 }, (_, i) => {
      const q = new T.Group(), back = i > 4; q.position.set(.75 + (i % 5) * .82 + (back ? .4 : 0), 0, back ? 2.45 : 3.35); base.g.add(q);
      mesh(q, new T.CylinderGeometry(.3, .34, .1, 32), M.navy, 0, .05, 0); mesh(q, new T.CapsuleGeometry(.27, .52, 12, 32), i % 2 ? M.white : M.orange, 0, .63, 0); mesh(q, new T.CylinderGeometry(.285, .285, .1, 36), M.gold, 0, .82, 0); mesh(q, new T.CylinderGeometry(.09, .11, .12, 20), M.navy, 0, 1.2, 0);
      mesh(q, slab(.13, .36, .06, .05, .012), M.navy, 0, .36, .26); mesh(q, slab(.07, .08 + .22 * ((i * 3) % 5) / 4, .03, .03, .008), mat(CYAN, { emissive: CYAN, emissiveIntensity: .9 }), 0, .4, .305); return q;
    });
    base.tanks.forEach((g, i) => { g.visible = i < n; }); canvas.dataset.tanks = n;
  }
  function drawBase(passed, up2, up3, up4, up5, up6, up7, up8, up9, up10, up11, up12, up13, up14, up15, up16, up17, up18, up19, up20, up21) {
    epoch++; hue = 1; [lo, hi] = tone(); tweens = []; if (level) level.g.visible = false; if (!base) base = buildBase(); base.g.visible = true; sats(up2 || 0); heap(up3 || 0); crew(up4 || 0); rocket(up5 || 0); snake(up6 || 0); paws(up7 || 0); fleet(up8 || 0); gate(up9 || 0); pile(up10 || 0); furnace(up11 || 0); robots(up12 || 0); birds(up13 || 0); wall(up14 || 0); pods(up15 || 0); mind(up16 || 0); bars(up17 || 0); orbits(up18 || 0); jars(up19 || 0); drones(up20 || 0); tanks(up21 || 0); carry(false);
    const from = shown && shown.every((v, i) => !v || passed[i]) ? shown : passed, n = (a) => a.filter(Boolean).length / a.length, fresh = passed.map((v, i) => v && !from[i]);
    shown = passed.slice(); pose(); bolt.g.position.set(-1.1, 0, 2); bolt.g.rotation.set(0, -1.15, 0); bolt.g.scale.setScalar(1.75); view = canvas.dataset.view = 'base'; canvas.dataset.lit = passed.filter(Boolean).length; base.day = n(passed) === 1 ? 1 : 0;
    from.forEach((v, i) => light(i, v ? 1 : 0)); paint(n(from)); fit(); kick(); idle();
    if (!fresh.some(Boolean)) return;
    const a = n(from), b = n(passed), e = epoch, up = base.day ? sun.position.clone() : null, low = up && up.clone().addScaledVector(ey, -30); if (up && !still.matches) sun.position.copy(low);
    setTimeout(() => {
      if (e !== epoch) return;
      tween(1600, (k) => { fresh.forEach((v, i) => { if (v) light(i, k); }); paint(a + (b - a) * k); if (up) sun.position.lerpVectors(low, up, k); });
      if (!still.matches) face('happy'), tween(900, (k, t) => { armY(.34 + .22 * Math.sin(t * Math.PI)); if (k === 1 && mood === 'calm') face(mood); bolt.g.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * .4; });
    }, still.matches ? 0 : 500);
  }

  /* ── อยู่เฉยๆ: กะพริบตา/หันมองเป็นครั้งคราว (ช่วงสั้นๆ ไม่วาดตลอด) ── */
  let timer = 0;
  function idle() {
    clearTimeout(timer); if (still.matches) return;
    timer = setTimeout(() => {
      if (!canvas.isConnected) return;
      if (!tweens.length && !document.hidden && mood === 'angry') stomp(3); else if (!tweens.length && !document.hidden && mood === 'calm') { const turn = (Math.random() - .5) * .9; tween(900, (k, t) => { if (mood !== 'calm') return; bolt.head.rotation.y = turn * Math.sin(t * Math.PI); bolt.eyes.forEach((e) => { e.scale.y = t > .42 && t < .58 ? .12 : 1; }); }, EASE.line); }
      idle();
    }, 2600 + Math.random() * 1800);
  }
  /* ── แตะโดน Bolt ── */
  const ray = new T.Raycaster(), ball = new T.Sphere(), at = new T.Vector2();
  function onBolt(e) { const q = canvas.getBoundingClientRect(); at.set((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2); ray.setFromCamera(at, cam); ball.center.copy(bolt.g.position); ball.center.y += .58 * bolt.g.scale.y; ball.radius = .62 * bolt.g.scale.y; return ray.ray.intersectsSphere(ball); }
  canvas.addEventListener('click', (e) => { if (view && onBolt(e)) { hello(); if (api.onTap) api.onTap(); } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && view) canvas.style.cursor = onBolt(e) ? 'pointer' : ''; });
  M.dish = mat(WHITE, { roughness: .35, side: T.DoubleSide });

  const api = {
    kind: '3d', map, step, win, base: drawBase, mood: feel, onTap: null,
    mount(host, draw) { host.prepend(canvas); draw(); },
    parts: { T, R, S, bolt, planet, stars, get cam() { return cam; }, face, get mood() { return mood; }, get sky() { return lo === NIGHT ? 'dark' : 'light'; }, render: () => R.render(S, cam) } // ใช้ทำภาพปก (tools/codespace)
  };
  return api;
}
