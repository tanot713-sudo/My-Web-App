/* sport-3d.js — เวที 3 มิติของหน้ากีฬา: สนามตามขนาดจริง (เมตร), ตัวนักกีฬา, ลูก, ป้ายในฉาก, กล้อง
   ใช้ร่วมกันโดยคลิปสอน (sport-clips.js) และเกม (sport-play.js) · โหลด three.js เมื่อเปิดคลิป/เกมเท่านั้น
   พิกัด: กลางสนาม = (0,0) · แกน z = ความยาวสนาม · y = ความสูง · ตัวละครที่ yaw 0 หันไปทาง +z (มือขวาอยู่ฝั่ง -x)
   กฎเต็ม: docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R = Math.PI / 180;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export { T };

/* ───────── ท่าร่างกาย ─────────
   s=[ก้มหน้า, เอียงซ้าย, บิด] h=[ก้ม, หัน] · L/R แขน [ยกหน้า, กางออก, หมุนแขน, งอศอก] · l/r ขา [ยกหน้า, กางออก, หมุนขา, งอเข่า]
   p=[คว่ำหน้า, ตะแคง] เอียงทั้งตัว · f=[ปลายเท้าซ้าย, ขวา] · ช่องที่ไม่เขียน = ค่าของ idle · ตัวถูกวางให้จุดต่ำสุดแตะพื้นเองเสมอ */
