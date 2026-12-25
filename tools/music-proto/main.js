/* ต้นแบบ: ห้องซ้อม 3D — กล้อง, การแตะ, ปุ่ม */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './models.js';
import * as S from './sound.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new T.Vector3(x, y, z), msg = $('msg');
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { msg.textContent = 'เครื่องนี้เปิดภาพ 3 มิติไม่ได้'; throw e; }
document.body.prepend(R.domElement); const cv = R.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', 'เครื่องดนตรี 3 มิติ');
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .3, 200), calm = matchMedia('(prefers-reduced-motion: reduce)');
{ const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .55; p.dispose(); }
scene.add(new T.HemisphereLight('#fff3de', '#5a4a38', .7));
const sun = new T.DirectionalLight('#ffe9c8', 2.6); sun.position.set(-11, 26, 15); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .025; sun.shadow.radius = 4; scene.add(sun, sun.target);

// ห้อง: พื้นไม้ ผนังโค้ง พรม
{
  const planks = M.tex(1024, 1024, (g) => { for (let i = 0; i < 8; i++) { let y = -Math.random() * 500; while (y < 1024) { const h = 380 + Math.random() * 420; g.fillStyle = `hsl(${27 + Math.random() * 6},${38 + Math.random() * 10}%,${40 + Math.random() * 9}%)`; g.fillRect(i * 128, y, 128, h); g.strokeStyle = '#4a2c14'; for (let k = 0; k < 16; k++) { g.globalAlpha = .1 + Math.random() * .14; g.lineWidth = 1 + Math.random() * 2; const x = i * 128 + Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 8 - 4, y + h); g.stroke(); } g.globalAlpha = .55; g.lineWidth = 2; g.strokeRect(i * 128, y, 128, h); g.globalAlpha = 1; y += h; } } }, [15, 15]);
  const fl = new T.Mesh(new T.CircleGeometry(92, 64).rotateX(-Math.PI / 2), M.std('#ffffff', .82, 0, { map: planks })); fl.receiveShadow = true; scene.add(fl);
  const wall = M.tex(64, 512, (g) => { const l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#1f4541'); l.addColorStop(.62, '#3f7d74'); l.addColorStop(.86, '#4a8a80'); g.fillStyle = l; g.fillRect(0, 0, 64, 512); g.fillStyle = '#24504a'; g.fillRect(0, 462, 64, 50); g.fillStyle = '#e8d9b8'; g.fillRect(0, 458, 64, 4); });
  const w = new T.Mesh(new T.CylinderGeometry(90, 90, 90, 64, 1, true), new T.MeshBasicMaterial({ map: wall, side: T.BackSide })); w.position.y = 45; scene.add(w);
  const rug = new T.Mesh(new T.CircleGeometry(12.6, 80).rotateX(-Math.PI / 2), M.std('#ffffff', 1, 0, { map: M.tex(1024, 1024, (g) => { [[512, '#d9c7a0'], [490, '#8c3b2e'], [430, '#d9c7a0'], [418, '#264d49'], [250, '#d9c7a0'], [240, '#8c3b2e']].forEach(([r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(512, 512, r, 0, 7); g.fill(); }); }) })); rug.position.y = .03; rug.receiveShadow = true; scene.add(rug);
}

await Promise.race([document.fonts.load('600 40px "IBM Plex Sans Thai"', 'โด').catch(() => 0), new Promise((r) => setTimeout(r, 1500))]);
const made = {}, make = { piano: M.piano, guitar: M.guitar, drums: M.drums };
const CENTER = { piano: V(0, 0, -5), guitar: V(0, 0, 0), drums: V(-.3, 0, -.4) };
function box(o, skip = []) { const was = skip.map((s) => s.visible), b = new T.Box3(); o.traverse((m) => { if (m.isMesh && !skip.some((s) => { let q = m; while (q) { if (q === s) return true; q = q.parent; } return false; })) b.expandByObject(m); }); skip.forEach((s, i) => (s.visible = was[i])); return b; }
const corners = (b) => { const r = []; for (let i = 0; i < 8; i++) r.push(V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); return r; };

/* ── กล้อง ── */
let W = 1, H = 1, kind = '', playing = false, low = 23, names = 'th', chord = 0, tw = null, until = 0, raf = 0, last = 0;
const orbit = new OrbitControls(cam, cv); orbit.enablePan = false; orbit.enableDamping = true; orbit.dampingFactor = .09; orbit.maxPolarAngle = 1.52; orbit.addEventListener('change', () => kick());
const pad = () => ({ t: ($('top').getBoundingClientRect().bottom + 8) / H, b: (H - $('bottom').getBoundingClientRect().top + 8) / H });
const wide = () => W > H * 1.05, whites = () => (W < 560 ? 8 : W < 900 ? 11 : 15);
function view() {
  const o = made[kind]; let pts, dir, up = V(0, 1, 0), at;
  if (!playing) { pts = corners(o.box); dir = { piano: V(.62, .36, 1), guitar: V(.42, .1, 1), drums: V(-.42, .3, -1) }[kind]; if (kind === 'drums' && W < H) dir = V(-.3, .32, -1); }
  else if (kind === 'piano') { const a = o.x0 + (low - .55) * o.W, b = o.x0 + (low + whites() - .45) * o.W; pts = [V(a, 7.4, .12), V(b, 7.4, .12), V(a, 7.4, -1.5), V(b, 7.4, -1.5)]; if (W >= 560) pts.push(V(a, 9, -1.6), V(b, 9, -1.6)); dir = W < 560 ? V(0, 1.5, 1) : V(0, 1.05, 1); }
  else if (kind === 'guitar') { const y = o.g.position.y; dir = V(0, 0, 1); if (wide()) { up = V(1, 0, 0); pts = [V(-.62, y - 2, .2), V(.62, y - 2, .2), V(-.62, y + 5, .2), V(.62, y + 5, .2)]; } else pts = [V(-.42, y - 1, .2), V(.42, y - 1, .2), V(-.42, y + .7, .2), V(.42, y + .7, .2)]; }
  else { pts = [V(-7, 8, 1), V(7.5, 9.3, -2), V(-4, 11.6, -4), V(4, 11, -4), V(-2.1, 6, 3.6), V(5.6, 5.4, 3), V(0, 1, 2.6)]; dir = V(0, W < H ? 1.5 : 1.1, 1); }
  if (playing && kind !== 'guitar') pts.forEach((s) => s.add(o.g.position));
  dir.normalize(); const p = pad(), c = new T.Box3().setFromPoints(pts).getCenter(V(0, 0, 0)), q = cam.clone(), v = V(0, 0, 0); q.clearViewOffset(); q.up.copy(up);
  const my = 1 - p.t - p.b; let d = 1.2, box2;
  at = c.clone();
  for (let k = 0; k < 9; k++) { // หาระยะที่พอดีจอ แล้วเลื่อนจุดมองให้อยู่กลาง
    for (d = 1.2; d < 90; d *= 1.02) { q.position.copy(at).addScaledVector(dir, d); q.lookAt(at); q.updateMatrixWorld(); box2 = [9, -9, 9, -9]; let ok = true; for (const s of pts) { v.copy(s).applyMatrix4(q.matrixWorldInverse); if (v.z > -.35) { ok = false; break; } v.applyMatrix4(q.projectionMatrix); box2 = [Math.min(box2[0], v.x), Math.max(box2[1], v.x), Math.min(box2[2], v.y), Math.max(box2[3], v.y)]; } if (ok && box2[1] - box2[0] < 1.92 && box2[3] - box2[2] < 2 * my * .98) break; }
    const hh = Math.tan(q.fov * Math.PI / 360) * d, r = V(1, 0, 0).applyQuaternion(q.quaternion), u = V(0, 1, 0).applyQuaternion(q.quaternion); at.addScaledVector(r, (box2[0] + box2[1]) / 2 * hh * q.aspect).addScaledVector(u, (box2[2] + box2[3]) / 2 * hh);
  }
  return { pos: at.clone().addScaledVector(dir, d), at, up, off: (p.t - p.b) / 2 };
}
let off = 0; const applyOff = () => cam.setViewOffset(W, H, 0, -off * H, W, H);
function go(jump) {
  const n = view(), a = { pos: cam.position.clone(), at: orbit.target.clone(), up: cam.up.clone(), off }; orbit.enabled = false;
  const set = (k) => { const at = a.at.clone().lerp(n.at, k); const d = a.pos.distanceTo(a.at) * (1 - k) + n.pos.distanceTo(n.at) * k, r = a.pos.clone().sub(a.at).normalize().lerp(n.pos.clone().sub(n.at).normalize(), k); if (r.lengthSq() < .02) r.x += .3; r.normalize(); cam.position.copy(at).addScaledVector(r, d); cam.up.copy(a.up).lerp(n.up, k).normalize(); cam.lookAt(at); orbit.target.copy(at); off = a.off + (n.off - a.off) * k; applyOff(); };
  const end = () => { set(1); cam.up.copy(n.up); tw = null; if (!playing) { cam.up.set(0, 1, 0); const d = cam.position.distanceTo(orbit.target); orbit.minDistance = d * .3; orbit.maxDistance = Math.min(84, d * 1.3); orbit.enabled = true; } kick(); };
  if (jump || calm.matches) end(); else { tw = { t: 0, set, end }; kick(); }
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
let slow = 0, ratio = Math.min(2, devicePixelRatio || 1);
function frame(now) {
  raf = 0; const gap = last ? now - last : 16, dt = Math.min(.05, gap / 1000); last = now; let busy = false;
  if (gap > 42 && gap < 300) { if (++slow === 20 && ratio > 1) { ratio = Math.max(1, ratio * .7); slow = 0; size(1); } } else if (slow) slow--;
  if (tw) { tw.t += dt / .75; const k = Math.min(1, tw.t), e = k * k * (3 - 2 * k); if (k < 1) tw.set(e); else tw.end(); busy = true; }
  if (orbit.enabled && orbit.update()) busy = true;
  if (made[kind] && made[kind].update(dt)) busy = true;
  R.render(scene, cam); if (busy || tw || now < until) kick(); else last = 0;
}
function size(keep) { W = innerWidth; H = innerHeight; cam.fov = W < H ? 40 : 32; R.setPixelRatio(ratio); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (!keep && kind) { if (playing) clampLow(); go(1); } else applyOff(); }

/* ── หน้าจอ ── */
function clampLow() { low = Math.max(0, Math.min(52 - whites(), low)); }
function show(k) {
  kind = k; if (!made[k]) { const o = made[k] = make[k](); o.g.position.sub(CENTER[k]); o.seat = o.bench || o.throne || o.stand; scene.add(o.g); o.g.updateMatrixWorld(true); o.box = box(o.g, k === 'guitar' ? [] : [o.seat]); }
  for (const n in made) made[n].g.visible = n === k; const o = made[k], c = o.box.getCenter(V(0, 0, 0)), r = o.box.getSize(V(0, 0, 0)).length() * .62, s = sun.shadow.camera; sun.target.position.copy(c); s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 70; s.updateProjectionMatrix(); draw();
}
function draw() {
  const o = made[kind]; $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === kind));
  ['piano', 'guitar', 'drums'].forEach((k) => ($('c-' + k).hidden = !playing || k !== kind)); $('go').textContent = playing ? 'หมุนดู' : 'เล่น';
  o.seat.visible = !playing || kind === 'guitar'; cv.style.cursor = playing ? 'pointer' : 'grab';
  if (kind === 'piano') { o.names(playing ? names : ''); $('names').textContent = { th: 'โด เร มี', en: 'C D E', no: 'ซ่อนชื่อ' }[names]; }
  if (kind === 'guitar') { o.chord(playing ? CH[chord][1] : null); $('c-guitar').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === chord)); }
}
const prep = () => { if (kind === 'piano') { const o = made.piano, a = o.keys.filter((k) => k.white && k.w >= low && k.w < low + whites()); if (a.length) S.prepare('piano', o.keys.filter((k) => k.m >= a[0].m && k.m <= a[a.length - 1].m).map((k) => k.m)); } else if (kind === 'guitar') S.prepare('guitar', TUNE.map((n, i) => n + Math.max(0, CH[chord][1][i]))); else S.prepare('drum', Object.keys(made.drums.parts)); };
const x = -1, TUNE = [40, 45, 50, 55, 59, 64], CH = [['C', [x, 3, 2, 0, 1, 0]], ['G', [3, 2, 0, 0, 0, 3]], ['Am', [x, 0, 2, 2, 1, 0]], ['F', [1, 3, 3, 2, 1, 1]], ['Em', [0, 2, 2, 0, 0, 0]], ['D', [x, x, 0, 2, 3, 2]]];
CH.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.id = 'ch-' + n; b.onclick = () => { chord = i; draw(); prep(); kick(); }; $('c-guitar').append(b); });
$('tabs').onclick = (e) => { const k = e.target.dataset.k; if (!k || k === kind) return; letGo(); show(k); go(1); S.unlock(); if (playing) prep(); };
$('go').onclick = () => { S.unlock(); letGo(); playing = !playing; draw(); go(); if (playing) setTimeout(prep, 300); };
const shift = (d) => { letGo(); low += d * 7; clampLow(); go(); prep(); }; $('lo').onclick = () => shift(-1); $('hi').onclick = () => shift(1);
$('names').onclick = () => { names = { th: 'en', en: 'no', no: 'th' }[names]; draw(); kick(); };

