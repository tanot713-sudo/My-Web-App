/* sport-clips-fight.js — บทคลิปสอนกีฬาต่อสู้ (มวยไทย เทควันโด มวยสากล ยูโด BJJ) · โครงเดียวกับ sport-clips-ball.js
   ยืนชก: สองคนอยู่บนแกน x กล้องด้านหน้า · จับ/ทุ่ม/พื้น: ใช้ตาราง GRIPS (คนทำ + คนถูกทำ) บนแกน z กล้องด้านข้าง */
import { Y, RED, BLUE, GREEN } from './sport-clip.js';

const R = { bg: RED, color: '#ffffff' };
const CAM = [[0, 1.55, 3.7], [0, 1.02, 0]];
const pair = (c, t0, t1, gap, pose) => { const p = pose || (c.sport === 'muay-thai' ? 'guardThai' : c.sport === 'taekwondo' ? 'stance' : 'guard'); return [c.man('a', -gap / 2, 0, 90, p).vis(t0, t1), c.man('b', gap / 2, 0, -90, p).vis(t0, t1)]; };
/** a ออกท่า mv ใส่ d ที่เวลา t */
const strike = (c, a, d, t, mv, react) => { a.hit(t, mv); if (react !== 0) d.hit(t + .02, react || 'hurt'); if (react !== 0) c.sound(t, /jab|cross|hook|upper/.test(mv) ? 'punch' : 'kickhit'); };
/** คลิปท่า: สองคน ทำท่าซ้ำสองครั้ง */
const tech = (c, d, mv, gap, react, th, en, lab, cam) => { const t = c.beat(d, th, en), [a, b] = pair(c, t, t + d, gap); strike(c, a, b, t + 1.4, mv, react); strike(c, a, b, t + 3.1, mv, react); c.text(t, t + d, [-gap / 2, 2.12, 0], lab, { size: .2 }); const k = cam || CAM; c.cam(t, k[0], k[1]); return [t, a, b]; };

