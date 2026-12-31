/* sport-human.js — ร่างกายนักกีฬา: ตาข่ายคนจริง (MakeHuman CC0) หุ้มกระดูก + ชุดจากรูปเป็นเปลือกอีกชั้น
   ข้อมูล: assets/sports/human.bin (สร้างโดย tools/sports/human.py) · ลาย human-{m,f}.webp (ผิว/หน้า/ผม) + wear-*.webp (ชุด: ซ้ายหน้า ขวาหลัง, tools/sports/body.py)
   ลายเก็บเป็นค่าเทียบสีเฉลี่ย: ผิว × cA · ผม × cB · ในชุด แดง = cC (สีทีม) เทาขาว = cB (สีพื้น) · docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY } from './sport-body.js';

export const A36 = Math.atan2(120, 164), SX = [.183, .163], HX = [.09, .083];   // ร่างพัก: แขนกาง 36° · [ชาย, หญิง]
const sm = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const lin = (c, k) => { const q = new T.Color(c); return [q.r * k, q.g * k, q.b * k]; };
/* กระดูกครึ่งทาง: [แม่, ลูก] หมุนครึ่งหนึ่งของลูก ข้อต่อจึงไม่ยุบ (ลำดับ = กระดูกที่ 16…23) */
export const HALF = [[1, 4], [1, 7], [4, 5], [7, 8], [0, 10], [0, 13], [10, 11], [13, 14]];

/* ───────── โหลด ───────── */
let H = null, hp = null; const texes = {}, mats = {}, WEAR = Object.keys(BODY.wear);
function load() {
  return hp || (hp = fetch('assets/sports/human.bin').then((r) => { if (!r.ok) throw Error('human.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then((b) => {
    const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), C = { uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array, int8: Int8Array }; H = { y: h.y };
    Object.keys(h).forEach((k) => { if (k !== 'y') H[k] = new C[h[k][2]](b, 4 + n + h[k][0], h[k][1]); });
  }).catch((e) => { hp = null; throw e; }));
}
function tex(k) {
  if (texes[k]) return texes[k].t; const o = texes[k] = {};
  o.p = new Promise((ok) => { o.t = new T.TextureLoader().load('assets/sports/' + k + '.webp', ok, undefined, ok); });
  o.t.colorSpace = T.SRGBColorSpace; o.t.flipY = false; o.t.anisotropy = 8; return o.t;
}
/** รอตาข่าย + ลายก่อนวาดเฟรมแรก · L = ชื่อชุดที่ต้องใช้ (ไม่ส่ง = ทุกชุด) */
export const bodyReady = (wear) => { const L = ['human-m', 'human-f'].concat((wear || WEAR).map((k) => 'wear-' + k)); L.forEach(tex); return Promise.all(L.map((k) => texes[k].p).concat(load())); };

/** วัสดุใช้ร่วมกันทุกคนที่ใส่ชุดเดียวกัน · f = เพศ (ผิว) หรือชื่อชุด */
export function bodyMat(f) {
  const wear = typeof f === 'string', k = wear ? 'wear-' + f : f ? 'human-f' : 'human-m'; if (mats[k]) return mats[k];
  const m = mats[k] = new T.MeshStandardMaterial({ map: tex(k), roughness: wear ? .82 : .58, metalness: 0, side: wear ? T.DoubleSide : T.FrontSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cA;attribute vec3 cB;varying vec3 vCA;varying vec3 vCB;' + (wear ? 'attribute vec3 cC;varying vec3 vCC;' : '') + (wear ? 'varying float vNz;' : 'attribute float cut;varying float vCut;')).replace('#include <uv_vertex>', '#include <uv_vertex>\nvCA=cA;vCB=cB;' + (wear ? 'vCC=cC;vNz=normal.z;' : 'vCut=cut;')); if (!wear) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*(mvPosition-vec4(0.,0.,.008,0.));gl_Position.z=q.z/q.w*gl_Position.w;}'); // ผิวถอยหลังผ้า 8 มม. เฉพาะความลึก กันทะลุเสื้อ
   ;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCA;varying vec3 vCB;' + (wear ? 'varying vec3 vCC;varying float vNz;' : 'varying float vCut;')).replace('#include <map_fragment>', (wear ? 'vec4 bt=mix(texture2D(map,vec2(1.-vMapUv.x*.5,vMapUv.y)),texture2D(map,vec2(vMapUv.x*.5,vMapUv.y)),smoothstep(-.22,.22,vNz));' : 'vec4 bt=texture2D(map,vMapUv);') + (wear
      ? 'if(bt.a>.89)discard;float n=min(bt.r,min(bt.g,bt.b)),rd=max(0.,bt.r-max(bt.g,bt.b));diffuseColor.rgb*=n*vCB+rd*vCC+(bt.rgb-vec3(n+rd,n,n));' // ผิวในรูปชุด = โปร่ง เห็นร่างข้างใน
      : 'float sk=smoothstep(.82,.96,bt.a);diffuseColor.rgb*=mix(bt.rgb*vCB,mix(vec3(.5),bt.rgb,smoothstep(2.,60.,vCut))*vCA,sk);'));
    // แสงนุ่มแบบภาพสตูดิโอ: เอียงแนวรับแสงเข้าหากล้อง + สว่างในเงา
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,vec3(0.,.25,.97),.38));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.2;');
  };
  m.customProgramCacheKey = () => 'sport-human' + wear; return m;
}

