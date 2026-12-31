/* sport-face.js — สีหน้านักมวยสากล (รูปหน้าหญิง · ชายอยู่ที่ sport-boxface.js ใช้ Face ตัวเดียวกัน): ออกแรง ดีใจ เจ็บ และกะพริบตา น้ำหนัก 0–1 ต่อเนื่อง
   ผิวหน้าขยับด้วย morph ที่ปั้นใน Blender · เปลือกตาและริมฝีปากเลื่อนที่ลายใน shader เพราะตา/ปากที่วาดในลายไม่ตรงกับตา/ปากของตาข่าย
   ข้อมูล: assets/sports/face.bin + face-f.webp (สคริปต์อยู่นอก repo: sports-model-handoff/face-expr) · docs/rules/sports.md */
import * as T from 'three';
import { bodyMat, headMesh } from './sport-human.js';

export const MOODS = ['effort', 'happy', 'hurt'];
let F = null, fp = null; const tex = {}, cur = {}, geoD = {};
const file = () => fp || (fp = fetch('assets/sports/face.bin').then((r) => { if (!r.ok) throw Error('face.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then((b) => {
  const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), C = { uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array, int8: Int8Array }, q = {}; Object.keys(h).forEach((k) => { q[k] = new C[h[k][2]](b, 4 + n + h[k][0], h[k][1]); }); F = q;
}).catch((e) => { fp = null; throw e; }));
/** โหลดก่อนสร้างคน · g = 'f' (มีข้อมูลเฉพาะหญิง) · โหลดไม่ได้ = เล่นต่อด้วยหน้านิ่งแบบเดิม */
export const faceReady = (g) => Promise.all([file(), tex[g] || new T.TextureLoader().loadAsync('assets/sports/face-' + g + '.webp').then((t) => { t.flipY = false; t.anisotropy = 4; tex[g] = t; })]).catch((e) => { console.warn('sport-face', e); });
export const hasFace = (f) => !!F && !!tex[f ? 'f' : 'm'];

/** ใส่ morph 4 ตัวให้ร่างที่ buildHuman สร้าง ({ hi, lo } ใช้จุดยอดชุดเดียวกัน) */
export function faceGeo(G, f) {
  const g = f ? 'f' : 'm', d = geoD[g] || (geoD[g] = (() => {
    const { weld, normals } = headMesh(), P = G.hi.attributes.position.array, n = weld.length, at = new Int32Array(15000).fill(-1), N0 = normals(P); F['v' + g].forEach((v, i) => { at[v] = i; });
    const pos = [], nor = []; MOODS.forEach((m) => { const s = F[g + m], D = new Float32Array(n * 3), Q = Float32Array.from(P); for (let i = 0; i < n; i++) { const k = at[weld[i]]; if (k >= 0) for (let c = 0; c < 3; c++) Q[i * 3 + c] += D[i * 3 + c] = s[k * 3 + c] * 1e-5; } const N = normals(Q); for (let i = 0; i < N.length; i++) N[i] = at[weld[(i / 3) | 0]] < 0 ? 0 : N[i] - N0[i]; pos.push(new T.BufferAttribute(D, 3)); nor.push(new T.BufferAttribute(N, 3)); });
    const L = new Float32Array(n * 3); F['e' + g].forEach((v, i) => { const k = F['k' + g][i] / 255; for (let c = 0; c < 3; c++) L[v * 3 + c] = (F['n' + g][i * 3 + c] / 127 - N0[v * 3 + c]) * k; }); pos.push(new T.BufferAttribute(new Float32Array(n * 3), 3)); nor.push(new T.BufferAttribute(L, 3)); // ตัวที่ 4 = เปลือกตาปิด: เปลี่ยนแต่ทิศผิว แสงจึงไม่เห็นขอบเบ้าตา
    return { pos, nor };
  })());
  [G.hi, G.lo].forEach((q) => { q.morphAttributes.position = d.pos; q.morphAttributes.normal = d.nor; q.morphTargetsRelative = true; }); return G;
}

/* กรอบหน้าบนลาย 1024: x 410–614, y 160–372 · fCur = เส้นเปลือกตาบน, ล่าง, รอยปาก, ตำแหน่งในปาก (−1..1) ต่อคอลัมน์
   เปลือกตา: เลื่อนผิวเหนือตาลงมาปิด (ขอบขนตาไม่ยืด) · ปาก: แหวกที่รอยปากแล้วเห็นฟัน · น้ำหนัก 0 ทุกตัว = อ่านลายจุดเดิม */
