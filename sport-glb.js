/* sport-glb.js — นักกีฬาที่ปั้นใน Blender (GLB) หุ้มกระดูกชุดเดียวกับ sport-human.js
   assets/sports/glb/<ร่าง>.glb = ผิว หน้า ผม · <ชุด>.glb = เสื้อผ้า รองเท้า (hide = ชิ้นผิวที่อยู่ใต้ผ้า) · ชื่อลงท้าย -lo = แบบหยาบ · docs/rules/sports.md */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A36, SX } from './sport-human.js';

/* ชุดที่มีโมเดล Blender แล้ว: ชื่อชุด → [ร่าง, ชุด] · ชุดที่ไม่อยู่ในนี้ใช้ร่างเดิม */
const SETS = Object.fromEntries('football-m badminton-m table-tennis-m tennis-m'.split(' ').map((k) => [k, ['athlete-m', 'kit-' + k]]));
const BONES = 'pelvis spine neck head upperArmL foreArmL handL upperArmR foreArmR handR thighL shinL footL thighR shinR footR halfshoulderL halfshoulderR halfelbowL halfelbowR halfhipL halfhipR halfkneeL halfkneeR'.split(' ');
const SKIN0 = '#d8a07a', HAIR0 = '#1b1512'; // สีผิว/ผมที่อบมาในลาย
const files = {}, geos = {}, mats = {};

/* กระดูกต้นแขนเสริม (ลำดับ 24–29 ซ้าย, 30–35 ขวา): เหวี่ยงเท่าแขน แต่บิด 0 ถึง ⅚ ของแขน
   การบิดตอนยกแขนเหนือหัวจึงกระจายจากไหล่ถึงศอก รักแร้ไม่พลิกและแขนไม่บีบเป็นเกลียว */
const TW = 6, T0 = .02, T1 = .27; // เริ่ม/จบการบิด วัดจากข้อไหล่ตามแนวแขน (ม.)
/* ศอกงอที่ข้อ (.28 ม. จากไหล่) · ด้านข้อพับเกลี่ยช่วง E กว้าง ด้านหลังเกลี่ยช่วง EB แคบ เพราะเป็นกระดูกแข็ง · เหนือ E[0] (ชายแขนเสื้อ) ไม่ขยับตามศอก
   ตอนงอ: เนื้อข้อพับเลื่อนออกมาที่จุดที่ผิวสองท่อนชนกันและอัดตัวตามแนวแขน จึงไม่ซ้อนเป็นรอยบาก TIP = [รัศมีแขน, เลื่อนมากสุด, อัด] · BACK = กระดูกศอกดันออกหลังเป็นมุม (กระดูกเสริม 39 ซ้าย 40 ขวา) (ม.) */
