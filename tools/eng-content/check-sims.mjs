// ตรวจแบบจำลองทุกตัว: node tools/eng-content/check-sims.mjs [path/eng-sims.js]
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const here = path.dirname(new URL(import.meta.url).pathname), E = createRequire(import.meta.url)(path.resolve(process.argv[2] || here + '/../../eng-sims.js'));
const FIG = createRequire(import.meta.url)(path.resolve(here + '/../../eng-figs.js'));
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
  // มุมของช่วงค่าทุกชุดต้องคำนวณและวาดได้
  const n = s.in.length; for (let m = 0; m < 2 ** n; m++) for (const mid of [0, 1]) { const v = {}; s.in.forEach((i, j) => v[i[0]] = mid && j == m % n ? i[6] : (m >> j & 1 ? i[4] : i[3])); corners++;
    try { const r = s.f(v); for (const [k] of s.out) if (r[k] === undefined || Number.isNaN(r[k])) err.push(`${s.id}.${k} ไม่มีค่าที่ ${JSON.stringify(v)}`); const h = E.chart(s.plot(v, r), s.title); if (/NaN|Infinity|undefined/.test(h)) err.push(`${s.id} กราฟเสียที่ ${JSON.stringify(v)}`); const g = FIG.svg(s.id, v, r); if (/NaN|Infinity|undefined/.test(g)) err.push(`${s.id} ไดอะแกรมเสียที่ ${JSON.stringify(v)} ${(/<[^<]*(NaN|Infinity|undefined)[^<]*/.exec(g) || [''])[0].slice(0, 120)}`); } catch (e) { err.push(`${s.id} ${e.message} ${JSON.stringify(v)}`); } }
}
const mp = here + '/eng-map.json'; if (fs.existsSync(mp)) { const M = JSON.parse(fs.readFileSync(mp, 'utf8')); for (const t of [...M.foundation, ...M.branches]) if (!E.forTopic(t.id).length) err.push('ยังไม่มีแบบจำลอง ' + t.id); const all = new Set([...M.foundation, ...M.branches].map(t => t.id)); for (const s of E.list) for (const f of s.for) if (!all.has(f)) err.push(s.id + ' อ้าง ' + f); }
console.log(`${E.list.length} แบบจำลอง ค่าตรวจ ${checks} ค่า ลองมุมช่วงค่า ${corners} ชุด`);
if (err.length) { console.log([...new Set(err)].slice(0, 60).join('\n')); process.exit(1); } console.log('ผ่านทั้งหมด');
