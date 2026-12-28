/* sport-clips-ball.js — บทคลิปสอนกีฬาลูกบอลและไม้ (ฟุตบอล บาส วอลเลย์ แบด เทนนิส ปิงปอง)
   CLIPS[กีฬา][ลำดับบทเรียน] = function(c){…} ลำดับต้องตรงกับ items ใน sports-data.js · c.beat(วินาที, ไทย, อังกฤษ) = หนึ่งคำบรรยาย */
import { T } from './sport-3d.js';
import { Y, RED, BLUE, GREEN, WHITE } from './sport-clip.js';

const dark = { color: '#ffffff', bg: '#16243f' };
const big = (o) => Object.assign({ size: .6 }, o);
/* จัดทีมฟุตบอล 4-4-2 (ฝั่ง z บวก = แดนตัวเอง หันไป -z) */
const F442 = [[0, 50], [-22, 36], [-8, 39], [8, 39], [22, 36], [-22, 20], [-8, 23], [8, 23], [22, 20], [-7, 7], [7, 7]];
const keeper = { kit: '#ffb020', shorts: '#16181f', sock: '#ffb020', shoe: '#16181f', trim: '#16181f' };

export const football = [
  function (c) { // รู้จักฟุตบอล
    let t = c.beat(4.5, 'สองทีม ทีมละ 11 คน รวมผู้รักษาประตู', 'Two teams of 11, goalkeepers included');
    F442.forEach((p, i) => { c.man('a', p[0], p[1], 180, 'idle', i ? null : keeper); c.man('b', -p[0], -p[1], 0, 'idle', i ? null : Object.assign({}, keeper, { kit: '#35d07f', sock: '#35d07f' })); });
    c.cam(t, [26, 15, 36], [0, 0, 4]).cam(t + .1, [14, 7, 20], [0, 0, 2], 4.3); const b = c.ball(0, .115, 0);
    t = c.beat(4, 'ครึ่งละ 45 นาที รวม 90 นาที แล้วบวกเวลาทดท้ายครึ่ง', '45 minutes each half, plus stoppage time');
    c.text(t, t + 4, [0, 4.2, 0], '45 + 45', { size: 2.4 }); c.cam(t, [14, 8, 18], [0, 1.5, 0]).whistle(t + .3);
    t = c.beat(5, 'ใช้เท้า หัว ลำตัวได้ ห้ามใช้มือหรือแขน', 'Feet, head and body are fine. No hands or arms');
    const m = c.man('a', 2, -40, 180, 'idle').vis(t, 99), d = c.man('b', -1.6, -44, 20, 'ready').vis(t, 99), g = c.man('b', 0, -51.9, 0, 'ready', keeper).vis(t, 99); b.put(t, [2, .115, -40.6]);
    c.cam(t, [6.5, 2.6, -34.5], [0, 1, -46]); m.hit(t + 1.6, 'kick'); b.fly(t + 1.6, t + 2.35, [2.9, 1.7, -52.6], .5).fly(t + 2.35, t + 2.8, [2.9, .12, -53.4]); g.go(t + 1.7, -1.2, -51.8, .6, 'keep').pose(t + 1.7, 'diveR', .35); m.pose(t + 2.5, 'cheer', .3).jump(t + 3.1, .4);
    t = c.beat(4, 'บอลต้องข้ามเส้นประตูทั้งลูก จึงนับเป็นประตู', 'The whole ball must cross the goal line to count');
    c.balls[0].vis(0, t); const b2 = c.ball(.3, .115, -52.5).vis(t, 99); c.cam(t, [1.7, 1.1, -52.5], [0, .1, -52.5]); b2.fly(t + 1.6, t + 2.2, [.3, .115, -52.86]);
    c.text(t, t + 1.8, [.3, .6, -52.5], ['ยังไม่เข้า', 'No goal'], { size: .16, bg: '#ff4d4d', color: '#fff' }); c.text(t + 2.2, t + 4, [.3, .6, -52.8], ['ประตู', 'Goal'], { size: .18, bg: GREEN }); [m, d, g].forEach((a) => a.vis(a.show[0], t));
  },
  function (c) { // ล้ำหน้า + ใบเหลืองแดง
    let t = c.beat(4.6, 'ดูจังหวะที่เพื่อนส่งบอล ไม่ใช่จังหวะที่รับบอล', 'Judge it when the pass is played, not when it arrives');
    const p = c.man('a', 3, -20, 180), f = c.man('a', -4, -36.5, 180, 'ready'), d1 = c.man('b', -1.5, -33, 0, 'ready'), d2 = c.man('b', 6, -33, 0, 'ready'), g = c.man('b', 0, -51.5, 0, 'ready', keeper), b = c.ball(3, .115, -20.6);
    c.cam(t, [12, 6.5, -22], [0, 0, -34]); p.hit(t + 2.4, 'kickIn'); b.fly(t + 2.4, t + 4, [-4, .115, -37.4], 1.2); f.pose(t + 2.6, 'idle');
    t = c.beat(4.6, 'กองหน้าอยู่เลยกองหลังตัวรองสุดท้ายและเลยบอล = ล้ำหน้า', 'Beyond the second-last defender and the ball: offside');
    c.zone(t, t + 4.6, [-34, -52.5, 34, -33.4], RED, .3); c.zone(t, t + 9.2, [-34, -33.4, 34, -33.2], Y, .95); c.tag(t, t + 4.6, f, ['ล้ำหน้า', 'Offside'], big({ bg: RED, color: '#fff', size: .8 })); c.whistle(t + .3); c.cam(t, [7, 4.2, -38.5], [-1, .4, -35], 1);
    t = c.beat(4.6, 'ยืนเสมอแนวหรือหลังแนว แล้ววิ่งหลังบอลออกจากเท้า = ไม่ล้ำหน้า', 'Level or behind, then run after the pass: onside');
    f.go(t - .01, -4, -32.4, .01, 180); b.put(t, [3, .115, -20.6]); p.hit(t + 1.2, 'kickIn'); b.fly(t + 1.2, t + 2.9, [-4, .115, -40], 1.4); f.go(t + 1.25, -4, -39.4, 1.7); c.tag(t, t + 4.6, f, ['ไม่ล้ำหน้า', 'Onside'], big({ bg: GREEN, size: .8 }));
    t = c.beat(4, 'ใบเหลือง = เตือน สองใบในเกมเดียวเท่ากับใบแดง', 'Yellow is a caution. Two yellows make a red');
    const r = c.ref(0, 0, 0).vis(t, 99), x = c.man('a', .5, 1.7, 190, 'sad').vis(t, 99); c.cam(t, [-2.2, 1.7, 3.6], [.1, 1.25, .5]); r.pose(t + .5, 'card', .3); [p, f, d1, d2, g].forEach((a) => a.vis(0, t)); b.vis(0, t);
    card(c, r, t + .6, t + 4, Y); c.whistle(t + .2);
    t = c.beat(4, 'ใบแดง = ออกจากสนามทันที ทีมเล่นขาดคน', 'Red means off at once, and the team plays short');
    card(c, r, t, t + 4, '#e5232b'); x.go(t + 1, 4.5, 4, 2.8);
  },
  function (c) { // 4-4-2
    const m = F442.map((p, i) => c.man('a', p[0], p[1], 180, 'idle', Object.assign({ size: 2.6 }, i ? null : keeper))); let t = c.beat(3.6, 'แผน 4-4-2 นับจากกองหลังขึ้นไปหากองหน้า', '4-4-2 counts from the back to the front');
    c.cam(t, [0, 46, 58], [0, 0, 24]).cam(t + .2, [0, 38, 50], [0, 0, 24], 3); m.forEach((a, i) => c.ring(t, 99, F442[i][0], F442[i][1], 1.5, i ? WHITE : '#ffb020'));
    const row = (d, ids, z, th, en, s, col) => { t = c.beat(d, th, en); ids.forEach((i) => c.ring(t, t + d, F442[i][0], F442[i][1], 2.4, col)); c.text(t, t + d, [0, 5, z], s, { size: 2.6, bg: col }); };
    row(3.8, [1, 2, 3, 4], 37, 'กองหลัง 4 คน กันไม่ให้คู่แข่งถึงประตู', 'Four defenders protect the goal', ['กองหลัง 4', 'Defenders 4'], BLUE);
    row(3.8, [5, 6, 7, 8], 21, 'กองกลาง 4 คน เชื่อมเกมรับกับเกมรุก', 'Four midfielders link defence and attack', ['กองกลาง 4', 'Midfield 4'], GREEN);
    row(3.8, [9, 10], 7, 'กองหน้า 2 คน หน้าที่หลักคือทำประตู', 'Two forwards are there to score', ['กองหน้า 2', 'Forwards 2'], Y);
    t = c.beat(4.4, 'เปลี่ยนแผนได้ตามเกม เช่น 4-3-3 หรือ 3-5-2', 'Shapes can change: 4-3-3 or 3-5-2'); c.fx.forEach((f) => { if (f.t1 === 99) f.t1 = t; });
    [[0, 50], [-22, 36], [-8, 39], [8, 39], [22, 36], [-20, 8], [-11, 23], [0, 26], [11, 23], [0, 5], [20, 8]].forEach((q, i) => m[i].go(t + .3, q[0], q[1], 1.8, 180)); c.text(t + 1.6, t + 4.4, [0, 5, 22], '4-3-3', { size: 3.4 });
  },
  function (c) { // เตะ 3 แบบ
    const kick = (d, mv, th, en, lab, foot, end, peak) => {
      const t = c.beat(d, th, en), m = c.man('a', .15, .75, 180).vis(t, t + d), b = c.ball(0, .115, 0).vis(t, t + d); m.go(t + .4, .15, .42, .5, 180).hit(t + 1.5, mv); b.fly(t + 1.5, t + 2.5, end, peak);
      c.cam(t, [-1.5, .75, .5], [0, .3, .1]).cam(t + 1.45, [-2.6, 1.6, 3.6], [0, .7, -4], .7); c.text(t, t + 1.5, [.05, .62, .02], lab, { size: .13 }); c.sound(t + 1.5, 'kick'); return [t, b];
    };
    kick(4.6, 'kick', 'หลังเท้า: แรงที่สุด ใช้ยิงประตูหรือส่งไกล', 'Instep: most power, for shots and long balls', ['เชือกรองเท้า', 'Laces'], 0, [0, 2.4, -22], 1);
    let r = kick(4.6, 'kickIn', 'ข้างเท้าด้านใน: แม่นที่สุด ใช้ส่งบอล', 'Inside: most accurate, for passing', ['ข้างเท้าด้านใน', 'Inside of foot'], 0, [0, .115, -13], 0); c.man('a', 0, -13.6, 0, 'ready').vis(r[0], r[0] + 4.6);
    r = kick(4.6, 'kickOut', 'ข้างเท้าด้านนอก: บอลหมุนและโค้งหนี', 'Outside: spins and bends away', ['ข้างเท้าด้านนอก', 'Outside of foot'], 0, [3.5, 1.4, -20], 1.2); c.path(r[0] + 1.5, r[0] + 4.6, [[0, .2, -.5], [-1.4, 1.7, -7], [-.4, 2.2, -14], [3.5, 1.4, -20]], Y, .05); r[1].vis(r[0], r[0] + 1.52);
    const b = c.ball(0, .115, 0).vis(r[0] + 1.5, r[0] + 4.6); b.fly(r[0] + 1.5, r[0] + 1.9, [-1.4, 1.7, -7], .3).fly(r[0] + 1.9, r[0] + 2.3, [-.4, 2.2, -14], .2).fly(r[0] + 2.3, r[0] + 2.7, [3.5, 1.4, -20], .1);
    const t = c.beat(3.6, 'ทุกแบบ: เท้าหลักวางข้างบอล ตามองบอล', 'Every kick: plant beside the ball, eyes on it'); const m = c.man('a', .15, .42, 180, 'kickBack').vis(t, 99); c.ball(0, .115, 0).vis(t, 99); c.cam(t, [1.9, .9, .9], [0, .55, .2]); c.ring(t, 99, .24, .3, .24, Y); void m;
  },
  function (c) { // เริ่มเกมใหม่
    let t = c.beat(4.8, 'บอลออกข้าง = ทุ่ม สองมือข้ามหัว เท้าติดพื้นทั้งคู่', 'Out over the side: throw-in, two hands, both feet down');
    const a = c.man('a', 34.25, 0, -90, 'throwBack').vis(t, t + 4.8), b = c.ball(34, 2, 0).vis(t, t + 4.8).hold(t, a, 'LR'); const q = c.man('a', 27, 2, 90, 'ready').vis(t, t + 4.8); a.pose(t + 1.7, 'throwIn', .16); b.fly(t + 1.86, t + 2.7, [27.4, 1, 1.9], .5).fly(t + 2.7, t + 3.1, [27.6, .12, 2]); c.cam(t, [31, 2, 5.4], [31.5, 1, 0]); void q;
    t = c.beat(4.8, 'ฝ่ายรับทำออกหลังเส้นประตู = เตะมุม', 'Defender puts it behind: corner kick');
    let k = c.man('a', 34.5, -53.1, -70).vis(t, t + 4.8), h = c.man('a', 2.5, -46.5, 60, 'ready').vis(t, t + 4.8), d = c.man('b', .6, -48, 30, 'ready').vis(t, t + 4.8), g = c.man('b', 0, -52, 30, 'ready', keeper).vis(t, t + 4.8), l = c.ball(33.8, .115, -52.2).vis(t, t + 4.8);
    k.hit(t + 1.3, 'kick'); l.fly(t + 1.3, t + 2.9, [2.5, 2.35, -47], 5).fly(t + 2.9, t + 3.4, [-2.6, 1.2, -52.9], 0); h.pose(t + 2.4, 'headBack', .3).jump(t + 2.95, .5, .9).pose(t + 2.82, 'head', .1); g.pose(t + 3, 'diveL', .4); c.cam(t, [38, 4.5, -46], [16, .5, -51]).cam(t + 1.9, [9, 3.2, -39.5], [.5, 1.2, -50], .9); void d;
    t = c.beat(4.2, 'ฝ่ายรุกทำออกเอง = เตะจากเขตประตู', 'Attacker puts it behind: goal kick');
    g = c.man('b', 4, -48.4, 0, 'idle', keeper).vis(t, t + 4.2); l = c.ball(4, .115, -47.4).vis(t, t + 4.2); g.go(t + .5, 4, -47.85, .5, 0).hit(t + 1.5, 'kick'); l.fly(t + 1.5, t + 3.6, [0, 1, -5], 8); c.zone(t, t + 4.2, [-9.16, -52.5, 9.16, -47], Y, .35); c.cam(t, [12, 4, -40], [3, .8, -49]);
    t = c.beat(4.8, 'ฟาวล์หนัก = ฟรีคิกตรง ยิงเข้าประตูได้เลย', 'Direct free kick: you may shoot at once');
    k = c.man('a', 3.4, -29.2, 190).vis(t, t + 4.8); l = c.ball(3, .115, -30).vis(t, t + 4.8); [-1, 0, 1, 2].forEach((i) => c.man('b', .9 + i * .55, -39.15, 0, 'wai', { long: 0 }).vis(t, t + 4.8)); g = c.man('b', -1, -52, 0, 'ready', keeper).vis(t, t + 4.8);
    k.hit(t + 1.6, 'kick'); l.fly(t + 1.6, t + 2.7, [3, 2, -52.8], 2.2); g.pose(t + 2, 'diveL', .5).go(t + 2, 1.4, -52, .6, 'keep'); c.text(t, t + 4.8, [1.2, 3, -39.1], ['ห่าง 9.15 ม.', '9.15 m'], { size: .7 }); c.cam(t, [7.6, 3, -24.5], [1, 1, -42]);
    t = c.beat(4.8, 'ฟาวล์ในเขตโทษตัวเอง = จุดโทษ เหลือแค่ผู้รักษาประตู', 'Foul in your own box: penalty, keeper alone');
    k = c.man('a', .4, -39.6, 180).vis(t, 99); l = c.ball(0, .115, -41.5).vis(t, 99); g = c.man('b', 0, -52.4, 0, 'ready', keeper).vis(t, 99); k.go(t + 1, .2, -41, .6, 180).hit(t + 1.95, 'kick'); l.fly(t + 1.95, t + 2.5, [-2.9, .5, -52.9], .1); g.pose(t + 2, 'diveL', .4).go(t + 2, 1.6, -52.4, .5, 'keep'); c.zone(t, 99, [-20.16, -52.5, 20.16, -36], RED, .22); c.cam(t, [3.4, 2.3, -35.6], [0, .9, -48]); c.whistle(t + .4);
  },
  function (c) { // เพรส
    const a = [[0, -26], [-9, -30], [9, -30], [-4, -20], [5, -19]], b = [[0, -45], [-10, -42], [10, -42], [-5, -34], [6, -33]];
    let t = c.beat(5, 'เพรสสูง: ไล่บีบตั้งแต่แดนเขา แย่งคืนให้เร็ว', 'High press: hunt the ball in their half');
    c.zone(t, t + 5, [-34, -52.5, 34, -17], RED, .28); const A = a.map((p) => c.man('a', p[0], p[1], 180, 'ready', { size: 1.6 })), B = b.map((p) => c.man('b', p[0], p[1], 0, 'ready', { size: 1.6 })), l = c.ball(0, .115, -44.4).feet(t, B[0]); c.cam(t, [20, 17, -12], [0, 0, -36]);
    A[0].go(t + .6, .3, -43, 2.4); A[1].go(t + .6, -8.4, -40.6, 2); A[2].go(t + .6, 8.4, -40.6, 2); A[3].go(t + .6, -4, -33, 2); A[4].go(t + .6, 5, -32, 2); l.fly(t + 3, t + 3.6, [2.5, .115, -41]); A[2].go(t + 3, 3, -41, .8);
    t = c.beat(5, 'บล็อกต่ำ: ถอยแน่นหน้าประตูตัวเอง รอสวนกลับ', 'Low block: sit deep and compact, then counter');
    A.concat(B).forEach((m) => m.vis(0, t)); l.vis(0, t); c.zone(t, 99, [-20, 34, 20, 52.5], BLUE, .32); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) c.man('a', -9 + i * 6, 37 + r * 6, 180, 'ready', { size: 1.6 }).vis(t, 99); const o = [[0, 26], [-12, 30], [12, 30]].map((p) => c.man('b', p[0], p[1], 0, 'idle', { size: 1.6 }).vis(t, 99)); c.ball(0, .115, 27).vis(t, 99).fly(t + 1, t + 2, [-12, .115, 30.7]).fly(t + 2.6, t + 4.2, [12, .115, 30.7]); void o; c.cam(t, [22, 18, 16], [0, 0, 38]);
    c.beat(4, 'นำอยู่มักถอยรับ ตามหลังมักเพรส', 'Leading teams often drop. Chasing teams press'); c.cam(t + 5, [0, 30, 16], [0, 0, 38], 3.5);
  },
  function (c) { // โหม่ง/ปะทะ
    let t = c.beat(4.6, 'โหม่งด้วยหน้าผาก ลืมตา เกร็งคอ', 'Head it with the forehead, eyes open, neck firm');
    let a = c.man('a', 0, 0, 180, 'ready').vis(t, t + 4.6), b = c.ball(1.6, 3.2, -9).vis(t, t + 4.6); b.fly(t + .4, t + 2, [0, 2.26, -.24], 1.4).fly(t + 2, t + 3, [-1, .6, -10], .3); a.pose(t + 1.4, 'headBack', .3).jump(t + 1.98, .52, .9).pose(t + 1.88, 'head', .12).pose(t + 2.5, 'ready'); c.cam(t, [2.6, 1.9, 1.6], [0, 1.6, -.4]); c.sound(t + 2, 'kick');
    t = c.beat(4.6, 'เข้าปะทะแบบยืน: สอดเท้าเข้าบอล ไม่ล้มตัว', 'Standing tackle: foot to the ball, stay up');
    a = c.man('b', 0, 2.4, 180).vis(t, t + 4.6); let d = c.man('a', .15, -2.4, 0, 'ready').vis(t, t + 4.6); b = c.ball(0, .115, 1.9).vis(t, t + 4.6).feet(t, a); a.go(t + .2, 0, .5, 1.3, 180); d.go(t + .6, .15, -.75, .9, 0).pose(t + 1.3, 'tackle', .22).pose(t + 2.2, 'ready'); b.fly(t + 1.55, t + 2.3, [-2, .115, -.6]); a.pose(t + 1.6, 'hurt', .3); c.cam(t, [4, 1.7, -1], [0, .7, 0]);
    t = c.beat(4.6, 'สไลด์ต้องโดนบอลก่อนขา', 'A slide must touch the ball before the leg');
    a = c.man('b', 0, 3, 180).vis(t, t + 4.6); d = c.man('a', 3.2, -1.2, -80, 'ready').vis(t, t + 4.6); b = c.ball(0, .115, 2.5).vis(t, t + 4.6).feet(t, a); a.go(t, 0, .2, 1.7, 180); d.go(t + .4, 1.05, -.45, 1.3, -80).pose(t + 1.2, 'slide', .3); b.fly(t + 1.7, t + 2.6, [-3.4, .115, -1]); a.jump(t + 1.95, .45, .7).go(t + 1.7, -.3, -2.4, 1.1, 180); c.cam(t, [1.2, 1.4, -4.6], [.3, .5, 0]);
    t = c.beat(4.6, 'โดนขาก่อนบอล หรือเข้าจากหลัง = ฟาวล์ อาจได้ใบ', 'Leg first, or from behind: a foul, maybe a card');
    a = c.man('b', 0, 2, 180).vis(t, 99); d = c.man('a', .3, 5, 180, 'ready').vis(t, 99); b = c.ball(0, .115, 1.5).vis(t, 99).feet(t, a); a.go(t, 0, -.6, 1.6, 180).pose(t + 1.5, 'offBal', .2).pose(t + 1.7, 'fallSide', .4); d.go(t, .3, 1.1, 1.4, 180).pose(t + 1.1, 'slide', .3); b.fly(t + 1.6, t + 3, [1.5, .115, -4]); const r = c.ref(-2.4, -1, 70).vis(t, 99); r.pose(t + 2.2, 'card', .3); card(c, r, t + 2.3, 99, Y); c.whistle(t + 1.8); c.cam(t, [3.8, 1.9, -3.6], [-.4, .8, .4]);
  }
];
/* ใบเหลือง/แดงในมือกรรมการ */
export function card(c, r, t0, t1, color) { const m = new T.Mesh(new T.PlaneGeometry(.17, .24), new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false })); m.position.set(0, -.2, 0); r.a.arm.R.hand.add(m); c.fx.push({ t0, t1, o: m, s: m.scale.clone() }); m.visible = false; return m; }

