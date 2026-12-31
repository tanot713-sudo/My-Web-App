// คลังเก็บของประจำเมือง (rpg-vault.js): ช่องฟรี ค่าเช่า สัญญา และการย้ายของ — ของและทองต้องไม่หายไม่งอกในทุกทาง
const assert = require("assert"), fs = require("fs"), path = require("path");
const V = require("../rpg-vault.js"), P = require("../rpg-core.js"), S = require("../rpg-save.js");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const DAY = 86400000, T0 = 1.8e12, C = V.RENT, read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const items = (k) => Array.from({ length: k }, () => P.makeItem("sword", 5, "normal"));
const gear = (inv, vault) => ({ inv: items(inv), eq: {}, ...(vault && { vault }) });
const full = (days) => Array.from({ length: C.steps }, (_, i) => V.stepPrice(i, days)).reduce((a, b) => a + b, 0);

t("ตัวเลขที่เจ้าของสั่ง: ฟรี 20 ช่องต่อเมือง เช่าครั้งละ 10 ช่อง 7 วัน", () => {
  assert.deepStrictEqual([C.free, C.step, C.days], [20, 10, 7]);
  assert.deepStrictEqual(V.view(gear(0), "village", T0), { used: 0, cap: 20, extra: 0, until: 0, active: false, left: 0 });
});
t("แต่ละเมืองแยกกัน", () => {
  const g = gear(2); assert(V.put(g, "village", g.inv[0], T0).ok); assert(V.put(g, "b", g.inv[0], T0).ok);
  assert.deepStrictEqual([V.view(g, "village", T0).used, V.view(g, "b", T0).used, g.inv.length], [1, 1, 0]);
  assert.strictEqual(V.rent(g, "village", 1e6, T0).ok, true);
  assert.deepStrictEqual([V.view(g, "village", T0).cap, V.view(g, "b", T0).cap], [30, 20]);
});
t("ฝาก-ถอนเป็นชิ้นเดิมทุกฟิลด์ · กดซ้ำกับชิ้นที่ย้ายไปแล้วไม่งอก", () => {
  const g = gear(1), it = g.inv[0]; it.yant = "ye_fire:0"; it.keep = true; it.upg = 3; const was = JSON.stringify(it);
  assert(V.put(g, "village", it, T0).ok); assert.deepStrictEqual(V.put(g, "village", it, T0), { ok: false, why: "gone" });
  assert.strictEqual(JSON.stringify(g.vault.village.items), "[" + was + "]"); assert.strictEqual(g.inv.length, 0);
  assert(V.take(g, "village", it, P.BAG_SIZE).ok); assert.deepStrictEqual(V.take(g, "village", it, P.BAG_SIZE), { ok: false, why: "gone" });
  assert.strictEqual(JSON.stringify(g.inv), "[" + was + "]"); assert.strictEqual(g.vault.village.items.length, 0);
});
t("รหัสของซ้ำกัน: ย้ายเฉพาะชิ้นที่กด", () => {
  const g = gear(3); g.inv.forEach((x, i) => { x.id = "same"; x.ilvl = i + 1; });
  assert(V.put(g, "village", g.inv[1], T0).ok);
  assert.deepStrictEqual([g.inv.map((x) => x.ilvl), g.vault.village.items.map((x) => x.ilvl)], [[1, 3], [2]]);
});
t("คลังเต็มหรือกระเป๋าเต็ม: ของอยู่ที่เดิม", () => {
  const g = gear(P.BAG_SIZE); for (let i = 0; i < 20; i++) assert(V.put(g, "village", g.inv[0], T0).ok);
  const was = JSON.stringify(g); assert.deepStrictEqual(V.put(g, "village", g.inv[0], T0), { ok: false, why: "full" }); assert.strictEqual(JSON.stringify(g), was);
  g.inv.push(...items(20)); const now = JSON.stringify(g);
  assert.deepStrictEqual(V.take(g, "village", g.vault.village.items[0], P.BAG_SIZE), { ok: false, why: "bag" }); assert.strictEqual(JSON.stringify(g), now);
});
t("เช่า: ราคาไล่ขึ้นตามช่อง มีเพดาน ทองไม่พอไม่เปลี่ยนอะไร", () => {
  const g = gear(0); let gold = full(C.days);
  assert.deepStrictEqual(V.rent(g, "village", V.stepPrice(0, C.days) - 1, T0), { ok: false, why: "gold" }); assert.strictEqual(V.view(g, "village", T0).extra, 0);
  let last = 0;
  for (let i = 1; i <= C.steps; i++) { const r = V.rent(g, "village", gold, T0); assert(r.ok && r.cost > last); last = r.cost; gold -= r.cost; assert.strictEqual(V.view(g, "village", T0).cap, 20 + i * 10); }
  assert.strictEqual(gold, 0); assert.strictEqual(V.renewPrice(g, "village"), full(C.days));
  assert.deepStrictEqual(V.rent(g, "village", 1e9, T0), { ok: false, why: "max" });
});
t("เพิ่มช่องกลางสัญญา: จ่ายตามวันที่เหลือ วันหมดไม่เลื่อน", () => {
  const g = gear(0); V.rent(g, "village", 1e6, T0); const until = V.view(g, "village", T0).until;
  assert.strictEqual(until, T0 + 7 * DAY);
  const r = V.rent(g, "village", 1e6, T0 + 5 * DAY); assert.strictEqual(r.cost, V.stepPrice(1, 2)); assert(r.cost < V.stepPrice(1, 7));
  assert.strictEqual(V.view(g, "village", T0).until, until);
});
t("ต่ออายุเอง: บวก 7 วันต่อจากวันหมด · เหลือเกิน 7 วันต่อซ้ำไม่ได้ = กดรัวไม่จ่ายซ้ำ", () => {
  const g = gear(0); V.rent(g, "village", 1e6, T0); const at = T0 + 4 * DAY;
  assert.deepStrictEqual(V.renew(g, "village", 0, at), { ok: false, why: "gold" });
  assert.deepStrictEqual(V.renew(g, "village", 1e6, at), { ok: true, cost: V.stepPrice(0, 7) });
  assert.strictEqual(V.view(g, "village", at).until, T0 + 14 * DAY);
  assert.deepStrictEqual(V.renew(g, "village", 1e6, at), { ok: false, why: "early" });
  assert.deepStrictEqual(V.renew(gear(0), "village", 1e6, T0), { ok: false, why: "none" });
});
t("หมดสัญญา: ของครบ ถอนได้ทุกชิ้นฟรี ฝากเกิน 20 ไม่ได้จนเช่าใหม่ ไม่มีหนี้", () => {
  const g = gear(35); V.rent(g, "village", 1e6, T0); V.rent(g, "village", 1e6, T0);
  while (g.inv.length) assert(V.put(g, "village", g.inv[0], T0).ok);
  const late = T0 + 400 * DAY, was = JSON.stringify(g.vault);
  const v = V.view(g, "village", late); assert.deepStrictEqual([v.used, v.cap, v.active, v.extra], [35, 20, false, 20]);
  g.inv = items(1); assert.deepStrictEqual(V.put(g, "village", g.inv[0], late), { ok: false, why: "full" });
  assert.strictEqual(JSON.stringify(g.vault), was, "ดูหรือฝากไม่ได้ต้องไม่แก้สัญญา");
  assert.strictEqual(V.renewPrice(g, "village"), V.stepPrice(0, 7) + V.stepPrice(1, 7), "หายไปนานจ่ายเท่ารอบเดียว");
  const again = JSON.parse(JSON.stringify(g)); assert(V.renew(again, "village", 1e6, late).ok); assert.deepStrictEqual([V.view(again, "village", late).cap, V.view(again, "village", late).until], [40, late + 7 * DAY]);
  const small = JSON.parse(JSON.stringify(g)); assert.strictEqual(V.rent(small, "village", 1e6, late).cost, V.stepPrice(0, 7)); assert.strictEqual(V.view(small, "village", late).cap, 30);
  g.inv = []; while (g.vault.village.items.length) assert(V.take(g, "village", g.vault.village.items[0], P.BAG_SIZE).ok); assert.strictEqual(g.inv.length, 35);
});
t("นาฬิกาถอยหลังหรือกระโดดไปข้างหน้าชั่วคราว: ของกับวันที่จ่ายแล้วไม่หาย", () => {
  const g = gear(3); V.rent(g, "village", 1e6, T0); V.put(g, "village", g.inv[0], T0); const was = JSON.stringify(g);
  const back = V.view(g, "village", T0 - 90 * DAY); assert.deepStrictEqual([back.active, back.left], [true, 7 * DAY]);
  assert.strictEqual(V.view(g, "village", T0 + 90 * DAY).active, false); assert.strictEqual(V.view(g, "village", T0 + DAY).active, true); assert.strictEqual(JSON.stringify(g), was);
  assert(V.renew(g, "village", 1e6, T0 - 90 * DAY).ok); assert.strictEqual(V.view(g, "village", T0).until, T0 + 14 * DAY);
});
t("clean: ไม่มีข้อมูล = คลังว่าง · ข้อมูลเพี้ยนไม่ล้ม · ของที่เกมรุ่นนี้ไม่รู้จักไม่ถูกทิ้งและถอนเข้ากระเป๋าไม่ได้", () => {
  for (const bad of [undefined, null, [], "x", 5]) assert.deepStrictEqual(V.clean(bad), {});
  const odd = { base: "from_future", rarity: "normal", x: 1 };
  const v = V.clean({ village: { items: [odd, null, 3, P.makeItem("sword", 1, "normal")], extra: 15.5, until: "x", at: -4, later: 1 }, zz: { items: "no", extra: 9999, until: 1e18, at: T0 }, q: 4 });
  assert.deepStrictEqual([v.village.items.length, v.village.extra, v.village.until, v.village.later], [2, 10, 0, 1]); assert.deepStrictEqual([v.zz.items, v.zz.extra, v.zz.until, v.q], [[], C.steps * 10, T0 + 14 * DAY, undefined]);
  const g = { inv: [], eq: {}, vault: v }; assert.deepStrictEqual(V.take(g, "village", odd, P.BAG_SIZE), { ok: false, why: "newer" }); assert.strictEqual(v.village.items.length, 2);
});
t("เซฟ: เขียน อ่าน ส่งออก นำเข้า และกู้คืน ได้คลังเท่าเดิม · เซฟเดิมไม่มีคลังยังเปิดได้", () => {
  const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; }, st = mem();
  const g = gear(5); V.rent(g, "village", 1e6, T0); V.put(g, "village", g.inv[0], T0); const want = JSON.stringify(g.vault);
  const doc = S.fromRuntime({ level: 7, gold: 321, xp: 9, gear: g, story: { flags: { story_on: true } } }, {});
  assert(S.write(st, doc).ok); const a = S.load(st).save; assert.strictEqual(JSON.stringify(a.gear.vault), want);
  const im = S.parseImport(S.exportText(a)); assert(im.ok); assert.strictEqual(im.summary.items, 5, "สรุปก่อนนำเข้านับของในคลังด้วย");
  const other = mem(); S.write(other, S.fromRuntime({ level: 1, gold: 1, gear: gear(1) }, {})); assert(S.applyImport(other, im.save).ok); assert.strictEqual(JSON.stringify(S.load(other).save.gear.vault), want);
  assert(S.applyImport(st, S.fromRuntime({ level: 2, gold: 2, gear: gear(1) }, {})).ok); assert.strictEqual(S.load(st).save.gear.vault, undefined);
  assert(S.restoreBackup(st, 0).ok); const back = S.load(st).save; assert.deepStrictEqual([JSON.stringify(back.gear.vault), back.char.gold, back.char.xp, back.story.flags.story_on], [want, 321, 9, true]);
});
t("คลังเต็มทุกเมืองของแผน 11 เมือง ยังอยู่ในเพดานขนาดเซฟ", () => {
  const vault = {}; for (let c = 0; c < 11; c++) vault["city" + c] = { items: Array.from({ length: 20 + C.steps * 10 }, () => P.rollAffixes(P.makeItem("body_ar", 60, "rare"), 6)), extra: C.steps * 10, until: T0, at: T0 };
  assert(JSON.stringify({ vault, inv: Array.from({ length: 40 }, () => P.rollAffixes(P.makeItem("body_ar", 60, "rare"), 6)) }).length < S.MAX_BYTES / 2);
});
t("ไฟล์อยู่ในรายการโหลดของเกมและของออฟไลน์", () => {
  const list = read("rpg-start.js"); assert(list.indexOf('"rpg-vault.js"') > list.indexOf('"rpg-ui.js"') && list.indexOf('"rpg-vault.js"') < list.indexOf('"rpg-main.js"')); assert(read("sw.js").includes("'./rpg-vault.js'"));
});
console.log(n + " tests passed");
