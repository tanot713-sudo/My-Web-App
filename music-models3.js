/* music-models3.js — โมเดลเครื่องสีและเครื่องเป่าของ music.html จากโค้ดล้วน (ไวโอลิน ซอด้วง ขลุ่ยเพียงออ แคน) · กฎ: docs/rules/music.md · หน่วย = 10 ซม. · x ขวา, y ขึ้น, z เข้าหาผู้เล่น
   ช่องแตะกว้างกว่าของจริงให้นิ้วแตะบนมือถือได้ · air(m, แรง, dx) = เสียงที่ดังอยู่ (0 = เงียบ) กับระยะที่คันชักขยับ */
import * as T from 'three';
import { V, add, slab, rbox, rod, cyl, lathe, wood, lacquer, brass, dark, gilt, glowMat, tag, setTag, tagOf, std, tex, DO, RO, CD, PC } from './music-models.js';
const PI = Math.PI;
const west = (m, mode, only) => { if (!mode || (only && !only.includes(m))) return ''; const w = PC.includes(m % 12), i = PC.indexOf(w ? m % 12 : m % 12 - 1); return (mode === 'th' ? DO : mode === 'en' ? CD : RO)[i] + (w ? '' : '♯'); };
/** ช่องแตะตั้งตรงหันเข้าหาผู้เล่น · cells = [{m, r, x, y, w, h}] · home(m) = แถวที่ใช้บอกตำแหน่งเมื่อเสียงเดียวกันมีหลายที่ */
function board(g, z, cells, home, label, size) {
  const glow = glowMat(.62), flash = new T.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), hits = [];
  const keys = cells.map((c) => {
    const b = new T.Group(); b.position.set(c.x, c.y, z); g.add(b); const hit = add(b, new T.PlaneGeometry(c.w, c.h), new T.MeshBasicMaterial({ visible: false }), 0, 0, 0, 0); hit.userData.m = c.m; hits.push(hit);
    const lit = add(b, new T.PlaneGeometry(c.w * .82, c.h * .86), glow, 0, 0, .02, 0), press = add(b, new T.CircleGeometry(.12, 28), flash, 0, 0, .04, 0), q = Math.min(c.w * 1.2, c.h * 1.15, .46); lit.visible = press.visible = false; return { b, m: c.m, r: c.r, lit, press, tag: tag(b, q, 0, 0, .06, 0) };
  }), of = (m) => keys.find((q) => q.m === m && q.r === home(m)) || keys.find((q) => q.m === m); let last = null;
  return { keys, hits, of, spot: (m) => of(m).b, touched(c, h) { last = h ? keys.find((q) => q.b === h.parent) : null; }, turn(on) { keys.forEach((q) => { q.tag.rotation.z = on ? -PI / 2 : 0; }); },
    guide(ms) { keys.forEach((q) => { q.lit.visible = ms.includes(q.m) && of(q.m) === q; }); }, names(mode, only) { keys.forEach((q) => setTag(q.tag, only && of(q.m) !== q ? '' : label(q.m, mode, only), '', mode === 'en' ? 84 : size)); },
    now: (m) => (last && last.m === m ? last : m ? of(m) : null), show(q) { keys.forEach((k) => { k.press.visible = k === q; }); } };
}
/** สายตั้ง: สั่นด้วย shader · u.value = ความกว้างของการสั่น */
function wire(g, x, z, y0, y1, r, mat) {
  const L = y1 - y0, m = add(g, new T.CylinderGeometry(r, r, L, 6, 40), mat, x, (y0 + y1) / 2, z), u = { value: 0 };
  m.material.onBeforeCompile = (h) => { h.uniforms.amp = u; h.vertexShader = 'uniform float amp;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x += amp * cos(3.14159 * position.y / ${L.toFixed(2)});`); }; m.material.customProgramCacheKey = () => 'sw' + L.toFixed(2); return u;
}
/** คันชัก: เลื่อนตามนิ้ว หรือเลื่อนเองเมื่อเล่นจากคีย์บอร์ด/ตัวอย่าง · คืน {o, move, step} */
function bower(g, o, home, reach) {
  o.position.x = home; let dir = 1, auto = 0; g.add(o);
  return { o, push(dx) { auto = 0; o.position.x = Math.max(home - reach, Math.min(home + reach, o.position.x + dx)); }, run(v) { auto = v; }, turn() { dir = -dir; },
    step(dt) { if (!auto) return false; o.position.x += dir * dt * (1.4 + auto * 2.4); if (Math.abs(o.position.x - home) > reach) { o.position.x = home + dir * reach; dir = -dir; } return true; } };
}
const stick = (g, y0, y1, z, mat) => { add(g, cyl(1.5, .16, 1.6, 40), mat, 0, .08, z); add(g, rod(V(0, .1, z), V(0, y1, z), .09), mat); add(g, rod(V(-.55, y0, z + .1), V(.55, y0, z + .1), .08), mat); [-.55, .55].forEach((x) => add(g, rod(V(x, y0, z + .1), V(x, y0 + .15, z + .95), .08), mat)); };
/* การเคลื่อนไหวร่วมของเครื่องสี: strings = [u] · row(q) = สายของช่อง */
function bowed(b, bow, strings) {
  let on = null, v = 0, t = 0, was = 0;
  return { air(m, lv, dx) { const q = lv > 0 || m ? b.now(m) : null; if (q !== on) { on = q; b.show(q); if (q && dx === undefined && m !== was) bow.turn(); was = m; } v = q ? lv : 0; if (dx === undefined) bow.run(v); else bow.push(dx); if (q) bow.o.rotation.z = q.tilt || 0; },
    update(dt) { let busy = bow.step(dt); t += dt; strings.forEach((u, i) => { const goal = on && on.r === i ? v : 0; u.lv = (u.lv || 0) + (goal - (u.lv || 0)) * Math.min(1, dt * 12); u.value = u.lv > .02 ? .035 * u.lv * Math.cos(t * (88 - i * 9)) : 0; if (u.lv > .02) busy = true; }); return busy; } };
}

/* ═════════ ไวโอลิน ═════════ */
export function violin() {
  const g = new T.Group(), B = 6.3, L = 5.58, NUT = B + L, X = [-.45, -.15, .15, .45], OPEN = [55, 62, 69, 76], fy = (n) => NUT - L * (1 - 2 ** (-n / 12)), ZF = .62, ZS = .74, flame = wood('#a8551f', '#6b2c0c', 46, .45), varn = new T.MeshPhysicalMaterial({ map: flame, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }), edge = lacquer('#5a2408'), ebony = std('#1b1716', .42), silver = std('#d5d8da', .3, 1);
  const s = new T.Shape(); s.moveTo(0, 3.32); const half = [[.55, 3.36, 1.44, 3.2, 1.44, 2.25], [1.44, 1.8, 1.2, 1.62, 1.36, 1.3], [.98, 1.16, .92, .85, .92, .4], [.92, -.1, 1.02, -.4, 1.5, -.52], [1.4, -.8, 1.8, -1.05, 1.8, -1.62], [1.8, -2.5, .95, -2.74, 0, -2.74]]; half.forEach((q) => s.bezierCurveTo(...q));
  [[-.95, -2.74, -1.8, -2.5, -1.8, -1.62], [-1.8, -1.05, -1.4, -.8, -1.5, -.52], [-1.02, -.4, -.92, -.1, -.92, .4], [-.92, .85, -.98, 1.16, -1.36, 1.3], [-1.2, 1.62, -1.44, 1.8, -1.44, 2.25], [-1.44, 3.2, -.55, 3.36, 0, 3.32]].forEach((q) => s.bezierCurveTo(...q));
  add(g, slab(s, .62, .12, 14), varn, 0, B, -.32); const rim = s.getPoints(14).map((p) => V(p.x * .965, p.y * .972 + B, .305)); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(rim, true, 'catmullrom', .1), 260, .022, 5), edge);
  // ช่องเสียงรูปตัว f
  for (const k of [-1, 1]) { const c = new T.CatmullRomCurve3([[.52, .72], [.64, .84], [.72, .7], [.66, .35], [.74, 0], [.82, -.36], [.7, -.52], [.6, -.4]].map(([x, y]) => V(k * x, y + B - .1, .315))); add(g, new T.TubeGeometry(c, 60, .035, 6), dark); [[.55, .72], [.67, -.42]].forEach(([x, y]) => add(g, new T.CircleGeometry(.075, 20), dark, k * x, y + B - .1, .325, 0)); }
  // คอ ฟิงเกอร์บอร์ด หัว
  add(g, rbox(.62, 2.7, .42, .16), varn, 0, NUT - 1.2, .16); const FB = [NUT, NUT - 4.6]; add(g, rbox(1.28, FB[0] - FB[1], .2, .05), ebony, 0, (FB[0] + FB[1]) / 2, ZF - .12); add(g, rbox(1.28, .09, .3, .03), std('#efe4c8', .4), 0, NUT + .03, ZF - .1);
  [2, 4, 5, 7].forEach((n) => add(g, rbox(1.28, .035, .02, .005), std('#f4f1e8', .6), 0, fy(n), ZF, 0)); // แถบบอกนิ้วแบบไวโอลินฝึก
  add(g, rbox(.6, 1.35, .44, .14), varn, 0, NUT + .76, .1); add(g, rbox(.34, 1.05, .1, .03), dark, 0, NUT + .72, .31); const sc = add(g, new T.TorusGeometry(.2, .12, 14, 30), varn, 0, NUT + 1.55, .12); sc.rotation.y = PI / 2; add(g, cyl(.13, .62, .13, 20), varn, 0, NUT + 1.55, .12).rotation.z = PI / 2;
  [0, 1, 2, 3].forEach((i) => { const k = i % 2 ? 1 : -1, y = NUT + .35 + i * .26; add(g, rod(V(-k * .35, y, .18), V(k * .62, y, .18), .055), ebony); const p = add(g, cyl(.19, .12, .15, 24), ebony, k * .74, y, .18); p.rotation.x = PI / 2; });
  // หย่อง หางปลา ที่รองคาง
  add(g, rbox(1.16, .1, .5, .03), std('#dcb981', .6), 0, B, .5); const tp = new T.Shape(); tp.moveTo(-.5, 0); tp.lineTo(.5, 0); tp.lineTo(.24, -1.75); tp.lineTo(-.24, -1.75); tp.closePath(); add(g, slab(tp, .14, .04), ebony, 0, B - .75, .4); add(g, lathe([[0, 0], [.5, 0], [.62, .08], [.45, .2], [0, .16]], 30).rotateX(PI / 2), ebony, -.85, B - 2, .3);
  const strings = X.map((x, i) => { const mat = std(['#cdbf9a', '#d5d8da', '#d5d8da', '#e8eaec'][i], .3, .9), u = wire(g, x, ZS, B, NUT, [.026, .022, .018, .013][i], mat); add(g, rod(V(x, NUT, ZS), V(x * .5, NUT + .4 + i * .24, .25), .014, 6), silver); add(g, rod(V(x, B, ZS), V(x * .8, B - .85, .56), .014, 6), silver); return u; });
  const cells = []; OPEN.forEach((o, r) => { for (let n = 0; n <= 7; n++) { const a = n ? fy(n - 1) : NUT + .42, b = fy(n); cells.push({ m: o + n, r, x: X[r], y: (a + b) / 2, w: .3, h: a - b }); } });
  const b = board(g, ZS + .03, cells, (m) => (m >= 76 ? 3 : m >= 69 ? 2 : m >= 62 ? 1 : 0), west, 58); b.keys.forEach((q) => { q.tilt = (q.r - 1.5) * -.05; });
  const bow = new T.Group(); bow.position.set(0, NUT - 2.42, ZS + .1); add(bow, rod(V(-3.9, 0, .34), V(3.9, 0, .34), .05), lacquer('#5c2a12')); add(bow, rbox(7.3, .13, .02, .005), std('#f3ecd9', .7), .1, 0, .02); add(bow, rbox(.7, .16, .34, .04), ebony, -3.55, 0, .18); add(bow, rbox(.16, .16, .36, .03), std('#f1e6cc', .4), 3.85, 0, .18); add(bow, cyl(.062, .3, .062, 16), brass, -4.05, 0, .34).rotation.z = PI / 2;
  const mv = bowed(b, bower(g, bow, 0, 2.6), strings), stand = new T.Group(); stick(stand, B + 2.6, B + 2.6, -.75, std('#2a2b2e', .4, .6)); g.add(stand);
  return { g, stand, bow, hits: b.hits, keys: b.keys, spot: b.spot, touched: b.touched, turn: b.turn, guide: b.guide, names: b.names, frame: () => [[-.72, NUT + .5], [.72, NUT + .5], [-.72, NUT - 2.75], [.72, NUT - 2.75]].map(([x, y]) => V(x, y, ZS)), air: mv.air, update: mv.update };
}