const PARS = 'uniform sampler2D fMap;uniform sampler2D fCur;uniform vec4 fW;\n';
const WARP = `vec2 fu=vMapUv,fp=fu*1024.;float fGap=0.,fFold=1.;vec3 fTee=vec3(0.);
if(fp.x>410.&&fp.x<614.&&fp.y>160.&&fp.y<372.&&dot(fW,vec4(1.))>.001){
  float fx=(fp.x-410.)/204.,y=fp.y-160.,o=y;vec4 c=texture2D(fCur,vec2(fx,.5));float U=c.x,L=c.y,H=L-U;
  if(H>.02){
    float kU=1.-(1.-fW.w)*(1.-fW.z)*(1.-.26*fW.x)*(1.-.2*fW.y),kL=(.26*fW.x+.4*fW.y+.2*fW.z)*(1.-fW.w),P=L-H*kL,E=U+(P-U)*kU,A=U-15.,b=min(4.,H);
    if(y>A&&y<E)o=y>E-b?y-E+U:A+(y-A)*(U-b-A)/(E-b-A);
    else if(y>=P&&y<L+9.)o=L+9.-(L+9.-y)*9./(L+9.-P);
  }
  float S=c.z,t=abs(c.w);
  if(t<1.&&y>S-24.&&y<S+34.){
    vec3 s=max(vec3(0.),1.-vec3(pow(t/.93,5.),pow(t/.96,2.4),pow(t/.86,3.)))*fW.xyz;
    float a=S-dot(s,vec3(4.2,2.6,2.4)),z=S+dot(s,vec3(4.4,5.2,2.2));
    if(y<=a)o=S-24.+(y-S+24.)*24./(a-S+24.);else if(y>=z)o=S+34.-(S+34.-y)*34./(S+34.-z);
    else{fGap=smoothstep(0.,.7,min(y-a,z-y));o=y<S?S-.01:S;fTee=pow(texture2D(fMap,vec2(.5+c.w*.5,(432.+196.*(.5+(y-S-5.6*fW.y-4.*fW.z)/31.))/628.)).rgb,vec3(2.2))*vec3(.86,.8,.7)*(.3+.7*smoothstep(0.,2.6,y-a))*(1.-.75*pow(t,3.));}
  }
  fu.y+=(o-y)/1024.;fFold=1.+2.5*dot(texture2D(fMap,vec2(fx,(fp.y-160.)*2./628.)).rgb-.502,fW.xyz);
}
vec4 bt=textureGrad(map,fu,dFdx(vMapUv),dFdy(vMapUv));bt.rgb*=fFold;`;
function curve(g) {
  if (cur[g]) return cur[g]; const s = F['c' + g], a = new Uint16Array(s.length); for (let i = 0; i < s.length; i++) a[i] = T.DataUtils.toHalfFloat(s[i] / 128);
  const t = cur[g] = new T.DataTexture(a, s.length / 4, 1, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
const mats = {};
/** ผิวแบบมีสีหน้า: วัสดุเดิมของ bodyMat + ส่วนหน้า · who แยกคน เพราะน้ำหนักต่างกัน */
export function faceMat(f, who) {
  const k = (f ? 'f' : 'm') + who; if (mats[k]) return mats[k]; const base = bodyMat(f), m = mats[k] = new T.MeshStandardMaterial({ map: base.map, roughness: base.roughness, metalness: 0 }), g = f ? 'f' : 'm', w = m.userData.w = new T.Vector4();
  m.onBeforeCompile = (s) => { base.onBeforeCompile(s); s.uniforms.fMap = { value: tex[g] }; s.uniforms.fCur = { value: curve(g) }; s.uniforms.fW = { value: w }; s.fragmentShader = PARS + s.fragmentShader.replace('vec4 bt=texture2D(map,vMapUv);', WARP).replace('#include <alphamap_fragment>', 'diffuseColor.rgb=mix(diffuseColor.rgb,fTee,fGap);\n#include <alphamap_fragment>'); };
  m.customProgramCacheKey = () => 'sport-face'; return m;
}

const UP = 16, DOWN = 5, BLINK = .17;
/** ตัวคุมสีหน้าของคนหนึ่งคน · w = [ออกแรง, ดีใจ, เจ็บ, กะพริบ] */
export class Face {
  constructor(mesh, seed) { this.mesh = mesh; this.w = [0, 0, 0, 0]; this.mood = ''; this.amt = 0; this.keep = 0; this.bt = -1; this.s = (seed || 1) * 7919 % 2147483647; this.nx = this.next(); this.show(); }
  rnd() { this.s = this.s * 48271 % 2147483647; return this.s / 2147483647; } // สุ่มของตัวเอง ไม่ไปขยับลำดับ Math.random ของเกม
  next() { return 1.4 + this.rnd() * 3.6; }
  /** อยากได้สีหน้าไหนตอนนี้ (เรียกทุกเฟรม) · hold = ค้างไว้อย่างน้อยกี่วินาที · เจ็บมาก่อนเสมอ */
  want(mood, amt, hold) { if (this.keep > 0 && this.mood === 'hurt' && mood !== 'hurt') return; if (!mood && this.keep > 0) return; this.mood = mood; this.amt = mood ? amt : 0; if (hold) this.keep = hold; }
  get blinking() { return this.bt >= 0; }
  /** still = ลดการเคลื่อนไหว (ไม่กะพริบ) · wait = คู่ชกกำลังกะพริบ */
  step(dt, still, wait) {
    this.keep -= dt; MOODS.forEach((m, i) => { const to = m === this.mood ? this.amt : 0, k = 1 - Math.exp(-dt * (to > this.w[i] ? UP : DOWN)); this.w[i] += (to - this.w[i]) * k; if (Math.abs(to - this.w[i]) < .002) this.w[i] = to; });
    if (this.bt >= 0) { this.bt += dt; if (this.bt >= BLINK || still) { this.bt = -1; this.nx = this.next(); } } else if (!still && (this.nx -= dt) <= 0) { if (wait || this.w[2] > .3) this.nx = .3; else this.bt = 0; }
    const b = this.bt < 0 ? 0 : this.bt / BLINK; this.w[3] = Math.sin(Math.PI * Math.pow(b, .7)); if (this.w[3] < .001) this.w[3] = 0; this.show(); // ปิดเร็ว เปิดช้า
  }
  /** ตั้งน้ำหนักตรงๆ (ใช้ถ่ายภาพ/เทสต์) */
  fix(w) { this.w = w.slice(); this.show(); }
  show() { const w = this.w, m = this.mesh; for (let i = 0; i < 3; i++) m.morphTargetInfluences[i] = w[i]; const k = Math.min(1, 2.5 * Math.max(w[3], w[2])); m.morphTargetInfluences[3] = Math.max(k * k * (3 - 2 * k), .7 * w[1], .4 * w[0]); m.material.userData.w.set(w[0], w[1], w[2], w[3]); }
}
