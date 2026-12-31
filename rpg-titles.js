// rpg-titles.js — ฉายา 30 อัน (docs/rpg-story.md หัวข้อ 5): เงื่อนไข ของขวัญ และหน้าต่างเลือกสวม (โครงหน้าต่างอยู่ใน rpg-window.js)
// เซฟ: char.titles = รหัสที่ได้แล้ว · char.title = ที่สวม · char.counts = { chest, camp, night } · ชื่อและเงื่อนไขเป็นข้อความอยู่ใน rpg-content.js (title)
// รหัสและของขวัญห้ามเปลี่ยน (อยู่ในเซฟของผู้เล่นแล้ว) · ชื่อเป็น { th, en } เปลี่ยนได้ · ฉายาไม่มีผลกับค่าพลัง
(function (root) {
  "use strict";
  const node = typeof require === "function";
  const S = node ? require("./rpg-story.js") : root.RpgStory, C = node ? require("./rpg-content.js") : root.RpgContent;
  const n = (v) => (typeof v === "number" && v > 0 ? v : 0), obj = (v) => (v && typeof v === "object" ? v : {});
  const num = (k) => (c) => n(c[k]), boss = (k) => (c) => n(obj(c.zoneBossKills)[k]), tally = (k) => (c) => n(obj(c.counts)[k]);
  const scroll = (c) => n(obj(obj(c.gear).scrolls).best), yes = (f) => (c) => (f(c) ? 1 : 0);
  const relic = (c) => { const g = obj(c.gear); return [...Object.values(obj(g.eq)), ...(Array.isArray(g.inv) ? g.inv : [])].filter((it) => it && it.rarity === "unique").length; };
  const WARDENS = ["pret", "kumbhan", "hera", "swamp", "badlands", "volcano", "frost", "wastes", "abyss"];
  const WAYMARKS = ["wp_swamp", "wp_badlands", "wp_volcano", "wp_frost", "wp_wastes", "wp_abyss", "wp_deep", "wp_dune", "wp_fen"]; // ต้องตรงกับ WAYPOINTS ใน rpg-main.js (เทสต์ตรวจ)
  const later = null; // เกมยังนับไม่ได้ (องก์ 2–3 และบอสประจำสัปดาห์)
  const gold = (g) => ({ gold: g }), stone = (id, k) => ({ stone: id, n: k });
  // [รหัส, กลุ่ม, ต้องครบ, ตัวนับ, ของขวัญ] เรียงตามเอกสาร
  const LIST = [
    ["core_sealer", "story", 1, yes((c) => S.ending(c.story) === "seal"), null],
    ["core_bearer", "story", 1, yes((c) => S.ending(c.story) === "use"), null],
    ["kinnari_friend", "story", 1, later, null],
    ["keep_witness", "story", 1, later, gold(200)],
    ["three_lands", "story", 1, yes((c) => obj(obj(c.story).flags).arc2_done), null],
    ["name_keeper", "story", 1, later, gold(200)],
    ["open_hands", "story", 1, later, stone("awaken", 3)],
    ["voice_returned", "story", 1, later, stone("awaken", 3)],
    ["chieftain_rival", "warden", 10, boss("kumbhan"), gold(150)],
    ["mire_strider", "warden", 10, boss("swamp"), gold(200)],
    ["cliffbreaker", "warden", 10, boss("badlands"), gold(200)],
    ["emberproof", "warden", 10, boss("volcano"), gold(200)],
    ["wardens_rest", "warden", 9, (c) => WARDENS.filter((k) => boss(k)(c) >= 1).length, stone("fill", 2)],
    ["throne_visitor", "warden", 10, num("questBossKills"), gold(300)],
    ["echo_listener", "warden", 4, later, stone("strip", 1)],
    ["waymark_runner", "explore", 9, (c) => WAYMARKS.filter((k) => obj(c.waypoints)[k]).length, gold(200)],
    ["below_mountain", "explore", 1, yes((c) => n(c.caveBest) >= 2), null],
    ["lid_lifter", "explore", 30, tally("chest"), gold(200)],
    ["campfire_killer", "explore", 12, tally("camp"), stone("fill", 1)],
    ["night_walker", "explore", 200, tally("night"), gold(200)],
    ["shard_pocket", "collect", 100, num("crystalTotal"), gold(200)],
    ["dust_reader", "collect", 60, num("soulTotal"), gold(200)],
    ["heavy_bag", "collect", 500, num("matTotal"), gold(200)],
    ["hammer_friend", "collect", 5, num("upgBest"), stone("awaken", 2)],
    ["relic_bearer", "collect", 1, relic, null],
    ["steady_hand", "trial", 140, num("rangeBest"), gold(150)],
    ["dry_flask", "trial", 1, yes((c) => { const s = obj(obj(c.gear).school); return s.open || s.pick; }), gold(200)],
    ["memory_walker", "trial", 3, scroll, stone("fill", 1)],
    ["older_forest", "trial", 7, scroll, stone("strip", 1)],
    ["second_footprint", "trial", 10, scroll, stone("embed", 1)],
  ].map(([id, group, need, count, gift]) => ({ id, group, need, gift, open: !!count, progress: (c) => (count ? Math.min(count(c), need) : 0), done: (c) => !!count && count(c) >= need }));
  const known = (id) => LIST.some((t) => t.id === id);

  const owned = (c) => (Array.isArray(c.titles) ? c.titles : []); // รหัสที่โค้ดรุ่นนี้ไม่รู้จักต้องคงไว้ (เซฟจากรุ่นใหม่กว่า)
  const worn = (c) => (owned(c).includes(c.title) && known(c.title) ? c.title : null);
  const name = (id) => (id ? C.label(C.DATA.title[id].name) : "");
  // แจกฉายาที่ทำถึงแล้ว · give(gift) → false = ให้ของไม่สำเร็จ ฉายานั้นยังไม่ถูกบันทึก ลองใหม่รอบหน้า
  function award(c, give) {
    const got = LIST.filter((t) => !owned(c).includes(t.id) && t.done(c) && (!t.gift || give(t.gift) !== false)).map((t) => t.id);
    return { got, titles: got.length ? [...owned(c), ...got] : owned(c) };
  }
  // บวกตัวนับ 1 ตัว → counts ก้อนใหม่ (ตัวนับอื่นคงเดิม)
  const bump = (c, k) => ({ ...obj(c.counts), [k]: tally(k)(c) + 1 });

  // ----- หน้าต่างฉายา · host: { char(), wear(id|null), onToggle(open) } -----
  function giftText(g) { return !g ? "" : g.gold ? root.RpgText.T("tl.gold", { n: g.gold }) : `${C.label(C.DATA.stone[g.stone].name)} ×${g.n}`; }
  function create(host) {
    const RT = root.RpgText.T, W = root.RpgWin, el = W.el;
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
    .tl-win .hw-sec{margin:12px 0 6px}.tl-win .hw-sec:first-child{margin-top:0}
    .tl-win .hw-row .g{font-size:15px}.tl-win .hw-row small{font-size:13px}
    .tl-win .off{opacity:.62}.tl-win .off>.i{color:#7d6a55}.tl-win .on .g{color:#ffd98a}` }));
    function draw(body, side) {
      const c = host.char(), have = owned(c), at = worn(c); let group = null, box = null;
      side.textContent = `${LIST.filter((t) => have.includes(t.id)).length}/${LIST.length}`;
      LIST.forEach((t) => {
        if (t.group !== group) { group = t.group; box = el("div", "hw-list"); body.append(el("h2", "hw-sec", RT("tl." + group)), box); }
        const got = have.includes(t.id), on = at === t.id, sub = [C.label(C.DATA.title[t.id].how), giftText(t.gift)].filter(Boolean).join(" · ");
        const r = W.row("div", root.RpgSkin.svg("medal"), name(t.id), sub, !got && t.open && t.need > 1 ? `${t.progress(c)}/${t.need}` : null);
        r.dataset.id = t.id; r.classList.add(got ? "got" : "off"); r.classList.toggle("on", on);
        if (got) r.append(W.btn(RT(on ? "tl.off" : "tl.wear"), () => { host.wear(on ? null : t.id); ui.render(); }, { k: "t:" + t.id }));
        box.append(r);
      });
    }
    const ui = W.create({ id: "titles-root", cls: "tl-win narrow", title: RT("tl.title"), draw, onToggle: host.onToggle });
    return { toggle: ui.toggle, isOpen: ui.isOpen, render: ui.render };
  }

  const api = { LIST, WAYMARKS, owned, worn, name, award, bump, giftText, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgTitles = api;
})(typeof window !== "undefined" ? window : globalThis);
