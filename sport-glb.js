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
const ARMS = ['body-arm', 'body-shoulder', 'body-torso', 'shirt'];
const files = {}, geos = {}, mats = {};

/* กระดูกต้นแขนเสริม (ลำดับ 24–29 ซ้าย, 30–35 ขวา): เหวี่ยงเท่าแขน แต่บิด 0 ถึง ⅚ ของแขน
   การบิดตอนยกแขนเหนือหัวจึงกระจายจากไหล่ถึงศอก รักแร้ไม่พลิกและแขนไม่บีบเป็นเกลียว */
const TW = 6, T0 = .02, T1 = .27; // เริ่ม/จบการบิด วัดจากข้อไหล่ตามแนวแขน (ม.)
/* ศอกงอที่ข้อ (.28 ม. จากไหล่) · ด้านข้อพับเกลี่ยช่วง E กว้าง ด้านหลังเกลี่ยช่วง EB แคบ เพราะเป็นกระดูกแข็ง · เหนือ E[0] (ชายแขนเสื้อ) ไม่ขยับตามศอก
   ตอนงอ: เนื้อข้อพับเลื่อนออกมาที่จุดที่ผิวสองท่อนชนกันและอัดตัวตามแนวแขน จึงไม่ซ้อนเป็นรอยบาก TIP = [รัศมีแขน, เลื่อนมากสุด, อัด] · BACK = กระดูกศอกดันออกหลังเป็นมุม (กระดูกเสริม 39 ซ้าย 40 ขวา) (ม.) */
/* ท่อนแขนขวาเสริม (ลำดับ 36–38): พลิกตามมือทีละส่วนจากใต้ศอกถึงข้อมือ (k[0] ของท่า) ผิวจึงไม่บีบเป็นเกลียวที่ข้อมือ */
const FW = 3, F0 = .33, F1 = .53;
const SH = [.06, .17]; // ต้นแขนใต้หัวไหล่ถอนน้ำหนักจากลำตัวจนเกาะแขนเต็มที่ (จาก, ถึง ม.)
const E = [.19, .26, .3, .37], EB = [.22, .285, .275, .33], TIP = [.04, .02, .9], BACK = .013, ARM = { 4: 0, 5: 0, 18: 0, 7: 1, 8: 1, 19: 1 }, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* แขนเสื้อในไฟล์ยาวเกือบถึงศอก (.223 ม.) → ร่นชายขึ้นตามแนวแขนให้เท่ารูปต้นแบบ ศอกจึงงอพ้นผ้า · [เริ่มร่น, ชายเดิม, ชายใหม่] */
const HEM = [.09, .223, .184];
function sleeve(g) {
  const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36), n = HEM[1] - HEM[0];
  for (let i = 0; i < P.count; i++) { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy, f = (t - HEM[0]) / n; if (f <= 0 || Math.abs(x * uy - y * ux) > .11) continue; const d = (HEM[1] - HEM[2]) * f * Math.min(1, f + .3); P.setXYZ(i, P.getX(i) - d * ux * l, P.getY(i) - d * uy, P.getZ(i)); }
}
/* ชายแขนเสื้อในไฟล์กางห่างผิวด้านหน้าเกือบ 4 ซม. (ด้านในแทบติดผิว) ยกแขนแล้วกระดก → รัดด้านหน้า/ด้านนอกเข้าแกนแขน · [เริ่ม, เต็ม (ม. ตามแนวแขน), รัศมีที่ไม่แตะ, สัดส่วนส่วนเกินที่เหลือ] */
const FIT = [.11, .16, .052, .25];
function fit(g) {
  const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36);
  for (let i = 0; i < P.count; i++) { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, z = P.getZ(i), t = x * ux + y * uy, a = y * ux - x * uy, r = Math.hypot(a, z), k = ss(FIT[0], FIT[1], t) * ss(-.3, .3, (a * .3 + z * .95) / r); if (r <= FIT[2] || r > .11 || !k) continue; const f = 1 - k * (1 - FIT[3]) * (r - FIT[2]) / r; P.setXYZ(i, (SX[0] + t * ux - a * f * uy) * l, .475 + t * uy + a * f * ux, z * f); }
}
/* ผิวไหล่ใต้ผ้า: เหลือเฉพาะวงที่อยู่ใกล้ชายแขนเสื้อ (ที่เหลือทะลุผ้าหลังรักแร้) */
const CUFF = [.08, .036]; // ลึกจากชายผ้า [ด้านบน, ด้านรักแร้] (ม.) · มองเข้าแขนเสื้อแล้วไม่เห็นปลายขาด
function cuff(g) { const P = g.attributes.position, I = g.index.array, ux = Math.sin(A36), uy = -Math.cos(A36), ok = (i) => { const x = Math.abs(P.getX(i)) - SX[0], y = P.getY(i) - .475; return x * ux + y * uy > HEM[2] - CUFF[1] - (CUFF[0] - CUFF[1]) * ss(-.075, -.03, y * ux - x * uy); }, k = []; for (let t = 0; t < I.length; t += 3) if (ok(I[t]) && ok(I[t + 1]) && ok(I[t + 2])) k.push(I[t], I[t + 1], I[t + 2]); g.setIndex(k); }
/* รูปทรงแขนชาย: เนื้อแขนในไฟล์เยื้องจากแกนกระดูกถึง 3 ซม. หนาที่รักแร้ คอดก่อนถึงศอก และท่อนแขนไม่เรียว → เลื่อนเข้าแกนแล้วคูณความหนาทีละทิศ
   [ระยะตามแขน, เลื่อนออกข้าง, เลื่อนไปหน้า (ม.), คูณด้านนอก, ด้านใน, ด้านหน้า, ด้านหลัง] · เทียบกับคลิป male-arms-hair-hands */
