/* ภาพปกกีฬา assets/sports/<id>.webp — จัดท่าจากโมเดลเดียวกับคลิป/เกม
   ใช้: python3 -m http.server 8123 (จาก root) แล้ว node tools/sports/thumbs.mjs [id,id] */
import { createRequire } from 'module'; import fs from 'fs';
const root = new URL('../../', import.meta.url).pathname, { chromium } = createRequire(root + 'tests/x.js')('@playwright/test');
/* คน: [ฝั่ง, ท่า, x, z, yaw, ลอย, ลำดับตัว] · ลูก: [ชนิด, x, y, z] · กล้อง: [ตำแหน่ง, จุดมอง, มุม] */
const S = {
  football: { m: [['a', 'kick', .25, -39.6, 200, 0, 0], ['G', 'ready', 0, -52.2, 0, 0, 1]], b: ['football', -.12, .3, -40.35], c: [[1.5, .7, -36.4], [.1, 1.0, -44], 36] },
  basketball: { m: [['a', 'shoot', 0, -10.4, 180, .5, 0], ['b', 'block', .15, -11.35, 0, .35, 1]], b: ['basketball', .05, 3.0, -10.75], c: [[2.9, 1.2, -7.2], [-.1, 2.15, -11], 46] },
  volleyball: { m: [['a', 'over', 0, .95, 180, .62, 0], ['b', 'wall', -.3, -.5, 0, .5, 1], ['b', 'wall', .45, -.5, 0, .5, 2]], b: ['volleyball', -.18, 3.02, .45], c: [[3.1, 1.5, 4.3], [-.1, 2.1, 0], 44] },
  badminton: { m: [['a', 'over', 0, 1.6, 180, .32, 0], ['b', 'ready', .5, -3.4, 0, 0, 1]], b: ['badminton', -.35, 2.95, .75], c: [[2.3, .85, 4.6], [-.15, 1.65, 0], 44] },
  tennis: { m: [['a', 'fore', 0, 8.6, 180, 0, 0], ['b', 'racket', -1.5, -11, 0, 0, 1]], b: ['tennis', .55, 1.05, 7.75], c: [[-1.3, 1.0, 11.6], [.15, 1.05, 5], 38] },
  'table-tennis': { m: [['a', 'fore', .3, 1.95, 180, 0, 0], ['b', 'racket', -.2, -2, 0, 0, 1]], b: ['tt', -.2, 1.05, 1.05], c: [[1.7, 1.75, 3.5], [-.05, .95, .2], 42] },
  'muay-thai': { m: [['a', 'round', -.62, 0, 90, 0, 0], ['b', 'guardThai', .62, 0, -90, 0, 1]], c: [[-.9, 1.05, 2.9], [.05, 1.15, 0], 40] },
  taekwondo: { m: [['a', 'head', -.6, 0, 90, 0, 0], ['b', 'hurt', .6, 0, -90, 0, 1]], c: [[-.8, .85, 3], [.05, 1.15, 0], 42] },
  boxing: { m: [['a', 'cross', -.52, 0, 90, 0, 0], ['b', 'slip', .52, 0, -90, 0, 1]], c: [[-1.2, 1.5, 2.3], [.05, 1.32, 0], 40] },
  judo: { g: 'hipUp', c: [[3.5, 1.1, .5], [0, 1.1, 0], 45] },
  bjj: { g: 'mount', c: [[2.5, .95, -1.1], [0, .5, .15], 40] },
  wrestling: { g: 'shoot', c: [[2.9, 1.2, -.6], [0, .85, 0], 40] },
  /* กีฬาที่มีอุปกรณ์: go(M, X, man, S) วางเอง (man = คน + ท่า) */
  swimming: { go: (M, X, man) => [[4, 'a', 0, .72], [5, 'b', .9, .2]].forEach(([l, k, z, ph]) => { const f = X.float('free', ph), a = man(k, f.p, X.laneX(l), z, 180, 0, l, (q) => { q.hip = f.hip; }); X.give(a, 'goggles'); }), c: [[-3.4, 1.05, -1.5], [-1.0, .05, .35], 36] },
  athletics: { go: (M, X, man) => [[1, 'b', .5, .1], [2, 'a', 0, .42], [3, 'b', .7, .75]].forEach(([i, k, z, ph]) => man(k, X.sprint(ph, 12), 4.73 + i * 1.22, z, 180, 0, i)), c: [[4.6, 1.15, -4], [7.1, 1, 0], 36] },
  cycling: { go: (M, X, man) => [['a', 0, 0, .12], ['b', -.95, 1.7, .5]].forEach(([k, x, z, ph], i) => { const r = X.ride(ph, 0), a = man(k, r.p, x, z, 180, 0, i, (q) => { q.hip = r.hip * q.o.size; }), b = X.bike(i ? '#2563c9' : '#e5383b'); b.scale.setScalar(a.o.size); a.root.parent.add(b); X.bikeAt(b, a, ph, 0); }), c: [[2.5, 1.1, -2.5], [-.1, .92, .2], 40] },
  golf: { go: (M, X, man, S) => { S.world.add(X.golfHole({ par: 3, len: 90, green: [5, -90, 11], sand: [[-9, -86, 5]] })); X.give(man('a', M.POSES.golfEnd, -1.12, -.14, 90, 0, 0), 'club'); }, c: [[1.7, 1.15, 2.5], [-.75, 1.2, -1.2], 42] },
  shooting: { go: (M, X, man) => [0, 1, 2].forEach((i) => { const x = i * -1.25 + .625, a = man(i === 1 ? 'a' : 'b', M.POSES.aimR, x, .45, 90, 0, i), g = X.rifle(a.o.main); a.root.parent.add(g); X.rifleAt(g, a, [x, 1.4, -10]); }), c: [[1.1, 1.75, -.9], [-.75, 1.4, .35], 36] },
  weightlifting: { go: (M, X, man) => { const a = man('a', M.POSES.snSquat, 0, 0, 0, 0, 0), b = X.barbell(140, 20); a.root.parent.add(b); X.barAt(b, a); }, c: [[1.3, .75, 3], [0, .95, 0], 40] },
  gymnastics: { go: (M, X, man) => man('a', M.POSES.splitLeap, -6, 0, 0, 1.75, 0), c: [[-2.6, 1.9, 1.3], [-6, 2.5, 0], 40] },
  dance: { go: (M, X, man, S) => [['m', 'lead', -.23, 90], ['f', 'follow', .23, -90]].forEach(([g, p, x, y]) => { const a = new M.Athlete(M.kitOf('dance', 'a', 0, g)); S.world.add(a.root); if (g === 'f') X.give(a, 'heels'); a.set(M.POSES[p], x, 0, y, 0); }), c: [[.9, 1.45, 2.5], [0, 1.15, 0], 38] },
  baseball: { go: (M, X, man) => { X.give(man('a', M.POSES.batHit, -.95, .1, 90, 0, 0), 'bat'); X.give(man('b', M.POSES.ready, 0, -18.7, 0, 0, 1), 'mitt'); const b = X.baseBall(); b.position.set(-.1, 1, -.9); return b; }, c: [[1.5, 1.05, 2.3], [-.55, 1.1, -1], 42] }
};
Object.values(S).forEach((s) => { if (s.go) s.go = s.go.toString(); });
const ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(S), base = process.env.BASE || 'http://localhost:8123';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.route('**/thumb.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"/vendor/three/three.module.min.js","three/addons/":"/vendor/three/jsm/"}}</script><canvas id="c" style="position:fixed;inset:0;width:960px;height:720px"></canvas>' })); await p.goto(base + '/thumb.html');
for (const id of ids) {
  const u = await p.evaluate(async ([id, s]) => {
    const M = await import('/sport-3d.js'), F = await import('/sport-clips-fight.js'), X = await import('/sport-3d-more.js'), S = window.S || (window.S = new M.Stage(document.getElementById('c'))); await M.bodyReady(id === 'dance' ? ['m', 'f'].map((g) => M.kitOf(id, 'a', 0, g).wear) : [M.kitOf(id, 'a').wear]); S.court(id); S.clear();
    if (s.g) F.GRIPS[s.g].forEach((q, i) => { const a = new M.Athlete(M.kitOf(id, i ? 'b' : 'a', i)); S.world.add(a.root); a.set(M.POSES[q[0]], q[1], q[2], q[3], q[4] || 0); });
    else if (s.go) { const o = new Function('return (' + s.go + ')')()(M, X, (k, p, x, z, y, air, i, f) => { const a = new M.Athlete(M.kitOf(id, k, i)); S.world.add(a.root); if (f) f(a); a.set(p, x, z, y, air || 0); return a; }, S); if (o && o.isObject3D) S.world.add(o); }
    else s.m.forEach(([k, pose, x, z, yaw, air, i]) => { const v = M.MOVES[pose], P = v ? M.POSES[v.seq[v.hit][0]] : M.POSES[pose]; if (!P) throw Error(id + ' ' + pose); const kit = k === 'G' ? Object.assign(M.kitOf(id, 'b', i), { kit: '#f2b705', shorts: '#16181f', sock: '#f2b705' }) : M.kitOf(id, k, i), a = new M.Athlete(kit); S.world.add(a.root); a.set(P, x, z, yaw, air); });
    if (s.b) { const o = M.makeBall(s.b[0] === 'badminton' ? 'shuttle' : s.b[0]); o.position.set(s.b[1], s.b[2], s.b[3]); S.world.add(o); } S.fov = s.c[2]; S.aim(s.c[0], s.c[1]); S.draw(); S.draw(); return S.canvas.toDataURL('image/webp', .84);
  }, [id, S[id]]); fs.writeFileSync(root + 'assets/sports/' + id + '.webp', Buffer.from(u.split(',')[1], 'base64'));
}
await b.close();
