/* sport-glb.js — นักกีฬาที่ปั้นใน Blender (GLB) หุ้มกระดูกชุดเดียวกับ sport-human.js
   assets/sports/glb/<ร่าง>.glb = ผิว หน้า ผม · <ชุด>.glb = เสื้อผ้า รองเท้า (hide = ชิ้นผิวที่อยู่ใต้ผ้า) · ชื่อลงท้าย -lo = แบบหยาบ · docs/rules/sports.md */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A36, SX } from './sport-human.js';
import { boxFaceReady, boxHead, faceShader, wisps, TUNE } from './sport-boxface.js';

/* ชุดที่มีโมเดล Blender แล้ว: ชื่อชุด → [ร่าง, ชุด] · ชุดที่ไม่อยู่ในนี้ใช้ร่างเดิม */
const SETS = Object.fromEntries('football-m badminton-m table-tennis-m tennis-m'.split(' ').map((k) => [k, ['athlete-m', 'kit-' + k]]));
SETS['boxer-m'] = ['athlete-m', 'kit-boxing-m']; // นักมวยสากลชาย (ถอดเสื้อ)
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
const BONY = [.04, .42, .36]; // แขนเปล่า (นักมวย): ปุ่มกระดูกศอกโผล่ตามการงอ [ดันออกหลัง (ม.), สอบด้านข้าง, สอบตามแขน] · เหยียดแขน = 0 ทั้งหมด
const E = [.19, .26, .3, .37], EB = [.22, .285, .275, .33], TIP = [.04, .02, .9], BACK = .018, ARM = { 4: 0, 5: 0, 18: 0, 7: 1, 8: 1, 19: 1 }, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* แขนเสื้อในไฟล์ยาวเกือบถึงศอก (.223 ม.) → ร่นชายขึ้นตามแนวแขนให้เท่ารูปต้นแบบ ศอกจึงงอพ้นผ้า · [เริ่มร่น, ชายเดิม, ชายใหม่] */
const HEM = [.09, .223, .184];
function sleeve(g) {
  const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36), n = HEM[1] - HEM[0];
  for (let i = 0; i < P.count; i++) { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy, f = (t - HEM[0]) / n; if (f <= 0 || Math.abs(x * uy - y * ux) > .11) continue; const d = (HEM[1] - HEM[2]) * f * Math.min(1, f + .3); P.setXYZ(i, P.getX(i) - d * ux * l, P.getY(i) - d * uy, P.getZ(i)); }
}
/* แขนเสื้อในไฟล์กางห่างผิว 1–4 ซม. → รัดเข้าหาแขนทุกทิศ · FIT = [เริ่มรัด, รัดเต็ม (ม. ตามแนวแขน), ห่างผิวตอนเริ่ม, ห่างผิวที่ชาย (ม.), สัดส่วนส่วนเกินที่เหลือ] · ชั้นพับด้านในของชายผ้าอยู่ลึกกว่าชั้นนอก 5 มม. · girth = รัศมีแขนจริง [ทุก 1 ซม. ตามแขน][16 ทิศ] ของร่างที่ใส่ชุดนี้ */
const FIT = [.05, .15, .012, .004, .1], along = (P, i) => { const l = P.getX(i) < 0 ? -1 : 1, x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, z = P.getZ(i), t = x * Math.sin(A36) - y * Math.cos(A36), a = y * Math.sin(A36) + x * Math.cos(A36); return [l, t, a, z, Math.hypot(a, z), (Math.atan2(z, a) / Math.PI * 8 + 16) % 16]; };
function girth(gs) {
  let G = Array.from({ length: 24 }, () => new Array(16).fill(0));
  gs.forEach((g) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const [, t, , , r, q] = along(P, i), k = Math.round(t * 100); if (k >= 0 && k < 24 && r < .09) G[k][Math.round(q) % 16] = Math.max(G[k][Math.round(q) % 16], r); } });
  for (let n = 0; n < 4; n++) G = G.map((L, k) => L.map((v, q) => { const N = [v, v, L[(q + 1) % 16], L[(q + 15) % 16], (G[k - 1] || L)[q], (G[k + 1] || L)[q]].filter((x) => x); return N.length ? N.reduce((a, b) => a + b, 0) / N.length : 0; }));
  return G;
}
function fit(g, G) {
  const P = g.attributes.position, N = g.attributes.normal, ux = Math.sin(A36), uy = -Math.cos(A36);
  for (let i = 0; i < P.count; i++) { const [l, t, a, z, r, q] = along(P, i), k = ss(FIT[0], FIT[1], t); if (!k || r > .11) continue; const inn = N.getX(i) * l * -uy * a + N.getY(i) * ux * a + N.getZ(i) * z < 0 ? .005 : 0; const n = Math.min(22, t * 100 | 0), f = Math.min(1, t * 100 - n), c = q | 0, h = q - c, at = (n) => G[n][c % 16] * (1 - h) + G[n][(c + 1) % 16] * h, m = at(n) * (1 - f) + at(n + 1) * f + FIT[2] + (FIT[3] - FIT[2]) * ss(FIT[1], HEM[2], t) - inn; if (r <= m) continue; const e = 1 - k * (1 - FIT[4]) * (r - m) / r; P.setXYZ(i, (SX[0] + t * ux - a * e * uy) * l, .475 + t * uy + a * e * ux, z * e); }
}
/* รูปกล้ามบนผิวแขน (หลังปรับ SHAPE): ร่องใต้หัวไหล่รูปตัว V ท้องแขนอิ่ม และปุ่มกระดูกศอก · [ระยะตามแขน, ทิศกลาง (0 = นอก 4 = หน้า 8 = ใน 12 = หลัง), กว้างตามแขน (ม.), กว้างรอบแขน, สูง (ม.)] · เงาของกล้ามวาดไว้ในลายผิวของ athlete-m.glb */
const BULK = [[.07, 1, .028, 3, .004], [.13, 9, .03, 2.2, .005], [.286, 12, .014, 1.6, .006], [.278, 8, .013, 1.5, .006], [.282, 0, .012, 1.4, .004], [.235, 0, .02, 2, -.003], [.235, 8, .02, 2, -.003]], CUT = [.142, .085, .012, .004]; // CUT = ร่องหัวไหล่ [ต่ำสุดด้านนอก, สูงขึ้นที่ด้านหน้า/หลัง, กว้าง, ลึก (ม.)]
function bulk(g, lo) { // แบบหยาบใช้เฉพาะก้อนใหญ่ 3 อันแรก (จุดห่าง ปุ่มศอกจะเป็นรอยหยัก)
  const P = g.attributes.position, ux = Math.sin(A36), uy = -Math.cos(A36);
  for (let i = 0; i < P.count; i++) { const [l, t, a, z, r, q] = along(P, i); if (t < .03 || r > .085 || r < .01) continue; let d = 0; (lo ? BULK.slice(0, 3) : BULK).forEach(([at, dir, w, c, h]) => { const e = Math.min(Math.abs(q - dir), 16 - Math.abs(q - dir)); d += h * Math.exp(-(((t - at) / w) ** 2 + (e / c) ** 2) / 2); }); const e = Math.min(q, 16 - q) * .225; d -= CUT[3] * (1 - ss(.95, 1.25, e)) * Math.exp(-(((t - CUT[0] + CUT[1] * e ** 1.6) / CUT[2]) ** 2) / 2); d *= ss(.03, .06, t); const f = 1 + d / r; P.setXYZ(i, (SX[0] + t * ux - a * f * uy) * l, .475 + t * uy + a * f * ux, z * f); }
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
const LIFT = [.02, .045], HALFLIFT = .9, CARRY = .14, SHRUG = [.025, .045, .55, .97]; // SHRUG = ถอดเสื้อ ชูแขนเกือบตั้ง ไหล่ยกเพิ่ม [หุบเข้า, ขึ้น (ม.), เริ่ม, เต็ม (แกนตั้งของทิศแขน)] · CARRY = หักมุมกางของศอกคืนตอนยกแขน (เรเดียน)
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
/* ขากางเกงเกาะกระดูกของตัวเอง (LEGB: ต้นขา → เลขกระดูก) รัดเข้าหาแกนขาตอนย่อ/ก้าว ปลายไม่บานพอง · SLIM = [รัดเข้ามากสุด (สัดส่วน), เริ่ม, เต็ม (เรเดียนจากขาตรง), แกนขา x, z (ม.)] */
const LEGB = {}, SLIM = [.17, .12, .6, .004, .012];
export class Twist {
  constructor(a, bones, rest) { // ต่อท้าย bones/rest ของ Athlete
    this.mix = []; // [รายการท่า, น้ำหนัก morph] ผ้า/ผิว ใช้ร่วมกันทุก mesh ของคนนี้
    this.s = [[a.arm.L.up, 1, 0], [a.arm.R.up, -1, 1]].map(([up, l, h]) => { const x = []; for (let k = 0; k < TW; k++) { const b = new T.Group(); b.position.copy(up.position); a.spine.add(b); bones.push(b); rest.push(rest[l > 0 ? 4 : 7]); x.push(b); }
      return { up, l, x, p: up.position.clone(), el: a.half[2 + h], half: a.half[h][0], d: new T.Vector3(l * Math.sin(A36), -Math.cos(A36), 0), z: new T.Quaternion().setFromAxisAngle(Z, l * A36), h: new T.Quaternion().setFromAxisAngle(Z, l * A36 / 2) }; });
    this.hand = a.arm.R.hand; this.f = []; for (let k = 0; k < FW; k++) { const b = new T.Group(); a.arm.R.el.add(b); bones.push(b); rest.push(rest[8]); this.f.push(b); }
    this.s.forEach((o, h) => { o.b = new T.Group(); o.up.add(o.b); bones.push(o.b); rest.push(rest[18 + h]); });
    this.s.forEach((o, h) => { o.pit = new T.Group(); a.spine.add(o.pit); bones.push(o.pit); rest.push(rest[h ? 7 : 4]); });
    this.hem = [[a.leg.l.th, 1, 10], [a.leg.r.th, -1, 13]].map(([th, l, n]) => { const b = new T.Group(); th.add(b); LEGB[n] = bones.length; bones.push(b); rest.push(rest[n]); return [b, th, l]; });
  }
  pose() {
    this.s.forEach((o, h) => { // แขน = เหวี่ยง S (ทางสั้นที่สุดจากท่าพัก) × บิดรอบแนวแขน
      q.copy(o.z).invert().premultiply(o.up.quaternion); S.setFromUnitVectors(o.d, e.copy(o.d).applyQuaternion(q)); q.premultiply(o.half.quaternion.copy(S).invert());
      const u = ss(-.25, .95, e.y), sh = this.bare ? ss(SHRUG[2], SHRUG[3], e.y) : 0, mv = (b, k) => b.position.set(o.p.x - o.l * (LIFT[0] * u + SHRUG[0] * sh) * k, o.p.y + (LIFT[1] * u + SHRUG[1] * sh) * k, o.p.z); mv(o.up, 1); mv(o.half, HALFLIFT); o.x.forEach((b) => mv(b, 1));
      let t = 2 * Math.atan2(q.x * o.d.x + q.y * o.d.y, q.w) * o.l; t -= Math.PI * 2 * Math.floor((t + Math.PI * 1.5) / (Math.PI * 2)); // นับ −270°…90° ทุกท่าในเกมอยู่ในช่วงนี้ แขนจึงไม่สะบัดระหว่างท่า
      o.x.forEach((b, k) => b.quaternion.setFromAxisAngle(o.d, t * o.l * k / TW).premultiply(S).multiply(o.z)); o.half.quaternion.identity().slerp(S, .5).multiply(o.h);
      const g = ss(-.7, .5, e.y), hi = ss(.45, .95, e.y); o.aim = [e.x * o.l, e.y, e.z, t]; this.mix.forEach(([L, out]) => mix(out, L.at, h, e.x * o.l, e, t)); o.half.scale.setScalar(1 + FULL * g); o.x.forEach((b, k) => { b.scale.x = b.scale.z = 1 + THICK[k] * g; }); [o.half, ...o.x].forEach((b, k) => { const r = RISE[k] * g + HIGH[k] * hi; b.position.x -= r * e.y * e.x; b.position.y += r * (1 - e.y * e.y); b.position.z -= r * e.y * e.z; });
      const pu = ss(-.55, .6, e.y) * (1 - PIT.fwd * e.z * e.z); o.pit.quaternion.copy(o.z); o.pit.position.set(o.p.x + o.l * PIT.up[0] * pu, o.p.y + PIT.up[1] * pu, o.p.z + PIT.z * e.z);
      const [m, el] = o.el; el.rotation.z = -o.l * CARRY * u; m.quaternion.identity().slerp(el.quaternion, .5); const v = -el.rotation.x / 2, k = -Math.min(TIP[1], TIP[0] * (1 / Math.cos(v) - 1)); m.scale.y = 1 - TIP[2] * Math.sin(v); m.position.set(0, el.position.y - k * Math.sin(v), -k * Math.cos(v)); const sv = Math.sin(v), j = (this.bare ? BONY[0] : BACK) * sv; o.b.quaternion.copy(m.quaternion); if (this.bare) o.b.scale.set(1 - BONY[1] * sv, 1 - BONY[2] * sv, 1); o.b.position.set(0, el.position.y - j * Math.sin(v), -j * Math.cos(v));
    });
    this.hem.forEach(([b, th, l]) => { e.set(0, -1, 0).applyQuaternion(th.quaternion); const k = 1 - SLIM[0] * ss(SLIM[1], SLIM[2], Math.acos(Math.max(-1, Math.min(1, -e.y)))); b.scale.set(k, 1, k); b.position.set(l * SLIM[3] * (1 - k), 0, SLIM[4] * (1 - k)); });
    this.f.forEach((b, k) => { b.rotation.y = this.hand.rotation.y * (k + 1) / FW; });
  }
}

function file(k) {
  if (files[k]) return files[k].p; const F = files[k] = { m: {}, bare: {}, tex: {}, hide: [] };
  return (F.p = new GLTFLoader().loadAsync('assets/sports/glb/' + k + '.glb').then(async (g) => { const body = Object.values(SETS).find((s) => s[1] === k), skin = body && await file(body[0]).then(() => files[body[0]]);
    const maps = {}; g.scene.traverse((o) => {
      if (o.userData.hide) F.hide = o.userData.hide.split(',').filter((k) => k !== 'body-shoulder'); if (!o.isSkinnedMesh) return;
      const map = o.skeleton.bones.map((b) => BONES.indexOf(b.name.replace(/\./g, ''))); if (map.includes(-1)) throw Error('bone ' + k);
      const n = o.name.replace(/_\d+$/, ''); F.m[n] = o.geometry; o.geometry.name = n; maps[n] = map; if (o.material.map) { o.material.map.anisotropy = 8; F.tex[n] = o.material.map; } // ชื่อซ้ำกับกระดูก (head) ตัวโหลดเติม _1
    });
    ['', '-lo'].forEach((lo) => { const N = ARMS.map((k) => k + lo).filter((k) => F.m[k]), G = N.map((k) => F.m[k]), old = G.map((g) => g.attributes.position.clone()); if (F.m['body-arm'] && !lo) smooth(G); N.forEach((k) => { if (/^shirt/.test(k)) sleeve(F.m[k]); }); Object.keys(F.m).forEach((k) => { if (/-lo$/.test(k) === !!lo) spread(F.m[k], maps[k]); }); ['body-arm', 'body-shoulder', 'body-torso'].forEach((k) => { if (F.m[k + lo]) bulk(F.m[k + lo], lo); }); if (G.length && !lo) blend([...ARMS, 'body-neck', 'collar'].map((k) => F.m[k]).filter(Boolean)); N.forEach((k) => { if (/^shirt/.test(k)) fit(F.m[k], skin.girth); }); if (F.m['body-arm'] && !lo) F.girth = girth([F.m['body-arm'], F.m['body-shoulder']]); relight(G, old); if (F.m['body-shoulder' + lo]) { ['body-shoulder', 'body-arm'].forEach((k) => { F.bare[k + lo] = F.m[k + lo].clone(); }); cuff(F.m['body-shoulder' + lo]); if (!lo) { tuck(F.m['body-shoulder']); tuck(F.m['body-arm']); } } });
    F.ok = true;
  }).catch((e) => { delete files[k]; throw e; }));
}
/* ตาข่ายนักมวยที่คำนวณเสร็จแล้ว (รวมรูปแก้ท่าแขนและสีหน้า) + ลายสามรูป อบไว้ใน boxer-m.bin เพราะคำนวณสดค้าง 1–3 วินาที · แก้ sport-glb.js / sport-boxface.js / ไฟล์โมเดลส่วนของนักมวย ต้องรัน tools/sports/bake-boxer.mjs ใหม่
   รูปแบบ: gzip [ความยาวหัว, หัว JSON, ข้อมูล] · ทุกค่าเป็น 16 บิต เก็บเป็นผลต่างจากจุดก่อนหน้าทีละแกน แยกไบต์ต่ำ/สูง */
const BOXER = 'boxer-m'; let BX = null;
/** on = คำนวณสดแทนไฟล์อบ (ตัวอบและหน้าปรับใบหน้าเท่านั้น) */
export const LIVE = { on: false };
export const liveGeos = () => ({ geos, at: BARE.at });
function baked() {
  if (BX) return BX.p; BX = { ok: false };
  return (BX.p = fetch('assets/sports/boxer-m.bin').then((r) => { if (!r.ok) throw Error('boxer-m.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(async (b) => {
    const n = new Uint32Array(b, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), D = new Uint8Array(b, 4 + n);
    const read = ([size, count, scale, at, type]) => { const N = size * count, o = type === 'u8' ? new Uint8Array(N) : type === 'u16' ? new Uint16Array(N) : new Float32Array(N); for (let c = 0; c < size; c++) for (let i = 0, p = at + c * count, v = 0; i < count; i++) { v = (v + D[p + i] + (D[p + i + N] << 8)) & 65535; o[i * size + c] = type ? v : (v << 16 >> 16) * scale; } return new T.BufferAttribute(o, size); };
    const geo = (g) => { const q = new T.BufferGeometry(); Object.keys(g.a).forEach((k) => q.setAttribute(k, read(g.a[k]))); q.setIndex(read(g.i)); Object.keys(g.m).forEach((k) => { q.morphAttributes[k] = g.m[k].map(read); q.morphTargetsRelative = true; }); return q; };
    for (const k of Object.keys(H.geos)) { const g = H.geos[k], hi = geo(g.hi); await new Promise((r) => setTimeout(r)); geos[k] = g.one ? hi : { hi, lo: g.lo ? geo(g.lo) : hi }; } // พักให้หน้าเว็บขยับระหว่างชิ้น
    BARE.at = H.at;
    const tex = await Promise.all(H.tex.map(async ([at, len]) => { const u = URL.createObjectURL(new Blob([D.subarray(at, at + len)], { type: 'image/webp' })), t = await new T.TextureLoader().loadAsync(u).finally(() => URL.revokeObjectURL(u)); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }));
    BX.files = [{ m: {}, tex: { head: tex[0], hair: tex[1] } }, { m: { glove: 1, shoe: 1 }, tex: { shorts: tex[2], glove: tex[2], shoe: tex[2] } }]; BX.ok = true;
  }).catch((e) => { BX = null; throw e; }));
}
/** โหลดโมเดลของชุดที่จะใช้ (ชุดที่ไม่มีโมเดล = ไม่ต้องโหลด) */
export const glbReady = (wear) => Promise.all([...wear.flatMap((w) => (w === BOXER && !LIVE.on ? [] : SETS[w] || [])).map(file), wear.includes(BOXER) && boxFaceReady(LIVE.on), wear.includes(BOXER) && !LIVE.on && baked()]);
export const hasGlb = (o) => !!SETS[o.wear] && (o.wear === BOXER && !LIVE.on && BX && BX.ok || SETS[o.wear].every((k) => files[k] && files[k].ok)) && !o.helmet && !o.cap && !o.band;

/* ระยะดึงเข้าหากล้องเฉพาะความลึก (ม.): เสื้อทับกางเกงเสมอ ผิวอยู่หลังผ้า */
/* กางเกงมวย = .022 (ต้นขาด้านในชิดผ้า) */
const PULL = { shirt: .02, collar: .028, sock: .004, band: .004, hair: .006 };
const KEEP = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
function part(g, hands, pull) { // hands = [ขวา, ซ้าย] 0 คลาย 1 กำปั้น 2 จับด้าม (ลำดับ morph ในไฟล์ + 1)
  const q = new T.BufferGeometry(), n = g.attributes.position.count, f = g.morphAttributes.position; q.setIndex(g.index);
  KEEP.forEach((k) => q.setAttribute(k, g.attributes[k] || new T.BufferAttribute(new Float32Array(n * 2), 2)));
  if (/^hair/.test(g.name)) q.setAttribute('strand', g.attributes._strand || new T.BufferAttribute(new Float32Array(n * 4), 4));
  if (/^shorts/.test(g.name)) { const I = g.attributes.skinIndex.clone(); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const b = LEGB[I.getComponent(i, k)]; if (b) I.setComponent(i, k, b); } q.setAttribute('skinIndex', I); }
  q.setAttribute('pull', new T.BufferAttribute(new Float32Array(n).fill(pull), 1));
  if (f && (hands[0] || hands[1])) { const P = g.attributes.position.clone(); for (let i = 0; i < n; i++) { const d = f[hands[P.getX(i) > 0 ? 1 : 0] - 1]; if (d) P.setXYZ(i, P.getX(i) + d.getX(i), P.getY(i) + d.getY(i), P.getZ(i) + d.getZ(i)); } q.setAttribute('position', P); q.setAttribute('normal', bend(q, g)); }
  return q;
}
function bend(q, g) { // เส้นตั้งฉากใหม่เฉพาะจุดที่นิ้วขยับ ที่เหลือคงเดิมเพื่อไม่ให้เห็นรอยต่อชิ้น
  const o = g.attributes.normal, O = g.attributes.position, P = q.attributes.position, I = q.index.array, sum = {}, key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e5)).join(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]).sub(a); c.fromBufferAttribute(P, I[t + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const w = key(I[t + k]); (sum[w] || (sum[w] = new T.Vector3())).add(b); } }
  const N = o.clone(); for (let i = 0; i < o.count; i++) if (Math.hypot(P.getX(i) - O.getX(i), P.getY(i) - O.getY(i), P.getZ(i) - O.getZ(i)) > 1e-4) { a.copy(sum[key(i)]).normalize(); N.setXYZ(i, a.x, a.y, a.z); } return N;
}

