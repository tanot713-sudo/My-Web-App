/* sport-props.js — จักรยาน ต้นไม้ และวิวข้างถนนที่ปั้นใน Blender (assets/sports/glb/bike.glb, road.glb, leaf.webp) · โหลดเฉพาะกีฬาที่ใช้ · โหลดไม่ได้ = ใช้ของเดิมใน sport-3d-more.js · กฎ: docs/rules/sports.md */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { surfMat, ad, frame, U } from './sport-arena.js';

const NEED = { cycling: ['bike', 'road'], golf: ['road'] }, G = {}, job = {}; let leafMap = null, spots = [];
const get = (k) => job[k] || (job[k] = Promise.all([new GLTFLoader().loadAsync('assets/sports/glb/' + k + '.glb'), k === 'road' ? new T.TextureLoader().loadAsync('assets/sports/leaf.webp') : null]).then(([f, t]) => {
  if (t) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; leafMap = t; }
  f.scene.traverse((o) => { if (!o.isMesh) return; G[o.name] = o.geometry; if (o.userData.spots) spots = JSON.parse(o.userData.spots); if (/_leaf$/.test(o.name)) round(o.geometry, o.name === 'grass_leaf'); });
}).catch((e) => { delete job[k]; console.warn('sport-props', e); }));
export const propsReady = (sport) => Promise.all((NEED[sport] || []).map(get));
export const hasRoad = () => !!G.land;
/** ให้แสงบนพุ่มใบไล่เป็นก้อนกลม ไม่แยกเป็นแผ่น */
function round(g, up) { g.computeBoundingSphere(); const c = g.boundingSphere.center, p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { if (up) v.set(0, 1, 0); else { v.fromBufferAttribute(p, i).sub(c); v.y += .8; v.normalize(); } n.setXYZ(i, v.x, v.y, v.z); } }

/* ── จักรยาน: สีรวมใน vertex · uv = (ความด้าน, ความเป็นโลหะ) · สีชมพูล้วน = ที่ลงสีทีม ── */
let bikeMat = null; const painted = {};
function paint(name, c) {
  const k = name + c; if (painted[k]) return painted[k]; const g = G[name].clone(), a = g.attributes.color, q = new Float32Array(a.count * 3), t = new T.Color(c);
  for (let i = 0; i < a.count; i++) { const r = a.getX(i), e = a.getY(i), b = a.getZ(i), p = r > .9 && e < .1 && b > .9; q[i * 3] = p ? t.r : r; q[i * 3 + 1] = p ? t.g : e; q[i * 3 + 2] = p ? t.b : b; }
  g.setAttribute('color', new T.BufferAttribute(q, 3)); return (painted[k] = g);
}
export function propBike(c) {
  if (!G.frame) return null;
  if (!bikeMat) { bikeMat = new T.MeshStandardMaterial({ vertexColors: true }); bikeMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y*.6;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 e=normalize(vViewPosition),r=reflect(-e,normal),up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;float h=dot(r,up),f=.05+.5*pow(1.-max(dot(e,normal),0.),4.);f=mix(f,.7,vRM.y);float k=1.-vRM.x;totalEmissiveRadiance+=mix(vec3(.12,.13,.09),vec3(.62,.76,.9),smoothstep(-.08,.22,h))*mix(vec3(1.),diffuseColor.rgb*1.6,vRM.y)*f*k*k;}');
  }; }
  const g = new T.Group(), M = (n, y, z) => { const m = new T.Mesh(paint(n, c), bikeMat); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  M('frame', 0, 0); g.userData = { w: [M('wheel', .335, -.28), M('wheel', .335, .7)], cr: M('crank', .27, .13) }; return g;
}