const BASE = { p: [0, 0], s: [4, 0, 0], h: [0, 0], L: [8, 10, 0, 18], R: [8, 10, 0, 18], l: [4, 5, 6, 8], r: [-2, 5, 6, 6], f: [0, 0] };
const raw = {
  idle: {},
  ready: { s: [22, 0, 0], h: [-14, 0], L: [38, 22, 20, 62], R: [38, 22, 20, 62], l: [38, 16, 14, 52], r: [38, 16, 14, 52] },
  arms: { s: [2, 0, 0], L: [4, 82, 0, 8], R: [4, 82, 0, 8] },
  cheer: { s: [-8, 0, 0], h: [-16, 0], L: [165, 22, 0, 14], R: [165, 22, 0, 14], l: [6, 12, 6, 8], r: [-2, 12, 6, 8] },
  sad: { s: [24, 0, 0], h: [30, 0], L: [2, 8, 0, 8], R: [2, 8, 0, 8] },
  point: { R: [88, 6, 0, 4], s: [2, 0, -8] },
  pointUp: { R: [172, 6, 0, 4] },
  card: { R: [166, 4, 0, 6], L: [6, 8, 0, 14], s: [0, 0, 0] },
  out: { L: [92, 14, 0, 88], R: [92, 14, 0, 88] },
  bow: { s: [48, 0, 0], h: [18, 0], L: [44, 4, 0, 6], R: [44, 4, 0, 6], l: [0, 2, 4, 0], r: [0, 2, 4, 0] },
  wai: { s: [10, 0, 0], h: [18, 0], L: [52, -8, 60, 112], R: [52, -8, 60, 112], l: [0, 2, 4, 0], r: [0, 2, 4, 0] },
  kneelBow: { p: [34, 0], s: [52, 0, 0], h: [14, 0], L: [96, 4, 10, 40], R: [96, 4, 10, 40], l: [38, 6, 0, 128], r: [38, 6, 0, 128], f: [-60, -60] },
  kneel: { p: [6, 0], s: [6, 0, 0], L: [50, -8, 60, 108], R: [50, -8, 60, 108], l: [0, 6, 0, 128], r: [0, 6, 0, 128], f: [-60, -60] },
  /* ฟุตบอล */
  kickBack: { s: [8, 6, -26], L: [30, 62, 0, 14], R: [-34, 30, 0, 20], l: [16, 4, 8, 22], r: [-42, 8, 10, 78], f: [0, 30] },
  kick: { s: [10, 6, 22], L: [-24, 48, 0, 16], R: [40, 30, 0, 26], l: [-4, 4, 8, 14], r: [64, 6, 8, 12], f: [0, 40] },
  kickIn: { s: [8, 4, 10], L: [-8, 40, 0, 16], R: [18, 30, 0, 26], l: [4, 4, 8, 18], r: [38, 10, 70, 16], f: [0, -6] },
  kickOut: { s: [10, 6, 16], L: [-14, 50, 0, 16], R: [30, 36, 0, 26], l: [0, 4, 8, 16], r: [44, 2, -34, 14], f: [0, 36] },
  head: { s: [26, 0, 0], h: [14, 0], L: [24, 44, 0, 62], R: [24, 44, 0, 62], l: [-6, 6, 6, 34], r: [-14, 6, 6, 46], f: [30, 30] },
  headBack: { s: [-26, 0, 0], h: [-14, 0], L: [54, 44, 0, 62], R: [54, 44, 0, 62], l: [-16, 6, 6, 54], r: [-20, 6, 6, 60], f: [30, 30] },
  slide: { p: [-62, 14], s: [30, 0, 0], h: [22, 0], L: [-30, 46, 0, 24], R: [30, 40, 0, 30], l: [18, 6, 40, 92], r: [30, 4, 6, 4], f: [0, 10] },
  tackle: { s: [16, 0, 10], L: [20, 50, 0, 30], R: [-10, 44, 0, 30], l: [16, 6, 8, 36], r: [36, 8, 60, 18] },
  throwBack: { s: [-16, 0, 0], h: [-6, 0], L: [196, 4, 0, 74], R: [196, 4, 0, 74], l: [14, 6, 6, 18], r: [-18, 6, 6, 12] },
  throwIn: { s: [16, 0, 0], L: [140, 2, 0, 22], R: [140, 2, 0, 22], l: [14, 6, 6, 18], r: [-18, 6, 6, 12] },
  diveL: { p: [0, -78], s: [0, -14, 0], L: [168, 6, 0, 6], R: [150, 0, 0, 14], l: [10, 4, 0, 30], r: [26, 20, 0, 58] },
  diveR: { p: [0, 78], s: [0, 14, 0], R: [168, 6, 0, 6], L: [150, 0, 0, 14], r: [10, 4, 0, 30], l: [26, 20, 0, 58] },
  catch: { s: [10, 0, 0], L: [84, 2, 20, 34], R: [84, 2, 20, 34], l: [24, 10, 8, 34], r: [24, 10, 8, 34] },
  /* บาส */
  dribble: { s: [22, 0, 6], h: [-18, 0], L: [44, 34, 20, 50], R: [30, 14, 10, 52], l: [34, 12, 10, 46], r: [22, 12, 10, 46] },
  hold: { s: [12, 0, 0], L: [44, 2, 26, 74], R: [44, 2, 26, 74], l: [22, 10, 8, 32], r: [18, 10, 8, 32] },
  shootSet: { s: [6, 0, 0], h: [-14, 0], L: [112, 10, 30, 92], R: [112, 4, 10, 96], l: [34, 8, 6, 58], r: [30, 8, 6, 58] },
  shoot: { s: [-4, 0, 0], h: [-16, 0], L: [146, 14, 10, 34], R: [152, 4, 0, 6], l: [-2, 6, 6, 6], r: [-4, 6, 6, 8], f: [34, 34] },
  block: { s: [-4, 0, 0], h: [-14, 0], L: [120, 30, 0, 30], R: [170, 6, 0, 4], l: [-4, 8, 6, 22], r: [-10, 8, 6, 36], f: [30, 30] },
  guardUp: { s: [16, 0, 0], h: [-10, 0], L: [70, 66, 0, 18], R: [70, 66, 0, 18], l: [36, 22, 16, 54], r: [36, 22, 16, 54] },
  boxOut: { s: [30, 0, 0], h: [-24, 0], L: [30, 74, 0, 34], R: [30, 74, 0, 34], l: [46, 24, 18, 66], r: [46, 24, 18, 66] },
  screen: { s: [2, 0, 0], L: [52, -10, 60, 96], R: [52, -10, 60, 96], l: [12, 18, 10, 22], r: [12, 18, 10, 22] },
  layup: { s: [0, 0, 0], h: [-20, 0], R: [168, 4, 0, 10], L: [60, 20, 0, 50], r: [72, 6, 0, 86], l: [-14, 4, 0, 8], f: [36, 0] },
  /* วอลเลย์ */
  dig: { s: [26, 0, 0], h: [-20, 0], L: [62, -11, 0, 0], R: [62, -11, 0, 0], l: [48, 18, 12, 76], r: [36, 18, 12, 72] },
  digUp: { s: [14, 0, 0], h: [-24, 0], L: [84, -11, 0, 0], R: [84, -11, 0, 0], l: [24, 16, 12, 34], r: [16, 16, 12, 32] },
  set: { s: [-4, 0, 0], h: [-34, 0], L: [146, 16, 40, 58], R: [146, 16, 40, 58], l: [22, 8, 8, 34], r: [12, 8, 8, 32] },
  setUp: { s: [-4, 0, 0], h: [-34, 0], L: [158, 12, 20, 14], R: [158, 12, 20, 14], l: [4, 6, 8, 6], r: [-2, 6, 8, 6], f: [28, 28] },
  spikeBack: { s: [-24, 0, -30], h: [-6, 0], L: [150, 14, 0, 10], R: [128, 58, 60, 104], l: [-26, 8, 6, 62], r: [-34, 8, 6, 70], f: [34, 34] },
  spike: { s: [22, 0, 24], h: [0, 0], L: [30, 14, 0, 70], R: [150, 2, 0, 6], l: [12, 8, 6, 26], r: [4, 8, 6, 20], f: [34, 34] },
  wall: { s: [-2, 0, 0], h: [-14, 0], L: [168, 6, 0, 2], R: [168, 6, 0, 2], l: [-4, 6, 6, 16], r: [-8, 6, 6, 20], f: [34, 34] },
  toss: { s: [-6, 0, -12], h: [-28, 0], L: [146, 2, 0, 4], R: [-10, 50, 40, 96], l: [18, 6, 6, 20], r: [-14, 6, 20, 14] },
  /* ไม้ */
  racket: { s: [18, 0, 0], h: [-12, 0], L: [44, 18, 30, 62], R: [48, 12, 20, 58], l: [32, 16, 12, 46], r: [32, 16, 12, 46] },
  foreBack: { s: [10, 0, -58], h: [0, 50], L: [66, 20, 0, 20], R: [10, 66, 0, 28], l: [26, 10, 6, 40], r: [18, 14, 20, 40] },
  fore: { s: [10, 0, 22], h: [0, -18], L: [30, 34, 20, 70], R: [86, 26, 0, 14], l: [20, 10, 6, 28], r: [-6, 12, 20, 26], f: [0, 24] },
  foreEnd: { s: [4, 0, 48], h: [0, -40], L: [40, 34, 30, 80], R: [128, -34, 30, 76], l: [12, 10, 6, 18], r: [-14, 12, 20, 26], f: [0, 34] },
  backBack: { s: [12, 0, 62], h: [0, -52], L: [38, 10, 30, 60], R: [56, -44, 40, 40], l: [18, 14, 20, 40], r: [26, 10, 6, 40] },
  back: { s: [10, 0, 22], h: [0, -20], L: [10, 34, 0, 40], R: [76, -14, 10, 6], l: [6, 12, 20, 30], r: [24, 10, 6, 34], f: [16, 0] },
  backEnd: { s: [8, 0, -14], h: [0, 12], L: [-10, 44, 0, 28], R: [82, 34, 0, 8], l: [-4, 12, 20, 24], r: [22, 10, 6, 30], f: [24, 0] },
  volley: { s: [14, 0, 6], h: [-6, 0], L: [44, 24, 30, 60], R: [84, 22, 20, 44], l: [30, 14, 8, 40], r: [20, 14, 8, 40] },
  overBack: { s: [-14, 0, -34], h: [-26, 26], L: [146, 14, 0, 8], R: [112, 62, 70, 112], l: [18, 8, 6, 26], r: [-10, 10, 24, 30] },
  over: { s: [6, 0, 12], h: [-14, 0], L: [40, 20, 0, 70], R: [170, 6, 0, 4], l: [8, 8, 6, 12], r: [-14, 8, 10, 12], f: [20, 34] },
  overEnd: { s: [30, 0, 34], h: [-14, 0], L: [20, 20, 20, 84], R: [52, -22, 0, 20], l: [26, 8, 6, 34], r: [-26, 8, 10, 26], f: [0, 34] },
  serveLow: { s: [8, 0, -14], h: [6, 0], L: [58, -2, 20, 40], R: [-8, 24, 0, 40], l: [14, 6, 6, 16], r: [-10, 8, 14, 12] },
  serveLowHit: { s: [8, 0, 12], h: [0, 0], L: [30, 24, 20, 50], R: [58, 2, 0, 10], l: [14, 6, 6, 16], r: [-10, 8, 14, 12], f: [0, 16] },
  push: { s: [20, 0, 4], h: [-8, 0], L: [40, 20, 30, 62], R: [68, -6, 30, 34], l: [30, 14, 8, 42], r: [22, 14, 8, 42] },
  chop: { s: [22, 0, 18], h: [-8, 0], L: [40, 24, 30, 60], R: [36, 6, 0, 22], l: [36, 14, 8, 52], r: [18, 16, 14, 48] },
  chopUp: { s: [12, 0, -30], h: [-8, 20], L: [50, 24, 30, 50], R: [96, 34, 30, 74], l: [30, 14, 8, 42], r: [22, 16, 14, 42] },
  /* มวย/เตะ — เท้าซ้ายนำ ขวาหลัง */
  guard: { s: [10, 0, -24], h: [4, 20], L: [58, -2, 24, 104], R: [46, -6, 26, 122], l: [22, 6, 4, 24], r: [-16, 10, 34, 24], f: [0, 16] },
  guardThai: { s: [6, 0, -16], h: [2, 14], L: [74, 4, 18, 96], R: [66, 4, 18, 104], l: [20, 5, 4, 22], r: [-12, 9, 28, 16], f: [8, 16] },
  stance: { s: [2, 0, -46], h: [2, 42], L: [34, 6, 20, 84], R: [38, -4, 40, 112], l: [18, 12, 20, 18], r: [-10, 14, 40, 16], f: [8, 14] },
  jab: { s: [12, 0, -44], h: [6, 36], L: [90, 8, 0, 2], R: [48, -8, 26, 124], l: [30, 6, 4, 32], r: [-22, 10, 30, 22], f: [0, 26] },
  cross: { s: [16, 0, 34], h: [6, -28], R: [90, 10, 0, 2], L: [48, -8, 26, 124], l: [30, 6, 4, 34], r: [-24, 6, -6, 26], f: [0, 40] },
  hookBack: { s: [12, 6, 12], h: [6, -10], L: [68, 34, 40, 84], R: [48, -8, 26, 124], l: [28, 8, 4, 36], r: [-12, 10, 26, 28] },
  hook: { s: [10, 0, -52], h: [6, 44], L: [86, 44, 86, 92], R: [48, -8, 26, 124], l: [20, 8, -20, 28], r: [-16, 10, 30, 22], f: [20, 12] },
  upperBack: { s: [22, -10, -10], h: [0, 8], R: [20, 6, 10, 88], L: [54, -4, 26, 112], l: [32, 8, 4, 46], r: [4, 10, 20, 46] },
  upper: { s: [0, 0, 32], h: [-4, -26], R: [96, -4, 6, 84], L: [48, -8, 26, 122], l: [18, 6, 4, 18], r: [-20, 8, 0, 12], f: [0, 36] },
  slip: { s: [22, -24, 10], h: [4, 0], L: [54, -4, 24, 112], R: [48, -8, 26, 122], l: [34, 10, 6, 48], r: [2, 12, 28, 50] },
  duck: { s: [34, 0, -14], h: [-14, 12], L: [54, -4, 24, 116], R: [50, -8, 26, 124], l: [58, 12, 10, 86], r: [30, 14, 28, 88], f: [0, 20] },
  cover: { s: [18, 0, -8], h: [16, 4], L: [92, -14, 24, 128], R: [92, -14, 24, 128], l: [26, 8, 4, 36], r: [-8, 10, 28, 32] },
  elbowBack: { s: [8, 0, -20], R: [78, 40, 60, 128], L: [60, -2, 24, 104], l: [24, 6, 4, 26], r: [-12, 10, 26, 24], h: [2, 14] },
  elbow: { s: [12, 0, 46], h: [6, -36], R: [98, 6, 84, 138], L: [44, 0, 24, 100], l: [26, 6, 4, 30], r: [-20, 6, 4, 22], f: [0, 34] },
  kneeBack: { s: [6, 0, -10], L: [82, 0, 10, 62], R: [82, 0, 10, 62], l: [14, 6, 4, 18], r: [-26, 8, 14, 34], f: [0, 34] },
  knee: { s: [-22, 0, 14], h: [18, 0], L: [70, 0, 10, 84], R: [40, 8, 10, 92], l: [-10, 6, 8, 6], r: [100, 2, 0, 122], f: [26, 40] },
  roundBack: { s: [4, 6, -30], h: [2, 24], L: [66, 6, 18, 90], R: [44, 24, 18, 80], l: [10, 6, -30, 16], r: [32, 26, 20, 92], f: [22, 40] },
  roundLow: { p: [0, -8], s: [2, 14, 20], h: [2, 0], L: [70, 4, 18, 96], R: [-24, 30, 0, 20], l: [-2, 8, -50, 12], r: [58, 30, -56, 22], f: [24, 44] },
  round: { p: [0, -24], s: [0, 22, 24], h: [0, -6], L: [70, 4, 18, 100], R: [-30, 30, 0, 20], l: [0, 24, -60, 8], r: [88, 34, -70, 14], f: [26, 46] },
  roundHigh: { p: [0, -44], s: [0, 26, 24], h: [0, -10], L: [66, 10, 18, 100], R: [-34, 30, 0, 20], l: [0, 42, -60, 8], r: [100, 56, -76, 10], f: [26, 46] },
  teepBack: { s: [2, 0, 0], L: [64, 0, 18, 96], R: [60, 0, 18, 100], l: [6, 6, 4, 12], r: [92, 4, 0, 112], f: [10, 10] },
  teep: { p: [-22, 0], s: [4, 0, 12], h: [16, 0], L: [50, 10, 18, 90], R: [16, 20, 0, 40], l: [-22, 5, 6, 8], r: [104, 2, 0, 6], f: [18, -20] },
  axe: { p: [-14, 0], s: [-4, 0, 0], h: [12, 0], L: [30, 22, 10, 60], R: [10, 28, 10, 40], l: [-14, 6, 6, 8], r: [146, 6, 0, 6], f: [24, 20] },
  backTurn: { s: [6, 0, 60], h: [0, -70], L: [40, 6, 20, 90], R: [40, 0, 20, 100], l: [12, 6, 0, 22], r: [40, 6, 0, 70] },
  hurt: { s: [-10, 8, 14], h: [-18, 14], L: [40, 20, 20, 70], R: [36, 24, 20, 70], l: [10, 8, 6, 24], r: [-22, 12, 20, 30] },
  hurtBody: { s: [40, 0, -10], h: [10, 0], L: [40, 2, 40, 96], R: [40, 2, 40, 96], l: [26, 10, 6, 44], r: [6, 12, 20, 44] },
  down: { p: [-88, 0], s: [0, 0, 0], h: [0, 24], L: [10, 62, 0, 20], R: [10, 58, 0, 30], l: [6, 12, 14, 12], r: [18, 14, 14, 38] },
  /* จับ/ทุ่ม/พื้น */
  grip: { s: [16, 0, 0], h: [-4, 0], L: [68, 14, 0, 30], R: [76, 4, 10, 46], l: [28, 12, 10, 34], r: [2, 14, 16, 30] },
  clinch: { s: [16, 0, 0], h: [6, 0], L: [96, -4, 10, 44], R: [96, -4, 10, 44], l: [18, 8, 6, 22], r: [-6, 10, 10, 24] },
  offBal: { p: [16, 0], s: [20, 0, 0], h: [-20, 0], L: [78, 16, 0, 24], R: [78, 16, 0, 24], l: [-2, 8, 6, 14], r: [-12, 8, 6, 16], f: [40, 40] },
  offBack: { p: [-16, 0], s: [-6, 0, 0], h: [18, 0], L: [66, 24, 0, 30], R: [66, 24, 0, 30], l: [22, 8, 6, 10], r: [8, 10, 6, 8], f: [-20, -10] },
  hipIn: { s: [32, 0, -18], h: [6, 0], L: [84, -28, 30, 60], R: [84, 18, 0, 92], l: [46, 12, 6, 66], r: [46, 12, 6, 66] },
  hipThrow: { s: [82, 0, -30], h: [20, 0], L: [70, -26, 20, 50], R: [60, 10, 0, 80], l: [30, 14, 6, 26], r: [30, 14, 6, 26] },
  onBack: { p: [64, 0], s: [28, 0, 0], h: [0, 0], L: [96, 10, 0, 30], R: [96, 10, 0, 30], l: [16, 12, 6, 30], r: [2, 14, 6, 24] },
  overTop: { p: [170, 0], s: [30, 0, 0], h: [20, 0], L: [70, 20, 0, 40], R: [70, 20, 0, 40], l: [26, 14, 6, 26], r: [8, 16, 6, 36] },
  reap: { s: [34, 0, 10], h: [4, 0], L: [80, 10, 0, 50], R: [86, 10, 0, 44], l: [30, 8, 6, 34], r: [-44, 6, 0, 14], f: [0, 40] },
  fallBack: { p: [-88, 0], s: [16, 0, 0], h: [26, 0], L: [8, 58, 0, 6], R: [60, 10, 0, 40], l: [52, 12, 6, 46], r: [36, 14, 6, 40] },
  fallSide: { p: [-84, 34], s: [10, 0, 0], h: [20, 0], L: [8, 58, 0, 6], R: [60, 10, 0, 40], l: [52, 12, 6, 46], r: [36, 14, 6, 40] },
  shoot2: { p: [30, 0], s: [30, 0, 0], h: [-44, 0], L: [96, 18, 0, 34], R: [96, 18, 0, 34], l: [84, 8, 6, 96], r: [-8, 8, 6, 70], f: [0, 40] },
  /* ท่านอน/คร่อม: ตัวล่าง lie* หงาย หัวไปทาง -z ของตัว · ตัวบนคุกเข่า */
  lie: { p: [-90, 0], s: [4, 0, 0], h: [14, 0], L: [40, 20, 20, 86], R: [40, 20, 20, 86], l: [46, 10, 4, 84], r: [40, 10, 4, 80] },
  lieFlat: { p: [-90, 0], h: [8, 0], L: [56, 14, 30, 96], R: [56, 14, 30, 96], l: [8, 8, 6, 12], r: [22, 10, 6, 44] },
  guardBot: { p: [-90, 0], s: [14, 0, 0], h: [26, 0], L: [84, 8, 10, 52], R: [84, 8, 10, 52], l: [96, 34, 10, 74], r: [96, 34, 10, 74], f: [30, 30] },
  guardTop: { p: [18, 0], s: [14, 0, 0], h: [0, 0], L: [54, 8, 0, 22], R: [54, 8, 0, 22], l: [26, 26, 0, 134], r: [26, 26, 0, 134], f: [50, 50] },
  mountTop: { p: [12, 0], s: [10, 0, 0], h: [12, 0], L: [56, 12, 0, 20], R: [56, 12, 0, 20], l: [32, 38, 0, 128], r: [32, 38, 0, 128], f: [50, 50] },
  sideTop: { p: [68, 0], s: [22, 0, 0], h: [-20, 0], L: [72, 26, 20, 74], R: [72, 26, 20, 74], l: [66, 26, 0, 96], r: [14, 20, 0, 40], f: [40, 40] },
  kob: { p: [10, 0], s: [26, 0, 0], h: [12, 0], L: [54, 14, 0, 26], R: [54, 14, 0, 26], l: [62, 10, 0, 108], r: [10, 44, 0, 16], f: [30, 0] },
  backTop: { p: [-34, 0], s: [22, 0, 0], h: [12, 12], L: [82, -14, 30, 84], R: [86, -8, 30, 104], l: [84, 24, -16, 74], r: [84, 24, -16, 74], f: [20, 20] },
  backBot: { p: [-34, 0], s: [18, 0, 0], h: [10, -8], L: [70, -8, 30, 118], R: [70, -8, 30, 118], l: [66, 12, 4, 70], r: [58, 12, 4, 64] },
  seated: { p: [-6, 0], s: [14, 0, 0], h: [0, 0], L: [40, 12, 0, 40], R: [40, 12, 0, 40], l: [84, 30, 20, 96], r: [84, 30, 20, 96] },
  armbarTop: { p: [-78, 0], s: [8, 0, 0], h: [28, 0], L: [70, -6, 20, 112], R: [70, -6, 20, 112], l: [58, 4, 0, 42], r: [58, 4, 0, 42], f: [0, 0] },
  tapped: { p: [-90, 0], h: [10, 0], L: [84, 40, 0, 6], R: [12, 50, 0, 40], l: [40, 10, 4, 78], r: [30, 10, 4, 66] },
  turtle: { p: [84, 0], s: [24, 0, 0], h: [10, 0], L: [100, 4, 20, 110], R: [100, 4, 20, 110], l: [104, 10, 0, 124], r: [104, 10, 0, 124], f: [50, 50] }
};
export const POSES = {};
const KEYS = ['p', 's', 'h', 'L', 'R', 'l', 'r', 'f'];
const flat = (o) => { const a = []; KEYS.forEach((k) => a.push(...(o[k] || BASE[k]))); return a; };
Object.keys(raw).forEach((k) => { POSES[k] = flat(raw[k]); });
const N = POSES.idle.length;
/* มุมคว่ำ (ช่อง 0) หมุนทางใกล้เสมอ — ตัวที่ถูกทุ่มจึงพลิกข้ามไปทางเดิม ไม่หมุนย้อน */
export const mix = (a, b, k, out) => { const w = ((b[0] - a[0] + 540) % 360 + 360) % 360 - 180; for (let i = 1; i < N; i++) out[i] = a[i] + (b[i] - a[i]) * k; out[0] = a[0] + w * k; return out; };