/* ═════════ ซอด้วง: สายทุ้ม ซ (ซ้าย) สายเอก ร (ขวา) · คันชักอยู่ระหว่างสาย ═════════ */
export function duang() {
  const g = new T.Group(), B = 3.4, L = 6.2, NUT = B + L, X = [-.31, .31], OPEN = [8, 12], N = [4, 5], fy = (n) => NUT - L * (1 - 2 ** (-n / 7)), ZS = .8, wd = new T.MeshPhysicalMaterial({ map: wood('#4a1d10', '#200a05', 60, .5), roughness: .28, clearcoat: 1, clearcoatRoughness: .1 }), bone = std('#f1e7cd', .38);
  // กระบอก หน้าซอ (หนังงู) คันทวน โขน ลูกบิด
  add(g, cyl(.78, 2.1, .86, 48).rotateX(PI / 2), wd, 0, B, -.55); [-1.6, -.2, .47].forEach((z) => add(g, new T.TorusGeometry(z < -1 ? .86 : .8, .045, 10, 48), bone, 0, B, z)); add(g, new T.CircleGeometry(.76, 48), std('#ffffff', .55, 0, { map: tex(256, 256, (c) => { c.fillStyle = '#d8c69c'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 14) for (let x = (y / 14 % 2) * 9; x < 256; x += 18) { c.fillStyle = (x * 7 + y * 3) % 5 < 2 ? 'rgba(60,42,22,.6)' : 'rgba(120,92,50,.35)'; c.beginPath(); c.ellipse(x, y, 8, 6, 0, 0, 7); c.fill(); } }) }), 0, B, .51, 0);
  add(g, lathe([[0, -.3], [.13, -.3], [.13, 2], [.15, 5], [.17, 8.6], [0, 8.6]], 24), wd, 0, B, .1); [1.1, 6.35, 8.4].forEach((y) => add(g, cyl(.2, .1, .2, 24), bone, 0, B + y, .1)); { const c = new T.CatmullRomCurve3([V(0, B + 8.5, .1), V(0, B + 9.2, .06), V(0, B + 9.9, -.18), V(0, B + 10.5, -.62)]); add(g, new T.TubeGeometry(c, 24, .15, 14), wd); add(g, new T.SphereGeometry(.17, 20, 14), bone, 0, B + 10.52, -.64); }
  [[7.1, -1], [7.8, 1]].forEach(([y, k], i) => { add(g, rod(V(-k * .3, B + y, .1), V(k * 1.35, B + y, .1), .07), wd); add(g, lathe([[0, 0], [.08, 0], [.17, .12], [.13, .34], [.06, .44], [0, .44]], 20).rotateZ(-k * PI / 2), bone, k * 1.35, B + y, .1); add(g, rod(V(X[i], NUT, ZS), V(k * .1, B + y, .22), .016, 6), std('#e9dfc2', .5)); });
  add(g, rbox(.95, .08, .1, .03), bone, 0, NUT + .02, ZS - .06); add(g, rod(V(0, NUT, .1), V(0, NUT, ZS - .05), .06), bone); add(g, rbox(.8, .1, .3, .03), bone, 0, B + .05, .64); // รัดอก · หย่อง
  const strings = X.map((x, i) => wire(g, x, ZS, B, NUT, [.026, .017][i], std('#efe5c9', .45))), cells = []; OPEN.forEach((o, r) => { for (let n = 0; n < N[r]; n++) { const a = n ? fy(n - 1) : NUT + .55, b = fy(n); cells.push({ m: o + n, r, x: X[r], y: (a + b) / 2, w: .6, h: a - b }); if (n) add(g, rbox(.2, .03, .02, .005), bone, X[r], b, ZS - .1); } });
  const b = board(g, ZS + .03, cells, (m) => (m >= 12 ? 1 : 0), tagOf, 62), bow = new T.Group(), arc = new T.CatmullRomCurve3([V(-3.7, 0, .05), V(-2, 0, .34), V(0, 0, .42), V(2.2, 0, .3), V(3.7, 0, .02)]); b.keys.forEach((q) => { q.tilt = (q.r - .5) * -.07; });
  bow.position.set(0, NUT - 2.72, ZS + .06); add(bow, new T.TubeGeometry(arc, 60, .055, 10), wd); add(bow, rbox(7.1, .1, .025, .005), std('#f3ecd9', .7), 0, 0, 0); add(bow, new T.SphereGeometry(.1, 16, 12), bone, -3.75, 0, .04); add(bow, new T.SphereGeometry(.1, 16, 12), bone, 3.75, 0, .02);
  const mv = bowed(b, bower(g, bow, 0, 2.5), strings), stand = new T.Group(); add(stand, rbox(2.6, .3, 2.2, .1), std('#3a1a10', .5), 0, .15, -.4); add(stand, rod(V(0, .2, -.5), V(0, B - .75, -.5), .13), std('#3a1a10', .5)); g.add(stand);
  return { g, stand, bow, hits: b.hits, keys: b.keys, spot: b.spot, touched: b.touched, turn: b.turn, guide: b.guide, names: b.names, frame: () => [[-.8, NUT + .62], [.8, NUT + .62], [-.8, NUT - 3], [.8, NUT - 3]].map(([x, y]) => V(x, y, ZS)), air: mv.air, update: mv.update };
}

