// rpg-skills.js — สกิลของเมืองธาตุและช่องสกิลของตัวละคร: กติกาล้วน ไม่แตะ DOM ใช้ใน node ได้
// เซฟ: char.learn = { passive: [รหัส], skill: [รหัส], ult: [รหัส] } · char.slots = { s: [3 รหัส], ult: รหัส, passive: [รหัส] }
// เซฟที่ไม่มีสองช่องนี้ = สกิลอาชีพเดิมสี่ท่าเรียงเดิม · รหัสอยู่ในเซฟของผู้เล่นแล้ว ห้ามเปลี่ยน
// รหัสที่เกมรุ่นนี้ไม่รู้จัก (เซฟจากเครื่องที่ใหม่กว่า) ไม่ใช้แต่ไม่ลบ ช่องนั้นใช้ท่าเริ่มต้นแทน
(function (root) {
  "use strict";
  const RC = typeof require === "function" ? require("./rpg-content.js") : root.RpgContent, C = RC.flat(RC.lang());
  // type = ช่องที่ใส่ได้ · elem = ธาตุของท่า (มาก่อนธาตุอาวุธ) · ช่องทางดาเมจของดินคือ phys จึงไม่ต้องระบุ
  // ตัวเลขผ่านการจำลองใน tests/rpg-skills.spec.js: อัลติต้องไม่แรงกว่าของอาชีพเกิน 10%
  const CITY = {
    earth_guard: { type: "passive", elem: "earth", icon: "⛰️", mods: { armourPct: 15 } },
    earth_pull: { type: "skill", elem: "earth", icon: "🌀", kind: "pull", req: 1, cd: 8000, mult: 2.0, perLv: 0.3, mp: 18 },
    earth_wave: { type: "ult", elem: "earth", icon: "🌊", kind: "wave", req: 1, cd: 16000, mult: 4.0, perLv: 0.6, mp: 34 },
  };
  for (const id in CITY) Object.assign(CITY[id], { id, name: C.skill[id].name, desc: C.skill[id].desc });
  const MAIN = 3, PASSIVE = 2; // ช่องต่อสู้ · ช่องติดตั้ง (ช่องที่สามเปิดเมื่อจบเมืองที่ห้า)
  const TYPES = ["passive", "skill", "ult"];

  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), arr = (v) => (Array.isArray(v) ? v : []);
  const city = (id) => (typeof id === "string" && Object.prototype.hasOwnProperty.call(CITY, id) ? CITY[id] : null);
  function learned(ch, type) { const own = arr(obj(ch.learn)[type]); return Object.keys(CITY).filter((id) => CITY[id].type === type && own.includes(id)); }
  // own = รหัสสกิลอาชีพสี่ตัวตามลำดับ → ของที่ใช้จริงตอนนี้ { s: [3], ult, passive: [รหัส|null] }
  function view(ch, own) {
    const raw = obj(ch.slots), base = own.slice(0, MAIN), can = base.concat(learned(ch, "skill")), pick = arr(raw.s), s = [];
    for (let i = 0; i < MAIN; i++) s.push(can.includes(pick[i]) && !s.includes(pick[i]) ? pick[i] : null);
    for (let i = 0; i < MAIN; i++) if (!s[i]) s[i] = [base[i], ...base].find((id) => !s.includes(id));
    const pas = learned(ch, "passive"), worn = arr(raw.passive), passive = [];
    for (let i = 0; i < PASSIVE; i++) passive.push(pas.includes(worn[i]) && !passive.includes(worn[i]) ? worn[i] : null);
    return { s, ult: learned(ch, "ult").includes(raw.ult) ? raw.ult : own[MAIN], passive };
  }
  const options = (ch, own, type) => (type === "skill" ? own.slice(0, MAIN) : type === "ult" ? [own[MAIN]] : []).concat(learned(ch, type));
  // ใส่รหัสลงช่อง → slots ใหม่ หรือ null เมื่อใส่ไม่ได้ · อยู่ช่องอื่นแล้ว = สลับกัน · ช่องติดตั้ง id null = ถอด
  function equip(ch, own, type, i, id) {
    const now = view(ch, own), raw = obj(ch.slots), out = { ...raw };
    if (type === "ult") { if (!options(ch, own, type).includes(id)) return null; out.ult = id; return out; }
    const key = type === "skill" ? "s" : type === "passive" ? "passive" : null, cur = key && now[key];
    if (!cur || !(i >= 0 && i < cur.length) || !(id == null ? type === "passive" : options(ch, own, type).includes(id))) return null;
    const want = cur.slice(), at = id == null ? -1 : cur.indexOf(id);
    if (at >= 0) want[at] = cur[i];
    want[i] = id;
    // ช่องที่ผู้เล่นไม่ได้แตะคงค่าเดิมในเซฟไว้ (อาจเป็นรหัสจากเกมรุ่นใหม่กว่า) ถ้าของที่เห็นยังเหมือนเดิม
    const keep = want.map((v, k) => (v === cur[k] && arr(raw[key])[k] != null ? raw[key][k] : v)), same = view({ ...ch, slots: { ...raw, [key]: keep } }, own)[key].every((v, k) => v === want[k]);
    out[key] = same ? keep : want; return out;
  }
  // เรียนสกิลเมือง → {learn, slots} ที่ต้องบันทึก หรือ null เมื่อไม่รู้จัก/เรียนแล้ว · สกิลติดตั้งลงช่องว่างให้เลย
  function learn(ch, own, id) {
    const d = city(id); if (!d || learned(ch, d.type).includes(id)) return null;
    const L = obj(ch.learn), next = { ...L }; TYPES.forEach((t) => { next[t] = arr(L[t]).slice(); }); next[d.type].push(id);
    const after = { ...ch, learn: next }, free = d.type === "passive" ? view(after, own).passive.indexOf(null) : -1;
    return { learn: next, slots: free >= 0 ? equip(after, own, "passive", free, id) : ch.slots };
  }
  const mods = (ch, own) => view(ch, own).passive.filter(Boolean).map((id) => CITY[id].mods);

  const api = { CITY, MAIN, PASSIVE, TYPES, city, learned, view, options, equip, learn, mods };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgSkills = api;
})(typeof window !== "undefined" ? window : globalThis);