/* ── เล่น ── */
const ray = new T.Raycaster(), ptr = new Map(), held = new Map(); let down = null;
const aim = (e) => { cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); };
function note(k, id) { made.piano.press(k, true); held.set(id, { k, stop: S.play('piano', k.m, .95, k.pan) }); kick(); }
function free(id) { const h = held.get(id); if (!h) return; held.delete(id); if (![...held.values()].some((o) => o.k === h.k)) made.piano.press(h.k, false); h.stop(.16); kick(); }
function letGo() { [...held.keys()].forEach(free); ptr.clear(); }
const ring = []; function pluck(i, fret, vol = .9) { if (fret < 0) return; if (ring[i]) ring[i](.03); ring[i] = S.play('guitar', TUNE[i] + fret, vol, (i - 2.5) * .06); made.guitar.pluck(i); kick(); }
function strum(up) { const f = CH[chord][1]; (up ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]).forEach((i, n) => setTimeout(() => pluck(i, f[i], .75), n * 16)); }
function hit(id, at) { made.drums.hit(id, at); S.play('drum', id, 1, { hihat: -.35, crash: -.3, snare: -.1, tom1: -.12, tom2: .15, floor: .3, ride: .35 }[id] || 0); kick(); }
const plane = new T.Plane(), pt = V(0, 0, 0);
function onGuitar(e) { const o = made.guitar; plane.setFromNormalAndCoplanarPoint(V(0, 0, 1), o.g.localToWorld(V(0, 0, o.plane))); if (!ray.ray.intersectPlane(plane, pt)) return null; const p = o.g.worldToLocal(pt.clone()); if (p.y > M.NUT + .1 || p.y < M.SADDLE - .5) return null; let fr = null; if (p.y > M.fretY(12)) { fr = 1; while (fr < 12 && M.fretY(fr) > p.y) fr++; } return { x: p.x, y: p.y, fr }; }
const gap = (o, y) => o.sx(1, y) - o.sx(0, y);
function start(e) {
  aim(e);
  if (kind === 'piano') { const h = ray.intersectObjects(made.piano.hits, false)[0]; if (h) note(h.object.userData.k, e.pointerId); return !!h; }
  if (kind === 'drums') { const h = ray.intersectObjects(made.drums.hits, false)[0]; if (h) hit(h.object.userData.d, h.point); return !!h; }
  const p = onGuitar(e), o = made.guitar; if (!p || Math.abs(p.x) > 1.2) return false; const st = { x: p.x }; ptr.set(e.pointerId, st);
  for (let i = 0; i < 6; i++) if (Math.abs(p.x - o.sx(i, p.y)) < gap(o, p.y) * .5) { pluck(i, p.fr === null ? CH[chord][1][i] : p.fr); break; } return true;
}
function move(e) {
  if (kind === 'piano') { if (!held.has(e.pointerId)) return; aim(e); const h = ray.intersectObjects(made.piano.hits, false)[0], k = h && h.object.userData.k, cur = held.get(e.pointerId).k; if (k && k !== cur) { free(e.pointerId); note(k, e.pointerId); } return; }
  if (kind !== 'guitar') return; const st = ptr.get(e.pointerId); if (!st) return;
  for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { aim(c); const p = onGuitar(c), o = made.guitar; if (!p) continue; const f = CH[chord][1]; const n = [0, 1, 2, 3, 4, 5].filter((i) => { const s = o.sx(i, p.y); return (st.x < s) !== (p.x < s); }); if (p.x < st.x) n.reverse(); n.forEach((i, j) => { const go = () => pluck(i, p.fr === null ? f[i] : p.fr, .75); j ? setTimeout(go, j * 7) : go(); }); st.x = p.x; }
}
cv.addEventListener('pointerdown', (e) => { S.unlock(); if (tw) return; if (playing) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ } start(e); } else down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
cv.addEventListener('pointermove', (e) => { if (playing) move(e); });
const upE = (e) => { free(e.pointerId); ptr.delete(e.pointerId); if (!playing && down && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 350) { start(e); setTimeout(() => free(e.pointerId), 350); ptr.delete(e.pointerId); } down = null; };
cv.addEventListener('pointerup', upE); cv.addEventListener('pointercancel', upE); cv.addEventListener('contextmenu', (e) => e.preventDefault());
$('kick').addEventListener('pointerdown', (e) => { e.preventDefault(); hit('kick'); }); $('kick').onclick = (e) => { if (!e.detail) hit('kick'); };
/* คีย์บอร์ดคอม: ใช้ตำแหน่งปุ่ม จึงใช้ได้ทั้งแป้นไทยและอังกฤษ */
const ROW = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'], KIT = { Space: 'kick', KeyS: 'snare', KeyA: 'hihat', KeyD: 'tom1', KeyF: 'tom2', KeyG: 'floor', KeyQ: 'crash', KeyE: 'ride' };
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !playing || (e.code === 'Space' && e.target.tagName === 'BUTTON')) return; S.unlock();
  if (kind === 'piano') { const i = ROW.indexOf(e.code); if (i < 0) return; const c = made.piano.keys.find((k) => k.white && k.w >= low && k.wi === 0), k = made.piano.keys[c.m - 21 + i]; if (k) note(k, e.code); }
  else if (kind === 'drums') { const d = KIT[e.code]; if (!d) return; hit(d); }
  else if (/^Digit[1-6]$/.test(e.code)) { const i = 6 - e.code[5]; pluck(i, CH[chord][1][i]); } else if (e.code === 'Space' || e.code === 'ArrowDown') strum(); else if (e.code === 'ArrowUp') strum(1); else { const i = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH'].indexOf(e.code); if (i < 0) return; chord = i; draw(); prep(); kick(); return; }
  e.preventDefault();
});
addEventListener('keyup', (e) => free(e.code)); addEventListener('blur', letGo); addEventListener('resize', () => size());
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else kick(); });

size(); show('piano'); go(1); msg.remove();
window.__proto = { made, show, held, get tw() { return tw; }, info: () => R.info.render, at: (o) => { const v = o.getWorldPosition(V(0, 0, 0)).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
