/* sport-3d-more.js — สนาม อุปกรณ์ และท่าของว่ายน้ำ กรีฑา จักรยาน กอล์ฟ ยิงปืน ยกน้ำหนัก มวยปล้ำ ยิมนาสติก ลีลาศ เบสบอล
   ใช้ร่วมกันโดย sport-clips-more.js และ sport-play-more.js · หน่วยเมตร แกนเดียวกับ sport-3d.js · กฎ: docs/rules/sports.md */
import { propBike, propTrees, hasRoad, roadside } from './sport-props.js';
import { T, COURTS, BUILD, POSES, MOVES, addPoses, mix, mat, lines, plane, netMesh, boxM, post, crowd, boards, crownGeo, lerp, clamp, smooth } from './sport-3d.js';

export const WATER = -.12;
const PI = Math.PI, D = 180 / PI;
const cyl = (r0, r1, h, c, x, y, z, o, seg) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg || 14), mat(c, o)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; };
/** แท่งระหว่างสองจุด */
const rod = (a, b, r, c, o) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), m = cyl(r, r, p.distanceTo(q), c, 0, 0, 0, o, 10); m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()); return m; };
const disc = (r, c, y, x, z, sx, o) => { const m = new T.Mesh(new T.CircleGeometry(r, 48), mat(c, Object.assign({ roughness: .95 }, o))); m.rotation.x = -PI / 2; m.position.set(x || 0, y, z || 0); m.scale.x = sx || 1; m.receiveShadow = true; return m; };
/** ของชิ้นเดียวกันหลายที่ (ต้นไม้ เสา) */
function many(g, geo, c, list, o) { const m = new T.InstancedMesh(geo, mat(c, o), list.length), q = new T.Matrix4(); list.forEach(([x, y, z, s], i) => m.setMatrixAt(i, q.makeScale(s || 1, s || 1, s || 1).setPosition(x, y, z))); m.castShadow = true; g.add(m); return m; }
function trees(g, list) { if (propTrees(g, list)) return; many(g, new T.CylinderGeometry(.16, .24, 2.4, 7), '#5b4430', list.map(([x, z, s]) => [x, 1.2 * s, z, s])); many(g, crownGeo(), '#4b8a3f', list.map(([x, z, s]) => [x, 3.6 * s, z, s]), { s: 'leaf' }); }