export const muaythai = [
  function (c) {
    let t = c.beat(5.6, 'ศาสตร์แห่งแขนขาทั้งแปด: สองหมัด สองศอก สองเข่า สองแข้ง', 'The art of eight limbs: fists, elbows, knees, shins'); const a = c.man('a', 0, 0, 20, 'guardThai'); [['cross', ['หมัด', 'Fists']], ['elbow', ['ศอก', 'Elbows']], ['knee', ['เข่า', 'Knees']], ['round', ['แข้ง', 'Shins']]].forEach((m, i) => { a.hit(t + .8 + i * 1.3, m[0]); c.text(t + .45 + i * 1.3, t + 1.6 + i * 1.3, [.95, 1.75, 0], m[1], { size: .24 }); c.sound(t + .8 + i * 1.3, 'whoosh'); }); c.cam(t, [.3, 1.45, 3.5], [.15, 1.05, 0]);
    t = c.beat(4.4, 'ชก 5 ยก ยกละ 3 นาที พัก 2 นาที', 'Five 3-minute rounds, 2-minute breaks'); a.vis(0, t); let [p, q] = pair(c, t, t + 4.4, 1.15); strike(c, p, q, t + 1.2, 'jab'); strike(c, q, p, t + 2.2, 'low'); strike(c, p, q, t + 3.2, 'round', 'hurtBody'); c.text(t, t + 4.4, [0, 2.2, 0], '5 × 3:00', { size: .28 }); c.cam(t, [2.6, 2.1, 4.6], [0, .95, 0]);
    t = c.beat(5, 'ชนะได้ด้วยน็อก กรรมการยุติ หรือคะแนน', 'Win by knockout, stoppage or points'); [p, q] = pair(c, t, 99, 1.15); p.hit(t + 1.2, 'head'); q.pose(t + 1.22, 'hurt', .12).pose(t + 1.4, 'down', .55); c.sound(t + 1.2, 'kickhit').sound(t + 1.8, 'thud'); p.pose(t + 2.4, 'cheer', .4); const r = c.ref(.4, -1.5, 30).vis(t, 99); r.go(t + 1.8, .9, -.75, .8, 20).pose(t + 2.7, 'pointUp', .3);
  },
  function (c) {
    let t = c.beat(4.8, 'อาวุธที่หนัก เข้าเป้า และทำให้เสียหลัก ได้คะแนนมาก', 'Clean, heavy shots that move them score most'); let [a, b] = pair(c, t, t + 4.8, 1.15); strike(c, a, b, t + 1.4, 'round', 'hurtBody'); b.go(t + 1.42, .95, 0, .3, 'keep'); c.text(t + 1.5, t + 4.8, [.8, 2.1, 0], ['ได้คะแนน', 'Scores'], { size: .22, bg: GREEN }); c.cam(t, ...CAM);
    t = c.beat(4.8, 'แข้งและเข่ามีน้ำหนักกว่าหมัดเบาๆ', 'Kicks and knees outweigh light punches'); [a, b] = pair(c, t, t + 4.8, .95); strike(c, a, b, t + 1.1, 'jab', 0); b.pose(t + .9, 'cover', .15); c.text(t + 1.1, t + 2.2, [.5, 2.1, 0], '+', { size: .2 }); b.pose(t + 1.6, 'guardThai', .2); strike(c, a, b, t + 3, 'knee', 'hurtBody'); a.go(t + 2.5, -.28, 0, .4, 90); c.text(t + 3, t + 4.8, [.5, 2.1, 0], '+++', { size: .28, bg: GREEN });
    t = c.beat(4.4, 'โดนการ์ดหรือบังไว้ได้ แทบไม่ได้คะแนน', 'Blocked shots barely count'); [a, b] = pair(c, t, t + 4.4, 1.15); b.pose(t + .9, 'cover', .2); strike(c, a, b, t + 1.4, 'round', 0); c.sound(t + 1.4, 'block'); c.text(t + 1.4, t + 4.4, [.6, 2.1, 0], ['บังได้', 'Blocked'], { size: .22, bg: '#16243f', color: '#fff' });
    t = c.beat(5, 'ห้ามกัด โขก ตีเป้า หรือชกคนที่ล้ม', 'No biting, butting, low blows or hitting a downed fighter'); [a, b] = pair(c, t, 99, 1.2); b.pose(t + .1, 'down', .3); a.go(t + .6, -.1, 0, .6, 90).pose(t + 1.2, 'cross', .2).pose(t + 1.9, 'guardThai', .3); const r = c.ref(-.1, -1.3, 0).vis(t, 99); r.go(t + 1, .1, -.6, .5, 10).pose(t + 1.5, 'out', .3); c.text(t + 1.5, 99, [.2, 2.15, 0], ['ฟาวล์', 'Foul'], Object.assign({ size: .26 }, R)); c.whistle(t + 1.5);
  },
  function (c) {
    tech(c, 4.6, 'cross', .95, 'hurt', 'หมัด: ใช้เปิดเกมและวัดระยะ', 'Punch: opens the attack, finds the range', ['หมัดตรง', 'Straight punch']);
    tech(c, 4.6, 'elbow', .68, 'hurt', 'ศอก: ระยะประชิด คมที่สุด', 'Elbow: very close and sharp', ['ศอกตี', 'Elbow'], [[.3, 1.6, 2.7], [0, 1.2, 0]]);
    tech(c, 4.6, 'knee', .66, 'hurtBody', 'เข่า: ดึงคอลงมา แล้วดันสะโพกส่งเข่า', 'Knee: pull the head down, drive the hips', ['เข่าตรง', 'Straight knee'], [[.3, 1.4, 2.9], [0, 1.05, 0]]);
    tech(c, 4.6, 'round', 1.12, 'hurtBody', 'เตะ: หมุนสะโพก ใช้หน้าแข้งเป็นจุดกระทบ', 'Kick: turn the hip and land with the shin', ['เตะลำตัว', 'Body kick']);
    tech(c, 4.6, 'teep', 1.35, 'hurtBody', 'ถีบ: ดันออก รักษาระยะ', 'Teep: push away and keep distance', ['ถีบ', 'Teep']);
  },
  function (c) {
    let t = c.beat(4.8, 'คุมคอด้วยสองมือ ศอกหนีบชิด', 'Both hands behind the neck, elbows tight'); const a = c.man('a', -.3, 0, 90, 'clinch'), b = c.man('b', .3, 0, -90, 'clinch'); b.pose(t + .8, 'offBal', .5); c.cam(t, [.8, 1.6, 2.5], [0, 1.2, 0]);
    t = c.beat(4.8, 'ดึงให้เสียหลัก แล้วแทงเข่า', 'Break the balance, then knee'); [1.2, 2.6, 3.8].forEach((k, i) => { a.hit(t + k, 'knee').pose(t + k + .35, 'clinch', .25); b.pose(t + k, 'hurtBody', .1).pose(t + k + .35, 'offBal', .3); c.sound(t + k, 'kickhit'); void i; });
    t = c.beat(4.6, 'เหวี่ยงให้ล้มได้ แต่ห้ามทุ่มแบบยูโด', 'Off-balance sweeps are fine, judo throws are not'); a.pose(t, 'clinch', .2).face(t + 1, 40, .5); b.pose(t + 1.1, 'fallSide', .6).go(t + 1.1, .75, .5, .6, 'keep'); c.sound(t + 1.7, 'thud'); c.cam(t, [1.4, 1.9, 3.8], [.2, .8, 0], .6);
    t = c.beat(4.4, 'นิ่งเมื่อไร กรรมการจับแยก', 'No action? The referee splits you'); a.vis(0, t); b.vis(0, t); const p = c.man('a', -.3, 0, 90, 'clinch').vis(t, 99), q = c.man('b', .3, 0, -90, 'clinch').vis(t, 99), r = c.ref(0, -1.4, 0).vis(t, 99); r.go(t + 1, 0, -.6, .6, 0).pose(t + 1.6, 'arms', .3); p.go(t + 1.9, -1.1, 0, .7, 90).pose(t + 1.9, 'guardThai', .4); q.go(t + 1.9, 1.1, 0, .7, -90).pose(t + 1.9, 'guardThai', .4); c.cam(t, [0, 1.8, 4.3], [0, 1, 0]);
  },
  function (c) {
    let t = c.beat(5, 'ก่อนชก ไหว้ครูเพื่อเคารพครูและบิดามารดา', 'Before the fight: wai kru, honouring teachers and parents'); const a = c.man('a', 0, 0, 0, 'kneel'); a.pose(t + 1, 'kneelBow', .8).pose(t + 2.4, 'kneel', .7).pose(t + 3.4, 'kneelBow', .7); c.cam(t, [1.3, 1.2, 3.2], [0, .6, 0]);
    t = c.beat(5, 'รำมวย เดินสี่มุมเวที อุ่นร่างกายและตั้งสมาธิ', 'Ram muay: a slow dance to warm up and focus'); a.pose(t, 'wai', .5).pose(t + .8, 'arms', .8).pose(t + 2, 'teepBack', .7).pose(t + 3, 'arms', .7).pose(t + 4, 'guardThai', .6).go(t + 1, 1, -.7, 3.4, 60); c.cam(t, [2.8, 1.7, 4], [.4, .95, -.2], .8);
    t = c.beat(4.4, 'มงคลสวมศีรษะ ถอดออกก่อนชก', 'The mongkol headpiece comes off before the bell'); a.pose(t, 'wai', .4).face(t, 20, .4); c.cam(t, [1.6, 1.75, .9], [1, 1.6, -.7], .7); c.tag(t, 99, a, ['มงคล', 'Mongkol'], { size: .12, dy: .14 });
  },
  function (c) {
    const f = (d, gap, mv, th, en, lab, col, re) => { const [t] = tech(c, d, mv, gap, re, th, en, lab); c.zone(t, t + d, [-gap / 2, -.45, gap / 2, .45], col, .55); };
    f(4.6, 1.4, 'teep', 'ระยะไกล: ถีบและเตะ', 'Long range: teeps and kicks', ['ไกล', 'Long'], BLUE, 'hurtBody'); f(4.6, .95, 'hook', 'ระยะกลาง: หมัดและเตะตัด', 'Mid range: punches and low kicks', ['กลาง', 'Mid'], Y); f(4.6, .64, 'elbow', 'ระยะใกล้: ศอก เข่า และกอดคอ', 'Close range: elbows, knees, clinch', ['ใกล้', 'Close'], RED);
    const t = c.beat(4.8, 'เขาถอนเท้ากลับเมื่อไร คือจังหวะสวน', 'Counter as their foot comes back'); const [a, b] = pair(c, t, 99, 1.15); strike(c, b, a, t + 1.2, 'low', 0); a.pose(t + 1, 'teepBack', .15).pose(t + 1.35, 'guardThai', .2); strike(c, a, b, t + 1.9, 'cross'); c.text(t + 1.8, 99, [0, 2.15, 0], ['สวน', 'Counter'], { size: .24, bg: GREEN }); c.cam(t, ...CAM);
  },
  function (c) {
    const f = (th, en, lab, run) => { const t = c.beat(5, th, en), [a, b] = pair(c, t, t + 5, 1.15); c.text(t, t + 5, [0, 2.25, 0], lab, { size: .26 }); c.cam(t, ...CAM); run(t, a, b); };
    f('มวยฝีมือ: คุมระยะ ถีบ แล้วเตะ', 'Muay femur: technique, distance, timing', ['มวยฝีมือ', 'Technician'], (t, a, b) => { b.go(t + .5, .3, 0, .6, -90); a.go(t + .5, -.95, 0, .6, 90); strike(c, a, b, t + 1.5, 'teep', 'hurtBody'); b.go(t + 1.5, .7, 0, .4, -90); strike(c, a, b, t + 3, 'round', 'hurtBody'); a.go(t + 2.4, -.5, 0, .4, 90); });
    f('มวยหมัด: เดินหน้าหาจังหวะหมัดหนัก', 'Muay mat: walks forward with heavy hands', ['มวยหมัด', 'Puncher'], (t, a, b) => { a.go(t + .3, -.28, 0, .8, 90); b.go(t + .6, .68, 0, .6, -90); ['jab', 'cross', 'hook', 'cross'].forEach((m, i) => strike(c, a, b, t + 1.4 + i * .62, m)); });
    f('มวยเข่า: เข้าประชิด กอดคอแทงเข่า', 'Muay khao: closes in and knees', ['มวยเข่า', 'Knee fighter'], (t, a, b) => { a.go(t + .3, -.1, 0, .8, 90).pose(t + .9, 'clinch', .3); b.pose(t + 1, 'offBal', .3); [1.8, 2.8, 3.8].forEach((k) => { a.hit(t + k, 'knee').pose(t + k + .3, 'clinch', .2); b.pose(t + k, 'hurtBody', .1).pose(t + k + .3, 'offBal', .3); c.sound(t + k, 'kickhit'); }); });
  }
];