/* ───── บาสเกตบอล (ห่วงที่ z = 12.425 สูง 3.05) ───── */
const HOOP = [0, 3.05, 12.425];
const shotAt = (c, b, m, t, miss) => { m.hit(t, 'shoot').jump(t + .02, .32, .7); const d = Math.hypot(m.x, 12.425 - m.z), T1 = t + .55 + d * .075; b.fly(t, T1, miss ? [.28, 3.12, 12.3] : HOOP, .7 + d * .19); if (!miss) b.fly(T1, T1 + .5, [0, .125, 12.4], .05).fly(T1 + .5, T1 + .9, [.2, .125, 12.1], .35); c.sound(T1, miss ? 'rim' : 'net'); return T1; };
const F5 = [[0, 3.4], [-5.2, 6], [5.4, 8], [-3, 9.4], [1.6, 10.6]];
export const basketball = [
  function (c) {
    let t = c.beat(4.4, 'ทีมละ 5 คน โยนบอลลงห่วงของอีกฝ่าย', 'Five a side. Put the ball in their basket');
    const A = F5.map((p) => c.man('a', p[0], p[1], 0, 'ready')); F5.forEach((p) => c.man('b', p[0] * .86, p[1] + 1.1, 180, 'guardUp')); const b = c.ball(0, 1, 3).dribble(0, A[0]); A[0].pose(0, 'dribble', .01); c.cam(t, [12, 7.5, -3], [0, .6, 8]).cam(t + .1, [9, 5, -1], [0, .8, 8], 4);
    t = c.beat(4.2, 'ยิงในเส้น 3 คะแนน ได้ 2 แต้ม', 'Inside the arc: 2 points'); c.acts.forEach((a) => a.vis(0, t)); b.vis(0, t);
    let m = c.man('a', 2.2, 8.4, -28, 'hold').vis(t, t + 4.2), l = c.ball(0, 1, 0).vis(t, t + 4.2).hold(t, m, 'LR'); shotAt(c, l, m, t + 1.3); c.text(t + 2.4, t + 4.2, [1.6, 3.5, 12.4], '+2', { size: .7 }); c.cam(t, [6.4, 2.4, 6], [.6, 1.9, 11]);
    t = c.beat(4.4, 'ยิงนอกเส้น ได้ 3 แต้ม', 'Outside the arc: 3 points');
    m = c.man('a', 3.4, 5.6, -26, 'hold').vis(t, t + 4.4); l = c.ball(0, 1, 0).vis(t, t + 4.4).hold(t, m, 'LR'); shotAt(c, l, m, t + 1.4); c.text(t + 2.6, t + 4.4, [1.6, 3.5, 12.4], '+3', { size: .8 }); c.cam(t, [8.4, 3, 3], [.6, 1.7, 9.6]);
    t = c.beat(4.4, 'ลูกโทษ ได้ลูกละ 1 แต้ม', 'Free throws: 1 point each');
    m = c.man('a', 0, 7.95, 0, 'hold').vis(t, t + 4.4); l = c.ball(0, 1, 0).vis(t, t + 4.4).hold(t, m, 'LR'); [[-2.7, 10.6, 90], [2.7, 10.6, -90], [2.7, 9.4, -90]].forEach((p, i) => c.man(i % 2 ? 'a' : 'b', p[0], p[1], p[2], 'ready').vis(t, t + 4.4)); shotAt(c, l, m, t + 1.5); c.text(t + 2.6, t + 4.4, [1.4, 3.5, 12.4], '+1', { size: .6 }); c.cam(t, [4.6, 2.6, 5.4], [0, 1.7, 11]);
    t = c.beat(3.8, 'เล่น 4 ควอเตอร์ ควอเตอร์ละ 10 นาที (NBA 12 นาที)', 'Four 10-minute quarters (12 in the NBA)'); c.text(t, 99, [0, 2.4, 0], '4 × 10', { size: 1.6 }); c.cam(t, [7, 4.4, -9], [0, 1.4, 0]).cam(t, [5, 3.4, -7.5], [0, 1.6, 0], 3.6);
  },
  function (c) {
    let t = c.beat(4.2, 'เดินหรือวิ่งกับบอล ต้องเลี้ยงกระทบพื้นตลอด', 'Moving with the ball? Keep dribbling');
    let m = c.man('a', -4, 6, 90, 'dribble').vis(t, t + 4.2), b = c.ball(0, 1, 0).vis(t, t + 4.2).dribble(t, m); m.go(t + .3, 3, 6, 3.4, 90); c.cam(t, [-2, 1.7, 1.4], [-1.4, .8, 6]).cam(t + .3, [2.4, 1.7, 1.4], [2, .8, 6], 3.4);
    t = c.beat(4.4, 'ถือบอลเดินโดยไม่เลี้ยง = แทรเวลลิง เสียบอล', 'Walking with the ball: travelling');
    m = c.man('a', -2.4, 6, 90, 'hold').vis(t, t + 4.4); b = c.ball(0, 1, 0).vis(t, t + 4.4).hold(t, m, 'LR'); m.go(t + .4, .8, 6, 1.8, 90); [0, 1, 2].forEach((i) => c.ring(t + .8 + i * .5, t + 4.4, -1.5 + i * .95, 6 + (i % 2 ? .14 : -.14), .22, RED)); c.tag(t + 2, t + 4.4, m, ['แทรเวลลิง', 'Travelling'], { bg: RED, color: '#fff' }); c.whistle(t + 2); c.cam(t, [.4, 1.8, 1.8], [-.6, .9, 6]);
    t = c.beat(4.6, 'หยุดเลี้ยงแล้วเลี้ยงใหม่ = ดับเบิลดริบเบิล เสียบอล', 'Stop, then dribble again: double dribble');
    m = c.man('a', -1.6, 6, 60, 'dribble').vis(t, t + 4.6); b = c.ball(0, 1, 0).vis(t, t + 4.6).dribble(t, m).hold(t + 1.3, m, 'LR').dribble(t + 2.4, m); m.pose(t + 1.1, 'hold', .25).pose(t + 2.2, 'dribble', .25); c.tag(t + 1.3, t + 2.4, m, ['หยุดเลี้ยง', 'Stopped'], dark); c.tag(t + 2.9, t + 4.6, m, ['ดับเบิลดริบเบิล', 'Double dribble'], { bg: RED, color: '#fff' }); c.whistle(t + 2.9); c.cam(t, [.8, 1.7, 2.4], [-1.4, .9, 6]);
    t = c.beat(4.4, 'ต้องยิงให้โดนห่วงใน 24 วินาที', 'Shoot and hit the rim within 24 seconds');
    m = c.man('a', 2.6, 7.2, -26, 'dribble').vis(t, t + 4.4); b = c.ball(0, 1, 0).vis(t, t + 4.4).dribble(t, m); [3, 2, 1].forEach((n, i) => c.text(t + i * .6, t + (i + 1) * .6, [0, 4.5, 12.8], String(n), { size: .8, bg: '#16181f', color: '#ff5a4d' })); b.hold(t + 1.1, m, 'LR'); m.pose(t + 1, 'hold', .15); shotAt(c, b, m, t + 1.75); c.cam(t, [6.4, 2.3, 4.4], [.6, 2.1, 11]);
    t = c.beat(4, 'ฟาวล์ส่วนตัวครบ 5 ครั้ง (NBA 6) ต้องออกจากเกม', 'Five personal fouls (six in the NBA) and you are out');
    m = c.man('a', 0, 7, 0, 'shootSet').vis(t, 99); const d = c.man('b', .2, 7.75, 180, 'block').vis(t, 99); b = c.ball(0, 1, 0).vis(t, 99).hold(t, m, 'LR'); d.pose(t + .4, 'spike', .25); m.pose(t + .7, 'hurt', .2); c.whistle(t + .8); d.pose(t + 1.7, 'sad', .4).go(t + 2.2, 4, 6, 1.6); c.tag(t + 1.6, 99, d, ['ฟาวล์ 5', '5 fouls'], { bg: RED, color: '#fff' }); c.cam(t, [3.6, 1.9, 3.8], [.8, 1.1, 7.2]);
  },
  function (c) {
    const n = [['PG', 'การ์ดจ่าย', 'Point guard'], ['SG', 'การ์ดยิง', 'Shooting guard'], ['SF', 'ฟอร์เวิร์ดเล็ก', 'Small forward'], ['PF', 'ฟอร์เวิร์ดใหญ่', 'Power forward'], ['C', 'เซ็นเตอร์', 'Center']], sz = [.96, .99, 1.03, 1.07, 1.12], m = F5.map((p, i) => c.man('a', p[0], p[1], 180, 'idle', { size: sz[i] }));
    let t = c.beat(3, '5 ตำแหน่ง เรียงจากไกลห่วงไปใกล้ห่วง', 'Five positions, from far to near the rim'); c.cam(t, [0, 9, -3.4], [0, 0, 8]); m.forEach((a, i) => c.tag(t, t + 3, a, n[i][0], { size: .55 }));
    const say = [['คุมจังหวะ พาบอลขึ้น และจ่ายบอล', 'Runs the offence and passes'], ['ยิงไกลเป็นหลัก', 'The long-range shooter'], ['ทำได้ทุกอย่าง ทั้งยิงและตัดเข้าห่วง', 'All-rounder: shoots and drives'], ['เล่นใกล้ห่วง แข็งแรงทั้งรุกและรับ', 'Strong near the rim at both ends'], ['ตัวสูงสุด รีบาวด์และบล็อก', 'Tallest: rebounds and blocks']], ps = ['dribble', 'shootSet', 'hold', 'boxOut', 'block'];
    m.forEach((a, i) => { t = c.beat(3.2, n[i][1] + ': ' + say[i][0], n[i][2] + ': ' + say[i][1]); c.tag(t, t + 3.2, a, n[i][0], { size: .42 }); a.pose(t + .2, ps[i], .3); c.ring(t, t + 3.2, F5[i][0], F5[i][1], .7); c.cam(t, [F5[i][0] + 1.4, 1.9, F5[i][1] - 3.6], [F5[i][0], 1.2, F5[i][1]], .7); if (i < 3) { const b = c.ball(0, 1, 0).vis(t, t + 3.2); i ? b.hold(t, a, 'LR') : b.dribble(t, a); } });
  },
  function (c) {
    let t = c.beat(4.8, 'ยิงให้โค้ง มุมปล่อยราว 45–52 องศา', 'Arc it: release at about 45–52 degrees');
    let m = c.man('a', 0, 8.2, 0, 'hold').vis(t, t + 9), b = c.ball(0, 1, 0).vis(t, t + 4.8).hold(t, m, 'LR'); const e = shotAt(c, b, m, t + 1.4); c.path(t + 1.5, t + 4.8, [[0, 2.3, 8.4], [0, 3.6, 9.7], [0, 3.95, 11], [0, 3.6, 12], [0, 3.1, 12.42]], GREEN, .03); c.cam(t, [6.6, 2.3, 9.6], [0, 2.2, 10.4]); c.text(e - .5, t + 4.8, [0, 4.35, 10.8], '45–52°', { size: .34, bg: GREEN }); void e;
    t = c.beat(4.2, 'ยิงแบน ปากห่วงที่บอลเห็นจะแคบลง', 'A flat shot sees a much smaller rim'); b = c.ball(0, 1, 0).vis(t, t + 4.2).hold(t, m, 'LR'); m.vis(0, t + 4.2).pose(t, 'hold', .1).hit(t + 1.4, 'shoot'); b.fly(t + 1.4, t + 2.1, [0, 3.13, 12.18], .1).fly(t + 2.1, t + 2.8, [.5, .13, 9.6], .4); c.sound(t + 2.1, 'rim'); c.path(t + 1.5, t + 4.2, [[0, 2.3, 8.4], [0, 2.85, 10.2], [0, 3.13, 12.15]], RED, .03);
    const st = [['ทรงตัว', 'Balance', [0, .1, 0]], ['ตามองห่วง', 'Eyes on the rim', [0, 1.72, 0]], ['ศอกอยู่ใต้บอล', 'Elbow under the ball', [-.2, 1.42, .2]], ['สะบัดข้อมือตาม', 'Follow through', [-.2, 2.1, .1]]];
    m = c.man('a', 0, 8.2, 0, 'shootSet').vis(t + 4.2, 99); b = c.ball(0, 1, 0).vis(t + 4.2, 99).hold(t + 4.2, m, 'LR');
    st.forEach((s, i) => { t = c.beat(2.3, 'จำ 4 จุด: ' + s[0], 'Four checks: ' + s[1]); c.text(t, t + 2.3, [s[2][0] + .55, s[2][1] + .1, 8.2 + s[2][2]], [s[0], s[1]], { size: .16 }); c.cam(t, [1.9, 1.5, 10.6], [0, 1.15, 8.3], .5); if (i === 3) { m.hit(t + .5, 'shoot').pose(t + .9, 'shoot', .01); b.fly(t + .5, t + 1.2, HOOP, 1.2); } });
  },
  function (c) {
    let t = c.beat(4.4, 'พาบอลข้ามครึ่งสนามแล้ว ห้ามพากลับ', 'Once across half-way, you cannot go back');
    let m = c.man('a', 1, -2.4, 0, 'dribble').vis(t, t + 4.4), b = c.ball(0, 1, 0).vis(t, t + 4.4).dribble(t, m); m.go(t + .2, 1, 1.8, 1.3, 0).go(t + 1.8, 1, -1.4, 1.2, 0); c.zone(t, t + 4.4, [-7.5, -14, 7.5, 0], RED, .28); c.whistle(t + 2.8); c.tag(t + 2.8, t + 4.4, m, ['เสียบอล', 'Turnover'], { bg: RED, color: '#fff' }); c.cam(t, [7, 3.6, 4.6], [.6, .6, -.2]);
    t = c.beat(4.8, 'ฝ่ายรุกยืนในเขตใต้ห่วงเกิน 3 วินาทีไม่ได้', 'Attackers get 3 seconds in the paint');
    m = c.man('a', .6, 10.6, 180, 'boxOut').vis(t, t + 4.8); c.zone(t, t + 4.8, [-2.45, 8.2, 2.45, 14], Y, .4); [1, 2, 3].forEach((n, i) => c.tag(t + i * .8 + .3, t + i * .8 + 1.1, m, String(n), { size: .5 })); c.tag(t + 2.7, t + 4.8, m, ['3 วินาที', '3 seconds'], { bg: RED, color: '#fff' }); c.whistle(t + 2.7); c.man('b', .4, 11.6, 180, 'guardUp').vis(t, t + 4.8); c.cam(t, [4.8, 3, 5.6], [.2, .8, 10.8]);
    t = c.beat(4.8, 'บอลขาลงเหนือห่วง ห้ามแตะ แตะ = นับแต้มให้เขา', 'Touching a shot on its way down counts as a basket');
    m = c.man('a', 0, 8, 0, 'hold').vis(t, t + 4.8); b = c.ball(0, 1, 0).vis(t, t + 4.8).hold(t, m, 'LR'); m.hit(t + 1, 'shoot'); const d = c.man('b', -.5, 11.9, 180, 'ready', { size: 1.12 }).vis(t, t + 4.8); d.pose(t + 1.3, 'block', .3).jump(t + 1.85, 1.05, 1); b.fly(t + 1, t + 1.85, [-.25, 3.45, 12], 1.1).fly(t + 1.85, t + 2.6, [-3, .13, 9]); c.whistle(t + 2); c.text(t + 2.2, t + 4.8, [0, 4.4, 12.6], ['นับแต้ม +2', 'Counts: +2'], { size: .42 }); c.cam(t, [4.8, 2.6, 7], [0, 2.1, 11.4]);
    t = c.beat(4.6, 'ฟาวล์ทีมครบ 5 ในควอเตอร์ อีกฝ่ายได้ยิงโทษทุกครั้ง', 'Past the team-foul limit, every foul gives free throws');
    m = c.man('a', 0, 7.95, 0, 'hold').vis(t, t + 4.6); b = c.ball(0, 1, 0).vis(t, t + 4.6).hold(t, m, 'LR'); shotAt(c, b, m, t + 1.6); c.text(t, t + 4.6, [0, 4.5, 12.8], ['โบนัส', 'Bonus'], { size: .5 }); c.cam(t, [3.4, 2.4, 5], [0, 2, 11]);
    t = c.beat(4, 'หมดเวลาแล้วเสมอ ต่อเวลาครั้งละ 5 นาที', 'Tied at the end? Five-minute overtime'); c.text(t, 99, [0, 2.3, 0], ['ต่อเวลา 5:00', 'OT 5:00'], { size: .9 }); const j = c.man('a', 0, -.45, 0, 'ready').vis(t, 99), k = c.man('b', 0, .45, 180, 'ready').vis(t, 99); b = c.ball(0, 1.3, 0).vis(t, 99).fly(t + .6, t + 1.5, [0, 2.6, 0], .6).fly(t + 1.5, t + 2.2, [2.4, .8, -2]); [j, k].forEach((a) => a.pose(t + 1, 'block', .3).jump(t + 1.5, .55, .9)); c.cam(t, [4.4, 2, 1], [0, 1.6, 0]);
  },
  function (c) {
    const at = [[0, 5], [-4.4, 6.6], [4.4, 6.6], [-3, 10.6], [3, 10.6]]; let t = c.beat(4.8, 'ประกบตัวต่อตัว: คนใครคนมัน ตามไปทุกที่', 'Man-to-man: stay with your player everywhere');
    const A = at.map((p) => c.man('b', p[0], p[1], 0, 'ready')), D = at.map((p) => c.man('a', p[0] * .86, p[1] + 1, 180, 'guardUp')); c.cam(t, [7, 8.4, -.4], [0, 0, 8.4]); at.forEach((p, i) => { const q = [p[0] * -.7 + (i % 2 ? 1 : -1), p[1] + (i < 3 ? 1.6 : -2.6)]; A[i].go(t + 1, q[0], q[1], 2.6); D[i].go(t + 1.15, q[0] * .86, q[1] + 1, 2.6, 180); });
    t = c.beat(4.8, 'รับแบบโซน 2-3: แต่ละคนเฝ้าพื้นที่', 'A 2-3 zone: everyone guards an area'); A.concat(D).forEach((a) => a.vis(0, t)); const Z = [[-1.9, 7.4], [1.9, 7.4], [-3.8, 10.8], [0, 10.6], [3.8, 10.8]]; Z.forEach((p, i) => { c.man('a', p[0], p[1], 180, 'guardUp').vis(t, 99); c.zone(t, 99, [p[0] - 1.7, p[1] - 1.5, p[0] + 1.7, p[1] + 1.5], i % 2 ? BLUE : GREEN, .4); });
    t = c.beat(4.4, 'จุดอ่อนของโซน คือมุมสนามที่ไม่มีใครเฝ้า', 'The weak spot of a zone is the corner'); const s = c.man('b', 6.95, 12.4, -90, 'hold').vis(t, 99), b = c.ball(0, 1, 0).vis(t, 99).hold(t, s, 'LR'); c.ring(t, 99, 6.95, 12.4, 1, RED); s.hit(t + 1.6, 'shoot').jump(t + 1.6, .3); b.fly(t + 1.6, t + 2.6, HOOP, 1.7).fly(t + 2.6, t + 3.1, [0, .13, 12.4]); c.sound(t + 2.6, 'net'); c.cam(t, [9.4, 4.2, 6.4], [2.4, 1.2, 11.6], .8);
  },
  function (c) {
    let t = c.beat(4.8, 'บล็อกตัวก่อน: หันหลังกันเขาไว้ แล้วค่อยโดดเก็บ', 'Box out first: back to your man, then jump');
    let a = c.man('a', .5, 10.6, 160, 'ready').vis(t, t + 4.8), d = c.man('b', .7, 9.5, 0, 'ready').vis(t, t + 4.8), b = c.ball(0, 3.6, 8.5).vis(t, t + 4.8); a.face(t + .4, -5, .4).pose(t + .4, 'boxOut', .35); b.fly(t + .3, t + 1.5, [.2, 3.15, 12.3], 1).fly(t + 1.5, t + 2.3, [.35, 2.6, 11], .5).hold(t + 2.3, a, 'LR'); a.go(t + 1.6, .4, 10.85, .4, 'keep').pose(t + 1.9, 'wall', .3).jump(t + 2.3, .55, .9).pose(t + 2.7, 'hold', .3); d.pose(t + 1.6, 'block', .4); c.sound(t + 1.5, 'rim'); c.cam(t, [4.2, 2, 8.6], [.3, 1.7, 11]);
    t = c.beat(4.4, 'พิกแอนด์โรล ขั้นแรก: เพื่อนยืนขวางตัวประกบ', 'Pick and roll, step one: a teammate screens');
    a = c.man('a', 0, 4.6, 0, 'dribble').vis(t, 99); d = c.man('b', .1, 5.7, 180, 'guardUp').vis(t, 99); const s = c.man('a', 2.6, 9, 200, 'ready').vis(t, 99), e = c.man('b', 2, 10, 200, 'guardUp').vis(t, 99); b = c.ball(0, 1, 0).vis(t, 99).dribble(t, a); s.go(t + .3, .85, 5.9, 1.3).face(t + 1.6, -90, .2).pose(t + 1.5, 'screen', .25); c.cam(t, [6.4, 5, 1.2], [.6, .5, 7]); c.tag(t + 1.7, t + 4.4, s, ['สกรีน', 'Screen'], {}); a.go(t + 2.2, 2.2, 6.6, 1.1, 20); d.go(t + 2.3, .55, 5.75, .5, 180); e.go(t + 2.5, 2.4, 8.2, 1, 180);
    t = c.beat(4.8, 'ขั้นสอง: คนสกรีนหมุนตัววิ่งเข้าห่วง รับบอลแล้วทำแต้ม', 'Step two: roll to the rim, catch and score'); s.pose(t, 'ready', .2).go(t + .1, .3, 11.2, 1.5); a.pose(t + .5, 'hold', .2); b.hold(t + .6, a, 'LR').fly(t + .9, t + 1.5, [.35, 1.5, 11], .4).hold(t + 1.5, s, 'LR').fly(t + 2.25, t + 2.6, HOOP, .25).fly(t + 2.6, t + 3.1, [0, .13, 12.4]); s.pose(t + 1.75, 'layup', .4).jump(t + 2.3, .6, .9); c.sound(t + 2.6, 'net'); c.cam(t + .3, [5.4, 3.2, 5], [.4, 1.4, 11], 1.2);
  }
];

