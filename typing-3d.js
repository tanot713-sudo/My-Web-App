/* typing-3d.js — ฉาก 3D ของ typing.html (Three.js): เมืองบนแป้น, รถไฟ, ตลาด, แถวตัวละคร · กฎ: docs/rules/typing.md
   create() คืนเวทีที่หน้าเรียกใช้ · เปิด WebGL ไม่ได้ = โยน error แล้วหน้าเล่นต่อแบบไม่มีฉาก
   วาดเฉพาะตอนมีอะไรขยับ: tween, รถไฟกำลังวิ่ง หรือภายใน AWAKE หลังผู้เล่นแตะ/พิมพ์ (ช่วงที่ตัวละครหายใจ) */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kit } from './typing-people.js';

const AWAKE = 20000, ROWS = [13, 13, 11, 10], HALF = Math.PI / 2;
const LOOK = {
  town: { sky: ['#6a3f8f', '#f0785f', '#ffc98a'], hemi: ['#ffd9c0', '#a04a5a', .75], sun: ['#ffd0a0', 2.3, [-7, 11, 8]], area: 11, at: [0, .4, .45], dir: [0, 1.15, 1], w: 16.6, h: 9 },
  train: { sky: ['#4fb8ea', '#a5e0f5', '#fff3cf'], hemi: ['#e8f8ff', '#8fae5a', 1], sun: ['#fff1d0', 2.8, [7, 11, 9]], area: 11, at: [.2, 1.75, 0], dir: [.42, .3, 1], w: 9.2, h: 5.4 },
  market: { sky: ['#1b1848', '#4a3585', '#a8578f'], hemi: ['#c9c2ff', '#6a4a6a', .95], sun: ['#ffe0c0', 2, [4, 9, 9]], area: 8, at: [.2, 1.95, 0], dir: [.12, .24, 1], w: 8, h: 4.9 },
  cast: { sky: ['#2f8f88', '#5cc0ae', '#bfe8c6'], hemi: ['#ffffff', '#5a9a88', 1.1], sun: ['#fff0d8', 2.4, [4, 9, 10]], area: 9, dir: [0, .03, 1] }
};