/* ───────── ตาข่ายร่าง ───────── */
const Q = 1 / 25000, HEAD = 0, TRUNK = 1, ARM = 2, LEG = 3, HAND = 4, FOOT = 5;
function skin4() { // น้ำหนักกระดูก + กระดูกครึ่งทาง (ใช้ร่วมทุกคน)
  if (H.si2) return; const n = H.part.length, I = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = {}; for (let k = 0; k < 4; k++) if (H.sw[i * 4 + k]) w[H.si[i * 4 + k]] = H.sw[i * 4 + k] / 255;
    HALF.forEach(([a, c], j) => { if (w[a] && w[c]) { const t = 1.5 * Math.min(w[a], w[c]); w[16 + j] = t; w[a] -= t / 2; w[c] -= t / 2; } });
    const L = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((x, y) => x + y[1], 0); L.forEach(([b, v], k) => { I[i * 4 + k] = +b; W[i * 4 + k] = v / s; });
  }
  H.si2 = I; H.sw2 = W;
}
function normals(P) { // เรียบข้ามรอยต่อลาย: รวมตามจุดยอดเดิม
  const N = new Float32Array(P.length), A = new Float32Array(15000 * 3), I = H.idx, V = H.weld;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const w = V[I[t + k]] * 3; A[w] += x; A[w + 1] += y; A[w + 2] += z; }
  }
  for (let i = 0; i < V.length; i++) { const w = V[i] * 3, l = Math.hypot(A[w], A[w + 1], A[w + 2]) || 1; N[i * 3] = A[w] / l; N[i * 3 + 1] = A[w + 1] / l; N[i * 3 + 2] = A[w + 2] / l; } return N;
}
/** ให้ sport-face.js ทำ morph บนตาข่ายเดียวกัน */
export const headMesh = () => ({ weld: H.weld, normals });
const tri = {}; // ดัชนีสามเหลี่ยมเฉพาะบางส่วน
function pick(src, key, ok) { const k = src + key; if (tri[k]) return tri[k]; const I = H[src], out = []; for (let t = 0; t < I.length; t += 3) if (ok(H.part[I[t]] & 7, I[t], I[t + 1], I[t + 2])) out.push(I[t], I[t + 1], I[t + 2]); return (tri[k] = new T.BufferAttribute(new Uint16Array(out), 1)); }
const base = {}; // ตำแหน่ง/เส้นตั้งฉาก/ลาย ต่อเพศ × ท่ามือ
function shape(g, hands, flat) { // flat = ใส่หมวก ผมแนบหัว
  const k = g + hands + (flat ? 1 : ''); if (base[k]) return base[k]; skin4(); const p = H['p' + g], P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] * Q;
  if (flat) { const d = H['b' + g]; H.hairv.forEach((v, i) => { for (let c = 0; c < 3; c++) P[v * 3 + c] -= d[i * 3 + c] * Q * .8; }); }
  const D = [H['relax' + g], H['fist' + g]]; H.hand.forEach((v, i) => { const d = D[+hands[H.part[v] >> 3]]; for (let c = 0; c < 3; c++) P[v * 3 + c] += d[i * 3 + c] * Q; }); // hands = '<ขวา><ซ้าย>' 0 คลาย 1 กำ
  const U = new Float32Array(p.length / 3 * 2), u = H['u' + g], s = H['s' + g], C = BODY.wcell, B = BODY.wear['swim' + (g === 'm' ? '-m' : '')], R = { [TRUNK]: B.trunk, [ARM]: B.arm, [LEG]: B.leg }, N = { [TRUNK]: 'trunk', [ARM]: 'arm', [LEG]: 'leg' };
  for (let i = 0; i < s.length; i++) {
    const q = H.part[i] & 7, y = s[i] * Q, a = u[i] / 65535;
    if (q === HEAD) { U[i * 2] = a; U[i * 2 + 1] = Math.min(.996, (H.y[0] - y) / (H.y[0] - H.y[1])) * .5; }
    else if (N[q]) { const c = C[N[q]], r = R[q], v = Math.max(0, Math.min(1, (r[0][0] - y) / (r[0][0] - r[r.length - 1][0]))); U[i * 2] = c[0] + a * c[2]; U[i * 2 + 1] = .5 + .5 * (c[1] + v * c[3]); }
    else { U[i * 2] = .25; U[i * 2 + 1] = .5 + .5 * (g === 'm' ? .9 : .5); } // มือ เท้า = สีผิวเรียบ
  }
  return (base[k] = { P, U, N: normals(P), cut: Float32Array.from(H['c' + g]) });
}
function geom(P, N, U, idx, col) {
  const g = new T.BufferGeometry(), n = P.length / 3; g.setAttribute('position', P.isBufferAttribute ? P : new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(H.si2, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(H.sw2, 4));
  Object.keys(col).forEach((k) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(col[k], i * 3); g.setAttribute(k, new T.BufferAttribute(a, 3)); }); g.setIndex(idx); return g;
}
const alt = (g, idx) => { const q = new T.BufferGeometry(); Object.keys(g.attributes).forEach((k) => q.setAttribute(k, g.attributes[k])); q.setIndex(idx); return q; };

