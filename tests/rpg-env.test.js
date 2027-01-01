const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
require("../rpg-sprites.js");
const S = globalThis.RpgSprites, ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "assets/rpg/env");
const size = (f) => fs.statSync(path.join(DIR, f)).size;

test("ชุดภาพฉากทุกไบโอม: แผ่นครบ จุดโคนครบ ไม่เกินเพดานขนาด", () => {
  for (const set of Object.keys(S.ENV)) {
    const j = JSON.parse(fs.readFileSync(path.join(DIR, set + ".json"), "utf8")), { w, h } = j.meta.size;
    assert.equal(j.px, 64, set);
    for (const n of Object.keys(j.frames)) {
      const o = j.origin[n], f = j.frames[n].frame;
      assert.ok(o && o.every(Number.isFinite), n);
      assert.ok(f.x + f.w <= w && f.y + f.h <= h, n);
      if (n.endsWith("_s")) assert.ok(j.frames[n.slice(0, -2)] && j.half.includes(n), n);
    }
    assert.ok(w * h * 4 <= 16 * 1048576, set + " ใหญ่เกิน 16 MB ในหน่วยความจำ");
    assert.ok(size(set + ".webp") + Object.keys(S.ENV[set]).reduce((s, k) => s + size(`${set}_${k}.webp`), 0) <= 1048576, set + " เกิน 1 MB");
  }
});
test("ชื่อชิ้นที่เกมเรียกมีอยู่ในแผ่น", () => {
  const src = fs.readFileSync(path.join(ROOT, "rpg-main.js"), "utf8"), { frames } = JSON.parse(fs.readFileSync(path.join(DIR, "start.json"), "utf8"));
  const called = [...src.matchAll(/(?:put\(|(?:this|sc), "start", )"([a-z_0-9]+)"/g)].map((m) => m[1]);
  const placed = [...src.matchAll(/placeBuilding\.call\(this, "([a-z0-9]+)"/g)].map((m) => m[1].replace(/^(watchtower)\d$/, "$1"));
  const TOWN = JSON.parse(fs.readFileSync(path.join(DIR, "town.json"), "utf8")).frames, village = [...src.split("placeBuilding.call(this, ...b)")[0].slice(-1400).matchAll(/\["([a-z0-9]+)", [\d.]+, [\d.]+, [\d.]+\]/g)].map((m) => m[1]);
  for (const n of village) assert.ok(frames[n] || TOWN[n], n);
  const names = [...called, ...placed, "tree_small", "tree_medium", "tree_large", "tree_round", "tree_dead", "flower_a", "flower_b", "flower_c", "grass_a", "grass_b", "rock_a", "rock_c", "bush_a", "bush_b", "mtn_a", "mtn_b", "mtn_c", "mtn_dry"];
  assert.ok(placed.length + village.length >= 16);
  const near = { snow: ["pine_a", "pine_b", "snow_rock", "snow_grass", "mtn_snow"], desert: ["cactus_a", "cactus_b", "cactus_c", "sand_rock", "dry_grass"], swamp: ["reed_a", "reed_b", "lily", "swamp_log"],
    badlands: ["hoodoo", "adenium_a", "adenium_b", "thorn", "red_rock", "red_grass", "mtn_red_a", "mtn_red_b"], volcano: ["basalt_a", "ember_rock", "burnt_tree", "ash_rock", "fire_lily", "mtn_fire_a", "mtn_fire_b"],
    sea: ["coral_branch", "coral_fan", "coral_brain", "coral_tube", "kelp_a", "kelp_b", "reef_rock", "clam", "pillar"],
    way: ["torch", "torch_s", "flame", ...["start", "desert", "snow", "badlands", "swamp", "volcano", "wastes", "abyss"].map((b) => "crystal_" + b)],
    town: ["shop_stall", "quest_board", "map_shrine", "cave_mouth", "war_banner", "spirit_house", "lantern", "jars", "chest", "chest_open",
      "sala", "house2", "granary", "well", "chedi", "garden", "cart", "workshop", "kiln", "plot", "pier", "drying_rack", "fence_x", "fence_y", "gate_x", "gate_y"].flatMap((n) => [n, n + "_s"]) };
  for (const [set, list] of Object.entries(near)) { const f = JSON.parse(fs.readFileSync(path.join(DIR, set + ".json"), "utf8")).frames; for (const n of list) assert.ok(f[n], set + "/" + n); }
  for (const n of names) if (![near.swamp, near.badlands, near.volcano].some((l) => l.includes(n))) assert.ok(frames[n], n);
});