export const taekwondo = [
  function (c) {
    let t = c.beat(4.8, 'ศิลปะจากเกาหลีที่เน้นลูกเตะ สูง เร็ว และหมุน', 'A Korean art of high, fast, spinning kicks'); let [a, b] = pair(c, t, t + 4.8, 1.2); strike(c, a, b, t + 1.2, 'head'); strike(c, a, b, t + 3, 'spin', 'hurtBody'); c.cam(t, [.8, 1.5, 3.9], [0, 1.05, 0]);
    t = c.beat(4.4, 'เป็นกีฬาโอลิมปิกเต็มตัวตั้งแต่ปี 2000', 'A full Olympic sport since 2000'); [a, b] = pair(c, t, t + 4.4, 1.6, 'idle'); a.pose(t + .8, 'bow', .5).pose(t + 2, 'stance', .5); b.pose(t + .8, 'bow', .5).pose(t + 2, 'stance', .5); c.cam(t, [2.4, 2, 4.6], [0, .9, 0]);
    t = c.beat(4.8, 'ยกละ 2 นาที ชนะ 2 ใน 3 ยก', 'Two-minute rounds, best of three'); [a, b] = pair(c, t, 99, 1.2); strike(c, b, a, t + 1.2, 'round', 'hurtBody'); strike(c, a, b, t + 2.8, 'axe'); c.text(t, 99, [0, 2.25, 0], ['2 ใน 3 ยก', 'Best of 3'], { size: .28 }); c.cam(t, ...CAM);
  },
  function (c) {
    const f = (mv, n, th, en, re, gap) => { const t = c.beat(3.8, th, en), [a, b] = pair(c, t, t + 3.8, gap || 1.15); strike(c, a, b, t + 1.4, mv, re); c.text(t + 1.4, t + 3.8, [.6, 2.15, 0], '+' + n, { size: .34, bg: GREEN }); c.cam(t, ...CAM); };
    f('cross', 1, 'หมัดเข้าเกราะลำตัว 1 แต้ม', 'Punch to the body: 1', 'hurtBody', .95); f('round', 2, 'เตะเข้าลำตัว 2 แต้ม', 'Kick to the body: 2', 'hurtBody'); f('head', 3, 'เตะเข้าศีรษะ 3 แต้ม', 'Kick to the head: 3', 'hurt'); f('spin', 4, 'หมุนตัวเตะลำตัว 4 แต้ม', 'Turning kick to the body: 4', 'hurtBody'); f('spin', 6, 'หมุนตัวเตะศีรษะ 6 แต้ม (กติกา มิ.ย. 2569)', 'Turning kick to the head: 6 (June 2026 rules)', 'hurt');
    const t = c.beat(4.8, 'ออกนอกเขต ล้ม หรือจับ = เสียคัมจอม อีกฝ่ายได้ 1', 'Stepping out, falling or holding: gam-jeom, 1 to them'); const [a, b] = pair(c, t, 99, 1.15); b.go(t + .6, 4.6, 0, 1.6, -90); a.go(t + .8, 3.3, 0, 1.5, 90); c.text(t + 2.2, 99, [4.4, 2.15, 0], ['คัมจอม', 'Gam-jeom'], Object.assign({ size: .26 }, R)); c.whistle(t + 2.2); c.cam(t, [1.6, 1.9, 5], [1.6, .9, 0]).cam(t + .7, [3.6, 1.9, 4.8], [3.5, .9, 0], 1.4);
  },
  function (c) {
    const a = c.man('b', 0, 0, 0, 'arms'); let t = c.beat(4.4, 'เป้าลำตัว: เตะหรือชกได้ เฉพาะบนเกราะ', 'Trunk: kick or punch, only on the protector'); c.cam(t, [1, 1.4, 3], [0, 1.05, 0]); c.text(t, t + 4.4, [.62, 1.22, .3], ['ลำตัว', 'Trunk'], { size: .18, bg: GREEN });
    t = c.beat(4.4, 'เป้าศีรษะ: เตะได้เท่านั้น ห้ามชก', 'Head: kicks only, no punches'); c.text(t, t + 4.4, [.5, 1.72, .2], ['ศีรษะ', 'Head'], { size: .18 }); c.cam(t, [.9, 1.6, 2.1], [0, 1.4, 0], .6);
    t = c.beat(4.6, 'ห้ามเตะต่ำกว่าเอว', 'Nothing below the waist'); c.text(t, t + 4.6, [.5, .6, .3], ['ห้าม', 'No'], Object.assign({ size: .2 }, R)); c.cam(t, [1, 1.1, 2.8], [0, .8, 0], .6);
    t = c.beat(4.6, 'เกราะและหมวกมีเซ็นเซอร์นับแต้มเอง', 'Sensors in the vest and helmet score hits'); a.vis(0, t); const [p, q] = pair(c, t, 99, 1.15); strike(c, p, q, t + 1.4, 'round', 'hurtBody'); c.text(t + 1.45, 99, [.62, 2.15, 0], '+2', { size: .32, bg: GREEN }); c.cam(t, ...CAM);
  },
  function (c) {
    tech(c, 4.6, 'round', 1.15, 'hurtBody', 'ดอลยอชากิ: เตะเหวี่ยง หลังเท้าเข้าลำตัว', 'Dollyo chagi: roundhouse with the instep', ['ดอลยอชากิ', 'Dollyo chagi']); tech(c, 4.6, 'axe', 1.05, 'hurt', 'แนรยอชากิ: ยกขาสูงแล้วสับลง', 'Naeryeo chagi: lift high, chop down', ['แนรยอชากิ', 'Naeryeo chagi']); tech(c, 4.6, 'teep', 1.3, 'hurtBody', 'อับชากิ: เตะตรงไปข้างหน้า', 'Ap chagi: straight front kick', ['อับชากิ', 'Ap chagi']); tech(c, 4.8, 'spin', 1.2, 'hurtBody', 'ทวิชากิ: หมุนหลังให้ แล้วเตะ', 'Dwi chagi: turn the back, then kick', ['ทวิชากิ', 'Dwi chagi']);
  },
  function (c) {
    const col = [['#f4f3ee', 'ขาว', 'White'], ['#f2c21a', 'เหลือง', 'Yellow'], ['#2f9e55', 'เขียว', 'Green'], ['#2563c9', 'น้ำเงิน', 'Blue'], ['#c8262e', 'แดง', 'Red'], ['#16181f', 'ดำ', 'Black']]; let t = c.beat(6, 'สายไล่จากขาว เหลือง เขียว น้ำเงิน แดง ถึงดำ', 'Belts run white, yellow, green, blue, red, black'); const m = col.map((k, i) => { const a = c.man('a', -2 + i * .8, 0, 0, 'idle', { belt: k[0], vest: 0, helmet: 0 }); c.tag(t + i * .5, 99, a, [k[1], k[2]], { size: .17, bg: k[0], color: i === 1 || i === 0 ? '#101a2e' : '#fff', dy: .2 }); return a; }); c.cam(t, [0, 1.5, 4.6], [0, .95, 0]);
    t = c.beat(5, 'คำปฏิญาณ: มารยาท ซื่อสัตย์ อดทน ควบคุมตน ไม่ย่อท้อ', 'Tenets: courtesy, integrity, perseverance, self-control, spirit'); m.forEach((a) => a.pose(t + .6, 'bow', .6).pose(t + 2.4, 'idle', .5)); c.cam(t, [2.6, 1.6, 3.9], [0, .9, 0], 1);
  },
  function (c) {
    let t = c.beat(5, 'หลอกต่ำให้เขาลดการ์ด แล้วเตะสูง', 'Fake low, then kick high'); let [a, b] = pair(c, t, t + 5, 1.15); a.pose(t + .9, 'roundBack', .25).pose(t + 1.3, 'stance', .15); b.pose(t + 1.1, 'hurtBody', .3); strike(c, a, b, t + 2.1, 'head'); c.text(t + .9, t + 1.6, [-.5, 2.15, 0], ['หลอก', 'Fake'], { size: .24 }); c.text(t + 2.1, t + 5, [.6, 2.15, 0], '+3', { size: .34, bg: GREEN }); c.cam(t, ...CAM);
    t = c.beat(5, 'เตะต่อเนื่อง ลูกแรกเปิดทางให้ลูกสอง', 'Combine: the first opens the way'); [a, b] = pair(c, t, t + 5, 1.2); strike(c, a, b, t + 1.2, 'round', 'hurtBody'); strike(c, a, b, t + 2.4, 'spin', 'hurtBody'); c.text(t + 1.2, t + 2.3, [.6, 2.15, 0], '+2', { size: .34, bg: GREEN }); c.text(t + 2.4, t + 5, [.6, 2.15, 0], '+4', { size: .34, bg: GREEN });
    t = c.beat(5, 'สวน: ถอยครึ่งก้าวให้เขาพลาด แล้วเตะคืน', 'Counter: half a step back, let them miss, kick'); [a, b] = pair(c, t, 99, 1.15); a.go(t + .9, -1.05, 0, .35, 90); strike(c, b, a, t + 1.4, 'round', 0); a.go(t + 1.7, -.62, 0, .3, 90); strike(c, a, b, t + 2.2, 'round', 'hurtBody'); c.text(t + 2.2, 99, [.6, 2.15, 0], '+2', { size: .34, bg: GREEN });
  },
  function (c) {
    let t = c.beat(5, 'คยอรูกิ: ต่อสู้จริง นับแต้มจากการเข้าเป้า', 'Kyorugi: sparring, scored on hits'); const [a, b] = pair(c, t, t + 5, 1.15); strike(c, a, b, t + 1.1, 'round', 'hurtBody'); strike(c, b, a, t + 2.3, 'head'); strike(c, a, b, t + 3.6, 'axe'); c.cam(t, ...CAM);
    t = c.beat(6, 'พุมเซ: รำท่าชุด ตัดสินที่ความแม่น สมดุล และพลัง', 'Poomsae: set forms judged on accuracy, balance, power'); const m = [-1.1, 0, 1.1].map((x) => c.man('a', x, 0, 0, 'idle', { vest: 0, helmet: 0 }).vis(t, 99)); m.forEach((p) => p.pose(t + .5, 'cross', .25).pose(t + 1.4, 'backTurn', .3).pose(t + 1.9, 'jab', .22).pose(t + 2.8, 'teepBack', .3).pose(t + 3.2, 'teep', .2).pose(t + 4.2, 'cross', .3)); c.cam(t, [1.2, 1.6, 4.4], [0, .95, 0]);
  }
];