/* ───── วอลเลย์บอล: ทีมเราอยู่ฝั่ง +z หันไป -z ───── */
const V6 = [[3, 7], [3, 1.6], [0, 1.6], [-3, 1.6], [-3, 7], [0, 7.4]]; // โซน 1–6
export const volleyball = [
  function (c) {
    let t = c.beat(4.2, 'ทีมละ 6 คน ทำให้บอลลงพื้นฝั่งตรงข้าม', 'Six a side. Land the ball on their floor');
    V6.forEach((p) => { c.man('a', p[0], p[1], 180, 'ready'); c.man('b', -p[0], -p[1], 0, 'ready'); }); c.cam(t, [15, 7, 12], [0, .6, 0]).cam(t + .1, [12, 6, 9], [0, .8, 0], 4); const all = c.acts.slice();
    t = c.beat(6.4, 'แตะได้ไม่เกิน 3 ครั้ง: รับ เซ็ต ตบ', 'Up to three touches: pass, set, spike'); all.forEach((a) => a.vis(0, t));
    const p = c.man('a', -1, 6.6, 180, 'dig').vis(t, 99), s = c.man('a', 1, 1.6, 200, 'ready').vis(t, 99), k = c.man('a', -3.2, 4.4, 180, 'ready').vis(t, 99), b = c.ball(2, 3, -8).vis(t, 99); [[2, -2], [-2, -6], [2, -6.5]].forEach((q) => c.man('b', q[0], q[1], 0, 'ready').vis(t, 99));
    rally(c, t, p, s, k, b); c.cam(t, [9, 4, 7.4], [-.4, 1.4, 2]); [[t + .9, '1', [-1, 1.6, 6.2]], [t + 2.2, '2', [1, 3, 1.4]], [t + 3.7, '3', [-2.6, 3.9, .8]]].forEach((x) => c.text(x[0], x[0] + 1.2, x[2], x[1], { size: .6 }));
    t = c.beat(4, 'คนเดียวกันแตะสองครั้งติดไม่ได้ บล็อกไม่นับ', 'Nobody touches twice in a row. Blocks do not count'); const q = c.man('a', 3, 4, 180, 'dig').vis(t, 99), b2 = c.ball(3, 3, 3.4).vis(t, 99); b.vis(0, t); b2.fly(t, t + .8, [3, 1.15, 3.35], .2).fly(t + .8, t + 1.8, [3, 1.5, 3.3], 1.2).fly(t + 1.8, t + 2.8, [2, .12, 2], 1); q.hit(t + .8, 'dig').hit(t + 1.85, 'set'); c.whistle(t + 2); c.tag(t + 1.9, 99, q, ['แตะซ้ำ', 'Double touch'], { bg: RED, color: '#fff' }); c.cam(t, [6.4, 2.2, 6.4], [2.6, 1.3, 3]); [p, s, k].forEach((a) => a.vis(a.show[0], t));
    t = c.beat(4, 'เซตละ 25 แต้ม นำอย่างน้อย 2 ชนะ 3 เซตก่อน', 'Sets to 25, win by 2, first to three sets'); q.vis(q.show[0], t); b2.vis(b2.show[0], t); c.text(t, 99, [0, 3.4, 0], '25', { size: 1.6 }); c.cam(t, [12, 5, 8], [0, 1.6, 0]);
  },
  function (c) {
    let t = c.beat(4.8, 'เสิร์ฟจากหลังเส้นท้ายสนาม', 'Serve from behind the end line');
    const s = c.man('a', 3, 9.7, 180, 'idle'), b = c.ball(3, 1.2, 9.3).hold(0, s, 'L'); s.hit(t + 2, 'serve').jump(t + 2, .06, .4); b.fly(t + 1.2, t + 2, [2.85, 2.35, 9.3], .7).fly(t + 2, t + 3.3, [-1, .6, -6], 1.8); V6.forEach((p, i) => { c.man('b', -p[0], -p[1], 0, 'ready'); if (i) c.man('a', p[0], p[1], 180, 'ready'); }); c.cam(t, [6.4, 2.6, 13.6], [1.6, 1.3, 4]); c.sound(t + 2, 'kick');
    t = c.beat(4.8, 'บล็อก: แถวหน้าโดดยื่นมือเหนือตาข่าย', 'Block: front row jumps with hands above the net'); c.acts.forEach((a) => a.vis(0, t)); b.vis(0, t);
    const k = c.man('b', .4, -1.4, 0, 'ready').vis(t, t + 4.8), m = [-.1, .75].map((x) => c.man('a', x, .42, 180, 'ready').vis(t, t + 4.8)), l = c.ball(-1, 3.4, -1).vis(t, t + 4.8); l.fly(t + .3, t + 1.7, [.3, 2.95, -.75], .6).fly(t + 1.7, t + 1.82, [.33, 2.8, .1]).fly(t + 1.82, t + 2.5, [.6, .12, -2.4], .1); k.pose(t + 1.1, 'spikeBack', .3).jump(t + 1.72, .72, 1).pose(t + 1.6, 'spike', .1); m.forEach((a) => a.pose(t + 1.2, 'wall', .3).jump(t + 1.78, .68, .9)); c.sound(t + 1.7, 'kick'); c.cam(t, [4.6, 2.2, 2.4], [.3, 1.9, -.2]);
    t = c.beat(5.4, 'แย่งสิทธิ์เสิร์ฟคืนได้ ทุกคนหมุนตามเข็มหนึ่งตำแหน่ง', 'Win back the serve and everyone rotates clockwise'); rotate(c, t, 5.4);
  },
  function (c) {
    const zs = (t0, t1, hi) => V6.forEach((p, i) => { c.zone(t0, t1, [p[0] - 1.45, i > 0 && i < 4 ? .08 : 3.08, p[0] + 1.45, i > 0 && i < 4 ? 2.92 : 8.92], hi && hi.indexOf(i + 1) < 0 ? '#16243f' : i > 0 && i < 4 ? Y : BLUE, .55); c.text(t0, t1, [p[0], .5, p[1] < 3 ? 1.5 : 6], String(i + 1), { size: .9 }); });
    let t = c.beat(4.4, 'แถวหน้า 4 3 2 · แถวหลัง 5 6 1', 'Front row 4 3 2, back row 5 6 1'); zs(t, t + 8.6); c.cam(t, [0, 11.4, 14], [0, 0, 4]);
    t = c.beat(4.2, 'โซน 1 คือคนเสิร์ฟ', 'Zone 1 is the server'); c.ring(t, t + 4.2, 3, 6, 1.3, RED); const s = c.man('a', 3, 9.6, 180).vis(t, t + 4.2); s.hit(t + 2, 'serve'); c.ball(3, 1, 9.3).vis(t, t + 4.2).hold(t, s, 'L').fly(t + 1.2, t + 2, [2.85, 2.3, 9.3], .7).fly(t + 2, t + 3.2, [-1, 1, -6], 1.8);
    t = c.beat(5.4, 'หมุนตามเข็ม: 2 ไป 1, 1 ไป 6, 6 ไป 5', 'Clockwise: 2 to 1, 1 to 6, 6 to 5'); rotate(c, t, 5.4);
    t = c.beat(4.8, 'แถวหลังห้ามบล็อก และห้ามตบจากหน้าเส้น 3 เมตร', 'Back row: no blocking, no spiking inside 3 m'); c.zone(t, 99, [-4.5, 0, 4.5, 3], RED, .4); const k = c.man('a', -3, 6.4, 180, 'ready').vis(t, 99), b = c.ball(0, 3, 2).vis(t, 99); k.go(t + .5, -2.6, 3.5, 1.2, 180).pose(t + 1.5, 'spikeBack', .3).jump(t + 2.1, .75, 1).pose(t + 2, 'spike', .1).go(t + 1.7, -2.6, 2.6, .8, 180); b.fly(t + .6, t + 2.05, [-2.7, 3, 2.7], 1.2).fly(t + 2.05, t + 2.6, [-1, .1, -6]); c.text(t, 99, [3, .5, 3], ['เส้น 3 เมตร', '3 m line'], { size: .5 }); c.ring(t + 1.6, 99, -2.6, 3.5, .4, GREEN); c.cam(t, [5.4, 3.4, 8.6], [-1.4, 1, 2.6]);
  },
  function (c) {
    const m = c.man('a', 0, 4, 180, 'ready'); let t = c.beat(3.2, 'ประกบมือ เหยียดแขนตรงเป็นแผ่นเดียว', 'Hands together, arms straight, one flat platform'); m.pose(t + .5, 'dig', .4); c.cam(t, [1.6, 1.2, 1.9], [0, .8, 3.7]); 
    t = c.beat(3, 'ย่อเข่าต่ำ ก้นลง หลังตรง', 'Knees bent, hips low'); c.cam(t, [2.9, .9, 3.6], [0, .7, 3.8], .6); c.text(t, t + 3, [.1, .35, 3.4], ['งอเข่า', 'Bend knees'], { size: .15 });
    t = c.beat(4.4, 'บอลโดนท่อนแขน แรงมาจากขา ไม่เหวี่ยงแขน', 'Contact on the forearms, power from the legs'); const b = c.ball(0, 3, -2).vis(t, 99); b.fly(t, t + 1.5, [0, .98, 3.42], 1).fly(t + 1.5, t + 2.9, [.9, 2.3, 1.2], 1.6); m.hit(t + 1.5, 'dig'); c.sound(t + 1.5, 'kick'); c.path(t + 1.5, t + 4.4, [[0, 1.1, 3.4], [.4, 3, 2.4], [.9, 2.5, 1.3]], Y, .02);
    t = c.beat(4.4, 'หันแผ่นแขนไปหาตัวเซ็ต บอลจะไปทางนั้น', 'Angle the platform at your setter'); const s = c.man('a', 2, 1.4, 200, 'set').vis(t, 99); m.face(t, 160, .4).pose(t, 'dig', .3).hit(t + 1.7, 'dig'); b.put(t, [-1, 3, -3]).fly(t + .3, t + 1.7, [.2, .98, 3.45], .8).fly(t + 1.7, t + 3, [1.95, 2.15, 1.25], 1.4); s.hit(t + 3, 'set'); b.fly(t + 3, t + 4.4, [-2, 3, .8], 1.2); c.cam(t, [4.8, 2.4, 5.8], [.8, 1.3, 2.4], .8);
  },
  function (c) {
    let t = c.beat(4.6, 'แตะครั้งที่ 4 = เสียแต้ม', 'A fourth touch loses the point'); const m = [[-2, 5], [1.5, 4.4], [-.8, 2.6], [2.4, 2]].map((p) => c.man('a', p[0], p[1], 180, 'ready').vis(t, t + 4.6)), b = c.ball(0, 3, 0).vis(t, t + 4.6); let q = t + .5; m.forEach((a, i) => { const p = [a.x, 1.6, a.z - .5]; b.fly(q - .45, q, p, .5); a.hit(q, i % 2 ? 'set' : 'dig'); c.tag(q, q + .8, a, String(i + 1), { size: .5, bg: i === 3 ? RED : Y, color: i === 3 ? '#fff' : '#101a2e' }); q += .85; }); b.fly(q - .85, q + .2, [3, .1, .6], .6); c.whistle(q - .7); c.cam(t, [7, 3.6, 8.6], [0, 1, 3]);
    t = c.beat(4, 'จับหรืออุ้มบอล = ผิด ต้องตีสั้นๆ', 'Catching or carrying is a fault. Hit it cleanly'); const s = c.man('a', 0, 3, 180, 'set').vis(t, t + 4), l = c.ball(0, 3, 2).vis(t, t + 4).fly(t, t + .7, [0, 2, 2.75], .2).hold(t + .7, s, 'LR').fly(t + 1.9, t + 3, [1.6, 1, 1], .8); s.pose(t + .7, 'catch', .5).pose(t + 1.6, 'setUp', .3); c.whistle(t + 1.7); c.tag(t + 1.4, t + 4, s, ['อุ้มบอล', 'Carry'], { bg: RED, color: '#fff' }); void l; c.cam(t, [2.6, 1.8, .4], [0, 1.4, 2.9]);
    t = c.beat(4.2, 'โดนตาข่ายขณะเล่นลูก = เสียแต้ม', 'Touching the net while playing the ball is a fault'); const n = c.man('a', 0, 1.2, 180, 'spikeBack').vis(t, t + 4.2), o = c.ball(0, 3, .6).vis(t, t + 4.2).fly(t + .6, t + 1.3, [1, .1, -5]); n.jump(t + .7, .7, 1.1).pose(t + .5, 'spike', .12).go(t + .3, 0, .25, .8, 180); c.whistle(t + 1.1); c.text(t + 1.1, t + 4.2, [0, 2.9, 0], ['โดนตาข่าย', 'Net touch'], { size: .36, bg: RED, color: '#fff' }); void o; c.cam(t, [3.6, 1.8, 2.6], [0, 1.6, .3]);
    t = c.beat(4.6, 'เสิร์ฟลอย: ไม่หมุน บอลส่ายเดายาก', 'Float serve: no spin, it wobbles'); let v = c.man('a', 1.4, 9.8, 180).vis(t, t + 4.6), w = c.ball(1, 1, 9).vis(t, t + 4.6).hold(t, v, 'L'); v.hit(t + 1.5, 'serve'); w.fly(t + .8, t + 1.5, [1.25, 2.3, 9.4], .5).fly(t + 1.5, t + 1.9, [.6, 3.2, 5], .2).fly(t + 1.9, t + 2.3, [1.3, 3, 1], .1).fly(t + 2.3, t + 2.7, [.5, 2, -3], .1).fly(t + 2.7, t + 3, [1, .1, -7]); c.path(t + 1.5, t + 4.6, [[1.25, 2.3, 9.4], [.6, 3.2, 5], [1.3, 3, 1], [.5, 2, -3], [1, .2, -7]], Y, .03); c.cam(t, [5.4, 2.8, 13.4], [.6, 1.6, 4]);
    t = c.beat(4.6, 'เสิร์ฟกระโดด: แรงและเร็วเหมือนลูกตบ', 'Jump serve: as hard as a spike'); v = c.man('a', 1.4, 12, 180).vis(t, 99); w = c.ball(1, 1, 12).vis(t, 99).hold(t, v, 'L').fly(t + .6, t + 2, [1.2, 3.1, 9], 1.6).fly(t + 2, t + 2.7, [-1, .1, -7], .3); v.go(t + .9, 1.4, 9.5, 1.1, 180).pose(t + 1.4, 'spikeBack', .3).jump(t + 2, .75, 1).pose(t + 1.88, 'spike', .12).pose(t + 2.5, 'idle'); c.sound(t + 2, 'smash');
  },
  function (c) {
    const k = c.man('a', -2.6, 4.6, 180, 'ready'), s = c.man('a', .8, 1.5, 230, 'ready'), b = c.ball(.8, 1, 1); b.vis(8, 99); let t = c.beat(4, 'เข้าตบ 3 ก้าว: สั้น ยาว แล้วลงสองเท้าพร้อมกัน', 'Approach: short, long, then both feet together'); [[4, .16], [3, -.16], [1.75, .16], [1.7, -.16]].forEach((p, i) => { c.ring(t + .5 + i * .35, t + 8, -2.6 + p[1], p[0], .2, i > 1 ? GREEN : Y); }); k.go(t + 1.4, -2.6, 1.8, 1.3, 180); c.cam(t, [1.6, 2, 5.6], [-2.2, .7, 2.6]);
    t = c.beat(4, 'เหวี่ยงแขนส่งตัวขึ้น ตีที่จุดสูงสุด สะบัดข้อมือ', 'Swing both arms up, hit at the top, snap the wrist'); k.pose(t + .4, 'ready', .2).pose(t + .9, 'spikeBack', .3).jump(t + 1.6, .8, 1.2).pose(t + 1.55, 'spike', .12).pose(t + 2.4, 'idle'); const x = c.ball(-2.7, 3.02, 1.2).vis(t, t + 4); x.fly(t + 1.65, t + 2.2, [-1, .1, -5]); c.sound(t + 1.65, 'smash'); c.cam(t, [.4, 2, 3.6], [-2.6, 1.8, 1.5], .6);
    t = c.beat(4.2, 'เซ็ต: ปลายนิ้วสองมือ ดันเบาๆ เหนือหน้าผาก', 'Set: fingertips of both hands, above the forehead'); b.put(t, [2, 3, 4]).fly(t, t + 1.3, [.7, 2, 1.35], .9).fly(t + 1.3, t + 2.8, [-2.6, 3, .9], 1.2); s.pose(t + .4, 'set', .3).hit(t + 1.3, 'set'); c.cam(t, [-1.7, 1.9, .7], [.7, 1.65, 1.5], .5);
    t = c.beat(5, 'รวมกัน: เซ็ตสูงพอ ตัวตบเข้าจังหวะ แล้วตบ', 'Together: good set, timed approach, spike'); k.go(t - .01, -2.6, 4.6, .01, 180); b.put(t, [2, 3, 4.4]).fly(t, t + 1, [.7, 2, 1.35], .9).fly(t + 1, t + 2.5, [-2.7, 3.02, 1.1], 1.3).fly(t + 2.5, t + 3, [-.6, .1, -6]); s.hit(t + 1, 'set'); k.go(t + 1, -2.6, 1.9, 1.2, 180).pose(t + 1.8, 'spikeBack', .3).jump(t + 2.48, .8, 1.1).pose(t + 2.4, 'spike', .11).pose(t + 3.2, 'cheer', .4); c.sound(t + 2.5, 'smash'); [[-1.5, -5], [2, -6]].forEach((p) => c.man('b', p[0], p[1], 0, 'ready').vis(t, 99)); c.cam(t, [5.6, 2.8, 6.4], [-1, 1.6, 1.2], .6);
  },
  function (c) {
    const lay = (t0, t1, set) => V6.map((p, i) => { const S = set.indexOf(i) >= 0, m = c.man('a', p[0], p[1], 180, 'ready', S ? { kit: '#ffd21f', trim: '#101a2e' } : null).vis(t0, t1); c.tag(t0, t1, m, S ? ['ตัวเซ็ต', 'Setter'] : ['ตัวตบ', 'Hitter'], S ? { size: .36 } : Object.assign({ size: .3 }, dark)); return m; });
    let t = c.beat(4.6, 'ระบบ 5-1: ตัวเซ็ตคนเดียวตลอดเกม', '5-1: one setter all match'); lay(t, t + 4.6, [0]); c.cam(t, [7.4, 7, 13], [0, .5, 4.2]);
    t = c.beat(4.8, 'ระบบ 6-2: ตัวเซ็ต 2 คน คนแถวหลังเป็นคนเซ็ต', '6-2: two setters, the back-row one sets'); lay(t, t + 4.8, [0, 3]); c.ring(t, t + 4.8, V6[0][0], V6[0][1], .8, GREEN);
    t = c.beat(5, 'ลิเบอโรใส่เสื้อคนละสี ลงแทนแถวหลังเพื่อรับบอล', 'The libero wears another colour and digs in the back row'); const L = c.man('a', 5.8, 5.6, -90, 'idle', { kit: '#35d07f', trim: '#ffffff' }).vis(t, 99), o = c.man('a', 3, 6.6, 180, 'ready').vis(t, 99); [[3, 1.6], [0, 1.6], [-3, 1.6], [-3, 7], [0, 7.4]].forEach((p) => c.man('a', p[0], p[1], 180, 'ready').vis(t, 99)); o.go(t + .4, 6, 7, 1.2); L.go(t + .5, 3, 6.6, 1.2).face(t + 1.7, 180, .3).pose(t + 1.7, 'dig', .3).hit(t + 3, 'dig'); c.ball(-2, 3, -7).vis(t, 99).fly(t + 1.8, t + 3, [3, .98, 6.05], 1.2).fly(t + 3, t + 4.2, [.6, 2.6, 1.6], 1.2); c.tag(t, 99, L, ['ลิเบอโร', 'Libero'], { bg: GREEN });
    t = c.beat(4, 'ลิเบอโรห้ามบล็อก และห้ามตบเหนือขอบตาข่าย', 'The libero may not block or attack above the net'); c.zone(t, 99, [-4.5, 0, 4.5, 3], RED, .35); c.cam(t, [6.2, 3, 10], [1.8, .8, 4], .8);
  }
];
function rally(c, t, p, s, k, b) { b.fly(t, t + 1, [-1, .98, 6.05], .8).fly(t + 1, t + 2.3, [.95, 2, 1.45], 1.4).fly(t + 2.3, t + 3.75, [-3, 3, 1], 1.3).fly(t + 3.75, t + 4.3, [1.6, .12, -5.6]).fly(t + 4.3, t + 4.9, [2.4, .12, -8], .7); p.hit(t + 1, 'dig'); s.pose(t + 1.6, 'set', .3).hit(t + 2.3, 'set'); k.go(t + 2.3, -2.95, 1.7, 1.15, 180).pose(t + 3.1, 'spikeBack', .3).jump(t + 3.73, .8, 1.1).pose(t + 3.64, 'spike', .11).pose(t + 4.5, 'idle'); c.sound(t + 1, 'kick').sound(t + 2.3, 'tap').sound(t + 3.75, 'smash'); }
function rotate(c, t, d) { const m = V6.map((p, i) => { const a = c.man('a', p[0], p[1], 180, 'idle', i === 1 ? { kit: '#ffd21f', trim: '#101a2e' } : null).vis(t, t + d); return a; }); V6.forEach((p, i) => { const q = V6[(i + 5) % 6]; m[i].go(t + 1.2, q[0], q[1], 1.7).face(t + 3, 180, .3); c.path(t + .4, t + d, [[p[0], .08, p[1]], [q[0] * .8 + p[0] * .2, .08, q[1] * .8 + p[1] * .2]], Y, .05); }); V6.forEach((p, i) => c.text(t, t + d, [p[0], .3, p[1] + (p[1] < 3 ? .9 : 1.1)], String(i + 1), { size: .55 })); c.cam(t, [0, 11.4, 14], [0, 0, 4]); }