/* ท่อนแขนขวาเสริม (ลำดับ 36–38): พลิกตามมือทีละส่วนจากใต้ศอกถึงข้อมือ (k[0] ของท่า) ผิวจึงไม่บีบเป็นเกลียวที่ข้อมือ */
const FW = 3, F0 = .33, F1 = .53;
const SH = [.06, .17]; // ต้นแขนใต้หัวไหล่ถอนน้ำหนักจากลำตัวจนเกาะแขนเต็มที่ (จาก, ถึง ม.)
const E = [.19, .26, .3, .37], EB = [.22, .285, .275, .33], TIP = [.008, .008, .9], BACK = .013, ARM = { 4: 0, 5: 0, 18: 0, 7: 1, 8: 1, 19: 1 }, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* แขนเสื้อในไฟล์ยาวเกือบถึงศอก (.223 ม.) → ร่นชายขึ้นตามแนวแขนให้เท่ารูปต้นแบบ ศอกจึงงอพ้นผ้า · [เริ่มร่น, ชายเดิม, ชายใหม่] */
const HEM = [.09, .223, .184];
function sleeve(g) {
  const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36), n = HEM[1] - HEM[0];
  for (let i = 0; i < P.count; i++) { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy, f = (t - HEM[0]) / n; if (f <= 0 || Math.abs(x * uy - y * ux) > .11) continue; const d = (HEM[1] - HEM[2]) * f * Math.min(1, f + .3); P.setXYZ(i, P.getX(i) - d * ux * l, P.getY(i) - d * uy, P.getZ(i)); }
}
/* ผิวไหล่ใต้ผ้า: เหลือเฉพาะวงที่อยู่ใกล้ชายแขนเสื้อ (ที่เหลือทะลุผ้าหลังรักแร้) */
function cuff(g) { const P = g.attributes.position, I = g.index.array, ok = (i) => (Math.abs(P.getX(i)) - SX[0]) * Math.sin(A36) - (P.getY(i) - .475) * Math.cos(A36) > HEM[2] - .034, k = []; for (let t = 0; t < I.length; t += 3) if (ok(I[t]) && ok(I[t + 1]) && ok(I[t + 2])) k.push(I[t], I[t + 1], I[t + 2]); g.setIndex(k); }
/* ข้อพับศอกด้านหน้า: กล้ามต้นแขนในไฟล์นูนลงมาถึงรอยพับ พองอหรือบิดแล้วเป็นปุ่ม → เกลี่ยให้ลาดเข้าปลายแขน · [จาก, ลึกสุด, ถึง (ม. ตามแนวแขน), สัดส่วนที่ยุบ] */
const FOS = [.1, .24, .36, .22];
function fossa(g) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = Math.abs(P.getX(i)) - SX[0], y = P.getY(i) - .475, t = x * Math.sin(A36) - y * Math.cos(A36), z = P.getZ(i) + .012; if (z > 0 && t > FOS[0] && t < FOS[2] && x * Math.cos(A36) + y * Math.sin(A36) > -.09) P.setZ(i, z * (1 - FOS[3] * ss(FOS[0], FOS[1], t) * (1 - ss(FOS[1], FOS[2], t))) - .012); } }
/* เนื้อแขนในไฟล์เยื้องจากแกนกระดูกถึง 3 ซม. (ยก/บิดแขนแล้วเนื้อหักคนละทางกับกระดูก) → เลื่อนเข้าแกน · [ระยะตามแขน, ออกข้าง, ไปหน้า] (ม.) */
const AXIS = [[.03, 0, 0], [.14, .02, .015], [.2, .02, .013], [.25, .014, .004], [.31, .008, .011], [.44, .004, .012], [.53, 0, 0]];
function axis(t, k, A = AXIS) { let i = 1; while (i < A.length - 1 && t > A[i][0]) i++; const a = A[i - 1], b = A[i]; return a[k] + (b[k] - a[k]) * ss(a[0], b[0], t); }
/* ต้นแขนในไฟล์หนาไปทางรักแร้และคอดด้านหลังก่อนถึงศอก → ยุบด้านใน เติมด้านหลัง ใต้แขนจึงเรียวตรงถึงศอก · [จาก, มากสุด, ถึง (ม. ตามแนวแขน), ด้านใน (สัดส่วนที่ยุบ)] · BK = ด้านหลัง [ระยะตามแขน, คูณความหนา] */
/* ท่อนแขนในไฟล์หนาเท่ากันเกือบถึงข้อมือ → เรียวลง · [จาก, เต็ม, เริ่มคืน, ถึง (ม.), สัดส่วน] */
const TAPER = [.32, .42, .46, .53, .1];
const ROUND = [.12, .21, .28, .3], BK = [[.08, 1], [.12, .97], [.14, .86], [.16, .81], [.18, .79], [.2, .87], [.22, 1.01], [.24, 1.08], [.26, 1.1], [.28, 1.02], [.3, 1]];
function spread(g, map) { // แปลงเลขกระดูกเป็นของเกม + แบ่งน้ำหนักต้นแขนให้กระดูกเสริม
  const P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = P.count, I = new Uint8Array(n * 4), W = new Float32Array(n * 4), ux = Math.sin(A36), uy = -Math.cos(A36);
  for (let i = 0; i < n; i++) {
    const w = {}, r = [0, 0]; for (let k = 0; k < 4; k++) { const v = sw.getComponent(i, k), b = map[si.getComponent(i, k)]; if (!v) continue; if (b in ARM) r[ARM[b]] += v; else w[b] = (w[b] || 0) + v; }
    r.forEach((v, h) => { if (!v) return;
      const l = h ? -1 : 1, x0 = P.getX(i) * l - SX[0], y0 = P.getY(i) - .475, t0 = x0 * ux + y0 * uy, k0 = v * ss(ROUND[0], ROUND[1], t0) * (1 - ss(ROUND[1], ROUND[2], t0));
      let a0 = y0 * ux - x0 * uy + v * axis(t0, 1), z0 = P.getZ(i) + v * axis(t0, 2); if (a0 < 0) a0 *= 1 - ROUND[3] * k0; if (z0 < 0) z0 *= 1 + v * (axis(t0, 1, BK) - 1); const tp = 1 - v * TAPER[4] * ss(TAPER[0], TAPER[1], t0) * (1 - ss(TAPER[2], TAPER[3], t0)); a0 *= tp; z0 *= tp; P.setXYZ(i, (SX[0] + t0 * ux - a0 * uy) * l, .475 + t0 * uy + a0 * ux, z0);
      const t = (P.getX(i) * (h ? -1 : 1) - SX[0]) * ux + (P.getY(i) - .475) * uy, m = (1 - v) * ss(SH[0], SH[1], t) * ss(.2, .6, v); if (m) { Object.keys(w).forEach((k) => { w[k] *= 1 - m / (1 - v); }); v += m; }
      const b = h ? 7 : 4, fr = ss(-.02, .02, P.getZ(i)), e4 = E.map((x, q) => x * fr + EB[q] * (1 - fr)), up = 1 - ss(e4[0], e4[1], t), fo = (1 - up) * ss(e4[2], e4[3], t), f = Math.max(0, Math.min(1, (t - T0) / (T1 - T0))) * TW, j = Math.min(TW - 1, f | 0), c = (q) => q === TW ? b : 24 + h * TW + q;
      w[c(j)] = v * up * (1 - f + j); w[c(j + 1)] = v * up * (f - j); if (h) { const f = Math.max(0, Math.min(1, (t - F0) / (F1 - F0))) * FW, j = Math.min(FW - 1, f | 0); w[j ? 35 + j : 8] = v * fo * (1 - f + j); w[36 + j] = v * fo * (f - j); } else w[b + 1] = v * fo; w[18 + h] = v * (1 - up - fo) * fr; w[39 + h] = v * (1 - up - fo) * (1 - fr); });
    const L = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((x, y) => x + y[1], 0); L.forEach(([b, v], k) => { I[i * 4 + k] = +b; W[i * 4 + k] = v / s; });
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4));
}
/* ไหล่ยกตามแขน (สะบัก/ไหปลาร้า): แขนเลยแนวราบ ข้อไหล่หุบเข้าหาคอและยกขึ้น (ม.) */
const LIFT = [.02, .045], HALFLIFT = .9, CARRY = .14; // CARRY = หักมุมกางของศอกคืนตอนยกแขน (เรเดียน)
/* กล้ามไหล่หนาขึ้นตามองศาที่ยกแขน: หัวไหล่, ต้นแขนทีละปล้อง (สัดส่วน) */
const FULL = .12, DELT = [.1, .1, .08, .04, 0, 0];
const Z = new T.Vector3(0, 0, 1), e = new T.Vector3(), S = new T.Quaternion(), q = new T.Quaternion();
export class Twist {
  constructor(a, bones, rest) { // ต่อท้าย bones/rest ของ Athlete
    this.s = [[a.arm.L.up, 1, 0], [a.arm.R.up, -1, 1]].map(([up, l, h]) => { const x = []; for (let k = 0; k < TW; k++) { const b = new T.Group(); b.position.copy(up.position); a.spine.add(b); bones.push(b); rest.push(rest[l > 0 ? 4 : 7]); x.push(b); }
      return { up, l, x, p: up.position.clone(), el: a.half[2 + h], half: a.half[h][0], d: new T.Vector3(l * Math.sin(A36), -Math.cos(A36), 0), z: new T.Quaternion().setFromAxisAngle(Z, l * A36), h: new T.Quaternion().setFromAxisAngle(Z, l * A36 / 2) }; });
    this.hand = a.arm.R.hand; this.f = []; for (let k = 0; k < FW; k++) { const b = new T.Group(); a.arm.R.el.add(b); bones.push(b); rest.push(rest[8]); this.f.push(b); }
    this.s.forEach((o, h) => { o.b = new T.Group(); o.up.add(o.b); bones.push(o.b); rest.push(rest[18 + h]); });
  }
  pose() {
    this.s.forEach((o) => { // แขน = เหวี่ยง S (ทางสั้นที่สุดจากท่าพัก) × บิดรอบแนวแขน
      q.copy(o.z).invert().premultiply(o.up.quaternion); S.setFromUnitVectors(o.d, e.copy(o.d).applyQuaternion(q)); q.premultiply(o.half.quaternion.copy(S).invert());
      const u = ss(-.25, .95, e.y), mv = (b, k) => b.position.set(o.p.x - o.l * LIFT[0] * u * k, o.p.y + LIFT[1] * u * k, o.p.z); mv(o.up, 1); mv(o.half, HALFLIFT); o.x.forEach((b) => mv(b, 1));
      let t = 2 * Math.atan2(q.x * o.d.x + q.y * o.d.y, q.w) * o.l; t -= Math.PI * 2 * Math.floor((t + Math.PI * 1.5) / (Math.PI * 2)); // นับ −270°…90° ทุกท่าในเกมอยู่ในช่วงนี้ แขนจึงไม่สะบัดระหว่างท่า
      o.x.forEach((b, k) => b.quaternion.setFromAxisAngle(o.d, t * o.l * k / TW).premultiply(S).multiply(o.z)); o.half.quaternion.identity().slerp(S, .5).multiply(o.h);
      const g = ss(-.7, .5, e.y); o.half.scale.setScalar(1 + FULL * g); o.x.forEach((b, k) => { const w = 1 + DELT[k] * g; b.scale.set(w, 1, w); });
      const [m, el] = o.el; el.rotation.z = -o.l * CARRY * u; m.quaternion.identity().slerp(el.quaternion, .5); const v = -el.rotation.x / 2, k = -Math.min(TIP[1], TIP[0] * (1 / Math.cos(v) - 1)); m.scale.y = 1 - TIP[2] * Math.sin(v); m.position.set(0, el.position.y - k * Math.sin(v), -k * Math.cos(v)); const j = BACK * Math.sin(v); o.b.quaternion.copy(m.quaternion); o.b.position.set(0, el.position.y - j * Math.sin(v), -j * Math.cos(v));
    });
    this.f.forEach((b, k) => { b.rotation.y = this.hand.rotation.y * (k + 1) / FW; });
  }
}