/* ───────── ท่า ───────── */
addPoses({
  /* ว่ายน้ำ */
  blockSet: { s: [92, 0, 0], h: [-6, 0], L: [100, 4, 0, 6], R: [100, 4, 0, 6], l: [62, 5, 0, 54], r: [28, 5, 0, 62], f: [0, 30] },
  dive: { p: [62, 0], s: [10, 0, 0], h: [16, 0], L: [176, -5, 0, 0], R: [176, -5, 0, 0], l: [-6, 2, 0, 4], r: [-6, 2, 0, 4], f: [60, 60] },
  stream: { p: [90, 0], s: [0, 0, 0], h: [6, 0], L: [178, -5, 0, 0], R: [178, -5, 0, 0], l: [0, 2, 0, 2], r: [0, 2, 0, 2], f: [64, 64] },
  tuckTurn: { p: [90, 0], s: [66, 0, 0], h: [40, 0], L: [50, 6, 0, 60], R: [50, 6, 0, 60], l: [128, 6, 0, 130], r: [128, 6, 0, 130] },
  /* กรีฑา */
  bend: { p: [34, 0], s: [52, 0, 0], h: [-10, 0], L: [70, 14, 0, 30], R: [92, 8, 0, 6], l: [84, 8, 0, 62], r: [70, 8, 0, 70] },
  marks: { p: [22, 0], s: [58, 0, 0], h: [-6, 0], L: [84, 12, 0, 2], R: [84, 12, 0, 2], l: [104, 4, 0, 112], r: [30, 4, 0, 108], f: [30, 50] },
  setPos: { p: [38, 0], s: [58, 0, 0], h: [4, 0], L: [98, 12, 0, 0], R: [98, 12, 0, 0], l: [92, 4, 0, 88], r: [38, 4, 0, 58], f: [24, 40] },
  dip: { s: [20, 0, 20], h: [10, 0], L: [-60, 20, 0, 30], R: [-70, 20, 0, 30], l: [62, 4, 0, 70], r: [-30, 4, 0, 24], f: [0, 40] },
  takeOff: { s: [-4, 0, 0], h: [-12, 0], L: [120, 12, 0, 70], R: [-40, 20, 0, 70], l: [92, 4, 0, 96], r: [-22, 4, 0, 6], f: [10, 46] },
  hangAir: { s: [-16, 0, 0], h: [-10, 0], L: [170, 16, 0, 16], R: [160, 16, 0, 16], l: [-20, 6, 0, 66], r: [-26, 6, 0, 58], f: [30, 30] },
  reachAir: { s: [54, 0, 0], h: [-16, 0], L: [96, 12, 0, 6], R: [96, 12, 0, 6], l: [104, 6, 0, 16], r: [104, 6, 0, 16], f: [-20, -20] },
  sandSit: { p: [-14, 0], s: [40, 0, 0], h: [-6, 0], L: [70, 14, 0, 10], R: [70, 14, 0, 10], l: [96, 12, 10, 88], r: [96, 12, 10, 88] },
  batonOut: { s: [12, 0, -12], h: [0, 20], L: [40, 8, 0, 70], R: [-58, 14, 0, 4], l: [34, 4, 0, 50], r: [-18, 4, 0, 30], f: [0, 30] },
  batonGive: { s: [14, 0, -20], L: [86, 4, 0, 4], R: [-30, 14, 0, 60], l: [40, 4, 0, 50], r: [-22, 4, 0, 24], f: [0, 34] },
  /* กอล์ฟ: เป้าอยู่ซ้ายมือของคนตี */
  golfAddr: { s: [36, 0, 0], h: [12, 0], L: [54, -10, 0, 2], R: [54, -16, 0, 14], l: [22, 9, 12, 24], r: [22, 9, 12, 24] },
  golfBack: { s: [28, -4, -84], h: [10, 78], L: [104, -46, 0, 6], R: [84, 14, 40, 96], l: [28, 8, 12, 38], r: [16, 8, 12, 20] },
  golfHit: { s: [35, 4, 8], h: [12, -6], L: [54, -8, 0, 2], R: [54, -16, 0, 14], l: [16, 8, 20, 14], r: [18, 6, 0, 34], f: [0, 26] },
  golfEnd: { s: [0, 0, 86], h: [0, 0], L: [110, 22, 40, 104], R: [142, -34, 0, 62], l: [4, 6, 30, 6], r: [-8, 4, -30, 44], f: [0, 60] },
  putt: { s: [44, 0, 0], h: [16, 0], L: [52, -8, 0, 26], R: [52, -12, 0, 30], l: [18, 8, 8, 18], r: [18, 8, 8, 18] },
  puttBack: { s: [44, 0, -14], h: [16, 12], L: [52, -16, 0, 26], R: [52, -4, 0, 30], l: [18, 8, 8, 18], r: [18, 8, 8, 18] },
  puttEnd: { s: [44, 0, 16], h: [16, -14], L: [52, 0, 0, 26], R: [52, -20, 0, 30], l: [18, 8, 8, 18], r: [18, 8, 8, 18] },
  /* ยิงปืน: เป้าอยู่ซ้ายมือ */
  aimR: { s: [-7, -6, 24], h: [16, 72], L: [40, 40, -20, 112], R: [44, 56, 30, 132], l: [2, 9, 6, 2], r: [-2, 9, 6, 2] },
  rest: { s: [2, 0, 0], h: [4, 0], L: [36, 6, 30, 84], R: [36, 4, 30, 92], l: [2, 9, 6, 2], r: [-2, 9, 6, 2] },
  /* ยกน้ำหนัก */
  wlDown: { s: [58, 0, 0], h: [-34, 0], L: [60, 30, 0, 0], R: [60, 30, 0, 0], l: [92, 14, 22, 106], r: [92, 14, 22, 106] },
  wlPull: { s: [2, 0, 0], h: [-12, 0], L: [14, 34, 0, 0], R: [14, 34, 0, 0], l: [4, 8, 16, 6], r: [4, 8, 16, 6], f: [34, 34] },
  wlHigh: { s: [-6, 0, 0], h: [-4, 0], L: [22, 80, -10, 96], R: [22, 80, -10, 96], l: [2, 8, 16, 6], r: [2, 8, 16, 6], f: [40, 40] },
  snSquat: { s: [14, 0, 0], h: [-8, 0], L: [186, 34, 0, 0], R: [186, 34, 0, 0], l: [116, 20, 26, 132], r: [116, 20, 26, 132] },
  snStand: { s: [4, 0, 0], h: [-4, 0], L: [180, 34, 0, 0], R: [180, 34, 0, 0], l: [6, 12, 16, 8], r: [6, 12, 16, 8] },
  clDown: { s: [56, 0, 0], h: [-34, 0], L: [60, 10, 0, 0], R: [60, 10, 0, 0], l: [90, 12, 18, 106], r: [90, 12, 18, 106] },
  clPull: { s: [2, 0, 0], h: [-12, 0], L: [14, 13, 0, 0], R: [14, 13, 0, 0], l: [4, 8, 16, 6], r: [4, 8, 16, 6], f: [34, 34] },
  clSquat: { s: [12, 0, 0], h: [-8, 0], L: [96, 8, 0, 146], R: [96, 8, 0, 146], l: [118, 18, 24, 134], r: [118, 18, 24, 134] },
  clStand: { s: [0, 0, 0], h: [-10, 0], L: [84, 8, 0, 146], R: [84, 8, 0, 146], l: [4, 8, 16, 6], r: [4, 8, 16, 6] },
  jkDip: { s: [2, 0, 0], h: [-10, 0], L: [84, 8, 0, 146], R: [84, 8, 0, 146], l: [30, 10, 18, 52], r: [30, 10, 18, 52] },
  jkSplit: { s: [2, 0, 0], h: [-6, 0], L: [180, 10, 0, 0], R: [180, 10, 0, 0], l: [56, 6, 4, 70], r: [-40, 8, 0, 24], f: [0, 46] },
  jkStand: { s: [2, 0, 0], h: [-6, 0], L: [180, 10, 0, 0], R: [180, 10, 0, 0], l: [4, 7, 12, 5], r: [4, 7, 12, 5] },
  pressOut: { s: [-4, 0, 0], h: [-10, 0], L: [160, 20, 0, 50], R: [174, 14, 0, 8], l: [10, 10, 16, 16], r: [10, 10, 16, 16] },
  /* ยิมนาสติก */
  salute: { s: [-6, 0, 0], h: [-14, 0], L: [158, 34, 0, 0], R: [158, 34, 0, 0], l: [2, 1, 6, 0], r: [2, 1, 6, 0] },
  hurdle: { s: [10, 0, 0], h: [-6, 0], L: [140, 14, 0, 10], R: [140, 14, 0, 10], l: [30, 4, 0, 46], r: [30, 4, 0, 46], f: [30, 30] },
  handstand: { p: [180, 0], s: [0, 0, 0], h: [-16, 0], L: [180, 6, 0, 0], R: [180, 6, 0, 0], l: [0, 1, 0, 0], r: [0, 1, 0, 0], f: [66, 66] },
  tuckAir: { s: [44, 0, 0], h: [26, 0], L: [66, 4, 0, 34], R: [66, 4, 0, 34], l: [134, 5, 0, 138], r: [134, 5, 0, 138], f: [50, 50] },
  layAir: { s: [-6, 0, 0], h: [4, 0], L: [40, -16, 50, 104], R: [40, -16, 50, 104], l: [-4, 1, 0, 0], r: [-4, 1, 0, 0], f: [66, 66] },
  landG: { s: [30, 0, 0], h: [-14, 0], L: [84, 14, 0, 6], R: [84, 14, 0, 6], l: [58, 6, 8, 74], r: [58, 6, 8, 74] },
  splitLeap: { s: [-8, 0, 0], h: [-10, 0], L: [84, 12, 0, 0], R: [10, 82, 0, 0], l: [88, 3, 0, 2], r: [-84, 3, 0, 4], f: [60, 60] },
  arabesque: { s: [16, 0, 0], h: [-24, 0], L: [96, 10, 0, 0], R: [16, 84, 0, 0], l: [0, 2, 12, 0], r: [-74, 6, 0, 2], f: [0, 60] },
  hangBar: { s: [0, 0, 0], h: [0, 0], L: [180, 4, 0, 0], R: [180, 4, 0, 0], l: [0, 1, 0, 0], r: [0, 1, 0, 0], f: [64, 64] },
  /* ลีลาศ: L/R ของผู้นำ = ซ้ายจับมือ ขวาโอบหลัง */
  lead: { s: [-2, 0, 0], h: [-2, 14], L: [56, 66, 20, 62], R: [52, 26, 60, 78], l: [6, 3, 6, 8], r: [-4, 3, 6, 6] },
  follow: { s: [-10, 0, 0], h: [-12, 20], R: [56, 66, 20, 62], L: [72, 44, 40, 62], l: [6, 3, 6, 8], r: [-4, 3, 6, 6] },
  leadStep: { s: [-2, 0, 0], h: [-2, 14], L: [56, 66, 20, 62], R: [52, 26, 60, 78], l: [30, 3, 6, 14], r: [-26, 3, 6, 10], f: [0, 34] },
  followStep: { s: [-12, 0, 0], h: [-12, 20], R: [56, 66, 20, 62], L: [72, 44, 40, 62], r: [-34, 3, 6, 12], l: [22, 3, 6, 10], f: [0, 40] },
  latinA: { p: [0, 6], s: [-4, -12, -16], h: [-6, 24], L: [30, 78, 0, 12], R: [60, 24, 30, 92], l: [8, 4, 16, 4], r: [18, 10, 26, 44], f: [0, 44] },
  latinB: { p: [0, -6], s: [-4, 12, 16], h: [-6, -24], R: [30, 78, 0, 12], L: [60, 24, 30, 92], r: [8, 4, 16, 4], l: [18, 10, 26, 44], f: [44, 0] },
  latinUp: { s: [-8, 4, 10], h: [-16, 10], L: [172, 8, 0, 14], R: [40, 60, 20, 70], l: [2, 3, 14, 2], r: [14, 6, 26, 36], f: [0, 44] },
  latinKick: { s: [-6, 0, -10], h: [-6, 0], L: [70, 50, 0, 30], R: [20, 70, 0, 30], l: [2, 3, 10, 6], r: [70, 6, 10, 18], f: [0, 50] },
  lunge: { p: [0, 0], s: [-6, 14, 20], h: [-8, 20], L: [70, 82, 0, 4], R: [10, 70, 0, 20], l: [40, 30, 40, 52], r: [-14, 26, 20, 4], f: [0, 30] },
  /* เบสบอล: คนตีมือขวา คนขว้างอยู่ซ้ายมือ */
  batReady: { s: [16, 0, -34], h: [0, 82], L: [70, -34, 20, 74], R: [58, 34, 50, 126], l: [26, 14, 12, 40], r: [26, 14, 12, 40] },
  batHit: { s: [12, 0, 34], h: [16, 0], L: [80, 14, 0, 12], R: [72, -18, 20, 44], l: [18, 22, 30, 10], r: [8, 14, -30, 52], f: [0, 44] },
  batEnd: { s: [2, 0, 92], h: [0, -10], L: [96, 30, 60, 110], R: [116, -30, 0, 70], l: [8, 20, 40, 8], r: [-10, 12, -40, 58], f: [0, 56] },
  bunt: { s: [20, 0, 40], h: [0, 34], L: [70, -6, 20, 70], R: [70, 14, 20, 50], l: [30, 14, 12, 50], r: [30, 14, 12, 50] },
  pitchSet: { s: [4, 0, -60], h: [0, 62], L: [58, -10, 40, 104], R: [50, -10, 40, 106], l: [6, 6, 6, 10], r: [0, 6, 6, 8] },
  pitchUp: { p: [-6, 0], s: [4, 0, -70], h: [0, 66], L: [60, -10, 40, 100], R: [46, 0, 40, 100], l: [104, 4, 0, 96], r: [-2, 4, 6, 12], f: [30, 0] },
  pitchThrow: { p: [10, 0], s: [22, 0, 30], h: [0, -10], L: [30, 10, 30, 110], R: [140, 26, 0, 34], l: [54, 6, 6, 60], r: [-48, 8, 0, 18], f: [0, 50] },
  pitchEnd: { p: [14, 0], s: [58, 0, 50], h: [-40, 0], L: [-10, 30, 0, 70], R: [46, -34, 0, 20], l: [58, 6, 6, 62], r: [-40, 14, 0, 50], f: [0, 40] },
  catcher: { s: [26, 0, 0], h: [-16, 0], L: [74, 4, 0, 40], R: [30, 14, 40, 96], l: [104, 28, 30, 132], r: [104, 28, 30, 132], f: [20, 20] },
  fieldUp: { s: [-6, 0, 0], h: [-30, 0], L: [150, 6, 0, 20], R: [130, 20, 0, 50], l: [10, 8, 6, 20], r: [-6, 8, 6, 14] },
  slideIn: { p: [-64, 0], s: [30, 0, 0], h: [20, 0], L: [40, 60, 0, 20], R: [40, 60, 0, 20], l: [60, 6, 40, 90], r: [34, 4, 0, 4] },
  safe: { s: [10, 0, 0], L: [70, 70, 0, 4], R: [70, 70, 0, 4], l: [14, 12, 8, 26], r: [14, 12, 8, 26] },
  outSign: { s: [4, 0, 0], L: [10, 12, 0, 20], R: [88, 14, 20, 104], l: [6, 8, 6, 12], r: [0, 8, 6, 12] },
  /* มวยปล้ำ */
  wrStance: { s: [40, 0, 8], h: [-34, 0], L: [54, 10, 20, 56], R: [46, 10, 20, 66], l: [58, 14, 14, 78], r: [26, 16, 18, 66], f: [0, 20] },
  parT: { p: [72, 0], s: [6, 0, 0], h: [-20, 0], L: [84, 8, 0, 4], R: [84, 8, 0, 4], l: [66, 12, 0, 88], r: [66, 12, 0, 88], f: [50, 50] },
  parTop: { p: [30, 0], s: [60, 0, 0], h: [-20, 0], L: [70, -4, 20, 40], R: [70, -4, 20, 40], l: [50, 16, 0, 116], r: [10, 14, 0, 96], f: [50, 50] }
});
Object.assign(MOVES, {
  golf: { hit: 2, seq: [['golfAddr', .15], ['golfBack', .62], ['golfHit', .2], ['golfEnd', .28], ['golfEnd', .8], ['golfAddr', .5]] },
  putt: { hit: 2, seq: [['putt', .1], ['puttBack', .42], ['putt', .22], ['puttEnd', .25], ['putt', .5]] },
  bat: { hit: 0, seq: [['batHit', .16], ['batEnd', .2], ['batEnd', .4], ['batReady', .4]] },
  bunt: { hit: 0, seq: [['bunt', .25], ['bunt', .4], ['batReady', .4]] },
  pitch: { hit: 2, seq: [['pitchSet', .2], ['pitchUp', .5], ['pitchThrow', .3], ['pitchEnd', .22], ['pitchEnd', .3], ['ready', .4]] },
  field: { hit: 1, seq: [['pitchSet', .2], ['pitchThrow', .22], ['pitchEnd', .2], ['ready', .3]] }
});

