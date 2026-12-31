/* music-models.js — โมเดลเครื่องดนตรีของ music.html จากโค้ดล้วน (เปียโน กีตาร์ กลองชุด ระนาดเอก ฆ้องวงใหญ่ ขิม ฉิ่ง+กลองแขก) · กฎ: docs/rules/music.md · หน่วย = 10 ซม. ตามขนาดของจริง · x ขวา, y ขึ้น, z เข้าหาผู้เล่น */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), P = (x, y) => new T.Vector2(x, y);
export const std = (color, roughness = .6, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
const lacquer = (color, more) => new T.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1, clearcoatRoughness: .06, ...more });
export function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t;
}
const chrome = std('#e4e7ea', .16, 1), brass = std('#d9a94a', .24, 1), dark = std('#17181a', .55), rubber = std('#101112', .9);
function add(g, geo, mat, x = 0, y = 0, z = 0, sh = 3) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!(sh & 1); m.receiveShadow = !!(sh & 2); g.add(m); return m; }
const shape = (pts, holes = []) => { const s = new T.Shape(pts); s.holes = holes.map((h) => new T.Path(h)); return s; };
const slab = (s, h, bevel = 0, seg = 20) => new T.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg < 9 ? 2 : 3, curveSegments: seg }).translate(0, 0, bevel);
const flat = (s, h, bevel) => slab(s, h, bevel).rotateX(-PI / 2); // ผังมองจากบน (x, ลึก) → หนาขึ้นตาม y
function rrect(w, h, r) { const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s; }
const rbox = (w, h, d, r = .05) => slab(rrect(w, h, Math.min(r * 1.6, w / 2.1, h / 2.1)), d, Math.min(r, d / 2.2), r > .12 ? 8 : 3).translate(0, 0, -d / 2);
const cyl = (r, h, r2 = r, n = 24, open) => new T.CylinderGeometry(r, r2, h, n, 1, !!open);
function rod(a, b, r, n = 10) { const d = b.clone().sub(a), g = cyl(r, d.length(), r, n); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
const lathe = (pts, n = 40) => new T.LatheGeometry(pts.map((p) => P(p[0], p[1])), n);
function inset(pts, t) { const n = pts.length; return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = p.clone().sub(a), v = b.clone().sub(p); u.normalize(); v.normalize(); const k = u.clone().add(v).normalize(), s = Math.max(.4, k.dot(u)); return P(p.x + k.y * t / s, p.y - k.x * t / s); }); } // เส้นรอบวนตามเข็ม
const dedupe = (pts) => pts.filter((p, i) => p.distanceTo(pts[(i + 1) % pts.length]) > .004);
const label = (txt, color, size = 74) => tex(128, 128, (g) => { g.font = `600 ${size}px "IBM Plex Sans Thai",sans-serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 68); });
const wood = (base, line, n, a) => tex(512, 512, (g) => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.strokeStyle = line; for (let i = 0; i < n; i++) { const x = (i + Math.random() * .7) * 512 / n; g.globalAlpha = a * (.35 + Math.random()); g.lineWidth = .6 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + Math.random() * 6 - 3, 170, x + Math.random() * 6 - 3, 340, x, 512); g.stroke(); } }, [.25, .25]);

/* ═════════ แกรนด์เปียโน ═════════ */
const DO = ['โด', 'เร', 'มี', 'ฟา', 'ซอล', 'ลา', 'ที'], RO = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'], CD = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11];
export function piano() {
  const g = new T.Group(), black = lacquer('#08090b'), gold = std('#c99a45', .34, .9), felt = std('#8e1f2b', 1);
  const outline = (d0) => { const s = new T.Shape(); s.moveTo(-7.5, d0); s.lineTo(-7.5, 14.6); s.bezierCurveTo(-7.5, 17.4, -6.2, 18.4, -4.2, 18.3); s.bezierCurveTo(-1.6, 18.2, -.9, 16, 0, 12.9); s.bezierCurveTo(1, 9.6, 2.8, 8.9, 5, 7.9); s.bezierCurveTo(6.8, 7, 7.5, 5.9, 7.5, 4.3); s.lineTo(7.5, d0); return dedupe(s.getPoints(22)); };
  const rim = outline(1.62), inn = inset(rim, .34);
  add(g, flat(shape(rim, [inn]), 3, .05), black, 0, 6.2, 0);
  add(g, flat(shape(inn), .12), std('#ffffff', .5, 0, { map: wood('#d9a765', '#a56f34', 90, .5) }), 0, 7.7, 0);
  // โครงเหล็กสีทองกับสาย
  add(g, flat(shape(inn, [inset(inn, .75)]), .12, .03), gold, 0, 8.25, 0);
  add(g, flat(shape([P(-7.1, 1.98), P(-7.1, 3.7), P(7.1, 3.7), P(7.1, 1.98)]), .14, .03), gold, 0, 8.28, 0);
  const far = (x) => { let m = 0; for (let i = 0; i < inn.length; i++) { const a = inn[i], b = inn[(i + 1) % inn.length]; if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) m = Math.max(m, a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)); } return m; };
  [[-3.3, -1.2], [-.4, -.1], [2.3, 2.3], [4.6, 4.6]].forEach(([a, b]) => add(g, rod(V(a, 8.55, -3.5), V(b, 8.55, -far(b) + .5), .11, 8), gold));
  const N = 200, steel = new T.InstancedMesh(cyl(1, 1, 1, 5), std('#dfe3e6', .25, 1), N), pins = new T.InstancedMesh(cyl(.035, .3, .035, 6), chrome, N), m4 = new T.Matrix4(), q = new T.Quaternion();
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1), low = k < .23, x = -6.6 + 13.1 * k, x2 = low ? x + 2.3 * (1 - k) : x + .15, a = V(x, 8.5 + (low ? .1 : 0), -3.1), b = V(x2, a.y, -Math.max(4.8, far(x2) - 1.1 - (low ? .3 : 0))), d = b.clone().sub(a), r = low ? .026 : .012;
    q.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); steel.setMatrixAt(i, m4.compose(a.clone().add(b).multiplyScalar(.5), q, V(r, d.length(), r))); steel.setColorAt(i, new T.Color(low ? '#c47a45' : '#e6e9ec'));
    pins.setMatrixAt(i, m4.makeTranslation(x, 8.55, -2.25 - (i % 4) * .2));
  }
  g.add(steel, pins);
  const dg = []; for (let i = 0; i < 66; i++) dg.push(new T.BoxGeometry(.13, .28, .55).translate(-6.5 + i * .172, 8.72, -4.1)); add(g, mergeGeometries(dg), dark);
  // ฝาเปิดค้ำ
  const lid = new T.Group(), A = .66, lo = outline(3.45); lid.position.set(-7.5, 9.24, 0); lid.rotation.z = A; g.add(lid);
  add(lid, flat(shape(lo), .16, .04), black, 7.5, 0, 0); add(lid, flat(shape([P(-7.5, 3.5), P(-7.5, 5.3), P(7.3, 5.3), P(7.3, 3.5)]), .15, .04), black, 7.5, .17, 0);
  const L = 14.2 * Math.cos(A); add(g, rod(V(6.9, 9.1, -4.9), V(-7.5 + L * Math.cos(A), 9.24 + L * Math.sin(A), -4.9), .075), black);
  [4.5, 9, 13.5].forEach((d) => add(g, cyl(.07, .7).rotateX(PI / 2), brass, -7.52, 9.25, -d));
  // ที่วางโน้ต
  add(g, rbox(13.4, .12, 1.4, .04), black, 0, 9.16, -2.65);
  const desk = add(g, slab((() => { const s = new T.Shape(); s.moveTo(-3.7, 0); s.lineTo(3.7, 0); s.lineTo(3.7, 1.5); s.bezierCurveTo(3.6, 2.2, 2.6, 2.05, 1.7, 2.25); s.bezierCurveTo(.9, 2.45, -.9, 2.45, -1.7, 2.25); s.bezierCurveTo(-2.6, 2.05, -3.6, 2.2, -3.7, 1.5); s.closePath(); return s; })(), .13, .04), black, 0, 9.25, -2.6); desk.rotation.x = -.3;
  add(g, rbox(7.2, .1, .3, .03), black, 0, 9.3, -2.36);
  // แท่นคีย์
  add(g, rbox(15, .75, 1.95, .05), black, 0, 6.58, -.72); add(g, rbox(12.6, .42, .16, .05), black, 0, 7.02, .19);
  [-1, 1].forEach((s) => {
    const a = new T.Shape(); a.moveTo(1.7, 0); a.lineTo(-.22, 0); a.lineTo(-.26, .5); a.bezierCurveTo(-.26, 1.05, .1, 1.02, .42, 1.2); a.bezierCurveTo(.9, 1.5, .95, 2.25, 1.7, 2.3); a.closePath();
    add(g, slab(a, .62, .05).rotateY(PI / 2).translate(-.31, 0, 0), black, s * 7.19, 6.9, 0); add(g, rbox(.72, .42, 1.5, .04), black, s * 6.52, 7.03, -.74);
  });
  add(g, rbox(13.6, 1.75, .14, .06), black, 0, 8.12, -1.52).rotation.x = -.09; add(g, new T.BoxGeometry(12.3, .1, .05), felt, 0, 7.36, -1.47);
  const logo = tex(512, 128, (c) => { c.font = 'italic 600 92px Georgia,serif'; c.fillStyle = '#e2b961'; c.textAlign = 'center'; c.fillText('Tanot', 256, 90); });
  const lg = add(g, new T.PlaneGeometry(1.9, .475), new T.MeshBasicMaterial({ map: logo, transparent: true }), 0, 8.2, -1.425, 0); lg.rotation.x = -.09;
  // ขา คันเหยียบ
  const leg = lathe([[0, .55], [.2, .55], [.24, .9], [.27, 1.1], [.24, 1.25], [.34, 3], [.46, 5.1], [.4, 5.25], [.52, 5.4], [.52, 5.7], [.62, 5.8], [.62, 6.3], [0, 6.3]], 28);
  [[-6.6, -1.2], [6.6, -1.2], [-4.4, -15.6]].forEach(([x, z]) => { add(g, leg, black, x, 0, z); add(g, cyl(.27, .16).rotateX(PI / 2), brass, x, .27, z); add(g, cyl(.13, .35), brass, x, .5, z); });
  [-.62, .62].forEach((x) => add(g, lathe([[.09, 1], [.13, 1.3], [.09, 1.6], [.14, 3.5], [.09, 5.6], [.14, 6.3]], 16), black, x, 0, -2.2));
  add(g, rbox(2.1, .42, .75, .08), black, 0, .92, -2.1); [[-.5], [0], [.5]].forEach(([x]) => add(g, rbox(.22, .07, 1, .03), brass, x, .74, -1.45).rotation.x = .08);
  add(g, rod(V(-.5, 5.9, -3.7), V(-.5, 1, -2.4), .04), brass); add(g, rod(V(.5, 5.9, -3.7), V(.5, 1, -2.4), .04), brass);
  // ม้านั่ง
  const bench = new T.Group(); bench.position.set(0, 0, 4.4); g.add(bench); add(bench, rbox(7.4, .5, 3.4, .08), black, 0, 4.2, 0);
  const cu = add(bench, rbox(7.3, .62, 3.3, .24), std('#1c1a1a', .5), 0, 4.72, 0); cu.scale.y = .95;
  const bt = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) bt.push(new T.SphereGeometry(.08, 8, 6).scale(1, .5, 1).translate(-2.9 + i * 1.16, 5.02, -1 + j)); add(bench, mergeGeometries(bt), dark);
  [[-3.3, -1.3], [3.3, -1.3], [-3.3, 1.3], [3.3, 1.3]].forEach(([x, z]) => add(bench, cyl(.24, 4, .15, 20), black, x, 2, z));

  // คีย์ 88 ตัว
  const W = .235, B = .135, OFF = { 1: -.03, 3: .03, 6: -.035, 8: 0, 10: .035 }, ivory = std('#f6f1e4', .22), ebony = lacquer('#0d0d0f', { roughness: .45, clearcoat: .6 }), keys = [], geo = {};
  const DEEP = 1.46, NOTCH = .97, gap = .008;
  function white(l, r) { // l, r = ระยะที่คีย์ดำกินเข้ามาจากขอบซ้าย/ขวา
    const k = l + '|' + r; if (geo[k]) return geo[k]; const a = -W / 2 + gap / 2, b = W / 2 - gap / 2, c = DEEP - NOTCH;
    return (geo[k] = flat(shape([P(a, 0), P(b, 0), P(b, r ? c : DEEP), ...(r ? [P(b - r, c), P(b - r, DEEP)] : []), ...(l ? [P(a + l, DEEP), P(a + l, c)] : [P(a, DEEP)]), ...(l ? [P(a, c)] : [])]), .22, .012).translate(0, -.22, 0));
  }
  const bs = new T.Shape(); bs.moveTo(0, -.12); bs.lineTo(.02, .02); bs.quadraticCurveTo(.06, .115, .16, .12); bs.lineTo(.94, .12); bs.lineTo(.94, -.12); bs.closePath();
  const bg = slab(bs, B, .018).rotateY(PI / 2).translate(-B / 2, 0, 0);
  const texs = { th: DO.map((s) => label(s, '#23404a', 62)), en: [...CD].map((s) => label(s, '#23404a')), do: RO.map((s) => label(s, '#23404a', 62)) }, lg2 = new T.PlaneGeometry(.19, .19).rotateX(-PI / 2);
  const lab = { th: texs.th.map((t) => new T.MeshBasicMaterial({ map: t, transparent: true })), en: texs.en.map((t) => new T.MeshBasicMaterial({ map: t, transparent: true })), do: texs.do.map((t) => new T.MeshBasicMaterial({ map: t, transparent: true })) };
  let w = 0; const x0 = -W * 51 / 2;
  for (let m = 21; m <= 108; m++) {
    const pc = m % 12, wi = PC.indexOf(pc), piv = new T.Group(); let me;
    if (wi >= 0) {
      const nb = (p, side) => { const o = OFF[(p + 12) % 12]; return o === undefined || m + (side < 0 ? -1 : 1) < 21 || m + (side < 0 ? -1 : 1) > 108 ? 0 : +(B / 2 + .012 + (side < 0 ? o : -o)).toFixed(4); };
      piv.position.set(x0 + w * W, 7.42, -DEEP); me = add(piv, white(nb(pc - 1, -1), nb(pc + 1, 1)), ivory, 0, 0, DEEP);
      piv.lab = add(piv, lg2, lab.th[wi], 0, .004, DEEP - .15, 0); piv.wi = wi; piv.w = w; w++;
    } else { piv.position.set(x0 + (w - .5) * W + OFF[pc], 7.42, -DEEP); me = add(piv, bg, ebony, 0, 0, .94); }
    me.userData.k = piv; piv.mesh = me; piv.m = m; piv.white = wi >= 0; piv.a = 0; piv.to = 0; piv.pan = (m - 64) / 60; g.add(piv); keys.push(piv);
  }
  const hot = std('#ffd98a', .3), hotB = std('#c98a2a', .3), hint = std('#38c49d', .3, 0, { emissive: '#0f9a78', emissiveIntensity: .35 });
  const press = (k, on) => { k.to = on ? 1 : 0; k.mesh.material = k.white ? (on ? hot : k.hint ? hint : ivory) : (on ? hotB : k.hint ? hint : ebony); };
  const guide = (ms) => keys.forEach((k) => { const on = ms.includes(k.m); if (!!k.hint !== on) { k.hint = on; if (!k.to) press(k, false); } });
  return { g, bench, keys, press, guide, hits: keys.map((k) => k.mesh), W, x0,
    names(mode, only) { keys.forEach((k) => { if (k.lab) { k.lab.visible = !!lab[mode] && (!only || only.includes(k.m)); if (lab[mode]) k.lab.material = lab[mode][k.wi]; } }); },
    update(dt) { let busy = false; keys.forEach((k) => { if (Math.abs(k.a - k.to) > .002) { k.a += (k.to - k.a) * Math.min(1, dt * (k.to ? 45 : 22)); busy = true; } else k.a = k.to; k.rotation.x = k.a * (k.white ? .055 : .075); }); return busy; } };
}

/* ═════════ กีตาร์โปร่ง · อูคูเลเล่ (uke = true: สี่สาย คอกว้างและสั้นเทียบกับตัว หย่องต่ำลง ต่อคอที่เฟรต 12) ═════════ */
export function guitar(uke) {
  const SCALE = uke ? 7.26 : 6.45, NUT = uke ? 4.91 : 4.85, SADDLE = NUT - SCALE, fretY = (n) => NUT - SCALE * (1 - 2 ** (-n / 12)), N = uke ? 4 : 6, ALL = Array.from({ length: N }, (_, i) => i), HALF = N / 2;
  const g = new T.Group(), half = [[.45, 1.27], [.95, 1.17], [1.34, .82], [1.45, .35], [1.36, -.15], [1.24, -.62], [1.3, -1.05], [1.58, -1.55], [1.9, -2.1], [2, -2.65], [1.82, -3.2], [1.32, -3.6], [.65, -3.77]];
  const loop = [V(0, 1.28, 0), ...half.map(([x, y]) => V(x, y, 0)), V(0, -3.8, 0), ...half.slice().reverse().map(([x, y]) => V(-x, y, 0))], curve = new T.CatmullRomCurve3(loop, true, 'centripetal');
  const pts = dedupe(curve.getPoints(150).map((p) => P(p.x, p.y))), hy = uke ? -.62 : -.13, hr = .5, circ = (r, y = hy) => { const s = new T.Path(); s.absarc(0, y, r, 0, PI * 2); return s.getPoints(48); };
  const spruce = lacquer('#ffffff', { map: uke ? wood('#a85a2a', '#5e2a10', 110, .55) : wood('#c98540', '#8a4d1c', 150, .38), roughness: .5, clearcoatRoughness: .16 }), maho = lacquer('#ffffff', { map: wood('#7a3a1e', '#3b160a', 70, .6), clearcoatRoughness: .12 }), rose = std('#ffffff', .82, 0, { envMapIntensity: .35, map: wood('#3a2118', '#1a0c08', 60, .7) }), bone = std('#f3ead2', .4), D = 1.06;
  const neckW = lacquer('#6e3a20', { roughness: .5 });
  add(g, slab(shape(pts, [circ(hr)]), .035), spruce, 0, 0, 0); add(g, slab(shape(pts, [inset(pts, .035)]), D), maho, 0, 0, -D); add(g, slab(shape(pts), .04), maho, 0, 0, -D);
  add(g, slab(shape(inset(pts, .05), [circ(hr)]), .02), std('#5b3a22', .9), 0, 0, -.03); add(g, slab(shape(inset(pts, .05)), .02), std('#2a170d', 1), 0, 0, -D + .06);
  [.02, -D + .03].forEach((z) => { const c = new T.CatmullRomCurve3(pts.map((p) => V(p.x, p.y, z)), true); add(g, new T.TubeGeometry(c, 220, .036, 6, true), bone); });
  [[.52, .555, '#1d120d'], [.555, .57, '#efe2c0'], [.57, .66, '#7c2f1c'], [.66, .675, '#efe2c0'], [.675, .71, '#1d120d']].forEach(([a, b, c]) => add(g, new T.RingGeometry(a, b, 72), std(c, .4), 0, hy, .038, 2));
  if (!uke) { const pg = new T.Shape(); pg.moveTo(.594, .294); pg.bezierCurveTo(.75, .38, 1, -.2, 1.13, -.75); pg.bezierCurveTo(1.2, -1.15, .8, -1.32, .5, -1.08); pg.bezierCurveTo(.4, -.98, .36, -.85, .33, -.76); pg.absarc(0, hy, .73, -1.1, .62, false); add(g, slab(pg, .018), lacquer('#ffffff', { map: tex(256, 256, (c) => { c.fillStyle = '#32140c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { c.fillStyle = ['#7a3512', '#150806', '#5a230f'][i % 3]; c.globalAlpha = .4; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 20, 4 + Math.random() * 9, Math.random() * 3, 0, 7); c.fill(); } }, [.8, .8]) }), 0, 0, .036); }
  // หย่อง
  const br = new T.Shape(); br.moveTo(-.82, -.08); br.bezierCurveTo(-.6, -.1, -.5, -.2, -.36, -.2); br.lineTo(.36, -.2); br.bezierCurveTo(.5, -.2, .6, -.1, .82, -.08); br.lineTo(.82, .09); br.bezierCurveTo(.6, .1, .5, .15, .36, .15); br.lineTo(-.36, .15); br.bezierCurveTo(-.5, .15, -.6, .1, -.82, .09); br.closePath();
  add(g, slab(br, .1, .025), rose, 0, SADDLE - .02, .035); add(g, rbox(uke ? .82 : .74, .035, .12, .012), bone, 0, SADDLE, .16);
  const sx = (i, y) => { const k = (NUT - y) / SCALE; return uke ? (i - 1.5) * (.165 + .045 * k) : (i - 2.5) * (.074 + .034 * k); };
  // คอ ฟิงเกอร์บอร์ด เฟรต
  const LAST = uke ? 15 : 20, end = fretY(LAST) - .05, fw = (y) => (uke ? .31 : .216) + .062 * (NUT - y) / 4.42; add(g, slab(shape([P(-fw(end), end), P(fw(end), end), P(fw(NUT), NUT), P(-fw(NUT), NUT)]), .065, .01), rose, 0, 0, .036);
  add(g, new T.CylinderGeometry(fw(NUT) * .985, fw(1.2) * .985, NUT - 1.2, 24, 1, false, PI / 2, PI).scale(1, 1, .82), neckW, 0, (NUT + 1.2) / 2, .04);
  add(g, slab((() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.62, 0); s.bezierCurveTo(.5, .16, .24, .2, .16, .72); s.lineTo(0, .72); s.closePath(); return s; })(), .42, .05).translate(0, 0, -.21).rotateY(PI / 2).translate(0, 1.24, -.05).scale(1, 1, 1.2), neckW);
  const fg = []; for (let i = 1; i <= LAST; i++) fg.push(rod(V(-fw(fretY(i)) + .005, fretY(i), .104), V(fw(fretY(i)) - .005, fretY(i), .104), .012, 8)); add(g, mergeGeometries(fg), chrome);
  const dot = (x, n) => add(g, new T.CircleGeometry(.032, 20), bone, x, (fretY(n) + fretY(n - 1)) / 2, .1025, 2); (uke ? [3, 5, 7, 10, 15] : [3, 5, 7, 9, 15, 17]).forEach((n) => dot(0, n)); dot(-.11, 12); dot(.11, 12);
  add(g, rbox(uke ? .63 : .44, .05, .13, .012), bone, 0, NUT + .015, .085);
  // หัวกีตาร์กับลูกบิด
  const hd = new T.Group(); hd.position.set(0, NUT + .03, .02); hd.rotation.x = -.24; if (uke) hd.scale.set(1.45, .82, 1.1); g.add(hd);
  const hs = new T.Shape(); hs.moveTo(-.22, -.05); hs.lineTo(.22, -.05); hs.bezierCurveTo(.24, .15, .37, .16, .36, .34); hs.lineTo(.33, 1.68); hs.bezierCurveTo(.3, 1.86, .12, 1.78, 0, 1.9); hs.bezierCurveTo(-.12, 1.78, -.3, 1.86, -.33, 1.68); hs.lineTo(-.36, .34); hs.bezierCurveTo(-.37, .16, -.24, .15, -.22, -.05);
  add(hd, slab(hs, .15, .02), neckW, 0, 0, -.12); add(hd, slab(hs, .025), rose, 0, 0, .03);
  const lt = tex(256, 128, (c) => { c.font = 'italic 600 74px Georgia,serif'; c.fillStyle = '#ecdcae'; c.textAlign = 'center'; c.fillText('Tanot', 128, 86); }); add(hd, new T.PlaneGeometry(.42, .21), new T.MeshBasicMaterial({ map: lt, transparent: true }), 0, 1.55, .058, 0).scale.x = uke ? .57 : 1;
  const post = []; for (let i = 0; i < N; i++) { const s = i < HALF ? -1 : 1, row = i < HALF ? i : N - 1 - i, y = .42 + row * (uke ? .66 : .44), x = s * .19; post.push(V(x, y, .13)); add(hd, cyl(.035, .2).rotateX(PI / 2), chrome, x, y, .1); add(hd, cyl(.07, .03).rotateX(PI / 2), chrome, x, y, .06); add(hd, rbox(.3, .2, .1, .03), chrome, s * .22, y, -.16); add(hd, rod(V(s * .3, y, -.13), V(s * .52, y, -.13), .02), chrome); add(hd, new T.SphereGeometry(.1, 16, 12).scale(.95, 1.15, .42), chrome, s * .57, y, -.13); }
  hd.updateMatrix(); post.forEach((p) => p.applyMatrix4(hd.matrix));
  // สาย
  const pin = []; const strings = (uke ? [.013, .017, .015, .012] : [.021, .0175, .014, .0105, .0075, .006]).map((r, i) => {
    const a = V(sx(i, SADDLE), SADDLE, .225), b = V(sx(i, NUT), NUT, .155), wound = !uke && i < 4, u = { value: 0 }, mat = uke ? std('#f2ead8', .35) : std(wound ? '#d2a263' : '#e8ebee', .28, 1);
    mat.onBeforeCompile = (s) => { s.uniforms.amp = u; s.vertexShader = 'uniform float amp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x += amp * sin(3.14159 * (position.y / ${SCALE.toFixed(2)} + .5));`); }; mat.customProgramCacheKey = () => 'str' + uke;
    const d = b.clone().sub(a), m = add(g, cyl(r, SCALE, r, 8).translate(0, 0, 0), mat); m.geometry.dispose(); m.geometry = new T.CylinderGeometry(r, r, SCALE, 8, 40); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); m.scale.y = d.length() / SCALE; m.receiveShadow = false;
    add(g, rod(b, post[i], r, 6), mat); const e = V(a.x, SADDLE - .13, .13); add(g, rod(a, e, r, 6), mat); pin.push(new T.SphereGeometry(.03, 10, 8).translate(e.x, e.y, .145));
    return { u, t: 9, x: (y) => sx(i, y), i };
  }); add(g, mergeGeometries(pin), bone);
  // จุดกดคอร์ด
  const dots = ALL.map((i) => { const m = add(g, new T.SphereGeometry(uke ? .068 : .046, 20, 14).scale(1, 1, .6), std('#6ff0c4', .35), 0, 0, .17); m.visible = false; return m; });
  // ขาตั้ง
  const st = new T.Group(); g.add(st); [[-1.5, 1.2], [1.5, 1.2], [0, -2.4]].forEach(([x, z]) => { add(st, rod(V(0, -2.6, -1.5), V(x * 1.1, -4.15, z - .8), .07), dark); add(st, new T.SphereGeometry(.11, 12, 10), rubber, x * 1.1, -4.14, z - .8); });
  add(st, rod(V(0, -2.6, -1.5), V(0, 1.7, -1.4), .07), dark); add(st, rod(V(0, 1.7, -1.4), V(0, 3, -.7), .07), dark); add(st, rod(V(-.95, -3.55, -1.35), V(.95, -3.55, -1.35), .06), dark); [-.95, .95].forEach((x) => { add(st, rod(V(x, -3.8, -1.35), V(x, -3.86, .2), .08), rubber); add(st, rod(V(x, -3.86, .2), V(x, -3.5, .26), .08), rubber); }); add(st, rod(V(0, -3.55, -1.35), V(0, -3.1, -1.4), .07), dark);
  add(st, rod(V(-.34, 3, -.45), V(.34, 3, -.45), .07), rubber); [-.34, .34].forEach((x) => add(st, rod(V(x, 3, -.45), V(x, 3, .12), .07), rubber)); add(st, rod(V(0, 3, -.7), V(0, 3, -.45), .06), dark);
  g.position.y = 4.3; g.rotation.x = 0;
  return { g, strings, stand: st, sx, plane: .19, NUT, SADDLE, fretY, N,
    chord(f) { dots.forEach((d, i) => { d.visible = !!f && f[i] > 0; if (d.visible) { const y = fretY(f[i]) + (fretY(f[i] - 1) - fretY(f[i])) * .4; d.position.set(sx(i, y), y, .17); } }); },
    pluck(i) { strings[i].t = 0; },
    update(dt) { let busy = false; strings.forEach((s) => { if (s.t < 1.6) { s.t += dt; s.u.value = .03 * Math.exp(-s.t * 2.6) * Math.cos(s.t * (95 + s.i * 9)); busy = true; } else s.u.value = 0; }); return busy; } };
}