function mat(type, map, main, base, who) { // skinb = ผิวนักมวย · face = หัวนักมวย
  const k = [type, map.uuid, main, base, who].join(), box = type === 'skinb' || type === 'face', kind = box ? 'skin' : type === 'hairb' ? 'hair' : type; if (mats[k]) return mats[k];
  const m = mats[k] = new T.MeshStandardMaterial({ map, roughness: { hair: .6, satin: .5, glove: .36 }[kind] || .85, side: T.DoubleSide, alphaToCoverage: kind === 'hair' }), U = { uMain: { value: new T.Color(main) }, uBase: { value: new T.Color(base) } };
  if (kind === 'skin' || kind === 'hair') { const c = new T.Color(main), z = new T.Color(kind === 'skin' ? SKIN0 : HAIR0); m.color.setRGB(c.r / z.r, c.g / z.g, c.b / z.b); if (type === 'hairb') { const k = m.color.r * .3 + m.color.g * .59 + m.color.b * .11; m.color.multiplyScalar(Math.pow(k, -.95)); } } // ผมสีอ่อนกว่าดำ: คงโทนสี ไม่ให้สว่างจนเป็นผมหงอก
  if (type === 'face') m.userData.w = new T.Vector4(); // น้ำหนักสีหน้าของคนนี้ (who แยกวัสดุรายคน)
  if (type === 'hairb') Object.assign(m, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); // ปลายผมไม่เขียนค่าโปร่งใสลงผืนภาพ ไม่งั้นพื้นหน้าเว็บสีขาวลอดออกมาเป็นขอบขาว
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pull;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*(mvPosition+vec4(0.,0.,pull' + (kind === 'glove' ? '+.035' : '') + ',0.));gl_Position.z=q.z/q.w*gl_Position.w;}'); // นวมบังผมที่จมอยู่ข้างใน 3.5 ซม. (ท่าการ์ดแนบหัว)
    if (/cloth|satin|glove/.test(kind)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMain;uniform vec3 uBase;').replace('#include <map_fragment>', 'vec3 bt=texture2D(map,vMapUv).rgb;float n=min(bt.r,min(bt.g,bt.b)),rd=max(0.,bt.r-max(bt.g,bt.b));float rk=rd*smoothstep(.15,.4,rd/max(bt.r,.01));diffuseColor.rgb=(n+rd-rk)*uBase*1.2+rk*uMain*1.4+(bt-vec3(n+rd,n,n));'); // แดง = สีทีม ขาว = สีพื้น
    if (kind === 'skin') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCave;').replace('#include <skinbase_vertex>', 'vCave=length(objectNormal);\n#include <skinbase_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCave;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=pow(vec3(clamp(vCave,.5,1.2)),vec3(.75,1.,1.12));').replace('#include <opaque_fragment>', `vec3 sl=outgoingLight/max(diffuseColor.rgb,vec3(.02));float sy=dot(sl,vec3(.3,.59,.11));sl=mix(sl,vec3(sy),${TONE[0].toFixed(3)})*pow(max(sy,.001)/${TONE[1].toFixed(3)},${((box ? BOXTONE[0] : TONE[2]) - 1).toFixed(3)});float dy=dot(diffuseColor.rgb,vec3(.3,.59,.11));outgoingLight=mix(diffuseColor.rgb,vec3(dy),${(box ? BOXTONE[3] : TONE[3]).toFixed(3)})*sl;\n#include <opaque_fragment>`); } // CAVE, TONE
    if (kind === 'skin') { // เงามันบางๆ แบบไฟนุ่มด้านหน้า: แก้ม จมูก หน้าผากมากกว่าลำตัว
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;float h3(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 o=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+o.yxx),f.x),mix(h3(i+o.xyx),h3(i+o.yyx),f.x),f.y),mix(mix(h3(i+o.xxy),h3(i+o.yxy),f.x),mix(h3(i+o.xyy),h3(i+o.yyy),f.x),f.y),f.z);}')
        .replace('#include <opaque_fragment>', `vec3 r=vRest;float hm=(1.-smoothstep(.03,.09,dot(diffuseColor.rgb,vec3(.3,.59,.11))))*(1.-smoothstep(.03,.05,r.z))*smoothstep(.55,.6,r.y);outgoingLight=mix(outgoingLight,vec3(1.04,1.,.93)*dot(outgoingLight,vec3(.3,.59,.11))*.62,hm);float fc=smoothstep(.57,.6,r.y)*smoothstep(.02,.06,r.z),ax=abs(r.x),ck=exp(-pow((ax-.045)/.018,2.)-pow((r.y-.668)/.02,2.)),ns=exp(-pow(ax/.009,2.)-pow((r.y-.672)/.024,2.)),fh=exp(-pow(ax/.04,2.)-pow((r.y-.728)/.018,2.)),lp=exp(-pow(ax/.018,2.)-pow((r.y-.607)/.005,2.));float oil=mix(${OIL[1]},${OIL[1]}+${OIL[2]}*clamp(ck+ns*1.3+fh*.6+lp,0.,1.4),fc),px=fwidth(r.x)+fwidth(r.y),po=mix(n3(r*1400.),.5,smoothstep(.0004,.0011,px));vec3 kh=normalize(normalize(vViewPosition)+normalize(vec3(.55,.75,.7)));float kd=max(0.,dot(geometryNormal,kh));outgoingLight+=vec3(1.,.95,.88)*${OIL[0]}*oil*(pow(kd,18.)*.6+pow(kd,60.)*.6)*(.55+.9*po)*(1.-hm);
#include <opaque_fragment>`); }
    if (kind === 'hair') { // ปลายช่อแตกเป็นเส้น (strand = ขวางช่อ, ตามยาว, เลขช่อ, กว้าง) + เงานุ่มพาดขวางเส้นผม
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 strand;varying vec2 vStrand;flat varying vec2 vLock;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrand=strand.xy;vLock=strand.zw;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vStrand;flat varying vec2 vLock;float hs(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\nfloat hk=0.,ha=1.;if(vLock.y>0.){float n=floor(vLock.y/${LOCK[0]}+.5),x=(vStrand.x*.5+.5)*n,k=min(floor(x),n-1.),e=mix(${LOCK[1]},1.,hs(vec2(k,vLock.x))),d=min(max((e-vStrand.y)/${type === 'hairb' ? LOCK[2] * 2.2 : LOCK[2]},${type === 'hairb' ? '.06' : '.4'})-abs(x-k-.5)*2.,(e-vStrand.y)*20.);ha=clamp(d/(fwidth(x)*2.+fwidth(vStrand.y)/${LOCK[2]}+1e-4)+.5,0.,1.);if(ha<.02)discard;hk=hs(vec2(floor((vStrand.x*.5+.5)*n*3.),vLock.x+7.));diffuseColor.rgb*=mix(1.,.7+.6*hk,1.-smoothstep(.3,1.,fwidth(x*3.)));}diffuseColor.a=ha;`)
        .replace('#include <opaque_fragment>', `float hy=dot(outgoingLight,vec3(.3,.59,.11));outgoingLight=vec3(${type === 'hairb' ? '1.14,1.,.84' : '1.04,1.,.93'})*${(type === 'hairb' ? BOXHAIR[0] : GLOSS[0]).toFixed(3)}*pow(hy,${GLOSS[1].toFixed(3)});
if(vLock.y>0.){vec3 a=dFdx(vViewPosition),b=dFdy(vViewPosition),t=cross(b,geometryNormal)*dFdx(vStrand.y)+cross(geometryNormal,a)*dFdy(vStrand.y);t/=max(length(t),1e-9);vec3 h=normalize(normalize(vViewPosition)+normalize((viewMatrix*vec4(.25,1.,.35,0.)).xyz));float q=dot(t,h)+(hk-.5)*.22;outgoingLight+=vec3(1.,.98,.95)*${type === 'hairb' ? BOXHAIR[1] : SHINE[0]}*pow(max(0.,1.-q*q),${SHINE[1]})*(.35+hk)*smoothstep(.02,.35,vStrand.y)*smoothstep(-.1,.6,dot(geometryNormal,h));}
#include <opaque_fragment>`); }
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,vec3(0.,.25,.97),' + (box ? BOXTONE[1] : .38) + '));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*' + (box ? BOXTONE[2] : .2) + ';'); if (type === 'face') faceShader(s, m.userData.w); // แสงนุ่มแบบเดียวกับ bodyMat
  };
  m.customProgramCacheKey = () => 'sport-glb-' + type; return m;
}