export const boxing = [
  function (c) {
    let t = c.beat(4.6, 'ใช้หมัดเท่านั้น เป้าคือหน้าและลำตัวเหนือเข็มขัด', 'Fists only, above the belt'); let [a, b] = pair(c, t, t + 4.6, .95); strike(c, a, b, t + 1.1, 'jab'); strike(c, a, b, t + 1.7, 'cross'); strike(c, a, b, t + 3.2, 'hook', 'hurtBody'); c.cam(t, ...CAM);
    t = c.beat(4.8, 'สมัครเล่น 3 ยก ยกละ 3 นาที · อาชีพ 4–12 ยก', 'Amateur: three 3-minute rounds. Pro: 4 to 12'); [a, b] = pair(c, t, t + 4.8, 1.2); c.text(t, t + 4.8, [0, 2.2, 0], '3 × 3:00', { size: .28 }); a.go(t + .5, -.2, .6, 1.6, 110); b.go(t + .5, .7, -.4, 1.6, -60); c.cam(t, [2.4, 2.1, 4.6], [0, .95, 0]);
    t = c.beat(4.6, 'ห้ามต่อยใต้เข็มขัด ท้ายทอย หรือหลัง', 'No punches below the belt, behind the head or to the back'); [a, b] = pair(c, t, 99, .9); a.pose(t + 1, 'upperBack', .3).pose(t + 1.3, 'dig', .12); b.pose(t + 1.35, 'hurtBody', .15); const r = c.ref(0, -1.3, 0).vis(t, 99); r.pose(t + 1.7, 'point', .3).face(t + 1.6, -30, .3); c.whistle(t + 1.6); c.text(t + 1.6, 99, [.5, 2.1, 0], ['ฟาวล์', 'Foul'], Object.assign({ size: .24 }, R));
  },
  function (c) {
    let t = c.beat(5, 'ผู้ชนะยกได้ 10 ผู้แพ้ยกได้ 9', 'Round winner gets 10, the other 9'); let [a, b] = pair(c, t, t + 5, .95); ['jab', 'cross', 'hook'].forEach((m, i) => strike(c, a, b, t + 1 + i * .8, m)); strike(c, b, a, t + 3.7, 'jab'); c.text(t + 1.6, t + 5, [0, 2.15, 0], '10 – 9', { size: .32 }); c.cam(t, ...CAM);
    t = c.beat(5.6, 'ถูกนับ (ล้ม) ในยกนั้น มักเป็น 10–8', 'A knockdown usually makes it 10–8'); [a, b] = pair(c, t, t + 5.6, .95); strike(c, a, b, t + 1.1, 'cross', 0); c.sound(t + 1.1, 'punch').sound(t + 1.7, 'thud'); b.pose(t + 1.1, 'hurt', .1).pose(t + 1.3, 'down', .5); a.go(t + 1.8, -2, -1.4, 1.4); const r = c.ref(1.4, -1, 0).vis(t, t + 5.6); r.go(t + 1.5, 1, -.8, .5, 10).pose(t + 2, 'pointUp', .25).pose(t + 2.7, 'idle', .25).pose(t + 3.2, 'pointUp', .25); c.text(t + 1.8, t + 5.6, [0, 2.15, 0], '10 – 8', { size: .32 }); c.cam(t, [.4, 1.8, 4], [.3, .8, 0]);
    t = c.beat(5, 'นับถึง 10 ไม่ลุก = น็อก · กรรมการหยุดเอง = ทีเคโอ', 'Count of 10: KO. Referee stops it: TKO'); const p = c.man('b', .5, 0, -90, 'down').vis(t, 99), q = c.ref(1.1, -.8, 10, 'pointUp').vis(t, 99); [7, 8, 9, 10].forEach((n, i) => c.text(t + i * .8, i === 3 ? 99 : t + (i + 1) * .8, [.9, 2.2, -.5], String(n), { size: .36, bg: i === 3 ? RED : Y, color: i === 3 ? '#fff' : '#101a2e' })); q.pose(t + 2.6, 'arms', .3); c.whistle(t + 2.6); void p;
  },
  function (c) {
    tech(c, 4.4, 'jab', .98, 'hurt', 'แย็บ: หมัดหน้า เร็ว ใช้วัดระยะ', 'Jab: lead hand, fast, finds range', ['แย็บ', 'Jab']); tech(c, 4.4, 'cross', .98, 'hurt', 'หมัดตรง: หมัดหลัง หมุนสะโพกส่งแรง', 'Cross: rear hand, power from the hip', ['หมัดตรง', 'Cross']); tech(c, 4.4, 'hook', .8, 'hurt', 'ฮุก: เหวี่ยงข้าง ศอกงอ 90 องศา', 'Hook: from the side, elbow at 90°', ['ฮุก', 'Hook'], [[.5, 1.7, 3.1], [0, 1.2, 0]]); tech(c, 4.4, 'upper', .74, 'hurt', 'อัปเปอร์คัต: งัดขึ้นจากล่าง ระยะใกล้', 'Uppercut: up from below, close range', ['อัปเปอร์คัต', 'Uppercut'], [[.3, 1.5, 3], [0, 1.15, 0]]);
  },
  function (c) {
    const f = (pose, th, en, lab, run) => { const t = c.beat(4.6, th, en), [a, b] = pair(c, t, t + 4.6, .98); [1.4, 3].forEach((k) => { b.hit(t + k, 'cross'); a.pose(t + k - .2, pose, .16).pose(t + k + .25, 'guard', .25); }); if (run) run(t, a, b); c.text(t, t + 4.6, [-.5, 2.12, 0], lab, { size: .22 }); c.cam(t, ...CAM); };
    f('cover', 'การ์ดสูง: มือชิดหน้า ศอกชิดลำตัว', 'High guard: gloves to face, elbows in', ['การ์ด', 'Guard']); f('slip', 'หลบข้าง: เอียงหัวให้หมัดผ่านไป', 'Slip: tilt and let it pass', ['หลบข้าง', 'Slip']); f('duck', 'มุดหลบ: ย่อเข่า ไม่ก้มเอว', 'Duck: bend the knees, not the waist', ['มุดหลบ', 'Duck']);
    const t = c.beat(4.8, 'ฟุตเวิร์ก: ก้าวเท้าใกล้ทางที่จะไปก่อน ห้ามไขว้', 'Footwork: near foot first, never cross'); const a = c.man('a', -1, 0, 90, 'guard').vis(t, 99); a.go(t + .5, 0, 0, .9, 90).go(t + 1.6, -.9, .1, .9, 90).go(t + 2.8, -.6, 1, 1, 100); c.cam(t, [1.6, 1.6, 3.8], [-.5, .8, .2]);
  },
  function (c) {
    let t = c.beat(5, 'แบ่งรุ่นตามน้ำหนัก เพื่อให้แรงใกล้เคียงกัน', 'Weight classes keep the power even'); const w = [['48', .86, 'ฟลายเวตเบา', 'Light fly'], ['57', .92, 'เฟเธอร์', 'Feather'], ['66', .97, 'เวลเตอร์', 'Welter'], ['79', 1.04, 'ครุยเซอร์เบา', 'Light heavy'], ['91+', 1.14, 'เฮฟวีเวต', 'Heavy']]; const m = w.map((k, i) => { const a = c.man(i % 2 ? 'b' : 'a', -2 + i, 0, 0, 'guard', { size: k[1] }); c.tag(t + i * .5, 99, a, k[0] + ' kg', { size: .18, dy: .2 }); return a; }); c.cam(t, [0, 1.5, 4.7], [0, 1, 0]);
    t = c.beat(4.6, 'ชั่งก่อนชก ถ้าน้ำหนักเกินอาจไม่ได้ขึ้นชก', 'Weigh-in first. Overweight may mean no fight'); m.forEach((a, i) => a.pose(t + .3 + i * .1, 'idle', .3)); c.cam(t, [2.4, 1.6, 4], [.2, .95, 0], 1);
  },
  function (c) {
    let t = c.beat(4.6, 'หนึ่ง–สอง: แย็บเปิด หมัดตรงตาม', 'One-two: jab, then cross'); let [a, b] = pair(c, t, t + 4.6, .95); [1.1, 2.9].forEach((k) => { strike(c, a, b, t + k, 'jab'); strike(c, a, b, t + k + .5, 'cross'); }); c.cam(t, ...CAM); c.text(t, t + 4.6, [0, 2.12, 0], '1 – 2', { size: .28 });
    t = c.beat(4.8, 'ต่อด้วยฮุก แล้วลงลำตัว ให้เขาเดาไม่ถูก', 'Add a hook, then go to the body'); [a, b] = pair(c, t, t + 4.8, .85); [['jab'], ['cross'], ['hook'], ['upper', 'hurtBody']].forEach((m, i) => strike(c, a, b, t + 1 + i * .65, m[0], m[1])); c.text(t, t + 4.8, [0, 2.12, 0], '1 – 2 – 3 – 4', { size: .28 });
    t = c.beat(5.4, 'คุมกลางเวที ไล่ต้อนให้เขาติดเชือก', 'Own the centre and cut them off to the ropes'); a = c.man('a', 0, 0, 90, 'guard').vis(t, 99); b = c.man('b', 1, 0, -90, 'guard').vis(t, 99); c.ring(t, 99, 0, 0, 1.2, GREEN); b.go(t + .5, 2.5, .3, 1.6, -95); a.go(t + .9, 1.6, .2, 1.6, 86); strike(c, a, b, t + 3, 'jab', 0); b.pose(t + 2.9, 'cover', .2); strike(c, a, b, t + 3.7, 'hook', 'hurtBody'); c.cam(t, [1.2, 2.6, 4.6], [.9, .8, 0]);
  },
  function (c) {
    let t = c.beat(4.6, 'กอด: ใช้พักหรือตัดจังหวะ กรรมการจะสั่งแยก', 'Clinch: to rest or break rhythm, until split'); let a = c.man('a', -.27, 0, 90, 'clinch').vis(t, t + 4.6), b = c.man('b', .27, 0, -90, 'clinch').vis(t, t + 4.6); const r = c.ref(0, -1.3, 0).vis(t, t + 4.6); r.go(t + 1.4, 0, -.6, .6, 0).pose(t + 2, 'arms', .3); a.go(t + 2.3, -.8, 0, .6, 90).pose(t + 2.3, 'guard', .3); b.go(t + 2.3, .8, 0, .6, -90).pose(t + 2.3, 'guard', .3); c.cam(t, ...CAM);
    t = c.beat(5, 'หมัดสวน: หลบก่อน แล้วชกตอนเขาเปิด', 'Counter: slip, then punch the opening'); [a, b] = pair(c, t, t + 5, .95); [1.2, 3.1].forEach((k) => { b.hit(t + k, 'cross'); a.pose(t + k - .2, 'slip', .16); a.hit(t + k + .5, 'cross'); b.pose(t + k + .5, 'hurt', .1).pose(t + k + .9, 'guard', .3); c.sound(t + k + .5, 'punch'); });
    t = c.beat(5, 'ชกลำตัว: ทำให้การ์ดตกและแรงหมด', 'Body shots drop the guard and drain the legs'); [a, b] = pair(c, t, 99, .8); a.pose(t + .8, 'duck', .3); strike(c, a, b, t + 1.5, 'hook', 'hurtBody'); a.pose(t + 2.1, 'duck', .3); strike(c, a, b, t + 2.8, 'upper', 'hurtBody'); strike(c, a, b, t + 3.7, 'hook'); c.cam(t, [.4, 1.3, 3.2], [0, 1, 0]);
  }
];