/* ───────── ท่าที่คำนวณสด ───────── */
const A = (n, o) => { const a = POSES[n].slice(); if (o) Object.keys(o).forEach((k) => { a[k] = o[k]; }); return a; };
const blend = (keys, u) => { let i = 0; while (i < keys.length - 2 && u >= keys[i + 1][0]) i++; const p = keys[i], q = keys[i + 1]; return mix(p[1], q[1], smooth((u - p[0]) / (q[0] - p[0])), new Array(POSES.idle.length)); };
const wrap = (x) => x - Math.floor(x);
/** ท่าว่าย free|back|breast|fly · ph = รอบแขน (1 = ครบซ้ายขวา) */
export function swim(style, ph) {
  const a = A('stream'), u = wrap(ph), kick = Math.sin(ph * PI * 6), S = (v) => Math.sin(v * PI * 2);
  if (style === 'free' || style === 'back') {
    const f = style === 'free', arm = (v) => { v = wrap(v); const up = v > .5, k = up ? (v - .5) * 2 : v * 2; return f ? [180 - 360 * v, up ? 12 + 16 * Math.sin(k * PI) : 4, up ? 86 * Math.sin(k * PI) : 62 * Math.sin(k * PI)] : [up ? 180 + 180 * k : 180 * k, up ? 30 : 6, up ? 70 * Math.sin(k * PI) : 2]; };
    const l = arm(u + .5), r = arm(u); a[7] = l[0]; a[8] = l[1]; a[10] = l[2]; a[11] = r[0]; a[12] = r[1]; a[14] = r[2]; a[0] = f ? 88 : -88; a[4] = S(u) * (f ? -26 : 22);
    if (f) { a[5] = 8; a[6] = u > .5 && u < .9 ? -Math.sin((u - .5) / .4 * PI) * 74 : 0; } else a[5] = 14;
    a[15] = (f ? 2 : 6) + kick * 13; a[19] = (f ? 2 : 6) - kick * 13; a[18] = 8 + Math.max(0, -kick) * 22; a[22] = 8 + Math.max(0, kick) * 22; return a;
  }
  if (style === 'fly') { const v = u, up = v > .5, k = up ? (v - .5) * 2 : v * 2, w = 180 - 360 * v; a[7] = a[11] = w; a[8] = a[12] = up ? 34 * Math.sin(k * PI) + 4 : 14 * Math.sin(k * PI); a[10] = a[14] = up ? 14 : 66 * Math.sin(k * PI); const e = Math.sin(clamp((v - .3) / .5, 0, 1) * PI); a[0] = 91 - 15 * e; a[2] = -16 * e; a[5] = 6 - 18 * e; const q = Math.sin(v * PI * 4); a[15] = a[19] = 12 + q * 13; a[18] = a[22] = 8 + Math.max(0, -q) * 30; return a; }
  const B = swim.B || (swim.B = [[0, A('stream')], [.22, A('stream', { 7: 150, 11: 150, 8: 38, 12: 38, 0: 84, 5: -10 })], [.4, A('stream', { 7: 92, 11: 92, 8: 16, 12: 16, 10: 104, 14: 104, 0: 66, 5: -26, 15: 20, 19: 20, 18: 60, 22: 60 })], [.58, A('stream', { 7: 118, 11: 118, 8: -4, 12: -4, 10: 104, 14: 104, 0: 76, 5: -6, 15: 52, 19: 52, 16: 34, 20: 34, 17: 40, 21: 40, 18: 122, 22: 122, 23: -30, 24: -30 })], [.76, A('stream', { 15: 14, 19: 14, 16: 30, 20: 30, 18: 30, 22: 30, 23: 0, 24: 0 })], [1, A('stream')]]); return blend(B, u);
}
/** ค่าสำหรับ Act.live / คนในเกม: ลอยที่ผิวน้ำ */
export const float = (style, ph) => ({ p: swim(style, ph), hip: WATER - .05 + (style === 'fly' ? .05 * Math.sin(ph * 2 * PI) : style === 'breast' ? .03 * Math.sin(ph * 2 * PI) : 0) });
/** พุ่งจากแท่น (ขอบสระ z = 25) · u 0-1 */
export const dive = (u) => ({ p: u < .25 ? mid('blockSet', 'dive', u * 4) : mid('dive', 'stream', (u - .25) / .75), z: lerp(25.2, 21.6, u), hip: lerp(1.45, -.5, u * u) + Math.sin(u * PI) * .35 });
/** ว่ายใต้น้ำท่าลำตัวตรง เตะโลมา */
export function under(s) { const p = POSES.stream.slice(), k = Math.sin(s * 13); p[15] = p[19] = 6 + k * 18; p[18] = p[22] = 14 - k * 14; p[0] += k * 4; return { p, hip: -.62 }; }
/** ท่าระหว่าง p กับ q */
export function mid(p, q, k) { return mix(POSES[p], POSES[q], smooth(clamp(k, 0, 1)), new Array(POSES.idle.length)); }
/** ก้าววิ่งเต็มฝีเท้า · ph = รอบขา */
export function sprint(ph, lean) {
  const a = A('idle'), s = Math.sin(ph * 2 * PI), c = Math.cos(ph * 2 * PI); a[2] = lean == null ? 10 : lean; a[4] = s * 10; a[5] = -2 - a[2] * .5;
  a[15] = 24 + 44 * s; a[19] = 24 - 44 * s; a[18] = 34 + 74 * Math.max(0, c + .1); a[22] = 34 + 74 * Math.max(0, -c + .1); a[23] = 24; a[24] = 24; a[7] = -6 - 62 * s; a[11] = -6 + 62 * s; a[10] = a[14] = 88; a[8] = a[12] = 12; return a;
}
/* ข้อต่อสองท่อนในระนาบเดียว: คืน [มุมต้น, มุมพับ] องศา · (z หน้า, y ขึ้น) วัดจากข้อบน */
function ik(z, y, a, b, sg) { const d = clamp(Math.hypot(z, y), .05, a + b - .002), e = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1)); return [(Math.atan2(z, -y) + sg * Math.atan2(b * Math.sin(e), a + b * Math.cos(e))) * D, e * D]; }
/** ท่าปั่น · ph = รอบบันได · up = ยืนโยก 0-1 · คืน { p, hip } (hip = ความสูงเชิงกรานของคนขนาด 1) */
export function ride(ph, up) {
  up = up || 0; const a = A('idle'), hip = .985 + up * .1, hz = up * .16, lean = 52 - up * 6; a[2] = lean; a[5] = -lean * .72;
  [['l', 0], ['r', .5]].forEach(([k, o]) => { const w = (ph + o) * 2 * PI, fz = .13 - hz + .17 * Math.sin(w), fy = .27 + .17 * Math.cos(w) + .105 - (hip - .05), q = ik(fz, fy, .42, .41, 1), i = k === 'l' ? 15 : 19; a[i] = q[0]; a[i + 3] = q[1]; a[i + 1] = -1; a[i + 2] = 0; a[k === 'l' ? 23 : 24] = q[1] - q[0] + 12; });
  const s = lean / D, sz = .385 * Math.sin(s), sy = .09 + .385 * Math.cos(s), q = ik(.6 - hz - sz, .93 - hip - sy, .28, .3, -1); a[7] = a[11] = q[0] + lean; a[10] = a[14] = q[1]; a[8] = a[12] = 1; if (up) { a[1] = Math.sin(ph * 2 * PI) * 5 * up; } return { p: a, hip };
}

