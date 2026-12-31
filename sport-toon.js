/* sport-toon.js — นักเทนนิสการ์ตูน (assets/sports/glb/toon-m.glb ปั้นด้วย tools/sports/toon/toon_game.py)
   ใช้ข้อต่อชุดเดียวกับ Athlete แต่ระยะข้อต่อเป็นของตัวการ์ตูน · ไฟล์นี้คิดท่าของกระดูกช่วย (สะบัก ไหล่ ศอก เข่า) จากข้อต่อหลักทุกเฟรม
   หน่วยในไฟล์ = เมตรของโมเดล แล้วขยายทั้งตัวด้วย SIZE · กฎเต็ม: docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const TOON = 'toon-m', SIZE = 1.08;
const A45 = Math.PI / 4, PEL = .05, SPINE = .1, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), I = new T.Quaternion();
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, cl = (x, a, b) => Math.max(a, Math.min(b, x));
/* สีตั้งต้นอยู่ในไฟล์โมเดล · ฝั่ง b เปลี่ยนชุด ผม และผิว ให้แยกสองคนออก */
const CLOTH = ['shirt', 'seam', 'trim', 'shorts'], SKIN = ['skin'], HAIR = ['hair'], LOOK = { b: { shirt: '#f1efe8', seam: '#cfcabd', trim: '#f0562b', shorts: '#232a36', hair: '#2c221d', brow: '#17110e', skin: '#dd9468' } };
let F = null;

export function toonReady() {
  if (F) return F.p; const f = F = { ok: false, part: {}, geo: {} };
  return (f.p = new GLTFLoader().loadAsync('assets/sports/glb/' + TOON + '.glb').then((g) => {
    f.rest = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => {
      if (o.isBone) f.rest[o.name] = o.getWorldPosition(new T.Vector3()); if (o.userData.lid) f.lid = o.userData.lid; if (o.userData.frame) f.racket = Object.assign({ part: {} }, o.userData);
      if (!o.isMesh) return; const m = o.material, q = { g: o.geometry, c: m.color, map: m.map, bump: m.normalMap }; if (o.isSkinnedMesh) { f.part[m.name] = q; f.names = o.skeleton.bones.map((b) => b.name); } else f.tool = Object.assign(f.tool || {}, { [m.name]: q });
    }); f.ok = true;
  }).catch((e) => { F = null; throw e; }));
}
export const toonOk = () => !!(F && F.ok);

const mats = {};
function mat(k, q) {
  return mats[k] || (mats[k] = new T.MeshStandardMaterial({ vertexColors: true, map: q && q.map || null, normalMap: q && q.bump || null, roughness: { skin: .55, hair: .6, cloth: .8 }[k] || .5 }));
}
/** รวมชิ้นที่ใช้ลายเดียวกันเป็นตาข่ายเดียว สีของแต่ละชิ้นคูณลงสีจุด */
function join(parts, names, look) {
  const all = mergeGeometries(names.filter((n) => parts[n]).map((n) => {
    const s = parts[n].g, g = new T.BufferGeometry(), c = look[n] ? new T.Color(look[n]) : parts[n].c, C = s.attributes.color, o = new Float32Array(C.count * 3);
    for (let i = 0; i < C.count; i++) { o[i * 3] = C.getX(i) * c.r; o[i * 3 + 1] = C.getY(i) * c.g; o[i * 3 + 2] = C.getZ(i) * c.b; }
    ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].forEach((k) => { if (s.attributes[k]) g.setAttribute(k, s.attributes[k]); }); g.setAttribute('color', new T.BufferAttribute(o, 3)); g.setIndex(s.index);
    if (s.morphAttributes.position) { Object.assign(g.morphAttributes, s.morphAttributes); g.morphTargetsRelative = true; } return g;
  })); all.morphTargetsRelative = true; return all;
}
function pieces(o) {
  const look = Object.assign({}, o.look === 'b' ? LOOK.b : {}, o.kit ? { shirt: o.main, seam: o.main } : {}), key = JSON.stringify(look); if (F.geo[key]) return F.geo[key];
  const own = [...SKIN, ...HAIR, ...CLOTH], rest = Object.keys(F.part).filter((n) => !own.includes(n)), P = F.part;
  return (F.geo[key] = [['skin', SKIN], ['hair', HAIR], ['cloth', CLOTH], ['plain', rest]].map(([k, n]) => [join(P, n, look), mat(k, P[n[0]])]));
}

