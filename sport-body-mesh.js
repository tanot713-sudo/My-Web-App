/* sport-body-mesh.js — ประกอบผิว/ผ้าของนักกีฬาเป็นผืนเดียวหุ้มกระดูก จากหน้าตัดที่วัดจากรูป (sport-body.js) + แผ่นลาย assets/sports/body-{m,f}.webp
   ลายเก็บเป็นค่าเทียบสีเฉลี่ย: สีจริง = ลาย × cA (ผิว, alpha 1) หรือ × cB (ผ้า/ผม, alpha .78) · docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY } from './sport-body.js';

const PEL = 0, SP = 1, NK = 2, HD = 3, ARM = { 1: 4, '-1': 7 }, LEG = { 1: 10, '-1': 13 };
const sm = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const lin = (c, k) => { const q = new T.Color(c); return [q.r * k, q.g * k, q.b * k]; };
const G = (f) => BODY[f ? 'f' : 'm'];
export function rowAt(f, part, y) {
  const R = G(f)[part]; let i = 0; while (i < R.length - 2 && R[i + 1][0] > y) i++;
  const k = Math.max(0, Math.min(1, (R[i][0] - y) / (R[i][0] - R[i + 1][0]))); return R[i].map((v, n) => v + (R[i + 1][n] - v) * k);
}
const texes = {}, mats = {}, WEAR = Object.keys(BODY.wear);
/** วัสดุร่างกายใช้ร่วมกันทุกคนของเพศเดียวกัน */
export function bodyMat(f) {
  const wear = typeof f === 'string', k = wear ? 'wear-' + f : f ? 'body-f' : 'body-m'; if (mats[k]) return mats[k];
  const t = tex(k), m = mats[k] = new T.MeshStandardMaterial({ map: t, roughness: .74, metalness: 0, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cA;attribute vec3 cB;varying vec3 vCA;varying vec3 vCB;' + (wear ? 'attribute vec3 cC;varying vec3 vCC;' : '')).replace('#include <uv_vertex>', '#include <uv_vertex>\nvCA=cA;vCB=cB;' + (wear ? 'vCC=cC;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCA;varying vec3 vCB;' + (wear ? 'varying vec3 vCC;' : '')).replace('#include <map_fragment>', 'vec4 bt=texture2D(map,vMapUv);' + (wear
      ? 'float n=min(bt.r,min(bt.g,bt.b)),rd=max(0.,bt.r-max(bt.g,bt.b));vec3 cl=n*vCB+rd*vCC+(bt.rgb-vec3(n+rd,n,n));diffuseColor.rgb*=mix(cl,bt.rgb*vCA,smoothstep(.82,.96,bt.a));' // แดง → สีทีม, เทาขาว → สีพื้น, สีอื่นคงเดิม
      : 'diffuseColor.rgb*=bt.rgb*mix(vCB,vCA,smoothstep(.82,.96,bt.a));'));
  };
  m.customProgramCacheKey = () => 'sport-body' + wear; return m;
}
function tex(k) {
  if (texes[k]) return texes[k].t; const o = texes[k] = {};
  o.p = new Promise((ok) => { o.t = new T.TextureLoader().load('assets/sports/' + k + '.webp', ok, undefined, ok); });
  o.t.colorSpace = T.SRGBColorSpace; o.t.flipY = false; o.t.anisotropy = 4; return o.t;
}
/** รอแผ่นลายก่อนวาดเฟรมแรก (โหลดไม่ได้ก็ไม่ค้าง) */
/** L = ชื่อชุดที่ต้องใช้ (ไม่ส่ง = ทุกชุด) */
export const bodyReady = (wear) => { const L = ['body-m', 'body-f'].concat((wear || WEAR).map((k) => 'wear-' + k)); L.forEach(tex); return Promise.all(L.map((k) => texes[k].p)); };

