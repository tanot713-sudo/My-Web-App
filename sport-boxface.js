/* sport-boxface.js — หน้าของนักมวยชายบนหัว athlete-m: ลูกตา ฟัน ขนตาเป็นเนื้อจริง + สีหน้า 4 แบบ [ออกแรง, ดีใจ, เจ็บ, กะพริบ] เป็น morph
   เปลือกตาปิดบนลูกตาและริมฝีปากแยกที่รอยปากของตาข่ายเอง ลายไม่ต้องเลื่อน · ตัวคุมคือ Face ใน sport-face.js
   ข้อมูล: assets/sports/face-box-m.{bin,webp} face-box-n.webp (สคริปต์อยู่นอก repo: sports-model-handoff/face-box2) · docs/rules/sports.md */
import * as T from 'three';
import { Face } from './sport-face.js';

let F = null, tex = null, ntex = null, wait = null;
/** shape = โหลดรูปทรงหัวด้วย (เฉพาะตอนคำนวณสด) · เกมใช้ตาข่ายจาก boxer-m.bin ต้องการแค่ลาย */
export const boxFaceReady = (shape) => (wait && (F || !shape) ? wait : (wait = Promise.all([
  shape && fetch('assets/sports/face-box-m.bin').then((r) => { if (!r.ok) throw Error('face-box-m.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then((b) => { const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), C = { uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array, int8: Int8Array }, q = {}; Object.keys(h).forEach((k) => { q[k] = new C[h[k][2]](b, 4 + n + h[k][0], h[k][1]); }); return q; }),
  new T.TextureLoader().loadAsync('assets/sports/face-box-m.webp').then((t) => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }),
  new T.TextureLoader().loadAsync('assets/sports/face-box-n.webp').then((t) => { t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = 8; return t; }),
]).then(([f, t, u]) => { F = f; tex = t; ntex = u; }).catch((e) => { wait = null; throw e; })));

function normals(P, I, id, n) {
  const S = new Float32Array(n * 3), N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], k = [y * w - z * v, z * u - x * w, x * v - y * u]; for (let q = 0; q < 3; q++) { const j = id[I[t + q]] * 3; S[j] += k[0]; S[j + 1] += k[1]; S[j + 2] += k[2]; } }
  for (let i = 0; i < id.length; i++) { const j = id[i] * 3, l = Math.hypot(S[j], S[j + 1], S[j + 2]) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] = S[j + c] / l; } return N;
}
/** g = หัวเดิมของ athlete-m (จุดยอดลำดับเดิม) → หัวมวย · face = [ชนิด (0 ผิว 1 ตา 2 ฟัน 3 เหงือก/ลิ้น 4 ขนตา), u, v, ด้านในปาก] */
export function boxHead(g, bone) {
  const n = g.attributes.position.count, m = F.xt.length, all = n + m, G0 = g.attributes.position.array, P0 = Float32Array.from(G0), old = new Uint8Array(n), q = new T.BufferGeometry(); F.old.forEach((i) => { old[i] = 1; });
  const I0 = [...g.index.array].filter((_, t, A) => !old[A[t - t % 3]]), key = new Map(), id = Int32Array.from({ length: n }, (_, i) => { const k = [0, 1, 2].map((c) => Math.round(P0[i * 3 + c] * 1e5)).join(); if (!key.has(k)) key.set(k, key.size); return key.get(k); });
  F.bv.forEach((i, j) => { for (let c = 0; c < 3; c++) P0[i * 3 + c] += F.bd[j * 3 + c] * 1e-6; }); // หน้านิ่งปรับสัดส่วนจากหัวเดิม
  const grow = (name, s, C, f) => { const A = g.attributes[name], o = new C(all * s); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) o[i * s + c] = A.getComponent(i, c); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) o[(n + i) * s + c] = f(i, c); q.setAttribute(name, new T.BufferAttribute(o, s)); };
  grow('position', 3, Float32Array, (i, c) => F.xp[i * 3 + c] / 2e5 + (c === 1 ? .65 : 0)); grow('normal', 3, Float32Array, (i, c) => F.xn[i * 3 + c] / 127); grow('uv', 2, Float32Array, () => 0); grow('pull', 1, Float32Array, () => g.attributes.pull.getX(0));
  grow('skinIndex', 4, Uint8Array, (i, c) => (c ? 0 : bone)); grow('skinWeight', 4, Float32Array, (i, c) => +!c);
  const X = new Float32Array(all * 4); F.iv.forEach((i, k) => { X[i * 4 + 3] = F.iw[k] / 255; }); for (let i = 0; i < m; i++) { const t = F.xt[i], s = t === 1 ? 1e-3 : 1e-4; X[(n + i) * 4] = Math.min(4, t); X[(n + i) * 4 + 1] = F.xu[i * 2] * s; X[(n + i) * 4 + 2] = F.xu[i * 2 + 1] * s; } q.setAttribute('face', new T.BufferAttribute(X, 4)); // u,v ของตา = มม. จากกลางม่านตา
  q.setIndex(I0.concat(Array.from(F.xi, (i) => i + n)));
  const base = normals(P0, I0, id, key.size), was = normals(G0, I0, id, key.size), pos = [], nor = [], A = q.attributes, v = new T.Vector3(); A.position.array.set(P0);
  const sum = new Float32Array(key.size), cnt = new Uint16Array(key.size), len = (i) => v.fromBufferAttribute(A.normal, i).length() || 1, st = T.MathUtils.smoothstep; for (let i = 0; i < n; i++) { sum[id[i]] += len(i); cnt[id[i]]++; }
  for (let i = 0; i < n; i++) if (!old[i]) { const k = st(P0[i * 3 + 2], -.03, .01) * st(P0[i * 3 + 1], .53, .555), l = len(i), o = (c) => [v.x, v.y, v.z][c] / l * (1 - k) + (base[i * 3 + c] - was[i * 3 + c]) * (1 - k) + base[i * 3 + c] * k, [x, y, z] = [o(0), o(1), o(2)]; v.set(x, y, z).normalize().multiplyScalar(l + (1 + (sum[id[i]] / cnt[id[i]] - 1) * .35 - l) * k); A.normal.setXYZ(i, v.x, v.y, v.z); } // ด้านหน้าเชื่อมทิศผิวข้ามรอยต่อลาย · ความยาว = ค่าหลุมเงา (vCave)
  const raw = []; for (let k = 0; k < 4; k++) { const D = new Float32Array(all * 3), Q = Float32Array.from(P0), d = F['d' + k], x = F['x' + k]; F.v.forEach((i, j) => { for (let c = 0; c < 3; c++) Q[i * 3 + c] += D[i * 3 + c] = d[j * 3 + c] * 1e-6; }); for (let i = 0; i < m * 3; i++) D[n * 3 + i] = x[i] * 1e-6; const N = new Float32Array(all * 3); normals(Q, I0, id, key.size).forEach((v, i) => { N[i] = v - base[i]; }); raw.push(D); pos.push(new T.BufferAttribute(Float32Array.from(D), 3)); nor.push(new T.BufferAttribute(N, 3)); }
  q.morphAttributes.position = pos; q.morphAttributes.normal = nor; q.morphTargetsRelative = true;
  q.setAttribute('rest', new T.BufferAttribute(Float32Array.from(A.position.array), 3)); q.setAttribute('tn', new T.BufferAttribute(new Float32Array(all * 3), 3));
  q.userData.src = { P: Float32Array.from(A.position.array), N: nor.map((x) => Float32Array.from(x.array)), raw, base, I0, id, keys: key.size, n }; if (Object.keys(TUNE).length) tune(q, TUNE); return q;
}