/** ระยะข้อต่อของตัวการ์ตูน ในรูปที่ Athlete ใช้สร้างข้อต่อ */
export function toonBones() {
  const r = F.rest, v = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z], hip = r.thighL, pel = { x: 0, y: hip.y + PEL, z: 0 }, sp = { x: 0, y: pel.y + SPINE, z: 0 }, down = r.forearmL.distanceTo(r.upper_armL);
  return { pel, sp, spine: v(sp, pel), neck: v(r.neck, sp), head: v(r.head, r.neck), up: v(r.upper_armL, sp), el: [0, -down, 0], hand: [0, -r.handL.distanceTo(r.forearmL), 0], th: v(hip, pel), kn: v(r.shinL, hip), ft: v(r.footL, r.shinL) };
}
export function toonRacket() {
  const f = F.racket, B = f.frame, g = new T.Group(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(B[0], B[1], B[2]), new T.Vector3(B[3], B[4], B[5]), new T.Vector3(B[6], B[7], B[8]))), z = new T.Quaternion().setFromAxisAngle(Z, A45);
  const m = new T.Mesh(F.geo.racket || (F.geo.racket = join(F.tool, Object.keys(F.tool), {})), mat('plain')); m.castShadow = true; g.add(m);
  g.quaternion.copy(z).multiply(q); g.position.set(...f.at).applyQuaternion(z); g.userData.head = -f.sweet; return g;
}

const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), q4 = new T.Quaternion(), q5 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
/** แยกการหมุน q เป็นบิดรอบแกน ax (tw) และเหวี่ยง (sw): q = sw × tw */
function split(q, ax, sw, tw) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; tw.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (tw.lengthSq() < 1e-9) tw.identity(); else tw.normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); sw.copy(tw).invert().premultiply(q); }
const HEADC = new T.Vector3(0, .235, .01), HEADR = .265; // ทรงกลมหุ้มหัวกับผม เทียบข้อต่อหัว