/** ร่าง (ผิว หน้า ผม มือ เท้า) → { hi, lo } ตาข่ายละเอียด/หยาบ ใช้จุดยอดชุดเดียวกัน */
export function buildHuman(o) {
  const g = o.f ? 'f' : 'm', b = shape(g, o.gloves ? '11' : (o.tool || o.fist ? '1' : '0') + (o.fist ? '1' : '0'), o.cap || o.helmet), h1 = new T.Color(o.hair), k = [!!o.gloves, !!o.shoe, !!o.cap].join(), ok = (p) => !(p === HAND && o.gloves) && !(p === FOOT && o.shoe);
  const G = geom(b.P, b.N, b.U, pick('idx', k, ok), { cA: lin(o.skin, 2), cB: [h1.r * 7, h1.g * 7, h1.b * 7] }); G.setAttribute('cut', new T.BufferAttribute(b.cut, 1)); return { hi: G, lo: alt(G, pick('lod', k, ok)) };
}

/** จุดบนหน้าตัดของชุดที่ระดับ y, มุม u → [x, z, กลางx] */
function ring(rows, y, u, n) {
  const m = rows.length - 1, f = Math.max(0, Math.min(m, (rows[0][0] - y) / (rows[0][0] - rows[m][0]) * m)), i = Math.min(m - 1, f | 0), k = f - i, a = rows[i], b = rows[i + 1], v = (j) => a[j] + (b[j] - a[j]) * k, t = u * Math.PI * 2, c = Math.sin(t), s = -Math.cos(t), q = (w) => Math.sign(w) * Math.pow(Math.abs(w), 2 / n);
  return [q(c) * (c > 0 ? v(3) : v(4)) + v(1), q(s) * (s > 0 ? v(5) : v(6)), v(1)];
}
let near = null; // เพื่อนบ้านของจุดยอดเดิม
/** ปรับผิวให้เรียบแบบผ้าขึง: ไม่ลงต่ำกว่าร่าง + min */
function relax(P, P0, N0, times, min, chest) { // min = ตัวเลข หรือรายจุดยอดเดิม
  const V = H.weld, I = H.idx, n = V.length; if (!near) { near = Array.from({ length: 15000 }, () => new Set()); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = V[I[t + k]], b = V[I[t + (k + 1) % 3]]; near[a].add(b); near[b].add(a); } near = near.map((s) => [...s]); }
  let A = new Float32Array(45000), B0 = new Float32Array(45000), N = new Float32Array(45000), B = new Float32Array(45000); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { A[V[i] * 3 + c] = P[i * 3 + c]; B0[V[i] * 3 + c] = P0[i * 3 + c]; N[V[i] * 3 + c] = N0[i * 3 + c]; }
  const K = new Float32Array(13380).fill(.7); if (chest) for (let v = 0; v < 13380; v++) { const i = v * 3; if (B0[i + 2] > .03 && Math.abs(B0[i]) < .15 && B0[i + 1] > .2 && B0[i + 1] < .45) K[v] = .7 * sm(Math.hypot(Math.abs(B0[i]) - chest, B0[i + 1] - .32) / .05 - 1); } // วงจุดซ้อนกลางอก: การเกลี่ยแบบเท่ากันทำให้แหลม ใช้ผิวร่างที่เรียบอยู่แล้ว
  for (let q = 0; q < times; q++) { for (let v = 0; v < 13380; v++) { const L = near[v], m = L.length; if (!m) continue; let x = 0, y = 0, z = 0; for (let k = 0; k < m; k++) { const j = L[k] * 3; x += A[j]; y += A[j + 1]; z += A[j + 2]; } const i = v * 3; const h = K[v]; x = A[i] * (1 - h) + x / m * h; y = A[i + 1] * (1 - h) + y / m * h; z = A[i + 2] * (1 - h) + z / m * h;
    const d = (min.length ? min[v] : min) - (x - B0[i]) * N[i] - (y - B0[i + 1]) * N[i + 1] - (z - B0[i + 2]) * N[i + 2]; if (d > 0) { x += N[i] * d; y += N[i + 1] * d; z += N[i + 2] * d; } B[i] = x; B[i + 1] = y; B[i + 2] = z; } const t = A; A = B; B = t; }
  // ร่องด้านหลังสะโพก: ตาข่ายที่ดันออกตามผิวอาจพับกลับด้าน → เกลี่ยเฉพาะสามเหลี่ยมที่พับจนหาย
  const at = (v, c) => A[v * 3 + c], back = []; for (let t = 0; t < I.length; t += 3) { const v = V[I[t]], j = v * 3; if (v < 13380 && Math.abs(B0[j]) < .05 && B0[j + 1] > -.34 && B0[j + 1] < -.08 && B0[j + 2] < 0) back.push(t); }
  for (let q = 0; q < 150; q++) { const bad = new Set(); for (const t of back) { const a = V[I[t]], b = V[I[t + 1]], c = V[I[t + 2]]; if ((at(b, 0) - at(a, 0)) * (at(c, 1) - at(a, 1)) - (at(b, 1) - at(a, 1)) * (at(c, 0) - at(a, 0)) > 0) bad.add(a).add(b).add(c); }
    if (!bad.size) break; for (const v of bad) for (let c = 0; c < 3; c++) { let x = 0; for (const k of near[v]) x += at(k, c); A[v * 3 + c] = x / near[v].length; } }
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = A[V[i] * 3 + c];
}
/* จุดบนรูปด้านหน้า (px) ของแต่ละจุดในท่าพัก: กระดูกท่อนละหนึ่งการแปลง ผสมตามน้ำหนักกระดูก — ต้องตรงกับ pixels() ใน tools/sports/human.py */
const PX = .00138, CX = [476.5, 459.5], JT = [[[343.9, 363.6], [243, 548], [141.3, 729.9], [381, 744], [383, 1050], [368.4, 1330]], [[341.4, 363.6], [241, 535], [144.1, 699.7], [377, 700], [373.5, 1086.4], [370, 1344.6]]];
const ARMS = { 'judo-m': [[343.9, 363.6], [276, 546], [211, 721]], 'bjj-m': [[343.9, 363.6], [282, 550], [222, 729]] }; // รูปที่แขนแนบตัวกว่ารูปอื่น
/* กันจุดบนลำตัว/ขาอ่านสีเลยเงาตัวไปถึงมือ */
const edge = (wear) => { const E = BODY.wear[wear].edge; return (dx, py) => { const k = Math.max(0, Math.min(E.length - 1.001, (py - BODY.box[1]) / 16)), i = k | 0, m = Math.min(E[i], E[i + 1]) - 4; return Math.max(-m, Math.min(m, dx)); }; };
function pix(P, N, f, wear) {
  const n = P.length / 3, U = new Float32Array(n * 2), J = (ARMS[wear] || []).concat(JT[f].slice((ARMS[wear] || []).length)), cx = CX[f], sx = SX[f], hx = HX[f], ux = -Math.sin(A36), uy = -Math.cos(A36), [X0, T0, B0] = BODY.box, lim = edge(wear);
  const seg = (ax, ay, dx, dy, l, p, q) => { const ex = q[0] - p[0], ey = q[1] - p[1], m = Math.hypot(ex, ey); return (x, y) => { const t = ((x - ax) * dx + (y - ay) * dy) / l, o = (-(x - ax) * dy + (y - ay) * dx) / PX; return [p[0] + t * ex + o * ey / m, p[1] + t * ey - o * ex / m]; }; };
  const up = seg(-sx, .475, ux, uy, .28, J[0], J[1]), lo = seg(-sx + ux * .28, .475 + uy * .28, ux, uy, .27, J[1], J[2]), th = seg(-hx, -.05, 0, -1, .42, J[3], J[4]), sh = seg(-hx, -.47, 0, -1, .41, J[4], J[5]), B = { 4: up, 5: lo, 6: lo, 7: up, 8: lo, 9: lo, 10: th, 11: sh, 12: sh, 13: th, 14: sh, 15: sh };
  for (let i = 0; i < n; i++) {
    const e_ = (1 - Math.abs(N[i * 3 + 2])) * PX * 7, x = P[i * 3] - N[i * 3] * e_, y = P[i * 3 + 1] - N[i * 3 + 1] * e_; let a = 0, b = 0, t = 0; // ขอบตัว: อ่านสีลึกเข้ามา 7 px
    for (let k = 0; k < 4; k++) { const w = H.sw[i * 4 + k], e = H.si[i * 4 + k]; if (!w) continue; t += w; if (e < 4) { a += w * (cx + lim(x / PX, 744 - (y + .05) / PX)); b += w * (744 - (y + .05) / PX); } else { const l = e < 7 || (e > 9 && e < 13), q = B[e](l ? -x : x, y); const X = e > 9 ? cx + lim(q[0] - cx, q[1]) : q[0]; a += w * (l ? 2 * cx - X : X); b += w * q[1]; } }
    U[i * 2] = (a / t - cx + X0) / (2 * X0); U[i * 2 + 1] = (b / t - T0) / (B0 - T0);
  } return U;
}
const shells = {};
const SKIRT = /^(tennis|golf|dance)$/;
function shell(o) { // เปลือกชุด: ร่างเดิมพองออกตามขอบชุดในรูป
  if (shells[o.wear]) return shells[o.wear]; const g = o.f ? 'f' : 'm', b = shape(g, '00'), W = BODY.wear[o.wear], R = { [TRUNK]: W.trunk, [ARM]: W.arm, [LEG]: W.leg }, n = H.part.length, P = b.P.slice(), u = H['u' + g], s = H['s' + g], sx = SX[o.f ? 1 : 0], hx = HX[o.f ? 1 : 0], ca = Math.cos(A36), sa = Math.sin(A36), sk = SKIRT.test(o.wear);
  const D = new Float32Array(15000 * 3), K = new Uint8Array(15000);
  for (let i = 0; i < n; i++) {
    let q = H.part[i] & 7; if (q === HAND) q = ARM; if (q === FOOT) q = LEG; if (q === HEAD) q = TRUNK; const left = H.part[i] >> 3, m = left ? -1 : 1, rows = R[q], y0 = H.part[i] & 7 === HEAD ? .5 : s[i] * Q, y = (H.part[i] & 7) === HEAD ? P[i * 3 + 1] - .09 : y0, a = u[i] / 65535;
    // ทิศออกจากแกนของส่วน
    let x = P[i * 3] * m, yy = P[i * 3 + 1], z = P[i * 3 + 2], lx, w; if (q === TRUNK) lx = x * m; else if (q === ARM) lx = (x + sx) * ca + (yy - .475) * -sa; else lx = x + hx;
    const t = ring(rows, y, a, q === TRUNK ? 2.35 : 2), dm = Math.hypot(lx - t[2], z) || 1e-4, dt = Math.hypot(t[0] - t[2], t[1]); let arm = 0, leg = 0; for (let k = 0; k < 4; k++) { const e = H.si[i * 4 + k], f = H.sw[i * 4 + k] / 255; if (e === 4 || e === 7) arm += f; if (e === 10 || e === 13) leg += f; }
    let ex = Math.max(.0045, Math.min(q === TRUNK ? .05 : .045, dt - dm)); if (q === TRUNK) ex = .0045 + (ex - .0045) * (1 - sm(arm * 3)) * sm((.36 - y) / .08) * (sk && y < 0 ? 0 : 1); if (q === ARM) ex = .0045 + (ex - .0045) * sm((-y + .0) / .12); if (sk && q === LEG) ex = .0045;
    const f = ex / dm, dx = (lx - t[2]) * f, dz = z * f; let X, Y = 0; if (q === TRUNK) X = dx; else if (q === ARM) { X = dx * ca * m; Y = -dx * sa; } else X = dx * m;
    const k = H.weld[i]; D[k * 3] += X; D[k * 3 + 1] += Y; D[k * 3 + 2] += dz; K[k]++;
  }
  for (let i = 0; i < n; i++) { const k = H.weld[i]; for (let c = 0; c < 3; c++) P[i * 3 + c] += D[k * 3 + c] / K[k]; }
  const mn = new Float32Array(15000); for (let k = 0; k < 15000; k++) if (K[k]) mn[k] = Math.max(.004, Math.hypot(D[k * 3], D[k * 3 + 1], D[k * 3 + 2]) / K[k] * .7);
  relax(P, b.P, b.N, o.f ? 30 : 14, mn, .09);
  const S = P.slice(); relax(S, b.P, b.N, 18, -1, .09); const N = normals(S); // เงาของผ้าใช้ผิวที่เรียบกว่าตัวจริง
  return (shells[o.wear] = { P, U: pix(P, N, o.f ? 1 : 0, o.wear), N, sk });
}
/** ชุดกีฬาจากรูป: o.wear = ชื่อชุด, o.main = สีทีม (แทนแดง), o.base = สีพื้น (แทนขาว) */
export function buildShell(o) {
  const b = shell(o), col = { cA: [1, 1, 1], cB: lin(o.base || '#ffffff', 1.15), cC: lin(o.main || '#d62f36', 1.55) }, G = geom(b.P, b.N, b.U, pick('idx', 'wear', (p) => p !== HAND && p !== FOOT), col), r = { hi: G, lo: G };
  if (b.sk) r.skirt = skirt(o, col); return r;
}
/** กระโปรง: ท่อจากเอวลงชายตามขอบในรูป เนื้อผ้าตามต้นขา */
function skirt(o, col) {
  const all = BODY.wear[o.wear].trunk, L = all.length - 1, i0 = all.findIndex((r) => r[0] < -.02), nu = 48, P = [], U = [], I = [], X = [], W = [], cx = BODY.box, lim = edge(o.wear); let j = 0;
  for (let i = i0; i <= L; i++, j++) { const r = all[i], y = r[0]; for (let k = 0; k <= nu; k++) {
    const u = k / nu, t = ring(all, y, u, 2.35), e = 1.025 + .05 * (j / (L - i0)), wv = o.wear === 'dance' ? 1 + .05 * Math.sin(u * Math.PI * 22) * (j / (L - i0)) : 1; P.push(t[0] * e * wv, y + .09, t[1] * e * wv); U.push(.5 + lim(t[0] / PX, 744 - (y + .14) / PX) / (2 * cx[0]), (744 - (y + .14) / PX - cx[1]) / (cx[2] - cx[1]));
    const q = .8 * sm((-y - .1) / .2), s = sm(t[0] / .12 + .5), h = .5; X.push(0, 10, 13, 0); W.push(1 - q, q * s, q * (1 - s), 0); if (i < L && k < nu) { const a = j * (nu + 1) + k, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } }
  const g = new T.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.Uint8BufferAttribute(X, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals();
  Object.keys(col).forEach((k) => { const a = []; for (let i = 0; i < n; i++) a.push(...col[k]); g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); }); return g;
}

/* ───────── ของสวม (เกาะกระดูกเดียว พิกัดของกระดูกนั้น) ───────── */
const M = (c, r, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .6 : r }, o)), mc = {};
const mat = (c, r) => mc[c + r] || (mc[c + r] = M(c, r)); const gc = {}; const geo = (k, f) => gc[k] || (gc[k] = f());
const sculpt = (g, f) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, ...f(q.getX(i), q.getY(i), q.getZ(i))); g.computeVertexNormals(); return g; };
const add = (p, g, m, x, y, z) => { const q = new T.Mesh(g, m); q.position.set(x || 0, y || 0, z || 0); q.castShadow = true; p.add(q); return q; };

