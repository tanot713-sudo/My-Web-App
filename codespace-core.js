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
  function walk(legs, more) { // เดินตามรายการ เลี้ยวขวาทุกช่วง → แผนที่ (ช่วงหลังสั้นกว่า จึงไม่ทับทางเดิม)
    var x = 1, y = 1, w = 1, h = 1, open = [];
    legs.forEach(function (n, i) { var a = x, b = y, d = DIRS[i % 4]; x += d[0] * n; y += d[1] * n; w = Math.max(w, x); h = Math.max(h, y); open.push([Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y)]); });
    var m = { w: w + 2, h: h + 2, start: [1, 1, 0], goal: [x, y], open: open, beacon: [] }; for (var k in more) m[k] = more[k]; return m;
  }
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
      build: function (v) { return { w: 9, h: 6, start: [1, 1, 0], goal: [7, 4], open: [[1, 1, 4, 1], [4, 1, 4, 4], [4, 4, 7, 4]], ore: [[2, 1], [4, 2], [6, 4]], beacon: [[4, 1, v[0]], [4, 4, v[1]]], need: v[0] + v[1] }; } },

    /* ดาว 2 เรดาร์: เงื่อนไข · met = อุกกาบาตขวางทาง (ยิงทิ้งได้ด้วย zap) · keys = ปุ่มใส่โค้ด, | = ตำแหน่งเคอร์เซอร์ */
    { id: 'p2-1', planet: 2, par: 3, starter: 'if (robot.scan() === "meteor") {\n  \n}\nrobot.move(4);\n', solution: 'if (robot.scan() === "meteor") {\n  robot.zap();\n}\nrobot.move(4);', variants: [1, 0],
      keys: ['robot.zap();|', 'robot.move(1);|'],
      build: function (v) { return { w: 7, h: 3, start: [1, 1, 0], goal: [5, 1], open: [[1, 1, 5, 1]], ore: [[3, 1]], beacon: [], met: v ? [[2, 1]] : [] }; } },
    { id: 'p2-2', planet: 2, par: 4, starter: 'if (robot.scan() === "clear") {\n  robot.move(4);\n}\n', solution: 'if (robot.scan() === "clear") {\n  robot.move(4);\n} else {\n  robot.turnRight();\n  robot.move(3);\n}', variants: [1, 0],
      keys: ['else {\n  |\n}', 'robot.turnRight();|', 'robot.move(1);|'],
      build: function (v) { return { w: 7, h: 6, start: [1, 1, 0], goal: v ? [5, 1] : [1, 4], open: [v ? [1, 1, 5, 1] : [1, 1, 1, 4]], ore: [v ? [3, 1] : [1, 3]], beacon: [], met: [] }; } },
    { id: 'p2-3', planet: 2, par: 5, starter: 'let t = robot.read();\nif (t > 50) {\n  \n} else {\n  \n}\nrobot.move(3);\n', solution: 'let t = robot.read();\nif (t > 50) {\n  robot.turnLeft();\n} else {\n  robot.turnRight();\n}\nrobot.move(3);', variants: [80, 20, 50],
      keys: ['robot.turnLeft();|', 'robot.turnRight();|'],
      build: function (t) { var up = t > 50; return { w: 5, h: 9, start: [2, 4, 0], goal: [2, up ? 1 : 7], open: [[2, 1, 2, 7]], ore: [[2, up ? 2 : 6]], beacon: [[2, 4, t]], met: [] }; } },
    { id: 'p2-4', planet: 2, par: 6, starter: 'let n = robot.read();\nif (n === 1) {\n  robot.turnLeft();\n}\nrobot.move(3);\n', solution: 'let n = robot.read();\nif (n === 1) {\n  robot.turnLeft();\n} else if (n === 3) {\n  robot.turnRight();\n}\nrobot.move(3);', variants: [1, 3, 2],
      keys: ['else if (n === |) {\n  \n}', 'robot.turnRight();|'],
      build: function (n) { var g = [[2, 1], [5, 4], [2, 7]][n - 1]; return { w: 7, h: 9, start: [2, 4, 0], goal: g, open: [[2, 1, 2, 7], [2, 4, 5, 4]], ore: [[[2, 2], [4, 4], [2, 6]][n - 1]], beacon: [[2, 4, n]], met: [] }; } },
    { id: 'p2-5', planet: 2, par: 5, starter: 'let e = robot.read();\nif (e > 5) {\n  robot.move(4);\n} else {\n  robot.turnRight();\n  robot.move(3);\n}\n', solution: 'let e = robot.read();\nif (e > 5 && robot.scan() === "clear") {\n  robot.move(4);\n} else {\n  robot.turnRight();\n  robot.move(3);\n}', variants: [[8, 1], [9, 0], [2, 1]],
      keys: [' && ', 'robot.scan()', ' === ', '"clear"'],
      build: function (v) { var far = v[0] > 5 && v[1]; return { w: 7, h: 6, start: [1, 1, 0], goal: far ? [5, 1] : [1, 4], open: [[1, 1, 1, 4]].concat(v[1] ? [[1, 1, 5, 1]] : []), ore: [far ? [4, 1] : [1, 3]], beacon: [[1, 1, v[0]]], met: [] }; } },
    { id: 'p2-6', planet: 2, par: 7, starter: '', solution: 'if (robot.scan() === "meteor") {\n  robot.zap();\n}\nrobot.move(3);\nrobot.turnRight();\nif (robot.scan() === "meteor") {\n  robot.zap();\n}\nrobot.move(3);', variants: [[1, 0], [0, 1], [1, 1]],
      keys: ['if (|) {\n  \n}', 'robot.scan()', ' === ', '"meteor"', 'robot.zap();|', 'robot.move(1);|', 'robot.turnRight();|'],
      build: function (v) { return { w: 6, h: 6, start: [1, 1, 0], goal: [4, 4], open: [[1, 1, 4, 1], [4, 1, 4, 4]], ore: [[3, 1], [4, 3]], beacon: [], met: (v[0] ? [[2, 1]] : []).concat(v[1] ? [[4, 2]] : []) }; } },
    { id: 'p2-7', planet: 2, par: 12, boss: true, starter: 'robot.move(3);\nlet a = robot.read();\nrobot.turnRight();\n',
      solution: 'robot.move(3);\nlet a = robot.read();\nrobot.turnRight();\nif (robot.scan() === "meteor") {\n  robot.zap();\n}\nrobot.move(3);\nlet b = robot.read();\nrobot.turnLeft();\nrobot.move(3);\nif (a > b) {\n  robot.charge(a);\n} else {\n  robot.charge(b);\n}',
      variants: [[7, 4, 1], [3, 9, 0], [5, 6, 1]],
      keys: ['if (|) {\n  \n}', 'else {\n  |\n}', 'robot.scan()', ' === ', '"meteor"', 'robot.zap();|', 'robot.move(1);|', 'let b = robot.read();|', 'robot.turnLeft();|', 'robot.charge(a);|'],
      build: function (v) { return { w: 9, h: 6, start: [1, 1, 0], goal: [7, 4], open: [[1, 1, 4, 1], [4, 1, 4, 4], [4, 4, 7, 4]], ore: [[2, 1], [4, 3], [6, 4]], beacon: [[4, 1, v[0]], [4, 4, v[1]]], met: v[2] ? [[4, 2]] : [], need: Math.max(v[0], v[1]) }; } },

    /* ดาว 3 เหมืองแร่: ลูป */
    { id: 'p3-1', planet: 3, par: 5, starter: 'for (let i = 0; i < 1; i++) {\n  robot.move(1);\n  robot.turnRight();\n  robot.move(1);\n  robot.turnLeft();\n}\n', solution: 'for (let i = 0; i < 4; i++) {\n  robot.move(1);\n  robot.turnRight();\n  robot.move(1);\n  robot.turnLeft();\n}',
      keys: ['robot.move(1);|', 'robot.turnRight();|', 'robot.turnLeft();|'],
      build: function () { var o = [], i; for (i = 1; i < 5; i++) o.push([i, i, i + 1, i], [i + 1, i, i + 1, i + 1]); return { w: 7, h: 7, start: [1, 1, 0], goal: [5, 5], open: o, ore: [[2, 1], [3, 2], [4, 3], [5, 4]], beacon: [] }; } },
    { id: 'p3-2', planet: 3, par: 4, starter: 'let n = robot.read();\nfor (let i = 0; i < n; i++) {\n  \n}\n', solution: 'let n = robot.read();\nfor (let i = 0; i < n; i++) {\n  robot.zap();\n  robot.move(1);\n}', variants: [3, 5, 2],
      keys: ['robot.zap();|', 'robot.move(1);|'],
      build: function (n) { var t = [], i; for (i = 0; i < n; i++) t.push([2 + i, 1]); return { w: n + 3, h: 3, start: [1, 1, 0], goal: [1 + n, 1], open: [[1, 1, 1 + n, 1]], ore: [[2, 1]], beacon: [[1, 1, n]], met: t }; } },
    { id: 'p3-3', planet: 3, par: 4, starter: 'for (let i = 0; i < 5; i++) {\n  \n  robot.move(1);\n}\n', solution: 'for (let i = 0; i < 5; i++) {\n  if (robot.scan() === "meteor") {\n    robot.zap();\n  }\n  robot.move(1);\n}', variants: [[2, 4], [3, 6], [2, 3, 5]],
      keys: ['if (|) {\n  \n}', 'robot.scan()', ' === ', '"meteor"', 'robot.zap();|', 'robot.move(1);|'],
      build: function (v) { return { w: 8, h: 3, start: [1, 1, 0], goal: [6, 1], open: [[1, 1, 6, 1]], ore: [[3, 1], [5, 1]], beacon: [], met: v.map(function (x) { return [x, 1]; }) }; } },
    { id: 'p3-4', planet: 3, par: 2, starter: 'while (robot.scan() === "clear") {\n  \n}\n', solution: 'while (robot.scan() === "clear") {\n  robot.move(1);\n}', variants: [3, 6, 2],
      keys: ['robot.move(1);|'],
      build: function (n) { return { w: n + 3, h: 3, start: [1, 1, 0], goal: [1 + n, 1], open: [[1, 1, 1 + n, 1]], ore: [[2, 1], [n, 1]].slice(0, n > 2 ? 2 : 1), beacon: [], met: [] }; } },
    { id: 'p3-5', planet: 3, par: 5, starter: '', solution: 'while (robot.scan() === "clear") {\n  robot.move(1);\n}\nrobot.turnRight();\nwhile (robot.scan() === "clear") {\n  robot.move(1);\n}', variants: [[3, 2], [2, 4], [5, 3]],
      keys: ['while (|) {\n  \n}', 'robot.scan()', ' === ', '"clear"', 'robot.move(1);|', 'robot.turnRight();|'],
      build: function (v) { var x = 1 + v[0], y = 1 + v[1]; return { w: 8, h: 7, start: [1, 1, 0], goal: [x, y], open: [[1, 1, x, 1], [x, 1, x, y]], ore: [[2, 1], [x, 2]], beacon: [], met: [] }; } },
    { id: 'p3-6', planet: 3, par: 3, starter: 'for (let i = 1; i <= 5; i++) {\n  robot.move(1);\n  robot.turnRight();\n}\n', solution: 'for (let i = 1; i <= 5; i++) {\n  robot.move(i);\n  robot.turnRight();\n}',
      keys: ['i', 'robot.move(1);|', 'robot.turnRight();|'],
      build: function () { return { w: 8, h: 7, start: [3, 3, 0], goal: [6, 1], open: [[3, 3, 4, 3], [4, 3, 4, 5], [1, 5, 4, 5], [1, 1, 1, 5], [1, 1, 6, 1]], ore: [[4, 4], [2, 5], [1, 3], [4, 1]], beacon: [] }; } },
    { id: 'p3-7', planet: 3, par: 8, boss: true, starter: 'let total = 0;\n',
      solution: 'let total = 0;\nfor (let i = 0; i < 4; i++) {\n  if (robot.scan() === "meteor") {\n    robot.zap();\n  }\n  robot.move(1);\n  total = total + robot.read();\n}\nrobot.move(1);\nrobot.charge(total);',
      variants: [[2, 5, 1, 4, [3]], [6, 1, 3, 3, [2, 5]], [4, 4, 2, 7, [4]]],
      keys: ['for (let i = 0; i < |; i++) {\n  \n}', 'if (|) {\n  \n}', 'robot.scan()', ' === ', '"meteor"', 'robot.zap();|', 'robot.move(1);|', 'total = total + robot.read();|', 'robot.charge(total);|'],
      build: function (v) { return { w: 8, h: 3, start: [1, 1, 0], goal: [6, 1], open: [[1, 1, 6, 1]], ore: [[2, 1], [4, 1]], beacon: [0, 1, 2, 3].map(function (i) { return [2 + i, 1, v[i]]; }), met: v[4].map(function (x) { return [x, 1]; }), need: v[0] + v[1] + v[2] + v[3] }; } },

    /* ดาว 4 โรงงานหุ่น: ฟังก์ชัน · box = ชั้นที่มีกล่อง, slot = ชั้นว่างที่ต้องเอากล่องไปวาง (เดินเข้าไม่ได้ทั้งคู่) */
    { id: 'p4-1', planet: 4, par: 7, starter: 'function turnAround() {\n  \n}\nrobot.pick();\nturnAround();\nrobot.move(4);\nrobot.drop();\n', solution: 'function turnAround() {\n  robot.turnRight();\n  robot.turnRight();\n}\nrobot.pick();\nturnAround();\nrobot.move(4);\nrobot.drop();',
      keys: ['robot.turnRight();|', 'robot.turnLeft();|'],
      build: function () { return { w: 7, h: 3, start: [1, 1, 2], goal: [5, 1], open: [[1, 1, 5, 1]], ore: [[3, 1]], beacon: [], box: [[0, 1]], slot: [[6, 1]] }; } },
    { id: 'p4-2', planet: 4, par: 12, starter: 'function load() {\n  robot.move(1);\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nload();\n', solution: 'function load() {\n  robot.move(1);\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nload();\nload();\nload();\nrobot.move(1);',
      keys: ['load();|', 'robot.move(1);|'],
      build: function () { return { w: 7, h: 3, start: [1, 1, 0], goal: [5, 1], open: [[1, 1, 5, 1]], ore: [[3, 1]], beacon: [], box: [[2, 0], [3, 0], [4, 0]], slot: [[2, 2], [3, 2], [4, 2]] }; } },
    { id: 'p4-3', planet: 4, par: 7, starter: 'function go(n) {\n  robot.move(1);\n  robot.turnRight();\n}\ngo(5);\n', solution: 'function go(n) {\n  robot.move(n);\n  robot.turnRight();\n}\ngo(5);\ngo(4);\ngo(5);\ngo(2);',
      keys: ['n', 'go(1);|'],
      build: function () { return { w: 8, h: 7, start: [1, 1, 0], goal: [1, 3], open: [[1, 1, 6, 1], [6, 1, 6, 5], [1, 5, 6, 5], [1, 3, 1, 5]], ore: [[4, 1], [6, 3], [3, 5]], beacon: [] }; } },
    { id: 'p4-4', planet: 4, par: 10, starter: 'function safe(n) {\n  \n}\nsafe(4);\nrobot.turnRight();\nsafe(3);\nrobot.turnLeft();\nsafe(2);\n', solution: 'function safe(n) {\n  for (let i = 0; i < n; i++) {\n    if (robot.scan() === "meteor") {\n      robot.zap();\n    }\n    robot.move(1);\n  }\n}\nsafe(4);\nrobot.turnRight();\nsafe(3);\nrobot.turnLeft();\nsafe(2);', variants: [[1, 0, 1], [0, 1, 0], [1, 1, 1]],
      keys: ['for (let i = 0; i < |; i++) {\n  \n}', 'if (|) {\n  \n}', 'robot.scan()', ' === ', '"meteor"', 'robot.zap();|', 'robot.move(1);|'],
      build: function (v) { return { w: 9, h: 6, start: [1, 1, 0], goal: [7, 4], open: [[1, 1, 5, 1], [5, 1, 5, 4], [5, 4, 7, 4]], ore: [[2, 1], [5, 2]], beacon: [], met: [[3, 1], [5, 3], [6, 4]].filter(function (m, i) { return v[i]; }) }; } },
    { id: 'p4-5', planet: 4, par: 7, starter: 'function decode(d) {\n  return d;\n}\nrobot.move(decode(robot.read()));\nrobot.turnRight();\nrobot.move(decode(robot.read()));\n', solution: 'function decode(d) {\n  if (d > 5) {\n    return d - 5;\n  }\n  return d;\n}\nrobot.move(decode(robot.read()));\nrobot.turnRight();\nrobot.move(decode(robot.read()));', variants: [[7, 3], [2, 8], [9, 6]],
      keys: ['if (|) {\n  \n}', 'return |;', 'd > 5', 'd - 5'],
      build: function (v) { var a = v[0] > 5 ? v[0] - 5 : v[0], b = v[1] > 5 ? v[1] - 5 : v[1]; return { w: a + 3, h: b + 3, start: [1, 1, 0], goal: [1 + a, 1 + b], open: [[1, 1, 1 + a, 1], [1 + a, 1, 1 + a, 1 + b]], ore: [[2, 1]], beacon: [[1, 1, v[0]], [1 + a, 1, v[1]]] }; } },
    { id: 'p4-6', planet: 4, par: 17, starter: 'function hasBox() {\n  robot.turnLeft();\n  let v = robot.scan() === "box";\n  robot.turnRight();\n  \n}\nfunction load() {\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nfor (let i = 0; i < 4; i++) {\n  robot.move(1);\n  \n}\nrobot.move(1);\n', solution: 'function hasBox() {\n  robot.turnLeft();\n  let v = robot.scan() === "box";\n  robot.turnRight();\n  return v;\n}\nfunction load() {\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nfor (let i = 0; i < 4; i++) {\n  robot.move(1);\n  if (hasBox()) {\n    load();\n  }\n}\nrobot.move(1);', variants: [[2, 4], [3, 5], [2, 3, 5]],
      keys: ['return v;|', 'if (|) {\n  \n}', 'hasBox()', 'load();|', 'robot.move(1);|'],
      build: function (v) { return { w: 8, h: 3, start: [1, 1, 0], goal: [6, 1], open: [[1, 1, 6, 1]], ore: [[3, 1]], beacon: [], box: v.map(function (x) { return [x, 0]; }), slot: v.map(function (x) { return [x, 2]; }) }; } },
    { id: 'p4-7', planet: 4, par: 22, boss: true, starter: 'function safe(n) {\n  for (let i = 0; i < n; i++) {\n    if (robot.scan() === "meteor") {\n      robot.zap();\n    }\n    robot.move(1);\n  }\n}\nfunction load() {\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nsafe(2);\nload();\n', solution: 'function safe(n) {\n  for (let i = 0; i < n; i++) {\n    if (robot.scan() === "meteor") {\n      robot.zap();\n    }\n    robot.move(1);\n  }\n}\nfunction load() {\n  robot.turnLeft();\n  robot.pick();\n  robot.turnRight();\n  robot.turnRight();\n  robot.drop();\n  robot.turnLeft();\n}\nsafe(2);\nload();\nsafe(2);\nrobot.turnRight();\nsafe(3);\nrobot.turnLeft();\nsafe(1);\nload();\nsafe(1);\nrobot.charge(robot.read());', variants: [[1, 0, 1, 0, 6], [0, 1, 0, 1, 9], [1, 1, 1, 1, 3]],
      keys: ['safe(1);|', 'load();|', 'robot.turnRight();|', 'robot.turnLeft();|', 'robot.charge(robot.read());|'],
      build: function (v) { return { w: 9, h: 6, start: [1, 1, 0], goal: [7, 4], open: [[1, 1, 5, 1], [5, 1, 5, 4], [5, 4, 7, 4]], ore: [[2, 1], [5, 2]], beacon: [[7, 4, v[4]]], box: [[3, 0], [6, 3]], slot: [[3, 2], [6, 5]],
        met: [[3, 1], [4, 1], [5, 3], [7, 4]].filter(function (m, i) { return v[i]; }), need: v[4] }; } },

    /* ดาว 5 จรวดกลับบ้าน: อาร์เรย์ · ป้ายที่ค่าเป็นรายการ read() คืนสำเนา · need เป็นรายการ = charge() เทียบทุกช่องตามลำดับ */
    { id: 'p5-1', planet: 5, par: 6, starter: 'let route = [4, 2, 3];\nrobot.move(route[0]);\nrobot.turnRight();\n', solution: 'let route = [4, 2, 3];\nrobot.move(route[0]);\nrobot.turnRight();\nrobot.move(route[1]);\nrobot.turnRight();\nrobot.move(route[2]);',
      keys: ['robot.move(route[|]);', 'robot.turnRight();|'],
      build: function () { return walk([4, 2, 3], { ore: [[3, 1], [3, 3]] }); } },
    { id: 'p5-2', planet: 5, par: 4, starter: 'let route = robot.read();\n', solution: 'let route = robot.read();\nfor (let i = 0; i < route.length; i++) {\n  robot.move(route[i]);\n  robot.turnRight();\n}', variants: [[5, 4, 3], [5, 4, 5, 2], [3, 2]],
      keys: ['for (let i = 0; i < |; i++) {\n  \n}', 'route.length', 'robot.move(route[i]);|', 'robot.turnRight();|'],
      build: function (v) { return walk(v, { ore: [[2, 1]], beacon: [[1, 1, v]] }); } },
    { id: 'p5-3', planet: 5, par: 6, starter: 'let log = [];\nfor (let i = 0; i < 4; i++) {\n  robot.move(1);\n  \n}\nrobot.move(1);\nrobot.charge(log);\n', solution: 'let log = [];\nfor (let i = 0; i < 4; i++) {\n  robot.move(1);\n  log.push(robot.read());\n}\nrobot.move(1);\nrobot.charge(log);', variants: [[3, 8, 2, 5], [7, 7, 1, 4], [9, 6, 3, 2]],
      keys: ['log.push(|);', 'robot.read()'],
      build: function (v) { return walk([5], { ore: [[3, 1]], beacon: v.map(function (n, i) { return [2 + i, 1, n]; }), need: v }); } },
    { id: 'p5-4', planet: 5, par: 7, starter: 'let nums = robot.read();\nlet best = 0;\n\nrobot.move(5);\nrobot.charge(best);\n', solution: 'let nums = robot.read();\nlet best = 0;\nfor (let i = 0; i < nums.length; i++) {\n  if (nums[i] > best) {\n    best = nums[i];\n  }\n}\nrobot.move(5);\nrobot.charge(best);', variants: [[3, 8, 5], [9, 2, 4, 6], [1, 4, 7]],
      keys: ['for (let i = 0; i < |; i++) {\n  \n}', 'nums.length', 'if (|) {\n  \n}', 'nums[i] > best', 'best = nums[i];|'],
      build: function (v) { return walk([5], { ore: [[4, 1]], beacon: [[1, 1, v]], need: Math.max.apply(null, v) }); } },
    { id: 'p5-5', planet: 5, par: 9, starter: 'let nums = robot.read();\nlet good = [];\nfor (let i = 0; i < nums.length; i++) {\n  \n}\nrobot.move(4);\nrobot.turnRight();\nrobot.move(2);\nrobot.charge(good);\n', solution: 'let nums = robot.read();\nlet good = [];\nfor (let i = 0; i < nums.length; i++) {\n  if (nums[i] > 5) {\n    good.push(nums[i]);\n  }\n}\nrobot.move(4);\nrobot.turnRight();\nrobot.move(2);\nrobot.charge(good);', variants: [[7, 2, 9], [4, 6, 8, 1], [5, 9]],
      keys: ['if (|) {\n  \n}', 'nums[i] > 5', 'good.push(nums[i]);|'],
      build: function (v) { return walk([4, 2], { ore: [[5, 2]], beacon: [[1, 1, v]], need: v.filter(function (n) { return n > 5; }) }); } },
    { id: 'p5-6', planet: 5, par: 8, starter: 'let plan = robot.read();\nfor (let i = 0; i < plan.length; i++) {\n  if (plan[i] === "F") {\n    robot.move(1);\n  }\n  \n}\n', solution: 'let plan = robot.read();\nfor (let i = 0; i < plan.length; i++) {\n  if (plan[i] === "F") {\n    robot.move(1);\n  }\n  if (plan[i] === "R") {\n    robot.turnRight();\n  }\n  if (plan[i] === "L") {\n    robot.turnLeft();\n  }\n}', variants: ['FFRFLF', 'FRFFLF', 'FFFRFRF'],
      keys: ['if (|) {\n  \n}', 'plan[i] === ', '"R"', '"L"', 'robot.turnRight();|', 'robot.turnLeft();|'],
      build: function (v) { var x = 1, y = 1, d = 0, open = [[1, 1, 1, 1]]; v.split('').forEach(function (c) { if (c === 'F') { x += DIRS[d][0]; y += DIRS[d][1]; open.push([x, y, x, y]); } else d = (d + (c === 'R' ? 1 : 3)) % 4; }); return { w: 6, h: 5, start: [1, 1, 0], goal: [x, y], open: open, ore: [[2, 1]], beacon: [[1, 1, v.split('')]] }; } },
    { id: 'p5-7', planet: 5, par: 9, boss: true, starter: 'let route = robot.read();\nlet fuel = [];\n', solution: 'let route = robot.read();\nlet fuel = [];\nfor (let i = 0; i < route.length; i++) {\n  robot.move(route[i]);\n  let f = robot.read();\n  if (f > 5) {\n    fuel.push(f);\n  }\n  robot.turnRight();\n}\nrobot.charge(fuel);', variants: [[[5, 4, 3], [7, 2, 9]], [[5, 4, 5, 2], [3, 8, 6, 1]], [[4, 3, 4], [6, 4, 9]]],
      keys: ['for (let i = 0; i < |; i++) {\n  \n}', 'route.length', 'robot.move(route[i]);|', 'let f = robot.read();|', 'if (|) {\n  \n}', 'f > 5', 'fuel.push(f);|', 'robot.turnRight();|', 'robot.charge(fuel);|'],
      build: function (v) { var x = 1, y = 1; return walk(v[0], { ore: [[2, 1], [1 + v[0][0], 3]], beacon: [[1, 1, v[0]]].concat(v[0].map(function (n, i) { x += DIRS[i % 4][0] * n; y += DIRS[i % 4][1] * n; return [x, y, v[1][i]]; })), need: v[1].filter(function (n) { return n > 5; }) }); } }
  ];
  function level(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i]; return null; }
  function maps(lv) { return (lv.variants || [null]).map(function (v) { var m = lv.build(v); if (lv.planet) m.planet = lv.planet; return m; }); }
  function planet(n) { return LEVELS.filter(function (l) { return (l.planet || 1) === n; }); }
  function isOpen(m, x, y) { return m.open.some(function (o) { return x >= o[0] && x <= o[2] && y >= o[1] && y <= o[3]; }); }

  /* หุ่นบนแผนที่ m: ทุกคำสั่งเขียนลง steps (หน้าเว็บเอาไปเล่นภาพ) · ผิดพลาด = บันทึก end แล้วโยน error หยุดโค้ดผู้เรียน
     lineNo() = บรรทัดของโค้ดผู้เรียนที่กำลังเรียก (0 = ไม่รู้) */
  function sign(v) { // ข้อความบนป้าย: รายการแบ่งสองแถวให้อ่านออกบนจอเล็ก
    if (!Array.isArray(v)) return [String(v)]; var k = Math.ceil(v.length / 2), g = typeof v[0] === 'string' ? '' : ' '; return v.length < 3 ? [v.join(g)] : [v.slice(0, k).join(g), v.slice(k).join(g)];
  }
  function show(v) { return Array.isArray(v) ? '[' + v.map(show).join(', ') + ']' : String(v); }
  function makeRobot(m, lineNo) {
    var x = m.start[0], y = m.start[1], dir = m.start[2], steps = [], left = m.ore.map(String), met = (m.met || []).map(String), box = (m.box || []).map(String), slot = (m.slot || []).map(String), held = false, end = null;
    function add(s) {
      if (end) throw new Error('robot stopped');
      if (steps.length >= MAX_STEPS) stop('long');
      s.line = lineNo ? lineNo() : 0; steps.push(s); return s;
    }
    function stop(why, info) { end = { why: why, info: info, line: lineNo ? lineNo() : 0 }; throw new Error('robot stopped'); }
    function front() { return [x + DIRS[dir][0], y + DIRS[dir][1]]; }
    function turn(k) { dir = (dir + k + 4) % 4; add({ op: 'turn', by: k }); }
    return {
      steps: steps,
      result: function () {
        return { steps: steps, end: end, home: x === m.goal[0] && y === m.goal[1], ores: m.ore.length - left.length, sent: !slot.length,
          charged: steps.some(function (s) { return s.op === 'charge'; }) };
      },
      api: {
        move: function (n) {
          if (end) throw new Error('robot stopped');
          if (n === undefined) { if (arguments.length) stop('undef'); n = 1; } // move(route[9]) = ช่องที่ไม่มี
          if (typeof n !== 'number' || !(n >= 0) || n % 1) stop('number', typeof n === 'string' ? '"' + n + '"' : String(n));
          for (var i = 0; i < n; i++) {
            var nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
            if (!isOpen(m, nx, ny)) { add({ op: 'crash', x: nx, y: ny }); stop((m.box || []).concat(m.slot || []).map(String).indexOf(nx + ',' + ny) < 0 ? 'crash' : 'shelf'); }
            if (met.indexOf(nx + ',' + ny) >= 0) { add({ op: 'crash', x: nx, y: ny }); stop('meteor'); }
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
            var v = m.beacon[i][2]; add({ op: 'read', at: i, v: v }); return Array.isArray(v) ? v.slice() : v;
          }
          stop('nobeacon');
        },
        scan: function () { // มองช่องข้างหน้า: "clear" ว่าง · "rock" หิน เดินไม่ได้ · "meteor" อุกกาบาต ยิงได้ · "box" ชั้นที่มีกล่อง
          if (end) throw new Error('robot stopped');
          var f = front(), v = box.indexOf(String(f)) >= 0 ? 'box' : !isOpen(m, f[0], f[1]) ? 'rock' : met.indexOf(String(f)) >= 0 ? 'meteor' : 'clear';
          add({ op: 'scan', x: f[0], y: f[1], v: v }); return v;
        },
        zap: function () {
          if (end) throw new Error('robot stopped');
          var f = front(), k = met.indexOf(String(f)); add({ op: 'zap', x: f[0], y: f[1], at: k < 0 ? -1 : (m.met || []).map(String).indexOf(String(f)) });
          if (k < 0) stop('miss'); met.splice(k, 1);
        },
        pick: function () {
          if (end) throw new Error('robot stopped');
          var f = String(front()), k = box.indexOf(f); if (held) stop('full'); if (k < 0) stop('nobox');
          box.splice(k, 1); held = true; add({ op: 'pick', at: m.box.map(String).indexOf(f) });
        },
        drop: function () {
          if (end) throw new Error('robot stopped');
          var f = String(front()), k = slot.indexOf(f); if (!held) stop('empty'); if (k < 0) stop('noslot');
          slot.splice(k, 1); held = false; add({ op: 'drop', at: m.slot.map(String).indexOf(f) });
        },
        charge: function (n) {
          if (end) throw new Error('robot stopped');
          if (m.need === undefined || x !== m.goal[0] || y !== m.goal[1]) stop('nocharger');
          if (show(n) !== show(m.need) || typeof n !== typeof m.need) stop('charge', { need: show(m.need), got: show(n) });
          add({ op: 'charge', v: n });
        }
      }
    };
  }

  /* จำนวนคำสั่ง = ท่อนที่คั่นด้วย ; ปีกกา หรือขึ้นบรรทัดใหม่ (ไม่นับคอมเมนต์/ข้อความ/else เดี่ยว) if (...) = 1
     ; ในวงเล็บไม่คั่น: for (...; ...; ...) = 1 */
  function countCommands(code) {
    var depth = 0; return String(code).replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, function (s) { return s[0] === '/' ? '' : '0'; })
      .replace(/[();]/g, function (s) { if (s === '(') depth++; else if (s === ')') depth = Math.max(0, depth - 1); else if (depth) return ','; return s; })
      .split(/[;\n{}]/).filter(function (s) { return s.trim() && s.trim() !== 'else'; }).length;
  }
  /* จุดพลาดที่ JavaScript ไม่ฟ้อง: = ใน if/while · เทียบ scan() กับคำที่ไม่มี → {why, line, v} | null (ใช้เมื่อรันแล้วไม่ผ่านเท่านั้น) */
  function slip(code) {
    var bare = String(code).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, function (s) { return s.replace(/[^\n]/g, ' '); }), lines = bare.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var k = /\b(?:if|while)\s*\((.*)/.exec(lines[i]); if (k && /[^=!<>]=(?![=>])/.test(k[1].split('{')[0].replace(/"[^"]*"|'[^']*'/g, '""'))) return { why: 'assign', line: i + 1 };
      var w = /scan\(\)\s*[=!]==?\s*(["'])(.*?)\1/.exec(lines[i]); if (w && ['clear', 'rock', 'meteor', 'box'].indexOf(w[2]) < 0) return { why: 'word', line: i + 1, v: w[2] };
    }
    var fn = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g, f; // สร้างฟังก์ชันแล้วไม่ได้เรียก (หรือลืมวงเล็บ)
    while ((f = fn.exec(bare))) if (bare.split(new RegExp('(?:^|[^\\w$])' + f[1].replace(/\$/g, '\\$') + '\\s*\\(')).length < 3) return { why: 'call', line: bare.slice(0, f.index).split('\n').length, v: f[1] };
    return null;
  }
  function passed(m, r) { return !r.end && !r.error && r.home && (!m.slot || r.sent) && (m.need === undefined || r.charged); }

  /* results = ผลของทุกแผนที่เรียงตาม maps(lv) · show = แผนที่ที่ควรเล่นให้ดู (แผนที่แรกที่ไม่ผ่าน) */
  function judge(lv, code, results, count) {
    var ms = maps(lv), bad = -1, ore = true;
    ms.forEach(function (m, i) {
      if (!results[i]) return; // หยุดรันหลังแผนที่แรกที่ไม่ผ่าน
      if (bad < 0 && !passed(m, results[i])) bad = i;
      if (results[i].ores < m.ore.length) ore = false;
    });
    var n = (count || countCommands)(code);
    return { pass: bad < 0, show: Math.max(bad, 0), commands: n, stars: bad >= 0 ? 0 : PASS | (ore ? ORE : 0) | (n <= lv.par ? SHORT : 0) };
  }
  function starCount(bits) { return (bits & 1) + (bits >> 1 & 1) + (bits >> 2 & 1); }

  return { LEVELS: LEVELS, DIRS: DIRS, PASS: PASS, ORE: ORE, SHORT: SHORT, level: level, planet: planet, slip: slip, maps: maps, isOpen: isOpen, sign: sign, makeRobot: makeRobot,
    countCommands: countCommands, judge: judge, starCount: starCount };
});