/* ท่าเป็นชุด: [ท่า, วินาที] — คลิปกับเกมใช้ชุดเดียวกัน · hit = ลำดับของท่าที่ปะทะ */
export const MOVES = {
  kick: { hit: 1, seq: [['kickBack', .22], ['kick', .11], ['idle', .45]] },
  kickIn: { hit: 1, seq: [['kickBack', .2], ['kickIn', .12], ['idle', .4]] },
  kickOut: { hit: 1, seq: [['kickBack', .2], ['kickOut', .12], ['idle', .4]] },
  shoot: { hit: 1, seq: [['shootSet', .32], ['shoot', .2], ['shoot', .35], ['idle', .3]] },
  dig: { hit: 1, seq: [['dig', .22], ['digUp', .12], ['ready', .35]] },
  set: { hit: 1, seq: [['set', .22], ['setUp', .12], ['ready', .35]] },
  fore: { hit: 1, seq: [['foreBack', .22], ['fore', .1], ['foreEnd', .16], ['racket', .3]] },
  back: { hit: 1, seq: [['backBack', .22], ['back', .1], ['backEnd', .16], ['racket', .3]] },
  over: { hit: 1, seq: [['overBack', .24], ['over', .1], ['overEnd', .16], ['racket', .3]] },
  serve: { hit: 2, seq: [['toss', .5], ['overBack', .3], ['over', .12], ['overEnd', .18], ['racket', .4]] },
  serveLow: { hit: 1, seq: [['serveLow', .4], ['serveLowHit', .14], ['racket', .4]] },
  volley: { hit: 0, seq: [['volley', .16], ['racket', .35]] },
  push: { hit: 0, seq: [['push', .18], ['racket', .3]] },
  chop: { hit: 1, seq: [['chopUp', .2], ['chop', .13], ['racket', .3]] },
  jab: { hit: 0, seq: [['jab', .12], ['jab', .05], ['guard', .18]] },
  cross: { hit: 0, seq: [['cross', .15], ['cross', .06], ['guard', .24]] },
  hook: { hit: 1, seq: [['hookBack', .12], ['hook', .12], ['guard', .26]] },
  upper: { hit: 1, seq: [['upperBack', .14], ['upper', .13], ['guard', .28]] },
  elbow: { hit: 1, seq: [['elbowBack', .12], ['elbow', .12], ['guardThai', .28]] },
  knee: { hit: 1, seq: [['kneeBack', .14], ['knee', .15], ['guardThai', .32]] },
  low: { hit: 1, seq: [['roundBack', .15], ['roundLow', .13], ['guardThai', .34]] },
  round: { hit: 1, seq: [['roundBack', .18], ['round', .14], ['round', .05], ['guardThai', .38]] },
  head: { hit: 1, seq: [['roundBack', .2], ['roundHigh', .16], ['roundHigh', .05], ['guardThai', .42]] },
  teep: { hit: 1, seq: [['teepBack', .16], ['teep', .13], ['teep', .06], ['guardThai', .34]] },
  spin: { hit: 2, spin: 1, seq: [['backTurn', .2], ['teepBack', .14], ['round', .14], ['stance', .4]] },
  axe: { hit: 1, seq: [['teepBack', .16], ['axe', .16], ['stance', .36]] },
  hurt: { hit: 0, seq: [['hurt', .1], ['guard', .4]] },
  hurtBody: { hit: 0, seq: [['hurtBody', .12], ['guard', .45]] }
};