function file(k) {
  if (files[k]) return files[k].p; const F = files[k] = { m: {}, tex: {}, hide: [] };
  return (F.p = new GLTFLoader().loadAsync('assets/sports/glb/' + k + '.glb').then((g) => {
    g.scene.traverse((o) => {
      if (o.userData.hide) F.hide = o.userData.hide.split(',').filter((k) => k !== 'body-shoulder'); if (!o.isSkinnedMesh) return;
      const map = o.skeleton.bones.map((b) => BONES.indexOf(b.name.replace(/\./g, ''))); if (map.includes(-1)) throw Error('bone ' + k);
      const n = o.name.replace(/_\d+$/, ''); if (/^shirt/.test(n)) sleeve(o.geometry); if (/^body-(arm|shoulder)/.test(n)) fossa(o.geometry); if (/^body-shoulder/.test(n)) cuff(o.geometry); spread(o.geometry, map); F.m[n] = o.geometry; if (o.material.map) { o.material.map.anisotropy = 8; F.tex[n] = o.material.map; } // ชื่อซ้ำกับกระดูก (head) ตัวโหลดเติม _1
    });
    F.ok = true;
  }).catch((e) => { delete files[k]; throw e; }));
}
/** โหลดโมเดลของชุดที่จะใช้ (ชุดที่ไม่มีโมเดล = ไม่ต้องโหลด) */
export const glbReady = (wear) => Promise.all(wear.flatMap((w) => SETS[w] || []).map(file));
export const hasGlb = (o) => !!SETS[o.wear] && SETS[o.wear].every((k) => files[k] && files[k].ok) && !o.helmet && !o.cap && !o.band;

