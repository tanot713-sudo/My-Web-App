/* music-models2.js — โมเดลเครื่องดนตรีชุดที่สองของ music.html จากโค้ดล้วน (มาริมบา โปงลาง จะเข้ เบส) · กฎ: docs/rules/music.md · หน่วย = 10 ซม. · x ขวา, y ขึ้น, z เข้าหาผู้เล่น */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, P, add, shape, slab, rbox, rod, cyl, lathe, wood, lacquer, chrome, brass, dark, rubber, gilt, teak, glowMat, tag, setTag, tagOf, mallets, std, tex, DO, RO, CD, PC } from './music-models.js';
const PI = Math.PI;
/** ชื่อโน้ตสากลของเลขโน้ต m (คีย์ดำ = ชื่อ + ♯) */
const west = (m, mode, only, flat) => { if (!mode || (only && !only.includes(m))) return ''; const w = PC.includes(m % 12), i = PC.indexOf(w ? m % 12 : m % 12 + (flat ? 1 : -1)); return (mode === 'th' ? DO : mode === 'en' ? CD : RO)[i] + (w ? '' : flat ? '♭' : '♯'); };
/** การยุบของลูกไม้หลังถูกตี */
const dip = (q, dt, k = 16) => { if (q.t > .3) { q.b.position.y = q.y; return 0; } q.t += dt; q.b.position.y = q.y - .07 * Math.exp(-q.t * k) * Math.cos(q.t * 60); return 1; };

/* ═════════ มาริมบา 3 ช่วงคู่แปด (โด 48 – โดสูง 84) ═════════ */
export function marimba() {
  const g = new T.Group(), LO = 48, HI = 84, W = .6, N = 22, x0 = -W * (N - 1) / 2, bars = [], hits = [], glow = glowMat(.8), rosewood = wood('#5b3322', '#2a140c', 70, .6), frame = lacquer('#1c1d20'), tube = std('#d3a951', .26, 1);
  let w = 0; const cord = [], pipes = [];
  for (let m = LO; m <= HI; m++) {
    const white = PC.includes(m % 12), k = (m - LO) / (HI - LO), L = 3.7 - 1.75 * k, b = new T.Group(), x = x0 + (white ? w : w - .5) * W, y = white ? 8.2 : 8.5, z = white ? L / 2 - .1 : -L * .46 - .22, len = white ? L : L * .92;
    b.position.set(x, y, z); g.add(b); if (white) w++;
    const e = add(b, rbox(W * .88, .2, len, .06), new T.MeshPhysicalMaterial({ map: rosewood, color: white ? '#ffffff' : '#e2c3b4', roughness: .36, clearcoat: .5, clearcoatRoughness: .25 })); e.userData.m = m; hits.push(e);
    [-.28, .28].forEach((q) => cord.push(cyl(.045, .03, .045, 8).translate(x, y + .11, z + len * q)));
    const h = 5.2 - 4 * k ** .8; pipes.push(cyl(W * .36, h, W * .36, 20, true).translate(x, y - .3 - h / 2, z), new T.SphereGeometry(W * .36, 16, 8, 0, PI * 2, PI / 2, PI / 2).translate(x, y - .3 - h, z));
    const lit = add(b, new T.PlaneGeometry(W * .84, len * .97).rotateX(-PI / 2), glow, 0, .108, 0, 0); lit.visible = false; bars.push({ b, y, lit, white, t: 9, x, z, len, tag: tag(b, .74, 0, .115, white ? len / 2 - .36 : len / 2 - .5) });
  }
  add(g, mergeGeometries(cord), std('#efe6d2', .9)); add(g, mergeGeometries(pipes), Object.assign(tube, { side: T.DoubleSide }));
  // โครง: รางรับลูกไม้ ขา ล้อ
  const E = W * N / 2 + .25; [[3.25, 2.05, 7.95], [.35, .35, 7.95], [-.55, -.55, 8.25], [-3.35, -2.2, 8.25]].forEach(([a, c, y]) => add(g, rod(V(-E, y, a), V(E, y, c), .09), frame));
  [-1, 1].forEach((s) => { const a = s < 0 ? 3.4 : 2.2, c = s < 0 ? -3.5 : -2.35, x = s * E; add(g, rbox(.22, .5, a - c + .3, .08), frame, x, 7.95, (a + c) / 2); [a, c].forEach((z) => { add(g, rod(V(x, 7.8, z), V(x, .75, z), .13), frame); add(g, cyl(.3, .16).rotateZ(PI / 2), rubber, x, .3, z); add(g, cyl(.13, .2).rotateZ(PI / 2), chrome, x, .3, z); add(g, rbox(.12, .5, .16, .03), chrome, x + s * .13, .5, z); }); add(g, rod(V(x, 1.5, a), V(x, 1.5, c), .1), frame); });
  add(g, rod(V(-E, 1.5, -.4), V(E, 1.5, -.1), .1), frame);
  const at = (m) => bars[m - LO], sticks = mallets(g, new T.SphereGeometry(.3, 24, 18), std('#b3423a', .95), 3.6); let left = 0;
  return { g, hits, bars, stand: new T.Group(), LO, HI, W, x0, spot: (m) => at(m).b,
    /** ส่วนที่กล้องต้องเห็น: ลูกหลักตัวที่ a ถึง b */
    frame: (a, b) => [a - .55, b + .55].flatMap((i) => { const x = x0 + i * W; return [V(x, 8.3, 3.5), V(x, 8.6, -3)]; }),
    strike(m, hand) { const q = at(m); if (!q) return; q.t = 0; sticks.hit(q.x, q.y + .1, q.white ? q.z + q.len * .12 : q.z, hand); left = 1; },
    guide(ms) { bars.forEach((q, i) => { q.lit.visible = ms.includes(LO + i); }); }, names(mode, only, flat) { bars.forEach((q, i) => setTag(q.tag, q.white || only ? west(LO + i, mode, only, flat) : '', '', mode === 'en' ? 84 : 58)); },
    update(dt) { if (!left) return false; left = 0; bars.forEach((q) => { left |= dip(q, dt); }); if (sticks.update(dt)) left = 1; return !!left; } };
}