/* ───── ไม้: ตัวช่วยตีโต้ ───── */
export const HIT = { badminton: { fore: [-.95, 1.17, .68], back: [.54, 1.14, .88], over: [-.34, 2.48, .3], serveLow: [.15, .77, .85], volley: [-.1, 1.66, 1.06], push: [.29, 1.15, 1.03], net: [.29, 1.15, 1.03] }, tennis: { fore: [-.88, 1.15, .59], back: [.5, 1.14, .83], over: [-.37, 2.3, .17], serve: [-.37, 2.3, .17], volley: [-.11, 1.61, .95] }, tt: { fore: [-.66, 1.09, .5], back: [.29, 1.13, .64], push: [.1, 1.09, .74], chop: [-.05, .72, .53], serveLow: [-.05, .91, .6] } }; // = หัวไม้ตอนตีของ POSES (เทสต์ตรวจ)
/** จุดปะทะลูกของนักกีฬา m (รวมทิศหัน) */
const hp = (kind, m, mv) => { const h = HIT[kind][mv] || HIT[kind].fore, y = m.yaw * Math.PI / 180, s = Math.sin(y), k = Math.cos(y); return [m.x + h[0] * k + h[2] * s, h[1], m.z - h[0] * s + h[2] * k]; };
/** ตีลูก b โดย m เวลา t ไปหาเป้า p ถึงเวลา t1 */
const shot = (c, kind, b, m, mv, t, t1, p, peak, bounce) => { m.hit(t, mv); b.fly(t, t1, p, peak); if (bounce) b.fly(t1, t1 + bounce[3], bounce.slice(0, 3), bounce[4] || .3); c.sound(t, kind === 'tt' ? 'tap' : 'hit'); };