/** นวมมวย: กำปั้นใหญ่ นิ้วโป้งแนบ ข้อมือรัด */
export function glove(hand, s, color) {
  const g = new T.Group(); hand.add(g); const L = mat(color, .38);
  add(g, geo('glove', () => sculpt(new T.SphereGeometry(1, 26, 20), (x, y, z) => { const k = y < 0 ? 1.06 - .12 * y * y : 1 - .3 * y * y; return [x * .05 * k + (y < 0 ? .006 * (1 - z * z) : 0), y * .083, z * .064 * k + (y < -.2 ? .008 : 0)]; })), L, 0, -.075, .004);
  const t = add(g, geo('thumb', () => { const q = new T.CapsuleGeometry(.021, .05, 6, 12); return q; }), L, -s * .026, -.055, .05); t.rotation.set(-.28, 0, -s * .1);
  add(g, geo('cuff', () => new T.CylinderGeometry(.04, .045, .085, 22, 1)), L, 0, .03, 0); add(g, geo('strap', () => new T.CylinderGeometry(.0445, .0465, .032, 22, 1, true)), mat(color, .6), 0, .036, 0);
}
/** รองเท้ากีฬา: ตัวรองเท้า + พื้น + ลิ้นและเชือก · จุดกำเนิด = ข้อเท้า พื้นที่ y -.055 */
export function shoe(ft, s, color, o) {
  const g = new T.Group(); ft.add(g); g.scale.x = s; const up = (h, bot, w, f) => { // หน้าตัดไล่ส้น → ปลาย
    const Z = [[-.066, .2, .3], [-.06, .8, .62], [-.04, 1, .78], [-.01, 1.02, .82], [.03, .93, .84], [.07, .7, .94], [.11, .52, 1.02], [.145, .42, .98], [.172, .32, .76], [.186, .2, .36]], P = [], I = [], n = 18;
    Z.forEach(([z, hh, ww], j) => { for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, x = Math.sin(t), y = Math.cos(t), top = bot + (h - bot) * hh, m = (top + bot) / 2, q = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p); P.push(q(x, .75) * w * ww + .006 * Math.max(0, z) / .12 * (z > 0 ? 1 : 0), m + q(y, f || (y < 0 ? .35 : .85)) * (top - bot) / 2, z); if (j < Z.length - 1 && i < n) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } });
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return q; };
  const hi = o && o.boot; add(g, geo('shoeUp', () => up(.045, -.042, .046)), mat(color, .5)); add(g, geo('shoeSole', () => up(-.03, -.056, .05, .3)), mat(o && o.sole || (color === '#f3f1ea' ? '#c9ccd4' : '#f4f4f2'), .8));
  add(g, geo('shoeCollar', () => { const q = new T.CylinderGeometry(.042, .046, .05, 20, 1, true); q.scale(1, 1, 1.12); return q; }), mc['c' + color] || (mc['c' + color] = M(color, .6, { side: T.DoubleSide })), 0, .03, -.012);
  if (!hi) for (let i = 0; i < 4; i++) { const l = add(g, geo('lace', () => new T.CapsuleGeometry(.0028, .034, 3, 6)), mat('#f4f4f2', .8), .003, .036 - i * .0125, .034 + i * .0165); l.rotation.set(0, i % 2 ? .25 : -.25, Math.PI / 2); }
}
/* ของสวมหัวหุ้มจากทรงหัวจริง: [ระยะพอง, รอบปรับเรียบ, ผมแนบ, ขอบเขต(x,y,z) บวก = มีของ] · พิกัดกระดูกหัว */
const face = (x, y, z, w, h, c) => (z < -.01 ? 1 : (Math.hypot(x / w, (y - c) / h) - 1) * .06);
const HATS = {
  cap: [.011, 14, 1, (x, y, z) => y - .022 - .2 * z], swim: [.005, 10, 1, (x, y, z) => y + .012 - .5 * Math.max(z, -.03)], bike: [.026, 24, 1, (x, y, z) => y - .034 - .1 * z],
  guard: [.02, 16, 1, (x, y, z) => Math.min(face(x, y, z, .062, .074, -.022), y + .082 - .25 * Math.max(0, z))], mongkhon: [.013, 18, 0, () => 1, .011], band: [.008, 18, 0, () => 1, .016],
  ears: [.02, 10, 1, (x, y, z) => .042 - Math.hypot(y + .012, z + .002)]
};
const hm = {};
function hatMat(color, kind) {
  const w = HATS[kind][4], k = color + (kind === 'bike') + (w || ''); if (hm[k]) return hm[k]; const m = hm[k] = M(color, kind === 'bike' ? .35 : .6, { side: T.DoubleSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cut;varying float vCut;varying vec3 vP;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCut=cut;vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;varying vec3 vP;').replace('#include <map_fragment>', 'if(vCut<0.)discard;' + (w ? 'if(abs(vP.y-.044-.16*vP.z)>' + w + ')discard;' : '') + (kind === 'bike' ? 'if(abs(fract(vP.x/.036)-.5)<.2&&vP.y>.075-.02*cos(vP.z*40.)&&abs(vP.x)<.07)diffuseColor.rgb=vec3(.02);' : '')); };
  m.customProgramCacheKey = () => 'sport-hat' + (kind === 'bike') + (w || ''); return m;
}
/** kind: cap swim bike guard mongkhon band ears */
export function hat(head, kind, color, f, trim) {
  const [off, it, flat, fn] = HATS[kind], G = geo('hat' + kind + (f ? 1 : 0), () => {
    const b = shape(f ? 'f' : 'm', '00', flat), P = b.P.slice(), n = P.length / 3; relax(P, b.P, b.N, it, off * .7); const N = normals(P), cut = new Float32Array(n), ok = new Uint8Array(n), S = tri.head || (tri.head = (() => { const L = []; for (let t = 0; t < H.idx.length; t += 3) if ((H.part[H.idx[t]] & 7) === HEAD && H.weld[H.idx[t]] < 13380) L.push(H.idx[t], H.idx[t + 1], H.idx[t + 2]); return L; })());
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * off * .6; P[i * 3 + 1] -= .73; cut[i] = fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); ok[i] = cut[i] > -.02; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('cut', new T.BufferAttribute(cut, 1)); const L = []; for (let t = 0; t < S.length; t += 3) if (ok[S[t]] || ok[S[t + 1]] || ok[S[t + 2]]) L.push(S[t], S[t + 1], S[t + 2]); g.setIndex(L); return g; });
  const m = add(head, G, hatMat(color, kind)); m.castShadow = false;
  if (kind === 'cap') { const b = add(head, geo('brim', () => sculpt(new T.CylinderGeometry(1, 1, .005, 30, 1, false, -Math.PI / 2, Math.PI), (x, y, z) => [x * .074, y - .016 * x * x, z * .078 - (1 - z) * .0])), mat(trim || color, .8), 0, .052, f ? .098 : .108); b.rotation.x = .2; add(head, geo('btn', () => new T.SphereGeometry(.008, 8, 6)), mat(trim || color, .8), 0, f ? .125 : .13, 0); }
}
/** เส้นผมเป็นช่อ: ท่อเรียวตามเส้นโค้ง C รัศมี r แบนตามแนวรัศมีหัว */
function lock(pts, r, seg, thin) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), q = new T.TubeGeometry(c, seg, r, 5), p = q.attributes.position, C = c.getSpacedPoints(seg);
  for (let k = 0; k < p.count; k++) { const j = Math.floor(k / 6), t = j / seg, w = t < .2 ? .45 + t * 2.75 : t > .55 ? Math.max(.03, 1 - Math.pow((t - .55) / .45, 1.5)) : 1, o = C[j], v = [p.getX(k) - o.x, p.getY(k) - o.y, p.getZ(k) - o.z]; let d = 0, l = 1; if (thin) { const n = [o.x, o.y - .02, o.z - .036]; l = Math.hypot(...n); n.forEach((x, i) => { d += x / l * v[i]; }); n.forEach((x, i) => { v[i] -= x / l * d * thin; }); } p.setXYZ(k, o.x + v[0] * w, o.y + v[1] * w, o.z + v[2] * w); }
  q.computeVertexNormals(); return q;
}
const rnd = (i) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); }, nil = () => new T.BufferAttribute(new Float32Array(0), 3), none = new T.BufferGeometry().setAttribute('position', nil()).setAttribute('normal', nil()); // มีช่องข้อมูลครบแม้ว่าง ไม่งั้น three คอมไพล์เชเดอร์แยกให้ผมที่ถูกซ่อน
function hair(head, key, color, f) { const g = geo(key, () => mergeGeometries(f())), m = add(head, g, mat(color, .5)); m.userData.lod = { hi: g, lo: key === 'pony' ? g : none }; }
/** หางม้ามัดสูง + ปอยผมข้างหน้า */
export function pony(head, color, bare) {
  hair(head, 'pony', color, () => Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, r = .009 + .014 * rnd(i), x = Math.cos(a) * r, y = Math.sin(a) * r, l = .2 + .07 * rnd(i + 5); return lock([[x * .4, .072 + y * .4, -.022], [x, .09 + y, -.072], [x * 1.5, .06 + y, -.112], [x * 1.8, .06 - l * .5, -.122 + y], [x * .9, .06 - l, -.098 + y * .7]], .0125, 12); }));
  if (bare) hair(head, 'wisp', color, () => [-1, 1].flatMap((s) => [0, 1, 2].map((i) => lock([[s * .045, .088 - i * .012, .118 - i * .02], [s * (.072 + i * .003), .04, .112 - i * .018], [s * (.083 + i * .002), -.02, .092 - i * .014], [s * (.078 + i * .005), -.085 - .02 * rnd(i), .08 - i * .012]], .0042, 10))));
  add(head, geo('tie', () => new T.TorusGeometry(.0165, .0075, 8, 16)), mat('#15181f', .7), 0, .083, -.05).rotation.x = .45;
}
/** ผมสั้นเป็นช่อชี้ (ชาย): ช่อไล่จากขวัญลงรอบหัว · low = มีผ้าคาด ผมสั้นเหนือผ้า */
export function crop(head, color, low) {
  hair(head, 'crop' + (low ? 1 : 0), color, () => { const L = []; for (let j = 0; j < 4; j++) for (let i = 0, n = 9 + j * 4; i < n; i++) {
    const e = rnd(i * 7 + j * 31), th = (i + e * .7) / n * Math.PI * 2, front = Math.max(0, Math.cos(th)), a0 = .08 + j * .27, a1 = Math.min(a0 + .62 + .2 * e, low ? .95 : 1.62 - .5 * front - .1 * e), sw = .35 * (rnd(i + j * 11) - .3), P = (a, k) => { const t = th + sw * k, s = Math.sin(a); return [.099 * Math.sin(t) * s * (1 + .055 * k * k), .022 + .119 * Math.cos(a) * (1 + .055 * k * k), .036 + .121 * Math.cos(t) * s * (1 + .055 * k * k)]; };
    if (a1 - a0 > .25) L.push(lock([P(a0, 0), P(a0 + (a1 - a0) * .35, .35), P(a0 + (a1 - a0) * .7, .7), P(a1, 1)], .0165, 7, .62)); } return L; });
}