/* ───── จับ/ทุ่ม/พื้น: [ท่า, x, z, yaw, ยก] ของคนทำ (A) และคนถูกทำ (D) ───── */
export const GRIPS = {
  apart: [['ready', 0, -1.1, 0, 0], ['ready', 0, 1.1, 180, 0]],
  grip: [['grip', 0, -.42, 0, 0], ['grip', 0, .42, 180, 0]],
  pull: [['grip', 0, -.5, 0, 0], ['offBal', 0, .34, 180, 0]],
  push: [['reap', 0, -.34, 0, 0], ['offBack', 0, .36, 180, 0]],
  hipIn: [['hipIn', 0, -.02, 180, 0], ['onBack', 0, .34, 180, .12]],
  hipUp: [['hipThrow', 0, -.02, 180, 0], ['overTop', 0, .02, 180, .72]],
  hipLand: [['hipThrow', 0, .05, 180, 0], ['fallBack', 0, -.75, 180, .05]],
  reap: [['reap', 0, .02, 0, 0], ['offBack', 0, .55, 180, .06]],
  reapLand: [['reap', 0, .25, 0, 0], ['fallBack', 0, .9, 180, 0]],
  side90: [['reap', 0, .2, 0, 0], ['fallSide', .1, .9, 200, 0]],
  shoot: [['shoot2', 0, -.62, 0, 0], ['offBack', 0, .2, 180, 0]],
  shootLand: [['shoot2', 0, -.1, 0, 0], ['fallBack', 0, .5, 180, 0]],
  guardIn: [['guardTop', 0, -.55, 0, 0], ['guardBot', 0, 0, 180, 0]],
  mount: [['mountTop', 0, -.05, 0, 0], ['lieFlat', 0, 0, 180, 0]],
  side: [['sideTop', -.75, .45, 90, 0], ['lieFlat', 0, 0, 180, 0]],
  hold: [['sideTop', -.7, .5, 100, 0], ['lieFlat', 0, 0, 180, 0]],
  knee: [['kob', -.35, .2, 90, 0], ['lieFlat', 0, 0, 180, 0]],
  back: [['backTop', 0, 0, 0, 0], ['backBot', 0, .3, 0, 0]],
  armbar: [['armbarTop', .5, .45, -90, 0], ['tapped', 0, 0, 180, 0]],
  sweep: [['mountTop', 0, -.05, 180, 0], ['lieFlat', 0, -.1, 0, 0]],
  wrApart: [['wrStance', 0, -.85, 0, 0], ['wrStance', 0, .85, 180, 0]],
  wrTie: [['wrStance', 0, -.5, 0, 0], ['wrStance', 0, .5, 180, 0]],
  wrPar: [['parTop', .1, -.55, 0, 0], ['parT', 0, 0, 0, 0]],
  wrGut: [['lieFlat', 0, 0, 180, 0], ['lieFlat', .05, .12, 180, .24]],
  wrStep: [['wrStance', 0, 3.6, 0, 0], ['offBack', 0, 4.65, 180, 0]],
  turtle: [['grip', .5, -.1, -90, 0], ['turtle', 0, 0, 180, 0]]
};
/** จัดสองคนเข้าท่าคู่ g ที่เวลา t ใช้ d วินาที */
export const gput = (a, b, t, g, d) => { [a, b].forEach((m, i) => { const q = GRIPS[g][i]; m.go(t, q[1], q[2], d, 'keep').face(t, q[3], d).pose(t, q[0], d).up(t, q[4], d); }); };
const SIDE = [[3.5, 1.5, .1], [0, .85, 0]], LOW = [[2.7, 1.5, -.5], [0, .4, .05]];
const duo = (c, t0, t1, g) => { const p = GRIPS[g || 'grip'], a = c.man('a', p[0][1], p[0][2], p[0][3], p[0][0]).vis(t0, t1), b = c.man('b', p[1][1], p[1][2], p[1][3], p[1][0]).vis(t0, t1); return [a, b]; };
const hip = (c, a, b, t) => { gput(a, b, t, 'pull', .3); gput(a, b, t + .4, 'hipIn', .32); gput(a, b, t + .76, 'hipUp', .28); gput(a, b, t + 1.06, 'hipLand', .26); c.sound(t + 1.32, 'thud'); return t + 1.32; };
const osoto = (c, a, b, t, end) => { gput(a, b, t, 'push', .35); gput(a, b, t + .4, 'reap', .25); gput(a, b, t + .66, end || 'reapLand', .34); c.sound(t + 1, 'thud'); return t + 1; };