/* ═════════ กลองชุด ═════════ */
export function drums() {
  const g = new T.Group(), parts = {}, hits = [], wrap = lacquer('#ffffff', { map: tex(512, 512, (c) => { c.fillStyle = '#a81e22'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { c.fillStyle = ['#ff6a55', '#6d0d12', '#ffb09a', '#d2302f'][i & 3]; c.globalAlpha = .25 + Math.random() * .5; c.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6); } }, [3, 1]) }), skin = std('#f4f1ea', .7), clear = std('#1a1b1d', .4);
  function mark(o, id) { o.traverse((m) => { if (m.isMesh) { m.userData.d = id; hits.push(m); } }); }
  function drum(id, r, h, lugs, front) {
    const p = new T.Group(), b = new T.Group(); p.add(b); g.add(p); add(b, cyl(r, h, r, 64, true), wrap); add(b, cyl(r * .985, h, r * .985, 48, true), new T.MeshStandardMaterial({ color: '#c79b6a', side: T.BackSide }));
    const hoop = lathe([[r * .97, -.13], [r + .13, -.13], [r + .13, -.08], [r + .07, -.06], [r + .07, .08], [r + .11, .13], [r + .03, .15], [r + .01, .02], [r * .97, 0]], 64), hm = front ? wrap : chrome; add(b, hoop, hm, 0, h / 2, 0); add(b, hoop.clone().scale(1, 1, 1).rotateX(PI), hm, 0, -h / 2, 0);
    const head = add(b, new T.CircleGeometry(r * .985, 64).rotateX(-PI / 2), skin, 0, h / 2 + .03, 0); add(b, new T.CircleGeometry(r, 48).rotateX(PI / 2), front || skin, 0, -h / 2 - .02, 0);
    const lg = [], rd = []; for (let i = 0; i < lugs; i++) { const a = (i + .5) / lugs * PI * 2, x = Math.cos(a), z = Math.sin(a), R = r + .1; (h > 1.6 ? [h * .27, -h * .27] : [0]).forEach((y) => lg.push(rbox(.17, h > 1.6 ? .5 : .75, .2, .05).rotateY(-a + PI / 2).translate(x * (r + .07), y, z * (r + .07)))); rd.push(cyl(.028, h + .25, .028, 6).translate(x * R, 0, z * R)); [1, -1].forEach((s) => rd.push(cyl(.055, .12, .055, 6).translate(x * R, s * (h / 2 + .16), z * R))); }
    add(b, mergeGeometries(lg), chrome); add(b, mergeGeometries(rd), chrome); mark(p, id); parts[id] = { p, b, head, t: 9, kind: 'drum' }; return p;
  }
  const ctex = tex(256, 1024, (c) => { c.fillStyle = '#d3a03f'; c.fillRect(0, 0, 256, 1024); for (let y = 0; y < 1024; y += 2) { c.globalAlpha = .1 + Math.random() * .3; c.fillStyle = Math.random() > .5 ? '#f6d27c' : '#8a5e1b'; c.fillRect(0, y, 256, 1.2 + Math.random()); } }), bronze = std('#ffffff', .3, 1, { map: ctex, side: T.DoubleSide });
  const cymGeo = (r, k = 1) => lathe([[.03, .3 * k], [r * .07, .29 * k], [r * .13, .23 * k], [r * .17, .16 * k], [r * .2, .13 * k], [r * .5, .085 * k], [r * .8, .035 * k], [r, 0]], 72);
  function cymbal(id, r, x, y, z, tx, tz) { const p = new T.Group(), b = new T.Group(); p.position.set(x, y, z); p.rotation.set(tx, 0, tz); p.add(b); g.add(p); add(b, cymGeo(r), bronze); add(b, cyl(.12, .1), std('#7d2230', 1), 0, .36, 0); add(b, cyl(.05, .3), chrome, 0, .45, 0); add(b, rbox(.3, .1, .06, .02), chrome, 0, .55, 0); mark(p, id); parts[id] = { p, b, t: 9, kind: 'cym' }; return p; }
  const tripod = (x, z, top, spread = 1.7) => { add(g, rod(V(x, .5, z), V(x, top * .55, z), .1, 14), chrome); add(g, rod(V(x, top * .5, z), V(x, top, z), .065, 12), chrome); add(g, cyl(.15, .35), chrome, x, top * .55, z); add(g, rbox(.34, .14, .1, .03), chrome, x + .2, top * .55, z); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + .5, fx = x + Math.cos(a) * spread, fz = z + Math.sin(a) * spread; [-.05, .05].forEach((o) => add(g, rod(V(x - Math.sin(a) * o, 2.1, z + Math.cos(a) * o), V(fx - Math.sin(a) * o, .1, fz + Math.cos(a) * o), .035), chrome)); add(g, rod(V(x, .7, z), V(x + Math.cos(a) * spread * .55, .95, z + Math.sin(a) * spread * .55), .03), chrome); add(g, new T.SphereGeometry(.13, 12, 8), rubber, fx, .12, fz); } };
  // กระเดื่อง
  const logo = std('#ffffff', .6, 0, { map: tex(1024, 1024, (c) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, 1024, 1024); c.strokeStyle = '#a81e22'; c.lineWidth = 10; c.beginPath(); c.arc(512, 512, 440, 0, 7); c.stroke(); c.fillStyle = '#23211f'; c.textAlign = 'center'; c.font = 'italic 700 220px Georgia,serif'; c.fillText('Tanot', 512, 580); }) }); logo.map.center.set(.5, .5); logo.map.rotation = PI;
  const k = drum('kick', 2.8, 4, 8, logo); k.rotation.x = PI / 2; k.position.set(0, 2.96, -2.2); // หน้าโลโก้หันหาคนดู (−z)
  [-1, 1].forEach((s) => { add(g, rod(V(s * 2.3, 1.6, -3), V(s * 3.4, .1, -3.9), .07), chrome); add(g, new T.SphereGeometry(.12, 12, 8), rubber, s * 3.4, .12, -3.9); });
  const ped = new T.Group(); g.add(ped); add(ped, rbox(.95, .08, 2.6, .03), chrome, 0, .1, 1.35); const plate = add(ped, rbox(.85, .1, 2.3, .04), dark, 0, .55, 1.45); plate.rotation.x = .3; for (let i = 0; i < 6; i++) add(plate, rbox(.6, .03, .1, .01), chrome, 0, .06, -.85 + i * .33);
  [-.5, .5].forEach((x) => add(ped, rod(V(x, .1, .35), V(x, 1.7, .3), .07), chrome)); add(ped, rod(V(-.55, 1.7, .3), V(.55, 1.7, .3), .06), chrome); add(ped, rod(V(0, 1.7, .3), V(0, 1, .42), .06), chrome); const beat = new T.Group(); beat.position.set(0, 1.7, .3); ped.add(beat); add(beat, rod(V(0, 0, 0), V(0, 1.5, 0), .04), chrome); add(beat, cyl(.24, .34).rotateX(PI / 2), std('#e9e2d0', 1), 0, 1.55, 0); mark(ped, 'kick'); beat.rotation.x = .45;
  // กลอง
  const sn = drum('snare', 1.78, 1.4, 10); sn.position.set(-2.1, 5.7, 1.7); sn.rotation.set(.08, 0, -.05); sn.children[0].children[0].material = chrome; tripod(-2.1, 1.7, 4.3, 1.5); for (let i = 0; i < 3; i++) { const a = i * 2.094; add(g, rod(V(-2.1, 4.1, 1.7), V(-2.1 + Math.cos(a) * 1.75, 4.95, 1.7 + Math.sin(a) * 1.75), .05), chrome); }
  const t1 = drum('tom1', 1.27, 1.9, 6), t2 = drum('tom2', 1.52, 2.1, 6); t1.position.set(-1.5, 7.5, -1.7); t1.rotation.set(.34, 0, -.1); t2.position.set(1.62, 7.4, -1.7); t2.rotation.set(.34, 0, .1);
  add(g, rod(V(0, 5.6, -2.1), V(0, 7.3, -2.1), .13, 16), chrome); [[-1], [1]].forEach(([s]) => add(g, rod(V(0, 7.1, -2.1), V(s * .55, 7.35, -1.9), .09), chrome)); add(g, cyl(.32, .16), chrome, 0, 5.78, -2.1);
  const fl = drum('floor', 2, 3.6, 8); fl.position.set(3.55, 3.9, 1.3); fl.rotation.set(.04, 0, .04); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, x = 3.55 + Math.cos(a) * 2.2, z = 1.3 + Math.sin(a) * 2.2; add(g, rod(V(x, .12, z), V(x, 4.6, z), .06), chrome); add(g, new T.SphereGeometry(.14, 12, 8), rubber, x, .13, z); add(g, rbox(.24, .4, .24, .05), chrome, x, 4, z); }
  // ฉาบ
  const hh = cymbal('hihat', 1.78, -5, 8, .7, .02, 0); const lowc = add(hh, cymGeo(1.78).rotateX(PI), bronze, 0, -.1, 0); mark(lowc, 'hihat'); tripod(-5, .7, 8.9, 1.5); add(g, rbox(.75, .1, 2, .04), chrome, -5, .35, 2).rotation.x = .12;
  cymbal('crash', 2.05, -4, 10.6, -2.6, .3, -.16); tripod(-4, -2.6, 10.9, 2); cymbal('ride', 2.55, 4.7, 9.5, -2, .26, .2); tripod(4.7, -2, 9.8, 2);
  // เก้าอี้
  const th = new T.Group(); th.position.set(0, 0, 5.6); g.add(th); add(th, lathe([[0, 4.6], [1.5, 4.6], [1.7, 4.75], [1.72, 5.05], [1.5, 5.25], [0, 5.3]], 40), std('#1b1b1d', .55)); add(th, cyl(.13, 4), chrome, 0, 2.6, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; add(th, rod(V(0, 2.2, 0), V(Math.cos(a) * 2, .1, Math.sin(a) * 2), .06), chrome); add(th, new T.SphereGeometry(.14, 12, 8), rubber, Math.cos(a) * 2, .13, Math.sin(a) * 2); }
  // ไม้กลอง
  const sg = lathe([[0, 0], [.05, .02], [.065, .1], [.04, .2], [.05, .6], [.075, 1.4], [.075, 4], [0, 4.05]], 14).rotateX(PI / 2), sm = std('#e0b679', .5), sticks = [0, 1].map(() => { const o = new T.Group(), i = new T.Group(); o.add(i); add(i, sg, sm); o.visible = false; o.i = i; o.t = 9; g.add(o); return o; }); let turn = 0;
  // ไฟนำ: แผ่นสว่างบนหน้ากลอง/ฉาบ ไม่รับการแตะ
  const glow = new T.MeshBasicMaterial({ color: '#6ff0c4', transparent: true, opacity: .72, depthWrite: false, toneMapped: false, side: T.DoubleSide });
  for (const id in parts) { const q = parts[id], r = { kick: 2.7, snare: 1.7, tom1: 1.2, tom2: 1.45, floor: 1.92, hihat: 1.78, crash: 2.05, ride: 2.55 }[id]; q.glow = add(q.b, new T.RingGeometry(q.kind === 'cym' ? r * .3 : 0, r, 56).rotateX(-PI / 2), glow, 0, q.kind === 'cym' ? .2 : q.head.position.y + .05, 0); q.glow.visible = q.glow.castShadow = q.glow.receiveShadow = false; }
  return { g, throne: th, parts, hits, guide(ids) { for (const id in parts) parts[id].glow.visible = ids.includes(id); },
    hit(id, at) { const q = parts[id]; q.t = 0; if (id === 'kick') return; const s = sticks[turn ^= 1], p = at ? g.worldToLocal(at.clone()) : q.p.localToWorld(V(0, q.kind === 'drum' ? q.p.userData.h || 0 : .1, 0)); if (!at) { const c = q.head || q.b; c.getWorldPosition(p); g.worldToLocal(p); if (q.kind === 'cym') p.add(V(0, .12, 1)); } s.position.copy(p); s.rotation.y = (turn ? .45 : -.45) - p.x * .06; s.t = 0; s.visible = true; },
    update(dt) {
      let busy = false; for (const id in parts) { const q = parts[id]; if (q.t < (q.kind === 'cym' ? 2.2 : .4)) { q.t += dt; busy = true; const e = Math.exp(-q.t * (q.kind === 'cym' ? 1.9 : 16)); if (q.kind === 'cym') { const k = id === 'hihat' ? .035 : .15; q.b.rotation.x = k * e * Math.sin(q.t * 13); q.b.rotation.z = k * .6 * e * Math.sin(q.t * 11 + 1); } else { q.b.position.y = -.09 * e * Math.sin(Math.min(1, q.t * 40) * PI / 2); } if (id === 'kick') beat.rotation.x = .45 - .75 * Math.exp(-q.t * 12) * Math.min(1, q.t * 60); } else { q.b.rotation.set(0, 0, 0); q.b.position.y = 0; if (id === 'kick') beat.rotation.x = .45; } }
      sticks.forEach((s) => { if (s.t < .45) { s.t += dt; busy = true; const k = Math.min(1, s.t / .3); s.i.rotation.x = -(1 - (1 - k) ** 2) * .75 - .12; } else s.visible = false; });
      return busy;
    } };
}

