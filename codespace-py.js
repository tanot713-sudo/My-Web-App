/* codespace-py.js — ชุด Python ของเกม Homeward: ใช้แผนที่เดิมของชุด JavaScript แต่เขียนด้วย Python · กฎ: docs/rules/codespace.md
   ไม่แตะ DOM (ใช้ใน codespace-py-worker.js และเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./codespace-core.js'));
  else root.CodeSpacePy = factory(root.CodeSpace);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  /* [id, ด่านแผนที่, par, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์] · | = จุดที่เคอร์เซอร์อยู่ */
  var MOVE = 'robot.move(1)|', RIGHT = 'robot.turn_right()|', LEFT = 'robot.turn_left()|', ZAP = 'robot.zap()|', SCAN = 'robot.scan() == ', IF = 'if |:\n    ';
  var ROWS = [
    ['y1', 'p1-1', 1, 'robot.move(1)\n', 'robot.move(4)', [MOVE]],
    ['y2', 'p1-2', 3, 'robot.move(3)\n', 'robot.move(3)\nrobot.turn_right()\nrobot.move(3)', [MOVE, RIGHT, LEFT]],
    ['y3', 'p1-5', 4, 'd = robot.read()\n', 'd = robot.read()\nrobot.move(d)\nrobot.turn_right()\nrobot.move(d)', ['robot.move(d)|', RIGHT, LEFT]],
    ['y4', 'p2-1', 3, 'if robot.scan() == "meteor":\n    \nrobot.move(4)\n', 'if robot.scan() == "meteor":\n    robot.zap()\nrobot.move(4)', [ZAP, MOVE]],
    ['y5', 'p2-2', 4, 'if robot.scan() == "clear":\n    robot.move(4)\n', 'if robot.scan() == "clear":\n    robot.move(4)\nelse:\n    robot.turn_right()\n    robot.move(3)', ['else:\n    |', RIGHT, LEFT, MOVE]],
    ['y6', 'p2-5', 5, 'e = robot.read()\nif e > 5:\n    robot.move(4)\nelse:\n    robot.turn_right()\n    robot.move(3)\n', 'e = robot.read()\nif e > 5 and robot.scan() == "clear":\n    robot.move(4)\nelse:\n    robot.turn_right()\n    robot.move(3)', [' and ', SCAN, '"clear"']],
    ['y7', 'p3-1', 5, 'for i in range(1):\n    robot.move(1)\n    robot.turn_right()\n    robot.move(1)\n    robot.turn_left()\n', 'for i in range(4):\n    robot.move(1)\n    robot.turn_right()\n    robot.move(1)\n    robot.turn_left()', [MOVE, RIGHT, LEFT]],
    ['y8', 'p3-4', 2, 'while robot.scan() == "clear":\n    \n', 'while robot.scan() == "clear":\n    robot.move(1)', [MOVE, RIGHT]],
    ['y9', 'p3-7', 8, 'total = 0\n', 'total = 0\nfor i in range(4):\n    if robot.scan() == "meteor":\n        robot.zap()\n    robot.move(1)\n    total += robot.read()\nrobot.move(1)\nrobot.charge(total)', ['for i in range(|):\n    ', IF, SCAN, '"meteor"', ZAP, MOVE, 'total += robot.read()|', 'robot.charge(total)|']],
    ['y10', 'p4-1', 7, 'def turn_around():\n    \nrobot.pick()\nturn_around()\nrobot.move(4)\nrobot.drop()\n', 'def turn_around():\n    robot.turn_right()\n    robot.turn_right()\nrobot.pick()\nturn_around()\nrobot.move(4)\nrobot.drop()', [RIGHT, LEFT]],
    ['y11', 'p4-3', 7, 'def go(n):\n    robot.move(1)\n    robot.turn_right()\ngo(5)\n', 'def go(n):\n    robot.move(n)\n    robot.turn_right()\ngo(5)\ngo(4)\ngo(5)\ngo(2)', ['n', 'go(1)|']],
    ['y12', 'p4-5', 7, 'def decode(d):\n    return d\nrobot.move(decode(robot.read()))\nrobot.turn_right()\nrobot.move(decode(robot.read()))\n', 'def decode(d):\n    if d > 5:\n        return d - 5\n    return d\nrobot.move(decode(robot.read()))\nrobot.turn_right()\nrobot.move(decode(robot.read()))', [IF, 'd > 5', 'return d - 5|']],
    ['y13', 'p5-2', 4, 'route = robot.read()\n', 'route = robot.read()\nfor step in route:\n    robot.move(step)\n    robot.turn_right()', ['for step in route:\n    |', 'robot.move(step)|', RIGHT]],
    ['y14', 'p5-5', 9, 'nums = robot.read()\ngood = []\nfor n in nums:\n    \nrobot.move(4)\nrobot.turn_right()\nrobot.move(2)\nrobot.charge(good)\n', 'nums = robot.read()\ngood = []\nfor n in nums:\n    if n > 5:\n        good.append(n)\nrobot.move(4)\nrobot.turn_right()\nrobot.move(2)\nrobot.charge(good)', [IF, 'n > 5', 'good.append(n)|']],
    ['y15', 'p5-7', 9, 'route = robot.read()\nfuel = []\n', 'route = robot.read()\nfuel = []\nfor step in route:\n    robot.move(step)\n    f = robot.read()\n    if f > 5:\n        fuel.append(f)\n    robot.turn_right()\nrobot.charge(fuel)', ['for step in route:\n    |', 'robot.move(step)|', 'f = robot.read()|', IF, 'f > 5', 'fuel.append(f)|', RIGHT, 'robot.charge(fuel)|']]
  ];
  var LEVELS = ROWS.map(function (r, i) { var m = C.level(r[1]); return { id: r[0], py: true, planet: m.planet || 1, variants: m.variants, build: m.build, par: r[2], starter: r[3], solution: r[4], keys: r[5], boss: i === ROWS.length - 1 }; });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }

  /* ลบข้อความกับคอมเมนต์ (คงความยาวและบรรทัดไว้) */
  function bare(code) { return String(code).replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*/g, function (s) { return s[0] === '#' ? s.replace(/./g, ' ') : '"' + s.slice(2).replace(/./g, '_') + '"'; }); }
  /* จำนวนคำสั่ง = บรรทัดที่มีคำสั่ง (else: ไม่นับ เหมือนชุด JavaScript) · ; คั่นได้ · ขึ้นบรรทัดใหม่ในวงเล็บไม่คั่น */
  function count(code) {
    var depth = 0; return bare(code).replace(/[()[\]\n;]/g, function (s) { if (s === '(' || s === '[') depth++; else if (s === ')' || s === ']') depth = Math.max(0, depth - 1); else if (depth) return ' '; return s; })
      .split(/[\n;]/).filter(function (s) { return s.trim() && !/^\s*else\s*:\s*$/.test(s); }).length;
  }
  function slip(code) {
    var lines = String(code).split('\n'), b = bare(code), k, i;
    for (i = 0; i < lines.length; i++) if ((k = /scan\(\)\s*[=!]=\s*(["'])(.*?)\1/.exec(lines[i])) && ['clear', 'rock', 'meteor', 'box'].indexOf(k[2]) < 0) return { why: 'word', line: i + 1, v: k[2] };
    var fn = /\bdef\s+(\w+)\s*\(/g;
    while ((k = fn.exec(b))) if (b.split(new RegExp('\\b' + k[1] + '\\s*\\(')).length < 3) return { why: 'pycall', line: b.slice(0, k.index).split('\n').length, v: k[1] };
    return null;
  }

  var TEXT = {
    th: {
      setpy: 'Python', winPy: 'Bolt พูด Python ได้แล้ว', gPy: 'ปล่อยจรวด', loadPy: 'กำลังโหลด Python {n}%', outdent: 'ย่อหน้าออก',
      eLoad: 'โหลด Python ไม่ได้ ตรวจอินเทอร์เน็ตแล้วกดรันอีกครั้ง', eIndent: 'ย่อหน้าไม่ถูก คำสั่งที่อยู่ในบล็อกต้องเว้นหน้า 4 ช่องเท่ากันทุกบรรทัด', eEmptyBlock: 'บล็อกนี้ยังว่าง ต้องมีคำสั่งที่ย่อหน้าอยู่ข้างใน', eColon: 'ท้ายบรรทัดนี้ต้องมีเครื่องหมาย :',
      ePySyntax: 'Python อ่านบรรทัดนี้ไม่ออก ตรวจวงเล็บ เครื่องหมายคำพูด และตัวสะกด', eEq: 'ใน if ใช้ == เพื่อเทียบ ส่วน = ใช้เก็บค่า', eSnake: 'ใน Python คำสั่งนี้เขียนว่า {v}', eIndex: 'รายการไม่มีช่องนี้ ลำดับเริ่มนับจาก 0', ePyCall: 'สร้าง {v} แล้ว แต่ยังไม่ได้เรียกใช้ สั่งด้วย {v}()', eLogic: 'Python ใช้คำว่า and กับ or แทน && กับ ||', eBrace: 'Python ไม่ใช้ปีกกา ใช้ : แล้วย่อหน้าแทน',
      y1: 'สวัสดี Python', y2: 'หักเลี้ยว', y3: 'จำเลขไว้', y4: 'ถ้ามีอุกกาบาต', y5: 'ไม่อย่างนั้น', y6: 'ต้องครบสองข้อ', y7: 'ขั้นบันได', y8: 'จนกว่าจะตัน', y9: 'รวมยอด', y10: 'สอนท่าใหม่', y11: 'บอกจำนวนก้าว', y12: 'ถอดรหัสป้าย', y13: 'เดินตามรายการ', y14: 'คัดเชื้อเพลิง', y15: 'กลับบ้านด้วย Python',
      y1b: 'Python สั่ง Bolt ได้เหมือนกัน หนึ่งบรรทัดคือหนึ่งคำสั่ง และไม่ต้องมี `;` ท้ายบรรทัด พา Bolt ไปที่แท่นด้วย `robot.move(4)`',
      y2b: 'ชื่อที่มีหลายคำใน Python คั่นด้วยขีดล่าง `robot.turn_right()` หันขวา แล้วเดินต่อไปที่แท่น',
      y3b: 'ตั้งชื่อเก็บค่าได้เลย ไม่ต้องมีคำนำหน้า `d = robot.read()` จำเลขบนป้ายไว้ใน `d` แล้วใช้เดินทั้งสองช่วง',
      y4b: 'ท้าย `if` มี `:` และคำสั่งข้างในต้องย่อหน้า 4 ช่อง สั่ง `robot.zap()` เฉพาะตอนมีอุกกาบาต',
      y5b: '`else:` คือกรณีที่เหลือ เขียนให้ตรงแนวกับ `if` ถ้าข้างหน้าเป็นหิน ให้ Bolt อ้อมไปทางขวา 3 ช่อง',
      y6b: '`and` แปลว่าต้องจริงทั้งสองข้อ ไปทางตรงได้เมื่อพลังงานเกิน 5 และทางข้างหน้าว่าง',
      y7b: '`for i in range(4):` ทำบล็อกข้างในซ้ำ 4 รอบ บันไดนี้มี 4 ขั้น',
      y8b: '`while` ทำซ้ำตราบใดที่เงื่อนไขยังจริง ทางแต่ละแผนที่ยาวไม่เท่ากัน ให้เดินจนกว่าจะตัน',
      y9b: 'มีป้ายสี่ช่องติดกัน และอาจมีอุกกาบาตขวาง `total += robot.read()` บวกเลขเพิ่มเข้าไปใน `total` แล้วเติมให้เครื่อง',
      y10b: '`def` สร้างท่าใหม่ คำสั่งที่ย่อหน้าอยู่ข้างในคือวิธีทำ สอนให้ Bolt หันหลังกลับ',
      y11b: 'ค่าในวงเล็บส่งเข้าไปในท่าได้ `go(5)` ทำให้ `n` เป็น 5 แก้ให้เดินตาม `n` แล้วเรียกต่อจนถึงแท่น',
      y12b: 'เลขบนป้ายที่เกิน 5 ต้องลบ 5 ก่อน `return` ส่งคำตอบกลับไปให้ที่ที่เรียก',
      y13b: '`for step in route:` หยิบค่าจากรายการมาทีละตัว ใส่ไว้ใน `step` ไม่ต้องนับลำดับเอง เดินทีละช่วงแล้วเลี้ยวขวา',
      y14b: '`good.append(n)` ต่อค่าท้ายรายการ เก็บเฉพาะเลขที่มากกว่า 5 ตามลำดับเดิม',
      y15b: 'เดินตาม `route` อ่านป้ายทุกหัวมุม เก็บเฉพาะเลขที่มากกว่า 5 ลงใน `fuel` แล้วเติมให้จรวด',
      y1h1: 'แท่นอยู่ห่างไป 4 ช่อง', y1h2: 'เปลี่ยนเลขในวงเล็บเป็น 4', y2h1: 'หันขวาก่อน แล้วเดินอีก 3 ช่อง', y2h2: 'robot.turn_right() แล้ว robot.move(3)',
      y3h1: 'ทั้งสองช่วงยาวเท่ากับ d', y3h2: 'robot.move(d) หันขวา แล้ว robot.move(d) อีกครั้ง', y4h1: 'พิมพ์คำสั่งในบรรทัดว่างที่ย่อหน้าไว้', y4h2: 'ใส่ robot.zap() ใต้ if',
      y5h1: 'else: อยู่ชิดซ้ายตรงกับ if ข้างในย่อหน้า 4 ช่อง', y5h2: 'ใต้ else: ใส่ robot.turn_right() และ robot.move(3)', y6h1: 'แก้แค่บรรทัด if', y6h2: 'if e > 5 and robot.scan() == "clear":',
      y7h1: 'ตอนนี้ลูปทำแค่รอบเดียว', y7h2: 'เปลี่ยน range(1) เป็น range(4)', y8h1: 'ในลูปเดินครั้งละหนึ่งช่อง', y8h2: 'ใส่ robot.move(1) ในบรรทัดที่ย่อหน้าไว้',
      y9h1: 'แต่ละรอบ: ตรวจอุกกาบาต เดิน 1 แล้วบวกเลขจากป้าย', y9h2: 'หลังลูปไม่ย่อหน้า: robot.move(1) แล้ว robot.charge(total)', y10h1: 'หันหลังกลับ คือหันทางเดิมสองครั้ง', y10h2: 'ใต้ def ใส่ robot.turn_right() สองบรรทัด',
      y11h1: 'ใน go เปลี่ยนเลข 1 เป็น n', y11h2: 'ช่วงทางยาว 5, 4, 5 และ 2 ช่อง', y12h1: 'ตรวจ d ก่อนบรรทัด return d', y12h2: 'เพิ่ม if d > 5: แล้วย่อหน้า return d - 5',
      y13h1: 'ในลูปมีสองคำสั่ง: เดิน แล้วเลี้ยว', y13h2: 'robot.move(step) แล้ว robot.turn_right()', y14h1: 'ใช้ if ในลูป แล้ว append เฉพาะตัวที่ผ่าน', y14h2: 'if n > 5: แล้วย่อหน้า good.append(n)',
      y15h1: 'แต่ละรอบ: เดิน อ่านป้าย ตรวจเลข แล้วเลี้ยวขวา', y15h2: 'ในลูป: robot.move(step), f = robot.read(), if f > 5: fuel.append(f), robot.turn_right() จบลูปแล้วค่อยเติม'
    },
    en: {
      setpy: 'Python', winPy: 'Bolt speaks Python now', gPy: 'Launch the rocket', loadPy: 'Loading Python {n}%', outdent: 'Indent less',
      eLoad: 'Python could not load. Check the internet connection, then press Run again.', eIndent: 'The indentation is off. Commands inside a block all start with the same 4 spaces.', eEmptyBlock: 'This block is empty. It needs an indented command inside.', eColon: 'This line needs a : at the end.',
      ePySyntax: 'Python cannot read this line. Check the brackets, quotes and spelling.', eEq: 'Use == to compare in an if. A single = stores a value.', eSnake: 'In Python this command is written {v}', eIndex: 'The list has no item at that place. Counting starts at 0.', ePyCall: '{v} is written but never used. Call it with {v}()', eLogic: 'Python uses the words and / or in place of && and ||.', eBrace: 'Python does not use braces. Use a : and then indent.',
      y1: 'Hello Python', y2: 'Take a turn', y3: 'Remember the number', y4: 'If there is a meteor', y5: 'Otherwise', y6: 'Both must be true', y7: 'Stairs', y8: 'Until the rock', y9: 'Add up the mine', y10: 'Teach a move', y11: 'How many tiles', y12: 'Decode the post', y13: 'Follow the list', y14: 'Sort the fuel', y15: 'Homeward in Python',
      y1b: 'Python can drive Bolt too. One line is one command, with no `;` at the end. Send Bolt to the pad with `robot.move(4)`',
      y2b: 'Python joins the words of a name with an underscore. `robot.turn_right()` turns right. Then move on to the pad.',
      y3b: 'Just pick a name to keep a value. `d = robot.read()` remembers the number on the post in `d`. Use it for both stretches.',
      y4b: 'An `if` ends with `:` and the commands inside start with 4 spaces. Use `robot.zap()` only when there is a meteor.',
      y5b: '`else:` is every other case. Line it up with the `if`. When rock is ahead, take Bolt right for 3 tiles.',
      y6b: '`and` means both parts must be true. Go straight only when the energy is above 5 and the way is clear.',
      y7b: '`for i in range(4):` repeats the block inside 4 times. These stairs have 4 steps.',
      y8b: '`while` repeats as long as the condition is true. Each map has a different length, so move until the way is blocked.',
      y9b: 'Four posts stand in a row, and meteors may block the way. `total += robot.read()` adds a number to `total`. Give the sum to the machine.',
      y10b: '`def` makes a new move, and the indented commands inside are how to do it. Teach Bolt to turn around.',
      y11b: 'A value in the brackets goes into the move: `go(5)` makes `n` 5. Make it move `n` tiles, then keep calling it until the pad.',
      y12b: 'A number above 5 on a post is 5 too big. `return` sends the answer back to where it was called.',
      y13b: '`for step in route:` takes the values one by one and puts each in `step`, so you never count places. Move each stretch, then turn right.',
      y14b: '`good.append(n)` adds a value to the end of the list. Keep only the numbers above 5, in the same order.',
      y15b: 'Follow `route` and read the post at every corner. Keep the numbers above 5 in `fuel`, then charge the rocket.',
      y1h1: 'The pad is 4 tiles away.', y1h2: 'Change the number in the brackets to 4.', y2h1: 'Turn right first, then move 3 more.', y2h2: 'robot.turn_right() then robot.move(3)',
      y3h1: 'Both stretches are d tiles long.', y3h2: 'robot.move(d), turn right, then robot.move(d) again.', y4h1: 'Type on the empty line that is already indented.', y4h2: 'Put robot.zap() under the if.',
      y5h1: 'else: starts at the left like the if, with 4 spaces inside.', y5h2: 'Under else: put robot.turn_right() and robot.move(3)', y6h1: 'Only the if line changes.', y6h2: 'if e > 5 and robot.scan() == "clear":',
      y7h1: 'The loop runs only once now.', y7h2: 'Change range(1) to range(4)', y8h1: 'Move one tile in each round.', y8h2: 'Put robot.move(1) on the indented line.',
      y9h1: 'Each round: check for a meteor, move 1, add the number on the post.', y9h2: 'After the loop, not indented: robot.move(1) then robot.charge(total)', y10h1: 'Turning around is the same turn twice.', y10h2: 'Under def put robot.turn_right() on two lines.',
      y11h1: 'In go, change the 1 to n.', y11h2: 'The stretches are 5, 4, 5 and 2 tiles.', y12h1: 'Check d before the line return d', y12h2: 'Add if d > 5: and indent return d - 5 under it.',
      y13h1: 'The loop has two commands: move, then turn.', y13h2: 'robot.move(step) then robot.turn_right()', y14h1: 'Use if in the loop and append only what passes.', y14h2: 'if n > 5: and indent good.append(n) under it.',
      y15h1: 'Each round: move, read the post, check the number, turn right.', y15h2: 'In the loop: robot.move(step), f = robot.read(), if f > 5: fuel.append(f), robot.turn_right(). Charge after the loop.'
    }
  };
  /* error ของ Python → [คีย์ข้อความ, ค่า] | null = แสดงข้อความเดิม */
  function explain(e, code) {
    var m = e.msg, k, line = String(code).split('\n')[e.line - 1] || '';
    if (/^(Indentation|Tab)Error/.test(e.kind)) return [/expected an indented block/.test(m) ? 'eEmptyBlock' : 'eIndent'];
    if (e.kind === 'SyntaxError') return [/&&|\|\|/.test(line) ? 'eLogic' : /[{}]/.test(line) ? 'eBrace' : /Maybe you meant '=='/.test(m) ? 'eEq' : /expected ':'/.test(m) ? 'eColon' : 'ePySyntax'];
    if ((k = /name '(\w+)' is not defined|variable '(\w+)'/.exec(m))) return ['eName', { v: k[1] || k[2] }];
    if (e.kind === 'AttributeError' && (k = /'Robot' object has no attribute '(\w+)'/.exec(m))) { var s = k[1].replace(/[A-Z]/g, function (c) { return '_' + c.toLowerCase(); }); return s !== k[1] && /^turn_(left|right)$/.test(s) ? ['eSnake', { v: 'robot.' + s + '()' }] : ['eCommand', { v: 'robot.' + k[1] }]; }
    return e.kind === 'IndexError' ? ['eIndex'] : null;
  }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, count: count, slip: slip, explain: explain };
});