/* ───────── อุปกรณ์ ───────── */
/** ไม้กอล์ฟ/ไม้เบสบอล/ไม้ผลัด เกาะมือขวา · ถุงมือเบสบอลเกาะมือซ้าย · ปืนวางตามมือ (rifleAt) · บาร์วางตามมือ (barAt) */
export function give(act, kind) {
  const m = act.a || act, R = m.arm.R.hand, g = new T.Group();
  if (kind === 'club' || kind === 'putter') { const L = kind === 'club' ? .98 : .67; g.add(cyl(.013, .011, .26, '#20232c', 0, -.02, 0), cyl(.005, .006, L - .1, '#cfd6de', 0, -L / 2 - .1, 0, { roughness: .25, metalness: .6 })); const h = boxM(.028, .05, .1, '#c6ccd4', 0, -L - .1, .035, { roughness: .3, metalness: .7 }); g.add(h); g.position.set(0, -.07, 0); g.rotation.x = kind === 'club' ? -.2 : .45; g.userData.head = -L - .1; R.add(g); }
  else if (kind === 'bat') { g.add(cyl(.016, .014, .3, '#8a5a2e', 0, .1, 0), cyl(.033, .016, .52, '#c98d4e', 0, .5, 0, { roughness: .5 }), cyl(.026, .026, .012, '#8a5a2e', 0, -.05, 0)); const cap = new T.Mesh(new T.SphereGeometry(.033, 14, 10), mat('#c98d4e', { roughness: .5 })); cap.position.y = .76; g.add(cap); g.position.set(0, -.07, .02); g.rotation.x = PI / 2 - .25; g.userData.head = .62; R.add(g); m.onSet = (a) => { g.rotation.x = a[4] < 34 ? lerp(1.32, 3.3, smooth((a[4] + 34) / 60)) : lerp(3.3, 1.7, smooth((a[4] - 34) / 50)); }; }
  else if (kind === 'mitt') { const s = new T.Mesh(new T.SphereGeometry(.105, 16, 12), mat('#a9672f', { roughness: .8 })); s.scale.set(1, 1.15, .5); s.position.set(0, -.12, .02); s.castShadow = true; g.add(s); for (let i = 0; i < 4; i++) { const f = cyl(.02, .022, .11, '#a9672f', -.055 + i * .037, -.22, .02, { roughness: .8 }, 10); g.add(f); } m.arm.L.hand.add(g); }
  else if (kind === 'baton') { g.add(cyl(.018, .018, .29, '#f2b705', 0, -.08, 0)); g.children[0].rotation.x = PI / 2; R.add(g); }
  else if (kind === 'goggles') { [-1, 1].forEach((s) => { const e = new T.Mesh(new T.SphereGeometry(.021, 14, 10), mat('#16202e', { roughness: .15 })); e.scale.set(1.15, .8, .6); e.position.set(s * .031, .012, m.o.f ? .083 : .092); g.add(e); }); m.head.add(g); }
  else if (kind === 'heels') { [['l', 1], ['r', -1]].forEach(([k]) => { const f = m.leg[k].ft, h = new T.Group(); const t = (y, z, r) => { const q = new T.Mesh(new T.TorusGeometry(r, .006, 6, 20), mat(m.o.main || '#d62f36', { roughness: .4 })); q.position.set(0, y, z); q.scale.y = .8; return q; }; h.add(boxM(.07, .012, .2, '#8d1f2a', 0, -.05, .05), t(-.018, .085, .038), t(.02, -.005, .042)); h.children[2].rotation.x = PI / 2 - .3; f.add(h); }); }
  if (kind === 'bat' || kind === 'club' || kind === 'putter') m.tool = g; return g;
}
/** ปืนยาวอัดลม: แกนปืน = -z ของกลุ่ม จุดกำเนิด = ด้ามจับ */
export function rifle(c) {
  const g = new T.Group(), k = { roughness: .35, metalness: .5 }; g.add(rod([0, .035, .3], [0, .035, -.62], .011, '#1c2028', k), rod([0, .0, -.05], [0, .0, -.42], .014, '#8f99a6', k), boxM(.04, .055, .3, c || '#c5262c', 0, .015, 0, k), boxM(.034, .1, .045, '#2a2e36', 0, -.05, .06), boxM(.03, .035, .24, '#8f99a6', 0, .005, .25, k), boxM(.04, .13, .03, '#20242c', 0, -.02, .38), boxM(.05, .04, .13, '#2a2e36', 0, .045, .24), cyl(.017, .017, .06, '#14171d', 0, .085, .06, k), cyl(.017, .017, .04, '#14171d', 0, .08, -.6, k), boxM(.05, .02, .16, '#2a2e36', 0, -.04, -.24)); g.children[7].rotation.x = g.children[8].rotation.x = PI / 2; return g;
}
const _a = new T.Vector3(), _b = new T.Vector3();
/** วางปืนที่มือขวา ชี้ไปจุด [x,y,z] */
export function rifleAt(g, m, to) { m.hand('R', _a); g.position.copy(_a); g.position.y += .05; g.lookAt(2 * _a.x - to[0], 2 * _a.y - to[1], 2 * _a.z - to[2]); }
/** บาร์เบล: แผ่นตามสีสากล · kg = น้ำหนักรวม bar = 20 (ชาย) / 15 (หญิง) */
export const PLATE = { 25: '#c5262c', 20: '#2058b8', 15: '#e6b92a', 10: '#238a52', 5: '#e9e9e6', 2.5: '#b3282e', 2: '#2058b8', 1.5: '#e6b92a', 1: '#238a52', .5: '#e9e9e6' };
export function plates(kg, bar) { let r = (kg - bar - 5) / 2; const L = []; Object.keys(PLATE).map(Number).sort((a, b) => b - a).forEach((w) => { while (r >= w - 1e-9) { L.push(w); r -= w; } }); return L; } // หักปลอกล็อก 2 ข้าง ข้างละ 2.5
export function barbell(kg, bar) {
  const g = new T.Group(), rot = new T.Group(), k = { roughness: .3, metalness: .7 }; g.add(rot); const X = (r, w, c, x, o) => { const m = cyl(r, r, w, c, x, 0, 0, o, 30); m.rotation.z = PI / 2; rot.add(m); }; X(.014, 1.31, '#c3c9d1', 0, k);
  [-1, 1].forEach((s) => { X(.025, .42, '#d5dae0', s * .865, k); let x = .66; plates(kg, bar).forEach((w) => { const R = w >= 10 ? .225 : .115 + w * .006, t = w >= 10 ? .024 + w * .0014 : .016; X(R, t, PLATE[w], s * (x + t / 2), { roughness: .7 }); if (w >= 10) X(.1, t + .004, '#aab2bc', s * (x + t / 2), k); x += t + .002; }); X(.034, .05, '#e4e7eb', s * (x + .025), k); }); return g;
}
/** บาร์ตามมือทั้งสอง (ไม่ต่ำกว่าพื้น) */
export function barAt(g, m) { m.hand('L', _a); m.hand('R', _b); g.position.copy(_a).add(_b).multiplyScalar(.5); g.position.y = Math.max(.225, g.position.y); g.rotation.set(0, Math.atan2(_b.z - _a.z, _a.x - _b.x) * 1, 0); }
/** จักรยานถนน: หน้า = +z จุดกำเนิดใต้กะโหลก-อาน · wheels หมุนได้ใน userData */
export function bike(c) {
  const pb = propBike(c); if (pb) return pb;
  const g = new T.Group(), w = [], k = { roughness: .35 }, F = [0, .27, .13], S = [0, .84, -.04], H = [0, .84, .5], RW = [0, .335, -.28], FW = [0, .335, .7];
  [RW, FW].forEach((p) => { const q = new T.Group(); q.position.set(...p); const t = new T.Mesh(new T.TorusGeometry(.32, .014, 8, 36), mat('#15181e')), rim = new T.Mesh(new T.TorusGeometry(.292, .016, 6, 36), mat('#2a2f39', k)); [t, rim].forEach((m) => { m.rotation.y = PI / 2; m.castShadow = true; q.add(m); }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI; q.add(rod([0, Math.cos(a) * .29, Math.sin(a) * .29], [0, -Math.cos(a) * .29, -Math.sin(a) * .29], .0022, '#c9d0d8')); } g.add(q); w.push(q); });
  g.add(rod(F, S, .018, c), rod([0, .8, -.03], [0, .8, .5], .017, c), rod(F, [0, .7, .53], .022, c), rod(H, [0, .66, .55], .019, c), rod([0, .66, .55], FW, .013, '#1b1f27'), rod(F, RW, .01, c), rod([0, .78, -.03], RW, .009, c), rod(S, [0, .93, -.06], .013, '#1b1f27'), boxM(.13, .035, .25, '#15181e', 0, .945, -.03), rod(H, [0, .9, .49], .015, '#1b1f27'), rod([0, .9, .49], [0, .91, .57], .014, '#1b1f27'), rod([-.2, .91, .57], [.2, .91, .57], .013, '#1b1f27'));
  [-.2, .2].forEach((x) => g.add(rod([x, .91, .57], [x, .92, .65], .013, '#15181e'), rod([x, .92, .65], [x, .83, .68], .013, '#15181e'), rod([x, .83, .68], [x, .78, .6], .013, '#15181e')));
  const cr = new T.Group(); cr.position.set(...F); const ch = new T.Mesh(new T.TorusGeometry(.09, .006, 6, 26), mat('#b9c1cb', k)); ch.rotation.y = PI / 2; ch.position.x = -.05; cr.add(ch); [[1, 0], [-1, PI]].forEach(([s, a]) => { const e = [s * .08, Math.cos(a) * .17, Math.sin(a) * .17]; cr.add(rod([s * .06, 0, 0], e, .011, '#b9c1cb', k), boxM(.09, .015, .07, '#20242c', s * .125, e[1], e[2])); }); g.add(cr); g.userData = { w, cr }; return g;
}
/** วางจักรยานใต้คน · dist = ระยะที่วิ่งแล้ว (หมุนล้อ) */
export function bikeAt(g, m, ph, dist) { g.position.set(m.root.position.x, 0, m.root.position.z); g.rotation.y = m.root.rotation.y; g.rotation.z = 0; g.userData.w.forEach((w) => { w.rotation.x = dist / .335; }); g.userData.cr.rotation.x = ph * 2 * PI; }
export const golfBall = () => { const m = new T.Mesh(new T.SphereGeometry(.05, 16, 12), mat('#ffffff', { emissive: '#8a8a8a', emissiveIntensity: .5 })); m.userData.r = .05; m.castShadow = true; return m; };
export const baseBall = () => { const m = new T.Mesh(new T.SphereGeometry(.05, 16, 12), mat('#fbfaf5', { emissive: '#777777', emissiveIntensity: .5 })); m.userData.r = .05; m.castShadow = true; return m; };
export function flag(x, z, h) { const g = new T.Group(); g.add(post(0, 0, h || 2.2, '#f4f4f2', .018), boxM(.55, .34, .02, '#e5383b', .29, (h || 2.2) - .2, 0)); g.position.set(x, 0, z); return g; }

