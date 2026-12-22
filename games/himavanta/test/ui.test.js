const { chromium } = require("playwright"); const path = require("path"); const assert = require("assert");
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1000, height: 700 } });
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await pg.goto("file://" + path.resolve(__dirname, "ui-stub.html"));
  await pg.keyboard.press("KeyI"); assert(await pg.locator(".rpg-win.open").count() === 1, "I opens");
  // dbl-click sword -> equipped
  await pg.locator(".rpg-cell").nth(0).dblclick(); assert(await pg.evaluate(() => !!gear.eq.weapon), "equip weapon");
  // หินปลุกกับอาวุธที่สวมอยู่
  await pg.locator(".rpg-stone").nth(0).click(); await pg.locator(".rpg-slot", { hasText: "อาวุธ" }).click();
  assert(await pg.evaluate(() => gear.eq.weapon.rarity) === "magic", "awaken on equipped");
  // หินปลุกอีกก้อนกับของธรรมดาในกระเป๋า
  const idx = await pg.evaluate(() => gear.inv.findIndex((i) => i && i.rarity === "normal"));
  // หินยังถูกเลือกอยู่หลังใช้กับอาวุธ: คลิกไอเทมในกระเป๋าต่อได้เลย
  await pg.locator(".rpg-cell").nth(idx).click();
  assert(await pg.evaluate((i) => gear.inv[i].rarity, idx) === "magic", "awaken on bag item");
  // หินที่ใช้ไม่ได้กับไอเทมนี้ (เวทแล้ว) ต้องเตือนและไม่เสียหิน
  const before = await pg.evaluate(() => gear.stones.awaken);
  await pg.locator(".rpg-cell").nth(idx).click();
  assert(await pg.evaluate(() => gear.stones.awaken) === before, "no spend on invalid"); assert((await pg.evaluate(() => toasts)).some((t) => t.includes("⚠️")));
  await pg.keyboard.press("Escape"); // cancel stone
  // ring goes to ring1 then ring2
  for (let k = 0; k < 2; k++) { const ri = await pg.evaluate(() => gear.inv.findIndex((i) => i.slot === "ring")); await pg.locator(".rpg-cell").nth(ri).dblclick(); }
  assert(await pg.evaluate(() => gear.eq.ring1 && gear.eq.ring2), "two rings");
  // sell normal item
  const g0 = await pg.evaluate(() => getGold()); const ni = await pg.evaluate(() => gear.inv.findIndex((i) => i && i.rarity === "normal"));
  await pg.locator(".rpg-cell").nth(ni).click(); await pg.locator("button", { hasText: "ขาย" }).click(); assert(await pg.evaluate(() => getGold()) > g0, "sold");
  // HUD present and stats panel has resist rows
  assert((await pg.locator(".rpg-stats").innerText()).includes("ต้านไฟ"));
  await pg.screenshot({ path: path.join(require("os").tmpdir(), "himavanta-ui.png") });
  await pg.keyboard.press("Escape"); assert(await pg.locator(".rpg-win.open").count() === 0, "esc closes");
  await pg.setViewportSize({ width: 380, height: 700 }); await pg.keyboard.press("KeyI"); await pg.screenshot({ path: path.join(require("os").tmpdir(), "himavanta-ui-mobile.png") });
  assert(!errs.length, errs.join("|"));
  await b.close(); console.log("ui tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
