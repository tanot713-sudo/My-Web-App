/* rpg-art.js — ไอคอนไอเทมแบบ SVG วาดด้วยโค้ด (ไม่ใช้ไฟล์รูป/ไม่ใช้ emoji) + สีหินหลอม + ขวดแฟลสก์
   ใช้ร่วมกับ rpg-ui.js ; ทุกอย่างเป็นสตริง SVG คงที่ ปลอดภัยต่อการ innerHTML */
(function (root) {
  "use strict";
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="pg-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".45" stop-color="#9fb0c4"/><stop offset="1" stop-color="#4d5b6e"/></linearGradient>
    <linearGradient id="pg-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#e0a82e"/><stop offset="1" stop-color="#8a5a10"/></linearGradient>
    <linearGradient id="pg-leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c58a54"/><stop offset=".6" stop-color="#8a5530"/><stop offset="1" stop-color="#4a2c16"/></linearGradient>
    <linearGradient id="pg-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4a2ff"/><stop offset=".55" stop-color="#7a4fd0"/><stop offset="1" stop-color="#3a2175"/></linearGradient>
    <linearGradient id="pg-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98a55"/><stop offset=".5" stop-color="#7a5230"/><stop offset="1" stop-color="#4a301a"/></linearGradient>
    <radialGradient id="pg-ruby" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd1d1"/><stop offset=".4" stop-color="#e11d48"/><stop offset="1" stop-color="#5a0a1f"/></radialGradient>
    <radialGradient id="pg-sapphire" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d4ecff"/><stop offset=".4" stop-color="#2f7bff"/><stop offset="1" stop-color="#0c2a6b"/></radialGradient>
    <radialGradient id="pg-topaz" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffbd0"/><stop offset=".4" stop-color="#f2cf1d"/><stop offset="1" stop-color="#7a5a08"/></radialGradient>
    <radialGradient id="pg-jade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d6ffe6"/><stop offset=".4" stop-color="#22c55e"/><stop offset="1" stop-color="#0b4a25"/></radialGradient>
    <radialGradient id="pg-lapis" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#dfe6ff"/><stop offset=".4" stop-color="#4f5bd6"/><stop offset="1" stop-color="#171a5a"/></radialGradient>
    <radialGradient id="pg-amber" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffe9c2"/><stop offset=".4" stop-color="#f59e0b"/><stop offset="1" stop-color="#6b3a05"/></radialGradient>
  </defs></svg>`;

  const S = "stroke='#1a1208' stroke-width='1.2' stroke-linejoin='round'";
  const f = (g) => `fill='url(#pg-${g})'`;
  const matOf = (id) => (/_ev$/.test(id) ? "leather" : /_es$/.test(id) ? "cloth" : "steel");
  const YANT_SKILL = { ring_ruby: "ruby", ring_sapphire: "sapphire", ring_topaz: "topaz", amulet_jade: "jade", amulet_lapis: "lapis", amulet_amber: "amber" };

  const SHAPES = {
    sword: () => `<g transform="rotate(38 24 24)"><polygon points="22,3 26,3 27.5,31 20.5,31" ${f("steel")} ${S}/><line x1="24" y1="5" x2="24" y2="29" stroke="#fff" stroke-opacity=".55" stroke-width="1"/><rect x="13" y="31" width="22" height="4.5" rx="2" ${f("gold")} ${S}/><rect x="21.5" y="35.5" width="5" height="8" ${f("leather")} ${S}/><circle cx="24" cy="45.5" r="2.8" ${f("gold")} ${S}/></g>`,
    axe: () => `<g transform="rotate(32 24 24)"><rect x="21.5" y="4" width="5" height="42" rx="2" ${f("wood")} ${S}/><path d="M26.5 8 Q46 4 45 22 Q36 25 26.5 22 Z" ${f("steel")} ${S}/><path d="M28 11 Q40 9 41 19" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/><rect x="20.5" y="40" width="7" height="3" ${f("gold")} ${S}/></g>`,
    staff: () => `<g transform="rotate(25 24 24)"><rect x="21.8" y="12" width="4.4" height="34" rx="2" ${f("wood")} ${S}/><path d="M15 12 Q14 2 24 3 Q34 2 33 12" fill="none" stroke="#e0a82e" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="9" r="5.5" fill="url(#pg-sapphire)" ${S}/><circle cx="22.4" cy="7.4" r="1.6" fill="#fff" fill-opacity=".8"/></g>`,
    bow: () => `<path d="M13 4 Q44 24 13 44" fill="none" stroke="url(#pg-wood)" stroke-width="4.5" stroke-linecap="round"/><path d="M13 4 Q44 24 13 44" fill="none" stroke="#1a1208" stroke-width=".8" opacity=".6"/><line x1="13" y1="4" x2="13" y2="44" stroke="#e8e8e8" stroke-width="1"/><line x1="13" y1="24" x2="40" y2="24" stroke="#c8c8c8" stroke-width="1.6"/><polygon points="40,24 34,20.5 34,27.5" ${f("steel")} ${S}/>`,
    dagger: () => `<g transform="rotate(40 24 24)"><polygon points="22.5,9 25.5,9 26.5,30 21.5,30" ${f("steel")} ${S}/><line x1="24" y1="11" x2="24" y2="28" stroke="#fff" stroke-opacity=".6"/><rect x="16" y="30" width="16" height="3.5" rx="1.7" ${f("gold")} ${S}/><rect x="22.5" y="33.5" width="3" height="9" ${f("leather")} ${S}/></g>`,
    helm: (id) => `<path d="M9 30 Q8 7 24 7 Q40 7 39 30 L39 41 L31 41 L31 31 L17 31 L17 41 L9 41 Z" ${f(matOf(id))} ${S}/><rect x="16" y="22" width="16" height="3.5" rx="1.5" fill="#150d07"/><path d="M24 7 L24 2" stroke="#e0a82e" stroke-width="3" stroke-linecap="round"/><path d="M13 14 Q24 5 35 14" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/>`,
    body: (id) => `<path d="M14 7 L20 5 Q24 10 28 5 L34 7 L44 16 L38 23 L35 20.5 L35 43 L13 43 L13 20.5 L10 23 L4 16 Z" ${f(matOf(id))} ${S}/><path d="M24 11 L24 43" stroke="#1a1208" stroke-opacity=".45"/><rect x="13" y="33" width="22" height="3.5" ${f("gold")} ${S}/><path d="M17 9 L24 14 L31 9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/>`,
    gloves: (id) => `<g ${S}><rect x="13" y="8" width="5" height="19" rx="2.4" ${f(matOf(id))}/><rect x="18.8" y="5" width="5" height="22" rx="2.4" ${f(matOf(id))}/><rect x="24.6" y="6" width="5" height="21" rx="2.4" ${f(matOf(id))}/><rect x="30.4" y="9" width="5" height="18" rx="2.4" ${f(matOf(id))}/><rect x="11" y="24" width="26" height="15" rx="5" ${f(matOf(id))}/><rect x="6" y="26" width="8" height="5" rx="2.5" transform="rotate(-30 10 28)" ${f(matOf(id))}/><rect x="10" y="38" width="28" height="6" rx="1.5" ${f("gold")}/></g>`,
    boots: (id) => `<path d="M15 5 H29 V27 L42 32 Q45 34 45 38 V43 H11 V5 Z" ${f(matOf(id))} ${S}/><rect x="11" y="39" width="34" height="4.5" ${f("gold")} ${S}/><rect x="14" y="5" width="16" height="5" ${f("gold")} ${S}/>`,
    amulet: (id) => `<path d="M8 4 Q24 34 40 4" fill="none" stroke="url(#pg-gold)" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="32" r="10.5" ${f("gold")} ${S}/><circle cx="24" cy="32" r="7.2" fill="url(#pg-${YANT_SKILL[id] || "jade"})" ${S}/><circle cx="21.5" cy="29.5" r="2" fill="#fff" fill-opacity=".8"/>`,
    ring: (id) => `<ellipse cx="24" cy="31" rx="13" ry="12" fill="none" stroke="url(#pg-gold)" stroke-width="5.5"/><ellipse cx="24" cy="31" rx="13" ry="12" fill="none" stroke="#1a1208" stroke-width=".8" opacity=".6"/><path d="M17 12 L24 5 L31 12 L24 20 Z" fill="url(#pg-${YANT_SKILL[id] || "ruby"})" ${S}/><path d="M20 12 L24 8 L25 12 Z" fill="#fff" fill-opacity=".7"/>`,
    belt: () => `<rect x="2" y="17" width="44" height="14" rx="2" ${f("leather")} ${S}/><line x1="2" y1="21" x2="46" y2="21" stroke="#2a1808" stroke-opacity=".6" stroke-dasharray="3 2"/><line x1="2" y1="27" x2="46" y2="27" stroke="#2a1808" stroke-opacity=".6" stroke-dasharray="3 2"/><rect x="16.5" y="13" width="15" height="22" rx="3" ${f("gold")} ${S}/><rect x="20" y="17.5" width="8" height="13" rx="1.5" fill="#150d07"/>`,
  };
  const KIND = { weapon: null, helm: "helm", body: "body", gloves: "gloves", boots: "boots", amulet: "amulet", ring: "ring", belt: "belt" };
  function shapeKey(base) {
    if (base.slot === "weapon") return base.id; // sword/axe/staff/bow/dagger
    return KIND[base.slot];
  }
  function icon(baseId, size, extraStyle) {
    const P = root.RpgCore, base = P && P.BASE_BY_ID[baseId]; if (!base) return "";
    const k = shapeKey(base), fn = SHAPES[k]; if (!fn) return "";
    return `<svg class="rpg-ico" viewBox="0 0 48 48" width="${size || 40}" height="${size || 40}" style="${extraStyle || ""}">${fn(baseId)}</svg>`;
  }
  // ไอคอนจาง ๆ สำหรับช่องที่ว่าง
  const SLOT_BASE = { weapon: "sword", helm: "helm_ar", body: "body_ar", gloves: "gloves_ar", boots: "boots_ar", amulet: "amulet_jade", ring1: "ring_ruby", ring2: "ring_ruby", belt: "belt_leather" };
  function slotIcon(slot, size) { return icon(SLOT_BASE[slot], size, "opacity:.18;filter:grayscale(1)"); }

  const STONE_COL = { awaken: "#5aa9ff", fill: "#f3d36b", strip: "#f05252", embed: "#b266ff" };
  function stoneIcon(id, size) {
    const c = STONE_COL[id] || "#ccc", s = size || 22;
    return `<span class="stone-icon" style="width:${s}px;height:${s}px;background:radial-gradient(circle at 34% 28%,#fff 0,${c} 38%,#0b0a10 125%);box-shadow:0 0 ${id === "strip" || id === "embed" ? 10 : 5}px ${c}aa,inset 0 0 4px #000a"></span>`;
  }

  // ขวดแฟลสก์: คืน {svg, liquid(el setter)}
  function flaskSvg(kind, color, uid) {
    // ขวดสมมาตรซ้าย-ขวารอบแกน x=26: คอแคบ ไหล่โค้ง ตัวกลม ปากขวดมีขอบทอง จุกไม้ก๊อกอยู่กึ่งกลาง
    const path = "M20 10 H32 V21 C45 24 50 34 50 46 C50 59 40 68 26 68 C12 68 2 59 2 46 C2 34 7 24 20 21 Z";
    return `<svg viewBox="0 0 52 70" width="52" height="70" preserveAspectRatio="xMidYMid meet"><defs><clipPath id="fc-${uid}"><path d="${path}"/></clipPath>
      <linearGradient id="fl-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></linearGradient>
      <linearGradient id="fg-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2a0"/><stop offset="1" stop-color="#8a6a2f"/></linearGradient></defs>
      <path d="${path}" fill="#0c0907"/>
      <g clip-path="url(#fc-${uid})"><rect class="liq" x="0" y="70" width="52" height="70" fill="url(#fl-${uid})"/><rect class="wave" x="0" y="70" width="52" height="2" fill="#fff" opacity=".35"/></g>
      <ellipse cx="26" cy="34" rx="15" ry="5" fill="#fff" opacity=".1"/>
      <path d="M8 46 C8 40 11 35 15 32 M44 46 C44 40 41 35 37 32" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.6" stroke-linecap="round"/>
      <path d="${path}" fill="none" stroke="#e8c874" stroke-width="2.2"/>
      <rect x="17" y="8" width="18" height="5" rx="2" fill="url(#fg-${uid})" stroke="#1a1208"/>
      <rect x="20" y="1" width="12" height="8" rx="2" fill="#8b5e34" stroke="#1a1208"/><rect x="22" y="3" width="8" height="1.6" rx=".8" fill="#fff" opacity=".18"/></svg>`;
  }
  root.RpgArt = { DEFS, icon, slotIcon, stoneIcon, STONE_COL, flaskSvg };
})(window);