/* ═════════ เครื่องไทย ═════════ */
const THAI = 'ดรมฟซลท', gilt = std('#d8a646', .32, .85), teak = () => new T.MeshPhysicalMaterial({ color: '#ffffff', map: wood('#6b2f18', '#2c0f07', 70, .5), roughness: .5, clearcoat: .25, clearcoatRoughness: .35 });
const glowMat = (o) => new T.MeshBasicMaterial({ color: '#6ff0c4', transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: T.DoubleSide });
const tag = (g, w, x, y, z, tilt = -PI / 2, h = w) => { const m = add(g, new T.PlaneGeometry(w, h).rotateX(tilt), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), x, y, z, 0); m.visible = false; return m; };
const labels = new Map(); // ป้ายใช้ร่วมกัน ไม่สร้างภาพใหม่ทุกครั้งที่เปลี่ยนขั้น
const chip = (txt, size) => tex(192, 128, (g) => { g.fillStyle = 'rgba(34,14,6,.86)'; g.beginPath(); g.roundRect(6, 18, 180, 92, 30); g.fill(); g.font = `600 ${size}px "IBM Plex Sans Thai",sans-serif`; g.fillStyle = '#fff0cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 96, 70); });
function setTag(m, txt, color, size) { m.visible = !!txt; if (!txt) return; const k = txt + color; if (!labels.has(k)) labels.set(k, color ? label(txt, color, size) : chip(txt, size)); if (m.material.map === labels.get(k)) return; m.material.map = labels.get(k); m.material.needsUpdate = true; }
const tagOf = (m, mode, only) => (!only || only.includes(m) ? noteName(m, mode) : ''); // only = เฉพาะเสียงเหล่านี้ (ในด่าน: ตัวที่ต้องเล่นกับตัวถัดไป)

/* ไม้ตี 2 มือ: ซ้ายตีเสียงต่ำ · hit(จุดที่หัวไม้แตะ, มือ) */
function mallets(g, head, mat, len) {
  const sticks = [0, 1].map(() => { const o = new T.Group(), i = new T.Group(); o.add(i); add(i, head, mat, 0, .3, 0); add(i, rod(V(0, .3, 0), V(0, .3 + len * .115, len), .05), std('#d9b06a', .5)); o.visible = false; o.i = i; o.t = 9; g.add(o); return o; }); let hand = 0;
  return { hit(x, y, z, h) { hand = h === undefined ? hand ^ 1 : h; const s = sticks[hand]; s.position.set(x, y, z); s.rotation.y = hand ? .16 : -.16; s.t = 0; s.visible = true; },
    update(dt) { let on = false; sticks.forEach((s) => { if (s.t < .4) { s.t += dt; on = true; s.i.rotation.x = -(1 - (1 - Math.min(1, s.t / .22)) ** 2) * .3; } else s.visible = false; }); return on; } };
}
const noteName = (m, mode) => { const k = (m + 3) % 7; return mode ? (mode === 'th' ? THAI[k] : mode === 'en' ? CD[k] : RO[k]) : ''; }; // m = เลขเสียงของ music-thai.js

/* ระนาดเอก 22 ลูก: ลูกที่ 1 เสียงต่ำสุดอยู่ซ้าย ยาวกว่า ผืนโค้งขึ้นที่ปลาย */
export function ranat() {
  const g = new T.Group(), N = 22, GAP = .56, wd = teak(), up = (x) => 4.15 + .024 * x * x, low = (x) => 1.85 + .047 * x * x, bars = [], hits = [], E = 6.55;
  const line = (f, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return P(x, f(x)); });
  const side = shape([...line((x) => up(x) - .1, -E, E), ...line(low, E, -E)]);
  [-1.62, 1.48].forEach((z) => add(g, slab(side, .14, .03), wd, 0, 0, z));
  const bottom = line(low, -E, E), sheet = [...bottom, ...bottom.slice().reverse().map((p) => P(p.x, p.y + .14))]; add(g, slab(shape(sheet), 3).translate(0, 0, -1.5), wd);
  const strip = (f, z, r) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(line(f, -E, E, 16).map((p) => V(p.x, p.y, z))), 60, r, 6), gilt); [-1.66, 1.66].forEach((z) => { strip((x) => up(x) - .1, z, .045); strip((x) => low(x) + .02, z, .055); });
  // โขน (แผ่นปิดหัวท้าย) กับลายทองกลางราง
  [-1, 1].forEach((s) => { const e = new T.Shape(); e.moveTo(-1.72, 0); e.lineTo(1.72, 0); e.lineTo(1.8, 1.5); e.bezierCurveTo(1.7, 1.95, .7, 1.9, 0, 2.25); e.bezierCurveTo(-.7, 1.9, -1.7, 1.95, -1.8, 1.5); e.closePath(); const m = add(g, slab(e, .18, .04).rotateY(PI / 2), wd, s > 0 ? E - .04 : -E - .14, 3.6, 0); m.rotation.z = -s * .12; add(m, new T.TubeGeometry(new T.CatmullRomCurve3(e.getPoints(14).map((p) => V(s > 0 ? .19 : -.01, p.y, -p.x))), 70, .04, 6), gilt); });
  add(g, new T.CircleGeometry(.62, 4), gilt, 0, 3, 1.66); add(g, new T.CircleGeometry(.4, 4), wd, 0, 3, 1.67); [-1, 1].forEach((s) => { add(g, new T.CircleGeometry(.3, 4), gilt, s * 1.5, 3.05, 1.66); add(g, new T.CircleGeometry(.2, 4), gilt, s * 2.6, 3.2, 1.66); });
  // เท้า
  [[4.4, .3, 3, .15], [3.5, .3, 2.5, .45], [2.5, .8, 1.8, 1], [3.3, .26, 2.3, 1.5], [4, .26, 2.7, 1.76]].forEach(([w, h, d, y]) => add(g, rbox(w, h, d, .07), wd, 0, y, 0)); [[4.44, 3.04, .3], [3.34, 2.34, 1.64], [4.04, 2.74, 1.88]].forEach(([w, d, y]) => add(g, rbox(w, .05, d, .02), gilt, 0, y, 0));
  // ลูกระนาด
  const wm = wood('#8a4a22', '#4a2009', 60, .55), rope = std('#efe2c0', .95), glow = glowMat(.8); [-.95, .95].forEach((z) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(line((x) => up(x) + .1, -6.4, 6.4, 20).map((p) => V(p.x, p.y, z))), 80, .035, 6), rope));
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * GAP, L = 3.75 - i * .042, b = new T.Group(); b.position.set(x, up(x) + .12, 0); b.rotation.z = Math.atan(.048 * x); g.add(b);
    const m = add(b, rbox(.48, .2, L, .07), new T.MeshPhysicalMaterial({ map: wm, color: i % 2 ? '#ffffff' : '#f3dfce', roughness: .38, clearcoat: .5, clearcoatRoughness: .3 })); [-.95, .95].forEach((z) => add(b, cyl(.05, .02, .05, 8), rope, 0, .1, z));
    const lit = add(b, new T.PlaneGeometry(.46, L * .97).rotateX(-PI / 2), glow, 0, .108, 0, 0); lit.visible = false; m.userData.m = i + 1; hits.push(m); bars.push({ b, y: b.position.y, m, lit, L, t: 9, tag: tag(b, .5, 0, .115, L / 2 - .32) });
  }
  const head = lathe([[0, -.16], [.24, -.16], [.3, -.08], [.3, .08], [.24, .16], [0, .16]], 24).rotateX(PI / 2), sticks = mallets(g, head, std('#1b1512', .7), 3.9); let left = 0;
  return { g, bars, hits, stand: new T.Group(),
    /** ตีลูก m · hand2 = มือที่ใช้ (0 ซ้าย 1 ขวา ไม่ส่ง = สลับมือ) */
    strike(m, hand2) { const q = bars[m - 1]; q.t = 0; sticks.hit(q.b.position.x, q.y + .1, .5, hand2); left = 1; },
    guide(ms) { bars.forEach((q, i) => { q.lit.visible = ms.includes(i + 1); }); },
    spot: (m) => bars[m - 1].b, names(mode, only) { bars.forEach((q, i) => { setTag(q.tag, tagOf(i + 1, mode, only), '#fff0cf', mode === 'do' ? 54 : 84); }); },
    update(dt) {
      if (!left) return false; left = 0; bars.forEach((q) => { if (q.t > .3) { q.b.position.y = q.y; return; } q.t += dt; left = 1; q.b.position.y = q.y - .07 * Math.exp(-q.t * 16) * Math.cos(q.t * 60); });
      if (sticks.update(dt)) left = 1; return !!left;
    } };
}