/** ท่อ: rows (หน้าตัด), cell (ช่องลาย), ox/oy (ตำแหน่งข้อ), w(row) → [[กระดูก,น้ำหนัก],…], A/B สี, grow ขยาย, flip = กลับซ้ายขวา, v0/v1 ช่วงลายแนวตั้ง */
function tube(rows, o) {
  const nu = o.nu || 24, nv = rows.length, n = o.n || 2, P = [], U = [], I = [], W = [], X = [], c = o.wear ? BODY.wcell[o.wear] : BODY.cell[o.cell || 'plain'], pl = !o.cell && !o.wear, g = o.grow || 0, v0 = o.v0 || 0, v1 = o.v1 == null ? 1 : o.v1;
  rows.forEach((r, j) => {
    let w = o.w(r, j).filter((q) => q[1] > .001).slice(0, 4); const e = r[3] < .008 ? 0 : typeof g === 'function' ? g(r, j / (nv - 1)) : g;
    for (let i = 0; i <= nu; i++) {
      const t = i / nu * Math.PI * 2, cs = Math.sin(t), sn = -Math.cos(t), q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n), x = q(cs) * ((cs > 0 ? r[3] : r[4]) + e); let z = q(sn) * ((sn > 0 ? r[5] : r[6]) + e); const skip = o.skip && o.skip(r[0], Math.cos((i + .5) / nu * Math.PI * 2) * -1);
      if (sn > 0 && r[7]) z += r[7] * Math.exp(-((x / Math.max(r[8], 1e-4)) ** 2));
      P.push((o.flip ? -1 : 1) * (x + r[1]) + o.ox, r[0] + o.oy, z + r[2]);
      U.push(c[0] + (pl ? .5 : i / nu) * c[2], c[1] + (pl ? .5 : v0 + (v1 - v0) * j / (nv - 1)) * c[3]);
      if (o.wx) w = o.wx(r, x);
      for (let k = 0; k < 4; k++) { X.push(w[k] ? w[k][0] : 0); W.push(w[k] ? w[k][1] : 0); }
      if (j < nv - 1 && i < nu && !skip) { const a = j * (nu + 1) + i, b = a + nu + 1; if (!o.flip) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  });
  const G0 = pack(P, U, I, X, W, o, nu, nv);
  if (o.soft) { const q = G0.attributes.position, m = G0.attributes.normal, v = new T.Vector3(); for (let i = 0; i < q.count; i++) { v.set(q.getX(i) - o.ox, Math.max(-.012, (q.getY(i) - o.oy) * .6), q.getZ(i) * .85).normalize().multiplyScalar(o.soft); v.x += m.getX(i) * (1 - o.soft); v.y += m.getY(i) * (1 - o.soft); v.z += m.getZ(i) * (1 - o.soft); v.normalize(); m.setXYZ(i, v.x, v.y, v.z); } }
  return G0;
}
function pack(P, U, I, X, W, o, nu, nv) {
  const g = new T.BufferGeometry(), N = P.length / 3, set = (k, a, s, C) => g.setAttribute(k, new T.BufferAttribute(new (C || Float32Array)(a), s));
  set('position', P, 3); set('uv', U, 2); g.setIndex(I); set('skinIndex', X, 4, Uint16Array); set('skinWeight', W, 4);
  g.computeVertexNormals(); const m = g.attributes.normal;
  if (nu) for (let j = 0; j < nv; j++) { const a = j * (nu + 1), b = a + nu, v = new T.Vector3().fromBufferAttribute(m, a).add(new T.Vector3().fromBufferAttribute(m, b)).normalize(); m.setXYZ(a, v.x, v.y, v.z); m.setXYZ(b, v.x, v.y, v.z); }
  const cA = [], cB = []; for (let i = 0; i < N; i++) { cA.push(...o.A); cB.push(...(o.B || o.A)); } set('cA', cA, 3); set('cB', cB, 3); if (o.C) { const cC = []; for (let i = 0; i < N; i++) cC.push(...o.C); set('cC', cC, 3); } return g;
}
/** รูปทรงสำเร็จ (ทรงกลม/แท่ง) เกาะกระดูกเดียว สีเรียบ */
function solid(g, bone, ox, oy, oz, A) {
  const c = BODY.cell.plain, q = g.attributes.position, P = [], N = q.count, U = [], X = [], W = [];
  for (let i = 0; i < N; i++) { P.push(q.getX(i) + ox, q.getY(i) + oy, q.getZ(i) + oz); U.push(c[0] + c[2] / 2, c[1] + c[3] / 2); X.push(bone, 0, 0, 0); W.push(1, 0, 0, 0); }
  const r = pack(P, U, Array.from(g.index.array), X, W, { A }); r.setAttribute('normal', g.attributes.normal.clone()); return r;
}
const cut = (R, a, b) => R.filter((r) => r[0] <= a && r[0] >= b);
const cap = (len, r0, r1) => { const g = new T.CapsuleGeometry(1, len, 5, 10), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), s = y > 0 ? 1 : -1, k = y > 0 ? r0 : r1, yy = s * len / 2 + (y - s * len / 2) * k; q.setXYZ(i, q.getX(i) * k, yy - len / 2, q.getZ(i) * k); } g.computeVertexNormals(); return g; };