/* ───────── สนาม ───────── */
Object.assign(COURTS, {
  swimming: { bg: '#0b2436', cam: [[6, 4, 30], [0, 0, 18]], fog: [45, 120] }, athletics: { bg: '#8fb9d8', cam: [[6, 2.4, 8], [0, 1, -2]], fog: [90, 260] }, cycling: { bg: '#9cc3dc', cam: [[4, 2, 6], [0, 1, -2]], fog: [90, 900], far: 1100 }, golf: { bg: '#a9cfe2', cam: [[5, 2.4, 5], [0, .9, -4]], fog: [140, 520] },
  shooting: { bg: '#141a24', cam: [[3.4, 1.9, 2.6], [0, 1.3, -1.5]] }, weightlifting: { bg: '#141526', cam: [[0, 1.5, 5], [0, 1.05, 0]] }, wrestling: { bg: '#171a2c', cam: [[0, 2, 5.4], [0, .9, 0]] }, gymnastics: { bg: '#131d33', cam: [[7, 2.4, 3], [0, 1.4, 0]], fog: [30, 90] }, dance: { bg: '#1d1228', cam: [[0, 1.9, 6], [0, 1.05, 0]] }, baseball: { bg: '#8db6d4', cam: [[3, 2, 6], [0, 1, -8]], fog: [120, 320] }
});
/** สระ: ผิวน้ำ y = -.12 เลนกว้าง 2.5 ม. x กลางเลน 4 = -1.25 · ว่ายจาก z 25 ไป -25 */
export const laneX = (i) => (i - 4.5) * 2.5;
Object.assign(BUILD, {
  swimming(g, A) {
    A(plane(20, 50, '#2f9fc4', -2.1)); { const L = []; for (let i = 1; i <= 8; i++) L.push([laneX(i), -23, laneX(i), 23], [laneX(i) - .5, -23, laneX(i) + .5, -23], [laneX(i) - .5, 23, laneX(i) + .5, 23]); A(lines(-2.09, .25, L, '#143a5e')); }
    [[0, -25.02, 20, 0], [0, 25.02, 20, 0], [-10.02, 0, 50, 1], [10.02, 0, 50, 1]].forEach(([x, z, w, r]) => { const m = boxM(w, 2.1, .06, '#5fb9d6', x, -1.05, z); if (r) m.rotation.y = PI / 2; m.castShadow = false; A(m); });
    [[0, -29.5, 32, 9], [0, 29.5, 32, 9], [-13, 0, 6, 50], [13, 0, 6, 50]].forEach(([x, z, w, d]) => { const p = plane(w, d, '#cfd9de', 0, { s: 'hard' }); p.position.x = x; p.position.z = z; A(p); });
    const wt = new T.Mesh(new T.PlaneGeometry(20, 50), new T.MeshStandardMaterial({ color: '#2f93bd', transparent: true, opacity: .52, roughness: .12, metalness: .1, depthWrite: false })); wt.rotation.x = -PI / 2; wt.position.y = WATER; wt.receiveShadow = true; wt.renderOrder = 2; A(wt);
    const bu = [[], [], []]; for (let i = 0; i <= 8; i++) for (let k = 0; k < 166; k++) { const z = -24.9 + k * .3; bu[Math.abs(z) > 20 ? 0 : Math.abs(z) > 10 ? 1 + (k % 2) : i === 4 || i === 3 || i === 5 ? 1 : 2].push([(i - 4) * 2.5, WATER + .01, z]); } ['#d6353b', '#f2c62b', '#2f6fc0'].forEach((c, i) => { const m = many(g, new T.CylinderGeometry(.055, .055, .2, 8).rotateX(PI / 2), c, bu[i]); m.castShadow = false; });
    for (let i = 1; i <= 8; i++) [1, -1].forEach((s) => { const x = laneX(i); A(boxM(.56, .62, .6, '#e9edf0', x, .31, s * 25.55), boxM(.6, .06, .74, '#1f4f8f', x, .65, s * 25.4)); });
    [[-19.98, 5], [19.98, 5], [-9.98, 15], [9.98, 15]].forEach(([z]) => A(rod([-10.4, 1.8, z], [10.4, 1.8, z], .012, '#ffffff'), post(-10.4, z, 1.8, '#ffffff', .03), post(10.4, z, 1.8, '#ffffff', .03))); boards(g, 30, 66, ['#123a6b', '#f4f1e8', '#1f8fb5']); crowd(g, 34, 70, 6, 1.2);
  },
  athletics(g, A) {
    A(plane(260, 320, '#4f8f4c', -.03, { s: 'grass' })); const t = plane(9.76, 150, '#b8452f', 0, { s: 'clay' }); t.position.x = 9; A(t); { const L = []; for (let i = 0; i <= 8; i++) L.push([4.12 + i * 1.22, -75, 4.12 + i * 1.22, 75]); L.push([4.12, 50, 13.88, 50], [4.12, -50, 13.88, -50]); A(lines(.012, .05, L)); }
    const r = plane(1.22, 48, '#b8452f', 0, { s: 'clay' }); r.position.z = 24; A(r); { const q = plane(1.22, 1.95, '#b8452f', 0, { s: 'clay' }); q.position.z = -.97; A(q); } A(lines(.012, .05, [[-.61, 0, -.61, 48], [.61, 0, .61, 48]])); A(boxM(1.22, .02, .2, '#ffffff', 0, .006, .1), boxM(1.22, .02, .1, '#35d07f', 0, .007, -.05)); { const p = plane(2.9, 9, '#e3cb97', .004, { s: 'clay' }); p.position.z = -6.5; A(p); [[-1.5, -6.5, .1, 9.2], [1.5, -6.5, .1, 9.2], [0, -11.05, 3.1, .1], [0, -1.95, 3.1, .1]].forEach(([x, z, w, d]) => A(boxM(w, .06, d, '#f4f4f2', x, .03, z))); }
    for (let m = 5; m <= 10; m++) { A(boxM(.35, .3, .06, m === 8 ? '#e5383b' : '#17324f', -1.9, .15, -m)); }
    A(post(4, -50, 1.3, '#f4f4f2', .04), post(14, -50, 1.3, '#f4f4f2', .04)); for (let i = 0; i < 8; i++) A(boxM(.12, .12, .5, '#2a2f39', 4.73 + i * 1.22, .08, 50.55), boxM(.4, .3, .3, '#e8ebf0', 4.73 + i * 1.22, .15, 51.6));
    boards(g, 34, 150, ['#123a6b', '#f4f1e8', '#e5383b', '#ffd21f']); { const c = new T.Group(); crowd(c, 40, 156, 4, 1.2); A(c); }
  },
  cycling(g, A) {
    const real = hasRoad();
    for (let i = 0; i < 28; i++) { const z = -675 + i * 50, a = real ? plane(10.4, 50, '#8f8468', -.03, { s: 'clay' }) : plane(400, 50, '#6a9a52', -.08, { s: 'grass' }), b = plane(7.4, 50, '#5c6067', 0, { s: 'road' }); a.position.z = b.position.z = z; A(a, b); } { const L = [[-3.4, -700, -3.4, 700], [3.4, -700, 3.4, 700]]; for (let z = -700; z < 700; z += 9) L.push([0, z, 0, z + 3.4]); A(lines(.012, .12, L)); }
    if (real) roadside(g, -300); else {
    const tr = []; for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1; tr.push([s * (9 + (i * 37 % 100) / 100 * 26), -690 + i * 5.3, .8 + (i * 53 % 60) / 100]); } trees(g, tr); const fl = []; for (let z = -300; z < -120; z += 2.5) fl.push([-4.4, .5, z], [4.4, .5, z]); many(g, new T.BoxGeometry(.06, 1, 2.4), '#e8ebf0', fl);
    A(boxM(.3, 5, .3, '#e5383b', -4.2, 2.5, -300), boxM(.3, 5, .3, '#e5383b', 4.2, 2.5, -300), boxM(8.7, 1, .4, '#e5383b', 0, 5, -300)); }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { const m = plane(.62, .4, (i + j) % 2 ? '#ffffff' : '#111111', .014); m.position.set(-3.4 + i * .62, .014, -300 - j * .4); A(m); }
    const c = new T.Group(); crowd(c, 11, 90, 3, .55, 1); c.position.z = -290; A(c);
  },
  golf(g, A) { A(plane(700, 900, '#4b8a42', -.05, { s: 'grass' })); const tr = []; for (let i = 0; i < 230; i++) { const s = i % 2 ? 1 : -1, z = 40 - i * 2.2; tr.push([s * (34 + (i * 37 % 100) / 100 * 60), z, 1.3 + (i * 53 % 80) / 100]); } trees(g, tr); },
  shooting(g, A) {
    A(plane(16, 18, '#7b858f', 0, { s: 'hard' })); { const f = plane(16, 2.6, '#3b4550', .004); f.position.z = 1.3; A(f); } A(lines(.012, .06, [[-8, -.02, 8, -.02]], '#e5383b')); A(boxM(16, 4, .3, '#4a5768', 0, 2, -10.9));
    for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.25; A(boxM(.5, .5, .24, '#dfe4ea', x, 1.4, -10.12)); A(boxM(.17, .17, .02, '#fbfbf8', x, 1.4, -9.99)); const c = new T.Mesh(new T.CircleGeometry(.0305, 30), mat('#0c0e12')); c.position.set(x, 1.4, -9.975); A(c); A(boxM(.36, .22, .05, '#f2b705', x, 1.95, -10.1)); A(boxM(.7, .74, .5, '#4a5563', x + .62, .37, -.35), boxM(.3, .22, .02, '#0f141b', x + .62, .92, -.42)); }
    const c = new T.Group(); crowd(c, 15, 4, 4, .8); c.position.z = 8.5; A(c);
  },
  weightlifting(g, A) {
    A(plane(30, 30, '#171a26', -.62)); A(boxM(11, .5, 9, '#232a45', 0, -.36, 0)); A(plane(11, 9, '#2f3a63', -.1, { s: 'hard', f: 9 })); A(boxM(4, .1, 4, '#b98a55', 0, -.052, 0, { s: 'wood' })); A(boxM(1.1, .102, 4, '#2b2e36', -1.45, -.051, 0), boxM(1.1, .102, 4, '#2b2e36', 1.45, -.051, 0)); A(boxM(8, 3.4, .2, '#1d2442', 0, 1.7, -4)); [['#e5383b', -2.7], ['#f4f1e8', 0], ['#2563c9', 2.7]].forEach(([c, x]) => A(boxM(2.4, .12, .22, c, x, 3.3, -3.96)));
    const L = [-.34, 0, .34].map((x) => { const m = new T.Mesh(new T.CircleGeometry(.12, 26), new T.MeshBasicMaterial({ color: '#39415f' })); m.position.set(x, 2.75, -3.87); A(m); return m; }); A(boxM(1.2, .4, .08, '#0c0f1a', 0, 2.75, -3.93)); g.userData.lamps = L; crowd(g, 14, 16, 6, -.3);
  },
  wrestling(g, A) { A(plane(24, 24, '#1f2540', -.12, { s: 'hard', f: 14 })); A(boxM(12, .12, 12, '#1f4b9c', 0, -.061, 0)); A(disc(4.5, '#e6b92a', .004, 0, 0, 1, { s: 'mat' })); { const r = new T.Mesh(new T.RingGeometry(3.5, 4.5, 64), mat('#d1572f', { s: 'mat' })); r.rotation.x = -PI / 2; r.position.y = .008; r.receiveShadow = true; A(r); } A(lines(.014, .1, [['arc', 0, 0, .5]], '#c5262c')); boards(g, 17, 17, ['#17324f', '#f4f1e8', '#e5383b']); crowd(g, 20, 20, 7, 1.1); },
  gymnastics(g, A) {
    A(plane(44, 52, '#2a3558', 0, { s: 'hard', f: 34 })); { const f = plane(14, 14, '#c7d2ea', .003, { s: 'mat' }); f.position.x = 13; A(f); const q = plane(12, 12, '#3f7ad0', .006, { s: 'mat' }); q.position.x = 13; A(q); A(lines(.012, .05, [['box', 7, -6, 19, 6]])); }
    const rw = plane(1, 25, '#3f7ad0', .006, { s: 'mat' }); rw.position.z = 13.9; A(rw); A(boxM(.62, .2, 1.2, '#d9a066', 0, .1, 1.35)); A(boxM(.95, .3, 1.2, '#c5262c', 0, 1.15, 0, { roughness: .6 }), boxM(.45, 1, .6, '#3a4260', 0, .5, 0)); A(boxM(2.6, .2, 6, '#3f7ad0', 0, .1, -4), boxM(.05, .202, 6, '#ffffff', -.47, .101, -4), boxM(.05, .202, 6, '#ffffff', .47, .101, -4));
    A(boxM(.1, .16, 5, '#e0c79b', -6, 1.17, 0, { roughness: .8 }), post(-6, -2, 1.1, '#3a4260', .06), post(-6, 2, 1.1, '#3a4260', .06), boxM(3, .16, 8, '#3f7ad0', -6, .08, 0)); [-1.2, 1.2].forEach((z) => A(post(-11, z, 2.8, '#c9d0d8', .035))); A(rod([-11, 2.8, -1.2], [-11, 2.8, 1.2], .014, '#dfe5ec', { metalness: .6, roughness: .3 }), boxM(9, .2, 2.6, '#3f7ad0', -11, .1, 0)); boards(g, 40, 46, ['#17324f', '#f4f1e8', '#e5383b']); crowd(g, 44, 50, 6, 1.1);
  },
  dance(g, A) {
    A(plane(26, 26, '#2a1a34', -.01)); const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = ['#b9803f', '#c48b49', '#ad7538', '#c99455'][(i * 3 + j * 5) % 4]; x.fillRect(i * 32, j * 32, 31.4, 31.4); x.strokeStyle = 'rgba(60,30,10,.25)'; for (let k = 1; k < 4; k++) { x.beginPath(); if ((i + j) % 2) { x.moveTo(i * 32 + k * 8, j * 32); x.lineTo(i * 32 + k * 8, j * 32 + 32); } else { x.moveTo(i * 32, j * 32 + k * 8); x.lineTo(i * 32 + 32, j * 32 + k * 8); } x.stroke(); } } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); const f = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshStandardMaterial({ map: t, roughness: .35 })); f.rotation.x = -PI / 2; f.receiveShadow = true; A(f);
    boards(g, 17.4, 17.4, ['#7c2a55', '#f4f1e8', '#5a2f86']); crowd(g, 20, 20, 6, 1);
  },
  baseball(g, A) {
    A(plane(420, 420, '#4a8a45', -.04, { s: 'grass' })); const Q = 27.43 / Math.SQRT2, B = [[Q, -Q], [0, -2 * Q], [-Q, -Q]]; { const d = disc(29, '#b98556', -.02, 0, -18.4, 1, { s: 'clay' }); A(d); const i = plane(25, 25, '#4f9449', -.012, { s: 'grass' }); i.rotation.z = PI / 4; i.position.z = -Q; A(i); A(disc(4, '#b98556', -.006, 0, 0, 1, { s: 'clay' }), disc(2.75, '#b98556', -.005, 0, -18.44, 1, { s: 'clay' })); B.forEach(([x, z]) => A(disc(3.4, '#b98556', -.006, x, z, 1, { s: 'clay' }))); }
    const ln = (s) => { const m = plane(.1, 100, '#ffffff', .012); m.rotation.z = -s * PI / 4; m.position.set(s * 50 / Math.SQRT2 + s * .5, .012, -50 / Math.SQRT2 - .5); A(m); }; ln(1); ln(-1); B.forEach(([x, z]) => { const b = boxM(.46, .08, .46, '#ffffff', x, .04, z); b.rotation.y = PI / 4; A(b); }); A(boxM(.6, .02, .15, '#ffffff', 0, .02, -18.44)); { const s = new T.Shape(); s.moveTo(-.216, .216); s.lineTo(.216, .216); s.lineTo(.216, 0); s.lineTo(0, -.216); s.lineTo(-.216, 0); const m = new T.Mesh(new T.ShapeGeometry(s), mat('#ffffff')); m.rotation.x = -PI / 2; m.position.y = .014; A(m); } A(lines(.013, .07, [['box', -1.6, -.9, -.4, .9], ['box', .4, -.9, 1.6, .9]]));
    for (let i = 0; i <= 26; i++) { const a = -PI / 4 + i / 26 * PI / 2, r = 108, m = boxM(7, 2.6, .3, i % 4 === 1 ? '#f4f1e8' : '#1c4f7d', Math.sin(a) * r, 1.3, -Math.cos(a) * r); m.rotation.y = -a; A(m); } const n = netMesh(16, 6, 0, .4, { op: .3 }); n.position.z = 9; A(n); const c = new T.Group(); crowd(c, 26, 6, 5, .8); c.position.z = 16; A(c);
  }
});
/** จุดเบส 1 2 3 บ้าน */
export const BASE = (() => { const Q = 27.43 / Math.SQRT2; return [[Q, -Q], [0, -2 * Q], [-Q, -Q], [0, 0]]; })();
/** หลุมกอล์ฟ: { len, bend, green:[x,z,r], sand:[[x,z,r]], water:[[x,z,rx,rz]] } แท่นตั้งทีที่ (0,0) เป้าทาง -z */
export function golfHole(h) {
  const g = new T.Group(), G = h.green, E = (x, z, rx, rz, c, y, o) => g.add(disc(rx, c, y, x, z, 1, o)) && (g.children[g.children.length - 1].scale.set(1, rz / rx, 1)); if (h.len > 200) { const P = [[0, -45], [h.bend || 0, h.len * -.55], [G[0], G[1] + 22]]; for (let i = 0; i <= 30; i++) { const u = i / 30, k = u < .5 ? 0 : 1, v = (u - k * .5) * 2, x = lerp(P[k][0], P[k + 1][0], smooth(v)), z = lerp(P[k][1], P[k + 1][1], v); E(x, z, 15, 16, '#5fa250', -.03 + i * .0004, { s: 'grass' }); } }
  E(G[0], G[1], G[2] + 3, G[2] + 3, '#5fa551', .0); E(G[0], G[1], G[2], G[2], '#79c065', .012); (h.sand || []).forEach((s) => E(s[0], s[1], s[2], s[2] * .7, '#ecd9a6', .016)); (h.water || []).forEach((w) => E(w[0], w[1], w[2], w[3], '#2f86b5', .018, { roughness: .15 })); g.add(boxM(4, .06, 3, '#5fa551', 0, 0, 0)); [-1.2, 1.2].forEach((x) => g.add(boxM(.14, .14, .14, '#e5383b', x, .1, -.6))); const c = disc(.12, '#10141a', .02, G[0], G[1]); g.add(c, flag(G[0], G[1], h.len < 30 ? 1.8 : 3.4)); return g;
}