export const judo = [
  function (c) {
    let t = c.beat(5, 'ยูโด แปลว่าวิถีแห่งความอ่อนโยน ใช้แรงเขาให้เป็นประโยชน์', 'Judo, the gentle way: use their force'); let [a, b] = duo(c, t, t + 5); hip(c, a, b, t + 1.4); c.cam(t, ...SIDE);
    t = c.beat(4.6, 'ก่อตั้งปี 1882 เป็นกีฬาโอลิมปิกตั้งแต่ 1964', 'Founded in 1882, Olympic since 1964'); [a, b] = duo(c, t, t + 4.6, 'apart'); a.pose(t + .1, 'idle', .2).pose(t + .8, 'bow', .5).pose(t + 2.2, 'idle', .5); b.pose(t + .1, 'idle', .2).pose(t + .8, 'bow', .5).pose(t + 2.2, 'idle', .5); c.cam(t, [4, 1.7, 1], [0, .9, 0]);
    t = c.beat(4.8, 'แข่ง 4 นาที เสมอแล้วต่อโกลเดนสกอร์ ใครได้ก่อนชนะ', 'Four minutes, then golden score: first point wins'); [a, b] = duo(c, t, 99); osoto(c, a, b, t + 1.4); c.text(t, 99, [0, 2.1, 0], '4:00', { size: .3 }); c.cam(t, ...SIDE);
  },
  function (c) {
    let t = c.beat(5, 'อิปปง: ลงเต็มหลัง แรง เร็ว คุมได้ ชนะทันที', 'Ippon: flat on the back with speed and control. You win'); let [a, b] = duo(c, t, t + 5); const e = hip(c, a, b, t + 1.2); c.text(e, t + 5, [0, 1.95, -.2], ['อิปปง', 'Ippon'], { size: .3, bg: GREEN }); c.cam(t, ...SIDE);
    t = c.beat(4.8, 'วาซาอาริ: เกือบสมบูรณ์ ได้สองครั้ง = อิปปง', 'Waza-ari: nearly there. Two make an ippon'); [a, b] = duo(c, t, t + 4.8); const f = osoto(c, a, b, t + 1.2); c.text(f, t + 4.8, [0, 1.95, .5], ['วาซาอาริ', 'Waza-ari'], { size: .28 });
    t = c.beat(4.8, 'ยูโกะ: ลงด้านข้าง กลับมาใช้ตั้งแต่ปี 2025', 'Yuko: lands on the side, back since 2025'); [a, b] = duo(c, t, t + 4.8); const g = osoto(c, a, b, t + 1.2, 'side90'); c.text(g, t + 4.8, [0, 1.95, .5], ['ยูโกะ', 'Yuko'], { size: .28, bg: BLUE });
    t = c.beat(5.6, 'กดค้าง 5 วิ ยูโกะ · 10 วิ วาซาอาริ · 20 วิ อิปปง', 'Pin: 5 s yuko, 10 s waza-ari, 20 s ippon'); [a, b] = duo(c, t, 99, 'hold'); [['5', BLUE], ['10', Y], ['20', GREEN]].forEach((k, i) => c.text(t + .5 + i * 1.4, i === 2 ? 99 : t + 1.9 + i * 1.4, [0, 1.35, .2], k[0] + (c.lang === 'en' ? ' s' : ' วิ'), { size: .3, bg: k[1] })); c.cam(t, ...LOW);
  },
  function (c) {
    let t = c.beat(4.4, 'จับชุดก่อน: มือหนึ่งแขนเสื้อ อีกมือคอเสื้อ', 'Grip first: one sleeve, one lapel'); let [a, b] = duo(c, t, t + 4.4, 'apart'); gput(a, b, t + .8, 'grip', .6); c.cam(t, [2.6, 1.6, .3], [0, 1.1, 0]);
    const f = (run, th, en, lab) => { t = c.beat(5, th, en); [a, b] = duo(c, t, t + 5); run(c, a, b, t + 1); c.text(t, t + 5, [0, 2.1, 0], lab, { size: .24 }); c.cam(t, ...SIDE); };
    f(hip, 'โอโกชิ: สอดสะโพกใต้ตัวเขา แล้วหมุนทุ่ม', 'O-goshi: hip under, then rotate', ['โอโกชิ', 'O-goshi']); f(hip, 'เซโอนาเงะ: แบกขึ้นหลังแล้วก้มทุ่ม', 'Seoi-nage: load on the back and bow', ['เซโอนาเงะ', 'Seoi-nage']); f(osoto, 'โอโซโตการิ: ดันหลัง แล้วเกี่ยวขานอก', 'Osoto-gari: push back, reap the outer leg', ['โอโซโตการิ', 'Osoto-gari']);
  },
  function (c) {
    let t = c.beat(4.8, 'จับกด: ให้หลังเขาติดพื้น คุมไว้', 'Pin: keep their back on the mat'); let [a, b] = duo(c, t, t + 4.8, 'hold'); c.text(t, t + 4.8, [0, 1.3, .2], ['โอซาเอโกมิ', 'Osaekomi'], { size: .22 }); c.cam(t, ...LOW);
    t = c.beat(4.8, 'รัดคอ: เขาตบพื้น = อิปปงทันที', 'Choke: a tap is instant ippon'); [a, b] = duo(c, t, t + 4.8, 'back'); [2, 2.4, 2.8].forEach((k) => b.pose(t + k, 'tapped', .01)); b.ps = b.ps.filter((q) => q.t < t + 1.9); c.text(t, t + 4.8, [0, 1.6, .2], ['ชิเมะวาซะ', 'Shime-waza'], { size: .22 }); c.cam(t, [2.6, 1.5, 1.6], [0, .5, .2]);
    t = c.beat(4.8, 'ล็อกข้อ: ทำได้ที่ข้อศอกเท่านั้น', 'Joint locks: elbow only'); duo(c, t, 99, 'armbar'); c.text(t, 99, [0, 1.4, .3], ['ล็อกศอก', 'Armlock'], { size: .22 }); c.cam(t, [2.2, 1.9, -1.4], [.2, .3, .3]);
  },
  function (c) {
    let t = c.beat(4.6, 'โค้งคำนับก่อนและหลังทุกครั้ง', 'Bow before and after, every time'); let [a, b] = duo(c, t, t + 4.6, 'apart'); [a, b].forEach((m) => m.pose(t, 'idle', .01).pose(t + .8, 'bow', .6).pose(t + 2.4, 'idle', .6)); c.cam(t, [4, 1.6, .8], [0, .9, 0]);
    t = c.beat(5.4, 'สายไล่จากขาวถึงดำ สีกลางต่างกันตามประเทศ', 'White to black. Middle colours vary by country'); [['#f4f3ee', 'ขาว', 'White'], ['#f2c21a', 'เหลือง', 'Yellow'], ['#ef8a1c', 'ส้ม', 'Orange'], ['#2f9e55', 'เขียว', 'Green'], ['#2563c9', 'น้ำเงิน', 'Blue'], ['#6b3e22', 'น้ำตาล', 'Brown'], ['#16181f', 'ดำ', 'Black']].forEach((k, i) => { const m = c.man('a', 0, -2.4 + i * .8, 90, 'idle', { belt: k[0] }).vis(t, t + 5.4); c.tag(t + i * .4, t + 5.4, m, [k[1], k[2]], { size: .17, bg: k[0], color: i < 3 ? '#101a2e' : '#fff', dy: .2 }); }); c.cam(t, [5.2, 1.5, 0], [0, .95, 0]);
    t = c.beat(4.6, 'รันโดริ: ซ้อมอิสระ ช่วยกันฝึก ไม่ใช่แข่ง', 'Randori: free practice, not a contest'); [a, b] = duo(c, t, 99); osoto(c, a, b, t + 1.2); c.cam(t, ...SIDE);
  },
  function (c) {
    const [a, b] = duo(c, 0, 99); const f = (d, g, th, en, lab, col) => { const t = c.beat(d, th, en); if (typeof g === 'string') gput(a, b, t + .5, g, .6); else g(t); c.text(t, t + d, [0, 2.1, 0], lab, { size: .26, bg: col }); return t; }; c.cam(0, ...SIDE);
    f(4.4, 'pull', '1 คุซูชิ: ดึงให้เสียสมดุลก่อน', '1 Kuzushi: break the balance', ['คุซูชิ', 'Kuzushi'], BLUE); f(4.4, 'hipIn', '2 สึคุริ: เข้าตำแหน่งใต้ตัวเขา', '2 Tsukuri: fit in underneath', ['สึคุริ', 'Tsukuri'], Y); f(4.4, (t) => { gput(a, b, t + .5, 'hipUp', .4); gput(a, b, t + .95, 'hipLand', .3); c.sound(t + 1.25, 'thud'); }, '3 คาเคะ: ออกแรงทุ่มจนจบ', '3 Kake: throw through to the end', ['คาเคะ', 'Kake'], GREEN);
    const t = c.beat(5, 'ของจริงสามขั้นต่อกันเป็นจังหวะเดียว', 'In real life the three are one motion'); a.vis(0, t); b.vis(0, t); const [p, q] = duo(c, t, 99); hip(c, p, q, t + 1.2);
  },
  function (c) {
    let t = c.beat(4.8, 'ชิโด: เลี่ยงไม่สู้ ถอยออกนอกเขต จับชุดผิดวิธี', 'Shido: passivity, stepping out, illegal grips'); let [a, b] = duo(c, t, t + 4.8, 'apart'); b.go(t + .5, 0, 4.4, 2, 180); a.go(t + .7, 0, 2, 2, 0); c.text(t + 2.4, t + 4.8, [0, 2.1, 4.2], ['ชิโด', 'Shido'], { size: .3 }); c.whistle(t + 2.4); c.cam(t, [5, 1.9, 1.4], [0, .8, 2]);
    t = c.beat(4.6, 'ห้ามใช้มือจับขาตอนยืนทุ่ม', 'No grabbing the legs from standing'); [a, b] = duo(c, t, t + 4.6); gput(a, b, t + .9, 'shoot', .4); c.text(t + 1.3, t + 4.6, [0, 2.1, 0], ['ผิดกติกา', 'Not allowed'], Object.assign({ size: .26 }, R)); c.whistle(t + 1.4); c.cam(t, ...SIDE);
    t = c.beat(5, 'ชิโดครบ 3 ครั้ง = แพ้ฟาวล์ทันที', 'Three shidos: hansoku-make, you lose'); const r = c.ref(-.9, 0, 90).vis(t, 99), m = c.man('b', .5, .7, -110, 'sad').vis(t, 99); [1, 2, 3].forEach((n, i) => c.text(t + i * .8, i === 2 ? 99 : t + (i + 1) * .8, [0, 2.1, 0], (c.lang === 'en' ? 'Shido ' : 'ชิโด ') + n, i === 2 ? Object.assign({ size: .32 }, R) : { size: .3 })); r.pose(t + 1.7, 'point', .3); void m; c.cam(t, [.3, 1.5, -3.6], [-.2, 1.05, .3]);
  }
];