/* ฆ้องวงใหญ่ 16 ลูก: คนตีนั่งกลางวง หันหน้าไปทาง -z · ลูกทวน (เสียงต่ำ) อยู่ซ้ายมือด้านหลัง ไล่ไปขวาจนถึงลูกยอด */
export function khong() {
  const g = new T.Group(), N = 16, LO = 6, A = 2.62, RX = 5.1, RZ = 4.5, TOP = 1.75, bars = [], hits = [], glow = glowMat(.62), rope = std('#e9dcc0', .9), wd = teak(), cane = std('#c08a4a', .55), bronze = std('#b98a3c', .3, 1), boss = std('#e2b95e', .2, 1);
  const on = (a, k, y) => V(Math.sin(a) * RX * k, y, -Math.cos(a) * RZ * k), ring = (k, y, r, mat) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => on(-A - .16 + (A * 2 + .32) * i / 59, k, y))), 160, r, 8), mat);
  ring(.83, TOP, .1, cane); ring(1.17, TOP, .1, cane); ring(.86, .42, .09, cane); ring(1.14, .42, .09, cane); ring(1.17, 1.1, .05, cane);
  const legs = []; for (let i = 0; i <= N; i++) { const a = -A - .16 + (A * 2 + .32) * i / N; for (const k of [.83, 1.17]) legs.push(rod(on(a, k + (k < 1 ? .03 : -.03), .3), on(a, k, TOP), .085, 8)); legs.push(rod(on(a, .84, .42), on(a, 1.16, .42), .06, 6)); } add(g, mergeGeometries(legs), wd);
  [-1, 1].forEach((s) => { const a = s * (A + .2), m = add(g, rbox(2.1, 1.9, .16, .08), wd); m.position.copy(on(a, 1, 1.12)); m.rotation.y = -a + PI / 2; add(m, new T.CircleGeometry(.42, 4), gilt, 0, 0, .1); add(m, new T.CircleGeometry(.42, 4).rotateY(PI), gilt, 0, 0, -.1); });
  for (let i = 0; i < N; i++) {
    const a = -A + A * 2 * i / (N - 1), R = .8 - i * .014, b = new T.Group(); b.position.copy(on(a, 1, TOP + .06)); b.rotation.set(-Math.cos(a) * -.12, 0, Math.sin(a) * .12); g.add(b);
    const m = add(b, lathe([[0, .3], [.13, .29], [.21, .23], [.25, .1], [.32, .07], [R * .86, .06], [R * .97, 0], [R, -.12], [R * .95, -.42], [R * .9, -.42], [R * .93, -.12], [0, 0]], 48), bronze); add(b, new T.SphereGeometry(.2, 24, 12, 0, PI * 2, 0, PI / 2).scale(1, .55, 1), boss, 0, .2, 0); m.userData.m = LO + i; hits.push(m);
    const cord = []; for (const [p, q] of [[-.62, .84], [.62, .84], [-.62, 1.16], [.62, 1.16]]) { const from = V(p * R, -.02, 0).applyAxisAngle(V(0, 1, 0), -a).add(b.position), to = on(a + p * .16, q, TOP + .04); from.lerp(to, .12); cord.push(rod(from, to, .025, 5)); } add(g, mergeGeometries(cord), rope);
    const lit = add(b, new T.RingGeometry(.27, R * .94, 48).rotateX(-PI / 2), glow, 0, .09, 0, 0); lit.visible = false; bars.push({ b, y: b.position.y, lit, t: 9, R, tag: tag(b, .98, 0, .125, R * .6, -PI / 2, .65) });
  }
  const sticks = mallets(g, new T.CylinderGeometry(.34, .34, .13, 28).rotateX(PI / 2), std('#5b3a22', .85), 3.1); let left = 0; const at = (m) => bars[m - LO];
  return { g, hits, stand: new T.Group(), spot: (m) => at(m).b,
    /** จุดที่กล้องต้องเห็นตอนเล่น */
    frame: () => { const w = RX + .95, d = RZ + .9; return [V(-w, TOP, 0), V(w, TOP, 0), V(-w * .6, TOP, -d * .86), V(w * .6, TOP, -d * .86), V(0, TOP, -d), V(-w * .62, TOP, d * .86), V(w * .62, TOP, d * .86)]; },
    strike(m, hand) { const q = at(m); q.t = 0; sticks.hit(q.b.position.x, q.y + .28, q.b.position.z, hand); left = 1; },
    guide(ms) { bars.forEach((q, i) => { q.lit.visible = ms.includes(LO + i); }); }, names(mode, only) { bars.forEach((q, i) => setTag(q.tag, tagOf(LO + i, mode, only), '', mode === 'do' ? 62 : 84)); },
    update(dt) { if (!left) return false; left = 0; bars.forEach((q) => { if (q.t > .5) { q.b.position.y = q.y; return; } q.t += dt; left = 1; q.b.position.y = q.y - .08 * Math.exp(-q.t * 8) * Math.cos(q.t * 34); }); if (sticks.update(dt)) left = 1; return !!left; } };
}