/* ระยะดึงเข้าหากล้องเฉพาะความลึก (ม.): เสื้อทับกางเกงเสมอ ผิวอยู่หลังผ้า */
const PULL = { shirt: .02, collar: .028, sock: .004, band: .004 };
const KEEP = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
function part(g, hands, pull) { // hands = [ขวา, ซ้าย] 0 คลาย 1 กำปั้น 2 จับด้าม (ลำดับ morph ในไฟล์ + 1)
  const q = new T.BufferGeometry(), n = g.attributes.position.count, f = g.morphAttributes.position; q.setIndex(g.index);
  KEEP.forEach((k) => q.setAttribute(k, g.attributes[k] || new T.BufferAttribute(new Float32Array(n * 2), 2)));
  q.setAttribute('pull', new T.BufferAttribute(new Float32Array(n).fill(pull), 1));
  if (f && (hands[0] || hands[1])) { const P = g.attributes.position.clone(); for (let i = 0; i < n; i++) { const d = f[hands[P.getX(i) > 0 ? 1 : 0] - 1]; if (d) P.setXYZ(i, P.getX(i) + d.getX(i), P.getY(i) + d.getY(i), P.getZ(i) + d.getZ(i)); } q.setAttribute('position', P); q.setAttribute('normal', bend(q, g)); }
  return q;
}
function bend(q, g) { // เส้นตั้งฉากใหม่เฉพาะจุดที่นิ้วขยับ ที่เหลือคงเดิมเพื่อไม่ให้เห็นรอยต่อชิ้น
  const o = g.attributes.normal, O = g.attributes.position, P = q.attributes.position, I = q.index.array, sum = {}, key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e5)).join(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]).sub(a); c.fromBufferAttribute(P, I[t + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const w = key(I[t + k]); (sum[w] || (sum[w] = new T.Vector3())).add(b); } }
  const N = o.clone(); for (let i = 0; i < o.count; i++) if (Math.hypot(P.getX(i) - O.getX(i), P.getY(i) - O.getY(i), P.getZ(i) - O.getZ(i)) > 1e-4) { a.copy(sum[key(i)]).normalize(); N.setXYZ(i, a.x, a.y, a.z); } return N;
}