export const badminton = [
  function (c) {
    const a = c.man('a', .4, 4.2, 180, 'racket'), d = c.man('b', -.3, -4, 0, 'racket'), b = c.ball(0, 1, 0); let t = c.beat(5.2, 'ตีลูกขนไก่ข้ามเน็ต ให้ตกในสนามเขา', 'Hit the shuttle over so it lands in their court');
    let p = hp('badminton', a, 'over'); b.put(0, p); shot(c, 'b', b, a, 'over', t + .8, t + 2.1, hp('badminton', d, 'over'), 2.2); shot(c, 'b', b, d, 'over', t + 2.1, t + 3.1, [1.8, .05, 2.6], .5); c.cam(t, [7, 4.4, 8], [0, .9, 0]); c.ring(t + 3.1, t + 5.2, 1.8, 2.6, .4, RED);
    t = c.beat(4.4, 'ได้แต้มทุกลูกที่ชนะ ใครเสิร์ฟก็ได้แต้ม', 'Every rally scores, whoever served'); c.text(t, t + 4.4, [0, 2.7, 0], ['1 ลูก = 1 แต้ม', '1 rally = 1 point'], { size: .6 }); d.pose(t + .3, 'cheer', .3);
    t = c.beat(4.8, 'ชนะ 2 ใน 3 เกม เกมละ 21 ต้องนำ 2 สูงสุด 30', 'Best of three games to 21, win by 2, cap 30'); c.text(t, t + 4.8, [0, 2.9, 0], '21', { size: 1.1 }); c.cam(t, [5.6, 3.6, 7], [0, 1.3, 0], .8);
    t = c.beat(5, 'ตั้งแต่ 4 ม.ค. 2570 กติกาสากลเปลี่ยนเป็นเกมละ 15 สูงสุด 21', 'From 4 Jan 2027 games are to 15, capped at 21'); c.text(t, 99, [0, 2.9, 0], '15', { size: 1.1, bg: GREEN });
  },
  function (c) {
    let t = c.beat(4.6, 'เสิร์ฟจากใต้เอว หัวไม้ชี้ลง', 'Serve from below the waist, racket head down'); const a = c.man('a', .7, 2.6, 184, 'racket'), b = c.ball(0, 1, 0).hold(0, a, 'L'); a.hit(t + 2, 'serveLow'); b.fly(t + 1.95, t + 2, hp('badminton', a, 'serveLow')).fly(t + 2, t + 3.1, [-.8, .05, -2.5], .8); c.sound(t + 2, 'hit'); c.zone(t, t + 4.6, [-3.05, 1.98, 3.05, 2.03], Y, .9); c.cam(t, [4.2, 1.6, 3.4], [.3, 1.1, 1.8]);
    t = c.beat(4.2, 'ตีสูงกว่าเอว = ฟาวล์ เสียแต้ม', 'Contact above the waist: service fault'); b.hold(t, a, 'L'); a.hit(t + 1.6, 'volley'); b.fly(t + 1.55, t + 1.6, hp('badminton', a, 'volley')).fly(t + 1.6, t + 2.3, [-.8, .05, -3], .4); c.whistle(t + 1.8); c.tag(t + 1.7, t + 4.2, a, ['ฟาวล์เสิร์ฟ', 'Service fault'], { bg: RED, color: '#fff', size: .26 });
    t = c.beat(5, 'แต้มคู่เสิร์ฟจากช่องขวา แต้มคี่เสิร์ฟจากช่องซ้าย', 'Even score: right court. Odd score: left court'); a.vis(0, t); b.vis(0, t); c.zone(t, t + 5, [0, 1.98, 2.59, 6.7], Y, .5); c.zone(t, t + 5, [-2.59, 1.98, 0, 6.7], BLUE, .5); c.text(t, t + 5, [1.3, .4, 5], ['คู่ 0 2 4', 'Even 0 2 4'], { size: .42 }); c.text(t, t + 5, [-1.3, .4, 5], ['คี่ 1 3 5', 'Odd 1 3 5'], { size: .42, bg: BLUE }); c.path(t + .8, t + 5, [[1.2, .1, 3], [0, 1.9, 0], [-1.2, .1, -3.6]], Y, .035); c.path(t + 2.2, t + 5, [[-1.2, .1, 3], [0, 1.9, 0], [1.2, .1, -3.6]], BLUE, .035); c.cam(t, [0, 8.4, 9], [0, 0, 1]);
    t = c.beat(4.6, 'ออกนอกเส้น ติดเน็ต หรือโดนตัว = เสียแต้ม', 'Out, into the net, or off your body: point lost'); const d = c.man('b', 0, -4, 0, 'racket').vis(t, 99), e = c.man('a', .4, 4, 180, 'racket').vis(t, 99), l = c.ball(0, 1, -3).vis(t, 99); l.put(t, hp('badminton', d, 'over')); shot(c, 'b', l, d, 'over', t + .6, t + 1.6, [3.6, .05, 5], 1.4); void e; c.ring(t + 1.6, 99, 3.6, 5, .35, RED); c.text(t + 1.6, 99, [3.6, .7, 5], ['ออก', 'Out'], { size: .4, bg: RED, color: '#fff' }); c.cam(t, [6.4, 4, 9], [1, .6, 1]);
  },
  function (c) {
    let t = c.beat(4.4, 'เดี่ยว: แคบและยาว ใช้เส้นข้างใน', 'Singles: long and narrow, inner sidelines'); c.zone(t, t + 4.4, [-2.59, -6.7, 2.59, 6.7], Y, .5); c.man('a', 0, 4.2, 180, 'racket').vis(t, t + 4.4); c.man('b', 0, -4.2, 0, 'racket').vis(t, t + 4.4); c.cam(t, [0, 11, 10.5], [0, 0, .4]); c.text(t, t + 4.4, [0, .4, 6.1], '5.18 × 13.4 m', { size: .45 });
    t = c.beat(4.4, 'คู่: กว้างเต็มสนาม', 'Doubles: the full width'); c.zone(t, t + 4.4, [-3.05, -6.7, 3.05, 6.7], BLUE, .5); [[-1.4, 4.4], [1.4, 4.4]].forEach((p) => { c.man('a', p[0], p[1], 180, 'racket').vis(t, t + 4.4); c.man('b', p[0], -p[1], 0, 'racket').vis(t, t + 4.4); }); c.text(t, t + 4.4, [0, .4, 6.1], '6.1 × 13.4 m', { size: .45, bg: BLUE });
    t = c.beat(5, 'ตอนเสิร์ฟ: เดี่ยวลงได้ถึงเส้นหลังสุด', 'On serve, singles may land to the back line'); c.zone(t, t + 5, [-2.59, -6.7, 0, -1.98], Y, .6); const b = c.ball(1, 1, 3).vis(t, t + 5); b.fly(t + .8, t + 2.3, [-1.6, .05, -6.3], 3); c.cam(t, [4.4, 7, 7.4], [-.4, 0, -2.6], .8);
    t = c.beat(5, 'คู่เสิร์ฟเลยเส้นในด้านหลังไม่ได้', 'In doubles the serve must drop before the inner back line'); c.zone(t, 99, [-3.05, -5.94, 0, -1.98], BLUE, .6); c.zone(t, 99, [-3.05, -6.7, 0, -5.94], RED, .6); const l = c.ball(1, 1, 3).vis(t, 99); l.fly(t + .8, t + 2.3, [-1.6, .05, -6.3], 3); c.text(t + 2.3, 99, [-1.6, .7, -6.3], ['ออก', 'Out'], { size: .5, bg: RED, color: '#fff' });
  },
  function (c) {
    const a = c.man('a', .4, 5, 180, 'racket'), d = c.man('b', 0, -4, 0, 'racket'); c.cam(0, [9, 2.8, .8], [0, 1.4, 0]); const f = (th, en, lab, end, peak, dur, col, pts) => { const t = c.beat(4.8, th, en), b = c.ball(0, 1, 0).vis(t, t + 4.8), h = hp('badminton', a, 'over'); b.put(t, [0, 2, -4]).fly(t, t + 1.3, h, 2.4); shot(c, 'b', b, a, 'over', t + 1.3, t + 1.3 + dur, end, peak); c.path(t + 1.4, t + 4.8, [h].concat(pts, [end]), col, .03); c.text(t + 1.4, t + 4.8, [.4, 3.6, 3.4], lab, { size: .5, bg: col }); return t; };
    f('เคลียร์: สูงและลึกถึงเส้นหลัง ซื้อเวลา', 'Clear: high and deep, buys time', ['เคลียร์', 'Clear'], [0, .1, -6.3], 3.2, 1.7, BLUE, [[.2, 4.6, 2.4], [0, 5, -2]]);
    f('ดรอป: แตะเบาให้ตกใกล้เน็ต', 'Drop: soft, just over the net', ['ดรอป', 'Drop'], [0, .1, -1.4], .9, 1.2, GREEN, [[.2, 2.5, 2], [.1, 1.8, .2]]);
    f('สแมช: ตบแรงกดลงพื้น ใช้จบแต้ม', 'Smash: hard and steep, ends the rally', ['สแมช', 'Smash'], [.6, .1, -3.8], .05, .5, RED, [[.35, 1.75, .3]]); void d;
  },
  function (c) {
    let t = c.beat(4.4, 'ลูกค้างบนเน็ตหลังข้าม หรือผู้รับยังไม่พร้อม = เล่นใหม่', 'Caught on the net, or receiver not ready: play a let'); const b = c.ball(.3, 1.6, .4); b.fly(.3, .9, [.3, 1.5, -.05], .3); c.text(t + 1, t + 4.4, [.3, 2.1, 0], ['เล่นใหม่', 'Let'], { size: .34 }); c.man('b', 0, -2.6, 0, 'racket'); c.man('a', .3, 2.8, 180, 'racket'); c.cam(t, [2.6, 2, 3.4], [.2, 1.2, 0]);
    t = c.beat(4.4, 'ตัวหรือไม้โดนเน็ต = ฟาวล์', 'Body or racket touching the net: fault'); c.acts.forEach((x) => x.vis(0, t)); b.vis(0, t); const a = c.man('a', .2, 1.6, 180, 'racket').vis(t, t + 9); a.go(t + .4, .2, .75, .6, 180).pose(t + .7, 'volley', .2); c.whistle(t + 1.1); c.tag(t + 1.1, t + 4.4, a, ['โดนเน็ต', 'Net touch'], { bg: RED, color: '#fff', size: .26 }); 
    t = c.beat(4.4, 'ห้ามตีลูกก่อนลูกข้ามมาฝั่งเรา', 'Do not hit it before it crosses to your side'); const l = c.ball(-.1, 2, -2).vis(t, t + 4.4); a.pose(t, 'racket', .2).pose(t + 1.1, 'over', .2); l.fly(t + .2, t + 1.3, [-.1, 1.85, -.3], .3).fly(t + 1.3, t + 1.8, [.5, .05, -3]); c.whistle(t + 1.5); c.tag(t + 1.4, t + 4.4, a, ['ตีข้ามเน็ต', 'Over the net'], { bg: RED, color: '#fff', size: .26 }); a.vis(a.show[0], t + 4.4);
    t = c.beat(5.2, 'คู่: เสิร์ฟแล้วได้แต้ม คนเดิมสลับข้างเสิร์ฟต่อ', 'Doubles: win while serving, swap sides and serve again'); const p = c.man('a', 1.2, 3.4, 180, 'racket').vis(t, 99), q = c.man('a', -1.2, 4.4, 180, 'racket').vis(t, 99); c.tag(t, 99, p, ['คนเสิร์ฟ', 'Server'], { size: .3 }); p.go(t + 1.4, -1.2, 3.4, 1.4, 180); q.go(t + 1.4, 1.2, 4.4, 1.4, 180); [[-1.2, -3.6], [1.2, -3.6]].forEach((o) => c.man('b', o[0], o[1], 0, 'racket').vis(t, 99)); c.cam(t, [4.6, 5.4, 9], [0, .3, 1.4]);
    c.beat(4, 'ฝ่ายรับชนะแต้ม ได้สิทธิ์เสิร์ฟโดยไม่สลับข้าง', 'Receivers win: they serve, without swapping'); c.ring(t + 5.2, 99, 1.2, -3.6, .7, Y);
  },
  function (c) {
    let t = c.beat(5.2, 'รุก: ยืนหน้า–หลัง คนหลังตบ คนหน้าเก็บหน้าเน็ต', 'Attack: front and back. One smashes, one covers the net'); const f = c.man('a', 0, 1.9, 180, 'racket'), k = c.man('a', .4, 5.2, 180, 'racket'), d = [[-1.4, -4], [1.4, -4]].map((p) => c.man('b', p[0], p[1], 0, 'racket')), b = c.ball(0, 2, -3); c.zone(t, t + 5.2, [-3.05, .1, 3.05, 3.2], Y, .4); c.zone(t, t + 5.2, [-3.05, 3.3, 3.05, 6.7], RED, .4); b.fly(t + .4, t + 1.7, hp('badminton', k, 'over'), 2.4); shot(c, 'b', b, k, 'over', t + 1.7, t + 2.2, hp('badminton', d[0], 'back'), .05); shot(c, 'b', b, d[0], 'back', t + 2.2, t + 2.9, hp('badminton', f, 'volley'), .5); shot(c, 'b', b, f, 'volley', t + 2.9, t + 3.3, [.2, .05, -2.4], .1); c.cam(t, [5.6, 5.6, 9.4], [0, .3, 1]);
    t = c.beat(5.2, 'รับ: ยืนซ้าย–ขวา แบ่งสนามคนละครึ่ง', 'Defend: side by side, half the court each'); f.go(t, -1.5, 3.8, 1, 180); k.go(t, 1.5, 3.8, 1, 180); c.zone(t, 99, [-3.05, .1, -.05, 6.7], BLUE, .4); c.zone(t, 99, [.05, .1, 3.05, 6.7], GREEN, .4); b.put(t, hp('badminton', d[1], 'over')); shot(c, 'b', b, d[1], 'over', t + 1.8, t + 2.4, hp('badminton', k, 'back'), .1); shot(c, 'b', b, k, 'back', t + 2.4, t + 3.8, [1, .1, -6], 3);
    c.beat(4.4, 'ยกลูกสูงเมื่อไร ให้แยกซ้าย–ขวาทันที', 'Lift it high? Split side by side at once');
  },
  function (c) {
    const d = c.man('b', 0, -2.4, 0, 'racket'); let t = c.beat(4.8, 'เน็ตช็อต: แตะเบาหน้าเน็ต ให้ลูกตกชิดเน็ตฝั่งเขา', 'Net shot: a soft touch that tumbles over'); let a = c.man('a', .3, 1.9, 180, 'racket').vis(t, t + 4.8), b = c.ball(0, 1.6, -1.8).vis(t, t + 4.8); a.go(t + .3, .3, 1.3, .6, 180); b.fly(t + .2, t + 1.4, hp('badminton', a, 'net'), .6); a.hit(t + 1.4, 'push'); b.fly(t + 1.4, t + 2.3, [.7, .05, -.6], .55); c.sound(t + 1.4, 'tap'); c.cam(t, [3.6, 1.7, 2], [.3, 1, .1]);
    t = c.beat(4.8, 'ไดรฟ์: ตีเร็วแบน ขนานพื้น', 'Drive: fast and flat'); a = c.man('a', .2, 3.4, 180, 'racket').vis(t, t + 4.8); d.go(t, 0, -3.4, .3, 0); b = c.ball(0, 1.6, -3).vis(t, t + 4.8); let q = t + .6; b.put(t, hp('badminton', d, 'fore')); for (let i = 0; i < 4; i++) { const m = i % 2 ? a : d, o = i % 2 ? d : a, mv = i > 1 ? 'back' : 'fore'; m.hit(q, 'volley'); b.fly(q, q + .62, i === 3 ? [-1.6, .1, -5] : hp('badminton', o, 'volley'), .14); c.sound(q, 'hit'); q += .62; void mv; } c.cam(t, [6, 1.9, 1], [0, 1.1, 0]);
    t = c.beat(5, 'ตีอ้อมหัว: ลูกมาฝั่งแบ็คแฮนด์ แต่ใช้โฟร์แฮนด์ตี', 'Around the head: forehand on the backhand side'); a = c.man('a', .4, 4.8, 180, 'racket').vis(t, 99); b = c.ball(0, 2, -3).vis(t, 99); a.go(t + .5, -.3, 5.2, .7, 180); b.fly(t + .2, t + 1.7, [-.35, 2.35, 4.9], 2.4); a.hit(t + 1.7, 'over'); a.jump(t + 1.7, .2, .5); b.fly(t + 1.7, t + 2.3, [-1.4, .1, -4], .05); c.sound(t + 1.7, 'smash'); c.cam(t, [-3.4, 2.4, 7.6], [0, 1.4, 3.4]);
  }
];