export function create(view) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) throw new Error('no webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info'); // ไม่มีการ์ดจอ = วาดด้วย CPU หน้าค้าง → เล่นแบบไม่มีฉาก (window.TYPING_3D = true บังคับ 3D ในเทสต์/ทำภาพปก)
  if (!window.TYPING_3D && info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { gl.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error('software gl'); }
  canvas.className = 'ty-3d'; canvas.setAttribute('aria-hidden', 'true'); view.prepend(canvas);
  const R = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true }), S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200), still = matchMedia('(prefers-reduced-motion: reduce)');
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .8;
  { const p = new T.PMREMGenerator(R); S.environment = p.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .32; p.dispose(); }
  const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; S.add(hemi, sun);
  const { mat, mesh, rbox, G, person, cat, tex, bake, move } = kit(T, mergeGeometries), FONT = getComputedStyle(document.body).fontFamily;
  const sky = (a, b, c) => tex(8, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, a); l.addColorStop(.55, b); l.addColorStop(1, c); g.fillStyle = l; g.fillRect(0, 0, w, h); });

  /* ── เวลา ── */
  let tw = [], raf = 0, last = 0, slow = 0, ratio = 2, until = 0, th = '', W = 1, H = 1, tags = [];
  const sc = {}, E = { out: (k) => 1 - (1 - k) ** 3, pop: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, line: (k) => k };
  const tween = (ms, fn, ease = E.out, ok) => { if (still.matches) { fn(1); if (ok) ok(); } else tw.push({ t: 0, ms, fn, ease, ok }); kick(); };
  function kick() { if (!raf && th) raf = requestAnimationFrame(frame); }
  function wake() { until = performance.now() + AWAKE; kick(); }
  const v3 = new T.Vector3();
  function render() {
    R.render(S, cam);
    tags.forEach((t) => { const o = t.at(); if (!o) return; o.getWorldPosition(v3); v3.y += t.y * o.scale.y; v3.project(cam); const w = t.el.offsetWidth; t.el.style.transform = `translate(${Math.max(8, Math.min(W - w - 8, (v3.x + 1) / 2 * W - w / 2)).toFixed(1)}px,${Math.max(64, (1 - v3.y) / 2 * H - t.el.offsetHeight - 6).toFixed(1)}px)`; });
  }
  function frame(now) {
    raf = 0; const gap = last ? now - last : 16, dt = Math.min(.05, gap / 1000); last = now;
    if (gap > 45) { if (++slow === 15) { ratio = 1; size(); } } else if (slow > 0 && slow < 15) slow--; // เครื่องช้า = ลดความละเอียด
    const cur = tw; tw = []; cur.forEach((o) => { o.t += dt * 1000; const k = Math.min(1, o.t / o.ms); o.fn(o.ease(k)); if (k < 1) tw.push(o); else if (o.ok) o.ok(); });
    const busy = sc[th].update(still.matches ? 0 : now / 1000, dt); render();
    if (tw.length || (!still.matches && (busy || now < until))) kick(); else last = 0;
  }

  /* ── เมือง: ตึกบนแป้น ── */
  const PAL = ['#ff8f70', '#ffc75a', '#7fd0c4', '#f7a8b8', '#9db8f2', '#ffe3b8'], ROOF = ['#c93d3a', '#2f8f8a', '#7a4fa0', '#d9702c'];
  const winTex = (cols, rows, on) => tex(128, 128, (g, w, h) => { g.fillStyle = on ? '#000' : '#fff'; g.fillRect(0, 0, w, h); const cw = w / cols, ch = h / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { g.fillStyle = on ? '#ffd46b' : '#fff0b8'; g.beginPath(); g.roundRect(i * cw + cw * .25, j * ch + ch * .22, cw * .5, ch * .55, 5); g.fill(); } });
  const wt = [[1, 1], [3, 2], [3, 4]].map(([a, b]) => [winTex(a, b, 0), winTex(a, b, 1)]), houses = {};
  const hm = (l, c) => houses[l + c] || (houses[l + c] = new T.MeshStandardMaterial({ color: c, map: wt[l - 1][0], emissiveMap: wt[l - 1][1], emissive: '#ffb93a', emissiveIntensity: 1.5, roughness: .6 }));
  const keyOn = mat('#fff0da', { roughness: .45 }), keyOff = mat('#6d4350', { roughness: .7 }), keyHot = mat('#ffcb45', { roughness: .4, emissive: '#ff9d00', emissiveIntensity: .35 });
  const plots = ROWS.map((n) => Array(n)); let hot = null;
  function town() {
    const g = new T.Group(), board = mesh(g, rbox(18.6, .7, 10.2, .5), mat('#8d3a48', { roughness: .8 }), 0, -.62, .55), keyG = rbox(1.02, .62, 1.36, .14), labG = new T.PlaneGeometry(.56, .56);
    mesh(g, new T.CircleGeometry(60, 48), mat('#d9705a', { roughness: 1 }), 0, -1, 0).rotation.x = -HALF;
    ROWS.forEach((n, r) => { for (let c = 0; c < n; c++) {
      const k = new T.Group(); k.position.set((c - 6) * 1.14 + [0, .3, .6, .95][r] - .45, 0, (r - 1.7) * 1.62 - .6); g.add(k); k.base = mesh(k, keyG, keyOff);
      k.lab = mesh(k, labG, new T.MeshBasicMaterial({ transparent: true, map: tex(128, 128, () => {}) })); k.lab.rotation.x = -HALF; k.lab.position.set(0, .325, .42);
      k.b = new T.Group(); k.b.position.set(0, .3, -.2); k.add(k.b); k.i = r * 13 + c; k.lv = 0; plots[r][c] = k;
    } });
    const chef = person('chef'), dr = person('driver'), kit2 = cat(); dr.rotation.y = .25; chef.rotation.y = -.25; g.add(dr, chef, kit2);
    // สถานีจิ๋วกับร้านจิ๋วข้างคนชวนเล่น
    const st = new T.Group(); st.position.set(-7.3, -.28, 4.3); g.add(st); mesh(st, rbox(1.5, 1, .9, .12), mat('#ffc928'), 0, .55, 0); mesh(st, rbox(1.54, .26, .94, .06), mat('#d6392f'), 0, .32, 0); mesh(st, rbox(1.75, .2, 1.1, .08), mat('#2f8f8a'), 0, 1.12, 0); mesh(st, rbox(.9, .36, .1, .05), mat('#195766', { roughness: .15 }), .1, .74, .44); [-.45, .45].forEach((x) => { const w = mesh(st, G.cyl, mat('#3b464c'), x, .06, .45); w.scale.set(.22, .12, .22); w.rotation.x = HALF; });
    const sh = new T.Group(); sh.position.set(6.9, -.28, 4.2); g.add(sh); mesh(sh, rbox(1.6, .8, .7, .1), mat('#f0a04a'), 0, .4, .2); [-.7, .7].forEach((x) => { const p = mesh(sh, G.cyl, mat('#8c5a36'), x, .9, 0); p.scale.set(.05, 1.8, .05); }); awn(sh, 1.9, 1.75, .1, 6, .8); bake(st); bake(sh);
    g.update = (t) => { dr.idle(t); chef.idle(t + 1.3); kit2.idle(t); dr.arm(0, -2.5 + Math.sin(t * 5) * .28); chef.arm(1, 2.5 + Math.sin(t * 5 + 1) * .28); if (g.wheel) { g.wheel.rotation.z = t * .25; } if (g.air) g.air.position.y = 3.6 + Math.sin(t * .8) * .25; };
    g.layout = (tall) => { // จอตั้ง: ตัวละครใหญ่ขึ้นมาอยู่หน้าเมือง · ทุกตัวเงยหน้ามองผู้เล่น
      board.scale.z = tall ? 1.6 : 1.06; board.position.z = tall ? 3.5 : .8; st.visible = sh.visible = !tall; const k = tall ? 2.1 : 1.25, z = tall ? 8.7 : 4.7;
      [[dr, tall ? -4.3 : -4.9], [chef, tall ? 4.3 : 4.5]].forEach(([p, x]) => { p.scale.setScalar(k); p.position.set(x, -.28, z); p.head.rotation.x = -.5; }); kit2.scale.setScalar(tall ? 2.6 : 1.5); kit2.position.set(tall ? 1.1 : 0, -.28, z + .1); kit2.head.rotation.x = -.45; };
    g.who = { driver: [dr, 2.75], chef: [chef, 3] }; g.chars = [dr, chef, kit2]; return g;
  }
  function paint(k) { const on = hot === k; k.base.material = on ? keyHot : k.lv ? keyOn : keyOff; k.lab.material.color.set(on || k.lv ? '#7a2c26' : '#ffd9c8'); }
  function build(k) {
    const L = k.lv, w = PAL[k.i * 7 % 6], r = mat(ROOF[k.i * 3 % 4], { roughness: .5 }); k.b.clear();
    if (L === 1) { mesh(k.b, rbox(.62, .46, .5, .05), hm(1, w), 0, .23, 0); mesh(k.b, G.roof, r, 0, .64, 0).scale.set(.56, .4, .5); }
    if (L === 2) { mesh(k.b, rbox(.74, .82, .54, .06), hm(2, w), 0, .41, 0); mesh(k.b, rbox(.82, .13, .64, .05), r, 0, .86, 0); }
    if (L === 3) { mesh(k.b, rbox(.62, 1.06, .54, .1), hm(3, w), 0, .53, 0); mesh(k.b, G.sph, r, 0, 1.06, 0).scale.set(.28, .24, .25); mesh(k.b, G.sph, mat('#ffd46b', { emissive: '#ffb020', emissiveIntensity: .8 }), 0, 1.34, 0).scale.setScalar(.08); }
  }
  /* ของแต่งเมือง: ชิ้นละกลุ่ม วางแนวหลังเมืองและริมถนนหน้า */
  const DECOR = {
    trees: (g) => { for (let i = 0; i < 9; i++) { const x = -8.8 + i * 2.2, s = 1 + (i % 3) * .18; mesh(g, G.cyl, mat('#8c5a36'), x, -.6, -5.9).scale.set(.13, .9, .13); mesh(g, G.sph, mat('#3f9d6b', { roughness: .9 }), x, .35 * s, -5.9).scale.set(.72 * s, .8 * s, .72 * s); mesh(g, G.sph, mat('#5bb87d', { roughness: .9 }), x + .3, .75 * s, -5.7).scale.setScalar(.42 * s); } },
    lamps: (g) => [-8.7, 8.4].forEach((x) => [-3.4, -.6, 2.2].forEach((z) => { mesh(g, G.cyl, mat('#3b2a3a'), x, .4, z).scale.set(.06, 1.5, .06); mesh(g, G.sph, mat('#ffe7a0', { emissive: '#ffc04a', emissiveIntensity: 1.6 }), x, 1.25, z).scale.setScalar(.2); })),
    flags: (g) => { for (let i = 0; i < 17; i++) { const x = -8.8 + i * 1.1, m = mesh(g, G.roof, mat(['#ffcb45', '#e2483a', '#3bb0a6', '#fff6e4'][i % 4]), x, 1.95 + Math.cos(i % 4 / 4 * 6.28) * .14, -5.05); m.scale.set(.3, .42, .05); m.rotation.x = Math.PI; } [-9, 0, 9].forEach((x) => mesh(g, G.cyl, mat('#fff0da'), x, .6, -5.05).scale.set(.06, 3.2, .06)); },
    fountain: (g) => { g.position.set(...(tall() ? [-1.35, -.3, 7.6] : [2.1, -.3, 4.5])); const st = mat('#fff0da'), wa = mat('#6fd6ee', { roughness: .15, emissive: '#2aa6cf', emissiveIntensity: .35 }); [[0, .16, 1, .32], [0, .55, .22, .7]].forEach(([x, y, r, h]) => mesh(g, G.cyl, st, x, y, 0).scale.set(r, h, r)); mesh(g, G.cyl, wa, 0, .3, 0).scale.set(.86, .1, .86); mesh(g, G.cyl, st, 0, .95, 0).scale.set(.48, .1, .48); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; mesh(g, G.sph, wa, Math.cos(a) * .5, .72, Math.sin(a) * .5).scale.set(.06, .24, .06); } mesh(g, G.sph, wa, 0, 1.15, 0).scale.set(.16, .26, .16); },
    balloon: (g, town) => { g.position.set(-6.4, 3.6, -7.5); town.air = g; for (let i = 0; i < 8; i++) { const s = mesh(g, new T.SphereGeometry(1.5, 8, 20, i / 8 * Math.PI * 2, Math.PI / 4), mat(i % 2 ? '#fff6e4' : '#e2483a', { side: T.DoubleSide })); s.scale.y = 1.12; } mesh(g, rbox(.62, .46, .62, .1), mat('#a5744a'), 0, -2.35, 0); [-.24, .24].forEach((x) => mesh(g, G.cyl, mat('#fff0da'), x, -1.85, .2).scale.set(.02, .7, .02)); },
    wheel: (g, town) => { g.position.set(6.2, 1.7, -7.6); const rot = move(new T.Group()); g.add(rot); town.wheel = rot; mesh(rot, new T.TorusGeometry(2.1, .09, 10, 48), mat('#ffcb45')); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, s = mesh(rot, G.cyl, mat('#fff0da'), Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0); s.scale.set(.04, 2.1, .04); s.rotation.z = a - HALF; mesh(rot, G.sph, mat(['#e2483a', '#3bb0a6', '#9db8f2', '#f7a8b8'][i % 4]), Math.cos(a) * 2.1, Math.sin(a) * 2.1, .1).scale.setScalar(.34); } [-.9, .9].forEach((x) => { const l = mesh(g, G.cyl, mat('#d6493a'), x * .62, -1.35, -.2); l.scale.set(.09, 2.9, .09); l.rotation.z = x > 0 ? .4 : -.4; }); }
  };
  const tall = () => W / H < 1.2;
  function decor(ids) {
    const t = scene('town'); (t.decor || []).forEach((g) => { g.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); t.remove(g); }); t.wheel = t.air = null;
    t.owned = ids; t.decor = ids.map((id) => { const g = new T.Group(); DECOR[id](g, t); t.add(bake(g)); return g; }); kick();
  }
  function awn(p, w, y, z, n, d) { for (let i = 0; i < n; i++) { const s = mesh(p, rbox(w / n, .12, d, .05), mat(i % 2 ? '#fff6e4' : '#e2483a'), -w / 2 + w / n * (i + .5), y, z); s.rotation.x = .35; const e = mesh(p, G.sph, s.material, s.position.x, y - d * .17 - .03, z + d * .47); e.scale.set(w / n / 2, .14, .06); } }

  /* ── รถไฟของเล่น ── D = ระยะเป้าหมาย, X = ระยะที่วาดอยู่ */
  let D = 0, X = 0, stops = [];
  function train() {
    const g = new T.Group(), roll = [];
    const grass = mesh(g, new T.PlaneGeometry(120, 60), mat('#9fd05a', { roughness: 1 }), 0, 0, -12); grass.rotation.x = -HALF;
    mesh(g, rbox(120, .24, 2.1, .1), mat('#b98d63', { roughness: 1 }), 0, .04, 0);[-.55, .55].forEach((z) => mesh(g, rbox(120, .1, .1, .03), mat('#6d7a82', { roughness: .3, metalness: .5 }), 0, .26, z));
    const span = 44, put = (o, x, z, k = 1) => { o.position.set(x, 0, z); o.x0 = x; o.k = k; g.add(bake(o)); roll.push(o); return o; };
    for (let i = 0; i < 44; i++) { const s = new T.Group(); mesh(s, rbox(.34, .1, 1.7, .04), mat('#6b4a30'), 0, .18, 0); put(s, i, 0); }
    for (let i = 0; i < 11; i++) { const f = new T.Group(); for (let j = 0; j < 5; j++) mesh(f, rbox(3.2, .16, .34, .08), mat(i % 2 ? '#e7d95a' : '#74ba49', { roughness: .9 }), 0, .06, -j * .62); put(f, i * 4, -3.6); }
    for (let i = 0; i < 8; i++) { const p = new T.Group(); for (let j = 0; j < 5; j++) mesh(p, G.cyl, mat('#a5744a'), Math.sin(j * .35) * .25, .35 + j * .62, 0).scale.set(.17 - j * .012, .66, .17 - j * .012); for (let j = 0; j < 7; j++) { const a = j * .9, l = mesh(p, G.sph, mat(j % 2 ? '#3da35d' : '#2f8a50', { roughness: .6 }), .25 + Math.cos(a) * .7, 3.2, Math.sin(a) * .7); l.scale.set(.85, .1, .26); l.rotation.set(0, -a, -.42, 'YXZ'); } put(p, i * 5.5 + (i % 3), -7.4 - (i % 2) * 1.6); }
    for (let i = 0; i < 8; i++) { const h = new T.Group(); const m = mesh(h, G.sph, mat(i % 2 ? '#56b88c' : '#6cc79b', { roughness: 1 }), 0, 0, 0); m.scale.set(4.6 + i % 3, 3 + i % 3 * 1.1, 2.5); m.castShadow = false; put(h, i * 5.5, -17, .3); }
    for (let i = 0; i < 6; i++) { const c = new T.Group(); [[0, 0, 1], [1, -.15, .75], [-1, -.18, .7], [.3, .45, .7]].forEach(([x, y, s]) => { const m = mesh(c, G.sph, mat('#fff', { roughness: 1, emissive: '#fff', emissiveIntensity: .25 }), x, 7.6 + y + i % 3 * .7, 0); m.scale.set(s, s * .72, s * .6); m.castShadow = false; }); put(c, i * 7.3, -16 + i % 2, .15); }
    // ขบวน
    const tr = new T.Group(); g.add(tr); const Y = '#ffc928', RD = '#e0412f', wheels = [];
    const wheel = (p, x, r = .3) => [-.62, .62].forEach((z) => { const w = move(new T.Group()); w.position.set(x, r + .3, z); const m = mesh(w, G.cyl, mat('#39434b', { roughness: .4 }), 0, 0, 0); m.scale.set(r, .16, r); m.rotation.x = HALF; const c = mesh(w, G.cyl, mat('#ffe08a'), 0, 0, z > 0 ? .06 : -.06); c.scale.set(r * .45, .1, r * .45); c.rotation.x = HALF; mesh(w, rbox(r * 1.5, .07, .06, .02), mat('#c9d3d6'), 0, 0, z > 0 ? .1 : -.1); p.add(w); wheels.push(w); });
    const lo = new T.Group(); lo.position.x = 1.6; tr.add(lo);
    mesh(lo, rbox(3.5, .34, 1.3, .12), mat(RD), 0, .78, 0); const boil = mesh(lo, G.cyl, mat(Y, { roughness: .3 }), .72, 1.42, 0); boil.scale.set(.56, 1.9, .56); boil.rotation.z = HALF; const nose = mesh(lo, G.sph, mat(RD, { roughness: .3 }), 1.68, 1.42, 0); nose.scale.set(.3, .56, .56);
    [0, 1.1].forEach((x) => { const b = mesh(lo, G.cyl, mat(RD), .25 + x, 1.42, 0); b.scale.set(.585, .13, .585); b.rotation.z = HALF; });
    const lamp = mesh(lo, G.sph, mat('#fff6c4', { emissive: '#ffdf70', emissiveIntensity: .9 }), 1.95, 1.5, 0); lamp.scale.set(.12, .2, .2);
    mesh(lo, G.cyl, mat('#39434b'), 1.2, 2.1, 0).scale.set(.17, .5, .17); mesh(lo, G.cyl, mat(RD), 1.2, 2.38, 0).scale.set(.27, .14, .27); mesh(lo, G.sph, mat('#ffd76a', { metalness: .4, roughness: .25 }), .45, 2, 0).scale.setScalar(.2);
    mesh(lo, rbox(1.5, .82, 1.28, .14), mat(Y), -.98, 1.3, 0); mesh(lo, rbox(1.56, .16, 1.34, .06), mat(RD), -.98, 1.7, 0); [[1.1], [.1], [-1.1]].forEach(([x]) => wheel(lo, x, x === -1.1 ? .38 : .3));
    const dr = person('driver'); dr.position.set(-.98, .92, 0); dr.scale.setScalar(.92); dr.rotation.y = .5; bake(lo); lo.add(dr);
    const pas = [];[['student', 'cat'], ['aunt', 'uncle']].forEach((who, i) => { const c = new T.Group(); c.position.x = -1.75 - i * 2.75; tr.add(c); mesh(c, rbox(2.45, .3, 1.28, .1), mat(RD), 0, .74, 0); mesh(c, rbox(2.4, .78, 1.24, .16), mat(i ? '#3bb0a6' : Y), 0, 1.2, 0); mesh(c, rbox(2.46, .14, 1.3, .06), mat('#fff3d6'), 0, 1.58, 0); mesh(c, rbox(.5, .12, .16, .05), mat('#39434b'), 1.34, .74, 0); wheel(c, -.75); wheel(c, .75); bake(c); who.forEach((w, j) => { const p = w === 'cat' ? cat() : person(w); p.position.set(j ? -.6 : .55, w === 'cat' ? 1.5 : .74, 0); if (w !== 'cat') p.scale.setScalar(.84); p.rotation.y = .3; c.add(p); pas.push(p); }); });
    const master = person('master'); g.add(master);
    const puffs = []; g.puff = () => { if (still.matches) return; for (let i = 0; i < 3; i++) { const m = mesh(g, G.sph, new T.MeshStandardMaterial({ color: '#fff', transparent: true, roughness: 1 }), 2.8, 2.6, 0); m.castShadow = false; tween(900 + i * 160, (v) => { m.scale.setScalar(.14 + v * .38); m.position.set(2.8 - v * (2 + i * .5), 2.6 + v * (1.2 + i * .35), 0); m.material.opacity = .95 * (1 - v); }, E.out, () => { g.remove(m); m.material.dispose(); }); } };
    g.update = (t, dt) => {
      const d = D - X; X = still.matches || Math.abs(d) < .002 ? D : X + d * Math.min(1, dt * 5); const mv = Math.min(1, Math.abs(d));
      roll.forEach((o) => { o.position.x = ((o.x0 - X * o.k) % span + span) % span - span / 2; });
      stops.forEach((s) => { s.g.position.x = 3.9 + s.x - X; s.g.visible = Math.abs(s.g.position.x) < 24; });
      const nx = stops[stops.length - 1]; if (nx) { master.visible = nx.g.visible; master.position.set(nx.g.position.x + 1.55, .52, -1.75); }
      wheels.forEach((w) => { w.rotation.z = -X * 3; }); tr.position.y = Math.sin(t * 16) * .025 * mv; lo.rotation.z = Math.sin(t * 13) * .008 * mv;
      dr.idle(t); pas.forEach((p, i) => p.idle(t + i)); master.idle(t); master.arm(1, 2.4 + Math.sin(t * 6) * .35); dr.arm(0, -.5 - mv * 1.7); return mv > 0;
    };
    g.chars = [dr, ...pas, master]; 
    return g;
  }
  function sign(p, text) { p.material.map.dispose(); p.material.map = tex(464, 160, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#132a63'; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = 80; do c.font = `600 ${f}px ${FONT}`; while (c.measureText(text).width > w - 36 && (f -= 4) > 28); c.fillText(text, w / 2, h / 2 + 4); }); p.material.needsUpdate = true; }
  function addStop(title, far) {
    const g = new T.Group(); mesh(g, rbox(5, .5, 1.5, .1), mat('#e9d9bd'), 0, .27, -2); mesh(g, rbox(5.02, .1, .2, .04), mat('#ffcb45'), 0, .5, -1.32);
    [-1.45, .15].forEach((x) => { mesh(g, G.cyl, mat('#7a5136'), x, 1.7, -2.3).scale.set(.08, 2.6, .08); }); mesh(g, rbox(2.5, .95, .16, .08), mat('#1b3f8f'), -.65, 2.55, -2.2);
    const s = mesh(g, new T.PlaneGeometry(2.32, .8), new T.MeshBasicMaterial({ map: tex(8, 8, () => {}) }), -.65, 2.55, -2.1); sign(s, title); bake(g);
    sc.train.add(g); stops.push({ g, s, x: D + far }); if (stops.length > 2) drop(stops.shift());
  }
  function drop(o) { sc.train.remove(o.g); o.s.material.map.dispose(); o.s.material.dispose(); o.g.traverse((m) => { if (m.userData.own) m.geometry.dispose(); }); }

  /* ── ตลาด ── */
  const GUEST = ['student', 'uncle', 'aunt', 'girl', 'driver'];
  function market() {
    const far = [1, 2].map((n) => new T.MeshStandardMaterial({ color: n > 1 ? '#40347c' : '#4a3a86', emissiveMap: wt[n][1], emissive: '#e08a4a', emissiveIntensity: .45, roughness: .9 }));
    const g = new T.Group(); const fl = mesh(g, new T.PlaneGeometry(60, 40), mat('#4b3f7d', { roughness: .9 }), 0, 0, -5); fl.rotation.x = -HALF;
    for (let i = 0; i < 9; i++) { const h = 3.4 + (i * 7 % 4) * .8, b = mesh(g, rbox(2.5, h, 2, .12), far[i % 2], -11 + i * 2.75, h / 2, -7); b.receiveShadow = false; }
    // แผง
    const st = new T.Group(); st.position.x = -1; g.add(st);
    mesh(st, rbox(4.4, 1.02, 1.15, .1), mat('#e08a3c', { roughness: .6 }), 0, .51, .3); mesh(st, rbox(4.6, .14, 1.35, .06), mat('#ffd08a'), 0, 1.06, .3); for (let i = 0; i < 6; i++) mesh(st, rbox(.6, .62, .06, .03), mat(i % 2 ? '#ffcb45' : '#d6493a'), -1.8 + i * .72, .5, .88);
    [-2.1, 2.1].forEach((x) => mesh(st, G.cyl, mat('#8c5a36'), x, 1.9, -.9).scale.set(.09, 3.8, .09)); awn(st, 4.9, 3.72, -.1, 8, 1.7);
    const chef = person('chef'); chef.position.set(-.75, .1, -.85); chef.scale.setScalar(1.12);
    bake(st); st.add(chef); const wok = new T.Group(); wok.position.set(1, 1.16, .2); st.add(wok);
    mesh(wok, G.cyl, mat('#59636b', { metalness: .5, roughness: .4 }), 0, .08, 0).scale.set(.42, .18, .42); mesh(wok, new T.SphereGeometry(.66, 32, 16, 0, Math.PI * 2, Math.PI * .6, Math.PI * .4), new T.MeshStandardMaterial({ color: '#2c343b', metalness: .6, roughness: .35, side: T.DoubleSide }), 0, .82, 0); mesh(wok, new T.TorusGeometry(.63, .035, 10, 40), mat('#77848c', { metalness: .6, roughness: .3 }), 0, .62, 0).rotation.x = HALF; const hd = mesh(wok, G.cyl, mat('#8c5a36'), -.86, .68, 0); hd.scale.set(.05, .5, .05); hd.rotation.z = 1.35;
    const fire = new T.Group(); fire.position.y = .12; wok.add(fire); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, f = mesh(fire, G.flame, new T.MeshStandardMaterial({ color: i % 2 ? '#ffd23d' : '#ff7a2e', emissive: i % 2 ? '#ff9a00' : '#ff3a00', emissiveIntensity: .75 }), Math.cos(a) * .58, .1, Math.sin(a) * .5); f.castShadow = false; f.a = a; }
    const pl = new T.PointLight('#ff9a4a', 8, 6); pl.position.set(1, 2.2, .9); st.add(pl);
    const food = new T.Group(); food.position.y = .56; wok.add(food); g.food = food; const plates = new T.Group(); plates.position.set(-1.6, 1.14, .5); st.add(plates);
    // ราวไฟ + ของแต่ง
    for (let i = 0; i < 17; i++) { const x = -8 + i, y = 5 + Math.cos((x % 4) / 4 * 6.28) * .16; mesh(g, G.sph, new T.MeshStandardMaterial({ color: ['#ffc94d', '#ff7f6b', '#6fe0b0'][i % 3], emissive: ['#ffb020', '#ff4a30', '#25c080'][i % 3], emissiveIntensity: .7 }), x, y, -2.4).scale.setScalar(.13); }
    [[-4.6, .9], [3.9, -1.6]].forEach(([x, z]) => { mesh(g, G.cyl, mat('#e2483a'), x, .42, z).scale.set(.5, .06, .5); mesh(g, G.cyl, mat('#e2483a'), x, .2, z).scale.set(.1, .4, .1); });
    const kt = cat(); kt.position.set(-4.6, .45, .9); kt.rotation.y = .5; g.add(kt);
    let heat = 0, stir = 0; const pool = GUEST.map((w) => { const p = person(w); p.visible = false; p.scale.setScalar(1.08); g.add(p); return p; }); g.pool = pool; let cur = null;
    g.guest = (i) => { const old = cur; if (old) tween(700, (v) => { old.position.x = 2.55 + v * 7; old.rotation.y = -.45 + v * 1.7; }, (k) => k * k, () => { if (old !== cur) old.visible = false; }); cur = pool[i % 5]; cur.visible = true; cur.happy(false); const c = cur; tween(700, (v) => { if (c === cur) { c.position.set(2.55 + (1 - v) * 6, 0, .75); c.rotation.y = -.45; } }); g.cur = cur; food.clear(); };
    g.hit = (n) => { stir = 1; const m = mesh(food, G.sph, mat(['#ff9a5c', '#8fd45a', '#ffe08a', '#e2483a', '#fff1c9'][n % 5]), 0, 0, 0), a = n * 2.4, r = .1 + n % 3 * .13; m.scale.set(.13, .1, .13); tween(320, (v) => m.position.set(Math.cos(a) * r, .06 + (1 - v) * 1.4, Math.sin(a) * r), E.line); };
     g.serve = (n) => { chef.jump(tween, E); cur.happy(true); cur.jump(tween, E); if (plates.children.length >= 3) plates.clear(); const p = new T.Group(); p.position.set(plates.children.length * .62, 0, 0); mesh(p, G.cyl, mat('#fff', { roughness: .2 }), 0, .04, 0).scale.set(.28, .05, .28); for (let i = 0; i < 6; i++) mesh(p, G.sph, mat(['#ffb84a', '#ff8a5c', '#8fd45a'][(i + n) % 3]), Math.cos(i) * .12, .12, Math.sin(i) * .12).scale.set(.09, .07, .09); plates.add(p); };
    g.update = (t, dt) => { heat += (Math.min(g.combo || 0, 12) / 12 - heat) * Math.min(1, dt * 5); stir = Math.max(0, stir - dt * 3); fire.children.forEach((f, i) => { const s = .28 + heat * .75 + Math.sin(t * 13 + i * 2) * .06; f.scale.set(.12 + heat * .06, s * 1.25, .12 + heat * .06); f.position.y = s * .5; }); pl.intensity = 6 + heat * 22; food.rotation.y = t * (.4 + stir * 5); wok.rotation.z = Math.sin(t * 22) * .05 * stir; chef.idle(t); chef.arm(0, -.5); chef.reach(1, -1.25 + Math.sin(t * 18) * .35 * stir); pool.forEach((p, i) => p.visible && p.idle(t + i)); kt.idle(t); };
    g.chars = [chef, ...pool, kt]; return g;
  }

  /* ── แถวตัวละคร ── */
  function cast() {
    const g = new T.Group(); g.chars = []; g.who = {};
    ['driver', 'chef', 'cat', 'student', 'uncle', 'aunt', 'girl', 'master'].forEach((w) => { const c = w === 'cat', p = c ? cat() : person(w); if (c) p.scale.setScalar(1.5); mesh(p, G.cyl, mat('#fff0da', { roughness: .4 }), 0, c ? -.08 : -.13, 0).scale.set(c ? .57 : .85, c ? .16 : .24, c ? .57 : .85); g.add(p); g.chars.push(p); g.who[w] = [p, c ? 1.1 : w === 'chef' ? 2.95 : 2.65]; });
    g.fit = (a) => { const c = a > 1.25 ? 4 : 2, rows = 8 / c, up = c > 2 ? 3.8 : 4.4; g.chars.forEach((p, i) => { p.position.set((i % c - (c - 1) / 2) * 2.5, (rows - 1 - (i / c | 0)) * up, 0); p.rotation.y = -(i % c - (c - 1) / 2) * .1; }); const h = rows * up + .9; return { at: [0, h / 2 - .55, 0], w: c * 2.5 + .3, h }; };
    g.update = (t) => { g.chars.forEach((p, i) => p.idle(t + i * .7)); }; return g;
  }

  /* ── กล้อง/แสงต่อฉาก ── */
  const MAKE = { town, train, market, cast };
  function scene(k) { if (!sc[k]) { sc[k] = MAKE[k](); sc[k].visible = false; S.add(sc[k]); } return sc[k]; }
  function size() {
    const r = view.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H || !th) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); R.setSize(W, H, false); cam.aspect = W / H;
    const L = { ...LOOK[th] }, up = tall(); if (sc[th].layout) { sc[th].layout(up); if (sc.town.up !== up) { sc.town.up = up; if (sc.town.owned) decor(sc.town.owned); } } if (sc[th].fit) Object.assign(L, sc[th].fit(cam.aspect));
    if (up) Object.assign(L, { train: { w: 7.2, at: [1.9, 1.9, 0] }, town: { w: 15.4, at: [0, .8, 3.2] }, market: { w: 6, at: [.55, 2.1, 0] } }[th]);
    const tan = Math.tan(cam.fov * Math.PI / 360), top = Math.min(.24, 64 / H), d = Math.max(L.h / (1 - top) / 2 / tan, L.w / 2 / tan / cam.aspect), v = new T.Vector3(...L.dir).normalize();
    cam.position.set(...L.at).addScaledVector(v, d + 1.5); cam.lookAt(...L.at); cam.setViewOffset(W, H, 0, -Math.round(H * top / 2), W, H); cam.updateProjectionMatrix(); kick();
  }
  new ResizeObserver(size).observe(view);
  /* แตะตัวละคร = กระโดด */
  const ray = new T.Raycaster();
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect(); wake(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = ray.intersectObjects(sc[th].chars.filter((c) => c.visible), true)[0]; let o = h && h.object; while (o && !o.jump) o = o.parent; if (!o) return;
    o.jump(tween, E); if (o.happy) { o.happy(true); setTimeout(() => { o.happy(false); kick(); }, 1200); } api.onTap();
  });

  const api = {
    kind: '3d', wake, onTap() {}, decor, parts: { R, S, T, cam, sc, render, size },
    go(k, list) { // list = ป้าย [{who, el}] ที่ลอยเหนือตัวละคร
      if (sc[th]) sc[th].visible = false; tw.forEach((o) => { o.fn(1); if (o.ok) o.ok(); }); tw = []; const g = scene(k), L = LOOK[k]; th = k; g.visible = true; canvas.dataset.view = k;
      S.background = L.bg || (L.bg = sky(...L.sky)); hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; sun.position.set(...L.sun[2]);
      Object.assign(sun.shadow.camera, { left: -L.area, right: L.area, top: L.area, bottom: -L.area, near: .5, far: 40 }); sun.shadow.camera.updateProjectionMatrix();
      tags = list.map((t) => ({ el: t.el, y: t.who === 'guest' ? 2.75 : g.who[t.who][1], at: () => (t.who === 'guest' ? g.cur : g.who[t.who][0]) })); size(); wake();
    },
    plot(r, c, label, lv, bounce) { // ป้าย + ระดับตึกของแปลง
      scene('town'); const k = plots[r][c], new_ = k.lv !== lv; k.lv = lv;
      if (label && k.txt !== label) { k.txt = label; const m = k.lab.material.map, g = m.image.getContext('2d'); g.clearRect(0, 0, 128, 128); g.font = '600 92px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(label, 64, 68); m.needsUpdate = true; }
      if (new_ || !k.b.children.length) build(k); paint(k);
      if (bounce) { tween(420, (v) => k.b.scale.set(1.25 - .25 * v, v, 1.25 - .25 * v), E.pop); tween(260, (v) => { k.position.y = -.18 * (1 - v); }); }
    },
    aim(r, c) { const was = hot; hot = r == null ? null : plots[r][c]; if (was) paint(was); if (hot) paint(hot); kick(); },
    station(title, far, fresh) { scene('train'); if (fresh) { stops.forEach(drop); stops = []; D = X = 0; } addStop(title, far); kick(); },
    rename(title) { if (stops.length) sign(stops[stops.length - 1].s, title); kick(); },
    ride(d) { D += d; sc.train.puff(); wake(); },
    guest(i) { scene('market').guest(i); wake(); },
    cook(n, combo) { sc.market.combo = combo; if (n) sc.market.hit(n); wake(); },
    serve(n) { sc.market.serve(n); wake(); },
    cheer() { sc[th].chars.filter((p) => p.visible).forEach((p, i) => setTimeout(() => p.jump(tween, E), i * 60)); wake(); }
  };
  return api;
}