/* ขิม 7 หย่อง: สายพาดหย่องสองแถว ตีได้สามแถว (ขวา กลาง ซ้าย) แถวละ 7 เสียง สายใกล้ตัวเสียงต่ำสุด · rows = เสียงแรกของแต่ละแถว */
export function khim(rows, best) {
  const g = new T.Group(), N = 7, GAP = 1.02, H1 = 1.55, LB = -1.35, RB = 3.35, wd = lacquer('#4a1511'), top = std('#ffffff', .55, 0, { map: wood('#d9ab6a', '#a8743a', 80, .45) }), steel = std('#e8d49a', .25, 1), glow = glowMat(.6), keys = [], hits = [];
  const half = (z) => 5.05 + z * .2, body = (k, d) => shape([P(-half(d) - k, -d - k), P(half(d) + k, -d - k), P(half(-d) + k, d + k), P(-half(-d) - k, d + k)]), D = 4.3;
  add(g, flat(body(.35, D), .95, .1), wd, 0, .5, 0); add(g, flat(body(.02, D), .06, .02), top, 0, 1.43, 0); const rim = body(.37, D).getPoints(); [1.36, .62].forEach((y) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(rim.slice(0, 4).flatMap((p, i, a) => { const q = a[(i + 1) % 4]; return Array.from({ length: 12 }, (_, k) => V(p.x + (q.x - p.x) * k / 12, y, -p.y - (q.y - p.y) * k / 12)); }), true), 200, .035, 6), gilt));
  [[-3.9, 3.4], [3.9, 3.4], [-3.2, -3.4], [3.2, -3.4]].forEach(([x, z]) => add(g, rbox(.6, .5, .6, .1), wd, x, .27, z));
  [.95, .95].forEach((x, i) => { const z = i ? 1.7 : -1.9; add(g, new T.CircleGeometry(.46, 40).rotateX(-PI / 2), dark, x, 1.498, z, 0); add(g, new T.TorusGeometry(.48, .05, 8, 48).rotateX(PI / 2), gilt, x, 1.5, z); });
  // แถบหมุดสองข้าง + หย่อง + สาย (เสียงละ 3 เส้น)
  const wire = [], pin = [], foot = [], cap = [];
  for (const s of [-1, 1]) { const q = add(g, rbox(.5, .2, D * 2 - .1, .06), wd, s * (half(0) - .42), 1.55, 0); q.rotation.y = s * Math.atan(.2); }
  const course = (z, bx, y) => { const e = half(z) - .5; for (const d of [-.075, 0, .075]) { wire.push(rod(V(-e, H1 + .12, z + d), V(bx, y, z + d), .019, 4), rod(V(bx, y, z + d), V(e, H1 + .12, z + d), .019, 4)); for (const s of [-1, 1]) pin.push(cyl(.028, .24, .028, 6).translate(s * (e + .1 + (d ? .1 : 0)), H1 + .16, z + d)); } foot.push(rbox(.34, y - 1.62, .5, .06).translate(bx, 1.48 + (y - 1.62) / 2, z), rbox(.2, .14, .42, .04).translate(bx, y - .11, z)); cap.push(cyl(.035, .36, .035, 8).rotateX(PI / 2).translate(bx, y - .03, z)); };
  for (let i = 0; i < N; i++) { course(3.36 - i * GAP, RB, 2.12); course(2.85 - i * GAP, LB, 2.2); }
  add(g, mergeGeometries(wire), steel, 0, 0, 0, 1); add(g, mergeGeometries(pin), brass); add(g, mergeGeometries(foot), std('#f0e2c4', .5)); add(g, mergeGeometries(cap), brass);
  // พื้นที่แตะ 21 ช่อง: ขวา = ซ้ายของหย่องขวา · กลาง = ขวาของหย่องซ้าย · ซ้าย = ซ้ายของหย่องซ้าย
  rows.forEach((lo, c) => { for (let i = 0; i < N; i++) {
    const z = (c ? 2.85 : 3.36) - i * GAP, x0 = [1.05, LB + .22, -half(z) + .75][c], x1 = [RB - .22, .95, LB - .22][c], w = x1 - x0, b = new T.Group(), m = lo + i; b.position.set((x0 + x1) / 2, 2.1, z); g.add(b);
    const hit = add(b, new T.BoxGeometry(w, .12, GAP * .97), new T.MeshBasicMaterial({ visible: false }), 0, 0, 0, 0); hit.userData.m = m; hit.userData.c = c; hits.push(hit);
    const lit = add(b, new T.PlaneGeometry(w, .6).rotateX(-PI / 2), glow, 0, .06, 0, 0); lit.visible = false; keys.push({ b, m, c, lit, t: 9, x: b.position.x, z, tag: tag(b, .74, [w / 2 - .4, -w / 2 + .4, w / 2 - .4][c], .1, 0) });
  } });
  const sticks = mallets(g, rbox(.14, .1, .62, .04), std('#e9d3a4', .6), 3.4), pick = (m, x) => { const l = keys.filter((q) => q.m === m); return (x !== undefined && l.find((q) => q.c === x)) || l.find((q) => q.c === best(m)) || l[0]; }; let left = 0, last;
  return { g, hits, stand: new T.Group(), spot: (m) => pick(m).b, touched(c) { last = c; }, // last = แถวที่นิ้วแตะจริง
    frame: () => [V(-half(3.4) + .5, 1.6, 3.95), V(RB + .5, 1.6, 3.95), V(-half(-3.4) + .5, 2.3, -4), V(RB + .5, 2.3, -4)],
    strike(m, hand) { const q = pick(m, last); if (!q) return; q.t = 0; sticks.hit(q.x, 2.12, q.z, hand); left = 1; },
    guide(ms) { keys.forEach((q) => { q.lit.visible = ms.includes(q.m) && pick(q.m) === q; }); }, names(mode, only) { keys.forEach((q) => setTag(q.tag, only && pick(q.m) !== q ? '' : tagOf(q.m, mode, only), '#3a1206', mode === 'do' ? 54 : 88)); },
    update(dt) { if (!left) return false; left = 0; keys.forEach((q) => { if (q.t > .3) return; q.t += dt; left = 1; }); if (sticks.update(dt)) left = 1; return !!left; } };
}

