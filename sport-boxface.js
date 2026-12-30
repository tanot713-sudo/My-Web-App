/* sport-boxface.js — หน้าของนักมวยชายบนหัว athlete-m: ลูกตา ฟัน ขนตาเป็นเนื้อจริง + สีหน้า 4 แบบ [ออกแรง, ดีใจ, เจ็บ, กะพริบ] เป็น morph
   เปลือกตาปิดบนลูกตาและริมฝีปากแยกที่รอยปากของตาข่ายเอง ลายไม่ต้องเลื่อน · ตัวคุมคือ Face ใน sport-face.js
   ข้อมูล: assets/sports/face-box-m.{bin,webp} face-box-n.webp (สคริปต์อยู่นอก repo: sports-model-handoff/face-box2) · docs/rules/sports.md */
import * as T from 'three';
import { Face } from './sport-face.js';

let F = null, tex = null, ntex = null, wait = null;
export const boxFaceReady = () => wait || (wait = Promise.all([
  fetch('assets/sports/face-box-m.bin').then((r) => { if (!r.ok) throw Error('face-box-m.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then((b) => { const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), C = { uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array, int8: Int8Array }, q = {}; Object.keys(h).forEach((k) => { q[k] = new C[h[k][2]](b, 4 + n + h[k][0], h[k][1]); }); return q; }),
  new T.TextureLoader().loadAsync('assets/sports/face-box-m.webp').then((t) => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }),
  new T.TextureLoader().loadAsync('assets/sports/face-box-n.webp').then((t) => { t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = 8; return t; }),
]).then(([f, t, u]) => { F = f; tex = t; ntex = u; }).catch((e) => { wait = null; throw e; }));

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
  for (let k = 0; k < 4; k++) { const D = new Float32Array(all * 3), Q = Float32Array.from(P0), d = F['d' + k], x = F['x' + k]; F.v.forEach((i, j) => { for (let c = 0; c < 3; c++) Q[i * 3 + c] += D[i * 3 + c] = d[j * 3 + c] * 1e-6; }); for (let i = 0; i < m * 3; i++) D[n * 3 + i] = x[i] * 1e-6; const N = new Float32Array(all * 3); normals(Q, I0, id, key.size).forEach((v, i) => { N[i] = v - base[i]; }); pos.push(new T.BufferAttribute(D, 3)); nor.push(new T.BufferAttribute(N, 3)); }
  q.morphAttributes.position = pos; q.morphAttributes.normal = nor; q.morphTargetsRelative = true; return q;
}

/** ต่อ shader ผิวให้เป็นหน้า: ลายหน้าความละเอียดสูงฉายจากด้านหน้า + ตา ฟัน ปาก */
export function faceShader(s, w) {
  s.uniforms.uFace = { value: tex }; s.uniforms.uNor = { value: ntex }; s.uniforms.uMood = { value: w };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 face;varying vec4 vFace;varying vec3 vRN;varying vec3 vDN;varying vec3 vNX;varying vec3 vNY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;vRN=normal;').replace('#include <skinnormal_vertex>', 'vDN=objectNormal-normal;\n#include <skinnormal_vertex>\n#ifdef USE_SKINNING\nvNX=normalMatrix*(skinMatrix*vec4(1.,0.,0.,0.)).xyz;vNY=normalMatrix*(skinMatrix*vec4(0.,1.,0.,0.)).xyz;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFace;uniform vec4 uMood;float sg(vec2 p,vec2 a,vec2 b,float w){vec2 q=b-a,o=p-a;float t=clamp(dot(o,q)/dot(q,q),0.,1.),d=length(o-q*t)/w;return (exp(-d*d*3.)*.4+exp(-d*d*.35)*.6)*smoothstep(0.,.45,t)*smoothstep(1.,.55,t);}varying vec4 vFace;varying vec3 vRN;varying vec3 vDN;varying vec3 vNX;varying vec3 vNY;uniform sampler2D uNor;')
    .replace('#include <map_fragment>', `#include <map_fragment>
vec3 rn=normalize(vRN);float ft=vFace.x;vec2 fe=vFace.yz;
if(ft<.5){vec4 c=texture2D(uFace,vec2((vRest.x+.08)/.16,(.755-vRest.y)/.2));float ax=abs(vRest.x),ey=step(abs(ax-.037),.017)*step(abs(vRest.y-.694),.011),mo=step(ax,.031)*step(abs(vRest.y-.612),.011);
 float k=c.a*step(.05,vRest.z)*max(smoothstep(.15,.45,rn.z),max(ey,mo));diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb*diffuse,k);
 vec2 ep=vec2((.06-vRest.z)/.12*900.,(.74-vRest.y)/.12*900.);float ec=485.-(ep.y-260.)*.27,er=step(.07,ax)*(1.-smoothstep(.75,1.,length(vec2((ep.x-ec)/105.,(ep.y-450.)/215.)))),el=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.165,.095)*diffuse,er*(1.-smoothstep(.03,.20,el))*.85); // รอยดำแดงในใบหูของลายเดิม
 vec2 fm=vec2(ax,vRest.y)*1e3;{vec2 e=(fm-vec2(54.,638.))/vec2(15.,17.);diffuseColor.rgb*=1.+vec3(.24,.2,.18)*exp(-dot(e,e))*step(.02,vRest.z);} // แก้มตอบในลายเดิมมืดเกิน
 vec3 md=uMood.xyz;if(rn.z>0.&&dot(md,vec3(1.))>.01){ // ร่องแก้ม หว่างคิ้ว หางตา ใต้ตา สันจมูก
  float na=sg(fm,vec2(14.5,660.),vec2(33.,608.),2.6)*1.15*dot(md,vec3(.5,.85,.8)),gl=sg(fm,vec2(5.,706.),vec2(6.5,724.),1.3)*.7*dot(md,vec3(.8,0.,1.)),
  cr=max(sg(fm,vec2(52.5,697.),vec2(60.,701.),.6),max(sg(fm,vec2(53.,694.),vec2(61.,694.),.6),sg(fm,vec2(52.5,691.),vec2(59.,687.5),.6)))*dot(md,vec3(.1,.55,.9)),
  bg=sg(fm,vec2(27.,684.),vec2(46.,684.5),1.1)*dot(md,vec3(.3,.7,.7)),nw=(sg(fm,vec2(4.,701.),vec2(9.,697.),.7)+sg(fm,vec2(4.,697.),vec2(9.,692.),.7))*md.z;
  diffuseColor.rgb*=1.-vec3(.28,.40,.42)*min(1.,na+gl*.8+cr*.55+bg*.5+nw*.5);}
 {float ms=min(1.,dot(uMood.xyz,vec3(1.)));vec2 u=(fm-vec2(0.,618.))/vec2(22.,4.5),c=(fm-vec2(28.,613.))/vec2(6.,5.);diffuseColor.rgb*=1.+ms*(vec3(.40,.34,.32)*exp(-dot(u,u))+vec3(.28,.28,.27)*exp(-dot(c,c)));} // ริมฝีปากบนและมุมปากมืดเกินเมื่อปากเปิด
 diffuseColor.rgb*=mix(vec3(.62,.5,.46),vec3(1.),smoothstep(-.95,.05,rn.y+(1.-smoothstep(.03,.06,vRest.z))));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.36,.15,.115),vec3(.07,.016,.013),min(1.,dot(uMood.xyz,vec3(2.5)))*smoothstep(.030,.020,ax)),smoothstep(.08,.5,vFace.w));}
else if(ft<1.5){float r=length(fe),a=atan(fe.y,fe.x),fb=n3(vec3(a*14.,r*.8,3.))*.6+n3(vec3(a*34.,r*1.4,9.))*.4,fw=fwidth(r)+.05;
 vec3 ir=mix(vec3(.046,.020,.009),vec3(.017,.008,.004),smoothstep(2.2,5.4,r))*(.55+.9*fb);ir*=1.-.75*smoothstep(5.1,6.3,r);ir=mix(ir,vec3(.004),1.-smoothstep(2.3-fw,2.3+fw,r));
 vec3 sc=mix(vec3(.63,.58,.53),vec3(.42,.22,.18),smoothstep(7.,13.,abs(fe.x))*.7);diffuseColor.rgb=mix(ir,sc,smoothstep(6.3-fw,6.5+fw,r));
 diffuseColor.rgb*=mix(.22,1.,smoothstep(4.4,-.6,fe.y))*mix(.75,1.,smoothstep(-4.8,-3.2,fe.y));}
else if(ft<2.5){diffuseColor.rgb=mix(vec3(.76,.67,.53),vec3(.58,.40,.29),smoothstep(.55,1.,fe.x))*(1.-.12*pow(abs(fe.y),6.))*mix(1.,.16,smoothstep(.009,.024,abs(vRest.x)))*mix(.04,1.,min(1.,dot(uMood.xyz,vec3(2.5))));}
else if(ft<3.5)diffuseColor.rgb=vec3(.27,.075,.065)*mix(1.,.2,smoothstep(.006,.022,abs(vRest.x)));
else diffuseColor.rgb=vec3(.012,.009,.008);
if(ft>1.5&&ft<3.5)diffuseColor.rgb=mix(vec3(.30,.115,.09)*diffuse,diffuseColor.rgb,min(1.,dot(uMood.xyz,vec3(4.)))); // ปากปิด: ที่เห็นผ่านรอยแยกเป็นสีริมฝีปาก`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(ft<.5){vec4 q=texture2D(uNor,vec2((vRest.x+.08)/.16,(.755-vRest.y)/.2));vec3 o=normalize(q.xyz*2.-1.)+vDN*.5,ex=normalize(vNX),ey=normalize(vNY);normal=normalize(mix(normal,normalize(ex*o.x+ey*o.y+cross(ex,ey)*o.z),q.a*smoothstep(.025,.075,vRest.z)*smoothstep(.12,.4,normalize(vRN).z)));}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>`)
    .replace('#include <opaque_fragment>', `if(ft>.5&&ft<1.5){vec3 N=normalize(geometryNormal+0.),V=normalize(vViewPosition);float a=max(0.,dot(N,V)),g=length(vec2(fe.x*sign(vRest.x),fe.y)-vec2(1.5,1.9)),b=max(0.,dot(N,normalize(V+vec3(-.17,-.10,0.)))),w=smoothstep(5.2,2.6,fe.y);outgoingLight+=(vec3(1.1,1.12,1.15)*smoothstep(1.15,.75,g)+vec3(.05)*smoothstep(.9965,.9995,b)+vec3(.004)*pow(a,24.))*w;}
if(ft>1.5&&ft<3.5){float a=max(0.,dot(geometryNormal,normalize(normalize(vViewPosition)+vec3(.12,.3,0.))));outgoingLight+=vec3(.16)*min(1.,dot(uMood.xyz,vec3(2.5)))*pow(a,60.)*mix(1.,.1,smoothstep(.009,.022,abs(vRest.x)));}
#include <opaque_fragment>`);
}

/* เปลือกตาที่แต่ละสีหน้าปิดไปแล้ว: กะพริบซ้อนแล้วรวมไม่เกินปิดสนิท */
const SHUT = [.46, .37, .98];
export class BoxFace extends Face {
  show() { const w = this.w, m = this.mesh.morphTargetInfluences; let s = 0; for (let i = 0; i < 3; i++) { m[i] = w[i]; s += SHUT[i] * w[i]; } m[3] = Math.min(w[3], 1) * Math.max(0, 1 - s); this.mesh.material.userData.w.fromArray(w); }
}