/* ── ต้นไม้ พุ่ม หญ้า ── */
let leafMat = null, plain = null;
function mats() {
  if (leafMat) return; plain = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 });
  leafMat = new T.MeshLambertMaterial({ map: leafMap, vertexColors: true, alphaTest: .42, side: T.DoubleSide, emissive: '#1a2408' });
  leafMat.onBeforeCompile = (s) => { s.uniforms.uT = U.t;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float w=uT*1.3+instanceMatrix[3].x*.7+instanceMatrix[3].z*.31;float k=position.y*position.y*.0011+position.y*.004;transformed.x+=sin(w)*k;transformed.z+=cos(w*.8+position.x)*k;}');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{vec2 d=fwidth(vMapUv)*vec2(1024.,512.);diffuseColor.a*=1.+max(0.,log2(max(d.x,d.y)))*.22;}').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
}
function grow(g, name, list, o) { // list = [[x, y, z, ขนาด, หมุน]]
  if (!list.length) return; mats(); const q = new T.Matrix4(), s = new T.Matrix4(), c = new T.Color();
  [name + '_wood', name + '_leaf', name].forEach((k) => { if (!G[k]) return; const lf = /_leaf$/.test(k), m = new T.InstancedMesh(G[k], lf ? leafMat : plain, list.length); list.forEach((p, i) => { m.setMatrixAt(i, q.makeRotationY(p[4]).setPosition(p[0], p[1], p[2]).multiply(s.makeScale(p[3], p[3], p[3]))); if (lf) { const v = (i * 37 % 17) / 17; const w = o && o.flat ? .62 : 1; m.setColorAt(i, c.setRGB((.82 + v * .36) * w * w, (.86 + (i * 53 % 13) / 13 * .22) * w * 1.08, .8 * w)); } }); m.castShadow = !(o && o.flat); m.receiveShadow = !lf; m.frustumCulled = false; g.add(m); });
}
/** ต้นไม้ตามรายการ [[x, z, ขนาด]] ของสนามอื่น (กอล์ฟ) */
export function propTrees(g, list) { if (!G.oak_leaf) return false; const L = list.map(([x, z, s], i) => [x, -.1, z, s * .8, i * 2.4]); grow(g, 'oak', L.filter((_, i) => i % 5 < 3)); grow(g, 'elm', L.filter((_, i) => i % 5 > 2)); return true; }
/** ทุ่ง เนินเขา ต้นไม้ เสาไฟ บ้าน ตลอดถนน แล้วซุ้มเส้นชัยกับรั้วป้ายที่ z = fin */
export function roadside(g, fin) {
  const land = new T.Mesh(G.land, surfMat('#c4d8b4', { s: 'grass', vertexColors: true, roughness: 1 })); land.receiveShadow = true; g.add(land);
  ['oak', 'elm', 'bush', 'grass', 'pole', 'house'].forEach((n, k) => grow(g, n, spots.filter((s) => s[0] === k).map((s) => n === 'grass' ? [s[1], s[2], s[3], s[4] * .62, s[5]] : s.slice(1)), { flat: n === 'grass' }));
  const F = [], A = new Map(); [-4.5, 4.5].forEach((x) => { for (let z = fin + 180, i = 0; z > fin - 40; z -= 4, i++) { const a = ad(['#123a6b', '#e5383b', '#f4f1e8', '#ffd21f'][i % 4], i); if (!A.has(a)) A.set(a, []); F.push(new T.BoxGeometry(.08, .95, 3.94).translate(x, .47, z)); [1, -1].forEach((d) => A.get(a).push(new T.PlaneGeometry(3.9, .89).rotateY(d * Math.PI / 2).translate(x + d * .043, .47, z))); } });
  const fm = new T.Mesh(mergeGeometries(F), frame); fm.castShadow = true; g.add(fm); A.forEach((q, a) => g.add(new T.Mesh(mergeGeometries(q), a)));
  const c = document.createElement('canvas'); c.width = 1024; c.height = 144; const x = c.getContext('2d'); x.fillStyle = '#c8202c'; x.fillRect(0, 0, 1024, 144); x.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) { x.fillRect(i * 24, j * 24, 24, 24); x.fillRect(1000 - i * 24, j * 24, 24, 24); } x.font = 'italic 800 108px "IBM Plex Sans Thai",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FINISH', 512, 78);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const b = new T.MeshStandardMaterial({ map: t, roughness: .7 }), B = (w, h, d, X, Y, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(X, Y, fin); q.castShadow = true; g.add(q); };
  B(9.6, 1.35, .7, 0, 5.3, [frame, frame, frame, frame, b, b]); [-5.05, 5.05].forEach((X) => { B(.7, 6.2, .7, X, 3.1, frame); B(1.3, .3, 1.5, X, .15, frame); });
}
