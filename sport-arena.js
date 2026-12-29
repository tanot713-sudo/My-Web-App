/* sport-arena.js — ผิวสนาม คนดู ป้ายไฟ ท้องฟ้า และไฟสนาม (คำนวณในเครื่องทั้งหมด ไม่มีไฟล์ภาพ) · กฎ: docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DAY = /^(athletics|cycling|golf|baseball)$/, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const U = { t: { value: 0 } }; // เวลาของคนดู (วินาที)
let day = false;
/** เรียกก่อนสร้างสนามแต่ละกีฬา */
export const venue = (kind) => { day = DAY.test(kind); };
export const tickArena = () => { if (!still) U.t.value = performance.now() / 1000 % 3600; };

/* ลายสุ่ม 256×256 ทำครั้งเดียว ใช้แทนการคำนวณทุกพิกเซล */
const grain = (() => { const d = new Uint8Array(65536); let s = 5; for (let i = 0; i < 65536; i++) d[i] = (s = s * 16807 % 2147483647) >> 9; const t = new T.DataTexture(d, 256, 256, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return { value: t }; })();
/* ผิวพื้นตามตำแหน่งจริงในสนาม (ม.) ลายละเอียดจางเองเมื่อไกลจนเล็กกว่าพิกเซล · c = สีที่จะคูณ, ro = ความด้านที่บวกเพิ่ม */
const NOISE = 'varying vec3 vW;float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}uniform sampler2D uN;float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).r;}float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.7)*.3+n2(p*4.3+9.2)*.2;}float fd(float k){return 1.-smoothstep(.25,.9,max(fwidth(vW.x),fwidth(vW.z))*k);}';
const SURF = {
  grass: 'c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.78)*vec3(.98,.86,.8);float a=fb(p*.4),b=n2(p*vec2(46.,38.)),d=n2(p*vec2(130.,95.)),e=n2(p*7.);c*=.72+.5*a;c*=mix(1.,.62+.76*b,fd(46.)*.8);c*=mix(1.,.7+.6*d,fd(120.)*.7);c*=.9+.2*e;c=mix(c,c*vec3(1.35,1.12,.62),smoothstep(.52,.78,fb(p*1.1+7.))*.35);',
  wood: 'float i=floor(p.x/.085),s=floor((p.y+h2(vec2(i,3.))*2.)/1.5),q=h2(vec2(i,s)),g=n2(vec2(p.x*85.,p.y*3.+q*50.)),l=abs(fract(p.x/.085)-.5)*2.;c*=.84+.28*q;c*=mix(1.,.86+.26*g,fd(60.));c*=1.-.35*smoothstep(.9,1.,l)*fd(24.);c*=.95+.1*fb(p*.6);ro+=.1*g-.05;',
  hard: 'float a=fb(p*.7),d=n2(p*140.);c*=.9+.2*a;c*=mix(1.,.84+.32*d,fd(120.));c*=1.-.1*smoothstep(.6,.8,fb(p*vec2(3.,1.1)+5.));ro+=.12*a-.06;',
  mat: 'vec2 w=p*62.;float v=sin(w.x*6.283)*sin(w.y*3.1416+floor(w.x)*3.1416);c*=mix(1.,.93+.1*v,fd(62.));c*=.9+.2*fb(p*.9);',
  cloth: 'float a=fb(p*1.3),b=smoothstep(.62,.8,fb(p*2.6+11.));c*=.92+.14*a;c*=1.-.16*b;c*=mix(1.,.93+.14*n2(p*170.),fd(150.));',
  road: 'float d=n2(p*85.),e=n2(p*210.);c*=mix(1.,.62+.76*d,fd(80.)*.7);c*=mix(1.,.75+.5*e,fd(200.)*.6);c*=.84+.32*fb(p*vec2(.9,.12));c*=1.-.18*exp(-pow((abs(p.x)-1.7)/.55,2.));',
  clay: 'float d=n2(p*110.);c*=.82+.36*fb(p*.8);c*=mix(1.,.76+.48*d,fd(105.)*.8);',
  leaf: 'float d=n2(vW.xy*5.+vW.z*3.),e=n2(vW.zy*13.+vW.x*7.);c*=.45+.75*d;c*=.7+.6*e;c*=.62+.5*smoothstep(1.5,6.,vW.y);'
};
const GLOSS = { wood: [.42, .5, .16], hard: [.66, .16, .3] }; // ความด้าน, ความสว่างเงาไฟเพดาน, ความฟุ้ง
/** วัสดุผิวสนาม · o.s = ชื่อผิวใน SURF · o.f = รัศมีที่ไฟสนามจางหมด (ม. ในร่ม) */
export function surfMat(c, o) {
  const G = GLOSS[o.s], q = Object.assign({}, o); delete q.s; delete q.f; const lamp = G && !day; if (lamp) q.roughness = G[0];
  const m = new T.MeshStandardMaterial(Object.assign({ color: c, metalness: 0 }, q)), f = o.f || 0;
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = grain; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvW=(modelMatrix*w).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <map_fragment>', '#include <map_fragment>\nfloat ro=0.;{vec2 p=vW.xz;vec3 c=diffuseColor.rgb;' + SURF[o.s] + (f ? 'c*=mix(1.,.34,smoothstep(' + (f * .45).toFixed(2) + ',' + f.toFixed(2) + ',length(p*vec2(1.,.62))));' : '') + 'diffuseColor.rgb=c;}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+ro,.05,1.);');
    if (lamp) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 e=normalize(vW-cameraPosition);if(e.y<0.){vec2 q=vW.xz-e.xz/e.y*8.6;vec2 g=abs(fract(q/5.)-.5)*5.;float b=' + G[2] + '*(1.+length(q-vW.xz)*.12);float k=smoothstep(.75+b*2.,.75-b,g.x)*smoothstep(.25+b*2.,.25-b,g.y);totalEmissiveRadiance+=vec3(.92,.96,1.)*(k*.75+.06)*(.12+.88*pow(1.+e.y,3.))*' + G[1] + '*(1.-ro*3.);}}');
  };
  m.customProgramCacheKey = () => 'arena-' + o.s + f + (lamp ? 'l' : ''); return m;
}