export class Toon {
  constructor(a) {
    this.a = a; this.B = toonBones(); const r = F.rest; this.b = {}; this.list = F.names.map((n) => (this.b[n] = new T.Bone())); this.list.forEach((b) => { a.tilt.add(b); b.matrixAutoUpdate = true; });
    this.sk = new T.Skeleton(this.list, F.names.map((n) => new T.Matrix4().makeTranslation(-r[n].x, -r[n].y, -r[n].z)));
    this.m = pieces(a.o).map(([g, m]) => { const x = new T.SkinnedMesh(g, m); x.castShadow = true; x.receiveShadow = m !== mats.skin; /* เงาจมูกบนหน้าเล็กๆ ดูเหมือนหนวด */ x.frustumCulled = false; a.tilt.add(x); x.bind(this.sk, new T.Matrix4()); return x; });
    this.lid = [new T.Vector3(...F.lid.slice(0, 3)), new T.Vector3(...F.lid.slice(3))]; this.Q = { pel: new T.Quaternion(), sp: new T.Quaternion(), nk: new T.Quaternion(), hd: new T.Quaternion() }; this.P = { pel: new T.Vector3(), sp: new T.Vector3(), nk: new T.Vector3(), hd: new T.Vector3() };
    this.arm = [['L', 1], ['R', -1]].map(([k, l]) => ({ k, l, j: a.arm[k], ax: new T.Vector3(l * Math.SQRT1_2, -Math.SQRT1_2, 0), un: new T.Quaternion().setFromAxisAngle(Z, -l * A45), U: new T.Quaternion(), E: new T.Quaternion(), H: new T.Quaternion(), CL: new T.Quaternion(), s: new T.Vector3(), e: new T.Vector3(), w: new T.Vector3() }));
  }
  put(n, q, p, from) { const b = this.b[n], r = F.rest; b.quaternion.copy(q); b.position.copy(p); if (from) b.position.add(v1.set(r[n].x - from.x, r[n].y - from.y, r[n].z - from.z).applyQuaternion(q)); }
  /** สะบักตามแขน แล้วไล่ข้อต่อแขนจนถึงมือ (พิกัดของ tilt) */
  chain(o) {
    const r = F.rest, { l, j } = o, Q = this.Q, d = v1.set(0, this.B.hand[1], 0).applyQuaternion(j.el.quaternion); d.y += this.B.el[1]; d.applyQuaternion(j.up.quaternion).multiplyScalar(-1 / (this.B.el[1] + this.B.hand[1]));
    const up = cl(4 + 28 * (d.y + .35), 0, 32) * Math.PI / 180, fw = cl(24 * d.z - 14 * Math.min(d.x * l, 0), -14, 32) * Math.PI / 180, c = r['clavicle' + o.k], s = r['upper_arm' + o.k];
    q1.setFromAxisAngle(Y, -l * fw).multiply(q2.setFromAxisAngle(Z, l * up)); j.up.position.set(s.x - c.x, s.y - c.y, s.z - c.z).applyQuaternion(q1); j.up.position.x += c.x - this.B.sp.x; j.up.position.y += c.y - this.B.sp.y; j.up.position.z += c.z - this.B.sp.z;
    o.CL.copy(Q.sp).multiply(q1); o.U.copy(Q.sp).multiply(j.up.quaternion); o.E.copy(o.U).multiply(j.el.quaternion); o.H.copy(o.E).multiply(j.hand.quaternion);
    o.s.copy(j.up.position).applyQuaternion(Q.sp).add(this.P.sp); o.e.set(0, this.B.el[1], 0).applyQuaternion(o.U).add(o.s); o.w.set(0, this.B.hand[1], 0).applyQuaternion(o.E).add(o.e);
  }
  /** ระยะที่แขนหรือไม้ล้ำเข้าไปในหัว (ม.) */
  deep(o, c) {
    let m = -9; const at = (p, r) => { m = Math.max(m, HEADR + r - p.distanceTo(c)); };
    at(v2.lerpVectors(o.e, o.w, .5), .04); at(o.w, .05); at(v2.set(0, -.08, 0).applyQuaternion(o.H).add(o.w), .05);
    if (o.k === 'R' && this.a.tool) { const t = this.a.tool; v3.set(0, -1, 0).applyQuaternion(t.quaternion).applyQuaternion(o.H); for (const [u, r] of [[.12, .02], [.24, .07], [.36, .11], [.48, .06]]) at(v2.copy(t.position).applyQuaternion(o.H).add(o.w).addScaledVector(v3, u), r); }
    return m;
  }
  pose(a = this.a.cur) {
    const A = this.a, Q = this.Q, P = this.P, B = this.B, r = F.rest;
    Q.pel.copy(A.pel.quaternion); P.pel.copy(A.pel.position); Q.sp.copy(Q.pel).multiply(A.spine.quaternion); P.sp.copy(A.spine.position).applyQuaternion(Q.pel).add(P.pel);
    Q.nk.copy(Q.sp).multiply(A.neck.quaternion); P.nk.copy(A.neck.position).applyQuaternion(Q.sp).add(P.sp); Q.hd.copy(Q.nk).multiply(A.head.quaternion); P.hd.copy(A.head.position).applyQuaternion(Q.nk).add(P.nk);
    this.put('root', Q.pel, P.pel, B.pel); this.put('hips', Q.pel, P.pel, B.pel); q5.copy(Q.pel).slerp(Q.sp, .5); this.put('spine', q5, P.sp, B.sp); this.put('chest', Q.sp, P.sp, B.sp); this.put('neck', Q.nk, P.nk); this.put('head', Q.hd, P.hd); this.put('band_tail', Q.hd, P.hd, r.head);
    const wink = A.breath ? ss(.34, .17, Math.abs(A.breath % 8.6 - .4)) : 0; ['L', 'R'].forEach((k, i) => { q5.copy(Q.hd).multiply(q4.setFromAxisAngle(this.lid[i], wink * 43.5 * Math.PI / 180)); this.put('eyelid' + k, Q.hd, P.hd, r.head); this.b['eyelid' + k].quaternion.copy(q5); });
    const c = this.c || (this.c = new T.Vector3()); c.copy(HEADC).applyQuaternion(Q.hd).add(P.hd);
    this.arm.forEach((o) => {
      const { k, l, j, ax, un } = o; this.chain(o);
      for (let n = 0, e = this.deep(o, c); n < 5 && e > .001; n++) { // หัวการ์ตูนใหญ่กว่าคนจริง: กางแขนออกจนแขนและไม้พ้นหัว
        q3.copy(j.up.quaternion); j.up.quaternion.premultiply(q4.setFromAxisAngle(Z, -l * .1)); this.chain(o); const g = (e - this.deep(o, c)) / .1; j.up.quaternion.copy(q3).premultiply(q4.setFromAxisAngle(Z, -l * cl(e / Math.max(g, .15), 0, .35))); this.chain(o); e = this.deep(o, c);
      }
      const U = o.U.multiply(un), E = o.E.multiply(un), H = o.H.multiply(un), C = o.CL, sw = q1, tw = q2; this.put('clavicle' + k, C, P.sp); this.b['clavicle' + k].position.copy(v1.set(r['clavicle' + k].x - B.sp.x, r['clavicle' + k].y - B.sp.y, r['clavicle' + k].z - B.sp.z).applyQuaternion(Q.sp).add(P.sp));
      split(q3.copy(C).invert().multiply(U), ax, sw, tw); q3.copy(I).slerp(tw, .2).premultiply(sw); q4.copy(I).slerp(q3, .5).premultiply(C); this.put('deltoid' + k, q4, o.s); q4.copy(I).slerp(tw, .3).premultiply(sw).premultiply(C); this.put('upper_arm_twist' + k, q4, o.s); this.put('upper_arm' + k, U, o.s);
      q4.copy(U).slerp(E, .5); this.put('elbow' + k, q4, o.e); this.put('forearm' + k, E, o.e); split(q3.copy(E).invert().multiply(H), ax, sw, tw); q4.copy(I).slerp(tw, .85).premultiply(E); this.put('forearm_twist' + k, q4, o.e); this.b['forearm_twist' + k].position.copy(v1.subVectors(r['forearm_twist' + k], r['forearm' + k]).applyQuaternion(E).add(o.e)); this.put('hand' + k, H, o.w);
    });
    [['L', A.leg.l], ['R', A.leg.r]].forEach(([k, j]) => {
      const h = v2.copy(j.th.position).applyQuaternion(Q.pel).add(P.pel); q1.copy(Q.pel).multiply(j.th.quaternion); q2.copy(q1).multiply(j.kn.quaternion); q3.copy(q2).multiply(j.ft.quaternion);
      q4.copy(Q.pel).slerp(q1, .5); this.put('thigh_mid' + k, q4, h); this.put('thigh' + k, q1, h); const n = v3.copy(j.kn.position).applyQuaternion(q1).add(h); q4.copy(q1).slerp(q2, .5); this.put('knee' + k, q4, n); this.put('shin' + k, q2, n); h.copy(j.ft.position).applyQuaternion(q2).add(n); this.put('foot' + k, q3, h); this.put('toe' + k, q3, h, r['foot' + k]);
    });
    const open = Math.max(ss(45, 100, Math.max(Math.abs(a[7]), Math.abs(a[11]), a[12])), 0) * (1 - ss(12, 26, a[5])); this.m.forEach((m) => { if (m.morphTargetDictionary) m.morphTargetInfluences[0] = 1 - open; });
  }
}
/** พื้นรองเท้าเทียบข้อเท้า [ใต้, หน้า, หลัง] (ม.) */
export const SOLE = [-.09, .24, -.07];