const SHAPE = [[0.03, 0, 0, 1, 1, 1, 1], [0.1, 0.0199, 0.018, 0.96, 0.96, 1.1, 0.86], [0.16, 0.0265, 0.024, 0.95, 0.95, 1.02, 0.88], [0.2, 0.0275, 0.017, 0.95, 0.95, 0.87, 1.03], [0.24, 0.0235, 0.008, 0.98, 0.97, 0.93, 1.1], [0.28, 0.016, 0.002, 1.02, 1.02, 0.97, 0.98], [0.32, 0.0145, 0.0045, 1.11, 1.11, 1.01, 1.01], [0.36, 0.0105, 0.0085, 1.09, 1.09, 0.96, 0.97], [0.42, 0.007, 0.011, 0.97, 0.97, 0.83, 0.86], [0.48, 0.0, 0.012, 1.07, 1.07, 0.79, 0.81], [0.53, 0, 0, 1, 1, 1, 1]];
function shape(t, k) { let i = 1; while (i < SHAPE.length - 1 && t > SHAPE[i][0]) i++; const a = SHAPE[i - 1], b = SHAPE[i]; return a[k] + (b[k] - a[k]) * Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); }
/* จุดที่ตำแหน่งเดียวกันในทุกชิ้น = จุดเดียว (รอยต่อผิวจึงไม่แยกและไม่ขึ้นเส้น) */
const weld = (Q) => { const m = {}; let n = 0; const id = Q.map((P) => Array.from({ length: P.count }, (_, i) => { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e5)).join(); return k in m ? m[k] : (m[k] = n++); })); return { id, n }; };
/* กล้ามต้นแขนในไฟล์เป็นสันและร่องลึก ยกแขนแล้วเป็นลอน → เกลี่ยผิวช่วงต้นแขนถึงใต้ศอก · [จาก, เต็ม, เริ่มจาง, ถึง (ม. ตามแนวแขน), จำนวนรอบ] · แบบหยาบไม่เกลี่ย (จุดน้อย แขนจะลีบ) */
const SMOOTH = [.05, .1, .34, .42, 24];
/* ผิวใต้แขนเสื้อหุบเข้าแกนแขน ไม่ล้นผ้าตอนยกแขน · [ห่างจากชายแขนเสื้อ: เริ่ม, เต็ม (ม.), สัดส่วน] */
const TUCK = [.002, .022, .3];
function tuck(g) { const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36); for (let i = 0; i < P.count; i++) { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy, a = y * ux - x * uy, f = 1 - TUCK[2] * ss(TUCK[0], TUCK[1], HEM[2] - t); if (f === 1 || t < .1 || Math.abs(a) > .11) continue; P.setXYZ(i, (SX[0] + t * ux - a * f * uy) * l, .475 + t * uy + a * f * ux, P.getZ(i) * f); } }
function smooth(gs) {
  const Q = gs.map((g) => g.attributes.position), { id, n } = weld(Q), X = new Float64Array(n * 3), k = new Float64Array(n), nb = Array.from({ length: n }, () => new Set());
  Q.forEach((P, m) => { for (let i = 0; i < P.count; i++) { const j = id[m][i], x = Math.abs(P.getX(i)) - SX[0], y = P.getY(i) - .475, t = x * Math.sin(A36) - y * Math.cos(A36); X[j * 3] = P.getX(i); X[j * 3 + 1] = P.getY(i); X[j * 3 + 2] = P.getZ(i); k[j] = Math.abs(x * Math.cos(A36) + y * Math.sin(A36) + .02) > .09 ? 0 : ss(SMOOTH[0], SMOOTH[1], t) * (1 - ss(SMOOTH[2], SMOOTH[3], t)); } const I = gs[m].index.array; for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) { const a = id[m][I[t + q]], b = id[m][I[t + (q + 1) % 3]]; nb[a].add(b); nb[b].add(a); } });
  for (let r = 0; r < SMOOTH[4]; r++) { const Y = X.slice(); for (let j = 0; j < n; j++) if (k[j]) for (let c = 0; c < 3; c++) { let v = 0; nb[j].forEach((b) => { v += Y[b * 3 + c]; }); X[j * 3 + c] += (v / nb[j].size - Y[j * 3 + c]) * .5 * k[j]; } }
  Q.forEach((P, m) => { for (let i = 0; i < P.count; i++) { const j = id[m][i] * 3; if (k[j / 3]) P.setXYZ(i, X[j], X[j + 1], X[j + 2]); } });
}
/* แสงเงาตามรูปทรงใหม่: บวกเฉพาะส่วนต่างของเส้นตั้งฉาก */
function relight(gs, old) {
  const { id, n } = weld(old), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const sum = (Q) => { const m = Array.from({ length: n }, () => new T.Vector3()); Q.forEach((P, g) => { const I = gs[g].index.array; for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]).sub(a); c.fromBufferAttribute(P, I[t + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) m[id[g][I[t + k]]].add(b); } }); return m.map((v) => v.normalize()); }, A = sum(old), B = sum(gs.map((g) => g.attributes.position));
  gs.forEach((g, m) => { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { a.copy(B[id[m][i]]).sub(A[id[m][i]]); if (a.lengthSq() < 1e-6) continue; a.add(b.fromBufferAttribute(N, i)).normalize(); N.setXYZ(i, a.x, a.y, a.z); } });
}
function spread(g, map) { // แปลงเลขกระดูกเป็นของเกม + แบ่งน้ำหนักต้นแขนให้กระดูกเสริม
  const P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = P.count, I = new Uint8Array(n * 4), W = new Float32Array(n * 4), ux = Math.sin(A36), uy = -Math.cos(A36);
  for (let i = 0; i < n; i++) {
    const w = {}, r = [0, 0]; for (let k = 0; k < 4; k++) { const v = sw.getComponent(i, k), b = map[si.getComponent(i, k)]; if (!v) continue; if (b in ARM) r[ARM[b]] += v; else w[b] = (w[b] || 0) + v; }
    r.forEach((v, h) => { if (!v) return;
      const l = h ? -1 : 1, x0 = P.getX(i) * l - SX[0], y0 = P.getY(i) - .475, t0 = x0 * ux + y0 * uy, by = (k) => 1 + v * (shape(t0, k) - 1);
      let a0 = y0 * ux - x0 * uy + v * shape(t0, 1), z0 = P.getZ(i) + v * shape(t0, 2); a0 *= by(a0 > 0 ? 3 : 4); z0 *= by(z0 > 0 ? 5 : 6); P.setXYZ(i, (SX[0] + t0 * ux - a0 * uy) * l, .475 + t0 * uy + a0 * ux, z0);
      const t = (P.getX(i) * (h ? -1 : 1) - SX[0]) * ux + (P.getY(i) - .475) * uy, m = (1 - v) * ss(SH[0], SH[1], t) * ss(.2, .6, v); if (m) { Object.keys(w).forEach((k) => { w[k] *= 1 - m / (1 - v); }); v += m; }
      const b = h ? 7 : 4, fr = ss(-.02, .02, P.getZ(i)), e4 = E.map((x, q) => x * fr + EB[q] * (1 - fr)), up = 1 - ss(e4[0], e4[1], t), fo = (1 - up) * ss(e4[2], e4[3], t), f = Math.max(0, Math.min(1, (t - T0) / (T1 - T0))) * TW, j = Math.min(TW - 1, f | 0), c = (q) => q === TW ? b : 24 + h * TW + q;
      w[c(j)] = v * up * (1 - f + j); w[c(j + 1)] = v * up * (f - j); if (h) { const f = Math.max(0, Math.min(1, (t - F0) / (F1 - F0))) * FW, j = Math.min(FW - 1, f | 0); w[j ? 35 + j : 8] = v * fo * (1 - f + j); w[36 + j] = v * fo * (f - j); } else w[b + 1] = v * fo; w[18 + h] = v * (1 - up - fo) * fr; w[39 + h] = v * (1 - up - fo) * (1 - fr); });
    const h = P.getX(i) < 0 ? 1 : 0, v = r[h], pk = PIT.k * (1 - ss(PIT.r[0], PIT.r[1], Math.hypot(Math.abs(P.getX(i)) - PIT.at[0], P.getY(i) - PIT.at[1], P.getZ(i) * .6))) * ss(0, .7, 1 - v); if (pk > 0) { let m = 0; [0, 1, 2, 3, 16 + h].forEach((b) => { if (w[b]) { m += w[b] * pk; w[b] *= 1 - pk; } }); if (m) w[41 + h] = m; }
    const L = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((x, y) => x + y[1], 0); L.forEach(([b, v], k) => { I[i * 4 + k] = +b; W[i * 4 + k] = v / s; });
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4));
}
/* เกลี่ยน้ำหนักกระดูกรอบไหล่และรักแร้ (ผิวเฉลี่ยกับจุดข้างเคียง) เนื้อจึงไม่พับเป็นสันตอนยกแขน · [รอบ, รัศมีเต็ม, รัศมีหมด (ม. จากกลางรอยต่อ)] · หยุดก่อนถึงชายแขนเสื้อ ไม่งั้นผ้าขยับตามศอก · ต้องรวมชิ้นคอ/ปก ไม่งั้นรอยต่อแยก · แบบหยาบไม่เกลี่ย (จุดห่าง แขนเสื้อจะยุบ) */
const BLEND = [8, .1, .15];
function blend(gs) {
  const Q = gs.map((g) => g.attributes.position), { id, n } = weld(Q), B = 43, k = new Float32Array(n), seen = new Uint8Array(n), nb = Array(n), J = []; let w = new Float32Array(n * B);
  gs.forEach((g, m) => { const P = Q[m], si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (let i = 0; i < P.count; i++) { const j = id[m][i]; if (seen[j]) continue; seen[j] = 1; const x = Math.abs(P.getX(i)), y = P.getY(i); k[j] = (1 - ss(BLEND[1], BLEND[2], Math.hypot(x - .2, y - .39, P.getZ(i) * .7))) * (1 - ss(.1, .16, (x - SX[0]) * Math.sin(A36) - (y - .475) * Math.cos(A36))); if (k[j]) { nb[j] = []; J.push(j); } for (let q = 0; q < 4; q++) w[j * B + si.getComponent(i, q)] += sw.getComponent(i, q); } });
  const add = (a, b) => { if (k[a] && !nb[a].includes(b)) nb[a].push(b); };
  gs.forEach((g, m) => { const I = g.index.array; for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) { const a = id[m][I[t + q]], b = id[m][I[t + (q + 1) % 3]]; add(a, b); add(b, a); } });
  for (let r = 0; r < BLEND[0]; r++) { const o = w; w = o.slice(); for (const j of J) { const N = nb[j], f = .5 * k[j], c = f / (N.length || 1); for (let b = 0; b < B; b++) { let v = 0; for (let q = 0; q < N.length; q++) v += o[N[q] * B + b]; w[j * B + b] = o[j * B + b] * (1 - f) + v * c; } } }
  const top = Array(n); J.forEach((j) => { const L = []; for (let b = 0; b < B; b++) if (w[j * B + b]) L.push([b, w[j * B + b]]); L.sort((a, b) => b[1] - a[1]); L.length = Math.min(4, L.length); const s = L.reduce((a, b) => a + b[1], 0); top[j] = L.map(([b, v]) => [b, v / s]); });
  gs.forEach((g, m) => { const si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (let i = 0; i < si.count; i++) { const L = top[id[m][i]]; if (L) for (let q = 0; q < 4; q++) { si.setComponent(i, q, L[q] ? L[q][0] : 0); sw.setComponent(i, q, L[q] ? L[q][1] : 0); } } });
}
/* ไหล่ยกตามแขน (สะบัก/ไหปลาร้า): แขนเลยแนวราบ ข้อไหล่หุบเข้าหาคอและยกขึ้น (ม.) */
const LIFT = [.02, .045], HALFLIFT = .9, CARRY = .14; // CARRY = หักมุมกางของศอกคืนตอนยกแขน (เรเดียน)
/* กล้ามไหล่ยกขึ้นตั้งฉากกับแขนตอนกางแขน (ด้านบนไม่เว้า รักแร้ไม่ห้อย): หัวไหล่, ต้นแขนทีละปล้อง (ม.) */
const RISE = [.03, .045, .055, .045, .025, .006, 0];
/* แขนชูเกือบตั้ง: เติมเนื้อระหว่างหัวไหล่กับกล้ามหน้าแขน (ม. บวกเพิ่มจาก RISE) */
const HIGH = [.015, .04, .065, .035, -.01, -.018, 0];
/* หัวไหล่หนาขึ้นตามองศาที่ยกแขน (สัดส่วน) */
const FULL = .04;
/* ต้นแขนหนาขึ้นรอบแกนตอนยกแขน ทีละปล้องจากไหล่ถึงศอก (สัดส่วน) · ผ้าหนาตามเพราะเกาะกระดูกเดียวกัน ท่าปล่อยแขนไม่เปลี่ยน */
const THICK = [.1, .2, .2, .12, .06, .03];
/* รักแร้ยกตามแขน (กระดูกเสริม 41 ซ้าย 42 ขวา): อกและสีข้างยืดขึ้น ไม่ค้างเป็นพังผืดกว้างใต้แขน · จุดรักแร้ [x, y], รัศมี [เต็ม, หมด], น้ำหนัก, ระยะ [ออกข้าง, ขึ้น] (ม.), ยกแขนไปหน้า/หลังขึ้นน้อยลง (สัดส่วน) และเลื่อนตามแขน (ม.) */
const PIT = { at: [.185, .315], r: [0, .14], k: .7, up: [.005, .08], fwd: .65, z: .025 };
const Z = new T.Vector3(0, 0, 1), e = new T.Vector3(), S = new T.Quaternion(), q = new T.Quaternion();
export class Twist {
  constructor(a, bones, rest) { // ต่อท้าย bones/rest ของ Athlete
    this.puff = [0, 0]; this.bare = null; // ใช้ร่วมกันทุก mesh ของคนนี้
    this.s = [[a.arm.L.up, 1, 0], [a.arm.R.up, -1, 1]].map(([up, l, h]) => { const x = []; for (let k = 0; k < TW; k++) { const b = new T.Group(); b.position.copy(up.position); a.spine.add(b); bones.push(b); rest.push(rest[l > 0 ? 4 : 7]); x.push(b); }
      return { up, l, x, p: up.position.clone(), el: a.half[2 + h], half: a.half[h][0], d: new T.Vector3(l * Math.sin(A36), -Math.cos(A36), 0), z: new T.Quaternion().setFromAxisAngle(Z, l * A36), h: new T.Quaternion().setFromAxisAngle(Z, l * A36 / 2) }; });
    this.hand = a.arm.R.hand; this.f = []; for (let k = 0; k < FW; k++) { const b = new T.Group(); a.arm.R.el.add(b); bones.push(b); rest.push(rest[8]); this.f.push(b); }
    this.s.forEach((o, h) => { o.b = new T.Group(); o.up.add(o.b); bones.push(o.b); rest.push(rest[18 + h]); });
    this.s.forEach((o, h) => { o.pit = new T.Group(); a.spine.add(o.pit); bones.push(o.pit); rest.push(rest[h ? 7 : 4]); });
  }
  pose() {
    this.s.forEach((o, h) => { // แขน = เหวี่ยง S (ทางสั้นที่สุดจากท่าพัก) × บิดรอบแนวแขน
      q.copy(o.z).invert().premultiply(o.up.quaternion); S.setFromUnitVectors(o.d, e.copy(o.d).applyQuaternion(q)); q.premultiply(o.half.quaternion.copy(S).invert());
      const u = ss(-.25, .95, e.y), mv = (b, k) => b.position.set(o.p.x - o.l * LIFT[0] * u * k, o.p.y + LIFT[1] * u * k, o.p.z); mv(o.up, 1); mv(o.half, HALFLIFT); o.x.forEach((b) => mv(b, 1));
      let t = 2 * Math.atan2(q.x * o.d.x + q.y * o.d.y, q.w) * o.l; t -= Math.PI * 2 * Math.floor((t + Math.PI * 1.5) / (Math.PI * 2)); // นับ −270°…90° ทุกท่าในเกมอยู่ในช่วงนี้ แขนจึงไม่สะบัดระหว่างท่า
      o.x.forEach((b, k) => b.quaternion.setFromAxisAngle(o.d, t * o.l * k / TW).premultiply(S).multiply(o.z)); o.half.quaternion.identity().slerp(S, .5).multiply(o.h);
      const g = ss(-.7, .5, e.y), hi = ss(.45, .95, e.y); this.puff[h] = ss(.1, .75, e.y); if (this.bare) mix(this.bare, h, e.x * o.l, e, t); o.half.scale.setScalar(1 + FULL * g); o.x.forEach((b, k) => { b.scale.x = b.scale.z = 1 + THICK[k] * g; }); [o.half, ...o.x].forEach((b, k) => { const r = RISE[k] * g + HIGH[k] * hi; b.position.x -= r * e.y * e.x; b.position.y += r * (1 - e.y * e.y); b.position.z -= r * e.y * e.z; });
      const pu = ss(-.55, .6, e.y) * (1 - PIT.fwd * e.z * e.z); o.pit.quaternion.copy(o.z); o.pit.position.set(o.p.x + o.l * PIT.up[0] * pu, o.p.y + PIT.up[1] * pu, o.p.z + PIT.z * e.z);
      const [m, el] = o.el; el.rotation.z = -o.l * CARRY * u; m.quaternion.identity().slerp(el.quaternion, .5); const v = -el.rotation.x / 2, k = -Math.min(TIP[1], TIP[0] * (1 / Math.cos(v) - 1)); m.scale.y = 1 - TIP[2] * Math.sin(v); m.position.set(0, el.position.y - k * Math.sin(v), -k * Math.cos(v)); const j = BACK * Math.sin(v); o.b.quaternion.copy(m.quaternion); o.b.position.set(0, el.position.y - j * Math.sin(v), -j * Math.cos(v));
    });
    this.f.forEach((b, k) => { b.rotation.y = this.hand.rotation.y * (k + 1) / FW; });
  }
}