/* ───────── ตัวนักกีฬา ───────── */
const mats = new Map();
const mat = (c, o) => { const k = c + JSON.stringify(o || 0); if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .72, metalness: 0 }, o))); return mats.get(k); };
/* แท่งเรียวปลายมน จาก y=0 ลงไป -len */
function limb(r0, r1, len, seg) {
  const pts = [], n = 5;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r1, -len + Math.sin(a) * r1)); }
  pts.push(new T.Vector2(lerp(r1, r0, .55) * 1.08, -len * .42));
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
  pts[0].x = 0; pts[pts.length - 1].x = 0;
  return new T.LatheGeometry(pts, seg || 14);
}
const lathe = (pts, sx, sz) => { const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 20); g.scale(sx || 1, 1, sz || 1); return g; };
/* ลำตัวเปลือย: ปั้นอก หน้าท้อง และร่องหลังจากผิวเดียวกัน */
function torsoGeo() {
  const P = [[.0, -.03], [.128, -.02], [.128, .08], [.152, .22], [.172, .33], [.165, .4], [.12, .455], [.06, .49], [0, .5]].map((p) => new T.Vector2(p[0], p[1]));
  const g = new T.LatheGeometry(new T.SplineCurve(P).getPoints(56), 72); g.scale(1.13, 1, .72); const q = g.attributes.position, B = (x, y, cx, cy, w, h) => Math.exp(-((x - cx) ** 2) / (w * w) - ((y - cy) ** 2) / (h * h));
  for (let i = 0; i < q.count; i++) {
    const x = Math.abs(q.getX(i)), y = q.getY(i), z = q.getZ(i); if (z > .02) {
      const k = Math.min(1, (z - .02) / .05), pec = Math.min(1, Math.max(0, (y - .245) / .022)) * B(x, y, .078, .315, .07, .075) * .026, ab = [0, 1, 2].reduce((s, n) => s + B(x, y, .034, .205 - n * .058, .026, .024), 0) * .009, mid = -B(x, y, 0, .22, .009, .19) * .007;
      q.setZ(i, z + k * (pec + ab + mid));
    } else if (z < -.02) q.setZ(i, z + B(x, y, 0, .22, .016, .2) * .012 - B(x, y, .09, .33, .05, .08) * .012);
  }
  g.computeVertexNormals(); return g;
}
const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
export const SKINS = ['#e8b48c', '#c98d62', '#f0c8a4', '#8d5a3b', '#b97a50'];
export const HAIRS = ['#1b1512', '#3a2417', '#6b4423', '#111318', '#8a6a3a'];