function hand(s, bone, ox, oy, A, fist) { // s: 1 ซ้าย, -1 ขวา · ฝ่ามือหันเข้าหาตัว นิ้วโป้งอยู่ด้านหน้า
  const out = [], add = (g, x, y, z) => out.push(solid(g, bone, ox + s * x, oy + y, z, A)), palm = new T.SphereGeometry(1, 14, 10); palm.scale(.0165, .05, .04); add(palm, 0, -.045, 0); const wr = new T.SphereGeometry(1, 12, 8); wr.scale(.021, .034, .027); add(wr, 0, -.004, 0);
  [-.027, -.009, .009, .026].forEach((z, i) => {
    const l = [.022, .029, .032, .028][i], a = cap(l, .0098, .009), b = cap(l * .8, .009, .0072), r = fist ? 1.25 : .22, r2 = fist ? 2.9 : .55; a.rotateZ(-s * r); b.rotateZ(-s * r2);
    const y = -.082 - (i === 0 ? -.006 : 0); add(a, 0, y, z); add(b, -Math.sin(r) * l * 1, y - Math.cos(r) * l, z);
  });
  const t = cap(.036, .0115, .009); t.rotateX(fist ? -.35 : -.42); t.rotateZ(-s * (fist ? .9 : .25)); add(t, -.004, -.03, .034); return out;
}
function glove(s, bone, ox, oy, A) {
  const g = new T.SphereGeometry(1, 20, 14), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = 1 + (y < 0 ? .1 : -.12) * Math.abs(y); q.setXYZ(i, q.getX(i) * .058 * k, y * .084, q.getZ(i) * .07 * k); } g.computeVertexNormals();
  const t = cap(.05, .024, .019); t.rotateX(-.3); const c = new T.CylinderGeometry(.043, .047, .075, 18, 1); return [solid(g, bone, ox, oy - .075, 0, A), solid(t, bone, ox - s * .03, oy - .045, .05, A), solid(c, bone, ox, oy + .022, 0, A)];
}
/** เท้า: หน้าตัดไล่จากส้นไปปลาย [z, สูงบน, กว้างครึ่ง] ส้นอยู่ที่ z -.055 พื้นรองเท้าที่ y -.055 */
function foot(s, bone, ox, oy, A, shoe, sole) {
  const Z = [[-.0675, -.045, .001], [-.066, -.03, .014], [-.058, .0, .026], [-.035, .03, .034], [0, .034, .036], [.035, .018, .037], [.075, -.006, .043], [.115, -.021, .047], [.15, -.03, .043], [.174, -.036, .03], [.184, -.045, .01], [.1845, -.05, .001]], P = [], U = [], I = [], X = [], W = [], n = 14, c = BODY.cell.plain, e = shoe ? .006 : 0;
  Z.forEach(([z, h, w], j) => { for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, x = Math.sin(t), y = Math.cos(t), top = h + e, bot = -.055, m = (top + bot) / 2, hh = (top - bot) / 2, q = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
    P.push(ox + s * (.008 * Math.max(0, z) / .1) + q(x, .8) * (w + e), oy + m + q(y, y < 0 ? .45 : .9) * hh, z * 1.02 + (shoe && z > .1 ? .006 : 0)); U.push(c[0] + c[2] / 2, c[1] + c[3] / 2); X.push(bone, 0, 0, 0); W.push(1, 0, 0, 0); if (j < Z.length - 1 && i < n) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } });
  const out = [pack(P, U, I, X, W, { A }, n, Z.length)];
  if (shoe) { const g = new T.SphereGeometry(1, 20, 6); g.scale(.0465, .0085, .121); out.push(solid(g, bone, ox + s * .005, oy - .0495, .06, sole)); }
  else [0, 1, 2, 3, 4].forEach((i) => { const g = new T.SphereGeometry(1, 8, 6), r = i ? .0095 - i * .0006 : .0135; g.scale(r, r * .85, r * 1.5); out.push(solid(g, bone, ox + s * (-.027 + (i ? .008 : 0) + i * .0148), oy - .043, .186 - i * i * .0028 - (i ? .002 : .004), A)); });
  return out;
}