/* ── คนดู: แผ่นภาพหันเข้าสนาม วาดคนนั่ง 32 แบบในภาพเดียว ── */
const SK = ['#f0c8a0', '#d8a07a', '#b97c55', '#8a5a3c', '#e2b48c'], HR = ['#17130f', '#2b1d14', '#4a3322', '#0e0e10', '#6b5a48', '#8c8c8c'], CL = ['#a83a36', '#c9c6bc', '#2f5a88', '#b0843a', '#333a4c', '#6d7888', '#3a6a50', '#1b1e26', '#6d4260', '#8f949c', '#7f93a8', '#5a2f2c', '#262c3a', '#4a5262'];
let people = null;
function atlas() {
  const W = 96, H = 128, c = document.createElement('canvas'); c.width = W * 8; c.height = H * 4; const x = c.getContext('2d'); let seed = 11; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, P = (a) => a[R() * a.length | 0], E = (X, Y, a, b, f, r) => { x.fillStyle = f; x.beginPath(); x.ellipse(X, Y, a, b, r || 0, 0, 7); x.fill(); };
  for (let i = 0; i < 32; i++) {
    x.save(); x.translate(i % 8 * W, (i / 8 | 0) * H); x.beginPath(); x.rect(1, 1, W - 2, H - 2); x.clip(); const s = P(SK), k = P(CL), up = i % 8 > 5, lean = (R() - .5) * 8, hx = 48 + lean, long = R() < .4, hair = P(HR);
    if (long) E(hx, 42, 17, 24, hair);
    const g = x.createLinearGradient(14, 0, 82, 0); g.addColorStop(0, k); g.addColorStop(1, k); x.fillStyle = g; x.beginPath(); x.moveTo(18, 128); x.quadraticCurveTo(14, 70, 32, 62); x.lineTo(64, 62); x.quadraticCurveTo(82, 70, 78, 128); x.fill();
    x.lineCap = 'round'; x.lineWidth = 12; const arm = (a, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[2], a[3]); x.lineTo(a[4], a[5]); x.stroke(); };
    if (up) { arm([24, 72, 13, 50, 20, 24], k, 12); arm([72, 72, 83, 50, 76, 24], k, 12); E(20, 18, 6, 7, s); E(76, 18, 6, 7, s); } else { arm([23, 74, 18, 98, 40, 106], k, 12); arm([73, 74, 78, 98, 56, 106], k, 12); E(44, 106, 7, 6, s); E(53, 107, 7, 6, s); }
    x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.moveTo(50, 62); x.quadraticCurveTo(84, 72, 79, 128); x.lineTo(60, 128); x.fill();
    x.fillStyle = s; x.fillRect(hx - 6, 50, 12, 15); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(hx - 6, 56, 12, 6); E(hx, 40, 13, 17, s); x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.ellipse(hx + 5, 42, 8, 15, 0, 0, 7); x.fill();
    if (R() < .22) { E(hx, 28, 15, 9, P(CL)); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(hx - 15, 31, 30, 3); } else { x.fillStyle = hair; x.beginPath(); x.ellipse(hx, 33, 15, 14, 0, Math.PI * .98, Math.PI * 2.02); x.fill(); x.fillRect(hx - 15, 31, 4, 9); x.fillRect(hx + 11, 31, 4, 9); }
    x.fillStyle = 'rgba(20,12,8,.8)'; x.fillRect(hx - 8, 38, 5, 2.5); x.fillRect(hx + 3, 38, 5, 2.5); x.fillStyle = 'rgba(110,40,30,.65)'; x.fillRect(hx - 4, 49, 8, up ? 4 : 2); x.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshBasicMaterial({ map: t, alphaTest: .35, side: T.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uT = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 who;uniform float uT;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vec2(uv.x,uv.y)+who.xy)/vec2(8.,4.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat jp=max(0.,sin(uT*(2.2+who.z*2.)+who.z*40.));transformed.y+=jp*jp*(who.x>5.5?.09:.025);transformed.x+=sin(uT*.9+who.z*30.)*.012*(position.y+.4);'); };
  return m;
}
/** อัฒจันทร์รอบสนาม W×D · rows แถวล่าง แล้วต่อผนังทางเดินกับชั้นบน (กลางแจ้งมีชั้นเดียว) · side = เฉพาะสองข้าง (มีถนนผ่านหัวท้าย) */
export function crowd(g, W, D, rows, y0, side) {
  people = people || atlas(); const pts = [], step = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, top = day ? 0 : 7;
  for (let r = 0; r < rows + top; r++) {
    const hi = r >= rows, y = y0 + r * .55 + (hi ? 1.9 : 0), k = r * .85 + (hi ? .5 : 0), ex = W / 2 + k, ez = D / 2 + k, full = hi ? .8 : .93, put = (x, z, a) => { if (rnd() < full) pts.push([x + (rnd() - .5) * .16, y + (rnd() - .5) * .07, z, a, hi ? .6 : 1]); };
    if (!side) for (let x = -ex; x < ex; x += .6) { put(x, -ez, 0); put(x, ez, Math.PI); } for (let z = -ez; z < ez; z += .6) { put(-ex, z, Math.PI / 2); put(ex, z, -Math.PI / 2); }
    [[ex * 2 + .85, .5, .85, 0, -ez], [ex * 2 + .85, .5, .85, 0, ez], [.85, .5, ez * 2 + .85, -ex, 0], [.85, .5, ez * 2 + .85, ex, 0]].slice(side ? 2 : 0).forEach((b) => step.push(new T.BoxGeometry(b[0], b[1], b[2]).translate(b[3], y - .42, b[4])));
  }
  const G = new T.PlaneGeometry(.72, .96), m = new T.InstancedMesh(G, people, pts.length), M = new T.Matrix4(), c = new T.Color(), who = new Float32Array(pts.length * 3), lit = day ? .5 : .15;
  pts.forEach((p, i) => { M.makeRotationY(p[3]).setPosition(p[0], p[1] + .24, p[2]); m.setMatrixAt(i, M); const v = lit * p[4] * (.7 + rnd() * .45); m.setColorAt(i, c.setRGB(v, v, v * (day ? 1 : 1.12))); who[i * 3] = rnd() * 8 | 0; who[i * 3 + 1] = rnd() * 4 | 0; who[i * 3 + 2] = rnd(); });
  G.setAttribute('who', new T.InstancedBufferAttribute(who, 3)); m.frustumCulled = false; g.add(m); g.add(new T.Mesh(mergeGeometries(step), new T.MeshStandardMaterial({ color: day ? '#59667c' : '#1c2436', roughness: .9 })));
  if (top) { // ผนังทางเดินคั่นชั้น + แถบไฟ
    const y = y0 + rows * .55, k = rows * .85, w = W / 2 + k, d = D / 2 + k, wall = [], led = []; [[w * 2, 0, -d, 0], [w * 2, 0, d, 0], [d * 2, -w, 0, 1], [d * 2, w, 0, 1]].slice(side ? 2 : 0).forEach(([l, x, z, r]) => { const b = (h, t, Y) => { const q = new T.BoxGeometry(r ? t : l, h, r ? l : t); return q.translate(x, Y, z); }; wall.push(b(1.9, .3, y + .7)); led.push(b(.34, .42, y + 1.25)); });
    g.add(new T.Mesh(mergeGeometries(wall), new T.MeshStandardMaterial({ color: '#121826', roughness: .8 })), new T.Mesh(mergeGeometries(led), new T.MeshBasicMaterial({ color: '#2c7fd6' })));
  }
}

/* ── ป้ายไฟข้างสนาม ── */
const ads = {}, TXT = ['TANOT SPORTS', 'FAIR PLAY', 'GAME DAY', 'TANOT'];
export function ad(c, i) {
  const k = c + i % TXT.length; if (ads[k]) return ads[k]; const W = 512, H = 76, v = document.createElement('canvas'); v.width = W; v.height = H; const x = v.getContext('2d'), a = new T.Color(c), l = a.r * .3 + a.g * .59 + a.b * .11 > .45, hx = (f) => '#' + a.clone().multiplyScalar(f).getHexString(), g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, hx(.55)); g.addColorStop(.5, hx(1)); g.addColorStop(1, hx(.55)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = l ? 'rgba(16,26,46,.12)' : 'rgba(255,255,255,.12)'; [40, 400].forEach((q) => { x.beginPath(); x.moveTo(q + 30, 0); x.lineTo(q + 74, 0); x.lineTo(q + 44, H); x.lineTo(q, H); x.fill(); }); x.fillStyle = l ? '#101a2e' : '#ffffff'; x.font = 'italic 800 46px "IBM Plex Sans Thai",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(TXT[i % TXT.length], W / 2, H / 2 + 3); x.fillStyle = 'rgba(0,0,0,.16)'; for (let q = 0; q < H; q += 4) x.fillRect(0, q, W, 1);
  const t = new T.CanvasTexture(v); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return (ads[k] = new T.MeshBasicMaterial({ map: t, color: new T.Color(.78, .78, .78) }));
}
export const frame = new T.MeshStandardMaterial({ color: '#10141d', roughness: .6 });
export function boards(g, W, D, cs) { // รวมชิ้นตามวัสดุ เหลือ mesh เดียวต่อป้ายแบบเดียวกัน
  const F = [], M = new Map(); [[W, 0, -D / 2], [W, 0, D / 2], [D, 1, -W / 2], [D, 1, W / 2]].forEach(([len, side, p]) => { const n = Math.max(2, Math.round(len / 5)), w = len / n; for (let i = 0; i < n; i++) { const a = ad(cs[i % cs.length], i + side), o = -len / 2 + (i + .5) * w, put = (q) => { if (side) q.rotateY(Math.PI / 2); return side ? q.translate(p, .4, o) : q.translate(o, .4, p); }; F.push(put(new T.BoxGeometry(w - .03, .75, .12))); if (!M.has(a)) M.set(a, []); M.get(a).push(put(new T.PlaneGeometry(w - .07, .69).translate(0, 0, .063)), put(new T.PlaneGeometry(w - .07, .69).rotateY(Math.PI).translate(0, 0, -.063))); } });
  const f = new T.Mesh(mergeGeometries(F), frame); f.castShadow = true; g.add(f); M.forEach((q, a) => g.add(new T.Mesh(mergeGeometries(q), a)));
}

/* ── ท้องฟ้า/เพดาน: โดมครอบกล้อง วาดก่อนทุกอย่าง ── */
const SKY = {
  day: 'float y=max(d.y,0.);vec3 c=mix(uC*1.08,vec3(.13,.33,.66),pow(smoothstep(0.,.75,y),.6));vec2 q=d.xz/(y+.12);float a=fb(q*.9),b=fb(q*2.4+a*2.);float k=smoothstep(.5,.78,a*.7+b*.38)*smoothstep(.02,.2,y);c=mix(c,mix(vec3(.72,.77,.84),vec3(1.,.99,.96),smoothstep(.35,.7,b)),k*.85);vec3 s=normalize(vec3(.45,.42,.3));float z=max(dot(d,s),0.);c+=vec3(1.,.9,.7)*(pow(z,350.)*1.5+pow(z,12.)*.14);float an=atan(d.x,d.z);float r1=.045+.05*fb(vec2(an*5.,1.))+.012*n2(vec2(an*40.,2.)),r2=.02+.035*fb(vec2(an*8.,7.))+.008*n2(vec2(an*90.,4.));c=mix(c,mix(uC,vec3(.25,.36,.42),.55),smoothstep(r1+.004,r1-.004,d.y));c=mix(c,mix(uC,vec3(.17,.3,.18),.72),smoothstep(r2+.003,r2-.003,d.y));',
  night: 'float y=max(d.y,0.);vec3 c=mix(vec3(.05,.085,.15),vec3(.006,.012,.03),smoothstep(0.,.6,y));c+=vec3(.10,.13,.18)*exp(-y*6.);c+=vec3(.05,.06,.08)*smoothstep(.45,.8,fb(d.xz/(y+.2)*1.3))*smoothstep(.05,.3,y);',
  hall: 'float y=max(d.y,0.);vec3 c=uC*mix(1.15,.28,smoothstep(0.,.7,y));vec2 q=d.xz/(y+.08);float b=smoothstep(.96,1.,abs(fract(q.x*1.5)-.5)*2.)+smoothstep(.96,1.,abs(fract(q.y*1.5)-.5)*2.);c+=uC*.35*b*smoothstep(.12,.35,y);'
};
function dome(kind, c) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: { uN: grain, uC: { value: new T.Color(c) } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.));}', fragmentShader: NOISE.replace('varying vec3 vW;', 'varying vec3 vD;uniform vec3 uC;').replace(/float fd\(.*$/, '') + 'void main(){vec3 d=normalize(vD);' + SKY[kind] + 'gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const s = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}
let glow = null;
function halo(x, y, z, s, k) { if (!glow) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), g = q.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.12, .55], [.35, .14], [1, 0]].forEach(([a, b]) => g.addColorStop(a, 'rgba(225,238,255,' + b + ')')); q.fillStyle = g; q.fillRect(0, 0, 128, 128); glow = new T.CanvasTexture(c); }
  const m = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: k })); m.position.set(x, y, z); m.scale.set(s, s, 1); return m; }
