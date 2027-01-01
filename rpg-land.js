/* rpg-land.js — ผังที่ดินใหม่ของ Himavanta (แผนสิบเมือง ด่าน TM): โลก 160×120 ต่อออกตะวันออกและใต้เป็น 220×170
   ไฟล์นี้มีแต่ข้อมูลกับเรขาคณิต ไม่แตะ DOM/Phaser · ช่องเดิม (x < 160 และ y < 120) ทุกฟังก์ชันตอบ "ไม่มีอะไร" เสมอ
   หน่วย = ช่องกริด · ตารางเมืองมาจาก docs/rpg-ten-cities.md หัวข้อ 1 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.RpgLand = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const W = 220, H = 170, OLD_W = 160, OLD_H = 120;
  const isNew = (x, y) => x >= OLD_W || y >= OLD_H;
  const h2 = (x, y, s) => { const q = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); };
  const wave = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return h2(i, 0, s) * (1 - u) + h2(i + 1, 0, s) * u; }; // นอยส์เส้นเดียว 0–1
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- เขตใหม่: ยืมพื้น ต้นไม้ อากาศ เสียงของ bio ส่วนชื่อ มอน และความแรงเป็นของตัวเอง · mons = [ชนิด, น้ำหนัก] · box = กรอบสุ่มจุดเกิด ----
  const ZONES = {
    plain: { bio: "start", icon: "🌾", box: [1, 121, 34, 165], mons: [["kumbhan", 0.5], ["naga", 0.3], ["hera", 0.2]] },
    coast: { bio: "swamp", icon: "🌊", box: [32, 121, 95, 166], mons: [["naga", 0.6], ["pret", 0.4]] },
    lavafield: { bio: "volcano", icon: "🔥", box: [82, 121, 152, 165], mons: [["kochasi", 0.5], ["hera", 0.5]] },
    crag: { bio: "badlands", icon: "⛰️", box: [161, 52, 218, 125], mons: [["kumbhan", 0.6], ["hera", 0.4]] },
    dawn: { bio: "frost", icon: "✨", box: [161, 2, 218, 61], mons: [["naga", 0.6], ["kumbhan", 0.4]] },
  };
  const PER_ZONE = 16; // มอนเดินป่าต่อเขต
  // กรอบสี่เหลี่ยมขอบหยัก · ไบโอมเดิมล้นข้ามขอบแผนที่เดิมอย่างน้อย 2.6 ช่อง (การไล่สีของช่องเดิมมองไกล 2 ช่อง ภาพเดิมจึงไม่เปลี่ยน)
  function zoneAt(x, y) {
    if (!isNew(x, y)) return null;
    const ex = x - OLD_W, ey = y - OLD_H, along = ex > ey ? y : x + 300;
    if (Math.max(ex, ey) < 2.6 + 3.4 * wave(along * 0.21, 11) + (h2(Math.round(x), Math.round(y), 12) - 0.5) * 0.6) return null;
    const j = (t, s, a) => (wave(t * 0.16, s) - 0.5) * a + (wave(t * 0.55, s + 1) - 0.5) * a * 0.35;
    if (y < OLD_H && x >= OLD_W) return y < 56 + j(x, 13, 7) ? "dawn" : "crag";
    if (pitDist(x, y) < 3) return "coast"; // อาณาเขตใต้ทะเลทั้งผืน
    const sea = sstep(134, 144, y); // อ่าวกว้างกว่าหาดด้านบน
    return x < 38 - 5 * sea + j(y, 15, 8) ? "plain" : x < 88 + 18 * sea + j(y, 17, 8) ? "coast" : x < 153 + j(y, 19, 8) ? "lavafield" : "crag";
  }

  // ---- จุดเมือง ถ้ำ ปราสาท (เมือง 18×17 ช่อง · เมืองบาดาลใหญ่กว่าตามที่เจ้าของสั่ง) · gate = จุดหน้าทางเข้า ----
  const UN = 24; // จุดต่อช่องของตารางขอบ (หน้าผา Sila กับเมืองบาดาล)
  const CITY_W = 18, CITY_H = 17;
  const CITIES = [
    { id: "dinthong", zone: "plain", city: [18, 146], cave: [3, 134], castle: [33, 132] },
    { id: "samutwari", zone: "coast", city: [65, 149], size: [27, 25], cave: [42, 153], castle: [99, 160] },
    { id: "akkhi", zone: "lavafield", city: [118, 146], cave: [103, 134], castle: [133, 158] },
    { id: "sila", zone: "crag", city: [192, 92], cave: [209, 110], castle: [179, 79] },
    { id: "rangsi", zone: "dawn", city: [192, 28], cave: [177, 16], castle: [207, 40] },
  ];
  const boxDist = (x, y, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
  CITIES.forEach((c) => { const [w, h] = c.size || [CITY_W, CITY_H]; c.box = [c.city[0] - w / 2, c.city[1] - h / 2, c.city[0] + w / 2, c.city[1] + h / 2]; });
  // ระยะถึงกรอบเมือง/ถ้ำ/ปราสาทที่ใกล้สุด (0 = อยู่ข้างใน) ใช้กันแอ่ง ก้อนหินยักษ์ และภูเขา
  function keepDist(x, y) {
    let d = 99;
    for (const c of CITIES) d = Math.min(d, boxDist(x, y, c.box), Math.max(0, Math.hypot(x - c.cave[0], y - c.cave[1]) - 2.5), Math.max(0, Math.hypot(x - c.castle[0], y - c.castle[1]) - 3.5));
    return d;
  }

  const inCity = (x, y) => isNew(x, y) && keepDist(x, y) < 0.5; // เว้นว่างไว้ให้ตัวเมืองและปากถ้ำ/ปราสาท

  const WAYPOINTS = [
    { id: "wp_plain", zone: "plain", x: 21.5, y: 134.5 }, { id: "wp_coast", zone: "coast", x: 66, y: 127.5 }, { id: "wp_lavafield", zone: "lavafield", x: 121.5, y: 134.5 },
    { id: "wp_crag", zone: "crag", x: 209, y: 104.5 }, { id: "wp_dawn", zone: "dawn", x: 195.5, y: 40 },
  ];
  const NESTS = [
    ["kumbhan", 9, 127], ["naga", 48, 158], ["naga", 52, 125], ["pret", 78, 125.5], ["kochasi", 109, 127.5], ["hera", 141, 141],
    ["kumbhan", 170, 104], ["hera", 169, 66], ["naga", 171, 33], ["kumbhan", 212, 14],
    ["pret", 89, 147], // ป่าปะการัง
  ];

  // ---- ทางเดินกับสันเขาของที่ดินใหม่ (ต่อท้ายชุดเดิม ใช้กับช่องใหม่เท่านั้น) ----
  const TRAILS = [
    [[20, 125], [18, 131], [18, 138]], [[18, 133.5], [10, 134], [4, 134.3]], [[18, 131], [26, 131], [33, 132.6]],
    [[33, 132.6], [42, 128], [62, 127], [65, 131]], [[62, 127], [60, 122]],
    [[62, 127], [84, 127], [103, 132.6], [118, 133], [118, 138]], [[118, 133], [117, 123]], [[127, 149], [131, 154], [133, 157]],
    [[118, 133], [140, 130], [158, 123.5], [176, 118], [196, 113], [206, 106]],
    [[209.4, 109.4], [206, 106], [205.6, 101], [200, 95.4], [192, 92], [185, 85], [179.4, 79.6]],
    [[206, 106], [213, 92], [212, 72], [198, 60], [194, 46], [192, 36]], [[163.5, 60], [178, 64], [198, 62]],
    [[163.5, 24], [170, 22], [177.4, 17], [184, 16], [192, 20]], [[200, 35], [204, 39], [206.6, 40]],
  ];
  const RANGES = [
    [[160, 43], [172, 50], [184, 56], [198, 57], [210, 54], [219.5, 53]], [[160, 94], [166, 97]], [[96, 120], [97, 125]],
    [[179, 99], [179, 89], [171, 84], [170.5, 77], [174, 71], [182, 70.5], [188, 77], [196, 79], [204, 78.5]],
  ];

  // ---- ทะเลใต้: เส้นชายฝั่ง y ตาม x (ใต้เส้น = น้ำ) ท่าไม้ และเมืองบาดาล ----
  const COAST = [[-5, 166], [27, 166], [31, 160], [33.5, 149], [37, 141], [45, 139], [49, 136.5], [55, 133], [62, 132], [74, 132], [82, 134], [90, 136], [97, 139], [102, 146], [106, 153], [108.5, 162], [111, 166], [225, 166]];
  const DECKS = [[63.4, 130, 66.6, 137]], BEACH = 2.3;
  const slope = (i) => { i = Math.max(0, Math.min(COAST.length - 2, i)); return (COAST[i + 1][1] - COAST[i][1]) / (COAST[i + 1][0] - COAST[i][0]); };
  function shoreY(x) {
    let i = 0; while (i + 2 < COAST.length && COAST[i + 1][0] < x) i++;
    const [ax, ay] = COAST[i], [bx, by] = COAST[i + 1], t = (x - ax) / (bx - ax);
    // ความชันไล่จากช่วงข้างเคียงใกล้จุดต่อ ไม่งั้นสีน้ำลึกตัดเป็นเส้นตรงออกจากหัวมุมอ่าว
    const k = slope(i), m = Math.min(4, (bx - ax) / 2), l = x - ax, e = bx - x;
    return { y: ay + (by - ay) * t + (wave(x * 0.3, 21) - 0.5) * 1.8, k: l < m ? k + (slope(i - 1) - k) * 0.5 * (1 - l / m) : e < m ? k + (slope(i + 1) - k) * 0.5 * (1 - e / m) : k };
  }
  // ระยะจากแนวน้ำ: บวก = ในทะเล ลบ = บนบก (ไม่นับสะพาน)
  function shoreDist(x, y) {
    if (y < 124) return -99;
    const s = shoreY(x); return (y - s.y) / Math.sqrt(1 + s.k * s.k);
  }
  const deckAt = (x, y) => y >= 130 && y <= 137 && DECKS.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
  // ใต้ขอบสะพานด้านหน้ากี่ช่อง (0 = ไม่ใช่) · p = ตำแหน่งตามขอบ ใช้ปักเสา
  const under = { s: 0, p: 0, east: false };
  function deckDrop(x, y) {
    under.s = 0; if (y < 130 || y > 140 || x < 60 || x > 70 || deckAt(x, y) || pitDist(x, y) < 0) return under;
    let best = 9;
    for (const b of DECKS) { const e = x - b[2], f = y - b[3], s = Math.max(e, f, 0); if (s > 0 && s < best && x - s >= b[0] && y - s >= b[1]) { best = s; under.s = s; under.east = e > f; under.p = e > f ? y - s : x - s; } }
    return under;
  }
  // เมืองบาดาล: พื้นทะเลที่น้ำแหวกออก มีกำแพงน้ำสูง WATER ช่องที่ขอบหลัง (วิธีเดียวกับหน้าผาของ Sila แต่ต่ำกว่าผิวน้ำ)
  // ลบ = อยู่ในหลุม · สี่โถงต่อกันเป็นผืนเดียว: ป่าสาหร่าย (ถ้ำ รัง) | ตัวเมือง | ป่าปะการัง (รัง) | ลานหน้าปราสาท
  const WATER = 4, PIT_BOX = [35, 134, 106, 168], STEPS = [-73.2, -69.8]; // บันไดลงจากท่าไม้: ช่วง x − y บนขอบเหนือ
  const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; }; // รวมสองโถงแบบมุมโค้ง
  function pitDist(x, y) {
    if (x < PIT_BOX[0] || x > PIT_BOX[2] || y < PIT_BOX[1] || y > PIT_BOX[3]) return 9;
    const qx = Math.abs(x - 65) - 7.5, qy = Math.abs(y - 149) - 6.5, hall = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 6 + sstep(141, 148, y) * (Math.sin(Math.atan2(y - 149, x - 65) * 3 + 1) * 0.5 + Math.sin(Math.atan2(y - 149, x - 65) * 7) * 0.25);
    const wob = (wave(x * 0.3, 31) + wave(y * 0.3, 32) - 1) * 1.6;
    const kelp = boxDist(x, y, [42, 149, 50, 157.5]) - 5.6 + wob, coral = boxDist(x, y, [83, 145.5, 92, 153]) - 5.4 + wob, keep = Math.hypot(x - 97, y - 159) - 7.4;
    const join = Math.min(boxDist(x, y, [50, 147, 54, 157]) - 1, boxDist(x, y, [76, 145, 82, 155]) - 1);
    return smin(smin(hall, join, 1.5), smin(smin(kelp, coral, 1.5), keep, 3), 1.5);
  }
  const PU0 = PIT_BOX[0] - PIT_BOX[3]; let pits = null; // ตารางจุดที่เส้นทแยงเข้าหลุม ต่อค่า x − y
  function pitTable() {
    pits = [];
    for (let i = 0; i <= (PIT_BOX[2] - PIT_BOX[1] - PU0) * UN; i++) {
      const u = PU0 + i / UN, row = [], on = (w) => pitDist((w + u) / 2, (w - u) / 2) < 0; let was = false;
      for (let w = PIT_BOX[0] + PIT_BOX[1]; w < PIT_BOX[2] + PIT_BOX[3]; w += 0.5) { const now = on(w); if (now && !was) { let a = w - 0.5, b = w; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (on(m)) b = m; else a = m; } row.push(b); } was = now; }
      pits.push(row);
    }
    return pits;
  }
  // ในหลุม: ห่างจากขอบหลังกี่ช่องตามแนวดิ่งของจอ (0 = ไม่ได้อยู่ในหลุม)
  function pitDrop(x, y) {
    if (pitDist(x, y) >= 0) return 0;
    const row = (pits || pitTable())[Math.round((x - y - PU0) * UN)], w = x + y; if (!row) return 0;
    for (let i = row.length - 1; i >= 0; i--) if (w >= row[i]) return Math.max(0.001, (w - row[i]) / 2);
    return 0.001;
  }
  const inSteps = (x, y) => x - y > STEPS[0] && x - y < STEPS[1] && y < 142;
  const waterWall = (x, y) => { const s = pitDrop(x, y); return s > 0 && s < WATER && !inSteps(x, y); };
  const seabedAt = (x, y) => pitDrop(x, y) >= WATER;
  const seaAt = (x, y) => shoreDist(x, y) > 0 && !deckAt(x, y) && pitDist(x, y) >= 0;
  const beachAt = (x, y) => { const d = shoreDist(x, y); return d <= 0 && d > -BEACH; };

  // ---- ลานเขา Sila: พื้นเกมแบน จึงทำให้ดูสูงด้วยหน้าผาใต้ขอบด้านหน้า (สูง CLIFF ช่องตามแนวดิ่งของจอ = ทิศ +x +y) ----
  const CLIFF = 3, STAIR = [102.6, 106.4]; // บันไดทางเดียว: ช่วง x − y บนขอบตะวันออก
  const SILA = [165, 65, 212, 112]; // นอกกรอบนี้ไม่ต้องคิด
  function platDist(x, y) { // 0 = บนลาน
    const t = Math.max(0, Math.min(1, ((x - 179) * 7 + (y - 79) * 7.5) / 105.25));
    return Math.max(0, Math.min(boxDist(x, y, [183, 83.5, 201, 100.5]), Math.hypot(x - 179, y - 79) - 4.6, Math.hypot(x - 179 - 7 * t, y - 79 - 7.5 * t) - 2.6));
  }
  const inSila = (x, y) => x > SILA[0] && x < SILA[2] && y > SILA[1] && y < SILA[3];
  // ลึกจากขอบลานกี่ช่อง (0 = ไม่ใช่หน้าผา) · max = มองเลยตีนผาลงไปได้ (ใช้ลงเงา)
  // ขอบลานต่อแนว x − y: ตารางจุดที่เส้นทแยงออกจากลาน (คิดครั้งเดียวตอนถูกถามครั้งแรก เพราะพื้นถามทุกจุดภาพ)
  const U0 = 60; let edges = null;
  function edgeTable() {
    edges = [];
    for (let i = 0; i <= 90 * UN; i++) {
      const u = U0 + i / UN, out = []; let was = false;
      for (let w = SILA[0] + SILA[1]; w < SILA[2] + SILA[3]; w += 0.1) { const on = platDist((w + u) / 2, (w - u) / 2) === 0; if (was && !on && ((w + u) / 2 > 200.9 || (w - u) / 2 > 100.4)) out.push(w - 0.05); was = on; } // ผาเฉพาะขอบหน้าของกรอบเมือง ที่เหลือเป็นแนวหิน
      edges.push(out);
    }
    return edges;
  }
  function dropAt(x, y, max) {
    if (!inSila(x, y)) return 0;
    const row = (edges || edgeTable())[Math.round((x - y - U0) * UN)], w = x + y; if (!row) return 0;
    for (let i = row.length - 1; i >= 0; i--) { const s = (w - row[i]) / 2; if (s >= 0) return s <= (max || CLIFF) && platDist(x, y) > 0 ? Math.max(s, 0.001) : 0; }
    return 0;
  }
  // ผาหันทางไหน: 1 = หันลงซ้าย (รับแสง) −1 = หันลงขวา (เงา)
  function faceAt(x, y) { const T = edges || edgeTable(), i = Math.round((x - y - U0) * UN), a = T[i - 3], b = T[i + 3]; return a && b && a.length && b.length ? Math.max(-1, Math.min(1, ((b[b.length - 1] - a[a.length - 1]) * UN) / 6)) : 0; }
  // หินก้อนใหญ่ปิดปลายหน้าผาสองข้าง [x, y, ขนาด] และแนวหินหลังลาน
  const ROCKS = [[182, 100.8, 1.1], [181.2, 103, 0.9], [182.8, 104.2, 0.75], [201.6, 82.4, 1.1], [203.6, 82.2, 0.95], [204.8, 83.6, 0.75]];
  const inStair = (x, y) => x - y > STAIR[0] && x - y < STAIR[1] && x > 200.5;
  const stairAt = (x, y) => inStair(x, y) && dropAt(x, y) > 0;
  const cliffAt = (x, y) => !inStair(x, y) && dropAt(x, y) > 0;
  const rimAt = (x, y) => { if (!inSila(x, y)) return false; const d = platDist(x, y); return d > 0.35 && d < 1.5 && dropAt(x, y) === 0 && !inStair(x, y); }; // ขอบหลัง/ข้างของลาน

  // เดินเข้าไม่ได้: ทะเล หน้าผา ขอบลาน
  const wallAt = (x, y) => isNew(x, y) && x < W && y < H && (seaAt(x, y) || waterWall(x, y) || cliffAt(x, y) || rimAt(x, y));
  // ห้ามขึ้นต้นไม้/หิน/ของประดับ
  const bareAt = (x, y) => isNew(x, y) && (shoreDist(x, y) > -BEACH - 0.4 || dropAt(x, y, CLIFF + 0.5) > 0 || rimAt(x, y));
  // จุดเกิดของมอนที่ดินใหม่: ห่างน้ำ หน้าผา กรอบเมือง ศิลา รัง และมุมตะวันออกเฉียงใต้ที่เว้นไว้
  function spawnOk(x, y) {
    return !(x > 150 && y > 125) && shoreDist(x, y) < -1.2 && !bareAt(x, y) && platDist(x, y) > 0 && keepDist(x, y) > 2 && WAYPOINTS.every((w) => Math.hypot(w.x - x, w.y - y) > 4) && NESTS.every((n) => Math.hypot(n[1] - x, n[2] - y) > 5);
  }
  // มอนใต้ทะเล: บนพื้นทราย ห่างกำแพงน้ำ ตัวเมือง ถ้ำ ปราสาท และรัง
  const DEEP_MONS = 16;
  const deepOk = (x, y) => seabedAt(x, y) && pitDist(x, y) < -1.2 && keepDist(x, y) > 1.5 && NESTS.every((n) => Math.hypot(n[1] - x, n[2] - y) > 4.5);
  // ของใต้ทะเล [ชิ้น, x, y, ขนาด, กลับด้าน]: กอสาหร่ายฝั่งตะวันตก ปะการังฝั่งตะวันออก เสาศาลาหักหน้าปราสาท
  const REEF_TALL = { kelp_a: 1, pillar: 1 }, REEF_SOLID = { pillar: 0.45, reef_rock: 0.5, coral_brain: 0.45 };
  function reefPlan() {
    const out = [[92.6, 157], [95.4, 164], [101.8, 156.8], [103, 162.6], [80.5, 147.4], [80.5, 153.6], [49.8, 149.2], [50.2, 155.8]].map(([x, y], i) => ["pillar", x, y, i % 3 ? 0.9 : 1.15, i % 2 === 0]);
    const clear = (x, y, r) => seabedAt(x, y) && pitDist(x, y) < -0.5 && keepDist(x, y) > r && NESTS.every((n) => Math.hypot(n[1] - 0.6 - x, n[2] - 0.6 - y) > 3.4) && out.every((o) => o[0] !== "pillar" || Math.hypot(o[1] - x, o[2] - y) > 1.2);
    for (let y = PIT_BOX[1]; y < PIT_BOX[3]; y++) for (let x = PIT_BOX[0]; x < PIT_BOX[2]; x++) {
      const px = x + h2(x, y, 41) * 0.9, py = y + h2(x, y, 42) * 0.9; if (!clear(px, py, 0.8)) continue;
      const west = px < 60, lump = wave(px * 0.42, 43) * 0.5 + wave(py * 0.42, 44) * 0.5, edge = pitDist(px, py) > -2 ? 0.16 : 0, r = h2(x, y, 45), q = h2(x, y, 46);
      if (r > (lump - 0.26) * 1.25 + edge) { if (q < 0.03) out.push(["reef_rock", px, py, 0.6, r < 0.5]); continue; }
      const kind = west ? (q < 0.5 ? "kelp_a" : q < 0.8 ? "kelp_b" : q < 0.9 ? "coral_tube" : "reef_rock") : q < 0.26 ? "coral_branch" : q < 0.48 ? "coral_fan" : q < 0.62 ? "coral_tube" : q < 0.76 ? "kelp_b" : q < 0.87 ? "coral_brain" : q < 0.94 ? "reef_rock" : "clam";
      out.push([kind, px, py, 0.8 + h2(x, y, 47) * 0.5, h2(x, y, 48) < 0.5]);
    }
    return out;
  }
  // ตัวคูณความสูงภูเขาของช่องใหม่ (กันกรอบเมือง ลาน และตีนผาให้ราบ)
  function flatten(x, y) {
    let e = 1;
    for (const c of CITIES) {
      if (c.id !== "sila") e *= sstep(1.5, 6, boxDist(x, y, c.box)) * sstep(3, 8, Math.hypot(x - c.castle[0], y - c.castle[1]));
      e *= sstep(3, 8, Math.hypot(x - c.cave[0], y - c.cave[1]));
    }
    if (inSila(x, y)) { let d = 99; for (let s = 0; s <= 4; s++) d = Math.min(d, platDist(x - s, y - s)); e *= sstep(0.4, 2.8, d); }
    return e * sstep(4, 8, -shoreDist(x, y));
  }

  return { W, H, OLD_W, OLD_H, isNew, ZONES, PER_ZONE, zoneAt, spawnOk, CITIES, keepDist, inCity, WAYPOINTS, NESTS, TRAILS, RANGES, DECKS, WATER, STEPS, pitDist, pitDrop, inSteps, waterWall, seabedAt, PIT_BOX, DEEP_MONS, deepOk, REEF_TALL, REEF_SOLID, reefPlan, BEACH, shoreY, shoreDist, deckAt, seaAt, beachAt, CLIFF, STAIR, SILA, platDist, inSila, dropAt, faceAt, deckDrop, ROCKS, stairAt, cliffAt, rimAt, wallAt, bareAt, flatten };
});