/* ผิวไหล่ตอนชูแขน: จัดท่าเหยียดแขนตีลูก (FULLUP) ตอนสร้างชุดครั้งแรก ยกผิวด้านบนของไหล่ที่ยุบเว้าขึ้นถึงเส้นระหว่างบ่ากับกล้ามหน้าแขน แล้วเกลี่ย แล้วแปลงกลับเป็น morph [ซ้าย, ขวา] ที่เปิดตามองศายกแขน (Twist.puff)
   FILL = [รอบเกลี่ยต่อรอบทำซ้ำ, ยุบได้มากสุดต่อจุด (ม.), เริ่ม, เต็ม, เริ่มจาง, หมด (ม. ตามแนวแขน), เริ่ม, เต็ม (ม. เหนือแกนแขนในท่านั้น), ผ้าเริ่มตรึง, ตรึงสุด (ม. ก่อนชายแขนเสื้อ)] · LINE = [ปลายฝั่งบ่า, ปลายฝั่งแขน (ม. ตามแนวแขน), หย่อนกลางเส้น, หนาที่ยกตาม, ครึ่งกว้าง (ม.), ทิศที่ยก (เรเดียนรอบแขน), รอบทำซ้ำ, ปูดกดลงได้มากสุด (ม.)] */
const FULLUP = [166, 44, 38, 6], FILL = [8, .004, -.12, -.04, .19, .25, -.04, .01, .13, .16], LINE = [-.035, .165, .012, .09, .06, [-.6, -.2, .2, .6], 6, .02];
/* แขนเปล่า (ไม่มีเสื้อ): ใต้ต้นแขนยุบตอนชูแขน → เติมให้เป็นเส้นโค้งเต็มจากศอกถึงรักแร้ รูปแบบเดียวกับ LINE (โค้งติดลบ = นูนออก) */
const UNDER = [.03, .27, -.028, .05, .05, [2.1, 2.6, 3.1, 3.6, 4.1], 6, .0];
/* คำนวณรูปแก้จากหลายท่า แล้วผสมตามทิศแขนจริง (NEAR = [ความกว้างของแต่ละท่า, ส่วนที่คืนรูปเดิมเมื่อไกลทุกท่า]) · [ท่าแขน, จุดเริ่มของ LINE (ม.), เติมใต้แขนไหม, ดึงเนื้อเข้าแกนกระดูกไหม] · at = ทิศแขนกับการบิดของแต่ละท่า วัดตอนคำนวณ */
const BARE = { p: [[FULLUP, LINE[0], 1], [[0, 170, 0, 0], .03, 1, 1], [[180, 0, 0, 0], .03, 1, 1], [[137, 70, 17, 8], LINE[0], 1], [[176, 65, 85, 8], LINE[0], 1], [[90, 60, 0, 90], LINE[0]], [[0, 90, 0, 0], LINE[0]], [[90, 88, -90, 90], LINE[0]]], at: [] };
const CLOTH = { p: [FULLUP, [180, 0, 0, 0], [137, 70, 17, 63], [107, 78, 3, 91], [90, 0, 0, 60], [0, 90, 0, 0], [0, 130, 0, 20], [0, 170, 0, 0], [127, 42, 40, 15]].map((p) => [p, LINE[0]]), at: [] };
const DELT = [.072, .034, .022]; // หัวไหล่นูนที่ขอบบนของแขนเปล่าตอนยก [กลาง, กว้าง (ม. ตามแนวแขน), สูง (ม.)]
/* แขนเปล่าตอนแขนเกือบตั้งตรง: ผิวหน้าไหล่พับทับกันเอง → คลี่ด้วยการเกลี่ยแรงเฉพาะรอบรอยพับ แล้วเกลี่ยแนวไหล่ทั้งวงโดยไม่ให้หด [เริ่ม, เต็ม (แกนตั้งของทิศแขน), มุมที่นับว่าพับ (cos), วงจุดรอบรอยพับ, รอบคลี่, รอบเกลี่ยแนวไหล่] */
const OPEN = [.6, .85, .1, 2, 20, 30];
/* ยื่นแขนไปข้างหน้า: ผ้าหน้าอกไม่ถูกแขนดึงลง ลายแนวนอนจึงตรง · FLAT = [แขนชี้หน้าเริ่ม, เต็ม, ห่างกลางตัวเริ่มปล่อย, ปล่อยหมด (ม.), คอเสื้อเริ่มปล่อย, ปล่อยหมด] */
const FLAT = [.35, .8, .16, .2, .1, .15];
const NEAR = [.09, .03], AXIS = [[.04, .13, .24, .32], [-.06, .03, .24, .32]]; // AXIS = ช่วงที่ดึงเข้าแกน (ม. ตามแนวแขน) [ผ้า, ผิว]
/* ถอดเสื้อ ชูแขนเกือบตั้ง: TRAP = กล้ามบ่ายกขึ้นชิดคอ [สูง, ห่างกลางตัว, กว้าง (ม.)] · INNER = เติมหัวไหล่ด้านในฝั่งคอ [หนา, กลาง, กว้าง (ม. ตามแนวแขน)] */
const TRAP = [.09, .09, .05], INNER = [.025, .07, .05];
const SNUG = [.1, .15, .003]; // แขนเสื้อตอนยกแขนห่างแกนแขนเท่าท่าพัก [เริ่ม, เต็ม (ม. ตามแนวแขน), หลวมเพิ่มได้ (ม.)]
function mix(out, at, h, x, e, t) { const g = at.map(([a, b, c, r]) => Math.exp(-((x - a) ** 2 + (e.y - b) ** 2 + (e.z - c) ** 2 + ((t - r) / Math.PI) ** 2) / NEAR[0])), f = ss(-.5, -.05, e.y) / (g.reduce((a, b) => a + b, 0) + NEAR[1]); g.forEach((v, k) => { out[k * 2 + h] = v * f; }); }
/* สะบักของแขนเปล่า: นูนจริงบนแผ่นหลังและหมุนตามองศายกแขน (มุมล่างเลื่อนออกข้าง) · พิกัดท่าพัก x = ห่างกลางหลัง
   BLADE = จุดของสะบักตอนแขนลง: มุมบน ต้นสันสะบัก มุมล่าง ใต้หัวไหล่ ปลายสันสะบัก · SPIN = [จุดหมุน x, y, เริ่มหมุนที่ยกแขน (องศา), หมุนต่อองศายก, หมุนมากสุด] · RISEB = สูง (ม.) [แผ่น, ขอบใน, ร่องข้างขอบใน, สันสะบัก, ร่องใต้ขอบล่าง] */