function mat(kind, map, main, base) {
  const k = [kind, map.uuid, main, base].join(); if (mats[k]) return mats[k];
  const m = mats[k] = new T.MeshStandardMaterial({ map, roughness: kind === 'hair' ? .6 : .85, side: T.DoubleSide }), U = { uMain: { value: new T.Color(main) }, uBase: { value: new T.Color(base) } };
  if (kind === 'skin' || kind === 'hair') { const c = new T.Color(main), z = new T.Color(kind === 'skin' ? SKIN0 : HAIR0); m.color.setRGB(c.r / z.r, c.g / z.g, c.b / z.b); }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pull;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*(mvPosition+vec4(0.,0.,pull,0.));gl_Position.z=q.z/q.w*gl_Position.w;}');
    if (kind === 'cloth') s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMain;uniform vec3 uBase;').replace('#include <map_fragment>', 'vec3 bt=texture2D(map,vMapUv).rgb;float n=min(bt.r,min(bt.g,bt.b)),rd=max(0.,bt.r-max(bt.g,bt.b));diffuseColor.rgb=n*uBase*1.2+rd*uMain*1.4+(bt-vec3(n+rd,n,n));'); // แดง = สีทีม ขาว = สีพื้น
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,vec3(0.,.25,.97),.38));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.2;'); // แสงนุ่มแบบเดียวกับ bodyMat
  };
  m.customProgramCacheKey = () => 'sport-glb-' + kind; return m;
}

/** คนหนึ่งคน → [{ g: { hi, lo }, m }] วัสดุละชิ้น */
export function buildGlb(o) {
  const [bk, kk] = SETS[o.wear], B = files[bk], K = files[kk], fist = o.fist || o.gloves ? 1 : 0, hands = [o.tool ? 2 : fist, fist], out = [];
  const make = (F, kind, ok, m) => {
    const key = [bk, kk, kind, kind === 'skin' ? hands.join() : ''].join(); if (!geos[key]) { const get = (lo) => { const L = Object.keys(F.m).filter((n) => /-lo$/.test(n) === lo && ok(n.replace(/-lo$/, ''))); return L.length ? mergeGeometries(L.map((n) => part(F.m[n], hands, PULL[n.replace(/-lo$/, '')] || (kind === 'skin' ? -.006 : 0)))) : null; }, hi = get(false); geos[key] = { hi, lo: get(true) || hi }; }
    out.push({ g: geos[key], m });
  };
  make(B, 'skin', (n) => n === 'head' || (/^body-/.test(n) && !K.hide.includes(n)), mat('skin', B.tex.head, o.skin, ''));
  make(B, 'hair', (n) => n === 'hair', mat('hair', B.tex.hair, o.hair, ''));
  make(K, 'cloth', (n) => /^(shirt|collar|shorts|sock|swim|band)$/.test(n), mat('cloth', (K.tex.shirt || K.tex.swim), o.main, o.base));
  if (K.m.shoe) make(K, 'shoe', (n) => n === 'shoe', mat('shoe', K.tex.shoe, '', '')); if (K.m.sole) make(K, 'fixed', (n) => /^(sole|lace)$/.test(n), dark);
  return out;
}
const dark = new T.MeshStandardMaterial({ color: '#1b1b1c', roughness: .7 });
