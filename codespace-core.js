/* codespace-core.js — ตรรกะล้วนของเกมเขียนโค้ดกู้ยาน (codespace.html): ด่าน โลกจำลอง หุ่น การให้ดาว
   ใช้ทั้งในหน้า, ใน codespace-worker.js (importScripts) และในเทสต์ (require) · ไม่แตะ DOM/storage · กฎ: docs/rules/codespace.md */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CodeSpace = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // ออก ใต้ ตก เหนือ (หันขวา = +1)
  var MAX_STEPS = 400;
  var PASS = 1, ORE = 2, SHORT = 4; // ดาวเก็บเป็นบิต ได้คนละรอบก็รวมกัน

  /* แผนที่: open = ช่วงทางเดิน [x1,y1,x2,y2] ที่เหลือเป็นหิน · beacon [x,y,ค่า]
     ด่านที่มี variants ใช้แผนที่หลายแบบ โค้ดเดียวต้องผ่านทุกแบบ (จึงเขียนเลขตายตัวไม่ได้) */
  var LEVELS = [
    { id: 'p1-1', par: 1, starter: 'robot.move(1);\n', solution: 'robot.move(4);',
      build: function () { return { w: 7, h: 3, start: [1, 1, 0], goal: [5, 1], open: [[1, 1, 5, 1]], ore: [[3, 1]], beacon: [] }; } },
    { id: 'p1-2', par: 3, starter: 'robot.move(3);\n', solution: 'robot.move(3);\nrobot.turnRight();\nrobot.move(3);',
      build: function () { return { w: 6, h: 6, start: [1, 1, 0], goal: [4, 4], open: [[1, 1, 4, 1], [4, 1, 4, 4]], ore: [[4, 2]], beacon: [] }; } },
    { id: 'p1-3', par: 5, starter: '', solution: 'robot.move(4);\nrobot.turnLeft();\nrobot.move(3);\nrobot.turnRight();\nrobot.move(1);',
      build: function () { return { w: 8, h: 6, start: [1, 4, 0], goal: [6, 1], open: [[1, 4, 5, 4], [3, 1, 3, 4], [5, 1, 5, 4], [3, 1, 6, 1]], ore: [[5, 4], [5, 3], [5, 2]], beacon: [] }; } },
    { id: 'p1-4', par: 2, starter: 'let d = robot.read();\n', solution: 'let d = robot.read();\nrobot.move(d);', variants: [3, 5, 2],
      build: function (d) { return { w: 8, h: 3, start: [1, 1, 0], goal: [1 + d, 1], open: [[1, 1, 1 + d, 1]], ore: [[2, 1]], beacon: [[1, 1, d]] }; } },
    { id: 'p1-5', par: 4, starter: 'let d = robot.read();\n', solution: 'let d = robot.read();\nrobot.move(d);\nrobot.turnRight();\nrobot.move(d);', variants: [3, 4, 2],
      build: function (d) { return { w: 7, h: 7, start: [1, 1, 0], goal: [1 + d, 1 + d], open: [[1, 1, 1 + d, 1], [1 + d, 1, 1 + d, 1 + d]], ore: [[1 + d, 1]], beacon: [[1, 1, d]] }; } },
    { id: 'p1-6', par: 4, starter: '', solution: 'let d = robot.read();\nrobot.move(d);\nrobot.turnLeft();\nrobot.move(d * 2);', variants: [2, 3, 1],
      build: function (d) { return { w: 6, h: 9, start: [1, 7, 0], goal: [1 + d, 7 - 2 * d], open: [[1, 7, 1 + d, 7], [1 + d, 7 - 2 * d, 1 + d, 7]], ore: [[1 + d, 7 - d]], beacon: [[1, 7, d]] }; } },
    { id: 'p1-7', par: 9, boss: true, starter: 'let total = 0;\nrobot.move(3);\ntotal = total + robot.read();\n',
      solution: 'let total = 0;\nrobot.move(3);\ntotal = total + robot.read();\nrobot.turnRight();\nrobot.move(3);\ntotal = total + robot.read();\nrobot.turnLeft();\nrobot.move(3);\nrobot.charge(total);',
      variants: [[3, 4], [5, 4], [1, 5]],
      build: function (v) { return { w: 9, h: 6, start: [1, 1, 0], goal: [7, 4], open: [[1, 1, 4, 1], [4, 1, 4, 4], [4, 4, 7, 4]], ore: [[2, 1], [4, 2], [6, 4]], beacon: [[4, 1, v[0]], [4, 4, v[1]]], need: v[0] + v[1] }; } }
  ];
  function level(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i]; return null; }
  function maps(lv) { return (lv.variants || [null]).map(function (v) { return lv.build(v); }); }
  function isOpen(m, x, y) { return m.open.some(function (o) { return x >= o[0] && x <= o[2] && y >= o[1] && y <= o[3]; }); }

  /* หุ่นบนแผนที่ m: ทุกคำสั่งเขียนลง steps (หน้าเว็บเอาไปเล่นภาพ) · ผิดพลาด = บันทึก end แล้วโยน error หยุดโค้ดผู้เรียน
     lineNo() = บรรทัดของโค้ดผู้เรียนที่กำลังเรียก (0 = ไม่รู้) */
  function makeRobot(m, lineNo) {
    var x = m.start[0], y = m.start[1], dir = m.start[2], steps = [], left = m.ore.map(String), end = null;
    function add(s) {
      if (end) throw new Error('robot stopped');
      if (steps.length >= MAX_STEPS) stop('long');
      s.line = lineNo ? lineNo() : 0; steps.push(s); return s;
    }
    function stop(why, info) { end = { why: why, info: info, line: lineNo ? lineNo() : 0 }; throw new Error('robot stopped'); }
    function turn(k) { dir = (dir + k + 4) % 4; add({ op: 'turn', by: k }); }
    return {
      steps: steps,
      result: function () {
        return { steps: steps, end: end, home: x === m.goal[0] && y === m.goal[1], ores: m.ore.length - left.length,
          charged: steps.some(function (s) { return s.op === 'charge'; }) };
      },
      api: {
        move: function (n) {
          if (end) throw new Error('robot stopped');
          if (n === undefined) n = 1;
          if (typeof n !== 'number' || !(n >= 0) || n % 1) stop('number', typeof n === 'string' ? '"' + n + '"' : String(n));
          for (var i = 0; i < n; i++) {
            var nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
            if (!isOpen(m, nx, ny)) { add({ op: 'crash', x: nx, y: ny }); stop('crash'); }
            x = nx; y = ny;
            var s = add({ op: 'go', x: x, y: y }), k = left.indexOf(x + ',' + y);
            if (k >= 0) { left.splice(k, 1); s.ore = m.ore.map(String).indexOf(x + ',' + y); }
          }
        },
        turnLeft: function () { turn(-1); },
        turnRight: function () { turn(1); },
        read: function () {
          if (end) throw new Error('robot stopped');
          for (var i = 0; i < m.beacon.length; i++) if (m.beacon[i][0] === x && m.beacon[i][1] === y) {
            add({ op: 'read', at: i, v: m.beacon[i][2] }); return m.beacon[i][2];
          }
          stop('nobeacon');
        },
        charge: function (n) {
          if (end) throw new Error('robot stopped');
          if (m.need === undefined || x !== m.goal[0] || y !== m.goal[1]) stop('nocharger');
          if (n !== m.need) stop('charge', { need: m.need, got: String(n) });
          add({ op: 'charge', v: n });
        }
      }
    };
  }

  /* จำนวนคำสั่ง = ท่อนที่คั่นด้วย ; หรือขึ้นบรรทัดใหม่ (ไม่นับคอมเมนต์/ข้อความ/ปีกกาเดี่ยว)
     shortcut: for (;;) นับเป็น 3 — แก้ก่อนทำดาว 3 ที่สอนลูป */
  function countCommands(code) {
    return String(code).replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, function (s) { return s[0] === '/' ? '' : '0'; })
      .split(/[;\n]/).filter(function (s) { return s.replace(/[{}\s]/g, ''); }).length;
  }
  function passed(m, r) { return !r.end && !r.error && r.home && (m.need === undefined || r.charged); }

  /* results = ผลของทุกแผนที่เรียงตาม maps(lv) · show = แผนที่ที่ควรเล่นให้ดู (แผนที่แรกที่ไม่ผ่าน) */
  function judge(lv, code, results) {
    var ms = maps(lv), bad = -1, ore = true;
    ms.forEach(function (m, i) {
      if (!results[i]) return; // หยุดรันหลังแผนที่แรกที่ไม่ผ่าน
      if (bad < 0 && !passed(m, results[i])) bad = i;
      if (results[i].ores < m.ore.length) ore = false;
    });
    var n = countCommands(code);
    return { pass: bad < 0, show: Math.max(bad, 0), commands: n, stars: bad >= 0 ? 0 : PASS | (ore ? ORE : 0) | (n <= lv.par ? SHORT : 0) };
  }
  function starCount(bits) { return (bits & 1) + (bits >> 1 & 1) + (bits >> 2 & 1); }

  return { LEVELS: LEVELS, DIRS: DIRS, PASS: PASS, ORE: ORE, SHORT: SHORT, level: level, maps: maps, isOpen: isOpen, makeRobot: makeRobot,
    countCommands: countCommands, judge: judge, starCount: starCount };
});