const BLADE = [[.066, .452], [.062, .428], [.078, .318], [.140, .412], [.138, .462]], SPIN = [.108, .418, 30, .3, 38], RISEB = [.005, .004, .005, .0015, .004].map((v) => v * 1.2);
/* ความเข้มในร่องและความสว่างบนสันของสะบัก [ร่อง, สัน] ฝากไว้ในความยาวเส้นตั้งฉาก (1 = สีเดิม) จึงเลื่อนตาม morph และเท่ากันสองข้างไม่ว่าแสงมาทางไหน */
/* แสงบนผิวแบบคลิปต้นแบบ (นุ่ม เป็นกลาง) ไม่แตะแสงของสนาม: [ลดสีของแสงที่ตกบนผิว, ความสว่างกลาง, ความต่างมืดสว่าง (1 = ตามแสงจริง), ลดความสดของสีผิว] */
/* ผมดำแบบคลิป: [ความสว่าง, ความต่างมืดสว่าง] กดเงาสะท้อนสีเทาและขอบฟ้า */
/* ปลายผม: [กว้างต่อเส้น (ม.), เส้นสั้นสุดจบที่ส่วนไหนของช่อ, ช่วงที่เรียวแหลม] · เงาผม: [ความสว่าง, ความแคบ] */
const LOCK = ['.0046', '.74', '.2'], SHINE = ['.066', '24.'];
/* เงามันบนผิว: [ความสว่าง, ทั้งตัว, เพิ่มที่แก้ม จมูก หน้าผาก ปาก] */
const OIL = ['.12', '.22', '.8'];
const GLOSS = [.42, .85];
const TONE = [.9, .55, .6, .06];
const BOXHAIR = [.22, '.024']; // ผมนักมวย: ความสว่าง, เงา
/* ผิวนักมวย: เงาชัดกว่าชุดอื่นให้หน้าและกล้ามมีมิติ [ความต่างมืดสว่าง, เอนเส้นตั้งฉากเข้าหากล้อง, แสงในตัว] */
const BOXTONE = [.86, .2, .1, -.05];
const CAVE = [.32, .05];
const seg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], n = Math.hypot(ex, ey), px = x - a[0], py = y - a[1], u = Math.max(0, Math.min(1, (px * ex + py * ey) / (n * n))); return [Math.hypot(px - u * ex, py - u * ey), (ex * py - ey * px) / n]; }, bell = (d, w) => Math.exp(-d * d / (2 * w * w));
function blade(deg) { // → ความสูงของสะบักที่ (x, y) เมื่อยกแขน deg องศา
  const r = Math.max(0, Math.min(SPIN[4], (deg - SPIN[2]) * SPIN[3])) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), [A, M, I, G, S] = BLADE.map(([x, y]) => { x -= SPIN[0]; y -= SPIN[1]; return [SPIN[0] + x * c - y * s, SPIN[1] + x * s + y * c]; });
  return (x, y) => { const [d, k] = seg(x, y, A, I), [e, j] = seg(x, y, I, G), [f] = seg(x, y, M, S), [, t] = seg(x, y, S, A), inn = Math.min(k, j, t * .5), g1 = bell(Math.hypot(Math.max(0, d - Math.abs(k)), k + .017), .009), g2 = bell(Math.hypot(Math.max(0, e - Math.abs(j)), j + .016), .009), top = bell(d, .009), h = RISEB[0] * ss(-.012, .014, inn) + RISEB[1] * top - RISEB[2] * g1 + RISEB[3] * bell(f, .016) - RISEB[4] * g2, f0 = ss(.012, .035, x) * (1 - ss(.145, .175, x)) * ss(.24, .28, y) * (1 - ss(.45, .495, y)); return [h * f0, 1 - (CAVE[0] * Math.max(g1, g2 * .8) - CAVE[1] * top) * f0]; };
}
/* ตาข่ายแผ่นหลังห่างจุดละ ~2.4 ซม. → แบ่งขอบครึ่งหนึ่งเฉพาะแผ่นหลัง (สามเหลี่ยมข้างเคียงแบ่งตาม จึงไม่มีรอยแยก) */
const ROUND = { cloth: [240, (P, i) => { const [, t, a, , r] = along(P, i); return t > -.05 && t < .21 && r < .1 && a > -.075; }], skin: [160, (P, i) => Math.abs(P.getX(i)) > .24 && P.getY(i) > -.02] };
const bow = (P, N, a, b) => { const d = new T.Vector3(P.getX(b) - P.getX(a), P.getY(b) - P.getY(a), P.getZ(b) - P.getZ(a)), u = new T.Vector3().fromBufferAttribute(N, a).normalize(), v = new T.Vector3().fromBufferAttribute(N, b).normalize(); return u.multiplyScalar(d.dot(u)).sub(v.multiplyScalar(d.dot(v))).multiplyScalar(.25); }; // ผิวโค้งห่างจากกึ่งกลางขอบเท่าไร
const welds = (P) => { const key = new Map(); return Int32Array.from({ length: P.count }, (_, i) => { const k = ((Math.round(P.getX(i) * 1e4) + 32768) * 65536 + Math.round(P.getY(i) * 1e4) + 32768) * 65536 + Math.round(P.getZ(i) * 1e4) + 32768; let v = key.get(k); if (v === undefined) key.set(k, v = key.size); return v; }); }; // กุญแจเป็นตัวเลข (เร็วกว่าข้อความ)
/* แบบหยาบตอนใส่เสื้อ: แบ่งเฉพาะขอบที่เหลี่ยมที่สุดของไหล่ แขนเสื้อ และแขน ไม่เกิน max สามเหลี่ยม (เทสต์จำกัด 6,000 ต่อคน) */
function round(g, hi, max, zone) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, id = welds(P), E = new Map(), on = Array.from({ length: P.count }, (_, i) => zone(P, i)), sum = {}, S = surface(hi), put = new Map(), c = new T.Vector3();
  for (let i = 0; i < P.count; i++) if (on[i]) (sum[id[i]] || (sum[id[i]] = new T.Vector3())).add(new T.Vector3().fromBufferAttribute(N, i)); for (let i = 0; i < P.count; i++) if (on[i] && sum[id[i]].lengthSq() > .01) { const v = sum[id[i]].clone().normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  const key = (a, b) => Math.min(id[a], id[b]) * P.count + Math.max(id[a], id[b]);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; if (!on[a] || !on[b]) continue; const e = key(a, b), q = E.get(e); if (q) q[1]++; else { c.set(P.getX(a) + P.getX(b), P.getY(a) + P.getY(b), P.getZ(a) + P.getZ(b)).multiplyScalar(.5); const n = new T.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)), f = n.length() > 1.1 ? S.find(c, n.normalize(), -1) : -1, d = f < 0 ? 0 : S.best.distanceTo(c); if (d) put.set(e, S.best.clone().sub(c)); E.set(e, [d < .02 ? d : 0, 1]); } }
  const pick = new Set(); let left = max; for (const [e, [h, c]] of [...E].sort((a, b) => b[1][0] - a[1][0])) { if (!h || left < c) break; left -= c; pick.add(e); }
  refine(g, () => true, null, (a, b) => put.get(key(a, b)), (a, b) => pick.has(key(a, b)));
}
const CELL = .02; // ขนาดช่องค้นหา (ม.)
function surface(hi) { // → หาจุดบนผิวแบบละเอียดที่ใกล้ที่สุด (chart = เฉพาะแผ่นลายนั้น) ผลอยู่ใน best
  const P = hi.attributes.position, U = hi.attributes.uv, I = hi.index.array, id = welds(P), up = [], top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), v = Int32Array.from({ length: P.count }, (_, i) => { const k = (id[i] * 32768 + Math.round(U.getX(i) * 4096) + 16384) * 32768 + Math.round(U.getY(i) * 4096) + 16384; let q = seen.get(k); if (q === undefined) { seen.set(k, q = up.length); up.push(q); } return q; });
  for (let t = 0; t < I.length; t += 3) { up[top(v[I[t]])] = top(v[I[t + 1]]); up[top(v[I[t + 1]])] = top(v[I[t + 2]]); }
  const m = I.length / 3, of = Int32Array.from({ length: m }, (_, t) => top(v[I[t * 3]])), G = new Float32Array(m * 7), mark = new Int32Array(m), cell = new Map(), at = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, fl = (x) => Math.floor(x / CELL), [tri, q, w, n, best] = [new T.Triangle(), new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()], set = (t) => { tri.a.fromBufferAttribute(P, I[t]); tri.b.fromBufferAttribute(P, I[t + 1]); tri.c.fromBufferAttribute(P, I[t + 2]); }; let turn = 0;
  for (let t = 0; t < m; t++) { set(t * 3); tri.getMidpoint(q); tri.getNormal(w); G.set([q.x, q.y, q.z, Math.max(q.distanceTo(tri.a), q.distanceTo(tri.b), q.distanceTo(tri.c)), w.x, w.y, w.z], t * 7); const { a, b, c } = tri, r = (k, f) => fl(f(a[k], b[k], c[k])), X = r('x', Math.max), Y = r('y', Math.max), Z = r('z', Math.max); for (let x = r('x', Math.min); x <= X; x++) for (let y = r('y', Math.min); y <= Y; y++) for (let z = r('z', Math.min); z <= Z; z++) { const k = at(x, y, z), L = cell.get(k); if (L) L.push(t); else cell.set(k, [t]); } }
  const find = (p, nor, chart) => { const cx = fl(p.x), cy = fl(p.y), cz = fl(p.z), nx = nor.x, ny = nor.y, nz = nor.z; let d = 1e9, f = -1; turn++; for (let r = 0; r <= 3; r++) { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) continue; const L = cell.get(at(cx + x, cy + y, cz + z)); if (L) for (const t of L) { if (mark[t] === turn) continue; mark[t] = turn; if (chart >= 0 && of[t] !== chart) continue; const o = t * 7, far = G[o + 4] * nx + G[o + 5] * ny + G[o + 6] * nz < .2 ? .03 : 0; if (Math.hypot(G[o] - p.x, G[o + 1] - p.y, G[o + 2] - p.z) - G[o + 3] + far >= d) continue; set(t * 3); tri.closestPointToPoint(p, q); const e = q.distanceTo(p) + far; if (e < d) { d = e; f = t * 3; best.copy(q); } } } if (f >= 0 && d <= r * CELL) break; } return f; };
  return { P, U, I, tri, w, n, best, set, find, chart: (t) => of[t / 3] };
}
function refine(g, zone, poses, curve = 0, edge) { // curve = ดันจุดใหม่ออกตามความโค้งของผิว ขอบจึงกลมขึ้น ไม่ใช่แค่ถี่ขึ้น // poses = เมทริกซ์กระดูกของแต่ละท่าใน morph → จุดใหม่อยู่กึ่งกลางจุดเดิมในท่านั้นจริง (เฉลี่ย morph เฉยๆ = ขอบหยักตอนยกแขน)
  const P = g.attributes.position, I = g.index.array, on = zone || ((i) => Math.abs(P.getX(i)) < .185 && P.getY(i) > .22 && P.getY(i) < .52 && P.getZ(i) < -.03), z = Array.from({ length: P.count }, (_, i) => on(i)), mid = new Map(), pair = [], out = [], n = P.count;
  const m = (a, b) => { if (!z[a] || !z[b] || (edge && !edge(a, b))) return -1; const k = Math.min(a, b) * n + Math.max(a, b); let v = mid.get(k); if (v === undefined) { mid.set(k, v = n + pair.length); pair.push([a, b]); } return v; };
  for (let t = 0; t < I.length; t += 3) { let a = I[t], b = I[t + 1], c = I[t + 2]; for (let r = 0; r < 2 && !(m(a, b) >= 0 && (m(b, c) >= 0 || m(c, a) < 0)); r++) [a, b, c] = [b, c, a]; const x = m(a, b), y = m(b, c), w = m(c, a); if (x < 0) out.push(a, b, c); else if (y < 0) out.push(a, x, c, x, b, c); else if (w < 0) out.push(a, x, c, x, y, c, x, b, y); else out.push(a, x, w, x, b, y, w, y, c, x, y, w); }
  const grow = (A) => { const s = A.itemSize, B = new Float32Array((n + pair.length) * s); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) B[i * s + k] = A.getComponent(i, k); pair.forEach(([a, b], i) => { for (let k = 0; k < s; k++) B[(n + i) * s + k] = (A.getComponent(a, k) + A.getComponent(b, k)) / 2; }); return new T.BufferAttribute(B, s); };
  const J = g.attributes.skinIndex, W = g.attributes.skinWeight, X = new Uint16Array((n + pair.length) * 4), Y = new Float32Array((n + pair.length) * 4), bone = (o, f, i) => { for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w) o[J.getComponent(i, k)] = (o[J.getComponent(i, k)] || 0) + w * f; } };
  for (let i = 0; i < n + pair.length; i++) { const o = {}; if (i < n) bone(o, 1, i); else pair[i - n].forEach((j) => bone(o, .5, j)); const L = Object.entries(o).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), q = L.reduce((a, b) => a + b[1], 0) || 1; L.forEach(([b, w], k) => { X[i * 4 + k] = b; Y[i * 4 + k] = w / q; }); }
  const up = curve ? pair.map(([a, b]) => curve.call ? curve(a, b).clone() : bow(P, g.attributes.normal, a, b).multiplyScalar(curve)) : [];
  ['position', 'normal', 'uv', 'pull'].forEach((k) => g.setAttribute(k, grow(g.attributes[k]))); g.setAttribute('skinIndex', new T.BufferAttribute(X, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(Y, 4)); if (g.morphAttributes.position) g.morphAttributes.position = g.morphAttributes.position.map(grow); g.setIndex(new T.BufferAttribute(new Uint32Array(out), 1));
  if (poses) { const Q = g.attributes.position.array, D = g.morphAttributes.position, M = new T.Matrix4(), v = new T.Vector3(), w = new T.Vector3(); const mat = (B, i) => { M.elements.fill(0); for (let k = 0; k < 4; k++) { const f = Y[i * 4 + k], b = X[i * 4 + k] * 16; if (f) for (let e = 0; e < 16; e++) M.elements[e] += B[b + e] * f; } return M; };
    poses.forEach((B, p) => pair.forEach(([a, b], i) => { i += n; const E = D[p * 2 + (Q[i * 3] > 0 ? 0 : 1)].array, at = (o, j) => o.set(Q[j * 3] + E[j * 3], Q[j * 3 + 1] + E[j * 3 + 1], Q[j * 3 + 2] + E[j * 3 + 2]).applyMatrix4(mat(B, j)); at(v, a).add(at(w, b)).multiplyScalar(.5).applyMatrix4(mat(B, i).invert()); E[i * 3] = v.x - Q[i * 3]; E[i * 3 + 1] = v.y - Q[i * 3 + 1]; E[i * 3 + 2] = v.z - Q[i * 3 + 2]; })); }
  const len = (N, i) => Math.hypot(N.getX(i), N.getY(i), N.getZ(i)); up.forEach((v, i) => { const N = g.attributes.normal, [a, b] = pair[i], f = (len(N, a) + len(N, b)) / 2 / (len(N, n + i) || 1); N.setXYZ(n + i, N.getX(n + i) * f, N.getY(n + i) * f, N.getZ(n + i) * f); g.attributes.position.setXYZ(n + i, g.attributes.position.getX(n + i) + v.x, g.attributes.position.getY(n + i) + v.y, g.attributes.position.getZ(n + i) + v.z); });
}
/* ลอนกล้ามแขนเทียบคลิปหมุนตัว: ผิวแขนคลี่เป็นแผ่น [ระยะตามแขน, ระยะรอบแขน] (ม. · รอบแขน 0 = นอก + = หน้า − = หลัง) · HUMP = ลอน [กลาง, ครึ่งยาว/ครึ่งกว้าง, สูง] · VALE = ร่อง [จุดต่อกันเป็นเส้น, กว้าง, ลึก, ความเข้ม] */
const HUMP = [[.075, .0, .05, .034, .0045], [.175, .078, .055, .026, .006], [.13, -.052, .075, .024, .0025], [.135, -.1, .075, .024, .002], [.325, .034, .04, .018, .0035], [.335, -.03, .045, .017, .003]].map((v) => [...v.slice(0, 4), v[4] * 1.4]);
const VALE = [
  [[[.075, .058], [.105, .042], [.132, .02], [.145, 0]], .011, .003, .24], [[[.145, 0], [.13, -.022], [.1, -.045], [.07, -.062]], .009, .004, .36], // ขอบหัวไหล่ หน้า/หลัง
  [[[.15, .006], [.19, .032], [.25, .042]], .01, .002, .15], // หน้าแขนกับด้านข้าง
  [[[.15, -.014], [.178, -.032], [.2, -.055], [.178, -.076], [.17, -.1]], .008, .001, .34], // หลังแขนรูปเกือกม้า
  [[[.33, .006], [.38, -.004]], .008, .002, .16], [[[.33, -.052], [.38, -.045]], .007, .002, .22], // ท่อนแขน
].map(([L, w, d, c]) => [L, w, d * 1.4, c * 1.6]);
function muscle(g, from, fine, poses) { // from = เริ่มปั้นที่ระยะเท่าไรจากหัวไหล่ (ใต้แขนเสื้อไม่ปั้น ไม่งั้นทะลุผ้า)
  const zone = (i) => { const [, t, , , r] = along(g.attributes.position, i); return Math.abs(g.attributes.position.getX(i)) > .15 && t > from - .02 && (t < .225 || t > .335) && t < .43 && r < .095; }, far = (i) => { const [, t, , , r] = along(g.attributes.position, i); return Math.abs(g.attributes.position.getX(i)) > .1 && t > -.08 && t < .5 && r < .13; };
  if (poses) refine(g, fine ? zone : far, poses, 1); // แบบหยาบแบ่งทั้งแขนรวมศอก ขอบจึงไม่เหลี่ยม · เว้นศอก: จุดแถวนั้นเกาะกระดูกหลายชิ้น แบ่งแล้วหยักตอนงอ
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, n = P.count, key = new Map(), id = new Int32Array(n), hit = new Uint8Array(n), H = new Float32Array(n), S = new Float32Array(n), Q = P.array.slice(); let c = 0;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(Q[i * 3 + q] * 1e4)).join(); if (!key.has(k)) key.set(k, c++); id[i] = key.get(k); if (!zone(i)) continue;
    const [, t, , , r, q] = along(P, i), s = (q > 8 ? q - 16 : q) * .0177, f = ss(from, from + .03, t) * (1 - ss(.205, .225, t) * (1 - ss(.335, .355, t))) * (1 - ss(.38, .42, t)) * (1 - ss(.065, .09, r)) * ss(.155, .185, Math.abs(P.getX(i))); if (!f) continue; hit[i] = 1; let h = 0, d = 0, v = 0;
    HUMP.forEach(([a, b, l, w, k]) => { const e = Math.min(Math.abs(s - b), .283 - Math.abs(s - b)), u = 1 - ((t - a) / l) ** 2 - (e / w) ** 2; if (u > -1) h += k * ss(-1, 1, u); });
    VALE.forEach(([L, w, k, m]) => { let e = 9; for (let j = 1; j < L.length; j++) e = Math.min(e, seg(t, s, L[j - 1], L[j])[0]); const end = ss(0, .03, t - L[0][0] + .03) , b = bell(e, w) * end; v = Math.max(v, k * b); d = Math.max(d, m * b); }); h -= v * (1 - 1 * bell(t - .155, .03) * bell(s, .035)); // ปลายหัวไหล่ด้านนอกตื้นลง เหลือแต่เงา ไม่งั้นขอบใต้แขนเป็นปุ่มตอนชูเฉียง · ร่องที่มาบรรจบกันใช้ค่าลึกสุด ไม่บวกกัน (บวก = บุ๋มเป็นรอยหักที่ปลายหัวไหล่)
    H[i] = h * f; S[i] = d * f; }
  const tri = []; for (let t = 0; t < I.length; t += 3) if (hit[I[t]] || hit[I[t + 1]] || hit[I[t + 2]]) tri.push(t); const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
  const face = (A) => { const F = new Float32Array(c * 3); tri.forEach((t) => { a.fromArray(A, I[t] * 3); b.fromArray(A, I[t + 1] * 3).sub(a); d.fromArray(A, I[t + 2] * 3).sub(a); b.cross(d); for (let k = 0; k < 3; k++) { const j = id[I[t + k]] * 3; F[j] += b.x; F[j + 1] += b.y; F[j + 2] += b.z; } }); for (let j = 0; j < c * 3; j += 3) { const l = Math.hypot(F[j], F[j + 1], F[j + 2]) || 1; F[j] /= l; F[j + 1] /= l; F[j + 2] /= l; } return F; };
  const f0 = face(Q); for (let i = 0; i < n; i++) if (hit[i]) for (let k = i * 3; k < i * 3 + 3; k++) P.array[k] = Q[k] + f0[id[i] * 3 + k - i * 3] * H[i]; const f1 = face(P.array);
  for (let i = 0; i < n; i++) if (hit[i]) a.fromArray(N.array, i * 3).normalize().add(b.fromArray(f1, id[i] * 3)).sub(d.fromArray(f0, id[i] * 3)).setLength(1 - S[i]).toArray(N.array, i * 3);
}
/* เกลี่ยขอบช่วงศอก (SOFT = ระยะตามแขนที่เริ่ม/เต็ม/เต็ม/จบ) ทั้งท่าพักและทุกท่าใน morph: วางผิวตามท่าจริง เฉลี่ยกับจุดข้างเคียง แล้วถอดกลับ · ดันกลับครึ่งรอบ (Taubin) แขนจึงไม่ลีบ */
const SOFT = [.13, .19, .3, .37], SOFTN = 10;
function soften(g, poses) {
  const P = g.attributes.position, Q = P.array, n = P.count, I = g.index.array, J = g.attributes.skinIndex, K = g.attributes.skinWeight, key = new Map(), id = new Int32Array(n), w = [], near = [], D = g.morphAttributes.position;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(Q[i * 3 + q] * 1e4)).join(); if (!key.has(k)) { const [, t, , , r] = along(P, i); key.set(k, w.length); near.push(new Set()); w.push(Math.abs(Q[i * 3]) > .2 && r < .095 ? ss(SOFT[0], SOFT[1], t) * (1 - ss(SOFT[2], SOFT[3], t)) : 0); } id[i] = key.get(k); }
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[I[t + k]], b = id[I[t + (k + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  const on = w.flatMap((v, i) => (v ? [i] : [])), L = near.map((s) => [...s]), rep = new Int32Array(w.length), M = new T.Matrix4(), v = new T.Vector3(); for (let i = n; i--;) rep[id[i]] = i;
  const mat = (B, i) => { M.elements.fill(0); for (let k = 0; k < 4; k++) { const f = K.getComponent(i, k), b = J.getComponent(i, k) * 16; if (f) for (let e = 0; e < 16; e++) M.elements[e] += B[b + e] * f; } return M; };
  const run = (at) => { let A = new Float32Array(w.length * 3); rep.forEach((i, j) => at(v, i).toArray(A, j * 3)); const A0 = A.slice(); for (let s = 0; s < SOFTN * 2; s++) { const f = s % 2 ? -.52 : .5, B = A.slice(); on.forEach((j) => { for (let k = 0; k < 3; k++) { let m = 0; L[j].forEach((q) => { m += A[q * 3 + k]; }); B[j * 3 + k] += (m / L[j].length - A[j * 3 + k]) * f * w[j]; } }); A = B; } return A.map((x, i) => x - A0[i]); };
  const rest = run((o, i) => o.fromArray(Q, i * 3)), got = poses.map((B, p) => run((o, i) => { const E = D[p * 2 + (Q[i * 3] > 0 ? 0 : 1)].array; return o.set(Q[i * 3] + E[i * 3], Q[i * 3 + 1] + E[i * 3 + 1], Q[i * 3 + 2] + E[i * 3 + 2]).applyMatrix4(mat(B, i)); }));
  for (let i = 0; i < n; i++) { const j = id[i]; if (!w[j]) continue; poses.forEach((B, p) => { const E = D[p * 2 + (Q[i * 3] > 0 ? 0 : 1)].array; v.fromArray(got[p], j * 3).applyMatrix3(new T.Matrix3().setFromMatrix4(mat(B, i)).invert()); for (let k = 0; k < 3; k++) E[i * 3 + k] += v.getComponent(k) - rest[j * 3 + k]; }); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) Q[i * 3 + k] += rest[id[i] * 3 + k];
}
function scapula(g, at) {
  refine(g); refine(g); const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, n = P.count, key = new Map(), id = new Int32Array(n), Q = P.array.slice(), M = g.morphAttributes; let c = 0;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(Q[i * 3 + q] * 1e4)).join(); if (!key.has(k)) key.set(k, c++); id[i] = key.get(k); }
  const zone = []; for (let i = 0; i < n; i++) if (Math.abs(Q[i * 3]) < .19 && Q[i * 3 + 1] > .2 && Q[i * 3 + 1] < .54 && Q[i * 3 + 2] < -.03) zone.push(i); const inz = new Uint8Array(n); zone.forEach((i) => { inz[i] = 1; });
  const tri = []; for (let t = 0; t < I.length; t += 3) if (inz[I[t]] && inz[I[t + 1]] && inz[I[t + 2]]) tri.push(t);
  const high = (deg) => { const f = blade(deg), h = new Float32Array(n); h.c = new Float32Array(n).fill(1); zone.forEach((i) => { [h[i], h.c[i]] = f(Math.abs(Q[i * 3]), Q[i * 3 + 1]); }); return h; }, a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
  const face = (h) => { const F = new Float32Array(c * 3), v = (o, i) => o.set(Q[i * 3] + N.getX(i) * h[i], Q[i * 3 + 1] + N.getY(i) * h[i], Q[i * 3 + 2] + N.getZ(i) * h[i]); tri.forEach((t) => { v(a, I[t]); v(b, I[t + 1]).sub(a); v(d, I[t + 2]).sub(a); b.cross(d); for (let k = 0; k < 3; k++) { const j = id[I[t + k]] * 3; F[j] += b.x; F[j + 1] += b.y; F[j + 2] += b.z; } }); for (let j = 0; j < c * 3; j += 3) { const l = Math.hypot(F[j], F[j + 1], F[j + 2]) || 1; F[j] /= l; F[j + 1] /= l; F[j + 2] /= l; } return F; };
  const flat = face(new Float32Array(n)), h0 = high(0), n0 = face(h0), N0 = N.array.slice(), len = Float32Array.from({ length: n }, (_, i) => Math.hypot(N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2]) || 1), tilt = (h, F) => { const o = new Float32Array(n * 3); zone.forEach((i) => { a.set(...[0, 1, 2].map((q) => N0[i * 3 + q] / len[i] + F[id[i] * 3 + q] - flat[id[i] * 3 + q])).setLength(h.c[i] * len[i]).toArray(o, i * 3); }); return o; }, t0 = tilt(h0, n0); M.normal = M.position.map(() => new T.BufferAttribute(new Float32Array(n * 3), 3));
  at.forEach((e, k) => { const h = high(Math.acos(Math.max(-1, Math.min(1, -e[1]))) * 180 / Math.PI), f = tilt(h, face(h)); zone.forEach((i) => { const s = Q[i * 3] > 0 ? 0 : 1, D = M.position[k * 2 + s].array, E = M.normal[k * 2 + s].array; for (let q = i * 3; q < i * 3 + 3; q++) { D[q] += N0[q] * (h[i] - h0[i]); E[q] = f[q] - t0[q]; } }); });
  zone.forEach((i) => { for (let q = i * 3; q < i * 3 + 3; q++) { P.array[q] = Q[q] + N0[q] * h0[i]; N.array[q] = t0[q]; } });
}
/* ขอบคอของลำตัวต่อกับหัว (คนละตาข่าย) → รูปแก้ตอนยกแขนต้องเป็น 0 ที่ขอบ ไม่งั้นผิวแยกจากคอ · NECK = ระยะที่ค่อยๆ ปล่อย (ม.) */
const NECK = .06;
function neckRim(g) {
  const P = g.attributes.position, I = g.index.array, id = welds(P), E = new Map(), at = [];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], e = Math.min(id[a], id[b]) * P.count + Math.max(id[a], id[b]), q = E.get(e); if (q) q[2]++; else E.set(e, [a, b, 1]); }
  E.forEach(([a, b, c]) => { if (c === 1 && P.getY(a) > .48 && Math.abs(P.getX(a)) < .12) at.push([a, b].map((i) => new T.Vector3().fromBufferAttribute(P, i))); }); const p = new T.Vector3(), q = new T.Vector3(), line = new T.Line3();
  return (x, y, z) => { if (y < .4 || Math.abs(x) > .2) return 1; let d = NECK; p.set(x, y, z); at.forEach(([a, b]) => { line.set(a, b).closestPointToPoint(p, true, q); d = Math.min(d, q.distanceTo(p)); }); return ss(0, NECK, d); };
}
export function puff(a, meshes) {
  a.glb.bare = meshes.some((m) => !(m.userData.lod.hi.attributes.pull.getX(0) > 0)); // ไม่มีเสื้อ = ไหล่ยกเพิ่มได้ (ผ้าจะพองเข้าหาคอ)
  const todo = []; meshes.forEach((m) => { const L = m.userData.lod; if (!L.hi.morphAttributes.position) todo.push({ g: L.hi, lo: L.lo, m }); const S = L.hi.attributes.pull.getX(0) > 0 ? CLOTH : BARE; let x = a.glb.mix.find((x) => x[0] === S); if (!x) a.glb.mix.push(x = [S, new Array(S.p.length * 2).fill(0)]); m.morphTargetInfluences = x[1]; });
  if (!todo.length) return; const c = new Array(a.cur.length).fill(0);
  const u = new T.Vector3(), w = new T.Vector3(), o = new T.Vector3(), v = new T.Vector3(), M = new T.Matrix4(), A = new T.Matrix3(), ux = Math.sin(A36), uy = -Math.cos(A36);
  todo.forEach(({ g, lo, m }) => {
    const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index.array, B = m.skeleton, bare = !(g.attributes.pull.getX(0) > 0), id = new Int32Array(P.count), at = new Map(), rep = [];
    for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); let j = at.get(k); if (j === undefined) { at.set(k, j = rep.length); rep.push(i); } id[i] = j; }
    const use = rep.map((i, j) => j).filter((j) => Math.abs(P.getX(rep[j])) > .03 && P.getY(rep[j]) > .1), side = [1, -1].map((l) => use.filter((j) => P.getX(rep[j]) * l >= .06)), each = (l, f) => side[l > 0 ? 0 : 1].forEach((j) => f(rep[j], j)); // เฉพาะจุดแถวไหล่และแขน (ขา ถุงเท้า ไม่ต้องคำนวณ)
    const d = new T.Vector3(), N = rep.length, nb = rep.map(() => new Set()), arm = rep.map((i) => { let n = 0; for (let k = 0; k < 4; k++) { const b = I.getComponent(i, k); n += (b === 3 ? 1 : b === 2 ? .03 : 0) * W.getComponent(i, k); } return !bare || n < .02; }); // หัวกับคอไม่ขยับตามแขน
    for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const p = id[ix[t + k]], q = id[ix[t + (k + 1) % 3]]; if (p !== q) { nb[p].add(q); nb[q].add(p); } }
    nb.forEach((s, j) => { nb[j] = [...s]; }); const L0 = bare ? BARE : CLOTH, AX = AXIS[+bare], hold = rep.map((i) => { if (bare) return 0; let n = 0; for (let k = 0; k < 4; k++) { const b = I.getComponent(i, k); if (b > 23 && b < 36) n += W.getComponent(i, k); } const [, t, , , r] = along(P, i); return t < .2 ? ss(SNUG[0], SNUG[1], t) * ss(.6, .95, n) && [ss(SNUG[0], SNUG[1], t) * ss(.6, .95, n), r + SNUG[2]] : 0; });
    const mats = [], Ds = L0.p.map(([pose, from, under, axis], n) => { pose.forEach((v, k) => { c[7 + k] = c[11 + k] = v; }); a.set(c, 0, 0, 0, 0); a.root.updateMatrixWorld(true); B.update(); L0.at[n] = a.glb.s[0].aim.slice(); const Q = B.boneMatrices; mats.push(Q.slice()); const X = new Float32Array(N * 3), K = new Float32Array(N), inv = [], nr = new Float32Array(N * 3);
    use.forEach((j) => { const i = rep[j]; M.elements.fill(0); for (let k = 0; k < 4; k++) { const f = W.getComponent(i, k), b = I.getComponent(i, k) * 16; if (f) for (let e = 0; e < 16; e++) M.elements[e] += Q[b + e] * f; } v.fromBufferAttribute(P, i).applyMatrix4(M); X[j * 3] = v.x; X[j * 3 + 1] = v.y; X[j * 3 + 2] = v.z; inv[j] = A.setFromMatrix4(M).invert().elements.slice(); }); const X0 = X.slice();
    if (axis) [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); w.set(-l, 0, 0).addScaledVector(u, l * u.x).normalize(); d.crossVectors(u, w); const S = 14, lim = Array.from({ length: S + 1 }, () => [9, -9, 9, -9]), L = []; // กลางเนื้อแขนทุก 2 ซม. เทียบแกนกระดูก
      each(l, (i, j) => { if (!arm[j]) return; const r = (P.getX(i) * l - SX[0]) * ux + (P.getY(i) - .475) * uy; if (r < AX[0]) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); const x = v.dot(u) / .02, h = v.dot(w), e = v.dot(d), k = Math.round(x); if (x < (bare ? -1 : 0) || k > S) return; L.push([j, Math.max(0, x), r]); if (k < 0) return; const m = lim[k]; m[0] = Math.min(m[0], h); m[1] = Math.max(m[1], h); m[2] = Math.min(m[2], e); m[3] = Math.max(m[3], e); });
      let mid = lim.map((m) => m[1] < m[0] ? [0, 0] : [(m[0] + m[1]) / 2, (m[2] + m[3]) / 2]); for (let r = 0; r < 3; r++) mid = mid.map((m, k) => [0, 1].map((q) => ((mid[k - 1] || m)[q] + 2 * m[q] + (mid[k + 1] || m)[q]) / 4));
      L.forEach(([j, x, r]) => { const k = Math.min(S - 1, x | 0), c = Math.min(1, x - k), f = -ss(AX[0], AX[1], r) * (1 - ss(AX[2], AX[3], r)), h = f * (mid[k][0] + (mid[k + 1][0] - mid[k][0]) * c), e = f * (mid[k][1] + (mid[k + 1][1] - mid[k][1]) * c); X[j * 3] += w.x * h + d.x * e; X[j * 3 + 1] += w.y * h + d.y * e; X[j * 3 + 2] += w.z * h + d.z * e; K[j] = Math.max(K[j], ss(0, .004, Math.hypot(h, e))); }); });
    if (!bare) [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); each(l, (i, j) => { if (!hold[j]) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); v.addScaledVector(u, -v.dot(u)); const r = v.length(), f = hold[j][0] * Math.min(0, hold[j][1] / r - 1); if (!f) return; X[j * 3] += v.x * f; X[j * 3 + 1] += v.y * f; X[j * 3 + 2] += v.z * f; K[j] = 1; }); });
    if (bare) [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); w.set(-l, 0, 0).addScaledVector(u, l * u.x).normalize(); const f = TRAP[0] * ss(.7, .95, u.y); if (f) each(l, (i, j) => { if (!arm[j]) return; const d = f * bell(X[j * 3] * l - TRAP[1], TRAP[2]) * ss(-.09, .0, X[j * 3 + 1] - o.y) * (1 - ss(.02, .1, (P.getX(i) * l - SX[0]) * ux + (P.getY(i) - .475) * uy)); v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); const r = (P.getX(i) * l - SX[0]) * ux + (P.getY(i) - .475) * uy, b = f / TRAP[0] * INNER[0] * bell(v.dot(u) - INNER[1], INNER[2]) * ss(-.02, .03, v.dot(w)) * (1 - ss(.2, .26, r)); if (d + b < 1e-4) return; X[j * 3 + 1] += d; X[j * 3] += w.x * b; X[j * 3 + 1] += w.y * b; X[j * 3 + 2] += w.z * b; K[j] = Math.max(K[j], ss(0, .004, d + b)); }); });
    let on = []; for (let turn = 0; turn < LINE[6]; turn++) {
    [['L', 1], ['R', -1]].forEach(([s, l]) => { a.arm[s].up.getWorldPosition(o); a.arm[s].el.getWorldPosition(u).sub(o).normalize(); w.set(-l, .4, 0); w.addScaledVector(u, -w.dot(u)).normalize(); // w = ด้านบนของแขนที่ชู (ฝั่งศีรษะ)
      each(l, (i, j) => { const x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy; if (!arm[j] || t > FILL[5] || t < FILL[2] || Math.abs(P.getZ(i)) > .12) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); K[j] = Math.max(K[j], ss(FILL[2], FILL[3], t) * (1 - ss(FILL[4], FILL[5], t)) * ss(FILL[6], FILL[7], v.dot(w))); });
      [[from, ...LINE.slice(1)], ...(under ? [UNDER] : [])].forEach((LINE) => LINE[5].forEach((q) => { w.set(-l, .4, 0); w.addScaledVector(u, -w.dot(u)).normalize().applyAxisAngle(u, q * l); d.crossVectors(u, w); const S = 24, top = new Array(S + 1).fill(-1), step = (LINE[1] - LINE[0]) / S, near = [], at = {}; // ขอบบนของผิวตามแนวแขน วัดจากเส้นตาข่าย
      each(l, (i, j) => { if (!arm[j]) return; v.set(X[j * 3], X[j * 3 + 1], X[j * 3 + 2]).sub(o); const x = (v.dot(u) - LINE[0]) / step, h = v.dot(w), e = Math.abs(v.dot(d)); if (x < -1 || x > S + 1 || h > (LINE === UNDER ? .13 : .09) || h < -.12 || e > LINE[4] * 1.6) return; near.push([j, x, h, e]); at[j] = [x, h, e]; });
      near.forEach(([j, x, h, e]) => nb[j].forEach((q) => { const b = at[q]; if (!b || b[0] <= x || e > LINE[4] || b[2] > LINE[4]) return; for (let k = Math.max(0, Math.ceil(x)); k <= Math.min(S, b[0]); k++) top[k] = Math.max(top[k], h + (b[1] - h) * (k - x) / (b[0] - x)); }));
      if (top[0] < -.5 || top[S] < -.5) return; const up = top.map((y, k) => Math.max(-LINE[7], top[0] + (top[S] - top[0]) * k / S - LINE[2] * (bare && LINE === UNDER ? 1 - ss(.7, .95, u.y) : 1) * (4 * k / S * (1 - k / S)) ** (LINE === UNDER ? 2 : 1) + (bare && LINE !== UNDER ? DELT[2] * (1 - ss(.3, .75, u.y)) * Math.exp(-(((LINE[0] + k * step - DELT[0]) / DELT[1]) ** 2) / 2) : 0) - y));
      near.forEach(([j, x, h, e]) => { const c = Math.max(0, Math.min(S, x)), k = Math.min(S - 1, c | 0), y = top[k] + (top[k + 1] - top[k]) * (c - k), f = (up[k] + (up[k + 1] - up[k]) * (c - k)) * ss(-LINE[3], 0, h - y) * (1 - ss(LINE[4] * .5, LINE[4] * 1.6, e)); X[j * 3] += w.x * f; X[j * 3 + 1] += w.y * f; X[j * 3 + 2] += w.z * f; K[j] = Math.max(K[j], ss(0, .004, Math.abs(f))); }); })); });
    const p = new T.Vector3(), q = new T.Vector3(), R = X.slice(), H = new Float32Array(N); on = []; nr.fill(0); for (let j = 0; j < N; j++) { H[j] = K[j]; if (g.attributes.pull.getX(rep[j]) > 0) H[j] *= 1 - ss(FILL[8], FILL[9], (Math.abs(P.getX(rep[j])) - SX[0]) * ux + (P.getY(rep[j]) - .475) * uy); if (H[j]) on.push(j); }
    for (let t = 0; t < ix.length; t += 3) { const f = [id[ix[t]], id[ix[t + 1]], id[ix[t + 2]]]; if (!H[f[0]] && !H[f[1]] && !H[f[2]]) continue; v.fromArray(X, f[0] * 3); p.fromArray(X, f[1] * 3).sub(v); q.fromArray(X, f[2] * 3).sub(v); p.cross(q); f.forEach((j) => { nr[j * 3] += p.x; nr[j * 3 + 1] += p.y; nr[j * 3 + 2] += p.z; }); }
    on.forEach((j) => { v.fromArray(nr, j * 3).normalize().toArray(nr, j * 3); });
    for (let r = 0; r < FILL[0]; r++) { const Y = X.slice(); on.forEach((j) => { let x = 0, y = 0, z = 0; nb[j].forEach((k) => { x += X[k * 3]; y += X[k * 3 + 1]; z += X[k * 3 + 2]; }); const c = nb[j].length, f = H[j] * .6; v.set(X[j * 3] + (x / c - X[j * 3]) * f - R[j * 3], X[j * 3 + 1] + (y / c - X[j * 3 + 1]) * f - R[j * 3 + 1], X[j * 3 + 2] + (z / c - X[j * 3 + 2]) * f - R[j * 3 + 2]); const h = v.dot(p.fromArray(nr, j * 3)); if (h < -FILL[1]) v.addScaledVector(p, -FILL[1] - h); Y[j * 3] = R[j * 3] + v.x; Y[j * 3 + 1] = R[j * 3 + 1] + v.y; Y[j * 3 + 2] = R[j * 3 + 2] + v.z; }); X.set(Y); }
    }
    if (bare) { const amt = ss(OPEN[0], OPEN[1], u.y); if (amt) { const p = new T.Vector3(), q = new T.Vector3(), face = new Map();
      const zone = new Float32Array(N); [1, -1].forEach((l) => each(l, (i, j) => { const x = P.getX(i) * l - SX[0], y = P.getY(i) - .475, t = x * ux + y * uy; if (arm[j]) zone[j] = ss(-.12, -.05, t) * (1 - ss(.17, .24, t)); }));
      const relax = (F, f) => { const Y = X.slice(); use.forEach((j) => { if (!F[j]) return; for (let k = 0; k < 3; k++) { let x = 0; nb[j].forEach((b) => { x += X[b * 3 + k]; }); Y[j * 3 + k] += (x / nb[j].length - X[j * 3 + k]) * f * F[j]; } }); X.set(Y); };
      for (let pass = 0; pass < 2; pass++) { face.clear(); let F = new Float32Array(N);
        for (let t = 0; t < ix.length; t += 3) { const f = [id[ix[t]], id[ix[t + 1]], id[ix[t + 2]]]; if (!zone[f[0]] && !zone[f[1]] && !zone[f[2]]) continue; v.fromArray(X, f[0] * 3); p.fromArray(X, f[1] * 3).sub(v); q.fromArray(X, f[2] * 3).sub(v); p.cross(q).normalize(); for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3], e = Math.min(a, b) * N + Math.max(a, b), m = face.get(e); if (!m) face.set(e, p.clone()); else if (m.dot(p) < OPEN[2]) F[a] = F[b] = 1; } }
        for (let r = 0; r < OPEN[3]; r++) { const G = F.slice(); use.forEach((j) => nb[j].forEach((b) => { G[j] = Math.max(G[j], F[b] - 1 / (OPEN[3] + 1)); })); F = G; }
        use.forEach((j) => { F[j] *= zone[j] * amt; if (F[j]) K[j] = 1; }); for (let r = 0; r < OPEN[4]; r++) relax(F, .6); }
      use.forEach((j) => { zone[j] *= amt; if (zone[j]) K[j] = 1; }); for (let r = 0; r < OPEN[5]; r++) { relax(zone, .6); relax(zone, -.62); } } }
    if (!bare) { a.arm.L.up.getWorldPosition(o); a.arm.L.el.getWorldPosition(u).sub(o).normalize(); const f = ss(FLAT[0], FLAT[1], u.z); M.fromArray(Q, 16); if (f) use.forEach((j) => { const i = rep[j], x = Math.abs(P.getX(i)), y = P.getY(i); v.fromBufferAttribute(P, i).applyMatrix4(M); const m = ss(.03, .08, x), h = m * f * ss(-.02, .04, P.getZ(i)) * (1 - ss(FLAT[2], FLAT[3], x)), c = m * f * ss(.42, .47, y) * (1 - ss(FLAT[4], FLAT[5], x)); if (!h && !c) return; X[j * 3] += (v.x - X[j * 3]) * c; X[j * 3 + 1] += (v.y - X[j * 3 + 1]) * Math.max(h, c); X[j * 3 + 2] += (v.z - X[j * 3 + 2]) * c; K[j] = 1; }); }
    const D = new Float32Array(N * 3); for (let j = 0; j < N; j++) { if (!K[j]) continue; A.elements = inv[j]; v.set(X[j * 3] - X0[j * 3], X[j * 3 + 1] - X0[j * 3 + 1], X[j * 3 + 2] - X0[j * 3 + 2]).applyMatrix3(A).toArray(D, j * 3); } return D; });
    if (bare) { const rim = neckRim(g); Ds.forEach((D) => { for (let j = 0; j < N; j++) { const f = rim(P.getX(rep[j]), P.getY(rep[j]), P.getZ(rep[j])); D[j * 3] *= f; D[j * 3 + 1] *= f; D[j * 3 + 2] *= f; } }); }
    const put = (g, Ds) => { const P = g.attributes.position; g.morphAttributes.position = Ds.flatMap((D) => [1, -1].map((l) => { const E = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) if (P.getX(i) * l > 0) for (let k = 0; k < 3; k++) E[i * 3 + k] = D(i, k); return new T.BufferAttribute(E, 3); })); g.morphTargetsRelative = true; };
    put(g, Ds.map((D) => (i, k) => D[id[i] * 3 + k])); if (bare) { muscle(g, .02, true, mats); soften(g, mats); scapula(g, L0.at); } if (lo === g) return;
    const L = lo.attributes.position, near = [], Fs = Ds.map(() => new Float32Array(L.count * 3)), rimLo = bare && neckRim(lo); for (let j = 0; j < N; j++) if (Math.abs(P.getX(rep[j])) > .05 && P.getY(rep[j]) > .2) near.push(j); // แบบหยาบจุดห่างเกินกว่าจะวัดขอบ → เฉลี่ยระยะขยับจากจุดของแบบละเอียดในรัศมี 2.5 ซม.
    for (let i = 0; i < L.count; i++) { const x = L.getX(i), y = L.getY(i), z = L.getZ(i); if (Math.abs(x) < .05 || y < .2) continue; let m = 0; near.forEach((j) => { const q = rep[j], d = (P.getX(q) - x) ** 2 + (P.getY(q) - y) ** 2 + (P.getZ(q) - z) ** 2; if (d > .000625) return; const f = 1 / (d + 1e-5); m += f; Fs.forEach((F, q) => { for (let k = 0; k < 3; k++) F[i * 3 + k] += Ds[q][j * 3 + k] * f; }); }); if (bare) m /= rimLo(x, y, z); if (m) Fs.forEach((F) => { for (let k = 0; k < 3; k++) F[i * 3 + k] = m < 1e9 ? F[i * 3 + k] / m : 0; }); }
    put(lo, Fs.map((F) => (i, k) => F[i * 3 + k])); if (bare) { muscle(lo, .02, false, mats); soften(lo, mats); scapula(lo, L0.at); }
  });
}