/* ═════════ โปงลาง 12 ลูก: แขวนเอียง ลูกยาว (เสียงต่ำ) อยู่บน · turn(true) = จอนอน ลูกต่ำอยู่ซ้าย ═════════ */
export function pong(keys) {
  const g = new T.Group(), N = keys.length, GAP = .74, TILT = -.42, q = new T.Group(), k = new T.Group(), bars = [], hits = [], glow = glowMat(.62), log = wood('#a8683a', '#5e3114', 60, .6), rope = std('#e8d9b4', .95), wd = teak(), H = GAP * (N - 1) / 2;
  q.position.set(0, 4.9, 0); q.rotation.x = TILT; g.add(q); k.rotation.x = PI / 2; q.add(k); // k: y = ออกจากลูก, z = ลงล่าง
  const len = (i) => 5.7 - i * .21, rad = (i) => .33 - i * .006, yOf = (i) => H - i * GAP;
  for (let i = 0; i < N; i++) {
    const b = new T.Group(); b.position.set(0, 0, -yOf(i)); k.add(b); const L = len(i), r = rad(i), body = lathe([[0, -L / 2], [r * .9, -L / 2], [r, -L / 2 + .1], [r, -L * .36], [r * .8, -L * .3], [r * .97, -L * .22], [r, 0], [r * .97, L * .22], [r * .8, L * .3], [r, L * .36], [r, L / 2 - .1], [r * .9, L / 2], [0, L / 2]], 28).rotateZ(PI / 2);
    const e = add(b, body, new T.MeshPhysicalMaterial({ map: log, color: i % 2 ? '#ffffff' : '#f2dcc8', roughness: .5, clearcoat: .3, clearcoatRoughness: .4 })), hit = add(b, new T.BoxGeometry(L, r * 2, GAP * .98), new T.MeshBasicMaterial({ visible: false }), 0, 0, 0, 0); hit.userData.m = keys[i]; hits.push(hit); e.userData.i = i;
    const lit = add(b, new T.PlaneGeometry(L * .52, GAP * .8).rotateX(-PI / 2), glow, 0, r + .03, 0, 0); lit.visible = false; bars.push({ b, y: 0, lit, t: 9, r, tag: tag(b, .7, 0, r + .06, 0) });
  }
  // เชือกร้อยสองข้าง พาดหน้าลูกสลับหลังลูก แล้วผูกกับหลัก
  const TOP = V(0, 0, 0); [-1, 1].forEach((s) => { const pts = [V(s * 1.75, H + 1.15, 0)]; for (let i = 0; i < N; i++) { const x = s * len(i) * .3, y = yOf(i), r = rad(i) * .86; pts.push(V(x, y + r * .7, r * .75), V(x, y - r * .7, r * .75), V(x, y - GAP / 2, 0)); } pts.push(V(s * .95, -H - 1.1, 0)); add(q, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 260, .05, 6), rope); });
  add(q, rod(V(-2.3, H + 1.15, 0), V(2.3, H + 1.15, 0), .13), wd); add(q, rod(V(-1.5, -H - 1.1, 0), V(1.5, -H - 1.1, 0), .11), wd); [-2.3, 2.3].forEach((x) => add(q, new T.SphereGeometry(.2, 16, 12), gilt, x, H + 1.15, 0));
  g.updateMatrixWorld(true); const at0 = (x, y, z = 0) => q.localToWorld(V(x, y, z)), up1 = at0(0, H + 1.15), lo1 = at0(0, -H - 1.1);
  [-1, 1].forEach((s) => { add(g, rod(V(s * 2, up1.y, up1.z), V(s * 2.6, .1, up1.z - 1.5), .13), wd); add(g, rod(V(s * 2, up1.y, up1.z), V(s * 1.9, .1, lo1.z + .5), .13), wd); add(g, rod(V(s * 1.25, lo1.y, lo1.z), V(s * 1.87, lo1.y - .1, lo1.z + .4), .08), wd); add(g, rod(V(s * 2.58, .5, up1.z - 1.45), V(s * 1.92, .5, lo1.z + .45), .09), wd); });
  add(g, rod(V(-2.55, .5, up1.z - 1.45), V(2.55, .5, up1.z - 1.45), .09), wd);
  const at = (m) => bars[keys.indexOf(m)], sticks = mallets(k, rbox(.36, .3, .5, .1), std('#c98f52', .6), 3); let left = 0, wide = false;
  const pts = (a, b) => [[-a, H + .5], [a, H + .5], [-b, -H - .5], [b, -H - .5]].map(([x, y]) => at0(x, y, .3)), dir = V(0, -Math.sin(TILT), Math.cos(TILT));
  return { g, hits, bars, stand: new T.Group(), dir, spot: (m) => at(m).b, frame: (low) => (wide && low ? pts(1.9, 1.7) : pts(2.9, 2.1)), // จอนอนเตี้ย: ตัดปลายลูกออกให้ลูกใหญ่ขึ้น
    turn(on) { wide = on; bars.forEach((o) => { o.tag.rotation.y = on ? -PI / 2 : 0; }); },
    strike(m, hand) { const o = at(m); if (!o) return; o.t = 0; sticks.hit(hand === 0 ? -.55 : hand === 1 ? .55 : (left & 2 ? .45 : -.45), o.r, o.b.position.z, hand); left = 1; },
    guide(ms) { bars.forEach((o, i) => { o.lit.visible = ms.includes(keys[i]); }); }, names(mode, only) { bars.forEach((o, i) => setTag(o.tag, tagOf(keys[i], mode, only), '', mode === 'do' ? 62 : 84)); },
    update(dt) { if (!left) return false; left = 0; bars.forEach((o) => { left |= dip(o, dt, 11); }); if (sticks.update(dt)) left = 1; return !!left; } };
}