export class Athlete {
  /** o: { kit, shorts, skin, hair, gi, belt, gloves, tool:'tennis|badminton|tt', helmet, vest, size, long } */
  constructor(o) {
    o = Object.assign({ kit: '#e5383b', shorts: '#1d2333', skin: SKINS[0], hair: HAIRS[0], size: 1 }, o);
    this.o = o; this.root = new T.Group(); this.tilt = new T.Group(); this.pel = new T.Group();
    this.root.add(this.tilt); this.tilt.add(this.pel); this.root.scale.setScalar(o.size);
    const M = (g, m, p) => { const x = new T.Mesh(g, m); x.castShadow = true; x.receiveShadow = false; p.add(x); return x; };
    const skin = mat(o.skin, { roughness: .62 }), kit = mat(o.kit), sh = mat(o.gi ? o.kit : o.shorts), sleeve = o.gi || o.long;
    const bare = o.bare, torso = bare ? skin : kit;
    M(geo('pel', () => lathe([[0, -.13], [.1, -.13], [.15, -.05], [.152, .05], [.135, .12], [0, .13]], 1.06, .82)), sh, this.pel);
    this.spine = new T.Group(); this.spine.position.y = .09; this.pel.add(this.spine);
    M(geo(bare ? 'torB' : o.gi ? 'torG' : 'tor', bare ? torsoGeo : () => { const k = o.gi ? 1.08 : 1; return lathe([[0, -.03], [.128 * k, -.02], [.128 * k, .08], [.152 * k, .22], [.172 * k, .33], [.165 * k, .4], [.12, .455], [.06, .49], [0, .5]], 1.13, .72); }), torso, this.spine);
    if (!bare && !o.gi) M(geo('stripe', () => lathe([[.1735, .24], [.1765, .3], [.1735, .345]], 1.13, .73)), mat(o.trim || '#f6f4ee'), this.spine).castShadow = false;
    if (o.gi) {
      [1, -1].forEach((s) => { const l = M(geo('lapel', () => new T.BoxGeometry(.045, .44, .02)), mat(o.lapel || '#e9e6dc'), this.spine); l.position.set(s * .045, .24, .133); l.rotation.set(-.03, 0, s * .28); });
      const b = M(geo('belt', () => { const g = new T.TorusGeometry(.142, .021, 8, 24); g.rotateX(Math.PI / 2); g.scale(1.08, 1.4, .8); return g; }), mat(o.belt || '#1b1b1f'), this.spine); b.position.y = .03;
      [1, -1].forEach((s) => { const e = M(geo('beltEnd', () => new T.BoxGeometry(.034, .2, .014)), mat(o.belt || '#1b1b1f'), this.spine); e.position.set(s * .03, -.07, .135); e.rotation.z = s * .22; });
    }
    if (o.vest) M(geo('vest', () => lathe([[.15, -.02], [.158, .1], [.178, .24], [.192, .34], [.17, .4]], 1.12, .78)), mat(o.vest), this.spine);
    this.neck = new T.Group(); this.neck.position.y = .47; this.spine.add(this.neck);
    M(geo('neck', () => new T.CylinderGeometry(.05, .058, .12, 12)), skin, this.neck).position.y = .02;
    this.head = new T.Group(); this.head.position.y = .17; this.neck.add(this.head);
    M(geo('head', () => { const g = new T.SphereGeometry(.112, 22, 18); g.scale(.9, 1.14, .98); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); if (y < 0) { q.setX(i, q.getX(i) * (1 + y * 1.9)); q.setZ(i, q.getZ(i) + -y * .1 * (q.getZ(i) > 0 ? 1 : 0)); } } g.computeVertexNormals(); return g; }), skin, this.head);
    const eye = mat('#1a1a1f', { roughness: .3 }), wht = mat('#f7f5f0', { roughness: .35 }), brow = mat(o.hair, { roughness: .9 });
    [1, -1].forEach((s) => {
      M(geo('eyeW', () => { const g = new T.SphereGeometry(.019, 12, 10); g.scale(1.15, .72, .6); return g; }), wht, this.head).position.set(s * .037, .012, .0945);
      M(geo('eye', () => new T.SphereGeometry(.0098, 10, 8)), eye, this.head).position.set(s * .036, .011, .1035);
      const w = M(geo('brow', () => { const g = new T.CapsuleGeometry(.0048, .026, 3, 8); g.rotateZ(Math.PI / 2); return g; }), brow, this.head); w.position.set(s * .038, .037, .1); w.rotation.set(0, s * .38, s * .16);
      M(geo('ear', () => { const g = new T.SphereGeometry(.023, 8, 8); g.scale(.5, 1.2, 1); return g; }), skin, this.head).position.set(s * .1, 0, 0);
    });
    const lip = M(geo('lip', () => { const g = new T.CapsuleGeometry(.0052, .026, 3, 8); g.rotateZ(Math.PI / 2); g.scale(1, 1, .7); return g; }), mat(new T.Color(o.skin).multiply(new T.Color('#c98a80')).getStyle()), this.head); lip.position.set(0, -.052, .1045); lip.castShadow = false;
    M(geo('nose', () => { const g = new T.SphereGeometry(.0135, 10, 8); g.scale(.85, 1.5, .9); return g; }), skin, this.head).position.set(0, -.013, .11);
    if (o.helmet) { M(geo('helm', () => { const g = new T.SphereGeometry(.132, 20, 14, 0, 6.3, 0, 1.75); g.scale(.95, 1.12, 1); g.rotateX(-.42); return g; }), mat(o.helmet), this.head).position.set(0, .012, -.012); } else if (!o.bald) {
      M(geo('hair', () => { const g = new T.SphereGeometry(.12, 20, 12, 0, 6.3, 0, 1.5); g.scale(.93, 1.14, 1.02); g.rotateX(-.42); return g; }), mat(o.hair, { roughness: .9 }), this.head).position.set(0, .008, -.008);
      if (o.pony) { const p = M(geo('pony', () => { const g = limb(.035, .012, .2, 10); return g; }), mat(o.hair, { roughness: .9 }), this.head); p.position.set(0, .05, -.115); p.rotation.x = .5; }
    }
    if (o.band) { const b = M(geo('band', () => { const g = new T.TorusGeometry(.107, .011, 6, 24); g.rotateX(Math.PI / 2 - .2); g.scale(.95, 1.5, 1.05); return g; }), mat(o.band), this.head); b.position.y = .05; if (o.band === '#f2b705') b.scale.setScalar(1.06); }
    this.arm = {}; this.leg = {};
    [['L', 1], ['R', -1]].forEach(([k, s]) => {
      const up = new T.Group(); up.position.set(s * .2, .385, 0); up.rotation.order = 'XZY'; this.spine.add(up);
      M(geo('uarm', () => limb(.052, .042, .27)), sleeve ? kit : skin, up);
      if (sleeve) M(geo('uslv', () => limb(.068, .062, .25)), kit, up); else if (!bare) M(geo('sslv', () => limb(.066, .06, .12)), kit, up);
      M(geo('delt', () => new T.SphereGeometry(.059, 12, 10)), sleeve ? kit : bare ? skin : kit, up).position.y = -.012;
      const el = new T.Group(); el.position.y = -.28; up.add(el);
      M(geo('farm', () => limb(.043, .03, .24)), skin, el);
      if (sleeve) M(geo('fslv', () => limb(.06, .058, .17)), kit, el);
      const hand = new T.Group(); hand.position.y = -.27; el.add(hand);
      if (o.gloves) M(geo('glove', () => { const g = new T.SphereGeometry(.076, 16, 12); g.scale(.92, 1.2, 1.05); return g; }), mat(o.gloves, { roughness: .35 }), hand).position.y = -.035;
      else M(geo('hand', () => { const g = new T.SphereGeometry(.041, 12, 10); g.scale(.72, 1.35, 1); return g; }), skin, hand).position.y = -.03;
      this.arm[k] = { up, el, hand };
      const th = new T.Group(); th.position.set(s * .092, -.05, 0); th.rotation.order = 'XZY'; this.pel.add(th);
      M(geo('thigh', () => limb(.082, .056, .4)), o.gi ? sh : skin, th);
      if (o.gi || o.pants) M(geo('tpnt', () => limb(.096, .08, .4)), sh, th); else M(geo('tsht', () => limb(.1, .1, .19)), sh, th);
      const kn = new T.Group(); kn.position.y = -.42; th.add(kn);
      M(geo('shin', () => limb(.057, .036, .38)), o.shin ? mat(o.shin) : o.sock ? mat(o.sock) : skin, kn);
      if (o.gi || o.pants) M(geo('spnt', () => limb(.079, .078, .3)), sh, kn);
      if (!o.gi && !o.pants) M(geo('calf', () => { const g = new T.SphereGeometry(.052, 12, 10); g.scale(.92, 2, .95); return g; }), o.shin ? mat(o.shin) : o.sock ? mat(o.sock) : skin, kn).position.set(0, -.13, -.018);
      const ft = new T.Group(); ft.position.y = -.41; kn.add(ft);
      M(geo('foot', () => { const g = new T.SphereGeometry(.05, 14, 10); g.scale(.84, .72, 2.1); g.translate(0, -.02, .05); return g; }), o.shoe ? mat(o.shoe, { roughness: .45 }) : skin, ft);
      this.leg[k === 'L' ? 'l' : 'r'] = { th, kn, ft };
    });
    if (o.tool) { const h = this.arm.R.hand; const t = racket(o.tool); h.add(t); this.tool = t; }
    this.cur = POSES.idle.slice(); this.q = []; this.x = 0; this.z = 0; this.yaw = 0; this.air = 0; this.cycle = 0; this.pose = 'idle';
    this._a = new Array(N); this._v = new T.Vector3();
  }
  /** ใส่ค่าท่า (อาร์เรย์มุม) + วางให้แตะพื้น */
  set(a, x, z, yaw, air) {
    this.root.position.set(x, 0, z); this.root.rotation.y = yaw * R;
    this.tilt.rotation.set(a[0] * R, 0, a[1] * R);
    this.spine.rotation.set(a[2] * R, a[4] * R, a[3] * R, 'YXZ');
    this.neck.rotation.set(a[5] * .4 * R, a[6] * .5 * R, 0); this.head.rotation.set(a[5] * .6 * R, a[6] * .5 * R, 0);
    const J = (g, i, s) => g.rotation.set(-a[i] * R, -s * a[i + 2] * R, s * a[i + 1] * R);
    J(this.arm.L.up, 7, 1); this.arm.L.el.rotation.x = -a[10] * R;
    J(this.arm.R.up, 11, -1); this.arm.R.el.rotation.x = -a[14] * R;
    this.leg.l.th.rotation.set(-a[15] * R, a[17] * R, a[16] * R); this.leg.l.kn.rotation.x = a[18] * R;
    this.leg.r.th.rotation.set(-a[19] * R, -a[21] * R, -a[20] * R); this.leg.r.kn.rotation.x = a[22] * R;
    this.leg.l.ft.rotation.x = a[23] * R; this.leg.r.ft.rotation.x = a[24] * R;
    this.tilt.position.y = 0; this.root.updateMatrixWorld(true);
    let m = 9; const v = this._v, s = this.o.size, low = (g, r, oy, oz) => { v.set(0, oy || 0, oz || 0).applyMatrix4(g.matrixWorld); m = Math.min(m, v.y / s - r); };
    low(this.leg.l.ft, .035, -.02, .13); low(this.leg.r.ft, .035, -.02, .13); low(this.leg.l.ft, .035, -.02, -.04); low(this.leg.r.ft, .035, -.02, -.04);
    low(this.leg.l.kn, .055); low(this.leg.r.kn, .055); low(this.pel, .12); low(this.pel, .12, 0, -.03); low(this.spine, .13, .33); low(this.head, .11);
    this.tilt.position.y = -m + (air || 0) / s; this.root.updateMatrixWorld(true);
  }
  /* ── โหมดเกม: สั่งท่าสด ── */
  play(name, after) { const m = MOVES[name]; this.q = m.seq.map(([p, d], i) => ({ p: POSES[p], d, hit: i === m.hit })); this.from = this.cur.slice(); this.tq = 0; this.onHit = null; this.after = after || null; this.spin = m.spin ? 360 : 0; this.moveT = 0; this.moveD = m.seq.reduce((s, x) => s + x[1], 0); return this; }
  hitTime(name) { const m = MOVES[name]; let t = 0; for (let i = 0; i <= m.hit; i++) t += m.seq[i][1]; return t; }
  to(name, d) { this.q = [{ p: POSES[name], d: d || .2 }]; this.from = this.cur.slice(); this.tq = 0; this.spin = 0; this.after = null; this.pose = name; this.onHit = null; return this; }
  get busy() { return this.q.length > 0; }
  step(dt, rest) {
    if (this.q.length) {
      this.tq += dt; this.moveT = (this.moveT || 0) + dt;
      while (this.q.length && this.tq >= this.q[0].d) { const k = this.q.shift(); this.tq -= k.d; this.from = k.p.slice(); this.cur = k.p.slice(); if (k.hit && this.onHit) { const f = this.onHit; this.onHit = null; f(); } }
      if (this.q.length) mix(this.from, this.q[0].p, smooth(this.tq / this.q[0].d), this.cur);
      else { this.tq = 0; if (this.after) { const f = this.after; this.after = null; f(); } }
    } else if (rest) { const k = 1 - Math.exp(-dt * 10); mix(this.cur, POSES[rest], k, this.cur); }
    const vx = this.vx || 0, vz = this.vz || 0, sp = Math.hypot(vx, vz);
    this.x += vx * dt; this.z += vz * dt;
    let a = this.cur; this.gait = lerp(this.gait || 0, this.busy ? 0 : Math.min(1, sp / 2.4), 1 - Math.exp(-dt * 12));
    this.cycle += dt * (2.2 + sp * 1.15) * 2; this.breath = (this.breath || Math.random() * 6) + dt * 2.4;
    a = gait(a, this.cycle, this.gait * clamp(sp / 5, .45, 1), sp > 0 ? Math.cos(Math.atan2(vx, vz) - this.yaw * R) : 1, this._a);
    if (!this.gait || this.gait < .3) { a = a === this._a ? a : Object.assign(this._a, a); a[2] += Math.sin(this.breath) * 1.4; }
    const sy = this.spin && this.q.length ? smooth(this.moveT / this.moveD) * this.spin : 0;
    this.set(a, this.x, this.z, this.yaw + sy, this.air);
  }
  hand(k, v) { return (v || new T.Vector3()).set(0, -.06, 0).applyMatrix4(this.arm[k || 'R'].hand.matrixWorld); }
  toolHead(v) { return (v || new T.Vector3()).set(0, this.tool ? this.tool.userData.head : -.06, 0).applyMatrix4(this.tool ? this.tool.matrixWorld : this.arm.R.hand.matrixWorld); }
  headTop(v) { return (v || new T.Vector3()).set(0, .13, 0).applyMatrix4(this.head.matrixWorld); }
  foot(k, v) { return (v || new T.Vector3()).set(0, 0, .1).applyMatrix4(this.leg[k || 'r'].ft.matrixWorld); }
}
/* ก้าวเดิน/วิ่งทับลงบนท่าเดิม · dir 1 = เดินหน้า -1 = ถอย 0 = สไลด์ข้าง */
export function gait(a, c, amp, dir, out) {
  if (amp < .02) return a;
  for (let i = 0; i < N; i++) out[i] = a[i];
  const s = Math.sin(c), k = amp, d = Math.abs(dir) < .3 ? .25 : dir;
  out[15] = lerp(a[15], a[15] * .4 + s * 46 * d, k); out[19] = lerp(a[19], a[19] * .4 - s * 46 * d, k);
  out[18] = lerp(a[18], 16 + Math.max(0, Math.cos(c) * -62 + 22), k); out[22] = lerp(a[22], 16 + Math.max(0, Math.cos(c) * 62 + 22), k);
  if (Math.abs(dir) < .3) { out[16] = a[16] + (s * .5 + .5) * 18 * k; out[20] = a[20] + (.5 - s * .5) * 18 * k; }
  if (a[7] < 50 && a[11] < 50 && a[10] < 60) { out[7] = lerp(a[7], -s * 38, k); out[11] = lerp(a[11], s * 38, k); out[10] = lerp(a[10], 78, k); out[14] = lerp(a[14], 78, k); }
  out[2] = a[2] + 9 * k * Math.max(0, dir); out[4] = a[4] + s * 7 * k;
  return out;
}

function racket(kind) {
  const g = new T.Group(), add = (geo_, m, y) => { const x = new T.Mesh(geo_, m); x.position.y = y; x.castShadow = true; g.add(x); return x; };
  if (kind === 'tt') {
    const b = add(new T.CylinderGeometry(.085, .085, .012, 24), mat('#c5262c'), -.15); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, .92);
    add(new T.CylinderGeometry(.013, .015, .1, 10), mat('#a9743f'), -.05); g.userData.head = -.15; g.rotation.x = -.5; return g;
  }
  const L = kind === 'badminton' ? .36 : .32, r = kind === 'badminton' ? .115 : .145;
  add(new T.CylinderGeometry(.014, .016, .16, 10), mat('#20232c'), -.05);
  add(new T.CylinderGeometry(.007, .009, L, 8), mat('#dfe5ec', { roughness: .3 }), -.05 - L / 2);
  const ring = add(new T.TorusGeometry(r, .009, 8, 30), mat(kind === 'badminton' ? '#f2b705' : '#e8462f', { roughness: .3 }), -L - r - .04); ring.scale.y = 1.25; ring.rotation.y = Math.PI / 2;
  const net = add(new T.CircleGeometry(r, 26), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }), -L - r - .04); net.scale.y = 1.25; net.rotation.y = Math.PI / 2; net.castShadow = false;
  g.userData.head = -L - r - .04; g.rotation.x = -.35; return g;
}