/** หน้าที่เจ้าของเลือก: ชื่อ → −1..1 (ไม่มี = 0) · ใช้ทั้งในเกมและในหน้าปรับใบหน้า (นอก repo: sports-model-handoff/face-tuner) ค่าเดียวกันจึงได้หน้าเดียวกัน */
export const TUNE = { faceW: .6, jawW: .4, cheek: -.75, chinL: .25, chinW: .4, eyeS: .5, eyeO: .05, eyeX: -.1, eyeT: .05, eyeY: .15, iris: .15, under: .1, browY: -.35, browK: -.15, browT: .15, brow: .05, noseW: .25, noseL: .15, noseB: -.1, noseF: .2, nostril: .4, mouthW: .4, lipK: .4, mouthC: -.05, mouthY: -.2, lip: .35, smile: -.55, grit: -.2, teeth: .25, soft: .8, blush: -.1, ear: .8, burn: .8, temple: .8, bag: .8, grin: .8 };
const ST = T.MathUtils.smoothstep, bell = (u, v) => Math.exp(-u * u - v * v), flat = (u, v) => Math.exp(-((u * u + v * v) ** 2));
function warp(P, i, t, o) { // หน่วยเมตร ท่าพัก · a = ระยะจากกลางหน้า
  const x = P[i], y = P[i + 1], z = P[i + 2], a = Math.abs(x), s = Math.sign(x), g = (k) => t[k] || 0; let A = 0, Y = 0, Z = 0; o[0] = x; o[1] = y; o[2] = z; if (z < -.05 || y < .525 || y > .76) return;
  if (t.ear && a > .076) { const e = t.ear * ST(a, .076, .086) * ST(y, .622, .640) * (1 - ST(y, .708, .722)) * ST(z, -.05, -.035) * (1 - ST(z, .028, .040)); A -= (a - .078) * .55 * e; Y += ((.682 - y) * .10 + .0015 * (1 - ST(y, .640, .664))) * e; } // หูแนบหัว สั้นลง ติ่งมน
  const side = ST(z, -.04, .02), fr = ST(z, .05, .085), low = ST(y + Math.max(0, z - .05), .55, .58); // ขอบคอที่ซ่อนใต้ลำตัวต้องอยู่กับที่
  A += a * side * (.07 * g('faceW') * low * (1 - ST(y, .66, .72)) + .11 * g('jawW') * low * ST(y, .545, .585) * (1 - ST(y, .597, .645)));
  A += a * .28 * g('chinW') * bell(a / .035, (y - .570) / .016) * fr; Y -= .008 * g('chinL') * (1 - ST(y, .574, .604)) * low * ST(z, .02, .08); Z += .006 * g('chinF') * bell(a / .024, (y - .574) / .015) * fr;
  { const c = .006 * g('cheek') * bell((a - .054) / .021, (y - .636) / .024) * ST(z, .02, .06); A += c * .6; Z += c * .8; }
  if (fr) { const e = flat((a - .0366) / .021, (y - .694) / .0125) * fr, w = flat((a - .036) / .029, (y - .694) / .019) * fr, b = flat((a - .037) / .031, (y - .7205) / .0125) * fr;
    A += (a - .0366) * .2 * g('eyeS') * e + .0035 * g('eyeX') * w; Y += (y - .694) * (.2 * g('eyeS') + .24 * g('eyeO')) * e + (a - .0366) * .16 * g('eyeT') * e + .004 * g('eyeY') * w;
    Y += (.0038 * g('browY') + (a - .037) * .13 * g('browT') + (y - .7205) * .34 * g('browK')) * b;
    A += a * .2 * g('noseW') * flat(a / .026, (y - .652) / .019); Z += (.005 * g('noseB') * bell(a / .012, (y - .682) / .024) + .006 * g('noseF') * bell(a / .014, (y - .653) / .015)) * fr; Y -= .0042 * g('noseL') * flat(a / .026, (y - .650) / .019);
    A += a * .17 * g('mouthW') * flat(a / .043, (y - .612) / .02); Y += (.004 * g('mouthY') + (y - .612) * .3 * g('lipK') * (a < .045)) * flat(a / .043, (y - .612) / .017) + .0032 * g('mouthC') * bell((a - .029) / .012, (y - .612) / .012); }
  o[0] = x + s * A; o[1] = y + Y; o[2] = z + Z;
}
/** ปั้นหัวที่ boxHead สร้างใหม่ตามค่า t · เริ่มจากหน้าตั้งต้นทุกครั้ง ไม่สะสม */
export function tune(q, t) {
  const { P, N, raw, base, I0, id, keys, n } = q.userData.src, all = P.length / 3, A = q.attributes, W = A.position.array, o = [0, 0, 0], Q = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { warp(P, i, t, o); W[i] = o[0]; W[i + 1] = o[1]; W[i + 2] = o[2]; }
  const now = normals(W, I0, id, keys), tn = A.tn.array; for (let i = 0; i < n * 3; i++) tn[i] = now[i] - base[i];
  const B = new Float32Array(P.length);
  for (let k = 0; k < 4; k++) { const D = q.morphAttributes.position[k].array, M = q.morphAttributes.normal[k].array, e = k > 2 ? 0 : t[k === 1 ? 'smile' : 'grit'] || 0, up = e * (e > 0 ? .3 : .5); let hit = false;
    for (let i = 0; i < P.length; i += 3) { const d = raw[k], f = up && P[i + 1] < .68 ? 1 + up * (1 - ST(P[i + 1], .655, .68)) : 1; for (let c = 0; c < 3; c++) B[i + c] = P[i + c] + d[i + c] * f; if (k === 1 && t.grin) B[i + 1] += .0032 * t.grin * bell((Math.abs(P[i]) - .031) / .013, (P[i + 1] - .612) / .02) * ST(P[i + 2], .05, .08); warp(B, i, t, o); for (let c = 0; c < 3; c++) { Q[i + c] = o[c]; D[i + c] = o[c] - W[i + c]; } }
    normals(Q, I0, id, keys).forEach((v, i) => { M[i] = i < n * 3 ? v - now[i] : N[k][i]; }); q.morphAttributes.position[k].needsUpdate = q.morphAttributes.normal[k].needsUpdate = true; }
  A.position.needsUpdate = A.tn.needsUpdate = true; q.dispose(); // morph อยู่ใน texture ของ three ต้องทิ้งก่อนจึงส่งใหม่
  return q;
}
/** เอาปอยผมเส้นเล็กหน้าผากออก (off) · ชิ้นส่วนผมที่ปลายห้อยหน้าผากและมีจุดยอดน้อย */
export function wisps(g, off) {
  const I = g.userData.all || (g.userData.all = Array.from(g.index.array)); if (!off) { g.setIndex(I); return; }
  const P = g.attributes.position, u = Int32Array.from({ length: P.count }, (_, i) => i), f = (i) => { while (u[i] !== i) i = u[i] = u[u[i]]; return i; }, low = {}, num = {}; for (let t = 0; t < I.length; t += 3) { u[f(I[t])] = f(I[t + 1]); u[f(I[t + 2])] = f(I[t + 1]); }
  for (let i = 0; i < P.count; i++) { const k = f(i); num[k] = (num[k] || 0) + 1; if (!(low[k] && low[k][0] <= P.getY(i))) low[k] = [P.getY(i), P.getZ(i)]; }
  g.setIndex(I.filter((_, t) => { const k = f(I[t]); return !(num[k] <= (P.count > 1500 ? 16 : 5) && low[k][0] < .785 && low[k][1] > .06); }));
}
const LOOK = ['lip', 'brow', 'iris', 'teeth', 'blush', 'soft', 'under', 'nostril', 'burn', 'temple', 'bag', 'grin', 'eyeS', 'eyeO'];
/** ค่าสีที่ shader ใช้ เรียงตาม LOOK */
export const look = (t) => LOOK.map((k) => t[k] || 0);