/** ชุดกีฬาจากรูป (หญิง): ลำตัว+แขน+ขาเป็นผืนเดียว · o.wear = ชื่อชุด, o.main = สีทีม (แทนแดง), o.base = สีพื้น (แทนขาว) */
export function buildWear(o, sx, hx) {
  const b = BODY.wear[o.wear], up = .09, A = lin(o.skin, 2), B = lin(o.base || '#ffffff', 1.15), C = lin(o.main || '#d62f36', 1.55), c = { A, B, C }, out = [];
  out.push(tube(b.trunk, Object.assign({ wear: 'trunk', nu: 40, n: 2.35, ox: 0, oy: up, w: () => [], wx: (r, x) => { // ชายเสื้อ/กระโปรงตามต้นขา
    const k = sm((r[0] + .07) / .14), t = .75 * sm((-r[0] - .15) / .14), s = sm(x / .1 + .5); return [[SP, k], [PEL, (1 - k) * (1 - t)], [LEG[1], (1 - k) * t * s], [LEG[-1], (1 - k) * t * (1 - s)]]; } }, c)));
  [1, -1].forEach((s) => { const flip = s > 0; out.push(tube(b.arm, Object.assign({ wear: 'arm', ox: s * sx, oy: up + .385, w: wArm(ARM[s]), flip }, c)), tube(b.leg, Object.assign({ wear: 'leg', ox: s * hx, oy: -.05, w: wLeg(LEG[s]), flip }, c))); });
  return mergeGeometries(out);
}
const wArm = (a) => (r) => { const k = sm((-r[0] - .23) / .1), t = .55 * sm((r[0] + .01) / .07); return [[a, (1 - k) * (1 - t)], [a + 1, k], [SP, t]]; };
const wLeg = (l) => (r) => { const k = sm((-r[0] - .35) / .14), t = sm((-r[0] + .07) / .12); return [[l, (1 - k) * t], [l + 1, k], [PEL, (1 - k) * (1 - t)]]; };