/* ───────── ลูก ───────── */
export function makeBall(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const tex = () => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const sph = (r, o) => { const m = new T.Mesh(new T.SphereGeometry(r, 22, 16), new T.MeshStandardMaterial(Object.assign({ roughness: .5 }, o))); m.castShadow = true; m.userData.r = r; return m; };
  if (kind === 'football') { x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#17191f'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { x.beginPath(); for (let k = 0; k < 5; k++) x.lineTo(i * 43 + (j % 2) * 21 + 10 + Math.cos(k * 1.257) * 10, 22 + j * 42 + Math.sin(k * 1.257) * 11); x.fill(); } return sph(.115, { map: tex() }); }
  if (kind === 'basketball') { x.fillStyle = '#dd6b20'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#26140a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 64); x.lineTo(256, 64); [0, 64, 128, 192].forEach((p) => { x.moveTo(p, 0); x.lineTo(p, 128); }); x.stroke(); return sph(.122, { map: tex(), roughness: .8 }); }
  if (kind === 'volleyball') { ['#ffd21f', '#1f5fbf', '#ffffff'].forEach((f, i) => { x.fillStyle = f; for (let j = 0; j < 3; j++) x.fillRect((i + j * 3) * 28.5, 0, 28.5, 128); }); return sph(.115, { map: tex() }); }
  if (kind === 'tennis') return sph(.055, { color: '#d9f22e', emissive: '#5c6a00', emissiveIntensity: .5 });
  if (kind === 'tt') return sph(.03, { color: '#ffffff', emissive: '#777777', emissiveIntensity: .5 });
  const g = new T.Group(), cork = new T.Mesh(new T.SphereGeometry(.03, 12, 10), mat('#f1e2c4')), sk = new T.Mesh(new T.CylinderGeometry(.075, .028, .12, 16, 1, true), new T.MeshStandardMaterial({ color: '#ffffff', side: T.DoubleSide, emissive: '#666666', emissiveIntensity: .5 }));
  sk.position.y = .075; g.add(cork, sk); g.userData.r = .04; g.userData.shuttle = true; cork.castShadow = sk.castShadow = true; return g;
}

/* ───────── สนาม ───────── */
export const COURTS = {
  football: { bg: '#0c1c2c', cam: [[0, 9, 20], [0, .5, -4]], ball: 'football' },
  basketball: { bg: '#1c1420', cam: [[9, 5, 0], [0, 1.4, 9]], ball: 'basketball' },
  volleyball: { bg: '#10202c', cam: [[13, 6, 8], [0, 1.2, 0]], ball: 'volleyball' },
  badminton: { bg: '#0d1f1c', cam: [[7, 4.6, 8.5], [0, .9, 0]], ball: 'shuttle' },
  tennis: { bg: '#0f1d33', cam: [[9, 7, 16], [0, .6, 0]], ball: 'tennis' },
  'table-tennis': { bg: '#14142a', cam: [[3.2, 2.5, 2.6], [0, .85, 0]], ball: 'tt' },
  'muay-thai': { bg: '#210f14', cam: [[0, 1.9, 5], [0, 1.05, 0]] },
  boxing: { bg: '#0e1526', cam: [[0, 1.9, 5], [0, 1.05, 0]] },
  taekwondo: { bg: '#101a30', cam: [[0, 1.7, 5.2], [0, 1, 0]] },
  judo: { bg: '#151a24', cam: [[0, 2, 5], [0, .9, 0]] },
  bjj: { bg: '#0f1420', cam: [[0, 2.2, 4.6], [0, .6, 0]] }
};
const lineMat = new T.MeshBasicMaterial({ color: '#ffffff', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function lines(y, w, list, color) {
  const gs = [];
  const rect = (x0, z0, x1, z1) => { const g = new T.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); gs.push(g); };
  list.forEach((l) => {
    if (l[0] === 'arc') { const g = new T.RingGeometry(l[3] - w / 2, l[3] + w / 2, 64, 1, l[4] || 0, l[5] || Math.PI * 2); g.rotateX(-Math.PI / 2); g.translate(l[1], y, l[2]); gs.push(g); }
    else if (l[0] === 'box') { const [, a, b, c, d] = l; rect(a - w / 2, b - w / 2, c + w / 2, b + w / 2); rect(a - w / 2, d - w / 2, c + w / 2, d + w / 2); rect(a - w / 2, b, a + w / 2, d); rect(c - w / 2, b, c + w / 2, d); }
    else { const [a, b, c, d] = l; if (Math.abs(a - c) < 1e-6) rect(a - w / 2, b, a + w / 2, d); else rect(a, b - w / 2, c, b + w / 2); }
  });
  const m = new T.Mesh(mergeGeometries(gs), color ? new T.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : lineMat);
  return m;
}
function plane(w, d, color, y, o) { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat(color, Object.assign({ roughness: .95 }, o))); m.rotation.x = -Math.PI / 2; m.position.y = y || 0; m.receiveShadow = true; return m; }
function netMesh(w, h, y, cell, o) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.strokeStyle = 'rgba(245,247,250,.8)'; x.lineWidth = 2.4; x.strokeRect(0, 0, 32, 32);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / cell, h / cell);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: (o && o.op) || .75 })); m.position.y = y + h / 2; return m;
}
const boxM = (w, h, d, c, x, y, z, o) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
const post = (x, z, h, c, r) => { const m = new T.Mesh(new T.CylinderGeometry(r || .05, r || .05, h, 12), mat(c || '#e8ebf0')); m.position.set(x, h / 2, z); m.castShadow = true; return m; };
function crowd(g, W, D, rows, y0) {
  const cols = ['#d94b45', '#e9e6dd', '#2f6fb7', '#e0a83a', '#3b4258', '#7a879c', '#31855a'], pts = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * .55, ex = W / 2 + r * .85, ez = D / 2 + r * .85;
    for (let x = -ex; x < ex; x += .72) { if (rnd() < .86) pts.push([x, y, -ez]); if (rnd() < .86) pts.push([x, y, ez]); }
    for (let z = -ez; z < ez; z += .72) { if (rnd() < .86) pts.push([-ex, y, z]); if (rnd() < .86) pts.push([ex, y, z]); }
  }
  const body = new T.InstancedMesh(new T.CapsuleGeometry(.19, .32, 2, 6), new T.MeshLambertMaterial(), pts.length), hd = new T.InstancedMesh(new T.SphereGeometry(.13, 7, 6), new T.MeshLambertMaterial(), pts.length);
  const m = new T.Matrix4(), c = new T.Color(), dim = new T.Color('#4a5570');
  pts.forEach((p, i) => { const j = rnd() * .14; m.makeTranslation(p[0] + j, p[1] + j, p[2]); body.setMatrixAt(i, m); body.setColorAt(i, c.set(cols[(rnd() * cols.length) | 0]).lerp(dim, .45).multiplyScalar(.3)); m.makeTranslation(p[0] + j, p[1] + j + .43, p[2]); hd.setMatrixAt(i, m); hd.setColorAt(i, c.set(SKINS[(rnd() * 5) | 0]).multiplyScalar(.3)); });
  g.add(body, hd); g.userData.crowd = [body, hd];
  for (let r = 0; r < rows; r++) { const y = y0 + r * .55 - .42, ex = W / 2 + r * .85, ez = D / 2 + r * .85; [[ex * 2 + .85, .5, .85, 0, -ez], [ex * 2 + .85, .5, .85, 0, ez], [.85, .5, ez * 2 + .85, -ex, 0], [.85, .5, ez * 2 + .85, ex, 0]].forEach((b) => { const s = new T.Mesh(new T.BoxGeometry(b[0], b[1], b[2]), mat('#1a2233')); s.position.set(b[3], y, b[4]); g.add(s); }); }
}
function boards(g, W, D, cs) { [[W, 0, -D / 2], [W, 0, D / 2], [D, 1, -W / 2], [D, 1, W / 2]].forEach(([len, side, p]) => { const n = Math.max(3, Math.round(len / 5)); for (let i = 0; i < n; i++) { const m = boxM(len / n - .06, .75, .1, cs[i % cs.length], 0, .375, 0, { roughness: .6 }); const o = -len / 2 + (i + .5) * len / n; if (side) { m.rotation.y = Math.PI / 2; m.position.set(p, .375, o); } else m.position.set(o, .375, p); g.add(m); } }); }