/* ═════════ จะเข้: 3 สาย 11 นม · สายเอกอยู่ใกล้ผู้เล่น · ช่องของนม n = ระหว่างนม n−1 กับ n (นมห่างขึ้นที่เสียงสูงเล็กน้อยให้แตะง่าย) ═════════ */
export function jakhe() {
  const g = new T.Group(), NUT = -4.3, L = 8.4, Y = 2.55, ROW = [.68, 0, -.68], fx = (n) => NUT + L * (.55 * (1 - 2 ** (-n / 7)) + .45 * n * .0605), wd = teak(), top = std('#ffffff', .5, 0, { map: wood('#8a4a22', '#46200c', 90, .5) }), bone = std('#f3e7ca', .4), glow = glowMat(.62), flash = new T.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), keys = [], hits = [];
  // ตัว: หัวกว้างมน (ขวา) เรียวไปทางหาง (ซ้าย)
  const s = new T.Shape(); s.moveTo(-5.7, -.95); s.lineTo(.9, -1.12); s.bezierCurveTo(1.8, -1.2, 2.2, -1.72, 3.4, -1.72); s.bezierCurveTo(5.1, -1.72, 5.7, -.9, 5.7, 0); s.bezierCurveTo(5.7, .9, 5.1, 1.72, 3.4, 1.72); s.bezierCurveTo(2.2, 1.72, 1.8, 1.2, .9, 1.12); s.lineTo(-5.7, .95); s.closePath();
  add(g, slab(s, 1.1, .14).rotateX(-PI / 2), wd, 0, .85, 0); const inner = new T.Shape(s.getPoints(20).map((p) => P(p.x * .975, p.y * .93))); add(g, slab(inner, .08, .02).rotateX(-PI / 2), top, 0, 1.92, 0); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(s.getPoints(24).map((p) => V(p.x, 1.9, -p.y)), true, 'catmullrom', .1), 240, .045, 6), gilt);
  [[-4.9, 0], [2.6, 1.15], [2.6, -1.15], [4.7, .85], [4.7, -.85]].forEach(([x, z]) => add(g, lathe([[0, 0], [.2, 0], [.26, .12], [.16, .4], [.24, .95], [0, .95]], 20), wd, x, 0, z));
  // นม โต๊ะ หย่อง ลูกบิด
  add(g, rbox(.2, .62, 1.9, .06), bone, NUT, 2.2, 0); for (let n = 1; n <= 11; n++) { const h = .5 - n * .012; add(g, rbox(.13, h, 1.72, .04), wd, fx(n), 1.98 + h / 2, 0); add(g, rbox(.15, .06, 1.74, .02), bone, fx(n), 2 + h, 0); }
  add(g, rbox(.85, .4, 1.8, .08), brass, NUT + L, 2.16, 0); add(g, rbox(.14, .3, 1.7, .04), bone, 5.05, 2.1, 0);
  ROW.forEach((z, i) => { const zz = z * .9, x = -5.35 + i * .28; add(g, rod(V(x, 1.5, zz + (i ? -1 : 1) * .2), V(x, 1.5, (i ? -1 : 1) * 2), .09), std('#f0e4c8', .4)); add(g, lathe([[0, 0], [.1, 0], [.17, .1], [.1, .24], [0, .3]], 16).rotateX((i ? -1 : 1) * PI / 2), gilt, x, 1.5, (i ? -1 : 1) * 1.95); });
  const wire = ROW.map((z, i) => { const m = add(g, new T.CylinderGeometry([.018, .022, .026][i], [.018, .022, .026][i], L + .02, 6, 40).rotateZ(PI / 2), i < 2 ? std('#efe3c2', .4) : std('#e0b45a', .25, 1), NUT + L / 2, Y, z), u = { value: 0 }; m.material.onBeforeCompile = (h) => { h.uniforms.amp = u; h.vertexShader = 'uniform float amp;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.z += amp * cos(3.14159 * position.x / ${L.toFixed(2)});`); }; m.material.customProgramCacheKey = () => 'jk'; add(g, mergeGeometries([rod(V(NUT, Y, z), V(-5.35 + i * .28, 1.7, z * .9), .018, 6), rod(V(NUT + L, Y - .02, z), V(5.4, 2, z * .8), .018, 6)]), m.material); return { u, t: 9 }; });
  // ช่องแตะ: สายเอก/สายทุ้ม 12 ช่อง (0 = สายเปล่า) · สายลวด = ช่องเดียวยาวทั้งสาย
  const cellAt = (r, n) => { const a = n ? fx(n - 1) + .02 : NUT - .72, b = n ? fx(n) - .02 : NUT - .03; return [(a + b) / 2, b - a]; };
  const cell = (r, m, x, w) => { const b = new T.Group(); b.position.set(x, Y, ROW[r]); g.add(b); const hit = add(b, new T.BoxGeometry(w + .04, .1, .67), new T.MeshBasicMaterial({ visible: false }), 0, 0, 0, 0); hit.userData.m = m; hits.push(hit); const lit = add(b, new T.PlaneGeometry(w, .56).rotateX(-PI / 2), glow, 0, .04, 0, 0), press = add(b, new T.CircleGeometry(.17, 28).rotateX(-PI / 2), flash, 0, .06, 0, 0); lit.visible = press.visible = false; keys.push({ b, m, r, lit, press, t: 9, tag: tag(b, .54, 0, .08, 0) }); };
  [11, 8].forEach((open, r) => { for (let n = 0; n <= 11; n++) cell(r, open + n, ...cellAt(r, n)); }); cell(2, 4, (NUT - .72 + fx(11)) / 2, fx(11) - NUT + .72);
  const pickOf = (m) => keys.find((q) => q.m === m && q.r === (m > 10 ? 0 : m === 4 ? 2 : 1)); let last = null, left = 0; // ด กลางขึ้นไป = สายเอก
  // ไม้ดีด
  const pk = add(g, cyl(.05, .75, .11, 12), std('#f6ecd2', .3), 2.4, Y + .35, ROW[0]); pk.rotation.x = .5; pk.visible = false; let pt = 9, dirn = 1;
  return { g, hits, stand: new T.Group(), keys, spot: (m) => pickOf(m).b, touched(c, h) { last = h ? keys.find((q) => q.b === h.parent) : null; },
    frame: () => [[NUT - .8, 1.05], [fx(11) + .1, 1.05], [NUT - .8, -1.05], [fx(11) + .1, -1.05]].map(([x, z]) => V(x, Y, z)),
    turn(on) { keys.forEach((q) => { q.tag.rotation.y = on ? -PI / 2 : 0; }); },
    strike(m) { const q = last && last.m === m ? last : pickOf(m); if (!q) return; q.t = 0; wire[q.r].t = 0; pk.position.z = ROW[q.r]; pt = 0; dirn = -dirn; left = 1; },
    guide(ms) { keys.forEach((q) => { q.lit.visible = ms.includes(q.m) && pickOf(q.m) === q; }); }, names(mode, only) { keys.forEach((q) => setTag(q.tag, only && pickOf(q.m) !== q ? '' : tagOf(q.m, mode, only), '', mode === 'do' ? 62 : 84)); },
    update(dt) { if (!left) return false; left = 0; keys.forEach((q) => { q.press.visible = q.t < .16; if (q.t < .16) { q.t += dt; left = 1; } }); wire.forEach((w, i) => { if (w.t < 1.1) { w.t += dt; w.u.value = .05 * Math.exp(-w.t * 4) * Math.cos(w.t * (90 - i * 12)); left = 1; } else w.u.value = 0; }); pk.visible = pt < .35; if (pt < .35) { pt += dt; pk.position.z += dirn * dt * .5; left = 1; } return !!left; } };
}

/* ═════════ เบส 4 สาย: คอขยายกว้างกว่าของจริงให้แตะง่าย · ช่อง A3 = สาย A เฟรต 3 (0 = สายเปล่า เหนือนัต) ═════════ */
export function bass() {
  const g = new T.Group(), SCALE = 8.6, NUT = 5.2, SAD = NUT - SCALE, GAP = .27, NM = 'EADG', fy = (n) => NUT - SCALE * (1 - 2 ** (-n / 12)), sx = (i) => (i - 1.5) * GAP, HW = GAP * 2.12, parts = {}, hits = [], glow = glowMat(.62), body = lacquer('#8f1d22'), maple = std('#a8703a', .6), board = std('#ffffff', .8, 0, { map: wood('#33201a', '#160c08', 60, .6), envMapIntensity: .35 }), ivory = std('#efe6d0', .5);
  const s = new T.Shape(); s.moveTo(-.62, .1); s.bezierCurveTo(-1.1, .5, -1.25, 1.35, -1.72, 1.3); s.bezierCurveTo(-2.3, 1.2, -2.2, .2, -1.85, -.5); s.bezierCurveTo(-1.62, -1, -1.7, -1.5, -1.95, -2.1); s.bezierCurveTo(-2.4, -3.2, -1.8, -4.5, -.4, -4.6); s.bezierCurveTo(1, -4.7, 2.1, -4.1, 2.12, -3); s.bezierCurveTo(2.13, -2.1, 1.5, -1.7, 1.5, -1.05); s.bezierCurveTo(1.5, -.5, 1.95, -.1, 1.75, .35); s.bezierCurveTo(1.5, .8, .95, .5, .62, .1); s.closePath();
  add(g, slab(s, .46, .1), body, 0, 0, -.42); const guard = new T.Shape(); guard.moveTo(-.55, -.1); guard.bezierCurveTo(-1.5, -.5, -1.2, -1.6, -1.3, -2.2); guard.bezierCurveTo(-1.2, -2.8, -.3, -2.5, .4, -2.7); guard.bezierCurveTo(1.4, -3, 1.2, -1.9, 1.05, -1.2); guard.bezierCurveTo(1, -.6, .8, -.3, .55, -.1); guard.closePath(); add(g, slab(guard, .04, .01), ivory, 0, 0, .05);
  add(g, rbox(HW * 1.9, NUT + .5, .3, .08), maple, 0, NUT / 2 - .1, -.03); add(g, rbox(HW * 1.96, NUT + .9, .07, .02), board, 0, NUT / 2 - .45, .15); add(g, rbox(HW * 1.98, .1, .16, .02), ivory, 0, NUT, .18);
  const fr = []; for (let n = 1; n <= 20; n++) fr.push(rod(V(-HW * .97, fy(n), .195), V(HW * .97, fy(n), .195), .018, 8)); add(g, mergeGeometries(fr), chrome); [3, 5, 7, 9, 15, 17].forEach((n) => add(g, new T.CircleGeometry(.07, 24), ivory, 0, (fy(n) + fy(n - 1)) / 2, .19, 0)); [-.27, .27].forEach((x) => add(g, new T.CircleGeometry(.07, 24), ivory, x, (fy(12) + fy(11)) / 2, .19, 0));
  // หัว ลูกบิด ปิ๊กอัป สะพานสาย ปุ่ม
  const hd = new T.Shape(); hd.moveTo(-HW * .95, 0); hd.lineTo(HW * .95, 0); hd.bezierCurveTo(HW * 1.05, .4, HW * 1.5, .5, HW * 1.4, 1); hd.lineTo(HW * 1.1, 2.35); hd.bezierCurveTo(HW * .8, 2.75, -HW * .5, 2.75, -HW * .8, 2.3); hd.lineTo(-HW * 1.15, .6); hd.closePath(); add(g, slab(hd, .22, .04), maple, 0, NUT + .06, -.16);
  const lt = tex(256, 128, (c) => { c.font = 'italic 600 78px Georgia,serif'; c.fillStyle = '#2a1408'; c.textAlign = 'center'; c.fillText('Tanot', 128, 86); }); add(g, new T.PlaneGeometry(.8, .4), new T.MeshBasicMaterial({ map: lt, transparent: true }), .12, NUT + 2.36, .075, 0);
  [-1.15, -2.05].forEach((y) => { add(g, rbox(1.55, .34, .16, .06), dark, 0, y, .13); [0, 1, 2, 3].forEach((i) => [-.06, .06].forEach((d) => add(g, cyl(.035, .03).rotateX(PI / 2), chrome, sx(i) + d, y, .22))); }); add(g, rbox(1.3, .62, .1, .03), chrome, 0, SAD - .12, .1); [0, 1, 2, 3].forEach((i) => add(g, rbox(.17, .34, .12, .03), chrome, sx(i), SAD, .19)); [[1.3, -3.1], [1.05, -3.55], [.7, -3.9]].forEach(([x, y]) => add(g, cyl(.16, .16, .18).rotateX(PI / 2), chrome, x, y, .12));
  const wire = [...NM].map((nm, i) => { const r = [.028, .023, .019, .015][i], u = { value: 0 }, m = std('#dfe2e5', .3, 1); m.onBeforeCompile = (h) => { h.uniforms.amp = u; h.vertexShader = 'uniform float amp;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x += amp * cos(3.14159 * position.y / ${SCALE.toFixed(2)});`); }; m.customProgramCacheKey = () => 'bs'; add(g, new T.CylinderGeometry(r, r, SCALE, 8, 40), m, sx(i), (NUT + SAD) / 2, .27); const px = [-HW * .55, -HW * .2, HW * .2, HW * .55][i], py = NUT + .55 + i * .47; add(g, rod(V(sx(i), NUT, .27), V(px, py, .16), r, 6), m); add(g, cyl(.08, .16).rotateX(PI / 2), chrome, px, py, .12); add(g, rod(V(px, py, -.2), V(-HW * 1.5, py, -.2), .035), chrome); add(g, rbox(.3, .26, .08, .03), chrome, -HW * 1.6, py, -.2); return { u, t: 9 }; });
  for (let i = 0; i < 4; i++) for (let n = 0; n < 5; n++) {
    const id = NM[i] + n, a = n ? fy(n - 1) - .03 : NUT + .52, b = n ? fy(n) + .03 : NUT + .06, p = new T.Group(); p.position.set(sx(i), (a + b) / 2, .28); g.add(p); const hit = add(p, new T.BoxGeometry(GAP, a - b + .06, .06), new T.MeshBasicMaterial({ visible: false }), 0, 0, 0, 0); hit.userData.d = id; hits.push(hit);
    const lit = add(p, new T.PlaneGeometry(GAP * .86, a - b), glow, 0, 0, .02, 0), press = add(p, new T.CircleGeometry(.1, 24), new T.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false }), 0, 0, .04, 0); lit.visible = press.visible = false; parts[id] = { p, head: p, lit, press, i, t: 9, tag: tag(p, .23, 0, 0, .05, 0) };
  }
  const st = new T.Group(); g.add(st); add(st, rod(V(0, -4.9, -1.3), V(0, 1.6, -.9), .08), dark); [[-1.5, 1.1], [1.5, 1.1], [0, -2.6]].forEach(([x, z]) => { add(st, rod(V(0, -4.2, -1.25), V(x, -5.55, z - .8), .08), dark); add(st, new T.SphereGeometry(.12, 12, 10), rubber, x, -5.54, z - .8); }); add(st, rod(V(-1, -4.55, -1.2), V(1, -4.55, -1.2), .06), dark); [-1, 1].forEach((x) => { add(st, rod(V(x, -4.75, -1.2), V(x, -4.78, .25), .09), rubber); add(st, rod(V(x, -4.78, .25), V(x, -4.4, .3), .09), rubber); }); add(st, rod(V(0, 1.6, -.9), V(0, 1.6, -.3), .06), dark); add(st, rod(V(-.7, 1.6, -.3), V(.7, 1.6, -.3), .07), rubber);
  g.position.y = 5.68; let left = 0;
  return { g, parts, hits, stand: st, frame: () => [[-HW, NUT + .55], [HW, NUT + .55], [-HW, fy(4) - .05], [HW, fy(4) - .05]].map(([x, y]) => V(x, y, .28)),
    turn(on) { for (const id in parts) parts[id].tag.rotation.z = on ? -PI / 2 : 0; },
    guide(ids) { for (const id in parts) parts[id].lit.visible = ids.includes(id); }, hit(id) { const q = parts[id]; q.t = 0; wire[q.i].t = 0; left = 1; },
    names(mode, only) { for (const id in parts) setTag(parts[id].tag, !only || only.includes(id) ? west({ E: 28, A: 33, D: 38, G: 43 }[id[0]] + +id[1], mode) : '', '', mode === 'en' ? 78 : 52); },
    update(dt) { if (!left) return false; left = 0; for (const id in parts) { const q = parts[id]; q.press.visible = q.t < .16; if (q.t < .16) { q.t += dt; left = 1; } } wire.forEach((w, i) => { if (w.t < 1.4) { w.t += dt; w.u.value = .035 * Math.exp(-w.t * 3) * Math.cos(w.t * (70 + i * 12)); left = 1; } else w.u.value = 0; }); return !!left; } };
}