export function buildBody(o, sx, hx) {
  const b = G(o.f), out = [], skin = lin(o.skin, 2), kit = lin(o.kit, 2), sh = lin(o.gi ? o.kit : o.shorts, 2), h0 = new T.Color('#1b1512'), h1 = new T.Color(o.hair), hair = ['r', 'g', 'b'].map((k) => Math.min(1.8, h1[k] / h0[k]));
  const shoe = o.shoe && lin(o.shoe, 2), sock = o.sock && lin(o.sock, 2), long = o.gi || o.long, pants = o.gi || o.pants, up = .09;
  const wT = (r) => { const k = sm((r[0] + .07) / .14); return [[SP, k], [PEL, 1 - k]]; };
  const trunk = (rows, q) => out.push(tube(rows, Object.assign({ nu: 36, n: 2.35, ox: 0, oy: up, w: wT }, q)));
  // ลำตัว (มีชุดจากรูป = buildWear วาดแทน)
  if (!o.wear) {
  trunk(b.hip, { cell: o.bare ? 'hip' : null, A: sh, B: sh, grow: o.bare ? .003 : (r, k) => -.012 * sm(k * 2) });
  if (o.bare) trunk(b.bare, { cell: 'bare', A: skin, B: sh });
  else {
    trunk(b.shirt, { cell: 'shirt', A: skin, B: kit, grow: (r, k) => (o.gi ? .013 : .004) * sm(k * 5) + (o.gi ? 0 : .007 * sm(k * 4 - 3)) });
    if (o.gi) { trunk(b.hip.slice(0, 9), { cell: 'hip', A: kit, grow: (r, k) => .02 + k * .022 });
      const L = lin(o.lapel || '#e9e6dc', 2); (o.vest ? [] : [1, -1]).forEach((s) => { // ปกเสื้อไขว้: แถบบนผิวเสื้อจากคอลงเอว
        const P = [], U = [], I = [], X = [], W = [], c = BODY.cell.plain, n = 14; for (let i = 0; i <= n; i++) { const k = i / n, y = .43 - k * .41, r = rowAt(o.f, 'shirt', y), cx = s * (.07 - .105 * k); [-.021, .021].forEach((d) => { const x = cx + d, a = Math.min(.98, Math.abs(x) / (r[3] + .013)); P.push(x, y + up, (r[5] + .014) * Math.pow(1 - Math.pow(a, 2.35), 1 / 2.35) + .006 + (s > 0 ? .004 : 0)); U.push(c[0] + c[2] / 2, c[1] + c[3] / 2); wT([y]).concat([[0, 0], [0, 0]]).forEach((q) => { X.push(q[0]); W.push(q[1]); }); }); if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } out.push(pack(P, U, I, X, W, { A: L })); });
    } else if (o.trim) { const R = []; for (let i = 0; i <= 6; i++) R.push(rowAt(o.f, 'shirt', .3 - i * .012)); trunk(R, { A: lin(o.trim, 2), grow: .0062 }); }
    if (o.vest) { const R = []; for (let i = 0; i <= 14; i++) R.push(rowAt(o.f, 'shirt', .39 - i * .0285)); trunk(R, { A: lin(o.vest, 2), grow: (r, k) => .03 - .012 * Math.pow(Math.abs(k * 2 - 1), 6) }); }
  }
  }
  if (!o.wear) { const q = rowAt(o.f, o.bare ? 'bare' : 'shirt', 9), a = q.slice(), c = q.slice(); a[0] += .012; for (let k = 3; k < 7; k++) { a[k] *= .8; c[k] += .001; } trunk([a, c], { A: skin }); }
  // หัว + คอ
  const wH = (r) => { const k = sm((r[0] + .15) / .07), n = sm((r[0] + .185) / .03); return [[HD, k], [NK, (1 - k) * n], [SP, (1 - k) * (1 - n)]]; }, hy = up + .47 + .17;
  out.push(tube(b.head, { cell: 'head', nu: 48, n: 2.15, ox: 0, oy: hy, w: wH, A: skin, B: hair, soft: .5, grow: o.helmet ? (r) => (r[0] > .03 ? -.012 * sm((r[0] - .03) / .03) : 0) : 0 }));
  if (o.helmet) { // เฮดการ์ด: ครอบผม ขมับ หู ท้ายทอย เปิดหน้า
    const R = [], C = lin(o.helmet, 2); for (let i = 0; i <= 22; i++) { const r = rowAt(o.f, 'head', .066 - i * .0069).slice(); r[7] = 0; r[5] = Math.min(r[5], .108); for (let k = 3; k < 7; k++) r[k] += .016; R.push(r); }
    const t = R[0]; for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2, r = t.slice(); r[0] = t[0] + .078 * Math.sin(a); for (let k = 3; k < 7; k++) r[k] = Math.max(.001, t[k] * Math.cos(a)); R.unshift(r); }
    out.push(tube(R, { nu: 36, n: 2.15, ox: 0, oy: hy, w: () => [[HD, 1]], A: C, soft: .4, skip: (y, sn) => y < .056 && sn > .42 }));
  }
  [1, -1].forEach((s) => { const g = new T.SphereGeometry(1, 12, 10); g.scale(.0085, .031, .019); g.rotateY(s * -.45); g.rotateX(-.15); out.push(solid(g, HD, s * (o.f ? .073 : .083), hy - (o.f ? .02 : .036), -.004, skin)); });
  if (o.f) { const R = []; for (let i = 0; i <= 14; i++) { const k = i / 14, w = .008 + .03 * Math.sin(Math.PI * Math.pow(k, .6)) * (1 - k * .35); R.push([.075 - k * .27, 0, -.095 - .06 * Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) + k * .02, w, w, w * .8, w * .8, 0, .1]); } const c = new T.Color('#1b1512'); out.push(tube(R, { ox: 0, oy: hy, w: () => [[HD, 1]], nu: 14, A: [c.r * 2 * hair[0], c.g * 2 * hair[1], c.b * 2 * hair[2]] })); }
  [1, -1].forEach((s) => {
    const flip = s > 0, a = ARM[s], l = LEG[s], ay = up + .385, ax = s * sx, ly = -.05, lx = s * hx, D = b.arm, Q = b.leg; // แถวที่วัดเป็นข้างขวาของตัวละคร ข้างซ้ายกลับด้าน
    const wA = wArm(a), wL = wLeg(l);
    const arm = (R, q) => out.push(tube(R, Object.assign({ ox: ax, oy: ay, w: wA, flip }, q))), leg = (R, q) => out.push(tube(R, Object.assign({ ox: lx, oy: ly, w: wL, flip }, q)));
    if (!o.wear) {
    arm(D, { cell: 'arm', A: skin });
    if (long) arm(cut(D, 1, o.gi ? -.47 : -.53), { cell: 'sleeve', A: kit, grow: o.gi ? (r, k) => .009 + .015 * k : .008 }); else if (!o.bare && !o.tank) arm(b.sleeve, { cell: 'sleeve', A: kit, grow: .002 });
    leg(Q, { cell: 'leg', A: skin });
    leg(b.short, { cell: 'short', A: sh, grow: o.gi ? .012 : .002 });
    if (pants) leg(cut(Q, 1, o.gi ? -.72 : -.79), { cell: 'short', A: sh, v0: .5, grow: o.gi ? (r, k) => .018 + .014 * k : (r, k) => .01 + .008 * k });
    const cov = o.shin || o.sock; if (cov && !pants) leg(cut(Q, o.shin ? -.48 : -.5, -.82), { A: o.shin ? lin(o.shin, 2) : sock, grow: .005 }); else if (shoe && !pants) leg(cut(Q, -.7, -.82), { A: lin('#f3f1ea', 2), grow: .004 });
    }
    out.push(...(o.gloves ? glove(s, a + 2, ax, ay - .55, lin(o.gloves, 2)) : hand(s, a + 2, ax, ay - .55, skin, o.gi || (o.tool && s < 0))));
    out.push(...foot(s, l + 2, lx, ly - .83, shoe || skin, !!shoe, lin(o.shoe === '#f3f1ea' ? '#c9ccd4' : '#e9e9ec', 2)));
  });
  return mergeGeometries(out);
}