export const tennis = [
  function (c) {
    const a = c.man('a', 1.6, 12, 180, 'racket'), d = c.man('b', -1.4, -12, 0, 'racket'), b = c.ball(0, 1, 0); let t = c.beat(5, 'ตีลูกข้ามเน็ต ลูกเด้งฝั่งเราได้ครั้งเดียว', 'Over the net, and only one bounce on your side'); b.put(0, hp('tennis', d, 'fore')); shot(c, 't', b, d, 'fore', t + .5, t + 1.7, [.9, .06, 7.6], 1.8, hp('tennis', a, 'fore').concat(.75, .5)); shot(c, 't', b, a, 'fore', t + 2.45, t + 3.6, [-2, .06, -8], 1.8, [-2.6, .8, -12, .7, .5]); c.ring(t + 1.7, t + 3, .9, 7.6, .5, Y); c.cam(t, [9, 6, 17], [0, .6, 2]);
    t = c.beat(5.4, 'นับแต้ม 15, 30, 40 แล้วเกม', 'Points go 15, 30, 40, game'); ['15', '30', '40', ['เกม', 'Game']].forEach((s, i) => c.text(t + i * 1, t + (i === 3 ? 5.4 : i + 1), [0, 2.6, 0], s, { size: 1.5, bg: i === 3 ? GREEN : Y })); c.cam(t, [6, 4, 12], [0, 1.4, 0], .8);
    t = c.beat(5, '40–40 เรียกดิวซ์ ต้องชนะติดกัน 2 แต้ม', '40–40 is deuce: win two points in a row'); [['ดิวซ์', 'Deuce'], ['ได้เปรียบ', 'Advantage'], ['เกม', 'Game']].forEach((s, i) => c.text(t + i * 1.4, t + (i === 2 ? 5 : (i + 1) * 1.4), [0, 2.6, 0], s, { size: 1.2, bg: i === 2 ? GREEN : Y }));
    t = c.beat(4.4, '6 เกมเป็นหนึ่งเซต ต้องนำ 2 เกม', 'Six games make a set, two games clear'); c.text(t, 99, [0, 2.6, 0], '6–4', { size: 1.6 }); a.pose(t + .4, 'cheer', .3);
  },
  function (c) {
    const a = c.man('a', .9, 12.1, 184, 'racket'), b = c.ball(0, 1, 0).hold(0, a, 'L'); let t = c.beat(5, 'เสิร์ฟจากหลังเส้น ลงช่องทแยงมุม', 'Serve from behind the line into the diagonal box'); c.zone(t, t + 9.4, [-4.115, -6.4, 0, 0], Y, .5); serve(c, a, b, t + 2.1, [-2.2, .06, -4.6]); c.cam(t, [4.4, 3, 17.4], [-.2, .9, 0]); c.man('b', -3, -12, 14, 'racket');
    t = c.beat(4.4, 'มีสองโอกาส พลาดลูกแรก เสิร์ฟใหม่ได้', 'You get two tries'); b.hold(t, a, 'L'); serve(c, a, b, t + 1.9, [-2, .5, .1], 1); c.text(t + 2.4, t + 4.4, [0, 2.2, 0], ['ฟอลต์', 'Fault'], { size: .8, bg: RED, color: '#fff' });
    t = c.beat(4.4, 'พลาดทั้งสองลูก = ดับเบิลฟอลต์ เสียแต้ม', 'Miss both: double fault, point lost'); b.hold(t, a, 'L'); serve(c, a, b, t + 1.9, [-3.4, .06, -7.6]); c.ring(t + 2.7, t + 4.4, -3.4, -7.6, .6, RED); c.text(t + 2.7, t + 4.4, [0, 2.2, 0], ['ดับเบิลฟอลต์', 'Double fault'], { size: .8, bg: RED, color: '#fff' });
    t = c.beat(4.6, 'โดนขอบเน็ตแต่ลงช่อง = เล็ต เสิร์ฟลูกนั้นใหม่', 'Clips the net and lands in: let, serve again'); b.hold(t, a, 'L'); a.hit(t + 1.9, 'serve'); b.fly(t + .9, t + 1.9, hp('tennis', a, 'serve'), .8).fly(t + 1.9, t + 2.35, [-.7, .98, 0]).fly(t + 2.35, t + 3.1, [-1.7, .06, -3.6], .5); c.zone(t, 99, [-4.115, -6.4, 0, 0], Y, .5); c.text(t + 2.4, 99, [0, 2.2, 0], ['เล็ต', 'Let'], { size: .8 });
  },
  function (c) {
    c.cam(0, [0, 21, 17], [0, 0, .6]); let t = c.beat(4, 'เดี่ยวใช้เส้นข้างใน', 'Singles use the inner sidelines'); c.zone(t, t + 4, [-4.115, -11.885, 4.115, 11.885], Y, .45); c.man('a', 0, 12.4, 180, 'racket').vis(t, t + 4); c.man('b', 0, -12.4, 0, 'racket').vis(t, t + 4); c.text(t, t + 4, [0, .5, 9.5], '8.23 m', { size: .8 });
    t = c.beat(4, 'คู่ใช้เต็มความกว้าง', 'Doubles use the full width'); c.zone(t, t + 4, [-5.485, -11.885, 5.485, 11.885], BLUE, .5); [[-2.6, 11.6], [2.6, 5]].forEach((p) => { c.man('a', p[0], p[1], 180, 'racket').vis(t, t + 4); c.man('b', -p[0], -p[1], 0, 'racket').vis(t, t + 4); }); c.text(t, t + 4, [0, .5, 9.5], '10.97 m', { size: .8, bg: BLUE });
    t = c.beat(4.8, 'ช่องเสิร์ฟมีสี่ช่อง สองฝั่งละสอง', 'Four service boxes, two on each side'); [[-4.115, 0], [0, 4.115]].forEach((x, i) => [[0, 6.4], [-6.4, 0]].forEach((z, j) => c.zone(t, t + 4.8, [x[0] + .05, z[0] + .05, x[1] - .05, z[1] - .05], (i + j) % 2 ? GREEN : Y, .55))); c.cam(t, [0, 13, 12], [0, 0, .4], .8);
    t = c.beat(4, 'ลูกแตะเส้นแม้นิดเดียว = ลูกดี', 'If it touches the line, it is in'); const b = c.ball(0, 2, 2).vis(t, 99); b.fly(t, t + 1.2, [4.15, .06, -6], 1.4).fly(t + 1.2, t + 2, [5.4, .5, -8.6], .4); c.cam(t, [6.4, 1.6, -3.2], [4, .1, -6]); c.ring(t + 1.2, 99, 4.15, -6, .22, GREEN); c.text(t + 1.2, 99, [4.15, .7, -6], ['ลูกดี', 'In'], { size: .3, bg: GREEN });
  },
  function (c) {
    const a = c.man('a', .9, 12.1, 184, 'racket'), b = c.ball(0, 1, 0).hold(0, a, 'L'); let t = c.beat(5.2, 'แต้มรวมเป็นคู่ (0–0, 15–15) เสิร์ฟจากขวา', 'Even points (0–0, 15–15): serve from the right'); c.zone(t, t + 5.2, [-4.115, -6.4, 0, 0], Y, .5); c.zone(t, t + 5.2, [0, 11.9, 4.115, 13], Y, .5); serve(c, a, b, t + 2.2, [-2.2, .06, -4.6]); c.cam(t, [0, 8, 20], [0, 0, 2]); c.text(t, t + 5.2, [2.2, 3, 12], '0–0', { size: .8 });
    t = c.beat(5.2, 'แต้มรวมเป็นคี่ (15–0, 30–15) เสิร์ฟจากซ้าย', 'Odd points (15–0, 30–15): serve from the left'); a.go(t, -.9, 12.1, .7, 176); b.hold(t, a, 'L'); c.zone(t, t + 5.2, [0, -6.4, 4.115, 0], BLUE, .55); c.zone(t, t + 5.2, [-4.115, 11.9, 0, 13], BLUE, .55); serve(c, a, b, t + 2.6, [2.2, .06, -4.6]); c.text(t, t + 5.2, [-2.2, 3, 12], '15–0', { size: .8, bg: BLUE });
    c.beat(3.6, 'จำง่ายๆ: เริ่มเกมที่ขวา แล้วสลับทุกแต้ม', 'Start right, then switch after every point'); c.text(t + 5.2, 99, [0, 3, 12], ['ขวา ซ้าย ขวา ซ้าย', 'Right, left, right, left'], { size: .8 });
  },
  function (c) {
    const a = c.man('a', .9, 12.1, 184, 'racket'), b = c.ball(0, 1, 0).hold(0, a, 'L'); let t = c.beat(5, 'เสมอ 6–6 เล่นไทเบรก ถึง 7 แต้มก่อน นำ 2', 'At 6–6 play a tie-break: first to 7, win by 2'); c.text(t, t + 5, [0, 2.8, 0], '7–5', { size: 1.4 }); serve(c, a, b, t + 2.2, [-2.2, .06, -4.6]); c.cam(t, [4.6, 3.6, 17], [0, 1.2, 0]);
    t = c.beat(4.6, 'เหยียบเส้นก่อนตีลูก = ฟุตฟอลต์', 'Stepping on the line before contact: foot fault'); b.hold(t, a, 'L'); a.go(t + .3, .9, 11.7, .5, 184); serve(c, a, b, t + 2, [-2.2, .06, -4.6]); c.ring(t + 1, t + 4.6, .98, 11.6, .3, RED); c.text(t + 1.2, t + 4.6, [1.4, .5, 11.8], ['ฟุตฟอลต์', 'Foot fault'], { size: .22, bg: RED, color: '#fff' }); c.cam(t, [3.6, 1.3, 11.2], [.8, .7, 11.9]);
    t = c.beat(5.4, 'คู่: สลับกันเสิร์ฟคนละเกม วนครบสี่คน', 'Doubles: each player serves a whole game in turn'); a.vis(0, t); b.vis(0, t); [['a', 2.4, 12, 180], ['b', -2.4, -12, 0], ['a', -2.4, 4, 180], ['b', 2.4, -4, 0]].forEach((p, i) => { const m = c.man(p[0], p[1], p[2], p[3], 'racket').vis(t, 99); c.tag(t + i * .9 + .2, 99, m, String(i + 1), { size: .8 }); }); c.cam(t, [8, 9, 17], [0, .4, 0]);
  },
  function (c) {
    const f = (mv, th, en, lab, z, x) => { const t = c.beat(5, th, en), a = c.man('a', x, z, 180, 'racket').vis(t, t + 5), b = c.ball(0, 1, 0).vis(t, t + 5), h = hp('tennis', a, mv); b.put(t, [0, 1.6, -8]); if (mv === 'volley') b.fly(t + .3, t + 1.8, h, .5); else b.fly(t + .2, t + 1.2, [h[0] * .8, .06, z - 3.6], 1.4).fly(t + 1.2, t + 1.8, h, .4); a.hit(t + 1.8, mv); b.fly(t + 1.8, t + 2.8, [1.5, .06, -7], 1.2); c.sound(t + 1.8, 'hit'); c.text(t, t + 5, [x, 2.1, z], lab, { size: .3 }); c.cam(t, [x + (mv === 'back' ? 1.8 : -2), 1.8, z - 3.4], [x, 1.05, z]); return t; };
    f('fore', 'โฟร์แฮนด์: ฝั่งมือที่ถือไม้ เหวี่ยงจากหลังไปหน้า', 'Forehand: racket side, low to high', ['โฟร์แฮนด์', 'Forehand'], 11, 0); f('back', 'แบ็คแฮนด์: อีกฝั่ง หมุนไหล่ก่อนแล้วตี', 'Backhand: turn the shoulders, then swing', ['แบ็คแฮนด์', 'Backhand'], 11, 0); f('volley', 'วอลเลย์: ตีก่อนลูกเด้ง ชกสั้นๆ หน้าเน็ต', 'Volley: before the bounce, a short punch', ['วอลเลย์', 'Volley'], 3, 0);
  },
  function (c) {
    const a = c.man('a', 0, 12, 180, 'racket'), d = c.man('b', 0, -12, 0, 'racket'), b = c.ball(0, 1, 0); let t = c.beat(5.4, 'เบสไลน์: ยืนท้ายสนาม โต้ยาวรอจังหวะ', 'Baseline: stay back and build the point'); c.zone(t, t + 5.4, [-4.1, 9.6, 4.1, 13.4], Y, .4); b.put(0, hp('tennis', d, 'fore')); let q = t + .4; for (let i = 0; i < 3; i++) { const m = i % 2 ? a : d, o = i % 2 ? d : a, s = i % 2 ? -1 : 1, h = hp('tennis', o, i === 1 ? 'back' : 'fore'); shot(c, 't', b, m, i === 2 ? 'back' : 'fore', q, q + 1, [h[0] * .9, .06, s * 8], 1.7, h.concat(.55, .4)); q += 1.55; } c.cam(t, [9.6, 7, 17], [0, .4, 1]);
    t = c.beat(5.6, 'เสิร์ฟแล้ววิ่งขึ้นเน็ต: จบแต้มด้วยวอลเลย์', 'Serve and volley: rush the net and finish'); a.go(t - .01, .9, 12.1, .01, 184); b.hold(t, a, 'L'); serve(c, a, b, t + 1.5, [-2, .06, -4.8], 0, 1); a.go(t + 1.9, .4, 3.4, 2, 180).pose(t + 3.5, 'racket', .2); d.go(t + 1.4, -2.2, -11.4, .8, 0); const h = hp('tennis', d, 'fore'); b.fly(t + 2.15, t + 2.7, h, .4); shot(c, 't', b, d, 'fore', t + 2.7, t + 3.95, hp('tennis', a, 'volley'), .8); shot(c, 't', b, a, 'volley', t + 3.95, t + 4.7, [3, .06, -7], .4); 
    t = c.beat(5, 'หญ้าเร็วและเด้งต่ำ · ดินช้าและเด้งสูง · ฮาร์ดคอร์ตกลางๆ', 'Grass fast and low, clay slow and high, hard in between'); a.vis(0, t); d.vis(0, t); b.vis(0, t); [['#4f9a3f', ['หญ้า', 'Grass'], .45, .8], ['#c8622f', ['ดิน', 'Clay'], 1.5, 1.5], ['#2f6fc4', ['ฮาร์ด', 'Hard'], .95, 1.15]].forEach((s, i) => { const x = -3 + i * 3; c.zone(t, 99, [x - 1.3, 3, x + 1.3, 11], s[0], 1); c.text(t, 99, [x, .5, 11.4], s[1], { size: .5 }); const l = c.ball(x, 1.8, 3.4).vis(t, 99); for (let k = 0; k < 3; k++) l.put(t + k * 1.6, [x, 1.8, 3.4]).fly(t + k * 1.6, t + k * 1.6 + .5, [x, .06, 6.6], .1).fly(t + k * 1.6 + .5, t + k * 1.6 + .5 + s[3] * .7, [x, .06, 10.6], s[2]); }); c.cam(t, [5.4, 3.4, 16.4], [0, .4, 7]);
  }
];
function serve(c, a, b, t, end, net) { a.hit(t, 'serve'); b.fly(t - .95, t, hp('tennis', a, 'serve'), .9); const T1 = t + (net ? .5 : .62); b.fly(t, T1, end, .15); if (net) b.fly(T1, T1 + .5, [end[0], .06, .9], .1); else b.fly(T1, T1 + .6, [end[0] * 1.35, .5, -11.4], .7); c.sound(t, 'hit'); }

