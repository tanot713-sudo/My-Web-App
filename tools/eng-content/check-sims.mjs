// ตรวจแบบจำลองทุกตัว: node tools/eng-content/check-sims.mjs [path/eng-sims.js]
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const here = path.dirname(new URL(import.meta.url).pathname), E = createRequire(import.meta.url)(path.resolve(process.argv[2] || here + '/../../eng-sims.js'));
const FIG = createRequire(import.meta.url)(path.resolve(here + '/../../eng-figs.js'));
const B = createRequire(import.meta.url)(path.resolve(here + '/../../eng-bench.js'));
const K = createRequire(import.meta.url)(path.resolve(here + '/../../eng-work.js'));
const err = [], ids = new Set(); let checks = 0, corners = 0;
for (const s of E.list) {
  if (ids.has(s.id)) err.push('ซ้ำ ' + s.id); ids.add(s.id);
  const [ci, co] = s.check, o = s.f({ ...E.start(s), ...ci });
  for (const k in co) { checks++; const tol = Math.max(Math.abs(co[k]) * 0.006, 1e-6); if (!(Math.abs(o[k] - co[k]) <= tol)) err.push(`${s.id}.${k} ได้ ${o[k]} ควรเป็น ${co[k]}`); }
  if (!FIG.F[s.id]) { err.push('ยังไม่มีไดอะแกรม ' + s.id); continue; }
  for (const i of s.in) if (!(i[3] <= i[6] && i[6] <= i[4])) err.push(s.id + ' ค่าเริ่มนอกช่วง ' + i[0]);
  // โจทย์ของแล็บ: ทุกแบบจำลองต้องตั้งโจทย์ได้ และค่าที่ใช้ตั้งโจทย์ต้องผ่านโจทย์นั้น
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 20; k++) { const g = E.goal(s, rnd); if (!g) { err.push(s.id + ' ตั้งโจทย์ไม่ได้'); break; } if (!E.hit(g, s.f(g.v)) || E.hit(g, s.f(E.start(s)))) err.push(s.id + ' โจทย์ใช้ไม่ได้ ' + JSON.stringify(g)); }
  // ทายก่อนลอง: คำตอบต้องตรงกับสูตร · ค่าที่วัดแกว่งต้องเฉลี่ยเข้าหาสูตร
  for (let k = 0; k < 20; k++) { const a = E.ask(s, rnd); if (!a) { err.push(s.id + ' ตั้งคำถามทายไม่ได้'); break; } const d = s.f({ ...E.start(s), [a.i]: a.to })[a.k] - s.f(E.start(s))[a.k]; if (Math.sign(Math.abs(d) < 1e-9 * a.a ? 0 : d) != a.ans) err.push(s.id + ' คำตอบทายผิด ' + JSON.stringify(a)); }
  if (E.real(s)) { const v = E.start(s), f = s.f(v), M = Array.from({ length: 400 }, () => E.measure(s, v, rnd)); for (const k in M[0]) { const m = M.reduce((c, x) => c + x[k], 0) / 400; if (Math.abs(m - f[k]) > Math.abs(f[k]) * 0.006 || M.some(x => Math.abs(x[k] - f[k]) > Math.abs(f[k]) * 0.051)) err.push(`${s.id}.${k} ค่าวัดเพี้ยน`); } }
  // มุมของช่วงค่าทุกชุดต้องคำนวณและวาดได้
  const n = s.in.length; for (let m = 0; m < 2 ** n; m++) for (const mid of [0, 1]) { const v = {}; s.in.forEach((i, j) => v[i[0]] = mid && j == m % n ? i[6] : (m >> j & 1 ? i[4] : i[3])); corners++;
    try { const r = s.f(v); for (const [k] of s.out) if (r[k] === undefined || Number.isNaN(r[k])) err.push(`${s.id}.${k} ไม่มีค่าที่ ${JSON.stringify(v)}`); const h = E.chart(s.plot(v, r), s.title); if (/NaN|Infinity|undefined/.test(h)) err.push(`${s.id} กราฟเสียที่ ${JSON.stringify(v)}`); const g = FIG.svg(s.id, v, r); if (/NaN|Infinity|undefined/.test(g)) err.push(`${s.id} ไดอะแกรมเสียที่ ${JSON.stringify(v)} ${(/<[^<]*(NaN|Infinity|undefined)[^<]*/.exec(g) || [''])[0].slice(0, 120)}`); } catch (e) { err.push(`${s.id} ${e.message} ${JSON.stringify(v)}`); } }
}
// โจทย์คำนวณ: ขั้นคิดมือต้องได้ค่าเดียวกับสูตร ปัดเลขระหว่างทาง 4 หลักแล้วยังอยู่ในเกณฑ์ และทุกผลลัพธ์ที่ประกาศต้องออกโจทย์ได้
let asked = 0;
for (const id in K.W) {
  const s = E.byId[id]; if (!s) { err.push('โจทย์คำนวณอ้าง ' + id); continue; }
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, seen = new Set();
  for (let n = 0; n < 60; n++) {
    let p; try { p = K.problem(s, rnd); } catch (e) { err.push(id + ' ' + e.message); break; } if (!p) { err.push(id + ' ตั้งโจทย์คำนวณไม่ได้'); break; }
    asked++; seen.add(p.k); const r = K.work(id, p.k, p.v, 4); if (K.judge(p, r.x) != 'ok') err.push(`${id}.${p.k} ปัดเลขแล้วตก ${r.x} / ${p.x} ${JSON.stringify(p.v)}`);
    if (r.steps.some(x => /NaN|undefined|Infinity/.test(x[1]))) err.push(`${id}.${p.k} ขั้นคิดเสีย`);
  }
  for (const k in K.W[id]) if (!seen.has(k)) err.push(`${id}.${k} ไม่เคยออกเป็นโจทย์`);
}
// เคสหาของเสีย: แต่ละคู่สาเหตุต้องแยกกันได้จากสิ่งที่ตรวจ และทุกสาเหตุมีค่าที่ผิดปกติอย่างน้อย 1 จุด
for (const c of B.CASES) {
  for (const [n, , r] of c.k) if (r.length != c.c.length) err.push(`${c.id} ${n} จำนวนค่าไม่ครบ`);
  for (let i = 0; i < c.c.length; i++) { if (c.k.every(k => k[2][i] == k[1])) err.push(`${c.id} สาเหตุ ${i} ไม่มีอาการ`); for (let j = 0; j < i; j++) if (c.k.every(k => k[2][i] == k[2][j])) err.push(`${c.id} แยกสาเหตุ ${j}/${i} ไม่ได้`); }
  for (const x of c.sims || []) if (!E.byId[x]) err.push(`${c.id} อ้าง ${x}`);
}
// ผลทดลองที่บ้าน: ค่าที่คิดจากข้อมูลตัวอย่างเทียบกับค่าที่คำนวณแยกไว้
const HOME = { pendulum: 9.8, video: 0.402, algo: 2, coil: 2.36, support: 5, spc: 10.2, cool: 0.0307, cups: 0.0418, incline: 0.297, ruler: 12.46, kettle: 87.1, bulb: 399, roots: 2.041, lux: 456.7, work: 47.15, gm: 10.7, index: 48.67 };
for (const [n, d] of Object.entries(B.HOME)) { const o = B.runHome(d, { r: d.ex }), x = HOME[d.id]; if (!o) { err.push('คำนวณไม่ได้ ' + n); continue; } if (!(Math.abs(o.res[0][1] - x) <= x * 0.01)) err.push(`${n} ได้ ${o.res[0][1]} ควรเป็น ${x}`); if (/NaN|Infinity|undefined/.test(E.chart(o.p, n))) err.push('กราฟเสีย ' + n); if (B.runHome(d, null) || B.runHome(d, { p: 1, r: [1, null, ['x', {}]] })) err.push(n + ' ต้องไม่คำนวณเมื่อไม่มีข้อมูล'); }
const mp = here + '/eng-map.json'; if (fs.existsSync(mp)) { const M = JSON.parse(fs.readFileSync(mp, 'utf8')); for (const t of [...M.foundation, ...M.branches]) if (!E.forTopic(t.id).length) err.push('ยังไม่มีแบบจำลอง ' + t.id); const all = new Set([...M.foundation, ...M.branches].map(t => t.id)); for (const s of E.list) for (const f of s.for) if (!all.has(f)) err.push(s.id + ' อ้าง ' + f); }
console.log(`${E.list.length} แบบจำลอง ค่าตรวจ ${checks} ค่า ลองมุมช่วงค่า ${corners} ชุด · หาของเสีย ${B.CASES.length} เคส · ทดลองที่บ้าน ${Object.keys(B.HOME).length} แบบ · โจทย์คำนวณ ${Object.keys(K.W).length} แบบจำลอง ลอง ${asked} ข้อ`);
if (err.length) { console.log([...new Set(err)].slice(0, 60).join('\n')); process.exit(1); } console.log('ผ่านทั้งหมด');