/* ผิวใต้นวมและกางเกงมวยมองไม่เห็นและทะลุผ้าตอนขยับ → ไม่วาด · BOXCUT = [ใต้ขอบเอว, เหนือชายกางเกง (สูง ม.), ในปากนวม (ม. ตามแนวแขน)] */
const BOXCUT = [.035, -.262, .515, -.306, .07]; // สองค่าท้าย = ต้นขาด้านในตัดต่ำกว่า (ผ้าชิดขา) ถึงความสูงไหน, ห่างกลางตัวไม่เกิน (ม.)
function boxcut(g) { const P = g.attributes.position, I = g.index.array, k = []; for (let t = 0; t < I.length; t += 3) { let n = 0; for (let q = 0; q < 3; q++) { const i = I[t + q], x = Math.abs(P.getX(i)), y = P.getY(i); if (x < .2 ? y < BOXCUT[0] && y > (x < BOXCUT[4] ? BOXCUT[3] : BOXCUT[1]) : along(P, i)[1] > BOXCUT[2] && y < .2 && y > -.2) n++; } if (n < 3) k.push(I[t], I[t + 1], I[t + 2]); } g.setIndex(k); return g; }
/** ชุดนี้มีนวมปั้นมาแล้ว (ไม่ต้องใช้นวมที่ปั้นด้วยโค้ด) */
export const ownGlove = (o) => o.wear === BOXER || !!files[SETS[o.wear][1]].m.glove;
/** คนหนึ่งคน → [{ g: { hi, lo }, m }] วัสดุละชิ้น */
export function buildGlb(o) {
  const [bk, kk] = SETS[o.wear], [B, K] = o.wear === BOXER && BX && !LIVE.on ? BX.files : [files[bk], files[kk]], fist = o.fist || o.gloves ? 1 : 0, hands = [o.tool ? 2 : fist, fist], out = [];
  const make = (F, kind, ok, m) => {
    const key = [bk, kk, kind, kind === 'skin' ? hands.join() : ''].join(); if (!geos[key]) { const get = (lo) => { const L = Object.keys(F.m).filter((n) => /-lo$/.test(n) === lo && ok(n.replace(/-lo$/, ''))); return L.length ? mergeGeometries(L.map((n) => part((!K.m.shirt && F.bare[n]) || F.m[n], hands, PULL[n.replace(/-lo$/, '')] || (kind === 'skin' ? -.006 : K.m.glove && kind === 'cloth' ? .022 : 0)))) : null; }, hi = get(false); const lo = (/shoe|skin/.test(kind) && K.m.glove ? null : get(true)) || hi; if (kind === 'skin' && K.m.glove) [...new Set([hi, lo])].forEach(boxcut); if (kind === 'skin' && K.m.shirt) [...new Set([hi, lo])].forEach((g) => muscle(g, .3)); if (K.m.shirt && lo !== hi && ROUND[kind]) round(lo, hi, ...ROUND[kind]); geos[key] = { hi, lo }; } // ใต้เสื้อปั้นเฉพาะท่อนแขน ไม่แบ่งตาข่าย (งบ 32,000 สามเหลี่ยมต่อคน)
    out.push({ g: geos[key], m, arm: (kind === 'cloth' && !K.m.glove) || (kind === 'skin' && !K.m.shirt) }); // ผิวใต้เสื้อเหลือแค่ปลายแขน มองไม่เห็นหัวไหล่ ไม่ต้องพอง
  };
  const box = !!K.m.glove; make(B, 'skin', (n) => (n === 'head' && !box) || (/^body-/.test(n) && !K.hide.includes(n)), mat(box ? 'skinb' : 'skin', B.tex.head, o.skin, ''));
  if (box) { const g = geos.boxhead || (geos.boxhead = boxHead(part(B.m.head, [0, 0], -.006), 3)); out.push({ g: { hi: g, lo: g }, m: mat('face', B.tex.head, o.skin, '', o.face || 0), face: true }); }
  make(B, 'hair', (n) => n === 'hair', mat(box ? 'hairb' : 'hair', B.tex.hair, o.hair, '')); if (box && TUNE.wisp) { const g = out[out.length - 1].g; [...new Set([g.hi, g.lo])].forEach((q) => wisps(q, true)); }
  make(K, 'cloth', (n) => /^(shirt|collar|shorts|sock|swim|band)$/.test(n), mat(K.m.glove ? 'satin' : 'cloth', K.tex.shirt || K.tex.swim || K.tex.shorts, o.main, o.base));
  if (K.m.glove && o.gloves) make(K, 'glove', (n) => n === 'glove', mat('glove', K.tex.glove, o.gloves, '#f3f1ea'));
  /* ผิวและรองเท้านักมวยใช้แบบละเอียดทุกระยะ: แบบหยาบในไฟล์ฉีกที่ต้นคอ รักแร้ ท่อนแขน และหัวรองเท้า */ if (K.m.shoe) make(K, 'shoe', (n) => n === 'shoe', mat('shoe', K.tex.shoe, '', '')); if (K.m.sole) make(K, 'fixed', (n) => /^(sole|lace)$/.test(n), dark);
  return out;
}
const dark = new T.MeshStandardMaterial({ color: '#1b1b1c', roughness: .7 });