/* ปิงปอง: โต๊ะสูง .76 ผู้เล่นยืนที่ z = ±2 */
const TT = (c, t0, t1) => { const a = c.man('a', .1, 2.05, 180, 'racket').vis(t0, t1), d = c.man('b', -.1, -2.05, 0, 'racket').vis(t0, t1); return [a, d]; };
const tts = (c, b, m, o, mv, t, bx, mv2, hi) => { const s = m.z > 0 ? -1 : 1, h = hp('tt', o, mv2); m.hit(t, mv); b.fly(t, t + .38, [bx, .8, s * .85], hi || .2).fly(t + .38, t + .72, h, .1); c.sound(t, 'tap').sound(t + .38, 'tick'); return t + .72; };
export const tabletennis = [
  function (c) {
    let t = c.beat(5, 'ตีลูกให้เด้งฝั่งเขา ลูกเด้งฝั่งเราได้ครั้งเดียว', 'Make it bounce on their side. One bounce on yours'); const [a, d] = TT(c, 0, 99), b = c.ball(0, 1, 0); b.put(0, hp('tt', a, 'fore')); let q = t + .4; ['fore', 'fore', 'back', 'fore', 'fore'].forEach((m, i) => { const me = i % 2 ? d : a, o = i % 2 ? a : d; q = tts(c, b, me, o, m === 'back' ? 'back' : 'fore', q, i % 2 ? .3 : -.3, i === 1 ? 'back' : 'fore'); }); c.cam(t, [3, 2.2, 2.6], [0, .9, 0]);
    t = c.beat(4.4, 'เกมละ 11 แต้ม ต้องนำ 2', 'Games to 11, win by 2'); c.text(t, t + 4.4, [0, 1.6, 0], '11', { size: .6 }); b.vis(0, t);
    t = c.beat(4.6, 'สลับกันเสิร์ฟทุก 2 แต้ม · 10–10 สลับทุกแต้ม', 'Change serve every 2 points. At 10–10, every point'); c.tag(t, t + 2.3, a, ['เสิร์ฟ 2', 'Serve ×2'], { size: .2 }); c.tag(t + 2.3, t + 4.6, d, ['เสิร์ฟ 2', 'Serve ×2'], { size: .2 });
    t = c.beat(4, 'ชนะ 3 ใน 5 หรือ 4 ใน 7 เกม แล้วแต่รายการ', 'Best of five or seven games'); c.text(t, 99, [0, 1.6, 0], '3 / 5', { size: .5 }); a.pose(t + .4, 'cheer', .3);
  },
  function (c) {
    const [a, d] = TT(c, 0, 99); let t = c.beat(5.2, 'วางลูกบนฝ่ามือแบ โยนขึ้นอย่างน้อย 16 ซม.', 'Open palm, toss at least 16 cm'); let b = c.ball(0, 1, 0).vis(t, t + 5.2).hold(t, a, 'L'); const h = hp('tt', a, 'serveLow'); a.pose(t + .2, 'serveLow', .3).hit(t + 2.6, 'serveLow'); b.fly(t + 1.7, t + 2.6, h, .35).fly(t + 2.6, t + 2.85, [0, .8, .9], .05).fly(t + 2.85, t + 3.3, [-.3, .8, -.8], .2).fly(t + 3.3, t + 3.7, [-.4, .9, -1.8], .1); c.text(t + 1.8, t + 3, [.55, 1.45, 1.5], '16 cm', { size: .14 }); c.cam(t, [2, 1.6, 1.1], [0, 1, 1.6]);
    t = c.beat(4.8, 'ลูกเสิร์ฟต้องเด้งฝั่งเราก่อน แล้วเด้งฝั่งเขา', 'A serve bounces on your side, then theirs'); b = c.ball(0, 1, 0).vis(t, t + 4.8); b.put(t, h); a.hit(t + 1, 'serveLow'); b.fly(t + 1, t + 1.35, [0, .8, .8], .05).fly(t + 1.35, t + 1.9, [-.3, .8, -.8], .22).fly(t + 1.9, t + 2.4, [-.4, 1, -2], .12); c.text(t + 1.35, t + 4.8, [0, 1.02, .8], '1', { size: .16 }); c.text(t + 1.9, t + 4.8, [-.3, 1.02, -.8], '2', { size: .16 }); c.cam(t, [2.8, 1.7, 1.2], [0, .85, 0], .6);
    t = c.beat(4.6, 'คู่: เสิร์ฟจากครึ่งขวาไปครึ่งขวาของเขา', 'Doubles: right half to right half'); c.show(t, t + 4.6, hz(.02, .02, .74, 1.35, Y)); c.show(t, t + 4.6, hz(-.74, -1.35, -.02, -.02, Y)); c.path(t + .6, t + 4.6, [[.4, .8, 1.1], [.1, 1, 0], [-.4, .8, -.9]], Y, .012); c.cam(t, [1.8, 3, 2.4], [0, .7, 0], .6);
    t = c.beat(4.4, 'โดนเน็ตแล้วลงโต๊ะเขา = เล็ต เสิร์ฟใหม่', 'Clips the net and lands: let, serve again'); b = c.ball(0, 1, 0).vis(t, 99); b.put(t, h); a.hit(t + .8, 'serveLow'); b.fly(t + .8, t + 1.1, [0, .8, .7], .03).fly(t + 1.1, t + 1.45, [-.1, .93, 0], .04).fly(t + 1.45, t + 1.95, [-.2, .8, -.5], .12); c.text(t + 1.5, 99, [0, 1.3, 0], ['เล็ต', 'Let'], { size: .24 }); c.cam(t, [2.4, 1.5, .9], [0, .85, 0], .6); void d;
  },
  function (c) {
    c.cam(0, [2.6, 2.5, 2.9], [0, .75, 0]); let t = c.beat(4.4, 'โต๊ะยาว 2.74 กว้าง 1.525 สูง 0.76 เมตร', 'Table: 2.74 × 1.525 m, 0.76 m high'); c.text(t, t + 4.4, [.95, .95, 0], '2.74 m', { size: .16 }); c.text(t, t + 4.4, [0, .95, 1.5], '1.525 m', { size: .16 });
    t = c.beat(4, 'เน็ตสูง 15.25 ซม.', 'The net is 15.25 cm high'); c.cam(t, [1.3, 1.2, 1.1], [0, .82, 0], .7); c.text(t, t + 4, [0, 1.06, 0], '15.25 cm', { size: .1 });
    t = c.beat(4.6, 'โดนขอบบนโต๊ะ = ลูกดี · โดนข้างโต๊ะ = ออก', 'Top edge is in. The side of the table is out'); const b = c.ball(-.2, 1.2, 1).vis(t, 99); b.fly(t + .2, t + .8, [.77, .795, -.6], .15).fly(t + .8, t + 1.4, [1.6, .3, -1], .1).put(t + 2.2, [-.2, 1, 1]).fly(t + 2.2, t + 2.8, [.79, .72, -.6], .05).fly(t + 2.8, t + 3.2, [.95, .03, -.7]); c.text(t + .8, t + 2.2, [.77, 1.05, -.6], ['ลูกดี', 'In'], { size: .15, bg: GREEN }); c.text(t + 2.8, 99, [.79, 1.05, -.6], ['ออก', 'Out'], { size: .15, bg: RED, color: '#fff' }); c.cam(t, [1.9, 1.35, .5], [.6, .75, -.5], .6);
    t = c.beat(4, 'หน้าไม้สองด้านต้องคนละสี ด้านหนึ่งต้องดำ', 'The two rubbers differ in colour, one is black'); const m = c.man('a', 0, 2.2, 180, 'volley').vis(t, 99); c.cam(t, [-1.5, 1.6, .6], [-.35, 1.25, 1.9]); void m;
  },
  function (c) {
    const [a, d] = TT(c, 0, 99); const f = (mv, th, en, lab, hi, sp) => { const t = c.beat(5, th, en), b = c.ball(0, 1, 0).vis(t, t + 5), h = hp('tt', a, mv), D = sp || 1; b.put(t, hp('tt', d, 'fore')); d.hit(t + .5, 'fore'); b.fly(t + .5, t + .95, [0, .8, .8], .2).fly(t + .95, t + 1.35, h, .12); a.hit(t + 1.35, mv); b.fly(t + 1.35, t + 1.35 + .42 * D, [-.2, .8, -.8], hi).fly(t + 1.35 + .42 * D, t + 1.35 + .85 * D, [-.3, 1, -2.1], .1); c.sound(t + 1.35, 'tap'); c.text(t, t + 5, [0, 2.05, 1.9], lab, { size: .2 }); c.cam(t, [-1.9, 1.55, .5], [0, 1, 1.8]); c.cam(t + 2.5, [2.6, 1.8, 1.6], [0, .9, .4], .8); };
    f('fore', 'ไดรฟ์: ปัดหน้าไม้ขึ้นไปข้างหน้า ลูกพุ่งเร็ว', 'Drive: brush up and forward, fast ball', ['ไดรฟ์', 'Drive'], .16, .85); f('push', 'พุช: ดันสั้นใต้ลูก คุมลูกสั้น', 'Push: short stroke under a short ball', ['พุช', 'Push'], .2, 1.2); f('chop', 'ช็อป: สับลงใต้ลูก ลูกหมุนกลับและช้า', 'Chop: slice down under it, slow backspin', ['ช็อป', 'Chop'], .26, 1.6);
  },
  function (c) {
    c.cam(0, [3.2, 1.6, .6], [0, 1, 0]); const sp = (th, en, lab, col, pts, dir) => { const t = c.beat(5.2, th, en), b = c.ball(0, 1, 1.6).vis(t, t + 5.2); for (let k = 0; k < 2; k++) { const q = t + .4 + k * 2.4; b.put(q - .01, pts[0]); b.fly(q, q + .6, pts[2], pts[1][1]).fly(q + .6, q + 1.2, pts[4], pts[3][1]); c.sound(q + .6, 'tick'); } c.path(t + .3, t + 5.2, [pts[0], [0, pts[0][1] + pts[1][1] * .8, .6], pts[2]], col, .012); c.path(t + .3, t + 5.2, [pts[2], [0, .8 + pts[3][1], (pts[2][2] + pts[4][2]) / 2], pts[4]], col, .012); c.text(t, t + 5.2, [0, 1.75, .5], lab, { size: .22, bg: col }); void dir; };
    sp('ท็อปสปิน: หมุนไปข้างหน้า ลูกดิ่งลงแล้วพุ่งต่ำ', 'Topspin: dips, then kicks forward', ['ท็อปสปิน', 'Topspin'], Y, [[0, 1.05, 1.6], [0, .34], [0, .8, -.6], [0, .12], [0, .95, -2.2]]); sp('แบ็คสปิน: หมุนกลับ ลูกลอยแล้วเด้งสั้น', 'Backspin: floats, then stays short', ['แบ็คสปิน', 'Backspin'], BLUE, [[0, 1, 1.6], [0, .16], [0, .8, -.75], [0, .26], [0, .8, -1.15]]);
    let t = c.beat(4.6, 'เจอท็อปสปิน ให้ปิดหน้าไม้ลง', 'Against topspin, close the racket'); const m = c.man('a', .1, 2.05, 180, 'racket').vis(t, 99); m.pose(t + .4, 'fore', .4); c.cam(t, [-1.6, 1.5, .7], [-.1, 1.1, 1.8]); c.text(t, t + 4.6, [-.2, 1.62, 1.6], ['คว่ำไม้', 'Close'], { size: .16 });
    t = c.beat(4.6, 'เจอแบ็คสปิน ให้เปิดหน้าไม้ขึ้น ไม่งั้นติดเน็ต', 'Against backspin, open it or you hit the net'); m.pose(t + .3, 'push', .4); c.text(t, 99, [-.2, 1.62, 1.6], ['หงายไม้', 'Open'], { size: .16, bg: BLUE });
  }
];
function hz(x0, z0, x1, z1, color) { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshBasicMaterial({ color, transparent: true, opacity: .55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .768, (z0 + z1) / 2); return m; }