/* ═════════ ขลุ่ยเพียงออ: แตะรูไหน = ปิดตั้งแต่รูบนสุดถึงรูนั้น (ตารางนิ้ว DLTV) · ซ้าย = เปิดนิ้วค้ำ (ด สูง) · ขวา = นิ้วเดิม เป่าแรง (ร ม สูง) ═════════ */
export function khlui() {
  const g = new T.Group(), R = .29, TOP = 11, GAP = .62, H1 = TOP - 2.3, hy = (k) => H1 - (k - 1) * GAP - (k > 3 ? .1 : 0), Z = R, bamboo = std('#ffffff', .42, 0, { map: tex(256, 1024, (c) => { const l = c.createLinearGradient(0, 0, 0, 1024); l.addColorStop(0, '#d9ab62'); l.addColorStop(1, '#c08a44'); c.fillStyle = l; c.fillRect(0, 0, 256, 1024); c.globalAlpha = .25; for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#8a5a24' : '#edcb8c'; c.fillRect(Math.random() * 256, 0, 1 + Math.random() * 2, 1024); } c.globalAlpha = .75; c.fillStyle = '#5a2c10'; for (const y0 of [40, 850]) for (let y = 0; y < 120; y += 24) for (let x = (y / 24 % 2) * 16; x < 256; x += 32) { c.beginPath(); c.moveTo(x, y0 + y); c.lineTo(x + 11, y0 + y + 11); c.lineTo(x, y0 + y + 22); c.lineTo(x - 11, y0 + y + 11); c.fill(); } }) }), hole = std('#1a0f08', .9), skin = std('#d9a27c', .62), nail = std('#f0cdb4', .35), glow = glowMat(.5);
  add(g, cyl(R, 7.6, R * .97, 48, true), bamboo, 0, TOP - 3.8, 0); add(g, cyl(R * .82, 7.62, R * .82, 32), hole, 0, TOP - 3.8, 0); add(g, cyl(R * .8, .3, R * .8, 32), std('#8a5a2c', .7), 0, TOP - .13, 0); [0, 7.6].forEach((d) => add(g, new T.TorusGeometry(R * .93, .035, 8, 40).rotateX(PI / 2), gilt, 0, TOP - d, 0));
  { const c = new T.CatmullRomCurve3([V(-R, TOP - 7, 0), V(-.6, TOP - 7.3, .1), V(-.5, TOP - 8, .15), V(-.62, TOP - 8.6, .1)]); add(g, new T.TubeGeometry(c, 24, .035, 8), std('#8c2f22', .8)); add(g, lathe([[0, 0], [.1, .05], [.13, .5], [.04, .62], [0, .62]], 14), std('#8c2f22', .9), -.62, TOP - 9.2, .1); }
  const cells = [], fingers = [], rings = []; for (let k = 1; k <= 7; k++) { const y = hy(k); add(g, new T.CircleGeometry(.095, 28), hole, 0, y, Z + .012, 0); add(g, new T.RingGeometry(.095, .125, 28), std('#7a4a1e', .7), 0, y, Z + .011, 0); rings.push(add(g, new T.RingGeometry(.13, .2, 32), glow, 0, y, Z + .2, 0)); cells.push({ m: 18 - k, r: 0, x: .1, y, w: 1.1, h: GAP + (k === 3 || k === 4 ? .05 : 0) });
    const f = new T.Group(); f.position.set(-.33, y, Z + .09); add(f, new T.CapsuleGeometry(.125, .62, 6, 16).rotateZ(PI / 2), skin, 0, 0, 0).scale.z = .72; add(f, new T.SphereGeometry(.09, 16, 10), nail, .3, 0, .075, 0).scale.set(1.1, .85, .35); f.visible = false; g.add(f); fingers.push(f); }
  // นิ้วค้ำอยู่ด้านหลัง → วงซ้าย = เปิดรูค้ำ · วงขวา = เป่าแรง
  const ring = (x, y, wavy) => { add(g, new T.RingGeometry(.21, .25, 40), std('#f3e2bd', .4), x, y, Z, 0); if (wavy) for (let i = 0; i < 3; i++) add(g, new T.TubeGeometry(new T.CatmullRomCurve3([0, 1, 2, 3, 4].map((q) => V(x - .52 + q * .055, y + (i - 1) * .1 + (q % 2 ? .02 : -.02), Z))), 16, .012, 5), std('#f3e2bd', .5)); else add(g, new T.CircleGeometry(.1, 28), hole, x, y, Z, 0); };
  const thumbY = (hy(1) + hy(2)) / 2; ring(-1.02, thumbY); cells.push({ m: 18, r: 1, x: -1.02, y: thumbY, w: .8, h: 1.1 }); [[19, 6], [20, 5]].forEach(([m, k]) => { ring(1.2, hy(k), true); cells.push({ m, r: 2, x: 1.15, y: hy(k), w: .95, h: GAP }); });
  const b = board(g, Z + .3, cells, (m) => (m === 18 ? 1 : m > 18 ? 2 : 0), tagOf, 62); b.keys.forEach((q) => { if (!q.r) { q.tag.position.x = .42; q.press.position.x = q.lit.position.x = -.1; } else q.press.visible = false; q.lit.geometry = new T.CircleGeometry(.24, 32); });
  const shut = (m) => (!m ? 0 : m === 18 ? 1 : m > 18 ? 25 - m : 18 - m); // จำนวนรูที่ปิด
  const stand = new T.Group(); add(stand, cyl(1.1, .2, 1.2, 40), std('#4a2412', .5), 0, .1, 0); add(stand, rod(V(0, .1, 0), V(0, TOP - 7.3, 0), .12), std('#4a2412', .5)); g.add(stand); rings.forEach((q) => { q.visible = false; });
  return { g, stand, hits: b.hits, keys: b.keys, fingers, shut, spot: b.spot, touched: b.touched, turn: b.turn, names: b.names,
    guide(ms) { b.guide(ms); const n = shut(ms[0]); rings.forEach((q, i) => { q.visible = i < n; }); }, frame: () => [[-1.35, hy(1) + .42], [1.6, hy(1) + .42], [-1.35, hy(7) - .42], [1.6, hy(7) - .42]].map(([x, y]) => V(x, y, Z)),
    air(m) { const n = shut(m); fingers.forEach((f, i) => { f.visible = i < n; }); const q = m ? b.now(m) : null; b.show(q && q.r ? q : null); }, update: () => false };
}

/* ═════════ แคน 16 ลูก (ผังลูก = MusicThai.PIPES) · ตอนไม่เล่น = แคนตั้ง · ตอนเล่น = กางสองแถวออกจากเต้า ซ้ายมือซ้าย ขวามือขวา ใกล้ปากอยู่ล่าง ═════════ */
export function khaen(PIPES) {
  const g = new T.Group(), stand = new T.Group(), play = new T.Group(); g.add(stand, play); play.visible = false;
  const reed = (a, b) => std('#ffffff', .46, 0, { map: tex(64, 512, (c) => { const l = c.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, a); l.addColorStop(1, b); c.fillStyle = l; c.fillRect(0, 0, 64, 512); c.globalAlpha = .22; for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? '#7a5220' : '#f3dca4'; c.fillRect(Math.random() * 64, 0, 1 + Math.random() * 2, 512); } }) }), canes = [reed('#dcb870', '#c79a50'), reed('#d2a95e', '#b98a42'), reed('#e2c482', '#cba45c')];
  const chest = new T.MeshPhysicalMaterial({ map: wood('#8a4a24', '#4d220f', 30, .4), roughness: .34, clearcoat: .8, clearcoatRoughness: .15 }), wax = std('#1c1a17', .8), node = std('#8f6a34', .6), vine = std('#6d4a24', .85), hole = std('#120b06', .95), skin = std('#d9a27c', .62), nail = std('#f0cdb4', .35);
  // แคนตั้ง: แถวหน้า = ลูกซ้าย แถวหลัง = ลูกขวา · ลูกใกล้ปากยาวสุด
  const CH = 4.1, P = .2, px = (i) => (3.5 - i) * P; [0, 1].forEach((r) => { const z = r ? -.13 : .13; for (let i = 0; i < 8; i++) { const top = 11.2 - i * .34, low = 1.35 + i * .1, x = px(i); add(stand, rod(V(x, low, z), V(x, top, z), .094), canes[(i + r) % 3]); [low + 1.1, CH + 1.9, CH + 4.1].forEach((y, k) => { if (y + i * .07 < top - .3) add(stand, new T.TorusGeometry(.096, .011, 6, 20).rotateX(PI / 2), node, x, y + i * .07 * (k ? 1 : -1), z); }); add(stand, new T.CircleGeometry(.03, 14), hole, x, CH + (i ? .82 : .5), z + (r ? -1 : 1) * .096, 0).rotation.y = r ? PI : 0; } });
  [1.95, CH + 2.6, CH + 4.6].forEach((y) => [-.05, .05].forEach((d) => add(stand, rbox(P * 8 + .06, .075, .5, .03), vine, 0, y + d, 0)));
  add(stand, rbox(P * 8 + .22, .92, .56, .1), wax, 0, CH, 0); { const b = add(stand, new T.SphereGeometry(1, 48, 28), chest, 0, CH, 0); b.scale.set(1.12, .36, .46); add(stand, cyl(.13, .34, .17, 24), chest, 1.2, CH, 0).rotation.z = -PI / 2; add(stand, new T.SphereGeometry(.12, 20, 14), chest, -1.17, CH, 0); }
  add(stand, cyl(1.15, .2, 1.25, 40), std('#4a2412', .5), 0, .1, 0); add(stand, rod(V(0, .1, 0), V(0, 2.2, 0), .1), std('#4a2412', .5)); add(stand, rbox(P * 8 + .3, .12, .62, .04), std('#4a2412', .5), 0, 1.32, 0);
  // ตอนเล่น
  const ROW = .8, Y = 6, HX = 1.02, cells = [], fingers = [], ry = (i) => Y + (i - 3.5) * ROW;
  PIPES.forEach((list, r) => list.forEach((m, i) => { const s = r ? 1 : -1, y = ry(i); add(play, rod(V(s * .3, y, 0), V(s * 11, y, 0), .29), canes[(i + r) % 3]); [2.35 + (i % 3) * .12, 5.4].forEach((x) => add(play, new T.TorusGeometry(.295, .03, 8, 32).rotateY(PI / 2), node, s * x, y, 0)); add(play, new T.CircleGeometry(.1, 28), hole, s * HX, y, .3, 0); add(play, new T.RingGeometry(.1, .13, 28), std('#6d4a24', .7), s * HX, y, .299, 0);
    cells.push({ m, r, x: s * 1.18, y, w: 1.75, h: ROW }); const f = new T.Group(); f.position.set(s * (HX + .33), y, .4); f.scale.x = -s; add(f, new T.CapsuleGeometry(.15, .62, 6, 16).rotateZ(PI / 2), skin, 0, 0, 0).scale.z = .72; add(f, new T.SphereGeometry(.105, 16, 10), nail, .3, 0, .09, 0).scale.set(1.1, .85, .35); f.visible = false; play.add(f); fingers.push(f); }));
  add(play, rbox(.86, ROW * 8 + .3, .62, .2), wax, 0, Y, 0); { const b = add(play, new T.SphereGeometry(1, 40, 40), chest, 0, Y, .12); b.scale.set(.36, ROW * 4 + .32, .5); add(play, cyl(.17, .5, .22, 28), chest, 0, Y - ROW * 4 - .42, .12); }
  const b = board(play, .5, cells, (m) => (PIPES[1].includes(m) ? 1 : 0), tagOf, 62); let was = '';
  b.keys.forEach((q) => { const s = q.r ? 1 : -1; q.lit.geometry = new T.RingGeometry(.15, .3, 36); q.lit.position.x = q.press.position.x = s * (HX - 1.18); q.tag.position.x = s * .42; });
  return { g, stand, play, flip: true, hits: b.hits, keys: b.keys, fingers, spot: b.spot, touched: b.touched, guide: b.guide, names: b.names, turn(on) { b.turn(on); if (on) b.keys.forEach((q) => { q.tag.rotation.z = PI / 2; }); },
    frame: () => [[-1.98, -1], [1.98, -1], [-1.98, 1], [1.98, 1]].map(([x, k]) => V(x, Y + k * (ROW * 4 + .1), .3)),
    air(ms) { const on = (ms || []).map((m) => b.now(m)), k = on.map((q) => q.m).join(); if (k === was) return; was = k; fingers.forEach((f, i) => { f.visible = on.includes(b.keys[i]); }); }, update: () => false };
}