const many = (geo, m, list) => { const o = new T.InstancedMesh(geo, m, list.length), q = new T.Matrix4(); list.forEach((p, i) => o.setMatrixAt(i, q.makeTranslation(...p))); o.frustumCulled = false; return o; };
/** ฉากรอบสนาม: size = [กว้าง, ยาว] ของพื้นที่ใต้ไฟ */
export function surround(g, kind, bg, size) {
  if (day) { g.add(dome('day', bg)); return; }
  const lamp = new T.MeshBasicMaterial({ color: '#ffffff', fog: false }), steel = new T.MeshStandardMaterial({ color: '#2a3140', roughness: .5, metalness: .4 });
  if (kind === 'football') { g.add(dome('night', bg)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const x = a * 54, z = b * 74, L = [], n = new T.Mesh(new T.CylinderGeometry(.5, .9, 30, 8), steel); n.position.set(x, 15, z); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) L.push([(i - 2) * 1.5, (j - 1.5) * 1.3, 0]); const p = new T.Group(); p.add(many(new T.BoxGeometry(1.15, .95, .3), lamp, L)); const f = new T.Mesh(new T.BoxGeometry(8, 5.8, .3), steel); f.position.z = -.25; p.add(f); p.position.set(x, 31, z); p.lookAt(0, 0, 0); g.add(n, p, halo(x * .98, 31, z * .98, 34, .75)); }); return; }
  g.add(dome('hall', bg)); const [w, d] = size, y = 8.6, L = [], B = [], H = [], nx = Math.max(2, Math.round(w / 5)), nz = Math.max(3, Math.round(d / 5));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * w / nx, z = (j - (nz - 1) / 2) * d / nz; L.push([x, y, z]); H.push(x, y - .1, z); }
  { halo(0, 0, 0, 1, 1); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(H, 3)); g.add(new T.Points(q, new T.PointsMaterial({ map: glow, size: 3.4, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: .5 }))); }
  g.add(many(new T.BoxGeometry(1.5, .1, .5), lamp, L)); for (let i = 0; i < nx; i++) [-.35, .35].forEach((q) => B.push(new T.BoxGeometry(.07, .07, d * 1.3).translate((i - (nx - 1) / 2) * w / nx + q, y + .35, 0))); for (let j = 0; j < nz; j++) B.push(new T.BoxGeometry(w * 1.5, .09, .09).translate(0, y + .6, (j - (nz - 1) / 2) * d / nz)); g.add(new T.Mesh(mergeGeometries(B), steel));
}
/** พุ่มใบของต้นไม้: หลายก้อนซ้อนกัน ผิวใบจาก surf leaf */
export function crownGeo() { const G = []; [[0, 0, 0, 1.45], [1, -.35, .3, 1], [-.95, -.2, -.4, 1.05], [.15, -.3, -1.05, .95], [-.25, -.45, 1, .95], [.2, .95, .1, .95]].forEach(([x, y, z, r]) => { const s = new T.IcosahedronGeometry(r, 1), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .09 * Math.sin(p.getX(i) * 9 + x * 5) * Math.sin(p.getY(i) * 8 + 1) * Math.sin(p.getZ(i) * 9 + z * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } G.push(s.translate(x, y, z)); }); return mergeGeometries(G); }