/* ฉิ่ง (ขยายจากของจริงให้แตะง่าย) + กลองแขกคู่: ตัวผู้อยู่หลัง ตัวเมียอยู่หน้า · ซ้าย = หน้าต่าน (โจ๊ะ จ๊ะ) ขวา = หน้ารุ่ย (ติง ทั่ม) */
export function jangwa() {
  const g = new T.Group(), parts = {}, hits = [], glow = glowMat(.6), skin = std('#efe3c8', .75), cane = std('#d8b67a', .75), wd = teak(), wrap = [];
  const own = (m, id) => { m.userData.d = id; hits.push(m); return m; };
  function drum(r, z, lt, rt) {
    const o = new T.Group(); o.position.set(0, r + .42, z); g.add(o); const HL = 2.85, rad = (x) => r * (.9 + .1 * (x / HL) + .1 * Math.cos(x / HL * PI / 2)), prof = (a, b) => lathe(Array.from({ length: 11 }, (_, i) => { const x = a + (b - a) * i / 10; return [rad(x), x]; }), 48).rotateZ(-PI / 2);
    [[lt, -1], [rt, 1]].forEach(([id, s]) => {
      const p = new T.Group(); o.add(p); own(add(p, s < 0 ? prof(-HL, 0) : prof(0, HL), wd), id); const R0 = rad(s * HL), head = own(add(p, new T.CircleGeometry(R0, 48).rotateY(s * PI / 2), skin, s * (HL + .03), 0, 0), id); add(p, new T.TorusGeometry(R0, .1, 10, 48).rotateY(PI / 2), cane, s * (HL - .03), 0, 0); add(p, new T.TorusGeometry(R0 + .03, .05, 8, 48).rotateY(PI / 2), cane, s * (HL - .24), 0, 0); add(p, new T.CircleGeometry(R0 * .42, 32).rotateY(s * PI / 2), dark, s * (HL + .04), 0, 0, 0);
      const lit = add(p, lathe(Array.from({ length: 11 }, (_, i) => { const x = s * (.12 + (HL - .3) * i / 10); return [rad(x) + .1, x]; }), 40).rotateZ(-PI / 2), glow, 0, 0, 0, 0); lit.visible = false; parts[id] = { p, head, lit, t: 9, tag: tag(o, 1.3, s * 1.45, r * .8, r * .8, -PI / 4, .87) };
    });
    for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, b = (i + .5) / 18 * PI * 2, q = (x, t) => V(x, Math.cos(t) * (rad(x) + .035), Math.sin(t) * (rad(x) + .035)), mid = (x, t1, t2, k) => q(x, t1 + (t2 - t1) * k); for (const [t1, t2] of [[a, b], [b, a + PI / 9]]) { const pts = [0, .25, .5, .75, 1].map((k) => mid(t1 === a ? -HL + .2 + k * (HL * 2 - .4) : HL - .2 - k * (HL * 2 - .4), t1, t2, k)); wrap.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, .028, 5)); } }
    add(o, mergeGeometries(wrap.splice(0)), cane); [-1.7, 1.7].forEach((x) => { add(g, rbox(.34, .5, r * 1.9, .08), wd, x, .27, z); [-1, 1].forEach((s) => add(g, rbox(.34, .8, .34, .08), wd, x, .55, z + s * r * .86)); });
  }
  drum(1.02, -1.75, 'jo', 'ting'); drum(1.16, 1.15, 'ja', 'thum');
  // ฉิ่งบนหมอน
  const pad = add(g, lathe([[0, 0], [2.1, 0], [2.3, .16], [2.2, .36], [1.5, .46], [0, .48]], 48).scale(1, 1, .62), std('#4a2a33', .9), 0, .04, 4.1); add(pad, new T.TorusGeometry(2.24, .05, 8, 60).rotateX(PI / 2).scale(1, 1, .62), gilt, 0, .2, 0);
  const cupGeo = lathe([[.05, .62], [.2, .62], [.34, .55], [.52, .34], [.62, .16], [.82, .06], [.95, .04], [.95, 0], [.8, 0], [.6, .08], [.5, .26], [.32, .46], [.05, .52]], 48), bronze = std('#c99544', .26, 1, { side: T.DoubleSide });
  ['ching', 'chap'].forEach((id, i) => { const s = i ? 1 : -1, p = new T.Group(), b = new T.Group(); p.position.set(s * 1.08, .5, 4.1); g.add(p); p.add(b); own(add(b, cupGeo, bronze), id); own(add(b, new T.CylinderGeometry(1.05, 1.05, .7, 16), new T.MeshBasicMaterial({ visible: false }), 0, .3, 0, 0), id); const lit = add(p, new T.RingGeometry(.97, 1.2, 48).rotateX(-PI / 2), glow, 0, .06, 0, 0); lit.visible = false; parts[id] = { p, b, head: b, lit, t: 9, s, tag: own(tag(p, 1.05, 0, .16, 1.28, -PI / 4, .7), id) }; });
  add(g, new T.TubeGeometry(new T.CatmullRomCurve3([V(-1.08, 1.12, 4.1), V(-.6, 1.35, 4.2), V(0, .75, 4.75), V(.6, 1.35, 4.2), V(1.08, 1.12, 4.1)]), 40, .035, 6), std('#e9dcc0', .9));
  const NAME = { th: { ching: 'ฉิ่ง', chap: 'ฉับ', ting: 'ติง', thum: 'ทั่ม', jo: 'โจ๊ะ', ja: 'จ๊ะ' }, en: { ching: 'ching', chap: 'chap', ting: 'ting', thum: 'thum', jo: 'jo', ja: 'ja' } };
  return { g, parts, hits, stand: new T.Group(), guide(ids) { for (const id in parts) parts[id].lit.visible = ids.includes(id); },
    hit(id) { parts[id].t = 0; if (id === 'chap' || id === 'ching') parts[id === 'chap' ? 'ching' : 'chap'].t = 0; },
    names(mode, only) { for (const id in parts) setTag(parts[id].tag, mode && (!only || only.includes(id)) ? NAME[mode === 'th' ? 'th' : 'en'][id] : '', '', mode === 'th' ? 62 : 52); },
    update(dt) { let busy = false; for (const id in parts) { const q = parts[id]; if (q.t > .45) { if (q.b) { q.b.position.set(0, 0, 0); q.b.rotation.z = 0; } else q.p.position.set(0, 0, 0); continue; } q.t += dt; busy = true; const e = Math.exp(-q.t * 13); if (q.b) { q.b.position.set(-q.s * .3 * e, .35 * e, 0); q.b.rotation.z = q.s * .7 * e; } else q.p.position.y = -.07 * e * Math.cos(q.t * 55); } return busy; } };
}
export { V, P, add, shape, slab, rbox, rod, cyl, lathe, wood, lacquer, chrome, brass, dark, rubber, gilt, teak, glowMat, tag, setTag, tagOf, mallets, DO, RO, CD, PC };