export function buildCourt(kind) {
  const g = new T.Group(); g.name = kind; const A = (...m) => g.add(...m); const PI = Math.PI;
  if (kind === 'football') {
    for (let i = 0; i < 12; i++) { const s = plane(72, 113 / 12, i % 2 ? '#2b7a3d' : '#256d36'); s.position.z = -113 / 2 + (i + .5) * 113 / 12; A(s); }
    A(lines(.012, .13, [['box', -34, -52.5, 34, 52.5], [-34, 0, 34, 0], ['arc', 0, 0, 9.15], ...[1, -1].flatMap((s) => [['box', -20.16, Math.min(s * 52.5, s * 36), 20.16, Math.max(s * 52.5, s * 36)], ['box', -9.16, Math.min(s * 52.5, s * 47), 9.16, Math.max(s * 52.5, s * 47)], ['arc', 0, s * 41.5, .16], ['arc', 0, s * 41.5, 9.15, s > 0 ? PI / 2 - .925 : -PI / 2 - .925, 1.85]])]));
    [1, -1].forEach((s) => { const z = s * 52.5; A(post(-3.66, z, 2.44, '#ffffff', .06), post(3.66, z, 2.44, '#ffffff', .06)); A(boxM(7.44, .12, .12, '#ffffff', 0, 2.44, z)); const b = netMesh(7.32, 2.44, 0, .16); b.position.z = z + s * 1.6; A(b); [-3.66, 3.66].forEach((x) => { const n = netMesh(1.6, 2.44, 0, .16); n.rotation.y = PI / 2; n.position.set(x, 1.22, z + s * .8); A(n); }); const t = netMesh(7.32, 1.6, 0, .16); t.rotation.x = PI / 2; t.position.set(0, 2.44, z + s * .8); A(t); });
    [[-34, -52.5], [34, -52.5], [-34, 52.5], [34, 52.5]].forEach(([x, z]) => { A(post(x, z, 1.5, '#ffd21f', .025)); const f = boxM(.36, .26, .02, '#e5383b', x + .19, 1.36, z); A(f); });
    boards(g, 76, 116, ['#123a6b', '#e5383b', '#f4f1e8', '#ffd21f']); crowd(g, 82, 122, 7, 1.2);
  } else if (kind === 'basketball') {
    A(plane(22, 35, '#24476e')); A(plane(15, 28, '#d9a066', .004, { roughness: .75 })); [1, -1].forEach((s) => { const k = plane(4.9, 5.8, '#b8402f', .007, { roughness: .75 }); k.position.z = s * 11.1; A(k); }); { const c = new T.Mesh(new T.CircleGeometry(1.8, 40), mat('#b8402f', { roughness: .75 })); c.rotation.x = -PI / 2; c.position.y = .007; c.receiveShadow = true; A(c); }
    const th = Math.asin(6.6 / 6.75);
    A(lines(.012, .06, [['box', -7.5, -14, 7.5, 14], [-7.5, 0, 7.5, 0], ['arc', 0, 0, 1.8], ...[1, -1].flatMap((s) => [['box', -2.45, Math.min(s * 14, s * 8.2), 2.45, Math.max(s * 14, s * 8.2)], ['arc', 0, s * 8.2, 1.8], ['arc', 0, s * 12.425, 6.75, s > 0 ? PI / 2 - th : -PI / 2 - th, th * 2], [-6.6, Math.min(s * 14, s * 11), -6.6, Math.max(s * 14, s * 11)], [6.6, Math.min(s * 14, s * 11), 6.6, Math.max(s * 14, s * 11)]])]));
    [1, -1].forEach((s) => {
      const bz = s * 12.8, hz = s * 12.425; const b = boxM(1.8, 1.05, .05, '#ffffff', 0, 3.43, bz, { transparent: true, opacity: .55, roughness: .1 }); b.castShadow = false; A(b);
      const fr = (x0, y0, x1, y1, w, c) => { A(boxM(Math.abs(x1 - x0) || w, Math.abs(y1 - y0) || w, .02, c, (x0 + x1) / 2, (y0 + y1) / 2, bz - s * .035)); };
      [[-.9, 2.92, .9, 2.92], [-.9, 3.95, .9, 3.95], [-.9, 2.92, -.9, 3.95], [.9, 2.92, .9, 3.95]].forEach((q) => fr(...q, .05, '#ffffff')); [[-.3, 3.08, .3, 3.08], [-.3, 3.53, .3, 3.53], [-.3, 3.08, -.3, 3.53], [.3, 3.08, .3, 3.53]].forEach((q) => fr(...q, .04, '#e5383b'));
      const rim = new T.Mesh(new T.TorusGeometry(.225, .018, 10, 28), mat('#f0562b', { roughness: .4 })); rim.rotation.x = PI / 2; rim.position.set(0, 3.05, hz); rim.castShadow = true; A(rim);
      const n = netMesh(1.3, .42, 0, .1); n.geometry.dispose(); n.geometry = new T.CylinderGeometry(.22, .13, .42, 18, 1, true); n.position.set(0, 2.83, hz); A(n);
      const arm = boxM(.14, .14, 1.9, '#1d2740', 0, 3.2, bz + s * 1); A(arm, boxM(.3, 3.3, .3, '#1d2740', 0, 1.65, bz + s * 1.95), boxM(1.1, .4, 1.4, '#e5383b', 0, .2, bz + s * 2.1));
    });
    boards(g, 21, 35, ['#1f3f66', '#f4f1e8', '#e5383b']); crowd(g, 24.5, 39, 7, 1.1);
  } else if (kind === 'volleyball') {
    A(plane(19, 30, '#2f7f78')); A(plane(9, 18, '#e2813c', .004)); A(lines(.012, .06, [['box', -4.5, -9, 4.5, 9], [-4.5, 0, 4.5, 0], [-4.5, 3, 4.5, 3], [-4.5, -3, 4.5, -3]]));
    A(post(-5.2, 0, 2.55, '#24344f', .06), post(5.2, 0, 2.55, '#24344f', .06)); A(netMesh(9.6, 1, 1.43, .12)); A(boxM(9.8, .07, .02, '#ffffff', 0, 2.41, 0), boxM(9.8, .05, .02, '#ffffff', 0, 1.45, 0)); [-4.5, 4.5].forEach((x) => { for (let i = 0; i < 6; i++) A(boxM(.025, .3, .025, i % 2 ? '#ffffff' : '#e5383b', x, 1.6 + i * .3, 0)); });
    boards(g, 20, 31, ['#17324f', '#ffd21f', '#e5383b']); crowd(g, 23, 35, 7, 1.1);
  } else if (kind === 'badminton') {
    A(plane(18, 24, '#6b4a34')); A(plane(8.6, 16, '#1f8a5f', .004)); A(lines(.012, .045, [['box', -3.05, -6.7, 3.05, 6.7], [-2.59, -6.7, -2.59, 6.7], [2.59, -6.7, 2.59, 6.7], [-3.05, 1.98, 3.05, 1.98], [-3.05, -1.98, 3.05, -1.98], [-3.05, 5.94, 3.05, 5.94], [-3.05, -5.94, 3.05, -5.94], [0, 1.98, 0, 6.7], [0, -6.7, 0, -1.98]]));
    A(post(-3.1, 0, 1.55, '#20293a', .04), post(3.1, 0, 1.55, '#20293a', .04)); A(netMesh(6.1, .76, .78, .06, { op: .8 }), boxM(6.1, .06, .02, '#ffffff', 0, 1.53, 0));
    boards(g, 16.5, 23, ['#17324f', '#f4f1e8', '#e5383b']); crowd(g, 20, 27, 6, 1.1);
  } else if (kind === 'tennis') {
    A(plane(24, 42, '#24734f')); A(plane(10.97, 23.77, '#2b62ad', .004)); A(lines(.012, .06, [['box', -5.485, -11.885, 5.485, 11.885], [-4.115, -11.885, -4.115, 11.885], [4.115, -11.885, 4.115, 11.885], [-4.115, 6.4, 4.115, 6.4], [-4.115, -6.4, 4.115, -6.4], [0, -6.4, 0, 6.4], [0, 11.6, 0, 11.885], [0, -11.885, 0, -11.6]]));
    A(post(-6.4, 0, 1.07, '#1a2233', .05), post(6.4, 0, 1.07, '#1a2233', .05)); A(netMesh(12.8, .92, 0, .09), boxM(12.8, .08, .03, '#ffffff', 0, .93, 0), boxM(.06, .9, .03, '#ffffff', 0, .45, 0));
    boards(g, 23, 41, ['#123a6b', '#f4f1e8', '#1f6b45']); crowd(g, 26, 45, 7, 1.1);
  } else if (kind === 'table-tennis') {
    A(plane(16, 18, '#7a2430')); A(boxM(1.525, .05, 2.74, '#1d5fa8', 0, .735, 0, { roughness: .4 })); A(lines(.7625, .02, [['box', -.7525, -1.36, .7525, 1.36], [0, -1.36, 0, 1.36]]));
    A(netMesh(1.83, .1525, .76, .025, { op: .8 }), boxM(1.83, .016, .012, '#ffffff', 0, .912, 0), boxM(.03, .17, .03, '#20293a', -.92, .84, 0), boxM(.03, .17, .03, '#20293a', .92, .84, 0)); [[-.6, -1.1], [.6, -1.1], [-.6, 1.1], [.6, 1.1]].forEach(([x, z]) => A(boxM(.06, .71, .06, '#20293a', x, .355, z)));
    boards(g, 9, 13, ['#22315a', '#f4f1e8', '#e5383b']); crowd(g, 14, 18, 6, 1.1);
  } else if (kind === 'boxing' || kind === 'muay-thai') {
    const thai = kind === 'muay-thai'; A(plane(30, 30, '#161b29', -1.02)); A(boxM(7.4, 1, 7.4, thai ? '#8d1f2a' : '#1d3f7a', 0, -.505, 0)); A(plane(7.4, 7.4, thai ? '#c9d3da' : '#8fb3d6', 0)); { const c = new T.Mesh(new T.RingGeometry(1.05, 1.35, 48), mat(thai ? '#a92733' : '#1d3f7a')); c.rotation.x = -PI / 2; c.position.y = .006; c.receiveShadow = true; A(c); }
    [[-3.05, -3.05, '#d62f36'], [3.05, 3.05, '#2563c9'], [-3.05, 3.05, '#f2f2f0'], [3.05, -3.05, '#f2f2f0']].forEach(([x, z, c]) => { A(post(x, z, 1.5, '#20263a', .06)); const pad = boxM(.26, 1.15, .26, c, x * .955, .85, z * .955); pad.rotation.y = PI / 4; A(pad); });
    const rc = ['#d62f36', '#f2f2f0', '#2563c9', '#f2f2f0']; [.42, .74, 1.06, 1.38].forEach((y, i) => [[0, -3.05, 0], [0, 3.05, 0], [-3.05, 0, 1], [3.05, 0, 1]].forEach(([x, z, r]) => { const m = new T.Mesh(new T.CylinderGeometry(.022, .022, 6.1, 8), mat(rc[i])); m.rotation.z = PI / 2; if (r) m.rotation.set(PI / 2, 0, 0); m.position.set(x, y, z); if (z === 3.05) m.name = 'nearRope'; A(m); }));
    crowd(g, 11, 11, 9, -.3);
  } else {
    const c = { taekwondo: ['#2b5fae', '#c8353b'], judo: ['#e7c65a', '#c0392f'], bjj: ['#3a4a63', '#25324a'] }[kind];
    A(plane(18, 18, '#20293b', -.01)); const n = kind === 'judo' ? 14 : 12, gs = [[], []];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i - n / 2 + .5, z = j - n / 2 + .5, inn = kind === 'taekwondo' ? Math.abs(x) + Math.abs(z) < 5.7 && Math.abs(x) < 4 && Math.abs(z) < 4 : Math.max(Math.abs(x), Math.abs(z)) < 4; const p = new T.PlaneGeometry(.985, .985); p.rotateX(-PI / 2); p.translate(x, .003, z); gs[inn ? 0 : 1].push(p); }
    gs.forEach((a, i) => { const m = new T.Mesh(mergeGeometries(a), mat(c[i], { roughness: .9 })); m.receiveShadow = true; A(m); });
    boards(g, 17, 17, ['#17324f', '#f4f1e8', '#e5383b', '#17324f']); crowd(g, 20, 20, 7, 1.1);
  }
  return g;
}

