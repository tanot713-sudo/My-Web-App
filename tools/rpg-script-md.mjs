// ตรวจบทของเมือง (docs/rpg-cityNN-*.json) แล้วสร้างฉบับอ่าน .md ข้างกัน: node tools/rpg-script-md.mjs docs/rpg-city01-dinthong.json
import fs from "node:fs";
import { createRequire } from "node:module";
const S = createRequire(import.meta.url)("../rpg-story.js");
const file = process.argv[2], d = JSON.parse(fs.readFileSync(file, "utf8")), err = [];
const fail = (m) => err.push(m), N = d.nodes, has = (o, k) => Object.hasOwn(o, k);
const pair = (p, at) => { if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) return fail(`${at}: ไม่ครบสองภาษา`); p.forEach((x) => { if (x.length > 70) fail(`${at}: ${x.length} ตัว "${x}"`); }); if (/[ก-๙]/.test(p[1])) fail(`${at}: อังกฤษมีไทยปน`); if (/[A-Za-z]/.test(p[0])) fail(`${at}: ไทยมีอังกฤษปน "${p[0]}"`); if (/ฆ่า|ครับ|ค่ะ|คะ(?![ก-๙])/.test(p[0])) fail(`${at}: คำต้องห้าม "${p[0]}"`); };
const sets = new Set(["a1_end", "ending_seal", "ending_use"]), claims = new Set(), seen = new Set(Object.keys(d.event)), q = [...seen];
for (const [id, n] of Object.entries(N)) {
  if (!has(d.who, n.who)) fail(`${id}: ไม่รู้จัก ${n.who}`);
  if (n.text.length > 2 || !n.choices.length || n.choices.length > 3) fail(`${id}: จำนวนกล่องหรือตัวเลือกเกิน`);
  n.text.forEach((t, i) => pair(t, `${id} กล่อง ${i + 1}`));
  n.choices.forEach((c, i) => { pair(c.t, `${id} ตัวเลือก ${i + 1}`); if (c.to && !has(N, c.to)) fail(`${id}: ไปโหนดที่ไม่มี ${c.to}`); (c.set || []).forEach((f) => sets.add(f)); if (c.claim) { claims.add(c.claim); if (!has(d.quests, c.claim)) fail(`${id}: ไม่มีเควสต์ ${c.claim}`); } });
}
for (const [k, b] of Object.entries(d.bossSay)) { pair(b.name, k); pair(b.start, k); pair(b.end, k); }
for (const [k, w] of Object.entries(d.who)) pair(w, `who ${k}`);
for (const [k, v] of Object.entries(d.quests)) { pair(v[0], k); pair(v[1], k); }
for (const k of Object.keys(d.quests)) if (!claims.has(k)) fail(`${k}: ไม่มีที่รับรางวัล`);
const flagsOf = (c) => [...(c?.flag || []), ...(c?.noflag || [])];
const conds = [...Object.values(d.entries).flat().map((e) => { if (!has(N, e.node)) fail(`entry ไม่มีโหนด ${e.node}`); q.push(e.node); return e.if; }), ...Object.values(N).flatMap((n) => n.choices.map((c) => c.if))];
conds.flatMap(flagsOf).forEach((f) => { if (!sets.has(f)) fail(`ธง ${f} ไม่มีที่ตั้ง`); });
while (q.length) { const id = q.pop(); seen.add(id); (N[id]?.choices || []).forEach((c) => { if (c.to && !seen.has(c.to)) q.push(c.to); }); }
Object.keys(N).forEach((id) => { if (!seen.has(id)) fail(`${id}: ไม่มีทางไปถึง`); });

// เล่นตามเส้นทาง flow ด้วยตัวตรวจเงื่อนไขจริงของเกม
for (const end of ["ending_seal", "ending_use"]) for (const alt of [0, 1]) {
  const st = { flags: { a1_end: true, [end]: true } }, ctx = { level: 12, quests: Object.fromEntries(Object.keys(d.quests).map((k) => [k, { done: false, claimed: false }])) };
  for (const [npc, node, ...picks] of d.flow) {
    if (npc === "!") { ctx.quests[node].done = true; continue; }
    let id = (d.entries[npc].find((e) => S.check(e.if, st, ctx)) || {}).node, want = node;
    if (end === "ending_use" && want === "f_sealed") want = "f_used";
    if (alt && want === "b_after_plant") want = "b_after_keep";
    if (id !== want) { fail(`flow ${end}/${alt} ที่ ${npc}: ควรได้ ${want} แต่ได้ ${id}`); break; }
    for (const p of picks) {
      if (!id) { fail(`flow ที่ ${npc}/${node}: บทจบก่อนเลือกครบ`); break; }
      const open = N[id].choices.filter((c) => S.check(c.if, st, ctx)); if (!open.length) { fail(`${id}: ไม่มีตัวเลือกให้กด`); break; }
      const c = open[alt && ["w_nest", "b_ask"].includes(id) ? 1 : p];
      if (!c) { fail(`${id}: ไม่มีตัวเลือกที่ ${p}`); break; }
      (c.set || []).forEach((f) => { st.flags[f] = true; }); if (c.claim) { if (ctx.quests[c.claim].claimed) fail(`${c.claim}: จ่ายซ้ำ`); ctx.quests[c.claim] = { done: true, claimed: true }; }
      id = c.to;
    }
    if (id) fail(`flow ที่ ${npc}/${node}: ยังค้างที่ ${id}`);
  }
  for (const [k, v] of Object.entries(ctx.quests)) if (!v.claimed) fail(`flow ${end}/${alt}: ${k} ไม่ได้รับรางวัล`);
}