export const bjj = [
  function (c) {
    let t = c.beat(5, 'สู้บนพื้น ใช้คานงัดและตำแหน่งแทนแรง', 'Ground fighting: leverage over strength'); let [a, b] = duo(c, t, t + 5); gput(a, b, t + .9, 'shoot', .35); gput(a, b, t + 1.35, 'shootLand', .35); gput(a, b, t + 2, 'guardIn', .5); gput(a, b, t + 3, 'side', .6); c.sound(t + 1.7, 'thud'); c.cam(t, [3.3, 1.7, .2], [0, .6, .1]);
    t = c.beat(4.8, 'กี: ใส่ชุด จับชุดได้', 'Gi: jacket on, cloth grips allowed'); [a, b] = duo(c, t, t + 4.8); c.text(t, t + 4.8, [0, 2.1, 0], ['กี', 'Gi'], { size: .28 }); c.cam(t, [3.2, 1.6, .6], [0, 1, 0]);
    t = c.beat(4.8, 'โนกี: เสื้อรัดรูป จับได้แค่ตัว', 'No-gi: rashguard, grip the body only'); const o = { gi: 0, long: 1, trim: '#ffffff', shoe: 0 }; c.man('a', 0, -.42, 0, 'clinch', Object.assign({ kit: '#e5383b', shorts: '#16181f' }, o)).vis(t, 99); c.man('b', 0, .42, 180, 'clinch', Object.assign({ kit: '#2563c9', shorts: '#16181f' }, o)).vis(t, 99); c.text(t, 99, [0, 2.1, 0], ['โนกี', 'No-gi'], { size: .28 });
  },
  function (c) {
    let t; const f = (d, from, to, n, th, en, cam) => { t = c.beat(d, th, en); const [a, b] = duo(c, t, t + d, from); to.forEach((g, i) => gput(a, b, t + .9 + i * .5, g, .45)); c.text(t + .9 + to.length * .5, t + d, [0, to[to.length - 1] === 'back' ? 1.7 : 1.45, .1], n, { size: .34, bg: GREEN }); c.cam(t, ...(cam || LOW)); };
    f(4.6, 'grip', ['shoot', 'shootLand'], '+2', 'เทกดาวน์: ทำให้เขาลงพื้น 2 แต้ม', 'Takedown: 2 points', [[3.3, 1.7, .2], [0, .6, .1]]); f(4.4, 'guardIn', ['side'], '+3', 'ผ่านการ์ด: หลุดจากขาเขา 3 แต้ม', 'Guard pass: 3 points'); f(4.2, 'side', ['knee'], '+2', 'เข่ากดท้อง 2 แต้ม', 'Knee on belly: 2 points'); f(4.2, 'side', ['mount'], '+4', 'คร่อม 4 แต้ม', 'Mount: 4 points'); f(4.2, 'turtle', ['back'], '+4', 'คุมหลังโดยเกี่ยวสองขา 4 แต้ม', 'Back control with both hooks: 4');
    t = c.beat(4.8, 'ต้องค้าง 3 วินาทีถึงได้แต้ม · ล็อกจนยอม = ชนะทันที', 'Hold 3 seconds to score. A submission wins at once'); duo(c, t, 99, 'armbar'); c.text(t + .8, 99, [0, 1.35, .3], ['ยอมแพ้', 'Tap'], Object.assign({ size: .28 }, R)); c.cam(t, [2.2, 1.9, -1.4], [.2, .3, .3]);
  },
  function (c) {
    const f = (g, th, en, lab, cam) => { const t = c.beat(4.4, th, en); duo(c, t, t + 4.4, g); c.text(t, t + 4.4, [0, g === 'back' ? 1.65 : 1.45, .1], lab, { size: .24 }); const k = cam || LOW; c.cam(t, k[0], k[1]).cam(t + .1, [k[0][0] * .86, k[0][1] * 1.05, k[0][2] + 1.3], k[1], 4.2); };
    f('guardIn', 'การ์ด: คนล่างใช้ขาคุมคนบน ยังรุกได้', 'Guard: the bottom player controls with the legs', ['การ์ด', 'Guard']); f('side', 'คุมข้าง: อกกดอก หนีบสะโพกไว้', 'Side control: chest to chest, pin the hips', ['คุมข้าง', 'Side control']); f('knee', 'เข่ากดท้อง: คล่องตัว เปลี่ยนตำแหน่งง่าย', 'Knee on belly: mobile and heavy', ['เข่ากดท้อง', 'Knee on belly']); f('mount', 'คร่อม: นั่งบนลำตัว โจมตีได้ทุกทาง', 'Mount: sit on the torso, attack freely', ['คร่อม', 'Mount']); f('back', 'คุมหลัง: ดีที่สุด เขามองไม่เห็นเรา', 'Back control: the best, they cannot see you', ['คุมหลัง', 'Back control'], [[2.6, 1.5, 1.6], [0, .5, .2]]);
  },
  function (c) {
    let t = c.beat(4.8, 'รัดคอจากหลัง: แขนรอบคอ บีบสองข้างคอ', 'Rear naked choke: arm around, squeeze both sides'); duo(c, t, t + 4.8, 'back'); c.cam(t, [2.1, 1.35, 1.7], [0, .6, .2]).cam(t + .3, [1.5, 1.2, 1.5], [0, .7, .15], 4); c.text(t, t + 4.8, [0, 1.5, .2], ['รัดคอจากหลัง', 'Rear naked choke'], { size: .16 });
    t = c.beat(4.8, 'อาร์มบาร์: หนีบแขน ยกสะโพกดันข้อศอก', 'Armbar: trap the arm, lift the hips'); duo(c, t, t + 4.8, 'armbar'); c.cam(t, [2.2, 1.9, -1.4], [.2, .3, .3]); c.text(t, t + 4.8, [0, 1.3, .3], ['อาร์มบาร์', 'Armbar'], { size: .2 });
    t = c.beat(4.8, 'สามเหลี่ยม: ขาล็อกรอบคอกับแขนหนึ่งข้าง จากการ์ด', 'Triangle: legs around the neck and one arm, from guard'); const [a, b] = duo(c, t, t + 4.8, 'guardIn'); a.pose(t + .8, 'offBal', .01); a.ps.pop(); a.ps.pop(); b.pose(t + 1, 'armbarTop', .7); a.pose(t + 1, 'hurtBody', .01); a.ps = a.ps.filter((q) => q.t < t + .9); c.text(t, t + 4.8, [0, 1.4, -.1], ['สามเหลี่ยม', 'Triangle'], { size: .2 }); c.cam(t, ...LOW);
    t = c.beat(4.6, 'โดนแล้วทนไม่ไหว ตบทันที', 'Caught? Tap straight away'); const [p, q] = duo(c, t, 99, 'armbar'); [1, 1.3, 1.6].forEach((k) => { q.pose(t + k, 'lie', .12).pose(t + k + .14, 'tapped', .12); c.sound(t + k + .2, 'tap'); }); p.pose(t + 2.4, 'seated', .5); c.text(t + 1.2, 99, [0, 1.3, .2], ['ตบ = ยอมแพ้', 'Tap = stop'], { size: .24, bg: GREEN }); c.cam(t, [2.4, 1.8, 1.6], [.1, .3, .2]);
  },
  function (c) {
    let t = c.beat(5.4, 'ขาว ฟ้า ม่วง น้ำตาล ดำ ใช้เวลาราว 8–10 ปี', 'White, blue, purple, brown, black: about 8–10 years'); [['#f4f3ee', 'ขาว', 'White'], ['#2563c9', 'ฟ้า', 'Blue'], ['#7a3fb0', 'ม่วง', 'Purple'], ['#6b3e22', 'น้ำตาล', 'Brown'], ['#16181f', 'ดำ', 'Black']].forEach((k, i) => { const m = c.man('a', 0, -1.8 + i * .9, 90, 'idle', { belt: k[0] }).vis(t, t + 5.4); c.tag(t + i * .5, t + 5.4, m, [k[1], k[2]], { size: .18, bg: k[0], color: i ? '#fff' : '#101a2e', dy: .2 }); }); c.cam(t, [4.5, 1.5, 0], [0, .95, 0]);
    t = c.beat(4.8, 'โรลลิ่ง: ซ้อมปล้ำจริงกับคู่ฝึก', 'Rolling: live sparring with a partner'); const [a, b] = duo(c, t, t + 4.8, 'guardIn'); gput(a, b, t + 1.2, 'side', .6); gput(a, b, t + 2.6, 'mount', .6); c.cam(t, ...LOW);
    t = c.beat(4.6, 'ตบเร็ว ตบบ่อย ไม่น่าอาย ได้ซ้อมต่อพรุ่งนี้', 'Tap early, tap often, train again tomorrow'); const q = duo(c, t, 99, 'armbar')[1]; [1, 1.3, 1.6].forEach((k) => q.pose(t + k, 'lie', .12).pose(t + k + .14, 'tapped', .12)); c.cam(t, [2.4, 1.8, 1.6], [.1, .3, .2]);
  },
  function (c) {
    let t = c.beat(5.4, 'ตำแหน่งมาก่อนการล็อก: ไต่ขึ้นทีละขั้น', 'Position before submission: climb step by step'); const [a, b] = duo(c, t, t + 5.4, 'guardIn'); gput(a, b, t + 1, 'side', .6); gput(a, b, t + 2.4, 'mount', .6); gput(a, b, t + 3.9, 'armbar', .6); [['การ์ด', 'Guard'], ['คุมข้าง', 'Side'], ['คร่อม', 'Mount'], ['ล็อก', 'Submit']].forEach((k, i) => c.text(t + [0, 1, 2.4, 3.9][i], t + [1, 2.4, 3.9, 5.4][i], [0, 1.45, .1], k, { size: .26, bg: i === 3 ? GREEN : Y })); c.cam(t, ...LOW);
    t = c.beat(4.8, 'คนบน: ต้องผ่านขาออกไปด้านข้าง', 'Top: get past the legs to the side'); const [p, q] = duo(c, t, t + 4.8, 'guardIn'); gput(p, q, t + 1.2, 'side', .9); c.path(t + .4, t + 4.8, [[-.2, .5, -.7], [-1, .6, -.4], [-1, .5, .3]], Y, .02); 
    t = c.beat(4.8, 'คนล่าง: พลิกขึ้นมาเป็นคนบน (สวีป) 2 แต้ม', 'Bottom: sweep to the top for 2 points'); const [x, y] = duo(c, t, 99, 'guardIn'); y.go(t + 1.2, 0, -.05, .6, 'keep').pose(t + 1.2, 'mountTop', .6); x.pose(t + 1.2, 'lieFlat', .6).go(t + 1.2, 0, -.1, .6, 'keep').face(t + 1.2, 0, .6); c.text(t + 1.9, 99, [0, 1.45, 0], '+2', { size: .34, bg: GREEN });
  },
  function (c) {
    let t = c.beat(5, 'IBJJF: ใส่ชุด นับแต้มตั้งแต่ต้น', 'IBJJF: gi, points from the start'); let [a, b] = duo(c, t, t + 5); gput(a, b, t + 1.2, 'shoot', .4); gput(a, b, t + 1.7, 'shootLand', .4); c.text(t, t + 2, [0, 2.1, 0], 'IBJJF', { size: .3 }); c.text(t + 2.1, t + 5, [0, 1.6, .2], '+2', { size: .34, bg: GREEN }); c.cam(t, [3.3, 1.7, .2], [0, .7, .1]);
    t = c.beat(5, 'ADCC: ไม่ใส่ชุด ช่วงแรกยังไม่นับแต้ม เน้นล็อก', 'ADCC: no-gi, no points early, hunt submissions'); const o = { gi: 0, long: 1, trim: '#ffffff' }, P = GRIPS.guardIn; c.man('a', P[0][1], P[0][2], P[0][3], P[0][0], Object.assign({ kit: '#e5383b', shorts: '#16181f' }, o)).vis(t, t + 5); c.man('b', P[1][1], P[1][2], P[1][3], P[1][0], Object.assign({ kit: '#2563c9', shorts: '#16181f' }, o)).vis(t, t + 5); c.text(t, t + 5, [0, 1.5, 0], 'ADCC', { size: .3 }); c.cam(t, ...LOW);
    t = c.beat(4.8, 'ล็อกขาบางท่า IBJJF ห้ามหรือจำกัดตามระดับสาย', 'IBJJF limits some leg locks by belt'); [a, b] = duo(c, t, 99, 'guardIn'); c.zone(t, 99, [-.5, -.8, .5, .1], RED, .4); c.text(t, 99, [0, 1.5, 0], ['ล็อกขา', 'Leg locks'], Object.assign({ size: .24 }, R));
  }
];