function file(k) {
  if (files[k]) return files[k].p; const F = files[k] = { m: {}, tex: {}, hide: [] };
  return (F.p = new GLTFLoader().loadAsync('assets/sports/glb/' + k + '.glb').then((g) => {
    const maps = {}; g.scene.traverse((o) => {
      if (o.userData.hide) F.hide = o.userData.hide.split(',').filter((k) => k !== 'body-shoulder'); if (!o.isSkinnedMesh) return;
      const map = o.skeleton.bones.map((b) => BONES.indexOf(b.name.replace(/\./g, ''))); if (map.includes(-1)) throw Error('bone ' + k);
      const n = o.name.replace(/_\d+$/, ''); F.m[n] = o.geometry; maps[n] = map; if (o.material.map) { o.material.map.anisotropy = 8; F.tex[n] = o.material.map; } // ชื่อซ้ำกับกระดูก (head) ตัวโหลดเติม _1
    });
    ['', '-lo'].forEach((lo) => { const N = ARMS.map((k) => k + lo).filter((k) => F.m[k]), G = N.map((k) => F.m[k]), old = G.map((g) => g.attributes.position.clone()); if (F.m['body-arm'] && !lo) smooth(G); N.forEach((k) => { if (/^shirt/.test(k)) sleeve(F.m[k]); }); Object.keys(F.m).forEach((k) => { if (/-lo$/.test(k) === !!lo) spread(F.m[k], maps[k]); }); if (G.length && !lo) blend([...ARMS, 'body-neck', 'collar'].map((k) => F.m[k]).filter(Boolean)); N.forEach((k) => { if (/^shirt/.test(k)) fit(F.m[k]); }); relight(G, old); if (F.m['body-shoulder' + lo]) { cuff(F.m['body-shoulder' + lo]); if (!lo) { tuck(F.m['body-shoulder']); tuck(F.m['body-arm']); } } });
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

/* ผิวไหล่ตอนชูแขน: จัดท่าเหยียดแขนตีลูก (FULLUP) ตอนสร้างชุดครั้งแรก ยกผิวด้านบนของไหล่ที่ยุบเว้าขึ้นถึงเส้นระหว่างบ่ากับกล้ามหน้าแขน แล้วเกลี่ย แล้วแปลงกลับเป็น morph [ซ้าย, ขวา] ที่เปิดตามองศายกแขน (Twist.puff)
   FILL = [รอบเกลี่ยต่อรอบทำซ้ำ, ยุบได้มากสุดต่อจุด (ม.), เริ่ม, เต็ม, เริ่มจาง, หมด (ม. ตามแนวแขน), เริ่ม, เต็ม (ม. เหนือแกนแขนในท่านั้น), ผ้าเริ่มตรึง, ตรึงสุด (ม. ก่อนชายแขนเสื้อ)] · LINE = [ปลายฝั่งบ่า, ปลายฝั่งแขน (ม. ตามแนวแขน), หย่อนกลางเส้น, หนาที่ยกตาม, ครึ่งกว้าง (ม.), ทิศที่ยก (เรเดียนรอบแขน), รอบทำซ้ำ, ปูดกดลงได้มากสุด (ม.)] */
const FULLUP = [166, 44, 38, 6], FILL = [8, .004, -.12, -.04, .19, .25, -.04, .01, .13, .16], LINE = [-.035, .165, .012, .09, .06, [-.6, -.2, .2, .6], 6, .02];
/* แขนเปล่า (ไม่มีเสื้อ): ใต้ต้นแขนยุบตอนชูแขน → เติมให้เป็นเส้นโค้งเต็มจากศอกถึงรักแร้ รูปแบบเดียวกับ LINE (โค้งติดลบ = นูนออก) */
const UNDER = [.03, .27, -.016, .05, .05, [2.1, 2.6, 3.1, 3.6, 4.1], 6, .0];
/* แขนเปล่าเห็นไหล่ทุกมุม → คำนวณรูปแก้จากหลายท่า [ท่าแขน, ทิศแขนฝั่งซ้าย, บิด (องศา), จุดเริ่มของ LINE (ม.), เติมใต้แขนไหม, ดึงเนื้อเข้าแกนกระดูกไหม] แล้วผสมตามทิศแขนจริง (NEAR = [ความกว้างของแต่ละท่า, ส่วนที่คืนรูปเดิมเมื่อไกลทุกท่า]) */
const RAISED = [[FULLUP, .69, .7, .17, -120, LINE[0], 1], [[0, 170, 0, 0], .17, .98, 0, 0, .03, 1, 1], [[180, 0, 0, 0], 0, 1, 0, -180, .03, 1, 1], [[137, 70, 17, 63], .94, .25, .23, -114, LINE[0], 0], [[90, 60, 0, 90], .87, 0, .5, -75, LINE[0], 0], [[0, 90, 0, 0], 1, 0, 0, 0, LINE[0], 0]], NEAR = [.09, .03], AXIS = [.04, .13, .24, .32]; // AXIS = ช่วงที่ดึงเข้าแกน (ม. ตามแนวแขน)
function mix(out, h, x, e, t) { const g = RAISED.map(([, a, b, c, r]) => Math.exp(-((x - a) ** 2 + (e.y - b) ** 2 + (e.z - c) ** 2 + ((t * 57.3 - r) / 180) ** 2) / NEAR[0])), f = ss(-.5, -.05, e.y) / (g.reduce((a, b) => a + b, 0) + NEAR[1]); g.forEach((v, k) => { out[k * 2 + h] = v * f; }); }
export function puff(a, meshes) {
  const todo = []; meshes.forEach((m) => { const L = m.userData.lod; if (!L.hi.morphAttributes.position) todo.push({ g: L.hi, lo: L.lo, m }); m.morphTargetInfluences = L.hi.attributes.pull.getX(0) > 0 ? a.glb.puff : a.glb.bare = a.glb.bare || new Array(RAISED.length * 2).fill(0); });
  if (!todo.length) return; const c = new Array(a.cur.length).fill(0);
  const u = new T.Vector3(), w = new T.Vector3(), o = new T.Vector3(), v = new T.Vector3(), M = new T.Matrix4(), A = new T.Matrix3(), ux = Math.sin(A36), uy = -Math.cos(A36);
  todo.forEach(({ g, lo, m }) => {
    const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index.array, B = m.skeleton, bare = !(g.attributes.pull.getX(0) > 0), id = new Int32Array(P.count), at = new Map(), rep = [];
    for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); let j = at.get(k); if (j === undefined) { at.set(k, j = rep.length); rep.push(i); } id[i] = j; }
    const d = new T.Vector3(), N = rep.length, nb = rep.map(() => new Set()), arm = rep.map((i) => { let n = 0; for (let k = 0; k < 4; k++) { const b = I.getComponent(i, k); n += (b === 3 ? 1 : b === 2 ? .03 : 0) * W.getComponent(i, k); } return !bare || n < .02; }); // หัวกับคอไม่ขยับตามแขน
    for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const p = id[ix[t + k]], q = id[ix[t + (k + 1) % 3]]; if (p !== q) { nb[p].add(q); nb[q].add(p); } }
    const Ds = (bare ? RAISED : [[FULLUP, 0, 0, 0, 0, LINE[0]]]).map(([pose, , , , , from, under, axis]) => { pose.forEach((v, k) => { c[7 + k] = c[11 + k] = v; }); a.set(c, 0, 0, 0, 0); a.root.updateMatrixWorld(true); B.update(); const Q = B.boneMatrices, X = new Float32Array(N * 3), K = new Float32Array(N), inv = [], nr = new Float32Array(N * 3);
    rep.forEach((i, j) => { M.elements.fill(0); for (let k = 0; k < 4; k++) { const f = W.getComponent(i, k), b = I.getComponent(i, k) * 16; if (f) for (let e = 0; e < 16; e++) M.elements[e] += Q[b + e] * f; } v.fromBufferAttribute(P, i).applyMatrix4(M); X[j * 3] = v.x; X[j * 3 + 1] = v.y; X[j * 3 + 2] = v.z; inv[j] = A.setFromMatrix4(M).invert().elements.slice(); }); const X0 = X.slice();
    if (axis) [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); w.set(-l, 0, 0).addScaledVector(u, l * u.x).normalize(); d.crossVectors(u, w); const S = 14, lim = Array.from({ length: S + 1 }, () => [9, -9, 9, -9]), L = []; // กลางเนื้อแขนทุก 2 ซม. เทียบแกนกระดูก
      rep.forEach((i, j) => { if (P.getX(i) * l < .06 || !arm[j]) return; const r = (P.getX(i) * l - SX[0]) * ux + (P.getY(i) - .475) * uy; if (r < .04) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); const x = v.dot(u) / .02, h = v.dot(w), e = v.dot(d), k = Math.round(x); if (x < 0 || k > S) return; L.push([j, x, r]); const m = lim[k]; m[0] = Math.min(m[0], h); m[1] = Math.max(m[1], h); m[2] = Math.min(m[2], e); m[3] = Math.max(m[3], e); });
      let mid = lim.map((m) => m[1] < m[0] ? [0, 0] : [(m[0] + m[1]) / 2, (m[2] + m[3]) / 2]); for (let r = 0; r < 3; r++) mid = mid.map((m, k) => [0, 1].map((q) => ((mid[k - 1] || m)[q] + 2 * m[q] + (mid[k + 1] || m)[q]) / 4));
      L.forEach(([j, x, r]) => { const k = Math.min(S - 1, x | 0), c = Math.min(1, x - k), f = -ss(AXIS[0], AXIS[1], r) * (1 - ss(AXIS[2], AXIS[3], r)), h = f * (mid[k][0] + (mid[k + 1][0] - mid[k][0]) * c), e = f * (mid[k][1] + (mid[k + 1][1] - mid[k][1]) * c); X[j * 3] += w.x * h + d.x * e; X[j * 3 + 1] += w.y * h + d.y * e; X[j * 3 + 2] += w.z * h + d.z * e; K[j] = Math.max(K[j], ss(0, .004, Math.hypot(h, e))); }); });
    let on = []; for (let turn = 0; turn < LINE[6]; turn++) {
    [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); w.set(-l, .4, 0); w.addScaledVector(u, -w.dot(u)).normalize(); // w = ด้านบนของแขนที่ชู (ฝั่งศีรษะ)
      rep.forEach((i, j) => { const x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy; if (P.getX(i) * l < .06 || !arm[j] || t > FILL[5] || t < FILL[2] || Math.abs(P.getZ(i)) > .12) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); K[j] = Math.max(K[j], ss(FILL[2], FILL[3], t) * (1 - ss(FILL[4], FILL[5], t)) * ss(FILL[6], FILL[7], v.dot(w))); });
      [[from, ...LINE.slice(1)], ...(under ? [UNDER] : [])].forEach((LINE) => LINE[5].forEach((q) => { w.set(-l, .4, 0); w.addScaledVector(u, -w.dot(u)).normalize().applyAxisAngle(u, q * l); d.crossVectors(u, w); const S = 24, top = new Array(S + 1).fill(-1), step = (LINE[1] - LINE[0]) / S, near = [], at = {}; // ขอบบนของผิวตามแนวแขน วัดจากเส้นตาข่าย
      rep.forEach((i, j) => { if (P.getX(i) * l < .06 || !arm[j]) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); const x = (v.dot(u) - LINE[0]) / step, h = v.dot(w), e = Math.abs(v.dot(d)); if (x < -1 || x > S + 1 || h > .09 || h < -.12 || e > LINE[4] * 1.6) return; near.push([j, x, h, e]); at[j] = [x, h, e]; });
      near.forEach(([j, x, h, e]) => nb[j].forEach((q) => { const b = at[q]; if (!b || b[0] <= x || e > LINE[4] || b[2] > LINE[4]) return; for (let k = Math.max(0, Math.ceil(x)); k <= Math.min(S, b[0]); k++) top[k] = Math.max(top[k], h + (b[1] - h) * (k - x) / (b[0] - x)); }));
      if (top[0] < -.5 || top[S] < -.5) return; const up = top.map((y, k) => Math.max(-LINE[7], top[0] + (top[S] - top[0]) * k / S - LINE[2] * 4 * k / S * (1 - k / S) - y));
      near.forEach(([j, x, h, e]) => { const c = Math.max(0, Math.min(S, x)), k = Math.min(S - 1, c | 0), y = top[k] + (top[k + 1] - top[k]) * (c - k), f = (up[k] + (up[k + 1] - up[k]) * (c - k)) * ss(-LINE[3], 0, h - y) * (1 - ss(LINE[4] * .5, LINE[4] * 1.6, e)); X[j * 3] += w.x * f; X[j * 3 + 1] += w.y * f; X[j * 3 + 2] += w.z * f; K[j] = Math.max(K[j], ss(0, .004, Math.abs(f))); }); })); });
    const p = new T.Vector3(), q = new T.Vector3(), R = X.slice(), H = new Float32Array(N); on = []; nr.fill(0); for (let j = 0; j < N; j++) { H[j] = K[j]; if (g.attributes.pull.getX(rep[j]) > 0) H[j] *= 1 - ss(FILL[8], FILL[9], (Math.abs(P.getX(rep[j])) - SX[0]) * ux + (P.getY(rep[j]) - .475) * uy); if (H[j]) on.push(j); }
    for (let t = 0; t < ix.length; t += 3) { const f = [id[ix[t]], id[ix[t + 1]], id[ix[t + 2]]]; if (!H[f[0]] && !H[f[1]] && !H[f[2]]) continue; v.fromArray(X, f[0] * 3); p.fromArray(X, f[1] * 3).sub(v); q.fromArray(X, f[2] * 3).sub(v); p.cross(q); f.forEach((j) => { nr[j * 3] += p.x; nr[j * 3 + 1] += p.y; nr[j * 3 + 2] += p.z; }); }
    on.forEach((j) => { v.fromArray(nr, j * 3).normalize().toArray(nr, j * 3); });
    for (let r = 0; r < FILL[0]; r++) { const Y = X.slice(); on.forEach((j) => { let x = 0, y = 0, z = 0; nb[j].forEach((k) => { x += X[k * 3]; y += X[k * 3 + 1]; z += X[k * 3 + 2]; }); const c = nb[j].size, f = H[j] * .6; v.set(X[j * 3] + (x / c - X[j * 3]) * f - R[j * 3], X[j * 3 + 1] + (y / c - X[j * 3 + 1]) * f - R[j * 3 + 1], X[j * 3 + 2] + (z / c - X[j * 3 + 2]) * f - R[j * 3 + 2]); const h = v.dot(p.fromArray(nr, j * 3)); if (h < -FILL[1]) v.addScaledVector(p, -FILL[1] - h); Y[j * 3] = R[j * 3] + v.x; Y[j * 3 + 1] = R[j * 3 + 1] + v.y; Y[j * 3 + 2] = R[j * 3 + 2] + v.z; }); X.set(Y); }
    }
    const D = new Float32Array(N * 3); for (let j = 0; j < N; j++) { if (!K[j]) continue; A.elements = inv[j]; v.set(X[j * 3] - X0[j * 3], X[j * 3 + 1] - X0[j * 3 + 1], X[j * 3 + 2] - X0[j * 3 + 2]).applyMatrix3(A).toArray(D, j * 3); } return D; });
    const put = (g, Ds) => { const P = g.attributes.position; g.morphAttributes.position = Ds.flatMap((D) => [1, -1].map((l) => { const E = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) if (P.getX(i) * l > 0) for (let k = 0; k < 3; k++) E[i * 3 + k] = D(i, k); return new T.BufferAttribute(E, 3); })); g.morphTargetsRelative = true; };
    put(g, Ds.map((D) => (i, k) => D[id[i] * 3 + k])); if (lo === g) return;
    const L = lo.attributes.position, near = [], Fs = Ds.map(() => new Float32Array(L.count * 3)); for (let j = 0; j < N; j++) if (Math.abs(P.getX(rep[j])) > .05 && P.getY(rep[j]) > .2) near.push(j); // แบบหยาบจุดห่างเกินกว่าจะวัดขอบ → เฉลี่ยระยะขยับจากจุดของแบบละเอียดในรัศมี 2.5 ซม.
    for (let i = 0; i < L.count; i++) { const x = L.getX(i), y = L.getY(i), z = L.getZ(i); if (Math.abs(x) < .05 || y < .2) continue; let m = 0; near.forEach((j) => { const q = rep[j], d = (P.getX(q) - x) ** 2 + (P.getY(q) - y) ** 2 + (P.getZ(q) - z) ** 2; if (d > .000625) return; const f = 1 / (d + 1e-5); m += f; Fs.forEach((F, q) => { for (let k = 0; k < 3; k++) F[i * 3 + k] += Ds[q][j * 3 + k] * f; }); }); if (m) Fs.forEach((F) => { for (let k = 0; k < 3; k++) F[i * 3 + k] /= m; }); }
    put(lo, Fs.map((F) => (i, k) => F[i * 3 + k]));
  });
}