/* ───────── ป้าย/โซน/ลูกศรในฉาก ───────── */
export function label3d(text, o) {
  o = Object.assign({ size: .34, color: '#101a2e', bg: '#ffd21f' }, o);
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = '700 60px "IBM Plex Sans Thai","Sarabun",system-ui,sans-serif'; x.font = F;
  const w = Math.ceil(x.measureText(text).width) + 56, h = 108; c.width = w; c.height = h; x.font = F; x.fillStyle = o.bg; x.fillRect(0, 0, w, h); x.fillStyle = o.color; x.textBaseline = 'middle'; x.fillText(text, 28, h / 2 + 3);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })); s.scale.set(o.size * w / h, o.size, 1); s.renderOrder = 20; return s;
}
export function zone3d(x0, z0, x1, z1, color, op) { const m = new T.Mesh(new T.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), new T.MeshBasicMaterial({ color, transparent: true, opacity: op || .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .02, (z0 + z1) / 2); return m; }
export function ring3d(x, z, r, color) { const m = new T.Mesh(new T.RingGeometry(r * .8, r, 40), new T.MeshBasicMaterial({ color, transparent: true, opacity: .95, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .025, z); return m; }
/** เส้นทาง: จุด [x,y,z] หลายจุด + หัวลูกศร */
export function path3d(pts, color, w) {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color, toneMapped: false }), v = pts.map((p) => new T.Vector3(...p)), cv = v.length > 2 ? new T.CatmullRomCurve3(v) : new T.LineCurve3(v[0], v[1]);
  g.add(new T.Mesh(new T.TubeGeometry(cv, 32, w || .035, 8), m)); const h = new T.Mesh(new T.ConeGeometry((w || .035) * 3.6, (w || .035) * 9, 14), m); h.position.copy(v[v.length - 1]); h.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), cv.getTangent(1)); g.add(h); return g;
}

/* ───────── เวที: renderer เดียว ใช้ซ้ำทุกคลิป/เกม ───────── */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = .98;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(42, 1.6, .05, 260); this.pos = new T.Vector3(0, 3, 8); this.look = new T.Vector3(0, 1, 0); this.shake = 0;
    this.scene.add(new T.HemisphereLight('#dfeaff', '#5a4a3a', 1.55));
    const s = this.sun = new T.DirectionalLight('#fff3dd', 2.5); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .03; this.scene.add(s, s.target);
    const rim = new T.DirectionalLight('#9cc4ff', 1.1); rim.position.set(-6, 7, -9); this.scene.add(rim);
    this.world = new T.Group(); this.scene.add(this.world); this.courts = {}; this.fov = 42; this.ok = true;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; }); canvas.addEventListener('webglcontextrestored', () => { this.ok = true; });
  }
  court(kind) { this.fov = 42;
    if (this.kind === kind) return; if (this.kind) this.scene.remove(this.courts[this.kind]);
    this.kind = kind; const c = this.courts[kind] || (this.courts[kind] = buildCourt(kind)); this.scene.add(c);
    const bg = COURTS[kind].bg; this.scene.background = new T.Color(bg); this.scene.fog = new T.Fog(bg, kind === 'football' ? 70 : 26, kind === 'football' ? 190 : 62);
  }
  clear() { this.world.traverse((o) => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); this.world.clear(); }
  size() {
    const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 360, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.w === w && this.h === h && this.dpr === dpr) return; this.w = w; this.h = h; this.dpr = dpr;
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h;
  }
  /** จอแคบกว่า 1.5:1 ขยายมุมกล้องแนวตั้งให้เห็นความกว้างเท่าเดิม (ไม่เกิน 78°) */
  draw() {
    if (!this.ok) return; this.size(); const a = this.cam.aspect;
    this.cam.fov = Math.min(78, 2 * Math.atan(Math.tan(this.fov * R / 2) * Math.max(1, 1.5 / a)) / R); this.cam.updateProjectionMatrix();
    const nr = this.courts[this.kind]; if (nr) nr.children.forEach((c) => { if (c.name === 'nearRope') c.visible = this.pos.z < 2.9; });
    this.cam.position.copy(this.pos); if (this.shake > .001) { this.cam.position.x += (Math.random() - .5) * this.shake; this.cam.position.y += (Math.random() - .5) * this.shake; this.shake *= .86; }
    this.cam.lookAt(this.look); const L = this.look, rg = clamp(this.pos.distanceTo(L) * .9, 4, 24), sc = this.sun.shadow.camera;
    this.sun.target.position.copy(L); this.sun.position.set(L.x + 5, L.y + 13, L.z + 7); if (sc.right !== rg) { sc.left = sc.bottom = -rg; sc.right = sc.top = rg; sc.far = 40; sc.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld(); const v = this._f || (this._f = new T.Vector3()), ty = Math.tan(this.cam.fov * R / 2);
    this.world.traverse((o) => { // ป้ายชื่อเลื่อนเข้าจอเองเมื่อชิดขอบ
      if (!o.isSprite || !o.visible) return; o.getWorldPosition(v).applyMatrix4(this.cam.matrixWorldInverse); if (v.z > -.1) return;
      const h = -v.z * ty * .97, w = -v.z * ty * a * .98, sy = o.scale.y, sx = o.scale.x, dy = Math.min(0, h - sy / 2 - v.y), dx = clamp(0, -w + sx / 2 - v.x, w - sx / 2 - v.x); o.center.set(.5 - dx / sx, .5 - dy / sy);
    });
    this.r.render(this.scene, this.cam);
  }
  aim(p, l, k) { if (k == null || k >= 1) { this.pos.set(...p); this.look.set(...l); } else { this.pos.lerp(this._p ? this._p.set(...p) : (this._p = new T.Vector3(...p)), k); this.look.lerp(this._l ? this._l.set(...l) : (this._l = new T.Vector3(...l)), k); } }
  /** จุดบนจอ (พิกเซล CSS) → จุดบนระนาบ z คงที่ หรือ y คงที่ */
  pick(cx, cy, axis, val) {
    const b = this.canvas.getBoundingClientRect(), v = new T.Vector3((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2, .5).unproject(this.cam).sub(this.cam.position), k = (val - this.cam.position[axis]) / v[axis];
    return k > 0 ? this.cam.position.clone().addScaledVector(v, k) : null;
  }
  screen(v) { const p = v.clone().project(this.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h, p.z]; }
}

/* เครื่องแต่งกายตามกีฬา: a = เรา/แดง, b = คู่แข่ง/น้ำเงิน */
export function kitOf(sport, side, i) {
  i = i || 0; const red = side === 'a', S = { skin: SKINS[(i * 2 + (red ? 0 : 1)) % 5], hair: HAIRS[(i + (red ? 0 : 2)) % 5], pony: (i + (red ? 0 : 1)) % 3 === 2 };
  const K = {
    football: { kit: red ? '#e5383b' : '#f3f1ea', shorts: red ? '#ffffff' : '#1f3f8f', sock: red ? '#e5383b' : '#f3f1ea', shoe: '#16181f', trim: red ? '#ffffff' : '#1f3f8f' },
    basketball: { kit: red ? '#f3f1ea' : '#1f3f8f', shorts: red ? '#f3f1ea' : '#1f3f8f', shoe: red ? '#e5383b' : '#f3f1ea', trim: red ? '#e5383b' : '#ffd21f' },
    volleyball: { kit: red ? '#e5383b' : '#1f3f8f', shorts: '#171b28', shoe: '#f3f1ea', trim: red ? '#ffffff' : '#ffd21f' },
    badminton: { kit: red ? '#e5383b' : '#2a6fd6', shorts: '#171b28', shoe: '#f3f1ea', tool: 'badminton' },
    tennis: { kit: red ? '#f4f2ec' : '#f0562b', shorts: red ? '#1f3f8f' : '#171b28', shoe: '#f3f1ea', tool: 'tennis', band: red ? '#e5383b' : '#ffffff' },
    'table-tennis': { kit: red ? '#e5383b' : '#1f7a55', shorts: '#171b28', shoe: '#f3f1ea', tool: 'tt' },
    'muay-thai': { bare: 1, kit: '#fff', shorts: red ? '#d62f36' : '#2563c9', gloves: red ? '#d62f36' : '#2563c9', band: '#f2b705' },
    boxing: { bare: 1, kit: '#fff', shorts: red ? '#d62f36' : '#2563c9', gloves: red ? '#d62f36' : '#2563c9', shoe: '#16181f' },
    taekwondo: { gi: 1, kit: '#f4f3ee', lapel: '#16181f', belt: '#16181f', vest: red ? '#d62f36' : '#2563c9', helmet: red ? '#d62f36' : '#2563c9' },
    judo: { gi: 1, kit: red ? '#f4f3ee' : '#2a57b8', lapel: red ? '#dedbd0' : '#234a9d', belt: '#16181f' },
    bjj: { gi: 1, kit: red ? '#f4f3ee' : '#23262f', lapel: red ? '#dedbd0' : '#3b4050', belt: red ? '#2563c9' : '#7a3fb0' }
  }[sport];
  return Object.assign(S, K);
}
export const REF = { kit: '#16181f', shorts: '#16181f', pants: 1, shoe: '#16181f', trim: '#ffd21f', skin: SKINS[1], hair: HAIRS[0] };