// เล่นสุ่ม: คุยไม่เรียงลำดับ ทำเควสต์เสร็จก่อนรับ ปิดหน้าต่างกลางบท — ต้องจบได้เสมอและไม่จ่ายซ้ำ
const rnd = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const whos = Object.keys(d.entries), qs = Object.keys(d.quests), bad = new Set();
for (let s = 1; s <= 400; s++) {
  const r = rnd(s * 7919), pick = (a) => a[Math.floor(r() * a.length)], paid = {};
  const st = { flags: { a1_end: true, [s % 2 ? "ending_seal" : "ending_use"]: true } }, ctx = { level: 12, quests: Object.fromEntries(qs.map((k) => [k, { done: false, claimed: false }])) };
  for (let i = 0; i < 6000; i++) {
    if (r() < 0.1) { ctx.quests[pick(qs)].done = true; continue; }
    const e = d.entries[pick(whos)].find((x) => S.check(x.if, st, ctx)); let id = e && e.node;
    while (id && r() > 0.25) {
      const c = pick(N[id].choices.filter((x) => S.check(x.if, st, ctx))); if (!c) { bad.add(`สุ่ม: ${id} ไม่มีตัวเลือกให้กด`); break; }
      (c.set || []).forEach((f) => { st.flags[f] = true; });
      if (c.claim) { if (paid[c.claim]) bad.add(`สุ่ม: ${c.claim} จ่ายซ้ำที่ ${id}`); paid[c.claim] = 1; ctx.quests[c.claim] = { done: true, claimed: true }; }
      id = c.to;
    }
  }
  const last = Object.values(d.entries).flat().map((e) => e.if?.noflag || []).filter((n) => n.length && !n.some((f) => st.flags[f])).map((n) => n.join("/"));
  qs.filter((k) => !paid[k]).forEach((k) => bad.add(`สุ่ม: ทำ ${k} ไม่จบ`)); [...new Set(last)].forEach((f) => bad.add(`สุ่ม: ธง ${f} ไม่เคยได้`));
}
bad.forEach(fail);
if (err.length) { console.error(err.join("\n")); process.exit(1); }

const eff = (c) => [c.claim && `รับรางวัล **${d.quests[c.claim][0][0]}**`, c.learn && `เรียนสกิล${{ passive: "ติดตั้ง", skill: "ต่อสู้", ult: "อัลติ" }[c.learn]}`, c.give && "ได้อาวุธเมือง", c.start && `เริ่มบททดสอบ **${d.quests[c.start][0][0]}**`, c.travel && "เดินทาง"].filter(Boolean).join(" · ");
let md = `<!-- สร้างจาก ${file.split(/[\\/]/).pop()} ด้วย tools/rpg-script-md.mjs แก้ที่ไฟล์ .json -->\n# บท ${d.who.end[0]}\n\n## ภารกิจ\n\n| ชื่อ | ทำอะไร | ประสบการณ์ | ทอง |\n|---|---|---|---|\n`;
for (const v of Object.values(d.quests)) md += `| ${v[0].join("<br>")} | ${v[1].join("<br>")} | ${v[2] || "—"} | ${v[3] || "—"} |\n`;
md += "\n## บทสนทนา\n";
for (const [id, n] of Object.entries(N)) {
  md += `\n### ${d.who[n.who][0]} \`${id}\`\n\n${n.text.map((t) => `> ${t[0]}<br>*${t[1]}*`).join("\n>\n")}\n\n`;
  n.choices.forEach((c) => { md += `- **${c.t[0]}** / ${c.t[1]}${c.to ? ` → \`${c.to}\`` : ""}${eff(c) ? ` — ${eff(c)}` : ""}\n`; });
}
md += "\n## คำพูดบอส\n\n| บอส | ตอนเริ่ม | ตอนล้ม |\n|---|---|---|\n";
for (const [k, b] of Object.entries(d.bossSay)) md += `| ${b.name.join("<br>")} | ${b.start.join("<br>")} | ${b.end.join("<br>")} |\n`;
fs.writeFileSync(file.replace(/\.json$/, ".md"), md);
console.log(`ผ่าน: ${Object.keys(N).length} ช่วงบท ${Object.keys(d.quests).length} ภารกิจ`);