/** ต่อ shader ผิวให้เป็นหน้า: ลายหน้าความละเอียดสูงฉายจากด้านหน้า + ตา ฟัน ปาก */
export function faceShader(s, w) {
  s.vertexShader = s.vertexShader.replace('vRest=position;', 'vRest=rest;'); // ลายหน้าเกาะเนื้อหน้าเดิม ปรับสัดส่วนแล้วลายตามไป
  s.uniforms.uFace = { value: tex }; s.uniforms.uNor = { value: ntex }; s.uniforms.uMood = { value: w }; s.uniforms.uT = { value: w.look || (w.look = look(TUNE)) };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 face;attribute vec3 rest;attribute vec3 tn;varying vec4 vFace;varying vec3 vRN;varying vec3 vDN;varying vec3 vNX;varying vec3 vNY;varying vec3 vNow;uniform float uT[14];').replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvNow=rest+(transformed-position)/(1.+.2*uT[12]+.24*uT[13]);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;vRN=normal;').replace('#include <skinnormal_vertex>', 'vDN=objectNormal-normal+tn;objectNormal+=tn*length(normal);\n#include <skinnormal_vertex>\n#ifdef USE_SKINNING\nvNX=normalMatrix*(skinMatrix*vec4(1.,0.,0.,0.)).xyz;vNY=normalMatrix*(skinMatrix*vec4(0.,1.,0.,0.)).xyz;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFace;uniform vec4 uMood;uniform float uT[14];varying vec3 vNow;float sg(vec2 p,vec2 a,vec2 b,float w){vec2 q=b-a,o=p-a;float t=clamp(dot(o,q)/dot(q,q),0.,1.),d=length(o-q*t)/w;return (exp(-d*d*3.)*.4+exp(-d*d*.35)*.6)*smoothstep(0.,.45,t)*smoothstep(1.,.55,t);}varying vec4 vFace;varying vec3 vRN;varying vec3 vDN;varying vec3 vNX;varying vec3 vNY;uniform sampler2D uNor;')
    .replace('#include <map_fragment>', `#include <map_fragment>
vec3 rn=normalize(vRN);float ft=vFace.x;vec2 fe=vFace.yz;
if(ft<.5){vec4 c=texture2D(uFace,vec2((vRest.x+.08)/.16,(.755-vRest.y)/.2));float ax=abs(vRest.x),ey=step(abs(ax-.037),.017)*step(abs(vRest.y-.694),.011),mo=step(ax,.031)*step(abs(vRest.y-.612),.011);
 float k=c.a*step(.05,vRest.z)*max(smoothstep(.15,.45,rn.z),max(ey,mo));diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb*diffuse,k);
 vec2 ep=vec2((.06-vRest.z)/.12*900.,(.74-vRest.y)/.12*900.);float ec=485.-(ep.y-260.)*.27,er=step(.07,ax)*(1.-smoothstep(.75,1.,length(vec2((ep.x-ec)/105.,(ep.y-450.)/215.)))),el=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.165,.095)*diffuse,er*(1.-smoothstep(.03,.20,el))*.85); // รอยดำแดงในใบหูของลายเดิม
 vec2 fm=vec2(ax,vRest.y)*1e3;{vec2 e=(fm-vec2(54.,638.))/vec2(15.,17.);diffuseColor.rgb*=1.+vec3(.24,.2,.18)*exp(-dot(e,e))*step(.02,vRest.z);} // แก้มตอบในลายเดิมมืดเกิน
 if(rn.z>0.&&vRest.z>.04){float l0=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec2 l=vec2(ax*1e3/27.,(fm.y-612.)/9.5),b=(fm-vec2(37.,721.))/vec2(25.,9.),h=(fm-vec2(52.,650.))/vec2(17.,14.),d=(fm-vec2(36.,683.))/vec2(17.,5.),z=(fm-vec2(8.,643.))/vec2(9.,5.);
  diffuseColor.rgb*=1.-uT[0]*vec3(.10,.38,.34)*exp(-pow(dot(l,l),2.));
  float bm=exp(-pow(dot(b,b),2.))*(1.-smoothstep(.05,.22,l0));diffuseColor.rgb=mix(diffuseColor.rgb,uT[1]<0.?vec3(.30,.18,.115)*diffuse:vec3(.004),bm*abs(uT[1])*.45);
  diffuseColor.rgb*=1.+(uT[4]<0.?.4:.8)*uT[4]*vec3(.10,-.16,-.16)*exp(-dot(h,h));diffuseColor.rgb*=1.+uT[6]*vec3(.22,.24,.26)*exp(-dot(d,d));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.15,.10)*diffuse,max(0.,uT[7])*.75*exp(-dot(z,z))*(1.-smoothstep(.02,.2,l0)));diffuseColor.rgb*=1.+min(0.,uT[7])*.5*exp(-dot(z,z));}
 {vec3 sk=vec3(.60,.30,.165)*diffuse;float l0=dot(diffuseColor.rgb,vec3(.3,.59,.11)),y=fm.y,z=vRest.z*1e3,sd=smoothstep(64.,72.,ax*1e3);
  float n=n3(vec3(z*1.5,y*.22,2.))*.65+n3(vec3(z*3.4,y*.5,7.))*.35,b=sd*smoothstep(13.,21.,z)*(1.-smoothstep(62.,74.,z))*smoothstep(638.,664.,y)*(1.-smoothstep(716.,728.,y))*(1.-smoothstep(.34,.44,l0));
  diffuseColor.rgb=mix(diffuseColor.rgb,sk*1.04,min(1.,uT[8]*1.25)*b*clamp(1.-smoothstep(676.,703.,y+(n-.5)*30.)+.35*n*(1.-smoothstep(700.,726.,y)),0.,1.)); // จอน: สั้นลง ปลายจางเป็นเส้น
  float m=smoothstep(56.,68.,ax*1e3)*smoothstep(30.,45.,z)*smoothstep(698.,712.,y)*(1.-smoothstep(752.,770.,y))*smoothstep(.07,.17,l0)*(1.-smoothstep(.40,.50,l0));vec2 ck=vec2((z-80.)/19.,(y-662.)/15.);
  diffuseColor.rgb=mix(diffuseColor.rgb,sk*1.2,uT[9]*m);diffuseColor.rgb*=1.+uT[9]*vec3(.24,.25,.30)*exp(-dot(ck,ck))*smoothstep(48.,60.,ax*1e3);
  vec2 e=(fm-vec2(37.,680.))/vec2(19.,6.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.375,.215)*diffuse,uT[10]*.7*exp(-pow(dot(e,e),2.))*smoothstep(.10,.20,l0)*step(.04,vRest.z));} // ขมับ แก้มข้าง ใต้ตา
 vec3 md=uMood.xyz;if(rn.z>0.&&dot(md,vec3(1.))>.01){ // ร่องแก้ม หว่างคิ้ว หางตา ใต้ตา สันจมูก
  float na=sg(fm,vec2(14.5,660.),vec2(33.,608.),2.6)*1.15*dot(md,vec3(.5,.85,.8)),gl=sg(fm,vec2(5.,706.),vec2(6.5,724.),1.3)*.7*dot(md,vec3(.8,0.,1.)),
  cr=max(sg(fm,vec2(52.5,697.),vec2(60.,701.),.6),max(sg(fm,vec2(53.,694.),vec2(61.,694.),.6),sg(fm,vec2(52.5,691.),vec2(59.,687.5),.6)))*dot(md,vec3(.1,.55,.9)),
  bg=sg(fm,vec2(27.,684.),vec2(46.,684.5),1.1)*dot(md,vec3(.3,.7,.7))*(1.-.8*uT[10]),nw=(sg(fm,vec2(4.,701.),vec2(9.,697.),.7)+sg(fm,vec2(4.,697.),vec2(9.,692.),.7))*md.z;
  diffuseColor.rgb*=1.-vec3(.28,.40,.42)*min(1.,na+gl*.8+cr*.55+bg*.5+nw*.5);}
 {float ms=min(1.,dot(uMood.xyz,vec3(1.)));vec2 u=(fm-vec2(0.,618.))/vec2(22.,4.5),c=(fm-vec2(28.,613.))/vec2(6.,5.);diffuseColor.rgb*=1.+ms*(vec3(.40,.34,.32)*exp(-dot(u,u))+vec3(.28,.28,.27)*exp(-dot(c,c)));} // ริมฝีปากบนและมุมปากมืดเกินเมื่อปากเปิด
 diffuseColor.rgb*=mix(vec3(.62,.5,.46),vec3(1.),smoothstep(-.95,.05,rn.y+(1.-smoothstep(.03,.06,vRest.z))));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.36,.15,.115),vec3(.07,.016,.013),min(1.,dot(uMood.xyz,vec3(2.5)))*smoothstep(.030,.020,ax)),smoothstep(.08,.5,vFace.w));}
else if(ft<1.5){float r=length(fe)/(1.+.22*uT[2]),a=atan(fe.y,fe.x),fb=n3(vec3(a*14.,r*.8,3.))*.6+n3(vec3(a*34.,r*1.4,9.))*.4,fw=fwidth(r)+.05;
 vec3 ir=mix(vec3(.046,.020,.009),vec3(.017,.008,.004),smoothstep(2.2,5.4,r))*(.55+.9*fb);ir*=1.-.75*smoothstep(5.1,6.3,r);ir=mix(ir,vec3(.004),1.-smoothstep(2.3-fw,2.3+fw,r));
 vec3 sc=mix(vec3(.63,.58,.53),vec3(.42,.22,.18),smoothstep(7.,13.,abs(fe.x))*.7);diffuseColor.rgb=mix(ir,sc,smoothstep(6.3-fw,6.5+fw,r));
 diffuseColor.rgb*=mix(.22,1.,smoothstep(4.4,-.6,fe.y))*mix(.75,1.,smoothstep(-4.8,-3.2,fe.y));}
else if(ft<2.5){diffuseColor.rgb=mix(vec3(.76,.67,.53),vec3(.58,.40,.29),smoothstep(.55,1.,fe.x))*(1.-.12*pow(abs(fe.y),6.))*mix(1.,.16,smoothstep(.009,.024,abs(vRest.x)))*mix(.04,1.,min(1.,dot(uMood.xyz,vec3(2.5))))*(1.+uT[3]*vec3(.22,.26,.34))*mix(1.,.12,uT[11]*smoothstep(.015,.026,abs(vRest.x)));}
else if(ft<3.5)diffuseColor.rgb=vec3(.27,.075,.065)*mix(1.,.2,smoothstep(.006,.022,abs(vRest.x)));
else diffuseColor.rgb=vec3(.012,.009,.008);
if(ft>1.5&&ft<3.5)diffuseColor.rgb=mix(vec3(.30,.115,.09)*diffuse,diffuseColor.rgb,min(1.,dot(uMood.xyz,vec3(4.)))); // ปากปิด: ที่เห็นผ่านรอยแยกเป็นสีริมฝีปาก
// เปลือกตาตอนปิด: ลายเดิมยืดตามเนื้อที่พับ จึงวาดผิวหนังตา รอยพับ และแนวขนตาใหม่ตามตำแหน่งที่หนังตาอยู่จริง (vNow, มม.)
float lidW=0.;vec2 lidN=vec2(0.);{vec3 q=uMood.xyz;float b=min(uMood.w,1.)*max(0.,1.-dot(q,vec3(.46,.37,.98))),C=dot(q,vec3(.46,.37,.98))+b;
if(ft<1.5&&C>.1&&vNow.z>.09){float x=abs(vNow.x)*1e3,y=vNow.y*1e3-694.,t=(x-36.8)/14.5,H=9.4*max(0.,1.-t*t*t*t),lo=dot(q,vec3(.16,.32,.34))+.16*b,up=dot(q,vec3(.30,.05,.64))+.84*b,
 yl=-3.6+1.8*t+2.*t*t-.16*H,yc=yl+lo*H,yu=yl+(1.-up)*H,sh=smoothstep(.82,.97,C),d=y-mix(yu,yc,sh),hi=smoothstep(.5,5.,d),win=smoothstep(mix(18.5,17.,hi),mix(23.5,33.,hi),x)*(1.-smoothstep(mix(52.5,46.,hi),58.,x));lidN=vec2(sign(vNow.x)*(.10+.34*t),clamp((d-2.5)*.055,-.22,.16));
 lidW=win*(1.-smoothstep(4.5,10.5,d))*max(smoothstep(-.3,.3,d)*smoothstep(.12,.5,up),sh*smoothstep(-4.5,-2.2,d));
 float en=smoothstep(-1.02,-.80,t)*(1.-smoothstep(.98,1.16,t)),cr=(d-5.2*(1.-.35*t*t))/.5,ln=(d+.1)/(.42+.16*t);
 vec3 lc=mix(vec3(.60,.285,.150),vec3(.71,.355,.196),smoothstep(-1.05,-.35,t))*(1.+.10*(n3(vec3(x*2.5,y*2.5,1.))*.5+n3(vec3(x*6.,y*6.,4.))*.5-.5))*(1.-vec3(.05,.12,.12)*exp(-d*d*.12));
 lc*=1.-vec3(.16,.24,.25)*exp(-cr*cr)*smoothstep(-.95,-.4,t)*(1.-smoothstep(.75,1.1,t));lc*=1.-vec3(.22,.30,.30)*sh*exp(-pow((d+1.1)/.9,2.))*en;
 diffuseColor.rgb=mix(diffuseColor.rgb,lc*diffuse,lidW);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.013,.010),sh*en*.92*exp(-ln*ln));}}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(ft<.5){vec4 q=texture2D(uNor,vec2((vRest.x+.08)/.16,(.755-vRest.y)/.2));vec3 o=normalize(mix(normalize(q.xyz*2.-1.),vec3(0.,.12,.99),uT[5]*.45))+vDN*.5,ex=normalize(vNX),ey=normalize(vNY);normal=normalize(mix(normal,normalize(ex*o.x+ey*o.y+cross(ex,ey)*o.z),q.a*smoothstep(.025,.075,vRest.z)*smoothstep(.12,.4,normalize(vRN).z)));}
if(lidW>0.){vec3 o=normalize(texture2D(uNor,vec2((vNow.x+.08)/.16,(.755-vNow.y)/.2)).xyz*2.-1.),ex=normalize(vNX),ey=normalize(vNY);o=normalize(mix(o,normalize(vec3(lidN,1.)),.75));normal=normalize(mix(normal,normalize(ex*o.x+ey*o.y+cross(ex,ey)*o.z),lidW));}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>`)
    .replace('#include <opaque_fragment>', `if(ft>.5&&ft<1.5){vec3 N=normalize(geometryNormal+0.),V=normalize(vViewPosition);float a=max(0.,dot(N,V)),g=length(vec2(fe.x*sign(vRest.x),fe.y)-vec2(1.5,1.9)),b=max(0.,dot(N,normalize(V+vec3(-.17,-.10,0.)))),w=smoothstep(5.2,2.6,fe.y);outgoingLight+=(vec3(1.1,1.12,1.15)*smoothstep(1.15,.75,g)+vec3(.05)*smoothstep(.9965,.9995,b)+vec3(.004)*pow(a,24.))*w*(1.-lidW);}
if(ft>1.5&&ft<3.5){float a=max(0.,dot(geometryNormal,normalize(normalize(vViewPosition)+vec3(.12,.3,0.))));outgoingLight+=vec3(.16)*min(1.,dot(uMood.xyz,vec3(2.5)))*pow(a,60.)*mix(1.,.1,smoothstep(.009,.022,abs(vRest.x)));}
#include <opaque_fragment>`);
}

/* เปลือกตาที่แต่ละสีหน้าปิดไปแล้ว: กะพริบซ้อนแล้วรวมไม่เกินปิดสนิท */
const SHUT = [.46, .37, .98];
export class BoxFace extends Face {
  show() { const w = this.w, m = this.mesh.morphTargetInfluences; let s = 0; for (let i = 0; i < 3; i++) { m[i] = w[i]; s += SHUT[i] * w[i]; } m[3] = Math.min(w[3], 1) * Math.max(0, 1 - s); this.mesh.material.userData.w.fromArray(w); }
}