/** คนหนึ่งคน → [{ g: { hi, lo }, m }] วัสดุละชิ้น */
export function buildGlb(o) {
  const [bk, kk] = SETS[o.wear], B = files[bk], K = files[kk], fist = o.fist || o.gloves ? 1 : 0, hands = [o.tool ? 2 : fist, fist], out = [];
  const make = (F, kind, ok, m) => {
    const key = [bk, kk, kind, kind === 'skin' ? hands.join() : ''].join(); if (!geos[key]) { const get = (lo) => { const L = Object.keys(F.m).filter((n) => /-lo$/.test(n) === lo && ok(n.replace(/-lo$/, ''))); return L.length ? mergeGeometries(L.map((n) => part(F.m[n], hands, PULL[n.replace(/-lo$/, '')] || (kind === 'skin' ? -.006 : 0)))) : null; }, hi = get(false); geos[key] = { hi, lo: get(true) || hi }; }
    out.push({ g: geos[key], m, arm: kind === 'cloth' || (kind === 'skin' && !K.m.shirt) }); // ผิวใต้เสื้อเหลือแค่ปลายแขน มองไม่เห็นหัวไหล่ ไม่ต้องพอง
  };
  make(B, 'skin', (n) => n === 'head' || (/^body-/.test(n) && !K.hide.includes(n)), mat('skin', B.tex.head, o.skin, ''));
  make(B, 'hair', (n) => n === 'hair', mat('hair', B.tex.hair, o.hair, ''));
  make(K, 'cloth', (n) => /^(shirt|collar|shorts|sock|swim|band)$/.test(n), mat('cloth', (K.tex.shirt || K.tex.swim), o.main, o.base));
  if (K.m.shoe) make(K, 'shoe', (n) => n === 'shoe', mat('shoe', K.tex.shoe, '', '')); if (K.m.sole) make(K, 'fixed', (n) => /^(sole|lace)$/.test(n), dark);
  return out;
}
const dark = new T.MeshStandardMaterial({ color: '#1b1b1c', roughness: .7 });
