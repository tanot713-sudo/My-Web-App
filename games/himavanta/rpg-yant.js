/* rpg-yant.js — หน้าต่างยันต์วิชา (Support YantSkills): ใส่ยันต์วิชาลงช่องของแต่ละสกิล  (เปิดด้วยปุ่ม G)
   ใช้ RpgCore จาก rpg-core.js ; DOM ล้วน ไม่ยุ่งกับ Phaser */
(function (root) {
  "use strict";
  const P = root.RpgCore;
  const css = `
  #yantSkill-root{position:fixed;inset:0;z-index:51;pointer-events:none;font-family:'Noto Sans Thai',system-ui,sans-serif;color:#eadcb8}
  #yantSkill-root *{box-sizing:border-box}
  .yantSkill-open{pointer-events:auto;position:absolute;left:112px;bottom:184px;background:linear-gradient(#2a3f5a,#10202e);border:1px solid #7dd3fc;border-radius:6px;color:#dff3ff;font:700 12px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer}
  .yantSkill-open:hover{background:linear-gradient(#35506f,#183247)}
  .yantSkill-win{display:none;pointer-events:auto;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(820px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;
    background:linear-gradient(#1b130c,#0d0805);border:2px solid #8a6a2a;border-radius:6px;box-shadow:0 10px 40px #000c,inset 0 0 30px #000;padding:12px 14px}
  .yantSkill-win.open{display:block}
  .yantSkill-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
  .yantSkill-h b{font:700 18px 'Noto Sans Thai',serif;color:#f6e7bd}
  .yantSkill-x{background:#3a2a14;border:1px solid #8a6a2a;color:#f6e7bd;border-radius:4px;cursor:pointer;padding:2px 9px;font-weight:700}
  .yantSkill-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  @media(max-width:640px){.yantSkill-cols{grid-template-columns:1fr}}
  .yantSkill-sec{font:700 12px 'Noto Sans Thai',sans-serif;color:#c9a85a;margin:0 0 6px;letter-spacing:.04em}
  .yantSkill-skill{border:1px solid #4a3820;background:#00000055;border-radius:5px;padding:6px 8px;margin-bottom:7px}
  .yantSkill-skill.fit{border-color:#4ade80;box-shadow:0 0 8px #4ade8055}
  .yantSkill-skill .top{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:700}
  .yantSkill-skill .tags{font-size:10px;color:#8a7650;margin-left:auto}
  .yantSkill-skill .sum{font-size:11px;color:#9ec5ff;margin-top:3px;min-height:15px}
  .yantSkill-socks{display:flex;gap:6px;margin-top:5px}
  .yantSkill-sock{width:42px;height:42px;border-radius:50%;border:2px solid #6a5028;background:radial-gradient(#1a120a,#050302);display:flex;align-items:center;justify-content:center;font-size:21px;cursor:pointer;position:relative}
  .yantSkill-sock:hover{border-color:#e8c874}
  .yantSkill-sock.lock{opacity:.35;cursor:not-allowed;font-size:14px}
  .yantSkill-sock.on{border-color:#7dd3fc;background:radial-gradient(#27465f,#08131c)}
  .yantSkill-sock.bad{border-color:#f87171}
  .yantSkill-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px}
  .yantSkill-cell{height:54px;border:1px solid #4a3820;border-radius:5px;background:#00000066;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;font-size:22px;position:relative}
  .yantSkill-cell small{font-size:9px;line-height:1;margin-top:2px;color:#cdb98a;max-width:50px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .yantSkill-cell:hover{border-color:#e8c874}
  .yantSkill-cell.sel{border-color:#7dd3fc;box-shadow:0 0 9px #7dd3fcaa}
  .yantSkill-cell.used{opacity:.45}
  .yantSkill-cell .lv{position:absolute;top:1px;right:3px;font-size:9px;color:#7dd3fc;font-weight:bold}
  .yantSkill-sock .lvs{position:absolute;bottom:0;right:2px;font-size:9px;color:#7dd3fc;font-weight:bold;line-height:1}
  .yantSkill-cell .u{position:absolute;top:1px;right:3px;font-size:9px;color:#7dd3fc}
  .yantSkill-detail{margin-top:10px;border:1px solid #5a4326;background:#0b0705;border-radius:4px;padding:8px 10px;min-height:62px;font-size:12px;line-height:1.5}
  .yantSkill-detail b{font-size:14px;color:#9ee0ff}
  .yantSkill-btn{background:linear-gradient(#5a4122,#2a1d10);border:1px solid #e8c874;border-radius:5px;color:#f6e7bd;font:700 11px 'Noto Sans Thai',sans-serif;padding:3px 9px;cursor:pointer;margin:4px 4px 0 0}
  .yantSkill-hint{font-size:11px;color:#8a7650;margin-top:8px;text-align:center}
  `;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const TAGTH = { attack: "โจมตี", spell: "เวท", melee: "ประชิด", projectile: "พุ่ง", area: "วงกว้าง", buff: "บัฟ", dash: "พุ่งตัว", dmg: "" };

  // host: { state(): {bag,sock,uid,init}, skills(): [{id,name,icon,kind,lv}], changed(), toast(m), addGold(n), onToggle(open) }
  function create(host) {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const rootEl = el("div"); rootEl.id = "yantSkill-root"; document.body.appendChild(rootEl);
    const btn = el("button", "yantSkill-open", "💎 ยันต์วิชา (G)"); rootEl.appendChild(btn);
    const win = el("div", "yantSkill-win"); rootEl.appendChild(win);
    let open = false, selUid = null;

    const yantSkillOf = (uid) => host.state().bag.find((g) => g.uid === uid) || null;
    const slottedUids = () => { const s = new Set(); Object.values(host.state().sock).forEach((a) => (a || []).forEach((u) => u && s.add(u))); return s; };
    const pct = (x) => Math.round((x - 1) * 100);
    function summary(sk) {
      const g = host.state(), ids = (g.sock[sk.id] || []).map((u) => { const o = yantSkillOf(u); return o && { id: o.id, lv: o.lv }; });
      const a = P.yantSkillAggregate(ids, sk.kind), out = [];
      if (a.dmg !== 1) out.push(`ดาเมจ ${pct(a.dmg) >= 0 ? "+" : ""}${pct(a.dmg)}%`);
      if (a.cd !== 1) out.push(`คูลดาวน์ ${pct(a.cd)}%`);
      if (a.mp !== 1) out.push(`พลัง ${pct(a.mp) >= 0 ? "+" : ""}${pct(a.mp)}%`);
      if (a.elem) out.push({ fire: "🔥ไฟ", cold: "❄️น้ำแข็ง", lightning: "🌩️สายฟ้า" }[a.elem]);
      if (a.bleed) out.push("🩸เลือดออก");
      if (a.echo) out.push("🔁ร่ายซ้ำ");
      if (a.leech) out.push("🧛ดูดเลือด");
      if (a.stun) out.push("💫มึน");
      if (a.crit) out.push("🦅คริ+");
      return out.join(" · ");
    }
    function put(sk, i) {
      const g = host.state(), arr = (g.sock[sk.id] = g.sock[sk.id] || []), cur = arr[i];
      if (selUid == null) { if (cur) { arr[i] = null; host.changed(); render(); } return; }
      const yantSkill = yantSkillOf(selUid); if (!yantSkill) { selUid = null; return render(); }
      if (!P.yantSkillFits(yantSkill.id, sk.kind)) { host.toast(`${P.YANT_SKILL[yantSkill.id].icon} ${P.YANT_SKILL[yantSkill.id].name} ใช้กับ ${sk.name} ไม่ได้`); return; }
      if ((arr.filter(Boolean).map((u) => (yantSkillOf(u) || {}).id)).includes(yantSkill.id) && cur !== yantSkill.uid) { host.toast("สกิลหนึ่งใส่ยันต์วิชาชนิดเดียวกันซ้ำไม่ได้"); return; }
      Object.values(g.sock).forEach((a) => { const k = (a || []).indexOf(yantSkill.uid); if (k >= 0) a[k] = null; }); // ย้ายจากที่เดิม
      arr[i] = yantSkill.uid; selUid = null; host.changed(); render();
    }
    function render() {
      const g = host.state(), used = slottedUids(), skills = host.skills(), sel = selUid != null ? yantSkillOf(selUid) : null;
      win.innerHTML = "";
      const h = el("div", "yantSkill-h"); h.appendChild(el("b", null, "💎 ยันต์วิชา")); const x = el("button", "yantSkill-x", "✕"); x.onclick = () => toggle(false); h.appendChild(x); win.appendChild(h);
      const cols = el("div", "yantSkill-cols"); win.appendChild(cols);
      const L = el("div"); L.appendChild(el("div", "yantSkill-sec", "สกิลของคุณ (คลิกช่องเพื่อใส่/ถอดยันต์วิชา)")); cols.appendChild(L);
      skills.forEach((sk) => {
        const fit = sel && P.yantSkillFits(sel.id, sk.kind), n = P.yantSkillSlots(sk.lv);
        const row = el("div", "yantSkill-skill" + (fit ? " fit" : "")); L.appendChild(row);
        const top = el("div", "top"); top.appendChild(el("span", null, `${sk.icon} ${sk.name}`));
        top.appendChild(el("span", "tags", sk.lv > 0 ? `Lv.${sk.lv} · ` + P.yantSkillTags(sk.kind).map((t) => TAGTH[t]).filter(Boolean).join("/") : "ยังไม่ได้เรียน")); row.appendChild(top);
        const socks = el("div", "yantSkill-socks"); row.appendChild(socks);
        for (let i = 0; i < 4; i++) {
          const s = el("div", "yantSkill-sock");
          if (i >= n || sk.lv <= 0) { s.classList.add("lock"); s.textContent = "🔒"; s.title = i === 2 ? "ปลดล็อกที่เลเวลสกิล 5" : i === 3 ? "ปลดล็อกที่เลเวลสกิล 8" : "ต้องเรียนสกิลก่อน"; }
          else {
            const uid = (g.sock[sk.id] || [])[i], yantSkill = uid && yantSkillOf(uid);
            if (yantSkill && P.yantSkillFits(yantSkill.id, sk.kind)) { s.classList.add("on"); s.textContent = P.YANT_SKILL[yantSkill.id].icon; if ((yantSkill.lv || 1) > 1) s.appendChild(el("span", "lvs", "L" + yantSkill.lv)); s.title = P.YANT_SKILL[yantSkill.id].name + " ระดับ " + (yantSkill.lv || 1) + " (คลิกเพื่อถอด)"; }
            else if (yantSkill) { s.classList.add("bad"); s.textContent = "⚠️"; s.title = "ยันต์วิชานี้ใช้กับสกิลนี้ไม่ได้"; }
            s.onclick = () => put(sk, i);
          }
          socks.appendChild(s);
        }
        row.appendChild(el("div", "sum", summary(sk)));
      });
      const R = el("div"); R.appendChild(el("div", "yantSkill-sec", `กระเป๋ายันต์วิชา (${g.bag.length})`)); cols.appendChild(R);
      const bag = el("div", "yantSkill-bag"); R.appendChild(bag);
      g.bag.slice().sort((a, b) => P.YANT_SKILL_ORDER.indexOf(a.id) - P.YANT_SKILL_ORDER.indexOf(b.id)).forEach((gm) => {
        const d = P.YANT_SKILL[gm.id], c = el("div", "yantSkill-cell" + (gm.uid === selUid ? " sel" : "") + (used.has(gm.uid) ? " used" : ""));
        c.appendChild(el("span", null, d.icon)); c.appendChild(el("small", null, d.name)); if ((gm.lv || 1) > 1) c.appendChild(el("span", "lv", "Lv" + gm.lv)); if (used.has(gm.uid)) c.appendChild(el("span", "u", "ใส่อยู่"));
        c.onclick = () => { selUid = selUid === gm.uid ? null : gm.uid; render(); };
        bag.appendChild(c);
      });
      if (!g.bag.length) R.appendChild(el("div", "yantSkill-hint", "ยังไม่มียันต์วิชา"));
      const det = el("div", "yantSkill-detail"); R.appendChild(det);
      if (sel) {
        const d = P.YANT_SKILL[sel.id]; det.innerHTML = ""; const slv = P.yantSkillClampLv(sel.lv); det.appendChild(el("b", null, `${d.icon} ${d.name} · ระดับ ${slv}/${P.YANT_SKILL_MAX_LV}`)); det.appendChild(el("div", null, d.desc));
        if (slv > 1) det.appendChild(el("div", null, `ระดับ ${slv}: ผลดี ×${P.yantSkillScale(slv).toFixed(1)} · ข้อเสียเบาลง`));
        det.appendChild(el("div", null, d.need ? "ใช้กับสกิล: " + d.need.map((t) => TAGTH[t] || "สกิลที่ทำดาเมจ").join("/") : "ใช้กับสกิลได้ทุกชนิด"));
        const spare = g.bag.filter((q) => q.id === sel.id && q.uid !== sel.uid && !used.has(q.uid)).sort((a, b) => (a.lv || 1) - (b.lv || 1))[0];
        if (slv < P.YANT_SKILL_MAX_LV) {
          const mg = el("button", "yantSkill-btn", spare ? `รวมยันต์วิชา (ใช้ยันต์วิชาซ้ำ 1 ชิ้น) → ระดับ ${slv + 1}` : "รวมยันต์วิชา: ต้องมียันต์วิชาชนิดเดียวกันที่ไม่ได้ใส่ 1 ชิ้น");
          if (!spare) mg.style.opacity = ".5";
          mg.onclick = () => { if (!spare) { host.toast("ต้องมียันต์วิชาชนิดเดียวกันที่ไม่ได้ใส่อีก 1 ชิ้น"); return; } const r = P.mergeYantSkills(g.bag, sel.uid, spare.uid); host.toast("💎 " + r.msg); host.changed(); render(); };
          det.appendChild(mg);
        }
        const sell = el("button", "yantSkill-btn", `ขาย +${P.yantSkillSellPrice(slv)} 🪙`);
        sell.onclick = () => { if (used.has(sel.uid)) { host.toast("ถอดยันต์วิชาออกจากช่องก่อนขาย"); return; } g.bag = g.bag.filter((q) => q.uid !== sel.uid); selUid = null; host.addGold(P.yantSkillSellPrice(slv)); host.changed(); render(); };
        det.appendChild(sell);
      } else det.appendChild(el("div", null, "คลิกยันต์วิชาในกระเป๋า แล้วคลิกช่องของสกิล (สกิลที่ใส่ได้จะมีกรอบเขียว) · ช่องที่ 3/4 ปลดล็อกที่เลเวลสกิล 5/8"));
    }
    function toggle(v) { open = v == null ? !open : v; win.classList.toggle("open", open); if (open) { selUid = null; render(); } host.onToggle && host.onToggle(open); }
    btn.onclick = () => toggle();
    root.addEventListener("keydown", (e) => {
      if (e.code === "KeyG" && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { toggle(); e.preventDefault(); }
      else if (e.code === "Escape" && open) { toggle(false); e.stopPropagation(); }
    }, true);
    return { toggle, render, isOpen: () => open };
  }
  root.RpgYant = { create };
})(window);
